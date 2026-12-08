"use client";
import { useEffect, useRef, useState } from "react";
import { Avatar, Button, Icon, SectionHeader, cx } from "@/components/ui";
import { AddStopSheet, StopList } from "@/components/RouteEditor";
import type { LiveSession } from "@/hooks/useLiveSession";
import { QUICK_REPLIES } from "@/lib/config";
import { distanceM, formatDistance } from "@/lib/geo";
import { minutesAgo, presenceOf } from "@/lib/presence";
import { arrivedMembers } from "@/lib/stops";
import type { Member } from "@/lib/types";
import { mapsLink } from "./Overlays";
import { tr } from "@/i18n";

function statusLine(m: Member, now: number): { text: string; tone: "ok" | "warn" | "muted" } {
  const p = presenceOf(m, now);
  if (p === "hidden") return { text: tr("Đang tạm ẩn vị trí"), tone: "muted" };
  if (p === "unknown") return { text: tr("Chưa có vị trí"), tone: "muted" };
  if (p === "left_app") return { text: tr("Đã thoát app · {ago}", { ago: minutesAgo(m.lastSeenAt, now) }), tone: "muted" };
  if (p === "stale") return { text: tr("Mất sóng · vị trí cuối {ago}", { ago: minutesAgo(m.loc!.t, now) }), tone: "warn" };
  return { text: tr("Cập nhật {ago}", { ago: minutesAgo(m.loc!.t, now) }), tone: "ok" };
}

export function NextStopCard({ L, onOpen }: { L: LiveSession; onOpen: () => void }) {
  const s = L.session!;
  const stop = L.nextStop;
  if (!stop) return null;
  return (
    <button onClick={onOpen} className="flex w-full items-center gap-3 rounded-xl bg-surface-high px-4 py-3 text-left">
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-on-surface text-[13px] font-semibold text-on-lime">
        {s.currentStop + 1}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[12px] uppercase tracking-wide text-2nd">{tr("Điểm tiếp theo · {i}/{n}", { i: s.currentStop + 1, n: s.stops.length })}</span>
        <span className="block truncate text-[17px] font-semibold">{stop.name}</span>
        <span className="block truncate text-[13px] text-2nd">
          {[stop.plannedAt && tr("Hẹn {t}", { t: stop.plannedAt }), L.distToStop != null && tr("cách bạn {d}", { d: formatDistance(L.distToStop) })].filter(Boolean).join(" · ")}
        </span>
      </span>
      <Icon name="chevron_right" className="text-3rd" />
    </button>
  );
}

