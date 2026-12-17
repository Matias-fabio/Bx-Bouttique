import 'server-only';
import { desc, eq, inArray } from 'drizzle-orm';
import { db } from '@/lib/db';
import { inventory, stockMovements } from '../infrastructure/schema';
import type { InventoryItem, StockMovementRecord } from '../domain/types';

// Si la base falla, el error se propaga: responder "0 unidades" sería mentir sobre el stock.
export class GetStockUseCase {
  /** Las variantes sin fila de inventario no aparecen en el mapa (equivalen a stock 0). */
  async getByVariantIds(variantIds: string[]): Promise<Map<string, InventoryItem>> {
    if (variantIds.length === 0) return new Map();

    const rows = await db
      .select()
      .from(inventory)
      .where(inArray(inventory.variantId, variantIds));

    return new Map(
      rows.map((row) => [
        row.variantId,
        { ...row, availableQuantity: row.quantity - row.reservedQuantity },
      ])
    );
  }

  async getByVariantId(variantId: string): Promise<InventoryItem> {
    const stock = await this.getByVariantIds([variantId]);
    return (
      stock.get(variantId) ?? {
        variantId,
        quantity: 0,
        reservedQuantity: 0,
        availableQuantity: 0,
        updatedAt: new Date(),
      }
    );
  }

  async getMovements(variantId: string, limit = 10): Promise<StockMovementRecord[]> {
    return db
      .select()
      .from(stockMovements)
      .where(eq(stockMovements.variantId, variantId))
      .orderBy(desc(stockMovements.createdAt))
      .limit(limit);
  }
}
