"use client";
import { useEffect } from "react";
import { hasMarketingConsent } from "@/lib/consent";

const TAG = process.env.NEXT_PUBLIC_MARKETING_TAG;
const ITS_COOKIES = ["mk_visitor"]; // what the marketing tool stores: removed when the yes is taken back

// The marketing script isn't in the page. It's added only after a yes, and a no takes it away again.
export default function MarketingTag() {
  useEffect(() => {
    if (!TAG) return;
    const apply = () => {
      const present = document.getElementById("marketing-tag");
      if (hasMarketingConsent() && !present) {
        const script = document.createElement("script");
        script.id = "marketing-tag";
        script.src = TAG;
        document.head.append(script);
      } else if (!hasMarketingConsent() && present) {
        present.remove();
        for (const name of ITS_COOKIES) document.cookie = `${name}=; Path=/; Max-Age=0`;
        location.reload(); // a script that already ran can't be unloaded: a fresh page is the only clean stop
      }
    };
    apply();
    window.addEventListener("consent-changed", apply);
    return () => window.removeEventListener("consent-changed", apply);
  }, []);
  return null;
}
