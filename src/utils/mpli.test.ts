import assert from 'node:assert/strict';
import test from 'node:test';
import { simulateAllGlobalLeagues } from './globalLeagues.ts';
import {
  autoSimulateMpli,
  buildArchivedMpli,
  buildMpliParticipants,
  createInitialMpliState,
  extractMpliMilpEvents,
  resolveMpliTournament,
} from './mpli.ts';

test('MPLI builds 12 participants with 10 Direct + 2 Wildcard from league podiums', () => {
  const globalLeagues = simulateAllGlobalLeagues({ seedKey: 'mpli-test', seasonNumber: 1 });
  const teams = buildMpliParticipants({
    idTop3: { champion: null, runnerUp: null, third: null },
    phTop3: { champion: null, runnerUp: null, third: null },
    myTop3: { champion: null, runnerUp: null, third: null },
    globalLeagues,
    editionNumber: 1,
  });

  assert.equal(teams.length, 12);
  const direct = teams.filter((t) => t.qualificationType === 'direct');
  const wc = teams.filter((t) => t.qualificationType === 'wildcard');
  assert.equal(direct.length, 10);
  assert.equal(wc.length, 2);
});

test('MPLI auto-simulates cleanly, archives validly, and emits 50% MILP events', () => {
  const globalLeagues = simulateAllGlobalLeagues({ seedKey: 'mpli-sim', seasonNumber: 2 });
  const teams = buildMpliParticipants({
    idTop3: { champion: null, runnerUp: null, third: null },
    phTop3: { champion: null, runnerUp: null, third: null },
    myTop3: { champion: null, runnerUp: null, third: null },
    globalLeagues,
    editionNumber: 2,
  });

  const simmed = autoSimulateMpli({
    state: createInitialMpliState(2),
    teams,
    salt: 's1',
  });
  const resolved = resolveMpliTournament(simmed, teams);

  assert.equal(resolved.isComplete, true);
  assert.ok(resolved.champion);
  assert.ok(resolved.runnerUp);
  assert.ok(resolved.thirdPlace);
  assert.notEqual(resolved.champion.id, resolved.runnerUp.id);

  const archived = buildArchivedMpli(resolved, 2);
  assert.ok(archived);
  assert.equal(archived.isMpli, true);
  assert.equal(archived.tier, 'A');
  assert.equal(archived.bracket?.length, 4);

  const { events, bonuses } = extractMpliMilpEvents(resolved);
  assert.equal(events.length, 34); // 30 group matches + 4 knockout matches
  assert.equal(bonuses.length, 3); // champ (+20), runner-up (+8), third (+4)
  assert.equal(bonuses[0].bonus, 20);
});
