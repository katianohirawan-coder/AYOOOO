import type { IntlResolvedMatch, IntlSeriesScore, IntlTeam } from '../types/international';
import type { TeamId } from '../types/mpl';
import type { GlobalChallengerRegion, GlobalLeaguesSnapshotMap } from './globalLeagues';
import { hashSeed, mulberry32 } from './regionalSync';
import {
  computeDynamicWinProb,
  getEffectiveTeamPower,
  getTeamVolatility,
  type TeamTrendSnapshot,
} from './teamTrends';

export type WildcardMatchId = 'wc_m1' | 'wc_m2' | 'wc_wb' | 'wc_lb' | 'wc_dec';

export type WildcardScoresMap = Partial<Record<WildcardMatchId, IntlSeriesScore>>;

export const WILDCARD_MATCH_ORDER: readonly WildcardMatchId[] = [
  'wc_m1',
  'wc_m2',
  'wc_wb',
  'wc_lb',
  'wc_dec',
] as const;

export interface ResolvedWildcardStage {
  candidates: IntlTeam[];
  matches: Record<WildcardMatchId, IntlResolvedMatch>;
  matchOrder: readonly WildcardMatchId[];
  qualifiers: [IntlTeam | null, IntlTeam | null];
  eliminated: [IntlTeam | null, IntlTeam | null];
  doneCount: number;
  totalCount: number;
  isComplete: boolean;
}

const DEFAULT_WC_REGIONS: readonly GlobalChallengerRegion[] = [
  'CN',
  'NA',
  'MGL',
  'VN',
  'TH',
  'EU',
  'JP',
  'SA_ASIA',
  'LATAM',
  'SG',
];

/**
 * Builds 4 real challenger candidates for the Wild Card Play-In stage.
 * Prioritizes distinct regions NOT already holding Direct slots in the Main Stage,
 * and strictly uses completed league champions/runners-up (or TBD placeholders if incomplete).
 */
export function buildWildcardCandidates(params: {
  tournament: 'msc' | 'mseries';
  globalLeagues: GlobalLeaguesSnapshotMap;
  nonCoreDirectTeams: IntlTeam[];
  editionKey: string;
}): IntlTeam[] {
  const { globalLeagues, nonCoreDirectTeams, editionKey } = params;
  const directRegions = new Set(
    nonCoreDirectTeams.filter((t) => t.qualificationType !== 'wildcard').map((t) => t.region)
  );
  const directIds = new Set(
    nonCoreDirectTeams.filter((t) => t.qualificationType !== 'wildcard').map((t) => t.id)
  );

  // Start with the 2 wildcard teams already selected by the regional coefficient engine
  const seededWc = nonCoreDirectTeams
    .filter((t) => t.qualificationType === 'wildcard')
    .slice(0, 2)
    .map((t, idx) => ({
      ...t,
      id: t.id,
      qualificationType: 'wildcard' as const,
      qualificationLabel: t.qualificationLabel ?? `WC Seed #${idx + 1}`,
    }));

  const usedRegions = new Set<string>(seededWc.map((t) => t.region));
  const usedIds = new Set<string>(seededWc.map((t) => t.id));
  const pool: IntlTeam[] = [...seededWc];

  // Fill remaining slots up to 4 from distinct challenger leagues not in Direct slots first
  const rng = mulberry32(hashSeed(`${editionKey}:wc-playin-pool`));
  const shuffledRegions = [...DEFAULT_WC_REGIONS].sort((a, b) => {
    const aDirect = directRegions.has(a) ? 1 : 0;
    const bDirect = directRegions.has(b) ? 1 : 0;
    if (aDirect !== bDirect) return aDirect - bDirect;
    return rng() - 0.5;
  });

  for (const reg of shuffledRegions) {
    if (pool.length >= 4) break;
    if (usedRegions.has(reg)) continue;
    const lg = globalLeagues[reg];
    if (!lg) continue;

    if (lg.isComplete && lg.champion && !directIds.has(lg.champion.id) && !usedIds.has(lg.champion.id)) {
      pool.push({
        ...lg.champion,
        qualificationType: 'wildcard',
        qualificationLabel: `WC Play-In · Juara ${lg.shortName}`,
        originPlacement: 1,
      });
      usedRegions.add(reg);
      usedIds.add(lg.champion.id);
    } else if (lg.isComplete && lg.runnerUp && !directIds.has(lg.runnerUp.id) && !usedIds.has(lg.runnerUp.id)) {
      pool.push({
        ...lg.runnerUp,
        qualificationType: 'wildcard',
        qualificationLabel: `WC Play-In · Runner-Up ${lg.shortName}`,
        originPlacement: 2,
      });
      usedRegions.add(reg);
      usedIds.add(lg.runnerUp.id);
    } else if (!lg.isComplete) {
      pool.push({
        id: `wc_tbd_${reg.toLowerCase()}`,
        name: `Wildcard ${lg.shortName} #1`,
        shortName: `${reg}W`,
        region: reg,
        color: '#64748b',
        power: 75,
        qualificationType: 'wildcard',
        qualificationLabel: `WC Play-In · Menunggu ${lg.shortName}`,
        originPlacement: 1,
      });
      usedRegions.add(reg);
    }
  }

  return pool.slice(0, 4);
}

