const API_BASE_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:5000'
).replace(/\/$/, '');

const MAX_IMAGE_WIDTH = 1200;
const JPEG_QUALITY = 0.8;

/**
 * Mengubah File/Blob atau data-URL gambar menjadi Base64 JPEG ringan
 * (resize otomatis jika lebar > 1400px, kualitas JPEG 0.85).
 */
export async function compressImageToBase64(screenshotItem) {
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

    const naturalWidth = img.naturalWidth || img.width || 1200;
    const naturalHeight = img.naturalHeight || img.height || 800;

    let targetWidth = naturalWidth;
    let targetHeight = naturalHeight;

    if (naturalWidth > MAX_IMAGE_WIDTH) {
      const ratio = MAX_IMAGE_WIDTH / naturalWidth;
      targetWidth = MAX_IMAGE_WIDTH;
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

    const dataUrl = canvas.toDataURL('image/jpeg', JPEG_QUALITY);
    const base64 = dataUrl.split(',')[1] || '';

    return {
      mimeType: 'image/jpeg',
      base64,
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
      'Server sedang bangun (~30-50 detik), coba klik ulang sebentar lagi.'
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
      const wakeErr = new Error(
        'Server sedang bangun (~30-50 detik), coba klik ulang sebentar lagi.'
      );
      wakeErr.status = response.status;
      throw wakeErr;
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

export async function checkBackendHealth(signal) {
  return requestJson('/api/health', { method: 'GET', signal });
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
}) {
  const data = await requestJson('/api/swap-leg', {
    method: 'POST',
    body: JSON.stringify({
      rejectedLeg,
      currentLegs,
      availableMatches,
      riskProfile,
    }),
  });

  const leg = data?.leg || data;
  if (!leg || !leg.match) {
    throw new Error('Format respons /api/swap-leg tidak valid.');
  }

  return leg;
}

export async function previewAutoMatches({ date, leagues = [] }) {
  const data = await requestJson('/api/auto/preview-matches', {
    method: 'POST',
    body: JSON.stringify({
      date,
      leagues,
    }),
  });

  return {
    matches: Array.isArray(data?.matches) ? data.matches : [],
    totalMatches: Number(data?.totalMatches) || 0,
    availableDates: Array.isArray(data?.availableDates)
      ? data.availableDates
      : [],
    remainingQuota: data?.remainingQuota ?? null,
  };
}

export async function generateAutoTicket({
  date,
  leagues = [],
  riskProfile = 'balanced',
  targetLegs = 5,
  preferredMarkets = [],
}) {
  const data = await requestJson('/api/generate-auto', {
    method: 'POST',
    body: JSON.stringify({
      date,
      leagues,
      riskProfile,
      targetLegs,
      preferredMarkets,
    }),
  });

  if (!data || !Array.isArray(data.legs)) {
    throw new Error('Format respons /api/generate-auto tidak valid.');
  }

  return data;
}
