"use client";
import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import { useEffect, useState } from "react";
import { Avatar, Button, Icon, NavBar, SectionHeader } from "@/components/ui";
import { StopList } from "@/components/RouteEditor";
import type { LiveSession } from "@/hooks/useLiveSession";
import { ConsentCard } from "./Overlays";
import { tr } from "@/i18n";

export function Lobby({ L }: { L: LiveSession }) {
  const s = L.session!;
  const [link, setLink] = useState("");
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    setLink(`${window.location.origin}/s/${s.code}`);
  }, [s.code]);
  const people = L.members.filter((m) => !m.bot);

  async function share() {
    const text = tr("Vào nhóm \"{name}\" trên Tagalong: {link} (mã {code})", { name: s.name, link, code: s.code });
    if (navigator.share) await navigator.share({ title: "Tagalong", text, url: link }).catch(() => {});
    else {
      await navigator.clipboard.writeText(text).catch(() => {});
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-6 px-4 pb-safe pt-2">
      <NavBar
        left={
          <Link href="/home" aria-label={tr("Đóng")} className="-ml-2 flex h-11 w-11 items-center justify-center">
            <Icon name="close" />
          </Link>
        }
        title={s.name}
      />

      <div className="flex flex-col items-center gap-4">
        <div className="flex flex-col items-center gap-3 rounded-2xl bg-surface-container px-5 pb-4 pt-5">
          <div className="rounded-xl bg-white p-3">
            <QRCodeSVG value={link || s.code} size={176} bgColor="#ffffff" fgColor="#0e0e10" level="M" />
          </div>
          <div className="text-[28px] font-semibold tracking-[0.25em]">
            {s.code.slice(0, 3)} {s.code.slice(3)}
          </div>
          <p className="text-[13px] text-2nd">{tr("Quét mã hoặc nhập 6 số để vào nhóm")}</p>
        </div>
        <Button size="md" icon={copied ? "check" : "ios_share"} onClick={share} className="w-52">
          {copied ? tr("Đã chép link") : tr("Chia sẻ mã")}
        </Button>
      </div>

      <section>
        <SectionHeader>{tr("Đã vào nhóm · {n}/20", { n: people.length })}</SectionHeader>
        <div className="flex flex-wrap items-center gap-y-2 px-4">
          {people.map((m, i) => (
            <span key={m.id} className={i ? "-ml-2" : ""} title={m.name}>
              <Avatar name={m.name} color={m.color} src={m.avatarUrl} size={36} />
            </span>
          ))}
          <span className="ml-3 text-[13px] text-2nd">{people.map((m) => m.name).join(", ")}</span>
        </div>
      </section>

      {s.stops.length > 0 && (
        <section>
          <SectionHeader>{tr("Lộ trình · {n} điểm dừng", { n: s.stops.length })}</SectionHeader>
          <StopList stops={s.stops} editable={false} />
        </section>
      )}

      {!L.consent && !L.viewer && <ConsentCard onAllow={L.grantConsent} />}

      <div className="mt-auto pb-2">
        {L.isOwner ? (
          <Button variant="primary" className="w-full" onClick={L.startSession}>
            {tr("Bắt đầu")}
          </Button>
        ) : (
          <p className="flex items-center justify-center gap-2 rounded-xl bg-surface-container py-3.5 text-[15px] text-2nd">
            <span className="h-2 w-2 animate-pulse rounded-full bg-lime" />
            {tr("Đang chờ trưởng nhóm bắt đầu")}
          </p>
        )}
      </div>
    </main>
  );
}
