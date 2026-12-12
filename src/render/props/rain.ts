import { DataTexture, NearestFilter, RepeatWrapping, RGBAFormat, SRGBColorSpace, UnsignedByteType } from 'three';
import { P } from '../palette';

// T-110. Vách Mưa Ngược: tấm mưa là texture nhỏ (nearest) cuộn từ chân lên đỉnh, hai lớp lệch pha.
// Đầu giọt đậm (xanh giọt), đuôi trắng (giấy). Màu lấy từ bảng.

export const RAIN_W = 16;
export const RAIN_H = 32;

const rgb = (hex: number): [number, number, number] => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];

/** Thuần: dữ liệu RGBA của một lớp mưa. Lớp 0 là vệt rõ, lớp 1 là màn mờ phủ nền. */
export function rainPixels(layer: 0 | 1): Uint8Array {
  const data = new Uint8Array(RAIN_W * RAIN_H * 4);
  const tail = rgb(P.giay);
  const head = rgb(P.giot);
  const veil = rgb(layer === 0 ? P.giot : P.giay);
  const set = (x: number, y: number, c: [number, number, number], a: number): void => {
    const i = ((y % RAIN_H) * RAIN_W + x) * 4;
    data[i] = c[0];
    data[i + 1] = c[1];
    data[i + 2] = c[2];
    data[i + 3] = a;
  };
  for (let x = 0; x < RAIN_W; x++) {
    // Màn nền mờ cho mọi cột để vách đọc là một tấm liền.
    for (let y = 0; y < RAIN_H; y++) set(x, y, veil, layer === 0 ? 60 : 85);
    if ((x * 7 + layer * 3) % 5 === 4) continue; // chừa vài cột trống cho nhịp
    const len = 9 + ((x * 5 + layer * 4) % 11);
    const off = (x * 11 + layer * 13) % RAIN_H;
    for (let k = 0; k < len; k++) set(x, off + k, k === len - 1 ? head : tail, layer === 0 ? 255 : 170);
    set(x, off + len, head, layer === 0 ? 255 : 170);
  }
  return data;
}

export function rainTexture(layer: 0 | 1): DataTexture {
  const t = new DataTexture(rainPixels(layer), RAIN_W, RAIN_H, RGBAFormat, UnsignedByteType);
  t.colorSpace = SRGBColorSpace;
  t.wrapS = t.wrapT = RepeatWrapping;
  t.minFilter = t.magFilter = NearestFilter;
  t.generateMipmaps = false;
  t.needsUpdate = true;
  return t;
}
