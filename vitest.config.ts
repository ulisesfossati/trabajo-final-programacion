import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Apollo carga graphql con require (CommonJS). Sin el alias, el código de los
  // tests y de src/ recibiría la copia ESM: dos copias de graphql no se
  // reconocen entre sí ("Cannot use GraphQLObjectType from another module").
  resolve: {
    alias: [{ find: /^graphql$/, replacement: 'graphql/index.js' }],
  },
  test: {
    // Los tests del TP4 (tests/*.test.ts) usan node:test y se corren aparte.
    include: [
      'tests/unitarios/**/*.test.ts',
      'tests/graphql/**/*.test.ts',
      'tests/seguridad-graphql/**/*.test.ts',
    ],
    // El contenedor corre con NODE_ENV=development: sin esto no existirían
    // resetear ni sembrar.
    env: { NODE_ENV: 'test' },
    // Los tests de integración comparten la base de Docker, igual que los del TP4.
    fileParallelism: false,
  },
});
