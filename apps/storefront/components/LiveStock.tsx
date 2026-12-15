"use client";
import { useEffect, useState } from "react";

// The stock line, kept live: the server rendered where it stood, and the stream brings every change after that
export default function LiveStock({ id, initial }: { id: number; initial: string }) {
  const [label, setLabel] = useState(initial);
  useEffect(() => {
    const source = new EventSource(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/products/${id}/stock/events`);
    source.onmessage = message => setLabel(JSON.parse(message.data).label);
    return () => source.close();
  }, [id]);
  return <p className={"stock" + (label === "Out of stock" ? " text-sale" : "")} aria-live="polite">{label}</p>;
}
