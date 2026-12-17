import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import {
  analyzeManualParlay,
  extractOddsFromInput,
  swapSingleLeg,
} from './services/geminiService.js';

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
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

// 3. Analisis 5 Pilar & Susun Parlay dari data manual via Gemini + Google Search Grounding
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
        'Gagal menganalisis pertandingan dengan Gemini Search Grounding.',
    });
  }
});

// 4. Swap/Reroll 1 leg dengan opsi lebih sehat via Gemini + Google Search Grounding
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
  console.error('[Server Error]:', err);
  return res.status(500).json({
    error: err?.message || 'Terjadi kesalahan internal pada server.',
  });
});

app.listen(PORT, () => {
  console.log(`AI Parlay Backend listening on http://localhost:${PORT}`);
});
