# Dấu Chân Vạn Giới · GDD nền

> Tài liệu dùng cho cốt truyện, nhiệm vụ, nội dung pet và bố cục UI. Đặc tả gameplay hiện hành nằm trong [GAME-BRIEF.md](GAME-BRIEF.md), gồm thế giới đa lục địa (thay bằng V2: Vạn Giới, năm giới chính, giới thêm là hậu truyện), đội hình ba vị trí và thông số Cú La Bàn.

**Tài liệu thiết kế game · 01**  
**Demo: Rừng Mưa Ngược · 3D trên trình duyệt**

Bạn là một nhà huấn luyện ở Trạm Giao Giới. Khi người hướng dẫn mất liên lạc và mưa từ một thế giới khác dâng qua cổng, bạn phải lần dấu các sinh vật bản địa, đánh thắng chúng trong trận theo lượt rồi học cách thuần hóa. Những pet đi cùng giúp bạn đến các vùng mà một người đi một mình khó tiếp cận.

> **Lời hứa của bản demo:** Tìm ra một loài qua dấu vết trong cảnh 3D, thuần hóa sau khi thắng, đưa nó về trạm chăm sóc và quay lại dùng kỹ năng của nó để mở đường.

| Quyết định | Thiết kế |
|---|---|
| Nền tảng đầu tiên | Trình duyệt máy tính, chơi đơn, chuột và bàn phím. |
| Khám phá | 3D góc nhìn thứ ba, chọn nhà huấn luyện, tối đa một pet đi theo ngoài bản đồ. |
| Chiến đấu | Theo lượt, 1 pet ra sân mỗi bên, tối đa 2 pet dự bị của người chơi. |
| Thuần hóa | Thắng trận trước, sau đó quan sát và chọn cách tiếp cận. |
| Nuôi và nâng cấp | Cho ăn, tăng Thân thiết, tiêu Hạt Mưa để nâng Lv. 1 lên Lv. 2 trong demo. |
| Gacha | Quay **dấu vết pet hiếm** bằng vé nhiệm vụ. Mỗi kết quả dẫn tới một cuộc săn thực địa. |
| Công nghệ | **Three.js + TypeScript + Vite**, giao diện HTML/CSS, mô hình GLB, lưu tiến độ trong trình duyệt. |

**Mục tiêu chơi thử.** Một lượt đầu kéo dài khoảng 20–30 phút. Nội dung gồm Trạm Giao Giới, Rừng Mưa Ngược, ba loài có thể thuần hóa và một pet mượn cho trận đầu. Thời lượng, thông số cân bằng và ngân sách hiệu năng là mục tiêu thiết kế để kiểm tra khi có bản chơi được.

**Mục lục**

1. Thế giới và nhân vật
2. Cốt truyện toàn game
3. Kịch bản bản demo
4. Khám phá 3D và pet đi theo
5. Chiến đấu theo lượt
6. Pet, thuần hóa và chăm sóc
7. Gacha, tài nguyên và lưu tiến độ
8. Giao diện và điều khiển
9. Phác thảo sáu màn hình
10. Kiến trúc Three.js
11. Triển khai cảnh 3D và tài nguyên
12. Dữ liệu và hợp đồng hệ thống
13. Thứ tự phát triển và nghiệm thu
14. GitHub và tài liệu kỹ thuật

## Vạn Giới và Gai Hư (V2)

> Mục này thuộc hướng V2 (T-090). Nguồn: [docs/design/T-090-thiet-ke-lai.md](../design/T-090-thiet-ke-lai.md), mục 1 và 2. Ô chưa chốt được ghi rõ, chưa tự điền.

### Bối cảnh các giới

Các giới nổi nối nhau bằng cổng. Hội Điều Cổng lắp **Neo Đồng** để cổng mở quanh năm. Neo Đồng làm khe giữa các giới rách, và từ khe mọc **Gai Hư**. Pet lạc vào khe thì hóa quái. Mỗi giới là một cụm đảo nổi, có Khe Gai tím thấy được từ xa.

Hạ **Chúa Gai** thì giới đó "nở": mở vùng mới, xuất hiện loài mới, và cắm Cờ Dấu Chân.

**Hang Gai** là dungeon tím than, đen, magenta độc, gai tinh thể (xem Hướng V2 trong GAME-BRIEF). Chuỗi phòng của hang có Chúa Gai. **Nhạn** mất tích trong **Hang Rễ Gai** dưới Rừng Mưa Ngược và được cứu ở Lòng Rễ khi người chơi hạ Mẹ Rễ Ngược (chương I½). **Kha** muốn giữ Neo Đồng để cộng đồng quanh trạm có lương thực.

### Năm giới chính

| Giới | Không khí | Bảng màu | Kỹ năng mở đường |
|---|---|---|---|
| Bản Giới (hub, Trạm Giao Giới) | Đồng cỏ, rừng mưa ngược, Trạm Giao Giới | Lục cỏ tươi, vàng lúa, nâu đất ấm (hex theo dải T-092 C) | Che Mưa, Dựng Bậc |
| Tiên Giới | Đảo mây, đền trắng, Biển Treo | Vàng kim, hồng đào, kem mây, ngọc lục nhạt | Cưỡi gió qua khoảng trống |
| Linh Giới | Rừng đèn lồng, suối hồn, anh đào | Lục ngọc, hồng anh đào, cam đèn lồng | Thắp đèn soi lối ẩn |
| Dị Giới | Tinh thể, nấm khổng lồ, Sa Mạc Gương | San hô, chanh non, hồng cánh sen, cam sữa | Bẻ tia sáng mở cửa gương |
| Địa Giới | Hẻm đá đỏ, hổ phách, mạch nham ấm | Đất nung, hổ phách, đỏ son, cát | Đào hầm, nâng tảng đá |

Biển Treo chuyển vào Tiên Giới. Sa Mạc Gương chuyển vào Dị Giới.

### Bảng hồi: hang và boss theo giới

| Giới | Hang | Boss |
|---|---|---|
| Bản Giới | Hang Rễ Gai | Mẹ Rễ Ngược |
| Tiên Giới | Tháp Mây Vỡ | Hạc Mây Đen |
| Dị Giới | Vực Gương Gãy | Cua Gương Gai |
| Linh Giới | Đền Đèn Tắt | Hồ Ly Tro |
| Địa Giới | Lò Gai Đáy | Rùa Núi Nứt |
| Kết | Gốc Gai | Neo Gai |

<!-- pagebreak -->

## 01 / Thế giới và nhân vật

