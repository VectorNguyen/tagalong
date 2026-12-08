"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { FullScreenMessage, Icon, Spinner, cx } from "@/components/ui";
import { useLiveSession, type LiveSession } from "@/hooks/useLiveSession";
import { Lobby } from "./Lobby";
import { ProfileSheet } from "@/components/ProfileSheet";
import { AlertBanner, ConsentCard, NotifyHint, PocketMode, RollcallPrompt, Toast } from "./Overlays";
import { ChatPanel, MemberSheet, MembersPanel, NextStopCard, RouteSheet, StopSheet } from "./Panels";
import { getLang, setLang, tr } from "@/i18n";

const MapView = dynamic(() => import("@/components/MapView"), { ssr: false });

function remaining(endsAt: string, now: number): string {
  const ms = Math.max(0, Date.parse(endsAt) - now);
  const h = Math.floor(ms / 3600_000);
  const m = Math.floor((ms % 3600_000) / 60_000);
  return `${h}:${String(m).padStart(2, "0")}`;
}

function ActionButton({ icon, label, onClick, active }: { icon: string; label: string; onClick: () => void; active?: boolean }) {
  return (
    <button onClick={onClick} className="flex flex-col items-center gap-1.5">
      <span className={cx("flex h-[52px] w-[52px] items-center justify-center rounded-full", active ? "bg-on-surface text-on-lime" : "bg-surface-high")}>
        <Icon name={icon} className="text-[22px]" />
      </span>
      <span className="text-[12px] text-2nd">{label}</span>
    </button>
  );
}

function PanelBody({
  L,
  tab,
  setTab,
  unread,
  onSelect,
  openStop,
  openRoute,
  locateMe,
}: {
  L: LiveSession;
  tab: "members" | "chat";
  setTab: (t: "members" | "chat") => void;
  unread: number;
  onSelect: (id: string) => void;
  openStop: () => void;
  openRoute: () => void;
  locateMe: () => void;
}) {
  return (
    <div className="flex h-full min-h-0 flex-col gap-4">
      {L.viewer && (
        <div className="flex flex-col gap-2 rounded-xl bg-surface-high p-4">
          <div className="text-[15px] font-semibold">{tr("Bạn đang xem ở chế độ chỉ xem")}</div>
          <p className="text-[13px] text-2nd">{tr("Tham gia nhóm để chia sẻ vị trí của bạn và nhắn tin.")}</p>
          <Link href={`/login?next=/s/${L.session!.code}`} className="mt-1 inline-flex h-9 w-fit items-center rounded-[10px] bg-lime px-4 text-[15px] font-semibold text-on-lime">
            {tr("Tham gia nhóm")}
          </Link>
        </div>
      )}
      {!L.viewer && !L.consent && L.useRealGps && <ConsentCard onAllow={L.grantConsent} />}
      {L.gpsError === "denied" && L.useRealGps && (
        <p className="rounded-xl bg-surface-high px-4 py-3 text-[13px] text-warn">
          {tr("Bạn đã chặn quyền vị trí. Mở cài đặt trang web trong trình duyệt và cho phép Vị trí, rồi tải lại trang.")}
        </p>
      )}
      {!L.viewer && <NotifyHint onGranted={() => void L.subscribePush()} />}
      <NextStopCard L={L} onOpen={openStop} />
      {!L.viewer && (
        <div className="flex justify-around px-2">
          {L.isOwner && <ActionButton icon="checklist" label={tr("Điểm danh")} onClick={L.startRollcall} />}
          <ActionButton icon="conversion_path" label={tr("Lộ trình")} onClick={openRoute} />
          <ActionButton icon="dark_mode" label={tr("Bỏ túi")} onClick={() => void L.setPocket(true)} />
          <ActionButton icon="my_location" label={tr("Tìm tôi")} onClick={locateMe} />
        </div>
      )}
      <div className="flex rounded-lg bg-bg p-0.5">
        {(["members", "chat"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={cx("h-8 flex-1 rounded-md text-[13px]", tab === t ? "bg-surface-highest font-semibold" : "text-2nd")}
          >
            {t === "members" ? tr("Thành viên · {n}", { n: L.members.length }) : `Chat${unread ? ` · ${tr("{n} mới", { n: unread })}` : ""}`}
          </button>
        ))}
      </div>
      <div className="min-h-0 flex-1">{tab === "members" ? <MembersPanel L={L} onSelect={onSelect} /> : <ChatPanel L={L} onSelect={onSelect} />}</div>
    </div>
  );
}

