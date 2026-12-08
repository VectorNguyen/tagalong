import type { Member } from "./types";
import { tr } from "@/i18n";

export const STALE_AFTER_MS = 60_000;

export type PresenceStatus = "live" | "stale" | "left_app" | "hidden" | "unknown";

/** How a member should be shown: live, stale ("Mất sóng"), left app or hidden. */
export function presenceOf(m: Member, now: number): PresenceStatus {
  if (m.hidden) return "hidden";
  if (!m.loc) return "unknown";
  if (m.appState === "left_app") return "left_app";
  if (now - Math.max(m.loc.t, m.lastSeenAt) > STALE_AFTER_MS) return "stale";
  return "live";
}

export function minutesAgo(t: number, now: number): string {
  const m = Math.max(0, Math.round((now - t) / 60_000));
  if (m < 1) return tr("vừa xong");
  if (m < 60) return tr("{m} ph trước", { m });
  return tr("{h} giờ trước", { h: Math.floor(m / 60) });
}
