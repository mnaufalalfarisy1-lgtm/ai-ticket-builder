import { mkdirSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const RESEARCH_CACHE_DIR = process.env.VERCEL
  ? path.join(os.tmpdir(), 'ai-parlay-cache', 'research')
  : path.resolve(__dirname, '../.cache/research');
const RESEARCH_TTL_MS = 4 * 60 * 60 * 1000; // 4 jam (240 menit)
const TAVILY_ENDPOINT = 'https://api.tavily.com/search';
const SWEET_SPOT_CHAR_LIMIT = 1400; // Sweet spot 1.200–1.500 karakter per laga

const wibDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Jakarta',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

function getTodayWibDate() {
  return wibDateFormatter.format(new Date());
}

function slugifyMatch(text) {
  return String(text || 'match')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 80);
}

function formatMonthYearEn(dateStr) {
  const safeDate =
    dateStr && /^\d{4}-\d{2}-\d{2}$/.test(dateStr)
      ? dateStr
      : getTodayWibDate();
  const parsed = new Date(`${safeDate}T00:00:00+07:00`);
  if (Number.isNaN(parsed.getTime())) {
    return 'December 2026';
  }
  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  }).format(parsed);
}

function getResearchCachePath(matchName, dateWib, includeCorners = false) {
  const slug = slugifyMatch(matchName);
  const safeDate = String(dateWib || getTodayWibDate()).replace(
    /[^0-9-]/g,
    ''
  );
  const suffix = includeCorners ? '_corners' : '';
  return path.join(RESEARCH_CACHE_DIR, `${slug}_${safeDate}${suffix}.json`);
}

function ensureResearchCacheDir() {
  mkdirSync(RESEARCH_CACHE_DIR, { recursive: true });
}

async function readResearchCache(matchName, dateWib, includeCorners = false) {
  try {
    ensureResearchCacheDir();
    const filePath = getResearchCachePath(matchName, dateWib, includeCorners);
    const raw = await readFile(filePath, 'utf8');
    const parsed = JSON.parse(raw);

    if (!parsed || typeof parsed.fetchedAt !== 'number' || !parsed.data) {
      return { hit: false, data: null };
    }

    const ageMs = Date.now() - parsed.fetchedAt;
    if (ageMs >= RESEARCH_TTL_MS) {
      return { hit: false, data: null };
    }

    const remainingMinutes = Math.max(
      1,
      Math.ceil((RESEARCH_TTL_MS - ageMs) / 60000)
    );
    return { hit: true, data: parsed.data, remainingMinutes };
  } catch {
    return { hit: false, data: null };
  }
}

async function writeResearchCache(
  matchName,
  dateWib,
  data,
  includeCorners = false
) {
  try {
    ensureResearchCacheDir();
    const filePath = getResearchCachePath(matchName, dateWib, includeCorners);
    await writeFile(
      filePath,
      JSON.stringify(
        {
          match: matchName,
          dateWib,
          includeCorners,
          fetchedAt: Date.now(),
          expiresAt: Date.now() + RESEARCH_TTL_MS,
          data,
        },
        null,
        2
      ),
      'utf8'
    );
  } catch (err) {
    console.warn(
      `[Research Cache Warning] Gagal menulis cache riset "${matchName}":`,
      err?.message || err
    );
  }
}

function buildResearchQuery(matchObj, includeCorners = false) {
  const rawMatch =
    typeof matchObj === 'string'
      ? matchObj
      : matchObj?.match ||
        (matchObj?.homeTeam && matchObj?.awayTeam
          ? `${matchObj.homeTeam} vs ${matchObj.awayTeam}`
          : '');

  const dateWib =
    (typeof matchObj === 'object' && matchObj?.dateWib) || getTodayWibDate();
  const monthYear = formatMonthYearEn(dateWib);

  let homeTeam = typeof matchObj === 'object' ? matchObj?.homeTeam : '';
  let awayTeam = typeof matchObj === 'object' ? matchObj?.awayTeam : '';

  if ((!homeTeam || !awayTeam) && rawMatch) {
    const parts = rawMatch.split(/\s+vs\.?\s+/i);
    if (parts.length === 2) {
      homeTeam = parts[0].trim();
      awayTeam = parts[1].trim();
    }
  }

  let query =
    homeTeam && awayTeam
      ? `${homeTeam} vs ${awayTeam} ${monthYear} injury news key players lineup home away form xG BTTS preview`
      : `${rawMatch} ${monthYear} injury news key players lineup home away form xG BTTS preview`;

  if (includeCorners) {
    query = `${query} corners average stats`;
  }

  return {
    matchName: rawMatch || `${homeTeam} vs ${awayTeam}`,
    dateWib,
    query: query.trim(),
  };
}

