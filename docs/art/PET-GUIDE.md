# Hướng dẫn thiết kế pet

Đề bài chung cho `@artist` và Codex khi thiết kế pet, và tiêu chí PM dùng để duyệt. Dashboard hiển thị file này. Camera đã chốt (T-001, 2026-12-11): **2.5D góc 3/4 nhìn từ trên, cố định**. Mọi phương án phải đọc được ở góc này; mặt bên chỉ để tham khảo.

## 1. Đọc được từ xa

- Thử silhouette: tô đen toàn bộ, thu nhỏ còn 48 px. Vẫn phải nhận ra loài, và bốn pet demo đặt cạnh nhau không nhầm nhau.
- Ba cỡ phải đẹp: biểu tượng HUD 64 px, trên sân combat khoảng 120–180 px chiều cao ở màn 1080p, ngoài thế giới khi đi theo khoảng 60–90 px.
- Tối đa ba khối lớn (đầu, thân, đặc điểm chính). Không có chi tiết mảnh hơn 2 px ở cỡ 64 px.

## 2. Một đặc điểm chính gắn với kỹ năng

Mỗi pet có một đặc điểm chiếm 30–40% khối hình, nhìn thấy rõ từ phía trên, và gắn với kỹ năng mở đường hoặc vai trò trong trận. Đặt nó ở nửa trên hoặc mặt trước, vì camera 3/4 ít thấy phần bụng.

| Pet | Đặc điểm chính | Kỹ năng gắn với nó | Hình khối gợi ý | Cỡ so với Nhà Chinh Phục |
|---|---|---|---|---|
| Nấm Ô | Nhím có tán nấm giữ giọt mưa bên dưới | Che Mưa, Tán Che | Tròn, mềm: hiền, bảo vệ | khoảng 0,5 |
| Ốc Bậc Thang | Vỏ tách thành từng bậc | Dựng Bậc (lối tắt) | Bậc, góc vuông: vững, xây dựng | khoảng 0,6 |
| Cú La Bàn | Kim nổi xoay trước ngực | Tìm dấu, đọc chu kỳ cổng | Tam giác, cánh nhọn: nhanh, sắc | khoảng 0,8 |
| Bọ Đèn | Đèn phát sáng | Pet mượn, hỗ trợ | Giọt nước, nhỏ gọn | khoảng 0,4 |

## 3. Màu

**Định hướng chung (người dùng chốt 2026-12-11):** màu tươi sáng, rực rỡ, phong cách anime fantasy thế giới mở. Chỉ lấy tinh thần của dòng game anime thế giới mở nổi tiếng (trời trong, màu bão hòa vừa, viền sạch, đổ bóng cel 2–3 tông), không sao chép nhân vật, trang phục, biểu tượng hay bảng màu nhận diện của game nào. **Tránh tông xanh dương làm chủ đạo**: xanh dương chỉ được làm màu phụ hoặc nhấn, không quá 20% diện tích một thiết kế hay một cảnh. Ưu tiên lục non, vàng nắng, cam đào, hồng san hô, tím hoa cà, kem.

- Tỉ lệ 60/30/10: màu chủ đạo, màu phụ, màu nhấn. Màu nhấn dành cho đặc điểm chính.
- Bốn pet demo có màu chủ đạo cách xa nhau trên vòng màu.
- Rừng Mưa Ngược có nền lục non và lục rêu sáng, ánh nắng vàng xuyên tán, sương trắng ấm, mưa ngược ánh bạc. Pet phải khác nền về độ sáng: kiểm bằng ảnh thang xám trên nền cảnh của vùng.
- Chỉ phần có ý nghĩa gameplay mới phát sáng (đèn Bọ Đèn, kim Cú, giọt mưa của Nấm Ô).
- Chừa vùng màu tách riêng để đổi màu cá thể (Bọ Đèn mượn dùng chung mô hình, khác màu).

## 4. Vật liệu và mô hình

- 3D cách điệu kiểu anime: bề mặt mờ, đổ bóng cel 2–3 tông, viền ngoài sạch, khối lớn. Không bóng kiểu PBR kim loại.
- Viền sáng nhẹ (rim light) để tách khỏi nền cảnh.
- Mục tiêu đề xuất: 3–5 nghìn tam giác mỗi pet, một vật liệu chính, texture tối đa 1024 px. PM chốt sau khi đo hiệu năng.

## 5. Hoạt ảnh tối thiểu

Đứng yên, đi, đánh thường, kỹ năng, trúng đòn, gục, chịu thua (mở thuần hóa). Đặc điểm chính phải chuyển động ngay cả khi đứng yên: giọt mưa lăn trên tán, kim xoay, đèn nhấp nháy, bậc vỏ dịch nhẹ.

## 6. Nguyên bản

Thiết kế gốc của dự án. Không ghép hay sửa từ sinh vật của game, phim hay thương hiệu khác. Trước khi trình, artist so với các sinh vật nổi tiếng gần giống nhất và ghi điểm khác biệt vào README đề xuất.

## 7. Mỗi phương án trình duyệt gồm

1. Silhouette đen.
2. Bản màu ở góc 3/4 nhìn từ trên, và mặt bên.
3. Đứng cạnh Nhà Chinh Phục để thấy tỉ lệ.
4. Bảng màu 60/30/10 kèm mã màu.
5. Bản thu nhỏ 64 px trên nền cảnh của vùng.
6. Một câu về cảm giác và tính cách.

Ảnh xuất ra SVG hoặc PNG (tối đa 1600 px cạnh dài, dưới 1,5 MB) trong `docs/art/proposals/<ID>-<tên>/`, kèm `proposal.json` để dashboard hiện và để duyệt (xem `docs/art/README.md`).
