# Tiến độ Dấu Chân Vạn Giới

**Mốc hiện tại** · M6 · Hang Rễ Gai, đang làm (cập nhật 2026-12-23). M0–M5 đóng (M5 đóng 2026-12-13). Đặc tả: docs/design/M6-hang-re-gai.md. Hướng mới do người dùng chốt 2026-12-23: trận 1v1 nhìn từ sau lưng pet ta, mang 3 pet, đổi pet mất lượt; cả game đổi sang nét mịn (docs/art/CHOSEN.md, T-091-huong-render-v3), làm trận trước, rồi bản đồ, nhân vật, hang. Kiểu nét cụ thể chưa chốt.
**Bước tiếp theo** · (1) `scripts/team/status.sh` trước mỗi báo cáo; (2) chờ thiết kế và luật trận 1v1 (T-157, T-159, nhánh claude/project-thread-4tftww); T-153 xong (năm phòng hang pixel 2D trong game chính), phần ghép tạm chờ T-162 khi Codex có credit; (3) T-141 reviewer duyệt đóng M6, sau khi có hai thứ trên; (4) người dùng duyệt lời thoại cứu Nhạn (Hộp thư đến); (5) PM quyết nhánh worktree-wf_2deafd7d-d26-1 (T-155, chưa gộp) gộp hay bỏ, sau khi có thiết kế 1v1. CLAUDE.md đang ghi pixel 2.5D, khớp hướng mới (2026-12-24), không cần sửa.
## Checklist

