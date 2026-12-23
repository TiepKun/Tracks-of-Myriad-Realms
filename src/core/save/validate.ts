import type { PetUid, SpeciesId } from '../ids';
import { ENCOUNTERS } from '../data/encounters';
import { DUNGEONS, type DungeonDef } from '../data/dungeons';
import { HUNTS, type HuntDef } from '../data/traces';
import type { EncounterDef } from '../data/types';
import { NPCS } from '../data/npcs';
import { DEFAULT_OUTFIT, isOutfitId, isOutfitUnlocked } from '../data/outfits';
import { REGIONS } from '../data/regions';
import { withLoan } from '../state/npc';
import { createInitialState, START_REGION_ID } from '../state/initial';
import type { DungeonProgress, HeroBody, HeroCalling, PetInstance, TraceState } from '../state/types';
import { getOwn, hasKey, setOwn } from '../util/record';
import { LATEST_VERSION, type SaveLatest } from './types';

/** Dữ liệu loài (nếu có) để kiểm speciesId và kẹp HP theo `hpByLevel`. Chưa có thì chỉ kẹp HP ≥ 0. */
export interface ValidateContext {
  species?: Record<SpeciesId, { hpByLevel: readonly number[] }>;
  /** Bảng điểm gặp để đối chiếu bước thuần hóa đang chờ; mặc định `ENCOUNTERS`. Test truyền bảng có thêm điểm gặp giả. */
  encounters?: Readonly<Record<string, EncounterDef>>;
  /** Cuộc săn của Đài Dò Vết để đối chiếu dấu vết (id, điểm gặp, manh mối); mặc định `HUNTS`. */
  hunts?: Readonly<Record<string, HuntDef>>;
  /** Hang, phòng và Đài để đối chiếu `dungeons` (T-136); mặc định `DUNGEONS`. */
  dungeons?: Readonly<Record<string, DungeonDef>>;
}

type Raw = Record<string, unknown>;
const isRecord = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === 'string';
const BODIES: readonly string[] = ['nam', 'nu'] satisfies HeroBody[];
const CALLINGS: readonly string[] = ['do-dau', 'cham-thu'] satisfies HeroCalling[];
const QUALITIES: readonly string[] = ['mo', 'ro'] satisfies TraceState['quality'][];
const STATUSES: readonly string[] = ['dang-theo', 'mo-diem-gap', 'xong'] satisfies TraceState['status'][];

