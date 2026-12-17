import { z } from 'zod';

export type StockMovementReason =
    | 'manual_adjustment' // Ajuste manual / Recuento de inventario
    | 'restock'           // Ingreso de nueva producción o mercadería
    | 'purchase'          // Venta completada a cliente
    | 'refund'            // Devolución o cancelación de compra
    | 'damaged';          // Mercadería descartada por falla o daño

export interface InventoryItem {
    variantId: string;
    quantity: number;
    reservedQuantity: number;
    availableQuantity: number;
    updatedAt: Date;
}

export interface StockMovementRecord {
    id: string;
    variantId: string;
    delta: number;
    reason: StockMovementReason | string;
    referenceId: string | null;
    createdAt: Date;
}

export const adjustStockSchema = z.object({
    variantId: z.string().uuid('ID de variante inválido'),
    delta: z
        .number()
        .int('La cantidad debe ser un número entero')
        .refine((v) => v !== 0, 'El ajuste de stock no puede ser cero'),
    reason: z.enum(
        ['manual_adjustment', 'restock', 'damaged', 'refund', 'purchase'],
        {
            errorMap: () => ({ message: 'Motivo de movimiento inválido' }),
        }
    ),
    notes: z.string().trim().max(100, 'Las notas no pueden superar 100 caracteres').optional(),
});

export type AdjustStockInput = z.infer<typeof adjustStockSchema>;