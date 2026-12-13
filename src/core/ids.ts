// Kiểu ID ổn định (chuỗi kebab-case). Đổi tên hiển thị không đổi ID.
export type SpeciesId = string;
export type PetUid = string;
export type RegionId = string;
export type RewardId = string;
export type ItemId = string;
export type EncounterId = string;
/** Hang (dungeon), ví dụ `hang-re-gai`. */
export type DungeonId = string;
/** Phòng trong một hang, ví dụ `hrg-1-cua-re`. Mỗi phòng cũng là một vùng (M6 §2). */
export type RoomId = string;
// Vật phẩm đã biết (ARCHITECTURE mục 4). ItemId giữ là string để dữ liệu mở rộng được.
export type KnownItemId = 'hat-mua' | 'khau-phan' | 've-do-vet';
