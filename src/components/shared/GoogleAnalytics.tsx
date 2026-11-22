"use client";

import { useEffect, useState } from "react";
import { CONSENT_EVENT, CONSENT_STORAGE_KEY } from "./CookieConsent";

const GA_MEASUREMENT_ID = process.env.NEXT_PUBLIC_GA_ID;

/**
 * Google Analytics, injected client-side — only after the visitor accepts
 * analytics cookies in <CookieConsent />.
 *
 * The production CSP is a static header (next.config.mjs) whose script-src
 * allows 'unsafe-inline' plus the GA hosts, so dynamically injected gtag
 * scripts are allowed without a nonce. We still read a nonce from the DOM
 * when one happens to be present (harmless; nothing stamps one anymore).
 */
export function GoogleAnalytics() {
  const [allowed, setAllowed] = useState(false);

  useEffect(() => {
    if (!GA_MEASUREMENT_ID) return;
    const sync = () =>
      setAllowed(localStorage.getItem(CONSENT_STORAGE_KEY) === "accepted");
    sync();
    window.addEventListener(CONSENT_EVENT, sync);
    return () => window.removeEventListener(CONSENT_EVENT, sync);
  }, []);

  useEffect(() => {
    if (!allowed || !GA_MEASUREMENT_ID) return;

    const nonce =
      document.querySelector<HTMLScriptElement>("script[nonce]")?.nonce ??
      undefined;

    const s = document.createElement("script");
    s.src = `https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`;
    s.async = true;
    if (nonce) s.nonce = nonce;
    document.head.appendChild(s);

    const inline = document.createElement("script");
    if (nonce) inline.nonce = nonce;
    inline.textContent = `
      window.dataLayer = window.dataLayer || [];
      function gtag(){dataLayer.push(arguments);}
      gtag('js', new Date());
      gtag('config', '${GA_MEASUREMENT_ID}', {
        page_path: window.location.pathname,
      });
    `;
    document.head.appendChild(inline);

    return () => {
      s.remove();
      inline.remove();
    };
  }, [allowed]);

  return null;
}
