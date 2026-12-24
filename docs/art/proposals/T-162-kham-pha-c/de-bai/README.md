# T-162 · Bộ đề bài Codex (hướng C, phần khám phá: nhân vật, pet, quái, boss, Nhạn)

Soạn 2026-12-24 khi Codex hết credit (người dùng chọn "Chờ Codex"). **Chưa chạy đề bài nào, chưa có hình, chưa có `proposal.json`.**
Khi Codex có credit, PM chạy theo thứ tự dưới đây mà không phải soạn thêm.

## Phạm vi (đổi lúc 16:03 ngày 2026-12-24)

Người dùng chưa ưng đồ họa hang ("game vào hang chỉnh lại đồ hoạ như trong dungeon ấy nhìn đang xấu quá") và một nhánh khác đang vẽ lại kiểu hang.
Vì vậy bộ này **chỉ có nhân vật và vật thể**: Nhà Chinh Phục nam/nữ, bốn pet đi theo (Cú La Bàn, Nấm Ô, Ốc Bậc Thang, Bọ Đèn), boss Mẹ Rễ Ngược
trên bản đồ, Nấm Ô Nhiễm Gai (và Bọ Đèn Nhiễm Gai) ở điểm gặp, Nhạn (bị rễ trói và đã cứu). Mọi hình đứng được trên mọi kiểu nền hang (viền đôi mực + BUTTER, bóng riêng).

**Chờ kiểu hang mới chốt, không có đề bài trong vòng này:** sàn, vách, rễ vách, gai cửa, trụ, gờ, bậc, Đài Lửa, Lõi Gai, cảnh phòng, bản đồ ngoài trời, VFX Dựng Bậc và thuần hóa.

## Bước bắt buộc trước khi chạy (PM làm, một lần, trước đề bài đầu tiên)

1. **Hỏi phiên Desktop kiểu hang đã chốt chưa** (qua `SendMessage` tới phiên giữ thread dự án; không giao việc cho phiên khác). Nếu đã chốt và khác họ C hiện tại
   (bảng màu, hoặc cỡ khuôn), **sửa khuôn hoặc bảng màu** trong mục "Khuôn kỹ thuật chung" của từng đề bài (cùng một khối ở cuối mỗi file; sửa một lần rồi chép) trước khi chạy.
   Chưa chốt thì chạy với khuôn hiện tại: khuôn lấy từ manifest hiện có và **có thể đổi khi kiểu hang mới chốt**; hình dựng bằng script nên đổi khuôn là sửa tham số và chạy lại, ít tốn credit.
2. Chuẩn bị ảnh tham chiếu pet trận của nhánh khác (git bỏ qua `.codex-tasks/`):
   ```bash
   mkdir -p .codex-tasks/ref
   git show origin/claude/project-thread-4tftww:docs/art/proposals/T-157-tran-1v1/vong-3/anh-C.png > .codex-tasks/ref/anh-C-tran-pet.png
   git show origin/claude/project-thread-4tftww:docs/art/proposals/T-157-tran-1v1/vong-3/tran-pixel-C-khung.png > .codex-tasks/ref/tran-pixel-C-khung.png
   ```
   (hai ảnh cần cho đề bài 03 và 04; **khi pet trận lệch ảnh T-103/T-152 thì theo ảnh trận**; nếu `git fetch` chưa có nhánh thì `git fetch origin claude/project-thread-4tftww` trước.)
3. `codex --version` (cần ≥ 0.177.3 cho `astra63`) và `scripts/codex/check.sh`. Timeout Bash tối đa 600000 ms. Mỗi đề bài là một lần chạy trọn.
4. Dòng T-162 trong `docs/TODO.md` ghi `codex:astra63max`; bộ này dùng `astra63` cho cả bảy đề bài vì không có map/phòng/VFX (không cần dấu duyệt). PM sửa dòng TODO nếu muốn khớp.

## Thứ tự chạy, tầng và ước lượng

