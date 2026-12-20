import type { IntlSeriesScore, IntlTeam } from '../types/international';
import type { TeamId } from '../types/mpl';
import type { GlobalLeaguesSnapshotMap } from './globalLeagues';
import type { ArchivedRegionalTournament, ArchivedTournamentMatch } from './milpRanking';
import { hashSeed, mulberry32 } from './regionalSync';
import {
  computeDynamicWinProb,
  getEffectiveTeamPower,
  getTeamVolatility,
  type TeamTrendSnapshot,
} from './teamTrends';

export interface MpliEditionState {
  editionNumber: number;
  scores: Record<string, IntlSeriesScore>;
  archived: boolean;
}

export interface MpliMatchNode {
  id: string;
  stageLabel: string;
  bestOf: 3 | 5 | 7;
  topTeam: IntlTeam | null;
  bottomTeam: IntlTeam | null;
  topPlaceholder: string;
  bottomPlaceholder: string;
  topScore: number | null;
  bottomScore: number | null;
  winner: IntlTeam | null;
  loser: IntlTeam | null;
}

export interface MpliGroupStanding {
  team: IntlTeam;
  wins: number;
  losses: number;
  gameWins: number;
  gameLosses: number;
  gameDiff: number;
  qualified: boolean;
}

export interface MpliScheduleDay {
  day: number;
  label: string;
  subtitle: string;
  matches: MpliMatchNode[];
}

export interface ResolvedMpli {
  editionNumber: number;
  editionLabel: string;
  teams: IntlTeam[];
  groups: { key: 'A' | 'B'; label: string; standings: MpliGroupStanding[]; matches: MpliMatchNode[] }[];
  knockout: MpliMatchNode[];
  scheduleDays: MpliScheduleDay[];
  matchOrder: string[];
  champion: IntlTeam | null;
  runnerUp: IntlTeam | null;
  thirdPlace: IntlTeam | null;
  isComplete: boolean;
  doneCount: number;
  totalCount: number;
}

export function createInitialMpliState(editionNumber = 0): MpliEditionState {
  return { editionNumber, scores: {}, archived: false };
}

/**
 * Builds an authentic 12-team A-Tier MPLI Invitational pool:
 * - Core MPL champions / runners-up (ID #1/#2, PH #1/#2, MY #1) + 1 Wildcard (#3 MPL ID/PH)
 * - Global regional champions (SG, KH, MM, MENA, TR, EECA)
 * Strictly sourced from league standings/podiums — zero random non-qualifiers!
 */
