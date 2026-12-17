"use client";
import { useState } from "react";
import { readCart, writeCart } from "../../shared/cart";

const API = process.env.NEXT_PUBLIC_API_URL + "/api/v1";

// Only the id crosses from the server: never a whole database row
export default function AddToCartButton({ id, name }: { id: number; name: string }) {
  const [message, setMessage] = useState("");
  async function add() {
    const items = readCart();
    const line = items.find(item => item.productId === id);
    writeCart(line ? items.map(item => item.productId === id ? { ...item, quantity: item.quantity + 1 } : item)
                   : [...items, { productId: id, quantity: 1 }]);
    // Signed in? Then the saved cart on the server is the real one: add it there too, and follow it
    try {
      const res = await fetch(`${API}/cart/merge`, {
        method: "POST", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: [{ productId: id, quantity: 1 }] })
      });
      if (res.ok) {
        const cart = await res.json();
        writeCart(cart.items.map((i: CartItem) => ({ productId: i.productId, quantity: i.quantity })));
      }
    } catch {
      // offline or the API is down: the line is still saved on this device, and the cart page says so
    }
    setMessage(`${name} added to your cart`);
  }
  return (
    <>
      <button type="button" onClick={add}>Add to basket</button>
      {/* read out by screen readers when it changes; a sighted customer sees the cart count change */}
      <p role="status" className="sr-only">{message}</p>
    </>
  );
}

interface CartItem { productId: number; quantity: number; }
