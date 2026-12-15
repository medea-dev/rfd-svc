import { defineConfig } from 'drizzle-kit';

// only used for `drizzle-kit generate` / `check`. migrations are applied to D1
// by the cf cli (see apps/api `db:migrate`), not by drizzle-kit.
export default defineConfig({
  dialect: 'sqlite',
  schema: './src/schema/index.ts',
  out: './migrations',
  casing: 'snake_case',
});
