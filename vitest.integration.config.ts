import { defineConfig } from 'vitest/config';
import path from 'node:path';

const testDatabaseUrl =
  process.env.TEST_DATABASE_URL ??
  'postgresql://postgres:postgres@127.0.0.1:54329/bx_boutique_test';

// Estos tests vacían tablas: se niegan a correr contra cualquier base que no sea local.
const { hostname } = new URL(testDatabaseUrl);
if (!['127.0.0.1', 'localhost'].includes(hostname)) {
  throw new Error(`TEST_DATABASE_URL debe ser local. Host recibido: ${hostname}`);
}

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['src/**/*.integration.test.ts'],
    globalSetup: ['./src/test/integration-global-setup.ts'],
    fileParallelism: false, // Todos los archivos comparten la misma base
    // 'production' habilita un pool de 10 conexiones: sin eso no habría concurrencia real.
    env: { DATABASE_URL: testDatabaseUrl, NODE_ENV: 'production' },
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      'server-only': path.resolve(__dirname, './node_modules/server-only/empty.js'),
    },
  },
});
