import { Geist } from "next/font/google";
import localFont from "next/font/local";
import "./globals.css";
import Providers from "@/components/Providers";
import Footer from "@/components/Footer";

const geist = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

// Tipografías del sistema de diseño (licencia OFL), solo con el alfabeto latino
const dela = localFont({ src: "./fuentes/DelaGothicOne-400-latin.woff2", weight: "400", variable: "--font-dela" });
const zen = localFont({
  src: [
    { path: "./fuentes/ZenKakuGothicNew-500-latin.woff2", weight: "500" },
    { path: "./fuentes/ZenKakuGothicNew-700-latin.woff2", weight: "700" },
    { path: "./fuentes/ZenKakuGothicNew-900-latin.woff2", weight: "900" },
  ],
  variable: "--font-zen",
});

export const metadata = {
  title: "AnimeFav",
  description: "Tu plataforma personal de seguimiento de anime",
};

export default function RootLayout({ children }) {
  return (
    <html lang="es">
      <body className={`${geist.variable} ${dela.variable} ${zen.variable} antialiased bg-gray-950 text-white`}>
        <Providers>
          {children}
          <Footer />
        </Providers>
      </body>
    </html>
  );
}