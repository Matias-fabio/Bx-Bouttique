import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    exclude: ['**/node_modules/**', '**/.next/**', '**/*.integration.test.ts'],
    // Se define antes de que lib/env lea .env.local: un test unitario nunca debe
    // poder conectarse a la base real.
    env: { DATABASE_URL: 'postgresql://unit:unit@127.0.0.1:1/unit_tests_sin_db' },
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      // Fuera de React Server Components el paquete 'server-only' lanza una excepción.
      'server-only': path.resolve(__dirname, './node_modules/server-only/empty.js'),
    },
  },
});
