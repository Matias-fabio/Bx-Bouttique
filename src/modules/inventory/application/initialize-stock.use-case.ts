import 'server-only';
import type { DbTransaction } from '@/lib/db/transaction';
import { inventory, stockMovements } from '../infrastructure/schema';

/**
 * Da de alta el inventario de una variante recién creada. Recibe la transacción de quien
 * orquesta: si algo posterior falla, no queda stock de un producto inexistente.
 */
export class InitializeStockUseCase {
  async execute(
    tx: DbTransaction,
    { variantId, quantity }: { variantId: string; quantity: number }
  ): Promise<void> {
    await tx.insert(inventory).values({ variantId, quantity });
    if (quantity === 0) return;

    await tx.insert(stockMovements).values({
      variantId,
      delta: quantity,
      reason: 'restock',
      referenceId: 'Stock inicial al crear producto',
    });
  }
}
