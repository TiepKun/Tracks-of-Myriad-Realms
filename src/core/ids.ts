// Kiểu ID ổn định (chuỗi kebab-case). Đổi tên hiển thị không đổi ID.
export type SpeciesId = string;
export type PetUid = string;
export type RegionId = string;
export type RewardId = string;
export type ItemId = string;
export type EncounterId = string;
// Vật phẩm đã biết (ARCHITECTURE mục 4). ItemId giữ là string để dữ liệu mở rộng được.
export type KnownItemId = 'hat-mua' | 'khau-phan' | 've-do-vet';
