import { describe, expect, it } from 'vitest';
import { afterTaming } from '../helpers/t057';
import { loan, ok, stateWith } from '../helpers/t039';
import {
  buildRoster, feedView, placeInSlot, removeFromSlots, sendFirst, slotRows, upgradeView, validateSlots,
} from '../../src/ui/party-model';

// Sau thuần hóa Nấm Ô: [Bọ Đèn mượn, Nấm Ô, trống]; 2 Hạt Mưa, 0 Khẩu phần.
const tamed = () => afterTaming();
const NAM = 'pet:gap-nam-o';
const BO = 'loan:bo-den-1';

describe('buildRoster / slotRows', () => {
  it('pet sở hữu và pet mượn tách nhóm; pet mượn có cờ isLoan', () => {
    const r = buildRoster(tamed());
    expect(r.owned.map((x) => x.uid)).toEqual([NAM]);
    expect(r.loans.map((x) => x.uid)).toEqual([BO]);
    expect(r.loans[0]!.isLoan).toBe(true);
  });
  it('dòng pet: tên, Lv., HP, kỹ năng, Thân thiết, ô và đi theo', () => {
    const n = buildRoster(tamed()).owned[0]!;
    expect(n).toMatchObject({ name: 'Nấm Ô', level: 1, hp: 30, maxHp: 30, bond: 0, slot: 1, slotText: 'Ô Giữa', followerText: 'Không đi theo' });
    expect(n.skillText).toBe('Tán Che · Giảm sát thương 50%');
    expect(n.bondText).toBe('Thân thiết 0 / 1');
  });
  it('trạng thái đi theo: hiện / ẩn', () => {
    const s = tamed();
    const vis = { ...s, persistent: { ...s.persistent, followerUid: NAM, followerVisible: true } };
    expect(buildRoster(vis).owned[0]!.followerText).toBe('Đang đi theo');
    const hid = { ...s, persistent: { ...s.persistent, followerUid: NAM, followerVisible: false } };
    expect(buildRoster(hid).owned[0]!.followerText).toBe('Đi theo (đang ẩn)');
  });
  it('ba ô theo thứ tự trái/giữa/phải, ô trống là null', () => {
    const rows = slotRows(tamed());
    expect(rows.map((r) => r?.uid ?? null)).toEqual([BO, NAM, null]);
  });
});

describe('đổi ô đội hình', () => {
  const slots: [string | null, string | null, string | null] = [BO, NAM, null];
  it('Ra sân đầu tiên đổi chỗ với pet đang ở ô trái', () => {
    expect(sendFirst(slots, NAM)).toEqual([NAM, BO, null]);
  });
  it('pet chưa ra sân vào ô trái thay pet cũ (pet cũ ra khỏi đội)', () => {
    expect(sendFirst([BO, null, null], 'x')).toEqual(['x', null, null]);
  });
  it('đặt vào ô trống chuyển pet khỏi ô cũ; đặt vào ô đang đứng không đổi', () => {
    expect(placeInSlot(slots, NAM, 2)).toEqual([BO, null, NAM]);
    expect(placeInSlot(slots, NAM, 1)).toEqual(slots);
  });
  it('gỡ khỏi ô; không mutate đầu vào', () => {
    const frozen = Object.freeze([...slots]) as unknown as typeof slots;
    expect(removeFromSlots(frozen, BO)).toEqual([null, NAM, null]);
    expect(frozen).toEqual([BO, NAM, null]);
  });
  it('validateSlots: cần ít nhất một pet còn HP', () => {
    const s = tamed();
    expect(validateSlots(s, [null, null, null])).toMatch(/ít nhất một pet/);
    expect(validateSlots(s, [BO, null, null])).toBeNull();
  });
  it('kết quả khớp lệnh SetParty thật', () => {
    const s = tamed();
    const next = sendFirst(s.persistent.party, NAM);
    expect(ok(s, { kind: 'SetParty', slots: next }).state.persistent.party).toEqual(next);
  });
});

describe('feedView', () => {
  it('thiếu Khẩu phần: tắt, nêu lý do và chi phí', () => {
    const v = feedView(tamed(), NAM)!;
    expect(v.can).toBe(false);
    expect(v.reason).toMatch(/Thiếu Khẩu phần/);
    expect(v.cost).toEqual({ itemName: 'Khẩu phần', amount: 1, have: 0 });
  });
  it('đủ Khẩu phần: cho ăn được; đã no: tắt; pet mượn: tắt', () => {
    const s = tamed();
    const fed = { ...s, persistent: { ...s.persistent, inventory: { ...s.persistent.inventory, 'khau-phan': 1 } } };
    expect(feedView(fed, NAM)!.can).toBe(true);
    const full = ok(fed, { kind: 'FeedPet', uid: NAM }).state;
    expect(feedView(full, NAM)!.reason).toMatch(/no/);
    expect(feedView(fed, BO)!.can).toBe(false);
    expect(feedView(fed, 'khong-co')).toBeNull();
  });
});

describe('upgradeView', () => {
  it('chưa cho ăn: tắt, hiện so sánh HP và kỹ năng 50% → 75%', () => {
    const v = upgradeView(tamed(), NAM)!;
    expect(v.can).toBe(false);
    expect(v.reason).toMatch(/Thân thiết 1/);
    expect(v.hpText).toBe('HP 30 → 36 (tối đa 30 → 36)');
    expect(v.skillText).toBe('Tán Che: Giảm sát thương 50% → 75%');
    expect(v.costText).toBe('Chi phí 2 Hạt Mưa (có 2)');
  });
  it('đã cho ăn và đủ Hạt Mưa: nâng được; thiếu Hạt Mưa: nêu số thiếu', () => {
    const s = tamed();
    const fed = { ...s, persistent: { ...s.persistent, inventory: { ...s.persistent.inventory, 'khau-phan': 1 } } };
    const ready = ok(fed, { kind: 'FeedPet', uid: NAM }).state;
    expect(upgradeView(ready, NAM)!.can).toBe(true);
    const poor = { ...ready, persistent: { ...ready.persistent, inventory: { ...ready.persistent.inventory, 'hat-mua': 1 } } };
    expect(upgradeView(poor, NAM)!.reason).toMatch(/1 Hạt Mưa/);
  });
  it('HP hiện tại thấp: HP sau = HP hiện tại + phần tối đa tăng; pet mượn và Lv. tối đa bị tắt', () => {
    const s = stateWith([{ uid: NAM, speciesId: 'nam-o', level: 1, hp: 10, bond: 1, isLoan: false }, loan()]);
    expect(upgradeView(s, NAM)!.hpText).toBe('HP 10 → 16 (tối đa 30 → 36)');
    expect(upgradeView(s, 'loan:bo-den-1')!.can).toBe(false);
    const max = stateWith([{ uid: NAM, speciesId: 'nam-o', level: 2, hp: 36, bond: 1, isLoan: false }]);
    expect(upgradeView(max, NAM)).toMatchObject({ can: false, hpText: 'HP 36 / 36' });
  });
});
