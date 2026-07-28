import type { MetadataRoute } from "next";

/**
 * This file is what turns Findle from a website into something you can install
 * on a home screen. Next.js serves it at /manifest.webmanifest and links to it
 * automatically — phones read it to learn the app's name, icon and colours.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Findle — search all your files",
    short_name: "Findle", // what appears under the home screen icon
    description:
      "One search box for files scattered across Google Drive and Gmail.",
    start_url: "/",
    scope: "/",
    // "standalone" is what removes the browser address bar.
    display: "standalone",
    // Deliberately not locked to portrait — an iPad in a keyboard case is a
    // perfectly good way to use this.
    orientation: "any",
    background_color: "#ffffff", // splash screen while the app opens
    theme_color: "#ffffff",
    categories: ["productivity", "utilities"],
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        // Android crops icons to a circle, squircle or teardrop depending on
        // the phone. This version has padding so nothing important is cut off.
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
