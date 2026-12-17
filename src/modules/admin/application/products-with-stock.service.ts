import 'server-only';
import { runInTransaction } from '@/lib/db/transaction';
import { fail, ok, type Result } from '@/lib/result';
import {
  createProductSchema,
  getAdminCatalogProducts,
  insertProduct,
  toCreateProductError,
  type AdminProductFilters,
  type CatalogError,
  type CreateProductInput,
} from '@/modules/catalog/contracts';
import { getStockByVariantIds, initializeStock } from '@/modules/inventory/contracts';
import type { AdminProductListItem } from '../domain/types';

/**
 * Une catalog con inventory. Vive en admin porque ninguno de los dos puede depender
 * del otro sin crear un ciclo (ver ADR 0003).
 */
export async function listProductsWithStock(
  filters?: AdminProductFilters
): Promise<AdminProductListItem[]> {
  const products = await getAdminCatalogProducts(filters);
  const stock = await getStockByVariantIds(
    products.flatMap((p) => p.variants.map((v) => v.id))
  );

  return products.map((product) => {
    const variants = product.variants.map((v) => ({
      id: v.id,
      sku: v.sku,
      size: v.size,
      color: v.color,
      stock: stock.get(v.id)?.quantity ?? 0,
    }));
    const prices = product.variants.map((v) => v.priceInCents);

    return {
      id: product.id,
      slug: product.slug,
      title: product.title,
      categoryName: product.category.name,
      isActive: product.isActive,
      variantCount: variants.length,
      totalStock: variants.reduce((total, v) => total + v.stock, 0),
      minPriceInCents: prices.length > 0 ? Math.min(...prices) : 0,
      maxPriceInCents: prices.length > 0 ? Math.max(...prices) : 0,
      primaryImageUrl: product.images[0]?.url ?? null,
      variants,
    };
  });
}

/** Alta atómica: o quedan producto, variantes, stock y movimientos, o no queda nada. */
export async function createProductWithStock(
  input: CreateProductInput
): Promise<Result<{ productId: string }, CatalogError>> {
  const validation = createProductSchema.safeParse(input);
  if (!validation.success) {
    return fail(
      'VALIDATION',
      validation.error.errors[0]?.message ?? 'Datos de producto inválidos'
    );
  }

  try {
    return await runInTransaction<{ productId: string }, CatalogError>(async (tx) => {
      const created = await insertProduct(tx, validation.data);
      for (const { variantId, initialStock } of created.variants) {
        await initializeStock(tx, { variantId, quantity: initialStock });
      }
      return ok({ productId: created.productId });
    });
  } catch (error: unknown) {
    return toCreateProductError(error);
  }
}
