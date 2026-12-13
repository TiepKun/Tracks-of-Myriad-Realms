import { parseE2eParams } from '../game/e2e-params';

// T-115. Cờ chỉ có hiệu lực khi URL có `?e2e=1&still=1`: tạm dừng hoạt ảnh nền (vách mưa cuộn, đĩa Đài xoay,
// nhịp thở pet trong trận, hiệu ứng lặp) để e2e kiểm khóa pixel của vật tĩnh. Bản thường không bao giờ bật.
let still = false;

export function stillFromSearch(search: string): boolean {
  return parseE2eParams(search, () => false).still;
}

export function setStill(v: boolean): void {
  still = v;
}

export function isStill(): boolean {
  return still;
}
