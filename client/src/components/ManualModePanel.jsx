import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  ClipboardPaste,
  FileImage,
  Globe,
  Loader2,
  ScanSearch,
  Shield,
  Trash2,
  TrendingUp,
  Upload,
  X,
  Zap,
} from 'lucide-react';
import { RISK_PROFILES } from '../data/mockData';
import { extractOddsFromBackend } from '../services/api';

const PROFILE_META = {
  safe: {
    num: '01',
    icon: Shield,
    activeClass: 'border-[#D4FF00] bg-[#D4FF00]/10 text-[#D4FF00]',
  },
  balanced: {
    num: '02',
    icon: TrendingUp,
    activeClass: 'border-amber-300/80 bg-amber-300/10 text-amber-300',
  },
  longshot: {
    num: '03',
    icon: Zap,
    activeClass: 'border-[#FF5A1F] bg-[#FF5A1F]/15 text-[#FF5A1F]',
  },
};

function createSampleScreenshotDataUrl() {
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" viewBox="0 0 640 360">
      <rect width="640" height="360" fill="#0A0C0B" rx="14"/>
      <rect x="24" y="24" width="592" height="44" rx="8" fill="#181C19"/>
      <text x="42" y="52" fill="#D4FF00" font-family="monospace" font-size="18" font-weight="bold">SPORTSBOOK ODDS CAPTURE • WIB</text>
      <text x="36" y="114" fill="#ffffff" font-family="sans-serif" font-size="20" font-weight="bold">Arsenal vs Chelsea</text>
      <text x="36" y="138" fill="#a1a1aa" font-family="sans-serif" font-size="14">Premier League • 22:00 WIB • 1X2 Home Win</text>
      <text x="530" y="124" fill="#D4FF00" font-family="monospace" font-size="22" font-weight="bold">1.84</text>
      <line x1="28" y1="158" x2="612" y2="158" stroke="#262b28"/>
      <text x="36" y="198" fill="#ffffff" font-family="sans-serif" font-size="20" font-weight="bold">Real Madrid vs Sevilla</text>
      <text x="36" y="222" fill="#a1a1aa" font-family="sans-serif" font-size="14">La Liga • 03:00 WIB • Over 2.5 Goals</text>
      <text x="530" y="208" fill="#D4FF00" font-family="monospace" font-size="22" font-weight="bold">1.72</text>
      <line x1="28" y1="242" x2="612" y2="242" stroke="#262b28"/>
      <text x="36" y="282" fill="#ffffff" font-family="sans-serif" font-size="20" font-weight="bold">Inter Milan vs Napoli</text>
      <text x="36" y="306" fill="#a1a1aa" font-family="sans-serif" font-size="14">Serie A • 02:45 WIB • BTTS Yes</text>
      <text x="530" y="292" fill="#D4FF00" font-family="monospace" font-size="22" font-weight="bold">1.78</text>
    </svg>
  `.trim();
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export default function ManualModePanel({
  isActive,
  onBuildParlay,
  isBuildingParlay,
  buildError,
  onClearBuildError,
}) {
  const [textInput, setTextInput] = useState('');
  const [screenshots, setScreenshots] = useState([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isExtracting, setIsExtracting] = useState(false);
  const [extractedRows, setExtractedRows] = useState([]);
  const [hasExtracted, setHasExtracted] = useState(false);
  const [manualRiskProfile, setManualRiskProfile] = useState('balanced');
  const [localError, setLocalError] = useState('');
  const [pastePulse, setPastePulse] = useState(false);

  const fileInputRef = useRef(null);
  const screenshotsRef = useRef(screenshots);

  useEffect(() => {
    screenshotsRef.current = screenshots;
  }, [screenshots]);

  useEffect(() => {
    return () => {
      screenshotsRef.current.forEach((item) => {
        if (item.isObjectUrl) URL.revokeObjectURL(item.previewUrl);
      });
    };
  }, []);

  const clearErrors = () => {
    if (localError) setLocalError('');
    if (buildError && onClearBuildError) onClearBuildError();
  };

  const addImageFiles = useCallback(
    (fileList, source = 'file') => {
      const validFiles = Array.from(fileList).filter((file) =>
        file.type.startsWith('image/')
      );
      if (validFiles.length === 0) return;

      const newItems = validFiles.map((file, index) => {
        const previewUrl = URL.createObjectURL(file);
        return {
          id: `img-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 6)}`,
          file,
          name:
            file.name && file.name !== 'image.png'
              ? file.name
              : `Clipboard_Slip_${new Date()
                  .toLocaleTimeString('id-ID', { hour12: false })
                  .replaceAll(':', '')}.png`,
          sizeLabel: `${Math.max(1, Math.round(file.size / 1024))} KB`,
          previewUrl,
          isObjectUrl: true,
          source,
        };
      });

      setScreenshots((prev) => [...prev, ...newItems]);
      setLocalError('');
      if (onClearBuildError) onClearBuildError();
      if (source === 'clipboard') {
        setPastePulse(true);
        setTimeout(() => setPastePulse(false), 1400);
      }
    },
    [onClearBuildError]
  );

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

  const handleRemoveScreenshot = (id) => {
    setScreenshots((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target?.isObjectUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((item) => item.id !== id);
    });
  };

  const handleAddSampleScreenshot = () => {
    setScreenshots((prev) => [
      ...prev,
      {
        id: `sample-img-${Date.now()}`,
        file: null,
        name: `sportsbook_slip_sample_${prev.length + 1}.svg`,
        sizeLabel: '18 KB',
        previewUrl: createSampleScreenshotDataUrl(),
        isObjectUrl: false,
        source: 'sample',
      },
    ]);
    clearErrors();
  };

  const handleFillSampleText = () => {
    setTextInput(
      [
        'Arsenal vs Chelsea | 1X2 - Arsenal Win | 1.82',
        'Real Madrid vs Sevilla | Over 2.5 Goals | 1.66',
        'Inter Milan vs Napoli | BTTS Yes | 1.76',
        'Bayern Munich vs RB Leipzig | Bayern Win | 1.54',
      ].join('\n')
    );
    clearErrors();
  };

  const handleExtract = async () => {
    if (!textInput.trim() && screenshots.length === 0) {
      setLocalError(
        'Ketik daftar laga di area teks atau upload / Ctrl+V minimal 1 screenshot terlebih dahulu.'
      );
      return;
    }

    clearErrors();
    setIsExtracting(true);

    try {
      const rows = await extractOddsFromBackend({
        screenshots,
        rawText: textInput,
      });

      const normalized = rows.map((row, idx) => ({
        id: row.id || `ocr-${Date.now()}-${idx}`,
        league: row.league || 'Football',
        kickoffWib: row.kickoffWib || 'TBA WIB',
        match: row.match || '',
        market: row.market || row.selection || '1X2',
        odds: row.odds ?? 1.8,
      }));

      setExtractedRows(normalized);
      setHasExtracted(true);

      if (normalized.length === 0) {
        setLocalError(
          'Gemini Vision tidak mendeteksi baris pertandingan dari input tersebut. Coba gambar yang lebih jelas atau tambah baris manual.'
        );
      }
    } catch (err) {
      setLocalError(
        err?.message || 'Gagal mengekstrak match & odds dari backend.'
      );
    } finally {
      setIsExtracting(false);
    }
  };

  const handleUpdateRow = (rowId, field, value) => {
    setExtractedRows((prev) =>
      prev.map((row) => (row.id === rowId ? { ...row, [field]: value } : row))
    );
  };

  const handleDeleteRow = (rowId) => {
    setExtractedRows((prev) => prev.filter((row) => row.id !== rowId));
  };

  const handleAddManualRow = () => {
    setHasExtracted(true);
    clearErrors();
    setExtractedRows((prev) => [
      ...prev,
      {
        id: `manual-add-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        league: 'Football',
        kickoffWib: 'TBA WIB',
        match: '',
        market: '1X2 (Home)',
        odds: '1.80',
      },
    ]);
  };

  const handleBuildSubmit = () => {
    const validRows = extractedRows.filter((r) => r.match.trim().length > 0);
    if (validRows.length === 0) {
      setLocalError(
        'Tambahkan minimal 1 nama pertandingan yang valid sebelum menyusun parlay.'
      );
      return;
    }
    clearErrors();
    onBuildParlay({
      rows: validRows.map((row) => ({
        id: row.id,
        league: row.league || 'Football',
        kickoffWib: row.kickoffWib || 'TBA WIB',
        match: row.match.trim(),
        market: (row.market || '1X2').trim(),
        odds: Number.parseFloat(row.odds) || 1.75,
      })),
      riskProfile: manualRiskProfile,
    });
  };

  const activeErrorMessage = localError || buildError;

  return (
    <div className="space-y-4">
      {/* 1. Area Teks Daftar Laga Manual */}
      <section className="rounded-2xl border border-white/[0.08] bg-[#131614] p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-extrabold uppercase tracking-tight text-white">
              Input Laga Manual (Opsional)
            </h2>
            <p className="mt-0.5 text-xs text-zinc-400">
              Ketik atau paste daftar laga bebas, contoh:{' '}
              <code className="rounded bg-[#181C19] px-1.5 py-0.5 font-mono text-[11px] text-[#D4FF00]">
                Tim A vs Tim B | Market | Odds
              </code>
            </p>
          </div>

          <div className="flex items-center gap-2">
            {textInput && (
              <button
                type="button"
                onClick={() => setTextInput('')}
                className="rounded-full px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-400 transition hover:bg-[#181C19] hover:text-white"
              >
                Clear
              </button>
            )}
            <button
              type="button"
              onClick={handleFillSampleText}
              className="rounded-full border border-white/10 bg-[#181C19] px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-200 transition hover:border-[#D4FF00]/60 hover:text-[#D4FF00]"
            >
              Isi Contoh
            </button>
          </div>
        </div>

        <textarea
          rows={4}
          value={textInput}
          onChange={(e) => {
            setTextInput(e.target.value);
            clearErrors();
          }}
          placeholder={`Arsenal vs Chelsea | 1X2 (Home) | 1.82\nReal Madrid vs Sevilla | Over 2.5 Goals | 1.66\nInter Milan vs Napoli | BTTS Yes | 1.76`}
          className="w-full rounded-xl border border-white/[0.08] bg-[#181C19] px-3.5 py-2.5 font-mono text-xs leading-relaxed text-white placeholder:text-zinc-600 outline-none transition focus:border-[#D4FF00]"
        />
      </section>

      {/* 2. Dropzone Upload Multi-Screenshot & Paste Ctrl+V */}
      <section className="rounded-2xl border border-white/[0.08] bg-[#131614] p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-extrabold uppercase tracking-tight text-white">
              Screenshot Odds Scanner
            </h2>
            <p className="mt-0.5 text-xs text-zinc-400">
              Gambar otomatis dikompresi ringan (maks 1400px JPEG) lalu dibaca oleh Gemini Vision.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider transition ${
                pastePulse
                  ? 'border-[#D4FF00] bg-[#D4FF00] text-[#0A0C0B]'
                  : 'border-white/10 bg-[#181C19] text-[#D4FF00]'
              }`}
            >
              <ClipboardPaste className="h-3 w-3" />
              {pastePulse ? 'CLIPBOARD PASTED!' : 'CTRL+V READY'}
            </span>
            <button
              type="button"
              onClick={handleAddSampleScreenshot}
              className="rounded-full border border-white/10 bg-[#181C19] px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-200 transition hover:border-[#D4FF00]/60 hover:text-[#D4FF00]"
            >
              + Sample Slip
            </button>
          </div>
        </div>

        {/* Dashed Dropzone */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => fileInputRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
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
          className={`group flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-4 py-7 text-center transition ${
            isDragging
              ? 'border-[#D4FF00] bg-[#D4FF00]/[0.08]'
              : 'border-white/15 bg-[#181C19]/70 hover:border-[#D4FF00] hover:bg-[#D4FF00]/[0.04]'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.length) {
                addImageFiles(e.target.files, 'file');
                e.target.value = '';
              }
            }}
          />

          <div
            className={`mb-2.5 flex h-11 w-11 items-center justify-center rounded-full border transition ${
              isDragging
                ? 'border-[#D4FF00] bg-[#D4FF00] text-[#0A0C0B]'
                : 'border-white/10 bg-[#0A0C0B] text-zinc-200 group-hover:border-[#D4FF00] group-hover:text-[#D4FF00]'
            }`}
          >
            <Upload className="h-4 w-4" />
          </div>
          <p className="text-xs font-semibold text-white">
            Klik pilih gambar, seret file ke sini, atau tekan{' '}
            <kbd className="rounded border border-white/15 bg-[#0A0C0B] px-1.5 py-0.5 font-mono text-[11px] text-[#D4FF00]">
              Ctrl + V
            </kbd>
          </p>
          <p className="mt-1 font-mono text-[10px] uppercase tracking-wider text-zinc-500">
            PNG • JPG • WEBP • GEMINI VISION OCR
          </p>
        </div>

        {/* Thumbnail Previews */}
        {screenshots.length > 0 && (
          <div className="mt-4">
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="font-mono text-[11px] uppercase tracking-wider text-zinc-300">
                Terlampir:{' '}
                <strong className="tabular-nums text-[#D4FF00]">
                  {screenshots.length}
                </strong>{' '}
                Screenshot
              </span>
              <button
                type="button"
                onClick={() => {
                  screenshots.forEach((item) => {
                    if (item.isObjectUrl) URL.revokeObjectURL(item.previewUrl);
                  });
                  setScreenshots([]);
                }}
                className="font-mono text-[10px] uppercase tracking-wider text-zinc-400 transition hover:text-[#FF5A1F]"
              >
                Hapus Semua
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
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
                    onClick={() => handleRemoveScreenshot(shot.id)}
                    className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full border border-white/15 bg-[#0A0C0B]/90 text-zinc-200 transition hover:border-[#FF5A1F] hover:bg-[#FF5A1F] hover:text-white"
                    aria-label={`Hapus ${shot.name}`}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                  <div className="flex items-center justify-between gap-1.5 border-t border-white/[0.08] px-2 py-1.5">
                    <div className="flex min-w-0 items-center gap-1">
                      <FileImage className="h-3 w-3 shrink-0 text-[#D4FF00]" />
                      <span className="truncate text-[10px] text-zinc-200">
                        {shot.name}
                      </span>
                    </div>
                    <span className="shrink-0 font-mono text-[10px] text-zinc-500">
                      {shot.sizeLabel}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Inline Error / Validation Banner */}
        {activeErrorMessage && !hasExtracted && (
          <div
            role="alert"
            className="mt-3 flex items-start justify-between gap-2 rounded-xl border border-[#FF5A1F]/40 bg-[#FF5A1F]/10 px-3.5 py-2.5 text-xs text-[#FF5A1F]"
          >
            <div className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{activeErrorMessage}</span>
            </div>
            <button
              type="button"
              onClick={clearErrors}
              aria-label="Tutup pesan error"
              className="rounded p-0.5 text-[#FF5A1F]/80 hover:text-[#FF5A1F]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Tombol Ekstrak Match & Odds + Tambah Baris Manual */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="text-[11px] text-zinc-400">
              Atau susun langsung tanpa OCR:
            </span>
            {!hasExtracted && (
              <button
                type="button"
                onClick={handleAddManualRow}
                className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#D4FF00] underline-offset-4 hover:underline"
              >
                + Tambah Baris
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={handleExtract}
            disabled={isExtracting}
            className="inline-flex items-center gap-2.5 rounded-full border border-[#D4FF00]/60 bg-[#181C19] py-2 pl-4 pr-2 text-xs font-bold uppercase tracking-wider text-white transition hover:border-[#D4FF00] hover:bg-[#D4FF00]/10 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <span>
              {isExtracting
                ? 'MEMINDAI VIA GEMINI VISION...'
                : 'EKSTRAK MATCH & ODDS'}
            </span>
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#D4FF00] text-[#0A0C0B]">
              {isExtracting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <ScanSearch className="h-3.5 w-3.5" />
              )}
            </span>
          </button>
        </div>
      </section>

      {/* 3. Tabel Preview Editable Bergaya Papan Skor */}
      {hasExtracted && (
        <section className="rounded-2xl border border-white/[0.08] bg-[#131614] p-4 sm:p-5">
          <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-extrabold uppercase tracking-tight text-white">
                Papan Skor Preview Hasil Ekstraksi
              </h2>
              <p className="mt-0.5 text-xs text-zinc-400">
                Periksa & edit nama pertandingan, market pilihan, atau angka odds sebelum dianalisis AI.
              </p>
            </div>
            <button
              type="button"
              onClick={handleAddManualRow}
              className="rounded-full border border-white/15 bg-[#181C19] px-3.5 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#D4FF00] transition hover:border-[#D4FF00] hover:bg-[#D4FF00]/10"
            >
              + Tambah Baris
            </button>
          </div>

          {extractedRows.length === 0 ? (
            <div className="rounded-xl border border-white/[0.08] bg-[#0A0C0B] px-4 py-6 text-center text-xs text-zinc-400">
              Belum ada baris laga. Klik{' '}
              <span className="font-semibold text-[#D4FF00]">+ Tambah Baris</span>{' '}
              atau jalankan ekstraksi ulang.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-white/[0.08] bg-[#0A0C0B]">
              <table className="w-full min-w-[540px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-white/[0.08] bg-[#181C19] font-mono text-[10px] font-bold uppercase tracking-widest text-zinc-400">
                    <th className="w-10 px-3 py-2.5 text-center">#</th>
                    <th className="px-3 py-2.5">Pertandingan</th>
                    <th className="px-3 py-2.5">Market Pilihan</th>
                    <th className="w-28 px-3 py-2.5">Odds</th>
                    <th className="w-12 px-2 py-2.5 text-center">Del</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {extractedRows.map((row, idx) => (
                    <tr
                      key={row.id}
                      className="transition hover:bg-[#131614]"
                    >
                      <td className="px-3 py-2 text-center font-mono text-[11px] font-semibold tabular-nums text-zinc-500">
                        {String(idx + 1).padStart(2, '0')}
                      </td>
                      <td className="px-2.5 py-2">
                        <input
                          type="text"
                          value={row.match}
                          onChange={(e) =>
                            handleUpdateRow(row.id, 'match', e.target.value)
                          }
                          placeholder="Contoh: Arsenal vs Chelsea"
                          className="w-full rounded-lg border border-white/[0.08] bg-[#181C19] px-2.5 py-1.5 text-xs font-medium text-white placeholder:text-zinc-600 outline-none focus:border-[#D4FF00]"
                        />
                        {(row.league || row.kickoffWib) && (
                          <div className="mt-1 px-0.5 font-mono text-[10px] text-zinc-500">
                            {row.league || 'Football'} •{' '}
                            {row.kickoffWib || 'TBA WIB'}
                          </div>
                        )}
                      </td>
                      <td className="px-2.5 py-2 align-top">
                        <input
                          type="text"
                          value={row.market}
                          onChange={(e) =>
                            handleUpdateRow(row.id, 'market', e.target.value)
                          }
                          placeholder="1X2 / Over 2.5 / BTTS"
                          className="w-full rounded-lg border border-white/[0.08] bg-[#181C19] px-2.5 py-1.5 text-xs text-zinc-200 placeholder:text-zinc-600 outline-none focus:border-[#D4FF00]"
                        />
                      </td>
                      <td className="px-2.5 py-2 align-top">
                        <input
                          type="number"
                          step="0.01"
                          min="1.01"
                          value={row.odds}
                          onChange={(e) =>
                            handleUpdateRow(row.id, 'odds', e.target.value)
                          }
                          className="w-full rounded-lg border border-white/[0.08] bg-[#181C19] px-2.5 py-1.5 text-right font-mono text-xs font-bold tabular-nums text-[#D4FF00] outline-none focus:border-[#D4FF00]"
                        />
                      </td>
                      <td className="px-2 py-2 text-center align-top">
                        <button
                          type="button"
                          onClick={() => handleDeleteRow(row.id)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 transition hover:bg-[#FF5A1F]/15 hover:text-[#FF5A1F]"
                          aria-label="Hapus baris"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Error Banner untuk Ekstrak / Analisis Manual */}
          {activeErrorMessage && (
            <div
              role="alert"
              className="mt-4 flex items-start justify-between gap-2 rounded-xl border border-[#FF5A1F]/40 bg-[#FF5A1F]/10 px-3.5 py-2.5 text-xs text-[#FF5A1F]"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{activeErrorMessage}</span>
              </div>
              <button
                type="button"
                onClick={clearErrors}
                aria-label="Tutup pesan error"
                className="rounded p-0.5 text-[#FF5A1F]/80 hover:text-[#FF5A1F]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {/* Pilihan Profil Risiko & Tombol Pill #D4FF00 Analisis & Susun Parlay */}
          <div className="mt-5 border-t border-white/[0.08] pt-4">
            <div className="mb-2.5 flex items-center justify-between">
              <span className="font-display text-sm font-extrabold uppercase tracking-wide text-white">
                Profil Risiko Kalibrasi AI
              </span>
              <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-[#D4FF00]">
                <Globe className="h-3 w-3" />
                GOOGLE SEARCH GROUNDING
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {RISK_PROFILES.map((profile) => {
                const active = manualRiskProfile === profile.id;
                const meta = PROFILE_META[profile.id];
                const Icon = meta.icon;

                return (
                  <button
                    key={profile.id}
                    type="button"
                    onClick={() => setManualRiskProfile(profile.id)}
                    className={`flex items-center justify-between rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                      active
                        ? meta.activeClass
                        : 'border-white/[0.08] bg-[#181C19] text-zinc-400 hover:border-white/20 hover:text-white'
                    }`}
                  >
                    <span className="flex items-center gap-1.5 font-display text-sm font-bold uppercase tracking-wide">
                      <span className="font-mono text-[11px]">{meta.num}</span>
                      <Icon className="h-3.5 w-3.5" />
                      {profile.label}
                    </span>
                    <span className="font-mono text-[11px] font-bold tabular-nums">
                      {profile.rangeLabel}
                    </span>
                  </button>
                );
              })}
            </div>

            {isBuildingParlay && (
              <div className="mt-4 flex items-center gap-2.5 rounded-xl border border-[#D4FF00]/30 bg-[#D4FF00]/[0.06] px-3.5 py-2.5 text-xs text-[#D4FF00]">
                <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                <span>
                  AI sedang mencari data xG & kabar cedera terbaru...
                </span>
              </div>
            )}

            <button
              type="button"
              onClick={handleBuildSubmit}
              disabled={isBuildingParlay || extractedRows.length === 0}
              className="group mt-4 flex w-full items-center justify-between rounded-full bg-[#D4FF00] py-2.5 pl-6 pr-2.5 text-[#0A0C0B] transition hover:bg-[#e1ff4d] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span className="font-display text-base font-black uppercase tracking-wide sm:text-lg">
                {isBuildingParlay
                  ? 'AI SEDANG MENCARI DATA XG & KABAR CEDERA...'
                  : 'ANALISIS & SUSUN PARLAY'}
              </span>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0A0C0B] text-[#D4FF00] transition-transform group-hover:translate-x-0.5">
                {isBuildingParlay ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ArrowRight className="h-4 w-4 stroke-[2.5]" />
                )}
              </span>
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
