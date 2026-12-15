import { useState } from "react";

function SearchDemo() {
    const [term, setTerm] = useState("");
    return (
        <div className="practice">
            <input value={term} onChange={event => setTerm(event.target.value)} />
            <p>You typed {term}</p>
        </div>
    );
}

export default SearchDemo;
