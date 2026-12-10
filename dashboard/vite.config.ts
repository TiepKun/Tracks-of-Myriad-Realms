import {defineConfig, type Plugin} from 'vite';
import react from '@vitejs/plugin-react';
import {viteSingleFile} from 'vite-plugin-singlefile';

// Thư viện có ký tự U+FFFD trong chuỗi; trang artifact từ chối ký tự này, nên đổi thành �.
const escapeReplacementChar = (): Plugin => ({
  name: 'escape-fffd',
  enforce: 'post',
  generateBundle(_, bundle) {
    for (const f of Object.values(bundle)) {
      if (f.type === 'asset' && typeof f.source === 'string') f.source = f.source.replaceAll('�', '\\uFFFD');
      if (f.type === 'chunk') f.code = f.code.replaceAll('�', '\\uFFFD');
    }
  },
});

// Một file HTML tự chứa để đăng thành artifact (không có file phụ).
export default defineConfig({
  plugins: [react(), viteSingleFile(), escapeReplacementChar()],
  build: {assetsInlineLimit: 100_000_000, chunkSizeWarningLimit: 100_000},
});
