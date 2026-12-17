import { readCache, writeCache } from '../utils/cache.js';

const ODDS_API_BASE = 'https://api.the-odds-api.com/v4/sports';
const CACHE_KEY_PREFIX = 'v2_';

const LEAGUE_DEFINITIONS = [
  {
    id: 'premier-league',
    label: 'Premier League',
    sportKey: 'soccer_epl',
    aliases: ['premier league', 'epl', 'soccer_epl'],
  },
  {
    id: 'la-liga',
    label: 'La Liga',
    sportKey: 'soccer_spain_la_liga',
    aliases: ['la liga', 'laliga', 'lal', 'soccer_spain_la_liga'],
  },
  {
    id: 'serie-a',
    label: 'Serie A',
    sportKey: 'soccer_italy_serie_a',
    aliases: ['serie a', 'isa', 'soccer_italy_serie_a'],
  },
  {
    id: 'bundesliga',
    label: 'Bundesliga',
    sportKey: 'soccer_germany_bundesliga',
    aliases: ['bundesliga', 'bun', 'soccer_germany_bundesliga'],
  },
  {
    id: 'champions-league',
    label: 'Champions League',
    sportKey: 'soccer_uefa_champs_league',
    aliases: [
      'champions league',
      'uefa champions league',
      'ucl',
      'soccer_uefa_champs_league',
    ],
  },
  {
    id: 'eredivisie',
    label: 'Eredivisie',
    sportKey: 'soccer_netherlands_eredivisie',
    aliases: ['eredivisie', 'ere', 'soccer_netherlands_eredivisie'],
  },
  {
    id: 'ligue-1',
    label: 'Ligue 1',
    sportKey: 'soccer_france_ligue_one',
    aliases: ['ligue 1', 'l1', 'soccer_france_ligue_one'],
  },
  {
    id: 'europa-league',
    label: 'Europa League',
    sportKey: 'soccer_uefa_europa_league',
    aliases: [
      'europa league',
      'uefa europa league',
      'uel',
      'soccer_uefa_europa_league',
    ],
  },
];

const PREFERRED_BOOKMAKER_KEYS = ['pinnacle', 'onexbet', '1xbet', 'bet365'];

const wibFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Jakarta',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

const wibShortDateFormatter = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta',
  weekday: 'short',
  day: 'numeric',
  month: 'short',
});

export function convertUtcToWib(isoUtc) {
  const dateObj = new Date(isoUtc);
  if (Number.isNaN(dateObj.getTime())) {
    return { dateWib: '', kickoffWib: 'TBA WIB', dateLabelWib: '' };
  }

  const parts = wibFormatter.formatToParts(dateObj);
  const map = {};
  for (const part of parts) {
    if (part.type !== 'literal') {
      map[part.type] = part.value;
    }
  }

  const hour = map.hour === '24' ? '00' : map.hour;
  const dateWib = `${map.year}-${map.month}-${map.day}`;
  const kickoffWib = `${hour}:${map.minute} WIB`;
  const dateLabelWib = wibShortDateFormatter.format(dateObj);

  return { dateWib, kickoffWib, dateLabelWib };
}

