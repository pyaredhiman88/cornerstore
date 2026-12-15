import { useState } from "react";

function Counter() {
    const [count, setCount] = useState(0);
    return (
        <div className="practice">
            <p>{count}</p>
            <button onClick={() => { setCount(current => current + 1); setCount(current => current + 1); }}>Add one</button>
        </div>
    );
}

export default Counter;
