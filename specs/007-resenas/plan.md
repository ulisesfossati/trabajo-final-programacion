# Plan: 007

- `resolvers/resena.ts`: Zod (`esquemaResena`, exportado), `resenas` y `crearResena` sobre `comentarios.service.ts`.
- `comentarios.service.listar(limite?)` suma `LIMIT $1` parametrizado; la ruta REST lo llama sin argumento.
- Front: login en el sitio y reseñas con operaciones con nombre (rama aparte).
