# T-106 · Môi trường pixel 2.5D · A

Hai cảnh là phối cảnh bố trí. Cạnh trên bên phải là hướng bắc. Mỗi cảnh dùng 18 × 18 ô minh họa, tương ứng khoảng 1,67 m/ô ở Trạm và 3,33 m/ô ở Lối Rễ. Quy đổi va chạm theo mét của vùng. Tính mỗi tuyến rào, cụm vách rễ hoặc màn mưa là một cụm cảnh.

## Khung hình và vật liệu

Dùng OrthographicCamera xoay 45°, nhìn xuống 30°. Render 352 × 228 rồi phóng nearest 4 lần, khóa tâm camera theo texel. Ô vuông trên mặt XZ chiếu thành hình thoi 16 × 8 texel. Đặt DirectionalLight phía trên trái theo camera. Lấy chênh lệch độ sâu và pháp tuyến ở bốn texel kề để vẽ viền ngoài #3A2A3F rộng một texel. Bỏ qua cạnh nội bộ của nền.

Dùng MeshToonMaterial với gradientMap 3 × 1, NearestFilter, không tạo mipmap. Để giữ đúng mã màu sau chiếu sáng, dùng onBeforeCompile tra bảng màu theo chỉ số vật liệu ở đỉnh và bậc sáng thay cho phép nhân màu mặc định. Xuất sRGB, tắt tone mapping. Ba cột lần lượt là sáng, giữa và tối.

| Nhóm | Sáng | Giữa | Tối |
|---|---|---|---|
| Cỏ | #D8EF91 | #A5D671 | #65AC70 |
| Đất | #FFE09B | #EDB778 | #975D49 |
| Đá | #FFF2D8 | #D9CFC6 | #665B71 |
| Gỗ | #FFD398 | #D79A61 | #754649 |
| Nấm | #FF9480 | #F66159 | #802F49 |

## Cách dựng

Mỗi ô dùng hai tam giác. Ghép các ô thành một BufferGeometry với UV riêng. Dùng atlas 128 × 128 chứa 16 mẫu 32 × 32, bốn biến thể cho mỗi chất nền, lấy mẫu nearest ở cả hai mức lọc. Chọn tông bằng chẵn lẻ của tổng hai tọa độ, chọn họa tiết theo vị trí cố định để camera di chuyển không làm cỏ nhấp nháy.

| Món | Hình học Three.js | Màu và chi tiết |
|---|---|---|
| Ô cỏ | PlaneGeometry | Cỏ, điểm hoa #FFF6D7 và bóng chân #416B59 |
| Ô đất | PlaneGeometry | Đất, sỏi #C88960 |
| Ô đá | PlaneGeometry | Đá, vân #ABA1AF |
| Ô cát | PlaneGeometry | Đất thiên sáng, hạt #EDB778 |
| Cây | 1 trụ 6 cạnh, 3 DodecahedronGeometry ép dẹt | Gỗ và cỏ |
| Nấm lớn | 1 trụ loe, 1 bán cầu 10 cạnh | Nấm, chân và đốm #FFF6D7 |
| Nấm nhỏ | 1 trụ, 1 bán cầu 6 cạnh | Nấm, mắt #3A2A3F |
| Đá lớn | 1 khối 12 mặt cắt đáy | Đá, sườn #ABA1AF |
| Đá nhỏ | 1 bát diện ép thấp | Đá |
| Đèn lồng | 3 hộp, 1 cầu 8 cạnh, đế đá | Gỗ, lõi #FFE465 và tua #E58352 |
| Hàng rào | 3 hộp đứng, 4 thanh ngang mỗi đoạn | Gỗ, cạnh #A96950 |
| Cổng đá | 2 trụ bậc, 7 khối nêm | Đá, khóa vòm #F9C353 |
| Cổng Rừng Mưa | Vòm đá, 4 cụm lá đa diện, dây rủ | Đá, cỏ, dấu #59BAA0 |
| Đài Dò Vết | 3 hộp đá, 2 trụ dẹt 16 cạnh đồng tâm | Đá, vành #F9C353, đĩa #59BAA0, kim #FFE465. Tách đĩa trên để xoay quanh Y |
| Đài Quan Sát | Vòm, đế bậc, 3 trụ lồng đồng trục | Đá, gỗ, ống #F9C353 và kính #59BAA0 |
| Nhà trạm | Hộp tường, 2 tầng mái chóp cụt, cột và cờ phẳng | Đất, gỗ, mái nhóm nấm, cờ #59BAA0 |
| Thùng gỗ | 1 hộp, 2 đai chéo | Gỗ, ván #A96950 |
| Rễ nổi | 2 TubeGeometry gấp khúc tiết diện 5 cạnh | Gỗ, sườn #A96950 |
| Mưa một ô | 2 mặt đứng lệch sâu, 1 mặt nền | Nền #48384F, vệt #FFFAEE, giọt #83CDED |
| Vách Mưa Ngược | 5 đoạn lặp và 2 trụ bậc | Đá, lõi trụ #FFE465, lớp sáng #FFFAEE mờ |
| Phiến ba vạch | 1 hộp vát, 3 rãnh trên mặt trái | Đá, rãnh #48384F |
| Bàn chăm pet | 3 hộp, đệm bán cầu, hộp cứu trợ | Gỗ, đệm #FF9480, hộp #59BAA0 |
| Điệp | Đầu đa diện, thân hộp, 2 chân, khăn | Da #FFE1BD, tóc #935943, áo #59BAA0, khăn #F9C353 |

