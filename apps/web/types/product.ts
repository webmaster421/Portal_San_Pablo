export interface ProductTag {
  id: number;
  name: string;
  slug: string;
}

/**
 * Interfaz para un producto sincronizado desde Payload CMS vía NestJS API.
 * Contrato de respuesta de GET /api/v1/products y GET /api/v1/products/category/:categoryId.
 */
export interface Product {
  id: number;
  payloadId: number;
  title: string;
  slug: string;
  isbn: string;
  author: string | null;
  price: number;
  imageUrl: string | null;
  galleryImageUrls?: string[] | null;
  detailAmbientImageUrl?: string | null;
  categoryName: string | null;
  categoryId: number | null;
  weight: string | null;
  width: number | null;
  height: number | null;
  description: unknown;
  status: string;
  appliesTax: boolean;
  taxValue: string | null;
  appliesShipping: boolean;
  pages: number | null;
  keywords: string[];
  tags: Array<string | ProductTag>;
  isNew: boolean;
  visible: boolean;
  inventory: number;
  createdAt: string;
  updatedAt: string;
}

export interface CategoryProductsPriceBounds {
  min: number;
  max: number;
  hasValidPrices: boolean;
  allSame: boolean;
}

export interface CategoryProductsMeta {
  priceBounds: CategoryProductsPriceBounds;
  availableTags: string[];
}

export interface PaginatedCategoryProductsResponse {
  products: Product[];
  total: number;
  totalPages: number;
  page: number;
  limit: number;
  meta: CategoryProductsMeta;
}

export interface GetProductsByCategoryParams {
  page?: number;
  limit?: number;
  sort?: "popular" | "newest" | "price-asc" | "price-desc" | "name-asc";
  q?: string;
  minPrice?: number;
  maxPrice?: number;
  tags?: string[];
  features?: string[];
}