### Trạm Giao Giới và các đường di cư

Trạm được dựng tại nơi các đường di cư giữa thế giới giao nhau. Mỗi cổng từng mở theo mùa. Khi Cú La Bàn đổi hướng bay hoặc đàn Cá Chuông đổi nhịp gọi, người giữ trạm biết nước và sinh vật sắp đi qua. Cổng đóng sau khi cả đàn về tới nơi.

Nhiều năm mất mùa khiến Hội Điều Cổng lắp **Neo Đồng** để giữ đường vận chuyển mở quanh năm. Hàng hóa về đều, nhưng các luồng mưa và nước cũng bắt đầu chảy sai hướng. Những sinh vật vốn tự đi lại nay bị kẹt giữa các cổng. Mưa ngược xuất hiện ở trạm khi một Neo Đồng tiếp tục kéo nước từ Rừng Mưa Ngược ngay lúc cổng rừng chuẩn bị khép.

### Dàn nhân vật

> **Cập nhật 2026-12-11:** người chơi là Nhà Chinh Phục, chọn thân hình nam/nữ và nghề độc lập. Lam (dò dấu) và Vũ (chăm thú) bên dưới giờ là hai **nghề**, không còn là hai nhân vật cố định. Xem GAME-BRIEF mục "Quyết định đã chốt".

| Nhân vật | Mục tiêu và vai trò |
|---|---|
| **Lam** | Học việc theo nghề dò dấu. Thấy các dấu vết ở xa hơn. Qua hành trình, Lam học đọc tập tính của pet từ môi trường. |
| **Vũ** | Học việc theo nghề chăm thú. Mỗi loài có thêm một gợi ý khi tiếp cận. Vũ học cách để pet tự chọn thời điểm và hướng di chuyển. |
| **Nhạn** | Người hướng dẫn đã vào rừng khảo sát trước khi cổng hỏng. Nhạn để lại ghi âm chỉ đường sang Biển Treo, nơi đoàn sơ tán còn kẹt, rồi xuống Hang Rễ Gai xem gai tím mọc từ đâu thì bị rễ trói. Được cứu ở chương I½, Nhạn về trạm và sẽ dẫn người chơi sang đoàn sơ tán. Nhạn xưng "chị", gọi người chơi là "em". Dấu khắc của Nhạn là sợi dây dẫn qua các chương. |
| **Diệp** | Người trông trạm. Cho mượn Bọ Đèn, dạy chăm pet và vận hành Đài Dò Vết. Diệp giữ cho trạm hoạt động trong lúc Nhạn vắng mặt. |
| **Kha** | Trưởng Hội Điều Cổng, người duy trì Neo Đồng để cộng đồng quanh trạm có lương thực. Kha định đóng hẳn các cổng hỏng sau đợt sơ tán. Người chơi phải chứng minh một lịch mở theo đường di cư có thể cứu cả hai phía. |

### Các quy tắc chi phối gameplay

- Mỗi loài để lại một dấu hiệu có thể học được. Cùng một đặc điểm sinh học giải thích dấu vết, hành vi trong trận và khả năng khám phá.
- Thắng trận đưa pet hoang tới trạng thái **Chịu thua**. Sau đó nhà huấn luyện cho thấy mình hiểu hành vi của nó. Quy tắc này áp dụng cả với pet hiếm.
- Pet có thể đi qua cổng cùng người chơi và sử dụng khả năng tại điểm tương tác của từng loài. Một pet của chương trước có thể mở lối phụ ở chương sau.

<!-- pagebreak -->

## 02 / Cốt truyện toàn game

| Hồi | Biến cố và nhiệm vụ | Kết quả |
|---|---|---|
| **Mở đầu · Trạm Giao Giới** | Trong buổi nhận giấy phép, mưa dâng khỏi máng nước và bay qua cổng. Trạm mất liên lạc với Nhạn. Diệp đưa Bọ Đèn cho người chơi để kiểm tra Lối Rễ. | Người chơi nhận trách nhiệm tìm Nhạn và xác định nguồn nước. |
| **I · Rừng Mưa Ngược** | Tìm Nấm Ô, chăm và nâng cấp nó, rồi băng qua mưa ngược. Dùng Đài Dò Vết tìm Cú La Bàn. Tại đài quan sát, Cú chỉ tới dấu khắc “đường về” của Nhạn đằng sau một cổng trông như đã tắt. | Người chơi thấy bằng chứng cổng vẫn dẫn tới Biển Treo. **Demo kết thúc ở đây.** |
| **I½ · Hang Rễ Gai** | Sau kết demo, Khe Gai ở rìa Lối Rễ mở. Người chơi theo dấu khắc của Nhạn qua năm phòng (Cửa Rễ, Lõi Gai, Hành Lang Gai, Thềm Rễ, Lòng Rễ), nghỉ ở Đài Lửa Tinh và hạ **Mẹ Rễ Ngược**. Rễ trói rút vào vách, Nhạn được cứu. Nhạn nhờ người chơi về báo Diệp và chỉ hướng Biển Treo, nơi đoàn sơ tán còn kẹt. | Nhạn về đứng ở Trạm Giao Giới, Diệp có lời mới. Biển Treo thành đích của chương sau. |
| **II · Biển Treo** | Những dải nước nằm lơ lửng và rạn cá mắc cạn. Nhạn dẫn người chơi sang Biển Treo, tới đoàn sơ tán đang kẹt trên phần bờ còn vững. Người chơi thuần hóa **Cá Chuông**, nghe các khoang dưới cánh ngân lên để tìm đường nước ổn định. | Nhạn chỉ cho người chơi cách Neo Đồng ở trạm kéo nước sai hướng. Đoàn sơ tán cần một cổng mở thêm một nhịp triều. |
| **III · Sa Mạc Gương** | Tới nơi đúc Neo Đồng để lấy bản ghi chu kỳ cũ. **Cua Kim Chỉ** khâu các tấm gương thành lối đi và nối lại mảnh bản ghi. Kha đến ngắt neo vì trạm sắp ngập. Hai bên thống nhất một lần mở cổng có kiểm soát nếu người chơi khôi phục được mốc dẫn đường. | Có lịch di cư và một phương án sơ tán. Trở về trạm trước nhịp triều cuối. |
| **IV · Lần Mở Cuối** | Cú La Bàn xác định đúng cổng, Cá Chuông báo cửa nước ổn định và Cua Kim Chỉ nối mốc điều hướng. Người chơi bảo vệ mốc qua trận theo lượt với **Hươu Vòm**, pet canh cổng đi lạc, rồi thuần hóa nó bằng cách trả mảnh vòm gãy về tổ. Hươu mở luồng cho đoàn sơ tán và đàn pet đi qua. | Người chơi tháo Neo Đồng sau khi người cuối cùng về trạm. Các cổng trở lại nhịp mở theo mùa. |

