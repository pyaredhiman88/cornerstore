import { useEffect, useState } from "react";
import { startRegistration } from "@simplewebauthn/browser";
import Button from "./ui/Button";
import { api } from "../lib/api";

const day = d => (d ? new Date(d).toLocaleDateString() : "never");

// The customer's passkeys: add one, rename, remove
function Passkeys() {
    const [list, setList] = useState([]);
    const [message, setMessage] = useState("");
    const load = () => api("/me/passkeys").then(setList);
    useEffect(() => { load(); }, []);

    async function add() {
        try {
            const optionsJSON = await api("/auth/passkeys/register/options", { method: "POST" });
            // one call: the browser and the device do the ceremony
            const response = await startRegistration({ optionsJSON });
            setList(await api("/auth/passkeys/register/verify", { method: "POST", body: response }));
            setMessage("Passkey added.");
        } catch (err) {
            setMessage(err.message);
        }
    }

    async function rename(p) {
        const name = window.prompt("Name this passkey", p.name);
        if (name) { await api(`/me/passkeys/${p.id}`, { method: "PATCH", body: { name } }); load(); }
    }

    async function remove(p) {
        try {
            await api(`/me/passkeys/${p.id}`, { method: "DELETE" });
            load();
        } catch (err) {
            setMessage(err.message);
        }
    }

    return (
        <div>
            <h3>Passkeys</h3>
            {list.length === 0 && <p>No passkeys yet. Sign in with your fingerprint, face or device PIN.</p>}
            <ul>
                {list.map(p => (
                    <li key={p.id}>
                        {p.name} · added {day(p.createdAt)} · last used {day(p.lastUsedAt)}{" "}
                        <Button variant="secondary" onClick={() => rename(p)}>Rename</Button>{" "}
                        <Button variant="secondary" onClick={() => remove(p)}>Remove</Button>
                    </li>
                ))}
            </ul>
            <Button onClick={add}>Add a passkey</Button>
            {message && <p role="status">{message}</p>}
        </div>
    );
}

export default Passkeys;
