import { GoogleGenAI } from '@google/genai';
import { formatWibDateLabel, getTodayWibDate } from './oddsService.js';
import { researchMatchesBatch } from './researchService.js';

const DEFAULT_PRIMARY_MODEL =
  process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash';
const FALLBACK_MODELS = [
  'gemini-3.5-flash',
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
];
const PRIMARY_MODELS = [DEFAULT_PRIMARY_MODEL, ...FALLBACK_MODELS].filter(
  (model, idx, arr) => arr.indexOf(model) === idx
);

const DEFAULT_MARKETS = [
  '1X2',
  'Over/Under',
  'BTTS',
  'AH',
  'HDP',
  'DC',
  '12 + Total',
  '1X2 + BTTS',
];

let preferredActiveModel = null;
let discoveredFallbackModels = null;

export function getAIClient() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    const err = new Error(
      'GEMINI_API_KEY belum dikonfigurasi di server/.env'
    );
    err.statusCode = 500;
    throw err;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      timeout: 35000,
      retryOptions: { attempts: 1 },
    },
  });
}

function extractConciseErrorMessage(err) {
  const raw = String(err?.message || 'Unknown Gemini API error').trim();
  try {
    if (raw.startsWith('{')) {
      const parsed = JSON.parse(raw);
      return parsed?.error?.message || raw;
    }
  } catch {
    // Biarkan pesan asli
  }
  return raw;
}

function extractResponseText(response) {
  if (!response) return '';
  if (typeof response.text === 'string' && response.text.trim()) {
    return response.text.trim();
  }
  const parts = response.candidates?.[0]?.content?.parts;
  if (Array.isArray(parts)) {
    const joined = parts
      .map((p) => (typeof p?.text === 'string' ? p.text : ''))
      .join('')
      .trim();
    if (joined) return joined;
  }
  return '';
}

