import type { SpeciesId } from '../ids';

/** Pet mượn NPC giao lần đầu. `uid` cố định để lệnh và bản lưu nhận ra pet này. */
export interface NpcLoanDef {
  uid: string;
  speciesId: SpeciesId;
  /** Cờ đặt khi đã nhận; có cờ thì NPC không giao lại. */
  flag: string;
}

export interface NpcDef {
  id: string;
  name: string;
  regionId: string;
  /** Lời thoại lần gặp đầu (kèm giao pet mượn nếu có `loan`). */
  firstLines: string[];
  /** Lời thoại khi gặp lại, ngắn. */
  repeatLines: string[];
  loan?: NpcLoanDef;
  /**
   * NPC không giao pet (T-140): cờ đặt ở lần nói chuyện đầu (`firstLines`, lưu); có cờ thì dùng `repeatLines`.
   * Bỏ trống = luôn nói `repeatLines`.
   */
  metFlag?: string;
}

/** Cờ đã nói chuyện với Nhạn ở Trạm lần đầu (T-140). `flags.ts` xuất lại và đưa vào KNOWN_FLAGS. */
export const FLAG_GAP_NHAN_O_TRAM = 'gap-nhan-o-tram';

export const NPCS: Record<string, NpcDef> = {
  diep: {
    id: 'diep',
    name: 'Diệp',
    regionId: 'tram-giao-gioi',
    firstLines: [
      'Mưa bên kia đang chảy qua cổng này. Tấm túi mắc trên thành cổng là của Nhạn, cháu thấy chưa?',
      'Ta cho cháu mượn Bọ Đèn, nó biết soi lối trong rừng mưa. Cầm nó theo và xem dấu chân dẫn tới đâu.',
      'Nhớ chăm nó cho tử tế nhé. Cổng Rừng Mưa Ngược mở rồi đấy.',
    ],
    repeatLines: ['Bọ Đèn vẫn đang theo cháu đấy. Chăm nó cho tử tế rồi hãy vào rừng.'],
    loan: { uid: 'loan:bo-den-1', speciesId: 'bo-den', flag: 'nhan-bo-den' },
  },
  // T-140 (M6 §5): Nhạn về Trạm sau khi được cứu ở Lòng Rễ. Vật `nhan` ở Trạm chỉ hiện khi có cờ `nhan-duoc-cuu`.
  // Nhạn xưng "chị", gọi Nhà Chinh Phục là "em".
  nhan: {
    id: 'nhan',
    name: 'Nhạn',
    regionId: 'tram-giao-gioi',
    firstLines: [
      'Diệp mắng chị một trận vì đi một mình, mà mắng cũng phải.',
      'Gai tím trong hang mọc ra từ khe nứt giữa các giới. Neo Đồng còn kéo cổng mở thì gai còn mọc.',
      'Đoàn sơ tán vẫn chờ ở Biển Treo. Cổng bên đó mở lại là chị dẫn em sang gặp họ.',
    ],
    repeatLines: ['Chị đang chép đường qua Biển Treo vào sổ. Cổng mở là mình đi.'],
    metFlag: FLAG_GAP_NHAN_O_TRAM,
  },
};

// --- Cứu Nhạn (T-140, M6 §5): thắng Mẹ Rễ Ngược ở Lòng Rễ. `dungeons.ts` (`DungeonDef.rescue`) trỏ tới các lời này. ---
/** Lời dẫn khi rễ rút (không phải lời ai nói). */
export const NHAN_RESCUE_NARRATION = 'Mẹ Rễ Ngược gục xuống. Rễ trói rút dần vào vách, Nhạn được thả ra.';
/** Nhạn nói 3–4 câu: nhờ báo Diệp, chỉ hướng Biển Treo nơi đoàn sơ tán còn kẹt. */
export const NHAN_RESCUE_LINES: readonly string[] = [
  'Em lần theo dấu khắc của chị tới tận đây sao? Cảm ơn em.',
  'Chị xuống xem gai tím mọc từ đâu thì bị rễ giữ lại.',
  'Đoàn sơ tán vẫn kẹt ở Biển Treo, trên phần bờ còn vững. Họ không chờ được lâu nữa.',
  'Em về trạm báo Diệp là chị còn sống nhé. Chị gom đồ rồi theo ra ngay.',
];
/** Diệp sau khi Nhạn được cứu (lời lặp, thay `REPEAT_D03_LINES` sau kết demo). */
export const DIEP_AFTER_RESCUE_LINES: string[] = [
  'Nhạn về rồi, cháu thấy chưa? Ta cứ ngỡ mất nó dưới đám rễ ấy.',
  'Cảm ơn cháu. Nghỉ ngơi đi, rồi nghe Nhạn kể chuyện Biển Treo.',
];

