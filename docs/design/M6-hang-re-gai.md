# M6 · Hang Rễ Gai: đặc tả (T-133)

Trạng thái: **PM chốt 2026-12-13**. Nền tảng gồm T-090 §1 và §4, GAME-BRIEF mục M6, quyết định T-090-hang-gai C. Hình ảnh: T-093 B. Tài liệu này dùng để giao việc code M6. Có chỗ khác với tài liệu khác thì theo tài liệu này, rồi sửa tài liệu kia.

## 0. Phạm vi

**Làm trong M6**
- Một hang có 5 phòng dựng tay.
- Luật trận nhiều địch.
- Ý định diện rộng.
- Ô Gai.
- Hệ khắc.
- Giáp Gai và boss hai giai đoạn.
- Đài Lửa Tinh.
- Thua thì về Đài gần nhất.
- Cứu Nhạn.
- Bản lưu V2.

**Chưa làm**
- Lén, bị phát hiện, mồi khi vào trận (luật giới sáng, mốc sau).
- Pet làm việc ở trạm.
- Giới thứ hai.

**Làm cuối M6 nếu còn sức (T-143):** vào lại hang thì xếp ngẫu nhiên thứ tự các phòng giữa.

## 1. Lối vào và ra

- Lối vào là **Khe Gai** ở rìa Lối Rễ. Nó thay vật thể Khe Gai mà T-112 còn thiếu, phát ánh tím nhìn thấy từ xa.
- Khe Gai chỉ mở sau kết demo (cờ kết demo hiện có). Trước đó, đến gần chỉ hiện dòng nhắc: "Gai tím chặn khe. Có tiếng ai đó vọng ra…".
- Lần đầu vào hang:
  - đặt cờ `vao-hang-re-gai` (`FLAG_VAO_HANG_RE_GAI`, có từ T-125), mở khóa bộ Trùm Rễ Đêm;
  - Nhà Chinh Phục nói một câu về dấu khắc của Nhạn trên vách.
- Ra hang:
  - Phòng 1 có lối ra về Lối Rễ.
  - Mỗi Đài Lửa Tinh đã kích hoạt có thêm lựa chọn "Về cửa hang".
  - Không có lối ra giữa hai phòng.

## 2. Năm phòng

Mỗi phòng là một vùng (`RegionDef`) thuộc lục địa mới `hang-re-gai`. Đi tuyến tính qua cửa phòng. Cửa sang phòng sau chỉ mở khi phòng hiện tại đã xong.

| # | Tên | Nội dung | Mục đích |
|---|---|---|---|
| 1 | Cửa Rễ | Trận 2 địch: Nấm Ô Nhiễm Gai ×2 | Dạy chọn ô địch |
| 2 | Lõi Gai | **Đài Lửa Tinh 1**, rồi trận với **Lõi Gai** (vật thể, 1 địch không đánh, mỗi vòng đặt Ô Gai). Phá Lõi thì mở cửa | Dạy Ô Gai |
| 3 | Hành Lang Gai | Trận 3 địch: Bọ Đèn NG ×2 + Nấm Ô NG. Có ý định diện rộng | Dạy diện rộng và hệ khắc |
| 4 | Thềm Rễ | **Đài Lửa Tinh 2**. Có Gờ Đá phụ (hệ T-128, cần Ốc đi theo), trên gờ có 1 Hạt Mưa. Không chặn đường chính | Nghỉ, thưởng phụ |
| 5 | Lòng Rễ | Boss **Mẹ Rễ Ngược** (một địch, ô giữa). Nhạn bị rễ trói phía sau | Boss và cứu Nhạn |

- "NG" là dạng Nhiễm Gai. Quái NG và boss **không thuần hóa được**.
- Thắng trận NG hiện dòng "Gai tan, [loài] chạy về rừng", không mở bước thuần hóa.

## 3. Luật trận mở rộng (core, `src/core/combat`)