function resolveWcMatch(
  id: WildcardMatchId,
  stageLabel: string,
  topTeam: IntlTeam | null,
  bottomTeam: IntlTeam | null,
  topPlaceholder: string,
  bottomPlaceholder: string,
  scores: WildcardScoresMap
): IntlResolvedMatch {
  const sc = scores[id] ?? { topScore: null, bottomScore: null };
  let winner: IntlTeam | null = null;
  let loser: IntlTeam | null = null;
  if (topTeam && bottomTeam && sc.topScore !== null && sc.bottomScore !== null) {
    if (sc.topScore >= 2 && sc.topScore > sc.bottomScore) {
      winner = topTeam;
      loser = bottomTeam;
    } else if (sc.bottomScore >= 2 && sc.bottomScore > sc.topScore) {
      winner = bottomTeam;
      loser = topTeam;
    }
  }
  return {
    id,
    stageLabel,
    bestOf: 3,
    topTeam,
    bottomTeam,
    topPlaceholder,
    bottomPlaceholder,
    topScore: sc.topScore,
    bottomScore: sc.bottomScore,
    winner,
    loser,
  };
}

/**
 * Resolves the 4-team GSL / Double-Elim Wild Card Play-In bracket (Top 2 advance to Main Stage).
 */
export function resolveWildcardStage(
  candidates: IntlTeam[],
  scores: WildcardScoresMap = {}
): ResolvedWildcardStage {
  const c0 = candidates[0] ?? null;
  const c1 = candidates[1] ?? null;
  const c2 = candidates[2] ?? null;
  const c3 = candidates[3] ?? null;

  const wc_m1 = resolveWcMatch('wc_m1', 'Opening Match 1 (Bo3)', c0, c3, 'WC Seed #1', 'WC Seed #4', scores);
  const wc_m2 = resolveWcMatch('wc_m2', 'Opening Match 2 (Bo3)', c1, c2, 'WC Seed #2', 'WC Seed #3', scores);
  const wc_wb = resolveWcMatch(
    'wc_wb',
    "Winners' Match · Lolos #1 (Bo3)",
    wc_m1.winner,
    wc_m2.winner,
    'Menang M1',
    'Menang M2',
    scores
  );
  const wc_lb = resolveWcMatch(
    'wc_lb',
    'Elimination Match (Bo3)',
    wc_m1.loser,
    wc_m2.loser,
    'Kalah M1',
    'Kalah M2',
    scores
  );
  const wc_dec = resolveWcMatch(
    'wc_dec',
    'Decider Match · Lolos #2 (Bo3)',
    wc_wb.loser,
    wc_lb.winner,
    'Kalah WB',
    'Menang Elim',
    scores
  );

  const matches: Record<WildcardMatchId, IntlResolvedMatch> = {
    wc_m1,
    wc_m2,
    wc_wb,
    wc_lb,
    wc_dec,
  };

  const qualifiers: [IntlTeam | null, IntlTeam | null] = [
    wc_wb.winner
      ? {
          ...wc_wb.winner,
          qualificationType: 'wildcard',
          qualificationLabel: `WC #1 · Menang Play-In (${wc_wb.winner.region})`,
        }
      : null,
    wc_dec.winner
      ? {
          ...wc_dec.winner,
          qualificationType: 'wildcard',
          qualificationLabel: `WC #2 · Menang Decider (${wc_dec.winner.region})`,
        }
      : null,
  ];
  const eliminated: [IntlTeam | null, IntlTeam | null] = [wc_lb.loser, wc_dec.loser];
  const doneCount = WILDCARD_MATCH_ORDER.filter((id) => matches[id].winner !== null).length;

  return {
    candidates,
    matches,
    matchOrder: WILDCARD_MATCH_ORDER,
    qualifiers,
    eliminated,
    doneCount,
    totalCount: WILDCARD_MATCH_ORDER.length,
    isComplete: Boolean(qualifiers[0] && qualifiers[1]),
  };
}

