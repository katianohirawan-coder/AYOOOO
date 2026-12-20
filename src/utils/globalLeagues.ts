import type { HistoricalSeason } from '../data/historyData';
import { EMPTY_PLAYOFF_SCORES } from '../data/initialData';
import { GLOBAL_EXPANSION_CANDIDATES, GLOBAL_REGION_POOLS } from '../data/internationalData';
import { MAX_LEAGUE_TEAMS } from '../data/regionalData';
import type { GlobalRegionCode, IntlTeam } from '../types/international';
import type {
  PairMatchup,
  PlayoffFormat,
  PlayoffMatchId,
  PlayoffScoresMap,
  RegionalSeriesMode,
  ResolvedPlayoffMatch,
  StandingRow,
  Team,
  TeamId,
} from '../types/mpl';
import { buildArchivedMplSeason, countPlayedLegs, hashSeed, mulberry32, syncRegionalLeague } from './regionalSync';
import { createRandomizedEmptyMatchups, getMeetingsPerPair } from './schedule';
import {
  computeStandings,
  getBracketThirdPlace,
  getPlayoffFormatMeta,
  resolvePlayoffsBracket,
} from './standings';
import { getEffectiveTeamPower, type TeamTrendSnapshot } from './teamTrends';

export type GlobalChallengerRegion = Exclude<GlobalRegionCode, 'PH' | 'ID' | 'MY'>;

export const GLOBAL_CHALLENGER_REGIONS: readonly GlobalChallengerRegion[] = [
  'EECA',
  'TR',
  'MENA',
  'MM',
  'KH',
  'SG',
  'LATAM',
  'CN',
  'NA',
  'MGL',
  'VN',
  'TH',
  'EU',
  'JP',
  'SA_ASIA',
] as const;

export const CHALLENGER_LEAGUE_META: Record<
  GlobalChallengerRegion,
  { name: string; shortName: string; countryTag: string; tierLabel: string }
> = {
  EECA: { name: 'MLBB Continental Championship (MCC)', shortName: 'MCC EECA', countryTag: 'EECA', tierLabel: 'A-Tier · 45%' },
  TR: { name: 'MLBB Türkiye Championship (MTC)', shortName: 'MTC TR', countryTag: 'TR', tierLabel: 'A-Tier · 45%' },
  MENA: { name: 'MPL MENA', shortName: 'MPL MENA', countryTag: 'MENA', tierLabel: 'A-Tier · 45%' },
  MM: { name: 'MLBB Super League Myanmar', shortName: 'MSL MM', countryTag: 'MM', tierLabel: 'A-Tier · 45%' },
  KH: { name: 'MPL Cambodia', shortName: 'MPL KH', countryTag: 'KH', tierLabel: 'A-Tier · 45%' },
  SG: { name: 'MPL Singapore', shortName: 'MPL SG', countryTag: 'SG', tierLabel: 'A-Tier · 45%' },
  LATAM: { name: 'MPL LATAM', shortName: 'MPL LATAM', countryTag: 'LATAM', tierLabel: 'A-Tier · 45%' },
  CN: { name: 'MLBB China Championship', shortName: 'MCC CN', countryTag: 'CN', tierLabel: 'A-Tier · 45%' },
  NA: { name: 'NACT North America', shortName: 'NACT NA', countryTag: 'NA', tierLabel: 'A-Tier · 45%' },
  MGL: { name: 'ENC Mongolia', shortName: 'ENC MGL', countryTag: 'MGL', tierLabel: 'B-Tier · 45%' },
  VN: { name: 'VMC Vietnam & Mekong', shortName: 'VMC VN', countryTag: 'VN', tierLabel: 'B-Tier · 45%' },
  TH: { name: 'MLBB Super League Thailand', shortName: 'MSL TH', countryTag: 'TH', tierLabel: 'B-Tier · 45%' },
  EU: { name: 'EU Challenger League', shortName: 'EUCL', countryTag: 'EU', tierLabel: 'B-Tier · 45%' },
  JP: { name: 'Japan MLBB League', shortName: 'JML JP', countryTag: 'JP', tierLabel: 'B-Tier · 45%' },
  SA_ASIA: { name: 'South Asia Championship', shortName: 'SAC', countryTag: 'SA_ASIA', tierLabel: 'B-Tier · 45%' },
};

