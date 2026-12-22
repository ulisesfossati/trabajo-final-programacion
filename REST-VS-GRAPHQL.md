# REST contra GraphQL en Cafetería Origen

La API pasó de varias rutas REST a una sola, `POST /graphql`. Esta página cuenta qué ganamos y qué perdimos, con lo que se pudo comprobar.

## Cómo se midió (y qué no se midió)

- **Qué se midió:** la cantidad de peticiones de cada pantalla (leída del código del front, antes en la etiqueta `entrega-tp4` y ahora en `main`) y el tamaño en bytes de cada respuesta. Para los bytes se llamó a las rutas REST y a las operaciones GraphQL de las mismas pantallas con Supertest, sobre el mismo `main`, con la base en memoria, el catálogo inicial y 20 pedidos de prueba (mesas 1 a 12, productos 5 y 19), con la sesión del administrador.
- **Qué no se midió:** los tiempos en el navegador, el tamaño con cabeceras y compresión, ni nada con las DevTools. Los milisegundos que dio la prueba son del proceso de Node con una base en memoria y no dicen nada de una red real, así que no se publican. El peso de la consulta que viaja en cada petición GraphQL (unos cientos de bytes, en el cuerpo del `POST`) tampoco se contó.

## Peticiones y bytes por pantalla

| Pantalla | REST antes | GraphQL ahora |
|---|---|---|
| Menú del sitio | 1 petición, 5.793 B | 1 petición, 4.441 B |
| Pedidos del panel | 1 petición, 2.520 B | 1 petición, 2.110 B |
| Resumen del panel | 3 peticiones una detrás de otra (facturación, más vendido, cantidad vendida), 179 B en total | 1 petición, 263 B |
| Reportes del panel | 3 peticiones una detrás de otra (facturación, ticket promedio, más vendido), 161 B en total | 1 petición, 263 B (la misma operación del resumen) |

Lo que muestra la tabla:

- **Menos peticiones donde una pantalla juntaba datos de varias rutas.** El resumen y los reportes del panel hacían tres peticiones encadenadas (cada una esperaba a la anterior); ahora es una sola, y eso son dos viajes de ida y vuelta menos.
- **Menos bytes donde el front pide solo lo que muestra.** El menú baja un 23 % y los pedidos del panel un 16 %, porque cada operación pide los campos de la pantalla (el menú no trae `gramosCafe` y la lista de pedidos no trae los ítems).
- **No siempre baja el peso.** En el resumen la respuesta de GraphQL pesa más (263 B contra 179 B) porque trae también `unidadesPorTipo` y `ticketPromedio` en la misma respuesta. Se ganó en viajes, no en bytes.

## Lo que ganamos

- **Menos peticiones por pantalla** en las que antes juntaban varias rutas (resumen y reportes: de 3 a 1).
- **Respuestas a medida.** El cliente pide los campos que dibuja, así que no hay campos de más ni rutas nuevas para cada pantalla.
- **Un solo contrato.** El esquema (`schema.graphql`) describe todo, y de él salen los tipos de los resolvers (`npm run codegen`), así que front y back no se desincronizan sin que un test lo note.
- **Una sola puerta de entrada.** Un único endpoint para vigilar, con sus topes (profundidad, costo, alias, tamaño, lotes).

## Lo que perdimos

- **Caché HTTP.** Una ruta `GET` de REST manda un `ETag` y el navegador puede preguntar «¿cambió?» y recibir un `304` sin cuerpo (se comprobó con `GET /api/productos`). Las consultas GraphQL son `POST` y el servidor responde `Cache-Control: no-store`: cada vez se vuelve a pedir y a ejecutar todo. Habría que armar la caché a mano (por ejemplo, con consultas persistidas por `GET`), y no lo hicimos.
- **Códigos de estado.** REST contesta `401` a un login malo. GraphQL contesta `200` aunque la operación falle: el error va en `errors[].extensions.code` (`UNAUTHENTICATED`, `FORBIDDEN`, etc.), así que cualquier herramienta que mire solo el estado HTTP (monitoreo, balanceadores, logs) ve todo en verde. Quien consume la API tiene que mirar `errors`, y por eso `graphql.js` lo revisa siempre.
- **Subida de archivos.** GraphQL no transporta archivos de forma nativa. La subida de imágenes sigue siendo la única ruta REST (`POST /api/admin/imagenes`), con un cuerpo JSON con el archivo en base64 (que pesa aproximadamente un tercio más que el archivo) y su propio token CSRF. Quedaron dos formas de hablar con el servidor.
- **Superficie nueva de ataque.** GraphQL trajo ocho fallas que REST no tenía (la introspección abierta, el abuso de alias, las consultas profundas y costosas, el batching, la autorización por campo, los mensajes que filtran el esquema y el tamaño sin límite). Cada una tiene su corrección y su test, y cuesta mantenerlas.
- **Complejidad.** Hay que sumar resolvers, DataLoader para evitar el N+1, un generador de tipos y reglas de validación. Para una cafetería con diez funcionalidades es bastante más maquinaria que las rutas de antes.

## Conclusión

Para pantallas que juntan datos de varias fuentes (el panel) GraphQL redujo viajes y bytes sobrantes. En lo que REST hacía bien por sí solo (leer un catálogo que casi no cambia, devolver estados HTTP claros, subir un archivo) perdimos o tuvimos que mantener REST. No se midieron tiempos reales: la mejora de velocidad es una consecuencia esperable de hacer menos viajes, pero queda sin comprobar.
