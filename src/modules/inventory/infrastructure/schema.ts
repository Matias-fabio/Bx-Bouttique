import {
    pgTable,
    uuid,
    varchar,
    integer,
    timestamp,
    index,
} from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';
import { productVariants } from '@/modules/catalog/infrastructure/schema';

// ---------------------------------------------------------------------------
// 1. Inventario Físico (Stock por variante)
// ---------------------------------------------------------------------------
export const inventory = pgTable('inventory', {
    variantId: uuid('variant_id')
        .primaryKey()
        .references(() => productVariants.id, { onDelete: 'cascade' }),
    quantity: integer('quantity').notNull().default(0), // Stock físico real en depósito
    reservedQuantity: integer('reserved_quantity').notNull().default(0), // Reservas temporales en checkout
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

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
    (t) => [index('idx_stock_movements_variant').on(t.variantId, t.createdAt)]
);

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