/** Cờ cổng Lối Rễ đòi (cũng là cờ của lần giao Bọ Đèn). */
export const FLAG_NHAN_BO_DEN = 'nhan-bo-den';

// --- D03 (T-057): về trạm sau khi thuần hóa Nấm Ô, rồi mượn đội săn ---
/** Nấm Ô ở điểm gặp này thì Diệp mới đón về trạm. */
export const D03_ENCOUNTER_ID = 'gap-nam-o';
export const D03_PET_UID = `pet:${D03_ENCOUNTER_ID}`;
export const FLAG_D03 = 'd03-ve-tram';
export const FLAG_MUON_DOI = 'muon-doi-san';
/** Đặt khi nâng cấp pet thành công lần đầu (để phát lời thoại sau nâng cấp một lần). */
export const FLAG_NANG_CAP_DAU = 'da-nang-cap-dau';
export const D03_REWARD_ID = 'd03-khau-phan';
/** Vé Dò Vết trao cùng kết quả với lần nâng cấp đầu (lời Diệp: "Ta để một vé trên Đài Dò Vết"). */
export const TICKET_REWARD_ID = 'nang-cap-dau-ve-do-vet';
/** Tối đa hai Bọ Đèn mượn thêm trước khi vào rừng xa. */
export const EXTRA_LOANS: readonly NpcLoanDef[] = [
  { uid: 'loan:bo-den-1', speciesId: 'bo-den', flag: FLAG_MUON_DOI },
  { uid: 'loan:bo-den-2', speciesId: 'bo-den', flag: FLAG_MUON_DOI },
];

export const D03_LINES: string[] = [
  'Cháu về rồi. Nấm Ô theo cháu ra khỏi rừng mưa mà vẫn lành lặn, tốt lắm.',
  'Trả Bọ Đèn cho ta nhé. Ta hồi sức cho cả đội, và đây là khẩu phần đầu tiên của cháu.',
  'Cho Nấm Ô ăn trước, rồi dùng Hạt Mưa nâng nó lên. Xong thì quay lại gặp ta.',
];
export const AFTER_UPGRADE_LINES: string[] = [
  'Giờ nó giữ tán vững hơn rồi. Thử cho nó đi cạnh cháu tới luồng mưa. Ta để một vé trên Đài Dò Vết.',
];
export const LEND_LINES: string[] = [
  'Rừng xa không chỉ có mưa đâu. Ta cho cháu mượn thêm Bọ Đèn, cho đủ ba ô trong đội.',
  'Xếp đội cho khéo rồi hãy đi.',
];
export const LEND_FULL_LINES: string[] = ['Đội của cháu đã đầy. Để trống một ô rồi quay lại, ta sẽ cho mượn Bọ Đèn.'];
/** Sau D03, trước khi Nấm Ô lên Lv. 2: nhắc chăm và nâng cấp ở bàn chăm. */
export const WAIT_UPGRADE_LINES: string[] = [
  'Cho Nấm Ô ăn rồi nâng nó lên ở bàn chăm nhé. Xong xuôi thì quay lại, ta còn việc cho cháu.',
];
export const REPEAT_D03_LINES: string[] = ['Nấm Ô đang khỏe. Cháu cứ cho nó đi theo và lên đường.'];
