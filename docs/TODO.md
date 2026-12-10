# Bảng việc chung · Dấu Chân Vạn Giới

Quy ước: xem mục **Quy ước TODO** trong `CLAUDE.md`.
Trạng thái `[ ]` chưa làm · `[~]` đang làm · `[x]` xong · `[!]` bị chặn.
Chủ việc `@pm` (Opus 5.5 high, phiên chính) · `@scout` `@docs` (Haiku 5.5) · `@dev` `@tester` `@artist` (Sonnet 5.5 medium) · `@dev-high` (Sonnet 5.5 high) · `@dev-opus` `@reviewer` (Opus 5.5 high) · `@user` (người dùng quyết).
Tầng Codex: xem `scripts/codex/run.sh --list`; mặc định `codex:sol61`, chỉ PM ghi `codex:astra`. Luật chọn tầng: mục **Đội model** trong `CLAUDE.md`.

**Mốc hiện tại** · M1 · Đi từ trạm sang Lối Rễ (M0 đóng 2026-12-11; T-023/T-024 duyệt hình mang sang M1)

## Hộp thư đến (việc mới, PM phân loại)

- [x] T-025 · @pm · M0 · Hook .claude/hooks/log_activity.py ghi đường dẫn tuyệt đối có tên người dùng máy vào log public: đổi về đường dẫn tương đối với repo, thay $HOME bằng ~ · nghiệm thu: log mới không chứa /Users/ · mở lại 2026-12-11: reviewer thấy đường dẫn file Write/Edit chưa che và vài mẫu token lọt; sửa ở T-026 · xong: 2026-12-11 · T-026 (670fec2), 21 test hook
- [x] T-028 · @pm · M0 · Vá ARCHITECTURE theo duyệt M0 (PetUid tất định, flag tamed, LeaveTaming, luồng thắng/thua, kiểm phase, tách công thức sát thương, hạn hiệu ứng, phản đòn, save đồng bộ + .bak, version tương lai, Node 22) · nghiệm thu: reviewer mục 2–10, 15 có câu trả lời trong tài liệu · xong: 2026-12-11 · docs/ARCHITECTURE.md
- [x] T-026 · @dev · tier:dev · M0 · Hook log_activity: che path của Write/Edit, đảo thứ tự (che bí mật trước, path sau), thêm mẫu x-api-key, -u user:pass, sk_live_, AIza, xoxb-, npm_, JSON "api_key", test tự động cho hook · nghiệm thu: test hook qua, không chuỗi nào ở danh sách lọt · xong: 2026-12-11 · npm run check qua, 21 test hook
- [x] T-027 · @dev · tier:dev · M0 · Boundary test cấm core→game, Math.random/Date/performance/setTimeout, test âm cho hàm quét; rng.int kiểm n nguyên dương, FixedRng kiểm 0≤v<1; CI Node 22 + permissions read; engines >=22.12 · nghiệm thu: npm run check qua, test âm thất bại đúng · xong: 2026-12-11 · npm run check qua, 35 test
- [ ] T-024 · @user · M0 · Chọn phương án T-006 (4 pet) trên dashboard · ghi chú PM: Bọ Đèn cả hai phương án giống rùa hơn bọ, nên chọn "Làm lại" kèm góp ý nếu bạn thấy vậy
- [x] T-023 · @user · M0 · Chọn phương án T-005 (Nhà Chinh Phục + bảng màu) trên dashboard · ghi chú PM: vòng 1 để chọn hình khối và màu; nét còn thô, vòng 2 sẽ làm đẹp · xong: 2026-12-11 · chọn "Làm lại" (docs/art/CHOSEN.md)
- [ ] T-033 · @pm · M0 · Làm lại T-005 Nhà Chinh Phục: người dùng không chọn A/B/C ở vòng 1, muốn đổi cả ngoại hình, trang phục, phụ kiện và màu sắc (góp ý 2026-12-11); giao artist vòng 2: artist tự đề xuất 3 hướng phong cách khác hẳn vòng 1 (người dùng chọn trên thẻ 2026-12-11), không giữ khối hình vòng 1 · nghiệm thu: proposal T-005 vòng 2 có góp ý của người dùng

