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

type PageParams = { slug: string };
type PageSearchParams = Record<string, string | string[] | undefined>;

function getSingle(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) return value[0];
  return value;
}

function parsePositiveInt(value: string | undefined, fallback: number): number {
  if (!value) return fallback;
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return fallback;
  return Math.floor(n);
}

function parseOptionalNumber(value: string | undefined): number | undefined {
  if (value == null || value === "") return undefined;
  const n = Number(value);
  return Number.isFinite(n) ? n : undefined;
}

function parseList(value: string | string[] | undefined): string[] {
  if (value == null) return [];
  const arr = Array.isArray(value) ? value : value.split(",");
  return arr.map((v) => v.trim()).filter(Boolean);
}

function hasActiveFilters(params: GetProductsByCategoryParams): boolean {
  return Boolean(
    (params.q && params.q.trim()) ||
      params.minPrice != null ||
      params.maxPrice != null ||
      (params.tags && params.tags.length > 0) ||
      (params.features && params.features.length > 0),
  );
}

function resolveImageUrl(
  imageUrl: string | { url?: string | null } | null | undefined,
  cmsBaseUrl: string,
): string | null {
  const raw =
    typeof imageUrl === "string"
      ? imageUrl
      : imageUrl && typeof imageUrl === "object" && "url" in imageUrl
        ? imageUrl.url
        : null;

  if (!raw || typeof raw !== "string") return null;
  const value = raw.trim();
  if (!value) return null;
  if (value.startsWith("http://") || value.startsWith("https://")) return value;
  return `${cmsBaseUrl}${value.startsWith("/") ? "" : "/"}${value}`;
}

