import { useState } from "react";
import Button from "./ui/Button";

// Shown once: after this page, nobody can see these codes again
function RecoveryCodes({ codes, onDone }) {
    const [saved, setSaved] = useState(false);
    const file = URL.createObjectURL(new Blob([codes.join("\n") + "\n"], { type: "text/plain" }));
    return (
        <div>
            <h3>Your recovery codes</h3>
            <p>Each one works once, if you lose your phone. Print them, or keep them in a password manager.</p>
            <ul className="font-mono">
                {codes.map(code => <li key={code}>{code}</li>)}
            </ul>
            <a href={file} download="cornerstore-recovery-codes.txt">Download as a text file</a>
            <p>
                <label>
                    <input type="checkbox" checked={saved} onChange={e => setSaved(e.target.checked)} />
                    {" "}I've saved these codes
                </label>
            </p>
            <Button onClick={onDone} disabled={!saved}>Finish</Button>
        </div>
    );
}

export default RecoveryCodes;
