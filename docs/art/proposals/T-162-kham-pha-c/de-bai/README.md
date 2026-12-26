# T-162 · Bộ đề bài Codex (hướng C, phần khám phá: nhân vật, pet, quái, boss, Nhạn)

Soạn 2026-12-24 khi Codex hết credit (người dùng chọn "Chờ Codex"); **sửa 2026-12-25 theo kiểu hang đã chốt**. **Chưa chạy đề bài nào, chưa có hình, chưa có `proposal.json`.**
Khi Codex có credit, PM chạy theo thứ tự dưới đây mà không phải soạn thêm.

## Kiểu hang đã chốt (T-164 C, 2026-12-24)

Kiểu hang đã chốt T-164 C · Hầm ngục đuốc lửa ngày 2026-12-24 (`docs/art/CHOSEN.md`, dòng `T-164-hang-dungeon`; người dùng chọn 14:48 giờ VN, lời gốc "game vào hang chỉnh lại đồ hoạ như trong dungeon ấy nhìn đang xấu quá"). Cả năm phòng đã vẽ lại theo kiểu đó và gộp vào `main` (PR 8, `034d96e`): gạch sa thạch hồng đất, sàn đá cuội nâu ấm, đá tím sẫm, đuốc cháy, HUD pixel. Bảy đề bài đã sửa cho khớp. **Không còn bước hỏi phiên Desktop về kiểu hang.**

Những điều rút ra từ mã nguồn và đã ghi vào từng đề bài (mục "Khuôn kỹ thuật chung"):

| Điều | Kết quả |
|---|---|
| Renderer có phủ lớp tối hoặc ánh đuốc lên sprite không? | **Không.** `RoomView2D.ts` chỉ dùng `globalAlpha` khi vật che người mờ đi; đuốc là sprite lửa vẽ chồng. Ánh sáng nướng sẵn vào `nen.png` và `truoc.png` (`ham_nguc.py`, `AMBIENT = -1,2`). Sprite vẽ ở **ánh sáng trung tính ấm cố định** của bảng C, không nhuộm thêm. |
| Nền hình phải đọc rõ | Hố tối `#0d0918` (19% Lòng Rễ), đá tím `#302146`, `#4a345c`; đá cuội và gạch ấm `#6b383a` đến `#f5cdc1`; phiến pháp trận tím `#863e88`, `#aa59a1`; vòng tinh thể hồng `#dc2f88`. |
| Viền | Giữ viền đôi INK trong, BUTTER ngoài. Đo tương phản trên 12 nền: INK chìm ở vùng tối (1,1 đến 1,4), BUTTER chìm ở gạch sáng (1,3 đến 2,2), nên cần cả hai; mức cao hơn trong hai vòng luôn ≥ 3,8. Nghiệm thu `kiem.py` đòi ≥ 3,0. |
| Bảng màu | Họ C 40 màu cho hình + 4 màu NGOC (`#a61b6a #dc2f88 #ff5aa5 #ff92c4`, cùng sắc tinh thể hồng của hang) chỉ cho gai, lõi và kén của boss, quái Nhiễm Gai, Nhạn bị trói; tổng 44 màu. |
| Xanh dương | Đo lại bằng `colorsys` cho 44 màu: chỉ SILVER `#a8cde0` (200°, s 0,25) bị đếm (đúng chỗ dự định); INK, LILAC, FIR, JADE, NGOC không bị đếm nhầm. |
| Tờ liên kết | Năm nền cắt từ chính cảnh T-164 C trong `src/assets/pixel/long-re/` (bảng tọa độ trong mỗi đề bài). |

## Phạm vi (đổi lúc 16:03 ngày 2026-12-24, còn hiệu lực)

Bộ này **chỉ có nhân vật và vật thể**: Nhà Chinh Phục nam/nữ, bốn pet đi theo (Cú La Bàn, Nấm Ô, Ốc Bậc Thang, Bọ Đèn), boss Mẹ Rễ Ngược
trên bản đồ, Nấm Ô Nhiễm Gai (và Bọ Đèn Nhiễm Gai) ở điểm gặp, Nhạn (bị rễ trói và đã cứu). Cảnh hang (sàn, vách, rễ vách, gai cửa, trụ, gờ, bậc, đuốc, Lõi Gai, Đài Lửa, cảnh phòng) T-164 đã vẽ; VFX Dựng Bậc và thuần hóa chưa có đề bài.
Boss và kén Nhạn **phải hợp bối cảnh hầm ngục** (rễ gai đâm xuyên tường gạch, phiến pháp trận tím), không còn cảnh hang đất cũ.

