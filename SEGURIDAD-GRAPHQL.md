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

### Cómo se observó

### Cómo se corrigió

### Qué test la cubre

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

### Cómo se observó

### Cómo se corrigió

### Qué test la cubre
