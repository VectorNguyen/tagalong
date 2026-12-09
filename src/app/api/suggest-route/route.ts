import { NextResponse } from "next/server";
import { pickPlace, validLatLng, type Candidate } from "@/lib/placeMatch";
import type { LatLng } from "@/lib/types";

/**
 * FR-AI-01..04: turn one sentence into 3–5 stops.
 * Provider, first match wins (keys stay on the server):
 *  1. AI_API_KEY + AI_BASE_URL + AI_MODEL: any OpenAI-compatible API (DeepSeek, Kimi/Moonshot, OpenRouter…)
 *  2. ANTHROPIC_API_KEY: Anthropic Messages API
 *  3. otherwise a sample route so the feature still demos.
 */

type OutStop = {
  id: string;
  name: string;
  lat: number;
  lng: number;
  plannedAt: string | null;
  note: string | null;
};

const SAMPLE: OutStop[] = [
  {
    id: "ai-1",
    name: "Bưu điện Thành phố",
    lat: 10.7799,
    lng: 106.6999,
    plannedAt: "19:00",
    note: "Chụp ảnh kiến trúc · miễn phí",
  },
  {
    id: "ai-2",
    name: "Đường sách Nguyễn Văn Bình",
    lat: 10.7807,
    lng: 106.6993,
    plannedAt: "19:40",
    note: "Cà phê sách · ~45k",
  },
  {
    id: "ai-3",
    name: "Phố đi bộ Nguyễn Huệ",
    lat: 10.7739,
    lng: 106.70395,
    plannedAt: "20:30",
    note: "Ăn vặt · ~80k",
  },
  {
    id: "ai-4",
    name: "Chợ Bến Thành",
    lat: 10.7725,
    lng: 106.69805,
    plannedAt: "21:30",
    note: "Ăn khuya · ~70k",
  },
];

// Optional per-instance limiter: set AI_DAILY_LIMIT to cap requests per IP per day.
// Unset (the default) means no app-side limit; the AI provider's own quota still applies.
const DAILY_LIMIT =
  Number(process.env.AI_DAILY_LIMIT) > 0
    ? Number(process.env.AI_DAILY_LIMIT)
    : null;
const hits = new Map<string, { day: string; n: number }>();
function limited(ip: string): boolean {
  if (DAILY_LIMIT === null) return false;
  const day = new Date().toISOString().slice(0, 10);
  const h = hits.get(ip);
  if (!h || h.day !== day) {
    hits.set(ip, { day, n: 1 });
    return false;
  }
  h.n += 1;
  return h.n > DAILY_LIMIT;
}

type GeoHit = Candidate;

/** Geoapify (good with Vietnamese names, returns a confidence score) and Photon, asked in parallel. */
async function lookup(query: string, near: LatLng | null): Promise<GeoHit[]> {
  const hits: GeoHit[] = [];
  const key = process.env.GEOAPIFY_API_KEY;
  const geoapify = async () => {
    if (key) {
      try {
        const loc = near
          ? `&bias=proximity:${near.lng},${near.lat}&filter=circle:${near.lng},${near.lat},20000`
          : "";
        const r = await fetch(
          `https://api.geoapify.com/v1/geocode/search?text=${encodeURIComponent(query)}&limit=3&lang=vi${loc}&apiKey=${key}`,
          { cache: "no-store", signal: AbortSignal.timeout(5_000) },
        );
        const j = (await r.json()) as {
          features?: {
            properties: {
              lat: number;
              lon: number;
              name?: string;
              rank?: { confidence?: number };
            };
          }[];
        };
        for (const f of j.features ?? [])
          hits.push({
            lat: f.properties.lat,
            lng: f.properties.lon,
            name: f.properties.name ?? "",
            confidence: f.properties.rank?.confidence ?? 0,
            source: "geoapify",
          });
      } catch {
        /* fall through to Photon */
      }
    }
  };
  const photon = async () => {
    try {
      const loc = near ? `&lat=${near.lat}&lon=${near.lng}` : "";
      const r = await fetch(
        `https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&limit=3${loc}`,
        { cache: "no-store", signal: AbortSignal.timeout(5_000) },
      );
      const j = (await r.json()) as {
        features?: {
          geometry: { coordinates: [number, number] };
          properties: { name?: string };
        }[];
      };
      // Photon has no score; treat it as medium confidence so it only wins near the model's estimate
      for (const f of j.features ?? [])
        hits.push({
          lat: f.geometry.coordinates[1],
          lng: f.geometry.coordinates[0],
          name: f.properties.name ?? "",
          confidence: 0.6,
          source: "photon",
        });
    } catch {
      /* ignore */
    }
  };
  await Promise.all([geoapify(), photon()]);
  return hits;
}

const SAMPLE_NOTES_EN: Record<string, string> = {
  "ai-1": "Architecture photos · free",
  "ai-2": "Book café · ~45k",
  "ai-3": "Street food · ~80k",
  "ai-4": "Late-night food · ~70k",
};

