# T-162 · 03 · Pet đi theo: Cú La Bàn, Bọ Đèn và bóng chân

**Tầng Codex:** `astra63` (pet, người dùng chọn 2026-12-12) · **sandbox:** `workspace-write` · **thư mục giao:** `docs/art/proposals/T-162-kham-pha-c/03-pet-cu-bo-den/` (chỉ ghi trong đó)

**Trước khi chạy (PM):** kiểu hang đã chốt (T-164 C · Hầm ngục đuốc lửa, 2026-12-24) và đề bài đã sửa theo đó. Còn bắt buộc: chuẩn bị `.codex-tasks/ref/anh-C-tran-pet.png` và `.codex-tasks/ref/tran-pixel-C-khung.png` từ nhánh trận và **đọc lại ảnh pet trận** (nhánh có thể đã đổi; xem "Trước khi chạy" ở `docs/art/proposals/T-162-kham-pha-c/de-bai/README.md`). Khi pet trận lệch mô tả dưới đây thì theo ảnh trận.

**Lệnh chạy (đúng nguyên văn):**

```bash
scripts/codex/run.sh astra63 workspace-write docs/art/proposals/T-162-kham-pha-c/de-bai/03-pet-cu-bo-den.md T-162 docs/art/proposals/T-161-pixel-net/C-kham-pha.png .codex-tasks/ref/anh-C-tran-pet.png .codex-tasks/ref/tran-pixel-C-khung.png docs/art/ingame/T-152/cu-la-ban-di-khung.png docs/art/proposals/T-103-pet-pixel/b-bo-den.png docs/art/proposals/T-164-hang-dungeon/C-2-giua.png
```

## Mục tiêu

Làm lại tấm đi theo của **Cú La Bàn** (hiện là `owl_walk()` của `c-build.py`, chỉ một nét + nhún, viền tím) và vẽ mới **Bọ Đèn** (T-103 B: râu, cánh vạch, ba đôi chân, đèn đuôi), cùng **bóng chân** dùng chung. Cú La Bàn có thể dùng lại thân từ `owl_walk()` nếu hợp, nhưng phải có chu kỳ cánh và chân thật và hai vòng viền đôi.

**Cú tím trên hầm ngục tím:** sàn và vách quanh Cú nhiều chỗ là đá tím `#451c56` đến `#aa59a1` và phiến pháp trận `#863e88`, trùng họ VIOLET/IRIS của Cú. Vì thế bắt buộc: vòng BUTTER liền mạch, bụng kem (MILK/WHEAT/BUTTER) chiếm ít nhất một phần tư diện tích hình thấy được, kim la bàn SUN/AMBER và mép cánh AMBER/FLAME giữ nguyên; thử Cú trên nền N2 và N3 của tờ liên kết, thấy rõ ở 48 px. Bọ Đèn lục ngọc nổi hẳn trên sàn nâu ấm và tím, nhưng thử cả trên N4 gạch hồng (lục ngọc và hồng đất bù màu nhau, giữ).

Đọc `docs/art/PET-GUIDE.md` (mục 1 đến 3, 5, 6): đặc điểm chính ở nửa trên, màu chủ đạo của bốn pet cách xa nhau trên vòng
màu, chỉ phần có ý nghĩa gameplay mới phát sáng, silhouette tô đen thu còn 48 px vẫn phân biệt được bốn pet. **Pet đi theo
phải nhận ra là cùng con với pet trong trận** do nhánh `claude/project-thread-4tftww` vẽ (ảnh đính kèm `.codex-tasks/ref/anh-C-tran-pet.png`,
chép từ `docs/art/proposals/T-157-tran-1v1/vong-3/anh-C.png` của nhánh đó; trong trận pet đứng quay lưng/hơi nghiêng, ở đây là
dáng đi 3/4 nhìn từ trước-phải): cùng tỉ lệ đầu thân, cùng bảng màu chủ đạo, cùng đặc điểm chính. Khi hai nguồn (T-103 B, T-152) lệch ảnh trận về màu hay dáng thì **theo ảnh trận**. Chỉ lấy ý, không pixel nào bị chép nguyên.

