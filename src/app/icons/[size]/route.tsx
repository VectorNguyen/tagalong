import { ImageResponse } from "next/og";

export const dynamic = "force-static";
export function generateStaticParams() {
  return [{ size: "192" }, { size: "512" }];
}

export async function GET(_req: Request, { params }: { params: Promise<{ size: string }> }) {
  const { size } = await params;
  const s = size === "512" ? 512 : 192;
  const k = s / 192;
  return new ImageResponse(
    (
      <div style={{ width: s, height: s, background: "#0e0e10", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <svg width={120 * k} height={120 * k} viewBox="0 0 24 24" fill="none">
          <circle cx="6" cy="18" r="2.4" stroke="#d2ef58" strokeWidth="1.8" />
          <circle cx="18" cy="6" r="2.4" stroke="#d2ef58" strokeWidth="1.8" />
          <path d="M8.4 18H15a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h6.6" stroke="#d2ef58" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      </div>
    ),
    { width: s, height: s },
  );
}
