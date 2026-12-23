# Đặc tả hiện hành · Dấu Chân Vạn Giới

## Hướng V2: Vạn Giới và Hang Gai (T-090)

Trạng thái: đã duyệt hướng (người dùng, 2026-12-12). Bản PM đầy đủ: [docs/design/T-090-thiet-ke-lai.md](design/T-090-thiet-ke-lai.md). Các mục V1 bên dưới vẫn đúng cho M1–M4, đã đóng.

- **Hai nửa game.** *Giới sáng* là thế giới mở: pet hoang đi lại ngoài trời, người chơi bám dấu, chọn cách vào trận (lén, bị phát hiện hoặc dùng mồi), đánh thắng rồi thuần hóa. *Hang Gai* là dungeon tím than, đen, magenta độc: đội ba pet đi qua chuỗi 4–7 phòng (quái, bẫy, Đài Lửa Tinh, Lõi Gai, Chúa Gai). HP không tự hồi giữa các phòng. Thua thì về Đài Lửa Tinh gần nhất, không mất pet.
- **Luật giữ nguyên.** Một pet đi theo, trận ba ô, đổi chỗ xử lý trước, ý định khóa vào ô đã báo, thắng mới thuần hóa, vé gacha chỉ sinh dấu vết, luật độc lập engine, toàn bộ M0–M4.
- **Luật mở rộng của Hang Gai, dành cho M6.** Chưa dựng trong M5. Gồm: nhiều địch trong một trận (ba ô bên địch, địch còn HP hành động sau lệnh của pet ta); Ô Gai (gai trên một ô ta trong 2 vòng, pet đứng đó mất HP đầu vòng); giáp Gai của boss (đánh đúng hệ khắc làm vỡ, boss bỏ ý định kế tiếp); boss nhiều giai đoạn; hệ Mầm › Đá › Hồn › Dị Tinh › Gió › Mầm, Gai chỉ có ở địch. T-134 đã dựng phần lõi trong `src/core/combat` (hợp đồng: ARCHITECTURE mục 6, luật: `docs/design/M6-hang-re-gai.md` mục 3). Hệ khắc ×150 và vỡ giáp chỉ bật ở điểm gặp có `elementCounter`, để trận M1–M5 giữ nguyên kết quả (Bọ Đèn đánh Cú vẫn 7, không 10).
- **Hình ảnh.** Pixel 2.5D với camera 3/4 isometric cố định. Bản đồ Vạn Giới dùng các tầng chồng theo độ cao (T-092 C). Cách dựng cụ thể (3D lọc pixel, lai sprite hay pixel 2D thuần) **chờ T-091 v2**. Chưa chốt số liệu hiệu năng của cách dựng mới.
- **Bản đồ.** Tên hiển thị là Vạn Giới → Giới → Vùng. Mỗi giới là một cụm đảo nổi. Năm giới chính: Bản Giới (hub, Trạm Giao Giới), Tiên Giới, Linh Giới, Dị Giới, Địa Giới. Hai giới thêm chỉ là ý hậu truyện, chưa thêm vào game.

## Quyết định đã chốt (T-001, 2026-12-11)

- **Engine:** Three.js + TypeScript + Vite, chạy trên trình duyệt máy tính.
- **Camera khám phá:** 2.5D, góc 3/4 cố định. `PerspectiveCamera` FOV hẹp (khoảng 30–35°), nhìn xuống khoảng 50°, hướng cố định, bám nhân vật có làm mượt, zoom trong khoảng hẹp. Vật cản che nhân vật thì làm mờ dần, không đẩy camera. Xoay 90° là tùy chọn sau M5.
- **Ghi chú V2 (camera):** V2 chuyển sang chiếu trực giao 3/4 cố định trong M5, chờ T-091 v2. Mục `PerspectiveCamera` ở trên là bản V1, giữ để đối chiếu M1–M4.
- **Màu:** xem mục Bản sắc hình ảnh.
- **Nhà Chinh Phục (2026-12-11):** chọn thân hình **nam/nữ** và nghề **Dò dấu/Chăm thú** độc lập, thành 4 tổ hợp. Nghề giữ lợi thế trong GDD: Dò dấu thấy dấu xa hơn, Chăm thú có thêm một gợi ý thuần hóa mỗi loài. "Lam" và "Vũ" trong GDD giờ là tên gọi của hai nghề trong lời thoại cũ; lời thoại mới gọi người chơi là Nhà Chinh Phục. Bản lưu: `hero: { body, calling }`.

