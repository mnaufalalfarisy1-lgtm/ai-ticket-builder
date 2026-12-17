import { readCache, writeCache } from '../utils/cache.js';

const ODDS_API_BASE = 'https://api.the-odds-api.com/v4/sports';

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

export function convertUtcToWib(isoUtc) {
  const dateObj = new Date(isoUtc);
  if (Number.isNaN(dateObj.getTime())) {
    return { dateWib: '', kickoffWib: 'TBA WIB' };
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

  return { dateWib, kickoffWib };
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

function extractH2HOdds(market, homeTeam, awayTeam) {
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

  // Fallback posisi standar jika nama tim sedikit berbeda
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

function extractTotalsOdds(market) {
  if (!market || !Array.isArray(market.outcomes) || market.outcomes.length === 0) {
    return null;
  }

  // Prioritaskan line 2.5 bila tersedia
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

function deriveExtraMarketReferences(h2h) {
  if (!h2h?.home || !h2h?.draw || !h2h?.away) return null;

  const pHome = 1 / h2h.home;
  const pDraw = 1 / h2h.draw;
  const pAway = 1 / h2h.away;
  const margin = pHome + pDraw + pAway;

  const fairHome = pHome / margin;
  const fairDraw = pDraw / margin;
  const fairAway = pAway / margin;

  const roundOdds = (prob) =>
    Number(Math.max(1.03, (1 / Math.max(prob, 0.05)) * 0.96).toFixed(2));

  return {
    doubleChance: {
      '1X': roundOdds(fairHome + fairDraw),
      X2: roundOdds(fairDraw + fairAway),
      '12': roundOdds(fairHome + fairAway),
    },
    ah0: {
      home: roundOdds(fairHome / Math.max(fairHome + fairAway, 0.1)),
      away: roundOdds(fairAway / Math.max(fairHome + fairAway, 0.1)),
    },
  };
}

function normalizeOddsEvent(rawEvent, leagueLabel, sportKey) {
  const { dateWib, kickoffWib } = convertUtcToWib(rawEvent.commence_time);
  const bookmakers = Array.isArray(rawEvent.bookmakers)
    ? [...rawEvent.bookmakers]
    : [];

  // Urutkan bookmaker berdasarkan prioritas Pinnacle/1xBet/Bet365 + kelengkapan market
  bookmakers.sort((a, b) => {
    const prioDiff = getBookmakerPriority(a) - getBookmakerPriority(b);
    if (prioDiff !== 0) return prioDiff;
    return (b.markets?.length || 0) - (a.markets?.length || 0);
  });

  let h2h = null;
  let totals = null;
  let chosenBookmaker = bookmakers[0]?.title || 'Market Consensus';

  for (const bm of bookmakers) {
    const h2hMarket = bm.markets?.find((m) => m.key === 'h2h');
    const totalsMarket = bm.markets?.find((m) => m.key === 'totals');

    if (!h2h && h2hMarket) {
      h2h = extractH2HOdds(h2hMarket, rawEvent.home_team, rawEvent.away_team);
      if (h2h) chosenBookmaker = bm.title || bm.key;
    }
    if (!totals && totalsMarket) {
      totals = extractTotalsOdds(totalsMarket);
    }
    if (h2h && totals) break;
  }

  const derived = deriveExtraMarketReferences(h2h);

  return {
    id: rawEvent.id,
    sportKey,
    league: leagueLabel,
    commenceTimeUtc: rawEvent.commence_time,
    dateWib,
    kickoffWib,
    homeTeam: rawEvent.home_team,
    awayTeam: rawEvent.away_team,
    match: `${rawEvent.home_team} vs ${rawEvent.away_team}`,
    bookmaker: chosenBookmaker,
    odds: {
      h2h,
      totals,
      ...(derived ? { derived } : {}),
    },
  };
}

/**
 * Mengambil jadwal & odds 1 liga dari cache lokal 60 menit atau The Odds API.
 */
async function fetchLeagueOddsWithCache(leagueConfig) {
  const cached = await readCache(leagueConfig.sportKey);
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
  )}&regions=eu&markets=h2h,totals&oddsFormat=decimal`;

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

    // Jika kompetisi sedang off-season / tidak aktif (404 UNKNOWN_SPORT), cache kosong sementara
    if (response.status === 404) {
      console.warn(
        `[The Odds API] Sport key "${leagueConfig.sportKey}" sedang tidak aktif/404 (${apiErrorMsg}).`
      );
      await writeCache(leagueConfig.sportKey, {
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

  await writeCache(leagueConfig.sportKey, {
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
 * Mengambil seluruh jadwal & odds dari daftar liga lalu memfilter berdasarkan tanggal WIB.
 */
export async function getMatchesByDateAndLeagues({ date, leagues = [] }) {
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

  const targetDate = (date || getTodayWibDate()).trim();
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
    .filter((ev) => ev.dateWib === targetDate)
    .sort(
      (a, b) =>
        new Date(a.commenceTimeUtc).getTime() -
        new Date(b.commenceTimeUtc).getTime()
    );

  // Kumpulkan tanggal terdekat yang memiliki jadwal di liga-liga terpilih
  const todayWib = getTodayWibDate();
  const uniqueDates = Array.from(
    new Set(allEvents.map((ev) => ev.dateWib).filter(Boolean))
  ).sort();

  const upcomingDates = uniqueDates.filter((d) => d >= todayWib);
  const availableDates = (
    upcomingDates.length > 0 ? upcomingDates : uniqueDates
  ).slice(0, 8);

  return {
    date: targetDate,
    matches: filteredMatches,
    totalMatches: filteredMatches.length,
    totalUpcomingAcrossLeagues: allEvents.length,
    availableDates,
    remainingQuota: latestQuota,
  };
}
