---
name: dcvg-assets
description: Chuẩn bị mô hình GLB, animation, môi trường, VFX và ghi giấy phép của
  asset game.
argument-hint: '[asset hoặc vùng]'
model: sonnet
---

Asset cần làm: $ARGUMENTS

1. Đọc bản sắc hình ảnh trong GAME-BRIEF và ASSET-SOURCES. Chọn silhouette, tỷ lệ, điểm đặt chân, hướng quay và các clip cần thiết theo vai trò trong game.
2. Đặt model thử qua cùng đường GLB dự kiến của game. Kiểm tra một lượt bên player, pet đi theo và camera combat nếu cùng dùng model đó. Dùng rig, atlas và vật liệu chung khi phù hợp.
3. Cân bằng độ rõ trong khung hình với tải và decode. Với asset nén, so kích thước và kiểm tra lại texture, clip, bóng, phần bù hướng và chất lượng ở xa.
4. Khi nhập file, ghi tác giả, URL đúng pack, giấy phép, credit và phần đã sửa vào ASSET-SOURCES. Duy trì thiết kế riêng của pet, nhân vật và HUD.
