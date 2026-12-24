# Kiến trúc · Dấu Chân Vạn Giới

PM viết ở T-002 (2026-12-11), sau khi chốt T-001: **Three.js + TypeScript + Vite**, **camera 2.5D góc 3/4 cố định**.
Tài liệu này là hợp đồng giữa các agent. Muốn đổi điều gì ở đây, thêm việc `@pm` vào Hộp thư đến, không tự sửa.

## 1. Nguyên tắc

1. **Luật là TypeScript thuần.** `src/core/` không import `three`, không dùng DOM, không đọc đồng hồ hay `Math.random` (cấm `Math.random`, `Date`, `performance`, `setTimeout`/`setInterval` trong core). Mọi ngẫu nhiên đi qua `Rng` truyền vào. Test chạy bằng Node, không cần trình duyệt.
2. **Một chiều phụ thuộc.** `core` ← `game` ← `render`, `ui` ← `main`. `platform` hiện thực các cổng (port) do `core`/`game` khai báo.
3. **Hiển thị chỉ phản ánh.** `render` và `ui` đọc trạng thái, nhận sự kiện đã tính, gửi lệnh. Không sửa trạng thái trực tiếp. Hoạt ảnh lỗi hoặc thiếu clip vẫn phải kết thúc (có timeout).
4. **Lệnh là đơn vị thay đổi.** Mọi thay đổi trạng thái đi qua `applyCommand`. Lệnh tự kiểm điều kiện và chống ghi nhận trùng; UI khóa nút chỉ là lớp bảo vệ thứ hai.
5. **Một renderer, nạp theo vùng.** Một `WebGLRenderer`, một canvas, một vòng render. Asset nạp khi vào vùng, giải phóng khi hết chủ. (T-153: phòng hang vẽ bằng Canvas 2D trên canvas thứ hai; tại một thời điểm chỉ một trong hai vẽ, cùng một vòng requestAnimationFrame của `Renderer`; xem mục 9.)
6. **Số nguyên.** HP, sát thương, phần trăm đều là số nguyên. Phần trăm viết dạng `50` chứ không `0.5`.

## 2. Thư mục và module

```text
src/
  core/                 # TS thuần. Không three, không DOM. Typecheck riêng với lib ES2022.
    ids.ts              # kiểu ID: SpeciesId, PetUid, RegionId, RewardId, ...
    rng.ts              # Rng (seed, next(), int(n)); FixedRng cho test
    data/               # dữ liệu tĩnh dạng TS const: species, skills, intents, encounters, items, regions, rewards
    combat/             # BattleState, resolveRound, damage, intent
    taming/             # pendingTaming, chooseTamingAction
    care/               # feed, upgrade, heal
    trace/              # rollTrace, inspectClue cho dấu hiếm
    world/              # RegionDef, va chạm 2D (tròn vs hộp/tròn), trigger, link vùng
    state/              # GameState, GameCommand, applyCommand, GameEvent
    save/               # SaveV1 (đóng băng), SaveV2 (hiện hành), serialize, migrate, validate, SaveStore (port)
  game/                 # Phiên chơi: giữ GameState, nhận lệnh, gọi applyCommand, ghi save, phát sự kiện. Không three.
                        #   stage-view.ts: kiểu StageView (T-130 G1), phần trạng thái trận mà sân 3D cần; ui dựng, render đọc.
                        #   e2e-params.ts: parseE2eParams (T-130 G5), lọc tham số URL chỉ dành cho e2e.
                        #   room-walk.ts, room-state.ts, pixel-room-mode.ts (T-153): khung phòng pixel 2D (RoomFrame) từ luật và trạng thái bền.
  render/               # Three.js: renderer, PixelPass, CameraRig (trực giao 3/4), RegionScene, HeroView, pets/, BattleStage, Vfx, AssetCache, chất lượng
                        #   pixel/ (T-153): Canvas 2D, không three: RoomView2D, atlas phòng (room-atlas, room-assets), phép chiếu, Y-sort, vật che.
  ui/                   # HTML/CSS: HUD, menu, hội thoại, combat HUD, màn chọn nhân vật, MapScreen (bản đồ M)
  platform/             # LocalStorageSaveStore, input bàn phím, đo thời gian khung
  main.ts               # Nối mọi thứ
  pixel-hang.ts         # T-153, tầng main: bật/tắt cảnh pixel 2D của phòng hang, vẽ RoomView2D sau tick của main.ts
tests/                  # *.test.ts cho core và game (Vitest); e2e/ cho Playwright
```

Ranh giới được kiểm tự động:

- `tsconfig.core.json` chỉ gồm `src/core`, `lib: ["ES2022"]`, `types: []`. Dùng DOM trong core sẽ lỗi typecheck. (`three` vẫn resolve được qua `node_modules`, nên chặn `three` là việc của boundary test.)
- `tests/boundary.test.ts` quét `src/core` và `src/game`: thất bại nếu thấy import `three`, `render`, `ui`, `platform`; `src/core` còn không được import `game`, không dùng `Math.random`, `Date`, `performance`, `setTimeout`, `setInterval`. Có test âm cho chính hàm quét.

## 3. Lệnh của repo

| Lệnh | Làm gì |
|---|---|
| `npm run dev` | Vite dev server |
| `npm run typecheck` | `tsc --noEmit -p tsconfig.json` và `tsc --noEmit -p tsconfig.core.json` |
| `npm test` | `vitest run` (core, game, boundary) |
| `npm run build` | `vite build` ra `dist/` |
| `npm run check` | typecheck + test + build; CI chạy lệnh này |
| `npm run e2e` | Playwright trên bản `vite preview` (thêm từ M1) |

Node ≥ 22.12 (vitest 5 yêu cầu), npm. CI dùng Node 22. TypeScript `strict`, `noUncheckedIndexedAccess`. Không thêm thư viện runtime ngoài `three` khi chưa có việc `@pm` duyệt. Dev dependency đã duyệt: typescript, vite, vitest, @types/three, @types/node (2026-12-11).

## 4. Hợp đồng dữ liệu

ID là chuỗi kebab-case ổn định (`nam-o`, `rain-trail-01`). Đổi tên hiển thị hay đường dẫn mô hình không đổi ID.

```ts
type Slot = 0 | 1 | 2;                       // trái, giữa, phải
type HeroBody = 'nam' | 'nu';

interface SkillDef {
  id: string; name: string;
  focusCost: 1;
  kind: 'damage' | 'guard';
  powerByLevel?: number[];                   // damage: Tia Đèn [10], Kim Xoáy [12, 15]
  reductionPctByLevel?: number[];            // guard: Tán Che [50, 75], Vỏ Xoắn [50, 50]
  reflectByLevel?: number[];                 // Vỏ Xoắn [4, 6]
}

interface SpeciesDef {
  id: SpeciesId; name: string;
  hpByLevel: number[];                       // chỉ số khi thuộc đội người chơi
  basicPower: number;
  skillId: string;
  fieldAbilityId?: string;                   // che-mua, dung-bac, chi-cong
  modelId: string; tamingId?: string;
}

interface IntentDef {
  id: string; name: string;
  power: number;                             // 0 = không gây sát thương
  preferSlot: Slot | null;                   // null = không nhắm ô: targetSlot null, không tính trượt, hiệu ứng vẫn áp
  effect?: 'player-damage-50-next-round';    // Xòe Tán của Nấm Ô
  exposesOnBlocked?: number;                 // Húc Vỏ: 150 = đòn kế nhân 1,5 nếu bị chặn
}

interface EncounterDef {
  id: string; speciesId: SpeciesId; regionId: RegionId; anchorId: string;
  enemyHp: number;                           // HP khi là đối thủ, tách khỏi hpByLevel
  intentLoop: string[];                      // ID IntentDef theo chu kỳ
  tameable: boolean; requiresFlags: string[];
}

interface PetInstance { uid: PetUid; speciesId: SpeciesId; level: number; hp: number; bond: number; isLoan: boolean }
// PetUid tất định, không dựa vào pets.length:
//   pet thuần hóa:  `pet:<encounterId>`        (mỗi điểm gặp sinh tối đa một cá thể)
//   pet mượn:       `loan:<speciesId>-<n>`      (n cố định trong data, ví dụ loan:bo-den-1, loan:bo-den-2)
// Khi sau này một điểm gặp cho bắt nhiều lần: thêm `nextPetSeq` vào bản lưu bằng migrate v1 → v2.

interface TraceState {
  id: string; speciesId: SpeciesId;
  quality: 'mo' | 'ro';                      // dấu mờ 70%, dấu rõ 30%
  clueIds: string[]; inspectedIds: string[];
  encounterId: string; status: 'dang-theo' | 'mo-diem-gap' | 'xong';
}

interface QuestState { completedSteps: string[]; openedRoutes: string[] }

interface SaveV2 {                          // SaveV1 + `dungeons`; SaveV1 là cùng hình dạng, không có `dungeons`
  version: 2; savedAt: string;               // ISO, do platform điền
  hero: { body: HeroBody; calling: 'do-dau' | 'cham-thu'; outfit?: OutfitId } | null;   // outfit (T-125): bộ đang mặc, thiếu = 'nguoi-lang-thang'
  regionId: RegionId; checkpointId: string;
  inventory: Record<ItemId, number>;         // hat-mua, khau-phan, ve-do-vet
  pets: PetInstance[];                       // sổ pet (cả pet mượn, isLoan)
  party: [PetUid | null, PetUid | null, PetUid | null];
  followerUid: PetUid | null; followerVisible: boolean;   // follower phải là pet sở hữu (isLoan = false)
  quest: QuestState;
  claimedRewardIds: RewardId[];
  traces: TraceState[];
  pendingTaming: { encounterId: string; speciesId: SpeciesId; wrongTries: number } | null;
  flags: string[];                           // gồm `tamed:<encounterId>` khi đã thuần hóa
  dungeons: Record<DungeonId, DungeonProgress>;   // V2 (T-136); hang chưa vào thì chưa có khóa
}

interface DungeonProgress {
  clearedRooms: RoomId[];                    // phòng đã xong (phòng boss có trong đây khi bossDefeated)
  litBraziers: RoomId[];                     // Đài Lửa Tinh đã thắp
  activeBrazier: RoomId | null;              // điểm hồi sinh trong hang; luôn thuộc litBraziers
  bossDefeated: boolean;
}
```

