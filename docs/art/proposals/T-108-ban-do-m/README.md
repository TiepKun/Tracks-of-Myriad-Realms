# T-108 · Bản đồ M kiểu các tầng (Bản đồ Vạn Giới)

Tầng: codex:astra63, 2 lần gọi, không lên tầng. Theo T-092 C (các đảo chồng theo độ cao, bảng màu riêng từng giới), giấy da cuộn kem, mực nâu tím, không xanh dương. Cả hai ảnh viewBox 1600x1000. Vùng demo nổi bật: Trạm Giao Giới, Lối Rễ, Đường Mưa Ngược (đường nét đứt, đảo mờ), Bãi Đá Chỉ Phương, Đài Quan Sát. Bốn giới khác mờ, nhãn "Chưa mở". Có "Bạn ở đây", vùng khoanh nét đứt cho dấu mờ, ghim cho dấu rõ, Cờ Dấu Chân, chú giải, la bàn.
Lỗi nhãn đè của T-092 C đã sửa: không còn bảng màu sát đáy, không còn chữ phụ đè thân đảo, mọi nhãn nằm trong bảng nhãn nền kem cách nhau trên 12 px.

## A · Giấy da ấm vẽ tay (`a-ban-do-m.svg`, `a-ghi-chu.md`)
- Ưu: cuộn giấy hai đầu, nét vẽ tay mềm, hợp tinh thần T-084 A; nhãn gọn, đường nối cong rõ; chú giải bốn mục dễ đọc; file nhẹ (52 KB).
- Nhược: không cùng ngôn ngữ pixel với cảnh game; đảo vẽ nét mềm nên lệch hướng đã duyệt (T-091 v2 A); chữ chạy mượt, khác chữ pixel của HUD.

## B · Pixel 2.5D thu nhỏ (`b-ban-do-m.svg`, `b-ghi-chu.md`)
- Ưu: đảo là khối isometric 2:1 viền #3A2A3F, bóng 3 bậc, khớp cảnh game; cầu thang gỗ nối đảo, cờ, ghim, vòng dấu mờ đọc rõ; khung giấy pixel.
- Nhược: nhãn "Bản Giới" đứng lẻ giữa bản đồ (Bản Giới chính là hub Trạm, cần bỏ hoặc gắn vào Trạm); la bàn có chữ "B" thừa (Bắc) cần đổi thành chữ rõ nghĩa hoặc bỏ; file 237 KB.

## Ghép vào MapScreen
Cả hai SVG có id theo nút: `node-tram`, `node-loi-re`, `node-mua-nguoc`, `node-bai-da`, `node-dai`, `node-bien-treo` (ẩn mặc định), các lớp `layer-here`, `layer-zone-mo`, `layer-pin-ro`, `layer-flags`, `layer-legend`, `layer-dim-giois` và đường `edge-*`. Vùng bấm `hit-*`. Bảng ánh xạ tọa độ cũ 1000x460 sang viewBox mới và quy tắc bật tắt lớp theo trạng thái nằm trong `a-ghi-chu.md` và `b-ghi-chu.md`. Cờ Dấu Chân cần dữ liệu "đã tới" (MapModel hiện chưa có).

## Khuyến nghị: B
Người dùng đã chọn hướng pixel 2.5D, bản đồ nên cùng ngôn ngữ với cảnh. B đọc rõ, nhãn không đè. A là dự phòng nếu muốn bản đồ mềm, ấm hơn. Việc nhỏ trước khi dùng B: bỏ nhãn "Bản Giới" lẻ và sửa chữ "B" của la bàn.
