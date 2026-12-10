import type { PetUid, SpeciesId } from '../ids';
import { REGIONS } from '../data/regions';
import { createInitialState, START_REGION_ID } from '../state/initial';
import type { HeroBody, HeroCalling, PetInstance, TraceState } from '../state/types';
import type { SaveLatest } from './types';

/** Dữ liệu loài (nếu có) để kiểm speciesId và kẹp HP theo `hpByLevel`. Chưa có thì chỉ kẹp HP ≥ 0. */
export interface ValidateContext {
  species?: Record<SpeciesId, { hpByLevel: readonly number[] }>;
}

type Raw = Record<string, unknown>;
const isRecord = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === 'string';
const BODIES: readonly string[] = ['nam', 'nu'] satisfies HeroBody[];
const CALLINGS: readonly string[] = ['do-dau', 'cham-thu'] satisfies HeroCalling[];
const QUALITIES: readonly string[] = ['mo', 'ro'] satisfies TraceState['quality'][];
const STATUSES: readonly string[] = ['dang-theo', 'mo-diem-gap', 'xong'] satisfies TraceState['status'][];

/**
 * Sửa nhẹ một bản lưu đã qua `migrate` (nội dung chưa được tin). Không ném lỗi với dữ liệu xấu.
 * `repaired` liệt kê mọi thay đổi bằng tiếng Việt; rỗng nghĩa là bản lưu nguyên vẹn.
 */
