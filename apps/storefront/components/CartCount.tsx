"use client";
import { useEffect, useState } from "react";
import { readCart } from "../../shared/cart";

// The saved cart lives in the browser, so this small piece is a client component
export default function CartCount() {
  const [count, setCount] = useState(0);
  useEffect(() => {
    const update = () => setCount(readCart().reduce((sum, item) => sum + item.quantity, 0));
    update();
    window.addEventListener("cart-changed", update);
    return () => window.removeEventListener("cart-changed", update);
  }, []);
  return <a href="/cart">Cart ({count})</a>;
}
