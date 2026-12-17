"use client";
import { useEffect, useState } from "react";
import { BROWSER_API } from "@/lib/browser-api";
import AddToCartButton from "./AddToCartButton";

// The API's one label for no stock left (stockLabel in the API): the button follows it, live
const SOLD_OUT = "Out of stock";

// The stock line, kept live: the server rendered where it stood, and the stream brings every change after that
export default function LiveStock({ id, name, initial }: { id: number; name: string; initial: string }) {
  const [label, setLabel] = useState(initial);
  useEffect(() => {
    const source = new EventSource(`${BROWSER_API}/products/${id}/stock/events`);
    source.onmessage = message => setLabel(JSON.parse(message.data).label);
    return () => source.close();
  }, [id]);
  const soldOut = label === SOLD_OUT;
  return (
    <>
      <p className={"stock" + (soldOut ? " text-sale" : "")} aria-live="polite">{label}</p>
      <AddToCartButton id={id} name={name} soldOut={soldOut} />
    </>
  );
}
