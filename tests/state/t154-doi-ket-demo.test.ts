import { describe, expect, it } from 'vitest';
import { FLAG_CHI_CONG_XONG } from '../../src/core/data/flags';
import type { GameState, PetInstance } from '../../src/core/state/types';
import { loan, ok, playOut, start, stateWith } from '../helpers/t039';

// T-154 (duyệt vòng 1): đường chơi mặc định. Diệp cho mượn hai Bọ Đèn vào ô 1 và 2 nên đội đầy; Cú (Bãi Đá) và Ốc
// (hốc rễ Lối Rễ) thuần hóa lúc đội đầy chỉ vào sổ pet. Chỉ Cổng trả Bọ Đèn: ô vừa trống phải được điền bằng pet sở hữu
// chưa ra sân (pet đi theo trước, rồi theo thứ tự sổ), để người chơi tới Khe Gai với đủ ba pet Nấm Ô + Cú + Ốc
// (GAME-BRIEF M6, tests/combat/t137-balance.test.ts), không cần tự mở Xếp đội.

const NAM: PetInstance = { uid: 'pet:gap-nam-o', speciesId: 'nam-o', level: 2, hp: 36, bond: 1, isLoan: false };
const CU = 'pet:gap-cu-la-ban';
const OC = 'pet:gap-oc';
/** Sau D03 và đợt mượn đội săn, đã qua luồng mưa, chưa có Cú/Ốc, chưa Chỉ Cổng. */
const PRE_DEMO = ['nhan-bo-den', 'tamed:gap-nam-o', 'd03-ve-tram', 'mo-luong-mua', 'muon-doi-san'];

/** Đội mặc định trước kết demo: Nấm Ô ô trái, hai Bọ Đèn mượn ô giữa và ô phải. */
const preDemo = (): GameState =>
  stateWith([NAM, loan(1), loan(2)], { flags: PRE_DEMO, followerUid: NAM.uid, followerVisible: true });

/** Thắng trận Ốc ở hốc rễ Lối Rễ rồi thuần hóa đúng. */
function tameOc(s: GameState): GameState {
  const won = playOut(start({ ...s, persistent: { ...s.persistent, regionId: 'loi-re' } }, 'gap-oc')).state;
  expect(won.persistent.pendingTaming).toMatchObject({ encounterId: 'gap-oc' });
  return ok(won, { kind: 'ChooseTamingAction', actionId: 'ke-thanh-go' }).state;
}

/** Thuần hóa Cú ở Bãi Đá (trận Cú cần dấu vết; ở đây bắt đầu từ chỗ đã thắng, pendingTaming như sau trận). */
function tameCu(s: GameState): GameState {
  const won: GameState = {
    ...s,
    persistent: { ...s.persistent, regionId: 'bai-da-chi-phuong', pendingTaming: { encounterId: 'gap-cu-la-ban', speciesId: 'cu-la-ban', wrongTries: 0 } },
  };
  return ok(won, { kind: 'ChooseTamingAction', actionId: 'doi-manh-quang' }).state;
}

/** Gọi Cú đi theo rồi Chỉ Cổng ở Đài Quan Sát (kết demo). */
function chiCong(s: GameState) {
  const at: GameState = { ...s, persistent: { ...s.persistent, regionId: 'bai-da-chi-phuong' } };
  const follow = ok(at, { kind: 'SetFollower', uid: CU }).state;
  return ok(follow, { kind: 'UseFieldAbility', obstacleId: 'dai-quan-sat' });
}

/** Từ Lối Rễ qua Khe Gai vào Cửa Rễ, mở trận phòng 1; trả các ô ra sân của trận. */
function cuaReSlots(s: GameState): Array<string | null> {
  const entered = ok({ ...s, persistent: { ...s.persistent, regionId: 'loi-re' } }, { kind: 'UseGate', gateId: 'khe-gai' }).state;
  expect(entered.persistent.regionId).toBe('hrg-1-cua-re');
  return [...start(entered, 'hang-cua-re').session.battle!.slots];
}

describe('T-154 đường chơi mặc định: Cú và Ốc vào sổ khi đội đầy Bọ Đèn, Chỉ Cổng điền ô trống', () => {
  it('Ốc rồi Cú thuần hóa khi đội đầy: chỉ vào sổ; Chỉ Cổng trả Bọ Đèn, đội = Nấm Ô · Cú · Ốc; vào hang đủ ba pet', () => {
    let s = tameOc(preDemo());
    expect(s.persistent.party).toEqual([NAM.uid, 'loan:bo-den-1', 'loan:bo-den-2']);
    s = tameCu(s);
    expect(s.persistent.party).toEqual([NAM.uid, 'loan:bo-den-1', 'loan:bo-den-2']);
    expect(s.persistent.pets.map((p) => p.uid)).toEqual([NAM.uid, 'loan:bo-den-1', 'loan:bo-den-2', OC, CU]);

    const r = chiCong(s);
    const p = r.state.persistent;
    expect(p.flags).toContain(FLAG_CHI_CONG_XONG);
    expect(p.pets.some((x) => x.isLoan)).toBe(false);
    // Ô vừa trống: pet đi theo (Cú) trước, rồi pet sở hữu tiếp theo trong sổ (Ốc).
    expect(p.party).toEqual([NAM.uid, CU, OC]);
    expect(p.followerUid).toBe(CU);
    expect(r.events).toContainEqual({
      kind: 'loans-returned', uids: ['loan:bo-den-1', 'loan:bo-den-2'], speciesIds: ['bo-den', 'bo-den'], joinedUids: [CU, OC],
    });
    expect(cuaReSlots(r.state)).toEqual([NAM.uid, CU, OC]);
  });

  it('Cú thuần hóa trước Chỉ Cổng, Ốc sau: đội sau kết demo Nấm Ô · Cú · trống, Ốc vào ô trống; vào hang đủ ba pet', () => {
    const r = chiCong(tameCu(preDemo()));
    expect(r.state.persistent.party).toEqual([NAM.uid, CU, null]);
    const s = tameOc(r.state);
    expect(s.persistent.party).toEqual([NAM.uid, CU, OC]);
    expect(cuaReSlots(s)).toEqual([NAM.uid, CU, OC]);
  });
});
