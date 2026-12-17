import { Calendar, Check, Clock, Layers, Loader2, Shield, Sparkles, TrendingUp, Zap } from 'lucide-react';
import { LEAGUES, MARKET_OPTIONS, RISK_PROFILES } from '../data/mockData';

const PROFILE_ICONS = {
  safe: Shield,
  balanced: TrendingUp,
  longshot: Zap,
};

const PROFILE_ACCENT_STYLES = {
  safe: {
    activeCard: 'border-emerald-500/60 bg-emerald-500/10',
    badge: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
    icon: 'text-emerald-400',
    dot: 'bg-emerald-400',
  },
  balanced: {
    activeCard: 'border-amber-500/60 bg-amber-500/10',
    badge: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
    icon: 'text-amber-400',
    dot: 'bg-amber-400',
  },
  longshot: {
    activeCard: 'border-rose-500/60 bg-rose-500/10',
    badge: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
    icon: 'text-rose-400',
    dot: 'bg-rose-400',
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

export default function AutoModePanel({
  config,
  onChangeConfig,
  onGenerate,
  isGenerating,
  availableMatchesCount,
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
    if (exists && selectedLeagues.length === 1) {
      // Pertahankan minimal 1 liga tetap aktif di mode Mix
      return;
    }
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

  return (
    <div className="space-y-6">
      {/* 1. Tanggal Pertandingan (WIB) */}
      <section className="rounded-xl border border-zinc-800/80 bg-[#121215] p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-zinc-400" />
            <h2 className="text-sm font-semibold text-zinc-100">
              Tanggal Pertandingan
            </h2>
          </div>
          <span className="inline-flex items-center gap-1 rounded-md border border-zinc-800 bg-zinc-950 px-2 py-0.5 font-mono text-[11px] text-zinc-400">
            <Clock className="h-3 w-3 text-emerald-400" />
            Zona Waktu WIB (UTC+7)
          </span>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <input
              type="date"
              value={matchDate}
              onChange={(e) =>
                onChangeConfig({ ...config, matchDate: e.target.value })
              }
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 font-mono text-sm tabular-nums text-zinc-100 outline-none transition focus:border-zinc-600"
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
                  className={`rounded-lg border px-2.5 py-2 text-xs font-medium transition ${
                    active
                      ? 'border-zinc-300/30 bg-zinc-800 text-zinc-100'
                      : 'border-zinc-800/90 bg-zinc-950/70 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 2. Pilihan Liga (Single Liga vs Mix Liga) */}
      <section className="rounded-xl border border-zinc-800/80 bg-[#121215] p-4 sm:p-5">
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-zinc-100">
              Cakupan Liga
            </h2>
            <p className="mt-0.5 text-xs text-zinc-500">
              <span className="font-mono tabular-nums text-zinc-300">
                {availableMatchesCount}
              </span>{' '}
              laga terindeks sesuai filter liga saat ini.
            </p>
          </div>

          <div className="flex items-center gap-2">
            {leagueMode === 'mix' && (
              <button
                type="button"
                onClick={handleSelectAllLeagues}
                className="rounded-md px-2 py-1 text-[11px] font-medium text-zinc-400 transition hover:bg-zinc-800 hover:text-zinc-200"
              >
                Pilih Semua
              </button>
            )}
            <div className="inline-flex rounded-lg border border-zinc-800 bg-zinc-950 p-0.5">
              {[
                { id: 'single', label: 'Single Liga' },
                { id: 'mix', label: 'Mix Liga' },
              ].map((item) => {
                const active = leagueMode === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleLeagueModeChange(item.id)}
                    className={`rounded-md px-3 py-1 text-xs font-medium transition ${
                      active
                        ? 'bg-zinc-100 text-zinc-950'
                        : 'text-zinc-400 hover:text-zinc-200'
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
                className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition ${
                  isSelected
                    ? 'border-zinc-300/35 bg-zinc-800 text-zinc-100'
                    : 'border-zinc-800/90 bg-zinc-950/60 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                }`}
              >
                <span
                  className={`flex h-4 w-4 items-center justify-center rounded border text-[10px] ${
                    isSelected
                      ? 'border-emerald-500/60 bg-emerald-500/20 text-emerald-400'
                      : 'border-zinc-700 bg-zinc-900 text-transparent'
                  }`}
                >
                  <Check className="h-2.5 w-2.5" />
                </span>
                <span>{league.name}</span>
                <span className="font-mono text-[10px] text-zinc-500">
                  {league.code}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. Selector Profil Risiko */}
      <section className="rounded-xl border border-zinc-800/80 bg-[#121215] p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-zinc-100">Profil Risiko</h2>
          <span className="text-[11px] text-zinc-500">
            Menentukan target perkalian & toleransi varians
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {RISK_PROFILES.map((profile) => {
            const active = riskProfile === profile.id;
            const styles = PROFILE_ACCENT_STYLES[profile.id];
            const Icon = PROFILE_ICONS[profile.id];

            return (
              <button
                key={profile.id}
                type="button"
                onClick={() =>
                  onChangeConfig({ ...config, riskProfile: profile.id })
                }
                className={`group flex flex-col items-start rounded-xl border p-3.5 text-left transition ${
                  active
                    ? styles.activeCard
                    : 'border-zinc-800/80 bg-zinc-950/60 hover:border-zinc-700 hover:bg-zinc-900/60'
                }`}
              >
                <div className="mb-2 flex w-full items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Icon
                      className={`h-4 w-4 ${
                        active ? styles.icon : 'text-zinc-500 group-hover:text-zinc-300'
                      }`}
                    />
                    <span className="text-xs font-semibold text-zinc-100">
                      {profile.label}
                    </span>
                  </div>
                  <span
                    className={`rounded-md border px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums ${
                      active
                        ? styles.badge
                        : 'border-zinc-800 bg-zinc-900 text-zinc-400'
                    }`}
                  >
                    {profile.rangeLabel}
                  </span>
                </div>
                <p className="text-[11px] leading-relaxed text-zinc-400">
                  {profile.description}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* 4. Jumlah Leg & Filter Market Favorit */}
      <section className="rounded-xl border border-zinc-800/80 bg-[#121215] p-4 sm:p-5">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {/* Jumlah Leg Slider */}
          <div>
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-zinc-400" />
                <h2 className="text-sm font-semibold text-zinc-100">
                  Jumlah Leg
                </h2>
              </div>
              <span className="rounded-md border border-zinc-800 bg-zinc-950 px-2.5 py-0.5 font-mono text-xs font-semibold tabular-nums text-emerald-400">
                {legCount} Leg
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
              className="mb-3 h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-zinc-800 accent-emerald-500"
              aria-label="Slider jumlah leg"
            />

            <div className="grid grid-cols-8 gap-1">
              {legNumbers.map((num) => {
                const active = legCount === num;
                return (
                  <button
                    key={num}
                    type="button"
                    onClick={() => onChangeConfig({ ...config, legCount: num })}
                    className={`rounded-md border py-1 font-mono text-xs tabular-nums transition ${
                      active
                        ? 'border-emerald-500/50 bg-emerald-500/15 font-semibold text-emerald-300'
                        : 'border-zinc-800/80 bg-zinc-950/60 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                    }`}
                  >
                    {num}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Filter Market Favorit */}
          <div>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-zinc-100">
                Filter Market Favorit
              </h2>
              <button
                type="button"
                onClick={() =>
                  onChangeConfig({ ...config, preferredMarkets: [] })
                }
                className="text-[11px] font-medium text-zinc-500 transition hover:text-zinc-300"
              >
                {preferredMarkets.length === 0 ? 'Semua Aktif' : 'Reset ke Semua'}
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
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                      active
                        ? 'border-zinc-300/35 bg-zinc-800 text-zinc-100'
                        : 'border-zinc-800/90 bg-zinc-950/60 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                    }`}
                  >
                    {market}
                  </button>
                );
              })}
            </div>

            <p className="mt-2.5 text-[11px] text-zinc-500">
              {preferredMarkets.length === 0
                ? 'Semua tipe market diizinkan untuk memaksimalkan Expected Value.'
                : `Memprioritaskan ${preferredMarkets.join(', ')} saat menyusun tiket.`}
            </p>
          </div>
        </div>
      </section>

      {/* 5. CTA Generate Tiket AI */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-zinc-500">
          Model akan menyusun{' '}
          <span className="font-mono tabular-nums text-zinc-300">{legCount} leg</span>{' '}
          terbaik berdasarkan xG, kondisi skuad, dan margin odds.
        </p>

        <button
          type="button"
          onClick={onGenerate}
          disabled={isGenerating}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-zinc-100 px-5 py-3 text-sm font-semibold text-zinc-950 transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-70 sm:w-auto"
        >
          {isGenerating ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Menganalisis Laga & Odds...</span>
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" />
              <span>Generate Tiket AI</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
