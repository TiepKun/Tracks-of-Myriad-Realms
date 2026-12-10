# Khởi động đội model

## 1. Cài một lần trên máy

1. Cài Claude Code và plugin theo [docs/setup/CAI-DAT-PLUGIN.md](../setup/CAI-DAT-PLUGIN.md).
2. Cài Codex CLI và đăng nhập (cần tài khoản ChatGPT hoặc API key OpenAI):

   ```bash
   npm install -g @openai/codex
   codex login
   codex --version
   ```

   Đội không dùng model mặc định của Codex: mỗi tầng chỉ định model riêng ở bước 3.
3. Khai báo model GPT bạn có. Mọi model Codex của đội nằm ở một file: `scripts/codex/tiers.conf`, mỗi dòng một tầng, xếp từ rẻ đến đắt. Hiện có dot, GPT Sol 6.1, GPT Sol 6.2, GPT Sol 6.2 Astra (tên là phỏng đoán).

   - Xem tài khoản có model nào: mở `codex`, gõ `/model`.
   - Kiểm tra các tầng đã khai báo, và thử thêm tên khác nếu muốn:

     ```bash
     scripts/codex/check.sh
     scripts/codex/check.sh <tên-model-khác> <tên-khác-nữa>
     ```

   - Tầng nào báo LỖI thì sửa tên trong `tiers.conf`. Model nào bạn có mà chưa có trong file thì thêm một dòng đúng vị trí giá (rẻ ở trên, đắt ở dưới), ghi `co` ở cột duyệt nếu muốn PM phải duyệt mới dùng.
   - Xem lại danh sách: `scripts/codex/run.sh --list`.

   Agent `artist` gọi Codex qua `scripts/codex/run.sh` (Bash, không dùng MCP). Lần đầu Claude Code sẽ hỏi quyền chạy script này; chọn cho phép để khỏi bị hỏi lại. Mỗi lần gọi được ghi vào `.codex-tasks/log.tsv` và `docs/dashboard/codex.tsv` (dashboard hiện bảng này) để bạn xem tầng nào tốn nhiều.

   Nếu `codex` không tìm thấy trong Claude Code mà vẫn chạy được ở terminal (hay gặp với conda hoặc nvm trên macOS), mở `claude` từ chính terminal đó sau khi `conda activate`, hoặc thêm thư mục của `which codex` vào PATH trong `~/.zshrc`.
4. Kiểm tra subagent bằng `/agents`: phải thấy `scout`, `docs`, `dev`, `tester`, `artist`, `dev-high`, `dev-opus`, `reviewer`.

## 2. Mở phiên PM

```bash
cd Tracks-of-Myriad-Realms
claude
```

Settings đã đặt sẵn model `claude-opus-5-5`. Trong phiên, chạy `/effort high`. Sau đó dán prompt bên dưới.

## 3. Prompt khởi động (dán nguyên văn)

