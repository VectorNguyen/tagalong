"use client";

/**
 * Turn any photo from the phone into a small square avatar (center crop).
 * Resizing on the device keeps uploads tiny (~10–30 KB) and strips the original's metadata (e.g. GPS).
 */
export async function squareAvatar(file: File, size = 256): Promise<Blob> {
  if (!file.type.startsWith("image/")) throw new Error("not-an-image");
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error("not-an-image");
  });
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const g = canvas.getContext("2d")!;
  g.imageSmoothingQuality = "high";
  g.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, size, size);
  bitmap.close();
  const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/webp", 0.85));
  if (blob && blob.type === "image/webp") return blob;
  // Safari before 17 cannot encode WebP
  return new Promise<Blob>((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error("encode"))), "image/jpeg", 0.85));
}

export function blobToDataUrl(b: Blob): Promise<string> {
  return new Promise((ok, fail) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result));
    r.onerror = () => fail(r.error);
    r.readAsDataURL(b);
  });
}

/** Avatar sources the map and the UI accept: https URLs, or small inline images in demo mode. */
export function isSafeAvatar(u: string | null | undefined): u is string {
  if (!u) return false;
  if (/^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(u)) return u.length < 120_000;
  try {
    // blob: is only a local preview of a photo being chosen; it is never sent to the group
    return ["https:", "blob:"].includes(new URL(u).protocol);
  } catch {
    return false;
  }
}
