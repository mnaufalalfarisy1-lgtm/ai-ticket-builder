import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import {
  analyzeManualParlay,
  extractOddsFromInput,
  generateAutoParlayWithAI,
  swapSingleLeg,
} from './services/geminiService.js';
import {
  analyzeFc26Parlay,
  extractFc26Matches,
  swapFc26Leg,
} from './services/fc26GeminiService.js';
import { getMatchesByDateAndLeagues } from './services/oddsService.js';

const app = express();
const PORT = process.env.PORT || 5000;

const rawFrontendUrl = process.env.FRONTEND_URL?.trim();
const allowedOrigins = rawFrontendUrl
  ? Array.from(
      new Set([
        'http://localhost:5173',
        ...rawFrontendUrl
          .split(',')
          .map((u) => u.trim().replace(/\/+$/, ''))
          .filter(Boolean),
      ])
    )
  : null;

app.use(
  cors(
    allowedOrigins
      ? {
          origin(origin, callback) {
            if (!origin) return callback(null, true);
            const normalizedOrigin = origin.replace(/\/+$/, '');
            if (allowedOrigins.includes(normalizedOrigin)) {
              return callback(null, true);
            }
            return callback(
              new Error(`CORS: Origin ${origin} tidak diizinkan.`)
            );
          },
        }
      : undefined
  )
);
app.use(express.json({ limit: '5mb' }));

// 1. Health check endpoint
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    message: 'AI Parlay Backend Ready',
  });
});

// 2. Ekstrak Match & Odds dari multi-screenshot + teks manual via Gemini Vision
app.post('/api/extract-odds', async (req, res) => {
  try {
    const { images = [], rawText = '' } = req.body || {};

    const hasImages = Array.isArray(images) && images.length > 0;
    const hasText = typeof rawText === 'string' && rawText.trim().length > 0;

    if (!hasImages && !hasText) {
      return res.status(400).json({
        error: 'Harap kirim minimal 1 gambar screenshot atau teks daftar pertandingan.',
      });
    }

    const extractedMatches = await extractOddsFromInput({
      images: hasImages ? images : [],
      rawText: hasText ? rawText : '',
    });

    return res.json(extractedMatches);
  } catch (error) {
    console.error('[/api/extract-odds] Error:', error);
    const status = error.statusCode || 500;
    return res.status(status).json({
      error:
        error.message || 'Gagal mengekstrak match & odds dari input Anda.',
    });
  }
});

// 3. Analisis 5 Pilar & Susun Parlay dari data manual via Tavily Search + Gemini
app.post('/api/analyze-manual', async (req, res) => {
  try {
    const {
      matches = [],
      riskProfile = 'balanced',
      targetLegs,
    } = req.body || {};

    if (!Array.isArray(matches) || matches.length === 0) {
      return res.status(400).json({
        error: 'Daftar pertandingan (matches) tidak boleh kosong.',
      });
    }

    const result = await analyzeManualParlay({
      matches,
      riskProfile,
      targetLegs,
    });

    return res.json(result);
  } catch (error) {
    console.error('[/api/analyze-manual] Error:', error);
    const status = error.statusCode || 500;
    return res.status(status).json({
      error:
        error.message ||
        'Gagal menganalisis pertandingan dengan Tavily Search & Gemini.',
    });
  }
});

// 4. Swap/Reroll 1 leg via Tavily Search + Gemini
app.post('/api/swap-leg', async (req, res) => {
  try {
    const {
      rejectedLeg,
      currentLegs = [],
      availableMatches = [],
      riskProfile = 'balanced',
      dates,
      date,
      selectedMarkets,
      includeCorners = false,
    } = req.body || {};

    if (!rejectedLeg || !rejectedLeg.match) {
      return res.status(400).json({
        error: 'Data rejectedLeg wajib disertakan untuk menukar leg.',
      });
    }

    const effectiveDates =
      Array.isArray(dates) && dates.length > 0 ? dates : date ? [date] : [];

    const replacementLeg = await swapSingleLeg({
      rejectedLeg,
      currentLegs,
      availableMatches,
      riskProfile,
      dates: effectiveDates,
      selectedMarkets,
      includeCorners: Boolean(includeCorners),
    });

    return res.json(replacementLeg);
  } catch (error) {
    console.error('[/api/swap-leg] Error:', error);
    const status = error.statusCode || 500;
    return res.status(status).json({
      error: error.message || 'Gagal mencari leg pengganti dari Gemini AI.',
    });
  }
});

