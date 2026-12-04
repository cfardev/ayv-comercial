---
id: T-024
title: Pulido del cliente (bundle, build local y 401 de UploadThing en consola)
status: todo
phase: 4
depends_on: [T-021]
parallel_safe: true
touches:
  - apps/client/src/App.tsx (rutas con React.lazy)
  - apps/client/package.json (script build)
  - apps/client/src/lib/uploadthing.ts
  - apps/client/src/modules/products/components/product-image-dropzone.tsx
  - apps/client/src/modules/brands/components/brand-logo-dropzone.tsx
  - specs/qa/scripts/tour.mjs (quitar el filtro del 401)
requirements: [RNF-3, RNF-9]
---

## Objetivo

Tres detalles que el QA final (T-021) encontró y que no rompen ninguna función, pero que conviene corregir.

## Contexto (leer antes)

- `specs/qa-report.md`, sección «Pendientes convertidos en ticket».

## Alcance

**Incluye**
1. **Bundle único de 1,67 MB (513 kB gzip)**, el mismo que sirve producción. Cargar las páginas con `React.lazy` + `Suspense` por ruta para que la primera carga en móvil (RNF-2, RNF-3) baje. Las páginas de reportes (jsPDF, xlsx) son las más pesadas.
2. **`vite build` en local genera un bundle de desarrollo**: el `.env` de la raíz trae `NODE_ENV=development` y Vite lo aplica al build (2,26 MB, React en modo desarrollo y el botón de React Query Devtools visible). Railway no se ve afectado porque no tiene `.env` y define `NODE_ENV` en sus variables. Forzar `--mode production`/`NODE_ENV=production` en el script `build` del cliente, o documentarlo en el `README.md`.
3. **401 en consola en Productos y Marcas**: el `GET /api/uploadthing` que hace `useUploadThing` para leer la configuración de rutas no lleva `Authorization`. Pasar un `fetch` propio a `generateReactHelpers` que agregue el token **solo** a las peticiones de `/api/uploadthing` (nunca a los servidores de UploadThing) y quitar entonces el `headers` duplicado de los dos dropzones. Probar una subida real con el token de UploadThing. Quitar después el filtro de ese 401 en `specs/qa/scripts/tour.mjs`.

## Criterios de aceptación

- [ ] El chunk inicial queda por debajo de ~600 kB sin comprimir y cada pantalla carga su parte al navegar.
- [ ] `pnpm --filter @ayv-comercial/client build` con el `.env` de desarrollo no incluye Devtools (`grep -c "tsqd-" dist/assets/*.js` = 0).
- [ ] `/productos/nuevo` y `/marcas` sin errores en consola, y una subida de imagen funciona.
- [ ] `pnpm run verify` en verde.

## Verificación

- `pnpm run verify`.
- `QA_BROWSERS=chromium bash specs/qa/scripts/run-all.sh` (el recorrido marca los errores de consola de cada pantalla).

## Notas de cierre

_(Las llena el trabajador.)_
