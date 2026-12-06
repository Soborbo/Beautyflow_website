import { defineConfig } from 'vitest/config';

// A weboldal saját tesztjei (test/). A tracking-kit tesztjei külön futnak: `vitest run --root tracking-kit`.
export default defineConfig({ test: { include: ['test/**/*.test.ts'] } });
