# T-108 · Bản đồ Vạn Giới trên giấy da

Nhúng trực tiếp a-ban-do-m.svg vào buildSvg trong src/ui/MapScreen.ts để truy cập các nhóm DOM. Giữ viewBox 0 0 1600 1000 và co đều hai chiều. Dùng mapModel(state) trong trace-model.ts làm nguồn trạng thái. Bảng dưới ánh xạ theo id vì các đảo đã đổi vị trí. Khung cũ trong đề là 1000 × 460, còn buildSvg hiện dùng 1000 × 470. Tọa độ LAYOUT giống nhau trong cả hai trường hợp.

| Nhóm | Vùng bấm | Tâm cũ | Tâm mới | Tâm bảng tên mới |
|---|---|---|---|---|
| node-tram | hit-tram | 120,370 | 335,684 | 335,794 |
| node-loi-re | hit-loi-re | 290,335 | 562,510 | 562,620 |
| node-mua-nguoc | hit-mua-nguoc | 430,190 | 814,355 | 814,465 |
| node-bai-da | hit-bai-da | 630,320 | 1040,569 | 1040,693 |
| node-dai | hit-dai | 810,140 | 1140,273 | 1140,383 |
| node-bien-treo | hit-bien-treo | 905,320 | 1370,616 | 1370,726 |

Gắn sự kiện vào nhóm [data-node] để cả bảng tên và hình đều nhận bấm. Mỗi hit-* là hình chữ nhật trong suốt 220 × 164. Khi dùng bàn phím, thêm role="button", tabindex="0", tên truy cập và xử lý Enter/Space cho nút đang hiện.

## Đồng bộ lớp

- edge-tram-loi-re và edge-bai-da-dai luôn liền nét trong demo.
- Khi chưa có FLAG_MO_LUONG_MUA, giữ opacity 0.62 cho node-mua-nguoc, 0.55 cho edge-loi-re-mua-nguoc và edge-mua-nguoc-bai-da. Khi dim chuyển thành false, đặt cả ba về 1 và bỏ stroke-dasharray trên path nét mực của hai đường. Khôi phục "9 12" khi dim.
- node-bien-treo và edge-dai-bien-treo mặc định display="none". Bỏ thuộc tính này khi model có Biển Treo sau FLAG_CHI_CONG_XONG. Khi reveal, có thể chạy hiệu ứng mở đường trên path nét mực.
- layer-here mặc định chỉ Trạm. Theo n.here, ẩn nếu không có vị trí. Với Lối Rễ, đặt tâm bảng ở (402,422) và xoay riêng mũi tên sang phải tại (502,422). Với Bãi Đá, đặt bảng trên vùng trống bên trái cụm đá, tâm (800,550), xoay riêng mũi tên sang phải và đặt tâm ở (900,550) để tránh ghim.
- Bản duyệt hiện cả hai dấu để so hình. Trong game chỉ hiện layer-zone-mo khi m.zone có giá trị và layer-pin-ro khi m.pin có giá trị. Khi chưa có dấu, ẩn cả hai. Giữ “Vùng dấu mờ” trên bản đồ và đưa tiến độ m.zone.label vào phần mô tả nếu cần.
- layer-flags chứa flag-tram, flag-loi-re, flag-mua-nguoc, flag-bai-da, flag-dai, flag-bien-treo. Mẫu giả định đã tới Trạm và Lối Rễ. Khi ghép, lấy giao giữa các nơi đã tới và các nút đang hiện. MapModel hiện chưa cung cấp lịch sử ghé thăm.
- layer-dim-giois giữ opacity 0.57 cho bốn giới chưa mở. layer-legend luôn hiện trong bản đầy đủ. Các biểu tượng lặp dùng defs và use, cần giữ cùng SVG.

## Chữ và màu

Arial, sans-serif, đậm 700. Cỡ theo px trong viewBox gồm tiêu đề 48, tên vùng và nút 22, vị trí 21, hai dấu 20, giới khóa 20 (sau co còn 18), chú giải 19 và la bàn 18. Giữ tối thiểu 12 px giữa các bảng. Dùng vàng cho Tiên, ngọc cho Linh, san hô cho Dị và đất nung cho Địa theo các mã được phép. Nét cong khử răng cưa theo phương án giấy vẽ tay.
