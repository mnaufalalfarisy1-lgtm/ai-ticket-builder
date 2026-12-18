import { useState } from 'react';
import { ChevronDown, ExternalLink, Loader2, RefreshCw, X } from 'lucide-react';

const REAL_PILLAR_ITEMS = [
  {
    key: 'advancedMetrics',
    fallbackKey: 'xgForm',
    label: 'Metrik Lanjutan (xG & Home/Away)',
  },
  {
    key: 'squadFitness',
    fallbackKey: 'squadInjury',
    label: 'Kondisi Skuad & Fisik',
  },
  {
    key: 'tacticalMismatch',
    fallbackKey: 'tactics',
    label: 'Benturan Taktik',
  },
  {
    key: 'matchContext',
    fallbackKey: 'matchContext',
    label: 'Konteks Laga',
  },
  {
    key: 'valueCalculation',
    fallbackKey: 'valueOdds',
    label: 'Kalkulasi Value',
  },
];

const FC26_PILLAR_ITEMS = [
  {
    key: 'ratingMeta',
    fallbackKey: 'ratingMeta',
    label: 'Rating & Meta EA FC 26',
  },
  {
    key: 'aiTactics',
    fallbackKey: 'aiTactics',
    label: 'Taktik & Formasi Default AI',
  },
  {
    key: 'h2hCyberForm',
    fallbackKey: 'h2hCyberForm',
    label: 'Rekor H2H & 5 Laga Terakhir (Cyber)',
  },
  {
    key: 'matchTempoFormat',
    fallbackKey: 'matchTempoFormat',
    label: 'Format & Tempo Laga',
  },
  {
    key: 'valueRng',
    fallbackKey: 'valueRng',
    label: 'Kalkulasi Value & Penalti RNG',
  },
];

function formatMarketPick(leg) {
  const market = String(leg.market || '').trim();
  const pick = String(leg.pick || '').trim();
  if (market && pick) {
    if (market.toLowerCase().includes(pick.toLowerCase())) return market;
    if (pick.toLowerCase().includes(market.toLowerCase())) return pick;
    return `${market} • ${pick}`;
  }
  return pick || market || leg.selection || '1X2';
}

