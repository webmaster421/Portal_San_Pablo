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
