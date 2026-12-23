import type { DuelEvent, DuelPlan, DuelState } from '../duel/types';
import type { BattleEvent, BattleIntent, BattleState, RoundPlan } from '../combat/types';
import type { GameData } from '../data/game-data';
import type { Rng } from '../rng';
import type { OutfitId } from '../data/outfits';
import type { DungeonId, EncounterId, ItemId, PetUid, RegionId, RewardId, RoomId, SpeciesId } from '../ids';

// Hợp đồng: docs/ARCHITECTURE.md mục 4 và 5.
export type HeroBody = 'nam' | 'nu';
export type HeroCalling = 'do-dau' | 'cham-thu';
export interface Hero {
  body: HeroBody;
  calling: HeroCalling;
  /** T-125. Bộ đang mặc. Thiếu (bản lưu cũ) = `DEFAULT_OUTFIT`; `validateSave` luôn điền. */
  outfit?: OutfitId;
}

export interface PetInstance {
  uid: PetUid;
  speciesId: SpeciesId;
  level: number;
  hp: number;
  bond: number;
  isLoan: boolean;
}

export interface TraceState {
  id: string;
  speciesId: SpeciesId;
  quality: 'mo' | 'ro';
  clueIds: string[];
  inspectedIds: string[];
  encounterId: string;
  status: 'dang-theo' | 'mo-diem-gap' | 'xong';
}

export interface QuestState {
  completedSteps: string[];
  openedRoutes: string[];
}

/** Tiến trình một hang (M6 §6, T-136). Mọi id tham chiếu `DUNGEONS` (id hang, id phòng, phòng có Đài). */
export interface DungeonProgress {
  clearedRooms: RoomId[];
  /** Đài Lửa Tinh đang là điểm hồi sinh trong hang; luôn thuộc `litBraziers`. null = chưa có (về cửa phòng 1). */
  activeBrazier: RoomId | null;
  litBraziers: RoomId[];
  bossDefeated: boolean;
}

/** Phần bền: đúng các trường của SaveV2, trừ `version` và `savedAt` (tầng save thêm). */
export interface PersistentState {
  hero: Hero | null;
  regionId: RegionId;
  checkpointId: string;
  inventory: Record<ItemId, number>;
  pets: PetInstance[];
  party: [PetUid | null, PetUid | null, PetUid | null];
  followerUid: PetUid | null;
  followerVisible: boolean;
  quest: QuestState;
  claimedRewardIds: RewardId[];
  traces: TraceState[];
  pendingTaming: { encounterId: string; speciesId: SpeciesId; wrongTries: number } | null;
  flags: string[];
  /** V2 (T-136): tiến trình từng hang. Hang chưa vào thì chưa có khóa. */
  dungeons: Record<DungeonId, DungeonProgress>;
}

/** Phần trong phiên, không ghi ra bản lưu. `battle` chỉ có giữa `StartEncounter` và lúc trận kết thúc. */
export interface SessionState {
  hero: { x: number; z: number } | null;
  battle: BattleState | null;
  /** T-159. Trận 1v1 đang diễn ra. Không bao giờ có cùng lúc với `battle`, không ghi vào bản lưu. */
  duel?: DuelState | null;
}

export interface GameState {
  persistent: PersistentState;
  session: SessionState;
}

// Mỗi lệnh một kiểu riêng; thêm lệnh = thêm một dòng vào union, không sửa chỗ cũ.
export interface ChooseHeroCommand {
  kind: 'ChooseHero';
  body: HeroBody;
  calling: HeroCalling;
}
export interface EnterRegionCommand {
  kind: 'EnterRegion';
  regionId: RegionId;
  spawnId: string;
}
export interface InspectClueCommand {
  kind: 'InspectClue';
  clueId: string;
}

export interface UseGateCommand {
  kind: 'UseGate';
  gateId: string;
}

export interface TalkToNpcCommand {
  kind: 'TalkToNpc';
  npcId: string;
}

export interface StartEncounterCommand {
  kind: 'StartEncounter';
  encounterId: EncounterId;
  /** T-159. `mot-mot`: trận 1v1 (luật src/core/duel). Bỏ trống: trận ba ô cũ, giữ để so sánh. */
  mode?: 'ba-o' | 'mot-mot';
}

export interface SubmitRoundCommand {
  kind: 'SubmitRound';
  plan: RoundPlan;
}

