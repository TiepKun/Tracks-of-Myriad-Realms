// Công thức dùng chung cho trận ba ô (combat/) và trận 1v1 (duel/).

export const own = <T>(rec: Readonly<Record<string, T>>, k: string): T | undefined =>
  Object.hasOwn(rec, k) ? rec[k] : undefined;

/** Giá trị theo cấp (cấp 1 = phần tử đầu); cấp vượt bảng dùng phần tử cuối. */
export function byLevel(arr: readonly number[] | undefined, level: number): number | undefined {
  if (arr === undefined || arr.length === 0) return undefined;
  const i = Math.min(Math.max(1, Math.trunc(level)), arr.length) - 1;
  return arr[i];
}

/** Sát thương pet lên địch: max(1, floor(power × exposedPct × playerDamagePct / 10000)). */
export function petDamage(power: number, exposedPct: number, playerDamagePct: number): number {
  if (power <= 0) return 0;
  return Math.max(1, Math.floor((power * exposedPct * playerDamagePct) / 10000));
}

/** Sát thương địch lên pet: max(1, floor(power × (100 − giảm) / 100)). */
export function enemyDamage(power: number, reductionPct: number): number {
  if (power <= 0) return 0;
  return Math.max(1, Math.floor((power * (100 - reductionPct)) / 100));
}