export function formatWibDateLabel(isoDate) {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return '';
  const d = new Date(`${isoDate}T12:00:00+07:00`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return wibShortDateFormatter.format(d);
}

export function getTodayWibDate() {
  return convertUtcToWib(new Date().toISOString()).dateWib;
}

export function resolveLeagueConfig(leagueInput) {
  const normalized = String(leagueInput || '')
    .trim()
    .toLowerCase();

  return (
    LEAGUE_DEFINITIONS.find(
      (def) =>
        def.id === normalized ||
        def.sportKey === normalized ||
        def.aliases.includes(normalized)
    ) || null
  );
}

function getBookmakerPriority(bookmaker) {
  const key = String(bookmaker?.key || '').toLowerCase();
  const title = String(bookmaker?.title || '').toLowerCase();

  const idx = PREFERRED_BOOKMAKER_KEYS.findIndex(
    (pref) => key.includes(pref) || title.includes(pref)
  );
  return idx === -1 ? 99 : idx;
}

function computeMedian(values) {
  const valid = values
    .map((v) => Number(v))
    .filter((v) => Number.isFinite(v) && v >= 1.01)
    .sort((a, b) => a - b);

  if (valid.length === 0) return null;
  const mid = Math.floor(valid.length / 2);
  const raw =
    valid.length % 2 === 0 ? (valid[mid - 1] + valid[mid]) / 2 : valid[mid];
  return Number(raw.toFixed(2));
}

function extractH2HFromMarket(market, homeTeam, awayTeam) {
  if (!market || !Array.isArray(market.outcomes)) return null;

  let home = null;
  let draw = null;
  let away = null;

  for (const outcome of market.outcomes) {
    const name = String(outcome.name || '').trim();
    const price = Number(outcome.price);
    if (!Number.isFinite(price)) continue;

    if (name.toLowerCase() === 'draw') {
      draw = Number(price.toFixed(2));
    } else if (name.toLowerCase() === String(homeTeam).toLowerCase()) {
      home = Number(price.toFixed(2));
    } else if (name.toLowerCase() === String(awayTeam).toLowerCase()) {
      away = Number(price.toFixed(2));
    }
  }

  if ((!home || !away) && market.outcomes.length >= 2) {
    const nonDraws = market.outcomes.filter(
      (o) => String(o.name || '').toLowerCase() !== 'draw'
    );
    if (!home && nonDraws[0]?.price) {
      home = Number(Number(nonDraws[0].price).toFixed(2));
    }
    if (!away && nonDraws[1]?.price) {
      away = Number(Number(nonDraws[1].price).toFixed(2));
    }
  }

  if (!home && !away) return null;
  return { home, draw, away };
}

function extractTotalsFromMarket(market) {
  if (!market || !Array.isArray(market.outcomes) || market.outcomes.length === 0) {
    return null;
  }

  const over25 = market.outcomes.find(
    (o) => String(o.name).toLowerCase() === 'over' && Number(o.point) === 2.5
  );
  const under25 = market.outcomes.find(
    (o) => String(o.name).toLowerCase() === 'under' && Number(o.point) === 2.5
  );

  if (over25 && under25) {
    return {
      point: 2.5,
      over: Number(Number(over25.price).toFixed(2)),
      under: Number(Number(under25.price).toFixed(2)),
    };
  }

  const firstOver = market.outcomes.find(
    (o) => String(o.name).toLowerCase() === 'over'
  );
  const firstUnder = market.outcomes.find(
    (o) => String(o.name).toLowerCase() === 'under'
  );

  if (!firstOver && !firstUnder) return null;

  return {
    point: Number(firstOver?.point ?? firstUnder?.point ?? 2.5),
    over: firstOver?.price ? Number(Number(firstOver.price).toFixed(2)) : null,
    under: firstUnder?.price ? Number(Number(firstUnder.price).toFixed(2)) : null,
  };
}

function extractSpreadsFromMarket(market, homeTeam, awayTeam) {
  if (!market || !Array.isArray(market.outcomes) || market.outcomes.length < 2) {
    return null;
  }

  const homeOut =
    market.outcomes.find(
      (o) => String(o.name || '').toLowerCase() === String(homeTeam).toLowerCase()
    ) || market.outcomes[0];
  const awayOut =
    market.outcomes.find(
      (o) => String(o.name || '').toLowerCase() === String(awayTeam).toLowerCase()
    ) || market.outcomes[1];

  const homePrice = Number(homeOut?.price);
  const awayPrice = Number(awayOut?.price);
  const homePoint = Number(homeOut?.point);

  if (!Number.isFinite(homePrice) || !Number.isFinite(awayPrice) || !Number.isFinite(homePoint)) {
    return null;
  }

  return {
    point: homePoint,
    home: Number(homePrice.toFixed(2)),
    away: Number(awayPrice.toFixed(2)),
  };
}

/**
 * Menghitung turunan odds matematis DC (1X, X2, 12) dan AH 0.0 (DNB) dari 1X2 live
 * menggunakan normalisasi implied probability dengan margin sportsbook ~5%.
 */
export function deriveMarketsFromH2H(h2h) {
  if (!h2h?.home || !h2h?.draw || !h2h?.away) return null;

  const pHome = 1 / h2h.home;
  const pDraw = 1 / h2h.draw;
  const pAway = 1 / h2h.away;
  const totalImplied = pHome + pDraw + pAway;

  const fairHome = pHome / totalImplied;
  const fairDraw = pDraw / totalImplied;
  const fairAway = pAway / totalImplied;

  // Margin sportsbook ~5% (overround = 1.05) -> offeredOdds = 1 / (fairProb * 1.05)
  const SPORTSBOOK_OVERROUND = 1.05;
  const toDerivedOdds = (fairProb) =>
    Number(
      Math.max(1.03, 1 / (Math.max(fairProb, 0.04) * SPORTSBOOK_OVERROUND)).toFixed(2)
    );

  const nonDrawSum = Math.max(fairHome + fairAway, 0.08);

  return {
    DC: {
      '1X': toDerivedOdds(fairHome + fairDraw),
      X2: toDerivedOdds(fairDraw + fairAway),
      '12': toDerivedOdds(fairHome + fairAway),
    },
    AH_0: {
      home: toDerivedOdds(fairHome / nonDrawSum),
      away: toDerivedOdds(fairAway / nonDrawSum),
    },
  };
}

function summarizeBookmakersCompact(rawEvent) {
  const bookmakers = Array.isArray(rawEvent.bookmakers)
    ? [...rawEvent.bookmakers]
    : [];

  bookmakers.sort((a, b) => {
    const prioDiff = getBookmakerPriority(a) - getBookmakerPriority(b);
    if (prioDiff !== 0) return prioDiff;
    return (b.markets?.length || 0) - (a.markets?.length || 0);
  });

  // Ambil daftar kandidat bookmaker (prioritas Pinnacle/1xBet/Bet365 lalu konsensus median)
  const h2hSamples = [];
  const totalsSamples = [];
  const spreadsSamples = [];

  for (const bm of bookmakers) {
    const h2hM = bm.markets?.find((m) => m.key === 'h2h');
    const totM = bm.markets?.find((m) => m.key === 'totals');
    const sprM = bm.markets?.find((m) => m.key === 'spreads');

    if (h2hM) {
      const parsed = extractH2HFromMarket(h2hM, rawEvent.home_team, rawEvent.away_team);
      if (parsed) h2hSamples.push({ bm, ...parsed });
    }
    if (totM) {
      const parsed = extractTotalsFromMarket(totM);
      if (parsed) totalsSamples.push({ bm, ...parsed });
    }
    if (sprM) {
      const parsed = extractSpreadsFromMarket(sprM, rawEvent.home_team, rawEvent.away_team);
      if (parsed) spreadsSamples.push({ bm, ...parsed });
    }
  }

  // Pilih bookmaker prioritas utama jika tersedia, else median semua bookmaker
  const topPriorityH2H = h2hSamples.find((s) => getBookmakerPriority(s.bm) < 99);
  const h2h = topPriorityH2H
    ? { home: topPriorityH2H.home, draw: topPriorityH2H.draw, away: topPriorityH2H.away }
    : h2hSamples.length > 0
      ? {
          home: computeMedian(h2hSamples.map((s) => s.home)),
          draw: computeMedian(h2hSamples.map((s) => s.draw)),
          away: computeMedian(h2hSamples.map((s) => s.away)),
        }
      : null;

  const preferredTotals = totalsSamples.find((s) => getBookmakerPriority(s.bm) < 99 && s.point === 2.5)
    || totalsSamples.find((s) => s.point === 2.5)
    || totalsSamples[0];

  let totals = null;
  if (preferredTotals) {
    const samePointTotals = totalsSamples.filter((s) => s.point === preferredTotals.point);
    totals = getBookmakerPriority(preferredTotals.bm) < 99
      ? {
          point: preferredTotals.point,
          over: preferredTotals.over,
          under: preferredTotals.under,
        }
      : {
          point: preferredTotals.point,
          over: computeMedian(samePointTotals.map((s) => s.over)),
          under: computeMedian(samePointTotals.map((s) => s.under)),
        };
  }

  const preferredSpread = spreadsSamples.find((s) => getBookmakerPriority(s.bm) < 99) || spreadsSamples[0];
  let ah = null;
  if (preferredSpread) {
    const samePointSpreads = spreadsSamples.filter((s) => s.point === preferredSpread.point);
    ah = getBookmakerPriority(preferredSpread.bm) < 99
      ? {
          point: preferredSpread.point,
          home: preferredSpread.home,
          away: preferredSpread.away,
        }
      : {
          point: preferredSpread.point,
          home: computeMedian(samePointSpreads.map((s) => s.home)),
          away: computeMedian(samePointSpreads.map((s) => s.away)),
        };
  }

  const chosenBookmaker =
    topPriorityH2H?.bm?.title ||
    bookmakers[0]?.title ||
    'EU Market Median';

  const derived = deriveMarketsFromH2H(h2h);

  return {
    bookmaker: chosenBookmaker,
    odds: {
      '1X2': h2h,
      'O/U': totals,
      AH: ah,
      DC: derived?.DC || null,
      AH_0: derived?.AH_0 || null,
    },
  };
}

function normalizeOddsEvent(rawEvent, leagueLabel, sportKey) {
  const { dateWib, kickoffWib, dateLabelWib } = convertUtcToWib(
    rawEvent.commence_time
  );
  const { bookmaker, odds } = summarizeBookmakersCompact(rawEvent);

  return {
    id: rawEvent.id,
    sportKey,
    league: leagueLabel,
    commenceTimeUtc: rawEvent.commence_time,
    dateWib,
    dateLabelWib,
    kickoffWib,
    homeTeam: rawEvent.home_team,
    awayTeam: rawEvent.away_team,
    match: `${rawEvent.home_team} vs ${rawEvent.away_team}`,
    bookmaker,
    odds,
  };
}

/**
 * Mengambil jadwal & odds 1 liga dari cache lokal 60 menit atau The Odds API.
 */
async function fetchLeagueOddsWithCache(leagueConfig) {
  const cacheKey = `${CACHE_KEY_PREFIX}${leagueConfig.sportKey}`;
  const cached = await readCache(cacheKey);
  if (cached.hit && cached.data) {
    console.log(
      `[CACHE HIT] ${leagueConfig.sportKey} (sisa TTL ~${cached.remainingMinutes} menit)`
    );
    return {
      events: cached.data.events || [],
      remainingQuota: cached.data.remainingQuota ?? null,
      fromCache: true,
    };
  }

  const apiKey = process.env.ODDS_API_KEY?.trim();
  if (!apiKey) {
    const err = new Error('ODDS_API_KEY belum dikonfigurasi di server/.env');
    err.statusCode = 500;
    throw err;
  }

  console.log(`[CACHE MISS - Fetching The Odds API] ${leagueConfig.sportKey}`);

  const url = `${ODDS_API_BASE}/${encodeURIComponent(
    leagueConfig.sportKey
  )}/odds/?apiKey=${encodeURIComponent(
    apiKey
  )}&regions=eu&markets=h2h,totals,spreads&oddsFormat=decimal`;

  const response = await fetch(url);
  const remainingQuota = response.headers.get('x-requests-remaining');

  if (!response.ok) {
    let apiErrorMsg = `The Odds API error HTTP ${response.status}`;
    try {
      const errJson = await response.json();
      apiErrorMsg = errJson?.message || apiErrorMsg;
    } catch {
      // Abaikan bila bukan JSON
    }

    if (response.status === 404) {
      console.warn(
        `[The Odds API] Sport key "${leagueConfig.sportKey}" sedang tidak aktif/404 (${apiErrorMsg}).`
      );
      await writeCache(cacheKey, {
        events: [],
        remainingQuota,
      });
      return { events: [], remainingQuota, fromCache: false };
    }

    const err = new Error(
      response.status === 401
        ? 'ODDS_API_KEY tidak valid atau ditolak oleh The Odds API (401).'
        : response.status === 429
          ? 'Kuota bulanan/rate limit The Odds API habis (429).'
          : `Gagal mengambil data dari The Odds API: ${apiErrorMsg}`
    );
    err.statusCode = response.status;
    throw err;
  }

  const rawEvents = await response.json();
  const normalizedEvents = Array.isArray(rawEvents)
    ? rawEvents.map((ev) =>
        normalizeOddsEvent(ev, leagueConfig.label, leagueConfig.sportKey)
      )
    : [];

  await writeCache(cacheKey, {
    events: normalizedEvents,
    remainingQuota,
  });

  return {
    events: normalizedEvents,
    remainingQuota,
    fromCache: false,
  };
}

/**
 * Mengambil seluruh jadwal & odds dari daftar liga lalu memfilter berdasarkan 1 atau multi tanggal WIB (`dates` / `date`).
 */
export async function getMatchesByDateAndLeagues({
  dates,
  date,
  leagues = [],
}) {
  const resolvedConfigs = [];
  const seenKeys = new Set();

  for (const item of leagues) {
    const cfg = resolveLeagueConfig(item);
    if (cfg && !seenKeys.has(cfg.sportKey)) {
      seenKeys.add(cfg.sportKey);
      resolvedConfigs.push(cfg);
    }
  }

  if (resolvedConfigs.length === 0) {
    const err = new Error(
      'Tidak ada liga valid yang dipilih untuk diambil dari The Odds API.'
    );
    err.statusCode = 400;
    throw err;
  }

  const rawDates =
    Array.isArray(dates) && dates.length > 0
      ? dates
      : date
        ? [date]
        : [getTodayWibDate()];

  const targetDates = Array.from(
    new Set(
      rawDates
        .map((d) => String(d || '').trim())
        .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
    )
  ).sort();

  const finalDates =
    targetDates.length > 0 ? targetDates : [getTodayWibDate()];
  const targetDateSet = new Set(finalDates);

  const results = await Promise.all(
    resolvedConfigs.map((cfg) => fetchLeagueOddsWithCache(cfg))
  );

  const allEvents = [];
  let latestQuota = null;

  for (const res of results) {
    allEvents.push(...res.events);
    if (res.remainingQuota !== null && res.remainingQuota !== undefined) {
      if (
        latestQuota === null ||
        Number(res.remainingQuota) < Number(latestQuota)
      ) {
        latestQuota = res.remainingQuota;
      }
    }
  }

  const filteredMatches = allEvents
    .filter((ev) => targetDateSet.has(ev.dateWib))
    .sort(
      (a, b) =>
        new Date(a.commenceTimeUtc).getTime() -
        new Date(b.commenceTimeUtc).getTime()
    );

  const todayWib = getTodayWibDate();
  const uniqueDates = Array.from(
    new Set(allEvents.map((ev) => ev.dateWib).filter(Boolean))
  ).sort();

  const upcomingDates = uniqueDates.filter((d) => d >= todayWib);
  const availableDates = (
    upcomingDates.length > 0 ? upcomingDates : uniqueDates
  ).slice(0, 8);

  return {
    dates: finalDates,
    date: finalDates[0],
    matches: filteredMatches,
    totalMatches: filteredMatches.length,
    totalUpcomingAcrossLeagues: allEvents.length,
    availableDates,
    remainingQuota: latestQuota,
  };
}
