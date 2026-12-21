import type { Banner } from "@/types/banner";
import type { Category } from "@/types/category";
import type { Product } from "@/types/product";
import type { Subcategory } from "@/types/subcategory";
import HomePageClient from "@/components/home/HomePageClient";
import { getBanners } from "@/services/banner.service";
import { getCategories } from "@/services/category.service";
import { getProducts } from "@/services/product.service";
import { getSubcategories } from "@/services/subcategory.service";

export default async function DashboardPage() {
  const [bannersResult, categoriesResult, subcategoriesResult, productsResult] =
    await Promise.allSettled([
      getBanners({ cache: "no-store" }),
      getCategories(),
      getSubcategories(),
      getProducts(),
    ]);

  const banners: Banner[] =
    bannersResult.status === "fulfilled" ? bannersResult.value : [];
  const categories: Category[] =
    categoriesResult.status === "fulfilled" ? categoriesResult.value : [];
  const subcategories: Subcategory[] =
    subcategoriesResult.status === "fulfilled" ? subcategoriesResult.value : [];
  const novedades: Product[] =
    productsResult.status === "fulfilled"
      ? productsResult.value.filter((product) => product.isNew === true)
      : [];

  const cmsUrl = process.env.NEXT_PUBLIC_CMS_URL ?? "";

  return (
    <HomePageClient
      banners={banners}
      categories={categories}
      subcategories={subcategories}
      novedades={novedades}
      cmsUrl={cmsUrl}
    />
  );
}
