import { DUNGEONS, SPAWN_DAI, SPAWN_TU_SAU, SPAWN_VAO, type DungeonDef } from './dungeons';
import { isKnownFlag } from './flags';
import { ENCOUNTERS } from './encounters';
import { NPCS } from './npcs';
import { REGIONS } from './regions';
import type { RegionDef } from '../world/region';
import { CHOANG_INTENT_ID, INTENTS } from './intents';
import { SKILLS } from './skills';
import { SPECIES } from './species';
import { TAMINGS } from './taming';
import { HUNTS, type HuntDef } from './traces';
import { ELEMENT_BEATS } from './elements';
import { enemyDefsOf } from './enemies';
import type { EncounterDef, SpeciesDef, TamingDef } from './types';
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

/**
 * Kiểm cuộc săn của Đài Dò Vết (T-078). Không kiểm vật neo của manh mối có trong vùng: T-079 thêm vật vào vùng
 * rồi mới bật kiểm tra đó.
 */
export function validateHunts(
  hunts: Readonly<Record<string, HuntDef>>,
  species: Readonly<Record<string, SpeciesDef>>,
  encounters: Readonly<Record<string, EncounterDef>>,
  regions: Readonly<Record<string, RegionDef>> = REGIONS,
): string[] {
  const errors: string[] = [];
  const usedEncounters = new Set<string>();
  for (const [key, h] of Object.entries(hunts)) {
    if (h.id !== key) errors.push(`hunt "${key}": id lệch "${h.id}"`);
    if (!hasKey(species, h.speciesId)) errors.push(`hunt "${key}": speciesId "${h.speciesId}" không tồn tại`);
    const enc = getOwn(encounters, h.encounterId);
    if (!enc) errors.push(`hunt "${key}": encounterId "${h.encounterId}" không tồn tại`);
    else {
      if (enc.speciesId !== h.speciesId) errors.push(`hunt "${key}": điểm gặp "${h.encounterId}" thuộc loài "${enc.speciesId}", lệch "${h.speciesId}"`);
      if (!enc.tameable) errors.push(`hunt "${key}": điểm gặp "${h.encounterId}" không thuần hóa được nên dấu vết không hoàn thành được`);
      const region = getOwn(regions, enc.regionId);
      if (!region) errors.push(`hunt "${key}": điểm gặp "${h.encounterId}" ở vùng "${enc.regionId}" không tồn tại`);
      else {
        if (!region.interactables.some((i) => i.id === enc.anchorId && i.kind === 'encounter'))
          errors.push(`hunt "${key}": vùng "${enc.regionId}" thiếu vật neo điểm gặp "${enc.anchorId}"`);
        for (const c of h.clues)
          if (!region.interactables.some((i) => i.id === c.anchorId && i.kind === 'clue'))
            errors.push(`hunt "${key}": vùng "${enc.regionId}" thiếu vật neo manh mối "${c.anchorId}"`);
      }
    }
    if (usedEncounters.has(h.encounterId)) errors.push(`hunt "${key}": điểm gặp "${h.encounterId}" đã có cuộc săn khác`);
    usedEncounters.add(h.encounterId);
    if (h.clues.length === 0) errors.push(`hunt "${key}": phải có ít nhất một manh mối`);
    const ids = new Set<string>();
    for (const c of h.clues) {
      if (typeof c.id !== 'string' || c.id === '') errors.push(`hunt "${key}": manh mối thiếu id`);
      else if (ids.has(c.id)) errors.push(`hunt "${key}": manh mối "${c.id}" trùng`);
      ids.add(c.id);
      if (typeof c.anchorId !== 'string' || c.anchorId === '') errors.push(`hunt "${key}": manh mối "${c.id}" thiếu anchorId`);
    }
  }
  return errors;
}

/** Kiểm dữ liệu hang (T-136): id khớp khóa, phòng không trùng, phòng boss có thật. */
export function validateDungeons(dungeons: Readonly<Record<string, DungeonDef>>): string[] {
  const errors: string[] = [];
  for (const [key, d] of Object.entries(dungeons)) {
    if (d.id !== key) errors.push(`dungeon "${key}": id lệch "${d.id}"`);
    if (d.rooms.length === 0) errors.push(`dungeon "${key}": phải có ít nhất một phòng`);
    const ids = new Set<string>();
    for (const r of d.rooms) {
      if (typeof r.id !== 'string' || r.id === '') errors.push(`dungeon "${key}": phòng thiếu id`);
      else if (ids.has(r.id)) errors.push(`dungeon "${key}": phòng "${r.id}" trùng`);
      ids.add(r.id);
    }
    if (!ids.has(d.bossRoomId)) errors.push(`dungeon "${key}": bossRoomId "${d.bossRoomId}" không có trong phòng`);
  }
  return errors;
}

