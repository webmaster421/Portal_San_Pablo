import { Prisma } from "@prisma/client";
import { buildSyncProductCreateData, buildSyncProductUpdateData, normalizeSyncGalleryImageUrls } from "./sync-product.mapper";

describe("sync-product.mapper", () => {
  const baseData: any = {
    payloadId: 10,
    title: "Titulo",
    slug: "titulo",
    isbn: "ISBN-1",
    author: "Autor",
    imageUrl: "https://img.test/a.png",
    categoryName: "Cat",
    width: 10,
    height: 20,
    description: { blocks: [] },
    status: "published",
    appliesShipping: true,
    pages: 100,
    keywords: ["k1"],
    isNew: true,
    visible: true,
  };

  it("normaliza gallery: definida, vacía y no definida", () => {
    expect(normalizeSyncGalleryImageUrls([" a ", "", "a", "b"] as any)).toEqual(["a", "b"]);
    expect(normalizeSyncGalleryImageUrls([])).toEqual([]);
    expect(normalizeSyncGalleryImageUrls(undefined)).toEqual([]);
    expect(normalizeSyncGalleryImageUrls(null)).toEqual([]);
  });

  it("create usa precio de CMS y defaults SAP para campos no gestionados; gallery normalizada", () => {
    const create = buildSyncProductCreateData({
      data: { ...baseData, galleryImageUrls: [" x ", "x", "y"], price: 999, inventory: 5, appliesTax: true, taxValue: 19, weight: 2 },
      categoryId: 7,
      subcategoryConnect: [{ id: 3 }],
      tagConnect: [{ id: 1 }],
    } as any);

    expect(create).toMatchObject({
      payloadId: 10,
      title: "Titulo",
      slug: "titulo",
      isbn: "ISBN-1",
      author: "Autor",
      price: 999,
      inventory: 0,
      appliesTax: false,
      taxValue: null,
      weight: null,
      galleryImageUrls: ["x", "y"],
      categoryId: 7,
      status: "published",
      visible: true,
      keywords: ["k1"],
    });
    expect((create as any).tags).toEqual({ connect: [{ id: 1 }] });
    expect((create as any).subcategories).toEqual({ connect: [{ id: 3 }] });
  });

  it("update sincroniza precio de CMS pero NO incluye otros campos SAP no gestionados", () => {
    const update = buildSyncProductUpdateData({
      data: { ...baseData, price: 999, inventory: 5, appliesTax: true, taxValue: 19, weight: 2 },
      categoryId: 7,
      subcategoryConnect: [{ id: 3 }],
      tagConnect: [{ id: 1 }],
    } as any);

    expect(update.price).toBe(999);
    expect(update).not.toHaveProperty("inventory");
    expect(update).not.toHaveProperty("appliesTax");
    expect(update).not.toHaveProperty("taxValue");
    expect(update).not.toHaveProperty("weight");
    expect((update as any).tags).toEqual({ set: [{ id: 1 }] });
    expect((update as any).subcategories).toEqual({ set: [{ id: 3 }] });
  });

  it("gallery: update solo la incluye cuando está definida; undefined no la toca", () => {
    const withGallery = buildSyncProductUpdateData({
      data: { ...baseData, galleryImageUrls: ["a"] },
      categoryId: null,
      subcategoryConnect: [],
      tagConnect: [],
    } as any);
    expect(withGallery.galleryImageUrls).toEqual(["a"]);

    const withoutGallery = buildSyncProductUpdateData({
      data: { ...baseData },
      categoryId: null,
      subcategoryConnect: [],
      tagConnect: [],
    } as any);
    expect(Object.prototype.hasOwnProperty.call(withoutGallery, "galleryImageUrls")).toBe(false);
  });

  it("maneja description null/undefined y otros nullables", () => {
    const nullDesc = buildSyncProductUpdateData({
      data: { ...baseData, description: null, author: null, imageUrl: null, categoryName: null, width: null, height: null, pages: null },
      categoryId: null,
      subcategoryConnect: [],
      tagConnect: [],
    } as any);
    expect(nullDesc.description).toBe(Prisma.DbNull);
    expect(nullDesc.author).toBeNull();

    const undefinedDescCreate = buildSyncProductCreateData({
      data: { payloadId: 1, title: "T", slug: "s", isbn: "i" },
      categoryId: null,
      subcategoryConnect: [],
      tagConnect: [],
    } as any);
    expect(undefinedDescCreate.description).toBe(Prisma.DbNull);
    expect(undefinedDescCreate.status).toBe("draft");
    expect(undefinedDescCreate.visible).toBe(true);
  });
});
