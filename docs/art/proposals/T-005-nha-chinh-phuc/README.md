# T-005 · Nhà Chinh Phục nam/nữ và bảng màu chung

Vòng 1, tầng `codex:sol61`. Camera đã chốt: 2.5D góc 3/4 cố định, nhìn xuống khoảng 50°, Three.js. Mặt bên trong ảnh chỉ để tham khảo.

## Tệp

- `palette.svg`: bảng màu chung (thế giới, UI, nhân vật) kèm hex và tỉ lệ 60/30/10.
- `a-*.svg`, `b-*.svg`, `c-*.svg`: mỗi phương án có `silhouette` (đen, nam + nữ, kèm 48 px), `color` (3/4 từ trên và mặt bên, 60/30/10, chú thích đặc điểm), `mini` (64 px trên nền rừng sáng).

## So sánh

| | A · Khăn Dài | B · Túi Dò Dấu | C · Mũ Rộng Vành |
|---|---|---|---|
| Đặc điểm từ trên cao | Dải khăn hồng san hô như đuôi | Túi tròn lớn, đĩa la bàn vàng | Vành mũ tím hoa cà tròn lớn, lông vũ vàng |
| Màu chủ đạo | Kem + lục non | Cam đào + nâu đất | Tím hoa cà + kem |
| Tính cách | Nhanh nhẹn, tò mò | Vững chãi, tỉ mỉ | Vui tươi, hay thử |
| Ưu | Thân mảnh, nhiều chuyển động phụ | Gắn thẳng với nghề dò dấu; tách nền tốt | Silhouette độc nhất từ trên; dễ nhận ở 64 px |
| Nhược | Mảnh, dễ lẫn nền lục | Nặng, che lưng khi lưng quay vào camera | Vành che mặt ở góc 50° |
| Chi phí đưa vào game | Trung bình: khăn cần xương phụ hoặc shader gió | Thấp: túi là khối cứng, gắn xương lưng | Thấp-trung bình: vành là đĩa phẳng, cần xử lý xuyên cây |

## Gần nhất và điểm khác biệt

Các nhân vật phiêu lưu anime thế giới mở nói chung hay dùng áo choàng ngắn, khăn và mũ. Điểm khác ở đây: dò dấu và chăm thú (la bàn dấu chân, túi thu dấu), bảng màu cam đào, hồng san hô, tím hoa cà thay cho xanh dương, và không dùng biểu tượng hay trang phục đặc trưng của game cụ thể nào. Chưa đối chiếu hình ảnh thật từng game; PM nên xem lại khi chốt.

## Hạn chế của vòng 1

Hình vẽ tay bằng SVG khá thô (khối cứng, tay chân góc cạnh); chỉ dùng để chọn hình khối và bảng màu, chưa phải mô hình cuối. Tỉ lệ cơ thể và khuôn mặt cần vòng sau.

## Khuyến nghị

**B · Túi Dò Dấu**: đọc rõ nhất ở camera 3/4 cao, gắn với nghề dò dấu và la bàn (chủ đề Cú La Bàn), cam đào tách khỏi rừng lục tốt. Dự phòng C nếu muốn silhouette nổi bật nhất; vành mũ phải xử lý che mặt. Ghép được: túi B + khăn ngắn A làm một đường nhấn hồng san hô.
