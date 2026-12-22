# Seguridad de la API GraphQL

Las fallas propias de GraphQL, numeradas a continuación de las 24 del TP4. Cada
una se observa a mano en localhost, se corrige y se cubre con un test de
`npm run test:seguridad`.

## Falla 25: Introspección abierta en producción

### Qué es

La introspección de GraphQL (`__schema`, `__type`) permite consultar la estructura completa de la API desde el propio endpoint: tipos, campos, argumentos, enums, queries y mutaciones. Si queda habilitada en producción, cualquier usuario anónimo o atacante puede obtener gratis el mapa entero de la superficie de ataque, incluyendo operaciones sensibles del panel de administración.

### Cómo se observó

Al enviar una consulta de introspección (por ejemplo, `{ __schema { types { name } } }`) contra el servidor en un entorno que simula producción, GraphQL devolvía normalmente la definición completa del esquema sin requerir autenticación ni bloquear la operación.

### Cómo se corrigió

Se deshabilitó la introspección en la configuración de Apollo Server (`introspection: false`) cuando el entorno es producción (`NODE_ENV === 'production'`), manteniéndola habilitada únicamente en desarrollo y test para no dificultar el trabajo local ni el uso de herramientas de exploración.

### Qué test la cubre

`tests/seguridad-graphql/025-introspeccion.test.ts`: verifica que en modo producción las consultas de introspección (`__schema` / `__type`) sean rechazadas por el servidor y no expongan la estructura del esquema.

## Falla 26: Abuso de alias

### Qué es

Con alias, un mismo campo se pide muchas veces en una sola petición. El límite de intentos del TP4 cuenta peticiones HTTP, así que no sirve para `login` por GraphQL.

### Cómo se observó

En localhost se mandó una petición con cinco `login` con alias y contraseñas malas. Respondió un solo error (`path: ["a"]`) y `data: null`: como `login` es no nulo, el primer fallo corta las mutaciones siguientes. El problema real era otro: `/graphql` no tenía ningún límite de intentos, y las consultas con alias no tenían tope.

### Cómo se corrigió

- `limitarAlias` (`src/graphql/seguridad.ts`): más de 5 alias por operación se rechaza antes de ejecutar, contando los fragmentos.
- `services/intentos-login.service.ts`: 5 fallos por cuenta y 20 por IP cada 15 minutos, contados por intento y anotados antes de comprobar la contraseña.

La ruta REST conserva su propio contador hasta que se borre.

### Qué test la cubre

`tests/seguridad-graphql/026-abuso-de-alias.test.ts` (CA-1 a CA-9). Migra la prueba de fuerza bruta del TP4.

## Falla 27: Consultas profundas

### Qué es

El esquema tiene un ciclo: desde un `Pedido` se llega a su `mesa`, desde la
`Mesa` a sus `pedidos`, y desde cada uno de esos pedidos otra vez a la mesa.
Nada impedía anidar ese camino todas las veces que se quisiera. Cada nivel
multiplica el trabajo: una consulta de unos pocos cientos de caracteres obliga
al servidor a resolver cientos de miles de campos y a ir a la base por cada uno.
Es una denegación de servicio que no necesita volumen de peticiones: alcanza con
una.

### Cómo se observó

Con 30 pedidos en la mesa 4 y una sesión de barista, se mandó esta consulta de
ocho niveles:

```graphql
query {
  pedido(id: "30") { mesa { pedidos(limit: 50) { mesa { pedidos(limit: 50) {
    mesa { pedidos(limit: 50) { mesa { numero } } }
  } } } } }
}
```

Tardó unos **47 segundos** y devolvió unos **615 KB**, sin ningún error. Con más
pedidos en la mesa crece en forma multiplicativa. Medido con el servidor de los
tests (`executeOperation`) sobre una base en memoria.

### Cómo se corrigió

