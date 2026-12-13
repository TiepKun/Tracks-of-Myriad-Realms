# T-093 · Mood Hang Rễ Gai (3 phương án)

Tầng: codex:astra63 (3 lần gọi, mỗi lần một phương án). Mỗi phương án là một bộ thống nhất: phòng chiến đấu (đội ta 3 ô + 3 ô địch, Ô Gai, Đài Lửa Tinh, Lõi Gai, Nhà Chinh Phục mặc Trùm Rễ Đêm), Nhiễm Gai của Nấm Ô và Bọ Đèn (4 hướng, giữ silhouette T-103 B), boss Mẹ Rễ Ngược (Giáp Gai / vỡ giáp), NPC Nhạn (4 hướng). Mọi hình tự vẽ bằng script `<x>-build.py`, không nhập asset ngoài.

Tệp mỗi phương án: `<x>-preview.png` (tổng hợp), `<x>-phong(.png|-1x.png)`, `<x>-nhiem-gai`, `<x>-boss`, `<x>-nhan` (bản 1x và bản phóng), `<x>-bang-mau.json` (A, B, C), `<x>-build.py`.

## A · Tím Than Dịu
Tím than #2B1E4A-#4A3578, rễ nâu tím, tinh thể magenta, Đài Lửa cam ấm. Boss: thân rễ nâu tím cuộn, giáp gai tinh thể tím nhạt, lộ lõi đỏ cam khi vỡ.
- Ưu: an toàn nhất, đọc rõ, gần Trùm Rễ Đêm T-105, sáng vừa nên pet ta và địch tách nền tốt; Ô Gai (viền kép magenta) dễ thấy.
- Nhược: ít kịch tính, tinh thể hơi rải; boss hơi nhỏ trong ảnh và giống pet to hơn là Chúa Gai.
- Chi phí 3D: thấp (sàn thoi, vài mô hình rễ/tinh thể lặp, bloom nhẹ).

## B · Rễ Đen Tương Phản Cao
Gần đen #14101F, gai magenta chói, viền sáng mảnh quanh mọi vật. Đội hình ta/địch xếp hàng dọc thẳng, boss gân magenta với yếu điểm đỏ cam chói khi vỡ giáp.
- Ưu: nhiều bầu không khí và kịch tính nhất; boss đọc rõ 2 giai đoạn (giáp hồng, lõi đỏ cam); Đài Lửa nổi bật như điểm ấm duy nhất.
- Nhược: tối nhất, sàn dễ chìm trên màn hình sáng thấp; Nhiễm Gai Bọ Đèn ít pixel, mảnh, hơi lộn xộn ở cỡ thật; hợp tông "tươi sáng" toàn game kém nhất.
- Chi phí 3D: trung bình (cần viền sáng/outline phụ cho mọi sprite, kiểm thang xám kỹ).

## C · Hang Tinh Thể Rực
Tím-hồng bão hòa, tinh thể lớn đẹp, sàn sáng vừa, ấm hợp game anime. Boss là hoa-rễ ngược xòe cánh vảy tinh thể, lộ lõi vàng cam khi vỡ giáp.
- Ưu: hợp tông tươi sáng của game, silhouette tinh thể đẹp, đủ 4 hướng cho boss cả 2 giai đoạn; pet vẫn tách nền nhờ viền tối.
- Nhược: ít "đáng sợ" hơn, màu hồng có thể quá ngọt cho hang nguy hiểm; boss ở ảnh 1x hơi nhỏ so với yêu cầu 2-3 lần pet; ít tương phản giữa địch và sàn tím sáng.
- Chi phí 3D: thấp-trung bình (nhiều khối tinh thể lớn, vài đèn điểm).

## Nhạn
Cả ba cho Nhạn là nữ khảo sát viên mũ/tóc sáng, áo choàng lục thông (khác Nhà Chinh Phục cam-mù tạt), băng tay và cọc đo. Lục thông là điểm "người" nổi giữa hang tím. A: mũ vải kem; B: mũ kem áo lục đậm; C: tóc bạc, đai vàng cam.

## Khuyến nghị: A hoặc C, ưu tiên **C** nếu muốn hợp tông game, **A** nếu muốn an toàn
- Ưu tiên của tôi: **C** làm nền, mượn từ B viền sáng mảnh quanh sprite và Đài Lửa nổi. Vì: sáng đủ để pet ta (đỏ, vàng) và địch tách nền, đúng tinh thần anime rực rỡ đã chốt, boss C đủ 4 hướng, silhouette tinh thể đẹp nhất.
- B chỉ nên chọn nếu người chơi muốn hang rất đáng sợ; cần chấp nhận sàn tối và viền sáng chi tiết.
- Lưu ý chung: Nhiễm Gai chỉ đổi màu + thêm gai trên mô hình T-111 nên khả thi; boss cần mô hình riêng (low-poly, ~2-3 lần pet); khi dựng thật, kiểm thang xám và FPS với bloom/ánh sáng điểm.
