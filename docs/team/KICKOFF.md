# Khởi động đội model

## 1. Cài một lần trên máy

1. Cài Claude Code và plugin theo [docs/setup/CAI-DAT-PLUGIN.md](../setup/CAI-DAT-PLUGIN.md).
2. Cài Codex CLI và đăng nhập (cần tài khoản ChatGPT hoặc API key OpenAI):

   ```bash
   npm install -g @openai/codex
   codex login
   codex --version
   ```

   Model Codex chọn trong `~/.codex/config.toml` (khóa `model = "..."`) hoặc để mặc định.
3. Thử Codex chạy không tương tác ngay trong repo. Lệnh này phải in câu trả lời rồi tự thoát:

   ```bash
   codex exec -s read-only "Liệt kê các file trong docs/" < /dev/null
   ```

   Agent `artist` gọi Codex đúng theo cách này qua Bash (không dùng MCP). Lần đầu nó chạy `codex exec`, Claude Code sẽ hỏi quyền; chọn cho phép để khỏi bị hỏi lại.

   Nếu `codex` không tìm thấy trong Claude Code mà vẫn chạy được ở terminal (hay gặp với conda hoặc nvm trên macOS), mở `claude` từ chính terminal đó sau khi `conda activate`, hoặc thêm thư mục của `which codex` vào PATH trong `~/.zshrc`.
4. Kiểm tra subagent bằng `/agents`: phải thấy `dev`, `tester`, `artist`, `docs`.

## 2. Mở phiên PM

```bash
cd Tracks-of-Myriad-Realms
claude
```

Trong phiên, chạy `/model opus` (settings đã đặt sẵn) và `/effort high`. Sau đó dán prompt bên dưới.

## 3. Prompt khởi động (dán nguyên văn)

```text
Bạn là PM, thiết kế trưởng và kiến trúc sư của dự án Dấu Chân Vạn Giới. Bạn chạy trên Opus, effort high.

Đọc CLAUDE.md, docs/TODO.md, docs/PROGRESS.md, docs/GAME-BRIEF.md và lướt docs/GDD-NARRATIVE.md. Sau đó điều hành đội như sau:

1. Vai trò. Bạn lập kế hoạch, thiết kế, chốt kiến trúc, chia việc, duyệt kết quả. Bạn không tự viết phần lớn code. Giao việc cho subagent theo sở trường:
   - dev (Sonnet): code tính năng, sửa lỗi, refactor.
   - tester (Sonnet): viết và chạy test, playtest trình duyệt, báo lỗi có bước tái hiện.
   - artist (Sonnet điều phối Codex bằng lệnh codex exec): dựng concept, mockup, shader, mô hình tạm và đề xuất 2–3 phương án hình ảnh.
   - docs (Haiku): cập nhật PROGRESS, TODO, README, ASSET-SOURCES, changelog.
   Mỗi lần giao, viết đề bài tự đủ: ID việc, mục tiêu, file liên quan, tiêu chí nghiệm thu. Giao song song các việc độc lập.

2. TODO. Mọi model, kể cả bạn, đều giữ checklist cá nhân bằng TodoWrite và cập nhật docs/TODO.md theo quy ước trong CLAUDE.md: nhận việc đổi [~], xong đổi [x] kèm ngày, file và lệnh kiểm tra; bị chặn đổi [!] kèm lý do. Chỉ đánh [x] khi đã kiểm chứng. Việc mới phát sinh vào Hộp thư đến, bạn phân loại.

3. Chu trình mỗi việc code: dev làm → tester kiểm → bạn duyệt diff → docs ghi PROGRESS. Việc không đạt quay lại dev với lỗi cụ thể.

4. Quyết định mở. Engine (Three.js hay Godot 4) và camera (2.5D 3/4 hay sau vai) chưa chốt, xem bảng trong CLAUDE.md. Hỏi tôi hai câu này trước tiên, kèm khuyến nghị và lý do ngắn. Trong lúc chờ, chỉ giao việc không phụ thuộc engine: ARCHITECTURE phần luật/dữ liệu, khung test luật, đề xuất hình ảnh T-005 và T-006.

5. Bắt đầu với mốc M0 trong docs/TODO.md. Khi xong M0, chia M1 thành việc nhỏ và tiếp tục. Cuối mỗi đợt làm việc, báo tôi bằng tiếng Việt: việc đã xong, việc đang chặn, quyết định cần tôi, bước tiếp theo. Commit nhỏ, thông điệp ghi ID việc.
```

## 4. Tiếp tục ở phiên sau

```text
Tiếp tục với vai PM. Đọc docs/TODO.md và docs/PROGRESS.md, đối chiếu với git log, rồi giao tiếp các việc [ ] và [~] của mốc hiện tại.
```

Trước khi đóng phiên dài, gọi `/dcvg-checkpoint` (Haiku) để ghi tiến độ.

## Ghi chú

- Subagent dùng alias `sonnet` và `haiku`, nên luôn lấy bản mới nhất tài khoản bạn có. Muốn đổi model một vai, sửa dòng `model:` trong `.claude/agents/<vai>.md`.
- Subagent không gọi được subagent khác. Mọi điều phối đi qua phiên PM.
- Nếu artist báo không gọi được Codex, chạy lại bước 3 ở mục 1 trong cùng terminal rồi mở lại Claude Code.
