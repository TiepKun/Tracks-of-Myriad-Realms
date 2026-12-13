import type { RegionDef } from '../../world/region';

// T-079. Bãi Đá Chỉ Phương: đi vào từ cổng tây (nối Lối Rễ, sau vách mưa), phiến đá ba vạch ở giữa, Đài Quan Sát ở đông bắc.
// TODO(PM): continentId/worldId là giá trị tạm.
export const BAI_DA_CHI_PHUONG: RegionDef = {
  id: 'bai-da-chi-phuong',
  continentId: 'luc-dia-giao-gioi',
  worldId: 'the-gioi-goc',
  name: 'Bãi Đá Chỉ Phương',
  size: { w: 40, d: 40 },
  spawns: {
    'tu-loi-re': { x: 10, z: 20, facing: Math.PI / 2 },
  },
  colliders: [
    { kind: 'box', x: 22, z: 12, w: 5, d: 1.6 }, // phiến đá ba vạch la bàn
    { kind: 'circle', x: 32, z: 5, r: 2 }, // vòm đá của Đài Quan Sát
    { kind: 'circle', x: 18, z: 22, r: 1.5 }, // đá rải, che nhân vật ở góc 3/4
    { kind: 'circle', x: 27, z: 21, r: 1.2 },
    { kind: 'circle', x: 12, z: 12, r: 1.8 },
    { kind: 'circle', x: 6, z: 30, r: 1.3 },
    { kind: 'circle', x: 36, z: 32, r: 1.6 },
    // T-128: Gờ Đá cao 0,9 m (x 21..27, z 29..33). Mặt gờ chặn tới khi Ốc dựng bậc; sau đó chỉ vào được qua khe 1,6 m ở bậc phía nam.
    { kind: 'box', x: 24, z: 31, w: 6, d: 4, openWhenFlag: 'bac:bai-da-go', ledgeId: 'go-da' },
    { kind: 'box', x: 24, z: 29, w: 6.4, d: 0.4, ledgeId: 'go-da' },
    { kind: 'box', x: 21, z: 31, w: 0.4, d: 4, ledgeId: 'go-da' },
    { kind: 'box', x: 27, z: 31, w: 0.4, d: 4, ledgeId: 'go-da' },
    { kind: 'box', x: 22, z: 33, w: 2.4, d: 0.4, ledgeId: 'go-da' },
    { kind: 'box', x: 26, z: 33, w: 2.4, d: 0.4, ledgeId: 'go-da' },
  ],
  ledges: [
    {
      id: 'go-da', x: 24, z: 31, w: 6, d: 4, h: 0.9, flag: 'bac:bai-da-go',
      steps: [{ x: 24, z: 33.35, w: 1.6, d: 0.7, h: 0.6 }, { x: 24, z: 34.05, w: 1.6, d: 0.7, h: 0.3 }],
    },
  ],
  interactables: [
    { id: 'cong-loi-re-bac', kind: 'gate', x: 2.5, z: 20, radius: 1.5 },
    { id: 'cu-manh-moi-1', kind: 'clue', x: 14, z: 29, radius: 1.5 },
    { id: 'cu-manh-moi-2', kind: 'clue', x: 31, z: 27, radius: 1.5 },
    { id: 'gap-cu-la-ban', kind: 'encounter', x: 22, z: 16, radius: 2.5 },
    { id: 'dai-quan-sat', kind: 'observatory', x: 32, z: 8.5, radius: 1.5, abilityId: 'chi-cong' },
    // T-128: chân bậc của Gờ Đá (Ốc Bậc Thang dựng bậc ở đây) và Hạt Mưa trên mặt gờ.
    { id: 'go-da', kind: 'field-obstacle', x: 24, z: 35.4, radius: 1.5, abilityId: 'dung-bac', opensLedge: 'go-da' },
    { id: 'hat-tren-go', kind: 'clue', x: 24, z: 30.8, radius: 1.2, requiresFlags: ['bac:bai-da-go'], onLedge: 'go-da' },
  ],
  links: [{ gateId: 'cong-loi-re-bac', toRegion: 'loi-re', toSpawn: 'tu-bai-da' }],
  props: [
    { modelId: 'phien-da', x: 22, z: 12 },
    { modelId: 'vom-da', x: 32, z: 5 },
    { modelId: 'khoi-da', x: 18, z: 22, scale: 1.1 },
    { modelId: 'khoi-da', x: 27, z: 21, scale: 0.9 },
    { modelId: 'khoi-da', x: 12, z: 12, scale: 1.3 },
    { modelId: 'khoi-da', x: 6, z: 30, scale: 0.9 },
    { modelId: 'khoi-da', x: 36, z: 32, scale: 1.2 },
    { modelId: 'khoi-cay', x: 8, z: 6, scale: 1.4 },
    { modelId: 'khoi-cay', x: 34, z: 36, scale: 1.2 },
    { modelId: 'khoi-cay', x: 20, z: 35, scale: 1.3 },
  ],
};