## Khuôn và tệp giao

| Khóa (tệp) | Cỡ khung (w × h) | Điểm chân (ax, ay) | PNG | Màu chủ đạo |
|---|---|---|---|---|
| `cu-la-ban` | 39 × 44 | 19, 42 | 468 × 44 | tím VIOLET/IRIS, cánh VIOLET mép AMBER/FLAME (theo bản trận), kim la bàn vàng AMBER/SUN phát sáng, bụng kem |
| `bo-den` | 30 × 32 | 15, 29 | 360 × 32 | **theo bản trận** (`anh-C-tran-pet.png` và `tran-pixel-C-khung.png`): mũ đầu và cánh lục ngọc (MINT/GEM/JADE) là màu chủ đạo, mặt kem (BUTTER/MILK), đèn đuôi SUN/AMBER phát sáng; bụng ấm SAND/HONEY. Khi T-103 B lệch bản trận thì **theo bản trận**; không xanh dương |
| `bong` | 36 × 12 | 18, 6 | 72 × 12 | khung 0 bóng cỡ người (rx 16, ry 4), khung 1 bóng cỡ pet (rx 13, ry 3); `cols` 2, không clip |

`bong`: hai ô van đặc, bên trong INK, vành ngoài PLUM kẻ ô cờ (checkerboard) 1 texel (bản hiện có trong `chung/bong.png`: lõi `#0d0719`, vành `#27173f`, cỡ 36 × 12 chân 18, 6; giữ cỡ, đổi màu theo bảng C). Trên nền hố `#0d0918` và đá tím `#302146` bóng gần như chìm (tương phản INK 1,1 đến 1,3), chấp nhận vì chỗ đó vốn tối; trên sàn đá ấm `#6b383a` đến `#b06c62` (tương phản INK 1,7 đến 3,8) bóng phải thấy rõ. Vành ô cờ PLUM để vẫn thấy ranh bóng trên đá tím; alpha chỉ 0 hoặc 255; không viền BUTTER (bóng không có vòng sáng). **`bong` miễn kiểm viền BUTTER, điểm chân hàng đáy và silhouette 48 px** (các phép đo chung bên dưới chỉ áp cho Cú La Bàn và Bọ Đèn); điểm chân của `bong` là tâm ô van (18, 6). Khóa `bong` giữ tên cũ: renderer dùng khung 0 cho người, khung 1 cho pet.

| Clip (phải) | Khung | ms mỗi khung | Lặp |
|---|---|---|---|
| `dung-phai` | 0, 1 | 500, 300 | có |
| `di-phai` | 2, 3, 4, 5 | 150 | có |

Khung 6 đến 11 là ảnh lật ngang đúng từng texel của khung 0 đến 5; `dung-trai` = khung 6, 7; `di-trai` = khung 8, 9, 10, 11.
Code chỉ dùng `dung-`/`di-` với `phai`/`trai` (`petSheet()` yêu cầu có clip `di-phai`; pet đi theo không chạy riêng).

Mỗi tấm có 12 khung (6 hướng phải + 6 lật), `cols` 12. Khung 0 và 1 là hai tư thế đứng (đặc điểm chính **chuyển động** ngay
khi đứng: kim la bàn xoay một nấc và phát sáng nhịp, đầu nghiêng; Bọ Đèn: đèn đuôi nhấp nháy sáng hai mức, râu rung); khung 2 đến 5 là chu kỳ đi 4 khung (nảy nhẹ: thân lên xuống 1 đến 2 texel, chân hoặc cánh đổi
nhịp). Chiều cao hình (kể cả hai vòng viền, không tính nảy): **Cú La Bàn 38 đến 40 texel** (khung 44, chân hàng 42, chừa nảy 2 texel và mép trên 1 texel; khớp cỡ hình hiện có trong manifest, 39 × 40 texel hình + 4 texel nảy), **Bọ Đèn 20 đến 22 texel** (khung 32, chân hàng 29; không tính râu nhô và đèn đuôi sáng nếu nằm ngoài vẫn trong khung). Hero cao 54 texel; hai số trên là số tuyệt đối vừa khung, không dùng tỉ lệ. Các khung cùng cỡ, hình đặt theo điểm chân
(`ay` là mặt đất, các khung nảy giữ chân chạm đất hoặc nâng lên tối đa 2 texel).

