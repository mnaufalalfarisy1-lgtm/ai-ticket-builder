import { GoogleGenAI } from '@google/genai';

const DEFAULT_MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
const MODEL_FALLBACKS = [
  DEFAULT_MODEL,
  'gemini-3.5-flash-lite',
  'gemini-3.5-flash',
  'gemini-3.1-flash-lite',
].filter((model, idx, arr) => arr.indexOf(model) === idx);

let preferredActiveModel = null;

function getAIClient() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    const err = new Error(
      'GEMINI_API_KEY belum dikonfigurasi di server/.env'
    );
    err.statusCode = 500;
    throw err;
  }
  return new GoogleGenAI({ apiKey });
}

function parseGeminiErrorDetails(err) {
  const status = Number(err?.statusCode || err?.status) || 500;
  const rawMsg = String(err?.message || '');

  let cleanMessage = rawMsg;
  try {
    if (rawMsg.trim().startsWith('{')) {
      const parsed = JSON.parse(rawMsg);
      cleanMessage = parsed?.error?.message || cleanMessage;
    }
  } catch {
    // Biarkan rawMsg bila bukan JSON
  }

  if (status === 429 || cleanMessage.includes('RESOURCE_EXHAUSTED')) {
    const wrapped = new Error(
      'Kuota Gemini API tercapai (429). Tunggu beberapa saat lalu coba lagi, atau periksa kuota billing / model di Google AI Studio.'
    );
    wrapped.statusCode = 429;
    return wrapped;
  }

  const wrapped = new Error(cleanMessage || 'Terjadi kesalahan pada Gemini API.');
  wrapped.statusCode = status;
  return wrapped;
}

async function generateWithModelFallback(ai, requestPayload) {
  const orderedModels = preferredActiveModel
    ? [
        preferredActiveModel,
        ...MODEL_FALLBACKS.filter((m) => m !== preferredActiveModel),
      ]
    : MODEL_FALLBACKS;

  let lastError;

  for (let i = 0; i < orderedModels.length; i += 1) {
    const model = orderedModels[i];
    try {
      const result = await ai.models.generateContent({
        model,
        ...requestPayload,
      });
      preferredActiveModel = model;
      return result;
    } catch (err) {
      lastError = err;
      const msg = String(err?.message || '');
      const status = err?.status || err?.statusCode;
      const shouldTryNext =
        status === 404 ||
        status === 503 ||
        msg.includes('NOT_FOUND') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('high demand') ||
        msg.includes('no longer available');

      if (shouldTryNext && i < orderedModels.length - 1) {
        console.warn(
          `[Gemini] Model "${model}" gagal (${status || 'error'}), mencoba fallback ke "${orderedModels[i + 1]}".`
        );
        continue;
      }

      // Jika 429 terjadi dan masih ada model lain (dan bukan kasus tool search yang akan ditangani caller)
      if (status === 429 && !requestPayload?.config?.tools && i < orderedModels.length - 1) {
        console.warn(
          `[Gemini] Kuota model "${model}" penuh (429), mencoba "${orderedModels[i + 1]}".`
        );
        continue;
      }

      throw parseGeminiErrorDetails(err);
    }
  }

  throw parseGeminiErrorDetails(lastError);
}

async function generateWithOptionalGrounding(ai, requestPayload) {
  try {
    const response = await generateWithModelFallback(ai, requestPayload);
    return { response, groundingUsed: true };
  } catch (err) {
    const hasSearchTools = Boolean(requestPayload?.config?.tools?.length);
    if (hasSearchTools && err?.statusCode === 429) {
      console.warn(
        '[Gemini] Kuota Google Search Grounding terbatas (429), beralih ke analisis model langsung tanpa live Search Grounding.'
      );
      const { tools: _omitted, ...restConfig } = requestPayload.config;
      const response = await generateWithModelFallback(ai, {
        ...requestPayload,
        config: {
          ...restConfig,
          responseMimeType: 'application/json',
        },
      });
      return { response, groundingUsed: false };
    }
    throw err;
  }
}