## Trước khi chạy (PM làm một lần, trước đề bài đầu tiên)

1. `codex --version` (cần ≥ 0.177.3 cho `astra63`), `scripts/codex/check.sh`, và `python3 -c "import PIL"` ở máy chạy (cần Pillow). Timeout Bash tối đa 600000 ms. Mỗi đề bài là một lần chạy trọn.
2. **Chỉ cho đề bài 03 và 04:** chuẩn bị ảnh tham chiếu pet trận của nhánh khác (git bỏ qua `.codex-tasks/`; nhánh đó **chưa duyệt gộp, không gộp, chỉ đọc**):
   ```bash
   git fetch origin claude/project-thread-4tftww
   mkdir -p .codex-tasks/ref
   git show origin/claude/project-thread-4tftww:docs/art/proposals/T-157-tran-1v1/vong-3/anh-C.png > .codex-tasks/ref/anh-C-tran-pet.png
   git show origin/claude/project-thread-4tftww:docs/art/proposals/T-157-tran-1v1/vong-3/tran-pixel-C-khung.png > .codex-tasks/ref/tran-pixel-C-khung.png
   ```
3. **Đọc lại ảnh pet trận trước khi chạy 03 và 04** (bằng Read, hai ảnh trên): nhánh trận có thể đã đổi sau lần kiểm cuối (đỉnh nhánh lúc soạn bản sửa này là `6840f1a`, 2026-12-24 09:40 UTC; thư mục `vong-3/` có `anh-C.png` và `tran-pixel-C-khung.png`). Khi pet trận lệch mô tả trong đề bài thì **theo ảnh trận** và sửa màu chủ đạo trong bảng "Khuôn và tệp giao" của đề bài trước khi chạy. Nấm Ô và Ốc chưa có trong ảnh trận (nhánh kia chỉ vẽ Cú và Bọ Đèn).
4. Dòng T-162 trong `docs/TODO.md` ghi `codex:astra63`; cả bảy đề bài dùng `astra63` (không cần dấu duyệt).

## Thứ tự chạy, tầng và ước lượng

| # | Đề bài | Tầng | Giao | Hình | Ước lượng | Song song? |
|---|---|---|---|---|---|---|
| 01 | `01-nguoi-nam.md` | astra63 | `nguoi-nam` (+ hai bộ ở giai đoạn 2) | 20 khung 43×57 mỗi tấm, 1 đến 3 tấm | 8 đến 10 phút | **Chạy trước.** Song song với 03, 04, 05. |
| 02 | `02-nguoi-nu.md` | astra63 | `nguoi-nu` (+ hai bộ) | như 01 | 8 đến 10 phút | Sau 01 (dùng chung hàm chu kỳ bước cho hai thân giống nhịp). Nếu cần gấp chạy song song, bỏ câu "đọc build.py của 01" và chấp nhận chỉnh nhịp sau. |
| 03 | `03-pet-cu-bo-den.md` | astra63 | `cu-la-ban`, `bo-den`, `bong` | 12 + 12 khung, 2 khung bóng | 8 phút | Song song với 01, 04. Cần ảnh `.codex-tasks/ref/` (bước 2 và 3 ở trên). |
| 04 | `04-pet-nam-o-oc.md` | astra63 | `nam-o`, `oc-bac-thang` | 12 + 12 khung | 8 phút | Song song với 01, 03. Cần ảnh `.codex-tasks/ref/`. |
| 05 | `05-boss-me-re.md` | astra63 | `o-me-re`, `o-me-re-tan` | 2 hình lớn (239×115, 183×50) | 6 đến 8 phút | Song song bất kỳ. |
| 06 | `06-quai-nhiem-gai.md` | astra63 | `nam-o-nhiem-gai`, `bo-den-nhiem-gai` | 2 hình tĩnh | 5 phút | Nên sau 03 và 04 (dùng cùng dáng pet gốc). |
| 07 | `07-nhan.md` | astra63 | `ken-nhan`, `nhan-cuu` | 1 hình 84×148 + 2 khung 43×57 | 6 phút | Sau 01 (cùng khuôn người, cùng nét mặt và tóc). |

**Thứ tự chạy:** (1) đọc lại ảnh pet trận (bước 3); (2) đợt 1 song song 01, 03, 04, 05; (3) đợt 2 song song 02, 06, 07; (4) PM kiểm từng thư mục (mục "PM kiểm" bên dưới) rồi mới gom đề xuất. Nếu hết giờ ở giai đoạn 2 của 01 hoặc 02 (hai bộ Nón Tán Rừng và Trùm Rễ Đêm), giao giai đoạn 1 và mở đề bài nhỏ cho phần còn lại (cùng tầng). Lỗi hay hết giờ: thử lại một lần với đề bài cụ thể hơn rồi báo PM (luật của artist).

