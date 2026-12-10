import type { GameState } from '../../src/core/state/types';
import { loan, ok, playOut, start, stateWith } from './t039';

/** Sau thuần hóa Nấm Ô bằng lệnh thật, đã đứng ở Trạm. */
export function afterTaming(): GameState {
  const s0 = stateWith([loan()], { flags: ['nhan-bo-den'], inventory: { 'hat-mua': 2, 'khau-phan': 0, 've-do-vet': 0 } });
  let s = playOut(start(s0, 'gap-nam-o')).state;
  s = ok(s, { kind: 'ChooseTamingAction', actionId: 'che-bang-la' }).state;
  return { ...s, persistent: { ...s.persistent, regionId: 'tram-giao-gioi', checkpointId: 'tram-giao-gioi' } };
}
