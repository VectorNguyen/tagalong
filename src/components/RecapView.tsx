"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Avatar, FullScreenMessage, Icon, Spinner } from "@/components/ui";
import { formatDistance } from "@/lib/geo";
import { loadRecap, type Recap } from "@/lib/recap";
import { downloadBlob, fileSlug, recapToGpx, renderRecapImage } from "@/lib/recapExport";
import type { LocationPoint, Member } from "@/lib/types";
import { tr } from "@/i18n";

const MapView = dynamic(() => import("@/components/MapView"), { ssr: false });

function duration(ms: number) {
  const h = Math.floor(ms / 3600_000);
  const m = Math.round((ms % 3600_000) / 60_000);
  return h ? tr("{h} giờ {m} phút", { h, m }) : tr("{m} phút", { m });
}

/** Screen 08 + public share page D (FR-REC-01, 02). */
export function RecapView({ code, publicView = false }: { code: string; publicView?: boolean }) {
  const [recap, setRecap] = useState<Recap | null | undefined>(undefined);
  const [progress, setProgress] = useState(1);
  const [playing, setPlaying] = useState(false);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);

  async function saveImage(r: Recap) {
    setBusy(true);
    try {
      const blob = await renderRecapImage(r);
      const file = new File([blob], `${fileSlug(r.name)}-recap.png`, { type: "image/png" });
      // phones: open the share sheet (save to Photos, post to Instagram…); desktop: download
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: r.name }).catch(() => {});
      else downloadBlob(blob, file.name);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    loadRecap(code).then(setRecap).catch(() => setRecap(null));
  }, [code]);

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => setProgress((p) => (p >= 1 ? (setPlaying(false), 1) : Math.min(1, p + 0.01))), 60);
    return () => clearInterval(id);
  }, [playing]);

  const { members, tracks, now } = useMemo(() => {
    if (!recap) return { members: [] as Member[], tracks: {} as Record<string, LocationPoint[]>, now: 0 };
    const span = recap.endedAt - recap.startedAt;
    const tr: Record<string, LocationPoint[]> = {};
    const ms: Member[] = [];
    for (const m of recap.members) {
      const n = Math.max(1, Math.round(m.path.length * progress));
      const pts = m.path.slice(0, n).map((p, i) => ({ ...p, t: recap.startedAt + (span * i) / Math.max(1, m.path.length - 1) }));
      tr[m.id] = pts;
      const last = pts[pts.length - 1];
      ms.push({
        id: m.id,
        name: m.name,
        color: m.color,
        role: "member",
        joinedAt: 0,
        lastSeenAt: recap.endedAt,
        appState: "active",
        loc: last ? { ...last, t: recap.endedAt } : undefined,
      });
    }
    return { members: ms, tracks: tr, now: recap.endedAt };
  }, [recap, progress]);

  if (recap === undefined) return <main className="flex min-h-dvh items-center justify-center"><Spinner /></main>;
  if (recap === null)
    return (
      <FullScreenMessage
        icon="route"
        title={tr("Chưa có recap")}
        body={tr("Recap được tạo khi trưởng nhóm kết thúc chuyến đi. Ở bản dùng thử, recap chỉ lưu trên trình duyệt đã kết thúc chuyến.")}
        action={<Link href="/home" className="text-lime">{tr("Về trang chủ")}</Link>}
      />
    );

  const avg = recap.members.length ? recap.members.reduce((a, m) => a + m.distanceM, 0) / recap.members.length : 0;
  const top = [...recap.members].sort((a, b) => b.distanceM - a.distanceM)[0];
  const stats = [
    [formatDistance(avg), tr("Quãng đường trung bình")],
    [duration(recap.endedAt - recap.startedAt), tr("Thời gian")],
    [`${recap.stopsReached}/${recap.stops.length || 0}`, tr("Điểm dừng đã qua")],
    [tr("{n} lần", { n: recap.separations }), tr("Có người tách nhóm")],
  ];
  const at = new Date(recap.startedAt + (recap.endedAt - recap.startedAt) * progress);

  return (
    <main className="mx-auto flex min-h-dvh max-w-5xl flex-col gap-6 px-4 pb-safe pt-6 lg:px-8">
      <header className="flex items-start gap-3">
        <div className="flex-1">
          <p className="text-[13px] uppercase text-2nd">{publicView ? tr("Recap chuyến đi · Tagalong") : tr("Kết thúc chuyến đi")}</p>
          <h1 className="text-[28px] font-bold leading-tight lg:text-[34px]">{recap.name}</h1>
        </div>
        {!publicView && (
          <Link href="/home" aria-label={tr("Đóng")} className="flex h-9 w-9 items-center justify-center rounded-full bg-surface-high">
            <Icon name="close" />
          </Link>
        )}
      </header>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="relative h-[300px] overflow-hidden rounded-2xl bg-surface lg:h-[460px]">
          <MapView members={members} stops={recap.stops} currentStop={recap.stops.length} tracks={tracks} now={now} trailWindowMs={Number.MAX_SAFE_INTEGER} padding={{ top: 40, bottom: 90, left: 40, right: 40 }} />
          <div className="absolute inset-x-3 bottom-3 z-10 flex h-12 items-center gap-3 rounded-[14px] bg-bg/85 px-2.5 backdrop-blur">
            <button
              aria-label={playing ? tr("Tạm dừng") : tr("Phát lại")}
              onClick={() => {
                if (progress >= 1) setProgress(0);
                setPlaying((p) => !p);
              }}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-on-surface text-on-lime"
            >
              <Icon name={playing ? "pause" : "play_arrow"} className="text-[20px]" fill />
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={progress}
              onChange={(e) => {
                setPlaying(false);
                setProgress(Number(e.target.value));
              }}
              className="flex-1 accent-[var(--color-on-surface)]"
              aria-label="Tua"
            />
            <span className="w-11 text-[13px] text-2nd">
              {String(at.getHours()).padStart(2, "0")}:{String(at.getMinutes()).padStart(2, "0")}
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-6">
          <div className="grid grid-cols-2 gap-3">
            {stats.map(([v, l]) => (
              <div key={l} className="flex h-[72px] flex-col justify-center rounded-xl bg-surface-container px-4">
                <span className="text-[22px] font-semibold">{v}</span>
                <span className="text-[13px] text-2nd">{l}</span>
              </div>
            ))}
          </div>
          {recap.stops.length > 0 && (
            <div>
              <div className="px-4 pb-2 text-[13px] uppercase text-2nd">{tr("Các điểm dừng")}</div>
              <ol className="overflow-hidden rounded-xl bg-surface-container">
                {recap.stops.map((st, i) => (
                  <li key={st.id} className="relative flex items-center gap-3 px-4 py-2.5">
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-surface-high text-[13px] font-semibold">
                      {i < recap.stopsReached ? <Icon name="check" className="text-[16px] text-lime" /> : i + 1}
                    </span>
                    <span>
                      <span className="block text-[15px] font-semibold">{st.name}</span>
                      <span className="block text-[13px] text-2nd">{[st.plannedAt, st.note].filter(Boolean).join(" · ")}</span>
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          )}
          {top && (
            <div className="flex items-center gap-3 rounded-xl bg-surface-container px-4 py-3">
              <Avatar name={top.name} color={top.color} size={36} />
              <span className="flex-1 text-[15px]">
                <b>{top.name}</b> {tr("đi nhiều nhất")}
              </span>
              <span className="text-[15px] font-semibold">{formatDistance(top.distanceM)}</span>
            </div>
          )}
        </div>
      </div>

      <div className="mt-auto flex flex-col gap-3 pb-2">
        <div className="flex gap-3">
          <button
            onClick={() => saveImage(recap)}
            disabled={busy}
            className="flex h-[46px] flex-1 items-center justify-center gap-2 rounded-xl bg-surface-high text-[15px] font-semibold disabled:opacity-60"
          >
            <Icon name="image" className="text-[20px]" />
            {busy ? tr("Đang tạo ảnh…") : tr("Tải ảnh")}
          </button>
          <button
            onClick={() => downloadBlob(new Blob([recapToGpx(recap)], { type: "application/gpx+xml" }), `${fileSlug(recap.name)}.gpx`)}
            className="flex h-[46px] flex-1 items-center justify-center gap-2 rounded-xl bg-surface-high text-[15px] font-semibold"
          >
            <Icon name="download" className="text-[20px]" />
            {tr("Xuất GPX")}
          </button>
        </div>
        {publicView ? (
          <Link href="/" className="flex h-[50px] items-center justify-center rounded-xl bg-lime text-[17px] font-semibold text-on-lime">
            {tr("Mở Tagalong")}
          </Link>
        ) : (
          <div className="flex gap-3">
            <button
              onClick={async () => {
                const url = `${window.location.origin}/r/${code}`;
                if (navigator.share) await navigator.share({ title: recap.name, url }).catch(() => {});
                else {
                  await navigator.clipboard.writeText(url).catch(() => {});
                  setCopied(true);
                }
              }}
              className="flex h-[50px] flex-1 items-center justify-center rounded-xl bg-lime text-[17px] font-semibold text-on-lime"
            >
              {copied ? tr("Đã chép link") : tr("Chia sẻ")}
            </button>
            <Link href="/home" className="flex h-[50px] flex-1 items-center justify-center rounded-xl bg-surface-high text-[17px] font-semibold">
              {tr("Về trang chủ")}
            </Link>
          </div>
        )}
        <p className="text-center text-[13px] text-3rd">{tr("Dữ liệu vị trí tự xoá sau 24 giờ. Recap chỉ giữ đường đi đã rút gọn, không giữ toạ độ thô.")}</p>
      </div>
    </main>
  );
}