Mọi trận M1–M5 phải ra **cùng kết quả và cùng thứ tự sự kiện** như hiện nay. Trận một địch là trường hợp riêng: địch đứng ô giữa. Toàn bộ test combat cũ phải qua mà không đổi ý nghĩa. Sự kiện chỉ được thêm trường mới như `enemySlot`.

### 3.1 Trạng thái

- `BattleState.enemies: [EnemyCombatant | null, ×3]`, theo ô địch trái, giữa, phải.
- Mỗi địch có: `speciesId`, `variant: 'thuong' | 'nhiem-gai' | 'boss'`, `hp`, `maxHp`, `loopIndex`, `playerDamagePct`, `exposedPct`, `intent` (đã khóa), và cho boss thêm `armor` cùng `phase`.
- `spikes: Record<Slot, number>`: số vòng Ô Gai còn lại trên từng ô ta.
- Trường cũ `enemy` và `intent` bỏ khỏi state. Tầng UI và render đọc qua `StageView` và `battle-model`. Nếu muốn có hàm tiện ích cho trận một địch thì đặt ở game hoặc ui, không đặt ở core.

### 3.2 Thứ tự một vòng

1. **Đổi chỗ.** Giữ như cũ: tốn lệnh của pet khởi xướng, xử lý trước mọi lệnh khác.
2. **Ô Gai.** Mỗi pet còn HP đang đứng trên ô có gai mất `max(1, floor(maxHp × 10 / 100))` HP. Sau đó số vòng của ô giảm 1. Pet có thể gục ở bước này. Đặt sau đổi chỗ để người chơi né được bằng cách đổi chỗ.
3. **Lệnh pet**, theo ô trái → phải như hiện nay.
4. **Địch còn HP**, theo ô địch trái → phải. Mỗi địch thực hiện ý định đã khóa của nó.
5. Kiểm thắng/thua. Sau đó mỗi địch còn HP công bố ý định mới cho vòng sau, khóa luôn ô nhắm.

### 3.3 Chọn mục tiêu

- `PetCommand` loại `danh-thuong` và `ky-nang` (khi kỹ năng là đòn đánh) có thêm `targetEnemySlot?: Slot`.
- Nếu chỉ còn một địch sống thì có thể bỏ trường này.
- Có hai địch sống trở lên mà thiếu trường thì lệnh không hợp lệ.
- Đến lượt pet mà địch đã chọn đã gục: pet đánh địch còn sống **trái nhất**, phát sự kiện `doi-muc-tieu`. Quy tắc tất định, không dùng rng.

### 3.4 Ý định diện rộng

- `IntentDef.area?: 'don' | 'hai-o' | 'ca-hang'`, mặc định `don`.
- Khi công bố, ý định khóa danh sách ô:
  - `hai-o`: ô ưu tiên cùng ô kề bên phải. Nếu ô ưu tiên là ô phải thì lấy ô kề bên trái.
  - `ca-hang`: cả ba ô.
- Sát thương mỗi ô bằng `floor(power × pct / 100)`, tối thiểu 1. `pct` là 60 với `hai-o` và 40 với `ca-hang`. Giảm sát thương do phòng thủ tính riêng cho từng ô như cũ.
- Ô trống hoặc pet đã gục thì sinh sự kiện `truot` cho ô đó.

### 3.5 Ô Gai

- Có ý định mang `effect: 'o-gai'`: đặt gai lên các ô nó khóa, mỗi ô **2 vòng**. Đặt lại thì làm mới về 2, không cộng dồn. Ý định này có thể kèm hoặc không kèm sát thương.
- Gai nằm trên **ô**, không nằm trên pet. Pet đổi ra khỏi ô thì không mất HP. Pet đổi vào ô thì mất.
- Sự kiện mới: `o-gai-dat` (ô, số vòng), `o-gai-dam` (uid, ô, sát thương, hp), `o-gai-het` (ô).
- Ý định Ô Gai một ô **khóa đúng ô ưu tiên** kể cả khi ô đó trống hoặc pet đã gục: không đổi sang ô sống khác (PM chốt sau T-135 G3, 2026-12-23). Gai đặt lên ô trống hoặc ô có pet đã gục **không đâm ai**: luật chỉ cho đổi chỗ giữa hai pet còn HP và không có pet vào sân giữa trận, nên ô đó không bao giờ có pet sống trong 2 vòng gai. Mục đích của luật khóa ô là giữ vòng ý định Lõi Gai tất định, dễ đoán (sửa câu cũ ở T-154).