## Nhiệm vụ của Claude Code

Xây một game chơi đơn 3D trên trình duyệt bằng **Three.js + TypeScript + Vite**. Người chơi chọn nhà huấn luyện, đi qua các khu vực mở để lần dấu pet, đánh theo lượt, thuần hóa, chăm sóc, nâng cấp và dùng pet mở đường. Viết UI và lời thoại tiếng Việt. Ưu tiên một bản demo chạy được từ đầu đến cuối cùng thời gian khung hình ổn định trên trình duyệt máy tính.

Dùng [GDD nền](GDD-NARRATIVE.md) cho cốt truyện, nhân vật và lời thoại. Dùng đặc tả này cho địa lý đa lục địa, combat ba vị trí, chỉ số Cú La Bàn và các mốc triển khai.

## Bản sắc hình ảnh và thế giới

- Góc 2.5D 3/4 cố định nhìn từ trên, cảm giác khám phá địa hình rộng và sinh vật cách điệu dễ nhận dạng từ xa. Dùng thiết kế gốc cho pet, huấn luyện viên, bản đồ, cổng, HUD, hoạt ảnh và âm thanh.
- **Màu (chốt 2026-12-11):** tươi sáng, rực rỡ, anime fantasy thế giới mở, chỉ lấy tinh thần, không sao chép. Tránh xanh dương làm chủ đạo. Chi tiết ở `docs/art/PET-GUIDE.md` mục 3.
- Định hướng là 3D cách điệu với khối lớn, bề mặt mờ, cây và đá có silhouette rõ. **Nấm Ô** là nhím có tán nấm giữ giọt mưa bên dưới, **Ốc Bậc Thang** có vỏ tách thành từng bậc, **Cú La Bàn** có kim nổi xoay trước ngực. Sương mỏng và các vệt mưa đi lên tạo bản sắc của khu rừng.
- **Cốt truyện.** Hội Điều Cổng dùng Neo Đồng giữ đường vận chuyển mở quanh năm, làm thời tiết và đường di cư trộn lẫn giữa các thế giới. Nhạn mất liên lạc khi đi khảo sát. Lam hoặc Vũ lần dấu tìm Nhạn, thuần hóa các loài có khả năng mở đường và học lại chu kỳ cổng. Tuyến dài đi qua Rừng Mưa Ngược, Biển Treo, Sa Mạc Gương rồi trở về trạm mở đường sơ tán cuối cùng.
- **Cấu trúc bản đồ.** `World → Continent → Region`. Mỗi thế giới có thể có nhiều lục địa và mỗi lục địa có các vùng có thể nối liền khi đi bộ. Đường bộ nối vùng cùng lục địa, bến vận chuyển nối lục địa trong cùng thế giới, cổng nối hai thế giới. Mỗi đường nối ghi vùng đích, điểm xuất hiện và điều kiện mở. (Hướng V2: thay bằng Vạn Giới → Giới → Vùng, xem mục Hướng V2 ở đầu file.)
- **Phạm vi đầu tiên.** Trạm Giao Giới là nơi chăm pet và nhận nhiệm vụ. Rừng Mưa Ngược là một vùng mở nhỏ có lối chính, nhánh tùy chọn và một lối tắt dùng kỹ năng pet. Các đất liền khác có thể hiện trên bản đồ với trạng thái chưa mở. Vùng Rừng cần cho người chơi tự quan sát, đi vòng và chọn lúc tương tác.

## Tuyến demo có thể chơi

