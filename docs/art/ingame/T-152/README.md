# T-152: nhịp di chuyển trong game (T-151 C)

Chụp từ bản production (main 8b7fef4) bằng `DCVG_T152_SHOTS=1 npx playwright test tests/e2e/t152-di-chuyen.e2e.ts -g "ảnh từng khung"`, mỗi khung ghim bằng `?heroGait=<dáng>&gaitFrame=<n>`. GIF chạy đúng ms/khung của `src/render/gait-defs.ts`.

| File | Nội dung |
|---|---|
| `tong-nguoi-di-chay.gif` | Nam/Nữ đi (16 khung, 480 ms) và chạy bằng Shift (14 khung, 360 ms) cạnh nhau |
| `tong-dung-yen.gif` | Đứng yên 12 khung (1020 ms): Nam, Nữ, Nấm Ô, Cú La Bàn |
| `tong-pet-di.gif` | Pet đi theo, nhịp nảy A (16 khung, 600 ms): Nấm Ô, Ốc Bậc Thang, Bọ Đèn, Cú La Bàn |
| `<ai>-<dáng>.gif` | GIF riêng từng dáng, khung gốc 400x360 |
| `<ai>-<dáng>-khung.png` | Bảng mọi khung, ghi số khung và ms |

Dựng lại: `python build_gif.py .playwright-mcp docs/art/ingame/T-152` (cần Pillow).
