import namUrl from '../assets/heroes/nam.png';
import nuUrl from '../assets/heroes/nu.png';
import namRungUrl from '../assets/heroes/nam-non-tan-rung.png';
import nuRungUrl from '../assets/heroes/nu-non-tan-rung.png';
import namHangUrl from '../assets/heroes/nam-trum-re-dem.png';
import nuHangUrl from '../assets/heroes/nu-trum-re-dem.png';
import type { OutfitId } from '../core/data/outfits';
import type { HeroBody } from '../core/state/types';
import { h } from './dom';

// T-118. Chân dung Nhà Chinh Phục (T-075 C, hướng trước-trái, 14x22 texel) cho màn chọn. Tạo bằng scripts/heroes/gen-sprites.py.
// Phóng nguyên bội số (CSS pixelated) để texel luôn vuông và sắc.
export const HERO_TEXELS = { w: 14, h: 22 } as const;
const URLS: Record<HeroBody, string> = { nam: namUrl, nu: nuUrl };

// T-125. Chân dung từng bộ (cắt từ T-105 C bằng scripts/heroes/gen-outfits.py); bộ khởi đầu dùng URLS ở trên.
const OUTFIT_URLS: Record<OutfitId, Record<HeroBody, string>> = {
  'nguoi-lang-thang': URLS,
  'non-tan-rung': { nam: namRungUrl, nu: nuRungUrl },
  'trum-re-dem': { nam: namHangUrl, nu: nuHangUrl },
};

export function outfitSprite(body: HeroBody, outfit: OutfitId, scale: number): HTMLImageElement {
  return heroSprite(body, scale, OUTFIT_URLS[outfit][body]);
}

export function heroSprite(body: HeroBody, scale: number, url: string = URLS[body]): HTMLImageElement {
  const img = h('img', 'dc-pet-sprite dc-hero-sprite');
  img.src = url;
  img.alt = '';
  img.draggable = false;
  const k = Math.max(1, Math.round(scale));
  img.width = HERO_TEXELS.w * k;
  img.height = HERO_TEXELS.h * k;
  return img;
}