`GameState` = `SaveV2` (phần bền) + `session` (phần trong phiên: vị trí nhân vật, `battle: BattleState | null`, nút đang khóa). Chỉ phần bền được ghi.

## 5. Lệnh và sự kiện

```ts
applyCommand(state: GameState, cmd: GameCommand, ctx: { rng: Rng; data?: GameData }): CommandResult   // data mặc định GAME_DATA
type CommandResult =
  | { ok: true; state: GameState; events: GameEvent[]; persist: boolean }
  | { ok: false; reason: string };           // lý do tiếng Việt cho UI
```

Lệnh: `ChooseHero`, `InspectClue`, `EnterRegion`, `StartEncounter`, `SubmitRound`, `ChooseTamingAction`, `LeaveTaming`, `SetParty`, `SetFollower`, `ToggleFollower`, `UseFieldAbility`, `FeedPet`, `UpgradePet`, `HealParty`, `RollTrace`, `InspectTraceClue`, `ReturnToStation`, `SetOutfit` (T-125), `UseBrazier {brazierId}`, `LeaveDungeon` (T-137).

Chống trùng nằm trong luật, không nằm trong UI:

- `ChooseHero` kiểm `body`/`calling` lúc chạy và đặt luôn vùng, checkpoint và vị trí khởi đầu (`START_REGION_ID`, `START_SPAWN_ID` trong `core/state/initial.ts`) trong cùng một kết quả: sự kiện `hero-chosen` rồi `region-entered`. Một lần ghi, không có trạng thái "có hero, chưa vào vùng".
- `EnterRegion` chỉ để vào lại vùng đang đứng hoặc checkpoint (cần hero). Sang vùng khác chỉ qua `UseGate`, nơi kiểm `requiresFlags`.
- `InspectClue` kiểm `claimedRewardIds` và `clue.requiresFlags`.
- `StartEncounter` từ chối khi: có flag `tamed:<encounterId>`, `pendingTaming ≠ null`, hoặc đội không còn pet sống. Nó công bố ý định vòng 1.
- `SubmitRound` là nơi duy nhất gọi `resolveRound`. Khi thắng: ghi HP từ `fighters` về `pets[].hp`, tạo `pendingTaming` nếu `tameable`, `persist: true`. Khi thua: đưa về Trạm (`regionId` trạm, `checkpointId` trạm), hồi đầy HP cả đội, xóa `battle`, `persist: true`. Tài nguyên, pet, dấu vết giữ nguyên.
- `ChooseTamingAction` cần `pendingTaming ≠ null`. Đúng: thêm `pet:<encounterId>`, thêm flag `tamed:<encounterId>`, xóa `pendingTaming` trong cùng kết quả. Sai: tăng `wrongTries`, trả gợi ý, `persist: true`.
- `LeaveTaming` (lệnh mới): xóa `pendingTaming`, pet trở lại hoang; lần gặp sau bắt đầu trận lại.
- Thực tế T-039 (`core/state/encounter.ts`): `StartEncounter` còn kiểm hero, vùng của điểm gặp, `requiresFlags` (điểm gặp và vật cùng `anchorId`), và không ghi (`persist: false`). `SubmitRound` thắng chỉ tạo `pendingTaming` khi `tameable` và loài có `TamingDef`. `ChooseTamingAction` đúng đặt pet vào **ô trống đầu tiên** của `party` (đội đầy thì chỉ vào sổ pet; sự kiện `pet-tamed.joinedParty` = false). Trong trận `UseGate`/`InspectClue`/`EnterRegion` bị từ chối; khi chờ thuần hóa `UseGate`/`InspectClue` bị từ chối (`EnterRegion` nạp lại vùng vẫn được).
- Sự kiện mới: `encounter-started`, `round-resolved {round, events: BattleEvent[]}`, `battle-ended {result}`, `taming-pending`, `party-healed`, `taming-feedback`, `pet-tamed`, `taming-left`. Selector `tamingView(state, data?, lastActionId?)` (`core/state/taming-view.ts`) cho màn thuần hóa: không lộ `correct`, gợi ý nghề chỉ khi `cham-thu`; phản hồi sai cuối do UI truyền `lastActionId` vì bản lưu không giữ.
- T-057 (`core/state/care.ts`, `npc.ts`): `FeedPet {uid}`, `UpgradePet {uid}`, `HealParty` (chỉ ở Trạm), `SetParty {slots:[uid|null ×3]}`, `SetFollower {uid|null}` (đặt là hiện luôn), `ToggleFollower`; đều từ chối khi đang trận hoặc chờ thuần hóa. Selector `upgradePreview(state, uid, data)`. `TalkToNpc diep`: D03 (cờ `d03-ve-tram`, RewardId `d03-khau-phan`), sau đó mượn tối đa hai Bọ Đèn khi Nấm Ô Lv. 2 (cờ `muon-doi-san`). Sự kiện mới: `pet-fed`, `pet-upgraded {lines?}`, `party-set`, `follower-set`; `npc-talked` thêm `loanUids`, `returnedUids`.
- `UpgradePet` kiểm tài nguyên và cấp hiện tại; `RollTrace` trừ vé và ghi `TraceState` trong cùng kết quả. Quy ước gacha: `rng.int(100) < 70` → dấu mờ, còn lại dấu rõ.
- T-078 (`core/state/trace.ts`, `trace-view.ts`, `core/data/traces.ts`): `UpgradePet` lần đầu trao 1 `ve-do-vet` (RewardId `nang-cap-dau-ve-do-vet`, một lần, cùng kết quả; bản lưu cũ được bù khi gặp Diệp). `RollTrace` (không tham số; cần `trace-shrine` ở vùng hiện tại, hero, ≥ 1 vé, không có dấu vết chưa `xong`, còn cuộc săn chưa quay; chỉ gọi `ctx.rng` khi đã qua mọi kiểm tra) trừ vé và thêm `TraceState {id = HuntDef.id, quality, clueIds (mờ: mọi manh mối; rõ: []), inspectedIds: [], status (mờ `dang-theo`, rõ `mo-diem-gap`)}` trong một kết quả, sự kiện `trace-rolled`. `InspectTraceClue {clueId}`: manh mối thuộc dấu vết đang theo, đứng ở vùng của điểm gặp, vật neo `kind:'clue'` tồn tại; mỗi manh mối một lần (xem lại: `persist:false`); đủ manh mối → `mo-diem-gap`; sự kiện `trace-clue-inspected`. `StartEncounter` của điểm gặp thuộc một `HuntDef` cần dấu vết `mo-diem-gap` (thêm vào các kiểm cũ). `ChooseTamingAction` đúng → dấu vết `xong` cùng kết quả (`trace-completed`); thua hay `LeaveTaming` không đổi dấu vết. Dữ liệu: `GameData.hunts` (`HuntDef {id, speciesId, encounterId, clues: {id, anchorId}[]}`), hằng `TRACE_MO_PCT = 70`. Selector `traceView(state, data?)` → `{tickets, ticketCost, odds:{mo,ro}, button: 'do-vet'|'xem-dau'|'hoan-thanh'|'het-ve', target, current, history}`. `validateSave` chuẩn hóa dấu vết đối chiếu `ctx.hunts` (T-096): bỏ khi id không thuộc cuộc săn nào, `encounterId` hoặc loài lệch cuộc săn, hoặc điểm gặp lạ/lệch loài; dấu mờ đặt lại `clueIds` theo `hunt.clues` (dấu rõ: `[]`); `inspectedIds ⊆ clueIds`; `status` suy từ chất lượng, manh mối thật đã xem và cờ `tamed:` (dấu mờ chỉ `mo-diem-gap` khi xem hết manh mối thật). Không đổi schema, không đổi version; chạy lại trên kết quả không đổi gì.
- **Trang phục (T-125, `core/data/outfits.ts`, `core/state/outfit.ts`):** ba bộ cho cả nam và nữ (`nguoi-lang-thang`, `non-tan-rung`, `trum-re-dem`, T-105 C). `hero.outfit` là trường tùy chọn của SaveV1 (không đổi version, không thêm danh sách "đã mở"): mở khóa **suy từ cờ** bằng `isOutfitUnlocked`. Người Lang Thang luôn mở; Nón Tán Rừng mở khi có cờ `tamed:<điểm gặp>` bất kỳ (thuần hóa pet đầu tiên); Trùm Rễ Đêm mở bằng cờ `vao-hang-re-gai` (`FLAG_VAO_HANG_RE_GAI`, M6 sẽ đặt; hiện chưa nơi nào đặt nên bộ này luôn khóa, "Mở ở Hang Rễ Gai"). `ChooseHero` đặt `outfit: 'nguoi-lang-thang'`. `SetOutfit {outfitId}`: cần hero, từ chối khi đang trận hoặc chờ thuần hóa, id lạ hoặc bộ còn khóa (lý do tiếng Việt); mặc lại đúng bộ đang mặc là `persist: false`; đổi được là `persist: true` + sự kiện `outfit-set`. Selector `outfitRows(persistent)` (đủ ba bộ kèm `unlocked`, `worn`, `lockedText`). `validateSave`: thiếu `outfit` (bản lưu cũ) gán bộ khởi đầu **không báo sửa**; giá trị lạ hoặc bộ còn khóa (sửa tay) về bộ khởi đầu và báo; kiểm sau khi đã chuẩn hóa `flags`; chạy lại không đổi gì.
- **Hang (T-137, T-154; `core/state/dungeon.ts`, M6 §1–§5):** mỗi phòng là một vùng có id bằng id phòng; `roomOf(regionId, dungeons)` tra phòng. `UseGate` gọi `doorLockedReason` (cửa phòng i → i + 1 khóa khi phòng i chưa có trong `clearedRooms`; **phòng không có `encounterId` không bao giờ khóa**, suy từ dữ liệu chứ không từ bản lưu, nên mất `dungeons` khi nạp lại không kẹt ở Thềm Rễ, T-154) rồi `enterRoom`: lần đầu vào hang đặt `enterFlag` và phát `dungeon-entered {lines}` (`firstEntryLines`), tạo tiến trình rỗng nếu chưa có, phòng không trận thì xong ngay. `SubmitRound` thắng trận của phòng gọi `clearRoom` (một lần): `room-cleared`, phòng boss thì thêm `bossDefeated` và `boss-defeated`, rồi gọi móc `afterBossDefeated` trong cùng kết quả (T-140: hang có `DungeonDef.rescue {npcId, flag, narration, lines}` thì đặt cờ cứu, ví dụ `nhan-duoc-cuu`, và phát `npc-rescued {dungeonId, roomId, npcId, narration, lines}`; idempotent theo chính cờ cứu; móc nằm ở core nên màn trận nào thắng boss cũng đi qua, main chỉ hiện toast sau khi màn kết quả đóng); thắng trận có quái Nhiễm Gai thì phát `gai-tan {encounterId, speciesIds}` (loài gốc chạy về rừng, không thuần hóa). Thua trong hang về `respawnPoint` (Đài đang kích hoạt, chưa có thì cửa phòng 1), đội hồi đầy, phòng đã xong vẫn xong. `UseBrazier`: cần đứng ở phòng có Đài và vật `kind: 'brazier'` đúng id; thắp (nếu chưa), đặt `activeBrazier`, `checkpointId` = phòng, hồi đầy đội, `persist: true`, sự kiện `brazier-used {first}` rồi `party-healed`. `LeaveDungeon`: chỉ ở phòng có Đài **đã thắp**; ra `DungeonDef.entrance` (`regionId`, `spawnId`; Khe Gai ở Lối Rễ), `persist: true`, sự kiện `region-entered`. Cả hai từ chối khi đang trận hoặc chờ thuần hóa. Trận trong hang có id khác id vật neo: `game/interact.ts` `encounterIdAt(region, anchorId)` tra điểm gặp theo vùng và `anchorId` (không có thì coi id vật neo là id điểm gặp, như M1–M5). Selector `dungeonRegionView` cho tầng game/render: cổng còn khóa và điểm gặp đã xong.

