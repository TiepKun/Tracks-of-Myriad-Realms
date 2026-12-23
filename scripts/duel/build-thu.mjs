// T-159. Dựng trang thử trận 1v1 thành thư mục tĩnh chạy được ở đường dẫn bất kỳ.
// Chạy: node scripts/duel/build-thu.mjs <thư mục ra>
import { build } from 'vite';
import { renameSync } from 'node:fs';
import { join, resolve } from 'node:path';

const outDir = resolve(process.argv[2] ?? 'dist-thu');
await build({ base: './', build: { outDir, emptyOutDir: true, rolldownOptions: { input: 'thu-tran.html' } } });
renameSync(join(outDir, 'thu-tran.html'), join(outDir, 'index.html'));
