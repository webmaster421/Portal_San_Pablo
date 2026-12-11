import { Injectable, NotFoundException, ConflictException, Logger } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";
import { Prisma } from "@prisma/client";

/**
 * Entrada de sincronización enviada desde Payload CMS.
 * Campos editoriales/identidad obligatorios para el flujo actual.
 * Campos comerciales SAP se aceptan por compatibilidad pero NO se persisten
 * (ownership SAP). Solo se aplican defaults provisionales en creación.
 */
export interface SyncProductInput {
  payloadId: number;
  title: string;
  slug: string;
  isbn: string;
  author?: string | null;
  price?: number;
  imageUrl?: string | null;
  galleryImageUrls?: string[] | null;
  categoryName?: string | null;
  categoryPayloadId?: number | null;
  subcategoryPayloadIds?: number[] | null;
  weight?: number | null;
  width?: number | null;
  height?: number | null;
  description?: unknown;
  status?: "draft" | "published";
  appliesTax?: boolean;
  taxValue?: number | null;
  appliesShipping?: boolean;
  pages?: number | null;
  keywords?: string[];
  tags?: string[];
  tagPayloadIds?: number[] | null;
  isNew?: boolean;
  visible?: boolean;
  inventory?: number;
}

const SAP_COMMERCIAL_CREATE_DEFAULTS = {
  price: 0,
  inventory: 0,
  appliesTax: false,
  taxValue: null as number | null,
  weight: null as number | null,
} as const;

/**
 * Servicio de sincronización unidireccional Payload → NestJS.
 * Reutiliza PrismaService existente: no crea segunda conexión a PostgreSQL.
 * Operaciones idempotentes mediante upsert por payloadId.
 */