// 5. Mode Auto: Preview jadwal & odds real per multi-tanggal WIB (POST /api/matches & alias /api/auto/preview-matches)
async function handlePreviewMatches(req, res) {
  try {
    const { dates, date, leagues = [] } = req.body || {};

    if (!Array.isArray(leagues) || leagues.length === 0) {
      return res.status(400).json({
        error: 'Pilih minimal 1 liga terlebih dahulu.',
      });
    }

    const result = await getMatchesByDateAndLeagues({ dates, date, leagues });
    return res.json({
      matches: result.matches,
      totalMatches: result.totalMatches,
      dates: result.dates,
      availableDates: result.availableDates,
      remainingQuota: result.remainingQuota,
    });
  } catch (error) {
    console.error('[/api/matches] Error:', error);
    const status = error.statusCode || 500;
    return res.status(status).json({
      error: error.message || 'Gagal memeriksa jadwal dari The Odds API.',
    });
  }
}

app.post('/api/matches', handlePreviewMatches);
app.post('/api/auto/preview-matches', handlePreviewMatches);

// 6. Mode Auto: Generate tiket AI dari jadwal & odds real The Odds API (multi-date + expanded markets)
app.post('/api/generate-auto', async (req, res) => {
  try {
    const {
      dates,
      date,
      leagues = [],
      riskProfile = 'balanced',
      targetLegs = 5,
      selectedMarkets,
      preferredMarkets,
      includeCorners = false,
    } = req.body || {};

    if (!Array.isArray(leagues) || leagues.length === 0) {
      return res.status(400).json({
        error: 'Pilih minimal 1 liga terlebih dahulu.',
      });
    }

    const oddsData = await getMatchesByDateAndLeagues({ dates, date, leagues });

    if (oddsData.matches.length === 0) {
      return res.status(404).json({
        error: `Tidak ditemukan jadwal pertandingan pada tanggal ${oddsData.dates.join(', ')} WIB untuk liga yang dipilih.`,
        availableDates: oddsData.availableDates,
        remainingQuota: oddsData.remainingQuota,
      });
    }

    const aiResult = await generateAutoParlayWithAI({
      dates: oddsData.dates,
      date: oddsData.date,
      matches: oddsData.matches,
      riskProfile,
      targetLegs,
      selectedMarkets,
      preferredMarkets,
      includeCorners: Boolean(includeCorners),
    });

    return res.json({
      legs: aiResult.legs,
      totalOdds: aiResult.totalOdds,
      riskManagement: aiResult.riskManagement,
      backupLegs: aiResult.backupLegs,
      availableMatches: aiResult.availableMatches,
      remainingQuota: oddsData.remainingQuota,
      researchCount: aiResult.researchCount,
    });
  } catch (error) {
    console.error('[/api/generate-auto] Error:', error);
    const status = error.statusCode || 500;
    return res.status(status).json({
      error:
        error.message ||
        'Gagal menyusun tiket parlay otomatis dengan The Odds API & Gemini.',
    });
  }
});

// =========================================================================
// FC 26 SIMULASI (CPU vs CPU — Club & League Matches)
// =========================================================================