Cú La Bàn: giữ khóa `cu-la-ban` (đã dùng trong `src/assets/pixel/chung/manifest.json`, hiện 39 × 44, chân 19, 42, 6 khung; thay tấm cũ, clip cũ `di-phai`/`dung-phai` vẫn có, thêm khung nên `cols` từ 6 lên 12). Atlas nhân vật bắt buộc có `cu-la-ban` (`ACTOR_SHEETS` trong `room-atlas.ts`). Bọ Đèn: khóa `bo-den` (đúng `speciesId` của `src/core/data/species.ts`; `petSheet()` tìm tấm trùng `speciesId`). Bọ Đèn mượn (Diệp cho mượn) dùng chung hình.

## Khuôn kỹ thuật chung (hướng C · T-161, 480×270 texel, phóng ×4 ra 1920×1080, **kiểu hang đã chốt T-164 C · Hầm ngục đuốc lửa, 2026-12-24**)

Kiểu hang đã chốt, không còn hỏi lại (`docs/art/CHOSEN.md`, dòng `T-164-hang-dungeon`; người dùng chọn 14:48 giờ VN 2026-12-24). Cỡ khung và điểm chân dưới đây
đối chiếu với `src/assets/pixel/*/manifest.json` sau khi T-164 gộp (PR 8, `034d96e`), **không phải** bản trước đó.

### Nền hang mà hình phải đọc rõ

Hang Rễ Gai nay là hầm ngục gạch đá, đuốc cháy trên tường. Ảnh đọc để biết nền (chỉ để xem nền, không chép hình): `docs/art/proposals/T-164-hang-dungeon/C-ca-phong.png`
(Cửa Rễ cả phòng, 768×832, 1x), `docs/art/proposals/T-164-hang-dungeon/C-2-giua.png` (khung 480×270), và Lòng Rễ trong game `docs/art/ingame/T-153/long-re-1x.png`,
`docs/art/ingame/T-153/long-re-nhan.png`, `docs/art/ingame/T-153/game-long-re.png`. **Trong các ảnh Lòng Rễ, boss, kén Nhạn, người và pet là hình ghép tạm cũ:
chỉ học nền quanh chúng, không học nét của chúng.**

- Nền gồm: tường gạch sa thạch hồng đất; sàn đá cuội nâu ấm dưới đuốc; vùng đá tím sẫm và hố gần đen xa đuốc; phiến lát tím có vòng tinh thể hồng ở ổ boss; rễ nâu lớn có gai hồng đâm xuyên tường gạch; tinh thể hồng; đuốc cháy ngọn cam vàng.
- **Ánh sáng nướng sẵn vào ảnh nền** (`ham_nguc.py`: ánh ấm, hồng, ngọc dời bậc sáng; độ sáng nền `AMBIENT = -1,2` tức tối, các vũng sáng bán kính khoảng 60 đến 250 texel quanh đuốc, chậu lửa và vòng tinh thể (`S.lights` của từng phòng)). Đã đọc `src/render/pixel/RoomView2D.ts` (bản gộp T-164): renderer **không phủ lớp tối, lớp màu hay ánh đuốc nào lên sprite**,
  chỉ có `globalAlpha` khi vật che người bị mờ, và đuốc là sprite lửa vẽ chồng. Vậy sprite hiện nguyên màu trong PNG ở mọi chỗ trong phòng, vũng sáng lẫn vùng tối.
