# Plan de implementación: Base GraphQL

**Carpeta**: `specs/000-base-graphql/` | **Fecha**: 2026-12-17 | **Spec**: [spec.md](./spec.md)

## Resumen

Se monta Apollo Server 4 en `POST /graphql` sobre el Express del TP4, sin tocar
las rutas REST. El esquema completo va en `schema.graphql`, los tipos de los
resolvers salen de GraphQL Code Generator y los helpers compartidos (contexto,
permisos, errores) quedan listos y con tests. Los resolvers de cada
funcionalidad quedan vacíos.

## Contexto técnico

**Lenguaje**: TypeScript con `strict: true`, sin `any`

**Dependencias nuevas** (versión exacta en `package.json`): `@apollo/server` 4, `graphql` 16, `dataloader`, `zod`; de desarrollo: `vitest`, `@playwright/test`, `@graphql-codegen/cli`, `@graphql-codegen/typescript`, `@graphql-codegen/typescript-resolvers`

**Datos**: PostgreSQL 16 con `pg`. Tabla nueva `mesas` y columna `pedidos.mesa_id`

**Tests**: Vitest para lo nuevo. Los tests del TP4 siguen con `node:test` hasta que se migren

**Límites que aplican**: ninguno todavía; `csrfPrevention` de Apollo queda activo desde el primer commit

## Chequeo de la constitución

- [x] La especificación se aprueba en un PR.
- [x] Cada criterio tiene su test, y el test entra en rojo antes que el código.
- [x] Sin `any`: los tipos de los resolvers salen de `npm run codegen`.
- [x] El resolver valida la entrada, controla el rol y llama a `services/` (`resetear` y `sembrar` llaman a un servicio).
- [x] Toda consulta SQL es parametrizada.
- [x] Los errores salen de `src/graphql/errores.ts`, con su `extensions.code`.

## Diseño

### Servidor

- `src/graphql/servidor.ts` exporta `crearServidor()`, que arma un `ApolloServer<Contexto>` con el esquema, los resolvers, `csrfPrevention: true`, las reglas de validación y el `formatError` de `seguridad.ts`. Los tests de resolvers usan esa misma función con `executeOperation`.
- `src/app.ts` monta `expressMiddleware` en `/graphql`. `app` se sigue exportando de forma síncrona (los tests del TP4 lo importan así): el servidor arranca con `startInBackgroundHandlingStartupErrorsByLoggingAndFailingAllRequests()`.
- El esquema se lee de `schema.graphql`; `schema.test.graphql` se suma sólo si `NODE_ENV === 'test'`.

### Resolvers

- `src/graphql/resolvers/index.ts` junta un archivo por tipo: `producto.ts` (Ulises), `pedido.ts` y `mesa.ts` (Nacho), `sesion.ts` y `resena.ts` (Fede), `usuario.ts`, `reporte.ts` y `administracion.ts` (Ramiro). Cada uno exporta un objeto `Resolvers` vacío.
- `resolvers/entorno-test.ts` resuelve `resetear` y `sembrar`, y sólo entra al mapa con `NODE_ENV === 'test'`.
- `src/graphql/enums.ts` tiene la única tabla de traducción de enums (CA-13). La usan el mapa de resolvers y la configuración de codegen.

### Tipos generados

- `codegen.ts` genera `src/graphql/tipos.generados.ts` con `typescript` y `typescript-resolvers`.
- `contextType` apunta a `Contexto`. Los `mappers` hacen que el padre de cada resolver sea la fila de la base (`Producto`, `Pedido`, `PedidoItem`, `Mesa`, `Comentario`, `UsuarioSesion` de `src/tipos.ts`), y `enumValues` usa los valores internos.

### Contexto, permisos y errores

- `contexto.ts`: `Contexto = { usuario, loaders, req, res }` y `crearContexto({ req, res })`, que lee la sesión con `obtenerSesion` del TP4.
- `loaders.ts`: `crearLoaders()` devuelve un objeto vacío y tipado; lo completa `specs/010`.
- `permisos.ts`: `requiereSesion(ctx)` y `requiereRol(ctx, ...roles)`. Devuelven el usuario o lanzan el error. Conservan esos nombres porque `check:security` los busca.
- `errores.ts`: un helper por código y `validar(esquema, datos)`.
- `seguridad.ts`: exporta `reglasDeValidacion` (arreglo vacío) y `formatearError` (devuelve el error sin cambios), con un bloque comentado por responsable.

