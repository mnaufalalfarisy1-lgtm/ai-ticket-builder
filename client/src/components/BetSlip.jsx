import { ArrowRight, Copy, Cpu, Layers, Loader2, RotateCcw, ShieldAlert, Ticket } from 'lucide-react';
import { QUICK_STAKES, RISK_PROFILES } from '../data/mockData';
import LegCard from './LegCard';

function formatRupiah(amount) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}

function getProfileBadgeStyle(profileId, isFc26) {
  if (isFc26) {
    if (profileId === 'safe') {
      return 'border-[#00F0FF]/40 bg-[#00F0FF]/10 text-[#00F0FF]';
    }
    if (profileId === 'balanced') {
      return 'border-[#A855F7]/50 bg-[#A855F7]/15 text-[#c084fc]';
    }
    return 'border-[#FF5A1F]/50 bg-[#FF5A1F]/15 text-[#FF5A1F]';
  }
  if (profileId === 'safe') {
    return 'border-[#D4FF00]/40 bg-[#D4FF00]/10 text-[#D4FF00]';
  }
  if (profileId === 'balanced') {
    return 'border-amber-300/40 bg-amber-300/10 text-amber-300';
  }
  return 'border-[#FF5A1F]/50 bg-[#FF5A1F]/15 text-[#FF5A1F]';
}

