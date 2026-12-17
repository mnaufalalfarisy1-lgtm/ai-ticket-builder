import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import {
  analyzeManualParlay,
  extractOddsFromInput,
  generateAutoParlayWithAI,
  swapSingleLeg,
} from './services/geminiService.js';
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
app.use(express.json({ limit: '20mb' }));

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
    } = req.body || {};

    if (!rejectedLeg || !rejectedLeg.match) {
      return res.status(400).json({
        error: 'Data rejectedLeg wajib disertakan untuk menukar leg.',
      });
    }

    const replacementLeg = await swapSingleLeg({
      rejectedLeg,
      currentLegs,
      availableMatches,
      riskProfile,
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

// 5. Mode Auto: Preview jadwal & odds real per tanggal WIB (via 60m local cache)
app.post('/api/auto/preview-matches', async (req, res) => {
  try {
    const { date, leagues = [] } = req.body || {};

    if (!Array.isArray(leagues) || leagues.length === 0) {
      return res.status(400).json({
        error: 'Pilih minimal 1 liga terlebih dahulu.',
      });
    }

    const result = await getMatchesByDateAndLeagues({ date, leagues });
    return res.json({
      matches: result.matches,
      totalMatches: result.totalMatches,
      availableDates: result.availableDates,
      remainingQuota: result.remainingQuota,
    });
  } catch (error) {
    console.error('[/api/auto/preview-matches] Error:', error);
    const status = error.statusCode || 500;
    return res.status(status).json({
      error: error.message || 'Gagal memeriksa jadwal dari The Odds API.',
    });
  }
});

// 6. Mode Auto: Generate tiket AI dari jadwal & odds real The Odds API
app.post('/api/generate-auto', async (req, res) => {
  try {
    const {
      date,
      leagues = [],
      riskProfile = 'balanced',
      targetLegs = 5,
      preferredMarkets = [],
    } = req.body || {};

    if (!Array.isArray(leagues) || leagues.length === 0) {
      return res.status(400).json({
        error: 'Pilih minimal 1 liga terlebih dahulu.',
      });
    }

    const oddsData = await getMatchesByDateAndLeagues({ date, leagues });

    if (oddsData.matches.length === 0) {
      return res.status(404).json({
        error: `Tidak ditemukan jadwal pertandingan pada ${oddsData.date} WIB untuk liga yang dipilih.`,
        availableDates: oddsData.availableDates,
        remainingQuota: oddsData.remainingQuota,
      });
    }

    const aiResult = await generateAutoParlayWithAI({
      date: oddsData.date,
      matches: oddsData.matches,
      riskProfile,
      targetLegs,
      preferredMarkets,
    });

    return res.json({
      legs: aiResult.legs,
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

// Error middleware untuk payload terlalu besar (>20mb) atau JSON rusak
app.use((err, _req, res, _next) => {
  if (err?.type === 'entity.too.large') {
    return res.status(413).json({
      error: 'Ukuran gambar melebihi batas 20MB. Kurangi jumlah atau resolusi screenshot.',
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
