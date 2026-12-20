import assert from 'node:assert/strict';
import test from 'node:test';
import { EMPTY_PLAYOFF_SCORES } from '../data/initialData.ts';
import {
  buildGlobalLeagueArchive,
  GLOBAL_CHALLENGER_REGIONS,
  getQualifiedTeamsFromGlobalLeague,
  simulateAllGlobalLeagues,
} from './globalLeagues.ts';

test('simulateAllGlobalLeagues simulates all 15 challenger leagues with valid podiums when complete', () => {
  const map = simulateAllGlobalLeagues({
    seedKey: 'unit-test-seed',
    seasonNumber: 1,
  });

  assert.equal(Object.keys(map).length, 15);
  for (const region of GLOBAL_CHALLENGER_REGIONS) {
    const lg = map[region];
    assert.ok(lg, `League ${region} missing`);
    assert.equal(lg.isComplete, true, `${region} should be complete by default`);
    assert.ok(lg.standings.length >= 3, `${region} should have >= 3 teams`);
    assert.equal(lg.mplStandings.length, lg.teams.length, `${region} mplStandings must match team count`);
    assert.ok(lg.champion, `${region} must have champion`);
    assert.ok(lg.runnerUp, `${region} must have runnerUp`);
    assert.notEqual(lg.champion.id, lg.runnerUp.id, `${region} champion and runnerUp must differ`);
    assert.ok(lg.playoffs.length >= 2, `${region} must play playoffs`);
    const gf = lg.playoffs.find((m) => m.id.endsWith('_gf'));
    assert.ok(gf, `${region} must have a Grand Final`);
    assert.equal(gf.winner.id, lg.champion.id);
    assert.equal(gf.loser.id, lg.runnerUp.id);
    assert.equal(lg.regionalPlayed, lg.regionalTotal, `${region} regular season must be complete`);

    const archive = buildGlobalLeagueArchive(lg, 0, 'Split 1 · Musim 0');
    assert.equal(archive.region, region);
    assert.equal(archive.season, 1);
    assert.equal(archive.champion, lg.champion.name);
    assert.equal(archive.runnerUp, lg.runnerUp.name);
    assert.equal(archive.regularSeason.length, lg.teams.length);
  }
});

test('simulateAllGlobalLeagues strictly syncs progress 1:1 with MPL ID and never runs ahead', () => {
  // At 0/42 MPL ID, ALL 15 challenger leagues must remain at 0 played with no champion
  const zeroMap = simulateAllGlobalLeagues({
    seedKey: 'sync-zero-seed',
    seasonNumber: 0,
    idPlayedCount: 0,
    idTotalCount: 42,
    idPlayoffScores: EMPTY_PLAYOFF_SCORES,
    idPlayoffFormat: 'page_playoff_4',
    idTeamCount: 7,
    idSeason: 0,
  });

  for (const region of GLOBAL_CHALLENGER_REGIONS) {
    const lg = zeroMap[region];
    assert.equal(lg.regionalPlayed, 0, `${region} must not play before MPL ID`);
    assert.equal(lg.playoffPlayed, 0, `${region} playoffs must not start before MPL ID`);
    assert.equal(lg.isComplete, false, `${region} must not finish before MPL ID`);
    assert.equal(lg.champion, null, `${region} must have null champion at 0/42`);
    assert.equal(lg.runnerUp, null, `${region} must have null runnerUp at 0/42`);
    assert.deepEqual(getQualifiedTeamsFromGlobalLeague(lg, 2, false), []);
  }

  // At 21/42 MPL ID, leagues advance proportionally but playoffs stay empty
  const midMap = simulateAllGlobalLeagues({
    seedKey: 'sync-mid-seed',
    seasonNumber: 0,
    idPlayedCount: 21,
    idTotalCount: 42,
    idPlayoffScores: EMPTY_PLAYOFF_SCORES,
    idPlayoffFormat: 'page_playoff_4',
    idTeamCount: 7,
    idSeason: 0,
  });
  for (const region of GLOBAL_CHALLENGER_REGIONS) {
    const lg = midMap[region];
    assert.ok(lg.regionalPlayed > 0 && lg.regionalPlayed < lg.regionalTotal, `${region} should be mid-season (${lg.regionalPlayed}/${lg.regionalTotal})`);
    assert.equal(lg.playoffPlayed, 0, `${region} playoffs must wait for full reg season`);
    assert.equal(lg.isComplete, false);
    assert.equal(lg.champion, null);
  }

  // At 42/42 MPL ID + Grand Final complete, ALL 15 leagues finish cleanly
  const doneMap = simulateAllGlobalLeagues({
    seedKey: 'sync-mid-seed',
    seasonNumber: 0,
    idPlayedCount: 42,
    idTotalCount: 42,
    idPlayoffScores: { ...EMPTY_PLAYOFF_SCORES, grand_final: { topScore: 3, bottomScore: 1 } },
    idPlayoffFormat: 'page_playoff_4',
    idTeamCount: 7,
    idSeason: 0,
  });
  for (const region of GLOBAL_CHALLENGER_REGIONS) {
    const lg = doneMap[region];
    assert.equal(lg.regionalPlayed, lg.regionalTotal);
    assert.equal(lg.isComplete, true, `${region} must complete when MPL ID GF completes`);
    assert.ok(lg.champion && lg.runnerUp);
  }
});

test('getQualifiedTeamsFromGlobalLeague strictly returns league podiums with Direct/Wildcard tags', () => {
  const map = simulateAllGlobalLeagues({
    seedKey: 'strict-qual-test',
    seasonNumber: 2,
  });
  const eeca = map.EECA;
  assert.ok(eeca.champion && eeca.runnerUp);
  const direct = getQualifiedTeamsFromGlobalLeague(eeca, 2, false);
  assert.equal(direct.length, 2);
  assert.equal(direct[0].id, eeca.champion.id);
  assert.equal(direct[0].qualificationType, 'direct');
  assert.equal(direct[0].originPlacement, 1);
  assert.match(direct[0].qualificationLabel ?? '', /Juara/);

  assert.equal(direct[1].id, eeca.runnerUp.id);
  assert.equal(direct[1].qualificationType, 'direct');
  assert.equal(direct[1].originPlacement, 2);

  const wc = getQualifiedTeamsFromGlobalLeague(eeca, 1, true);
  assert.equal(wc.length, 1);
  assert.equal(wc[0].id, eeca.champion.id);
  assert.equal(wc[0].qualificationType, 'wildcard');
  assert.match(wc[0].qualificationLabel ?? '', /WC/);
});
