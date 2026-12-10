# T-045 · HUD trận ba ô và màn thuần hóa (vòng 1)

Hai ảnh mỗi phương án, 1280x720, SVG viết tay (Codex sol61, 3 lần gọi, mỗi phương án một lần). Pet là khối tạm, chưa phải concept (T-024 còn chờ). Nội dung mẫu: Nấm Ô (Trái, HP 24/30, Tập trung 1/2), Bọ Đèn (Giữa, HP 18/24, Tập trung 0/2), ô Phải trống, Cú La Bàn "Gió Quặt · 12 → ô Giữa". Thuần hóa: tín hiệu "Tán rũ xuống khi mưa cuốn ngược", ba hành động, một gợi ý.

Cả ba dùng bảng màu T-005: san hô cho ý định và ô bị nhắm, vàng cho hành động chính, lục cho HP, khối tối ấm chữ kem. Xanh dương chỉ là chấm nhỏ. Ô bị nhắm có viền san hô, tâm ngắm và nhãn "Bị nhắm" (không chỉ dựa màu). Tập trung hiện cả chấm lẫn chữ "1/2".

| | A · Thanh dưới đáy | B · Thẻ nổi cạnh pet | C · Bảng bên phải |
|---|---|---|---|
| Ảnh | a-tran.svg, a-thuan-hoa.svg | b-tran.svg, b-thuan-hoa.svg | c-tran.svg, c-thuan-hoa.svg |
| Ưu | Thẳng hàng Trái/Giữa/Phải, khớp thứ tự xử lý. CSS grid đơn giản. | Thông tin gắn vào pet, mũi tên ý định nối thẳng tới ô bị nhắm. | Cảnh 3D thoáng nhất, bố cục ổn định, co giãn tốt. |
| Nhược | Dải đáy che phần dưới cảnh. Ý định xa nút lệnh. | Cần chiếu 3D sang 2D mỗi khung, thẻ dễ chồng, khó kiểm ở 1280x720. | Cột phải chiếm 25% ngang, mắt chạy xa, kém cảm giác ba ô. |
| Chi phí HTML/CSS | Thấp: grid 3 cột + hàng nút, một vị trí mũi tên. | Cao: lớp định vị theo tọa độ màn hình, tránh chồng, đuôi bong bóng, đường cong SVG. | Thấp đến vừa: flex dọc cố định, mũi tên trong cảnh vẫn cần định vị. |

## Lỗi nhỏ còn lại (sửa khi dựng, không cần vòng 2)

- A: đường nét đứt từ Cú đi xuyên hàng nút và đè dòng gợi ý. Khi dựng, cho mũi tên dừng ở ô Giữa.
- B: nhãn "Bị nhắm" chồng lên vòng "Trống" và mũi tên cong. Thuần hóa chỉ có số phím trong vòng tròn.
- C: dải trống bên phải khung (x > 940) là nền phẳng ở bản thuần hóa. Có hai chỗ lặp ý định (dải đỉnh và thẻ cột), nên bỏ một.
- Cả ba: chữ nhãn nhỏ (khoảng 12 đến 13 px) ở dưới pet nên nâng lên 14 px khi dựng.

## Khuyến nghị

**A.** Dễ dựng, ổn định, khớp luật ba ô (thứ tự trái, giữa, phải, đổi chỗ giữa hai thẻ). Gộp hai ý tưởng: lấy mũi tên ý định nối tới ô bị nhắm từ B (một đường SVG, rẻ) và giữ thẻ Giữa viền san hô. Màn thuần hóa có thể lấy kiểu B (ba thẻ tròn quanh pet) nếu muốn hơn cảm giác cảnh tương tác, vì màn này chỉ có một pet nên không bị chồng thẻ. Không đưa vào game khi PM chưa chọn.
