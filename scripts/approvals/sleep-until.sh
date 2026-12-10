#!/usr/bin/env bash
# Ngủ tới một mốc Unix (giờ reset mức dùng), rồi thoát 0. Chạy nền để PM được báo khi xong.
# Cách dùng: scripts/approvals/sleep-until.sh <unix-giây>
set -euo pipefail
until="${1:?thiếu mốc}"
while [ "$(date +%s)" -lt "$until" ]; do sleep 60; done
echo "Đã tới giờ reset ($(date '+%H:%M %d/%m')). Làm tiếp."