export interface GlobalLeagueStandingRow {
  rank: number;
  team: IntlTeam;
  matchWins: number;
  matchLosses: number;
  gameWins: number;
  gameLosses: number;
  points: number;
  gameDiff: number;
}

export interface GlobalLeaguePlayoffMatch {
  id: string;
  stageLabel: string;
  topTeam: IntlTeam;
  bottomTeam: IntlTeam;
  topScore: number;
  bottomScore: number;
  winner: IntlTeam;
  loser: IntlTeam;
}

export interface SimulatedGlobalLeague {
  region: GlobalChallengerRegion;
  leagueName: string;
  shortName: string;
  seasonNumber: number;
  seasonLabel: string;
  teams: Team[];
  matchups: Record<string, PairMatchup>;
  playoffScores: PlayoffScoresMap;
  bracket: Record<PlayoffMatchId, ResolvedPlayoffMatch>;
  playoffFormat: PlayoffFormat;
  seriesMode: RegionalSeriesMode;
  standings: GlobalLeagueStandingRow[];
  mplStandings: StandingRow[];
  playoffs: GlobalLeaguePlayoffMatch[];
  regionalPlayed: number;
  regionalTotal: number;
  playoffPlayed: number;
  playoffTotal: number;
  isComplete: boolean;
  champion: IntlTeam | null;
  runnerUp: IntlTeam | null;
  thirdPlace: IntlTeam | null;
}

export type GlobalLeaguesSnapshotMap = Record<GlobalChallengerRegion, SimulatedGlobalLeague>;

/**
 * Picks a league-size-safe playoff format that matches the main MPL rotation style.
 */
export function pickChallengerPlayoffFormat(
  region: GlobalChallengerRegion,
  teamCount: number,
  seasonNumber: number
): PlayoffFormat {
  const s = Math.abs(seasonNumber + hashSeed(region));
  if (teamCount <= 3) return 'gauntlet_top3';
  if (teamCount <= 5) {
    const rot: PlayoffFormat[] = ['double_elim_4', 'page_playoff_4'];
    return rot[s % rot.length];
  }
  if (teamCount < 8) {
    const rot: PlayoffFormat[] = [
      'double_elim_6',
      'page_playoff_4',
      'gauntlet_top6',
      'double_elim_4',
      'top6',
    ];
    return rot[s % rot.length];
  }
  const rot: PlayoffFormat[] = [
    'double_elim_6',
    'hybrid_8',
    'double_elim_8',
    'gauntlet_top6',
    'top6',
    'single_elim_8',
    'double_elim_4',
  ];
  return rot[s % rot.length];
}

const FORCE_COMPLETE_PLAYOFF_SCORES: PlayoffScoresMap = {
  ...EMPTY_PLAYOFF_SCORES,
  grand_final: { topScore: 4, bottomScore: 0 },
};

export interface GlobalExpansionRollResult {
  teams: IntlTeam[];
  addedTeam: IntlTeam | null;
  rolledChance: number;
}

/**
 * Evaluates whether a challenger regional league welcomes a new expansion franchise
 * at the start of a new season, capped at MAX_LEAGUE_TEAMS (16).
 */
