"use client";

import { useEffect } from "react";

/**
 * Registers the service worker in `public/sw.js`.
 *
 * Android requires one before Chrome will offer to install an app, and it's
 * what lets Findle show a proper "you're offline" screen instead of the
 * browser's dinosaur.
 */
export default function ServiceWorker() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    // Registering after load keeps it from competing with the first paint.
    const register = () => {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // Not fatal — the app works perfectly well without it.
      });
    };
    if (document.readyState === "complete") register();
    else window.addEventListener("load", register, { once: true });
  }, []);

  return null;
}
