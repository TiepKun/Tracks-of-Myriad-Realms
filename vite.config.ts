import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

// T-153. Các trang .html của bản production, liệt kê rõ: game (index.html) và trang dev phòng mẫu pixel 2D.
// Trang mới (ví dụ thu-tran.html khi gộp nhánh trận) phải thêm vào đây; file .html lạc ở gốc không tự lên bản phát hành.
const PAGES = ['index', 'phong-mau'] as const;
const pages = Object.fromEntries(PAGES.map((name) => [name, fileURLToPath(new URL(`${name}.html`, import.meta.url))]));

export default defineConfig({
  build: { rolldownOptions: { input: pages } },
});
