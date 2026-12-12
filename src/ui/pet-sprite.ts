import camUrl from '../assets/pets/cu-la-ban.png';
import boUrl from '../assets/pets/bo-den.png';
import namUrl from '../assets/pets/nam-o.png';
import { h } from './dom';

// T-111. Ảnh pet pixel (T-103 B, hướng trước-trái, 12x12 texel) cho màn DOM. Tạo bằng scripts/pets/gen-sprites.py.
// Phóng nguyên bội số (CSS image-rendering: pixelated) để texel luôn vuông và sắc.
const URLS: Record<string, string> = { 'nam-o': namUrl, 'bo-den': boUrl, 'cu-la-ban': camUrl };
export const SPRITE_TEXELS = 12;

export const hasPetSprite = (speciesId: string): boolean => speciesId in URLS;

/** Ảnh pet cỡ `SPRITE_TEXELS * scale` px; null khi loài chưa có sheet (Ốc Bậc Thang chờ T-076). `scale` làm tròn về số nguyên >= 1. */
export function petSprite(speciesId: string, scale: number): HTMLImageElement | null {
  const url = URLS[speciesId];
  if (!url) return null;
  const img = h('img', 'dc-pet-sprite');
  img.src = url;
  img.alt = '';
  img.draggable = false;
  const px = SPRITE_TEXELS * Math.max(1, Math.round(scale));
  img.width = px;
  img.height = px;
  return img;
}
