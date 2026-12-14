import { ConflictException } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { buildSyncP2002ConflictException, getPrismaP2002Targets, isPrismaP2002PayloadIdConflict } from "./sync-prisma-error.mapper";

describe("sync-prisma-error.mapper", () => {
  const p2002 = (target: unknown) =>
    new Prisma.PrismaClientKnownRequestError("Unique constraint failed", {
      code: "P2002",
      clientVersion: "test",
      meta: { target },
    } as any);

  it("P2002 con target payloadId", () => {
    const err = p2002(["payloadId"]);
    expect(getPrismaP2002Targets(err)).toEqual(["payloadId"]);
    expect(isPrismaP2002PayloadIdConflict(err)).toBe(true);
  });

  it("P2002 con otro target no dispara conflicto payloadId", () => {
    const err = p2002(["slug"]);
    expect(getPrismaP2002Targets(err)).toEqual(["slug"]);
    expect(isPrismaP2002PayloadIdConflict(err)).toBe(false);
  });

  it("error Prisma distinto de P2002 no se clasifica como conflicto payloadId", () => {
    const err = new Prisma.PrismaClientKnownRequestError("nf", { code: "P2025", clientVersion: "test" } as any);
    expect(getPrismaP2002Targets(err)).toEqual([]);
    expect(isPrismaP2002PayloadIdConflict(err)).toBe(false);
  });

  it("error desconocido no se clasifica como P2002", () => {
    expect(getPrismaP2002Targets(new Error("boom"))).toEqual([]);
    expect(isPrismaP2002PayloadIdConflict(new Error("boom"))).toBe(false);
  });

  it("traduce conflicto P2002 conservando mensaje/exception", () => {
    const ex = buildSyncP2002ConflictException(77, ["slug"]);
    expect(ex).toBeInstanceOf(ConflictException);
    expect(ex.message).toContain("payloadId 77");
    expect(ex.message).toContain("slug");
  });
});