**Lời thoại chính chương I½ (M6 §5, T-140).** Lời trong game ở `src/core/data/npcs.ts` và `src/core/data/dungeons.ts`.

- **Lần đầu vào Hang Rễ Gai.** Nhà Chinh Phục: “Dấu khắc của Nhạn trên vách, vết còn mới. Nhạn đã đi sâu vào trong.”
- **Lòng Rễ, sau khi hạ Mẹ Rễ Ngược.** Rễ trói rút dần vào vách, Nhạn được thả ra. Nhạn: “Em lần theo dấu khắc của chị tới tận đây sao? Cảm ơn em. Chị xuống xem gai tím mọc từ đâu thì bị rễ giữ lại. Đoàn sơ tán vẫn kẹt ở Biển Treo, trên phần bờ còn vững. Họ không chờ được lâu nữa. Em về trạm báo Diệp là chị còn sống nhé. Chị gom đồ rồi theo ra ngay.”
- **Trạm, gặp Nhạn lần đầu sau khi cứu.** Nhạn: “Diệp mắng chị một trận vì đi một mình, mà mắng cũng phải. Gai tím trong hang mọc ra từ khe nứt giữa các giới. Neo Đồng còn kéo cổng mở thì gai còn mọc. Đoàn sơ tán vẫn chờ ở Biển Treo. Cổng bên đó mở lại là chị dẫn em sang gặp họ.” Gặp lại: “Chị đang chép đường qua Biển Treo vào sổ. Cổng mở là mình đi.”
- **Trạm, báo Diệp.** Diệp: “Nhạn về rồi, cháu thấy chưa? Ta cứ ngỡ mất nó dưới đám rễ ấy. Cảm ơn cháu. Nghỉ ngơi đi, rồi nghe Nhạn kể chuyện Biển Treo.”

*Duyệt (2026-12-23 23:13, người dùng chọn "Giữ cả hai" trong chat dự án):* giữ hai ý cốt truyện (1) Nhạn xuống hang để xem gai tím mọc từ đâu, rồi bị rễ giữ lại; (2) gai mọc ra từ khe nứt giữa các giới, Neo Đồng còn kéo cổng mở thì gai còn mọc. Từng câu thoại ở trên chưa được người dùng duyệt riêng.

**Cảnh kết.** Kha ghi ngày mở cổng tiếp theo lên bảng trạm. Nhạn trả lại tấm bản đồ ban đầu. Trên giấy, đường tới Biển Treo hiện lên cùng những nhánh mà pet của người chơi đã mở. Người chơi điều khiển nhân vật ra sân trạm và gọi pet đang đi theo.

**Hậu truyện.** Các cổng mở theo lịch ghi trên bản đồ. Đường phụ và các cuộc săn mở rộng bộ sưu tập. Cổng chính ưu tiên pet thuần hóa qua nhiệm vụ. Các cuộc dò vết hiếm có thể bổ sung loài phụ hoặc cá thể có ngoại hình riêng khi roster đủ lớn.

<!-- pagebreak -->

## 03 / Kịch bản bản demo

| Mốc và thời lượng mục tiêu | Cảnh và hành động | Phần thưởng hoặc sự kiện |
|---|---|---|
| **D01 · Nhận việc · 2–3 phút** | Chọn Lam hoặc Vũ. Tại trạm, thấy mưa bay qua cổng. Diệp chỉ túi đồ của Nhạn còn mắc trên thành cổng và giao pet mượn. | Bọ Đèn vào đội tạm thời. Mở cổng Rừng Mưa Ngược và điểm trở về. |
| **D02 · Dấu nấm · 5–7 phút** | Đi qua Lối Rễ, kiểm tra hai dấu Nấm Ô, chọn thách đấu. Sau khi thắng, dùng một chiếc lá làm mái che cho nó. | Hai dấu cấp mỗi dấu 1 Hạt Mưa. Thuần hóa Nấm Ô và thêm ghi chép vào sổ. |
| **D03 · Về trạm · 3–5 phút** | Trả Bọ Đèn. Diệp hồi phục đội và cấp khẩu phần đầu tiên. Cho Nấm Ô ăn, nâng Lv. 2, chọn Cho đi theo. Mở Đài Dò Vết và quay một lần. | Thân thiết +1, dùng 2 Hạt Mưa, nhận rồi dùng 1 Vé Dò Vết. Sinh một dấu vết Cú La Bàn. |
| **D04 · Qua luồng mưa · 4–6 phút** | Gọi Nấm Ô cạnh dòng mưa. Thực hiện tương tác Che mưa để sang bên kia. Hốc rễ cạnh lối chính có cuộc săn Ốc Bậc Thang và một lối tắt lên đài. | Mở đường rừng phía xa. Có thể thuần hóa Ốc để mở lối tắt. |
| **D05 · Cú La Bàn · 6–9 phút** | Theo dấu mờ hoặc dấu rõ đến Bãi Đá Chỉ Phương. Đấu Cú, dời mảnh quặng để ổn định kim trên ngực nó, rồi gọi Cú tại đài quan sát. | Thuần hóa Cú. Mở bản đồ và phát cảnh phát hiện lối tới Biển Treo. |

Nhịp chơi thay đổi theo tốc độ đọc, nhánh dấu vết và cuộc săn Ốc. Qua thử nghiệm, điều chỉnh khoảng cách và số lượt trận trước khi tăng kích thước bản đồ.

### Lời thoại và chuyển cảnh chính

- **Cảnh mở, tiếng mưa trên mái trạm.** Diệp: “Mưa ở bên kia đang chảy qua đây. Tấm túi kia là của Nhạn. Cầm Bọ Đèn theo và xem dấu chân dẫn tới đâu.”
- **Sau trận Nấm Ô.** Dòng quan sát: “Nó đã hạ tán. Mỗi lần mưa quất ngược, nó lại co mình.” Lựa chọn: **Che bằng lá**, **Lắc tán nấm**, **Lùi lại**.
- **Sau nâng cấp.** Diệp: “Giờ nó giữ tán vững hơn rồi. Thử cho nó đi cạnh cháu tới luồng mưa. Ta để một vé trên Đài Dò Vết.”
- **Đài quan sát.** Cú xoay kim. Một rãnh đá hiện ra phía sau cổng, trùng với dấu trong sổ của Nhạn. Mẩu ghi âm: “Nếu ai tìm được đường này, hãy qua Biển Treo. Đoàn sơ tán vẫn còn ở đây.”