## 6. Combat ba ô

Từ T-134 (M6) trận có **ba ô địch**. Trận một địch (M1–M5) là trường hợp riêng: địch đứng ô giữa, cho cùng kết quả và cùng chuỗi sự kiện như trước (kiểm bằng `tests/combat/t134-compat.test.ts`: 120 kịch bản so với bản vàng sinh từ bộ giải quyết cũ, chỉ khác trường mới `enemySlot`). Luật đầy đủ: `docs/design/M6-hang-re-gai.md` mục 3.

```ts
type Slot = 0 | 1 | 2;                       // trái, giữa, phải (cả ô ta lẫn ô địch)
interface BattleIntent { intentId: string; targetSlot: Slot | null;   // đã khóa khi công bố
                         targetSlots?: Slot[] }                        // chỉ có ở ý định diện rộng (hai-o, ca-hang)
interface EnemyCombatant {
  speciesId: SpeciesId; variant: 'thuong' | 'nhiem-gai' | 'boss';
  hp: number; maxHp: number; loopIndex: number;
  playerDamagePct: number;                   // 100 thường, 50 sau Xòe Tán
  exposedPct: number;                        // 100 thường, 150 sau Húc Vỏ bị chặn hoặc sau khi vỡ giáp
  intent: BattleIntent;                      // ý định đã khóa cho vòng này
  armor?: number; phase?: 1 | 2; exposedRounds?: number;   // chỉ địch có Giáp Gai / hai giai đoạn
}
interface BattleState {
  encounterId: string; round: number;        // bắt đầu 1
  phase: 'lap-lenh' | 'thang' | 'thua';
  slots: [PetUid | null, PetUid | null, PetUid | null];
  fighters: Record<PetUid, { speciesId: SpeciesId; level: number; hp: number; maxHp: number; focus: 0 | 1 | 2 }>;   // speciesId/level để tra đòn, kỹ năng theo cấp (T-038)
  enemies: [EnemyCombatant | null, EnemyCombatant | null, EnemyCombatant | null];   // địch gục giữ ô với hp 0
  spikes: Record<Slot, number>;              // số vòng Ô Gai còn lại trên từng ô ta
}
type PetCommand = { kind: 'danh-thuong'; targetEnemySlot?: Slot } | { kind: 'ky-nang'; targetEnemySlot?: Slot }
                | { kind: 'phong-thu' } | { kind: 'doi-cho'; withSlot: Slot };
interface RoundPlan { round: number; commands: Record<PetUid, PetCommand> }

resolveRound(battle: BattleState, plan: RoundPlan, data: GameData):
  { ok: true; battle: BattleState; events: BattleEvent[] } | { ok: false; reason: string }
```

`GameData` gộp các bảng dữ liệu (species, skills, intents, encounters, tamings) và sống ở `src/core/data/game-data.ts`; combat và thuần hóa nhận nó qua tham số. Cấp vượt độ dài bảng theo cấp thì lấy phần tử cuối. Khi `phase` thành `thang`/`thua`, `round`, `loopIndex`, `intent` của từng địch giữ nguyên.

Dữ liệu điểm gặp: `EncounterDef.enemies?: [EncounterEnemyDef | null, ×3]` (`speciesId`, `variant?`, `hp`, `intentLoop`, `armor?`, `phase2IntentLoop?`). Không khai `enemies` thì dựng một địch ô giữa từ `speciesId`, `enemyHp`, `intentLoop`. Có `enemies` thì ba trường đó phải khớp địch trái nhất (`validateData` kiểm). `EncounterDef.elementCounter?: true` bật luật hệ khắc và vỡ giáp cho trận đó (mặc định tắt, nên trận M1–M5 không đổi). Loài thêm `SpeciesDef.element?` (`mam`, `da`, `hon`, `di-tinh`, `gio`); `skillId` thành tùy chọn cho thực thể chỉ làm địch (Lõi Gai, Mẹ Rễ Ngược).

`resolveRound` là hàm thuần. Cùng đầu vào cho cùng đầu ra, không dùng rng. Thứ tự một vòng:

1. **Kiểm.** `battle.phase === 'lap-lenh'` và `plan.round === battle.round` (gửi lặp hoặc gửi sau khi trận đã kết thúc bị từ chối). Mỗi pet còn HP có đúng một lệnh. Tối đa một `doi-cho`, ô đích có pet còn HP và khác ô mình. `ky-nang` cần Tập trung ≥ 1. Lệnh đánh (`danh-thuong`, `ky-nang` kiểu sát thương) có `targetEnemySlot` thì ô đó phải có địch còn HP; **có từ hai địch sống mà thiếu `targetEnemySlot` thì lệnh không hợp lệ**; một địch sống thì bỏ được.
2. **Đổi chỗ trước.** Hoán đổi hai pet. Pet khởi xướng mất lượt. Pet kia giữ lệnh của nó.
3. **Ô Gai.** Mỗi ô ta có gai (`spikes[slot] > 0`): pet còn HP đứng đó mất `max(1, floor(maxHp × 10 / 100))` HP (`o-gai-dam`, có thể `pet-guc`), rồi gai bớt một vòng (về 0 thì `o-gai-het`). Đặt sau đổi chỗ nên gai nằm trên ô: pet đổi ra thì không mất, pet đổi vào thì mất. Cả đội gục ở bước này thì vòng kết thúc `thua`, địch không ra đòn.
4. **Lệnh còn lại** theo ô trái → giữa → phải sau hoán đổi. Lệnh gắn với `PetUid`. Đòn đánh vào `targetEnemySlot` (hoặc địch sống duy nhất). Mục tiêu đã gục trước lượt pet thì pet đánh địch sống trái nhất và phát `doi-muc-tieu` (tất định). Mọi địch về 0 thì dừng cả vòng, `phase = 'thang'` (`resolveRound` không tạo `pendingTaming`; `applyCommand(SubmitRound)` làm việc đó).
5. **Địch còn HP thi triển ý định** theo ô địch trái → phải, mỗi địch vào các ô ta đã khóa của nó. Ô không có pet còn HP thì đòn trượt (`truot`). `targetSlot` null thì không đánh ai, chỉ áp `effect`. Vỏ Xoắn phản đòn vào chính địch vừa đánh nếu pet còn HP và `power > 0`. Địch đang `choang` chỉ phát `dich-choang`. Dừng khi cả đội đã gục.
6. **Kết vòng.** Kiểm thắng trước (mọi địch gục, kể cả do phản đòn) → `phase = 'thang'`. Rồi kiểm thua: cả đội gục → `phase = 'thua'`. Còn không: hết hạn hiệu ứng của vòng này, `round + 1`, mỗi địch còn HP: `loopIndex = (loopIndex + 1) % độ dài vòng ý định` (vòng giai đoạn 2 nếu `phase === 2`), công bố ý định mới và khóa ô. Địch gục không công bố.

