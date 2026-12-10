import { useState } from "react";
import Field from "./ui/Field";
import Button from "./ui/Button";
import { api } from "../lib/api";
import RecoveryCodes from "./RecoveryCodes";

// Switch two step sign in on (QR code, then prove it with a code) or off (a code again)
function TwoStepSetup({ on, onChange }) {
    const [qr, setQr] = useState("");
    const [code, setCode] = useState("");
    const [message, setMessage] = useState("");
    const [codes, setCodes] = useState(null);

    async function turnOn() {
        try {
            const result = await api("/auth/two-step/enable", { method: "POST", body: { code } });
            setCode(""); setQr(""); setCodes(result.codes); onChange();
        } catch (err) {
            setMessage(err.message);
        }
    }

    if (codes) return <RecoveryCodes codes={codes} onDone={() => setCodes(null)} />;

    async function start() {
        setQr((await api("/auth/two-step/setup", { method: "POST" })).qr);
    }

    async function send(path, done) {
        try {
            await api(path, { method: "POST", body: { code } });
            setCode(""); setQr(""); setMessage(done); onChange();
        } catch (err) {
            setMessage(err.message);
        }
    }

    return (
        <div>
            <h3>Two step sign in</h3>
            <p>{on ? "On: after your password, we ask for a code from your app." : "Off."}</p>
            {!on && !qr && <Button onClick={start}>Set up two step sign in</Button>}
            {qr && <img src={qr} alt="QR code for your authenticator app" width="200" height="200" />}
            {(qr || on) && (
                <>
                    <Field label="Code from your app" name="totp"
                        value={code} onChange={e => setCode(e.target.value)} />
                    {qr && <Button onClick={turnOn}>Turn it on</Button>}
                    {on && (
                        <Button variant="secondary"
                            onClick={() => send("/auth/two-step/disable", "Two step sign in is off.")}>
                            Turn it off
                        </Button>
                    )}
                </>
            )}
            {message && <p role="status">{message}</p>}
        </div>
    );
}

export default TwoStepSetup;
