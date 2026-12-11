import { describe, expect, it } from 'vitest';
import { ok, stateWith } from '../helpers/t039';

describe('T-077 ToggleFollower giữ pet đi theo', () => {
  it('thu về rồi gọi ra vẫn là cùng pet', () => {
    const pet = { uid: 'pet:gap-nam-o', speciesId: 'nam-o', level: 1, hp: 20, bond: 0, isLoan: false };
    let s = stateWith([pet]);
    s = ok(s, { kind: 'SetFollower', uid: pet.uid }).state;
    s = ok(s, { kind: 'ToggleFollower' }).state;
    expect(s.persistent).toMatchObject({ followerUid: pet.uid, followerVisible: false });
    s = ok(s, { kind: 'ToggleFollower' }).state;
    expect(s.persistent).toMatchObject({ followerUid: pet.uid, followerVisible: true });
  });
});