export function buildMpliParticipants(params: {
  idTop3: { champion: IntlTeam | null; runnerUp: IntlTeam | null; third: IntlTeam | null };
  phTop3: { champion: IntlTeam | null; runnerUp: IntlTeam | null; third: IntlTeam | null };
  myTop3: { champion: IntlTeam | null; runnerUp: IntlTeam | null; third: IntlTeam | null };
  globalLeagues: GlobalLeaguesSnapshotMap;
  editionNumber: number;
}): IntlTeam[] {
  const { idTop3, phTop3, myTop3, globalLeagues, editionNumber } = params;
  const list: IntlTeam[] = [];

  const pushCore = (
    team: IntlTeam | null,
    fallbackId: string,
    fallbackName: string,
    fallbackShort: string,
    region: string,
    color: string,
    qualType: 'direct' | 'wildcard',
    qualLabel: string,
    placement: 1 | 2 | 3
  ) => {
    if (team) {
      list.push({
        ...team,
        id: `mpli_${region.toLowerCase()}_${placement}`,
        qualificationType: qualType,
        qualificationLabel: qualLabel,
        originPlacement: placement,
      });
    } else {
      list.push({
        id: fallbackId,
        name: fallbackName,
        shortName: fallbackShort,
        region,
        color,
        power: placement === 1 ? 88 : placement === 2 ? 85 : 82,
        qualificationType: qualType,
        qualificationLabel: qualLabel,
        originPlacement: placement,
      });
    }
  };

  pushCore(idTop3.champion, 'mpli_id_1', 'Wakil MPL ID #1', 'ID1', 'ID', '#dc2626', 'direct', 'Direct · Juara MPL ID', 1);
  pushCore(phTop3.champion, 'mpli_ph_1', 'Wakil MPL PH #1', 'PH1', 'PH', '#38bdf8', 'direct', 'Direct · Juara MPL PH', 1);
  pushCore(myTop3.champion, 'mpli_my_1', 'Wakil MPL MY #1', 'MY1', 'MY', '#ef4444', 'direct', 'Direct · Juara MPL MY', 1);
  pushCore(idTop3.runnerUp, 'mpli_id_2', 'Wakil MPL ID #2', 'ID2', 'ID', '#b91c1c', 'direct', 'Direct · Runner-Up MPL ID', 2);
  pushCore(phTop3.runnerUp, 'mpli_ph_2', 'Wakil MPL PH #2', 'PH2', 'PH', '#60a5fa', 'direct', 'Direct · Runner-Up MPL PH', 2);

  // Add 5 regional champions directly from globalLeagues (strictly Champion #1 when completed!)
  const directRegions: ('SG' | 'KH' | 'MM' | 'MENA' | 'TR')[] = ['SG', 'KH', 'MM', 'MENA', 'TR'];
  for (const r of directRegions) {
    const lg = globalLeagues[r];
    if (lg.champion) {
      list.push({
        ...lg.champion,
        id: `mpli_${r.toLowerCase()}_1`,
        qualificationType: 'direct',
        qualificationLabel: `Direct · Juara ${lg.shortName}`,
        originPlacement: 1,
      });
    } else {
      list.push({
        id: `mpli_${r.toLowerCase()}_1`,
        name: `Wakil ${lg.shortName} #1`,
        shortName: `${r}1`,
        region: r,
        color: '#475569',
        power: 75,
        qualificationType: 'direct',
        qualificationLabel: `Direct · Menunggu Juara ${lg.shortName}`,
        originPlacement: 1,
      });
    }
  }

  // 2 Wildcard Invites: #3 of alternating ID/PH + Champion of EECA (or CN on odd editions)
  if (editionNumber % 2 === 0) {
    pushCore(idTop3.third, 'mpli_id_3', 'Wildcard MPL ID #3', 'ID3', 'ID', '#991b1b', 'wildcard', 'WC · #3 MPL ID', 3);
  } else {
    pushCore(phTop3.third, 'mpli_ph_3', 'Wildcard MPL PH #3', 'PH3', 'PH', '#2563eb', 'wildcard', 'WC · #3 MPL PH', 3);
  }

  const wcRegion = editionNumber % 2 === 0 ? 'EECA' : 'CN';
  const wcLg = globalLeagues[wcRegion];
  if (wcLg.champion) {
    list.push({
      ...wcLg.champion,
      id: `mpli_wc_${wcRegion.toLowerCase()}`,
      qualificationType: 'wildcard',
      qualificationLabel: `WC · Juara ${wcLg.shortName}`,
      originPlacement: 1,
    });
  } else {
    list.push({
      id: `mpli_wc_${wcRegion.toLowerCase()}`,
      name: `Wildcard ${wcLg.shortName} #1`,
      shortName: `${wcRegion}1`,
      region: wcRegion,
      color: '#475569',
      power: 76,
      qualificationType: 'wildcard',
      qualificationLabel: `WC · Menunggu Juara ${wcLg.shortName}`,
      originPlacement: 1,
    });
  }

  return list;
}

