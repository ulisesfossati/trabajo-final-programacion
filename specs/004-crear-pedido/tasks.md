---

description: "Tareas de crear pedido"
---

# Tareas: Crear pedido

**Entrada**: `specs/004-crear-pedido/spec.md` y `plan.md`

**Depende de**: la base GraphQL (`specs/000-base-graphql`) integrada a `main`.

## Formato: `[ID] [P?] [CA] Descripción · test`

## Fase 1: esquema de Zod

Commits: `test: esquema del pedido (rojo)` y `feat: esquema del pedido (verde)`.

- [ ] T001 [P] [CA-3 a CA-8, CA-14] Esquema de la entrada · `tests/unitarios/nuevo-pedido.test.ts` › `CA-3: rechaza cantidad 0`, `CA-4: rechaza cantidad 21`, `CA-5: rechaza cantidad 1,5`, `CA-6: rechaza cantidad negativa`, `CA-7: rechaza una lista vacia`, `CA-8: rechaza 21 items`, `CA-14: la mesa es opcional`
- [ ] T002 [CA-3 a CA-8, CA-14] `esquemaNuevoPedido` en `src/graphql/resolvers/pedido.ts` · pone en verde T001

## Fase 2: resolver

Commits: `test: crear pedido (rojo)` y `feat: crear pedido (verde)`.

- [ ] T003 [CA-1, CA-2, CA-13] Pedido de referencia y pedido para retirar · `tests/graphql/crear-pedido.test.ts` › `CA-1: el pedido del enunciado queda PENDIENTE con total 17220`, `CA-2: sin mesaId queda para retirar`, `CA-13: subtotal y total salen de calcularPrecio`
- [ ] T004 [CA-3 a CA-8] Entrada inválida por la API · `tests/graphql/crear-pedido.test.ts` › `CA-3: rechaza cantidad 0 con BAD_USER_INPUT` … `CA-8: rechaza 21 items con BAD_USER_INPUT`
- [ ] T005 [CA-9 a CA-12] Mesa y productos que no existen, entrada hostil · `tests/graphql/crear-pedido.test.ts` › `CA-9: una mesa que no existe da BAD_USER_INPUT`, `CA-10: un producto que no existe da BAD_USER_INPUT`, `CA-11: un producto dado de baja da BAD_USER_INPUT`, `CA-12: el mensaje no repite lo que se mando`
- [ ] T006 [CA-1, CA-2, CA-9 a CA-13] `crearEnMesa` en `src/services/pedidos.service.ts` y `Mutation.crearPedido` · pone en verde T003 a T005

## Fase 3: cierre

- [ ] T007 Migrar a `/graphql` los tests de pedidos del TP4 y la prueba de cantidades negativas (falla 9): `tests/graphql/pedidos-del-tp4.test.ts` y `tests/seguridad-graphql/cantidades.test.ts`
- [ ] T008 Correr `npm test`, `npm run test:seguridad` y `npm run check:security`: los tests REST de pedidos del TP4 siguen en verde