### 3.6 Hệ khắc

- Vòng khắc: **Mầm › Đá › Hồn › Dị Tinh › Gió › Mầm**. "A › B" nghĩa là A khắc B.
- Gán hệ:

| Loài | Hệ |
|---|---|
| Nấm Ô | Mầm |
| Ốc Bậc Thang | Đá |
| Bọ Đèn | Hồn |
| Cú La Bàn | Dị Tinh |

  Chưa có loài hệ Gió (để dành cho loài sau). Dạng NG giữ hệ của loài gốc.
- Đòn của pet có hệ khắc hệ địch: sát thương ×150, làm tròn xuống, tính sau các hệ số hiện có. Không có hệ số giảm khi bị khắc, để luật dễ hiểu.
- Hệ ghi ở `SpeciesDef.element`. Địch là boss có `element` riêng trong dữ liệu boss.
- **Hệ khắc và vỡ giáp chỉ bật ở điểm gặp có `EncounterDef.elementCounter: true`** (mọi điểm gặp trong hang). Trận giới sáng M1–M5 giữ nguyên số liệu (PM duyệt quyết định của T-134, 2026-12-13).

### 3.7 Giáp Gai và boss

- Boss có `armor` (số mảnh giáp, mặc định 2). Mỗi đòn pet **có hệ khắc hệ boss** trúng boss thì bớt 1 mảnh.
- Mất hết giáp thì phát sự kiện `vo-giap`:
  - boss **bỏ ý định đã khóa của vòng kế** (thay bằng `choang`, không làm gì);
  - boss nhận ×150 sát thương trong 2 vòng (`exposedPct`).
- **Mẹ Rễ Ngược**:
  - hệ **Đá**, nên Nấm Ô (Mầm) phá giáp. Nấm Ô là pet đầu tiên người chơi luôn có, nên không bị chặn tiến trình;
  - HP **250** (T-137 cân bằng; 120 là số tạm của đặc tả);
  - giai đoạn 1: vòng ý định `ruoc-re` (đơn, ô ưu tiên giữa), `gai-tran` (Ô Gai hai ô), `dap-re` (đơn, mạnh);
  - khi HP ≤ 50%: phát `doi-giai-doan`, giáp hồi về 2 **một lần duy nhất**, chuyển sang vòng giai đoạn 2: `quet-re` (cả hàng), `gai-tran`, `dap-re`.
  - **Vỡ giáp và đổi giai đoạn trong cùng một vòng** (PM chốt sau T-135 G2, 2026-12-23): đổi giai đoạn thắng. Boss **không** choáng, giáp hồi về 2, ý định công bố cho vòng kế là ý định đầu của giai đoạn 2 (`quet-re`). Phần thưởng vỡ giáp vẫn giữ: ×150 trong 2 vòng. Mục đích: không có mẹo canh vỡ giáp đúng ngưỡng 50% để bỏ qua `quet-re`.
  - **Đổi giai đoạn rồi vỡ giáp trong cùng một vòng** (một đòn đẩy HP qua 50% làm giáp hồi về 2, các đòn khắc hệ sau đó trong cùng vòng bóc hết hai mảnh vừa hồi; PM chốt ở T-154, 2026-12-23): cuối vòng có đổi giai đoạn, giáp **đặt lại về 2** (`e.armor = def.armor`), dù trong vòng giáp đã bị bóc mấy mảnh. Boss **không** choáng, ý định vòng kế vẫn là `quet-re`, ×150 vẫn áp 2 vòng. Không phát sự kiện mới cho lần đặt lại giáp. Hai thứ tự trong cùng một vòng vì vậy cho cùng kết quả về giáp và choáng. Giao diện hiện chưa đọc giáp từ trạng thái: nhật ký chỉ in theo sự kiện, nên ca này vẫn hiện "(còn 0)" và "… vỡ! Nó choáng và lộ điểm yếu." mà không báo giáp về 2. Hiển thị giáp từ trạng thái và sửa câu vỡ giáp thuộc T-138.
  - Số liệu cụ thể dev cân bằng sao cho đội Nấm Ô Lv. 2 + Cú + một pet nữa thắng được trong khoảng **8–12 vòng** mà không cần cày; **13 vòng được chấp nhận** khi người chơi phòng thủ liên tục (mô phỏng: chỉ gặp ở chiến lược phòng thủ nhiều, không đổi chỗ). Số đo đội thật (Nấm Ô Lv. 2 + Cú Lv. 1 + Ốc Lv. 1) ở GAME-BRIEF M6 và `tests/combat/t137-balance.test.ts`.
