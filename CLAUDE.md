# Dấu Chân Vạn Giới (Tracks of Myriad Realms)

Game chơi đơn, thế giới mở, khám phá nhiều lục địa cùng pet nguyên bản. Người chơi là **Nhà Chinh Phục** (chọn nam hoặc nữ). Lời thoại, HUD và tài liệu viết bằng tiếng Việt. Dùng nhân vật, pet, môi trường, âm thanh và UI nguyên bản của dự án.

## Quyết định đã chốt

- **Engine:** Three.js + TypeScript + Vite (T-001, 2026-12-11).
- **Camera:** 2.5D góc 3/4 cố định, vật che làm mờ (T-001, 2026-12-11).
- **Màu:** tươi sáng, rực rỡ, anime fantasy, tránh xanh dương làm chủ đạo (2026-12-11, `docs/art/PET-GUIDE.md` mục 3).
- **Hướng V2 (T-090, 2026-12-12):** giới sáng thế giới mở (bám dấu, lén, thắng rồi thuần hóa) + dungeon Hang Gai tím đen (lần đầu dựng tay, vào lại xếp ngẫu nhiên). Hình ảnh **pixel 2.5D dạng 3D lọc pixel** (T-091 v2 A): Three.js, camera trực giao 3/4 isometric cố định, hậu kỳ pixel lưới khoảng 4 px. Bản đồ Vạn Giới: các tầng chồng theo độ cao (T-092 C). Lộ trình: M5 hoàn thiện demo theo pixel 2.5D → M6 Hang Rễ Gai → M7 Tiên Giới. Giới thêm (Hoa, Thú, Hỏa, Mộng) chỉ là ý hậu truyện. Chi tiết: `docs/design/T-090-thiet-ke-lai.md`.

## Quyết định đang mở (PM hỏi người dùng trước khi khóa)

| Câu hỏi | Hiện trạng | Hệ quả |
|---|---|---|
| Thế giới | Vạn Giới: Bản Giới (hub) + Tiên, Linh, Dị, Địa Giới; demo chỉ dựng Trạm Giao Giới và Rừng Mưa Ngược. | Không dựng giới thứ hai trước khi xong M5 (demo). |

Tài liệu đề xuất: https://claude.ai/artifact/3aa6Wygs7eWDiuZWzMbnbb

## Luật cần nhớ

- Bản đồ có tầng thế giới, lục địa, vùng. Làm tuyến khám phá ngắn bằng mô hình tạm trước.
- Ngoài trận có tối đa **một pet đi theo**. Trong trận có tối đa **ba pet cùng ra sân**, ở ô trái, giữa, phải. Pet có một lệnh mỗi vòng. Đổi hai pet còn HP tốn lệnh của pet khởi xướng, xử lý trước các lệnh khác. Ý định địch khóa vào ô đã báo.
- Thắng trận mới mở bước thuần hóa. Vé gacha chỉ sinh dấu vết Cú La Bàn. Cả dấu mờ và dấu rõ yêu cầu tự tìm, đánh thắng, thuần hóa.
- Luật chiến đấu và bản lưu là TypeScript độc lập với engine. Mesh, HUD và hoạt ảnh chỉ phản ánh trạng thái. Một bộ giải quyết vòng giữ thứ tự và chống xử lý lặp.
- Giữ một renderer, nạp asset theo vùng. Đo trên build production và ghi cấu hình máy trước khi đánh giá FPS.

## Đội model

Phiên chính chạy **Opus 5.5 ở effort high** và giữ vai **PM + thiết kế trưởng + kiến trúc sư**. Phiên chính không tự viết phần lớn code. Nó lập kế hoạch, chia việc, chọn tầng model, giao cho subagent trong `.claude/agents/`, duyệt kết quả và quyết định.

### Subagent Claude (xếp từ rẻ đến đắt)

| Agent | Model | Làm gì |
|---|---|---|
| `scout` | Haiku 5.5, chỉ đọc | Tìm file, tra code, đọc log và tài liệu, tóm tắt. |
| `docs` | Haiku 5.5 | PROGRESS, TODO, README, ASSET-SOURCES, changelog. |
| `dev` | Sonnet 5.5 · medium | **Code đơn giản**: UI, HUD, nối dữ liệu, sửa lỗi thường, render không chạm luật. |
| `tester` | Sonnet 5.5 · medium | Viết và chạy test, playtest trình duyệt, báo lỗi có bước tái hiện. Không sửa code tính năng. |
| `artist` | Sonnet 5.5 · medium | Viết đề bài, gọi Codex theo tầng, kiểm kết quả, trình 2–3 phương án. Không đưa asset vào game khi PM chưa chọn. |
| `dev-high` | Sonnet 5.5 · high | Dự phòng: khi PM ghi `tier:dev-high` (usage Opus sắp hết, hoặc việc vừa sức Sonnet mà `dev` đã thất bại). |
| `dev-opus` | Opus 5.5 · **xhigh** | **Code logic và việc khó** (người dùng chọn 2026-12-23): luật combat, bộ giải quyết vòng, bản lưu và di trú, dữ liệu dungeon, cân bằng, camera va chạm, hiệu năng, lỗi khó hoặc xuyên module. |
| `reviewer` | Opus 5.5 · high, chỉ đọc | Ý kiến thứ hai độc lập trước khi đóng mốc, hoặc sau thay đổi chạm luật combat, bản lưu, kiến trúc. |

