import Link from "next/link";

export default function CategoryHeaderNav() {
  return (
    <header className="sticky top-0 z-30 border-b border-black/5 bg-white/95 backdrop-blur">
      <div className="mx-auto flex min-h-[76px] w-full max-w-[1600px] items-center justify-between gap-4 px-6 lg:px-10">
        <Link href="/" className="flex items-center gap-3 min-w-0">
          <div className="flex h-10 w-10 items-center justify-center rounded-full border border-gray-200 bg-[#faf8f6] text-[13px] font-semibold text-gray-800">
            SP
          </div>
          <div className="min-w-0 leading-tight">
            <p className="truncate text-[15px] font-semibold tracking-[-0.01em] text-gray-900 sm:text-[17px]">
              San Pablo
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
            href="/buscar"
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
