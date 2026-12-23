# T-138: GIF trận Hang Rễ Gai (chụp từ game thật)

Quay bằng Playwright (`recordVideo` 1280x720) trên bản production, bản lưu cấy sẵn như e2e T-138. Không có hậu kỳ chỉnh sửa hình, chỉ cắt đoạn và đổi sang GIF 640 px, 12 fps.

| Cảnh | GIF | Bảng khung | Cho thấy gì |
|---|---|---|---|
| `chon-o-dich` | `chon-o-dich.gif` (74 khung) | `chon-o-dich-khung.png` | Hành Lang Gai, ba Bọ Đèn/Nấm Nhiễm Gai. Bấm 1 (Đánh thường), vòng sáng chọn ô địch, ←/→ đổi giữa Trái, Giữa, Phải (thẻ địch viền sáng), Enter chốt ô, thẻ pet ghi lệnh kèm ô. |
| `dien-rong-o-gai` | `dien-rong-o-gai.gif` (51 khung) | `dien-rong-o-gai-khung.png` | Chốt vòng 1; địch tung đòn diện rộng (Quét Sáng Gai, thẻ ta bị nhắm), "Khắc hệ!", Ô Gai mọc trên ô ta (nhãn "Ô Gai · còn 2 vòng" trên thẻ Cú và Ốc). |
| `boss-vo-giap` | `boss-vo-giap.gif` (90 khung) | `boss-vo-giap-khung.png` | Lòng Rễ, Mẹ Rễ Ngược: Nấm Ô khắc hệ ("Khắc hệ!", Giáp Gai 2/2 xuống 1/2), vòng 4 giáp 0/2, chữ nổi "Khắc hệ! Vỡ giáp!", thẻ ý định "Choáng - không làm gì" và "Địch lộ điểm yếu x1,5" (khung 66 đến 78). |
| `boss-doi-giai-doan` | `boss-doi-giai-doan.gif` (72 khung) | `boss-doi-giai-doan-khung.png` | Boss còn 121/250 HP: chữ nổi "Khắc hệ! Giai đoạn 2!" (khung 34 đến 44), Giáp Gai hồi 2/2, ý định đổi thành "Quét Rễ - 4 sát thương mỗi ô (40%) -> cả hàng". |

Bảng khung: 16 khung chọn đều, ghi "khung i/n" theo số thứ tự trong GIF.

## Dựng lại

Spec quay: `tests/e2e/t138-gif.e2e.ts` (bị bỏ qua nếu không có `DCVG_CAPTURE=1`). Video tạm để ngoài repo, không commit.

```
mkdir -p "$TMPDIR/t138"
DCVG_CAPTURE=1 DCVG_CAPTURE_DIR="$TMPDIR/t138" DCVG_PORT=4185 npx playwright test tests/e2e/t138-gif.e2e.ts
# marks.json và boss-events.json (mili giây từ đầu video) cho biết đoạn cần cắt
ffmpeg -ss <bắt đầu> -t <dài> -i raw-<cảnh>/*.webm \
  -vf "fps=12,scale=640:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle" \
  -loop 0 <cảnh>.gif
```

Đoạn cắt đã dùng (giây trong video): chon-o-dich 3.6 +6.2; dien-rong-o-gai 2.9 +4.2; boss-vo-giap 4.0 +7.5; boss-doi-giai-doan 16.8 +6.0 (hai cảnh boss cùng một video).

## Lưu ý khi quay

- Cảnh boss chờ 1,8 giây giữa các vòng (nhịp người chơi). Chốt vòng nhanh hơn thì chữ nổi mới ("Khắc hệ! Vỡ giáp!") đè lên chữ cũ đang mờ dần ở cùng thẻ địch và chỉ hiện mờ khoảng 0,16 giây (animation `dcb-callout` không chạy lại khi chỉ đổi nội dung). Không ảnh hưởng người chơi thường, đã báo PM.