- Quái NG:
  - lấy chỉ số loài gốc, HP ×120 / 100;
  - Nấm Ô NG và Bọ Đèn NG mỗi loài có vòng ý định riêng, ít nhất một ý định có Ô Gai hoặc diện rộng;
  - Lõi Gai: HP 24, `armor` 0, mỗi vòng chỉ đặt Ô Gai lên một ô (theo vòng trái → giữa → phải).

## 4. HP, Đài Lửa Tinh, thua

- **Trong hang** HP pet giữ nguyên sau trận, không tự hồi.
- **Đài Lửa Tinh** (tương tác E):
  - hồi đầy cả đội;
  - đặt điểm hồi sinh trong hang về Đài này;
  - lưu game;
  - Đài đã kích hoạt thì có thêm lựa chọn "Về cửa hang".
- **Thua trong hang:**
  - về Đài đã kích hoạt gần nhất (chưa có Đài nào thì về cửa phòng 1);
  - đội hồi đầy, không mất pet;
  - phòng đã xong vẫn xong, trận đang dở tính lại từ đầu.
- Thua ngoài hang giữ luật cũ (về Trạm).
- G4 của T-130 (`pendingRegion`) phải áp cho cả luồng thua trong hang.

## 5. Cứu Nhạn

- Thắng Mẹ Rễ Ngược:
  - rễ rút;
  - đặt cờ `nhan-duoc-cuu`;
  - Nhạn nói 3–4 câu, nhờ người chơi báo Diệp. Nhạn chỉ hướng Biển Treo, nơi đoàn sơ tán còn kẹt.
- Ra hang, về Trạm: Nhạn đứng ở Trạm Giao Giới, có hội thoại mới. Hang đã thanh tẩy thì đổi màu nhạt hơn khi vào lại.
- Bản đồ M:
  - cắm Cờ Dấu Chân ở nút hang;
  - thêm nút `node-hang-re-gai` dưới Lối Rễ. Đây là việc art/SVG cho T-138; có thể dùng tầng sẵn có.
- **Sửa GDD** (`@docs`): chương II hiện ghi tìm thấy Nhạn ở Biển Treo. Sửa lại: Nhạn được cứu trong Hang Rễ Gai (chương I½). Biển Treo vẫn là chương sau, nơi Nhạn dẫn người chơi tới đoàn sơ tán.

## 6. Bản lưu V2

- `LATEST_VERSION = 2`. `SaveV2 = SaveV1 + { dungeons: Record<DungeonId, DungeonProgress> }`.
- Kiểu `DungeonProgress`:

  ```ts
  interface DungeonProgress {
    clearedRooms: RoomId[];
    activeBrazier: RoomId | null;
    litBraziers: RoomId[];
    bossDefeated: boolean;
  }
  ```

