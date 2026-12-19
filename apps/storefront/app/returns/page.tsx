import type { Metadata } from "next";
import LegalPage from "@/components/LegalPage";

export const metadata: Metadata = { title: "Returns and refunds" };

export default function Page() {
  return <LegalPage name="returns" />;
}
