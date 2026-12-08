"use client";
import { useEffect, useRef, useState } from "react";
import { Avatar, Button, Icon } from "./ui";
import { tr } from "@/i18n";
import { updateProfile, type ProfileChange } from "@/lib/auth";
import { MEMBER_COLORS } from "@/lib/config";
import { colorFor } from "@/lib/ids";
import type { Profile } from "@/lib/types";

/** Tap your avatar → see your photo large, change it from the phone, rename yourself. */
export function ProfileSheet({
  me,
  onClose,
  onSaved,
  footer,
}: {
  me: Profile;
  onClose: () => void;
  onSaved: (p: Profile) => void;
  footer?: React.ReactNode;
}) {
  const [name, setName] = useState(me.name);
  const [photo, setPhoto] = useState<File | null | undefined>(undefined); // undefined = unchanged, null = remove
  const [preview, setPreview] = useState<string | null>(me.avatarUrl ?? null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!photo) return;
    const url = URL.createObjectURL(photo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  const changed = name.trim() !== me.name || photo !== undefined;

  async function save() {
    if (!name.trim()) return setErr(tr("Nhập tên để mọi người nhận ra bạn"));
    setBusy(true);
    setErr(null);
    try {
      const change: ProfileChange = { name };
      if (photo !== undefined) change.photo = photo;
      onSaved(await updateProfile(me, change));
      onClose();
    } catch (e) {
      setErr(e instanceof Error && e.message !== "not-an-image" ? e.message : tr("Chọn một tấm ảnh nhé"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 sm:items-center" onClick={onClose}>
      <form
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
        className="flex max-h-[92dvh] w-full max-w-md flex-col items-center gap-4 overflow-y-auto rounded-t-2xl bg-surface-container p-4 pb-safe sm:rounded-2xl"
      >
        <div className="h-1 w-9 rounded-full bg-white/20 sm:hidden" />
        <div className="flex w-full items-center justify-between">
          <h2 className="text-[20px] font-semibold">{tr("Hồ sơ của bạn")}</h2>
          <button type="button" aria-label={tr("Đóng")} onClick={onClose} className="flex h-8 w-8 items-center justify-center rounded-full bg-surface-high">
            <Icon name="close" className="text-[18px]" />
          </button>
        </div>

        <button type="button" onClick={() => input.current?.click()} aria-label={tr("Đổi ảnh")} className="relative mt-2">
          <Avatar name={name || me.name} color={colorFor(me.id, MEMBER_COLORS)} src={preview} size={128} />
          <span className="absolute bottom-1 right-1 flex h-9 w-9 items-center justify-center rounded-full bg-lime text-on-lime shadow-lg">
            <Icon name="photo_camera" className="text-[20px]" />
          </span>
        </button>
        <input
          ref={input}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) setPhoto(f);
            e.target.value = "";
          }}
        />
        <div className="flex gap-4 text-[15px]">
          <button type="button" className="text-lime" onClick={() => input.current?.click()}>
            {tr("Đổi ảnh")}
          </button>
          {preview && (
            <button
              type="button"
              className="text-2nd"
              onClick={() => {
                setPhoto(null);
                setPreview(null);
              }}
            >
              {tr("Xoá ảnh")}
            </button>
          )}
        </div>

        <label className="flex w-full flex-col gap-1.5">
          <span className="px-1 text-[13px] text-2nd">{tr("Tên hiển thị")}</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={24}
            className="h-11 rounded-[10px] bg-surface-high px-3 text-[17px] outline-none focus:ring-2 focus:ring-lime/50"
          />
        </label>
        <p className="w-full px-1 text-[13px] text-3rd">{tr("Cả nhóm sẽ thấy tên và ảnh mới ngay.")}</p>
        {err && <p className="w-full rounded-xl bg-surface-high px-4 py-3 text-[15px] text-danger">{err}</p>}
        <Button type="submit" variant="primary" className="w-full" disabled={busy || !changed}>
          {busy ? tr("Đang lưu…") : tr("Lưu")}
        </Button>
        {footer}
      </form>
    </div>
  );
}
