import PDFDocument from "pdfkit";
import { prisma } from "../db.js";
import { config } from "../config.js";
import { formatPrice } from "../lib/money.js";
import { savePrivate, readPrivate } from "../lib/storage.js";
import { HttpError } from "../lib/HttpError.js";
import { logger } from "../logger.js";

const FONTS = new URL("../../assets/fonts/", import.meta.url).pathname;

// The next number for this year, e.g. 2026-00042. Called inside the transaction that writes the document:
// the row stays locked until it commits, and if the transaction fails, the number was never used.
async function nextNumber(tx, year) {
    const [{ last }] = await tx.$queryRaw`
        INSERT INTO invoice_counters (year, last) VALUES (${year}, 1)
        ON CONFLICT (year) DO UPDATE SET last = invoice_counters.last + 1
        RETURNING last`;
    return `${year}-${String(last).padStart(5, "0")}`;
}

// Issued once, when the order is paid (the webhook calls this). A second call finds the first invoice and stops.
export async function issueInvoice(orderId) {
    const invoice = await prisma.$transaction(async tx => {
        const existing = await tx.invoice.findFirst({ where: { orderId, kind: "invoice" } });
        if (existing) return existing;
        const order = await tx.order.findUnique({ where: { id: orderId } });
        const number = await nextNumber(tx, new Date().getFullYear());
        return tx.invoice.create({ data: { number, orderId, totalCents: order.totalCents } });
    });
    if (!invoice.fileKey) await writeFile(invoice);
    return invoice;
}

// A refund doesn't change the invoice: it gets its own document, a credit note, that points back at it
export async function issueCreditNote(refund) {
    const original = await prisma.invoice.findFirst({ where: { orderId: refund.orderId, kind: "invoice" } });
    if (!original) return null; // an order paid before invoices existed: nothing to correct
    const note = await prisma.$transaction(async tx => {
        const existing = await tx.invoice.findUnique({ where: { refundId: refund.id } });
        if (existing) return existing;
        const number = await nextNumber(tx, new Date().getFullYear());
        return tx.invoice.create({
            data: {
                number,
                kind: "credit_note",
                orderId: refund.orderId,
                refundId: refund.id,
                correctsId: original.id,
                totalCents: -refund.amountCents
            }
        });
    });
    if (!note.fileKey) await writeFile(note);
    return note;
}

// Draw it once, from the order's own stored copies (names, prices, tax, address), keep the file, and point the row at it
async function writeFile(invoice) {
    try {
        const order = await prisma.order.findUnique({
            where: { id: invoice.orderId },
            include: { items: { orderBy: { productId: "asc" } }, user: true }
        });
        const refund = invoice.refundId ? await prisma.refund.findUnique({ where: { id: invoice.refundId } }) : null;
        const original = invoice.correctsId
            ? await prisma.invoice.findUnique({ where: { id: invoice.correctsId } })
            : null;
        const pdf = await buildInvoice({ invoice, order, refund, original });
        const key = `invoices/${invoice.number}.pdf`;
        await savePrivate(key, pdf, "application/pdf");
        await prisma.invoice.update({ where: { id: invoice.id }, data: { fileKey: key } });
    } catch (err) {
        // the number is taken and the row is there; the file can be drawn again from the same stored values
        logger.error({ invoice: invoice.number, message: err.message }, "invoice file not written");
    }
}