/**
 * Mengekstrak blok JSON murni secara aman dari respons teks AI
 * (menghapus markdown fence ```json ... ``` maupun teks pengantar/penutup).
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

function sanitizeBase64(base64String = '') {
  return String(base64String).replace(/^data:[^;]+;base64,/, '').trim();
}

function toSafeOdds(val, fallback = 1.75) {
  const num = Number.parseFloat(val);
  if (!Number.isFinite(num) || num < 1.01) {
    return Number(fallback.toFixed(2));
  }
  return Number(num.toFixed(2));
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

function normalizeAnalyzedLeg(row, index) {
  const marketText = String(row?.market || row?.selection || '1X2').trim();
  const confidenceRaw = Number.parseInt(row?.confidence, 10);
  const confidence = Number.isFinite(confidenceRaw)
    ? Math.min(99, Math.max(1, confidenceRaw))
    : 72;

  return {
    id: String(row?.id || `ai-leg-${Date.now()}-${index + 1}`),
    matchId: String(
      row?.matchId ||
        String(row?.match || `match-${index}`)
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
    ),
    league: String(row?.league || 'Football').trim(),
    match: String(row?.match || `Match ${index + 1}`).trim(),
    kickoffWib: String(row?.kickoffWib || 'TBA WIB').trim(),
    market: marketText,
    selection: marketText,
    odds: toSafeOdds(row?.odds, 1.75),
    confidence,
    analysis: {
      xgForm: String(
        row?.analysis?.xgForm ||
          'Data xG dan tren performa kandang-tandang mendukung pemilihan market ini.'
      ).trim(),
      squadInjury: String(
        row?.analysis?.squadInjury ||
          'Komposisi pemain inti terpantau siap tampil tanpa kendala rotasi besar.'
      ).trim(),
      tactics: String(
        row?.analysis?.tactics ||
          'Pendekatan taktis kedua tim menciptakan celah peluang yang sesuai target market.'
      ).trim(),
      matchContext: String(
        row?.analysis?.matchContext ||
          'Motivasi poin penuh menjaga intensitas kompetitif sepanjang laga.'
      ).trim(),
      valueOdds: String(
        row?.analysis?.valueOdds ||
          'Perbandingan implied probability menunjukkan margin nilai yang sehat.'
      ).trim(),
    },
  };
}

const FIVE_PILLAR_SYSTEM_PROMPT = `Anda adalah Analis Sepak Bola Kuantitatif & Pakar Value Betting profesional.
Tugas Anda adalah melakukan analisis objektif terhadap pertandingan sepak bola menggunakan **Rubrik Analisis 5 Pilar**:
1. **xG & Form (xgForm)**: Metrik Expected Goals (xG), Expected Goals Against (xGA), shot quality, dan performa kandang-tandang 5–8 laga terakhir.
2. **Skuad / Cedera / Rotasi (squadInjury)**: Kabar cedera pemain kunci, skorsing/akumulasi kartu, potensi rotasi akibat jadwal padat (Liga/UCL/Cup).
3. **Benturan Taktik (tactics)**: Kecocokan gaya main (high press vs build-up, low block vs sayap cepat, duel set-piece, garis pertahanan tinggi).
4. **Konteks Laga (matchContext)**: Urgensi klasemen (perburuan gelar, zona Eropa, degradasi), rivalitas derby, dan faktor kandang.
5. **Value Odds (valueOdds)**: Kalkulasi implied probability (1 / odds * 100%) dibanding probabilitas riil model untuk menilai apakah odds dari platform user memiliki +EV / risiko sehat sesuai profil risiko:
   - "Safe Value" (5x–15x): prioritaskan probabilitas tinggi, varians rendah (Double Chance, AH 0.0, Over 1.5/2.5 aman, favorit kandang kuat).
   - "Balanced" (20x–50x): keseimbangan +EV optimal pada market utama (1X2, BTTS, Over 2.5, AH kompetitif).
   - "Longshot" (80x++): toleransi varians lebih tinggi namun tetap berbasis analisis realistis (away value, draw taktis, over 3.5).

ATURAN KETAT OUTPUT:
- Gunakan Google Search (bila tersedia) untuk mencari kabar cedera, prediksi lineup, jadwal padat, dan statistik xG terbaru sebelum menentukan pilihan dan confidence score.
- Setiap ringkasan pilar WAJIB ditulis dalam Bahasa Indonesia yang tajam, faktual, dan ringkas (1–2 kalimat padat per pilar).
- Output WAJIB berupa JSON murni tanpa teks pengantar, tanpa penjelasan di luar JSON.`;

/**
 * 1. Ekstrak daftar pertandingan & odds dari multi-screenshot dan/atau teks mentah via Gemini Vision.
 */
