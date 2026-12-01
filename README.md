# Tagalong

Đi chơi chỗ đông người, không ai bị lạc.

Tagalong là app cho nhóm bạn đi chơi: tạo một phiên có thời hạn, vào nhóm bằng QR, thấy vị trí của nhau theo thời gian thực, đi theo lộ trình nhiều điểm dừng, nhận cảnh báo khi có người tách nhóm, nhắn tin trong nhóm và xem recap khi kết thúc. Dữ liệu vị trí tự xoá sau 24 giờ.

- Đặc tả yêu cầu: [docs/SRS.md](docs/SRS.md)
- Thiết kế: [Figma – page "v2 – iOS style"](https://www.figma.com/design/7Ap7I93q1pt6Vz74TBngbL)
- Kế hoạch: các issue theo milestone trong repo này

## Công nghệ dự kiến
Next.js + TypeScript (PWA) · Supabase (Auth, Postgres, Realtime) · MapLibre GL JS · Vercel

v1 là web app, mở bằng trình duyệt là dùng được. Trình duyệt ngừng lấy vị trí khi tắt màn hình, nên app có **chế độ bỏ túi** (giữ màn hình sáng với màn đen tiết kiệm pin), **ghi vị trí offline rồi gửi bù**, và báo trạng thái **"đã thoát app"** cho cả nhóm. Vị trí chạy nền thật sẽ làm sau bằng Capacitor.
