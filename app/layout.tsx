import type { Metadata } from "next";
import "./globals.css";

const title = "Denise Torres | Operations Leader · AI Automation · Systems Architect";
const description = "I'm an operator who builds with AI. I take the workflows that drain teams (manual data entry, reporting, intake, bulk updates) and replace them with systems that run themselves: AI agents with human-in-the-loop guardrails, automations built on the tools a business already uses, and reporting that lands on schedule without anyone chasing it. Available for remote roles and contract engagements.";

export const metadata: Metadata = {
  metadataBase: new URL("https://work.deetorres.tech"),
  title,
  description,
  alternates: {
    canonical: "/",
  },
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    title,
    description,
    type: "website",
    url: "/",
    images: [{ url: "/og.png", width: 1200, height: 630, alt: "Denise Torres, Operations Leader · AI Automation · Systems Architect" }],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: ["/og.png"],
  },
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
