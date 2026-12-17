'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import {
  createProductWithStock,
  requireAdmin,
  updateProductWithStock,
} from '@/modules/admin/contracts';
import {
  createProductImageUpload,
  createProductSchema,
  imageUploadSchema,
  setAdminProductStatus,
  setProductStatusSchema,
  updateProductSchema,
  type ImageUploadTicket,
} from '@/modules/catalog/contracts';
import { adjustStock, adjustStockSchema } from '@/modules/inventory/contracts';

export type ActionState =
  { success: true; message: string } | { success: false; error: string } | null;

// Los formularios envían texto. Se exige un entero exacto: parseInt aceptaría "2.7" o "5abc".
const adjustStockFormSchema = z.object({
  variantId: z.string(),
  delta: z
    .string()
    .regex(/^-?\d+$/, 'La cantidad debe ser un número entero')
    .transform(Number),
  reason: z.string(),
  notes: z.string().default(''),
});

function firstIssue(error: z.ZodError): { success: false; error: string } {
  return { success: false, error: error.errors[0]?.message ?? 'Datos inválidos' };
}

function parseJson(value: FormDataEntryValue | null): unknown {
  if (typeof value !== 'string') return null;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

function revalidateProducts() {
  revalidatePath('/admin/productos');
  revalidatePath('/');
  revalidatePath('/(shop)/producto/[slug]', 'page');
}

/** 1. Publicar o pausar un producto. */
export async function setProductStatusAction(
  productId: string,
  isActive: boolean
): Promise<ActionState> {
  const session = await requireAdmin();
  if (!session.success) return { success: false, error: session.error.message };

  const input = setProductStatusSchema.safeParse({ productId, isActive });
  if (!input.success) return firstIssue(input.error);

  const result = await setAdminProductStatus(input.data.productId, input.data.isActive);
  if (!result.success) return { success: false, error: result.error.message };

  revalidateProducts();
  return {
    success: true,
    message: result.data.isActive ? 'Producto publicado.' : 'Producto pausado.',
  };
}

/** 2. Ajuste manual de stock para una variante. */
export async function adjustVariantStockAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const session = await requireAdmin();
  if (!session.success) return { success: false, error: session.error.message };

  const form = adjustStockFormSchema.safeParse({
    variantId: formData.get('variantId'),
    delta: formData.get('delta'),
    reason: formData.get('reason'),
    notes: formData.get('notes') ?? undefined,
  });
  if (!form.success) return firstIssue(form.error);

  const input = adjustStockSchema.safeParse(form.data);
  if (!input.success) return firstIssue(input.error);

  const result = await adjustStock(input.data);
  if (!result.success) return { success: false, error: result.error.message };

  revalidateProducts();
  return {
    success: true,
    message: `Stock ajustado. Disponible: ${result.data.availableQuantity} unidades.`,
  };
}

/** 3. Alta de producto con variantes e inventario inicial. */
export async function createProductAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const session = await requireAdmin();
  if (!session.success) return { success: false, error: session.error.message };

  const input = createProductSchema.safeParse(parseJson(formData.get('productData')));
  if (!input.success) return firstIssue(input.error);

  const result = await createProductWithStock(input.data);
  if (!result.success) return { success: false, error: result.error.message };

  revalidateProducts();
  return { success: true, message: 'Producto creado.' };
}

/** 4. Edición de producto: datos, variantes e imágenes. */
export async function updateProductAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const session = await requireAdmin();
  if (!session.success) return { success: false, error: session.error.message };

  const input = updateProductSchema.safeParse(parseJson(formData.get('productData')));
  if (!input.success) return firstIssue(input.error);

  const result = await updateProductWithStock(input.data);
  if (!result.success) return { success: false, error: result.error.message };

  revalidateProducts();
  return { success: true, message: 'Cambios guardados.' };
}

/** 5. Permiso temporal para subir una foto directo a Supabase Storage. */
export async function createImageUploadAction(
  input: unknown
): Promise<({ success: true } & ImageUploadTicket) | { success: false; error: string }> {
  const session = await requireAdmin();
  if (!session.success) return { success: false, error: session.error.message };

  const image = imageUploadSchema.safeParse(input);
  if (!image.success) return firstIssue(image.error);

  const result = await createProductImageUpload(image.data);
  if (!result.success) return { success: false, error: result.error.message };
  return { success: true, ...result.data };
}
