import { RotateCcw } from 'lucide-react';
import { useState } from 'react';
import type {
  CountryIntlQuotaEntry,
  CountryQuotaOverride,
  CountryQuotaPot,
  IntlTeam,
} from '../types/international';
import { clampCountryQuota } from '../utils/international';
import { IntlTeamBadge } from './TeamLogo';

const POT_OPTIONS: CountryQuotaPot[] = ['Pot 1', 'Pot 2', 'Pot 3', 'Pot 4', 'Wildcard'];

function potBadgeClass(pot: CountryQuotaPot): string {
  switch (pot) {
    case 'Pot 1':
      return 'border-[#f59e0b] bg-[#2a1f08] text-[#fde047]';
    case 'Pot 2':
      return 'border-[#38bdf8] bg-[#0b2334] text-[#7dd3fc]';
    case 'Pot 3':
      return 'border-[#34d399] bg-[#0b261c] text-[#6ee7b7]';
    case 'Pot 4':
      return 'border-[#a78bfa] bg-[#1e1533] text-[#c4b5fd]';
    default:
      return 'border-[#52525b] bg-[#18181b] text-[#d4d4d8]';
  }
}

interface IntlQuotaWildcardPanelProps {
  prefix: 'msc' | 'mseries';
  tournamentLabel: string;
  teamCount: number;
  countryQuotas: CountryIntlQuotaEntry[];
  hasOverrides: boolean;
  onUpdateOverride: (country: string, next: CountryQuotaOverride) => void;
  onResetOverrides: () => void;
  participants: IntlTeam[];
}

