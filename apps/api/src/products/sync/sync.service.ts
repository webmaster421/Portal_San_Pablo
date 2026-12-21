import { Injectable, NotFoundException, ConflictException, Logger } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";
import { Prisma } from "@prisma/client";
import { resolveSyncCategoryId, resolveSyncSubcategoryConnect, resolveSyncTagConnect } from "./sync-relations.resolver";
import { buildSyncProductCreateData, buildSyncProductUpdateData } from "./sync-product.mapper";
import { getPrismaP2002Targets, buildSyncP2002ConflictException } from "./sync-prisma-error.mapper";
import { normalizeReconcilePayloadIds, computeReconcileDecision, buildBlockedReconcileResult, buildDryRunReconcileResult, buildNoOrphansReconcileResult, buildAppliedReconcileResult } from "./sync-reconcile.utils";

/**
 * Entrada de sincronizaci�n enviada desde Payload CMS.
 * Campos editoriales/identidad obligatorios para el flujo actual.
 * Campos comerciales SAP se aceptan por compatibilidad pero NO se persisten
 * (ownership SAP). Solo se aplican defaults provisionales en creaci�n.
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
  detailAmbientImageUrl?: string | null;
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

/**
 * Servicio de sincronizaci�n unidireccional Payload �� NestJS.
 *
 * Responsabilidad �nica: recibir datos editoriales de Payload CMS y
 * hacer upsert en PostgreSQL de forma idempotente (clave: payloadId).
 *
 * Nunca emite eventos de vuelta a Payload (sin bucles).
 * Nunca borra f�sicamente; la eliminaci�n en Payload se traduce en
 * visible=false + status='draft'.
 */
@Injectable()
export class SyncService {
  private readonly logger = new Logger(SyncService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Crea o actualiza un producto sincronizado desde Payload.
   * Idempotente: el mismo payloadId ejecuta update, no create duplicado.
   *
   * Mapea campos editoriales y operativos de Payload.
   * No modifica precios, impuestos ni inventario SAP en esta fase.
   */
  async upsertProduct(data: SyncProductInput) {
    try {
      const categoryId = await resolveSyncCategoryId(this.prisma, data);
      const subcategoryConnect = await resolveSyncSubcategoryConnect(this.prisma, data);
      const tagConnect = await resolveSyncTagConnect(this.prisma, data, (msg) => this.logger.warn(msg));

      // Campos comerciales SAP (inventory/aplica impuestos/peso) no se persisten desde Payload en esta fase.
      // Precio sí se persiste porque CMS es la fuente actual del precio en storefront.
      const sapCommercialFieldsReceived = [
        data.inventory,
        data.appliesTax,
        data.taxValue,
        data.weight,
      ].some((v) => v !== undefined);
      if (sapCommercialFieldsReceived) {
        this.logger.warn(
          `Payload envió campos comerciales SAP (inventory/tax/weight) para payloadId=${data.payloadId}; se ignorarán por política de ownership (Fase 1).`,
        );
      }

      const updateData = buildSyncProductUpdateData({
        data,
        categoryId,
        subcategoryConnect,
        tagConnect,
      });
      const createData = buildSyncProductCreateData({
        data,
        categoryId,
        subcategoryConnect,
        tagConnect,
      });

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
            const target = getPrismaP2002Targets(error);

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
            throw buildSyncP2002ConflictException(data.payloadId, target);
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
   * Desactivaci�n l�gica de un producto eliminado en Payload.
   * Nunca borra f�sicamente: pone visible=false y status='draft'.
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
   * Reconciliaci�n controlada: desactiva l�gicamente productos sincronizados
   * desde CMS cuyo payloadId ya no existe en la fuente editorial autorizada.
   * No borra f�sicamente; marca visible=false y status='draft'.
   */
  async reconcileProducts(input: {
    payloadIds: number[];
    dryRun?: boolean;
    confirmMassDeactivation?: boolean;
  }) {
    const dryRun = input.dryRun === true;
    const confirmMassDeactivation = input.confirmMassDeactivation === true;
    const uniquePayloadIds = normalizeReconcilePayloadIds(input.payloadIds);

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

    const { orphanRatio, requiresMassConfirmation } = computeReconcileDecision(totalSynced, orphans.length);

    this.logger.warn(
      `[Reconcile] snapshot payloadIds=${uniquePayloadIds.length} totalSynced=${totalSynced} orphans=${orphans.length} ratio=${orphanRatio.toFixed(4)} dryRun=${dryRun} confirmMass=${confirmMassDeactivation}`,
    );

    if (requiresMassConfirmation && !confirmMassDeactivation) {
      return buildBlockedReconcileResult({ dryRun, orphans, totalSynced, orphanRatio });
    }

    if (dryRun) {
      this.logger.warn(
        `[Reconcile][dry-run] Productos huérfanos detectados: ${orphans.length}`,
      );
      return buildDryRunReconcileResult({ requiresMassConfirmation, orphans, totalSynced, orphanRatio });
    }

    if (orphans.length === 0) {
      return buildNoOrphansReconcileResult({ totalSynced, orphanRatio });
    }

    const orphanPayloadIds = orphans.map((p) => p.payloadId);
    const result = await this.prisma.product.updateMany({
      where: { payloadId: { in: orphanPayloadIds } },
      data: { visible: false, status: "draft" },
    });

    this.logger.warn(
      `[Reconcile] Productos desactivados por no existir en CMS: count=${result.count}, payloadIds=[${orphanPayloadIds.join(",")}]`,
    );

    return buildAppliedReconcileResult({
      requiresMassConfirmation,
      deactivatedCount: result.count,
      orphans,
      totalSynced,
      orphanRatio,
    });
  }
}
