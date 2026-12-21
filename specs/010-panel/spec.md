# Especificación: Operaciones del panel por GraphQL

**Carpeta**: `specs/010-panel/`

**Origen**: Migración del panel (`admin.js`) a GraphQL

**Responsable**: Ramiro

**Creada**: 2026-12-20

**Estado**: Borrador

**Pedido**: "Exponer en GraphQL las operaciones restantes del panel de administración (`resumenDeVentas`, `crearProducto`, `actualizarProducto`, `eliminarProducto`, `cambiarContrasena` y `eliminarResena`), restringidas exclusivamente a usuarios con rol `ADMIN`."

## Qué resuelve

El panel de administración (`admin.js`) necesita consultar el resumen de ventas y gestionar productos, reseñas y el cambio de contraseña a través de `POST /graphql` en lugar de los endpoints REST.

## Historias de usuario

### HU-1: Gestionar productos desde el panel (P1)

Como `ADMIN`, quiero crear, actualizar y eliminar productos del catálogo por GraphQL para administrar la oferta.

### HU-2: Consultar el resumen de ventas (P2)

Como `ADMIN`, quiero consultar la facturación total, cantidad de pedidos, ticket promedio, producto más vendido y unidades por tipo en una sola query.

### HU-3: Moderar reseñas y cambiar contraseña (P2)

Como `ADMIN`, quiero eliminar reseñas inapropiadas y cambiar mi contraseña actual mediante mutaciones GraphQL protegidas.

## Criterios de aceptación

- **CA-1**: **Dado** un usuario sin sesión (anónimo), **cuando** ejecuta cualquiera de las 6 operaciones del panel, **entonces** recibe `UNAUTHENTICATED`.
- **CA-2**: **Dado** un usuario autenticado con rol `CLIENTE` o `BARISTA`, **cuando** ejecuta cualquiera de las 6 operaciones del panel, **entonces** recibe `FORBIDDEN`.
- **CA-3**: **Dado** un `ADMIN` autenticado, **cuando** ejecuta `resumenDeVentas`, **entonces** devuelve `facturado`, `pedidos`, `ticketPromedio`, `masVendido` y `unidadesPorTipo`.
- **CA-4**: **Dado** un `ADMIN` autenticado, **cuando** ejecuta `crearProducto`, `actualizarProducto` y `eliminarProducto` con datos válidos, **entonces** el producto se crea, se actualiza y se elimina correctamente.
- **CA-5**: **Dado** un `ADMIN` autenticado, **cuando** ejecuta `actualizarProducto`, `eliminarProducto` o `eliminarResena` con un `id` inexistente, **entonces** recibe `NOT_FOUND`.
- **CA-6**: **Dado** un `ADMIN` autenticado, **cuando** ejecuta `cambiarContrasena` con una contraseña vacía o inválida, **entonces** recibe `BAD_USER_INPUT`.

## Fragmento de SDL

```graphql
# Operaciones ya definidas en src/graphql/schema.graphql:
# - Query.resumenDeVentas: ResumenDeVentas!
# - Mutation.crearProducto(input: ProductoInput!): Producto!
# - Mutation.actualizarProducto(id: ID!, input: ProductoInput!): Producto!
# - Mutation.eliminarProducto(id: ID!): Producto!
# - Mutation.cambiarContrasena(nueva: String!): Boolean!
# - Mutation.eliminarResena(id: ID!): Resena!
```

## Casos de error

| Caso | `extensions.code` | Mensaje | Criterio |
|---|---|---|---|
| Usuario sin sesión | `UNAUTHENTICATED` | `Necesitás iniciar sesión.` | CA-1 |
| Rol distinto de `ADMIN` | `FORBIDDEN` | `No tenés permisos para esta operación.` | CA-2 |
| Producto o reseña inexistente | `NOT_FOUND` | `No se encontró lo que buscabas.` | CA-5 |
| Contraseña o datos de producto inválidos | `BAD_USER_INPUT` | Mensaje de validación Zod | CA-6 |

## Fuera de alcance

- Migración visual/JS de `src/public/js/admin.js` y `src/public/js/graphql.js` (se hace en el mismo flujo una vez que los resolvers estén en verde).
- Eliminación de rutas REST viejas (`CHK`).

## Supuestos y decisiones

- Todos los resolvers llaman a `requiereRol(ctx, 'admin')` como primera línea y validan las entradas con Zod.
- Se delega la persistencia en `src/services/catalogo.service.ts`, `src/services/resenas.service.ts`, `src/services/usuarios.service.ts` y `src/services/reportes.service.ts`.