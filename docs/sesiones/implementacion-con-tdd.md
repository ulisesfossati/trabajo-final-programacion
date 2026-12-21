# Sesión de implementación con TDD: pedidos, cola de la barra y fallas 27 y 28

Tramo de una sesión de Claude Code (Claude Opus 5.5) del 17/12/2026, de 14:27 a 15:07. Es la implementación de F4 y F5 (crear y seguir pedido), F6 (cola de la barra) y las fallas 27 y 28, siguiendo el orden de AGENTS.md: tests en rojo, commit, código en verde, commit.

Se muestran los mensajes del agente, los comandos que corrió y un extracto de cada resultado. Las rutas personales se cambiaron por `~` y las contraseñas por `<oculto>`.


---

**Agente (14:27):** La base en memoria anda (36 tests existentes en verde). Arranco la rama `feature/pedidos-graphql`: primero los tests del esquema Zod en rojo.

> Write

```text
~\trabajo-final-programacion\tests\unitarios\nuevo-pedido.test.ts
```

```text
File created successfully at: ~\trabajo-final-programacion\tests\unitarios\nuevo-pedido.test.ts (file state is current in your context — no need to Read it back)
```

> Bash

```text
git checkout -q -b feature/pedidos-graphql && VITE_CONFIG_NATIVE_IGNORE_WARNING=true npx vitest run --config .local-tests/vitest.config.mts tests/unitarios/nuevo-pedido.test.ts 2>&1 | grep -E "✓|×|Tests|FAIL" | head -20
```

```text
× acepta el pedido del enunciado 21ms
     × CA-3: rechaza cantidad 0 con BAD_USER_INPUT 10ms
     × CA-4: rechaza cantidad 21 con BAD_USER_INPUT 4ms
     × CA-5: rechaza cantidad 1,5 con BAD_USER_INPUT 4ms
     × CA-6: rechaza cantidad negativa con BAD_USER_INPUT 7ms
     × CA-7: rechaza una lista vacia con BAD_USER_INPUT 2ms
     × CA-8: rechaza 21 items con BAD_USER_INPUT 3ms
     × CA-8: acepta 20 items de 20 unidades 3ms
     × CA-9: rechaza una mesa que no es un entero positivo 5ms
     × CA-10: rechaza un producto que no es un numero 4ms
     × CA-14: la mesa es opcional 3ms
⎯⎯⎯⎯⎯⎯ Failed Tests 11 ⎯⎯⎯⎯⎯⎯⎯
 FAIL  tests/unitarios/nuevo-pedido.test.ts > esquema de un pedido nuevo > acepta el pedido del enunciado
 FAIL  tests/unitarios/nuevo-pedido.test.ts > esquema de un pedido nuevo > CA-3: rechaza cantidad 0 con BAD_USER_INPUT
 FAIL  tests/unitarios/nuevo-pedido.test.ts > esquema de un pedido nuevo > CA-4: rechaza cantidad 21 con BAD_USER_INPUT
 FAIL  tests/unitarios/nuevo-pedido.test.ts > esquema de un pedido nuevo > CA-5: rechaza cantidad 1,5 con BAD_USER_INPUT
 FAIL  tests/unitarios/nuevo-pedido.test.ts > esquema de un pedido nuevo > CA-6: rechaza cantidad negativa con BAD
… (recortado)
```

> Bash

```text
git add tests/unitarios/nuevo-pedido.test.ts && git commit -q -m "test: esquema del pedido (rojo)" 2>&1 | grep -v warning; git log --oneline -1
```

```text
warning: in the working copy of 'tests/unitarios/nuevo-pedido.test.ts', LF will be replaced by CRLF the next time Git touches it
943448a test: esquema del pedido (rojo)
```

> Write

```text
~\trabajo-final-programacion\src\graphql\resolvers\pedido.ts
```

```text
The file ~\trabajo-final-programacion\src\graphql\resolvers\pedido.ts has been updated successfully. (file state is current in your context — no need to Read it back)
```

> Bash

```text
VITE_CONFIG_NATIVE_IGNORE_WARNING=true npx vitest run --config .local-tests/vitest.config.mts tests/unitarios/nuevo-pedido.test.ts 2>&1 | grep -E "✓|×|Tests|Error|expected" | head -30; npx tsc --noEmit 2>&1 | head
```

```text
Tests  11 passed (11)
```

> Bash

```text
git add src/graphql/resolvers/pedido.ts && git commit -q -m "feat: esquema del pedido (verde)" 2>&1 | grep -v warning; git log --oneline -1
```

```text
warning: in the working copy of 'src/graphql/resolvers/pedido.ts', LF will be replaced by CRLF the next time Git touches it
e24e2c2 feat: esquema del pedido (verde)
```

---

**Agente (14:30):** Esquema Zod en verde. Sigo con los tests de `crearPedido` contra el servidor (rojo).

> Write

```text
~\trabajo-final-programacion\tests\graphql\ayudas-pedidos.ts
```

> Write

```text
~\trabajo-final-programacion\tests\graphql\crear-pedido.test.ts
```

```text
File created successfully at: ~\trabajo-final-programacion\tests\graphql\ayudas-pedidos.ts (file state is current in your context — no need to Read it back)
```

```text
File created successfully at: ~\trabajo-final-programacion\tests\graphql\crear-pedido.test.ts (file state is current in your context — no need to Read it back)
```

> Bash

```text
VITE_CONFIG_NATIVE_IGNORE_WARNING=true npx vitest run --config .local-tests/vitest.config.mts tests/graphql/crear-pedido.test.ts 2>&1 | grep -E "✓|×|Tests |Error:" | head -30
```

```text
× CA-1: el pedido del enunciado queda PENDIENTE con total 17220 1501ms
     × CA-2: sin mesaId queda para retirar 7ms
     × CA-3: rechaza cantidad 0 con BAD_USER_INPUT 12ms
     × CA-4: rechaza cantidad 21 con BAD_USER_INPUT 6ms
     × CA-6: rechaza cantidad negativa con BAD_USER_INPUT 7ms
     × CA-7: rechaza una lista vacia con BAD_USER_INPUT 5ms
     × CA-8: rechaza 21 items con BAD_USER_INPUT 4ms
     × CA-9: una mesa que no existe da BAD_USER_INPUT 12ms
     × CA-10: un producto que no existe da BAD_USER_INPUT 4ms
     × CA-11: un producto dado de baja da BAD_USER_INPUT 9ms
     × CA-12: el mensaje no repite lo que se mando 4ms
     × CA-13: subtotal y total salen de calcularPrecio 7ms
⎯⎯⎯⎯⎯⎯ Failed Tests 12 ⎯⎯⎯⎯⎯⎯⎯
AssertionError: expected [ { …(4) } ] to be undefined
AssertionError: expected [ { …(4) } ] to be undefined
AssertionError: expected 'INTERNAL_SERVER_ERROR' to be 'BAD_USER_INPUT' // Object.is equality
AssertionError: expected 'INTERNAL_SERVER_ERROR' to be 'BAD_USER_INPUT' // Object.is equality
AssertionError: expected 'INTERNAL_SERVER_ERROR' to be 'BAD_USER_INPUT' // Object.is equality
AssertionError: expected 'INTERNAL_SERVER_ERROR' to be 'BAD_USER_INPUT' // Obj
… (recortado)
```

> Bash

```text
git add tests/graphql/ayudas-pedidos.ts tests/graphql/crear-pedido.test.ts && git commit -q -m "test: crear pedido (rojo)" 2>&1 | grep -v warning; git log --oneline -1
```

```text
warning: in the working copy of 'tests/graphql/ayudas-pedidos.ts', LF will be replaced by CRLF the next time Git touches it
warning: in the working copy of 'tests/graphql/crear-pedido.test.ts', LF will be replaced by CRLF the next time Git touches it
e81dbab test: crear pedido (rojo)
```

> Bash

```text
grep -n "NuevoPedidoInput = \|ItemPedidoInput = \|MutationCrearPedidoArgs\|QueryPedidosArgs = \|MesaPedidosArgs = " -A 6 src/graphql/tipos.generados.ts | head -50
```

