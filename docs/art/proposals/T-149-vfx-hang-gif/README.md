# T-149: VFX Hang Rễ Gai, khung chuyển động và GIF (CHƯA ĐỦ)

Trạng thái: Codex hết credit giữa chừng (2026-12-23), nên bộ 12-16 khung chỉ xong một phần. Việc T-149 đang `[!]`.

## Có gì

| Nơi | Nội dung |
|---|---|
| `tam-8-khung/` | **Bản tạm 8 khung**, ghép từ dải T-139 đã duyệt kỹ (ms/khung theo T-139 khung.json). Đủ 11 hiệu ứng cho A, B, C. Mỗi hiệu ứng có `.png` dải, `.gif` (nền hang tối, ×8, khung 240 px), cộng `<x>-tong.gif`, `<x>-preview.png`, `<x>-khung.json`. Dùng bản này để xem chuyển động ngay. |
| thư mục này (`a-`, `b-`, `c-`) | **Bản 12-16 khung mới** cho các nhóm Codex đã dựng đủ (dải PNG, GIF từng hiệu ứng, `<x>-tong.gif` chỉ gồm nhóm có sẵn, `<x>-khung.json`, `<x>-preview.png`). |
| `do-dang/` | File từ lượt Codex bị ngắt, chưa kiểm, **không dùng**: `a-ve-rong.py`, `b-ve-rong.py`, `b-ve-gai.py` và các dải diện rộng / boss / Ô Gai B còn lại. |

## Nhóm 12-16 khung đã có
- A: Ô Gai (o-gai-dat 14, o-gai-dam 12, o-gai-het 14), giáp (mat-giap 12, vo-giap 16), Đài Lửa (dai-lua-kich 14, dai-lua-chay 12 lặp).
- B: giáp, Đài Lửa.
- C = B + Ô Gai của A: có Ô Gai (A), giáp và Đài Lửa (B). **Chỉ thiếu nhóm diện rộng + boss.**

## Còn thiếu (cần chạy lại Codex khi có credit)
- A: diện rộng + boss (dien-rong 16, dien-rong-phu 12, boss-dap-re 16, boss-doi-giai-doan 16).
- B: Ô Gai (3 hiệu ứng) và diện rộng + boss (4 hiệu ứng).
- Đề bài: `.codex-tasks/T-149-<a|b>-<gai|rong>.md` (không vào git); script mẫu đã xong: `<x>-ve-gai|giap|dai.py`.

## Số khung và ms/khung (bản 12-16)
o-gai-dat 14x60, o-gai-dam 12x55, o-gai-het 14x60, mat-giap 12x55, vo-giap 16x60, dien-rong 16x55, dien-rong-phu 12x60, boss-dap-re 16x60, boss-doi-giai-doan 16x70, dai-lua-kich 14x70, dai-lua-chay 12x90 (lặp). GIF không lặp giữ khung cuối thêm 500 ms trước khi lặp cho dễ xem; trong game không lặp.

Ghi chú: b-ve-giap báo neo (15,15) cho hai hiệu ứng giáp, khác neo (15,22) ghi trong `<x>-khung.json`; sửa khi tích hợp.

Dựng lại GIF: `python build_gif.py` (cần Pillow trong venv ngoài repo).

## Khuyến nghị
C (B làm chính, Ô Gai của A), như T-139 đã đề xuất.
