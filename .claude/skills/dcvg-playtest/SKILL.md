---
name: dcvg-playtest
description: Kiểm tra luồng thật trên trình duyệt bằng Playwright hoặc công cụ trình
  duyệt có sẵn.
argument-hint: '[luồng hoặc mốc cần kiểm tra]'
model: sonnet
disable-model-invocation: true
---

Luồng: $ARGUMENTS

1. Dùng lệnh dev hoặc preview của repo, mở đúng URL mà server in ra. Ưu tiên chạy bản production preview cho các ca trước bàn giao.
2. Quan sát UI và console. Đi từ menu đầu qua phần được yêu cầu, thử thao tác bằng chuột và phím. Nếu phù hợp, kiểm tra 1280×720 và 1920×1080, modal đóng đúng, tiêu điểm và điều khiển trở về đúng trạng thái.
3. Đối với combat, nhìn thấy đòn địch, ô đích và hai pet đổi vị trí rõ trước khi xác nhận. Đối với gacha hoặc save, tải lại trang sau thao tác và kiểm tra hiển thị kết quả cũ.
4. Ghi bước tái hiện, thông báo lỗi nếu có, ảnh trước/sau khi ảnh giúp chẩn đoán và kết quả thực tế. Nếu Playwright thiếu, dùng trình duyệt sẵn có. Ghi chính xác các ca còn chưa chạy.