function CategoryHeaderNav() {
  return (
    <header className="sticky top-0 z-30 border-b border-black/5 bg-white/95 backdrop-blur">
      <div className="mx-auto flex min-h-[76px] w-full max-w-[1600px] items-center justify-between gap-4 px-6 lg:px-10">
        <Link href="/" className="flex items-center gap-3 min-w-0">
          <div className="flex h-10 w-10 items-center justify-center rounded-full border border-gray-200 bg-[#faf8f6] text-[13px] font-semibold text-gray-800">
            SP
          </div>
          <div className="min-w-0 leading-tight">
            <p className="truncate text-[15px] font-semibold tracking-[-0.01em] text-gray-900 sm:text-[17px]">
              Librería San Pablo
            </p>
            <p className="hidden text-[11px] uppercase tracking-[0.06em] text-gray-500 sm:block">
              Libros y vida espiritual
            </p>
          </div>
        </Link>

        <nav className="hidden items-center gap-8 text-[14px] text-gray-700 lg:flex">
          {["Libros", "Biblias", "Regalos", "Comunidad"].map((item) => (
            <span key={item} className="cursor-default transition-colors hover:text-gray-950">
              {item}
            </span>
          ))}
        </nav>

        <div className="flex items-center gap-2 text-gray-700 sm:gap-3">
          <Link
            href="/#catalogo"
            aria-label="Buscar"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full transition-colors hover:bg-gray-100"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7">
              <path d="M11 11a6 6 0 1 0 0-.01L11 11Zm0 0 4.2 4.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </Link>
          <button
            type="button"
            aria-label="Carrito"
            className="relative inline-flex h-10 w-10 items-center justify-center rounded-full transition-colors hover:bg-gray-100"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7">
              <path d="M3 4h2l1.1 10.2a1 1 0 0 0 1 .9h8.7a1 1 0 0 0 1-.8L18 8H7" strokeLinecap="round" strokeLinejoin="round" />
              <circle cx="9" cy="18.5" r="1.2" />
              <circle cx="15.5" cy="18.5" r="1.2" />
            </svg>
            <span className="absolute right-1.5 top-1.5 min-w-[16px] rounded-full bg-[#B31217] px-1 text-center text-[10px] leading-4 text-white">
              0
            </span>
          </button>
          <button
            type="button"
            aria-label="Perfil"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full transition-colors hover:bg-gray-100"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7">
              <path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8a7 7 0 0 1 14 0" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>
      </div>
    </header>
  );
}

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

  const sortRaw = getSingle(resolvedSearchParams.sort);
  const allowedSorts = new Set(["popular", "newest", "price-asc", "price-desc", "name-asc"]);
  const sort = allowedSorts.has(sortRaw ?? "")
    ? (sortRaw as GetProductsByCategoryParams["sort"])
    : "popular";

  const queryParams: GetProductsByCategoryParams = {
    page: parsePositiveInt(getSingle(resolvedSearchParams.page), 1),
    limit: 12,
    sort,
    q: getSingle(resolvedSearchParams.q)?.trim() || undefined,
    minPrice: parseOptionalNumber(getSingle(resolvedSearchParams.minPrice)),
    maxPrice: parseOptionalNumber(getSingle(resolvedSearchParams.maxPrice)),
    tags: parseList(resolvedSearchParams.tags),
    features: parseList(resolvedSearchParams.features),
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
  const categoryImageUrl = resolveImageUrl(category.imageUrl, cmsBaseUrl);

  const filtersActive = hasActiveFilters(queryParams) || (queryParams.sort && queryParams.sort !== "popular");
  const noProductsInCategory =
    catalogData.total === 0 &&
    !filtersActive &&
    catalogData.meta.availableTags.length === 0 &&
    !catalogData.meta.priceBounds.hasValidPrices;

  const productCount = catalogData.total;
  const productCountLabel = `${productCount} ${productCount === 1 ? "producto" : "productos"}`;
  const searchValue = queryParams.q ?? "";

  return (
    <div className="min-h-screen bg-[#f7f6f3] text-gray-900">
      <CategoryHeaderNav />

      <section className="relative overflow-hidden bg-[#1f1a17]">
        <div className="absolute inset-0">
          {categoryImageUrl ? (
            <Image
              src={categoryImageUrl}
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
          <div className="absolute inset-0 bg-gradient-to-r from-black/72 via-black/45 to-black/20" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-transparent" />
        </div>

        <div className="relative mx-auto flex min-h-[260px] w-full max-w-[1600px] flex-col justify-end px-6 pb-16 pt-12 sm:min-h-[200px] sm:pb-20 sm:pt-14 lg:min-h-[220px] lg:px-10 lg:pb-24">
          <p className="mb-4 text-[12px] font-medium uppercase tracking-[0.22em] text-white/72">
            Colección San Pablo
          </p>
          <h1 className="max-w-[980px] text-[44px] font-semibold leading-[0.94] tracking-[-0.035em] text-white sm:text-[68px] lg:text-[92px]">
            {category.name}
          </h1>
          {category.description ? (
            <p className="mt-5 max-w-[680px] overflow-hidden text-[15px] leading-7 text-white/82 [display:-webkit-box] [-webkit-box-orient:vertical] [-webkit-line-clamp:2] sm:text-[18px] sm:leading-8">
              {category.description}
            </p>
          ) : (
            <p className="mt-5 max-w-[680px] overflow-hidden text-[15px] leading-7 text-white/78 [display:-webkit-box] [-webkit-box-orient:vertical] [-webkit-line-clamp:2] sm:text-[18px] sm:leading-8">
              Una selección editorial para acompañar la lectura, la fe y la búsqueda interior.
            </p>
          )}
        </div>

        <div className="relative mx-auto w-full max-w-[1600px] px-4 sm:px-6 lg:px-10">
          <div className="rounded-t-[28px] border border-black/5 border-b-0 bg-white px-5 py-5 shadow-[0_-10px_30px_rgba(0,0,0,0.06)] sm:px-7 sm:py-6 lg:px-8">
            <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
              <div className="min-w-0">
                <p className="text-[22px] font-semibold tracking-[-0.02em] text-gray-950 sm:text-[28px]">
                  {category.name}
                </p>
                <p className="mt-1 text-sm text-gray-500">{productCountLabel}</p>
              </div>

              <form action={`/categorias/${category.slug}`} method="get" className="w-full lg:max-w-[560px]">
                <div className="flex flex-col gap-3 sm:flex-row">
                  <label htmlFor="category-search" className="sr-only">
                    Buscar en esta categoría
                  </label>
                  <div className="relative min-w-0 flex-1">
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
                      className="h-12 w-full rounded-full border border-gray-200 bg-[#fbfaf8] pl-11 pr-4 text-[15px] text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-gray-400 focus:bg-white"
                    />
                  </div>
                  <button
                    type="submit"
                    className="inline-flex h-12 items-center justify-center rounded-full bg-[#111111] px-7 text-sm font-medium text-white transition-colors hover:bg-black"
                  >
                    Buscar
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      </section>

      <main className="mx-auto w-full max-w-[1600px] px-6 pb-10 pt-2 lg:px-10 lg:pb-14">
        {noProductsInCategory ? (
          <div className="rounded-b-[24px] border border-t-0 border-black/5 bg-white px-6 py-16 text-center shadow-[0_8px_24px_rgba(0,0,0,0.03)]">
            <p className="text-lg text-gray-500">No hay productos disponibles en esta categoría.</p>
          </div>
        ) : (
          <div className="rounded-b-[24px] border border-t-0 border-black/5 bg-white px-2 pb-2 pt-2 shadow-[0_8px_24px_rgba(0,0,0,0.03)] sm:px-4 sm:pb-4">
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
