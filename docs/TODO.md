# Bảng việc chung · Dấu Chân Vạn Giới

Quy ước: xem mục **Quy ước TODO** trong `CLAUDE.md`.
Trạng thái `[ ]` chưa làm · `[~]` đang làm · `[x]` xong · `[!]` bị chặn.
Chủ việc `@pm` (Opus 5.5 high, phiên chính) · `@scout` `@docs` (Haiku 5.5) · `@dev` `@tester` `@artist` (Sonnet 5.5 medium) · `@dev-high` (Sonnet 5.5 high) · `@dev-opus` `@reviewer` (Opus 5.5 high) · `@user` (người dùng quyết).
Tầng Codex: xem `scripts/codex/run.sh --list`; mặc định `codex:sol61`, chỉ PM ghi `codex:astra`. Luật chọn tầng: mục **Đội model** trong `CLAUDE.md`.

**Mốc hiện tại** · M0 · Khởi động đội và chốt nền tảng

## Hộp thư đến (việc mới, PM phân loại)

- (trống)

## Đang làm và sắp làm

### M0 · Khởi động

- [ ] T-001 · @user · M0 · Chốt engine (Three.js hay Godot 4) và camera (2.5D 3/4 hay sau vai) · nghiệm thu: PM ghi quyết định vào GAME-BRIEF
- [ ] T-009 · @user · M0 · Chạy scripts/codex/check.sh, sửa tên model sai và thêm model GPT còn thiếu vào scripts/codex/tiers.conf · nghiệm thu: mọi tầng báo "chạy được"
- [ ] T-010 · @user · M0 · Kéo bản mới, mở lại `claude` để nạp hook, chạy một lệnh bất kỳ rồi `scripts/dashboard/publish.sh` · nghiệm thu: dashboard trong Claude app hiện lệnh đầu tiên và đúng tên model
- [ ] T-002 · @pm · M0 · Viết docs/ARCHITECTURE.md: module, ranh giới luật/engine, hợp đồng dữ liệu pet và bản lưu · nghiệm thu: dev có thể scaffold mà không hỏi thêm
- [ ] T-003 · @pm · M0 · Chia M1 thành việc ≤ nửa ngày, có chủ và tiêu chí nghiệm thu · nghiệm thu: mục M1 bên dưới đầy đủ
- [ ] T-004 · @dev · tier:dev · M0 · Scaffold repo (TypeScript, lệnh typecheck/test/build, CI tối thiểu) theo ARCHITECTURE · nghiệm thu: ba lệnh chạy qua trên repo rỗng
- [ ] T-005 · @artist · codex:sol61 · M0 · Đề xuất bảng màu và 3 phương án silhouette Nhà Chinh Phục nam/nữ ở góc camera của game (giao Codex) · nghiệm thu: docs/art/proposals/T-005-*/README.md có ảnh và khuyến nghị
- [ ] T-006 · @artist · codex:sol61 · M0 · Đề xuất concept 4 pet demo: Nấm Ô, Ốc Bậc Thang, Cú La Bàn, Bọ Đèn (giao Codex) · nghiệm thu: mỗi pet 2 phương án silhouette + bảng màu
- [ ] T-007 · @docs · tier:docs · M0 · Viết README.md giới thiệu dự án, cách chạy, cách đội model làm việc · nghiệm thu: README khớp lệnh thật sau T-004
- [ ] T-008 · @tester · tier:tester · M0 · Dựng khung test luật (fixture pet, runner) và một test mẫu chạy được · nghiệm thu: lệnh test qua, có fixture Nấm Ô và Bọ Đèn

### M1 · Đi từ trạm sang Lối Rễ

- [ ] (PM chia ở T-003)

## Đã xong

- (trống)