**Công bố ý định:** lấy `IntentDef` tại `loopIndex`. `preferSlot` null → `targetSlot` null. Nếu ô `preferSlot` có pet còn HP thì nhắm ô đó, nếu không nhắm ô còn HP đầu tiên từ trái. Riêng Ô Gai một ô (`effect: 'o-gai'`, `area` đơn) **luôn khóa đúng `preferSlot`**, kể cả ô trống hay pet đã gục (T-147 G3), để vòng gai Lõi Gai tất định; gai ở ô đó không đâm ai vì chỉ đổi chỗ được giữa hai pet còn HP. Ô khóa không đổi trong vòng. Ý định diện rộng khóa thêm `targetSlots`: `hai-o` là ô nhắm cùng ô kề phải (ô phải thì lấy ô kề trái), `ca-hang` là cả ba ô.

**Sát thương** (chỉ khi `power > 0`, số nguyên):

- Địch đánh pet: `max(1, floor(power × (100 − giảm) / 100))`. Ý định diện rộng: `power` thay bằng `max(1, floor(power × 60 / 100))` (`hai-o`) hoặc `× 40` (`ca-hang`) rồi mới giảm, mỗi ô riêng. `giảm` chỉ tính của **chính pet đứng ở ô bị đánh** trong vòng này, lấy mức cao nhất: Phòng thủ 50, Tán Che theo cấp, Vỏ Xoắn 50.
- Pet đánh địch: `max(1, floor(power × exposedPct × playerDamagePct / 10000))`, rồi nếu điểm gặp có `elementCounter` và hệ của pet khắc hệ của địch thì `floor(× 150 / 100)`. Vòng khắc: Mầm › Đá › Hồn › Dị Tinh › Gió › Mầm (`src/core/data/elements.ts`).
- Phản đòn Vỏ Xoắn: số cố định theo cấp, không nhân hệ số nào.
- Ô Gai: xem bước 3.

**Hiệu ứng theo vòng** (mỗi địch có hiệu ứng riêng):

- Xòe Tán (`effect`): đặt `playerDamagePct = 50` của địch đó cho **vòng kế tiếp**, về 100 khi vòng đó kết thúc. Xòe Tán có `power 0`, nên Phòng thủ ở vòng đó không có tác dụng gì.
- Húc Vỏ "bị chặn" = đòn trúng pet, `power > 0` và `giảm > 0`. Khi đó `exposedPct = exposesOnBlocked` (150) của địch đó cho **mọi đòn của người chơi ở vòng kế tiếp**, về 100 khi vòng đó kết thúc.
- `effect: 'o-gai'`: đặt `spikes[ô] = 2` cho mỗi ô ý định đã khóa (làm mới, không cộng dồn), phát `o-gai-dat`. Chạy sau phần sát thương của ý định.
- Giáp Gai (địch có `armor`, chỉ khi điểm gặp bật `elementCounter`): mỗi đòn pet khắc hệ địch còn sống bớt 1 mảnh (`mat-giap`). Về 0 thì `vo-giap`: ý định **công bố cho vòng kế** bị thay bằng `choang` (ý định đã khóa cho vòng này vẫn chạy), và địch chịu ×150 trong 2 vòng kế (`exposedRounds`). Giáp không tự hồi.
- Giai đoạn: địch có `phase2IntentLoop` mà HP ≤ 50% maxHp lần đầu (sau đòn pet hoặc phản đòn) thì `doi-giai-doan`: `phase = 2`, `armor` hồi về giá trị khai báo, `loopIndex = 0`, vòng ý định kế tiếp lấy từ `phase2IntentLoop`. Chỉ một lần.
- Vỡ giáp và đổi giai đoạn trong cùng một vòng (M6 §3.7): **đổi giai đoạn thắng**. Vỡ trước rồi đổi (T-147 G2) hay đổi trước rồi vỡ (T-154) đều cho cùng kết quả: không `choang`, ý định vòng kế là ý định đầu giai đoạn 2, ×150 vẫn áp 2 vòng (`exposedRounds = 2`). Cuối vòng, địch đã đổi giai đoạn trong vòng này đặt lại `armor` về giá trị khai báo (bóc mấy mảnh sau khi đổi cũng không tính). Không phát sự kiện mới cho lần đặt lại này. Lớp trên hiện **chưa** đọc `armor` từ trạng thái: nhật ký trận chỉ in theo sự kiện `mat-giap`/`vo-giap`/`doi-giai-doan`, nên ở ca đổi giai đoạn rồi vỡ giáp, nhật ký dừng ở "(còn 0)" và "Giáp Gai của … vỡ! Nó choáng và lộ điểm yếu." trong khi trạng thái là giáp 2, không choáng. Hiển thị giáp từ trạng thái và sửa câu `vo-giap` theo cả vòng là việc của T-138 (`ui/battle-model.ts`). Test: `tests/combat/t147-review.test.ts`.

**Tập trung** riêng từng pet, 0–2, bắt đầu 0. Đánh thường +1 (kẹp 2). Kỹ năng −1. Pet gục bỏ lệnh chưa chạy.

**Sự kiện** thêm ở T-134: mọi sự kiện của địch mang `enemySlot`; mới có `doi-muc-tieu`, `mat-giap`, `vo-giap`, `doi-giai-doan`, `dich-choang`, `o-gai-dat`, `o-gai-dam`, `o-gai-het`; `pet-danh` có `elementCounter: true` khi đòn khắc hệ; `y-dinh-moi` có `targetSlots` khi diện rộng. Sự kiện `encounter-started` (state) mang ý định của địch trái nhất.

**Lớp trên (tạm tới T-138):** `ui/battle-model.ts` dựng `leadEnemySlot`/`leadEnemy` (địch sống trái nhất) cho thẻ ý định, thanh HP và `StageView.enemy` (có `slot`); sân 3D chỉ dựng một địch và bỏ qua sự kiện của địch ô khác; `buildPlan` tự thêm `targetEnemySlot` = địch hiển thị khi có từ hai địch sống. Sân ba địch, chọn ô địch và hiển thị Ô Gai, giáp, hệ là T-138.

### Chỗ lệch giữa GDD và GAME-BRIEF (PM đã giải quyết theo GAME-BRIEF)

| Điểm | GDD | Quyết định |
|---|---|---|
| Tập trung | Dùng chung cả đội | **Riêng từng pet** (GAME-BRIEF). |
| Đổi pet | Đổi với pet dự bị | **Đổi chỗ giữa hai ô trên sân**. Đội tối đa 3 nên không có dự bị trong trận. |
| HP Cú khi là đối thủ | 36 (bài cân bằng một mình) | `EncounterDef.enemyHp`: trận demo đủ 3 pet dùng **72**. Bài cân bằng "Nấm Ô Lv. 2 thắng Cú một mình, còn 18 HP" giữ làm test với encounter thử `cu-la-ban-thu` có `enemyHp: 36`. |

Ca nghiệm thu bắt buộc phải có test: ví dụ Gió Quặt đổi chỗ trong GAME-BRIEF; Phòng thủ trước Húc Vỏ (12 → 6, đòn kế 6 → 9); bài cân bằng Cú 36 HP; gửi cùng `RoundPlan` hai lần chỉ xử lý một lần, kể cả ở vòng thắng; Vỏ Xoắn phản đòn hạ địch ở bước 4 cho thắng chứ không thua; đánh lại điểm gặp đã thuần hóa bị từ chối.

### Trận 1v1 (T-159, trận mặc định)

- Luật: `src/core/duel` (thuần TS). Số và luật phụ còn là đề xuất nằm gọn trong `rules.ts` (`foeHpPct.boss = 50`, tức trùm 125 HP).
- Phiên: `StartEncounter.mode` là `'mot-mot'` hoặc `'ba-o'`; trạng thái ở `SessionState.duel`, lệnh `submitTurn`, sự kiện `duel-started`, `turn-resolved`. **Không ghi vào bản lưu**, định dạng bản lưu không đổi.
- `src/game/duel-playback.ts` đổi sự kiện của lượt thành nhịp diễn. HP, chữ và kết quả trên màn chỉ đổi khi đòn chạm.
- `src/render/duel` vẽ pixel bằng phần mềm (T-163): `raster.ts` là lưới 688×384 ô số thứ tự màu, bảng 41 màu, `rig.ts` ghép pet từ mảnh bằng phép dời nguyên texel, `fx.ts` là chiêu. Canvas chỉ lớn bằng phần nhìn thấy rồi phóng số nguyên bằng CSS. `src/game/pixel-view.ts` tính cỡ texel, sân và HUD dùng chung (`--px`).
- `src/ui/DuelScreen.ts` là HUD (DOM, phông DCVG Pixel, khung 9 mảnh); hai bên không import nhau, `main.ts` nối. Renderer 3D dừng khi trận mở và chạy lại khi đóng.
- Hình: `src/assets/duel-px`, sinh bằng `scripts/duel/pixel/dung.sh` (xem README cùng thư mục).
- Trận ba ô cũ chỉ còn mở bằng `?e2e=1&tran=cu` để giữ các bài kiểm tra cũ.
- Chơi thử riêng trận: `/thu-tran.html` khi `npm run dev`, hoặc `node scripts/duel/build-thu.mjs <thư mục ra>`.

## 7. Bản lưu

