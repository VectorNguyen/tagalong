import { NextResponse } from "next/server";

/**
 * FR-AI-01..04: turn one sentence into 3–5 stops.
 * Provider, first match wins (keys stay on the server):
 *  1. AI_API_KEY + AI_BASE_URL + AI_MODEL: any OpenAI-compatible API (DeepSeek, Kimi/Moonshot, OpenRouter…)
 *  2. ANTHROPIC_API_KEY: Anthropic Messages API
 *  3. otherwise a sample route so the feature still demos.
 */

type OutStop = { id: string; name: string; lat: number; lng: number; plannedAt: string | null; note: string | null };

const SAMPLE: OutStop[] = [
  { id: "ai-1", name: "Bưu điện Thành phố", lat: 10.7799, lng: 106.6999, plannedAt: "19:00", note: "Chụp ảnh kiến trúc · miễn phí" },
  { id: "ai-2", name: "Đường sách Nguyễn Văn Bình", lat: 10.7807, lng: 106.6993, plannedAt: "19:40", note: "Cà phê sách · ~45k" },
  { id: "ai-3", name: "Phố đi bộ Nguyễn Huệ", lat: 10.7739, lng: 106.70395, plannedAt: "20:30", note: "Ăn vặt · ~80k" },
  { id: "ai-4", name: "Chợ Bến Thành", lat: 10.7725, lng: 106.69805, plannedAt: "21:30", note: "Ăn khuya · ~70k" },
];

// Best-effort per-instance limiter (10 requests per IP per day).
const hits = new Map<string, { day: string; n: number }>();
function limited(ip: string): boolean {
  const day = new Date().toISOString().slice(0, 10);
  const h = hits.get(ip);
  if (!h || h.day !== day) {
    hits.set(ip, { day, n: 1 });
    return false;
  }
  h.n += 1;
  return h.n > 10;
}

async function geocode(name: string, area: string): Promise<{ lat: number; lng: number } | null> {
  try {
    const q = encodeURIComponent(`${name}, ${area}`);
    const r = await fetch(`https://photon.komoot.io/api/?q=${q}&lat=10.7769&lon=106.7009&limit=1`, { cache: "no-store" });
    const j = (await r.json()) as { features?: { geometry: { coordinates: [number, number] } }[] };
    const c = j.features?.[0]?.geometry.coordinates;
    return c ? { lat: c[1], lng: c[0] } : null;
  } catch {
    return null;
  }
}

export async function POST(req: Request) {
  const { prompt } = (await req.json().catch(() => ({}))) as { prompt?: string };
  if (!prompt || prompt.trim().length < 8) return NextResponse.json({ error: "Mô tả ngắn quá" }, { status: 400 });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (limited(ip)) return NextResponse.json({ error: "Hôm nay bạn đã dùng hết 10 lượt gợi ý" }, { status: 429 });

  const system =
    "Bạn là trợ lý lên lộ trình đi chơi. Trả về DUY NHẤT JSON hợp lệ dạng " +
    '{"area":"thành phố/quận","summary":"1 câu ước tính chi phí và thời gian","stops":[{"name":"tên địa điểm có thật","time":"HH:mm","note":"hoạt động · chi phí ước tính"}]}. ' +
    "3 đến 5 điểm dừng, thứ tự hợp lý để đi bộ hoặc đi xe ngắn, giờ tăng dần. Viết bằng ngôn ngữ của người dùng. Không thêm chữ nào ngoài JSON.";
  const user = prompt.slice(0, 400);

  let ask: (() => Promise<string>) | null = null;
  if (process.env.AI_API_KEY && process.env.AI_BASE_URL && process.env.AI_MODEL) {
    ask = () => openAICompatible(system, user);
  } else if (process.env.ANTHROPIC_API_KEY) {
    ask = () => anthropic(system, user);
  }
  if (!ask) {
    return NextResponse.json({ source: "sample", summary: "Ước tính ~195k/người · khoảng 3 giờ.", stops: SAMPLE });
  }

  try {
    const text = await ask();
    const parsed = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)) as {
      area?: string;
      summary?: string;
      stops?: { name: string; time?: string; note?: string }[];
    };
    const area = parsed.area || "Thành phố Hồ Chí Minh";
    const stops: OutStop[] = [];
    for (const [i, s] of (parsed.stops ?? []).slice(0, 5).entries()) {
      const pos = await geocode(s.name, area);
      if (!pos) continue; // drop places we cannot locate
      stops.push({ id: `ai-${i}-${Date.now()}`, name: s.name, ...pos, plannedAt: s.time ?? null, note: s.note ?? null });
    }
    if (stops.length < 2) throw new Error("Không tìm được vị trí các điểm");
    return NextResponse.json({ source: "ai", summary: parsed.summary ?? "", stops });
  } catch {
    return NextResponse.json({ source: "sample", summary: "AI đang bận, đây là lộ trình mẫu.", stops: SAMPLE });
  }
}

async function openAICompatible(system: string, user: string): Promise<string> {
  const base = process.env.AI_BASE_URL!.replace(/\/+$/, "");
  const r = await fetch(`${base}/chat/completions`, {
    method: "POST",
    headers: { authorization: `Bearer ${process.env.AI_API_KEY}`, "content-type": "application/json" },
    body: JSON.stringify({
      model: process.env.AI_MODEL,
      max_tokens: 800,
      temperature: 0.4,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
  });
  if (!r.ok) throw new Error(`AI ${r.status}`);
  const j = (await r.json()) as { choices?: { message?: { content?: string } }[] };
  return j.choices?.[0]?.message?.content ?? "";
}

async function anthropic(system: string, user: string): Promise<string> {
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": process.env.ANTHROPIC_API_KEY!, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({
      model: process.env.ANTHROPIC_MODEL || "claude-haiku-5-5",
      max_tokens: 800,
      system,
      messages: [{ role: "user", content: user }],
    }),
  });
  if (!r.ok) throw new Error(`AI ${r.status}`);
  const j = (await r.json()) as { content: { type: string; text?: string }[] };
  return j.content.find((c) => c.type === "text")?.text ?? "";
}