- **Quy tắc ánh sáng của sprite (chống nhuộm hai lần):** hình vẽ ở **ánh sáng trung tính ấm cố định**, đúng các bậc màu của bảng C, **không nhuộm thêm ấm, hồng hay tối đi** (không dịch cam, không giảm sáng cho "hợp hang tối"). Lý do: game không nhuộm lại, nên màu nào vẽ vào PNG là màu người chơi thấy; hình sáng hơn vùng tối xung quanh là chủ ý để đọc rõ.
  Ánh đuốc chỉ được thêm bằng **"lửa phản chiếu"**: tối đa vài cụm 1 đến 3 texel PEACH `#ffab6c`, AMBER `#ffb525` hoặc WHEAT `#ffdc98` ở **mặt hướng lên** (đỉnh mũ, vai, đỉnh tóc, đỉnh vỏ hoặc tán), vì đuốc ở tường bắc và trụ đuốc cao. **Không hướng trái hay phải**, để bản lật gương vẫn đúng hướng sáng. Phần khuất (gầm áo, bụng, dưới cánh) dùng bậc tối của bảng C là PLUM, GRAPE, BARK (không dùng đen thuần, không dùng bậc tối hơn INK).

### Bảng màu (đã tra từ mã nguồn)

**Màu cảnh hang T-164 C** (chỉ để tham chiếu độ sáng và sắc, **sprite không dùng các mã này**, trừ 4 mã NGOC bên dưới). Lấy từ `RAMPS` trong `scripts/pixel/ham_nguc.py` (trùng `docs/art/proposals/T-164-hang-dungeon/kit.py` và `c_ham.py`; mỗi dải 8 bậc từ tối đến sáng):

| Dải | 8 bậc (tối → sáng) | Dùng trong cảnh |
|---|---|---|
| gạch | `1c1230 35203f 56304a 7f4752 a8665a cf8f62 eebb7c ffe6ac` | tường gạch sa thạch |
| phiến | `241637 40284f 614060 87586a ad7770 d09b7c ecc494 ffe8bc` | phiến lát hồng đất |
| tim | `140c25 291a3f 43295e 60407c 805a98 a57db6 cda8d6 f0d8f0` | đá tím, phiến pháp trận |
| da | `0d0918 1b1230 302146 4a345c 684d74 8c6c8e b897ae e6cfd6` | đá hầm sẫm, hố tối |
| re | `150b1e 2b172f 49273f 6c3b47 91564e b87c5b dda873 f8d79b` | rễ lớn, gỗ |
| dat | `1e122b 392237 583641 7c4e48 a16e52 c79464 e5bb80 fce4ac` | đất |
| la | `241140 42205f 682f88 9044ab b862c8 da8adf f2b8ee ffe4fa` | lá tím |
| san | `33112f 5e1a3d 902a49 c44550 ee6a58 ff9a6c ffc88c fff0c0` | lá san hô |
| reu | `12202a 1c3934 2d583a 4b7e3c 79a73f a9cb4e d8e86e f8f8b2` | rêu |
| nuoc | `0f2636 13474c 17705f 209b76 3cc48e 78e4ae baf7cf f4fff0` | nước ngọc |
| vang | `2b1526 562829 8b4b29 c27b2b eaae3a ffd75c fff0a0 fffce0` | đồng vàng, chân đuốc |
| vai | `280d26 4f1431 7c1d39 ad2c40 d74b4b f27b60 ffb18a ffe2c2` | vải đỏ |
| ngoc | `380a36 6c1250 a61b6a dc2f88 ff5aa5 ff92c4 ffc8e0 fff4fb` | tinh thể hồng |
| nam | `2f1233 5c2045 97324c d2503f f7803e ffad4e ffd873 fff6c4` | nấm cam |
| xuong | `2a1c38 4a3650 74586a a08182 c8aa9a e6d0b4 f8ecd0 fffdf0` | xương, sứ |