@Injectable()
export class SyncService {
  private readonly logger = new Logger(SyncService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Crea o actualiza un producto sincronizado desde Payload.
   * Idempotente: mismo payloadId actualiza el registro existente.
   */
  async upsertProduct(data: SyncProductInput) {
    try {
      // Resolver categoryId a partir de categoryPayloadId si se proporciona.
      // Si la categoría no existe en PostgreSQL, se deja categoryId=null y se registra advertencia.
      let categoryId: number | null = null;
      if (data.categoryPayloadId !== undefined && data.categoryPayloadId !== null) {
        const category = await this.prisma.category.findUnique({
          where: { payloadId: data.categoryPayloadId },
          select: { id: true },
        });
        if (category) {
          categoryId = category.id;
        } else {
          this.logger.warn(
            `Categoría con payloadId=${data.categoryPayloadId} no encontrada en PostgreSQL. Producto payloadId=${data.payloadId} se sincronizará sin categoría (categoryId=null).`,
          );
        }
      }

      // Resolver subcategorías por payloadId. Si alguna no existe, se omite y se registra advertencia.
      let subcategoryIds: number[] = [];
      if (Array.isArray(data.subcategoryPayloadIds)) {
        const uniquePayloadIds = Array.from(
          new Set(
            data.subcategoryPayloadIds.filter(
              (id): id is number => typeof id === "number" && Number.isFinite(id),
            ),
          ),
        );

        if (uniquePayloadIds.length > 0) {
          const subcategories = await this.prisma.subcategory.findMany({
            where: { payloadId: { in: uniquePayloadIds } },
            select: { id: true, payloadId: true },
          });

          const foundByPayloadId = new Map(subcategories.map((s) => [s.payloadId, s.id]));
          subcategoryIds = uniquePayloadIds
            .map((payloadId) => foundByPayloadId.get(payloadId))
            .filter((id): id is number => typeof id === "number");

          const missing = uniquePayloadIds.filter((payloadId) => !foundByPayloadId.has(payloadId));
          if (missing.length > 0) {
            this.logger.warn(
              `Subcategorías no encontradas en PostgreSQL para producto payloadId=${data.payloadId}: [${missing.join(", ")}]. Se sincronizarán las asignaciones disponibles.`,
            );
          }
        }
      }

      const subcategoryConnect = subcategoryIds.map((id) => ({ id }));

      // Resolver tags por payloadId (preferido) o por nombre/slug legado.
      let tagIds: number[] = [];
      if (Array.isArray(data.tagPayloadIds)) {
        const uniqueTagPayloadIds = Array.from(
          new Set(
            data.tagPayloadIds.filter(
              (id): id is number => typeof id === "number" && Number.isFinite(id),
            ),
          ),
        );
        if (uniqueTagPayloadIds.length > 0) {
          const tags = await this.prisma.tag.findMany({
            where: { payloadId: { in: uniqueTagPayloadIds } },
            select: { id: true, payloadId: true },
          });
          const foundByPayloadId = new Map(tags.map((t) => [t.payloadId, t.id]));
          tagIds = uniqueTagPayloadIds
            .map((payloadId) => foundByPayloadId.get(payloadId))
            .filter((id): id is number => typeof id === "number");
          const missing = uniqueTagPayloadIds.filter((id) => !foundByPayloadId.has(id));
          if (missing.length > 0) {
            this.logger.warn(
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
          const tags = await this.prisma.tag.findMany({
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
      const tagConnect = tagIds.map((id) => ({ id }));

      // Ownership Fase 1: campos comerciales SAP no se persisten desde Payload.
      // Se aceptan por compatibilidad en el contrato, pero se ignoran.
      const sapCommercialFieldsReceived = [
        data.price,
        data.inventory,
        data.appliesTax,
        data.taxValue,
        data.weight,
      ].some((v) => v !== undefined);
      if (sapCommercialFieldsReceived) {
        this.logger.warn(
          `Payload envió campos comerciales SAP para payloadId=${data.payloadId}; se ignorarán por política de ownership (Fase 1).`,
        );
      }

      // Construcción explícita: updateData NUNCA contiene campos comerciales SAP.
      // Datos editoriales (Payload owner) + campos pendientes sin cambio (width/height/appliesShipping).
      const galleryImageUrlsProvided = data.galleryImageUrls !== undefined;
      const normalizedGalleryImageUrls = Array.isArray(data.galleryImageUrls)
        ? Array.from(
            new Set(
              data.galleryImageUrls
                .filter((url): url is string => typeof url === "string")
                .map((url) => url.trim())
                .filter((url) => url.length > 0),
            ),
          )
        : [];

      const updateData: Prisma.ProductUncheckedUpdateInput = {
        title: data.title,
        slug: data.slug,
        isbn: data.isbn,
        author: data.author ?? null,
        imageUrl: data.imageUrl ?? null,
        ...(galleryImageUrlsProvided ? { galleryImageUrls: normalizedGalleryImageUrls } : {}),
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

      // createData incluye defaults comerciales provisionales SOLO en creación.
      const createData: Prisma.ProductUncheckedCreateInput = {
        payloadId: data.payloadId,
        title: data.title,
        slug: data.slug,
        isbn: data.isbn,
        author: data.author ?? null,
        ...SAP_COMMERCIAL_CREATE_DEFAULTS,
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

      // Defensa explícita: garantizar que updateData no contenga campos SAP.
      // (protege contra regresiones futuras al editar este método)
      delete (updateData as Record<string, unknown>).price;
      delete (updateData as Record<string, unknown>).inventory;
      delete (updateData as Record<string, unknown>).appliesTax;
      delete (updateData as Record<string, unknown>).taxValue;
      delete (updateData as Record<string, unknown>).weight;

      const upsertArgs = {
        where: { payloadId: data.payloadId },
        update: updateData,
        create: createData,
      };

      let result: Awaited<ReturnType<typeof this.prisma.product.upsert>> | undefined;
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          result = await this.prisma.product.upsert(upsertArgs);
          break;
        } catch (error) {
          if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
            const rawTarget = (error.meta as { target?: unknown } | undefined)?.target;
            const target = Array.isArray(rawTarget)
              ? rawTarget.map(String)
              : typeof rawTarget === "string"
                ? [rawTarget]
                : [];

            // Carrera de creación concurrente: solo reintentar una vez cuando el conflicto es por payloadId.
            if (target.includes("payloadId") && attempt === 0) {
              this.logger.warn(
                `Conflicto P2002 por payloadId en upsert concurrente (payloadId=${data.payloadId}); reintentando una vez.`,
              );
              continue;
            }

            this.logger.warn(
              `Conflicto de unicidad sincronizando payloadId=${data.payloadId}: ${target.join(", ")}`,
            );
            throw new ConflictException(
              `Conflicto de datos al sincronizar producto payloadId ${data.payloadId}: campo único duplicado (${target.join(", ")}).`,
            );
          }
          throw error;
        }
      }

      if (!result) {
        throw new ConflictException(
          `No se pudo sincronizar producto payloadId ${data.payloadId} tras reintento controlado.`,
        );
      }

      this.logger.log(
        `Producto sincronizado: payloadId=${data.payloadId}, id=${result.id}`,
      );

      return result;
    } catch (error) {
      if (error instanceof ConflictException || error instanceof NotFoundException) {
        throw error;
      }
      this.logger.error(`Error sincronizando payloadId=${data.payloadId}`, error);
      throw error;
    }
  }

  /**
   * Desactivación lógica de un producto eliminado en Payload.
   * Nunca borra físicamente: pone visible=false y status='draft'.
   */
  async deactivateProduct(payloadId: number) {
    const product = await this.prisma.product.findUnique({
      where: { payloadId },
    });
    if (!product) {
      this.logger.warn(
        `Intento de desactivar producto inexistente: payloadId=${payloadId}`,
      );
      throw new NotFoundException(
        `Producto con payloadId ${payloadId} no encontrado`,
      );
    }

    return this.prisma.product.update({
      where: { payloadId },
      data: {
        visible: false,
        status: "draft",
      },
    });
  }

  /**
   * Reconciliación controlada: desactiva lógicamente productos sincronizados
   * desde CMS cuyo payloadId ya no existe en la fuente editorial autorizada.
   * No borra físicamente; marca visible=false y status='draft'.
   */
  async reconcileProducts(input: {
    payloadIds: number[];
    dryRun?: boolean;
    confirmMassDeactivation?: boolean;
  }) {
    const dryRun = input.dryRun === true;
    const confirmMassDeactivation = input.confirmMassDeactivation === true;
    const uniquePayloadIds = Array.from(new Set(input.payloadIds));

    const totalSynced = await this.prisma.product.count({
      where: { payloadId: { not: undefined } },
    });

    const orphans = await this.prisma.product.findMany({
      where: {
        payloadId: { notIn: uniquePayloadIds },
        OR: [{ visible: true }, { status: { not: "draft" } }],
      },
      select: {
        id: true,
        payloadId: true,
        slug: true,
        title: true,
        status: true,
        visible: true,
      },
    });

    const orphanRatio = totalSynced > 0 ? orphans.length / totalSynced : 0;
    const MASS_THRESHOLD_COUNT = 10;
    const MASS_THRESHOLD_RATIO = 0.2;
    const requiresMassConfirmation =
      orphans.length >= MASS_THRESHOLD_COUNT || orphanRatio >= MASS_THRESHOLD_RATIO;

    this.logger.warn(
      `[Reconcile] snapshot payloadIds=${uniquePayloadIds.length} totalSynced=${totalSynced} orphans=${orphans.length} ratio=${orphanRatio.toFixed(4)} dryRun=${dryRun} confirmMass=${confirmMassDeactivation}`,
    );

    if (requiresMassConfirmation && !confirmMassDeactivation) {
      return {
        dryRun,
        blocked: true,
        requiresMassConfirmation: true,
        deactivatedCount: 0,
        orphans,
        totalSynced,
        orphanRatio,
      };
    }

    if (dryRun) {
      this.logger.warn(
        `[Reconcile][dry-run] Productos huérfanos detectados: ${orphans.length}`,
      );
      return {
        dryRun: true,
        blocked: false,
        requiresMassConfirmation,
        deactivatedCount: 0,
        orphans,
        totalSynced,
        orphanRatio,
      };
    }

    if (orphans.length === 0) {
      return {
        dryRun: false,
        blocked: false,
        requiresMassConfirmation: false,
        deactivatedCount: 0,
        orphans: [],
        totalSynced,
        orphanRatio,
      };
    }

    const orphanPayloadIds = orphans.map((p) => p.payloadId);
    const result = await this.prisma.product.updateMany({
      where: { payloadId: { in: orphanPayloadIds } },
      data: { visible: false, status: "draft" },
    });

    this.logger.warn(
      `[Reconcile] Productos desactivados por no existir en CMS: count=${result.count}, payloadIds=[${orphanPayloadIds.join(",")}]`,
    );

    return {
      dryRun: false,
      blocked: false,
      requiresMassConfirmation,
      deactivatedCount: result.count,
      orphans,
      totalSynced,
      orphanRatio,
    };
  }
}