export function IntlQuotaWildcardPanel({
  prefix,
  tournamentLabel,
  teamCount,
  countryQuotas,
  hasOverrides,
  onUpdateOverride,
  onResetOverrides,
  participants,
}: IntlQuotaWildcardPanelProps) {
  const [participantFilter, setParticipantFilter] = useState<'all' | 'direct' | 'wildcard'>('all');
  const totalDirect = countryQuotas.reduce((s, c) => s + c.direct, 0);
  const totalWildcard = countryQuotas.reduce((s, c) => s + c.wildcard, 0);
  const totalSlots = totalDirect + totalWildcard;

  const quotaByCountry = new Map(countryQuotas.map((q) => [q.country, q]));
  const seenRegionCount = new Map<string, number>();

  const taggedParticipants = participants.map((team) => {
    const curIdx = seenRegionCount.get(team.region) ?? 0;
    seenRegionCount.set(team.region, curIdx + 1);
    const q = quotaByCountry.get(team.region);
    const isWildcard =
      team.qualificationType !== undefined
        ? team.qualificationType === 'wildcard'
        : q
          ? curIdx >= q.direct || q.pot === 'Wildcard'
          : curIdx >= 2;
    const pot: CountryQuotaPot = q?.pot ?? (isWildcard ? 'Wildcard' : 'Pot 2');
    const originLabel =
      team.qualificationLabel ??
      (isWildcard ? `WC · ${team.region}` : `Direct · ${team.region}`);
    return { team, isWildcard, pot, originLabel, slotNumber: curIdx + 1 };
  });

  const directParticipantCount = taggedParticipants.filter((p) => !p.isWildcard).length;
  const wildcardParticipantCount = taggedParticipants.filter((p) => p.isWildcard).length;
  const visibleParticipants = taggedParticipants.filter((p) => {
    if (participantFilter === 'direct') return !p.isWildcard;
    if (participantFilter === 'wildcard') return p.isWildcard;
    return true;
  });

  return (
    <div
      className="mt-3 space-y-3 border-t border-[#2e3138] pt-3"
      data-testid={`${prefix}-coeff-table`}
    >
      {/* Rule Header & Summary */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[3px] border border-[#2d3036] bg-[#141518] px-3 py-2 text-[11px]">
        <div className="space-y-0.5">
          <div className="font-semibold text-[#e5e7eb]">
            Koefisien Negara MILP &amp; Sistem Wildcard — {tournamentLabel} ({teamCount} Tim)
          </div>
          <div className="text-[#9ca3af]">
            Top 3: <strong className="text-[#fde047]">2 Direct + 1 WC</strong> · Top 5:{' '}
            <strong className="text-[#7dd3fc]">2 Direct</strong> · Top 10:{' '}
            <strong className="text-[#6ee7b7]">1 Direct</strong> · Luar Top 10:{' '}
            <strong className="text-[#d4d4d8]">Wildcard</strong> · Maks{' '}
            <strong className="text-white">3 tim/negara</strong> (ke-3 wajib WC).
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="rounded-[2px] border border-[#3a3d42] bg-[#1e2025] px-2 py-1 font-mono text-[10.5px] text-[#cbd5e1] tabular-nums">
            Total: <strong className="text-white">{totalSlots}</strong> ({totalDirect}D + {totalWildcard}WC)
          </div>
          {hasOverrides && (
            <button
              type="button"
              data-testid={`${prefix}-quota-reset`}
              onClick={onResetOverrides}
              className="inline-flex items-center gap-1 rounded-[2px] border border-[#4b5563] bg-[#22252b] px-2 py-1 text-[11px] font-semibold text-[#fbbf24] hover:bg-[#2d313a]"
            >
              <RotateCcw className="h-3 w-3" />
              Reset ke Otomatis (MILP)
            </button>
          )}
        </div>
      </div>

      {/* Editable Country Coefficient / Quota / Pot Table */}
      <div className="overflow-x-auto rounded-[3px] border border-[#2d3036]">
        <table className="w-full border-collapse text-left text-[11.5px]">
          <thead>
            <tr className="border-b border-[#34373d] bg-[#181a1f] text-[10.5px] font-semibold uppercase tracking-wide text-[#9ca3af]">
              <th className="w-[42px] px-2.5 py-1.5 text-center">#</th>
              <th className="min-w-[160px] px-2.5 py-1.5">Negara / Region</th>
              <th className="w-[76px] px-2 py-1.5 text-right">MILP</th>
              <th className="w-[82px] px-2 py-1.5 text-center">Direct</th>
              <th className="w-[86px] px-2 py-1.5 text-center">Wildcard</th>
              <th className="w-[64px] px-2 py-1.5 text-center">Total</th>
              <th className="w-[104px] px-2 py-1.5 text-center">Pot</th>
              <th className="min-w-[170px] px-2.5 py-1.5">Keterangan</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#25282e] bg-[#141518]">
            {countryQuotas.map((c) => {
              const maxWcForRow = Math.max(0, 3 - c.direct);
              return (
                <tr
                  key={c.country}
                  data-testid={`${prefix}-quota-row-${c.country}`}
                  className={c.isManual ? 'bg-[#1b2230]' : 'hover:bg-[#1b1e24]'}
                >
                  <td className="px-2.5 py-1.5 text-center font-mono text-[#9ca3af] tabular-nums">
                    {c.milpRank}
                  </td>
                  <td className="px-2.5 py-1.5">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-[10.5px] font-bold text-[#70b0ff]">
                        {c.country}
                      </span>
                      <span className="truncate font-medium text-[#e5e7eb]">{c.label}</span>
                      {c.isManual && (
                        <span className="rounded-[2px] border border-[#f59e0b]/60 bg-[#2a1f08] px-1 py-0 text-[9px] font-bold text-[#fde047]">
                          EDIT
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-2 py-1.5 text-right font-mono font-semibold text-[#70b0ff] tabular-nums">
                    {c.milpPoints.toFixed(0)}
                  </td>
                  <td className="px-2 py-1.5 text-center">
                    <select
                      aria-label={`Direct slot ${c.country}`}
                      data-testid={`${prefix}-quota-direct-${c.country}`}
                      value={c.direct}
                      onChange={(e) => {
                        const clamped = clampCountryQuota(Number(e.target.value), c.wildcard);
                        onUpdateOverride(c.country, {
                          direct: clamped.direct,
                          wildcard: clamped.wildcard,
                          pot: c.pot,
                        });
                      }}
                      className="rounded-[2px] border border-[#3a3d42] bg-[#1e2025] px-1.5 py-0.5 font-mono text-[11px] font-bold text-white focus:border-[#70b0ff] focus:outline-none"
                    >
                      {[0, 1, 2].map((n) => (
                        <option key={n} value={n}>
                          {n}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-2 py-1.5 text-center">
                    <select
                      aria-label={`Wildcard slot ${c.country}`}
                      data-testid={`${prefix}-quota-wc-${c.country}`}
                      value={c.wildcard}
                      onChange={(e) => {
                        const clamped = clampCountryQuota(c.direct, Number(e.target.value));
                        onUpdateOverride(c.country, {
                          direct: clamped.direct,
                          wildcard: clamped.wildcard,
                          pot: c.pot,
                        });
                      }}
                      className="rounded-[2px] border border-[#3a3d42] bg-[#1e2025] px-1.5 py-0.5 font-mono text-[11px] font-bold text-[#fbbf24] focus:border-[#fbbf24] focus:outline-none"
                    >
                      {Array.from({ length: maxWcForRow + 1 }, (_, i) => i).map((n) => (
                        <option key={n} value={n}>
                          {n}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-2 py-1.5 text-center font-mono font-bold text-white tabular-nums">
                    {c.total} / 3
                  </td>
                  <td className="px-2 py-1.5 text-center">
                    <select
                      aria-label={`Pot ${c.country}`}
                      data-testid={`${prefix}-quota-pot-${c.country}`}
                      value={c.pot}
                      onChange={(e) =>
                        onUpdateOverride(c.country, {
                          direct: c.direct,
                          wildcard: c.wildcard,
                          pot: e.target.value as CountryQuotaPot,
                        })
                      }
                      className={`rounded-[2px] border px-1.5 py-0.5 font-mono text-[10.5px] font-bold focus:outline-none ${potBadgeClass(c.pot)}`}
                    >
                      {POT_OPTIONS.map((p) => (
                        <option key={p} value={p} className="bg-[#1a1c20] text-[#e5e7eb]">
                          {p}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-2.5 py-1.5 text-[10.5px] text-[#9ca3af]">{c.note}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Transparent Participants List (Direct vs Wildcard) */}
      {taggedParticipants.length > 0 && (
        <div
          className="rounded-[3px] border border-[#2d3036] bg-[#141518] p-2.5"
          data-testid={`${prefix}-wildcard-participants`}
        >
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span className="font-semibold text-[#e5e7eb]">
              Daftar Peserta Transparan ({directParticipantCount} Direct · {wildcardParticipantCount} Wildcard)
            </span>
            <div className="inline-flex items-center gap-1 rounded-[3px] border border-[#32363d] bg-[#1a1c20] p-0.5">
              {(
                [
                  { id: 'all', label: `Semua (${taggedParticipants.length})` },
                  { id: 'direct', label: `Direct (${directParticipantCount})` },
                  { id: 'wildcard', label: `Wildcard (${wildcardParticipantCount})` },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  data-testid={`${prefix}-wc-filter-${f.id}`}
                  onClick={() => setParticipantFilter(f.id)}
                  className={`rounded-[2px] px-2 py-0.5 text-[10.5px] font-semibold transition-colors ${
                    participantFilter === f.id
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
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-4">
            {visibleParticipants.map(({ team, isWildcard, pot, originLabel }, idx) => (
              <div
                key={`${team.id}-${idx}`}
                className={`flex items-center justify-between gap-1.5 rounded-[2px] border px-2 py-1.5 ${
                  isWildcard
                    ? 'border-[#b45309]/70 bg-[#231b0e]'
                    : 'border-[#2b2e34] bg-[#1a1c20]'
                }`}
              >
                <div className="flex min-w-0 items-center gap-1.5">
                  <IntlTeamBadge team={team} size={18} />
                  <div className="min-w-0">
                    <div className="truncate text-[11px] font-semibold text-white">
                      {team.name}
                    </div>
                    <div className="truncate font-mono text-[9.5px] text-[#9ca3af]">
                      {originLabel}
                    </div>
                  </div>
                </div>
                <span
                  className={`shrink-0 rounded-[2px] border px-1.5 py-0.5 font-mono text-[9px] font-bold ${
                    isWildcard
                      ? 'border-[#b45309] bg-[#2a1d08] text-[#fbbf24]'
                      : 'border-[#166534] bg-[#0f2416] text-[#4ade80]'
                  }`}
                >
                  {isWildcard ? 'WC' : pot.replace('Pot ', 'P')}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
