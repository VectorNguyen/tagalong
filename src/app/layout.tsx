import type { Metadata, Viewport } from "next";
import "@fontsource-variable/inter";
import "./globals.css";
import { RegisterSW } from "@/components/RegisterSW";
import { LangProvider } from "@/i18n/LangProvider";

export const metadata: Metadata = {
  title: { default: "Tagalong · Đi chơi không lạc nhau", template: "%s · Tagalong" },
  description:
    "Tạo nhóm bằng QR, đi theo lộ trình nhiều điểm dừng và nhận cảnh báo khi có người tách nhóm. Vị trí tự xoá sau 24 giờ.",
  applicationName: "Tagalong",
  appleWebApp: { capable: true, title: "Tagalong", statusBarStyle: "black-translucent" },
  icons: { icon: "/icons/192", apple: "/icons/192" },
};

export const viewport: Viewport = {
  themeColor: "#0e0e10",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="vi" style={{ ["--font-inter" as string]: "'Inter Variable'" }}>
      <head>
        {/* Icon font subset: add any new icon name here (alphabetical order) or it renders as text. */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font, @next/next/google-font-display -- block avoids icon names flashing as text */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,300..500,0..1,0&icon_names=account_circle,add,arrow_upward,auto_awesome,battery_alert,chat,check,check_circle,checklist,chevron_left,chevron_right,close,conversion_path,dark_mode,directions_walk,download,drag_handle,edit,flag,group_off,image,ios_share,keyboard_arrow_down,keyboard_arrow_up,location_on,logout,mic,more_horiz,my_location,notifications,notifications_active,pause,person,photo_camera,play_arrow,play_circle,qr_code_scanner,route,schedule,search,search_off,shield,shield_lock,stop,translate,visibility,visibility_off&display=block"
        />
      </head>
      <body className="min-h-dvh antialiased">
        <LangProvider>{children}</LangProvider>
        <RegisterSW />
      </body>
    </html>
  );
}
