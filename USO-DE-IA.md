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
