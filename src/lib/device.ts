"use client";

type WakeLockSentinelLike = { release: () => Promise<void>; released?: boolean };

let sentinel: WakeLockSentinelLike | null = null;

/** FR-LOC-02: keep the screen on so the browser keeps reporting location. */
export async function acquireWakeLock(): Promise<boolean> {
  const wl = (navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<WakeLockSentinelLike> } }).wakeLock;
  if (!wl) return false;
  try {
    sentinel = await wl.request("screen");
    return true;
  } catch {
    return false;
  }
}

export async function releaseWakeLock(): Promise<void> {
  try {
    await sentinel?.release();
  } catch {
    /* already released */
  }
  sentinel = null;
}

export const wakeLockSupported = () => typeof navigator !== "undefined" && "wakeLock" in navigator;

export async function batteryLevel(): Promise<number | null> {
  const nav = navigator as Navigator & { getBattery?: () => Promise<{ level: number }> };
  if (!nav.getBattery) return null;
  try {
    const b = await nav.getBattery();
    return Math.round(b.level * 100);
  } catch {
    return null;
  }
}

export function notify(title: string, body: string): void {
  if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
  try {
    // Prefer the service worker so it also works when installed as a PWA.
    navigator.serviceWorker?.ready
      .then((reg) => reg.showNotification(title, { body, icon: "/icons/192", tag: "tagalong-alert" }))
      .catch(() => new Notification(title, { body }));
  } catch {
    /* ignore */
  }
}

export async function askNotificationPermission(): Promise<NotificationPermission | "unsupported"> {
  if (typeof Notification === "undefined") return "unsupported";
  if (Notification.permission !== "default") return Notification.permission;
  return Notification.requestPermission();
}

export function vibrate(pattern: number[]): void {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* ignore */
  }
}

export const isIOS = () => typeof navigator !== "undefined" && /iPhone|iPad|iPod/.test(navigator.userAgent);
export const isStandalone = () =>
  typeof window !== "undefined" &&
  (window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true);
