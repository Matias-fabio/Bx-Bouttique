import 'server-only';
import { and, asc, desc, eq, ilike, inArray, notInArray } from 'drizzle-orm';
import { db } from '@/lib/db';
import { sortVariants } from '../domain/variant-order';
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
  UpdateProductInput,
} from '../domain/types';

export interface CreatedProduct {
  productId: string;
  variants: { variantId: string; initialStock: number }[];
}

export interface UpdatedProduct {
  newVariants: CreatedProduct['variants'];
  removedImageUrls: string[];
}

// Se usa tanto en el listado como en el detalle del backoffice
const WITH_RELATIONS = {
  category: true as const,
  variants: { orderBy: [asc(productVariants.color), asc(productVariants.size)] },
  images: { orderBy: [asc(productImages.sortOrder)] },
};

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
      with: WITH_RELATIONS,
    });
  }

  async getProductById(productId: string): Promise<CatalogAdminProduct | null> {
    const product = await db.query.products.findFirst({
      where: eq(products.id, productId),
      with: WITH_RELATIONS,
    });
    return product ? { ...product, variants: sortVariants(product.variants) } : null;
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

    const variants = await this.insertVariants(tx, product.id, input.variants);

    await tx
      .insert(productImages)
      .values(input.images.map((image) => ({ ...image, productId: product.id })));

    return { productId: product.id, variants };
  }

  /**
   * Guarda la edición en la transacción recibida. El primer UPDATE bloquea la fila del
   * producto, así dos ediciones simultáneas se aplican una después de la otra.
   */
  async updateProduct(
    tx: DbTransaction,
    input: UpdateProductInput
  ): Promise<Result<UpdatedProduct, CatalogError>> {
    const { productId } = input;
    const updated = await tx
      .update(products)
      .set({
        title: input.title,
        categoryId: input.categoryId,
        description: input.description,
        isActive: input.isActive,
        updatedAt: new Date(),
      })
      .where(eq(products.id, productId))
      .returning({ id: products.id });
    if (updated.length === 0) return fail('PRODUCT_NOT_FOUND', 'El producto no existe.');

    for (const { id, ...variant } of input.existingVariants) {
      const rows = await tx
        .update(productVariants)
        .set({ ...variant, updatedAt: new Date() })
        // Exigir el producto impide modificar variantes ajenas enviando su ID
        .where(and(eq(productVariants.id, id), eq(productVariants.productId, productId)))
        .returning({ id: productVariants.id });
      if (rows.length === 0) {
        return fail(
          'VARIANT_NOT_FOUND',
          'Una de las variantes no pertenece al producto.'
        );
      }
    }

    const newVariants = await this.insertVariants(tx, productId, input.newVariants);
    const removedImageUrls = await this.syncImages(tx, productId, input.images);
    return ok({ newVariants, removedImageUrls });
  }

  /** De las URLs dadas, las que ya no usa ningún producto. */
  async findUnusedImageUrls(urls: string[]): Promise<string[]> {
    if (urls.length === 0) return [];
    const inUse = await db
      .select({ url: productImages.url })
      .from(productImages)
      .where(inArray(productImages.url, urls));
    const usedUrls = new Set(inUse.map((row) => row.url));
    return urls.filter((url) => !usedUrls.has(url));
  }

  private async insertVariants(
    tx: DbTransaction,
    productId: string,
    variants: CreateProductInput['variants']
  ): Promise<CreatedProduct['variants']> {
    const created: CreatedProduct['variants'] = [];
    for (const { initialStock, ...variant } of variants) {
      const [row] = await tx
        .insert(productVariants)
        .values({ ...variant, productId })
        .returning({ id: productVariants.id });
      created.push({ variantId: row.id, initialStock });
    }
    return created;
  }

  /** Deja las imágenes exactamente como en la lista y devuelve las URLs que se quitaron. */
  private async syncImages(
    tx: DbTransaction,
    productId: string,
    images: UpdateProductInput['images']
  ): Promise<string[]> {
    const removed = await tx
      .delete(productImages)
      .where(
        and(
          eq(productImages.productId, productId),
          notInArray(
            productImages.url,
            images.map((image) => image.url)
          )
        )
      )
      .returning({ url: productImages.url });

    for (const image of images) {
      // Se actualiza la fila existente en lugar de recrearla para conservar su variant_id
      const kept = await tx
        .update(productImages)
        .set({ altText: image.altText, sortOrder: image.sortOrder })
        .where(
          and(eq(productImages.productId, productId), eq(productImages.url, image.url))
        )
        .returning({ id: productImages.id });
      if (kept.length === 0)
        await tx.insert(productImages).values({ ...image, productId });
    }
    return removed.map((row) => row.url);
  }

  /** Recibe el estado deseado (no lo invierte): dos clics seguidos no se anulan entre sí. */
  async setProductStatus(
    productId: string,
    isActive: boolean
  ): Promise<Result<{ isActive: boolean }, CatalogError>> {
    if (isActive && !(await this.hasActiveVariants(productId))) {
      return fail(
        'NO_ACTIVE_VARIANTS',
        'Para publicar el producto necesitás al menos una variante activa.'
      );
    }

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

  private async hasActiveVariants(productId: string): Promise<boolean> {
    const variant = await db.query.productVariants.findFirst({
      where: and(
        eq(productVariants.productId, productId),
        eq(productVariants.isActive, true)
      ),
    });
    return variant !== undefined;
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

/** Traduce los errores de PostgreSQL del alta o la edición a errores de dominio aptos para la UI. */
export function toSaveProductError(error: unknown): {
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

  console.error('[catalog] Error inesperado al guardar el producto', error);
  return fail('UNEXPECTED', 'No se pudo guardar el producto. Intentá nuevamente.');
}
