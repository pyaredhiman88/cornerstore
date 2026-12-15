import { useState } from "react";

function CartDemo() {
    const [items, setItems] = useState([]);
    function addMug() {
        setItems([...items, { productId: 5, quantity: 1 }]);
    }
    return (
        <div className="practice">
            <p>{items.length} items</p>
            <button onClick={addMug}>Add a mug</button>
        </div>
    );
}

export default CartDemo;
