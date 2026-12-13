import type { Element } from './types';

// T-134 (M6 §3.6). Vòng khắc: Mầm › Đá › Hồn › Dị Tinh › Gió › Mầm. "A › B" nghĩa là A khắc B.
export const ELEMENT_BEATS: Readonly<Record<Element, Element>> = {
  mam: 'da',
  da: 'hon',
  hon: 'di-tinh',
  'di-tinh': 'gio',
  gio: 'mam',
};

/** `attacker` khắc `defender` không. Thiếu hệ ở một bên thì không khắc. */
export function elementBeats(attacker: Element | undefined, defender: Element | undefined): boolean {
  return attacker !== undefined && defender !== undefined && ELEMENT_BEATS[attacker] === defender;
}
