# T-161 · Cảnh trận mẫu pixel (vòng 3)

Người dùng chọn hướng pixel **C · Nét nhất** (480×270) ngày 2026-12-24. Cảnh mẫu này dựng từ ảnh C (`anh-C.png`, do Codex vẽ cho dự án): Cú La Bàn vẽ lại thành quay hẳn lưng, Bọ Đèn tách nền, nền vẽ bù chỗ bị pet và bảng che (`nen.png`), chiêu và bảng vẽ mới trên cùng bảng 40 màu.

- Khác ảnh C: bỏ nút Túi và Chạy (chưa có luật), Tập trung là vạch trong bảng pet ta như luật hiện có.
- Chạy lại: đặt `anh-C.png` tên `tran.png` cùng thư mục làm việc, rồi `seg.py`, `inp.py`, `floor.py`, `owl.py`, `scene.py <thư mục khung> 0 1`. Cần numpy, numba, Pillow. Chữ: VT323 (OFL 1.1, gói `@fontsource/vt323`, giải nén ở /tmp/pf/vt323).
- Đây là bản mẫu hình ảnh, chưa nối vào game.
