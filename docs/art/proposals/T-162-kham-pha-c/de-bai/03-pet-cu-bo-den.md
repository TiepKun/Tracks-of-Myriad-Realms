# T-162 · 03 · Pet đi theo: Cú La Bàn, Bọ Đèn và bóng chân

**Tầng Codex:** `astra63` (pet, người dùng chọn 2026-12-12) · **sandbox:** `workspace-write` · **thư mục giao:** `docs/art/proposals/T-162-kham-pha-c/03-pet-cu-bo-den/` (chỉ ghi trong đó)

**Trước khi chạy (PM bắt buộc):** làm "Bước bắt buộc" trong `docs/art/proposals/T-162-kham-pha-c/de-bai/README.md` (kể cả chuẩn bị `.codex-tasks/ref/anh-C-tran-pet.png` và `.codex-tasks/ref/tran-pixel-C-khung.png` từ nhánh trận).

**Lệnh chạy (đúng nguyên văn):**

```bash
scripts/codex/run.sh astra63 workspace-write docs/art/proposals/T-162-kham-pha-c/de-bai/03-pet-cu-bo-den.md T-162 docs/art/proposals/T-161-pixel-net/C-kham-pha.png .codex-tasks/ref/anh-C-tran-pet.png .codex-tasks/ref/tran-pixel-C-khung.png docs/art/ingame/T-152/cu-la-ban-di-khung.png docs/art/proposals/T-103-pet-pixel/b-bo-den.png
```

## Mục tiêu

Làm lại tấm đi theo của **Cú La Bàn** (hiện là `owl_walk()` của `c-build.py`, chỉ một nét + nhún, viền tím) và vẽ mới **Bọ Đèn** (T-103 B: râu, cánh vạch, ba đôi chân, đèn đuôi), cùng **bóng chân** dùng chung. Cú La Bàn có thể dùng lại thân từ `owl_walk()` nếu hợp, nhưng phải có chu kỳ cánh và chân thật và hai vòng viền đôi.

Đọc `docs/art/PET-GUIDE.md` (mục 1 đến 3, 5, 6): đặc điểm chính ở nửa trên, màu chủ đạo của bốn pet cách xa nhau trên vòng
màu, chỉ phần có ý nghĩa gameplay mới phát sáng, silhouette tô đen thu còn 48 px vẫn phân biệt được bốn pet. **Pet đi theo
phải nhận ra là cùng con với pet trong trận** do nhánh `claude/project-thread-4tftww` vẽ (ảnh đính kèm `.codex-tasks/ref/anh-C-tran-pet.png`,
chép từ `docs/art/proposals/T-157-tran-1v1/vong-3/anh-C.png` của nhánh đó; trong trận pet đứng quay lưng/hơi nghiêng, ở đây là
dáng đi 3/4 nhìn từ trước-phải): cùng tỉ lệ đầu thân, cùng bảng màu chủ đạo, cùng đặc điểm chính. Khi hai nguồn (T-103 B, T-152) lệch ảnh trận về màu hay dáng thì **theo ảnh trận**. Chỉ lấy ý, không pixel nào bị chép nguyên.

## Khuôn và tệp giao

| Khóa (tệp) | Cỡ khung (w × h) | Điểm chân (ax, ay) | PNG | Màu chủ đạo |
|---|---|---|---|---|
| `cu-la-ban` | 41 × 46 | 20, 43 | 492 × 46 | tím VIOLET/IRIS, cánh VIOLET mép AMBER/FLAME (theo bản trận), kim la bàn vàng AMBER/SUN phát sáng, bụng kem |
| `bo-den` | 30 × 32 | 15, 29 | 360 × 32 | **theo bản trận** (`anh-C-tran-pet.png` và `tran-pixel-C-khung.png`): mũ đầu và cánh lục ngọc (MINT/GEM/JADE) là màu chủ đạo, mặt kem (BUTTER/MILK), đèn đuôi SUN/AMBER phát sáng; bụng ấm SAND/HONEY. Khi T-103 B lệch bản trận thì **theo bản trận**; không xanh dương |
| `bong` | 36 × 12 | 18, 6 | 72 × 12 | khung 0 bóng cỡ người (rx 16, ry 4), khung 1 bóng cỡ pet (rx 13, ry 3); `cols` 2, không clip |

