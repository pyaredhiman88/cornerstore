"use client";
import { readCart, writeCart } from "../../shared/cart";

// Only the id crosses from the server: never a whole database row
export default function AddToCartButton({ id }: { id: number }) {
  function add() {
    const items = readCart();
    const line = items.find(item => item.productId === id);
    writeCart(line ? items.map(item => item.productId === id ? { ...item, quantity: item.quantity + 1 } : item)
                   : [...items, { productId: id, quantity: 1 }]);
  }
  return <button type="button" onClick={add}>Add to cart</button>;
}
