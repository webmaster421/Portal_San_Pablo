import type { Tag, TagProductsResponse } from "../types/tag";
import { apiFetch } from "./api-client";

export async function getTagBySlug(slug: string, init?: RequestInit): Promise<Tag> {
  return apiFetch<Tag>(`/api/v1/tags/slug/${encodeURIComponent(slug)}`.replace('/slug/','/'), init);
}

export async function getProductsByTagSlug(
  slug: string,
  params: { page?: number; limit?: number } = {},
  init?: RequestInit,
): Promise<TagProductsResponse> {
  const sp = new URLSearchParams();
  if (params.page && params.page > 0) sp.set("page", String(params.page));
  if (params.limit && params.limit > 0) sp.set("limit", String(params.limit));
  const q = sp.toString();
  return apiFetch<TagProductsResponse>(
    `/api/v1/tags/${encodeURIComponent(slug)}/products${q ? `?${q}` : ""}`,
    init,
  );
}
