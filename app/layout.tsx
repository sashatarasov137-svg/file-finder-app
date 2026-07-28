import type { Metadata, Viewport } from "next";
import "./globals.css";
import InstallPrompt from "@/components/InstallPrompt";
import ServiceWorker from "@/components/ServiceWorker";

export const metadata: Metadata = {
  title: "Findle — one search box for all your files",
  description:
    "Search Google Drive and Gmail attachments at once. Findle stores nothing.",
  applicationName: "Findle",
  // Tells iPhones and iPads to open Findle as a real app, with no address bar.
  appleWebApp: {
    capable: true,
    title: "Findle",
    statusBarStyle: "default",
  },
  other: {
    // Next emits the modern "mobile-web-app-capable" from appleWebApp above.
    // Older iPhones and iPads (before iOS 16.4) only understand this legacy
    // spelling, and without it they open in Safari with the address bar still
    // showing instead of as a real app.
    "apple-mobile-web-app-capable": "yes",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Lets the page reach under the notch and home indicator. The safe-area
  // padding in globals.css only takes effect when this is set.
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0e1116" },
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        {children}
        <InstallPrompt />
        <ServiceWorker />
      </body>
    </html>
  );
}
