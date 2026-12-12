# T-120 · Dải hiệu ứng Ốc Bậc Thang (vòng 1)

Hai dải mới cho Ốc Bậc Thang (T-076 C Thềm Ngọc), đúng định dạng T-107 A: 8 khung, ô 30 × 30 texel vẽ x4 thành PNG 960 × 120 RGBA nền trong suốt, màu đặc trên lưới 4 px, có `<x>-khung.json` cùng schema `a-khung.json`.

- **Vỏ Xoắn** (kỹ năng trong trận): 85 ms/khung, 680 ms, không lặp, neo giữa thân Ốc.
- **Dựng Bậc** (kỹ năng ngoài cảnh, bậc đá có tinh thể): 110 ms/khung, 880 ms, không lặp, giữ khung 8 khi bậc còn tồn tại.

Tạo lại: `python3 build.py` trong thư mục này.

## A · Hạt vuông cổ điển
- Ưu: nét gọn như T-107 A, các mảnh vỏ xoắn đọc rõ, tinh thể chỉ là điểm nhỏ nên bậc đá vẫn là chủ thể; nhẹ cho game.
- Nhược: Vỏ Xoắn ít "tinh thể" hơn, ít nổi bật hơn B trên nền sáng.

## B · Xoắn ốc tinh thể
- Ưu: vệt xoắn dài và mảnh tinh thể xanh nhạt nhiều, gắn rõ với bản sắc Ốc và Thềm Ngọc; tinh thể mọc dần ở mép bậc.
- Nhược: nhiều điểm xanh dương nhạt (chỉ là điểm nhấn, vẫn dưới ngưỡng "chủ đạo"); hơi rối ở khung 3 đến 5 khi hiển thị 1x.

## Chi phí đưa vào game
Thêm hai id (`vo-xoan`, `dung-bac-oc`) vào `scripts/vfx/gen-strips.py` và `src/render/vfx-defs.ts`, không đổi renderer. Dải không đụng thay đổi nào khác.

## Khuyến nghị
**B**: giữ nét T-107 nhưng gắn rõ với Ốc và tinh thể, đọc được ngay cả khi nhỏ; điểm xanh nhạt chỉ là tia nhỏ, không phá bảng màu.
