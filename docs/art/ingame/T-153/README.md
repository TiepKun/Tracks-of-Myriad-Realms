# T-153 · Phòng pixel 2D của Hang Rễ Gai

**Từ T-164 (2026-12-24):** cảnh vật năm phòng vẽ theo kiểu "C · Hầm ngục đuốc lửa" (`scripts/pixel/ham_nguc.py`, đề xuất ở
`docs/art/proposals/T-164-hang-dungeon/`). Ảnh trong thư mục này đã chụp lại theo cảnh mới, trừ `nam-phong.png`, `so-sanh.png`,
`truoc-sau.png`, `phong-mau-di.gif` (giữ làm mốc cảnh cũ). Các mục "ghép tạm" bên dưới về sàn, vách, gốc rễ, trụ, gờ đá và bậc đã
hết hiệu lực; phần còn chờ T-162 là người, pet, Đài Lửa, Lõi Gai, ổ boss, Nhạn và Hạt Mưa.

Năm phòng đã nối vào game chính (mục "Bước 2 · Nối vào game chính"): ảnh `game-*.png` và `game-vao-hang.gif` chụp từ
game thật. Các ảnh còn lại chụp từ trang `phong-mau.html?phong=<phòng>` trên bản production (Canvas 2D, khung 480×270 texel, ×4 ở 1920×1080,
không làm mịn). Dữ liệu là vùng thật của từng phòng (`src/core/data/regions/hang-re-gai.ts`): vật cản, cổng, điểm xuất
hiện, gờ đá, vật tương tác. Trạng thái phòng (gai cửa, trận đã thắng, Đài đã thắp, cờ) lấy theo luật hang của core qua
`roomStateOf` (`src/game/room-state.ts`), lời gợi ý lấy từ `findInteractable` của game chính.

## Bước 2 · Nối vào game chính

Người dùng duyệt phòng mẫu lúc 10:35: "1 xong đợi gpt thì chỉnh 2" (1 = làm bốn phòng còn lại và nối vào game). Vào một
phòng Hang Rễ Gai thì cảnh vẽ bằng pixel 2D (RoomView2D) thay cho RegionScene 3D; ra hang (về Lối Rễ, "Về cửa hang",
thua về Trạm) thì về cảnh 3D như cũ. Luật không đổi, bản lưu không đổi (không thêm trường, không đổi phiên bản).

### Ảnh trong game thật (1920×1080, HUD DOM thật, mỗi texel 4 × 4 điểm ảnh)

| Tệp | Nội dung |
|---|---|
| `game-cua-re.png` | Cửa Rễ: đứng trước cửa bắc còn gai, gợi ý "Cửa gai còn đóng. Hãy phá gai trong phòng này trước.", Cú La Bàn đi theo. |
| `game-loi-gai.png` | Lõi Gai: Đài Lửa Tinh 1 đã thắp (góc dưới trái), Lõi Gai giữa phòng, gợi ý "E · Tiếp cận". |
| `game-hanh-lang-gai.png` | Hành Lang Gai: giữa bốn trụ rễ, ba ổ quái ở điểm gặp, gợi ý "E · Tiếp cận". |
| `game-them-re.png` | Thềm Rễ: bậc Ốc đã dựng, Nhà Chinh Phục trên mặt Gờ Đá (cao 0,9 m), Cú đứng sát mép nam mặt gờ (chân vẽ trên đầu bậc, không bị bậc che: sửa theo review bước 2), gợi ý "E · Nhặt Hạt Mưa". |
| `game-long-re.png` | Lòng Rễ: trước vách rễ sau, Nhạn bị rễ trói (góc trên phải), ngọn ổ rễ của Mẹ Rễ Ngược ở mép dưới. |
| `game-vao-hang.gif` | 16 khung, 960×540 (ảnh 1920×1080 thu ×1/2 nearest), 0,6 MB: Lối Rễ 3D đi tới Khe Gai ("E · Vào Hang Rễ Gai"), E, Cửa Rễ 2D (toast Nhạn), đi tới điểm gặp ("E · Tiếp cận"). |

Ảnh do ca e2e `tests/e2e/t153-game-hang.e2e.ts` chụp bằng `page.screenshot` (có HUD, toast, gợi ý). Đã xem từng ảnh.

### Cách nối

