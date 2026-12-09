"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import type { Product } from "@/types/product";

type ProductDetailGalleryProps = {
  product: Product;
  imageUrl: string | null;
};

export default function ProductDetailGallery({ product, imageUrl }: ProductDetailGalleryProps) {
  // Solo usamos la imagen real disponible. No inventamos imágenes adicionales.
  const images = useMemo(() => (imageUrl ? [imageUrl] : []), [imageUrl]);
  const [selected, setSelected] = useState(0);
  const current = images[selected] ?? null;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-[88px_minmax(0,1fr)] gap-4 sm:gap-5 items-start">
      {/* Miniaturas (desktop/tablet: vertical) */}
      {images.length > 1 && (
        <div className="order-2 sm:order-1 flex sm:flex-col gap-3 overflow-x-auto sm:overflow-visible pb-1 sm:pb-0">
          {images.map((src, idx) => {
            const active = idx === selected;
            return (
              <button
                key={`${src}-${idx}`}
                type="button"
                onClick={() => setSelected(idx)}
                className={`relative h-[100px] w-[76px] shrink-0 overflow-hidden rounded-[10px] border bg-white transition-colors ${
                  active ? "border-gray-900" : "border-gray-200 hover:border-gray-400"
                }`}
                aria-label={`Ver imagen ${idx + 1}`}
                aria-pressed={active}
              >
                <Image src={src} alt={product.title} fill unoptimized className="object-contain p-2" sizes="76px" />
              </button>
            );
          })}
        </div>
      )}

      {/* Imagen principal */}
      <div className="order-1 sm:order-2">
        <div className="relative mx-auto w-full max-w-[520px] overflow-hidden rounded-[12px] border border-gray-200 bg-[#fcfcfa]">
          <div className="relative aspect-[3/4] w-full">
            {current ? (
              <Image
                src={current}
                alt={product.title}
                fill
                unoptimized
                priority
                className="object-contain p-6 sm:p-8"
                sizes="(max-width: 640px) 100vw, (max-width: 1024px) 48vw, 520px"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-sm text-gray-400">Sin imagen disponible</div>
            )}
          </div>

          {current && (
            <button
              type="button"
              className="absolute right-3 top-3 inline-flex h-10 w-10 items-center justify-center rounded-full border border-gray-200 bg-white/95 text-gray-700 shadow-sm hover:bg-white"
              aria-label="Ampliar imagen"
              title="Ampliar imagen"
              onClick={() => window.open(current, "_blank", "noopener,noreferrer")}
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                <circle cx="11" cy="11" r="6.5" />
                <path d="M16 16l4.2 4.2" strokeLinecap="round" />
                <path d="M11 8v6M8 11h6" strokeLinecap="round" />
              </svg>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