| # | Đề bài | Tầng | Giao | Hình | Ước lượng | Song song? |
|---|---|---|---|---|---|---|
| 01 | `01-nguoi-nam.md` | astra63 | `nguoi-nam` (+ hai bộ ở giai đoạn 2) | 20 khung 43×57 mỗi tấm, 1 đến 3 tấm | 8 đến 10 phút | **Chạy trước.** Song song với 03, 04, 05. |
| 02 | `02-nguoi-nu.md` | astra63 | `nguoi-nu` (+ hai bộ) | như 01 | 8 đến 10 phút | Sau 01 (dùng chung hàm chu kỳ bước cho hai thân giống nhịp). Nếu cần gấp chạy song song, bỏ câu "đọc build.py của 01" và chấp nhận chỉnh nhịp sau. |
| 03 | `03-pet-cu-bo-den.md` | astra63 | `cu-la-ban`, `bo-den`, `bong` | 12 + 12 khung, 2 khung bóng | 8 phút | Song song với 01, 04. Cần ảnh `.codex-tasks/ref/anh-C-tran-pet.png`. |
| 04 | `04-pet-nam-o-oc.md` | astra63 | `nam-o`, `oc-bac-thang` | 12 + 12 khung | 8 phút | Song song với 01, 03. Cần ảnh tham chiếu như 03. |
| 05 | `05-boss-me-re.md` | astra63 | `o-me-re`, `o-me-re-tan` | 2 hình lớn (239×115, 183×50) | 6 đến 8 phút | Song song bất kỳ. |
| 06 | `06-quai-nhiem-gai.md` | astra63 | `nam-o-nhiem-gai`, `bo-den-nhiem-gai` | 2 hình tĩnh | 5 phút | Nên sau 04 (dùng cùng dáng pet gốc). |
| 07 | `07-nhan.md` | astra63 | `ken-nhan`, `nhan-cuu` | 1 hình 84×148 + 2 khung 43×57 | 6 phút | Sau 01 (cùng khuôn người, cùng nét mặt và tóc). |

Gợi ý: đợt 1 song song 01, 03, 04, 05; đợt 2 song song 02, 06, 07. Nếu hết giờ ở giai đoạn 2 của 01 hoặc 02 (hai bộ Nón Tán Rừng và Trùm Rễ Đêm), giao giai đoạn 1 và mở đề bài nhỏ cho phần còn lại (cùng tầng). Lỗi hay hết giờ: thử lại một lần với đề bài cụ thể hơn rồi báo PM (luật của artist).

Lệnh chạy chính xác (chạy từ gốc repo; mọi ảnh là tham chiếu, đường dẫn tương đối):

```bash
scripts/codex/run.sh astra63 workspace-write docs/art/proposals/T-162-kham-pha-c/de-bai/01-nguoi-nam.md T-162 docs/art/proposals/T-161-pixel-net/C-kham-pha.png docs/art/ingame/T-152/nam-di-khung.png docs/art/proposals/T-105-trang-phuc/c-nam-hang-gai-1x.png
scripts/codex/run.sh astra63 workspace-write docs/art/proposals/T-162-kham-pha-c/de-bai/02-nguoi-nu.md T-162 docs/art/proposals/T-161-pixel-net/C-kham-pha.png docs/art/ingame/T-152/nu-di-khung.png docs/art/proposals/T-105-trang-phuc/c-nu-hang-gai-1x.png
scripts/codex/run.sh astra63 workspace-write docs/art/proposals/T-162-kham-pha-c/de-bai/03-pet-cu-bo-den.md T-162 docs/art/proposals/T-161-pixel-net/C-kham-pha.png .codex-tasks/ref/anh-C-tran-pet.png docs/art/ingame/T-152/cu-la-ban-di-khung.png docs/art/proposals/T-103-pet-pixel/b-bo-den.png
scripts/codex/run.sh astra63 workspace-write docs/art/proposals/T-162-kham-pha-c/de-bai/04-pet-nam-o-oc.md T-162 docs/art/proposals/T-161-pixel-net/C-kham-pha.png .codex-tasks/ref/anh-C-tran-pet.png docs/art/ingame/T-152/nam-o-di-khung.png docs/art/ingame/T-152/oc-bac-thang-di-khung.png docs/art/proposals/T-103-pet-pixel/b-nam-o.png
scripts/codex/run.sh astra63 workspace-write docs/art/proposals/T-162-kham-pha-c/de-bai/05-boss-me-re.md T-162 docs/art/proposals/T-161-pixel-net/C-kham-pha.png docs/art/proposals/T-093-hang-re-gai/b-boss-1x.png docs/art/ingame/T-153/long-re-1x.png
scripts/codex/run.sh astra63 workspace-write docs/art/proposals/T-162-kham-pha-c/de-bai/06-quai-nhiem-gai.md T-162 docs/art/proposals/T-161-pixel-net/C-kham-pha.png docs/art/proposals/T-093-hang-re-gai/b-nhiem-gai-1x.png docs/art/ingame/T-152/nam-o-idle-khung.png
scripts/codex/run.sh astra63 workspace-write docs/art/proposals/T-162-kham-pha-c/de-bai/07-nhan.md T-162 docs/art/proposals/T-161-pixel-net/C-kham-pha.png docs/art/proposals/T-093-hang-re-gai/b-nhan-1x.png docs/art/ingame/T-153/long-re-nhan.png
```