1. Chọn thân hình **nam/nữ** và nghề **Dò dấu** (thấy dấu xa hơn) hoặc **Chăm thú** (thêm gợi ý thuần hóa). Diệp cho mượn Bọ Đèn và giao nhiệm vụ theo dấu Nhạn.
2. Tại Lối Rễ, xem hai dấu Nấm Ô, nhận tổng cộng **2 Hạt Mưa**. Đánh thắng Nấm Ô, che nó khỏi mưa bằng một chiếc lá, rồi nhận pet Lv. 1.
3. Về trạm, cho Nấm Ô ăn **1 Khẩu phần** để tăng Thân thiết lên 1. Tiêu 2 Hạt Mưa để nâng Lv. 2. Nhận **1 Vé Dò Vết** và quay tại đài.
4. Chọn một pet đi theo và dùng **Che Mưa** của Nấm Ô để qua luồng mưa. Có thể săn Ốc Bậc Thang để mở lối tắt bằng **Dựng Bậc**. Đường chính tự nó vẫn tới được khu săn Cú.
5. Lần theo dấu Cú La Bàn, đánh thắng, giải bước thuần hóa bằng cách dời mảnh quặng làm lệch kim. Gọi Cú tại đài quan sát để tìm dấu Nhạn và mở thông tin cổng Biển Treo. Lưu kết quả demo.

### Quy tắc nuôi, đi theo và dấu vết

- Sổ pet quản lý các cá thể đã sở hữu. Đội chiến đấu chứa tối đa 3 pet. Ngoài trận chỉ có **1 pet đi theo**. Người chơi chọn pet đi theo từ sổ pet sở hữu, độc lập với ba ô chiến đấu, và dùng **R** để gọi hoặc thu nó. Pet bám dấu đường của nhân vật, có cách bắt kịp nếu mắc sau địa hình.
- Thắng trận mới mở cảnh **Chịu thua** và các lựa chọn thuần hóa. Chọn đúng theo hành vi thì gia nhập, chọn sai nhận phản hồi và được thử lại. Ghi nhận mỗi cuộc thuần hóa đúng một lần kể cả khi bấm liên tiếp hoặc tải lại.
- Nấm Ô Lv. 1 có 30 HP, Lv. 2 có 36 HP. **Tán Che** giảm sát thương nhận vào trong vòng từ 50% lên 75%. UI chăm pet hiển thị mức hiện tại, mức mới và chi phí trước khi nâng.
- Gacha chỉ trả **dấu vết pet hiếm**. Vé đầu tiên luôn nhắm đến Cú La Bàn. **70% Dấu mờ** khoanh khu và cần kiểm tra hai dấu. **30% Dấu rõ** ghim ngay điểm gặp. Cả hai dẫn tới cùng trận. Lưu việc trừ vé và kết quả cùng lúc trước khi chạy hiệu ứng. Dấu vết tồn tại qua thua trận, đổi vùng và làm mới trang.
- Khi thua, đưa đội về trạm và hồi đầy HP. Giữ pet đã thuần hóa, tài nguyên đã dùng, dấu vết và tuyến đường đã mở.

## Combat ba pet và đổi vị trí

Quy ước **ba pet có thể đồng thời ra sân** tại ba vị trí **trái · giữa · phải**. Trận mở đầu dùng một pet để dạy. Trước cuộc săn Cú, Diệp cho mượn đủ tối đa hai Bọ Đèn trong các ô trống để người chơi thử đội hình ba pet. Bọ Đèn mượn dùng chung mô hình với màu và ID cá thể khác nhau. Chúng thuộc đội tạm thời. Pet mới gia nhập sổ sở hữu. Nếu đội đầy, màn thuần hóa hiện **Xếp đội** để thay một ô. **Cho đi theo** vẫn dùng được ngay, kể cả khi cả ba ô chiến đấu đã đầy. Kết demo trả các pet mượn. Khi trả pet mượn (D03 trả Bọ Đèn đầu, kết demo trả phần còn lại), ô của pet mượn được điền bằng pet sở hữu chưa ra sân, pet đi theo trước rồi theo thứ tự sổ; hết pet thì ô đó trống, còn ô người chơi tự để trống thì giữ trống (T-154).