<!-- pagebreak -->

## 04 / Khám phá 3D và pet đi theo

### Bản đồ và đường đi

| Khu vực | Điểm mốc dễ nhận ra | Hành động và điều kiện mở |
|---|---|---|
| **Trạm Giao Giới** | Cổng đồng, bàn chăm pet, Đài Dò Vết. | Chọn nhiệm vụ, hồi phục, chăm sóc, nâng cấp và quay dấu. Trạm là điểm trở về an toàn. |
| **Lối Rễ** | Rễ cây vượt ngang đường, hai vũng nước khô ở giữa mưa. | Hai dấu Nấm Ô cấp tài nguyên riêng từng dấu. Bãi trống sau rễ là điểm đấu đầu tiên. |
| **Đường Mưa Ngược** | Giọt nước và đá nhỏ bị cuốn lên trên. | Sau khi D03 hoàn thành, tương tác với rìa luồng mưa bằng Nấm Ô đang đi theo. Mở đường hai chiều. |
| **Hốc Vỏ Xoắn** | Vệt xoắn trên đất và vách thấp cạnh suối. | Cuộc săn Ốc tự chọn. Kỹ năng Dựng Bậc tạo lối tắt tới đài quan sát, lưu vĩnh viễn. |
| **Bãi Đá Chỉ Phương** | Ba vạch la bàn trên phiến đá. | Dấu mờ cần xem hai manh mối, dấu rõ mở điểm quan sát ngay. Cả hai dùng cùng một điểm đấu. |
| **Đài Quan Sát** | Vòm đá, chỗ đặt mốc dẫn đường. | Gọi Cú La Bàn và dùng Chỉ Cổng. Ghi mốc hoàn thành demo. |

### Hành vi của người chơi và pet

- Di chuyển theo hướng camera bằng **WASD**, tăng tốc bằng **Shift**. Tương tác bằng **E** trong khoảng 2,5 m với mục tiêu ở phía trước. Chọn đối tượng gần nhất trong các đối tượng hợp lệ. Lam thấy biểu tượng dấu vết từ khoảng 12 m, Vũ từ khoảng 8 m. Vũ được thêm một gợi ý trong sổ trước khi chọn cách thuần hóa.
- **P** mở đội. Chọn pet dẫn đường và pet ra sân đầu trận độc lập. **R** gọi hoặc thu pet dẫn đường. Đội có tối đa ba pet trong demo. Pet mượn chiếm vị trí đầu cho đến lúc trả về trạm.
- Pet bám theo các điểm người chơi vừa đi qua, dừng cách khoảng 2 m, chạy bắt kịp khi vượt 5 m. Khi kẹt lâu hoặc vượt khoảng 12 m, đặt pet tại một điểm đã kiểm tra va chạm gần người chơi, ưu tiên ngoài khung hình.
- Chướng ngại hiển thị **Gọi Nấm Ô** hoặc **Gọi Ốc Bậc Thang** nếu pet tương ứng đã ở trong đội. Một hành động gọi theo ngữ cảnh sẽ chuyển pet đi theo. Sau đó người chơi xác nhận dùng khả năng.
- Khi vào trận, giữ lại vị trí và hướng camera khám phá. Pet đi theo tạm ẩn, hai mô hình đấu xuất hiện tại điểm đã đặt trong cảnh. Kết thúc hoạt cảnh, trở lại camera khám phá và pet đã chọn.

<!-- pagebreak -->

## 05 / Chiến đấu theo lượt

### Trình tự một vòng

1. Hiện ý định pet hoang dựa trên vòng hiện tại, gồm tên chiêu, sát thương gốc hoặc trạng thái.
2. Người chơi chọn một hành động hợp lệ. Khóa input combat đến khi cả hai phía xử lý xong.
3. Áp dụng hành động người chơi. Nếu pet hoang còn HP, thực thi ý định đã báo. Kiểm tra kết thúc sau từng hành động.
4. Nếu pet người chơi gục và còn dự bị, chọn pet thay thế rồi sang vòng mới. Nếu cả đội gục, đưa người chơi về trạm và hồi phục.

| Lệnh | Quy tắc ban đầu |
|---|---|
| **1 · Đánh thường** | Dùng sát thương cơ bản của loài, hồi 1 Tập trung nếu hành động thực thi. |
| **2 · Kỹ năng riêng** | Tốn 1 Tập trung. Tập trung dùng chung cho cả đội, bắt đầu 0 và giới hạn 2 mỗi trận. |
| **3 · Phòng thủ** | Giảm 50% sát thương từ đòn nhận vào trong vòng đó. Tán Che và Vỏ Xoắn áp dụng mức giảm riêng của kỹ năng. |
| **4 · Đổi pet** | Đổi chủ động dùng lượt. Người mới ra sân nhận đòn đối phương nếu tới pha đó. Thay pet sau khi gục diễn ra trước vòng mới. |

Sát thương thực dùng phần nguyên dưới của sức mạnh × hệ số điểm yếu × phần sát thương còn lại sau giảm. Đòn có sức mạnh dương gây tối thiểu 1. Máu nằm trong khoảng 0 đến HP tối đa. Điểm yếu của Ốc Bậc Thang nhân 1,5 cho đòn tiếp theo ở vòng kế. Húc Vỏ bị chặn bằng Phòng thủ, Tán Che hoặc Vỏ Xoắn sẽ làm lộ điểm yếu. Hoạt ảnh hiển thị kết quả đã tính.

### Kịch bản đối thủ theo vòng

| Pet hoang | Chu kỳ lặp |
|---|---|
| **Nấm Ô** | Xòe Tán (giảm 50% đòn người chơi ở vòng kế) → Hất Bào Tử (6). |
| **Ốc Bậc Thang** | Gom Sức (0) → Quệt Vỏ (6) → Húc Vỏ (12). |
| **Cú La Bàn** | Lắng Gió (0) → Vỗ Cánh (6) → Gió Quặt (12). |

**Ví dụ.** Nấm Ô đã đánh thường hai lần, Ốc còn 26/38 HP. Vòng 3 báo Húc Vỏ. Phòng thủ khiến Nấm nhận 6 thay vì 12. Vòng 4, đánh thường gây 9 thay vì 6. Chỉ số trên phác thảo thể hiện trận này ở Lv. 1 để minh họa luật.