export function buildInvoice({ invoice, order, refund, original }) {
    return new Promise((resolve, reject) => {
        const doc = new PDFDocument({
            size: "A4",
            margin: 50,
            info: { Title: `${invoice.kind === "invoice" ? "Invoice" : "Credit note"} ${invoice.number}` }
        });
        const chunks = [];
        doc.on("data", c => chunks.push(c));
        doc.on("end", () => resolve(Buffer.concat(chunks)));
        doc.on("error", reject);
        // a font with wide coverage, embedded: the built-in ones turn Zoë, or a name in Greek, into boxes
        doc.registerFont("body", FONTS + "NotoSans-Regular.ttf");
        doc.registerFont("bold", FONTS + "NotoSans-Bold.ttf");
        const credit = invoice.kind === "credit_note";

        doc.font("bold").fontSize(22).text("Cornerstore");
        doc.moveDown(0.5);
        doc.font("bold")
            .fontSize(16)
            .text(credit ? `Credit note ${invoice.number}` : `Invoice ${invoice.number}`);
        doc.font("body")
            .fontSize(10)
            .text(`Date: ${invoice.issuedAt.toISOString().slice(0, 10)}`)
            .text(`Order: ${order.id}`);
        if (credit) doc.text(`Corrects invoice ${original.number}. Reason: ${refund.reason}`);
        doc.moveDown();

        const top = doc.y;
        const seller = [
            config.SHOP_LEGAL_NAME,
            config.SHOP_ADDRESS,
            config.SHOP_TAX_ID && `Tax number: ${config.SHOP_TAX_ID}`
        ];
        doc.font("bold").text("Sold by", 50, top).font("body").text(seller.filter(Boolean).join("\n"), { width: 230 });
        doc.font("bold")
            .text("Bill to", 320, top)
            .font("body")
            .text(
                [
                    order.shipName,
                    order.shipLine1,
                    order.shipLine2,
                    `${order.shipCity} ${order.shipPostcode}`,
                    order.shipCountry
                ]
                    .filter(Boolean)
                    .join("\n"),
                320,
                doc.y,
                { width: 230 }
            );
        doc.moveDown(2);

        const row = (cols, font = "body") => {
            const y = doc.y;
            doc.font(font);
            [
                [cols[0], 50, 250, "left"],
                [cols[1], 300, 50, "right"],
                [cols[2], 350, 90, "right"],
                [cols[3], 440, 105, "right"]
            ].forEach(([text, x, width, align]) => doc.text(text ?? "", x, y, { width, align }));
            doc.moveDown(0.4);
        };
        const lines =
            credit && refund.items.length
                ? refund.items.map(i => ({
                      ...order.items.find(l => l.productId === i.productId),
                      quantity: i.quantity
                  }))
                : credit
                  ? []
                  : order.items;
        row(["Item", "Qty", "Price", "Amount"], "bold");
        for (const l of lines)
            row([
                l.productName,
                String(l.quantity),
                formatPrice(l.unitPriceCents),
                formatPrice(l.unitPriceCents * l.quantity)
            ]);
        doc.moveDown();
        if (credit) {
            row(["Refunded, including tax", "", "", formatPrice(refund.amountCents)], "bold");
            row(["of which tax", "", "", formatPrice(refund.taxCents)]);
        } else {
            const subtotal = order.items.reduce((s, l) => s + l.unitPriceCents * l.quantity, 0);
            const shipping = order.totalCents - subtotal + order.discountCents - order.taxCents;
            row(["Subtotal", "", "", formatPrice(subtotal)]);
            if (order.discountCents)
                row([`Discount (${order.discountCode})`, "", "", "-" + formatPrice(order.discountCents)]);
            row(["Shipping", "", "", shipping ? formatPrice(shipping) : "Free"]);
            const rate = order.items.find(l => l.taxRate && l.taxRate !== "0");
            row([rate ? `Tax (${rate.taxRate}%, ${rate.taxRegion})` : "Tax", "", "", formatPrice(order.taxCents)]);
            row(["Total", "", "", formatPrice(order.totalCents)], "bold");
        }
        doc.end();
    });
}

// The stored file, only for the order's own customer (or staff). Anyone else gets the same 404 as a wrong number.
// number: a credit note's number; without one, the order's invoice
export async function invoiceFile(orderId, user, number = null) {
    const which = number ? { number } : { kind: "invoice" };
    const invoice = await prisma.invoice.findFirst({
        where: { orderId, ...which, ...(user.role === "admin" ? {} : { order: { userId: user.id } }) }
    });
    if (!invoice?.fileKey) throw new HttpError("No invoice for that order", 404, "INVOICE_NOT_FOUND");
    const body = await readPrivate(invoice.fileKey);
    if (!body) throw new HttpError("No invoice for that order", 404, "INVOICE_NOT_FOUND");
    return { name: `${invoice.number}.pdf`, body };
}
