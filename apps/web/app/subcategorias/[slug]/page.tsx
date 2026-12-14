import Link from "next/link";
import { notFound } from "next/navigation";
import CatalogWithFilters from "@/components/catalog/CatalogWithFilters";
import { getSubcategoryBySlug } from "@/services/subcategory.service";
import { getProductsByCategory, getProductsBySubcategory } from "@/services/product.service";
import type { Subcategory } from "@/types/subcategory";
import type {
  GetProductsByCategoryParams,
  PaginatedCategoryProductsResponse,
  Product,
} from "@/types/product";
import {
  getSingleSearchParam,
  hasActiveCatalogFilters,
  parseListSearchParam,
  parseOptionalNumberParam,
  parsePositiveIntParam,
} from "@/lib/catalog-query";

type PageParams = { slug: string };
type PageSearchParams = Record<string, string | string[] | undefined>;

export default async function SubcategoryPage({
  params,
  searchParams,
}: {
  params: Promise<PageParams> | PageParams;
  searchParams?: Promise<PageSearchParams> | PageSearchParams;
}) {
  const resolvedParams = await Promise.resolve(params);
  const resolvedSearchParams = (await Promise.resolve(searchParams)) ?? {};
  const { slug } = resolvedParams;

  let subcategory: Subcategory | null = null;
  try {
    subcategory = await getSubcategoryBySlug(slug, { cache: "no-store" });
  } catch {
    notFound();
  }

  if (!subcategory) {
    notFound();
  }

  const sortRaw = getSingleSearchParam(resolvedSearchParams.sort);
  const allowedSorts = new Set(["popular", "newest", "price-asc", "price-desc", "name-asc"]);
  const sort = allowedSorts.has(sortRaw ?? "")
    ? (sortRaw as GetProductsByCategoryParams["sort"])
    : "popular";

  const queryParams: GetProductsByCategoryParams = {
    page: parsePositiveIntParam(getSingleSearchParam(resolvedSearchParams.page), 1),
    limit: 12,
    sort,
    q: getSingleSearchParam(resolvedSearchParams.q)?.trim() || undefined,
    minPrice: parseOptionalNumberParam(getSingleSearchParam(resolvedSearchParams.minPrice)),
    maxPrice: parseOptionalNumberParam(getSingleSearchParam(resolvedSearchParams.maxPrice)),
    tags: parseListSearchParam(resolvedSearchParams.tags),
    features: parseListSearchParam(resolvedSearchParams.features),
  };

  let catalogData: PaginatedCategoryProductsResponse;
  try {
    catalogData = await getProductsBySubcategory(subcategory.id, queryParams, {
      cache: "no-store",
    });
  } catch {
    catalogData = {
      products: [],
      total: 0,
      totalPages: 0,
      page: queryParams.page ?? 1,
      limit: 12,
      meta: {
        priceBounds: { min: 0, max: 0, hasValidPrices: false, allSame: false },
        availableTags: [],
      },
    };
  }

  // "También te puede interesar": en la subcategoría, mostrar productos de la
  // categoría principal enlazada (viceversa del caso categoría -> subcategorías).
  let recommendedProducts: Product[] = [];
  try {
    if (subcategory.categoryId) {
      const categoryProducts = await getProductsByCategory(
        subcategory.categoryId,
        { page: 1, limit: 12 },
        { cache: "no-store" },
      );
      recommendedProducts = categoryProducts.products ?? [];
    }
  } catch {
    recommendedProducts = [];
  }

  const cmsBaseUrl = process.env.NEXT_PUBLIC_CMS_URL ?? process.env.CMS_URL ?? "";

  const filtersActive = hasActiveCatalogFilters(queryParams) || (queryParams.sort && queryParams.sort !== "popular");
  const noProductsInSubcategory =
    catalogData.total === 0 &&
    !filtersActive &&
    catalogData.meta.availableTags.length === 0 &&
    !catalogData.meta.priceBounds.hasValidPrices;

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white border-b border-gray-200 px-6 py-4">
        <Link href="/" className="text-gray-600 hover:text-gray-900 font-medium">
          ← Volver al inicio
        </Link>
      </nav>

      <header className="bg-white border-b border-gray-200 px-6 py-6">
        <p className="text-sm text-gray-500 mb-1">
          Categoría principal:{" "}
          {subcategory.category?.slug ? (
            <Link
              href={`/categorias/${subcategory.category.slug}`}
              className="text-gray-700 hover:text-gray-900 underline-offset-2 hover:underline"
            >
              {subcategory.category.name ?? "Ver categoría"}
            </Link>
          ) : (
            <span className="text-gray-700">
              {subcategory.category?.name ?? "Sin categoría"}
            </span>
          )}
        </p>
        <h1 className="text-2xl font-bold text-gray-900">{subcategory.name}</h1>
        {subcategory.description ? (
          <p className="mt-2 text-gray-600 max-w-3xl">{subcategory.description}</p>
        ) : null}
      </header>

      <main className="w-full max-w-[1600px] mx-auto px-6 lg:px-10 py-8">
        {noProductsInSubcategory ? (
          <div className="text-center py-16">
            <p className="text-gray-500 text-lg">
              No hay productos disponibles en esta subcategoría.
            </p>
          </div>
        ) : (
          <CatalogWithFilters
            products={catalogData.products}
            categoryName={subcategory.name}
            cmsBaseUrl={cmsBaseUrl}
            total={catalogData.total}
            totalPages={catalogData.totalPages}
            page={catalogData.page}
            limit={catalogData.limit}
            priceBounds={catalogData.meta.priceBounds}
            availableTags={catalogData.meta.availableTags}
            recommendedProducts={recommendedProducts}
          />
        )}
      </main>
    </div>
  );
}
