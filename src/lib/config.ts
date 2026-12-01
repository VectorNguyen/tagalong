export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
export const hasSupabase = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
/** Show "Continue with Google" only once the Google provider is set up in Supabase. */
export const googleAuthEnabled = hasSupabase && process.env.NEXT_PUBLIC_ENABLE_GOOGLE === "1";

export const MAP_STYLE_URL =
  process.env.NEXT_PUBLIC_MAP_STYLE_URL ||
  "https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json";

/** Built-in demo session with simulated members (works without any backend). */
export const DEMO_CODE = "482915";

export const MAX_MEMBERS = 20;
export const MAX_SESSION_HOURS = 12;
export const MAX_STOPS = 10;

export const MEMBER_COLORS = [
  "#E3C462",
  "#F0A35E",
  "#6FA8E8",
  "#E8866B",
  "#5CC9A7",
  "#E07FB0",
  "#8791E8",
  "#66BEDE",
  "#9FB0E6",
  "#A98BE0",
  "#C9D46A",
  "#E39C9C",
];

export const QUICK_REPLIES = ["Đợi tui 5 phút", "Tui ở cổng chính", "Đi tiếp đi", "Tui ổn"];

/** Default map centre: Nguyễn Huệ walking street, HCMC. */
export const DEFAULT_CENTER = { lat: 10.7739, lng: 106.7039 };