function formatLegSchedule(leg, isFc26) {
  const fallback = isFc26 ? 'CPU Sim' : 'TBA WIB';
  const kickoff = String(leg.kickoffWib || leg.kickoff || fallback).trim();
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
  mode = 'real',
  isSwapping = false,
  onUpdateOdds,
  onSwapLeg,
  onRemoveLeg,
}) {
  const [expanded, setExpanded] = useState(false);

  const isFc26 = mode === 'fc26' || leg.mode === 'fc26';
  const pillarItems = isFc26 ? FC26_PILLAR_ITEMS : REAL_PILLAR_ITEMS;

  const displayOdds =
    leg.oddsInput !== undefined ? leg.oddsInput : Number(leg.odds).toFixed(2);
  const numericOdds = Number.parseFloat(displayOdds);
  const isOddsInvalid = !Number.isFinite(numericOdds) || numericOdds < 1.01;
  const activeOdds = !isOddsInvalid ? numericOdds : Number(leg.odds) || 1.01;

  const impliedProb = Number((100 / activeOdds).toFixed(1));
  const aiProb = Number.isFinite(Number(leg.aiProbability))
    ? Number(Number(leg.aiProbability).toFixed(1))
    : Number.isFinite(Number(leg.confidence))
      ? Number(Number(leg.confidence).toFixed(1))
      : null;
  const valueEdge =
    aiProb !== null ? Number((aiProb - impliedProb).toFixed(1)) : null;
  const hasPositiveEdge = valueEdge !== null && valueEdge > 0;

  const confidenceValue = aiProb !== null ? Math.round(aiProb) : leg.confidence || 0;
  const isHighConfidence = confidenceValue >= 75;
  const marketDisplay = formatMarketPick(leg);
  const scheduleDisplay = formatLegSchedule(leg, isFc26);
  const isLiveOdds = String(leg.oddsType || '').toUpperCase() === 'LIVE';
  const pillarsData = leg.fivePillars || leg.analysis;

  return (
    <article
      className={`rounded-xl border p-3.5 transition ${
        isSwapping
          ? isFc26
            ? 'border-[#00F0FF]/55 bg-[#181C19]/90'
            : 'border-[#D4FF00]/50 bg-[#181C19]/90'
          : 'border-white/[0.08] bg-[#181C19] hover:border-white/20'
      }`}
    >
      {/* Header Kecil: Index + Liga + Jadwal + Confidence & Actions */}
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
                ? isFc26
                  ? 'bg-[#00F0FF]/15 text-[#00F0FF]'
                  : 'bg-[#D4FF00]/15 text-[#D4FF00]'
                : 'bg-[#FF5A1F]/15 text-[#FF5A1F]'
            }`}
            title="AI Probability Score"
          >
            {confidenceValue}%
          </span>

          <button
            type="button"
            onClick={() => onSwapLeg(leg.id)}
            disabled={isSwapping}
            title="Swap / Reroll dengan leg cadangan"
            aria-label={`Ganti leg ${leg.match}`}
            className={`inline-flex h-6 w-6 items-center justify-center rounded-full border border-white/[0.08] bg-[#131614] text-zinc-400 transition disabled:cursor-wait ${
              isFc26
                ? 'hover:border-[#00F0FF]/60 hover:text-[#00F0FF] disabled:border-[#00F0FF]/50 disabled:text-[#00F0FF]'
                : 'hover:border-[#D4FF00]/60 hover:text-[#D4FF00] disabled:border-[#D4FF00]/50 disabled:text-[#D4FF00]'
            }`}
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
        <div
          className={`mb-2 flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-[10px] font-semibold ${
            isFc26
              ? 'border-[#00F0FF]/35 bg-[#00F0FF]/10 text-[#00F0FF]'
              : 'border-[#D4FF00]/30 bg-[#D4FF00]/10 text-[#D4FF00]'
          }`}
        >
          <Loader2 className="h-3 w-3 animate-spin" />
          <span>
            {isFc26
              ? 'AI mencari leg FC 26 pengganti...'
              : 'AI mencari leg pengganti yang lebih sehat...'}
          </span>
        </div>
      )}

      {/* Thin Confidence Progress Bar */}
      <div className="mb-2.5 h-1 w-full overflow-hidden rounded-full bg-[#0A0C0B]">
        <div
          className={`h-full rounded-full transition-all duration-300 ${
            isHighConfidence
              ? isFc26
                ? 'bg-[#00F0FF]'
                : 'bg-[#D4FF00]'
              : 'bg-[#FF5A1F]'
          }`}
          style={{ width: `${Math.min(100, Math.max(8, confidenceValue))}%` }}
        />
      </div>

      {/* Nama Pertandingan */}
      <h3 className="text-sm font-bold leading-snug text-white">{leg.match}</h3>

      {/* Pilihan Market + Badge LIVE / EST + Kotak Input Edit Odds Manual */}
      <div className="mt-2.5 flex items-center justify-between gap-2">
        <span
          className={`inline-flex min-w-0 items-center truncate rounded-lg border px-2.5 py-1 text-xs font-semibold ${
            isFc26
              ? 'border-[#00F0FF]/35 bg-[#00F0FF]/10 text-[#00F0FF]'
              : 'border-[#D4FF00]/30 bg-[#D4FF00]/10 text-[#D4FF00]'
          }`}
        >
          {marketDisplay}
        </span>

        <div className="flex shrink-0 items-center gap-1.5">
          {leg.oddsType && (
            <span
              title={
                isLiveOdds
                  ? isFc26
                    ? 'Odds cocok langsung dengan input platform user'
                    : 'Odds live langsung dari The Odds API'
                  : 'Estimasi odds — cek angka pasti di sportsbook'
              }
              className={`rounded-md border px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider ${
                isLiveOdds
                  ? isFc26
                    ? 'border-[#00F0FF]/40 bg-[#00F0FF]/15 text-[#00F0FF]'
                    : 'border-[#D4FF00]/40 bg-[#D4FF00]/15 text-[#D4FF00]'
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
                : isFc26
                  ? 'border-white/15 focus-within:border-[#00F0FF]'
                  : 'border-white/15 focus-within:border-[#D4FF00]'
            }`}
            title="Edit odds manual"
          >
            <span className="font-mono text-[10px] font-bold text-zinc-500">
              @
            </span>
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

      {/* Perbandingan Probabilitas: Bandar vs AI + Value Edge Badge */}
      {aiProb !== null && valueEdge !== null && (
        <div className="mt-2.5 rounded-lg border border-white/[0.07] bg-[#0A0C0B]/80 px-2.5 py-2">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="font-mono text-[10px] tabular-nums text-zinc-400">
              <span>Bandar </span>
              <span className="font-semibold text-zinc-200">
                {impliedProb.toFixed(1)}%
              </span>
              <span className="mx-1 text-zinc-600">vs</span>
              <span>AI </span>
              <span
                className={`font-bold ${
                  hasPositiveEdge
                    ? isFc26
                      ? 'text-[#00F0FF]'
                      : 'text-[#D4FF00]'
                    : 'text-amber-300'
                }`}
              >
                {aiProb.toFixed(1)}%
              </span>
            </div>

            <span
              className={`rounded-full border px-2 py-0.5 font-mono text-[9.5px] font-bold tabular-nums ${
                hasPositiveEdge
                  ? isFc26
                    ? 'border-[#00F0FF]/40 bg-[#00F0FF]/15 text-[#00F0FF]'
                    : 'border-[#D4FF00]/40 bg-[#D4FF00]/15 text-[#D4FF00]'
                  : 'border-amber-400/40 bg-amber-400/15 text-amber-300'
              }`}
              title={
                hasPositiveEdge
                  ? 'AI menilai peluang lebih tinggi dari implied probability bandar'
                  : 'Peringatan: Value edge tidak positif pada odds saat ini'
              }
            >
              {valueEdge > 0
                ? `+${valueEdge.toFixed(1)}% Edge`
                : `${valueEdge.toFixed(1)}% Edge`}
            </span>
          </div>

          <div className="relative mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-zinc-800/90">
            <div
              className={`absolute inset-y-0 left-0 rounded-full transition-all duration-300 ${
                hasPositiveEdge
                  ? isFc26
                    ? 'bg-gradient-to-r from-[#00F0FF] to-[#8B5CF6]'
                    : 'bg-[#D4FF00]'
                  : 'bg-amber-400'
              }`}
              style={{ width: `${Math.min(100, Math.max(4, aiProb))}%` }}
            />
            <div
              className="absolute inset-y-0 w-0.5 bg-white/90"
              style={{ left: `${Math.min(98, Math.max(2, impliedProb))}%` }}
              title={`Implied Bandar ${impliedProb.toFixed(1)}%`}
            />
          </div>
        </div>
      )}

      {/* Argumen Taruhan Langsung (Maks 3 kalimat) */}
      {leg.argument && (
        <p className="mt-2.5 rounded-lg border border-white/[0.06] bg-[#131614]/70 px-2.5 py-2 text-[11.5px] leading-relaxed text-zinc-200">
          {leg.argument}
        </p>
      )}

      {/* Accordion: Bedah Analisis 5 Pilar */}
      <div className="mt-3 border-t border-white/[0.08] pt-2">
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          className={`flex w-full items-center justify-between font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-400 transition ${
            isFc26 ? 'hover:text-[#00F0FF]' : 'hover:text-[#D4FF00]'
          }`}
        >
          <span>
            {isFc26 ? 'Bedah Analisis 5 Pilar FC 26' : 'Bedah Analisis 5 Pilar'}
          </span>
          <ChevronDown
            className={`h-3.5 w-3.5 transition-transform duration-200 ${
              expanded
                ? isFc26
                  ? 'rotate-180 text-[#00F0FF]'
                  : 'rotate-180 text-[#D4FF00]'
                : ''
            }`}
          />
        </button>

        {expanded && pillarsData && (
          <div className="mt-2.5 space-y-2 rounded-xl border border-white/[0.08] bg-[#131614] p-2.5">
            {pillarItems.map((item) => {
              const pillarText =
                pillarsData[item.key] || leg.analysis?.[item.fallbackKey] || '-';
              return (
                <div key={item.key} className="text-[11px] leading-relaxed">
                  <span
                    className={`font-mono text-[10px] font-bold uppercase tracking-wider ${
                      isFc26 ? 'text-[#00F0FF]' : 'text-[#D4FF00]'
                    }`}
                  >
                    {item.label}:{' '}
                  </span>
                  <span className="text-zinc-300">{pillarText}</span>
                </div>
              );
            })}

            {Array.isArray(leg.sources) && leg.sources.length > 0 && (
              <div className="border-t border-white/[0.06] pt-2">
                <div className="mb-1 font-mono text-[9px] font-bold uppercase tracking-wider text-zinc-500">
                  {isFc26 ? 'Referensi Rating EA FC 26' : 'Sumber Riset Web'}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {leg.sources.slice(0, 2).map((src, sIdx) => (
                    <a
                      key={src.url || sIdx}
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`inline-flex max-w-full items-center gap-1 rounded-md border border-white/[0.08] bg-[#0A0C0B] px-2 py-0.5 text-[10px] text-zinc-400 transition ${
                        isFc26
                          ? 'hover:border-[#00F0FF]/50 hover:text-[#00F0FF]'
                          : 'hover:border-[#D4FF00]/50 hover:text-[#D4FF00]'
                      }`}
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
