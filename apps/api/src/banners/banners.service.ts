import { Injectable, Logger, BadRequestException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import type { SyncBannerInput } from "./dto/sync-banner.dto";

/**
 * Servicio de sincronización de banners Payload → NestJS.
 * Reutiliza PrismaService existente: no crea segunda conexión a PostgreSQL.
 * Operaciones idempotentes mediante upsert por payloadId.
 */
@Injectable()
export class BannersService {
  private readonly logger = new Logger(BannersService.name);

  constructor(private readonly prisma: PrismaService) {}

  private parseScheduleDate(
    value: string | Date | null | undefined,
    fieldName: "activationDate" | "deactivationDate",
  ): Date | null {
    if (value === undefined || value === null || value === "") return null;
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) {
      throw new BadRequestException(`${fieldName} inválida`);
    }
    return date;
  }

  private validateScheduleDates(
    activationDate: Date | null,
    deactivationDate: Date | null,
  ): void {
    if (activationDate && deactivationDate && activationDate >= deactivationDate) {
      throw new BadRequestException(
        "activationDate debe ser anterior a deactivationDate",
      );
    }
  }

  private isMissingScheduleColumnsError(error: unknown): boolean {
    const message = error instanceof Error ? error.message : String(error);
    return (
      message.includes("activationDate") ||
      message.includes("deactivationDate")
    ) && message.toLowerCase().includes("does not exist");
  }

  private readonly legacyBannerSelect = {
    id: true,
    payloadId: true,
    title: true,
    imageUrl: true,
    mobileImageUrl: true,
    alt: true,
    link: true,
    active: true,
    order: true,
    createdAt: true,
    updatedAt: true,
  } as const;

  /**
   * Crea o actualiza un banner sincronizado desde Payload.
   * Idempotente: mismo payloadId actualiza el registro existente.
   * Si activationDate/deactivationDate no vienen en el payload (sync antiguo),
   * se preservan los valores existentes para no sobrescribir programación.
   */
  async upsertBanner(data: SyncBannerInput) {
    try {
      const hasActivationDate = Object.prototype.hasOwnProperty.call(
        data,
        "activationDate",
      );
      const hasDeactivationDate = Object.prototype.hasOwnProperty.call(
        data,
        "deactivationDate",
      );

      const activationDate = hasActivationDate
        ? this.parseScheduleDate(data.activationDate, "activationDate")
        : undefined;
      const deactivationDate = hasDeactivationDate
        ? this.parseScheduleDate(data.deactivationDate, "deactivationDate")
        : undefined;

      let existingSchedule:
        | { activationDate: Date | null; deactivationDate: Date | null }
        | null = null;
      if (hasActivationDate !== hasDeactivationDate) {
        try {
          existingSchedule = await this.prisma.banner.findUnique({
            where: { payloadId: data.payloadId },
            select: { activationDate: true, deactivationDate: true },
          });
        } catch (error) {
          if (!this.isMissingScheduleColumnsError(error)) throw error;
          this.logger.warn(
            "Columnas de programación no disponibles en DB; omitiendo validación parcial de fechas.",
          );
        }
      }

      const effectiveActivationDate = hasActivationDate
        ? (activationDate as Date | null)
        : (existingSchedule?.activationDate ?? null);
      const effectiveDeactivationDate = hasDeactivationDate
        ? (deactivationDate as Date | null)
        : (existingSchedule?.deactivationDate ?? null);

      // Solo validar rango cuando el payload incluye al menos una fecha de programación,
      // o cuando ambas están presentes. Para syncs antiguos sin campos, se preserva lo existente.
      if (hasActivationDate || hasDeactivationDate) {
        this.validateScheduleDates(
          effectiveActivationDate,
          effectiveDeactivationDate,
        );
      }

      const scheduleUpdateData: Record<string, Date | null> = {};
      if (hasActivationDate) scheduleUpdateData.activationDate = activationDate as Date | null;
      if (hasDeactivationDate) scheduleUpdateData.deactivationDate = deactivationDate as Date | null;

      const baseData = {
        title: data.title,
        imageUrl: data.imageUrl ?? null,
        mobileImageUrl: data.mobileImageUrl ?? null,
        alt: data.alt ?? null,
        link: data.link ?? null,
        active: data.active ?? true,
        order: data.order ?? 0,
      };

      let result;
      try {
        result = await this.prisma.banner.upsert({
          where: { payloadId: data.payloadId },
          update: {
            ...baseData,
            ...scheduleUpdateData,
          },
          create: {
            payloadId: data.payloadId,
            ...baseData,
            activationDate: hasActivationDate ? (activationDate as Date | null) : null,
            deactivationDate: hasDeactivationDate ? (deactivationDate as Date | null) : null,
          },
        });
      } catch (error) {
        if (!this.isMissingScheduleColumnsError(error)) throw error;
        this.logger.warn(
          "Columnas de programación no disponibles en DB; guardando banner sin fechas programadas.",
        );
        result = await this.prisma.banner.upsert({
          where: { payloadId: data.payloadId },
          update: baseData,
          create: { payloadId: data.payloadId, ...baseData },
          select: this.legacyBannerSelect,
        }) as any;
      }

      this.logger.log(
        `Banner sincronizado: payloadId=${data.payloadId}, id=${result.id}`,
      );

      return result;
    } catch (error) {
      this.logger.error(
        `Error sincronizando banner payloadId=${data.payloadId}`,
        error,
      );
      throw error;
    }
  }

  /**
   * Desactivación lógica de un banner eliminado en Payload.
   * Nunca borra físicamente: pone active=false.
   */
  async deactivateBanner(payloadId: number) {
    const banner = await this.prisma.banner.findUnique({
      where: { payloadId },
    });
    if (!banner) {
      this.logger.warn(
        `Intento de desactivar banner inexistente: payloadId=${payloadId}`,
      );
      return;
    }

    return this.prisma.banner.update({
      where: { payloadId },
      data: { active: false },
    });
  }

  /**
   * Lista banners vigentes para el endpoint público.
   * Regla: active=true AND (activationDate es null OR now >= activationDate)
   * AND (deactivationDate es null OR now < deactivationDate).
   * No modifica el estado manual active ni elimina banners vencidos.
   */
  async findActiveBanners(now: Date = new Date()) {
    try {
      return await this.prisma.banner.findMany({
        where: {
          active: true,
          AND: [
            {
              OR: [{ activationDate: null }, { activationDate: { lte: now } }],
            },
            {
              OR: [
                { deactivationDate: null },
                { deactivationDate: { gt: now } },
              ],
            },
          ],
        },
        orderBy: { order: "asc" },
      });
    } catch (error) {
      if (!this.isMissingScheduleColumnsError(error)) throw error;
      this.logger.warn(
        "Columnas de programación de banners no disponibles en DB; usando fallback sin fechas.",
      );
      return this.prisma.banner.findMany({
        where: { active: true },
        orderBy: { order: "asc" },
        select: this.legacyBannerSelect,
      }) as any;
    }
  }
}
