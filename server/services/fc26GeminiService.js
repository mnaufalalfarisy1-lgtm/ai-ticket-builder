import {
  computeTicketTotalOdds,
  findResearchItemForMatch,
  formatImpliedProbability,
  generateStrictJson,
  getAIClient,
  normalizeSources,
  parseAIJson,
  sanitizeBase64,
  toSafeOdds,
} from './geminiService.js';
import { researchFc26MatchesBatch } from './fc26ResearchService.js';

export const FC26_DEFAULT_MARKETS = [
  '1X2',
  'DC',
  'Over/Under',
  'BTTS',
  'AH',
  'Team Total',
];

function splitTeams(matchText = '', fallbackHome = '', fallbackAway = '') {
  if (fallbackHome && fallbackAway) {
    return {
      homeTeam: String(fallbackHome).trim(),
      awayTeam: String(fallbackAway).trim(),
    };
  }

  const parts = String(matchText || '').split(/\s+vs\.?\s+/i);
  if (parts.length === 2) {
    return {
      homeTeam: parts[0].trim(),
      awayTeam: parts[1].trim(),
    };
  }

  return {
    homeTeam: String(fallbackHome || '').trim(),
    awayTeam: String(fallbackAway || '').trim(),
  };
}

function normalizeOddsList(rawRow) {
  if (Array.isArray(rawRow?.oddsList) && rawRow.oddsList.length > 0) {
    return rawRow.oddsList
      .filter((item) => item && (item.market || item.pick) && item.odds)
      .map((item) => ({
        market: String(item.market || '1X2').trim(),
        pick: String(item.pick || item.selection || item.market || '1X2').trim(),
        odds: toSafeOdds(item.odds, 1.85),
      }));
  }

  if (rawRow?.market && rawRow?.odds) {
    return [
      {
        market: String(rawRow.market).trim(),
        pick: String(rawRow.pick || rawRow.market).trim(),
        odds: toSafeOdds(rawRow.odds, 1.85),
      },
    ];
  }

  return [];
}

function normalizeExtractedFc26Row(row, idx) {
  const { homeTeam, awayTeam } = splitTeams(
    row?.match,
    row?.homeTeam,
    row?.awayTeam
  );
  const matchName =
    String(row?.match || '').trim() ||
    (homeTeam && awayTeam ? `${homeTeam} vs ${awayTeam}` : `FC 26 Match ${idx + 1}`);

  return {
    id: String(row?.id || `fc26-${Date.now()}-${idx + 1}`),
    match: matchName,
    homeTeam,
    awayTeam,
    league: String(row?.league || 'EA FC 26 Club / League').trim(),
    kickoff: String(row?.kickoff || row?.kickoffWib || 'TBA').trim(),
    oddsList: normalizeOddsList(row),
    homeSeasonStats: String(row?.homeSeasonStats || '').trim(),
    awaySeasonStats: String(row?.awaySeasonStats || '').trim(),
    standingsNote: String(row?.standingsNote || '').trim(),
    h2hSummary: String(row?.h2hSummary || '').trim(),
    homeLast5: String(row?.homeLast5 || '').trim(),
    awayLast5: String(row?.awayLast5 || '').trim(),
  };
}

