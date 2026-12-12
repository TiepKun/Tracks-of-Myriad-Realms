import namUrl from '../assets/heroes/nam.png';
import nuUrl from '../assets/heroes/nu.png';
import type { HeroBody } from '../core/state/types';
import { h } from './dom';

// T-118. Chân dung Nhà Chinh Phục (T-075 C, hướng trước-trái, 14x22 texel) cho màn chọn. Tạo bằng scripts/heroes/gen-sprites.py.
// Phóng nguyên bội số (CSS pixelated) để texel luôn vuông và sắc.
export const HERO_TEXELS = { w: 14, h: 22 } as const;
const URLS: Record<HeroBody, string> = { nam: namUrl, nu: nuUrl };

export function heroSprite(body: HeroBody, scale: number): HTMLImageElement {
  const img = h('img', 'dc-pet-sprite dc-hero-sprite');
  img.src = URLS[body];
  img.alt = '';
  img.draggable = false;
  const k = Math.max(1, Math.round(scale));
  img.width = HERO_TEXELS.w * k;
  img.height = HERO_TEXELS.h * k;
  return img;
}