- **`src/pixel-hang.ts`** (tầng main, như `main.ts`: được nối render và game): bộ điều khiển `PixelHang`.
  - Tạo `canvas.dc-hang2d` ngay sau canvas WebGL `#game` và trước `#ui` (cùng `position: fixed; inset: 0`), nên canvas 2D
    phủ đúng chỗ cảnh, còn HUD, toast, gợi ý, menu Đài, Đội, Tủ đồ, bản đồ (DOM trong `#ui`) vẫn nằm trên.
  - `enter(def, facing)`: `main.ts` gọi cuối `loadRegion`. Vùng là phòng hang (`isCaveRoom`, dữ liệu dungeon) và có atlas
    (`pixelRoomAtlas`) thì hiện canvas 2D, `renderer.drawing = false`; vùng khác thì ẩn canvas, `drawing = true`.
  - **Một renderer vẽ tại một thời điểm:** `Renderer.drawing = false` bỏ lượt vẽ WebGL nhưng vòng requestAnimationFrame
    vẫn chạy các tick của `main.ts`, nên luật đi lại, pet đi theo, gợi ý E, lệnh, chuyển phòng, trận, bản lưu chạy nguyên.
    `PixelHang` đăng một tick sau tick của main, dựng `RoomFrame` từ kết quả của main và vẽ RoomView2D. `Renderer.drawn`
    đếm khung WebGL (đầu dò e2e thấy WebGL dừng).
  - **Trận:** trận ba ô hiện tại dựng sân 3D trên vùng (`BattleStage`), nên lúc sân trận mở thì canvas 2D ẩn và WebGL vẽ
    lại (cảnh 3D của phòng làm nền sân), đóng sân thì về 2D. Màn trận không sửa. Nhánh trận 1v1 (`DuelScreen`, sân 2D phủ
    kín) dừng hẳn vòng Renderer lúc trận mở rồi chạy lại; cờ `drawing` vẫn giữ nên trong hang vẫn chỉ vẽ 2D.
  - **Nạp theo vùng:** vào phòng hang đầu tiên thì nạp ảnh của phòng đó, rồi nạp nền các phòng còn lại (khoảng 1 MB cả
    năm phòng), nên qua cửa vẽ ngay khung đầu. Ảnh đệm theo tệp: tấm chung (`chung/*`) nạp một lần cho cả năm phòng; mặt
    nạ đục đệm theo ảnh nên vào lại phòng không đọc lại điểm ảnh. Đang nạp thì nền tối, không vẽ WebGL. Ra khỏi hang (về
    Lối Rễ) thì bỏ ảnh đã nạp; ảnh đang nạp dở cũng bị bỏ qua nhờ số đếm thế hệ, vào lại hang thì nạp lại.
  - **Lỗi thì rơi về 3D, game chạy tiếp:** manifest sai (một phòng: bỏ phòng đó; atlas `chung/` sai: bỏ cả năm phòng,
    `atlasCatalog`, không ném lỗi lúc nạp module), thiếu tệp, ảnh hỏng, lỗi dựng hay vẽ (`enter`, nạp, khung đầu, tick,
    đổi cỡ) đều ghi `console.error` và phòng đó vẽ bằng 3D, luật không đổi. Lần vào sau thử lại.
  - Cỡ canvas theo `devicePixelContentBoxSize` như trang thử; đổi cỡ thì vẽ lại ngay khung cuối.
  - Tên phòng đã có ở HUD DOM (góc trên trái), nên game không vẽ bảng tên pixel của atlas (`render(..., { namePlate: false })`).
- **`src/game/pixel-room-mode.ts`** (tầng game, không DOM, không engine): `PixelRoomFrames.next(input, dtMs)` nhận chỗ
  đứng `pos` và `heroY` của main (sau `stepHero` và làm mượt độ cao), phím đang giữ (khi đi lại được), Shift, pet đi theo
  (vị trí trên `FollowTrail`, độ cao, loài), trạng thái bền; trả `RoomFrame`: dáng theo quãng đã đi thật, hướng nhìn theo
  phím (đẩy vào vách vẫn quay mặt), pet quay khi đi ngang rõ, đồng hồ khung, `roomStateOf` (tính lại khi trạng thái bền
  đổi), `heroLook` (thân, bộ đang mặc), `petSpecies`. Test: `tests/game/pixel-room-mode.test.ts`.
- **`main.ts`** (15 dòng thêm, 2 dòng sửa): import; khởi tạo `PixelHang` ngay sau tick chính với các getter (`pos`,
  `heroY`, phím, `!uiBlocking && !stage`, `stage !== null`, pet đi theo, trạng thái bền); `hang.enter(def, sp?.facing ?? 0)`
  cuối `loadRegion`; phím theo màn hình đổi sang hướng thế giới bằng `hang.inputYaw(rig.yaw)` (phòng 2D yaw 0: W là bắc,
  D là đông; ngoài hang yaw camera 45°); khi canvas 2D đang hiện thì bỏ dò vật che 3D (`fader.update`, raycast) vì
  WebGL không vẽ. Không chạm các đoạn nhánh trận sửa (openBattle/onDone, E mở trận, đầu dò `stage`).
- **Cờ `?hang3d=1`** (không cần `?e2e=1`): phòng hang vẽ lại bằng cảnh 3D cũ, phím theo camera 3D. Dùng để so sánh hoặc
  khi cảnh 2D lỗi.
