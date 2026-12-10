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
}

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
};

/** Cờ cổng Lối Rễ đòi (cũng là cờ của lần giao Bọ Đèn). */
export const FLAG_NHAN_BO_DEN = 'nhan-bo-den';
