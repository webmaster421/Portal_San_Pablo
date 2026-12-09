import {
  Controller,
  Post,
  Patch,
  Body,
  Param,
  UseGuards,
  BadRequestException,
} from "@nestjs/common";
import { HmacAuthGuard } from "./hmac-auth.guard";
import { SyncService } from "./sync.service";
import type { SyncProductInput } from "./sync.service";

/**
 * Controlador de sincronización interna Payload → NestJS.
 *
 * Endpoints protegidos por HMAC-SHA256 (HmacAuthGuard).
 * No son los endpoints públicos del catálogo; son exclusivamente para la
 * sincronización programática desde Payload CMS.
 *
 * Rutas bajo prefijo global api/v1 (configurado en main.ts):
 *   POST   /api/v1/sync/products          - upsert de producto
 *   PATCH  /api/v1/sync/products/:id/deactivate - desactivación lógica
 */
@Controller("sync")
export class SyncController {
  constructor(private readonly syncService: SyncService) {}

  /**
   * Sincroniza (crea o actualiza) un producto recibido desde Payload.
   * Idempotente: mismo payloadId no duplica registros.
   */
  @Post("products")
  @UseGuards(HmacAuthGuard)
  async syncProduct(@Body() data: SyncProductInput) {
    // Validación de campos obligatorios antes de tocar la BD
    if (!data.payloadId) {
      throw new BadRequestException("payloadId es obligatorio");
    }
    if (!data.title || !data.slug || !data.isbn) {
      throw new BadRequestException(
        "title, slug e isbn son campos obligatorios",
      );
    }
    // Ownership SAP (Fase 1): price NO es obligatorio. Si viene, se acepta por
    // compatibilidad pero el servicio lo ignora para persistencia.
    // No se valida ni se persiste data.price/data.inventory/data.appliesTax/data.taxValue/data.weight.

    const result = await this.syncService.upsertProduct(data);

    return {
      synced: true,
      payloadId: data.payloadId,
      productId: result.id,
      action: "upserted",
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * Desactiva lógicamente un producto eliminado en Payload.
   * Pone visible=false y status='draft' en PostgreSQL.
   */
  @Patch("products/:payloadId/deactivate")
  @UseGuards(HmacAuthGuard)
  async deactivateProduct(@Param("payloadId") payloadId: string) {
    const idNum = Number(payloadId);
    if (!Number.isFinite(idNum)) {
      throw new BadRequestException("payloadId inválido");
    }

    await this.syncService.deactivateProduct(idNum);

    return {
      deactivated: true,
      payloadId: idNum,
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * Reconciliación controlada con CMS: desactiva productos huérfanos
   * (payloadId no presente en la lista autorizada) sin borrado físico.
   */
  @Post("products/reconcile")
  @UseGuards(HmacAuthGuard)
  async reconcileProducts(
    @Body()
    data: {
      payloadIds?: unknown;
      expectedSourceCount?: unknown;
      snapshotGeneratedAt?: unknown;
      dryRun?: unknown;
      confirmMassDeactivation?: unknown;
      allowEmpty?: unknown;
      reason?: unknown;
    },
  ) {
    if (!Array.isArray(data?.payloadIds)) {
      throw new BadRequestException("payloadIds debe ser un arreglo");
    }

    const payloadIds = data.payloadIds.map((id) => Number(id));
    if (payloadIds.some((id) => !Number.isFinite(id) || id <= 0 || !Number.isInteger(id))) {
      throw new BadRequestException(
        "payloadIds debe contener IDs numéricos enteros válidos",
      );
    }

    const expectedSourceCount = Number(data?.expectedSourceCount);
    if (!Number.isFinite(expectedSourceCount) || !Number.isInteger(expectedSourceCount) || expectedSourceCount < 0) {
      throw new BadRequestException(
        "expectedSourceCount es obligatorio y debe ser un entero >= 0",
      );
    }

    if (payloadIds.length !== expectedSourceCount) {
      throw new BadRequestException(
        "expectedSourceCount no coincide con payloadIds.length",
      );
    }

    const allowEmpty = data?.allowEmpty === true;
    if (payloadIds.length === 0 && !allowEmpty) {
      throw new BadRequestException(
        "Lista vacía rechazada por defecto; envía allowEmpty=true y confirmMassDeactivation=true solo si es intencional",
      );
    }

    if (payloadIds.length === 0 && allowEmpty && data?.confirmMassDeactivation !== true) {
      throw new BadRequestException(
        "Una reconciliación vacía requiere confirmMassDeactivation=true",
      );
    }

    const snapshotGeneratedAtRaw = data?.snapshotGeneratedAt;
    if (typeof snapshotGeneratedAtRaw !== "string" || !snapshotGeneratedAtRaw.trim()) {
      throw new BadRequestException("snapshotGeneratedAt es obligatorio (ISO 8601)");
    }
    const snapshotGeneratedAt = new Date(snapshotGeneratedAtRaw);
    if (Number.isNaN(snapshotGeneratedAt.getTime())) {
      throw new BadRequestException("snapshotGeneratedAt inválido");
    }
    const snapshotAgeMs = Date.now() - snapshotGeneratedAt.getTime();
    const MAX_SNAPSHOT_AGE_MS = 15 * 60 * 1000;
    const MAX_FUTURE_SKEW_MS = 2 * 60 * 1000;
    if (snapshotAgeMs > MAX_SNAPSHOT_AGE_MS) {
      throw new BadRequestException("snapshotGeneratedAt expirado; genera un snapshot reciente");
    }
    if (snapshotAgeMs < -MAX_FUTURE_SKEW_MS) {
      throw new BadRequestException("snapshotGeneratedAt inválido (en el futuro)");
    }

    const dryRun = data?.dryRun === true;
    const confirmMassDeactivation = data?.confirmMassDeactivation === true;
    const reason =
      typeof data?.reason === "string" && data.reason.trim()
        ? data.reason.trim().slice(0, 500)
        : undefined;

    const result = await this.syncService.reconcileProducts({
      payloadIds,
      dryRun,
      confirmMassDeactivation,
    });

    return {
      reconciled: !result.blocked,
      blocked: result.blocked,
      requiresMassConfirmation: result.requiresMassConfirmation,
      dryRun: result.dryRun,
      deactivatedCount: result.deactivatedCount,
      orphansCount: result.orphans.length,
      totalSynced: result.totalSynced,
      orphanRatio: result.orphanRatio,
      orphans: result.orphans,
      snapshotGeneratedAt: snapshotGeneratedAt.toISOString(),
      reason,
      timestamp: new Date().toISOString(),
    };
  }
}
