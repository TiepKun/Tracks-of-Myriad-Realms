import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

// T-153. Dựng mọi trang .html ở gốc repo: game (index.html) và các trang dev như phong-mau.html (phòng mẫu pixel 2D).
// Trang .html mới ở gốc tự vào bản production, không cần sửa file này.
const root = fileURLToPath(new URL('.', import.meta.url));
const pages = Object.fromEntries(
  readdirSync(root)
    .filter((f) => f.endsWith('.html'))
    .map((f) => [f.replace(/\.html$/, ''), fileURLToPath(new URL(f, import.meta.url))]),
);

export default defineConfig({
  build: { rolldownOptions: { input: pages } },
});