- [x] M0 · Chốt engine và camera, viết ARCHITECTURE, scaffold repo, đề xuất hình ảnh đầu tiên.
- [x] M1 · Đi từ trạm sang Lối Rễ, camera 3/4 làm mờ vật che, mỗi dấu Nấm Ô chỉ cấp một Hạt Mưa.
- [x] M2 · Giải quyết vòng theo ba ô, kiểm thử đổi chỗ, thắng và thuần hóa Nấm Ô.
- [x] M3 · Gọi một pet theo chân, cho ăn/nâng Lv. 2, dùng Che Mưa và thử đủ ba pet ra sân.
- [x] M4 · Hai dạng dấu vết dẫn tới cùng cuộc gặp Cú La Bàn. Dấu vết giữ qua tải lại và thua trận.
- [x] M5 · Pixel 2.5D, nhân vật nam/nữ, 4 pet, sân trận 3D, VFX, khung chuyển động, trang phục, bản đồ M, lối tắt Gờ Đá của Ốc. Đóng 2026-12-13.
- [ ] M6 · Hang Rễ Gai (dungeon tím đen, lần đầu dựng tay, vào lại xếp ngẫu nhiên). Đang làm: logic, cốt truyện và VFX xong; render và trận 1v1 chờ thiết kế mới (2026-12-23).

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
| Sự cố | Đã xử lý 2026-12-11 | Nhật ký public từng chứa email người dùng | Người dùng chọn viết lại lịch sử: git-filter-repo trên main và nhánh PR #3, force-with-lease; kiểm lại 0 lần xuất hiện trên GitHub. Hook che email/đường dẫn (T-025, T-026) |
| T-021 | Xong 2026-12-11 | Playwright e2e trên bản production: playwright.config.ts, tests/e2e/ (hero-select, route, save-errors, focus, perf), script `e2e`, `e2e:perf` | `npm run e2e`: 8/8 qua (a: 4 tổ hợp; b: tuyến Trạm→Lối Rễ→2 dấu→trận tạm→tải lại→về Trạm; c: lỗi ghi + Thử lại; d: bản lưu hỏng + .bak; e: blur). Không tìm thấy lỗi game. `npm run check` qua, 236 test |
| T-022 | Đạt 2026-12-11 | Reviewer duyệt M1: không lỗi chặn; kiểm tay đổi vùng 6 lần khi đang mờ, tài nguyên ổn định | `npm run check` qua 236 test; e2e lần đầu 6/8 (chập chờn) → T-034 |
| T-033, T-035 | Xong | Kẹt màn trống sau ghi lỗi + Bỏ (ChooseHero một lần ghi, planRecovery); EnterRegion/InspectClue/ChooseHero tự kiểm; đầu dò `?e2e=1`; test OcclusionFader, gate, boundary `/src/` | `npm run check` qua; test mới đỏ trên code cũ |
| T-034 | Xong | e2e đi theo vị trí từ đầu dò thay vì giữ phím theo ms; ca HUD 1280×720 + 1920×1080; qua cổng 5 lần đọc renderer.info | `npm run e2e` 13/13 qua 3 lần liên tiếp (1,6–1,8 phút); `--repeat-each=3` route/focus/gate-loop 9/9 |
| M1 | **Đóng 2026-12-11** | Tuyến Trạm → Lối Rễ, camera 3/4 làm mờ vật che, 2 Hạt Mưa một lần, trận tạm, bản lưu + phục hồi | Bản chạy được + playtest (T-021, T-034) + reviewer (T-022) |
| T-037, T-038, T-039 | Xong (M2) | Dữ liệu thuần hóa; `src/core/combat` resolveRound; lệnh StartEncounter/SubmitRound/ChooseTamingAction/LeaveTaming | 6 ca bắt buộc mục 6 qua, cân bằng Cú còn đúng 18 HP; `npm run check` 407 test |
| T-040…T-043 | Xong (M2) | Diệp cho mượn Bọ Đèn, cổng cần cờ; UI trận ba ô + thuần hóa; playtest M2 | `npm run check` 424 test; `npm run e2e` 22/22 qua 2 lần; tuyến chính không cấy save: thắng Nấm Ô sau 6 vòng, thuần hóa sai→đúng, đánh lại bị từ chối; thua về Trạm hồi HP; FPS trận 3 pet: M4 Metal 59,9 FPS p95 16,8 ms, SwiftShader 43,1 FPS (mốc sàn) |
| T-044, T-056 | Đạt / Xong 2026-12-11 | Reviewer duyệt M2: không lỗi chặn. Sửa: StartEncounter cần vật neo ở vùng hiện tại (chặn thuần hóa Cú không qua dấu vết), encounter thử cân bằng ra khỏi dữ liệu thật, Esc thuần hóa hỏi xác nhận | `npm run check` 437 test (HEAD sạch); `npm run e2e` 23/23 |
| M2 | **Đóng 2026-12-11** | Combat ba ô, thuần hóa Nấm Ô, Diệp cho mượn Bọ Đèn | Bản chạy được + playtest (T-043) + reviewer (T-044) |
| T-057…T-061 | Xong (M3) | Luật chăm pet/đội/D03 (care.ts); luồng mưa + UseFieldAbility; pet đi theo (FollowTrail, FollowerView); menu Đội (P) + bàn chăm; playtest M3 | `npm run check` 488 test (HEAD sạch); `npm run e2e` 38/38 qua 2 lần; tuyến liền mạch không cấy save tới qua vách mưa; FPS đi bộ có pet M4 Metal 60 FPS p95 16,7 ms, SwiftShader 30 FPS. Sự cố: commit T-060 stage hunk sai làm main.ts hỏng ở HEAD máy (chưa push), sửa ở T-059 |
| T-062, T-077, T-052 | Đạt / Xong 2026-12-11 | Reviewer M3 không lỗi chặn; sửa lời Diệp, Thu về giữ follower, mượn bù, kiểm cờ vùng, walkTo theo tiến độ; màn trận theo T-045 A | `npm run check` 499 test (HEAD sạch); `npm run e2e` 39/39 qua (11,1 phút, máy rảnh) |
| M3 | **Đóng 2026-12-11** | Nuôi pet, đội hình, D03, Che Mưa, pet đi theo, menu Đội + bàn chăm | Bản chạy được + playtest (T-061) + reviewer (T-062) |
| T-082 | Xong 2026-12-12 (tester) | Playtest e2e M4 trên production: tests/e2e/m4-flow.e2e.ts (6 ca): nhánh dấu mờ và rõ (ép rng bằng cách cố định Date.now trước khi tải: seed 1 → 62 mờ, seed 2 → 73 rõ), bấm Dò vết liên tục, thua trước Cú rồi tải lại, ba pet đấu Cú 72 HP + tải lại giữa chờ thuần hóa + Dời mảnh quặng + Chỉ Cổng + bản đồ + kết demo + tải lại, FPS trận Cú | `npx playwright test m4-flow`: 6/6 qua (1,2 phút). `npm run e2e` toàn bộ: 55/55 qua (13,1 phút; load trung bình 8–11 khi chạy, không có ca hết hạn). Không tìm thấy lỗi game. FPS trận Cú 3 pet 1280×720 10 s: Apple M4 Metal (DCVG_GPU=1) 60,0 FPS, median 16,7 ms, p95 16,7 ms, max 16,8 ms; SwiftShader mặc định 43,8 FPS, median 16,7 ms, p95 33,4 ms, max 100 ms (máy: Apple M4 ×10, 16 GB, darwin 25.2.0) |
| T-083, T-096…T-099, M4 đóng | Xong 2026-12-12 | Reviewer: ĐẠT, không lỗi chặn. Sửa trước khi đóng: validate dấu vết theo HUNTS (id lạ, manh mối đổi tên, clueIds rỗng không còn kẹt); kết demo trả pet mượn (sự kiện loans-returned, Diệp không cho mượn lại); lý do hết vé, ghim Điểm gặp ở Bãi Đá; ARCHITECTURE | worktree HEAD 68095b7 sạch: 615 test, build qua (PM kiểm); e2e m4-flow + t080 + t081 11/11. Để sau: T-100 e2e ép nhánh bằng cấy bản lưu; discardPending khi ghi lỗi cho quay lại (rủi ro thấp) |
| Đợt 2026-12-12 (T-090…T-095, T-055, T-053, T-100) | Xong / tạm dừng | Thiết kế lại V2 được duyệt: pixel 2.5D dạng 3D lọc pixel (T-091 v2 A), bản đồ các tầng (T-092 C), lộ trình M5 demo → M6 Hang Rễ Gai → M7 Tiên Giới, thu phục A, Hang Gai C, giới thêm để hậu truyện. GAME-BRIEF/GDD/CLAUDE.md cập nhật. Dọn toast Diệp, encounter-preview, seed e2e. T-101 mở rồi tạm dừng | worktree HEAD sạch 612 test; npm run e2e 57/57 (13,9 phút). Codex: sol61 6, sol62 4 |
| M5 đóng | 2026-12-13 | T-101…T-132: render pixel 2.5D, T-075 C nam/nữ, T-076 C Ốc, T-104 B chuyển động, T-105 C trang phục + Tủ đồ, T-107/T-120 VFX, T-108 B bản đồ, T-114 sân trận, T-128 Gờ Đá; reviewer T-127 → T-130/T-131 (lỗi chồng vòng ở sân trận) /T-132 (tua sân) | Worktree sạch 30eafb9+: npm run check 765 test qua; npm run e2e 91 qua 1 bỏ qua (22,2 phút); Metal 60 FPS đi bộ + trận (M4, 1280×720) |
| 2026-12-23 · T-152 | Xong | Hoạt ảnh đi/chạy/đứng (người B, pet A), Shift chạy; commit 8b7fef4 (đóng), 15dd5b9 (GIF) | Theo báo cáo PM, chưa chạy lại trong đợt này |
| 2026-12-23 · T-154 | Xong | Ốc ở hốc rễ Lối Rễ, trả pet mượn, giáp, bù bản lưu; commit 8b7fef4 (đóng) | Theo báo cáo PM, chưa chạy lại trong đợt này |
| 2026-12-23 · T-149 | Xong | VFX hang bộ C 12–16 khung, Codex astra63max; docs/art/proposals/T-149-vfx-hang-gif/; commit ca1acdf, 8b7fef4 | Theo báo cáo PM |
| 2026-12-23 · T-138 | Xong | Trận nhiều địch, Ô Gai, giáp boss, VFX dải; commit 53e530c (đóng) | Trên main: check 1031 test, e2e 121 qua (theo báo cáo PM) |
| 2026-12-23 · T-155 | [!] Dừng | HUD trận theo nhịp sân; reviewer vòng 2 đạt có điều kiện; commit df797f6 (giao), 98a355e (dừng). Nhánh worktree-wf_2deafd7d-d26-1 đã đẩy GitHub, chưa gộp main | Dừng vì đổi hướng trận sang 1v1 |
| 2026-12-23 · T-140 | Xong | Cứu Nhạn: cốt truyện, cờ, bản lưu bù; ảnh docs/art/ingame/T-140; commit 98b3db3 (đóng), 7e4d9fa (ảnh) | Check 1057 test, e2e liên quan 18/18 (theo báo cáo PM) |
| 2026-12-23 · T-153 | [!] Dừng hẳn | Bản render pixel phòng hang; commit 6771a18 | Thay bằng hướng nét mịn |
| 2026-12-23 · Đổi hướng | Người dùng chốt | docs/art/CHOSEN.md dòng T-091-huong-render-v3; commit 6771a18, 98a355e | (1) Trận đổi sang 1v1 nhìn từ sau lưng pet ta, mang 3 pet, đổi pet mất lượt; thiết kế và luật ở nhánh claude/project-thread-4tftww (T-156, T-157). (2) Cả game đổi sang nét mịn, làm trận trước, rồi bản đồ, nhân vật, hang; thay hướng pixel T-091. Kiểu nét cụ thể chưa chốt (người dùng chọn "Vẽ lại") |
| 2026-12-24 · T-159 | Chờ người dùng chơi thử | Trận 1v1 kiểu Nắng vàng thay trận ba ô: luật, sân, HUD, trang thử; nhánh claude/project-thread-4tftww | Xem dòng T-159 trong TODO. Chưa đo FPS trên máy có GPU; luật phụ vẫn là đề xuất; nút Túi chưa có vì chưa có luật |
| 2026-12-24 · Quay lại pixel | Người dùng chốt | docs/art/CHOSEN.md dòng T-091-huong-render-v4 | Nguyên văn 02:53: "Quay lại 2.5D đi 3D và mượt tôi không thích, trôing xấu. Build lại 2.5D và pixel đi". Bỏ nét mịn (v3). T-153 mở lại: làm một phòng mẫu chất pixel thật trước, duyệt rồi mới làm tiếp |
| 2026-12-24 · T-161, T-153 bước 1 | Xong / chờ duyệt | T-161: người dùng chọn C (480×270) cho cả game lúc 09:10. T-153 bước 1: phòng mẫu Cửa Rễ pixel 2D (Canvas 2D, phóng số nguyên, Y-sort làm mờ vật che), trang phong-mau.html, hình từ nét Codex T-161 (phần ghép tạm ghi trong docs/art/ingame/T-153/README.md, chờ T-162 khi Codex có credit) | check 99 file/1128 test; e2e 48/48 (9 bộ) |
| 2026-12-24 · T-153 bước 2 | Xong | Bốn phòng còn lại (Lõi Gai, Hành Lang Gai, Thềm Rễ, Lòng Rễ) pixel 2D; nối cả năm phòng vào game chính (src/pixel-hang.ts; trận vẫn 3D; ?hang3d=1 bật cảnh 3D cũ); ảnh docs/art/ingame/T-153/game-*.png và game-vao-hang.gif; gộp main 8bcde40. Người dùng duyệt phòng mẫu 10:35: "1 xong đợi gpt thì chỉnh 2" | check 101 file/1222 test; e2e toàn bộ 161 qua/5 bỏ qua/0 đỏ; review đạt, 3 lỗi vừa (2 sửa, 1 ghép tạm chờ T-162); FPS đo tạm 60 (M4 headless GPU 1080p) |
| 2026-12-24 · T-164 | Xong, chờ gộp | Cảnh năm phòng Hang Rễ Gai vẽ lại theo C · Hầm ngục đuốc lửa (scripts/pixel/ham_nguc.py thay phần cảnh của phong_ve.py); đuốc cháy (`flames`), HUD pixel khi ở trong hang. Vật cản, luật, bản lưu không đổi. Người, pet, Lõi Gai, ổ boss, Nhạn, Đài Lửa vẫn là hình tạm chờ T-162 | `npm run check` 1227 test qua; e2e t153 35/35 qua. Chưa đo FPS trên GPU thật |
| 2026-12-24 · T-160 | Xong | Sửa nhỏ còn lại của T-140: toast xếp chồng (gia hạn khi trùng chữ, gỡ cái hết hạn sớm nhất), ô đất NPC chỉ có khi NPC hiện; ảnh docs/art/ingame/T-160; commit a43c9df | check 93 file/1068 test; e2e liên quan 21/21 |
| 2026-12-24 · T-163 | Chờ người dùng chơi thử | Trận 1v1 vẽ lại bằng pixel 2.5D (hướng C, 480×270): đủ pet, quái hang, hai cảnh, chiêu, HUD; bỏ ảnh nét mịn và phông Exo 2; nhánh claude/project-thread-4tftww | typecheck sạch, sau khi lấy main có T-153 và T-164: vitest 1271/1271, e2e 165 qua và 5 bỏ qua (thêm ca trận 1v1 mở từ phòng hang 2D). Chưa đo FPS trên máy có GPU; luật phụ vẫn là đề xuất |

