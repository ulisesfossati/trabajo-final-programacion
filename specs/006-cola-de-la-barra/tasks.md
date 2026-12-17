---

description: "Tareas de la cola de la barra"
---

# Tareas: Cola de la barra

**Entrada**: `specs/006-cola-de-la-barra/spec.md` y `plan.md`

**Depende de**: crear y seguir un pedido (`specs/004` y `specs/005`); la cola muestra los pedidos con sus ítems y su mesa.

## Formato: `[ID] [P?] [CA] Descripción · test`

## Fase 1: transiciones

Commits: `test: transiciones de estado (rojo)` y `feat: transiciones de estado (verde)`.

- [ ] T001 [P] [CA-1 a CA-7] Mapa de transiciones · `tests/unitarios/transiciones.test.ts` › `CA-1: avanza de PENDIENTE a ENTREGADO paso a paso`, `CA-2: cancela un pedido PENDIENTE`, `CA-3: no saltea pasos`, `CA-4: no vuelve atras`, `CA-5: no cancela un pedido en preparacion o listo`, `CA-6: no mueve un pedido entregado o cancelado`, `CA-7: no pasa al mismo estado`
- [ ] T002 [CA-1 a CA-7] `puedeCambiarEstado` en `src/services/pedidos.service.ts` · pone en verde T001

## Fase 2: resolvers

Commits: `test: cola de la barra (rojo)` y `feat: cola de la barra (verde)`.

- [ ] T003 [CA-8 a CA-12] `pedidos` con cuatro contextos · `tests/graphql/cola-de-la-barra.test.ts` › `CA-8: barista, mozo y admin ven la cola en orden de llegada`, `CA-9: sin sesion da UNAUTHENTICATED`, `CA-10: un cliente recibe FORBIDDEN`, `CA-11: filtra por mesa`, `CA-12: respeta el limit y rechaza uno fuera de 1 a 50`
- [ ] T004 [CA-13 a CA-17] `cambiarEstadoPedido` · `tests/graphql/cola-de-la-barra.test.ts` › `CA-13: barista y admin avanzan el estado`, `CA-14: un mozo recibe FORBIDDEN`, `CA-15: sin sesion da UNAUTHENTICATED y un cliente FORBIDDEN`, `CA-16: una transicion invalida da BAD_USER_INPUT y no cambia nada`, `CA-17: un id inexistente da NOT_FOUND`
- [ ] T005 [CA-8 a CA-12] `listarCola` y `Query.pedidos` · pone en verde T003
- [ ] T006 [CA-13 a CA-17] `avanzarEstado` y `Mutation.cambiarEstadoPedido` · pone en verde T004

## Fase 3: cierre

- [ ] T007 Correr `npm test` y `npm run test:seguridad`: el test REST de cambio de estado del TP4 sigue en verde
