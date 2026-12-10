#!/usr/bin/env bash
# Kiểm tra từng tên model trong models.env có được Codex chấp nhận không.
set -uo pipefail
root="$(git rev-parse --show-toplevel)"
# shellcheck source=/dev/null
. "$root/scripts/codex/models.env"
command -v codex >/dev/null || { echo "Không tìm thấy lệnh codex trong PATH"; exit 1; }
codex --version
for pair in "dot:$CODEX_MODEL_DOT" "sol61:$CODEX_MODEL_SOL61" "sol62:$CODEX_MODEL_SOL62" "astra:$CODEX_MODEL_ASTRA"; do
  tier="${pair%%:*}"; model="${pair#*:}"
  printf '%-6s %-24s ' "$tier" "$model"
  if out="$(codex exec -C "$root" -m "$model" -s read-only "Chỉ trả lời đúng một chữ: OK" < /dev/null 2>&1)"; then
    echo "chạy được"
  else
    echo "LỖI: $(printf '%s' "$out" | tail -n 2 | tr '\n' ' ')"
  fi
done
echo "Tên nào lỗi: sửa trong scripts/codex/models.env."
