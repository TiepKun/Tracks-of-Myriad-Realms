# Tiến độ Dấu Chân Vạn Giới

**Mốc hiện tại** · M0 (khởi động đội; engine và camera đã chốt 2026-12-11)  
**Bước tiếp theo** · Người dùng chốt T-001 trong docs/TODO.md. PM viết ARCHITECTURE (T-002) rồi chia M1.

## Checklist

- [ ] M0 · Chốt engine và camera, viết ARCHITECTURE, scaffold repo, đề xuất hình ảnh đầu tiên.
- [ ] M1 · Đi từ trạm sang Lối Rễ, camera 3/4 làm mờ vật che, mỗi dấu Nấm Ô chỉ cấp một Hạt Mưa.
- [ ] M2 · Giải quyết vòng theo ba ô, kiểm thử đổi chỗ, thắng và thuần hóa Nấm Ô.
- [ ] M3 · Gọi một pet theo chân, cho ăn/nâng Lv. 2, dùng Che Mưa và thử đủ ba pet ra sân.
- [ ] M4 · Hai dạng dấu vết dẫn tới cùng cuộc gặp Cú La Bàn. Dấu vết giữ qua tải lại và thua trận.
- [ ] M5 · Mở lối tắt của Ốc, hoàn tất demo, kiểm tra trình duyệt và đo hiệu năng.

## Nhật ký

| Mốc hoặc việc | Trạng thái | File hoặc thay đổi | Lệnh và kết quả |
|---|---|---|---|
| M0 | Đã dựng đội model | CLAUDE.md, .claude/agents/, docs/TODO.md; Codex gọi bằng codex exec | Chưa có code |
| M0 | Dashboard | Hook ghi lệnh `.claude/hooks/log_activity.py`, `scripts/dashboard/`, `docs/dashboard/`, `docs/art/PET-GUIDE.md` | Thử hook và build dashboard trên dữ liệu mẫu: qua. Chưa chạy trên máy người dùng (T-010) |
| M1 | Chờ bắt đầu | - | Chưa chạy trên repo game |

## Lỗi còn lại và việc chưa kiểm chứng

Cập nhật theo kết quả thực tế khi bắt đầu triển khai. Ghi cách tái hiện, điều kiện môi trường và bước xử lý tiếp theo nếu có.
