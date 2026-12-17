import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { client, db } from '@/lib/db';
import { inventory, products, stockMovements } from '@/lib/db/schema';
import { createCategory, resetDatabase } from '@/test/fixtures';
import {
  createProductWithStock,
  listProductsWithStock,
} from './application/products-with-stock.service';

function buildInput(categoryId: string, overrides: { slug?: string; sku?: string } = {}) {
  return {
    title: 'Buzo Test',
    slug: overrides.slug ?? 'buzo-test',
    categoryId,
    description: '',
    isActive: true,
    variants: [
      {
        sku: overrides.sku ?? 'BUZO-S',
        size: 'S',
        color: 'Negro',
        priceInCents: 2800050,
        initialStock: 4,
        isActive: true,
      },
      {
        sku: `${overrides.sku ?? 'BUZO'}-M`,
        size: 'M',
        color: 'Negro',
        priceInCents: 2800050,
        initialStock: 0,
        isActive: true,
      },
    ],
    images: [
      { url: 'https://images.unsplash.com/photo-1', altText: 'Buzo', sortOrder: 1 },
    ],
  };
}

describe('createProductWithStock contra PostgreSQL', () => {
  beforeEach(resetDatabase);
  afterAll(() => client.end());

  it('crea producto, variantes, stock inicial y movimiento', async () => {
    const category = await createCategory();
    const result = await createProductWithStock(buildInput(category.id));
    expect(result.success).toBe(true);

    const list = await listProductsWithStock();
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ totalStock: 4, variantCount: 2 });
    expect(await db.select().from(inventory)).toHaveLength(2);
    expect(await db.select().from(stockMovements)).toMatchObject([
      { delta: 4, reason: 'restock' },
    ]);
  });

  it('con un SKU repetido revierte todo y devuelve un error legible', async () => {
    const category = await createCategory();
    await createProductWithStock(buildInput(category.id));
    const result = await createProductWithStock(
      buildInput(category.id, { slug: 'otro-buzo', sku: 'BUZO-S' })
    );

    expect(result).toMatchObject({ success: false, error: { code: 'DUPLICATE_SKU' } });
    expect(JSON.stringify(result)).not.toMatch(/insert|failed query/i);
    expect(await db.select().from(products)).toHaveLength(1);
    expect(await db.select().from(inventory)).toHaveLength(2);
  });

  it('distingue el slug repetido del SKU repetido', async () => {
    const category = await createCategory();
    await createProductWithStock(buildInput(category.id));
    const result = await createProductWithStock(
      buildInput(category.id, { sku: 'DISTINTO' })
    );
    expect(result).toMatchObject({ success: false, error: { code: 'DUPLICATE_SLUG' } });
  });

  it('informa si la categoría no existe', async () => {
    const result = await createProductWithStock(
      buildInput('c1000000-0000-0000-0000-00000000ffff')
    );
    expect(result).toMatchObject({
      success: false,
      error: { code: 'CATEGORY_NOT_FOUND' },
    });
  });
});