## Đang làm và sắp làm

### M0 · Khởi động

- [x] T-001 · @user · M0 · Chốt engine (Three.js hay Godot 4) và camera (2.5D 3/4 hay sau vai) · nghiệm thu: PM ghi quyết định vào GAME-BRIEF · xong: 2026-12-11 · Three.js + TS, camera 2.5D 3/4; GAME-BRIEF mục "Quyết định đã chốt"
- [~] T-009 · @user · M0 · Chạy scripts/codex/check.sh, sửa tên model sai và thêm model GPT còn thiếu vào scripts/codex/tiers.conf · nghiệm thu: mọi tầng báo "chạy được" · 2026-12-11 PM đã sửa sol61=gpt-6.1-sol, sol62=gpt-6.2-sol, astra=gpt-6.2-astra (kiểm bằng codex exec). Còn: tên model tầng dot (mở `codex`, gõ /model)
- [ ] T-010 · @user · M0 · Kéo bản mới, mở lại `claude` để nạp hook, chạy một lệnh bất kỳ rồi `scripts/dashboard/publish.sh` · nghiệm thu: dashboard trong Claude app hiện lệnh đầu tiên và đúng tên model
- [x] T-002 · @pm · M0 · Viết docs/ARCHITECTURE.md: module, ranh giới luật/engine, hợp đồng dữ liệu pet và bản lưu · nghiệm thu: dev có thể scaffold mà không hỏi thêm · xong: 2026-12-11 · docs/ARCHITECTURE.md (11 mục, gồm 3 chỗ lệch GDD/BRIEF đã giải quyết)
- [x] T-003 · @pm · M0 · Chia M1 thành việc ≤ nửa ngày, có chủ và tiêu chí nghiệm thu · nghiệm thu: mục M1 bên dưới đầy đủ · xong: 2026-12-11 · T-011…T-022
- [x] T-004 · @dev · tier:dev · M0 · Scaffold repo (TypeScript, lệnh typecheck/test/build, CI tối thiểu) theo ARCHITECTURE · nghiệm thu: ba lệnh chạy qua trên repo rỗng · xong: 2026-12-11 · npm run check qua
- [x] T-005 · @artist · codex:sol61 · M0 · Đề xuất bảng màu và 3 phương án silhouette Nhà Chinh Phục nam/nữ ở góc camera của game (giao Codex) · nghiệm thu: docs/art/proposals/T-005-*/README.md có ảnh và khuyến nghị · xong: 2026-12-11 · docs/art/proposals/T-005-nha-chinh-phuc/
- [x] T-006 · @artist · codex:sol61 · M0 · Đề xuất concept 4 pet demo: Nấm Ô, Ốc Bậc Thang, Cú La Bàn, Bọ Đèn (giao Codex) · nghiệm thu: mỗi pet 2 phương án silhouette + bảng màu · xong: 2026-12-11 · docs/art/proposals/T-006-*
- [x] T-007 · @docs · tier:docs · M0 · Viết README.md giới thiệu dự án, cách chạy, cách đội model làm việc · nghiệm thu: README khớp lệnh thật sau T-004 · xong: 2026-12-11 · README.md, npm run check qua (PM kiểm lại sau rebase)
- [x] T-008 · @tester · tier:tester · M0 · Dựng khung test luật (fixture pet, runner) và một test mẫu chạy được · nghiệm thu: lệnh test qua, có fixture Nấm Ô và Bọ Đèn · xong: 2026-12-11 · npm run check qua, 16 test (3 file); đổi tay HP Nấm Ô Lv.2 36→37 thì 2 test fail, đã trả lại

### M1 · Đi từ trạm sang Lối Rễ

Mỗi việc ≤ nửa ngày. Hợp đồng ở docs/ARCHITECTURE.md. Thứ tự gợi ý: T-011 → (T-012, T-014, T-018 song song) → T-013, T-015, T-016 → T-017, T-019, T-020 → T-021 → T-022.

