import { Archive, CalendarDays, Filter, Play, RotateCcw, Trophy } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { IntlSeriesScore } from '../types/international';
import type { MpliMatchNode, ResolvedMpli } from '../utils/mpli';
import { IntlMatchModal } from './IntlMatchModal';
import { IntlTeamBadge } from './TeamLogo';

interface MpliTournamentViewProps {
  resolved: ResolvedMpli;
  isArchived: boolean;
  onUpdateScore: (matchId: string, score: IntlSeriesScore) => void;
  onAutoSimulate: () => void;
  onReset: () => void;
  onArchive: () => void;
}

function scorePresets(bestOf: 3 | 5 | 7): [number, number][] {
  if (bestOf === 7) {
    return [
      [4, 0],
      [4, 1],
      [4, 2],
      [4, 3],
      [3, 4],
      [2, 4],
      [1, 4],
      [0, 4],
    ];
  }
  if (bestOf === 5) {
    return [
      [3, 0],
      [3, 1],
      [3, 2],
      [2, 3],
      [1, 3],
      [0, 3],
    ];
  }
  return [
    [2, 0],
    [2, 1],
    [1, 2],
    [0, 2],
  ];
}

function MatchScoreEditor({
  match,
  onUpdateScore,
  onOpenModal,
}: {
  match: MpliMatchNode;
  onUpdateScore: (matchId: string, score: IntlSeriesScore) => void;
  onOpenModal?: (match: MpliMatchNode) => void;
}) {
  const ready = Boolean(match.topTeam && match.bottomTeam);
  const topWon = Boolean(match.winner && match.topTeam && match.winner.id === match.topTeam.id);
  const botWon = Boolean(match.winner && match.bottomTeam && match.winner.id === match.bottomTeam.id);
  const hasWildcard =
    match.topTeam?.qualificationType === 'wildcard' ||
    match.bottomTeam?.qualificationType === 'wildcard';
  const presets = scorePresets(match.bestOf);
  const val =
    match.topScore !== null && match.bottomScore !== null
      ? `${match.topScore}-${match.bottomScore}`
      : '';

  return (
    <div
      className={`rounded-[3px] border bg-[#16181c] ${
        match.id === 'mpli_gf'
          ? 'border-[#6b4f18]'
          : hasWildcard
            ? 'border-[#b45309]/55'
            : 'border-[#2d3036]'
      }`}
    >
      <div
        className={`flex items-center justify-between border-b px-2.5 py-1 text-[10.5px] font-semibold ${
          match.id === 'mpli_gf'
            ? 'border-[#6b4f18]/60 bg-[#241c0d] text-[#fde047]'
            : 'border-[#282b31] bg-[#1e2127] text-[#9ca3af]'
        }`}
      >
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="truncate">{match.stageLabel}</span>
          {hasWildcard && (
            <span className="shrink-0 rounded-[2px] border border-[#b45309]/70 bg-[#2a1d08] px-1 py-0 font-mono text-[8.5px] font-bold text-[#fbbf24]">
              WC
            </span>
          )}
        </div>
        {ready && (
          <select
            aria-label={`Skor ${match.stageLabel}`}
            data-testid={`mpli-score-select-${match.id}`}
            value={val}
            onChange={(e) => {
              const raw = e.target.value;
              if (!raw) {
                onUpdateScore(match.id, { topScore: null, bottomScore: null });
                return;
              }
              const [t, b] = raw.split('-').map(Number);
              onUpdateScore(match.id, { topScore: t, bottomScore: b });
            }}
            className="rounded-[2px] border border-[#3a3d42] bg-[#141518] px-1.5 py-0.5 font-mono text-[10px] font-bold text-white focus:border-[#70b0ff] focus:outline-none"
          >
            <option value="">Skor…</option>
            {presets.map(([t, b]) => (
              <option key={`${t}-${b}`} value={`${t}-${b}`}>
                {t}-{b}
              </option>
            ))}
          </select>
        )}
      </div>

      <button
        type="button"
        disabled={!ready || !onOpenModal}
        onClick={() => ready && onOpenModal?.(match)}
        data-testid={`mpli-match-btn-${match.id}`}
        className={`block w-full divide-y divide-[#25282e] text-left transition-colors ${
          ready && onOpenModal ? 'hover:bg-[#1e222a]' : 'cursor-default'
        }`}
      >
        <div className="flex items-center justify-between gap-2 px-2.5 py-1.5">
          <div className="flex min-w-0 items-center gap-1.5">
            {match.topTeam ? (
              <>
                <IntlTeamBadge team={match.topTeam} size={16} />
                <span
                  className={`truncate text-[11.5px] ${
                    topWon ? 'font-bold text-white' : 'text-[#cbd5e1]'
                  }`}
                >
                  {match.topTeam.name}
                </span>
                {match.topTeam.qualificationType === 'wildcard' && (
                  <span className="shrink-0 rounded-[2px] border border-[#b45309] bg-[#2a1d08] px-1 py-0 font-mono text-[8.5px] font-bold text-[#fbbf24]">
                    WC
                  </span>
                )}
              </>
            ) : (
              <span className="truncate text-[11px] italic text-[#6b7280]">
                {match.topPlaceholder}
              </span>
            )}
          </div>
          <span
            className={`font-mono text-[12px] tabular-nums ${
              topWon ? 'font-bold text-[#4ade80]' : 'text-[#9ca3af]'
            }`}
          >
            {match.topScore ?? '—'}
          </span>
        </div>

        <div className="flex items-center justify-between gap-2 px-2.5 py-1.5">
          <div className="flex min-w-0 items-center gap-1.5">
            {match.bottomTeam ? (
              <>
                <IntlTeamBadge team={match.bottomTeam} size={16} />
                <span
                  className={`truncate text-[11.5px] ${
                    botWon ? 'font-bold text-white' : 'text-[#cbd5e1]'
                  }`}
                >
                  {match.bottomTeam.name}
                </span>
                {match.bottomTeam.qualificationType === 'wildcard' && (
                  <span className="shrink-0 rounded-[2px] border border-[#b45309] bg-[#2a1d08] px-1 py-0 font-mono text-[8.5px] font-bold text-[#fbbf24]">
                    WC
                  </span>
                )}
              </>
            ) : (
              <span className="truncate text-[11px] italic text-[#6b7280]">
                {match.bottomPlaceholder}
              </span>
            )}
          </div>
          <span
            className={`font-mono text-[12px] tabular-nums ${
              botWon ? 'font-bold text-[#4ade80]' : 'text-[#9ca3af]'
            }`}
          >
            {match.bottomScore ?? '—'}
          </span>
        </div>
      </button>
    </div>
  );
}

