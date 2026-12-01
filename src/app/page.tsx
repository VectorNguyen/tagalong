import Link from "next/link";
import { DEMO_CODE } from "@/lib/config";

const features = [
  { icon: "qr_code_scanner", title: "Vào nhóm trong 10 giây", body: "Quét QR hoặc nhập mã 6 số là vào, không cần kết bạn hay nhập tên." },
  { icon: "conversion_path", title: "Lộ trình nhiều điểm dừng", body: "Lên kế hoạch trước, cả nhóm luôn thấy điểm tiếp theo và ai đã tới." },
  { icon: "notifications_active", title: "Cảnh báo tách nhóm", body: "Ai đi xa quá ngưỡng, cả nhóm và chính người đó đều biết ngay." },
  { icon: "shield_lock", title: "Tự xoá sau 24 giờ", body: "Chỉ chia sẻ trong buổi đi chơi. Hết giờ tự tắt, dữ liệu tự xoá." },
];

function Sym({ n, className = "" }: { n: string; className?: string }) {
  return <span className={`material-symbols-outlined ${className}`}>{n}</span>;
}

function PhonePreview() {
  const pins = [
    ["Q", "#F0A35E", 52, 46],
    ["N", "#6FA8E8", 40, 52],
    ["T", "#E8866B", 56, 58],
    ["Đ", "#5CC9A7", 44, 62],
    ["P", "#E07FB0", 62, 52],
  ] as const;
  return (
    <div className="relative mx-auto h-[600px] w-[292px] overflow-hidden rounded-[44px] border-[6px] border-surface-high bg-bg shadow-2xl shadow-black/60">
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 292 600" preserveAspectRatio="none">
        <rect width="292" height="600" fill="#0b0b0d" />
        {Array.from({ length: 6 }).map((_, i) => (
          <path key={i} d={`M0 ${80 + i * 90} L292 ${60 + i * 95}`} stroke="#1d1d20" strokeWidth={i % 2 ? 10 : 5} />
        ))}
        <path d="M120 0 L135 600" stroke="#232326" strokeWidth="22" />
        <path d="M250 0 C230 200 300 380 260 600 L292 600 L292 0Z" fill="#101a1f" />
        <polyline points="70,300 150,170 230,215 210,90" fill="none" stroke="#e5e1e4" strokeOpacity=".5" strokeWidth="2" strokeDasharray="4 6" />
      </svg>
      {[
        [70, 300, "1", "done"],
        [150, 170, "2", "cur"],
        [230, 215, "3", ""],
        [210, 90, "4", ""],
      ].map(([x, y, n, st]) => (
        <span
          key={n as string}
          className="absolute flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full text-[12px] font-semibold"
          style={{
            left: x as number,
            top: y as number,
            background: st === "cur" ? "#e5e1e4" : "#2a2a2c",
            color: st === "cur" ? "#181e00" : st === "done" ? "rgba(229,225,228,.4)" : "#e5e1e4",
            boxShadow: `0 0 0 2px ${st === "cur" ? "#d2ef58" : "#0e0e10"}`,
          }}
        >
          {n}
        </span>
      ))}
      {pins.map(([c, col, x, y]) => (
        <span
          key={c}
          className="absolute flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full text-[12px] font-bold text-on-lime"
          style={{ left: `${x}%`, top: `${y * 0.7}%`, background: col, boxShadow: "0 0 0 2px #0e0e10" }}
        >
          {c}
        </span>
      ))}
      <span
        className="absolute flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full text-[14px] font-bold text-on-lime"
        style={{ left: "50%", top: "38%", background: "#E3C462", boxShadow: "0 0 0 2px #d2ef58" }}
      >
        V
      </span>
      <div className="absolute inset-x-3 top-8 flex items-center gap-2 rounded-2xl bg-surface-container/90 px-3 py-2.5 backdrop-blur">
        <span className="h-2 w-2 rounded-full bg-lime" />
        <div className="text-[12px] leading-tight">
          <div className="font-semibold">Nguyễn Huệ giao thừa</div>
          <div className="text-2nd">10 người · Đang tới điểm 2/4</div>
        </div>
      </div>
      <div className="absolute inset-x-0 bottom-0 rounded-t-2xl bg-surface-container p-3">
        <div className="mx-auto mb-3 h-1 w-9 rounded-full bg-white/20" />
        <div className="flex items-center gap-3 rounded-xl bg-surface-high p-3">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-on-surface text-[12px] font-semibold text-on-lime">2</span>
          <div className="text-[13px] leading-tight">
            <div className="font-semibold">Phố đi bộ Nguyễn Huệ</div>
            <div className="text-2nd">Hẹn 20:45 · cách 180 m</div>
          </div>
        </div>
        <div className="mt-3 flex justify-around text-[11px] text-2nd">
          {[
            ["checklist", "Điểm danh"],
            ["conversion_path", "Lộ trình"],
            ["chat", "Chat"],
          ].map(([i, l]) => (
            <div key={l} className="flex flex-col items-center gap-1">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-high text-on-surface">
                <Sym n={i} className="text-[20px]" />
              </span>
              {l}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function Landing() {
  return (
    <main className="min-h-dvh bg-bg">
      <header className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-5 lg:px-8">
        <Link href="/" className="flex flex-1 items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-[9px] bg-surface-high text-lime">
            <Sym n="conversion_path" className="text-[20px]" />
          </span>
          <span className="text-[18px] font-semibold">Tagalong</span>
        </Link>
        <nav className="hidden gap-6 text-[15px] text-2nd md:flex">
          <a href="#tinh-nang">Tính năng</a>
          <a href="#rieng-tu">Quyền riêng tư</a>
        </nav>
        <Link href="/login" className="rounded-lg bg-surface-high px-3.5 py-2 text-[14px] font-semibold">
          Đăng nhập
        </Link>
      </header>

      <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 pb-16 pt-8 lg:grid-cols-[1fr_auto] lg:px-8 lg:pt-16">
        <div className="max-w-xl">
          <span className="inline-flex rounded-full bg-surface-container px-3 py-1 text-[13px] text-2nd">
            Miễn phí · Chạy trên trình duyệt
          </span>
          <h1 className="mt-6 text-[40px] font-bold leading-[1.08] tracking-tight sm:text-[56px]">
            Đi chơi chỗ đông người,
            <br />
            không ai bị lạc.
          </h1>
          <p className="mt-5 text-[18px] leading-relaxed text-2nd sm:text-[20px]">
            Tạo nhóm bằng QR, đi theo lộ trình nhiều điểm dừng và nhận cảnh báo khi có người tách nhóm. Vị trí chỉ chia sẻ trong
            buổi đi chơi và tự xoá sau 24 giờ.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/home" className="inline-flex h-[50px] items-center rounded-xl bg-lime px-6 text-[17px] font-semibold text-on-lime">
              Mở web app
            </Link>
            <Link
              href={`/s/${DEMO_CODE}`}
              className="inline-flex h-[50px] items-center gap-2 rounded-xl bg-surface-high px-6 text-[17px] font-semibold"
            >
              <Sym n="play_circle" className="text-[20px]" />
              Xem demo
            </Link>
          </div>
          <p className="mt-4 text-[13px] text-3rd">Không cần cài đặt. Thêm vào màn hình chính để dùng như app.</p>
        </div>
        <PhonePreview />
      </section>

      <section id="tinh-nang" className="mx-auto max-w-6xl px-5 pb-16 lg:px-8">
        <h2 className="text-[28px] font-bold sm:text-[32px]">Làm cho đúng một việc: không lạc nhau</h2>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {features.map((f) => (
            <div key={f.title} className="rounded-2xl bg-surface-container p-6">
              <Sym n={f.icon} className="text-[28px] text-lime" />
              <h3 className="mt-4 text-[18px] font-semibold">{f.title}</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-2nd">{f.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="rieng-tu" className="mx-auto max-w-6xl px-5 pb-20 lg:px-8">
        <div className="rounded-2xl bg-surface-container p-6 sm:p-8">
          <h2 className="text-[22px] font-semibold">Giới hạn của bản web, nói thẳng</h2>
          <p className="mt-3 max-w-3xl text-[15px] leading-relaxed text-2nd">
            Trình duyệt ngừng lấy vị trí khi bạn tắt màn hình. Vì vậy Tagalong có <b className="text-on-surface">chế độ bỏ túi</b> (giữ
            màn hình sáng với màn đen tiết kiệm pin), <b className="text-on-surface">ghi vị trí khi mất mạng rồi gửi bù</b>, và báo
            cho cả nhóm khi ai đó <b className="text-on-surface">đã thoát app</b> để không ai hiểu nhầm vị trí cũ là vị trí hiện tại.
          </p>
        </div>
      </section>

      <footer className="mx-auto max-w-6xl px-5 pb-10 text-[13px] text-3rd lg:px-8">
        © 2026 Tagalong · Dự án cá nhân của Vector Nguyễn ·{" "}
        <a className="underline" href="https://github.com/VectorNguyen/tagalong">
          GitHub
        </a>
      </footer>
    </main>
  );
}
