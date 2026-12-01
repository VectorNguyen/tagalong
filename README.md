# Tagalong

Đi chơi chỗ đông người, không ai bị lạc.

Tagalong là web app cho nhóm bạn đi chơi: tạo một phiên có thời hạn, vào nhóm bằng QR, thấy vị trí của nhau theo thời gian thực, đi theo lộ trình nhiều điểm dừng, nhận cảnh báo khi có người tách nhóm, nhắn tin trong nhóm và xem recap khi kết thúc. Dữ liệu vị trí tự xoá sau 24 giờ.

- Đặc tả yêu cầu: [docs/SRS.md](docs/SRS.md)
- Thiết kế: [Figma](https://www.figma.com/design/7Ap7I93q1pt6Vz74TBngbL) · [Stitch](https://stitch.google.com/projects/102428119747960531)
- Kế hoạch: issue và milestone trong repo này

## Thử ngay

Mở web app → **Xem demo**. Nhóm demo `482915` có 9 bạn mô phỏng đang đi theo lộ trình 4 điểm quanh phố đi bộ Nguyễn Huệ: có người tách nhóm (Lan), người mất sóng (Huy), người đã thoát app (Bảo), người pin yếu (Nhi). Không cần tài khoản, không cần máy chủ.

## Tính năng

| Mảng | Đã có |
|---|---|
| Phiên | Tạo nhóm (tên, giờ tự tắt ≤ 12 giờ, ngưỡng 50/100/200 m), mã 6 số + QR + link mời, phòng chờ realtime, tối đa 20 người, trưởng nhóm bắt đầu / kết thúc |
| Vị trí | `watchPosition`, tần suất gửi thích ứng (4 s khi di chuyển hoặc gần ngưỡng, 30 s khi đứng yên), trạng thái **Mất sóng** / **Đã thoát app**, gửi ngay khi mở lại trang, % pin, tạm ẩn vị trí |
| Không mạng | Ghi vị trí vào IndexedDB khi mất mạng, có mạng lại thì **gửi bù** theo lô |
| Bỏ túi | Giữ màn hình sáng (Wake Lock) với màn đen tiết kiệm pin, chạm hai lần để mở |
| Cảnh báo | Tâm nhóm = trung vị, vượt ngưỡng 30 s mới báo, không lặp trong 5 phút trừ khi xa thêm 100 m, bỏ qua người mất sóng; banner + thông báo trình duyệt, nút "Gọi về" làm rung máy |
| Lộ trình | Thêm điểm dừng bằng tìm kiếm địa điểm (OpenStreetMap), giờ hẹn, ghi chú, đổi thứ tự, **AI gợi ý lộ trình**; điểm đang tới, ai đã tới (bán kính 50 m), tự chuyển điểm khi 80% đã tới |
| Chat | Chat realtime, tin nhắn nhanh, tin nhắn hệ thống tự động |
| Recap | Replay đường đi, thống kê, link chia sẻ công khai `/r/<mã>` |
| PWA | Cài lên màn hình chính, icon, service worker |

## Chạy trên máy

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # unit test cho logic cảnh báo, điểm dừng, tần suất gửi
npm run lint && npm run typecheck && npm run build
```

Không có biến môi trường nào thì app chạy ở **chế độ demo**: nhóm và tin nhắn lưu trên trình duyệt, realtime chạy giữa các tab của cùng trình duyệt. Mở 2 tab cùng một nhóm để thử.

## Deploy lên Vercel

1. Vào [vercel.com/new](https://vercel.com/new), import repo `VectorNguyen/tagalong`, giữ cấu hình mặc định (Next.js) → Deploy. Bản demo chạy được ngay.
2. Để nhiều điện thoại thật dùng chung một nhóm, kết nối Supabase:
   1. Tạo project trên [supabase.com](https://supabase.com), mở **SQL Editor**, chạy [`supabase/migrations/0001_init.sql`](supabase/migrations/0001_init.sql).
   2. **Authentication → Sign In / Providers**: bật **Allow anonymous sign-ins** để mọi người vào nhóm chỉ bằng tên. **URL Configuration**: Site URL = `https://<tên-app>.vercel.app`, thêm `https://<tên-app>.vercel.app/**` vào Redirect URLs.
   3. Trong Vercel → Settings → Environment Variables: thêm `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (lấy ở Supabase → Project Settings → API Keys), rồi Redeploy.
   4. (Tuỳ chọn) Đăng nhập Google: bật provider Google trong Supabase với Client ID/Secret từ Google Cloud Console, rồi thêm `NEXT_PUBLIC_ENABLE_GOOGLE=1` trên Vercel.
3. (Tuỳ chọn) Thêm `ANTHROPIC_API_KEY` để bật AI gợi ý lộ trình thật; không có khoá thì trả về lộ trình mẫu.

## Cấu trúc

```
src/
  app/                  Next.js App Router: /, /login, /home, /create, /s/[code], /s/[code]/recap, /r/[code], /api/suggest-route
  components/           UI theo design system "Tagalong Dark Pulse"; live/ là màn hình trong phiên
  hooks/useLiveSession  Trung tâm của phiên: realtime, GPS, gửi bù, cảnh báo, điểm dừng, demo
  lib/                  Logic thuần (geo, separation, stops, adaptive) + test, Supabase, realtime, IndexedDB
supabase/migrations/    Schema, RLS, job xoá dữ liệu sau 24 giờ
```

## Giới hạn đã biết

- **Trình duyệt ngừng lấy vị trí khi tắt màn hình.** Chế độ bỏ túi, gửi bù và trạng thái "đã thoát app" là cách xử lý trong v1; vị trí chạy nền thật sẽ làm sau bằng Capacitor (issue #36).
- Thông báo đẩy khi trang đã đóng (Web Push từ máy chủ) chưa làm; hiện thông báo chạy khi trang còn mở. iPhone cần "Thêm vào màn hình chính".
- Kênh realtime đang là kênh broadcast công khai theo mã nhóm; ai có mã đều nghe được. Chuyển sang kênh riêng tư có RLS là việc tiếp theo.
- Bản đồ nền dùng CARTO Dark Matter (miễn phí, cần ghi nguồn); dữ liệu địa điểm từ OpenStreetMap qua Photon.
