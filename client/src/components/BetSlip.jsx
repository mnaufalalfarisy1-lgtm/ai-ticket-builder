import { Copy, Layers, RotateCcw, Sparkles, Ticket } from 'lucide-react';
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

function getProfileBadgeStyle(profileId) {
  if (profileId === 'safe') {
    return 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400';
  }
  if (profileId === 'balanced') {
    return 'border-amber-500/30 bg-amber-500/10 text-amber-400';
  }
  return 'border-rose-500/30 bg-rose-500/10 text-rose-400';
}

export default function BetSlip({
  legs,
  riskProfile,
  stake,
  onChangeStake,
  onUpdateLegOdds,
  onSwapLeg,
  onRemoveLeg,
  onCopySummary,
  onResetSlip,
  onQuickGenerate,
  isLoading,
}) {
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
      className="flex flex-col rounded-xl border border-zinc-800/80 bg-[#121215] lg:sticky lg:top-20 lg:max-h-[calc(100vh-6.25rem)]"
    >
      {/* Header Bet Slip */}
      <div className="border-b border-zinc-800/80 px-4 py-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Ticket className="h-4 w-4 text-emerald-400" />
            <h2 className="text-sm font-semibold text-zinc-100">
              Interactive Bet Slip
            </h2>
          </div>

          <div className="flex items-center gap-1.5">
            <span
              className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${getProfileBadgeStyle(
                riskProfile
              )}`}
            >
              {activeProfile.label}
            </span>
            <span className="rounded-md border border-zinc-800 bg-zinc-950 px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-zinc-200">
              {legs.length} Leg
            </span>
          </div>
        </div>

        {legs.length > 0 && (
          <div className="mt-2 flex items-center justify-between text-[11px] text-zinc-500">
            <span>Rata-rata Confidence AI</span>
            <span className="font-mono font-semibold tabular-nums text-zinc-300">
              {avgConfidence}%
            </span>
          </div>
        )}
      </div>

      {/* Body: Daftar Kartu Leg */}
      <div className="flex-1 space-y-2.5 overflow-y-auto p-3.5">
        {isLoading ? (
          <div className="space-y-2.5">
            {[1, 2, 3, 4].map((skeleton) => (
              <div
                key={skeleton}
                className="animate-pulse rounded-xl border border-zinc-800/70 bg-zinc-950/60 p-3.5"
              >
                <div className="mb-2 flex justify-between">
                  <div className="h-3 w-28 rounded bg-zinc-800" />
                  <div className="h-3 w-12 rounded bg-zinc-800" />
                </div>
                <div className="mb-3 h-4 w-44 rounded bg-zinc-800" />
                <div className="flex justify-between">
                  <div className="h-6 w-28 rounded bg-zinc-800" />
                  <div className="h-6 w-16 rounded bg-zinc-800" />
                </div>
              </div>
            ))}
          </div>
        ) : legs.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-zinc-800 bg-zinc-950/50 px-4 py-10 text-center">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl border border-zinc-800 bg-[#121215]">
              <Layers className="h-4 w-4 text-zinc-400" />
            </div>
            <p className="text-xs font-medium text-zinc-200">
              Bet Slip Masih Kosong
            </p>
            <p className="mt-1 max-w-[230px] text-[11px] leading-relaxed text-zinc-500">
              Pilih parameter di Mode Auto atau ekstrak match di Mode Manual untuk menyusun tiket.
            </p>
            {onQuickGenerate && (
              <button
                type="button"
                onClick={onQuickGenerate}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-zinc-700 hover:bg-zinc-800"
              >
                <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
                <span>Generate Tiket Cepat</span>
              </button>
            )}
          </div>
        ) : (
          legs.map((leg) => (
            <LegCard
              key={leg.id}
              leg={leg}
              onUpdateOdds={onUpdateLegOdds}
              onSwapLeg={onSwapLeg}
              onRemoveLeg={onRemoveLeg}
            />
          ))
        )}
      </div>

      {/* Footer Bet Slip: Stake, Total Odds, Estimasi Payout & Aksi */}
      <div className="border-t border-zinc-800/80 bg-zinc-950/70 p-4">
        {/* Input Modal / Stake */}
        <div className="mb-3.5">
          <div className="mb-1.5 flex items-center justify-between">
            <label
              htmlFor="stake-input"
              className="text-xs font-medium text-zinc-400"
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
                    className={`rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-medium tabular-nums transition ${
                      active
                        ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                        : 'border-zinc-800 bg-[#121215] text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                    }`}
                  >
                    {preset / 1000}k
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center rounded-lg border border-zinc-800 bg-[#121215] px-3 py-2 focus-within:border-zinc-600">
            <span className="mr-2 font-mono text-xs font-medium text-zinc-500">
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
              className="w-full bg-transparent text-right font-mono text-sm font-semibold tabular-nums text-zinc-100 outline-none"
            />
          </div>
        </div>

        {/* Ringkasan Total Odds & Estimasi Payout */}
        <div className="mb-4 space-y-2 rounded-xl border border-zinc-800/80 bg-[#121215] p-3">
          <div className="flex items-center justify-between text-xs">
            <span className="text-zinc-400">Total Odds ({legs.length} Leg)</span>
            <span className="font-mono text-sm font-semibold tabular-nums text-amber-400">
              {legs.length > 0 ? `${totalOdds.toFixed(2)}x` : '0.00x'}
            </span>
          </div>

          <div className="flex items-baseline justify-between border-t border-zinc-800/70 pt-2">
            <span className="text-xs font-medium text-zinc-300">
              Estimasi Payout
            </span>
            <div className="text-right">
              <div className="font-mono text-base font-bold tabular-nums text-emerald-400">
                {formatRupiah(estimatedPayout)}
              </div>
              {legs.length > 0 && estimatedNetProfit > 0 && (
                <div className="font-mono text-[10px] tabular-nums text-zinc-500">
                  Profit bersih +{formatRupiah(estimatedNetProfit)}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Tombol Copy Ringkasan & Reset Slip */}
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={onCopySummary}
            disabled={legs.length === 0}
            className="col-span-2 inline-flex items-center justify-center gap-1.5 rounded-xl bg-zinc-100 px-3 py-2.5 text-xs font-semibold text-zinc-950 transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Copy className="h-3.5 w-3.5" />
            <span>Copy Ringkasan Tiket</span>
          </button>

          <button
            type="button"
            onClick={onResetSlip}
            disabled={legs.length === 0}
            className="inline-flex items-center justify-center gap-1 rounded-xl border border-zinc-800 bg-[#121215] px-2.5 py-2.5 text-xs font-medium text-zinc-300 transition hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-300 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset Slip</span>
          </button>
        </div>
      </div>
    </aside>
  );
}
