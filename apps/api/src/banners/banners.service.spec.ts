import { BadRequestException } from "@nestjs/common";
import { BannersService } from "./banners.service";

describe("BannersService - programación temporal", () => {
  let service: BannersService;
  let prisma: any;

  beforeEach(() => {
    prisma = {
      banner: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        upsert: jest.fn(),
        update: jest.fn(),
      },
    };
    service = new BannersService(prisma);
    jest.clearAllMocks();
  });

  it("1. Banner sin fechas y activo: se muestra (query de vigencia incluye nulls)", async () => {
    const now = new Date("2026-11-26T12:00:00.000Z");
    prisma.banner.findMany.mockResolvedValue([{ id: 1, active: true }]);

    await service.findActiveBanners(now);

    expect(prisma.banner.findMany).toHaveBeenCalledWith({
      where: {
        active: true,
        AND: [
          { OR: [{ activationDate: null }, { activationDate: { lte: now } }] },
          { OR: [{ deactivationDate: null }, { deactivationDate: { gt: now } }] },
        ],
      },
      orderBy: { order: "asc" },
    });
  });

  it("2. Banner con activación futura: no se muestra todavía (filtro lte now)", async () => {
    const now = new Date("2026-11-26T12:00:00.000Z");
    prisma.banner.findMany.mockResolvedValue([]);
    await service.findActiveBanners(now);
    const where = prisma.banner.findMany.mock.calls[0][0].where;
    expect(where.AND[0]).toEqual({
      OR: [{ activationDate: null }, { activationDate: { lte: now } }],
    });
  });

  it("3. Banner dentro del periodo programado: se muestra (now entre activación y desactivación)", async () => {
    const now = new Date("2026-11-26T12:00:00.000Z");
    prisma.banner.findMany.mockResolvedValue([{ id: 1 }]);
    const result = await service.findActiveBanners(now);
    expect(result).toHaveLength(1);
    const where = prisma.banner.findMany.mock.calls[0][0].where;
    expect(where.active).toBe(true);
    expect(where.AND[1].OR[1]).toEqual({ deactivationDate: { gt: now } });
  });

  it("4. Banner con desactivación pasada: no se muestra (filtro gt now)", async () => {
    const now = new Date("2026-11-26T12:00:00.000Z");
    prisma.banner.findMany.mockResolvedValue([]);
    await service.findActiveBanners(now);
    const where = prisma.banner.findMany.mock.calls[0][0].where;
    expect(where.AND[1]).toEqual({
      OR: [{ deactivationDate: null }, { deactivationDate: { gt: now } }],
    });
  });

  it("5. Banner con ambas fechas nulas: funciona como actualmente", async () => {
    prisma.banner.upsert.mockResolvedValue({ id: 1, payloadId: 10 });
    await service.upsertBanner({
      payloadId: 10,
      title: "Banner",
      active: true,
      order: 0,
      activationDate: null,
      deactivationDate: null,
    });
    expect(prisma.banner.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        update: expect.objectContaining({
          activationDate: null,
          deactivationDate: null,
          active: true,
        }),
        create: expect.objectContaining({
          activationDate: null,
          deactivationDate: null,
        }),
      }),
    );
  });

  it("6. Banner desactivado manualmente: no se muestra aunque esté dentro del periodo", async () => {
    const now = new Date("2026-11-26T12:00:00.000Z");
    prisma.banner.findMany.mockResolvedValue([]);
    await service.findActiveBanners(now);
    expect(prisma.banner.findMany.mock.calls[0][0].where.active).toBe(true);
  });

  it("7. Banner con activación posterior a desactivación: se rechaza", async () => {
    await expect(
      service.upsertBanner({
        payloadId: 10,
        title: "Banner",
        activationDate: "2026-12-10T00:00:00.000Z",
        deactivationDate: "2026-12-01T00:00:00.000Z",
      }),
    ).rejects.toThrow(BadRequestException);
    expect(prisma.banner.upsert).not.toHaveBeenCalled();
  });

  it("8. Banners antiguos sin los nuevos campos: siguen funcionando y no sobrescriben fechas programadas", async () => {
    prisma.banner.upsert.mockResolvedValue({ id: 2, payloadId: 20 });
    await service.upsertBanner({
      payloadId: 20,
      title: "Banner antiguo",
      imageUrl: null,
      mobileImageUrl: null,
      alt: null,
      link: null,
      active: true,
      order: 1,
    });
    const call = prisma.banner.upsert.mock.calls[0][0];
    expect(call.update).toEqual(
      expect.objectContaining({
        title: "Banner antiguo",
        active: true,
        order: 1,
      }),
    );
    expect(call.update).not.toHaveProperty("activationDate");
    expect(call.update).not.toHaveProperty("deactivationDate");
    expect(call.create).toEqual(
      expect.objectContaining({
        payloadId: 20,
        activationDate: null,
        deactivationDate: null,
      }),
    );
  });

  it("8b. Sync antiguo no borra fechas existentes cuando el banner ya tenía programación", async () => {
    prisma.banner.upsert.mockResolvedValue({ id: 3, payloadId: 30 });
    await service.upsertBanner({
      payloadId: 30,
      title: "Banner con programación previa",
      active: true,
      order: 0,
    });
    const call = prisma.banner.upsert.mock.calls[0][0];
    expect(call.update).not.toHaveProperty("activationDate");
    expect(call.update).not.toHaveProperty("deactivationDate");
    expect(prisma.banner.findUnique).not.toHaveBeenCalled();
  });
});
