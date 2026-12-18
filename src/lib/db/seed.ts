import { db, client } from './index';
import {
  categories,
  products,
  productVariants,
  productImages,
  inventory,
  stockMovements,
  shippingZones,
} from './schema';
import { SEED_CATEGORIES, SEED_PRODUCTS, SEED_SHIPPING_ZONES } from './seed-data';

const INITIAL_STOCK = 12;

async function seed() {
  console.log('🌱 Iniciando siembra de datos de prueba en la base de datos...');

  try {
    // 1. Insertar Categorías
    for (const cat of SEED_CATEGORIES) {
      await db
        .insert(categories)
        .values({
          id: cat.id,
          slug: cat.slug,
          name: cat.name,
          sortOrder: cat.sortOrder,
          isActive: cat.isActive,
        })
        .onConflictDoUpdate({
          target: categories.slug,
          set: {
            name: cat.name,
            sortOrder: cat.sortOrder,
            isActive: cat.isActive,
          },
        });
    }
    console.log(`✓ ${SEED_CATEGORIES.length} categorías sincronizadas.`);

    // 2. Insertar Productos, Variantes e Imágenes
    for (const prod of SEED_PRODUCTS) {
      await db
        .insert(products)
        .values({
          id: prod.id,
          categoryId: prod.category.id,
          slug: prod.slug,
          title: prod.title,
          description: prod.description,
          isActive: prod.isActive,
        })
        .onConflictDoUpdate({
          target: products.slug,
          set: {
            categoryId: prod.category.id,
            title: prod.title,
            description: prod.description,
            isActive: prod.isActive,
          },
        });

      // Variantes
      for (const variant of prod.variants) {
        await db
          .insert(productVariants)
          .values({
            id: variant.id,
            productId: variant.productId,
            sku: variant.sku,
            size: variant.size,
            color: variant.color,
            priceInCents: variant.priceInCents,
            compareAtPriceInCents: variant.compareAtPriceInCents,
            isActive: variant.isActive,
          })
          .onConflictDoUpdate({
            target: productVariants.sku,
            set: {
              size: variant.size,
              color: variant.color,
              priceInCents: variant.priceInCents,
              compareAtPriceInCents: variant.compareAtPriceInCents,
              isActive: variant.isActive,
            },
          });

        // Stock inicial solo si la variante no tenía inventario, siempre con su asiento en
        // el ledger: ningún stock puede aparecer sin explicación.
        await db.transaction(async (tx) => {
          const created = await tx
            .insert(inventory)
            .values({ variantId: variant.id, quantity: INITIAL_STOCK })
            .onConflictDoNothing()
            .returning();
          if (created.length === 0) return;

          await tx.insert(stockMovements).values({
            variantId: variant.id,
            delta: INITIAL_STOCK,
            reason: 'restock',
            referenceId: 'Stock inicial de datos de prueba',
          });
        });
      }

      // Imágenes
      for (const image of prod.images) {
        await db
          .insert(productImages)
          .values({
            id: image.id,
            productId: image.productId,
            variantId: image.variantId,
            url: image.url,
            altText: image.altText,
            sortOrder: image.sortOrder,
          })
          .onConflictDoNothing();
      }
    }

    console.log(`✓ ${SEED_PRODUCTS.length} productos y sus variantes sincronizados.`);

    // 3. Zonas de envío: solo se crean si faltan, para no pisar tarifas ya editadas
    for (const zone of SEED_SHIPPING_ZONES) {
      await db.insert(shippingZones).values(zone).onConflictDoNothing();
    }
    console.log(`✓ ${SEED_SHIPPING_ZONES.length} zonas de envío verificadas.`);
    console.log('✅ Siembra completada con éxito.');
  } catch (error) {
    console.error('❌ Error durante la siembra de datos:', error);
    process.exitCode = 1;
  } finally {
    await client.end();
  }
}

seed();
