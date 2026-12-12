# T-075 · Nhà Chinh Phục vòng 3 (pixel 2.5D)

Tầng `codex:astra63`, 3 lần gọi (mỗi phương án một lần). Gốc: vòng 1 chọn B "Túi Dò Dấu"; vòng 2 bị chê màu "bê đê, nữ tính". Vòng này nam và nữ là hai nhân vật riêng (dáng, trang phục, tóc, phụ kiện khác nhau), màu đất, trầm ấm, tránh pastel và xanh dương/lục làm chủ đạo. Lưới tối đa 14x22 texel (56x88 px ở cỡ thật), 4 hướng vẽ thật, viền #3A2A3F.

## Tệp

- `a-preview.png`, `b-preview.png`, `c-preview.png`: ảnh tổng hợp mỗi phương án (nam + nữ, 4 hướng, 1x trên cỏ cạnh Nấm Ô).
- `<a|b|c>-nam.png`, `<a|b|c>-nu.png`: bảng chi tiết 1600x1000 (hướng phóng to, cỡ thật 1x trên cỏ và thang xám, dải màu hex).
- `<a|b|c>-build.py`: script dựng lại; `<a|b|c>-ghi-chu.txt`: ghi chú.

## Phương án

**A · Thợ Săn Dấu.** Nam: vai rộng, khăn rằn đỏ gạch, áo choàng da nâu, túi dò dấu lớn khóa đồng sau lưng, la bàn đeo hông. Nữ: tóc đuôi ngựa cao, băng đô cam, gile vàng nghệ, ghệt cao, túi hông trái, la bàn cổ tay. Màu nâu đất, đỏ gạch, vàng nghệ.

**B · Khách Trèo Núi.** Nam: mũ len, kính trên trán, áo khoác dài nâu chocolate cổ lông kem, ba lô khung gỗ, gậy la bàn đồng. Nữ: mũ phi công cam, tóc bob, poncho sọc cam-kem, túi dò dấu hông, ống bản đồ. Màu nâu chocolate, cam gạch, kem.

**C · Người Lang Thang.** Nam: mũ rộng vành mù tạt, áo tơi rỉ sắt xé tua, tù và bên vai, la bàn xương đồng trước ngực. Nữ: khăn đỏ cam, bím tóc lệch vai, áo kem hoa văn nâu, dải lưng dài, túi tròn, la bàn đeo tay. Màu rỉ sắt, mù tạt, đỏ cam.

| | A | B | C |
|---|---|---|---|
| Nam / nữ khác nhau | Rất rõ (vai rộng - tóc đuôi ngựa) | Rõ ở mũ và áo | Rõ ở mũ vành - khăn |
| Silhouette ở 48 px | Tốt, tóc đuôi ngựa nổi | Nam hơi liền khối (áo dài) | Tốt nhất: vành mũ độc nhất |
| Tách khỏi cỏ | Nâu tối, nhấn vàng/cam | Nam tối, nữ cam nổi | Mũ vàng và áo cam nổi |
| Dò dấu | Túi lưng, la bàn hông/tay | La bàn trên gậy, túi hông | La bàn trước ngực/tay |
| Chi phí vào game | Thấp (khối cứng, tóc đuôi ngựa cần xương nhỏ) | Trung bình (gậy cầm tay, ba lô to) | Trung bình (vành mũ, tua áo) |

## Hạn chế

- Ở cỡ 14x22 texel, chi tiết la bàn nhỏ chỉ còn vài texel (B nặng nhất). Mặt chỉ có mắt và tóc mái, chưa biểu cảm.
- Nâu chiếm nhiều ở A và B: cần nhấn sáng (băng đô, khăn, kim la bàn) để không chìm khi nền cỏ tối.
- Đã đối chiếu bằng mắt, không thấy giống nhân vật game cụ thể nào; PM xem lại khi chốt.

## Khuyến nghị

**A · Thợ Săn Dấu**: nam và nữ khác nhau rõ nhất, màu đất đúng yêu cầu "mạnh, trầm ấm" cho nam mà nữ vẫn năng động, bám đúng tinh thần Túi Dò Dấu của vòng 1. Dự phòng **C** nếu muốn silhouette nổi bật và màu rực hơn; ghép được khăn đỏ cam của nữ C sang nữ A.
