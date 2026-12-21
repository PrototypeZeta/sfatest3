'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

export function AnalyticsScripts() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [trackingId, setTrackingId] = useState<string | null>(null);
  const loadedIdRef = useRef<string | null>(null);
  const lastTrackedUrlRef = useRef<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/settings/fiscal')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active) return;
        const id =
          typeof data?.effectiveGaMeasurementId === 'string' &&
          data.effectiveGaMeasurementId.trim()
            ? data.effectiveGaMeasurementId.trim().toUpperCase()
            : null;
        setTrackingId(id);
      })
      .catch(() => {
        if (!active) return;
        const fallback = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID?.trim().toUpperCase() || null;
        setTrackingId(fallback);
      });
    return () => {
      active = false;
    };
  }, []);

  // Load GA4 or GTM script once for the active trackingId
  useEffect(() => {
    if (!trackingId || loadedIdRef.current === trackingId) return;
    loadedIdRef.current = trackingId;

    if (trackingId.startsWith('G-')) {
      const scriptId = `zeta-ga4-script-${trackingId}`;
      if (!document.getElementById(scriptId)) {
        const script = document.createElement('script');
        script.id = scriptId;
        script.async = true;
        script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(trackingId)}`;
        document.head.appendChild(script);
      }

      window.dataLayer = window.dataLayer || [];
      if (!window.gtag) {
        window.gtag = function gtag(...args: unknown[]) {
          window.dataLayer?.push(args);
        };
      }
      window.gtag('js', new Date());
      // send_page_view: false にして、下の pathname/searchParams effect で SPA 遷移を含め正確に1回ずつ送信
      window.gtag('config', trackingId, { send_page_view: false });
    } else if (trackingId.startsWith('GTM-')) {
      const scriptId = `zeta-gtm-script-${trackingId}`;
      if (!document.getElementById(scriptId)) {
        window.dataLayer = window.dataLayer || [];
        window.dataLayer.push({ 'gtm.start': new Date().getTime(), event: 'gtm.js' });
        const script = document.createElement('script');
        script.id = scriptId;
        script.async = true;
        script.src = `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(trackingId)}`;
        document.head.appendChild(script);
      }
    }
  }, [trackingId]);

  // Track initial page view & SPA route changes for GA4
  useEffect(() => {
    if (!trackingId || !trackingId.startsWith('G-')) return;
    const qs = searchParams?.toString();
    const pagePath = qs ? `${pathname}?${qs}` : pathname;
    const dedupKey = `${trackingId}:${pagePath}`;
    if (lastTrackedUrlRef.current === dedupKey) return;
    lastTrackedUrlRef.current = dedupKey;

    if (typeof window.gtag === 'function') {
      window.gtag('event', 'page_view', {
        page_path: pagePath,
        page_location: window.location.href,
        page_title: document.title,
      });
    }
  }, [trackingId, pathname, searchParams]);

  return null;
}