export async function POST(req: Request) {
  const {
    prompt,
    lang,
    budget,
    stops: wantStops,
  } = (await req.json().catch(() => ({}))) as {
    prompt?: string;
    lang?: string;
    budget?: string;
    stops?: number;
  };
  const stopCount =
    Number.isInteger(wantStops) && wantStops! >= 2 && wantStops! <= 8
      ? wantStops!
      : null;
  const budgetRule =
    budget === "cheap"
      ? "Ngân sách tiết kiệm: ưu tiên chỗ miễn phí, quán vỉa hè, đồ ăn đường phố giá rẻ."
      : budget === "mid"
        ? "Ngân sách vừa phải: quán bình dân đến tầm trung."
        : budget === "splurge"
          ? "Ngân sách thoải mái: được chọn nhà hàng, quán cà phê, rooftop đẹp và đắt hơn."
          : "";
  const en = lang === "en";
  const sample = en
    ? SAMPLE.map((s) => ({ ...s, note: SAMPLE_NOTES_EN[s.id] ?? s.note }))
    : SAMPLE;
  if (!prompt || prompt.trim().length < 8)
    return NextResponse.json(
      { error: en ? "Description too short" : "Mô tả ngắn quá" },
      { status: 400 },
    );
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (limited(ip))
    return NextResponse.json(
      { error: "daily limit", limit: DAILY_LIMIT },
      { status: 429 },
    );

  const system =
    "Bạn là trợ lý lên lộ trình đi chơi. Trả về DUY NHẤT JSON hợp lệ dạng " +
    '{"area":"thành phố/quận","summary":"1 câu ước tính chi phí và thời gian","stops":[{"name":"tên hiển thị","place":"tên địa danh/quán có thật để tra bản đồ","lat":0,"lng":0,"time":"HH:mm","note":"hoạt động · chi phí ước tính"}]}. ' +
    "lat/lng là toạ độ thật của địa điểm, chính xác nhất có thể. Chỉ chọn địa điểm có thật, nổi tiếng hoặc dễ tìm. " +
    `${stopCount ? `Đúng ${stopCount} điểm dừng` : "3 đến 5 điểm dừng"}, thứ tự hợp lý để đi bộ hoặc đi xe ngắn, giờ tăng dần. ` +
    (budgetRule ? budgetRule + " " : "") +
    "Viết bằng ngôn ngữ của người dùng. Không thêm chữ nào ngoài JSON.";
  const user = prompt.slice(0, 600);

  let ask: (() => Promise<string>) | null = null;
  if (
    process.env.AI_API_KEY &&
    process.env.AI_BASE_URL &&
    process.env.AI_MODEL
  ) {
    ask = () => openAICompatible(system, user);
  } else if (process.env.ANTHROPIC_API_KEY) {
    ask = () => anthropic(system, user);
  }
  if (!ask) {
    return NextResponse.json({
      source: "sample",
      reason: "no_key",
      summary: en
        ? "About 195k VND per person · around 3 hours."
        : "Ước tính ~195k/người · khoảng 3 giờ.",
      stops: sample,
    });
  }

  try {
    const text = await ask();
    const parsed = JSON.parse(
      text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1),
    ) as {
      area?: string;
      summary?: string;
      stops?: {
        name: string;
        place?: string;
        lat?: number;
        lng?: number;
        time?: string;
        note?: string;
      }[];
    };
    const raw = (parsed.stops ?? []).slice(0, stopCount ?? 5);
    const estimates = raw.map((s) => validLatLng(s));
    const known = estimates.filter((e): e is LatLng => !!e);
    // centre of the model's estimates; used to keep lookups in the right city
    const centre = known.length
      ? {
          lat: known.reduce((a, p) => a + p.lat, 0) / known.length,
          lng: known.reduce((a, p) => a + p.lng, 0) / known.length,
        }
      : null;
    const placesStarted = Date.now();
    const found = await Promise.all(
      raw.map(async (s, i) => {
        const est = estimates[i];
        // short names match far better than full addresses; the search radius already pins the city
        const queries = [
          ...new Set(
            [(s.place || "").split(",")[0].trim(), s.name.trim()].filter(
              Boolean,
            ),
          ),
        ];
        let pos = null;
        for (const q of queries) {
          pos = pickPlace(await lookup(q, est ?? centre), est);
          if (pos && pos.via !== "model") break;
        }
        return pos;
      }),
    );
    console.info(
      `[suggest-route] places located in ${Date.now() - placesStarted} ms`,
    );
    const stops: OutStop[] = [];
    raw.forEach((s, i) => {
      const pos = found[i];
      if (!pos) return; // drop places we cannot locate
      stops.push({
        id: `ai-${i}-${Date.now()}`,
        name: s.name,
        lat: pos.lat,
        lng: pos.lng,
        plannedAt: s.time ?? null,
        note: s.note ?? null,
      });
    });
    if (stops.length < 2)
      throw new AiError(
        "no_places",
        `located ${stops.length}/${raw.length} stops`,
      );
    return NextResponse.json({
      source: "ai",
      summary: parsed.summary ?? "",
      stops,
    });
  } catch (e) {
    const err =
      e instanceof AiError
        ? e
        : new AiError("ai_error", e instanceof Error ? e.message : String(e));
    // Shows up in Vercel runtime logs; never includes the API key.
    console.error(`[suggest-route] ${err.reason}: ${err.message}`);
    return NextResponse.json({
      source: "sample",
      reason: err.reason,
      summary: "",
      stops: sample,
    });
  }
}

