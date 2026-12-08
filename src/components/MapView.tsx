"use client";
import { useEffect, useRef, useState } from "react";
import type { Map as MLMap, Marker, GeoJSONSource } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { DEFAULT_CENTER, MAP_STYLE_URL } from "@/lib/config";
import { minutesAgo, presenceOf } from "@/lib/presence";
import { stopStatus } from "@/lib/stops";
import type { LocationPoint, Member, Stop } from "@/lib/types";
import { tr } from "@/i18n";

type Props = {
  members: Member[];
  myId?: string | null;
  stops: Stop[];
  currentStop: number;
  tracks?: Record<string, LocationPoint[]>;
  selectedId?: string | null;
  separated?: string[];
  onSelect?: (id: string | null) => void;
  now: number;
  padding?: { top: number; bottom: number; left: number; right: number };
  showZone?: boolean;
  trailWindowMs?: number;
  className?: string;
  focus?: { lat: number; lng: number; key: number } | null;
};

const FALLBACK_STYLE = {
  version: 8 as const,
  sources: {},
  layers: [{ id: "bg", type: "background" as const, paint: { "background-color": "#0e0e10" } }],
};

/** Names come from other users: never put them into HTML unescaped. */
function esc(v: string): string {
  return v.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}
function safeUrl(u: string): string | null {
  try {
    const url = new URL(u);
    return url.protocol === "https:" ? esc(url.href) : null;
  } catch {
    return null;
  }
}

function circle(lat: number, lng: number, radiusM: number) {
  const pts: [number, number][] = [];
  for (let i = 0; i <= 48; i++) {
    const a = (i / 48) * 2 * Math.PI;
    const dLat = (radiusM * Math.cos(a)) / 111_320;
    const dLng = (radiusM * Math.sin(a)) / (111_320 * Math.cos((lat * Math.PI) / 180));
    pts.push([lng + dLng, lat + dLat]);
  }
  return { type: "Feature" as const, properties: {}, geometry: { type: "Polygon" as const, coordinates: [pts] } };
}

