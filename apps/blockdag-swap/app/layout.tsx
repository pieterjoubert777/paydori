
import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "BdagSwap - Decentralized Exchange on BlockDAG",
  description: "Swap tokens seamlessly on Awakening Network powered by BlockDAG",
  keywords: ["BlockDAG", "DEX", "Swap", "DeFi", "Awakening Network"],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}