// 7. Ekstrak laga, multi-market odds, Team stats 1xBet, Standings, H2H & 5 laga terakhir (maks 12 SS)
app.post('/api/fc26/extract', async (req, res) => {
  try {
    const { images = [], rawText = '' } = req.body || {};

    const hasImages = Array.isArray(images) && images.length > 0;
    const hasText = typeof rawText === 'string' && rawText.trim().length > 0;

    if (!hasImages && !hasText) {
      return res.status(400).json({
        error: 'Harap kirim minimal 1 gambar screenshot atau teks daftar laga FC 26.',
      });
    }

    if (hasImages && images.length > 12) {
      return res.status(400).json({
        error: 'Maksimal 12 screenshot FC 26 per ekstraksi.',
      });
    }

    const matches = await extractFc26Matches({
      images: hasImages ? images : [],
      rawText: hasText ? rawText : '',
    });

    return res.json({ matches });
  } catch (error) {
    console.error('[/api/fc26/extract] Error:', error);
    const status = error.statusCode || 500;
    return res.status(status).json({
      error: error.message || 'Gagal mengekstrak jadwal & H2H FC 26.',
    });
  }
});

// 8. Analisis 5 Pilar FC 26 (CPU vs CPU + Tavily Rating) & Susun Parlay
app.post('/api/fc26/analyze', async (req, res) => {
  try {
    const {
      matches = [],
      matchFormat = 'Club / League (Standard)',
      riskProfile = 'balanced',
      legCount = 3,
      targetOdds = '',
      selectedMarkets,
    } = req.body || {};

    if (!Array.isArray(matches) || matches.length === 0) {
      return res.status(400).json({
        error: 'Daftar pertandingan FC 26 tidak boleh kosong.',
      });
    }

    const result = await analyzeFc26Parlay({
      matches,
      matchFormat,
      riskProfile,
      legCount,
      targetOdds,
      selectedMarkets,
    });

    return res.json(result);
  } catch (error) {
    console.error('[/api/fc26/analyze] Error:', error);
    const status = error.statusCode || 500;
    return res.status(status).json({
      error: error.message || 'Gagal menganalisis tiket parlay FC 26.',
    });
  }
});

// 9. Swap / Reroll 1 leg FC 26 dari pool availableMatches
app.post('/api/fc26/swap-leg', async (req, res) => {
  try {
    const {
      rejectedLeg,
      currentLegs = [],
      availableMatches = [],
      matchFormat = 'Club / League (Standard)',
      riskProfile = 'balanced',
      selectedMarkets,
    } = req.body || {};

    if (!rejectedLeg) {
      return res.status(400).json({
        error: 'Data leg FC 26 yang ingin ditukar wajib dikirim.',
      });
    }

    const newLeg = await swapFc26Leg({
      rejectedLeg,
      currentLegs,
      availableMatches,
      matchFormat,
      riskProfile,
      selectedMarkets,
    });

    return res.json(newLeg);
  } catch (error) {
    console.error('[/api/fc26/swap-leg] Error:', error);
    const status = error.statusCode || 500;
    return res.status(status).json({
      error: error.message || 'Gagal menukar leg FC 26.',
    });
  }
});

// Error middleware untuk payload terlalu besar (>5mb) atau JSON rusak
app.use((err, _req, res, _next) => {
  if (err?.type === 'entity.too.large') {
    return res.status(413).json({
      error: 'Ukuran gambar melebihi batas 5MB. Kurangi jumlah atau resolusi screenshot.',
    });
  }
  if (err instanceof SyntaxError && 'body' in err) {
    return res.status(400).json({
      error: 'Format JSON request tidak valid.',
    });
  }
  if (typeof err?.message === 'string' && err.message.startsWith('CORS:')) {
    return res.status(403).json({
      error: err.message,
    });
  }
  console.error('[Server Error]:', err);
  return res.status(500).json({
    error: err?.message || 'Terjadi kesalahan internal pada server.',
  });
});

if (!process.env.VERCEL) {
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AI Parlay Backend listening on http://0.0.0.0:${PORT}`);
  });
}

export default app;
