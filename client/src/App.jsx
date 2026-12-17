import { useMemo, useRef, useState } from 'react';
import { ArrowDown, CheckCircle2, SlidersHorizontal, UploadCloud } from 'lucide-react';
import Header from './components/Header';
import AutoModePanel from './components/AutoModePanel';
import ManualModePanel from './components/ManualModePanel';
import BetSlip from './components/BetSlip';
import {
  buildParlayFromManualRows,
  findSwapReplacementLeg,
  generateAutoParlayTicket,
  MATCH_POOL,
  RISK_PROFILES,
} from './data/mockData';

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
  const [generationCount, setGenerationCount] = useState(1);
  const [toast, setToast] = useState(null);

  const toastTimerRef = useRef(null);

  const showToast = (message) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ id: Date.now(), message });
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
    }, 2600);
  };

  const availableMatchesCount = useMemo(() => {
    return MATCH_POOL.filter(
      (m) =>
        autoConfig.selectedLeagues.length === 0 ||
        autoConfig.selectedLeagues.includes(m.leagueId)
    ).length;
  }, [autoConfig.selectedLeagues]);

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
        `Tiket ${result.profile.label} (${result.legs.length} leg) berhasil disusun`
      );
    }, 950);
  };

  const handleBuildManualParlay = ({ rows, riskProfile }) => {
    setIsBuildingManual(true);

    setTimeout(() => {
      const manualLegs = buildParlayFromManualRows({ rows, riskProfile });
      setSlipLegs(manualLegs);
      setSlipRiskProfile(riskProfile);
      setIsBuildingManual(false);
      showToast(
        `${manualLegs.length} leg dari Mode Manual dikirim ke Bet Slip`
      );
    }, 650);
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

  const handleSwapLeg = (legId) => {
    setSlipLegs((prev) => {
      const target = prev.find((l) => l.id === legId);
      if (!target) return prev;

      const replacement = findSwapReplacementLeg({
        legToReplace: target,
        activeLegs: prev,
        riskProfile: slipRiskProfile,
        selectedLeagues: autoConfig.selectedLeagues,
        preferredMarkets: autoConfig.preferredMarkets,
      });

      return prev.map((l) => (l.id === legId ? replacement : l));
    });
    showToast('Leg ditukar dengan opsi cadangan terbaik');
  };

  const handleRemoveLeg = (legId) => {
    setSlipLegs((prev) => prev.filter((l) => l.id !== legId));
  };

  const handleResetSlip = () => {
    setSlipLegs([]);
    showToast('Bet Slip direset');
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
      `AI PARLAY BUILDER • ${profileObj.label.toUpperCase()} (${slipLegs.length} LEG)`,
      `Tanggal: ${autoConfig.matchDate} (WIB)`,
      '----------------------------------------',
      ...slipLegs.map(
        (leg, i) =>
          `${i + 1}. [${leg.league} • ${leg.kickoffWib}] ${leg.match}\n   Market: ${leg.selection} @ ${Number(leg.odds).toFixed(2)} (Conf: ${leg.confidence}%)`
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
    <div className="min-h-screen bg-[#09090B] text-zinc-100">
      <Header
        totalPoolCount={MATCH_POOL.length}
        activeLegsCount={slipLegs.length}
        onResetAll={handleResetSlip}
      />

      <main className="mx-auto max-w-[1440px] px-4 pb-24 pt-6 sm:px-6 lg:pb-10">
        {/* Split View: ~65% Kolom Kiri / ~35% Kolom Kanan */}
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,65fr)_minmax(340px,35fr)]">
          {/* KOLOM KIRI: Workspace Input & Kontrol */}
          <div className="min-w-0 space-y-5">
            {/* Tab Switcher */}
            <div className="flex flex-col gap-3 rounded-xl border border-zinc-800/80 bg-[#121215] p-2 sm:flex-row sm:items-center sm:justify-between">
              <div
                role="tablist"
                aria-label="Mode Penyusunan Parlay"
                className="grid grid-cols-2 gap-1.5 sm:inline-flex"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'auto'}
                  onClick={() => setActiveTab('auto')}
                  className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition sm:text-sm ${
                    activeTab === 'auto'
                      ? 'bg-zinc-100 text-zinc-950'
                      : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100'
                  }`}
                >
                  <SlidersHorizontal className="h-4 w-4" />
                  <span>Mode Auto</span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'manual'}
                  onClick={() => setActiveTab('manual')}
                  className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition sm:text-sm ${
                    activeTab === 'manual'
                      ? 'bg-zinc-100 text-zinc-950'
                      : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100'
                  }`}
                >
                  <UploadCloud className="h-4 w-4" />
                  <span>Mode Manual</span>
                </button>
              </div>

              <p className="px-2 text-[11px] text-zinc-500">
                {activeTab === 'auto'
                  ? 'Generate otomatis berdasarkan tanggal, liga & profil risiko'
                  : 'Input daftar laga manual & ekstrak screenshot odds (Ctrl+V)'}
              </p>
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
              />
            )}
          </div>

          {/* KOLOM KANAN: Sticky Interactive Bet Slip */}
          <BetSlip
            legs={slipLegs}
            riskProfile={slipRiskProfile}
            stake={stake}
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
      </main>

      {/* Mobile Sticky Bottom Bar untuk akses cepat ke Bet Slip */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-zinc-800/90 bg-[#09090B]/95 px-4 py-2.5 backdrop-blur-md lg:hidden">
        <div className="mx-auto flex max-w-lg items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div>
              <div className="text-[10px] uppercase tracking-wider text-zinc-500">
                Bet Slip ({slipLegs.length} Leg)
              </div>
              <div className="font-mono text-xs font-semibold tabular-nums text-emerald-400">
                {slipLegs.length > 0
                  ? `${totalOddsQuick.toFixed(2)}x • ${formatRupiahPlain(
                      stake * totalOddsQuick
                    )}`
                  : 'Belum ada leg'}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              document
                .getElementById('bet-slip-panel')
                ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-[#121215] px-3 py-1.5 text-xs font-medium text-zinc-100"
          >
            <span>Lihat Slip</span>
            <ArrowDown className="h-3.5 w-3.5 text-emerald-400" />
          </button>
        </div>
      </div>

      {/* Toast Notification */}
      {toast && (
        <div
          key={toast.id}
          role="status"
          aria-live="polite"
          className="fixed bottom-16 right-4 z-40 flex items-center gap-2 rounded-xl border border-zinc-700/80 bg-[#121215] px-3.5 py-2.5 text-xs font-medium text-zinc-100 lg:bottom-5"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
