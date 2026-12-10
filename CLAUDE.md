# Dấu Chân Vạn Giới (Tracks of Myriad Realms)

Game chơi đơn, thế giới mở, khám phá nhiều lục địa cùng pet nguyên bản. Người chơi là **Nhà Chinh Phục** (chọn nam hoặc nữ). Lời thoại, HUD và tài liệu viết bằng tiếng Việt. Dùng nhân vật, pet, môi trường, âm thanh và UI nguyên bản của dự án.

## Quyết định đang mở (PM hỏi người dùng trước khi khóa)

| Câu hỏi | Hiện trạng | Hệ quả |
|---|---|---|
| Engine | Bản kit dùng Three.js + TypeScript + Vite. Đề xuất mới giữ Three.js cho MVP, Godot 4 là phương án khác. | Trước khi chốt, chỉ viết code không phụ thuộc engine: luật combat, dữ liệu pet, bản lưu (TypeScript thuần). |
| Camera | Kit: góc thứ ba sau vai. Đề xuất mới: 2.5D, camera cố định 3/4. | Khi chốt, PM sửa GAME-BRIEF và mốc M1. |
| Thế giới | Đề xuất mới: 6 lục địa, bản đồ vẽ tay, Cờ Dấu Chân. Demo vẫn chỉ dựng Trạm Giao Giới và Rừng Mưa Ngược. | Không dựng lục địa thứ hai trước khi xong M5. |

Tài liệu đề xuất: https://claude.ai/artifact/3aa6Wygs7eWDiuZWzMbnbb

## Luật cần nhớ

- Bản đồ có tầng thế giới, lục địa, vùng. Làm tuyến khám phá ngắn bằng mô hình tạm trước.
- Ngoài trận có tối đa **một pet đi theo**. Trong trận có tối đa **ba pet cùng ra sân**, ở ô trái, giữa, phải. Pet có một lệnh mỗi vòng. Đổi hai pet còn HP tốn lệnh của pet khởi xướng, xử lý trước các lệnh khác. Ý định địch khóa vào ô đã báo.
- Thắng trận mới mở bước thuần hóa. Vé gacha chỉ sinh dấu vết Cú La Bàn. Cả dấu mờ và dấu rõ yêu cầu tự tìm, đánh thắng, thuần hóa.
- Luật chiến đấu và bản lưu là TypeScript độc lập với engine. Mesh, HUD và hoạt ảnh chỉ phản ánh trạng thái. Một bộ giải quyết vòng giữ thứ tự và chống xử lý lặp.
- Giữ một renderer, nạp asset theo vùng. Đo trên build production và ghi cấu hình máy trước khi đánh giá FPS.

## Đội model

Phiên chính chạy **Opus ở effort high** và giữ vai **PM + thiết kế trưởng + kiến trúc sư**. Phiên chính không tự viết phần lớn code. Nó lập kế hoạch, chia việc, giao cho subagent trong `.claude/agents/`, duyệt kết quả và quyết định.

| Vai | Ai | Làm gì | Không làm |
|---|---|---|---|
| PM, thiết kế, kiến trúc | Phiên chính · `opus` · effort high | Chia mốc thành việc, viết kiến trúc và hợp đồng module, duyệt diff, chốt thiết kế, cập nhật GAME-BRIEF, hỏi người dùng các quyết định mở. | Code dài, viết test, viết tài liệu người dùng. |
| Lập trình chính | `dev` · `sonnet` | Code tính năng, sửa lỗi, refactor theo kế hoạch PM. | Đổi luật thiết kế khi PM chưa duyệt. |
| Kiểm thử | `tester` · `sonnet` | Viết và chạy unit test, test luật combat/save, playtest trình duyệt, báo lỗi có bước tái hiện. | Sửa code tính năng (chỉ báo lại cho PM). |
| Hình ảnh | `artist` · `sonnet` điều phối **Codex** bằng lệnh `codex exec` | Gửi Codex dựng concept, mockup HTML/SVG, shader, mô hình tạm low-poly, bảng màu; đề xuất 2–3 phương án có ảnh. | Đưa asset vào game khi PM chưa chọn phương án. |
| Tài liệu | `docs` · `haiku` | Cập nhật PROGRESS, TODO, ASSET-SOURCES, README, changelog, tóm tắt phiên. | Tự đặt ra luật thiết kế mới. |