/** T-159. Một lệnh của trận 1v1. */
export interface SubmitTurnCommand {
  kind: 'SubmitTurn';
  plan: DuelPlan;
}

export interface ChooseTamingActionCommand {
  kind: 'ChooseTamingAction';
  actionId: string;
}

export interface LeaveTamingCommand {
  kind: 'LeaveTaming';
}

export interface FeedPetCommand {
  kind: 'FeedPet';
  uid: PetUid;
}

export interface UpgradePetCommand {
  kind: 'UpgradePet';
  uid: PetUid;
}

export interface HealPartyCommand {
  kind: 'HealParty';
}

export interface SetPartyCommand {
  kind: 'SetParty';
  slots: [PetUid | null, PetUid | null, PetUid | null];
}

export interface SetFollowerCommand {
  kind: 'SetFollower';
  uid: PetUid | null;
}

export interface ToggleFollowerCommand {
  kind: 'ToggleFollower';
}

export interface UseFieldAbilityCommand {
  kind: 'UseFieldAbility';
  obstacleId: string;
}

export interface SetOutfitCommand {
  kind: 'SetOutfit';
  outfitId: OutfitId;
}

export interface RollTraceCommand {
  kind: 'RollTrace';
}

export interface InspectTraceClueCommand {
  kind: 'InspectTraceClue';
  clueId: string;
}

/** T-137. Đài Lửa Tinh (M6 §4): hồi đầy đội, đặt điểm hồi sinh trong hang về Đài này, lưu. */
export interface UseBrazierCommand {
  kind: 'UseBrazier';
  brazierId: string;
}

/** T-137. "Về cửa hang" ở Đài Lửa Tinh đã thắp: ra lối vào ngoài hang. */
export interface LeaveDungeonCommand {
  kind: 'LeaveDungeon';
}

export type GameCommand =
  | ChooseHeroCommand
  | EnterRegionCommand
  | InspectClueCommand
  | UseGateCommand
  | TalkToNpcCommand
  | StartEncounterCommand
  | SubmitRoundCommand
  | SubmitTurnCommand
  | ChooseTamingActionCommand
  | LeaveTamingCommand
  | FeedPetCommand
  | UpgradePetCommand
  | HealPartyCommand
  | SetPartyCommand
  | SetFollowerCommand
  | ToggleFollowerCommand
  | UseFieldAbilityCommand
  | SetOutfitCommand
  | RollTraceCommand
  | InspectTraceClueCommand
  | UseBrazierCommand
  | LeaveDungeonCommand;

export interface RewardGrant {
  rewardId: RewardId;
  itemId: ItemId;
  amount: number;
}