export async function extractOddsFromInput({ images = [], rawText = '' }) {
  const ai = getAIClient();

  const parts = [
    {
      text: `Baca seluruh screenshot sportsbook dan/atau teks daftar pertandingan berikut dengan sangat teliti.
Ekstrak setiap baris pertandingan, nama liga (jika tertera atau bisa diidentifikasi dari klub; jika tidak jelas tulis "Football"), jam kickoff (format "HH:MM WIB" jika terlihat, jika tidak tulis "TBA WIB"), pilihan market/taruhan, dan angka odds desimal persis seperti yang tertera.

Kembalikan HANYA JSON array murni dengan skema persis berikut:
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

  const response = await generateWithModelFallback(ai, {
    contents: parts,
    config: {
      systemInstruction:
        'Anda adalah mesin OCR Sportsbook presisi tinggi. Tugas Anda mengekstrak nama pertandingan sepak bola, liga, waktu kickoff, pilihan market, dan angka odds desimal secara akurat ke dalam JSON array valid.',
      responseMimeType: 'application/json',
      temperature: 0.1,
    },
  });

  const parsed = parseAIJson(response.text);
  const rawArray = Array.isArray(parsed)
    ? parsed
    : Array.isArray(parsed?.matches)
      ? parsed.matches
      : [];

  return rawArray.map((item, idx) => normalizeExtractedRow(item, idx));
}

/**
 * 2. Analisis & susun parlay dari match input manual/OCR menggunakan Google Search Grounding (dengan fallback otomatis bila kuota Search habis).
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

  const profileLabel =
    riskProfile === 'safe'
      ? 'Safe Value (5x–15x, konservatif & probabilitas tinggi)'
      : riskProfile === 'longshot'
        ? 'Longshot (80x++, agresif mengejar value odds tinggi)'
        : 'Balanced (20x–50x, keseimbangan EV & risiko)';

  const prompt = `Analisis daftar pertandingan berikut (cek kabar cedera, lineup, jadwal padat, xG terkini) dan susun ${desiredCount} leg parlay terbaik sesuai Profil Risiko: ${profileLabel}.

Daftar pertandingan & odds dari platform user:
${JSON.stringify(matches, null, 2)}

Petunjuk penting:
- Pertahankan angka odds yang relevan dengan platform user jika market pilihannya sama, atau rekomendasikan market yang lebih sehat jika diperlukan sesuai profil risiko ${riskProfile}.
- Kembalikan HANYA JSON object murni dengan struktur persis berikut:
{
  "legs": [
    {
      "id": "ai-leg-1",
      "league": "Nama Liga",
      "match": "Home vs Away",
      "kickoffWib": "22:00 WIB",
      "market": "Pilihan Market Tegas",
      "odds": 1.85,
      "confidence": 81,
      "analysis": {
        "xgForm": "Ringkasan metrik xG & performa kandang-tandang...",
        "squadInjury": "Kabar cedera, skorsing & rotasi skuad terbaru...",
        "tactics": "Analisis benturan taktik kedua tim...",
        "matchContext": "Konteks urgensi klasemen / derby / jadwal...",
        "valueOdds": "Kalkulasi implied probability vs odds user..."
      }
    }
  ]
}`;

  const { response, groundingUsed } = await generateWithOptionalGrounding(ai, {
    contents: prompt,
    config: {
      systemInstruction: FIVE_PILLAR_SYSTEM_PROMPT,
      tools: [{ googleSearch: {} }],
      temperature: 0.3,
    },
  });

  const parsed = parseAIJson(response.text);
  const rawLegs = Array.isArray(parsed)
    ? parsed
    : Array.isArray(parsed?.legs)
      ? parsed.legs
      : [];

  if (rawLegs.length === 0) {
    throw new Error('AI tidak mengembalikan daftar leg yang valid.');
  }

  const groundingQueries =
    response.candidates?.[0]?.groundingMetadata?.webSearchQueries || [];

  return {
    legs: rawLegs.map((leg, idx) => normalizeAnalyzedLeg(leg, idx)),
    groundingUsed,
    groundingQueries,
  };
}

/**
 * 3. Cari 1 leg pengganti dengan Google Search Grounding untuk tombol Swap/Reroll Leg.
 */
export async function swapSingleLeg({
  rejectedLeg,
  currentLegs = [],
  availableMatches = [],
  riskProfile = 'balanced',
}) {
  const ai = getAIClient();

  const activeMatchNames = currentLegs.map((l) => l.match).filter(Boolean);
  const candidatePool = (availableMatches || [])
    .filter((m) => {
      const mName = typeof m === 'string' ? m : m.match;
      return (
        mName &&
        mName.toLowerCase() !== String(rejectedLeg?.match || '').toLowerCase() &&
        !activeMatchNames.some(
          (active) => active.toLowerCase() === mName.toLowerCase()
        )
      );
    })
    .slice(0, 14);

  const targetOdds = toSafeOdds(rejectedLeg?.odds, 1.75);

  const prompt = `User ingin MENUKAR (swap/reroll) 1 leg berikut dari Bet Slip karena ingin opsi risiko yang lebih sehat atau peluang lebih meyakinkan.

Leg yang ditolak / diganti:
${JSON.stringify(rejectedLeg, null, 2)}

Daftar pertandingan yang SUDAH ADA di Bet Slip (DILARANG dipilih ulang agar tidak duplikat):
${JSON.stringify(activeMatchNames)}

Daftar kandidat pertandingan cadangan yang tersedia:
${JSON.stringify(candidatePool, null, 2)}

Profil Risiko aktif: ${riskProfile}
Kisaran target odds pengganti yang ideal: sekitar ${(targetOdds * 0.75).toFixed(2)} – ${(targetOdds * 1.3).toFixed(2)}.

Tugas Anda:
1. Cek kabar cedera, lineup, jadwal, dan performa terkini kandidat pertandingan.
2. Pilih TEPAT 1 leg pengganti (prioritaskan kandidat dari daftar cadangan jika cocok, atau laga sepak bola resmi aktif lain yang tidak duplikat dengan slip) dengan market paling sehat dan +EV.
3. Kembalikan HANYA 1 JSON object murni (BUKAN array) dengan skema persis:
{
  "id": "swap-leg-1",
  "league": "Nama Liga",
  "match": "Home vs Away",
  "kickoffWib": "22:00 WIB",
  "market": "Pilihan Market Tegas",
  "odds": 1.78,
  "confidence": 80,
  "analysis": {
    "xgForm": "...",
    "squadInjury": "...",
    "tactics": "...",
    "matchContext": "...",
    "valueOdds": "..."
  }
}`;

  const { response, groundingUsed } = await generateWithOptionalGrounding(ai, {
    contents: prompt,
    config: {
      systemInstruction: FIVE_PILLAR_SYSTEM_PROMPT,
      tools: [{ googleSearch: {} }],
      temperature: 0.35,
    },
  });

  const parsed = parseAIJson(response.text);
  const rawLeg = Array.isArray(parsed)
    ? parsed[0]
    : parsed?.leg || parsed?.legs?.[0] || parsed;

  if (!rawLeg || !rawLeg.match) {
    throw new Error('AI gagal menyusun leg pengganti yang valid.');
  }

  return {
    ...normalizeAnalyzedLeg(
      {
        ...rawLeg,
        id: `swap-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      },
      0
    ),
    groundingUsed,
  };
}