- Một khóa `localStorage`: `dcvg.save`. Ghi toàn bộ snapshot `SaveV2` (`SaveLatest`) dạng JSON sau mỗi lệnh có `persist: true`.
- `SaveStore.write(json): { ok: true } | { ok: false; reason }` chạy **đồng bộ** (localStorage). `game/` vẫn xử lý lệnh tuần tự (hàng đợi) để sau này đổi sang ghi async không phải sửa luật.
- Lệnh `persist: true`: `game/` chỉ áp trạng thái mới và phát sự kiện **sau** khi ghi thành công. Ghi lỗi: giữ trạng thái cũ, giữ nguyên `CommandResult` đã tính, hiện **Thử lại**; Thử lại ghi lại đúng kết quả đó (áp cho mọi lệnh, không riêng `RollTrace`). Lệnh `persist: false` áp và phát sự kiện ngay.
- `migrate(raw: unknown): { ok: true; save: SaveLatest } | { ok: false; reason }`. Mỗi phiên bản mới thêm một bước `vN → vN+1` và test với file mẫu cũ trong `tests/fixtures/saves/`.
- `validate` sửa nhẹ: HP kẹp về khoảng hợp lệ, ID tham chiếu không tồn tại thì bỏ, `party`/`followerUid` phải thuộc `pets`, follower không được là pet mượn. **Trước khi** bỏ bất cứ gì, chép bản thô sang khóa `dcvg.save.bak`.
- `version` lớn hơn bản mới nhất mà code biết: từ chối nạp, không ghi đè, báo người chơi cập nhật game.
- **Bản lưu V2 (T-136, M6 §6):** `LATEST_VERSION = 2`, `SaveLatest = SaveV2`; `SaveV1` giữ lại làm kiểu mô tả bản cũ (không có `dungeons`). `MIGRATION_STEPS[1]` chỉ thêm `dungeons: {}` nên bản V1 hợp lệ tải thành V2 hợp lệ và **không báo sửa** (`repaired` rỗng); nhưng `loadGame` vẫn chép bản gốc sang `.bak` khi phiên bản của nó nhỏ hơn `LATEST_VERSION` (T-147 G5), vì lần ghi kế tiếp sẽ thay nó bằng phiên bản mới; không chép được thì không nạp. Bản build cũ (`latest = 1`) gặp V2 đi đường `phien-ban-moi` đã có: từ chối nạp, giữ nguyên bản lưu. Dữ liệu hang: `core/data/dungeons.ts` (`DUNGEONS: Record<DungeonId, DungeonDef {id, name, rooms: RoomDef[], bossRoomId, entrance?, enterFlag?, firstEntryLines?}>`, `RoomDef {id, name, brazier, encounterId?}`: `encounterId` là trận chặn cửa đi tiếp, bỏ trống = phòng không trận (Thềm Rễ); `entrance {regionId, gateId, spawnId}` là cổng vào phòng 1 và chỗ đứng khi ra hang; `enterFlag` đặt khi lần đầu vào hang, kèm `firstEntryLines`; hiện có `hang-re-gai` với 5 phòng `hrg-1-cua-re`, `hrg-2-loi-gai` (Đài), `hrg-3-hanh-lang-gai`, `hrg-4-them-re` (Đài), `hrg-5-long-re` (boss)), nằm trong `GameData.dungeons` và `ValidateContext.dungeons?` (mặc định `DUNGEONS`; `defaultValidateContext()` truyền sẵn); `validateDungeons` trong `validateData`. Id phòng là id ổn định để T-137 dùng làm id vùng. `validateSave` chuẩn hóa từng hang độc lập, một lượt: hang lạ bị bỏ; `clearedRooms` chỉ giữ phòng có thật, `litBraziers` chỉ giữ phòng có thật **và** có Đài; trùng bị loại (giữ thứ tự xuất hiện đầu); `activeBrazier` không thuộc `litBraziers` (chưa thắp hoặc id lạ) thì về `null`, không tự thắp thêm Đài; `bossDefeated` mà thiếu phòng boss trong `clearedRooms` thì thêm phòng boss; ngược lại phòng boss đã có trong `clearedRooms` mà `bossDefeated` false thì đặt `bossDefeated = true` (T-154); sai kiểu hoặc thiếu trường con thì về mặc định; mọi thay đổi đều báo trong `repaired` (nên kích hoạt `.bak`); thiếu hẳn `dungeons` trong bản V2 cũng báo; chạy lại trên kết quả không đổi gì. `validateSave` ghi `version: LATEST_VERSION` (không viết cứng số). Cờ `nhan-duoc-cuu` (`FLAG_NHAN_DUOC_CUU`) nằm trong `KNOWN_FLAGS`. Game mới có `dungeons: {}`. Test: `tests/save/t136-dungeons.test.ts`, `tests/state/t154-hang.test.ts` (bản lưu đứng trong phòng hang, mất tiến trình), `tests/game/t154-boot.test.ts` (`planBoot`/`planRecovery` khi đứng ở phòng có Đài).
- Tải lại giữa trận: không lưu trận; về `checkpointId` trước trận với HP đã lưu. Tải lại sau chiến thắng: `pendingTaming` mở lại màn thuần hóa.

Quyết định khi làm T-018 (PM duyệt 2026-12-11):

- `SaveStore.read` trả `null` chỉ khi chưa có khóa; đọc lỗi thật thì ném lỗi, `loadGame` trả `loi` với `canStartNew: false` để không ghi đè bản cũ.
- `migrate` chỉ xử lý phiên bản; nội dung luôn phải qua `validateSave(unknown, { species })`. Không truyền `species` thì chỉ kẹp HP ≥ 0.
- `ValidateContext` gồm `species?` (kẹp HP, kiểm loài), `encounters?` (đối chiếu thuần hóa đang chờ và dấu vết; mặc định `ENCOUNTERS`) và `hunts?` (đối chiếu dấu vết với `HUNTS`; mặc định `HUNTS`, T-096). `defaultValidateContext()` của `loadGame` truyền `species` và `hunts`; test tiêm bảng giả qua cùng các khóa.
- `loadGame` không bao giờ ghi khóa chính; bản đã sửa chỉ nằm trong bộ nhớ tới lệnh `persist` kế tiếp. Không chép được `.bak` khi cần sửa thì không nạp.
- **Bù móc sau boss khi nạp (T-140):** sau `validateSave`, `loadGame` gọi `backfillBossHooks` (`core/state/dungeon.ts`): mỗi hang `bossDefeated` chạy lại `afterBossDefeated`, móc tự bỏ qua khi đã có hiệu lực. Bản lưu đã thắng boss ở bản build chưa có móc (thiếu cờ `nhan-duoc-cuu`) được bù cờ, sự kiện của móc trả trong `LoadResult.backfill` (`da-nap`), `planBoot` đổi thành `stories` (toast lời cứu). Không tính là sửa (`repaired` rỗng, không chép `.bak`): chỉ thêm cờ. Chưa ghi lại thì lần nạp sau bù lại và hiện lại lời. NPC có `requiresFlags` trên vật `npc` chỉ có mặt khi đủ cờ (`TalkToNpc` từ chối, `findInteractable` bỏ qua, `RegionScene` ẩn mô hình); `NpcDef.metFlag` (NPC không giao pet) đặt ở lần nói đầu (`firstLines`, lưu), sau đó `repeatLines`. Nhạn ở Trạm: vật `nhan` chờ `nhan-duoc-cuu`, `metFlag` `gap-nhan-o-tram`; Diệp sau kết demo mà đã cứu Nhạn thì nói `DIEP_AFTER_RESCUE_LINES`.
- Bản dự phòng xoay vòng hai bản: `.bak` chưa có hoặc trùng nội dung thì ghi `.bak`; khác thì chép `.bak` cũ sang `dcvg.save.bak.2` (đè) rồi mới ghi `.bak` mới. Không chép được thì không nạp.
- `session.dispatch` trả `Promise`; lệnh gửi từ trong listener xếp cuối hàng. Đang chờ Thử lại thì mọi lệnh khác bị từ chối. `retrySave` ghi lại đúng kết quả cũ, chỉ `savedAt` lấy giờ mới.
- `claimedRewardIds` lạ được giữ, không lọc.
- Chưa xử lý hai tab cùng ghi (để sau M5).

## 8. Thế giới

```ts
interface RegionDef {
  id: RegionId; continentId: string; worldId: string; name: string;
  size: { w: number; d: number };            // mét, mặt phẳng XZ
  spawns: Record<string, { x: number; z: number; facing: number }>;
  colliders: Array<{ kind: 'box'; x: number; z: number; w: number; d: number; rot?: number } | { kind: 'circle'; x: number; z: number; r: number }>;
  interactables: Array<{ id: string; kind: 'clue' | 'encounter' | 'gate' | 'npc' | 'care-bench' | 'trace-shrine' | 'field-obstacle' | 'observatory' | 'brazier'; x: number; z: number; radius: number; requiresFlags?: string[]; abilityId?: string }>;
  links: Array<{ gateId: string; toRegion: RegionId; toSpawn: string; requiresFlags?: string[] }>;
  props: Array<{ modelId: string; x: number; z: number; rot?: number; scale?: number }>;   // trang trí, không ảnh hưởng luật
}
```

