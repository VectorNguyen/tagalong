export type LatLng = { lat: number; lng: number };

export type Profile = {
  id: string;
  name: string;
  avatarUrl?: string | null;
  demo?: boolean;
  /** signed in with Google rather than a quick name */
  google?: boolean;
};

export type StopStatus = "done" | "current" | "next";

export type Stop = {
  id: string;
  name: string;
  lat: number;
  lng: number;
  plannedAt?: string | null; // "HH:mm"
  note?: string | null;
};

export type SessionStatus = "lobby" | "live" | "ended";

export type Session = {
  id: string;
  code: string; // 6 digits
  name: string;
  ownerId: string;
  alertRadiusM: 50 | 100 | 200;
  endsAt: string; // ISO
  status: SessionStatus;
  currentStop: number; // index into stops
  stops: Stop[];
  createdAt: string;
  demo?: boolean;
};

export type AppState = "active" | "left_app";

export type Member = {
  id: string;
  name: string;
  color: string;
  avatarUrl?: string | null;
  role: "owner" | "member";
  joinedAt: number;
  lastSeenAt: number; // last heartbeat or location
  appState: AppState;
  hidden?: boolean;
  bot?: boolean;
  loc?: LocationPoint;
  battery?: number | null;
  rollcallAck?: string | null;
};

export type LocationPoint = LatLng & {
  acc?: number | null;
  t: number; // epoch ms
};

export type ChatKind = "text" | "quick" | "system";

export type ChatMessage = {
  id: string;
  userId: string | null;
  kind: ChatKind;
  body: string;
  t: number;
  tone?: "danger" | "ok" | "info";
};

export type SeparationAlert = {
  userId: string;
  distanceM: number;
  t: number;
};