/**
 * Kiểm điểm gặp của hang (T-147 G1, G6). Tách hàm để test âm với dữ liệu giả.
 * - Điểm gặp bật `elementCounter` (trận hang) phải nằm ở một phòng có thật: `regionId` là id phòng trong `dungeons`.
 * - Địch có giáp (`armor > 0`) chỉ có nghĩa khi điểm gặp bật `elementCounter` (vỡ giáp chỉ bật ở đó).
 */
export function validateDungeonEncounters(
  encounters: Readonly<Record<string, EncounterDef>>,
  dungeons: Readonly<Record<string, DungeonDef>>,
): string[] {
  const errors: string[] = [];
  const rooms = new Set(Object.values(dungeons).flatMap((d) => d.rooms.map((r) => r.id)));
  for (const [key, e] of Object.entries(encounters)) {
    if (e.elementCounter === true && !rooms.has(e.regionId)) {
      errors.push(`encounter "${key}": bật elementCounter nhưng regionId "${e.regionId}" không phải phòng hang nào`);
    }
    if (e.elementCounter === true) continue;
    for (const [i, d] of enemyDefsOf(e).entries()) {
      if (d !== null && d.armor !== undefined && d.armor > 0) {
        errors.push(`encounter "${key}" ô địch ${i + 1}: có giáp ${d.armor} nhưng điểm gặp không bật elementCounter (giáp không vỡ được)`);
      }
    }
  }
  return errors;
}

/**
 * Kiểm bố cục hang (T-137, M6 §1, §2, §4) với vùng và điểm gặp. Tách hàm để test âm với dữ liệu giả.
 * - Mỗi phòng là một vùng có id = id phòng, `continentId` = id hang, điểm xuất hiện `vao`.
 * - Phòng có Đài có đúng một vật `brazier` và điểm xuất hiện `dai`; phòng khác (và vùng ngoài hang) không có Đài.
 * - Trận của phòng: có thật, ở đúng vùng, có vật neo, bật `elementCounter`, không thuần hóa.
 * - Cửa chỉ nối phòng kề nhau (phòng 1 nối thêm lối vào); có cửa đi tiếp tới `vao` của phòng sau và cửa về tới `tu-sau`.
 * - Lối vào: cổng ở vùng ngoài dẫn tới `vao` của phòng 1, điểm ra hang có thật, cờ vào hang là cờ đã biết.
 */