/**
 * Auto-simulates any unplayed matches in the 4-team Wild Card Play-In,
 * strictly preserving any scores the user already edited.
 */
export function autoSimulateWildcardStage(params: {
  candidates: IntlTeam[];
  scores: WildcardScoresMap;
  seedKey: string;
  dynamicPowers?: Record<TeamId, number>;
  trajectories?: Record<TeamId, TeamTrendSnapshot>;
}): WildcardScoresMap {
  const next: WildcardScoresMap = { ...params.scores };
  for (const id of WILDCARD_MATCH_ORDER) {
    const resolved = resolveWildcardStage(params.candidates, next).matches[id];
    if (resolved.winner || !resolved.topTeam || !resolved.bottomTeam) continue;
    const rng = mulberry32(hashSeed(`${params.seedKey}:wc-playin:${id}`));
    const pA = getEffectiveTeamPower(resolved.topTeam, params.dynamicPowers);
    const pB = getEffectiveTeamPower(resolved.bottomTeam, params.dynamicPowers);
    const vA = getTeamVolatility(resolved.topTeam.mplTeamId ?? resolved.topTeam.id, params.trajectories);
    const vB = getTeamVolatility(resolved.bottomTeam.mplTeamId ?? resolved.bottomTeam.id, params.trajectories);
    const baseProb = computeDynamicWinProb(pA, pB, vA, vB, rng);
    let wA = 0;
    let wB = 0;
    let mom = 0;
    while (wA < 2 && wB < 2) {
      const p = Math.max(0.08, Math.min(0.92, baseProb + mom));
      if (rng() < p) {
        wA += 1;
        mom = Math.min(0.05, mom + 0.02);
      } else {
        wB += 1;
        mom = Math.max(-0.05, mom - 0.02);
      }
    }
    next[id] = { topScore: wA, bottomScore: wB };
  }
  return next;
}

/**
 * Replaces the 2 Wildcard slots inside a Main Stage participant pool with the
 * actual winners of the editable Wild Card Play-In (whenever decided).
 */
export function applyWildcardQualifiersToPool(
  nonCoreTeams: IntlTeam[],
  qualifiers: [IntlTeam | null, IntlTeam | null]
): IntlTeam[] {
  const winners = qualifiers.filter((t): t is IntlTeam => t !== null);
  if (winners.length === 0) return nonCoreTeams;

  let replacedIdx = 0;
  return nonCoreTeams.map((team) => {
    if (team.qualificationType === 'wildcard' && replacedIdx < winners.length) {
      const next = winners[replacedIdx];
      replacedIdx += 1;
      return next;
    }
    return team;
  });
}