**Bài cân bằng bắt buộc.** Nấm Ô Lv. 2 có thể đánh thắng Cú La Bàn một mình. Đánh thường ở vòng 1, 2, 4, 5, 7, 8 và dùng Tán Che vòng 3, 6. Với HP đầy lúc xuất phát, Cú gục trước khi hành động vòng 8 và Nấm còn 18 HP.

<!-- pagebreak -->

## 06 / Pet, thuần hóa và chăm sóc

### Dữ liệu cân bằng ban đầu

| Loài | HP Lv. 1 → 2 | Đánh thường | Kỹ năng riêng Lv. 1 → 2 | Khả năng khám phá |
|---|---:|---:|---|---|
| **Bọ Đèn** · mượn | 32 | 7 | **Tia Đèn** gây 10 sát thương. | Soi dấu đầu ở Lối Rễ trong hướng dẫn. |
| **Nấm Ô** | 30 → 36 | 6 | **Tán Che** giảm 50% → 75% đòn nhận vào trong vòng. | **Che Mưa** tại luồng mưa ngược. |
| **Ốc Bậc Thang** | 38 → 44 | 7 | **Vỏ Xoắn** giảm 50%, phản 4 → 6 khi nhận đòn và vẫn còn HP. | **Dựng Bậc** ở vách có mốc. |
| **Cú La Bàn** | 36 → 42 | 8 | **Kim Xoáy** gây 12 → 15 sát thương. | **Chỉ Cổng** tại đài quan sát. |

### Thuần hóa như một cảnh tương tác

| Loài | Tín hiệu đọc được | Hành động thành công | Phản hồi khi chọn cách khác |
|---|---|---|---|
| Nấm Ô | Tán rũ xuống khi mưa cuốn ngược. | Che bằng lá. | Pet lùi vào vùng khô, làm rõ nó tìm chỗ trú. |
| Ốc Bậc Thang | Vỏ mắc giữa rễ, cuống mắt cụp khi có tiếng mạnh. | Kê thanh gỗ dưới rễ. | Pet rụt sâu hơn. Môi trường làm nổi chỗ mắc. |
| Cú La Bàn | Kim ở ngực quay mạnh cạnh mảnh quặng. | Dời mảnh quặng. | Cú quay đầu về phía quặng, hiện thêm gợi ý. |

Khung thuần hóa hiện sau khi HP đối thủ về 0. Hành động đúng đưa pet vào đội ở Lv. 1, HP đầy và Thân thiết 0. Người chơi có thể chọn Cho đi theo ngay. Lựa chọn sai cập nhật gợi ý và cho thử lại. Rời cuộc gặp thì pet quay về hành vi hoang, trận kế tiếp bắt đầu lại. Mỗi loài có một cá thể có thể gia nhập trong demo.

### Chăm sóc

Tại bàn chăm pet, chọn thành viên, **Cho ăn** dùng 1 Khẩu phần để đưa Thân thiết từ 0 lên 1. **Nâng cấp** cần Thân thiết 1 và 2 Hạt Mưa. Chỉ số mới áp dụng ngay, HP hiện tại tăng theo phần HP tối đa tăng. Bàn chăm pet có thao tác **Hồi phục đội** để hồi HP miễn phí. Thân thiết được duy trì qua các lần chơi. Lv. 2 là mốc tối đa của lát cắt này.

<!-- pagebreak -->

## 07 / Gacha, tài nguyên và lưu tiến độ

### Đài Dò Vết

Một vé từ D03 mở một cuộc săn **Cú La Bàn**. Hai kết quả chỉ khác đường dẫn đến cuộc gặp. Xác suất xuất hiện trong UI trước khi người chơi xác nhận.

| Kết quả | Tỷ lệ | Tiếp theo |
|---|---:|---|
| **Dấu mờ** | **70%** | Bản đồ khoanh Bãi Đá Chỉ Phương. Xem hai dấu để mở điểm quan sát. |
| **Dấu rõ** | **30%** | Bản đồ đánh dấu thẳng điểm quan sát. |

Luồng nút là **Dò vết ×1 → Xem dấu vết → Dấu đã hoàn thành**. Trừ vé và lưu kết quả cùng một lần trước khi hiện hoạt cảnh. Làm mới trang, thua trận hoặc rời rừng giữ nguyên chất lượng dấu và các manh mối đã nhặt. Sau khi thắng, người chơi vẫn phải giải bước thuần hóa để Cú gia nhập. Khi đã có Cú, Đài hiện lịch sử và trạng thái hoàn thành.

### Nguồn và cách dùng tài nguyên

| Tài nguyên | Nguồn đảm bảo theo đường chính | Chi tiêu |
|---|---|---|
| **Hạt Mưa** | 2 hạt, mỗi dấu Nấm Ô cấp 1, lĩnh một lần. | 2 hạt cho mỗi lần nâng Lv. 2. Có thêm 2 hạt rải ở nhánh phụ để thử nâng một pet khác. |
| **Khẩu phần** | Diệp cấp 1 lúc về trạm lần đầu, thêm 1 ở hòm tuyến phụ. | 1 bữa cho mỗi pet để đạt Thân thiết 1. |
| **Vé Dò Vết** | Diệp trao 1 sau khi nâng Nấm Ô lần đầu. | Dùng một lần cho dấu Cú La Bàn. |

### Checkpoint và phục hồi

- Lưu khi chọn nhân vật, nhận phần thưởng, xem dấu, đổi pet dẫn đường, thuần hóa, dùng tài nguyên, qua cổng hoặc mở đường tắt.
- Trạng thái trận đang diễn ra nằm trong phiên chơi. Tải lại ở điểm vào trận an toàn, bắt đầu cuộc gặp lại với HP đội ở checkpoint trước trận. Sau khi thắng, lưu kết quả và màn thuần hóa còn chờ. Tải lại ở màn này cho tiếp tục thuần hóa.
- HP của đội giữ nguyên giữa các cuộc gặp. Thua trận đưa người chơi về trạm và hồi đầy HP. Tài nguyên đã dùng, pet đã có và dấu vết đang theo dõi được giữ. Hành động **Về trạm** ở điểm cổng cho kết quả phục hồi tương tự.
- Mỗi phần thưởng có ID ghi nhận một lần. Bản lưu thiếu hoặc hỏng sẽ hiện lựa chọn lưu lại bản thô để khôi phục nếu có thể, hoặc bắt đầu phiên mới sau xác nhận. Tiến độ liên kết với trình duyệt trên thiết bị hiện tại.

<!-- pagebreak -->

