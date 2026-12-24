# T-164 · Vẽ lại Hang Rễ Gai theo kiểu dungeon

Người dùng, 2026-12-24: "game vào hang chỉnh lại đồ hoạ như trong dungeon ấy nhìn đang xấu quá". Vòng này chỉ làm mẫu
phòng Cửa Rễ. Chưa đưa gì vào game. Khuyến nghị **C** vì đúng chữ "dungeon" nhất.

`so-sanh.png`: hang đang có và ba phương án. Mỗi phương án: `-1-cua` (trước cửa bắc), `-2-giua`, `-3-vao` (khung 480×270 phóng ×3), `-ca-phong` (cả phòng 768×832, 1x).
GIF đi từ nam lên bắc nằm ở thư mục file dự án `T-164-hang-dungeon/`, không đưa vào repo vì nặng 7–9 MB.

## Đúng với game tới đâu

- Cùng phép chiếu `roomProjection` (32/24/32 texel một mét, ảnh nền 768×832), cùng cửa, lối nam, điểm gặp quái và bốn vật cản của `HRG_CUA_RE`.
- Khối vách hai bên vẽ liền vào tường, nên khe rộng 1 m sau khối (x 0–1 và 19–20) phải bịt bằng vật cản khi đưa vào game.
- Thùng, rương, trụ đuốc sát tường nằm trong khoảng 1 m cạnh vách, cần vật cản nhỏ. Hồ nước (B) và mương (C) chưa có luật: hoặc đi qua được, hoặc thêm vật cản và giữ các nắp lưới làm cầu.
- Ảnh dựng bằng Python, chưa chạy qua `RoomView2D`. Lửa, nước chảy và ánh đèn cần thêm lớp động vào renderer.

## Phần tạm

Nhà Chinh Phục và Cú La Bàn là hình Codex đã có (Cú bỏ viền trắng). Hình nhân vật, pet, boss và Nhạn vẫn chờ Codex ở T-162.
Bảng tên và thanh HP dùng hàm vẽ HUD của T-161 C, thêm dấu ngã; số liệu trên đó là số mẫu.

## Dựng lại

`OUT=/tmp/t164 python3 dung.py a_den b_hang c_ham --gif && OUT=/tmp/t164 python3 ghep.py` (cần numpy, Pillow, ffmpeg).
`kit.py`: bảng màu, ánh sáng, rễ, lá, tinh thể, lửa. `a_den.py`, `b_hang.py`, `c_ham.py`: từng phương án. Không dùng asset ngoài.
