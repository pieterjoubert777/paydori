
import type { Metadata } from "next";
import "./globals.css";
import { WalletProvider } from "@/contexts/WalletContext";

export const metadata: Metadata = {
  title: "BlockDAG Direct Debit - Professional Crypto Payment Automation",
  description: "Enterprise-grade recurring payment infrastructure for the blockchain era. Automate crypto payments with secure, transparent, and fully on-chain mandates.",
  keywords: ["BlockDAG", "Direct Debit", "Recurring Payments", "Crypto Payments", "Payment Automation", "Awakening Network"],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">
        <WalletProvider>
          {children}
        </WalletProvider>
      </body>
    </html>
  );
}