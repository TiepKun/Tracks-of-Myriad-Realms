import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

// T-153. Các trang .html của bản production, liệt kê rõ: game (index.html) và hai trang dev: phòng mẫu pixel 2D, thử trận 1v1.
// Trang mới phải thêm vào đây; file .html lạc ở gốc không tự lên bản phát hành.
const PAGES = ['index', 'phong-mau', 'thu-tran'] as const;
const pages = Object.fromEntries(PAGES.map((name) => [name, fileURLToPath(new URL(`${name}.html`, import.meta.url))]));

export default defineConfig({
  build: { rolldownOptions: { input: pages } },
});