// Khóa đã biết của từng đối tượng. Khóa lạ bị bỏ khi nạp, nên phải được `note` để kích hoạt bản dự phòng.
const TOP_KEYS = [
  'version', 'savedAt', 'hero', 'regionId', 'checkpointId', 'inventory', 'pets', 'party', 'followerUid',
  'followerVisible', 'quest', 'claimedRewardIds', 'traces', 'pendingTaming', 'flags', 'dungeons',
] as const;
const HERO_KEYS = ['body', 'calling', 'outfit'] as const;
const PET_KEYS = ['uid', 'speciesId', 'level', 'hp', 'bond', 'isLoan'] as const;
const QUEST_KEYS = ['completedSteps', 'openedRoutes'] as const;
const TRACE_KEYS = ['id', 'speciesId', 'quality', 'clueIds', 'inspectedIds', 'encounterId', 'status'] as const;
const PENDING_KEYS = ['encounterId', 'speciesId', 'wrongTries'] as const;
const DUNGEON_KEYS = ['clearedRooms', 'activeBrazier', 'litBraziers', 'bossDefeated'] as const;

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
  const speciesDef = (id: string) => (species ? getOwn(species, id) : undefined);

  const unknownKeys = (obj: Raw, known: readonly string[], label: string): void => {
    for (const k of Object.keys(obj)) {
      if (!known.includes(k)) note(`Trường lạ "${k}" trong ${label} bị bỏ.`);
    }
  };
  unknownKeys(raw, TOP_KEYS, 'bản lưu');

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
  let heroOutfitRaw: unknown; // T-125: kiểm sau khi có `flags` (mở khóa suy từ cờ)
  if (raw.hero === null) hero = null;
  else if (!missing('hero')) {
    const h = raw.hero;
    if (isRecord(h) && isStr(h.body) && BODIES.includes(h.body) && isStr(h.calling) && CALLINGS.includes(h.calling)) {
      hero = { body: h.body as HeroBody, calling: h.calling as HeroCalling, outfit: DEFAULT_OUTFIT };
      unknownKeys(h, HERO_KEYS, 'Nhà Chinh Phục');
      heroOutfitRaw = h.outfit;
    } else note('Nhà Chinh Phục không hợp lệ, đặt lại để chọn lại.');
  }

  // regionId, checkpointId
  let regionId = START_REGION_ID;
  if (!missing('regionId')) {
    if (isStr(raw.regionId) && hasKey(REGIONS, raw.regionId)) regionId = raw.regionId;
    else note(`Vùng "${String(raw.regionId)}" không tồn tại, đưa về vùng bắt đầu.`);
  }
  // Hiện checkpoint luôn là ID vùng (đặt khi vào vùng). Khi checkpoint là điểm cổng (GDD 07) thì kiểu này đổi,
  // cần bước migrate v2 và kiểm tra theo bảng điểm cổng, không theo REGIONS.
  let checkpointId = START_REGION_ID;
  if (!missing('checkpointId')) {
    if (isStr(raw.checkpointId) && hasKey(REGIONS, raw.checkpointId)) checkpointId = raw.checkpointId;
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
          setOwn(inventory, k, n);
        } else {
          note(`Số lượng "${k}" không phải số, đặt về 0.`);
          setOwn(inventory, k, 0);
        }
      }
      for (const k of Object.keys(base.inventory)) {
        if (!hasKey(raw.inventory, k)) note(`Thiếu vật phẩm "${k}", đặt về 0.`);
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
        const def = speciesDef(p.speciesId);
        if (species && !def) {
          note(`Bỏ pet "${p.uid}": loài "${p.speciesId}" không tồn tại.`);
          return;
        }
        seen.add(p.uid);
        unknownKeys(p, PET_KEYS, `pet "${p.uid}"`);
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
      unknownKeys(raw.quest, QUEST_KEYS, 'quest');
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
      const seenTrace = new Set<string>();
      raw.traces.forEach((t: unknown, i: number) => {
        if (
          !isRecord(t) || !isStr(t.id) || !isStr(t.speciesId) || !isStr(t.encounterId) ||
          !isStr(t.quality) || !QUALITIES.includes(t.quality) ||
          !isStr(t.status) || !STATUSES.includes(t.status)
        ) {
          note(`Bỏ dấu vết thứ ${i + 1}: trường không hợp lệ.`);
          return;
        }
        if (species && !speciesDef(t.speciesId)) {
          note(`Bỏ dấu vết "${t.id}": loài "${t.speciesId}" không tồn tại.`);
          return;
        }
        if (seenTrace.has(t.id)) {
          note(`Bỏ dấu vết trùng id "${t.id}".`);
          return;
        }
        seenTrace.add(t.id);
        unknownKeys(t, TRACE_KEYS, `dấu vết "${t.id}"`);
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
    if (isRecord(pt) && isStr(pt.encounterId) && isStr(pt.speciesId) && !(species && !speciesDef(pt.speciesId))) {
      unknownKeys(pt, PENDING_KEYS, 'bước thuần hóa đang chờ');
      const w = typeof pt.wrongTries === 'number' && Number.isFinite(pt.wrongTries) ? Math.max(0, Math.floor(pt.wrongTries)) : 0;
      if (w !== pt.wrongTries) note('"wrongTries" không hợp lệ, đặt về ' + w + '.');
      pendingTaming = { encounterId: pt.encounterId, speciesId: pt.speciesId, wrongTries: w };
    } else note('Bước thuần hóa đang chờ không hợp lệ, bỏ.');
  }

  // Đối chiếu chéo thuần hóa. Pet `pet:<enc>` là kết quả thuần hóa điểm gặp <enc>: phải có cờ `tamed:<enc>`.
  // Cờ này chặn đánh lại điểm gặp đã thuần hóa, nên thiếu thì bù.
  for (const pet of pets) {
    if (!pet.uid.startsWith('pet:') || pet.uid.length <= 4) continue;
    const flag = `tamed:${pet.uid.slice(4)}`;
    if (!flags.includes(flag)) {
      flags.push(flag);
      note(`Pet "${pet.uid}" đã thuần hóa nhưng thiếu cờ "${flag}", đã bù.`);
    }
  }
  if (pendingTaming) {
    const enc = pendingTaming.encounterId;
    const encounters = ctx.encounters ?? ENCOUNTERS;
    if (!hasKey(encounters, enc)) {
      pendingTaming = null;
      note(`Bước thuần hóa đang chờ trỏ tới điểm gặp "${enc}" không tồn tại, bỏ.`);
    } else if (flags.includes(`tamed:${enc}`) || petByUid.has(`pet:${enc}`)) {
      pendingTaming = null;
      note(`Điểm gặp "${enc}" đã thuần hóa, bỏ bước thuần hóa đang chờ.`);
    } else {
      const def = getOwn(encounters, enc);
      if (def && !def.tameable) {
        pendingTaming = null;
        note(`Điểm gặp "${enc}" không thuần hóa được, bỏ bước thuần hóa đang chờ.`);
      } else if (def && def.speciesId !== pendingTaming.speciesId) {
        note(`Loài của bước thuần hóa đang chờ lệch với điểm gặp "${enc}", sửa về "${def.speciesId}".`);
        pendingTaming = { ...pendingTaming, speciesId: def.speciesId };
      }
    }
  }

  // Đối chiếu dấu vết (T-078, T-096). Một lượt, không lặp: mỗi dấu vết được chuẩn hóa độc lập rồi xong, nên chạy lại
  // trên kết quả không đổi gì. Quy tắc: dấu vết phải thuộc một cuộc săn có thật (id), cùng điểm gặp và loài với cuộc săn
  // đó; dấu mờ lấy manh mối theo cuộc săn (bản lưu cũ có thể giữ tên manh mối đã đổi), dấu rõ không có manh mối;
  // inspectedIds ⊆ clueIds; thuần hóa rồi thì `xong`; chưa thuần hóa thì dấu rõ luôn `mo-diem-gap`, dấu mờ chỉ lên
  // `mo-diem-gap` khi đã xem hết manh mối thật của cuộc săn.
  const traceEncounters = ctx.encounters ?? ENCOUNTERS;
  const hunts = ctx.hunts ?? HUNTS;
  const fixedTraces: TraceState[] = [];
  for (const t of traces) {
    const hunt = getOwn(hunts, t.id);
    if (!hunt) {
      note(`Bỏ dấu vết "${t.id}": không thuộc cuộc săn nào.`);
      continue;
    }
    if (hunt.encounterId !== t.encounterId) {
      note(`Bỏ dấu vết "${t.id}": điểm gặp "${t.encounterId}" lệch với cuộc săn (phải là "${hunt.encounterId}").`);
      continue;
    }
    if (hunt.speciesId !== t.speciesId) {
      note(`Bỏ dấu vết "${t.id}": loài "${t.speciesId}" lệch với cuộc săn.`);
      continue;
    }
    const enc = getOwn(traceEncounters, t.encounterId);
    if (!enc) {
      note(`Bỏ dấu vết "${t.id}": điểm gặp "${t.encounterId}" không tồn tại.`);
      continue;
    }
    if (enc.speciesId !== t.speciesId) {
      note(`Bỏ dấu vết "${t.id}": loài "${t.speciesId}" lệch với điểm gặp "${t.encounterId}".`);
      continue;
    }
    const clueIds = t.quality === 'mo' ? hunt.clues.map((c) => c.id) : [];
    if (clueIds.length !== t.clueIds.length || clueIds.some((c, i) => c !== t.clueIds[i])) {
      note(`Dấu vết "${t.id}" có danh sách manh mối lệch với cuộc săn, đặt lại theo cuộc săn.`);
    }
    let inspectedIds = t.inspectedIds;
    if (!inspectedIds.every((c) => clueIds.includes(c))) {
      inspectedIds = inspectedIds.filter((c) => clueIds.includes(c));
      note(`Dấu vết "${t.id}" có manh mối đã xem không thuộc dấu vết, đã bỏ.`);
    }
    const tamed = flags.includes(`tamed:${t.encounterId}`) || petByUid.has(`pet:${t.encounterId}`);
    const allSeen = clueIds.every((c) => inspectedIds.includes(c));
    const status: TraceState['status'] = tamed ? 'xong' : t.quality === 'ro' || allSeen ? 'mo-diem-gap' : 'dang-theo';
    if (status !== t.status) note(`Trạng thái dấu vết "${t.id}" ("${t.status}") lệch với dữ liệu, sửa về "${status}".`);
    fixedTraces.push({ ...t, clueIds, inspectedIds, status });
  }

  // dungeons (V2, T-136). Mỗi hang chuẩn hóa độc lập theo `DungeonDef`; phòng/Đài không có trong dữ liệu bị lọc,
  // `activeBrazier` phải thuộc `litBraziers`, `bossDefeated` và phòng boss đã xong đi cùng nhau (thiếu bên nào thì suy từ
  // bên kia, T-154). Một lượt, nên chạy lại không đổi gì.
  const dungeonDefs = ctx.dungeons ?? DUNGEONS;
  const dungeons: Record<string, DungeonProgress> = {};
  if (!missing('dungeons')) {
    if (!isRecord(raw.dungeons)) note('"dungeons" sai kiểu, dùng danh sách rỗng.');
    else {
      for (const [dId, d] of Object.entries(raw.dungeons)) {
        const def = getOwn(dungeonDefs, dId);
        if (!def) {
          note(`Bỏ hang "${dId}": không tồn tại.`);
          continue;
        }
        if (!isRecord(d)) {
          note(`Bỏ tiến trình hang "${dId}": sai kiểu.`);
          continue;
        }
        unknownKeys(d, DUNGEON_KEYS, `hang "${dId}"`);
        const roomIds = def.rooms.map((r) => r.id);
        const brazierIds = def.rooms.filter((r) => r.brazier).map((r) => r.id);
        /** Danh sách id phòng: thiếu/sai kiểu → rỗng; id lạ, không đủ điều kiện (`allowed`) hoặc trùng bị bỏ. */
        const rooms = (v: unknown, label: string, allowed: readonly string[]): string[] => {
          if (v === undefined) {
            note(`Hang "${dId}" thiếu "${label}", dùng danh sách rỗng.`);
            return [];
          }
          if (!Array.isArray(v)) {
            note(`Hang "${dId}": "${label}" sai kiểu, dùng danh sách rỗng.`);
            return [];
          }
          const out: string[] = [];
          for (const r of v) {
            if (!isStr(r) || !allowed.includes(r)) note(`Hang "${dId}": "${label}" có "${String(r)}" không hợp lệ, đã bỏ.`);
            else if (out.includes(r)) note(`Hang "${dId}": "${label}" có "${r}" trùng, đã bỏ.`);
            else out.push(r);
          }
          return out;
        };
        const clearedRooms = rooms(d.clearedRooms, 'clearedRooms', roomIds);
        const litBraziers = rooms(d.litBraziers, 'litBraziers', brazierIds);
        let activeBrazier: string | null = null;
        if (d.activeBrazier === undefined) note(`Hang "${dId}" thiếu "activeBrazier", đặt về null.`);
        else if (d.activeBrazier !== null) {
          if (isStr(d.activeBrazier) && litBraziers.includes(d.activeBrazier)) activeBrazier = d.activeBrazier;
          else note(`Hang "${dId}": "activeBrazier" không thuộc các Đài đã thắp, đặt về null.`);
        }
        let bossDefeated = false;
        if (d.bossDefeated === undefined) note(`Hang "${dId}" thiếu "bossDefeated", đặt về false.`);
        else if (typeof d.bossDefeated === 'boolean') bossDefeated = d.bossDefeated;
        else note(`Hang "${dId}": "bossDefeated" sai kiểu, đặt về false.`);
        if (bossDefeated && !clearedRooms.includes(def.bossRoomId)) {
          clearedRooms.push(def.bossRoomId);
          note(`Hang "${dId}": đã thắng boss mà thiếu phòng "${def.bossRoomId}" trong clearedRooms, đã thêm.`);
        } else if (!bossDefeated && clearedRooms.includes(def.bossRoomId)) {
          // T-154: phòng boss đã xong mà chưa thắng boss là trạng thái kẹt (trận boss bị chặn vì phòng đã xong, clearRoom
          // không chạy lại nên bossDefeated không bao giờ thành true). Phòng boss chỉ xong khi thắng boss: suy ra đã thắng.
          bossDefeated = true;
          note(`Hang "${dId}": phòng boss "${def.bossRoomId}" đã xong mà "bossDefeated" là false, đặt về true.`);
        }
        setOwn(dungeons, dId, { clearedRooms, activeBrazier, litBraziers, bossDefeated });
      }
    }
  }

  // Save cũ (trước T-040) đã qua cổng Lối Rễ mà chưa có cờ nhận Bọ Đèn: bù cờ và pet mượn để không kẹt.
  const loanDef = NPCS.diep?.loan;
  let loanFix = { pets, party, flags };
  if (loanDef && hero && !flags.includes(loanDef.flag) && (regionId !== START_REGION_ID || claimedRewardIds.length > 0)) {
    const fixed = withLoan({ ...base, pets, party, flags }, loanDef);
    loanFix = { pets: fixed.pets, party: fixed.party, flags: fixed.flags };
    note(`Bản lưu đã qua cổng mà thiếu cờ "${loanDef.flag}", đã bù cờ và pet mượn.`);
  }

  // T-125. Bộ đang mặc: thiếu (bản lưu cũ) thì bộ khởi đầu, không báo; giá trị lạ hoặc bộ còn khóa thì về bộ khởi đầu và báo.
  if (hero && heroOutfitRaw !== undefined) {
    if (!isOutfitId(heroOutfitRaw)) note(`Bộ trang phục "${String(heroOutfitRaw)}" không tồn tại, đặt về bộ khởi đầu.`);
    else if (!isOutfitUnlocked(heroOutfitRaw, loanFix.flags)) note(`Bộ trang phục "${heroOutfitRaw}" chưa mở, đặt về bộ khởi đầu.`);
    else hero = { ...hero, outfit: heroOutfitRaw };
  }

  const save: SaveLatest = {
    version: LATEST_VERSION,
    savedAt,
    hero,
    regionId,
    checkpointId,
    inventory,
    pets: loanFix.pets,
    party: loanFix.party,
    followerUid,
    followerVisible,
    quest,
    claimedRewardIds,
    traces: fixedTraces,
    pendingTaming,
    flags: loanFix.flags,
    dungeons,
  };
  return { save, repaired };
}
