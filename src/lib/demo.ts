import { DEMO_CODE } from "./config";
import { tr } from "@/i18n";
import { distanceM, lerp, offsetM } from "./geo";
import { readJSON, writeJSON } from "./storage";
import type { LatLng, Member, Session, Stop } from "./types";

export const DEMO_STOPS: Stop[] = [
  { id: "d1", name: "Nhà hát Thành phố", lat: 10.7765, lng: 106.7031, plannedAt: "20:00", note: "Tập trung đầu buổi" },
  { id: "d2", name: "Phố đi bộ Nguyễn Huệ", lat: 10.7739, lng: 106.70395, plannedAt: "20:45", note: "Dạo phố, ăn vặt" },
  { id: "d3", name: "Bến Bạch Đằng", lat: 10.7742, lng: 106.707, plannedAt: "22:00", note: "Xem pháo hoa" },
  { id: "d4", name: "Chợ Bến Thành", lat: 10.7725, lng: 106.69805, plannedAt: "00:30", note: "Ăn khuya" },
];

export function demoSession(ownerId: string): Session {
  return {
    id: "demo",
    code: DEMO_CODE,
    name: tr("Nguyễn Huệ giao thừa"),
    ownerId,
    alertRadiusM: 100,
    endsAt: new Date(Date.now() + 3 * 3600_000).toISOString(),
    status: "live",
    currentStop: 1,
    stops: DEMO_STOPS.map((s) => ({ ...s, note: s.note ? tr(s.note) : s.note })),
    createdAt: new Date().toISOString(),
    demo: true,
  };
}

/** Simulation clock: starts when the demo is first opened, restarts after an hour. */
export function demoEpoch(): number {
  const key = "tagalong:demo-epoch";
  const saved = readJSON<number | null>(key, null);
  const now = Date.now();
  if (saved && now - saved < 3600_000) return saved;
  const start = now - 60_000; // start a minute into the walk
  writeJSON(key, start);
  return start;
}

// Walk plan: [from stop, to stop, walk seconds, dwell seconds at destination]
const LEGS: [number, number, number, number][] = [
  [0, 1, 240, 240],
  [1, 2, 240, 240],
  [2, 3, 600, 600],
];

/** Where the (simulated) group is after `sec` seconds. */
export function demoCentroid(sec: number): LatLng {
  let t = sec;
  for (const [a, b, walk, dwell] of LEGS) {
    if (t < walk) return lerp(DEMO_STOPS[a], DEMO_STOPS[b], t / walk);
    t -= walk;
    if (t < dwell) return DEMO_STOPS[b];
    t -= dwell;
  }
  return DEMO_STOPS[DEMO_STOPS.length - 1];
}

/** Index of the stop the simulated group is heading to (or standing at). */
export function demoCurrentStop(sec: number): number {
  let t = sec;
  for (const [, b, walk, dwell] of LEGS) {
    if (t < walk + dwell) return b;
    t -= walk + dwell;
  }
  return DEMO_STOPS.length - 1;
}

type BotSpec = { id: string; name: string; color: string; n: number; e: number; battery: number; kind?: "wander" | "stale" | "left" };

const BOTS: BotSpec[] = [
  { id: "bot-quan", name: "Quân", color: "#F0A35E", n: 12, e: 8, battery: 71 },
  { id: "bot-nhi", name: "Nhi", color: "#6FA8E8", n: -10, e: 14, battery: 18 },
  { id: "bot-tam", name: "Tâm", color: "#E8866B", n: 6, e: -12, battery: 64 },
  { id: "bot-duc", name: "Đức", color: "#5CC9A7", n: -14, e: -6, battery: 55 },
  { id: "bot-phuong", name: "Phương", color: "#E07FB0", n: 3, e: 18, battery: 82 },
  { id: "bot-khoa", name: "Khoa", color: "#66BEDE", n: 18, e: -2, battery: 47 },
  { id: "bot-lan", name: "Lan", color: "#A98BE0", n: 0, e: 0, battery: 64, kind: "wander" },
  { id: "bot-huy", name: "Huy", color: "#9FB0E6", n: 0, e: 0, battery: 33, kind: "stale" },
  { id: "bot-bao", name: "Bảo", color: "#8791E8", n: 0, e: 0, battery: 58, kind: "left" },
];

/** Deterministic bot positions, so every open tab sees the same simulation. */
export function demoBots(now: number, epoch: number): Member[] {
  const sec = (now - epoch) / 1000;
  const c = demoCentroid(sec);
  return BOTS.map((b, i) => {
    const wobble = Math.sin(sec / 9 + i) * 4;
    let p = offsetM(c, b.n + wobble, b.e + Math.cos(sec / 11 + i) * 4);
    let t = now;
    let appState: Member["appState"] = "active";
    if (b.kind === "wander") {
      // every 4 minutes Lan drifts up to ~170 m away for about 2 minutes
      const phase = sec % 240;
      const away = phase < 40 ? 0 : phase < 160 ? Math.min(170, (phase - 40) * 3) : Math.max(0, 170 - (phase - 160) * 4);
      p = offsetM(c, away * 0.75, away * 0.66);
    }
    if (b.kind === "stale") {
      t = now - 3 * 60_000;
      p = offsetM(demoCentroid(Math.max(0, sec - 180)), -40, -60);
    }
    if (b.kind === "left") {
      t = now - 2 * 60_000;
      appState = "left_app";
      p = offsetM(demoCentroid(Math.max(0, sec - 120)), -25, 30);
    }
    return {
      id: b.id,
      name: b.name,
      color: b.color,
      role: "member",
      joinedAt: epoch + i,
      lastSeenAt: t,
      appState,
      bot: true,
      battery: b.battery,
      loc: { ...p, acc: 8, t },
    } satisfies Member;
  });
}

/** Simulated position for the current user in the demo session. */
export function demoMe(now: number, epoch: number): LatLng {
  const sec = (now - epoch) / 1000;
  return offsetM(demoCentroid(sec), -4, 2);
}

/** Pre-baked trail for a bot: positions over the last 15 minutes. */
export function demoTrail(botId: string, now: number, epoch: number): { lat: number; lng: number; t: number }[] {
  const out: { lat: number; lng: number; t: number }[] = [];
  for (let back = 15 * 60; back >= 0; back -= 20) {
    const t = now - back * 1000;
    if (t < epoch) continue;
    const m = demoBots(t, epoch).find((b) => b.id === botId);
    if (m?.loc && m.appState === "active" && t - m.loc.t < 1000) out.push({ lat: m.loc.lat, lng: m.loc.lng, t });
  }
  return out;
}

export function demoDistanceWalked(now: number, epoch: number): number {
  let d = 0;
  let prev = demoCentroid(0);
  for (let s = 20; s <= (now - epoch) / 1000; s += 20) {
    const p = demoCentroid(s);
    d += distanceM(prev, p);
    prev = p;
  }
  return d;
}
