# T-157 · Trận 1v1, camera sau lưng pet, nét mịn

Lời người dùng (chat dự án, 2026-12-23):
- "Tôi muốn đổi lại gameplay. góc nhìn và hiển thị như này. Hãy thiết kế và vẽ lại. Ngoài ra đấu được chọn 3 pet để đánh, môi lượt thì chỉ 1v1 và có thể đổi lượt giữa các pet nếu muốn."
- "Nét vẽ đổi sang nét mịn hơn. Có mất lượt nên phải tính toán"

Thay cho T-156 (góc nghiêng A/B/C), đã bỏ.

## Đã chọn
- 2026-12-23, thẻ chọn trong chat dự án: **Đổi cả game sang nét mịn, làm trận trước** (bản đồ, nhân vật, hang đổi sau). Thay quyết định pixel T-091.
- Kiểu nét vòng 1 (A hay B): **Vẽ lại**. Điểm chưa ưng: **Cả ba** (pet trông như đồ chơi, bối cảnh còn đơn giản, bảng máu và nút bấm). Đang vẽ vòng 2.

## Hình vòng 1 (không chọn)
- **A · Viền mực**: bóng hai mảng, viền tối quanh pet, pet tách rõ khỏi nền.
- **B · Tô mềm**: không viền, bóng chuyển mềm, sáng hơn.

GIF 11 giây ở thư mục dự án `T-157-tran-1v1/`. Đây là bản dựng riêng bằng Three.js (`nguon/`), chưa nối vào game. Dựng lại: `npm i three@0.187 esbuild @fontsource/baloo-2`, `npx esbuild main.ts --bundle --outfile=out.js`, mở `index.html?s=A` qua máy chủ tĩnh, gọi `seek(giây)`.

## Luật
Người dùng đã chốt: mang 3 pet, mỗi lúc 1 pet đấu 1 địch, đổi pet mất lượt.

Đề xuất, chờ người dùng xem:
1. Mỗi lượt một lệnh: Ra chiêu (Đánh thường, Kỹ năng, Phòng thủ), Đổi pet hoặc Túi.
2. Địch báo trước đòn. Pet vừa vào sân nhận đòn đó thay pet cũ.
3. Pet gục thì chọn pet khác vào mà không mất lượt. Cả ba gục là thua.
4. HP và Tập trung giữ nguyên khi pet về ghế.
5. Trận nhiều địch: từng con ra lần lượt.
6. Ô Gai thành gai bám sân, đâm pet vừa vào. Đòn diện rộng chạm nhẹ cả pet trên ghế.

Luật đã viết thành code độc lập ở `src/core/duel/` (T-158), chưa nối vào game. Mọi con số và công tắc của phần đề xuất nằm ở `rules.ts`.

## Ảnh hưởng nếu làm thật
Bộ giải quyết vòng, ý định theo ô, bản lưu giữa trận (nếu có), Hang Rễ Gai (trận ba địch, boss, cân bằng), HUD trận, hướng dẫn, test combat và e2e; vẽ lại 4 pet, địch hang, boss, chiêu và bối cảnh từng vùng; đo hiệu năng. Túi đồ trong trận là phần mới, chưa có luật.