async function discoverFlashModels(ai) {
  if (Array.isArray(discoveredFallbackModels)) {
    return discoveredFallbackModels;
  }

  try {
    const pager = await ai.models.list();
    const list = [];
    for await (const modelObj of pager) {
      const rawName = String(modelObj?.name || '').replace(/^models\//, '');
      const actions = modelObj?.supportedActions || [];
      const isTextFlash =
        rawName.includes('gemini') &&
        rawName.includes('flash') &&
        !rawName.includes('image') &&
        !rawName.includes('banana') &&
        !rawName.includes('tts') &&
        !rawName.includes('audio') &&
        !PRIMARY_MODELS.includes(rawName) &&
        actions.includes('generateContent');

      if (isTextFlash) {
        list.push(rawName);
      }
    }

    list.sort((a, b) => {
      const score = (name) =>
        name.includes('flash-lite') ? 0 : name.includes('flash') ? 1 : 2;
      return score(a) - score(b);
    });

    discoveredFallbackModels = list.slice(0, 4);
    return discoveredFallbackModels;
  } catch (err) {
    console.warn(
      `[Gemini] Gagal membaca daftar model via models.list(): ${extractConciseErrorMessage(err)}`
    );
    return [];
  }
}

function buildWrappedError(err, fallbackMsg = 'Terjadi kesalahan pada Gemini API.') {
  const status = Number(err?.statusCode || err?.status) || 500;
  const cleanMsg = extractConciseErrorMessage(err);

  if (status === 429 || cleanMsg.includes('RESOURCE_EXHAUSTED')) {
    const wrapped = new Error(
      'Kuota Gemini API tercapai (429). Silakan coba beberapa saat lagi.'
    );
    wrapped.statusCode = 429;
    return wrapped;
  }

  const wrapped = new Error(cleanMsg || fallbackMsg);
  wrapped.statusCode = status;
  return wrapped;
}

export async function generateStrictJson(ai, requestPayload) {
  const tryModels = async (modelsQueue) => {
    let lastError = null;
    let allNotFound = true;

    for (const model of modelsQueue) {
      try {
        const response = await ai.models.generateContent({
          model,
          ...requestPayload,
          config: {
            temperature: 0.25,
            ...(requestPayload.config || {}),
            responseMimeType: 'application/json',
          },
        });

        const text = extractResponseText(response);
        if (!text) {
          allNotFound = false;
          const finishReason =
            response?.candidates?.[0]?.finishReason || 'EMPTY_RESPONSE';
          console.warn(
            `[Gemini] Model "${model}" gagal (status 502): Respons teks kosong (${finishReason}).`
          );
          const emptyErr = new Error(
            `Model "${model}" mengembalikan respons teks kosong (${finishReason}).`
          );
          emptyErr.statusCode = 502;
          lastError = emptyErr;
          continue;
        }

        preferredActiveModel = model;
        return { response, text, model };
      } catch (err) {
        lastError = err;
        const status = Number(err?.statusCode || err?.status) || 500;
        const conciseMsg = extractConciseErrorMessage(err);
        if (status !== 404 && !conciseMsg.includes('NOT_FOUND')) {
          allNotFound = false;
        }
        console.warn(
          `[Gemini] Model "${model}" gagal (status ${status}): ${conciseMsg.slice(0, 220)}`
        );

        const isRetryableStatus =
          status === 404 ||
          status === 429 ||
          status === 503 ||
          status === 504 ||
          conciseMsg.includes('NOT_FOUND') ||
          conciseMsg.includes('RESOURCE_EXHAUSTED') ||
          conciseMsg.includes('UNAVAILABLE') ||
          conciseMsg.includes('Deadline expired') ||
          conciseMsg.includes('high demand');

        if (!isRetryableStatus) {
          break;
        }
      }
    }

    return { error: lastError, allNotFound };
  };

  const initialQueue = preferredActiveModel
    ? [
        preferredActiveModel,
        ...PRIMARY_MODELS.filter((m) => m !== preferredActiveModel),
      ]
    : PRIMARY_MODELS;

  const firstAttempt = await tryModels(initialQueue);
  if (firstAttempt.text) {
    return firstAttempt;
  }

  if (firstAttempt.allNotFound) {
    const discovered = await discoverFlashModels(ai);
    if (discovered.length > 0) {
      console.warn(
        `[Gemini] Semua model utama 404, mencoba model aktif dari API key: ${discovered.join(', ')}`
      );
      const retryAttempt = await tryModels(discovered);
      if (retryAttempt.text) {
        return retryAttempt;
      }
      if (retryAttempt.error) {
        throw buildWrappedError(retryAttempt.error);
      }
    }
  }

  throw buildWrappedError(
    firstAttempt.error,
    'Semua model kandidat Gemini gagal mengembalikan JSON yang valid.'
  );
}

/**
 * Mengekstrak blok JSON murni secara aman dari respons teks AI.
 */
export function parseAIJson(text) {
  if (!text || typeof text !== 'string') {
    throw new Error('Respons AI kosong atau bukan teks.');
  }

  const stripped = text
    .replace(/```(?:json|JSON)?\s*/g, '')
    .replace(/```\s*/g, '')
    .trim();

  try {
    return JSON.parse(stripped);
  } catch {
    // Lanjutkan ke ekstraksi blok JSON seimbang
  }

  const startIdx = stripped.search(/[\{\[]/);
  if (startIdx === -1) {
    throw new Error('Tidak ditemukan struktur JSON yang valid pada respons AI.');
  }

  const openChar = stripped[startIdx];
  const closeChar = openChar === '{' ? '}' : ']';

  let depth = 0;
  let inString = false;
  let isEscaped = false;

  for (let i = startIdx; i < stripped.length; i += 1) {
    const ch = stripped[i];

    if (isEscaped) {
      isEscaped = false;
      continue;
    }

    if (ch === '\\' && inString) {
      isEscaped = true;
      continue;
    }

    if (ch === '"') {
      inString = !inString;
      continue;
    }

    if (inString) continue;

    if (ch === openChar) {
      depth += 1;
    } else if (ch === closeChar) {
      depth -= 1;
      if (depth === 0) {
        const candidate = stripped.slice(startIdx, i + 1);
        return JSON.parse(candidate);
      }
    }
  }

  throw new Error('Gagal mem-parsing blok JSON dari respons AI.');
}

export function sanitizeBase64(base64String = '') {
  return String(base64String).replace(/^data:[^;]+;base64,/, '').trim();
}

export function toSafeOdds(val, fallback = 1.75) {
  const num = Number.parseFloat(val);
  if (!Number.isFinite(num) || num < 1.01) {
    return Number(fallback.toFixed(2));
  }
  return Number(num.toFixed(2));
}

export function formatImpliedProbability(odds) {
  const num = Number.parseFloat(odds);
  if (!Number.isFinite(num) || num <= 1.0) return null;
  return `${(100 / num).toFixed(1)}%`;
}

function buildImpliedProbMap(record) {
  if (!record || typeof record !== 'object') return null;
  const probs = {};
  for (const [k, v] of Object.entries(record)) {
    if (k === 'point' || k === 'impliedProbability') continue;
    const prob = formatImpliedProbability(v);
    if (prob) probs[k] = prob;
  }
  return Object.keys(probs).length > 0 ? probs : null;
}

export function enrichOddsWithImpliedProbability(oddsData) {
  if (oddsData === null || oddsData === undefined) return oddsData;

  if (typeof oddsData !== 'object') {
    const safeOdds = toSafeOdds(oddsData, 1.75);
    return {
      odds: safeOdds,
      impliedProbability: formatImpliedProbability(safeOdds),
    };
  }

  const enriched = {};

  for (const [key, val] of Object.entries(oddsData)) {
    if (!val || typeof val !== 'object') continue;
    if (key === 'derived') {
      const derivedEnriched = {};
      for (const [dKey, dVal] of Object.entries(val)) {
        if (dVal && typeof dVal === 'object') {
          derivedEnriched[dKey] = {
            ...dVal,
            impliedProbability: buildImpliedProbMap(dVal),
          };
        }
      }
      enriched.derived = derivedEnriched;
    } else {
      enriched[key] = {
        ...val,
        impliedProbability: buildImpliedProbMap(val),
      };
    }
  }

  return enriched;
}

function attachImpliedProbabilityToMatch(item) {
  if (!item || typeof item !== 'object') return item;

  if (item.odds && typeof item.odds === 'object') {
    return {
      ...item,
      odds: enrichOddsWithImpliedProbability(item.odds),
    };
  }

  if (item.odds !== undefined && item.odds !== null) {
    const safeOdds = toSafeOdds(item.odds, 1.75);
    return {
      ...item,
      odds: safeOdds,
      impliedProbability: formatImpliedProbability(safeOdds),
    };
  }

  return item;
}

/**
 * Balanced Capping: membatasi maksimal 8–10 laga untuk Tavily,
 * dengan distribusi merata (round-robin) lintas tanggal yang dipilih user.
 */
export function selectBalancedCandidatesByDate(
  matches = [],
  selectedDates = [],
  maxTotal = 10
) {
  if (!Array.isArray(matches) || matches.length <= maxTotal) {
    return Array.isArray(matches) ? [...matches] : [];
  }

  const byDate = new Map();
  for (const m of matches) {
    const key = m.dateWib || 'unknown';
    if (!byDate.has(key)) byDate.set(key, []);
    byDate.get(key).push(m);
  }

  const interleaveByLeague = (list) => {
    const leagueMap = new Map();
    for (const item of list) {
      const lKey = item.league || 'Other';
      if (!leagueMap.has(lKey)) leagueMap.set(lKey, []);
      leagueMap.get(lKey).push(item);
    }
    const queues = Array.from(leagueMap.values());
    const out = [];
    let added = true;
    while (added) {
      added = false;
      for (const q of queues) {
        if (q.length > 0) {
          out.push(q.shift());
          added = true;
        }
      }
    }
    return out;
  };

  const orderedDateKeys = [];
  if (Array.isArray(selectedDates) && selectedDates.length > 0) {
    for (const d of selectedDates) {
      if (byDate.has(d) && !orderedDateKeys.includes(d)) {
        orderedDateKeys.push(d);
      }
    }
  }
  for (const d of Array.from(byDate.keys()).sort()) {
    if (!orderedDateKeys.includes(d)) orderedDateKeys.push(d);
  }

  const buckets = orderedDateKeys.map((d) => interleaveByLeague(byDate.get(d)));
  const selected = [];

  while (selected.length < maxTotal) {
    let pushedInRound = false;
    for (const bucket of buckets) {
      if (selected.length >= maxTotal) break;
      if (bucket.length > 0) {
        selected.push(bucket.shift());
        pushedInRound = true;
      }
    }
    if (!pushedInRound) break;
  }

  return selected;
}

function getDefaultTargetOddsLabel(riskProfile) {
  if (riskProfile === 'safe') return '5x–15x (Safe Value)';
  if (riskProfile === 'longshot') return '80x++ (Longshot)';
  return '20x–50x (Balanced)';
}

/**
 * Helper System Prompt Inti 5 Pilar dengan Integritas Ketat & Structured Reasoning.
 */
export function buildAnalystSystemPrompt({
  mode = 'auto',
  riskProfile = 'balanced',
  targetOdds,
  legCount = 5,
  dates = [],
  selectedMarkets = DEFAULT_MARKETS,
  includeCorners = false,
}) {
  const activeMarkets =
    Array.isArray(selectedMarkets) && selectedMarkets.length > 0
      ? selectedMarkets
      : DEFAULT_MARKETS;
  const activeSet = new Set(activeMarkets);
  const resolvedTargetOdds =
    targetOdds || getDefaultTargetOddsLabel(riskProfile);
  const dateSummary =
    Array.isArray(dates) && dates.length > 0 ? dates.join(', ') : 'Sesuai input';

  const marketDefinitionLines = [];
  if (activeSet.has('DC')) {
    marketDefinitionLines.push(
      '- DC (Double Chance: 1X, X2, 12): Khusus proteksi hasil ganda. JANGAN memilih AH +0.5 jika DC aktif (gunakan DC agar tidak duplikat makna).'
    );
  }
  if (activeSet.has('AH')) {
    marketDefinitionLines.push(
      '- AH (Asian Handicap): Handicap 2 arah (.0, .25, .5, .75, -1.0, -1.5) dengan mekanisme void/half-win. (Catatan: AH 0.0 turunan DNB memakai oddsType="EST", sedangkan line spreads dari The Odds API memakai oddsType="LIVE").'
    );
  }
  if (activeSet.has('HDP')) {
    marketDefinitionLines.push(
      '- HDP (European Handicap / 3-Way): Handicap 3 arah angka bulat (misal HDP -1 membutuhkan kemenangan selisih minimal 2 gol, tidak ada void).'
    );
  }
  if (activeSet.has('12 + Total') || activeSet.has('1X2 + BTTS')) {
    marketDefinitionLines.push(
      '- 12 + Total & 1X2 + BTTS: Market combo hasil + gol/BTTS berdasarkan kecocokan metrik xG, kebobolan, dan taktik dari riset.'
    );
  }
  if (includeCorners) {
    marketDefinitionLines.push(
      '- Corners (AKTIF): Boleh memilih Over/Under Corners, Corner 1X2, atau Corner Handicap jika statistik rata-rata corner, dominasi sayap, dan pressing di riset Tavily mendukung (oddsType="EST").'
    );
  }

  const singleOrTicketSchema =
    mode === 'swap'
      ? `{
  "match": "Home Team vs Away Team",
  "league": "Nama Liga",
  "dateWib": "YYYY-MM-DD",
  "kickoffWib": "22:00 WIB",
  "fivePillars": {
    "advancedMetrics": "...",
    "squadFitness": "...",
    "tacticalMismatch": "...",
    "matchContext": "...",
    "valueCalculation": "..."
  },
  "impliedProbability": 57.1,
  "aiProbability": 64.5,
  "valueEdge": 7.4,
  "market": "Nama Kategori Market",
  "pick": "Pilihan Taruhan Spesifik",
  "odds": 1.75,
  "oddsType": "LIVE",
  "argument": "Argumen taruhan tajam maksimal 3 kalimat...",
  "sources": [{ "title": "Sumber", "url": "https://..." }]
}`
      : `{
  "legs": [
    {
      "id": "id-laga-jika-ada",
      "match": "Home Team vs Away Team",
      "league": "Nama Liga",
      "dateWib": "YYYY-MM-DD",
      "kickoffWib": "22:00 WIB",
      "fivePillars": {
        "advancedMetrics": "...",
        "squadFitness": "...",
        "tacticalMismatch": "...",
        "matchContext": "...",
        "valueCalculation": "..."
      },
      "impliedProbability": 57.1,
      "aiProbability": 65.0,
      "valueEdge": 7.9,
      "market": "1X2",
      "pick": "Arsenal Win",
      "odds": 1.75,
      "oddsType": "LIVE",
      "argument": "Argumen taruhan tajam maksimal 3 kalimat berbasis xG, taktik, atau absen pemain.",
      "sources": [{ "title": "Sumber", "url": "https://..." }]
    }
  ],
  "backupLegs": [],
  "totalOdds": 12.50,
  "riskManagement": "Saran 2-3 kalimat terkait varians tiket dan rekomendasi persentase stake bankroll."
}`;

  return `### PERSONA & MISI (PERMANEN)
Anda adalah analis sports betting profesional dan ahli statistik data sepak bola.
Misi Anda adalah menyusun tiket parlay yang lolos filter ketat Value Bet secara dinamis mengikuti parameter user:
- Mode: ${mode.toUpperCase()}
- Tanggal Pilihan (WIB): ${dateSummary}
- Target Jumlah Leg: ${legCount}
- Profil Risiko & Target Odds: ${riskProfile} (${resolvedTargetOdds})
- Market Diizinkan: ${activeMarkets.join(', ')}${includeCorners ? ', Corners (Over/Under Corners, Corner 1X2, Corner Handicap)' : ''}
- DILARANG merekomendasikan market di luar daftar market yang diaktifkan user di atas.

### LANGKAH 1 — AUDIT DATA & INTEGRITAS KETAT (ANTI-HALUSINASI)
- Gunakan HANYA data jadwal, angka odds (LIVE & turunan matematis), dan ringkasan riset web Tavily yang disuplai di prompt (atau data hasil ekstraksi screenshot di Mode Manual).
- DILARANG KERAS mengarang pemain cedera, suspensi, kelelahan tengah pekan, skor laga terakhir, atau angka xG yang tidak tercantum di data suplai.
- Jika suatu pilar datanya tidak tersedia di hasil riset, tulis eksplisit "Data belum terkonfirmasi di riset" dan alihkan bobot seleksi ke pilar lain yang terverifikasi.

### LANGKAH 2 — FILTER ANALISIS 5 PILAR (WAJIB DIEVALUASI SEBELUM MEMILIH PICK)
1. advancedMetrics: Bandingkan Expected Goals (xG) dengan gol aktual untuk menemukan tim underperforming/overperforming, serta pisahkan performa spesifik Kandang vs Tandang.
2. squadFitness: Evaluasi ketersediaan pemain pilar (terutama playmaker dan bek tengah) serta potensi kelelahan tim yang baru bermain di kompetisi benua pada tengah pekan.
3. tacticalMismatch: Identifikasi mismatch gaya bermain (misal tim dominan penguasaan bola yang rentan serangan balik cepat, atau rekor kebobolan tinggi dari set-piece).
4. matchContext: Beri bobot ekstra pada tim dengan urgensi krusial (lolos degradasi, perebutan zona Eropa/gelar, atau laga wajib menang).
5. valueCalculation: Bandingkan probabilitas implisit bandar (100 / Odds yang disuplai backend) melawan probabilitas hasil kalkulasi analisismu (aiProbability). Hanya pilih taruhan dengan positive value edge yang realistis sesuai profil risiko; dilarang melebih-lebihkan aiProbability secara tidak realistis.

ATURAN DEFINISI MARKET & FIELD oddsType:
${marketDefinitionLines.join('\n')}
- Set "oddsType": "LIVE" untuk 1X2 / Over-Under / AH yang angkanya langsung dari The Odds API (atau jika berasal langsung dari screenshot/input platform user di Mode Manual).
- Set "oddsType": "EST" untuk DC, HDP, BTTS, 12 + Total, 1X2 + BTTS, AH 0.0 (turunan), dan Corners.

### LANGKAH 3 — SKEMA OUTPUT JSON (URUTAN FIELD UNTUK STRUCTURED REASONING)
Output WAJIB berupa JSON murni valid sesuai urutan field berikut agar Anda bernalar per pilar terlebih dahulu sebelum menentukan market & pick:
${singleOrTicketSchema}

Semua teks analisis 5 pilar, argument, dan riskManagement wajib ditulis dalam Bahasa Indonesia yang tajam, ringkas, dan faktual.`;
}

/**
 * Menentukan `oddsType` ("LIVE" vs "EST") secara ketat sesuai aturan market.
 */
function resolveOddsType(
  marketText,
  pickText,
  aiOddsType,
  matchedEvent,
  mode = 'auto'
) {
  const combined = `${marketText || ''} ${pickText || ''}`.toLowerCase();

  // Di Mode Manual, jika pick mempertahankan odds & market langsung dari screenshot user
  if (mode === 'manual' && matchedEvent) {
    const userMarket = String(
      matchedEvent.market || matchedEvent.selection || ''
    ).toLowerCase();
    const marketMatchesUser =
      userMarket &&
      (combined.includes(userMarket) ||
        userMarket.includes(String(marketText || '').toLowerCase()) ||
        userMarket.includes(String(pickText || '').toLowerCase()));
    if (marketMatchesUser && aiOddsType !== 'EST') {
      return 'LIVE';
    }
  }

  // Market turunan / estimasi / combo / 3-way / BTTS / Corners -> wajib EST
  const isAlwaysEst =
    /\b(dc|double\s*chance|1x|x2|12)\b/i.test(combined) ||
    /\b(hdp|european\s*handicap|3-way|3\s*way)\b/i.test(combined) ||
    /\b(btts|both\s*teams?\s*to\s*score|gg)\b/i.test(combined) ||
    combined.includes('+') ||
    combined.includes('corner') ||
    combined.includes('sudut') ||
    /\bah\s*0\.0\b/i.test(combined) ||
    /\bdnb\b/i.test(combined) ||
    /\bdraw\s*no\s*bet\b/i.test(combined);

  if (isAlwaysEst) {
    return 'EST';
  }

  const isLiveCategory =
    /\b(1x2|home\s*win|away\s*win|draw|ml|moneyline)\b/i.test(combined) ||
    /\b(over|under|o\/u|totals?)\b/i.test(combined) ||
    /\b(ah|asian\s*handicap|spread)\b/i.test(combined);

  if (!isLiveCategory) {
    return aiOddsType === 'LIVE' ? 'LIVE' : 'EST';
  }

  // Pada Mode Auto, pastikan harga live benar-benar ada di The Odds API match tersebut
  if (matchedEvent?.odds && typeof matchedEvent.odds === 'object') {
    if (
      /\b(1x2|home|away|draw)\b/i.test(combined) &&
      !/\b(ah|asian|o\/u|over|under)\b/i.test(combined)
    ) {
      return matchedEvent.odds['1X2'] ? 'LIVE' : 'EST';
    }
    if (/\b(over|under|o\/u|totals?)\b/i.test(combined)) {
      const apiTotals = matchedEvent.odds['O/U'];
      if (!apiTotals) return 'EST';
      const pointMatch = combined.match(/(\d+(?:\.\d+)?)/);
      if (pointMatch && Number(pointMatch[1]) !== Number(apiTotals.point)) {
        return 'EST';
      }
      return 'LIVE';
    }
    if (/\b(ah|asian\s*handicap|spread)\b/i.test(combined)) {
      const apiAh = matchedEvent.odds.AH;
      if (!apiAh) return 'EST';
      const pointMatch = combined.match(/([+-]?\d+(?:\.\d+)?)/);
      if (
        pointMatch &&
        Math.abs(Number(pointMatch[1])) !== Math.abs(Number(apiAh.point))
      ) {
        return 'EST';
      }
      return 'LIVE';
    }
  }

  return aiOddsType === 'EST' ? 'EST' : 'LIVE';
}

function normalizeExtractedRow(row, index) {
  const marketText = String(row?.market || row?.selection || '1X2').trim();
  return {
    id: String(row?.id || `ocr-${Date.now()}-${index + 1}`),
    league: String(row?.league || 'Football').trim(),
    match: String(row?.match || `Match ${index + 1}`).trim(),
    kickoffWib: String(row?.kickoffWib || row?.kickoff || 'TBA WIB').trim(),
    market: marketText,
    odds: toSafeOdds(row?.odds, 1.8),
  };
}

export function normalizeSources(rawSources = [], researchItem = null) {
  if (Array.isArray(researchItem?.sources) && researchItem.sources.length > 0) {
    return researchItem.sources.slice(0, 2).map((s) => ({
      title: String(s.title || 'Sumber Riset').trim(),
      url: String(s.url).trim(),
    }));
  }

  if (Array.isArray(rawSources)) {
    return rawSources
      .filter((s) => s?.url && /^https?:\/\//i.test(String(s.url)))
      .slice(0, 2)
      .map((s) => ({
        title: String(s.title || 'Sumber Riset').trim(),
        url: String(s.url).trim(),
      }));
  }

  return [];
}

export function findResearchItemForMatch(researchItems = [], matchName = '') {
  const normalizedTarget = String(matchName || '').toLowerCase().trim();
  if (!normalizedTarget) return null;

  return (
    researchItems.find((item) => {
      const candidate = String(item?.match || '').toLowerCase().trim();
      return (
        candidate === normalizedTarget ||
        candidate.includes(normalizedTarget) ||
        normalizedTarget.includes(candidate)
      );
    }) || null
  );
}

/**
 * Validasi matematika ketat di Node.js dan normalisasi struktur 5 Pilar & Probabilitas.
 */
export function normalizeAnalyzedLeg(
  row,
  index,
  researchItems = [],
  matchedEvent = null,
  { mode = 'auto' } = {}
) {
  const marketText = String(row?.market || '1X2').trim();
  const pickText = String(
    row?.pick || row?.selection || row?.market || '1X2'
  ).trim();

  const odds = toSafeOdds(row?.odds, 1.75);
  // Wajib hitung ulang impliedProbability = Number((100 / odds).toFixed(1))
  const impliedProbability = Number((100 / odds).toFixed(1));

  const rawAiProb = Number.parseFloat(row?.aiProbability ?? row?.confidence);
  const clampedAiProb = Number.isFinite(rawAiProb)
    ? Math.min(96, Math.max(5, Number(rawAiProb.toFixed(1))))
    : Number(Math.min(92, impliedProbability + 4.5).toFixed(1));

  // Wajib hitung ulang valueEdge = Number((aiProbability - impliedProbability).toFixed(1))
  const valueEdge = Number((clampedAiProb - impliedProbability).toFixed(1));
  const confidence = Math.round(clampedAiProb);

  const matchName = String(
    matchedEvent?.match || row?.match || `Match ${index + 1}`
  ).trim();
  const researchMatchData = findResearchItemForMatch(researchItems, matchName);

  const dateWib =
    matchedEvent?.dateWib ||
    row?.dateWib ||
    researchMatchData?.dateWib ||
    getTodayWibDate();
  const dateLabelWib =
    matchedEvent?.dateLabelWib ||
    row?.dateLabelWib ||
    formatWibDateLabel(dateWib);
  const kickoffWib = String(
    matchedEvent?.kickoffWib || row?.kickoffWib || 'TBA WIB'
  ).trim();

  const oddsType = resolveOddsType(
    marketText,
    pickText,
    row?.oddsType,
    matchedEvent,
    mode
  );

  const rawPillars = row?.fivePillars || row?.analysis || {};
  const fivePillars = {
    advancedMetrics: String(
      rawPillars.advancedMetrics ||
        rawPillars.xgForm ||
        'Data belum terkonfirmasi di riset'
    ).trim(),
    squadFitness: String(
      rawPillars.squadFitness ||
        rawPillars.squadInjury ||
        'Data belum terkonfirmasi di riset'
    ).trim(),
    tacticalMismatch: String(
      rawPillars.tacticalMismatch ||
        rawPillars.tactics ||
        'Data belum terkonfirmasi di riset'
    ).trim(),
    matchContext: String(
      rawPillars.matchContext || 'Data belum terkonfirmasi di riset'
    ).trim(),
    valueCalculation: String(
      rawPillars.valueCalculation ||
        rawPillars.valueOdds ||
        `Bandar ${impliedProbability}% vs AI ${clampedAiProb}% (Edge ${valueEdge > 0 ? `+${valueEdge}` : valueEdge}%).`
    ).trim(),
  };

  const argument = String(
    row?.argument ||
      `${fivePillars.advancedMetrics} ${fivePillars.valueCalculation}`
  ).trim();

  return {
    id: String(row?.id || `ai-leg-${Date.now()}-${index + 1}`),
    matchId: String(
      matchedEvent?.id ||
        row?.matchId ||
        matchName.toLowerCase().replace(/[^a-z0-9]+/g, '-')
    ),
    league: String(matchedEvent?.league || row?.league || 'Football').trim(),
    match: matchName,
    dateWib,
    dateLabelWib,
    kickoffWib,
    market: marketText,
    pick: pickText,
    selection: pickText,
    odds,
    oddsType,
    impliedProbability,
    aiProbability: clampedAiProb,
    valueEdge,
    confidence,
    argument,
    fivePillars,
    analysis: {
      xgForm: fivePillars.advancedMetrics,
      squadInjury: fivePillars.squadFitness,
      tactics: fivePillars.tacticalMismatch,
      matchContext: fivePillars.matchContext,
      valueOdds: fivePillars.valueCalculation,
    },
    sources: normalizeSources(row?.sources, researchMatchData),
  };
}

export function computeTicketTotalOdds(legs = []) {
  if (!Array.isArray(legs) || legs.length === 0) return 0;
  return Number(
    legs
      .reduce((acc, l) => {
        const val = Number.parseFloat(l?.odds);
        return acc * (Number.isFinite(val) && val >= 1.01 ? val : 1);
      }, 1)
      .toFixed(2)
  );
}

function buildFallbackRiskManagement(riskProfile, legCount, totalOdds) {
  if (riskProfile === 'safe') {
    return `Tiket Safe Value (${legCount} leg, total ${totalOdds.toFixed(2)}x) memiliki varians rendah. Gunakan stake 3%–5% dari bankroll harian dan hindari menambah kaki dadakan.`;
  }
  if (riskProfile === 'longshot') {
    return `Tiket Longshot (${legCount} leg, total ${totalOdds.toFixed(2)}x) bervarians tinggi. Batasi ukuran stake maksimal 0.5%–1% bankroll dan cek ulang odds aktual sebelum konfirmasi.`;
  }
  return `Tiket Balanced (${legCount} leg, total ${totalOdds.toFixed(2)}x) menyeimbangkan risiko dan +EV. Disarankan stake 1.5%–2.5% dari bankroll dengan disiplin batas rugi.`;
}

/**
 * 1. Ekstrak daftar pertandingan & odds dari multi-screenshot dan/atau teks mentah via Gemini Vision.
 */
export async function extractOddsFromInput({ images = [], rawText = '' }) {
  const ai = getAIClient();

  const parts = [
    {
      text: `Baca seluruh screenshot sportsbook dan/atau teks daftar pertandingan berikut dengan sangat teliti.
Kenali semua jenis market sepak bola yang mungkin tertera di screenshot:
- 1X2 (Home / Draw / Away)
- Over/Under (Goals)
- BTTS (Both Teams To Score)
- AH (Asian Handicap 2-way, mis. -0.5, +0.25, 0.0)
- HDP (European / 3-Way Handicap angka bulat, mis. HDP -1, +2)
- DC (Double Chance: 1X, X2, 12)
- Combo (12 + Total, 1X2 + BTTS)
- Corners (Over/Under Corners, Corner 1X2, Corner Handicap)

Ekstrak setiap baris pertandingan, nama liga (jika terlihat atau dapat diidentifikasi; jika tidak jelas tulis "Football"), jam kickoff (format "HH:MM WIB" jika terlihat, jika tidak tulis "TBA WIB"), pilihan market/taruhan secara akurat, dan angka odds desimal persis seperti tertera.

Kembalikan JSON array murni dengan skema persis berikut:
[
  {
    "id": "ocr-1",
    "league": "Premier League",
    "match": "Arsenal vs Chelsea",
    "kickoffWib": "22:00 WIB",
    "market": "Arsenal Win (1X2)",
    "odds": 1.85
  }
]

Jika ada teks mentah di bawah ini, gabungkan juga bersama hasil pembacaan gambar tanpa duplikasi:`,
    },
  ];

  if (rawText && rawText.trim()) {
    parts.push({
      text: `\nDaftar teks manual dari user:\n${rawText.trim()}`,
    });
  }

  for (const img of images) {
    const cleanBase64 = sanitizeBase64(img?.base64);
    if (!cleanBase64) continue;
    parts.push({
      inlineData: {
        mimeType: img?.mimeType || 'image/jpeg',
        data: cleanBase64,
      },
    });
  }

  const { text } = await generateStrictJson(ai, {
    contents: parts,
    config: {
      systemInstruction:
        'Anda adalah mesin OCR Sportsbook presisi tinggi. Kenali market 1X2, Over/Under, BTTS, AH, HDP (3-Way), DC, combo 12 + Total / 1X2 + BTTS, serta Corners secara akurat ke dalam JSON array valid.',
      temperature: 0.1,
    },
  });

  const parsed = parseAIJson(text);
  const rawArray = Array.isArray(parsed)
    ? parsed
    : Array.isArray(parsed?.matches)
      ? parsed.matches
      : [];

  return rawArray.map((item, idx) => normalizeExtractedRow(item, idx));
}

/**
 * 2. Analisis & susun parlay Mode Manual (Search-Then-Analyze via Tavily + Strict JSON Gemini).
 */
export async function analyzeManualParlay({
  matches = [],
  riskProfile = 'balanced',
  targetLegs,
}) {
  const ai = getAIClient();
  const desiredCount = Math.max(
    1,
    Math.min(matches.length, Number(targetLegs) || matches.length)
  );

  const hasCornerInput = matches.some((m) =>
    /corner|sudut/i.test(`${m?.market || ''} ${m?.selection || ''}`)
  );

  const research = await researchMatchesBatch(matches, 10, {
    includeCorners: hasCornerInput,
  });

  const matchesWithImplied = matches.map((m) =>
    attachImpliedProbabilityToMatch(m)
  );

  const systemInstruction = buildAnalystSystemPrompt({
    mode: 'manual',
    riskProfile,
    targetOdds: getDefaultTargetOddsLabel(riskProfile),
    legCount: desiredCount,
    dates: matches.map((m) => m.dateWib).filter(Boolean),
    selectedMarkets: DEFAULT_MARKETS,
    includeCorners: hasCornerInput,
  });

  const prompt = `Evaluasi dan susun ${desiredCount} leg parlay utama dari daftar pertandingan manual/screenshot berikut dengan menerapkan Audit Data, 5 Pilar, dan Value Calculation.
Jika terdapat laga kandidat tersisa di daftar yang belum terpakai di "legs", susun juga maksimal 2–3 "backupLegs" (tanpa duplikasi laga dengan "legs"); jika seluruh laga sudah masuk "legs", isi "backupLegs": [].

Daftar pertandingan, odds platform user, & impliedProbability:
${JSON.stringify(matchesWithImplied, null, 2)}

DATA RISET WEB TAVILY TERKINI (RUJUKAN WAJIB):
${research.combinedSummary}`;

  const { text } = await generateStrictJson(ai, {
    contents: prompt,
    config: {
      systemInstruction,
      temperature: 0.25,
    },
  });

  const parsed = parseAIJson(text);
  const rawLegs = Array.isArray(parsed)
    ? parsed
    : Array.isArray(parsed?.legs)
      ? parsed.legs
      : [];

  if (rawLegs.length === 0) {
    throw new Error('AI tidak mengembalikan daftar leg yang valid.');
  }

  const rawBackups = Array.isArray(parsed?.backupLegs) ? parsed.backupLegs : [];
  const mainLegs = rawLegs.map((leg, idx) => {
    const srcMatch = matches.find(
      (m) =>
        m.id === leg.id ||
        String(m.match || '').toLowerCase() === String(leg.match || '').toLowerCase()
    );
    return normalizeAnalyzedLeg(leg, idx, research.items, srcMatch || null, {
      mode: 'manual',
    });
  });
  const mainMatchNames = new Set(mainLegs.map((l) => l.match.toLowerCase()));

  const backupLegs = rawBackups
    .filter((b) => b?.match && !mainMatchNames.has(String(b.match).toLowerCase()))
    .slice(0, 3)
    .map((b, idx) => {
      const srcMatch = matches.find(
        (m) =>
          m.id === b.id ||
          String(m.match || '').toLowerCase() === String(b.match || '').toLowerCase()
      );
      return normalizeAnalyzedLeg(
        { ...b, id: b.id || `backup-manual-${Date.now()}-${idx}` },
        idx,
        research.items,
        srcMatch || null,
        { mode: 'manual' }
      );
    });

  const totalOdds = computeTicketTotalOdds(mainLegs);
  const riskManagement = String(
    parsed?.riskManagement ||
      buildFallbackRiskManagement(riskProfile, mainLegs.length, totalOdds)
  ).trim();

  return {
    legs: mainLegs,
    backupLegs,
    totalOdds,
    riskManagement,
    researchCount: research.items.length,
  };
}

/**
 * 3. Cari 1 leg pengganti via Tavily Research + Strict JSON Gemini untuk tombol Swap/Reroll Leg.
 */
export async function swapSingleLeg({
  rejectedLeg,
  currentLegs = [],
  availableMatches = [],
  riskProfile = 'balanced',
  dates = [],
  selectedMarkets = DEFAULT_MARKETS,
  includeCorners = false,
}) {
  const ai = getAIClient();

  const activeMatchNames = currentLegs.map((l) => l.match).filter(Boolean);
  let candidatePool = (availableMatches || []).filter((m) => {
    const mName = typeof m === 'string' ? m : m.match;
    return (
      mName &&
      mName.toLowerCase() !== String(rejectedLeg?.match || '').toLowerCase() &&
      !activeMatchNames.some(
        (active) => active.toLowerCase() === mName.toLowerCase()
      )
    );
  });

  if (Array.isArray(dates) && dates.length > 0) {
    const dateSet = new Set(dates);
    const dateFiltered = candidatePool.filter(
      (m) => !m?.dateWib || dateSet.has(m.dateWib)
    );
    if (dateFiltered.length > 0) {
      candidatePool = dateFiltered;
    }
  }

  candidatePool = selectBalancedCandidatesByDate(candidatePool, dates, 8);

  const researchTargets =
    candidatePool.length > 0 ? candidatePool : [rejectedLeg];
  const research = await researchMatchesBatch(researchTargets, 8, {
    includeCorners,
  });

  const targetOdds = toSafeOdds(rejectedLeg?.odds, 1.75);
  const rejectedLegWithImplied = attachImpliedProbabilityToMatch(rejectedLeg);
  const candidatePoolWithImplied = candidatePool.map((c) =>
    attachImpliedProbabilityToMatch(c)
  );

  const systemInstruction = buildAnalystSystemPrompt({
    mode: 'swap',
    riskProfile,
    targetOdds: `${(targetOdds * 0.75).toFixed(2)} – ${(targetOdds * 1.3).toFixed(2)}`,
    legCount: 1,
    dates,
    selectedMarkets,
    includeCorners,
  });

  const prompt = `User ingin MENUKAR (swap/reroll) 1 leg berikut dari Bet Slip karena ingin opsi risiko yang lebih sehat atau peluang +EV lebih meyakinkan.

Leg yang ditolak / diganti:
${JSON.stringify(rejectedLegWithImplied, null, 2)}

Pertandingan yang SUDAH ADA di Bet Slip (DILARANG dipilih ulang bila ada kandidat lain di pool):
${JSON.stringify(activeMatchNames)}

Daftar kandidat pertandingan cadangan & impliedProbability yang tersedia:
${JSON.stringify(candidatePoolWithImplied, null, 2)}

DATA RISET WEB TAVILY TERKINI (RUJUKAN WAJIB):
${research.combinedSummary}

Pilih TEPAT 1 leg pengganti terbaik dari kandidat di atas (atau alternatif market lebih aman pada laga teriset bila pool cadangan kosong) mengikuti seluruh 5 pilar dan aturan skema JSON.`;

  const { text } = await generateStrictJson(ai, {
    contents: prompt,
    config: {
      systemInstruction,
      temperature: 0.25,
    },
  });

  const parsed = parseAIJson(text);
  const rawLeg = Array.isArray(parsed)
    ? parsed[0]
    : parsed?.leg || parsed?.legs?.[0] || parsed;

  if (!rawLeg || !rawLeg.match) {
    throw new Error('AI gagal menyusun leg pengganti yang valid.');
  }

  const matchedCandidate = candidatePool.find(
    (c) =>
      String(c?.match || '').toLowerCase() ===
      String(rawLeg.match || '').toLowerCase()
  );

  return normalizeAnalyzedLeg(
    {
      ...rawLeg,
      id: `swap-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    },
    0,
    research.items,
    matchedCandidate || null,
    { mode: matchedCandidate ? 'auto' : 'manual' }
  );
}

/**
 * 4. Pilih & analisis kombinasi parlay Mode Auto (Multi-Date Balanced Capping + 5 Pilar + Tavily + Gemini).
 */
export async function generateAutoParlayWithAI({
  dates = [],
  date,
  matches = [],
  riskProfile = 'balanced',
  targetLegs = 5,
  selectedMarkets = DEFAULT_MARKETS,
  preferredMarkets = [],
  includeCorners = false,
}) {
  const ai = getAIClient();

  const effectiveDates =
    Array.isArray(dates) && dates.length > 0 ? dates : date ? [date] : [];

  const effectiveMarkets =
    Array.isArray(selectedMarkets) && selectedMarkets.length > 0
      ? selectedMarkets
      : Array.isArray(preferredMarkets) && preferredMarkets.length > 0
        ? preferredMarkets
        : DEFAULT_MARKETS;

  const desiredLegs = Math.max(
    1,
    Math.min(matches.length, Number(targetLegs) || 5)
  );

  const researchedPool = selectBalancedCandidatesByDate(
    matches,
    effectiveDates,
    10
  );
  const research = await researchMatchesBatch(researchedPool, 10, {
    includeCorners,
  });

  const compactMatches = researchedPool.map((m) => ({
    id: m.id,
    league: m.league,
    dateWib: m.dateWib,
    kickoffWib: m.kickoffWib,
    match: m.match,
    bookmaker: m.bookmaker,
    odds: enrichOddsWithImpliedProbability(m.odds),
  }));

  const systemInstruction = buildAnalystSystemPrompt({
    mode: 'auto',
    riskProfile,
    targetOdds: getDefaultTargetOddsLabel(riskProfile),
    legCount: desiredLegs,
    dates: effectiveDates,
    selectedMarkets: effectiveMarkets,
    includeCorners,
  });

  const prompt = `Pilih TEPAT ${desiredLegs} pertandingan berbeda dari daftar jadwal di bawah (JANGAN mengarang pertandingan di luar daftar!), lalu sertakan juga "backupLegs" berisi 2–3 leg cadangan tervalidasi dari sisa laga di daftar yang TIDAK duplikat dengan "legs".
Gunakan nama match, league, dateWib, dan kickoffWib yang PERSIS sama dengan daftar di bawah.

Daftar jadwal, odds ringkas & impliedProbability dari The Odds API:
${JSON.stringify(compactMatches, null, 2)}

DATA RISET WEB TAVILY TERKINI (RUJUKAN WAJIB):
${research.combinedSummary}`;

  const { text } = await generateStrictJson(ai, {
    contents: prompt,
    config: {
      systemInstruction,
      temperature: 0.25,
    },
  });

  const parsed = parseAIJson(text);
  const rawLegs = Array.isArray(parsed)
    ? parsed
    : Array.isArray(parsed?.legs)
      ? parsed.legs
      : [];

  if (rawLegs.length === 0) {
    throw new Error('AI tidak mengembalikan kombinasi leg dari jadwal tersedia.');
  }

  const selectedIds = new Set();
  const selectedMatchNames = new Set();

  const mapAndTrackLeg = (rawLeg, idx, prefix) => {
    const matchedEvent = matches.find(
      (ev) =>
        ev.id === rawLeg.id ||
        ev.match.toLowerCase() === String(rawLeg.match || '').toLowerCase()
    );

    if (matchedEvent) {
      selectedIds.add(matchedEvent.id);
      selectedMatchNames.add(matchedEvent.match.toLowerCase());
    } else if (rawLeg.match) {
      selectedMatchNames.add(String(rawLeg.match).toLowerCase());
    }

    return normalizeAnalyzedLeg(
      {
        ...rawLeg,
        id: matchedEvent
          ? `${prefix}-${matchedEvent.id}-${idx}`
          : `${prefix}-${Date.now()}-${idx}`,
      },
      idx,
      research.items,
      matchedEvent || null,
      { mode: 'auto' }
    );
  };

  const normalizedLegs = rawLegs
    .slice(0, desiredLegs)
    .map((rawLeg, idx) => mapAndTrackLeg(rawLeg, idx, 'auto'));

  const rawBackups = Array.isArray(parsed?.backupLegs) ? parsed.backupLegs : [];
  const backupLegs = rawBackups
    .filter((b) => {
      const mName = String(b?.match || '').toLowerCase();
      return (
        mName &&
        !selectedIds.has(b?.id) &&
        !selectedMatchNames.has(mName)
      );
    })
    .slice(0, 3)
    .map((b, idx) => mapAndTrackLeg(b, idx, 'backup'));

  const availableMatches = matches
    .filter(
      (ev) =>
        !selectedIds.has(ev.id) &&
        !selectedMatchNames.has(ev.match.toLowerCase())
    )
    .map((ev) => ({
      id: ev.id,
      league: ev.league,
      dateWib: ev.dateWib,
      dateLabelWib: ev.dateLabelWib,
      kickoffWib: ev.kickoffWib,
      match: ev.match,
      bookmaker: ev.bookmaker,
      odds: ev.odds,
    }));

  const totalOdds = computeTicketTotalOdds(normalizedLegs);
  const riskManagement = String(
    parsed?.riskManagement ||
      buildFallbackRiskManagement(riskProfile, normalizedLegs.length, totalOdds)
  ).trim();

  return {
    legs: normalizedLegs,
    backupLegs,
    totalOdds,
    riskManagement,
    availableMatches,
    researchCount: research.items.length,
  };
}
