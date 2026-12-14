import { NotFoundException } from "@nestjs/common";
import type { PrismaService } from "../../prisma/prisma.service";
import type { SyncProductInput } from "./sync.service";

export async function resolveSyncCategoryId(
  prisma: PrismaService,
  data: Pick<SyncProductInput, "categoryPayloadId">,
): Promise<number | null> {
  if (data.categoryPayloadId === undefined || data.categoryPayloadId === null) {
    return null;
  }
  const category = await prisma.category.findUnique({
    where: { payloadId: data.categoryPayloadId },
  });
  if (!category) {
    throw new NotFoundException(
      `Categoría con payloadId ${data.categoryPayloadId} no encontrada en PostgreSQL. Sincroniza la categoría antes que el producto.`,
    );
  }
  return category.id;
}

export async function resolveSyncSubcategoryConnect(
  prisma: PrismaService,
  data: Pick<SyncProductInput, "subcategoryPayloadIds" | "payloadId">,
): Promise<{ id: number }[]> {
  if (!Array.isArray(data.subcategoryPayloadIds) || data.subcategoryPayloadIds.length === 0) {
    return [];
  }
  const uniqueIds = Array.from(new Set(data.subcategoryPayloadIds));
  const subcategories = await prisma.subcategory.findMany({
    where: { payloadId: { in: uniqueIds } },
    select: { id: true, payloadId: true },
  });

  const foundPayloadIds = new Set(subcategories.map((s) => s.payloadId));
  const missing = uniqueIds.filter((id) => !foundPayloadIds.has(id));
  if (missing.length > 0) {
    throw new NotFoundException(
      `Subcategorías no encontradas en PostgreSQL para payloadIds [${missing.join(", ")}]. Sincroniza las subcategorías antes que el producto (producto payloadId=${data.payloadId}).`,
    );
  }

  return subcategories.map((s) => ({ id: s.id }));
}

export async function resolveSyncTagConnect(
  prisma: PrismaService,
  data: Pick<SyncProductInput, "tagPayloadIds" | "tags" | "payloadId">,
  warn: (message: string) => void,
): Promise<{ id: number }[]> {
  let tagIds: number[] = [];

  if (Array.isArray(data.tagPayloadIds) && data.tagPayloadIds.length > 0) {
    const uniqueTagPayloadIds = Array.from(
      new Set(
        data.tagPayloadIds.filter(
          (id): id is number => typeof id === "number" && Number.isFinite(id),
        ),
      ),
    );
    if (uniqueTagPayloadIds.length > 0) {
      const tags = await prisma.tag.findMany({
        where: { payloadId: { in: uniqueTagPayloadIds } },
        select: { id: true, payloadId: true },
      });
      const foundByPayloadId = new Map(tags.map((t) => [t.payloadId, t.id]));
      tagIds = uniqueTagPayloadIds
        .map((payloadId) => foundByPayloadId.get(payloadId))
        .filter((id): id is number => typeof id === "number");
      const missing = uniqueTagPayloadIds.filter((id) => !foundByPayloadId.has(id));
      if (missing.length > 0) {
        warn(
          `Tags no encontrados en PostgreSQL para producto payloadId=${data.payloadId}: [${missing.join(", ")}]. Se sincronizarán las asignaciones disponibles.`,
        );
      }
    }
  } else if (Array.isArray(data.tags)) {
    const uniqueNames = Array.from(
      new Set(
        data.tags
          .filter((t): t is string => typeof t === "string")
          .map((t) => t.trim())
          .filter((t) => t.length > 0),
      ),
    );
    if (uniqueNames.length > 0) {
      const tags = await prisma.tag.findMany({
        where: {
          OR: [
            { name: { in: uniqueNames } },
            { slug: { in: uniqueNames } },
          ],
        },
        select: { id: true, name: true, slug: true },
      });
      tagIds = Array.from(new Set(tags.map((t) => t.id)));
    }
  }

  return tagIds.map((id) => ({ id }));
}