Thư mục giao của mỗi đề bài (Codex chỉ ghi ở đó): `docs/art/proposals/T-162-kham-pha-c/<01-nguoi-nam|02-nguoi-nu|03-pet-cu-bo-den|04-pet-nam-o-oc|05-boss-me-re|06-quai-nhiem-gai|07-nhan>/`.
Mỗi thư mục có `build.py`, `sheets/*.png` (1x, đúng tên khóa), `manifest-manh.json`, `xem/*-x4.png`, `xem/*-to.png` (tờ liên kết ba nền), `kiem.py`, `bao-cao.txt`, `README.md`.
Khi gom thành một đề xuất duyệt, `artist` viết `README.md` và `proposal.json` chung ở `docs/art/proposals/T-162-kham-pha-c/` (**chỉ sau khi hình có thật**; chưa tạo vì `status.sh` sẽ tưởng có đề xuất chờ duyệt).

## Khuôn gốc (từ manifest hiện có, ghi lại để PM đối chiếu khi kiểu hang đổi)

| Tấm | Khung w×h | Chân (ax, ay) | Số khung | Clip và ms | Tệp hiện có |
|---|---|---|---|---|---|
| `nguoi` (hero chung) | 43×57 | 21, 55 | 4 | dung 1000; di 120 (0,1,0,1); chay 90; trái = lật | `chung/nguoi.png` |
| `cu-la-ban` | 41×46 | 20, 43 | 6 | dung [500,300]; di 150 (0,1,2,1); trái = 3,4,5 | `chung/cu-la-ban.png` |
| `bong` | 36×12 | 18, 6 | 2 | không clip (khung 0 người, 1 pet) | `chung/bong.png` |
| `o-me-re` / `o-me-re-tan` | 239×115 / 183×50 | 119,79 / 91,26 | 1 | tĩnh | `long-re/` |
| `ken-nhan` | 84×148 | 42, 137 | 1 | tĩnh, cờ `nhan-duoc-cuu` chưa đặt | `long-re/` |

Bản mới tăng số khung hero (4 → 20) và pet (6 → 12) nhưng **giữ cỡ khung và điểm chân** để vật cản, Y-sort, bóng và va chạm không đổi; nhịp giữ T-150 C (đi 480 ms, chạy 360 ms một chu kỳ).

## Cách code tìm hình (đã đọc `src/render/pixel/RoomView2D.ts`)

- Nhân vật: `nguoi-<nam|nu>-<bộ>`, rồi `nguoi-<nam|nu>`, rồi `nguoi`. Bộ là `OutfitId`: `nguoi-lang-thang`, `non-tan-rung`, `trum-re-dem`. Khóa phải là tên tấm trong `sheets` của `chung/manifest.json`.
  Có hình nữ chỉ cần thêm tấm `nguoi-nu` (và bộ). Không sửa code.
- Pet đi theo: tấm cùng tên `speciesId` (`cu-la-ban`, `nam-o`, `oc-bac-thang`, `bo-den`) có clip `di-phai`; không có thì không vẽ pet. Không sửa code.
- Vật thể trên bản đồ (boss, quái, Nhạn): `encounters[].sheet` và `flagArt[].sheet` vẽ **khung 0 tĩnh** (`RoomView2D.ts` dòng 238 đến 247). Hình trên bản đồ không có hoạt ảnh trong code hiện tại.
- Hướng: chỉ hai (`phai`/`trai`, trái = lật ngang). Không hướng lên/xuống. **Tiêu chí T-162 "các hướng nhìn" thu về hai hướng này, PM xác nhận.** Muốn bốn hướng thì giao `dev-opus` trước (trạng thái hướng và tên clip mới trong `room-walk.ts`/`actorClipName`), rồi mở đề bài khung lên và xuống.

