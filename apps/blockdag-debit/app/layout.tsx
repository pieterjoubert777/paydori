
import type { Metadata } from "next";
import "./globals.css";
import { WalletProvider } from "@/contexts/WalletContext";

export const metadata: Metadata = {
  title: "Crypto Direct Debit - Professional Payment Automation",
  description: "Enterprise-grade recurring payment infrastructure for the blockchain era. Automate crypto payments with secure, transparent, and fully on-chain mandates.",
  keywords: ["Direct Debit", "Recurring Payments", "Crypto Payments", "Payment Automation", "Blockchain", "DeFi", "Smart Contracts"],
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