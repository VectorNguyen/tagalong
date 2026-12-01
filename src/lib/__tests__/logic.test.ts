import { describe, expect, it } from "vitest";
import { distanceM, groupCenter, offsetM } from "../geo";
import { evaluateSeparation, emptySeparationState, OVER_FOR_MS, COOLDOWN_MS } from "../separation";
import { shouldAdvance, moveStop } from "../stops";
import { sendInterval, shouldSend, FAST_INTERVAL_MS, SLOW_INTERVAL_MS } from "../adaptive";
import { presenceOf } from "../presence";
import type { Member, Stop } from "../types";

const base = { lat: 10.774, lng: 106.7038 };
const mk = (id: string, north: number, east: number, t: number, extra: Partial<Member> = {}): Member => ({
  id,
  name: id,
  color: "#fff",
  role: "member",
  joinedAt: 0,
  lastSeenAt: t,
  appState: "active",
  loc: { ...offsetM(base, north, east), t },
  ...extra,
});

describe("geo", () => {
  it("measures ~111 m per 0.001 deg latitude", () => {
    const d = distanceM(base, { lat: base.lat + 0.001, lng: base.lng });
    expect(d).toBeGreaterThan(110);
    expect(d).toBeLessThan(112);
  });
  it("offsetM round-trips distance", () => {
    expect(distanceM(base, offsetM(base, 100, 0))).toBeCloseTo(100, 0);
  });
  it("median centre ignores one outlier", () => {
    const pts = [offsetM(base, 0, 0), offsetM(base, 5, 0), offsetM(base, -5, 0), offsetM(base, 2000, 0)];
    expect(distanceM(groupCenter(pts)!, base)).toBeLessThan(10);
  });
});

describe("presence", () => {
  it("marks stale after 60 s and respects left_app", () => {
    const m = mk("a", 0, 0, 0);
    expect(presenceOf(m, 30_000)).toBe("live");
    expect(presenceOf(m, 61_000)).toBe("stale");
    expect(presenceOf({ ...m, appState: "left_app" }, 1_000)).toBe("left_app");
  });
});

describe("separation", () => {
  const group = (t: number, lanNorth: number) => [
    mk("a", 0, 0, t),
    mk("b", 5, 5, t),
    mk("c", -5, 3, t),
    mk("lan", lanNorth, 0, t),
  ];

  it("waits 30 s before alerting", () => {
    let st = emptySeparationState();
    let r = evaluateSeparation(group(0, 150), 100, 0, st);
    expect(r.separated).toContain("lan");
    expect(r.alerts).toHaveLength(0);
    st = r.state;
    r = evaluateSeparation(group(OVER_FOR_MS, 150), 100, OVER_FOR_MS, st);
    expect(r.alerts.map((a) => a.userId)).toEqual(["lan"]);
  });

  it("resets the timer when the member comes back", () => {
    let st = evaluateSeparation(group(0, 150), 100, 0, emptySeparationState()).state;
    st = evaluateSeparation(group(10_000, 20), 100, 10_000, st).state;
    const r = evaluateSeparation(group(35_000, 150), 100, 35_000, st);
    expect(r.alerts).toHaveLength(0);
  });

  it("does not repeat within 5 minutes unless 100 m further", () => {
    let st = evaluateSeparation(group(0, 150), 100, 0, emptySeparationState()).state;
    let r = evaluateSeparation(group(OVER_FOR_MS, 150), 100, OVER_FOR_MS, st);
    st = r.state;
    r = evaluateSeparation(group(60_000, 170), 100, 60_000, st);
    expect(r.alerts).toHaveLength(0);
    r = evaluateSeparation(group(90_000, 280), 100, 90_000, r.state);
    expect(r.alerts).toHaveLength(1);
    const later = OVER_FOR_MS + COOLDOWN_MS + 1;
    r = evaluateSeparation(group(later, 280), 100, later, r.state);
    expect(r.alerts).toHaveLength(0); // escalated alert at 90s reset the cooldown
  });

  it("ignores stale and left-app members", () => {
    const t = 200_000;
    const ms = [
      mk("a", 0, 0, t),
      mk("b", 5, 5, t),
      mk("stale", 500, 0, 0),
      mk("gone", 500, 0, t, { appState: "left_app" }),
    ];
    let st = evaluateSeparation(ms, 100, t, emptySeparationState()).state;
    const r = evaluateSeparation(ms, 100, t + OVER_FOR_MS, st);
    expect(r.separated).toEqual([]);
    st = r.state;
    expect(st.lastAlert).toEqual({});
  });
});

