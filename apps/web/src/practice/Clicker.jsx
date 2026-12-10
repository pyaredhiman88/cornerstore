function Clicker() {
    const product = { id: 5, name: "Coffee Mug" };
    function addToCart(id) {
        console.log("add", id);
    }
    return <button onClick={() => addToCart(product.id)}>Click me</button>;
}

export default Clicker;
