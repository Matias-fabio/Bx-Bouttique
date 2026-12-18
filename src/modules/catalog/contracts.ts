import 'server-only';
import type { DbTransaction } from '@/lib/db/transaction';
import { AdminProductsService } from './application/admin-products.service';
import {
  GetCatalogUseCase,
  type CatalogResult,
} from './application/get-catalog.use-case';
import { GetProductBySlugUseCase } from './application/get-product-by-slug.use-case';
import { catalogRepository } from './infrastructure/catalog.repository';
import { productImageStorage } from './infrastructure/product-image.storage';
import type { ImageUploadInput } from './domain/images';
import type {
  AdminProductFilters,
  CreateProductInput,
  UpdateProductInput,
} from './domain/types';

// Exportación de tipos y contratos públicos hacia otros módulos y capa web
export type {
  Category,
  CatalogItem,
  ProductDetail,
  ProductVariant,
  ProductImage,
  CatalogAdminProduct,
  AdminProductFilters,
  CatalogError,
  CreateProductInput,
  UpdateProductInput,
  VariantForCart,
} from './domain/types';

export {
  findMatchingVariant,
  getAvailableSizesForColor,
  getAvailableColorsForSize,
  isCombinationAvailable,
  createProductSchema,
  updateProductSchema,
  setProductStatusSchema,
} from './domain/types';

export { imageUploadSchema, type ImageUploadTicket } from './domain/images';

export type { CatalogResult };

// Casos de uso instanciados para consumo directo
const getCatalogUseCase = new GetCatalogUseCase(catalogRepository);
const getProductBySlugUseCase = new GetProductBySlugUseCase(catalogRepository);
const adminProductsService = new AdminProductsService();

export async function getCatalog(categorySlug?: string): Promise<CatalogResult> {
  return getCatalogUseCase.execute(categorySlug);
}

export async function getProductBySlug(slug: string) {
  return getProductBySlugUseCase.execute(slug);
}

/** Caché: dinámica. Precios y disponibilidad siempre al momento. */
export async function getVariantsForCart(variantIds: string[]) {
  return catalogRepository.getVariantsForCart(variantIds);
}

export async function getCategories() {
  return catalogRepository.getCategories();
}

// ---------------------------------------------------------------------------
// Operaciones de Administración (las orquesta el módulo admin)
// ---------------------------------------------------------------------------
export async function getAdminCatalogProducts(filters?: AdminProductFilters) {
  return adminProductsService.getProductsList(filters);
}

export async function getAdminCatalogProduct(productId: string) {
  return adminProductsService.getProductById(productId);
}

/** Participa de la transacción de quien llama. Los errores se traducen con toSaveProductError. */
export async function insertProduct(tx: DbTransaction, input: CreateProductInput) {
  return adminProductsService.createProduct(tx, input);
}

/** Igual que insertProduct: corre dentro de la transacción de quien llama. */
export async function updateProduct(tx: DbTransaction, input: UpdateProductInput) {
  return adminProductsService.updateProduct(tx, input);
}

/** Borra de Storage las imágenes que ya no usa ningún producto. Llamar después del commit. */
export async function deleteUnusedProductImages(urls: string[]) {
  const unused = await adminProductsService.findUnusedImageUrls(urls);
  await productImageStorage.deleteByUrls(unused);
}

export async function createProductImageUpload(input: ImageUploadInput) {
  return productImageStorage.createUpload(input);
}

export { toSaveProductError } from './application/admin-products.service';

export async function setAdminProductStatus(productId: string, isActive: boolean) {
  return adminProductsService.setProductStatus(productId, isActive);
}