Lệnh chạy chính xác (chạy từ gốc repo; mọi ảnh là tham chiếu, đường dẫn tương đối; trùng nguyên văn với lệnh ở đầu từng đề bài):

```bash
scripts/codex/run.sh astra63 workspace-write docs/art/proposals/T-162-kham-pha-c/de-bai/01-nguoi-nam.md T-162 docs/art/proposals/T-161-pixel-net/C-kham-pha.png docs/art/ingame/T-152/nam-di-khung.png docs/art/proposals/T-105-trang-phuc/c-nam-hang-gai-1x.png docs/art/proposals/T-164-hang-dungeon/C-2-giua.png docs/art/ingame/T-153/game-long-re.png
scripts/codex/run.sh astra63 workspace-write docs/art/proposals/T-162-kham-pha-c/de-bai/02-nguoi-nu.md T-162 docs/art/proposals/T-161-pixel-net/C-kham-pha.png docs/art/ingame/T-152/nu-di-khung.png docs/art/proposals/T-105-trang-phuc/c-nu-hang-gai-1x.png docs/art/proposals/T-164-hang-dungeon/C-2-giua.png docs/art/ingame/T-153/game-long-re.png
scripts/codex/run.sh astra63 workspace-write docs/art/proposals/T-162-kham-pha-c/de-bai/03-pet-cu-bo-den.md T-162 docs/art/proposals/T-161-pixel-net/C-kham-pha.png .codex-tasks/ref/anh-C-tran-pet.png .codex-tasks/ref/tran-pixel-C-khung.png docs/art/ingame/T-152/cu-la-ban-di-khung.png docs/art/proposals/T-103-pet-pixel/b-bo-den.png docs/art/proposals/T-164-hang-dungeon/C-2-giua.png
scripts/codex/run.sh astra63 workspace-write docs/art/proposals/T-162-kham-pha-c/de-bai/04-pet-nam-o-oc.md T-162 docs/art/proposals/T-161-pixel-net/C-kham-pha.png .codex-tasks/ref/anh-C-tran-pet.png .codex-tasks/ref/tran-pixel-C-khung.png docs/art/ingame/T-152/nam-o-di-khung.png docs/art/ingame/T-152/oc-bac-thang-di-khung.png docs/art/proposals/T-103-pet-pixel/b-nam-o.png docs/art/proposals/T-164-hang-dungeon/C-2-giua.png
scripts/codex/run.sh astra63 workspace-write docs/art/proposals/T-162-kham-pha-c/de-bai/05-boss-me-re.md T-162 docs/art/proposals/T-161-pixel-net/C-kham-pha.png docs/art/proposals/T-093-hang-re-gai/b-boss-1x.png docs/art/ingame/T-153/long-re-1x.png docs/art/ingame/T-153/game-long-re.png src/assets/pixel/long-re/nen.png
scripts/codex/run.sh astra63 workspace-write docs/art/proposals/T-162-kham-pha-c/de-bai/06-quai-nhiem-gai.md T-162 docs/art/proposals/T-161-pixel-net/C-kham-pha.png docs/art/proposals/T-093-hang-re-gai/b-nhiem-gai-1x.png docs/art/ingame/T-152/nam-o-idle-khung.png docs/art/proposals/T-164-hang-dungeon/C-ca-phong.png docs/art/proposals/T-162-kham-pha-c/04-pet-nam-o-oc/sheets/nam-o.png docs/art/proposals/T-162-kham-pha-c/03-pet-cu-bo-den/sheets/bo-den.png
scripts/codex/run.sh astra63 workspace-write docs/art/proposals/T-162-kham-pha-c/de-bai/07-nhan.md T-162 docs/art/proposals/T-161-pixel-net/C-kham-pha.png docs/art/proposals/T-093-hang-re-gai/b-nhan-1x.png docs/art/ingame/T-153/long-re-nhan.png docs/art/ingame/T-153/game-long-re.png src/assets/pixel/long-re/vach-re-sau.png docs/art/proposals/T-162-kham-pha-c/01-nguoi-nam/sheets/nguoi-nam.png
```

