import { getOwn } from '../core/util/record';
// T-112. Khung hiệu ứng chiêu theo docs/art/proposals/T-107-vfx-pixel/a-khung.json (phương án A, người chơi chọn 2026-12-12).
// Dải ở src/assets/vfx/<id>.png: 8 khung ngang, mỗi khung 30x30 texel (scripts/vfx/gen-strips.py). Anchor tính theo texel từ góc trên trái khung.
// T-124: Vỏ Xoắn (kỹ năng của Ốc trong trận) và Dựng Bậc (kỹ năng mở đường ngoài cảnh) theo docs/art/proposals/T-120-vfx-oc/b-khung.json (phương án B).
// T-138: dải của trận Hang Rễ Gai (nhóm 'hang') sinh từ scripts/vfx/hang-strips.json vào vfx-hang.gen.ts; chỉ nạp khi vào trận hang.
// Khe Gai (lặp) chưa có vật thể trong dữ liệu vùng nên chưa đưa dải vào game.

import { VFX_HANG } from './vfx-hang.gen';

export interface VfxDef {
  id: string;
  frames: number;
  msPerFrame: number;
  loop: boolean;
  /** Điểm của khung đặt vào vị trí thế giới (texel từ góc trên trái). */
  anchor: { x: number; y: number };
  /** Nâng điểm đặt lên khỏi mặt đất (mét): chiêu neo ở ngực hoặc thân thì nâng, neo ở chân thì 0. */
  lift: number;
  /** Nhóm nạp theo vùng: 'hang' chỉ nạp khi vào trận hang (`VfxLayer.preloadGroup`). */
  group?: 'hang';
}

export const FRAME_TEXELS = 30;

const BASE: Readonly<Record<string, VfxDef>> = {
  'che-mua': { id: 'che-mua', frames: 8, msPerFrame: 100, loop: false, anchor: { x: 15, y: 24 }, lift: 0 },
  'chi-cong': { id: 'chi-cong', frames: 8, msPerFrame: 90, loop: false, anchor: { x: 5, y: 21 }, lift: 0.5 },
  'thuan-hoa': { id: 'thuan-hoa', frames: 8, msPerFrame: 100, loop: false, anchor: { x: 15, y: 23 }, lift: 0 },
  'danh-thuong-nam-o': { id: 'danh-thuong-nam-o', frames: 8, msPerFrame: 55, loop: false, anchor: { x: 10, y: 22 }, lift: 0.35 },
  'ky-nang-nam-o': { id: 'ky-nang-nam-o', frames: 8, msPerFrame: 85, loop: false, anchor: { x: 15, y: 23 }, lift: 0.35 },
  'danh-thuong-bo-den': { id: 'danh-thuong-bo-den', frames: 8, msPerFrame: 45, loop: false, anchor: { x: 5, y: 21 }, lift: 0.35 },
  'ky-nang-bo-den': { id: 'ky-nang-bo-den', frames: 8, msPerFrame: 75, loop: false, anchor: { x: 5, y: 21 }, lift: 0.35 },
  'danh-thuong-cu': { id: 'danh-thuong-cu', frames: 8, msPerFrame: 50, loop: false, anchor: { x: 8, y: 18 }, lift: 0.35 },
  'ky-nang-cu': { id: 'ky-nang-cu', frames: 8, msPerFrame: 85, loop: false, anchor: { x: 6, y: 20 }, lift: 0.35 },
  'vo-xoan': { id: 'vo-xoan', frames: 8, msPerFrame: 85, loop: false, anchor: { x: 15, y: 15 }, lift: 0.4 },
  'dung-bac-oc': { id: 'dung-bac-oc', frames: 8, msPerFrame: 110, loop: false, anchor: { x: 15, y: 18 }, lift: 0 },
};

export const VFX: Readonly<Record<string, VfxDef>> = { ...BASE, ...VFX_HANG };

/** Sự kiện trận hang → dải (T-138). Muốn đổi dải chỉ sửa bảng này hoặc hang-strips.json. */
export const HANG_EVENT_VFX: Readonly<Record<string, string>> = {
  'o-gai-dat': 'o-gai-dat',
  'o-gai-dam': 'o-gai-dam',
  'o-gai-het': 'o-gai-het',
  'mat-giap': 'mat-giap',
  'vo-giap': 'vo-giap',
  'doi-giai-doan': 'boss-doi-giai-doan',
};
/** Ý định diện rộng → dải trên mỗi ô trúng (T-139: `dien-rong` ô trúng 60%, `dien-rong-phu` ô phụ 40%). */
export const AREA_VFX: Readonly<Record<string, string>> = { 'hai-o': 'dien-rong', 'ca-hang': 'dien-rong-phu' };
/** Dải của ô phụ (không phải ô trúng chính) khi khác bảng trên: đòn hai ô có ô trúng 60% và ô phụ 40%. */
export const AREA_VFX_SECONDARY: Readonly<Record<string, string>> = { 'hai-o': 'dien-rong-phu' };
/** Dải riêng của một ý định (đứng trước bảng diện rộng). */
export const INTENT_VFX: Readonly<Record<string, string>> = { 'dap-re': 'boss-dap-re' };

/** Dải phát tại ô địch khi địch dùng ý định `intentId` (area: 'don' | 'hai-o' | 'ca-hang'); null nếu đòn thường không có dải. */
export function enemyHitVfxId(intentId: string, area: string, main = true): string | null {
  return getOwn(INTENT_VFX, intentId) ?? (!main ? getOwn(AREA_VFX_SECONDARY, area) : undefined) ?? getOwn(AREA_VFX, area) ?? null;
}

/** Tên hậu tố dải đòn theo loài. */
const SPECIES_KEY: Readonly<Record<string, string>> = { 'nam-o': 'nam-o', 'bo-den': 'bo-den', 'cu-la-ban': 'cu' };

/** Dải riêng cho kỹ năng của loài không theo mẫu `ky-nang-<loài>`: Ốc Bậc Thang dùng Vỏ Xoắn (T-120 B). */
const SKILL_STRIP: Readonly<Record<string, string>> = { 'oc-bac-thang': 'vo-xoan' };

/** Id dải đòn của một loài cho Đánh thường hoặc Kỹ năng; null nếu loài chưa có dải (Ốc Bậc Thang chưa có dải Đánh thường). */
export function attackVfxId(speciesId: string, via: 'danh-thuong' | 'ky-nang'): string | null {
  if (via === 'ky-nang' && SKILL_STRIP[speciesId]) return SKILL_STRIP[speciesId]!;
  const k = SPECIES_KEY[speciesId];
  return k ? `${via}-${k}` : null;
}

export const totalMs = (d: VfxDef): number => d.frames * d.msPerFrame;

/** Thuần: khung đang chiếu tại `tMs` kể từ lúc bắt đầu; null khi dải một lần đã hết. Lặp thì quay vòng. */
export function vfxFrame(d: VfxDef, tMs: number): number | null {
  if (tMs < 0) return null;
  if (d.loop) return Math.floor((tMs % totalMs(d)) / d.msPerFrame);
  return tMs >= totalMs(d) ? null : Math.floor(tMs / d.msPerFrame);
}
