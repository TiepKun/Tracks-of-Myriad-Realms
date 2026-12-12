# Nguồn asset

| Asset trong repo | Tác giả | Nguồn trực tiếp | Giấy phép | Ghi chú về sửa đổi hoặc credit |
|---|---|---|---|---|
| src/assets/vfx/*.png (9 dải hiệu ứng, 240x30 texel) | Dự án (artist + Codex gpt-6.3-astra) | docs/art/proposals/T-107-vfx-pixel/ phương án A, sinh bằng scripts/vfx/gen-strips.py | Nội bộ dự án | Thu nhỏ ÷4 nearest từ PNG T-107 A, chia 4 khung đều (T-112) |
| - | - | - | - | Thêm một dòng khi nhập file. |

Nguồn mẫu đã chọn cho prototype: [Kenney Nature Kit](https://kenney.nl/assets/nature-kit), [Quaternius Ultimate Monsters](https://quaternius.com/packs/ultimatemonsters.html). Khi nhập, đối chiếu giấy phép của đúng pack và giữ ghi chú nguồn. Thiết kế pet chính nằm trong GAME-BRIEF.

Công cụ và tài liệu: [glTF Transform](https://github.com/donmccurdy/glTF-Transform), [GLTFLoader](https://threejs.org/docs/pages/GLTFLoader.html), [InstancedMesh](https://threejs.org/docs/pages/InstancedMesh.html).
