"use client";
import { useState } from "react";
import { readCart, writeCart } from "../../shared/cart";
import { BROWSER_API as API } from "@/lib/browser-api";
import { track } from "@/lib/track";

// Only the id crosses from the server: never a whole database row. soldOut: nothing left, so the button is off
export default function AddToCartButton({ id, name, soldOut = false }: { id: number; name: string; soldOut?: boolean }) {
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
    track("add_to_cart", { productId: id });
  }
  return (
    <>
      <button type="button" onClick={add} disabled={soldOut}>{soldOut ? "Out of stock" : "Add to cart"}</button>
      {/* read out by screen readers when it changes; a sighted customer sees the cart count change */}
      <p role="status" className="sr-only">{message}</p>
    </>
  );
}

interface CartItem { productId: number; quantity: number; }
