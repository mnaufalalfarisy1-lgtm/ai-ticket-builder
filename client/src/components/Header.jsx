import { ArrowUpRight, RotateCcw } from 'lucide-react';

const TICKER_TEXT =
  'PREMIER LEAGUE ✦ CHAMPIONS LEAGUE ✦ LA LIGA ✦ SERIE A ✦ BUNDESLIGA ✦ 5-PILLAR AI ANALYSIS ✦ SCREENSHOT ODDS SCANNER';

export default function Header({
  selectedLeaguesCount,
  totalLeaguesCount,
  totalPoolCount,
  activeLegsCount,
  serverStatus = 'waking',
  onWakeServer,
  onResetNewTicket,
}) {
  const isServerReady = serverStatus === 'ready';

  return (
    <>
      {/* Top Navbar (Sticky) */}
      <nav className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#0A0C0B]/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6">
          {/* Brand + Engine Status */}
          <div className="flex items-center gap-3 sm:gap-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-md bg-[#D4FF00] text-[#0A0C0B]">
                <span className="font-display text-lg font-black leading-none tracking-tighter">
                  PX
                </span>
              </div>
              <div className="flex items-baseline gap-2">
                <span className="font-display text-xl font-black uppercase tracking-tight text-white sm:text-2xl">
                  PARLAY<span className="text-[#D4FF00]">X</span>
                </span>
                <span className="hidden font-mono text-[10px] uppercase tracking-widest text-zinc-500 md:inline">
                  AI Parlay Builder
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={onWakeServer}
              title={
                isServerReady
                  ? 'Backend engine aktif dan siap digunakan'
                  : 'Membangunkan server Render (~30-50 detik)... Klik untuk cek ulang'
              }
              className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-[#131614] px-2.5 py-1 transition hover:border-white/25"
            >
              <span className="relative flex h-2 w-2">
                <span
                  className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 ${
                    isServerReady ? 'bg-emerald-400' : 'bg-amber-400'
                  }`}
                />
                <span
                  className={`relative inline-flex h-2 w-2 rounded-full ${
                    isServerReady
                      ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]'
                      : 'bg-amber-400 shadow-[0_0_8px_#fbbf24]'
                  }`}
                />
              </span>
              <span
                className={`font-mono text-[10px] font-semibold uppercase tracking-wider ${
                  isServerReady ? 'text-emerald-300' : 'text-amber-300'
                }`}
              >
                {isServerReady ? 'ENGINE READY' : 'WAKING SERVER...'}
              </span>
            </button>
          </div>

          {/* Shortcut Reset / New Ticket */}
          <div className="flex items-center gap-2.5">
            <span className="hidden font-mono text-[11px] tabular-nums text-zinc-400 md:inline">
              SLIP: <strong className="text-white">{String(activeLegsCount).padStart(2, '0')}</strong> LEG
            </span>

            <button
              type="button"
              onClick={onResetNewTicket}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#D4FF00] px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[#0A0C0B] transition hover:bg-[#e1ff4d] active:scale-[0.98]"
            >
              <RotateCcw className="h-3 w-3 stroke-[2.5]" />
              <span className="hidden xs:inline sm:inline">Reset / New Ticket</span>
              <span className="sm:hidden">New Ticket</span>
              <span className="hidden h-4 w-4 items-center justify-center rounded-full bg-[#0A0C0B] text-[#D4FF00] sm:inline-flex">
                <ArrowUpRight className="h-2.5 w-2.5" />
              </span>
            </button>
          </div>
        </div>
      </nav>

      {/* Compact Editorial Header */}
      <section className="relative border-b border-white/[0.08]">
        <div className="mx-auto flex max-w-[1440px] flex-col justify-between gap-4 px-4 py-4 sm:px-6 md:flex-row md:items-end md:py-5">
          {/* Left: Micro label + Punchy 2-line Display Headline + Hollow Sub-text */}
          <div>
            <div className="mb-2 flex items-center gap-2.5">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-[#D4FF00]">
                01 — AI PARLAY ENGINE
              </span>
              <span className="h-px w-10 bg-white/20" />
              <span className="hidden font-mono text-[10px] uppercase tracking-widest text-zinc-500 sm:inline">
                BROADCAST ANALYTICS
              </span>
            </div>

            <h1 className="font-display text-3xl font-black uppercase leading-[0.92] tracking-tight sm:text-4xl lg:text-[44px]">
              <span className="text-white">ANALYZE SHARP. </span>
              <span className="text-[#D4FF00]">BUILD SMARTER.</span>
              <span className="mt-1 block text-2xl sm:text-3xl lg:text-[34px] text-stroke-white">
                NO GUESSWORK.
              </span>
            </h1>
          </div>

          {/* Right: Mini Scoreboard Telemetry Card */}
          <div className="grid grid-cols-3 divide-x divide-white/[0.08] rounded-2xl border border-white/[0.08] bg-[#131614] md:min-w-[380px]">
            <div className="px-3.5 py-2.5 sm:px-4">
              <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                Liga Aktif
              </div>
              <div className="mt-0.5 flex items-baseline gap-1 font-mono text-base font-bold tabular-nums text-white sm:text-lg">
                <span>{String(selectedLeaguesCount || totalLeaguesCount).padStart(2, '0')}</span>
                <span className="text-xs font-medium text-zinc-500">
                  /{String(totalLeaguesCount).padStart(2, '0')}
                </span>
              </div>
              <div className="font-mono text-[10px] tabular-nums text-[#D4FF00]">
                {totalPoolCount > 0 ? `${totalPoolCount} LAGA` : 'THE ODDS API'}
              </div>
            </div>

            <div className="px-3.5 py-2.5 sm:px-4">
              <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                Mode Analisis
              </div>
              <div className="mt-0.5 font-display text-lg font-extrabold uppercase tracking-tight text-[#D4FF00] sm:text-xl">
                5-PILLAR AI
              </div>
              <div className="font-mono text-[10px] text-zinc-400">
                xG • EV • TAKTIK
              </div>
            </div>

            <div className="px-3.5 py-2.5 sm:px-4">
              <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                Zona Waktu
              </div>
              <div className="mt-0.5 font-mono text-base font-bold tabular-nums text-white sm:text-lg">
                WIB
              </div>
              <div className="font-mono text-[10px] tabular-nums text-[#FF5A1F]">
                UTC+07:00
              </div>
            </div>
          </div>
        </div>

        {/* Acid-Lime Ticker Strip */}
        <div className="overflow-hidden border-t border-[#D4FF00]/40 bg-[#D4FF00] py-1.5 text-[#0A0C0B]">
          <div className="animate-ticker-marquee">
            {[0, 1, 2, 3].map((idx) => (
              <span
                key={idx}
                className="mr-8 whitespace-nowrap font-display text-xs font-extrabold uppercase tracking-[0.14em] sm:text-[13px]"
              >
                {TICKER_TEXT}
              </span>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
