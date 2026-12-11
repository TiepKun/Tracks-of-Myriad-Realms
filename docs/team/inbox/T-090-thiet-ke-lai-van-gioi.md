# T-090 · Yêu cầu thiết kế lại: thu phục pet thế giới mở + dungeon

Người gửi: người dùng (qua project chat, 2026-12-11). Người nhận: **PM (phiên chính Claude Code, Opus 5.5, effort high)**.
PM tự quyết cấu trúc, phạm vi và thiết kế. Chỉ những lựa chọn đổi mục tiêu hoặc không đảo ngược được mới hỏi người dùng.

## Yêu cầu gốc của người dùng (giữ nguyên)

> https://pixelart-leaf.itch.io/25d-topdown-monster-character-asset-pack1
> https://gitass.com/?product=6065&lang=en
> https://stock.adobe.com/vn/search?k=pixel+monster
> https://pixelsurvivalgame.fandom.com/wiki/Monsters
> https://github.com/andyleeboo/pixel-monsters/blob/main/README.md
> https://www.game.guide/anime-pixel-legends/pets
> https://pixel-lineage.fandom.com/wiki/Pets
>
> Dựa trên các git và hình pixel của pet và monster này xây dựng lại cốt truyện: Ngoài như palworld thu phục thú ở thế giới mở, còn đi vào các dungeon đánh nhau với quái và boss bằng những con pet của mình. Dựa trên đây dựng lại cả map: https://www.gameassetdeals.com/asset/277169/the-border-world-isometric-2-5d-pixel-art
>
> Map ở thế giới chính mang màu tươi sáng, trong lành như tiên giới, linh giới, dị giới, bản giới, địa giới, .... có thể đề xuất thêm.
>
> Và map dungeon mang màu tím, đen, màu trầm tối, gai góc.
>
> Hãy đề xuất thiết kế lại

Người dùng nói thêm: để Claude Code Opus 5.5 high làm PM quyết định cấu trúc và thiết kế.

## Ưu tiên đã chốt cần giữ

- Overworld (các giới sáng): tươi sáng, trong lành, rực rỡ kiểu anime fantasy; **không lấy xanh dương làm chủ đạo** (PET-GUIDE mục 3). Các giới người dùng nêu: Tiên Giới, Linh Giới, Dị Giới, Bản Giới, Địa Giới; PM được đề xuất thêm.
- Dungeon: tím, đen, trầm tối, gai góc.
- Các link chỉ là tham khảo phong cách và cơ chế. Dùng nhân vật, pet, môi trường và UI nguyên bản; không chép nhân vật/hình của game hay pack nào. Repo public: không commit file của pack trả phí hoặc cấm phân phối lại (pack pixelart-leaf cấm phân phối lại; The Border World là pack Unity, chưa rõ điều khoản).
- Giữ các luật trong CLAUDE.md trừ khi PM đề xuất đổi và người dùng duyệt: một pet đi theo ngoài trận, ba ô trận trái/giữa/phải, thắng mới thuần hóa, vé gacha chỉ sinh dấu vết, luật/bản lưu độc lập engine. Không dựng lục địa/giới thứ hai trước khi xong M5.
- **Mọi lựa chọn thiết kế trả về dạng đề xuất kèm ảnh để duyệt**: artist trình `docs/art/proposals/<ID>-*/proposal.json` (2–3 phương án, ảnh PNG/SVG), PM `publish.sh`, rồi `wait.sh`. Câu hỏi không phải hình ảnh dùng `scripts/approvals/ask.sh` (3 phương án, có đề xuất) rồi `wait.sh`. Người dùng chỉ trả lời bằng cách bấm chọn.

## Việc PM cần làm

1. Đọc yêu cầu, các link tham khảo, GAME-BRIEF, GDD-NARRATIVE, PROGRESS. Quyết định có dừng/đổi thứ tự M4–M5 hay không.
2. Viết đề xuất thiết kế lại: cốt truyện, cấu trúc map (các giới sáng + dungeon), vòng chơi thu phục ở thế giới mở, vòng chơi dungeon (quái, boss, phần thưởng), thay đổi luật combat nếu cần, hướng hình ảnh (có chuyển sang pixel 2.5D/isometric hay không) và ảnh hưởng tới code đã có.
3. Giao `artist` vẽ concept theo tầng (bản đồ thế giới, bảng màu các giới, mood dungeon, quái/boss) và trình đề xuất để người dùng duyệt.
4. Những điểm đổi hướng lớn (ví dụ đổi hướng render, thêm giới, cấu trúc dungeon) hỏi người dùng bằng `ask.sh` kèm ảnh.
5. Ghi việc vào `docs/TODO.md`, cập nhật PROGRESS, publish dashboard.

## Bản nháp tham khảo (không bắt buộc)

Một phiên Claude trên web đã viết bản nháp trước khi người dùng giao việc cho PM: https://claude.ai/artifact/X69wgSpGaZzm9Dn9jV8jNY (giới sáng dạng đảo nổi, "Gai Hư"/"Hang Gai", Chúa Gai). PM có thể dùng, sửa hoặc bỏ toàn bộ.
