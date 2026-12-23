# T-149: VFX Hang Rễ Gai, khung chuyển động và GIF (bộ C đủ 11 hiệu ứng 12-16 khung)

Trạng thái 2026-12-23: người dùng đã chọn T-148 C (bộ B, Ô Gai của A). Codex (astra63max) đã dựng nốt nhóm diện rộng + boss của B (b-ve-dien.py, b-ve-boss.py), nên **bộ C 12-16 khung đủ 11 hiệu ứng**. Chưa làm (không cần cho C): a-rong, b-gai.

## Có gì

| Nơi | Nội dung |
|---|---|
| `tam-8-khung/` | **Bản tạm 8 khung**, ghép từ dải T-139 đã duyệt kỹ (ms/khung theo T-139 khung.json). Đủ 11 hiệu ứng cho A, B, C. Mỗi hiệu ứng có `.png` dải, `.gif` (nền hang tối, ×8, khung 240 px), cộng `<x>-tong.gif`, `<x>-preview.png`, `<x>-khung.json`. Dùng bản này để xem chuyển động ngay. |
| thư mục này (`a-`, `b-`, `c-`) | **Bản 12-16 khung mới** cho các nhóm Codex đã dựng đủ (dải PNG, GIF từng hiệu ứng, `<x>-tong.gif` chỉ gồm nhóm có sẵn, `<x>-khung.json`, `<x>-preview.png`). |
| `do-dang/` | File từ lượt Codex bị ngắt 2026-12-23, chưa kiểm, **không dùng**: `a-ve-rong.py`, `b-ve-rong.py`, `b-ve-gai.py` và dải cũ cùng tên. Các dải `b-dien-rong*`, `b-boss-*` trong đó đã **có bản thay thế** ở thư mục này (b-ve-dien.py, b-ve-boss.py). |

## Nhóm 12-16 khung đã có
- A: Ô Gai (o-gai-dat 14, o-gai-dam 12, o-gai-het 14), giáp (mat-giap 12, vo-giap 16), Đài Lửa (dai-lua-kich 14, dai-lua-chay 12 lặp).
- B: giáp, Đài Lửa, diện rộng (dien-rong 16, dien-rong-phu 12), boss (boss-dap-re 16, boss-doi-giai-doan 16).
- C = B + Ô Gai của A: **đủ 11 hiệu ứng**.

## Còn thiếu (không cần cho C)
- A: diện rộng + boss (4 hiệu ứng). B: Ô Gai (3 hiệu ứng). Có thể làm sau nếu người dùng đổi hướng.

## Neo đúng (kiểm theo script vẽ, 2026-12-23)
CHOSEN.md ghi lệch neo giáp (15,15) so với khung.json (15,22): đúng là giáp neo (15,15). Toàn bộ neo thực, đã ghi vào `b-khung.json` và `c-khung.json` (texel trong khung 30x30): mat-giap, vo-giap, boss-doi-giai-doan (15,15); dien-rong, dien-rong-phu, boss-dap-re, o-gai-* (15,22); dai-lua-kich, dai-lua-chay (15,27, chân đài). Tích hợp phải dùng giá trị trong json.

## Số khung và ms/khung (bản 12-16)
o-gai-dat 14x60, o-gai-dam 12x55, o-gai-het 14x60, mat-giap 12x55, vo-giap 16x60, dien-rong 16x55, dien-rong-phu 12x60, boss-dap-re 16x60, boss-doi-giai-doan 16x70, dai-lua-kich 14x70, dai-lua-chay 12x90 (lặp). GIF không lặp giữ khung cuối thêm 500 ms trước khi lặp cho dễ xem; trong game không lặp. GIF lưu thời gian theo đơn vị 10 ms nên hiệu ứng 55 ms/khung hiện thành 50 ms (bản xem trước nhanh hơn game khoảng 9%).

Neo của `boss-doi-giai-doan`: khung 0–2 bắt đầu sát đất (y khoảng 22) rồi vòng rễ nâng lên tâm thân (15,15); khi tích hợp đặt neo vào tâm thân boss và kiểm bằng mắt khung đầu chạm chân.


Dựng lại GIF: `python build_gif.py` (cần Pillow trong venv ngoài repo).

## Khuyến nghị
C (B làm chính, Ô Gai của A), như T-139 đã đề xuất.
