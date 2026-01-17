
import type { Metadata } from "next";
import "./globals.css";
import { WalletProvider } from "@/contexts/WalletContext";

export const metadata: Metadata = {
  title: "Web3 Direct Debit - Professional Payment Automation",
  description: "Enterprise-grade recurring payment infrastructure for the blockchain era. Automate crypto payments with secure, transparent, and fully on-chain mandates.",
  keywords: ["Web3 Direct Debit", "Web3DD", "Recurring Payments", "Crypto Payments", "Payment Automation", "Blockchain", "DeFi", "Smart Contracts"],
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