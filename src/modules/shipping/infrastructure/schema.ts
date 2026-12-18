import {
  check,
  integer,
  pgTable,
  uuid,
  varchar,
  timestamp,
  boolean,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

// Tarifas planas por rango de código postal (4 dígitos). El retiro en el local no es una
// zona: es gratis y no depende del destino.
export const shippingZones = pgTable(
  'shipping_zones',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    code: varchar('code', { length: 30 }).notNull().unique(),
    name: varchar('name', { length: 80 }).notNull(),
    postalCodeFrom: integer('postal_code_from').notNull(),
    postalCodeTo: integer('postal_code_to').notNull(),
    priceInCents: integer('price_in_cents').notNull(),
    deliveryEstimate: varchar('delivery_estimate', { length: 80 }).notNull(),
    isActive: boolean('is_active').notNull().default(true),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    check(
      'shipping_zones_valid_range',
      sql`${t.postalCodeFrom} BETWEEN 1000 AND 9999 AND ${t.postalCodeTo} BETWEEN ${t.postalCodeFrom} AND 9999`
    ),
    check('shipping_zones_price_non_negative', sql`${t.priceInCents} >= 0`),
  ]
).enableRLS();
