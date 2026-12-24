# T-161 Gợi ý hướng pixel nét 2D

Tầng: codex:astra63max, 3 lần gọi (A, B, C), mỗi lần 2 cảnh, chạy song song, đều thành công. Hình là pixel vẽ bằng script Python (PIL), lưới đều, ảnh gốc `*-1x.png` phóng nearest-neighbor ra ảnh chính. Script dựng lại: `a-build.py`, `b-build.py`, `c-build.py` (chạy bằng python có PIL). Không dùng asset ngoài; cảm hứng chung từ game bắt thú pixel 2D cầm tay, không chép nhân vật, sinh vật, HUD của game nào, nên không có giấy phép cần ghi.

| | A Chunky | B Cân bằng | C Nét nhất |
|---|---|---|---|
| Khung gốc | 240x160 (3:2) | 320x180 (16:9) | 480x270 (16:9) |
| Phóng | x6 -> 1440x960 | x5 -> 1600x900 | x3 -> 1440x810 |
| Cú La Bàn (trận) | 105x64 | 139x80 | 213x110 |
| Bọ Đèn (trận) | 54x40 | 67x48 | 92x64 |
| Người | 27x32 | 34x40 | 43x56 |
| Pet đi theo | 31x24 | 37x28 | 39x40 |
| Số màu | 28 | 36 mỗi cảnh (hai cảnh gộp 51) | 40 |
| Cảnh khám phá | Rừng Mưa Ngược | Hang Rễ Gai | Rừng Mưa Ngược |

## Ưu nhược
- A: đọc cực rõ, rẻ nhất, hoạt ảnh ít khung. Thô, tỉ lệ 3:2.
- B: hợp màn 16:9, hang tím đen tương phản tốt nhờ tinh thể hồng và lửa. Trung bình mọi mặt.
- C: gần nhất với "pixel nhưng nét", nhiều chi tiết. Đắt nhất về vẽ và hoạt ảnh.

## Lưu ý trung thực
- Ở cả ba bản trận, Cú La Bàn hiện nghiêng gần mặt bên (thấy mặt nhìn sang địch), chưa đúng "thấy lưng" như yêu cầu. Nếu chọn hướng, cần vòng sau vẽ lại góc sau lưng (xem T-157 vòng 2 làm ví dụ bố cục).
- B và C trận dùng đúng lệnh Ra chiêu / Tập trung / Túi / Chạy + Đổi pet + 3 ô pet; A cũng đủ. Dấu tiếng Việt hiển thị đúng ở cả ba.
- Cảnh khám phá là góc xiên 2.5D vẽ tay, chưa phải lưới isometric chặt.

## Chi phí dựng trong engine Three.js hiện tại
Mọi phương án khả thi theo hướng: render cảnh ở độ phân giải gốc vào render target nhỏ, phóng nearest lên canvas (một renderer, giữ nguyên). Sprite là billboard/quad có texture nearest, camera trực giao như cũ; nền là tile hoặc lớp ảnh tranh. Luật/save không đổi.
- A: nhẹ nhất (texture nhỏ, khung nhỏ); cần xử lý 3:2 vs 16:9.
- B: vừa; khung 320x180 chia đều 1920x1080 (x6) và 1600x900 (x5), phóng số nguyên đẹp.
- C: 480x270 phóng đúng x4 ở 1080p; nhiều lớp sprite, atlas lớn hơn, hoạt ảnh nhiều khung nhất.

## Khuyến nghị
B (320x180, phóng x6 ở 1080p), có thể lấy độ chi tiết lông cánh của C cho pet chính. Lý do: khớp 16:9, phóng số nguyên đẹp ở 1080p, chi phí vẽ và hoạt ảnh chấp nhận được, hang có tương phản tốt. Chọn C nếu người dùng ưu tiên nét tối đa và chấp nhận chi phí cao.

## Ghi chú PM (2026-12-24)
- Khuôn asset trận của bên dựng trận (nhánh claude/project-thread-4tftww) là khung 480×270 texel phóng ×4 ra 1920×1080. Chỉ C khớp sẵn; A và B sẽ phải đổi khuôn hoặc vẽ lại theo 480×270. Vì vậy PM khuyên **C**; artist ban đầu khuyên B (giữ nguyên lý do ở trên).
- Còn sửa sau khi người dùng chọn (chỉ phương án được chọn, chờ Codex có credit): Cú La Bàn phải nhìn từ sau lưng (cả 3 ảnh trận đang nghiêng mặt bên); lỗi chữ ở A ("Đổi": dấu hỏi tách) và B (Đ giống B, G giống 6). Đề bài sửa đã viết ở `.codex-tasks/T-161-fix-<a|b|c>.md` trong worktree (git bỏ qua).
- Bố cục lệnh 2×2 là quy ước của thể loại; khi dựng thật có thể đổi để tách xa game khác.
