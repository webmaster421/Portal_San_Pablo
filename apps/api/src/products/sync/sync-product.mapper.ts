import { Prisma } from "@prisma/client";
import type { SyncProductInput } from "./sync.service";

export const SAP_COMMERCIAL_CREATE_DEFAULTS = {
  price: 0,
  inventory: 0,
  appliesTax: false,
  taxValue: null as number | null,
  weight: null as number | null,
};

export function normalizeSyncGalleryImageUrls(galleryImageUrls: string[] | null | undefined): string[] {
  if (!Array.isArray(galleryImageUrls)) return [];
  return Array.from(
    new Set(
      galleryImageUrls
        .filter((url): url is string => typeof url === "string")
        .map((url) => url.trim())
        .filter((url) => url.length > 0),
    ),
  );
}

export function buildSyncProductCreateData(args: {
  data: SyncProductInput;
  categoryId: number | null;
  subcategoryConnect: { id: number }[];
  tagConnect: { id: number }[];
}): Prisma.ProductUncheckedCreateInput {
  const { data, categoryId, subcategoryConnect, tagConnect } = args;
  const normalizedGalleryImageUrls = normalizeSyncGalleryImageUrls(data.galleryImageUrls);

  return {
    payloadId: data.payloadId,
    title: data.title,
    slug: data.slug,
    isbn: data.isbn,
    author: data.author ?? null,
    ...SAP_COMMERCIAL_CREATE_DEFAULTS,
    // El precio se toma desde CMS/Payload (fuente actual del catálogo).
    // Se mantiene el default solo como respaldo si no viene informado.
    price: data.price ?? SAP_COMMERCIAL_CREATE_DEFAULTS.price,
    imageUrl: data.imageUrl ?? null,
    galleryImageUrls: normalizedGalleryImageUrls,
    categoryName: data.categoryName ?? null,
    categoryId,
    width: data.width ?? null,
    height: data.height ?? null,
    description:
      data.description === null
        ? Prisma.DbNull
        : data.description ?? Prisma.DbNull,
    status: data.status ?? "draft",
    appliesShipping: data.appliesShipping ?? false,
    pages: data.pages ?? null,
    keywords: data.keywords ?? [],
    tags: { connect: tagConnect } as any,
    isNew: data.isNew ?? false,
    visible: data.visible ?? true,
    subcategories: { connect: subcategoryConnect },
  };
}

export function buildSyncProductUpdateData(args: {
  data: SyncProductInput;
  categoryId: number | null;
  subcategoryConnect: { id: number }[];
  tagConnect: { id: number }[];
}): Prisma.ProductUncheckedUpdateInput {
  const { data, categoryId, subcategoryConnect, tagConnect } = args;
  const galleryImageUrlsProvided = data.galleryImageUrls !== undefined;
  const normalizedGalleryImageUrls = normalizeSyncGalleryImageUrls(data.galleryImageUrls);

  const updateData: Prisma.ProductUncheckedUpdateInput = {
    title: data.title,
    slug: data.slug,
    isbn: data.isbn,
    author: data.author ?? null,
    imageUrl: data.imageUrl ?? null,
    ...(galleryImageUrlsProvided ? { galleryImageUrls: normalizedGalleryImageUrls } : {}),
    detailAmbientImageUrl: data.detailAmbientImageUrl ?? null,
    categoryName: data.categoryName ?? null,
    categoryId,
    width: data.width ?? null,
    height: data.height ?? null,
    description:
      data.description === null
        ? Prisma.DbNull
        : data.description ?? Prisma.DbNull,
    status: data.status ?? "draft",
    appliesShipping: data.appliesShipping ?? false,
    pages: data.pages ?? null,
    keywords: data.keywords ?? [],
    tags: { set: tagConnect } as any,
    isNew: data.isNew ?? false,
    visible: data.visible ?? true,
    subcategories: { set: subcategoryConnect },
  };

  // Precio: CMS/Payload es la fuente actual del precio en storefront.
  if (data.price !== undefined) {
    updateData.price = data.price;
  }

  // Defensa explicita: campos SAP no gestionados por CMS en esta fase.
  delete (updateData as Record<string, unknown>).inventory;
  delete (updateData as Record<string, unknown>).appliesTax;
  delete (updateData as Record<string, unknown>).taxValue;
  delete (updateData as Record<string, unknown>).weight;

  return updateData;
}