export function validateDungeonLayout(
  dungeons: Readonly<Record<string, DungeonDef>>,
  regions: Readonly<Record<string, RegionDef>>,
  encounters: Readonly<Record<string, EncounterDef>>,
): string[] {
  const errors: string[] = [];
  const roomIds = new Set<string>();
  for (const [key, d] of Object.entries(dungeons)) {
    const tag = `dungeon "${key}"`;
    const first = d.rooms[0];
    if (!d.entrance) errors.push(`${tag}: thiếu lối vào (entrance)`);
    else {
      const out = getOwn(regions, d.entrance.regionId);
      if (!out) errors.push(`${tag}: vùng lối vào "${d.entrance.regionId}" không tồn tại`);
      else {
        if (!hasKey(out.spawns, d.entrance.spawnId)) errors.push(`${tag}: vùng "${out.id}" thiếu điểm ra hang "${d.entrance.spawnId}"`);
        const gate = out.interactables.find((i) => i.id === d.entrance!.gateId && i.kind === 'gate');
        const link = out.links.find((l) => l.gateId === d.entrance!.gateId);
        if (!gate || !link || link.toRegion !== first?.id || link.toSpawn !== SPAWN_VAO)
          errors.push(`${tag}: cổng "${d.entrance.gateId}" ở "${out.id}" phải dẫn tới "${SPAWN_VAO}" của phòng 1`);
      }
    }
    if (d.enterFlag !== undefined && !isKnownFlag(d.enterFlag)) errors.push(`${tag}: cờ vào hang "${d.enterFlag}" không có trong danh sách cờ`);
    // T-140: người được cứu khi thắng boss phải là NPC có thật, đứng ở vùng của nó và chỉ hiện khi đã có cờ cứu.
    if (d.rescue) {
      const { npcId, flag } = d.rescue;
      if (!isKnownFlag(flag)) errors.push(`${tag}: cờ cứu "${flag}" không có trong danh sách cờ`);
      const npc = getOwn(NPCS, npcId);
      const spot = npc ? getOwn(regions, npc.regionId)?.interactables.find((x) => x.id === npcId && x.kind === 'npc') : undefined;
      if (!npc) errors.push(`${tag}: người được cứu "${npcId}" không có trong NPCS`);
      else if (!spot) errors.push(`${tag}: NPC "${npcId}" không có vật npc ở vùng "${npc.regionId}"`);
      else if (!(spot.requiresFlags ?? []).includes(flag)) errors.push(`${tag}: NPC "${npcId}" ở "${npc.regionId}" phải chờ cờ cứu "${flag}"`);
      if (d.rescue.lines.length === 0) errors.push(`${tag}: lời người được cứu rỗng`);
    }
    d.rooms.forEach((room, i) => {
      roomIds.add(room.id);
      const where = `${tag} phòng "${room.id}"`;
      const r = getOwn(regions, room.id);
      if (!r) { errors.push(`${where}: không có vùng cùng id`); return; }
      if (r.continentId !== d.id) errors.push(`${where}: continentId "${r.continentId}" phải là "${d.id}"`);
      if (!hasKey(r.spawns, SPAWN_VAO)) errors.push(`${where}: thiếu điểm xuất hiện "${SPAWN_VAO}"`);
      const braziers = r.interactables.filter((x) => x.kind === 'brazier');
      if (room.brazier && (braziers.length !== 1 || !hasKey(r.spawns, SPAWN_DAI)))
        errors.push(`${where}: phòng có Đài cần đúng một vật brazier và điểm xuất hiện "${SPAWN_DAI}"`);
      if (!room.brazier && braziers.length > 0) errors.push(`${where}: có vật brazier nhưng phòng không khai Đài`);
      if (room.encounterId !== undefined) {
        const e = getOwn(encounters, room.encounterId);
        if (!e) errors.push(`${where}: trận "${room.encounterId}" không tồn tại`);
        else {
          if (e.regionId !== room.id) errors.push(`${where}: trận "${e.id}" ở vùng "${e.regionId}"`);
          if (!r.interactables.some((x) => x.id === e.anchorId && x.kind === 'encounter')) errors.push(`${where}: thiếu vật neo "${e.anchorId}" của trận "${e.id}"`);
          if (e.elementCounter !== true) errors.push(`${where}: trận "${e.id}" phải bật elementCounter`);
          if (e.tameable) errors.push(`${where}: trận "${e.id}" không được thuần hóa`);
        }
      }
      const prev = d.rooms[i - 1];
      const next = d.rooms[i + 1];
      const allowed = new Set([prev?.id, next?.id, ...(i === 0 && d.entrance ? [d.entrance.regionId] : [])].filter((x): x is string => x !== undefined));
      for (const l of r.links) if (!allowed.has(l.toRegion)) errors.push(`${where}: cửa "${l.gateId}" nối tới "${l.toRegion}" không kề`);
      if (next && !r.links.some((l) => l.toRegion === next.id && l.toSpawn === SPAWN_VAO)) errors.push(`${where}: thiếu cửa đi tiếp tới "${SPAWN_VAO}" của "${next.id}"`);
      if (prev && !r.links.some((l) => l.toRegion === prev.id && l.toSpawn === SPAWN_TU_SAU)) errors.push(`${where}: thiếu cửa về tới "${SPAWN_TU_SAU}" của "${prev.id}"`);
      if (prev && !hasKey(getOwn(regions, prev.id)?.spawns ?? {}, SPAWN_TU_SAU)) errors.push(`${tag} phòng "${prev.id}": thiếu điểm xuất hiện "${SPAWN_TU_SAU}"`);
      if (i === 0 && d.entrance && !r.links.some((l) => l.toRegion === d.entrance!.regionId && l.toSpawn === d.entrance!.spawnId))
        errors.push(`${where}: phòng 1 thiếu lối ra "${d.entrance.regionId}"`);
    });
  }
  for (const r of Object.values(regions)) {
    if (!roomIds.has(r.id) && r.interactables.some((x) => x.kind === 'brazier')) errors.push(`vùng "${r.id}": Đài Lửa Tinh chỉ đặt trong phòng hang`);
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
    if (i.area !== undefined && i.area !== 'don' && i.preferSlot === null) errors.push(`intent "${key}": ý định diện rộng cần preferSlot`);
    if (i.effect === 'o-gai' && i.preferSlot === null) errors.push(`intent "${key}": Ô Gai cần ô nhắm (preferSlot)`);
  }
  if (!INTENTS[CHOANG_INTENT_ID]) errors.push(`intent "${CHOANG_INTENT_ID}" thiếu (boss vỡ giáp dùng)`);
  for (const [key, e] of Object.entries(ENCOUNTERS)) {
    if (e.enemies === undefined) continue;
    const defs = enemyDefsOf(e);
    const lead = defs.find((d) => d !== null);
    if (!lead) errors.push(`encounter "${key}": enemies không có địch nào`);
    else if (lead.speciesId !== e.speciesId || lead.hp !== e.enemyHp || lead.intentLoop.join() !== e.intentLoop.join()) {
      errors.push(`encounter "${key}": speciesId/enemyHp/intentLoop phải khớp địch chính (ô trái nhất có địch)`);
    }
    for (const [i, d] of defs.entries()) {
      if (d === null) continue;
      const where = `encounter "${key}" ô địch ${i + 1}`;
      if (!SPECIES[d.speciesId]) errors.push(`${where}: speciesId "${d.speciesId}" không tồn tại`);
      if (!Number.isInteger(d.hp) || d.hp <= 0) errors.push(`${where}: hp phải là số nguyên dương`);
      if (d.armor !== undefined && (!Number.isInteger(d.armor) || d.armor < 0)) errors.push(`${where}: armor không hợp lệ`);
      if (d.variant !== undefined && d.variant !== 'thuong' && e.tameable) errors.push(`${where}: dạng ${d.variant} không thuần hóa được`);
      for (const loop of [d.intentLoop, d.phase2IntentLoop]) {
        if (loop === undefined) continue;
        if (loop.length === 0) errors.push(`${where}: vòng ý định rỗng`);
        for (const id of loop) if (!INTENTS[id]) errors.push(`${where}: intent "${id}" không tồn tại`);
      }
    }
  }
  for (const [key, sp] of Object.entries(SPECIES)) {
    if (sp.id !== key) errors.push(`species "${key}": id lệch "${sp.id}"`);
    if (!positive(sp.hpByLevel)) errors.push(`species "${key}": hpByLevel phải dương`);
    if (sp.skillId !== undefined && !SKILLS[sp.skillId]) errors.push(`species "${key}": skillId "${sp.skillId}" không tồn tại`);
    if (sp.skillId === undefined && sp.tamingId !== undefined) errors.push(`species "${key}": có tamingId mà không có skillId`);
    if (sp.element !== undefined && !(sp.element in ELEMENT_BEATS)) errors.push(`species "${key}": hệ "${sp.element}" không tồn tại`);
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
  for (const [key, n] of Object.entries(NPCS)) {
    if (n.id !== key) errors.push(`npc "${key}": id lệch "${n.id}"`);
    if (n.metFlag !== undefined && !isKnownFlag(n.metFlag)) errors.push(`npc "${key}": cờ đã gặp "${n.metFlag}" không có trong danh sách cờ`);
    if (n.metFlag !== undefined && n.loan) errors.push(`npc "${key}": metFlag chỉ dùng cho NPC không giao pet`);
  }
  errors.push(...validateTamings(TAMINGS, SPECIES));
  errors.push(...validateHunts(HUNTS, SPECIES, ENCOUNTERS));
  errors.push(...validateDungeons(DUNGEONS));
  errors.push(...validateDungeonEncounters(ENCOUNTERS, DUNGEONS));
  errors.push(...validateDungeonLayout(DUNGEONS, REGIONS, ENCOUNTERS));
  return errors;
}
