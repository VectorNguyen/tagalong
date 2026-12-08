"use client";
import { getSupabase } from "./supabase";
import { readJSON, removeKey, writeJSON } from "./storage";
import { uid } from "./ids";
import type { Profile } from "./types";
import { tr } from "@/i18n";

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
        name: meta.full_name || meta.name || u.email?.split("@")[0] || tr("Bạn"),
        avatarUrl: meta.avatar_url || meta.picture || null,
      };
    }
  }
  return local;
}

/** FR-AUTH-01: Google sign-in through Supabase Auth. */
export async function signInWithGoogle(next = "/home"): Promise<void> {
  const sb = getSupabase();
  if (!sb) throw new Error(tr("Chưa cấu hình Supabase"));
  await sb.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${window.location.origin}${next}` },
  });
}

/**
 * Quick join with just a name. With Supabase this creates an anonymous account
 * (works across phones); without Supabase it is a local demo profile.
 */
export async function signInWithName(name: string): Promise<Profile> {
  const display = name.trim().slice(0, 24) || tr("Bạn");
  const sb = getSupabase();
  if (sb) {
    const { data, error } = await sb.auth.signInAnonymously({ options: { data: { full_name: display } } });
    if (!error && data.user) {
      removeKey(DEMO_KEY);
      return { id: data.user.id, name: display };
    }
    // anonymous sign-ins disabled on the project: fall back to demo mode
  }
  const p: Profile = { id: uid("demo-"), name: display, demo: true };
  writeJSON(DEMO_KEY, p);
  return p;
}

export async function signOut(): Promise<void> {
  removeKey(DEMO_KEY);
  const sb = getSupabase();
  if (sb) await sb.auth.signOut();
}
