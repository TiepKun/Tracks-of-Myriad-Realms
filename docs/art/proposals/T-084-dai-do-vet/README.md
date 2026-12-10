# T-084 · Màn Đài Dò Vết và Bản đồ M (vòng 1)

Ba phương án, mỗi phương án hai ảnh SVG 1280x720 (Codex sol61, 3 lần gọi thành công, 1 lần gọi phương án C lỗi hạ tầng ngay lúc khởi chạy nên chạy lại). File dưới 10 KB mỗi ảnh. Nội dung: Cú La Bàn bên trái; hai kết quả "Dấu mờ 70% khoanh vùng, xem hai manh mối" và "Dấu rõ 30% ghim thẳng điểm gặp"; "Vé Dò Vết × 1"; nút "Dò vết ×1" cùng hai trạng thái tiếp "Xem dấu vết", "Dấu đã hoàn thành"; ô lịch sử một kết quả; dòng "Vé chỉ sinh dấu vết. Bạn vẫn phải tự tìm, đánh thắng và thuần hóa." Bản đồ: Trạm Giao Giới, Lối Rễ, Đường Mưa Ngược, Bãi Đá Chỉ Phương, Đài Quan Sát, vị trí người chơi, vùng dấu mờ nét đứt quanh Bãi Đá (0/2), ghim dấu rõ ở Đài, chú giải và nút Theo dõi.

Giữ khối tối ấm, chữ kem, vàng cho nút chính, san hô cho ghim/nhấn như T-045 A. Xanh dương gần như không dùng. Pet chỉ là Cú dạng tạm theo tinh thần silhouette A, chưa phải concept chốt.

| | A · Bàn đá đĩa xoay | B · Sổ tay hai trang | C · Bảng gỗ treo |
|---|---|---|---|
| Ảnh | a-dai.svg, a-ban-do.svg | b-dai.svg, b-ban-do.svg | c-dai.svg, c-ban-do.svg |
| Ưu | Đĩa phát sáng nhấn mạnh hành động chính, hợp hoạt cảnh quay. Bản đồ giấy cuộn đẹp, đủ chi tiết. | Dễ đọc nhất, ít nhiễu, cùng ngôn ngữ với Sổ. Bản đồ phác thảo có ghi chú tay. | Hai tấm treo tách hai kết quả rất rõ. Bản đồ có cờ vải, sinh động. |
| Nhược | Cú ở A trông buồn, mắt lệch tông. Thẻ Dấu rõ đè mép bàn. Đĩa 70/30 cần nhãn đi kèm. | Cú có tai cú, lệch silhouette "Mũi V" đã chọn. Nhãn "Lối Rễ" bị lá che, dòng ghi chú mưa chạm nhãn. | Cú màu tím, lệch bảng màu Cú. Vài nhãn dưới 14 px. Ghim đè hình Đài, mũi tên mưa bị che. |
| Chi phí | Vừa: nền SVG/CSS, đĩa là một thành phần xoay (CSS transform), bản đồ dùng ảnh nền + lớp SVG. | Thấp: grid hai cột, thẻ nghiêng nhẹ bằng CSS. Bản đồ ảnh nền + lớp SVG. | Thấp đến vừa: thẻ treo là div có dây, lắc nhẹ bằng animation. Bản đồ ảnh nền + lớp SVG. |

## Lỗi nhỏ còn lại (sửa khi dựng, không cần vòng 2)

- Cả ba: nhãn con phải nâng lên 14 px khi dựng thật. Hai trạng thái "Xem dấu vết"/"Dấu đã hoàn thành" chỉ là minh họa, thực tế chỉ hiện một nút theo luồng.
- A: bản đồ đồ sát, vùng mờ giao cắt đường đi, nhãn Dấu rõ che cạnh Đài. Mô hình Cú chỉ để tham khảo, lấy silhouette A thật từ T-006.
- B: tai cú phải bỏ, dùng silhouette A. Nhãn Lối Rễ cần dời khỏi lá.
- C: đổi Cú sang màu T-006 A. Ghim đặt cạnh Đài, không đè.

## Khuyến nghị

**A cho màn Đài, ghép bản đồ B hoặc A.** Đĩa xoay cho cảm giác "dò vết" rõ nhất và là chỗ gắn hoạt cảnh duy nhất. Nếu cần ưu tiên chi phí và độ đọc, chọn B. Ba bản đồ đều dùng được; bản đồ A có vùng khoanh nét đứt và ghim dễ đọc nhất. Không đưa vào game khi PM chưa chọn.
