---
name: dcvg-perf
description: Đo và tối ưu hiệu năng web 3D theo frame time, draw calls, tải GLB và
  cảnh ba pet.
argument-hint: '[khu vực hoặc cấu hình]'
model: sonnet
effort: high
disable-model-invocation: true
---

Cần đo: $ARGUMENTS

- Đọc ngân sách trong GAME-BRIEF. Dùng build production. Ghi thiết bị, GPU, trình duyệt, viewport, DPR, chất lượng, tình trạng cache và công cụ đo. Chạy cùng camera, đường đi, VFX và tải cảnh để so trước/sau.
- Đo riêng đường chạy trong rừng có pet đi theo, combat ba pet có VFX và tải lạnh. Làm nóng phần đo frame time. Thu khoảng 60 giây mỗi kịch bản khi làm phép đo nghiệm thu. Tóm tắt median, p95, draw calls, triangles và dung lượng tới lúc có thể điều khiển. Ghi đo smoke test riêng nếu chỉ chạy đoạn ngắn.
- Chọn tối ưu theo nút thắt. CPU/draw calls: gộp các đối tượng lặp và giới hạn cập nhật xa. GPU: kiểm tra bóng, DPR, particle, vật liệu. Network/decode: so dung lượng truyền và thời gian giải mã trước khi thêm codec.
- Đo lại cùng điều kiện sau thay đổi. Ghi số thực vào PROGRESS. Trong trình duyệt không có GPU thích hợp, ghi phần đo xác nhận được và để mục FPS nghiệm thu mở.
