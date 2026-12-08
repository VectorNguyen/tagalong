import { formatDistance } from "./geo";
import type { Recap } from "./recap";
import { tr } from "@/i18n";

/** File-name-safe slug: "Đi Nguyễn Huệ!" → "di-nguyen-hue". */
export function fileSlug(name: string): string {
  const s = name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return s || "tagalong";
}

function esc(s: string): string {
  return s.replace(/[<>&'"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" })[c]!);
}

/**
 * GPX 1.1: one waypoint per stop, one track per member. Recap paths carry no timestamps,
 * so times are spread evenly between start and end (good enough for replay in Strava/Earth).
 */
export function recapToGpx(r: Recap): string {
  const iso = (t: number) => new Date(t).toISOString();
  const span = r.endedAt - r.startedAt;
  const wpts = r.stops
    .map(
      (s) =>
        `  <wpt lat="${s.lat}" lon="${s.lng}"><name>${esc(s.name)}</name>${s.note ? `<desc>${esc(s.note)}</desc>` : ""}</wpt>`,
    )
    .join("\n");
  const trks = r.members
    .filter((m) => m.path.length > 0)
    .map((m) => {
      const n = m.path.length;
      const pts = m.path
        .map((p, i) => `      <trkpt lat="${p.lat}" lon="${p.lng}"><time>${iso(r.startedAt + (n > 1 ? (span * i) / (n - 1) : 0))}</time></trkpt>`)
        .join("\n");
      return `  <trk><name>${esc(m.name)}</name><trkseg>\n${pts}\n    </trkseg></trk>`;
    })
    .join("\n");
  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<gpx version="1.1" creator="Tagalong" xmlns="http://www.topografix.com/GPX/1/1">`,
    `  <metadata><name>${esc(r.name)}</name><time>${iso(r.startedAt)}</time></metadata>`,
    wpts,
    trks,
    `</gpx>`,
  ]
    .filter(Boolean)
    .join("\n");
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Web Mercator, normalised to 0..1 at zoom 0. */
export function mercator(p: { lat: number; lng: number }): [number, number] {
  const s = Math.sin((Math.max(-85, Math.min(85, p.lat)) * Math.PI) / 180);
  return [(p.lng + 180) / 360, 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)];
}

/** Centre + fractional zoom that fit `pts` in a w×h (CSS px) view with `pad` px margins. */
export function fitView(pts: { lat: number; lng: number }[], w: number, h: number, pad: number) {
  const m = pts.map(mercator);
  const xs = m.map((p) => p[0]);
  const ys = m.map((p) => p[1]);
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const span = Math.max((maxX - minX) / (w - pad * 2), (maxY - minY) / (h - pad * 2), 1e-12);
  const zoom = Math.min(18, Math.max(1, Math.log2(1 / (256 * span))));
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const lng = cx * 360 - 180;
  const lat = (Math.atan(Math.sinh(Math.PI * (1 - 2 * cy))) * 180) / Math.PI;
  return { cx, cy, zoom, lat, lng };
}

async function loadBasemap(lat: number, lng: number, zoom: number, w: number, h: number): Promise<HTMLImageElement | null> {
  try {
    const r = await fetch(`/api/static-map?lat=${lat}&lng=${lng}&zoom=${zoom}&w=${w}&h=${h}`);
    if (!r.ok) return null;
    const img = new Image();
    img.src = URL.createObjectURL(await r.blob());
    await img.decode();
    return img;
  } catch {
    return null;
  }
}

function duration(ms: number) {
  const h = Math.floor(ms / 3600_000);
  const m = Math.round((ms % 3600_000) / 60_000);
  return h ? tr("{h} giờ {m} phút", { h, m }) : tr("{m} phút", { m });
}

/** 1080×1350 summary card (Instagram portrait). Draws routes on a plain canvas, no map tiles. */
export async function renderRecapImage(r: Recap): Promise<Blob> {
  const W = 1080;
  const H = 1350;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  await document.fonts?.ready;
  const font = (w: number, px: number) => `${w} ${px}px "Inter Variable", Inter, system-ui, sans-serif`;

  g.fillStyle = "#0e0e10";
  g.fillRect(0, 0, W, H);

  // header
  g.fillStyle = "#d2ef58";
  g.font = font(600, 30);
  g.fillText("TAGALONG · RECAP", 64, 96);
  g.fillStyle = "#e5e1e4";
  g.font = font(700, 60);
  let title = r.name;
  while (g.measureText(title).width > W - 128 && title.length > 4) title = title.slice(0, -2);
  if (title !== r.name) title = title.trimEnd() + "…";
  g.fillText(title, 64, 170);
  g.fillStyle = "rgba(229,225,228,0.6)";
  g.font = font(400, 28);
  g.fillText(new Date(r.startedAt).toLocaleDateString("vi-VN", { weekday: "long", day: "numeric", month: "numeric", year: "numeric" }), 64, 216);

  // route panel
  const box = { x: 64, y: 256, w: W - 128, h: 620 };
  g.fillStyle = "#1b1b1d";
  g.beginPath();
  g.roundRect(box.x, box.y, box.w, box.h, 32);
  g.fill();
  const pts = [...r.members.flatMap((m) => m.path), ...r.stops];
  if (pts.length) {
    // the map image is requested at half size with scaleFactor 2, so 1 map px = 2 canvas px
    const v = fitView(pts, box.w / 2, box.h / 2, 40);
    const k = 256 * 2 ** v.zoom * 2;
    const P = (p: { lat: number; lng: number }) => {
      const [x, y] = mercator(p);
      return [box.x + box.w / 2 + (x - v.cx) * k, box.y + box.h / 2 + (y - v.cy) * k] as const;
    };
    const base = await loadBasemap(v.lat, v.lng, v.zoom, box.w / 2, box.h / 2);
    if (base) {
      g.save();
      g.beginPath();
      g.roundRect(box.x, box.y, box.w, box.h, 32);
      g.clip();
      g.drawImage(base, box.x, box.y, box.w, box.h);
      g.restore();
    }

    g.lineCap = "round";
    g.lineJoin = "round";
    for (const m of r.members) {
      if (m.path.length < 2) continue;
      g.strokeStyle = m.color;
      g.globalAlpha = 0.85;
      g.lineWidth = 7;
      g.beginPath();
      m.path.forEach((p, i) => (i ? g.lineTo(...P(p)) : g.moveTo(...P(p))));
      g.stroke();
    }
    g.globalAlpha = 1;
    r.stops.forEach((st, i) => {
      const [x, y] = P(st);
      g.fillStyle = i < r.stopsReached ? "#d2ef58" : "#2a2a2c";
      g.strokeStyle = "#0e0e10";
      g.lineWidth = 5;
      g.beginPath();
      g.arc(x, y, 24, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.fillStyle = i < r.stopsReached ? "#181e00" : "#e5e1e4";
      g.font = font(700, 24);
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(String(i + 1), x, y + 1);
      g.textAlign = "left";
      g.textBaseline = "alphabetic";
    });
  }

  // stats
  const avg = r.members.length ? r.members.reduce((a, m) => a + m.distanceM, 0) / r.members.length : 0;
  const stats: [string, string][] = [
    [formatDistance(avg), tr("Quãng đường TB")],
    [duration(r.endedAt - r.startedAt), tr("Thời gian")],
    [`${r.stopsReached}/${r.stops.length}`, tr("Điểm dừng")],
    [tr("{n} người", { n: r.members.length }), tr("Cả nhóm")],
  ];
  const cw = (W - 128 - 24) / 2;
  stats.forEach(([v, l], i) => {
    const x = 64 + (i % 2) * (cw + 24);
    const y = 912 + Math.floor(i / 2) * 156;
    g.fillStyle = "#1f1f21";
    g.beginPath();
    g.roundRect(x, y, cw, 132, 24);
    g.fill();
    g.fillStyle = "#e5e1e4";
    g.font = font(650, 46);
    g.fillText(v, x + 32, y + 66);
    g.fillStyle = "rgba(229,225,228,0.6)";
    g.font = font(400, 26);
    g.fillText(l, x + 32, y + 106);
  });

  g.fillStyle = "rgba(229,225,228,0.38)";
  g.font = font(400, 24);
  g.fillText(`${tr("{n} lần có người tách nhóm", { n: r.separations })} · tagalong-one.vercel.app`, 64, H - 48);

  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("toBlob failed"))), "image/png"));
}
