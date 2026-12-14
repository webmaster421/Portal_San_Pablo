"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { CategoryProductsPriceBounds } from "@/types/product";
import {
  clampPriceRange,
  getQuickPriceRanges,
  type FilterState,
  type PriceBounds,
  type SortOption,
} from "@/lib/catalog-filters";

function parseSort(value: string | null): SortOption {
  switch (value) {
    case "newest":
    case "price-asc":
    case "price-desc":
    case "name-asc":
    case "popular":
      return value;
    default:
      return "popular";
  }
}

function parseNumberParam(value: string | null): number | undefined {
  if (value == null || value === "") return undefined;
  const n = Number(value);
  return Number.isFinite(n) ? n : undefined;
}

function parseListParam(value: string | null): string[] {
  if (!value) return [];
  return value
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean);
}

function buildQueryString(params: {
  page?: number;
  sort?: SortOption;
  q?: string;
  minPrice?: number;
  maxPrice?: number;
  tags?: string[];
  features?: string[];
}): string {
  const sp = new URLSearchParams();
  const page = params.page && params.page > 1 ? params.page : undefined;
  if (page) sp.set("page", String(page));
  if (params.sort && params.sort !== "popular") sp.set("sort", params.sort);
  if (params.q && params.q.trim()) sp.set("q", params.q.trim());
  if (typeof params.minPrice === "number" && Number.isFinite(params.minPrice)) {
    sp.set("minPrice", String(params.minPrice));
  }
  if (typeof params.maxPrice === "number" && Number.isFinite(params.maxPrice)) {
    sp.set("maxPrice", String(params.maxPrice));
  }
  if (params.tags && params.tags.length > 0) sp.set("tags", params.tags.join(","));
  if (params.features && params.features.length > 0) sp.set("features", params.features.join(","));
  const qs = sp.toString();
  return qs ? `?${qs}` : "";
}