(Ảnh `docs/art/ingame/T-153/long-re-*.png`, `game-long-re.png` đã chụp lại theo cảnh T-164; boss, kén, người và pet trong các ảnh đó vẫn là hình ghép tạm cũ, đề bài dặn Codex chỉ học nền. Lệnh 06 và 07 bỏ ảnh `04/.../nam-o.png`, `03/.../bo-den.png`, `01/.../nguoi-nam.png` nếu đề bài đó chưa chạy.)

Thư mục giao của mỗi đề bài (Codex chỉ ghi ở đó): `docs/art/proposals/T-162-kham-pha-c/<01-nguoi-nam|02-nguoi-nu|03-pet-cu-bo-den|04-pet-nam-o-oc|05-boss-me-re|06-quai-nhiem-gai|07-nhan>/`.
Mỗi thư mục có `build.py`, `sheets/*.png` (1x, đúng tên khóa), `manifest-manh.json`, `xem/*-x4.png`, `xem/*-to.png` (tờ liên kết năm nền T-164 C), `kiem.py`, `bao-cao.txt`, `README.md`.
Khi gom thành một đề xuất duyệt, `artist` viết `README.md` và `proposal.json` chung ở `docs/art/proposals/T-162-kham-pha-c/` (**chỉ sau khi hình có thật**; chưa tạo vì `status.sh` sẽ tưởng có đề xuất chờ duyệt).

## Khuôn gốc (đối chiếu với manifest sau T-164, 2026-12-25)

| Tấm | Khung w×h | Chân (ax, ay) | Số khung | Clip và ms | Tệp hiện có |
|---|---|---|---|---|---|
| `nguoi` (hero chung) | 43×57 | 21, 55 | 4 | dung 1000; di 120 (0,1,0,1); chay 90; trái = 2,3 | `chung/nguoi.png` |
| `cu-la-ban` | **39×44** (bản cũ ghi 41×46 là sai) | **19, 42** | 6 | dung [500,300]; di 150 (0,1,2,1); trái = 3,4,5 | `chung/cu-la-ban.png` |
| `bong` | 36×12 | 18, 6 | 2 | không clip (khung 0 người, 1 pet) | `chung/bong.png` |
| `o-me-re` / `o-me-re-tan` | 239×115 / 183×50 | 119,79 / 91,26 | 1 | tĩnh | `long-re/` |
| `ken-nhan` | 84×148 | 42, 137 | 1 | tĩnh, cờ `nhan-duoc-cuu` chưa đặt | `long-re/` |

Vị trí đặt (mét): boss `o-me-re` và `o-me-re-tan` ở `(x 12, z 10)`, `sortZ` 10; `ken-nhan` ở `(x 12, z 2)`, `sortZ` 2,01 (vẽ sau `vach-re-sau`); Cửa Rễ và Hành Lang Gai chưa có hình ở điểm gặp (`encounters` rỗng, `gap-hang-cua-re` `(10, 13)`, `gap-hang-hanh-lang` `(8, 16)`).
Số khung hiện có trong game: hero 4, Cú 6. Bản mới tăng số khung hero (4 → 20) và pet (6 → 12) nhưng **giữ cỡ khung và điểm chân** để vật cản, Y-sort, bóng và va chạm không đổi; nhịp giữ T-150 C (đi 480 ms, chạy 360 ms một chu kỳ). `tests/render/pixel/room-atlas.test.ts` kiểm tổng thời gian đi và chạy của `nguoi` (480, 360) và Cú (600); tấm mới theo cùng nhịp.

Cỡ pet đi theo **không có trong manifest** (chưa có hình): Nấm Ô 36×34 (chân 18, 31), Ốc 42×34 (21, 31), Bọ Đèn 30×32 (15, 29): suy từ tỉ lệ PET-GUIDE (0,5; 0,6; 0,4 lần người cao 56 texel) và cỡ Cú.

## Cách code tìm hình (đã đọc `src/render/pixel/RoomView2D.ts` bản sau T-164)

- Nhân vật: `nguoi-<nam|nu>-<bộ>`, rồi `nguoi-<nam|nu>`, rồi `nguoi` (`heroSheet()`, dòng 300). Bộ là `OutfitId`: `nguoi-lang-thang`, `non-tan-rung`, `trum-re-dem`. Khóa phải là tên tấm trong `sheets` của `chung/manifest.json`.
  Có hình nữ chỉ cần thêm tấm `nguoi-nu` (và bộ). Không sửa code.