| Pha | Hành vi |
|---|---|
| Hiện ý định | Hiển thị đòn của pet hoang, vị trí bị nhắm và sát thương gốc. Vị trí được khóa theo kế hoạch của vòng. |
| Lập lệnh | Chọn 1 lệnh cho mỗi pet còn HP. Lệnh gồm Đánh thường, Kỹ năng, Phòng thủ và Đổi chỗ. UI cho sửa lệnh tới khi bấm **Xác nhận vòng**. |
| Đổi chỗ | Tối đa 1 lần mỗi vòng. Chọn 2 ô đang có pet còn HP. Pet khởi xướng dùng lượt của mình, pet còn lại giữ lệnh. Hoán đổi trước khi xử lý các lệnh khác. |
| Giải quyết | Thực hiện lệnh còn lại theo vị trí trái sang phải sau hoán đổi. Lệnh gắn với ID cá thể. Sau đó đối thủ còn HP thi triển ý định vào ô đã báo, đánh pet đang đứng tại ô đó. |
| Kết vòng | Kiểm tra HP sau mỗi hành động. Pet gục bỏ lệnh chưa thực hiện, cả đội gục thì thua. Khi pet hoang gục, hủy các lệnh còn lại và vào cảnh thuần hóa. |

- Mỗi pet có **Tập trung 0–2**, bắt đầu trận ở 0. Đánh thường hồi 1 điểm của pet đó. Kỹ năng riêng tốn 1 điểm. Phòng thủ giảm 50% sát thương trong vòng. Kỹ năng đỡ đòn dùng tỷ lệ riêng. Dùng phép tính nguyên và khóa thao tác trong lúc giải quyết vòng.
- Cú La Bàn có **72 HP thử nghiệm khi là đối thủ**. Khi đã thuần hóa, dùng chỉ số loài **36 HP ở Lv. 1**. Bọ Đèn mượn có 32 HP và đòn thường 7. Đòn thường Nấm Ô gây 6. Chu kỳ Cú là Lắng Gió (0) → Vỗ Cánh (6 vào ô giữa) → Gió Quặt (12 vào ô giữa), ưu tiên ô có pet còn HP khi công bố ý định nếu ô giữa trống. Lưu các thông số này trong data để dễ kiểm thử và cân bằng.
- Ví dụ **Gió Quặt** báo đánh ô giữa gây 12. Nấm Ô ở trái đổi chỗ với Bọ Đèn yếu máu ở giữa. Nấm Ô dùng lượt để đổi và nhận đòn ở ô giữa, Bọ Đèn xử lý lệnh đã chọn ở ô trái. Đây là ca nghiệm thu bắt buộc.
- Trên HUD, dùng ba thẻ pet, hiển thị HP và Tập trung theo từng cá thể. Tô rõ ô bị nhắm bằng cả biểu tượng và chữ. Trong lúc chọn đổi chỗ, nêu tên hai pet cùng pet nào sẽ mất hành động. Hàng đợi lệnh phải phản ánh vị trí cuối trước khi xác nhận.

## Kiến trúc Three.js

- Dùng `WebGLRenderer`, một canvas, một vòng render. Three.js phụ trách cảnh, camera và hoạt ảnh. State và luật chiến đấu là TypeScript thuần. HUD, menu và hội thoại dùng HTML/CSS. Thiết kế theo 16:9, kiểm tra ở 1280×720 và 1920×1080.
- Tổ chức theo các thư mục `game/`, `world/`, `render/`, `ui/`, `data/`, `save/` hoặc theo cấu trúc tương đương sẵn có. Giữ trạng thái trò chơi độc lập với mesh. Animation nhận sự kiện đã tính, có đường hoàn tất nếu clip lỗi hoặc thiếu.
- Cài chế độ khám phá với camera 2.5D 3/4 cố định, WASD di chuyển theo hướng màn hình, E tương tác, M bản đồ, P đội pet, R gọi/thu pet đi theo. Dùng collider tĩnh đơn giản (hộp, trụ) và hình tròn cho nhân vật trên mặt phẳng XZ. Kiểm tra vật cản trên tia từ camera tới nhân vật và làm mờ vật đó. Thêm ngoại lệ cam khi combat bằng điểm đặt sẵn trong vùng.
- Bắt đầu bằng vùng nạp riêng theo cổng. Mỗi vùng có ID, spawn, danh sách tương tác và các điểm đặt trận theo đội hình. Giữ tài nguyên dùng chung trong cache. Khi rời vùng, giải phóng geometry, material, texture và listener riêng nếu chúng hết chủ sở hữu. Thiết kế ID và ranh giới vùng để có thể nạp theo cụm khi các lục địa lớn hơn.
- Lưu client theo schema có phiên bản gồm nhiệm vụ, pet sở hữu, đội, pet đi theo, checkpoint, dấu hiếm và cảnh thuần hóa còn chờ. Việc áp dụng nâng cấp, lĩnh thưởng hoặc quay dấu phải xác thực tài nguyên và chống ghi nhận trùng. Khi tải lại giữa trận, trở về checkpoint trước trận cùng HP đã lưu. Khi tải lại sau chiến thắng, khôi phục bước thuần hóa còn chờ.
- Dùng JSON hoặc TypeScript data cho các đoạn thoại ngắn trong demo. Xem xét `inkjs` khi hội thoại phân nhánh cần một runtime riêng.