/** Why a suggestion fell back to the sample route; the client shows a matching message. */
type FallbackReason =
  "no_key" | "ai_quota" | "ai_busy" | "ai_error" | "no_places";
class AiError extends Error {
  constructor(
    readonly reason: FallbackReason,
    message: string,
  ) {
    super(message);
  }
}

/** Models to try in order: AI_MODEL, then AI_FALLBACK_MODELS (comma-separated), with a sensible default for Gemini. */
function modelChain(): string[] {
  const extra = (process.env.AI_FALLBACK_MODELS ?? "")
    .split(",")
    .map((m) => m.trim())
    .filter(Boolean);
  const gemini = process.env.AI_BASE_URL?.includes(
    "generativelanguage.googleapis.com",
  );
  const defaults =
    !extra.length && gemini
      ? ["gemini-3.5-flash-lite", "gemini-flash-latest"]
      : [];
  return [...new Set([process.env.AI_MODEL!, ...extra, ...defaults])];
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Busy (503) or rate-limited (429) models are common on free tiers and usually clear within seconds,
 * so each model gets a quick retry before moving on to the next one.
 */
async function openAICompatible(system: string, user: string): Promise<string> {
  const base = process.env.AI_BASE_URL!.replace(/\/+$/, "");
  let last: AiError | null = null;
  const started = Date.now();
  const chain = modelChain();
  for (const [index, model] of chain.entries()) {
    for (let attempt = 0; attempt < 2; attempt++) {
      if (Date.now() - started > 50_000) break; // stay well inside the function time limit
      if (attempt) await wait(1200);
      let r: Response;
      try {
        r = await fetch(`${base}/chat/completions`, {
          method: "POST",
          headers: {
            authorization: `Bearer ${process.env.AI_API_KEY}`,
            "content-type": "application/json",
          },
          // the first model gets a short leash so a busy one does not hold everyone up
          signal: AbortSignal.timeout(index === 0 ? 12_000 : 25_000),
          body: JSON.stringify({
            model,
            max_tokens: 1200,
            temperature: 0.4,
            response_format: { type: "json_object" }, // small models otherwise drop quotes now and then
            messages: [
              { role: "system", content: system },
              { role: "user", content: user },
            ],
          }),
        });
      } catch (e) {
        // A model that does not answer in time is treated as busy: skip straight to the next one.
        const detail = `${model} → ${e instanceof Error ? e.message : String(e)}`;
        console.warn(`[suggest-route] ${detail}`);
        last = new AiError("ai_busy", detail);
        break;
      }
      if (r.ok) {
        console.info(
          `[suggest-route] ${model} answered in ${Date.now() - started} ms`,
        );
        const j = (await r.json()) as {
          choices?: { message?: { content?: string } }[];
        };
        return j.choices?.[0]?.message?.content ?? "";
      }
      const detail = `${model} → HTTP ${r.status}: ${(await r.text()).slice(0, 300)}`;
      console.warn(`[suggest-route] ${detail}`);
      last = new AiError(
        r.status === 429
          ? "ai_quota"
          : r.status === 503
            ? "ai_busy"
            : "ai_error",
        detail,
      );
      if (r.status !== 429 && r.status !== 503 && r.status < 500) break; // e.g. unknown model: try the next one
    }
  }
  throw last ?? new AiError("ai_error", "no model answered");
}

async function anthropic(system: string, user: string): Promise<string> {
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": process.env.ANTHROPIC_API_KEY!,
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model: process.env.ANTHROPIC_MODEL || "claude-haiku-5-5",
      max_tokens: 1200,
      system,
      messages: [{ role: "user", content: user }],
    }),
  });
  if (!r.ok)
    throw new AiError(
      r.status === 429
        ? "ai_quota"
        : r.status === 529 || r.status === 503
          ? "ai_busy"
          : "ai_error",
      `Anthropic → HTTP ${r.status}: ${(await r.text()).slice(0, 300)}`,
    );
  const j = (await r.json()) as { content: { type: string; text?: string }[] };
  return j.content.find((c) => c.type === "text")?.text ?? "";
}
