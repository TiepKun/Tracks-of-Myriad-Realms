import type { GameState } from './types';

export const START_REGION_ID = 'tram-giao-gioi';
/** Điểm xuất hiện khi mới chọn Nhà Chinh Phục (spawn có thật trong `START_REGION_ID`). */
export const START_SPAWN_ID = 'bat-dau';

export function createInitialState(): GameState {
  return {
    persistent: {
      hero: null,
      regionId: START_REGION_ID,
      checkpointId: START_REGION_ID,
      inventory: { 'hat-mua': 0, 'khau-phan': 0, 've-do-vet': 0 },
      pets: [],
      party: [null, null, null],
      followerUid: null,
      followerVisible: false,
      quest: { completedSteps: [], openedRoutes: [] },
      claimedRewardIds: [],
      traces: [],
      pendingTaming: null,
      flags: [],
      dungeons: {},
    },
    session: { hero: null, battle: null },
  };
}