- **Đầu dò e2e** `window.__dcvgHang()` (chỉ khi `?e2e=1`): `active`, `shown`, `ready`, `inputYaw`, `frames` (khung 2D),
  `glFrames`, `glDrawing`, `view`, `canvas`, `room` (gai cửa, trận đã thắng, Đài đã thắp), `info` (thứ tự vẽ, vật đang mờ,
  clip Đài, tấm người và pet), `error`, `atlasErrors` (atlas bị bỏ vì manifest sai), `images` (`cached`: ảnh đang giữ
  theo tệp, `started`: số ảnh đã bắt đầu nạp). `tests/e2e/helpers.ts` gộp vào `probe().hang`; `walkTo` chọn tổ hợp phím theo
  `hang.inputYaw`, nên các ca hang cũ (t137, t138, t140, t154, t160) vẫn đi bằng phím thật mà không đổi ca nào.

### Ghép tạm và còn thiếu trong game, chờ T-162

Thêm vào danh sách "Ghép tạm, chờ T-162" bên dưới (T-162 thay bằng PNG và manifest, không sửa code). Người chơi **thấy
rõ** ba chỗ sau khi vào hang, nên cần nói thẳng khi trình người dùng:

1. Chọn Nhà Chinh Phục nữ (hay mặc bộ khác) thì trong hang vẫn thấy hình nam mặc đồ mặc định.
2. Pet đi theo là Nấm Ô, Ốc Bậc Thang hay Bọ Đèn thì trong hang không thấy pet (chỉ Cú La Bàn có hình). Tuyến chính
   cho Ốc đi theo ở Thềm Rễ để dựng bậc, nên ở đó thường không thấy pet.
3. Không có hiệu ứng chiêu ngoài trận trong hang (Dựng Bậc của Ốc, thuần hóa): bậc hiện ra ngay theo cờ.

Chi tiết:

- **Pet đi theo chưa có hình 2D:** atlas `chung/` mới có Cú La Bàn. Nấm Ô, Ốc Bậc Thang, Bọ Đèn đi theo thì luật vẫn chạy
  (vệt đi theo, Dựng Bậc của Ốc ở Thềm Rễ) nhưng cảnh 2D không vẽ pet. T-162 thêm tấm tên đúng id loài (`nam-o`,
  `oc-bac-thang`, `bo-den`) có clip `dung-/di-phai|trai` vào `src/assets/pixel/chung/manifest.json` là hiện. Không phóng
  ảnh pet 12×12 của UI (T-103 B) vì lệch lưới texel (như hình Nhạn T-093 B ở bước 2).
- **Nhà Chinh Phục nữ và trang phục:** atlas mới có một tấm `nguoi` (nét `walker()` của C), nên thân nữ và bộ Nón Tán
  Rừng, Trùm Rễ Đêm trong hang vẫn vẽ bằng tấm đó. Renderer đã chọn `nguoi-<thân>-<bộ>`, rồi `nguoi-<thân>`, rồi `nguoi`
  nếu atlas có (ví dụ `nguoi-nu-trum-re-dem`).
- **Hiệu ứng chiêu ngoài trận** (dải 3D `VfxLayer`, ví dụ Dựng Bậc của Ốc) không hiện trong phòng 2D; bậc đá vẫn hiện
  theo cờ.
- **Bảng tên phòng pixel:** game dùng HUD DOM; bảng tên pixel của atlas chỉ còn ở trang thử.
- Trận ba ô trong hang vẫn vẽ sân 3D trên cảnh 3D của phòng (tới khi gộp trận 1v1 pixel).

## Bước 2 · Bốn phòng còn lại (người dùng duyệt phòng mẫu lúc 10:35: "1 xong đợi gpt thì chỉnh 2")

`nam-phong.png`: năm phòng cạnh nhau (bản 1x, lưới 3 × 2 phóng ×2; ô cuối là Nhạn bị rễ trói ở Lòng Rễ).

### Ảnh

| Tệp | Nội dung |
|---|---|
| `loi-gai.png`, `loi-gai-1x.png` | Lõi Gai: Lõi Gai (lồng rễ ôm cụm tinh thể, tim ngọc) giữa phòng, gân gai hồng lan khắp sàn. Bản 1x phóng ×4 nearest ra đúng ảnh lớn (e2e kiểm, lệch 0). |
| `loi-gai-dai.png` | `?dai=1`: Đài Lửa Tinh 1 đang cháy (khung T-149 C), ánh lửa hắt lên sàn. |
| `loi-gai-xong.png` | `?xong=1`: Lõi đã vỡ (gốc rễ cụt, mảnh tinh thể), gai cửa bắc tan. |
| `hanh-lang-gai.png`, `-1x.png` | Hành Lang Gai: hành lang hẹp 16 × 34 m, bốn trụ rễ xoắn, ba ổ quái ngang hành lang ở điểm gặp, ánh tím than. |
| `hanh-lang-gai-xong.png` | `?xong=1`: cửa bắc sang Thềm Rễ đã mở (gai tan). |
| `them-re.png`, `-1x.png` | Thềm Rễ: Gờ Đá phụ chưa có bậc (đá vụn dưới mép), ánh hổ phách ấm của phòng nghỉ. |
| `them-re-bac.png` | `?bac=1`: bậc Ốc dựng, Nhà Chinh Phục đứng trên mặt gờ cao 0,9 m cạnh Hạt Mưa. |
| `them-re-dai.png` | `?dai=1`: Đài Lửa Tinh 2 cháy giữa các phiến đá nghỉ. |
| `long-re.png`, `-1x.png` | Lòng Rễ: ổ rễ của Mẹ Rễ Ngược (tim thịt rễ đỏ) ở điểm gặp, khối vách rễ đông, ánh đỏ. |
| `long-re-nhan.png` | Nhạn bị rễ trói trước vách rễ sau lưng boss (chưa có cờ `nhan-duoc-cuu`). |
| `long-re-xong.png` | `?xong=1` (thắng boss, đặt cờ cứu): kén rễ tan, ổ rễ tàn. |

