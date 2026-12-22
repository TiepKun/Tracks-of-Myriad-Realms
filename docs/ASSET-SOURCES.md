# Nguồn asset

| Asset trong repo | Tác giả | Nguồn trực tiếp | Giấy phép | Ghi chú về sửa đổi hoặc credit |
|---|---|---|---|---|
| src/assets/vfx/*.png (9 dải hiệu ứng, 240x30 texel) | Dự án (artist + Codex gpt-6.3-astra) | docs/art/proposals/T-107-vfx-pixel/ phương án A, sinh bằng scripts/vfx/gen-strips.py | Nội bộ dự án | Thu nhỏ ÷4 nearest từ PNG T-107 A, chia 4 khung đều (T-112) |
| src/assets/vfx/vo-xoan.png, src/assets/vfx/dung-bac-oc.png (2 dải hiệu ứng Ốc, 240x30 texel) | Dự án (artist + Codex gpt-6.3-astra) | docs/art/proposals/T-120-vfx-oc/ phương án B (Xoắn ốc tinh thể), sinh bằng scripts/vfx/gen-strips.py | Nội bộ dự án | Thu nhỏ ÷4 nearest từ PNG T-120 B (T-124) |
| src/assets/ui/icon-la-ban.png, icon-den.png, icon-so.png (3 icon HUD 16x16 texel) | Dự án (artist + Codex gpt-6.3-astra) | docs/art/proposals/T-105-trang-phuc/c-icon.png (hàng 1x), cắt bằng scripts/ui/gen-icons.py | Nội bộ dự án | Cắt ô 16x16 nguyên texel, không đổi màu (T-124) |
| Khung chuyển động (không có file ảnh: ms từng khung trong src/render/motion-defs.ts) | Dự án (artist + Codex gpt-6.3-astra) | docs/art/proposals/T-104-khung-chuyen-dong/b-khung.json phương án B (Chắc gọn) | Nội bộ dự án | Chỉ lấy thời lượng khung; tư thế dựng tay trên mô hình 3D (T-124) |
| src/assets/heroes/{nam,nu}-{non-tan-rung,trum-re-dem}.png (4 chân dung Tủ đồ, 14x22 texel, hướng trước-trái) | Dự án (artist + Codex gpt-6.3-astra) | docs/art/proposals/T-105-trang-phuc/c-{nam,nu}-{rung-mua,hang-gai}-1x.png phương án C (Đổi dáng), cắt ô đầu bằng scripts/heroes/gen-outfits.py | Nội bộ dự án | Cắt nguyên texel, không đổi màu; phóng nearest 6x bằng CSS trong Tủ đồ (T-125). Mô hình 3D của ba bộ dựng tay trong src/render/hero-models.ts theo bảng màu của sheet, không có file ảnh |
| Hoạt ảnh di chuyển (không có file ảnh: ms và khóa tư thế trong src/render/gait-defs.ts) | Dự án (artist + Codex gpt-6.3-astra) | docs/art/proposals/T-150-hoat-anh-di-chuyen/ b-khung-nguoi.json + a-khung-pet.json, phương án C (T-151: người theo B, pet theo A) | Nội bộ dự án | Chỉ lấy thời lượng khung và khóa tư thế từ build_nguoi.py/build_pet.py, dựng trên mô hình 3D (T-152); không nhập PNG/GIF |
| - | - | - | - | Thêm một dòng khi nhập file. |

Nguồn mẫu đã chọn cho prototype: [Kenney Nature Kit](https://kenney.nl/assets/nature-kit), [Quaternius Ultimate Monsters](https://quaternius.com/packs/ultimatemonsters.html). Khi nhập, đối chiếu giấy phép của đúng pack và giữ ghi chú nguồn. Thiết kế pet chính nằm trong GAME-BRIEF.

Công cụ và tài liệu: [glTF Transform](https://github.com/donmccurdy/glTF-Transform), [GLTFLoader](https://threejs.org/docs/pages/GLTFLoader.html), [InstancedMesh](https://threejs.org/docs/pages/InstancedMesh.html).
