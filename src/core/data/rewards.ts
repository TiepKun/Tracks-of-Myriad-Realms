import type { ItemId, KnownItemId, RewardId } from '../ids';

export interface RewardDef {
  itemId: KnownItemId;
  amount: number;
}

// Phần thưởng một lần theo RewardId. Chống trùng bằng claimedRewardIds (luật, không phải UI).
export const REWARDS: Record<RewardId, RewardDef> = {
  'rain-trail-01': { itemId: 'hat-mua', amount: 1 },
  'rain-trail-02': { itemId: 'hat-mua', amount: 1 },
  // T-128: Hạt Mưa trên Gờ Đá của Bãi Đá Chỉ Phương, chỉ lên được sau khi Ốc dựng bậc.
  'go-da-hat-mua': { itemId: 'hat-mua', amount: 1 },
  // T-137: Hạt Mưa trên Gờ Đá phụ ở Thềm Rễ (Hang Rễ Gai), cần Ốc dựng bậc. Không chặn đường chính.
  'them-re-hat-mua': { itemId: 'hat-mua', amount: 1 },
  // D03: Diệp cấp Khẩu phần đầu tiên khi về trạm (T-057).
  'd03-khau-phan': { itemId: 'khau-phan', amount: 1 },
  // Diệp để một Vé Dò Vết trên Đài khi Nấm Ô được nâng cấp lần đầu (T-078).
  'nang-cap-dau-ve-do-vet': { itemId: 've-do-vet', amount: 1 },
};

// clueId -> rewardId. Hiện trùng tên; tách bảng để sau này một dấu có thể trỏ phần thưởng khác.
export const CLUE_REWARDS: Record<string, RewardId> = {
  'rain-trail-01': 'rain-trail-01',
  'rain-trail-02': 'rain-trail-02',
  'hat-tren-go': 'go-da-hat-mua',
  'hat-them-re': 'them-re-hat-mua',
};

export type { ItemId };