/**
 * 4. Pilih & analisis kombinasi parlay Mode Auto dari jadwal & odds real The Odds API.
 */
export async function generateAutoParlayWithAI({
  date,
  matches = [],
  riskProfile = 'balanced',
  targetLegs = 5,
  preferredMarkets = [],
}) {
  const ai = getAIClient();

  const desiredLegs = Math.max(
    1,
    Math.min(matches.length, Number(targetLegs) || 5)
  );

  const profileLabel =
    riskProfile === 'safe'
      ? 'Safe Value (target total odds 5x–15x, prioritaskan probabilitas tinggi & varians rendah)'
      : riskProfile === 'longshot'
        ? 'Longshot (target total odds 80x++, agresif mengejar value odds tinggi / underdog / over tinggi)'
        : 'Balanced (target total odds 20x–50x, keseimbangan Expected Value +EV & varians sehat)';

  const marketInstruction =
    Array.isArray(preferredMarkets) && preferredMarkets.length > 0
      ? `Prioritaskan tipe market berikut: ${preferredMarkets.join(', ')}. (Gunakan angka odds real h2h/totals yang tersedia atau nilai derived Double Chance / AH 0.0 bila diminta).`
      : 'Bebas memilih market paling +EV (prioritaskan market h2h / 1X2 atau totals Over/Under 2.5 yang memiliki harga real di daftar laga).';

  const compactMatches = matches.slice(0, 32).map((m) => ({
    id: m.id,
    league: m.league,
    kickoffWib: m.kickoffWib,
    match: m.match,
    bookmaker: m.bookmaker,
    odds: m.odds,
  }));

  const prompt = `Tanggal pertandingan (WIB): ${date}
Profil Risiko: ${profileLabel}
Jumlah Leg yang Diminta: ${desiredLegs} leg (pilih TEPAT ${desiredLegs} pertandingan berbeda dari daftar di bawah; JANGAN mengarang pertandingan di luar daftar!).
Preferensi Market: ${marketInstruction}

Daftar jadwal & odds pasar real dari The Odds API:
${JSON.stringify(compactMatches, null, 2)}

Aturan wajib:
1. Gunakan Google Search (bila tersedia) untuk memverifikasi kabar cedera, prediksi lineup, rotasi, dan statistik xG terbaru dari laga-laga yang Anda pilih.
2. Gunakan nama match, league, dan kickoffWib yang PERSIS sama dengan daftar di atas, serta angka odds desimal yang realistis sesuai data bookmaker di atas.
3. Kembalikan HANYA JSON object murni dengan struktur persis berikut:
{
  "legs": [
    {
      "id": "id-laga-dari-daftar",
      "league": "Nama Liga",
      "match": "Home Team vs Away Team",
      "kickoffWib": "22:00 WIB",
      "market": "Pilihan Market Tegas",
      "odds": 1.85,
      "confidence": 80,
      "analysis": {
        "xgForm": "Ringkasan xG & performa kandang-tandang...",
        "squadInjury": "Kabar cedera, skorsing & rotasi terbaru...",
        "tactics": "Benturan taktik kedua tim...",
        "matchContext": "Urgensi / konteks pertandingan...",
        "valueOdds": "Kalkulasi implied probability vs odds pasar real..."
      }
    }
  ]
}`;

  const { response, groundingUsed } = await generateWithOptionalGrounding(ai, {
    contents: prompt,
    config: {
      systemInstruction: FIVE_PILLAR_SYSTEM_PROMPT,
      tools: [{ googleSearch: {} }],
      temperature: 0.3,
    },
  });

  const parsed = parseAIJson(response.text);
  const rawLegs = Array.isArray(parsed)
    ? parsed
    : Array.isArray(parsed?.legs)
      ? parsed.legs
      : [];

  if (rawLegs.length === 0) {
    throw new Error('AI tidak mengembalikan kombinasi leg dari jadwal tersedia.');
  }

  // Sinkronkan metadata liga/kickoffWib dengan jadwal real The Odds API dan kumpulkan cadangan
  const selectedIds = new Set();
  const selectedMatchNames = new Set();

  const normalizedLegs = rawLegs.slice(0, desiredLegs).map((rawLeg, idx) => {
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
          ? `auto-${matchedEvent.id}-${idx}`
          : `auto-${Date.now()}-${idx}`,
        matchId: matchedEvent?.id || rawLeg.id,
        league: matchedEvent?.league || rawLeg.league,
        match: matchedEvent?.match || rawLeg.match,
        kickoffWib: matchedEvent?.kickoffWib || rawLeg.kickoffWib,
      },
      idx
    );
  });

  const availableMatches = matches
    .filter(
      (ev) =>
        !selectedIds.has(ev.id) &&
        !selectedMatchNames.has(ev.match.toLowerCase())
    )
    .map((ev) => ({
      id: ev.id,
      league: ev.league,
      kickoffWib: ev.kickoffWib,
      match: ev.match,
      bookmaker: ev.bookmaker,
      odds: ev.odds,
    }));

  const groundingQueries =
    response.candidates?.[0]?.groundingMetadata?.webSearchQueries || [];

  return {
    legs: normalizedLegs,
    availableMatches,
    groundingUsed,
    groundingQueries,
  };
}
