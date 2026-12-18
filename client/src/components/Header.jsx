import { ArrowUpRight, Cpu, RotateCcw, Trophy } from 'lucide-react';

const REAL_TICKER_TEXT =
  'PREMIER LEAGUE ✦ CHAMPIONS LEAGUE ✦ LA LIGA ✦ SERIE A ✦ BUNDESLIGA ✦ 5-PILLAR AI ANALYSIS ✦ SCREENSHOT ODDS SCANNER';

const FC26_TICKER_TEXT =
  'EA FC 26 CPU VS CPU ✦ CLUB & LEAGUE SIM ✦ MULTI-SCREENSHOT OCR ✦ AUTO-MERGE H2H & LAST 5 ✦ TAVILY IN-GAME RATINGS ✦ RNG PENALTY VALUE';

export default function Header({
  appMode = 'real',
  onChangeAppMode,
  selectedLeaguesCount,
  totalLeaguesCount,
  totalPoolCount,
  fc26MatchesCount = 0,
  activeLegsCount,
  onResetNewTicket,
}) {
  const isFc26 = appMode === 'fc26';
  const tickerText = isFc26 ? FC26_TICKER_TEXT : REAL_TICKER_TEXT;

  return (
    <>
      {/* Top Navbar (Sticky) */}
      <nav className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#0A0C0B]/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6">
          {/* Brand + Active Engine Badge */}
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-4">
            <div className="flex items-center gap-2.5">
              <div
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[#0A0C0B] transition ${
                  isFc26
                    ? 'bg-gradient-to-br from-[#00F0FF] to-[#8B5CF6]'
                    : 'bg-[#D4FF00]'
                }`}
              >
                <span className="font-display text-lg font-black leading-none tracking-tighter">
                  PX
                </span>
              </div>
              <div className="flex items-baseline gap-2">
                <span className="font-display text-xl font-black uppercase tracking-tight text-white sm:text-2xl">
                  PARLAY
                  <span className={isFc26 ? 'text-[#00F0FF]' : 'text-[#D4FF00]'}>
                    X
                  </span>
                </span>
                <span className="hidden font-mono text-[10px] uppercase tracking-widest text-zinc-500 xl:inline">
                  AI Parlay Builder
                </span>
              </div>
            </div>

            <div className="hidden items-center gap-2 rounded-full border border-white/10 bg-[#131614] px-2.5 py-1 sm:inline-flex">
              <span className="relative flex h-2 w-2">
                <span
                  className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 ${
                    isFc26 ? 'bg-[#00F0FF]' : 'bg-[#D4FF00]'
                  }`}
                />
                <span
                  className={`relative inline-flex h-2 w-2 rounded-full ${
                    isFc26
                      ? 'bg-[#00F0FF] shadow-[0_0_8px_#00F0FF]'
                      : 'bg-[#D4FF00] shadow-[0_0_8px_#D4FF00]'
                  }`}
                />
              </span>
              <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-200">
                {isFc26 ? 'FC 26 CPU ENGINE' : 'REAL FOOTBALL ENGINE'}
              </span>
            </div>
          </div>

          {/* Top-Level Mode Switcher (Desktop/Tablet) */}
          <div
            role="tablist"
            aria-label="Pilih Mode Aplikasi"
            className="hidden items-center gap-1 rounded-full border border-white/10 bg-[#131614] p-1 md:inline-flex"
          >
            <button
              type="button"
              role="tab"
              aria-selected={!isFc26}
              onClick={() => onChangeAppMode?.('real')}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-mono text-[11px] font-bold uppercase tracking-wider transition ${
                !isFc26
                  ? 'bg-[#D4FF00] text-[#0A0C0B]'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Trophy className="h-3.5 w-3.5" />
              <span>REAL FOOTBALL</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={isFc26}
              onClick={() => onChangeAppMode?.('fc26')}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-mono text-[11px] font-bold uppercase tracking-wider transition ${
                isFc26
                  ? 'bg-gradient-to-r from-[#00F0FF] to-[#8B5CF6] text-[#0A0C0B] shadow-[0_0_16px_rgba(0,240,255,0.28)]'
                  : 'text-zinc-400 hover:text-[#00F0FF]'
              }`}
            >
              <Cpu className="h-3.5 w-3.5" />
              <span>FC 26 SIM</span>
            </button>
          </div>

          {/* Shortcut Reset / New Ticket */}
          <div className="flex shrink-0 items-center gap-2.5">
            <span className="hidden font-mono text-[11px] tabular-nums text-zinc-400 lg:inline">
              SLIP:{' '}
              <strong className="text-white">
                {String(activeLegsCount).padStart(2, '0')}
              </strong>{' '}
              LEG
            </span>

            <button
              type="button"
              onClick={onResetNewTicket}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[#0A0C0B] transition active:scale-[0.98] ${
                isFc26
                  ? 'bg-[#00F0FF] hover:bg-[#5ef4ff]'
                  : 'bg-[#D4FF00] hover:bg-[#e1ff4d]'
              }`}
            >
              <RotateCcw className="h-3 w-3 stroke-[2.5]" />
              <span className="hidden sm:inline">Reset / New Ticket</span>
              <span className="sm:hidden">New Ticket</span>
              <span
                className={`hidden h-4 w-4 items-center justify-center rounded-full bg-[#0A0C0B] sm:inline-flex ${
                  isFc26 ? 'text-[#00F0FF]' : 'text-[#D4FF00]'
                }`}
              >
                <ArrowUpRight className="h-2.5 w-2.5" />
              </span>
            </button>
          </div>
        </div>

        {/* Mobile Top-Level Mode Switcher */}
        <div className="border-t border-white/[0.06] bg-[#0A0C0B]/95 px-4 py-2 md:hidden">
          <div
            role="tablist"
            aria-label="Pilih Mode Aplikasi Mobile"
            className="grid grid-cols-2 gap-1 rounded-full border border-white/10 bg-[#131614] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={!isFc26}
              onClick={() => onChangeAppMode?.('real')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-full px-3 py-1.5 font-mono text-[11px] font-bold uppercase tracking-wider transition ${
                !isFc26
                  ? 'bg-[#D4FF00] text-[#0A0C0B]'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Trophy className="h-3 w-3" />
              <span>REAL FOOTBALL</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={isFc26}
              onClick={() => onChangeAppMode?.('fc26')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-full px-3 py-1.5 font-mono text-[11px] font-bold uppercase tracking-wider transition ${
                isFc26
                  ? 'bg-gradient-to-r from-[#00F0FF] to-[#8B5CF6] text-[#0A0C0B]'
                  : 'text-zinc-400 hover:text-[#00F0FF]'
              }`}
            >
              <Cpu className="h-3 w-3" />
              <span>FC 26 SIM</span>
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
              <span
                className={`font-mono text-[11px] font-semibold uppercase tracking-[0.2em] ${
                  isFc26 ? 'text-[#00F0FF]' : 'text-[#D4FF00]'
                }`}
              >
                {isFc26 ? '01 — FC 26 CPU ENGINE' : '01 — AI PARLAY ENGINE'}
              </span>
              <span className="h-px w-10 bg-white/20" />
              <span className="hidden font-mono text-[10px] uppercase tracking-widest text-zinc-500 sm:inline">
                {isFc26 ? 'CPU VS CPU SIMULATION' : 'BROADCAST ANALYTICS'}
              </span>
            </div>

            {isFc26 ? (
              <h1 className="font-display text-3xl font-black uppercase leading-[0.92] tracking-tight sm:text-4xl lg:text-[44px]">
                <span className="text-white">SIMULATE SHARP. </span>
                <span className="bg-gradient-to-r from-[#00F0FF] to-[#A855F7] bg-clip-text text-transparent">
                  BET SMARTER.
                </span>
                <span className="mt-1 block text-2xl sm:text-3xl lg:text-[34px] text-stroke-cyan">
                  CPU VS CPU.
                </span>
              </h1>
            ) : (
              <h1 className="font-display text-3xl font-black uppercase leading-[0.92] tracking-tight sm:text-4xl lg:text-[44px]">
                <span className="text-white">ANALYZE SHARP. </span>
                <span className="text-[#D4FF00]">BUILD SMARTER.</span>
                <span className="mt-1 block text-2xl sm:text-3xl lg:text-[34px] text-stroke-white">
                  NO GUESSWORK.
                </span>
              </h1>
            )}
          </div>

          {/* Right: Mini Scoreboard Telemetry Card */}
          {isFc26 ? (
            <div className="grid grid-cols-3 divide-x divide-white/[0.08] rounded-2xl border border-[#00F0FF]/20 bg-[#131614] md:min-w-[380px]">
              <div className="px-3.5 py-2.5 sm:px-4">
                <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                  Laga Input
                </div>
                <div className="mt-0.5 flex items-baseline gap-1 font-mono text-base font-bold tabular-nums text-white sm:text-lg">
                  <span>{String(fc26MatchesCount).padStart(2, '0')}</span>
                  <span className="text-xs font-medium text-zinc-500">
                    /08 MAX
                  </span>
                </div>
                <div className="font-mono text-[10px] text-[#00F0FF]">
                  EA FC 26
                </div>
              </div>

              <div className="px-3.5 py-2.5 sm:px-4">
                <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                  Mode Analisis
                </div>
                <div className="mt-0.5 font-display text-lg font-extrabold uppercase tracking-tight text-[#00F0FF] sm:text-xl">
                  FC26 5-PILLAR
                </div>
                <div className="font-mono text-[10px] text-zinc-400">
                  OVR • H2H • RNG
                </div>
              </div>

              <div className="px-3.5 py-2.5 sm:px-4">
                <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                  Tipe Engine
                </div>
                <div className="mt-0.5 font-mono text-base font-bold tabular-nums text-white sm:text-lg">
                  CPU SIM
                </div>
                <div className="font-mono text-[10px] text-[#A855F7]">
                  CLUB & LEAGUE
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-3 divide-x divide-white/[0.08] rounded-2xl border border-white/[0.08] bg-[#131614] md:min-w-[380px]">
              <div className="px-3.5 py-2.5 sm:px-4">
                <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                  Liga Aktif
                </div>
                <div className="mt-0.5 flex items-baseline gap-1 font-mono text-base font-bold tabular-nums text-white sm:text-lg">
                  <span>
                    {String(selectedLeaguesCount || totalLeaguesCount).padStart(
                      2,
                      '0'
                    )}
                  </span>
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
          )}
        </div>

        {/* Broadcast Ticker Strip */}
        <div
          className={`overflow-hidden border-t py-1.5 text-[#0A0C0B] ${
            isFc26
              ? 'border-[#00F0FF]/40 bg-gradient-to-r from-[#00F0FF] via-[#38BDF8] to-[#A855F7]'
              : 'border-[#D4FF00]/40 bg-[#D4FF00]'
          }`}
        >
          <div className="animate-ticker-marquee">
            {[0, 1, 2, 3].map((idx) => (
              <span
                key={idx}
                className="mr-8 whitespace-nowrap font-display text-xs font-extrabold uppercase tracking-[0.14em] sm:text-[13px]"
              >
                {tickerText}
              </span>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
