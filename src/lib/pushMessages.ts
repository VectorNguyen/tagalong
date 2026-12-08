import { trIn, type Lang } from "@/i18n/translate";

/** Validation and wording for /api/push (kept out of the route file so it can be unit tested). */

export type PushEventIn =
  | { kind: "separation"; userId: string; name: string; distance: string; stop?: string }
  | { kind: "nudge"; to: string; from: string }
  | { kind: "rollcall"; by: string };

export type PushTarget = { user_id: string; endpoint: string; p256dh: string; auth: string; lang: Lang };

export const UUID = /^[0-9a-f-]{36}$/i;
const clip = (v: unknown, n = 40) => (typeof v === "string" ? v.slice(0, n) : "");

export function parseEvent(e: unknown): PushEventIn | null {
  if (!e || typeof e !== "object") return null;
  const o = e as Record<string, unknown>;
  if (o.kind === "separation" && typeof o.userId === "string" && UUID.test(o.userId))
    return { kind: "separation", userId: o.userId, name: clip(o.name), distance: clip(o.distance, 12), stop: clip(o.stop, 60) || undefined };
  if (o.kind === "nudge" && typeof o.to === "string" && UUID.test(o.to)) return { kind: "nudge", to: o.to, from: clip(o.from) };
  if (o.kind === "rollcall") return { kind: "rollcall", by: clip(o.by) };
  return null;
}

/** The notification each member sees, in their own language. */
export function messageFor(e: PushEventIn, t: Pick<PushTarget, "user_id" | "lang">): { title: string; body: string } {
  const l = t.lang;
  if (e.kind === "separation") {
    if (t.user_id === e.userId)
      return {
        title: trIn(l, "Bạn đang xa nhóm"),
        body: e.stop ? trIn(l, "Quay về {name}", { name: e.stop }) : trIn(l, "Mở Tagalong để xem nhóm"),
      };
    return { title: trIn(l, "Có người tách nhóm"), body: trIn(l, "{name} đang cách nhóm {d}", { name: e.name, d: e.distance }) };
  }
  if (e.kind === "nudge") return { title: "Tagalong", body: trIn(l, "{name} đang gọi bạn quay về", { name: e.from }) };
  return { title: "Tagalong", body: trIn(l, "{name} bắt đầu điểm danh", { name: e.by }) };
}
