import type { GameData } from '../data/game-data';
import { GAME_DATA } from '../data/game-data';
import { TRACE_MO_PCT, TRACE_RO_PCT, TRACE_TICKET_COST, TRACE_TICKET_ITEM } from '../data/traces';
import type { SpeciesId } from '../ids';
import { getOwn } from '../util/record';
import { nextHunt } from './trace';
import type { GameState, TraceState } from './types';

/** Nút chính của Đài Dò Vết: Dò vết ×1 → Xem dấu vết → Dấu đã hoàn thành; hết vé thì khóa. */
export type TraceButton = 'do-vet' | 'xem-dau' | 'hoan-thanh' | 'het-ve';

export interface TraceClueView {
  id: string;
  inspected: boolean;
}

export interface TraceEntryView {
  id: string;
  speciesId: SpeciesId;
  speciesName: string;
  quality: TraceState['quality'];
  status: TraceState['status'];
  encounterId: string;
}

export interface TraceCurrentView extends TraceEntryView {
  /** Số manh mối đã xem / tổng. Dấu rõ: 0/0. */
  inspected: number;
  total: number;
  clues: TraceClueView[];
}

/** Ảnh chụp cho UI Đài Dò Vết (T-080) và bản đồ. Không đổi state. */
export interface TraceView {
  tickets: number;
  ticketCost: number;
  /** Tỷ lệ hiển thị trước khi xác nhận; lấy từ cùng hằng số mà `RollTrace` dùng. */
  odds: { mo: number; ro: number };
  button: TraceButton;
  /** Loài mà lần dò vết tới nhắm (hoặc loài đang theo); null khi mọi cuộc săn đã hoàn thành. */
  target: { speciesId: SpeciesId; speciesName: string } | null;
  /** Dấu vết đang theo (chưa `xong`); null nếu không có. */
  current: TraceCurrentView | null;
  /** Dấu vết đã hoàn thành, theo thứ tự hoàn thành (thứ tự trong bản lưu). */
  history: TraceEntryView[];
}

export function traceView(state: GameState, data: GameData = GAME_DATA): TraceView {
  const p = state.persistent;
  const name = (id: SpeciesId): string => getOwn(data.species, id)?.name ?? id;
  const entry = (t: TraceState): TraceEntryView => ({
    id: t.id, speciesId: t.speciesId, speciesName: name(t.speciesId), quality: t.quality, status: t.status, encounterId: t.encounterId,
  });
  const raw = getOwn(p.inventory, TRACE_TICKET_ITEM) ?? 0;
  const tickets = Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 0;
  const active = p.traces.find((t) => t.status !== 'xong');
  const next = active ? undefined : nextHunt(p.traces, data);

  let button: TraceButton;
  if (active) button = 'xem-dau';
  else if (!next) button = 'hoan-thanh';
  else button = tickets >= TRACE_TICKET_COST ? 'do-vet' : 'het-ve';

  const target = active ? { speciesId: active.speciesId, speciesName: name(active.speciesId) }
    : next ? { speciesId: next.speciesId, speciesName: name(next.speciesId) } : null;
  return {
    tickets,
    ticketCost: TRACE_TICKET_COST,
    odds: { mo: TRACE_MO_PCT, ro: TRACE_RO_PCT },
    button,
    target,
    current: active
      ? {
        ...entry(active),
        inspected: active.inspectedIds.length,
        total: active.clueIds.length,
        clues: active.clueIds.map((id) => ({ id, inspected: active.inspectedIds.includes(id) })),
      }
      : null,
    history: p.traces.filter((t) => t.status === 'xong').map(entry),
  };
}
