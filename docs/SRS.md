# Tagalong — Đặc tả yêu cầu phần mềm (SRS)

> Phiên bản 0.2 (bản nháp) · 01/12/2026 · Tác giả: Vector Nguyễn
> Thay đổi so với 0.1: v1 chỉ làm **web app trên Vercel**; bỏ app Android khỏi v1 (chuyển sang giai đoạn sau với Capacitor); thêm chế độ bỏ túi, ghi vị trí offline và trạng thái "đã thoát app".
> Thiết kế: [Figma – page "v2 – iOS style"](https://www.figma.com/design/7Ap7I93q1pt6Vz74TBngbL)

---

## 1. Giới thiệu

### 1.1 Mục đích
Tài liệu mô tả các yêu cầu chức năng và phi chức năng cho phiên bản đầu (v1) của **Tagalong**, một ứng dụng giúp một nhóm bạn đi chơi ở nơi đông người không bị lạc nhau. Tài liệu dùng để lên kế hoạch phát triển, viết issue và làm căn cứ kiểm thử.

### 1.2 Phạm vi sản phẩm
Tagalong cho phép một nhóm (tối đa 20 người) tạo một **phiên đi chơi** có thời hạn, theo dõi vị trí của nhau theo thời gian thực, đi theo một **lộ trình nhiều điểm dừng** đã lên kế hoạch trước, nhận **cảnh báo khi có người tách nhóm**, nhắn tin trong nhóm, và xem **recap** khi kết thúc. Dữ liệu vị trí chỉ tồn tại trong phiên và tự xoá sau 24 giờ.

Sản phẩm v1 là **một web app** (Next.js, deploy trên Vercel), dùng trên trình duyệt điện thoại và máy tính, cài được lên màn hình chính dưới dạng PWA. Không cần tải từ Google Play hay App Store.

Giới hạn đã biết của nền tảng web: trình duyệt **ngừng lấy vị trí khi tắt màn hình hoặc chuyển sang app khác**. v1 xử lý giới hạn này bằng chế độ bỏ túi, ghi vị trí offline và trạng thái "đã thoát app" (mục 3.3). Vị trí chạy nền thật sẽ làm ở giai đoạn sau bằng cách đóng gói chính web app thành app Android với Capacitor (mục 7).

### 1.3 Định nghĩa
| Thuật ngữ | Ý nghĩa |
|---|---|
| Phiên (session) | Một buổi đi chơi có giờ bắt đầu, giờ kết thúc, mã tham gia và danh sách thành viên |
| Trưởng nhóm | Người tạo phiên, có quyền quản lý phiên |
| Lộ trình | Danh sách có thứ tự các điểm dừng của phiên |
| Điểm dừng | Một địa điểm trong lộ trình, có giờ hẹn và ghi chú |
| Điểm đang tới | Điểm dừng đầu tiên chưa hoàn thành; là điểm tập trung mặc định khi có người lạc |
| Tâm nhóm | Trung vị toạ độ của các thành viên đang online, dùng để tính khoảng cách tách nhóm |
| Mất sóng (stale) | Thành viên không gửi được vị trí mới trong hơn 60 giây mà không báo thoát app |
| Đã thoát app | Thành viên tắt màn hình hoặc rời trang; trình duyệt đã báo trước khi ngừng gửi vị trí |
| Chế độ bỏ túi | Màn hình đen tối giản, giữ màn hình sáng để trình duyệt tiếp tục lấy vị trí khi điện thoại trong túi |
| Gửi bù | Gửi lên server các vị trí đã ghi trên máy trong lúc mất mạng |
| Recap | Bản tổng kết sau phiên: replay đường đi, thống kê |

---

## 2. Mô tả tổng quan

### 2.1 Bối cảnh
Các ứng dụng chia sẻ vị trí hiện có (Find My, Google Maps, Bump, Zalo) phục vụ việc chia sẻ **lâu dài với bạn thân** và yêu cầu kết bạn/tài khoản. Tagalong tập trung vào **một buổi đi chơi cụ thể**: vào nhóm nhanh bằng QR, chia sẻ tạm thời, xoay quanh lộ trình và việc không lạc nhau.

### 2.2 Nhóm người dùng
| Nhóm | Mô tả | Nhu cầu chính |
|---|---|---|
| Trưởng nhóm | Người tổ chức buổi đi chơi | Lên lộ trình, mời người, điểm danh, đổi điểm tập trung |
| Thành viên | Bạn bè trong nhóm | Vào nhóm nhanh, thấy mọi người, biết điểm tiếp theo |
| Người xem | Người không trong nhóm (bố mẹ, người đến muộn) | Xem nhóm qua link web, không cần cài app |

### 2.3 Ràng buộc
- C-01: Trình duyệt không cho web lấy vị trí khi tắt màn hình hoặc chạy nền; Service Worker không truy cập được GPS.
- C-05: Thông báo đẩy trên web: Android Chrome hỗ trợ; iPhone chỉ nhận khi người dùng đã thêm web app vào màn hình chính.
- C-06: Vercel không giữ kết nối WebSocket lâu dài; phần realtime dùng Supabase Realtime.
- C-02: Dùng gói miễn phí của Supabase ở giai đoạn đầu (giới hạn kết nối realtime đồng thời và số tin nhắn mỗi tháng).
- C-03: Một người phát triển, thời gian dự kiến 8–10 tuần.
- C-04: Giao diện tiếng Việt là chính.

### 2.4 Giả định
- A-01: Người dùng có tài khoản Google.
- A-02: Thành viên cấp quyền vị trí trong suốt phiên.
- A-03: Phần lớn phiên kéo dài dưới 6 giờ và có dưới 15 người.
- A-04: Trong lúc di chuyển, người dùng sẵn sàng để trang mở (bình thường hoặc ở chế độ bỏ túi).

### 2.5 Công nghệ dự kiến
Next.js (App Router, TypeScript) · PWA (manifest, Service Worker) · Supabase (Auth, Postgres, Realtime Broadcast/Presence, Edge Functions, pg_cron) · MapLibre GL JS · Geolocation API, Screen Wake Lock API, Page Visibility API, IndexedDB, Background Sync, Web Push · Địa điểm: API tìm kiếm địa điểm · AI: LLM API qua Edge Function · Deploy: Vercel. Giai đoạn sau: Capacitor cho app Android.

---

## 3. Yêu cầu chức năng

Mức ưu tiên theo MoSCoW: **M** = Must (bắt buộc cho v1), **S** = Should, **C** = Could.

### 3.1 Xác thực (AUTH)
| ID | Yêu cầu | Ưu tiên | Màn hình |
|---|---|---|---|
| FR-AUTH-01 | Người dùng đăng nhập bằng Google | M | 01 |
| FR-AUTH-02 | Hệ thống lấy tên hiển thị và ảnh đại diện từ tài khoản, không bắt nhập lại khi vào nhóm | M | 01 |
| FR-AUTH-03 | Người dùng đăng xuất và xoá dữ liệu cục bộ | M | 02 |
| FR-AUTH-04 | Đăng nhập bằng Apple (bắt buộc khi phát hành iOS) | C | 01 |

**Tiêu chí chấp nhận FR-AUTH-02:** sau khi đăng nhập, tham gia một phiên bằng mã thì danh sách thành viên hiển thị đúng tên và ảnh Google của người dùng, không có bước nhập tên.

### 3.2 Phiên đi chơi (SES)
| ID | Yêu cầu | Ưu tiên | Màn hình |
|---|---|---|---|
| FR-SES-01 | Trưởng nhóm tạo phiên với: tên, giờ kết thúc (tối đa 12 giờ kể từ lúc tạo), ngưỡng cảnh báo 50/100/200 m | M | 03 |
| FR-SES-02 | Hệ thống sinh mã 6 số duy nhất trong các phiên đang hoạt động, mã QR và link mời | M | 04 |
| FR-SES-03 | Người dùng tham gia bằng quét QR, nhập mã 6 số hoặc mở link | M | 02, 04 |
| FR-SES-04 | Một phiên có tối đa 20 thành viên; người thứ 21 nhận thông báo "Nhóm đã đủ" | M | 04 |
| FR-SES-05 | Phòng chờ hiển thị thành viên đã vào theo thời gian thực | M | 04 |
| FR-SES-06 | Trưởng nhóm bắt đầu phiên, kết thúc phiên sớm, xoá thành viên | M | 04, 05 |
| FR-SES-07 | Phiên tự kết thúc khi đến giờ kết thúc; mọi thiết bị ngừng gửi vị trí | M | — |
| FR-SES-08 | Thành viên rời phiên bất kỳ lúc nào | M | 05 |

### 3.3 Vị trí (LOC)
| ID | Yêu cầu | Ưu tiên | Màn hình |
|---|---|---|---|
| FR-LOC-01 | Khi trang mở, theo dõi vị trí bằng `watchPosition` và gửi lên kênh realtime của phiên | M | 05 |
| FR-LOC-02 | **Chế độ bỏ túi**: giữ màn hình sáng bằng Screen Wake Lock, hiển thị màn đen tối giản ("Đang chia sẻ vị trí · chạm để mở") để tiếp tục lấy vị trí và tiết kiệm pin trên màn OLED; tự đề nghị bật khi phiên bắt đầu | M | 05c |
| FR-LOC-03 | Tần suất gửi thích ứng: 3–5 s khi đang di chuyển hoặc cách tâm nhóm quá 70% ngưỡng; 30 s khi đứng yên | S | — |
| FR-LOC-04 | Bản đồ hiển thị avatar từng thành viên theo màu riêng; vị trí của mình có viền lime | M | 05 |
| FR-LOC-05 | Thành viên không cập nhật quá 60 s hiển thị mờ kèm nhãn "Mất sóng · X ph trước" tại vị trí cuối cùng | M | 05 |
| FR-LOC-06 | Hiển thị vòng sai số GPS khi độ chính xác kém hơn 30 m | S | 05 |
| FR-LOC-07 | Hiển thị vệt đường 15 phút gần nhất của mỗi người (mờ), vệt của người đang chọn đậm | S | 05 |
| FR-LOC-08 | Danh sách thành viên sắp theo khoảng cách tới mình, xa nhất ở trên, kèm % pin; cảnh báo pin dưới 20% | M | 05 |
| FR-LOC-09 | Thành viên có thể "tạm ẩn" vị trí; cả nhóm thấy trạng thái tạm ẩn | S | 05 |
| FR-LOC-10 | Khi mất mạng, ghi từng vị trí (kèm thời điểm) vào IndexedDB; có mạng lại thì gửi bù theo lô, giữ đúng thứ tự thời gian; trên trình duyệt hỗ trợ, dùng Background Sync để gửi bù cả khi đã đóng tab | M | — |
| FR-LOC-11 | Khi trang bị ẩn (`visibilitychange`), gửi trạng thái "đã thoát app"; người khác thấy nhãn "Đã thoát app · X ph trước", phân biệt với "Mất sóng" | M | 05 |
| FR-LOC-12 | Khi trang hiện lại, lấy và gửi vị trí ngay lập tức, không chờ chu kỳ tiếp theo | M | — |

### 3.4 Cảnh báo tách nhóm (ALR)
| ID | Yêu cầu | Ưu tiên | Màn hình |
|---|---|---|---|
| FR-ALR-01 | Khi khoảng cách từ một thành viên tới tâm nhóm vượt ngưỡng liên tục 30 s, cả nhóm nhận cảnh báo (banner trong trang + Web Push nếu đã cho phép). Việc tính toán chạy trên máy của các thành viên đang mở trang; chỉ một máy (trưởng nhóm, hoặc người vào sớm nhất đang online) phát sự kiện để tránh trùng | M | 06 |
| FR-ALR-02 | Người bị tách nhận thông báo riêng kèm hướng về điểm đang tới (nếu trang đang mở hoặc đã bật Web Push) | M | 06 |
| FR-ALR-03 | Từ cảnh báo: chỉ đường tới người đó, gọi điện, "gọi về" (rung máy người đó) | S | 06 |
| FR-ALR-04 | Không gửi lại cảnh báo cho cùng một người trong 5 phút, trừ khi khoảng cách tăng thêm 100 m | M | — |
| FR-ALR-05 | Thành viên đang mất sóng hoặc đã thoát app không kích hoạt cảnh báo tách nhóm (tránh báo sai) | M | — |
| FR-ALR-06 | Xin quyền Web Push sau khi người dùng vào phiên lần đầu, kèm hướng dẫn "Thêm vào màn hình chính" cho iPhone | S | 04 |

### 3.5 Lộ trình nhiều điểm dừng (ROUTE)
| ID | Yêu cầu | Ưu tiên | Màn hình |
|---|---|---|---|
| FR-ROUTE-01 | Trưởng nhóm tạo lộ trình từ 1 đến 10 điểm dừng, trước hoặc trong phiên | M | 03, 03a |
| FR-ROUTE-02 | Thêm điểm dừng bằng tìm kiếm địa điểm, kèm giờ hẹn và ghi chú | M | 03b |
| FR-ROUTE-03 | Đổi thứ tự điểm dừng bằng kéo thả; xoá điểm dừng | M | 03a |
| FR-ROUTE-04 | Bản đồ hiển thị các điểm dừng đánh số, nối bằng nét đứt, với trạng thái Đã qua / Đang tới / Sắp tới | M | 03a, 05 |
| FR-ROUTE-05 | Điểm đang tới là điểm tập trung mặc định khi có người lạc | M | 06, 07 |
| FR-ROUTE-06 | Một thành viên được tính "đã tới" khi ở trong bán kính 50 m của điểm dừng | M | 07 |
| FR-ROUTE-07 | Tự chuyển sang điểm tiếp theo khi ≥ 80% thành viên online đã tới; trưởng nhóm cũng chuyển thủ công được | S | 07 |
| FR-ROUTE-08 | Màn điểm dừng hiển thị số người đã tới, ai còn thiếu, điểm tiếp theo | M | 07 |
| FR-ROUTE-09 | Nhắc cả nhóm 10 phút trước giờ hẹn của điểm tiếp theo | C | — |

### 3.6 AI gợi ý lộ trình (AI)
| ID | Yêu cầu | Ưu tiên | Màn hình |
|---|---|---|---|
| FR-AI-01 | Người dùng mô tả buổi đi chơi bằng một câu (khu vực, số người, ngân sách, sở thích, giờ bắt đầu) | S | 03c |
| FR-AI-02 | Hệ thống đề xuất 3–5 điểm dừng có giờ hẹn hợp lý và lý do ngắn cho từng điểm | S | 03c |
| FR-AI-03 | Người dùng sửa, xoá, đổi thứ tự đề xuất trước khi lưu vào lộ trình; không có gì được lưu tự động | S | 03c |
| FR-AI-04 | Giới hạn 10 lượt gợi ý mỗi người mỗi ngày | S | — |

### 3.7 Chat nhóm (CHAT)
| ID | Yêu cầu | Ưu tiên | Màn hình |
|---|---|---|---|
| FR-CHAT-01 | Mỗi phiên có một phòng chat văn bản theo thời gian thực | M | 05b |
| FR-CHAT-02 | Tin nhắn nhanh một chạm: "Đợi tui 5 phút", "Tui ở cổng chính", "Đi tiếp đi", "Tui ổn" | M | 05b |
| FR-CHAT-03 | Tin nhắn hệ thống tự động: tách nhóm, đã tới điểm dừng, đổi điểm tập trung, thành viên vào/rời | S | 05b |
| FR-CHAT-04 | Chạm tên người gửi để xem vị trí người đó trên bản đồ | C | 05b |
| FR-CHAT-05 | Tin nhắn bị xoá cùng dữ liệu phiên | M | — |

### 3.8 Điểm danh (ROLL)
| ID | Yêu cầu | Ưu tiên | Màn hình |
|---|---|---|---|
| FR-ROLL-01 | Trưởng nhóm phát lệnh điểm danh; mọi người nhận thông báo và bấm "Có mặt" | S | 05 |
| FR-ROLL-02 | Hiển thị ai đã và chưa điểm danh; người chưa điểm danh được làm nổi trên bản đồ | S | 05 |

### 3.9 Recap (REC)
| ID | Yêu cầu | Ưu tiên | Màn hình |
|---|---|---|---|
| FR-REC-01 | Khi phiên kết thúc, tạo recap: replay đường đi, các điểm dừng, thống kê (quãng đường, thời gian, số điểm dừng, số lần tách nhóm) | M | 08 |
| FR-REC-02 | Recap có link web công khai (chỉ xem) để chia sẻ; không chứa toạ độ thô | S | 08 |
| FR-REC-03 | Xuất video replay | C | 08 |

### 3.10 Web (WEB)
| ID | Yêu cầu | Ưu tiên | Màn hình |
|---|---|---|---|
| FR-WEB-01 | Trang giới thiệu (landing) có demo, nút mở web app và hướng dẫn thêm vào màn hình chính | M | W1 |
| FR-WEB-02 | Người chưa đăng nhập mở link mời: xem bản đồ nhóm ở chế độ chỉ xem, có nút "Tham gia nhóm" | S | W2 |
| FR-WEB-03 | Giao diện responsive: điện thoại theo màn 01–08, máy tính có bố cục sidebar + bản đồ (lên lộ trình thoải mái hơn) | S | 03a, W2 |
| FR-WEB-04 | PWA: có manifest, icon, cài được lên màn hình chính, mở toàn màn hình | M | — |

### 3.11 Dữ liệu và quyền riêng tư (PRIV)
| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-PRIV-01 | Trước khi xin quyền vị trí, hiển thị màn giải thích: dùng để làm gì, chỉ trong phiên, tự xoá sau 24 giờ | M |
| FR-PRIV-02 | Toạ độ, vệt đường và tin nhắn của phiên bị xoá vĩnh viễn 24 giờ sau khi phiên kết thúc | M |
| FR-PRIV-03 | Chỉ thành viên của phiên đọc được vị trí và tin nhắn của phiên (Row Level Security) | M |
| FR-PRIV-04 | Người dùng xoá tài khoản và toàn bộ dữ liệu của mình | S |

---

## 4. Yêu cầu phi chức năng

| ID | Loại | Yêu cầu | Cách đo |
|---|---|---|---|
| NFR-01 | Hiệu năng | Vị trí mới hiển thị trên máy người khác trong ≤ 2 s (p95) trên mạng 4G | Log thời gian gửi/nhận trong buổi test thực tế |
| NFR-02 | Pin | Ở chế độ bỏ túi, tiêu tốn ≤ 12% pin mỗi giờ trên máy Android tầm trung màn OLED (mục tiêu ban đầu, điều chỉnh sau khi đo) | Đo 2 giờ ở phố đi bộ Nguyễn Huệ |
| NFR-03 | Khả dụng | Màn bản đồ mở trong ≤ 3 s sau khi vào phiên trên 4G; Lighthouse PWA đạt yêu cầu cài đặt | Đo trên thiết bị thật, Lighthouse |
| NFR-04 | Chịu lỗi | Mất mạng ≤ 10 phút (trang vẫn mở) không làm mất điểm vị trí nào; tự kết nối lại và gửi bù | Bật/tắt chế độ máy bay khi test, so số điểm ghi và số điểm lên server |
| NFR-05 | Quy mô | Hỗ trợ đồng thời ít nhất 10 phiên × 10 người trong gói miễn phí | Tính toán theo giới hạn realtime |
| NFR-06 | Bảo mật | Mọi kết nối dùng HTTPS/WSS; khoá bí mật chỉ nằm ở Edge Function | Review mã |
| NFR-07 | Dễ dùng | Người mới vào được nhóm trong ≤ 30 s kể từ khi quét QR; vùng chạm tối thiểu 44×44 | Test với 5 người chưa dùng |
| NFR-08 | Giao diện | Theo hệ thống thiết kế v2 (nền tối, mỗi màn tối đa một khối lime) | Đối chiếu Figma |
| NFR-09 | Chất lượng mã | TypeScript strict, ESLint, test đơn vị cho logic tính khoảng cách/cảnh báo/chuyển điểm dừng | CI chạy trên mỗi PR |

---

## 5. Mô hình dữ liệu (sơ bộ)

```
profiles      (id, display_name, avatar_url, created_at)
sessions      (id, name, join_code, owner_id, alert_radius_m, starts_at, ends_at, status, created_at)
members       (session_id, user_id, color, role, joined_at, left_at, hidden, app_state[active|left_app], last_seen_at)
stops         (id, session_id, position, name, lat, lng, planned_at, note, status, arrived_at)
locations     (id, session_id, user_id, lat, lng, accuracy_m, battery_pct, recorded_at, source[live|backfill])   -- xoá sau 24h
messages      (id, session_id, user_id, kind[text|quick|system], body, created_at)       -- xoá sau 24h
recaps        (session_id, share_slug, stats_json, path_summary_json, created_at)        -- không chứa toạ độ thô
```

- Vị trí realtime đi qua **Realtime Broadcast** (không ghi DB mỗi lần); DB chỉ lưu mẫu thưa (mỗi 30 s) để vẽ vệt và recap.
- Việc xoá dữ liệu sau 24 giờ chạy bằng job định kỳ (pg_cron).

---

## 6. Luồng chính

**UC-01 Tạo phiên và mời bạn:** Đăng nhập → Tạo nhóm → nhập tên, giờ kết thúc, ngưỡng → (tuỳ chọn) lên lộ trình → Tạo → Phòng chờ hiện QR/mã → bạn bè quét → Bắt đầu.

**UC-02 Đi theo lộ trình:** Bản đồ hiển thị điểm đang tới → thành viên tới trong bán kính 50 m → khi đủ 80% → tự chuyển điểm tiếp theo → tin nhắn hệ thống báo cả nhóm.

**UC-03 Có người tách nhóm:** Lan cách tâm nhóm 150 m trong 30 s → cả nhóm nhận banner → Lan nhận hướng về điểm đang tới → một người bấm "Chỉ đường" hoặc "Gọi" → Lan quay lại trong ngưỡng → cảnh báo tự tắt.

**UC-04 Kết thúc:** Hết giờ hoặc trưởng nhóm kết thúc → recap → chia sẻ link → sau 24 giờ dữ liệu vị trí và chat bị xoá.

---

## 7. Ngoài phạm vi v1
- **Vị trí khi tắt màn hình / chạy nền.** Giai đoạn sau: đóng gói web app thành app Android bằng Capacitor, thêm plugin vị trí chạy nền; dùng lại toàn bộ mã React.
- Ứng dụng trên Google Play và App Store.
- Đăng nhập Zalo.
- Bluetooth để nhận biết người ở gần khi mất mạng.
- Gửi ảnh, thả cảm xúc, trạng thái "đã xem" trong chat.
- Chia tiền theo chuyến, album ảnh check-in, nút SOS.
- Chế độ dẫn tour/trường học trên 20 người.

---

## 8. Truy vết màn hình (Figma, page "v2 – iOS style")
| Màn | Yêu cầu liên quan |
|---|---|
| 01 Đăng nhập | FR-AUTH-01..04 |
| 02 Trang chủ | FR-SES-03, FR-AUTH-03 |
| 03 Tạo nhóm | FR-SES-01, FR-ROUTE-01 |
| 03a Lên lộ trình | FR-ROUTE-01, 03, 04 |
| 03b Thêm điểm dừng | FR-ROUTE-02 |
| 03c AI gợi ý lộ trình | FR-AI-01..03 |
| 04 Phòng chờ | FR-SES-02..06 |
| 05 Bản đồ nhóm | FR-LOC-*, FR-ROLL-*, FR-ROUTE-04 |
| 05b Chat nhóm | FR-CHAT-* |
| 05c Chế độ bỏ túi | FR-LOC-02 |
| 06 Cảnh báo tách nhóm | FR-ALR-* |
| 07 Điểm dừng đang tới | FR-ROUTE-05..08 |
| 08 Recap | FR-REC-* |
| W1 Landing web, W2 Xem qua link | FR-WEB-* |