```text
38:export type ItemPedidoInput = {
39-  cantidad: Scalars['Int']['input'];
40-  productoId: Scalars['ID']['input'];
41-};
42-
43-export type Mesa = {
44-  __typename?: 'Mesa';
--
51:export type MesaPedidosArgs = {
52-  estado?: InputMaybe<EstadoPedido>;
53-  limit?: InputMaybe<Scalars['Int']['input']>;
54-};
55-
56-export type Mutation = {
57-  __typename?: 'Mutation';
--
98:export type MutationCrearPedidoArgs = {
99-  input: NuevoPedidoInput;
100-};
101-
102-
103-export type MutationCrearProductoArgs = {
104-  input: ProductoInput;
--
134:export type NuevoPedidoInput = {
135-  items: Array<ItemPedidoInput>;
136-  mesaId?: InputMaybe<Scalars['Int']['input']>;
137-};
138-
139-export type Pedido = {
140-  __typename?: 'Pedido';
--
197:export type QueryPedidosArgs = {
198-  estado?: InputMaybe<EstadoPedido>;
199-  limit?: InputMaybe<Scalars['Int']['input']>;
200-  mesaId?: InputMaybe<Scalars['Int']['input']>;
201-};
202-
203-
--
429:  crearPedido?: Resolver<ResolversTypes['Pedido'], ParentType, ContextType, RequireFields<MutationCrearPedidoArgs, 'input'>>;
430-  crearProducto?: Resolver<ResolversTypes['Producto'], ParentType, ContextType, RequireFields<MutationCrearProductoArgs, 'inpu
… (recortado)
```

---

**Agente (14:31):** Ahora el servicio y el resolver (verde).

> Edit

```text
~\trabajo-final-programacion\src\services\pedidos.service.ts
```

> Edit

```text
~\trabajo-final-programacion\src\services\pedidos.service.ts
```

> Edit

```text
~\trabajo-final-programacion\src\graphql\resolvers\pedido.ts
```

> Edit

```text
~\trabajo-final-programacion\src\graphql\resolvers\pedido.ts
```

```text
The file ~\trabajo-final-programacion\src\services\pedidos.service.ts has been updated successfully.
```

```text
The file ~\trabajo-final-programacion\src\services\pedidos.service.ts has been updated successfully.
```

```text
The file ~\trabajo-final-programacion\src\graphql\resolvers\pedido.ts has been updated successfully. (file state is current in your context — no need to Read it back)
```

```text
The file ~\trabajo-final-programacion\src\graphql\resolvers\pedido.ts has been updated successfully. (file state is current in your context — no need to Read it back)
```

> Bash

```text
npx tsc --noEmit 2>&1 | head; VITE_CONFIG_NATIVE_IGNORE_WARNING=true npx vitest run --config .local-tests/vitest.config.mts tests/graphql/crear-pedido.test.ts tests/unitarios 2>&1 | grep -E "×|Tests |Error" | head -30
```

```text
Tests  59 passed (59)
```

---

**Agente (14:32):** Sí, voy commiteando en cada paso (spec → rojo → verde). Hasta ahora hay 9 commits: 5 de specs y 4 en `feature/pedidos-graphql`. Commiteo este verde.

> Bash

```text
git add src/services/pedidos.service.ts src/graphql/resolvers/pedido.ts && git commit -q -m "feat: crear pedido (verde)" 2>&1 | grep -v warning; git log --oneline main..HEAD
```

```text
warning: in the working copy of 'src/graphql/resolvers/pedido.ts', LF will be replaced by CRLF the next time Git touches it
99ad10d feat: crear pedido (verde)
e81dbab test: crear pedido (rojo)
e24e2c2 feat: esquema del pedido (verde)
943448a test: esquema del pedido (rojo)
b4969f6 spec: consultas costosas
aad13d8 spec: consultas profundas
8c83f01 spec: cola de la barra
853cee3 spec: seguir pedido
d5fddfa spec: crear pedido
```

---

**Agente (14:33):** Ahora F5 (seguir pedido): tests en rojo.

> Write

```text
~\trabajo-final-programacion\tests\graphql\seguir-pedido.test.ts
```

```text
File created successfully at: ~\trabajo-final-programacion\tests\graphql\seguir-pedido.test.ts (file state is current in your context — no need to Read it back)
```

> Bash

```text
VITE_CONFIG_NATIVE_IGNORE_WARNING=true npx vitest run --config .local-tests/vitest.config.mts tests/graphql/seguir-pedido.test.ts 2>&1 | grep -E "✓|×|Tests " | head -20
```

```text
× CA-1: un anonimo ve estado, items y total 206ms
     × CA-4: un pedido para retirar no tiene mesa 4ms
     × CA-5: un pedido de la mesa 4 trae su numero 4ms
     × CA-6: creadoEn es ISO 8601 9ms
     × CA-7: la mesa trae sus pedidos, los mas nuevos primero 17ms
     × CA-8: la mesa filtra por estado y respeta el limit 18ms
     × CA-9: un limit fuera de 1 a 50 da BAD_USER_INPUT 5ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 7 ⎯⎯⎯⎯⎯⎯⎯
      Tests  7 failed | 2 passed (9)
```

> Bash

```text
git add tests/graphql/seguir-pedido.test.ts && git commit -q -m "test: seguir pedido (rojo)" 2>&1 | grep -v warning; git log --oneline -1
```

```text
warning: in the working copy of 'tests/graphql/seguir-pedido.test.ts', LF will be replaced by CRLF the next time Git touches it
1f6e228 test: seguir pedido (rojo)
```

> Edit

```text
~\trabajo-final-programacion\src\services\pedidos.service.ts
```

> Edit

```text
~\trabajo-final-programacion\src\graphql\resolvers\pedido.ts
```

> Write

```text
~\trabajo-final-programacion\src\graphql\resolvers\mesa.ts
```

```text
The file ~\trabajo-final-programacion\src\services\pedidos.service.ts has been updated successfully.
```

```text
The file ~\trabajo-final-programacion\src\graphql\resolvers\pedido.ts has been updated successfully. (file state is current in your context — no need to Read it back)
```

```text
The file ~\trabajo-final-programacion\src\graphql\resolvers\mesa.ts has been updated successfully. (file state is current in your context — no need to Read it back)
```

---

**Agente (14:34):** Ojo: `unir` en `resolvers/index.ts` solo mezcla `Query` y `Mutation`, así que si `Pedido` aparece en dos archivos uno pisa al otro. Paso `Pedido.mesa` a `pedido.ts`.

> Write

```text
~\trabajo-final-programacion\src\graphql\resolvers\mesa.ts
```

> Edit

```text
~\trabajo-final-programacion\src\graphql\resolvers\pedido.ts
```

```text
The file ~\trabajo-final-programacion\src\graphql\resolvers\mesa.ts has been updated successfully. (file state is current in your context — no need to Read it back)
```

```text
The file ~\trabajo-final-programacion\src\graphql\resolvers\pedido.ts has been updated successfully. (file state is current in your context — no need to Read it back)
```

> Bash

```text
npx tsc --noEmit 2>&1 | head; VITE_CONFIG_NATIVE_IGNORE_WARNING=true npx vitest run --config .local-tests/vitest.config.mts 2>&1 | grep -E "×|Tests |Error|expected" | head -30
```

```text
Tests  69 passed (69)
```

> Bash

