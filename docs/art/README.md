# Hình ảnh

- `PET-GUIDE.md`: cách thiết kế pet và tiêu chí duyệt. Đọc trước mọi việc pet.
- `proposals/<ID>-<tên>/`: đề xuất của `@artist` (dựng bởi Codex). Mỗi thư mục có `README.md` (ưu nhược, chi phí, khuyến nghị), ảnh, và `proposal.json` cho dashboard.
- `CHOSEN.md`: phương án đã chọn, ngày chọn và lý do. Chỉ phương án ở đây mới được đưa vào game.

## `proposal.json`

Dashboard trong Claude app đọc file này để hiện ảnh và tạo thẻ duyệt. Đường dẫn ảnh tính từ thư mục đề xuất. Ảnh là SVG, PNG, JPG hoặc WebP, tối đa 1600 px cạnh dài, dưới 1,5 MB.

```json
{
  "id": "T-006",
  "title": "Concept Nấm Ô",
  "stage": "M0",
  "kind": "pet",
  "tier": "codex:sol61",
  "summary": "Hai phương án silhouette và bảng màu cho Nấm Ô.",
  "options": [
    { "key": "A", "name": "Tán tròn thấp", "images": ["a-silhouette.svg", "a-color.svg"], "pros": "Đọc rõ ở 48 px", "cons": "Giống nấm thường" },
    { "key": "B", "name": "Tán xòe ba tầng", "images": ["b-silhouette.svg", "b-color.svg"], "pros": "Giọt mưa nổi bật", "cons": "Nhiều tam giác hơn" }
  ],
  "recommended": "B",
  "round": 1
}
```

- `stage`: mốc M0–M5, để dashboard xếp ảnh theo giai đoạn.
- `kind`: `pet`, `nhan-vat`, `ban-do`, `hud`, `moi-truong` hoặc `khac`.
- `round`: vòng sửa. Vòng sửa mới tạo thư mục mới `<ID>-<tên>-v2` với `round: 2`.

## Duyệt

Người dùng duyệt trên dashboard của dự án trong Claude app. Lựa chọn được ghi về repo:

- Chọn: thêm một dòng vào `CHOSEN.md` (`| T-006 | B · Tán xòe ba tầng | 2026-12-11 | lý do |`) và đổi việc `@pm` "Chọn phương án T-006" trong `docs/TODO.md` sang `[x]`.
- Làm lại: thêm vào Hộp thư đến của `docs/TODO.md` một việc `@pm` "Làm lại T-006: <góp ý>".

PM ở máy kéo (`git pull`) đầu mỗi đợt để thấy các lựa chọn này.