## 08 / Giao diện và điều khiển

Giao diện ưu tiên để người chơi nhìn địa hình và phản ứng của pet. Bảng nhiệm vụ chỉ hiện mục tiêu đang theo dõi. Các biểu tượng luôn đi kèm tên hoặc trạng thái chữ. Giao diện hoạt động bằng chuột và bàn phím, có phụ đề, độ nhạy chuột, âm lượng và tùy chọn giảm rung camera.

| Màn hình | Bố cục, điều khiển và phản hồi |
|---|---|
| **Trang đầu** | **Tiếp tục**, **Bắt đầu**, **Cài đặt**. Tiếp tục hiện khi lưu hợp lệ. Bắt đầu mới sau khi đã có tiến độ cần xác nhận. |
| **Chọn nhà huấn luyện** | Hai thẻ Lam/Vũ, xem mô hình và lợi thế. Viền sáng theo mục đang chọn. **Bắt đầu** xác nhận. |
| **Khám phá** | Tên khu và nhiệm vụ trên trái, bản đồ nhỏ trên phải, pet đi theo dưới trái. **E** hiện cạnh mục tiêu. **M** mở bản đồ, **P** mở đội, **R** gọi/thu pet. |
| **Bản đồ và Sổ** | Dấu mờ dùng vùng khoanh, dấu rõ dùng ghim. Sổ có hình, môi trường, dấu thuần hóa, kỹ năng. Mục tiêu hiện tại có nút **Theo dõi**. |
| **Chiến đấu** | HP hai phía, Tập trung và vòng hiện tại. Khối báo ý định cạnh đối thủ. Bốn nút ở dưới màn, bấm chuột hoặc **1–4**. Nút thiếu điều kiện hiện lý do. |
| **Thuần hóa** | Góc máy gần với pet ở giữa, phía dưới là mô tả, gợi ý và ba hành động. Chọn sai giữ màn hình và bổ sung phản hồi. Thành công hiện **Cho đi theo** và **Tiếp tục**. |
| **Đội và bàn chăm pet** | Trái là danh sách và pet xem trước, phải là HP, kỹ năng, Thân thiết, chi phí và so sánh trước/sau. Các nút **Ra sân đầu tiên**, **Cho đi theo**, **Cho ăn**, **Nâng cấp** xuất hiện ở ngữ cảnh phù hợp. |
| **Đài Dò Vết** | Trái là Cú La Bàn, phải là hai kết quả và tỷ lệ. Hiện số vé, trạng thái quay, nút mở bản đồ và lịch sử một kết quả. |
| **Tạm dừng và kết demo** | **Esc** mở/đóng lớp giao diện gần nhất. Khi tạm dừng, có tiếp tục, âm thanh và về menu. Kết demo hiển thị pet đã thuần hóa và cổng Biển Treo vừa phát hiện. |

**Thứ tự nhận input.** Modal nhận input trước HUD. Khi mở modal, nhả khóa chuột. Nhấp vào cảnh hoặc nút **Quay lại điều khiển** mới xin khóa chuột. **Tab/Enter** dùng được cho các nút chính. Combat dùng đúng bộ lệnh đang hiển thị kể cả khi người chơi giữ phím.

**Hệ hình ảnh.** Xanh rừng cho bề mặt, xanh sáng cho trạng thái đồng hành, vàng hạt mưa cho hành động chính, san hô cho đòn sắp tới. Dùng các khối giao diện tối có chữ sáng. Thiết kế theo 1920×1080 và kiểm tra thêm 1280×720. Phác thảo ở trang tiếp theo dùng hình minh họa bố cục cho cảnh 3D.

<!-- pagebreak -->

## 09 / Phác thảo sáu màn hình

![Phác thảo bố cục UI](reference/dau-chan-van-gioi-demo-ui.png)

Phác thảo dùng để đặt camera, HUD, nút tương tác và thứ tự đọc. Hai mô hình huấn luyện viên cùng bốn mô hình pet sẽ có tài nguyên 3D riêng trong game.

<!-- pagebreak -->

## 10 / Kiến trúc Three.js

**Nền tảng.** Three.js dựng cảnh, ánh sáng, camera và hoạt ảnh. TypeScript quản lý luật game và dữ liệu. Vite chạy môi trường phát triển và build web tĩnh. HTML/CSS dựng HUD và menu trên canvas. Dùng một `WebGLRenderer` cho toàn phiên và kiểm tra WebGL 2 khi mở game. Các API đã đối chiếu ở phần tài liệu kỹ thuật.

| Khối | Trách nhiệm |
|---|---|
| `game/` | Trạng thái phiên, nhiệm vụ, đội, combat, thuần hóa, nuôi và gacha. Nhận lệnh và trả sự kiện. Có thể kiểm tra các luật bằng Node. |
| `world/` | Di chuyển, camera, collision, trigger, theo dấu, pet bám đường và chu kỳ nạp/gỡ cảnh. |
| `render/` | Renderer, cache GLB, ánh sáng, `AnimationMixer`, hiệu ứng, chuyển camera và phân giải. |
| `ui/` | Đọc trạng thái và sự kiện để dựng HUD, nhận input hợp lệ rồi gửi lệnh về game. |
| `data/` | Định nghĩa loài, chiêu, điểm gặp, mốc tương tác, phần thưởng và bảng dấu vết. |
| `save/` | Xác thực bản lưu, phiên bản schema, khôi phục checkpoint, xác nhận ghi tiến độ. |

**Luồng lệnh.** UI hoặc input tạo lệnh, luật game tính trạng thái kế tiếp, renderer phát hoạt ảnh từ sự kiện, UI mở lại thao tác khi một vòng kết thúc. Ví dụ, `ChooseMove("guard")` sinh sát thương đã tính và chỉ thị hiệu ứng. Clip chỉ điều phối thời điểm hiện số, HP do luật game quyết định. Có thời gian chờ tối đa để trận vẫn tiến nếu clip thiếu hoặc kết thúc sớm.

**Chế độ phiên.** `title → selection → exploration`. Từ khám phá, người chơi có thể mở menu hoặc bắt đầu `battle`. Từ combat, tách thành `taming` khi thắng, hoặc quay về trạm khi thua. Menu đội và bản đồ mở từ khám phá, đóng về đúng camera đang dùng. Trạng thái kết demo mở sau Chỉ Cổng.

### Khởi tạo project để triển khai

```bash
npm create vite@latest dau-chan-van-gioi -- --template vanilla-ts
cd dau-chan-van-gioi
npm install
npm install three
npm install -D @types/three
npm run dev
```

