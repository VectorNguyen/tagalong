import type { LatLng } from "./types";

const R = 6371000;
const toRad = (d: number) => (d * Math.PI) / 180;

/** Great-circle distance in metres. */
export function distanceM(a: LatLng, b: LatLng): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
}

function median(values: number[]): number {
  const s = [...values].sort((x, y) => x - y);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** Group centre = coordinate-wise median (robust to one person wandering off). */
export function groupCenter(points: LatLng[]): LatLng | null {
  if (points.length === 0) return null;
  return { lat: median(points.map((p) => p.lat)), lng: median(points.map((p) => p.lng)) };
}

/** Linear interpolation between two points (good enough for short walking distances). */
export function lerp(a: LatLng, b: LatLng, f: number): LatLng {
  return { lat: a.lat + (b.lat - a.lat) * f, lng: a.lng + (b.lng - a.lng) * f };
}

/** Offset a point by metres north/east. */
export function offsetM(p: LatLng, northM: number, eastM: number): LatLng {
  const dLat = northM / R;
  const dLng = eastM / (R * Math.cos(toRad(p.lat)));
  return { lat: p.lat + (dLat * 180) / Math.PI, lng: p.lng + (dLng * 180) / Math.PI };
}

/** Total length of a path in metres. */
export function pathLengthM(path: LatLng[]): number {
  let d = 0;
  for (let i = 1; i < path.length; i++) d += distanceM(path[i - 1], path[i]);
  return d;
}

export function formatDistance(m: number): string {
  if (m < 1000) return `${Math.round(m / 5) * 5} m`;
  return `${(m / 1000).toFixed(1).replace(".", ",")} km`;
}

export function walkingMinutes(m: number): number {
  return Math.max(1, Math.round(m / 75)); // ~4.5 km/h
}
