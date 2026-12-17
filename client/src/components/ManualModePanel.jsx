import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ClipboardPaste,
  FileImage,
  Loader2,
  ScanSearch,
  Shield,
  Sparkles,
  Trash2,
  TrendingUp,
  Upload,
  X,
  Zap,
} from 'lucide-react';
import {
  extractManualMatches,
  RISK_PROFILES,
} from '../data/mockData';

const PROFILE_ICONS = {
  safe: Shield,
  balanced: TrendingUp,
  longshot: Zap,
};

function createSampleScreenshotDataUrl() {
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="320" height="190" viewBox="0 0 320 190">
      <rect width="320" height="190" fill="#111114" rx="8"/>
      <rect x="14" y="14" width="292" height="24" rx="4" fill="#18181b"/>
      <text x="24" y="30" fill="#34d399" font-family="monospace" font-size="11" font-weight="bold">SPORTSBOOK SLIP SNAPSHOT</text>
      <text x="20" y="64" fill="#e4e4e7" font-family="sans-serif" font-size="11">Arsenal vs Chelsea</text>
      <text x="255" y="64" fill="#34d399" font-family="monospace" font-size="11">1.84</text>
      <line x1="16" y1="76" x2="304" y2="76" stroke="#27272a"/>
      <text x="20" y="98" fill="#e4e4e7" font-family="sans-serif" font-size="11">Real Madrid vs Sevilla • O2.5</text>
      <text x="255" y="98" fill="#34d399" font-family="monospace" font-size="11">1.72</text>
      <line x1="16" y1="110" x2="304" y2="110" stroke="#27272a"/>
      <text x="20" y="132" fill="#e4e4e7" font-family="sans-serif" font-size="11">Inter Milan vs Napoli • BTTS</text>
      <text x="255" y="132" fill="#34d399" font-family="monospace" font-size="11">1.78</text>
      <line x1="16" y1="144" x2="304" y2="144" stroke="#27272a"/>
      <text x="20" y="168" fill="#a1a1aa" font-family="monospace" font-size="10">OCR Ready • 3+ Matches</text>
    </svg>
  `.trim();
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export default function ManualModePanel({
  isActive,
  onBuildParlay,
  isBuildingParlay,
}) {
  const [textInput, setTextInput] = useState('');
  const [screenshots, setScreenshots] = useState([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isExtracting, setIsExtracting] = useState(false);
  const [extractedRows, setExtractedRows] = useState([]);
  const [hasExtracted, setHasExtracted] = useState(false);
  const [manualRiskProfile, setManualRiskProfile] = useState('balanced');
  const [validationMsg, setValidationMsg] = useState('');
  const [pastePulse, setPastePulse] = useState(false);

  const fileInputRef = useRef(null);
  const screenshotsRef = useRef(screenshots);

  useEffect(() => {
    screenshotsRef.current = screenshots;
  }, [screenshots]);

  // Bersihkan Object URL saat unmount agar tidak memory leak
  useEffect(() => {
    return () => {
      screenshotsRef.current.forEach((item) => {
        if (item.isObjectUrl) URL.revokeObjectURL(item.previewUrl);
      });
    };
  }, []);

  const addImageFiles = useCallback((fileList, source = 'file') => {
    const validFiles = Array.from(fileList).filter((file) =>
      file.type.startsWith('image/')
    );
    if (validFiles.length === 0) return;

    const newItems = validFiles.map((file, index) => {
      const previewUrl = URL.createObjectURL(file);
      return {
        id: `img-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 6)}`,
        name:
          file.name && file.name !== 'image.png'
            ? file.name
            : `Clipboard_Slip_${new Date().toLocaleTimeString('id-ID', {
                hour12: false,
              }).replaceAll(':', '')}.png`,
        sizeLabel: `${Math.max(1, Math.round(file.size / 1024))} KB`,
        previewUrl,
        isObjectUrl: true,
        source,
      };
    });

    setScreenshots((prev) => [...prev, ...newItems]);
    setValidationMsg('');
    if (source === 'clipboard') {
      setPastePulse(true);
      setTimeout(() => setPastePulse(false), 1400);
    }
  }, []);

  // Dukungan Ctrl+V (paste gambar dari clipboard) di mana saja saat Tab Mode Manual aktif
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
        name: `sportsbook_slip_sample_${prev.length + 1}.svg`,
        sizeLabel: '18 KB',
        previewUrl: createSampleScreenshotDataUrl(),
        isObjectUrl: false,
        source: 'sample',
      },
    ]);
    setValidationMsg('');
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
    setValidationMsg('');
  };

  const handleExtract = () => {
    if (!textInput.trim() && screenshots.length === 0) {
      setValidationMsg(
        'Isi daftar laga di kolom teks atau upload / Ctrl+V minimal 1 screenshot terlebih dahulu.'
      );
      return;
    }

    setValidationMsg('');
    setIsExtracting(true);

    setTimeout(() => {
      const rows = extractManualMatches({
        textInput,
        screenshotCount: screenshots.length,
      });
      setExtractedRows(rows);
      setHasExtracted(true);
      setIsExtracting(false);
    }, 950);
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
    setExtractedRows((prev) => [
      ...prev,
      {
        id: `manual-add-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        league: 'Custom Input',
        kickoffWib: '21:00 WIB',
        match: '',
        selection: '1X2 (Home)',
        odds: '1.80',
        source: 'manual',
      },
    ]);
  };

  const handleBuildSubmit = () => {
    const validRows = extractedRows.filter((r) => r.match.trim().length > 0);
    if (validRows.length === 0) {
      setValidationMsg('Tambahkan minimal 1 nama pertandingan yang valid sebelum menyusun parlay.');
      return;
    }
    setValidationMsg('');
    onBuildParlay({
      rows: validRows,
      riskProfile: manualRiskProfile,
    });
  };

  return (
    <div className="space-y-6">
      {/* 1. Input Teks Opsional */}
      <section className="rounded-xl border border-zinc-800/80 bg-[#121215] p-4 sm:p-5">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-zinc-100">
              Daftar Laga Manual (Opsional)
            </h2>
            <p className="mt-0.5 text-xs text-zinc-500">
              Ketik atau paste 1 baris per laga. Format bebas atau pakai pemisah{' '}
              <code className="rounded bg-zinc-900 px-1 py-0.5 font-mono text-[11px] text-zinc-300">
                Tim A vs Tim B | Market | Odds
              </code>
            </p>
          </div>
          <div className="flex items-center gap-2">
            {textInput && (
              <button
                type="button"
                onClick={() => setTextInput('')}
                className="rounded-md px-2 py-1 text-[11px] font-medium text-zinc-500 transition hover:bg-zinc-800 hover:text-zinc-200"
              >
                Bersihkan
              </button>
            )}
            <button
              type="button"
              onClick={handleFillSampleText}
              className="rounded-md border border-zinc-800 bg-zinc-950 px-2.5 py-1 text-[11px] font-medium text-zinc-300 transition hover:border-zinc-700 hover:text-zinc-100"
            >
              Isi Contoh Teks
            </button>
          </div>
        </div>

        <textarea
          rows={4}
          value={textInput}
          onChange={(e) => {
            setTextInput(e.target.value);
            if (validationMsg) setValidationMsg('');
          }}
          placeholder={`Arsenal vs Chelsea | 1X2 (Home) | 1.82\nReal Madrid vs Sevilla | Over 2.5 Goals | 1.66\nInter Milan vs Napoli | BTTS Yes | 1.76`}
          className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 font-mono text-xs leading-relaxed text-zinc-100 placeholder:text-zinc-600 outline-none transition focus:border-zinc-600"
        />
      </section>

      {/* 2. Area Upload Multi-Screenshot (Klik + Drag & Drop + Ctrl+V) */}
      <section className="rounded-xl border border-zinc-800/80 bg-[#121215] p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-zinc-100">
              Upload Screenshot Odds Sportsbook
            </h2>
            <p className="mt-0.5 text-xs text-zinc-500">
              Mendukung banyak gambar sekaligus via file picker, drag & drop, atau clipboard.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 font-mono text-[11px] transition ${
                pastePulse
                  ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                  : 'border-zinc-800 bg-zinc-950 text-zinc-400'
              }`}
            >
              <ClipboardPaste className="h-3 w-3 text-emerald-400" />
              {pastePulse ? 'Screenshot Ditempel!' : 'Ctrl+V Ready'}
            </span>
            <button
              type="button"
              onClick={handleAddSampleScreenshot}
              className="rounded-md border border-zinc-800 bg-zinc-950 px-2.5 py-1 text-[11px] font-medium text-zinc-300 transition hover:border-zinc-700 hover:text-zinc-100"
            >
              + Sample Slip
            </button>
          </div>
        </div>

        {/* Dropzone */}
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
          className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed px-4 py-7 text-center transition ${
            isDragging
              ? 'border-emerald-400/70 bg-emerald-500/10'
              : 'border-zinc-700/80 bg-zinc-950/60 hover:border-zinc-600 hover:bg-zinc-950'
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

          <div className="mb-2.5 flex h-10 w-10 items-center justify-center rounded-xl border border-zinc-800 bg-[#121215]">
            <Upload className="h-4 w-4 text-zinc-300" />
          </div>
          <p className="text-xs font-medium text-zinc-200">
            Klik untuk pilih gambar, seret file ke sini, atau tekan{' '}
            <kbd className="rounded border border-zinc-700 bg-zinc-900 px-1.5 py-0.5 font-mono text-[11px] text-zinc-200">
              Ctrl + V
            </kbd>
          </p>
          <p className="mt-1 text-[11px] text-zinc-500">
            PNG, JPG, WebP • Multi-screenshot diperbolehkan
          </p>
        </div>

        {/* Thumbnail Previews */}
        {screenshots.length > 0 && (
          <div className="mt-4">
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="font-medium text-zinc-300">
                Screenshot Terlampir (
                <span className="font-mono tabular-nums text-emerald-400">
                  {screenshots.length}
                </span>
                )
              </span>
              <button
                type="button"
                onClick={() => {
                  screenshots.forEach((item) => {
                    if (item.isObjectUrl) URL.revokeObjectURL(item.previewUrl);
                  });
                  setScreenshots([]);
                }}
                className="text-[11px] text-zinc-500 transition hover:text-rose-400"
              >
                Hapus Semua
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {screenshots.map((shot) => (
                <div
                  key={shot.id}
                  className="group relative overflow-hidden rounded-lg border border-zinc-800 bg-zinc-950"
                >
                  <div className="aspect-[16/10] w-full overflow-hidden bg-zinc-900">
                    <img
                      src={shot.previewUrl}
                      alt={shot.name}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveScreenshot(shot.id)}
                    className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-md border border-zinc-700/80 bg-zinc-950/90 text-zinc-300 transition hover:border-rose-500/50 hover:bg-rose-500/20 hover:text-rose-300"
                    aria-label={`Hapus ${shot.name}`}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                  <div className="flex items-center justify-between gap-1.5 border-t border-zinc-800/80 px-2 py-1.5">
                    <div className="flex min-w-0 items-center gap-1">
                      <FileImage className="h-3 w-3 shrink-0 text-zinc-500" />
                      <span className="truncate text-[10px] text-zinc-300">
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

        {/* Inline Validation Warning */}
        {validationMsg && (
          <div className="mt-3 flex items-center gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{validationMsg}</span>
          </div>
        )}

        {/* Tombol Ekstrak Match & Odds */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <span className="text-[11px] text-zinc-500">
            Hasil ekstraksi dapat diedit langsung sebelum dianalisis AI.
          </span>
          <button
            type="button"
            onClick={handleExtract}
            disabled={isExtracting}
            className="inline-flex items-center gap-2 rounded-xl border border-zinc-700 bg-zinc-100 px-4 py-2.5 text-xs font-semibold text-zinc-950 transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-70"
          >
            {isExtracting ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Mengekstrak Match & Odds...</span>
              </>
            ) : (
              <>
                <ScanSearch className="h-3.5 w-3.5" />
                <span>Ekstrak Match & Odds</span>
              </>
            )}
          </button>
        </div>
      </section>

      {/* 3. Tabel Preview Hasil Ekstraksi */}
      {hasExtracted && (
        <section className="rounded-xl border border-zinc-800/80 bg-[#121215] p-4 sm:p-5">
          <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-zinc-100">
                Tabel Preview Hasil Ekstraksi
              </h2>
              <p className="mt-0.5 text-xs text-zinc-500">
                Edit nama pertandingan, market, atau angka odds sesuai platform Anda.
              </p>
            </div>
            <button
              type="button"
              onClick={handleAddManualRow}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-zinc-700 hover:bg-zinc-900"
            >
              <span>+ Tambah Baris Manual</span>
            </button>
          </div>

          {extractedRows.length === 0 ? (
            <div className="rounded-lg border border-zinc-800/80 bg-zinc-950/60 px-4 py-6 text-center text-xs text-zinc-500">
              Belum ada baris laga. Klik{' '}
              <span className="font-medium text-zinc-300">+ Tambah Baris Manual</span>{' '}
              atau jalankan ekstraksi ulang.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-zinc-800/80">
              <table className="w-full min-w-[540px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-zinc-800/80 bg-zinc-950 text-[11px] font-medium uppercase tracking-wider text-zinc-500">
                    <th className="px-3 py-2.5">Pertandingan</th>
                    <th className="px-3 py-2.5">Market Pilihan</th>
                    <th className="w-28 px-3 py-2.5">Odds</th>
                    <th className="w-12 px-2 py-2.5 text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/70 bg-[#121215]">
                  {extractedRows.map((row) => (
                    <tr
                      key={row.id}
                      className="transition hover:bg-zinc-900/40"
                    >
                      <td className="px-2.5 py-2">
                        <input
                          type="text"
                          value={row.match}
                          onChange={(e) =>
                            handleUpdateRow(row.id, 'match', e.target.value)
                          }
                          placeholder="Contoh: Arsenal vs Chelsea"
                          className="w-full rounded-md border border-zinc-800/80 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-600 outline-none focus:border-zinc-600"
                        />
                      </td>
                      <td className="px-2.5 py-2">
                        <input
                          type="text"
                          value={row.selection}
                          onChange={(e) =>
                            handleUpdateRow(row.id, 'selection', e.target.value)
                          }
                          placeholder="1X2 / Over 2.5 / BTTS"
                          className="w-full rounded-md border border-zinc-800/80 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-200 placeholder:text-zinc-600 outline-none focus:border-zinc-600"
                        />
                      </td>
                      <td className="px-2.5 py-2">
                        <input
                          type="number"
                          step="0.01"
                          min="1.01"
                          value={row.odds}
                          onChange={(e) =>
                            handleUpdateRow(row.id, 'odds', e.target.value)
                          }
                          className="w-full rounded-md border border-zinc-800/80 bg-zinc-950 px-2.5 py-1.5 font-mono text-xs font-medium tabular-nums text-emerald-400 outline-none focus:border-zinc-600"
                        />
                      </td>
                      <td className="px-2 py-2 text-center">
                        <button
                          type="button"
                          onClick={() => handleDeleteRow(row.id)}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-zinc-500 transition hover:bg-rose-500/15 hover:text-rose-400"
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

          {/* Profil Risiko & Tombol Analisis & Susun Parlay */}
          <div className="mt-5 border-t border-zinc-800/80 pt-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-semibold text-zinc-200">
                Profil Risiko Kalibrasi AI
              </span>
              <span className="text-[11px] text-zinc-500">
                Menyesuaikan skor confidence & bobot analisis
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {RISK_PROFILES.map((profile) => {
                const active = manualRiskProfile === profile.id;
                const Icon = PROFILE_ICONS[profile.id];
                const activeClass =
                  profile.id === 'safe'
                    ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-300'
                    : profile.id === 'balanced'
                    ? 'border-amber-500/50 bg-amber-500/10 text-amber-300'
                    : 'border-rose-500/50 bg-rose-500/10 text-rose-300';

                return (
                  <button
                    key={profile.id}
                    type="button"
                    onClick={() => setManualRiskProfile(profile.id)}
                    className={`flex items-center justify-between rounded-lg border px-3 py-2 text-xs transition ${
                      active
                        ? activeClass
                        : 'border-zinc-800/80 bg-zinc-950/60 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                    }`}
                  >
                    <span className="flex items-center gap-1.5 font-medium">
                      <Icon className="h-3.5 w-3.5" />
                      {profile.label}
                    </span>
                    <span className="font-mono text-[11px] tabular-nums opacity-85">
                      {profile.rangeLabel}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={handleBuildSubmit}
                disabled={isBuildingParlay || extractedRows.length === 0}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
              >
                {isBuildingParlay ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Menyusun Parlay...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    <span>Analisis & Susun Parlay</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