export function useCatalogFilters({
  page,
  totalPages,
  priceBounds,
  availableTags,
}: {
  page: number;
  totalPages: number;
  priceBounds: CategoryProductsPriceBounds;
  availableTags: string[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const [mobileOpen, setMobileOpen] = useState(false);

  const bounds: PriceBounds = useMemo(
    () => ({
      min: 0,
      max: priceBounds.hasValidPrices ? priceBounds.max : 0,
      hasValidPrices: priceBounds.hasValidPrices,
      allSame: priceBounds.allSame,
    }),
    [priceBounds],
  );
  const quickRanges = useMemo(() => getQuickPriceRanges(bounds), [bounds]);

  const urlSort = parseSort(searchParams.get("sort"));
  const urlQ = (searchParams.get("q") ?? "").trim();
  const urlMin = parseNumberParam(searchParams.get("minPrice"));
  const urlMax = parseNumberParam(searchParams.get("maxPrice"));
  const urlTags = parseListParam(searchParams.get("tags"));
  const urlFeatures = parseListParam(searchParams.get("features"));

  const effectiveMin =
    bounds.hasValidPrices && urlMin != null ? Math.max(0, Math.min(urlMin, bounds.max)) : bounds.hasValidPrices ? 0 : null;
  const effectiveMax =
    bounds.hasValidPrices && urlMax != null ? Math.max(0, Math.min(urlMax, bounds.max)) : bounds.hasValidPrices ? bounds.max : null;
  const clamped = bounds.hasValidPrices && effectiveMin != null && effectiveMax != null
    ? clampPriceRange(effectiveMin, effectiveMax, bounds)
    : { min: effectiveMin, max: effectiveMax };

  const [sliderMin, setSliderMin] = useState<number | null>(clamped.min);
  const [sliderMax, setSliderMax] = useState<number | null>(clamped.max);
  const [searchInput, setSearchInput] = useState(urlQ);
  const searchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setSliderMin(clamped.min);
    setSliderMax(clamped.max);
  }, [clamped.min, clamped.max, bounds.max, bounds.hasValidPrices]);

  useEffect(() => {
    setSearchInput(urlQ);
  }, [urlQ]);

  const sidebarState: FilterState = {
    sort: urlSort,
    priceMin: sliderMin,
    priceMax: sliderMax,
    selectedTags: urlTags,
    selectedFeatures: urlFeatures,
    searchQuery: searchInput,
  };

  const navigateWith = (updates: {
    page?: number;
    sort?: SortOption;
    q?: string;
    minPrice?: number | null;
    maxPrice?: number | null;
    tags?: string[];
    features?: string[];
  }, options?: { resetPage?: boolean }) => {
    const nextPage = options?.resetPage ? 1 : (updates.page ?? page);
    const nextSort = updates.sort ?? urlSort;
    const nextQ = updates.q !== undefined ? updates.q : urlQ;
    const nextMin = updates.minPrice !== undefined ? updates.minPrice : (urlMin ?? null);
    const nextMax = updates.maxPrice !== undefined ? updates.maxPrice : (urlMax ?? null);
    const nextTags = updates.tags ?? urlTags;
    const nextFeatures = updates.features ?? urlFeatures;

    const qs = buildQueryString({
      page: nextPage,
      sort: nextSort,
      q: nextQ || undefined,
      minPrice: nextMin ?? undefined,
      maxPrice: nextMax ?? undefined,
      tags: nextTags,
      features: nextFeatures,
    });
    const href = `${pathname}${qs}`;
    startTransition(() => {
      router.replace(href, { scroll: false });
    });
  };

  const handleSortChange = (sort: SortOption) => {
    navigateWith({ sort, page: 1 }, { resetPage: true });
  };

  const handlePriceMinChange = (value: number) => {
    if (!bounds.hasValidPrices) return;
    const max = sliderMax ?? bounds.max;
    const c = clampPriceRange(value, max, bounds);
    setSliderMin(c.min);
    setSliderMax(c.max);
  };

  const handlePriceMaxChange = (value: number) => {
    if (!bounds.hasValidPrices) return;
    const min = sliderMin ?? 0;
    const c = clampPriceRange(min, value, bounds);
    setSliderMin(c.min);
    setSliderMax(c.max);
  };

  const commitPriceFilter = () => {
    if (!bounds.hasValidPrices) return;
    const min = sliderMin ?? 0;
    const max = sliderMax ?? bounds.max;
    // If full range selected, omit params to keep URL clean
    const isFull = Math.abs(min - 0) < 0.0001 && Math.abs(max - bounds.max) < 0.0001;
    navigateWith(
      { minPrice: isFull ? null : min, maxPrice: isFull ? null : max, page: 1 },
      { resetPage: true },
    );
  };

  const handleQuickRangeSelect = (min: number, max: number) => {
    if (!bounds.hasValidPrices) return;
    const c = clampPriceRange(min, max, bounds);
    setSliderMin(c.min);
    setSliderMax(c.max);
    const isFull = Math.abs(c.min - 0) < 0.0001 && Math.abs(c.max - bounds.max) < 0.0001;
    navigateWith(
      { minPrice: isFull ? null : c.min, maxPrice: isFull ? null : c.max, page: 1 },
      { resetPage: true },
    );
  };

  const handleToggleTag = (tag: string) => {
    const key = tag.toLocaleLowerCase();
    const exists = urlTags.some((t) => t.toLocaleLowerCase() === key);
    const next = exists
      ? urlTags.filter((t) => t.toLocaleLowerCase() !== key)
      : [...urlTags, tag];
    navigateWith({ tags: next, page: 1 }, { resetPage: true });
  };

  const handleToggleFeature = (featureId: string) => {
    const exists = urlFeatures.includes(featureId);
    const next = exists ? urlFeatures.filter((f) => f !== featureId) : [...urlFeatures, featureId];
    navigateWith({ features: next, page: 1 }, { resetPage: true });
  };

  const handleSearchChange = (value: string) => {
    setSearchInput(value);
    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    searchDebounceRef.current = setTimeout(() => {
      navigateWith({ q: value.trim(), page: 1 }, { resetPage: true });
    }, 400);
  };

  useEffect(() => {
    return () => {
      if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    };
  }, []);

  const handleClearAll = () => {
    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    setSearchInput("");
    setSliderMin(bounds.hasValidPrices ? 0 : null);
    setSliderMax(bounds.hasValidPrices ? bounds.max : null);
    navigateWith(
      { sort: "popular", q: "", minPrice: null, maxPrice: null, tags: [], features: [], page: 1 },
      { resetPage: true },
    );
  };

  const handlePageChange = (nextPage: number) => {
    if (nextPage < 1 || (totalPages > 0 && nextPage > totalPages)) return;
    navigateWith({ page: nextPage });
  };

  const sidebarProps = {
    state: sidebarState,
    bounds,
    availableTags,
    quickRanges,
    onSortChange: handleSortChange,
    onPriceMinChange: handlePriceMinChange,
    onPriceMaxChange: handlePriceMaxChange,
    onQuickRangeSelect: handleQuickRangeSelect,
    onToggleTag: handleToggleTag,
    onToggleFeature: handleToggleFeature,
    onClearAll: handleClearAll,
    onPriceCommit: commitPriceFilter,
  };

  return {
    isPending,
    mobileOpen,
    setMobileOpen,
    sidebarProps,
    handleSearchChange,
    handleClearAll,
    handlePageChange,
  };
}
