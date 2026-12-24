"use client";

import Link from "next/link";
import { IconMenu } from "@/components/ui";
import { NavigationItem } from "@/types/navigation";
import type { Subcategory } from "@/types/subcategory";

interface HomeLeftSidebarProps {
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  leftOpen?: boolean;
  onToggleLeft?: () => void;
  navItems: NavigationItem[];
  subcategories: Subcategory[];
}

export default function HomeLeftSidebar({
  sidebarOpen,
  setSidebarOpen,
  leftOpen = true,
  onToggleLeft,
  navItems,
  subcategories,
}: HomeLeftSidebarProps) {
  return (
    <aside
      className={[
        "fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-gray-200 transform transition-all duration-300 ease-in-out overflow-hidden shrink-0",
        sidebarOpen ? "translate-x-0" : "-translate-x-full",
        leftOpen
          ? "lg:relative lg:translate-x-0 lg:w-64 lg:opacity-100"
          : "lg:relative lg:translate-x-0 lg:w-0 lg:opacity-0 lg:border-r-0 lg:pointer-events-none",
      ].join(" ")}
    >
      <div className="flex flex-col h-full lg:h-[100vh] lg:overflow-y-auto w-64">
        <div className="p-5 border-b border-gray-100 flex items-center justify-between gap-2 shrink-0">
          <span className="text-xl font-bold text-gray-900 tracking-tight">San Pablo</span>
          <button
            type="button"
            onClick={onToggleLeft}
            className="hidden lg:inline-flex p-1.5 rounded-lg text-gray-500 hover:text-gray-900 hover:bg-gray-100 transition-colors"
            aria-label="Ocultar panel izquierdo"
            title="Ocultar panel izquierdo"
          >
            <IconMenu className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 flex-1 overflow-y-auto">
          <nav className="space-y-1">
            {navItems.map((item) => {
              const className = `w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                item.active
                  ? "bg-[#BB080B] text-white shadow-sm"
                  : "text-black hover:bg-[#BB080B] hover:text-white"
              }`;

              if (item.href) {
                return (
                  <Link
                    key={item.name}
                    href={item.href}
                    onClick={() => setSidebarOpen(false)}
                    className={className}
                  >
                    {item.icon}
                    <span>{item.name}</span>
                  </Link>
                );
              }

              return (
                <button key={item.name} onClick={() => {}} className={className}>
                  {item.icon}
                  <span>{item.name}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {subcategories.length > 0 && (
          <div className="p-4">
            <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-4">Subcategorías</h2>
            <nav className="space-y-1">
              {subcategories.map((subcategory) => (
                <Link
                  key={subcategory.id}
                  href={`/subcategorias/${subcategory.slug}`}
                  onClick={() => setSidebarOpen(false)}
                  className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-gray-700 hover:bg-gray-100 hover:text-gray-900 transition-colors"
                >
                  <span className="truncate">{subcategory.name}</span>
                  <span aria-hidden="true" className="text-gray-400">›</span>
                </Link>
              ))}
            </nav>
          </div>
        )}

        <div className="p-4 mt-auto border-t border-gray-100 pt-4 shrink-0">
          <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-4">Configuración</h2>
          <nav className="space-y-1">
            <button className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-gray-600 hover:bg-gray-100 hover:text-gray-900 transition-colors text-sm font-medium">
              <div className="placeholder-box w-4 h-4" />
              <span>Configuración</span>
            </button>
            <button className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-gray-600 hover:bg-gray-100 hover:text-gray-900 transition-colors text-sm font-medium">
              <div className="placeholder-box w-4 h-4" />
              <span>Cerrar sesión</span>
            </button>
          </nav>
        </div>

        {/* Botón cerrar drawer (solo móvil) */}
        <div className="lg:hidden p-4 border-t border-gray-200">
          <button
            onClick={() => setSidebarOpen(false)}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-gray-600 bg-gray-50 rounded-xl hover:bg-gray-200 transition-colors"
          >
            <IconMenu className="w-4 h-4" />
            Cerrar menú
          </button>
        </div>
      </div>
    </aside>
  );
}
