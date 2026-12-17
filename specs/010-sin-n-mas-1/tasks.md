---

description: "Tareas de sin N+1"
---

# Tareas: Sin N+1

**Entrada**: `specs/010-sin-n-mas-1/spec.md` y `plan.md`

**Depende de**: pedidos y cola de la barra integrados a `main` (`specs/004` a `006`): hacen falta `pedidos`, `Pedido.items`, `Pedido.mesa` e `ItemPedido.producto` andando para medirlos.

## Formato: `[ID] [P?] [CA] Descripción · test`

## Fase 1: tests en rojo

Commit: `test: sin n+1 (rojo)`.

- [ ] T001 [CA-1, CA-2] Contar las consultas SQL de la consulta de referencia con 5 y con 20 pedidos · `tests/graphql/sin-n-mas-1.test.ts` › `CA-1: 20 pedidos con items y mesas se resuelven en 4 consultas como maximo`, `CA-2: la cantidad de consultas no depende de la cantidad de pedidos`
- [ ] T002 [P] [CA-3, CA-4] Funciones de lote con la base simulada · `tests/unitarios/loaders.test.ts` › `CA-3: cada producto se pide una sola vez`, `CA-4: cada clave recibe lo suyo aunque la base responda en otro orden`, `CA-4: una clave sin fila recibe null o una lista vacia`
- [ ] T003 [CA-5] Dos peticiones no comparten caché · `tests/graphql/sin-n-mas-1.test.ts` › `CA-5: los loaders no guardan datos entre peticiones`
- [ ] T004 [CA-6] Pedidos de varias mesas en una consulta · `tests/graphql/sin-n-mas-1.test.ts` › `CA-6: los pedidos de todas las mesas salen en una sola consulta`
- [ ] T005 [CA-7] La respuesta no cambia · `tests/graphql/sin-n-mas-1.test.ts` › `CA-7: cada pedido conserva sus items, productos, precios y mesa`

## Fase 2: implementación

Commit: `feat: sin n+1 (verde)`.

- [ ] T006 [P] [CA-3, CA-4] `obtenerVarios`, `itemsDePedidos`, `deMesas` y `obtenerVarias` en los servicios · pone en verde T002
- [ ] T007 [CA-3, CA-4, CA-5] Los cuatro loaders en `src/graphql/loaders.ts` · pone en verde T002 y T003
- [ ] T008 [CA-1, CA-2, CA-7] `Pedido.items`, `Pedido.mesa` e `ItemPedido.producto` usan `ctx.loaders` · pone en verde T001 y T005
- [ ] T009 [CA-6] `Mesa.pedidos` usa `pedidosDeMesa` · pone en verde T004

## Fase 3: cierre

- [ ] T010 Correr `npm test`, `npm run test:seguridad` y `npm run check:security`
- [ ] T011 Anotar en `REST-VS-GRAPHQL.md` la cantidad de consultas SQL antes y después, junto a la de peticiones HTTP
