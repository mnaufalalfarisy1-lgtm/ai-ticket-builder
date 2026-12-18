import { mkdirSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const FC26_CACHE_DIR = process.env.VERCEL
  ? path.join(os.tmpdir(), 'ai-parlay-cache', 'fc26')
  : path.resolve(__dirname, '../.cache/fc26');

const FC26_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 hari (10080 menit)
const TAVILY_ENDPOINT = 'https://api.tavily.com/search';
const FC26_SWEET_SPOT_LIMIT = 1150; // Kisaran 1.000–1.200 karakter per laga

function slugifyTeamMatch(text) {
  return String(text || 'fc26-match')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 80);
}

function cleanNoise(text) {
  return String(text || '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function resolveTeamsFromMatch(matchObj) {
  let homeTeam = typeof matchObj === 'object' ? String(matchObj?.homeTeam || '').trim() : '';
  let awayTeam = typeof matchObj === 'object' ? String(matchObj?.awayTeam || '').trim() : '';
  const rawMatch =
    typeof matchObj === 'string'
      ? matchObj.trim()
      : String(matchObj?.match || '').trim() ||
        (homeTeam && awayTeam ? `${homeTeam} vs ${awayTeam}` : '');

  if ((!homeTeam || !awayTeam) && rawMatch) {
    const parts = rawMatch.split(/\s+vs\.?\s+/i);
    if (parts.length === 2) {
      homeTeam = parts[0].trim();
      awayTeam = parts[1].trim();
    }
  }

  return {
    homeTeam,
    awayTeam,
    matchName: rawMatch || `${homeTeam} vs ${awayTeam}`.trim(),
  };
}

function buildFc26Query(matchObj) {
  const { homeTeam, awayTeam, matchName } = resolveTeamsFromMatch(matchObj);
  const pair = homeTeam && awayTeam ? `${homeTeam} vs ${awayTeam}` : matchName;
  return {
    matchName,
    query: `${pair} EA FC 26 team ratings squad OVR attack midfield defense formation tactics`.trim(),
  };
}

function getFc26CachePath(matchName) {
  const slug = slugifyTeamMatch(matchName);
  return path.join(FC26_CACHE_DIR, `${slug}_fc26.json`);
}

function ensureFc26CacheDir() {
  mkdirSync(FC26_CACHE_DIR, { recursive: true });
}

async function readFc26Cache(matchName) {
  try {
    ensureFc26CacheDir();
    const raw = await readFile(getFc26CachePath(matchName), 'utf8');
    const parsed = JSON.parse(raw);

    if (!parsed || typeof parsed.fetchedAt !== 'number' || !parsed.data) {
      return { hit: false, data: null };
    }

    const ageMs = Date.now() - parsed.fetchedAt;
    if (ageMs >= FC26_TTL_MS) {
      return { hit: false, data: null };
    }

    const remainingHours = Math.max(
      1,
      Math.ceil((FC26_TTL_MS - ageMs) / (60 * 60 * 1000))
    );
    return { hit: true, data: parsed.data, remainingHours };
  } catch {
    return { hit: false, data: null };
  }
}

async function writeFc26Cache(matchName, data) {
  try {
    ensureFc26CacheDir();
    await writeFile(
      getFc26CachePath(matchName),
      JSON.stringify(
        {
          match: matchName,
          fetchedAt: Date.now(),
          expiresAt: Date.now() + FC26_TTL_MS,
          data,
        },
        null,
        2
      ),
      'utf8'
    );
  } catch (err) {
    console.warn(
      `[FC26 Cache Warning] Gagal menulis cache riset "${matchName}":`,
      err?.message || err
    );
  }
}

/**
 * Pangkas ringkasan riset rating EA FC 26 pada sweet spot 1.000–1.200 karakter per laga.
 */
export function formatFc26ResearchSummary(matchName, tavilyPayload) {
  const answer = cleanNoise(tavilyPayload?.answer || '');
  const results = Array.isArray(tavilyPayload?.results)
    ? tavilyPayload.results
    : [];

  const header = `Match (EA FC 26): ${matchName}`;
  const answerBlock = answer ? `Ringkasan Rating & Meta: ${answer}` : '';

  let currentText = [header, answerBlock].filter(Boolean).join('\n');
  let remainingBudget = Math.max(0, FC26_SWEET_SPOT_LIMIT - currentText.length);

  const snippetLines = [];
  for (const [idx, art] of results.slice(0, 3).entries()) {
    if (remainingBudget < 70) break;
    const cleanTitle = cleanNoise(art?.title || 'Database FC 26').slice(0, 65);
    const cleanBody = cleanNoise(art?.content || '');
    if (!cleanBody) continue;

    const prefix = `  [${idx + 1}] ${cleanTitle}: `;
    const sliceLimit = Math.max(0, remainingBudget - prefix.length - 4);
    if (sliceLimit < 45) break;

    const snippet = cleanBody.slice(0, sliceLimit);
    const line = `${prefix}${snippet}`;
    snippetLines.push(line);
    remainingBudget -= line.length + 1;
  }

  if (snippetLines.length === 0 && !answer) {
    return `${header}\nCatatan: Data rating EA FC 26 belum terkonfirmasi di riset`;
  }

  if (snippetLines.length > 0) {
    currentText = `${currentText}\nReferensi FC 26:\n${snippetLines.join('\n')}`;
  }

  return currentText;
}

function buildUnconfirmedResearchItem(matchName) {
  return {
    match: matchName,
    summary: `Match (EA FC 26): ${matchName}\nCatatan: Data rating EA FC 26 belum terkonfirmasi di riset`,
    sources: [],
    unconfirmed: true,
    fromCache: false,
  };
}

/**
 * Meriset 1 pertandingan EA FC 26 via Tavily Search API (cache 7 hari).
 * Tidak melempar crash bila klub kecil gagal diriset; kembalikan catatan jujur.
 */
export async function researchFc26Match(matchObj) {
  const { matchName, query } = buildFc26Query(matchObj);
  if (!matchName) {
    return buildUnconfirmedResearchItem('Unknown FC 26 Match');
  }

  const cached = await readFc26Cache(matchName);
  if (cached.hit && cached.data) {
    console.log(
      `[FC26 RESEARCH CACHE HIT] ${matchName} (sisa TTL ~${cached.remainingHours} jam)`
    );
    return {
      ...cached.data,
      fromCache: true,
    };
  }

  const apiKey = process.env.TAVILY_API_KEY?.trim();
  if (!apiKey) {
    console.warn(
      `[FC26 TAVILY SKIP] TAVILY_API_KEY belum diset, fallback data belum terkonfirmasi untuk "${matchName}".`
    );
    return buildUnconfirmedResearchItem(matchName);
  }

  console.log(`[FC26 TAVILY FETCH] ${matchName} -> "${query}"`);

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 12000);

    let response;
    try {
      response = await fetch(TAVILY_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        signal: controller.signal,
        body: JSON.stringify({
          api_key: apiKey,
          query,
          search_depth: 'basic',
          max_results: 4,
          include_answer: true,
        }),
      });
    } finally {
      clearTimeout(timeoutId);
    }

    if (!response.ok) {
      const errBody = await response.text().catch(() => '');
      console.warn(
        `[FC26 TAVILY WARN] HTTP ${response.status} untuk "${matchName}": ${errBody.slice(0, 120)}`
      );
      return buildUnconfirmedResearchItem(matchName);
    }

    const payload = await response.json();
    const rawResults = Array.isArray(payload?.results) ? payload.results : [];
    const hasContent =
      Boolean(cleanNoise(payload?.answer || '')) || rawResults.length > 0;

    if (!hasContent) {
      return buildUnconfirmedResearchItem(matchName);
    }

    const sources = rawResults
      .filter((r) => r?.url && /^https?:\/\//i.test(r.url))
      .slice(0, 2)
      .map((r) => ({
        title: cleanNoise(r.title || 'EA FC 26 Database').slice(0, 80),
        url: r.url,
      }));

    const summary = formatFc26ResearchSummary(matchName, payload);
    const resultItem = {
      match: matchName,
      summary,
      sources,
      unconfirmed: false,
    };

    await writeFc26Cache(matchName, resultItem);
    return {
      ...resultItem,
      fromCache: false,
    };
  } catch (err) {
    console.warn(
      `[FC26 TAVILY FALLBACK] Gagal meriset "${matchName}":`,
      err?.message || err
    );
    return buildUnconfirmedResearchItem(matchName);
  }
}

/**
 * Meriset batch pertandingan EA FC 26 (cap maks 8 laga, concurrency maks 3).
 */
export async function researchFc26MatchesBatch(matches = [], maxMatches = 8) {
  const candidates = Array.isArray(matches)
    ? matches.slice(0, Math.min(8, maxMatches))
    : [];
  const items = new Array(candidates.length);
  const concurrency = Math.min(3, Math.max(1, candidates.length));
  let cursor = 0;

  const workers = Array.from({ length: concurrency }, async () => {
    while (cursor < candidates.length) {
      const idx = cursor;
      cursor += 1;
      items[idx] = await researchFc26Match(candidates[idx]);
    }
  });

  await Promise.all(workers);

  const validItems = items.filter(Boolean);
  return {
    items: validItems,
    combinedSummary: validItems.map((it) => it.summary).join('\n\n---\n\n'),
  };
}