function cleanNoise(text) {
  return String(text || '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/**
 * Sweet spot pemangkasan: pertahankan `answer` Tavily secara utuh,
 * lalu tambahkan potongan bersih 2–3 artikel teratas hingga batas 1.200–1.500 karakter.
 */
export function formatSweetSpotSummary(matchName, dateWib, tavilyPayload) {
  const answer = cleanNoise(tavilyPayload?.answer || '');
  const results = Array.isArray(tavilyPayload?.results)
    ? tavilyPayload.results
    : [];

  const header = `Match: ${matchName} (${dateWib})`;
  const answerBlock = answer ? `Ringkasan: ${answer}` : '';

  let currentText = [header, answerBlock].filter(Boolean).join('\n');
  let remainingBudget = Math.max(0, SWEET_SPOT_CHAR_LIMIT - currentText.length);

  const snippetLines = [];
  for (const [idx, art] of results.slice(0, 3).entries()) {
    if (remainingBudget < 80) break;
    const cleanTitle = cleanNoise(art?.title || 'Artikel').slice(0, 70);
    const cleanBody = cleanNoise(art?.content || '');
    if (!cleanBody) continue;

    const prefix = `  [${idx + 1}] ${cleanTitle}: `;
    const sliceLimit = Math.max(0, remainingBudget - prefix.length - 4);
    if (sliceLimit < 50) break;

    const snippet = cleanBody.slice(0, sliceLimit);
    const line = `${prefix}${snippet}`;
    snippetLines.push(line);
    remainingBudget -= line.length + 1;
  }

  if (snippetLines.length > 0) {
    currentText = `${currentText}\nSumber Artikel:\n${snippetLines.join('\n')}`;
  }

  return currentText;
}

/**
 * Meriset 1 pertandingan via Tavily Search API dengan persistent cache 4 jam.
 */
export async function researchMatch(matchObj, { includeCorners = false } = {}) {
  const apiKey = process.env.TAVILY_API_KEY?.trim();
  if (!apiKey) {
    const err = new Error(
      'TAVILY_API_KEY belum dikonfigurasi di server/.env. Riset web real-time diperlukan agar analisis tidak berhalusinasi.'
    );
    err.statusCode = 500;
    throw err;
  }

  const { matchName, dateWib, query } = buildResearchQuery(
    matchObj,
    includeCorners
  );
  if (!matchName) {
    throw new Error('Nama pertandingan kosong untuk riset Tavily.');
  }

  const cached = await readResearchCache(matchName, dateWib, includeCorners);
  if (cached.hit && cached.data) {
    console.log(
      `[RESEARCH CACHE HIT] ${matchName}${includeCorners ? ' (+corners)' : ''} (${dateWib}, sisa TTL ~${cached.remainingMinutes} menit)`
    );
    return {
      ...cached.data,
      fromCache: true,
    };
  }

  console.log(`[TAVILY FETCH] ${matchName} -> "${query}"`);

  const response = await fetch(TAVILY_ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      api_key: apiKey,
      query,
      search_depth: 'basic',
      max_results: 4,
      include_answer: true,
    }),
  });

  if (!response.ok) {
    let errText = `Tavily API error HTTP ${response.status}`;
    try {
      const errJson = await response.json();
      errText =
        errJson?.detail?.error || errJson?.error || errJson?.message || errText;
    } catch {
      // Abaikan bila bukan JSON
    }
    const err = new Error(
      response.status === 401
        ? 'TAVILY_API_KEY tidak valid atau ditolak oleh Tavily API (401).'
        : response.status === 429
          ? 'Kuota / rate limit Tavily API tercapai (429).'
          : `Gagal mengambil riset dari Tavily API: ${errText}`
    );
    err.statusCode = response.status;
    throw err;
  }

  const payload = await response.json();
  const rawResults = Array.isArray(payload?.results) ? payload.results : [];

  const sources = rawResults
    .filter((r) => r?.url)
    .slice(0, 4)
    .map((r) => ({
      title: String(r.title || 'Sumber Web').trim(),
      url: String(r.url).trim(),
    }));

  const structured = {
    match: matchName,
    dateWib,
    includeCorners,
    query,
    answer: cleanNoise(payload?.answer || ''),
    sources,
    summaryText: formatSweetSpotSummary(matchName, dateWib, payload),
  };

  await writeResearchCache(matchName, dateWib, structured, includeCorners);

  return {
    ...structured,
    fromCache: false,
  };
}

/**
 * Meriset maksimal 10 pertandingan kandidat dengan batas concurrency maksimal 3 request paralel.
 * Anti-Halusinasi: melempar error jika TAVILY_API_KEY kosong atau seluruh panggilan Tavily gagal.
 */
export async function researchMatchesBatch(
  matches = [],
  maxMatches = 10,
  { includeCorners = false } = {}
) {
  const apiKey = process.env.TAVILY_API_KEY?.trim();
  if (!apiKey) {
    const err = new Error(
      'TAVILY_API_KEY belum dikonfigurasi di server/.env. Riset web wajib aktif untuk mencegah halusinasi AI.'
    );
    err.statusCode = 500;
    throw err;
  }

  const targets = (Array.isArray(matches) ? matches : [])
    .filter((m) => (typeof m === 'string' ? m.trim() : m?.match || m?.homeTeam))
    .slice(0, Math.max(1, maxMatches));

  if (targets.length === 0) {
    const err = new Error('Tidak ada pertandingan untuk diriset.');
    err.statusCode = 400;
    throw err;
  }

  const CONCURRENCY = 3;
  const results = new Array(targets.length);
  const errors = [];
  let cursor = 0;

  async function worker() {
    while (cursor < targets.length) {
      const currentIdx = cursor;
      cursor += 1;
      const item = targets[currentIdx];

      try {
        results[currentIdx] = await researchMatch(item, { includeCorners });
      } catch (err) {
        console.error(
          `[Tavily Error] Gagal riset "${typeof item === 'string' ? item : item?.match}":`,
          err.message
        );
        errors.push(err);
        results[currentIdx] = null;
      }
    }
  }

  const workers = Array.from(
    { length: Math.min(CONCURRENCY, targets.length) },
    () => worker()
  );
  await Promise.all(workers);

  const succeeded = results.filter(Boolean);

  if (succeeded.length === 0) {
    const firstErr = errors[0];
    const err = new Error(
      firstErr?.message ||
        'Seluruh panggilan Tavily Search gagal. Analisis AI dibatalkan agar tidak menghasilkan data halusinasi.'
    );
    err.statusCode = firstErr?.statusCode || 502;
    throw err;
  }

  return {
    items: succeeded,
    failedCount: errors.length,
    combinedSummary: succeeded.map((item) => item.summaryText).join('\n\n---\n\n'),
  };
}
