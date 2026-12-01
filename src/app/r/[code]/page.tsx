"use client";
import { use } from "react";
import { RecapView } from "@/components/RecapView";

export default function PublicRecapPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = use(params);
  return <RecapView code={code} publicView />;
}
