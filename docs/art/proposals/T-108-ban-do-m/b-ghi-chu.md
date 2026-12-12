# T-108 · Bản đồ Vạn Giới · Phương án B

## Ghép vào MapScreen.ts

Nhúng nội tuyến b-ban-do-m.svg thay phần vẽ trong buildSvg để truy cập được từng nhóm. Giữ defs và các liên kết xlink:href. Gắn lớp dct-map-svg vào SVG gốc, đặt width 100%, height auto và giữ viewBox 0 0 1600 1000. Dùng truy vấn trong phạm vi SVG. Nếu xuất hiện hai bản cùng lúc, thêm tiền tố riêng cho id và tham chiếu tương ứng trên bản sao.

Tọa độ là tâm mặt đảo, tính từ góc trên trái. Ánh xạ theo id vì tuyến đã đổi bố cục. Cột cũ theo khung thiết kế 1000×460. MapScreen.ts hiện đặt viewBox 1000×470 và dùng cùng tọa độ trong trace-model.ts.

| Nhóm | Vùng bấm | Tâm mới | Tâm cũ | Tâm nhãn mới |
|---|---|---|---|---|
| node-tram | hit-tram | 388,592 | 120,370 | 388,712 |
| node-loi-re | hit-loi-re | 600,444 | 290,335 | 600,340 |
| node-mua-nguoc | hit-mua-nguoc | 808,548 | 430,190 | 808,668 |
| node-bai-da | hit-bai-da | 1040,416 | 630,320 | 1040,536 |
| node-dai | hit-dai | 1248,264 | 810,140 | 1248,148 |
| node-bien-treo | hit-bien-treo | 1384,472 | 905,320 | 1384,592 |

Gắn sự kiện lên nhóm [data-node] để cả chữ và vùng trong suốt nhận bấm. Dùng role="button", tabindex="0" và xử lý Enter, Space khi có hành động. Với nút khóa, đặt aria-disabled và kiểm tra trạng thái trước khi thực thi.

## Trạng thái theo mapModel(state)

- edge-tram-loi-re và edge-bai-da-dai luôn hiện.
- Khi mua-nguoc.dim đúng, art-mua-nguoc có opacity 0.72. edge-loi-re-mua-nguoc và edge-mua-nguoc-bai-da có opacity 0.55 và stroke-dasharray="16 12". Khi mở luồng mưa, đặt cả ba opacity về 1 và bỏ stroke-dasharray trên hai nhóm đường.
- node-bien-treo và edge-dai-bien-treo có display="none". Bỏ thuộc tính này khi m.bienTreo đúng sau Chỉ Cổng. Khi chiếu cảnh mở cổng, áp hiệu ứng xuất hiện cho cả hai.
- layer-here mặc định translate(388 592). Đổi theo tâm mới của nút có here, ẩn nếu không có. Chữ nằm tại (0,−144), mũi tên tại (0,−80) trong nhóm. Khi chuyển sang nút khác, bố trí lại hai phần theo khoảng trống, nhất là Lối Rễ và Đài có tên phía trên. Có thể chuyển chữ vào bảng chú giải và chỉ giữ mũi tên trên đảo khi thiếu chỗ.
- Bản duyệt hiện đồng thời layer-zone-mo và layer-pin-ro để đối chiếu. Trong game, hiện layer-zone-mo khi có m.zone, hiện layer-pin-ro khi có m.pin. Ẩn cả hai nếu chưa dò hoặc đã hoàn thành. Giữ chữ “Vùng dấu mờ” trên bản đồ và dùng m.caption cho tiến độ manh mối.
- layer-flags chứa flag-tram, flag-loi-re, flag-mua-nguoc, flag-bai-da, flag-dai, flag-bien-treo. Bản mẫu giả định đã tới Trạm và Lối Rễ. MapModel hiện chưa có danh sách nơi đã tới. Truyền thêm tập id đã ghé và chỉ hiện cờ nếu nút cũng đang hiện.
- layer-dim-giois có opacity 0.62. realm-1 đến realm-4 lần lượt là Tiên, Linh, Địa, Dị. Khi mở riêng một giới, chuyển opacity xuống từng nhóm còn khóa và cập nhật nhãn. Màu đại diện vàng, ngọc, cam đất và san hô lấy từ bảng hex cho phép, thay các mã riêng ngoài bảng trong ảnh mẫu.
- layer-legend là chú giải tích hợp. Ẩn chú giải HTML trùng nội dung hoặc ẩn nhóm này khi dùng chú giải ngoài.

## Chữ và kiểm tra

Arial, sans-serif đậm. Cỡ theo đơn vị viewBox tại tỉ lệ 1:1 gồm tiêu đề 38 px, Bản Giới 26 px, tên nút, phương Bắc, vị trí và điểm gặp 20 px, vùng dấu mờ 19 px, giới khóa và chú giải 18 px. Bảng tên nút cao 44 px. Khi thu nhỏ, cỡ hiển thị bằng cỡ gốc nhân chiều rộng SVG chia 1600. Nên hỗ trợ phóng to trên màn hình nhỏ.

Kiểm XML bằng `xmllint --noout b-ban-do-m.svg`. Đã render trạng thái mặc định và bản hiện đủ sáu nút cùng cờ. Chưa ghép vào game.