Lửa đuốc (`FLAME` trong `ham_nguc.py`, 8 khung): `#8f1f3c #d9402f #ff7a2a #ffb838 #ffe873 #fffbe0`; tàn lửa bay `#ffb838`, `#ff7a2a`.

**Màu nền thật sau khi ánh sáng nướng vào** (đếm trong `src/assets/pixel/cua-re/nen.png` và `long-re/nen.png`, 106 và 80 màu; đây là các nền mà hình phải tách ra):
hố tối `#0d0918` (19% diện tích Lòng Rễ), `#291526`, `#140b15`, `#100a16`, `#302146`, `#1b1230`, `#4a345c`; đá cuội và gạch ấm `#492630` `#6b383a` `#8c504b` `#b06c62` `#d3958b` `#f5cdc1`;
phiến pháp trận tím `#451c56` `#662a70` `#863e88` `#aa59a1` `#ce85bb` `#f2c3dd`; vòng tinh thể `#a61b6a` `#dc2f88`; điểm sáng `#ff5aa5`.

**Bảng màu của hình (44 màu = họ C 40 + NGOC 4), không màu thứ 45.** Họ C lấy đúng mã từ `docs/art/proposals/T-161-pixel-net/c-build.py`:
- Tím: INK `#291f3d` · PLUM `#432944` · GRAPE `#55316c` · VIOLET `#714194` · IRIS `#9360c1` · LILAC `#b68aed` · MAUVE `#edb6ec` · SILVER `#a8cde0`
- Nâu và kem: BARK `#603441` · WOOD `#885047` · CLAY `#ad6950` · HONEY `#d69861` · SAND `#ebba78` · WHEAT `#ffdc98` · BUTTER `#fff0be` · MILK `#fffdf0`
- Đỏ cam vàng: WINE `#9f3750` · RUST `#d0493c` · FLAME `#f67436` · PEACH `#ffab6c` · PINK `#ff7179` · BLUSH `#ffb6a1` · AMBER `#ffb525` · SUN `#ffe454`
- Lục: FIR `#153e40` · PINE `#205942` · TEAL `#2b7950` · LEAF `#50963d` · MOSS `#80b533` · GRASS `#acd941` · LIME `#d7ed5b` · BUD `#f6f89f`
- Lục ngọc và nhạt: JADE `#118579` · GEM `#2cc498` · MINT `#80e9bc` · ICE `#c7ffe1` · MIST `#83c38c` · SAGE `#b3db91` · FOG `#e1f3bb` · SKY `#ffefca`
- **NGOC (mới, 4 màu, cùng sắc với tinh thể hồng của hang):** NGOC1 `#a61b6a` · NGOC2 `#dc2f88` · NGOC3 `#ff5aa5` · NGOC4 `#ff92c4`. **Chỉ dùng cho gai tinh thể, lõi phát sáng và gai rễ của boss, quái Nhiễm Gai và kén Nhạn**, để hình cùng họ với tinh thể trong hang. Không dùng cho người, pet đi theo hay Nhạn đã cứu.

Phân vai màu cho mọi hình:

