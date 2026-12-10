// Tra khóa an toàn cho bảng dữ liệu `Record<string, T>`. ID đến từ bản lưu hoặc lệnh (không tin được) có thể
// trùng khóa của Object.prototype (`constructor`, `__proto__`, `toString`...), nên không dùng `rec[k]` hay `k in rec`.

/** Có phải khóa riêng của `rec` (không tính chuỗi prototype). */
export function hasKey(rec: object, k: string): boolean {
  return Object.hasOwn(rec, k);
}

/** `rec[k]` nếu `k` là khóa riêng, ngược lại `undefined`. */
export function getOwn<T>(rec: Readonly<Record<string, T>>, k: string): T | undefined {
  return Object.hasOwn(rec, k) ? rec[k] : undefined;
}

/** Gán khóa riêng, kể cả `__proto__` (phép gán `rec[k] = v` với `__proto__` đổi prototype thay vì tạo khóa). */
export function setOwn<T>(rec: Record<string, T>, k: string, v: T): void {
  Object.defineProperty(rec, k, { value: v, writable: true, enumerable: true, configurable: true });
}
