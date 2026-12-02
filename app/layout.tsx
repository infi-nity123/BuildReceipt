import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "BuildReceipt — Software Provenance, Dependency Credits & AI Disclosure",
  description:
    "Generate deterministic commit timeline provenance, multi-ecosystem dependency attributions, secret hygiene audits, and SHA-256-signed build manifests.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-paper text-ink selection:bg-blueprint/15 selection:text-ink">
        {children}
      </body>
    </html>
  );
}
