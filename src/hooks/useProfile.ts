"use client";
import { useEffect, useState } from "react";
import { getProfile } from "@/lib/auth";
import type { Profile } from "@/lib/types";

/** undefined while loading, null when signed out. */
export function useProfile() {
  const [p, setP] = useState<Profile | null | undefined>(undefined);
  useEffect(() => {
    getProfile().then(setP).catch(() => setP(null));
  }, []);
  return p;
}
