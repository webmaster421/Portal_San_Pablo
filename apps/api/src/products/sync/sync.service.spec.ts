import { ConflictException } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { SyncService } from "./sync.service";

describe("SyncService", () => {
  let service: SyncService;
  let prisma: any;

  beforeEach(() => {
    prisma = {
      category: { findUnique: jest.fn() },
      subcategory: { findMany: jest.fn() },
      tag: { findMany: jest.fn() },
      product: {
        upsert: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
        findMany: jest.fn(),
        count: jest.fn(),
        updateMany: jest.fn(),
      },
    };
    service = new SyncService(prisma);
    jest.clearAllMocks();
  });

  describe("tags relations", () => {
    it("sincroniza relaciones many-to-many de tags sin duplicados", async () => {
      prisma.tag.findMany.mockResolvedValue([
        { id: 1, payloadId: 10 },
        { id: 2, payloadId: 11 },
      ]);
      prisma.product.upsert.mockResolvedValue({ id: 99, payloadId: 1 });

      await service.upsertProduct({
        payloadId: 1,
        title: "P",
        slug: "p",
        isbn: "1",
        price: 1000,
        tagPayloadIds: [10, 11, 10],
      } as any);

      expect(prisma.product.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          update: expect.objectContaining({
            tags: { set: [{ id: 1 }, { id: 2 }] },
          }),
          create: expect.objectContaining({
            tags: { connect: [{ id: 1 }, { id: 2 }] },
          }),
        }),
      );
    });

    it("upsert por payloadId es idempotente (evento repetido no duplica)", async () => {
      prisma.product.upsert.mockResolvedValue({ id: 99, payloadId: 1 });
      const payload = { payloadId: 1, title: "P", slug: "p", isbn: "1", price: 1000 } as any;
      await service.upsertProduct(payload);
      await service.upsertProduct(payload);
      expect(prisma.product.upsert).toHaveBeenCalledTimes(2);
      expect(prisma.product.upsert.mock.calls[0][0].where).toEqual({ payloadId: 1 });
    });
  });

  describe("ownership SAP vs Payload (Fase 1)", () => {
    const basePayload = {
      payloadId: 77,
      title: "Titulo CMS",
      slug: "titulo-cms",
      isbn: "978-1-1111-1111-1",
      author: "Autor CMS",
      imageUrl: "https://img.test/p.png",
      categoryName: "Cat",
      categoryPayloadId: null,
      subcategoryPayloadIds: [],
      weight: 9.99,
      width: 10,
      height: 20,
      description: { blocks: [] },
      status: "published" as const,
      appliesTax: true,
      taxValue: 19,
      appliesShipping: true,
      pages: 321,
      keywords: ["k1"],
      tagPayloadIds: [],
      isNew: true,
      visible: true,
      inventory: 555,
      price: 12345,
    };

    it("A/C/D/B: update sincroniza precio CMS pero NO incluye otros campos SAP; create usa precio CMS y defaults SAP", async () => {
      prisma.product.upsert.mockResolvedValue({ id: 1, payloadId: 77 });

      await service.upsertProduct({ ...basePayload } as any);

      expect(prisma.product.upsert).toHaveBeenCalledTimes(1);
      const arg = prisma.product.upsert.mock.calls[0][0];

      // Update: precio sí se sincroniza (fuente CMS/storefront); otros SAP no.
      expect(arg.update.price).toBe(12345);
      expect(arg.update).not.toHaveProperty("inventory");
      expect(arg.update).not.toHaveProperty("appliesTax");
      expect(arg.update).not.toHaveProperty("taxValue");
      expect(arg.update).not.toHaveProperty("weight");

      // Create: precio desde CMS; defaults provisionales para otros SAP.
      expect(arg.create.price).toBe(12345);
      expect(arg.create.inventory).toBe(0);
      expect(arg.create.appliesTax).toBe(false);
      expect(arg.create.taxValue).toBeNull();
      expect(arg.create.weight).toBeNull();
    });

    it("B: update NO incluye inventory cuando falta o es 0", async () => {
      prisma.product.upsert.mockResolvedValue({ id: 1, payloadId: 77 });

      await service.upsertProduct({ ...basePayload, inventory: undefined } as any);
      const argMissing = prisma.product.upsert.mock.calls[0][0];
      expect(argMissing.update).not.toHaveProperty("inventory");
      expect(argMissing.create.inventory).toBe(0);

      jest.clearAllMocks();
      prisma.product.upsert.mockResolvedValue({ id: 1, payloadId: 77 });
      await service.upsertProduct({ ...basePayload, inventory: 0 } as any);
      const argZero = prisma.product.upsert.mock.calls[0][0];
      expect(argZero.update).not.toHaveProperty("inventory");
      expect(argZero.create.inventory).toBe(0);
    });

    it("E: campos editoriales Payload siguen actualizándose", async () => {
      prisma.category.findUnique.mockResolvedValue({ id: 5 });
      prisma.subcategory.findMany.mockResolvedValue([{ id: 8, payloadId: 80 }]);
      prisma.tag.findMany.mockResolvedValue([{ id: 9, payloadId: 90 }]);
      prisma.product.upsert.mockResolvedValue({ id: 1, payloadId: 77 });

      await service.upsertProduct({
        ...basePayload,
        categoryPayloadId: 50,
        subcategoryPayloadIds: [80],
        tagPayloadIds: [90],
      } as any);

      const arg = prisma.product.upsert.mock.calls[0][0];
      expect(arg.update).toMatchObject({
        title: "Titulo CMS",
        slug: "titulo-cms",
        isbn: "978-1-1111-1111-1",
        author: "Autor CMS",
        imageUrl: "https://img.test/p.png",
        categoryName: "Cat",
        categoryId: 5,
        description: { blocks: [] },
        status: "published",
        appliesShipping: true,
        pages: 321,
        keywords: ["k1"],
        isNew: true,
        visible: true,
        width: 10,
        height: 20,
      });
      expect(arg.update.subcategories).toEqual({ set: [{ id: 8 }] });
      expect(arg.update.tags).toEqual({ set: [{ id: 9 }] });
    });

    it("F: creación conserva comportamiento compatible (payloadId + editoriales) y defaults SAP", async () => {
      prisma.product.upsert.mockResolvedValue({ id: 10, payloadId: 77 });

      await service.upsertProduct({
        payloadId: 77,
        title: "Nuevo",
        slug: "nuevo",
        isbn: "ISBN-NUEVO",
        // sin price/inventory/tax/weight
      } as any);

      const arg = prisma.product.upsert.mock.calls[0][0];
      expect(arg.where).toEqual({ payloadId: 77 });
      expect(arg.create).toMatchObject({
        payloadId: 77,
        title: "Nuevo",
        slug: "nuevo",
        isbn: "ISBN-NUEVO",
        price: 0,
        inventory: 0,
        appliesTax: false,
        taxValue: null,
        weight: null,
      });
      expect(arg.update).not.toHaveProperty("price");
      expect(arg.update).not.toHaveProperty("inventory");
    });

    it("G: sincronizaciones repetidas no alteran campos comerciales", async () => {
      prisma.product.upsert.mockResolvedValue({ id: 1, payloadId: 77 });
      const p1 = { ...basePayload, price: 100, inventory: 1, appliesTax: false, taxValue: null, weight: 1 };
      const p2 = { ...basePayload, price: 999, inventory: 999, appliesTax: true, taxValue: 99, weight: 99, title: "T2" };

      await service.upsertProduct(p1 as any);
      await service.upsertProduct(p2 as any);

      expect(prisma.product.upsert).toHaveBeenCalledTimes(2);
      for (const call of prisma.product.upsert.mock.calls) {
        const arg = call[0];
        expect(arg.where).toEqual({ payloadId: 77 });
        // Precio se sincroniza desde CMS (fuente actual storefront).
        expect(arg.update.price).toBeDefined();
        expect(arg.update).not.toHaveProperty("inventory");
        expect(arg.update).not.toHaveProperty("appliesTax");
        expect(arg.update).not.toHaveProperty("taxValue");
        expect(arg.update).not.toHaveProperty("weight");
        expect(typeof arg.create.price).toBe("number");
        expect(arg.create.inventory).toBe(0);
        expect(arg.create.appliesTax).toBe(false);
        expect(arg.create.taxValue).toBeNull();
        expect(arg.create.weight).toBeNull();
      }
    });
  });

  describe("concurrencia upsert (P2002)", () => {
    const basePayload = {
      payloadId: 500,
      title: "Titulo",
      slug: "titulo",
      isbn: "ISBN-500",
      price: 999,
      inventory: 50,
      appliesTax: true,
      taxValue: 19,
      weight: 2,
      status: "published" as const,
    };

    const p2002 = (target: string[]) =>
      new Prisma.PrismaClientKnownRequestError("Unique constraint failed", {
        code: "P2002",
        clientVersion: "6.19.3",
        meta: { target },
      } as any);

    it("A: P2002 por payloadId reintenta una sola vez con mismos args y sin campos SAP no gestionados en update", async () => {
      prisma.product.upsert
        .mockRejectedValueOnce(p2002(["payloadId"]))
        .mockResolvedValueOnce({ id: 1, payloadId: 500 });

      const result = await service.upsertProduct(basePayload as any);

      expect(result).toEqual({ id: 1, payloadId: 500 });
      expect(prisma.product.upsert).toHaveBeenCalledTimes(2);

      const firstArgs = prisma.product.upsert.mock.calls[0][0];
      const secondArgs = prisma.product.upsert.mock.calls[1][0];
      expect(secondArgs).toEqual(firstArgs);

      for (const args of [firstArgs, secondArgs]) {
        expect(args.where).toEqual({ payloadId: 500 });
        expect(args.update.price).toBe(999);
        expect(args.update).not.toHaveProperty("inventory");
        expect(args.update).not.toHaveProperty("appliesTax");
        expect(args.update).not.toHaveProperty("taxValue");
        expect(args.update).not.toHaveProperty("weight");
        expect(args.create.price).toBe(999);
        expect(args.create.inventory).toBe(0);
        expect(args.create.appliesTax).toBe(false);
        expect(args.create.taxValue).toBeNull();
        expect(args.create.weight).toBeNull();
      }
    });

    it("B: P2002 por slug NO reintenta y conserva ConflictException", async () => {
      prisma.product.upsert.mockRejectedValueOnce(p2002(["slug"]));

      await expect(service.upsertProduct(basePayload as any)).rejects.toBeInstanceOf(ConflictException);
      expect(prisma.product.upsert).toHaveBeenCalledTimes(1);
    });

    it("C: P2002 por otro target NO reintenta indiscriminadamente", async () => {
      prisma.product.upsert.mockRejectedValueOnce(p2002(["isbn"]));

      await expect(service.upsertProduct(basePayload as any)).rejects.toBeInstanceOf(ConflictException);
      expect(prisma.product.upsert).toHaveBeenCalledTimes(1);
    });

    it("D: si el segundo intento falla, no hace tercer intento y propaga error controlado", async () => {
      prisma.product.upsert
        .mockRejectedValueOnce(p2002(["payloadId"]))
        .mockRejectedValueOnce(p2002(["payloadId"]));

      await expect(service.upsertProduct(basePayload as any)).rejects.toBeInstanceOf(ConflictException);
      expect(prisma.product.upsert).toHaveBeenCalledTimes(2);
    });
  });

  describe("resolución de relaciones (regresión de wiring)", () => {
    it("falla cuando la categoría no existe", async () => {
      prisma.category.findUnique.mockResolvedValue(null);
      await expect(service.upsertProduct({ payloadId: 1, title: "P", slug: "p", isbn: "1", categoryPayloadId: 99 } as any))
        .rejects.toMatchObject({ name: "NotFoundException" });
      expect(prisma.product.upsert).not.toHaveBeenCalled();
    });

    it("falla cuando falta una subcategoría", async () => {
      prisma.subcategory.findMany.mockResolvedValue([{ id: 1, payloadId: 10 }]);
      await expect(service.upsertProduct({ payloadId: 1, title: "P", slug: "p", isbn: "1", subcategoryPayloadIds: [10, 11] } as any))
        .rejects.toMatchObject({ name: "NotFoundException" });
      expect(prisma.product.upsert).not.toHaveBeenCalled();
    });

    it("fallback legacy por nombre/slug cuando no llegan tagPayloadIds", async () => {
      prisma.tag.findMany.mockResolvedValue([{ id: 2, name: "Fe", slug: "fe" }]);
      prisma.product.upsert.mockResolvedValue({ id: 1, payloadId: 1 });
      await service.upsertProduct({ payloadId: 1, title: "P", slug: "p", isbn: "1", tags: ["Fe"] } as any);
      expect(prisma.tag.findMany).toHaveBeenCalledWith({
        where: { OR: [{ name: { in: ["Fe"] } }, { slug: { in: ["Fe"] } }] },
        select: { id: true, name: true, slug: true },
      });
      expect(prisma.product.upsert.mock.calls[0][0].update.tags).toEqual({ set: [{ id: 2 }] });
    });

    it("gallery no definida no se incluye en update", async () => {
      prisma.product.upsert.mockResolvedValue({ id: 1, payloadId: 1 });
      await service.upsertProduct({ payloadId: 1, title: "P", slug: "p", isbn: "1" } as any);
      const update = prisma.product.upsert.mock.calls[0][0].update;
      expect(Object.prototype.hasOwnProperty.call(update, "galleryImageUrls")).toBe(false);
      expect(prisma.product.upsert.mock.calls[0][0].create.galleryImageUrls).toEqual([]);
    });
  });

  describe("deactivateProduct", () => {
    it("desactiva producto existente (visible=false, status=draft) sin borrar físicamente", async () => {
      prisma.product.findUnique.mockResolvedValue({ id: 5, payloadId: 77, visible: true, status: "published" });
      prisma.product.update.mockResolvedValue({ id: 5, payloadId: 77, visible: false, status: "draft" });

      const res = await service.deactivateProduct(77);

      expect(prisma.product.findUnique).toHaveBeenCalledWith({ where: { payloadId: 77 } });
      expect(prisma.product.update).toHaveBeenCalledWith({
        where: { payloadId: 77 },
        data: { visible: false, status: "draft" },
      });
      expect(res).toMatchObject({ id: 5, payloadId: 77, visible: false, status: "draft" });
    });

    it("lanza NotFound cuando el producto no existe", async () => {
      prisma.product.findUnique.mockResolvedValue(null);
      await expect(service.deactivateProduct(999)).rejects.toMatchObject({ name: "NotFoundException" });
      expect(prisma.product.update).not.toHaveBeenCalled();
    });
  });

  describe("reconcileProducts", () => {
    it("dryRun no modifica datos", async () => {
      prisma.product.count.mockResolvedValue(2);
      prisma.product.findMany.mockResolvedValue([
        { id: 10, payloadId: 3, slug: "o", title: "O", status: "published", visible: true },
      ]);

      const result = await service.reconcileProducts({ payloadIds: [1, 2], dryRun: true });

      expect(result.dryRun).toBe(true);
      expect(result.deactivatedCount).toBe(0);
      expect(result.orphans).toHaveLength(1);
      expect(prisma.product.updateMany).not.toHaveBeenCalled();
    });

    it("lista válida completa no desactiva productos", async () => {
      prisma.product.count.mockResolvedValue(2);
      prisma.product.findMany.mockResolvedValue([]);

      const result = await service.reconcileProducts({ payloadIds: [1, 2], dryRun: false });

      expect(result.blocked).toBe(false);
      expect(result.deactivatedCount).toBe(0);
      expect(prisma.product.updateMany).not.toHaveBeenCalled();
    });

    it("bloquea desactivación masiva sin confirmación explícita", async () => {
      prisma.product.count.mockResolvedValue(20);
      prisma.product.findMany.mockResolvedValue(
        Array.from({ length: 10 }, (_, i) => ({
          id: i + 1,
          payloadId: 100 + i,
          slug: `p-${i}`,
          title: `P${i}`,
          status: "published",
          visible: true,
        })),
      );

      const result = await service.reconcileProducts({ payloadIds: [1, 2], dryRun: false });

      expect(result.blocked).toBe(true);
      expect(result.requiresMassConfirmation).toBe(true);
      expect(result.deactivatedCount).toBe(0);
      expect(prisma.product.updateMany).not.toHaveBeenCalled();
    });

    it("permite desactivación masiva con confirmación explícita", async () => {
      prisma.product.count.mockResolvedValue(20);
      prisma.product.findMany.mockResolvedValue([
        { id: 10, payloadId: 3, slug: "o", title: "O", status: "published", visible: true },
        { id: 11, payloadId: 4, slug: "o2", title: "O2", status: "published", visible: true },
        { id: 12, payloadId: 5, slug: "o3", title: "O3", status: "published", visible: true },
        { id: 13, payloadId: 6, slug: "o4", title: "O4", status: "published", visible: true },
        { id: 14, payloadId: 7, slug: "o5", title: "O5", status: "published", visible: true },
        { id: 15, payloadId: 8, slug: "o6", title: "O6", status: "published", visible: true },
        { id: 16, payloadId: 9, slug: "o7", title: "O7", status: "published", visible: true },
        { id: 17, payloadId: 10, slug: "o8", title: "O8", status: "published", visible: true },
        { id: 18, payloadId: 11, slug: "o9", title: "O9", status: "published", visible: true },
        { id: 19, payloadId: 12, slug: "o10", title: "O10", status: "published", visible: true },
      ]);
      prisma.product.updateMany.mockResolvedValue({ count: 10 });

      const result = await service.reconcileProducts({
        payloadIds: [1, 2],
        dryRun: false,
        confirmMassDeactivation: true,
      });

      expect(result.blocked).toBe(false);
      expect(result.deactivatedCount).toBe(10);
      expect(prisma.product.updateMany).toHaveBeenCalledWith({
        where: { payloadId: { in: [3, 4, 5, 6, 7, 8, 9, 10, 11, 12] } },
        data: { visible: false, status: "draft" },
      });
    });
  });
});
