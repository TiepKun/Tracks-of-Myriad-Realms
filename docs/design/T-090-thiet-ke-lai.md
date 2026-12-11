# T-090 · Thiết kế lại: Vạn Giới và Hang Gai

Trạng thái: **đã duyệt hướng** (người dùng trả lời trên dashboard 2026-12-11/12; T-091 v2 chọn A · 3D lọc pixel). Bản đầy đủ có hình và bảng: https://claude.ai/artifact/X69wgSpGaZzm9Dn9jV8jNY. Đề bài gốc: [docs/team/inbox/T-090-thiet-ke-lai-van-gioi.md](../team/inbox/T-090-thiet-ke-lai-van-gioi.md).

PM đã đọc bản nháp và dùng nó làm nền. File này ghi phần PM chốt, các điểm còn chờ người dùng chọn và ảnh hưởng tới code. Khi người dùng chọn xong, PM chuyển nội dung vào GAME-BRIEF, GDD-NARRATIVE và CLAUDE.md.

## 1. Hai nửa của game

- **Giới sáng (thế giới mở):** pet hoang đi lại ngoài trời theo tập tính. Người chơi bám dấu, chọn cách vào trận (lén từ sau được đánh trước, bị phát hiện thì địch đánh trước, hoặc dùng mồi), đánh thắng rồi thuần hóa theo hành vi như hiện nay. Không có vật phẩm ném để bắt.
- **Hang Gai (dungeon):** tím than, đen, magenta độc, gai tinh thể. Đội ba pet đi qua chuỗi 4–7 phòng (quái, bẫy, Đài Lửa Tinh, Lõi Gai, Chúa Gai). HP không tự hồi giữa các phòng. Thua thì về Đài Lửa Tinh gần nhất, không mất pet.
- **Cốt truyện nối hai nửa:** Neo Đồng giữ cổng mở quanh năm làm khe giữa các giới rách, mọc Gai Hư. Pet lạc vào khe hóa quái. Hạ Chúa Gai thì giới đó "nở": mở vùng, loài mới, cắm Cờ Dấu Chân. Nhạn mất tích trong Hang Rễ Gai dưới Rừng Mưa Ngược.

## 2. Bản đồ

- Giữ `World → Continent → Region` trong code. Tên hiển thị đổi thành **Vạn Giới → Giới → Vùng**.
- Mỗi giới là một cụm đảo nổi. Đảo lớn là vùng chính. Đảo nhỏ là bãi săn, tổ pet hiếm hoặc lối tắt cần kỹ năng pet. Khe Gai phát ánh tím, thấy được từ xa.
- Năm giới chính: Bản Giới (hub, Trạm Giao Giới), Tiên Giới, Linh Giới, Dị Giới, Địa Giới. Mỗi giới có một bảng màu sáng riêng, không lấy xanh dương làm chủ đạo. Hai giới thêm cho hậu truyện là câu hỏi T-090-gioi-them.

## 3. Luật giữ nguyên

Một pet đi theo, trận ba ô, đổi chỗ xử lý trước, ý định khóa vào ô, thắng mới thuần hóa, vé gacha chỉ sinh dấu vết, luật độc lập engine, toàn bộ M0–M4.

## 4. Luật mở rộng (chạm bộ giải quyết vòng, cần dev-high + reviewer)

- Bên địch có ba ô. Địch còn HP hành động theo thứ tự trái → phải sau lệnh của pet ta. Đánh và Kỹ năng chọn ô địch.
- Ý định diện rộng (2 hoặc 3 ô, sát thương chia nhỏ).
- Ô Gai: gai trên một ô ta trong 2 vòng, pet đứng đó mất HP đầu vòng.
- Giáp Gai của boss: đánh đúng hệ khắc làm vỡ, boss bỏ ý định kế tiếp. Boss nhiều giai đoạn.
- Hệ: Mầm › Đá › Hồn › Dị Tinh › Gió › Mầm. Gai chỉ có ở địch.
- Mỗi loài có dạng Non và Trưởng. Quái trong hang là **dạng Nhiễm Gai** của loài giới sáng (cùng mô hình, đổi bảng màu, gắn gai), nên một mô hình cho ra hai kẻ địch. Chỉ Chúa Gai có hình riêng.
- Bản lưu thêm tiến trình hang. Cần di trú phiên bản (SaveV1 → V2).

## 5. Tham khảo và giấy phép

Các link người dùng gửi chỉ dùng làm tham khảo phong cách. Repo public. Pack pixelart-leaf cấm phân phối lại. The Border World chưa rõ điều khoản. Vì vậy **không nhập file nào từ các pack đó**. Mọi hình đều tự vẽ (Codex qua artist) hoặc lấy từ nguồn có giấy phép rõ, ghi vào ASSET-SOURCES.

## 6. Quyết định của người dùng (dashboard)

| Khóa | Trả lời |
|---|---|
| T-091-huong-render | **Pixel 2.5D**, camera 3/4 (isometric) cố định, cảnh đảo nhiều tầng khớp bản đồ T-092 C. Vòng 2 so ba cách dựng pixel 2.5D (3D lọc pixel / lai sprite / pixel 2D thuần) → T-091 v2 |
| T-091-huong-render-v2 | **A · 3D lọc pixel**: dựng 3D trong Three.js, camera trực giao 3/4 cố định, hậu kỳ pixel lưới 4 px. Giữ luật, save, va chạm. Cần khóa pixel theo camera để không rung |
| T-092-ban-do-van-gioi | C · Các tầng chồng theo độ cao |
| T-090-lo-trinh | A · Hoàn thiện demo (M5) rồi mới làm Hang Gai |
| T-090-thu-phuc | A · Bám dấu, lén / bị phát hiện / mồi, thắng rồi thuần hóa; pet làm việc ở trạm nhỏ, sau demo |
| T-090-gioi-them | Khác: lấy cả Hoa, Thú, Hỏa, Mộng Giới nhưng **chưa thêm**, chỉ là ý hậu truyện. Ưu tiên trước: code hiện tại, cốt truyện chính, thiết kế pet, quái, nhân vật, map chính, khung hình, khung chiêu và chuyển động |
| T-090-hang-gai | C · Lần đầu dựng tay, vào lại thì xếp ngẫu nhiên từ bộ phòng |

## 7. Lộ trình (theo T-090-lo-trinh A)

1. **M5 · Hoàn thiện demo theo pixel 2.5D.** Chốt cách dựng (T-091 v2). Chuyển camera sang trực giao 3/4 cố định. Thay hình tạm của nhân vật, pet, quái, Trạm và Rừng Mưa Ngược theo hướng mới. Thêm khung hình chiêu và chuyển động. Thêm Ốc và lối tắt. Đo hiệu năng và chơi từ đầu tới cuối.
2. **M6 · Hang Rễ Gai.** Luật nhiều địch, Ô Gai, 5 phòng dựng tay, boss Mẹ Rễ Ngược, cứu Nhạn, bản lưu V2.
3. **M7 · Tiên Giới.** Giới thứ hai, chỉ dựng sau khi demo xong.
4. Hậu truyện (chưa lên lịch): Hoa, Thú, Hỏa, Mộng Giới. Pet làm việc ở trạm. Hang vào lại xếp ngẫu nhiên.
