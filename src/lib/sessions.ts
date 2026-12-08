"use client";
import { DEMO_CODE } from "./config";
import { demoSession } from "./demo";
import { joinCode, uid } from "./ids";
import { readJSON, writeJSON } from "./storage";
import { getSupabase } from "./supabase";
import type { ChatMessage, Profile, Session, Stop } from "./types";
import { tr } from "@/i18n";

/**
 * Session persistence. Real accounts use Supabase tables; demo profiles (or a
 * deployment without Supabase) keep sessions in this browser's localStorage.
 */

const LOCAL_KEY = "tagalong:sessions";
const JOINED_KEY = "tagalong:joined";

type LocalDb = Record<string, Session>;

const localOnly = (p: Profile | null) => !getSupabase() || !p || p.demo;

export type NewSession = {
  name: string;
  endsAt: string;
  alertRadiusM: 50 | 100 | 200;
  stops: Stop[];
};

export async function createSession(me: Profile, input: NewSession): Promise<Session> {
  const base: Session = {
    id: uid(),
    code: joinCode(),
    name: input.name,
    ownerId: me.id,
    alertRadiusM: input.alertRadiusM,
    endsAt: input.endsAt,
    status: "lobby",
    currentStop: 0,
    stops: input.stops,
    createdAt: new Date().toISOString(),
  };
  if (localOnly(me)) {
    const db = readJSON<LocalDb>(LOCAL_KEY, {});
    while (db[base.code] || base.code === DEMO_CODE) base.code = joinCode();
    db[base.code] = base;
    writeJSON(LOCAL_KEY, db);
    rememberJoined(base.code);
    return base;
  }
  const sb = getSupabase()!;
  for (let attempt = 0; attempt < 5; attempt++) {
    const { data, error } = await sb
      .from("sessions")
      .insert({
        name: base.name,
        join_code: base.code,
        owner_id: me.id,
        alert_radius_m: base.alertRadiusM,
        ends_at: base.endsAt,
        status: "lobby",
        current_stop: 0,
      })
      .select("id")
      .single();
    if (error?.code === "23505") {
      base.code = joinCode(); // join code taken, try another
      continue;
    }
    if (error) throw error;
    base.id = data.id;
    await saveStops(base.id, base.stops);
    const joined = await sb.from("members").upsert({ session_id: base.id, user_id: me.id, role: "owner" });
    if (joined.error) throw joined.error;
    rememberJoined(base.code);
    return base;
  }
  throw new Error(tr("Không tạo được mã nhóm, thử lại nhé"));
}

async function saveStops(sessionId: string, stops: Stop[]) {
  const sb = getSupabase()!;
  await sb.from("stops").delete().eq("session_id", sessionId);
  if (stops.length === 0) return;
  const { error } = await sb.from("stops").insert(
    stops.map((s, i) => ({
      session_id: sessionId,
      position: i,
      name: s.name,
      lat: s.lat,
      lng: s.lng,
      planned_at: s.plannedAt ?? null,
      note: s.note ?? null,
    })),
  );
  if (error) throw error;
}

type SessionRow = {
  id: string;
  name: string;
  join_code: string;
  owner_id: string;
  alert_radius_m: 50 | 100 | 200;
  ends_at: string;
  status: Session["status"];
  current_stop: number;
  created_at: string;
  stops?: { id: string; position: number; name: string; lat: number; lng: number; planned_at: string | null; note: string | null }[];
};

function fromRow(r: SessionRow): Session {
  return {
    id: r.id,
    code: r.join_code,
    name: r.name,
    ownerId: r.owner_id,
    alertRadiusM: r.alert_radius_m,
    endsAt: r.ends_at,
    status: r.status,
    currentStop: r.current_stop,
    createdAt: r.created_at,
    stops: (r.stops ?? [])
      .sort((a, b) => a.position - b.position)
      .map((s) => ({ id: s.id, name: s.name, lat: s.lat, lng: s.lng, plannedAt: s.planned_at, note: s.note })),
  };
}

