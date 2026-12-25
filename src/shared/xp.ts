import type { ProofStatus, UserAchievement, XpLedgerEntry } from './types.ts';

export const XP_AWARDS: Record<ProofStatus, number> = {
  none: 0,
  self_reported: 50,
  evidence_submitted: 85,
  partner_verified: 120,
};

export const ACHIEVEMENT_CATALOG: Array<{
  id: string;
  title: string;
  description: string;
  check: (stats: AchievementStats) => boolean;
}> = [
  {
    id: 'first-experience',
    title: 'First Experience',
    description: 'Completed your first SOCIALISE outing.',
    check: (s) => s.completedCount >= 1,
  },
  {
    id: 'memory-keeper',
    title: 'Memory Keeper',
    description: 'Captured your first private reflection in Memory Lane.',
    check: (s) => s.memoryCount >= 1,
  },
  {
    id: 'neighbourhood-explorer',
    title: 'Neighbourhood Explorer',
    description: 'Completed experiences across 2 or more distinct neighbourhoods.',
    check: (s) => s.distinctNeighbourhoods >= 2,
  },
  {
    id: 'together-plan',
    title: 'Better Together',
    description: 'Completed a plan with a friend or existing friend group.',
    check: (s) => s.socialCompletedCount >= 1,
  },
  {
    id: 'verified-moment',
    title: 'Evidence Submitted',
    description: 'Added booking evidence or photo proof to a completed plan.',
    check: (s) => s.evidenceCount >= 1,
  },
];

export interface AchievementStats {
  completedCount: number;
  memoryCount: number;
  distinctNeighbourhoods: number;
  socialCompletedCount: number;
  evidenceCount: number;
}

export function buildCompletionLedgerEvent(
  planId: string,
  planTitle: string,
  proofStatus: ProofStatus,
  existingKeys: Set<string>
): XpLedgerEntry | null {
  if (proofStatus === 'none') return null;
  const eventKey = `complete_${planId}`;
  if (existingKeys.has(eventKey)) return null;

  const xpDelta = XP_AWARDS[proofStatus];
  const proofLabel =
    proofStatus === 'partner_verified'
      ? 'Partner verified'
      : proofStatus === 'evidence_submitted'
        ? 'Evidence submitted'
        : 'Self-reported';

  return {
    id: eventKey,
    eventKey,
    reason: `Completed "${planTitle}" (${proofLabel})`,
    xpDelta,
    proofStatus,
    planId,
    createdAt: new Date().toISOString(),
  };
}

export function evaluateNewAchievements(
  stats: AchievementStats,
  unlockedIds: Set<string>
): UserAchievement[] {
  const newlyUnlocked: UserAchievement[] = [];
  for (const def of ACHIEVEMENT_CATALOG) {
    if (!unlockedIds.has(def.id) && def.check(stats)) {
      newlyUnlocked.push({
        id: def.id,
        title: def.title,
        description: def.description,
        unlockedAt: new Date().toISOString(),
      });
    }
  }
  return newlyUnlocked;
}

export function computeXpTotal(ledger: XpLedgerEntry[]): number {
  return ledger.reduce((sum, entry) => sum + (Number.isFinite(entry.xpDelta) ? entry.xpDelta : 0), 0);
}
