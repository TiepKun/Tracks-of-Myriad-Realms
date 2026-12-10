import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import {viteSingleFile} from 'vite-plugin-singlefile';

// Một file HTML tự chứa để đăng thành artifact (không có file phụ).
export default defineConfig({
  plugins: [react(), viteSingleFile()],
  build: {assetsInlineLimit: 100_000_000, chunkSizeWarningLimit: 100_000},
});
