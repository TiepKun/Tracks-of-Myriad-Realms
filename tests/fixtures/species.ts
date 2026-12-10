// Fixture dùng dữ liệu thật từ src/core/data (T-030). Giữ file này để test cũ import ổn định.
import { ENCOUNTERS } from '../../src/core/data/encounters';

export { INTENTS } from '../../src/core/data/intents';
export { SKILLS } from '../../src/core/data/skills';
export { SPECIES } from '../../src/core/data/species';
export type { IntentDef, SkillDef, SpeciesDef, Slot } from '../../src/core/data/types';

/** Vòng ý định của Cú La Bàn khi là đối thủ (lấy từ encounter thật). */
export const CU_LA_BAN_INTENT_LOOP: string[] = ENCOUNTERS['gap-cu-la-ban']!.intentLoop;
