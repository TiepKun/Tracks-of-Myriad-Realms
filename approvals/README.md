# Câu trả lời từ dashboard

Nhánh này chỉ chứa `approvals/<khóa>.json`: câu trả lời người dùng gửi bằng nút Gửi trên dashboard.
Lượt cập nhật của dự án ghi vào đây; PM ở máy đọc bằng `scripts/approvals/wait.sh <khóa>`.
Mỗi file: `{"key", "option", "label", "note", "round", "at"}`. `option` = `khac` nghĩa là "Phương án khác" (đọc `note`).
