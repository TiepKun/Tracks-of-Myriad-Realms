# Tiến độ Dấu Chân Vạn Giới

**Mốc hiện tại** · M1 (M0 đóng 2026-12-11)  
**Bước tiếp theo** · M1: giao song song T-012 (render), T-014 (di chuyển + va chạm), T-018 (save, dev-high). Người dùng duyệt T-023/T-024.

## Checklist

- [x] M0 · Chốt engine và camera, viết ARCHITECTURE, scaffold repo, đề xuất hình ảnh đầu tiên.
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
| T-001 | Xong 2026-12-11 | Three.js + TS, camera 2.5D 3/4; tách thân hình nam/nữ và nghề | GAME-BRIEF "Quyết định đã chốt" |
| T-009 | Một phần | tiers.conf: gpt-6.1-sol, gpt-6.2-sol, gpt-6.2-astra | `codex exec -m <tên> "OK"`: chạy được; tầng dot chưa có tên |
| T-002, T-003 | Xong | docs/ARCHITECTURE.md; M1 chia thành T-011…T-022 | - |
| T-004 | Xong | package.json, tsconfig*, src/core/rng.ts, tests/, CI | `npm run check`: 7 test qua, build 530 kB (three) |
| T-005, T-006 | Đề xuất vòng 1, chờ duyệt (T-023, T-024) | docs/art/proposals/T-005-*, T-006-* | sol61: 7 + 4 lần gọi |
| M0 duyệt | Reviewer: chưa đạt → đã vá | ARCHITECTURE (T-028), hook (T-026), ranh giới core/rng/CI (T-027) | `npm run check`: 5 file, 56 test qua; build qua |
| M0 playtest | Đạt | `vite preview` bản production, Playwright | Cảnh khung hiện đúng góc 3/4; console chỉ có 404 favicon |
| T-011 | Xong | src/core/world, data/regions (Trạm 30×30, Lối Rễ 40×60) | validateRegions rỗng; liên thông đường đi chưa kiểm bằng thuật toán |
| Sự cố | Đã xử lý một phần | Nhật ký public từng chứa email người dùng (commit 34ca756) | Đã gỡ khỏi bản mới, hook che email; lịch sử git còn, chờ người dùng quyết viết lại |
| M1 | Chờ bắt đầu | - | Chưa chạy trên repo game |

## Lỗi còn lại và việc chưa kiểm chứng

Cập nhật theo kết quả thực tế khi bắt đầu triển khai. Ghi cách tái hiện, điều kiện môi trường và bước xử lý tiếp theo nếu có.