### Khác nhau giữa các phòng (M6, T-093 B)

| Phòng | Điểm nhấn | Màu |
|---|---|---|
| Cửa Rễ | Cổng đá, hai cột, Khe Gai ở mép nam, ổ Nấm Ô | Tím đá, ánh ấm từ Khe Gai |
| Lõi Gai | Lõi Gai giữa phòng, gân gai hồng, Đài Lửa 1 | Hồng tinh thể đậm nhất hang, Đài là điểm ấm duy nhất |
| Hành Lang Gai | Hành lang hẹp, bốn trụ rễ xoắn cao ~4 m, ba ổ quái | Sàn sâu tối hơn, ánh tím than (V của B) |
| Thềm Rễ | Gờ Đá phụ (mặt gờ sáng hơn sàn), phiến đá nghỉ, Đài Lửa 2 | Hổ phách ấm (D, R, M của B), ít gai nhất |
| Lòng Rễ | Không cửa đi tiếp; vách rễ lớn sau lưng boss, ổ rễ boss, Nhạn bị trói | Đỏ thịt rễ (D, RED, P của B, WINE của C), sàn tối nhất |

### Nguồn từng hình (bước 2)

Không dùng asset ngoài. Hình vẽ bằng hàm và bảng màu của Codex: `docs/art/proposals/T-161-pixel-net/b-build.py`, `c-build.py`
(như bước 1); khung Đài Lửa Tinh từ `docs/art/proposals/T-149-vfx-hang-gif/c-dai-lua-kich.png`, `c-dai-lua-chay.png`
(bộ C người dùng chọn; dải lưu ×4, mỗi ô 4×4 một màu nên thu về 1 texel không mất nét, script kiểm); bảng màu "Nhạn" từ
`docs/art/proposals/T-093-hang-re-gai/b-bang-mau.json` (B người dùng chọn). Nét dùng chung: `scripts/pixel/phong_ve.py`.