- Pet đi theo: tấm cùng tên `speciesId` (`cu-la-ban`, `nam-o`, `oc-bac-thang`, `bo-den`) có clip `di-phai`; không có thì không vẽ pet (`petSheet()`, dòng 314). Không sửa code.
- Vật thể trên bản đồ (boss, quái, Nhạn): `encounters[].sheet` và `flagArt[].sheet` vẽ **khung 0 tĩnh** (`RoomView2D.ts` dòng 249 đến 256, qua `thing()`/`still()`, dòng 218 đến 235). Hình trên bản đồ không có hoạt ảnh trong code hiện tại. Renderer **không vẽ `bong`** cho chúng (chỉ người và pet, dòng 193 đến 202).
- Ánh sáng (T-164): renderer không phủ lớp tối hay lớp màu lên sprite; đuốc là sprite `lua` cháy lặp (`flames()`, dòng 181 đến 189, clip `chay`) vẽ ở ba lớp (`nen`, `vat` gắn vật và mờ cùng vật, `truoc`). Sprite người, pet, boss, Nhạn vì vậy hiện nguyên màu PNG.
- Hướng: chỉ hai (`phai`/`trai`, trái = lật ngang). Không hướng lên/xuống. **Tiêu chí T-162 "các hướng nhìn" thu về hai hướng này, PM xác nhận.** Muốn bốn hướng thì giao `dev-opus` trước (trạng thái hướng và tên clip mới trong `room-walk.ts`/`actorClipName`), rồi mở đề bài khung lên và xuống.

## PM cần giao dev (khóa mới sau khi có hình; tôi không tự sửa)

Chỉ cần sửa dữ liệu (manifest) và script xuất, không đổi code renderer (`RoomView2D.ts`, `room-atlas.ts`).

**Cách `scripts/pixel/xuat-phong-mau.py` (bản T-164) gộp manifest, cần biết trước khi sửa:** mỗi lần chạy nó (1) ghi lại **toàn bộ** `chung/manifest.json` chỉ gồm `nguoi`, `cu-la-ban`, `bong` (hàm `build_actors()`, hình từ `phong_ve.hero_sheet/pet_sheet/shadow_sheet`), nên mọi tấm mới ở `chung/` bị xóa nếu không thêm vào hàm này; (2) với mỗi phòng **xóa mọi `*.png` trong thư mục phòng** (`build_room()`: `for old in out.glob('*.png'): old.unlink()`) rồi sinh lại, nên PNG chép tay vào `long-re/` hay `cua-re/` mất ở lần chạy tiếp; (3) sinh boss và kén bằng `ENCOUNTER_ART` (`v.boss_nest`, `v.boss_nest_withered`) và `FLAG_ART['ken-nhan']` (`v.nhan_cocoon`) với nguồn `'ghep-tam'`; Lõi Gai (`loi-gai`, `loi-gai-vo`) cũng là `ghep-tam` ở Lõi Gai, **ngoài phạm vi T-162** (thuộc nhánh trận); (4) ghi `sources` cho mọi tấm (`claude` cho cảnh vật T-164, `codex`, `ghep-tam`). Vì vậy dev sửa script xuất để **chép PNG từ `docs/art/proposals/T-162-kham-pha-c/*/sheets/`** và gộp `manifest-manh.json` (đặt nguồn `codex`), thay vì sửa tay manifest:

- `build_actors()`: chép `nguoi-nam`, `nguoi-nu`, bốn bộ, `cu-la-ban`, `nam-o`, `oc-bac-thang`, `bo-den`, `bong` từ các thư mục 01 đến 04; giữ `nguoi` (bắt buộc: `ACTOR_SHEETS = nguoi, bong, cu-la-ban` trong `room-atlas.ts`, `parseActorManifest` ném lỗi nếu thiếu).
- `ROOMS['long-re']`: thay `ENCOUNTER_ART['o-me-re']`, `['o-me-re-tan']` và `FLAG_ART['ken-nhan']` bằng hàm đọc PNG từ `05/sheets/` và `07/sheets/` (cỡ và chân giữ nguyên, nên `x 12, z 10, sortZ 10` và `x 12, z 2, sortZ 2,01` giữ nguyên); thêm mục `flag_art` `nhan-cuu`.
- `ROOMS['cua-re']` và `['hanh-lang-gai']`: thêm `encounter_art` cho Nấm Ô Nhiễm Gai và Bọ Đèn Nhiễm Gai (hiện không có).

