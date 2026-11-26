import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import type { SyncTagInput } from "./dto/sync-tag.dto";

export interface TagProductsQuery {
  page?: number;
  limit?: number;
}

@Injectable()
export class TagsService {
  private readonly logger = new Logger(TagsService.name);

  constructor(private readonly prisma: PrismaService) {}

  async upsertTag(data: SyncTagInput) {
    try {
      const result = await this.prisma.tag.upsert({
        where: { payloadId: data.payloadId },
        update: {
          name: data.name,
          slug: data.slug,
          description: data.description ?? null,
          active: data.active ?? true,
          seoTitle: data.seoTitle ?? null,
          seoDescription: data.seoDescription ?? null,
        },
        create: {
          payloadId: data.payloadId,
          name: data.name,
          slug: data.slug,
          description: data.description ?? null,
          active: data.active ?? true,
          seoTitle: data.seoTitle ?? null,
          seoDescription: data.seoDescription ?? null,
        },
      });

      this.logger.log(
        `Tag sincronizado: payloadId=${data.payloadId}, id=${result.id}`,
      );
      return result;
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === "P2002") {
          const target = (error.meta?.target as string[]) ?? [];
          throw new ConflictException(
            `Conflicto de datos al sincronizar tag payloadId ${data.payloadId}: campo único duplicado (${target.join(", ")}).`,
          );
        }
      }
      this.logger.error(
        `Error sincronizando tag payloadId=${data.payloadId}`,
        error,
      );
      throw error;
    }
  }

  async deactivateTag(payloadId: number): Promise<boolean> {
    const result = await this.prisma.tag.updateMany({
      where: { payloadId },
      data: { active: false },
    });
    return result.count > 0;
  }

  async findAll() {
    return this.prisma.tag.findMany({
      where: { active: true },
      orderBy: { name: "asc" },
      select: {
        id: true,
        payloadId: true,
        name: true,
        slug: true,
        description: true,
        active: true,
        seoTitle: true,
        seoDescription: true,
        createdAt: true,
        updatedAt: true,
      },
    });
  }

  async findBySlug(slug: string) {
    const tag = await this.prisma.tag.findFirst({
      where: { slug, active: true },
      select: {
        id: true,
        payloadId: true,
        name: true,
        slug: true,
        description: true,
        active: true,
        seoTitle: true,
        seoDescription: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!tag) {
      throw new NotFoundException(`Tag con slug "${slug}" no encontrado`);
    }

    return tag;
  }

  async findProductsByTagSlug(slug: string, query: TagProductsQuery = {}) {
    const tag = await this.findBySlug(slug);

    const page =
      Number.isFinite(query.page) && (query.page ?? 0) > 0
        ? Math.floor(query.page!)
        : 1;
    const rawLimit =
      Number.isFinite(query.limit) && (query.limit ?? 0) > 0
        ? Math.floor(query.limit!)
        : 12;
    const limit = Math.min(Math.max(rawLimit, 1), 100);
    const skip = (page - 1) * limit;

    const where: Prisma.ProductWhereInput = {
      status: "published",
      visible: true,
      tags: { some: { id: tag.id } },
    };

    const [products, total] = await this.prisma.$transaction([
      this.prisma.product.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
        include: {
          tags: {
            where: { active: true },
            select: { id: true, name: true, slug: true },
          },
        },
      }),
      this.prisma.product.count({ where }),
    ]);

    return {
      tag,
      products,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }
}
