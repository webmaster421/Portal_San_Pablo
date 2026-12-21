"use client";

import { useEffect, useState } from "react";
import type { Product } from "@/types/product";
import { extractProductDescription } from "@/lib/product-description";

type TabKey = "description" | "details" | "author" | "reviews";

type Props = {
  product: Product;
  sideImageSrc?: string | null;
  sideImageAlt?: string;
};

export default function ProductDetailTabs({ product, sideImageSrc, sideImageAlt }: Props) {
  const [active, setActive] = useState<TabKey>("description");
  const [imgError, setImgError] = useState(false);
  const [showFullDescription, setShowFullDescription] = useState(false);
  const description = extractProductDescription(product.description);

  useEffect(() => {
    setImgError(false);
  }, [sideImageSrc]);

  useEffect(() => {
    setShowFullDescription(false);
  }, [product.id]);

  const tabs: { key: TabKey; label: string }[] = [
    { key: "description", label: "Descripción" },
    { key: "details", label: "Información del libro" },
    { key: "author", label: "Autor" },
    { key: "reviews", label: "Opiniones" },
  ];

  return (
    <section className="mt-12 sm:mt-16 border-t border-gray-200 pt-8 sm:pt-10">
      <div className={`grid grid-cols-1 ${sideImageSrc && !imgError ? "lg:grid-cols-[minmax(0,1fr)_320px]" : ""} gap-8 lg:gap-12 items-start`}>
        <div className="min-w-0">
          <div className="flex gap-6 overflow-x-auto border-gray-200 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {tabs.map((tab) => {
              const isActive = tab.key === active;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActive(tab.key)}
                  className={`relative pb-3 text-sm whitespace-nowrap transition-colors ${
                    isActive ? "text-gray-950 font-semibold" : "text-gray-500 hover:text-gray-800"
                  }`}
                  aria-pressed={isActive}
                >
                  {tab.label}
                  {isActive && <span className="absolute inset-x-0 -bottom-px h-[2px] bg-gray-900" />}
                </button>
              );
            })}
          </div>

          <div className="py-8">
            {active === "description" && (
              <div className="max-w-3xl">
                <h2 className="text-lg font-semibold text-gray-900 mb-4">Descripción</h2>
                {description ? (
                  (() => {
                    const paragraphs = description
                      .split(/\n\s*\n/)
                      .map((p) => p.trim())
                      .filter(Boolean);
                    const previewParagraphs = paragraphs.slice(0, 2);
                    const preview = previewParagraphs.length > 0 ? previewParagraphs.join("\n\n") : description.trim();
                    const truncateAt = 640;
                    let visiblePreview = preview;
                    if (paragraphs.length <= 2 && preview.length > truncateAt) {
                      const cut = preview.slice(0, truncateAt);
                      const lastSpace = cut.lastIndexOf(" ");
                      visiblePreview = (lastSpace > 280 ? cut.slice(0, lastSpace) : cut).trimEnd() + "…";
                    }
                    const hasMore = paragraphs.length > 2 || visiblePreview !== preview;
                    const visibleText = showFullDescription ? description : visiblePreview;

                    return (
                      <div>
                        <p className="text-[15px] leading-[1.8] text-gray-700 whitespace-pre-line">{visibleText}</p>
                        {hasMore && (
                          <button
                            type="button"
                            onClick={() => setShowFullDescription((v) => !v)}
                            className="mt-3 text-sm font-medium text-gray-900 underline underline-offset-4 hover:text-gray-700"
                            aria-expanded={showFullDescription}
                          >
                            {showFullDescription ? "Ver menos" : "Ver más..."}
                          </button>
                        )}
                      </div>
                    );
                  })()
                ) : (
                  <p className="text-[15px] leading-[1.8] text-gray-600">
                    La descripción completa de este título estará disponible próximamente. Mientras tanto, puedes revisar la
                    información bibliográfica y la disponibilidad para conocer sus detalles principales.
                  </p>
                )}
              </div>
            )}

            {active === "details" && (
              <div className="max-w-3xl">
                <h2 className="text-lg font-semibold text-gray-900 mb-4">Información del libro</h2>
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-10">
                  {[
                    ["Título", product.title],
                    ["Autor", product.author ?? "No disponible"],
                    ["ISBN", product.isbn],
                    ["Categoría", product.categoryName ?? "No disponible"],
                    ["Páginas", product.pages != null ? String(product.pages) : "No disponible"],
                    ["Dimensiones", product.width != null && product.height != null ? `${product.width} x ${product.height}` : product.width != null ? `Ancho: ${product.width}` : product.height != null ? `Alto: ${product.height}` : "No disponible"],
                    ["Idioma", "No disponible"],
                  ].map(([label, value]) => (
                    <div key={label} className="grid grid-cols-[140px_1fr] sm:grid-cols-[160px_1fr] gap-4 py-3 border-b border-gray-100">
                      <dt className="text-sm text-gray-500">{label}</dt>
                      <dd className="text-sm text-gray-800">{value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}

            {active === "author" && (
              <div className="max-w-3xl">
                <h2 className="text-lg font-semibold text-gray-900 mb-4">Autor</h2>
                {product.author ? (
                  <div className="space-y-3">
                    <p className="text-base font-medium text-gray-900">{product.author}</p>
                    <p className="text-[15px] leading-[1.8] text-gray-600">
                      La biografía del autor no está disponible por el momento.
                    </p>
                  </div>
                ) : (
                  <p className="text-[15px] leading-[1.8] text-gray-600">Información de autor no disponible.</p>
                )}
              </div>
            )}

            {active === "reviews" && (
              <div className="max-w-3xl">
                <h2 className="text-lg font-semibold text-gray-900 mb-4">Opiniones</h2>
                <div className="rounded-xl border border-gray-200 bg-gray-50/70 p-6">
                  <p className="text-sm font-medium text-gray-800">Aún no hay opiniones disponibles para este libro.</p>
                  <p className="mt-2 text-sm leading-6 text-gray-600">
                    Cuando existan valoraciones de lectores, se mostrarán aquí para ayudarte a conocer mejor esta obra.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

        {sideImageSrc && !imgError ? (
          <aside className="w-full lg:w-[320px] lg:justify-self-end">
            <div className="overflow-hidden rounded-2xl border border-gray-200 bg-gray-50 w-full h-[420px]">
              <img
                key={sideImageSrc}
                src={sideImageSrc}
                alt={sideImageAlt || product.title}
                className="w-full h-[420px] object-cover"
                loading="lazy"
                onError={() => setImgError(true)}
              />
            </div>
          </aside>
        ) : null}
      </div>
    </section>
  );
}
