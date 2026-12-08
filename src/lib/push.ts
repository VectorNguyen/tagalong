"use client";
import { getLang } from "@/i18n";
import { getSupabase } from "./supabase";

/** Public half of the VAPID key pair. The private half lives only on the server (VAPID_PRIVATE_KEY). */
const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";

export type PushEvent =
  | { kind: "separation"; userId: string; name: string; distance: string; stop?: string }
  | { kind: "nudge"; to: string; from: string }
  | { kind: "rollcall"; by: string };

export function pushSupported(): boolean {
  return typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && typeof Notification !== "undefined";
}

/** Push needs a Supabase backend and a VAPID key; demo mode keeps using in-page notifications only. */
export function pushAvailable(): boolean {
  return Boolean(VAPID_PUBLIC_KEY && getSupabase()) && pushSupported();
}

function keyBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const pad = "=".repeat((4 - (base64url.length % 4)) % 4);
  const raw = atob((base64url + pad).replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

/**
 * Subscribe this device to the group's alerts. Needs notification permission already granted.
 * Safe to call repeatedly: the browser reuses its subscription and the row is upserted.
 */
export async function enablePush(sessionId: string): Promise<boolean> {
  if (!pushAvailable() || Notification.permission !== "granted") return false;
  try {
    const reg = await navigator.serviceWorker.ready;
    const sub =
      (await reg.pushManager.getSubscription()) ??
      (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(VAPID_PUBLIC_KEY) }));
    const json = sub.toJSON();
    if (!json.endpoint || !json.keys?.p256dh || !json.keys.auth) return false;
    const { error } = await getSupabase()!
      .from("push_subscriptions")
      .upsert(
        { session_id: sessionId, endpoint: json.endpoint, p256dh: json.keys.p256dh, auth: json.keys.auth, lang: getLang() },
        { onConflict: "session_id,endpoint" },
      );
    return !error;
  } catch {
    return false;
  }
}

/** Ask the server to push an alert to the other members' devices (best effort, never throws). */
export async function sendPush(session: { id: string; code: string }, event: PushEvent): Promise<void> {
  if (!pushAvailable()) return;
  try {
    const { data } = await getSupabase()!.auth.getSession();
    const token = data.session?.access_token;
    if (!token) return;
    await fetch("/api/push", {
      method: "POST",
      keepalive: true,
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify({ sessionId: session.id, code: session.code, event }),
    });
  } catch {
    /* offline: the in-app alert still shows */
  }
}
