export const FAST_INTERVAL_MS = 4_000;
export const SLOW_INTERVAL_MS = 30_000;
export const MOVING_SPEED_MS = 0.7; // m/s, slow walk
export const NEAR_EDGE_RATIO = 0.7;
export const MIN_MOVE_M = 15;

/** How often to send location (FR-LOC-03). */
export function sendInterval(opts: {
  speedMs: number | null;
  distanceToCenterM: number | null;
  thresholdM: number;
}): number {
  const moving = (opts.speedMs ?? 0) >= MOVING_SPEED_MS;
  const nearEdge =
    opts.distanceToCenterM != null && opts.distanceToCenterM > opts.thresholdM * NEAR_EDGE_RATIO;
  return moving || nearEdge ? FAST_INTERVAL_MS : SLOW_INTERVAL_MS;
}

/** Decide whether a new GPS reading should be sent now. */
export function shouldSend(opts: {
  now: number;
  lastSentAt: number | null;
  movedSinceLastM: number;
  intervalMs: number;
}): boolean {
  if (opts.lastSentAt == null) return true;
  if (opts.movedSinceLastM >= MIN_MOVE_M && opts.now - opts.lastSentAt >= 2_000) return true;
  return opts.now - opts.lastSentAt >= opts.intervalMs;
}
