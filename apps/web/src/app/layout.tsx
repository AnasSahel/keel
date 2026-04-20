import type { Metadata } from "next";
import { Geist } from "next/font/google";
import "@keel/ui/styles.css";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Keel — Admin tool for SailPoint ISC",
  description:
    "Surface API-only features and improve the native UI for SailPoint Identity Security Cloud.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={`${geistSans.variable} font-sans antialiased`}>
        {children}
      </body>
    </html>
  );
}
