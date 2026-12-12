# T-106 · Phương án B — Đảo nhiều tầng

## Khung nhìn và vật liệu

- Dùng OrthographicCamera, phương vị 45°, góc nhìn xuống 30°. Bắc chếch lên phải, đông chếch xuống phải. Mỗi cạnh đảo chính chia 16 ô minh họa. Một ô tương ứng 1,875 m tại Trạm và 3,75 m tại Lối Rễ. Giữ kích thước thật của nhân vật khi đổi vùng trong game.
- Render cảnh 1400 × 900 vào đích 350 × 225, phóng 4 lần bằng NearestFilter, tắt MSAA và làm mượt. Vẽ chữ ở độ phân giải đầu ra. Khóa camera theo bước texel để hạn chế rung cạnh.
- Dùng MeshToonMaterial cho mọi khối đặc. Đèn chính từ trên trái màn hình. Dùng gradientMap 3 mức lấy mẫu nearest, lưu chỉ số họ màu theo đỉnh và tra bảng màu ở bước cuối để tránh sinh sắc ngoài bảng. Tạo viền #3A2A3F rộng 1 texel ở chỗ đổi độ sâu hoặc pháp tuyến lớn, bỏ qua đường ghép giữa ô phẳng. Vẽ quầng sáng sau bước tra màu.
- Ghép mặt nền thành BufferGeometry theo cụm. Dùng atlas 64 × 64 chứa bốn mẫu 32 × 32, mỗi mẫu 2 × 2 ô vuông 16 × 16 trước phép chiếu. Lấy mẫu nearest, không mipmap, lấy UV tại tâm texel. Đổi màu nền theo tính chẵn lẻ của tổng hai chỉ số ô. Giữ vệt cỏ, sỏi và chấm hoa trong texture. Có thể thay bằng vertexColors với đỉnh riêng ở mép mỗi ô.

| Họ màu | Sáng | Giữa | Tối | Chi tiết |
|---|---|---|---|---|
| Cỏ | #D8EF91 | #A5D671 | #65AC70 | #416B59 |
| Đất và cát | #FFE09B | #EDB778 | #C88960 | #975D49 |
| Đá | #FFF2D8 | #D9CFC6 | #ABA1AF | #665B71 |
| Gỗ | #FFD398 | #D79A61 | #A96950 | #754649 |
| Mũ nấm | #FF9480 | #F66159 | #C74154 | #802F49 |
| Da và tóc | #FFE1BD | #F0AA87 | #935943 | #573C46 |

Cỏ luân phiên sáng và giữa, đất nung luân phiên giữa và tối, đá lát luân phiên giữa và tối, cát luân phiên sáng và giữa. Chỉ dùng màu thứ tư cho khe, mặt khuất sâu và đốm nhỏ.

## Dựng hình trong Three.js

Tên họ màu trong bảng dưới chỉ các dải MeshToonMaterial ở trên. Gộp các khối tĩnh cùng vật liệu sau khi biến đổi về tọa độ cục bộ. Tách phần cần xoay, mở hoặc nhấp nháy.

