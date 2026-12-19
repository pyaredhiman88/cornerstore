import { useState } from "react";
import { useNavigate } from "react-router";
import usePageTitle from "../hooks/usePageTitle";
import Button from "../components/ui/Button";
import { api } from "../lib/api";
import { useAuthStore } from "../stores/authStore";
import { useCartStore } from "../stores/cartStore";

// The customer's two rights we build: see everything we hold (a download), and have it deleted.
// Both ask for the password again: a stolen session shouldn't be enough for either.
function PrivacyPage() {
    usePageTitle("Privacy");
    const navigate = useNavigate();
    const [password, setPassword] = useState("");
    const [message, setMessage] = useState("");
    const [busy, setBusy] = useState("");
    const [sure, setSure] = useState(false);

    async function download() {
        setBusy("download");
        setMessage("");
        try {
            const data = await api("/me/export", { method: "POST", body: { password } });
            const link = document.createElement("a");
            link.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
            link.download = "cornerstore-my-data.json";
            link.click();
            URL.revokeObjectURL(link.href);
            setMessage("Your data is downloading. We've emailed you to say so.");
        } catch (err) {
            setMessage(err.message);
        } finally {
            setBusy("");
        }
    }

    async function remove() {
        setBusy("delete");
        setMessage("");
        try {
            await api("/me/delete-request", { method: "POST", body: { password } });
            useCartStore.getState().signedOut();
            useAuthStore.setState({ user: null, status: "signedOut" });
            navigate("/", { replace: true });
        } catch (err) {
            setMessage(err.message);
            setBusy("");
        }
    }

    return (
        <section className="grid max-w-xl gap-4">
            <h2>Privacy</h2>
            <label className="grid gap-1">
                Your password, to confirm it's you
                <input
                    type="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                />
            </label>
            {message && <p role="alert">{message}</p>}
            <h3>Download my data</h3>
            <p>
                One file with everything we hold about you: your details, addresses, orders, reviews and the emails
                we've sent you.
            </p>
            <div>
                <Button onClick={download} loading={busy === "download"}>
                    Download my data
                </Button>
            </div>
            <h3>Delete my account</h3>
            <p>
                Your addresses and saved details will be removed. Your past orders will be kept without your personal
                details, for our legal records. We'll wait 7 days first, and email you a link in case you change your
                mind. After that, this can't be undone.
            </p>
            <label className="flex items-center gap-2">
                <input type="checkbox" checked={sure} onChange={e => setSure(e.target.checked)} /> I understand
            </label>
            <div>
                <Button variant="danger" disabled={!sure} onClick={remove} loading={busy === "delete"}>
                    Delete my account
                </Button>
            </div>
        </section>
    );
}

export default PrivacyPage;
