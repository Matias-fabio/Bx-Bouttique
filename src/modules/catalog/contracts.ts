import 'server-only';
import type { DbTransaction } from '@/lib/db/transaction';
import { AdminProductsService } from './application/admin-products.service';
import {
  GetCatalogUseCase,
  type CatalogResult,
} from './application/get-catalog.use-case';
import { GetProductBySlugUseCase } from './application/get-product-by-slug.use-case';
import { catalogRepository } from './infrastructure/catalog.repository';
import type { AdminProductFilters, CreateProductInput } from './domain/types';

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
} from './domain/types';

export {
  findMatchingVariant,
  getAvailableSizesForColor,
  getAvailableColorsForSize,
  isCombinationAvailable,
  createProductSchema,
  setProductStatusSchema,
} from './domain/types';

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

export async function getCategories() {
  return catalogRepository.getCategories();
}

// ---------------------------------------------------------------------------
// Operaciones de Administración (las orquesta el módulo admin)
// ---------------------------------------------------------------------------
export async function getAdminCatalogProducts(filters?: AdminProductFilters) {
  return adminProductsService.getProductsList(filters);
}

/** Participa de la transacción de quien llama. Los errores se traducen con toCreateProductError. */
export async function insertProduct(tx: DbTransaction, input: CreateProductInput) {
  return adminProductsService.createProduct(tx, input);
}

export { toCreateProductError } from './application/admin-products.service';

export async function setAdminProductStatus(productId: string, isActive: boolean) {
  return adminProductsService.setProductStatus(productId, isActive);
}
