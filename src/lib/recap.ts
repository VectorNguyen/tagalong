"use client";
import { pathLengthM } from "./geo";
import { arrivedMembers } from "./stops";
import { readJSON, writeJSON } from "./storage";
import { getSupabase } from "./supabase";
import type { LatLng, LocationPoint, Member, Profile, Session } from "./types";

export type Recap = {
  code: string;
  name: string;
  startedAt: number;
  endedAt: number;
  stops: Session["stops"];
  stopsReached: number;
  separations: number;
  members: { id: string; name: string; color: string; distanceM: number; path: LatLng[] }[];
};

/** Keep at most `max` points per path (recap stores a summary, not raw GPS). */
export function simplify(path: LatLng[], max = 80): LatLng[] {
  if (path.length <= max) return path;
  const step = path.length / max;
  const out: LatLng[] = [];
  for (let i = 0; i < max; i++) out.push(path[Math.floor(i * step)]);
  out.push(path[path.length - 1]);
  return out.map((p) => ({ lat: +p.lat.toFixed(5), lng: +p.lng.toFixed(5) }));
}

export function buildRecap(
  s: Session,
  members: Member[],
  tracks: Record<string, LocationPoint[]>,
  separations: number,
  startedAt: number,
): Recap {
  return {
    code: s.code,
    name: s.name,
    startedAt,
    endedAt: Date.now(),
    stops: s.stops,
    // stops before the current one are done; the current one counts if anyone is there now
    stopsReached: Math.min(
      s.stops.length,
      s.currentStop + (s.stops[s.currentStop] && arrivedMembers(s.stops[s.currentStop], members, Date.now()).length ? 1 : 0),
    ),
    separations,
    members: members.map((m) => {
      const path = (tracks[m.id] ?? []).map(({ lat, lng }) => ({ lat, lng }));
      return { id: m.id, name: m.name, color: m.color, distanceM: pathLengthM(path), path: simplify(path) };
    }),
  };
}

export async function saveRecap(me: Profile | null, s: Session, r: Recap): Promise<void> {
  writeJSON(`tagalong:recap:${s.code}`, r);
  const sb = getSupabase();
  if (sb && me && !me.demo && !s.demo) {
    await sb.from("recaps").upsert({ session_id: s.id, share_slug: s.code + "-" + s.id.slice(0, 6), stats_json: r });
  }
}

export async function loadRecap(code: string): Promise<Recap | null> {
  const local = readJSON<Recap | null>(`tagalong:recap:${code}`, null);
  if (local) return local;
  const sb = getSupabase();
  if (!sb) return null;
  const { data } = await sb.from("recaps").select("stats_json").like("share_slug", `${code}-%`).limit(1).maybeSingle();
  return (data?.stats_json as Recap) ?? null;
}
