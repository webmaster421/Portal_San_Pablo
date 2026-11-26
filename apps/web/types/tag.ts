export interface Tag {
  id: number;
  payloadId: number;
  name: string;
  slug: string;
  description: string | null;
  active: boolean;
  seoTitle: string | null;
  seoDescription: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TagProductsResponse {
  tag: Tag;
  products: import("./product").Product[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