## Đo hiệu năng M1

Ngày 2026-12-11, việc T-021. Bản production (`vite build` + `vite preview`), chất lượng mặc định `balanced` (bản production chưa có nút đổi), mỗi đoạn làm nóng 10 s rồi đo 60 s bằng `requestAnimationFrame` trong trang. Lệnh: `npm run e2e:perf` (SwiftShader) và `DCVG_GPU=1 npm run e2e:perf` (cờ `--use-angle=metal --enable-gpu --ignore-gpu-blocklist`).

**Máy đo**: Apple M4 (10 nhân CPU, GPU tích hợp Apple M4), RAM 16 GB, macOS 26.2, Node 26.13. Chromium headless shell 159.0.8154.6 (Playwright 1.65.2), chế độ **headless**. Bộ vẽ WebGL được xác nhận qua `UNMASKED_RENDERER_WEBGL`: có cờ GPU là `ANGLE Metal Renderer: Apple M4`; không cờ là `SwiftShader` (CPU). Màn hình thật không tham gia: headless không có vsync của màn hình, nhưng rAF vẫn khóa ở 60 Hz.

| Cấu hình | Viewport (DPR) | Đoạn | Median | p95 | p99 | Khung >33 ms | FPS TB | Đạt mục tiêu (≤16,7 / ≤22 ms)? |
|---|---|---|---|---|---|---|---|---|
| GPU Metal, headless | 1280×720 (1) | đứng yên Trạm | 16,7 ms | 16,7 ms | 16,8 ms | 0 | 60,0 | đạt |
| GPU Metal, headless | 1280×720 (1) | đi vòng Lối Rễ | 16,7 ms | 16,7 ms | 16,8 ms | 0 | 60,0 | đạt |
| GPU Metal, headless | 1920×1080 (1) | đứng yên Trạm | 16,7 ms | 16,8 ms | 16,8 ms | 0 | 60,0 | đạt |
| GPU Metal, headless | 1920×1080 (1) | đi vòng Lối Rễ | 16,7 ms | 16,7 ms | 16,8 ms | 0 | 60,0 | đạt |
| GPU Metal, headless | 1280×720 (2, bị kẹp 1,5) | đứng yên Trạm | 16,7 ms | 16,7 ms | 16,8 ms | 0 | 60,0 | đạt |
| GPU Metal, headless | 1280×720 (2, bị kẹp 1,5) | đi vòng Lối Rễ | 16,7 ms | 16,7 ms | 16,8 ms | 0 | 60,0 | đạt |
| SwiftShader (CPU), headless | 1280×720 (1) | đứng yên Trạm | 16,8 ms | 33,4 ms | 99,9 ms | 353 | 37,4 | không (p95) |
| SwiftShader (CPU), headless | 1280×720 (1) | đi vòng Lối Rễ | 33,2 ms | 33,4 ms | 99,9 ms | 261 | 36,4 | không |

