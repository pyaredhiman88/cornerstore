import { useEffect, useState } from "react";
import { useLocation } from "react-router";
import usePageTitle from "../hooks/usePageTitle";
import Button from "../components/ui/Button";
import { api } from "../lib/api";
import Passkeys from "../components/Passkeys";
import TwoStepSetup from "../components/TwoStepSetup";

// How this customer can sign in. The server makes the same last-way-in check as the button.
function SecurityPage() {
    usePageTitle("Sign-in and security");
    const location = useLocation();
    const [methods, setMethods] = useState(null);
    const [message, setMessage] = useState("");

    useEffect(() => {
        api("/me/security").then(setMethods);
    }, []);

    async function disconnect() {
        try {
            await api("/me/identities/google", { method: "DELETE" });
            setMethods({ ...methods, google: false });
            setMessage("Google is disconnected.");
        } catch (err) {
            setMessage(err.message);
        }
    }

    if (!methods) return <p role="status">Loading...</p>;
    return (
        <section>
            <h2>Sign-in and security</h2>
            {location.state?.note && <p role="status">{location.state.note}</p>}
            {methods.twoStep && methods.recoveryCodesLeft <= 3 && <p>You have {methods.recoveryCodesLeft} recovery codes left.</p>}
            <p>Email: {methods.email} {methods.emailVerified ? "(confirmed)" : "(not confirmed yet)"}</p>
            <p>Password: {methods.password ? "Yes" : "No"}</p>
            <p>
                Google: {methods.google ? "Connected" : "Not connected"}{" "}
                {methods.google && (
                    <Button variant="secondary" onClick={disconnect} disabled={!methods.password}>Disconnect</Button>
                )}
            </p>
            {methods.google && !methods.password && <p>Set a password first. Google is your only way in.</p>}
            <TwoStepSetup on={methods.twoStep} onChange={() => api("/me/security").then(setMethods)} />
            <Passkeys />
            {message && <p role="status">{message}</p>}
        </section>
    );
}

export default SecurityPage;
