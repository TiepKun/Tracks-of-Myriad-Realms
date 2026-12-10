---
name: dcvg-combat
description: Thiết kế, kiểm tra hoặc sửa bộ giải quyết vòng, đội hình ba pet, đổi
  chỗ, thuần hóa hoặc dấu vết.
argument-hint: '[ca combat hoặc lỗi]'
model: sonnet
effort: high
---

Trọng tâm: $ARGUMENTS

- Đọc mục combat và save trong GAME-BRIEF trước khi đổi luật. Theo dõi pet bằng ID. Chốt slot của ý định địch khi công bố. Hoán đổi trước hành động. Giữ lệnh của pet bị đổi vị trí. Từ chối một vòng có hai lần đổi hoặc có pet gục trong lệnh đổi.
- Viết hoặc chạy kiểm tra tập trung cho ca đích. Dùng fixture ổn định. Ca chuẩn là Nấm Ô từ trái đổi với Bọ Đèn yếu HP ở giữa. Bọ thực hiện lệnh ở trái, Gió Quặt đánh Nấm Ô ở giữa.
- Với thuần hóa, kiểm tra chỉ mở sau thắng. Xác nhận hai lần chỉ thêm một cá thể. Với gacha, kiểm tra hai nhánh, tải lại giữa hoạt ảnh, tiêu vé một lần và cùng encounter đích.
- Tách luật khỏi animation. Khóa nhập khi xác nhận vòng, chấm dứt vòng ngay khi thắng hoặc thua. Khi đổi phạm vi dữ liệu lưu, kiểm tra bản lưu hợp lệ cũ và trường rỗng.
- Ghi kết quả mong đợi, kết quả quan sát, lệnh đã chạy và phần còn thiếu trong PROGRESS nếu đã thay đổi dự án.
