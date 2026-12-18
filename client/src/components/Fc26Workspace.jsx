import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  ClipboardPaste,
  Clock,
  Cpu,
  FileImage,
  Loader2,
  Plus,
  ScanSearch,
  Shield,
  SlidersHorizontal,
  Trash2,
  TrendingUp,
  Upload,
  X,
  Zap,
} from 'lucide-react';
import { RISK_PROFILES } from '../data/mockData';
import {
  compressImageToBase64,
  extractFc26Matches,
} from '../services/api';

const MAX_FC26_IMAGES = 12;
const VERCEL_SAFE_MB = 4.5;

const FC26_MATCH_FORMATS = [
  'Club / League (Standard)',
  '2x4 Menit',
  '2x5 Menit',
  '2x6 Menit',
];

const FC26_MARKET_OPTIONS = [
  '1X2',
  'DC',
  'Over/Under',
  'BTTS',
  'AH',
  'Team Total',
];

const FC26_LEG_COUNTS = [2, 3, 4, 5, 6];

const PROFILE_META = {
  safe: {
    num: '01',
    icon: Shield,
    activeClass: 'border-[#00F0FF] bg-[#00F0FF]/10 text-[#00F0FF]',
  },
  balanced: {
    num: '02',
    icon: TrendingUp,
    activeClass: 'border-[#A855F7] bg-[#A855F7]/15 text-[#c084fc]',
  },
  longshot: {
    num: '03',
    icon: Zap,
    activeClass: 'border-[#FF5A1F] bg-[#FF5A1F]/15 text-[#FF5A1F]',
  },
};

function formatLast5Combined(homeLast5, awayLast5) {
  const parts = [];
  if (homeLast5 && homeLast5.trim()) {
    parts.push(`Home: ${homeLast5.trim()}`);
  }
  if (awayLast5 && awayLast5.trim()) {
    parts.push(`Away: ${awayLast5.trim()}`);
  }
  return parts.join(' | ');
}