## PM cần giao dev (khóa mới sau khi có hình; tôi không tự sửa)

Chỉ cần sửa dữ liệu (manifest), không đổi code renderer. **Cẩn thận:** `scripts/pixel/xuat-phong-mau.py` tự sinh lại mọi `manifest.json` ("đừng sửa tay") và
sẽ ghi đè bản gộp tay. Dev nên sửa script xuất (`build_actors()`, `ROOMS`) để **chép PNG từ `docs/art/proposals/T-162-kham-pha-c/*/sheets/`** và gộp `manifest-manh.json`, thay vì sửa tay.

| Việc | Manifest | Khóa mới hoặc đổi | Ghi chú |
|---|---|---|---|
| Thân nữ và bộ | `chung/manifest.json` | thêm `nguoi-nam`, `nguoi-nu`, `nguoi-nam-non-tan-rung`, `nguoi-nu-non-tan-rung`, `nguoi-nam-trum-re-dem`, `nguoi-nu-trum-re-dem`; giữ `nguoi` dự phòng | khóa có sẵn trong code |
| Pet đi theo | `chung/manifest.json` | thay `cu-la-ban`; thêm `nam-o`, `oc-bac-thang`, `bo-den`; thay `bong` | khóa có sẵn trong code (`petSheet`) |
| Boss | `long-re/manifest.json` | thay PNG `o-me-re`, `o-me-re-tan` (cỡ giữ) | khóa cũ |
| Nhạn bị trói | `long-re/manifest.json` | thay PNG `ken-nhan` | khóa cũ |
| **Nhạn đã cứu** | `long-re/manifest.json` | **mới:** thêm `sheets.nhan-cuu` và một mục `flagArt` `{id:"nhan-cuu", sheet:"nhan-cuu", x:12, z:3.5, sortZ:3.5, flag:"nhan-duoc-cuu", whenSet:true}` | `whenSet:true` đã được parser hỗ trợ; vị trí x, z dev chỉnh theo phòng |
| **Nấm Ô Nhiễm Gai** | `cua-re/manifest.json` | **mới:** `sheets.nam-o-nhiem-gai` và `sheets.nam-o-nhiem-gai-2` (**cùng một `file` PNG, hai khóa riêng**) và hai mục `encounters` `{anchorId:"gap-hang-cua-re", sheet:"nam-o-nhiem-gai", x:9.2, z:13, sortZ:13, whenCleared:false}` và `sheet:"nam-o-nhiem-gai-2"`, x:10.8 | Phải khác khóa sheet: renderer đặt id `encounter:${anchorId}:${sheet}` (`RoomView2D.ts:239`), hai hình cùng id thì mờ chung (`updateFade`) và trùng trong `order`. Số con theo dữ liệu trận lúc gộp. | hiện `encounters` rỗng; sau khi thắng không hiện (không có mục `whenCleared:true`) |
| **Bọ Đèn Nhiễm Gai** và **Nấm Ô NG ở Hành Lang** | `hanh-lang-gai/manifest.json` | **mới:** `sheets.bo-den-nhiem-gai`, `sheets.bo-den-nhiem-gai-2` (cùng `file`), `sheets.nam-o-nhiem-gai` (bản sao PNG của Cửa Rễ); `encounters` `gap-hang-hanh-lang` ba mục (Bọ Đèn NG, Nấm Ô NG ở giữa, Bọ Đèn NG; mỗi mục khóa sheet riêng, x 8, z 16 rải ba vị trí) | hiện `encounters` rỗng; thứ tự theo `hang-re-gai.ts:37-40`, theo dữ liệu trận lúc gộp |
| Cờ vẽ nâng trên gờ | không | không | Nhạn không trên gờ |

Việc dev bắt buộc kèm theo (nếu bỏ thì test đỏ):

