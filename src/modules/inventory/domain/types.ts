import { z } from 'zod';
import type { DomainError } from '@/lib/result';

// Tope por operación: evita errores de tipeo y desbordar el entero de PostgreSQL
export const MAX_STOCK_UNITS = 100_000;

export const STOCK_MOVEMENT_REASONS = [
  'manual_adjustment', // Ajuste manual / Recuento de inventario
  'restock', // Ingreso de nueva producción o mercadería
  'purchase', // Venta completada a cliente
  'refund', // Devolución o cancelación de compra
  'damaged', // Mercadería descartada por falla o daño
] as const;

export type StockMovementReason = (typeof STOCK_MOVEMENT_REASONS)[number];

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
  reason: string;
  referenceId: string | null;
  createdAt: Date;
}

export type InventoryError = DomainError<
  'VALIDATION' | 'VARIANT_NOT_FOUND' | 'INSUFFICIENT_STOCK' | 'UNEXPECTED'
>;

export const adjustStockSchema = z
  .object({
    variantId: z.string().uuid('ID de variante inválido'),
    delta: z
      .number()
      .int('La cantidad debe ser un número entero')
      .min(-MAX_STOCK_UNITS, `El ajuste no puede superar ${MAX_STOCK_UNITS} unidades`)
      .max(MAX_STOCK_UNITS, `El ajuste no puede superar ${MAX_STOCK_UNITS} unidades`)
      .refine((v) => v !== 0, 'El ajuste de stock no puede ser cero'),
    reason: z.enum(STOCK_MOVEMENT_REASONS, {
      errorMap: () => ({ message: 'Motivo de movimiento inválido' }),
    }),
    notes: z
      .string()
      .trim()
      .max(100, 'Las notas no pueden superar 100 caracteres')
      .optional(),
  })
  .strict();

export type AdjustStockInput = z.infer<typeof adjustStockSchema>;
