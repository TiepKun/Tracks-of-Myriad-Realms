import type { RegionDef } from '../../world/region';

// TODO(PM): continentId/worldId là giá trị tạm, chờ chốt tên lục địa và thế giới.
// Đường đi từ nam (cổng về Trạm, z lớn) lên bắc (bãi đấu, z nhỏ), zigzag qua hai vách chắn.
// Nhánh phụ: túi đất phía đông sau vách thứ hai, chứa dấu rain-trail-02.
// Rễ cây (circle) nằm sát lối đi để có thể che nhân vật ở góc 3/4 (T-013).
export const LOI_RE: RegionDef = {
  id: 'loi-re',
  continentId: 'luc-dia-giao-gioi',
  worldId: 'the-gioi-goc',
  name: 'Lối Rễ',
  size: { w: 40, d: 60 },
  spawns: {
    'tu-tram': { x: 20, z: 55, facing: Math.PI },
  },
  colliders: [
    { kind: 'box', x: 4, z: 30, w: 8, d: 60 }, // vách tây
    { kind: 'box', x: 37, z: 30, w: 6, d: 60 }, // vách đông
    { kind: 'box', x: 24, z: 42, w: 24, d: 2 }, // vách chắn 1: chừa khe phía tây (x 8..12)
    { kind: 'box', x: 16, z: 28, w: 16, d: 2 }, // vách chắn 2: chừa lối phía đông (x 24..34)
    { kind: 'box', x: 28, z: 16, w: 12, d: 2 }, // vách che nhánh phụ
    { kind: 'circle', x: 13, z: 33, r: 1.8 }, // rễ cây, có thể che nhân vật
    { kind: 'circle', x: 22, z: 21, r: 2 }, // rễ cây, có thể che nhân vật
    { kind: 'circle', x: 14, z: 15, r: 2.2 }, // rễ vượt ngang đường trước bãi đấu
  ],
  interactables: [
    { id: 'cong-tram', kind: 'gate', x: 20, z: 58, radius: 1.5 },
    { id: 'rain-trail-01', kind: 'clue', x: 18, z: 47, radius: 1.5 },
    { id: 'rain-trail-02', kind: 'clue', x: 30, z: 21, radius: 1.5 },
    { id: 'gap-nam-o', kind: 'encounter', x: 18, z: 9, radius: 2.5 },
  ],
  links: [{ gateId: 'cong-tram', toRegion: 'tram-giao-gioi', toSpawn: 'tu-loi-re' }],
  props: [
    { modelId: 'khoi-cay', x: 10, z: 50, scale: 1.4 },
    { modelId: 'khoi-cay', x: 30, z: 36, scale: 1.2 },
    { modelId: 'khoi-cay', x: 12, z: 5, scale: 1.5 },
    { modelId: 'khoi-da', x: 26, z: 48 },
    { modelId: 'khoi-da', x: 32, z: 24, scale: 0.8 },
    { modelId: 'khoi-da', x: 24, z: 6, scale: 1.1 },
  ],
};