| Việc | Manifest | Khóa mới hoặc đổi | Ghi chú |
|---|---|---|---|
| Thân nữ và bộ | `chung/manifest.json` | thêm `nguoi-nam`, `nguoi-nu`, `nguoi-nam-non-tan-rung`, `nguoi-nu-non-tan-rung`, `nguoi-nam-trum-re-dem`, `nguoi-nu-trum-re-dem`; giữ `nguoi` dự phòng | khóa có sẵn trong code |
| Pet đi theo | `chung/manifest.json` | thay `cu-la-ban` (39×44, chân 19, 42, nay 12 khung, `cols` 12); thêm `nam-o`, `oc-bac-thang`, `bo-den`; thay `bong` (36×12, chân 18, 6, giữ cỡ) | khóa có sẵn trong code (`petSheet`); tên tấm không được trùng tên tấm của phòng (`withActors` ném lỗi) |
| Boss | `long-re/manifest.json` | thay PNG `o-me-re` (239×115, chân 119, 79), `o-me-re-tan` (183×50, chân 91, 26); cỡ giữ | khóa và vị trí cũ (`encounters` `gap-hang-me-re`, `x 12, z 10, sortZ 10`) |
| Nhạn bị trói | `long-re/manifest.json` | thay PNG `ken-nhan` (84×148, chân 42, 137) | khóa cũ; `flagArt` `ken-nhan` `x 12, z 2, sortZ 2,01, whenSet false` giữ nguyên (e2e `t153-phong-hang.e2e.ts:301-308` đòi kén vẽ sau `vach-re-sau` và trước người đứng gần) |
| **Nhạn đã cứu** | `long-re/manifest.json` | **mới:** `sheets.nhan-cuu` (43×57, chân 21, 55, `cols` 2) và một mục `flagArt` `{id:"nhan-cuu", sheet:"nhan-cuu", x:12, z:3.5, sortZ:3.5, flag:"nhan-duoc-cuu", whenSet:true}` | `whenSet:true` đã được parser hỗ trợ; `nhan-duoc-cuu` có trong `KNOWN_FLAGS`; x, z dev chỉnh theo phòng (vách sau chặn tới z 2, người đứng từ z 2,35). **Test đang đòi một mục duy nhất (xem (d))** |
| **Nấm Ô Nhiễm Gai** | `cua-re/manifest.json` | **mới:** `sheets.nam-o-nhiem-gai` và `sheets.nam-o-nhiem-gai-2` (**hai khóa riêng; dev chọn: (1) chấp nhận hai bản PNG riêng, mỗi file một mục `sources` (dễ nhất, `build_room()` làm được), hoặc (2) thêm nhánh code cho khóa trỏ file có sẵn; test tra `sources` theo tên file, không theo khóa**) và hai mục `encounters` `{anchorId:"gap-hang-cua-re", sheet:"nam-o-nhiem-gai", x:9.2, z:13, sortZ:13, whenCleared:false}` và `sheet:"nam-o-nhiem-gai-2"`, x:10.8 | Phải khác khóa sheet: renderer đặt id `encounter:${anchorId}:${sheet}` (`RoomView2D.ts:250`), hai hình cùng id thì mờ chung (`updateFade`) và trùng trong `order`. Số con theo dữ liệu trận lúc gộp (`hang-re-gai.ts:21`, hai Nấm Ô NG ở ô trái và phải). Hiện `encounters` rỗng (đã kiểm sau T-164); sau khi thắng không hiện (không có mục `whenCleared:true`) |
| **Bọ Đèn Nhiễm Gai** và **Nấm Ô NG ở Hành Lang** | `hanh-lang-gai/manifest.json` | **mới:** `sheets.bo-den-nhiem-gai`, `sheets.bo-den-nhiem-gai-2` (hai khóa; xem lựa chọn (1)/(2) ở hàng Nấm Ô Nhiễm Gai), `sheets.nam-o-nhiem-gai` (bản sao PNG của Cửa Rễ); `encounters` `gap-hang-hanh-lang` ba mục (Bọ Đèn NG, Nấm Ô NG ở giữa, Bọ Đèn NG; mỗi mục khóa sheet riêng, x 8, z 16 rải ba vị trí) | hiện `encounters` rỗng; thứ tự theo `hang-re-gai.ts:36-40`, theo dữ liệu trận lúc gộp |
| Cờ vẽ nâng trên gờ | không | không | Nhạn không trên gờ |

Việc dev bắt buộc kèm theo (nếu bỏ thì test đỏ):

