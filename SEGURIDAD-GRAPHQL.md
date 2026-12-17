# Seguridad de la API GraphQL

Las fallas propias de GraphQL, numeradas a continuación de las 24 del TP4. Cada
una se observa a mano en localhost, se corrige y se cubre con un test de
`npm run test:seguridad`.

## Falla 25: Introspección abierta en producción

### Qué es

### Cómo se observó

### Cómo se corrigió

### Qué test la cubre

## Falla 26: Abuso de alias

### Qué es

### Cómo se observó

### Cómo se corrigió

### Qué test la cubre

## Falla 27: Consultas profundas

### Qué es

### Cómo se observó

### Cómo se corrigió

### Qué test la cubre

## Falla 28: Consultas costosas

### Qué es

### Cómo se observó

### Cómo se corrigió

### Qué test la cubre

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

### Cómo se observó

### Cómo se corrigió

### Qué test la cubre

## Falla 31: Mensajes que filtran el esquema

### Qué es

### Cómo se observó

### Cómo se corrigió

### Qué test la cubre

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
