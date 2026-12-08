"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getProfile } from "@/lib/auth";
import { DEMO_CODE, MAX_MEMBERS, MEMBER_COLORS } from "@/lib/config";
import { demoBots, demoCurrentStop, demoEpoch, demoMe, demoTrail } from "@/lib/demo";
import { acquireWakeLock, batteryLevel, notify, releaseWakeLock, vibrate } from "@/lib/device";
import { distanceM, formatDistance, walkingMinutes } from "@/lib/geo";
import { colorFor, uid } from "@/lib/ids";
import { drain, enqueue } from "@/lib/offlineQueue";
import { presenceOf } from "@/lib/presence";
import { connect, type Envelope, type Transport } from "@/lib/realtime";
import { buildRecap, saveRecap } from "@/lib/recap";
import { evaluateSeparation, emptySeparationState } from "@/lib/separation";
import {
  getSessionByCode,
  isLocalSession,
  joinSession,
  loadChat,
  persistChat,
  persistLocations,
  updateSession,
} from "@/lib/sessions";
import { sendInterval, shouldSend } from "@/lib/adaptive";
import { shouldAdvance } from "@/lib/stops";
import type { ChatKind, ChatMessage, LatLng, LocationPoint, Member, Profile, SeparationAlert, Session } from "@/lib/types";
import { tr } from "@/i18n";
import { enablePush, sendPush } from "@/lib/push";

/** Web Push only makes sense for real groups on the server, not demo or browser-only groups. */
function pushable(me: Profile | null, s: Session): boolean {
  return !s.demo && !!me && !me.demo && !isLocalSession(me, s);
}

const TRACK_WINDOW_MS = 15 * 60_000;
const HEARTBEAT_MS = 10_000;
const PERSIST_EVERY_MS = 30_000;

export type LiveAlert = SeparationAlert & { name: string; isMe: boolean };

