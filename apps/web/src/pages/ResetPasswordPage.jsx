import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import Field from "../components/ui/Field";
import Button from "../components/ui/Button";
import usePageTitle from "../hooks/usePageTitle";
import { api } from "../lib/api";

// Without a token: ask for a link. With one (the link in the email): choose a new password.
function ResetPasswordPage() {
    usePageTitle("Reset your password");
    const [params] = useSearchParams();
    const token = params.get("token");
    const [value, setValue] = useState("");
    const [message, setMessage] = useState("");
    const [done, setDone] = useState(false);
    async function send() {
        try {
            const result = token
                ? await api("/auth/reset-password", { method: "POST", body: { token, password: value } })
                : await api("/auth/forgot-password", { method: "POST", body: { email: value } });
            setMessage(result.message);
            setDone(Boolean(token));
        } catch (err) {
            setMessage(err.fields?.password ?? err.message);
        }
    }
    return (
        <div>
            <h2>Reset your password</h2>
            {!done && <Field label={token ? "New password" : "Email"} name="value" type={token ? "password" : "email"}
                autoComplete={token ? "new-password" : "email"} value={value} onChange={e => setValue(e.target.value)} />}
            {!done && <Button onClick={send}>{token ? "Save new password" : "Email me a reset link"}</Button>}
            {message && <p role="status">{message}</p>}
            {done && <Link to="/login">Sign in</Link>}
        </div>
    );
}

export default ResetPasswordPage;
