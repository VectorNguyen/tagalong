import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import webpush from "web-push";
import { UUID, messageFor, parseEvent, type PushTarget } from "@/lib/pushMessages";

/**
 * POST /api/push: send a group alert to the other members' devices, even if their tab is closed.
 *
 * The caller's own Supabase token is used, so `push_targets` (security definer) only returns
 * subscriptions of a live group the caller belongs to. The VAPID private key never leaves the server.
 */

// Best-effort per-instance limiter: 120 pushes per caller per hour.
const sent = new Map<string, { hour: number; n: number }>();
function limited(key: string): boolean {
  const hour = Math.floor(Date.now() / 3600_000);
  const cur = sent.get(key);
  if (!cur || cur.hour !== hour) {
    sent.set(key, { hour, n: 1 });
    return false;
  }
  cur.n += 1;
  return cur.n > 120;
}

export async function POST(req: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!url || !anon || !pub || !priv) return NextResponse.json({ error: "push not configured" }, { status: 501 });

  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return NextResponse.json({ error: "sign in first" }, { status: 401 });

  const body = (await req.json().catch(() => null)) as { sessionId?: unknown; code?: unknown; event?: unknown } | null;
  const event = parseEvent(body?.event);
  const sessionId = typeof body?.sessionId === "string" && UUID.test(body.sessionId) ? body.sessionId : null;
  const code = typeof body?.code === "string" && /^\d{6}$/.test(body.code) ? body.code : null;
  if (!event || !sessionId || !code) return NextResponse.json({ error: "bad request" }, { status: 400 });

  const sb = createClient(url, anon, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: user } = await sb.auth.getUser(token);
  if (!user.user) return NextResponse.json({ error: "sign in first" }, { status: 401 });
  if (limited(user.user.id)) return NextResponse.json({ error: "too many alerts" }, { status: 429 });

  const { data, error } = await sb.rpc("push_targets", { sid: sessionId, targets: event.kind === "nudge" ? [event.to] : null });
  if (error) return NextResponse.json({ error: "not a member of this group" }, { status: 403 });

  webpush.setVapidDetails(process.env.VAPID_SUBJECT || "https://github.com/VectorNguyen/tagalong", pub, priv);
  const targets = (data ?? []) as PushTarget[];
  const results = await Promise.allSettled(
    targets.map((t) =>
      webpush.sendNotification(
        { endpoint: t.endpoint, keys: { p256dh: t.p256dh, auth: t.auth } },
        JSON.stringify({ ...messageFor(event, t), url: `/s/${code}`, tag: `tagalong-${event.kind}` }),
        { TTL: 120, urgency: "high" },
      ),
    ),
  );
  return NextResponse.json({ sent: results.filter((r) => r.status === "fulfilled").length, total: targets.length });
}
