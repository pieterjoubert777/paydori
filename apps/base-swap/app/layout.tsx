import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Base Swap - Lowest Fee Stablecoin Swap",
  description: "Swap stablecoins on Base network with only 0.05% fee. Better rates than Uniswap. Powered by Uniswap V2 liquidity.",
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