export function validateSave(input: unknown, ctx: ValidateContext = {}): { save: SaveLatest; repaired: string[] } {
  const raw: Raw = isRecord(input) ? input : {};
  const base = createInitialState().persistent;
  const repaired: string[] = [];
  const note = (m: string) => repaired.push(m);
  const species = ctx.species;

  const missing = (key: string): boolean => {
    if (raw[key] === undefined) {
      note(`Thiếu trường "${key}", dùng giá trị mặc định.`);
      return true;
    }
    return false;
  };

  // savedAt
  let savedAt = '';
  if (isStr(raw.savedAt)) savedAt = raw.savedAt;
  else note('Thiếu hoặc sai "savedAt".');

  // hero
  let hero = base.hero;
  if (raw.hero === null) hero = null;
  else if (!missing('hero')) {
    const h = raw.hero;
    if (isRecord(h) && isStr(h.body) && BODIES.includes(h.body) && isStr(h.calling) && CALLINGS.includes(h.calling)) {
      hero = { body: h.body as HeroBody, calling: h.calling as HeroCalling };
    } else note('Nhà Chinh Phục không hợp lệ, đặt lại để chọn lại.');
  }

  // regionId, checkpointId
  let regionId = START_REGION_ID;
  if (!missing('regionId')) {
    if (isStr(raw.regionId) && REGIONS[raw.regionId]) regionId = raw.regionId;
    else note(`Vùng "${String(raw.regionId)}" không tồn tại, đưa về vùng bắt đầu.`);
  }
  let checkpointId = START_REGION_ID;
  if (!missing('checkpointId')) {
    if (isStr(raw.checkpointId) && REGIONS[raw.checkpointId]) checkpointId = raw.checkpointId;
    else note(`Điểm hồi "${String(raw.checkpointId)}" không tồn tại, đưa về vùng bắt đầu.`);
  }

  // inventory
  const inventory: Record<string, number> = { ...base.inventory };
  if (!missing('inventory')) {
    if (isRecord(raw.inventory)) {
      for (const [k, v] of Object.entries(raw.inventory)) {
        if (typeof v === 'number' && Number.isFinite(v)) {
          const n = Math.max(0, Math.floor(v));
          if (n !== v) note(`Số lượng "${k}" (${v}) không hợp lệ, đặt về ${n}.`);
          inventory[k] = n;
        } else {
          note(`Số lượng "${k}" không phải số, đặt về 0.`);
          inventory[k] = 0;
        }
      }
      for (const k of Object.keys(base.inventory)) {
        if (!(k in raw.inventory)) note(`Thiếu vật phẩm "${k}", đặt về 0.`);
      }
    } else note('"inventory" sai kiểu, dùng kho mặc định.');
  }

  // pets
  const pets: PetInstance[] = [];
  if (!missing('pets')) {
    if (!Array.isArray(raw.pets)) note('"pets" sai kiểu, bỏ toàn bộ.');
    else {
      const seen = new Set<string>();
      raw.pets.forEach((p: unknown, i: number) => {
        if (!isRecord(p) || !isStr(p.uid) || !isStr(p.speciesId)) {
          note(`Bỏ pet thứ ${i + 1}: thiếu uid hoặc loài.`);
          return;
        }
        if (seen.has(p.uid)) {
          note(`Bỏ pet trùng uid "${p.uid}".`);
          return;
        }
        const def = species?.[p.speciesId];
        if (species && !def) {
          note(`Bỏ pet "${p.uid}": loài "${p.speciesId}" không tồn tại.`);
          return;
        }
        seen.add(p.uid);
        let level = typeof p.level === 'number' && Number.isInteger(p.level) && p.level >= 1 ? p.level : 1;
        if (level !== p.level) note(`Cấp của pet "${p.uid}" không hợp lệ, đặt về ${level}.`);
        if (def && level > def.hpByLevel.length) {
          note(`Cấp của pet "${p.uid}" vượt dữ liệu loài, kẹp về ${def.hpByLevel.length}.`);
          level = def.hpByLevel.length;
        }
        const maxHp = def?.hpByLevel[level - 1];
        let hp: number;
        if (typeof p.hp === 'number' && Number.isFinite(p.hp)) hp = Math.floor(p.hp);
        else {
          hp = maxHp ?? 0;
          note(`HP của pet "${p.uid}" không phải số, đặt về ${hp}.`);
        }
        const clamped = Math.max(0, maxHp === undefined ? hp : Math.min(hp, maxHp));
        if (clamped !== p.hp && typeof p.hp === 'number') note(`HP của pet "${p.uid}" (${p.hp}) ngoài khoảng hợp lệ, kẹp về ${clamped}.`);
        hp = clamped;
        const bond = typeof p.bond === 'number' && Number.isFinite(p.bond) ? Math.max(0, Math.floor(p.bond)) : 0;
        if (bond !== p.bond) note(`Độ gắn bó của pet "${p.uid}" không hợp lệ, đặt về ${bond}.`);
        let isLoan: boolean;
        if (typeof p.isLoan === 'boolean') isLoan = p.isLoan;
        else {
          isLoan = p.uid.startsWith('loan:');
          note(`Thiếu "isLoan" của pet "${p.uid}", suy ra ${isLoan} từ uid.`);
        }
        pets.push({ uid: p.uid, speciesId: p.speciesId, level, hp, bond, isLoan });
      });
    }
  }
  const petByUid = new Map<PetUid, PetInstance>(pets.map((p) => [p.uid, p]));

  // party
  const party: [PetUid | null, PetUid | null, PetUid | null] = [null, null, null];
  if (!missing('party')) {
    if (!Array.isArray(raw.party)) note('"party" sai kiểu, đội để trống.');
    else {
      if (raw.party.length !== 3) note('"party" không đủ ba ô, chuẩn hóa về ba ô.');
      const used = new Set<string>();
      for (let i = 0; i < 3; i++) {
        const u: unknown = raw.party[i];
        if (u === null || u === undefined) continue;
        if (!isStr(u) || !petByUid.has(u)) {
          note(`Ô đội ${i + 1} trỏ tới pet không có trong sổ pet, để trống.`);
        } else if (used.has(u)) {
          note(`Ô đội ${i + 1} trùng pet "${u}", để trống.`);
        } else {
          used.add(u);
          party[i] = u;
        }
      }
    }
  }

  // follower
  let followerUid: PetUid | null = null;
  if (!missing('followerUid') && raw.followerUid !== null) {
    const f = isStr(raw.followerUid) ? petByUid.get(raw.followerUid) : undefined;
    if (!f) note('Pet đi theo không có trong sổ pet, bỏ.');
    else if (f.isLoan) note('Pet đi theo là pet mượn, bỏ.');
    else followerUid = f.uid;
  }
  let followerVisible = false;
  if (!missing('followerVisible')) {
    if (typeof raw.followerVisible === 'boolean') followerVisible = raw.followerVisible;
    else note('"followerVisible" sai kiểu, đặt về false.');
  }
  if (followerVisible && followerUid === null) {
    followerVisible = false;
    if (raw.followerVisible === true) note('Không có pet đi theo nên tắt hiển thị pet đi theo.');
  }

  const strings = (v: unknown, label: string): string[] => {
    if (v === undefined) {
      note(`Thiếu trường "${label}", dùng danh sách rỗng.`);
      return [];
    }
    if (!Array.isArray(v)) {
      note(`"${label}" sai kiểu, dùng danh sách rỗng.`);
      return [];
    }
    const out = [...new Set(v.filter(isStr))];
    if (out.length !== v.length) note(`"${label}" có phần tử sai kiểu hoặc trùng, đã lọc bỏ.`);
    return out;
  };

  // quest
  let quest = base.quest;
  if (!missing('quest')) {
    if (isRecord(raw.quest)) {
      quest = {
        completedSteps: strings(raw.quest.completedSteps, 'quest.completedSteps'),
        openedRoutes: strings(raw.quest.openedRoutes, 'quest.openedRoutes'),
      };
    } else note('"quest" sai kiểu, dùng mặc định.');
  }

  const claimedRewardIds = missing('claimedRewardIds') ? [] : strings(raw.claimedRewardIds, 'claimedRewardIds');
  const flags = missing('flags') ? [] : strings(raw.flags, 'flags');

  // traces
  const traces: TraceState[] = [];
  if (!missing('traces')) {
    if (!Array.isArray(raw.traces)) note('"traces" sai kiểu, bỏ toàn bộ.');
    else {
      raw.traces.forEach((t: unknown, i: number) => {
        if (
          !isRecord(t) || !isStr(t.id) || !isStr(t.speciesId) || !isStr(t.encounterId) ||
          !isStr(t.quality) || !QUALITIES.includes(t.quality) ||
          !isStr(t.status) || !STATUSES.includes(t.status)
        ) {
          note(`Bỏ dấu vết thứ ${i + 1}: trường không hợp lệ.`);
          return;
        }
        if (species && !species[t.speciesId]) {
          note(`Bỏ dấu vết "${t.id}": loài "${t.speciesId}" không tồn tại.`);
          return;
        }
        if (traces.some((x) => x.id === t.id)) {
          note(`Bỏ dấu vết trùng id "${t.id}".`);
          return;
        }
        traces.push({
          id: t.id,
          speciesId: t.speciesId,
          quality: t.quality as TraceState['quality'],
          clueIds: strings(t.clueIds, `traces[${t.id}].clueIds`),
          inspectedIds: strings(t.inspectedIds, `traces[${t.id}].inspectedIds`),
          encounterId: t.encounterId,
          status: t.status as TraceState['status'],
        });
      });
    }
  }

  // pendingTaming
  let pendingTaming = base.pendingTaming;
  if (!missing('pendingTaming') && raw.pendingTaming !== null) {
    const pt = raw.pendingTaming;
    if (isRecord(pt) && isStr(pt.encounterId) && isStr(pt.speciesId) && !(species && !species[pt.speciesId])) {
      const w = typeof pt.wrongTries === 'number' && Number.isFinite(pt.wrongTries) ? Math.max(0, Math.floor(pt.wrongTries)) : 0;
      if (w !== pt.wrongTries) note('"wrongTries" không hợp lệ, đặt về ' + w + '.');
      pendingTaming = { encounterId: pt.encounterId, speciesId: pt.speciesId, wrongTries: w };
    } else note('Bước thuần hóa đang chờ không hợp lệ, bỏ.');
  }

  const save: SaveLatest = {
    version: 1,
    savedAt,
    hero,
    regionId,
    checkpointId,
    inventory,
    pets,
    party,
    followerUid,
    followerVisible,
    quest,
    claimedRewardIds,
    traces,
    pendingTaming,
    flags,
  };
  return { save, repaired };
}
