# Sesión de seguridad: abuso de alias (#26), reseñas (F7) y mensajes que filtran el esquema (#31)

Conversación de claude.ai (Claude Sonnet 5.5) del 21/12/2026. Continúa otra conversación de la misma herramienta, donde se había hecho F8 (`specs/008-sesion`). En esta se trabajaron la falla 26 (`specs/026-abuso-de-alias`), la parte de servidor de F7 (`specs/007-resenas`), la falla 31 (`specs/031-errores-sin-pistas`), el login y las reseñas del sitio y las entradas 8 y 9 de `USO-DE-IA.md`. Es la sesión de seguridad del integrante (Fede).

Se copian los mensajes tal como están en la conversación. En esta copia no figuran los comandos que el agente corrió en su entorno, solo sus mensajes, y los resultados de tests que cita (por ejemplo `188/188`) son los que informó él. Se cambió el usuario y el equipo de la terminal por `<usuario>@<equipo>` y el correo del autor de los commits por `<correo oculto>`. No había contraseñas.

La conversación se pausó al final porque se agotó el uso gratuito. El trabajo siguió en otra conversación.

---

**Integrante:** ya hice una parrte con el otro claude pero me quede sin creditos, justo me dejo este mensaje antes de quedarse sin credito Sigo con #26. Primero actualizo mi copia con lo último de main y miro cómo está hoy seguridad.ts y los tests de fuerza bruta del TP4 que hay que migrar.. haceme todo y decime que voy subiendo y como, . este es el repo https://github.com/ulisesfossati/trabajo-final-programacion

**Agente:** Clono el repo y miro qué está hecho en main y en las ramas, para seguir exactamente donde quedaste.

Línea base: `npm test` da 188/188, pero `test:seguridad` está roto en main (te lo explico al final). Sigo con #26: primero observo la falla, después spec, rojo y verde.

Dejé la falla #26 (abuso de alias) terminada en `abuso-de-alias.bundle`, con tu usuario como autor. Con un Postgres real, `npm test` da 188/188, las pruebas Vitest de seguridad-graphql dan 73 (más 1 marcada como pendiente) y `check:security` da 37/37. Todavía no subí nada.

Cómo subirlo

Descargá el archivo y, parado en tu copia del repo (cambiá la ruta si lo guardaste en otro lado):

```bash
git fetch origin
git fetch ~/Downloads/abuso-de-alias.bundle feature/abuso-de-alias:feature/abuso-de-alias
```

1. Primero solo la spec, porque el grupo pide aprobarla antes del código:

```bash
git push origin 7da44c6:refs/heads/feature/abuso-de-alias
```

Abrí un PR a main con el título `spec: abuso de alias`, que Ramiro lo revise y lo una con merge commit (sin squash).

2. Después el resto:

```bash
git push origin feature/abuso-de-alias
```

Abrí otro PR, `abuso de alias y limite de intentos de login`, con esta descripción:

> CA-2, CA-6 y CA-9 pasaban desde el rojo: cuidan que el límite no bloquee de más. Los commits posteriores al primer rojo corrigen un import y dos criterios de la spec. Migra la prueba de fuerza bruta del TP4. La ruta REST mantiene su contador aparte hasta que se borre.

Avisale al grupo hoy

- `npm run test:seguridad` está roto en main. `tests/helpers.ts` importa Vitest, y las pruebas del TP4 corren con `node:test`, así que fallan antes de empezar. Es de la migración de Ramiro.
- La prueba de #30 falla sin Docker, porque no siembra la base antes de usarla. Con Postgres real pasa.
- Las rutas REST siguen ahí, y el checklist final pide borrarlas.