Sonnet 5.6 và Opus 5.6: người dùng muốn dùng (Sonnet cho code đơn giản, Opus cho việc khó) nhưng ngày 2026-12-23 CLI báo `unrecognized_model` với `claude-sonnet-5-6` và `claude-opus-5-6`. PM thử lại đầu mỗi đợt; khi chạy được thì đổi dòng `model:` trong `.claude/agents/*.md`.

PM vẫn là phiên chính Opus 5.5 high. `dev-opus` và `reviewer` là người giúp việc, không quyết định thiết kế.

### Tầng Codex (qua `artist`, script `scripts/codex/run.sh`)

Danh sách tầng nằm ở một file duy nhất: `scripts/codex/tiers.conf`, xếp từ rẻ đến đắt. Xem bằng `scripts/codex/run.sh --list`, kiểm tên model bằng `scripts/codex/check.sh`. Thêm model GPT mới bằng cách thêm một dòng vào file đó.

| Tầng | Model | Dùng khi |
|---|---|---|
| `dot` | dot | Việc hình ảnh nhỏ: nhận xét nhanh, sửa nhỏ, biến thể bảng màu. |
| `sol61` | GPT Sol 6.1 | Việc phụ: mockup HUD, sửa nhỏ SVG, mô hình tạm. |
| `sol62` | GPT Sol 6.2 | Shader, mô hình thủ tục phức tạp, nhiều màn hình, vòng sửa sau góp ý. |
| `astra` | GPT Sol 6.2 Astra | Dự phòng khi `astra63` lỗi. Cần PM ghi `codex:astra`. |
| `astra63` | GPT 6.3 Astra · high | **Mặc định cho mọi việc hình ảnh** (người dùng chọn 2026-12-12): nhân vật, pet, thú, quái, trang phục, trang bị, giao diện pet/thú, gợi ý thiết kế hoạt ảnh, frame chuyển động, hoạt họa chiêu của pet. Cần codex-cli ≥ 0.177.3. |
| `astra63max` | GPT 6.3 Astra · max | **Map, thế giới, hiệu ứng chiêu thức** (người dùng chọn 2026-12-23), việc hình ảnh khó. |
| `astra63ultra` | GPT 6.3 Astra · ultra | Map, thế giới, hiệu ứng chiêu quá phức tạp. Cần PM ghi `codex:astra63ultra`. |

### Luật chọn tầng (PM áp dụng)

1. **Rẻ trước.** Tra cứu → `scout`. Code đơn giản → `dev`; code logic và việc khó → `dev-opus` (xhigh). Test → `tester`. Hình ảnh → `artist` với `astra63` (người dùng chọn 2026-12-12; `sol61` cho việc phụ như mockup HUD). Tài liệu → `docs`.
2. **Lên từng bậc, có lý do.** Code: việc UI/nối dữ liệu mà `dev` thất bại một lần thì lên `dev-opus`; `dev-high` chỉ dùng khi PM ghi rõ. Hình ảnh: mặc định `astra63` (high); map, thế giới, hiệu ứng chiêu dùng `astra63max`; chia việc nhỏ trước, chỉ việc quá phức tạp mới `astra63ultra`. Vòng sửa sau góp ý dùng cùng tầng. Shader/mô hình thủ tục chạy trong code thì dùng `sol62`.
3. **Tầng có dấu duyệt là ngoại lệ.** Tầng ghi `co` trong `tiers.conf` (hiện là `astra` 6.2 dự phòng và `astra63ultra`) cần PM ghi `codex:<tầng>` vào dòng việc.
4. **`reviewer` chỉ ở điểm chốt:** trước khi đóng mốc, hoặc sau thay đổi chạm luật combat, bản lưu, kiến trúc. Không review mọi commit.
5. Ghi tầng vào dòng việc (`· tier:` cho Claude, `· codex:` cho Codex) và lý do khi lên bậc, để kiểm lại chi phí.

