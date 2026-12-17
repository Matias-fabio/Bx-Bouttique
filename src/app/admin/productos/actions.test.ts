import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createProductWithStock,
  requireAdmin,
  updateProductWithStock,
} from '@/modules/admin/contracts';
import {
  createProductImageUpload,
  setAdminProductStatus,
} from '@/modules/catalog/contracts';
import { adjustStock } from '@/modules/inventory/contracts';
import {
  adjustVariantStockAction,
  createImageUploadAction,
  createProductAction,
  setProductStatusAction,
  updateProductAction,
} from './actions';

vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('@/modules/admin/contracts', () => ({
  requireAdmin: vi.fn(),
  createProductWithStock: vi.fn(),
  updateProductWithStock: vi.fn(),
}));
vi.mock('@/modules/catalog/contracts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/modules/catalog/contracts')>()),
  setAdminProductStatus: vi.fn(),
  createProductImageUpload: vi.fn(),
}));
vi.mock('@/modules/inventory/contracts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/modules/inventory/contracts')>()),
  adjustStock: vi.fn(),
}));

const ID = 'b1000000-0000-0000-0000-000000000001';

function stockForm(overrides: Record<string, string> = {}) {
  const formData = new FormData();
  const fields = {
    variantId: ID,
    delta: '-2',
    reason: 'damaged',
    notes: '',
    ...overrides,
  };
  for (const [key, value] of Object.entries(fields)) formData.set(key, value);
  return formData;
}

describe('Server Actions de productos', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(requireAdmin).mockResolvedValue({
      success: true,
      data: { id: ID, email: 'admin@test.com' },
    });
  });

  it('ninguna ejecuta nada sin una sesión de administrador', async () => {
    vi.mocked(requireAdmin).mockResolvedValue({
      success: false,
      error: { code: 'UNAUTHORIZED', message: 'Sin permisos' },
    });

    const results = [
      await setProductStatusAction(ID, false),
      await adjustVariantStockAction(null, stockForm()),
      await createProductAction(null, new FormData()),
      await updateProductAction(null, new FormData()),
      await createImageUploadAction({ contentType: 'image/png', size: 100 }),
    ];

    for (const result of results) {
      expect(result).toEqual({ success: false, error: 'Sin permisos' });
    }
    expect(setAdminProductStatus).not.toHaveBeenCalled();
    expect(adjustStock).not.toHaveBeenCalled();
    expect(createProductWithStock).not.toHaveBeenCalled();
    expect(updateProductWithStock).not.toHaveBeenCalled();
    expect(createProductImageUpload).not.toHaveBeenCalled();
  });

  it('no firma subidas de archivos que no son fotos', async () => {
    const result = await createImageUploadAction({
      contentType: 'image/svg+xml',
      size: 100,
    });
    expect(result).toMatchObject({ success: false });
    expect(createProductImageUpload).not.toHaveBeenCalled();
  });

  it('convierte el delta del formulario a entero', async () => {
    vi.mocked(adjustStock).mockResolvedValue({
      success: true,
      data: {
        variantId: ID,
        quantity: 8,
        reservedQuantity: 1,
        availableQuantity: 7,
        updatedAt: new Date(),
      },
    });
    const result = await adjustVariantStockAction(null, stockForm());
    expect(adjustStock).toHaveBeenCalledWith(expect.objectContaining({ delta: -2 }));
    expect(result).toMatchObject({ success: true });
  });

  it.each(['2.7', '5abc', '', '0'])('rechaza el delta "%s"', async (delta) => {
    const result = await adjustVariantStockAction(null, stockForm({ delta }));
    expect(result).toMatchObject({ success: false });
    expect(adjustStock).not.toHaveBeenCalled();
  });

  it('rechaza un ID de producto mal formado y un JSON inválido', async () => {
    expect(await setProductStatusAction('x', true)).toMatchObject({ success: false });

    const formData = new FormData();
    formData.set('productData', '{roto');
    expect(await createProductAction(null, formData)).toMatchObject({ success: false });
    expect(setAdminProductStatus).not.toHaveBeenCalled();
    expect(createProductWithStock).not.toHaveBeenCalled();
  });
});
