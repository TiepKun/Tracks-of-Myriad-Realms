# T-107 · Khung chiêu và VFX pixel

Tier: codex:astra63 (hai lần gọi). Bảng màu T-102 A. 11 dải: che-mua, dung-bac, chi-cong, đòn Đánh thường và Kỹ năng của Nấm Ô, Bọ Đèn, Cú La Bàn (6 dải), thuan-hoa, khe-gai. Mỗi dải 8 khung. Mỗi texel xem trước 6 px, trong game 4 px. Dùng lọc nearest.

- `a-` hạt vuông cổ điển: `a-to-1..4.png/svg` (xem trước), `a-<id>.png` từng dải trong suốt, ô 30x30 texel, `a-khung.json`.
- `b-` nét cọ pixel mềm: `b-1..4.png/svg`, `b-atlas.png` (256x352, 11 hàng x 8 ô 32x32 theo thứ tự `b-khung.json`), `b-khung.json`.

## Số khung và thời lượng gợi ý (A, ms mỗi khung x 8 khung)
Che Mưa 100 (800 ms), Dựng Bậc 110 (880), Chỉ Cổng 90 (720), Nấm Ô Đánh 55 (440) / Kỹ năng 85 (680), Bọ Đèn Đánh 45 (360) / Kỹ năng 75 (600), Cú Đánh 50 (400) / Kỹ năng 85 (680), Thuần hóa 100 (800), Khe Gai 120 (960, lặp). B tương tự, xem `b-khung.json` (Che Mưa 95, Dựng Bậc 105, ...). Chỉ Khe Gai lặp, các dải còn lại chạy một lần. Anchor và kích thước ô ghi trong json (texel, gốc trên trái).

## So sánh
| | A hạt vuông | B nét cọ mềm |
|---|---|---|
| Đọc hướng đòn | vừa | tốt, cung dài |
| Công làm particle | thấp | vừa, nhiều texel hơn |
| Rủi ro | lõi kem chìm trên nền sáng | tia vàng chìm trên cỏ sáng, hạt đơn nhấp nháy |

Cả hai phương án lưu ý: thử trên nền cát và hang trong game; tia và vòng phải vẽ lớp trên pet để không che nhầm.

## Khuyến nghị: A
Dễ dựng sprite sheet hoặc particle, nhất quán với viền #3A2A3F và lưới 4 px, Dựng Bậc và Che Mưa đọc rõ. B tốt hơn ở vệt đòn; có thể lấy cung đánh của B làm vòng sửa sau. Khe Gai đủ tím-đen-magenta, lặp mượt (khung 8 về khung 1).
