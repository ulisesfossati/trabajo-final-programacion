# Uso de IA

Bitácora del trabajo con agentes de IA en la parte GraphQL. No es un registro de
todo lo que se le pidió al agente: cada entrada cuenta un caso en el que lo que
devolvió estaba mal, era inseguro o hubo que corregirlo, y cómo nos dimos cuenta.

Las reglas con las que trabaja el agente están en [AGENTS.md](AGENTS.md) y las
sesiones exportadas en [docs/sesiones/](docs/sesiones/).

## Formato de una entrada

```markdown
## N. Título corto

- **Fecha e integrante**:
- **Agente**: (herramienta y modelo)
- **Funcionalidad o falla**: (número y carpeta de la especificación)
- **Qué se le pidió**:
- **Qué devolvió**:
- **Qué estaba mal o era inseguro**:
- **Cómo se detectó**: (qué test, qué revisión o qué prueba a mano)
- **Cómo se corrigió**: (commit o PR)
- **Qué aprendimos**:
```

Hacen falta al menos 5 entradas, y al menos 2 tienen que tratar las fallas 25 a 32.

## Entradas

<!-- Cada integrante suma las suyas acá, numeradas en el orden en que pasaron. -->
