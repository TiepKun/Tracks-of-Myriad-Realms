import type { DungeonId, EncounterId, RegionId, RoomId } from '../ids';
import { FLAG_NHAN_DUOC_CUU, FLAG_VAO_HANG_RE_GAI } from './flags';
import { NHAN_RESCUE_LINES, NHAN_RESCUE_NARRATION } from './npcs';

// Dữ liệu hang (M6 §1, §2, §4). T-136 dựng khung bản lưu cần (id phòng ổn định, thứ tự, Đài, phòng boss); T-137 thêm
// trận của từng phòng, lối vào (Khe Gai), lời lần đầu vào hang. Mỗi phòng là một vùng (`RegionDef` trong
// `data/regions/hang-re-gai.ts`) có id đúng bằng id phòng, `continentId` đúng bằng id hang.

export interface RoomDef {
  /** Ổn định, kebab-case. Cũng là id vùng của phòng (T-147 G1). */
  id: RoomId;
  name: string;
  /** Phòng có Đài Lửa Tinh (M6 §4): vùng có đúng một vật `brazier` và điểm xuất hiện `SPAWN_DAI`. */
  brazier: boolean;
  /**
   * Trận chặn cửa đi tiếp: thắng trận này thì phòng xong và cửa sang phòng sau mở. Bỏ trống = phòng không có trận,
   * xong ngay khi bước vào (Thềm Rễ).
   */
  encounterId?: EncounterId;
}

/** Lối vào hang từ vùng ngoài: cổng `gateId` ở vùng `regionId` dẫn vào phòng 1; ra hang thì đứng ở `spawnId`. */
export interface DungeonEntrance {
  regionId: RegionId;
  gateId: string;
  spawnId: string;
}

/**
 * Người được cứu khi thắng boss (T-140, M6 §5). Móc `afterBossDefeated` đặt `flag` và phát `npc-rescued` một lần.
 * NPC `npcId` đứng ở vùng của nó (vật `npc` có `requiresFlags` chứa `flag`), nên có cờ là có người ở đó.
 */
export interface DungeonRescueDef {
  npcId: string;
  flag: string;
  /** Lời dẫn (không phải lời ai nói), ví dụ rễ rút. */
  narration: string;
  /** Lời người được cứu. */
  lines: readonly string[];
}

export interface DungeonDef {
  id: DungeonId;
  name: string;
  /** Theo thứ tự đi tuyến tính. */
  rooms: readonly RoomDef[];
  /** Phòng boss: thắng boss thì phòng này phải nằm trong `clearedRooms`. */
  bossRoomId: RoomId;
  /** Lối vào và ra (M6 §1). Có ở mọi hang thật; dữ liệu thử của test có thể bỏ. */
  entrance?: DungeonEntrance;
  /** Cờ đặt khi lần đầu vào hang. */
  enterFlag?: string;
  /** Lời Nhà Chinh Phục khi lần đầu vào hang. */
  firstEntryLines?: readonly string[];
  /** Cứu người khi thắng boss (T-140). Bỏ trống = thắng boss không cứu ai. */
  rescue?: DungeonRescueDef;
}

/** Điểm xuất hiện chuẩn trong mỗi phòng: vào từ phòng trước (hoặc từ ngoài), quay về từ phòng sau, cạnh Đài. */
export const SPAWN_VAO = 'vao';
export const SPAWN_TU_SAU = 'tu-sau';
export const SPAWN_DAI = 'dai';

export const DUNGEON_HANG_RE_GAI: DungeonId = 'hang-re-gai';

export const ROOM_HRG_CUA_RE: RoomId = 'hrg-1-cua-re';
export const ROOM_HRG_LOI_GAI: RoomId = 'hrg-2-loi-gai';
export const ROOM_HRG_HANH_LANG: RoomId = 'hrg-3-hanh-lang-gai';
export const ROOM_HRG_THEM_RE: RoomId = 'hrg-4-them-re';
export const ROOM_HRG_LONG_RE: RoomId = 'hrg-5-long-re';

/** Cổng Khe Gai ở rìa Lối Rễ (M6 §1). */
export const GATE_KHE_GAI = 'khe-gai';

/** Lời hiện khi đến gần hay chạm vào cổng còn khóa bằng cờ (thay câu chung "Lối này chưa mở."). */
export const GATE_LOCKED_TEXT: Readonly<Record<string, string>> = {
  [GATE_KHE_GAI]: 'Gai tím chặn khe. Có tiếng ai đó vọng ra…',
};

/** Cửa sang phòng sau khi phòng hiện tại chưa xong. */
export const DOOR_LOCKED_TEXT = 'Cửa gai còn đóng. Hãy phá gai trong phòng này trước.';

export const DUNGEONS: Readonly<Record<DungeonId, DungeonDef>> = {
  [DUNGEON_HANG_RE_GAI]: {
    id: DUNGEON_HANG_RE_GAI,
    name: 'Hang Rễ Gai',
    rooms: [
      { id: ROOM_HRG_CUA_RE, name: 'Cửa Rễ', brazier: false, encounterId: 'hang-cua-re' },
      { id: ROOM_HRG_LOI_GAI, name: 'Lõi Gai', brazier: true, encounterId: 'hang-loi-gai' },
      { id: ROOM_HRG_HANH_LANG, name: 'Hành Lang Gai', brazier: false, encounterId: 'hang-hanh-lang' },
      { id: ROOM_HRG_THEM_RE, name: 'Thềm Rễ', brazier: true },
      { id: ROOM_HRG_LONG_RE, name: 'Lòng Rễ', brazier: false, encounterId: 'hang-me-re' },
    ],
    bossRoomId: ROOM_HRG_LONG_RE,
    entrance: { regionId: 'loi-re', gateId: GATE_KHE_GAI, spawnId: 'tu-khe-gai' },
    enterFlag: FLAG_VAO_HANG_RE_GAI,
    firstEntryLines: ['Dấu khắc của Nhạn trên vách, vết còn mới. Nhạn đã đi sâu vào trong.'],
    rescue: { npcId: 'nhan', flag: FLAG_NHAN_DUOC_CUU, narration: NHAN_RESCUE_NARRATION, lines: NHAN_RESCUE_LINES },
  },
};
