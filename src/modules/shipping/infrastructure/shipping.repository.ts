import 'server-only';
import { asc, eq } from 'drizzle-orm';
import { db } from '@/lib/db';
import { shippingZones } from './schema';
import type { ShippingZone } from '../domain/types';

export class ShippingRepository {
  async getActiveZones(): Promise<ShippingZone[]> {
    return db
      .select({
        code: shippingZones.code,
        name: shippingZones.name,
        postalCodeFrom: shippingZones.postalCodeFrom,
        postalCodeTo: shippingZones.postalCodeTo,
        priceInCents: shippingZones.priceInCents,
        deliveryEstimate: shippingZones.deliveryEstimate,
      })
      .from(shippingZones)
      .where(eq(shippingZones.isActive, true))
      .orderBy(asc(shippingZones.postalCodeFrom));
  }
}
