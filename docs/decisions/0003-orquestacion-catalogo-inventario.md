# ADR 0003: El módulo `admin` orquesta catálogo e inventario

- **Estado:** Aceptado
- **Fecha:** 2026-12-16

## Contexto

Dar de alta un producto escribe en `catalog` y en `inventory`, y tiene que ser atómico. La primera versión lo resolvía dentro de `catalog` importando las tablas de `inventory`. Pasar por `inventory/contracts.ts` no alcanzaba: `inventory` ya depende de `catalog` y se formaba un ciclo.

## Decisión

1. `admin` orquesta: abre la transacción, llama a `insertProduct` (catalog) y a `initializeStock` (inventory), y arma el listado con stock.
2. Las funciones de contrato que participan de una transacción ajena reciben `tx: DbTransaction` como primer parámetro.
3. `runInTransaction` revierte cuando el `Result` es fallido, sin exponer excepciones.
4. **Excepción 1:** `inventory/infrastructure/schema.ts` importa la tabla `product_variants` solo para declarar la clave foránea. No puede consultarla.
5. **Excepción 2:** el middleware (Edge) y los Client Components importan funciones puras desde `domain/`, porque `contracts.ts` es `server-only` y arrastra el driver de PostgreSQL.

## Consecuencias

- `catalog` vuelve a ser un módulo sin dependencias, como define `ARCHITECTURE.md`.
- `checkout` (Corte 5) puede reutilizar el mismo patrón para reservar stock y crear la orden.
