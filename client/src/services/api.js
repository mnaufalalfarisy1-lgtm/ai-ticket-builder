const API_BASE_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:5000'
).replace(/\/$/, '');

const MAX_IMAGE_WIDTH = 1200;
const JPEG_QUALITY = 0.8;

/**
 * Mengubah File/Blob atau data-URL gambar menjadi Base64 JPEG ringan
 * (default: max 1200px, kualitas 0.8; FC 26: max 1080px, kualitas 0.72 agar aman < 4.5MB di Vercel).
 */
export async function compressImageToBase64(
  screenshotItem,
  { maxWidth = MAX_IMAGE_WIDTH, quality = JPEG_QUALITY } = {}
) {
  const sourceUrl = screenshotItem?.file
    ? URL.createObjectURL(screenshotItem.file)
    : screenshotItem?.previewUrl;

  if (!sourceUrl) {
    throw new Error('Sumber gambar screenshot tidak valid.');
  }

  const shouldRevoke = Boolean(screenshotItem?.file);

  try {
    const img = await new Promise((resolve, reject) => {
      const imageEl = new Image();
      imageEl.onload = () => resolve(imageEl);
      imageEl.onerror = () =>
        reject(new Error(`Gagal memuat gambar "${screenshotItem?.name || 'screenshot'}".`));
      imageEl.src = sourceUrl;
    });

    const naturalWidth = img.naturalWidth || img.width || maxWidth;
    const naturalHeight = img.naturalHeight || img.height || 800;

    let targetWidth = naturalWidth;
    let targetHeight = naturalHeight;

    if (naturalWidth > maxWidth) {
      const ratio = maxWidth / naturalWidth;
      targetWidth = maxWidth;
      targetHeight = Math.max(1, Math.round(naturalHeight * ratio));
    }

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Browser tidak mendukung Canvas 2D untuk kompresi gambar.');
    }

    ctx.fillStyle = '#0A0C0B';
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

    const dataUrl = canvas.toDataURL('image/jpeg', quality);
    const base64 = dataUrl.split(',')[1] || '';

    return {
      mimeType: 'image/jpeg',
      base64,
      byteLength: base64.length,
    };
  } finally {
    if (shouldRevoke) {
      URL.revokeObjectURL(sourceUrl);
    }
  }
}

async function requestJson(endpoint, options = {}) {
  const url = `${API_BASE_URL}${endpoint}`;

  let response;
  try {
    response = await fetch(url, {
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
      ...options,
    });
  } catch {
    throw new Error(
      'Gagal terhubung ke server API. Periksa koneksi internet Anda lalu coba lagi.'
    );
  }

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    if (response.status === 413) {
      const sizeErr = new Error(
        'Ukuran total screenshot melebihi batas payload 4.5MB. Kurangi jumlah gambar sekali kirim.'
      );
      sizeErr.status = 413;
      throw sizeErr;
    }

    if (!payload && [502, 503, 504].includes(response.status)) {
      const timeoutErr = new Error(
        'Server API sedang sibuk atau melewati batas waktu (timeout). Silakan coba lagi sebentar.'
      );
      timeoutErr.status = response.status;
      throw timeoutErr;
    }

    const serverMsg =
      payload?.error ||
      payload?.message ||
      `Request gagal dengan status HTTP ${response.status}.`;
    const err = new Error(serverMsg);
    err.status = response.status;
    err.data = payload;
    throw err;
  }

  return payload;
}

export async function extractOddsFromBackend({ screenshots = [], rawText = '' }) {
  const compressedImages = await Promise.all(
    screenshots.map((shot) => compressImageToBase64(shot))
  );

  const data = await requestJson('/api/extract-odds', {
    method: 'POST',
    body: JSON.stringify({
      images: compressedImages,
      rawText,
    }),
  });

  return Array.isArray(data) ? data : data?.matches || [];
}

export async function analyzeManualWithBackend({
  matches = [],
  riskProfile = 'balanced',
  targetLegs,
}) {
  const data = await requestJson('/api/analyze-manual', {
    method: 'POST',
    body: JSON.stringify({
      matches,
      riskProfile,
      targetLegs,
    }),
  });

  if (!data || !Array.isArray(data.legs)) {
    throw new Error('Format respons /api/analyze-manual tidak valid.');
  }

  return data;
}

