import { useState } from "react";
import Field from "./ui/Field";
import Button from "./ui/Button";
import { useAuthStore } from "../stores/authStore";

// The second step at sign in: six digits from the authenticator app
function TwoStepCode({ onDone }) {
    const [code, setCode] = useState("");
    const [message, setMessage] = useState("");
    const finishTwoStep = useAuthStore(state => state.finishTwoStep);

    async function submit(event) {
        event.preventDefault();
        try {
            await finishTwoStep(code);
            onDone();
        } catch (err) {
            setMessage(err.message);
            setCode("");
        }
    }

    const [spare, setSpare] = useState(null);

    async function recover(event) {
        event.preventDefault();
        try {
            const user = await useAuthStore.getState().finishRecovery(spare);
            onDone(`You signed in with a recovery code. You have ${user.codesLeft} left. ` +
                "Set up your authenticator again now.");
        } catch (err) {
            setMessage(err.message);
        }
    }

    if (spare !== null) {
        return (
            <form onSubmit={recover} noValidate>
                <h2>Use a recovery code</h2>
                <Field label="Recovery code" name="recovery" value={spare} onChange={e => setSpare(e.target.value)} />
                <Button type="submit">Sign in</Button>
                {message && <p role="status">{message}</p>}
            </form>
        );
    }

    return (
        <form onSubmit={submit} noValidate>
            <h2>Enter your code</h2>
            <p>Open your authenticator app and type the six digits for Cornerstore.</p>
            <Field label="Code" name="code" autoComplete="one-time-code"
                value={code} onChange={e => setCode(e.target.value)} />
            <Button type="submit">Continue</Button>
            <p>
                <button type="button" className="underline" onClick={() => setSpare("")}>
                    Lost your phone? Use a recovery code
                </button>
            </p>
            {message && <p role="status">{message}</p>}
        </form>
    );
}

export default TwoStepCode;