**Tải tới lúc điều khiển được** (mở trang đến khi vào Trạm): 3 yêu cầu (index.html, 1 JS, 1 CSS), 144,4 kB truyền (đã nén; JS 573,97 kB thô, 146,85 kB gzip). Không có tài nguyên nào nạp thêm khi sang Lối Rễ (mọi mô hình là khối dựng bằng mã).

**Cách đọc**
- Với GPU, mọi đoạn bị khóa ở nhịp 60 Hz nên 16,7 ms là trần của màn hình, không phải khoảng dư của GPU. Kết luận chắc chắn: không rớt khung ở cảnh khối tạm hiện tại, kể cả 1920×1080. Chưa biết khoảng dư thật; muốn biết phải đo với vsync tắt (`--disable-frame-rate-limit`) hoặc tăng tải cảnh.
- SwiftShader dựng bằng CPU nên chậm là bình thường; số này chỉ dùng làm mốc sàn, không phải kết luận về GPU thật. Cảnh có bóng đổ ở `balanced` nên đoạn đi vòng nặng hơn đứng yên.
- Chưa đo: `renderer.info.render.calls/triangles` (bản production không có `__dcvg`, không thêm hook), RAM/bộ nhớ trình duyệt, máy yếu hơn M4, chế độ `low`, chạy headed có màn hình thật, 1920×1080 bằng SwiftShader.
- Mục tiêu "Balanced median ≤ 16,7 ms, p95 ≤ 22 ms": đạt trên GPU Metal (với giới hạn trần vsync nói trên), không đạt trên SwiftShader.

