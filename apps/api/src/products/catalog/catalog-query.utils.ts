import { Prisma } from "@prisma/client";
import type { CategoryProductSort, FindByCategoryQuery } from "../products.service";

export interface CatalogPagination {
  page: number;
  limit: number;
  skip: number;
}

export function normalizeCatalogPagination(query: FindByCategoryQuery = {}): CatalogPagination {
  const page = Number.isFinite(query.page) && (query.page ?? 0) > 0 ? Math.floor(query.page!) : 1;
  const rawLimit = Number.isFinite(query.limit) && (query.limit ?? 0) > 0 ? Math.floor(query.limit!) : 12;
  const limit = Math.min(Math.max(rawLimit, 1), 100);
  return { page, limit, skip: (page - 1) * limit };
}

export function resolveCatalogSort(
  sort?: CategoryProductSort,
): Prisma.ProductOrderByWithRelationInput {
  switch (sort) {
    case "price-asc":
      return { price: "asc" };
    case "price-desc":
      return { price: "desc" };
    case "name-asc":
      return { title: "asc" };
    case "newest":
    case "popular":
    default:
      return { createdAt: "desc" };
  }
}

export function buildCatalogWhere(
  baseWhere: Prisma.ProductWhereInput,
  query: FindByCategoryQuery = {},
): Prisma.ProductWhereInput {
  const andConditions: Prisma.ProductWhereInput[] = [];

  const search = query.search?.trim();
  if (search) {
    andConditions.push({
      OR: [
        { title: { contains: search, mode: "insensitive" } },
        { isbn: { contains: search, mode: "insensitive" } },
      ],
    });
  }

  const hasMin = typeof query.minPrice === "number" && Number.isFinite(query.minPrice);
  const hasMax = typeof query.maxPrice === "number" && Number.isFinite(query.maxPrice);
  if (hasMin || hasMax) {
    const priceFilter: Prisma.IntFilter = {};
    if (hasMin) priceFilter.gte = query.minPrice as number;
    if (hasMax) priceFilter.lte = query.maxPrice as number;
    andConditions.push({ price: priceFilter });
  }

  const tags = (query.tags ?? []).map((t) => t.trim()).filter(Boolean);
  if (tags.length > 0) {
    andConditions.push({
      OR: [{ tags: { some: { name: { in: tags } } } }, { keywords: { hasSome: tags } }],
    });
  }

  const features = (query.features ?? []).map((f) => f.trim()).filter(Boolean);
  if (features.includes("new")) {
    andConditions.push({ isNew: true });
  }

  return andConditions.length > 0 ? { AND: [baseWhere, ...andConditions] } : baseWhere;
}