```text
python - <<'EOF'
import io
p='specs/005-seguir-pedido/plan.md'
s=io.open(p,encoding='utf-8').read()
s=s.replace("""- `ItemPedido.subtotal`: `precio_unitario × cantidad`, entero.

En `src/graphql/resolvers/mesa.ts`:

- `Pedido.mesa`: `null` si `mesa_id` es `null`; si no, `pedidos.mesa(mesa_id)`.
- `Mesa.pedidos(estado, limit)`""","""- `ItemPedido.subtotal`: `precio_unitario × cantidad`, entero.
- `Pedido.mesa`: `null` si `mesa_id` es `null`; si no, `pedidos.obtenerMesa(mesa_id)`. Va en este archivo y no en `mesa.ts`: `resolvers/index.ts` junta campo por campo sólo `Query` y `Mutation`, y un segundo `Pedido` en otro archivo pisaría al primero.

En `src/graphql/resolvers/mesa.ts`:

- `Mesa.pedidos(estado, limit)`""")
s=s.replace("- `mesa(id)`: la fila de la mesa o `null`.","- `obtenerMesa(id)
… (recortado)
```

```text
warning: in the working copy of 'specs/005-seguir-pedido/plan.md', LF will be replaced by CRLF the next time Git touches it
warning: in the working copy of 'specs/005-seguir-pedido/tasks.md', LF will be replaced by CRLF the next time Git touches it
warning: in the working copy of 'src/graphql/resolvers/mesa.ts', LF will be replaced by CRLF the next time Git touches it
warning: in the working copy of 'src/graphql/resolvers/pedido.ts', LF will be replaced by CRLF the next time Git touches it
 specs/005-seguir-pedido/plan.md  | 10 ++++-----
 specs/005-seguir-pedido/tasks.md |  2 +-
 src/graphql/resolvers/mesa.ts    | 17 ++++++++++++--
 src/graphql/resolvers/pedido.ts  | 35 +++++++++++++++++++++++++++++
 src/services/pedidos.service.ts  | 48 ++++++++++++++++++++++++++++++++++++++++
 5 files changed, 104 insertions(+), 8 deletions(-)
