import { ENCOUNTERS } from './encounters';
import { INTENTS } from './intents';
import { SKILLS } from './skills';
import { SPECIES } from './species';
import { TAMINGS } from './taming';
import type { SpeciesDef, TamingDef } from './types';
import { getOwn, hasKey } from '../util/record';

/** Kiểm dữ liệu thuần hóa so với bảng loài. Tách hàm để test âm với dữ liệu giả. */
export function validateTamings(
  tamings: Readonly<Record<string, TamingDef>>,
  species: Readonly<Record<string, SpeciesDef>>,
): string[] {
  const errors: string[] = [];
  for (const [key, t] of Object.entries(tamings)) {
    if (t.id !== key) errors.push(`taming "${key}": id lệch "${t.id}"`);
    if (!hasKey(species, t.speciesId)) errors.push(`taming "${key}": speciesId "${t.speciesId}" không tồn tại`);
    else if (getOwn(species, t.speciesId)?.tamingId !== key) errors.push(`taming "${key}": loài "${t.speciesId}" không trỏ lại`);
    if (t.actions.length !== 3) errors.push(`taming "${key}": phải đúng 3 hành động`);
    const correct = t.actions.filter((a) => a.correct).length;
    if (correct !== 1) errors.push(`taming "${key}": phải đúng 1 hành động correct (có ${correct})`);
    const ids = new Set<string>();
    for (const a of t.actions) {
      if (ids.has(a.id)) errors.push(`taming "${key}": id hành động "${a.id}" trùng`);
      ids.add(a.id);
    }
  }
  for (const [key, sp] of Object.entries(species)) {
    if (sp.tamingId !== undefined && !hasKey(tamings, sp.tamingId)) {
      errors.push(`species "${key}": tamingId "${sp.tamingId}" không tồn tại`);
    }
  }
  return errors;
}

/** Kiểm tham chiếu chéo của dữ liệu tĩnh. Trả danh sách lỗi (rỗng = hợp lệ). */
export function validateData(): string[] {
  const errors: string[] = [];
  const positive = (xs: readonly number[] | undefined) => !!xs && xs.length > 0 && xs.every((n) => n > 0);
  for (const [key, s] of Object.entries(SKILLS)) {
    if (s.id !== key) errors.push(`skill "${key}": id lệch "${s.id}"`);
    const arr = s.kind === 'damage' ? s.powerByLevel : s.reductionPctByLevel;
    if (!positive(arr)) errors.push(`skill "${key}": thiếu hoặc sai bảng theo cấp`);
  }
  for (const [key, i] of Object.entries(INTENTS)) {
    if (i.id !== key) errors.push(`intent "${key}": id lệch "${i.id}"`);
  }
  for (const [key, sp] of Object.entries(SPECIES)) {
    if (sp.id !== key) errors.push(`species "${key}": id lệch "${sp.id}"`);
    if (!positive(sp.hpByLevel)) errors.push(`species "${key}": hpByLevel phải dương`);
    if (!SKILLS[sp.skillId]) errors.push(`species "${key}": skillId "${sp.skillId}" không tồn tại`);
  }
  for (const [key, e] of Object.entries(ENCOUNTERS)) {
    if (e.id !== key) errors.push(`encounter "${key}": id lệch "${e.id}"`);
    if (!SPECIES[e.speciesId]) errors.push(`encounter "${key}": speciesId "${e.speciesId}" không tồn tại`);
    if (e.enemyHp <= 0) errors.push(`encounter "${key}": enemyHp phải dương`);
    if (e.intentLoop.length === 0) errors.push(`encounter "${key}": intentLoop rỗng`);
    for (const id of e.intentLoop) {
      if (!INTENTS[id]) errors.push(`encounter "${key}": intent "${id}" không tồn tại`);
    }
  }
  errors.push(...validateTamings(TAMINGS, SPECIES));
  return errors;
}