Una regla de validación propia, `limitarProfundidad`, en el bloque de la falla
27 de `src/graphql/seguridad.ts`. Cuenta los campos del camino más largo de
cada operación (el campo raíz cuenta como 1), sigue los fragmentos con nombre y
en línea, y si pasa de **6** reporta «La consulta supera la profundidad máxima
permitida (6 niveles).». El motor corre las reglas de validación antes de
ejecutar, así que no corre ningún resolver: Apollo responde 400 con
`GRAPHQL_VALIDATION_FAILED`. La profundidad de cada fragmento se calcula una sola
vez, para que un documento con fragmentos encadenados no haga crecer el cálculo.

Después de la corrección, la misma consulta se rechaza en milisegundos y la
respuesta pesa 153 bytes. La consulta más profunda del sitio, la de la barra,
tiene 4 niveles.

### Qué test la cubre

- `tests/seguridad-graphql/consultas-profundas.test.ts`: profundidad 7 se rechaza (`CA-1`) sin llamar al servicio de pedidos (`CA-2`), profundidad 6 anda (`CA-3`), la profundidad escondida en fragmentos (`CA-4`, `CA-5`) o en una mutación (`CA-6`) también se rechaza, y las consultas de la barra y del menú pasan (`CA-7`).
- `tests/unitarios/profundidad.test.ts`: la función `profundidadDe`, con fragmentos, introspección y fragmentos cíclicos.

## Falla 28: Consultas costosas

### Qué es

Una consulta poco profunda también puede ser carísima si pide listas grandes
dentro de listas grandes. Con `limit` libre, `pedidos(limit: 500)` trae 500
pedidos, y si para cada uno se pide la mesa con sus propios 500 pedidos, son
250.000 objetos en tres niveles: el límite de profundidad de la falla 27 no lo
frena.

### Cómo se observó

Con 50 pedidos de 3 ítems en la mesa 4 y una sesión de barista, se mandó una
consulta que pide la lista entera con todos sus campos y, para cada pedido, la
lista de su mesa:

```graphql
query {
  pedidos(limit: 50) {
    id estado total creadoEn
    items { cantidad subtotal producto { nombre descripcion } }
    mesa { pedidos(limit: 50) { id items { cantidad producto { nombre } } } }
  }
}
```

Tardó unos **19 segundos** y devolvió unos **540 KB**. Con `limit: 500` el
resolver de `pedidos` ya respondía `BAD_USER_INPUT` por su validación con Zod,
pero esa defensa dependía de que cada lista la tuviera: `productos`, `resenas` y
`usuarios` son de otros resolvers. Medido con el servidor de los tests
(`executeOperation`) sobre una base en memoria.

### Cómo se corrigió

Un plugin de Apollo, `limitarCosto`, en el bloque de la falla 28 de
`src/graphql/seguridad.ts`, registrado en `crearServidor`. Corre en
`didResolveOperation`: después de validar y antes de ejecutar, con las
variables ya disponibles (una regla de validación no las ve, y `limit: $n` es
lo más común).

- Estima el costo de la operación: cada campo suma 1 y cada lista multiplica el costo de su selección por su `limit` (el escrito, el de las variables o el valor por defecto, 20). Las listas sin `limit`, como `items`, multiplican por 20, el tope de ítems de un pedido. Los alias y los fragmentos suman como si estuvieran escritos de corrido.
- Si algún `limit` está fuera de 1 a 50, responde `BAD_USER_INPUT` con «El límite debe estar entre 1 y 50.», en cualquier lista, aunque su resolver no lo valide.
- Si el costo pasa de **5000**, responde `TOO_MANY_REQUESTS` con «La consulta es demasiado costosa. Pedí menos campos o listas más chicas.».

En los dos casos el estado HTTP es 400 y no se ejecuta ningún resolver. La
consulta de arriba cuesta más de 5000 y ahora se rechaza en milisegundos (154
bytes de respuesta). La pantalla de la barra cuesta unos 2650 y el menú unos 400.

