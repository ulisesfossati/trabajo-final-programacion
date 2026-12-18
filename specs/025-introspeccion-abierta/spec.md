# Especificación: Introspección abierta en producción

**Carpeta**: `specs/025-introspeccion-abierta/`

**Origen**: Falla #25 del enunciado

**Responsable**: Ramiro

**Creada**: 2026-12-18

**Estado**: Borrador

**Pedido**: "Deshabilitar la introspección de GraphQL (`__schema` y `__type`) en producción y asegurar que siga habilitada en desarrollo."

## Qué resuelve

Hoy, cualquier cliente sin sesión puede enviar una consulta de introspección (`{ __schema { mutationType { fields { name } } } }`) y obtener el listado completo de queries, mutaciones, tipos y argumentos de la API, incluidas las operaciones de administración. En producción esto facilita el reconocimiento de la superficie de ataque y debe estar deshabilitado.

## Historias de usuario

### HU-1: Bloquear la introspección en producción (P1)

Como responsable de seguridad, quiero que en `NODE_ENV=production` se rechacen las consultas de introspección (`__schema` y `__type`) para no exponer la estructura interna de la API a terceros.

### HU-2: Mantener la introspección en desarrollo (P2)

Como integrante del equipo de desarrollo, quiero que en entornos que no sean producción la introspección siga habilitada para poder inspeccionar el esquema y trabajar con herramientas de desarrollo.

## Criterios de aceptación

- **CA-1**: **Dado** el servidor corriendo con `NODE_ENV=production`, **cuando** un cliente envía `{ __schema { mutationType { fields { name } } } }` a `POST /graphql`, **entonces** la petición es rechazada con un error de validación de GraphQL (`GRAPHQL_VALIDATION_FAILED`) y no devuelve el esquema.
- **CA-2**: **Dado** el servidor corriendo con `NODE_ENV=production`, **cuando** un cliente envía `{ __type(name: "Query") { fields { name } } }` a `POST /graphql`, **entonces** la petición es rechazada y no devuelve la definición del tipo.
- **CA-3**: **Dado** el servidor corriendo en desarrollo (`NODE_ENV` distinto de `production`), **cuando** un cliente envía `{ __schema { queryType { name } } }` a `POST /graphql`, **entonces** la consulta responde `200` con `data.__schema`.
- **CA-4**: **Dado** el servidor corriendo con `NODE_ENV=production`, **cuando** un cliente envía una consulta normal (por ejemplo `productos`), **entonces** funciona con normalidad sin verse afectada por el bloqueo de introspección.

## Fragmento de SDL

```graphql
# La falla #25 no modifica src/graphql/schema.graphql.
# Se resuelve mediante configuración de Apollo Server (`introspection: false` en producción).
```

## Casos de error
Caso extensions.code Mensaje Criterio
Consulta de __schema o __type con NODE_ENV=production GRAPHQL_VALIDATION_FAILED GraphQL introspection is not allowed by Apollo Server, but the query contained __schema or __type. CA-1, CA-2

## Fuera de alcance
Ocultar las sugerencias «Did you mean...» en campos mal escritos: corresponde a la falla #31 (Fede).
Deshabilitar el Sandbox / Playground de Apollo: ya queda cubierto en specs/001-unico-endpoint/.
La reflexión escrita de la falla #25 en SEGURIDAD-GRAPHQL.md se agrega al cerrar la implementación.

## Supuestos y decisiones
La introspección se desactiva pasando introspection: process.env.NODE_ENV !== 'production' en la instancia de ApolloServer.
En desarrollo y tests de esquema la introspección permanece activa; el test de seguridad verifica explícitamente el comportamiento con NODE_ENV=production.