describe("stops", () => {
  const stops: Stop[] = [
    { id: "1", name: "A", ...offsetM(base, 0, 0) },
    { id: "2", name: "B", ...offsetM(base, 500, 0) },
  ];
  it("advances when 80% live members arrived", () => {
    const t = 1000;
    const ms = [mk("a", 10, 0, t), mk("b", -10, 0, t), mk("c", 0, 20, t), mk("d", 0, -30, t), mk("e", 300, 0, t)];
    expect(shouldAdvance(stops, 0, ms, t)).toBe(true);
    const ms2 = [...ms.slice(0, 3), mk("d", 200, 0, t), mk("e", 300, 0, t)];
    expect(shouldAdvance(stops, 0, ms2, t)).toBe(false);
  });
  it("never advances past the last stop", () => {
    expect(shouldAdvance(stops, 1, [mk("a", 500, 0, 0)], 0)).toBe(false);
  });
  it("reorders stops", () => {
    expect(moveStop([1, 2, 3, 4], 0, 2)).toEqual([2, 3, 1, 4]);
  });
});

describe("adaptive sending", () => {
  it("sends fast when moving or near the edge, slow otherwise", () => {
    expect(sendInterval({ speedMs: 1.2, distanceToCenterM: 10, thresholdM: 100 })).toBe(FAST_INTERVAL_MS);
    expect(sendInterval({ speedMs: 0, distanceToCenterM: 80, thresholdM: 100 })).toBe(FAST_INTERVAL_MS);
    expect(sendInterval({ speedMs: 0, distanceToCenterM: 10, thresholdM: 100 })).toBe(SLOW_INTERVAL_MS);
  });
  it("throttles by interval but sends early on big moves", () => {
    expect(shouldSend({ now: 1000, lastSentAt: null, movedSinceLastM: 0, intervalMs: 30_000 })).toBe(true);
    expect(shouldSend({ now: 5000, lastSentAt: 1000, movedSinceLastM: 2, intervalMs: 30_000 })).toBe(false);
    expect(shouldSend({ now: 5000, lastSentAt: 1000, movedSinceLastM: 20, intervalMs: 30_000 })).toBe(true);
    expect(shouldSend({ now: 31_000, lastSentAt: 1000, movedSinceLastM: 0, intervalMs: 30_000 })).toBe(true);
  });
});

import { fileSlug, fitView, mercator, recapToGpx } from "../recapExport";