function Menu({ L, onClose, onProfile }: { L: LiveSession; onClose: () => void; onProfile: () => void }) {
  const router = useRouter();
  const me = L.me ? L.membersById[L.me.id] : undefined;
  const item = (icon: string, label: string, fn: () => void, danger = false) => (
    <button
      onClick={() => {
        fn();
        onClose();
      }}
      className={cx("flex min-h-11 w-full items-center gap-3 px-4 text-left text-[17px] hover:bg-surface-highest", danger && "text-danger")}
    >
      <Icon name={icon} className="text-[22px]" />
      {label}
    </button>
  );
  return (
    <div className="fixed inset-0 z-40" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="absolute right-4 top-[116px] w-64 overflow-hidden rounded-xl bg-surface-high py-1 shadow-2xl lg:left-[350px] lg:right-auto lg:top-16">
        {item("dark_mode", tr("Chế độ bỏ túi"), () => void L.setPocket(true))}
        {!L.viewer && item(me?.hidden ? "visibility" : "visibility_off", me?.hidden ? tr("Hiện lại vị trí") : tr("Tạm ẩn vị trí"), L.toggleHidden)}
        {L.isDemo && item("my_location", L.useRealGps ? tr("Dùng vị trí mô phỏng") : tr("Dùng vị trí thật của tôi"), () => {
          if (!L.useRealGps) L.grantConsent();
          L.setUseRealGps(!L.useRealGps);
        })}
        {L.me && item("account_circle", tr("Đổi tên & ảnh"), onProfile)}
        {item("translate", getLang() === "vi" ? "English" : "Tiếng Việt", () => setLang(getLang() === "vi" ? "en" : "vi"))}
        {item("ios_share", tr("Mời thêm người"), () => {
          const url = `${window.location.origin}/s/${L.session!.code}`;
          if (navigator.share) void navigator.share({ title: "Tagalong", url }).catch(() => {});
          else void navigator.clipboard.writeText(url);
        })}
        {L.isOwner
          ? item("flag", tr("Kết thúc chuyến đi"), () => void L.endSession(), true)
          : item("logout", tr("Rời nhóm"), () => router.push("/home"), true)}
      </div>
    </div>
  );
}

