import { Injectable, BadRequestException, ConflictException, Logger, NotFoundException } from "@nestjs/common";
import { Prisma, Subcategory } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import type { SyncSubcategoryInput } from "./dto/sync-subcategory.dto";

@Injectable()
export class SubcategoriesService {
  private readonly logger = new Logger(SubcategoriesService.name);

  constructor(private readonly prisma: PrismaService) {}

  async upsertSubcategory(data: SyncSubcategoryInput): Promise<Subcategory> {
    const categoryPayloadIdProvided = data.categoryPayloadId !== undefined;
    let categoryId: number | null = null;

    if (categoryPayloadIdProvided && data.categoryPayloadId !== null) {
      const category = await this.prisma.category.findUnique({
        where: { payloadId: data.categoryPayloadId },
        select: { id: true },
      });

      if (!category) {
        throw new BadRequestException(
          `No se pudo resolver la categoria principal para la subcategoria payloadId=${data.payloadId} (categoryPayloadId=${data.categoryPayloadId}).`,
        );
      }

      categoryId = category.id;
    }

    try {
      const categoryUpdate = { categoryId };
      const categoryCreate = { categoryId };

      const result = await this.prisma.subcategory.upsert({
        where: { payloadId: data.payloadId },
        update: {
          name: data.name,
          slug: data.slug,
          description: data.description ?? null,
          published: data.published ?? true,
          showOnHome: data.showOnHome ?? false,
          order: data.order ?? 0,
          ...categoryUpdate,
        },
        create: {
          payloadId: data.payloadId,
          name: data.name,
          slug: data.slug,
          description: data.description ?? null,
          published: data.published ?? true,
          showOnHome: data.showOnHome ?? false,
          order: data.order ?? 0,
          ...categoryCreate,
        },
      });

      this.logger.log(
        `Subcategoria sincronizada: payloadId=${data.payloadId}, id=${result.id}`,
      );

      return result;
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        const target = (error.meta?.target as string[]) ?? [];
        this.logger.warn(
          `Conflicto de unicidad sincronizando subcategoria payloadId=${data.payloadId}: ${target.join(", ")}`,
        );
        throw new ConflictException(
          `Conflicto de datos al sincronizar subcategoria payloadId ${data.payloadId}: campo unico duplicado (${target.join(", ")}).`,
        );
      }
      this.logger.error(
        `Error sincronizando subcategoria payloadId=${data.payloadId}`,
        error as Error,
      );
      throw error;
    }
  }

  async deactivateSubcategory(payloadId: number): Promise<boolean> {
    try {
      const result = await this.prisma.subcategory.updateMany({
        where: { payloadId },
        data: { published: false },
      });

      if (result.count > 0) {
        this.logger.log(
          `Subcategoria desactivada: payloadId=${payloadId}, filas=${result.count}`,
        );
      }

      return result.count > 0;
    } catch (error) {
      this.logger.error(
        `Error desactivando subcategoria payloadId=${payloadId}`,
        error as Error,
      );
      throw error;
    }
  }

  async findPublished(params?: { categoryId?: number; showOnHome?: boolean }) {
    return this.prisma.subcategory.findMany({
      where: {
        published: true,
        OR: [
          { categoryId: null },
          { category: { is: { active: true } } },
        ],
        ...(params?.categoryId ? { categoryId: params.categoryId } : {}),
        ...(params?.showOnHome !== undefined ? { showOnHome: params.showOnHome } : {}),
      },
      orderBy: { order: "asc" },
      include: {
        category: {
          select: { id: true, name: true, slug: true },
        },
      },
    });
  }

  async findPublishedBySlug(slug: string) {
    const subcategory = await this.prisma.subcategory.findFirst({
      where: {
        slug,
        published: true,
        OR: [
          { categoryId: null },
          { category: { is: { active: true } } },
        ],
      },
      include: {
        category: {
          select: { id: true, name: true, slug: true },
        },
      },
    });

    if (!subcategory) {
      throw new NotFoundException(`Subcategoria con slug "${slug}" no encontrada`);
    }

    return subcategory;
  }

  async findBySlugIncludingUnpublished(slug: string) {
    return this.prisma.subcategory.findUnique({
      where: { slug },
      include: {
        category: {
          select: { id: true, name: true, slug: true },
        },
      },
    });
  }

  async findOnePublished(id: number) {
    const subcategory = await this.prisma.subcategory.findFirst({
      where: {
        id,
        published: true,
        OR: [
          { categoryId: null },
          { category: { is: { active: true } } },
        ],
      },
      include: {
        category: {
          select: { id: true, name: true, slug: true },
        },
      },
    });

    if (!subcategory) {
      throw new NotFoundException(`Subcategoria con id ${id} no encontrada`);
    }

    return subcategory;
  }
}
