"use client";

import { useEffect, useState } from "react";

/**
 * A small banner explaining how to put Findle on the home screen.
 *
 * The two platforms work completely differently:
 *   Android/desktop Chrome — fires an event we can turn into a real button
 *   iPhone/iPad            — no such event exists; Apple requires the user to
 *                            go through the Share menu, so all we can do is
 *                            point at it
 *
 * It hides itself once the app is installed, or once dismissed.
 */

type InstallEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

const DISMISSED_KEY = "findle_install_dismissed";

function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    // Safari on iOS uses this non-standard flag instead.
    (window.navigator as Navigator & { standalone?: boolean }).standalone ===
      true
  );
}

function isApple(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/i.test(ua)) return true;
  // Modern iPads claim to be a Mac; the touch points give them away.
  return /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
}

export default function InstallPrompt() {
  const [installEvent, setInstallEvent] = useState<InstallEvent | null>(null);
  const [showAppleHint, setShowAppleHint] = useState(false);

  useEffect(() => {
    // Already installed, or the user told us to go away.
    if (isStandalone()) return;
    try {
      if (localStorage.getItem(DISMISSED_KEY) === "1") return;
    } catch {
      // Private browsing can block localStorage; carry on regardless.
    }

    if (isApple()) {
      setShowAppleHint(true);
      return;
    }

    const onPrompt = (event: Event) => {
      // Stop Chrome's own mini-banner so ours is the only one.
      event.preventDefault();
      setInstallEvent(event as InstallEvent);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);

    const onInstalled = () => {
      setInstallEvent(null);
      setShowAppleHint(false);
    };
    window.addEventListener("appinstalled", onInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const dismiss = () => {
    try {
      localStorage.setItem(DISMISSED_KEY, "1");
    } catch {
      /* ignore */
    }
    setInstallEvent(null);
    setShowAppleHint(false);
  };

  const install = async () => {
    if (!installEvent) return;
    await installEvent.prompt();
    await installEvent.userChoice;
    setInstallEvent(null);
  };

  if (!installEvent && !showAppleHint) return null;

  return (
    <div className="install" role="complementary">
      <span className="install-mark" aria-hidden="true">
        ⌕
      </span>

      <div className="install-text">
        {installEvent ? (
          <>
            <b>Install Findle</b>
            <span>Get it on your home screen and skip the browser.</span>
          </>
        ) : (
          <>
            <b>Add Findle to your Home Screen</b>
            <span>
              Tap <strong>Share</strong> below, then{" "}
              <strong>Add to Home Screen</strong>.
            </span>
          </>
        )}
      </div>

      {installEvent && (
        <button className="install-go" onClick={install} type="button">
          Install
        </button>
      )}

      <button
        className="install-close"
        onClick={dismiss}
        type="button"
        aria-label="Dismiss"
      >
        ×
      </button>
    </div>
  );
}
