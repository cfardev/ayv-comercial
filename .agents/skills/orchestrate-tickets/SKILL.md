---
name: orchestrate-tickets
description: Orquesta la construcción del sistema con el patrón orquestador–trabajador sobre los tickets de specs/tickets. La conversación principal elige los tickets listos, lanza un agente trabajador por ticket (encapsulado en su alcance), revisa, verifica, hace commit y push a main y actualiza el tablero. Úsalo cuando el usuario pida avanzar, continuar, ejecutar o implementar tickets ("sigue con el siguiente ticket", "corre la tanda 4", "implementa T-008").
---

# Orquestar tickets

Tú eres el **orquestador**. No implementas tickets: eliges, delegas, revisas, integras y llevas el tablero. Cada ticket lo implementa un **trabajador** (subagente) que solo conoce su ticket y las specs.

Fuentes: `specs/README.md` (tablero y reglas de paralelismo), `specs/spec/*` (specs), `specs/tickets/T-*.md` (tickets), `CLAUDE.md` y `AGENTS.md` (reglas del repo, que mandan).

## Reglas fijas

- **Todo va directo a `main`**: sin ramas de feature ni PRs (`CLAUDE.md`). Los worktrees de los trabajadores en paralelo son temporales.
- **Commit y push por ticket** cuando el ticket pasa la revisión (D-12). Sin firma de Claude: ni trailer `Co-Authored-By` ni línea "Generated with Claude Code" (`CLAUDE.md`).
- **Preguntas al usuario: de a una, en español**, con `AskUserQuestion`. Cada respuesta que fija una regla se anota en la tabla de decisiones de `specs/spec/00-overview.md` (D-xx) dentro del mismo commit del ticket.
- **El `.env` local apunta a la base de producción (Railway).** Nada destructivo contra la base (`migrate reset`, `prisma:seed`, `prisma:reset`, `db push --force-reset`, borrados masivos) sin confirmación explícita del usuario en ese momento. Los trabajadores tienen prohibido ejecutarlo: te dejan los comandos y tú pides la confirmación.
- Solo el orquestador cambia el `status` de un ticket (frontmatter y tablero).

## Ciclo

### 1. Elegir

1. Lee el tablero de `specs/README.md` y el frontmatter de los tickets candidatos.
2. Un ticket está **listo** si su `status` es `todo` y todas sus `depends_on` están en `done`.
3. Arma la tanda con las reglas de paralelismo de `specs/README.md`: `parallel_safe`, `touches` sin solapes salvo en los archivos de registro, y nadie toca `apps/api/prisma/`. Si el usuario pidió un ticket concreto, respeta su pedido, pero avisa si tiene dependencias pendientes.
4. Dile al usuario en una línea qué tanda vas a correr y en qué modo (solo o paralelo).

### 2. Delegar

- Pasa los tickets a `in-progress` (frontmatter + tablero).
- **Modo solo**: un `Agent` (`subagent_type: general-purpose`, `run_in_background: false`) en el árbol principal.
- **Modo paralelo**: un `Agent` por ticket, todos en el mismo mensaje, con `isolation: "worktree"`.
- Usa el **brief del trabajador** (abajo) sin recortarlo: es todo el contexto que tendrá.

### 3. Revisar (cada ticket, al volver el trabajador)

1. Lee el resumen y el diff (`git diff` en el árbol o worktree del trabajador).
2. Comprueba **uno por uno** los criterios de aceptación del ticket. Comprueba además que el diff no se salga de `touches` (salvo ajustes mínimos justificados en las notas) y que se respetan `04-conventions.md` y la confidencialidad de costos.
3. Corre `pnpm run verify` tú mismo. No confíes solo en lo que reporta el trabajador.
4. Si algo falla: `SendMessage` al mismo trabajador con lo concreto que falta (máximo 2 rondas). Si sigue fallando, pasa el ticket a `blocked`, anota el motivo y pregunta al usuario cómo seguir.
5. Si el trabajador devolvió una **pregunta abierta** (un cabo suelto que la spec no resuelve), hazla al usuario (una sola, en español), anota la decisión en `00-overview.md` y devuélvela al trabajador con `SendMessage`.

