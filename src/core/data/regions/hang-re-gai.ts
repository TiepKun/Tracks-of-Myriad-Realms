import type { RegionDef } from '../../world/region';
import {
  DUNGEON_HANG_RE_GAI, ROOM_HRG_CUA_RE, ROOM_HRG_HANH_LANG, ROOM_HRG_LONG_RE, ROOM_HRG_LOI_GAI, ROOM_HRG_THEM_RE,
  SPAWN_DAI, SPAWN_TU_SAU, SPAWN_VAO,
} from '../dungeons';
import { FLAG_BAC_THEM_RE } from '../flags';

// T-137. Năm phòng của Hang Rễ Gai (M6 §2), mỗi phòng một vùng: id vùng = id phòng, `continentId` = id hang.
// Đi tuyến tính từ nam (z lớn, cửa về) lên bắc (z nhỏ, cửa đi tiếp). Cửa đi tiếp chỉ mở khi phòng hiện tại xong
// (luật ở `core/state/dungeon.ts`, không phải cờ). Hình là khối tạm; T-138 làm phòng theo T-093 B.
// Mỗi phòng có điểm xuất hiện `vao` (vào từ phòng trước) và `tu-sau` (quay về từ phòng sau); phòng có Đài thêm `dai`.

const WORLD = 'the-gioi-goc'; // TODO(PM): giá trị tạm như các vùng khác

/** Phòng 1 · Cửa Rễ: lối ra Lối Rễ ở nam, trận hai Nấm Ô Nhiễm Gai, cửa sang Lõi Gai ở bắc. */
export const HRG_CUA_RE: RegionDef = {
  id: ROOM_HRG_CUA_RE,
  continentId: DUNGEON_HANG_RE_GAI,
  worldId: WORLD,
  name: 'Cửa Rễ',
  size: { w: 20, d: 28 },
  spawns: {
    [SPAWN_VAO]: { x: 10, z: 21, facing: Math.PI },
    [SPAWN_TU_SAU]: { x: 10, z: 7, facing: 0 },
  },
  colliders: [
    { kind: 'box', x: 2.5, z: 15, w: 3, d: 10 }, // vách rễ tây
    { kind: 'box', x: 17.5, z: 12, w: 3, d: 8 }, // vách rễ đông
    { kind: 'circle', x: 5.5, z: 6, r: 1.4 }, // gốc rễ
    { kind: 'circle', x: 15, z: 22, r: 1.2 },
  ],
  interactables: [
    { id: 'ra-loi-re', kind: 'gate', x: 10, z: 26.5, radius: 1.5 },
    { id: 'gap-hang-cua-re', kind: 'encounter', x: 10, z: 13, radius: 2.5 },
    { id: 'cua-hrg-2', kind: 'gate', x: 10, z: 1.5, radius: 1.5 },
  ],
  links: [
    { gateId: 'ra-loi-re', toRegion: 'loi-re', toSpawn: 'tu-khe-gai' },
    { gateId: 'cua-hrg-2', toRegion: ROOM_HRG_LOI_GAI, toSpawn: SPAWN_VAO },
  ],
  props: [],
};

