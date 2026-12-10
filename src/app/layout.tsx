import type { LayoutProps, Metadata } from "@farm.js/core";
import "./globals.css";

export const metadata: Metadata = {
  title: "KAMA · Challenge workspace",
  description:
    "Read the 21 KAMA 2026 challenge briefs, keep working notes, build a shortlist, and work through the set with an AI review partner.",
  icons: {
    icon: [{ url: "/favicon.svg", type: "image/svg+xml", sizes: "any" }],
  },
  openGraph: {
    title: "KAMA · Challenge workspace",
    description: "Read the briefs. Add your notes. Build your shortlist.",
    type: "website",
  },
};

export default function RootLayout({ children }: LayoutProps) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="theme-color" content="#f7f9f7" />
      </head>
      <body>{children}</body>
    </html>
  );
}