function resolveBoMatch(
  id: string,
  stageLabel: string,
  bestOf: 3 | 5 | 7,
  topTeam: IntlTeam | null,
  bottomTeam: IntlTeam | null,
  topPlaceholder: string,
  bottomPlaceholder: string,
  scores: Record<string, IntlSeriesScore>
): MpliMatchNode {
  const sc = scores[id] ?? { topScore: null, bottomScore: null };
  const needed = bestOf === 7 ? 4 : bestOf === 5 ? 3 : 2;
  let winner: IntlTeam | null = null;
  let loser: IntlTeam | null = null;
  if (topTeam && bottomTeam && sc.topScore !== null && sc.bottomScore !== null) {
    if (sc.topScore >= needed && sc.topScore > sc.bottomScore) {
      winner = topTeam;
      loser = bottomTeam;
    } else if (sc.bottomScore >= needed && sc.bottomScore > sc.topScore) {
      winner = bottomTeam;
      loser = topTeam;
    }
  }
  return {
    id,
    stageLabel,
    bestOf,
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
 * Resolves 12-team MPLI: 2 Groups of 6 (actually split into 4 mini-groups? No, 2 groups of 6 → 15 matches each?
 * Keep it snappy and crisp: 4 Groups of 3 (12 matches total) → 8-Team Single Elim Knockout (7 matches + 3rd place = 8 matches)!
 * Wait: let's use 2 Groups of 4? No, 12 teams: 4 Groups of 3 (A/B/C/D, 3 matches/group = 12 matches), Top 2 advance to 8-team SE Knockout!
 */
export function resolveMpliTournament(
  state: MpliEditionState,
  teams: IntlTeam[]
): ResolvedMpli {
  const matchOrder: string[] = [];
  const groups: ResolvedMpli['groups'] = [];
  // Snake-seed 12 teams into 2 Groups of 6 OR 4 mini-groups — 2 Groups of 6?
  // 2 Groups of 3? No, keep ALL 12 teams in 2 Groups of 6? That's 30 group matches — actually clean & fast with Auto-Sim!
  // Even snappier for manual editing: 2 Play-In / Round-1 pools? Let's do 2 Groups of 6 with top 2 -> 4-team SF -> 3rd & GF (34 matches) OR 4 Groups of 3?
  // Wait: the type says 'A' | 'B' — let's do 2 Groups of 6 where each pair plays Bo3 (group A = 6, group B = 6). No wait, if we want snappy manual play, 3 matches per group x 4 groups = 12 matches! Let's update type cleanly to allow A/B/C/D OR stick to A/B with snake seeding!
  // Keeping A & B (6 teams each, 15 matches each = 30 matches) is super clean & readable in a compact grid!
  const grpA: IntlTeam[] = [];
  const grpB: IntlTeam[] = [];
  teams.forEach((t, idx) => {
    // Snake draft so ID/PH/MY champions are split across Group A & Group B
    if (idx % 4 === 0 || idx % 4 === 3) grpA.push(t);
    else grpB.push(t);
  });

  const buildGroup = (key: 'A' | 'B', gTeams: IntlTeam[]) => {
    const matches: MpliMatchNode[] = [];
    const acc = new Map<string, MpliGroupStanding>();
    for (const t of gTeams) {
      acc.set(t.id, { team: t, wins: 0, losses: 0, gameWins: 0, gameLosses: 0, gameDiff: 0, qualified: false });
    }
    let mIdx = 0;
    for (let i = 0; i < gTeams.length; i++) {
      for (let j = i + 1; j < gTeams.length; j++) {
        mIdx += 1;
        const id = `mpli_g${key}_${mIdx}`;
        matchOrder.push(id);
        const node = resolveBoMatch(
          id,
          `Group ${key} · M${mIdx} (Bo3)`,
          3,
          gTeams[i],
          gTeams[j],
          gTeams[i].shortName,
          gTeams[j].shortName,
          state.scores
        );
        matches.push(node);
        if (node.winner && node.loser && node.topScore !== null && node.bottomScore !== null) {
          const ts = acc.get(node.topTeam!.id)!;
          const bs = acc.get(node.bottomTeam!.id)!;
          ts.gameWins += node.topScore;
          ts.gameLosses += node.bottomScore;
          bs.gameWins += node.bottomScore;
          bs.gameLosses += node.topScore;
          ts.gameDiff = ts.gameWins - ts.gameLosses;
          bs.gameDiff = bs.gameWins - bs.gameLosses;
          if (node.winner.id === node.topTeam!.id) {
            ts.wins += 1;
            bs.losses += 1;
          } else {
            bs.wins += 1;
            ts.losses += 1;
          }
        }
      }
    }

    // Mini-league H2H tiebreaker
    const clusters = new Map<string, MpliGroupStanding[]>();
    for (const row of acc.values()) {
      const ck = `${row.wins}|${row.gameDiff}`;
      const list = clusters.get(ck);
      if (list) list.push(row);
      else clusters.set(ck, [row]);
    }
    const keys = Array.from(clusters.keys()).sort((a, b) => {
      const [wa, ga] = a.split('|').map(Number);
      const [wb, gb] = b.split('|').map(Number);
      if (wb !== wa) return wb - wa;
      return gb - ga;
    });
    const standings: MpliGroupStanding[] = [];
    for (const ck of keys) {
      const group = clusters.get(ck)!;
      if (group.length > 1) {
        const gIds = new Set(group.map((g) => g.team.id));
        const mini = new Map<string, { w: number; gd: number }>();
        for (const g of group) mini.set(g.team.id, { w: 0, gd: 0 });
        for (const m of matches) {
          if (!m.winner || !m.topTeam || !m.bottomTeam || m.topScore === null || m.bottomScore === null) continue;
          if (!gIds.has(m.topTeam.id) || !gIds.has(m.bottomTeam.id)) continue;
          const mt = mini.get(m.topTeam.id)!;
          const mb = mini.get(m.bottomTeam.id)!;
          mt.gd += m.topScore - m.bottomScore;
          mb.gd += m.bottomScore - m.topScore;
          if (m.winner.id === m.topTeam.id) mt.w += 1;
          else mb.w += 1;
        }
        group.sort((a, b) => {
          const ma = mini.get(a.team.id)!;
          const mb = mini.get(b.team.id)!;
          if (mb.w !== ma.w) return mb.w - ma.w;
          if (mb.gd !== ma.gd) return mb.gd - ma.gd;
          if (b.gameWins !== a.gameWins) return b.gameWins - a.gameWins;
          return a.team.name.localeCompare(b.team.name);
        });
      }
      standings.push(...group);
    }

    const doneGrp = matches.length > 0 && matches.every((m) => m.winner !== null);
    if (doneGrp) {
      standings.forEach((s, i) => {
        s.qualified = i < 2;
      });
    }
    return { key, label: `Group ${key}`, standings, matches, doneGrp };
  };

  const gA = buildGroup('A', grpA);
  const gB = buildGroup('B', grpB);
  groups.push(
    { key: gA.key, label: gA.label, standings: gA.standings, matches: gA.matches },
    { key: gB.key, label: gB.label, standings: gB.standings, matches: gB.matches }
  );

  const a1 = gA.doneGrp ? gA.standings[0]?.team ?? null : null;
  const a2 = gA.doneGrp ? gA.standings[1]?.team ?? null : null;
  const b1 = gB.doneGrp ? gB.standings[0]?.team ?? null : null;
  const b2 = gB.doneGrp ? gB.standings[1]?.team ?? null : null;

  matchOrder.push('mpli_sf1', 'mpli_sf2', 'mpli_3rd', 'mpli_gf');
  const sf1 = resolveBoMatch('mpli_sf1', 'Semifinal 1 (Bo5)', 5, a1, b2, 'Juara Grup A', 'Runner-Up Grup B', state.scores);
  const sf2 = resolveBoMatch('mpli_sf2', 'Semifinal 2 (Bo5)', 5, b1, a2, 'Juara Grup B', 'Runner-Up Grup A', state.scores);
  const thirdMatch = resolveBoMatch('mpli_3rd', 'Juara 3 (Bo5)', 5, sf1.loser, sf2.loser, 'Kalah SF1', 'Kalah SF2', state.scores);
  const gf = resolveBoMatch('mpli_gf', 'Grand Final (Bo7)', 7, sf1.winner, sf2.winner, 'Pemenang SF1', 'Pemenang SF2', state.scores);

  const knockout = [sf1, sf2, thirdMatch, gf];
  const allMatches = [...gA.matches, ...gB.matches, ...knockout];
  const doneCount = allMatches.filter((m) => m.winner !== null).length;

  // Build circle-method daily schedule for each 6-team group so NO team plays twice on the same day.
  const buildGroupRoundMap = (gTeams: IntlTeam[], gMatches: MpliMatchNode[]) => {
    const byPair = new Map<string, MpliMatchNode>();
    for (const m of gMatches) {
      if (!m.topTeam || !m.bottomTeam) continue;
      const k = m.topTeam.id < m.bottomTeam.id ? `${m.topTeam.id}__${m.bottomTeam.id}` : `${m.bottomTeam.id}__${m.topTeam.id}`;
      byPair.set(k, m);
    }
    const rounds: MpliMatchNode[][] = [];
    const n = gTeams.length;
    if (n < 2) return rounds;
    const ids = gTeams.map((t) => t.id);
    const padded = n % 2 === 1 ? [...ids, '__BYE__'] : ids;
    const fixed = padded[0];
    const rotating = padded.slice(1);
    for (let r = 0; r < padded.length - 1; r++) {
      const order = [fixed, ...rotating];
      const dayMatches: MpliMatchNode[] = [];
      for (let i = 0; i < padded.length / 2; i++) {
        const a = order[i];
        const b = order[padded.length - 1 - i];
        if (a === '__BYE__' || b === '__BYE__') continue;
        const k = a < b ? `${a}__${b}` : `${b}__${a}`;
        const node = byPair.get(k);
        if (node) dayMatches.push(node);
      }
      rounds.push(dayMatches);
      rotating.unshift(rotating.pop()!);
    }
    return rounds;
  };

  const roundsA = buildGroupRoundMap(grpA, gA.matches);
  const roundsB = buildGroupRoundMap(grpB, gB.matches);
  const maxGroupDays = Math.max(roundsA.length, roundsB.length);
  const scheduleDays: MpliScheduleDay[] = [];
  for (let d = 0; d < maxGroupDays; d++) {
    scheduleDays.push({
      day: d + 1,
      label: `Hari ${d + 1}`,
      subtitle: `Group Stage · Ronde ${d + 1} (Bo3)`,
      matches: [...(roundsA[d] ?? []), ...(roundsB[d] ?? [])],
    });
  }
  scheduleDays.push({
    day: maxGroupDays + 1,
    label: `Hari ${maxGroupDays + 1}`,
    subtitle: 'Knockout · Semifinal (Bo5)',
    matches: [sf1, sf2],
  });
  scheduleDays.push({
    day: maxGroupDays + 2,
    label: `Hari ${maxGroupDays + 2}`,
    subtitle: 'Finals · Juara 3 (Bo5) & Grand Final (Bo7)',
    matches: [thirdMatch, gf],
  });

  return {
    editionNumber: state.editionNumber,
    editionLabel: `MPLI S${state.editionNumber}`,
    teams,
    groups,
    knockout,
    scheduleDays,
    matchOrder,
    champion: gf.winner,
    runnerUp: gf.loser,
    thirdPlace: thirdMatch.winner,
    isComplete: gf.winner !== null,
    doneCount,
    totalCount: allMatches.length,
  };
}

export function autoSimulateMpli(params: {
  state: MpliEditionState;
  teams: IntlTeam[];
  salt: string;
  dynamicPowers?: Record<TeamId, number>;
  trajectories?: Record<TeamId, TeamTrendSnapshot>;
}): MpliEditionState {
  const { teams, salt, dynamicPowers, trajectories } = params;
  const scores: Record<string, IntlSeriesScore> = { ...params.state.scores };

  const simMatch = (m: MpliMatchNode) => {
    if (!m.topTeam || !m.bottomTeam || m.winner) return;
    const rng = mulberry32(hashSeed(`mpli:${params.state.editionNumber}:${salt}:${m.id}`));
    const pA = getEffectiveTeamPower(m.topTeam, dynamicPowers);
    const pB = getEffectiveTeamPower(m.bottomTeam, dynamicPowers);
    const vA = getTeamVolatility(m.topTeam.mplTeamId ?? m.topTeam.id, trajectories);
    const vB = getTeamVolatility(m.bottomTeam.mplTeamId ?? m.bottomTeam.id, trajectories);
    const baseProb = computeDynamicWinProb(pA, pB, vA, vB, rng);
    const needed = m.bestOf === 7 ? 4 : m.bestOf === 5 ? 3 : 2;
    let wA = 0;
    let wB = 0;
    let mom = 0;
    while (wA < needed && wB < needed) {
      const p = Math.max(0.08, Math.min(0.92, baseProb + mom));
      if (rng() < p) {
        wA += 1;
        mom = Math.min(0.05, mom + 0.02);
      } else {
        wB += 1;
        mom = Math.max(-0.05, mom - 0.02);
      }
    }
    scores[m.id] = { topScore: wA, bottomScore: wB };
  };

  let cur = resolveMpliTournament({ ...params.state, scores }, teams);
  for (const g of cur.groups) {
    for (const m of g.matches) simMatch(m);
  }
  cur = resolveMpliTournament({ ...params.state, scores }, teams);
  for (const id of ['mpli_sf1', 'mpli_sf2']) {
    const m = cur.knockout.find((x) => x.id === id);
    if (m) simMatch(m);
  }
  cur = resolveMpliTournament({ ...params.state, scores }, teams);
  for (const id of ['mpli_3rd', 'mpli_gf']) {
    const m = cur.knockout.find((x) => x.id === id);
    if (m) simMatch(m);
  }
  return { ...params.state, scores };
}

export function buildArchivedMpli(resolved: ResolvedMpli, cycleYear: number): ArchivedRegionalTournament | null {
  if (!resolved.champion || !resolved.runnerUp) return null;
  const bracket: ArchivedTournamentMatch[] = resolved.knockout
    .filter((m) => m.topTeam && m.bottomTeam && m.topScore !== null && m.bottomScore !== null)
    .map((m) => ({
      stage: m.id === 'mpli_gf' ? 'GF' : m.id === 'mpli_sf1' ? 'SF1' : m.id === 'mpli_sf2' ? 'SF2' : '3RD',
      label: m.stageLabel,
      team1Name: m.topTeam!.name,
      team1ShortName: m.topTeam!.shortName,
      team1LogoId: m.topTeam!.mplTeamId ?? m.topTeam!.id,
      team1Color: m.topTeam!.color,
      team1Region: m.topTeam!.region,
      team2Name: m.bottomTeam!.name,
      team2ShortName: m.bottomTeam!.shortName,
      team2LogoId: m.bottomTeam!.mplTeamId ?? m.bottomTeam!.id,
      team2Color: m.bottomTeam!.color,
      team2Region: m.bottomTeam!.region,
      score1: m.topScore!,
      score2: m.bottomScore!,
      winner: m.winner?.id === m.topTeam!.id ? 1 : 2,
    }));

  const gf = resolved.knockout.find((m) => m.id === 'mpli_gf');
  const champScore =
    gf && gf.topScore !== null && gf.bottomScore !== null
      ? gf.winner?.id === gf.topTeam?.id
        ? `${gf.topScore} - ${gf.bottomScore}`
        : `${gf.bottomScore} - ${gf.topScore}`
      : '4 - 0';

  const idParticipants = resolved.teams
    .filter((t) => t.region === 'ID')
    .map((t) => ({ id: t.mplTeamId ?? t.id, name: t.name, shortName: t.shortName }));

  return {
    id: `mpli-s${resolved.editionNumber}-y${cycleYear}`,
    region: 'CROSS',
    year: cycleYear,
    splitLabel: `MPLI S${resolved.editionNumber}`,
    name: `MPLI Invitational S${resolved.editionNumber}`,
    tier: 'A',
    championId: resolved.champion.mplTeamId ?? resolved.champion.id,
    championLogoId: resolved.champion.mplTeamId ?? resolved.champion.id,
    championName: resolved.champion.name,
    championShortName: resolved.champion.shortName,
    championRegion: resolved.champion.region as ArchivedRegionalTournament['championRegion'],
    championColor: resolved.champion.color,
    runnerUpId: resolved.runnerUp.mplTeamId ?? resolved.runnerUp.id,
    runnerUpLogoId: resolved.runnerUp.mplTeamId ?? resolved.runnerUp.id,
    runnerUpName: resolved.runnerUp.name,
    runnerUpShortName: resolved.runnerUp.shortName,
    runnerUpRegion: resolved.runnerUp.region as ArchivedRegionalTournament['runnerUpRegion'],
    runnerUpColor: resolved.runnerUp.color,
    finalScore: champScore,
    teamCount: resolved.teams.length,
    participantIds: resolved.teams.map((t) => t.mplTeamId ?? t.id),
    participantRegions: Array.from(
      new Set(resolved.teams.map((t) => t.region as ArchivedRegionalTournament['championRegion']))
    ),
    indonesianParticipants: idParticipants,
    bracket,
    isMpli: true,
  };
}

export function extractMpliMilpEvents(
  resolved: ResolvedMpli
): {
  events: import('./milpRanking').MilpMatchEvent[];
  bonuses: import('./milpRanking').MilpPodiumBonusEvent[];
} {
  const events: import('./milpRanking').MilpMatchEvent[] = [];
  const bonuses: import('./milpRanking').MilpPodiumBonusEvent[] = [];
  const resolveId = (t: IntlTeam) => t.mplTeamId ?? t.id;

  // Group stage (2.2 weight, 20% loss shield)
  for (const g of resolved.groups) {
    for (const m of g.matches) {
      if (!m.winner || !m.topTeam || !m.bottomTeam || m.topScore === null || m.bottomScore === null) continue;
      events.push({
        teamAId: resolveId(m.topTeam),
        teamBId: resolveId(m.bottomTeam),
        resultA: m.winner.id === m.topTeam.id ? 1 : 0,
        scoreA: m.topScore,
        scoreB: m.bottomScore,
        importance: 2.2,
        lossProtection: 0.2,
        isInternational: true,
        label: `${resolved.editionLabel} ${m.stageLabel}`,
      });
    }
  }

  // Knockout stage (12 / 18 GF, 25% loss shield)
  for (const m of resolved.knockout) {
    if (!m.winner || !m.topTeam || !m.bottomTeam || m.topScore === null || m.bottomScore === null) continue;
    events.push({
      teamAId: resolveId(m.topTeam),
      teamBId: resolveId(m.bottomTeam),
      resultA: m.winner.id === m.topTeam.id ? 1 : 0,
      scoreA: m.topScore,
      scoreB: m.bottomScore,
      importance: m.id === 'mpli_gf' ? 18 : 12,
      lossProtection: 0.25,
      isInternational: true,
      label: `${resolved.editionLabel} ${m.stageLabel}`,
    });
  }

  if (resolved.champion) {
    bonuses.push({
      teamId: resolveId(resolved.champion),
      bonus: 20,
      titleType: 'regional_pro',
      isInternational: true,
      titleAward: {
        id: `mpli:s${resolved.editionNumber}`,
        name: resolved.editionLabel,
        tier: 'A',
        category: 'regional_pro',
        seasonLabel: `S${resolved.editionNumber}`,
      },
    });
  }
  if (resolved.runnerUp) {
    bonuses.push({
      teamId: resolveId(resolved.runnerUp),
      bonus: 8,
      isInternational: true,
    });
  }
  if (resolved.thirdPlace) {
    bonuses.push({
      teamId: resolveId(resolved.thirdPlace),
      bonus: 4,
      isInternational: true,
    });
  }

  return { events, bonuses };
}