`bong`: hai ô van đặc, bên trong INK, vành ngoài PLUM kẻ ô cờ (checkerboard) 1 texel để vẫn thấy trên nền tối; alpha chỉ 0 hoặc 255; không viền BUTTER (bóng không có vòng sáng). **`bong` miễn kiểm viền BUTTER, điểm chân hàng đáy và silhouette 48 px** (các phép đo chung bên dưới chỉ áp cho Cú La Bàn và Bọ Đèn); điểm chân của `bong` là tâm ô van (18, 6). Khóa `bong` giữ tên cũ: renderer dùng khung 0 cho người, khung 1 cho pet.

| Clip (phải) | Khung | ms mỗi khung | Lặp |
|---|---|---|---|
| `dung-phai` | 0, 1 | 500, 300 | có |
| `di-phai` | 2, 3, 4, 5 | 150 | có |

Khung 6 đến 11 là ảnh lật ngang đúng từng texel của khung 0 đến 5; `dung-trai` = khung 6, 7; `di-trai` = khung 8, 9, 10, 11.
Code chỉ dùng `dung-`/`di-` với `phai`/`trai` (`petSheet()` yêu cầu có clip `di-phai`; pet đi theo không chạy riêng).

Mỗi tấm có 12 khung (6 hướng phải + 6 lật), `cols` 12. Khung 0 và 1 là hai tư thế đứng (đặc điểm chính **chuyển động** ngay
khi đứng: kim la bàn xoay một nấc và phát sáng nhịp, đầu nghiêng; Bọ Đèn: đèn đuôi nhấp nháy sáng hai mức, râu rung); khung 2 đến 5 là chu kỳ đi 4 khung (nảy nhẹ: thân lên xuống 1 đến 2 texel, chân hoặc cánh đổi
nhịp). Chiều cao hình (kể cả hai vòng viền, không tính nảy): **Cú La Bàn 38 đến 40 texel** (khung 46, chân hàng 43, chừa nảy 2 texel và mép trên 1 texel), **Bọ Đèn 20 đến 22 texel** (khung 32, chân hàng 29; không tính râu nhô và đèn đuôi sáng nếu nằm ngoài vẫn trong khung). Hero cao 54 texel; hai số trên là số tuyệt đối vừa khung, không dùng tỉ lệ. Các khung cùng cỡ, hình đặt theo điểm chân
(`ay` là mặt đất, các khung nảy giữ chân chạm đất hoặc nâng lên tối đa 2 texel).

Cú La Bàn: giữ khóa `cu-la-ban` (đã dùng trong `src/assets/pixel/chung/manifest.json`; thay tấm cũ, clip cũ `di-phai`/`dung-phai` vẫn có). Bọ Đèn: khóa `bo-den` (đúng `speciesId` của `src/core/data/species.ts`; `petSheet()` tìm tấm trùng `speciesId`). Bọ Đèn mượn (Diệp cho mượn) dùng chung hình.

## Khuôn kỹ thuật chung (hướng C · T-161, 480×270 texel, phóng ×4 ra 1920×1080)

**Có thể đổi khi kiểu hang mới chốt.** Cỡ khung, điểm chân và bảng màu dưới đây lấy từ manifest hiện có
(`src/assets/pixel/*/manifest.json`) và `docs/art/proposals/T-161-pixel-net/c-build.py`. Người dùng đang cho dựng lại
đồ họa hang theo kiểu dungeon; PM sẽ sửa khuôn hoặc bảng màu ở đây trước khi chạy nếu kiểu mới khác. Vì vậy mọi hình
trong đề bài này **phải đứng được trên MỌI kiểu nền hang** (sáng lẫn tối, tím, đỏ, xám): không dựa vào màu sàn hiện tại.

- **Việc chỉ vẽ nhân vật và vật thể** (sprite). Không vẽ sàn, vách, rễ vách, gai cửa, trụ, gờ, bậc, Đài Lửa, Lõi Gai,
  cảnh phòng, VFX hay bản đồ ngoài trời. Ngoài phạm vi thì không ghi.
- **Lưới texel:** ảnh gốc 1x; một texel = một điểm ảnh. Không khử răng cưa, không nửa trong suốt (alpha chỉ 0 hoặc 255),
  không làm mờ, không xoay hay co giãn lẻ. Nền trong suốt. Phóng ×4 nearest ra ảnh xem phải khớp từng điểm với 1x.
