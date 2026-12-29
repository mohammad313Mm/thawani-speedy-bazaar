// Requests geolocation permission on app start. Push-notification permission
// is owned by src/lib/push-notifications.ts; customers are asked after this one.
// Native (Capacitor) only — on the web every step is a safe no-op.

import { useEffect } from "react";
import { markLocationPromptSettled } from "../lib/native-prompts";

function isNative(): boolean {
  const w = window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } };
  return Boolean(w.Capacitor?.isNativePlatform?.());
}

const MAX_GPS_ATTEMPTS = 3;

async function setupGeolocation(attempt = 1): Promise<void> {
  try {
    const { Geolocation } = await import("@capacitor/geolocation");
    let status = await Geolocation.checkPermissions();
    if (status.location !== "granted") {
      status = await Geolocation.requestPermissions({
        permissions: ["location", "coarseLocation"],
      });
    }

    if (status.location !== "granted") {
      if (attempt < MAX_GPS_ATTEMPTS) {
        alert("عذراً، تطبيق ثواني يتطلب تفعيل الموقع الجغرافي (GPS) لعمل الخدمات بشكل صحيح.");
        return setupGeolocation(attempt + 1);
      }
      markLocationPromptSettled();
      return;
    }

    markLocationPromptSettled();
    await Geolocation.getCurrentPosition({ enableHighAccuracy: true, timeout: 15000 });
  } catch (err) {
    markLocationPromptSettled();
    console.error("[permissions] geolocation setup failed", err);
  }
}

export function useAppPermissions() {
  useEffect(() => {
    if (typeof window === "undefined" || !isNative()) return;
    let cancelled = false;
    void (async () => {
      if (!cancelled) await setupGeolocation();
    })();
    return () => {
      cancelled = true;
    };
  }, []);
}

export default useAppPermissions;
