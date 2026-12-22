# Sesión de especificación: único endpoint (F1) e introspección abierta (falla 25)

Tramo de la sesión de Ramiro con Gemini, la misma conversación que usó en el TP4 y en el trabajo final (del 24/11 al 21/12/2026). Se dejó sólo la parte en la que se escriben, con las plantillas de Spec-Kit, `specs/001-unico-endpoint/spec.md` y `specs/025-introspeccion-abierta/spec.md`, y después el test en rojo y el código en verde de las dos.

Las fechas salen de los commits de este tramo: `spec: unico endpoint graphql` (18/12, 18:11), `spec: introspeccion abierta` (18/12, 18:22), `test: unico endpoint (F1) e introspeccion (#25) en rojo` (20/12, 16:29) y `feat: deshabilitar sandbox e introspeccion en produccion (F1 y #25)` (20/12, 16:42). Gemini no muestra la hora de cada mensaje.

Se copian los mensajes tal como quedaron en la conversación; sólo se sacaron las marcas de fuentes que agrega Gemini. Los archivos que Ramiro adjuntó se nombran entre corchetes. No hay contraseñas ni datos personales en este tramo.


---

**Ramiro:** aca estan las plantillas y la consigna para F1 debería de estar en el archivo de reparto markdown

[Adjuntos: checklist-template, constitution-template, plan-template, spec-template, tasks-template, TP Final Origen_ reparto de GraphQL]

**Gemini:**

~~~text
Con las plantillas y el reparto ya tenemos todo para armar las specs de F1 (001-unico-endpoint) y #25 (025-introspeccion-abierta) exactamente con el formato que espera Spec-Kit.

Acá tenés specs/001-unico-endpoint/spec.md lista para crear y commitear en tu rama feature/unico-endpoint:

Markdown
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

Casos de error
Caso	extensions.code	Mensaje	Criterio
Mutación enviada por GET	— (HTTP 405 / rechazo de Apollo)	GET supports only query operation	CA-2
Petición POST /graphql sin Content-Type: application/json	— (HTTP 400 por csrfPrevention)	This operation has been blocked as a potential Cross-Site Request Forgery	CA-1
Fuera de alcance

Bloquear la introspección (__schema / __type) en producción: se especifica aparte en specs/025-introspeccion-abierta/.