## Đồ họa nhẹ và mục tiêu đo

| Hạng mục | Quyết định ban đầu |
|---|---|
| Mô hình | GLB có rig và clip cần thiết. Tái dùng skeleton, vật liệu và texture cho biến thể. Dùng `InstancedMesh` cho cây, cỏ hoặc đá lặp phù hợp. Dùng LOD cho cảnh vật xa khi profile cho thấy có lợi. |
| Ánh sáng | Một nguồn sáng chính và ánh sáng môi trường. Bản Low dùng bóng tiếp xúc giả hoặc tắt shadow map. Bản Balanced giới hạn vùng nhận bóng quanh nhân vật. |
| Hiệu ứng | Ưu tiên vệt mưa theo cụm, dấu chân, vòng thuần hóa, tia/flash khi trúng đòn. Dùng lại particle hoặc mesh. Giới hạn hiệu ứng trong khung theo camera và thời gian sống. |
| Tài nguyên | Tải theo màn. Mục tiêu thử nghiệm tới lúc điều khiển đầu tiên **≤ 8 MB tải qua mạng**, gồm code và asset thiết yếu. Tách mô hình pet ít gặp khỏi tải mở đầu. Dùng glTF Transform để thử giảm dung lượng, chỉ thêm decoder Meshopt hoặc KTX2 khi đã đo chi phí tải và giải mã. |
| Chất lượng | **Low** hướng tới 30 FPS ở 720p. **Balanced** hướng tới 60 FPS ở 1080p với tỉ lệ render 1×. Giới hạn DPR và cho chỉnh chất lượng trong menu. |

Đo bằng bản production sau khi làm nóng, ghi trình duyệt, CPU/GPU, viewport, DPR và mức chất lượng. Đo ít nhất 60 giây cho mỗi đoạn: chạy trong rừng có pet đi theo, một trận đủ 3 pet đối đầu Cú có VFX, và kiểm tra riêng một lượt nạp lạnh. Báo median và p95 frame time, lượt gọi vẽ, số tam giác và dung lượng tải tới lúc điều khiển. Mục tiêu khởi điểm **Balanced median ≤ 16,7 ms, p95 ≤ 22 ms** và **Low median ≤ 33,3 ms, p95 ≤ 40 ms**. Nếu chưa đạt trên máy kiểm thử, đo điểm nghẽn rồi giảm chi phí bóng, độ phân giải render, mật độ mưa hoặc độ phức tạp mô hình. Ghi kết quả đo thực tế thay vì gán nhãn đạt theo cảm giác.

Ghi nguồn, tác giả, giấy phép và file tương ứng cho mỗi asset nhập vào. Dùng pack cho mẫu môi trường và chuyển động khi phù hợp. Pet chủ lực lấy theo thiết kế gốc nêu trên.

## Mốc triển khai

