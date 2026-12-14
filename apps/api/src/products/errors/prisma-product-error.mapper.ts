import { BadRequestException, ConflictException, NotFoundException } from "@nestjs/common";
import { Prisma } from "@prisma/client";

export function mapPrismaProductError(
  error: unknown,
  operation: string,
  log: (message: string, trace?: string) => void,
): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    switch (error.code) {
      case "P2002": {
        const target = (error.meta?.target as string[]) ?? [];
        const campo = target.join(", ") || "campo";
        throw new ConflictException(
          `No se pudo ${operation} el producto: ya existe un registro con el mismo ${campo} (slug, isbn o payloadId duplicados).`,
        );
      }
      case "P2025":
        throw new NotFoundException(
          `No se pudo ${operation} el producto: el registro ya no existe.`,
        );
      default:
        log(`Error de Prisma al ${operation}: ${error.message}`, error.stack);
        throw new BadRequestException(
          `Error de base de datos al ${operation} el producto.`,
        );
    }
  }

  log(`Error inesperado al ${operation}: ${String(error)}`);
  throw new BadRequestException(
    `Error inesperado al ${operation} el producto.`,
  );
}