| Tệp (`src/assets/pixel/<phòng>/`) | Hình | Nguồn |
|---|---|---|
| `chung/nguoi.png`, `cu-la-ban.png`, `bong.png` | Nhà Chinh Phục, Cú La Bàn, bóng | Như bước 1, chuyển sang thư mục dùng chung (giống từng điểm ảnh). |
| `*/nen.png` | Sàn, vách bắc, vách hai bên, cửa bắc, ánh, chi tiết sàn | Như bước 1 (hàm của B, bố cục ghép tạm). Thêm bảng ánh `tim` (V0..V2), `am` (D, R, M), `do` (D, WINE, RED, P) ghép từ bảng B và C. Lòng Rễ không có cửa bắc, cột, dấu khắc. |
| `*/truoc.png` | Lối nam ở mép nam | Ghép tạm như bước 1 (Lòng Rễ: lấp lánh màu P). |
| `*/gai-cua.png` | Gai chặn cửa đi tiếp khi phòng chưa xong | Ghép tạm như bước 1. Có ở Lõi Gai, Hành Lang Gai; Thềm Rễ (không trận) và Lòng Rễ (không cửa) không có. |
| `*/vach-re-*.png` (khoi) | Khối vách rễ (vật cản hộp) | Ghép tạm như bước 1 (`root_block`). |
| `loi-gai/tinh-the.png` | Cụm tinh thể (vật cản tròn) | Codex nguyên: `crystals()` của B. |
| `*/dai-lua.png` | Đài Lửa Tinh: tắt (1 khung), kích (14 khung, 70 ms), cháy (12 khung, 90 ms, lặp) | Ghép tạm: chân đài = `stone_column()` B rút còn hai khối; lửa = khung T-149 C; khung tắt = khung đầu đổi màu lửa sang tro (bậc N của B). |
| `*/anh-lua-N.png` | Ánh lửa hắt lên sàn khi đã thắp | Ghép tạm: `reflected(fire=True)` của B áp lên bản sao ảnh nền, lấy phần khác. |
| `loi-gai/loi-gai.png`, `loi-gai-vo.png` | Lõi Gai (trước khi thắng), Lõi vỡ (sau khi thắng) | Ghép tạm: lồng `thorn()` ôm `crystals()` lớn, tim `gem()`; bản vỡ: `thorn(distant)` cụt, tinh thể nhỏ. |
| `loi-gai/nen.png` (gân) | Gân gai hồng lan từ Lõi | Ghép tạm: mẫu vết nứt của `grotto()` B tô bằng Q0..Q3, có nhánh. |
| `hanh-lang-gai/tru-re-tay.png`, `tru-re-dong.png` | Bốn trụ rễ (vật cản tròn r 1,3 m; hai tấm, trụ đông lật ngang) | Ghép tạm: ba rễ `thorn()` xoắn lên ~4 m, ngọn tỏa gai, `crystals()` ở chân. |
| `them-re/go-go-them-re.png` | Gờ Đá phụ 6 × 4 m cao 0,9 m | Ghép tạm: mặt trên `rock_floor()` đổi lên một bậc sáng, mặt nam `floor_face()`, `boulder()` ở góc, rễ vắt mặt tây. |
| `them-re/bac-go-them-re.png` | Hai bậc Ốc dựng (đúng `steps` của gờ, hiện khi có cờ `bac:hrg-them-re`) | Ghép tạm: khối bậc kiểu bậc cổng `gate()` B, vết nhớt hồng. |
| `them-re/da-vun-go-them-re.png` | Đá vụn dưới mép gờ (khi chưa có bậc) | Ghép tạm: `boulder()` chồng nhau, `sparkle()`. |
| `them-re/hat-them-re.png` | Hạt Mưa trên mặt gờ (khi có bậc, tới khi nhặt) | Ghép tạm: giọt `gem()` vàng ấm (màu đèn manh mối), `sparkle()`. |
| `them-re/nen.png` (phiến đá) | Phiến đá nghỉ quanh Đài | Ghép tạm: đa giác bậc N như mặt `boulder()`. |
| `long-re/vach-re-sau.png` | Vách rễ sau lưng boss (vật cản hộp 24 × 2 m) | Ghép tạm: khối tối, rễ `thorn()` lớn vươn lên vách bắc, rễ ngang `thorn(distant)`, gân thịt rễ đỏ, `crystals()`. |
| `long-re/o-me-re.png`, `o-me-re-tan.png` | Ổ rễ của Mẹ Rễ Ngược (trước khi thắng), ổ tàn (sau khi thắng) | Ghép tạm: rễ `thorn()` tỏa sát sàn và vòng gai vươn lên quanh tim `gem()` bảng thịt rễ; bản tàn: `thorn(distant)` cụt. |
| `long-re/ken-nhan.png` | Nhạn bị rễ trói (hiện tới khi có cờ `nhan-duoc-cuu`) | Ghép tạm: kén rễ `thorn()` quấn chéo, khe lộ áo choàng lục và băng tay vàng, tóc bạc búi cao (bảng "Nhạn" của T-093 B). Hình Nhạn T-093 B (20×26) nhỏ hơn lưới nhân vật T-161 (43×56) nên không dán, không phóng. |
| `*/bang-ten.png` | Bảng tên phòng | Codex nguyên như bước 1. Ghép tạm nhỏ: chữ `m` in đậm của font B dính thành khối, bảng tên dùng `m` 7 cột (chỉ "Thềm Rễ" có chữ này). |

### Ghép tạm, chờ T-162 (Codex vẽ lại khi có credit)

Khuôn như bước 1 (T-161: PNG nền trong suốt đúng lưới texel, cùng cỡ khung và điểm chân). T-162 thay hình bằng cách thay
PNG và `manifest.json` của từng thư mục, không sửa code (renderer đọc mọi thứ từ manifest).

- **Hình boss Mẹ Rễ Ngược trên bản đồ: chờ** (chưa có hình cỡ lưới T-161; phòng chỉ có ổ rễ ở điểm gặp).
- Nhạn: dáng bị trói thật (mặt, tay), dáng đứng sau khi được cứu.
- Mọi tấm ghi "ghép tạm" trong bảng trên và ở bước 1: Đài Lửa (chân đài), Lõi Gai và Lõi vỡ, trụ rễ, gờ đá, bậc, đá
  vụn, Hạt Mưa, vách rễ sau, ổ rễ, kén Nhạn, gai cửa, khối vách rễ, gốc rễ, bố cục sàn và vách, lối nam.
- Quái đứng ở điểm gặp của Cửa Rễ và Hành Lang Gai (hiện chỉ có ổ tinh thể trên sàn).

### Dựng tổng quát

- **Script** `scripts/pixel/xuat-phong-mau.py`: một bảng cấu hình mỗi phòng (`CUA_RE`, `LOI_GAI`, `HANH_LANG`, `THEM_RE`,
  `LONG_RE`), ghi `src/assets/pixel/<phòng>/` và `src/assets/pixel/chung/` (nhân vật dùng chung). Cửa Rễ ra đúng từng
  điểm ảnh của bước 1. Tất định (seed cố định): chạy lại không đổi tệp nào.