- [x] T-011 · @dev · tier:dev · M1 · core/world: kiểu RegionDef + dữ liệu khối tạm Trạm Giao Giới và Lối Rễ (cổng nối, 2 dấu Nấm Ô, điểm gặp, bàn chăm, NPC Diệp) · nghiệm thu: test kiểm mọi link trỏ tới vùng/spawn có thật, ID không trùng · xong: 2026-12-11 · npm run check qua, 24 test
- [x] T-012 · @dev · tier:dev · M1 · render: Renderer + vòng lặp + RegionScene dựng khối từ RegionDef + AssetCache đếm tham chiếu + 2 mức chất lượng (DPR) · nghiệm thu: `npm run dev` hiện Trạm bằng khối, build qua · xong: 2026-12-11 · npm run check qua; memory ổn định sau 5 lần đổi vùng · src/render/{Renderer,AssetCache,RegionScene}.ts, src/main.ts (phím tạm 1/2, T-016 thay bằng cổng)
- [x] T-013 · @dev · tier:dev · M1 · Nhân vật tạm + điều khiển WASD (stepHero) + render/CameraRig 3/4 (FOV 32°, nhìn xuống 50°, bám mượt, zoom 14–22 m) + làm mờ vật che · nghiệm thu: e2e chụp ảnh khi nhân vật đứng sau rễ cây ở Lối Rễ, vật che mờ, nhân vật thấy được; không xuyên vách khi đi · xong: 2026-12-11 · npm run check qua; ảnh .playwright-mcp/T-013-occlusion.png; input ở src/render/Input.ts (src/platform đang do T-018); vị trí hero là biến cục bộ ở main, nối session sau T-018 · kiểm: đạt (T-021 e2e production)
- [x] T-014 · @dev · tier:dev · M1 · core/world: di chuyển theo hướng màn hình + va chạm tròn với hộp/tròn, trượt dọc vách · nghiệm thu: test không xuyên vách ở góc, đi chéo vào tường thì trượt · xong: 2026-12-11 · src/core/world/move.ts, tests/world/move.test.ts · npm run check qua, 76 test
- [x] T-015 · @dev · tier:dev · M1 · core/state: GameState, applyCommand, lệnh InspectClue cấp Hạt Mưa theo RewardId một lần · nghiệm thu: test hai dấu cho đúng 2 Hạt Mưa, nhấn E 10 lần vẫn 2 · xong: 2026-12-11 · npm run check qua, 64 test
- [x] T-016 · @dev · tier:dev · M1 · Qua cổng Trạm ↔ Lối Rễ: lệnh core `UseGate {gateId}` (kiểm cổng thuộc vùng hiện tại, link, requiresFlags; EnterRegion chỉ dùng khi nạp/khởi tạo), nạp/giải phóng vùng, đặt nhân vật ở spawn đích · nghiệm thu: e2e qua lại 5 lần, `renderer.info.memory` geometries/textures không tăng · xong: 2026-12-11 · npm run check qua; e2e 2 Hạt Mưa qua tải lại · kiểm: đạt (T-021 e2e production)
- [x] T-017 · @dev · tier:dev · M1 · ui: HUD tiếng Việt (tên vùng, gợi ý "E · Xem dấu", đếm Hạt Mưa) đọc từ game/session (sau T-018) · nghiệm thu: 1280×720 và 1920×1080 không tràn chữ · xong: 2026-12-11 · npm run check qua; e2e 2 Hạt Mưa qua tải lại · kiểm: đạt (T-021 e2e production)
- [x] T-018 · @dev-high · tier:dev-high · M1 · core/save: SaveV1, serialize, migrate, validate + LocalStorageSaveStore; game/ ghi sau lệnh persist, lỗi ghi hiện Thử lại · nghiệm thu: test migrate dữ liệu hỏng/thiếu; tải lại giữ vùng, Hạt Mưa, dấu đã xem · lý do dev-high: bản lưu · xong: 2026-12-11 · src/core/save/*, src/game/session.ts, src/platform/LocalStorageSaveStore.ts, tests/{save,game,platform} · npm run check qua, 118 test (38 mới)
- [x] T-029 · @dev · tier:dev · M1 · Nối game/session + loadGame + LocalStorageSaveStore vào main.ts; vị trí hero đi qua session (lệnh MoveHero persist:false hoặc giữ ở render và chỉ lưu khi qua cổng/checkpoint — xem đề bài); UI lỗi bản lưu (Thử lại / Bỏ) và lỗi nạp (bắt đầu mới có xác nhận); gộp T-020 màn chọn Nhà Chinh Phục · nghiệm thu: e2e chọn hero → vào Trạm → tải lại không hỏi lại; localStorage giả lỗi ghi hiện Thử lại · xong: 2026-12-11 · npm run check qua; e2e chọn hero/tải lại/lỗi ghi · src/main.ts, src/game/{boot,spawns}.ts, src/ui/*, tests/game/boot.test.ts · kiểm: đạt (T-021 e2e production)
- [x] T-030 · @dev · tier:dev · M1 · core/data/species: bảng loài thật (Nấm Ô, Ốc Bậc Thang, Cú La Bàn, Bọ Đèn), skills, intents theo GDD mục 06 + ARCHITECTURE mục 4–6; test dùng kiểu thật, bỏ tests/fixtures/types.ts · nghiệm thu: npm run check qua, fixture khớp GDD · xong: 2026-12-11 · src/core/data/*, tests/data/data.test.ts · npm run check qua, 124 test
- [x] T-032 · @dev-high · tier:dev-high · M1 · Sửa lỗi duyệt T-031: tra ID dính prototype (chặn), xoay vòng .bak/.bak.2, note trường lạ, đối chiếu pet/tamed/pendingTaming, listener ném lỗi, test thứ tự, boundary Date()/crypto · nghiệm thu: npm run check qua, test mới bắt được lỗi cũ · lý do dev-high: bản lưu · xong: 2026-12-11 · npm run check qua, 236 test · src/core/util/record.ts, src/core/save/{load,validate,types}.ts, src/core/state/apply.ts, src/game/session.ts, tests/save/{proto-keys,backup,cross-check}.test.ts, tests/state/proto-keys.test.ts, tests/game/session-hardening.test.ts
- [x] T-031 · @reviewer · tier:reviewer · M1 · Duyệt bản lưu T-018 (src/core/save, src/game/session, src/platform) · nghiệm thu: không còn lỗi mức chặn · xong: 2026-12-11 · lỗi đã sửa ở T-032
- [x] T-019 · @dev · tier:dev · M1 · Điểm gặp Nấm Ô: E mở màn trận tạm (chưa có luật) và nút Rời về chỗ cũ · nghiệm thu: e2e vào và ra trận, không mất trạng thái · xong: 2026-12-11 · npm run check qua; e2e vào/ra trận tạm · kiểm: đạt (T-021 e2e production)
- [x] T-020 · @dev · (gộp vào T-029) · tier:dev · M1 · Màn chọn Nhà Chinh Phục: thân hình nam/nữ + nghề Dò dấu/Chăm thú (khối tạm), ghi `hero: {body, calling}` qua lệnh ChooseHero · nghiệm thu: chọn đủ 4 tổ hợp đều vào được Trạm; tải lại không hỏi lại · xong: 2026-12-11 · npm run check qua; e2e chọn hero/tải lại/lỗi ghi · src/main.ts, src/game/{boot,spawns}.ts, src/ui/*, tests/game/boot.test.ts · kiểm: đạt (T-021 e2e production)
- [x] T-021 · @tester · tier:tester · M1 · Playtest e2e cả tuyến M1 + đo nhanh FPS bản production (ghi cấu hình máy) · nghiệm thu: báo cáo trong PROGRESS với bước tái hiện cho mỗi lỗi · xong: 2026-12-11 · `npm run e2e`: 8/8 qua (a×4, b, c, d, e); `npm run e2e:perf` + `DCVG_GPU=1`: số đo ở PROGRESS "Đo hiệu năng M1"; npm run check qua, 236 test · playwright.config.ts, tests/e2e/
- [~] T-022 · @reviewer · tier:reviewer · M1 · Duyệt M1 trước khi đóng mốc (ranh giới core, save, dispose) · nghiệm thu: không còn lỗi mức chặn

## Đã xong


- (trống)