function buildMatchMergeKey(row) {
  const { homeTeam, awayTeam } = splitTeams(
    row?.match,
    row?.homeTeam,
    row?.awayTeam
  );
  const clean = (s) =>
    String(s || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();

  if (homeTeam && awayTeam) {
    return `${clean(homeTeam)}__vs__${clean(awayTeam)}`;
  }
  return clean(row?.match || row?.id || '');
}

function pickRicherString(primary, incoming) {
  const a = String(primary || '').trim();
  const b = String(incoming || '').trim();
  if (!a) return b;
  if (!b) return a;
  if (a.toLowerCase() === b.toLowerCase()) return a;
  if (a.toLowerCase().includes(b.toLowerCase())) return a;
  if (b.toLowerCase().includes(a.toLowerCase())) return b;
  return `${a} | ${b}`;
}

export function mergeExtractedFc26Matches(rows = []) {
  const mergedMap = new Map();

  for (const row of rows) {
    const key = buildMatchMergeKey(row);
    if (!key) continue;

    if (!mergedMap.has(key)) {
      const seenOdds = new Set();
      const uniqueOdds = [];
      for (const odd of row.oddsList || []) {
        const sig = `${String(odd.market).toLowerCase()}|${String(odd.pick).toLowerCase()}|${Number(odd.odds).toFixed(2)}`;
        if (!seenOdds.has(sig)) {
          seenOdds.add(sig);
          uniqueOdds.push(odd);
        }
      }
      mergedMap.set(key, {
        ...row,
        oddsList: uniqueOdds,
        _seenOdds: seenOdds,
      });
      continue;
    }

    const existing = mergedMap.get(key);
    for (const odd of row.oddsList || []) {
      const sig = `${String(odd.market).toLowerCase()}|${String(odd.pick).toLowerCase()}|${Number(odd.odds).toFixed(2)}`;
      if (!existing._seenOdds.has(sig)) {
        existing._seenOdds.add(sig);
        existing.oddsList.push(odd);
      }
    }

    if (
      (!existing.league || existing.league === 'EA FC 26 Club / League') &&
      row.league &&
      row.league !== 'EA FC 26 Club / League'
    ) {
      existing.league = row.league;
    }
    if ((!existing.kickoff || existing.kickoff === 'TBA') && row.kickoff && row.kickoff !== 'TBA') {
      existing.kickoff = row.kickoff;
    }

    existing.homeSeasonStats = pickRicherString(existing.homeSeasonStats, row.homeSeasonStats);
    existing.awaySeasonStats = pickRicherString(existing.awaySeasonStats, row.awaySeasonStats);
    existing.standingsNote = pickRicherString(existing.standingsNote, row.standingsNote);
    existing.h2hSummary = pickRicherString(existing.h2hSummary, row.h2hSummary);
    existing.homeLast5 = pickRicherString(existing.homeLast5, row.homeLast5);
    existing.awayLast5 = pickRicherString(existing.awayLast5, row.awayLast5);
  }

  return Array.from(mergedMap.values()).map(({ _seenOdds, ...cleanRow }) => cleanRow);
}

function formatTargetOddsText(riskProfile, targetOdds) {
  const cleanTarget = String(targetOdds || '').trim();
  if (cleanTarget) return cleanTarget;
  if (riskProfile === 'safe') return '3x–10x (Safe Value CPU)';
  if (riskProfile === 'longshot') return '35x++ (Longshot High Variance CPU)';
  return '12x–30x (Balanced CPU)';
}

function enrichFc26MatchPayload(matchObj) {
  const oddsList = Array.isArray(matchObj?.oddsList)
    ? matchObj.oddsList.map((item) => {
        const safeOdds = toSafeOdds(item?.odds, 1.85);
        return {
          market: String(item?.market || '1X2').trim(),
          pick: String(item?.pick || item?.market || '1X2').trim(),
          odds: safeOdds,
          impliedProbability: formatImpliedProbability(safeOdds),
        };
      })
    : [];

  const combinedLast5 =
    String(matchObj?.last5Summary || '').trim() ||
    [
      matchObj?.homeLast5 ? `Home: ${matchObj.homeLast5}` : '',
      matchObj?.awayLast5 ? `Away: ${matchObj.awayLast5}` : '',
    ]
      .filter(Boolean)
      .join(' | ');

  return {
    id: matchObj?.id,
    match: matchObj?.match,
    homeTeam: matchObj?.homeTeam || '',
    awayTeam: matchObj?.awayTeam || '',
    league: matchObj?.league || 'EA FC 26 Club / League',
    kickoff: matchObj?.kickoff || matchObj?.kickoffWib || 'TBA',
    oddsList,
    homeSeasonStats:
      String(matchObj?.homeSeasonStats || '').trim() || 'Data belum tersedia',
    awaySeasonStats:
      String(matchObj?.awaySeasonStats || '').trim() || 'Data belum tersedia',
    standingsNote:
      String(matchObj?.standingsNote || '').trim() || 'Data belum tersedia',
    h2hSummary: String(matchObj?.h2hSummary || '').trim() || 'Data belum tersedia',
    last5Summary: combinedLast5 || 'Data belum tersedia',
    homeLast5: String(matchObj?.homeLast5 || '').trim() || 'Data belum tersedia',
    awayLast5: String(matchObj?.awayLast5 || '').trim() || 'Data belum tersedia',
  };
}

export function buildFc26AnalystPrompt({
  mode = 'analyze',
  matchFormat = 'Club / League (Standard)',
  riskProfile = 'balanced',
  legCount = 3,
  targetOdds = '',
  selectedMarkets = FC26_DEFAULT_MARKETS,
}) {
  const activeMarkets =
    Array.isArray(selectedMarkets) && selectedMarkets.length > 0
      ? selectedMarkets
      : FC26_DEFAULT_MARKETS;

  const resolvedTargetOdds = formatTargetOddsText(riskProfile, targetOdds);

  const schemaBlock =
    mode === 'swap'
      ? `{
  "match": "Home Team vs Away Team",
  "league": "EA FC 26 League / Club",
  "kickoffWib": "22:00 WIB",
  "fivePillars": {
    "ratingMeta": "...",
    "aiTactics": "...",
    "h2hCyberForm": "...",
    "matchTempoFormat": "...",
    "valueRng": "..."
  },
  "impliedProbability": 54.1,
  "aiProbability": 58.0,
  "valueEdge": 3.9,
  "market": "Over/Under",
  "pick": "Over 2.5 Goals",
  "odds": 1.85,
  "oddsType": "LIVE",
  "argument": "Argumen tajam maksimal 3 kalimat tentang meta rating FC 26, form cyber, dan tempo format.",
  "sources": [{ "title": "Sumber", "url": "https://..." }]
}`
      : `{
  "legs": [
    {
      "id": "fc26-1",
      "match": "Home Team vs Away Team",
      "league": "EA FC 26 League / Club",
      "kickoffWib": "22:00 WIB",
      "fivePillars": {
        "ratingMeta": "...",
        "aiTactics": "...",
        "h2hCyberForm": "...",
        "matchTempoFormat": "...",
        "valueRng": "..."
      },
      "impliedProbability": 54.1,
      "aiProbability": 58.0,
      "valueEdge": 3.9,
      "market": "Over/Under",
      "pick": "Over 2.5 Goals",
      "odds": 1.85,
      "oddsType": "LIVE",
      "argument": "Argumen tajam maksimal 3 kalimat tentang meta rating FC 26, form cyber, dan tempo format.",
      "sources": [{ "title": "Sumber", "url": "https://..." }]
    }
  ],
  "backupLegs": [],
  "totalOdds": 10.50,
  "riskManagement": "Saran 2-3 kalimat wajib menekankan varians tinggi simulasi CPU vs CPU (RNG/momentum) dan saran micro-stake ketat (% bankroll)."
}`;

  return `### PERSONA & MISI (EA FC 26 — CPU vs CPU SIMULATION)
Anda adalah analis statistik game dan meta EA FC 26 khusus simulasi CPU vs CPU (Club & League Matches).
Misi Anda adalah menyusun tiket parlay bernilai (+EV) dengan menyaring faktor RNG / momentum scripting CPU vs CPU mengikuti parameter user:
- Format / Durasi Laga: ${matchFormat}
- Target Jumlah Leg: ${legCount}
- Profil Risiko & Target Odds: ${riskProfile} (${resolvedTargetOdds})
- Market Diizinkan: ${activeMarkets.join(', ')}
- DILARANG merekomendasikan market di luar daftar Market Diizinkan di atas.

### ATURAN MUTLAK (ANTI-HALUSINASI & ANTI-CAMPUR REAL FOOTBALL)
- DILARANG KERAS menggunakan berita sepak bola dunia nyata (cedera pemain asli, suspensi kartu asli, kelelahan jadwal UCL/liga asli, rumor pelatih, cuaca stadion nyata, atau klasemen dunia nyata).
- Fokus 100% pada:
  1. Rating & statistik in-game EA FC 26 dari ringkasan riset Tavily (OVR, ATT/MID/DEF, pace, finishing, formation).
  2. Statistik Musim/Turnamen (Season Stats 1xBet: Games, W-D-L, GD, rata-rata GF & GA per laga), Standings, rekor H2H & 5 laga terakhir cyber yang disuplai oleh user.
  3. Format / durasi laga (${matchFormat}).
  4. Angka odds asli yang diinput user.
- Jika Season Stats, H2H, 5 laga terakhir, atau rating OVR EA FC 26 suatu tim tidak tersedia di data suplai, tulis eksplisit "Data belum tersedia" — DILARANG mengarang angka statistik, skor laga terakhir, atau OVR.

### FILTER ANALISIS 5 PILAR FC 26 (WAJIB DIISI SEBELUM PICK)
1. ratingMeta: Perbandingan rating skuad EA FC 26 (OVR ATT vs DEF lawan, kecepatan/pace sayap, finishing, kualitas kiper).
2. aiTactics: Kecenderungan formasi & taktik default AI CPU (misal garis pertahanan tinggi yang rentan serangan balik CPU, atau gaya main agresif pemicu skor besar).
3. h2hCyberForm: WAJIB beri BOBOT BESAR pada Season Stats (Games, W-D-L, Pts, GD, serta rata-rata gol cetak GF/g dan kebobolan GA/g per laga dari tab Team stats 1xBet) + Standings (jika ada), selain rekor H2H dan 5 laga terakhir simulasi. Jelaskan mengapa sampel 15–20 laga musim lebih mencerminkan output mesin CPU vs CPU untuk Over/Under, BTTS, maupun Handicap dibanding hanya 5 laga terakhir.
4. matchTempoFormat: Pengaruh format/durasi laga (${matchFormat}) terhadap ekspektasi total gol & tempo CPU.
5. valueRng: Bandingkan probabilitas implisit bandar (100 / Odds yang sudah disuplai) melawan estimasi AI dengan penalti konservatif untuk faktor RNG / momentum scripting CPU vs CPU (jangan memberi aiProbability terlalu tinggi secara tidak realistis).

### ATURAN FIELD oddsType
- Set "oddsType": "LIVE" jika market dan angka odds pick yang dipilih cocok langsung dengan salah satu entry di "oddsList" asli input user.
- Set "oddsType": "EST" jika odds diturunkan/diestimasi karena user tidak menginput odds tepat untuk market tersebut.

### SKEMA OUTPUT JSON KETAT
Output WAJIB berupa JSON murni valid sesuai urutan field berikut:
${schemaBlock}

Semua teks 5 pilar, argument (tajam, maks 3 kalimat), dan riskManagement wajib ditulis dalam Bahasa Indonesia yang ringkas, jujur pada data, dan berorientasi meta CPU vs CPU.`;
}

function resolveFc26OddsType(marketText, pickText, odds, matchedEvent, aiOddsType) {
  const oddsList = Array.isArray(matchedEvent?.oddsList)
    ? matchedEvent.oddsList
    : [];

  if (oddsList.length === 0) {
    return aiOddsType === 'EST' ? 'EST' : 'LIVE';
  }

  const combinedPick = `${marketText || ''} ${pickText || ''}`.toLowerCase();
  const matchedEntry = oddsList.find((item) => {
    const itemOdds = toSafeOdds(item?.odds, 0);
    const sameOdds = Math.abs(itemOdds - odds) <= 0.03;
    if (!sameOdds) return false;

    const itemText = `${item?.market || ''} ${item?.pick || ''}`.toLowerCase();
    return (
      combinedPick.includes(String(item?.market || '').toLowerCase()) ||
      combinedPick.includes(String(item?.pick || '').toLowerCase()) ||
      itemText.includes(String(marketText || '').toLowerCase()) ||
      itemText.includes(String(pickText || '').toLowerCase())
    );
  });

  if (matchedEntry) return 'LIVE';

  const exactNumericMatch = oddsList.some(
    (item) => Math.abs(toSafeOdds(item?.odds, 0) - odds) <= 0.02
  );
  if (exactNumericMatch && aiOddsType !== 'EST') {
    return 'LIVE';
  }

  return 'EST';
}

export function normalizeFc26Leg(
  row,
  index,
  researchItems = [],
  matchedEvent = null
) {
  const marketText = String(row?.market || '1X2').trim();
  const pickText = String(
    row?.pick || row?.selection || row?.market || '1X2'
  ).trim();

  const fallbackOdds =
    matchedEvent?.oddsList?.[0]?.odds || row?.odds || 1.85;
  const odds = toSafeOdds(row?.odds, fallbackOdds);

  // Validasi matematika wajib di Node.js
  const impliedProbability = Number((100 / odds).toFixed(1));
  const rawAiProb = Number.parseFloat(row?.aiProbability ?? row?.confidence);
  const clampedAiProb = Number.isFinite(rawAiProb)
    ? Math.min(92, Math.max(5, Number(rawAiProb.toFixed(1))))
    : Number(Math.min(82, impliedProbability + 2.5).toFixed(1));
  const valueEdge = Number((clampedAiProb - impliedProbability).toFixed(1));
  const confidence = Math.round(clampedAiProb);

  const matchName = String(
    matchedEvent?.match || row?.match || `FC 26 Match ${index + 1}`
  ).trim();
  const researchMatchData = findResearchItemForMatch(researchItems, matchName);

  const kickoffWib = String(
    matchedEvent?.kickoff ||
      matchedEvent?.kickoffWib ||
      row?.kickoffWib ||
      row?.kickoff ||
      'CPU Sim'
  ).trim();

  const oddsType = resolveFc26OddsType(
    marketText,
    pickText,
    odds,
    matchedEvent,
    row?.oddsType
  );

  const rawPillars = row?.fivePillars || row?.analysis || {};
  const fivePillars = {
    ratingMeta: String(
      rawPillars.ratingMeta || 'Data belum tersedia'
    ).trim(),
    aiTactics: String(
      rawPillars.aiTactics || 'Data belum tersedia'
    ).trim(),
    h2hCyberForm: String(
      rawPillars.h2hCyberForm || 'Data belum tersedia'
    ).trim(),
    matchTempoFormat: String(
      rawPillars.matchTempoFormat || 'Data belum tersedia'
    ).trim(),
    valueRng: String(
      rawPillars.valueRng ||
        `Bandar ${impliedProbability}% vs AI ${clampedAiProb}% (Edge ${valueEdge > 0 ? `+${valueEdge}` : valueEdge}% setelah penalti RNG).`
    ).trim(),
  };

  const argument = String(
    row?.argument ||
      `${fivePillars.ratingMeta} ${fivePillars.valueRng}`
  ).trim();

  return {
    id: String(row?.id || `fc26-leg-${Date.now()}-${index + 1}`),
    mode: 'fc26',
    matchId: String(
      matchedEvent?.id ||
        row?.matchId ||
        matchName.toLowerCase().replace(/[^a-z0-9]+/g, '-')
    ),
    league: String(
      matchedEvent?.league || row?.league || 'EA FC 26 Club / League'
    ).trim(),
    match: matchName,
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
    sources: normalizeSources(row?.sources, researchMatchData),
  };
}

function buildFallbackFc26RiskManagement(riskProfile, legCount, totalOdds) {
  return `Simulasi EA FC 26 CPU vs CPU (${riskProfile.toUpperCase()}, ${legCount} leg, total ${totalOdds.toFixed(2)}x) memiliki varians RNG dan momentum scripting tinggi. Terapkan micro-stake ketat sebesar 0.5%–1.5% dari bankroll dan hindari mengejar kekalahan saat AI CPU memicu pola comeback.`;
}

/**
 * 1. Ekstrak pertandingan, multi-market odds (layout 1xBet mobile), Team stats (tab aktif),
 * Standings, serta Auto-Merge H2H & 5 laga terakhir dari hingga 12 screenshot FC 26.
 */
export async function extractFc26Matches({ images = [], rawText = '' }) {
  const ai = getAIClient();
  const limitedImages = Array.isArray(images) ? images.slice(0, 12) : [];

  const parts = [
    {
      text: `Anda menerima hingga 12 screenshot mobile sportsbook (terutama layout mobile 1xBet: jadwal/odds, tab Team stats, tab Standings, tab H2H / 5 Laga Terakhir) untuk EA FC 26 (CPU vs CPU / Virtual / Cyber Football), serta opsional teks catatan user.

ATURAN WAJIB PEMBACAAN LAYOUT 1xBET & EKSTRAKSI:
1. DETEKSI TAB AKTIF ("Team stats"):
   - Pada screenshot 1xBet yang menampilkan section "Team stats" dengan donut chart, PERHATIKAN dengan teliti tombol/pill nama tim mana yang sedang AKTIF / TER-HIGHLIGHT (berwarna hijau/terang).
   - Hanya masukkan data statistik donut chart tersebut (jumlah "games", "Wins", "Draws", "Losses", "Points", "GD" / selisih gol, serta hitung/sertakan rata-rata GF/g & GA/g bila angka gol terlihat) ke tim yang tab-nya sedang aktif tersebut ("homeSeasonStats" jika tim Home yang aktif, atau "awaySeasonStats" jika tim Away yang aktif). JANGAN PERNAH salah menempelkan angka ke tim lawan!
   - Format ringkas yang wajib dipakai bila terlihat, contoh:
     "19G | 3W-4D-12L | Pts 13 | GD 24-41 (GF 1.26/g, GA 2.16/g)"
   - Jika suatu tim belum memiliki screenshot tab aktifnya, isi field tersebut dengan string kosong "".
2. STANDINGS, H2H & 5 LAGA TERAKHIR:
   - Jika ada screenshot tab "Standings", ringkas posisi/poin kedua tim pada "standingsNote" (jika tidak ada, isi "").
   - Jika ada screenshot tab "H2H" atau daftar 5 laga terakhir (form W/D/L, skor terakhir seperti 3-2, 1-1), isi "h2hSummary", "homeLast5", "awayLast5" (jika tidak ada, isi "").
3. TERJEMAHAN NOTASI ODDS 1xBET SECARA AKURAT:
   - "1" atau "W1" = Home Win (1X2), "2" atau "W2" = Away Win (1X2), "X" = Draw (1X2).
   - "1X" = Double Chance Home/Draw, "2X" atau "X2" = Double Chance Away/Draw ("X2"), "12" = Double Chance Home/Away.
   - Handicap tanpa tanda plus (+) BERARTI POSITIF:
     * "2 (1)" = "Away AH +1.0"
     * "1 (1.5)" = "Home AH +1.5"
     * "1 (-1)" = "Home AH -1.0"
     * Formatkan "market": "AH" dan "pick" jelas (mis. "Away AH +1.0", "Home AH -1.0").
   - "Regular time" = Full Time (FT). Tangkap juga nama kompetisi pada "league" (misal "FC 26. Europe League") dan waktu pada "kickoff" (misal "Starts in 00:32:58" atau jam WIB jika terlihat).
   - Tangkap semua market lain yang terlihat: Over/Under ("Total", "Over 2.5", dll.), BTTS ("Both Teams To Score"), Team Total ("IT1", "IT2"), HDP (3-Way Handicap).
4. AUTO-MERGE & DEDUPLIKASI KETAT (KRUSIAL):
   - User dapat mengunggah beberapa screenshot dari PERTANDINGAN YANG SAMA (misal SS 1 tab Team stats Home + Handicap, SS 2 tab Team stats Away + 1X2/Totals, SS 3 H2H/Last 5/Standings).
   - WAJIB gabungkan seluruh screenshot dengan pasangan tim yang sama menjadi SATU (1) objek pertandingan tunggal di array "matches".
   - Kumpulkan seluruh "oddsList" unik tanpa duplikat, dan gabungkan "homeSeasonStats", "awaySeasonStats", "standingsNote", "h2hSummary", "homeLast5", serta "awayLast5" ke dalam satu objek tunggal tersebut.
5. Jika ada teks mentah di bawah, gabungkan juga tanpa menduplikasi laga.

Kembalikan JSON object murni dengan format PERSIS berikut:
{
  "matches": [
    {
      "id": "fc26-1",
      "match": "Home Team vs Away Team",
      "homeTeam": "Home Team",
      "awayTeam": "Away Team",
      "league": "FC 26. Europe League",
      "kickoff": "Starts in 00:32:58",
      "oddsList": [
        { "market": "1X2", "pick": "Home Win (W1)", "odds": 1.92 },
        { "market": "AH", "pick": "Away AH +1.0", "odds": 1.74 },
        { "market": "Over/Under", "pick": "Over 2.5", "odds": 1.68 }
      ],
      "homeSeasonStats": "19G | 3W-4D-12L | Pts 13 | GD 24-41 (GF 1.26/g, GA 2.16/g)",
      "awaySeasonStats": "19G | 11W-4D-4L | Pts 37 | GD 38-21 (GF 2.00/g, GA 1.11/g)",
      "standingsNote": "Home #17 (13 pts) vs Away #3 (37 pts)",
      "h2hSummary": "3-2, 1-1, 4-1",
      "homeLast5": "L-W-L-D-L",
      "awayLast5": "W-W-D-W-W"
    }
  ]
}`,
    },
  ];

  if (rawText && rawText.trim()) {
    parts.push({
      text: `\nCatatan / daftar laga teks manual dari user:\n${rawText.trim()}`,
    });
  }

  for (const img of limitedImages) {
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
        'Anda adalah parser OCR spesialis layout mobile 1xBet untuk EA FC 26 (CPU vs CPU / Cyber Football). Wajib cek highlight tab aktif pada Team stats agar tidak menukar statistik Home vs Away, terjemahkan notasi handicap 1xBet secara akurat, dan WAJIB merge beberapa screenshot laga yang sama menjadi 1 objek pertandingan tunggal.',
      temperature: 0.15,
    },
  });

  const parsed = parseAIJson(text);
  const rawMatches = Array.isArray(parsed)
    ? parsed
    : Array.isArray(parsed?.matches)
      ? parsed.matches
      : [];

  const normalizedRows = rawMatches.map((row, idx) =>
    normalizeExtractedFc26Row(row, idx)
  );
  return mergeExtractedFc26Matches(normalizedRows);
}

