import { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  CheckCircle2,
  SlidersHorizontal,
  UploadCloud,
} from 'lucide-react';
import Header from './components/Header';
import AutoModePanel from './components/AutoModePanel';
import ManualModePanel from './components/ManualModePanel';
import BetSlip from './components/BetSlip';
import {
  generateAutoParlayTicket,
  LEAGUES,
  MATCH_POOL,
  RISK_PROFILES,
} from './data/mockData';
import { analyzeManualWithBackend, swapLegWithBackend } from './services/api';

function getTodayDateString() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatRupiahPlain(amount) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}

export default function App() {
  const [activeTab, setActiveTab] = useState('auto');

  const [autoConfig, setAutoConfig] = useState({
    matchDate: getTodayDateString(),
    leagueMode: 'mix',
    selectedLeagues: ['premier-league', 'la-liga', 'serie-a'],
    riskProfile: 'balanced',
    legCount: 5,
    preferredMarkets: [],
  });

  const [slipLegs, setSlipLegs] = useState(() => {
    const initial = generateAutoParlayTicket({
      selectedLeagues: ['premier-league', 'la-liga', 'serie-a'],
      riskProfile: 'balanced',
      legCount: 5,
      preferredMarkets: [],
      seedOffset: 0,
    });
    return initial.legs;
  });

  const [slipRiskProfile, setSlipRiskProfile] = useState('balanced');
  const [stake, setStake] = useState(20000);
  const [isGeneratingAuto, setIsGeneratingAuto] = useState(false);
  const [isBuildingManual, setIsBuildingManual] = useState(false);
  const [manualBuildError, setManualBuildError] = useState('');
  const [swappingLegId, setSwappingLegId] = useState(null);
  const [generationCount, setGenerationCount] = useState(1);
  const [toast, setToast] = useState(null);

  const toastTimerRef = useRef(null);

  const showToast = (message, tone = 'success') => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ id: Date.now(), message, tone });
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
    }, 3200);
  };

  const availableMatchesCount = useMemo(() => {
    return MATCH_POOL.filter(
      (m) =>
        autoConfig.selectedLeagues.length === 0 ||
        autoConfig.selectedLeagues.includes(m.leagueId)
    ).length;
  }, [autoConfig.selectedLeagues]);

  // Mode Auto tetap memakai data dummy (Tahap 3 baru dihubungkan ke API eksternal)
  const handleGenerateAuto = () => {
    setIsGeneratingAuto(true);
    const nextSeed = generationCount;

    setTimeout(() => {
      const result = generateAutoParlayTicket({
        selectedLeagues: autoConfig.selectedLeagues,
        riskProfile: autoConfig.riskProfile,
        legCount: autoConfig.legCount,
        preferredMarkets: autoConfig.preferredMarkets,
        seedOffset: nextSeed,
      });

      setSlipLegs(result.legs);
      setSlipRiskProfile(autoConfig.riskProfile);
      setGenerationCount((c) => c + 1);
      setIsGeneratingAuto(false);
      showToast(
        `Tiket ${result.profile.label} (${result.legs.length} leg) disusun dari Mode Auto (DEMO)`
      );
    }, 950);
  };

  // Mode Manual -> POST /api/analyze-manual (Gemini + Google Search Grounding)
  const handleBuildManualParlay = async ({ rows, riskProfile }) => {
    setManualBuildError('');
    setIsBuildingManual(true);

    try {
      const result = await analyzeManualWithBackend({
        matches: rows,
        riskProfile,
        targetLegs: rows.length,
      });

      setSlipLegs(result.legs);
      setSlipRiskProfile(riskProfile);
      showToast(
        result.groundingUsed === false
          ? `${result.legs.length} leg dianalisis AI (mode fallback tanpa Google Search karena kuota grounding 429)`
          : `${result.legs.length} leg berhasil dianalisis AI + Search & dikirim ke Bet Slip`
      );
    } catch (error) {
      const msg =
        error?.message ||
        'Gagal menganalisis pertandingan dengan backend Express.';
      setManualBuildError(msg);
      showToast(msg, 'error');
    } finally {
      setIsBuildingManual(false);
    }
  };

  const handleUpdateLegOdds = (legId, rawValue, finalize = false) => {
    setSlipLegs((prev) =>
      prev.map((leg) => {
        if (leg.id !== legId) return leg;

        const parsed = Number.parseFloat(rawValue);
        if (finalize) {
          const clamped =
            Number.isFinite(parsed) && parsed >= 1.01
              ? Number(parsed.toFixed(2))
              : Number(leg.odds) || 1.5;
          return {
            ...leg,
            odds: clamped,
            oddsInput: undefined,
          };
        }

        return {
          ...leg,
          odds:
            Number.isFinite(parsed) && parsed >= 1.01 ? parsed : leg.odds,
          oddsInput: rawValue,
        };
      })
    );
  };

  // Swap/Reroll Leg -> POST /api/swap-leg (hanya 1 leg dengan loading lokal)
  const handleSwapLeg = async (legId) => {
    const target = slipLegs.find((l) => l.id === legId);
    if (!target) return;

    setSwappingLegId(legId);

    try {
      const activeMatchesSet = new Set(
        slipLegs.map((l) => l.match?.toLowerCase())
      );
      const availableMatches = MATCH_POOL.filter(
        (m) => !activeMatchesSet.has(m.match.toLowerCase())
      ).map((m) => ({
        league: m.league,
        kickoffWib: m.kickoffWib,
        match: m.match,
      }));

      const replacementLeg = await swapLegWithBackend({
        rejectedLeg: {
          id: target.id,
          league: target.league,
          kickoffWib: target.kickoffWib,
          match: target.match,
          market: target.market || target.selection,
          odds: Number(target.odds),
          confidence: target.confidence,
        },
        currentLegs: slipLegs.map((l) => ({
          id: l.id,
          league: l.league,
          match: l.match,
          market: l.market || l.selection,
          odds: Number(l.odds),
        })),
        availableMatches,
        riskProfile: slipRiskProfile,
      });

      setSlipLegs((prev) =>
        prev.map((l) => (l.id === legId ? replacementLeg : l))
      );
      showToast(
        replacementLeg.groundingUsed === false
          ? `Leg diganti ke ${replacementLeg.match} (mode fallback AI)`
          : `Leg diganti ke ${replacementLeg.match}`
      );
    } catch (error) {
      showToast(
        error?.message || 'Gagal menukar leg via server AI.',
        'error'
      );
    } finally {
      setSwappingLegId(null);
    }
  };

  const handleRemoveLeg = (legId) => {
    setSlipLegs((prev) => prev.filter((l) => l.id !== legId));
  };

  const handleResetSlip = () => {
    setSlipLegs([]);
    showToast('Bet Slip direset — siap susun tiket baru');
  };

  const handleCopySummary = async () => {
    if (slipLegs.length === 0) return;

    const profileObj =
      RISK_PROFILES.find((r) => r.id === slipRiskProfile) || RISK_PROFILES[1];
    const totalOdds = slipLegs.reduce((acc, leg) => {
      const parsed = Number.parseFloat(leg.odds);
      return acc * (Number.isFinite(parsed) && parsed >= 1.01 ? parsed : 1);
    }, 1);
    const payout = stake * totalOdds;

    const lines = [
      `PARLAYX • ${profileObj.label.toUpperCase()} (${slipLegs.length} LEG)`,
      `Tanggal: ${autoConfig.matchDate} (WIB)`,
      '----------------------------------------',
      ...slipLegs.map(
        (leg, i) =>
          `${i + 1}. [${leg.league} • ${leg.kickoffWib}] ${leg.match}\n   Market: ${leg.market || leg.selection} @ ${Number(leg.odds).toFixed(2)} (Conf: ${leg.confidence}%)`
      ),
      '----------------------------------------',
      `Total Odds : ${totalOdds.toFixed(2)}x`,
      `Modal/Stake: ${formatRupiahPlain(stake)}`,
      `Est. Payout: ${formatRupiahPlain(payout)}`,
    ];

    const summaryText = lines.join('\n');

    try {
      await navigator.clipboard.writeText(summaryText);
      showToast('Ringkasan tiket disalin ke clipboard');
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = summaryText;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      showToast('Ringkasan tiket disalin ke clipboard');
    }
  };

  const totalOddsQuick =
    slipLegs.length > 0
      ? slipLegs.reduce((acc, l) => {
          const val = Number.parseFloat(l.odds);
          return acc * (Number.isFinite(val) && val >= 1.01 ? val : 1);
        }, 1)
      : 0;

  return (
    <div className="relative min-h-screen overflow-x-clip bg-[#0A0C0B] text-white">
      {/* Ambient Radial Glow #1: Sudut Kiri Atas */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -left-44 -top-44 z-0 h-[520px] w-[520px] rounded-full blur-[140px]"
        style={{ background: 'rgba(212, 255, 0, 0.08)' }}
      />

      {/* Ambient Radial Glow #2: Belakang Area Bet Slip */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -right-32 top-36 z-0 h-[500px] w-[500px] rounded-full blur-[150px]"
        style={{ background: 'rgba(212, 255, 0, 0.08)' }}
      />

      <div className="relative z-10">
        <Header
          selectedLeaguesCount={autoConfig.selectedLeagues.length}
          totalLeaguesCount={LEAGUES.length}
          totalPoolCount={MATCH_POOL.length}
          activeLegsCount={slipLegs.length}
          onResetNewTicket={handleResetSlip}
        />

        <main className="mx-auto max-w-[1440px] px-4 pb-24 pt-6 sm:px-6 lg:pb-12">
          {/* Split View: Kiri ~65%, Kanan ~35% Sticky */}
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,65fr)_minmax(340px,35fr)]">
            {/* KOLOM KIRI: Workspace Input (02 — MATCH CONFIGURATOR) */}
            <div className="min-w-0 space-y-4">
              <div className="flex items-center gap-3">
                <span className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#D4FF00]">
                  02 — MATCH CONFIGURATOR
                </span>
                <span className="h-px flex-1 bg-white/10" />
              </div>

              {/* Pill Tab Switcher Modern */}
              <div className="rounded-full border border-white/10 bg-[#131614] p-1.5">
                <div
                  role="tablist"
                  aria-label="Mode Penyusunan Parlay"
                  className="grid grid-cols-2 gap-1.5"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'auto'}
                    onClick={() => setActiveTab('auto')}
                    className={`inline-flex items-center justify-center gap-2 rounded-full px-3 py-2.5 text-xs font-bold transition sm:px-4 ${
                      activeTab === 'auto'
                        ? 'bg-[#D4FF00] text-[#0A0C0B]'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">
                      Mode Auto{' '}
                      <span className="hidden sm:inline">(Tanggal & Liga)</span>
                    </span>
                    <span
                      className={`shrink-0 rounded-full px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider ${
                        activeTab === 'auto'
                          ? 'bg-[#0A0C0B] text-[#D4FF00]'
                          : 'border border-[#FF5A1F]/40 bg-[#FF5A1F]/15 text-[#FF5A1F]'
                      }`}
                    >
                      DEMO
                    </span>
                  </button>

                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'manual'}
                    onClick={() => setActiveTab('manual')}
                    className={`inline-flex items-center justify-center gap-2 rounded-full px-3 py-2.5 text-xs font-bold transition sm:px-4 ${
                      activeTab === 'manual'
                        ? 'bg-[#D4FF00] text-[#0A0C0B]'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    <UploadCloud className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">
                      Mode Manual{' '}
                      <span className="hidden sm:inline">
                        (Input & Screenshot Odds)
                      </span>
                    </span>
                  </button>
                </div>
              </div>

              {/* Active Workspace Tab Panel */}
              {activeTab === 'auto' ? (
                <AutoModePanel
                  config={autoConfig}
                  onChangeConfig={setAutoConfig}
                  onGenerate={handleGenerateAuto}
                  isGenerating={isGeneratingAuto}
                  availableMatchesCount={availableMatchesCount}
                />
              ) : (
                <ManualModePanel
                  isActive={activeTab === 'manual'}
                  onBuildParlay={handleBuildManualParlay}
                  isBuildingParlay={isBuildingManual}
                  buildError={manualBuildError}
                  onClearBuildError={() => setManualBuildError('')}
                />
              )}
            </div>

            {/* KOLOM KANAN: Sticky Interactive Bet Slip (03 — LIVE BET SLIP) */}
            <div className="min-w-0 space-y-4">
              <div className="flex items-center gap-3">
                <span className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#D4FF00]">
                  03 — LIVE BET SLIP
                </span>
                <span className="h-px flex-1 bg-white/10" />
              </div>

              <BetSlip
                legs={slipLegs}
                riskProfile={slipRiskProfile}
                stake={stake}
                swappingLegId={swappingLegId}
                loadingMessage={
                  isBuildingManual
                    ? 'AI sedang mencari data xG & kabar cedera terbaru...'
                    : ''
                }
                onChangeStake={setStake}
                onUpdateLegOdds={handleUpdateLegOdds}
                onSwapLeg={handleSwapLeg}
                onRemoveLeg={handleRemoveLeg}
                onCopySummary={handleCopySummary}
                onResetSlip={handleResetSlip}
                onQuickGenerate={handleGenerateAuto}
                isLoading={isGeneratingAuto || isBuildingManual}
              />
            </div>
          </div>
        </main>
      </div>

      {/* Mobile Sticky Bottom Bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-[#0A0C0B]/95 px-4 py-2.5 backdrop-blur-md lg:hidden">
        <div className="mx-auto flex max-w-lg items-center justify-between gap-3">
          <div>
            <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
              LIVE SLIP ({String(slipLegs.length).padStart(2, '0')} LEG)
            </div>
            <div className="font-mono text-xs font-bold tabular-nums text-[#D4FF00]">
              {slipLegs.length > 0
                ? `${totalOddsQuick.toFixed(2)}x • ${formatRupiahPlain(
                    stake * totalOddsQuick
                  )}`
                : 'Belum ada leg aktif'}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              document
                .getElementById('bet-slip-panel')
                ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#D4FF00] px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[#0A0C0B]"
          >
            <span>Lihat Slip</span>
            <ArrowDown className="h-3.5 w-3.5 stroke-[2.5]" />
          </button>
        </div>
      </div>

      {/* Toast Notification */}
      {toast && (
        <div
          key={toast.id}
          role="status"
          aria-live="polite"
          className={`fixed bottom-16 right-4 z-40 flex max-w-sm items-center gap-2 rounded-2xl border bg-[#131614] px-4 py-2.5 text-xs font-semibold lg:bottom-6 ${
            toast.tone === 'error'
              ? 'border-[#FF5A1F]/60 text-[#FF5A1F]'
              : 'border-[#D4FF00]/50 text-white'
          }`}
        >
          {toast.tone === 'error' ? (
            <AlertCircle className="h-4 w-4 shrink-0 text-[#FF5A1F]" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#D4FF00]" />
          )}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
