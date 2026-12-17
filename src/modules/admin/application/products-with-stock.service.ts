import 'server-only';
import { runInTransaction } from '@/lib/db/transaction';
import { fail, ok, type Result } from '@/lib/result';
import {
  createProductSchema,
  deleteUnusedProductImages,
  getAdminCatalogProduct,
  getAdminCatalogProducts,
  insertProduct,
  toSaveProductError,
  updateProduct,
  updateProductSchema,
  type AdminProductFilters,
  type CatalogError,
  type CreateProductInput,
  type UpdateProductInput,
} from '@/modules/catalog/contracts';
import { getStockByVariantIds, initializeStock } from '@/modules/inventory/contracts';
import type { AdminProductDetail, AdminProductListItem } from '../domain/types';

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

export async function getProductWithStock(
  productId: string
): Promise<AdminProductDetail | null> {
  const product = await getAdminCatalogProduct(productId);
  if (!product) return null;

  const stock = await getStockByVariantIds(product.variants.map((v) => v.id));
  return {
    id: product.id,
    slug: product.slug,
    title: product.title,
    description: product.description,
    categoryId: product.category.id,
    isActive: product.isActive,
    variants: product.variants.map((v) => ({
      id: v.id,
      sku: v.sku,
      size: v.size,
      color: v.color,
      priceInCents: v.priceInCents,
      compareAtPriceInCents: v.compareAtPriceInCents,
      isActive: v.isActive,
      stock: stock.get(v.id)?.quantity ?? 0,
    })),
    images: product.images.map(({ url, altText }) => ({ url, altText })),
  };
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
    return toSaveProductError(error);
  }
}

/** Edición atómica: datos, variantes nuevas con su stock e imágenes se guardan juntos. */
export async function updateProductWithStock(
  input: UpdateProductInput
): Promise<Result<{ productId: string }, CatalogError>> {
  const validation = updateProductSchema.safeParse(input);
  if (!validation.success) {
    return fail(
      'VALIDATION',
      validation.error.errors[0]?.message ?? 'Datos de producto inválidos'
    );
  }

  let removedImageUrls: string[];
  try {
    const result = await runInTransaction<string[], CatalogError>(async (tx) => {
      const updated = await updateProduct(tx, validation.data);
      if (!updated.success) return updated;

      for (const { variantId, initialStock } of updated.data.newVariants) {
        await initializeStock(tx, { variantId, quantity: initialStock });
      }
      return ok(updated.data.removedImageUrls);
    });
    if (!result.success) return result;
    removedImageUrls = result.data;
  } catch (error: unknown) {
    return toSaveProductError(error);
  }

  // Recién con el commit hecho: si se borrara antes y la transacción fallara, el producto
  // quedaría apuntando a fotos inexistentes. Si esto falla solo sobra un archivo.
  try {
    await deleteUnusedProductImages(removedImageUrls);
  } catch (error: unknown) {
    console.error('[admin] No se pudieron borrar imágenes sin uso', error);
  }
  return ok({ productId: validation.data.productId });
}
