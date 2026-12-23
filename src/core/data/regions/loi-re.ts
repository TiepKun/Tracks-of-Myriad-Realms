import type { RegionDef } from '../../world/region';

// TODO(PM): continentId/worldId là giá trị tạm, chờ chốt tên lục địa và thế giới.
// Đường đi từ nam (cổng về Trạm, z lớn) lên bắc (bãi đấu, z nhỏ), zigzag qua hai vách chắn.
// Nhánh phụ: túi đất phía đông sau vách thứ hai, chứa dấu rain-trail-02.
// Vách luồng mưa ngược (T-058) ở z 5, ngay sau điểm gặp Nấm Ô; vùng rộng 60 m để M4 có chỗ phía đông.
// Khe Gai (T-137) ở rìa đông sau vách mưa, dẫn vào Hang Rễ Gai.
// Hốc rễ của Ốc Bậc Thang (T-154, GDD D04 "cạnh lối chính") ở góc nam vách đông, chỗ lối sau vách mưa mở ra phía đông.
// Rễ cây (circle) nằm sát lối đi để có thể che nhân vật ở góc 3/4 (T-013).
export const LOI_RE: RegionDef = {
  id: 'loi-re',
  continentId: 'luc-dia-giao-gioi',
  worldId: 'the-gioi-goc',
  name: 'Lối Rễ',
  size: { w: 60, d: 60 },
  spawns: {
    'tu-tram': { x: 20, z: 52, facing: Math.PI },
    // Khoảng trống sau vách mưa (x 8..60, z 0..5): đi dọc tới cổng Bãi Đá Chỉ Phương ở x 56.
    'sau-luong-mua': { x: 24, z: 2.5, facing: 0 },
    // T-079: về từ Bãi Đá Chỉ Phương, cách cổng 8 m.
    'tu-bai-da': { x: 48, z: 2.5, facing: -Math.PI / 2 },
    // T-137: ra từ Hang Rễ Gai (cửa phòng 1 hoặc "Về cửa hang" ở Đài Lửa Tinh), cách Khe Gai 5,5 m.
    'tu-khe-gai': { x: 52, z: 14, facing: -Math.PI / 2 },
  },
  colliders: [
    { kind: 'box', x: 4, z: 30, w: 8, d: 60 }, // vách tây
    { kind: 'box', x: 37, z: 32.75, w: 6, d: 54.5 }, // vách đông, dừng ở z 5,5 để chừa lối phía sau vách mưa
    // T-058: vách luồng mưa ngược chắn lối bắc, sau bãi đấu. Mở (hai chiều) khi có cờ mo-luong-mua.
    { kind: 'box', x: 21.5, z: 5, w: 27, d: 1, openWhenFlag: 'mo-luong-mua' },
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
    { id: 'ria-luong-mua', kind: 'field-obstacle', x: 22, z: 7, radius: 1.5, abilityId: 'che-mua' },
    // T-079: cổng sang Bãi Đá Chỉ Phương, ở khoảng trống sau vách mưa (chỉ tới được khi đã Che Mưa).
    { id: 'cong-bai-da', kind: 'gate', x: 56, z: 2.5, radius: 1.5, requiresFlags: ['mo-luong-mua'] },
    // T-137 (M6 §1): Khe Gai ở rìa đông, phía nam cổng Bãi Đá, vào Hang Rễ Gai. Chỉ mở sau kết demo (Chỉ Cổng).
    { id: 'khe-gai', kind: 'gate', x: 57.5, z: 14, radius: 1.5, requiresFlags: ['chi-cong-xong'] },
    // T-154: điểm gặp Ốc Bậc Thang ở hốc rễ góc vách đông, sau luồng mưa (tới được sau Che Mưa, trước kết demo và Khe Gai).
    // Duyệt vòng 2: tầm E (5 m) phủ hết bề ngang lối từ vách mưa sang phía đông (z 0..5,5 ở cuối vách đông), nên ai đi
    // sang Bãi Đá hay Khe Gai cũng thấy "E · Tiếp cận". Không phải collider nên không chặn lối; tầm E không chồng vật nào,
    // không chạm điểm xuất hiện nào (tu-bai-da cách 6,5 m).
    { id: 'gap-oc', kind: 'encounter', x: 42, z: 5, radius: 2.5, requiresFlags: ['mo-luong-mua'] },
  ],
  links: [
    { gateId: 'cong-tram', toRegion: 'tram-giao-gioi', toSpawn: 'tu-loi-re' },
    { gateId: 'cong-bai-da', toRegion: 'bai-da-chi-phuong', toSpawn: 'tu-loi-re', requiresFlags: ['mo-luong-mua'] },
    { gateId: 'khe-gai', toRegion: 'hrg-1-cua-re', toSpawn: 'vao', requiresFlags: ['chi-cong-xong'] },
  ],
  props: [
    { modelId: 'khoi-cay', x: 10, z: 50, scale: 1.4 },
    { modelId: 'khoi-cay', x: 30, z: 36, scale: 1.2 },
    { modelId: 'khoi-cay', x: 12, z: 5, scale: 1.5 },
    { modelId: 'khoi-da', x: 26, z: 48 },
    { modelId: 'khoi-da', x: 32, z: 24, scale: 0.8 },
    { modelId: 'khoi-da', x: 24, z: 6, scale: 1.1 },
  ],
};
