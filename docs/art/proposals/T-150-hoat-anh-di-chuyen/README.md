# T-150 · Hoạt ảnh di chuyển 12–16 khung (kèm GIF)

Nguồn: sprite T-075 C (Nam/Nữ), T-103 B (Nấm Ô, Bọ Đèn, Cú La Bàn), T-076 C (Ốc) qua sheet T-104 B; nhịp gốc T-104 B (đi 480 ms). Nay mỗi chu kỳ 12–16 khung có khung trung gian, lặp liền mạch. Hướng chính xuống-phải; hướng lên-trái có hậu tố `-lt` (đã làm đủ).

Tạo lại: `python build_nguoi.py`, `python build_pet.py`, `python build_tong.py` (cần Pillow).

## Tệp (x = a hoặc b)
- `x-<id>-<idle|di|chay>.png`: dải khung ngang, nền trong suốt, ×2. `.gif`: lặp vô hạn, nền đặc kem + cỏ, ×4.
- `x-tong.gif`: ghép 14 hoạt ảnh chạy cùng lúc (hướng xuống-phải), `x-preview.png`: ảnh tĩnh.
- `x-khung-nguoi.json`, `x-khung-pet.json`, `khung.json`: số khung, ms từng khung.
- id: `nam`, `nu`, `nam-o`, `oc`, `bo-den`, `cu-la-ban`. `chay` chỉ có ở Nam/Nữ.

## Nhịp
| | Đứng (idle) | Đi | Chạy |
|---|---|---|---|
| A · Nảy mạnh | 12 khung, 1020 ms | 16 khung, 600 ms | 14 khung, 420 ms |
| B · Gọn sát T-104 B | 12 khung, 1020 ms | 16 khung, 480 ms | 14 khung, 360 ms |

## Ưu nhược
- **A**: nảy, squash/stretch rõ, sống động; nhịp đi chậm hơn nên bước đọc rõ. Nhược: silhouette dịch nhiều hơn, dễ nhòe ở lưới 4 px.
- **B**: giữ nhịp 480 ms của T-104 B, silhouette ổn định, hợp theo dõi liên tục khi camera cố định. Nhược: ít "nảy" hơn.

## Chi phí đưa vào game
Dev nạp sheet/dải khung làm sprite billboard theo `ms` trong JSON (không đổi luật). Mỗi bộ ≤16 khung ×48×32 texel; PNG dải ×2 tổng khoảng 256 KB cho toàn bộ.

## Khuyến nghị
**B** làm nền (đúng nhịp T-104 B đã chọn, ổn định silhouette), có thể mượn nhịp nảy của A cho pet đứng/đi nếu muốn mềm hơn.

Lưu ý: GIF tổng gộp khung trùng liên tiếp nên số khung đọc được ít hơn 102 bước 20 ms (tổng thời lượng vẫn 2040 ms).
