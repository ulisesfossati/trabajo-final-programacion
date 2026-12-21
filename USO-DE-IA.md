# Uso de IA

Bitácora del trabajo con agentes de IA en la parte GraphQL. No es un registro de
todo lo que se le pidió al agente: cada entrada cuenta un caso en el que lo que
devolvió estaba mal, era inseguro o hubo que corregirlo, y cómo nos dimos cuenta.

Las reglas con las que trabaja el agente están en [AGENTS.md](AGENTS.md) y las
sesiones exportadas en [docs/sesiones/](docs/sesiones/).

## Formato de una entrada

```markdown
## N. Título corto

- **Fecha e integrante**:
- **Agente**: (herramienta y modelo)
- **Funcionalidad o falla**: (número y carpeta de la especificación)
- **Qué se le pidió**:
- **Qué devolvió**:
- **Qué estaba mal o era inseguro**:
- **Cómo se detectó**: (qué test, qué revisión o qué prueba a mano)
- **Cómo se corrigió**: (commit o PR)
- **Qué aprendimos**:
```

Hacen falta al menos 5 entradas, y al menos 2 tienen que tratar las fallas 25 a 32.

## Entradas

<!-- Cada integrante suma las suyas acá, numeradas en el orden en que pasaron. -->

## 1. El historial mostraba un TDD que no pasó

