# Plan de implementación: Cola de la barra

**Carpeta**: `specs/006-cola-de-la-barra/` | **Fecha**: 2026-12-17 | **Spec**: [spec.md](./spec.md)

## Resumen

Una función pura del servicio decide qué cambios de estado se permiten. Los
resolvers `pedidos` y `cambiarEstadoPedido` controlan el rol con
`requiereRol`, validan la entrada con Zod y llaman al servicio, que lista con
filtros parametrizados y cambia el estado con un `UPDATE` condicionado al
estado anterior.

## Contexto técnico

**Lenguaje**: TypeScript con `strict: true`, sin `any`

**Dependencias**: Apollo Server 4, graphql 16, Zod

**Datos**: tabla `pedidos` (sin cambios)

**Tests**: Vitest; la función de transiciones con tests unitarios, los resolvers con `server.executeOperation` y cuatro contextos (anónimo, cliente, mozo/barista, admin)

**Límites que aplican**: `limit` de 1 a 50 (20 por defecto)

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

- `Query.pedidos(mesaId, estado, limit)`: `requiereRol(ctx, 'barista', 'mozo', 'admin')`, valida `mesaId` y `limit` con Zod y llama a `pedidos.listarCola({ mesaId, estado, limite })`.
- `Mutation.cambiarEstadoPedido(id, estado)`: `requiereRol(ctx, 'barista', 'admin')` y llama a `pedidos.avanzarEstado(id, estado)`. Si el servicio responde que no existe, `noEncontrado('El pedido no existe.')`; si la transición no se permite, `errorDeEntrada('El pedido no puede pasar a ese estado.')`.

El rol se controla **antes** de validar la entrada: a quien no tiene permiso no
se le dice si el id existe.

### Servicios

`src/services/pedidos.service.ts`:

- `puedeCambiarEstado(desde, hacia)`: función pura con el mapa de transiciones `abierto → preparando | cancelado`, `preparando → listo`, `listo → entregado`.
- `listarCola({ mesaId, estado, limite })`: `SELECT` con filtros opcionales como parámetros, ordenado por `id` ascendente.
- `avanzarEstado(id, hacia)`: lee el pedido; si no existe devuelve `{ error: 'no-existe' }`; si `puedeCambiarEstado` lo rechaza devuelve `{ error: 'transicion' }`; si no, `UPDATE ... WHERE id = $1 AND estado = $2 RETURNING *` y devuelve `{ pedido }`. Si el `UPDATE` no toca filas (otro lo cambió antes), devuelve `{ error: 'transicion' }`.

### Loaders

No: los ítems y la mesa de cada pedido de la cola se resuelven con los
resolvers de `specs/005`, y `specs/010` los pasa a DataLoader.

### Validaciones con Zod

| Campo | Regla | Mensaje |
|---|---|---|
| `limit` | entero de 1 a 50 | El límite debe estar entre 1 y 50. |
| `mesaId` | opcional; entero positivo | La mesa no es válida. |

`estado` no se valida a mano: lo rechaza el motor si no es un valor del enum.

### Riesgos de seguridad

| Riesgo | Cómo se evita | Test que lo cubre |
|---|---|---|
| Cualquiera ve todos los pedidos (control de acceso del TP4) | `requiereRol` en `pedidos` | `tests/graphql/cola-de-la-barra.test.ts` › `CA-9`, `CA-10` |
| Un mozo o un cliente cambia estados | `requiereRol` en `cambiarEstadoPedido` | `tests/graphql/cola-de-la-barra.test.ts` › `CA-14`, `CA-15` |
| Estados arbitrarios (revivir un pedido cancelado) | Mapa de transiciones en el servicio | `tests/unitarios/transiciones.test.ts` › `CA-3` a `CA-7` |
| Inyección SQL por los filtros | Filtros como parámetros | `tests/graphql/cola-de-la-barra.test.ts` › `CA-11` |
| Carrera entre dos baristas | `UPDATE` condicionado al estado leído | `tests/graphql/cola-de-la-barra.test.ts` › `CA-16` |

## Archivos

```text
src/services/pedidos.service.ts            puedeCambiarEstado, listarCola y avanzarEstado
src/graphql/resolvers/pedido.ts            Query.pedidos y Mutation.cambiarEstadoPedido
tests/unitarios/transiciones.test.ts       función de transiciones
tests/graphql/cola-de-la-barra.test.ts     resolvers con cuatro contextos
```
