# Especificación: [NOMBRE DE LA FUNCIONALIDAD]

**Carpeta**: `specs/[NNN-nombre]/`

**Origen**: [funcionalidad N o falla N del enunciado]

**Responsable**: [integrante]

**Creada**: [DATE]

**Estado**: Borrador

**Pedido**: "$ARGUMENTS"

## Qué resuelve

[Dos o tres líneas: qué le falta hoy a la API o qué necesita quien la usa.]

## Historias de usuario

<!--
  Ordenadas por prioridad (P1 es la más importante).
  Cada historia se tiene que poder probar sola.
-->

### HU-1: [título corto] (P1)

Como [rol], quiero [acción] para [beneficio].

### HU-2: [título corto] (P2)

Como [rol], quiero [acción] para [beneficio].

## Criterios de aceptación

<!--
  Numerados y verificables, en formato Dado / Cuando / Entonces.
  Cada criterio se convierte en al menos un test, y el nombre del test empieza
  con su número: `CA-3: rechaza cantidad 0 con BAD_USER_INPUT`.
  Si un criterio cambia, se corrige ACÁ primero, en un commit `spec:` propio.
-->

- **CA-1**: **Dado** [estado inicial], **cuando** [acción], **entonces** [resultado que se puede observar].
- **CA-2**: **Dado** [estado inicial], **cuando** [acción], **entonces** [resultado que se puede observar].

## Fragmento de SDL

<!-- Sólo lo que esta funcionalidad agrega o cambia en src/graphql/schema.graphql. -->

```graphql

```

## Casos de error

<!-- El mensaje va en castellano y nunca repite lo que mandó el cliente. -->

| Caso | `extensions.code` | Mensaje | Criterio |
|---|---|---|---|
| [entrada inválida] | `BAD_USER_INPUT` | [mensaje] | CA-n |

## Fuera de alcance

- [Lo que esta funcionalidad NO hace, y en qué especificación queda.]

## Supuestos y decisiones

- [Lo que el enunciado no define y cómo lo resolvió el grupo, con el motivo.]
