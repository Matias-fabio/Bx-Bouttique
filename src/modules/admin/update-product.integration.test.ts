import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { asc, eq } from 'drizzle-orm';
import { client, db } from '@/lib/db';
import {
  inventory,
  productImages,
  products,
  productVariants,
  stockMovements,
} from '@/lib/db/schema';
import {
  getCatalog,
  getProductBySlug,
  setAdminProductStatus,
  type UpdateProductInput,
} from '@/modules/catalog/contracts';
import { createCategory, resetDatabase } from '@/test/fixtures';
import {
  createProductWithStock,
  getProductWithStock,
  updateProductWithStock,
} from './application/products-with-stock.service';

const { deleteImages } = vi.hoisted(() => ({ deleteImages: vi.fn() }));
vi.mock('@/modules/catalog/infrastructure/product-image.storage', () => ({
  productImageStorage: { deleteByUrls: deleteImages },
}));

const URL_A = 'https://images.unsplash.com/photo-a';
const URL_B = 'https://images.unsplash.com/photo-b';
const URL_C = 'https://images.unsplash.com/photo-c';

async function createProduct(slug = 'buzo-test', sku = 'BUZO') {
  const [existing] = await db.query.categories.findMany();
  const category = existing ?? (await createCategory());
  const result = await createProductWithStock({
    title: 'Buzo Test',
    slug,
    categoryId: category.id,
    description: '',
    isActive: true,
    variants: ['S', 'M'].map((size) => ({
      sku: `${sku}-${size}`,
      size,
      color: 'Negro',
      priceInCents: 100000,
      initialStock: 5,
      isActive: true,
    })),
    images: [
      { url: URL_A, altText: 'A', sortOrder: 0 },
      { url: URL_B, altText: 'B', sortOrder: 1 },
    ],
  });
  if (!result.success) throw new Error(result.error.message);
  return result.data.productId;
}

/** Arma la entrada de edición a partir del estado guardado, como hace el formulario. */
async function buildUpdate(productId: string): Promise<UpdateProductInput> {
  const product = await getProductWithStock(productId);
  if (!product) throw new Error('Producto inexistente');
  return {
    productId,
    title: product.title,
    categoryId: product.categoryId,
    description: product.description,
    isActive: product.isActive,
    existingVariants: product.variants.map((v) => ({
      id: v.id,
      sku: v.sku,
      size: v.size,
      color: v.color,
      priceInCents: v.priceInCents,
      compareAtPriceInCents: v.compareAtPriceInCents,
      isActive: v.isActive,
    })),
    newVariants: [],
    images: product.images.map(({ url, altText }, sortOrder) => ({
      url,
      altText,
      sortOrder,
    })),
  };
}

const newVariant = {
  sku: 'BUZO-L',
  size: 'L',
  color: 'Negro',
  priceInCents: 120000,
  initialStock: 3,
  isActive: true,
};

