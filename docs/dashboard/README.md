# Dashboard của đội

Thư mục này là nguồn dữ liệu cho bảng điều hành trong dự án Claude app. Người dùng xem và duyệt thiết kế ở đó; code vẫn chạy ở máy.

| File | Ai ghi | Nội dung |
|---|---|---|
| `activity/<YYYY-MM>.jsonl` | Hook `.claude/hooks/log_activity.py`, tự động | Mỗi lệnh Bash, mỗi lần PM giao subagent, mỗi file được sửa, subagent bắt đầu và xong. Ghi model (`agent`), giờ, lệnh (đã che chuỗi giống khóa/token). Khi một lượt (Stop) hay subagent (SubagentStop) kết thúc, hook cộng token trong transcript và ghi dòng `{"ev":"usage","agent","model","in","out","cw","cr","n"}` (vào, ra, ghi cache, đọc cache, số lượt gọi). Vị trí đã đọc ở `.claude/usage-state.json` (không commit). |
| `codex.tsv` | `scripts/codex/run.sh`, tự động | Mỗi lần gọi Codex: giờ, việc, tầng, model, đề bài, mã thoát, token vào / vào từ cache / ra (từ `turn.completed` của `codex exec --json`; sự kiện đầy đủ ở `.codex-tasks/`). |
| `prices.json` | Người, khi giá đổi | Giá USD/1 triệu token để dashboard ước tính chi phí theo giá API. Tầng Codex để `null` đến khi điền giá; khi đó chỉ đếm token. |

Dashboard còn đọc: `docs/TODO.md` (việc theo model), `docs/art/proposals/*/proposal.json` (ảnh chờ duyệt), `docs/art/CHOSEN.md`, `docs/art/PET-GUIDE.md`.

## Đẩy lên

```bash
scripts/dashboard/publish.sh            # commit riêng file dashboard, TODO, PROGRESS, docs/art rồi push
scripts/dashboard/publish.sh --dry-run  # xem trước
```

PM chạy lệnh này cuối mỗi đợt và ngay sau khi artist trình đề xuất mới. Script không commit code hay file khác đang sửa dở.

## Trang dashboard

Trang dựng bằng [Astryx](https://github.com/meta/astryx) + React + Recharts trong thư mục `dashboard/`, ra một file HTML tự chứa. `scripts/dashboard/build.mjs` gom dữ liệu repo vào `dashboard/src/data.json` (không commit). Khi chưa có nhật ký thật, biểu đồ dùng số liệu mẫu và trang ghi rõ điều đó.

```bash
cd dashboard && npm ci && npm run build && open dist/index.html
```

Theme `dashboard/src/theme.ts`: sáng, tươi, ấm; màu họ model đã kiểm khả năng phân biệt cho người mù màu. Đội ở máy không cần dựng trang; lượt cập nhật hằng giờ trong Claude app làm việc này.

## Lưu ý

Repo đang public: ai cũng đọc được nhật ký lệnh. Hook che các mẫu khóa phổ biến (`sk-…`, `ghp_…`, `*_KEY=`, `--token …`), nhưng đừng gõ bí mật thẳng vào lệnh.
