"use client";
import { useEffect, useState } from "react";
import { Avatar, Button, Icon, IconButton } from "@/components/ui";
import type { LiveSession } from "@/hooks/useLiveSession";
import { askNotificationPermission, isIOS, isStandalone } from "@/lib/device";
import { formatDistance, walkingMinutes } from "@/lib/geo";
import { tr } from "@/i18n";

export function mapsLink(lat: number, lng: number) {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=walking`;
}

/** FR-PRIV-01: explain before the browser asks for location. */
export function ConsentCard({ onAllow }: { onAllow: () => void }) {
  return (
    <div className="flex flex-col gap-3 rounded-xl bg-surface-container p-4">
      <div className="flex items-center gap-2 text-[17px] font-semibold">
        <Icon name="location_on" className="text-lime" /> {tr("Chia sẻ vị trí trong buổi này")}
      </div>
      <ul className="flex flex-col gap-1.5 text-[15px] text-2nd">
        <li>{tr("• Chỉ người trong nhóm thấy, chỉ trong thời gian của phiên.")}</li>
        <li>{tr("• Hết giờ tự tắt. Dữ liệu vị trí tự xoá sau 24 giờ.")}</li>
        <li>{tr("• Giữ trang mở hoặc bật chế độ bỏ túi thì vị trí mới được cập nhật.")}</li>
      </ul>
      <Button size="md" onClick={onAllow} icon="my_location">
        {tr("Cho phép vị trí")}
      </Button>
    </div>
  );
}

export function AlertBanner({ L, onLocate }: { L: LiveSession; onLocate: (id: string) => void }) {
  const a = L.alert;
  if (!a) return null;
  const m = L.membersById[a.userId];
  const target = L.nextStop;
  return (
    <div className="pointer-events-auto flex flex-col gap-3 rounded-2xl bg-surface-container/95 p-3.5 shadow-2xl shadow-black/50 backdrop-blur">
      <div className="flex items-center gap-3">
        {m && <Avatar name={m.name} color={m.color} src={m.avatarUrl} size={36} />}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-[15px] font-semibold">
            <span className="h-2 w-2 shrink-0 rounded-full bg-danger" />
            {a.isMe ? tr("Bạn đang cách nhóm {d}", { d: formatDistance(a.distanceM) }) : tr("{name} đang cách nhóm {d}", { name: a.name, d: formatDistance(a.distanceM) })}
          </div>
          <div className="text-[13px] text-2nd">
            {a.isMe
              ? target
                ? tr("Quay về điểm {n} · {name}", { n: (L.session?.currentStop ?? 0) + 1, name: target.name })
                : tr("Quay lại gần nhóm nhé")
              : tr("Vượt ngưỡng {r} m", { r: L.session?.alertRadiusM ?? 0 })}
          </div>
        </div>
        <button aria-label={tr("Đóng")} onClick={L.dismissAlert} className="flex h-8 w-8 items-center justify-center text-3rd">
          <Icon name="close" className="text-[20px]" />
        </button>
      </div>
      <div className="flex items-center gap-2">
        {a.isMe && target ? (
          <a href={mapsLink(target.lat, target.lng)} target="_blank" rel="noreferrer" className="flex h-9 flex-1 items-center justify-center rounded-[10px] bg-lime text-[15px] font-semibold text-on-lime">
            {tr("Chỉ đường về · {m} phút", { m: walkingMinutes(L.distToStop ?? 0) })}
          </a>
        ) : (
          <>
            <button
              onClick={() => onLocate(a.userId)}
              className="flex h-9 flex-1 items-center justify-center rounded-[10px] bg-lime text-[15px] font-semibold text-on-lime"
            >
              {tr("Xem vị trí")}
            </button>
            {m?.loc && (
              <a href={mapsLink(m.loc.lat, m.loc.lng)} target="_blank" rel="noreferrer" aria-label={tr("Chỉ đường")} className="flex h-9 w-9 items-center justify-center rounded-full bg-surface-high">
                <Icon name="directions_walk" className="text-[20px]" />
              </a>
            )}
            <IconButton icon="notifications_active" label={tr("Gọi về (rung máy)")} onClick={() => L.nudge(a.userId)} />
          </>
        )}
      </div>
    </div>
  );
}

/** FR-LOC-02: black screen that keeps the page awake so location keeps updating. */
export function PocketMode({ L }: { L: LiveSession }) {
  const [taps, setTaps] = useState(0);
  useEffect(() => {
    if (taps === 0) return;
    const id = setTimeout(() => setTaps(0), 600);
    return () => clearTimeout(id);
  }, [taps]);
  if (!L.pocket) return null;
  const online = L.members.filter((m) => m.appState === "active" && m.loc && L.now - m.loc.t < 60_000).length;
  const stop = L.nextStop;
  return (
    <div
      className="fixed inset-0 z-50 flex select-none flex-col items-center justify-between bg-black px-8 pb-safe pt-[30vh] text-center"
      onClick={() => {
        if (taps + 1 >= 2) void L.setPocket(false);
        else setTaps(taps + 1);
      }}
    >
      <div className="flex flex-col items-center gap-3">
        <span className="relative flex h-14 w-14 items-center justify-center rounded-full border border-lime/35">
          <span className="pulse-ring absolute h-14 w-14 rounded-full border border-lime/40" />
          <span className="h-2.5 w-2.5 rounded-full bg-lime" />
        </span>
        <p className="text-[17px] font-semibold text-white/60">{tr("Đang chia sẻ vị trí")}</p>
        <p className="text-[13px] text-white/35">
          {tr("{n} người online", { n: online })}
          {stop ? (
            <>
              <br />
              {tr("Đang tới điểm {i}/{n} · {name}", { i: (L.session?.currentStop ?? 0) + 1, n: L.session?.stops.length ?? 0, name: stop.name })}
            </>
          ) : null}
        </p>
        {L.alert && <p className="mt-2 text-[13px] text-danger/80">{L.alert.isMe ? tr("Bạn đang xa nhóm") : tr("{name} đang tách nhóm", { name: L.alert.name })}</p>}
      </div>
      <div className="flex flex-col gap-1 pb-6 text-[13px] text-white/35">
        <span>{tr("Chạm hai lần để mở bản đồ")}</span>
        <span className="text-[12px]">{tr("Màn hình đen giúp tiết kiệm pin, vị trí vẫn được cập nhật")}</span>
      </div>
    </div>
  );
}

export function RollcallPrompt({ L }: { L: LiveSession }) {
  const r = L.rollcall;
  const me = L.me ? L.membersById[L.me.id] : null;
  if (!r || !me || me.rollcallAck === r.id || r.by === me.id) return null;
  const by = L.membersById[r.by]?.name ?? tr("Trưởng nhóm");
  return (
    <div className="pointer-events-auto flex items-center gap-3 rounded-2xl bg-surface-container/95 p-3.5 shadow-2xl backdrop-blur">
      <Icon name="checklist" className="text-lime" />
      <div className="flex-1 text-[15px]">
        <b>{by}</b> {tr("đang điểm danh")}
      </div>
      <button onClick={L.ackRollcall} className="h-9 rounded-[10px] bg-lime px-4 text-[15px] font-semibold text-on-lime">
        {tr("Có mặt")}
      </button>
    </div>
  );
}

export function Toast({ L }: { L: LiveSession }) {
  useEffect(() => {
    if (!L.toast) return;
    const id = setTimeout(L.clearToast, 3500);
    return () => clearTimeout(id);
  }, [L.toast, L.clearToast]);
  if (!L.toast) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-28 z-50 flex justify-center px-4">
      <div className="rounded-xl bg-surface-highest px-4 py-2.5 text-[15px] shadow-xl">{L.toast}</div>
    </div>
  );
}

export function NotifyHint({ onGranted }: { onGranted?: () => void }) {
  const [state, setState] = useState<string>("hidden");
  useEffect(() => {
    if (typeof Notification === "undefined") return setState(isIOS() && !isStandalone() ? "ios" : "hidden");
    setState(Notification.permission === "default" ? "ask" : "hidden");
  }, []);
  if (state === "hidden") return null;
  return (
    <div className="flex items-center gap-3 rounded-xl bg-surface-high px-3 py-2.5 text-[13px]">
      <Icon name="notifications" className="text-lime" />
      <span className="flex-1 text-2nd">
        {state === "ios" ? tr("Trên iPhone: bấm Chia sẻ → Thêm vào MH chính để nhận cảnh báo") : tr("Bật thông báo để nhận cảnh báo tách nhóm")}
      </span>
      {state === "ask" && (
        <button
          className="font-semibold text-lime"
          onClick={async () => {
            const res = await askNotificationPermission();
            if (res === "granted") onGranted?.();
            setState("hidden");
          }}
        >
          {tr("Bật")}
        </button>
      )}
      <button aria-label={tr("Ẩn")} onClick={() => setState("hidden")} className="text-3rd">
        <Icon name="close" className="text-[18px]" />
      </button>
    </div>
  );
}
