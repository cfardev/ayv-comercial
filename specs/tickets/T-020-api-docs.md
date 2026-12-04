---
id: T-020
title: Documentación básica de la API
status: todo
phase: 4
depends_on: [T-012, T-014, T-016, T-017, T-018]
parallel_safe: true
touches:
  - docs/ (lo sirve la API en /docs)
  - README.md
requirements: [RNF-9]
---

## Objetivo

RNF-9: una documentación básica de la API que permita a alguien nuevo entender y usar cada módulo.

## Contexto (leer antes)

- `apps/api/src/app.module.ts`: la carpeta `docs/` de la raíz se sirve en `/docs` (con `index.html`)
- Todos los controllers de `apps/api/src/modules/`

## Alcance

**Incluye**
- `docs/index.html` (página estática sin build y sin dependencias nuevas) o Markdown + un `index.html` mínimo que lo muestre. Por módulo: endpoints, método, permiso requerido, body y query de ejemplo, respuesta de ejemplo y errores comunes.
- Sección de autenticación (cómo obtener y enviar el JWT) y de convenciones (paginación, filtro de activos, formato de dinero).
- `README.md`: cómo levantar el proyecto, usuarios de prueba del seed, enlace a `/docs` y a `specs/`.
- **No** agregar `@nestjs/swagger` salvo que el orquestador lo apruebe (sería una dependencia nueva).
- Advertencia: `/docs` es público en producción. No incluir secretos ni datos reales.

## Criterios de aceptación

- [ ] Todo endpoint que existe en los controllers aparece documentado (verificar con `grep -rn "@(Get|Post|Put|Patch|Delete)" apps/api/src/modules`).
- [ ] `pnpm run build` sirve `/docs` correctamente en local (`pnpm start` → abrir `/docs`).
- [ ] `pnpm run verify` en verde.

## Notas de cierre

_(Las llena el trabajador.)_
