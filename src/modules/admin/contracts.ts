import 'server-only';
import { loginSchema, mfaVerifySchema } from './domain/types';

export * from './domain/types';
export { evaluateAdminAccess, hasAdminRole, type AdminAccess } from './domain/access';
export { requireAdmin } from './application/require-admin';
export {
  createProductWithStock,
  listProductsWithStock,
} from './application/products-with-stock.service';

export function validateLoginInput(input: unknown) {
  return loginSchema.safeParse(input);
}

export function validateMfaVerifyInput(input: unknown) {
  return mfaVerifySchema.safeParse(input);
}