export async function swapLegWithBackend({
  rejectedLeg,
  currentLegs = [],
  availableMatches = [],
  riskProfile = 'balanced',
  dates = [],
  selectedMarkets = [],
  includeCorners = false,
}) {
  const data = await requestJson('/api/swap-leg', {
    method: 'POST',
    body: JSON.stringify({
      rejectedLeg,
      currentLegs,
      availableMatches,
      riskProfile,
      dates,
      selectedMarkets,
      includeCorners,
    }),
  });

  const leg = data?.leg || data;
  if (!leg || !leg.match) {
    throw new Error('Format respons /api/swap-leg tidak valid.');
  }

  return leg;
}

export async function previewAutoMatches({ dates = [], date, leagues = [] }) {
  const finalDates =
    Array.isArray(dates) && dates.length > 0 ? dates : date ? [date] : [];

  const data = await requestJson('/api/matches', {
    method: 'POST',
    body: JSON.stringify({
      dates: finalDates,
      leagues,
    }),
  });

  return {
    matches: Array.isArray(data?.matches) ? data.matches : [],
    totalMatches: Number(data?.totalMatches) || 0,
    dates: Array.isArray(data?.dates) ? data.dates : finalDates,
    availableDates: Array.isArray(data?.availableDates)
      ? data.availableDates
      : [],
    remainingQuota: data?.remainingQuota ?? null,
  };
}

export async function generateAutoTicket({
  dates = [],
  date,
  leagues = [],
  riskProfile = 'balanced',
  targetLegs = 5,
  selectedMarkets = [],
  includeCorners = false,
}) {
  const finalDates =
    Array.isArray(dates) && dates.length > 0 ? dates : date ? [date] : [];

  const data = await requestJson('/api/generate-auto', {
    method: 'POST',
    body: JSON.stringify({
      dates: finalDates,
      leagues,
      riskProfile,
      targetLegs,
      selectedMarkets,
      includeCorners,
    }),
  });

  if (!data || !Array.isArray(data.legs)) {
    throw new Error('Format respons /api/generate-auto tidak valid.');
  }

  return data;
}

// =========================================================================
// FC 26 SIMULASI (CPU vs CPU) API HELPERS
// =========================================================================

export async function extractFc26Matches({
  screenshots = [],
  rawText = '',
}) {
  const limitedShots = Array.isArray(screenshots) ? screenshots.slice(0, 12) : [];
  const compressedImages = await Promise.all(
    limitedShots.map(async (shot) => {
      if (shot?.compressed?.base64) {
        return {
          mimeType: shot.compressed.mimeType || 'image/jpeg',
          base64: shot.compressed.base64,
        };
      }
      const res = await compressImageToBase64(shot, {
        maxWidth: 960,
        quality: 0.68,
      });
      return { mimeType: res.mimeType, base64: res.base64 };
    })
  );

  const data = await requestJson('/api/fc26/extract', {
    method: 'POST',
    body: JSON.stringify({
      images: compressedImages,
      rawText,
    }),
  });

  return Array.isArray(data?.matches)
    ? data.matches
    : Array.isArray(data)
      ? data
      : [];
}

export async function analyzeFc26Parlay({
  matches = [],
  matchFormat = 'Club / League (Standard)',
  riskProfile = 'balanced',
  legCount = 3,
  targetOdds = '',
  selectedMarkets = [],
}) {
  const data = await requestJson('/api/fc26/analyze', {
    method: 'POST',
    body: JSON.stringify({
      matches,
      matchFormat,
      riskProfile,
      legCount,
      targetOdds,
      selectedMarkets,
    }),
  });

  if (!data || !Array.isArray(data.legs)) {
    throw new Error('Format respons /api/fc26/analyze tidak valid.');
  }

  return data;
}

export async function swapFc26Leg({
  rejectedLeg,
  currentLegs = [],
  availableMatches = [],
  matchFormat = 'Club / League (Standard)',
  riskProfile = 'balanced',
  selectedMarkets = [],
}) {
  const data = await requestJson('/api/fc26/swap-leg', {
    method: 'POST',
    body: JSON.stringify({
      rejectedLeg,
      currentLegs,
      availableMatches,
      matchFormat,
      riskProfile,
      selectedMarkets,
    }),
  });

  const leg = data?.leg || data;
  if (!leg || !leg.match) {
    throw new Error('Format respons /api/fc26/swap-leg tidak valid.');
  }

  return leg;
}