Khi thiết lập dự án, xác minh Node theo hướng dẫn Vite đang dùng và commit file khóa phiên bản. Build mục tiêu là thư mục `dist/` do `npm run build` tạo. Trang mở đầu cần có trạng thái đang tải, thử lại khi asset lỗi và thông báo rõ nếu trình duyệt thiếu WebGL 2.

<!-- pagebreak -->

## 11 / Triển khai cảnh 3D và tài nguyên

### Camera, va chạm và pet

- **Camera.** Dùng `PerspectiveCamera`, FOV khởi điểm 55°, khoảng cách sau lưng khoảng 4 m. Tách yaw và pitch, nội suy điểm bám bằng delta time. Giới hạn pitch và dùng `Raycaster` từ điểm bám đến camera mong muốn để rút camera lại trước tường. Mục tiêu đường hẹp là giữ nhân vật và hướng đi trong khung.
- **Di chuyển.** Dùng collider nhân vật dạng capsule và collider tĩnh đơn giản cho tường, rễ, dốc. Chạy bước mô phỏng cố định 1/60 giây, giới hạn số bước bù sau khi mất focus. Dùng đường đi đã bố trí trên địa hình và xử lý trượt theo mặt va chạm.
- **Pet đi theo.** Lưu các điểm đã đi qua ở khoảng cách tối thiểu, cập nhật vận tốc pet theo khoảng cách. Đảm bảo điểm đích nằm trên mặt đất. Dùng cùng vùng va chạm với người chơi. Tắt điều khiển pet khi rút về hoặc sang combat.
- **Điểm gặp.** Mỗi loài có marker cho pet hai phía, nhà huấn luyện, camera combat và điểm quay về. Tại marker, tạm khóa điều khiển khám phá, đổi camera khoảng 0,6 giây và bật HUD trận. Dùng hai hoặc ba góc quay đặt sẵn.
- **Cảnh.** Trạm và Rừng là hai khu nạp riêng. Tải trước các pet dùng trong chương khi qua cổng. Dùng một vòng render, cache tài nguyên dùng chung và giải phóng tài nguyên riêng của khu khi rời.

### Hướng nghệ thuật và tài nguyên

Phong cách 3D cách điệu, khối lớn, vật liệu mờ. Rừng dùng thân cây và rễ uốn làm mốc. Mưa ngược có vệt nổi lên cạnh nền tĩnh, giúp người chơi nhận ra ngay chiều chuyển động. Mỗi pet có silhouette riêng từ góc nhìn sau vai. Nấm Ô có tán lượn và thân nhím, Ốc có vỏ bậc xoắn, Cú có kim nổi trên ngực.

| Tài nguyên | Mức tối thiểu cho demo |
|---|---|
| Nhà huấn luyện | Lam và Vũ có thể dùng chung rig, khác mô hình hoặc trang phục. Clip đứng, đi, chạy và tương tác. |
| Pet | Bọ Đèn, Nấm Ô, Ốc Bậc Thang và Cú La Bàn. Clip đứng, đi, đánh, trúng đòn, chịu thua, phản ứng thuần hóa. |
| Môi trường | Hai khu 3D, bộ cây/rễ/đá tái sử dụng, cổng, mốc dấu vết, bàn chăm pet và đài quan sát. |
| Âm thanh | Ba tín hiệu dấu vết phân biệt được, mưa môi trường, bước chân, phản hồi combat và hiệu ứng gia nhập. |

Luồng asset là Blender → GLB → `GLTFLoader`. Giữ quy ước 1 đơn vị = 1 m, trục lên Y khi nhập game, đặt gốc model ở mặt đất. Tái sử dụng vật liệu, cân nhắc `InstancedMesh` cho cây và đá lặp. Ngân sách thử nghiệm: chế độ thường hướng tới 60 FPS, chế độ thấp hướng tới 30 FPS ở 720p trên máy kiểm thử đã ghi cấu hình. Hạ DPR, khoảng bóng và mật độ mưa trước khi thêm hiệu ứng.

<!-- pagebreak -->

## 12 / Dữ liệu và hợp đồng hệ thống

| Bản ghi | Trường tối thiểu |
|---|---|
| `SpeciesDef` | `id, name, hpByLevel, basicPower, skillId, fieldAbilityId, modelId, tamingId` |
| `PetInstance` | `id, speciesId, level, hp, bond, isLoan` |
| `EncounterDef` | `id, speciesId, zoneId, poseAnchors, unlockFlags, intentLoop` |
| `TraceState` | `speciesId, quality, clueIds, inspectedIds, encounterId, status` |
| `QuestState` | `completedSteps, claimedRewardIds, openedRoutes` |
| `SaveV1` | `version, trainerId, zoneId, checkpointId, inventory, pets, leadPetId, followerPetId, followerVisible, quest, trace, pendingTaming` |

**ID ổn định.** Ví dụ `nam-o`, `oc-bac-thang`, `cu-la-ban`, `rain-trail-01`, `rain-trail-02`, `reward-trace-voucher`. Tách định nghĩa loài khỏi cá thể. Thay đổi tên hiển thị hoặc đường dẫn GLB giữ nguyên ID bản lưu.

**Các lệnh chính.** `InspectClue`, `StartEncounter`, `ChooseBattleAction`, `ChooseTamingAction`, `SetFollower`, `UseFieldAbility`, `FeedPet`, `UpgradePet`, `RollTrace`, `ReturnToStation`. Mỗi lệnh kiểm tra chế độ phiên, điều kiện nhiệm vụ và tài nguyên trước khi cập nhật. Roll nhận nguồn số ngẫu nhiên truyền vào để kiểm thử hai nhánh. Dấu mờ khi đủ hai manh mối và dấu rõ khi vừa quay đều mở cùng ID điểm gặp.

**Ràng buộc của phiên.**

- Một pet đang đi theo và một pet ra sân tại mỗi thời điểm. Pet đi theo, dẫn đội hoặc đang đấu phải thuộc đội. Trả Bọ Đèn cần chọn pet thay thế hợp lệ.
- Sau khi thắng một trận có thể thuần hóa, hệ thống tạo `pendingTaming` đúng một lần. Chọn thuần hóa đúng lưu pet và xóa `pendingTaming` trong cùng lần ghi. Nếu đã thuần hóa loài đó, chặn việc sinh thêm cá thể từ cùng điểm gặp.
- Một thao tác tiêu tài nguyên ghi toàn bộ snapshot versioned vào một khóa lưu. Trừ vé đi cùng bản ghi kết quả. Trừ Hạt Mưa đi cùng level mới. Chỉ hiển thị thành công sau khi ghi thành công, khóa nút trong khi xử lý.
- Với lỗi ghi, giữ snapshot trước đó và hiện **Thử lại**. Thử lại gacha dùng cùng kết quả đã tính trong phiên, cho tới khi ghi thành công. Khi tiếp tục game, xác thực trạng thái tham chiếu, đưa HP về khoảng hợp lệ, phục hồi ở checkpoint hoặc mở màn thuần hóa còn chờ.

