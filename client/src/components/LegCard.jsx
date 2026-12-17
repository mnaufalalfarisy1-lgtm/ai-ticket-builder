import { useState } from 'react';
import { ChevronDown, ExternalLink, Loader2, RefreshCw, X } from 'lucide-react';

const PILLAR_ITEMS = [
  { key: 'xgForm', label: 'xG & Form' },
  { key: 'squadInjury', label: 'Skuad / Cedera' },
  { key: 'tactics', label: 'Taktik' },
  { key: 'matchContext', label: 'Konteks Laga' },
  { key: 'valueOdds', label: 'Value Odds' },
];

function formatLegSchedule(leg) {
  const kickoff = String(leg.kickoffWib || 'TBA WIB').trim();
  if (kickoff.includes('•')) return kickoff;

  if (leg.dateLabelWib) {
    return `${leg.dateLabelWib} • ${kickoff}`;
  }

  if (leg.dateWib && /^\d{4}-\d{2}-\d{2}$/.test(leg.dateWib)) {
    const dt = new Date(`${leg.dateWib}T12:00:00+07:00`);
    if (!Number.isNaN(dt.getTime())) {
      const dateStr = new Intl.DateTimeFormat('id-ID', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        timeZone: 'Asia/Jakarta',
      }).format(dt);
      return `${dateStr} • ${kickoff}`;
    }
  }

  return kickoff;
}

