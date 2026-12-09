<div align="center">

# 📍 Tagalong

### Go out together. Nobody gets lost.

**A group outing web app for crowded places: everyone sees each other on one live map, the group gets an alert the moment someone drifts away, and getting back together is one tap away.**

[![Live Demo](https://img.shields.io/badge/Live_Demo-tagalong--one.vercel.app-000000?style=for-the-badge&logo=vercel&logoColor=white)](https://tagalong-one.vercel.app)
[![Next.js](https://img.shields.io/badge/Next.js-15-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)](https://nextjs.org)
[![Supabase](https://img.shields.io/badge/Supabase-Realtime-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)](https://supabase.com)
[![MapLibre GL](https://img.shields.io/badge/MapLibre_GL-Map-396CB2?style=for-the-badge&logo=maplibre&logoColor=white)](https://maplibre.org)

[**Try the demo**](https://tagalong-one.vercel.app) · [Features](#-what-it-does) · [How it was built](#-how-it-was-built) · [How it works](#-how-it-works) · [Testing](#-testing) · [Run it locally](#-getting-started)

[SRS](docs/SRS.md) · [Figma design](https://www.figma.com/design/7Ap7I93q1pt6Vz74TBngbL)

</div>

---

## 💡 The problem

Walking streets, night markets and festivals are fun until one friend stops at a food stall and disappears into the crowd. Then the outing turns into:

- "Where are you?" messages that get buried in the group chat,
- a pin someone shared 10 minutes ago that is already wrong,
- calls nobody hears because the street is too loud.

**Tagalong keeps the group together.** Everyone joins one temporary group, sees each other live on the map, and knows right away when someone falls behind, plus a quick way to reach them and walk back.

---

## 🎮 Try it in 10 seconds

Open [**tagalong-one.vercel.app**](https://tagalong-one.vercel.app) and tap **"Xem demo"**. No sign-up or GPS permission needed.

The demo group simulates **9 friends** walking a 4-stop route around **Nguyễn Huệ Walking Street, Saigon**, including:

- 🚶 a friend who **drifts away** from the group and triggers an alert,
- 📶 a friend who **loses signal**, shown differently from friends who are live,
- 🔋 a friend whose **battery is low**.

---

## ✨ What it does

### 1. Join the group in seconds
- The organiser creates an outing and shares a **6-digit code, QR code or invite link**.
- Friends join with just a display name (or Google sign-in). No app to install. It runs in the browser and can be added to the home screen.
- **Your own profile:** tap your avatar any time to change your display name or pick a photo from your phone (camera or gallery). The photo is cropped and shrunk on the phone before upload, and the whole group sees the change right away.
- Available in **Vietnamese and English**: it follows the phone's language, and the VI / EN switch changes it any time.

### 2. See everyone on one live map
- Every member appears on the map with their name and color, updating as they walk.
- Status is clear at a glance: **live**, **lost signal**, **left the app**, or **paused sharing**, plus **battery level**.

### 3. Know immediately when someone gets separated
- The app keeps track of where the group is and alerts everyone when a member is **too far away** (50 m, 100 m or 200 m, chosen by the group).
- Alerts only fire after someone has been away for **30 seconds**, so normal GPS jumps on busy streets don't cause false alarms.
- The person who drifted away also sees **"Bạn đang xa nhóm"** (you are away from the group).
- **Web Push:** alerts, call-backs and roll calls reach members' phones even when Tagalong is closed (once they allow notifications; on iPhone, after adding the app to the home screen).

### 4. Reach each other and get back together
- **Xem vị trí:** jump straight to the separated friend on the map.
- **Gọi về:** send a nudge that **vibrates their phone** and shows "… đang gọi bạn quay về".
- **Chỉ đường:** open walking directions to a friend or to the next meeting point in Google Maps.
- **Group chat** with one-tap quick replies like *"Đợi tui 5 phút"*, *"Tui ở cổng chính"*, *"Tui ổn"*.
- **Điểm danh (roll call):** the organiser checks that everyone is still with the group; each member taps **"Có mặt"**.

### 5. A shared route with meeting points
- Plan the outing as a list of stops, with times and notes, by searching places directly.
- The **current stop is the meeting point** if anyone gets lost.
- When most of the group has arrived at a stop, the route **moves on to the next stop automatically**.

### 6. Let AI plan the route
- Describe the outing in one sentence, e.g. *"ăn vặt và chụp ảnh ở Quận 4 tối nay"*, or **tap the mic and say it** (Vietnamese or English).
- One-tap options for **budget** (Rẻ / Vừa phải / Thoải mái) and **number of stops** (2–6).
- The AI proposes real places with times and estimated costs; every stop is then **located on the map** (Geoapify + OpenStreetMap) so pins land on the actual place. You can reorder, edit or remove stops before using the route.
- If the AI service is busy, the app retries and switches to a backup model automatically, and says plainly when it had to fall back to a sample route.

### 7. Keep working on a real night out
- **Pocket mode:** a black screen that keeps the app awake so your location keeps updating while the phone is in your pocket. Double-tap to come back.
- **Weak signal:** locations are saved on the phone and sent once the connection returns, so the group's path has no gaps.

### 8. Recap after the outing
- Replay everyone's path, see outing stats, and download a **summary image** or **GPX file** to share.
- Raw locations and chat messages are deleted **24 hours after the outing ends**.

---

## 🛠️ How it was built

Built spec-first with AI: I made the product decisions and reviewed every change; AI wrote the code one scoped task at a time, with tests as evidence.

| Step | What happened | Output |
|---|---|---|
| **1. Discover** | Looked at what Find My, Google Maps, Zalo and Bump already do, and narrowed Tagalong to one outing: join fast with a QR code, share for a few hours only, never lose the group. | Scope and non-goals in the SRS |
| **2. Spec** | Wrote the software requirements: roles, the session lifecycle, separation alerts, routes with stops, offline backfill, 24-hour deletion, and the known limits of the web. Decided v1 is a web app, not a native app. | [`docs/SRS.md`](docs/SRS.md) |
| **3. Design** | Designed a clean, iOS-style interface in Figma before coding. | [Figma](https://www.figma.com/design/7Ap7I93q1pt6Vz74TBngbL) |
| **4. Plan** | Split the work into issues on a GitHub Project board. | [Project board](https://github.com/users/VectorNguyen/projects/6) |
| **5. Build** | One issue per branch and pull request; every PR runs lint, type checks, unit tests, a build and the end-to-end tests. | Pull requests |
| **6. Use and improve** | Used it on real outings, then added what was missing: English, Web Push, profile photos, voice input and budget options for AI routes. | Later pull requests |

> I later turned this way of working into a reusable template for building apps with AI: [spec-first-template](https://github.com/VectorNguyen/spec-first-template).

---

## 🧠 How it works

| Piece | What it does |
|---|---|
| `src/lib/separation.ts` | Finds the group's center (median of live members, so one straggler can't move it) and decides when to alert: 30 s away, 5 min cooldown, re-alert if they go 100 m further |
| `src/lib/presence.ts` | Marks a member as lost signal after 60 s without an update |
| `src/lib/adaptive.ts` | Sends location every 4 s while walking, every 30 s while standing still, immediately after a big jump, to save battery |
| `src/lib/stops.ts` | 50 m arrival zone per stop; moves to the next stop when ≥ 80% of live members have arrived |
| `src/lib/offlineQueue.ts` | Stores locations in IndexedDB when offline and sends them in order when back online |
| `src/hooks/useLiveSession.ts` | Connects everything: GPS, realtime messages, alerts, chat, roll call |
| `src/app/api/push` + `public/sw.js` | Sends alerts to members' phones with Web Push and shows them even when the app is closed |
| `src/app/api/suggest-route` | AI route planning: builds the prompt from the description, budget and stop count; tries the main model, retries busy ones, then falls back to other models; locates each stop |
| `src/lib/placeMatch.ts` | Picks the right map result for each AI stop: the closest confident match to the model's own estimate, so a famous name never jumps to another city |
| `src/i18n` | Vietnamese / English: `tr("…")` with the Vietnamese text as the key; a unit test fails if any string has no English version |
| `src/lib/avatar.ts` | Center-crops and resizes profile photos on the phone (WebP, ~256 px) before upload |

Members' phones talk to each other through **Supabase Realtime**. Groups, stops and members live in **Supabase Postgres**. The map uses **MapLibre GL** with dark map tiles.

```mermaid
flowchart LR
  A["Phone A (browser)"] <-->|"live location, alerts, chat, nudges"| RT["Supabase Realtime"]
  B["Phone B (browser)"] <--> RT
  C["Phone C (browser)"] <--> RT
  A --> DB[("Supabase Postgres + Storage<br/>groups · stops · members · avatars")]
  A --> API["Next.js API on Vercel<br/>AI route ideas · Web Push · recap map image"]
  API --> AI["AI model<br/>(Gemini, OpenAI-compatible or Claude)"]
  API -.->|"Web Push"| B
```

---

## 🧰 Tech stack

| Area | Tools |
|---|---|
| App | Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS 4, Zustand |
| Map & places | MapLibre GL, CARTO dark tiles, Geoapify, Photon / OpenStreetMap |
| Realtime & data | Supabase (Realtime, Postgres, anonymous & Google sign-in) |
| Browser features | Geolocation, Screen Wake Lock, Vibration, Notifications, Web Push, Speech Recognition, Battery, IndexedDB, Service Worker (PWA) |
| AI route ideas | Google Gemini (via its OpenAI-compatible API), any other OpenAI-compatible API, or Anthropic Claude (optional) |
| Languages | Vietnamese and English, with a small built-in translation layer |
| Quality | Vitest unit tests, Playwright end-to-end tests, ESLint, TypeScript checks, GitHub Actions CI, Vercel |

---

## ✅ Testing

| Kind | What it covers |
|---|---|
| **Unit tests** (Vitest, 27) | Distances, separation alerts, presence, adaptive GPS rate, stop arrival, matching AI stops to real places, recap export and map fit, push message wording and input checks, and that every UI string has an English translation |
| **End-to-end tests** (Playwright, 7) | Run in a real browser against the demo group: everyone shows on the map; the group is alerted when a friend drifts away (with *Xem vị trí*, *Gọi về*, *Chỉ đường*); quick replies reach the chat; roll call; switching to English; changing name and photo; AI route options |
| **CI** (GitHub Actions) | Every pull request runs lint, type checks, unit tests, a production build, and the end-to-end tests in the official Playwright container |

> Built spec-first with AI: decisions and acceptance criteria first, then code, then tests as evidence. The process is packaged as a reusable template: [spec-first-template](https://github.com/VectorNguyen/spec-first-template).

---

## 🚀 Getting started

```bash
git clone https://github.com/VectorNguyen/tagalong.git
cd tagalong
npm install
npm run dev        # http://localhost:3000
```

Without a `.env` file the app runs in **demo mode**. Open two browser tabs in the same group to see them sync.

```bash
npm test                                   # unit tests
npm run test:e2e                           # browser tests on the demo group (Playwright)
npm run lint && npm run typecheck && npm run build
```

### Environment variables (see [`.env.example`](.env.example))

| Variable | Needed for |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Real groups across different phones |
| `NEXT_PUBLIC_ENABLE_GOOGLE` | Google sign-in (set to `1`) |
| `AI_API_KEY`, `AI_BASE_URL`, `AI_MODEL` | AI route suggestions through any OpenAI-compatible API (optional). For Gemini: `AI_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai`, `AI_MODEL=gemini-3.5-flash-lite` |
| `AI_FALLBACK_MODELS` | Models to try when the main one is busy, comma-separated (optional; Gemini defaults to `gemini-3.5-flash-lite`, then `gemini-flash-latest`) |
| `AI_DAILY_LIMIT` | Cap AI suggestions per visitor IP per day (optional; no limit when unset) |
| `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL` | Use Claude for AI suggestions instead (optional) |
| `GEOAPIFY_API_KEY` | Better Vietnamese place search and the recap map image (optional) |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | Web Push alerts when the app is closed (optional; `npx web-push generate-vapid-keys`). On Vercel, the public key must be a **Config** variable (names starting with `NEXT_PUBLIC_` cannot be Secret) and the private key a **Secret** |
| `VAPID_SUBJECT` | Contact sent to push services (optional; defaults to this repo's URL) |
| `NEXT_PUBLIC_MAP_STYLE_URL` | A custom map style (optional) |

<details>
<summary><b>Deploy with Vercel + Supabase</b></summary>

1. Import `VectorNguyen/tagalong` on [Vercel](https://vercel.com/new). Demo mode works right away.
2. Create a [Supabase](https://supabase.com) project and run every file in `supabase/migrations/` in order (`0001` → `0004`) in the SQL Editor: tables and access rules, Web Push subscriptions, and the `avatars` photo bucket.
3. In Supabase → Authentication, enable **Anonymous Sign-Ins**, set the Site URL to your Vercel domain and add `https://<your-app>.vercel.app/**` to Redirect URLs.
4. Add the two Supabase variables in Vercel → Environment Variables and redeploy.
5. Optional: enable Google sign-in, AI route suggestions and Geoapify. Add the AI variables to **Preview** as well if you want AI suggestions on pull-request previews; otherwise previews show a sample route.
6. Optional, for Web Push: run `npx web-push generate-vapid-keys`, add the two VAPID variables in Vercel and redeploy.

</details>

---

## 🧭 Known limits & next steps

- **Locked screen:** mobile browsers pause GPS when the screen locks. Pocket mode keeps the screen awake as a workaround; a native app wrapper (Capacitor) is planned to track in the background.
- **Push on iPhone** only works after adding Tagalong to the home screen and opening it from there (an iOS rule for web apps).
- **Voice input** uses the browser's speech recognition: Chrome, Edge and Safari support it; Firefox does not, so the mic button is hidden there.
- **Free AI tiers get busy:** at peak times the AI may take 10–20 s or fall back to a sample route; the app says so and you can tap *Gợi ý lại*.
- **Next:** custom map avatars (characters or stickers instead of dots) and a round of UI polish.

---

## 👤 Author

**Thắng Nguyễn** · [@VectorNguyen](https://github.com/VectorNguyen). Designed, specified and built solo.

<div align="center">
<sub>Map tiles © <a href="https://carto.com/">CARTO</a> · Map data © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors.</sub>
</div>
