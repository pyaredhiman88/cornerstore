"use client";
import { useEffect, useState } from "react";
import { BROWSER_API } from "@/lib/browser-api";
import { readChoice, saveChoice } from "@/lib/consent";

// Only a shop that uses something optional needs to ask. No marketing tool set: no banner at all.
const TAG = process.env.NEXT_PUBLIC_MARKETING_TAG;

// One plain sentence, two buttons the same size and style, and a way to change your mind later (the footer link)
export default function ConsentBanner() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!TAG) return;
    setOpen(readChoice() === null);
    const reopen = () => setOpen(true);
    window.addEventListener("open-cookie-settings", reopen);
    return () => window.removeEventListener("open-cookie-settings", reopen);
  }, []);
  if (!open) return null;
  const answer = (marketing: boolean) => {
    saveChoice(marketing, BROWSER_API);
    setOpen(false);
  };
  return (
    <section className="consent" aria-label="Cookie choice">
      <p>
        We&apos;d like to use a marketing cookie, to see which adverts bring people to the shop. It isn&apos;t needed to
        shop here.
      </p>
      <div>
        <button type="button" onClick={() => answer(true)}>
          Accept
        </button>
        <button type="button" onClick={() => answer(false)}>
          Reject
        </button>
      </div>
    </section>
  );
}

// The footer link that opens the same choice again
export function CookieSettingsLink() {
  if (!TAG) return null;
  return (
    <button type="button" className="link" onClick={() => window.dispatchEvent(new Event("open-cookie-settings"))}>
      Cookie settings
    </button>
  );
}