- `field-obstacle` và `observatory` là vật mở bằng khả năng ngoài trận của pet đi theo: `UseFieldAbility {obstacleId}` chấp nhận hai loại này, đọc `abilityId` của vật (`che-mua` → cờ `mo-luong-mua`, `chi-cong` → cờ `chi-cong-xong`) và đòi pet đi theo (đang hiện) có `fieldAbilityId` khớp. `field-obstacle` là chướng ngại trên đường (`ria-luong-mua` ở Lối Rễ, che mưa). `observatory` là Đài Quan Sát ở Bãi Đá Chỉ Phương, nơi Chỉ Cổng kết demo (T-081). Chỉ Cổng là kết demo: trong cùng kết quả đặt cờ `chi-cong-xong` và trả mọi pet mượn (`loan:*`): bỏ khỏi sổ pet và `party`; pet đi theo là pet mượn thì chuyển sang pet sở hữu đầu tiên. Ô của pet mượn được điền lần lượt từ trái sang phải bằng pet sở hữu chưa ra sân, pet đi theo trước rồi theo thứ tự sổ pet; hết pet thì ô đó trống. Ô người chơi tự để trống không bị điền. Đội không để rỗng: nếu vẫn rỗng thì đặt pet đi theo hoặc pet sở hữu đầu tiên vào ô trái (T-154: Cú và Ốc thuần hóa lúc đội đầy Bọ Đèn chỉ vào sổ, nên kết demo đưa chúng ra sân; trước đó ô mượn để trống và người chơi vào hang chỉ có Nấm Ô). Hàm dùng chung là `returnLoans` (`core/state/field.ts`); D03 (`TalkToNpc diep` lần đầu, `core/state/npc.ts`) trả Bọ Đèn đầu bằng cùng hàm này (T-154 duyệt vòng 2), nên hai lần trả pet mượn theo một luật. Trước D03 người chơi chỉ sở hữu được Nấm Ô (Ốc và Cú ở sau luồng mưa, Che Mưa cần cờ D03), nên ở luồng thường D03 vẫn chỉ để trống ô Bọ Đèn. Phát `loans-returned {uids, speciesIds, joinedUids}` (`joinedUids` là pet vừa vào đội theo thứ tự ô; UI báo "Đã trả Bọ Đèn cho Diệp. Cú La Bàn, Ốc Bậc Thang vào đội."); chạy lại khi đã có cờ không đổi gì và Diệp không mượn thêm sau cờ này (T-097).
- Di chuyển và va chạm chạy trong `core/world` trên mặt phẳng XZ: nhân vật là hình tròn bán kính 0,35 m, trượt dọc vách. Độ cao chỉ là hiển thị ở M1.
- **Gờ đá (T-128):** `RegionDef.ledges?: Ledge[]` (`{ id, x, z, w, d, h, flag, steps }`, hộp không xoay) và `Collider.ledgeId?` (vật cản thuộc gờ, không được vẽ như vách). Gờ chặn đi bằng một collider `openWhenFlag: flag` (mặt gờ) và các thành mỏng `ledgeId` quanh mép chừa khe ở chân bậc, nên sau khi có cờ chỉ lên được qua bậc. `core/world/ground.ts` `groundHeight(region, x, z, flags)` trả độ cao mặt đứng (0 trên đất, `h` trên gờ, độ cao bậc trên các bậc; chỉ tính khi có cờ). Độ cao **chỉ để hiển thị**: luật di chuyển vẫn phẳng; `main.ts` làm mượt `heroY`/`followerY` về `groundHeight` rồi đặt `y` của nhân vật và pet đi theo. `validateRegions` kiểm cờ và `ledgeId` của gờ, và bỏ qua collider `openWhenFlag` khi kiểm đối tượng có `requiresFlags` chứa cờ đó (phần thưởng trên gờ). Dữ liệu hiện có: Gờ Đá của Bãi Đá Chỉ Phương, `UseFieldAbility {obstacleId: 'go-da'}` với `dung-bac` (Ốc Bậc Thang) đặt cờ `bac:bai-da-go`; Hạt Mưa trên gờ là `clue` `hat-tren-go` (`requiresFlags` cờ đó, thưởng `go-da-hat-mua`, nhặt một lần qua `claimedRewardIds`). **Móc giữa vật và gờ (T-130):** `Interactable.opensLedge` (chướng ngại mở gờ nào) và `Interactable.onLedge` (vật chỉ dùng được khi nhân vật đứng trên mặt gờ). `core/state/field.ts` `obstacleFlag(region, i)` là nguồn duy nhất của cờ đặt khi mở chướng ngại: có `opensLedge` thì lấy `Ledge.flag` của gờ đó, còn lại theo khả năng (`che-mua` → `mo-luong-mua`, `chi-cong` → `chi-cong-xong`); `useFieldAbility` và `game/interact.ts` đều dùng hàm này nên cờ không bị khai hai nơi. `game/interact.ts` `standingOk(region, i, pos, flags)` đòi `groundHeight >= ledge.h` với vật `onLedge`, nên Hạt Mưa trên gờ không nhặt được từ mặt đất. `validateRegions` đòi mỗi `opensLedge` trỏ tới gờ có thật và có `abilityId`, mỗi gờ có ít nhất một chướng ngại mở nó, và `onLedge` trỏ tới gờ có thật. `visitedNodes` tính cờ bậc đá và thưởng trên gờ là đã tới Bãi Đá.
- `World → Continent → Region` theo GAME-BRIEF. Đường bộ, bến và cổng đều là `links` có điều kiện.
- Dữ liệu vùng là TS const trong `core/data/regions/`. Khi cần công cụ đặt vật thể, xuất/nhập JSON cùng schema.

## 9. Render và camera

- `render/Renderer`: một `WebGLRenderer` (không khử răng cưa, `outputColorSpace` sRGB, **không** tone mapping để giữ đúng màu bảng), DPR tối đa 1,5 (Balanced) hoặc 1 (Low). Có `rig` thì mỗi khung vẽ qua `PixelPass`, không có thì vẽ thẳng `camera`. `drawing = false` (T-153) bỏ lượt vẽ WebGL nhưng vòng requestAnimationFrame vẫn chạy mọi tick; `drawn` đếm khung đã vẽ.
- **Cảnh vật và đuốc của phòng hang (T-164):** `scripts/pixel/ham_nguc.py` vẽ nền, tường, vật cản; mỗi texel là mã vật liệu và bậc sáng, đèn chỉ dời bậc nên bảng màu không đổi. Đuốc là mảng `flames` của manifest (tấm có clip `chay`, vị trí theo texel của phòng, lớp `nen`, `vat` hoặc `truoc`); đuốc lớp `vat` vẽ và mờ cùng vật `prop`. Chỉ là hình, luật không đọc. `PixelHang` bật lớp `is-on` trên canvas để `ui.css` đổi HUD sang kiểu pixel khi ở trong hang.
- **Phòng hang pixel 2D (T-153):** năm phòng Hang Rễ Gai vẽ bằng Canvas 2D theo hướng T-161 C (khung 480×270 texel, phóng số nguyên, không làm mịn) thay cho `RegionScene` 3D. Ranh giới:
  - `src/render/pixel/` chỉ vẽ: `RoomView2D.render(frame: RoomFrame)` đọc `RoomFrame` (tầng game), không sửa trạng thái; hình và vị trí vật đọc từ atlas `src/assets/pixel/<phòng>/manifest.json` (đối chiếu hai chiều với dữ liệu vùng bằng test), nhân vật dùng chung ở `chung/`. Thay hình (T-162) chỉ cần thay PNG và manifest.
  - `src/game/pixel-room-mode.ts` (`PixelRoomFrames`) dựng `RoomFrame` từ kết quả tick của `main.ts` (chỗ đứng sau `stepHero`, độ cao, phím, pet trên `FollowTrail`, trạng thái bền qua `roomStateOf`). Không DOM, không engine; luật đi lại, va chạm, gợi ý, lệnh không có bản thứ hai.
  - `src/pixel-hang.ts` (tầng main) nối hai bên: `main.ts` gọi `hang.enter(def, facing)` cuối `loadRegion` và đổi phím bằng `hang.inputYaw(rig.yaw)` (camera 2D không xoay: yaw 0). Phòng hang có atlas thì hiện canvas `dc-hang2d` ngay sau canvas WebGL, dưới `#ui` (HUD, toast, menu vẫn ở trên), và `renderer.drawing = false`; sân trận 3D mở thì tạm vẽ 3D (cảnh 3D của phòng làm nền sân); vùng khác thì ẩn canvas, WebGL vẽ lại. `RegionScene` của phòng vẫn dựng (dữ liệu vùng, nền sân trận ba ô) nhưng không vẽ. Ảnh atlas nạp khi vào hang (phòng hiện tại trước, các phòng còn lại nạp nền; đệm theo tệp nên ảnh chung nạp một lần), bỏ khi ra hang. Lỗi ở bất kỳ bước nào của cảnh 2D (manifest sai: `atlasCatalog` bỏ riêng phòng đó, không ném lỗi lúc nạp module; thiếu hay hỏng ảnh; lỗi dựng, vẽ) thì phòng đó vẽ bằng 3D, ghi `console.error`, game chạy tiếp. Khi canvas 2D hiện, `main.ts` bỏ dò vật che 3D. `?hang3d=1` tắt cảnh 2D. Đầu dò e2e `window.__dcvgHang()` (chỉ khi `?e2e=1`).
