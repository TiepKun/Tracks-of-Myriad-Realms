# Hình trận 1v1 cần GPT (Codex) vẽ lại

Người dùng yêu cầu 2026-12-28: "https://github.com/0x0funky/agent-sprite-forge Tham khảo skill repo này và bảo gpt vẽ lại toàn bộ cho tôi".
Tài liệu này là hợp đồng giữa bên vẽ (Codex trên máy Mac) và bên gắn hình (nhánh `claude/project-thread-4tftww`). Vẽ đúng cỡ, điểm chân, thứ tự khung và tên tệp thì gắn được ngay.

## Khuôn chung

- Kiểu hình đã chọn: pixel 2.5D **C · Nét nhất**, `../vong-3/anh-C.png`. Nhìn từ thấp, sau lưng pet ta: pet ta to ở trái, địch nhỏ hơn ở phải và quay mặt về phía ta.
- Mọi số đo tính bằng **texel ở cỡ 1x**. Màn thiết kế 480×270; game tự phóng số nguyên lần. Ảnh giao phải đúng cỡ 1x, không giao ảnh đã phóng.
- PNG RGBA, nền trong suốt, alpha chỉ 0 hoặc 255. Không khử răng cưa, không mờ, không pixel lệch cỡ. Công cụ vẽ trên nền màu phím thì tách nền và viền màu phím trước khi giao.
- Mỗi con có viền mực `#291f3d` dày 1 đến 2 texel. **Không vẽ bóng đất, chữ, hiệu ứng chiêu vào tờ pet.** Game vẽ bóng.
- Bảng màu: 41 màu trong `src/render/duel/raster.ts` (`HEX`). Hang được thêm nhóm hồng tinh thể và tím sẫm của T-164. Thiếu màu thì ghi màu thêm vào README lúc giao; bên gắn sẽ mở rộng bảng. Hiện game đưa mọi màu lạ về màu gần nhất.
- Màu tươi, rực, không lấy xanh dương làm chủ đạo. Pet nguyên bản, không giống pet của game khác.
- Tờ khung: lưới đều, mỗi động tác một hàng, khung từ trái sang phải, không khe hở, ô thừa để trong suốt. **Điểm chân ở cùng một chỗ trong mọi khung**, cỡ con vật không đổi giữa các khung.

## 1. Pet ta, nhìn hoàn toàn từ sau lưng (4 tờ)

Khung **256×216**, điểm chân **(128, 200)**. Tờ 8 cột × 6 hàng = **2048×1296**. Không thấy mặt, mắt hay mỏ (người dùng đã từng trả lại bản Cú quay nghiêng).

| Hàng | Động tác | Khung | Ghi chú |
|---|---|---|---|
| 0 | `dung` | 6 | lặp, khoảng 150 ms một khung, khung cuối nối về khung đầu |
| 1 | `danh` | 6 | lao đánh thường về bên phải; khung 3 (đếm từ 0) là lúc chạm địch |
| 2 | `chieu` | 8 | khung 0 đến 4 tụ lực, khung 5 bung chiêu, 6 và 7 về tư thế đứng |
| 3 | `trung` | 3 | trúng đòn, ngả về trái |
| 4 | `thu` | 3 | co người phòng thủ, giữ khung cuối |
| 5 | `guc` | 6 | gục xuống tại chỗ, giữ khung cuối |

Game lo việc dời chỗ, nên con vật đứng yên trong khung; chỉ vẽ tư thế.

| Tệp | Pet | Cỡ hiện tại (rộng × cao) | Đặc điểm phải giữ |
|---|---|---|---|
| `pet/cu-la-ban-sau.png` | Cú La Bàn | 213×110, bay cách đất 5 | lông tím, chóp cánh vàng cam, kim la bàn vàng giữa lưng |
| `pet/nam-o-sau.png` | Nấm Ô | 156×183 | nhím nhỏ đội mũ nấm đỏ chấm kem, hai lá trên chóp |
| `pet/oc-bac-thang-sau.png` | Ốc Bậc Thang | 178×149 | vỏ xếp thành bậc thang |
| `pet/bo-den-sau.png` | Bọ Đèn | 198×169 | bọ cánh ngọc, đèn lồng cam ở bên trái |

## 2. Địch, nhìn từ trước, quay về phía ta (8 tờ)

Khung **176×176**, điểm chân **(88, 164)**. Tờ 8 cột × 5 hàng = **1408×880**.

| Hàng | Động tác | Khung | Ghi chú |
|---|---|---|---|
| 0 | `dung` | 6 | lặp |
| 1 | `danh` | 8 | khung 5 là lúc ra đòn; hướng về dưới trái |
| 2 | `chuan-bi` | 4 | gồng, báo sắp ra chiêu, giữ khung cuối |
| 3 | `trung` | 3 | trúng đòn, ngả về phải |
| 4 | `guc` | 6 | giữ khung cuối |

| Tệp | Con | Cỡ hiện tại | Ghi chú |
|---|---|---|---|
| `dich/nam-o-truoc.png` | Nấm Ô | 101×122 | |
| `dich/cu-la-ban-truoc.png` | Cú La Bàn | 146×117 | bay |
| `dich/oc-bac-thang-truoc.png` | Ốc Bậc Thang | 108×97 | |
| `dich/bo-den-truoc.png` | Bọ Đèn | 92×64, bay cách đất 14 | |
| `dich/nam-o-nhiem-gai-truoc.png` | Nấm Ô Nhiễm Gai | như Nấm Ô | đổi sang tím, mọc gai hồng |
| `dich/bo-den-nhiem-gai-truoc.png` | Bọ Đèn Nhiễm Gai | như Bọ Đèn | đổi sang tím, mọc gai hồng |
| `dich/loi-gai-truoc.png` | Lõi Gai | 98×112 | tinh thể hồng trong rễ đen, cắm rễ nên không lao; `danh` là đâm gai lên |
| `dich/me-re-nguoc-truoc.png` | Mẹ Rễ Ngược (boss) | 147×143 | rễ đen, mặt nạ gỗ, tinh thể hồng ở ngực; được phép to tới 168×156 |

