import { z } from 'zod';
import { isAllowedImageUrl } from '@/lib/images/allowed-hosts';
import type { DomainError } from '@/lib/result';

export interface Category {
  id: string;
  slug: string;
  name: string;
  sortOrder: number;
  isActive: boolean;
}

export interface ProductImage {
  id: string;
  productId: string;
  variantId: string | null;
  url: string;
  altText: string;
  sortOrder: number;
}

export interface ProductVariant {
  id: string;
  productId: string;
  sku: string;
  size: string;
  color: string;
  priceInCents: number;
  compareAtPriceInCents: number | null;
  isActive: boolean;
}

export interface ProductDetail {
  id: string;
  slug: string;
  title: string;
  description: string;
  isActive: boolean;
  category: Category;
  variants: ProductVariant[];
  images: ProductImage[];
}

export interface CatalogItem {
  id: string;
  slug: string;
  title: string;
  categoryName: string;
  categorySlug: string;
  primaryImageUrl: string;
  primaryImageAlt: string;
  minPriceInCents: number;
  maxPriceInCents: number;
  compareAtPriceInCents: number | null;
  availableSizes: string[];
  availableColors: string[];
  hasDiscount: boolean;
}

// ---------------------------------------------------------------------------
// Funciones puras de dominio para variantes y disponibilidad
// ---------------------------------------------------------------------------

/**
 * Busca la variante activa que coincide exactamente con talle y color.
 */
export function findMatchingVariant(
  variants: ProductVariant[],
  size: string,
  color: string
): ProductVariant | undefined {
  return variants.find(
    (v) =>
      v.isActive &&
      v.size.toLowerCase() === size.toLowerCase() &&
      v.color.toLowerCase() === color.toLowerCase()
  );
}

/**
 * Obtiene los talles disponibles para un color seleccionado.
 */
export function getAvailableSizesForColor(
  variants: ProductVariant[],
  selectedColor: string
): string[] {
  const matching = variants.filter(
    (v) => v.isActive && v.color.toLowerCase() === selectedColor.toLowerCase()
  );
  return Array.from(new Set(matching.map((v) => v.size)));
}

/**
 * Obtiene los colores disponibles para un talle seleccionado.
 */
export function getAvailableColorsForSize(
  variants: ProductVariant[],
  selectedSize: string
): string[] {
  const matching = variants.filter(
    (v) => v.isActive && v.size.toLowerCase() === selectedSize.toLowerCase()
  );
  return Array.from(new Set(matching.map((v) => v.color)));
}

/**
 * Verifica si una combinación de talle y color existe y está activa.
 */
export function isCombinationAvailable(
  variants: ProductVariant[],
  size: string,
  color: string
): boolean {
  return variants.some(
    (v) =>
      v.isActive &&
      v.size.toLowerCase() === size.toLowerCase() &&
      v.color.toLowerCase() === color.toLowerCase()
  );
}

/**
 * Calcula el resumen de catálogo (precios, rangos, imágenes) a partir de un producto y sus relaciones.
 */
export function buildCatalogItem(product: {
  id: string;
  slug: string;
  title: string;
  category: Category;
  variants: ProductVariant[];
  images: ProductImage[];
}): CatalogItem {
  const activeVariants = product.variants.filter((v) => v.isActive);

  const prices = activeVariants.map((v) => v.priceInCents);
  const minPrice = prices.length > 0 ? Math.min(...prices) : 0;
  const maxPrice = prices.length > 0 ? Math.max(...prices) : 0;

  const comparePrices = activeVariants
    .map((v) => v.compareAtPriceInCents)
    .filter((p): p is number => typeof p === 'number' && p > 0);
  const compareAtPrice = comparePrices.length > 0 ? Math.max(...comparePrices) : null;

  const sortedImages = [...product.images].sort((a, b) => a.sortOrder - b.sortOrder);
  const primary = sortedImages[0];

  const uniqueSizes = Array.from(new Set(activeVariants.map((v) => v.size)));
  const uniqueColors = Array.from(new Set(activeVariants.map((v) => v.color)));

  return {
    id: product.id,
    slug: product.slug,
    title: product.title,
    categoryName: product.category.name,
    categorySlug: product.category.slug,
    primaryImageUrl: primary?.url ?? '/images/placeholder.svg',
    primaryImageAlt: primary?.altText ?? product.title,
    minPriceInCents: minPrice,
    maxPriceInCents: maxPrice,
    compareAtPriceInCents:
      compareAtPrice && compareAtPrice > minPrice ? compareAtPrice : null,
    availableSizes: uniqueSizes,
    availableColors: uniqueColors,
    hasDiscount: Boolean(compareAtPrice && compareAtPrice > minPrice),
  };
}

