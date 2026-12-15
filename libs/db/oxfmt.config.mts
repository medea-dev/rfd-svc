import { defineConfig } from 'oxfmt';
import config from '../../oxfmt.config.mts';

export default defineConfig({
  ...config,
  // drizzle-kit owns these
  ignorePatterns: ['migrations/**'],
});
