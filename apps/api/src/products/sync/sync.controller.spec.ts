import { BadRequestException, UnauthorizedException } from "@nestjs/common";
import { HmacAuthGuard } from "./hmac-auth.guard";
import { SyncController } from "./sync.controller";

describe("SyncController - sync products", () => {
  let controller: SyncController;
  let syncService: any;

  beforeEach(() => {
    syncService = {
      upsertProduct: jest.fn(),
      reconcileProducts: jest.fn(),
      deactivateProduct: jest.fn(),
    };
    controller = new SyncController(syncService);
  });

  it("acepta payload sin price (compatibilidad/ownership SAP) y mantiene respuesta", async () => {
    syncService.upsertProduct.mockResolvedValue({ id: 123 });

    const res = await controller.syncProduct({
      payloadId: 10,
      title: "Titulo",
      slug: "titulo",
      isbn: "ISBN-1",
      // price omitido intencionalmente
      inventory: 999, // ignorado por servicio; controller no debe rechazar
    } as any);

    expect(syncService.upsertProduct).toHaveBeenCalledTimes(1);
    expect(res).toMatchObject({
      synced: true,
      payloadId: 10,
      productId: 123,
      action: "upserted",
    });
    expect(typeof res.timestamp).toBe("string");
  });

  it("sigue exigiendo payloadId, title, slug e isbn", async () => {
    await expect(controller.syncProduct({ title: "T", slug: "s", isbn: "i" } as any)).rejects.toThrow(
      BadRequestException,
    );
    await expect(
      controller.syncProduct({ payloadId: 1, slug: "s", isbn: "i" } as any),
    ).rejects.toThrow(BadRequestException);
    await expect(
      controller.syncProduct({ payloadId: 1, title: "T", isbn: "i" } as any),
    ).rejects.toThrow(BadRequestException);
    await expect(
      controller.syncProduct({ payloadId: 1, title: "T", slug: "s" } as any),
    ).rejects.toThrow(BadRequestException);
  });
});

describe("SyncController - deactivate product", () => {
  let controller: SyncController;
  let syncService: any;

  beforeEach(() => {
    syncService = { upsertProduct: jest.fn(), reconcileProducts: jest.fn(), deactivateProduct: jest.fn() };
    controller = new SyncController(syncService);
  });

  it("deactiva producto y devuelve respuesta actual", async () => {
    syncService.deactivateProduct.mockResolvedValue({ id: 1 });
    const res = await controller.deactivateProduct("10");
    expect(syncService.deactivateProduct).toHaveBeenCalledWith(10);
    expect(res).toMatchObject({ deactivated: true, payloadId: 10 });
    expect(typeof res.timestamp).toBe("string");
  });

  it("rechaza payloadId inválido", async () => {
    await expect(controller.deactivateProduct("abc")).rejects.toBeInstanceOf(BadRequestException);
    expect(syncService.deactivateProduct).not.toHaveBeenCalled();
  });
});

describe("SyncController - reconcile protections", () => {
  let controller: SyncController;
  let syncService: any;
  const secret = "test-secret";

  beforeEach(() => {
    syncService = { reconcileProducts: jest.fn() };
    controller = new SyncController(syncService);
    process.env.HMAC_SYNC_SECRET = secret;
  });

  const validBody = () => ({
    payloadIds: [1, 2],
    expectedSourceCount: 2,
    snapshotGeneratedAt: new Date().toISOString(),
    dryRun: true,
  });

  it("rechaza solicitud sin HMAC (guard)", () => {
    const guard = new HmacAuthGuard();
    const ctx = {
      switchToHttp: () => ({ getRequest: () => ({ headers: {}, rawBody: "{}" }) }),
    } as any;
    expect(() => guard.canActivate(ctx)).toThrow(UnauthorizedException);
  });

  it("rechaza lista vacía por defecto", async () => {
    await expect(
      controller.reconcileProducts({ ...validBody(), payloadIds: [], expectedSourceCount: 0 }),
    ).rejects.toThrow(BadRequestException);
  });

  it("rechaza IDs inválidos", async () => {
    await expect(
      controller.reconcileProducts({ ...validBody(), payloadIds: [1, -5], expectedSourceCount: 2 }),
    ).rejects.toThrow(BadRequestException);
  });

  it("rechaza cuando expectedSourceCount no coincide", async () => {
    await expect(
      controller.reconcileProducts({ ...validBody(), payloadIds: [1, 2], expectedSourceCount: 3 }),
    ).rejects.toThrow(BadRequestException);
  });

  it("rechaza snapshot expirado", async () => {
    await expect(
      controller.reconcileProducts({
        ...validBody(),
        snapshotGeneratedAt: new Date(Date.now() - 16 * 60 * 1000).toISOString(),
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it("dryRun no modifica datos (delegado al servicio)", async () => {
    syncService.reconcileProducts.mockResolvedValue({
      dryRun: true,
      blocked: false,
      requiresMassConfirmation: false,
      deactivatedCount: 0,
      orphans: [],
      totalSynced: 2,
      orphanRatio: 0,
    });

    const res = await controller.reconcileProducts(validBody());

    expect(syncService.reconcileProducts).toHaveBeenCalledWith({
      payloadIds: [1, 2],
      dryRun: true,
      confirmMassDeactivation: false,
    });
    expect(res.dryRun).toBe(true);
    expect(res.deactivatedCount).toBe(0);
  });

  it("lista válida completa pasa validación", async () => {
    syncService.reconcileProducts.mockResolvedValue({
      dryRun: false,
      blocked: false,
      requiresMassConfirmation: false,
      deactivatedCount: 0,
      orphans: [],
      totalSynced: 2,
      orphanRatio: 0,
    });

    const res = await controller.reconcileProducts({ ...validBody(), dryRun: false });
    expect(res.reconciled).toBe(true);
    expect(res.blocked).toBe(false);
  });


  it("rechaza snapshot faltante o inválido", async () => {
    await expect(controller.reconcileProducts({ ...validBody(), snapshotGeneratedAt: "" as any })).rejects.toThrow(BadRequestException);
    await expect(controller.reconcileProducts({ ...validBody(), snapshotGeneratedAt: "no-date" as any })).rejects.toThrow(BadRequestException);
  });

  it("rechaza snapshot en el futuro", async () => {
    await expect(
      controller.reconcileProducts({ ...validBody(), snapshotGeneratedAt: new Date(Date.now() + 10 * 60 * 1000).toISOString() }),
    ).rejects.toThrow(BadRequestException);
  });

  it("rechaza lista vacía con allowEmpty sin confirmación masiva", async () => {
    await expect(
      controller.reconcileProducts({ ...validBody(), payloadIds: [], expectedSourceCount: 0, allowEmpty: true, confirmMassDeactivation: false }),
    ).rejects.toThrow(BadRequestException);
  });
  it("lista vacía con confirmación explícita pasa validación de entrada", async () => {
    syncService.reconcileProducts.mockResolvedValue({
      dryRun: true,
      blocked: true,
      requiresMassConfirmation: true,
      deactivatedCount: 0,
      orphans: [{ payloadId: 1 }],
      totalSynced: 1,
      orphanRatio: 1,
    });

    const res = await controller.reconcileProducts({
      payloadIds: [],
      expectedSourceCount: 0,
      snapshotGeneratedAt: new Date().toISOString(),
      dryRun: true,
      allowEmpty: true,
      confirmMassDeactivation: true,
    });

    expect(res.blocked).toBe(true);
  });
});
