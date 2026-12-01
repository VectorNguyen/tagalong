import { distanceM, groupCenter } from "./geo";
import { presenceOf } from "./presence";
import type { LatLng, Member, SeparationAlert } from "./types";

export const OVER_FOR_MS = 30_000;
export const COOLDOWN_MS = 5 * 60_000;
export const ESCALATE_EXTRA_M = 100;

export type SeparationState = {
  /** userId -> first time they were seen beyond the threshold */
  overSince: Record<string, number>;
  /** userId -> last alert issued */
  lastAlert: Record<string, { t: number; distanceM: number }>;
};

export const emptySeparationState = (): SeparationState => ({ overSince: {}, lastAlert: {} });

export type SeparationResult = {
  center: LatLng | null;
  distances: Record<string, number>;
  alerts: SeparationAlert[];
  /** users currently beyond the threshold (alerted or not) */
  separated: string[];
  state: SeparationState;
};

/**
 * Detect members who drifted away from the group (FR-ALR-01, 04, 05).
 * - centre is the median of live members
 * - a member must stay beyond the threshold for 30 s before an alert
 * - no repeat alert within 5 min unless 100 m further away
 * - stale / left-app / hidden members never trigger alerts
 */
export function evaluateSeparation(
  members: Member[],
  thresholdM: number,
  now: number,
  prev: SeparationState,
): SeparationResult {
  const live = members.filter((m) => presenceOf(m, now) === "live" && m.loc);
  const center = groupCenter(live.map((m) => m.loc!));
  const state: SeparationState = { overSince: {}, lastAlert: { ...prev.lastAlert } };
  const distances: Record<string, number> = {};
  const alerts: SeparationAlert[] = [];
  const separated: string[] = [];

  if (!center || live.length < 2) return { center, distances, alerts, separated, state };

  for (const m of live) {
    const d = distanceM(m.loc!, center);
    distances[m.id] = d;
    if (d <= thresholdM) continue;
    separated.push(m.id);
    const since = prev.overSince[m.id] ?? now;
    state.overSince[m.id] = since;
    if (now - since < OVER_FOR_MS) continue;
    const last = prev.lastAlert[m.id];
    const cooled = !last || now - last.t >= COOLDOWN_MS;
    const escalated = !!last && d >= last.distanceM + ESCALATE_EXTRA_M;
    if (cooled || escalated) {
      alerts.push({ userId: m.id, distanceM: d, t: now });
      state.lastAlert[m.id] = { t: now, distanceM: d };
    }
  }
  return { center, distances, alerts, separated, state };
}