- Bước di trú `MIGRATION_STEPS[1]`: thêm `dungeons: {}`. Bản V1 cũ tải vào thành V2 hợp lệ và không báo sửa.
- `validateSave`:
  - bỏ dungeon id lạ;
  - lọc phòng và Đài không có trong dữ liệu;
  - `activeBrazier` phải nằm trong `litBraziers`;
  - `bossDefeated` mà thiếu phòng 5 trong `clearedRooms` thì thêm phòng 5;
  - idempotent;
  - cờ `nhan-duoc-cuu` thêm vào `KNOWN_FLAGS`.
- Bản build cũ (V1) mở bản lưu V2: đường "phiên bản mới hơn" đã có, giữ nguyên bản lưu.
- Trận đấu không lưu (như hiện nay). Vị trí trong hang lưu như vùng thường (`regionId`, `checkpointId`).

## 7. Hiển thị và UI

Hình ảnh theo **T-093 B · Rễ Đen Tương Phản Cao** (người dùng chọn 2026-12-13). Bắt buộc: viền/nhấn sáng để sàn, pet và địch không chìm nền tối; Bọ Đèn Nhiễm Gai gọn hơn bản concept; boss to 2–3 lần pet.

- Sân trận 3 ô địch, đặt đối xứng với 3 ô ta. Mỗi địch có thẻ ý định riêng (tên, ô nhắm, diện rộng tô nhiều ô).
- **Chọn ô địch:** sau khi chọn Đánh hoặc Kỹ năng, dùng ←/→ hoặc chuột chọn ô địch, Enter xác nhận. Chỉ còn một địch thì bỏ qua bước này. Ô đang chọn có vòng sáng như T-114.
- Ô Gai: gai tinh thể trên ô ta kèm số vòng còn lại. Thẻ pet đứng trên ô gai có nhãn "Ô Gai".
- Boss có thanh giáp (số mảnh). Vỡ giáp thì có hiệu ứng, đổi giai đoạn thì có dòng nhật ký.
- Hệ: biểu tượng nhỏ trên thẻ pet và thẻ địch. Đòn khắc hệ hiện dòng "Khắc hệ!".
- Dạng NG: mô hình T-111 đổi bảng màu, thêm phần gai. Boss có mô hình riêng.
- Phòng hang: bảng màu tối, vách rễ gai. Ánh sáng đủ để pet và địch không chìm (theo T-093).

## 8. Chia việc

| ID | Chủ, tầng | Việc | Sau |
|---|---|---|---|
| T-134 | @dev-high | Core combat: nhiều địch, thứ tự vòng, chọn mục tiêu, diện rộng, Ô Gai, hệ khắc, Giáp Gai và giai đoạn (dữ liệu boss tạm). Giữ tương thích M1–M5 | — |
| T-135 | @reviewer | Duyệt T-134 (chạm luật combat) | T-134 |
| T-136 | @dev-high | Bản lưu V2, di trú, `DungeonProgress`, validate | — (song song T-134) |
| T-137 | @dev | Dữ liệu 5 phòng, Khe Gai, Đài Lửa Tinh, thua về Đài, cửa phòng, cờ vào hang, dữ liệu địch NG và boss, cân bằng | T-134, T-136 |
| T-138 | @dev | Render và UI: sân 3 địch, chọn ô địch, thẻ ý định, Ô Gai, hệ, thanh giáp, mô hình NG và boss, phòng hang, nút bản đồ | T-137, T-093 đã chọn |
| T-139 | @artist astra63 | VFX: Ô Gai, vỡ giáp, đòn diện rộng, đòn boss, Đài Lửa Tinh | T-093 đã chọn |
| T-140 | @dev + @docs | Cứu Nhạn, Nhạn ở Trạm, hội thoại; sửa GDD chương I½ và II | T-137 |
| T-141 | @reviewer | Duyệt trước khi đóng M6 | tất cả |
| T-143 | @dev | (tùy chọn) Vào lại xếp ngẫu nhiên phòng 3–4 bằng seed của bản lưu | T-137 |

Mỗi việc code nghiệm thu bằng `npm run check` và `npm run e2e` toàn bộ qua. Việc có hình thì kèm ảnh. Có số đo FPS Metal cho phòng boss.
