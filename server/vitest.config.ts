import { existsSync } from 'node:fs';
import { defineConfig } from 'vitest/config';

// Use the locally installed mongod when there is one, so tests don't download a copy.
const systemMongod = ['/opt/homebrew/bin/mongod', '/usr/local/bin/mongod', '/usr/bin/mongod'].find((path) => existsSync(path));

export default defineConfig({
  test: {
    environment: 'node',
    testTimeout: 20_000,
    hookTimeout: 120_000,
    // Each test file starts its own in-memory MongoDB.
    fileParallelism: false,
    env: {
      NODE_ENV: 'test',
      JWT_SECRET: 'test-secret-that-is-long-enough-for-hs256-0000',
      CLIENT_ORIGIN: 'http://localhost:5173',
      GEMINI_API_KEY: '',
      ...(systemMongod && !process.env.MONGOMS_SYSTEM_BINARY ? { MONGOMS_SYSTEM_BINARY: systemMongod } : {}),
    },
  },
});