/** Phòng 2 · Lõi Gai: Đài Lửa Tinh 1 gần cửa vào, rồi trận với Lõi Gai; phá Lõi thì cửa bắc mở. */
export const HRG_LOI_GAI: RegionDef = {
  id: ROOM_HRG_LOI_GAI,
  continentId: DUNGEON_HANG_RE_GAI,
  worldId: WORLD,
  name: 'Lõi Gai',
  size: { w: 20, d: 28 },
  spawns: {
    [SPAWN_VAO]: { x: 10, z: 21, facing: Math.PI },
    [SPAWN_DAI]: { x: 8, z: 19, facing: Math.PI },
    [SPAWN_TU_SAU]: { x: 10, z: 7, facing: 0 },
  },
  colliders: [
    { kind: 'box', x: 2.5, z: 10, w: 3, d: 8 },
    { kind: 'box', x: 17.5, z: 16, w: 3, d: 10 },
    { kind: 'circle', x: 14.5, z: 5, r: 1.3 },
  ],
  interactables: [
    { id: 'cua-ve-hrg-1', kind: 'gate', x: 10, z: 26.5, radius: 1.5 },
    { id: 'dai-lua-tinh-1', kind: 'brazier', x: 5, z: 19, radius: 1.5 },
    { id: 'gap-hang-loi-gai', kind: 'encounter', x: 10, z: 11, radius: 2.5 },
    { id: 'cua-hrg-3', kind: 'gate', x: 10, z: 1.5, radius: 1.5 },
  ],
  links: [
    { gateId: 'cua-ve-hrg-1', toRegion: ROOM_HRG_CUA_RE, toSpawn: SPAWN_TU_SAU },
    { gateId: 'cua-hrg-3', toRegion: ROOM_HRG_HANH_LANG, toSpawn: SPAWN_VAO },
  ],
  props: [],
};

/** Phòng 3 · Hành Lang Gai: hành lang hẹp, trận ba địch có diện rộng. */
export const HRG_HANH_LANG: RegionDef = {
  id: ROOM_HRG_HANH_LANG,
  continentId: DUNGEON_HANG_RE_GAI,
  worldId: WORLD,
  name: 'Hành Lang Gai',
  size: { w: 16, d: 34 },
  spawns: {
    [SPAWN_VAO]: { x: 8, z: 27, facing: Math.PI },
    [SPAWN_TU_SAU]: { x: 8, z: 7, facing: 0 },
  },
  colliders: [
    { kind: 'circle', x: 3, z: 22, r: 1.3 }, // trụ rễ hai bên hành lang
    { kind: 'circle', x: 13, z: 22, r: 1.3 },
    { kind: 'circle', x: 3, z: 10, r: 1.3 },
    { kind: 'circle', x: 13, z: 10, r: 1.3 },
  ],
  interactables: [
    { id: 'cua-ve-hrg-2', kind: 'gate', x: 8, z: 32.5, radius: 1.5 },
    { id: 'gap-hang-hanh-lang', kind: 'encounter', x: 8, z: 16, radius: 2.5 },
    { id: 'cua-hrg-4', kind: 'gate', x: 8, z: 1.5, radius: 1.5 },
  ],
  links: [
    { gateId: 'cua-ve-hrg-2', toRegion: ROOM_HRG_LOI_GAI, toSpawn: SPAWN_TU_SAU },
    { gateId: 'cua-hrg-4', toRegion: ROOM_HRG_THEM_RE, toSpawn: SPAWN_VAO },
  ],
  props: [],
};

/**
 * Phòng 4 · Thềm Rễ: nghỉ. Đài Lửa Tinh 2 ở tây; Gờ Đá phụ ở đông (hệ T-128, cần Ốc đi theo dựng bậc) có một Hạt Mưa.
 * Gờ không nằm trên đường chính (cửa nam → cửa bắc theo x 12). Không có trận nên phòng xong ngay khi bước vào.
 * Gờ cao 0,9 m (x 16..22, z 7..11), bậc ở phía nam; dựng theo đúng mẫu Gờ Đá của Bãi Đá Chỉ Phương.
 */