export function useLiveSession(code: string) {
  const [me, setMe] = useState<Profile | null | undefined>(undefined);
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [members, setMembers] = useState<Record<string, Member>>({});
  const [chat, setChat] = useState<ChatMessage[]>([]);
  const [tracks, setTracks] = useState<Record<string, LocationPoint[]>>({});
  const [connected, setConnected] = useState(false);
  const [pending, setPending] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [alert, setAlert] = useState<LiveAlert | null>(null);
  const [separated, setSeparated] = useState<string[]>([]);
  const [distances, setDistances] = useState<Record<string, number>>({});
  const [center, setCenter] = useState<LatLng | null>(null);
  const [rollcall, setRollcall] = useState<{ id: string; t: number; by: string } | null>(null);
  const [pocket, setPocketState] = useState(false);
  const [useRealGps, setUseRealGps] = useState(code !== DEMO_CODE);
  const [gpsError, setGpsError] = useState<string | null>(null);
  // FR-PRIV-01: only ask for location after the explanation screen
  const [consent, setConsent] = useState(false);
  const [full, setFull] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const tRef = useRef<Transport | null>(null);
  const meRef = useRef<Profile | null>(null);
  const sessionRef = useRef<Session | null>(null);
  const membersRef = useRef<Record<string, Member>>({});
  const chatRef = useRef<ChatMessage[]>([]);
  const sepRef = useRef(emptySeparationState());
  const sepCount = useRef(0);
  const startedAt = useRef(Date.now());
  const lastSent = useRef<{ t: number; p: LatLng } | null>(null);
  const lastPersist = useRef(0);
  const batteryRef = useRef<number | null>(null);
  const epochRef = useRef<number>(0);
  const demoSeeded = useRef(false);
  const advancing = useRef(false);

  meRef.current = me ?? null;
  sessionRef.current = session ?? null;
  membersRef.current = members;
  chatRef.current = chat;

  const viewer = me === null;
  const isOwner = !!me && !!session && session.ownerId === me.id;
  const isDemo = !!session?.demo;

  // ---------- load profile + session ----------
  useEffect(() => {
    let alive = true;
    (async () => {
      const p = await getProfile();
      if (!alive) return;
      setMe(p);
      const s = await getSessionByCode(code, p);
      if (!alive) return;
      if (s?.demo) {
        epochRef.current = demoEpoch();
        s.currentStop = demoCurrentStop((Date.now() - epochRef.current) / 1000);
        startedAt.current = epochRef.current;
      }
      setSession(s);
      if (s) {
        if (p) await joinSession(p, s).catch(() => {});
        const history = await loadChat(p, s).catch(() => []);
        if (alive) setChat(history);
      }
    })();
    return () => {
      alive = false;
    };
  }, [code]);

  useEffect(() => {
    navigator.permissions
      ?.query({ name: "geolocation" as PermissionName })
      .then((r) => r.state === "granted" && setConsent(true))
      .catch(() => {});
  }, []);

  // ---------- helpers ----------
  const upsertMember = useCallback((id: string, patch: Partial<Member>) => {
    setMembers((prev) => {
      const old = prev[id];
      const base: Member =
        old ??
        ({
          id,
          name: patch.name ?? tr("Bạn"),
          color: patch.color ?? colorFor(id, MEMBER_COLORS),
          role: "member",
          joinedAt: Date.now(),
          lastSeenAt: Date.now(),
          appState: "active",
        } as Member);
      return { ...prev, [id]: { ...base, ...patch } };
    });
  }, []);

  const appendTrack = useCallback((id: string, pts: LocationPoint[]) => {
    setTracks((prev) => {
      const cutoff = Date.now() - TRACK_WINDOW_MS * 16; // keep the whole outing for the recap
      const merged = [...(prev[id] ?? []), ...pts].filter((p) => p.t > cutoff).sort((a, b) => a.t - b.t);
      return { ...prev, [id]: merged };
    });
  }, []);

  const addChat = useCallback((msg: ChatMessage, broadcast: boolean) => {
    if (chatRef.current.some((m) => m.id === msg.id)) return;
    const all = [...chatRef.current, msg];
    chatRef.current = all;
    setChat(all);
    if (broadcast) {
      tRef.current?.send("chat", msg);
      const s = sessionRef.current;
      if (s) void persistChat(meRef.current, s, all, msg).catch(() => {});
    }
  }, []);

  const postSystem = useCallback(
    (body: string, tone: ChatMessage["tone"] = "info") => addChat({ id: uid(), userId: null, kind: "system", body, t: Date.now(), tone }, true),
    [addChat],
  );

  const pushSession = useCallback(async (patch: Partial<Session>) => {
    const s = sessionRef.current;
    if (!s) return;
    const next = await updateSession(meRef.current, s, patch);
    sessionRef.current = next;
    setSession(next);
    tRef.current?.send("session", next);
  }, []);

  const myPresence = useCallback((): Partial<Member> | null => {
    const p = meRef.current;
    const s = sessionRef.current;
    if (!p || !s) return null;
    return {
      name: p.name,
      avatarUrl: p.avatarUrl ?? null,
      color: membersRef.current[p.id]?.color ?? colorFor(p.id, MEMBER_COLORS),
      role: s.ownerId === p.id ? "owner" : "member",
      joinedAt: membersRef.current[p.id]?.joinedAt ?? startedAt.current,
      appState: document.visibilityState === "hidden" ? "left_app" : "active",
    };
  }, []);

  // ---------- realtime ----------
  const handle = useCallback(
    (e: Envelope) => {
      const p = e.payload;
      switch (e.type) {
        case "hello": {
          const pres = myPresence();
          if (pres) tRef.current?.send("presence", pres);
          const s = sessionRef.current;
          if (s && meRef.current && s.ownerId === meRef.current.id) tRef.current?.send("session", s);
          break;
        }
        case "presence": {
          const isNew = !membersRef.current[e.from];
          upsertMember(e.from, { ...p, lastSeenAt: e.t });
          // FR-CHAT-03: the owner announces newcomers (once per member)
          const s = sessionRef.current;
          const joinMsg = tr("{name} đã vào nhóm", { name: String(p?.name ?? "").slice(0, 24) });
          if (isNew && s && meRef.current && s.ownerId === meRef.current.id && p?.name && !chatRef.current.some((c) => c.kind === "system" && c.body === joinMsg))
            postSystem(joinMsg);
          break;
        }
        case "loc": {
          const pt: LocationPoint = { lat: p.lat, lng: p.lng, acc: p.acc, t: p.t ?? e.t };
          upsertMember(e.from, { loc: pt, lastSeenAt: e.t, battery: p.battery ?? null, appState: "active", name: p.name, color: p.color });
          appendTrack(e.from, [pt]);
          break;
        }
        case "locs": {
          const pts = (p.points as LocationPoint[]) ?? [];
          if (pts.length) {
            appendTrack(e.from, pts);
            const last = pts[pts.length - 1];
            const cur = membersRef.current[e.from]?.loc;
            if (!cur || cur.t < last.t) upsertMember(e.from, { loc: last, lastSeenAt: e.t });
          }
          break;
        }
        case "state":
          upsertMember(e.from, { appState: p.appState, lastSeenAt: e.t });
          break;
        case "chat":
          addChat(p as ChatMessage, false);
          break;
        case "session":
          setSession(p as Session);
          break;
        case "rollcall":
          setRollcall({ id: p.id, t: e.t, by: e.from });
          vibrate([120, 60, 120]);
          break;
        case "rollcall_ack":
          upsertMember(e.from, { rollcallAck: p.id });
          break;
        case "nudge":
          if (meRef.current && p.to === meRef.current.id) {
            vibrate([300, 120, 300, 120, 300]);
            setToast(tr("{name} đang gọi bạn quay về", { name: membersRef.current[e.from]?.name ?? tr("Nhóm") }));
            notify("Tagalong", tr("Nhóm đang gọi bạn quay về"));
          }
          break;
      }
    },
    [addChat, appendTrack, myPresence, postSystem, upsertMember],
  );

  const flushQueue = useCallback(async () => {
    const s = sessionRef.current;
    const p = meRef.current;
    if (!s || !p || !tRef.current?.isConnected()) return;
    const pts = await drain(s.code).catch(() => []);
    setPending(0);
    if (!pts.length) return;
    tRef.current.send("locs", { points: pts });
    void persistLocations(p, s, pts.map((x) => ({ ...x, backfill: true }))).catch(() => {});
    setToast(tr("Đã gửi bù {n} vị trí khi có mạng lại", { n: pts.length }));
  }, []);

  useEffect(() => {
    if (!session || me === undefined) return;
    const myId = me?.id ?? uid("viewer-");
    const t = connect(code, myId, !isLocalSession(me, session));
    tRef.current = t;
    const offMsg = t.onMessage(handle);
    const offStatus = t.onStatus((c) => {
      setConnected(c);
      if (c) {
        t.send("hello", {});
        const pres = myPresence();
        if (pres) t.send("presence", pres);
        void flushQueue();
      }
    });
    if (me) upsertMember(me.id, { ...(myPresence() ?? {}), lastSeenAt: Date.now() });
    const hb = setInterval(() => {
      const pres = myPresence();
      if (pres) t.send("presence", pres);
    }, HEARTBEAT_MS);
    // FR-SES-04: refuse to join a full group
    const fullCheck = setTimeout(() => {
      const others = Object.values(membersRef.current).filter((m) => m.id !== me?.id && !m.bot);
      if (me && others.length >= MAX_MEMBERS) setFull(true);
    }, 2500);
    return () => {
      clearInterval(hb);
      clearTimeout(fullCheck);
      offMsg();
      offStatus();
      t.close();
      tRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.id, me?.id, code]);

  // ---------- my location ----------
  const handlePosition = useCallback(
    (lat: number, lng: number, acc: number | null, speed: number | null) => {
      const p = meRef.current;
      const s = sessionRef.current;
      if (!p || !s) return;
      const t = Date.now();
      const pt: LocationPoint = { lat, lng, acc, t };
      upsertMember(p.id, { loc: pt, lastSeenAt: t, appState: "active", battery: batteryRef.current });
      appendTrack(p.id, [pt]);
      if (s.status !== "live") return;
      const interval = sendInterval({ speedMs: speed, distanceToCenterM: distancesRef.current[p.id] ?? null, thresholdM: s.alertRadiusM });
      const moved = lastSent.current ? distanceM(lastSent.current.p, pt) : Infinity;
      if (!shouldSend({ now: t, lastSentAt: lastSent.current?.t ?? null, movedSinceLastM: moved, intervalMs: interval })) return;
      lastSent.current = { t, p: pt };
      if (tRef.current?.isConnected()) {
        const m = membersRef.current[p.id];
        tRef.current.send("loc", { lat, lng, acc, t, battery: batteryRef.current, name: p.name, color: m?.color });
        if (t - lastPersist.current > PERSIST_EVERY_MS) {
          lastPersist.current = t;
          void persistLocations(p, s, [pt]).catch(() => {});
        }
      } else {
        void enqueue(s.code, pt).then(() => setPending((n) => n + 1)).catch(() => {});
      }
    },
    [appendTrack, upsertMember],
  );
  const distancesRef = useRef<Record<string, number>>({});
  distancesRef.current = distances;

  useEffect(() => {
    if (!me || !session || session.status === "ended") return;
    void batteryLevel().then((b) => (batteryRef.current = b));
    if (!useRealGps || !consent) return;
    if (!("geolocation" in navigator)) {
      setGpsError(tr("Trình duyệt không hỗ trợ định vị"));
      return;
    }
    const id = navigator.geolocation.watchPosition(
      (pos) => {
        setGpsError(null);
        handlePosition(pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy ?? null, pos.coords.speed);
      },
      (err) => setGpsError(err.code === err.PERMISSION_DENIED ? "denied" : tr("Không lấy được vị trí")),
      { enableHighAccuracy: true, maximumAge: 3000, timeout: 20000 },
    );
    return () => navigator.geolocation.clearWatch(id);
  }, [me, session?.id, session?.status, useRealGps, consent, handlePosition]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---------- visibility: "đã thoát app" + resend on return (FR-LOC-11/12) ----------
  useEffect(() => {
    if (!me || !session) return;
    const onVis = () => {
      const hidden = document.visibilityState === "hidden";
      tRef.current?.send("state", { appState: hidden ? "left_app" : "active" });
      upsertMember(me.id, { appState: hidden ? "left_app" : "active" });
      if (!hidden) {
        lastSent.current = null; // send immediately
        if (useRealGps && consent)
          navigator.geolocation?.getCurrentPosition(
            (pos) => handlePosition(pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy, pos.coords.speed),
            () => {},
            { enableHighAccuracy: true, timeout: 10000 },
          );
        if (pocket) void acquireWakeLock();
        void flushQueue();
      }
    };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("pagehide", onVis);
    const onOnline = () => void flushQueue();
    window.addEventListener("online", onOnline);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("pagehide", onVis);
      window.removeEventListener("online", onOnline);
    };
  }, [me, session?.id, pocket, useRealGps, consent, handlePosition, flushQueue, upsertMember]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---------- clock: demo simulation, separation, stop progress ----------
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 2000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const s = sessionRef.current;
    if (!s) return;
    // demo bots + simulated me
    if (s.demo && epochRef.current) {
      const bots = demoBots(now, epochRef.current);
      setMembers((prev) => {
        const next = { ...prev };
        for (const b of bots) next[b.id] = { ...b, rollcallAck: prev[b.id]?.rollcallAck ?? null };
        return next;
      });
      if (!demoSeeded.current) {
        demoSeeded.current = true;
        const seeded: Record<string, LocationPoint[]> = {};
        for (const b of bots) seeded[b.id] = demoTrail(b.id, now, epochRef.current);
        setTracks((prev) => ({ ...seeded, ...prev }));
      } else {
        setTracks((prev) => {
          const next = { ...prev };
          for (const b of bots) if (b.loc && b.appState === "active" && now - b.loc.t < 3000) next[b.id] = [...(prev[b.id] ?? []), b.loc];
          return next;
        });
      }
      if (meRef.current && !useRealGps) {
        const p = demoMe(now, epochRef.current);
        handlePosition(p.lat, p.lng, 8, 1);
      }
    }
    if (s.status !== "live") return;

    const list = Object.values(membersRef.current);
    const res = evaluateSeparation(list, s.alertRadiusM, now, sepRef.current);
    sepRef.current = res.state;
    setSeparated(res.separated);
    setDistances(res.distances);
    setCenter(res.center);

    const coordinator = pickCoordinator(list, s, now);
    const iCoordinate = !!meRef.current && coordinator === meRef.current.id;

    for (const a of res.alerts) {
      const m = membersRef.current[a.userId];
      const isMe = a.userId === meRef.current?.id;
      sepCount.current += 1;
      setAlert({ ...a, name: m?.name ?? tr("Một bạn"), isMe });
      const target = s.stops[s.currentStop];
      if (isMe) {
        notify(tr("Bạn đang xa nhóm"), target ? tr("Quay về {name}", { name: target.name }) : tr("Mở Tagalong để xem nhóm"));
        vibrate([400, 150, 400]);
      } else {
        notify(tr("Có người tách nhóm"), tr("{name} đang cách nhóm {d}", { name: m?.name ?? tr("Một bạn"), d: formatDistance(a.distanceM) }));
      }
      if (iCoordinate) {
        postSystem(tr("{name} đang cách nhóm {d}", { name: m?.name ?? tr("Một bạn"), d: formatDistance(a.distanceM) }), "danger");
        // One device (the coordinator) pushes, so closed phones get the alert exactly once.
        if (pushable(meRef.current, s)) void sendPush(s, { kind: "separation", userId: a.userId, name: m?.name ?? "", distance: formatDistance(a.distanceM), stop: target?.name });
      }
    }

    // FR-ROUTE-07: auto-advance when 80% arrived (coordinator only)
    if (iCoordinate && !advancing.current && shouldAdvance(s.stops, s.currentStop, list, now)) {
      advancing.current = true;
      const reached = s.stops[s.currentStop];
      const nextStop = s.stops[s.currentStop + 1];
      void pushSession({ currentStop: s.currentStop + 1 }).finally(() => (advancing.current = false));
      postSystem(tr("Cả nhóm đã tới {a}. Tiếp theo: {b}", { a: reached.name, b: nextStop.name }) + (nextStop.plannedAt ? ` · ${tr("hẹn {t}", { t: nextStop.plannedAt })}` : ""), "ok");
    }

    // FR-SES-07: auto end when time is up (owner)
    if (meRef.current && s.ownerId === meRef.current.id && !s.demo && Date.parse(s.endsAt) < now) void endSessionRef.current?.();
  }, [now]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---------- actions ----------
  const sendChat = useCallback(
    (body: string, kind: ChatKind = "text") => {
      const p = meRef.current;
      if (!p || !body.trim()) return;
      addChat({ id: uid(), userId: p.id, kind, body: body.trim(), t: Date.now() }, true);
    },
    [addChat],
  );

  const startSession = useCallback(async () => {
    startedAt.current = Date.now();
    await pushSession({ status: "live" });
    postSystem(tr("Bắt đầu chuyến đi! Giữ trang mở hoặc bật chế độ bỏ túi để cả nhóm thấy bạn."), "ok");
  }, [pushSession, postSystem]);

  const endSession = useCallback(async () => {
    const s = sessionRef.current;
    if (!s) return;
    const recap = buildRecap(s, Object.values(membersRef.current), tracksRef.current, sepCount.current, startedAt.current);
    await saveRecap(meRef.current, s, recap).catch(() => {});
    if (s.demo) {
      setSession({ ...s, status: "ended" });
      return;
    }
    await pushSession({ status: "ended" });
  }, [pushSession]);
  const endSessionRef = useRef<typeof endSession | null>(null);
  endSessionRef.current = endSession;
  const tracksRef = useRef(tracks);
  tracksRef.current = tracks;

  const advanceStop = useCallback(async () => {
    const s = sessionRef.current;
    if (!s || s.currentStop >= s.stops.length - 1) return;
    const next = s.stops[s.currentStop + 1];
    await pushSession({ currentStop: s.currentStop + 1 });
    postSystem(tr("Trưởng nhóm chuyển sang điểm {n}: {name}", { n: s.currentStop + 2, name: next.name }));
  }, [pushSession, postSystem]);

  const startRollcall = useCallback(() => {
    const p = meRef.current;
    if (!p) return;
    const id = uid();
    setRollcall({ id, t: Date.now(), by: p.id });
    upsertMember(p.id, { rollcallAck: id });
    tRef.current?.send("rollcall", { id });
    postSystem(tr("{name} bắt đầu điểm danh", { name: p.name }));
    const s = sessionRef.current;
    if (s && pushable(meRef.current, s)) void sendPush(s, { kind: "rollcall", by: p.name });
    // demo bots answer, except the ones who are away
    if (sessionRef.current?.demo)
      setTimeout(() => {
        for (const m of Object.values(membersRef.current))
          if (m.bot && m.appState === "active" && presenceOf(m, Date.now()) === "live") upsertMember(m.id, { rollcallAck: id });
      }, 1500);
  }, [postSystem, upsertMember]);

  const ackRollcall = useCallback(() => {
    const p = meRef.current;
    if (!p || !rollcall) return;
    upsertMember(p.id, { rollcallAck: rollcall.id });
    tRef.current?.send("rollcall_ack", { id: rollcall.id });
  }, [rollcall, upsertMember]);

  const nudge = useCallback((to: string) => {
    tRef.current?.send("nudge", { to });
    const s = sessionRef.current;
    if (s && pushable(meRef.current, s)) void sendPush(s, { kind: "nudge", to, from: meRef.current?.name ?? "" });
    setToast(tr("Đã gọi {name} quay về", { name: membersRef.current[to]?.name ?? tr("bạn ấy") }));
  }, []);

  /** After the person edits their name or photo: update locally and tell the group right away. */
  const updateMe = useCallback(
    (p: Profile) => {
      meRef.current = p;
      setMe(p);
      upsertMember(p.id, { name: p.name, avatarUrl: p.avatarUrl ?? null });
      const pres = myPresence();
      if (pres) tRef.current?.send("presence", pres);
    },
    [myPresence, upsertMember],
  );

  // Web Push: once notifications are allowed, register this device for the group's alerts.
  const subscribePush = useCallback(async () => {
    const s = sessionRef.current;
    if (s && pushable(meRef.current, s)) await enablePush(s.id);
  }, []);
  useEffect(() => {
    if (!session || !me || session.status === "ended") return;
    if (typeof Notification !== "undefined" && Notification.permission === "granted") void subscribePush();
  }, [session?.id, session?.status, me, subscribePush]); // eslint-disable-line react-hooks/exhaustive-deps

  const setPocket = useCallback(async (on: boolean) => {
    setPocketState(on);
    if (on) {
      const ok = await acquireWakeLock();
      if (!ok) setToast(tr("Trình duyệt không hỗ trợ giữ màn hình sáng, hãy tắt khoá màn hình tự động"));
    } else await releaseWakeLock();
  }, []);

  const toggleHidden = useCallback(() => {
    const p = meRef.current;
    if (!p) return;
    const hidden = !membersRef.current[p.id]?.hidden;
    upsertMember(p.id, { hidden });
    tRef.current?.send("presence", { ...myPresence(), hidden });
  }, [myPresence, upsertMember]);

  const updateStops = useCallback((stops: Session["stops"]) => pushSession({ stops }), [pushSession]);

  // derived
  const memberList = useMemo(() => Object.values(members), [members]);
  const nextStop = session ? session.stops[session.currentStop] : undefined;
  const meMember = me ? members[me.id] : undefined;
  const distToStop = nextStop && meMember?.loc ? distanceM(meMember.loc, nextStop) : null;

  return {
    me,
    viewer,
    session,
    isOwner,
    isDemo,
    members: memberList,
    membersById: members,
    chat,
    tracks,
    connected,
    pending,
    now,
    alert,
    dismissAlert: () => setAlert(null),
    separated,
    distances,
    center,
    rollcall,
    pocket,
    useRealGps,
    setUseRealGps,
    consent,
    grantConsent: () => setConsent(true),
    gpsError,
    full,
    toast,
    clearToast: () => setToast(null),
    nextStop,
    distToStop,
    walkMin: distToStop != null ? walkingMinutes(distToStop) : null,
    sendChat,
    startSession,
    endSession,
    advanceStop,
    startRollcall,
    subscribePush,
    updateMe,
    ackRollcall,
    nudge,
    setPocket,
    toggleHidden,
    updateStops,
  };
}

/** Owner if online, otherwise the earliest-joined real member who is online. Bots never coordinate. */
function pickCoordinator(members: Member[], s: Session, now: number): string | null {
  const online = members.filter((m) => !m.bot && now - m.lastSeenAt < 60_000);
  if (online.some((m) => m.id === s.ownerId)) return s.ownerId;
  online.sort((a, b) => a.joinedAt - b.joinedAt);
  return online[0]?.id ?? null;
}

export type LiveSession = ReturnType<typeof useLiveSession>;
