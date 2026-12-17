import { useEffect, useRef, useState } from 'react';
import { Activity, Database, Radio, ShieldCheck, X } from 'lucide-react';

export default function Header({ totalPoolCount, activeLegsCount, onResetAll }) {
  const [statusOpen, setStatusOpen] = useState(false);
  const popoverRef = useRef(null);

  useEffect(() => {
    if (!statusOpen) return undefined;
    const handleClickOutside = (event) => {
      if (popoverRef.current && !popoverRef.current.contains(event.target)) {
        setStatusOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [statusOpen]);

  return (
    <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-[#09090B]/90 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between px-4 sm:px-6">
        {/* Brand + Real Football Mode Badge */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-800 bg-[#121215]">
              <Activity className="h-4 w-4 text-emerald-400" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-sm font-semibold tracking-tight text-zinc-100 sm:text-base">
                AI Parlay Builder
              </span>
              <span className="hidden text-[11px] font-mono text-zinc-500 sm:inline">
                v1.0
              </span>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-400">
            <Radio className="h-3 w-3 animate-pulse" />
            <span className="hidden xs:inline sm:inline">Real Football Mode</span>
            <span className="sm:hidden">Football</span>
          </span>
        </div>

        {/* Status Indikator Dummy / Demo */}
        <div className="relative" ref={popoverRef}>
          <button
            type="button"
            onClick={() => setStatusOpen((prev) => !prev)}
            className="inline-flex items-center gap-2 rounded-lg border border-zinc-800/90 bg-[#121215] px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-zinc-700 hover:text-zinc-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-500"
            aria-expanded={statusOpen}
            aria-label="Status mode demo"
          >
            <span className="h-2 w-2 rounded-full bg-amber-400" />
            <span className="hidden sm:inline">Demo Mode • Mock Data</span>
            <span className="sm:hidden">Demo</span>
            <Database className="h-3.5 w-3.5 text-zinc-500" />
          </button>

          {statusOpen && (
            <div className="absolute right-0 mt-2 w-72 rounded-xl border border-zinc-800 bg-[#121215] p-3.5 text-xs text-zinc-300">
              <div className="mb-2.5 flex items-center justify-between border-b border-zinc-800/80 pb-2">
                <div className="flex items-center gap-1.5 font-medium text-zinc-100">
                  <ShieldCheck className="h-3.5 w-3.5 text-amber-400" />
                  <span>Status Engine Simulasi</span>
                </div>
                <button
                  type="button"
                  onClick={() => setStatusOpen(false)}
                  className="rounded p-0.5 text-zinc-500 transition hover:bg-zinc-800 hover:text-zinc-200"
                  aria-label="Tutup status"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              <dl className="space-y-2">
                <div className="flex items-center justify-between">
                  <dt className="text-zinc-500">Sumber Data</dt>
                  <dd className="font-mono text-[11px] text-zinc-200">
                    src/data/mockData.js
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-zinc-500">Pool Pertandingan</dt>
                  <dd className="font-mono tabular-nums text-zinc-200">
                    {totalPoolCount} laga / 6 liga
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-zinc-500">Leg Aktif di Slip</dt>
                  <dd className="font-mono tabular-nums text-emerald-400">
                    {activeLegsCount} leg
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-zinc-500">Integrasi Backend</dt>
                  <dd className="rounded bg-zinc-800/90 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
                    Express API Ready
                  </dd>
                </div>
              </dl>

              {onResetAll && (
                <button
                  type="button"
                  onClick={() => {
                    onResetAll();
                    setStatusOpen(false);
                  }}
                  className="mt-3 w-full rounded-lg border border-zinc-800 bg-zinc-900/90 py-1.5 text-center text-[11px] font-medium text-zinc-300 transition hover:border-zinc-700 hover:bg-zinc-800 hover:text-zinc-100"
                >
                  Reset Tiket ke Awal
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
