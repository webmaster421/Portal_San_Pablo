import type { Metadata } from "next";
import Link from "next/link";
import CategoryHeaderNav from "@/components/layout/category-header-nav";
import ProductCard from "@/components/ProductCard";
import { getProducts } from "@/services/product.service";
import { resolveImageUrl } from "@/lib/image-url";

type PageSearchParams = Record<string, string | string[] | undefined>;

export const metadata: Metadata = {
  title: "Buscar | Librería San Pablo",
};

function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function matchesQuery(haystack: string | null | undefined, q: string): boolean {
  if (!haystack) return false;
  return normalize(haystack).includes(q);
}

export default async function BuscarPage({
  searchParams,
}: {
  searchParams?: Promise<PageSearchParams> | PageSearchParams;
}) {
  const resolvedSearchParams = (await Promise.resolve(searchParams)) ?? {};
  const rawQ = resolvedSearchParams.q;
  const q = (Array.isArray(rawQ) ? rawQ[0] : rawQ ?? "").trim();
  const nq = normalize(q);

  const allProducts = await getProducts().catch(() => []);
  const results = nq
    ? allProducts.filter((p) => {
        const tags = (p.tags ?? []).map((t: any) => (typeof t === "string" ? t : t?.name ?? "")).join(" ");
        return (
          matchesQuery(p.title, nq) ||
          matchesQuery(p.author, nq) ||
          matchesQuery(p.isbn, nq) ||
          matchesQuery(p.categoryName, nq) ||
          matchesQuery(p.slug, nq) ||
          matchesQuery(tags, nq) ||
          (p.keywords ?? []).some((k) => matchesQuery(k, nq))
        );
      })
    : [];

  const cmsBaseUrl = process.env.NEXT_PUBLIC_CMS_URL ?? process.env.CMS_URL ?? "";

  return (
    <div className="min-h-screen bg-white text-gray-900">
      <CategoryHeaderNav />

      <main className="mx-auto max-w-[1280px] px-4 sm:px-8 py-8 sm:py-10">
        <nav aria-label="Ruta de navegación" className="mb-6">
          <ol className="flex flex-wrap items-center gap-2 text-[12px] sm:text-[13px] text-gray-500">
            <li>
              <Link href="/" className="hover:text-gray-900 transition-colors">
                Inicio
              </Link>
            </li>
            <li aria-hidden="true" className="text-gray-300">/</li>
            <li className="text-gray-800 font-medium" aria-current="page">Buscar</li>
          </ol>
        </nav>

        <div className="mb-8">
          <p className="text-[11px] font-medium tracking-[0.18em] uppercase text-gray-500 mb-2">Resultados</p>
          <h1 className="text-2xl sm:text-[32px] leading-tight font-semibold tracking-[-0.02em] text-gray-950">
            {q ? `Resultados para “${q}”` : "Buscar productos"}
          </h1>
          <p className="mt-2 text-sm text-gray-600">
            {q
              ? `${results.length} producto${results.length === 1 ? "" : "s"} encontrado${results.length === 1 ? "" : "s"}`
              : "Escribe un término en el buscador para encontrar libros, biblias o autores."}
          </p>
        </div>

        {!q ? (
          <div className="rounded-2xl border border-gray-200 bg-[#faf8f6] px-6 py-10 text-center">
            <p className="text-sm text-gray-600">Ingresa una búsqueda desde la barra superior.</p>
          </div>
        ) : results.length === 0 ? (
          <div className="rounded-2xl border border-gray-200 bg-[#faf8f6] px-6 py-10 text-center">
            <p className="text-base font-medium text-gray-900">No encontramos resultados</p>
            <p className="mt-2 text-sm text-gray-600">
              Prueba con otro nombre, autor, ISBN o palabra clave.
            </p>
            <Link
              href="/"
              className="mt-5 inline-flex h-11 items-center justify-center rounded-[10px] bg-[#B31217] px-5 text-sm font-semibold text-white hover:bg-[#991014] transition-colors"
            >
              Volver al inicio
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            {results.map((item, index) => (
              <ProductCard
                key={item.id}
                product={item}
                categoryName={item.categoryName}
                imageSrc={resolveImageUrl(item.imageUrl as unknown as string | { url?: string | null } | null, cmsBaseUrl)}
                index={index}
              />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
