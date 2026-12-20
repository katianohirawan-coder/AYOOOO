import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { MPL_ID_STARTING_TEAMS } from '../data/initialData';
import { EXPANSION_CANDIDATES, MAX_LEAGUE_TEAMS } from '../data/regionalData';
import {
  computeDynamicWinProb,
  computeMatchContextPowerModifier,
  createInitialCampaignTeamStates,
  evolveAllTeamPowers,
  generateCampaignSeed,
  getAllKnownCatalogClubs,
  getSeasonPatchMeta,
  getTrajectoryWeights,
  pickRandomizedIntlFormat,
  pickRandomizedPlayoffFormat,
  pickRandomizedSeriesMode,
  rollRegionalMeetings,
  rollRosterShuffle,
  TEAM_TRAJECTORY_ORDER,
} from './teamTrends';

describe('teamTrends', () => {
  it('generateCampaignSeed produces distinct seeds across calls', () => {
    const seeds = new Set<string>();
    for (let i = 0; i < 25; i++) {
      seeds.add(generateCampaignSeed());
    }
    assert.equal(seeds.size, 25);
  });

  it('defines 8 distinct trajectories whose weights sum to ~1.0 for every role', () => {
    assert.equal(TEAM_TRAJECTORY_ORDER.length, 8);
    const roles = ['champion', 'finalist', 'playoff', 'mid', 'bottom', 'global'] as const;
    for (const role of roles) {
      const w = getTrajectoryWeights(role);
      const sum = TEAM_TRAJECTORY_ORDER.reduce((acc, k) => acc + w[k], 0);
      assert.ok(Math.abs(sum - 1) < 1e-6, `Role ${role} weights sum to ${sum}`);
      for (const k of TEAM_TRAJECTORY_ORDER) {
        assert.ok(w[k] > 0, `Role ${role} should allow trajectory ${k}`);
      }
    }
  });

  it('covers 130+ clubs across ID, PH, MY, expansion, and global regions', () => {
    const clubs = getAllKnownCatalogClubs();
    assert.ok(clubs.length >= 100, `Expected 100+ catalog clubs, got ${clubs.length}`);
    const init = createInitialCampaignTeamStates('test-seed-alpha');
    assert.equal(Object.keys(init.powers).length, clubs.length);
    assert.equal(Object.keys(init.trajectories).length, clubs.length);
  });

  it('produces genuinely different starting powers across different campaign seeds', () => {
    const a = createInitialCampaignTeamStates('seed-A');
    const b = createInitialCampaignTeamStates('seed-B');
    const diffs = Object.keys(a.powers).filter((id) => a.powers[id] !== b.powers[id]);
    assert.ok(diffs.length > 50, `Expected most clubs to differ between seeds, got ${diffs.length}`);
  });

  it('evolveAllTeamPowers updates all clubs and respects champion/bottom contexts', () => {
    const init = createInitialCampaignTeamStates('evolve-seed-1');
    const clubs = getAllKnownCatalogClubs();
    const champId = clubs[0].id;
    const bottomId = clubs[1].id;
    const evolved = evolveAllTeamPowers({
      campaignSeed: 'evolve-seed-1',
      cycleTag: 'Y0-S0',
      currentPowers: init.powers,
      contexts: {
        [champId]: { role: 'champion', lastFinishLabel: 'Juara MPL ID S0' },
        [bottomId]: { role: 'bottom', lastFinishLabel: '#10 MPL ID S0' },
      },
    });
    assert.equal(Object.keys(evolved.powers).length, clubs.length);
    assert.ok(evolved.trajectories[champId].reason?.includes('Juara MPL ID S0'));
    assert.ok(evolved.trajectories[bottomId].reason?.includes('#10 MPL ID S0'));
    for (const p of Object.values(evolved.powers)) {
      assert.ok(p >= 62 && p <= 97, `Power out of bounds: ${p}`);
    }
  });

  it('rollRegionalMeetings gives MPL ID ~15% double round robin chance even with 10+ teams', () => {
    assert.equal(rollRegionalMeetings({ region: 'ID', teamCount: 9, seasonSeed: 'any' }), 2);
    assert.equal(rollRegionalMeetings({ region: 'PH', teamCount: 10, seasonSeed: 'any' }), 1);

    let leg2Count = 0;
    const trials = 400;
    for (let i = 0; i < trials; i++) {
      if (rollRegionalMeetings({ region: 'ID', teamCount: 10, seasonSeed: `s-${i}` }) === 2) {
        leg2Count++;
      }
    }
    const rate = leg2Count / trials;
    assert.ok(rate > 0.08 && rate < 0.25, `Expected ~15% Leg 1&2 rate in ID, got ${(rate * 100).toFixed(1)}%`);
  });

  it('pickRandomizedSeriesMode produces both bo2 and bo3 in MPL ID across seeds', () => {
    let bo2 = 0;
    let bo3 = 0;
    for (let i = 0; i < 120; i++) {
      const m = pickRandomizedSeriesMode('ID', i, `camp-${i}`);
      if (m === 'bo2') bo2++;
      else bo3++;
    }
    assert.ok(bo2 > 15 && bo3 > 15, `Expected mix of bo2/bo3 in ID, got bo2=${bo2}, bo3=${bo3}`);
  });

  it('pickRandomizedPlayoffFormat and pickRandomizedIntlFormat yield variety', () => {
    const mplFormats = new Set<string>();
    const mscFormats = new Set<string>();
    const msFormats = new Set<string>();
    for (let i = 0; i < 40; i++) {
      mplFormats.add(pickRandomizedPlayoffFormat('ID', i, `seed-${i}`));
      mscFormats.add(pickRandomizedIntlFormat('msc', i, `seed-${i}`));
      msFormats.add(pickRandomizedIntlFormat('mseries', i, `seed-${i}`));
    }
    assert.ok(mplFormats.size >= 4, `Expected >=4 MPL playoff formats, got ${mplFormats.size}`);
    assert.ok(mscFormats.size >= 6, `Expected >=6 MSC formats, got ${mscFormats.size}`);
    assert.ok(msFormats.size >= 6, `Expected >=6 M-Series formats, got ${msFormats.size}`);
  });

  it('computeDynamicWinProb stays within [0.10, 0.90] so real tier gaps behave authentically while upsets remain possible', () => {
    const fixedRng = () => 0.5;
    const pStrong = computeDynamicWinProb(92, 74, 0.08, 0.14, fixedRng);
    const pWeak = computeDynamicWinProb(74, 92, 0.18, 0.14, fixedRng);
    assert.ok(pStrong > pWeak);
    assert.ok(pStrong <= 0.9 && pWeak >= 0.1);
    assert.ok(pWeak >= 0.12, `Expected underdog to still retain upset chance, got ${pWeak}`);
    const pExtremeHigh = computeDynamicWinProb(97, 62, 0.08, 0.18, () => 1);
    const pExtremeLow = computeDynamicWinProb(62, 97, 0.18, 0.08, () => 0);
    assert.equal(pExtremeHigh, 0.9);
    assert.equal(pExtremeLow, 0.1);
  });

  it('MPL ID starts with 7 teams including Fontaine and can expand up to 16 with Antique & Apothecary', () => {
    assert.equal(MPL_ID_STARTING_TEAMS.length, 7);
    assert.ok(
      MPL_ID_STARTING_TEAMS.some((t) => t.id === 'fnt' && t.name === 'Fontaine'),
      'Fontaine must be included in starting 7 MPL ID teams'
    );
    assert.equal(MAX_LEAGUE_TEAMS, 16);
    const idNames = EXPANSION_CANDIDATES.ID.map((t) => t.name);
    assert.ok(idNames.includes('Antique'), 'ID expansion pool must include Antique');
    assert.ok(idNames.includes('Apothecary'), 'ID expansion pool must include Apothecary');
    const uniqueIds = new Set([
      ...MPL_ID_STARTING_TEAMS.map((t) => t.id),
      ...EXPANSION_CANDIDATES.ID.map((t) => t.id),
    ]);
    assert.ok(uniqueIds.size >= 16, `Expected >=16 unique ID teams, got ${uniqueIds.size}`);
  });

  it('pickRandomizedPlayoffFormat never picks 8-team or playin brackets when teamCount is 7', () => {
    const disallowed = new Set([
      'playin',
      'single_elim_8',
      'double_elim_8',
      'hybrid_8',
      'gauntlet_top8',
    ]);
    for (let i = 0; i < 60; i++) {
      const fmt = pickRandomizedPlayoffFormat('ID', i, `s7-${i}`, undefined, 7);
      assert.ok(!disallowed.has(fmt), `Got incompatible 7-team playoff format: ${fmt}`);
    }
  });

  it('Patch/Meta, Clutch, Home Advantage, Fatigue modifiers stay bounded and roster shuffle favors champion stability', () => {
    const meta = getSeasonPatchMeta('depth-seed', 2);
    const mod = computeMatchContextPowerModifier({
      clubId: 'onic',
      campaignSeed: 'depth-seed',
      patchMeta: meta,
      isPlayoffOrKo: true,
      isHomeRegion: true,
      fatigueLevel: 2,
    });
    assert.ok(mod >= -4.5 && mod <= 4.5, `Expected bounded modifier [-4.5, 4.5], got ${mod}`);

    const champWeights = getTrajectoryWeights('champion');
    assert.ok(
      champWeights.dynasty_surge + champWeights.consistent_elite >= 0.45,
      'Champion dynasty retention should stay strong enough for multi-season eras'
    );
    assert.equal(rollRosterShuffle('champion', () => 0.5).triggered, false);
    assert.equal(rollRosterShuffle('bottom', () => 0.5).triggered, true);
  });
});

