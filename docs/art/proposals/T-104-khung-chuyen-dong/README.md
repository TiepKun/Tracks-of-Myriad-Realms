# T-104 · Khung chuyển động (vòng 1)

Bộ tham chiếu để dev dựng hoạt ảnh cho Nam C, Nữ C, Nấm Ô, Bọ Đèn, Cú La Bàn, Ốc Bậc Thang: Đứng yên, Đi, Đánh, Bị đánh, Gục; 4 hướng (trước-trái, trước-phải, sau-trái, sau-phải). Khung sinh bằng biến đổi theo texel từ sprite T-075 C / T-103 B / T-076 C (dịch nguyên texel, squash/stretch theo lớp thân, xoay nghiêng khi gục, nháy trắng khi bị đánh, bóng đổ co giãn).

Tạo lại: `python3 -B build.py` trong thư mục này (Cairo, không cần PIL).

## Tệp mỗi phương án (x = a hoặc b)
- `x-<id>-sheet.png`, id: `nam`, `nu`, `nam-o`, `bo-den`, `cu-la-ban`, `oc`. 1 texel = 1 px, nền trong suốt. Hàng = (động tác, hướng), cột = khung, gốc chân cố định theo `anchor`. Thứ tự hàng/cột và ô nằm trong `x-khung.json` (`rowOrder`, `columnOrder`, `cellTexels`, `anchor`).
- `x-khung.json`: tên khung, ms mỗi khung, tổng ms, loop, và với Đánh có khung chạm `hitFrame`, `hitTexel`, ms từ đầu tới chạm.
- `x-preview.png`: dải khung hướng sau-phải cho Nam, Nữ, Nấm Ô, Bọ Đèn, Cú La Bàn, Ốc; khung chạm tô nổi.
- `x-nam-danh.gif`, `x-nam-o-idle.gif`: hoạt ảnh xem nhanh.
Sheet chỉ ở 1x vì bản x4 vượt 1600 px; dev phóng nearest x4 khi nạp.

## A · Nảy tròn (5 đến 6 khung)
- Ưu: sinh động, squash/stretch và anticipation cho cảm giác anime; đòn đánh có dồn lực rồi bật ra, dễ đọc khi pet quay lưng.
- Nhược: nhiều khung nên nặng hơn, chuyển động mạnh dễ làm nhòe silhouette ở 4 px/texel; tổng thời gian đòn 560 ms, dài hơn.

## B · Chắc gọn (4 khung)
- Ưu: ít khung, giữ khung dứt khoát, ít texel dịch nên silhouette ổn định; đòn 450 ms, chạm ở 60 ms, hợp nhịp trận; sheet nhỏ hơn (192 px rộng).
- Nhược: ít "nảy" hơn, đòn đánh trông cứng hơn.

## Chi phí đưa vào game
Dev dựng hoạt ảnh billboard theo JSON (tween vị trí/scale theo `ms`), hoặc nạp sheet làm sprite trong HUD. Không cần đổi luật; điểm chạm `hitFrame` để khớp VFX T-107 / T-120.

## Khuyến nghị
**B** làm nền cho chuyển động trong trận (ổn định, nhanh, sheet nhỏ), và có thể mượn nhịp A cho Đứng yên và Gục của pet (nảy mềm hợp thú). Hạn chế đã thấy: Gục của Ốc xoay ngang hơi lạ ở cả hai; nên tinh chỉnh khi dựng thật.