export type GameEvent =
  | { kind: 'hero-chosen'; hero: Hero }
  | { kind: 'region-entered'; regionId: RegionId; spawnId: string; viaGate?: string }
  | { kind: 'clue-inspected'; clueId: string; rewards: RewardGrant[] }
  | { kind: 'reward-claimed'; rewardId: RewardId; itemId: ItemId; amount: number }
  /** `lines` là lời thoại (dữ liệu src/core/data/npcs.ts); `loanUid` có khi lần này giao pet mượn. */
  | {
      kind: 'npc-talked'; npcId: string; lines: string[]; loanUid?: PetUid;
      /** Pet mượn giao thêm (D03 lần mượn đội) và pet mượn đã trả (D03 về trạm). */
      loanUids?: PetUid[]; returnedUids?: PetUid[];
    }
  | { kind: 'encounter-started'; encounterId: EncounterId; intent: BattleIntent }
  /** Sự kiện của một vòng đã giải quyết, theo thứ tự xảy ra (để UI chạy hoạt ảnh và nhật ký). */
  | { kind: 'round-resolved'; round: number; events: BattleEvent[] }
  | { kind: 'duel-started'; encounterId: EncounterId }
  /** Sự kiện của một lượt 1v1 đã giải quyết, theo thứ tự xảy ra. */
  | { kind: 'turn-resolved'; turn: number; events: DuelEvent[] }
  | { kind: 'battle-ended'; encounterId: EncounterId; result: 'thang' | 'thua' }
  | { kind: 'taming-pending'; encounterId: EncounterId; speciesId: SpeciesId }
  | { kind: 'party-healed' }
  | { kind: 'pet-fed'; uid: PetUid; bond: number }
  /** `lines` có (lời Diệp) chỉ ở lần nâng cấp thành công đầu tiên. */
  | { kind: 'pet-upgraded'; uid: PetUid; level: number; hp: number; maxHp: number; cost: number; lines?: string[] }
  | { kind: 'party-set'; slots: [PetUid | null, PetUid | null, PetUid | null] }
  | { kind: 'outfit-set'; outfitId: OutfitId }
  | { kind: 'follower-set'; uid: PetUid | null; visible: boolean }
  | { kind: 'field-ability-used'; obstacleId: string; abilityId: string; flag: string }
  /**
   * Kết demo (Chỉ Cổng) trả các pet mượn: đã bỏ khỏi sổ và đội. `speciesIds` song song `uids`, để UI báo tên.
   * `joinedUids`: pet sở hữu vừa được đưa vào ô của pet mượn (theo thứ tự ô), rỗng nếu không có ai (T-154).
   */
  | { kind: 'loans-returned'; uids: PetUid[]; speciesIds: SpeciesId[]; joinedUids: PetUid[] }
  | { kind: 'taming-feedback'; actionId: string; feedback: string; wrongTries: number }
  | {
      kind: 'pet-tamed'; uid: PetUid; speciesId: SpeciesId; encounterId: EncounterId; actionId: string;
      /** Phản hồi của hành động đúng; `successText` là câu kết cảnh. */
      feedback: string; successText: string;
      /** Có chỗ trống nên đã vào đội. false = đội đầy, pet nằm trong sổ chờ xếp đội (M3). */
      joinedParty: boolean;
    }
  | { kind: 'taming-left'; encounterId: EncounterId }
  /** Quay xong: vé đã trừ và dấu vết đã ghi trong cùng kết quả. `ticketsLeft` là số vé còn lại. */
  | { kind: 'trace-rolled'; trace: TraceState; ticketsLeft: number }
  /** `fresh` false = manh mối đã xem từ trước (không đổi gì). `status` là trạng thái dấu vết sau lệnh. */
  | {
      kind: 'trace-clue-inspected'; traceId: string; clueId: string; fresh: boolean;
      inspected: number; total: number; status: TraceState['status'];
    }
  /** Thuần hóa xong loài của dấu vết: dấu vết chuyển `xong`. */
  | { kind: 'trace-completed'; traceId: string }
  /** T-137 (M6 §1). Lần đầu vào hang: đã đặt cờ vào hang; `lines` là lời Nhà Chinh Phục (dữ liệu `data/dungeons.ts`). */
  | { kind: 'dungeon-entered'; dungeonId: DungeonId; roomId: RoomId; lines: string[] }
  /** T-137 (M6 §2). Phòng vừa xong: cửa sang phòng sau mở. */
  | { kind: 'room-cleared'; dungeonId: DungeonId; roomId: RoomId }
  /** T-137 (M6 §5). Vừa thắng boss: `bossDefeated` đã đặt. Móc `afterBossDefeated` chạy ngay sau (T-140). */
  | { kind: 'boss-defeated'; dungeonId: DungeonId; roomId: RoomId }
  /**
   * T-140 (M6 §5). Móc sau boss đã cứu `npcId` (cờ `DungeonDef.rescue.flag` đã đặt). `narration` là lời dẫn, `lines` là
   * lời người được cứu (dữ liệu `data/npcs.ts`). Phát một lần: ngay sau `boss-defeated`, hoặc khi tải bản lưu cũ đã thắng
   * boss mà thiếu cờ (`LoadResult.backfill`).
   */
  | { kind: 'npc-rescued'; dungeonId: DungeonId; roomId: RoomId; npcId: string; narration: string; lines: string[] }
  /** T-137 (M6 §2). Thắng trận có quái Nhiễm Gai: gai tan, các loài này chạy về rừng (không thuần hóa). */
  | { kind: 'gai-tan'; encounterId: EncounterId; speciesIds: SpeciesId[] }
  /** T-137 (M6 §4). Đã dùng Đài Lửa Tinh: đội hồi đầy, điểm hồi sinh ở đây. `first` = lần đầu thắp Đài này. */
  | { kind: 'brazier-used'; dungeonId: DungeonId; roomId: RoomId; first: boolean };

/** Ngữ cảnh chạy lệnh. `data` mặc định là `GAME_DATA`; test truyền bảng giả. */
export interface CommandContext {
  rng: Rng;
  data?: GameData;
}

export type CommandResult =
  | { ok: true; state: GameState; events: GameEvent[]; persist: boolean }
  | { ok: false; reason: string };
