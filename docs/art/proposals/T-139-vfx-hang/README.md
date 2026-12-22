# T-139 · VFX Hang Rễ Gai (vòng 1, codex:astra63max)

Theo T-093 B "Rễ Đen Tương Phản Cao". Mỗi phương án có 11 dải, mỗi dải 8 khung, ô 30 x 30 texel vẽ x4 thành PNG 960 x 120 RGBA nền trong suốt, màu đặc trên lưới 4 px, viền #0B0813 (n0) để không chìm nền tối. Cùng khổ T-107 A và T-120. Mọi asset tự sinh bằng Python thuần (`vfxlib.py`, `a-ve-1/2/3.py`, `b-ve-1/2/3.py`, `preview.py`), không dùng pack ngoài. Thời gian, neo, lặp: `khung.json`.

Xem trước: `a-preview.png`, `b-preview.png` (11 hàng nền hang tối, 8 khung mỗi hàng, 960 x 1320).

Thứ tự hàng: Ô Gai đặt, Ô Gai đâm, Ô Gai hết hạn, mất giáp, vỡ giáp (kèm choáng), diện rộng ô trúng (60), diện rộng ô phụ (40, nhỏ nhạt hơn), boss Dập Rễ, boss đổi giai đoạn, Đài Lửa kích hoạt, Đài Lửa cháy (lặp).

| Dải (`<a|b>-<id>.png`) | fps đề xuất | Ghi chú |
|---|---|---|
| o-gai-dat | 100 ms/khung (800 ms) | giữ khung 8 khi ô còn gai |
| o-gai-dam | 85 ms | |
| o-gai-het | 100 ms | |
| mat-giap | 85 ms | |
| vo-giap | 95 ms | kèm choáng |
| dien-rong, dien-rong-phu | 85 ms | 60 / 40 |
| boss-dap-re | 90 ms | |
| boss-doi-giai-doan | 110 ms | neo giữa thân boss |
| dai-lua-kich | 110 ms | giữ khung 8 hoặc chuyển sang dai-lua-chay |
| dai-lua-chay | 130 ms, lặp | khung 8 nối khung 1 |

## A · Tinh thể hồng, tia vàng
Màu chính: hồng tinh thể t2 đến t6 (#BC1688, #F821B6, #FFB3F2, #FFF1FB) và tia vàng l4/l5 (#FFDD54, #FFF6BE), viền #0B0813.
- Ưu: đồng bộ T-107 A; Ô Gai là bụi gai tinh thể rõ nghĩa; sạch, hợp bảng tím đen.
- Nhược: hồng trên tím đen cùng tông, kém nổi hơn B; đòn boss ít khác đòn thường.

## B · Cam đỏ rực viền sáng
Màu chính: cam đỏ l1 đến l4 (#D92532, #FF4925, #FF902A, #FFDD54), lõi #FFF6BE, điểm ngọc xanh nhỏ c1/c2 (không chủ đạo), viền #0B0813.
- Ưu: tương phản cao nhất trên nền hang tím đen (đúng lưu ý T-093 B); lửa Đài và đòn boss rất nổi.
- Nhược: ấm nên Ô Gai bớt cảm giác tinh thể; nhiều màu nóng cùng lúc ở đòn boss.

## Chi phí đưa vào game
11 id mới thêm vào `scripts/vfx/gen-strips.py` và `src/render/vfx-defs.ts` (cùng cách T-112/T-124), không đổi renderer. Billboard trong cảnh cho Ô Gai và Đài Lửa; DOM trong màn trận cho đòn địch và boss.

## Khuyến nghị
**B**: tương phản cao đúng tinh thần T-093 B nên hiệu ứng không chìm nền hang. Nếu muốn Ô Gai giữ nét tinh thể, có thể lấy ba dải Ô Gai của A ghép với B (đã cùng khổ, cùng viền).