## Đọc đường đi

- **Trạm 30 × 30 m.** Giữ trống giữa Điệp và cổng. Khi chưa có cờ tiến trình, bật collider ngang cửa và giữ khóa vòm tối. Khi có cờ, tắt collider và bật dấu sáng. Cờ trên mái chỉ để nhận diện nhà.
- **Lối Rễ 60 × 60 m.** Dành nhánh đông cho khám phá. Năm mô-đun rộng 5,4 m ghép thành 27 m, mỗi mô-đun là một ô riêng của vách. Tạo chiều sâu thị giác khoảng hai ô nền bằng hai lớp mưa và dải ướt. Chỉ dùng một collider mỏng chạy dọc tâm vách. Cuộn UV từ chân lên đỉnh, lệch pha giữa hai lớp, giữ đầu giọt đậm và đuôi trắng. Dùng mặt đơn, depthWrite tắt cho quầng sáng, vẽ sau vật đặc. Giữ vòm phía sau cao hơn màn mưa.
- **Bãi Đá Chỉ Phương.** Dùng phiến ba vạch ở đầu tuyến nhìn hướng về ống ngắm. Tờ mẫu chỉ mô tả đạo cụ.

## Ước lượng mỗi khung hình

Đếm mesh sau khi gộp phần tĩnh theo vật liệu và dùng InstancedMesh cho mẫu lặp. Mỗi mesh một vật liệu, một lượt vẽ, thêm một lượt viền kiêm phóng hình. Dùng bóng chân ghép chung, không có shadow map. Đây là dự toán, chưa đo bằng renderer.info.render.calls.

| Vùng | Nền, đảo và mây | Cụm tĩnh | Phần động và hiệu ứng | Tổng mesh | Draw call |
|---|---:|---:|---:|---:|---:|
| Trạm | 4 | 9–12 | 4–6 | 17–22 | 18–23 |
| Lối Rễ | 5 | 8–11 | 4–5 | 17–21 | 18–22 |
| Bãi Đá, giả định một cụm quan sát | 4 | 5–7 | 1–2 | 10–13 | 11–14 |

**Ưu điểm.** Khoảng trống cho thấy hướng đi và vùng tương tác. Mái đỏ, mặt đĩa và hai trụ sáng phân biệt các mốc ngay ở độ phân giải thấp. Mẫu lặp giảm số lượt vẽ.

**Hạn chế.** Nền xen kẽ dễ lộ tính lặp. Tán cây có thể che nhân vật nếu camera đổi góc. Mưa trong suốt khó đọc trên mây sáng và tăng số lần tô cùng điểm ảnh. Khi thử trên máy yếu, giữ vệt ướt và trụ, giảm lớp quầng trước.
