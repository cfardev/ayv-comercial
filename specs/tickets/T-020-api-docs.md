---
id: T-020
title: Documentación básica de la API
status: done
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

- [x] Todo endpoint que existe en los controllers aparece documentado (verificar con `grep -rn "@(Get|Post|Put|Patch|Delete)" apps/api/src/modules`).
- [x] `pnpm run build` sirve `/docs` correctamente en local (`pnpm start` → abrir `/docs`).
- [x] `pnpm run verify` en verde.

## Notas de cierre

**Hecho**
- `docs/index.html`: una sola página estática en español, sin build, sin JS y sin dependencias (CSS en línea, modo oscuro con `prefers-color-scheme`, tablas con scroll horizontal en móvil). Sin `@nestjs/swagger`.
- Secciones generales: generalidades (`/api`, JSON, IDs, bodegas `warehouse-1`/`warehouse-2`, nada se borra), autenticación (login por `username`, `Authorization: Bearer`, duración del token, permisos recalculados por petición, bloqueo de 5 intentos por 15 min), matriz de roles y permisos, costos ocultos sin permiso (el campo no aparece: `cost` sin `products:view-cost`; `unitCost`/`totalCost` sin `inventory-entries:cost-history`; reportes sí los muestran), convenciones (paginación `PaginatedResult`, filtro `status` con activos por defecto, dinero como string con 2 decimales sin IVA, fechas en hora de Nicaragua D-16) y formato de error del `CatchEverythingFilter` con la tabla de códigos.
- Por módulo (usuarios, clientes, proveedores, marcas, productos, existencias y bodegas, entradas, kardex, alertas, ventas, facturas, reportes, UploadThing): tabla de endpoints con método, ruta, permiso y descripción con su query; body y respuesta de ejemplo, y errores comunes copiados de los mensajes de los services.
- `README.md`: pasos de arranque (`prisma:generate`, `prisma:migrate`, `prisma:seed` opcional, `pnpm dev` con puertos), `pnpm start` para el modo producción local, `pnpm run verify`, sección «Documentación» con enlace a `/docs` y a `specs/`. Los usuarios de prueba del seed ya estaban.

**Fuera de `touches`**: nada. No se tocó código de `apps/`.

**Decisiones menores**
- HTML escrito a mano en lugar de Markdown + visor: mostrar Markdown sin build necesitaría una librería de render (una dependencia nueva, aunque fuera de CDN).
- La página no lleva contraseñas, ni siquiera las del seed: `/docs` es pública en producción. Remite al `README.md` para los usuarios de prueba. Los ejemplos usan IDs, nombres, RUC y montos inventados.
- Se documentaron también `GET /api` (responde `Hello World!` y exige JWT) y el manejador `ALL /api/uploadthing` (dos decoradores `@All`, una fila).

**Verificación**
- Cobertura: un script recorre los 15 controllers (`@Controller` + cada `@Get/@Post/@Put/@Patch/@Delete/@All`) y busca `<code>/api/…</code>` en la página: 69 decoradores, 0 faltantes.
- `/docs` en local: API compilada (`node apps/api/dist/src/main.js`, sin `.env`, con una `DATABASE_URL` falsa): `GET /docs` → 301 a `/docs/` → 200 `text/html` con el mismo contenido que `docs/index.html` (51 722 bytes). `GET /api/products` sin token → 401 con el formato documentado.
- `pnpm run verify` en verde (API 337 tests, cliente 95).

**Nota para el orquestador**: `.env.example` trae `DATABASE_URL` en el puerto 5432, mientras el `README.md` y `docker-compose` usan 5433. No lo cambié (fuera de alcance).