Giao việc cho subagent bằng một đoạn mô tả tự đủ: mục tiêu, file liên quan, tiêu chí nghiệm thu, ID việc trong `docs/TODO.md`. Các việc độc lập có thể giao song song. Subagent không gọi subagent khác: chúng báo lại cho PM.

## Quy ước TODO (bắt buộc với mọi model)

`docs/TODO.md` là bảng việc chung. Mỗi việc là một dòng:

```
- [ ] T-012 · @dev · M1 · Camera 3/4 có va chạm vách · nghiệm thu: không xuyên tường ở Lối Rễ
```

- Trạng thái: `[ ]` chưa làm, `[~]` đang làm, `[x]` xong, `[!]` bị chặn (ghi lý do sau `· chặn:`).
- Chủ việc: `@pm`, `@dev`, `@tester`, `@artist`, `@docs`, `@user` (việc người dùng phải quyết).
- **Khi nhận việc**: đổi sang `[~]`. **Khi xong**: đổi sang `[x]`, thêm `· xong: <ngày> · <file/commit/lệnh kiểm tra>`. Chỉ đánh `[x]` khi tiêu chí nghiệm thu đã đạt và đã kiểm chứng.
- Phát hiện việc mới thì thêm dòng mới vào mục **Hộp thư đến**, chủ `@pm`. Chỉ PM chia lại ID và chủ việc.
- Mỗi model còn giữ một danh sách việc cá nhân trong phiên của nó (công cụ TodoWrite / checklist) và ghi kết quả về `docs/TODO.md` trước khi trả lời.
- PM giữ `docs/PROGRESS.md` (mốc, nhật ký, lỗi còn lại) đồng bộ với TODO cuối mỗi đợt; có thể giao `@docs` ghi.

## Đọc theo việc đang làm

| Tài liệu | Dùng khi |
|---|---|
| [docs/TODO.md](docs/TODO.md) | Bảng việc chung của đội. Đọc đầu tiên. |
| [docs/GAME-BRIEF.md](docs/GAME-BRIEF.md) | Đặc tả hiện hành, luật đổi chỗ, data, gacha, hiệu năng, mốc M1–M5. Dùng để giải quyết khác biệt thiết kế. |
| [docs/GDD-NARRATIVE.md](docs/GDD-NARRATIVE.md) | Cốt truyện, tên, lời thoại, nhiệm vụ, mô tả màn hình. |
| [docs/PROGRESS.md](docs/PROGRESS.md) | Mốc, nhật ký, kết quả kiểm tra, lỗi và bước tiếp theo. |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Module, ranh giới engine/luật, hợp đồng dữ liệu (PM viết). |
| [docs/art/](docs/art/) | Đề xuất hình ảnh của artist và lựa chọn của PM. |
| [docs/ASSET-SOURCES.md](docs/ASSET-SOURCES.md) | Nguồn và giấy phép asset đã nhập. |
| [docs/team/KICKOFF.md](docs/team/KICKOFF.md) | Cài đặt đội model và prompt khởi động. |

## Cách làm việc

1. Đọc TODO, PROGRESS và phần đặc tả liên quan. Xem các lệnh của repo trước khi chạy. Giữ các thay đổi đang có của người dùng.
2. Làm trọn một luồng có thể kiểm chứng. Với lỗi, tái hiện, sửa nguồn gây lỗi, rồi chạy lại phép kiểm tra.
3. Chạy typecheck, test và build theo lệnh thực của repo. Dùng trình duyệt cho thay đổi ảnh hưởng tới input, HUD, save, chuyển vùng hoặc luồng chính. Ghi ca đã chạy, kết quả và phần chưa kiểm chứng.
4. Cập nhật TODO và PROGRESS. Commit nhỏ, thông điệp ghi ID việc (ví dụ `T-012: camera va chạm vách`).

## Compact Instructions

Khi rút gọn ngữ cảnh, giữ mốc đang làm, các ID việc `[~]`, quyết định thiết kế, file đang sửa, lệnh và kết quả kiểm tra gần nhất, lỗi còn lại và bước tiếp theo. Khi mở lại phiên, đối chiếu TODO và PROGRESS với trạng thái repo rồi làm tiếp.
