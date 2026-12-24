import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Category } from "@/types/category";
import type {
  GetProductsByCategoryParams,
  PaginatedCategoryProductsResponse,
  Product,
} from "@/types/product";
import { getCategoryBySlug } from "@/services/category.service";
import { getProductsByCategory, getProductsBySubcategory } from "@/services/product.service";
import { getSubcategories } from "@/services/subcategory.service";
import CatalogWithFilters from "@/components/catalog/CatalogWithFilters";
import CategoryHeaderNav from "@/components/layout/category-header-nav";
import { resolveImageUrl } from "@/lib/image-url";
import {
  getSingleSearchParam,
  hasActiveCatalogFilters,
  parseListSearchParam,
  parseOptionalNumberParam,
  parsePositiveIntParam,
} from "@/lib/catalog-query";

type PageParams = { slug: string };
type PageSearchParams = Record<string, string | string[] | undefined>;



export default async function CategoryPage({
  params,
  searchParams,
}: {
  params: Promise<PageParams> | PageParams;
  searchParams?: Promise<PageSearchParams> | PageSearchParams;
}) {
  const resolvedParams = await Promise.resolve(params);
  const resolvedSearchParams = (await Promise.resolve(searchParams)) ?? {};
  const { slug } = resolvedParams;

  let category: Category;
  try {
    category = await getCategoryBySlug(slug, { cache: "no-store" });
  } catch {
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
    catalogData = await getProductsByCategory(category.id, queryParams, {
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

  let recommendedProducts: Product[] = [];
  try {
    const linkedSubcategories = await getSubcategories(
      { categoryId: category.id },
      { cache: "no-store" },
    );
    if (linkedSubcategories.length > 0) {
      const results = await Promise.allSettled(
        linkedSubcategories.map((sub) =>
          getProductsBySubcategory(
            sub.id,
            { page: 1, limit: 8 },
            { cache: "no-store" },
          ),
        ),
      );

      const productLists = results
        .filter(
          (result): result is PromiseFulfilledResult<PaginatedCategoryProductsResponse> =>
            result.status === "fulfilled",
        )
        .map((result) => result.value.products ?? []);

      const seen = new Set<number>();
      let addedInRound = true;
      let index = 0;
      while (recommendedProducts.length < 12 && addedInRound) {
        addedInRound = false;
        for (const list of productLists) {
          const product = list[index];
          if (!product) continue;
          addedInRound = true;
          if (seen.has(product.id)) continue;
          seen.add(product.id);
          recommendedProducts.push(product);
          if (recommendedProducts.length >= 12) break;
        }
        index += 1;
      }
    }
  } catch {
    recommendedProducts = [];
  }

  const cmsBaseUrl = process.env.NEXT_PUBLIC_CMS_URL ?? process.env.CMS_URL ?? "";
  const categoryHeaderImageUrl = resolveImageUrl(
    category.headerImageUrl ?? category.imageUrl,
    cmsBaseUrl,
  );

  const filtersActive = hasActiveCatalogFilters(queryParams) || (queryParams.sort && queryParams.sort !== "popular");
  const noProductsInCategory =
    catalogData.total === 0 &&
    !filtersActive &&
    catalogData.meta.availableTags.length === 0 &&
    !catalogData.meta.priceBounds.hasValidPrices;

  const productCount = catalogData.total;
  const productCountLabel = `${productCount} ${productCount === 1 ? "producto" : "productos"}`;
  const searchValue = queryParams.q ?? "";

  return (
    <div className="min-h-screen bg-white text-gray-900">
      <CategoryHeaderNav />

      <section className="relative bg-[#1f1a17]">
        <div className="absolute inset-0 overflow-hidden">
          {categoryHeaderImageUrl ? (
            <Image
              src={categoryHeaderImageUrl}
              alt={category.name}
              fill
              priority
              unoptimized
              className="object-cover object-center"
              sizes="100vw"
            />
          ) : (
            <div className="h-full w-full bg-[radial-gradient(ellipse_at_top,_#6b5c52_0%,_#2a2522_45%,_#141210_100%)]" />
          )}
          <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/45 to-black/20" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-transparent" />
        </div>

        <div className="relative mx-auto flex min-h-[210px] w-full max-w-[1600px] flex-col justify-end px-5 pb-8 pt-10 sm:min-h-[220px] sm:px-6 sm:pb-16 sm:pt-14 lg:min-h-[240px] lg:px-10 lg:pb-20">
          <p className="mb-3 text-[11px] font-medium uppercase tracking-[0.2em] text-white/70 sm:mb-4 sm:text-[12px]">
            Colección San Pablo
          </p>
          <h1 className="max-w-[980px] text-[34px] font-semibold leading-[0.96] tracking-[-0.03em] text-white sm:text-[60px] lg:text-[88px]">
            {category.name}
          </h1>
          {category.description ? (
            <p className="mt-3 max-w-[680px] overflow-hidden text-[14px] leading-6 text-white/80 [display:-webkit-box] [-webkit-box-orient:vertical] [-webkit-line-clamp:2] sm:mt-5 sm:text-[18px] sm:leading-8">
              {category.description}
            </p>
          ) : (
            <p className="mt-3 max-w-[680px] overflow-hidden text-[14px] leading-6 text-white/75 [display:-webkit-box] [-webkit-box-orient:vertical] [-webkit-line-clamp:2] sm:mt-5 sm:text-[18px] sm:leading-8">
              Una selección editorial para acompañar la lectura, la fe y la búsqueda interior.
            </p>
          )}
        </div>

        <div className="relative mx-auto w-full max-w-[1600px] px-4 sm:px-6 lg:px-10">
          <div className="rounded-t-[24px] border border-black/5 border-b-0 bg-white px-4 py-4 shadow-[0_-6px_20px_rgba(0,0,0,0.04)] sm:rounded-t-[28px] sm:px-7 sm:py-5 sm:shadow-[0_-10px_30px_rgba(0,0,0,0.06)] lg:px-8">
            <div className="flex items-center justify-between gap-3">
              <p className="text-[20px] font-semibold tracking-[-0.02em] text-gray-950 sm:text-[28px]">
                {category.name}
              </p>
              <p className="shrink-0 text-[12px] text-gray-500 sm:text-sm">{productCountLabel}</p>
            </div>
          </div>
        </div>
      </section>

      <main className="mx-auto w-full max-w-[1600px] px-4 pb-10 pt-1 sm:px-6 lg:px-10 lg:pb-14">
        <div className="border-x border-black/5 bg-white px-3 py-3 sm:px-4">
          <form action={`/categorias/${category.slug}`} method="get" className="w-full">
            <label htmlFor="category-search" className="sr-only">
              Buscar en esta categoría
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-gray-400">
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
                  <path d="M11 11a6 6 0 1 0 0-.01L11 11Zm0 0 4.2 4.2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
              <input
                id="category-search"
                name="q"
                defaultValue={searchValue}
                placeholder="Buscar en esta categoría"
                className="h-11 sm:h-12 w-full rounded-full border border-gray-200 bg-white pl-11 pr-4 text-[14px] sm:text-[15px] text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-gray-400 focus:bg-white"
              />
            </div>
          </form>
        </div>

        {noProductsInCategory ? (
          <div className="rounded-b-[24px]  bg-white px-6 py-14 text-center sm:py-16">
            <p className="text-base sm:text-lg text-gray-500">No hay productos disponibles en esta categoría.</p>
          </div>
        ) : (
          <div className="rounded-b-[24px]  bg-white px-3 pb-3 pt-1 sm:px-4 sm:pb-4">
            <CatalogWithFilters
              products={catalogData.products}
              categoryName={category.name}
              cmsBaseUrl={cmsBaseUrl}
              total={catalogData.total}
              totalPages={catalogData.totalPages}
              page={catalogData.page}
              limit={catalogData.limit}
              priceBounds={catalogData.meta.priceBounds}
              availableTags={catalogData.meta.availableTags}
              recommendedProducts={recommendedProducts}
            />
          </div>
        )}
      </main>
    </div>
  );
}