- **Bảng màu họ C (40 màu, lấy đúng mã từ `c-build.py`).** Chỉ dùng các màu này, không màu thứ 41:
  - Tím: INK `#291f3d` · PLUM `#432944` · GRAPE `#55316c` · VIOLET `#714194` · IRIS `#9360c1` · LILAC `#b68aed` · MAUVE `#edb6ec` · SILVER `#a8cde0`
  - Nâu và kem: BARK `#603441` · WOOD `#885047` · CLAY `#ad6950` · HONEY `#d69861` · SAND `#ebba78` · WHEAT `#ffdc98` · BUTTER `#fff0be` · MILK `#fffdf0`
  - Đỏ cam vàng: WINE `#9f3750` · RUST `#d0493c` · FLAME `#f67436` · PEACH `#ffab6c` · PINK `#ff7179` · BLUSH `#ffb6a1` · AMBER `#ffb525` · SUN `#ffe454`
  - Lục: FIR `#153e40` · PINE `#205942` · TEAL `#2b7950` · LEAF `#50963d` · MOSS `#80b533` · GRASS `#acd941` · LIME `#d7ed5b` · BUD `#f6f89f`
  - Lục ngọc và nhạt: JADE `#118579` · GEM `#2cc498` · MINT `#80e9bc` · ICE `#c7ffe1` · MIST `#83c38c` · SAGE `#b3db91` · FOG `#e1f3bb` · SKY `#ffefca`
- **Không xanh dương chủ đạo** (PET-GUIDE mục 3). Màu duy nhất gần xanh dương là SILVER `#a8cde0`; chỉ dùng làm điểm
  sáng nhỏ, tổng không quá 3% số texel mờ đục của mỗi tấm. Không dùng màu xanh dương khác.
- **Viền đôi để tách mọi nền (viền sáng như C):** (1) viền mực 1 texel bao quanh hình, kể cả khe hở bên trong, theo cách
  hàm `sprite()` của `c-build.py` (INK mặc định; vùng sáng ấm viền BARK, vùng hồng viền WINE, vùng lục ngọc viền FIR
  như bảng `rims` ở đó); (2) **một vòng sáng ngoài cùng 1 texel màu BUTTER `#fff0be`** bao quanh viền mực (như hàm
  `outline_rim` của `scripts/pixel/phong_ve.py`, nhưng dùng BUTTER, không dùng màu tím). Mực bên trong giữ hình đọc rõ
  trên nền sáng; vòng sáng ngoài giữ hình không chìm trên nền tối. Cả hai vòng nằm TRONG cỡ khung.
- **Bóng chân riêng:** đừng vẽ bóng trong sprite (game vẽ bóng bằng tấm `bong`). Chân phải đặt đúng điểm chân của khung.
- **Cách làm:** viết **script PIL (Pillow) dựng lại được**, mọi hình vẽ từ lệnh trong script ở lưới native (theo mẫu
  `c-build.py`): không ảnh nguồn, không phông hệ thống, không asset ngoài, không bước ngẫu nhiên không cố định seed. Dùng
  lại hàm vẽ của `c-build.py` (`sprite`, `oval`, `poly`, `line`...) bằng cách chép vào script của bạn (không import chéo),
  và giữ nét họ C (cụm texel rõ, đổ bóng 2 đến 3 tông, đặc điểm chính ở nửa trên).
  Lưu ý: `sprite()` của `c-build.py` trả `out.crop(out.getbbox())` (cắt sát hình); script của bạn phải đặt lại hình đã cắt vào ô khung đúng cỡ theo điểm chân `(ax, ay)` (cắt rồi dán vào ô trong suốt cỡ khung, như `cut_frames` của `scripts/pixel/phong_ve.py`), không để khung bị cắt sát.
- **Nguyên bản:** thiết kế gốc của dự án. Không chép nhân vật, sinh vật, hình hay giao diện của game, phim hay thương
  hiệu nào; chỉ lấy ý thể loại. Trong README ghi điểm khác với sinh vật nổi tiếng gần giống nhất.
- **Chỉ ghi file trong thư mục giao.** Cuối cùng liệt kê các file đã tạo.

### Giao gì (mọi đề bài)

