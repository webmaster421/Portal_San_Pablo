"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Placeholder, SkeletonAvatar, IconMenu } from "@/components/ui";

interface HeaderProps {
  onOpenSidebar: () => void;
  leftOpen?: boolean;
  rightOpen?: boolean;
  onToggleLeft?: () => void;
  onToggleRight?: () => void;
}

function CartIcon({ className = "w-5 h-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <path d="M3 4h2l1.1 10.2a1 1 0 0 0 1 .9h8.7a1 1 0 0 0 1-.8L18 8H7" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="9" cy="18.5" r="1.2" />
      <circle cx="15.5" cy="18.5" r="1.2" />
    </svg>
  );
}

export default function Header({
  onOpenSidebar,
  leftOpen = true,
  rightOpen = true,
  onToggleLeft,
  onToggleRight,
}: HeaderProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const qParam = searchParams.get("q") ?? "";
  const [query, setQuery] = useState(qParam);

  useEffect(() => {
    setQuery(qParam);
  }, [qParam]);

  const handleSearch = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const q = query.trim();
    if (!q) {
      router.push("/buscar");
      return;
    }
    router.push(`/buscar?q=${encodeURIComponent(q)}`);
  };

  return (
    <header className="h-[72px] bg-white border-b border-gray-100 flex items-center justify-between px-4 lg:px-6 shrink-0 z-20">
      <div className="flex items-center gap-3 w-full">
        {/* Botón hamburguesa móvil */}
        <button
          onClick={onOpenSidebar}
          className="lg:hidden p-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors"
          aria-label="Abrir menú"
        >
          <IconMenu />
        </button>

        {/* Toggle sidebar izquierdo (desktop) */}
        {!leftOpen && (
          <button
            type="button"
            onClick={onToggleLeft}
            className="hidden lg:inline-flex p-2 rounded-lg transition-colors text-gray-600 hover:text-gray-900 hover:bg-gray-100"
            aria-label="Mostrar panel izquierdo"
            aria-pressed={leftOpen}
            title="Mostrar panel izquierdo"
          >
            <IconMenu className="w-5 h-5" />
          </button>
        )}

        <div className="flex-1 min-w-0">
          <form onSubmit={handleSearch} className="relative w-full">
            <button
              type="submit"
              aria-label="Buscar"
              className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M11 11a6 6 0 1 0 0-.01L11 11Zm0 0 4.2 4.2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar biblias, libros, autores..."
              className="w-full pl-10 pr-4 py-2 rounded-full border border-gray-200 text-sm focus:outline-none "
            />
          </form>
        </div>

        <div className="flex items-center gap-2">
          <Placeholder className="w-5 h-5" />
          <Placeholder className="w-5 h-5 relative" />
          <div className="flex items-center gap-2 pl-2 border-l border-gray-200">
            <div className="text-right hidden sm:block"></div>
            <SkeletonAvatar />
          </div>

          {/* Toggle sidebar derecho (desktop) */}
          {!rightOpen && (
            <button
              type="button"
              onClick={onToggleRight}
              className="hidden lg:inline-flex p-2 rounded-lg transition-colors text-gray-600 hover:text-gray-900 hover:bg-gray-100 ml-1"
              aria-label="Mostrar panel derecho"
              aria-pressed={rightOpen}
              title="Mostrar panel derecho"
            >
              <CartIcon />
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
