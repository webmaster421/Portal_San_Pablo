import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import ProductDetailGallery from "@/components/product/ProductDetailGallery";
import ProductDetailInfo from "@/components/product/ProductDetailInfo";
import ProductDetailTabs from "@/components/product/ProductDetailTabs";
import ProductTrustSection from "@/components/product/ProductTrustSection";
import ProductCard from "@/components/ProductCard";
import { getProductBySlug, getProducts } from "@/services/product.service";

type PageParams = { slug: string };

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

export async function generateMetadata({
  params,
}: {
  params: Promise<PageParams> | PageParams;
}): Promise<Metadata> {
  const { slug } = await Promise.resolve(params);
  const product = await getProductBySlug(slug).catch(() => null);
  return {
    title: product?.title ? `${product.title} | Librería San Pablo` : "Producto | Librería San Pablo",
  };
}

function AnnouncementBar() {
  const items = [
    { label: "Envíos nacionales", icon: (<svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M3 7h11v8H3zM14 10h4l3 3v2h-7z"/><circle cx="8" cy="17" r="1.5"/><circle cx="17" cy="17" r="1.5"/></svg>) },
    { label: "Compra segura", icon: (<svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M7 10V8a5 5 0 0 1 10 0v2"/><rect x="5" y="10" width="14" height="10" rx="2"/></svg>) },
    { label: "Atención y acompañamiento al cliente", icon: (<svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M4 12a8 8 0 1 0 16 0A8 8 0 0 0 4 12Z"/><path d="M9 10c.2-1.2 1.2-2 2.8-2 1.7 0 2.7 1 2.7 2.2 0 1.6-1.8 1.8-2.3 3.2" strokeLinecap="round"/><circle cx="12" cy="16.2" r=".7" fill="currentColor" stroke="none"/></svg>) },
  ];
  return (
    <div className="bg-[#1f1a17] text-[#f6f2ee]">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-8">
        <div className="hidden md:grid grid-cols-3 min-h-[36px] items-center text-[12px]">
          {items.map((item, i) => (
            <div key={item.label} className={`flex items-center gap-2 py-2 ${i === 0 ? "justify-start" : i === 1 ? "justify-center" : "justify-end"}`}>
              <span className="text-[#d8cfc7]">{item.icon}</span>
              <span>{item.label}</span>
            </div>
          ))}
        </div>
        <div className="md:hidden flex items-center justify-center gap-2 min-h-[36px] py-2 text-[12px] text-center">
          <span className="text-[#d8cfc7]">{items[0].icon}</span>
          <span>Envíos nacionales · Compra segura · Acompañamiento al cliente</span>
        </div>
      </div>
    </div>
  );
}

function StoreHeader() {
  return (
    <header className="bg-white/95 border-b border-gray-200 sticky top-0 z-30 backdrop-blur">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-8 min-h-[76px] flex items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-3 min-w-0">
          <div className="h-10 w-10 rounded-full border border-gray-200 bg-[#faf8f6] flex items-center justify-center text-[13px] font-semibold text-gray-800">
            SP
          </div>
          <div className="min-w-0 leading-tight">
            <p className="text-[15px] sm:text-[17px] font-semibold tracking-[-0.01em] text-gray-900 truncate">Librería San Pablo</p>
            <p className="hidden sm:block text-[11px] text-gray-500 tracking-[0.04em] uppercase">Libros y formación cristiana</p>
          </div>
        </Link>

        <nav className="hidden lg:flex items-center gap-7 text-[14px] text-gray-700">
          {["Libros", "Biblias", "Espiritualidad", "Formación cristiana", "Ofertas"].map((item) => (
            <span key={item} className="hover:text-gray-950 transition-colors cursor-default">
              {item}
            </span>
          ))}
        </nav>

        <div className="flex items-center gap-2 sm:gap-3 text-gray-700">
          {[
            { label: "Buscar", path: "M11 11a6 6 0 1 0 0-.01L11 11Zm0 0 4.2 4.2" },
            { label: "Cuenta", path: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8a7 7 0 0 1 14 0" },
            { label: "Favoritos", path: "M12 20s-6.5-4.2-9-8.3C1.2 8.8 2 6 4.5 4.6A5 5 0 0 1 12 6.2a5 5 0 0 1 7.5-1.6C22 6 22.8 8.8 21 11.7 18.5 15.8 12 20 12 20Z" },
          ].map((icon) => (
            <button key={icon.label} type="button" aria-label={icon.label} className="inline-flex h-10 w-10 items-center justify-center rounded-full hover:bg-gray-100 transition-colors">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7"><path d={icon.path} strokeLinecap="round" strokeLinejoin="round" /></svg>
            </button>
          ))}
          <button type="button" aria-label="Carrito" className="relative inline-flex h-10 w-10 items-center justify-center rounded-full hover:bg-gray-100 transition-colors">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M3 4h2l1.1 10.2a1 1 0 0 0 1 .9h8.7a1 1 0 0 0 1-.8L18 8H7" strokeLinecap="round" strokeLinejoin="round" /><circle cx="9" cy="18.5" r="1.2" /><circle cx="15.5" cy="18.5" r="1.2" /></svg>
            <span className="absolute top-1.5 right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-[#B31217] text-white text-[10px] leading-4 text-center">0</span>
          </button>
        </div>
      </div>
    </header>
  );
}

function Footer() {
  return (
    <footer className="bg-[#f7f5f2] border-t border-gray-200 mt-16">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-8 py-12 sm:py-14">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-10 lg:gap-8">
          <div className="lg:col-span-1">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-full border border-gray-200 bg-white flex items-center justify-center text-[13px] font-semibold text-gray-800">SP</div>
              <p className="text-[16px] font-semibold text-gray-900">Librería San Pablo</p>
            </div>
            <p className="mt-4 text-sm leading-7 text-gray-600 max-w-[28ch]">
              Libros y recursos para la oración, la formación y el acompañamiento espiritual.
            </p>
            <div className="mt-5 flex items-center gap-3 text-gray-500">
              {["Facebook", "Instagram", "YouTube"].map((name) => (
                <span key={name} aria-label={name} className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-gray-200 bg-white text-[11px]">
                  {name.slice(0, 2)}
                </span>
              ))}
            </div>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-gray-900">Nuestra librería</h3>
            <ul className="mt-4 space-y-3 text-sm text-gray-600">
              {["Quiénes somos", "Nuestra misión", "Nuestras sedes", "Contacto"].map((item) => <li key={item}>{item}</li>)}
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-gray-900">Categorías</h3>
            <ul className="mt-4 space-y-3 text-sm text-gray-600">
              {["Libros", "Biblias", "Espiritualidad", "Formación cristiana", "Productos religiosos"].map((item) => <li key={item}>{item}</li>)}
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-gray-900">Servicio al cliente</h3>
            <ul className="mt-4 space-y-3 text-sm text-gray-600">
              {["Preguntas frecuentes", "Envíos", "Cambios y devoluciones", "Medios de pago", "Políticas de privacidad"].map((item) => <li key={item}>{item}</li>)}
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-gray-900">Recibe nuestras novedades</h3>
            <p className="mt-4 text-sm leading-6 text-gray-600">Conoce lanzamientos, recomendaciones y contenidos para tu camino de lectura.</p>
            <form className="mt-4 space-y-3" action="#" method="post">
              <label htmlFor="newsletter-email" className="sr-only">Correo electrónico</label>
              <input id="newsletter-email" type="email" placeholder="Tu correo electrónico" className="w-full h-11 rounded-[10px] border border-gray-300 bg-white px-3 text-sm text-gray-900 placeholder:text-gray-400 outline-none focus:border-gray-500" />
              <button type="button" className="h-11 w-full rounded-[10px] bg-[#1f1a17] px-4 text-sm font-medium text-white hover:bg-black transition-colors">Suscribirme</button>
            </form>
          </div>
        </div>
      </div>
      <div className="border-t border-gray-200">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-8 py-4 flex flex-col sm:flex-row gap-2 sm:items-center sm:justify-between text-[12px] text-gray-500">
          <p>© {new Date().getFullYear()} Librería San Pablo. Todos los derechos reservados.</p>
          <div className="flex items-center gap-4">
            <span>Términos y condiciones</span>
            <span>Política de privacidad</span>
          </div>
        </div>
      </div>
    </footer>
  );
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<PageParams> | PageParams;
}) {
  const { slug } = await Promise.resolve(params);
  const product = await getProductBySlug(slug).catch(() => null);
  if (!product) notFound();

  const cmsBaseUrl = process.env.NEXT_PUBLIC_CMS_URL ?? process.env.CMS_URL ?? "";
  const imageSrc = resolveImageUrl(
    product.imageUrl as unknown as string | { url?: string | null } | null,
    cmsBaseUrl,
  );

  const allProducts = await getProducts().catch(() => []);
  const related = allProducts
    .filter((p) => p.id !== product.id)
    .filter((p) => (product.categoryId != null ? p.categoryId === product.categoryId : true))
    .slice(0, 4);

  return (
    <div className="min-h-screen bg-[#fbfaf8] text-gray-900">
      <AnnouncementBar />
      <StoreHeader />

      <main className="mx-auto max-w-[1280px] px-4 sm:px-8 pb-10">
        <nav aria-label="Ruta de navegación" className="py-5 sm:py-6">
          <ol className="flex flex-wrap items-center gap-2 text-[12px] sm:text-[13px] text-gray-500">
            <li><Link href="/" className="hover:text-gray-900 transition-colors">Inicio</Link></li>
            <li aria-hidden="true" className="text-gray-300">/</li>
            <li><span className="hover:text-gray-900">Libros</span></li>
            {product.categoryName && (
              <>
                <li aria-hidden="true" className="text-gray-300">/</li>
                <li><span className="text-gray-600">{product.categoryName}</span></li>
              </>
            )}
            <li aria-hidden="true" className="text-gray-300">/</li>
            <li className="text-gray-800 font-medium truncate max-w-[260px] sm:max-w-[420px]" aria-current="page">{product.title}</li>
          </ol>
        </nav>

        <section className="grid grid-cols-1 lg:grid-cols-[48%_52%] gap-8 lg:gap-14 items-start">
          <ProductDetailGallery product={product} imageUrl={imageSrc} />
          <ProductDetailInfo product={product} />
        </section>

        <ProductDetailTabs product={product} />

        {related.length > 0 && (
          <section className="mt-14 sm:mt-16">
            <div className="max-w-2xl mb-8">
              <p className="text-[12px] font-medium uppercase tracking-[0.14em] text-gray-500 mb-3">Selección recomendada</p>
              <h2 className="text-2xl sm:text-[32px] leading-tight font-semibold tracking-[-0.02em] text-gray-950">También te puede interesar</h2>
              <p className="mt-3 text-[15px] leading-7 text-gray-600">
                Otros libros para continuar tu camino de formación y lectura.
              </p>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
              {related.map((item, index) => (
                <ProductCard
                  key={item.id}
                  product={item}
                  categoryName={item.categoryName}
                  imageSrc={resolveImageUrl(item.imageUrl as unknown as string | { url?: string | null } | null, cmsBaseUrl)}
                  index={index}
                />
              ))}
            </div>
          </section>
        )}
      </main>

      <ProductTrustSection />
      <Footer />

      {/* CTA móvil fijo */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 border-t border-gray-200 bg-white/95 backdrop-blur px-4 py-3 pb-[calc(env(safe-area-inset-bottom)+12px)]">
        <div className="mx-auto max-w-[1280px] flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] text-gray-500 truncate">{product.title}</p>
            <p className="text-sm font-semibold text-gray-900">${Math.round(product.price).toLocaleString("en-US")}</p>
          </div>
          <button type="button" className="inline-flex h-12 px-5 items-center justify-center rounded-[10px] bg-[#B31217] text-sm font-semibold text-white shrink-0">
            Agregar al carrito
          </button>
        </div>
      </div>
      <div className="lg:hidden h-[84px]" />
    </div>
  );
}