Trong thư mục giao (`docs/art/proposals/T-162-kham-pha-c/<tên-thư-mục>/`):
1. `build.py`: script dựng lại; `python3 -B build.py` ghi mọi tệp dưới đây, **chạy hai lần ra trùng byte** (seed cố định).
2. `sheets/<khóa>.png`: PNG 1x đúng tên khóa manifest (mục "Tên tệp" của đề bài), RGBA, sẵn để chép vào
   `src/assets/pixel/...`. Các khung cùng cỡ xếp một hàng ngang, từ trái sang phải (`cols` = số khung).
3. `manifest-manh.json`: mảnh manifest để PM gộp vào manifest của atlas (cùng cấu trúc `sheets.<khóa>` như
   `src/assets/pixel/chung/manifest.json`: `w`, `h`, `ax`, `ay`, `cols`, `clips`, `file`), số liệu đo từ chính ảnh.
4. `xem/<khóa>-x4.png`: ảnh xem phóng ×4 nearest, cạnh dài dưới 1600 px. Tấm vừa 1600 px thì một tệp tên `xem/<khóa>-x4.png`; tấm rộng hơn (ví dụ tấm người 860×57 phóng ×4 rộng 3440 px) thì chia theo cột khung thành `xem/<khóa>-x4-1.png`, `-x4-2.png`... (mỗi mảnh gồm số khung nguyên).
5. `xem/<khóa>-to.png`: tờ liên kết (contact sheet): mọi khung xếp lưới, mỗi hàng một clip, ba nền thử cạnh nhau (một
   nền tối tím INK, một nền sáng kem MILK, một nền xám BARK/WOOD trung), phóng ×4, để PM thấy hình đứng được trên mọi nền.
6. `kiem.py`: đo nghiệm thu (bên dưới), in bảng đạt/không đạt và thoát mã khác 0 nếu hỏng. Ghi `bao-cao.txt`.
7. `README.md` ngắn: danh sách tệp, bảng số đo, điểm khác sinh vật nổi tiếng gần giống nhất, việc chưa làm được.

### Nghiệm thu đo được (`kiem.py` phải kiểm đủ)

- Kích thước mỗi PNG đúng bằng `w × cols`, `h` của đề bài; mọi khung bằng nhau.
- Chỉ có alpha 0 hoặc 255; mọi texel mờ đục nằm trong bảng 40 màu; đếm số màu dùng mỗi tấm (không quá 40).
- Xanh dương: chỉ đếm texel hue 190 đến 250 độ và độ bão hòa > 0,2 (SILVER `#a8cde0` hue 200° bị đếm; INK `#291f3d` hue 260° và LILAC hue 267° nằm ngoài, KHÔNG đếm). Số đó không quá 3% texel mờ đục. Không được đổi màu viền INK để qua phép đo này.
- Phóng ×4 nearest của 1x trùng từng điểm với `xem/<khóa>-x4.png` (hoặc từng mảnh `-x4-<n>.png` khi chia; so mảnh với vùng cột tương ứng).
- Điểm chân: ở khung 0 (đứng), chân (đế giày hoặc chạm đất) nằm đúng `(ax, ay)` của đề bài, hàng texel đáy mờ đục ở `ay`
  hoặc `ay + 1`; các khung khác không thấp hơn `ay + 1` (khung nảy được nâng lên); trục thân lệch tối đa 2 texel so với `ax`.
  Vật thể có ghi ngoại lệ trong đề bài (ổ rễ, kén Nhạn, có phần trải dưới điểm chân) thì kiểm theo ngoại lệ đó.
- Hình (kể cả hai vòng viền) nằm trọn trong khung và chừa ít nhất 1 texel trong suốt ở mép trên và hai mép bên (mép dưới theo điểm chân).
- Vòng viền: mọi texel mờ đục có hàng xóm trong suốt là BUTTER; viền mực INK/BARK/WINE/FIR ngay trong vòng sáng. Kiểm bằng đếm.
- Silhouette: tô đen toàn hình, thu còn 48 px chiều cao vẫn nhận ra (ghi ảnh thu nhỏ vào `xem/`).
- Chạy lại `build.py` ra trùng byte (băm SHA-256 hai lần).
- Nhịp và khung: số khung, tên clip, ms đúng đề bài (kiểm trên `manifest-manh.json`).