## M5 · T-101

Ngày 2026-12-12, render pixel 2.5D dạng 3D lọc pixel (camera trực giao 3/4 + hậu kỳ lưới pixel + khóa pixel + viền). Mô tả kỹ thuật ở ARCHITECTURE mục 9. Đo trên bản production (`vite build` + `vite preview`), chất lượng `balanced`, 1280×720 DPR 1, 10 s sau 2 s làm nóng, đo khoảng cách giữa các rAF trong trang. Hai cảnh: (1) đi bộ ở Lối Rễ có pet đi theo (Nấm Ô, đổi hướng WASD mỗi 0,7 s), (2) màn trận Nấm Ô với ba pet ra sân (cảnh 3D vẫn vẽ phía sau DOM của trận).

**Máy đo**: Apple M4 (10 nhân CPU), RAM 16 GB, macOS 26.2 (darwin 25.2.0), Chromium headless shell của Playwright 1.65.2. Load trung bình lúc đo 8–12 (máy có việc khác chạy cùng, số SwiftShader chịu ảnh hưởng nhiều nhất). Bộ vẽ xác nhận qua `UNMASKED_RENDERER_WEBGL`.

| Cảnh | Bộ vẽ | Trước T-101 (HEAD 86f7b59) FPS / median / p95 / max | Sau T-101 FPS / median / p95 / p99 / max |
|---|---|---|---|
| Đi bộ + pet đi theo | Metal (`DCVG_GPU=1`, ANGLE Metal Apple M4) | 60,0 / 16,7 / 16,8 / 16,8 ms | **60,0 / 16,7 / 16,7 / 16,8 / 16,8 ms** (đạt: 60 FPS, p95 ≤ 17 ms) |
| Trận 3 pet | Metal | 60,0 / 16,7 / 16,7 / 16,8 ms | **60,0 / 16,7 / 16,7 / 16,8 / 16,8 ms** (đạt) |
| Đi bộ + pet đi theo | SwiftShader (CPU, mốc sàn) | 32,8 / 33,3 / 50,1 / 100,1 ms | 52,2 / 16,7 / 33,3 / 66,7 / 183,2 ms |
| Trận 3 pet | SwiftShader | 25,5 / 33,3 / 66,7 / 216,6 ms | 58,0 / 16,7 / 16,8 / 33,4 / 99,9 ms |
| Trận 3 pet có sân 3D (T-114) + VFX (T-112), trận Cú 3 pet 1280×720 | Metal (`DCVG_GPU=1`, ANGLE Metal Apple M4), `m4-flow` ca 6, 2026-12-13 | - | 60,0 / 16,7 / 16,8 / - / 16,8 ms (601 khung; đạt: 60 FPS, p95 ≤ 17 ms) |
| Trận 3 pet có sân 3D + VFX + nhân vật nam/nữ mới T-118 (m2-flow ca 4), 1280×720 | Metal (`DCVG_GPU=1`, ANGLE Metal Apple M4), 2026-12-13, load 5,8 | - | 60,0 / 16,7 / 16,7 / - / 16,8 ms (601 khung; đạt) |
| Đi bộ Lối Rễ có pet đi theo + nhân vật mới T-118 (t110-env, `DCVG_T110_PERF=1`), 1280×720 | Metal (`DCVG_GPU=1`) | - | 60,0 / 16,7 / 16,7 / 16,8 / 16,8 ms (1201 khung; 71 lượt vẽ/khung; đạt) |
| Trận 3 pet có Ốc + khung chuyển động T-104 B + VFX Ốc + icon HUD T-124 (m2-flow ca 4), 1280×720 | Metal (`DCVG_GPU=1`, ANGLE Metal Apple M4), 2026-12-13 | - | 60,0 / 16,7 / 16,7 / - / 16,8 ms (601 khung; đạt) |
| Đi bộ Lối Rễ có pet đi theo sau T-124 (t110-env, `DCVG_T110_PERF=1`), 1280×720 | Metal (`DCVG_GPU=1`) | - | 60,0 / 16,7 / 16,7 / 16,8 / 16,8 ms (1201 khung; 71 lượt vẽ/khung; đạt) |
| Đi bộ Lối Rễ có pet đi theo, nhân vật mặc Nón Tán Rừng / Trùm Rễ Đêm (nam và nữ, T-125; ca đo tạm, đã xóa), 1280×720, 15 s | Metal (`DCVG_GPU=1`, ANGLE Metal Apple M4), 2026-12-13, load 5,7 | - | 60,0 / 16,7 / 16,7 / - / 16,8 ms ở cả 4 tổ hợp; 72,3 lượt vẽ/khung (bộ khởi đầu 71; đạt, trần 90) |
| Đi bộ Bãi Đá có bậc đá và Ốc đi theo, lên xuống gờ (T-128; ca đo tạm, đã xóa), 1280×720, 12 s | Metal (`DCVG_GPU=1`, ANGLE Metal Apple M4), 2026-12-13 | - | 60,0 / 16,7 / 16,7 / - / 16,8 ms (722 khung; đạt) |
| Trận 3 pet có Ốc, gục sau cú đánh cuối + nháy trắng (T-129; ca đo tạm, đã xóa), 1280×720, 8 s | Metal (`DCVG_GPU=1`) | - | 60,0 / 16,7 / 16,7 / - / 16,8 ms (482 khung; đạt) |

