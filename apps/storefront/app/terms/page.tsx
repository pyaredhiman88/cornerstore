import type { Metadata } from "next";
import LegalPage from "@/components/LegalPage";

export const metadata: Metadata = { title: "Terms of sale" };

export default function Page() {
  return <LegalPage name="terms" />;
}