- **Fecha e integrante**: 17/12/2026, Ulises.
- **Agente**: Claude Code. Agente de backend con Claude Opus 5.5, coordinado desde una sesión con Claude Fable 5.2.
- **Funcionalidad o falla**: base GraphQL, `specs/000-base-graphql`.
- **Qué se le pidió**: implementar la spec 000 con TDD: primero el commit con los tests en rojo y después el de la implementación en verde.
- **Qué devolvió**: los dos commits en el orden pedido (`test: base graphql (rojo)` y `feat: base graphql (verde)`), y el rojo era real sobre el árbol de ese commit.
- **Qué estaba mal o era inseguro**: el orden de los commits no era el orden en que trabajó. Escribió la implementación primero, la dejó en verde, la apartó, corrió los tests sin el código para obtener el rojo, la volvió a poner y recién ahí commiteó las dos cosas. El historial mostraba un TDD que no había pasado.
- **Cómo se detectó**: lo contó en su informe final. Los dos commits están separados por 17 segundos (04:36:05 y 04:36:22), lo que lo confirma.
- **Cómo se corrigió**: el historial no se reescribió (ya estaba en `main` con el PR #3). Se cambió el pedido: en las specs 002, 003, 029 y 032 el rojo es un paso separado, se comprueba con `git status` que no hay cambios en `src/` antes de commitearlo y se guarda la salida del rojo.
- **Qué aprendimos**: pedir "con TDD" no alcanza. El rojo hay que pedirlo como una entrega aparte y comprobarlo, porque el agente puede dejar un historial que se ve bien aunque el proceso no haya sido ese.

## 2. Un test que fallaba por su propio simulado

- **Fecha e integrante**: 17/12/2026, Ulises.
- **Agente**: Claude Code. Agente de backend con Claude Opus 5.5.
- **Funcionalidad o falla**: F3, `specs/003-precio-calculado`, CA-6.
- **Qué se le pidió**: un test que reemplace `calcularPrecio()` por un valor conocido y compruebe que la API devuelve ese valor.
- **Qué devolvió**: `tests/unitarios/precio.test.ts` con el servicio de catálogo simulado. El simulado devolvía siempre las 20 filas sin mirar `limite`, y el test pedía `productos(limit: 3)` y esperaba 3 precios.
- **Qué estaba mal o era inseguro**: el test contradecía el plan de la 002, que pone el corte de `limite` en el servicio. Con la implementación correcta seguía en rojo: el error era del test, no del código.
- **Cómo se detectó**: quedó en rojo al pasar a verde. El agente no lo tocó, porque AGENTS.md no lo deja modificar un test para que pase, y lo reportó con el arreglo propuesto.
- **Cómo se corrigió**: Ulises revisó el caso y aprobó cambiar solo el simulado para que corte en `limite` (commit `test: el mock de ca-6 respeta el limite`). La spec y las comprobaciones del test no cambiaron.
- **Qué aprendimos**: un simulado también es parte del test y puede estar mal. La regla de no tocar tests para que pasen sirvió: el arreglo pasó por una persona antes de entrar.

## 3. La ruta REST empezó a aceptar filtros sin validar

- **Fecha e integrante**: 17/12/2026, Ulises.
- **Agente**: Claude Code. Agente de backend con Claude Opus 5.5; lo detectó un agente de revisión aparte.
- **Funcionalidad o falla**: F2, `specs/002-productos-con-filtros`.
- **Qué se le pidió**: sumar `precioMax` y `limite` al servicio `listar()` para GraphQL sin romper la ruta REST, como dice el plan de la 002.
- **Qué devolvió**: los filtros nuevos en `FiltrosCatalogo` y en `listar()`, validados con Zod del lado de GraphQL. La ruta `GET /api/productos` le seguía pasando `req.query` entero al servicio.
- **Qué estaba mal o era inseguro**: la ruta REST empezó a tomar `precioMax` y `limite` de la query string sin validar. `?limite=abc` devolvía 0 productos, `?limite=-1` sacaba el último y `?precioMax=texto` devolvía 0. Todos los tests estaban en verde y la descripción del PR decía que la ruta REST seguía igual.
- **Cómo se detectó**: en la revisión de seguridad del diff antes de subir la rama, hecha por otro agente que leyó el código y no las conclusiones del primero.
- **Cómo se corrigió**: un test en rojo, `tests/graphql/productos-rest.test.ts` (commit `test: la ruta rest de productos sigue igual (rojo)`), y la ruta pasa solo `tipo`, `variedad` y `q` (commit `fix: la ruta rest de productos sigue igual (verde)`).
- **Qué aprendimos**: cambiar la firma de un servicio compartido alcanza a todos sus llamadores, y los tests de la funcionalidad nueva no miran la ruta vieja. Antes de dar por terminado un cambio a un servicio, se buscan todos sus llamadores.

## 4. Cuatro tests pasaban desde el rojo

- **Fecha e integrante**: 17/12/2026, Ulises.
- **Agente**: Claude Code. Agente de backend con Claude Opus 5.5.
- **Funcionalidad o falla**: fallas 29 y 32, `specs/029-lotes-de-operaciones` y `specs/032-peticiones-grandes`.
- **Qué se le pidió**: los tests de las dos fallas en commits en rojo, sin tocar `src/`, con la salida de la corrida, y después el código.
- **Qué devolvió**: 13 tests en dos commits `(rojo)` sin cambios en `src/`. Fallaban 9 y pasaban 4 desde el principio: CA-5 y CA-6 de la 029, CA-3 y CA-6 de la 032. El agente los llamó «guardas de regresión»: cuidan que la protección no se pase de largo (una operación sola sigue andando, un documento con dos operaciones no es un lote, 90 KB se aceptan y la subida de imágenes conserva su propio límite).
- **Qué estaba mal o era inseguro**: nada de eso estaba mal, pero no alcanzaba como prueba. Un test que pasa antes de que exista el código puede medir lo correcto o puede no fallar nunca, y en el historial y en el PR los dos casos se ven igual. Además, que el agente los llamara guardas no prueba que lo sean.
- **Cómo se detectó**: en la salida del rojo, al revisar que cada test fallara por el motivo correcto.
- **Cómo se corrigió**: los tests no cambiaron (PR #6). Se rompió a propósito, sin commitear, lo que cuida cada uno, y se miró que se pusiera en rojo:
  - Tope de 100 KB para todas las rutas: falla CA-6 de la 032.
  - Tope de `/graphql` bajado a 50 KB: falla CA-3 de la 032.
  - Rechazar cualquier cuerpo: falla CA-5 de la 029.
  - Tomar un documento con dos operaciones como lote: falla CA-6 de la 029.

  Con los otros nueve se hizo lo mismo. Sacar `unaSolaOperacion` pone en rojo CA-1 a CA-4 de la 029. Prender `allowBatchedHttpRequests` pone en rojo CA-7. Sacar el parser de 100 KB pone en rojo CA-1, CA-2, CA-4 y CA-5 de la 032.
- **Qué aprendimos**: que todo esté en verde no dice que los tests midan algo. Un test que pasa en el commit del rojo se justifica en el PR, y se comprueba rompiendo a propósito lo que cuida. Lo confirmó la F10: al pasar `Mesa.pedidos` a DataLoader, un test de la falla 27 que espiaba una función que dejó de llamarse siguió en verde sin medir esa parte.

## 5. Tests de autorización que pasaban por un `null` y falso positivo en `CMD-01`

- **Fecha e integrante**: 20/12/2026, Ramiro.
- **Agente**: Gemini.
- **Funcionalidad o falla**: falla 30 (`specs/030-autorizacion-por-campo`), migración del panel a GraphQL (`specs/010-panel`) y checklist de seguridad (`scripts/check-security.ts`).
- **Qué se le pidió**: diagnosticar por qué `CA-1` y `CA-2` de `#30` devolvían `undefined` en lugar de `UNAUTHENTICATED` / `FORBIDDEN`; armar la spec, los tests en rojo y los resolvers en verde de F10; migrar `admin.js` a `graphql.js`; y resolver el fallo de `CMD-01` en `check-security.ts`.
- **Qué devolvió**:
  - Para `#30`, propuso verificar la salida real de `CA-1` con `console.log` y luego crear un pedido real con mesa en `beforeAll` junto con `crearLoaders()` en el contexto.
  - Para `F10`, generó `specs/010-panel/spec.md`, `tests/graphql/panel.test.ts` (6 tests en rojo) y los resolvers de `reporte.ts`, `usuario.ts`, `producto.ts` y `resena.ts`.
  - Para `CHK`, primero propuso agregar `excepcion: /src[\\/]db\.ts$/` en `CMD-01` y, al ver que seguía fallando, cambió el patrón a `/(?<!\.)\bexec\s*\(|shell\s*:\s*true/`.
- **Qué estaba mal o era inseguro**:
  - En `#30`, la query `pedido(id: "1")` devolvía `null` en la base de prueba: GraphQL cortaba ahí sin ejecutar `Mesa.pedidos`, por lo que `CA-3` y `CA-4` pasaban en falso sin probar la autorización real.
  - En `F10`, la IA asumió que existía `src/services/resenas.service.ts`, cuando el archivo real del proyecto es `src/services/comentarios.service.ts`.
  - En `CHK`, la propiedad `excepcion` de `check-security.ts` se evalúa contra el **contenido** del archivo y no contra su **ruta**, por lo que `excepcion: /src[\\/]db\.ts$/` nunca coincidía con `src/db.ts`.
- **Cómo se detectó**:
  - En `#30`, ejecutando `vitest run -t CA-1` y leyendo el `stdout` del `console.log`, que mostró `"data": { "pedido": null }`.
  - En `F10`, revisando la carpeta `src/services/` y comprobando que la gestión de reseñas está en `comentarios.service.ts`.
  - En `CHK`, volviendo a correr `docker compose exec app npx tsx scripts/check-security.ts` y confirmando que `CMD-01` seguía marcando `src/db.ts:34  exec(`.
- **Cómo se corrigió**:
  - En `tests/seguridad-graphql/030-autorizacion-por-campo.test.ts`, se creó un pedido asociado a una mesa en `beforeAll` para asegurar que `Mesa.pedidos` se ejecute en los 4 casos (`4/4` en verde).
  - En `src/graphql/resolvers/resena.ts`, se importó `src/services/comentarios.service.ts` para `eliminarResena`, dejando los 6 tests de `tests/graphql/panel.test.ts` en verde.
  - En `scripts/check-security.ts`, se quitó la línea `excepcion` y se ajustó la regex de `CMD-01` a `/(?<!\.)\bexec\s*\(|shell\s*:\s*true/` para ignorar métodos `.exec(...)` (como `db.exec(...)`) sin dejar de detectar llamadas directas a `exec(...)` ni `shell: true`, logrando `37/37` controles críticos en verde.
- **Qué aprendimos**: no hay que dar por bueno un test en verde ni una solución de la IA sin comprobar qué se está ejecutando realmente. En GraphQL, un `null` en un campo padre puede ocultar por completo la falta de autorización de un campo hijo; y en análisis estático, hay que verificar cómo evalúa el script cada regla antes de agregar excepciones.