Với Metal, 16,7 ms là trần vsync 60 Hz nên chưa biết khoảng dư thật. SwiftShader nhanh hơn rõ (cảnh chỉ vẽ ở 322×182 texel, phần còn lại là một lượt phóng/viền ở độ phân giải màn) dù máy đang tải. Chưa đo: 1920×1080 bằng số liệu, chế độ `low`, DPR 1,5 trên màn thật, máy yếu hơn M4, Firefox/Safari.

**Kiểm tra**: ảnh Trạm, Lối Rễ, màn trận ở 1280×720 và 1920×1080 trong `.playwright-mcp/T-101-*.png` (không commit). Không rung: e2e `t101-pixel` chụp hai khung liên tiếp sau khi đi và sau khi zoom, hai khung giống từng byte; unit test chứng minh phần lệch camera luôn nằm trong ±0,5 texel và vị trí vật trong render target chỉ đổi theo bước nguyên texel. `npm run check` trên worktree sạch của HEAD dc9f410: typecheck 3 tsconfig qua, 618 test qua (57 file), build qua. `npm run e2e`: 59/59 qua (12,0 phút; 57 ca cũ không sửa ca nào, thêm 2 ca `t101-pixel`). Chưa kiểm chứng: máy tải 8–12 khi đo, chưa có đo 1920×1080 và `low` bằng số, chưa thử Firefox/Safari; chưa có hình isometric thoi (xoay 45°) vì cần đổi ánh xạ WASD ở core.

