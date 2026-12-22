# Especificación: Reseñas por GraphQL

**Carpeta**: `specs/007-resenas/` · **Origen**: funcionalidad 7 · **Responsable**: Fede · **Creada**: 2026-12-21 · **Estado**: En revisión

**Pedido**: "`resenas` es pública. `crearResena(texto, puntaje)` exige sesión, el texto va de 1 a 500 caracteres, el puntaje es un entero de 1 a 5 y el autor es el usuario logueado."

## Criterios de aceptación

- **CA-1**: **Dado** un texto de 1 a 500 caracteres y un puntaje entero de 1 a 5, **cuando** se valida, **entonces** pasa.
- **CA-2**: **Dado** un texto vacío, de sólo espacios o de más de 500 caracteres, **cuando** se valida, **entonces** falla.
- **CA-3**: **Dado** un puntaje 0, 6 o decimal, **cuando** se valida, **entonces** falla.
- **CA-4**: **Dada** una petición anónima, **cuando** se ejecuta `resenas`, **entonces** devuelve la lista, la más nueva primero.
- **CA-5**: **Dado** `limit` fuera de 1 a 50, **cuando** se ejecuta `resenas`, **entonces** responde `BAD_USER_INPUT`.
- **CA-6**: **Dada** una petición sin sesión, **cuando** se ejecuta `crearResena`, **entonces** responde `UNAUTHENTICATED` y no guarda nada.
- **CA-7**: **Dada** una sesión, **cuando** se ejecuta `crearResena`, **entonces** guarda el texto tal cual (un `<script>` incluido) y el autor es el nombre del usuario de la sesión.
- **CA-8**: **Dado** un texto o puntaje inválido, **cuando** se ejecuta `crearResena`, **entonces** responde `BAD_USER_INPUT`, sin repetir lo que escribió el usuario, y no guarda nada.
- **CA-9**: **Dado** un texto de 501 caracteres, **cuando** se ejecuta `crearResena`, **entonces** no se guarda (reseñas sin límite, E1 del TP4).

## Fragmento de SDL

Sin cambios: `resenas(limit: Int = 20): [Resena!]!` y `crearResena(texto: String!, puntaje: Int!): Resena!` ya están en el esquema.

## Casos de error

| Caso | `extensions.code` |
|---|---|
| Sin sesión | `UNAUTHENTICATED` |
| Texto o puntaje inválido, `limit` fuera de rango | `BAD_USER_INPUT` |

## Decisiones

- El texto se guarda sin cambios: el XSS guardado (falla 6) se evita en el front con `textContent`, no alterando el dato.
- El autor sale de la sesión; el cliente no lo manda.
