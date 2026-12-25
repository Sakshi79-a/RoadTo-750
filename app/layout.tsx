import type { Metadata } from "next";
import { Overpass } from "next/font/google";
import Link from "next/link";
import "./globals.css";

// Overpass is the open version of the typeface used on highway signs.
const overpass = Overpass({ subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  title: "Road to 750",
  description: "Turns your credit score into a short list of things to do, with amounts and dates.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" className={overpass.className}>
      <body>
        <header className="top">
          <Link href="/" className="wordmark"><span className="stone-mini" aria-hidden />Road to 750</Link>
          <nav><Link href="/metrics">Usage</Link></nav>
        </header>
        <main>{children}</main>
        <footer>
          Estimates only. Bureaus don&apos;t publish how they score, so your real change will differ. An independent project, not made by Sure.
        </footer>
      </body>
    </html>
  );
}
