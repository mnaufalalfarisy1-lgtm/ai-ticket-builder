import {
  AlertCircle,
  ArrowRight,
  Calendar,
  CalendarSearch,
  Check,
  Clock,
  Database,
  Layers,
  Loader2,
  Shield,
  TrendingUp,
  X,
  Zap,
} from 'lucide-react';
import { LEAGUES, MARKET_OPTIONS, RISK_PROFILES } from '../data/mockData';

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

function getOffsetDateString(daysOffset) {
  const date = new Date();
  date.setDate(date.getDate() + daysOffset);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getNextWeekendDateString() {
  const date = new Date();
  const day = date.getDay();
  const daysUntilSaturday = (6 - day + 7) % 7 || 7;
  date.setDate(date.getDate() + daysUntilSaturday);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${d}`;
}

function formatDatePillLabel(isoDate) {
  const parsed = new Date(`${isoDate}T00:00:00+07:00`);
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
    matchDate,
    leagueMode,
    selectedLeagues,
    riskProfile,
    legCount,
    preferredMarkets,
  } = config;

  const todayStr = getOffsetDateString(0);
  const tomorrowStr = getOffsetDateString(1);
  const weekendStr = getNextWeekendDateString();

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
    const exists = preferredMarkets.includes(market);
    const next = exists
      ? preferredMarkets.filter((m) => m !== market)
      : [...preferredMarkets, market];
    onChangeConfig({ ...config, preferredMarkets: next });
  };

  const legNumbers = [3, 4, 5, 6, 7, 8, 9, 10];
  const hasEmptyNotice =
    Array.isArray(emptyScheduleDates) && emptyScheduleDates.length >= 0 && autoError?.isNoMatch;

  return (
    <div className="space-y-4">
      {/* Subtle Remaining Quota & Live Schedule Indicator */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
          REAL SCHEDULE & ODDS • CACHE 60 MENIT AKTIF
        </span>
        {remainingQuota !== null && remainingQuota !== undefined && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-[#131614] px-2.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-zinc-300">
            <Database className="h-3 w-3 text-[#D4FF00]" />
            Odds API Quota:{' '}
            <strong className="text-[#D4FF00]">{remainingQuota}</strong> req
          </span>
        )}
      </div>

      {/* 1. Tanggal Pertandingan (WIB) */}
      <section className="rounded-2xl border border-white/[0.08] bg-[#131614] p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-[#D4FF00]" />
            <h2 className="font-display text-lg font-extrabold uppercase tracking-tight text-white">
              Jadwal Pertandingan
            </h2>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-[#181C19] px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-300">
            <Clock className="h-3 w-3 text-[#D4FF00]" />
            WIB (UTC+7)
          </span>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="flex-1">
            <input
              type="date"
              value={matchDate}
              onChange={(e) =>
                onChangeConfig({ ...config, matchDate: e.target.value })
              }
              className="w-full rounded-xl border border-white/[0.08] bg-[#181C19] px-3.5 py-2.5 font-mono text-sm font-semibold tabular-nums text-white outline-none transition focus:border-[#D4FF00]"
              aria-label="Pilih tanggal pertandingan"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { label: 'Hari Ini', value: todayStr },
              { label: 'Besok', value: tomorrowStr },
              { label: 'Akhir Pekan', value: weekendStr },
            ].map((preset) => {
              const active = matchDate === preset.value;
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() =>
                    onChangeConfig({ ...config, matchDate: preset.value })
                  }
                  className={`rounded-full border px-3 py-2 font-mono text-[11px] font-semibold uppercase tracking-wider transition ${
                    active
                      ? 'border-[#D4FF00] bg-[#D4FF00]/10 text-[#D4FF00]'
                      : 'border-white/[0.08] bg-[#181C19] text-zinc-400 hover:border-white/20 hover:text-white'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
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

        {/* Tombol Sekunder: Cek Jadwal Tersedia (Hemat Kuota) */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] pt-3.5">
          <span className="text-[11px] text-zinc-400">
            Ingin intip laga & odds pasar real sebelum generate tiket?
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
                      `Tidak ada pertandingan pada ${matchDate} WIB untuk liga yang dipilih.`}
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

        {/* Error API Umum (Selain Empty Schedule) */}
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
                Jadwal Ditemukan • {matchDate} WIB ({previewMatches.length} Laga)
              </span>
              <span className="font-mono text-[10px] text-zinc-500">
                1X2 & O/U
              </span>
            </div>
            <div className="max-h-52 space-y-1.5 overflow-y-auto pr-1">
              {previewMatches.map((m) => (
                <div
                  key={m.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/[0.06] bg-[#181C19] px-2.5 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 font-mono text-[10px] text-zinc-400">
                      <span className="font-display text-[11px] font-bold uppercase text-zinc-300">
                        {m.league}
                      </span>
                      <span>•</span>
                      <span className="tabular-nums text-[#D4FF00]">
                        {m.kickoffWib}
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

                  <div className="flex shrink-0 items-center gap-1.5 font-mono text-[10px] tabular-nums">
                    {m.odds?.h2h && (
                      <span className="rounded border border-white/10 bg-[#0A0C0B] px-2 py-1 text-zinc-200">
                        1:{m.odds.h2h.home ?? '-'} X:{m.odds.h2h.draw ?? '-'} 2:
                        {m.odds.h2h.away ?? '-'}
                      </span>
                    )}
                    {m.odds?.totals && (
                      <span className="rounded border border-[#D4FF00]/30 bg-[#D4FF00]/10 px-2 py-1 text-[#D4FF00]">
                        O{m.odds.totals.point}:{m.odds.totals.over ?? '-'}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* 3. Kartu Profil Risiko (Athletic Stat Card 01 / 02 / 03) */}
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

      {/* 4. Jumlah Leg (3-10) & Filter Market */}
      <section className="rounded-2xl border border-white/[0.08] bg-[#131614] p-4 sm:p-5">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {/* Slider Jumlah Leg */}
          <div>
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

          {/* Filter Market */}
          <div>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-base font-extrabold uppercase tracking-tight text-white">
                Filter Market
              </h2>
              <button
                type="button"
                onClick={() =>
                  onChangeConfig({ ...config, preferredMarkets: [] })
                }
                className="font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-400 transition hover:text-[#D4FF00]"
              >
                {preferredMarkets.length === 0 ? 'ALL ACTIVE' : 'RESET FILTER'}
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              {MARKET_OPTIONS.map((market) => {
                const active = preferredMarkets.includes(market);
                return (
                  <button
                    key={market}
                    type="button"
                    onClick={() => handleToggleMarket(market)}
                    className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                      active
                        ? 'border-[#D4FF00] bg-[#D4FF00]/10 text-[#D4FF00]'
                        : 'border-white/[0.08] bg-[#181C19] text-zinc-300 hover:border-white/20 hover:text-white'
                    }`}
                  >
                    {market}
                  </button>
                );
              })}
            </div>

            <p className="mt-2.5 text-[11px] text-zinc-400">
              {preferredMarkets.length === 0
                ? 'Seluruh market diaktifkan untuk mencari +EV optimal.'
                : `Prioritas market: ${preferredMarkets.join(' • ')}`}
            </p>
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
