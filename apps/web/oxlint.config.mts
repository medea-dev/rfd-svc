import { defineConfig } from 'oxlint';
import config from '../../oxlint.config.mts';

export default defineConfig({
  ...config,
  ignorePatterns: ['src/components/ui/*.tsx'],
});
