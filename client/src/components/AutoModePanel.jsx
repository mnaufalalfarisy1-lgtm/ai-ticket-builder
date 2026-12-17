import { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  CalendarSearch,
  Check,
  Clock,
  CornerUpRight,
  Database,
  Layers,
  Loader2,
  Shield,
  TrendingUp,
  X,
  Zap,
} from 'lucide-react';
import {
  getNext7WibDates,
  LEAGUES,
  MARKET_METADATA,
  MARKET_OPTIONS,
  RISK_PROFILES,
} from '../data/mockData';

const PROFILE_META = {
  safe: {
    num: '01',
    icon: Shield,
    activeCard: 'border-[#D4FF00] bg-[#D4FF00]/[0.08]',
    numClass: 'text-[#D4FF00]',
    badge: 'border-[#D4FF00]/50 bg-[#D4FF00] text-[#0A0C0B]',
    bar: 'bg-[#D4FF00]',
  },
  balanced: {
    num: '02',
    icon: TrendingUp,
    activeCard: 'border-amber-300/80 bg-amber-300/[0.08]',
    numClass: 'text-amber-300',
    badge: 'border-amber-300/60 bg-amber-300 text-[#0A0C0B]',
    bar: 'bg-amber-300',
  },
  longshot: {
    num: '03',
    icon: Zap,
    activeCard: 'border-[#FF5A1F] bg-[#FF5A1F]/[0.10]',
    numClass: 'text-[#FF5A1F]',
    badge: 'border-[#FF5A1F]/60 bg-[#FF5A1F] text-white',
    bar: 'bg-[#FF5A1F]',
  },
};