- **Manifest** (`parseRoomManifest`, `src/render/pixel/room-atlas.ts`): `props` (một tấm mỗi vật cản), `gates`
  (`whenLocked`), `ledges` (khối gờ: mặt gờ và độ cao chép từ vùng), `braziers` (clip `tat`/`kich`/`chay`, tấm ánh lửa),
  `encounters` (`whenCleared`), `flagArt` (`flag`, `whenSet`; tùy chọn `ledge`: hình gắn vào mặt nam của gờ đó, như bậc
  và đá vụn; tùy chọn `clue`: ẩn khi manh mối đã nhận phần thưởng, như Hạt Mưa). Vật có chân nằm trên mặt gờ
  (`ledgeUnder`) được vẽ nâng theo độ cao gờ. Test `tests/render/pixel/room-atlas.test.ts` kiểm hai chiều với dữ liệu
  vùng cho cả năm phòng.
- **Nạp** (`src/render/pixel/room-assets.ts`): `pixelRoomAtlas(id vùng hoặc thư mục)` trả manifest đã gộp nhân vật (từ
  `atlasCatalog` của room-atlas.ts: manifest sai thì bỏ riêng phòng đó), `loadRoomImages(manifest, cache)` (đệm theo
  tệp); Vite gom mọi atlas qua `import.meta.glob`.
- **RoomView2D**: `new RoomView2D(canvas, manifest, images)`, `resize(devW, devH)`,
  `render(frame: RoomFrame, opts) → RoomRenderInfo` (`order`, `faded`, `braziers`…). `RoomFrame` = `RoomState` +
  `hero`, `pet`, `timeMs`. Đài Lửa: chưa thắp → `tat`; vừa thắp trong lúc xem → `kich` rồi `chay`; đã thắp từ trước → `chay`.
- **Thứ tự sâu với gờ đá** (`actorInFrontOfLedge`, `src/render/pixel/ysort.ts`): người đứng trên mặt gờ luôn vẽ sau
  khối gờ; ngoài mặt gờ theo luật hộp. Người dưới sàn phía bắc gờ bị khối che thì khối mờ 35%. Bậc và đá vụn (`ledge`
  trong manifest) so với nhân vật như chính khối gờ, nên người hay pet đứng sát mép nam mặt gờ không bị bậc che chân.
- **Đi lại** (`src/game/room-walk.ts`): độ cao chỗ đứng theo `groundHeight` của core (cờ bậc mở gờ), `setFlags`, đồng hồ khung.

## Bước 1 · Phòng mẫu Cửa Rễ

### Ảnh

| Tệp | Nội dung |
|---|---|
| `phong-mau.png` | 1920×1080 (×4). Nhà Chinh Phục và Cú La Bàn trước cửa bắc sang Lõi Gai, gai còn chặn (phòng chưa xong). |
| `phong-mau-1x.png` | Đúng khung đó ở 480×270 (k = 1). E2e kiểm: phóng ×4 nearest bản này ra đúng từng điểm ảnh của `phong-mau.png` (lệch 0). |
| `phong-mau-sau-vat.png` | Người đứng phía bắc gốc rễ: vẽ sau gốc rễ, gốc rễ mờ xuống 35% nên người vẫn thấy rõ (vật che làm mờ). |
| `phong-mau-truoc-vat.png` | Người đứng phía nam gốc rễ, che gốc rễ. |
| `phong-mau-sau-khoi.png` | Người đứng phía bắc khối vách rễ tây (x 3, z 9,3): khối cao hơn người, mờ xuống 35% (bản đầu: người mất hẳn sau khối). |
| `phong-mau-canh-khoi.png` | Người đứng cạnh khối vách rễ đông (x 15,6, z 12): vẽ trước khối, mũ và ba lô không bị khối cắt. |
| `phong-mau-xong.png` | `?xong=1`: phòng đã xong, gai ở cửa bắc tan. |
| `phong-mau-khe-gai.png` | Lối nam ra Lối Rễ (Khe Gai): bậc xuống, rễ gai hai bên, ánh ấm từ ngoài. |
| `phong-mau-vao.png` | Vừa vào phòng (điểm xuất hiện `vao`, pet sau lưng). |
| `phong-mau-va-cham.png` | `?va-cham=1`: khung vàng là vật cản của vùng, vòng xanh là bán kính điểm gặp `gap-hang-cua-re`. |
| `phong-mau-di.gif` | 20 khung, 60 ms/khung, 960×540 (bản 1x phóng ×2): giữ Shift chạy sang trái phía bắc gốc rễ; gốc rễ mờ dần (0,15 s) khi người khuất sau nó, giữ mờ khi pet theo qua, đục lại khi cả hai ló ra. Khung đang mờ có màu trộn nên GIF dồn về 256 màu chung. 0,7 MB. |
| `so-sanh.png` | Trái: `c-kham-pha-1x.png` (T-161 C, chuẩn chất hình). Phải: phòng mẫu. Cùng phóng ×2. |
| `truoc-sau.png` | Trái: Cửa Rễ 3D cũ ở cửa bắc (ảnh 1280×720 của e2e `t137-hang-re-gai`). Phải: phòng mẫu pixel 2D gần cùng chỗ đứng (`phong-mau-1x.png` ×2). |

