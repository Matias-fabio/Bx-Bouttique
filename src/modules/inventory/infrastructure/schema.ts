import {
  pgTable,
  uuid,
  varchar,
  integer,
  timestamp,
  index,
  check,
} from 'drizzle-orm/pg-core';
import { relations, sql } from 'drizzle-orm';
// Excepción documentada (ADR 0003): solo para declarar la clave foránea, nunca para consultar.
import { productVariants } from '@/modules/catalog/infrastructure/schema';

// ---------------------------------------------------------------------------
// 1. Inventario Físico (Stock por variante)
// ---------------------------------------------------------------------------
export const inventory = pgTable(
  'inventory',
  {
    variantId: uuid('variant_id')
      .primaryKey()
      .references(() => productVariants.id, { onDelete: 'cascade' }),
    quantity: integer('quantity').notNull().default(0), // Stock físico real en depósito
    reservedQuantity: integer('reserved_quantity').notNull().default(0), // Reservas temporales en checkout
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    // Última barrera: aunque un caso de uso tenga un bug, PostgreSQL rechaza stock negativo
    check('inventory_quantity_non_negative', sql`${t.quantity} >= 0`),
    check('inventory_reserved_non_negative', sql`${t.reservedQuantity} >= 0`),
  ]
).enableRLS();

// ---------------------------------------------------------------------------
// 2. Ledger de Movimientos de Stock (Auditoría inmutable)
// ---------------------------------------------------------------------------
export const stockMovements = pgTable(
  'stock_movements',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    variantId: uuid('variant_id')
      .references(() => productVariants.id, { onDelete: 'cascade' })
      .notNull(),
    delta: integer('delta').notNull(), // Positivo (ingreso) o negativo (salida/venta)
    reason: varchar('reason', { length: 50 }).notNull(), // 'manual_adjustment', 'restock', 'purchase', 'refund'
    referenceId: varchar('reference_id', { length: 100 }), // ID de orden o nota de ajuste
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index('idx_stock_movements_variant').on(t.variantId, t.createdAt),
    check('stock_movements_delta_non_zero', sql`${t.delta} <> 0`),
  ]
).enableRLS();

// ---------------------------------------------------------------------------
// Relaciones Drizzle
// ---------------------------------------------------------------------------
export const inventoryRelations = relations(inventory, ({ one }) => ({
  variant: one(productVariants, {
    fields: [inventory.variantId],
    references: [productVariants.id],
  }),
}));

export const stockMovementsRelations = relations(stockMovements, ({ one }) => ({
  variant: one(productVariants, {
    fields: [stockMovements.variantId],
    references: [productVariants.id],
  }),
}));