/**
 * 2. Analisis 5 Pilar FC 26 (Tavily Rating + H2H Cyber + RNG Penalty) & Susun Tiket Parlay.
 */
export async function analyzeFc26Parlay({
  matches = [],
  matchFormat = 'Club / League (Standard)',
  riskProfile = 'balanced',
  legCount = 3,
  targetOdds = '',
  selectedMarkets = FC26_DEFAULT_MARKETS,
}) {
  const ai = getAIClient();

  if (!Array.isArray(matches) || matches.length === 0) {
    const err = new Error('Daftar pertandingan FC 26 tidak boleh kosong.');
    err.statusCode = 400;
    throw err;
  }

  const desiredCount = Math.max(
    1,
    Math.min(matches.length, Number(legCount) || Math.min(matches.length, 3), 6)
  );

  const candidateMatches = matches.slice(0, 8);
  const research = await researchFc26MatchesBatch(candidateMatches, 8);
  const enrichedMatches = candidateMatches.map((m) => enrichFc26MatchPayload(m));

  const systemInstruction = buildFc26AnalystPrompt({
    mode: 'analyze',
    matchFormat,
    riskProfile,
    legCount: desiredCount,
    targetOdds,
    selectedMarkets,
  });

  const prompt = `Analisis dan susun tepat ${desiredCount} leg parlay FC 26 (CPU vs CPU) terbaik dari daftar pertandingan berikut (jangan pilih pertandingan yang sama lebih dari sekali di "legs").
Jika masih ada pertandingan tersisa di daftar kandidat yang tidak masuk "legs", sertakan maksimal 2–3 "backupLegs" dari pertandingan tersisa tersebut untuk fitur swap instan; jika semua kandidat sudah terpakai, isi "backupLegs": [].

FORMAT LAGA: ${matchFormat}
TARGET ODDS OPSIONAL: ${String(targetOdds || '').trim() || 'Sesuai profil risiko'}

DATA PERTANDINGAN, ODDS INPUT & H2H/5 LAGA TERAKHIR USER:
${JSON.stringify(enrichedMatches, null, 2)}

DATA RISET RATING IN-GAME EA FC 26 (TAVILY — CACHE 7 HARI):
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
    throw new Error('AI gagal menghasilkan leg parlay FC 26 yang valid.');
  }

  const mainLegs = rawLegs.slice(0, desiredCount).map((leg, idx) => {
    const srcMatch = candidateMatches.find(
      (m) =>
        m.id === leg.id ||
        String(m.match || '').toLowerCase() === String(leg.match || '').toLowerCase()
    );
    return normalizeFc26Leg(leg, idx, research.items, srcMatch || null);
  });

  const mainMatchNames = new Set(mainLegs.map((l) => l.match.toLowerCase()));
  const rawBackups = Array.isArray(parsed?.backupLegs) ? parsed.backupLegs : [];

  const backupLegs = rawBackups
    .filter((b) => b?.match && !mainMatchNames.has(String(b.match).toLowerCase()))
    .slice(0, 3)
    .map((b, idx) => {
      const srcMatch = candidateMatches.find(
        (m) =>
          m.id === b.id ||
          String(m.match || '').toLowerCase() === String(b.match || '').toLowerCase()
      );
      return normalizeFc26Leg(
        { ...b, id: b.id || `fc26-backup-${Date.now()}-${idx}` },
        idx,
        research.items,
        srcMatch || null
      );
    });

  const availableMatches = candidateMatches.filter(
    (m) => m?.match && !mainMatchNames.has(String(m.match).toLowerCase())
  );

  const totalOdds = computeTicketTotalOdds(mainLegs);
  const riskManagement = String(
    parsed?.riskManagement ||
      buildFallbackFc26RiskManagement(riskProfile, mainLegs.length, totalOdds)
  ).trim();

  return {
    legs: mainLegs,
    backupLegs,
    availableMatches,
    totalOdds,
    riskManagement,
    researchCount: research.items.length,
  };
}

/**
 * 3. Tukar 1 leg FC 26 dari sisa pool availableMatches dengan validasi 5 pilar FC 26.
 */
export async function swapFc26Leg({
  rejectedLeg,
  currentLegs = [],
  availableMatches = [],
  matchFormat = 'Club / League (Standard)',
  riskProfile = 'balanced',
  selectedMarkets = FC26_DEFAULT_MARKETS,
}) {
  const ai = getAIClient();

  const activeNames = new Set(
    [rejectedLeg?.match, ...currentLegs.map((l) => l?.match)]
      .filter(Boolean)
      .map((name) => String(name).toLowerCase())
  );

  const candidatePool = (availableMatches || []).filter(
    (m) => m?.match && !activeNames.has(String(m.match).toLowerCase())
  );

  if (candidatePool.length === 0) {
    const err = new Error(
      'Tidak ada pertandingan FC 26 cadangan yang tersisa untuk ditukar.'
    );
    err.statusCode = 400;
    throw err;
  }

  const trimmedPool = candidatePool.slice(0, 8);
  const research = await researchFc26MatchesBatch(trimmedPool, 8);
  const enrichedPool = trimmedPool.map((m) => enrichFc26MatchPayload(m));

  const systemInstruction = buildFc26AnalystPrompt({
    mode: 'swap',
    matchFormat,
    riskProfile,
    legCount: 1,
    selectedMarkets,
  });

  const prompt = `User menolak / ingin menukar 1 leg FC 26 berikut:
${JSON.stringify(rejectedLeg || {}, null, 2)}

Leg aktif lainnya di slip (JANGAN duplikasi laga ini):
${JSON.stringify(currentLegs, null, 2)}

Pilih TEPAT 1 leg pengganti terbaik dari pool laga FC 26 cadangan berikut (tidak boleh sama dengan leg yang ditolak maupun leg aktif lainnya). Kembalikan TEPAT 1 objek JSON leg.

Pool laga FC 26 cadangan & impliedProbability:
${JSON.stringify(enrichedPool, null, 2)}

DATA RISET RATING EA FC 26 (TAVILY):
${research.combinedSummary}`;

  const { text } = await generateStrictJson(ai, {
    contents: prompt,
    config: {
      systemInstruction,
      temperature: 0.25,
    },
  });

  const parsed = parseAIJson(text);
  const candidateLeg = Array.isArray(parsed)
    ? parsed[0]
    : Array.isArray(parsed?.legs)
      ? parsed.legs[0]
      : parsed;

  if (!candidateLeg || !candidateLeg.match) {
    throw new Error('AI gagal menghasilkan leg pengganti FC 26 yang valid.');
  }

  const matchedEvent = trimmedPool.find(
    (m) =>
      m.id === candidateLeg.id ||
      String(m.match || '').toLowerCase() ===
        String(candidateLeg.match || '').toLowerCase()
  );

  return normalizeFc26Leg(candidateLeg, 0, research.items, matchedEvent || null);
}
