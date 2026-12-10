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
| Sự cố | Đã xử lý 2026-12-11 | Nhật ký public từng chứa email người dùng | Người dùng chọn viết lại lịch sử: git-filter-repo trên main và nhánh PR #3, force-with-lease; kiểm lại 0 lần xuất hiện trên GitHub. Hook che email/đường dẫn (T-025, T-026) |
| T-021 | Xong 2026-12-11 | Playwright e2e trên bản production: playwright.config.ts, tests/e2e/ (hero-select, route, save-errors, focus, perf), script `e2e`, `e2e:perf` | `npm run e2e`: 8/8 qua (a: 4 tổ hợp; b: tuyến Trạm→Lối Rễ→2 dấu→trận tạm→tải lại→về Trạm; c: lỗi ghi + Thử lại; d: bản lưu hỏng + .bak; e: blur). Không tìm thấy lỗi game. `npm run check` qua, 236 test |
| M1 | Chờ bắt đầu | - | Chưa chạy trên repo game |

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

## Lỗi còn lại và việc chưa kiểm chứng

Cập nhật theo kết quả thực tế khi bắt đầu triển khai. Ghi cách tái hiện, điều kiện môi trường và bước xử lý tiếp theo nếu có.

T-021 (e2e M1, bản production): không có lỗi game. Chưa kiểm chứng: ca e (blur) dùng sự kiện `blur` phát từ mã vì headless không có focus cửa sổ thật; e2e chỉ chạy 1280×720 (HUD ở 1920×1080 chưa kiểm bằng e2e, chỉ có đo hiệu năng); chưa thử Firefox/Safari; đường đi giữa các vách dựa vào thời gian giữ phím nên nếu máy chậm dưới ~10 FPS (dt bị kẹp 0,1 s) ca b có thể lệch.