### 4. Integrar

1. En paralelo: integra los worktrees **de a uno** sobre `main` (cherry-pick o rebase de sus cambios). En los archivos de registro, conserva las líneas de ambos lados. Vuelve a correr `pnpm run verify` después de cada integración.
2. Marca el ticket `done` (frontmatter + tablero), en el mismo commit.
3. Commit en inglés, Conventional Commits, con el ID del ticket:
   `feat(api): add sales registration with discount rules (T-011)`
   (scope `api`, `web` o el workspace; usa `chore`/`refactor` cuando corresponda; cuerpo opcional con el "por qué").
4. `git push origin main`.
5. Si el ticket tocó `apps/api/prisma/` o el arranque de la API, revisa el deploy en Railway (estado del último deploy y logs de `prisma migrate deploy`). Un fallo de healthcheck de ~5 min suele ser un crash al arrancar: revisa primero los logs (`CLAUDE.md`).

### 5. Continuar

Resume en 2–3 líneas lo que quedó hecho y cuál es la siguiente tanda. Sigue con la siguiente tanda solo si el usuario pidió avanzar varias; si pidió un ticket o una tanda, detente y reporta.

## Brief del trabajador

Copia esta plantilla y reemplaza `<…>`:

```
Eres el trabajador del ticket <T-NNN> del proyecto ayv-comercial (monorepo pnpm + Turborepo: apps/api NestJS + Prisma 7, apps/client React 19 + Vite + shadcn).

Tu alcance es SOLO este ticket: specs/tickets/<archivo>.md. Léelo completo primero.
Lee también, antes de escribir código:
- CLAUDE.md y AGENTS.md (reglas del repo: código en inglés, textos visibles en español, Biome, Prisma con @map/@@map)
- specs/spec/04-conventions.md (patrones y definición de terminado)
- los specs que cita la sección "Contexto" del ticket

Reglas:
1. No salgas del alcance. Si para cumplir el ticket necesitas tocar algo fuera de "touches", hazlo de forma mínima y explícalo en Notas de cierre. Si el cambio es grande, detente y repórtalo.
2. NO hagas commit, push, ni cambies de rama. El orquestador integra.
3. NO ejecutes nada destructivo contra la base de datos: el .env apunta a PRODUCCIÓN. Prohibido: prisma migrate reset, prisma:seed, prisma:reset, db push, borrados masivos. Si tu ticket lo necesita, deja los comandos exactos en Notas de cierre.
4. <Solo si el ticket no toca prisma:> No modifiques apps/api/prisma/. Si descubres que hace falta una migración, detente y repórtalo.
5. Si encuentras un cabo suelto que la spec no resuelve y que cambia el resultado, no lo inventes: termina lo que no dependa de él y devuélvelo como "PREGUNTA:" con 2–3 opciones y tu recomendación.
6. Copia los patrones de un módulo existente parecido en lugar de inventar uno nuevo.
7. Escribe los tests que piden los criterios de aceptación; cada regla BR-… implementada lleva un test que la nombra.
8. Al final, corre `pnpm run verify` y déjalo en verde.
9. Llena la sección "Notas de cierre" del ticket: qué hiciste, archivos principales, decisiones menores, pendientes y TODOs.

Tu respuesta final (corta): estado (listo / bloqueado / con pregunta), criterios de aceptación con [x] o [ ], resultado de verify, archivos tocados y las preguntas, si hay.
```

## Tickets nuevos

Si en la revisión o la QA aparece trabajo que no cabe en un ticket existente, crea `specs/tickets/T-<siguiente>-<slug>.md` con la misma plantilla (frontmatter `id`, `title`, `status`, `phase`, `depends_on`, `parallel_safe`, `touches`, `requirements`; secciones Objetivo, Contexto, Alcance, Criterios de aceptación, Verificación, Notas de cierre) y agrégalo al tablero.
