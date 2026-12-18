import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { client } from '@/lib/db';
import { createVariantWithStock, resetDatabase } from '@/test/fixtures';

const TABLES = [
  'categories',
  'products',
  'product_variants',
  'product_images',
  'inventory',
  'stock_movements',
  'shipping_zones',
];

describe('reglas impuestas por PostgreSQL', () => {
  beforeEach(resetDatabase);
  afterAll(() => client.end());

  it('toda tabla pública tiene RLS activo', async () => {
    const rows = await client<{ relname: string; relrowsecurity: boolean }[]>`
      SELECT relname, relrowsecurity FROM pg_class
      WHERE relnamespace = 'public'::regnamespace AND relkind = 'r'`;
    expect(rows.map((r) => r.relname).sort()).toEqual([...TABLES].sort());
    expect(rows.filter((r) => !r.relrowsecurity)).toEqual([]);
  });

  it('el rol anon no puede leer ni modificar datos', async () => {
    await createVariantWithStock(5);
    await client.begin(async (tx) => {
      await tx`SET LOCAL ROLE anon`;
      for (const table of TABLES) {
        expect(await tx`SELECT * FROM ${tx(table)}`).toHaveLength(0);
      }
      const updated = await tx`UPDATE product_variants SET price_in_cents = 1`;
      expect(updated.count).toBe(0);
    });
  });

  it('rechaza stock negativo y precios en cero', async () => {
    await createVariantWithStock(5);
    await expect(client`UPDATE inventory SET quantity = -1`).rejects.toThrow(
      /inventory_quantity_non_negative/
    );
    await expect(client`UPDATE product_variants SET price_in_cents = 0`).rejects.toThrow(
      /product_variants_price_positive/
    );
  });
});
