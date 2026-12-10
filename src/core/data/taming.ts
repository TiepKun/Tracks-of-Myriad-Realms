import type { TamingDef } from './types';

// Nguồn: docs/GDD-NARRATIVE.md mục 06 "Thuần hóa như một cảnh tương tác". Phản hồi tối đa 90 ký tự.
export const TAMINGS: Record<string, TamingDef> = {
  'thuan-nam-o': {
    id: 'thuan-nam-o',
    speciesId: 'nam-o',
    signal: 'Tán rũ xuống khi mưa cuốn ngược.',
    actions: [
      { id: 'che-bang-la', label: 'Che bằng lá', correct: true,
        feedback: 'Tán Nấm Ô khẽ nâng lên dưới tàn lá. Nó tin bạn.' },
      { id: 'dua-qua-ngot', label: 'Đưa quả ngọt', correct: false,
        feedback: 'Nấm Ô lùi vào vùng khô. Nó đang tìm chỗ trú, không tìm đồ ăn.' },
      { id: 'vo-tay-goi', label: 'Vỗ tay gọi', correct: false,
        feedback: 'Nấm Ô lùi vào vùng khô, tán vẫn rũ. Nó cần chỗ trú.' },
    ],
    callingHint: 'Nhà Chăm thú nhận ra: mưa ngược làm tán nó nặng, nó cần được che.',
    successText: 'Nấm Ô ngẩng tán dưới lá che và bước đến bên bạn.',
  },
  'thuan-oc-bac-thang': {
    id: 'thuan-oc-bac-thang',
    speciesId: 'oc-bac-thang',
    signal: 'Vỏ mắc giữa rễ, cuống mắt cụp khi có tiếng mạnh.',
    actions: [
      { id: 'ke-thanh-go', label: 'Kê thanh gỗ dưới rễ', correct: true,
        feedback: 'Thanh gỗ nâng vỏ lên khỏi rễ. Ốc Bậc Thang thở ra nhẹ nhõm.' },
      { id: 'goi-to-tieng', label: 'Gọi to', correct: false,
        feedback: 'Ốc Bậc Thang rụt sâu hơn. Chỗ vỏ bị mắc sáng lên trong rễ.' },
      { id: 'keo-vo-ra', label: 'Kéo vỏ ra', correct: false,
        feedback: 'Ốc Bậc Thang rụt sâu hơn vì bị động. Chỗ mắc vẫn nổi rõ.' },
    ],
    callingHint: 'Nhà Chăm thú nhận ra: nó sợ tiếng động, đừng làm ồn hay kéo mạnh.',
    successText: 'Ốc Bậc Thang trượt khỏi kẽ rễ và bò theo bước chân bạn.',
  },
  'thuan-cu-la-ban': {
    id: 'thuan-cu-la-ban',
    speciesId: 'cu-la-ban',
    signal: 'Kim ở ngực quay mạnh cạnh mảnh quặng.',
    actions: [
      { id: 'doi-manh-quang', label: 'Dời mảnh quặng', correct: true,
        feedback: 'Kim ở ngực Cú La Bàn lặng đi và chỉ về phía bạn.' },
      { id: 'phu-vai-len-nguc', label: 'Phủ vải lên ngực nó', correct: false,
        feedback: 'Cú quay đầu về phía quặng. Mảnh quặng sáng lên như muốn nói gì đó.' },
      { id: 'thoi-nhe-long', label: 'Thổi nhẹ vào lông', correct: false,
        feedback: 'Cú quay đầu về phía quặng, kim vẫn xoay. Hãy nhìn quanh nó.' },
    ],
    callingHint: 'Nhà Chăm thú nhận ra: kim chỉ xoay quanh một vật gần đó, không phải do nó.',
    successText: 'Cú La Bàn nghiêng đầu, kim chỉ yên, rồi đậu lên vai bạn.',
  },
};
