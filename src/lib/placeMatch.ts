import { distanceM } from "./geo";
import type { LatLng } from "./types";

export type Candidate = LatLng & { name: string; confidence: number; source: "geoapify" | "photon" };

/** How far a geocoder hit may be from the model's own estimate before we distrust it. */
export const MAX_DRIFT_M = 1500;

/**
 * Pick the geocoder hit for an AI-suggested stop.
 * - with a model estimate: nearest confident hit within MAX_DRIFT_M, otherwise the estimate itself
 *   (models know famous landmarks well; geocoders often match the wrong place by name)
 * - without one: only a high-confidence hit
 */
export function pickPlace(cands: Candidate[], estimate: LatLng | null, minConfidence = 0.5): (LatLng & { via: string }) | null {
  const ok = cands.filter((c) => c.confidence >= minConfidence);
  if (estimate) {
    const near = ok
      .map((c) => ({ c, d: distanceM(c, estimate) }))
      .filter((x) => x.d <= MAX_DRIFT_M)
      .sort((a, b) => a.d - b.d)[0];
    if (near) return { lat: near.c.lat, lng: near.c.lng, via: near.c.source };
    return { ...estimate, via: "model" };
  }
  const best = ok.sort((a, b) => b.confidence - a.confidence)[0];
  return best && best.confidence >= 0.8 ? { lat: best.lat, lng: best.lng, via: best.source } : null;
}

export function validLatLng(p: { lat?: unknown; lng?: unknown } | undefined): LatLng | null {
  const lat = Number(p?.lat);
  const lng = Number(p?.lng);
  return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 85 && Math.abs(lng) <= 180 && (lat || lng)
    ? { lat, lng }
    : null;
}