- **(a) `sources`:** `tests/render/pixel/room-atlas.test.ts` (dòng 173 đến 176 và 201) đòi mọi tấm có mục `sources.<khóa>` là `codex`, `ghep-tam` hoặc `claude` (T-164 đã thêm `claude`). Thêm `sources.<khóa>: "codex"` cho mọi tấm mới (`nguoi-nam`, `nguoi-nu`, hai bộ mỗi thân, `nam-o`, `oc-bac-thang`, `bo-den`, `nhan-cuu`, `nam-o-nhiem-gai`, `nam-o-nhiem-gai-2`, `bo-den-nhiem-gai`...) và đổi các khóa thay hình (`o-me-re`, `o-me-re-tan`, `ken-nhan` ở `long-re/`; `chung/manifest.json` đã ghi `codex` cho `nguoi`, `cu-la-ban`, `bong` nên không cần đổi) từ `ghep-tam` sang `codex`. `manifest-manh.json` của đề bài không có `sources`; dev thêm khi gộp (script xuất ghi `sources` từ tham số `source` của `put()`).
- **(b) e2e:** `tests/e2e/t153-game-hang.e2e.ts:135` đang đòi `heroSheet === 'nguoi'` (bản lưu e2e mặc định thân nam, `helpers.ts:239`), `:136` đòi `petSheet === 'cu-la-ban'` (không đổi), và `:229` đòi `petSheet` null khi Ốc đi theo (chú thích "Ốc chưa có hình 2D, chờ T-162"). Sau khi thay hình phải cập nhật thành `nguoi-nam` và `oc-bac-thang`, kèm một ca chọn nữ ra `nguoi-nu`. Các ca `tests/e2e/t153-phong-hang.e2e.ts` về boss (`encounter:gap-hang-me-re:o-me-re` và `o-me-re-tan`, phần dòng 313 đến 325) và kén (`flag:ken-nhan`, phần dòng 301 đến 312 của cùng một test bắt đầu ở dòng 296) **không đổi** vì tên tấm giữ nguyên; thêm kiểm `flag:nhan-cuu` hiện sau khi cứu. Ca `t153-game-hang.e2e.ts:155-168` đi tới `gap-hang-cua-re` sẽ gặp thêm hai hình Nấm Ô NG (hình có `sortZ 13`, mờ khi che người): chạy lại và sửa ca nào so `order` cứng.
- **(c) Hướng nhìn:** xem mục Hướng ở trên (hai hướng; bốn hướng là việc code riêng cho `dev-opus`).
- **(d) Test boss bị đổi bởi `nhan-cuu`:** `tests/render/pixel/room-atlas.test.ts:58-65` ("phòng boss: Nhạn bị rễ trói hiện tới khi có cờ cứu") lọc `flagArt` theo `hang.rescue.flag` và đòi đúng `[false]`; thêm mục `nhan-cuu` (`whenSet:true`) làm `[false, true]` và test đỏ. Sửa kỳ vọng thành đúng hai mục (kén `false`, Nhạn đã cứu `true`).
- **(e) Bóng Nhạn đã cứu (tùy chọn):** renderer không vẽ `bong` cho vật thể cờ nên `nhan-cuu` đứng không bóng; muốn có bóng thì sửa `RoomView2D.ts` (vẽ `bong` khung 0 dưới `flag:nhan-cuu`, vài dòng, `dev`), không thì chấp nhận.
- **(f) Chụp lại ảnh game:** `docs/art/ingame/T-153/game-*.png` (xem lệnh ở mục kiểm bên dưới) và README T-153 sau khi hình lên game.

Ngoài manifest: không khóa code mới. Nếu muốn pet đi theo có clip chạy riêng hoặc vật thể bản đồ có hoạt ảnh, đó là việc code mới (`dev`/`dev-opus`), ngoài T-162.

## PM kiểm sau mỗi lần chạy

Làm trong thư mục giao của đề bài vừa chạy (PM không tin báo cáo của Codex, chạy lại):

```bash
cd docs/art/proposals/T-162-kham-pha-c/<thư-mục>
python3 -B build.py && python3 -B kiem.py            # dựng lại, đo: kích thước, alpha, màu, xanh dương, chân, viền, phóng x4
python3 -B build.py && shasum -a 256 sheets/*.png     # chạy lần hai, băm phải trùng lần trước
git status --short                                    # không có file ngoài thư mục giao
```

Mở `xem/*-to.png` và `xem/*-x4.png` bằng Read: kiểm chu kỳ bước thật (không chỉ nhún), silhouette ở 48 px, đứng được trên cả năm nền T-164 C (N1 đến N5, đo tương phản trong `bao-cao.txt`), không bị nhuộm ấm hay tối thêm (màu đúng bảng 44 màu), cùng nhận diện giữa nam và nữ, pet khớp dáng pet trận (`.codex-tasks/ref/anh-C-tran-pet.png`).
Hình đạt thì chép PNG và `manifest-manh.json` theo bảng trên vào `src/assets/pixel/...` (qua dev), rồi:

