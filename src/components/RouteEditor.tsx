"use client";
import { useEffect, useRef, useState } from "react";
import { Button, Icon, Spinner, cx } from "./ui";
import { VoiceButton } from "./VoiceButton";
import { DEFAULT_CENTER, MAX_STOPS } from "@/lib/config";
import { uid } from "@/lib/ids";
import { moveStop } from "@/lib/stops";
import type { Stop } from "@/lib/types";
import { getLang, tr } from "@/i18n";

export function StopList({
  stops,
  onChange,
  current = -1,
  editable = true,
}: {
  stops: Stop[];
  onChange?: (s: Stop[]) => void;
  current?: number;
  editable?: boolean;
}) {
  const drag = useRef<number | null>(null);
  return (
    <ol className="overflow-hidden rounded-xl bg-surface-container">
      {stops.map((s, i) => {
        const st =
          current < 0
            ? "next"
            : i < current
              ? "done"
              : i === current
                ? "current"
                : "next";
        return (
          <li
            key={s.id}
            draggable={editable}
            onDragStart={() => (drag.current = i)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => {
              if (drag.current != null && drag.current !== i)
                onChange?.(moveStop(stops, drag.current, i));
              drag.current = null;
            }}
            className="relative flex min-h-[60px] items-center gap-3 px-4 py-2"
          >
            <span
              className={cx(
                "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[13px] font-semibold",
                st === "current"
                  ? "bg-on-surface text-on-lime"
                  : "bg-surface-high",
                st === "done" && "text-3rd",
              )}
            >
              {st === "done" ? (
                <Icon name="check" className="text-[16px]" />
              ) : (
                i + 1
              )}
            </span>
            <span className="min-w-0 flex-1">
              <span
                className={cx(
                  "block truncate text-[17px] font-semibold",
                  st === "done" && "text-2nd",
                )}
              >
                {s.name}
              </span>
              <span className="block truncate text-[13px] text-2nd">
                {[s.plannedAt, s.note].filter(Boolean).join(" · ") ||
                  tr("Chưa đặt giờ")}
              </span>
            </span>
            {editable && (
              <span className="flex items-center">
                <button
                  type="button"
                  aria-label={tr("Lên")}
                  disabled={i === 0}
                  onClick={() => onChange?.(moveStop(stops, i, i - 1))}
                  className="flex h-9 w-8 items-center justify-center text-3rd disabled:opacity-30"
                >
                  <Icon name="keyboard_arrow_up" />
                </button>
                <button
                  type="button"
                  aria-label={tr("Xuống")}
                  disabled={i === stops.length - 1}
                  onClick={() => onChange?.(moveStop(stops, i, i + 1))}
                  className="flex h-9 w-8 items-center justify-center text-3rd disabled:opacity-30"
                >
                  <Icon name="keyboard_arrow_down" />
                </button>
                <button
                  type="button"
                  aria-label={tr("Xoá điểm dừng")}
                  onClick={() => onChange?.(stops.filter((_, j) => j !== i))}
                  className="flex h-9 w-8 items-center justify-center text-3rd hover:text-danger"
                >
                  <Icon name="close" className="text-[20px]" />
                </button>
                <Icon
                  name="drag_handle"
                  className="hidden cursor-grab text-3rd lg:inline-block"
                />
              </span>
            )}
            {i < stops.length - 1 && (
              <span className="absolute bottom-0 left-14 right-0 h-px bg-white/[0.08]" />
            )}
          </li>
        );
      })}
    </ol>
  );
}

type Place = { name: string; sub: string; lat: number; lng: number };

