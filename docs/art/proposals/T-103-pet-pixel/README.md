# T-103 · Pet pixel 2.5D (Nấm Ô B, Bọ Đèn A, Cú La Bàn A)

Tier: codex:astra63 (hai lần gọi, một lần mỗi phương án). Bảng màu: T-102 A "Sáng trong" (palette-a.json) cộng viền #3A2A3F. Lưới 1 texel = 4 px, isometric 2:1, ánh sáng trên-trái. Ốc Bậc Thang để trống chờ T-076.

Mỗi pet có tờ riêng (4 hướng trước-trái, trước-phải, sau-trái, sau-phải; nhân vật 12x16 texel để so tỉ lệ; cỡ thật 1x; ô kiểm thang xám trên cỏ; bảng hex) và một tờ `ca-ba` đặt ba pet cạnh nhau. Tiền tố `a-` và `b-`. File `*-build.py` tạo lại SVG; `*-ghi-chu.txt` là nhận xét của Codex.

| | A gọn | B chi tiết |
|---|---|---|
| Cỡ (cao x rộng, texel) | Nấm Ô 9, Bọ Đèn 8, Cú 12 | Bọ Đèn cao 11 gồm đèn và quầng; Cú, Nấm Ô khoảng 11-12 |
| Bọ Đèn đọc là bọ | Có râu, chân, vạch cánh nhưng nhỏ | Râu cong, cánh vỏ vạch rõ, quầng đèn |
| Độ tin cậy ở 1x | Cao, khối sạch | Khá, chi tiết nhỏ hơn |

## Tương phản pet trên cỏ (lưu ý của bảng A)
Cả hai phương án đều có viền tối #3A2A3F liền mạch 1 texel; ô kiểm thang xám ghi "Đạt" cho cả 12 sprite (3 pet x 4 hướng) mỗi phương án. Chỗ yếu nhất: Bọ Đèn bạc hà trên cỏ giữa và Cú tím ở mặt sau (thang xám thành mảng xám giữa); viền tối giữ được silhouette. Khi dựng trong game vẫn nên giữ viền đen và thêm texel sáng hướng trên-trái cho hai pet này. Bọ Đèn A cao 8 texel, B cao 11 texel gồm đèn, đều lớn hơn mục tiêu 0,4 nhân vật (6-7 texel) để giữ râu, chân, đèn; PM quyết có thu nhỏ hay không.

## Điểm nhận diện (PET-GUIDE mục 7)
Nấm Ô: tán đỏ san hô xòe rộng cùng giọt mưa. Bọ Đèn: đuôi cong ôm đèn vàng, hai râu, ba đôi chân. Cú La Bàn: mũi V, tai và cánh tam giác tím, kim vàng cam trước ngực. Màu chủ đạo cách xa nhau (đỏ san hô, bạc hà, tím hoa cà); không xanh dương, chỉ giọt mưa xanh nhạt nhỏ. Nguyên bản: giữ thiết kế đã duyệt ở T-006.

## Khuyến nghị: B
Bọ Đèn đọc ra bọ hơn hẳn, Cú giữ tai và kim, Nấm Ô giữ giọt mưa; đổi lại nhiều texel lẻ hơn. Nếu dev lo nhấp nháy khi xoay camera thì chọn A.
