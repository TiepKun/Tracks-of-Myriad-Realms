# Test luật

- Đặt tên: `tests/<module>.test.ts` (ví dụ `rng.test.ts`, `combat-swap.test.ts`). `describe` và `it` viết tiếng Việt, mô tả hành vi.
- Fixture dữ liệu ở `tests/fixtures/` (`species.ts`: Nấm Ô, Bọ Đèn, Cú La Bàn, kỹ năng, ý định). Kiểu tạm ở `fixtures/types.ts`, thay bằng import từ `src/core` khi kiểu thật có.
- Helper ở `tests/helpers/`: `makePet(speciesId, level, overrides?)` (uid ổn định, gọi `resetPetUids()` trong `beforeEach`), `fixedRng(...values)`.
- Test luật không dùng `Math.random`; truyền `fixedRng` hoặc `SeededRng`.
- Chạy một file: `npx vitest run tests/fixtures.test.ts`
- Chạy tất cả kiểm: `npm run check` (typecheck cả test, test, build).
