# Especificación: Tamaño de petición sin límite

**Carpeta**: `specs/032-peticiones-grandes/`

**Origen**: falla 32 del enunciado

**Responsable**: Ulises

**Creada**: 2026-12-17

**Estado**: En revisión

**Pedido**: "Un documento GraphQL de varios MB satura el parser. Corrección esperada: límite de tamaño del body, por ejemplo de 100 KB."

## Qué resuelve

Antes de validar nada, el servidor tiene que leer el cuerpo entero, convertirlo
de JSON y analizar el documento GraphQL. Hoy `/graphql` hereda el límite
general de la app, de 1 MB: alcanza para mandar documentos enormes que ocupan
memoria y procesador sin haber pasado ningún control. Ninguna operación real
del sitio se acerca a 100 KB.

## Historias de usuario

### HU-1: Cortar la petición grande antes de procesarla (P1)

Como responsable del servidor, quiero que `/graphql` rechace un cuerpo de más
de 100 KB sin analizarlo, para que un documento gigante no consuma recursos.

### HU-2: Un rechazo que se entienda (P2)

Como quien integra un cliente, quiero que el rechazo llegue como un error de
GraphQL en castellano, igual que el resto de los errores de la API.

## Criterios de aceptación

- **CA-1**: **Dado** un `POST /graphql` con un cuerpo de más de 100 KB, **cuando** llega al servidor, **entonces** responde HTTP 413 con un único error: `extensions.code = "BAD_USER_INPUT"` y el mensaje «La petición supera el tamaño máximo permitido (100 KB).».
- **CA-2**: **Dado** ese mismo cuerpo, **cuando** el servidor lo rechaza, **entonces** no ejecuta nada: la respuesta no trae `data`.
- **CA-3**: **Dado** un `POST /graphql` con un cuerpo válido de 90 KB, **cuando** llega al servidor, **entonces** se procesa normalmente y responde 200.
- **CA-4**: **Dado** un cuerpo de más de 100 KB que lleva el tamaño en las variables y no en la consulta, **cuando** llega al servidor, **entonces** se rechaza igual: el límite es del cuerpo entero.
- **CA-5**: **Dado** un `POST /graphql` cuyo cuerpo no es un JSON válido, **cuando** llega al servidor, **entonces** responde HTTP 400 con `extensions.code = "BAD_USER_INPUT"` y el mensaje «El cuerpo de la petición no es un JSON válido.», sin repetir lo que se mandó.
- **CA-6**: **Dada** una ruta que no es `/graphql` (por ejemplo la subida de imágenes), **cuando** recibe un cuerpo de más de 100 KB, **entonces** sigue valiendo su propio límite: esta corrección sólo toca `/graphql`.

## Fragmento de SDL

Sin cambios: la falla está en el transporte HTTP, no en el esquema.

## Casos de error

| Caso | Estado HTTP | `extensions.code` | Mensaje | Criterio |
|---|---|---|---|---|
| Cuerpo de más de 100 KB | 413 | `BAD_USER_INPUT` | La petición supera el tamaño máximo permitido (100 KB). | CA-1, CA-4 |
| Cuerpo que no es JSON válido | 400 | `BAD_USER_INPUT` | El cuerpo de la petición no es un JSON válido. | CA-5 |

Los dos responden con el formato de GraphQL:
`{ "errors": [ { "message": "...", "extensions": { "code": "BAD_USER_INPUT" } } ] }`.

## Fuera de alcance

- Varias operaciones en una petición: `specs/029-lotes-de-operaciones`.
- Consultas chicas pero caras (profundas, con listas grandes o con muchos alias): `specs/026` a `028`.
- La subida de imágenes del panel, que sigue siendo REST y tiene su propio límite.

## Supuestos y decisiones

- **100 KB**, el valor que sugiere el enunciado. La operación más grande del sitio (crear un pedido con 20 ítems) pesa menos de 2 KB.
- **El límite se aplica mientras se lee el cuerpo**, no después: el servidor deja de leer cuando se pasa, así que el documento grande nunca llega al analizador.
- **Se usa `BAD_USER_INPUT`**: de los códigos de la API, es el que corresponde a una entrada que el servidor no acepta. El estado HTTP (413) da el detalle.
- **El JSON mal formado se resuelve acá** porque es el mismo punto del recorrido (la lectura del cuerpo) y, sin esto, `/graphql` respondería ese error con el formato de la API REST.
- **El límite general de 1 MB del resto de la app no se toca**: lo usan rutas REST que todavía existen.