describe('updateProductWithStock contra PostgreSQL', () => {
  beforeEach(async () => {
    deleteImages.mockReset();
    await resetDatabase();
  });
  afterAll(() => client.end());

  it('actualiza datos y precios sin tocar el slug ni el stock', async () => {
    const productId = await createProduct();
    const input = await buildUpdate(productId);
    input.title = 'Buzo Editado';
    input.existingVariants[0].priceInCents = 150050;
    input.existingVariants[1].isActive = false;

    expect(await updateProductWithStock(input)).toMatchObject({ success: true });

    const product = await getProductWithStock(productId);
    expect(product).toMatchObject({ title: 'Buzo Editado', slug: 'buzo-test' });
    const edited = product?.variants.find((v) => v.id === input.existingVariants[0].id);
    expect(edited).toMatchObject({ priceInCents: 150050, stock: 5 });
    expect(product?.variants.filter((v) => !v.isActive)).toHaveLength(1);
    expect(await db.select().from(stockMovements)).toHaveLength(2);
  });

  it('editar no altera el orden de prendas ni de talles en la tienda', async () => {
    const productId = await createProduct();
    await createProduct('otro-buzo', 'OTRO');
    const getOrder = async () => ({
      products: (await getCatalog()).items.map((item) => item.slug),
      sizes: (await getProductBySlug('buzo-test'))?.variants.map((v) => v.size),
    });
    const before = await getOrder();
    expect(before.sizes).toEqual(['S', 'M']);

    const input = await buildUpdate(productId);
    for (const variant of input.existingVariants) {
      if (variant.size === 'S') variant.priceInCents = 90000;
    }
    await updateProductWithStock(input);

    expect(await getOrder()).toEqual(before);
  });

  it('agrega una variante con su stock inicial asentado', async () => {
    const productId = await createProduct();
    const input = await buildUpdate(productId);
    input.newVariants = [newVariant];

    expect(await updateProductWithStock(input)).toMatchObject({ success: true });

    const product = await getProductWithStock(productId);
    const added = product?.variants.find((v) => v.sku === 'BUZO-L');
    expect(added?.stock).toBe(3);
    const movements = await db
      .select()
      .from(stockMovements)
      .where(eq(stockMovements.variantId, added?.id ?? ''));
    expect(movements).toMatchObject([{ delta: 3, reason: 'restock' }]);
  });

  it('reordena, agrega y quita imágenes; borra el archivo solo después de guardar', async () => {
    const productId = await createProduct();
    const input = await buildUpdate(productId);
    input.images = [
      { url: URL_C, altText: 'C', sortOrder: 0 },
      { url: URL_A, altText: 'A nueva', sortOrder: 1 },
    ];

    expect(await updateProductWithStock(input)).toMatchObject({ success: true });

    const images = await db
      .select()
      .from(productImages)
      .orderBy(asc(productImages.sortOrder));
    expect(images.map((i) => [i.url, i.altText])).toEqual([
      [URL_C, 'C'],
      [URL_A, 'A nueva'],
    ]);
    expect(deleteImages).toHaveBeenCalledExactlyOnceWith([URL_B]);
  });

  it('no borra un archivo que todavía usa otro producto', async () => {
    const productId = await createProduct();
    await createProduct('otro-buzo', 'OTRO');
    const input = await buildUpdate(productId);
    input.images = [{ url: URL_A, altText: 'A', sortOrder: 0 }];

    expect(await updateProductWithStock(input)).toMatchObject({ success: true });
    expect(deleteImages).toHaveBeenCalledWith([]);
  });

  it('con un SKU en uso revierte todo y no borra archivos', async () => {
    const productId = await createProduct();
    await createProduct('otro-buzo', 'OTRO');
    const input = await buildUpdate(productId);
    input.title = 'No debe guardarse';
    input.images = [{ url: URL_A, altText: 'A', sortOrder: 0 }];
    input.newVariants = [{ ...newVariant, sku: 'OTRO-S' }];

    expect(await updateProductWithStock(input)).toMatchObject({
      success: false,
      error: { code: 'DUPLICATE_SKU' },
    });

    const product = await getProductWithStock(productId);
    expect(product).toMatchObject({ title: 'Buzo Test' });
    expect(product?.images).toHaveLength(2);
    expect(await db.select().from(inventory)).toHaveLength(4);
    expect(deleteImages).not.toHaveBeenCalled();
  });

  it('rechaza editar una variante que pertenece a otro producto', async () => {
    const productId = await createProduct();
    const otherId = await createProduct('otro-buzo', 'OTRO');
    const input = await buildUpdate(productId);
    const other = await buildUpdate(otherId);
    input.existingVariants = [{ ...other.existingVariants[0], priceInCents: 1 }];

    expect(await updateProductWithStock(input)).toMatchObject({
      success: false,
      error: { code: 'VARIANT_NOT_FOUND' },
    });
    const prices = await db
      .select({ price: productVariants.priceInCents })
      .from(productVariants);
    expect(prices.every((p) => p.price === 100000)).toBe(true);
  });

  it('no deja publicar desde el listado un producto sin variantes activas', async () => {
    const productId = await createProduct();
    const input = await buildUpdate(productId);
    input.isActive = false;
    input.existingVariants.forEach((variant) => (variant.isActive = false));
    await updateProductWithStock(input);

    expect(await setAdminProductStatus(productId, true)).toMatchObject({
      success: false,
      error: { code: 'NO_ACTIVE_VARIANTS' },
    });
  });

  it('informa si el producto no existe', async () => {
    const input = await buildUpdate(await createProduct());
    await db.delete(products);
    expect(await updateProductWithStock(input)).toMatchObject({
      success: false,
      error: { code: 'PRODUCT_NOT_FOUND' },
    });
  });
});
