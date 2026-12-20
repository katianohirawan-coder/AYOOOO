import { Play, RotateCcw, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import type { IntlResolvedMatch, IntlSeriesScore } from '../types/international';
import type { ResolvedWildcardStage, WildcardMatchId } from '../utils/wildcardPlayin';
import { IntlMatchModal } from './IntlMatchModal';
import { IntlTeamBadge } from './TeamLogo';

interface WildcardPlayinPanelProps {
  prefix: 'msc' | 'mseries';
  tournamentLabel: string;
  stage: ResolvedWildcardStage;
  readOnly: boolean;
  onUpdateMatch: (matchId: WildcardMatchId, score: IntlSeriesScore) => void;
  onAutoSimulate: () => void;
  onReset: () => void;
}

const BO3_PRESETS: [number, number][] = [
  [2, 0],
  [2, 1],
  [1, 2],
  [0, 2],
];

function WildcardMatchCard({
  match,
  testId,
  readOnly,
  onQuickSet,
  onOpenModal,
}: {
  match: IntlResolvedMatch;
  testId: string;
  readOnly: boolean;
  onQuickSet: (score: IntlSeriesScore) => void;
  onOpenModal: () => void;
}) {
  const ready = Boolean(match.topTeam && match.bottomTeam);
  const topWon = Boolean(match.winner && match.topTeam && match.winner.id === match.topTeam.id);
  const botWon = Boolean(match.winner && match.bottomTeam && match.winner.id === match.bottomTeam.id);

  return (
    <div className="rounded-[3px] border border-[#b45309]/60 bg-[#1a1814]">
      <div className="flex flex-wrap items-center justify-between gap-1 border-b border-[#4a3514] bg-[#261d0e] px-2.5 py-1 text-[10.5px]">
        <span className="font-semibold text-[#fbbf24]">{match.stageLabel}</span>
        {!readOnly && ready && (
          <div className="flex items-center gap-1">
            {BO3_PRESETS.map(([t, b]) => {
              const active = match.topScore === t && match.bottomScore === b;
              return (
                <button
                  key={`${t}-${b}`}
                  type="button"
                  onClick={() => onQuickSet({ topScore: t, bottomScore: b })}
                  className={`rounded-[2px] border px-1.5 py-0.5 font-mono text-[9.5px] font-bold tabular-nums transition-colors ${
                    active
                      ? 'border-[#f59e0b] bg-[#5c3d0c] text-[#fef08a]'
                      : 'border-[#4b3818] bg-[#161410] text-[#d6d3d1] hover:border-[#f59e0b]/70 hover:text-white'
                  }`}
                >
                  {t}-{b}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <button
        type="button"
        disabled={readOnly || !ready}
        onClick={onOpenModal}
        data-testid={testId}
        className={`block w-full divide-y divide-[#2e2920] text-left transition-colors ${
          !readOnly && ready ? 'hover:bg-[#242018]' : 'cursor-default'
        }`}
      >
        <div className="flex items-center justify-between gap-2 px-2.5 py-2">
          <div className="flex min-w-0 items-center gap-2">
            {match.topTeam ? (
              <>
                <IntlTeamBadge team={match.topTeam} size={18} />
                <span className={`truncate text-[12px] ${topWon ? 'font-bold text-white' : 'text-[#e5e7eb]'}`}>
                  {match.topTeam.name}
                </span>
                <span className="shrink-0 font-mono text-[10px] text-[#9ca3af]">{match.topTeam.region}</span>
              </>
            ) : (
              <span className="text-[11.5px] italic text-[#9ca3af]">{match.topPlaceholder}</span>
            )}
          </div>
          <span className={`font-mono text-[12.5px] tabular-nums ${topWon ? 'font-bold text-[#4ade80]' : 'text-[#9ca3af]'}`}>
            {match.topScore ?? '—'}
          </span>
        </div>

        <div className="flex items-center justify-between gap-2 px-2.5 py-2">
          <div className="flex min-w-0 items-center gap-2">
            {match.bottomTeam ? (
              <>
                <IntlTeamBadge team={match.bottomTeam} size={18} />
                <span className={`truncate text-[12px] ${botWon ? 'font-bold text-white' : 'text-[#e5e7eb]'}`}>
                  {match.bottomTeam.name}
                </span>
                <span className="shrink-0 font-mono text-[10px] text-[#9ca3af]">{match.bottomTeam.region}</span>
              </>
            ) : (
              <span className="text-[11.5px] italic text-[#9ca3af]">{match.bottomPlaceholder}</span>
            )}
          </div>
          <span className={`font-mono text-[12.5px] tabular-nums ${botWon ? 'font-bold text-[#4ade80]' : 'text-[#9ca3af]'}`}>
            {match.bottomScore ?? '—'}
          </span>
        </div>
      </button>
    </div>
  );
}

export function WildcardPlayinPanel({
  prefix,
  tournamentLabel,
  stage,
  readOnly,
  onUpdateMatch,
  onAutoSimulate,
  onReset,
}: WildcardPlayinPanelProps) {
  const [editingId, setEditingId] = useState<WildcardMatchId | null>(null);
  const editingMatch = editingId ? stage.matches[editingId] : null;

  return (
    <section className="space-y-4" data-testid={`${prefix}-wildcard-panel`}>
      {/* Header Controls */}
      <div className="flex flex-col gap-3 rounded-[4px] border border-[#b45309]/60 bg-[#20190f] p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-[14.5px] font-bold text-[#fde047]">
              Wild Card Play-In — {tournamentLabel}
            </h3>
            <span className="rounded-[2px] border border-[#b45309] bg-[#2a1d08] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#fbbf24] tabular-nums">
              {stage.doneCount}/{stage.totalCount} match
            </span>
          </div>
          <p className="mt-1 text-[12px] text-[#d6d3d1]">
            {readOnly
              ? 'Preview 4 tim Wild Card (buka edit skor saat turnamen berstatus LIVE setelah Final Split).'
              : 'Klik kartu match atau pilih preset 2-0 / 2-1 untuk mengedit skor Wild Card. 2 pemenang langsung otomatis masuk Main Stage!'}
          </p>
        </div>

        {!readOnly && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid={`${prefix}-wc-sim-btn`}
              onClick={onAutoSimulate}
              className="inline-flex items-center gap-1.5 rounded-[3px] border border-[#22c55e]/60 bg-[#185817] px-3 py-1.5 text-[12px] font-bold text-white hover:bg-[#1f701e]"
            >
              <Play className="h-3.5 w-3.5" />
              <span>Simulasikan Wild Card</span>
            </button>
            <button
              type="button"
              data-testid={`${prefix}-wc-reset-btn`}
              onClick={onReset}
              className="inline-flex items-center gap-1.5 rounded-[3px] border border-[#4b5563] bg-[#22252b] px-2.5 py-1.5 text-[12px] font-semibold text-[#cbd5e1] hover:bg-[#2c313a] hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset</span>
            </button>
          </div>
        )}
      </div>

      {/* Contenders & Qualifiers Strip */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        <div className="rounded-[4px] border border-[#2d3036] bg-[#1a1c20] p-3 lg:col-span-7">
          <div className="mb-2 text-[11.5px] font-bold uppercase tracking-wide text-[#9ca3af]">
            4 Peserta Wild Card Play-In
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {stage.candidates.map((t, idx) => (
              <div
                key={`${t.id}-${idx}`}
                className="flex items-center justify-between gap-2 rounded-[3px] border border-[#3a3d42] bg-[#141518] px-2.5 py-2"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span className="font-mono text-[10.5px] font-bold text-[#fbbf24]">#{idx + 1}</span>
                  <IntlTeamBadge team={t} size={18} />
                  <div className="min-w-0">
                    <div className="truncate text-[12px] font-semibold text-white">{t.name}</div>
                    <div className="truncate text-[10px] text-[#9ca3af]">{t.qualificationLabel ?? t.region}</div>
                  </div>
                </div>
                <span className="shrink-0 font-mono text-[10px] text-[#cbd5e1]">{t.region}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-[4px] border border-[#166534]/70 bg-[#101f15] p-3 lg:col-span-5">
          <div className="mb-2 flex items-center gap-1.5 text-[11.5px] font-bold uppercase tracking-wide text-[#86efac]">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Lolos ke Main Stage (2 Slot Wildcard)</span>
          </div>
          <div className="space-y-2">
            {[0, 1].map((idx) => {
              const q = stage.qualifiers[idx];
              return (
                <div
                  key={idx}
                  data-testid={`${prefix}-wc-qualifier-${idx + 1}`}
                  className="flex items-center justify-between gap-2 rounded-[3px] border border-[#22543d] bg-[#15281c] px-3 py-2"
                >
                  {q ? (
                    <div className="flex min-w-0 items-center gap-2">
                      <IntlTeamBadge team={q} size={20} />
                      <div className="min-w-0">
                        <div className="truncate text-[12.5px] font-bold text-white">{q.name}</div>
                        <div className="truncate text-[10px] text-[#86efac]">{q.qualificationLabel}</div>
                      </div>
                    </div>
                  ) : (
                    <span className="text-[11.5px] italic text-[#9ca3af]">
                      Menunggu pemenang {idx === 0 ? "Winners' Match" : 'Decider Match'}…
                    </span>
                  )}
                  <span className="shrink-0 rounded-[2px] border border-[#166534] bg-[#0f2416] px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-[#4ade80]">
                    WC #{idx + 1}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* 5-Match GSL Bracket */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
        <div className="space-y-3">
          <div className="text-[11px] font-bold uppercase tracking-wide text-[#9ca3af]">
            Ronde 1 · Opening Matches
          </div>
          <WildcardMatchCard
            match={stage.matches.wc_m1}
            testId={`${prefix}-wc-match-wc_m1`}
            readOnly={readOnly}
            onQuickSet={(sc) => onUpdateMatch('wc_m1', sc)}
            onOpenModal={() => setEditingId('wc_m1')}
          />
          <WildcardMatchCard
            match={stage.matches.wc_m2}
            testId={`${prefix}-wc-match-wc_m2`}
            readOnly={readOnly}
            onQuickSet={(sc) => onUpdateMatch('wc_m2', sc)}
            onOpenModal={() => setEditingId('wc_m2')}
          />
        </div>

        <div className="space-y-3">
          <div className="text-[11px] font-bold uppercase tracking-wide text-[#9ca3af]">
            Ronde 2 · Winners&apos; &amp; Elimination
          </div>
          <WildcardMatchCard
            match={stage.matches.wc_wb}
            testId={`${prefix}-wc-match-wc_wb`}
            readOnly={readOnly}
            onQuickSet={(sc) => onUpdateMatch('wc_wb', sc)}
            onOpenModal={() => setEditingId('wc_wb')}
          />
          <WildcardMatchCard
            match={stage.matches.wc_lb}
            testId={`${prefix}-wc-match-wc_lb`}
            readOnly={readOnly}
            onQuickSet={(sc) => onUpdateMatch('wc_lb', sc)}
            onOpenModal={() => setEditingId('wc_lb')}
          />
        </div>

        <div className="space-y-3">
          <div className="text-[11px] font-bold uppercase tracking-wide text-[#9ca3af]">
            Ronde 3 · Decider Match
          </div>
          <WildcardMatchCard
            match={stage.matches.wc_dec}
            testId={`${prefix}-wc-match-wc_dec`}
            readOnly={readOnly}
            onQuickSet={(sc) => onUpdateMatch('wc_dec', sc)}
            onOpenModal={() => setEditingId('wc_dec')}
          />
        </div>
      </div>

      {!readOnly && editingId && editingMatch && editingMatch.topTeam && editingMatch.bottomTeam && (
        <IntlMatchModal
          match={editingMatch}
          titlePrefix={`${tournamentLabel} Wild Card`}
          onSave={(sc) => onUpdateMatch(editingId, sc)}
          onClose={() => setEditingId(null)}
        />
      )}
    </section>
  );
}
