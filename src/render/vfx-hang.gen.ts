// tự sinh bởi scripts/vfx/gen-strips.py từ scripts/vfx/hang-strips.json, đừng sửa tay.
import type { VfxDef } from './vfx-defs';

export const VFX_HANG: Readonly<Record<string, VfxDef>> = {
  'o-gai-dat': { id: 'o-gai-dat', frames: 14, msPerFrame: 60, loop: false, anchor: { x: 15, y: 22 }, lift: 0, group: 'hang' },
  'o-gai-dam': { id: 'o-gai-dam', frames: 12, msPerFrame: 55, loop: false, anchor: { x: 15, y: 22 }, lift: 0, group: 'hang' },
  'o-gai-het': { id: 'o-gai-het', frames: 14, msPerFrame: 60, loop: false, anchor: { x: 15, y: 22 }, lift: 0, group: 'hang' },
  'mat-giap': { id: 'mat-giap', frames: 12, msPerFrame: 55, loop: false, anchor: { x: 15, y: 15 }, lift: 0.5, group: 'hang' },
  'vo-giap': { id: 'vo-giap', frames: 16, msPerFrame: 60, loop: false, anchor: { x: 15, y: 15 }, lift: 0.5, group: 'hang' },
  'dien-rong': { id: 'dien-rong', frames: 8, msPerFrame: 85, loop: false, anchor: { x: 15, y: 18 }, lift: 0.35, group: 'hang' },
  'dien-rong-phu': { id: 'dien-rong-phu', frames: 8, msPerFrame: 85, loop: false, anchor: { x: 15, y: 18 }, lift: 0.35, group: 'hang' },
  'boss-dap-re': { id: 'boss-dap-re', frames: 8, msPerFrame: 90, loop: false, anchor: { x: 15, y: 20 }, lift: 0.2, group: 'hang' },
  'boss-doi-giai-doan': { id: 'boss-doi-giai-doan', frames: 8, msPerFrame: 110, loop: false, anchor: { x: 15, y: 15 }, lift: 0.5, group: 'hang' },
};
