"use client";
import { use } from "react";
import { LiveScreen } from "@/components/live/LiveScreen";

export default function SessionPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = use(params);
  return <LiveScreen code={code.replace(/\D/g, "").slice(0, 6)} />;
}