### Servicios

- `src/services/entorno-test.service.ts`: `resetear()` y `sembrar()`. `sembrar` reutiliza `inicializarBase()`.
- `src/inicializar.ts`: además carga las mesas 1 a 12 (`ON CONFLICT DO NOTHING`).
- `src/tipos.ts`: se agregan `Mesa` y `Pedido.mesa_id`.

### Loaders

No aplica: llegan con `specs/010`.

### Validaciones con Zod

`validar(esquema, datos)` hace `safeParse`. Si falla, arma el mensaje con el
nombre del campo y el mensaje de Zod de cada problema, nunca con el valor
recibido, y lanza `BAD_USER_INPUT`.

### Base de datos

`docker/initdb/01-esquema.sql`:

```sql
CREATE TABLE IF NOT EXISTS mesas (
    id     SERIAL PRIMARY KEY,
    numero INTEGER NOT NULL UNIQUE
);
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS mesa_id INTEGER REFERENCES mesas(id);
CREATE INDEX IF NOT EXISTS idx_pedidos_mesa_id ON pedidos(mesa_id);
```

### Scripts y Docker

- `package.json`: `codegen`; `test` (tests del TP4 y Vitest de `tests/unitarios` y `tests/graphql`); `test:seguridad` (batería del TP4 y Vitest de `tests/seguridad-graphql`); `test:e2e` (Playwright).
- `vitest.config.ts`: sólo incluye las carpetas nuevas (los `tests/*.test.ts` del TP4 usan `node:test`) y define `NODE_ENV=test`.
- `Dockerfile` y `docker-compose.yml`: se copian y se montan `vitest.config.ts` y `codegen.ts`.

### Riesgos de seguridad

| Riesgo | Cómo se evita | Test que lo cubre |
|---|---|---|
| `resetear` borra datos reales si queda expuesto en producción | El esquema de test sólo se carga con `NODE_ENV === 'test'`, y el resolver ni siquiera entra al mapa | `tests/unitarios/esquema.test.ts` › `CA-15` |
| CSRF contra `/graphql` (falla 8) | `csrfPrevention: true` y la cookie `SameSite` del TP4 | lo cubre la batería migrada (falla 8) |
| XS-Search con un `GET` que esquiva `csrfPrevention` (GHSA-9q82-xgwf-vj6h) | `soloJsonEnGet` en `src/graphql/peticion.ts`, montado en `/graphql` antes de Apollo: un `GET` con un `Content-Type` que no es `application/json` recibe 415 | `tests/seguridad-graphql/get-con-content-type.test.ts` › `CA-19`, `CA-20` |
| Un error de validación repite lo que mandó el cliente (fallas 5 a 7) | `validar` arma el mensaje sin el valor recibido | `tests/unitarios/errores.test.ts` › `CA-10` |
| Un resolver se olvida de controlar el rol | `requiereSesion` y `requiereRol` son la única forma de obtener el usuario con permisos | `tests/unitarios/permisos.test.ts` › `CA-5` a `CA-9` |
| Se rompe una corrección del TP4 | No se toca ninguna ruta, middleware ni test del TP4 | `CA-18` |

## Archivos

```text
package.json, Dockerfile, docker-compose.yml     dependencias, scripts y montajes
codegen.ts, vitest.config.ts                     configuración nueva
docker/initdb/01-esquema.sql                     tabla mesas y pedidos.mesa_id
src/app.ts                                       monta /graphql
src/tipos.ts, src/inicializar.ts                 Mesa, mesa_id y carga de mesas
src/services/entorno-test.service.ts             resetear y sembrar
src/graphql/schema.graphql                       esquema completo
src/graphql/schema.test.graphql                  resetear y sembrar
src/graphql/servidor.ts, contexto.ts, loaders.ts, permisos.ts, errores.ts, seguridad.ts, enums.ts
src/graphql/resolvers/                           index.ts y un archivo por tipo
src/graphql/tipos.generados.ts                   salida de npm run codegen
tests/unitarios/                                 permisos, errores, contexto, esquema, entorno de test
tests/graphql/base.test.ts                       POST /graphql de punta a punta
tests/graphql/ayudas.ts                          contextos de anónimo, cliente, barista y admin
SEGURIDAD-GRAPHQL.md, README.md                  esqueletos
```
