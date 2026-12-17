# Constitución de Cafetería Origen (API GraphQL)

Principios que valen para toda especificación, todo plan y todo PR de la parte
GraphQL. El detalle operativo (comandos, estructura, límites) está en `AGENTS.md`.

## Principios

### I. La especificación va primero

Cada funcionalidad y cada falla se especifica en `specs/NNN-nombre/` antes de
escribir código. La especificación se aprueba en un PR revisado por otro
integrante. El agente puede ayudar a redactarla; la aprueba el grupo.

### II. Primero el test, en rojo (no negociable)

Cada criterio de aceptación se convierte en al menos un test cuyo nombre lo
referencia (`CA-3: ...`). El test entra al historial fallando, antes que el
código que lo pone en verde. Nadie, tampoco el agente, modifica un test para que
pase: si un test está mal, primero se corrige la especificación en un commit
propio.

### III. El esquema es la única fuente de verdad

`src/graphql/schema.graphql` define la API. Los tipos de los resolvers se
generan con `npm run codegen` y no se escriben a mano.

### IV. TypeScript estricto

`"strict": true` y sin `any`, también en los resolvers y en los tests.

### V. Resolvers delgados

Un resolver valida la entrada con Zod, controla el rol y llama a `services/`.
La lógica de negocio vive en los servicios.

### VI. Seguridad por defecto

Consultas SQL siempre parametrizadas. Lo que llega del cliente se valida en el
servidor. La autorización se controla en cada campo que la necesita, no sólo en
la raíz. Los errores no dan pistas: ni stack, ni SQL, ni lo que mandó el
cliente. Toda consulta tiene un costo acotado (profundidad, alias, `limit`,
tamaño). Las 24 fallas del TP4 siguen cerradas.

### VII. Lo más simple que resuelve el problema

No se agregan capas, opciones ni dependencias que la especificación no pide.

## Flujo de trabajo

Una rama por funcionalidad y un PR a `main` revisado por otro integrante. En el
historial, cada funcionalidad sigue este orden: `spec:`, `test: ... (rojo)`,
`feat: ... (verde)` y, si hace falta, `refactor:`. Antes de abrir el PR quedan
en verde `npm test`, `npm run test:seguridad` y `npm run check:security`.

## Gobernanza

Esta constitución manda sobre cualquier otra práctica del repositorio. Un
cambio a estos principios se propone en un PR propio y lo aprueba el grupo.
Quien revisa un PR comprueba que los cumpla.

**Versión**: 1.0.0 | **Ratificada**: 2026-12-17 | **Última modificación**: 2026-12-17
