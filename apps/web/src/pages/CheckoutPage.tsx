import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import Button from "../components/ui/Button";
import DiscountCodeBox, { type Discount } from "../components/DiscountCodeBox";
import usePageTitle from "../hooks/usePageTitle";
import useAddresses from "../hooks/useAddresses";
import { api } from "../lib/api";
import { formatPrice } from "../lib/format";
import { useCartStore } from "../stores/cartStore";
import { payForOrder } from "../lib/pay";
import { track } from "../lib/track";

interface ReviewLine {
    productId: number; name: string; price: number; quantity: number; lineTotal: number; stock: number; problem: string | null;
}
interface Review {
    canCheckout: boolean; lines: ReviewLine[]; subtotal: number; shipping: number; discount: Discount | null;
    tax: number | null; total: number;
}
interface Address { id: number; fullName: string; line1: string; city: string; postcode: string; isDefault: boolean }

function CheckoutPage() {
    usePageTitle("Checkout");
    const [review, setReview] = useState<Review | null>(null);
    const [error, setError] = useState("");
    const addresses: Address[] = useAddresses().addresses;
    const [addressId, setAddressId] = useState<number | null>(null);
    const [placing, setPlacing] = useState(false);
    const [notice, setNotice] = useState("");
    const [placed, setPlaced] = useState<{ id: number; total: number } | null>(null);
    // the server checks the cart against the database every time the page asks, and works out the tax for the address
    const load = useCallback(async () => {
        try {
            setReview(await api("/checkout" + (addressId === null ? "" : `?addressId=${addressId}`)));
            setError("");
        } catch (err) {
            setError(err instanceof Error ? err.message : "Something went wrong");
        }
    }, [addressId]);
    useEffect(() => { load(); }, [load]);
    // once per visit to checkout: a step in the shop's funnel
    useEffect(() => { track("checkout_started"); }, []);
    useEffect(() => {
        const preferred = addresses.find(a => a.isDefault) ?? addresses[0];
        if (addressId === null && preferred) setAddressId(preferred.id);
    }, [addresses, addressId]);
    // a way forward for each problem: remove the line, or take only what's left; then ask the server again
    async function fix(line: ReviewLine) {
        const path = `/cart/items/${line.productId}`;
        if (line.stock > 0 && line.problem?.startsWith("Only")) await api(path, { method: "PUT", body: { quantity: line.stock } });
        else await api(path, { method: "DELETE" });
        await useCartStore.getState().load();
        await load();
    }
    // one key per order the customer means to place: the same on every try, a new one when the review changes
    const orderKey = useMemo(() => (review ? crypto.randomUUID() : ""), [review]);

    async function placeOrder() {
        if (!review || addressId === null) return;
        setPlacing(true);
        setNotice("");
        try {
            setPlaced(await api("/orders", { method: "POST", body: { addressId, expectedTotal: review.total }, headers: { "Idempotency-Key": orderKey } }));
            useCartStore.getState().clear();
        } catch (err) {
            // sold out, or a changed price: say what happened, and show the fresh state from the server
            setNotice(err instanceof Error ? err.message : "Something went wrong");
            await load();
        } finally {
            setPlacing(false);
        }
    }
    if (placed) {
        return (
            <section>
                <h2>Thank you!</h2>
                <p>Order {placed.id} is placed: {formatPrice(placed.total)}. It's waiting for payment.</p>
                <Button onClick={() => payForOrder(placed.id)}>Pay now</Button>
            </section>
        );
    }
    if (error) return <p role="alert" className="error">{error} <Link to="/">Back to the shop</Link></p>;
    if (!review) return <p role="status">Checking your cart...</p>;
    // a bad code blocks checkout too; blame the items only when one of them has a problem
    const itemsBlocked = review.lines.some(line => line.problem);
    const discountProblem = review.discount?.problem
        ? `Discount code ${review.discount.code}: ${review.discount.problem}. Remove it to continue.` : "";
    const reason = !review.canCheckout
        ? (!itemsBlocked && discountProblem ? discountProblem : "Fix the items marked above to continue.")
        : addressId === null ? "Add a delivery address to continue." : "";
    return (
        <div className="shop">
            <section>
                <h2>Checkout</h2>
                {notice && <p role="alert" className="error">{notice}</p>}
                <ul className="cart-lines">
                    {review.lines.map(line => (
                        <li key={line.productId}>
                            <span>{line.quantity} × {line.name}</span>
                            <span>{formatPrice(line.lineTotal)}</span>
                            {line.problem && (
                                <span className="error">
                                    {line.problem}{" "}
                                    <Button variant="secondary" onClick={() => fix(line)}>
                                        {line.problem.startsWith("Only") ? `Change to ${line.stock}` : "Remove"}
                                    </Button>
                                </span>
                            )}
                        </li>
                    ))}
                </ul>
                <fieldset>
                    <legend>Deliver to</legend>
                    {addresses.length === 0 && <p>No saved addresses yet. <Link to="/account">Add one</Link></p>}
                    {addresses.map(a => (
                        <label key={a.id} className="block">
                            <input type="radio" name="address" checked={addressId === a.id} onChange={() => setAddressId(a.id)} />
                            {" "}{a.fullName}, {a.line1}, {a.city} {a.postcode}
                        </label>
                    ))}
                </fieldset>
            </section>
            <aside>
                <h3>Order summary</h3>
                <DiscountCodeBox discount={review.discount} onChange={() => load()} />
                <dl className="totals">
                    <dt>Subtotal</dt><dd>{formatPrice(review.subtotal)}</dd>
                    <dt>Shipping</dt><dd>{review.shipping === 0 ? "Free" : formatPrice(review.shipping)}</dd>
                    {review.discount && (
                        <><dt>Discount ({review.discount.code})</dt><dd>−{formatPrice(review.discount.amount)}</dd></>
                    )}
                    {review.tax !== null && <><dt>Tax</dt><dd>{formatPrice(review.tax)}</dd></>}
                    <dt>Total</dt><dd>{formatPrice(review.total)}</dd>
                </dl>
                <p>
                    By placing your order you agree to our <a href="/terms">terms of sale</a> and <a href="/returns">returns policy</a>.
                </p>
                <Button disabled={reason !== ""} loading={placing} onClick={placeOrder}>Place order</Button>
                {reason && <p>{reason}</p>}
            </aside>
        </div>
    );
}

export default CheckoutPage;