1. **M1 · Khám phá.** Khởi tạo hoặc dùng repo hiện có. Tạo camera 3/4, di chuyển, va chạm, làm mờ vật che, một khu trạm và Lối Rễ bằng khối tạm. Xem dấu nhận đúng hai Hạt Mưa, có thể bước vào trận từ điểm gặp.
2. **M2 · Combat và thuần hóa.** Xây bộ giải quyết vòng cho tối đa ba ô, thử bằng dữ liệu tạm. Nối trận Nấm Ô với UI và bước thuần hóa. Kiểm thử đổi chỗ, bỏ qua pet đã gục, thắng mới mở thuần hóa và khôi phục sau tải lại.
3. **M3 · Đội hình và nuôi pet.** Hoàn thiện pet đi theo, chăm sóc, tăng cấp, Che Mưa và Bọ Đèn mượn. Xác nhận đội 3 pet xuất hiện đúng, đổi được vị trí và sổ pet sở hữu tách khỏi đội tạm.
4. **M4 · Săn hiếm.** Đài Dò Vết, hai nhánh dẫn tới Cú, trận ba pet, thuần hóa và cảnh mở bản đồ dẫn tới Biển Treo. Thử nhấn quay liên tục, thua và reload để kiểm tra dấu vết tồn tại.
5. **M5 · Hoàn thiện demo theo pixel 2.5D.** Chốt cách dựng (chờ T-091 v2). Chuyển camera sang chiếu trực giao 3/4 cố định. Thay hình tạm của nhân vật, pet, quái, Trạm và Rừng Mưa Ngược. Thêm khung hình chiêu và chuyển động. Thêm Ốc và lối tắt. Đo hiệu năng, rồi chơi từ đầu đến hết.
6. **M6 · Hang Rễ Gai.** Luật nhiều địch, Ô Gai, 5 phòng dựng tay, boss Mẹ Rễ Ngược, cứu Nhạn, bản lưu V2 (di trú SaveV1 → V2). Lần đầu vào hang dựng tay; vào lại thì xếp ngẫu nhiên từ bộ phòng.
   - **Số liệu cân bằng (T-137, đo lại T-154, 2026-12-23).** Mẹ Rễ Ngược HP **250** (M6 §3.7), giáp 2, ý định giữ số của T-134: Rước Rễ 8 (đơn), Gai Tràn (Ô Gai hai ô), Đập Rễ 14 (đơn); giai đoạn 2 thay Rước Rễ bằng Quét Rễ 10 (cả hàng). Nấm Ô NG HP 36, Bọ Đèn NG HP 38, Lõi Gai HP 24. Đội người chơi thật khi tới hang là **Nấm Ô Lv. 2 + Cú Lv. 1 + Ốc Lv. 1**: Ốc thuần hóa ở hốc rễ góc vách đông Lối Rễ, trên lối duy nhất từ luồng mưa sang Bãi Đá và Khe Gai, nên ai đi qua cũng thấy gợi ý "E · Tiếp cận" (T-154); demo chỉ có một Khẩu phần nên chỉ một pet lên Lv. 2. Theo đường chơi mặc định, Cú và Ốc thuần hóa lúc đội đầy Bọ Đèn nên chỉ vào sổ; Chỉ Cổng trả Bọ Đèn và đưa pet sở hữu chưa ra sân vào ô vừa trống (pet đi theo trước, tức Cú, rồi Ốc), nên khi qua Khe Gai đội là Nấm Ô · Cú · Ốc mà không cần mở Xếp đội (`tests/state/t154-doi-ket-demo.test.ts`, e2e `t154-oc-dai`). Mô phỏng tất định `tests/combat/t137-balance.test.ts` (6 cách xếp × 6 chiến lược × 50 seed = 1800 trận; chiến lược: phòng thủ 60%, luôn phòng thủ, luôn đánh, và ba bản có đổi chỗ né Ô Gai/đưa pet chịu đòn vào ô bị nhắm): boss trung bình **10,1 vòng**, min 8, max 13, không thua; 13 chỉ khi phòng thủ nhiều, chiến lược có đổi chỗ gọn trong 8–12. Đội chuẩn Cú · Nấm Ô · Ốc: 9–12 vòng. Chỉ "phòng thủ 60%" (có hoặc không đổi chỗ) khác theo seed; các chiến lược khác cho cùng một trận ở mọi seed. Tìm kiếm chùm (cận trên, có đổi chỗ): 8 vòng. Cửa Rễ 4–5 vòng, Lõi Gai 2, Hành Lang Gai 5–6. Đội hai pet (Nấm Ô Lv. 2 + Cú Lv. 1, bỏ qua Ốc): boss thua ở gần mọi chiến lược đơn giản (chỉ "đổi chỗ · 60%" thắng 8–11/50 seed, 15–18 vòng); chơi gần tối ưu (tìm kiếm chùm) thắng ở 12 vòng, trừ hai cách xếp ô trái trống (bảng đủ sáu cách xếp). Hành Lang Gai với hai pet chỉ thắng khi Nấm Ô đứng ô trái: Nấm Ô · Cú · trống thắng 10 vòng khi luôn phòng thủ (50/50 seed, phòng thủ 60% thì 22/50); Nấm Ô · trống · Cú thắng 11 vòng khi luôn đánh (phòng thủ 60% thì 5/50).
