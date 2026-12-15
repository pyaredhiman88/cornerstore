import { useState } from "react";
import Field from "./ui/Field";
import Button from "./ui/Button";
import { api } from "../lib/api";

// Ask for a sign in link: the same answer whatever the address
function EmailLinkForm() {
    const [email, setEmail] = useState("");
    const [message, setMessage] = useState("");
    async function send() {
        const result = await api("/auth/link", { method: "POST", body: { email } });
        setMessage(result.message);
    }
    return (
        <div>
            <h3>Or get a sign in link by email</h3>
            <Field label="Email for a link" name="linkEmail" type="email" value={email} onChange={e => setEmail(e.target.value)} />
            <Button variant="secondary" onClick={send}>Email me a link</Button>
            {message && <p role="status">{message}</p>}
        </div>
    );
}

export default EmailLinkForm;