/** FR-ROUTE-02: search a place (OpenStreetMap / Photon), set time and note. */
export function AddStopSheet({
  onAdd,
  onClose,
  position,
}: {
  onAdd: (s: Stop) => void;
  onClose: () => void;
  position: number;
}) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Place[]>([]);
  const [loading, setLoading] = useState(false);
  const [picked, setPicked] = useState<Place | null>(null);
  const [time, setTime] = useState("");
  const [note, setNote] = useState("");
  const [bias, setBias] = useState(DEFAULT_CENTER);

  // Search near the user (works abroad too); fall back to central Saigon.
  useEffect(() => {
    navigator.geolocation?.getCurrentPosition(
      (p) => setBias({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => {},
      { maximumAge: 10 * 60_000, timeout: 5000 },
    );
  }, []);

  useEffect(() => {
    if (q.trim().length < 2) return setResults([]);
    const ctl = new AbortController();
    const id = setTimeout(async () => {
      setLoading(true);
      try {
        const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&lat=${bias.lat}&lon=${bias.lng}&limit=6`;
        const res = await fetch(url, { signal: ctl.signal });
        const json = (await res.json()) as {
          features: {
            geometry: { coordinates: [number, number] };
            properties: Record<string, string>;
          }[];
        };
        setResults(
          json.features.map((f) => ({
            name: f.properties.name || f.properties.street || q,
            sub: [f.properties.street, f.properties.district, f.properties.city]
              .filter(Boolean)
              .join(", "),
            lat: f.geometry.coordinates[1],
            lng: f.geometry.coordinates[0],
          })),
        );
      } catch {
        /* aborted or offline */
      } finally {
        setLoading(false);
      }
    }, 350);
    return () => {
      clearTimeout(id);
      ctl.abort();
    };
  }, [q, bias]);

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-black/60 sm:items-center"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90dvh] w-full max-w-md flex-col gap-4 overflow-y-auto rounded-t-2xl bg-bg p-4 pb-safe sm:rounded-2xl"
      >
        <div className="grid grid-cols-[72px_1fr_72px] items-center">
          <button
            type="button"
            onClick={onClose}
            className="text-left text-[17px] text-lime"
          >
            {tr("Huỷ")}
          </button>
          <h2 className="text-center text-[17px] font-semibold">
            {tr("Thêm điểm dừng")}
          </h2>
        </div>
        <label className="flex h-9 items-center gap-2 rounded-[10px] bg-surface-container px-2.5">
          <Icon name="search" className="text-[20px] text-3rd" />
          <input
            autoFocus
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPicked(null);
            }}
            placeholder={tr("Tìm địa điểm, ví dụ: Bến Bạch Đằng")}
            className="flex-1 bg-transparent text-[17px] outline-none placeholder:text-3rd"
          />
          {loading && (
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/20 border-t-lime" />
          )}
        </label>
        {!picked && results.length > 0 && (
          <div>
            <div className="px-4 pb-2 text-[13px] uppercase text-2nd">
              {tr("Kết quả")}
            </div>
            <ul className="overflow-hidden rounded-xl bg-surface-container">
              {results.map((r, i) => (
                <li key={i}>
                  <button
                    type="button"
                    onClick={() => setPicked(r)}
                    className="relative flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-surface-high"
                  >
                    <Icon name="location_on" className="text-lime" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[17px]">
                        {r.name}
                      </span>
                      <span className="block truncate text-[13px] text-2nd">
                        {r.sub}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            <p className="px-4 pt-2 text-[12px] text-3rd">
              {tr("Dữ liệu địa điểm © OpenStreetMap")}
            </p>
          </div>
        )}
        {picked && (
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-3 rounded-xl bg-surface-container px-4 py-3">
              <Icon name="location_on" className="text-lime" />
              <div className="min-w-0">
                <div className="truncate text-[17px] font-semibold">
                  {picked.name}
                </div>
                <div className="truncate text-[13px] text-2nd">
                  {picked.sub}
                </div>
              </div>
            </div>
            <div>
              <div className="px-4 pb-2 text-[13px] uppercase text-2nd">
                {tr("Thông tin điểm dừng")}
              </div>
              <div className="overflow-hidden rounded-xl bg-surface-container">
                <label className="relative flex min-h-11 items-center gap-3 px-4">
                  <Icon name="schedule" className="text-lime" />
                  <span className="flex-1 text-[17px]">
                    {tr("Giờ đến dự kiến")}
                  </span>
                  <input
                    type="time"
                    value={time}
                    onChange={(e) => setTime(e.target.value)}
                    className="bg-transparent text-[17px] text-2nd outline-none"
                  />
                  <span className="absolute bottom-0 left-4 right-0 h-px bg-white/[0.08]" />
                </label>
                <label className="relative flex min-h-11 items-center gap-3 px-4">
                  <Icon name="edit" className="text-lime" />
                  <input
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    maxLength={60}
                    placeholder={tr("Ghi chú, ví dụ: xem pháo hoa")}
                    className="flex-1 bg-transparent text-[17px] outline-none placeholder:text-3rd"
                  />
                  <span className="absolute bottom-0 left-4 right-0 h-px bg-white/[0.08]" />
                </label>
                <div className="flex min-h-11 items-center gap-3 px-4">
                  <Icon name="conversion_path" className="text-lime" />
                  <span className="flex-1 text-[17px]">
                    {tr("Vị trí trong lộ trình")}
                  </span>
                  <span className="text-[17px] text-2nd">
                    {tr("Điểm {n}", { n: position })}
                  </span>
                </div>
              </div>
            </div>
            <Button
              variant="primary"
              onClick={() =>
                onAdd({
                  id: uid("s-"),
                  name: picked.name,
                  lat: picked.lat,
                  lng: picked.lng,
                  plannedAt: time || null,
                  note: note || null,
                })
              }
            >
              {tr("Thêm vào lộ trình")}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

type Suggestion = {
  stops: Stop[];
  summary: string;
  source: "ai" | "sample";
  reason?: "no_key" | "ai_quota" | "ai_busy" | "ai_error" | "no_places";
};

/** FR-AI-01..03: describe the outing in one sentence, get 3–5 stops, edit before saving. */
export function AISuggestSheet({
  onUse,
  onClose,
}: {
  onUse: (s: Stop[]) => void;
  onClose: () => void;
}) {
  const [prompt, setPrompt] = useState(
    tr(
      "Tối nay 6 người đi Quận 1, khoảng 200k/người, thích ăn vặt và chụp ảnh, bắt đầu 19:00.",
    ),
  );
  const [loading, setLoading] = useState(false);
  const [res, setRes] = useState<Suggestion | null>(null);
  const [budget, setBudget] = useState<Budget | null>(null);
  const [stopCount, setStopCount] = useState<number | null>(null);
  /** the request the current result was made from; changing anything offers a fresh suggestion */
  const [askedFor, setAskedFor] = useState("");
  const requestKey = JSON.stringify([prompt.trim(), budget, stopCount]);
  const [err, setErr] = useState<string | null>(null);

  async function run() {
    setLoading(true);
    setErr(null);
    try {
      const r = await fetch("/api/suggest-route", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          prompt,
          lang: getLang(),
          budget,
          stops: stopCount,
        }),
      });
      const json = await r.json();
      if (r.status === 429)
        throw new Error(
          tr("Hôm nay bạn đã dùng hết {n} lượt gợi ý", { n: json.limit ?? 30 }),
        );
      if (r.status === 400) throw new Error(tr("Mô tả ngắn quá"));
      if (!r.ok) throw new Error(tr("Không gợi ý được"));
      setRes(json as Suggestion);
      setAskedFor(requestKey);
    } catch (e) {
      setErr(e instanceof Error ? e.message : tr("Không gợi ý được"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-black/60 sm:items-center"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92dvh] w-full max-w-md flex-col gap-4 overflow-y-auto rounded-t-2xl bg-bg p-4 pb-safe sm:rounded-2xl"
      >
        <div className="grid grid-cols-[72px_1fr_72px] items-center">
          <button
            type="button"
            onClick={onClose}
            className="text-left text-[17px] text-lime"
          >
            {tr("Đóng")}
          </button>
          <h2 className="text-center text-[17px] font-semibold">
            {tr("Gợi ý bằng AI")}
          </h2>
        </div>
        <div>
          <div className="px-4 pb-2 text-[13px] uppercase text-2nd">
            {tr("Mô tả buổi đi chơi")}
          </div>
          <div className="relative">
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value.slice(0, 400))}
              rows={3}
              className="w-full resize-none rounded-xl bg-surface-container p-4 pb-14 text-[17px] outline-none focus:ring-2 focus:ring-lime/40"
            />
            <div className="absolute bottom-3 right-3">
              <VoiceButton
                value={prompt}
                onChange={setPrompt}
                onError={setErr}
              />
            </div>
          </div>
          <div className="mt-3 flex flex-col gap-2 px-1">
            <ChipRow
              label={tr("Chi tiêu")}
              options={BUDGETS.map((b) => ({
                value: b,
                label: tr(BUDGET_LABEL[b]),
              }))}
              value={budget}
              onChange={setBudget}
            />
            <ChipRow
              label={tr("Số điểm dừng")}
              options={[2, 3, 4, 5, 6].map((n) => ({
                value: n,
                label: String(n),
              }))}
              value={stopCount}
              onChange={setStopCount}
            />
          </div>
        </div>
        {err && <p className="text-[15px] text-danger">{err}</p>}
        {res && (
          <div>
            <div className="px-4 pb-2 text-[13px] uppercase text-2nd">
              {tr("Đề xuất · {n} điểm dừng", { n: res.stops.length })}
            </div>
            <div
              className={
                loading
                  ? "pointer-events-none opacity-40 transition-opacity"
                  : "transition-opacity"
              }
            >
              <StopList
                stops={res.stops}
                onChange={(stops) => setRes({ ...res, stops })}
              />
            </div>
            {res.summary && (
              <p className="px-4 pt-2 text-[13px] text-2nd">{res.summary}</p>
            )}
            <p className="px-4 pt-1 text-[13px] text-3rd">
              {res.source === "ai"
                ? tr(
                    "Gợi ý do AI tạo. Hãy kiểm tra giờ mở cửa và sửa lại trước khi lưu.",
                  )
                : res.reason === "ai_busy"
                  ? tr(
                      "Máy chủ AI đang quá tải, đây là lộ trình mẫu. Bấm Gợi ý lại sau ít phút nhé.",
                    )
                  : res.reason === "ai_quota"
                    ? tr(
                        "AI đã hết lượt dùng miễn phí lúc này, đây là lộ trình mẫu. Thử lại sau ít phút nhé.",
                      )
                    : res.reason === "no_places"
                      ? tr(
                          "AI không tìm được vị trí các địa điểm, đây là lộ trình mẫu. Thử ghi rõ tên quán hoặc khu vực hơn nhé.",
                        )
                      : res.reason === "ai_error"
                        ? tr(
                            "AI đang gặp lỗi, đây là lộ trình mẫu. Thử lại sau nhé.",
                          )
                        : tr(
                            "Chưa cấu hình khoá AI trên máy chủ, đây là lộ trình mẫu.",
                          )}
            </p>
          </div>
        )}
        {res && requestKey === askedFor ? (
          <div className="flex flex-col items-center gap-3">
            <Button
              variant="primary"
              className="w-full"
              disabled={loading}
              onClick={() => onUse(res.stops.slice(0, MAX_STOPS))}
            >
              {tr("Dùng lộ trình này")}
            </Button>
            <button
              type="button"
              onClick={run}
              disabled={loading}
              className="flex items-center gap-2 text-[17px] text-lime disabled:opacity-60"
            >
              {loading && <Spinner />}
              {loading ? tr("Đang gợi ý…") : tr("Gợi ý lại")}
            </button>
          </div>
        ) : (
          <Button
            variant="primary"
            onClick={run}
            disabled={loading || prompt.trim().length < 8}
          >
            {loading ? tr("Đang gợi ý…") : tr("Gợi ý lộ trình")}
          </Button>
        )}
      </div>
    </div>
  );
}

type Budget = "cheap" | "mid" | "splurge";
const BUDGETS: Budget[] = ["cheap", "mid", "splurge"];
const BUDGET_LABEL: Record<Budget, string> = {
  cheap: "Rẻ",
  mid: "Vừa phải",
  splurge: "Thoải mái",
};

/** One-tap options under the description; tap the selected one again to clear it (AI decides). */
function ChipRow<T extends string | number>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T | null;
  onChange: (v: T | null) => void;
}) {
  return (
    <div className="flex items-center gap-2 overflow-x-auto">
      <span className="w-24 shrink-0 text-[13px] text-2nd">{label}</span>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={String(o.value)}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(on ? null : o.value)}
            className={cx(
              "h-8 shrink-0 rounded-full px-3.5 text-[14px] font-medium transition-colors",
              on ? "bg-lime text-on-lime" : "bg-surface-container",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