Giao việc cho subagent bằng một đoạn mô tả tự đủ: mục tiêu, file liên quan, tiêu chí nghiệm thu, ID việc trong `docs/TODO.md`. Các việc độc lập có thể giao song song. Subagent báo lại cho PM, không tự giao việc cho nhau.

## Quy ước TODO (bắt buộc với mọi model)

`docs/TODO.md` là bảng việc chung. Mỗi việc là một dòng:

```
- [ ] T-012 · @dev · tier:dev · M1 · Camera 3/4 làm mờ vật che · nghiệm thu: nhân vật luôn thấy được ở Lối Rễ
- [ ] T-015 · @artist · codex:sol61 · M0 · Concept Nấm Ô 3 phương án · nghiệm thu: docs/art/proposals/T-015-nam-o/README.md
```

- Trạng thái: `[ ]` chưa làm, `[~]` đang làm, `[x]` xong, `[!]` bị chặn (ghi lý do sau `· chặn:`).
- Chủ việc: `@pm`, `@scout`, `@docs`, `@dev`, `@dev-high`, `@dev-opus`, `@tester`, `@reviewer`, `@artist`, `@user` (việc người dùng phải quyết).
- Tầng: `tier:` cho subagent Claude, `codex:<tầng trong tiers.conf>` cho việc hình ảnh. Chỉ PM ghi tầng cần duyệt như `codex:astra`.
- **Khi nhận việc**: đổi sang `[~]`. **Khi xong**: đổi sang `[x]`, thêm `· xong: <ngày> · <file/commit/lệnh kiểm tra>`. Chỉ đánh `[x]` khi tiêu chí nghiệm thu đã đạt và đã kiểm chứng.
- Phát hiện việc mới thì thêm dòng mới vào mục **Hộp thư đến**, chủ `@pm`. Chỉ PM chia lại ID và chủ việc.
- Mỗi model còn giữ một danh sách việc cá nhân trong phiên của nó (công cụ TodoWrite / checklist) và ghi kết quả về `docs/TODO.md` trước khi trả lời.
- PM giữ `docs/PROGRESS.md` (mốc, nhật ký, lỗi còn lại) đồng bộ với TODO cuối mỗi đợt; có thể giao `@docs` ghi.

## Dashboard và duyệt thiết kế

Người dùng theo dõi đội và duyệt hình ảnh trên dashboard của dự án trong Claude app, đọc từ GitHub. Chi tiết: `docs/dashboard/README.md`.

- Hook trong `.claude/settings.json` tự ghi mọi lệnh, việc giao subagent và file sửa vào `docs/dashboard/activity/`. Không tắt hook. Không gõ khóa hay token thẳng vào lệnh (repo public).
- `artist` trình mỗi đề xuất kèm `proposal.json` (định dạng trong `docs/art/README.md`) và theo `docs/art/PET-GUIDE.md` với việc pet.
- PM chạy `scripts/dashboard/publish.sh` cuối mỗi đợt và ngay sau khi có đề xuất mới. Đầu mỗi đợt, PM `git pull` để nhận lựa chọn duyệt ghi về `docs/art/CHOSEN.md` và `docs/TODO.md`.
- **Một nguồn sự thật, ba nơi khớp nhau** (máy, GitHub, dashboard/Claude web). Trước **mỗi** báo cáo cho người dùng, PM chạy `scripts/dashboard/sync-status.sh` và chỉ báo "đang chờ bạn" những gì script liệt kê. Câu trả lời trên dashboard chưa ghi về `CHOSEN.md` thì ghi ngay. Sau mỗi thay đổi TODO/PROGRESS hay đề xuất mới thì đẩy lên (publish) trong cùng đợt, không để máy lệch GitHub. Có nhiều phiên PM (máy, Desktop, Remote Control) thì việc phiên khác đang giữ ghi rõ trong dòng TODO, phiên này không giao trùng.

### Hỏi người dùng và chờ trả lời (bắt buộc)

Hỏi ở **cả ba nơi** (người dùng yêu cầu 2026-12-12): (1) ngay trong chat với PM, bằng thẻ chọn (AskUserQuestion) **kèm ảnh** (nhúng/link PNG của từng phương án trong tin nhắn); (2) dashboard (`publish.sh`, thẻ duyệt tự hiện từ `proposal.json` hoặc `ask.sh`); (3) chat Claude của dự án (đọc cùng dữ liệu dashboard). Câu trả lời đến trước ở nơi nào cũng dùng được; ghi ngay vào `CHOSEN.md` và TODO rồi `publish.sh` để ba nơi khớp. Trên dashboard, câu trả lời lưu trước ở DB của artifact dashboard (collection `answers`), mỗi giờ mới về nhánh `origin/claude/approvals`.