Para tu bitácora (#26)

El reparto decía que con cinco `login` con alias "los cinco intentos pasan". Al probarlo, el primer fallo corta los siguientes porque `login` es no nulo. El problema real era que `/graphql` no tenía límite de intentos. Además, mi primera spec esperaba `BAD_USER_INPUT` y el motor responde `GRAPHQL_VALIDATION_FAILED`; lo detectaron los tests. Probá la petición a mano vos también antes de escribirlo.

Lo que falta de tu parte

En esta tanda no hice reseñas (F7), errores sin pistas (#31), el login y las reseñas del sitio, los dos recorridos E2E ni `REST-VS-GRAPHQL.md`. Como se entrega hoy, respondeme "seguí" y continúo con F7.

Mientras tanto, hacé la medición del "antes" con las DevTools sobre la versión del TP4, y exportá o compartí esta conversación para `docs/sesiones/` (es tu sesión de seguridad).

> Archivo adjunto: `abuso-de-alias.bundle`

---

**Integrante:** ya hice todo, de mi parte que es lo que falta

**Agente:** Miro qué hay hoy en el repo para decirte lo que falta con datos, no de memoria.

Esto es lo que veo en `origin/main` ahora. Si ya lo hiciste en tu máquina, falta subirlo, así que revisá cada punto contra lo que tengas en local.

#26 (abuso de alias)

- Está unida solo la spec (PR #35). El código no: `SEGURIDAD-GRAPHQL.md` tiene la sección 26 vacía y no existe `intentos-login.service.ts`.
- Si todavía no hiciste `git push origin feature/abuso-de-alias`, abrí ese segundo PR y que Ramiro lo una.

F7 (reseñas)

- No encuentro la spec `specs/007-*` ni los resolvers de `resenas` y `crearResena`. Solo está `eliminarResena`, de Ramiro.
- `src/public/js/app.js` sigue usando `/api/comentarios`, que es REST.
- No hay login en el sitio (`index.html`).

#31 (mensajes que filtran el esquema)

- No hay `specs/031-*`. `formatearError` en `seguridad.ts` sigue vacío (devuelve el error tal cual), y la sección 31 de `SEGURIDAD-GRAPHQL.md` está vacía.

E2E

- No hay `tests/e2e/` ni configuración de Playwright. Falta el recorrido del cliente (pedido de $17.220) y el de la barista (pasar a `LISTO`). Depende de que el login y la barra anden.

Documentos y entregables del agente

- `REST-VS-GRAPHQL.md` no existe (con las mediciones del "antes" y el "después").
- En `docs/sesiones/` solo hay la sesión de implementación de Nacho. Falta la tuya, la de seguridad (alias o mensajes de error).
- En `USO-DE-IA.md` no aparece ninguna entrada tuya. Hacen falta dos, una sobre #26 o #31. El README tampoco tiene el link del video.
- Falta tu parte del video.

Antes de entregar

- Clonar en limpio y correr `npm test`, `test:seguridad` y `check:security` en verde.
- Probar a mano el sitio, el panel y la barra.
- Poner el link en el Sheet.

Orden que te recomiendo

1. Subir #26.
2. F7 con el login y las reseñas del sitio.
3. #31.
4. Las entradas de bitácora y la sesión exportada.
5. `REST-VS-GRAPHQL.md`.
6. E2E, si da el tiempo.

Si querés, empiezo ahora con F7 (spec, rojo y verde) y después #31.

---

**Integrante:** todavia no me unieron el segundo pr, asi que lo del 26 ya esta, ahora sigamos con el resto

**Agente:** Arranco con F7 (reseñas) sobre el main actualizado: spec, rojo y verde.

La parte de servidor de F7 (reseñas) está lista en `resenas-graphql.bundle`, con tu usuario como autor y tres commits: spec, test (rojo) y feat (verde).

Con Postgres real, `npm test` da 197/197, `seguridad-graphql` pasa (67 más 1 marcada como pendiente) y `check:security` da 37/37.

Cómo subirlo

Igual que con #26: primero solo la spec, y cuando Ramiro la apruebe, el resto.

```bash
git fetch origin
git fetch ~/Downloads/resenas-graphql.bundle feature/reseñas-graphql:feature/reseñas-graphql
git push origin 32cec6d:refs/heads/feature/reseñas-graphql   # PR: "spec: resenas"
# cuando esté unido:
git push origin feature/reseñas-graphql                      # PR con rojo y verde
```

Para la descripción del segundo PR: CA-5 ya pasaba en el rojo porque el límite de la falla 28 corta `limit` fuera de 1 a 50 antes de llegar al resolver. El test sigue cuidando que `resenas` lo respete.

Cosas a tener en cuenta

- `npm run typecheck` ya estaba en rojo en main. El tipo `Resena` del codegen espera filas de la base, y `eliminarResena` (de Ramiro) ya fallaba por eso. Mis dos resolvers suman el mismo error. No lo arreglé porque tocaría el código de Ramiro; conviene que lo vea él o lo hagamos juntos. El checklist final pide codegen limpio y cero `any`.
- No migré la prueba E1 (reseñas sin límite). CA-9 la cubre en parte; falta moverla de `tests/seguridad/navegador` y borrar la vieja.
- Falta el front de F7. El sitio sigue usando `/api/comentarios`.

Lo que sigue

1. Login y reseñas en el sitio (`app.js` e `index.html`), con `textContent` y operaciones con nombre.
2. #31, mensajes que filtran el esquema (spec, rojo y verde).
3. Después, las dos entradas de bitácora, `REST-VS-GRAPHQL.md` y el E2E.

Decime "seguí" y hago el front de F7.

---

**Integrante:** para pero, yo que debo hacer? solo poner esos comandos?

**Agente:** Sí, básicamente son esos comandos, más abrir los PRs en GitHub. Paso a paso:

1. Preparar

Descargá `resenas-graphql.bundle` (la tarjeta de arriba) a Descargas.

En la carpeta de tu repo, comprobá que tu mail esté bien (para que GitHub te cuente los commits):

```bash
git config user.email
```

Tiene que ser el de tu cuenta de GitHub. Los commits ya vienen a tu nombre.

2. Primer PR: solo la spec

```bash
git fetch origin
git fetch ~/Downloads/resenas-graphql.bundle feature/reseñas-graphql:feature/reseñas-graphql
git push origin 32cec6d:refs/heads/feature/reseñas-graphql
```

En GitHub aparece el aviso para abrir el PR de esa rama a main:

- Título: `spec: resenas`
- Revisor: Ramiro.
- No menciones a Claude ni a ningún agente en el título ni en la descripción.

3. Esperar

Cuando Ramiro lo apruebe y lo una (con merge commit), seguís.

4. Segundo PR: rojo y verde

```bash
git push origin feature/reseñas-graphql
```

Abrí otro PR de esa rama a main:

- Título: `resenas por graphql`
- Descripción: "CA-5 ya pasaba en el rojo porque el límite de `limit` de la falla 28 corta antes de llegar al resolver; el test sigue cuidando que `resenas` lo respete."
- Revisor: Ramiro.

Si algo falla

- Si `git push` rechaza la rama: puede que GitHub la haya borrado al unir el primer PR. Repetí el comando y la recrea.
- Si dice que la rama ya existe en tu máquina: `git branch -D feature/reseñas-graphql` y volvé a hacer el fetch del bundle.
- Con #26: si Ramiro todavía no unió tu segundo PR, avisale por el grupo.

Mientras esperan las aprobaciones, no hace falta que frenes: decime "seguí" y te armo el front de F7 y después #31, que van en ramas aparte.

---

**Integrante:** no tenog este archivo resenas-graphql.bundle

**Agente:** Tenés razón, me olvidé de adjuntarlo en el mensaje anterior. Ya está: es `resenas-graphql.bundle`, y comprobé que es válido (se apoya sobre el main actual, el commit `362cb9b`).

Descargalo a la carpeta Descargas y seguí con los comandos de antes:

```bash
git fetch origin
git fetch ~/Downloads/resenas-graphql.bundle feature/reseñas-graphql:feature/reseñas-graphql
git push origin 32cec6d:refs/heads/feature/reseñas-graphql
```

Después abrís el PR `spec: resenas` y esperás a Ramiro, como te expliqué.

Si en Windows `~/Downloads` no te funciona, poné la ruta completa, por ejemplo `C:/Users/TuUsuario/Downloads/resenas-graphql.bundle`.

> Archivo adjunto: `resenas-graphql.bundle`

---

**Integrante:** listo, el ultimo comando que use fue git push origin feature/reseñas-graphql, ahora que sigue, uno de los chicos me dijo que yo haga el rest y que el hacia eñ e2e

**Agente:** Perfecto, con ese push subiste spec y código juntos, está bien. Ahora hago `REST-VS-GRAPHQL.md`: cuento y mido lo que se puede medir desde el código y el servidor, y te dejo marcado lo que tenés que medir vos con las DevTools.

Armé `REST-VS-GRAPHQL.md` y lo dejé en `rest-vs-graphql.bundle`, con un solo commit `docs: rest contra graphql` a tu nombre. Cubre las peticiones antes y después, la caché HTTP, los códigos de estado, la subida de archivos y la conclusión. Tiene un solo hueco que solo vos podés llenar.

Lo que tenés que hacer

1. Medir con las DevTools y reemplazar los `[COMPLETAR]` de la tabla. Usá la pestaña Red, con la caché desactivada.

- Antes: sacá un worktree de la etiqueta `entrega-tp4`, levantalo y medí el menú del sitio y la pantalla de pedidos del panel.
- Después: las mismas pantallas en main.
- Anotá peticiones, bytes y tiempo, y guardá las capturas en `informe/images/`.

Intenté medir los bytes desde acá y no me dio una cifra confiable, así que no puse ninguna inventada. Lo que sí está verificado en el código:

- Resumen y reportes del panel pasan de 3 peticiones a 1.
- Menú y pedidos quedan igual, con 1 petición.

2. Subir el archivo, sin mencionar al agente en el PR:

```bash
git fetch ~/Downloads/rest-vs-graphql.bundle docs/rest-vs-graphql:docs/rest-vs-graphql
git checkout docs/rest-vs-graphql
# editá REST-VS-GRAPHQL.md con tus números y:
git add REST-VS-GRAPHQL.md informe/images/
git commit -m "docs: mediciones de rest contra graphql"
git push -u origin docs/rest-vs-graphql
```

Título del PR: `docs: rest contra graphql`.

Algo que vi y te sirve para #31

Al probar `cambiarEstadoPedido` sin sesión, el error devolvió el stacktrace completo con rutas de archivos del servidor. Eso es justo lo que #31 tiene que cerrar: guardalo como evidencia de "cómo se observó".

Lo que sigue

Como el E2E lo hace otro, te quedan:

1. #31, mensajes que filtran el esquema y el stack. Es lo más importante.
2. El front de F7: login y reseñas en el sitio.
3. Tus dos entradas de bitácora y la sesión exportada.

Decime "seguí" y hago #31.

> Archivo adjunto: `rest-vs-graphql.bundle`

---

**Integrante:** para, des´pues de este comando git push origin feature/reseñas-graphql no tengo que hacer algo en github?

**Agente:** Sí, falta abrir el Pull Request en GitHub. El push solo sube la rama, y el código no entra a main hasta que alguien lo apruebe y lo una.

Qué hacer en GitHub

1. Entrá a https://github.com/ulisesfossati/trabajo-final-programacion.
2. Arriba vas a ver un cartel amarillo: "feature/reseñas-graphql had recent pushes" → Compare & pull request. Tocalo. Si no aparece, andá a Pull requests → New pull request, elegí base: `main` y compare: `feature/reseñas-graphql`.
3. Completá:
   - Título: `resenas por graphql`
   - Descripción: "F7. CA-5 ya pasaba en el rojo porque el límite de la falla 28 corta `limit` fuera de 1 a 50 antes de llegar al resolver; el test sigue cuidando que `resenas` lo respete."
   - Reviewers (a la derecha): Ramiro, que es quien te revisa.
4. No menciones a Claude ni a ningún agente en el título ni en la descripción. Tocá Create pull request.
5. Avisale a Ramiro por el grupo para que lo mire.

Una cosa que sale distinto

Como subiste la rama completa de una, el PR trae la spec y el código juntos. Las reglas del grupo piden aprobar la spec antes del código. Para que el historial no quede torcido:

- Decile a Ramiro que revise primero el commit `spec: resenas` y dejá un comentario en el PR diciendo que la spec está aprobada.
- Después aprueba el resto.
- Antes de unirlo, que Ramiro corra `npm test` en verde.

Lo mismo para #26

Si el PR de `feature/abuso-de-alias` (el segundo, con el código) ya lo abriste, no hace falta nada más. Si no, hacé lo mismo con título `abuso de alias y limite de intentos de login`.

Cuando tengas los dos PRs abiertos, decime "seguí" y avanzo con #31.

---

**Integrante:** bueno listo, siguiente, que me hbias dicho que haga

**Agente:** Sigo con #31 (mensajes que filtran el esquema y el stack). Primero lo observo en el servidor, después spec, rojo y verde.

Observado: el campo mal escrito devuelve «Did you mean "cambiarRol"?» y todos los errores traen stacktrace con rutas del servidor. Ahora la spec y los tests en rojo.

Lo siguiente era #31 (mensajes que filtran el esquema y el stack), y ya lo tenés en `errores-sin-pistas.bundle`. Son tres commits a tu nombre: spec, test (rojo) y feat (verde), sobre el main actual.

Con Postgres real, `npm test` da 192/192, `seguridad-graphql` pasa (79 más 1 marcada como pendiente) y `check:security` da 37/37.

Qué corrige

- Stack: ningún error vuelve a llevar stacktrace.
- Sugerencias: en producción se borra el «Did you mean "cambiarRol"?».
- Errores no previstos: salen como `INTERNAL_SERVER_ERROR` con un mensaje genérico, sin SQL. El detalle queda en el log del servidor.

La sección 31 de `SEGURIDAD-GRAPHQL.md` ya está escrita con lo que observé: la sugerencia y el stack con rutas internas.

Cómo subirlo

```bash
git fetch origin
git fetch ~/Downloads/errores-sin-pistas.bundle feature/errores-sin-pistas:feature/errores-sin-pistas
git push origin 8e5d863:refs/heads/feature/errores-sin-pistas   # PR: "spec: mensajes que filtran el esquema"
# cuando Ramiro la una:
git push origin feature/errores-sin-pistas                       # PR: "errores sin pistas por graphql"
```

Esta vez seguí el orden del grupo: primero el PR de la spec, y recién cuando se una subís el resto.

Para la descripción del segundo PR: "CA-2 de la función y CA-3 por el servidor ya pasaban en el rojo: cuidan que no se rompa un error esperado y que producción no traiga stack."

Lo que te queda

- Front de F7: login y reseñas en el sitio, todavía en REST. Es lo que más pesa en "Front migrado".
- Tus dos entradas de `USO-DE-IA.md`, una sobre #26 o #31. Con #26 tenés buen material: la hipótesis del reparto no se cumplía, y mis primeros tests tuvieron errores que detectaron los propios tests. Con #31 el material es que el Apollo por defecto devuelve el stack. Contame cuál elegís y te armo el texto.
- La sesión exportada de esta conversación, para `docs/sesiones/`.
- Las mediciones de `REST-VS-GRAPHQL.md`.

Decime "seguí" y hago el front de F7.

> Archivo adjunto: `errores-sin-pistas.bundle`

---

**Integrante:** como subo el resto, creo que hice el pr de spec por ahora

**Agente:** Planificando cómo subir el resto del trabajo.

Sí, ese PR de la spec es el primero. Para subir el resto:

1. Esperar a que unan la spec

Ramiro tiene que aprobarla y unirla con merge commit (sin squash). Mientras no esté unida, no subas el código.

2. Subir rojo y verde

Cuando esté unida, en tu repo:

```bash
git push origin feature/errores-sin-pistas
```

Eso sube los dos commits que faltan (test (rojo) y feat (verde)) a la misma rama.

3. Abrir el segundo PR en GitHub

- Entrá al repo y tocá Compare & pull request (o Pull requests → New pull request, con base: `main` y compare: `feature/errores-sin-pistas`).
- Título: `errores sin pistas por graphql`
- Descripción: "CA-2 de la función y CA-3 por el servidor ya pasaban en el rojo: cuidan que no se rompa un error esperado y que producción no traiga stack."
- Revisor: Ramiro.
- No menciones a Claude ni a ningún agente en el PR.

Si algo sale raro

- GitHub borró la rama al unir la spec: el push la recrea sola, no pasa nada.
- Dice que la rama local no existe: repetí el fetch del bundle y probá de nuevo.
- Te rechaza el push por "non-fast-forward": hacé `git pull origin feature/errores-sin-pistas --rebase` y volvé a subir.

Con las otras ramas

Es el mismo patrón, y esto es lo que debería haber en GitHub:

| Rama | Primer PR (spec) | Segundo PR (código) |
|---|---|---|
| `feature/abuso-de-alias` | unido (#35) | falta unir |
| `feature/reseñas-graphql` | subiste todo junto | falta que Ramiro lo apruebe |
| `feature/errores-sin-pistas` | abierto | falta subir el código |

Si alguno de los PRs de #26 o F7 sigue sin unir, avisale a Ramiro por el grupo: hoy se entrega y el cierre depende de que se unan.

Mientras esperás, decime "seguí" y hago el front de F7 (login y reseñas del sitio), que va en otra rama aparte.

---

**Integrante:**

```text
$ git push origin feature/errores-sin-pistas
Everything up-to-date
```

**Agente:** Ese mensaje quiere decir que la rama en GitHub ya está igual que la tuya local. Hay dos explicaciones posibles y se distinguen con un comando:

```bash
git fetch origin
git log --oneline -4 feature/errores-sin-pistas
git log --oneline -4 origin/feature/errores-sin-pistas
```

Caso A: las dos listas muestran los tres commits

Se ven `spec`, `test (rojo)` y `feat (verde)`. Entonces subiste la rama completa en el primer push, así que el código ya está en GitHub, y por eso tu PR de la spec ya incluye todo.

No tenés que subir nada más. Hacé esto:

- Dejá un comentario en el PR para que Ramiro revise primero el commit `spec: mensajes que filtran el esquema` y confirme que la spec está aprobada.
- Cambiá el título a `errores sin pistas por graphql` y poné esta descripción: "CA-2 de la función y CA-3 por el servidor ya pasaban en el rojo: cuidan que no se rompa un error esperado y que producción no traiga stack."

Caso B: las dos listas muestran solo la spec

Se ve solo `spec: mensajes que filtran el esquema`. Entonces tu rama local no tiene el código. Probablemente el fetch del bundle no la actualizó, porque ya existía una rama con ese nombre. Reemplazala:

```bash
git fetch ~/Downloads/errores-sin-pistas.bundle +feature/errores-sin-pistas:feature/errores-sin-pistas
git log --oneline -4 feature/errores-sin-pistas
```

El `+` fuerza el reemplazo y la lista tiene que mostrar los tres commits. Si ya los ves:

```bash
git push origin feature/errores-sin-pistas
```

Esto último hacelo solo cuando Ramiro haya unido la spec.

Pegame lo que te muestran los dos `git log` si no estás seguro de cuál es tu caso.

---

**Integrante:**

```text
$ git log
commit 694a8e493907c78f4ff4366f22e050cbd5a51656 (HEAD -> feature/sesion-graphql,
 origin/feature/sesion-graphql)
Author: Federico Marcenac <correo oculto>
Date:   Sun Dec 20 22:20:08 2026 -0300

    feat: sesion graphql (verde)

    Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>

commit a65f0c22deed36973d8e0c0d62207423b873584b
Author: Federico Marcenac <correo oculto>
Date:   Sun Dec 20 22:09:48 2026 -0300

    test: sesion graphql (rojo)

    Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>

commit f61642a52df0adaffb65dc1c0c94bf8ec79a7fc9 (origin/feature/spec-sesion-graphql, feature/spec-sesion-graphql)
Author: Federico Marcenac <correo oculto>
Date:   Sun Dec 20 21:52:47 2026 -0300

    spec: sesion graphql
```

**Agente:** Comparando la rama actual con la rama de la sesión.

Ese `git log` muestra la rama en la que estás parado ahora, `feature/sesion-graphql`, que es tu trabajo de F8 de antes. No me dice nada sobre `errores-sin-pistas`. Corré estos dos, que sí nombran la rama:

```bash
git fetch origin
git log --oneline -4 feature/errores-sin-pistas
git log --oneline -4 origin/feature/errores-sin-pistas
```

Si el primero dice que la rama no existe, todavía no la bajaste del bundle. En ese caso:

```bash
git fetch ~/Downloads/errores-sin-pistas.bundle feature/errores-sin-pistas:feature/errores-sin-pistas
```

Cómo leer el resultado

| Lo que ves | Qué significa | Qué hacer |
|---|---|---|
| Los dos logs muestran spec, test (rojo) y feat (verde) | El código ya está en GitHub, dentro de tu PR de la spec | Nada que subir. Pedile a Ramiro que revise primero el commit de la spec |
| Los dos logs muestran solo spec | Tu rama local no tiene el código | `git fetch ~/Downloads/errores-sin-pistas.bundle +feature/errores-sin-pistas:feature/errores-sin-pistas` (con el `+`) y esperá la aprobación para hacer el push |
| Local muestra los tres y `origin/...` solo la spec | Falta subir | Cuando Ramiro una la spec: `git push origin feature/errores-sin-pistas` |
| El primer comando dice "unknown revision" | La rama no existe en tu máquina | El fetch del bundle de arriba, sin `+` |

Una cosa más: el `Everything up-to-date` de antes salió con `git push origin feature/errores-sin-pistas`, que subió esa rama aunque estés parado en otra. Eso significa que local y remoto de esa rama coinciden. Lo más probable es que sea el primer caso de la tabla.

Pegame el resultado de los dos `git log --oneline` y te digo cuál es.

---

**Integrante:**

```text
<usuario>@<equipo> MINGW64 ~/.../trabajo-final-programacion (feature/sesion-graphql)
$ git fetch origin
remote: Enumerating objects: 1, done.
remote: Counting objects: 100% (1/1), done.
remote: Total 1 (delta 0), reused 0 (delta 0), pack-reused 0 (from 0)
Unpacking objects: 100% (1/1), 922 bytes | 23.00 KiB/s, done.
From https://github.com/ulisesfossati/trabajo-final-programacion
   6362750..52b7e76  main       -> origin/main

<usuario>@<equipo> MINGW64 ~/.../trabajo-final-programacion (feature/sesion-graphql)
$ git log --oneline -4 feature/errores-sin-pistas
6b8b253 (origin/feature/errores-sin-pistas, feature/errores-sin-pistas) feat: mensajes que filtran el esquema (verde)
7bbc015 test: mensajes que filtran el esquema (rojo)
8e5d863 spec: mensajes que filtran el esquema
6362750 Merge pull request #37 from ulisesfossati/feature/reseñas-graphql

<usuario>@<equipo> MINGW64 ~/.../trabajo-final-programacion (feature/sesion-graphql)
$ git log --oneline -4 origin/feature/errores-sin-pistas
6b8b253 (origin/feature/errores-sin-pistas, feature/errores-sin-pistas) feat: mensajes que filtran el esquema (verde)
7bbc015 test: mensajes que filtran el esquema (rojo)
8e5d863 spec: mensajes que filtran el esquema
6362750 Merge pull request #37 from ulisesfossati/feature/reseñas-graphql
```

**Agente:** Checking which commits are already on origin.

Es el caso A: el código ya está en GitHub. Tu rama local y `origin/feature/errores-sin-pistas` tienen los mismos tres commits (spec, test (rojo) y feat (verde)), así que en el primer push subiste todo junto. No tenés que subir nada más.

También se ve que el PR #37 (reseñas) ya está unido en main.

Qué hacer en el PR que abriste

1. Cambiá el título a `errores sin pistas por graphql`, porque ahora incluye el código.
2. Poné esta descripción: "CA-2 de la función y CA-3 por el servidor ya pasaban en el rojo: cuidan que no se rompa un error esperado y que producción no traiga stack."
3. Dejá un comentario para Ramiro: "Revisá primero el commit `spec: mensajes que filtran el esquema`. Si la spec está aprobada, seguí con el test y el código."
4. Avisale a Ramiro por el grupo, y que corra `npm test` antes de unirlo.

Una cosa más

main avanzó un commit más (`52b7e76`). Si GitHub marca conflictos en el PR, avisame y lo resolvemos. Si no los marca, no hace falta tocar nada.

Lo que sigue

Con #26, F7 y #31 resueltos del lado de GitHub, te queda:

- Front de F7: login y reseñas en el sitio, todavía en REST.
- Tus dos entradas de `USO-DE-IA.md` y la sesión exportada.
- Las mediciones de `REST-VS-GRAPHQL.md`.

Decime "seguí" y hago el front de F7.

---

**Integrante:** segui

**Agente:** Hago el front de F7: login en el sitio y reseñas con operaciones con nombre. Primero miro el estado actual y los tests del sitio que ya existen.

El `app.js` todavía tiene su propio `fetch` (`api()` y el token CSRF), y el checklist pide un solo `fetch` en todo el front. Escribo primero el test en rojo.

Esas fallas son de la base, no del cambio (toqué solo archivos del sitio): el Postgres de pruebas se me apagó de nuevo. Lo reinicio y repito.

El front de F7 está listo en `login-y-resenas-del-sitio.bundle`, con dos commits a tu nombre: test (rojo) y feat (verde). Con Postgres real, `npm test` da 207/207 y `test:seguridad` da 79 (más 1 marcada como pendiente). `check:security` sigue en 37/37.

Qué cambió en el sitio

- Login: hay un formulario de usuario y contraseña. Al entrar, el sitio muestra el formulario de reseña y «Publicás como X · Salir». El login usa `mutation Login` y `query Yo`.
- Reseñas: usan `query Resenas` y `mutation CrearResena`, con los valores en variables. Ya no se pide el nombre del autor, porque lo pone el servidor desde la sesión. Todo se muestra con `textContent`.
- Un solo `fetch`: saqué de `app.js` el `api()`, el token CSRF y `postJSON`. Ahora el sitio no llama a `/api` ni hace `fetch` propio; todo pasa por `graphql.js`.
- Sesión vencida: si falla con `UNAUTHENTICATED`, vuelve a mostrar el login.

Cómo subirlo

Esta rama es solo front, sin spec propia (la spec de F7 ya está unida), así que va en un solo PR:

```bash
git fetch origin
git fetch ~/Downloads/login-y-resenas-del-sitio.bundle feature/login-y-resenas-del-sitio:feature/login-y-resenas-del-sitio
git push -u origin feature/login-y-resenas-del-sitio
```

En GitHub:

- Título: `login y resenas del sitio por graphql`
- Descripción: "CA-14 y CA-15 ya pasaban en el rojo: cuidan que el sitio siga sin `innerHTML` ni scripts en línea."
- Revisor: Ramiro.

Lo que tenés que probar a mano

Acá no pude abrir un navegador, así que los tests miran el código pero no el sitio en pantalla. Con `docker compose up -d --build`:

1. Abrí el sitio con la consola abierta (F12). No tiene que haber ningún error de CSP.
2. Mirá que la sección de reseñas muestre el login y no el formulario de reseña.
3. Entrá con `cliente` y su clave, y publicá una reseña. Tiene que aparecer con tu nombre.
4. Probá con el texto `<script>alert(1)</script>`: se ve escrito, no se ejecuta.
5. Tocá «Salir» y comprobá que vuelve el login.

Si algo se ve torcido (el layout del formulario, por ejemplo), pasame una captura y lo ajusto.

Lo que te queda

- Tus dos entradas de `USO-DE-IA.md`. Elegí una falla, #26 o #31, y te las armo.
- La sesión exportada de esta conversación para `docs/sesiones/`.
- Las mediciones de `REST-VS-GRAPHQL.md`.
- Tu parte del video.

Decime cuál de las dos fallas elegís y te escribo las entradas.

> Archivo adjunto: `login-y-resenas-del-sitio.bundle`

---

**Integrante:** bueno listo, sigamos, elegi vos el 26 o 31 el quee vea smejor,

**Agente:** Elijo #26: es la que tiene el mejor material para la bitácora, porque la hipótesis del reparto resultó falsa y los tests atraparon varios errores míos. Para la segunda entrada uso un error real del front de F7. Miro cómo está la bitácora hoy para numerarlas bien.

Ya están tus dos entradas de la bitácora en `bitacora-fede.bundle`: la 8 (falla #26) y la 9 (login y reseñas del sitio). Es un solo commit `docs:` a tu nombre.

Qué cuentan

- Entrada 8 (#26): la premisa del reparto decía que con cinco `login` con alias pasaban los cinco intentos, pero no se cumplía. El primer fallo corta los siguientes porque `login` es no nulo. La falla real era que `/graphql` no tenía ningún límite de intentos. También cuenta tres errores míos que atraparon los tests o el historial: el código de validación equivocado, el import roto y los trailers mal escritos.
- Entrada 9 (front de F7): los ids del HTML y del JS no coincidían. Los seis tests del sitio estaban en verde y no lo agarraban, porque leen el código como texto y no corren la pantalla. Lo encontré releyendo el diff.

Todo lo que dicen pasó de verdad en esta conversación. Antes de subirlas, releelas y corregí lo que no coincida con lo que viviste. Una cosa: la entrada 9 deja anotado que falta la prueba a mano en el navegador, así que hacela antes de entregar.

Cómo subirlo

```bash
git fetch origin
git fetch ~/Downloads/bitacora-fede.bundle docs/bitacora-fede:docs/bitacora-fede
git push -u origin docs/bitacora-fede
```

En GitHub:

- Título: `docs: bitacora de fede`
- Revisor: Ramiro.
- Sin mencionar al agente en el título ni en la descripción.

Si otro integrante agregó entradas al final de `USO-DE-IA.md` mientras tanto, puede haber un conflicto: quedate con las dos versiones y renumerá las tuyas (8 y 9) a continuación de las últimas.

Lo que te queda

- Probar a mano el sitio (login y reseña) y comprobar que el PR de #26 y el de #31 estén unidos.
- La sesión exportada para `docs/sesiones/`. Es esta conversación: exportala o compartí el link de la conversación desde el menú de Claude, revisá que no tenga contraseñas, y guardala como `docs/sesiones/seguridad-falla-26.md` o similar.
- Las mediciones de `REST-VS-GRAPHQL.md` con las DevTools.
- Tu parte del video.
- El cierre: clonar en limpio, correr todo en verde y poner el link en el Sheet.

¿Querés que te prepare el guion de tu parte del video, con la spec, el rojo, el verde y el error del agente que ya tenés en la bitácora?

> Archivo adjunto: `bitacora-fede.bundle`

---

**Integrante:** que mas debo hacer?

**Agente:** Miro el repo ahora para decirte lo que falta con datos y no de memoria.

Esto es lo que veo hoy en main, y lo que te falta.

Ya está unido

- Tu #26: la regla de alias y el límite de intentos.
- Tu #31: errores sin pistas.
- Tu F7: la parte de servidor de reseñas.
- El E2E: lo hizo Ulises, con los dos recorridos (pedido del cliente y cola de la barra).

Falta que se una, o subir

- PR `login-y-resenas-del-sitio`: la rama está en GitHub, pero no veo que esté unida. Comprobá que el PR esté abierto y avisale a Ramiro.
- PR `bitacora-fede`: lo mismo. La rama está subida, pero tiene que revisarla y unirla alguien más.
- `REST-VS-GRAPHQL.md`: no está subido. La rama `docs/rest-vs-graphql` no aparece en GitHub.

Lo que tenés que hacer vos

1. Medir con las DevTools el "antes" (versión del TP4) y el "después" (main) en el menú del sitio y en la pantalla de pedidos del panel. Completá los `[COMPLETAR]` de `REST-VS-GRAPHQL.md`, guardá las capturas en `informe/images/` y subí ese archivo con su PR.
2. Exportar esta conversación como tu sesión de seguridad. Revisá que no tenga contraseñas, guardala como `docs/sesiones/seguridad-falla-26.md` y subila con un PR (`docs: sesion de seguridad`).
3. Probar el sitio a mano con la consola abierta: login, reseña, logout. Mirá que no haya errores de CSP.
4. Tu parte del video (el link va en el README, que lo completa Ulises). Hoy el README no menciona ningún video.

Cosas del grupo que vi y conviene avisar

- Las rutas REST siguen en main. Ramiro todavía tiene que borrarlas y ajustar el checklist (la rama `feature/checklist-de-seguridad`). El checklist final exige que no queden `routes/*.routes.ts` salvo la de imágenes.
- `npm run typecheck` sigue en rojo por un problema del codegen con `Resena`, y también hay `any` en `src/db.ts`. El checklist pide cero `any` y codegen limpio.
- Bitácora: deberían llegar 8 entradas. Con las tuyas serían 9, y con las de Ulises, Nacho y Ramiro, más que eso.

Al final de todo

Clonar el repo en limpio y correr `npm install`, `npm run codegen`, `npm test`, `npm run test:seguridad`, `npm run check:security` y `npm run test:e2e`.

Poner el link del repo en el Sheet de la materia (se entrega hoy).

Si querés, te preparo el guion de tu parte del video (2 minutos, con la spec, el rojo, el verde y el error del agente) o te ayudo a armar el PR de `REST-VS-GRAPHQL.md` cuando tengas los números.

---

**Integrante:** esas cosas ya la hicieron mis compañeros y el video no lo haremos

**Agente:** Entendido. Si tus compañeros ya hicieron esas cosas, lo que queda de tu parte es poco.

Sobre el video

Es decisión del grupo, pero tené en cuenta lo que cuesta. Según la rúbrica, el video vale 15 de los 100 puntos de agentes, es decir, unos 0,45 puntos de la nota final de 10. Además, el README y la checklist final piden el link. Si deciden no hacerlo, conviene que ya no haya ninguna referencia a él en el README, para que no parezca una entrega incompleta. Si cambian de idea, con 3 minutos alcanza: la spec, el rojo, el verde y el error del agente que ya tenés en la bitácora.

Lo que sigue siendo tuyo

1. `REST-VS-GRAPHQL.md`: no apareció en GitHub, y es obligatorio. Necesita tus mediciones con las DevTools del "antes" y el "después". Si no podés medir, entregalo con los datos que sí están verificados en el código (3 peticiones pasan a 1 en el resumen y en los reportes del panel) y aclarando que las demás cifras no se midieron.
2. La sesión exportada para `docs/sesiones/`. La rúbrica pide tres sesiones y a la tuya (la de seguridad) hoy no la veo en main.
3. La prueba a mano del sitio con la consola abierta (login, reseña, logout).

Al final

Clonar en limpio y correr los seis comandos: `npm install`, `codegen`, `test`, `test:seguridad`, `check:security` y `test:e2e`. Después, poner el link en el Sheet.

Si querés, te armo ahora el PR de `REST-VS-GRAPHQL.md`. Pasame los números que midas, o decime que lo entregamos sin ellos y lo ajusto.

---

**Integrante:** bueno vamos con el rest, hacelo

**Agente:** Intento medir bien con datos de verdad, así que levanto las dos versiones con su propia base y los mismos datos.

> Archivo adjunto: `rest-vs-graphql.bundle`

*(La conversación se pausó acá porque se agotó el uso gratuito.)*
