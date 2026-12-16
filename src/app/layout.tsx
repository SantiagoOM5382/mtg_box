import type { Metadata } from "next";
import { Alegreya, Alegreya_Sans } from "next/font/google";
import { BackToTop } from "@/components/BackToTop";
import "./globals.css";

const alegreya = Alegreya({
  variable: "--font-alegreya",
  subsets: ["latin"],
  weight: ["500", "700"],
  style: ["normal", "italic"],
});

const alegreyaSans = Alegreya_Sans({
  variable: "--font-alegreya-sans",
  subsets: ["latin"],
  weight: ["400", "500", "700"],
});

export const metadata: Metadata = {
  title: "Gabinete — mi colección de Magic",
  description: "Inventario personal de cartas de Magic: The Gathering",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={`${alegreya.variable} ${alegreyaSans.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        {children}
        <BackToTop />
      </body>
    </html>
  );
}