| Vai | Màu | Ghi chú |
|---|---|---|
| Viền trong (mực) | INK `#291f3d`; vùng sáng ấm BARK `#603441`, vùng hồng WINE `#9f3750` và NGOC1, vùng lục ngọc FIR `#153e40` (theo bảng `rims` của `sprite()` trong `c-build.py`) | 1 texel, bao cả khe hở bên trong |
| Viền sáng ngoài cùng | BUTTER `#fff0be` | 1 texel, bao quanh viền mực |
| Da | BLUSH `#ffb6a1` (sáng), PEACH `#ffab6c`, SAND `#ebba78` (vừa), HONEY `#d69861` và CLAY `#ad6950` (bóng) | không dùng NGOC cho da |
| Tóc, rễ, gỗ | BARK, WOOD `#885047`, CLAY, HONEY, SAND; tóc bạc của Nhạn: MILK, SKY, MAUVE, LILAC | cùng sắc với dải `re` của cảnh |
| Áo (Nhà Chinh Phục) | WINE, RUST, FLAME, PEACH; vạt sáng AMBER | giữ nhận diện `walker()` |
| Lửa phản chiếu | PEACH, AMBER, WHEAT (và SUN cho điểm sáng nhất) | quy tắc ở mục Ánh sáng |
| Phát sáng chức năng | SUN, AMBER (kim la bàn, đèn đuôi), ICE, MILK (giọt mưa), NGOC2 đến NGOC4 (lõi boss); mắt và đèn quái Nhiễm Gai dùng SUN/AMBER lõi MILK, quầng NGOC/MAUVE | chỉ phần có ý nghĩa gameplay |

**Phép đo xanh dương (giữ quy tắc đã sửa).** Hue theo `colorsys.rgb_to_hsv` nhân 360; chỉ đếm texel hue từ 190 đến 250 độ **và** độ bão hòa > 0,2. Đo lại cho 44 màu trên (đã chạy bằng `colorsys`, 2026-12-25):
chỉ **SILVER `#a8cde0` (hue 200°, s 0,25) bị đếm** (đúng chỗ dự định, là màu điểm sáng nhỏ), tổng không quá 3% texel mờ đục của mỗi tấm. Không màu bắt buộc nào bị đếm nhầm:
INK 260° (s 0,49) và LILAC 267° (s 0,42) nằm trên 250°; FIR 183° (s 0,67) và JADE 174° (s 0,87) nằm dưới 190°, kể cả GEM 163°, MINT 153°, ICE 143°; bốn NGOC hue 326 đến 333°.
Các dải cảnh `reu` (`#12202a`, 205°, s 0,57) và `nuoc` (`#0f2636`, 205°, s 0,72) có bậc tối nhất bị đếm, nhưng sprite không dùng hai dải đó. Không được đổi màu viền INK để qua phép đo.

### Viền, tương phản và bóng chân

- **Viền đôi giữ nguyên, vì đo trên nền mới vẫn cần cả hai vòng.** Tương phản độ sáng (WCAG, tính bằng công thức chuẩn) của INK `#291f3d` và BUTTER `#fff0be` với các nền đại diện:

  | Nền | `0d0918` | `302146` | `4a345c` | `6b383a` | `8c504b` | `b06c62` | `d3958b` | `f5cdc1` | `863e88` | `aa59a1` | `ce85bb` | `dc2f88` |
  |---|---|---|---|---|---|---|---|---|---|---|---|---|
  | INK | 1,3 | 1,1 | 1,4 | 1,7 | 2,5 | 3,8 | 6,2 | 10,6 | 2,3 | 3,4 | 5,7 | 3,5 |
  | BUTTER | 17,3 | 12,9 | 9,5 | 8,2 | 5,5 | 3,6 | 2,2 | 1,3 | 6,0 | 4,0 | 2,4 | 3,8 |

  Vùng tối và đá tím chỉ có BUTTER tách được hình (INK gần như chìm); tường gạch sáng `#d3958b` và `#f5cdc1` chỉ có INK tách được. Hai vòng bù nhau; **nghiệm thu: với mỗi nền ở bảng, tương phản cao hơn trong hai vòng phải từ 3,0 trở lên** (mức thấp nhất thực đo là 3,8 ở `#b06c62` và `#dc2f88`).
  Viền (1) mực 1 texel bao quanh hình, kể cả khe hở bên trong, theo hàm `sprite()` của `c-build.py`; (2) **một vòng BUTTER 1 texel ngoài cùng** (như `outline_rim` của `scripts/pixel/phong_ve.py` nhưng BUTTER, không dùng màu tím). Cả hai vòng nằm TRONG cỡ khung. Không thêm viền thứ ba, không vòng sáng bằng màu nền hang.
