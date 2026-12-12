"use client";

import { useEffect, useCallback } from "react";
import { useAuthStore } from "@/stores/auth-store";
import { usePWAStore, type BeforeInstallPromptEvent } from "@/stores/pwa-store";

const VAPID_PUBLIC_KEY =
  "BEl62fvPt8wH6akM79S7obRchLc8EnqN_9v-0L_W-UCtoMvSthvXWH9yvx0sh-8si9EGZdyZhyFr-Ssv9-Uz-NE";

export function PWALogic() {
  const { user } = useAuthStore();
  const { setDeferredPrompt, setIsInstalled } = usePWAStore();

  const subscribeUser = useCallback(async (registration: ServiceWorkerRegistration) => {
    try {
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: VAPID_PUBLIC_KEY,
      });

      await fetch("/api/notifications/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Requested-With": "XMLHttpRequest" },
        body: JSON.stringify(subscription),
      });
    } catch {
      // Push subscription requires HTTPS & explicit permission
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone);
    setIsInstalled(standalone);

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js")
        .then(() => {
          if (user && "Notification" in window && Notification.permission === "granted") {
            navigator.serviceWorker.ready.then((reg) => subscribeUser(reg));
          }
        })
        .catch(() => {});
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, [user, subscribeUser, setDeferredPrompt, setIsInstalled]);

  return null;
}

export async function requestNotificationPermission() {
  if (!("Notification" in window)) return false;

  const permission = await Notification.requestPermission();
  if (permission === "granted" && "serviceWorker" in navigator) {
    await navigator.serviceWorker.ready;
    return true;
  }
  return false;
}