### Nguồn từng hình

Không dùng asset ngoài, không đọc ảnh nào. Mọi hình vẽ bằng chính hàm vẽ của Codex trong
`docs/art/proposals/T-161-pixel-net/c-build.py` (C, lưới 480×270) và `b-build.py` (B, lưới 320×180). Hình của B giữ
nguyên lưới texel (một texel B = một texel của khung 480×270), không phóng lẻ. Script xuất: `scripts/pixel/xuat-phong-mau.py`.

| Tệp (`src/assets/pixel/cua-re/`; ba tấm nhân vật nay ở `chung/`) | Hình | Nguồn |
|---|---|---|
| `nguoi.png` | Nhà Chinh Phục đi (43×56) | **Codex nguyên**: `walker()` của C. Codex chỉ vẽ một nét bước, nhìn sang phải. Nhìn trái = lật ngang. |
| | Khung nhún khi đi/chạy | **Ghép tạm**: chính nét đó dời lên 1 texel (nhịp T-150 C: đi 480 ms, chạy 360 ms). |
| `cu-la-ban.png` | Cú La Bàn đi theo (39×40) | **Codex nguyên**: `owl_walk()` của C. |
| | Viền sáng ngoài, khung nảy | **Ghép tạm**: viền 1 texel màu `N8` của B quanh viền mực (Cú tím trên sàn tím, theo T-093 B); khung nảy = nét dời lên 2 và 4 texel (600 ms). |
| `bong.png` | Bóng tiếp xúc | **Codex nguyên**: hai ô van `N2`/`N0` như bóng trong `grotto()` của B. |
| `tinh-the.png` | Cụm tinh thể lớn (vật cản tròn x 15, z 22) | **Codex nguyên**: `crystals()` của B. |
| `bang-ten.png` | Bảng tên "Cửa Rễ" | **Codex nguyên**: khung, ngọc, chữ của `cave_hud()` B, đổi chữ. |
| `nen.png` | Sàn đá thoi, vách bắc, vách rễ hai bên, cổng, hai cột đá, tinh thể, sỏi, vết nứt, ánh phản chiếu | Hàm của B dùng nguyên: `gate`, `stone_column`, `crystals`, `boulder`, `floor_face`, `thorn`, mẫu vết nứt và sỏi của `grotto`. `wall`, `rock_floor`, `reflected` chép từ B, chỉ thêm tham số cỡ (bản gốc cố định 320×180). **Bố cục phòng 3/4, bậc xuống Khe Gai, rễ bò trên sàn, vách rễ hai bên (từ `rock_floor`, `thorn`, `crystals` của B): ghép tạm.** |
| `truoc.png` | Khe Gai ở mép nam (rễ gai ôm lối, tinh thể) | **Ghép tạm** từ `thorn`, `crystals` của B. |
| `vach-re-tay.png`, `vach-re-dong.png` | Hai khối vách rễ trong phòng (vật cản hộp) | **Ghép tạm**: gờ đá cao như gờ trái của `grotto()` B (mặt trên `rock_floor` sâu, mặt nam `floor_face`), rễ gai vắt qua, tinh thể. |
| `goc-re.png` | Gốc rễ (vật cản tròn x 5,5, z 6) | **Ghép tạm**: các rễ `thorn` uốn vòng thành búi, tinh thể ở giữa. |
| `gai-cua.png` | Gai chặn cửa bắc khi phòng chưa xong | **Ghép tạm**: hàng gai tinh thể (mẫu gai chân vách của `wall()` B) và hai rễ gai bắt chéo. |

**Chờ Codex vẽ lại khi có credit** (theo khuôn T-161: PNG nền trong suốt đúng lưới texel, cùng cỡ khung và điểm chân):
mọi hình ghi "ghép tạm" ở trên; vòng đi thật của Nhà Chinh Phục (nhiều khung, các hướng trước/sau/ngang); vòng đi
và dáng sau lưng của Cú La Bàn; Nấm Ô Nhiễm Gai đứng ở điểm gặp (chưa vẽ trên bản đồ); Khe Gai rõ hơn (ánh tím, khe gai).

### Cách dựng

- Phép chiếu (`src/render/pixel/project.ts`, `ROOM_PROJ`): `texel_x = 64 + x·32`, `texel_y = 112 + z·24 − cao·32`
  (mét của vùng → texel; sàn co theo z, vật dựng đứng giữ nguyên). Ảnh nền 768×832 texel. Camera bám người, kẹp trong ảnh.
- Hiển thị (`src/render/pixel/RoomView2D.ts`): lớp `nen` (có vách hai bên) → bóng → vật, gai cửa, người, pet theo thứ
  tự sâu → lớp `truoc` (Khe Gai) → bảng tên. Vị trí làm tròn theo điểm ảnh vật lý; `?luoi=1` làm tròn theo texel (ảnh chụp).
