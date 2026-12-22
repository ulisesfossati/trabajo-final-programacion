# Especificación: Abuso de alias y fuerza bruta (falla 26)

**Responsable**: Fede · **Creada**: 2026-12-21 · **Estado**: En revisión

## Qué resuelve

Con alias, una sola petición puede traer muchos `login`. El límite del TP4 (falla 12) cuenta peticiones HTTP, así que no los ve.

## Criterios de aceptación

- **CA-1**: **Dada** una operación con 6 alias, **cuando** se envía, **entonces** se rechaza con `GRAPHQL_VALIDATION_FAILED` y no corre ningún resolver.
- **CA-2**: **Dada** una operación con 5 alias, **cuando** se envía, **entonces** se ejecuta.
- **CA-3**: **Dados** 6 alias repartidos en fragmentos, **cuando** se envía, **entonces** se rechaza igual.
- **CA-4**: **Dada** una cuenta, **cuando** hay 6 intentos fallidos repartidos en varias peticiones, **entonces** los primeros 5 dan `UNAUTHENTICATED` y el sexto `TOO_MANY_REQUESTS`. `login` es no nulo: en una petición con varios alias, el primer fallo corta los siguientes, así que sólo ese cuenta.
- **CA-5**: **Dada** una cuenta bloqueada, **cuando** se prueba la contraseña correcta, **entonces** responde `TOO_MANY_REQUESTS`.
- **CA-6**: **Dados** logins correctos, **cuando** se repiten, **entonces** no cuentan.
- **CA-7**: **Dada** una IP, **cuando** acumula 20 fallos en cuentas distintas, **entonces** el siguiente da `TOO_MANY_REQUESTS`.
- **CA-8**: **Dados** 8 intentos fallidos simultáneos a una cuenta, **cuando** se resuelven, **entonces** sólo 5 llegan a comprobar la contraseña.
- **CA-9**: **Pasados** 15 minutos, **cuando** se vuelve a intentar, **entonces** la cuenta se desbloquea.

## Fragmento de SDL

Sin cambios.

## Casos de error

| Caso | `extensions.code` | Mensaje |
|---|---|---|
| Más de 5 alias | `GRAPHQL_VALIDATION_FAILED` | La operación supera el máximo de 5 alias. |
| Límite de intentos | `TOO_MANY_REQUESTS` | Demasiados intentos. Probá de nuevo en unos minutos. |

## Fuera de alcance

La ruta REST `/api/auth/login` conserva su contador propio hasta que se borre; mientras conviven, los dos contadores no se comparten.