export function LiveScreen({ code }: { code: string }) {
  const L = useLiveSession(code);
  const router = useRouter();
  const [tab, setTab] = useState<"members" | "chat">("members");
  const [selected, setSelected] = useState<string | null>(null);
  const [sheet, setSheet] = useState<null | "stop" | "route" | "menu" | "profile">(null);
  const [focus, setFocus] = useState<{ lat: number; lng: number; key: number } | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [seenChat, setSeenChat] = useState(0);

  useEffect(() => {
    if (L.session?.status === "ended") router.replace(`/s/${code}/recap`);
  }, [L.session?.status, code, router]);

  useEffect(() => {
    if (tab === "chat") setSeenChat(L.chat.length);
  }, [tab, L.chat.length]);
  const unread = tab === "chat" ? 0 : Math.max(0, L.chat.length - seenChat);

  const locate = useCallback(
    (id: string) => {
      const m = L.membersById[id];
      setSelected(id);
      if (m?.loc) setFocus({ lat: m.loc.lat, lng: m.loc.lng, key: Date.now() });
      setExpanded(false);
    },
    [L.membersById],
  );

  const padding = useMemo(() => ({ top: 130, bottom: expanded ? 560 : 380, left: 40, right: 40 }), [expanded]);

  if (L.session === undefined || L.me === undefined) return <main className="flex min-h-dvh items-center justify-center"><Spinner /></main>;
  if (L.session === null)
    return (
      <FullScreenMessage
        icon="search_off"
        title={tr("Không tìm thấy nhóm")}
        body={tr("Mã {code} không đúng hoặc chuyến đi đã kết thúc.", { code })}
        action={<Link href="/home" className="text-[17px] text-lime">{tr("Về trang chủ")}</Link>}
      />
    );
  if (L.full)
    return <FullScreenMessage icon="group_off" title={tr("Nhóm đã đủ 20 người")} body={tr("Hỏi trưởng nhóm tạo thêm một nhóm khác nhé.")} action={<Link href="/home" className="text-lime">{tr("Về trang chủ")}</Link>} />;
  if (L.session.status === "lobby") return <Lobby L={L} />;
  if (L.session.status === "ended") return <main className="flex min-h-dvh items-center justify-center"><Spinner /></main>;

  const s = L.session;
  const people = L.members.length;
  const panel = (
    <PanelBody
      L={L}
      tab={tab}
      setTab={setTab}
      unread={unread}
      onSelect={locate}
      openStop={() => setSheet("stop")}
      openRoute={() => setSheet("route")}
      locateMe={() => L.me && locate(L.me.id)}
    />
  );

  return (
    <main className="relative flex h-dvh overflow-hidden bg-bg">
      {/* desktop sidebar */}
      <aside className="hidden w-[400px] shrink-0 flex-col gap-4 overflow-y-auto bg-surface p-5 lg:flex">
        <div className="flex items-center gap-2.5">
          <Link href="/home" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-[9px] bg-surface-high text-lime">
              <Icon name="conversion_path" className="text-[20px]" />
            </span>
            <span className="text-[18px] font-semibold">Tagalong</span>
          </Link>
          <span className="flex-1" />
          <button aria-label={tr("Tuỳ chọn")} onClick={() => setSheet("menu")} className="flex h-9 w-9 items-center justify-center rounded-full bg-surface-high">
            <Icon name="more_horiz" />
          </button>
        </div>
        <div>
          <h1 className="text-[28px] font-bold leading-tight">{s.name}</h1>
          <p className="mt-1 flex items-center gap-1.5 text-[13px] text-2nd">
            <span className={cx("h-2 w-2 rounded-full", L.connected ? "bg-lime" : "bg-warn")} />
            {tr("{n} người · tắt sau {t}", { n: people, t: remaining(s.endsAt, L.now) })}
            {L.pending > 0 && ` · ${tr("{n} vị trí chờ gửi", { n: L.pending })}`}
          </p>
        </div>
        <div className="flex min-h-0 flex-1 flex-col">{panel}</div>
      </aside>

      <div className="relative min-w-0 flex-1">
        <MapView
          members={L.members}
          myId={L.me?.id}
          stops={s.stops}
          currentStop={s.currentStop}
          tracks={L.tracks}
          selectedId={selected}
          separated={L.separated}
          onSelect={setSelected}
          now={L.now}
          padding={padding}
          showZone
          focus={focus}
        />

        <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-col gap-2 p-3 pt-[max(env(safe-area-inset-top),12px)] lg:max-w-md">
          {L.alert ? (
            <AlertBanner L={L} onLocate={locate} />
          ) : (
            <div className="pointer-events-auto flex h-[52px] items-center gap-2.5 rounded-2xl bg-surface-container/90 pl-3.5 pr-2 backdrop-blur lg:hidden">
              <Link href="/home" aria-label={tr("Trang chủ")} className="-ml-1 flex h-8 w-6 items-center justify-center text-2nd">
                <Icon name="chevron_left" />
              </Link>
              <span className={cx("h-2 w-2 shrink-0 rounded-full", L.connected ? "bg-lime" : "bg-warn")} />
              <div className="min-w-0 flex-1 leading-tight">
                <div className="truncate text-[15px] font-semibold">{s.name}</div>
                <div className="truncate text-[12px] text-2nd">
                  {L.connected ? tr("{n} người", { n: people }) : tr("Mất mạng")}
                  {s.stops.length > 0 && ` · ${tr("Đang tới điểm {i}/{n}", { i: s.currentStop + 1, n: s.stops.length })}`}
                  {L.pending > 0 ? ` · ${tr("{n} vị trí chờ gửi", { n: L.pending })}` : ` · ${tr("tắt sau {t}", { t: remaining(s.endsAt, L.now) })}`}
                </div>
              </div>
              <button aria-label={tr("Tuỳ chọn")} onClick={() => setSheet("menu")} className="flex h-8 w-8 items-center justify-center rounded-full bg-surface-high">
                <Icon name="more_horiz" className="text-[20px]" />
              </button>
            </div>
          )}
          <RollcallPrompt L={L} />
          {selected && <MemberSheet L={L} id={selected} onClose={() => setSelected(null)} />}
          {L.isDemo && (
            <span className="pointer-events-none w-fit rounded-lg bg-black/60 px-2 py-1 text-[11px] text-2nd">
              {tr("Demo · 9 bạn mô phỏng")}{L.useRealGps ? "" : ` · ${tr("vị trí của bạn cũng là mô phỏng")}`}
            </span>
          )}
        </div>

        {/* mobile bottom sheet */}
        <div
          className={cx(
            "absolute inset-x-0 bottom-0 z-10 flex flex-col rounded-t-2xl bg-surface-container px-4 pb-safe pt-2 shadow-[0_-8px_30px_rgba(0,0,0,.45)] transition-[height] lg:hidden",
            expanded ? "h-[82dvh]" : "h-[46dvh]",
          )}
        >
          <button aria-label={expanded ? tr("Thu nhỏ") : tr("Mở rộng")} onClick={() => setExpanded((v) => !v)} className="mx-auto mb-3 flex h-4 w-16 items-center justify-center">
            <span className="h-[5px] w-9 rounded-full bg-white/20" />
          </button>
          <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto" onFocus={() => setExpanded(true)}>
            {panel}
          </div>
        </div>
      </div>

      {sheet === "stop" && L.nextStop && <StopSheet L={L} onClose={() => setSheet(null)} onRoute={() => setSheet("route")} />}
      {sheet === "route" && <RouteSheet L={L} onClose={() => setSheet(null)} />}
      {sheet === "menu" && <Menu L={L} onClose={() => setSheet(null)} onProfile={() => setTimeout(() => setSheet("profile"))} />}
      {sheet === "profile" && L.me && <ProfileSheet me={L.me} onClose={() => setSheet(null)} onSaved={L.updateMe} />}
      <PocketMode L={L} />
      <Toast L={L} />
    </main>
  );
}
