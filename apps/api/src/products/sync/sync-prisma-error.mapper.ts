import { ConflictException } from "@nestjs/common";
import { Prisma } from "@prisma/client";

export function getPrismaP2002Targets(error: unknown): string[] {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") return [];
  const rawTarget = (error.meta as { target?: unknown } | undefined)?.target;
  if (Array.isArray(rawTarget)) return rawTarget.map(String);
  if (typeof rawTarget === "string") return [rawTarget];
  return [];
}

export function isPrismaP2002PayloadIdConflict(error: unknown): boolean {
  return getPrismaP2002Targets(error).includes("payloadId");
}

export function buildSyncP2002ConflictException(payloadId: number, targets: string[]): ConflictException {
  return new ConflictException(
    `Conflicto de datos al sincronizar producto payloadId ${payloadId}: campo único duplicado (${targets.join(", ")}).`,
  );
}
