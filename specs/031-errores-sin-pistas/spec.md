# Especificación: Mensajes que filtran el esquema (falla 31)

**Responsable**: Fede · **Creada**: 2026-12-21 · **Estado**: En revisión

## Qué resuelve

Un campo mal escrito devuelve «Did you mean "cambiarRol"?»: aun con la introspección apagada, el servidor deja descubrir el esquema. Además cada error trae `extensions.stacktrace` con rutas internas, y un error no previsto repetiría su mensaje (puede traer SQL).

## Criterios de aceptación

- **CA-1**: **Dado** un error no previsto (por ejemplo, un fallo de SQL), **cuando** se formatea, **entonces** sale como `INTERNAL_SERVER_ERROR` con el mensaje «Ocurrió un error inesperado. Probá de nuevo.», sin SQL ni nombres de tablas.
- **CA-2**: **Dado** un error esperado (`BAD_USER_INPUT`, `NOT_FOUND`, `UNAUTHENTICATED`, `FORBIDDEN`, `TOO_MANY_REQUESTS` o `GRAPHQL_VALIDATION_FAILED`), **cuando** se formatea, **entonces** conserva su código y su mensaje.
- **CA-3**: **Dado** cualquier error, **cuando** se formatea, **entonces** no lleva `stacktrace`.
- **CA-4**: **Dado** `NODE_ENV=production` y un campo mal escrito, **cuando** se ejecuta, **entonces** el mensaje no tiene ninguna sugerencia «Did you mean».
- **CA-5**: **Dado** un error no previsto en un resolver, **cuando** se ejecuta la operación por el servidor, **entonces** la respuesta no contiene el mensaje original.

## Fragmento de SDL

Sin cambios.

## Decisiones

- Las sugerencias se quitan sólo en producción, donde la introspección también está apagada. En desarrollo ayudan a escribir consultas.
- El error original se registra en el servidor (`console.error`), salvo en test.
