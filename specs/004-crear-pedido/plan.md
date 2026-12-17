# Plan de implementación: Crear pedido

**Carpeta**: `specs/004-crear-pedido/` | **Fecha**: 2026-12-17 | **Spec**: [spec.md](./spec.md)

## Resumen

El resolver `crearPedido` valida la entrada con un esquema de Zod (topes de 20)
y llama a una función nueva de `services/pedidos.service.ts` que comprueba que
la mesa y los productos existan, calcula el total con `calcularPrecio()` y
guarda el pedido con `mesa_id` y estado `abierto` (`PENDIENTE`). La función
REST `crear` no cambia mientras exista la ruta.

## Contexto técnico

**Lenguaje**: TypeScript con `strict: true`, sin `any`

**Dependencias**: Apollo Server 4, graphql 16, Zod

**Datos**: tablas `pedidos` (`mesa_id`), `pedido_items`, `productos` y `mesas` (sin cambios de esquema)

**Tests**: Vitest; el esquema de Zod con tests unitarios, el resolver con `server.executeOperation`

**Límites que aplican**: de 1 a 20 ítems; cantidad entera de 1 a 20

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

- `Mutation.crearPedido(input)`: `validar(esquemaNuevoPedido, input)` y después `pedidos.crearEnMesa({ mesaId, items })`. Si el servicio avisa que falta la mesa o un producto, lanza `errorDeEntrada` con el mensaje fijo. No controla rol: el sitio no tiene login.

Los campos de `Pedido` e `ItemPedido` que hacen falta para leer el pedido
devuelto (`items`, `mesa`, `total`, `subtotal`) son de `specs/005`.

### Servicios

`src/services/pedidos.service.ts`:

- `crearEnMesa({ mesaId, items })`: recibe la entrada ya validada. Busca la mesa (si hay `mesaId`) y cada producto activo; si falta alguno devuelve `{ falta: 'mesa' }` o `{ falta: 'producto' }` sin guardar nada. Si está todo, guarda el pedido (`mesa_id`, estado `abierto`, total) y sus ítems con el precio unitario de `calcularPrecio()`, y devuelve `{ pedido }`.
- `crear` (REST) no cambia.

### Loaders

No hace falta: una mutación, un pedido.

### Validaciones con Zod

`src/graphql/resolvers/pedido.ts` (se exporta `esquemaNuevoPedido` para el test unitario):

| Campo | Regla | Mensaje |
|---|---|---|
| `mesaId` | opcional o `null`; entero positivo | La mesa no es válida. |
| `items` | lista de 1 a 20 | El pedido debe tener entre 1 y 20 ítems. |
| `items[].productoId` | texto de 1 a 9 dígitos | Uno de los productos del pedido no existe. |
| `items[].cantidad` | entero de 1 a 20 | La cantidad debe estar entre 1 y 20. |

### Riesgos de seguridad

| Riesgo | Cómo se evita | Test que lo cubre |
|---|---|---|
| Cantidades negativas o con decimales (falla 9 del TP4) | Zod exige un entero de 1 a 20 antes de tocar la base | `tests/unitarios/nuevo-pedido.test.ts` › `CA-3` a `CA-6` |
| Totales falsos | El total lo calcula el servidor con `calcularPrecio()`; la entrada no trae precios | `tests/graphql/crear-pedido.test.ts` › `CA-13` |
| Pedidos gigantes (DoS) | Topes de 20 ítems y 20 unidades | `tests/unitarios/nuevo-pedido.test.ts` › `CA-8` |
| Inyección SQL por el id del producto | El id se valida como dígitos y viaja como parámetro | `tests/graphql/crear-pedido.test.ts` › `CA-10` |
| XSS reflejado en el error (fallas 5 y 7 del TP4) | Mensajes fijos: `validar` nunca repite el valor | `tests/graphql/crear-pedido.test.ts` › `CA-12` |

## Archivos

```text
src/graphql/resolvers/pedido.ts        crearPedido y el esquema de Zod
src/services/pedidos.service.ts        crearEnMesa
tests/unitarios/nuevo-pedido.test.ts   esquema de Zod de la entrada
tests/graphql/crear-pedido.test.ts     crearPedido con executeOperation
tests/graphql/ayudas-pedidos.ts        ejecutar operaciones y buscar productos por nombre
```