- **Bóng chân riêng cho người và pet đi theo:** đừng vẽ bóng trong sprite; game vẽ bóng bằng tấm `bong` ngay dưới điểm chân, trước mọi vật dựng đứng. Chân đặt đúng điểm chân của khung. Sàn hầm ngục đã có bóng đổ ở chân tường nhưng không có bóng dưới chân người, nên vẫn cần `bong`.
- **Vật thể trên bản đồ** (boss, ổ tàn, quái Nhiễm Gai, kén Nhạn, Nhạn đã cứu) renderer **không vẽ `bong`** cho chúng (chỉ người và pet có). Hình không vẽ bóng rời; phần gốc trải dưới điểm chân (rễ, ổ, mảnh vỡ) là một phần của khối vật và đã nằm trong đề bài từng hình.

### Tờ liên kết (contact sheet) dùng năm nền lấy từ chính cảnh T-164 C

Tờ liên kết dùng năm mảnh nền cắt từ ảnh T-164 C đã xuất vào atlas (cùng cảnh với ảnh T-164 C ở `docs/art/proposals/T-164-hang-dungeon/`; xuất bởi `scripts/pixel/ham_nguc.py`). Cắt 1x, đúng hình chữ nhật, tô lát (lặp) cho đủ ô hình, rồi phóng ×4 nearest:

| Nền | Tệp | Hình chữ nhật `(x0, y0, x1, y1)` texel | Là nền của |
|---|---|---|---|
| N1 đá cuội ấm dưới đuốc | `src/assets/pixel/long-re/nen.png` | `(104, 630, 200, 694)` | người, pet đi lại trên sàn sáng |
| N2 đá cuội tím tối | `src/assets/pixel/long-re/nen.png` | `(290, 600, 378, 664)` | người, pet vùng khuất đuốc |
| N3 phiến pháp trận tím | `src/assets/pixel/long-re/nen.png` | `(350, 395, 446, 459)` | boss Mẹ Rễ Ngược, pet trong phòng boss |
| N4 tường gạch hồng đất | `src/assets/pixel/long-re/vach-re-sau.png` | `(332, 88, 428, 136)` | kén Nhạn, Nhạn đã cứu, người sát vách |
| N5 hố tối gần đen | `src/assets/pixel/long-re/nen.png` | `(96, 262, 192, 326)` | mọi hình ở chỗ tối nhất |

Mỗi hàng của tờ (một clip hoặc một hình) lặp trên cả năm nền cạnh nhau. Tờ vẫn chứa mọi khung, mỗi hàng một clip. Đặt bóng `bong` (nếu có trong `src/assets/pixel/chung/bong.png`) dưới người và pet để thấy cả bóng.

### Việc, lưới texel, cách làm

- **Việc chỉ vẽ nhân vật và vật thể** (sprite). Không vẽ sàn, vách, rễ vách, gai cửa, trụ, gờ, bậc, Đài Lửa, Lõi Gai, cảnh phòng, đuốc, VFX hay bản đồ ngoài trời (cảnh T-164 đã có). Ngoài phạm vi thì không ghi.
- **Lưới texel:** ảnh gốc 1x; một texel = một điểm ảnh. Không khử răng cưa, không nửa trong suốt (alpha chỉ 0 hoặc 255),
  không làm mờ, không xoay hay co giãn lẻ. Nền trong suốt. Phóng ×4 nearest ra ảnh xem phải khớp từng điểm với 1x.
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
5. `xem/<khóa>-to.png`: tờ liên kết (contact sheet) trên **năm nền N1 đến N5 lấy từ ảnh T-164 C** (bảng ở mục trên), mọi khung xếp lưới, mỗi hàng một clip, phóng ×4. Cạnh dài dưới 1600 px (chia mảnh nếu cần).
6. `kiem.py`: đo nghiệm thu (bên dưới), in bảng đạt/không đạt và thoát mã khác 0 nếu hỏng. Ghi `bao-cao.txt`.
7. `README.md` ngắn: danh sách tệp, bảng số đo, điểm khác sinh vật nổi tiếng gần giống nhất, việc chưa làm được.

