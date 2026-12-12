// T-115. Cờ chỉ có hiệu lực khi URL có `?e2e=1&still=1`: tạm dừng hoạt ảnh nền (vách mưa cuộn, đĩa Đài xoay,
// nhịp thở pet trong trận, hiệu ứng lặp) để e2e kiểm khóa pixel của vật tĩnh. Bản thường không bao giờ bật.
let still = false;

export function stillFromSearch(search: string): boolean {
  const q = new URLSearchParams(search);
  return q.get('e2e') === '1' && q.get('still') === '1';
}

export function setStill(v: boolean): void {
  still = v;
}

export function isStill(): boolean {
  return still;
}
