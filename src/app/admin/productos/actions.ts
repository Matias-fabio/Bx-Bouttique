'use server';

import { revalidatePath } from 'next/cache';
import {
  createAdminProduct,
  toggleAdminProductStatus,
  createProductSchema,
} from '@/modules/catalog/contracts';
import { adjustStock, type StockMovementReason } from '@/modules/inventory/contracts';

/**
 * 1. Activar o desactivar visibilidad de un producto.
 */
export async function toggleProductStatusAction(productId: string) {
  const result = await toggleAdminProductStatus(productId);
  revalidatePath('/admin/productos');
  revalidatePath('/');
  return result;
}

/**
 * 2. Ajuste manual de stock para una variante específica.
 */
export async function adjustVariantStockAction(
  _prevState: { success: boolean; error?: string; message?: string } | null,
  formData: FormData
) {
  const variantId = formData.get('variantId') as string;
  const deltaStr = formData.get('delta') as string;
  const reason = formData.get('reason') as StockMovementReason;
  const notes = (formData.get('notes') as string) || undefined;

  const delta = parseInt(deltaStr, 10);

  if (isNaN(delta) || delta === 0) {
    return { success: false, error: 'La cantidad debe ser un número entero distinto de cero.' };
  }

  const result = await adjustStock({
    variantId,
    delta,
    reason,
    notes,
  });

  if (!result.success) {
    return { success: false, error: result.error ?? 'Error al ajustar stock' };
  }

  revalidatePath('/admin/productos');
  revalidatePath('/');
  return {
    success: true,
    message: `Stock ajustado correctamente. Nuevo disponible: ${result.inventory?.availableQuantity} unidades.`,
  };
}

/**
 * 3. Crear nuevo producto con variantes e inventario.
 */
export async function createProductAction(
  _prevState: { success: boolean; error?: string; productId?: string } | null,
  formData: FormData
) {
  try {
    const rawData = formData.get('productData');
    if (!rawData || typeof rawData !== 'string') {
      return { success: false, error: 'No se recibieron datos del producto.' };
    }

    const parsedJson = JSON.parse(rawData);
    const validation = createProductSchema.safeParse(parsedJson);

    if (!validation.success) {
      return {
        success: false,
        error: validation.error.errors[0]?.message ?? 'Datos de producto inválidos',
      };
    }

    const result = await createAdminProduct(validation.data);

    if (!result.success) {
      return { success: false, error: result.error };
    }

    revalidatePath('/admin/productos');
    revalidatePath('/');
    return { success: true, productId: result.productId };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Error al procesar el formulario';
    return { success: false, error: msg };
  }
}
