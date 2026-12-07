import type { CatalogObject } from 'square';

export type BookableService = {
  variationId: string;
  serviceName: string;
  variationName: string;
  durationMinutes: number;
  version: string | undefined;
  price: number;
};

/**
 * Square catalog variations that can be booked as appointments: items of
 * type APPOINTMENTS_SERVICE whose variation has a duration and is not turned
 * off for booking. Used by the calendar and the booking dialog so both
 * offer the same services.
 */
export function bookableServices(
  catalogItems: CatalogObject[] | undefined,
): BookableService[] {
  return (catalogItems ?? []).flatMap((item) => {
    if (
      item.type !== 'ITEM' ||
      item.itemData?.productType !== 'APPOINTMENTS_SERVICE'
    ) {
      return [];
    }
    const { name, variations } = item.itemData;
    const many = (variations?.length ?? 0) > 1;
    return (variations ?? []).flatMap((variation) => {
      if (
        variation.type !== 'ITEM_VARIATION' ||
        !variation.itemVariationData?.serviceDuration ||
        variation.itemVariationData.availableForBooking === false
      ) {
        return [];
      }
      const data = variation.itemVariationData;
      return [
        {
          variationId: variation.id || '',
          serviceName: name || '',
          variationName: many ? data.name || '' : '',
          durationMinutes: Math.round(Number(data.serviceDuration) / 60_000),
          version: variation.version?.toString(),
          price: Number(data.priceMoney?.amount ?? 0),
        },
      ];
    });
  });
}
