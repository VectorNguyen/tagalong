import { NextResponse } from "next/server";

/**
 * Dark basemap for the recap image. Proxies Geoapify Static Maps so the key stays on the
 * server and the image is same-origin (a cross-origin image would taint the canvas).
 */

const hits = new Map<string, { day: string; n: number }>();
function limited(ip: string): boolean {
  const day = new Date().toISOString().slice(0, 10);
  const h = hits.get(ip);
  if (!h || h.day !== day) {
    hits.set(ip, { day, n: 1 });
    return false;
  }
  h.n += 1;
  return h.n > 30;
}

export async function GET(req: Request) {
  const key = process.env.GEOAPIFY_API_KEY;
  if (!key) return new NextResponse(null, { status: 404 });

  const q = new URL(req.url).searchParams;
  const lat = Number(q.get("lat"));
  const lng = Number(q.get("lng"));
  const zoom = Number(q.get("zoom"));
  const w = Math.round(Number(q.get("w")));
  const h = Math.round(Number(q.get("h")));
  const ok =
    Math.abs(lat) <= 85 && Math.abs(lng) <= 180 && zoom >= 1 && zoom <= 19 && w >= 64 && w <= 1024 && h >= 64 && h <= 1024;
  if (!ok) return NextResponse.json({ error: "bad params" }, { status: 400 });

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (limited(ip)) return NextResponse.json({ error: "rate limited" }, { status: 429 });

  const url =
    `https://maps.geoapify.com/v1/staticmap?style=dark-matter&scaleFactor=2&format=jpeg` +
    `&width=${w}&height=${h}&center=lonlat:${lng.toFixed(6)},${lat.toFixed(6)}&zoom=${zoom.toFixed(2)}&apiKey=${key}`;
  const r = await fetch(url, { cache: "no-store" });
  if (!r.ok) return new NextResponse(null, { status: 502 });
  return new NextResponse(await r.arrayBuffer(), {
    headers: { "content-type": r.headers.get("content-type") ?? "image/jpeg", "cache-control": "public, max-age=86400" },
  });
}
