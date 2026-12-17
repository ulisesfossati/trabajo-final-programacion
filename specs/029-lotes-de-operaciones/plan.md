# Plan de implementación: Batching sin límite

**Carpeta**: `specs/029-lotes-de-operaciones/` | **Fecha**: 2026-12-17 | **Spec**: [spec.md](./spec.md)

## Resumen

Un middleware de Express, montado en `/graphql` antes que Apollo, rechaza con
400 todo cuerpo que sea un arreglo. Además `allowBatchedHttpRequests` queda en
`false` de forma explícita en `crearServidor()`.

## Contexto técnico

**Lenguaje**: TypeScript con `strict: true`, sin `any`

**Dependencias**: Express 4, Apollo Server 4

**Datos**: no usa la base

**Tests**: Vitest y Supertest contra `POST /graphql`, en `tests/seguridad-graphql/`

**Límites que aplican**: una operación por petición

## Chequeo de la constitución

- [ ] La especificación está aprobada en un PR.
- [ ] Cada criterio tiene su test, y el test entra en rojo antes que el código.
- [ ] Sin `any`.
- [ ] El resolver valida la entrada, controla el rol y llama a `services/` (no agrega resolvers).
- [ ] Toda consulta SQL es parametrizada (no agrega consultas).
- [ ] Los errores salen de `src/graphql/errores.ts`, con su `extensions.code`.

## Diseño

### Middleware

`src/graphql/peticion.ts` reúne los controles sobre la petición HTTP, que
corren antes que el motor de GraphQL. Esta especificación agrega:

```ts
export function unaSolaOperacion(req: Request, res: Response, next: NextFunction): void
```

Si `req.body` es un arreglo, responde 400 con el error en formato GraphQL,
armado con `errorDeEntrada` de `errores.ts`, y no llama a `next`. En cualquier
otro caso sigue.

`src/app.ts` lo monta en `/graphql`, después del parser de JSON y antes de
`expressMiddleware`.

### Servidor

`src/graphql/servidor.ts`: `allowBatchedHttpRequests: false` en las opciones de
`ApolloServer`, con un comentario que explica por qué se escribe aunque sea el
valor por defecto. Las opciones se arman en una función exportada
(`opcionesDeApollo`) que usa `crearServidor()`, para que el test de CA-7 las
pueda leer.

### Resolvers, servicios y loaders

No cambian.

### Validaciones con Zod

No aplica: no hay entrada del esquema. La única comprobación es
`Array.isArray(req.body)`.

### Riesgos de seguridad

| Riesgo | Cómo se evita | Test que lo cubre |
|---|---|---|
| 500 operaciones en una petición esquivan los límites por petición | Se rechaza el arreglo antes de ejecutar nada | `tests/seguridad-graphql/029-lotes.test.ts` › `CA-2` |
| El lote ejecuta mutaciones antes de ser rechazado | El middleware corta antes de Apollo | `tests/seguridad-graphql/029-lotes.test.ts` › `CA-3` |
| Alguien activa el batching de Apollo más adelante | La opción está escrita en `false` y un test lee las opciones del servidor | `tests/seguridad-graphql/029-lotes.test.ts` › `CA-7` |
| El control rompe las peticiones normales | Sólo actúa si el cuerpo es un arreglo | `tests/seguridad-graphql/029-lotes.test.ts` › `CA-5`, `CA-6` |

## Archivos

```text
src/graphql/peticion.ts                      middleware unaSolaOperacion
src/graphql/servidor.ts                      allowBatchedHttpRequests: false
src/app.ts                                   monta el middleware en /graphql
tests/seguridad-graphql/029-lotes.test.ts    un test por criterio
SEGURIDAD-GRAPHQL.md                         reflexión de la falla 29
```
