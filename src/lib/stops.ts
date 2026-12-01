import { distanceM } from "./geo";
import { presenceOf } from "./presence";
import type { Member, Stop, StopStatus } from "./types";

export const ARRIVAL_RADIUS_M = 50;
export const ADVANCE_RATIO = 0.8;

export function stopStatus(index: number, current: number): StopStatus {
  if (index < current) return "done";
  if (index === current) return "current";
  return "next";
}

/** Members (live) within 50 m of the stop (FR-ROUTE-06). */
export function arrivedMembers(stop: Stop, members: Member[], now: number): Member[] {
  return members.filter(
    (m) => presenceOf(m, now) === "live" && m.loc && distanceM(m.loc, stop) <= ARRIVAL_RADIUS_M,
  );
}

/**
 * Should the group move on to the next stop? (FR-ROUTE-07)
 * True when at least 80% of live members have arrived at the current stop.
 */
export function shouldAdvance(
  stops: Stop[],
  current: number,
  members: Member[],
  now: number,
): boolean {
  if (current >= stops.length - 1) return false;
  const live = members.filter((m) => presenceOf(m, now) === "live");
  if (live.length === 0) return false;
  const arrived = arrivedMembers(stops[current], members, now).length;
  return arrived / live.length >= ADVANCE_RATIO;
}

export function moveStop<T>(list: T[], from: number, to: number): T[] {
  const copy = [...list];
  const [item] = copy.splice(from, 1);
  copy.splice(to, 0, item);
  return copy;
}
