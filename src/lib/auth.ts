"use client";
import { getSupabase } from "./supabase";
import { readJSON, removeKey, writeJSON } from "./storage";
import { uid } from "./ids";
import type { Profile } from "./types";

const DEMO_KEY = "tagalong:profile";

export async function getProfile(): Promise<Profile | null> {
  const local = readJSON<Profile | null>(DEMO_KEY, null);
  const sb = getSupabase();
  if (sb) {
    const { data } = await sb.auth.getUser();
    const u = data.user;
    if (u) {
      const meta = (u.user_metadata ?? {}) as Record<string, string | undefined>;
      return {
        id: u.id,
        name: meta.full_name || meta.name || u.email?.split("@")[0] || "Bạn",
        avatarUrl: meta.avatar_url || meta.picture || null,
      };
    }
  }
  return local;
}

/** FR-AUTH-01: Google sign-in through Supabase Auth. */
export async function signInWithGoogle(next = "/home"): Promise<void> {
  const sb = getSupabase();
  if (!sb) throw new Error("Chưa cấu hình Supabase");
  await sb.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${window.location.origin}${next}` },
  });
}

/** Demo sign-in: a local profile, no account needed. */
export function signInDemo(name: string): Profile {
  const p: Profile = { id: uid("demo-"), name: name.trim() || "Bạn", demo: true };
  writeJSON(DEMO_KEY, p);
  return p;
}

export async function signOut(): Promise<void> {
  removeKey(DEMO_KEY);
  const sb = getSupabase();
  if (sb) await sb.auth.signOut();
}
