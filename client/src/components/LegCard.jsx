import { useState } from 'react';
import { ChevronDown, RefreshCw, X } from 'lucide-react';

function getConfidenceStyle(confidence) {
  if (confidence >= 78) {
    return 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400';
  }
  if (confidence >= 62) {
    return 'border-amber-500/30 bg-amber-500/10 text-amber-400';
  }
  return 'border-rose-500/30 bg-rose-500/10 text-rose-400';
}

const PILLAR_ITEMS = [
  { key: 'xgForm', label: 'xG & Form' },
  { key: 'squadInjury', label: 'Skuad / Cedera' },
  { key: 'tactics', label: 'Taktik' },
  { key: 'matchContext', label: 'Konteks Laga' },
  { key: 'valueOdds', label: 'Value Odds' },
];

export default function LegCard({ leg, onUpdateOdds, onSwapLeg, onRemoveLeg }) {
  const [expanded, setExpanded] = useState(false);
  const [isSwapping, setIsSwapping] = useState(false);

  const displayOdds =
    leg.oddsInput !== undefined ? leg.oddsInput : Number(leg.odds).toFixed(2);
  const numericOdds = Number.parseFloat(displayOdds);
  const isOddsInvalid = !Number.isFinite(numericOdds) || numericOdds < 1.01;

  const handleSwapClick = () => {
    setIsSwapping(true);
    onSwapLeg(leg.id);
    setTimeout(() => setIsSwapping(false), 320);
  };

  return (
    <article className="rounded-xl border border-zinc-800/80 bg-zinc-950/70 p-3.5 transition hover:border-zinc-700/80">
      {/* Baris Meta: Liga, Kickoff WIB, Aksi Swap & Hapus */}
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5 text-[11px]">
          <span className="truncate font-medium text-zinc-400">
            {leg.league}
          </span>
          <span className="text-zinc-700">•</span>
          <span className="shrink-0 font-mono tabular-nums text-zinc-500">
            {leg.kickoffWib}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={handleSwapClick}
            title="Swap / Reroll dengan leg cadangan"
            aria-label={`Ganti leg ${leg.match}`}
            className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-transparent text-zinc-400 transition hover:border-zinc-800 hover:bg-zinc-900 hover:text-zinc-100"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 transition-transform duration-300 ${
                isSwapping ? 'rotate-180 text-emerald-400' : ''
              }`}
            />
          </button>
          <button
            type="button"
            onClick={() => onRemoveLeg(leg.id)}
            title="Hapus leg dari slip"
            aria-label={`Hapus leg ${leg.match}`}
            className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-transparent text-zinc-500 transition hover:border-rose-500/30 hover:bg-rose-500/10 hover:text-rose-400"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Nama Pertandingan */}
      <h3 className="text-[13px] font-semibold leading-snug text-zinc-100">
        {leg.match}
      </h3>

      {/* Pilihan Market + Confidence Score + Input Edit Odds Manual */}
      <div className="mt-2.5 flex items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          <span className="truncate rounded-md border border-zinc-800 bg-[#121215] px-2 py-1 text-xs font-medium text-zinc-200">
            {leg.selection}
          </span>
          <span
            className={`inline-flex items-center rounded-md border px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums ${getConfidenceStyle(
              leg.confidence
            )}`}
            title="AI Confidence Score"
          >
            {leg.confidence}%
          </span>
        </div>

        <label
          className={`flex shrink-0 items-center gap-1 rounded-lg border bg-[#121215] px-2 py-1 transition ${
            isOddsInvalid
              ? 'border-rose-500/60 focus-within:border-rose-400'
              : 'border-zinc-800 focus-within:border-zinc-500'
          }`}
          title="Edit odds manual"
        >
          <span className="font-mono text-[11px] text-zinc-500">@</span>
          <input
            type="number"
            step="0.01"
            min="1.01"
            value={displayOdds}
            onChange={(e) => onUpdateOdds(leg.id, e.target.value, false)}
            onBlur={(e) => onUpdateOdds(leg.id, e.target.value, true)}
            aria-label={`Edit odds untuk ${leg.match}`}
            className="w-14 bg-transparent text-right font-mono text-xs font-semibold tabular-nums text-zinc-100 outline-none"
          />
        </label>
      </div>

      {/* Accordion: Lihat Analisis 5 Pilar */}
      <div className="mt-2.5 border-t border-zinc-800/70 pt-2">
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          className="flex w-full items-center justify-between text-[11px] font-medium text-zinc-400 transition hover:text-zinc-200"
        >
          <span>Lihat Analisis 5 Pilar</span>
          <ChevronDown
            className={`h-3.5 w-3.5 transition-transform duration-200 ${
              expanded ? 'rotate-180 text-zinc-200' : ''
            }`}
          />
        </button>

        {expanded && leg.analysis && (
          <div className="mt-2.5 space-y-2 rounded-lg border border-zinc-800/70 bg-[#121215] p-2.5">
            {PILLAR_ITEMS.map((item) => (
              <div key={item.key} className="text-[11px] leading-relaxed">
                <span className="font-semibold text-zinc-300">
                  {item.label}:{' '}
                </span>
                <span className="text-zinc-400">
                  {leg.analysis[item.key] || '-'}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </article>
  );
}