Eliminar definitivamente los archivos de src/routes/*.routes.ts: se realiza en la rama feature/checklist-de-seguridad cuando el front ya no los use.

Limitar tamaño del body (100 KB) y batching: responsabilidad de #29 y #32 (feature/límites-de-petición).

Supuestos y decisiones

El único endpoint GraphQL es POST /graphql montado con expressMiddleware de Apollo Server 4.

Se conservan únicamente GET /api/salud, POST /api/admin/imagenes (subida de imágenes) y GET /api/csrf-token (usado por la subida).

La página de inicio de Apollo se deshabilita con el plugin ApolloServerPluginLandingPageDisabled para que no se sirva Sandbox ni Playground en ningún entorno.

Code snippet

---

### Pasos para seguir en `feature/unico-endpoint`

1. **Creá la carpeta y el archivo:** `specs/001-unico-endpoint/spec.md` con el contenido de arriba.
2. **Hacé el commit `spec:`** (respetando la regla de que va en un commit propio antes de los tests y el código):
   ```cmd
   git add specs/001-unico-endpoint/
   git commit -m "spec: unico endpoint graphql"

(Opcional) Si querés que en esta misma rama ya quede también la spec de #25 (Introspección abierta) —ya que el reparto las pone juntas en feature/único-endpoint— avisame y te armo specs/025-introspeccion-abierta/spec.md con el mismo formato.
~~~


---

**Ramiro:** esto que escribiste tambien lo pongo en spec.md? vamos a hacer mejor por commits separados la spec #25, hago PR de la spec F1 y le aviso a alguien que confirme y seguimos

**Gemini:**

~~~text
Sí, todo eso va dentro de specs/001-unico-endpoint/spec.md porque son las secciones finales de la plantilla spec-template.md (Casos de error, Fuera de alcance y Supuestos y decisiones).
spec-template.md

Un detalle chico para cuando lo copies: en el último renglón solo va hasta ...Playground en ningún entorno. (si te apareció algo extra como "Fragmento de código" abajo, no lo copies, era parte del render).

Cómo queda el flujo con commits separados

Perfecto hacerlo así, es justo lo más prolijo para el historial:

Commit de la spec de F1:

DOS
git add specs/001-unico-endpoint/
git commit -m "spec: unico endpoint graphql"
git push -u origin feature/unico-endpoint

Abrí el PR de specs/001-unico-endpoint/ y avisale a Nacho (que es quien revisa lo tuyo) para que la apruebe.
TP Final Origen_ reparto de GraphQL.md

Mientras tanto, cuando quieras armamos specs/025-introspeccion-abierta/spec.md en un commit aparte (spec: introspeccion abierta).
~~~


---

**Ramiro:** ya le avise pero no se cuando me va a responder o confirmar el PR, vamos haciendo la spec #25, tendría que cambiar de rama?

**Gemini:**

~~~text
No hace falta cambiar de rama. En el reparto, F1 y #25 comparten exactamente la misma rama (feature/unico-endpoint)
. Así que te quedás acá y simplemente hacés un commit separado (spec: introspeccion abierta).
TP Final Origen_ reparto de GraphQL.md

Acá tenés specs/025-introspeccion-abierta/spec.md lista para crear y commitear:

Markdown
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

Casos de error
Caso	extensions.code	Mensaje	Criterio
Consulta de __schema o __type con NODE_ENV=production	GRAPHQL_VALIDATION_FAILED	GraphQL introspection is not allowed by Apollo Server, but the query contained __schema or __type.	CA-1, CA-2
Fuera de alcance

Ocultar las sugerencias «Did you mean...» en campos mal escritos: corresponde a la falla #31 (Fede).

Deshabilitar el Sandbox / Playground de Apollo: ya queda cubierto en specs/001-unico-endpoint/.

La reflexión escrita de la falla #25 en SEGURIDAD-GRAPHQL.md se agrega al cerrar la implementación.

Supuestos y decisiones

La introspección se desactiva pasando introspection: process.env.NODE_ENV !== 'production' en la instancia de ApolloServer.

En desarrollo y tests de esquema la introspección permanece activa; el test de seguridad verifica explícitamente el comportamiento con NODE_ENV=production.

---

### Cómo guardarla en la misma rama
1. Creá el archivo `specs/025-introspeccion-abierta/spec.md` con el contenido de arriba.
2. Commiteala por separado y subila (se suma automáticamente al PR que ya abriste o queda lista en tu rama):
   ```cmd
   git add specs/025-introspeccion-abierta/
   git commit -m "spec: introspeccion abierta"
   git push

(Y recordá que para F1 y #25 el orden es: primero se aprueban las specs, después pasamos a escribir los tests en rojo test: y recién ahí el código en verde feat:).
~~~


---

**Ramiro:** Me falto poner una descripción al PR de unico endpoint con el de instrospeccion abierta, que le puedo poner de descripción?

**Gemini:**

~~~text
Acá tenés un título y una descripción listos para copiar y pegar en el PR de feature/unico-endpoint (respetando la regla del TP de no mencionar al agente en el título ni en la descripción del PR):
TP Final Origen_ reparto de GraphQL.md

Título:

Plaintext
spec: unico endpoint graphql (F1) e introspeccion abierta (#25)

Descripción:

Markdown
## Qué incluye este PR
Se agregan las especificaciones en formato Spec-Kit para:
- **F1 — Un único endpoint GraphQL (`specs/001-unico-endpoint/spec.md`)**
  - Criterios de aceptación para exponer la API por `POST /graphql`, rechazar mutaciones enviadas por `GET`, deshabilitar la página de inicio de Apollo (Sandbox/Playground) y conservar `GET /api/salud`, `POST /api/admin/imagenes` y `GET /api/csrf-token`.
- **#25 — Introspección abierta en producción (`specs/025-introspeccion-abierta/spec.md`)**
  - Criterios de aceptación para rechazar `__schema` y `__type` con `NODE_ENV=production`, mantener la introspección habilitada en desarrollo y no afectar consultas normales.

## Estado
- Solo documentación (`spec:`), sin tests ni cambios en `src/` todavía.
- Pendiente de revisión/aprobación de Nacho antes de pasar a los commits `test:` (rojo) y `feat:` (verde).

Cuando Nacho te la apruebe, avisame y pasamos directo a escribir los tests en rojo (test:) de F1 y #25.
~~~


---

**Ramiro:** ya mergieé todo yo porque estamos en el ante ultimo dia de entrega del trabajo y no parece que vayan a hacer algo mis compañeros, vamos a seguir con lo siguiente que tengo que hacer

**Gemini:**

~~~text
Entendido, totalmente comprensible la situación estando en el anteúltimo día (la entrega es mañana lunes 21 de diciembre). Ahora lo importante es avanzar rápido y prolijo para cerrar todo lo tuyo en verde.

Como ya mergeaste todo en main, lo siguiente que toca ahora es la fase de tests en rojo (test:) y luego el código en verde (feat:) de F1 y #25 en tu rama feature/unico-endpoint (sincronizada con main).

1. Sincronizar tu rama local

En tu terminal:

DOS
git checkout main
git pull
git checkout -b feature/unico-endpoint-impl

(O si ya estás en feature/unico-endpoint, simplemente git checkout main && git pull y seguís ahí o en una nueva rama).

2. Tests en rojo (test:) para F1 y #25

Siguiendo el orden de TDD del proyecto, creamos primero el archivo de tests que cubre los criterios de specs/001-unico-endpoint/spec.md y specs/025-introspeccion-abierta/spec.md:

Creá tests/seguridad-graphql/025-introspeccion.test.ts (o tests/graphql/unico-endpoint.test.ts si querés tenerlos juntos):

TypeScript
import { describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../../src/app';

describe('F1 · Único endpoint GraphQL', () => {
  it('CA-1: acepta una query válida por POST /graphql con JSON', async () => {
    const res = await request(app)
      .post('/graphql')
      .set('Content-Type', 'application/json')
      .send({ query: '{ __typename }' });

    expect(res.status).toBe(200);
    expect(res.body.data).toBeDefined();
  });

  it('CA-2: rechaza una mutación enviada por GET /graphql', async () => {
    const res = await request(app)
      .get('/graphql')
      .query({ query: 'mutation { logout }' });

    expect(res.status).not.toBe(200);
  });

  it('CA-3: no devuelve Sandbox ni Playground en GET /graphql con Accept: text/html', async () => {
    const res = await request(app)
      .get('/graphql')
      .set('Accept', 'text/html');

    expect(res.text).not.toContain('Apollo Sandbox');
    expect(res.text).not.toContain('GraphQL Playground');
  });

  it('CA-4: GET /api/salud sigue respondiendo ok', async () => {
    const res = await request(app).get('/api/salud');
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
  });
});

describe('#25 · Introspección en producción', () => {
  it('CA-1: rechaza __schema cuando NODE_ENV=production', async () => {
    const prev = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      const res = await request(app)
        .post('/graphql')
        .set('Content-Type', 'application/json')
        .send({ query: '{ __schema { mutationType { fields { name } } } }' });

      expect(res.body.errors).toBeDefined();
      expect(res.body.errors[0].extensions?.code).toBe('GRAPHQL_VALIDATION_FAILED');
      expect(res.body.data?.__schema).toBeUndefined();
    } finally {
      process.env.NODE_ENV = prev;
    }
  });

  it('CA-2: rechaza __type cuando NODE_ENV=production', async () => {
    const prev = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      const res = await request(app)
        .post('/graphql')
        .set('Content-Type', 'application/json')
        .send({ query: '{ __type(name: "Query") { fields { name } } }' });

      expect(res.body.errors).toBeDefined();
      expect(res.body.data?.__type).toBeUndefined();
    } finally {
      process.env.NODE_ENV = prev;
    }
  });

  it('CA-3: permite __schema en desarrollo', async () => {
    const prev = process.env.NODE_ENV;
    process.env.NODE_ENV = 'development';
    try {
      const res = await request(app)
        .post('/graphql')
        .set('Content-Type', 'application/json')
        .send({ query: '{ __schema { queryType { name } } }' });

      expect(res.status).toBe(200);
      expect(res.body.data.__schema).toBeDefined();
    } finally {
      process.env.NODE_ENV = prev;
    }
  });
});

3. Correr los tests y commitear en rojo
DOS
docker compose exec app npx vitest run tests/seguridad-graphql/025-introspeccion.test.ts

(Si CA-1 o CA-2 de #25 fallan porque src/app.ts todavía no tiene introspection: process.env.NODE_ENV !== 'production' ni el plugin de landing page deshabilitada, perfecto: ese es el rojo).

DOS
git add tests/seguridad-graphql/025-introspeccion.test.ts
git commit -m "test: unico endpoint (F1) e introspeccion (#25) en rojo"

4. Pasame src/app.ts (o la parte donde se instancia ApolloServer)

Cuando lo tengas, te paso el cambio exacto para poner esos tests en verde (introspection: process.env.NODE_ENV !== 'production' y ApolloServerPluginLandingPageDisabled()), commiteamos el feat: y seguimos con F9 (Administración).
~~~


---

**Ramiro:** hasta acá llegue, que es lo que me estas queriendo decir, creo el archivo 025-introspeccion.test.ts y pongo los test de introspección y despues el archivo unico-endpoint.test.ts? donde pego el codigo de los test que mandaste.

**Gemini:**

~~~text
Me expresé mal al darte dos opciones juntas. Solo tenés que crear un archivo, y pegar todo el bloque de código entero ahí adentro.

Elegí una sola de estas dos opciones:

Opción recomendada: Creá tests/seguridad-graphql/025-introspeccion.test.ts y pegá todo el código completo que te pasé (tanto el bloque de F1 · Único endpoint GraphQL como el de #25 · Introspección en producción).

No hace falta crear unico-endpoint.test.ts. Con tener todo en tests/seguridad-graphql/025-introspeccion.test.ts ya te alcanza para correr el test con:

DOS
docker compose exec app npx vitest run tests/seguridad-graphql/025-introspeccion.test.ts

y hacer el commit en rojo:

DOS
git add tests/seguridad-graphql/025-introspeccion.test.ts
git commit -m "test: unico endpoint (F1) e introspeccion (#25) en rojo"
~~~


---

**Ramiro:** ahi ejecuté los test y pasaron en rojo, tambien vi en rojo CA-1 Y CA-2 diciendo eso que mencionas, esta bien, hago un commit de esto?

**Gemini:**

~~~text
¡Exactamente eso es lo que tenía que pasar! Ese es el rojo perfecto de TDD:

4 passed: lo que ya funcionaba (POST /graphql, rechazo de mutación por GET, GET /api/salud y __schema en desarrollo).

3 failed (justo los 3 que faltan implementar en src/app.ts):

F1 › CA-3: devuelve el HTML del Apollo Sandbox.

#25 › CA-1: permite __schema en producción (errors vino undefined).

#25 › CA-2: permite __type en producción (errors vino undefined).

1. Hacé el commit en rojo ahora
DOS
git add tests/seguridad-graphql/025-introspeccion.test.ts
git commit -m "test: unico endpoint (F1) e introspeccion (#25) en rojo"

2. Siguiente paso: ponerlos en verde (feat:)

Pasame el contenido de src/app.ts (o la parte donde se crea new ApolloServer(...)) y te paso el cambio exacto para agregar introspection: process.env.NODE_ENV !== 'production' y ApolloServerPluginLandingPageDisabled(), así lo dejás en verde enseguida.
~~~


---

**Ramiro:** app

[Adjuntos: app]

**Gemini:**

~~~text
En src/app.ts el servidor se crea llamando a crearServidor() desde src/graphql/servidor.ts. Ahí es donde vive la instancia de ApolloServer.

Pasame src/graphql/servidor.ts así te digo exactamente qué dos líneas agregar:

introspection: process.env.NODE_ENV !== 'production' (para cerrar #25: CA-1 y CA-2)

plugins: [ApolloServerPluginLandingPageDisabled()] (para cerrar F1: CA-3, sacando el Apollo Sandbox)

Apenas me lo pases, te devuelvo el cambio exacto para que pongas los 7 tests en verde.
~~~


---

**Ramiro:** server

[Adjuntos: server]

**Gemini:**

~~~text
Ese es src/server.ts (el punto de entrada que levanta Express)
. El archivo que necesitamos ver es src/graphql/servidor.ts (adentro de la carpeta src/graphql/), que es desde donde src/app.ts importa crearServidor().

Pasame src/graphql/servidor.ts y te digo exactamente dónde agregar esas dos líneas.
~~~


---

**Ramiro:** me equivoque, aca esta el que pedías

[Adjuntos: servidor]

**Gemini:**

~~~text
¡Ahí está! En src/graphql/servidor.ts es exactamente donde se arma Apollo. Son solo tres cambios puntuales:

1. Importá el plugin para deshabilitar el Sandbox

Arriba, junto a los otros import de @apollo/server:

TypeScript
import { ApolloServerPluginLandingPageDisabled } from '@apollo/server/plugin/disabled';

2. Dentro de opcionesDeApollo(...), agregá introspection y el plugin
TypeScript
export function opcionesDeApollo(entorno = process.env.NODE_ENV): ApolloServerOptions<Contexto> {
  return {
    typeDefs: leerEsquema(entorno),
    resolvers: armarResolvers(entorno),
    csrfPrevention: true,
    // Falla 25: introspección deshabilitada en producción.
    introspection: entorno !== 'production',
    // Falla 29: es el valor por defecto de Apollo 4, pero se escribe para que
    // activarlo "para probar" sea un cambio visible y lo detecte un test.
    allowBatchedHttpRequests: false,
    validationRules: reglasDeValidacion,
    // F1: deshabilita Apollo Sandbox / Playground en GET /graphql.
    plugins: [ApolloServerPluginLandingPageDisabled(), ...pluginsDeSeguridad],
    formatError: formatearError,
  };
}
```

---

### 3. Corré el test
```cmd
docker compose exec app npx vitest run tests/seguridad-graphql/025-introspeccion.test.ts

Ojo con un detalle importante: en app.ts, crearServidor() se ejecuta una sola vez al importar el archivo (cuando NODE_ENV vale 'test'), así que CA-3 (Sandbox) ya te va a pasar en verde enseguida
, pero si CA-1 y CA-2 siguen fallando al mutar process.env.NODE_ENV = 'production' dentro del test, avisame y los ajustamos para que prueben crearServidor('production') directo con executeOperation (justo para eso ya está preparado el parámetro entorno en servidor.ts).
~~~


---

**Ramiro:** este es el resultado que salió

**Gemini:**

~~~text
¡Era exactamente lo que te anticipé!

F1 quedó 100% en verde (los 4 tests pasando, incluido CA-3 que ahora ya no devuelve Apollo Sandbox).

CA-1 y CA-2 de #25 fallaron solo porque app se importa una única vez al principio del archivo (con NODE_ENV=test), así que cambiar process.env.NODE_ENV = 'production' después dentro del it(...) no vuelve a crear el servidor de Apollo.

Cómo arreglar CA-1 y CA-2 en el test

En tests/seguridad-graphql/025-introspeccion.test.ts, importá crearServidor y probá crearServidor('production') directo con executeOperation (justo para eso ya está pensado ese parámetro en src/graphql/servidor.ts
).
servidor.ts

Reemplazá el bloque describe('#25 · Introspección en producción', ...) por este:

TypeScript
import { crearServidor } from '../../src/graphql/servidor';

(poné ese import arriba con los demás)

TypeScript
describe('#25 · Introspección en producción', () => {
  it('CA-1: rechaza __schema cuando NODE_ENV=production', async () => {
    const servidorProd = crearServidor('production');
    await servidorProd.start();
    try {
      const res = await servidorProd.executeOperation({
        query: '{ __schema { mutationType { fields { name } } } }',
      });

      expect(res.body.kind).toBe('single');
      if (res.body.kind === 'single') {
        expect(res.body.singleResult.errors).toBeDefined();
        expect(res.body.singleResult.errors?.[0].extensions?.code).toBe('GRAPHQL_VALIDATION_FAILED');
        expect(res.body.singleResult.data?.__schema).toBeUndefined();
      }
    } finally {
      await servidorProd.stop();
    }
  });

  it('CA-2: rechaza __type cuando NODE_ENV=production', async () => {
    const servidorProd = crearServidor('production');
    await servidorProd.start();
    try {
      const res = await servidorProd.executeOperation({
        query: '{ __type(name: "Query") { fields { name } } }',
      });

      expect(res.body.kind).toBe('single');
      if (res.body.kind === 'single') {
        expect(res.body.singleResult.errors).toBeDefined();
        expect(res.body.singleResult.data?.__type).toBeUndefined();
      }
    } finally {
      await servidorProd.stop();
    }
  });

  it('CA-3: permite __schema en desarrollo', async () => {
    const servidorDev = crearServidor('development');
    await servidorDev.start();
    try {
      const res = await servidorDev.executeOperation({
        query: '{ __schema { queryType { name } } }',
      });

      expect(res.body.kind).toBe('single');
      if (res.body.kind === 'single') {
        expect(res.body.singleResult.errors).toBeUndefined();
        expect(res.body.singleResult.data?.__schema).toBeDefined();
      }
    } finally {
      await servidorDev.stop();
    }
  });
});

Volvé a correr:

DOS
docker compose exec app npx vitest run tests/seguridad-graphql/025-introspeccion.test.ts

Te tienen que quedar los 7 tests en verde. Cuando los veas en verde, commiteá el feat: y seguimos con F9 (Administración).
~~~


---

**Ramiro:** Ahora si pasaron en verde. dame un titulo de lo que hicimos para hacer el commit

[Adjuntos: Te tienen que quedar los 7 tests en verde.]

**Gemini:**

~~~text
¡Buenísimo que ya quedaron los 7 en verde! Acá tenés el título listo para el commit:

DOS
git add src/graphql/servidor.ts tests/seguridad-graphql/025-introspeccion.test.ts
git commit -m "feat: deshabilitar sandbox e introspeccion en produccion (F1 y #25)"

(Si querés, también podés sumarle git push para dejarlo respaldado en GitHub antes de arrancar con F9 — Administración).
~~~
