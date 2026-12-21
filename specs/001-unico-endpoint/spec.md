# Especificación: Un único endpoint GraphQL

**Carpeta**: `specs/001-unico-endpoint/`

**Origen**: Funcionalidad F1 del enunciado

**Responsable**: Ramiro

**Creada**: 2026-12-18

**Estado**: Borrador

**Pedido**: "Un único endpoint GraphQL en POST /graphql que reemplace el esquema de rutas REST para las operaciones de la API, manteniendo deshabilitada la página de inicio de Apollo (sin Sandbox ni Playground)."

## Qué resuelve

Hoy la aplicación expone múltiples endpoints REST bajo `src/routes/`. Para completar la migración a GraphQL, toda la API de datos y operaciones debe exponerse por un único endpoint `POST /graphql`, rechazando mutaciones enviadas por `GET` y deshabilitando las interfaces interactivas de Apollo (Sandbox / Playground) para no exponer el esquema ni violar la CSP.

## Historias de usuario

### HU-1: Consultar y operar por un único endpoint (P1)

Como cliente (sitio web, barra o panel de administración), quiero enviar todas mis operaciones de consulta y modificación a `POST /graphql` para consumir la API de forma centralizada.

### HU-2: Proteger el endpoint contra usos no permitidos (P2)

Como responsable de seguridad, quiero que el endpoint rechace mutaciones enviadas por `GET` y no sirva el Sandbox ni Playground de Apollo para reducir la superficie de ataque.

## Criterios de aceptación

- **CA-1**: **Dado** el servidor levantado con Apollo en `/graphql`, **cuando** un cliente envía una `query` válida por `POST /graphql` con `Content-Type: application/json`, **entonces** la API responde con código HTTP `200` y un cuerpo JSON con `data`.
- **CA-2**: **Dado** el servidor levantado con Apollo en `/graphql`, **cuando** un cliente intenta ejecutar una `mutation` por método `GET /graphql?query=mutation...`, **entonces** la petición es rechazada (no se ejecuta la mutación).
- **CA-3**: **Dado** el servidor levantado con Apollo en `/graphql`, **cuando** un navegador realiza `GET /graphql` pidiendo HTML (`Accept: text/html`), **entonces** el servidor no devuelve la página de inicio de Apollo (Sandbox ni Playground).
- **CA-4**: **Dado** el servidor levantado, **cuando** un cliente realiza `GET /api/salud`, **entonces** sigue respondiendo `200` con `{ ok: true }` (junto con las rutas excepcionadas: `POST /api/admin/imagenes` y `GET /api/csrf-token`).

## Fragmento de SDL

```graphql
# F1 no agrega nuevos tipos, queries ni mutaciones al esquema.
# Expone el esquema definido en src/graphql/schema.graphql a través de POST /graphql.
```

## Casos de error
Caso extensions.code Mensaje Criterio
Mutación enviada por GET — (HTTP 405 / rechazo de Apollo) GET supports only query operation CA-2
Petición POST /graphql sin Content-Type: application/json — (HTTP 400 por csrfPrevention) This operation has been blocked as a potential Cross-Site Request Forgery CA-1

## Fuera de alcance
Bloquear la introspección (__schema / __type) en producción: se especifica aparte en specs/025-introspeccion-abierta/.
Eliminar definitivamente los archivos de src/routes/*.routes.ts: se realiza en la rama feature/checklist-de-seguridad cuando el front ya no los use.
Limitar tamaño del body (100 KB) y batching: responsabilidad de #29 y #32 (feature/límites-de-petición).

## Supuestos y decisiones
El único endpoint GraphQL es POST /graphql montado con expressMiddleware de Apollo Server 4.
Se conservan únicamente GET /api/salud, POST /api/admin/imagenes (subida de imágenes) y GET /api/csrf-token (usado por la subida).
La página de inicio de Apollo se deshabilita con el plugin ApolloServerPluginLandingPageDisabled para que no se sirva Sandbox ni Playground en ningún entorno.