import type { ItemId, PetUid, RegionId, RewardId, SpeciesId } from '../ids';

// Hợp đồng: docs/ARCHITECTURE.md mục 4 và 5.
export type HeroBody = 'nam' | 'nu';
export type HeroCalling = 'do-dau' | 'cham-thu';
export interface Hero {
  body: HeroBody;
  calling: HeroCalling;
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

/** Phần bền: đúng các trường của SaveV1, trừ `version` và `savedAt` (tầng save thêm). */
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
}

/** Phần trong phiên, không ghi ra bản lưu. `battle` là null cho tới M2. */
export interface SessionState {
  hero: { x: number; z: number } | null;
  battle: null;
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

export type GameCommand = ChooseHeroCommand | EnterRegionCommand | InspectClueCommand | UseGateCommand;

export interface RewardGrant {
  rewardId: RewardId;
  itemId: ItemId;
  amount: number;
}

export type GameEvent =
  | { kind: 'hero-chosen'; hero: Hero }
  | { kind: 'region-entered'; regionId: RegionId; spawnId: string; viaGate?: string }
  | { kind: 'clue-inspected'; clueId: string; rewards: RewardGrant[] }
  | { kind: 'reward-claimed'; rewardId: RewardId; itemId: ItemId; amount: number };

export type CommandResult =
  | { ok: true; state: GameState; events: GameEvent[]; persist: boolean }
  | { ok: false; reason: string };