28:- [ ] T006 [CA-4, CA-5, CA-7 a CA-9] `listarDeMesa` en el servicio; `Pedido.mesa` en `resolvers/pedido.ts` y `Mesa.pedidos` en `resolvers/mesa.ts` · pone en verde T003 y T004
[This command modified 2 files you've previously read: specs\005-seguir-pedido\tasks.md, specs\005-seguir-pedido\plan.md. Call Read before editing.]
```

> Bash

```text
git add specs/005-seguir-pedido/plan.md specs/005-seguir-pedido/tasks.md && git commit -q -m "spec: pedido.mesa se resuelve en pedido.ts" && git add src/services/pedidos.service.ts src/graphql/resolvers/pedido.ts src/graphql/resolvers/mesa.ts && git commit -q -m "feat: seguir pedido (verde)"; git log --oneline -3
```

```text
warning: in the working copy of 'specs/005-seguir-pedido/plan.md', LF will be replaced by CRLF the next time Git touches it
warning: in the working copy of 'specs/005-seguir-pedido/tasks.md', LF will be replaced by CRLF the next time Git touches it
warning: in the working copy of 'src/graphql/resolvers/mesa.ts', LF will be replaced by CRLF the next time Git touches it
warning: in the working copy of 'src/graphql/resolvers/pedido.ts', LF will be replaced by CRLF the next time Git touches it
ff342e9 feat: seguir pedido (verde)
faf5260 spec: pedido.mesa se resuelve en pedido.ts
1f6e228 test: seguir pedido (rojo)
```

---

**Agente (14:35):** F5 en verde. Ahora migro a `/graphql` los tests de pedidos del TP4 y la batería del navegador (#5, #7, #8, #9). Primero veo qué responde Apollo en esos casos.

> Bash

```text
mkdir -p .local-tests/sondas && cat > tests/graphql/zz-sonda.test.ts <<'EOF'
import request from 'supertest';
import { it } from 'vitest';
import app from '../../src/app';
it('sonda', async () => {
  const q = 'mutation C($input: NuevoPedidoInput!) { crearPedido(input: $input) { id } }';
  const a = await request(app).post('/graphql').set('Content-Type','application/json').send({ query: q, variables: { input: { items: [{ productoId: '1', cantidad: '<script>alert(1)</script>' }] } } });
  console.log('VAR', a.status, JSON.stringify(a.body));
  const b = await request(app).post('/graphql').set('Content-Type','text/plain').send(JSON.stringify({ query: '{ __typename }' }));
  console.log('TEXT', b.status, b.text.slice(0,300));
  const c = await request(app).get('/graphql?query=' + encodeURICom
… (recortado)
```

```text
(Bash completed with no output)
```

> Bash

```text
cat > tests/graphql/zz-sonda.test.ts <<'EOF'
import request from 'supertest';
import { it } from 'vitest';
import app from '../../src/app';
it('sonda', async () => {
  const q = 'mutation C($input: NuevoPedidoInput!) { crearPedido(input: $input) { id } }';
  const a = await request(app).post('/graphql').set('Content-Type','application/json').send({ query: q, variables: { input: { items: [{ productoId: '1', cantidad: '<script>alert(1)</script>' }] } } });
  process.stdout.write('VAR ' + a.status + ' ' + JSON.stringify(a.body) + '\n');
  const b = await request(app).post('/graphql').set('Content-Type','text/plain').send(JSON.stringify({ query: '{ __typename }' }));
  process.stdout.write('TEXT ' + b.status + ' ' + b.text.slice(0,300) + '\n');
  const c = await request(app).get('/graphql?quer
… (recortado)
```

```text
VAR 200 {"errors":[{"message":"Variable \"$input\" got invalid value \"<script>alert(1)</script>\" at \"input.items[0].cantidad\"; Int cannot represent non-integer value: \"<script>alert(1)</script>\"","locations":[{"line":1,"column":12}],"extensions":{"code":"BAD_USER_INPUT"}}]}
TEXT 400 {"errors":[{"message":"This operation has been blocked as a potential Cross-Site Request Forgery (CSRF). Please either specify a 'content-type' header (with a type that is not one of application/x-www-form-urlencoded, multipart/form-data, text/plain) or provide a non-empty value for one of the follo
GETMUT 405 {"errors":[{"message":"GET requests only support query operations, not mutation operations","extensions":{"code":"BAD_REQUEST"}}]}
CAMPO 400 {"errors":[{"message":"Cannot query field \"estadoo\" on type \"Pedido\". Did you mean \"estado\"?","locations":[{"line":1,"column":21}],"extensions":{"code":"GRAPHQL_VALIDATION_FAILED"}}]}
```

> Write

```text
~\trabajo-final-programacion\tests\graphql\pedidos-del-tp4.test.ts
```

> Write

```text
~\trabajo-final-programacion\tests\seguridad-graphql\cantidades.test.ts
```

> Write

```text
~\trabajo-final-programacion\tests\seguridad-graphql\navegador.test.ts
```

```text
File created successfully at: ~\trabajo-final-programacion\tests\graphql\pedidos-del-tp4.test.ts (file state is current in your context — no need to Read it back)
```

```text
File created successfully at: ~\trabajo-final-programacion\tests\seguridad-graphql\cantidades.test.ts (file state is current in your context — no need to Read it back)
```

```text
File created successfully at: ~\trabajo-final-programacion\tests\seguridad-graphql\navegador.test.ts (file state is current in your context — no need to Read it back)
```

> Bash

```text
npx tsc --noEmit 2>&1 | head; VITE_CONFIG_NATIVE_IGNORE_WARNING=true npx vitest run --config .local-tests/vitest.config.mts tests/graphql/pedidos-del-tp4.test.ts tests/seguridad-graphql 2>&1 | grep -E "✓|×|↓|Tests |Error|expected" | head -30
```

```text
Tests  11 passed | 1 todo (12)
```

> Bash

```text
git add tests/graphql/pedidos-del-tp4.test.ts && git commit -q -m "test: pedidos del tp4 por graphql" && git add tests/seguridad-graphql/cantidades.test.ts && git commit -q -m "test: cantidades del pedido por graphql (falla 9)" && git add tests/seguridad-graphql/navegador.test.ts && git commit -q -m "test: xss y csrf por graphql"; git log --oneline -3
```

```text
warning: in the working copy of 'tests/graphql/pedidos-del-tp4.test.ts', LF will be replaced by CRLF the next time Git touches it
warning: in the working copy of 'tests/seguridad-graphql/cantidades.test.ts', LF will be replaced by CRLF the next time Git touches it
warning: in the working copy of 'tests/seguridad-graphql/navegador.test.ts', LF will be replaced by CRLF the next time Git touches it
a04fea6 test: xss y csrf por graphql
7a3f099 test: cantidades del pedido por graphql (falla 9)
3646c2b test: pedidos del tp4 por graphql
```

---

**Agente (14:39):** `feature/pedidos-graphql` terminada (F4 + F5 + migración del TP4). Paso a `feature/cola-de-la-barra` (F6): tests de transiciones en rojo.

> Write

```text
~\trabajo-final-programacion\tests\unitarios\transiciones.test.ts
```

> Bash

```text
git checkout -q -b feature/cola-de-la-barra && VITE_CONFIG_NATIVE_IGNORE_WARNING=true npx vitest run --config .local-tests/vitest.config.mts tests/unitarios/transiciones.test.ts 2>&1 | grep -E "Tests " ; git add tests/unitarios/transiciones.test.ts && git commit -q -m "test: transiciones de estado (rojo)" 2>&1 | grep -v warning; git log --oneline -1
```

```text
File created successfully at: ~\trabajo-final-programacion\tests\unitarios\transiciones.test.ts (file state is current in your context — no need to Read it back)
```

```text
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 8 ⎯⎯⎯⎯⎯⎯⎯
      Tests  8 failed (8)
warning: in the working copy of 'tests/unitarios/transiciones.test.ts', LF will be replaced by CRLF the next time Git touches it
cb3a110 test: transiciones de estado (rojo)
```

> Edit

```text
~\trabajo-final-programacion\src\services\pedidos.service.ts
```

> Bash

```text
npx tsc --noEmit 2>&1 | head -5; VITE_CONFIG_NATIVE_IGNORE_WARNING=true npx vitest run --config .local-tests/vitest.config.mts tests/unitarios/transiciones.test.ts 2>&1 | grep -E "Tests |×"
```

```text
The file ~\trabajo-final-programacion\src\services\pedidos.service.ts has been updated successfully.
```

```text
Tests  8 passed (8)
```

> Bash

```text
git add src/services/pedidos.service.ts && git commit -q -m "feat: transiciones de estado (verde)" 2>&1 | grep -v warning; git log --oneline -1
```

```text
ecb9bcc feat: transiciones de estado (verde)
```

---

**Agente (14:41):** Transiciones en verde. Ahora los tests de `pedidos` y `cambiarEstadoPedido` con los cuatro contextos (rojo).

> Write

```text
~\trabajo-final-programacion\tests\graphql\cola-de-la-barra.test.ts
```

> Bash

```text
npx tsc --noEmit 2>&1 | head -5; VITE_CONFIG_NATIVE_IGNORE_WARNING=true npx vitest run --config .local-tests/vitest.config.mts tests/graphql/cola-de-la-barra.test.ts 2>&1 | grep -E "✓|×|Tests "
```

```text
File created successfully at: ~\trabajo-final-programacion\tests\graphql\cola-de-la-barra.test.ts (file state is current in your context — no need to Read it back)
```

```text
× CA-8: barista, mozo y admin ven la cola en orden de llegada 455ms
     × CA-9: sin sesion da UNAUTHENTICATED 67ms
     × CA-10: un cliente recibe FORBIDDEN 59ms
     × CA-11: filtra por mesa 79ms
     × CA-12: respeta el limit y rechaza uno fuera de 1 a 50 77ms
     × CA-13: barista y admin avanzan el estado 109ms
     × CA-13: un pedido pendiente se puede cancelar 73ms
     × CA-14: un mozo recibe FORBIDDEN 81ms
     × CA-15: sin sesion da UNAUTHENTICATED y un cliente FORBIDDEN 78ms
     × CA-16: una transicion invalida da BAD_USER_INPUT y no cambia nada 52ms
     × CA-17: un id inexistente da NOT_FOUND 41ms
⎯⎯⎯⎯⎯⎯ Failed Tests 11 ⎯⎯⎯⎯⎯⎯⎯
      Tests  11 failed (11)
```

> Bash

```text
git add tests/graphql/cola-de-la-barra.test.ts && git commit -q -m "test: cola de la barra (rojo)" 2>&1 | grep -v warning; git log --oneline -1
```

```text
warning: in the working copy of 'tests/graphql/cola-de-la-barra.test.ts', LF will be replaced by CRLF the next time Git touches it
6e41206 test: cola de la barra (rojo)
```

---

**Agente (14:42):** Implemento `listarCola`, `avanzarEstado` y los dos resolvers.

> Edit

```text
~\trabajo-final-programacion\src\services\pedidos.service.ts
```

> Edit

```text
~\trabajo-final-programacion\src\graphql\resolvers\pedido.ts
```

> Edit

```text
~\trabajo-final-programacion\src\graphql\resolvers\pedido.ts
```

> Edit

```text
~\trabajo-final-programacion\src\graphql\resolvers\pedido.ts
```

> Edit

```text
~\trabajo-final-programacion\src\graphql\resolvers\pedido.ts
```

```text
The file ~\trabajo-final-programacion\src\services\pedidos.service.ts has been updated successfully.
```

```text
The file ~\trabajo-final-programacion\src\graphql\resolvers\pedido.ts has been updated successfully. (file state is current in your context — no need to Read it back)
```

```text
The file ~\trabajo-final-programacion\src\graphql\resolvers\pedido.ts has been updated successfully. (file state is current in your context — no need to Read it back)
```

```text
The file ~\trabajo-final-programacion\src\graphql\resolvers\pedido.ts has been updated successfully. (file state is current in your context — no need to Read it back)
```

```text
The file ~\trabajo-final-programacion\src\graphql\resolvers\pedido.ts has been updated successfully. (file state is current in your context — no need to Read it back)
```

> Bash

```text
npx tsc --noEmit 2>&1 | head -5; VITE_CONFIG_NATIVE_IGNORE_WARNING=true npx vitest run --config .local-tests/vitest.config.mts 2>&1 | grep -E "×|Tests |AssertionError|Error:" | head -20
```

```text
Command did not complete within its 300s timeout and was moved to the background (ID: b62246h8s). Output is being written to: ~\AppData\Local\Temp\claude\a592ba48134e72e7\730cdb8a-b32f-4009-8ee0-12f2f96d1d69\tasks\b62246h8s.output. You will be notified when it completes. It is running now: do not start a second copy while it runs. No output had been read from it when it was moved. A program that buffers its output, or a pipe into one such as tail, can keep the output file empty until the command finishes. To check interim output, use Read on that file path.
```

> Read

```text
~\AppData\Local\Temp\claude\a592ba48134e72e7\730cdb8a-b32f-4009-8ee0-12f2f96d1d69\tasks\b62246h8s.output
```

```text
<system-reminder>Warning: the file exists but the contents are empty.</system-reminder>
```

> Bash

```text
sed -n 1,80p src/public/admin.html; grep -n "login\|function \|consultar(" src/public/js/admin.js | head -60
```

```text
<!DOCTYPE html>
<html lang="es-AR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Panel — Cafetería Origen</title>
  <link rel="stylesheet" href="/css/styles.css">
  <link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text y='.9em' font-size='90'>&#9749;</text></svg>">
</head>
<body class="admin-body">

<header class="site-header admin-header">
  <div class="wrap header-inner">
    <a class="brand" href="/">
      <span class="brand-mark">O</span>
      <span class="brand-text">
        <strong>Origen</strong>
        <small>panel de administración</small>
      </span>
    </a>
    <div class="admin-user" id="admin-user"></div>
  </div>
</header>

<main class="admin-main">
  <div class="wrap">

    <!-- ============ LOGIN ============ -->
    <section class="card login-card" id="vista-login">
      <h1>Iniciar sesión</h1>
      <p class="muted">Acceso al panel de la cafetería.</p>
      <form id="form-login" novalidate>
        <label class="field">
          <span>Usuario</span>
          <input type="text" id="login-usuario" name="username" required placeholde
… (recortado)
```

> Read

```text
~\AppData\Local\Temp\claude\a592ba48134e72e7\730cdb8a-b32f-4009-8ee0-12f2f96d1d69\tasks\b62246h8s.output
```

```text
<system-reminder>Warning: the file exists but the contents are empty.</system-reminder>
```

> TaskStop

```text
{"task_id": "b62246h8s"}
```

```text
{"message":"Successfully stopped task: b62246h8s (npx tsc --noEmit 2>&1 | head -5; VITE_CONFIG_NATIVE_IGNORE_WARNING=true npx vitest run --config .local-tests/vitest.config.mts 2>&1 | grep -E \"×|Tests |AssertionError|Error:\" | head -20)","task_id":"b62246h8s","task_type":"local_bash","command":"npx tsc --noEmit 2>&1 | head -5; VITE_CONFIG_NATIVE_IGNORE_WARNING=true npx vitest run --config .local-tests/vitest.config.mts 2>&1 | grep -E \"×|Tests |AssertionError|Error:\" | head -20"}
```

> Bash

```text
timeout 150 env VITE_CONFIG_NATIVE_IGNORE_WARNING=true npx vitest run --config .local-tests/vitest.config.mts tests/graphql/cola-de-la-barra.test.ts > .local-tests/salida.txt 2>&1; grep -E "✓|×|Tests |Error" .local-tests/salida.txt | head -30
```

```text
× CA-11: filtra por mesa 57ms
     × CA-12: respeta el limit y rechaza uno fuera de 1 a 50 46ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 2 ⎯⎯⎯⎯⎯⎯⎯
AssertionError: expected 'mesaId: La mesa no es válida.' to be 'La mesa no es válida.' // Object.is equality
AssertionError: expected 'limite: El límite debe estar entre 1 …' to be 'El límite debe estar entre 1 y 50.' // Object.is equality
      Tests  2 failed | 9 passed (11)
```

---

**Agente (14:50):** Casi todo en verde; dos mensajes salían con el prefijo del campo (`mesaId: …`). Lo corrijo validando cada argumento por separado.

> Bash

```text
python - <<'EOF'
import io
p='src/graphql/resolvers/pedido.ts'
s=io.open(p,encoding='utf-8').read()
s=s.replace("""const esquemaFiltrosDeCola = z.object({
  mesaId: z.number({ error: MENSAJE_MESA }).int({ error: MENSAJE_MESA }).positive({ error: MENSAJE_MESA }).nullish(),
  limite: esquemaLimite,
});
""","""const esquemaMesaId = z
  .number({ error: MENSAJE_MESA })
  .int({ error: MENSAJE_MESA })
  .positive({ error: MENSAJE_MESA })
  .nullish();
""")
s=s.replace("""      const filtros = validar(esquemaFiltrosDeCola, { mesaId, limite: limit ?? 20 });
      return pedidos.listarCola({ ...filtros, estado });""","""      // Cada argumento por separado: así el mensaje no lleva el nombre del campo.
      return pedidos.listarCola({
        mesaId: validar(esquemaMesaId, mesaId),
        estado,
… (recortado)
```

```text
21:  mesaId: esquemaMesaId,
40:export const esquemaLimite = z
46:const esquemaMesaId = z
67:        mesaId: validar(esquemaMesaId, mesaId),
```

> Read

```text
~\trabajo-final-programacion\src\graphql\resolvers\pedido.ts
```

```text
1	import { z } from 'zod';
2	
3	import * as pedidos from '../../services/pedidos.service';
4	import { errorDeEntrada, noEncontrado, validar } from '../errores';
5	import { requiereRol } from '../permisos';
6	import type { Resolvers } from '../tipos.generados';
7	
8	const MAX_ITEMS = 20;
9	const MAX_CANTIDAD = 20;
10	
11	const MENSAJE_MESA = 'La mesa no es válida.';
12	const MENSAJE_ITEMS = `El pedido debe tener entre 1 y ${MAX_ITEMS} ítems.`;
13	const MENSAJE_PRODUCTO = 'Uno de los productos del pedido no existe.';
14	const MENSAJE_CANTIDAD = `La cantidad debe estar entre 1 y ${MAX_CANTIDAD}.`;
15	
16	/**
17	 * Entrada de crearPedido. Los mensajes son fijos: nunca repiten lo que mandó
18	 * el cliente (fallas 5 y 7 del TP4).
19	 */
20	export const esquemaNuevoPedido = z.object({
21	  mesaId: esquemaMesaId,
22	  items: z
23	    .array(
24	      z.object({
25	        // Un ID de GraphQL llega como texto: sólo se aceptan dígitos.
26	        productoId: z.string({ error: MENSAJE_PRODUCTO }).regex(/^\d{1,9}$/, { error: MENSAJE_PRODUCTO }),
27	        cantidad: z
28	          .number({ error: MENSAJE_CANTIDAD })
29	          .int({ error: MENSAJE_CANTIDAD })
30	          .min(1, { error:
… (recortado)
```

> Bash

```text
python - <<'EOF'
import io
p='src/graphql/resolvers/pedido.ts'
s=io.open(p,encoding='utf-8').read()
bloque="""const esquemaMesaId = z
  .number({ error: MENSAJE_MESA })
  .int({ error: MENSAJE_MESA })
  .positive({ error: MENSAJE_MESA })
  .nullish();

"""
s=s.replace(bloque,"")
s=s.replace("/**\n * Entrada de crearPedido.", "/** Una mesa del salón por su id; ausente o null es para retirar. */\n"+bloque+"/**\n * Entrada de crearPedido.")
io.open(p,'w',encoding='utf-8',newline='\n').write(s)
EOF
sed -n 14,25p src/graphql/resolvers/pedido.ts; npx tsc --noEmit 2>&1 | head -5; timeout 250 env VITE_CONFIG_NATIVE_IGNORE_WARNING=true npx vitest run --config .local-tests/vitest.config.mts > .local-tests/salida.txt 2>&1; grep -E "×|Tests |Test Files|Error" .local-tests/salida.txt | head
```

```text
const MENSAJE_CANTIDAD = `La cantidad debe estar entre 1 y ${MAX_CANTIDAD}.`;

/** Una mesa del salón por su id; ausente o null es para retirar. */
const esquemaMesaId = z
  .number({ error: MENSAJE_MESA })
  .int({ error: MENSAJE_MESA })
  .positive({ error: MENSAJE_MESA })
  .nullish();

/**
 * Entrada de crearPedido. Los mensajes son fijos: nunca repiten lo que mandó
 * el cliente (fallas 5 y 7 del TP4).
 Test Files  15 passed (15)
      Tests  99 passed | 1 todo (100)
```

---

**Agente (14:51):** Todo en verde (99 tests). Commiteo y agrego los dos tests del TP4 que faltaban (listar pedidos y cambiar estado), que necesitaban la cola.

> Bash

```text
git add src/services/pedidos.service.ts src/graphql/resolvers/pedido.ts && git commit -q -m "feat: cola de la barra (verde)" 2>&1 | grep -v warning; git log --oneline -1
```

```text
warning: in the working copy of 'src/graphql/resolvers/pedido.ts', LF will be replaced by CRLF the next time Git touches it
f7358c6 feat: cola de la barra (verde)
```

> Bash

```text
python - <<'EOF'
import io
p='tests/graphql/pedidos-del-tp4.test.ts'
s=io.open(p,encoding='utf-8').read()
s=s.replace("""import { idDeMesa, idDeProducto, MUFFIN } from './ayudas-pedidos';""","""import { barista } from './ayudas';
import { ejecutar, idDeMesa, idDeProducto, MUFFIN } from './ayudas-pedidos';""")
s=s.rstrip()
assert s.endswith('});\n});') or s.endswith('});')
s=s[:-len('});')].rstrip()+"""

  // En el TP4 cualquiera listaba y cambiaba pedidos; ahora es del personal (specs/006).
  it('el personal lista los pedidos de todas las mesas', async () => {
    await crear(2, [{ nombre: MUFFIN, cantidad: 1 }]);
    await crear(6, [{ nombre: MUFFIN, cantidad: 1 }]);

    const respuesta = await ejecutar<{ pedidos: { id: string }[] }>(
      'query Pedidos { pedidos(limit: 50) { id } }',

… (recortado)
```

```text
Tests  5 passed (5)
```

> Bash

```text
git add tests/graphql/pedidos-del-tp4.test.ts && git commit -q -m "test: listar y cambiar estado del tp4 por graphql" 2>&1 | grep -v warning; git log --oneline -1
```

```text
warning: in the working copy of 'tests/graphql/pedidos-del-tp4.test.ts', LF will be replaced by CRLF the next time Git touches it
08773b4 test: listar y cambiar estado del tp4 por graphql
```

> Bash

```text
npm run check:security 2>&1 | tail -8
```

```text
────────────────────────────────────────────────────────────
  ✔ Todos los controles críticos están cubiertos (37/37).
  ○ 1 control(es) recomendado(s) pendientes.

  Recordá: este script sólo analiza el código. No explotás nada,
  observás los síntomas desde la interfaz y recién ahí corregís.
```

---

**Agente (14:52):** F6 terminada. Paso a `feature/limites-de-consulta` (#27 y #28). Primero "observo" la falla: mido una consulta de 8 niveles y una de listas grandes antes de corregir.

> Bash

```text
git checkout -q -b feature/limites-de-consulta && cat > tests/graphql/zz-sonda.test.ts <<'EOF'
import { it } from 'vitest';
import { crearEnMesa } from '../../src/services/pedidos.service';
import { sembrar, resetear } from '../../src/services/entorno-test.service';
import { barista } from './ayudas';
import { ejecutar, idDeMesa, idDeProducto, MUFFIN, ESPRESSO_MEDIANO_COLOMBIA } from './ayudas-pedidos';
it('sonda', async () => {
  await resetear(); await sembrar();
  const m = await idDeProducto(MUFFIN); const e = await idDeProducto(ESPRESSO_MEDIANO_COLOMBIA);
  let id = '';
  for (let i = 0; i < 30; i++) { const r = await crearEnMesa({ mesaId: await idDeMesa(4), items: [{ productoId: m, cantidad: 1 }, { productoId: e, cantidad: 2 }, { productoId: m, cantidad: 3 }] }); if ('pedido' in r) i
… (recortado)
```

```text
PROFUNDA ms=46953 bytes=615432 errores=0
COSTOSA ms=34 bytes=167 errores=1
```

> Bash

```text
cat > tests/graphql/zz-sonda.test.ts <<'EOF'
import { it } from 'vitest';
import { crearEnMesa } from '../../src/services/pedidos.service';
import { sembrar, resetear } from '../../src/services/entorno-test.service';
import { barista } from './ayudas';
import { ejecutar, idDeMesa, idDeProducto, MUFFIN, ESPRESSO_MEDIANO_COLOMBIA } from './ayudas-pedidos';
it('sonda', async () => {
  await resetear(); await sembrar();
  const m = await idDeProducto(MUFFIN); const e = await idDeProducto(ESPRESSO_MEDIANO_COLOMBIA);
  for (let i = 0; i < 50; i++) { await crearEnMesa({ mesaId: await idDeMesa(4), items: [{ productoId: m, cantidad: 1 }, { productoId: e, cantidad: 2 }, { productoId: m, cantidad: 3 }] }); }
  const costosa = `query { pedidos(limit: 50) { id estado total creadoEn items { cantidad sub
… (recortado)
```

```text
COSTOSA ms=19355 bytes=540763 errores=0
```

---

**Agente (14:55):** Medido: la consulta de 8 niveles tardó ~47 s y devolvió ~615 KB con solo 30 pedidos; la de listas anidadas, ~19 s y ~540 KB con 50 pedidos. Ahora los tests de #27 en rojo.

> Write

```text
~\trabajo-final-programacion\tests\seguridad-graphql\consultas-del-sitio.ts
```

> Write

```text
~\trabajo-final-programacion\tests\unitarios\profundidad.test.ts
```

> Write

```text
~\trabajo-final-programacion\tests\seguridad-graphql\consultas-profundas.test.ts
```

```text
File created successfully at: ~\trabajo-final-programacion\tests\seguridad-graphql\consultas-del-sitio.ts (file state is current in your context — no need to Read it back)
```

```text
File created successfully at: ~\trabajo-final-programacion\tests\unitarios\profundidad.test.ts (file state is current in your context — no need to Read it back)
```

```text
File created successfully at: ~\trabajo-final-programacion\tests\seguridad-graphql\consultas-profundas.test.ts (file state is current in your context — no need to Read it back)
```

> Bash

```text
timeout 200 env VITE_CONFIG_NATIVE_IGNORE_WARNING=true npx vitest run --config .local-tests/vitest.config.mts tests/unitarios/profundidad.test.ts tests/seguridad-graphql/consultas-profundas.test.ts > .local-tests/salida.txt 2>&1; grep -E "✓|×|Tests |TypeError" .local-tests/salida.txt | head -30
```

```text
× CA-1: profundidad 7 se rechaza 436ms
     × CA-2: con profundidad 7 no corre ningun resolver 37ms
     × CA-4: se cuenta la profundidad dentro de fragmentos 22ms
     × CA-5: se cuenta dentro de fragmentos en linea 29ms
     × CA-6: una mutacion profunda se rechaza 32ms
     × el mensaje no repite la consulta 17ms
     × cuenta el campo raiz como un nivel 23ms
     × CA-8: una consulta de ocho niveles tiene profundidad 8 4ms
     × toma el camino mas largo 2ms
     × CA-4: los fragmentos con nombre suman sus campos 6ms
     × CA-5: los fragmentos en linea no suman un nivel 2ms
     × los campos de introspeccion no cuentan 2ms
     × no se cuelga con fragmentos ciclicos 2ms
     × con varias operaciones devuelve la mas profunda 2ms
⎯⎯⎯⎯⎯⎯ Failed Tests 14 ⎯⎯⎯⎯⎯⎯⎯
TypeError: profundidadDe is not a function
TypeError: profundidadDe is not a function
TypeError: profundidadDe is not a function
TypeError: profundidadDe is not a function
TypeError: profundidadDe is not a function
TypeError: profundidadDe is not a function
TypeError: profundidadDe is not a function
TypeError: profundidadDe is not a function
      Tests  14 failed | 2 passed (16)
```

> Bash

```text
grep -A8 "CA-2: con profundidad 7" .local-tests/salida.txt | grep -E "Error|expected" | head -3; git add tests/seguridad-graphql/consultas-del-sitio.ts tests/unitarios/profundidad.test.ts tests/seguridad-graphql/consultas-profundas.test.ts && git commit -q -m "test: consultas profundas (rojo)" 2>&1 | grep -v warning; git log --oneline -1
```

```text
AssertionError: expected "obtener" to not be called at all, but actually been called 1 times
warning: in the working copy of 'tests/seguridad-graphql/consultas-del-sitio.ts', LF will be replaced by CRLF the next time Git touches it
warning: in the working copy of 'tests/seguridad-graphql/consultas-profundas.test.ts', LF will be replaced by CRLF the next time Git touches it
warning: in the working copy of 'tests/unitarios/profundidad.test.ts', LF will be replaced by CRLF the next time Git touches it
3e361c7 test: consultas profundas (rojo)
```

> Write

```text
~\trabajo-final-programacion\src\graphql\seguridad.ts
```

> Bash

```text
npx tsc --noEmit 2>&1 | head -5; timeout 250 env VITE_CONFIG_NATIVE_IGNORE_WARNING=true npx vitest run --config .local-tests/vitest.config.mts > .local-tests/salida.txt 2>&1; grep -E "×|Tests |Test Files|Error" .local-tests/salida.txt | head
```

```text
The file ~\trabajo-final-programacion\src\graphql\seguridad.ts has been updated successfully. (file state is current in your context — no need to Read it back)
```

```text
Test Files  17 passed (17)
      Tests  117 passed | 1 todo (118)
```

> Bash

```text
git add src/graphql/seguridad.ts && git commit -q -m "feat: consultas profundas (verde)" 2>&1 | grep -v warning; git log --oneline -1
```

```text
warning: in the working copy of 'src/graphql/seguridad.ts', LF will be replaced by CRLF the next time Git touches it
0a55100 feat: consultas profundas (verde)
```

---

**Agente (14:59):** #27 en verde. Ahora #28 (costo + `limit` máximo 50): tests en rojo.

> Write

```text
~\trabajo-final-programacion\tests\unitarios\costo.test.ts
```

> Write

```text
~\trabajo-final-programacion\tests\seguridad-graphql\consultas-costosas.test.ts
```

> Bash

```text
timeout 200 env VITE_CONFIG_NATIVE_IGNORE_WARNING=true npx vitest run --config .local-tests/vitest.config.mts tests/unitarios/costo.test.ts tests/seguridad-graphql/consultas-costosas.test.ts > .local-tests/salida.txt 2>&1; grep -E "✓|×|Tests " .local-tests/salida.txt | head -30
```

```text
File created successfully at: ~\trabajo-final-programacion\tests\unitarios\costo.test.ts (file state is current in your context — no need to Read it back)
```

```text
File created successfully at: ~\trabajo-final-programacion\tests\seguridad-graphql\consultas-costosas.test.ts (file state is current in your context — no need to Read it back)
```

```text
× CA-2: una consulta que pasa el tope da TOO_MANY_REQUESTS 170ms
     × CA-3: no corre ningun resolver 14ms
     × CA-4: limit 500 se rechaza en la consulta y en las variables 16ms
     × CA-5: limit 0 o negativo se rechaza 2ms
     × CA-1: cada campo suma y cada lista multiplica por su limit 9ms
     × CA-1: una lista sin limit usa el valor por defecto del esquema 1ms
     × CA-1: un campo que no es lista no multiplica 1ms
     × CA-4: un limit de las variables se tiene en cuenta 1ms
     × CA-4: cuenta los limit fuera de 1 a 50, en la consulta o en las variables 0ms
     × CA-6: cada alias suma su parte 0ms
     × CA-7: los fragmentos cuestan lo mismo que escritos de corrido 0ms
     × los campos de introspeccion no suman 1ms
     × CA-8: la barra y el menu quedan por debajo del tope 2ms
⎯⎯⎯⎯⎯⎯ Failed Tests 13 ⎯⎯⎯⎯⎯⎯⎯
      Tests  13 failed | 2 passed (15)
```

> Bash

```text
git add tests/unitarios/costo.test.ts tests/seguridad-graphql/consultas-costosas.test.ts && git commit -q -m "test: consultas costosas (rojo)" 2>&1 | grep -v warning; git log --oneline -1
```

```text
warning: in the working copy of 'tests/seguridad-graphql/consultas-costosas.test.ts', LF will be replaced by CRLF the next time Git touches it
warning: in the working copy of 'tests/unitarios/costo.test.ts', LF will be replaced by CRLF the next time Git touches it
e0cc1cf test: consultas costosas (rojo)
```

---

**Agente (15:00):** Implemento el cálculo de costo y el plugin.

> Edit

```text
~\trabajo-final-programacion\src\graphql\seguridad.ts
```

> Edit

```text
~\trabajo-final-programacion\src\graphql\seguridad.ts
```

> Edit

```text
~\trabajo-final-programacion\src\graphql\seguridad.ts
```

> Bash

```text
python - <<'EOF'
import io
p='src/graphql/servidor.ts'
s=io.open(p,encoding='utf-8').read()
s=s.replace("import { formatearError, reglasDeValidacion } from './seguridad';","import { formatearError, pluginsDeSeguridad, reglasDeValidacion } from './seguridad';")
s=s.replace("    validationRules: reglasDeValidacion,\n","    validationRules: reglasDeValidacion,\n    plugins: pluginsDeSeguridad,\n")
io.open(p,'w',encoding='utf-8',newline='\n').write(s)
EOF
git diff --stat src/graphql/servidor.ts; npx tsc --noEmit 2>&1 | head; timeout 250 env VITE_CONFIG_NATIVE_IGNORE_WARNING=true npx vitest run --config .local-tests/vitest.config.mts > .local-tests/salida.txt 2>&1; grep -E "×|Tests |Test Files|Error|expected" .local-tests/salida.txt | head -20
```

```text
The file ~\trabajo-final-programacion\src\graphql\seguridad.ts has been updated successfully. (file state is current in your context — no need to Read it back)
```

```text
The file ~\trabajo-final-programacion\src\graphql\seguridad.ts has been updated successfully. (file state is current in your context — no need to Read it back)
```

```text
The file ~\trabajo-final-programacion\src\graphql\seguridad.ts has been updated successfully. (file state is current in your context — no need to Read it back)
```

```text
warning: in the working copy of 'src/graphql/servidor.ts', LF will be replaced by CRLF the next time Git touches it
 src/graphql/servidor.ts | 3 ++-
 1 file changed, 2 insertions(+), 1 deletion(-)
src/graphql/seguridad.ts(222,80): error TS2345: Argument of type 'OperationDefinitionNode | undefined' is not assignable to parameter of type 'OperationDefinitionNode'.

  Type 'undefined' is not assignable to type 'OperationDefinitionNode'.

     × CA-2: una consulta que pasa el tope da TOO_MANY_REQUESTS 197ms
     × CA-4: limit 500 se rechaza en la consulta y en las variables 12ms
     × CA-5: limit 0 o negativo se rechaza 7ms
     × CA-8: la barra y el menu pasan el tope 13ms
     × CA-9: una consulta cerca del tope se ejecuta 5ms
     × un producto con HTML no vuelve en el mensaje 115ms
     × un id con HTML en pedido(id) devuelve null, sin eco 15ms
     × crearPedido calcula el total del pedido 145ms
     × el total es la suma de calcularPrecio() por cantidad 11ms
     × pedido(id) devuelve el pedido con sus items 11ms
     × el personal lista los pedidos de todas las mesas 7ms
     × el estado de un pedido se puede actualizar 12ms
     × CA-8: barista, mozo y admin ven la cola en or
… (recortado)
```

> Bash

```text
grep -B2 -A12 "CA-9: sin sesion da UNAUTH" .local-tests/salida.txt | grep -iE "error|expected|message" | head -8
```

```text
AssertionError: expected 'INTERNAL_SERVER_ERROR' to be 'UNAUTHENTICATED' // Object.is equality
Expected: "UNAUTHENTICATED"
Received: "INTERNAL_SERVER_ERROR"
```

> Bash

```text
cat > tests/graphql/zz-sonda.test.ts <<'EOF'
import { it } from 'vitest';
import { anonimo } from './ayudas';
import { servidor } from './ayudas-pedidos';
it('sonda', async () => {
  const r = await servidor.executeOperation({ query: 'query { pedidos { id } }' }, { contextValue: anonimo() });
  process.stdout.write('R ' + JSON.stringify(r.body) + '\n');
});
EOF
timeout 100 env VITE_CONFIG_NATIVE_IGNORE_WARNING=true npx vitest run --config .local-tests/vitest.config.mts tests/graphql/zz-sonda.test.ts 2>&1 | grep -E "^R |Error" | head -5; rm tests/graphql/zz-sonda.test.ts
```

```text
R {"kind":"single","singleResult":{"errors":[{"message":"Cannot use GraphQLObjectType \"Query\" from another module or realm.\n\nEnsure that there is only one instance of \"graphql\" in the node_modules\ndirectory. If different versions of \"graphql\" are the dependencies of other\nrelied on modules, use \"resolutions\" to ensure only one version is installed.\n\nhttps://yarnpkg.com/en/docs/selective-version-resolutions\n\nDuplicate \"graphql\" modules cannot be used at the same time since different\nversions may have different capabilities and behavior. The data from one\nversion used in the function from another could produce confusing and\nspurious results.","extensions":{"code":"INTERNAL_SERVER_ERROR"}}]}}
```

> Bash

```text
python - <<'EOF'
import io
p='vitest.config.ts'
s=io.open(p,encoding='utf-8').read()
s=s.replace("""export default defineConfig({
  test: {""","""export default defineConfig({
  // Apollo carga graphql con require (CommonJS). Sin el alias, el código de los
  // tests y de src/ recibiría la copia ESM: dos copias de graphql no se
  // reconocen entre sí ("Cannot use GraphQLObjectType from another module").
  resolve: {
    alias: [{ find: /^graphql$/, replacement: 'graphql/index.js' }],
  },
  test: {""")
io.open(p,'w',encoding='utf-8',newline='\n').write(s)
p='.local-tests/vitest.config.mts'
s=io.open(p,encoding='utf-8').read()
s=s.replace("  test: {","  resolve: { alias: [{ find: /^graphql$/, replacement: 'graphql/index.js' }] },\n  test: {",1)
io.open(p,'w',encoding='utf-8',newline='\n').
… (recortado)
```

```text
× CA-12: respeta el limit y rechaza uno fuera de 1 a 50 49ms
     × CA-9: un limit fuera de 1 a 50 da BAD_USER_INPUT 11ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 2 ⎯⎯⎯⎯⎯⎯⎯
AssertionError: expected 'El límite de una lista debe estar ent…' to be 'El límite debe estar entre 1 y 50.' // Object.is equality
AssertionError: expected 'El límite de una lista debe estar ent…' to be 'El límite debe estar entre 1 y 50.' // Object.is equality
 Test Files  2 failed | 17 passed (19)
      Tests  2 failed | 130 passed | 1 todo (133)
```

> Bash

```text
grep -rln "El límite de una lista debe estar entre 1 y 50" specs tests src; sed -i 's/El límite de una lista debe estar entre 1 y 50\./El límite debe estar entre 1 y 50./g' specs/028-consultas-costosas/spec.md && python - <<'EOF'
import io
p='specs/028-consultas-costosas/spec.md'
s=io.open(p,encoding='utf-8').read()
s=s.replace("- **Cada lista valida su `limit` también en su resolver** con Zod. El plugin es la red común; el resolver es la segunda capa.","- **Cada lista valida su `limit` también en su resolver** con Zod. El plugin es la red común; el resolver es la segunda capa. Los dos usan el mismo mensaje que `specs/005` y `specs/006`, «El límite debe estar entre 1 y 50.»: quien llama ve lo mismo sin importar qué capa lo cortó.")
io.open(p,'w',encoding='utf-8',newline='\n').write(s)
p='s
… (recortado)
```

```text
specs/028-consultas-costosas/plan.md
specs/028-consultas-costosas/spec.md
tests/seguridad-graphql/consultas-costosas.test.ts
warning: in the working copy of 'specs/028-consultas-costosas/plan.md', LF will be replaced by CRLF the next time Git touches it
warning: in the working copy of 'specs/028-consultas-costosas/spec.md', LF will be replaced by CRLF the next time Git touches it
 specs/028-consultas-costosas/plan.md | 2 +-
 specs/028-consultas-costosas/spec.md | 6 +++---
 2 files changed, 4 insertions(+), 4 deletions(-)
warning: in the working copy of 'specs/028-consultas-costosas/plan.md', LF will be replaced by CRLF the next time Git touches it
warning: in the working copy of 'specs/028-consultas-costosas/spec.md', LF will be replaced by CRLF the next time Git touches it
warning: in the working copy of 'tests/seguridad-graphql/consultas-costosas.test.ts', LF will be replaced by CRLF the next time Git touches it
6bdbb5e test: mensaje del limit segun la spec
a0fb241 spec: un solo mensaje para el limit fuera de rango
e0cc1cf test: consultas costosas (rojo)
[This command modified 3 files you've previously read: tests\seguridad-graphql\consultas-costosas.test.ts, specs\028-consultas-
… (recortado)
```

> Bash

```text
sed -i 's/const MENSAJE_LIMITE = `El límite de una lista debe estar entre 1 y ${LIMITE_MAXIMO}.`;/const MENSAJE_LIMITE = `El límite debe estar entre 1 y ${LIMITE_MAXIMO}.`;/' src/graphql/seguridad.ts && grep -n "MENSAJE_LIMITE =" src/graphql/seguridad.ts && npx tsc --noEmit 2>&1 | head -3; timeout 280 env VITE_CONFIG_NATIVE_IGNORE_WARNING=true npx vitest run --config .local-tests/vitest.config.mts > .local-tests/salida.txt 2>&1; grep -E "×|Tests |Test Files" .local-tests/salida.txt | head
```

```text
120:const MENSAJE_LIMITE = `El límite debe estar entre 1 y ${LIMITE_MAXIMO}.`;
 Test Files  19 passed (19)
      Tests  132 passed | 1 todo (133)
[This command modified 1 file you've previously read: src\graphql\seguridad.ts. Call Read before editing.]
```

> Bash

```text
git add vitest.config.ts && git commit -q -m "chore: vitest usa la misma copia de graphql que apollo" && git add src/graphql/seguridad.ts src/graphql/servidor.ts && git commit -q -m "feat: consultas costosas (verde)"; git log --oneline -3; npm run check:security 2>&1 | grep -E "✔|✖" | tail -2
```

```text
warning: in the working copy of 'vitest.config.ts', LF will be replaced by CRLF the next time Git touches it
warning: in the working copy of 'src/graphql/seguridad.ts', LF will be replaced by CRLF the next time Git touches it
warning: in the working copy of 'src/graphql/servidor.ts', LF will be replaced by CRLF the next time Git touches it
48a5b12 feat: consultas costosas (verde)
594422e chore: vitest usa la misma copia de graphql que apollo
6bdbb5e test: mensaje del limit segun la spec
    ✔ CFG-04    El diagnóstico no filtra variables de entorno
  ✔ Todos los controles críticos están cubiertos (37/37).
```

---

**Agente (15:06):** #28 en verde (132 tests, check:security 37/37). Mido el "después" para el informe.

> Bash

```text
cat > tests/graphql/zz-sonda.test.ts <<'EOF'
import { it } from 'vitest';
import { crearEnMesa } from '../../src/services/pedidos.service';
import { sembrar, resetear } from '../../src/services/entorno-test.service';
import { barista } from './ayudas';
import { ejecutar, idDeMesa, idDeProducto, MUFFIN, ESPRESSO_MEDIANO_COLOMBIA } from './ayudas-pedidos';
it('sonda', async () => {
  await resetear(); await sembrar();
  const m = await idDeProducto(MUFFIN); const e = await idDeProducto(ESPRESSO_MEDIANO_COLOMBIA);
  let id = '';
  for (let i = 0; i < 50; i++) { const r = await crearEnMesa({ mesaId: await idDeMesa(4), items: [{ productoId: m, cantidad: 1 }, { productoId: e, cantidad: 2 }, { productoId: m, cantidad: 3 }] }); if ('pedido' in r) id = String(r.pedido.id); }
  const profunda = `que
… (recortado)
```

```text
PROFUNDA ms=122 bytes=153 [{"message":"La consulta supera la profundidad máxima permitida (6 niveles).","extensions":{"code":"GRAPHQL_VALIDATION_FAILED"}}]
COSTOSA ms=7 bytes=154 [{"message":"La consulta es demasiado costosa. Pedí menos campos o listas más chicas.","extensions":{"code":"TOO_MANY_REQUESTS"}}]
```

> Bash

```text
python - <<'EOF'
import io
p='SEGURIDAD-GRAPHQL.md'
s=io.open(p,encoding='utf-8').read()
viejo27="""## Falla 27: Consultas profundas

### Qué es

### Cómo se observó

### Cómo se corrigió

### Qué test la cubre
"""
nuevo27="""## Falla 27: Consultas profundas

### Qué es

El esquema tiene un ciclo: desde un `Pedido` se llega a su `mesa`, desde la
`Mesa` a sus `pedidos`, y desde cada uno de esos pedidos otra vez a la mesa.
Nada impedía anidar ese camino todas las veces que se quisiera. Cada nivel
multiplica el trabajo: una consulta de unos pocos cientos de caracteres obliga
al servidor a resolver cientos de miles de campos y a ir a la base por cada uno.
Es una denegación de servicio que no necesita volumen de peticiones: alcanza con
una.

### Cómo se observó

Con 30 pedidos en la mesa 4 y un
… (recortado)
```

```text
warning: in the working copy of 'SEGURIDAD-GRAPHQL.md', LF will be replaced by CRLF the next time Git touches it
1247479 docs: fallas 27 y 28 en seguridad-graphql
```

> Bash

```text
python - <<'EOF'
import io
p='SEGURIDAD-GRAPHQL.md'
s=io.open(p,encoding='utf-8').read()
s=s.replace("""tests (`executeOperation`) sobre una base en memoria; en localhost con Docker el
orden de magnitud es el mismo.""","""tests (`executeOperation`) sobre una base en memoria.""")
io.open(p,'w',encoding='utf-8',newline='\n').write(s)
EOF
git add SEGURIDAD-GRAPHQL.md && git commit -q --amend --no-edit 2>&1 | grep -v warning; git log --oneline -1
```

```text
warning: in the working copy of 'SEGURIDAD-GRAPHQL.md', LF will be replaced by CRLF the next time Git touches it
212ff32 docs: fallas 27 y 28 en seguridad-graphql
```