export default function BetSlip({
  mode = 'real',
  legs,
  riskProfile,
  riskManagement = '',
  stake,
  swappingLegId,
  loadingMessage,
  onChangeStake,
  onUpdateLegOdds,
  onSwapLeg,
  onRemoveLeg,
  onCopySummary,
  onResetSlip,
  onQuickGenerate,
  isLoading,
}) {
  const isFc26 = mode === 'fc26';
  const activeProfile =
    RISK_PROFILES.find((r) => r.id === riskProfile) || RISK_PROFILES[1];

  const totalOdds =
    legs.length > 0
      ? legs.reduce((acc, leg) => {
          const parsed = Number.parseFloat(leg.odds);
          const safeVal =
            Number.isFinite(parsed) && parsed >= 1.01 ? parsed : 1.0;
          return acc * safeVal;
        }, 1)
      : 0;

  const safeStake = Number.isFinite(stake) && stake > 0 ? stake : 0;
  const estimatedPayout = legs.length > 0 ? safeStake * totalOdds : 0;
  const estimatedNetProfit = Math.max(0, estimatedPayout - safeStake);

  const avgConfidence =
    legs.length > 0
      ? Math.round(
          legs.reduce((sum, leg) => sum + (leg.confidence || 0), 0) /
            legs.length
        )
      : 0;

  return (
    <aside
      id="bet-slip-panel"
      className="flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#131614] lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)]"
    >
      {/* Header Broadcast Gelap dengan Kotak Angka Bergaya Countdown Timer */}
      <div className="border-b border-white/[0.08] bg-[#0A0C0B]/90 px-4 py-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div
              className={`flex h-7 w-7 items-center justify-center rounded-lg ${
                isFc26
                  ? 'bg-[#00F0FF]/15 text-[#00F0FF]'
                  : 'bg-[#D4FF00]/15 text-[#D4FF00]'
              }`}
            >
              {isFc26 ? (
                <Cpu className="h-4 w-4" />
              ) : (
                <Ticket className="h-4 w-4" />
              )}
            </div>
            <div>
              <h2 className="font-display text-lg font-extrabold uppercase leading-none tracking-tight text-white">
                {isFc26 ? 'FC 26 CPU SLIP' : 'LIVE BET SLIP'}
              </h2>
              <div className="mt-1 flex items-center gap-2">
                <span
                  className={`rounded-full border px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider ${getProfileBadgeStyle(
                    riskProfile,
                    isFc26
                  )}`}
                >
                  {activeProfile.label}
                </span>
                {legs.length > 0 && (
                  <span className="font-mono text-[10px] tabular-nums text-zinc-400">
                    AVG CONF:{' '}
                    <strong className="text-white">{avgConfidence}%</strong>
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Countdown Timer Style Leg Counter Box */}
          <div className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#0A0C0B] px-3 py-1.5">
            <span
              className={`font-mono text-lg font-bold leading-none tabular-nums ${
                isFc26 ? 'text-[#00F0FF]' : 'text-[#D4FF00]'
              }`}
            >
              {String(legs.length).padStart(2, '0')}
            </span>
            <span className="font-display text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              LEGS
            </span>
          </div>
        </div>
      </div>

      {/* Body: Daftar Kartu per Leg */}
      <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto p-3.5">
        {isLoading ? (
          <div className="space-y-2.5">
            {loadingMessage && (
              <div
                className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium ${
                  isFc26
                    ? 'border-[#00F0FF]/35 bg-[#00F0FF]/10 text-[#00F0FF]'
                    : 'border-[#D4FF00]/30 bg-[#D4FF00]/10 text-[#D4FF00]'
                }`}
              >
                <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                <span>{loadingMessage}</span>
              </div>
            )}
            {[1, 2, 3, 4].map((skeleton) => (
              <div
                key={skeleton}
                className="animate-pulse rounded-xl border border-white/[0.08] bg-[#181C19] p-3.5"
              >
                <div className="mb-2 flex justify-between">
                  <div className="h-3 w-28 rounded bg-white/10" />
                  <div className="h-3 w-12 rounded bg-white/10" />
                </div>
                <div className="mb-3 h-4 w-44 rounded bg-white/10" />
                <div className="flex justify-between">
                  <div className="h-6 w-28 rounded bg-white/10" />
                  <div className="h-6 w-16 rounded bg-white/10" />
                </div>
              </div>
            ))}
          </div>
        ) : legs.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-white/15 bg-[#181C19]/50 px-4 py-10 text-center">
            <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full border border-white/10 bg-[#0A0C0B]">
              <Layers
                className={`h-4 w-4 ${isFc26 ? 'text-[#00F0FF]' : 'text-[#D4FF00]'}`}
              />
            </div>
            <p className="font-display text-lg font-extrabold uppercase tracking-tight text-white">
              {isFc26 ? 'Slip FC 26 Kosong' : 'Bet Slip Kosong'}
            </p>
            <p className="mt-1 max-w-[240px] text-xs leading-relaxed text-zinc-400">
              {isFc26
                ? 'Upload screenshot jadwal/odds + H2H & 5 laga terakhir di workspace FC 26 untuk menyusun tiket CPU vs CPU.'
                : 'Atur parameter di Mode Auto atau ekstrak match dari screenshot di Mode Manual.'}
            </p>
            {!isFc26 && onQuickGenerate && (
              <button
                type="button"
                onClick={onQuickGenerate}
                className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#D4FF00] py-1.5 pl-4 pr-1.5 text-xs font-bold uppercase tracking-wider text-[#0A0C0B] transition hover:bg-[#e1ff4d]"
              >
                <span>Generate Cepat</span>
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#0A0C0B] text-[#D4FF00]">
                  <ArrowRight className="h-3 w-3" />
                </span>
              </button>
            )}
          </div>
        ) : (
          legs.map((leg, idx) => (
            <LegCard
              key={leg.id}
              leg={leg}
              index={idx}
              mode={mode}
              isSwapping={swappingLegId === leg.id}
              onUpdateOdds={onUpdateLegOdds}
              onSwapLeg={onSwapLeg}
              onRemoveLeg={onRemoveLeg}
            />
          ))
        )}
      </div>

      {/* Footer Ringkasan Bet Slip */}
      <div className="border-t border-white/[0.08] bg-[#0A0C0B]/80 p-3.5 sm:p-4">
        {/* Input Modal / Stake + Quick-Chips */}
        <div className="mb-3">
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label
              htmlFor="stake-input"
              className="font-mono text-[10px] font-bold uppercase tracking-wider text-zinc-400"
            >
              Modal / Stake (IDR)
            </label>
            <div className="flex items-center gap-1">
              {QUICK_STAKES.map((preset) => {
                const active = stake === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => onChangeStake(preset)}
                    className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold tabular-nums transition ${
                      active
                        ? isFc26
                          ? 'border-[#00F0FF] bg-[#00F0FF] text-[#0A0C0B]'
                          : 'border-[#D4FF00] bg-[#D4FF00] text-[#0A0C0B]'
                        : 'border-white/10 bg-[#181C19] text-zinc-300 hover:border-white/25 hover:text-white'
                    }`}
                  >
                    {preset / 1000}K
                  </button>
                );
              })}
            </div>
          </div>

          <div
            className={`flex items-center rounded-xl border border-white/10 bg-[#181C19] px-3 py-2 ${
              isFc26
                ? 'focus-within:border-[#00F0FF]'
                : 'focus-within:border-[#D4FF00]'
            }`}
          >
            <span className="mr-2 font-mono text-xs font-bold text-zinc-500">
              Rp
            </span>
            <input
              id="stake-input"
              type="number"
              min="1000"
              step="1000"
              value={stake === 0 ? '' : stake}
              onChange={(e) => {
                const val = Number.parseInt(e.target.value, 10);
                onChangeStake(Number.isNaN(val) ? 0 : Math.max(0, val));
              }}
              className="w-full bg-transparent text-right font-mono text-sm font-bold tabular-nums text-white outline-none"
            />
          </div>
        </div>

        {/* Kartu Highlight Block (#D4FF00 untuk Real Football, Cyan/Violet untuk FC 26) */}
        <div
          className={`mb-3 rounded-xl p-3.5 text-[#0A0C0B] ${
            isFc26
              ? 'bg-gradient-to-r from-[#00F0FF] to-[#8B5CF6]'
              : 'bg-[#D4FF00]'
          }`}
        >
          <div className="flex items-baseline justify-between gap-2 border-b border-[#0A0C0B]/15 pb-2">
            <span className="font-display text-xs font-extrabold uppercase tracking-wider text-[#0A0C0B]/80">
              TOTAL ODDS ({legs.length} LEG)
            </span>
            <span className="font-mono text-xl font-bold leading-none tabular-nums text-[#0A0C0B]">
              {legs.length > 0 ? `${totalOdds.toFixed(2)}x` : '0.00x'}
            </span>
          </div>

          <div className="mt-2 flex items-end justify-between gap-2">
            <div>
              <div className="font-display text-xs font-extrabold uppercase tracking-wider text-[#0A0C0B]/80">
                ESTIMASI PAYOUT
              </div>
              {legs.length > 0 && estimatedNetProfit > 0 && (
                <div className="font-mono text-[10px] font-semibold tabular-nums text-[#0A0C0B]/70">
                  NET +{formatRupiah(estimatedNetProfit)}
                </div>
              )}
            </div>

            <div className="text-right font-mono text-xl font-bold leading-none tabular-nums text-[#0A0C0B] sm:text-2xl">
              {formatRupiah(estimatedPayout)}
            </div>
          </div>
        </div>

        {/* Blok Ringkas Manajemen Risiko */}
        {legs.length > 0 && riskManagement && (
          <div
            className={`mb-3 rounded-xl border bg-[#181C19] px-3 py-2.5 ${
              isFc26 ? 'border-[#A855F7]/30' : 'border-white/[0.08]'
            }`}
          >
            <div
              className={`mb-1 flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider ${
                isFc26 ? 'text-[#c084fc]' : 'text-amber-300'
              }`}
            >
              <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
              <span>
                {isFc26
                  ? 'Manajemen Risiko (Micro-Stake CPU vs CPU)'
                  : 'Manajemen Risiko'}
              </span>
            </div>
            <p className="text-[11px] leading-relaxed text-zinc-300">
              {riskManagement}
            </p>
          </div>
        )}

        {/* Tombol Copy Ringkasan Tiket & Reset */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onCopySummary}
            disabled={legs.length === 0}
            className={`inline-flex flex-1 items-center justify-center gap-2 rounded-full border border-white/15 bg-[#181C19] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white transition hover:bg-[#1e2420] disabled:cursor-not-allowed disabled:opacity-45 ${
              isFc26 ? 'hover:border-[#00F0FF]/70' : 'hover:border-[#D4FF00]/70'
            }`}
          >
            <Copy
              className={`h-3.5 w-3.5 ${
                isFc26 ? 'text-[#00F0FF]' : 'text-[#D4FF00]'
              }`}
            />
            <span>COPY RINGKASAN TIKET</span>
          </button>

          <button
            type="button"
            onClick={onResetSlip}
            disabled={legs.length === 0}
            className="inline-flex items-center justify-center gap-1.5 rounded-full border border-white/10 bg-[#131614] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-zinc-400 transition hover:border-[#FF5A1F]/60 hover:bg-[#FF5A1F]/10 hover:text-[#FF5A1F] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>RESET</span>
          </button>
        </div>
      </div>
    </aside>
  );
}