export default function MapView({
  members,
  myId,
  stops,
  currentStop,
  tracks = {},
  selectedId,
  separated = [],
  onSelect,
  now,
  padding = { top: 120, bottom: 360, left: 40, right: 40 },
  showZone,
  trailWindowMs = 15 * 60_000,
  className,
  focus,
}: Props) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MLMap | null>(null);
  const ml = useRef<typeof import("maplibre-gl") | null>(null);
  const memberMarkers = useRef(new Map<string, { m: Marker; el: HTMLDivElement }>());
  const stopMarkers = useRef(new Map<string, { m: Marker; el: HTMLDivElement }>());
  const fitted = useRef(false);
  const [ready, setReady] = useState(false); // map exists: markers can be placed
  const [layersReady, setLayersReady] = useState(false); // style loaded: sources/layers exist
  const [layersTick, setLayersTick] = useState(0); // bumps when layers are (re)created after a style swap

  // init
  useEffect(() => {
    let disposed = false;
    const mm = memberMarkers.current;
    const sm = stopMarkers.current;
    import("maplibre-gl").then((lib) => {
      if (disposed || !box.current) return;
      ml.current = lib;
      lib.setWorkerUrl("/maplibre-gl-worker.mjs");
      const m = new lib.Map({
        container: box.current,
        style: MAP_STYLE_URL,
        center: [DEFAULT_CENTER.lng, DEFAULT_CENTER.lat],
        zoom: 15.5,
        attributionControl: { compact: true },
        pitchWithRotate: false,
        dragRotate: false,
      });
      // If the basemap cannot be fetched (offline, blocked), fall back to a plain dark background
      // so markers, route and trails still work.
      let fellBack = false;
      const fallBack = () => {
        if (fellBack || m.isStyleLoaded()) return;
        fellBack = true;
        m.setStyle(FALLBACK_STYLE);
      };
      m.on("error", () => fallBack());
      const fbTimer = setTimeout(fallBack, 6000);
      m.once("load", () => clearTimeout(fbTimer));
      m.on("click", (ev) => {
        if ((ev.originalEvent.target as HTMLElement).closest("[data-marker]")) return;
        onSelect?.(null);
      });
      const addLayers = () => {
        if (m.getSource("route")) return;
        m.addSource("zone", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
        m.addLayer({ id: "zone-fill", type: "fill", source: "zone", paint: { "fill-color": "#d2ef58", "fill-opacity": 0.1 } });
        m.addLayer({ id: "zone-line", type: "line", source: "zone", paint: { "line-color": "#d2ef58", "line-opacity": 0.4, "line-width": 1 } });
        m.addSource("trails", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
        m.addLayer({
          id: "trails",
          type: "line",
          source: "trails",
          layout: { "line-cap": "round", "line-join": "round" },
          paint: {
            "line-color": ["get", "color"],
            "line-width": ["case", ["get", "selected"], 3, 2],
            "line-opacity": ["case", ["get", "selected"], 1, 0.3],
          },
        });
        m.addSource("route", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
        m.addLayer({
          id: "route",
          type: "line",
          source: "route",
          layout: { "line-cap": "round", "line-join": "round" },
          paint: { "line-color": "#e5e1e4", "line-opacity": 0.55, "line-width": 2, "line-dasharray": [2, 3] },
        });
        setLayersReady(true);
        setLayersTick((n) => n + 1);
      };
      m.on("load", addLayers);
      m.on("styledata", () => m.isStyleLoaded() && addLayers());
      map.current = m;
      setReady(true);
    });
    return () => {
      disposed = true;
      map.current?.remove();
      map.current = null;
      mm.clear();
      sm.clear();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // route + stops
  useEffect(() => {
    const m = map.current;
    const lib = ml.current;
    if (!ready || !m || !lib) return;
    if (layersReady) (m.getSource("route") as GeoJSONSource | undefined)?.setData({
      type: "FeatureCollection",
      features:
        stops.length > 1
          ? [{ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: stops.map((s) => [s.lng, s.lat]) } }]
          : [],
    });
    const cur = stops[currentStop];
    if (layersReady) (m.getSource("zone") as GeoJSONSource | undefined)?.setData({
      type: "FeatureCollection",
      features: showZone && cur ? [circle(cur.lat, cur.lng, 60)] : [],
    });
    const seen = new Set<string>();
    stops.forEach((s, i) => {
      seen.add(s.id);
      const st = stopStatus(i, currentStop);
      let entry = stopMarkers.current.get(s.id);
      if (!entry) {
        const el = document.createElement("div");
        el.dataset.marker = "stop";
        entry = { el, m: new lib.Marker({ element: el }).setLngLat([s.lng, s.lat]).addTo(m) };
        stopMarkers.current.set(s.id, entry);
      }
      entry.m.setLngLat([s.lng, s.lat]);
      const bg = st === "current" ? "#e5e1e4" : "#2a2a2c";
      const fg = st === "current" ? "#181e00" : st === "done" ? "rgba(229,225,228,.38)" : "#e5e1e4";
      const ring = st === "current" ? "#d2ef58" : "#0e0e10";
      entry.el.innerHTML = `<div title="${esc(s.name)}" style="display:flex;flex-direction:column;align-items:center;gap:4px">
        <div style="width:26px;height:26px;border-radius:13px;background:${bg};color:${fg};display:flex;align-items:center;justify-content:center;font:600 13px Inter,system-ui;box-shadow:0 0 0 2px ${ring},0 2px 6px rgba(0,0,0,.4)">${i + 1}</div>
        ${st === "current" ? `<div style="padding:2px 8px;border-radius:8px;background:rgba(19,19,21,.9);color:#e5e1e4;font:600 11px Inter,system-ui;white-space:nowrap">${esc(s.name)}</div>` : ""}
      </div>`;
    });
    for (const [id, e] of stopMarkers.current) {
      if (seen.has(id)) continue;
      e.m.remove();
      stopMarkers.current.delete(id);
    }
  }, [ready, layersReady, layersTick, stops, currentStop, showZone]);

  // members + trails
  useEffect(() => {
    const m = map.current;
    const lib = ml.current;
    if (!ready || !m || !lib) return;
    const seen = new Set<string>();
    for (const mem of members) {
      if (!mem.loc) continue;
      const pres = presenceOf(mem, now);
      if (pres === "hidden") continue;
      seen.add(mem.id);
      let entry = memberMarkers.current.get(mem.id);
      if (!entry) {
        const el = document.createElement("div");
        el.dataset.marker = "member";
        el.style.cursor = "pointer";
        el.addEventListener("click", (ev) => {
          ev.stopPropagation();
          onSelect?.(mem.id);
        });
        entry = { el, m: new lib.Marker({ element: el, anchor: "center" }).setLngLat([mem.loc.lng, mem.loc.lat]).addTo(m) };
        memberMarkers.current.set(mem.id, entry);
      }
      entry.m.setLngLat([mem.loc.lng, mem.loc.lat]);
      const isMe = mem.id === myId;
      const size = isMe ? 40 : 32;
      const dim = pres === "stale" || pres === "left_app";
      const sep = separated.includes(mem.id);
      const sel = selectedId === mem.id;
      const ring = isMe ? "#d2ef58" : sep ? "#ff6b5e" : sel ? "#e5e1e4" : "#0e0e10";
      const label =
        pres === "stale"
          ? tr("Mất sóng · {ago}", { ago: minutesAgo(mem.loc.t, now) })
          : pres === "left_app"
            ? tr("Đã thoát app · {ago}", { ago: minutesAgo(mem.lastSeenAt, now) })
            : "";
      const letter = esc((mem.name.trim()[0] ?? "?").toUpperCase());
      const img = mem.avatarUrl ? safeUrl(mem.avatarUrl) : null;
      const color = /^#[0-9a-f]{6}$/i.test(mem.color) ? mem.color : "#9FB0E6";
      entry.el.innerHTML = `<div style="position:relative;display:flex;flex-direction:column;align-items:center">
        ${sep ? `<div class="pulse-ring" style="position:absolute;top:${(size - 56) / 2}px;width:56px;height:56px;border-radius:28px;border:2px solid rgba(255,107,94,.6)"></div>` : ""}
        <div style="width:${size}px;height:${size}px;border-radius:${size / 2}px;background:${color};opacity:${dim ? 0.45 : 1};display:flex;align-items:center;justify-content:center;color:#181e00;font:700 ${Math.round(size * 0.42)}px Inter,system-ui;box-shadow:0 0 0 2px ${ring},0 2px 8px rgba(0,0,0,.5);overflow:hidden">${
          img ? `<img src="${img}" referrerpolicy="no-referrer" style="width:100%;height:100%;object-fit:cover"/>` : letter
        }</div>
        ${label ? `<div style="position:absolute;top:${size + 4}px;padding:2px 6px;border-radius:6px;background:rgba(0,0,0,.72);color:${pres === "stale" ? "#ffc857" : "rgba(229,225,228,.7)"};font:600 11px Inter,system-ui;white-space:nowrap">${label}</div>` : ""}
      </div>`;
      entry.el.style.zIndex = isMe ? "5" : sel ? "4" : "2";
    }
    for (const [id, e] of memberMarkers.current) {
      if (seen.has(id)) continue;
      e.m.remove();
      memberMarkers.current.delete(id);
    }

    const cutoff = now - trailWindowMs;
    const colorOf = new Map(members.map((x) => [x.id, /^#[0-9a-f]{6}$/i.test(x.color) ? x.color : "#9FB0E6"]));
    if (layersReady) (m.getSource("trails") as GeoJSONSource | undefined)?.setData({
      type: "FeatureCollection",
      features: Object.entries(tracks)
        .filter(([id]) => colorOf.has(id))
        .map(([id, pts]) => ({
          type: "Feature" as const,
          properties: { color: colorOf.get(id), selected: id === (selectedId ?? myId) },
          geometry: { type: "LineString" as const, coordinates: pts.filter((p) => p.t >= cutoff).map((p) => [p.lng, p.lat]) },
        }))
        .filter((f) => f.geometry.coordinates.length > 1),
    });

    if (!fitted.current) {
      const pts = [...members.filter((x) => x.loc).map((x) => [x.loc!.lng, x.loc!.lat] as [number, number]), ...stops.map((s) => [s.lng, s.lat] as [number, number])];
      if (pts.length >= 2) {
        const b = new lib.LngLatBounds(pts[0], pts[0]);
        pts.forEach((p) => b.extend(p));
        m.fitBounds(b, { padding, maxZoom: 17, duration: 0 });
        fitted.current = true;
      }
    }
  }, [ready, layersReady, layersTick, members, tracks, selectedId, separated, now, myId, stops, padding, trailWindowMs, onSelect]);

  useEffect(() => {
    if (focus && map.current) map.current.easeTo({ center: [focus.lng, focus.lat], zoom: Math.max(map.current.getZoom(), 16.5), padding });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus?.key]);

  // maplibre's CSS forces `position: relative` on the container, so size it through a wrapper.
  return (
    <div className={className ?? "absolute inset-0"}>
      <div ref={box} className="h-full w-full" />
    </div>
  );
}
