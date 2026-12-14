export const RECONCILE_MASS_THRESHOLD_COUNT = 10;
export const RECONCILE_MASS_THRESHOLD_RATIO = 0.2;

export interface ReconcileOrphan {
  id: number;
  payloadId: number;
  slug: string;
  title: string;
  status: string;
  visible: boolean;
}

export interface ReconcileDecision {
  orphanRatio: number;
  requiresMassConfirmation: boolean;
}

export function normalizeReconcilePayloadIds(payloadIds: number[]): number[] {
  return Array.from(new Set(payloadIds));
}

export function computeReconcileDecision(totalSynced: number, orphanCount: number): ReconcileDecision {
  const orphanRatio = totalSynced > 0 ? orphanCount / totalSynced : 0;
  const requiresMassConfirmation =
    orphanCount >= RECONCILE_MASS_THRESHOLD_COUNT || orphanRatio >= RECONCILE_MASS_THRESHOLD_RATIO;
  return { orphanRatio, requiresMassConfirmation };
}

export function buildBlockedReconcileResult(args: {
  dryRun: boolean;
  orphans: ReconcileOrphan[];
  totalSynced: number;
  orphanRatio: number;
}) {
  return {
    dryRun: args.dryRun,
    blocked: true,
    requiresMassConfirmation: true,
    deactivatedCount: 0,
    orphans: args.orphans,
    totalSynced: args.totalSynced,
    orphanRatio: args.orphanRatio,
  };
}

export function buildDryRunReconcileResult(args: {
  requiresMassConfirmation: boolean;
  orphans: ReconcileOrphan[];
  totalSynced: number;
  orphanRatio: number;
}) {
  return {
    dryRun: true,
    blocked: false,
    requiresMassConfirmation: args.requiresMassConfirmation,
    deactivatedCount: 0,
    orphans: args.orphans,
    totalSynced: args.totalSynced,
    orphanRatio: args.orphanRatio,
  };
}

export function buildNoOrphansReconcileResult(args: {
  totalSynced: number;
  orphanRatio: number;
}) {
  return {
    dryRun: false,
    blocked: false,
    requiresMassConfirmation: false,
    deactivatedCount: 0,
    orphans: [] as ReconcileOrphan[],
    totalSynced: args.totalSynced,
    orphanRatio: args.orphanRatio,
  };
}

export function buildAppliedReconcileResult(args: {
  requiresMassConfirmation: boolean;
  deactivatedCount: number;
  orphans: ReconcileOrphan[];
  totalSynced: number;
  orphanRatio: number;
}) {
  return {
    dryRun: false,
    blocked: false,
    requiresMassConfirmation: args.requiresMassConfirmation,
    deactivatedCount: args.deactivatedCount,
    orphans: args.orphans,
    totalSynced: args.totalSynced,
    orphanRatio: args.orphanRatio,
  };
}
