"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import type { Product } from "@/types/product";

type ProductDetailGalleryProps = {
  product: Product;
  images: string[];
};

export default function ProductDetailGallery({ product, images }: ProductDetailGalleryProps) {
  const safeImages = useMemo(() => images.filter((src): src is string => typeof src === "string" && src.trim().length > 0), [images]);
  const [selected, setSelected] = useState(0);
  const current = safeImages[selected] ?? safeImages[0] ?? null;

  const hasMultipleImages = safeImages.length > 1;

  return (
    <div
      className={`grid grid-cols-1 gap-4 sm:gap-5 items-start ${
        hasMultipleImages ? "sm:grid-cols-[92px_minmax(0,1fr)]" : ""
      }`}
    >
      {/* Miniaturas a la izquierda (en desktop/tablet). Al seleccionar, cambia la imagen grande. */}
      {hasMultipleImages && (
        <div className="order-2 sm:order-1 flex sm:flex-col gap-3 overflow-x-auto sm:overflow-visible pb-1 sm:pb-0">
          {safeImages.map((src, idx) => {
            const active = idx === selected;
            return (
              <button
                key={`${src}-${idx}`}
                type="button"
                onClick={() => setSelected(idx)}
                className={`relative h-[104px] w-[80px] shrink-0 overflow-hidden rounded-[10px] border bg-white transition-colors focus:outline-none focus:ring-2 focus:ring-gray-300 ${
                  active ? "border-gray-900 ring-1 ring-gray-900" : "border-gray-200 hover:border-gray-400"
                }`}
                aria-label={`Ver imagen ${idx + 1} de ${safeImages.length}`}
                aria-pressed={active}
                title={`Ver imagen ${idx + 1}`}
              >
                <Image
                  src={src}
                  alt={`${product.title} - imagen ${idx + 1}`}
                  fill
                  unoptimized
                  className="object-contain p-2"
                  sizes="80px"
                />
              </button>
            );
          })}
        </div>
      )}

      {/* Imagen principal grande */}
      <div className="order-1 sm:order-2 min-w-0">
        <div className="relative w-full overflow-hidden rounded-[12px] border border-gray-200 bg-white">
          <div className="relative aspect-[4/5] w-full min-h-[360px] sm:min-h-[520px] lg:min-h-[620px]">
            {current ? (
              <Image
                src={current}
                alt={product.title}
                fill
                unoptimized
                priority
                className="object-contain p-2 sm:p-3"
                sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 720px"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-sm text-gray-400">
                Sin imagen disponible
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
