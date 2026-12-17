import { eq, desc, inArray } from 'drizzle-orm';
import { db } from '@/lib/db';
import { inventory, stockMovements } from '../infrastructure/schema';
import type { InventoryItem, StockMovementRecord } from '../domain/types';

export class GetStockUseCase {
    async getByVariantId(variantId: string): Promise<InventoryItem> {
        try {
            const rows = await db
                .select()
                .from(inventory)
                .where(eq(inventory.variantId, variantId))
                .limit(1);

            if (rows.length === 0) {
                return {
                    variantId,
                    quantity: 0,
                    reservedQuantity: 0,
                    availableQuantity: 0,
                    updatedAt: new Date(),
                };
            }

            const item = rows[0];
            return {
                variantId: item.variantId,
                quantity: item.quantity,
                reservedQuantity: item.reservedQuantity,
                availableQuantity: item.quantity - item.reservedQuantity,
                updatedAt: item.updatedAt,
            };
        } catch {
            return {
                variantId,
                quantity: 0,
                reservedQuantity: 0,
                availableQuantity: 0,
                updatedAt: new Date(),
            };
        }
    }

    async getByVariantIds(variantIds: string[]): Promise<Map<string, InventoryItem>> {
        const map = new Map<string, InventoryItem>();
        if (variantIds.length === 0) return map;

        try {
            const rows = await db
                .select()
                .from(inventory)
                .where(inArray(inventory.variantId, variantIds));

            for (const row of rows) {
                map.set(row.variantId, {
                    variantId: row.variantId,
                    quantity: row.quantity,
                    reservedQuantity: row.reservedQuantity,
                    availableQuantity: row.quantity - row.reservedQuantity,
                    updatedAt: row.updatedAt,
                });
            }
        } catch {
            // Fallback
        }

        return map;
    }

    async getMovements(variantId: string, limit = 10): Promise<StockMovementRecord[]> {
        try {
            const rows = await db
                .select()
                .from(stockMovements)
                .where(eq(stockMovements.variantId, variantId))
                .orderBy(desc(stockMovements.createdAt))
                .limit(limit);

            return rows.map((r) => ({
                id: r.id,
                variantId: r.variantId,
                delta: r.delta,
                reason: r.reason,
                referenceId: r.referenceId,
                createdAt: r.createdAt,
            }));
        } catch {
            return [];
        }
    }
}