describe("recap export", () => {
  const r = {
    code: "123456",
    name: "Đi <Nguyễn Huệ> & ăn",
    startedAt: Date.UTC(2026, 11, 1, 12),
    endedAt: Date.UTC(2026, 11, 1, 14),
    stops: [{ id: "s1", name: "Chợ Bến Thành", lat: 10.7725, lng: 106.698, note: "Ăn khuya" }],
    stopsReached: 1,
    separations: 0,
    members: [
      { id: "a", name: "An", color: "#fff", distanceM: 100, path: [{ lat: 10.77, lng: 106.7 }, { lat: 10.771, lng: 106.701 }] },
      { id: "b", name: "Bình", color: "#000", distanceM: 0, path: [] },
    ],
  };

  it("slugs Vietnamese names", () => {
    expect(fileSlug("Đi Nguyễn Huệ giao thừa!")).toBe("di-nguyen-hue-giao-thua");
    expect(fileSlug("!!!")).toBe("tagalong");
  });

  it("writes valid GPX with waypoints, tracks and escaped names", () => {
    const gpx = recapToGpx(r);
    expect(gpx).toContain('<wpt lat="10.7725" lon="106.698"><name>Chợ Bến Thành</name><desc>Ăn khuya</desc></wpt>');
    expect(gpx).toContain("<name>Đi &lt;Nguyễn Huệ&gt; &amp; ăn</name>");
    expect(gpx.match(/<trk>/g)).toHaveLength(1); // empty paths are skipped
    expect(gpx).toContain("<time>2026-12-01T12:00:00.000Z</time></trkpt>");
    expect(gpx).toContain("<time>2026-12-01T14:00:00.000Z</time></trkpt>");
  });
});

describe("recap basemap fit", () => {
  it("keeps every point inside the padded view", () => {
    const pts = [
      { lat: 10.7799, lng: 106.6999 },
      { lat: 10.7725, lng: 106.69805 },
      { lat: 10.7739, lng: 106.70395 },
    ];
    const [w, h, pad] = [476, 310, 40];
    const v = fitView(pts, w, h, pad);
    const k = 256 * 2 ** v.zoom;
    for (const p of pts) {
      const [x, y] = mercator(p);
      const px = w / 2 + (x - v.cx) * k;
      const py = h / 2 + (y - v.cy) * k;
      expect(px).toBeGreaterThanOrEqual(pad - 0.01);
      expect(px).toBeLessThanOrEqual(w - pad + 0.01);
      expect(py).toBeGreaterThanOrEqual(pad - 0.01);
      expect(py).toBeLessThanOrEqual(h - pad + 0.01);
    }
    // centre converts back to the same mercator point
    const [cx, cy] = mercator({ lat: v.lat, lng: v.lng });
    expect(cx).toBeCloseTo(v.cx, 9);
    expect(cy).toBeCloseTo(v.cy, 9);
  });
});

import { pickPlace, validLatLng } from "../placeMatch";

describe("AI stop geocoding", () => {
  const turtleLake = { lat: 10.7826, lng: 106.6959 };
  it("prefers a confident hit near the model's estimate", () => {
    const p = pickPlace(
      [
        { lat: 10.8402, lng: 106.7701, name: "Ban Quản lý Đường sắt", confidence: 0.9, source: "photon" }, // far: wrong match
        { lat: 10.7826, lng: 106.6959, name: "Hồ Con Rùa", confidence: 1, source: "geoapify" },
      ],
      { lat: 10.7828, lng: 106.6957 },
    );
    expect(p).toMatchObject({ ...turtleLake, via: "geoapify" });
  });
  it("falls back to the estimate when every hit is far or unsure", () => {
    const est = { lat: 10.7797, lng: 106.699 };
    const p = pickPlace([{ lat: 10.7863, lng: 106.7085, name: "Cá sấu", confidence: 0, source: "geoapify" }], est);
    expect(p).toMatchObject({ ...est, via: "model" });
  });
  it("without an estimate only trusts high confidence", () => {
    expect(pickPlace([{ ...turtleLake, name: "x", confidence: 0.6, source: "photon" }], null)).toBeNull();
    expect(pickPlace([{ ...turtleLake, name: "x", confidence: 1, source: "geoapify" }], null)).toMatchObject(turtleLake);
  });
  it("validates coordinates", () => {
    expect(validLatLng({ lat: "10.7", lng: 106.7 })).toEqual({ lat: 10.7, lng: 106.7 });
    expect(validLatLng({ lat: 0, lng: 0 })).toBeNull();
    expect(validLatLng({ lat: 95, lng: 1 })).toBeNull();
    expect(validLatLng(undefined)).toBeNull();
  });
});
