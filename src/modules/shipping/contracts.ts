import 'server-only';
import { QuoteShippingUseCase } from './application/quote-shipping.use-case';
import { ShippingRepository } from './infrastructure/shipping.repository';
import type { ShippingSelection } from './domain/types';

export {
  shippingSelectionSchema,
  type ShippingError,
  type ShippingQuote,
  type ShippingSelection,
} from './domain/types';

const quoteShippingUseCase = new QuoteShippingUseCase(new ShippingRepository());

export async function quoteShipping(selection: ShippingSelection) {
  return quoteShippingUseCase.execute(selection);
}
