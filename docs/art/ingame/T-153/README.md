# T-153 bước 1 · Phòng mẫu pixel 2D: Cửa Rễ (Hang Rễ Gai, phòng 1)

Ảnh chụp từ trang `phong-mau.html` trên bản production (Canvas 2D, khung 480×270 texel, ×4 ở 1920×1080, không làm mịn).
Dữ liệu là vùng thật `HRG_CUA_RE` (`src/core/data/regions/hang-re-gai.ts`): vật cản, cổng, điểm xuất hiện. Cửa bắc khóa
theo luật hang của core (`dungeonRegionView`), lời gợi ý lấy từ `findInteractable` của game chính.

## Ảnh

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

## Nguồn từng hình

Không dùng asset ngoài, không đọc ảnh nào. Mọi hình vẽ bằng chính hàm vẽ của Codex trong
`docs/art/proposals/T-161-pixel-net/c-build.py` (C, lưới 480×270) và `b-build.py` (B, lưới 320×180). Hình của B giữ
nguyên lưới texel (một texel B = một texel của khung 480×270), không phóng lẻ. Script xuất: `scripts/pixel/xuat-phong-mau.py`.

| Tệp (`src/assets/pixel/cua-re/`) | Hình | Nguồn |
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

## Cách dựng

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
python3 -B scripts/pixel/xuat-phong-mau.py      # xuất atlas (cần Python có Pillow; nét Codex dựng bằng Pillow 11.3)
npm run build && npx vite preview --port 4187   # mở http://localhost:4187/phong-mau.html (npm run dev: /phong-mau.html)
DCVG_PORT=4187 DCVG_T153_SHOTS=1 npx playwright test tests/e2e/t153-phong-mau.e2e.ts   # 8 ca, ghi ảnh vào thư mục này
DCVG_PORT=4187 npx playwright test tests/e2e/t137-hang-re-gai.e2e.ts   # chụp Cửa Rễ 3D cũ cho truoc-sau.png
python3 -B scripts/pixel/anh-nghiem-thu.py      # ghép phong-mau-di.gif, so-sanh.png, truoc-sau.png từ ảnh e2e
npm run check
```

Tham số trang: `?xong=1` phòng đã xong · `?x=&z=` chỗ đứng (mét) · `?px=&pz=` chỗ pet · `?nhin=trai` ·
`?vao=tu-sau` · `?pet=0` · `?luoi=1` · `?va-cham=1` · `?e2e=1` (đầu dò `window.__phongMau`) · `?dung=1` (dừng vòng tự chạy).
