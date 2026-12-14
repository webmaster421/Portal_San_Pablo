import type { CategoryProductsMeta } from "../products.service";

interface PriceAggregateLike {
  _count: { _all: number };
  _min: { price: number | null };
  _max: { price: number | null };
}

interface TagRowLike {
  tags?: unknown[] | null;
  keywords?: unknown[] | null;
}

export function buildCatalogFiltersMeta(
  priceAgg: PriceAggregateLike,
  tagRows: TagRowLike[],
): CategoryProductsMeta {
  const count = priceAgg._count._all ?? 0;
  const minPrice = priceAgg._min.price;
  const maxPrice = priceAgg._max.price;
  const hasValidPrices = count > 0 && minPrice !== null && maxPrice !== null;
  const boundsMin = 0;
  const boundsMax = hasValidPrices ? (maxPrice as number) : 0;

  const seen = new Set<string>();
  const availableTags: string[] = [];
  for (const row of tagRows) {
    const values = [...(row.tags ?? []), ...(row.keywords ?? [])];
    for (const value of values) {
      if (typeof value !== "string") continue;
      const trimmed = value.trim();
      if (!trimmed) continue;
      const key = trimmed.toLocaleLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      availableTags.push(trimmed);
    }
  }
  availableTags.sort((a, b) => a.localeCompare(b, "es", { sensitivity: "base" }));

  return {
    priceBounds: {
      min: boundsMin,
      max: boundsMax,
      hasValidPrices,
      allSame: hasValidPrices ? boundsMax === 0 : false,
    },
    availableTags,
  };
}