export function maybeExpandGlobalLeagueTeams(params: {
  region: GlobalChallengerRegion;
  currentTeams: IntlTeam[];
  cycleSeed: string;
}): GlobalExpansionRollResult {
  const { region, currentTeams, cycleSeed } = params;
  if (currentTeams.length >= MAX_LEAGUE_TEAMS) {
    return { teams: currentTeams, addedTeam: null, rolledChance: 0 };
  }

  const existingIds = new Set(currentTeams.map((t) => t.id));
  const pool = (GLOBAL_EXPANSION_CANDIDATES[region] ?? []).filter((c) => !existingIds.has(c.id));
  if (pool.length === 0) {
    return { teams: currentTeams, addedTeam: null, rolledChance: 0 };
  }

  const climateRng = mulberry32(hashSeed(`${cycleSeed}:gl-exp-climate:${region}`));
  const tierRoll = climateRng();
  const magRoll = climateRng();
  let rolledChance: number;
  if (tierRoll < 0.45) {
    rolledChance = 0.04 + magRoll * 0.06; // 4% - 10%
  } else if (tierRoll < 0.8) {
    rolledChance = 0.14 + magRoll * 0.12; // 14% - 26%
  } else {
    rolledChance = 0.35 + magRoll * 0.25; // 35% - 60%
  }

  const eventRng = mulberry32(hashSeed(`${cycleSeed}:gl-exp-event:${region}`));
  if (eventRng() >= rolledChance) {
    return { teams: currentTeams, addedTeam: null, rolledChance };
  }

  const pickIdx = Math.floor(eventRng() * pool.length);
  const addedTeam = pool[pickIdx];
  return {
    teams: [...currentTeams, addedTeam],
    addedTeam,
    rolledChance,
  };
}

export function maybeExpandAllGlobalLeagues(params: {
  currentTeamsMap?: Partial<Record<GlobalChallengerRegion, IntlTeam[]>>;
  cycleSeed: string;
}): {
  teamsMap: Partial<Record<GlobalChallengerRegion, IntlTeam[]>>;
  addedNames: Partial<Record<GlobalChallengerRegion, string>>;
} {
  const nextMap: Partial<Record<GlobalChallengerRegion, IntlTeam[]>> = {};
  const addedNames: Partial<Record<GlobalChallengerRegion, string>> = {};
  for (const region of GLOBAL_CHALLENGER_REGIONS) {
    const base = params.currentTeamsMap?.[region] ?? GLOBAL_REGION_POOLS[region];
    const roll = maybeExpandGlobalLeagueTeams({
      region,
      currentTeams: base,
      cycleSeed: params.cycleSeed,
    });
    nextMap[region] = roll.teams;
    if (roll.addedTeam) {
      addedNames[region] = roll.addedTeam.name;
    }
  }
  return { teamsMap: nextMap, addedNames };
}

/**
 * Simulates a single challenger regional league using the exact same engine
 * as MPL ID, MPL PH, and MPL MY (`syncRegionalLeague`, `computeStandings`,
 * `resolvePlayoffsBracket`), synchronized 1:1 with MPL ID progress.
 *
 * When `idPlayedCount`/`idTotalCount` are omitted (or `forceComplete` is true),
 * the league completes 100% immediately (useful for archives & unit tests).
 */
