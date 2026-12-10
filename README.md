# Dấu Chân Vạn Giới (Tracks of Myriad Realms)

Game chơi đơn, thế giới mở 2.5D chạy trên trình duyệt. Bạn là **Nhà Chinh Phục** (nam hoặc nữ), chọn nghề Dò dấu hoặc Chăm thú, rồi đi qua nhiều lục địa, thu phục pet nguyên bản và giải các dấu vết bí ẩn. Combat theo lượt trên ba ô (trái, giữa, phải); thắng trận mới mở bước thuần hóa. Phong cách màu tươi sáng, anime fantasy, nội dung và asset nguyên bản.

Bản demo hiện có hai vùng: Trạm Giao Giới và Rừng Mưa Ngược. Công nghệ: Three.js, TypeScript, Vite; camera góc 3/4 cố định.

## Yêu cầu

- Node.js 20 trở lên, npm.

## Cách chạy

```bash
npm install        # cài phụ thuộc
npm run dev        # chạy Vite dev server
npm run check      # typecheck + test + build
npm run build      # build production ra dist/
```

Các lệnh khác: `npm run typecheck`, `npm test`.

## Cấu trúc thư mục

```text
src/
  core/        Luật thuần TypeScript (không three, không DOM): combat, save, world, data
  game/        Phiên chơi: giữ GameState, nhận lệnh, ghi save
  render/      Three.js: renderer, camera 3/4, cảnh vùng, asset
  ui/          HUD, menu, hội thoại bằng HTML/CSS
  platform/    Lưu trữ localStorage, input, đo thời gian
  main.ts      Nối mọi thứ
tests/         Vitest cho core, game và ranh giới import
docs/          Tài liệu thiết kế, tiến độ, việc chung, đề xuất hình ảnh
scripts/       Script Codex và dashboard
```

Quy tắc chính: `core` và `game` không import `three`, `render`, `ui`, `platform`. Test ranh giới được chạy tự động trong `npm test`.

## Đội model làm việc thế nào

Dự án do một phiên PM (Opus, effort high) điều phối. PM chia việc, chọn tầng model và duyệt kết quả. Việc code và hình ảnh giao cho subagent trong `.claude/agents/`:

| Agent | Model | Dùng cho |
|---|---|---|
| `scout` | Haiku 5.5, chỉ đọc | Tìm file, tra code, tóm tắt |
| `docs` | Haiku 5.5 | TODO, PROGRESS, README, changelog |
| `dev` | Sonnet 5.5, medium | Mặc định cho code tính năng và sửa lỗi thường |
| `tester` | Sonnet 5.5, medium | Test và playtest trình duyệt |
| `artist` | Sonnet 5.5, medium | Đề bài và gọi Codex cho hình ảnh |
| `dev-high` | Sonnet 5.5, high | Combat, bản lưu, camera va chạm, hiệu năng |
| `dev-opus` | Opus 5.5, high | Việc khó nhất, khi `dev-high` đã thất bại |
| `reviewer` | Opus 5.5, high, chỉ đọc | Duyệt trước khi đóng mốc hoặc sau thay đổi lớn |

Lên tầng có lý do: code bắt đầu từ `dev`, lên `dev-high` và `dev-opus` khi việc khó hoặc đã thất bại. Ghi rõ tầng trong dòng việc.

### Tầng Codex

Mọi model Codex khai báo ở một file: `scripts/codex/tiers.conf`, xếp từ rẻ đến đắt. Xem danh sách bằng `scripts/codex/run.sh --list`, kiểm tên model bằng `scripts/codex/check.sh`.

| Tầng | Dùng khi |
|---|---|
| `dot` | Việc hình ảnh nhỏ. Tên model chưa xác định, tạm tắt. |
| `sol61` | Mặc định cho hình ảnh: concept, mockup HUD, mô hình tạm |
| `sol62` | Shader, mô hình thủ tục, vòng sửa sau góp ý |
| `astra` | Chỉ khi thật sự cần. Cần PM ghi `codex:astra` trong dòng việc. |

### Chu trình code

Việc trong `docs/TODO.md` → `dev` (hoặc tầng cao hơn) làm → `tester` kiểm → PM duyệt diff (`reviewer` ở điểm chốt) → `docs` ghi `docs/PROGRESS.md`.

### Chu trình hình ảnh

`artist` trình 2–3 phương án trong `docs/art/proposals/<ID-việc>/` kèm `proposal.json` → PM đẩy lên dashboard (`scripts/dashboard/publish.sh`) → người dùng duyệt trên dashboard → lựa chọn ghi vào `docs/art/CHOSEN.md` → `dev` mới tích hợp. Không đưa vào game phương án chưa có trong `CHOSEN.md`.

## Tài liệu

- [docs/TODO.md](docs/TODO.md): bảng việc chung. Đọc đầu tiên.
- [docs/PROGRESS.md](docs/PROGRESS.md): mốc, nhật ký, lỗi còn lại, bước tiếp theo.
- [docs/GAME-BRIEF.md](docs/GAME-BRIEF.md): đặc tả hiện hành và mốc M1–M5.
- [docs/GDD-NARRATIVE.md](docs/GDD-NARRATIVE.md): cốt truyện, lời thoại, nhiệm vụ.
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): module, ranh giới, hợp đồng dữ liệu.
- [docs/art/PET-GUIDE.md](docs/art/PET-GUIDE.md): cách thiết kế pet.
- [docs/ASSET-SOURCES.md](docs/ASSET-SOURCES.md): nguồn và giấy phép asset.
- [docs/team/KICKOFF.md](docs/team/KICKOFF.md): cài đặt đội model và prompt khởi động.
- [docs/dashboard/README.md](docs/dashboard/README.md): dashboard theo dõi đội.

## Ghi chú repo public

- Repo này công khai. Không ghi khóa API, token, mật khẩu hay thông tin cá nhân vào mã, tài liệu hoặc lệnh.
- Hook trong `.claude/` ghi nhật ký lệnh vào `docs/dashboard/activity/`. Hook che các mẫu khóa phổ biến, nhưng vẫn đừng gõ bí mật thẳng vào lệnh.
- File `.claude/settings.local.json` và thư mục `.codex-tasks/` nằm trong `.gitignore`, không đưa lên repo.
