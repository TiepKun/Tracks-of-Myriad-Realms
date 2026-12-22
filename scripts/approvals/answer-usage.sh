#!/usr/bin/env bash
# Ghi lựa chọn của người dùng khi usage_guard.py dừng ở 95%.
# Chỉ chạy SAU KHI người dùng đã trả lời trong chat; không tự chọn thay.
# Cách dùng: scripts/approvals/answer-usage.sh <khóa hook in ra> <chay-het|tam-dung>
set -euo pipefail
root="$(git rev-parse --show-toplevel)"
key="${1:?thiếu khóa}"; option="${2:?thiếu lựa chọn}"
case "$key" in *[!A-Za-z0-9._-]*) echo "Khóa chỉ gồm chữ, số, . _ -" >&2; exit 2 ;; esac
case "$option" in chay-het|tam-dung) ;; *) echo "Lựa chọn phải là chay-het hoặc tam-dung" >&2; exit 2 ;; esac
mkdir -p "$root/.claude/approvals"
printf '{"key":"%s","option":"%s","at":"%s"}\n' "$key" "$option" "$(date +%Y-%m-%dT%H:%M:%S%z)" > "$root/.claude/approvals/$key.json"
echo "Đã ghi $key: $option"
