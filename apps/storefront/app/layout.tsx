import type { Metadata } from "next";
import Link from "next/link";
import CartCount from "@/components/CartCount";
import WebVitals from "@/components/WebVitals";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.SITE_URL ?? "http://localhost:5173"),
  title: { default: "Cornerstore: good things for every day", template: "%s | Cornerstore" },
  description: "A small online shop for everyday things: bags, lamps, mugs and more.",
  openGraph: { siteName: "Cornerstore", type: "website" }
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>
        <a href="#main" className="skip-link">Skip to content</a>
        <WebVitals />
        <header>
          <h1>Cornerstore</h1>
          <nav>
            <Link href="/">Home</Link>
            <a href="/sale">Sale</a>
            <CartCount />
            <a href="/login">Sign in</a>
          </nav>
        </header>
        <main id="main">{children}</main>
      </body>
    </html>
  );
}
