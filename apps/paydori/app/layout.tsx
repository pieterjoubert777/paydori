
import type { Metadata } from "next";
import "./globals.css";
import { WalletProvider } from "@/contexts/WalletContext";

export const metadata: Metadata = {
  title: "PayDori - Onchain Payments Made Easy",
  description: "Enterprise-grade payment infrastructure for the blockchain era. Automate crypto payments with secure, transparent, and fully on-chain mandates.",
  keywords: ["PayDori", "Onchain Payments", "Recurring Payments", "Crypto Payments", "Payment Automation", "Blockchain", "DeFi", "Smart Contracts"],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="antialiased" suppressHydrationWarning>
        <WalletProvider>
          {children}
        </WalletProvider>
      </body>
    </html>
  );
}