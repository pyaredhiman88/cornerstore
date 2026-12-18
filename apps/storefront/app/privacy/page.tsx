import type { Metadata } from "next";
import LegalPage from "@/components/LegalPage";

export const metadata: Metadata = { title: "Privacy" };

export default function Page() {
  return <LegalPage name="privacy" />;
}
