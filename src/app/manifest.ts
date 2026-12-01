import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Tagalong – Đi chơi không lạc nhau",
    short_name: "Tagalong",
    description: "Theo dõi vị trí nhóm, lộ trình nhiều điểm dừng, cảnh báo tách nhóm.",
    start_url: "/home",
    display: "standalone",
    background_color: "#0e0e10",
    theme_color: "#0e0e10",
    lang: "vi",
    icons: [
      { src: "/icons/192", sizes: "192x192", type: "image/png" },
      { src: "/icons/512", sizes: "512x512", type: "image/png" },
      { src: "/icons/512", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
