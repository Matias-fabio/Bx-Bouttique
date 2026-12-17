import 'server-only';
import { and, desc, eq, ilike } from 'drizzle-orm';
import { db } from '@/lib/db';
import type { DbTransaction } from '@/lib/db/transaction';
import {
  getPostgresError,
  PG_FOREIGN_KEY_VIOLATION,
  PG_UNIQUE_VIOLATION,
} from '@/lib/db/pg-error';
import { fail, ok, type Result } from '@/lib/result';
import { productImages, products, productVariants } from '../infrastructure/schema';
import type {
  AdminProductFilters,
  CatalogAdminProduct,
  CatalogError,
  CreateProductInput,
} from '../domain/types';

export interface CreatedProduct {
  productId: string;
  variants: { variantId: string; initialStock: number }[];
}

export class AdminProductsService {
  // Caché: ninguna. El backoffice siempre lee el estado actual de la base.
  async getProductsList(
    filters: AdminProductFilters = {}
  ): Promise<CatalogAdminProduct[]> {
    const conditions = [];
    const search = filters.search?.trim();

    if (search) conditions.push(ilike(products.title, `%${search}%`));
    if (filters.categoryId) {
      conditions.push(eq(products.categoryId, filters.categoryId));
    }
    if (filters.status === 'active') conditions.push(eq(products.isActive, true));
    if (filters.status === 'inactive') conditions.push(eq(products.isActive, false));

    return db.query.products.findMany({
      where: and(...conditions),
      orderBy: [desc(products.updatedAt)],
      with: {
        category: true,
        variants: { orderBy: (v, { asc }) => [asc(v.color), asc(v.size)] },
        images: { orderBy: (i, { asc }) => [asc(i.sortOrder)] },
      },
    });
  }

  /**
   * Inserta producto, variantes e imágenes en la transacción recibida. El stock inicial se
   * devuelve para que lo registre quien orquesta: catalog no conoce a inventory.
   */
  async createProduct(
    tx: DbTransaction,
    input: CreateProductInput
  ): Promise<CreatedProduct> {
    const [product] = await tx
      .insert(products)
      .values({
        slug: input.slug,
        title: input.title,
        description: input.description,
        categoryId: input.categoryId,
        isActive: input.isActive,
      })
      .returning({ id: products.id });

    const variants: CreatedProduct['variants'] = [];
    for (const { initialStock, ...variant } of input.variants) {
      const [row] = await tx
        .insert(productVariants)
        .values({ ...variant, productId: product.id })
        .returning({ id: productVariants.id });
      variants.push({ variantId: row.id, initialStock });
    }

    await tx
      .insert(productImages)
      .values(input.images.map((image) => ({ ...image, productId: product.id })));

    return { productId: product.id, variants };
  }

  /** Recibe el estado deseado (no lo invierte): dos clics seguidos no se anulan entre sí. */
  async setProductStatus(
    productId: string,
    isActive: boolean
  ): Promise<Result<{ isActive: boolean }, CatalogError>> {
    const updated = await db
      .update(products)
      .set({ isActive, updatedAt: new Date() })
      .where(eq(products.id, productId))
      .returning({ isActive: products.isActive });

    if (updated.length === 0) {
      return fail('PRODUCT_NOT_FOUND', 'El producto no existe.');
    }
    return ok(updated[0]);
  }
}

const UNIQUE_VIOLATIONS: Record<
  string,
  { success: false; error: CatalogError } | undefined
> = {
  products_slug_unique: fail('DUPLICATE_SLUG', 'Ya existe un producto con ese slug.'),
  product_variants_sku_unique: fail(
    'DUPLICATE_SKU',
    'Ya existe una variante con uno de esos SKU.'
  ),
  idx_variants_product_size_color: fail(
    'DUPLICATE_VARIANT',
    'Hay variantes repetidas con el mismo talle y color.'
  ),
};

/** Traduce los errores de PostgreSQL del alta a errores de dominio aptos para la UI. */
export function toCreateProductError(error: unknown): {
  success: false;
  error: CatalogError;
} {
  const pgError = getPostgresError(error);

  if (pgError?.code === PG_UNIQUE_VIOLATION) {
    const known = UNIQUE_VIOLATIONS[pgError.constraint ?? ''];
    if (known) return known;
  }
  if (
    pgError?.code === PG_FOREIGN_KEY_VIOLATION &&
    pgError.constraint === 'products_category_id_categories_id_fk'
  ) {
    return fail('CATEGORY_NOT_FOUND', 'La categoría elegida no existe.');
  }

  console.error('[catalog] Error inesperado al crear producto', error);
  return fail('UNEXPECTED', 'No se pudo crear el producto. Intentá nuevamente.');
}
