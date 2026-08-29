"use client";

import { useEffect, useState } from "react";

export function isStandalone() {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as any).standalone === true
  );
}

export function usePushDeviceStatus() {
  const [supported, setSupported] = useState(false);
  const [installed, setInstalled] = useState(false);
  const [subscribed, setSubscribed] = useState(false);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    async function init() {
      const hasSupport =
        "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
      setSupported(hasSupport);
      setInstalled(isStandalone());
      if (hasSupport) {
        setPermissionDenied(Notification.permission === "denied");
        const registration = await navigator.serviceWorker.ready;
        const existing = await registration.pushManager.getSubscription();
        setSubscribed(!!existing);
      }
      setReady(true);
    }
    init();
  }, []);

  return { supported, installed, subscribed, permissionDenied, ready, setSubscribed };
}