- `render/CameraRig` (T-101, T-109): `OrthographicCamera` cố định, **yaw 45°** quanh trục y và hạ **30°**: mặt đất ra lưới hình thoi tỉ lệ 2:1 như ảnh mẫu T-091 v2 A (mỗi mét theo x hay z lên 0,354 m và sang ngang 0,707 m trên màn). Camera ở phía (+x, +z) nhìn về (-x, -z): trục +x của thế giới đi xuống-phải trên màn, +z đi xuống-trái, "bắc" (-z) đi lên-phải. Yaw là hằng (`YAW_DEG`, `CameraRig.yaw`), không xoay khi chơi; yaw 0 (T-101) vẫn dựng được qua tham số constructor (dùng trong test). `cameraBasis(yaw)` là hàm thuần cho trục phải, trục xa và hướng về camera trên mặt đất. Chiều cao khung nhìn = 0,572 x khoảng cách zoom (14–22, cuộn chuột đổi, nội suy), tức 10,3 m cao và 18,3 m rộng ở 16:9 khi zoom mặc định. Bám nhân vật bằng nội suy theo thời gian (không phụ thuộc FPS), dừng hẳn khi cách đích dưới 1 mm để khung đứng yên.
- **Input theo màn hình (T-109):** `core/world/move.inputToDir` giữ nguyên (W lên màn, D sang phải màn, chuẩn hóa chéo). `render/Input.screenToWorldDir(dir, yaw)` (hàm thuần) xoay vector đó theo yaw camera sang hướng thế giới: `x = sx*cos + sz*sin`, `z = -sx*sin + sz*cos`; `main.ts` gọi `screenToWorldDir(inputToDir(keys), rig.yaw)` rồi đưa vào `stepHero`. Core vẫn không biết camera, luật di chuyển và va chạm không đổi. Ở yaw 45°: W = (-x,-z), D = (+x,-z), W+D = thẳng -z, D+S = thẳng +x. Tám tổ hợp phím khớp đúng tám hướng 45° của thế giới nên đi chéo theo màn vẫn 5 m/s và mượt. Hướng mặt của nhân vật và vệt follower tính theo hướng thế giới nên không đổi cách xử lý; gợi ý E, cổng, vách mưa, vùng dựa trên tọa độ thế giới nên không phụ thuộc camera. Helper e2e `walkTo` dùng `keysForWorldDir` để đổi hướng thế giới cần đi sang tổ hợp phím.
- **Ánh sáng (T-109):** mặt trời đặt theo `sunHorizontal(yaw)`: hướng ngang về phía trên-trái màn (hoàn toàn bên trái, lệch 0,3 về phía xa camera), cách tâm vùng 14,4 m ngang, cao 22 m. Nên mặt trái (hướng +z) của khối sáng nhất, mặt phải (+x) tối nhất, bóng đổ sang phải-xuống màn. Vùng vuông xoay 45° so với màn nên bản đồ bóng phủ nửa đường chéo vùng (`hypot(w,d)/2 + 2`).
- `render/PixelPass` (T-101): hậu kỳ pixel.
  - **Lưới:** cạnh ô theo CSS = `round(cao / 180)` kẹp [3, 8] (4 px ở 720p, 6 px ở 1080p, cảnh luôn 180 hàng texel); cạnh ô theo px thiết bị = `round(ô CSS x DPR)`, luôn nguyên nên mọi texel vuông đều.
  - **Render target:** `ceil(buffer / ô) + 2` texel mỗi chiều (dư 1 texel mỗi cạnh), lọc nearest, không MSAA, kèm `DepthTexture`, ghi sRGB bằng phần cứng.
  - **Khóa pixel:** mỗi khung `CameraRig.framePixels` làm tròn điểm nhìn vào lưới texel trong mặt phẳng camera (trục phải = `cameraBasis(yaw).right`, trục lên = `forward*sin + y*cos`; cả hai theo yaw 45° nên lưới texel nằm theo hình thoi); phần lệch dưới 1 texel trả về và `PixelPass` dịch ảnh khi phóng lên màn bằng số **nguyên** px thiết bị. Nên vật tĩnh luôn rơi vào cùng texel (không rung, không nhòe), chuyển động camera vẫn mượt tới từng px thiết bị.
  - **Phóng lên màn:** một tam giác phủ màn, shader `texelFetch` (nearest) từ render target; DOM (HUD, nhãn, trận, Đài, bản đồ) nằm trên canvas nên không bị pixel hóa.
  - **Viền tối** (`#3A2A3F`, 1 texel, chỉ ở Balanced): texel nào có láng giềng bốn hướng gần camera hơn quá 0,3 m (đọc từ depth texture) thì thành viền, tức viền nằm ngoài hình bóng của vật gần. Chỉ viền hình bóng, không có viền trong mặt phẳng. Low bỏ viền (và bóng đổ).
  - **Bóng chia bậc:** `MeshToonMaterial` dùng chung một `gradientMap` 4 bậc (0,5 / 0,72 / 0,86 / 1) trong `AssetCache`.
- **Làm mờ vật che:** mỗi khung, tia tới nhân vật; mesh có `userData.occluder` trúng tia thì opacity về 0,35 trong 0,15 s, ra khỏi tia thì trở lại. Không đẩy camera. Camera trực giao nên tia **song song hướng nhìn mới (yaw 45°, lấy từ `camera.getWorldDirection`)**, xuất phát từ mặt phẳng camera thẳng hàng với ngực nhân vật (camera phối cảnh vẫn dùng tia từ vị trí camera). Bản sao material khi mờ tắt `depthWrite` để nhân vật phía sau vẫn có viền.
- `render/AssetCache`: đếm tham chiếu geometry/material/texture/GLB. `RegionScene.dispose()` trả tham chiếu; về 0 thì `dispose()`. Kiểm bằng `renderer.info.memory` sau 5 lần qua cổng.
- Phong cách: pixel 2.5D dạng 3D lọc pixel (T-091 v2 A), theo `docs/art/PET-GUIDE.md` mục 3–4 và bảng màu T-102 (`render/palette.ts`, `PAL` trong `pets/PetModel.ts`). Nền cảnh kem-đào `#FFD9BD`.
- **Môi trường (T-110):** `render/props/`. `ground.ts` dựng mặt đất một BufferGeometry, màu theo đỉnh, lưới ô hai tông xen kẽ theo chẵn lẻ để lưới hình thoi đọc được dưới camera 45°, cộng lớp đất ở mép đảo. Đạo cụ low-poly (`models.ts`, `scatter.ts`) theo `docs/art/proposals/T-106-moi-truong-pixel/a-ghi-chu.md`; vật lặp dùng `InstancedMesh` trong `RegionScene.ts`. Vách mưa (`rain.ts`) đọc rõ là vật chắn. Mô hình tạm M1 (khối trụ) đã được thay.
- **Pet trong cảnh (T-111):** `render/pets/`. `PetModel.ts` có `PetParts` (dựng từ khối nguyên thủy, giữ khóa cache, trả lại khi `releaseAll`) và `PetPose(s: GaitSample | null)` (T-152): `s` là mẫu khung từ `GaitClock` (dáng + chỉ số khung), `null` về đúng tư thế nghỉ. `species.ts` có `SPECIES_BUILDERS` cho Nấm Ô, Bọ Đèn, Cú La Bàn và Ốc Bậc Thang (T-118), loài lạ rơi về `fallback`. `PetView.ts` là một pet: `group > bob > body`, nhịp bước do `GaitClock` (theo ms thật, `stepAmp` làm mượt biên độ), không phụ thuộc FPS.
- **Nhân vật trong cảnh (T-118):** `render/HeroView.ts` và `hero-models.ts`, hai mô hình riêng `nam` và `nu` (`HeroBodyId`, theo T-075 C). `main.ts` gọi `setBody(...)` theo `persistent.hero.body` trong bản lưu (thiếu thì `nam`); `setBody` cùng thân thì không làm gì. Đầu dò e2e đọc `heroBody` (bản lưu) và `heroModel` (mô hình đang dựng). **Trang phục (T-125):** `buildHero(body, parts, outfit)` dựng ba bộ cho mỗi thân; bộ đổi dáng dùng chung khung chân/tay/đầu và nhóm hoạt ảnh (`torso`, `legL/R`, `armL/R`) nên khung chuyển động T-124 áp như cũ và số mesh vẫn <= 6 (test `tests/render/t125-outfit-view.test.ts`). `HeroView.setBody(body, outfit)` dựng lại khi đổi một trong hai; `main.ts` truyền `heroOutfit(hero)` mỗi khung. Trùm Rễ Đêm có viền tím nhạt ở mép mũ trùm, mặt chọc qua vỏ mũ để vẫn thấy một phần mặt, dải sẫm ngang trán, gấu áo viền sáng, khóa vàng ở cổ (lưu ý T-105: bộ này che mặt và tối trên nền tím).
- **Gộp mesh (`PetParts.mergeUnits`, T-110/T-118):** gộp mọi mesh của từng đơn vị hoạt ảnh (chân, tay, thân, vỏ) thành một mesh màu theo đỉnh, giữ pháp tuyến; vật liệu trong suốt giữ nguyên. Chỉ gọi lúc nghỉ, trước khi dùng pose. Mục đích là giữ số lượt vẽ trong ngân sách: e2e `tests/e2e/t110-env.e2e.ts` đếm `drawElements*` mỗi khung và đặt trần 90 lượt cho trạm, Lối Rễ, Bãi Đá và khung có vách mưa.
- **Sân trận 3D (T-114):** `render/BattleStage.ts`, bố cục thuần trong `stage-layout.ts`. Ba ô ta cách nhau 1,9 m ở phía gần camera, địch cách phía trước 2,0 m, nhân vật đứng sau và lệch trái (`HERO_SIDE`). Sân chỉ **phản ánh**: `setView(StageView)` nhận `stageView(...)` từ `ui/battle-model.ts` (ô trái/giữa/phải, địch, ô đang chọn `activeSlot`, ô bị nhắm `targetSlot`) và `play(events)` nhận sự kiện đã tính, mỗi hành động cách `BEAT_SEC` = 0,6 s. Vòng sáng và dấu nhắm nằm trong cảnh; HUD DOM của trận không đổi. Sân không giữ luật, không đổi trạng thái. **`StageView` ở `src/game/stage-view.ts` (T-130 G1):** kiểu này nằm ở tầng game vì `ui` dựng nó (`ui/battle-model.ts` `stageView`) và `render` đọc nó, mà hai tầng ngang hàng không được import nhau; `tests/boundary.test.ts` kiểm render không import ui và ngược lại. **Hàng đợi vòng (T-131):** người chơi chốt vòng mới ngay khi giao diện đổi vòng, lúc sân còn diễn vòng trước, nên `play(events)` xếp hành động đầu của vòng mới tại `max(tl, queueEnd)` (`queueEnd` là giờ tiếp theo sau hành động cuối đã xếp, cách `BEAT_SEC`) thay vì tại `tl`. Nếu chạy chồng, đòn dở của vòng trước chạm vào bên vừa nhận cú đánh cuối và đẩy nháy trắng sát lúc gục (đây là nguyên nhân gốc ca e2e `t129-guc-nhay` lúc qua lúc đỏ). Hệ quả: sân có thể còn diễn sau khi màn kết quả DOM đã hiện; e2e chờ bằng đầu dò `stage` (`enemyDown`, `downSettled`) chứ không chờ thời gian cố định. **Thua trận (T-130 G4):** `region-entered` tới lúc `battleScreen` còn mở thì `main.ts` chỉ ghi `pendingRegion` (core đã đưa người chơi về Trạm và hồi đội, bản lưu đã đổi) và giữ nguyên vùng hiển thị cùng sân 3D để khung gục vòng cuối chiếu hết; `onDone` (đóng màn kết quả) mới `closeStage()`, `loadRegion(pendingRegion)` và hiện lại HUD. Thắng trận không dùng `pendingRegion`. **Tua sân (T-132):** hàng đợi T-131 làm sân trễ dần so với thẻ HUD nếu chốt nhanh, nên `BattleScreen` nhận qua deps `stageBusy()` và `onFastForward()` (nối ở `main.ts`, UI không import render). `BattleStage.busy` = còn beat, `tl < queueEnd`, hoặc còn khung/nháy. Bấm Chốt/Enter khi sân bận: `fastForward()` chạy nốt lịch theo bước 0,05 s (mỗi beat đúng một lần, cùng thứ tự), đặt pet về ô đích, áp gục ở khung cuối, trả vật liệu nháy, `VfxLayer.flush()` kết thúc dải một lần; rồi chốt ngay nếu đã đủ lệnh (`submitIntent` trong `battle-model.ts`), nếu chưa đủ lệnh thì chỉ tua. Nút hiện `Đang diễn…` khi sân bận. Màn kết quả không đổi: Enter đóng ngay (đóng là gỡ sân).
- **Hiệu ứng chiêu (T-112):** `render/Vfx.ts` và `vfx-defs.ts`. Mỗi lần phát là một quad hướng về camera, dùng texture nearest, chạy theo ms (`dt`), không ghi độ sâu nên không thành viền. Dải 8 khung 30×30 texel trong `src/assets/vfx/<id>.png`, sinh bằng `scripts/vfx/gen-strips.py` từ `docs/art/proposals/T-107-vfx-pixel/` (Python thuần, không PIL). `VFX[id]` khai `msPerFrame`, `anchor` (texel) và `lift` (mét). `attackVfxId(loài, 'danh-thuong' | 'ky-nang')` chọn dải theo loài; Ốc chưa có dải. Khe Gai chưa có vật thể nên chưa phát. Pet hoặc địch hết HP chỉ ngã **sau** cú đánh cuối trúng nó (T-129): `play(events)` hoãn áp trạng thái gục tới `HIT_SEC + HURT_SEC` sau khung chạm (sự kiện `pet-guc`/`dich-guc`), còn `setView` không có sự kiện phát (tải giữa trận) thì áp ngay. Khung Bị đánh nháy trắng 60 ms (`FLASH_MS`) bằng cách `PetView` gán tạm vật liệu trắng dùng chung lên mesh của đúng đơn vị đó rồi trả lại (không thêm mesh hay lượt vẽ).
- **Nhịp di chuyển (T-152):** `render/gait-defs.ts` (`GaitClock`, bảng ms từng khung) cho người (B: đứng 12, đi 16, chạy 14 khung) và pet (A: đứng 12, đi 16 khung). Giữ Shift để chạy (`main.ts` `HERO_RUN_SPEED` = 7 m/s, đi 5 m/s): tốc độ chạy 7 m/s **đã được PM duyệt 2026-12-23**. Pet đi theo nhận tốc độ thật từ `FollowTrail` (`FollowerView.update(..., speed)`) và chạy nhịp đi nhanh theo `speed / 5` khi vượt 5 m/s để chân không trượt. Đang có động tác một lần (đánh, bị đánh, gục) thì không chạy nhịp idle. e2e: `?heroGait=`, `?gaitFrame=`, `?hideHero=1` (ẩn người để chụp pet); `__dcvgProbe().gait`.
- **Cờ `?e2e=1&still=1` (T-115):** `render/still.ts` tạm dừng hoạt ảnh nền (vách mưa, đĩa Đài, nhịp thở pet trong trận, hiệu ứng lặp) để e2e so khung đứng yên giống từng byte. Chỉ bật khi có cả hai cờ; bản thường không bao giờ bật.

