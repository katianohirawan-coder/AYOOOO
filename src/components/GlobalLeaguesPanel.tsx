import { Globe2, RefreshCw } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  CHALLENGER_LEAGUE_META,
  GLOBAL_CHALLENGER_REGIONS,
  type GlobalChallengerRegion,
  type GlobalLeaguesSnapshotMap,
} from '../utils/globalLeagues';
import type { TeamId } from '../types/mpl';
import type { TeamTrendSnapshot } from '../utils/teamTrends';
import { RegionalLeagueView } from './RegionalLeagueView';
import { TeamLogo } from './TeamLogo';

interface GlobalLeaguesPanelProps {
  leagues: GlobalLeaguesSnapshotMap;
  cycleYear: number;
  idPlayed: number;
  idTotal: number;
  targetIntlEvent: string;
  teamPowers?: Record<TeamId, number>;
  teamTrajectories?: Record<TeamId, TeamTrendSnapshot>;
  globalExpansionNotices?: Partial<Record<GlobalChallengerRegion, string>>;
  onRefreshLeagues: () => void;
}

export function GlobalLeaguesPanel({
  leagues,
  cycleYear,
  idPlayed,
  idTotal,
  targetIntlEvent,
  teamPowers,
  teamTrajectories,
  globalExpansionNotices,
  onRefreshLeagues,
}: GlobalLeaguesPanelProps) {
  const [selectedRegion, setSelectedRegion] = useState<GlobalChallengerRegion>('EECA');
  const activeLeague = leagues[selectedRegion];
  const activeMeta = CHALLENGER_LEAGUE_META[selectedRegion];

  const leagueCards = useMemo(
    () =>
      GLOBAL_CHALLENGER_REGIONS.map((region) => ({
        region,
        meta: CHALLENGER_LEAGUE_META[region],
        data: leagues[region],
      })),
    [leagues]
  );

  return (
    <div className="space-y-4" data-testid="global-leagues-panel">
      {/* Header Banner */}
      <div className="flex flex-col gap-3 rounded-[4px] border border-[#2d3036] bg-[#1a1c20] p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Globe2 className="h-4 w-4 text-[#70b0ff]" />
            <h2 className="text-[16px] font-bold tracking-tight text-white">
              Semua Liga Regional Global (15 Liga)
            </h2>
            <span className="rounded-[2px] border border-[#3a3d42] bg-[#141518] px-1.5 py-0.5 font-mono text-[10.5px] font-semibold text-[#fbbf24]">
              Koefisien 45%
            </span>
            <span className="rounded-[2px] border border-[#2c4a35] bg-[#16291a] px-1.5 py-0.5 font-mono text-[10.5px] font-semibold text-[#86efac]">
              Sync MPL ID: {idPlayed}/{idTotal}
            </span>
          </div>
          <p className="mt-1 text-[12px] text-[#9ca3af]">
            Siklus Tahun {cycleYear} · Semua 15 liga memakai sistem penuh yang sama dengan MPL ID/PH/MY (7–16 tim dengan ekspansi franchise antar musim) dan berjalan sinkron dengan progres MPL ID.
          </p>
        </div>

        <button
          type="button"
          data-testid="global-leagues-refresh-btn"
          onClick={onRefreshLeagues}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-[3px] border border-[#3f4654] bg-[#222833] px-3 py-1.5 text-[12px] font-semibold text-[#e5e7eb] transition-colors hover:border-[#70b0ff] hover:text-white"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Acak Ulang Jadwal &amp; Hasil</span>
        </button>
      </div>

      {/* 15 League Cards Grid */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
        {leagueCards.map(({ region, meta, data }) => {
          const isSelected = region === selectedRegion;
          const anyPlayed = data.regionalPlayed > 0;
          const leader1 = data.mplStandings[0]?.team ?? null;
          const leader2 = data.mplStandings[1]?.team ?? null;

          const progressLabel = data.isComplete
            ? 'Final'
            : data.playoffPlayed > 0
              ? `PO ${data.playoffPlayed}/${data.playoffTotal}`
              : `${data.regionalPlayed}/${data.regionalTotal}`;

          const badgeClass = data.isComplete
            ? 'border-[#6b4f18] bg-[#241c0d] text-[#fde047]'
            : anyPlayed
              ? 'border-[#2c4a35] bg-[#16291a] text-[#86efac]'
              : 'border-[#3a3d42] bg-[#141518] text-[#9ca3af]';

          return (
            <button
              key={region}
              type="button"
              data-testid={`global-league-card-${region}`}
              onClick={() => setSelectedRegion(region)}
              className={`flex flex-col rounded-[3px] border p-2.5 text-left transition-colors ${
                isSelected
                  ? 'border-[#70b0ff] bg-[#1c2432]'
                  : 'border-[#2d3036] bg-[#1a1c20] hover:border-[#4b5563] hover:bg-[#1e2127]'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="truncate text-[11.5px] font-bold text-white">
                  {meta.shortName}
                </span>
                <span
                  className={`shrink-0 rounded-[2px] border px-1 py-0 font-mono text-[9px] font-semibold tabular-nums ${badgeClass}`}
                >
                  {progressLabel}
                </span>
              </div>

              {data.isComplete && data.champion ? (
                <>
                  <div className="mt-1.5 flex items-center gap-1.5">
                    <TeamLogo teamId={data.champion.id} size={16} />
                    <span className="truncate text-[11px] font-semibold text-[#fde047]">
                      {data.champion.shortName}
                    </span>
                    <span className="ml-auto font-mono text-[9.5px] text-[#fbbf24]">Juara</span>
                  </div>
                  <div className="mt-0.5 flex items-center gap-1.5 text-[10.5px] text-[#9ca3af]">
                    <span className="truncate">#2 {data.runnerUp?.shortName ?? '—'}</span>
                    {data.thirdPlace && (
                      <span className="ml-auto shrink-0 text-[9.5px] text-[#6b7280]">
                        #3 {data.thirdPlace.shortName}
                      </span>
                    )}
                  </div>
                </>
              ) : anyPlayed && leader1 ? (
                <>
                  <div className="mt-1.5 flex items-center gap-1.5">
                    <TeamLogo teamId={leader1.id} size={16} />
                    <span className="truncate text-[11px] font-semibold text-[#e5e7eb]">
                      {leader1.shortName}
                    </span>
                    <span className="ml-auto font-mono text-[9.5px] text-[#86efac]">Pimpin</span>
                  </div>
                  <div className="mt-0.5 flex items-center gap-1.5 text-[10.5px] text-[#9ca3af]">
                    <span className="truncate">#2 {leader2?.shortName ?? '—'}</span>
                    <span className="ml-auto shrink-0 text-[9.5px] text-[#6b7280]">
                      {data.teams.length} Tim
                    </span>
                  </div>
                </>
              ) : (
                <>
                  <div className="mt-1.5 flex items-center gap-1.5">
                    {leader1 && <TeamLogo teamId={leader1.id} size={16} />}
                    <span className="truncate text-[11px] font-medium text-[#9ca3af]">
                      Belum mulai
                    </span>
                    <span className="ml-auto font-mono text-[9.5px] text-[#6b7280]">
                      {region}
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center justify-between text-[10px] text-[#6b7280]">
                    <span>{data.teams.length} Tim</span>
                    <span>{meta.tierLabel.split('·')[0].trim()}</span>
                  </div>
                </>
              )}
              {globalExpansionNotices?.[region] && (
                <div className="mt-1.5 truncate rounded-[2px] border border-[#1d4ed8]/60 bg-[#172554] px-1.5 py-0.5 text-[9.5px] font-semibold text-[#93c5fd]">
                  + Ekspansi: {globalExpansionNotices[region]}
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Selected League — EXACT same RegionalLeagueView used by MPL PH & MPL MY */}
      <div data-testid={`global-league-detail-${selectedRegion}`}>
        <RegionalLeagueView
          key={selectedRegion}
          leagueTitle={activeMeta.name}
          regionCode={selectedRegion}
          seasonNumber={activeLeague.seasonNumber}
          teams={activeLeague.teams}
          matchups={activeLeague.matchups}
          standings={activeLeague.mplStandings}
          bracket={activeLeague.bracket}
          playoffFormat={activeLeague.playoffFormat}
          seriesMode={activeLeague.seriesMode}
          canChangeSeriesMode={false}
          onChangeSeriesMode={() => {}}
          regionalPlayed={activeLeague.regionalPlayed}
          regionalTotal={activeLeague.regionalTotal}
          idPlayed={idPlayed}
          idTotal={idTotal}
          targetIntlEvent={targetIntlEvent}
          teamPowers={teamPowers}
          teamTrajectories={teamTrajectories}
        />
      </div>
    </div>
  );
}
