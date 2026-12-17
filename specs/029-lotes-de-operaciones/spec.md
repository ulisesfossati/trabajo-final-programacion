# Especificación: Batching sin límite

**Carpeta**: `specs/029-lotes-de-operaciones/`

**Origen**: falla 29 del enunciado

**Responsable**: Ulises

**Creada**: 2026-12-17

**Estado**: En revisión

**Pedido**: "Un arreglo de 500 operaciones en un solo POST. Corrección esperada: batching deshabilitado, o un máximo de 5 operaciones por petición."

## Qué resuelve

Un servidor GraphQL con batching acepta un arreglo de operaciones en un solo
`POST` y las ejecuta todas. Con eso, una sola petición HTTP puede esconder 500
consultas caras o 500 intentos de login, y cualquier límite contado por
petición deja de servir. El grupo eligió la opción más estricta: una petición,
una operación.

## Historias de usuario

### HU-1: Una operación por petición (P1)

Como responsable del servidor, quiero que cada petición HTTP ejecute una sola
operación, para que los límites por petición signifiquen algo.

### HU-2: Un rechazo que se entienda (P2)

Como quien integra un cliente, quiero que un lote rechazado responda con un
error de GraphQL en castellano, para saber qué hice mal.

## Criterios de aceptación

- **CA-1**: **Dado** un `POST /graphql` cuyo cuerpo es un arreglo con 2 operaciones válidas, **cuando** llega al servidor, **entonces** responde HTTP 400 con un único error: `extensions.code = "BAD_USER_INPUT"` y el mensaje «Se acepta una sola operación por petición.».
- **CA-2**: **Dado** un arreglo de 500 operaciones, **cuando** llega al servidor, **entonces** responde lo mismo que en CA-1 y no ejecuta ninguna: la respuesta no es un arreglo ni trae `data`.
- **CA-3**: **Dado** un arreglo que incluye una mutación (`crearResena`), **cuando** llega al servidor, **entonces** la mutación no se ejecuta: no se crea la reseña.
- **CA-4**: **Dado** un arreglo con una sola operación, o un arreglo vacío, **cuando** llega al servidor, **entonces** también se rechaza como en CA-1: el cuerpo tiene que ser un objeto.
- **CA-5**: **Dado** un `POST /graphql` con una sola operación en un objeto, **cuando** llega al servidor, **entonces** se ejecuta normalmente y responde 200.
- **CA-6**: **Dado** un documento con dos operaciones con nombre y un `operationName`, **cuando** llega al servidor, **entonces** ejecuta sólo la operación elegida: un documento con varias operaciones no es un lote.
- **CA-7**: **Dadas** las opciones con las que se crea el servidor de Apollo, **cuando** se las lee, **entonces** `allowBatchedHttpRequests` vale `false` porque está escrito, no por omisión.

## Fragmento de SDL

Sin cambios: la falla está en el transporte HTTP, no en el esquema.

## Casos de error

| Caso | `extensions.code` | Mensaje | Criterio |
|---|---|---|---|
| El cuerpo de la petición es un arreglo (de cualquier tamaño) | `BAD_USER_INPUT` | Se acepta una sola operación por petición. | CA-1, CA-2, CA-4 |

La respuesta tiene estado HTTP 400 y el formato de GraphQL:
`{ "errors": [ { "message": "...", "extensions": { "code": "BAD_USER_INPUT" } } ] }`.

## Fuera de alcance

- Muchas operaciones dentro de **una** consulta usando alias (`a: login(...) b: login(...)`): es la falla 26 (`specs/026`).
- El tamaño de la petición: `specs/032-peticiones-grandes`.
- El costo de una operación sola: `specs/028`.

## Supuestos y decisiones

- **Batching apagado, no «hasta 5».** El front del TP no usa lotes: cada pantalla resuelve lo suyo en una consulta. Permitir 5 sólo dejaría abierta una versión chica del mismo problema.
- **Apollo Server 4 ya trae el batching apagado por defecto.** Igual se corrige y se cubre con un test porque un valor por defecto no es una decisión: alcanza con que alguien lo active «para probar» para reabrir la falla. Para observarla a mano en `localhost` se lo activa un momento, se manda el arreglo y se vuelve a apagar.
- **El rechazo se hace antes de llegar a Apollo**, en un middleware propio. Así el error sale con el código y el idioma del resto de la API (el de Apollo dice `BAD_REQUEST`, en inglés), y el arreglo ni siquiera se recorre.
- **Un arreglo de una sola operación también se rechaza**: la regla «el cuerpo es un objeto» es más simple de explicar y de testear que «un arreglo de hasta uno».
