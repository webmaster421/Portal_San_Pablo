import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import ProductCard from "@/components/ProductCard";
import { getProductsByTagSlug } from "@/services/tag.service";

type PageParams = { slug: string };
type PageSearchParams = Record<string, string | string[] | undefined>;

function getSingle(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function parsePositiveInt(value: string | undefined, fallback: number): number {
  if (!value) return fallback;
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return fallback;
  return Math.floor(n);
}

function getSiteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
}

async function loadTagPage(slug: string, page: number) {
  try {
    return await getProductsByTagSlug(slug, { page, limit: 12 }, { cache: "no-store" });
  } catch (error) {
    const message = error instanceof Error ? error.message.toLowerCase() : "";
    if (message.includes("no encontrado") || message.includes("404")) {
      notFound();
    }
    throw error;
  }
}

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<PageParams> | PageParams;
  searchParams?: Promise<PageSearchParams> | PageSearchParams;
}): Promise<Metadata> {
  const { slug } = await Promise.resolve(params);
  const resolvedSearch = (await Promise.resolve(searchParams)) ?? {};
  const page = parsePositiveInt(getSingle(resolvedSearch.page), 1);

  try {
    const data = await getProductsByTagSlug(slug, { page, limit: 12 }, { cache: "no-store" });
    const title = data.tag.seoTitle?.trim() || data.tag.name;
    const description =
      data.tag.seoDescription?.trim() ||
      data.tag.description?.trim() ||
      `Productos relacionados con la etiqueta ${data.tag.name} en San Pablo.`;
    const canonical = `${getSiteUrl()}/etiquetas/${data.tag.slug}`;
    const indexable = data.tag.active && data.meta.total > 0;

    return {
      title,
      description,
      alternates: { canonical },
      robots: indexable ? { index: true, follow: true } : { index: false, follow: true },
      openGraph: {
        title,
        description,
        url: canonical,
        type: "website",
      },
    };
  } catch {
    return {
      title: "Etiqueta no encontrada",
      robots: { index: false, follow: false },
    };
  }
}

export default async function TagPage({
  params,
  searchParams,
}: {
  params: Promise<PageParams> | PageParams;
  searchParams?: Promise<PageSearchParams> | PageSearchParams;
}) {
  const { slug } = await Promise.resolve(params);
  const resolvedSearch = (await Promise.resolve(searchParams)) ?? {};
  const page = parsePositiveInt(getSingle(resolvedSearch.page), 1);

  const data = await loadTagPage(slug, page);
  const { tag, products, meta } = data;
  const basePath = `/etiquetas/${tag.slug}`;

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white border-b border-gray-200 px-6 py-4">
        <Link href="/" className="text-gray-600 hover:text-gray-900 font-medium">
          ← Volver al inicio
        </Link>
      </nav>

      <header className="bg-white border-b border-gray-200 px-6 py-8">
        <p className="text-sm text-gray-500 mb-2">Etiqueta</p>
        <h1 className="text-2xl font-bold text-gray-900">{tag.name}</h1>
        {tag.description ? (
          <p className="mt-3 text-gray-600 max-w-3xl">{tag.description}</p>
        ) : null}
      </header>

      <main className="w-full max-w-[1600px] mx-auto px-6 lg:px-10 py-8">
        {products.length === 0 ? (
          <div className="text-center py-16 bg-white rounded-xl border border-gray-100">
            <p className="text-gray-500 text-lg">No hay productos disponibles para esta etiqueta.</p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {products.map((product, index) => (
                <ProductCard key={product.id} product={product} index={index} />
              ))}
            </div>

            {meta.totalPages > 1 ? (
              <nav className="mt-10 flex items-center justify-center gap-2" aria-label="Paginación">
                {meta.page > 1 ? (
                  <Link
                    href={`${basePath}?page=${meta.page - 1}`}
                    className="px-3 py-2 rounded-md border border-gray-200 bg-white text-sm text-gray-700 hover:bg-gray-50"
                  >
                    Anterior
                  </Link>
                ) : null}
                <span className="text-sm text-gray-600 px-2">
                  Página {meta.page} de {meta.totalPages}
                </span>
                {meta.page < meta.totalPages ? (
                  <Link
                    href={`${basePath}?page=${meta.page + 1}`}
                    className="px-3 py-2 rounded-md border border-gray-200 bg-white text-sm text-gray-700 hover:bg-gray-50"
                  >
                    Siguiente
                  </Link>
                ) : null}
              </nav>
            ) : null}
          </>
        )}
      </main>
    </div>
  );
}