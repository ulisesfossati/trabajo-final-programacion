import { defineConfig, devices } from '@playwright/test';

import { CLAVE_BARISTA, CLAVE_CLIENTE } from './tests/e2e/ayudas';

const PUERTO = 3100;

/**
 * Los E2E levantan su propio servidor con NODE_ENV=test: así existen resetear
 * y sembrar, y sin DB_HOST la base es la de memoria (PGlite). La de Docker no
 * se toca. DB_USER y DB_PASSWORD no se usan, pero config.ts los exige.
 */
export default defineConfig({
  testDir: 'tests/e2e',
  // Los recorridos comparten la base: uno a la vez.
  workers: 1,
  fullyParallel: false,
  use: {
    ...devices['Desktop Chrome'],
    baseURL: `http://localhost:${PUERTO}`,
  },
  webServer: {
    command: 'node --import tsx src/server.ts',
    url: `http://localhost:${PUERTO}/api/salud`,
    reuseExistingServer: false,
    env: {
      NODE_ENV: 'test',
      PORT: String(PUERTO),
      DB_HOST: '',
      DB_USER: 'e2e',
      DB_PASSWORD: 'e2e',
      CLAVE_BARISTA,
      CLAVE_CLIENTE,
    },
  },
});
