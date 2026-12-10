# Kiến trúc · Dấu Chân Vạn Giới

> PM (Opus) viết tài liệu này ở việc T-002, sau khi người dùng chốt engine và camera (T-001).

## Nguyên tắc đã chốt

- Luật combat, dữ liệu pet, gacha/dấu vết và bản lưu là TypeScript thuần, không import engine. Test chạy không cần trình duyệt.
- Lớp hiển thị (renderer, HUD, hoạt ảnh) chỉ đọc trạng thái và gửi lệnh vào bộ giải quyết vòng.
- Một renderer, nạp asset theo vùng.

## Cần PM điền

- Sơ đồ module và hướng phụ thuộc
- Hợp đồng dữ liệu: Pet, Encounter, Trace, SaveData (kèm version)
- Vòng đời một vòng combat
- Cấu trúc thư mục và lệnh typecheck/test/build