// ---------------------------------------------------------------------------
// Tipos y Esquemas para el Panel de Administración
// ---------------------------------------------------------------------------

/** Producto para el backoffice: incluye inactivos. El stock lo agrega el módulo admin. */
export interface CatalogAdminProduct extends ProductDetail {
  updatedAt: Date;
}

export interface AdminProductFilters {
  search?: string;
  categoryId?: string;
  status?: 'all' | 'active' | 'inactive';
}

export type CatalogError = DomainError<
  | 'VALIDATION'
  | 'DUPLICATE_SKU'
  | 'DUPLICATE_SLUG'
  | 'DUPLICATE_VARIANT'
  | 'CATEGORY_NOT_FOUND'
  | 'PRODUCT_NOT_FOUND'
  | 'UNEXPECTED'
>;

// Los máximos coinciden con las columnas de PostgreSQL: sin ellos el error llegaría desde la
// base. El precio tope ($20.000.000) entra en un entero de 32 bits expresado en centavos.
const MAX_PRICE_IN_CENTS = 2_000_000_000;

const priceInCentsSchema = z
  .number()
  .int()
  .positive('El precio debe ser mayor a 0')
  .max(MAX_PRICE_IN_CENTS, 'El precio no puede superar $20.000.000');

export const createProductVariantSchema = z
  .object({
    sku: z
      .string()
      .trim()
      .min(3, 'El SKU debe tener al menos 3 caracteres')
      .max(50, 'El SKU no puede superar 50 caracteres'),
    size: z
      .string()
      .trim()
      .min(1, 'El talle es requerido')
      .max(20, 'El talle no puede superar 20 caracteres'),
    color: z
      .string()
      .trim()
      .min(1, 'El color es requerido')
      .max(50, 'El color no puede superar 50 caracteres'),
    priceInCents: priceInCentsSchema,
    compareAtPriceInCents: priceInCentsSchema.nullable().optional(),
    initialStock: z
      .number()
      .int()
      .min(0, 'El stock no puede ser negativo')
      .max(100_000, 'El stock inicial no puede superar 100.000 unidades')
      .default(0),
    isActive: z.boolean().default(true),
  })
  .strict()
  .refine((v) => !v.compareAtPriceInCents || v.compareAtPriceInCents > v.priceInCents, {
    message: 'El precio anterior debe ser mayor al precio de venta',
    path: ['compareAtPriceInCents'],
  });

function hasDuplicates(values: string[]): boolean {
  return new Set(values.map((v) => v.toLowerCase())).size !== values.length;
}

export const createProductSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(3, 'El título debe tener al menos 3 caracteres')
      .max(200, 'El título no puede superar 200 caracteres'),
    slug: z
      .string()
      .trim()
      .min(3, 'El slug debe tener al menos 3 caracteres')
      .max(150, 'El slug no puede superar 150 caracteres')
      .regex(
        /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
        'El slug solo admite minúsculas, números y guiones'
      ),
    categoryId: z.string().uuid('Categoría inválida'),
    description: z.string().trim().default(''),
    isActive: z.boolean().default(true),
    variants: z
      .array(createProductVariantSchema)
      .min(1, 'Debés agregar al menos una variante de talle/color')
      .refine((list) => !hasDuplicates(list.map((v) => v.sku)), 'Hay SKUs repetidos')
      .refine(
        (list) => !hasDuplicates(list.map((v) => JSON.stringify([v.size, v.color]))),
        'Hay variantes repetidas con el mismo talle y color'
      ),
    images: z
      .array(
        z
          .object({
            url: z
              .string()
              .trim()
              .url('URL de imagen inválida')
              .refine(
                isAllowedImageUrl,
                'La imagen debe estar alojada en Supabase Storage o images.unsplash.com'
              ),
            altText: z
              .string()
              .trim()
              .min(1, 'Texto alternativo requerido')
              .max(200, 'El texto alternativo no puede superar 200 caracteres'),
            sortOrder: z.number().int().default(0),
          })
          .strict()
      )
      .min(1, 'Debés cargar al menos una imagen'),
  })
  .strict();

export type CreateProductInput = z.infer<typeof createProductSchema>;

export const setProductStatusSchema = z
  .object({
    productId: z.string().uuid('ID de producto inválido'),
    isActive: z.boolean(),
  })
  .strict();
