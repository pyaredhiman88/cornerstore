import { useState, type FormEvent } from "react";
import Field from "./ui/Field";
import Button from "./ui/Button";
import { api, ApiError } from "../lib/api";

// The cart's discount, as GET /cart gives it. problem is set when the code went bad after it was applied.
export interface Discount { code: string; percent: number; problem: string | null; amount: number }

interface DiscountCodeBoxProps {
    discount: Discount | null;
    // called with the whole cart the server sends back, after a code is applied or removed
    onChange: (cart: { discount: Discount | null }) => void;
}

// A validation error carries its useful text in fields.code; every other error in its message
function messageFor(err: unknown): string {
    if (err instanceof ApiError) return err.fields?.code?.[0] ?? err.message;
    return "Something went wrong";
}

function DiscountCodeBox({ discount, onChange }: DiscountCodeBoxProps) {
    const [code, setCode] = useState("");
    const [error, setError] = useState("");
    const [sending, setSending] = useState(false);
    // what a screen reader announces after a code is applied or removed
    const [announcement, setAnnouncement] = useState("");

    async function apply(event: FormEvent) {
        event.preventDefault();
        setSending(true);
        try {
            const cart = await api("/cart/discount", { method: "PUT", body: { code } });
            setCode("");
            setError("");
            const applied: Discount | null = cart.discount;
            setAnnouncement(applied ? `Discount code ${applied.code} applied: ${applied.percent}% off` : "");
            onChange(cart);
        } catch (err) {
            setError(messageFor(err));
        } finally {
            setSending(false);
        }
    }

    async function remove() {
        setSending(true);
        try {
            const cart = await api("/cart/discount", { method: "DELETE" });
            setError("");
            setAnnouncement("Discount code removed");
            onChange(cart);
        } catch (err) {
            setError(messageFor(err));
        } finally {
            setSending(false);
        }
    }

    // The live region stays mounted while the view switches, so the change is announced
    return (
        <>
            <p role="status" className="sr-only">{announcement}</p>
            {discount ? (
                <div className="mb-4">
                    <p>
                        <span className="font-semibold">{discount.code}</span>{" "}
                        {discount.problem
                            ? <span className="font-semibold text-sale">{discount.problem}</span>
                            : <span>{discount.percent}% off</span>}
                    </p>
                    <Button variant="secondary" onClick={remove} loading={sending}>Remove</Button>
                    {error && <p role="alert" className="mt-1 font-semibold text-sale">{error}</p>}
                </div>
            ) : (
                <form onSubmit={apply} noValidate>
                    <Field label="Discount code" name="discountCode" value={code} error={error}
                        autoComplete="off" onBlur={undefined}
                        onChange={(e: { target: { value: string } }) => { setCode(e.target.value); setError(""); }} />
                    <Button type="submit" variant="secondary" loading={sending}>Apply</Button>
                </form>
            )}
        </>
    );
}

export default DiscountCodeBox;
