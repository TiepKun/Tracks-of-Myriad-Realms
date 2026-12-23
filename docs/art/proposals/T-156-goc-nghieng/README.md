# T-156 · Góc nhìn nghiêng cho trận đấu (bản thử)

Người dùng (chat dự án, 2026-12-23): "tôi muốn nhìn nghiêng để thấy rõ chiêu và pet hơn".

Ba góc quay từ game thật, cùng một vòng đánh ở Hành Lang Gai. Bật bằng `?e2e=1&goc=A|B|C`; không có tham số thì trận giữ góc cũ.

| | Góc | Pet to hơn hiện tại | Nhịp mỗi đòn |
|---|---|---|---|
| A | Chéo, camera hạ 30° như cũ | 1,2 lần | 0,6 s |
| B | Ngang, camera hạ 20° | khoảng 1,5 lần | 0,6 s |
| C (khuyên) | Như B, phóng gần và lia theo đòn khi diễn | khoảng 1,8 lần lúc diễn đòn | 0,9 s |

- Cả ba dùng HUD gọn (`src/ui/battle-side.css`): nhật ký thu lại, thanh lệnh ẩn khi diễn đòn.
- Pet và địch là mô hình 3D nên không cần vẽ thêm hướng nhìn. Dải VFX phóng 2 lần (Ô Gai giữ 1 lần để không che pet).
- Ô Trái ở xa, ô Phải ở gần camera; tên ô và luật không đổi. Số liệu từng góc: `STAGE_SHOTS` trong `src/render/stage-layout.ts`.

Còn lại sau khi chọn: thẻ boss che đầu Mẹ Rễ Ngược; gộp với T-155 (HP/nhật ký theo nhịp sân); T-153 dựng phòng theo góc này; VFX đòn địch chưa lật theo hướng; bản 2x có thể cần Codex vẽ nét hơn; test cho `sideStageLayout`; chạy e2e đầy đủ và đo hiệu năng.

Quay lại: `DCVG_CAPTURE_DIR=<thư mục> GOC=A,B,C npx playwright test tests/e2e/t156-goc.e2e.ts`
