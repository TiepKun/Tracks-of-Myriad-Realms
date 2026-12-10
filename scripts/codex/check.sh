#!/usr/bin/env bash
# Kiểm tra mọi tầng trong tiers.conf, và (tùy chọn) thử thêm tên model khác:
#   scripts/codex/check.sh                 # kiểm các tầng đã khai báo
#   scripts/codex/check.sh tên1 tên2 ...   # thử thêm tên model để biết tài khoản có hay không
set -uo pipefail
root="$(git rev-parse --show-toplevel)"
command -v codex >/dev/null || { echo "Không tìm thấy lệnh codex trong PATH"; exit 1; }
codex --version

try() {
  printf '%-8s %-26s ' "$1" "$2"
  if out="$(codex exec -C "$root" -m "$2" -s read-only "Chỉ trả lời đúng một chữ: OK" < /dev/null 2>&1)"; then
    echo "chạy được"
  else
    echo "LỖI: $(printf '%s' "$out" | tail -n 2 | tr '\n' ' ')"
  fi
}

"$root/scripts/codex/run.sh" --list | while read -r tier model _; do try "$tier" "$model"; done
for extra in "$@"; do try "(thử)" "$extra"; done

echo
echo "Tên nào LỖI: sửa trong scripts/codex/tiers.conf."
echo "Xem toàn bộ model tài khoản có: mở 'codex' rồi gõ /model."
