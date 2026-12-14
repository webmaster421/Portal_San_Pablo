import type { GetProductsByCategoryParams } from "@/types/product";

export function getSingleSearchParam(
  value: string | string[] | undefined,
): string | undefined {
  if (Array.isArray(value)) return value[0];
  return value;
}

export function parsePositiveIntParam(value: string | undefined, fallback: number): number {
  if (!value) return fallback;
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return fallback;
  return Math.floor(n);
}

export function parseOptionalNumberParam(value: string | undefined): number | undefined {
  if (value == null || value === "") return undefined;
  const n = Number(value);
  return Number.isFinite(n) ? n : undefined;
}

export function parseListSearchParam(value: string | string[] | undefined): string[] {
  if (value == null) return [];
  const arr = Array.isArray(value) ? value : value.split(",");
  return arr.map((v) => v.trim()).filter(Boolean);
}

export function hasActiveCatalogFilters(params: GetProductsByCategoryParams): boolean {
  return Boolean(
    (params.q && params.q.trim()) ||
      params.minPrice != null ||
      params.maxPrice != null ||
      (params.tags && params.tags.length > 0) ||
      (params.features && params.features.length > 0),
  );
}