- **(a) `sources`:** `tests/render/pixel/room-atlas.test.ts` (dòng 174 và 188) đòi mọi tấm có mục `sources.<khóa>` là `codex` hoặc `ghep-tam`. Thêm `sources.<khóa>: "codex"` cho mọi tấm mới (`nguoi-nam`, `nguoi-nu`, hai bộ mỗi thân, `nam-o`, `oc-bac-thang`, `bo-den`, `nhan-cuu`, `nam-o-nhiem-gai`, `nam-o-nhiem-gai-2`, `bo-den-nhiem-gai`...) và đổi các khóa thay hình (`o-me-re`, `o-me-re-tan`, `ken-nhan`, `cu-la-ban`, `bong`) từ `ghep-tam` sang `codex`. `manifest-manh.json` của đề bài không có `sources`; dev thêm khi gộp.
- **(b) e2e:** `tests/e2e/t153-game-hang.e2e.ts:135` đang đòi `heroSheet === 'nguoi'` (bản lưu e2e mặc định thân nam, `helpers.ts:239`) và `:229` đòi `petSheet` null khi Ốc đi theo. Sau khi thay hình phải cập nhật thành `nguoi-nam` và `oc-bac-thang`, kèm một ca chọn nữ ra `nguoi-nu`.
- **(c) Hướng nhìn:** xem mục Hướng ở trên (hai hướng; bốn hướng là việc code riêng cho `dev-opus`).

Ngoài manifest: không khóa code mới. Nếu muốn pet đi theo có clip chạy riêng hoặc vật thể bản đồ có hoạt ảnh, đó là việc code mới (`dev`/`dev-opus`), ngoài T-162.

## PM kiểm sau mỗi lần chạy

Làm trong thư mục giao của đề bài vừa chạy (PM không tin báo cáo của Codex, chạy lại):

```bash
cd docs/art/proposals/T-162-kham-pha-c/<thư-mục>
python3 -B build.py && python3 -B kiem.py            # dựng lại, đo: kích thước, alpha, màu, xanh dương, chân, viền, phóng x4
python3 -B build.py && shasum -a 256 sheets/*.png     # chạy lần hai, băm phải trùng lần trước
git status --short                                    # không có file ngoài thư mục giao
```

Mở `xem/*-to.png` và `xem/*-x4.png` bằng Read: kiểm chu kỳ bước thật (không chỉ nhún), silhouette ở 48 px, đứng được trên cả ba nền, cùng nhận diện giữa nam và nữ, pet khớp dáng pet trận (`.codex-tasks/ref/anh-C-tran-pet.png`).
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

- **Kiểu hang mới** chưa chốt: bảng màu, viền sáng và cỡ có thể đổi (đã gom khuôn vào một khối để sửa một lần).
- **Hình pet trận của nhánh `claude/project-thread-4tftww`** có thể đã đổi sau `6ce7a5b`; đọc lại `vong-3/` trước khi chạy 03 và 04. Nấm Ô và Ốc chưa có trong ảnh `anh-C.png` (nhánh kia chỉ vẽ Cú và Bọ Đèn); đề bài 04 dùng ảnh T-152 (3D cũ) và T-103 B để giữ nhận diện, nên pet trận Nấm Ô và Ốc vẽ sau có thể lệch, cần so lại.
- **Cỡ pet đi theo** (Nấm Ô 36×34, Ốc 42×34, Bọ Đèn 30×32) là suy từ tỉ lệ PET-GUIDE (0,5; 0,6; 0,4 lần người cao 56 texel) và cỡ Cú hiện có, không có số trong manifest. Codex có thể đề xuất đổi 2 đến 4 texel; chấp nhận nếu điểm chân giữ.
- **Nhạn đã cứu** chưa chắc có ở Lòng Rễ trong cốt truyện (Nhạn "gom đồ rồi theo ra"); `nhan-cuu` là phần tùy chọn tới khi PM chốt có cần hình đó trong phòng không.
- Codex phải có Pillow; kiểm tra bằng `python3 -c "import PIL"` ở máy chạy (không có ở python mặc định của máy này lúc soạn).
- Ảnh `docs/art/ingame/T-152/*` là hình 3D cũ của game, chỉ để giữ nhận diện (không chép texel); T-157 vòng 3 ở nhánh khác, chưa kiểm lại sau khi nhánh đó đổi.
