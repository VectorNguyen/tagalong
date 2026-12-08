"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { AISuggestSheet, AddStopSheet, StopList } from "@/components/RouteEditor";
import { Button, Icon, NavBar, Segmented, Spinner } from "@/components/ui";
import { useProfile } from "@/hooks/useProfile";
import { MAX_SESSION_HOURS, MAX_STOPS } from "@/lib/config";
import { createSession } from "@/lib/sessions";
import type { Stop } from "@/lib/types";
import { tr } from "@/i18n";

const MapView = dynamic(() => import("@/components/MapView"), { ssr: false });

function defaultEnd(): string {
  const d = new Date(Date.now() + 4 * 3600_000);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

/** "HH:mm" today or tomorrow → ISO, capped at 12 hours from now (FR-SES-01). */
function endIso(hhmm: string): { iso: string; hours: number } {
  const [h, m] = hhmm.split(":").map(Number);
  const now = new Date();
  const d = new Date(now);
  d.setHours(h, m, 0, 0);
  if (d <= now) d.setDate(d.getDate() + 1);
  const hours = (d.getTime() - now.getTime()) / 3600_000;
  return { iso: d.toISOString(), hours };
}

export default function CreatePage() {
  const me = useProfile();
  const router = useRouter();
  const [name, setName] = useState("");
  const [end, setEnd] = useState(defaultEnd);
  const [radius, setRadius] = useState<50 | 100 | 200>(100);
  const [stops, setStops] = useState<Stop[]>([]);
  const [adding, setAdding] = useState(false);
  const [ai, setAi] = useState(false);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [now] = useState(() => Date.now());

  useEffect(() => {
    if (me === null) router.replace("/login?next=/create");
  }, [me, router]);

  const endInfo = useMemo(() => endIso(end), [end]);
  const tooLong = endInfo.hours > MAX_SESSION_HOURS;

  async function submit() {
    if (!me) return;
    if (!name.trim()) return setErr(tr("Đặt tên cho buổi đi chơi nhé"));
    if (tooLong) return setErr(tr("Phiên tối đa {h} giờ", { h: MAX_SESSION_HOURS }));
    setSaving(true);
    setErr(null);
    try {
      const s = await createSession(me, { name: name.trim(), endsAt: endInfo.iso, alertRadiusM: radius, stops });
      router.push(`/s/${s.code}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : tr("Không tạo được nhóm"));
      setSaving(false);
    }
  }

  if (!me) return <main className="flex min-h-dvh items-center justify-center"><Spinner /></main>;

  return (
    <main className="mx-auto min-h-dvh max-w-6xl lg:grid lg:grid-cols-[440px_1fr] lg:gap-6 lg:p-6">
      <div className="flex min-h-dvh flex-col gap-6 px-4 pb-safe pt-2 lg:min-h-0 lg:px-0">
        <NavBar
          left={
            <Link href="/home" aria-label={tr("Quay lại")} className="-ml-2 flex h-11 w-11 items-center justify-center text-lime">
              <Icon name="chevron_left" className="text-[28px]" />
            </Link>
          }
          title={tr("Tạo nhóm")}
          right={
            <Link href="/home" className="text-[17px] text-lime">
              {tr("Huỷ")}
            </Link>
          }
        />

        <section>
          <div className="px-4 pb-2 text-[13px] uppercase text-2nd">{tr("Thông tin")}</div>
          <div className="overflow-hidden rounded-xl bg-surface-container">
            <label className="relative flex min-h-11 items-center gap-3 px-4">
              <span className="text-[17px]">{tr("Tên")}</span>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={40}
                placeholder={tr("Nguyễn Huệ giao thừa")}
                className="min-w-0 flex-1 bg-transparent text-right text-[17px] text-2nd outline-none placeholder:text-3rd"
              />
              <span className="absolute bottom-0 left-4 right-0 h-px bg-white/[0.08]" />
            </label>
            <label className="flex min-h-11 items-center gap-3 px-4">
              <span className="flex-1 text-[17px]">{tr("Kết thúc lúc")}</span>
              <input type="time" value={end} onChange={(e) => setEnd(e.target.value)} className="bg-transparent text-[17px] text-2nd outline-none" />
            </label>
          </div>
          <p className={`px-4 pt-2 text-[13px] ${tooLong ? "text-danger" : "text-3rd"}`}>
            {tr("Tự tắt chia sẻ sau {h} giờ", { h: endInfo.hours.toFixed(1) })}{tooLong ? ` · ${tr("tối đa {h} giờ", { h: MAX_SESSION_HOURS })}` : ""}
          </p>
        </section>

        <section>
          <div className="px-4 pb-2 text-[13px] uppercase text-2nd">{tr("Cảnh báo khi cách nhóm")}</div>
          <Segmented
            value={radius}
            onChange={setRadius}
            options={[
              { value: 50, label: "50 m" },
              { value: 100, label: "100 m" },
              { value: 200, label: "200 m" },
            ]}
          />
        </section>

        <section>
          <div className="flex items-center justify-between px-4 pb-2 text-[13px] uppercase text-2nd">
            <span>{tr("Lộ trình")} · {stops.length ? tr("{n} điểm dừng", { n: stops.length }) : tr("tuỳ chọn")}</span>
            <button type="button" onClick={() => setAi(true)} className="flex items-center gap-1 normal-case text-lime">
              <Icon name="auto_awesome" className="text-[16px]" /> {tr("Gợi ý bằng AI")}
            </button>
          </div>
          {stops.length > 0 && <StopList stops={stops} onChange={setStops} />}
          <button
            type="button"
            disabled={stops.length >= MAX_STOPS}
            onClick={() => setAdding(true)}
            className={`flex min-h-11 w-full items-center gap-3 bg-surface-container px-4 text-[17px] text-lime disabled:opacity-40 ${stops.length ? "mt-px rounded-b-xl" : "rounded-xl"}`}
          >
            <Icon name="add" /> {tr("Thêm điểm dừng")}
          </button>
          <p className="flex gap-1.5 px-4 pt-2 text-[13px] text-3rd">
            <Icon name="shield" className="mt-px text-[14px]" />
            {tr("Điểm đang tới là nơi tập trung khi có người lạc. Vị trí chỉ chia sẻ trong buổi này và tự xoá sau 24 giờ.")}
          </p>
        </section>

        <div className="mt-auto flex flex-col gap-2 pb-2">
          {err && <p className="text-center text-[15px] text-danger">{err}</p>}
          <Button variant="primary" onClick={submit} disabled={saving}>
            {saving ? tr("Đang tạo…") : tr("Tạo nhóm")}
          </Button>
        </div>
      </div>

      <div className="relative hidden overflow-hidden rounded-2xl bg-surface lg:block">
        <MapView
          members={[]}
          stops={stops}
          currentStop={-1}
          now={now}
          padding={{ top: 80, bottom: 80, left: 80, right: 80 }}
        />
        {stops.length === 0 && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <p className="rounded-xl bg-surface-container/90 px-4 py-3 text-[15px] text-2nd">{tr("Thêm điểm dừng để xem lộ trình trên bản đồ")}</p>
          </div>
        )}
      </div>

      {adding && (
        <AddStopSheet
          position={stops.length + 1}
          onClose={() => setAdding(false)}
          onAdd={(s) => {
            setStops((prev) => [...prev, s]);
            setAdding(false);
          }}
        />
      )}
      {ai && (
        <AISuggestSheet
          onClose={() => setAi(false)}
          onUse={(s) => {
            setStops(s);
            setAi(false);
          }}
        />
      )}
    </main>
  );
}
