import type { Metadata } from "next";
import "./globals.css";

const title = "Denise Torres | Operations Leader · AI Automation · Systems Architect";
const description = "I'm an operator who builds with AI. I co-founded E9 Ventures, develop AI assistants, train teams and study how people collaborate with AI. See my projects, research and GitHub profiles.";

export const metadata: Metadata = {
  metadataBase: new URL("https://denisetorres.netlify.app"),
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
