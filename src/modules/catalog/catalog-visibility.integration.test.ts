import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { client, db } from '@/lib/db';
import { products } from '@/lib/db/schema';
import { SEED_PRODUCTS } from '@/lib/db/seed-data';
import { createCategory, resetDatabase } from '@/test/fixtures';
import { getCatalog, getProductBySlug, setAdminProductStatus } from './contracts';

describe('visibilidad pública del catálogo', () => {
  beforeEach(resetDatabase);
  afterAll(() => client.end());

  it('un producto pausado desaparece aunque su slug exista en los datos de seed', async () => {
    const category = await createCategory();
    const slug = SEED_PRODUCTS[0].slug;
    const [product] = await db
      .insert(products)
      .values({ categoryId: category.id, slug, title: 'Real' })
      .returning();
    expect((await getProductBySlug(slug))?.title).toBe('Real');

    const result = await setAdminProductStatus(product.id, false);
    expect(result).toMatchObject({ success: true, data: { isActive: false } });

    expect(await getProductBySlug(slug)).toBeNull();
    expect((await getCatalog()).items).toEqual([]);
  });

  it('con la base vacía no muestra productos de demostración', async () => {
    const catalog = await getCatalog();
    expect(catalog.items).toEqual([]);
    expect(catalog.categories).toEqual([]);
    expect(await getProductBySlug(SEED_PRODUCTS[0].slug)).toBeNull();
  });

  it('informa si el producto a pausar no existe', async () => {
    const result = await setAdminProductStatus(
      'a1000000-0000-0000-0000-00000000ffff',
      false
    );
    expect(result).toMatchObject({
      success: false,
      error: { code: 'PRODUCT_NOT_FOUND' },
    });
  });
});