## Lỗi còn lại và việc chưa kiểm chứng

Cập nhật theo kết quả thực tế khi bắt đầu triển khai. Ghi cách tái hiện, điều kiện môi trường và bước xử lý tiếp theo nếu có.

2026-12-23 (lấy từ mục Hộp thư đến của docs/TODO.md, chưa ID):

- T-155 còn lại (việc dừng, dùng khi dựng HUD 1v1): chữ nổi nằm trong thẻ địch nên mờ theo `.is-down` khi đòn kết liễu (BattleScreen.ts:131/299, battle.css:103); vòng cuối lộ kết quả trước hình, thanh lệnh ẩn và nhắc "vòng cuối" ngay lúc chốt (BattleScreen.ts:493/618); nhỏ: Tập trung trên thẻ lệch nút Kỹ năng lúc sân diễn, người dùng chuột không tua được, chữ nổi ô phải có thể đè nhãn Vòng, ARCHITECTURE chưa ghi hợp đồng onRound(events,onBeat) và BattleStage.play(events,onShow).
- T-140 còn lại: F5 khi màn kết quả boss còn mở thì mất lời cứu (cờ đã ghi, toast chưa hiện); ground.ts padCells vẫn tô ô đất ở (12; 18,5) khi Nhạn chưa xuất hiện; toast sửa lỗi và toast lời cứu đè nhau khi nạp bản lưu ca T-154.
- Phần render M6 §5 còn thiếu (làm theo pixel 2.5D): hang đã thanh tẩy nhạt màu khi vào lại; Cờ Dấu Chân và nút node-hang-re-gai trên bản đồ M; Nhạn bị rễ trói sau boss ở Lòng Rễ trước trận; mô hình Nhạn thật (đang là khối tạm).
- Chờ người dùng: duyệt lời thoại cứu Nhạn và hai ý cốt truyện mới (docs/GDD-NARRATIVE.md chương I½).
- Chưa kiểm chứng: docs/TODO.md trên main chưa có dòng T-156, T-157; thiết kế 1v1 chỉ thấy ở nhánh claude/project-thread-4tftww (GitHub, a054ea9). Số test và e2e nêu trong nhật ký 2026-12-23 là theo báo cáo PM, đợt viết tài liệu này không chạy lại.

