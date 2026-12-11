import type { GameData } from '../data/game-data';
import { REGIONS } from '../data/regions';
import { TRACE_MO_PCT, TRACE_TICKET_COST, TRACE_TICKET_ITEM, type HuntDef } from '../data/traces';
import type { Rng } from '../rng';
import { getOwn } from '../util/record';
import { busyReason } from './encounter';
import type { CommandResult, GameState, InspectTraceClueCommand, TraceState } from './types';

// Đài Dò Vết (T-078). Luật thuần: ngẫu nhiên chỉ qua `rng` truyền vào. Hợp đồng: docs/ARCHITECTURE.md mục 5.

const fail = (reason: string): CommandResult => ({ ok: false, reason });

const isActive = (t: TraceState): boolean => t.status !== 'xong';

/**
 * Cuộc săn mà vé tiếp theo nhắm: cuộc săn đầu tiên (theo thứ tự khóa của bảng) chưa có dấu vết. undefined khi đã hết.
 * Vé đầu luôn nhắm Cú La Bàn vì đó là cuộc săn duy nhất của demo.
 */
export function nextHunt(traces: readonly TraceState[], data: GameData): HuntDef | undefined {
  return Object.values(data.hunts).find((h) => !traces.some((t) => t.id === h.id));
}

export function rollTrace(state: GameState, rng: Rng, data: GameData): CommandResult {
  const p = state.persistent;
  if (!p.hero) return fail('Hãy chọn Nhà Chinh Phục trước.');
  const busy = busyReason(state);
  if (busy) return fail(busy);
  const shrine = getOwn(REGIONS, p.regionId)?.interactables.some((i) => i.kind === 'trace-shrine') ?? false;
  if (!shrine) return fail('Chỉ dò vết được ở Đài Dò Vết.');
  if (p.traces.some(isActive)) return fail('Bạn đang theo một dấu vết. Hãy hoàn tất nó trước khi dò vết tiếp.');
  const hunt = nextHunt(p.traces, data);
  if (!hunt) return fail('Bạn đã hoàn thành mọi dấu vết hiện có.');
  const enc = getOwn(data.encounters, hunt.encounterId);
  if (!enc || !getOwn(data.species, hunt.speciesId)) return fail('Cuộc săn này thiếu dữ liệu.');
  const tickets = getOwn(p.inventory, TRACE_TICKET_ITEM) ?? 0;
  if (!(tickets >= TRACE_TICKET_COST)) return fail('Bạn chưa có Vé Dò Vết.');

  // Chỉ gọi rng sau khi mọi kiểm tra đã qua: lệnh bị từ chối không làm tiến dãy số.
  const quality: TraceState['quality'] = rng.int(100) < TRACE_MO_PCT ? 'mo' : 'ro';
  const trace: TraceState = {
    id: hunt.id,
    speciesId: hunt.speciesId,
    quality,
    clueIds: quality === 'mo' ? hunt.clues.map((c) => c.id) : [],
    inspectedIds: [],
    encounterId: hunt.encounterId,
    status: quality === 'mo' ? 'dang-theo' : 'mo-diem-gap',
  };
  const ticketsLeft = tickets - TRACE_TICKET_COST;
  return {
    ok: true,
    persist: true,
    events: [{ kind: 'trace-rolled', trace, ticketsLeft }],
    state: {
      ...state,
      persistent: {
        ...p,
        inventory: { ...p.inventory, [TRACE_TICKET_ITEM]: ticketsLeft },
        traces: [...p.traces, trace],
      },
    },
  };
}

// Khoảng cách tới manh mối do tầng game/UI kiểm trước khi gửi lệnh, như InspectClue.
export function inspectTraceClue(state: GameState, cmd: InspectTraceClueCommand, data: GameData): CommandResult {
  const p = state.persistent;
  if (!p.hero) return fail('Hãy chọn Nhà Chinh Phục trước.');
  const busy = busyReason(state);
  if (busy) return fail(busy);
  if (typeof cmd.clueId !== 'string') return fail('Manh mối này không thuộc dấu vết nào bạn đang theo.');
  const trace = p.traces.find((t) => t.clueIds.includes(cmd.clueId));
  const hunt = trace ? getOwn(data.hunts, trace.id) : undefined;
  const clue = hunt?.clues.find((c) => c.id === cmd.clueId);
  if (!trace || !hunt || !clue) return fail('Manh mối này không thuộc dấu vết nào bạn đang theo.');

  const summary = (t: TraceState, fresh: boolean) => ({
    kind: 'trace-clue-inspected' as const, traceId: t.id, clueId: clue.id, fresh,
    inspected: t.inspectedIds.length, total: t.clueIds.length, status: t.status,
  });
  if (trace.inspectedIds.includes(clue.id)) {
    // Xem lại: không lỗi, không ghi, không đổi.
    return { ok: true, persist: false, state, events: [summary(trace, false)] };
  }
  if (trace.status !== 'dang-theo') return fail('Dấu vết này không cần xem thêm manh mối.');

  const enc = getOwn(data.encounters, hunt.encounterId);
  if (!enc) return fail('Cuộc săn này thiếu dữ liệu.');
  if (p.regionId !== enc.regionId) return fail('Manh mối này không ở vùng hiện tại.');
  const anchor = getOwn(REGIONS, p.regionId)?.interactables.find((i) => i.id === clue.anchorId && i.kind === 'clue');
  if (!anchor) return fail('Manh mối này không ở vùng hiện tại.');
  if (anchor.requiresFlags?.some((f) => !p.flags.includes(f))) return fail('Manh mối này chưa mở.');

  const inspectedIds = [...trace.inspectedIds, clue.id];
  const done = trace.clueIds.every((id) => inspectedIds.includes(id));
  const next: TraceState = { ...trace, inspectedIds, status: done ? 'mo-diem-gap' : 'dang-theo' };
  return {
    ok: true,
    persist: true,
    events: [summary(next, true)],
    state: { ...state, persistent: { ...p, traces: p.traces.map((t) => (t.id === trace.id ? next : t)) } },
  };
}
