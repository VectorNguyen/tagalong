"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Avatar, Button, Icon, LangToggle, SectionHeader, Spinner } from "@/components/ui";
import { useProfile } from "@/hooks/useProfile";
import { signOut } from "@/lib/auth";
import { DEMO_CODE, MEMBER_COLORS } from "@/lib/config";
import { colorFor } from "@/lib/ids";
import { readJSON } from "@/lib/storage";
import { joinedCodes } from "@/lib/sessions";
import type { Profile, Session } from "@/lib/types";
import { ProfileSheet } from "@/components/ProfileSheet";
import type { Recap } from "@/lib/recap";
import { tr } from "@/i18n";

type Trip = { code: string; name: string; sub: string; href: string };

export default function HomePage() {
  const loaded = useProfile();
  const [edited, setEdited] = useState<Profile | null>(null);
  const me = edited ?? loaded;
  const router = useRouter();
  const [joinOpen, setJoinOpen] = useState(false);
  const [code, setCode] = useState("");
  const [menu, setMenu] = useState(false);
  const [trips, setTrips] = useState<Trip[]>([]);

  useEffect(() => {
    if (me === null) router.replace("/login?next=/home");
  }, [me, router]);

  useEffect(() => {
    const local = readJSON<Record<string, Session>>("tagalong:sessions", {});
    setTrips(
      joinedCodes()
        .filter((c) => c !== DEMO_CODE)
        .map((c) => {
          const recap = readJSON<Recap | null>(`tagalong:recap:${c}`, null);
          const s = local[c];
          if (recap)
            return {
              code: c,
              name: recap.name,
              sub: tr("{n} người · {s} điểm dừng · đã kết thúc", { n: recap.members.length, s: recap.stopsReached }),
              href: `/s/${c}/recap`,
            };
          return {
            code: c,
            name: s?.name ?? tr("Nhóm {code}", { code: c }),
            sub: s ? `${tr("{n} điểm dừng", { n: s.stops.length })} · ${s.status === "live" ? tr("đang diễn ra") : tr("phòng chờ")}` : tr("Mã {code}", { code: c }),
            href: `/s/${c}`,
          };
        }),
    );
  }, []);

  if (!me) return <main className="flex min-h-dvh items-center justify-center"><Spinner /></main>;

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-6 px-4 pb-safe pt-6 lg:max-w-2xl">
      <header className="flex items-start gap-3">
        <div className="flex-1">
          <h1 className="text-[34px] font-bold leading-tight">{tr("Chào {name}", { name: me.name.split(" ").slice(-1)[0] })}</h1>
          <p className="text-[15px] text-2nd">{tr("Hôm nay đi đâu?")}</p>
        </div>
        <LangToggle />
        <button aria-label={tr("Hồ sơ của bạn")} onClick={() => setMenu(true)} className="rounded-full">
          <Avatar name={me.name} src={me.avatarUrl} color={colorFor(me.id, MEMBER_COLORS)} size={36} />
        </button>
      </header>

      <div className="grid grid-cols-2 gap-3">
        <Link href="/create" className="flex h-[100px] flex-col justify-between rounded-xl bg-lime p-4 text-on-lime active:scale-[0.98]">
          <Icon name="add" className="text-[26px]" />
          <span className="text-[17px] font-semibold">{tr("Tạo nhóm")}</span>
        </Link>
        <button
          onClick={() => setJoinOpen(true)}
          className="flex h-[100px] flex-col justify-between rounded-xl bg-surface-container p-4 text-left active:scale-[0.98]"
        >
          <Icon name="qr_code_scanner" className="text-[26px] text-lime" />
          <span className="text-[17px] font-semibold">{tr("Tham gia")}</span>
        </button>
      </div>

      <section>
        <SectionHeader>{tr("Thử ngay")}</SectionHeader>
        <Link href={`/s/${DEMO_CODE}`} className="flex items-center gap-3 rounded-xl bg-surface-container px-4 py-3 hover:bg-surface-high">
          <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-surface-high text-lime">
            <Icon name="play_circle" />
          </span>
          <span className="flex-1">
            <span className="block text-[17px]">{tr("Nhóm demo · Nguyễn Huệ")}</span>
            <span className="block text-[13px] text-2nd">{tr("9 bạn mô phỏng đang đi theo lộ trình 4 điểm")}</span>
          </span>
          <Icon name="chevron_right" className="text-3rd" />
        </Link>
      </section>

      <section>
        <SectionHeader>{tr("Chuyến gần đây")}</SectionHeader>
        {trips.length === 0 ? (
          <p className="rounded-xl bg-surface-container px-4 py-5 text-center text-[15px] text-2nd">{tr("Chưa có chuyến nào. Tạo nhóm đầu tiên nhé!")}</p>
        ) : (
          <div className="overflow-hidden rounded-xl bg-surface-container">
            {trips.map((t, i) => (
              <Link key={t.code} href={t.href} className="relative flex items-center gap-3 px-4 py-3 hover:bg-surface-high">
                <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-surface-high text-lime">
                  <Icon name="route" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[17px]">{t.name}</span>
                  <span className="block truncate text-[13px] text-2nd">{t.sub}</span>
                </span>
                <Icon name="chevron_right" className="text-3rd" />
                {i < trips.length - 1 && <span className="absolute bottom-0 left-[72px] right-0 h-px bg-white/[0.08]" />}
              </Link>
            ))}
          </div>
        )}
      </section>

      {menu && (
        <ProfileSheet
          me={me}
          onClose={() => setMenu(false)}
          onSaved={setEdited}
          footer={
            <div className="flex w-full flex-col items-center gap-3 pt-1">
              <p className="text-[13px] text-3rd">
                {me.demo ? tr("Tài khoản dùng thử (chỉ trên máy này)") : me.google ? tr("Đăng nhập bằng Google") : tr("Vào nhanh bằng tên")}
              </p>
              <button
                type="button"
                className="flex items-center gap-2 text-[15px] text-danger"
                onClick={async () => {
                  await signOut();
                  router.replace("/login");
                }}
              >
                <Icon name="logout" className="text-[20px]" /> {tr("Đăng xuất")}
              </button>
            </div>
          }
        />
      )}

      {joinOpen && (
        <div className="fixed inset-0 z-30 flex items-end justify-center bg-black/60 sm:items-center" onClick={() => setJoinOpen(false)}>
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => {
              e.preventDefault();
              const c = code.replace(/\D/g, "");
              if (c.length === 6) router.push(`/s/${c}`);
            }}
            className="w-full max-w-md rounded-t-2xl bg-surface-container p-4 pb-safe sm:rounded-2xl"
          >
            <div className="mx-auto mb-4 h-1 w-9 rounded-full bg-white/20 sm:hidden" />
            <h2 className="text-[20px] font-semibold">{tr("Tham gia nhóm")}</h2>
            <p className="mt-1 text-[15px] text-2nd">{tr("Nhập mã 6 số, hoặc dùng camera quét mã QR của trưởng nhóm.")}</p>
            <input
              autoFocus
              inputMode="numeric"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              placeholder="482 915"
              className="mt-4 h-14 w-full rounded-xl bg-surface-high text-center text-[28px] font-semibold tracking-[0.3em] outline-none placeholder:text-3rd"
            />
            <Button type="submit" variant="primary" className="mt-4 w-full" disabled={code.length !== 6}>
              {tr("Vào nhóm")}
            </Button>
          </form>
        </div>
      )}
    </main>
  );
}
