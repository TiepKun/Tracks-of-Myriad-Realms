# T-106 · Môi trường pixel 2.5D (Trạm Giao Giới, Lối Rễ / Rừng Mưa Ngược)

Tầng: codex:astra63, 2 lần gọi (mỗi phương án một lần), không lên tầng. Theo T-102 A "Sáng trong", hướng T-091 v2 A (3D lọc pixel, lưới hình thoi 2:1, camera xoay 45 độ hạ 30 độ, ánh sáng trên-trái). Mỗi phương án có 3 ảnh (Trạm, Lối Rễ, tờ đạo cụ và ô đất) và ghi chú dựng Three.js.

## A · Thoáng
Ảnh: `a-tram-giao-gioi.svg`, `a-loi-re.svg`, `a-dao-cu-o-dat.svg`, `a-ghi-chu.md`.
- Ưu: lưới hình thoi đọc rất rõ (cỏ hai tông xen kẽ kiểu bàn cờ nhẹ, lối cát ô vuông); mỗi cảnh ít vật, dễ đọc ở camera game; vách mưa ngược là tấm mỏng có hai trụ đá, đứng riêng nên là vật chắn rõ; ít mesh nhất.
- Nhược: Lối Rễ chưa giống "rừng" (4 cây, hai vách rễ tượng trưng); vệt nền dưới chân vách mưa còn nhạt; tờ đạo cụ chỉ vẽ một ô mẫu cho mỗi loại ô đất, chưa đủ 2x2.

## B · Dày
Ảnh: `b-tram-giao-gioi.svg`, `b-loi-re.svg`, `b-dao-cu-o-dat.svg`, `b-ghi-chu.md`.
- Ưu: đúng không khí Rừng Mưa Ngược (cây chồng lớp, nấm lớn, rễ nổi, đèn lồng, hoa, đảo nhỏ trôi quanh); Trạm có rào quanh, Điệp, bàn chăm pet, Đài Dò Vết; vách mưa dày hơn với dải sáng và vệt đất ướt dưới chân; cổng Rừng Mưa có cánh gỗ.
- Nhược: nhiều vật hơn nên dễ che nhân vật (cần OcclusionFader làm mờ nhiều hơn); nhiều mesh và nhiều instance cần gộp; lối đi kém nổi hơn A; vài nhãn trên tờ đạo cụ chạm chân vòm cổng ("Cổng đá", "Cổng Rừng Mưa").

## Chi phí đưa vào game
Xem hai file ghi chú: bảng hình học Three.js và MeshToon cho từng đạo cụ, ô đất dùng atlas nhỏ lọc nearest (A: 128x128, 16 mẫu 32x32 chọn theo chẵn lẻ), viền 1 texel #3A2A3F bằng hậu xử lý theo độ sâu và pháp tuyến, ước lượng mesh cho từng vùng. Dùng InstancedMesh cho cây, nấm, đá, rào.

## Khuyến nghị: A làm nền, lấy từ B độ dày cho Lối Rễ
Chọn A cho Trạm Giao Giới (đọc rõ, nhẹ) và cho khung ô đất/vách mưa. Dùng B làm mục tiêu cho Lối Rễ khi cần rừng dày: thêm cây và rễ theo từng đợt, giữ lối đi và vách mưa rõ như B. Nếu chỉ chọn một, chọn A vì lưới và vật chắn đọc rõ hơn và rủi ro hiệu năng nhỏ nhất.
Việc cần sửa nếu chọn: tăng vệt nền và halo vách mưa ở A; sửa nhãn đè chân vòm ở tờ B.
