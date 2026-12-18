import { sql } from 'drizzle-orm';
import { db } from '@/lib/db';
import { categories, products, productVariants, inventory } from '@/lib/db/schema';

export async function resetDatabase() {
  await db.execute(sql`TRUNCATE categories, products, shipping_zones CASCADE`);
}

export async function createCategory(slug = 'remeras') {
  const [row] = await db.insert(categories).values({ slug, name: slug }).returning();
  return row;
}

/** Crea una variante con stock ya cargado, sin pasar por los casos de uso bajo prueba. */
export async function createVariantWithStock(quantity: number, reservedQuantity = 0) {
  const category = await createCategory();
  const [product] = await db
    .insert(products)
    .values({ categoryId: category.id, slug: 'remera-test', title: 'Remera test' })
    .returning();
  const [variant] = await db
    .insert(productVariants)
    .values({
      productId: product.id,
      sku: 'TEST-S',
      size: 'S',
      color: 'Negro',
      priceInCents: 100000,
    })
    .returning();
  await db
    .insert(inventory)
    .values({ variantId: variant.id, quantity, reservedQuantity });
  return variant.id;
}