## 10. UI

- HTML/CSS chồng lên canvas, tiếng Việt, thiết kế 16:9, kiểm ở 1280×720 và 1920×1080.
- Phím: WASD và mũi tên (theo hướng màn hình, đổi sang hướng thế giới theo yaw camera), E tương tác, M bản đồ, P đội pet, **T Tủ đồ (T-125)**, R gọi/thu pet đi theo, Esc menu. HUD có dòng nhắc phím ở góc dưới trái. Combat dùng chuột và phím số 1–4.
- UI đọc `GameState` qua `game.subscribe`, gửi `GameCommand` qua `game.dispatch`. Nút gửi lệnh khóa tới khi nhận kết quả.
- Đầu dò cảnh pixel 2D của phòng hang (T-153): `window.__dcvgHang()` từ `src/pixel-hang.ts` (`active`, `shown`, `inputYaw`, `frames`, `glFrames`, `room`, `info`…, mục 9); helper `probe()` của e2e gộp vào trường `hang`, `walkTo` đổi tổ hợp phím theo `hang.inputYaw`.
- Đầu dò e2e (T-033, `src/game/probe.ts`): chỉ khi URL có `?e2e=1`, `window.__dcvgProbe()` trả ảnh chụp chỉ đọc `{regionId, hero:{x,z}, nearest, uiBlocking, screen, follower, heroBody, heroModel, stage, vfx, rendererInfo:{geometries,textures,programs}}` (`regionId` là vùng đang nạp ở render, `nearest` là id vật gần nhất hoặc null; `screen` là màn đang mở (`kham-pha`, `tran`, `thuan-hoa`, `doi`, `dai-do-vet`, `ban-do`, `ket-demo`, `tu-do`); `outfit` là `{worn, model, unlocked}` (bộ trong bản lưu, bộ đang dựng, các bộ đã mở; T-125); `stage` là sân trận hoặc null (`ours`, `down`, `downSettled` = số pet gục đã tới khung cuối của Gục, `enemy`, `enemyDown`, `flashing`, `ring`, `mark`); `vfx` là số hiệu ứng đang chạy và các dải đã phát). Không có `?e2e=1` thì không gắn gì. `window.__dcvg` vẫn chỉ có ở bản DEV.
- Tham số e2e (đọc ở `src/game/e2e-params.ts` `parseE2eParams(search, isFx)`, hàm thuần; chỉ có hiệu lực khi có `?e2e=1`, thiếu thì trả toàn giá trị rỗng; giá trị đến từ URL nên `fx` kiểm bằng `isFx` do bên gọi cấp, còn `hero`, `outfit`, `heroAct`, `seed` đối chiếu danh sách hoặc mẫu cố định, giá trị lạ bị bỏ): `seed=<số nguyên>` ép RNG tất định (`main.ts`, bản thường dùng đồng hồ); `hero=nam|nu` chọn sẵn thân khi tạo game mới; `still=1` tạm dừng hoạt ảnh nền (T-115, xem mục 9); `heroGait=di|chay|idle` và `gaitFrame=<0..99>` ghim nhịp và khung cho cả người và pet đi theo (T-152), `hideHero=1` ẩn người để chụp pet; `outfit=<id bộ>` ép bộ trang phục ở render để xem bộ còn khóa (T-125, không ghi bản lưu). Helper `startGame(page, body, calling, query)` trong `tests/e2e/helpers.ts` ghép các cờ này.
- **Tủ đồ (T-125):** `ui/OutfitScreen.ts` (phím T, đóng bằng T hoặc Esc; chỉ mở ngoài trận và ngoài các màn khác) với mô hình thuần `ui/outfit-model.ts`. Ba thẻ chân dung 14x22 texel phóng nearest 6x (`ui/hero-sprite.ts` `outfitSprite`, ảnh cắt từ T-105 C bằng `scripts/heroes/gen-outfits.py`); bộ khóa hiện mờ kèm lý do và `aria-disabled`. ←/→ dời ô chọn (cả bộ khóa, để đọc lý do), Enter hoặc bấm chuột gửi `SetOutfit`; bộ khóa chỉ hiện lời nhắn, không gửi lệnh.
- **Bản đồ M (T-113):** `ui/MapScreen.ts` đọc SVG `src/assets/maps/ban-do-m.svg` theo id. Nút `node-<id>` có thể bị gỡ nếu không có trong mô hình; `hit-<id>` nhận bấm và phím (Enter/Space) và đánh dấu nút chọn; `edge-<từ>-<đến>` là đoạn đường, nét liền khi đã mở, nét đứt mờ khi chưa mở; `flag-<id>` là Cờ Dấu Chân, hiện khi nút `visited` và bị gỡ khỏi SVG khi chưa tới; `layer-here`, `layer-zone-mo`, `layer-pin-ro` là vị trí bạn ở, vùng khoanh mờ (dấu mờ) và ghim điểm gặp (dấu rõ). Mô hình `mapModel` trong `ui/trace-model.ts` quyết định cái nào hiện.
- **Vùng đã tới (T-113):** `visitedNodes(persistent)` suy từ bản lưu, không thêm trường: vùng hiện tại và điểm hồi luôn tính; vùng khác tính khi có dấu vết (điểm gặp đã thuần hóa `tamed:<id>`, manh mối `inspect:` hay cờ mưa đã mở, Chỉ Cổng đã dùng). Hệ quả: ghé Lối Rễ mà chưa làm gì thì chưa có cờ.

## 11. Tầng model cho từng phần

| Phần | Tầng |
|---|---|
| `core/combat`, `core/save`, `game/` (ghi save, thử lại) | `dev-high` |
| `render/CameraRig` làm mờ vật che, `AssetCache`, đo hiệu năng | `dev`, lên `dev-high` khi đo hiệu năng hoặc `dev` hỏng một lần |
| `core/world`, `core/care`, `core/trace`, `ui/`, dữ liệu | `dev` |
| Test luật và playtest | `tester` |
| Duyệt sau combat/save và trước khi đóng mốc | `reviewer` |