- Thứ tự sâu (`src/render/pixel/ysort.ts`, sửa theo review): giữa các vật đứng yên theo khóa tĩnh (hộp lấy mép nam,
  tròn lấy tâm). Giữa người/pet và vật cản theo cặp: vật tròn so với tâm; hộp mà cột dọc qua tâm người cắt hộp thì so
  với mép bắc/nam ở cột đó, người đứng cạnh hộp (ngoài dải x) thì so với mép bắc, nên đứng ngang khối là ở trước khối.
  Chỉ các cặp có khung chồng nhau mới ràng buộc nhau (sắp topo, ổn định theo khóa tĩnh). Gai cửa nằm trong ô cửa vách
  bắc: khóa 0, người áp sát cửa luôn ở trước gai. Vách hai bên nằm ở lớp nền vì góc nhìn 3/4 thẳng hướng bắc không
  thấy mặt vách bên, vách không bao giờ ở trước người.
- Vật che làm mờ (`src/render/pixel/occlude.ts`): vật vẽ sau người (hoặc pet đi theo) mà che từ 1/5 số texel đục của
  hình trở lên (đo theo mặt nạ đục từng texel) thì mờ xuống 35% trong 0,15 s, cùng hằng số với cảnh 3D
  (`src/render/fade.ts`, dùng chung với `OcclusionFader`). Cảnh 3D chỉ xét người; ở 2D xét cả pet.
- Phóng pixel dùng chung `src/render/pixel/pixel.ts`: chép nguyên API `src/render/duel/pixel.ts` của nhánh trận
  `claude/project-thread-4tftww` (khi gộp chỉ giữ một bản).
- Đi lại (`src/game/room-walk.ts`): `stepHero` của core trên collider vùng thật (đi 5 m/s, Shift 7 m/s; hằng số
  `HERO_WALK_SPEED`, `HERO_RUN_SPEED` ở `src/core/world/move.ts`, dùng chung với `main.ts`), pet theo vệt bằng `FollowTrail`.
- Cỡ canvas lấy theo `devicePixelContentBoxSize` (ResizeObserver) để texel đều ở DPR lẻ; trình duyệt chưa có thì làm
  tròn `clientWidth × dpr`.

## Lệnh

```sh
python3 -B scripts/pixel/xuat-phong-mau.py            # xuất atlas mọi phòng (cần Python có Pillow; nét Codex dựng bằng Pillow 11.3)
python3 -B scripts/pixel/xuat-phong-mau.py them-re --xem /tmp/xem   # một phòng, kèm ảnh xem nhanh (không ghi vào repo)
npm run build && npx vite preview --port 4187         # mở http://localhost:4187/phong-mau.html?phong=loi-gai (npm run dev: /phong-mau.html)
DCVG_PORT=4187 DCVG_T153_SHOTS=1 npx playwright test tests/e2e/t153-phong-hang.e2e.ts   # bước 2: 14 ca, ghi ảnh vào thư mục này
DCVG_PORT=4187 DCVG_T153_SHOTS=1 npx playwright test tests/e2e/t153-phong-mau.e2e.ts    # bước 1: 8 ca (Cửa Rễ)
python3 -B scripts/pixel/anh-nghiem-thu.py nam-phong  # ghép nam-phong.png từ ảnh nghiệm thu
python3 -B scripts/pixel/anh-nghiem-thu.py            # bước 1: phong-mau-di.gif, so-sanh.png, truoc-sau.png
DCVG_PORT=4187 DCVG_T153_SHOTS=1 npx playwright test tests/e2e/t153-game-hang.e2e.ts   # nối game: 10 ca, game-*.png + khung GIF
python3 -B scripts/pixel/anh-nghiem-thu.py game-vao-hang   # ghép game-vao-hang.gif từ test-results/t153-game-gif/
npm run build && npx vite preview --port 4187         # game: http://localhost:4187/ (thêm ?hang3d=1 để xem hang 3D cũ)
npm run check
```

Tham số trang: `?phong=<thư mục hoặc id vùng>` (mặc định `cua-re`; `loi-gai`, `hanh-lang-gai`, `them-re`, `long-re`) ·
`?xong=1` phòng đã xong (gai cửa tan, Lõi vỡ; phòng boss: thắng boss, cờ cứu Nhạn) · `?dai=1` Đài đã thắp ·
`?bac=1` bậc gờ đá đã dựng · `?vao=<điểm xuất hiện>` (ví dụ `dai`, `tu-sau`) · `?x=&z=` chỗ đứng (mét) · `?px=&pz=` chỗ
pet · `?nhin=trai` · `?pet=0` · `?luoi=1` · `?va-cham=1` · `?e2e=1` (đầu dò `window.__phongMau`) · `?dung=1` (dừng vòng
tự chạy). Phím **E** cạnh Đài chưa thắp: thắp (giả lập lệnh, không lưu).
