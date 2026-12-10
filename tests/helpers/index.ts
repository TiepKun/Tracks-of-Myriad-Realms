import type { PetUid } from '../../src/core/ids';
import { FixedRng } from '../../src/core/rng';
import { SPECIES } from '../fixtures/species';
import type { PetInstance } from '../../src/core/state/types';

let counter = 0;

/** Đặt lại bộ đếm uid; gọi trong beforeEach nếu test cần uid cố định. */
export function resetPetUids(): void {
  counter = 0;
}

/** Tạo PetInstance từ fixture: HP đầy theo cấp, uid ổn định dạng `pet-<loài>-<số>`. */
export function makePet(speciesId: string, level: number, overrides: Partial<PetInstance> = {}): PetInstance {
  const def = SPECIES[speciesId];
  if (!def) throw new Error(`Không có fixture loài: ${speciesId}`);
  const hp = def.hpByLevel[level - 1];
  if (hp === undefined) throw new Error(`Fixture ${speciesId} không có cấp ${level}`);
  counter++;
  return {
    uid: `pet-${speciesId}-${counter}` as PetUid,
    speciesId,
    level,
    hp,
    bond: 0,
    isLoan: false,
    ...overrides,
  };
}

/** Bọc FixedRng: trả lần lượt các giá trị, hết thì lặp lại. */
export function fixedRng(...values: number[]): FixedRng {
  return new FixedRng(values);
}