T-021 (e2e M1, bản production): không có lỗi game. Chưa kiểm chứng: ca e (blur) dùng sự kiện `blur` phát từ mã vì headless không có focus cửa sổ thật; e2e chỉ chạy 1280×720 (HUD ở 1920×1080 chưa kiểm bằng e2e, chỉ có đo hiệu năng); chưa thử Firefox/Safari; đường đi giữa các vách dựa vào thời gian giữ phím nên nếu máy chậm dưới ~10 FPS (dt bị kẹp 0,1 s) ca b có thể lệch. → Đã sửa ở T-034 (đi theo đầu dò; HUD 1920×1080 có e2e).

Sau M1 còn: e2e chỉ chạy SwiftShader, chưa Firefox/Safari; chế độ chất lượng `low` chưa đo; rễ cây cao 1,5 m nên chỉ làm mờ khi đứng sát (đổi khi thay mô hình); `nearest = null` khi đổi vùng chưa có test tự động (một dòng ở main.ts); hiệu năng vòng khung → T-036.


T-082 (e2e M4, bản production): không có lỗi game, không có lỗi chặn. Trận Cú 72 HP với Nấm Ô Lv. 2 + hai Bọ Đèn mượn thắng sau 5 vòng chốt (chiến thuật đơn giản Kỹ năng/Đánh thường). Chưa kiểm chứng: (1) rng dò vết ép bằng Date.now cố định + SeededRng(Date.now()), nên ca phụ thuộc việc dò vết là lần gọi rng đầu của phiên; nếu sau này có lệnh gọi rng sớm hơn thì đổi seed (1 → mờ, 2 → rõ) hoặc dùng cấy bản lưu; (2) tỉ lệ 70/30 thật chưa lấy mẫu qua trình duyệt (chỉ có test đơn vị); (3) chưa đi tuyến liền mạch từ Trạm qua Lối Rễ tới Bãi Đá sau khi dò vết thật (ca cấy bản lưu tại Bãi Đá; tuyến đi bộ đã có ở t079); (4) màn kết demo chụp 1280×720 và 1920×1080 nhưng chưa kiểm tràn khung tự động; (5) FPS đo một lần mỗi cấu hình, headless, chưa đo trận Cú ở 1920×1080; SwiftShader p95 33,4 ms vượt mục tiêu 22 ms như các mốc trước (mốc sàn, không phải kết luận GPU).

Sau M5 còn (không chặn): Dựng Bậc chỉ chặn nhặt thưởng ở tầng game (core không biết vị trí); khung Bị đánh/Gục trên trang phục mới mới có test đơn vị; Trùm Rễ Đêm chưa xem trên nền hang tím; chưa đo 1920×1080, chế độ low, SwiftShader sau T-118; FPS Metal bị trần vsync 60 Hz; nguyên nhân lần t132 5480 ms (nghi tải máy) chưa xác minh.
