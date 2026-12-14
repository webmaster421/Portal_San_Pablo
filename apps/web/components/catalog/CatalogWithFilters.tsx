"use client";

import type { Product } from "@/types/product";
import type { CategoryProductsPriceBounds } from "@/types/product";
import ProductCard from "@/components/ProductCard";
import FilterSidebarContent from "./FilterSidebarContent";
import RecommendedProductsCarousel from "./RecommendedProductsCarousel";
import CatalogPagination from "./CatalogPagination";
import { resolveImageUrl } from "@/lib/image-url";
import { useCatalogFilters } from "./useCatalogFilters";

interface CatalogWithFiltersProps {
  products: Product[];
  categoryName?: string | null;
  cmsBaseUrl: string;
  total: number;
  totalPages: number;
  page: number;
  limit: number;
  priceBounds: CategoryProductsPriceBounds;
  availableTags: string[];
  recommendedProducts?: Product[];
}

export default function CatalogWithFilters({
  products,
  categoryName,
  cmsBaseUrl,
  total,
  totalPages,
  page,
  priceBounds,
  availableTags,
  recommendedProducts = [],
}: CatalogWithFiltersProps) {
  const {
    isPending,
    mobileOpen,
    setMobileOpen,
    sidebarProps,
    handleSearchChange,
    handleClearAll,
    handlePageChange,
  } = useCatalogFilters({ page, totalPages, priceBounds, availableTags });

  const countLabel = `${total} producto${total === 1 ? "" : "s"} encontrado${total === 1 ? "" : "s"}`;

  return (
    <div className="w-full relative">
      {isPending && (
        <div className="absolute inset-0 z-10 bg-white/50 flex items-start justify-center pt-24 pointer-events-none" aria-hidden="true">
          <div className="rounded-full border border-gray-200 bg-white px-4 py-2 text-sm text-gray-700 shadow-sm">
            Cargando...
          </div>
        </div>
      )}

      <div className="mb-4 space-y-3 lg:hidden">
        <div className="flex items-center justify-between gap-4">
          <p className="text-sm text-gray-700">{countLabel}</p>
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="inline-flex items-center justify-center rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-900 hover:bg-gray-50"
          >
            Filtrar productos
          </button>
        </div>
        <input
          type="search"
          value={sidebarProps.state.searchQuery}
          onChange={(e) => handleSearchChange(e.target.value)}
          placeholder="Buscar por nombre o ISBN"
          aria-label="Buscar productos por nombre o ISBN"
          className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-gray-300"
        />
      </div>

      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        <aside className="hidden lg:block lg:w-[260px] lg:flex-shrink-0">
          <div className="border-r border-gray-200 pr-6">
            <FilterSidebarContent {...sidebarProps} />
          </div>
        </aside>

        <section className="min-w-0 flex-1">
          <div className="mb-6 hidden lg:flex lg:items-center lg:justify-between lg:gap-4">
            <h2 className="text-lg font-semibold text-gray-900">Productos ({total})</h2>
          </div>

          {products.length === 0 ? (
            <div className="rounded-xl border border-gray-200 bg-white py-16 px-6 text-center">
              <p className="text-gray-700 text-base font-medium">
                No encontramos productos con los filtros seleccionados.
              </p>
              <p className="text-gray-500 text-sm mt-2">
                Prueba ajustar o limpiar los filtros para ver más resultados.
              </p>
              <button
                type="button"
                onClick={handleClearAll}
                className="mt-4 inline-flex items-center justify-center rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-900 hover:bg-gray-50"
              >
                Limpiar todo
              </button>
            </div>
          ) : (
            <>
              <div className={`grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-6 ${isPending ? "opacity-70" : ""}`}>
                {products.map((product, index) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    categoryName={categoryName ?? product.categoryName}
                    imageSrc={resolveImageUrl(product.imageUrl, cmsBaseUrl)}
                    index={index}
                  />
                ))}
              </div>
              <CatalogPagination
                page={page}
                totalPages={totalPages}
                onPageChange={handlePageChange}
                disabled={isPending}
              />
              {recommendedProducts.length > 0 ? (
                <RecommendedProductsCarousel
                  products={recommendedProducts}
                  categoryName={categoryName}
                  cmsBaseUrl={cmsBaseUrl}
                />
              ) : null}
            </>
          )}
        </section>
      </div>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true">
          <div
            className="absolute inset-0 bg-black/40"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <div className="absolute inset-y-0 left-0 flex w-full max-w-[320px] flex-col bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-gray-200 px-4 py-3">
              <span className="text-sm font-medium text-gray-700">{countLabel}</span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="rounded-md px-2 py-1 text-sm font-medium text-gray-700 hover:bg-gray-100"
              >
                Cerrar
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-4 py-4">
              <FilterSidebarContent {...sidebarProps} showClearButton={false} />
            </div>
            <div className="border-t border-gray-200 p-4 flex gap-3">
              <button
                type="button"
                onClick={handleClearAll}
                className="flex-1 rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium text-gray-900 hover:bg-gray-50"
              >
                Limpiar todo
              </button>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="flex-1 rounded-lg bg-gray-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-gray-800"
              >
                Aplicar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
