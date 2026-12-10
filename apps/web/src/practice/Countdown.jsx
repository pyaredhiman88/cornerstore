import { useState, useEffect } from "react";

function Countdown() {
    const [seconds, setSeconds] = useState(60);
    useEffect(() => {
        const id = setInterval(() => {
            setSeconds(s => s - 1);
        }, 1000);
        return () => clearInterval(id);
    }, []);
    return <p className="practice">Sale ends in {seconds} seconds</p>;
}

export default Countdown;
