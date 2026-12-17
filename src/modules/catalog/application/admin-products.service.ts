import { eq, desc, ilike, and } from 'drizzle-orm';
import { db } from '@/lib/db';
import {
  products,
  productVariants,
  productImages,
} from '../infrastructure/schema';
import { inventory, stockMovements } from '@/modules/inventory/infrastructure/schema';
import {
  createProductSchema,
  type CreateProductInput,
  type AdminProductListItem,
  type AdminProductDetail,
} from '../domain/types';

export class AdminProductsService {
  /**
   * Obtiene la lista de productos con filtros de búsqueda y cálculo de stock agregado.
   */
  async getProductsList(filters?: {
    search?: string;
    categoryId?: string;
    status?: 'all' | 'active' | 'inactive';
  }): Promise<AdminProductListItem[]> {
    const conditions = [];

    if (filters?.search && filters.search.trim().length > 0) {
      conditions.push(ilike(products.title, `%${filters.search.trim()}%`));
    }

    if (filters?.categoryId && filters.categoryId !== 'all') {
      conditions.push(eq(products.categoryId, filters.categoryId));
    }

    if (filters?.status === 'active') {
      conditions.push(eq(products.isActive, true));
    } else if (filters?.status === 'inactive') {
      conditions.push(eq(products.isActive, false));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const rows = await db.query.products.findMany({
      where: whereClause,
      orderBy: [desc(products.updatedAt)],
      with: {
        category: true,
        variants: true,
        images: true,
      },
    });

    if (!rows || rows.length === 0) return [];

    // Obtener todo el inventario para mapear stock por variante
    const allVariantIds = rows.flatMap((p) => p.variants.map((v) => v.id));
    const inventoryMap = new Map<string, number>();

    if (allVariantIds.length > 0) {
      const invRows = await db.select().from(inventory);
      for (const inv of invRows) {
        inventoryMap.set(inv.variantId, inv.quantity);
      }
    }

    return rows.map((p) => {
      const prices = p.variants.map((v) => v.priceInCents);
      const minPrice = prices.length > 0 ? Math.min(...prices) : 0;
      const maxPrice = prices.length > 0 ? Math.max(...prices) : 0;
      const totalStock = p.variants.reduce(
        (acc, v) => acc + (inventoryMap.get(v.id) ?? 0),
        0
      );

      const primaryImg =
        p.images.sort((a, b) => a.sortOrder - b.sortOrder)[0]?.url ??
        'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=800';

      return {
        id: p.id,
        slug: p.slug,
        title: p.title,
        categoryId: p.categoryId,
        categoryName: p.category.name,
        isActive: p.isActive,
        variantCount: p.variants.length,
        totalStock,
        minPriceInCents: minPrice,
        maxPriceInCents: maxPrice,
        primaryImageUrl: primaryImg,
        variants: p.variants.map((v) => ({
          id: v.id,
          sku: v.sku,
          size: v.size,
          color: v.color,
          stock: inventoryMap.get(v.id) ?? 0,
        })),
        updatedAt: p.updatedAt,
      };
    });
  }

  /**
   * Obtiene el detalle completo de un producto con cada variante y su stock actual.
   */
  async getProductById(id: string): Promise<AdminProductDetail | null> {
    const row = await db.query.products.findFirst({
      where: eq(products.id, id),
      with: {
        category: true,
        variants: true,
        images: true,
      },
    });

    if (!row) return null;

    const invRows = await db.select().from(inventory);
    const invMap = new Map<string, { qty: number; reserved: number }>();
    for (const inv of invRows) {
      invMap.set(inv.variantId, {
        qty: inv.quantity,
        reserved: inv.reservedQuantity,
      });
    }

    return {
      id: row.id,
      slug: row.slug,
      title: row.title,
      description: row.description,
      isActive: row.isActive,
      category: row.category,
      images: row.images.map((img) => ({
        id: img.id,
        productId: img.productId,
        variantId: img.variantId,
        url: img.url,
        altText: img.altText,
        sortOrder: img.sortOrder,
      })),
      variants: row.variants.map((v) => ({
        id: v.id,
        productId: v.productId,
        sku: v.sku,
        size: v.size,
        color: v.color,
        priceInCents: v.priceInCents,
        compareAtPriceInCents: v.compareAtPriceInCents,
        isActive: v.isActive,
        stock: invMap.get(v.id)?.qty ?? 0,
        reserved: invMap.get(v.id)?.reserved ?? 0,
      })),
    };
  }

  /**
   * Alta de producto transaccional: inserta producto, variantes, imágenes e inventario inicial.
   */
  async createProduct(input: CreateProductInput) {
    const validation = createProductSchema.safeParse(input);
    if (!validation.success) {
      return {
        success: false,
        error: validation.error.errors[0]?.message ?? 'Datos de producto inválidos',
      };
    }

    const data = validation.data;

    try {
      const createdId = await db.transaction(async (tx) => {
        // 1. Insertar Producto
        const [prod] = await tx
          .insert(products)
          .values({
            slug: data.slug,
            title: data.title,
            description: data.description,
            categoryId: data.categoryId,
            isActive: data.isActive,
          })
          .returning();

        // 2. Insertar Variantes e Inventario
        for (const v of data.variants) {
          const [variantRow] = await tx
            .insert(productVariants)
            .values({
              productId: prod.id,
              sku: v.sku,
              size: v.size,
              color: v.color,
              priceInCents: v.priceInCents,
              compareAtPriceInCents: v.compareAtPriceInCents ?? null,
              isActive: v.isActive,
            })
            .returning();

          // Inicializar fila de inventario
          const initialStock = v.initialStock ?? 0;
          await tx.insert(inventory).values({
            variantId: variantRow.id,
            quantity: initialStock,
            reservedQuantity: 0,
          });

          // Si vino con stock inicial > 0, asentar movimiento en el ledger
          if (initialStock > 0) {
            await tx.insert(stockMovements).values({
              variantId: variantRow.id,
              delta: initialStock,
              reason: 'restock',
              referenceId: 'Stock inicial al crear producto',
            });
          }
        }

        // 3. Insertar Imágenes
        if (data.images.length > 0) {
          await tx.insert(productImages).values(
            data.images.map((img) => ({
              productId: prod.id,
              url: img.url,
              altText: img.altText,
              sortOrder: img.sortOrder,
            }))
          );
        }

        return prod.id;
      });

      return { success: true, productId: createdId };
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Error al crear el producto en la base de datos';
      return { success: false, error: message };
    }
  }

  /**
   * Cambia el estado activo/inactivo de un producto.
   */
  async toggleProductStatus(productId: string) {
    const prod = await db.query.products.findFirst({
      where: eq(products.id, productId),
    });

    if (!prod) return { success: false, error: 'Producto no encontrado' };

    await db
      .update(products)
      .set({
        isActive: !prod.isActive,
        updatedAt: new Date(),
      })
      .where(eq(products.id, productId));

    return { success: true, newStatus: !prod.isActive };
  }
}