| Món | Hình học | Màu và chuyển động |
|---|---|---|
| Đảo và thềm | Mặt lưới, 2 vành hộp, chóp đá lệch tâm, rễ thuôn và 4 bậc hộp | Cỏ trên, đất giữa, đá và gỗ phía dưới |
| Cây | 1 CylinderGeometry 6 cạnh, 3 DodecahedronGeometry ép dẹt | Gỗ và cỏ, xoay từng tán theo hạt giống cố định |
| Bụi và hoa | 2 đa diện thấp, cụm mặt cắt alpha | Cỏ, cánh #FFF6D7, nhụy #F9C353 |
| Nấm lớn | 1 trụ loe, bán cầu 10 cạnh, đốm theo UV | Mũ nấm, thân #FFF6D7 và #F0AA87 |
| Nấm nhỏ | 1 trụ ngắn, bán cầu 6 cạnh | Cùng dải nấm, giảm số đốm |
| Đá lớn | Trụ 8 cạnh có vòng đỉnh thu nhỏ | Đá, nghiêng mặt trên về trái |
| Đá nhỏ | Trụ 6 cạnh nén dọc | Đá, đổi góc quay theo cụm |
| Đèn lồng và dây đèn | 3 hộp làm cột và tay đỡ, 1 lồng, dây chia 8 đoạn, bóng lặp bằng InstancedMesh | Gỗ, lõi #FFE465, tua #F66159, quầng vàng opacity 0,24 |
| Tường rào | 2 cọc và 2 xà hộp mỗi nhịp | Gỗ, ghép collider dọc mỗi cạnh, chừa cửa bắc |
| Cổng đá | Mỗi trụ gồm chân, 3 đốt, mũ, nối bằng 3 nêm | Đá, rêu cỏ, khóa #59BAA0 |
| Cổng Rừng Mưa | Vòm đá, 6 song hộp, 2 cán và cờ cắt tam giác | Gỗ, cờ #C74154, khóa #F9C353. Khi có cờ tiến trình mới nâng song và bỏ chặn |
| Đài Dò Vết · T-084 A | Chân, cổ, bàn đá, đĩa trụ 12 cạnh trên pivot đứng, kim tam giác | Đá, vành #F9C353, tâm #59BAA0, kim #FFFAEE. Chỉ xoay đĩa |
| Đài Quan Sát | 1 thềm, 1 vòm cổ, 1 bệ ngắm có vòng chia hướng | Đá, điểm ngắm #FFE465 |
| Phiến đá ba vạch | 1 hộp vát, 3 rãnh trên mặt hướng camera | Đá, trong rãnh #59BAA0 |
| Nhà trạm | Thân hộp, cột, 2 mái lăng trụ, sống mái, cửa và bậc | Gỗ, tường đất sáng, mái theo dải mũ nấm, cửa sổ #FFE465 |
| Thùng gỗ | 1 hộp, nẹp chéo và ván trong UV | Gỗ, dùng chung hình học cho cả hai thùng |
| Bàn chăm pet | 2 chân hộp, mặt gỗ, đệm, cú ghép 2 đa diện | Gỗ, đệm #59BAA0, cú #B79AEA và #FFF6D7 |
| Điệp | 1 đầu đa diện, tóc chỏm, thân và chi hộp | Da và tóc, áo #59BAA0, khăn #F9C353 và #E58352 |
| Rễ nổi và vách rễ | 5 trụ thuôn nối theo đường gấp, lặp quanh bệ thân cây có gờ | Gỗ, phủ cỏ trên đỉnh, giữ rễ ngoài dải đi bộ |
| Mưa một ô | 1 mặt đất hình vuông và 2 mặt đứng lệch nhau | Đá #665B71 và cỏ #416B59 cho nền ướt. Giọt #83CDED, đuôi #FFFAEE kéo xuống |
| Vách mưa | 7 nhịp ngang, 3 lớp lệch nửa ô theo chiều sâu, trụ đá hai đầu | Dịch UV lên, lệch pha từng lớp. Quầng #FFFAEE opacity 0,25. Tắt depthWrite cho quầng, giữ depthTest |
| Mây | Các mặt phẳng bậc thang phía dưới đảo | #FFF6D7, #FFFAEE, #FFE1BD, #F0AA87 |

Bảy nhịp mưa rộng 26,25 m, cộng phần chân trụ để đạt gần 27 m. Ba lớp phủ khoảng hai ô sâu. Chỉ dùng một collider mỏng chạy ngang giữa hai trụ. Khóa cả đường vòng sát vách rễ. Cổng đá phía sau dẫn sang Bãi Đá Chỉ Phương. Nhánh đông kết thúc trước vách.

## Ước lượng chi phí cho một khung hình

Mỗi cụm trang trí tính là một vật dù ghép từ nhiều khối. Ước lượng khi cả vùng nằm trong camera, dùng bóng tiếp xúc ghép lô, không có shadow map. Mỗi mesh sau gộp hoặc lô instance dùng một vật liệu và một lượt vẽ. Cộng hai lượt toàn màn hình cho viền, tra màu và phóng ảnh. Chưa tính giao diện.

| Vùng | Cụm vật | Mesh rời trước gộp | Mesh sau gộp | Draw call |
|---|---:|---:|---:|---:|
| Trạm Giao Giới | 50–60 | 280–380 | 32–42 | 34–44 |
| Lối Rễ | 45–60 | 400–560 | 36–48 | 38–50 |
| Bãi Đá Chỉ Phương, riêng cụm minh họa | 3 | 35–50 | 6–9 | 8–11 |

Ví dụ ở Lối Rễ, dự trù 8–10 lô nền, đảo và mây, 14–18 lô cây, rễ và nấm, 8–10 lô kiến trúc và đèn, 6–10 lô nước, hiệu ứng và chi tiết. Bãi Đá chỉ có mẫu đạo cụ nên chưa thể suy ra chi phí toàn vùng. Đây là dự toán, chưa đo trên máy. Khi có cảnh chạy được, cộng renderer.info.render.calls qua các pass của cùng khung hình.

## Đánh đổi

- Lưới cỏ và mép đất nhiều tầng giúp đọc độ cao. Đèn và nấm đỏ đánh dấu các đoạn rẽ. Hai trụ, dải ướt và dòng mưa ngược vẫn chỉ rõ giới hạn khi tắt chuyển động.
- Tán cây tiền cảnh có thể che nhân vật. Kiểm tra dọc nhánh đông và chân thềm, hạ tán hoặc cắt alpha theo vùng che nếu cần.
- Ba lớp mưa tăng số lần tô cùng một điểm ảnh. Trên máy yếu, giữ hai lớp, vệt ướt và trụ. Gộp giọt theo lớp để tránh một lượt vẽ cho từng giọt.
