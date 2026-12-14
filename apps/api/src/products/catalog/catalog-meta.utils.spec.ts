import { buildCatalogFiltersMeta } from "./catalog-meta.utils";

describe("catalog-meta.utils", () => {
  it("normaliza metadatos con precios válidos y tags/keywords únicos", () => {
    const meta = buildCatalogFiltersMeta(
      { _count: { _all: 3 }, _min: { price: 1000 }, _max: { price: 9000 } },
      [
        { tags: ["Fe", "Oración"], keywords: ["biblia", "Fe"] },
        { tags: ["  ", "oración"], keywords: ["Familia"] },
      ],
    );

    expect(meta).toEqual({
      priceBounds: { min: 0, max: 9000, hasValidPrices: true, allSame: false },
      availableTags: ["biblia", "Familia", "Fe", "Oración"],
    });
  });

  it("retorna bounds vacíos cuando no hay precios válidos", () => {
    const meta = buildCatalogFiltersMeta(
      { _count: { _all: 0 }, _min: { price: null }, _max: { price: null } },
      [],
    );

    expect(meta).toEqual({
      priceBounds: { min: 0, max: 0, hasValidPrices: false, allSame: false },
      availableTags: [],
    });
  });
});
