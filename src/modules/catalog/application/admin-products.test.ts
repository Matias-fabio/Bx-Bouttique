import { describe, it, expect } from 'vitest';
import { createProductSchema, createProductVariantSchema } from '../domain/types';

describe('Catalog Admin Domain - createProductSchema & Variant Validation', () => {
  const validCategoryId = 'c1000000-0000-0000-0000-000000000001';

  const validVariant = {
    sku: 'REM-VINT-NEG-L',
    size: 'L',
    color: 'Negro',
    priceInCents: 2800000, // $28.000,00 ARS en centavos
    compareAtPriceInCents: 3200000,
    initialStock: 10,
    isActive: true,
  };

  it('valida una variante de producto correctamente', () => {
    const result = createProductVariantSchema.safeParse(validVariant);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.sku).toBe('REM-VINT-NEG-L');
      expect(result.data.priceInCents).toBe(2800000);
      expect(result.data.initialStock).toBe(10);
    }
  });

  it('rechaza una variante con precio menor o igual a cero', () => {
    const result = createProductVariantSchema.safeParse({
      ...validVariant,
      priceInCents: 0,
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.errors[0]?.message).toMatch(/mayor a 0/i);
    }
  });

  it('rechaza una variante con stock inicial negativo', () => {
    const result = createProductVariantSchema.safeParse({
      ...validVariant,
      initialStock: -5,
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.errors[0]?.message).toMatch(/no puede ser negativo/i);
    }
  });

  it('valida el alta completa de un producto con sus variantes e imágenes', () => {
    const result = createProductSchema.safeParse({
      title: 'Remera Acid Wash',
      slug: 'remera-acid-wash',
      categoryId: validCategoryId,
      description: 'Remera con proceso artesanal de acid wash.',
      isActive: true,
      variants: [
        validVariant,
        {
          sku: 'REM-VINT-NEG-XL',
          size: 'XL',
          color: 'Negro',
          priceInCents: 2800000,
          initialStock: 5,
          isActive: true,
        },
      ],
      images: [
        {
          url: 'https://images.unsplash.com/photo-test',
          altText: 'Remera Acid Wash Vista Frontal',
          sortOrder: 0,
        },
      ],
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.variants).toHaveLength(2);
      expect(result.data.images).toHaveLength(1);
    }
  });

  it('falla si el producto no tiene ninguna variante cargada', () => {
    const result = createProductSchema.safeParse({
      title: 'Gorra Urbana Vintage',
      slug: 'gorra-urbana-vintage',
      categoryId: validCategoryId,
      variants: [],
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.errors[0]?.message).toMatch(/al menos una variante/i);
    }
  });

  it('falla si el slug o el título tienen menos de 3 caracteres', () => {
    const result = createProductSchema.safeParse({
      title: 'AB',
      slug: 'ab',
      categoryId: validCategoryId,
      variants: [validVariant],
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      const messages = result.error.errors.map((e) => e.message);
      expect(messages.some((m) => m.includes('título'))).toBe(true);
      expect(messages.some((m) => m.includes('slug'))).toBe(true);
    }
  });

  it('falla si la categoría no es un UUID válido', () => {
    const result = createProductSchema.safeParse({
      title: 'Buzo Oversize Rustico',
      slug: 'buzo-oversize-rustico',
      categoryId: 'cat-invalida',
      variants: [validVariant],
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.errors[0]?.message).toMatch(/Categoría inválida/i);
    }
  });

  describe('reglas del alta completa', () => {
    const validProduct = {
      title: 'Remera Acid Wash',
      slug: 'remera-acid-wash',
      categoryId: validCategoryId,
      variants: [validVariant],
      images: [{ url: 'https://images.unsplash.com/photo-test', altText: 'Frente' }],
    };

    it('acepta el producto base', () => {
      expect(createProductSchema.safeParse(validProduct).success).toBe(true);
    });

    it.each([
      ['slug con espacios o barras', { slug: 'remera/acid wash' }],
      ['título más largo que la columna', { title: 'a'.repeat(201) }],
      ['sin imágenes', { images: [] }],
      [
        'dominio de imagen no permitido',
        { images: [{ url: 'https://example.com/a.jpg', altText: 'Frente' }] },
      ],
      ['campos no declarados', { isAdmin: true }],
      ['SKUs repetidos', { variants: [validVariant, { ...validVariant, size: 'M' }] }],
      [
        'talle y color repetidos',
        {
          variants: [validVariant, { ...validVariant, sku: 'OTRO-SKU', color: 'negro' }],
        },
      ],
      [
        'precio anterior menor al de venta',
        { variants: [{ ...validVariant, compareAtPriceInCents: 100 }] },
      ],
      [
        'precio que desborda el entero de PostgreSQL',
        { variants: [{ ...validVariant, priceInCents: 3_000_000_000 }] },
      ],
    ])('rechaza %s', (_case, overrides) => {
      const result = createProductSchema.safeParse({ ...validProduct, ...overrides });
      expect(result.success).toBe(false);
    });
  });
});
