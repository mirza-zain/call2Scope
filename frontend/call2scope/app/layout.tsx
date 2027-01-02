import type { Metadata, Viewport } from "next";
import { Fraunces, Geist, Geist_Mono } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
  display: "swap",
});

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL || "https://warelay.app";

export const viewport: Viewport = {
  themeColor: "#f7ede1",
  colorScheme: "light",
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: "WARelay",
  title: {
    default: "WARelay — One WhatsApp Relay for Briefs and Orders",
    template: "%s | WARelay",
  },
  description:
    "Turn WhatsApp voice notes into structured Project Briefs and store carts into tracked ORD-XXXX orders you approve directly in chat.",
  keywords: [
    "WhatsApp checkout API",
    "WhatsApp voice note AI",
    "AI project brief generator",
    "WhatsApp order management",
    "ecommerce WhatsApp checkout",
    "agency client intake WhatsApp",
    "WARelay",
  ],
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "/",
    siteName: "WARelay",
    title: "WARelay — One WhatsApp Relay for Briefs and Orders",
    description:
      "Turn WhatsApp voice notes into structured Project Briefs and store carts into tracked ORD-XXXX orders you approve directly in chat.",
  },
  twitter: {
    card: "summary_large_image",
    title: "WARelay — One WhatsApp Relay for Briefs and Orders",
    description:
      "Turn WhatsApp voice notes into structured Project Briefs and store carts into tracked ORD-XXXX orders you approve directly in chat.",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-snippet": -1,
      "max-image-preview": "large",
      "max-video-preview": -1,
    },
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${fraunces.variable} h-full antialiased scroll-smooth`}
    >
      <body className="min-h-full flex flex-col bg-background text-foreground font-sans">
        {children}
        <Analytics />
      </body>
    </html>
  );
}
