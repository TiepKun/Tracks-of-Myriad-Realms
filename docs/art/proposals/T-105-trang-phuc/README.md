# T-105 · Trang phục và trang bị (vòng 1)

Nam C và Nữ C riêng. Bộ khởi đầu = Người Lang Thang (T-075 C, Túi Dò Dấu). Hai bộ mở khóa cho mỗi giới trên cùng khung 14 × 22 texel, đủ 4 hướng: một bộ hợp Rừng Mưa Ngược, một bộ hợp Hang Rễ Gai tím đen (M6). Ba phụ kiện dò dấu (La bàn, Đèn, Sổ dò dấu) là icon HUD 16 × 16 texel và có hình khi đeo.

Tạo lại: `python3 build.py`.

## Tệp mỗi phương án (x = a, b hoặc c)
`x-<nam|nu>-<rung-mua|hang-gai>.png` (tờ 4 hướng, 12 px/texel) và `...-1x.png` (1 texel = 1 px); `x-icon.png` (3 icon, ba cỡ phóng); `x-bo.json` (bộ, tên, ô, màu chủ đạo); `x-preview.png`.

## A · Thêm lớp (Choàng Mầm Non / Giáp Vai Thạch Anh)
- Ưu: giữ dáng và nhận diện bộ khởi đầu, dễ mở khóa từng lớp, sprite ít thay đổi nên dễ bảo trì.
- Nhược: Hang Rễ Gai khác ít ở silhouette, dễ bị coi là đổi màu; trên nền hang tím dễ chìm.

## B · Chất liệu và màu (Tơi Lá Gối Tầng / Vải Gai Dệt Lửa)
- Ưu: nhận diện theo vùng cực rõ bằng màu (xanh lá hẳn, tím gai hẳn), đọc xa tốt ở Rừng Mưa Ngược.
- Nhược: mặc tơi che gần hết chi tiết bộ gốc nên nam và nữ gần giống nhau; bộ Hang Gai hơi tối trên nền tím.

## C · Đổi dáng (Nón Tán Rừng / Trùm Rễ Đêm)
- Ưu: silhouette khác hẳn, nón nhọn và mũ trùm đọc ngay ở góc camera game, hợp tinh thần "bộ mới là nhân vật mới".
- Nhược: Trùm Rễ Đêm che mặt và nền tím, cần viền sáng hơn khi vào Hang Gai; tốn nhiều texel hơn.

## Chi phí đưa vào game
Mỗi bộ là một tờ 4 hướng 14 × 22 cho mỗi giới (cùng định dạng hero sprite hiện có); icon HUD 16 × 16 nạp riêng. Phụ kiện đeo vẽ sẵn trong bộ, chưa tách lớp.

## Khuyến nghị
**C**: silhouette khác bộ khởi đầu là thứ người chơi thấy ngay từ xa, đúng yêu cầu pet/nhân vật đọc được ở góc camera. Nếu muốn ít rủi ro nhận diện thì chọn A cho Rừng Mưa và C cho Hang Gai (trộn được vì cùng khung).
