---
id: T-021
title: QA final contra RF y RNF (permisos, móvil, rendimiento, integridad)
status: todo
phase: 4
depends_on: [T-001, T-002, T-003, T-004, T-005, T-006, T-007, T-008, T-009, T-010, T-011, T-012, T-013, T-014, T-015, T-016, T-017, T-018, T-019, T-020]
parallel_safe: false
touches:
  - specs/qa-report.md (nuevo)
  - correcciones puntuales donde haga falta
requirements: [RF-1..12, RNF-1..9]
---

## Objetivo

Comprobar de punta a punta que el sistema cumple la monografía y dejar un informe. Las correcciones pequeñas se hacen aquí; las grandes se convierten en tickets nuevos (`T-022+`) que el orquestador agrega al tablero.

## Contexto (leer antes)

- `specs/spec/*` completo
- Monografía 7.7 (RF/RNF) y casos de uso

## Alcance

**Incluye**
- **Permisos**: con cada uno de los 4 usuarios, recorrer el menú y probar por API que los endpoints fuera de su columna devuelven 403. Buscar fugas de costo: `grep` de `cost`/`unitCost` en las respuestas de endpoints accesibles por SELLER, INVENTORY y BILLING.
- **Flujos de punta a punta** (contra una base de prueba, nunca la de producción): entrada → existencias → venta normal → factura; venta con descuento alto → rechazo → corrección → autorización → factura; alerta de stock bajo tras una venta; reportes del periodo.
- **Integridad (RNF-6)**: forzar un error a mitad de una venta y de una factura y comprobar que no quedan estados parciales.
- **Móvil (RNF-2)**: cada pantalla a 375 px sin scroll horizontal; capturas en el informe.
- **Rendimiento (RNF-3)**: con ~1 000 productos y ~5 000 ventas generados en una base de prueba, medir la búsqueda de productos, el registro de una venta y la emisión de una factura (< 2 s).
- **Compatibilidad (RNF-8)**: Chrome, Firefox y Edge (al menos humo).
- Informe en `specs/qa-report.md`: una tabla RF/RNF → evidencia → OK / falla → ticket.

## Criterios de aceptación

- [ ] Informe completo; cada RF y RNF con su evidencia.
- [ ] Cero fugas de costo y cero endpoints sin guard de permiso.
- [ ] Lo que no se corrigió está como ticket nuevo en el tablero.
- [ ] `pnpm run verify` en verde.

## Notas de cierre

_(Las llena el trabajador.)_
