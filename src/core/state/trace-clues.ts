import { ENCOUNTERS } from '../data/encounters';
import { HUNTS } from '../data/traces';
import type { TraceState } from './types';

// T-079. Hiển thị manh mối và điểm gặp của dấu vết ở vùng săn. Hàm thuần, chỉ đọc; luật nằm ở trace.ts.

export type ClueView = 'an' | 'moi' | 'da-xem';

/** Manh mối của cuộc săn có vật neo `anchorId` (id vật `clue`), nếu có. */
export function huntClueByAnchor(anchorId: string): { huntId: string; clueId: string } | undefined {
  for (const h of Object.values(HUNTS)) {
    const c = h.clues.find((x) => x.anchorId === anchorId);
    if (c) return { huntId: h.id, clueId: c.id };
  }
  return undefined;
}

/** Vật neo này có phải manh mối của một cuộc săn không. */
export const isTraceClueAnchor = (anchorId: string): boolean => huntClueByAnchor(anchorId) !== undefined;

/** Ẩn khi chưa có dấu mờ chứa manh mối này; mới khi chưa xem; đã xem sau đó. */
export function clueView(traces: readonly TraceState[], anchorId: string): ClueView {
  const ref = huntClueByAnchor(anchorId);
  if (!ref) return 'moi';
  const t = traces.find((x) => x.id === ref.huntId && x.quality === 'mo' && x.clueIds.includes(ref.clueId));
  if (!t) return 'an';
  return t.inspectedIds.includes(ref.clueId) ? 'da-xem' : 'moi';
}

/** Điểm gặp (vật neo `anchorId`) của dấu vết đã mở (xem đủ manh mối hoặc dấu rõ) và chưa hoàn thành: được đánh dấu nổi bật. */
export function encounterHighlighted(traces: readonly TraceState[], anchorId: string): boolean {
  return traces.some((t) => t.status === 'mo-diem-gap' && ENCOUNTERS[t.encounterId]?.anchorId === anchorId);
}
