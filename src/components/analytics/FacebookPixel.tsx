"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, Suspense } from "react";

const candidatePixelId = process.env.NEXT_PUBLIC_FACEBOOK_PIXEL_ID || "1859426622080634";
const PIXEL_ID = /^\d{5,20}$/.test(candidatePixelId) ? candidatePixelId : "";

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
    _fbq?: (...args: unknown[]) => void;
  }
}

function FacebookPixelInner() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    if (!PIXEL_ID || window.fbq) return;

    const queue: unknown[][] = [];
    const fbq = ((...args: unknown[]) => { queue.push(args); }) as Window["fbq"] & {
      queue?: unknown[][];
      loaded?: boolean;
      version?: string;
      push?: Window["fbq"];
    };
    fbq.queue = queue;
    fbq.loaded = true;
    fbq.version = "2.0";
    fbq.push = fbq;
    window.fbq = fbq;
    window._fbq = fbq;
    fbq("init", PIXEL_ID);

    const script = document.createElement("script");
    script.async = true;
    script.src = "https://connect.facebook.net/en_US/fbevents.js";
    const nonce = document.querySelector<HTMLScriptElement>("script[nonce]")?.nonce;
    if (nonce) script.nonce = nonce;
    document.head.appendChild(script);
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined" && window.fbq) {
      window.fbq("track", "PageView");
    }
  }, [pathname, searchParams]);

  return (
    <>
      {PIXEL_ID && <noscript>
        <img
          src={`https://www.facebook.com/tr?id=${PIXEL_ID}&ev=PageView&noscript=1`}
          height="1"
          width="1"
          style={{ display: "none" }}
          alt=""
        />
      </noscript>}
    </>
  );
}

export function FacebookPixel() {
  return (
    <Suspense fallback={null}>
      <FacebookPixelInner />
    </Suspense>
  );
}

// Helper functions for tracking events
export function trackEvent(eventName: string, parameters?: Record<string, unknown>) {
  if (typeof window !== "undefined" && window.fbq) {
    window.fbq("track", eventName, parameters);
  }
}

export function trackCustomEvent(eventName: string, parameters?: Record<string, unknown>) {
  if (typeof window !== "undefined" && window.fbq) {
    window.fbq("trackCustom", eventName, parameters);
  }
}

// E-commerce event helpers
export function trackAddToCart(value: number, currency = "AOA", contentId?: string, contentName?: string) {
  trackEvent("AddToCart", {
    value,
    currency,
    content_ids: contentId ? [contentId] : undefined,
    content_name: contentName,
  });
}

export function trackInitiateCheckout(value: number, currency = "AOA", contentIds?: string[], contentType = "product") {
  trackEvent("InitiateCheckout", {
    value,
    currency,
    content_ids: contentIds,
    content_type: contentType,
    num_items: contentIds?.length,
  });
}

export function trackPurchase(value: number, currency = "AOA", orderId?: string, contentIds?: string[], numItems?: number) {
  trackEvent("Purchase", {
    value,
    currency,
    order_id: orderId,
    content_ids: contentIds,
    num_items: numItems,
  });
}

export function trackViewContent(value: number, currency = "AOA", contentId?: string, contentName?: string, contentType = "product") {
  trackEvent("ViewContent", {
    value,
    currency,
    content_ids: contentId ? [contentId] : undefined,
    content_name: contentName,
    content_type: contentType,
  });
}

export function trackSearch(searchString: string) {
  trackEvent("Search", {
    search_string: searchString,
  });
}

export function trackContact() {
  trackEvent("Contact");
}

export function trackLead() {
  trackEvent("Lead");
}

export function trackCompleteRegistration() {
  trackEvent("CompleteRegistration");
}
