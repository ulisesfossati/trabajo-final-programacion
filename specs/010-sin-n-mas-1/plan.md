# Plan de implementación: Sin N+1

**Carpeta**: `specs/010-sin-n-mas-1/` | **Fecha**: 2026-12-17 | **Spec**: [spec.md](./spec.md)

## Resumen

`src/graphql/loaders.ts` crea cuatro DataLoader por petición. Cada uno agrupa
las claves que piden los resolvers de campo y las resuelve con una sola
consulta `WHERE id = ANY($1)` hecha en un servicio. Los resolvers de
`Pedido.items`, `Pedido.mesa`, `ItemPedido.producto` y `Mesa.pedidos` pasan a
usar `ctx.loaders`.

## Contexto técnico

**Lenguaje**: TypeScript con `strict: true`, sin `any`

**Dependencias**: DataLoader, Apollo Server 4, graphql 16

**Datos**: tablas `pedidos`, `pedido_items`, `productos` y `mesas` (sin cambios)

**Tests**: Vitest; unitarios de cada función de lote e integración contando consultas SQL

**Límites que aplican**: `limit` de 1 a 50 en `Mesa.pedidos`

## Chequeo de la constitución

- [ ] La especificación está aprobada en un PR.
- [ ] Cada criterio tiene su test, y el test entra en rojo antes que el código.
- [ ] Sin `any`: los tipos de los resolvers salen de `npm run codegen`.
- [ ] El resolver valida la entrada, controla el rol y llama a `services/` (a través del loader).
- [ ] Toda consulta SQL es parametrizada.
- [ ] Los errores salen de `src/graphql/errores.ts`, con su `extensions.code`.

## Diseño

### Loaders

`crearLoaders()` en `src/graphql/loaders.ts`, llamado desde `crearContexto`:

| Loader | Clave | Devuelve | Consulta |
|---|---|---|---|
| `productoPorId` | id de producto | `Producto \| null` | `SELECT * FROM productos WHERE id = ANY($1)` |
| `itemsPorPedido` | id de pedido | `PedidoItem[]` | `SELECT ... FROM pedido_items WHERE pedido_id = ANY($1) ORDER BY id` |
| `mesaPorId` | id de mesa | `Mesa \| null` | `SELECT * FROM mesas WHERE id = ANY($1)` |
| `pedidosDeMesa` | `{ mesaId, estado }` | `Pedido[]` | una por cada `estado` distinto pedido, con `mesa_id = ANY($1)` y tope de 50 por mesa |

Cada función de lote reordena las filas para devolverlas en el orden de las
claves, que es lo que exige DataLoader (CA-4).

### Resolvers

- `Pedido.items`: `ctx.loaders.itemsPorPedido.load(pedido.id)`.
- `Pedido.mesa`: `null` si no tiene `mesa_id`; si tiene, `ctx.loaders.mesaPorId.load(pedido.mesa_id)`.
- `ItemPedido.producto`: `ctx.loaders.productoPorId.load(item.producto_id)`.
- `Mesa.pedidos(estado, limit)`: controla el rol, valida `limit`, carga con `pedidosDeMesa` y recorta.

Estos resolvers están en `pedido.ts` y `mesa.ts`: el cambio se coordina con su
responsable y se hace cuando `specs/004` a `006` ya están integradas.

### Servicios

Las consultas viven en los servicios, no en `loaders.ts`:

- `catalogo.obtenerVarios(ids)`.
- `pedidos.itemsDePedidos(idsDePedido)` y `pedidos.deMesas(idsDeMesa, estado?)`.
- `mesas.obtenerVarias(ids)`.

### Validaciones con Zod

No agrega entradas nuevas. Las claves de los loaders son enteros que salen de
filas de la base, no del cliente.

### Cómo se cuentan las consultas

El test de integración usa el contador de consultas de `src/db.ts`:
`reiniciarContadorConsultas()` antes de la operación y
`obtenerCantidadConsultas()` después. Así cuenta igual con el Postgres de Docker
y con la base en memoria (PGlite), que no pasa por `pool.query`.

CA-1 y CA-6 además miran el SQL de cada consulta (cuántas son de productos o de
pedidos y con qué claves). Para eso el test envuelve `db.query` con `vi.mock`:
el namespace ESM de `db` no se puede espiar con `vi.spyOn`. Se cuenta sólo
durante la operación.

### Riesgos de seguridad

| Riesgo | Cómo se evita | Test que lo cubre |
|---|---|---|
| Una caché compartida le muestra a un usuario datos de otro | Los loaders se crean por petición, dentro del contexto | `tests/graphql/sin-n-mas-1.test.ts` › `CA-5` |
| El loader se saltea el control de rol de `Mesa.pedidos` (falla 30) | El resolver controla el rol antes de llamar a `load` | lo cubre `specs/030` |
| Inyección SQL por las claves | Las claves van en un arreglo parametrizado (`ANY($1)`) | `tests/unitarios/loaders.test.ts` › `CA-4` |
| Una mesa con miles de pedidos agranda la respuesta (falla 28) | Tope de 50 pedidos por mesa en la consulta | `tests/graphql/sin-n-mas-1.test.ts` › `CA-6` |

## Archivos

```text
src/graphql/loaders.ts                         los cuatro loaders
src/graphql/resolvers/pedido.ts, mesa.ts       usan ctx.loaders
src/services/catalogo.service.ts               obtenerVarios
src/services/pedidos.service.ts                itemsDePedidos y deMesas
src/services/mesas.service.ts                  obtenerVarias
tests/unitarios/loaders.test.ts                orden, claves sin fila y claves sin repetir
tests/graphql/sin-n-mas-1.test.ts              cuenta de consultas SQL
```

## Dudas abiertas

- ~~El nombre exacto del contador de consultas de `src/db.ts`~~: resuelto el 20/12, son `reiniciarContadorConsultas()` y `obtenerCantidadConsultas()`.
