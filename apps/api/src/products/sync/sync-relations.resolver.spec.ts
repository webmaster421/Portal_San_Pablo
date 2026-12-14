import { NotFoundException } from "@nestjs/common";
import { resolveSyncCategoryId, resolveSyncSubcategoryConnect, resolveSyncTagConnect } from "./sync-relations.resolver";

describe("sync-relations.resolver", () => {
  it("resuelve categoría existente y falla si no existe", async () => {
    const prisma: any = { category: { findUnique: jest.fn() } };
    prisma.category.findUnique.mockResolvedValue({ id: 5 });
    await expect(resolveSyncCategoryId(prisma, { categoryPayloadId: 50 })).resolves.toBe(5);

    prisma.category.findUnique.mockResolvedValue(null);
    await expect(resolveSyncCategoryId(prisma, { categoryPayloadId: 99 })).rejects.toBeInstanceOf(NotFoundException);
  });

  it("retorna null cuando categoryPayloadId es null/undefined", async () => {
    const prisma: any = { category: { findUnique: jest.fn() } };
    await expect(resolveSyncCategoryId(prisma, { categoryPayloadId: null })).resolves.toBeNull();
    await expect(resolveSyncCategoryId(prisma, { categoryPayloadId: undefined })).resolves.toBeNull();
    expect(prisma.category.findUnique).not.toHaveBeenCalled();
  });

  it("resuelve subcategorías existentes y falla si falta alguna", async () => {
    const prisma: any = { subcategory: { findMany: jest.fn() } };
    prisma.subcategory.findMany.mockResolvedValue([{ id: 1, payloadId: 10 }, { id: 2, payloadId: 11 }]);
    await expect(resolveSyncSubcategoryConnect(prisma, { subcategoryPayloadIds: [10, 11], payloadId: 1 } as any))
      .resolves.toEqual([{ id: 1 }, { id: 2 }]);

    prisma.subcategory.findMany.mockResolvedValue([{ id: 1, payloadId: 10 }]);
    await expect(resolveSyncSubcategoryConnect(prisma, { subcategoryPayloadIds: [10, 11], payloadId: 1 } as any))
      .rejects.toBeInstanceOf(NotFoundException);
  });

  it("tags por payloadId: resuelve existentes y advierte parciales faltantes", async () => {
    const prisma: any = { tag: { findMany: jest.fn() } };
    const warn = jest.fn();
    prisma.tag.findMany.mockResolvedValue([{ id: 1, payloadId: 10 }]);

    const res = await resolveSyncTagConnect(prisma, { tagPayloadIds: [10, 11], payloadId: 7 } as any, warn);
    expect(res).toEqual([{ id: 1 }]);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toContain("11");
  });

  it("fallback legacy por nombre/slug cuando no llegan tagPayloadIds", async () => {
    const prisma: any = { tag: { findMany: jest.fn() } };
    const warn = jest.fn();
    prisma.tag.findMany.mockResolvedValue([{ id: 2, name: "Fe", slug: "fe" }]);

    const res = await resolveSyncTagConnect(prisma, { tags: [" Fe ", "fe"], payloadId: 7 } as any, warn);
    expect(res).toEqual([{ id: 2 }]);
    expect(prisma.tag.findMany).toHaveBeenCalledWith({
      where: { OR: [{ name: { in: ["Fe", "fe"] } }, { slug: { in: ["Fe", "fe"] } }] },
      select: { id: true, name: true, slug: true },
    });
    expect(warn).not.toHaveBeenCalled();
  });

  it("tagPayloadIds vacío hace fallback legacy por nombres (comportamiento actual)", async () => {
    const prisma: any = { tag: { findMany: jest.fn() } };
    const warn = jest.fn();
    prisma.tag.findMany.mockResolvedValue([{ id: 2, name: "Fe", slug: "fe" }]);
    const res = await resolveSyncTagConnect(prisma, { tagPayloadIds: [], tags: ["Fe"], payloadId: 7 } as any, warn);
    expect(res).toEqual([{ id: 2 }]);
    expect(prisma.tag.findMany).toHaveBeenCalledTimes(1);
  });
});