export const HRG_THEM_RE: RegionDef = {
  id: ROOM_HRG_THEM_RE,
  continentId: DUNGEON_HANG_RE_GAI,
  worldId: WORLD,
  name: 'Thềm Rễ',
  size: { w: 24, d: 26 },
  spawns: {
    [SPAWN_VAO]: { x: 12, z: 19, facing: Math.PI },
    [SPAWN_DAI]: { x: 7, z: 15, facing: Math.PI },
    [SPAWN_TU_SAU]: { x: 12, z: 6, facing: 0 },
  },
  colliders: [
    { kind: 'box', x: 2, z: 6, w: 2, d: 8 }, // vách rễ tây bắc
    { kind: 'circle', x: 21, z: 21, r: 1.4 },
    { kind: 'box', x: 19, z: 9, w: 6, d: 4, openWhenFlag: FLAG_BAC_THEM_RE, ledgeId: 'go-them-re' },
    { kind: 'box', x: 19, z: 7, w: 6.4, d: 0.4, ledgeId: 'go-them-re' },
    { kind: 'box', x: 16, z: 9, w: 0.4, d: 4, ledgeId: 'go-them-re' },
    { kind: 'box', x: 22, z: 9, w: 0.4, d: 4, ledgeId: 'go-them-re' },
    { kind: 'box', x: 17, z: 11, w: 2.4, d: 0.4, ledgeId: 'go-them-re' },
    { kind: 'box', x: 21, z: 11, w: 2.4, d: 0.4, ledgeId: 'go-them-re' },
  ],
  ledges: [
    {
      id: 'go-them-re', x: 19, z: 9, w: 6, d: 4, h: 0.9, flag: FLAG_BAC_THEM_RE,
      steps: [{ x: 19, z: 11.35, w: 1.6, d: 0.7, h: 0.6 }, { x: 19, z: 12.05, w: 1.6, d: 0.7, h: 0.3 }],
    },
  ],
  interactables: [
    { id: 'cua-ve-hrg-3', kind: 'gate', x: 12, z: 24.5, radius: 1.5 },
    { id: 'dai-lua-tinh-2', kind: 'brazier', x: 4, z: 15, radius: 1.5 },
    { id: 'go-them-re', kind: 'field-obstacle', x: 19, z: 13.4, radius: 1.5, abilityId: 'dung-bac', opensLedge: 'go-them-re' },
    { id: 'hat-them-re', kind: 'clue', x: 19, z: 8.8, radius: 1.2, requiresFlags: [FLAG_BAC_THEM_RE], onLedge: 'go-them-re' },
    { id: 'cua-hrg-5', kind: 'gate', x: 12, z: 1.5, radius: 1.5 },
  ],
  links: [
    { gateId: 'cua-ve-hrg-3', toRegion: ROOM_HRG_HANH_LANG, toSpawn: SPAWN_TU_SAU },
    { gateId: 'cua-hrg-5', toRegion: ROOM_HRG_LONG_RE, toSpawn: SPAWN_VAO },
  ],
  props: [],
};

/** Phòng 5 · Lòng Rễ: boss Mẹ Rễ Ngược ở giữa. Nhạn bị rễ trói phía sau (T-140 dựng). Không có cửa đi tiếp. */
export const HRG_LONG_RE: RegionDef = {
  id: ROOM_HRG_LONG_RE,
  continentId: DUNGEON_HANG_RE_GAI,
  worldId: WORLD,
  name: 'Lòng Rễ',
  size: { w: 24, d: 26 },
  spawns: {
    [SPAWN_VAO]: { x: 12, z: 19, facing: Math.PI },
  },
  colliders: [
    { kind: 'box', x: 2.5, z: 12, w: 3, d: 12 },
    { kind: 'box', x: 21.5, z: 12, w: 3, d: 12 },
    { kind: 'box', x: 12, z: 1, w: 24, d: 2 }, // vách rễ sau lưng boss
  ],
  interactables: [
    { id: 'cua-ve-hrg-4', kind: 'gate', x: 12, z: 24.5, radius: 1.5 },
    { id: 'gap-hang-me-re', kind: 'encounter', x: 12, z: 10, radius: 2.5 },
  ],
  links: [{ gateId: 'cua-ve-hrg-4', toRegion: ROOM_HRG_THEM_RE, toSpawn: SPAWN_TU_SAU }],
  props: [],
};

export const HANG_RE_GAI_ROOMS: readonly RegionDef[] = [HRG_CUA_RE, HRG_LOI_GAI, HRG_HANH_LANG, HRG_THEM_RE, HRG_LONG_RE];