export default function Fc26Workspace({
  isActive,
  config,
  onChangeConfig,
  onMatchesCountChange,
  onAnalyzeTicket,
  isAnalyzing,
  analyzeError,
  onClearAnalyzeError,
}) {
  const [textInput, setTextInput] = useState('');
  const [screenshots, setScreenshots] = useState([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isCompressing, setIsCompressing] = useState(false);
  const [isExtracting, setIsExtracting] = useState(false);
  const [extractedMatches, setExtractedMatches] = useState([]);
  const [hasExtracted, setHasExtracted] = useState(false);
  const [localError, setLocalError] = useState('');
  const [pastePulse, setPastePulse] = useState(false);

  const fileInputRef = useRef(null);
  const screenshotsRef = useRef(screenshots);

  useEffect(() => {
    screenshotsRef.current = screenshots;
  }, [screenshots]);

  useEffect(() => {
    if (onMatchesCountChange) {
      onMatchesCountChange(extractedMatches.length);
    }
  }, [extractedMatches.length, onMatchesCountChange]);

  useEffect(() => {
    return () => {
      screenshotsRef.current.forEach((item) => {
        if (item.isObjectUrl) URL.revokeObjectURL(item.previewUrl);
      });
    };
  }, []);

  const clearErrors = useCallback(() => {
    setLocalError('');
    if (onClearAnalyzeError) onClearAnalyzeError();
  }, [onClearAnalyzeError]);

  const addImageFiles = useCallback(
    async (fileList, source = 'file') => {
      const validFiles = Array.from(fileList).filter((file) =>
        file.type?.startsWith('image/')
      );
      if (validFiles.length === 0) return;

      const currentLen = screenshotsRef.current.length;
      const availableSlots = Math.max(0, MAX_FC26_IMAGES - currentLen);

      if (availableSlots === 0) {
        setLocalError(
          `Maksimal ${MAX_FC26_IMAGES} screenshot per ekstraksi FC 26. Hapus gambar lama jika ingin menambah.`
        );
        return;
      }

      const acceptedFiles = validFiles.slice(0, availableSlots);
      if (validFiles.length > availableSlots) {
        setLocalError(
          `Hanya ${availableSlots} gambar ditambahkan karena batas maksimal ${MAX_FC26_IMAGES} screenshot.`
        );
      } else {
        clearErrors();
      }

      setIsCompressing(true);
      try {
        const preparedItems = await Promise.all(
          acceptedFiles.map(async (file, index) => {
            const previewUrl = URL.createObjectURL(file);
            const name =
              file.name && file.name !== 'image.png'
                ? file.name
                : `FC26_Shot_${new Date()
                    .toLocaleTimeString('id-ID', { hour12: false })
                    .replaceAll(':', '')}_${index + 1}.png`;

            const compressed = await compressImageToBase64(
              { file, previewUrl, name },
              { maxWidth: 960, quality: 0.68 }
            );

            return {
              id: `fc26-img-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 6)}`,
              file,
              name,
              compressed,
              compressedKb: Math.max(1, Math.round(compressed.byteLength / 1024)),
              previewUrl,
              isObjectUrl: true,
              source,
            };
          })
        );

        setScreenshots((prev) =>
          [...prev, ...preparedItems].slice(0, MAX_FC26_IMAGES)
        );
        if (source === 'clipboard') {
          setPastePulse(true);
          setTimeout(() => setPastePulse(false), 1400);
        }
      } catch (err) {
        setLocalError(
          err?.message || 'Gagal mengompresi screenshot sebelum di-upload.'
        );
      } finally {
        setIsCompressing(false);
      }
    },
    [clearErrors]
  );

  // Global Ctrl+V Paste listener saat mode FC 26 SIM aktif
  useEffect(() => {
    if (!isActive) return undefined;

    const handleWindowPaste = (event) => {
      const items = event.clipboardData?.items;
      if (!items) return;

      const pastedImages = [];
      for (const item of items) {
        if (item.type && item.type.startsWith('image/')) {
          const blob = item.getAsFile();
          if (blob) pastedImages.push(blob);
        }
      }

      if (pastedImages.length > 0) {
        event.preventDefault();
        addImageFiles(pastedImages, 'clipboard');
      }
    };

    window.addEventListener('paste', handleWindowPaste);
    return () => window.removeEventListener('paste', handleWindowPaste);
  }, [isActive, addImageFiles]);

  const compressedMetrics = useMemo(() => {
    const totalBytes = screenshots.reduce(
      (sum, item) => sum + (item.compressed?.byteLength || 0),
      0
    );
    const totalMb = totalBytes / (1024 * 1024);
    const isNearLimit = totalMb > 3.8;
    const isOverLimit = totalMb >= VERCEL_SAFE_MB;
    return {
      totalKb: Math.round(totalBytes / 1024),
      totalMbLabel: totalMb.toFixed(2),
      isNearLimit,
      isOverLimit,
    };
  }, [screenshots]);

  const handleRemoveScreenshot = (id) => {
    setScreenshots((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target?.isObjectUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((item) => item.id !== id);
    });
    clearErrors();
  };

  const handleFillSampleText = () => {
    setTextInput(
      [
        'Arsenal vs Liverpool | EA FC 26 Premier League | 14:15 WIB | 1X2: Arsenal 2.25, Draw 3.60, Liverpool 2.75 | Over 2.5 @ 1.62 | BTTS Yes @ 1.55',
        'H2H Arsenal vs Liverpool: 3-2, 2-2, 4-1 | Arsenal Last 5: W-W-D-W-W | Liverpool Last 5: W-L-W-D-W',
        '',
        'Real Madrid vs Bayern Munich | EA FC 26 Champions | 14:30 WIB | 1X2: Madrid 2.10, Bayern 2.95 | Over 3.5 @ 2.15 | Team Total Madrid Over 1.5 @ 1.78',
        'H2H Madrid vs Bayern: 2-3, 3-1, 2-2 | Madrid Last 5: W-W-W-L-W | Bayern Last 5: D-W-W-L-W',
      ].join('\n')
    );
    clearErrors();
  };

  const handleExtract = async () => {
    if (!textInput.trim() && screenshots.length === 0) {
      setLocalError(
        'Upload atau Ctrl+V screenshot jadwal/odds + H2H FC 26, atau isi catatan teks terlebih dahulu.'
      );
      return;
    }

    if (compressedMetrics.isOverLimit) {
      setLocalError(
        `Total ukuran gambar terkompresi (${compressedMetrics.totalMbLabel} MB) melebihi batas 4.50 MB Vercel. Hapus 1–2 gambar.`
      );
      return;
    }

    clearErrors();
    setIsExtracting(true);

    try {
      const rows = await extractFc26Matches({
        screenshots,
        rawText: textInput,
      });

      const normalized = rows.map((row, idx) => ({
        id: row.id || `fc26-${Date.now()}-${idx + 1}`,
        match: row.match || '',
        homeTeam: row.homeTeam || '',
        awayTeam: row.awayTeam || '',
        league: row.league || 'EA FC 26 Club / League',
        kickoff: row.kickoff || 'TBA',
        oddsList:
          Array.isArray(row.oddsList) && row.oddsList.length > 0
            ? row.oddsList.map((o, oIdx) => ({
                id: `odd-${idx}-${oIdx}-${Date.now()}`,
                market: o.market || '1X2',
                pick: o.pick || o.market || 'Home',
                odds: o.odds ?? 1.85,
              }))
            : [
                {
                  id: `odd-${idx}-0-${Date.now()}`,
                  market: '1X2',
                  pick: 'Home Win',
                  odds: 1.9,
                },
              ],
        homeSeasonStats: row.homeSeasonStats || '',
        awaySeasonStats: row.awaySeasonStats || '',
        standingsNote: row.standingsNote || '',
        h2hSummary: row.h2hSummary || '',
        last5Summary: formatLast5Combined(row.homeLast5, row.awayLast5),
      }));

      setExtractedMatches(normalized);
      setHasExtracted(true);

      if (normalized.length === 0) {
        setLocalError(
          'AI tidak mendeteksi laga FC 26 dari input tersebut. Coba gambar lebih jelas atau klik + Tambah Laga Manual.'
        );
      }
    } catch (err) {
      setLocalError(
        err?.message || 'Gagal mengekstrak laga, odds, dan H2H FC 26.'
      );
    } finally {
      setIsExtracting(false);
    }
  };

  const handleAddEmptyMatch = () => {
    setExtractedMatches((prev) => [
      ...prev,
      {
        id: `fc26-manual-${Date.now()}`,
        match: '',
        homeTeam: '',
        awayTeam: '',
        league: 'EA FC 26 Club / League',
        kickoff: 'TBA',
        oddsList: [
          {
            id: `odd-m-${Date.now()}`,
            market: 'Over/Under',
            pick: 'Over 2.5',
            odds: 1.75,
          },
        ],
        homeSeasonStats: '',
        awaySeasonStats: '',
        standingsNote: '',
        h2hSummary: '',
        last5Summary: '',
      },
    ]);
    setHasExtracted(true);
    clearErrors();
  };

  const handleUpdateMatchField = (matchId, field, value) => {
    setExtractedMatches((prev) =>
      prev.map((m) => (m.id === matchId ? { ...m, [field]: value } : m))
    );
  };

  const handleRemoveMatch = (matchId) => {
    setExtractedMatches((prev) => prev.filter((m) => m.id !== matchId));
  };

  const handleUpdateOddsRow = (matchId, oddId, field, value) => {
    setExtractedMatches((prev) =>
      prev.map((m) => {
        if (m.id !== matchId) return m;
        return {
          ...m,
          oddsList: m.oddsList.map((o) =>
            o.id === oddId ? { ...o, [field]: value } : o
          ),
        };
      })
    );
  };

  const handleAddOddsRow = (matchId) => {
    setExtractedMatches((prev) =>
      prev.map((m) => {
        if (m.id !== matchId) return m;
        return {
          ...m,
          oddsList: [
            ...m.oddsList,
            {
              id: `odd-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
              market: 'BTTS',
              pick: 'BTTS Yes',
              odds: 1.72,
            },
          ],
        };
      })
    );
  };

  const handleRemoveOddsRow = (matchId, oddId) => {
    setExtractedMatches((prev) =>
      prev.map((m) => {
        if (m.id !== matchId) return m;
        return {
          ...m,
          oddsList: m.oddsList.filter((o) => o.id !== oddId),
        };
      })
    );
  };

  const toggleMarket = (market) => {
    const exists = config.selectedMarkets.includes(market);
    if (exists && config.selectedMarkets.length === 1) return;
    const nextMarkets = exists
      ? config.selectedMarkets.filter((m) => m !== market)
      : [...config.selectedMarkets, market];
    onChangeConfig({ ...config, selectedMarkets: nextMarkets });
  };

  const handleAnalyzeSubmit = () => {
    const validMatches = extractedMatches
      .map((m) => {
        const cleanOddsList = (m.oddsList || [])
          .filter((o) => String(o.market || o.pick).trim())
          .map((o) => ({
            market: String(o.market || '1X2').trim(),
            pick: String(o.pick || o.market || '1X2').trim(),
            odds: Math.max(1.01, Number.parseFloat(o.odds) || 1.8),
          }));

        return {
          id: m.id,
          match: String(m.match || '').trim(),
          league: String(m.league || 'EA FC 26 Club / League').trim(),
          kickoff: String(m.kickoff || 'TBA').trim(),
          oddsList: cleanOddsList,
          homeSeasonStats: String(m.homeSeasonStats || '').trim(),
          awaySeasonStats: String(m.awaySeasonStats || '').trim(),
          standingsNote: String(m.standingsNote || '').trim(),
          h2hSummary: String(m.h2hSummary || '').trim(),
          last5Summary: String(m.last5Summary || '').trim(),
        };
      })
      .filter((m) => m.match.length > 0 && m.oddsList.length > 0);

    if (validMatches.length === 0) {
      setLocalError(
        'Minimal 1 laga FC 26 harus memiliki nama pertandingan dan minimal 1 odds yang valid.'
      );
      return;
    }

    clearErrors();
    onAnalyzeTicket({
      matches: validMatches,
    });
  };

  const activeError = localError || analyzeError;

  return (
    <div className="space-y-4">
      {/* Header Badge Info FC 26 */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#00F0FF]/25 bg-[#131614] px-4 py-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#00F0FF]/15 text-[#00F0FF]">
            <Cpu className="h-4 w-4" />
          </div>
          <div>
            <div className="font-display text-sm font-extrabold uppercase tracking-wider text-white">
              EA FC 26 SIMULASI (CPU VS CPU)
            </div>
            <p className="text-[11px] text-zinc-400">
              100% rating in-game, taktik AI, rekor H2H cyber, durasi laga & penalti RNG — terpisah dari bola asli.
            </p>
          </div>
        </div>
        <span className="rounded-full border border-[#A855F7]/40 bg-[#A855F7]/15 px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#d8b4fe]">
          CACHE RATING 7 HARI
        </span>
      </div>

      {/* SECTION 1: Area Multi-Upload Screenshot Pintar */}
      <section className="rounded-2xl border border-white/[0.08] bg-[#131614] p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-extrabold uppercase tracking-wide text-white sm:text-lg">
              01. MULTI-SCREENSHOT JADWAL, ODDS & H2H
            </h3>
            <p className="text-xs text-zinc-400">
              Upload screenshot jadwal &amp; odds + screenshot H2H &amp; 5 laga terakhir sekaligus — AI akan otomatis menggabungkannya per laga.
            </p>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px] font-bold transition ${
              pastePulse
                ? 'border-[#00F0FF] bg-[#00F0FF] text-[#0A0C0B]'
                : 'border-[#00F0FF]/30 bg-[#00F0FF]/10 text-[#00F0FF]'
            }`}
          >
            <ClipboardPaste className="h-3 w-3" />
            <span>{screenshots.length}/{MAX_FC26_IMAGES} GAMBAR</span>
          </span>
        </div>

        {/* Dropzone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            setIsDragging(false);
          }}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            if (e.dataTransfer?.files?.length) {
              addImageFiles(e.dataTransfer.files, 'drop');
            }
          }}
          onClick={() => fileInputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
          className={`group flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed px-4 py-5 text-center transition ${
            isDragging
              ? 'border-[#00F0FF] bg-[#00F0FF]/10'
              : 'border-white/20 bg-[#181C19]/70 hover:border-[#00F0FF]/70 hover:bg-[#181C19]'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.length) {
                addImageFiles(e.target.files, 'file');
                e.target.value = '';
              }
            }}
          />

          <div
            className={`mb-2 flex h-10 w-10 items-center justify-center rounded-full border transition ${
              isDragging
                ? 'border-[#00F0FF] bg-[#00F0FF] text-[#0A0C0B]'
                : 'border-white/10 bg-[#0A0C0B] text-zinc-400 group-hover:border-[#00F0FF]/60 group-hover:text-[#00F0FF]'
            }`}
          >
            {isCompressing ? (
              <Loader2 className="h-4 w-4 animate-spin text-[#00F0FF]" />
            ) : (
              <Upload className="h-4 w-4" />
            )}
          </div>

          <p className="text-xs font-semibold text-white">
            Klik pilih galeri / Drag &amp; Drop hingga {MAX_FC26_IMAGES} screenshot, atau tekan{' '}
            <kbd className="rounded border border-[#00F0FF]/35 bg-[#0A0C0B] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#00F0FF]">
              Ctrl+V
            </kbd>
          </p>
          <p className="mt-1 text-[11px] text-zinc-500">
            Kompresi otomatis 960px JPEG 0.68 agar 12 gambar tetap ringan &amp; aman di bawah batas 4.5MB Vercel.
          </p>
        </div>

        {/* Compression Size Bar + Thumbnails */}
        {screenshots.length > 0 && (
          <div className="mt-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/[0.07] bg-[#0A0C0B] px-3 py-1.5">
              <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                Ukuran Payload Terkompresi (960px / JPEG 0.68)
              </span>
              <span
                className={`font-mono text-[11px] font-bold tabular-nums ${
                  compressedMetrics.isOverLimit
                    ? 'text-[#FF5A1F]'
                    : compressedMetrics.isNearLimit
                      ? 'text-amber-300'
                      : 'text-[#00F0FF]'
                }`}
              >
                {compressedMetrics.totalMbLabel} MB / {VERCEL_SAFE_MB.toFixed(2)} MB{' '}
                {compressedMetrics.isOverLimit ? '(TERLALU BESAR)' : '(AMAN VERCEL)'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {screenshots.map((shot) => (
                <div
                  key={shot.id}
                  className="group relative overflow-hidden rounded-xl border border-white/10 bg-[#181C19]"
                >
                  <div className="aspect-[16/10] w-full overflow-hidden bg-[#0A0C0B]">
                    <img
                      src={shot.previewUrl}
                      alt={shot.name}
                      className="h-full w-full object-cover"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleRemoveScreenshot(shot.id);
                    }}
                    aria-label={`Hapus ${shot.name}`}
                    className="absolute right-1.5 top-1.5 inline-flex h-6 w-6 items-center justify-center rounded-full border border-white/20 bg-[#0A0C0B]/90 text-zinc-300 transition hover:border-[#FF5A1F] hover:text-[#FF5A1F]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>

                  <div className="flex items-center justify-between gap-1.5 px-2 py-1.5">
                    <span className="inline-flex min-w-0 items-center gap-1 truncate text-[10px] text-zinc-300">
                      <FileImage className="h-3 w-3 shrink-0 text-[#00F0FF]" />
                      <span className="truncate">{shot.name}</span>
                    </span>
                    <span className="shrink-0 font-mono text-[9px] tabular-nums text-zinc-400">
                      {shot.compressedKb} KB
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Input Teks Opsional */}
        <div className="mt-4">
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label
              htmlFor="fc26-text-input"
              className="font-mono text-[10px] font-bold uppercase tracking-wider text-zinc-400"
            >
              Catatan Teks / Daftar Laga &amp; H2H Cepat (Opsional)
            </label>
            <button
              type="button"
              onClick={handleFillSampleText}
              className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#00F0FF] hover:underline"
            >
              Isi Contoh Teks FC 26
            </button>
          </div>
          <textarea
            id="fc26-text-input"
            rows={3}
            value={textInput}
            onChange={(e) => {
              setTextInput(e.target.value);
              clearErrors();
            }}
            placeholder={
              'Tempel daftar laga, odds, atau catatan H2H di sini (opsional)...\nContoh: Arsenal vs Liverpool | 1X2: 2.25 / 3.60 / 2.75 | Over 2.5 @ 1.62 | H2H: 3-2, 2-2'
            }
            className="w-full rounded-xl border border-white/10 bg-[#181C19] px-3 py-2.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-[#00F0FF] focus:outline-none"
          />
        </div>

        {/* Tombol Ekstrak */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleAddEmptyMatch}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#181C19] px-3.5 py-2 text-xs font-semibold text-zinc-200 transition hover:border-[#00F0FF]/50 hover:text-[#00F0FF]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Tambah Laga Manual</span>
          </button>

          <button
            type="button"
            onClick={handleExtract}
            disabled={isExtracting || isCompressing || isAnalyzing}
            className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#00F0FF] to-[#8B5CF6] py-2 pl-4 pr-2 text-xs font-extrabold uppercase tracking-wider text-[#0A0C0B] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isExtracting ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Mengekstrak Laga, Odds &amp; H2H (Auto-Merge)...</span>
              </>
            ) : (
              <>
                <ScanSearch className="h-3.5 w-3.5" />
                <span>Ekstrak Laga, Odds &amp; H2H</span>
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#0A0C0B] text-[#00F0FF]">
                  <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </>
            )}
          </button>
        </div>
      </section>

      {/* SECTION 2: Daftar Laga Terekstrak (Editable Sebelum Analisis) */}
      {(hasExtracted || extractedMatches.length > 0) && (
        <section className="rounded-2xl border border-[#00F0FF]/25 bg-[#131614] p-4 sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-extrabold uppercase tracking-wide text-white sm:text-lg">
                02. DAFTAR LAGA FC 26 TEREKSTRAK (EDITABLE)
              </h3>
              <p className="text-xs text-zinc-400">
                Periksa &amp; lengkapi angka odds, catatan <strong className="text-zinc-200">H2H</strong>, dan <strong className="text-zinc-200">5 Laga Terakhir</strong> sebelum dianalisis.
              </p>
            </div>

            <button
              type="button"
              onClick={handleAddEmptyMatch}
              className="inline-flex items-center gap-1 rounded-full border border-[#00F0FF]/35 bg-[#00F0FF]/10 px-3 py-1 font-mono text-[11px] font-bold text-[#00F0FF] transition hover:bg-[#00F0FF]/20"
            >
              <Plus className="h-3 w-3" />
              <span>Tambah Laga</span>
            </button>
          </div>

          {extractedMatches.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/15 bg-[#181C19]/50 p-6 text-center text-xs text-zinc-400">
              Belum ada laga terdeteksi. Klik <strong className="text-white">+ Tambah Laga</strong> untuk mengisi manual.
            </div>
          ) : (
            <div className="space-y-3">
              {extractedMatches.map((m, idx) => (
                <div
                  key={m.id}
                  className="rounded-xl border border-white/[0.08] bg-[#181C19] p-3.5"
                >
                  {/* Header Row: Match Name, League, Kickoff & Delete */}
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_96px_32px]">
                    <div>
                      <label className="mb-1 block font-mono text-[9px] font-bold uppercase tracking-wider text-zinc-500">
                        Laga #{idx + 1}
                      </label>
                      <input
                        type="text"
                        value={m.match}
                        onChange={(e) =>
                          handleUpdateMatchField(m.id, 'match', e.target.value)
                        }
                        placeholder="Home Team vs Away Team"
                        className="w-full rounded-lg border border-white/10 bg-[#0A0C0B] px-2.5 py-1.5 text-xs font-bold text-white focus:border-[#00F0FF] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block font-mono text-[9px] font-bold uppercase tracking-wider text-zinc-500">
                        Kompetisi / League
                      </label>
                      <input
                        type="text"
                        value={m.league}
                        onChange={(e) =>
                          handleUpdateMatchField(m.id, 'league', e.target.value)
                        }
                        placeholder="EA FC 26 Premier"
                        className="w-full rounded-lg border border-white/10 bg-[#0A0C0B] px-2.5 py-1.5 text-xs text-zinc-200 focus:border-[#00F0FF] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block font-mono text-[9px] font-bold uppercase tracking-wider text-zinc-500">
                        Jadwal / Jam
                      </label>
                      <input
                        type="text"
                        value={m.kickoff}
                        onChange={(e) =>
                          handleUpdateMatchField(m.id, 'kickoff', e.target.value)
                        }
                        placeholder="14:30 WIB"
                        className="w-full rounded-lg border border-white/10 bg-[#0A0C0B] px-2 py-1.5 font-mono text-xs text-zinc-200 focus:border-[#00F0FF] focus:outline-none"
                      />
                    </div>

                    <div className="flex items-end justify-end">
                      <button
                        type="button"
                        onClick={() => handleRemoveMatch(m.id)}
                        title="Hapus laga ini"
                        aria-label={`Hapus ${m.match || 'laga'}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-[#0A0C0B] text-zinc-400 transition hover:border-[#FF5A1F]/60 hover:text-[#FF5A1F]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Daftar Odds Terbaca */}
                  <div className="mt-3 rounded-lg border border-white/[0.06] bg-[#131614] p-2.5">
                    <div className="mb-1.5 flex items-center justify-between">
                      <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#00F0FF]">
                        Odds Platform ({m.oddsList.length})
                      </span>
                      <button
                        type="button"
                        onClick={() => handleAddOddsRow(m.id)}
                        className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold text-zinc-300 transition hover:text-[#00F0FF]"
                      >
                        <Plus className="h-3 w-3" />
                        <span>Tambah Odds</span>
                      </button>
                    </div>

                    <div className="space-y-1.5">
                      {m.oddsList.map((oddRow) => (
                        <div
                          key={oddRow.id}
                          className="grid grid-cols-[95px_minmax(0,1fr)_76px_28px] items-center gap-1.5"
                        >
                          <input
                            type="text"
                            value={oddRow.market}
                            onChange={(e) =>
                              handleUpdateOddsRow(
                                m.id,
                                oddRow.id,
                                'market',
                                e.target.value
                              )
                            }
                            placeholder="1X2"
                            className="rounded border border-white/10 bg-[#0A0C0B] px-2 py-1 font-mono text-[11px] font-semibold text-[#00F0FF] focus:border-[#00F0FF] focus:outline-none"
                          />
                          <input
                            type="text"
                            value={oddRow.pick}
                            onChange={(e) =>
                              handleUpdateOddsRow(
                                m.id,
                                oddRow.id,
                                'pick',
                                e.target.value
                              )
                            }
                            placeholder="Home Win / Over 2.5"
                            className="rounded border border-white/10 bg-[#0A0C0B] px-2 py-1 text-[11px] text-zinc-100 focus:border-[#00F0FF] focus:outline-none"
                          />
                          <input
                            type="number"
                            step="0.01"
                            min="1.01"
                            value={oddRow.odds}
                            onChange={(e) =>
                              handleUpdateOddsRow(
                                m.id,
                                oddRow.id,
                                'odds',
                                e.target.value
                              )
                            }
                            className="rounded border border-white/10 bg-[#0A0C0B] px-2 py-1 text-right font-mono text-xs font-bold tabular-nums text-white focus:border-[#00F0FF] focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => handleRemoveOddsRow(m.id, oddRow.id)}
                            disabled={m.oddsList.length <= 1}
                            title="Hapus baris odds"
                            className="inline-flex h-7 w-7 items-center justify-center rounded border border-white/[0.08] bg-[#0A0C0B] text-zinc-500 transition hover:text-[#FF5A1F] disabled:opacity-30"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Input Cepat Editable: Home Stats & Away Stats (Tab 1xBet Team Stats) */}
                  <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block font-mono text-[10px] font-bold uppercase tracking-wider text-[#00F0FF]">
                        Home Stats (1xBet Team Stats)
                      </label>
                      <input
                        type="text"
                        value={m.homeSeasonStats}
                        onChange={(e) =>
                          handleUpdateMatchField(
                            m.id,
                            'homeSeasonStats',
                            e.target.value
                          )
                        }
                        placeholder="19G | 3W-4D-12L | Pts 13 | GD 24-41 (GF 1.26/g, GA 2.16/g)"
                        className="w-full rounded-lg border border-white/10 bg-[#0A0C0B] px-2.5 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-[#00F0FF] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block font-mono text-[10px] font-bold uppercase tracking-wider text-[#00F0FF]">
                        Away Stats (1xBet Team Stats)
                      </label>
                      <input
                        type="text"
                        value={m.awaySeasonStats}
                        onChange={(e) =>
                          handleUpdateMatchField(
                            m.id,
                            'awaySeasonStats',
                            e.target.value
                          )
                        }
                        placeholder="19G | 11W-4D-4L | Pts 37 | GD 38-21 (GF 2.00/g, GA 1.11/g)"
                        className="w-full rounded-lg border border-white/10 bg-[#0A0C0B] px-2.5 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-[#00F0FF] focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* 2 Input Cepat Editable: H2H & 5 Laga Terakhir (+ Standings Opsional) */}
                  <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block font-mono text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                        H2H (Cyber)
                      </label>
                      <input
                        type="text"
                        value={m.h2hSummary}
                        onChange={(e) =>
                          handleUpdateMatchField(m.id, 'h2hSummary', e.target.value)
                        }
                        placeholder="3-2, 1-1, 4-2 (Home dominan)"
                        className="w-full rounded-lg border border-white/10 bg-[#0A0C0B] px-2.5 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-[#A855F7] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block font-mono text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                        5 Laga Terakhir
                      </label>
                      <input
                        type="text"
                        value={m.last5Summary}
                        onChange={(e) =>
                          handleUpdateMatchField(m.id, 'last5Summary', e.target.value)
                        }
                        placeholder="Home: W-W-D-W-L | Away: L-W-L-D-L"
                        className="w-full rounded-lg border border-white/10 bg-[#0A0C0B] px-2.5 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-[#A855F7] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="mt-2">
                    <label className="mb-1 block font-mono text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                      Standings Note (Opsional)
                    </label>
                    <input
                      type="text"
                      value={m.standingsNote || ''}
                      onChange={(e) =>
                        handleUpdateMatchField(m.id, 'standingsNote', e.target.value)
                      }
                      placeholder="Contoh: Home #17 (13 pts) vs Away #3 (37 pts)"
                      className="w-full rounded-lg border border-white/10 bg-[#0A0C0B] px-2.5 py-1.5 text-xs text-zinc-200 placeholder:text-zinc-600 focus:border-[#A855F7] focus:outline-none"
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* SECTION 3: Panel Konfigurasi Tiket FC 26 */}
      <section className="rounded-2xl border border-white/[0.08] bg-[#131614] p-4 sm:p-5">
        <div className="mb-4 flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-[#00F0FF]" />
          <h3 className="font-display text-base font-extrabold uppercase tracking-wide text-white sm:text-lg">
            03. KONFIGURASI TIKET EA FC 26
          </h3>
        </div>

        <div className="space-y-4">
          {/* Format / Durasi Laga */}
          <div>
            <label className="mb-2 flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-zinc-400">
              <Clock className="h-3.5 w-3.5 text-[#00F0FF]" />
              <span>Format / Durasi Laga</span>
            </label>
            <div className="flex flex-wrap gap-2">
              {FC26_MATCH_FORMATS.map((fmt) => {
                const active = config.matchFormat === fmt;
                return (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => onChangeConfig({ ...config, matchFormat: fmt })}
                    className={`rounded-full border px-3 py-1.5 font-mono text-[11px] font-bold transition ${
                      active
                        ? 'border-[#00F0FF] bg-[#00F0FF]/15 text-[#00F0FF]'
                        : 'border-white/10 bg-[#181C19] text-zinc-400 hover:border-white/25 hover:text-white'
                    }`}
                  >
                    {fmt}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Filter Market FC 26 */}
          <div>
            <label className="mb-2 block font-mono text-[10px] font-bold uppercase tracking-wider text-zinc-400">
              Filter Market FC 26 (Aktif: {config.selectedMarkets.length})
            </label>
            <div className="flex flex-wrap gap-2">
              {FC26_MARKET_OPTIONS.map((mkt) => {
                const active = config.selectedMarkets.includes(mkt);
                return (
                  <button
                    key={mkt}
                    type="button"
                    onClick={() => toggleMarket(mkt)}
                    className={`rounded-full border px-3 py-1 font-mono text-[11px] font-bold transition ${
                      active
                        ? 'border-[#A855F7] bg-[#A855F7]/20 text-[#e9d5ff]'
                        : 'border-white/10 bg-[#181C19] text-zinc-500 hover:border-white/25 hover:text-zinc-300'
                    }`}
                  >
                    {mkt}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Profil Risiko */}
          <div>
            <label className="mb-2 block font-mono text-[10px] font-bold uppercase tracking-wider text-zinc-400">
              Profil Risiko CPU vs CPU
            </label>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {RISK_PROFILES.map((profile) => {
                const active = config.riskProfile === profile.id;
                const meta = PROFILE_META[profile.id] || PROFILE_META.balanced;
                const Icon = meta.icon;

                return (
                  <button
                    key={profile.id}
                    type="button"
                    onClick={() =>
                      onChangeConfig({ ...config, riskProfile: profile.id })
                    }
                    className={`rounded-xl border p-3 text-left transition ${
                      active
                        ? meta.activeClass
                        : 'border-white/[0.08] bg-[#181C19] text-zinc-400 hover:border-white/20'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] font-bold opacity-75">
                        {meta.num}
                      </span>
                      <Icon className="h-3.5 w-3.5" />
                    </div>
                    <div className="mt-1 font-display text-sm font-extrabold uppercase tracking-wider text-white">
                      {profile.label}
                    </div>
                    <div className="font-mono text-[11px] font-bold">
                      {profile.rangeLabel}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Jumlah Kaki (2–6) & Target Total Odds (Opsional) */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-2 block font-mono text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                Jumlah Kaki ({config.legCount} Leg)
              </label>
              <div className="grid grid-cols-5 gap-1.5">
                {FC26_LEG_COUNTS.map((cnt) => {
                  const active = config.legCount === cnt;
                  return (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => onChangeConfig({ ...config, legCount: cnt })}
                      className={`rounded-lg border py-2 font-mono text-xs font-bold tabular-nums transition ${
                        active
                          ? 'border-[#00F0FF] bg-[#00F0FF] text-[#0A0C0B]'
                          : 'border-white/10 bg-[#181C19] text-zinc-300 hover:border-white/25'
                      }`}
                    >
                      {cnt}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label
                htmlFor="fc26-target-odds"
                className="mb-2 block font-mono text-[10px] font-bold uppercase tracking-wider text-zinc-400"
              >
                Target Total Odds (Opsional)
              </label>
              <input
                id="fc26-target-odds"
                type="text"
                value={config.targetOdds}
                onChange={(e) =>
                  onChangeConfig({ ...config, targetOdds: e.target.value })
                }
                placeholder="Contoh: 12.00x (kosongkan = otomatis)"
                className="w-full rounded-xl border border-white/10 bg-[#181C19] px-3 py-2 font-mono text-xs text-white placeholder:text-zinc-500 focus:border-[#00F0FF] focus:outline-none"
              />
            </div>
          </div>

          {/* Error Alert */}
          {activeError && (
            <div className="flex items-start gap-2 rounded-xl border border-[#FF5A1F]/40 bg-[#FF5A1F]/10 px-3.5 py-2.5 text-xs text-[#ffb499]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#FF5A1F]" />
              <span>{activeError}</span>
            </div>
          )}

          {/* Primary CTA Button */}
          <button
            type="button"
            onClick={handleAnalyzeSubmit}
            disabled={isAnalyzing || isExtracting || extractedMatches.length === 0}
            className="flex w-full items-center justify-between rounded-full bg-gradient-to-r from-[#00F0FF] to-[#8B5CF6] py-3 pl-5 pr-3 text-sm font-extrabold uppercase tracking-wider text-[#0A0C0B] transition hover:brightness-110 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <span>
              {isAnalyzing
                ? 'Meriset Rating FC 26 & Menyaring Faktor RNG...'
                : 'Analisis & Susun Tiket FC 26'}
            </span>
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#0A0C0B] text-[#00F0FF]">
              {isAnalyzing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ArrowRight className="h-4 w-4" />
              )}
            </span>
          </button>
        </div>
      </section>
    </div>
  );
}
