import type { Metadata, Viewport } from "next";
import "@fontsource-variable/space-grotesk";
import "./globals.css";

export const metadata: Metadata = {
  title: "Safari ASAP — Admin",
  description: "Safari ASAP itinerary, invoice and cost management",
  icons: { icon: "/favicon/favicon-32x32.png", apple: "/favicon/apple-touch-icon.png" },
  manifest: "/favicon/site.webmanifest",
};
export const viewport: Viewport = { themeColor: "#3C2414", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
