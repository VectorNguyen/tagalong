<div align="center">

# 📍 Tagalong

### Go out together. Nobody gets lost.

**A group outing web app for crowded places: everyone sees each other on one live map, the group gets an alert the moment someone drifts away, and getting back together is one tap away.**

[![Live Demo](https://img.shields.io/badge/Live_Demo-tagalong--one.vercel.app-000000?style=for-the-badge&logo=vercel&logoColor=white)](https://tagalong-one.vercel.app)
[![Next.js](https://img.shields.io/badge/Next.js-15-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)](https://nextjs.org)
[![Supabase](https://img.shields.io/badge/Supabase-Realtime-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)](https://supabase.com)
[![MapLibre GL](https://img.shields.io/badge/MapLibre_GL-Map-396CB2?style=for-the-badge&logo=maplibre&logoColor=white)](https://maplibre.org)

[**Try the demo**](https://tagalong-one.vercel.app) · [Features](#-what-it-does) · [How it works](#-how-it-works) · [Run it locally](#-getting-started)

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
- **Your own profile:** tap your avatar any time to change your display name or pick a photo from your phone; the whole group sees it right away.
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
- Plan the outing as a list of stops, with times and notes. Search places directly or let **AI suggest a route** from one sentence, typed or spoken, with one-tap budget and number-of-stops options.
- The **current stop is the meeting point** if anyone gets lost.
- When most of the group has arrived at a stop, the route **moves on to the next stop automatically**.

### 6. Keep working on a real night out
- **Pocket mode:** a black screen that keeps the app awake so your location keeps updating while the phone is in your pocket. Double-tap to come back.
- **Weak signal:** locations are saved on the phone and sent once the connection returns, so the group's path has no gaps.

### 7. Recap after the outing
- Replay everyone's path, see outing stats, and download a **summary image** or **GPX file** to share.
- Raw locations and chat messages are deleted **24 hours after the outing ends**.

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

Members' phones talk to each other through **Supabase Realtime**. Groups, stops and members live in **Supabase Postgres**. The map uses **MapLibre GL** with dark map tiles.

```mermaid
flowchart LR
  A["Phone A (browser)"] <-->|"live location, alerts, chat, nudges"| RT["Supabase Realtime"]
  B["Phone B (browser)"] <--> RT
  C["Phone C (browser)"] <--> RT
  A --> DB[("Supabase Postgres<br/>groups · stops · members")]
  A --> API["Next.js API on Vercel<br/>AI route ideas · recap map image"]
```

---

## 🛠️ Tech stack

| Area | Tools |
|---|---|
| App | Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS 4, Zustand |
| Map & places | MapLibre GL, CARTO dark tiles, Geoapify, Photon / OpenStreetMap |
| Realtime & data | Supabase (Realtime, Postgres, anonymous & Google sign-in) |
| Browser features | Geolocation, Screen Wake Lock, Vibration, Notifications, Battery, IndexedDB, Service Worker (PWA) |
| AI route ideas | Any OpenAI-compatible API or Anthropic Claude (optional) |
| Quality | Vitest unit tests, Playwright end-to-end tests, ESLint, TypeScript checks, GitHub Actions CI, Vercel |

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
| `AI_API_KEY`, `AI_BASE_URL`, `AI_MODEL` or `ANTHROPIC_API_KEY` | AI route suggestions (optional) |
| `GEOAPIFY_API_KEY` | Better Vietnamese place search and the recap map image (optional) |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | Web Push alerts when the app is closed (optional; `npx web-push generate-vapid-keys`) |
| `NEXT_PUBLIC_MAP_STYLE_URL` | A custom map style (optional) |

<details>
<summary><b>Deploy with Vercel + Supabase</b></summary>

1. Import `VectorNguyen/tagalong` on [Vercel](https://vercel.com/new). Demo mode works right away.
2. Create a [Supabase](https://supabase.com) project and run the files in `supabase/migrations/` in order in the SQL Editor.
3. In Supabase → Authentication, enable **Anonymous Sign-Ins**, set the Site URL to your Vercel domain and add `https://<your-app>.vercel.app/**` to Redirect URLs.
4. Add the two Supabase variables in Vercel → Environment Variables and redeploy.
5. Optional: enable Google sign-in, AI route suggestions and Geoapify.
6. Optional, for Web Push: run `npx web-push generate-vapid-keys`, add `NEXT_PUBLIC_VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` in Vercel, and make sure `0003_push_subscriptions.sql` has been run.
7. For profile photos, run `0004_avatars.sql` (creates the public `avatars` storage bucket; people can only write to their own folder).

</details>

---

## 🧭 Known limits & next steps

- **Locked screen:** mobile browsers pause GPS when the screen locks. Pocket mode keeps the screen awake as a workaround; a native app wrapper (Capacitor) is planned to track in the background.

---

## 👤 Author

**Thắng Nguyễn** · [@VectorNguyen](https://github.com/VectorNguyen). Designed, specified and built solo.

<div align="center">
<sub>Map tiles © <a href="https://carto.com/">CARTO</a> · Map data © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors.</sub>
</div>
