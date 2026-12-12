# T-102 · Bảng màu và hướng dẫn dựng khối pixel

Tier: codex:astra63 (3 lần gọi, một lần mỗi phương án). Mỗi tờ SVG 1600x1000 cùng bố cục: trái là bảng màu (Bản Giới, da/tóc, trang phục, pet, UI, bộ Gai) và bốn dải Tiên/Linh/Dị/Địa; phải là minh họa khối đá, cây, Nấm Ô trên lưới 4 px, tỉ lệ nhân vật 12x16 texel và pet 8-12 texel, ghi chú Three.js.

| | Tông | Số màu | Ưu | Nhược |
|---|---|---|---|---|
| A `a-sang-trong.svg` | Sáng trong, bão hòa vừa | 37 | Thoáng, dễ đọc | Ít nhấn, cần kiểm độ sáng pet/nền; hơi nhiều màu |
| B `b-nang-lua.svg` | Rực rỡ, tương phản mạnh | 34 | Pet nổi bật, viền đậm | Chói, lệch tinh thần Rừng Mưa Ngược |
| C `c-nang-cuoi-ngay.svg` | Ấm hoàng hôn | 32 | Hài hòa, gọn đúng 32 màu | Dịu, cần nhấn cho pet |

Cho dev: `palette-a.json`, `palette-b.json`, `palette-c.json` (mảng màu có tên, nhóm, kèm dải bốn giới).

## Áp vào Three.js
- MeshToonMaterial: `gradientMap` là texture 3x1 (tối/giữa/sáng), `NearestFilter`; màu base lấy từ nhóm vật liệu trong bảng, viền tối là màu viền của nhóm đó (qua bước viền hậu kỳ hoặc mesh vỏ đảo mặt).
- Hậu kỳ pixel: sau khi hạ về lưới 4 px, gom mỗi texel về màu gần nhất trong palette (uniform mảng vec3, hoặc LUT 3D); dải bốn giới nạp theo vùng.
- Xanh dương chỉ nhấn (giọt mưa, áo ngọc), dưới 20% diện tích.

## Khuyến nghị: C
Ấm và hài hòa với định hướng "tươi sáng, tránh xanh dương chủ đạo", gọn 32 màu nên bước gom màu rẻ, bóng tím hoa cà giữ được độ sâu mà không đen như B. Nếu pet bị chìm nền thì lấy màu nhấn của B cho riêng nhóm pet.

Lưu ý kiểm: thang xám pet so với nền cỏ trước khi khóa; Cú La Bàn (lông nâu/tím) cần so với đất.
