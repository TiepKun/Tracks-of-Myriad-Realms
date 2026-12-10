---
name: dcvg-build
description: Triển khai hoặc tiếp tục một mốc demo Dấu Chân Vạn Giới, tự sửa lỗi và
  cập nhật tiến độ.
argument-hint: '[M1–M5 hoặc tiếp tục]'
model: sonnet
disable-model-invocation: true
---

Việc cần làm: $ARGUMENTS

1. Đọc PROGRESS, GAME-BRIEF và các script hiện có. Nếu người dùng nói tiếp tục, chọn việc chưa xong được ghi gần nhất. Nếu repo mới, bắt đầu M1.
2. Tạo một checklist ngắn cho phạm vi được yêu cầu. Dựng luồng đầy đủ qua các điểm sử dụng thật. Với M1, bắt đầu bằng hình khối tạm và camera có va chạm.
3. Thử phần mới ở chỗ người chơi sử dụng. Khi gặp lỗi, tái hiện, ghi tín hiệu quan sát được, xác định nguyên nhân, sửa và chạy lại. Thử các bước độc lập nếu môi trường thiếu một công cụ.
4. Kiểm tra typecheck, test và build bằng lệnh sẵn có. Kiểm tra bằng trình duyệt nếu sửa UI, input, chuyển vùng hay save. Nếu repo mới cần tạo script kiểm tra phù hợp với scaffold thực tế.
5. Ghi kết quả vào PROGRESS và đánh dấu việc trong docs/TODO.md. Đánh dấu đúng phần đã đạt. Tiếp tục các bước thuộc phạm vi người dùng giao khi còn làm được.
