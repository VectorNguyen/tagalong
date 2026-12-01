<div align="center">

# 📍 Tagalong

**Go out in crowded places. Nobody gets lost.**

A real-time group location-sharing web app for outings: create a temporary session, invite friends with a QR code, see each other live on the map, follow a multi-stop route and get alerted when someone drifts away from the group.

[**Live demo**](https://tagalong-one.vercel.app) · [Requirements (SRS)](docs/SRS.md) · [Figma design](https://www.figma.com/design/7Ap7I93q1pt6Vz74TBngbL) · [Stitch](https://stitch.google.com/projects/102428119747960531)

![Next.js](https://img.shields.io/badge/Next.js_15-000000?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React_19-20232A?logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS_4-06B6D4?logo=tailwindcss&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-3FCF8E?logo=supabase&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-5A0FC8?logo=pwa&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-000000?logo=vercel&logoColor=white)

</div>

---

## 💡 The Problem

Walking streets, festivals and night markets get crowded. Group chats don't show where people are, and messages like "where are you?" get lost in the noise. Permanent location-sharing apps feel too invasive for a single evening out.

**Tagalong** gives a group a **temporary session**: everyone shares their location only while the outing lasts, and all location data is **deleted automatically after 24 hours**.

## 🎮 Try It Now

Open the app and tap **"Xem demo"**. No account or server needed.

Demo group `482915` has 9 simulated friends walking a 4-stop route around Nguyễn Huệ walking street in Saigon. Each of these situations is simulated:
- 🚶 someone who has **separated** from the group
- 📶 someone who has **lost signal**
- 🚪 someone who has **closed the app**
- 🔋 someone with **low battery**

## ✨ Features

| Area | Highlights |
|---|---|
| **Sessions** | Create a group (auto-ends after ≤ 12 h, separation threshold 50/100/200 m), join via 6-digit code, QR or invite link, real-time lobby, up to 20 members |
| **Live location** | Adaptive update rate (4 s when moving or near the threshold, 30 s when still), "lost signal" / "left app" states, battery level, pause sharing |
| **Offline support** | Locations are buffered in IndexedDB while offline and **backfilled in batches** when the connection returns |
| **Pocket mode** | Wake Lock keeps tracking alive behind a battery-saving black screen. Double-tap to unlock |
| **Separation alerts** | Group center = median position. Alerts fire after 30 s beyond the threshold, without spam (5 min cooldown unless 100 m further). Includes a banner, a browser notification and a "call back" button that vibrates the phone |
| **Route planning** | Multi-stop route with place search (OpenStreetMap), meeting times, notes, reordering, **AI route suggestions**. Tracks who has arrived and auto-advances when 80% of the group arrives |
| **Group chat** | Real-time chat, quick messages, automatic system messages |
| **Recap** | Replay everyone's path, outing stats, public share link `/r/<code>` |
| **PWA** | Installable to the home screen, with app icons and a service worker |

## 🛠️ Tech Stack

| Layer | Technologies |
|---|---|
| **Frontend** | Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS 4, Zustand |
| **Maps** | MapLibre GL, CARTO Dark Matter tiles, Photon / OpenStreetMap geocoding |
| **Backend** | Supabase (Postgres, Realtime, anonymous & Google auth, Row Level Security) |
| **AI** | Claude API for route suggestions (falls back to a sample route without a key) |
| **Browser APIs** | Geolocation, Wake Lock, Battery Status, Notifications, Vibration, IndexedDB, Service Worker |
| **Quality** | Vitest unit tests, ESLint, TypeScript strict checks, GitHub Actions CI |

## 🏗️ How It Works

```text
Phone (PWA) ──GPS──▶ useLiveSession ──▶ Supabase Realtime ──▶ other members' maps
                         │
                         ├─ adaptive.ts    decide how often to send
                         ├─ separation.ts  detect who drifted away
                         ├─ stops.ts       track arrivals at each stop
                         └─ offlineQueue   buffer & backfill when offline
```

The core logic (geo math, separation detection, stop arrival, adaptive rate) is written as **pure functions** under `src/lib/`, so it is unit-tested independently of the UI.

## 🚀 Getting Started

```bash
npm install
npm run dev          # http://localhost:3000
```

With no environment variables, the app runs in **demo mode**: data stays in the browser and real-time sync works between tabs. Open two tabs in the same group to try it.

```bash
npm test             # unit tests for alerts, stops and adaptive rate
npm run lint && npm run typecheck && npm run build
```

<details>
<summary><b>Deploy with Supabase (multi-device)</b></summary>

1. Import the repo on [Vercel](https://vercel.com/new) and deploy. Demo mode works immediately.
2. Create a [Supabase](https://supabase.com) project and run [`supabase/migrations/0001_init.sql`](supabase/migrations/0001_init.sql) in the SQL Editor.
3. **Authentication → Sign In / Providers:** enable **anonymous sign-ins**. **URL Configuration:** set the Site URL to your Vercel domain and add `https://<app>.vercel.app/**` to Redirect URLs.
4. Add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in Vercel → Environment Variables, then redeploy.
5. *(Optional)* Google login: enable the Google provider in Supabase and set `NEXT_PUBLIC_ENABLE_GOOGLE=1`.
6. *(Optional)* Enable real AI route suggestions with any OpenAI-compatible API (`AI_API_KEY`, `AI_BASE_URL`, `AI_MODEL`, e.g. DeepSeek or Kimi) or with `ANTHROPIC_API_KEY`. See `.env.example`.
7. *(Optional)* Set `GEOAPIFY_API_KEY` (free at myprojects.geoapify.com) to put a dark map behind the downloadable recap image.

</details>

## 📂 Project Structure

```text
src/
├── app/                   # Routes: /, /login, /home, /create, /s/[code], /s/[code]/recap, /r/[code], /api/suggest-route
├── components/            # UI ("Tagalong Dark Pulse" design system); live/ = in-session screens
├── hooks/useLiveSession   # Heart of a session: realtime, GPS, backfill, alerts, stops
└── lib/                   # Pure logic (geo, separation, stops, adaptive) + tests, Supabase, IndexedDB
supabase/migrations/       # Schema, RLS policies, 24h data cleanup job
docs/SRS.md                # Software Requirements Specification
```

## 🧭 Known Limitations & Roadmap

- [ ] **Background location:** browsers stop GPS when the screen is off. v1 works around this with pocket mode, backfill and "left app" states. True background tracking is planned via Capacitor (#36).
- [ ] **Web Push** notifications when the page is closed. On iPhone the app must be added to the home screen.
- [ ] **Private realtime channels** with RLS (currently broadcast per group code).

## 👤 Author

**Thắng Nguyễn** · [@VectorNguyen](https://github.com/VectorNguyen)
Designed in Figma and built solo, from the SRS to deployment.

<sub>Map tiles © CARTO, map data © OpenStreetMap contributors.</sub>
