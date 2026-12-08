"use client";
import { getSupabase } from "./supabase";
import { readJSON, removeKey, writeJSON } from "./storage";
import { uid } from "./ids";
import type { Profile } from "./types";
import { tr } from "@/i18n";
import { blobToDataUrl, squareAvatar } from "./avatar";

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
        google: u.app_metadata?.provider === "google",
        // display_name / custom_avatar_url are set in the app and win over what Google sends on each sign-in
        name: meta.display_name || meta.full_name || meta.name || u.email?.split("@")[0] || tr("Bạn"),
        avatarUrl: meta.custom_avatar_url === "none" ? null : meta.custom_avatar_url || meta.avatar_url || meta.picture || null,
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

export type ProfileChange = { name?: string; photo?: File | null };

/**
 * Change the display name and/or photo at any time. `photo: null` removes the photo.
 * Supabase accounts store the photo in the public `avatars` bucket; demo accounts keep a tiny copy in this browser.
 */
export async function updateProfile(me: Profile, change: ProfileChange): Promise<Profile> {
  const name = change.name !== undefined ? change.name.trim().slice(0, 24) || me.name : me.name;
  const sb = getSupabase();

  if (sb && !me.demo) {
    let avatarUrl = me.avatarUrl ?? null;
    if (change.photo) {
      const blob = await squareAvatar(change.photo);
      const ext = blob.type === "image/webp" ? "webp" : "jpg";
      const path = `${me.id}/${Date.now()}.${ext}`;
      const up = await sb.storage.from("avatars").upload(path, blob, { contentType: blob.type, cacheControl: "31536000" });
      if (up.error) throw new Error(tr("Không tải ảnh lên được"));
      avatarUrl = sb.storage.from("avatars").getPublicUrl(path).data.publicUrl;
      await removeOldPhotos(me.id, path);
    } else if (change.photo === null) {
      avatarUrl = null;
      await removeOldPhotos(me.id, null);
    }
    const { error } = await sb.auth.updateUser({
      data: { display_name: name, ...(change.photo !== undefined ? { custom_avatar_url: avatarUrl ?? "none" } : {}) },
    });
    if (error) throw new Error(tr("Không lưu được, thử lại nhé"));
    return { ...me, name, avatarUrl };
  }

  let avatarUrl = me.avatarUrl ?? null;
  if (change.photo) avatarUrl = await blobToDataUrl(await squareAvatar(change.photo, 128));
  else if (change.photo === null) avatarUrl = null;
  const next: Profile = { ...me, name, avatarUrl };
  writeJSON(DEMO_KEY, next);
  return next;
}

/** Keep only the current photo in the person's folder. */
async function removeOldPhotos(userId: string, keep: string | null) {
  const sb = getSupabase()!;
  const { data } = await sb.storage.from("avatars").list(userId);
  const old = (data ?? []).map((f) => `${userId}/${f.name}`).filter((p) => p !== keep);
  if (old.length) await sb.storage.from("avatars").remove(old);
}
