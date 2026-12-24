#!/usr/bin/env bash
# T-163. Dựng lại toàn bộ hình pixel của trận 1v1 vào src/assets/duel-px và src/assets/fonts.
# Cần: node + playwright, python3 với numpy, numba, Pillow, fonttools, brotli.
# Chạy: scripts/duel/pixel/dung.sh pet|nen|hud|chu   (chu cần FONT_VT323=<thư mục files của gói npm @fontsource/vt323>)
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$here/../../.." && pwd)"
ref="$root/docs/art/proposals/T-157-tran-1v1/vong-3"
out="$root/src/assets/duel-px"
work="$(mktemp -d)"
trap 'rm -r "$work"' EXIT
cp "$here"/*.py "$here"/*.npz "$here"/*.npy "$work"
cp "$ref/anh-C.png" "$work/tran.png"
cp "$ref/nen.png" "$work/bg.png"
mkdir "$work/v"
cd "$work"
case "${1:-}" in
  pet)
    # Số sau mỗi pet: texel cho một đơn vị vẽ; đổi số này là đổi cỡ pet trên sân.
    NODE_PATH="$root/node_modules" node "$here/rast.cjs" '{"nam-o/sau":0.18,"bo-den/sau":0.185,"oc-bac-thang/sau":0.185,"nam-o/truoc":0.12,"oc-bac-thang/truoc":0.12,"cu-la-ban/truoc":0.125,"loi-gai/truoc":0.125,"me-re-nguoc/truoc":0.135,"bo-den/truoc#mat":0.042}'
    python3 atlas.py "$out" ;;
  nen) python3 ext.py; python3 fin.py; cp nen-ngoai.png nen-hang.png "$out/" ;;
  hud) python3 hud.py "$out" ;;
  chu) python3 font.py "$root/src/assets/fonts" "$FONT_VT323" ;;
  *) echo "pet | nen | hud | chu"; exit 1 ;;
esac