### Nghiệm thu đo được (`kiem.py` phải kiểm đủ)

- Kích thước mỗi PNG đúng bằng `w × cols`, `h` của đề bài; mọi khung bằng nhau.
- Chỉ có alpha 0 hoặc 255; mọi texel mờ đục nằm trong bảng **44 màu** (họ C 40 + NGOC 4); đếm số màu dùng mỗi tấm (không quá 44). Tấm không phải boss, quái Nhiễm Gai hay kén Nhạn không được có màu NGOC nào.
- Xanh dương: chỉ đếm texel hue 190 đến 250 độ và độ bão hòa > 0,2 (`colorsys.rgb_to_hsv`; SILVER `#a8cde0` hue 200° bị đếm; INK `#291f3d` hue 260° và LILAC hue 267° nằm ngoài, KHÔNG đếm; FIR 183° và JADE 174° nằm dưới 190°, KHÔNG đếm). Số đó không quá 3% texel mờ đục. Không được đổi màu viền INK để qua phép đo này.
- **Tương phản trên nền hang:** với mỗi màu trong 12 nền đại diện của bảng "Viền, tương phản" ở trên, `max(tương phản INK, tương phản BUTTER) ≥ 3,0`. Kiểm bằng công thức WCAG trong `kiem.py` và ghi bảng vào `bao-cao.txt`.
- **Không nhuộm hai lần:** mọi texel mờ đục là một trong 44 màu bảng (không có bậc nhuộm ấm, hồng hay tối của dải cảnh T-164); không đếm theo màu (PEACH, AMBER, WHEAT cũng là màu chủ đạo của nhiều hình, nên không đặt ngưỡng %); "lửa phản chiếu" chỉ là cụm 1 đến 3 texel PEACH/AMBER/WHEAT nằm trên mép trên của một mảng màu khác (texel ngay dưới không cùng màu), và kiểm bằng mắt trên ảnh x4 chứ `kiem.py` không đòi ngưỡng này; `kiem.py` chỉ kiểm bảng 44 màu và không có bậc nhuộm cảnh.
- Phóng ×4 nearest của 1x trùng từng điểm với `xem/<khóa>-x4.png` (hoặc từng mảnh `-x4-<n>.png` khi chia; so mảnh với vùng cột tương ứng).
- Điểm chân: ở khung 0 (đứng), chân (đế giày hoặc chạm đất) nằm đúng `(ax, ay)` của đề bài, hàng texel đáy mờ đục ở `ay`
  hoặc `ay + 1`; các khung khác không thấp hơn `ay + 1` (khung nảy được nâng lên); trục thân lệch tối đa 2 texel so với `ax`.
  Vật thể có ghi ngoại lệ trong đề bài (ổ rễ, kén Nhạn, có phần trải dưới điểm chân) thì kiểm theo ngoại lệ đó.
- Hình (kể cả hai vòng viền) nằm trọn trong khung và chừa ít nhất 1 texel trong suốt ở mép trên và hai mép bên (mép dưới theo điểm chân).
- Vòng viền: mọi texel mờ đục có hàng xóm trong suốt là BUTTER; viền mực INK/BARK/WINE/FIR/NGOC1 ngay trong vòng sáng. Kiểm bằng đếm.
- Silhouette: tô đen toàn hình, thu còn 48 px chiều cao vẫn nhận ra (ghi ảnh thu nhỏ vào `xem/`).
- Chạy lại `build.py` ra trùng byte (băm SHA-256 hai lần).
- Nhịp và khung: số khung, tên clip, ms đúng đề bài (kiểm trên `manifest-manh.json`).