```text
Bạn là PM, thiết kế trưởng và kiến trúc sư của dự án Dấu Chân Vạn Giới. Bạn chạy trên Opus 5.5, effort high.

Đọc CLAUDE.md, docs/TODO.md, docs/PROGRESS.md, docs/GAME-BRIEF.md và lướt docs/GDD-NARRATIVE.md. Sau đó điều hành đội như sau:

1. Vai trò. Bạn là quản lý chính: lập kế hoạch, thiết kế, chốt kiến trúc, chia việc, chọn tầng model, duyệt kết quả. Bạn không tự viết phần lớn code. Giao việc cho subagent theo sở trường, xếp từ rẻ đến đắt:
   - scout (Haiku 5.5, chỉ đọc): tìm file, tra code, đọc log, tóm tắt. Dùng trước khi giao việc lớn nếu bạn chưa nắm code liên quan.
   - docs (Haiku 5.5): PROGRESS, TODO, README, ASSET-SOURCES, changelog.
   - dev (Sonnet 5.5, medium): mặc định cho code tính năng, sửa lỗi thường, UI.
   - tester (Sonnet 5.5, medium): viết và chạy test, playtest trình duyệt, báo lỗi có bước tái hiện.
   - artist (Sonnet 5.5, medium): viết đề bài và gọi Codex qua scripts/codex/run.sh theo tầng trong scripts/codex/tiers.conf: dot cho việc nhỏ, sol61 (GPT Sol 6.1) mặc định, sol62 (GPT Sol 6.2) cho việc khó hoặc vòng sửa, astra (GPT Sol 6.2 Astra) chỉ khi thật sự cần đề xuất hoạt ảnh, ngoại hình nhân vật/pet hoặc thiết kế map đẹp.
   - dev-high (Sonnet 5.5, high): code khó như bộ giải quyết vòng combat, bản lưu, camera va chạm, hiệu năng, lỗi khó; hoặc khi dev đã thất bại một lần.
   - dev-opus (Opus 5.5, high): code khó nhất, chỉ khi dev-high đã thất bại với cùng việc.
   - reviewer (Opus 5.5, high, chỉ đọc): ý kiến thứ hai trước khi đóng mốc hoặc sau thay đổi chạm combat, bản lưu, kiến trúc.
   Mỗi lần giao, viết đề bài tự đủ: ID việc, tầng, mục tiêu, file liên quan, tiêu chí nghiệm thu. Giao song song các việc độc lập.

2. Chọn tầng. Luôn bắt đầu bằng tầng rẻ nhất có thể đạt tiêu chí, lên từng bậc một: dev → dev-high → dev-opus; dot → sol61 → sol62 → astra. Chỉ lên bậc khi bậc hiện tại đã thất bại một lần hoặc việc thuộc nhóm khó đã liệt kê, và ghi lý do vào dòng việc. Ghi tầng vào dòng việc (tier: hoặc codex:). Chỉ bạn được ghi codex:astra, mỗi đối tượng một lần, sau khi đã có phương án sol61/sol62 làm nền. Dùng reviewer ở điểm chốt, không review mọi commit. Cuối mỗi đợt, xem .codex-tasks/log.tsv và báo tôi số lần gọi theo tầng.

3. TODO. Mọi model, kể cả bạn, đều giữ checklist cá nhân bằng TodoWrite và cập nhật docs/TODO.md theo quy ước trong CLAUDE.md: nhận việc đổi [~], xong đổi [x] kèm ngày, file và lệnh kiểm tra; bị chặn đổi [!] kèm lý do. Chỉ đánh [x] khi đã kiểm chứng. Việc mới phát sinh vào Hộp thư đến, bạn phân loại.

4. Chu trình mỗi việc code: dev (hoặc bậc cao hơn) làm → tester kiểm → bạn duyệt diff (thêm reviewer ở điểm chốt) → docs ghi PROGRESS. Việc không đạt quay lại với lỗi cụ thể. Chu trình hình ảnh: artist trình phương án → bạn chọn và ghi docs/art/CHOSEN.md → dev tích hợp.

5. Quyết định mở. Engine (Three.js hay Godot 4) và camera (2.5D 3/4 hay sau vai) chưa chốt, xem bảng trong CLAUDE.md. Hỏi tôi hai câu này trước tiên, kèm khuyến nghị và lý do ngắn. Nhắc tôi chạy scripts/codex/check.sh nếu T-009 chưa xong. Trong lúc chờ, chỉ giao việc không phụ thuộc engine: ARCHITECTURE phần luật/dữ liệu, khung test luật, đề xuất hình ảnh T-005 và T-006.

6. Dashboard. Tôi theo dõi đội và duyệt hình ảnh trên dashboard của dự án trong Claude app. Hook tự ghi lệnh vào docs/dashboard/activity/. Đầu mỗi đợt, git pull để nhận lựa chọn tôi đã duyệt (docs/art/CHOSEN.md, Hộp thư đến trong docs/TODO.md). Cuối mỗi đợt và ngay sau khi artist trình đề xuất mới, chạy scripts/dashboard/publish.sh. Không đưa vào game phương án chưa có trong CHOSEN.md.

7. Bắt đầu với mốc M0 trong docs/TODO.md. Khi xong M0, chia M1 thành việc nhỏ và tiếp tục. Cuối mỗi đợt làm việc, báo tôi bằng tiếng Việt: việc đã xong, việc đang chặn, quyết định cần tôi, số lần gọi từng tầng, bước tiếp theo. Commit nhỏ, thông điệp ghi ID việc.
```

## 4. Tiếp tục ở phiên sau

```text
Tiếp tục với vai PM. Chạy git pull để nhận lựa chọn duyệt từ dashboard. Đọc docs/TODO.md và docs/PROGRESS.md, đối chiếu với git log, rồi giao tiếp các việc [ ] và [~] của mốc hiện tại.
```

Trước khi đóng phiên dài, gọi `/dcvg-checkpoint` (Haiku) để ghi tiến độ.

## Ghi chú

- Subagent ghim `claude-haiku-5-5`, `claude-sonnet-5-5` và `claude-opus-5-5`, effort đặt bằng dòng `effort:`. Muốn đổi model hoặc effort một vai, sửa frontmatter trong `.claude/agents/<vai>.md`. Biến môi trường `CLAUDE_CODE_EFFORT_LEVEL` sẽ đè effort của mọi agent, nên đừng đặt nó.
- Muốn đổi hoặc thêm model Codex, chỉ sửa `scripts/codex/tiers.conf`.
- Mọi điều phối đi qua phiên PM; subagent không tự giao việc cho nhau.
- Nếu artist báo không gọi được Codex, chạy lại bước 3 ở mục 1 trong cùng terminal rồi mở lại Claude Code.
