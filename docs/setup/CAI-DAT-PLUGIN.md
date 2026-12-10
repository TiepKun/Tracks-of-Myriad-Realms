# Dùng Claude Code cho Dấu Chân Vạn Giới

## 1. Chép vào project

Giải nén vào một thư mục riêng. Chép **CLAUDE.md**, **.claude/** và **docs/** vào thư mục gốc của repo game. Trên macOS, nhấn **Command + Shift + .** nếu Finder đang ẩn thư mục `.claude`.

Nếu project đã có `CLAUDE.md`, ghép các phần cần dùng với chỉ dẫn hiện có. Nếu đã có `.claude/settings.json`, chỉ ghép hai mục plugin vào object `enabledPlugins` hiện có, giữ các khóa khác. Nếu đã có PROGRESS, giữ nhật ký của dự án và chỉ chép các mốc còn thiếu.

## 2. Cài plugin qua terminal ở repo

File settings bật hai plugin theo project. Tải chúng trên máy của bạn bằng Claude Code. Nếu chưa có marketplace chính thức trong `/plugin`, thêm nó trước:

```bash
claude plugin marketplace add anthropics/claude-plugins-official
```

```bash
claude plugin install typescript-lsp@claude-plugins-official --scope project
claude plugin install playwright@claude-plugins-official --scope project
```

Plugin TypeScript cần `typescript-language-server` trong PATH của phiên chạy Claude. Nếu máy chưa có, tài liệu plugin hướng dẫn:

```bash
npm install -g typescript-language-server typescript
```

Playwright tải MCP qua `npx`. Nó dùng trình duyệt trên máy bạn hoặc trình duyệt được môi trường cung cấp. Mở Claude Code trong VS Code sau khi cài, hoặc mở phiên mới nếu plugin chưa xuất hiện. Xem **Installed** trong `/plugin` và trạng thái kết nối Playwright trong `/mcp`.

| Plugin | Công việc |
|---|---|
| typescript-lsp | Tra định nghĩa, tìm nơi sử dụng và xem chẩn đoán TypeScript. |
| playwright | Kiểm tra thao tác và UI trên bản game đang chạy, chụp ảnh khi cần. |

**Tùy chọn.** Nếu cần làm việc với issue/PR, cài riêng `claude plugin install github@claude-plugins-official --scope local`. Cấu hình của plugin dùng biến môi trường `GITHUB_PERSONAL_ACCESS_TOKEN`. Đặt biến trên máy và cấp quyền phù hợp với repo cần thao tác. Nếu cần tra tài liệu theo phiên bản, có thể cài `context7@claude-plugins-official` ở cùng phạm vi local.

- [Cài plugin và phạm vi project](https://code.claude.com/docs/en/plugins/install)
- [Marketplace chính thức](https://github.com/anthropics/claude-plugins-official)
- [Tài liệu plugin TypeScript](https://github.com/anthropics/claude-plugins-official/blob/main/plugins/typescript-lsp/README.md)
- [Playwright MCP](https://github.com/microsoft/playwright-mcp)
- [Cấu hình GitHub của marketplace](https://github.com/anthropics/claude-plugins-official/blob/main/external_plugins/github/.mcp.json)

## 3. Dùng các lệnh skill

| Lệnh mẫu | Công việc | Model đề xuất trong skill |
|---|---|---|
| `/dcvg-plan M1 khám phá` | Lập kế hoạch theo repo và tiêu chí nghiệm thu. | Opus · high |
| `/dcvg-build M1` | Code, chạy kiểm tra, sửa lỗi và cập nhật tiến độ. | Sonnet · theo effort của phiên |
| `/dcvg-combat test đổi chỗ khi Cú đánh ô giữa` | Kiểm chứng luật ba pet, thuần hóa và save. | Sonnet · high |
| `/dcvg-playtest từ trạm tới thuần hóa Nấm Ô` | Kiểm tra luồng thực tế bằng trình duyệt. | Sonnet |
| `/dcvg-perf Rừng Mưa Ngược và combat 3 pet` | Đo trước/sau và tối ưu Three.js. | Sonnet · high |
| `/dcvg-assets chuẩn bị GLB Nấm Ô` | Chuẩn bị hoặc kiểm tra asset, animation, nguồn. | Sonnet |
| `/dcvg-checkpoint` | Ghi tiến độ và lỗi còn lại trước khi chuyển phiên. | Haiku |

Khi gọi trực tiếp bằng dấu `/`, Claude Code có thể chọn model từ frontmatter nếu model có sẵn trong tài khoản và chế độ hiện tại. Dùng alias `opus`, `sonnet`, `haiku`. Để chỉnh effort của lệnh build, dùng `/effort medium` hoặc `/effort high` trước khi gọi. Với Claude Code không áp dụng model từ skill, chọn model trong `/model` rồi gọi lệnh.

Bắt đầu bằng `/dcvg-build M1` nếu muốn Claude làm ngay. Khi cần giữ mạch công việc, chạy `/dcvg-checkpoint`, rồi có thể dùng `/compact giữ mốc, ca kiểm tra và bước tiếp theo`. Khi mở lại, dùng `/dcvg-build tiếp tục`. Tiến độ nằm trong `docs/PROGRESS.md`.

- [Skills theo project và các trường YAML](https://code.claude.com/docs/en/skills)
- [Alias model và mức effort](https://code.claude.com/docs/en/model-config)