function formatDatePillLabel(isoDate) {
  const parsed = new Date(`${isoDate}T12:00:00+07:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'Asia/Jakarta',
  }).format(parsed);
}

export default function AutoModePanel({
  config,
  onChangeConfig,
  onPreviewSchedule,
  onGenerate,
  isPreviewing,
  isGenerating,
  previewMatches,
  hasCheckedPreview,
  emptyScheduleDates,
  autoError,
  remainingQuota,
  onSelectSuggestedDate,
  onClearNotice,
}) {
  const {
    selectedDates,
    leagueMode,
    selectedLeagues,
    riskProfile,
    legCount,
    selectedMarkets,
    includeCorners,
  } = config;

  const [dateLimitHint, setDateLimitHint] = useState('');

  const next7Dates = useMemo(() => getNext7WibDates(), []);
  const todayIso = next7Dates[0]?.isoDate;
  const weekendIsos = next7Dates
    .filter((d) => d.isWeekend)
    .slice(0, 4)
    .map((d) => d.isoDate);

  const handleToggleDate = (isoDate) => {
    setDateLimitHint('');
    const exists = selectedDates.includes(isoDate);

    if (exists) {
      if (selectedDates.length === 1) {
        setDateLimitHint('Minimal 1 tanggal wajib dipilih.');
        return;
      }
      onChangeConfig({
        ...config,
        selectedDates: selectedDates.filter((d) => d !== isoDate),
      });
      return;
    }

    if (selectedDates.length >= 4) {
      setDateLimitHint('Maksimal 4 tanggal dapat dipilih sekaligus.');
      return;
    }

    const next = [...selectedDates, isoDate].sort();
    onChangeConfig({
      ...config,
      selectedDates: next,
    });
  };

  const handleQuickToday = () => {
    if (!todayIso) return;
    setDateLimitHint('');
    onChangeConfig({ ...config, selectedDates: [todayIso] });
  };

  const handleQuickWeekend = () => {
    if (weekendIsos.length === 0) return;
    setDateLimitHint('');
    onChangeConfig({ ...config, selectedDates: weekendIsos });
  };

  const handleLeagueModeChange = (mode) => {
    if (mode === leagueMode) return;
    if (mode === 'single') {
      const firstLeague = selectedLeagues[0] || LEAGUES[0].id;
      onChangeConfig({
        ...config,
        leagueMode: 'single',
        selectedLeagues: [firstLeague],
      });
    } else {
      const nextLeagues =
        selectedLeagues.length > 1
          ? selectedLeagues
          : ['premier-league', 'la-liga', 'serie-a'];
      onChangeConfig({
        ...config,
        leagueMode: 'mix',
        selectedLeagues: nextLeagues,
      });
    }
  };

  const handleToggleLeague = (leagueId) => {
    if (leagueMode === 'single') {
      onChangeConfig({
        ...config,
        selectedLeagues: [leagueId],
      });
      return;
    }

    const exists = selectedLeagues.includes(leagueId);
    if (exists && selectedLeagues.length === 1) return;
    const next = exists
      ? selectedLeagues.filter((id) => id !== leagueId)
      : [...selectedLeagues, leagueId];
    onChangeConfig({ ...config, selectedLeagues: next });
  };

  const handleSelectAllLeagues = () => {
    onChangeConfig({
      ...config,
      leagueMode: 'mix',
      selectedLeagues: LEAGUES.map((l) => l.id),
    });
  };

  const handleToggleMarket = (market) => {
    const exists = selectedMarkets.includes(market);
    if (exists && selectedMarkets.length === 1) {
      // Pertahankan minimal 1 market default aktif
      return;
    }
    const next = exists
      ? selectedMarkets.filter((m) => m !== market)
      : [...selectedMarkets, market];
    onChangeConfig({ ...config, selectedMarkets: next });
  };

  const handleSelectAllMarkets = () => {
    onChangeConfig({ ...config, selectedMarkets: [...MARKET_OPTIONS] });
  };

  const legNumbers = [3, 4, 5, 6, 7, 8, 9, 10];
  const hasEmptyNotice =
    Array.isArray(emptyScheduleDates) &&
    emptyScheduleDates.length >= 0 &&
    autoError?.isNoMatch;

  const isTodayQuickActive =
    selectedDates.length === 1 && selectedDates[0] === todayIso;
  const isWeekendQuickActive =
    weekendIsos.length > 0 &&
    selectedDates.length === weekendIsos.length &&
    weekendIsos.every((d) => selectedDates.includes(d));

  return (
    <div className="space-y-4">
      {/* Subtle Remaining Quota & Live Schedule Indicator */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
          MULTI-DATE SCHEDULE • BALANCED TAVILY CAPPING
        </span>
        {remainingQuota !== null && remainingQuota !== undefined && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-[#131614] px-2.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-zinc-300">
            <Database className="h-3 w-3 text-[#D4FF00]" />
            Odds API Quota:{' '}
            <strong className="text-[#D4FF00]">{remainingQuota}</strong> req
          </span>
        )}
      </div>

      {/* 1. Multi-Date Chips 7 Hari Ke Depan (WIB) */}
      <section className="rounded-2xl border border-white/[0.08] bg-[#131614] p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-[#D4FF00]" />
            <h2 className="font-display text-lg font-extrabold uppercase tracking-tight text-white">
              Pilih Tanggal Laga (1–4 Hari)
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <span className="rounded-full border border-[#D4FF00]/30 bg-[#D4FF00]/10 px-2.5 py-0.5 font-mono text-[10px] font-bold tabular-nums text-[#D4FF00]">
              {selectedDates.length}/4 TANGGAL
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-[#181C19] px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-300">
              <Clock className="h-3 w-3 text-[#D4FF00]" />
              WIB
            </span>
          </div>
        </div>

        {/* 7-Day Interactive Date Chips */}
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
          {next7Dates.map((d) => {
            const active = selectedDates.includes(d.isoDate);
            return (
              <button
                key={d.isoDate}
                type="button"
                onClick={() => handleToggleDate(d.isoDate)}
                aria-pressed={active}
                className={`flex flex-col items-center justify-center rounded-xl border px-2 py-2 text-center transition ${
                  active
                    ? 'border-[#D4FF00] bg-[#D4FF00]/15 text-[#D4FF00]'
                    : 'border-white/[0.08] bg-[#181C19] text-zinc-300 hover:border-white/25 hover:text-white'
                }`}
              >
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider opacity-80">
                  {d.weekday}
                </span>
                <span className="mt-0.5 font-display text-xl font-black leading-none tabular-nums">
                  {d.dayNum}
                </span>
                <span className="mt-0.5 font-mono text-[9px] uppercase tracking-wider opacity-70">
                  {d.isToday ? 'Hari Ini' : d.monthShort}
                </span>
              </button>
            );
          })}
        </div>

        {/* Pintas Cepat: Hari Ini & Weekend (Sab-Min) */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleQuickToday}
              className={`rounded-full border px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider transition ${
                isTodayQuickActive
                  ? 'border-[#D4FF00] bg-[#D4FF00] text-[#0A0C0B]'
                  : 'border-white/[0.08] bg-[#181C19] text-zinc-300 hover:border-white/25 hover:text-white'
              }`}
            >
              Hari Ini
            </button>
            <button
              type="button"
              onClick={handleQuickWeekend}
              className={`rounded-full border px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider transition ${
                isWeekendQuickActive
                  ? 'border-[#D4FF00] bg-[#D4FF00] text-[#0A0C0B]'
                  : 'border-white/[0.08] bg-[#181C19] text-zinc-300 hover:border-white/25 hover:text-white'
              }`}
            >
              Weekend (Sab–Min)
            </button>
          </div>

          {dateLimitHint ? (
            <span className="font-mono text-[10px] font-semibold text-[#FF5A1F]">
              {dateLimitHint}
            </span>
          ) : (
            <span className="font-mono text-[10px] text-zinc-500">
              Terpilih: {selectedDates.map((d) => formatDatePillLabel(d)).join(' • ')}
            </span>
          )}
        </div>
      </section>

      {/* 2. Pilihan Liga (SINGLE LIGA vs MIX LIGA) */}
      <section className="rounded-2xl border border-white/[0.08] bg-[#131614] p-4 sm:p-5">
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-extrabold uppercase tracking-tight text-white">
              Kompetisi & Liga
            </h2>
            <p className="mt-0.5 text-xs text-zinc-400">
              <span className="font-mono font-semibold tabular-nums text-[#D4FF00]">
                {selectedLeagues.length}
              </span>{' '}
              liga dipilih • API hanya dipanggil saat klik Cek Jadwal / Generate.
            </p>
          </div>

          <div className="flex items-center gap-2">
            {leagueMode === 'mix' && (
              <button
                type="button"
                onClick={handleSelectAllLeagues}
                className="rounded-full border border-white/10 bg-[#181C19] px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-300 transition hover:border-[#D4FF00]/50 hover:text-[#D4FF00]"
              >
                All {LEAGUES.length}
              </button>
            )}
            <div className="inline-flex rounded-full border border-white/10 bg-[#0A0C0B] p-1">
              {[
                { id: 'single', label: 'SINGLE LIGA' },
                { id: 'mix', label: 'MIX LIGA' },
              ].map((item) => {
                const active = leagueMode === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleLeagueModeChange(item.id)}
                    className={`rounded-full px-3 py-1 font-display text-xs font-extrabold uppercase tracking-wider transition ${
                      active
                        ? 'bg-[#D4FF00] text-[#0A0C0B]'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {LEAGUES.map((league) => {
            const isSelected = selectedLeagues.includes(league.id);
            return (
              <button
                key={league.id}
                type="button"
                onClick={() => handleToggleLeague(league.id)}
                className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-semibold transition ${
                  isSelected
                    ? 'border-[#D4FF00] bg-[#D4FF00]/10 text-[#D4FF00]'
                    : 'border-white/[0.08] bg-[#181C19] text-zinc-300 hover:border-white/20 hover:text-white'
                }`}
              >
                <span
                  className={`flex h-4 w-4 items-center justify-center rounded-full border ${
                    isSelected
                      ? 'border-[#D4FF00] bg-[#D4FF00] text-[#0A0C0B]'
                      : 'border-white/20 bg-[#0A0C0B] text-transparent'
                  }`}
                >
                  <Check className="h-2.5 w-2.5 stroke-[3]" />
                </span>
                <span className="font-display text-sm font-bold uppercase tracking-wide">
                  {league.name}
                </span>
                <span
                  className={`font-mono text-[10px] ${
                    isSelected ? 'text-[#D4FF00]/80' : 'text-zinc-500'
                  }`}
                >
                  {league.code}
                </span>
              </button>
            );
          })}
        </div>

        {/* Tombol Sekunder: Cek Jadwal Tersedia */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] pt-3.5">
          <span className="text-[11px] text-zinc-400">
            Ingin intip laga & odds pasar real lintas tanggal terpilih sebelum generate?
          </span>
          <button
            type="button"
            onClick={onPreviewSchedule}
            disabled={isPreviewing || isGenerating}
            className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-[#181C19] px-4 py-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-zinc-100 transition hover:border-[#D4FF00]/70 hover:text-[#D4FF00] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isPreviewing ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#D4FF00]" />
                <span>Mengecek Jadwal...</span>
              </>
            ) : (
              <>
                <CalendarSearch className="h-3.5 w-3.5 text-[#D4FF00]" />
                <span>Cek Jadwal Tersedia</span>
              </>
            )}
          </button>
        </div>

        {/* Alert Minimalis Jika Tanggal Kosong + Quick-Click Pills availableDates */}
        {(hasEmptyNotice || (hasCheckedPreview && previewMatches.length === 0)) && (
          <div
            role="alert"
            className="mt-3.5 rounded-xl border border-[#FF5A1F]/40 bg-[#FF5A1F]/10 p-3.5"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2 text-xs text-zinc-100">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#FF5A1F]" />
                <div>
                  <p className="font-semibold text-[#FF5A1F]">
                    {autoError?.message ||
                      `Tidak ada pertandingan pada tanggal pilihan (${selectedDates.join(', ')}) WIB untuk liga tersebut.`}
                  </p>
                  {emptyScheduleDates?.length > 0 ? (
                    <p className="mt-1 text-[11px] text-zinc-300">
                      Pilih cepat tanggal terdekat yang memiliki jadwal resmi:
                    </p>
                  ) : (
                    <p className="mt-1 text-[11px] text-zinc-300">
                      Belum ada jadwal mendatang yang terindeks pada liga terpilih. Coba pilih liga lain.
                    </p>
                  )}
                </div>
              </div>

              {onClearNotice && (
                <button
                  type="button"
                  onClick={onClearNotice}
                  aria-label="Tutup peringatan jadwal"
                  className="rounded p-0.5 text-zinc-400 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {emptyScheduleDates?.length > 0 && (
              <div className="mt-2.5 flex flex-wrap gap-1.5 pl-6">
                {emptyScheduleDates.map((availDate) => (
                  <button
                    key={availDate}
                    type="button"
                    onClick={() => onSelectSuggestedDate(availDate)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#D4FF00]/50 bg-[#0A0C0B] px-3 py-1 font-mono text-[11px] font-semibold text-[#D4FF00] transition hover:bg-[#D4FF00] hover:text-[#0A0C0B]"
                  >
                    <span>{formatDatePillLabel(availDate)}</span>
                    <span className="opacity-70">({availDate})</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Error API Umum */}
        {autoError && !autoError.isNoMatch && (
          <div
            role="alert"
            className="mt-3.5 flex items-start justify-between gap-2 rounded-xl border border-[#FF5A1F]/40 bg-[#FF5A1F]/10 px-3.5 py-2.5 text-xs text-[#FF5A1F]"
          >
            <div className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{autoError.message}</span>
            </div>
            {onClearNotice && (
              <button
                type="button"
                onClick={onClearNotice}
                aria-label="Tutup pesan error"
                className="rounded p-0.5 text-[#FF5A1F]/80 hover:text-[#FF5A1F]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}

        {/* Preview Jadwal & Odds Real Hasil Cek Jadwal */}
        {hasCheckedPreview && previewMatches.length > 0 && (
          <div className="mt-3.5 rounded-xl border border-white/[0.08] bg-[#0A0C0B] p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#D4FF00]">
                Jadwal Ditemukan • {previewMatches.length} Laga ({selectedDates.length} Hari)
              </span>
              <span className="font-mono text-[10px] text-zinc-500">
                1X2 • O/U • AH
              </span>
            </div>
            <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
              {previewMatches.map((m) => {
                const h2h = m.odds?.['1X2'] || m.odds?.h2h;
                const totals = m.odds?.['O/U'] || m.odds?.totals;
                const ah = m.odds?.AH;

                return (
                  <div
                    key={m.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/[0.06] bg-[#181C19] px-2.5 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px] text-zinc-400">
                        <span className="font-display text-[11px] font-bold uppercase text-zinc-300">
                          {m.league}
                        </span>
                        <span>•</span>
                        <span className="tabular-nums text-[#D4FF00]">
                          {m.dateLabelWib || formatDatePillLabel(m.dateWib)} • {m.kickoffWib}
                        </span>
                        {m.bookmaker && (
                          <>
                            <span>•</span>
                            <span className="text-zinc-500">{m.bookmaker}</span>
                          </>
                        )}
                      </div>
                      <div className="truncate font-semibold text-white">
                        {m.match}
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-1.5 font-mono text-[10px] tabular-nums">
                      {h2h && (
                        <span className="rounded border border-white/10 bg-[#0A0C0B] px-2 py-1 text-zinc-200">
                          1:{h2h.home ?? '-'} X:{h2h.draw ?? '-'} 2:{h2h.away ?? '-'}
                        </span>
                      )}
                      {totals && (
                        <span className="rounded border border-[#D4FF00]/30 bg-[#D4FF00]/10 px-2 py-1 text-[#D4FF00]">
                          O{totals.point}:{totals.over ?? '-'}
                        </span>
                      )}
                      {ah && (
                        <span className="rounded border border-white/10 bg-[#0A0C0B] px-2 py-1 text-zinc-300">
                          AH({ah.point > 0 ? `+${ah.point}` : ah.point}):{ah.home}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* 3. Kartu Profil Risiko */}
      <section className="rounded-2xl border border-white/[0.08] bg-[#131614] p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-lg font-extrabold uppercase tracking-tight text-white">
            Profil Risiko & Target Odds
          </h2>
          <span className="font-mono text-[10px] uppercase tracking-widest text-zinc-500">
            PILIH STRATEGI TIKET
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {RISK_PROFILES.map((profile) => {
            const active = riskProfile === profile.id;
            const meta = PROFILE_META[profile.id];
            const Icon = meta.icon;

            return (
              <button
                key={profile.id}
                type="button"
                onClick={() =>
                  onChangeConfig({ ...config, riskProfile: profile.id })
                }
                className={`group relative flex flex-col justify-between overflow-hidden rounded-2xl border p-3.5 text-left transition ${
                  active
                    ? meta.activeCard
                    : 'border-white/[0.08] bg-[#181C19] hover:border-white/20'
                }`}
              >
                <div>
                  <div className="mb-2.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`font-mono text-xs font-bold ${
                          active ? meta.numClass : 'text-zinc-500'
                        }`}
                      >
                        {meta.num}
                      </span>
                      <Icon
                        className={`h-3.5 w-3.5 ${
                          active ? meta.numClass : 'text-zinc-400'
                        }`}
                      />
                    </div>
                    <span
                      className={`rounded-full border px-2 py-0.5 font-mono text-[11px] font-bold tabular-nums ${
                        active
                          ? meta.badge
                          : 'border-white/10 bg-[#0A0C0B] text-zinc-300'
                      }`}
                    >
                      {profile.rangeLabel}
                    </span>
                  </div>

                  <div className="font-display text-lg font-extrabold uppercase tracking-tight text-white">
                    {meta.num} {profile.label}
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-zinc-400">
                    {profile.description}
                  </p>
                </div>

                <div className="mt-3 h-0.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className={`h-full transition-all duration-300 ${
                      active ? `w-full ${meta.bar}` : 'w-0'
                    }`}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 4. Jumlah Leg (3-10) & Perluasan Market + Toggle Corners Opsional */}
      <section className="rounded-2xl border border-white/[0.08] bg-[#131614] p-4 sm:p-5">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Slider Jumlah Leg */}
          <div className="lg:col-span-5">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-[#D4FF00]" />
                <h2 className="font-display text-base font-extrabold uppercase tracking-tight text-white">
                  Jumlah Leg
                </h2>
              </div>
              <span className="rounded-full border border-[#D4FF00]/40 bg-[#D4FF00]/10 px-3 py-0.5 font-mono text-xs font-bold tabular-nums text-[#D4FF00]">
                {String(legCount).padStart(2, '0')} LEG
              </span>
            </div>

            <input
              type="range"
              min={3}
              max={10}
              step={1}
              value={legCount}
              onChange={(e) =>
                onChangeConfig({ ...config, legCount: Number(e.target.value) })
              }
              className="mb-3 h-1.5 w-full cursor-pointer appearance-none rounded-full bg-[#0A0C0B] accent-[#D4FF00]"
              aria-label="Slider jumlah leg"
            />

            <div className="grid grid-cols-8 gap-1.5">
              {legNumbers.map((num) => {
                const active = legCount === num;
                return (
                  <button
                    key={num}
                    type="button"
                    onClick={() => onChangeConfig({ ...config, legCount: num })}
                    className={`rounded-lg border py-1.5 font-mono text-xs font-bold tabular-nums transition ${
                      active
                        ? 'border-[#D4FF00] bg-[#D4FF00] text-[#0A0C0B]'
                        : 'border-white/[0.08] bg-[#181C19] text-zinc-400 hover:border-white/20 hover:text-white'
                    }`}
                  >
                    {num}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Filter Market Default (8 Market Aktif Default) + Opsional Corners */}
          <div className="lg:col-span-7">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-extrabold uppercase tracking-tight text-white">
                Cakupan Market Parlay ({selectedMarkets.length}/{MARKET_OPTIONS.length})
              </h2>
              {selectedMarkets.length < MARKET_OPTIONS.length && (
                <button
                  type="button"
                  onClick={handleSelectAllMarkets}
                  className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#D4FF00] hover:underline"
                >
                  AKTIFKAN SEMUA
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {MARKET_OPTIONS.map((market) => {
                const active = selectedMarkets.includes(market);
                const meta = MARKET_METADATA[market];
                return (
                  <button
                    key={market}
                    type="button"
                    title={meta?.hint || market}
                    onClick={() => handleToggleMarket(market)}
                    className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                      active
                        ? 'border-[#D4FF00] bg-[#D4FF00]/10 text-[#D4FF00]'
                        : 'border-white/[0.08] bg-[#181C19] text-zinc-400 hover:border-white/20 hover:text-white'
                    }`}
                  >
                    {market}
                  </button>
                );
              })}
            </div>

            {/* Toggle Opsional Terpisah: Corners */}
            <div className="mt-3.5 flex items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#181C19] px-3 py-2.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <CornerUpRight
                  className={`h-4 w-4 shrink-0 ${
                    includeCorners ? 'text-[#D4FF00]' : 'text-zinc-500'
                  }`}
                />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-white">
                    Corners (Semua Market Corner)
                  </div>
                  <div className="truncate text-[10px] text-zinc-400">
                    Over/Under Corners, Corner 1X2 & Corner Handicap (EST • 0 ekstra credit)
                  </div>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={includeCorners}
                onClick={() =>
                  onChangeConfig({
                    ...config,
                    includeCorners: !includeCorners,
                  })
                }
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition ${
                  includeCorners
                    ? 'border-[#D4FF00] bg-[#D4FF00]'
                    : 'border-white/15 bg-[#0A0C0B]'
                }`}
                aria-label="Aktifkan Market Corners"
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full transition ${
                    includeCorners
                      ? 'translate-x-5.5 bg-[#0A0C0B]'
                      : 'translate-x-1 bg-zinc-400'
                  }`}
                />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 5. CTA Full-Width Pill Volt Acid Lime */}
      <button
        type="button"
        onClick={onGenerate}
        disabled={isGenerating}
        className="group flex w-full items-center justify-between rounded-full bg-[#D4FF00] py-2.5 pl-6 pr-2.5 text-[#0A0C0B] transition hover:bg-[#e1ff4d] active:scale-[0.995] disabled:cursor-not-allowed disabled:opacity-75"
      >
        <span className="font-display text-lg font-black uppercase tracking-wide sm:text-xl">
          {isGenerating
            ? 'MERISET CEDERA, LINEUP & XG VIA WEB...'
            : 'GENERATE AI PARLAY'}
        </span>

        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#0A0C0B] text-[#D4FF00] transition-transform group-hover:translate-x-0.5">
          {isGenerating ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <ArrowRight className="h-4 w-4 stroke-[2.5]" />
          )}
        </span>
      </button>
    </div>
  );
}
