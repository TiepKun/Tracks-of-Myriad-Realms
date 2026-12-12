import camUrl from '../assets/pets/cu-la-ban.png';
import boUrl from '../assets/pets/bo-den.png';
import namUrl from '../assets/pets/nam-o.png';
import ocUrl from '../assets/pets/oc-bac-thang.png';
import { h } from './dom';

// T-111. Ảnh pet pixel (T-103 B, hướng trước-trái, 12x12 texel) cho màn DOM. Tạo bằng scripts/pets/gen-sprites.py.
// Phóng nguyên bội số (CSS image-rendering: pixelated) để texel luôn vuông và sắc.
const URLS: Record<string, string> = { 'nam-o': namUrl, 'bo-den': boUrl, 'cu-la-ban': camUrl, 'oc-bac-thang': ocUrl };
export const SPRITE_TEXELS = 12;
// T-118: Ốc Bậc Thang (T-076 C) rộng 14 texel; các loài khác 12x12.
const WIDTHS: Record<string, number> = { 'oc-bac-thang': 14 };

export const spriteTexelsWide = (speciesId: string): number => WIDTHS[speciesId] ?? SPRITE_TEXELS;

export const hasPetSprite = (speciesId: string): boolean => speciesId in URLS;

/** Ảnh pet cao `SPRITE_TEXELS * scale` px (rộng theo `spriteTexelsWide`); null khi loài chưa có sheet. `scale` làm tròn về số nguyên >= 1. */
export function petSprite(speciesId: string, scale: number): HTMLImageElement | null {
  const url = URLS[speciesId];
  if (!url) return null;
  const img = h('img', 'dc-pet-sprite');
  img.src = url;
  img.alt = '';
  img.draggable = false;
  const k = Math.max(1, Math.round(scale));
  img.width = spriteTexelsWide(speciesId) * k;
  img.height = SPRITE_TEXELS * k;
  return img;
}