<!-- pagebreak -->

## 13 / Thứ tự phát triển và nghiệm thu

| Mốc triển khai | Phần cần chạy được | Điều kiện thông qua |
|---|---|---|
| **A · Chạy và khám phá** | Khung Vite/Three.js, camera sau vai, model tạm, trạm và Lối Rễ dạng khối, trigger E. | Di chuyển qua cổng, camera tránh vách, hai dấu nhận đúng hai Hạt Mưa. |
| **B · Trận và thuần hóa đầu** | Combat thuần TypeScript, HUD, góc quay tại điểm gặp, bước thuần hóa Nấm Ô. | Vòng đánh cho cùng đầu ra với cùng lệnh, thắng mới có quyền tiếp cận, Nấm Ô gia nhập đúng một lần. |
| **C · Vòng chăm sóc** | Pet đi theo, bàn chăm, nâng Lv. 2 và mở đường mưa. | Nấm bám được qua góc rễ, chỉ số đổi đúng, dùng được khả năng địa hình, tải lại giữ tiến độ. |
| **D · Cuộc săn hiếm** | Đài Dò Vết, bản đồ hai độ rõ, Cú La Bàn và đài quan sát. | Cả hai nhánh dẫn tới cùng mục tiêu, Cú có thể thắng bằng Nấm Lv. 2, kết demo mở đúng cổng. |
| **E · Hoàn thiện bản chơi thử** | Cảnh mở, asset, âm thanh, phụ đề, Ốc và lối tắt, kiểm tra Chrome/Firefox. | Một người mới hoàn tất từ đầu với chỉ dẫn trong game. Ghi thời lượng, cấu hình máy và lỗi camera/đường đi còn gặp. |

### Các ca kiểm tra cần giữ

1. Hai lựa chọn nhà huấn luyện hoàn thành cùng tuyến chính. Lam thấy dấu từ xa hơn, Vũ có thêm gợi ý. Nhận đúng tài nguyên khi nhấn E liên tục hoặc tải lại.
2. Vòng Phòng thủ trước Húc Vỏ giảm 12 xuống 6, sau đó đòn 6 tăng thành 9. Trận mẫu Cú xác nhận lịch hành động trong phần combat.
3. Nhấn đổi pet khi đội chỉ có một pet hiện lý do. Nếu pet đầu gục và còn dự bị, chọn pet mới rồi sang vòng. Mất sạch HP đưa cả đội về trạm.
4. Trận thắng mở đúng màn thuần hóa. Chọn sai phản hồi và cho thử lại. Tải lại giữa lúc đang thuần hóa giữ pet ở chế độ Chịu thua. Nhấp xác nhận hai lần tạo đúng một pet.
5. 1 Khẩu phần và 2 Hạt Mưa đủ nâng Nấm Lv. 2. Kết quả là 36 HP tối đa và Tán Che giảm 75%. Dùng hai lệnh nâng liên tiếp chỉ trừ tài nguyên một lần.
6. Ép hai kết quả gacha trong bài kiểm tra. Dò vết mờ mở sau đủ hai dấu. Dò vết rõ mở ngay. Tải lại và thua giữ nguyên dấu. Sau khi hoàn thành, dấu được ghi trong lịch sử.
7. Kiểm tra camera ở rễ cây, đổi focus tab, Esc, fallback khi mô hình lỗi và thao tác giải phóng tài nguyên qua nhiều lượt chuyển cổng.

<!-- pagebreak -->

## 14 / GitHub và tài liệu kỹ thuật

| Nguồn | Dùng ở đâu |
|---|---|
| [mrdoob/three.js](https://github.com/mrdoob/three.js) | Mã nguồn renderer và ví dụ camera, hoạt ảnh, nhập mô hình. Nguồn kỹ thuật chính của game 3D. |
| [Three.js — Skinning Blending](https://github.com/mrdoob/three.js/blob/dev/examples/webgl_animation_skinning_blending.html) | Ví dụ nhập mô hình và chuyển giữa các hoạt ảnh có rig. |
| [vitejs/vite](https://github.com/vitejs/vite) | Dự án và mẫu TypeScript cho môi trường phát triển và build. |
| [Tuxemon/Tuxemon](https://github.com/Tuxemon/Tuxemon) | Tham khảo tổ chức dữ liệu loài, encounter và nhiệm vụ của game sưu tầm sinh vật. |
| [Maruno17/godotmon-project](https://github.com/Maruno17/godotmon-project) | Tham khảo luồng thuần hóa, nâng pet và đánh theo lượt ở cấp thiết kế. |
| [gdquest-demos/godot-open-rpg](https://github.com/gdquest-demos/godot-open-rpg) | Tham khảo cách chuyển giữa bản đồ, menu, hội thoại và trận đấu. |
| [cskwork/crittermoor](https://github.com/cskwork/crittermoor) | Tham khảo cách nối đi thám hiểm, sinh vật đi theo và chiến đấu theo lượt trong game web. |

**Tài liệu chính thức**

- [Three.js — WebGLRenderer](https://threejs.org/docs/pages/WebGLRenderer.html)
- [Three.js — PerspectiveCamera](https://threejs.org/docs/pages/PerspectiveCamera.html)
- [Three.js — Raycaster](https://threejs.org/docs/pages/Raycaster.html)
- [Three.js — GLTFLoader](https://threejs.org/docs/pages/GLTFLoader.html)
- [Three.js — AnimationMixer](https://threejs.org/docs/pages/AnimationMixer.html)
- [Vite — Getting Started](https://vite.dev/guide/)

**Bàn giao.** Mốc phát triển đầu tiên là chạy từ khu trạm sang Lối Rễ, kiểm tra dấu vết và vào trận Nấm Ô bằng mô hình tạm. Sau khi vòng chơi này đạt yêu cầu, lần lượt nối chăm sóc, khả năng mở đường, cuộc săn hiếm và kết chương. Bản cốt truyện toàn game giữ vai trò định hướng cho thế giới sau demo.
