import { useRef, useState } from "react";
import Button from "./Button";

// const [dialog, ask] = useConfirm(); then: if (await ask("Leave anyway?", "Leave")) { ... }
// A real <dialog>: focus moves into it, and Escape means no.
export function useConfirm() {
    const ref = useRef(null);
    const answer = useRef(null);
    const [question, setQuestion] = useState({ text: "", yes: "OK" });
    function ask(text, yes = "OK") {
        setQuestion({ text, yes });
        ref.current.showModal();
        return new Promise(resolve => { answer.current = resolve; });
    }
    function reply(value) {
        ref.current.close();
        answer.current?.(value);
    }
    const dialog = (
        <dialog ref={ref} onCancel={() => reply(false)} className="m-auto max-w-md rounded-lg p-6 backdrop:bg-black/50">
            <p className="mb-4 text-lg font-semibold">{question.text}</p>
            <div className="flex gap-3">
                <Button onClick={() => reply(true)}>{question.yes}</Button>
                <Button variant="secondary" onClick={() => reply(false)} autoFocus>Cancel</Button>
            </div>
        </dialog>
    );
    return [dialog, ask];
}