Boss thêm tờ `dich/me-re-nguoc-giai-doan-2.png`, cùng lưới, mặt nạ nứt và gai hồng nhiều hơn. Đây là hình thêm: thiếu thì game dùng tờ thường.

## 3. Cảnh nền (2 cảnh)

Cỡ **688×384**, đục hoàn toàn. Phần luôn thấy là ô 480×270 bắt đầu ở **(104, 57)**; phần ngoài chỉ hiện trên màn rộng nhưng vẫn phải vẽ.
Tọa độ trên ảnh: pet ta đứng ở (229, 260), địch ở (449, 221). Đường chân tường hoặc bụi cây ở khoảng y 175. Hai chỗ đứng phải là sàn trống, ít chi tiết, tương phản với pet. Bảng HP che góc trên phải và dưới trái của ô 480×270.

| Tệp | Cảnh |
|---|---|
| `canh/rung.png` | Rừng Mưa Ngược: nắng vàng, thác chảy ngược, vòm rễ, sàn đá có hoa la bàn |
| `canh/hang.png` | Hang Rễ Gai kiểu hầm ngục đuốc lửa (T-164 C, `docs/art/ingame/T-153/game-long-re.png`): tường gạch, ô ngục, sàn đá cuội, rễ gai |
| `canh/lua-duoc.png` | lửa đuốc 8 khung 32×40, gốc lửa (16, 37), lặp; ảnh nền chỉ vẽ đui đuốc |
| `canh/thac.png` | thác chảy ngược 8 khung, lặp; kèm tọa độ góc trên trái trên `rung.png` |

Ghi vào README tọa độ miệng từng đuốc trên `hang.png`.

## 4. Hiệu ứng chiêu (12 tờ)

Khung **128×128**, tâm chạm **(64, 64)**, một hàng 8 khung = **1024×128**, chạy một lần. Khung 3 là đỉnh.

| Tệp | Dùng cho |
|---|---|
| `chieu/danh-thuong.png` | đòn đánh thường của pet ta |
| `chieu/kim-xoay.png` | Kim Xoáy (Cú): kim la bàn vàng xoáy |
| `chieu/tia-den.png` | Tia Đèn (Bọ Đèn): chỗ tia chạm, ánh cam vàng |
| `chieu/tan-che.png` | Tán Che (Nấm Ô): khiên tán nấm |
| `chieu/vo-xoan.png` | Vỏ Xoắn (Ốc): khiên vỏ ốc |
| `chieu/phong-thu.png` | phòng thủ thường |
| `chieu/bao-tu.png` | Hất Bào Tử |
| `chieu/bao-tu-gai.png` | Bào Tử Gai, bản tím hồng |
| `chieu/gio.png` | Vỗ Cánh, Gió Quặt |
| `chieu/va-dap.png` | Quệt Vỏ, Húc Vỏ, Đập Rễ |
| `chieu/tia-gai.png` | Tia Gai, Quét Sáng Gai |
| `chieu/gai-re.png` | gai và rễ đâm lên từ đất: Rước Rễ, Gai Tràn, Ô Gai; gốc ở (64, 116) |

Tia nối hai bên, sóng quét ngang, chữ số sát thương và rung màn vẫn do code vẽ.

## 5. Bảng HP và nút

Chữ dùng phông DCVG Pixel có sẵn, **không vẽ chữ vào ảnh**.

- `hud/khung-<tên>.png`, 9 khung **17×17**, cắt 9 mảnh: góc 8×8, giữa 1 texel. Tên: `vang` (pet ta), `do` (địch), `kem` (lời thoại), `ngoc`, `tim` (nút phụ), `bao` (báo chiêu địch), `lang`, `chon` (đang chọn), `tat` (nút khóa).
- `hud/bt-<tên>.png`, biểu tượng vừa ô **20×20**: `chieu`, `doi`, `danh`, `ky-nang`, `thu`, `bao`.
- `hud/mat-<pet>.png`, mặt pet **22×22**: `cu-la-ban`, `nam-o`, `oc-bac-thang`, `bo-den`.

## Giao hình

Thư mục `docs/art/proposals/T-157-tran-1v1/vong-4-gpt/giao/` với đúng các đường dẫn trên, kèm README ghi màu thêm, tọa độ đuốc và thác, và cách dựng lại. Commit trên nhánh riêng của bên vẽ, không ghi vào nhánh trận.

Tham chiếu: `dang-hien-tai/*.png` (từng con ở cỡ và điểm chân đang dùng, khung 288×232, chân (144, 212)), `bo-cuc-rung.png`, `bo-cuc-hang.png` (màn trận thật, phóng 2x). Chỉ dùng để giữ bố cục, cỡ và nhận diện, không chép nét.

## Thứ tự nên vẽ

1. **Mẫu để người dùng duyệt:** `cu-la-ban-sau`, `me-re-nguoc-truoc`, `canh/hang`. Bên gắn ghép thành một cảnh GIF. Chỉ vẽ tiếp khi người dùng ưng mẫu.
2. Các pet và địch còn lại, cảnh rừng.
3. Hiệu ứng chiêu, rồi bảng HP và nút.
