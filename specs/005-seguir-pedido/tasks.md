---

description: "Tareas de seguir un pedido"
---

# Tareas: Seguir un pedido

**Entrada**: `specs/005-seguir-pedido/spec.md` y `plan.md`

**Depende de**: crear pedido (`specs/004-crear-pedido`), en la misma rama.

## Formato: `[ID] [P?] [CA] Descripción · test`

## Fase 1: tests en rojo

Commit: `test: seguir pedido (rojo)`.

- [ ] T001 [CA-1, CA-6] Pedido completo sin sesión · `tests/graphql/seguir-pedido.test.ts` › `CA-1: un anonimo ve estado, items y total`, `CA-6: creadoEn es ISO 8601`
- [ ] T002 [CA-2, CA-3] Ids que no existen o no son números · `tests/graphql/seguir-pedido.test.ts` › `CA-2: un id que no existe devuelve null`, `CA-3: un id que no es un numero devuelve null`
- [ ] T003 [CA-4, CA-5] Con mesa y sin mesa · `tests/graphql/seguir-pedido.test.ts` › `CA-4: un pedido para retirar no tiene mesa`, `CA-5: un pedido de la mesa 4 trae su numero`
- [ ] T004 [CA-7 a CA-9] Pedidos de la mesa · `tests/graphql/seguir-pedido.test.ts` › `CA-7: la mesa trae sus pedidos, los mas nuevos primero`, `CA-8: la mesa filtra por estado y respeta el limit`, `CA-9: un limit fuera de 1 a 50 da BAD_USER_INPUT`

## Fase 2: implementación

Commit: `feat: seguir pedido (verde)`.

- [ ] T005 [CA-1 a CA-3, CA-6] `obtener`, `itemsDe` y `productoDeItem` en el servicio; `Query.pedido`, `Pedido` e `ItemPedido` en `resolvers/pedido.ts` · pone en verde T001 y T002
- [ ] T006 [CA-4, CA-5, CA-7 a CA-9] `listarDeMesa` en el servicio; `Pedido.mesa` en `resolvers/pedido.ts` y `Mesa.pedidos` en `resolvers/mesa.ts` · pone en verde T003 y T004

## Fase 3: cierre

- [ ] T007 Avisar a Ulises (DataLoader, `specs/010`) y a Ramiro (rol en `Mesa.pedidos`, `specs/030`) cuando esté en `main`
