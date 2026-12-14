import { buildCatalogWhere, normalizeCatalogPagination, resolveCatalogSort } from "./catalog-query.utils";

describe("catalog-query.utils", () => {
  describe("normalizeCatalogPagination", () => {
    it("usa defaults cuando no hay valores válidos", () => {
      expect(normalizeCatalogPagination({})).toEqual({ page: 1, limit: 12, skip: 0 });
    });

    it("normaliza page/limit y calcula skip", () => {
      expect(normalizeCatalogPagination({ page: 2, limit: 10 })).toEqual({ page: 2, limit: 10, skip: 10 });
    });

    it("aplica límites y descarta valores inválidos", () => {
      expect(normalizeCatalogPagination({ page: -1, limit: 999 })).toEqual({ page: 1, limit: 100, skip: 0 });
      expect(normalizeCatalogPagination({ page: 1.9, limit: 0 })).toEqual({ page: 1, limit: 12, skip: 0 });
    });
  });

  describe("resolveCatalogSort", () => {
    it("mapea sorts soportados", () => {
      expect(resolveCatalogSort("price-asc")).toEqual({ price: "asc" });
      expect(resolveCatalogSort("price-desc")).toEqual({ price: "desc" });
      expect(resolveCatalogSort("name-asc")).toEqual({ title: "asc" });
      expect(resolveCatalogSort("newest")).toEqual({ createdAt: "desc" });
    });

    it("usa default para popular/desconocido", () => {
      expect(resolveCatalogSort("popular")).toEqual({ createdAt: "desc" });
      expect(resolveCatalogSort(undefined)).toEqual({ createdAt: "desc" });
    });
  });

  describe("buildCatalogWhere", () => {
    const baseWhere = { status: "published", visible: true } as const;

    it("devuelve baseWhere cuando no hay filtros", () => {
      expect(buildCatalogWhere(baseWhere, {})).toEqual(baseWhere);
    });

    it("agrega búsqueda por título/isbn (trim)", () => {
      expect(buildCatalogWhere(baseWhere, { search: "  Biblia  " })).toEqual({
        AND: [
          baseWhere,
          { OR: [{ title: { contains: "Biblia", mode: "insensitive" } }, { isbn: { contains: "Biblia", mode: "insensitive" } }] },
        ],
      });
    });

    it("agrega rango de precio y tags/keywords y feature new", () => {
      expect(
        buildCatalogWhere(baseWhere, {
          minPrice: 1000,
          maxPrice: 5000,
          tags: [" Fe ", "", "Oracion"],
          features: ["new", "other"],
        }),
      ).toEqual({
        AND: [
          baseWhere,
          { price: { gte: 1000, lte: 5000 } },
          { OR: [{ tags: { some: { name: { in: ["Fe", "Oracion"] } } } }, { keywords: { hasSome: ["Fe", "Oracion"] } }] },
          { isNew: true },
        ],
      });
    });
  });
});
