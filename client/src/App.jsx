import { useRef, useState } from 'react';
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
  getNext7WibDates,
  LEAGUES,
  MARKET_OPTIONS,
  RISK_PROFILES,
} from './data/mockData';
import {
  analyzeManualWithBackend,
  generateAutoTicket,
  previewAutoMatches,
  swapLegWithBackend,
} from './services/api';

function getTodayWibDateString() {
  return getNext7WibDates()[0]?.isoDate || '2026-12-18';
}

function formatRupiahPlain(amount) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}

function mapLeagueIdsToNames(leagueIds) {
  return leagueIds.map((id) => {
    const found = LEAGUES.find((l) => l.id === id);
    return found ? found.name : id;
  });
}

function formatLegScheduleLine(leg) {
  const kickoff = String(leg.kickoffWib || 'TBA WIB').trim();
  if (kickoff.includes('•')) return kickoff;
  if (leg.dateLabelWib) return `${leg.dateLabelWib} • ${kickoff}`;
  return kickoff;
}

export default function App() {
  const [activeTab, setActiveTab] = useState('auto');

  const [autoConfig, setAutoConfig] = useState(() => ({
    selectedDates: [getTodayWibDateString()],
    leagueMode: 'mix',
    selectedLeagues: ['premier-league', 'la-liga', 'serie-a'],
    riskProfile: 'balanced',
    legCount: 5,
    selectedMarkets: [...MARKET_OPTIONS],
    includeCorners: false,
  }));

  const [slipLegs, setSlipLegs] = useState([]);
  const [slipRiskProfile, setSlipRiskProfile] = useState('balanced');
  const [riskManagement, setRiskManagement] = useState('');
  const [stake, setStake] = useState(20000);

  // State Mode Auto Real (The Odds API + Tavily + Gemini)
  const [isPreviewingAuto, setIsPreviewingAuto] = useState(false);
  const [isGeneratingAuto, setIsGeneratingAuto] = useState(false);
  const [previewMatches, setPreviewMatches] = useState([]);
  const [hasCheckedPreview, setHasCheckedPreview] = useState(false);
  const [emptyScheduleDates, setEmptyScheduleDates] = useState([]);
  const [autoError, setAutoError] = useState(null);
  const [autoAvailableMatches, setAutoAvailableMatches] = useState([]);
  const [backupLegs, setBackupLegs] = useState([]);
  const [remainingQuota, setRemainingQuota] = useState(null);

  // State Mode Manual
  const [isBuildingManual, setIsBuildingManual] = useState(false);
  const [manualBuildError, setManualBuildError] = useState('');

  // State Swap & Toast
  const [swappingLegId, setSwappingLegId] = useState(null);
  const [toast, setToast] = useState(null);

  const toastTimerRef = useRef(null);

  const showToast = (message, tone = 'success') => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ id: Date.now(), message, tone });
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
    }, 3400);
  };

  // Mengubah konfigurasi lokal TIDAK memanggil API secara otomatis (hemat kuota)
  const handleAutoConfigChange = (nextConfig) => {
    const datesChanged =
      JSON.stringify(nextConfig.selectedDates) !==
      JSON.stringify(autoConfig.selectedDates);
    const leaguesChanged =
      JSON.stringify(nextConfig.selectedLeagues) !==
      JSON.stringify(autoConfig.selectedLeagues);

    setAutoConfig(nextConfig);

    if (datesChanged || leaguesChanged) {
      setPreviewMatches([]);
      setHasCheckedPreview(false);
      setEmptyScheduleDates([]);
      setAutoError(null);
    }
  };

  const handlePreviewSchedule = async () => {
    setAutoError(null);
    setIsPreviewingAuto(true);

    try {
      const result = await previewAutoMatches({
        dates: autoConfig.selectedDates,
        leagues: mapLeagueIdsToNames(autoConfig.selectedLeagues),
      });

      setPreviewMatches(result.matches);
      setHasCheckedPreview(true);
      setEmptyScheduleDates(result.availableDates || []);
      if (
        result.remainingQuota !== null &&
        result.remainingQuota !== undefined
      ) {
        setRemainingQuota(result.remainingQuota);
      }

      if (result.matches.length > 0) {
        showToast(
          `Ditemukan ${result.matches.length} pertandingan pada ${autoConfig.selectedDates.length} tanggal pilihan (WIB)`
        );
      } else {
        setAutoError({
          isNoMatch: true,
          message: `Tidak ada jadwal pada tanggal pilihan (${autoConfig.selectedDates.join(', ')}) WIB untuk liga tersebut.`,
        });
      }
    } catch (error) {
      const msg =
        error?.message || 'Gagal memeriksa jadwal dari The Odds API.';
      setAutoError({ isNoMatch: false, message: msg });
      showToast(msg, 'error');
    } finally {
      setIsPreviewingAuto(false);
    }
  };

  const handleGenerateAuto = async () => {
    setAutoError(null);
    setIsGeneratingAuto(true);

    try {
      const result = await generateAutoTicket({
        dates: autoConfig.selectedDates,
        leagues: mapLeagueIdsToNames(autoConfig.selectedLeagues),
        riskProfile: autoConfig.riskProfile,
        targetLegs: autoConfig.legCount,
        selectedMarkets: autoConfig.selectedMarkets,
        includeCorners: autoConfig.includeCorners,
      });

      setSlipLegs(result.legs);
      setSlipRiskProfile(autoConfig.riskProfile);
      setRiskManagement(result.riskManagement || '');
      setBackupLegs(Array.isArray(result.backupLegs) ? result.backupLegs : []);
      setAutoAvailableMatches(result.availableMatches || []);
      setEmptyScheduleDates([]);
      if (
        result.remainingQuota !== null &&
        result.remainingQuota !== undefined
      ) {
        setRemainingQuota(result.remainingQuota);
      }

      showToast(
        `${result.legs.length} leg parlay disusun (${result.backupLegs?.length || 0} cadangan siap swap instan)`
      );
    } catch (error) {
      if (
        error?.data?.remainingQuota !== undefined &&
        error?.data?.remainingQuota !== null
      ) {
        setRemainingQuota(error.data.remainingQuota);
      }

      if (error?.status === 404) {
        const dates = Array.isArray(error?.data?.availableDates)
          ? error.data.availableDates
          : [];
        setEmptyScheduleDates(dates);
        setPreviewMatches([]);
        setHasCheckedPreview(false);
        setAutoError({
          isNoMatch: true,
          message:
            error.message ||
            `Tidak ada jadwal pada tanggal terpilih (${autoConfig.selectedDates.join(', ')}) WIB.`,
        });
      } else {
        const msg =
          error?.message ||
          'Gagal menyusun tiket otomatis via backend.';
        setAutoError({ isNoMatch: false, message: msg });
        showToast(msg, 'error');
      }
    } finally {
      setIsGeneratingAuto(false);
    }
  };

  const handleSelectSuggestedDate = (suggestedDate) => {
    setAutoConfig((prev) => ({
      ...prev,
      selectedDates: [suggestedDate],
    }));
    setPreviewMatches([]);
    setHasCheckedPreview(false);
    setEmptyScheduleDates([]);
    setAutoError(null);
    showToast(
      `Tanggal diubah ke ${suggestedDate} WIB — klik Generate atau Cek Jadwal`
    );
  };

  // Mode Manual -> POST /api/analyze-manual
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
      setRiskManagement(result.riskManagement || '');
      setBackupLegs(Array.isArray(result.backupLegs) ? result.backupLegs : []);
      setAutoAvailableMatches([]);
      showToast(
        `${result.legs.length} leg berhasil dianalisis via Tavily & dikirim ke Bet Slip`
      );
    } catch (error) {
      const msg =
        error?.message || 'Gagal menganalisis pertandingan dengan backend.';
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

  // Swap/Reroll Leg: pakai backupLegs instan dulu, lalu fallback ke POST /api/swap-leg
  const handleSwapLeg = async (legId) => {
    const target = slipLegs.find((l) => l.id === legId);
    if (!target) return;

    const activeMatchNames = new Set(
      slipLegs.map((l) => l.match?.toLowerCase())
    );

    const instantBackup = backupLegs.find(
      (b) =>
        b?.match &&
        b.match.toLowerCase() !== target.match?.toLowerCase() &&
        !activeMatchNames.has(b.match.toLowerCase())
    );

    if (instantBackup) {
      setSlipLegs((prev) =>
        prev.map((l) => (l.id === legId ? instantBackup : l))
      );
      setBackupLegs((prev) => prev.filter((b) => b.id !== instantBackup.id));
      setAutoAvailableMatches((prev) =>
        prev.filter(
          (m) => m.match.toLowerCase() !== instantBackup.match.toLowerCase()
        )
      );
      showToast(`Leg ditukar instan (cadangan): ${instantBackup.match}`);
      return;
    }

    setSwappingLegId(legId);

    try {
      const poolSource =
        autoAvailableMatches.length > 0 ? autoAvailableMatches : previewMatches;

      const availableMatches = poolSource.filter(
        (m) => m?.match && !activeMatchNames.has(m.match.toLowerCase())
      );

      const replacementLeg = await swapLegWithBackend({
        rejectedLeg: {
          id: target.id,
          league: target.league,
          dateWib: target.dateWib || autoConfig.selectedDates[0],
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
        dates: autoConfig.selectedDates,
        selectedMarkets: autoConfig.selectedMarkets,
        includeCorners: autoConfig.includeCorners,
      });

      setSlipLegs((prev) =>
        prev.map((l) => (l.id === legId ? replacementLeg : l))
      );

      setAutoAvailableMatches((prev) =>
        prev.filter(
          (m) => m.match.toLowerCase() !== replacementLeg.match.toLowerCase()
        )
      );

      showToast(`Leg diganti ke ${replacementLeg.match}`);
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
    setRiskManagement('');
    setBackupLegs([]);
    setAutoAvailableMatches([]);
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
      `Tanggal Pilihan: ${autoConfig.selectedDates.join(', ')} (WIB)`,
      '----------------------------------------',
      ...slipLegs.map((leg, i) => {
        const tag = leg.oddsType ? ` [${leg.oddsType}]` : '';
        const marketPick =
          leg.market &&
          leg.pick &&
          !leg.market.toLowerCase().includes(leg.pick.toLowerCase())
            ? `${leg.market} • ${leg.pick}`
            : leg.pick || leg.market || leg.selection;
        const probScore = Number.isFinite(Number(leg.aiProbability))
          ? `${Number(leg.aiProbability).toFixed(1)}%`
          : `${leg.confidence}%`;
        return `${i + 1}. [${leg.league} • ${formatLegScheduleLine(leg)}] ${leg.match}\n   Market: ${marketPick} @ ${Number(leg.odds).toFixed(2)}${tag} (AI: ${probScore})`;
      }),
      '----------------------------------------',
      `Total Odds : ${totalOdds.toFixed(2)}x`,
      `Modal/Stake: ${formatRupiahPlain(stake)}`,
      `Est. Payout: ${formatRupiahPlain(payout)}`,
      ...(riskManagement
        ? ['----------------------------------------', `Manajemen Risiko: ${riskManagement}`]
        : []),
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

  const livePoolCount =
    previewMatches.length > 0
      ? previewMatches.length
      : autoAvailableMatches.length > 0
        ? autoAvailableMatches.length + slipLegs.length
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
          totalPoolCount={livePoolCount}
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
                  onChangeConfig={handleAutoConfigChange}
                  onPreviewSchedule={handlePreviewSchedule}
                  onGenerate={handleGenerateAuto}
                  isPreviewing={isPreviewingAuto}
                  isGenerating={isGeneratingAuto}
                  previewMatches={previewMatches}
                  hasCheckedPreview={hasCheckedPreview}
                  emptyScheduleDates={emptyScheduleDates}
                  autoError={autoError}
                  remainingQuota={remainingQuota}
                  onSelectSuggestedDate={handleSelectSuggestedDate}
                  onClearNotice={() => {
                    setAutoError(null);
                    setEmptyScheduleDates([]);
                  }}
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
                riskManagement={riskManagement}
                stake={stake}
                swappingLegId={swappingLegId}
                loadingMessage={
                  isGeneratingAuto || isBuildingManual
                    ? 'Meriset cedera, lineup & statistik xG terbaru via web...'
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
