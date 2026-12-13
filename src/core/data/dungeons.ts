import type { DungeonId, RoomId } from '../ids';

// Dữ liệu hang (M6 §2, §4, T-136). T-137 sẽ bổ sung nội dung từng phòng (trận, cửa, Khe Gai); ở đây chỉ có phần
// khung mà bản lưu cần để đối chiếu: id phòng ổn định, thứ tự tuyến tính, phòng nào có Đài Lửa Tinh, phòng boss.

export interface RoomDef {
  /** Ổn định, kebab-case. Cũng là id vùng của phòng khi T-137 dựng vùng. */
  id: RoomId;
  name: string;
  /** Phòng có Đài Lửa Tinh (M6 §4). */
  brazier: boolean;
}

export interface DungeonDef {
  id: DungeonId;
  name: string;
  /** Theo thứ tự đi tuyến tính. */
  rooms: readonly RoomDef[];
  /** Phòng boss: thắng boss thì phòng này phải nằm trong `clearedRooms`. */
  bossRoomId: RoomId;
}

export const DUNGEON_HANG_RE_GAI: DungeonId = 'hang-re-gai';

export const ROOM_HRG_CUA_RE: RoomId = 'hrg-1-cua-re';
export const ROOM_HRG_LOI_GAI: RoomId = 'hrg-2-loi-gai';
export const ROOM_HRG_HANH_LANG: RoomId = 'hrg-3-hanh-lang-gai';
export const ROOM_HRG_THEM_RE: RoomId = 'hrg-4-them-re';
export const ROOM_HRG_LONG_RE: RoomId = 'hrg-5-long-re';

export const DUNGEONS: Readonly<Record<DungeonId, DungeonDef>> = {
  [DUNGEON_HANG_RE_GAI]: {
    id: DUNGEON_HANG_RE_GAI,
    name: 'Hang Rễ Gai',
    rooms: [
      { id: ROOM_HRG_CUA_RE, name: 'Cửa Rễ', brazier: false },
      { id: ROOM_HRG_LOI_GAI, name: 'Lõi Gai', brazier: true },
      { id: ROOM_HRG_HANH_LANG, name: 'Hành Lang Gai', brazier: false },
      { id: ROOM_HRG_THEM_RE, name: 'Thềm Rễ', brazier: true },
      { id: ROOM_HRG_LONG_RE, name: 'Lòng Rễ', brazier: false },
    ],
    bossRoomId: ROOM_HRG_LONG_RE,
  },
};
