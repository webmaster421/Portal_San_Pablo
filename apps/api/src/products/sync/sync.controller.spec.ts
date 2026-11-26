import { BadRequestException, UnauthorizedException } from "@nestjs/common";
import * as crypto from "crypto";
import { HmacAuthGuard } from "./hmac-auth.guard";
import { SyncController } from "./sync.controller";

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
