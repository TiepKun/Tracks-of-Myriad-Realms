# T-091 · Hướng render

Tầng Codex: sol61, 3 lần gọi (mỗi phương án một lần), không lên tầng. Mỗi ảnh là cùng một cảnh: đảo Bản Giới (cỏ lục, vàng lúa, đất nâu), Nhà Chinh Phục Túi Dò Dấu ở giữa, Nấm Ô theo sau, Khe Gai tím-đen-magenta ở rìa phải, vài cây/đá/nấm. Trời kem-đào, không xanh dương. Ảnh dựng bằng SVG tự vẽ, không dùng file của pack nào.

Cách phân biệt B và C trên ảnh tĩnh: B có bóng đổ dài theo hướng ánh sáng thật (cây, người, đá cùng đổ về phải-dưới) và mỗi khối có 3-4 bậc sáng tối lượng tử hóa; C là tile phẳng 64x32 có đường nối, sprite nhỏ, bóng elip vẽ sẵn dưới chân.

| | A · 3D cách điệu | B · 3D lọc pixel | C · Pixel 2D isometric |
|---|---|---|---|
| Code M0-M4 | giữ hết | giữ luật, save, va chạm | viết lại render + va chạm theo tile |
| Asset | giữ hết | giữ mô hình 3D | vẽ tay 4-8 hướng x 4 hoạt ảnh x 2 cỡ mỗi pet |
| Thêm thời gian | 0 | 1-2 tuần | 4-6 tuần |
| Bóng và ánh sáng | mềm, tính toán | tính toán, lượng tử hóa pixel | vẽ sẵn |

## Khuyến nghị: B
Giữ toàn bộ tiến độ M0-M4 (luật, bản lưu, camera, mô hình) mà vẫn có cảm giác pixel 2.5D người dùng nhắc. C đẹp nhưng đắt gấp 3-4 lần và bỏ asset đã có. A an toàn nhất nhưng không đổi cảm giác.

## Lưu ý khi xem
- Ảnh là concept 2D, không phải ảnh chụp từ engine. B trong game sẽ nhòe/rung nếu không khóa pixel theo camera; cần thử sớm.
- Nhân vật ở C chỉ cao khoảng 40 px nên chi tiết túi và ống bản đồ mất; sẽ phải vẽ lại sprite riêng.
