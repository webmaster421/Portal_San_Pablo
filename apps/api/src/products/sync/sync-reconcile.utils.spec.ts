import {
  RECONCILE_MASS_THRESHOLD_COUNT,
  RECONCILE_MASS_THRESHOLD_RATIO,
  buildAppliedReconcileResult,
  buildBlockedReconcileResult,
  buildDryRunReconcileResult,
  buildNoOrphansReconcileResult,
  computeReconcileDecision,
  normalizeReconcilePayloadIds,
} from "./sync-reconcile.utils";

describe("sync-reconcile.utils", () => {
  it("normaliza payloadIds (dedupe) sin cambiar orden relativo de primera aparición", () => {
    expect(normalizeReconcilePayloadIds([1, 2, 1, 3, 2])).toEqual([1, 2, 3]);
  });

  it("calcula ratio y no bloquea por debajo de umbrales", () => {
    expect(computeReconcileDecision(100, 9)).toEqual({ orphanRatio: 0.09, requiresMassConfirmation: false });
  });

  it("bloquea por umbral absoluto (>=10)", () => {
    expect(RECONCILE_MASS_THRESHOLD_COUNT).toBe(10);
    expect(computeReconcileDecision(1000, 10)).toEqual({ orphanRatio: 0.01, requiresMassConfirmation: true });
  });

  it("bloquea por umbral relativo (>=0.2) aunque count sea menor a 10", () => {
    expect(RECONCILE_MASS_THRESHOLD_RATIO).toBe(0.2);
    expect(computeReconcileDecision(20, 4)).toEqual({ orphanRatio: 0.2, requiresMassConfirmation: true });
  });

  it("casos límite: totalSynced 0 no divide por cero", () => {
    expect(computeReconcileDecision(0, 0)).toEqual({ orphanRatio: 0, requiresMassConfirmation: false });
    expect(computeReconcileDecision(0, 2)).toEqual({ orphanRatio: 0, requiresMassConfirmation: false });
  });

  it("construye respuesta bloqueada (requiere confirmación)", () => {
    const orphans = [{ id: 1, payloadId: 9, slug: "o", title: "O", status: "published", visible: true }];
    expect(buildBlockedReconcileResult({ dryRun: false, orphans, totalSynced: 10, orphanRatio: 0.5 })).toEqual({
      dryRun: false,
      blocked: true,
      requiresMassConfirmation: true,
      deactivatedCount: 0,
      orphans,
      totalSynced: 10,
      orphanRatio: 0.5,
    });
  });

  it("construye respuesta dry-run", () => {
    const orphans = [{ id: 1, payloadId: 9, slug: "o", title: "O", status: "published", visible: true }];
    expect(buildDryRunReconcileResult({ requiresMassConfirmation: true, orphans, totalSynced: 10, orphanRatio: 0.5 })).toEqual({
      dryRun: true,
      blocked: false,
      requiresMassConfirmation: true,
      deactivatedCount: 0,
      orphans,
      totalSynced: 10,
      orphanRatio: 0.5,
    });
  });

  it("construye respuesta sin huérfanos y aplicada", () => {
    expect(buildNoOrphansReconcileResult({ totalSynced: 2, orphanRatio: 0 })).toEqual({
      dryRun: false,
      blocked: false,
      requiresMassConfirmation: false,
      deactivatedCount: 0,
      orphans: [],
      totalSynced: 2,
      orphanRatio: 0,
    });

    const orphans = [{ id: 1, payloadId: 9, slug: "o", title: "O", status: "published", visible: true }];
    expect(buildAppliedReconcileResult({ requiresMassConfirmation: true, deactivatedCount: 1, orphans, totalSynced: 2, orphanRatio: 0.5 })).toEqual({
      dryRun: false,
      blocked: false,
      requiresMassConfirmation: true,
      deactivatedCount: 1,
      orphans,
      totalSynced: 2,
      orphanRatio: 0.5,
    });
  });
});