export function simulateGlobalLeague(params: {
  region: GlobalChallengerRegion;
  seedKey: string;
  seasonNumber: number;
  customTeams?: IntlTeam[];
  dynamicPowers?: Record<TeamId, number>;
  trajectories?: Record<TeamId, TeamTrendSnapshot>;
  idPlayedCount?: number;
  idTotalCount?: number;
  idPlayoffScores?: PlayoffScoresMap;
  idPlayoffFormat?: PlayoffFormat;
  idTeamCount?: number;
  idSeason?: number;
  forceComplete?: boolean;
}): SimulatedGlobalLeague {
  const {
    region,
    seedKey,
    seasonNumber,
    customTeams,
    dynamicPowers,
    trajectories,
    idPlayedCount,
    idTotalCount,
    idPlayoffScores,
    idPlayoffFormat = 'playin',
    idTeamCount = 7,
    idSeason,
    forceComplete = false,
  } = params;

  const meta = CHALLENGER_LEAGUE_META[region];
  const basePool = customTeams && customTeams.length > 0 ? customTeams : GLOBAL_REGION_POOLS[region];
  const pool: IntlTeam[] = basePool.slice(0, MAX_LEAGUE_TEAMS).map((t) => ({
    ...t,
    power: getEffectiveTeamPower(t, dynamicPowers),
  }));
  const intlById = new Map<string, IntlTeam>(pool.map((t) => [t.id, t]));
  const teams: Team[] = pool.map((t) => ({
    id: t.id,
    name: t.name,
    shortName: t.shortName,
    color: t.color,
    power: t.power,
  }));

  const playoffFormat = pickChallengerPlayoffFormat(region, teams.length, seasonNumber);
  const seriesMode: RegionalSeriesMode = 'bo3';
  const meetings = getMeetingsPerPair(teams.length);
  const scheduleBase = createRandomizedEmptyMatchups(
    mulberry32(hashSeed(`${seedKey}:gl:${region}:sched`)),
    teams.map((t) => t.id),
    meetings
  );

  const shouldForceComplete =
    forceComplete || (idPlayedCount === undefined && idTotalCount === undefined);

  const synced = syncRegionalLeague({
    teams,
    scheduleBase,
    cycleSeed: `${seedKey}:gl:${region}`,
    idPlayedCount: shouldForceComplete ? 1 : (idPlayedCount ?? 0),
    idTotalCount: shouldForceComplete ? 1 : Math.max(1, idTotalCount ?? 1),
    idPlayoffScores: shouldForceComplete
      ? FORCE_COMPLETE_PLAYOFF_SCORES
      : (idPlayoffScores ?? EMPTY_PLAYOFF_SCORES),
    playoffFormat,
    idPlayoffFormat,
    idTeamCount,
    seriesMode,
    season: seasonNumber,
    idSeason: idSeason ?? seasonNumber,
    dynamicPowers,
    trajectories,
  });

  const mplStandings = computeStandings(
    synced.matchups,
    undefined,
    teams,
    playoffFormat,
    seriesMode
  );
  const bracket = resolvePlayoffsBracket(
    mplStandings,
    synced.playoffScores,
    playoffFormat,
    seasonNumber
  );

  const formatMeta = getPlayoffFormatMeta(playoffFormat, teams.length);
  const playoffs: GlobalLeaguePlayoffMatch[] = [];
  for (const mId of formatMeta.matchOrder) {
    const m = bracket[mId];
    if (!m.topTeam || !m.bottomTeam || !m.winner || !m.loser) continue;
    const topIntl = intlById.get(m.topTeam.id);
    const botIntl = intlById.get(m.bottomTeam.id);
    const winIntl = intlById.get(m.winner.id);
    const loseIntl = intlById.get(m.loser.id);
    if (!topIntl || !botIntl || !winIntl || !loseIntl) continue;
    playoffs.push({
      id: `${region}_${mId === 'grand_final' ? 'gf' : mId}`,
      stageLabel: `${m.roundLabel} (Bo${m.bestOf})`,
      topTeam: topIntl,
      bottomTeam: botIntl,
      topScore: m.topScore ?? 0,
      bottomScore: m.bottomScore ?? 0,
      winner: winIntl,
      loser: loseIntl,
    });
  }

  const { played: regionalPlayed, total: regionalTotal } = countPlayedLegs(synced.matchups);
  const playoffPlayed = playoffs.length;
  const playoffTotal = formatMeta.matchOrder.length;

  const gf = bracket.grand_final;
  const isComplete = gf.winner !== null && gf.loser !== null;
  const thirdTeam = isComplete ? getBracketThirdPlace(bracket, playoffFormat) : null;

  const standings: GlobalLeagueStandingRow[] = mplStandings.map((r) => ({
    rank: r.rank,
    team: intlById.get(r.team.id) ?? {
      id: r.team.id,
      name: r.team.name,
      shortName: r.team.shortName,
      region,
      color: r.team.color,
      power: r.team.power,
    },
    matchWins: r.matchWins,
    matchLosses: r.matchLosses,
    gameWins: r.gameWins,
    gameLosses: r.gameLosses,
    points: r.points,
    gameDiff: r.gameDiff,
  }));

  return {
    region,
    leagueName: meta.name,
    shortName: meta.shortName,
    seasonNumber,
    seasonLabel: `S${seasonNumber}`,
    teams,
    matchups: synced.matchups,
    playoffScores: synced.playoffScores,
    bracket,
    playoffFormat,
    seriesMode,
    standings,
    mplStandings,
    playoffs,
    regionalPlayed,
    regionalTotal,
    playoffPlayed,
    playoffTotal,
    isComplete,
    champion: isComplete && gf.winner ? (intlById.get(gf.winner.id) ?? null) : null,
    runnerUp: isComplete && gf.loser ? (intlById.get(gf.loser.id) ?? null) : null,
    thirdPlace: isComplete && thirdTeam ? (intlById.get(thirdTeam.id) ?? null) : null,
  };
}