7. **M7 · Tiên Giới.** Giới thứ hai. Chỉ dựng sau khi demo (M5) xong.

**Hậu truyện (chưa lên lịch).** Hoa, Thú, Hỏa, Mộng Giới (chỉ là ý, chưa thêm vào game). Pet làm việc ở trạm nhỏ, sau demo. Hang vào lại xếp ngẫu nhiên.

Tạo hoặc cập nhật `docs/PROGRESS.md` với checklist mốc, ca kiểm tra đã chạy, lỗi còn lại và bước tiếp theo. Dùng tài liệu này để tiếp tục sau khi rút gọn ngữ cảnh. Ở mỗi mốc, chạy các lệnh typecheck, kiểm thử phù hợp và build. Khi có trình duyệt, kiểm tra luồng chính và ghi kết quả thực tế. Nếu môi trường thiếu một công cụ, xử lý các bước kiểm tra còn làm được rồi ghi rõ giới hạn. Khởi đầu bằng mô hình tạm để game chạy được sớm.

## GitHub và các bộ tài nguyên tham khảo

| Nguồn | Đọc hoặc dùng để làm gì |
|---|---|
| [mrdoob/three.js](https://github.com/mrdoob/three.js) | Runtime đồ họa chính và ví dụ Three.js. Xem [ví dụ gộp lượt vẽ bằng instancing](https://github.com/mrdoob/three.js/blob/dev/examples/webgl_instancing_performance.html) và [ví dụ chuyển hoạt ảnh nhân vật](https://github.com/mrdoob/three.js/blob/dev/examples/webgl_animation_skinning_blending.html). |
| [donmccurdy/glTF-Transform](https://github.com/donmccurdy/glTF-Transform) | Thử tối ưu file GLB, gộp tài nguyên và kiểm tra các phương án nén trong pipeline. |
| [cskwork/crittermoor](https://github.com/cskwork/crittermoor) | Tham khảo cấu trúc chuyển sang trận theo lượt và HUD đội hình nhiều sinh vật trong game web. |
| [Elia-Youssef/panda3d-beast-arena](https://github.com/Elia-Youssef/panda3d-beast-arena) | Tham khảo thiết kế chu trình vùng khám phá, huấn luyện và boss theo lượt. Repo dùng Python/Panda3D. |
| [Tuxemon/Tuxemon](https://github.com/Tuxemon/Tuxemon) | Tham khảo dữ liệu loài, kỹ năng, encounter, nhiệm vụ. |
| [KenneyNL/Starter-Kit-3D-Platformer](https://github.com/KenneyNL/Starter-Kit-3D-Platformer) | Tham khảo cấu trúc cảnh platformer 3D. Repo dùng Godot. Lấy asset thử từ trang pack chính thức. |
| [effekseer/EffekseerForWebGL](https://github.com/effekseer/EffekseerForWebGL) | VFX tùy chọn sau khi có số đo nền. Kiểm tra phiên bản tích hợp và đo chi phí ở ba pet trên sân. |
| [inkle/ink](https://github.com/inkle/ink) và [y-lohse/inkjs](https://github.com/y-lohse/inkjs) | Công cụ viết và runtime hội thoại tương tác cho web khi cần thêm nhánh. |

Nguồn asset thử chính thức gồm [Kenney Nature Kit](https://kenney.nl/assets/nature-kit) cho cây, đá và địa hình, và [Quaternius Ultimate Monsters](https://quaternius.com/packs/ultimatemonsters.html) cho mô hình pet có chuyển động. Hai trang pack ghi giấy phép CC0. Tài liệu kỹ thuật chính gồm [Three.js GLTFLoader](https://threejs.org/docs/pages/GLTFLoader.html), [Three.js WebGLRenderer](https://threejs.org/docs/pages/WebGLRenderer.html) và [Vite](https://vite.dev/guide/).
