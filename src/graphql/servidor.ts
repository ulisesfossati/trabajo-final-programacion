import fs from 'fs';
import path from 'path';
import { ApolloServer, type ApolloServerOptions } from '@apollo/server';
import { ApolloServerPluginLandingPageDisabled } from '@apollo/server/plugin/disabled';
import type { Contexto } from './contexto';
import { armarResolvers } from './resolvers';
import { formatearError, pluginsDeSeguridad, reglasDeValidacion } from './seguridad';

/** El esquema de producción y, sólo con NODE_ENV=test, resetear y sembrar. */
export function leerEsquema(entorno = process.env.NODE_ENV): string[] {
  const archivos = entorno === 'test' ? ['schema.graphql', 'schema.test.graphql'] : ['schema.graphql'];
  return archivos.map((archivo) => fs.readFileSync(path.join(__dirname, archivo), 'utf8'));
}

/** Las opciones de Apollo, separadas para que un test pueda leerlas. */
export function opcionesDeApollo(entorno = process.env.NODE_ENV): ApolloServerOptions<Contexto> {
  return {
    typeDefs: leerEsquema(entorno),
    resolvers: armarResolvers(entorno),
    csrfPrevention: true,
    // Falla 25: introspección deshabilitada en producción.
    introspection: entorno !== 'production',
    // Falla 29: es el valor por defecto de Apollo 4, pero se escribe para que
    // activarlo "para probar" sea un cambio visible y lo detecte un test.
    allowBatchedHttpRequests: false,
    validationRules: reglasDeValidacion,
    // F1: deshabilita Apollo Sandbox / Playground en GET /graphql.
    plugins: [ApolloServerPluginLandingPageDisabled(), ...pluginsDeSeguridad],
    // Falla 31: el stack no viaja al cliente en ningún entorno.
    includeStacktraceInErrorResponses: false,
    formatError: (formateado, original) => formatearError(formateado, entorno, original),
  };
}

/** Se usa en app.ts y en los tests de resolvers (executeOperation). */
export function crearServidor(entorno = process.env.NODE_ENV): ApolloServer<Contexto> {
  return new ApolloServer<Contexto>(opcionesDeApollo(entorno));
}
