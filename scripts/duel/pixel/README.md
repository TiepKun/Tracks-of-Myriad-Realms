# Hình pixel của trận 1v1 (T-163)

Hướng C · Nét nhất (480×270, 41 màu), người dùng chọn 2026-12-24. Dựng lại bằng `dung.sh pet|nen|hud|chu`; chạy hai lần ra cùng một kết quả.

| Lệnh | Bước | Ra |
|---|---|---|
| `pet` | `rast.cjs` dựng từng mảnh véc-tơ (`../nguon/pets.json`) thành ảnh lớn không khử răng cưa; `pixelize.py` đổi mỗi ô 8×8 thành một texel trong bảng màu, viền mực; `atlas.py` gom thành một tấm. Cú La Bàn nhìn sau (`owl_parts.npz`) và Bọ Đèn nhìn trước (`bo.npy`) tách thẳng từ ảnh C. | `pets.png`, `pets.json`, `mat-*.png` |
| `nen` | `ext.py` nới nền ảnh C ra 688×384 (khoảng 45 giây); `fin.py` vẽ sàn dưới và đổi màu thành cảnh hang | `nen-ngoai.png`, `nen-hang.png` |
| `hud` | `hud.py`: khung 9 mảnh và biểu tượng | `khung-*.png`, `bt-*.png` |
| `chu` | `font.py`: phông DCVG Pixel dẫn xuất từ VT323 (OFL), rộng theo chữ, đủ dấu tiếng Việt, vẽ lại c 8 Đ đ và N M m R đậm | `src/assets/fonts/dcvg-pixel-*.woff2` |

Thêm pet: vẽ mặt sau và mặt trước bằng véc-tơ trong `../nguon`, chạy `gen-art.mjs`, thêm cỡ trong `dung.sh`, thêm chỗ đứng trong `DuelStage.ts` và tư thế trong `poses.ts`.
