import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-plus-jakarta-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Nibedita Live TV — Bangladesh & International Live Channels",
  description:
    "Watch Bangladesh and international TV channels live online for free. Stream news, sports, movies, and entertainment in smooth high quality.",
  keywords: [
    "Live TV",
    "Bangladesh TV",
    "International TV",
    "Free TV",
    "Sports",
    "Movies",
    "News",
    "Nibedita TV",
  ],
};

export const viewport: Viewport = {
  themeColor: "#07040d",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={plusJakartaSans.variable}>
      <body className="font-sans antialiased selection:bg-fuchsia-500/30 selection:text-white">
        {children}
      </body>
    </html>
  );
}
