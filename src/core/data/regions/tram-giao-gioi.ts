import type { RegionDef } from '../../world/region';
import { FLAG_NHAN_DUOC_CUU } from '../flags';

// TODO(PM): continentId/worldId là giá trị tạm, chờ chốt tên lục địa và thế giới.
// Gốc tọa độ ở góc tây-bắc; cổng Lối Rễ ở rìa z nhỏ (phía bắc).
export const TRAM_GIAO_GIOI: RegionDef = {
  id: 'tram-giao-gioi',
  continentId: 'luc-dia-giao-gioi',
  worldId: 'the-gioi-goc',
  name: 'Trạm Giao Giới',
  size: { w: 30, d: 30 },
  spawns: {
    'bat-dau': { x: 15, z: 24, facing: 0 },
    'tu-loi-re': { x: 15, z: 8, facing: 0 },
  },
  colliders: [
    { kind: 'box', x: 6, z: 0.5, w: 12, d: 1 }, // tường bắc, trái cổng
    { kind: 'box', x: 24, z: 0.5, w: 12, d: 1 }, // tường bắc, phải cổng
    { kind: 'box', x: 0.5, z: 15, w: 1, d: 28 }, // tường tây
    { kind: 'box', x: 29.5, z: 15, w: 1, d: 28 }, // tường đông
    { kind: 'box', x: 6, z: 12, w: 8, d: 6 }, // nhà trạm
    { kind: 'box', x: 24, z: 9, w: 1.5, d: 1.5 }, // thùng
    { kind: 'box', x: 25.6, z: 10, w: 1.5, d: 1.5, rot: 0.4 }, // thùng
  ],
  interactables: [
    { id: 'diep', kind: 'npc', x: 18, z: 17, radius: 1.5 },
    // T-140 (M6 §5): Nhạn về trạm sau khi được cứu ở Hang Rễ Gai; đứng trước góc nhà trạm, cách Diệp 6,2 m, cách điểm
    // xuất hiện bat-dau 6,3 m (ngoài tầm gợi ý 4 m), nên lối từ cổng hay từ bat-dau tới Diệp không bị Nhạn chen gợi ý.
    { id: 'nhan', kind: 'npc', x: 12, z: 18.5, radius: 1.5, requiresFlags: [FLAG_NHAN_DUOC_CUU] },
    { id: 'ban-cham-pet', kind: 'care-bench', x: 8, z: 22, radius: 1.5 },
    { id: 'dai-do-vet', kind: 'trace-shrine', x: 23, z: 21, radius: 1.5 },
    { id: 'cong-loi-re', kind: 'gate', x: 15, z: 2.5, radius: 1.5, requiresFlags: ['nhan-bo-den'] },
  ],
  links: [{ gateId: 'cong-loi-re', toRegion: 'loi-re', toSpawn: 'tu-tram' }],
  props: [
    { modelId: 'khoi-da', x: 4, z: 26 },
    { modelId: 'khoi-cay', x: 26, z: 26, scale: 1.2 },
  ],
};