```bash
python3 -B scripts/pixel/xuat-phong-mau.py            # chỉ khi script xuất đã sửa như mục trên; không thì bỏ qua bước này
npm run check
DCVG_PORT=4187 npx playwright test tests/e2e/t153-phong-hang.e2e.ts tests/e2e/t153-phong-mau.e2e.ts tests/e2e/t153-game-hang.e2e.ts
DCVG_PORT=4187 DCVG_T153_SHOTS=1 npx playwright test tests/e2e/t153-game-hang.e2e.ts   # chụp lại docs/art/ingame/T-153/game-*.png để so
```

Chấp nhận khi: `npm run check` và e2e t153-* xanh **sau khi dev làm việc (a) và (b) ở mục "PM cần giao dev"** (cỡ khung và điểm chân giữ nguyên), chọn nữ thấy thân nữ, Ốc/Nấm Ô/Bọ Đèn đi theo thấy pet, Nhạn ở Lòng Rễ nhận ra là người, Nấm Ô Nhiễm Gai thấy ở Cửa Rễ.
Hình lên game chỉ sau khi PM chọn và người dùng duyệt (luật artist); hỏi duyệt bằng thẻ chọn kèm PNG `<a|b|c>-preview.png` (đề xuất chung viết sau khi có hình).

## Điều chưa chắc

- **Hình pet trận của nhánh `claude/project-thread-4tftww`** có thể đã đổi sau lần kiểm cuối (đỉnh nhánh `6840f1a`); đọc lại `vong-3/` trước khi chạy 03 và 04 (bước 3). Nấm Ô và Ốc chưa có trong ảnh `anh-C.png` (nhánh kia chỉ vẽ Cú và Bọ Đèn); đề bài 04 dùng ảnh T-152 (3D cũ) và T-103 B để giữ nhận diện, nên pet trận Nấm Ô và Ốc vẽ sau có thể lệch, cần so lại.
- **Cỡ pet đi theo** (Nấm Ô 36×34, Ốc 42×34, Bọ Đèn 30×32) là suy từ tỉ lệ PET-GUIDE (0,5; 0,6; 0,4 lần người cao 56 texel) và cỡ Cú hiện có, không có số trong manifest. Codex có thể đề xuất đổi 2 đến 4 texel; chấp nhận nếu điểm chân giữ.
- **Màu NGOC (4 màu thêm vào bảng 44)** là quyết định của bản sửa này để gai và lõi cùng sắc tinh thể hồng của hang (PINK `#ff7179` của họ C là hồng san hô, lệch sắc); nếu PM muốn giữ đúng 40 màu thì bỏ NGOC và dùng PINK, MAUVE, WINE (sửa mục "Bảng màu" ở khối chung của cả bảy đề bài và `kiem.py` 44 → 40).
- **Không nhuộm hai lần là suy từ code:** renderer không phủ lớp màu; nhưng cảnh nướng ánh sáng theo vũng, sprite đồng sáng ở mọi chỗ nên có thể sáng hơn nền ở vùng tối. Đây là chủ ý (đọc rõ); nếu người chơi thấy "dán" thì phương án là thêm lớp tối nhẹ ở renderer (code, ngoài T-162), không phải vẽ lại sprite.
- **Nền Nhạn:** vị trí đặt và rễ nâu lớn chạm chân kén lấy từ ảnh chụp trong game, không đo từng texel; Codex nên đối chiếu `vach-re-sau.png` và ảnh `long-re-nhan.png`.
- **Nhạn đã cứu** chưa chắc có ở Lòng Rễ trong cốt truyện (Nhạn "gom đồ rồi theo ra"); `nhan-cuu` là phần tùy chọn tới khi PM chốt có cần hình đó trong phòng không (nếu bỏ, không cần mục (d) và (e)).
- **Hộp thư và TODO:** bản sửa này không đụng `docs/TODO.md` và `docs/PROGRESS.md`; PM ghi mốc "đề bài đã khớp T-164 C" vào dòng T-162.
- Codex phải có Pillow; kiểm tra bằng `python3 -c "import PIL"` ở máy chạy (python mặc định của máy này không có Pillow; đo màu và tương phản trong bản sửa này chạy bằng `colorsys` và công thức WCAG, ảnh nền đo bằng Pillow trong môi trường tạm).
- Ảnh `docs/art/ingame/T-152/*` là hình 3D cũ của game, chỉ để giữ nhận diện (không chép texel); T-157 vòng 3 ở nhánh khác, chưa kiểm lại sau khi nhánh đó đổi.
