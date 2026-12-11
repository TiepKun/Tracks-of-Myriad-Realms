# T-091 vòng 2 · Hướng render: đảo Bản Giới nhiều tầng, pixel 2.5D

Người dùng góp ý vòng 1: "2.5D, camera 3/4 (isometric) cố định, cảnh đảo nhiều tầng khớp bản đồ T-092 C", sau đó chốt hướng pixel 2.5D. Ba ảnh vẽ cùng một cảnh, khác nhau ở cách dựng. Tầng Codex: sol62 (vòng sửa sau góp ý).

## Cảnh chung

Chiếu isometric 2:1 cố định, không phối cảnh hội tụ. Đảo ba bậc nối bằng dốc cỏ, cầu thang đá và cầu gỗ treo; mép đảo có rễ và đá treo; đảo con trôi xa. Tầng cao: Trạm Giao Giới và Cú La Bàn hoang. Tầng giữa: Nhà Chinh Phục (Túi Dò Dấu) và Nấm Ô đi theo. Tầng thấp: Bọ Đèn hoang (dấu "!" gợi bám dấu rồi thu phục) và Khe Gai tím-đen-magenta hắt quầng sáng. Màu cỏ lục, vàng lúa, nâu đất, trời kem/đào; không xanh dương chủ đạo. Mỗi ảnh có khung cận cảnh x4 để so kiểu vẽ pet.

## So sánh

| | A · 3D lọc pixel | B · Lai | C · Pixel 2D thuần |
|---|---|---|---|
| Ảnh | `a-3d-loc-pixel.svg` | `b-lai-sprite.svg` | `c-pixel-2d.svg` |
| Địa hình | 3D, lọc pixel | 3D, lọc pixel | tile 64x32 vẽ tay |
| Nhân vật, pet | khối 3D pixel hóa | sprite pixel vẽ tay 32-48 px | sprite vẽ tay |
| Giữ code M0-M4 | nhiều nhất | nhiều | rất ít |
| Asset phải vẽ | không thêm | sprite pet + nhân vật | tile + sprite |
| Chi phí ước thêm | 1 tuần | 2-3 tuần | 5-7 tuần |
| Rủi ro | nhòe hoặc rung khi camera chạy; pet kém sắc | ghép sprite với độ sâu 3D; khối lượng sprite | viết lại render, va chạm theo tile |

## Cách dựng trong Three.js

- **A:** `OrthographicCamera` góc 3/4 cố định (xoay 45 độ, nghiêng khoảng 30 độ), render vào `WebGLRenderTarget` nhỏ (lưới 3-4 px màn hình, `NearestFilter`), pass hậu kỳ lượng tử hóa màu theo bảng khoảng 32 màu và outline theo depth/normal; snap vị trí camera theo texel để chống rung. HUD vẽ lên canvas riêng.
- **B:** như A cho địa hình; pet và nhân vật là `Sprite`/quad billboard dùng atlas 4-8 hướng, đổ bóng bằng blob dưới chân, sắp xếp theo độ sâu, chọn hướng theo góc camera và hướng đi.
- **C:** bỏ 3D cho thế giới: lưới tile isometric 64x32, canvas hoặc quad Three.js phẳng, va chạm và độ cao theo tile, bóng vẽ sẵn.

## Đánh giá và khuyến nghị

Người dùng đã chọn **A** trên dashboard. PM đã ghi nhận lựa chọn đó. Đánh giá của artist, để PM tham khảo khi lập mốc:

- B là hướng tôi khuyên theo tiêu chí "pet đẹp, nhận ra từ xa" (PET-GUIDE): sprite vẽ tay cho pet sắc nét hơn hẳn khối 3D pixel hóa, địa hình vẫn rẻ. Khối lượng sprite là chi phí chính.
- A rẻ nhất và giữ code nhiều nhất; chấp nhận pet đơn giản hơn. Có thể nâng lên B sau, vì hạ tầng hậu kỳ pixel và camera trực giao dùng chung.
- C đẹp nhất về độ thuần nhưng tốn nhất và bỏ phần lớn công M0-M4.

## Ghi chú chất lượng

- SVG đã kiểm bằng `xmllint --noout` và xem ảnh render. Kích thước 212 KB, 308 KB, 122 KB, viewBox 1600x1000.
- Pet hoang và nhân vật trong ba ảnh là phác nhanh để so cách dựng; hình dáng chưa khớp tuyệt đối với SVG đã duyệt ở T-005 và T-006 (ví dụ Bọ Đèn trông giống ốc hơn). Khi chốt hướng, thiết kế sprite hoặc mô hình thật phải bám đúng SVG đã duyệt.
- Không dùng, không chép file từ pack bên ngoài.
