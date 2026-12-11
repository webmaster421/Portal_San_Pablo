"use client";

import { useState } from "react";
import type { Product } from "@/types/product";
import { extractProductDescription } from "@/lib/product-description";

type ProductDetailInfoProps = {
  product: Product;
};

function formatPrice(price: number) {
  return `$${Math.round(price).toLocaleString("en-US")}`;
}

function getAvailability(product: Product) {
  if (product.inventory > 0) return { label: "Disponible", tone: "ok" as const };
  return { label: "No disponible", tone: "muted" as const };
}

function formatDimensions(width: number | null, height: number | null) {
  if (width != null && height != null) return `${width} × ${height}`;
  if (width != null) return `Ancho: ${width}`;
  if (height != null) return `Alto: ${height}`;
  return "No disponible";
}

export default function ProductDetailInfo({ product }: ProductDetailInfoProps) {
  const [quantity, setQuantity] = useState(1);
  const availability = getAvailability(product);
  const description = extractProductDescription(product.description);

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2 text-[12px] tracking-[0.01em]">
          {product.categoryName && (
            <span className="inline-flex items-center rounded-full border border-gray-200 bg-white px-2.5 py-1 text-gray-700">
              {product.categoryName}
            </span>
          )}
          <span
            className={`inline-flex items-center rounded-full px-2.5 py-1 border ${
              availability.tone === "ok"
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-gray-200 bg-gray-50 text-gray-600"
            }`}
          >
            {availability.label}
          </span>
          <span className="text-gray-500">ISBN: {product.isbn}</span>
        </div>

        <div className="space-y-2">
          <h1 className="text-[34px] leading-[1.1] sm:text-[40px] font-semibold tracking-[-0.02em] text-gray-950">
            {product.title}
          </h1>
          {product.author ? (
            <p className="text-[15px] sm:text-base text-gray-700">
              Por{" "}
              <span className="font-medium text-gray-900 underline decoration-gray-300 underline-offset-4">
                {product.author}
              </span>
            </p>
          ) : (
            <p className="text-[14px] text-gray-500">Autor no disponible</p>
          )}
        </div>
      </div>

      <div className="border-t border-gray-200 pt-5 space-y-4">
        <div className="flex flex-wrap items-end gap-x-3 gap-y-1">
          <p className="text-[30px] leading-none font-semibold text-gray-950">{formatPrice(product.price)}</p>
          {product.appliesTax && (
            <p className="text-[12px] text-gray-500 pb-1">Impuestos aplicables según corresponda</p>
          )}
        </div>

        {description ? (
          <p className="text-[15px] leading-[1.7] text-gray-700 max-w-[62ch] whitespace-pre-line line-clamp-5">
            {description}
          </p>
        ) : (
          <p className="text-[15px] leading-[1.7] text-gray-700 max-w-[62ch]">
            Una obra seleccionada para acompañar la lectura, la reflexión y la formación espiritual. Consulta su información
            bibliográfica y disponibilidad antes de completar tu compra.
          </p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 pt-1 text-[13px]">
          <div className="flex justify-between gap-4 border-b border-gray-100 py-2">
            <span className="text-gray-500">Idioma</span>
            <span className="text-gray-800 text-right">No disponible</span>
          </div>
          <div className="flex justify-between gap-4 border-b border-gray-100 py-2">
            <span className="text-gray-500">Páginas</span>
            <span className="text-gray-800 text-right">{product.pages ?? "No disponible"}</span>
          </div>
          <div className="flex justify-between gap-4 border-b border-gray-100 py-2">
            <span className="text-gray-500">Dimensiones</span>
            <span className="text-gray-800 text-right">{formatDimensions(product.width, product.height)}</span>
          </div>
        </div>
      </div>

      <div className="space-y-4 border-t border-gray-200 pt-5">
        <div className="flex flex-col sm:flex-row sm:items-end gap-4">
          <div className="space-y-2">
            <label htmlFor="quantity" className="block text-[12px] font-medium uppercase tracking-[0.06em] text-gray-600">
              Cantidad
            </label>
            <div className="inline-flex h-[52px] items-center rounded-[10px] border border-gray-300 bg-white overflow-hidden">
              <button
                type="button"
                className="h-full px-4 text-gray-600 hover:bg-gray-50"
                aria-label="Disminuir cantidad"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              >
                −
              </button>
              <input
                id="quantity"
                inputMode="numeric"
                value={quantity}
                onChange={(e) => {
                  const n = Number(e.target.value.replace(/[^\d]/g, ""));
                  setQuantity(Number.isFinite(n) && n > 0 ? Math.min(99, n) : 1);
                }}
                className="h-full w-14 border-x border-gray-200 text-center text-sm text-gray-900 outline-none"
                aria-label="Cantidad"
              />
              <button
                type="button"
                className="h-full px-4 text-gray-600 hover:bg-gray-50"
                aria-label="Aumentar cantidad"
                onClick={() => setQuantity((q) => Math.min(99, q + 1))}
              >
                +
              </button>
            </div>
          </div>

          <div className="text-[13px] text-gray-600 sm:pb-2">
            {product.inventory > 0 ? (
              <p>
                <span className="font-medium text-gray-800">Disponibilidad inmediata.</span>{" "}
                {product.inventory <= 5 ? `Quedan ${product.inventory} unidades.` : "Stock disponible."}
              </p>
            ) : (
              <p>Consulta disponibilidad para este título.</p>
            )}
          </div>
        </div>

        <div className="flex items-stretch gap-3">
          <button
            type="button"
            className="inline-flex h-[52px] flex-1 items-center justify-center gap-2 rounded-[10px] bg-[#B31217] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#991014] focus:outline-none focus:ring-2 focus:ring-[#B31217]/20"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <path d="M3 4h2l1.1 10.2a1 1 0 0 0 1 .9h8.7a1 1 0 0 0 1-.8L18 8H7" strokeLinecap="round" strokeLinejoin="round" />
              <circle cx="9" cy="18.5" r="1.2" />
              <circle cx="15.5" cy="18.5" r="1.2" />
            </svg>
            Agregar al carrito
          </button>
          <button
            type="button"
            className="inline-flex h-[52px] w-[52px] items-center justify-center rounded-[10px] border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
            aria-label="Agregar a favoritos"
            title="Agregar a favoritos"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <path d="M12 20s-6.5-4.2-9-8.3C1.2 8.8 2 6 4.5 4.6A5 5 0 0 1 12 6.2a5 5 0 0 1 7.5-1.6C22 6 22.8 8.8 21 11.7 18.5 15.8 12 20 12 20Z" strokeLinejoin="round" />
            </svg>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1 text-[12px] text-gray-600">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-gray-200 text-gray-700">
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M7 10V8a5 5 0 0 1 10 0v2"/><rect x="5" y="10" width="14" height="10" rx="2"/></svg>
            </span>
            Compra segura
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-gray-200 text-gray-700">
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M3 7h11v8H3zM14 10h4l3 3v2h-7z"/><circle cx="8" cy="17" r="1.5"/><circle cx="17" cy="17" r="1.5"/></svg>
            </span>
            Envíos a todo el país
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-gray-200 text-gray-700">
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.6"><rect x="3" y="6" width="18" height="12" rx="2"/><path d="M3 10h18"/></svg>
            </span>
            Medios de pago disponibles
          </div>
        </div>
      </div>
    </div>
  );
}
