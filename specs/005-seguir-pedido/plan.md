# Plan de implementación: Seguir un pedido

**Carpeta**: `specs/005-seguir-pedido/` | **Fecha**: 2026-12-17 | **Spec**: [spec.md](./spec.md)

## Resumen

`pedido(id)` busca el pedido en `services/pedidos.service.ts`. Cada relación
(`Pedido.items`, `Pedido.mesa`, `ItemPedido.producto` y `Mesa.pedidos`) tiene
su propio resolver que llama al servicio, para que el domingo se puedan pasar a
DataLoader sin tocar el resto.

## Contexto técnico

**Lenguaje**: TypeScript con `strict: true`, sin `any`

**Dependencias**: Apollo Server 4, graphql 16, Zod

**Datos**: tablas `pedidos`, `pedido_items`, `productos` y `mesas` (sin cambios)

**Tests**: Vitest; resolvers con `server.executeOperation`

**Límites que aplican**: `limit` de `Mesa.pedidos` de 1 a 50 (20 por defecto)

## Chequeo de la constitución

- [ ] La especificación está aprobada en un PR.
- [ ] Cada criterio tiene su test, y el test entra en rojo antes que el código.
- [ ] Sin `any`: los tipos de los resolvers salen de `npm run codegen`.
- [ ] El resolver valida la entrada, controla el rol y llama a `services/`.
- [ ] Toda consulta SQL es parametrizada.
- [ ] Los errores salen de `src/graphql/errores.ts`, con su `extensions.code`.

## Diseño

### Resolvers

En `src/graphql/resolvers/pedido.ts`:

- `Query.pedido(id)`: `pedidos.obtener(id)`; devuelve `null` si no existe o el id no es un número.
- `Pedido.items`: `pedidos.itemsDe(pedido.id)`.
- `Pedido.total`: convierte `total` (texto de `NUMERIC`) a entero.
- `Pedido.creadoEn`: `creado_en` en ISO 8601.
- `ItemPedido.producto`: `pedidos.productoDeItem(item.producto_id)`, aunque el producto esté dado de baja.
- `ItemPedido.subtotal`: `precio_unitario × cantidad`, entero.
- `Pedido.mesa`: `null` si `mesa_id` es `null`; si no, `pedidos.obtenerMesa(mesa_id)`. Va en este archivo y no en `mesa.ts`: `resolvers/index.ts` junta campo por campo sólo `Query` y `Mutation`, y un segundo `Pedido` en otro archivo pisaría al primero.

En `src/graphql/resolvers/mesa.ts`:

- `Mesa.pedidos(estado, limit)`: valida `limit` con Zod y llama a `pedidos.listarDeMesa(mesa.id, { estado, limite })`. El control de rol lo agrega `specs/030`.

### Servicios

`src/services/pedidos.service.ts`:

- `obtener(id)`: la fila del pedido o `null`. Un id que no es entero devuelve `null` sin consultar la base.
- `itemsDe(pedidoId)`: los ítems del pedido, en el orden en que se cargaron.
- `productoDeItem(productoId)`: la fila del producto, activo o no.
- `obtenerMesa(id)`: la fila de la mesa o `null` (la agrega `specs/004`).
- `listarDeMesa(mesaId, { estado, limite })`: los pedidos de la mesa, los más nuevos primero.

### Loaders

Todavía no: `specs/010` los agrega el domingo sobre estos mismos resolvers.

### Validaciones con Zod

| Campo | Regla | Mensaje |
|---|---|---|
| `Mesa.pedidos(limit)` | entero de 1 a 50 | El límite debe estar entre 1 y 50. |

El id de `pedido(id)` no se valida con Zod: un id inválido no es un error, es un
pedido que no existe.

### Riesgos de seguridad

| Riesgo | Cómo se evita | Test que lo cubre |
|---|---|---|
| Inyección SQL por el id (falla 1 del TP4) | `obtener` sólo acepta dígitos y usa un parámetro | `tests/graphql/seguir-pedido.test.ts` › `CA-3` |
| Un 500 que filtra detalles con un id raro | El id inválido devuelve `null` antes de llegar a la base | `tests/graphql/seguir-pedido.test.ts` › `CA-3` |
| Listas enormes (falla 28) | `limit` de 1 a 50 | `tests/graphql/seguir-pedido.test.ts` › `CA-9` |
| Ver pedidos de otras mesas sin ser personal (falla 30) | Fuera de alcance: `specs/030` controla el rol en `Mesa.pedidos` | `specs/030` |

## Archivos

```text
src/graphql/resolvers/pedido.ts        pedido(id), Pedido (con Pedido.mesa) e ItemPedido
src/graphql/resolvers/mesa.ts          Mesa.pedidos
src/services/pedidos.service.ts        obtener, itemsDe, productoDeItem y listarDeMesa
tests/graphql/seguir-pedido.test.ts    pedido(id) con contexto anónimo
```
