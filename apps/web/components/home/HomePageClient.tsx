"use client";

import { Suspense, useState } from "react";
import { NavigationItem } from "@/types/navigation";
import HomeLeftSidebar from "@/components/home/HomeLeftSidebar";
import Header from "@/components/layout/header";
import { IconInbox, IconLesson, IconBread, IconGroup } from "@/components/ui";
import HomeRightSidebar from "@/components/home/HomeRightSidebar";
import MobileBottomNav from "@/components/home/MobileBottomNav";
import MobileSidebarOverlay from "@/components/home/MobileSidebarOverlay";
import HomeCategoriesSection from "@/components/home/HomeCategoriesSection";
import HomeHeroBannerSection from "@/components/home/HomeHeroBannerSection";
import RecommendedProductsCarousel from "@/components/catalog/RecommendedProductsCarousel";
import type { Banner } from "@/types/banner";
import type { Category } from "@/types/category";
import type { Product } from "@/types/product";
import type { Subcategory } from "@/types/subcategory";

interface Props {
  banners: Banner[];
  categories: Category[];
  subcategories: Subcategory[];
  novedades: Product[];
  cmsUrl: string;
}

export default function HomePageClient({
  banners,
  categories,
  subcategories,
  novedades,
  cmsUrl,
}: Props) {
  const navItems: NavigationItem[] = [
    { name: "Inicio", icon: <IconInbox />, active: true, href: "/" },
    { name: "Autores", icon: <IconLesson />, active: false, href: "/autores" },
    { name: "Pan de la palabra", icon: <IconBread />, active: false, href: "/pan-de-la-palabra" },
    { name: "Promociones", icon: <IconGroup />, active: false, href: "/promociones" },
  ];

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);

  return (
    <div className="flex min-h-screen bg-gray-50 overflow-x-hidden lg:overflow-y-hidden">
      <MobileSidebarOverlay isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <HomeLeftSidebar
        sidebarOpen={sidebarOpen}
        setSidebarOpen={setSidebarOpen}
        leftOpen={leftOpen}
        onToggleLeft={() => setLeftOpen((v) => !v)}
        navItems={navItems}
        subcategories={subcategories}
      />

      <main className="flex-1 flex flex-col min-w-0 lg:ml-0 lg:h-[100vh] lg:overflow-hidden">
        <Suspense fallback={null}>
          <Header
            onOpenSidebar={() => setSidebarOpen(true)}
            leftOpen={leftOpen}
            rightOpen={rightOpen}
            onToggleLeft={() => setLeftOpen((v) => !v)}
            onToggleRight={() => setRightOpen((v) => !v)}
          />
        </Suspense>

        <div className="flex-1 overflow-y-auto p-4 pb-24 lg:p-6 lg:pb-6 space-y-6 lg:space-y-8">
          <HomeHeroBannerSection
            banners={banners}
            bannersLoading={false}
            cmsUrl={cmsUrl}
          />

          <div id="categorias">
            <HomeCategoriesSection
              categories={categories}
              categoriesLoading={false}
              cmsUrl={cmsUrl}
            />
          </div>

          <RecommendedProductsCarousel
            products={novedades}
            cmsBaseUrl={cmsUrl}
            title="Novedades"
            headerLayout="title-start-line"
          />
        </div>
      </main>
      <HomeRightSidebar open={rightOpen} onToggle={() => setRightOpen((v) => !v)} />
      <MobileBottomNav />
    </div>
  );
}
