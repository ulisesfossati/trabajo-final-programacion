import * as entornoTest from '../../services/entorno-test.service';
import type { Resolvers } from '../tipos.generados';

/** Sólo entra al mapa con NODE_ENV=test (ver index.ts). */
export const resolversDeEntornoTest: Resolvers = {
  Mutation: {
    resetear: () => entornoTest.resetear(),
    sembrar: () => entornoTest.sembrar(),
  },
};
