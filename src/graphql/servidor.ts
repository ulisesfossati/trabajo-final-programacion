import fs from 'fs';
import path from 'path';
import { ApolloServer } from '@apollo/server';

import type { Contexto } from './contexto';
import { armarResolvers } from './resolvers';
import { formatearError, pluginsDeSeguridad, reglasDeValidacion } from './seguridad';

/** El esquema de producción y, sólo con NODE_ENV=test, resetear y sembrar. */
export function leerEsquema(entorno = process.env.NODE_ENV): string[] {
  const archivos = entorno === 'test' ? ['schema.graphql', 'schema.test.graphql'] : ['schema.graphql'];
  return archivos.map((archivo) => fs.readFileSync(path.join(__dirname, archivo), 'utf8'));
}

/** Se usa en app.ts y en los tests de resolvers (executeOperation). */
export function crearServidor(entorno = process.env.NODE_ENV): ApolloServer<Contexto> {
  return new ApolloServer<Contexto>({
    typeDefs: leerEsquema(entorno),
    resolvers: armarResolvers(entorno),
    csrfPrevention: true,
    validationRules: reglasDeValidacion,
    plugins: pluginsDeSeguridad,
    formatError: formatearError,
  });
}