export function MpliTournamentView({
  resolved,
  isArchived,
  onUpdateScore,
  onAutoSimulate,
  onReset,
  onArchive,
}: MpliTournamentViewProps) {
  const [slotFilter, setSlotFilter] = useState<'all' | 'direct' | 'wildcard'>('all');
  const [section, setSection] = useState<'overview' | 'schedule' | 'groups' | 'knockout'>('overview');
  const [scheduleWcOnly, setScheduleWcOnly] = useState(false);
  const [editingMatch, setEditingMatch] = useState<MpliMatchNode | null>(null);

  const directCount = useMemo(
    () => resolved.teams.filter((t) => t.qualificationType !== 'wildcard').length,
    [resolved.teams]
  );
  const wildcardCount = useMemo(
    () => resolved.teams.filter((t) => t.qualificationType === 'wildcard').length,
    [resolved.teams]
  );
  const visibleTeams = useMemo(() => {
    if (slotFilter === 'direct') return resolved.teams.filter((t) => t.qualificationType !== 'wildcard');
    if (slotFilter === 'wildcard') return resolved.teams.filter((t) => t.qualificationType === 'wildcard');
    return resolved.teams;
  }, [resolved.teams, slotFilter]);

  return (
    <div className="space-y-4" data-testid="mpli-view">
      {/* Header */}
      <div className="flex flex-col gap-3 rounded-[4px] border border-[#2d3036] bg-[#1a1c20] p-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-[17px] font-bold tracking-tight text-white">
              MPLI Invitational ({resolved.editionLabel})
            </h2>
            <span className="rounded-[2px] border border-[#2c4a6e] bg-[#162233] px-1.5 py-0.5 font-mono text-[10.5px] font-bold text-[#70b0ff]">
              A-Tier · Koefisien 50%
            </span>
            <span className="rounded-[2px] border border-[#3a3d42] bg-[#141518] px-1.5 py-0.5 font-mono text-[10.5px] text-[#cbd5e1] tabular-nums">
              {resolved.doneCount} / {resolved.totalCount} match
            </span>
            {isArchived && (
              <span className="rounded-[2px] border border-[#166534] bg-[#0f2416] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#4ade80]">
                DIARSIPKAN
              </span>
            )}
          </div>
          <p className="mt-1 text-[12px] text-[#9ca3af]">
            12 tim dari juara/runner-up liga (10 Direct + 2 Wildcard) · 2 Grup Round Robin Bo3 → Semifinal Bo5 &amp; Grand Final Bo7.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="mpli-sim-btn"
            onClick={onAutoSimulate}
            className="inline-flex items-center gap-1.5 rounded-[3px] border border-[#22c55e]/60 bg-[#185817] px-3 py-1.5 text-[12px] font-bold text-white transition-colors hover:bg-[#1f701e]"
          >
            <Play className="h-3.5 w-3.5" />
            <span>Simulasikan MPLI</span>
          </button>
          <button
            type="button"
            data-testid="mpli-reset-btn"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 rounded-[3px] border border-[#3f4654] bg-[#22252b] px-2.5 py-1.5 text-[12px] font-semibold text-[#cbd5e1] hover:bg-[#2c313a] hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset</span>
          </button>
          <button
            type="button"
            disabled={!resolved.isComplete || isArchived}
            data-testid="mpli-archive-btn"
            onClick={onArchive}
            className={`inline-flex items-center gap-1.5 rounded-[3px] border px-3 py-1.5 text-[12px] font-bold transition-colors ${
              resolved.isComplete && !isArchived
                ? 'border-[#b45309] bg-[#36260a] text-[#fde047] hover:bg-[#49330e]'
                : 'cursor-not-allowed border-[#343840] bg-[#1c1f24] text-[#6b7280]'
            }`}
          >
            <Archive className="h-3.5 w-3.5" />
            <span>{isArchived ? 'Sudah Diarsipkan' : 'Arsipkan ke History'}</span>
          </button>
        </div>
      </div>

      {/* Champion Banner if completed */}
      {resolved.champion && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[4px] border border-[#6b4f18] bg-[#221b0e] px-4 py-3">
          <div className="flex items-center gap-3">
            <Trophy className="h-6 w-6 text-[#fbbf24]" />
            <div>
              <div className="text-[10.5px] font-semibold uppercase tracking-wider text-[#fbbf24]">
                Juara {resolved.editionLabel} (A-Tier · +20 MILP)
              </div>
              <div className="flex items-center gap-2 text-[16px] font-bold text-white">
                <IntlTeamBadge team={resolved.champion} size={22} />
                <span>{resolved.champion.name}</span>
                {resolved.champion.qualificationType === 'wildcard' && (
                  <span className="rounded-[2px] border border-[#b45309] bg-[#2a1d08] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#fbbf24]">
                    CINDERELLA WILDCARD
                  </span>
                )}
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-[12px] text-[#cbd5e1]">
            <div>
              <span className="text-[#9ca3af]">Runner-Up: </span>
              <strong className="text-white">{resolved.runnerUp?.name ?? '—'}</strong>
            </div>
            <div>
              <span className="text-[#9ca3af]">#3: </span>
              <strong className="text-white">{resolved.thirdPlace?.name ?? '—'}</strong>
            </div>
          </div>
        </div>
      )}

      {/* Sub-navigation inside MPLI */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex flex-wrap items-center gap-1 rounded-[3px] border border-[#32363d] bg-[#141518] p-0.5">
          {[
            { id: 'overview' as const, label: 'Peserta & Wildcard' },
            { id: 'schedule' as const, label: `Jadwal (${resolved.doneCount}/${resolved.totalCount})` },
            { id: 'groups' as const, label: 'Group Stage (Bo3)' },
            { id: 'knockout' as const, label: 'Knockout (Bo5/Bo7)' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              data-testid={`mpli-tab-${tab.id}`}
              onClick={() => setSection(tab.id)}
              className={`rounded-[2px] px-3 py-1 text-[12px] font-medium transition-colors ${
                section === tab.id ? 'bg-[#252a33] text-white' : 'text-[#9ca3af] hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#9ca3af]">
          <span className="rounded-[2px] border border-[#166534] bg-[#0f2416] px-1.5 py-0.5 font-bold text-[#4ade80]">
            {directCount} Direct
          </span>
          <span className="rounded-[2px] border border-[#b45309] bg-[#2a1d08] px-1.5 py-0.5 font-bold text-[#fbbf24]">
            {wildcardCount} Wildcard
          </span>
        </div>
      </div>

      {/* Section: Participants & Direct/Wildcard Breakdown */}
      {(section === 'overview' || section === 'groups') && (
        <div className="rounded-[4px] border border-[#2d3036] bg-[#1a1c20] p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[12.5px] font-bold text-white">
              <Filter className="h-3.5 w-3.5 text-[#70b0ff]" />
              <span>Transparansi Slot Peserta ({visibleTeams.length} Tim)</span>
            </div>
            <div className="inline-flex items-center gap-1 rounded-[3px] border border-[#32363d] bg-[#141518] p-0.5">
              {(
                [
                  { id: 'all', label: `Semua (${resolved.teams.length})` },
                  { id: 'direct', label: `Direct (${directCount})` },
                  { id: 'wildcard', label: `Wildcard (${wildcardCount})` },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  data-testid={`mpli-filter-${f.id}`}
                  onClick={() => setSlotFilter(f.id)}
                  className={`rounded-[2px] px-2 py-0.5 text-[11px] font-semibold transition-colors ${
                    slotFilter === f.id
                      ? f.id === 'wildcard'
                        ? 'bg-[#36260a] text-[#fbbf24]'
                        : f.id === 'direct'
                          ? 'bg-[#122b1a] text-[#4ade80]'
                          : 'bg-[#252a33] text-white'
                      : 'text-[#9ca3af] hover:text-white'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {visibleTeams.map((team) => {
              const isWc = team.qualificationType === 'wildcard';
              return (
                <div
                  key={team.id}
                  className={`flex items-center justify-between gap-2 rounded-[3px] border px-3 py-2 ${
                    isWc
                      ? 'border-[#b45309]/70 bg-[#231b0e]'
                      : 'border-[#2d3036] bg-[#15171b]'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <IntlTeamBadge team={team} size={20} />
                    <div className="min-w-0">
                      <div className="truncate text-[12px] font-semibold text-white">
                        {team.name}
                      </div>
                      <div className="truncate text-[10.5px] text-[#9ca3af]">
                        {team.qualificationLabel ?? `Region ${team.region}`}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 rounded-[2px] border px-1.5 py-0.5 font-mono text-[9.5px] font-bold ${
                      isWc
                        ? 'border-[#b45309] bg-[#2a1d08] text-[#fbbf24]'
                        : 'border-[#166534] bg-[#0f2416] text-[#4ade80]'
                    }`}
                  >
                    {isWc ? 'WILDCARD' : 'DIRECT'}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Section: Groups */}
      {(section === 'overview' || section === 'groups') && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {resolved.groups.map((grp) => (
            <div
              key={grp.key}
              className="rounded-[4px] border border-[#2d3036] bg-[#1a1c20] p-3"
            >
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-[13.5px] font-bold text-white">{grp.label}</h3>
                <span className="font-mono text-[10px] text-[#9ca3af]">Top 2 → Semifinal</span>
              </div>
              <div className="overflow-x-auto rounded-[3px] border border-[#2d3036]">
                <table className="w-full border-collapse text-left text-[11.5px]">
                  <thead>
                    <tr className="border-b border-[#34373d] bg-[#141518] text-[10px] font-semibold uppercase text-[#9ca3af]">
                      <th className="w-[30px] px-2 py-1 text-center">#</th>
                      <th className="px-2 py-1">Tim</th>
                      <th className="w-[56px] px-2 py-1 text-center">M-L</th>
                      <th className="w-[56px] px-2 py-1 text-center">GD</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#25282e] bg-[#16181c] tabular-nums">
                    {grp.standings.map((s, idx) => (
                      <tr
                        key={s.team.id}
                        className={s.qualified ? 'bg-[#112418]/70' : ''}
                      >
                        <td className="px-2 py-1 text-center font-mono font-bold text-[#9ca3af]">
                          {idx + 1}
                        </td>
                        <td className="px-2 py-1">
                          <div className="flex items-center gap-1.5">
                            <IntlTeamBadge team={s.team} size={15} />
                            <span className="truncate font-semibold text-white">
                              {s.team.shortName}
                            </span>
                            {s.team.qualificationType === 'wildcard' && (
                              <span className="rounded-[2px] border border-[#b45309] bg-[#2a1d08] px-1 py-0 font-mono text-[8.5px] font-bold text-[#fbbf24]">
                                WC
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-2 py-1 text-center font-mono font-semibold text-white">
                          {s.wins}-{s.losses}
                        </td>
                        <td
                          className={`px-2 py-1 text-center font-mono font-semibold ${
                            s.gameDiff > 0
                              ? 'text-[#4ade80]'
                              : s.gameDiff < 0
                                ? 'text-[#f87171]'
                                : 'text-[#9ca3af]'
                          }`}
                        >
                          {s.gameDiff > 0 ? `+${s.gameDiff}` : s.gameDiff}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {section === 'groups' && (
                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {grp.matches.map((m) => (
                    <MatchScoreEditor
                      key={m.id}
                      match={m}
                      onUpdateScore={onUpdateScore}
                      onOpenModal={setEditingMatch}
                    />
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Section: Daily Match Schedule (Hari 1-7) */}
      {section === 'schedule' && (
        <div className="space-y-3" data-testid="mpli-schedule-panel">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[4px] border border-[#2d3036] bg-[#1a1c20] px-4 py-2.5">
            <div className="flex items-center gap-2 text-[12.5px] font-bold text-white">
              <CalendarDays className="h-4 w-4 text-[#70b0ff]" />
              <span>Jadwal Pertandingan MPLI ({resolved.scheduleDays.length} Hari · Anti-Bentrok Harian)</span>
            </div>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-[3px] border border-[#32363d] bg-[#141518] px-2.5 py-1 text-[11px] font-semibold text-[#fbbf24]">
              <input
                type="checkbox"
                checked={scheduleWcOnly}
                onChange={(e) => setScheduleWcOnly(e.target.checked)}
                data-testid="mpli-schedule-wc-only"
                className="accent-[#f59e0b]"
              />
              <span>Hanya match Wildcard (WC)</span>
            </label>
          </div>

          {resolved.scheduleDays.map((day) => {
            const visibleMatches = scheduleWcOnly
              ? day.matches.filter(
                  (m) =>
                    m.topTeam?.qualificationType === 'wildcard' ||
                    m.bottomTeam?.qualificationType === 'wildcard'
                )
              : day.matches;
            if (visibleMatches.length === 0) return null;
            const doneInDay = visibleMatches.filter((m) => m.winner !== null).length;
            return (
              <div
                key={day.day}
                data-testid={`mpli-schedule-day-${day.day}`}
                className="rounded-[4px] border border-[#2d3036] bg-[#1a1c20] p-3"
              >
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2 border-b border-[#2a2d34] pb-1.5">
                  <div className="flex items-center gap-2">
                    <span className="rounded-[2px] bg-[#252a33] px-2 py-0.5 font-mono text-[11px] font-bold text-white">
                      {day.label}
                    </span>
                    <span className="text-[12px] font-semibold text-[#cbd5e1]">{day.subtitle}</span>
                  </div>
                  <span className="font-mono text-[10.5px] text-[#9ca3af] tabular-nums">
                    {doneInDay}/{visibleMatches.length} selesai
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {visibleMatches.map((m) => (
                    <MatchScoreEditor
                      key={m.id}
                      match={m}
                      onUpdateScore={onUpdateScore}
                      onOpenModal={setEditingMatch}
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Section: Knockout */}
      {(section === 'overview' || section === 'knockout') && (
        <div className="rounded-[4px] border border-[#2d3036] bg-[#1a1c20] p-4">
          <div className="mb-3 text-[13.5px] font-bold text-white">
            Babak Knockout (Semifinal Bo5 · Juara 3 Bo5 · Grand Final Bo7)
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {resolved.knockout.map((m) => (
              <MatchScoreEditor
                key={m.id}
                match={m}
                onUpdateScore={onUpdateScore}
                onOpenModal={setEditingMatch}
              />
            ))}
          </div>
        </div>
      )}

      {editingMatch && editingMatch.topTeam && editingMatch.bottomTeam && (
        <IntlMatchModal
          match={editingMatch}
          titlePrefix={resolved.editionLabel}
          onSave={(score) => onUpdateScore(editingMatch.id, score)}
          onClose={() => setEditingMatch(null)}
        />
      )}
    </div>
  );
}
