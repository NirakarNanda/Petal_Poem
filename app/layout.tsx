import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Poem Garden — a garden that never wilts",
  description:
    "A realistic 3D flower garden at sunset. Tap any flower — each one is hiding a poem. Let night fall and the fireflies write \u201cfor you\u201d.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