export async function getSessionByCode(code: string, me: Profile | null): Promise<Session | null> {
  if (code === DEMO_CODE) return demoSession(me?.id ?? "viewer");
  const local = readJSON<LocalDb>(LOCAL_KEY, {})[code];
  if (local) return local;
  const sb = getSupabase();
  if (!sb) return null;
  const { data } = await sb
    .from("sessions")
    .select("*, stops(*)")
    .eq("join_code", code)
    .neq("status", "ended")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return data ? fromRow(data as SessionRow) : null;
}

export async function updateSession(me: Profile | null, s: Session, patch: Partial<Session>): Promise<Session> {
  const next = { ...s, ...patch };
  if (s.demo) return next;
  const db = readJSON<LocalDb>(LOCAL_KEY, {});
  if (db[s.code] || localOnly(me)) {
    db[s.code] = next;
    writeJSON(LOCAL_KEY, db);
    return next;
  }
  const sb = getSupabase()!;
  const { error } = await sb
    .from("sessions")
    .update({
      name: next.name,
      status: next.status,
      current_stop: next.currentStop,
      ends_at: next.endsAt,
      alert_radius_m: next.alertRadiusM,
    })
    .eq("id", s.id);
  if (error) throw error;
  if (patch.stops) await saveStops(s.id, next.stops);
  return next;
}

/** True when this session lives in the browser (demo) rather than in Supabase. */
export function isLocalSession(me: Profile | null, s: Session): boolean {
  if (s.demo || readJSON<LocalDb>(LOCAL_KEY, {})[s.code]) return true;
  // a signed-out viewer of a server session still listens on Supabase realtime
  return me ? Boolean(localOnly(me)) : !getSupabase();
}

export async function joinSession(me: Profile, s: Session): Promise<void> {
  rememberJoined(s.code);
  if (s.demo || readJSON<LocalDb>(LOCAL_KEY, {})[s.code] || localOnly(me)) return;
  const { error } = await getSupabase()!
    .from("members")
    .upsert({ session_id: s.id, user_id: me.id, role: s.ownerId === me.id ? "owner" : "member" });
  if (error) throw error;
}

function rememberJoined(code: string) {
  const list = readJSON<string[]>(JOINED_KEY, []);
  writeJSON(JOINED_KEY, [code, ...list.filter((c) => c !== code)].slice(0, 20));
}

export function joinedCodes(): string[] {
  return readJSON<string[]>(JOINED_KEY, []);
}

// ---- chat history ----
export async function loadChat(me: Profile | null, s: Session): Promise<ChatMessage[]> {
  if (s.demo || readJSON<LocalDb>(LOCAL_KEY, {})[s.code] || localOnly(me)) {
    return readJSON<ChatMessage[]>(`tagalong:chat:${s.code}`, []);
  }
  const { data } = await getSupabase()!
    .from("messages")
    .select("id,user_id,kind,body,created_at")
    .eq("session_id", s.id)
    .order("created_at", { ascending: true })
    .limit(200);
  return (data ?? []).map((m) => ({ id: m.id, userId: m.user_id, kind: m.kind, body: m.body, t: Date.parse(m.created_at) }));
}

export async function persistChat(me: Profile | null, s: Session, all: ChatMessage[], msg: ChatMessage): Promise<void> {
  if (s.demo || readJSON<LocalDb>(LOCAL_KEY, {})[s.code] || localOnly(me)) {
    writeJSON(`tagalong:chat:${s.code}`, all.slice(-200));
    return;
  }
  await getSupabase()!.from("messages").insert({ id: msg.id, session_id: s.id, user_id: msg.userId, kind: msg.kind, body: msg.body });
}

// ---- sparse location samples (for trails & recap on the server) ----
export async function persistLocations(
  me: Profile | null,
  s: Session,
  rows: { lat: number; lng: number; acc?: number | null; t: number; backfill?: boolean }[],
): Promise<void> {
  if (!me || me.demo || s.demo || readJSON<LocalDb>(LOCAL_KEY, {})[s.code] || !getSupabase()) return;
  await getSupabase()!.from("locations").insert(
    rows.map((r) => ({
      session_id: s.id,
      user_id: me.id,
      lat: r.lat,
      lng: r.lng,
      accuracy_m: r.acc ?? null,
      recorded_at: new Date(r.t).toISOString(),
      source: r.backfill ? "backfill" : "live",
    })),
  );
}
