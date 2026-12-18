import 'server-only';
import { asc, desc, eq, inArray } from 'drizzle-orm';
import { db } from '@/lib/db';
import { env } from '@/lib/env';
import { categories, products, productVariants } from './schema';
import {
  type Category,
  type CatalogItem,
  type ProductDetail,
  type VariantForCart,
  buildCatalogItem,
} from '../domain/types';
import { sortVariants } from '../domain/variant-order';
import { SEED_CATEGORIES, SEED_PRODUCTS } from '@/lib/db/seed-data';

/**
 * Los datos de demostración solo reemplazan a la base cuando no responde en desarrollo.
 * En producción mostrarían productos y precios ficticios, así que el error se propaga.
 */
function seedOrThrow<T>(error: unknown, getSeed: () => T): T {
  if (env.NODE_ENV === 'production') throw error;
  console.warn('[catalog] La base no responde: se usan los datos de demostración');
  return getSeed();
}

export interface CatalogRepository {
  getCategories(): Promise<Category[]>;
  getCatalogItems(categorySlug?: string): Promise<CatalogItem[]>;
  getProductBySlug(slug: string): Promise<ProductDetail | null>;
  getVariantsForCart(variantIds: string[]): Promise<VariantForCart[]>;
}

export class DrizzleCatalogRepository implements CatalogRepository {
  async getCategories(): Promise<Category[]> {
    try {
      const rows = await db.query.categories.findMany({
        where: eq(categories.isActive, true),
        orderBy: [asc(categories.sortOrder)],
      });

      return rows.map((r) => ({
        id: r.id,
        slug: r.slug,
        name: r.name,
        sortOrder: r.sortOrder,
        isActive: r.isActive,
      }));
    } catch (error: unknown) {
      return seedOrThrow(error, () => SEED_CATEGORIES);
    }
  }

  async getCatalogItems(categorySlug?: string): Promise<CatalogItem[]> {
    try {
      const rows = await db.query.products.findMany({
        where: eq(products.isActive, true),
        // El id desempata: sin orden explícito, editar una prenda la cambiaría de lugar
        orderBy: [desc(products.createdAt), asc(products.id)],
        with: {
          category: true,
          variants: true,
          images: true,
        },
      });

      const items = rows.map((r) => buildCatalogItem(r));
      if (!categorySlug) return items;
      return items.filter(
        (i) => i.categorySlug.toLowerCase() === categorySlug.toLowerCase()
      );
    } catch (error: unknown) {
      return seedOrThrow(error, () => this.filterSeedCatalog(categorySlug));
    }
  }

  async getProductBySlug(slug: string): Promise<ProductDetail | null> {
    try {
      const row = await db.query.products.findFirst({
        where: eq(products.slug, slug),
        with: {
          category: true,
          variants: true,
          images: true,
        },
      });

      // Inexistente o pausado: para el público es lo mismo
      if (!row?.isActive) return null;

      return {
        id: row.id,
        slug: row.slug,
        title: row.title,
        description: row.description,
        isActive: row.isActive,
        category: row.category,
        variants: sortVariants(row.variants.filter((v) => v.isActive)),
        images: [...row.images].sort((a, b) => a.sortOrder - b.sortOrder),
      };
    } catch (error: unknown) {
      return seedOrThrow(
        error,
        () => SEED_PRODUCTS.find((p) => p.slug === slug && p.isActive) ?? null
      );
    }
  }

  // Sin respaldo de demostración: el carrito nunca debe mostrar precios ficticios
  async getVariantsForCart(variantIds: string[]): Promise<VariantForCart[]> {
    if (variantIds.length === 0) return [];

    const rows = await db.query.productVariants.findMany({
      where: inArray(productVariants.id, variantIds),
      with: {
        product: {
          with: { images: { orderBy: (i, { asc }) => [asc(i.sortOrder)], limit: 1 } },
        },
      },
    });

    return rows.map((v) => ({
      variantId: v.id,
      productSlug: v.product.slug,
      productTitle: v.product.title,
      sku: v.sku,
      size: v.size,
      color: v.color,
      priceInCents: v.priceInCents,
      imageUrl: v.product.images[0]?.url ?? null,
      isPurchasable: v.isActive && v.product.isActive,
    }));
  }

  private filterSeedCatalog(categorySlug?: string): CatalogItem[] {
    let list = SEED_PRODUCTS.map((p) => buildCatalogItem(p));
    if (categorySlug) {
      list = list.filter(
        (i) => i.categorySlug.toLowerCase() === categorySlug.toLowerCase()
      );
    }
    return list;
  }
}

export const catalogRepository = new DrizzleCatalogRepository();
