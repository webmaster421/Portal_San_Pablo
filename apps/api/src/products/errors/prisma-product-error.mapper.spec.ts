import { BadRequestException, ConflictException, NotFoundException } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { mapPrismaProductError } from "./prisma-product-error.mapper";

describe("prisma-product-error.mapper", () => {
  it("mapea P2002 a ConflictException", () => {
    const err = new Prisma.PrismaClientKnownRequestError("dup", { code: "P2002", clientVersion: "x", meta: { target: ["slug"] } } as any);
    const log = jest.fn();
    expect(() => mapPrismaProductError(err, "crear", log)).toThrow(ConflictException);
  });

  it("mapea P2025 a NotFoundException", () => {
    const err = new Prisma.PrismaClientKnownRequestError("nf", { code: "P2025", clientVersion: "x" } as any);
    const log = jest.fn();
    expect(() => mapPrismaProductError(err, "actualizar", log)).toThrow(NotFoundException);
  });

  it("mapea error desconocido a BadRequestException y loguea", () => {
    const log = jest.fn();
    expect(() => mapPrismaProductError(new Error("boom"), "crear", log)).toThrow(BadRequestException);
    expect(log).toHaveBeenCalled();
  });
});