/**
 * Simulates ALL 15 challenger regional leagues consistently for a given season cycle,
 * optionally locked 1:1 to MPL ID progress.
 */
export function simulateAllGlobalLeagues(params: {
  seedKey: string;
  seasonNumber: number;
  globalTeamsMap?: Partial<Record<GlobalChallengerRegion, IntlTeam[]>>;
  dynamicPowers?: Record<TeamId, number>;
  trajectories?: Record<TeamId, TeamTrendSnapshot>;
  idPlayedCount?: number;
  idTotalCount?: number;
  idPlayoffScores?: PlayoffScoresMap;
  idPlayoffFormat?: PlayoffFormat;
  idTeamCount?: number;
  idSeason?: number;
  forceComplete?: boolean;
}): GlobalLeaguesSnapshotMap {
  const map = {} as GlobalLeaguesSnapshotMap;
  for (const region of GLOBAL_CHALLENGER_REGIONS) {
    map[region] = simulateGlobalLeague({
      region,
      seedKey: params.seedKey,
      seasonNumber: params.seasonNumber,
      customTeams: params.globalTeamsMap?.[region],
      dynamicPowers: params.dynamicPowers,
      trajectories: params.trajectories,
      idPlayedCount: params.idPlayedCount,
      idTotalCount: params.idTotalCount,
      idPlayoffScores: params.idPlayoffScores,
      idPlayoffFormat: params.idPlayoffFormat,
      idTeamCount: params.idTeamCount,
      idSeason: params.idSeason,
      forceComplete: params.forceComplete,
    });
  }
  return map;
}

/**
 * Builds a full MPL-identical HistoricalSeason archive for any completed challenger league.
 */
export function buildGlobalLeagueArchive(
  league: SimulatedGlobalLeague,
  year: number,
  splitLabel: string
): HistoricalSeason {
  return buildArchivedMplSeason({
    season: league.seasonNumber,
    region: league.region,
    tournamentLabel: league.shortName,
    year,
    splitLabel,
    teams: league.teams,
    matchups: league.matchups,
    playoffScores: league.playoffScores,
    playoffFormat: league.playoffFormat,
    seriesMode: league.seriesMode,
  });
}

/**
 * Returns ONLY real completed league podium finishers (Champion = #1, Runner-Up = #2, Third = #3)
 * with explicit Direct vs Wildcard tags so non-champions can NEVER sneak in randomly.
 */
export function getQualifiedTeamsFromGlobalLeague(
  league: SimulatedGlobalLeague,
  count: number,
  isWildcardRegion: boolean
): IntlTeam[] {
  if (!league.isComplete || !league.champion || !league.runnerUp) {
    return [];
  }
  const out: IntlTeam[] = [];
  const labelPrefix = league.shortName;

  if (count >= 1 && league.champion) {
    out.push({
      ...league.champion,
      qualificationType: isWildcardRegion ? 'wildcard' : 'direct',
      qualificationLabel: isWildcardRegion
        ? `WC · Juara ${labelPrefix}`
        : `Direct · Juara ${labelPrefix}`,
      originPlacement: 1,
    });
  }
  if (count >= 2 && league.runnerUp) {
    out.push({
      ...league.runnerUp,
      qualificationType: isWildcardRegion ? 'wildcard' : 'direct',
      qualificationLabel: isWildcardRegion
        ? `WC · Runner-Up ${labelPrefix}`
        : `Direct · Runner-Up ${labelPrefix}`,
      originPlacement: 2,
    });
  }
  if (count >= 3 && league.thirdPlace) {
    out.push({
      ...league.thirdPlace,
      qualificationType: 'wildcard',
      qualificationLabel: `WC · #3 ${labelPrefix}`,
      originPlacement: 3,
    });
  }
  return out;
}
