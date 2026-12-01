"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Button, Icon, Logo } from "@/components/ui";
import { signInDemo, signInWithGoogle } from "@/lib/auth";
import { hasSupabase } from "@/lib/config";

function LoginInner() {
  const router = useRouter();
  const next = useSearchParams().get("next") || "/home";
  const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : "/home";
  const [name, setName] = useState("");
  const [showDemo, setShowDemo] = useState(!hasSupabase);
  const [err, setErr] = useState<string | null>(null);

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-between px-4 pb-safe pt-[18vh]">
      <div className="flex flex-col gap-4">
        <Logo size={72} />
        <h1 className="text-[34px] font-bold">Tagalong</h1>
        <p className="text-[17px] text-2nd">Đi chơi chỗ đông người, không ai bị lạc.</p>
      </div>

      <div className="flex flex-col gap-3 pb-4">
        {err && <p className="rounded-xl bg-surface-container px-4 py-3 text-[15px] text-danger">{err}</p>}
        {hasSupabase && (
          <Button
            variant="primary"
            onClick={() => signInWithGoogle(safeNext).catch((e) => setErr(String(e.message ?? e)))}
          >
            Tiếp tục với Google
          </Button>
        )}
        {showDemo ? (
          <form
            className="flex flex-col gap-3 rounded-xl bg-surface-container p-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (!name.trim()) return setErr("Nhập tên để mọi người nhận ra bạn");
              signInDemo(name);
              router.replace(safeNext);
            }}
          >
            <label className="text-[13px] text-2nd" htmlFor="name">
              Dùng thử không cần tài khoản
            </label>
            <input
              id="name"
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={24}
              placeholder="Tên hiển thị, ví dụ: Vector"
              className="h-11 rounded-[10px] bg-surface-high px-3 text-[17px] outline-none placeholder:text-3rd focus:ring-2 focus:ring-lime/50"
            />
            <Button type="submit" variant={hasSupabase ? "secondary" : "primary"}>
              Vào thử
            </Button>
          </form>
        ) : (
          <Button onClick={() => setShowDemo(true)} icon="person">
            Dùng thử không cần tài khoản
          </Button>
        )}
        <p className="flex items-start justify-center gap-1.5 text-center text-[13px] text-3rd">
          <Icon name="shield" className="mt-px text-[14px]" />
          {hasSupabase
            ? "Tên và ảnh đại diện lấy từ tài khoản Google, vào nhóm không cần nhập lại."
            : "Bản này chưa kết nối máy chủ: nhóm và tin nhắn chỉ lưu trên trình duyệt này."}
        </p>
      </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginInner />
    </Suspense>
  );
}
