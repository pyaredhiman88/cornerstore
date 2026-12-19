import type { Metadata } from "next";
import Link from "next/link";
import { cacheLife } from "next/cache";
import CartCount from "@/components/CartCount";
import WebVitals from "@/components/WebVitals";
import ConsentBanner, { CookieSettingsLink } from "@/components/ConsentBanner";
import MarketingTag from "@/components/MarketingTag";
import Track from "@/components/Track";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.SITE_URL ?? "http://localhost:5173"),
  title: { default: "Cornerstore: good things for every day", template: "%s · Cornerstore" },
  description: "A small online shop for everyday things: bags, lamps, mugs and more.",
  openGraph: { siteName: "Cornerstore", type: "website" },
  // the web app's icon, on the same address: Caddy sends only the storefront's own paths to Next
  icons: { icon: "/favicon.svg" }
};

// The year for the footer: cached, since reading the clock would stop the page being built ahead of time
async function Year() {
  "use cache";
  cacheLife("days");
  return new Date().getFullYear();
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>
        <a href="#main" className="skip-link">Skip to content</a>
        <WebVitals />
        <MarketingTag />
        <Track />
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
        <footer>
          <p>© <Year /> Cornerstore</p>
          <nav aria-label="Shop information">
            <a href="/terms">Terms</a> <a href="/privacy">Privacy</a>
            <a href="/returns">Returns</a> <a href="/contact">Contact</a>
          </nav>
          <CookieSettingsLink />
        </footer>
        <ConsentBanner />
      </body>
    </html>
  );
}
