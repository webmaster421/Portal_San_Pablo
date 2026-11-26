import { BadRequestException, NotFoundException } from "@nestjs/common";
import { TagsService } from "./tags.service";

describe("TagsService", () => {
  let service: TagsService;
  let prisma: any;

  beforeEach(() => {
    prisma = {
      tag: {
        upsert: jest.fn(),
        updateMany: jest.fn(),
        findMany: jest.fn(),
        findFirst: jest.fn(),
      },
      product: {
        findMany: jest.fn(),
        count: jest.fn(),
      },
      $transaction: jest.fn(),
    };
    service = new TagsService(prisma);
    jest.clearAllMocks();
  });

  it("crea/actualiza tag por sincronización (upsert idempotente por payloadId)", async () => {
    prisma.tag.upsert.mockResolvedValue({ id: 1, payloadId: 10, slug: "tag" });
    await service.upsertTag({ payloadId: 10, name: "Tag", slug: "tag", active: true });
    await service.upsertTag({ payloadId: 10, name: "Tag 2", slug: "tag-2", active: true });
    expect(prisma.tag.upsert).toHaveBeenCalledTimes(2);
    expect(prisma.tag.upsert).toHaveBeenNthCalledWith(1, expect.objectContaining({ where: { payloadId: 10 } }));
  });

  it("findBySlug solo devuelve tags activos", async () => {
    prisma.tag.findFirst.mockResolvedValue(null);
    await expect(service.findBySlug("inactivo")).rejects.toThrow(NotFoundException);
    expect(prisma.tag.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { slug: "inactivo", active: true } }),
    );
  });

  it("findAll solo devuelve tags activos", async () => {
    prisma.tag.findMany.mockResolvedValue([]);
    await service.findAll();
    expect(prisma.tag.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { active: true } }),
    );
  });

  it("productos por tag: excluye no publicados/no visibles y pagina", async () => {
    prisma.tag.findFirst.mockResolvedValue({ id: 5, slug: "nuevo", active: true });
    prisma.$transaction.mockResolvedValue([[{ id: 1 }], 21]);

    const result = await service.findProductsByTagSlug("nuevo", { page: 2, limit: 10 });

    expect(prisma.$transaction).toHaveBeenCalled();
    const findManyArg = prisma.product.findMany.mock.calls[0][0];
    expect(findManyArg.where).toEqual({
      status: "published",
      visible: true,
      tags: { some: { id: 5 } },
    });
    expect(findManyArg.skip).toBe(10);
    expect(findManyArg.take).toBe(10);
    expect(result.meta).toEqual({ page: 2, limit: 10, total: 21, totalPages: 3 });
  });

  it("tag inexistente lanza NotFoundException", async () => {
    prisma.tag.findFirst.mockResolvedValue(null);
    await expect(service.findProductsByTagSlug("nope", {})).rejects.toThrow(NotFoundException);
  });

  it("paginación limita límite máximo", async () => {
    prisma.tag.findFirst.mockResolvedValue({ id: 1, slug: "t", active: true });
    prisma.$transaction.mockResolvedValue([[], 0]);
    await service.findProductsByTagSlug("t", { page: 1, limit: 999 });
    expect(prisma.product.findMany.mock.calls[0][0].take).toBe(100);
  });

  it("deactivateTag es idempotente/logical", async () => {
    prisma.tag.updateMany.mockResolvedValue({ count: 1 });
    await expect(service.deactivateTag(10)).resolves.toBe(true);
    prisma.tag.updateMany.mockResolvedValue({ count: 0 });
    await expect(service.deactivateTag(10)).resolves.toBe(false);
  });
});