### Qué test la cubre

- `tests/seguridad-graphql/consultas-costosas.test.ts`: una consulta sobre el tope da `TOO_MANY_REQUESTS` (`CA-2`) sin llamar al servicio (`CA-3`), `limit: 500` se rechaza escrito o en variables y en cualquier lista (`CA-4`), igual que 0 o negativo (`CA-5`), la barra y el menú pasan (`CA-8`) y una consulta cerca del tope se ejecuta (`CA-9`).
- `tests/unitarios/costo.test.ts`: la función `analizarCosto`, con variables, alias, fragmentos e introspección.

## Falla 29: Batching sin límite

### Qué es

Un servidor GraphQL con batching acepta en un solo `POST` un arreglo de
operaciones y las ejecuta todas. El problema es que cualquier control que cuente
peticiones HTTP (el límite de intentos del login, por ejemplo) ve una sola
petición, aunque adentro vengan 500 consultas caras o 500 intentos de
contraseña. El enunciado pedía apagar el batching o permitir hasta 5
operaciones; elegimos lo más estricto: una petición, una operación.

### Cómo se observó

Apollo Server 4 trae el batching apagado por defecto, así que para ver la falla
se activó un momento `allowBatchedHttpRequests: true` en
`src/graphql/servidor.ts`, se reinició la app y se mandaron lotes con `curl`.
Ese cambio no se subió: después se sacó la línea y `git status` quedó limpio.

Con el batching activado, un arreglo de dos consultas:

```bash
curl -s -i -X POST http://localhost:8090/graphql -H 'Content-Type: application/json' \
  -d '[{"query":"{ __typename }"},{"query":"query Dos { __typename }"}]'
```

respondió `HTTP/1.1 200 OK` con un resultado por operación:

```json
[{"data":{"__typename":"Query"}}
,{"data":{"__typename":"Query"}}
]
```

Un arreglo de 500 operaciones (un archivo de 14,5 KB) respondió `HTTP 200` en
27 ms con un arreglo de 500 resultados: una sola petición HTTP ejecutó 500
consultas. Un lote con tres mutaciones `login` devolvió tres resultados, uno
por mutación: las tres llegaron a ejecutarse.

Con el valor por defecto (batching apagado) el arreglo se rechazaba, pero mal:
`HTTP 400` con el mensaje `Operation batching disabled.`, en inglés, con el
código `BAD_REQUEST` (que no es de los nuestros) y con el stack del servidor.
Además, quedaba a una línea de reabrirse: bastaba con que alguien activara la
opción "para probar".

### Cómo se corrigió

- Un middleware propio, `unaSolaOperacion` (`src/graphql/peticion.ts`), montado
  en `/graphql` antes que Apollo: si el cuerpo es un arreglo, de cualquier
  tamaño, responde `400` con un único error `BAD_USER_INPUT` y el mensaje «Se
  acepta una sola operación por petición.». El arreglo ni siquiera se recorre y
  Apollo nunca lo recibe. También se rechaza el arreglo de una sola operación o
  vacío: la regla es que el cuerpo tiene que ser un objeto.
- `allowBatchedHttpRequests: false` quedó escrito en las opciones de Apollo
  (`opcionesDeApollo` en `src/graphql/servidor.ts`), con un comentario que
  explica por qué se escribe aunque sea el valor por defecto.

Un documento con varias operaciones con nombre y un `operationName` no es un
lote: se ejecuta sólo la elegida, como siempre.

Después de la corrección, el mismo arreglo de 500 operaciones responde:

```json
{"errors":[{"message":"Se acepta una sola operación por petición.","extensions":{"code":"BAD_USER_INPUT"}}]}
```

con `HTTP 400`.

### Qué test la cubre

`tests/seguridad-graphql/029-lotes.test.ts`, dentro de `npm run test:seguridad`:

- `CA-1: un arreglo de operaciones responde 400 con BAD_USER_INPUT`
- `CA-2: un arreglo de 500 operaciones no ejecuta ninguna`
- `CA-3: una mutacion dentro de un arreglo no se ejecuta` (cuenta las reseñas antes y después)
- `CA-4: un arreglo de una operacion o vacio tambien se rechaza`
- `CA-5: una operacion sola responde 200`
- `CA-6: un documento con dos operaciones ejecuta solo la elegida`
- `CA-7: el batching de apollo esta apagado` (lee las opciones con las que se crea el servidor)

CA-5 y CA-6 cuidan que la corrección no rompa las peticiones normales: pasaban
antes de corregir y tienen que seguir pasando.

## Falla 30: Autorización por campo ausente

### Qué es

En GraphQL, la autorización no puede limitarse únicamente a los puntos de entrada (`Query` y `Mutation`). Si un campo público devuelve un objeto relacionado que contiene campos sensibles (por ejemplo, `pedido(id) { mesa { numero pedidos { id total } } }`), cualquier usuario anónimo o con rol `CLIENTE` puede navegar el grafo y leer datos restringidos si el resolver de ese campo no valida permisos por su cuenta.

### Cómo se observó

Al consultar `pedido(id)` pidiendo el subcampo `Mesa.pedidos`, un usuario sin sesión o con rol `CLIENTE` no recibía error de autorización (`UNAUTHENTICATED` / `FORBIDDEN`). Durante las pruebas con `executeOperation` en `tests/seguridad-graphql/030-autorizacion-por-campo.test.ts` también se detectó que `pedido(id: "1")` devolvía `null` en la base de prueba, lo que impedía que GraphQL llegara a ejecutar `Mesa.pedidos` y ocultaba el comportamiento real del resolver.

### Cómo se corrigió

Se protegió el resolver de campo `Mesa.pedidos` en `src/graphql/resolvers/mesa.ts` agregando `requiereRol(ctx, 'barista', 'mozo', 'admin')`, manteniendo público el campo `Mesa.numero` para no afectar la consulta pública de un pedido puntual. Además, en el test se creó un pedido real asociado a una mesa dentro de `beforeAll` para garantizar que `Mesa.pedidos` se ejecute en todos los casos de prueba.

### Qué test la cubre

`tests/seguridad-graphql/030-autorizacion-por-campo.test.ts` (4 tests en verde):
- `CA-1`: anónimo recibe `UNAUTHENTICATED` al pedir `Mesa.pedidos`.
- `CA-2`: `CLIENTE` recibe `FORBIDDEN` al pedir `Mesa.pedidos`.
- `CA-3`: `BARISTA`, `MOZO` y `ADMIN` pueden consultar `Mesa.pedidos` sin errores.
- `CA-4`: anónimo puede consultar `pedido(id) { mesa { numero } }` sin errores.

## Falla 31: Mensajes que filtran el esquema

### Qué es

Aunque la introspección esté apagada (falla 25), GraphQL ayuda a quien escribe mal un campo: el error sugiere el nombre correcto. Con eso se reconstruye el esquema de a pedazos. Además, los errores traían el `stacktrace` con rutas internas del servidor, y un error no previsto repetía su mensaje original, que puede incluir SQL.

### Cómo se observó

En localhost se pidió un campo mal escrito:

```graphql
mutation { cambiarRo(usuarioId: "1", rol: ADMIN) { id } }
```

La respuesta decía `Cannot query field "cambiarRo" on type "Mutation". Did you mean "cambiarRol"?` y traía un `stacktrace` con rutas como `/home/.../node_modules/graphql/validation/...`. Hasta un error esperado como «Necesitás iniciar sesión.» llevaba el stack, con las rutas de `errores.ts`.

### Cómo se corrigió