export function MembersPanel({ L, onSelect }: { L: LiveSession; onSelect: (id: string) => void }) {
  const myLoc = L.me ? L.membersById[L.me.id]?.loc : undefined;
  const list = L.members
    .filter((m) => m.id !== L.me?.id)
    .map((m) => ({ m, d: myLoc && m.loc ? distanceM(myLoc, m.loc) : null }))
    .sort((a, b) => (b.d ?? -1) - (a.d ?? -1));
  const rc = L.rollcall;
  return (
    <div>
      <SectionHeader right={rc ? <span className="normal-case text-lime">{tr("Điểm danh {a}/{n}", { a: L.members.filter((m) => m.rollcallAck === rc.id).length, n: L.members.length })}</span> : undefined}>
        {tr("Thành viên · xa nhất ở trên")}
      </SectionHeader>
      <div className="overflow-hidden rounded-xl bg-surface-high">
        {list.length === 0 && <p className="px-4 py-4 text-[15px] text-2nd">{tr("Chưa có ai khác trong nhóm. Chia sẻ mã để mời bạn bè.")}</p>}
        {list.map(({ m, d }, i) => {
          const st = statusLine(m, L.now);
          const sep = L.separated.includes(m.id);
          const dim = st.tone !== "ok";
          return (
            <button key={m.id} onClick={() => onSelect(m.id)} className="relative flex h-[60px] w-full items-center gap-3 px-4 text-left hover:bg-surface-highest/40">
              <Avatar name={m.name} color={m.color} src={m.avatarUrl} size={36} dim={dim} ring={sep ? "var(--color-danger)" : undefined} />
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5 text-[17px] font-semibold">
                  {m.name}
                  {m.role === "owner" && <span className="rounded bg-surface-highest px-1.5 text-[10px] font-semibold uppercase text-2nd">{tr("Trưởng nhóm")}</span>}
                  {rc && m.rollcallAck === rc.id && <Icon name="check_circle" className="text-[16px] text-lime" fill />}
                </span>
                <span className={cx("flex items-center gap-1 truncate text-[13px]", st.tone === "warn" ? "text-warn" : "text-2nd")}>
                  {m.battery != null && m.battery < 20 && <Icon name="battery_alert" className="text-[15px] text-warn" />}
                  {st.text}
                  {m.battery != null && ` · ${tr("Pin {p}%", { p: m.battery })}`}
                </span>
              </span>
              <span className={cx("text-[17px] font-semibold", sep && "text-danger")}>{d != null ? formatDistance(d) : "—"}</span>
              {i < list.length - 1 && <span className="absolute bottom-0 left-16 right-0 h-px bg-white/[0.08]" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function ChatPanel({ L, onSelect }: { L: LiveSession; onSelect: (id: string) => void }) {
  const [text, setText] = useState("");
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // braces matter: scrollIntoView returns a Promise in recent Chrome, and an effect must not return one
    end.current?.scrollIntoView({ block: "end" });
  }, [L.chat.length]);
  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <div className="no-scrollbar flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto">
        {L.chat.length === 0 && <p className="py-6 text-center text-[15px] text-2nd">{tr("Chưa có tin nhắn. Tin nhắn tự xoá cùng phiên.")}</p>}
        {L.chat.map((c) => {
          if (c.kind === "system")
            return (
              <div key={c.id} className="flex justify-center">
                <span className="flex items-center gap-1.5 rounded-[10px] bg-surface-high/60 px-2.5 py-1 text-center text-[12px] text-2nd">
                  {c.tone === "danger" && <span className="h-1.5 w-1.5 rounded-full bg-danger" />}
                  {c.tone === "ok" && <span className="h-1.5 w-1.5 rounded-full bg-lime" />}
                  {c.body}
                </span>
              </div>
            );
          const mine = c.userId === L.me?.id;
          const m = c.userId ? L.membersById[c.userId] : undefined;
          if (mine)
            return (
              <div key={c.id} className="flex justify-end">
                <span className="max-w-[78%] rounded-2xl rounded-br-sm bg-lime/20 px-3 py-2 text-[15px]">{c.body}</span>
              </div>
            );
          return (
            <div key={c.id} className="flex items-end gap-2">
              <button onClick={() => c.userId && onSelect(c.userId)} aria-label={tr("Xem {name} trên bản đồ", { name: m?.name ?? tr("bạn") })}>
                <Avatar name={m?.name ?? "?"} color={m?.color ?? "#9FB0E6"} src={m?.avatarUrl} size={28} />
              </button>
              <div className="max-w-[78%]">
                <div className="mb-0.5 text-[12px] text-2nd">{m?.name ?? tr("Thành viên")}</div>
                <span className="inline-block rounded-2xl rounded-bl-sm bg-surface-high px-3 py-2 text-[15px]">{c.body}</span>
              </div>
            </div>
          );
        })}
        <div ref={end} />
      </div>
      {!L.viewer && (
        <>
          <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
            {QUICK_REPLIES.map((q) => (
              <button key={q} onClick={() => L.sendChat(tr(q), "quick")} className="shrink-0 rounded-full bg-surface-high px-3 py-1.5 text-[13px]">
                {tr(q)}
              </button>
            ))}
          </div>
          <form
            className="flex items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              L.sendChat(text);
              setText("");
            }}
          >
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={300}
              placeholder={tr("Nhắn cho nhóm…")}
              className="h-9 flex-1 rounded-full bg-surface-high px-4 text-[15px] outline-none placeholder:text-3rd"
            />
            <button aria-label={tr("Gửi")} disabled={!text.trim()} className="flex h-9 w-9 items-center justify-center rounded-full bg-lime text-on-lime disabled:opacity-40">
              <Icon name="arrow_upward" className="text-[20px]" />
            </button>
          </form>
        </>
      )}
    </div>
  );
}

function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/50 lg:items-center" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="flex max-h-[88dvh] w-full max-w-md flex-col gap-4 overflow-y-auto rounded-t-2xl bg-surface-container p-4 pb-safe lg:rounded-2xl">
        <div className="mx-auto h-1 w-9 rounded-full bg-white/20 lg:hidden" />
        <div className="flex items-center justify-between">
          <h2 className="text-[20px] font-semibold">{title}</h2>
          <button aria-label={tr("Đóng")} onClick={onClose} className="flex h-8 w-8 items-center justify-center rounded-full bg-surface-high">
            <Icon name="close" className="text-[18px]" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/** Screen 07: the stop the group is heading to. */
export function StopSheet({ L, onClose, onRoute }: { L: LiveSession; onClose: () => void; onRoute: () => void }) {
  const s = L.session!;
  const stop = L.nextStop!;
  const arrived = arrivedMembers(stop, L.members, L.now);
  const live = L.members.filter((m) => presenceOf(m, L.now) === "live");
  const missing = live.filter((m) => !arrived.some((a) => a.id === m.id));
  const after = s.stops[s.currentStop + 1];
  const pct = live.length ? Math.round((arrived.length / live.length) * 100) : 0;
  return (
    <Sheet title={stop.name} onClose={onClose}>
      <p className="-mt-3 text-[13px] text-2nd">
        {tr("Điểm dừng {i}/{n}", { i: s.currentStop + 1, n: s.stops.length })}
        {L.distToStop != null && ` · ${tr("cách bạn {d} · {m} phút đi bộ", { d: formatDistance(L.distToStop), m: L.walkMin ?? 0 })}`}
        {stop.plannedAt && ` · ${tr("hẹn {t}", { t: stop.plannedAt })}`}
      </p>
      <div className="flex flex-col gap-2.5 rounded-xl bg-surface-high p-4">
        <div className="flex items-center">
          <span className="flex-1 text-[15px] font-semibold">
            {tr("Đã tới {a}/{n}", { a: arrived.length, n: live.length })}
          </span>
          <span className="truncate text-[13px] text-2nd">
            {missing.length ? tr("Thiếu: {names}", { names: missing.slice(0, 2).map((m) => m.name).join(", ") + (missing.length > 2 ? ` +${missing.length - 2}` : "") }) : tr("Đủ người")}
          </span>
        </div>
        <div className="h-1 overflow-hidden rounded-full bg-white/10">
          <div className="h-full rounded-full bg-lime" style={{ width: `${pct}%` }} />
        </div>
        <div className="flex">
          {arrived.map((m, i) => (
            <span key={m.id} className={i ? "-ml-2" : ""}>
              <Avatar name={m.name} color={m.color} src={m.avatarUrl} size={28} ring="var(--color-surface-high)" />
            </span>
          ))}
        </div>
        <p className="text-[12px] text-3rd">{tr("Tự chuyển sang điểm tiếp theo khi 80% thành viên đã tới (trong bán kính 50 m).")}</p>
      </div>
      {after && (
        <div>
          <SectionHeader>{tr("Tiếp theo")}</SectionHeader>
          <div className="flex items-center gap-3 rounded-xl bg-surface-high px-4 py-3">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-surface-highest text-[13px] font-semibold">{s.currentStop + 2}</span>
            <span>
              <span className="block text-[17px] font-semibold">{after.name}</span>
              <span className="block text-[13px] text-2nd">{[after.plannedAt, after.note].filter(Boolean).join(" · ")}</span>
            </span>
          </div>
        </div>
      )}
      <div className="flex gap-3">
        <a href={mapsLink(stop.lat, stop.lng)} target="_blank" rel="noreferrer" className="flex h-[50px] flex-1 items-center justify-center rounded-xl bg-lime text-[17px] font-semibold text-on-lime">
          {tr("Chỉ đường")}
        </a>
        <Button className="flex-1" onClick={onRoute}>
          {tr("Lộ trình")}
        </Button>
      </div>
      {L.isOwner && after && (
        <button onClick={() => void L.advanceStop().then(onClose)} className="text-[15px] text-lime">
          {tr("Chuyển sang điểm tiếp theo")}
        </button>
      )}
    </Sheet>
  );
}

export function RouteSheet({ L, onClose }: { L: LiveSession; onClose: () => void }) {
  const s = L.session!;
  const [adding, setAdding] = useState(false);
  return (
    <Sheet title={tr("Lộ trình")} onClose={onClose}>
      {s.stops.length ? (
        <StopList
          stops={s.stops}
          current={s.currentStop}
          editable={L.isOwner && !L.isDemo}
          onChange={(stops) => void L.updateStops(stops)}
        />
      ) : (
        <p className="text-[15px] text-2nd">{tr("Nhóm này chưa có lộ trình.")}</p>
      )}
      {L.isOwner && !L.isDemo && (
        <button onClick={() => setAdding(true)} className="flex min-h-11 items-center gap-2 text-[17px] text-lime">
          <Icon name="add" /> {tr("Thêm điểm dừng")}
        </button>
      )}
      {adding && (
        <AddStopSheet
          position={s.stops.length + 1}
          onClose={() => setAdding(false)}
          onAdd={(stop) => {
            void L.updateStops([...s.stops, stop]);
            setAdding(false);
          }}
        />
      )}
    </Sheet>
  );
}

export function MemberSheet({ L, id, onClose }: { L: LiveSession; id: string; onClose: () => void }) {
  const m = L.membersById[id];
  if (!m) return null;
  const myLoc = L.me ? L.membersById[L.me.id]?.loc : undefined;
  const d = myLoc && m.loc ? distanceM(myLoc, m.loc) : null;
  const st = statusLine(m, L.now);
  return (
    <div className="pointer-events-auto flex items-center gap-3 rounded-2xl bg-surface-container/95 p-3 shadow-xl backdrop-blur">
      <Avatar name={m.name} color={m.color} src={m.avatarUrl} size={40} />
      <div className="min-w-0 flex-1">
        <div className="text-[15px] font-semibold">
          {m.name} {d != null && <span className="font-normal text-2nd">· {formatDistance(d)}</span>}
        </div>
        <div className={cx("truncate text-[13px]", st.tone === "warn" ? "text-warn" : "text-2nd")}>
          {st.text}
          {m.battery != null && ` · ${tr("Pin {p}%", { p: m.battery })}`}
        </div>
      </div>
      {m.loc && (
        <a href={mapsLink(m.loc.lat, m.loc.lng)} target="_blank" rel="noreferrer" aria-label={tr("Chỉ đường")} className="flex h-9 w-9 items-center justify-center rounded-full bg-surface-high">
          <Icon name="directions_walk" className="text-[20px]" />
        </a>
      )}
      {m.id !== L.me?.id && !L.viewer && (
        <button aria-label={tr("Gọi về")} title={tr("Gọi về (rung máy)")} onClick={() => L.nudge(m.id)} className="flex h-9 w-9 items-center justify-center rounded-full bg-surface-high">
          <Icon name="notifications_active" className="text-[20px]" />
        </button>
      )}
      <button aria-label={tr("Đóng")} onClick={onClose} className="flex h-9 w-7 items-center justify-center text-3rd">
        <Icon name="close" className="text-[18px]" />
      </button>
    </div>
  );
}
