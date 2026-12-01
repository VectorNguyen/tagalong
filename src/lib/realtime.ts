"use client";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { getSupabase } from "./supabase";

export type EventType =
  | "hello" // a client (re)joined: everyone answers with presence
  | "presence"
  | "loc"
  | "locs" // backfill batch
  | "state" // app_state change
  | "chat"
  | "session" // owner pushes session status / stops / current stop
  | "rollcall"
  | "rollcall_ack"
  | "nudge"; // "gọi về": vibrate a member's phone

export type Envelope = { type: EventType; from: string; payload: any; t: number }; // eslint-disable-line @typescript-eslint/no-explicit-any

export interface Transport {
  send(type: EventType, payload: unknown): void;
  onMessage(cb: (e: Envelope) => void): () => void;
  onStatus(cb: (connected: boolean) => void): () => void;
  isConnected(): boolean;
  close(): void;
}

/** Same-browser realtime (tabs talk through BroadcastChannel). Used for demo mode. */
function localTransport(code: string, me: string): Transport {
  const bc = new BroadcastChannel(`tagalong:${code}`);
  const msgCbs = new Set<(e: Envelope) => void>();
  const statusCbs = new Set<(c: boolean) => void>();
  const online = () => navigator.onLine;
  bc.onmessage = (ev) => msgCbs.forEach((cb) => cb(ev.data as Envelope));
  const onNet = () => statusCbs.forEach((cb) => cb(online()));
  window.addEventListener("online", onNet);
  window.addEventListener("offline", onNet);
  return {
    send(type, payload) {
      if (!online()) return;
      bc.postMessage({ type, payload, from: me, t: Date.now() } satisfies Envelope);
    },
    onMessage(cb) {
      msgCbs.add(cb);
      return () => msgCbs.delete(cb);
    },
    onStatus(cb) {
      statusCbs.add(cb);
      queueMicrotask(() => cb(online()));
      return () => statusCbs.delete(cb);
    },
    isConnected: online,
    close() {
      window.removeEventListener("online", onNet);
      window.removeEventListener("offline", onNet);
      bc.close();
    },
  };
}

/** Supabase Realtime Broadcast channel per session. */
function supabaseTransport(code: string, me: string): Transport {
  const sb = getSupabase()!;
  const msgCbs = new Set<(e: Envelope) => void>();
  const statusCbs = new Set<(c: boolean) => void>();
  let connected = false;
  const ch: RealtimeChannel = sb.channel(`session:${code}`, { config: { broadcast: { self: false, ack: false } } });
  ch.on("broadcast", { event: "*" }, (msg) => {
    const e = msg.payload as Envelope;
    if (e && e.from !== me) msgCbs.forEach((cb) => cb(e));
  });
  ch.subscribe((status) => {
    connected = status === "SUBSCRIBED";
    statusCbs.forEach((cb) => cb(connected));
  });
  return {
    send(type, payload) {
      if (!connected) return;
      const env: Envelope = { type, payload, from: me, t: Date.now() };
      void ch.send({ type: "broadcast", event: type, payload: env });
    },
    onMessage(cb) {
      msgCbs.add(cb);
      return () => msgCbs.delete(cb);
    },
    onStatus(cb) {
      statusCbs.add(cb);
      queueMicrotask(() => cb(connected));
      return () => statusCbs.delete(cb);
    },
    isConnected: () => connected && navigator.onLine,
    close() {
      void sb.removeChannel(ch);
    },
  };
}

export function connect(code: string, me: string, useSupabase: boolean): Transport {
  return useSupabase && getSupabase() ? supabaseTransport(code, me) : localTransport(code, me);
}