- `formatearError` (`src/graphql/seguridad.ts`, bloque 31): quita el `stacktrace`; todo error sin un código esperado sale como `INTERNAL_SERVER_ERROR` con el mensaje «Ocurrió un error inesperado. Probá de nuevo.» (el detalle va al log del servidor); y en producción borra la sugerencia «Did you mean».
- `servidor.ts`: `includeStacktraceInErrorResponses: false` y el entorno se pasa a `formatError`.

### Qué test la cubre

- `tests/unitarios/formatear-error.test.ts`: CA-1 a CA-4 sobre la función.
- `tests/seguridad-graphql/031-errores-sin-pistas.test.ts`: con el servidor en producción, un campo mal escrito no sugiere nada (CA-4), no hay `stacktrace` (CA-3) y un fallo de SQL simulado en un resolver no llega al cliente (CA-5).

## Falla 32: Tamaño de petición sin límite

### Qué es

Antes de validar nada, el servidor tiene que leer el cuerpo entero, convertirlo
de JSON y analizar el documento GraphQL. Si no hay un tope propio, alguien
puede mandar documentos de varios cientos de KB que ocupan memoria y
procesador sin haber pasado por ningún control: los límites de profundidad, de
costo y de alias llegan después, cuando el trabajo caro ya está hecho. Ninguna
operación real del sitio se acerca a 100 KB (crear un pedido con 20 ítems pesa
menos de 2 KB), así que ese es el tope.

### Cómo se observó

`/graphql` heredaba el `express.json` general de la app, con un tope de 1 MB.
Se armaron cuatro cuerpos con Python y se mandaron con `curl`:

```bash
curl -s -o r.json -w 'HTTP %{http_code}  %{time_total}s\n' -X POST http://localhost:8090/graphql \
  -H 'Content-Type: application/json' --data-binary @cuerpo-900kb.json
```

| Cuerpo | Qué pasó |
|---|---|
| 900 KB: `{ __typename }` precedido por un comentario de 900 000 caracteres | `HTTP 200` y `{"data":{"__typename":"Query"}}`: leyó, convirtió y analizó el documento entero |
| 900 KB metidos en una variable | `HTTP 400` por `Variable "$r" is never used.`: el rechazo llegó recién en la validación, después de leer y convertir los 900 KB |
| 559 KB: 30 000 campos `__typename` con alias | `HTTP 200` en 0,24 s, con los 30 000 resultados: lo analizó, lo validó y lo ejecutó |
| 1,1 MB | `HTTP 413` y `{"error":"request entity too large"}`: el único tope era el de 1 MB, y respondía con el formato de la API REST y en inglés |

Un JSON mal formado tampoco salía bien:

```bash
curl -s -X POST http://localhost:8090/graphql -H 'Content-Type: application/json' \
  -d '{"query": "<script>alert(1)</script>'
```

respondía `HTTP 400` con `{"error":"Unterminated string in JSON at position 36 (line 1 column 37)"}`:
formato REST, en inglés y con detalles del analizador de JSON.

### Cómo se corrigió

`/graphql` tiene ahora su propio parser, `cuerpoJson` (`src/graphql/peticion.ts`),
que es un `express.json` con tope de `100kb`. En `src/app.ts` se monta antes
que el parser general: si el general corriera primero, leería hasta 1 MB y el
de 100 KB encontraría el cuerpo ya leído. `express.json` corta la lectura en
cuanto se pasa del tope, así que el documento grande nunca llega al analizador
de GraphQL. El tope cuenta el cuerpo entero (variables incluidas) y, si viene
comprimido, ya descomprimido.

Detrás va `erroresDelCuerpo`, un manejador de errores sólo para `/graphql`:

- cuerpo demasiado grande: `HTTP 413` con `BAD_USER_INPUT` y «La petición supera el tamaño máximo permitido (100 KB).»;
- JSON mal formado: `HTTP 400` con `BAD_USER_INPUT` y «El cuerpo de la petición no es un JSON válido.», sin repetir nada de lo recibido;
- cualquier otro error sigue al manejador general.