export default function LegCard({
  leg,
  index,
  isSwapping = false,
  onUpdateOdds,
  onSwapLeg,
  onRemoveLeg,
}) {
  const [expanded, setExpanded] = useState(false);

  const displayOdds =
    leg.oddsInput !== undefined ? leg.oddsInput : Number(leg.odds).toFixed(2);
  const numericOdds = Number.parseFloat(displayOdds);
  const isOddsInvalid = !Number.isFinite(numericOdds) || numericOdds < 1.01;
  const isHighConfidence = (leg.confidence || 0) >= 75;
  const marketDisplay = leg.market || leg.selection || '1X2';
  const scheduleDisplay = formatLegSchedule(leg);
  const isLiveOdds = String(leg.oddsType || '').toUpperCase() === 'LIVE';

  return (
    <article
      className={`rounded-xl border p-3.5 transition ${
        isSwapping
          ? 'border-[#D4FF00]/50 bg-[#181C19]/90'
          : 'border-white/[0.08] bg-[#181C19] hover:border-white/20'
      }`}
    >
      {/* Header Kecil: Index + Liga + Hari/Tanggal/Jam WIB + Confidence & Actions */}
      <div className="mb-2 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="font-mono text-[10px] font-bold tabular-nums text-zinc-500">
              #{String(index + 1).padStart(2, '0')}
            </span>
            <span className="truncate font-display text-xs font-extrabold uppercase tracking-wider text-zinc-300">
              {leg.league}
            </span>
          </div>
          <div className="mt-0.5 font-mono text-[10px] font-medium tabular-nums text-zinc-400">
            {scheduleDisplay}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <span
            className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
              isHighConfidence
                ? 'bg-[#D4FF00]/15 text-[#D4FF00]'
                : 'bg-[#FF5A1F]/15 text-[#FF5A1F]'
            }`}
            title="AI Confidence Score"
          >
            {leg.confidence}%
          </span>

          <button
            type="button"
            onClick={() => onSwapLeg(leg.id)}
            disabled={isSwapping}
            title="Swap / Reroll dengan leg cadangan"
            aria-label={`Ganti leg ${leg.match}`}
            className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-white/[0.08] bg-[#131614] text-zinc-400 transition hover:border-[#D4FF00]/60 hover:text-[#D4FF00] disabled:cursor-wait disabled:border-[#D4FF00]/50 disabled:text-[#D4FF00]"
          >
            {isSwapping ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <RefreshCw className="h-3 w-3" />
            )}
          </button>

          <button
            type="button"
            onClick={() => onRemoveLeg(leg.id)}
            disabled={isSwapping}
            title="Hapus leg dari slip"
            aria-label={`Hapus leg ${leg.match}`}
            className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-white/[0.08] bg-[#131614] text-zinc-400 transition hover:border-[#FF5A1F]/60 hover:bg-[#FF5A1F]/15 hover:text-[#FF5A1F] disabled:opacity-40"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* Status Swap Lokal di Kartu */}
      {isSwapping && (
        <div className="mb-2 flex items-center gap-1.5 rounded-lg border border-[#D4FF00]/30 bg-[#D4FF00]/10 px-2.5 py-1 font-mono text-[10px] font-semibold text-[#D4FF00]">
          <Loader2 className="h-3 w-3 animate-spin" />
          <span>AI mencari leg pengganti yang lebih sehat...</span>
        </div>
      )}

      {/* Thin Confidence Progress Bar (#D4FF00 >= 75%, #FF5A1F < 75%) */}
      <div className="mb-2.5 h-1 w-full overflow-hidden rounded-full bg-[#0A0C0B]">
        <div
          className={`h-full rounded-full transition-all duration-300 ${
            isHighConfidence ? 'bg-[#D4FF00]' : 'bg-[#FF5A1F]'
          }`}
          style={{ width: `${Math.min(100, Math.max(8, leg.confidence || 0))}%` }}
        />
      </div>

      {/* Nama Pertandingan */}
      <h3 className="text-sm font-bold leading-snug text-white">
        {leg.match}
      </h3>

      {/* Pilihan Market + Badge LIVE / EST + Kotak Input Edit Odds Manual */}
      <div className="mt-2.5 flex items-center justify-between gap-2">
        <span className="inline-flex min-w-0 items-center truncate rounded-lg border border-[#D4FF00]/30 bg-[#D4FF00]/10 px-2.5 py-1 text-xs font-semibold text-[#D4FF00]">
          {marketDisplay}
        </span>

        <div className="flex shrink-0 items-center gap-1.5">
          {leg.oddsType && (
            <span
              title={
                isLiveOdds
                  ? 'Odds live langsung dari The Odds API'
                  : 'Estimasi odds — cek angka pasti di sportsbook'
              }
              className={`rounded-md border px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider ${
                isLiveOdds
                  ? 'border-[#D4FF00]/40 bg-[#D4FF00]/15 text-[#D4FF00]'
                  : 'border-amber-300/40 bg-amber-300/15 text-amber-300'
              }`}
            >
              {isLiveOdds ? 'LIVE' : 'EST'}
            </span>
          )}

          <label
            className={`flex items-center gap-1 rounded-lg border bg-[#0A0C0B] px-2 py-1 transition ${
              isOddsInvalid
                ? 'border-[#FF5A1F] focus-within:border-[#FF5A1F]'
                : 'border-white/15 focus-within:border-[#D4FF00]'
            }`}
            title="Edit odds manual"
          >
            <span className="font-mono text-[10px] font-bold text-zinc-500">@</span>
            <input
              type="number"
              step="0.01"
              min="1.01"
              value={displayOdds}
              onChange={(e) => onUpdateOdds(leg.id, e.target.value, false)}
              onBlur={(e) => onUpdateOdds(leg.id, e.target.value, true)}
              aria-label={`Edit odds untuk ${leg.match}`}
              className="w-12 bg-transparent text-right font-mono text-xs font-bold tabular-nums text-white outline-none"
            />
          </label>
        </div>
      </div>

      {/* Accordion: Bedah Analisis 5 Pilar */}
      <div className="mt-3 border-t border-white/[0.08] pt-2">
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          className="flex w-full items-center justify-between font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-400 transition hover:text-[#D4FF00]"
        >
          <span>Bedah Analisis 5 Pilar</span>
          <ChevronDown
            className={`h-3.5 w-3.5 transition-transform duration-200 ${
              expanded ? 'rotate-180 text-[#D4FF00]' : ''
            }`}
          />
        </button>

        {expanded && leg.analysis && (
          <div className="mt-2.5 space-y-2 rounded-xl border border-white/[0.08] bg-[#131614] p-2.5">
            {PILLAR_ITEMS.map((item) => (
              <div key={item.key} className="text-[11px] leading-relaxed">
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#D4FF00]">
                  {item.label}:{' '}
                </span>
                <span className="text-zinc-300">
                  {leg.analysis[item.key] || '-'}
                </span>
              </div>
            ))}

            {Array.isArray(leg.sources) && leg.sources.length > 0 && (
              <div className="border-t border-white/[0.06] pt-2">
                <div className="mb-1 font-mono text-[9px] font-bold uppercase tracking-wider text-zinc-500">
                  Sumber Riset Web
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {leg.sources.slice(0, 2).map((src, sIdx) => (
                    <a
                      key={src.url || sIdx}
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex max-w-full items-center gap-1 rounded-md border border-white/[0.08] bg-[#0A0C0B] px-2 py-0.5 text-[10px] text-zinc-400 transition hover:border-[#D4FF00]/50 hover:text-[#D4FF00]"
                    >
                      <ExternalLink className="h-2.5 w-2.5 shrink-0" />
                      <span className="max-w-[180px] truncate">
                        {src.title || 'Referensi'}
                      </span>
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
