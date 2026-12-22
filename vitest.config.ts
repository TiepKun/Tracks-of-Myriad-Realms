import { configDefaults, defineConfig } from 'vitest/config';

// Bỏ qua worktree của agent trong .claude/: test cũ ở đó không phải test của cây này.
export default defineConfig({
  test: { exclude: [...configDefaults.exclude, '.claude/**', 'tests/e2e/**'] },
});