El tope de 1 MB del resto de la app no se tocó: lo siguen usando rutas REST.

Después de la corrección, los tres cuerpos grandes de arriba responden `HTTP 413` con:

```json
{"errors":[{"message":"La petición supera el tamaño máximo permitido (100 KB).","extensions":{"code":"BAD_USER_INPUT"}}]}
```

y el JSON mal formado, `HTTP 400` con:

```json
{"errors":[{"message":"El cuerpo de la petición no es un JSON válido.","extensions":{"code":"BAD_USER_INPUT"}}]}
```

### Qué test la cubre

`tests/seguridad-graphql/032-tamano.test.ts`, dentro de `npm run test:seguridad`:

- `CA-1: un cuerpo de mas de 100 KB responde 413 con BAD_USER_INPUT` (150 KB)
- `CA-2: el cuerpo rechazado no ejecuta nada`
- `CA-3: un cuerpo de 90 KB se procesa`
- `CA-4: el limite cuenta tambien las variables` (150 KB en una variable)
- `CA-5: un cuerpo que no es JSON responde 400 con BAD_USER_INPUT y no repite lo recibido`
- `CA-6: el limite no alcanza a las otras rutas` (150 KB a la subida de imágenes del panel no da 413)

CA-3 y CA-6 cuidan que el tope no rompa lo que tiene que seguir andando:
pasaban antes de corregir y tienen que seguir pasando. Que el tope cuente los
bytes ya descomprimidos no tiene test propio: es el comportamiento documentado
de `express.json`.

## Aparte: el aviso de Apollo 4 (GHSA-9q82-xgwf-vj6h)

### Qué es

No es una de las fallas del enunciado: es un aviso de seguridad de
`@apollo/server` que no tiene parche en la versión 4 y apareció al revisar las
dependencias. Un error de un navegador de 2025 deja que una página ajena mande,
con la cookie del usuario, un `GET /graphql` con `Content-Type: message/…` sin
el paso previo de CORS. `csrfPrevention` deja pasar cualquier `Content-Type`
que no sea de formulario o `text/plain`, así que la consulta se ejecuta. La
página no puede leer la respuesta ni correr mutaciones (por `GET` se rechazan),
pero por los tiempos puede adivinar si un campo vuelve en `null` o cuántos
elementos trae una lista. El parche está en Apollo 5.5 y el enunciado pide
Apollo 4.

### Cómo se observó

```bash
curl -s -w '\nHTTP %{http_code}\n' -H 'Content-Type: message/http' \
  'http://localhost:8090/graphql?query=%7B__typename%7D'
```

Respondía `HTTP 200` con `{"data":{"__typename":"Query"}}`. Con `text/plain` o
sin `Content-Type`, `csrfPrevention` ya respondía `HTTP 400`.

### Cómo se corrigió

Con la regla del parche de Apollo 5.5, copiada en el middleware `soloJsonEnGet`
de `src/graphql/peticion.ts`, que corre antes que Apollo: un `GET` a `/graphql`
sólo pasa sin `Content-Type` (y ahí sigue decidiendo `csrfPrevention`) o con
`application/json`, con o sin `charset`. Cualquier otro recibe `HTTP 415` con:

```json
{"errors":[{"message":"El tipo de contenido no está permitido.","extensions":{"code":"BAD_USER_INPUT"}}]}
```

El front no se entera: manda todo por `POST` con `application/json`.

### Qué test la cubre

`tests/seguridad-graphql/get-con-content-type.test.ts`, dentro de `npm run test:seguridad`:

- `CA-19: un get con content-type message/http responde 415`
- `CA-19: un get con text/plain responde 415`
- `CA-20: un get con application/json responde la consulta`

CA-20 pasaba antes de corregir y tiene que seguir pasando: cuida que la regla no
bloquee un `GET` legítimo.
