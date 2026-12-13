import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { digestScenarios } from './m1m5-scenarios';

// T-134 · tương thích M1–M5. `tests/fixtures/m1m5-golden.json` được sinh bằng bộ giải quyết TRƯỚC khi thêm nhiều địch
// (commit 18f7f3f) từ cùng kịch bản `m1m5-scenarios.ts`: 4 điểm gặp × 6 đội hình × 5 chiến thuật. Bản mới phải ra cùng
// trạng thái cuối và cùng chuỗi sự kiện từng byte, trừ trường `enemySlot` mới thêm.
describe('T-134 trận một địch M1–M5 giữ nguyên kết quả và thứ tự sự kiện', () => {
  const golden = JSON.parse(readFileSync(new URL('../fixtures/m1m5-golden.json', import.meta.url), 'utf8')) as ReturnType<typeof digestScenarios>;
  const now = digestScenarios();

  it('đủ kịch bản, có cả thắng lẫn thua', () => {
    expect(now).toHaveLength(golden.length);
    expect(new Set(golden.map((g) => g.phase))).toEqual(new Set(['thang', 'thua', 'lap-lenh']));
  });

  it('từng kịch bản trùng bản vàng', () => {
    const diff = now.filter((n, i) => JSON.stringify(n) !== JSON.stringify(golden[i])).map((n) => n.name);
    expect(diff).toEqual([]);
  });
});
