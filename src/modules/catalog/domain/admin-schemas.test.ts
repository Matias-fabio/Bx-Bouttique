import { describe, expect, it } from 'vitest';
import { imageUploadSchema, MAX_IMAGE_BYTES } from './images';
import { updateProductSchema } from './types';

const ID = 'a1000000-0000-0000-0000-000000000001';
const newVariant = {
  sku: 'REM-S',
  size: 'S',
  color: 'Negro',
  priceInCents: 100000,
  compareAtPriceInCents: null,
  isActive: true,
};
const variant = { id: 'b1000000-0000-0000-0000-000000000001', ...newVariant };
const valid = {
  productId: ID,
  title: 'Remera',
  categoryId: 'c1000000-0000-0000-0000-000000000001',
  description: '',
  isActive: true,
  existingVariants: [variant],
  newVariants: [],
  images: [{ url: 'https://images.unsplash.com/a', altText: 'Frente' }],
};

describe('updateProductSchema', () => {
  it('acepta una edición válida', () => {
    expect(updateProductSchema.safeParse(valid).success).toBe(true);
  });

  it.each([
    ['cambiar el slug', { slug: 'otro' }],
    [
      'cambiar el stock de una variante existente',
      { existingVariants: [{ ...variant, initialStock: 99 }] },
    ],
    [
      'un SKU nuevo igual a uno existente',
      { newVariants: [{ ...newVariant, size: 'M' }] },
    ],
    [
      'un talle y color nuevos iguales a los existentes',
      { newVariants: [{ ...newVariant, sku: 'OTRO', color: 'NEGRO' }] },
    ],
    [
      'publicar sin ninguna variante activa',
      { existingVariants: [{ ...variant, isActive: false }] },
    ],
    ['la misma imagen dos veces', { images: [valid.images[0], valid.images[0]] }],
  ])('rechaza %s', (_case, overrides) => {
    expect(updateProductSchema.safeParse({ ...valid, ...overrides }).success).toBe(false);
  });

  it('permite desactivar todas las variantes de un producto pausado', () => {
    const input = {
      ...valid,
      isActive: false,
      existingVariants: [{ ...variant, isActive: false }],
    };
    expect(updateProductSchema.safeParse(input).success).toBe(true);
  });
});

describe('imageUploadSchema', () => {
  it('acepta los formatos permitidos hasta el tamaño máximo', () => {
    for (const contentType of ['image/jpeg', 'image/png', 'image/webp', 'image/avif']) {
      const result = imageUploadSchema.safeParse({ contentType, size: MAX_IMAGE_BYTES });
      expect(result.success).toBe(true);
    }
  });

  it.each([
    ['SVG (puede contener scripts)', { contentType: 'image/svg+xml', size: 100 }],
    ['un PDF', { contentType: 'application/pdf', size: 100 }],
    ['un archivo muy pesado', { contentType: 'image/png', size: MAX_IMAGE_BYTES + 1 }],
    ['un archivo vacío', { contentType: 'image/png', size: 0 }],
  ])('rechaza %s', (_case, input) => {
    expect(imageUploadSchema.safeParse(input).success).toBe(false);
  });
});
