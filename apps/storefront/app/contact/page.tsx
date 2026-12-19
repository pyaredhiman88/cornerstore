import type { Metadata } from "next";
import LegalPage from "@/components/LegalPage";

export const metadata: Metadata = { title: "Contact us" };

export default function Page() {
  return <LegalPage name="contact" />;
}