1. **Đề xuất hình ảnh:** sau khi artist trình `proposal.json` và PM chạy `publish.sh`, chờ bằng `scripts/approvals/wait.sh <tên-thư-mục-đề-xuất>`.
2. **Câu hỏi khác cần người dùng duyệt** (thiết kế, phạm vi, việc không đảo ngược được): `scripts/approvals/ask.sh <khóa> "<câu hỏi>" "A|<nhãn>|<giải thích>" "B|..." "C|..." --de-xuat <A>`, rồi `scripts/approvals/wait.sh <khóa>`. Thường đưa 3 phương án; dashboard tự thêm "Phương án khác".
3. Chạy `wait.sh` **ở chế độ nền** và **không làm tiếp phần phụ thuộc câu trả lời** cho tới khi có kết quả. Việc độc lập vẫn làm được.
4. Câu trả lời `"option": "khac"`: đọc `note`. Nếu trống hoặc chưa rõ, hỏi lại bằng `ask.sh` với khóa mới (`<khóa>-2`) rồi chờ tiếp.
5. Ghi lựa chọn vào `docs/art/CHOSEN.md` (đề xuất hình ảnh, khóa theo tên thư mục) và dòng việc trong `docs/TODO.md`, rồi `publish.sh`.

### Mức dùng gói Claude (5 giờ và tuần)

`.claude/statusline.py` ghi mức dùng vào `.claude/usage-limits.json`. Hook `usage_guard.py` chặn lệnh mới khi cửa sổ 5 giờ hoặc tuần đạt **95%**, và in lệnh `ask.sh` hỏi người dùng: "Chạy hết usage" hay "Tạm dừng đợi reset". Làm đúng như hook in ra: ghi việc dở vào TODO, hỏi, `wait.sh`. Chọn tạm dừng thì chạy nền `scripts/approvals/sleep-until.sh <giờ reset>` rồi làm tiếp. Không ai tự bấm reset mức dùng trong cài đặt tài khoản.

## Đọc theo việc đang làm

| Tài liệu | Dùng khi |
|---|---|
| [docs/TODO.md](docs/TODO.md) | Bảng việc chung của đội. Đọc đầu tiên. |
| [docs/GAME-BRIEF.md](docs/GAME-BRIEF.md) | Đặc tả hiện hành, luật đổi chỗ, data, gacha, hiệu năng, mốc M1–M5. Dùng để giải quyết khác biệt thiết kế. |
| [docs/GDD-NARRATIVE.md](docs/GDD-NARRATIVE.md) | Cốt truyện, tên, lời thoại, nhiệm vụ, mô tả màn hình. |
| [docs/PROGRESS.md](docs/PROGRESS.md) | Mốc, nhật ký, kết quả kiểm tra, lỗi và bước tiếp theo. |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Module, ranh giới engine/luật, hợp đồng dữ liệu (PM viết). |
| [docs/art/](docs/art/) | Đề xuất hình ảnh của artist và lựa chọn của PM. [PET-GUIDE](docs/art/PET-GUIDE.md): cách thiết kế pet. |
| [docs/ASSET-SOURCES.md](docs/ASSET-SOURCES.md) | Nguồn và giấy phép asset đã nhập. |
| [docs/team/KICKOFF.md](docs/team/KICKOFF.md) | Cài đặt đội model và prompt khởi động. |

## Cách làm việc

1. Đọc TODO, PROGRESS và phần đặc tả liên quan. Xem các lệnh của repo trước khi chạy. Giữ các thay đổi đang có của người dùng.
2. Làm trọn một luồng có thể kiểm chứng. Với lỗi, tái hiện, sửa nguồn gây lỗi, rồi chạy lại phép kiểm tra.
3. Chạy typecheck, test và build theo lệnh thực của repo. Dùng trình duyệt cho thay đổi ảnh hưởng tới input, HUD, save, chuyển vùng hoặc luồng chính. Ghi ca đã chạy, kết quả và phần chưa kiểm chứng.
4. Cập nhật TODO và PROGRESS. Commit nhỏ, thông điệp ghi ID việc (ví dụ `T-012: camera làm mờ vật che`).

## Compact Instructions

Khi rút gọn ngữ cảnh, giữ mốc đang làm, các ID việc `[~]`, quyết định thiết kế, file đang sửa, lệnh và kết quả kiểm tra gần nhất, lỗi còn lại và bước tiếp theo. Khi mở lại phiên, đối chiếu TODO và PROGRESS với trạng thái repo rồi làm tiếp.
