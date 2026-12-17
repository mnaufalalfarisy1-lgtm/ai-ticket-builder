export const LEAGUES = [
  { id: 'premier-league', name: 'Premier League', code: 'EPL', country: 'Inggris' },
  { id: 'la-liga', name: 'La Liga', code: 'LAL', country: 'Spanyol' },
  { id: 'serie-a', name: 'Serie A', code: 'ISA', country: 'Italia' },
  { id: 'bundesliga', name: 'Bundesliga', code: 'BUN', country: 'Jerman' },
  { id: 'champions-league', name: 'Champions League', code: 'UCL', country: 'Eropa' },
  { id: 'eredivisie', name: 'Eredivisie', code: 'ERE', country: 'Belanda' },
  { id: 'ligue-1', name: 'Ligue 1', code: 'L1', country: 'Prancis' },
  { id: 'europa-league', name: 'Europa League', code: 'UEL', country: 'Eropa' },
];

export const RISK_PROFILES = [
  {
    id: 'safe',
    label: 'Safe Value',
    rangeLabel: '5x–15x',
    targetMin: 5,
    targetMax: 15,
    accent: 'emerald',
    description: 'Probabilitas tinggi & varians rendah dengan proteksi Double Chance / AH 0.0.',
  },
  {
    id: 'balanced',
    label: 'Balanced',
    rangeLabel: '20x–50x',
    targetMin: 20,
    targetMax: 50,
    accent: 'amber',
    description: 'Keseimbangan Expected Value (+EV) optimal di market utama & total gol.',
  },
  {
    id: 'longshot',
    label: 'Longshot',
    rangeLabel: '80x++',
    targetMin: 80,
    targetMax: 400,
    accent: 'rose',
    description: 'High variance mengejar kombinasi odds besar dan skenario agresif.',
  },
];

export const MARKET_OPTIONS = [
  '1X2',
  'Over/Under',
  'BTTS',
  'AH',
  'HDP',
  'DC',
  '12 + Total',
  '1X2 + BTTS',
];

export const MARKET_METADATA = {
  '1X2': { label: '1X2', hint: 'Menang / Seri / Kalah (Live API)' },
  'Over/Under': { label: 'Over/Under', hint: 'Total Gol Atas / Bawah (Live API)' },
  BTTS: { label: 'BTTS', hint: 'Kedua Tim Mencetak Gol (Estimasi)' },
  AH: { label: 'AH', hint: 'Asian Handicap 2 Arah (Live API)' },
  HDP: { label: 'HDP', hint: 'European 3-Way Handicap (Estimasi)' },
  DC: { label: 'DC', hint: 'Double Chance 1X / X2 / 12 (Estimasi)' },
  '12 + Total': { label: '12 + Total', hint: 'Combo Menang/Kalah + Over/Under (Estimasi)' },
  '1X2 + BTTS': { label: '1X2 + BTTS', hint: 'Combo Hasil + Kedua Tim Cetak Gol (Estimasi)' },
};

export function getNext7WibDates() {
  const formatterIso = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const formatterLabel = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });

  const now = Date.now();
  const seen = new Set();
  const days = [];

  for (let offset = 0; days.length < 7 && offset < 10; offset += 1) {
    const dt = new Date(now + offset * 24 * 60 * 60 * 1000);
    const isoDate = formatterIso.format(dt);
    if (seen.has(isoDate)) continue;
    seen.add(isoDate);

    const parts = formatterLabel.formatToParts(dt);
    const map = {};
    for (const p of parts) {
      if (p.type !== 'literal') map[p.type] = p.value;
    }

    const weekday = (map.weekday || '').replace(/\.$/, '');
    const dayNum = map.day || '';
    const monthShort = (map.month || '').replace(/\.$/, '');

    days.push({
      isoDate,
      weekday,
      dayNum,
      monthShort,
      chipLabel: `${weekday} ${dayNum}`,
      fullLabel: `${weekday}, ${dayNum} ${monthShort}`,
      isWeekend: /^(sab|min|sat|sun)/i.test(weekday),
      isToday: days.length === 0,
    });
  }

  return days;
}

export const QUICK_STAKES = [10000, 20000, 50000, 100000];

/**
 * Pool pertandingan realistis lintas 6 liga utama (masing-masing 10 laga unik)
 * agar Mode Auto mendukung 3–10 leg di mode Single Liga maupun Mix Liga.
 */
export const MATCH_POOL = [
  // ================= PREMIER LEAGUE (10) =================
  {
    id: 'epl-1',
    league: 'Premier League',
    leagueId: 'premier-league',
    kickoffWib: '19:30 WIB',
    match: 'Arsenal vs Chelsea',
    picks: [
      { marketType: 'Double Chance', selection: '1X (Arsenal / Seri)', odds: 1.28, confidence: 86, tier: 'safe' },
      { marketType: 'AH 0.0', selection: 'Arsenal (0.0)', odds: 1.44, confidence: 81, tier: 'safe' },
      { marketType: '1X2', selection: 'Arsenal Win (1)', odds: 1.82, confidence: 73, tier: 'balanced' },
      { marketType: 'Over/Under', selection: 'Over 2.5 Goals', odds: 1.78, confidence: 71, tier: 'balanced' },
      { marketType: 'BTTS', selection: 'BTTS Yes', odds: 1.74, confidence: 72, tier: 'balanced' },
      { marketType: '1X2', selection: 'Draw (X)', odds: 3.55, confidence: 48, tier: 'longshot' },
    ],
    analysis: {
      xgForm: 'Arsenal catat xG kandang 2.34/laga dalam 5 pekan terakhir (4W-1D).',
      squadInjury: 'Lini tengah inti tuan rumah bugar; Chelsea rotasi di sektor fullback kanan.',
      tactics: 'Pressing tinggi Arsenal efektif menekan build-up 3 bek lawan sejak sepertiga awal.',
      matchContext: 'Derby London krusial perebutan puncak klasemen dengan intensitas tinggi.',
      valueOdds: 'Fair odds model 1.71 vs market 1.82 (+6.4% implied edge).',
    },
  },
  {
    id: 'epl-2',
    league: 'Premier League',
    leagueId: 'premier-league',
    kickoffWib: '22:00 WIB',
    match: 'Liverpool vs Newcastle United',
    picks: [
      { marketType: 'Double Chance', selection: '1X (Liverpool / Seri)', odds: 1.22, confidence: 88, tier: 'safe' },
      { marketType: 'Over/Under', selection: 'Over 2.5 Goals', odds: 1.58, confidence: 78, tier: 'safe' },
      { marketType: '1X2', selection: 'Liverpool Win (1)', odds: 1.62, confidence: 76, tier: 'balanced' },
      { marketType: 'BTTS', selection: 'BTTS Yes', odds: 1.68, confidence: 74, tier: 'balanced' },
      { marketType: 'AH 0.0', selection: 'Newcastle (0.0)', odds: 3.45, confidence: 44, tier: 'longshot' },
    ],
    analysis: {
      xgForm: 'Liverpool mencetak minimal 2 gol di 8 laga kandang beruntun (xG 2.51).',
      squadInjury: 'Trio serang tuan rumah tersedia; tim tamu kehilangan bek tengah utama.',
      tactics: 'Transisi cepat sayap Anfield berpotensi mengeksploitasi garis pertahanan tinggi.',
      matchContext: 'Anfield factor menjaga konsistensi penguasaan bola dominan tuan rumah.',
      valueOdds: 'Over 2.5 dan Home Win menunjukkan kestabilan harga di kisaran 1.58–1.62.',
    },
  },
  {
    id: 'epl-3',
    league: 'Premier League',
    leagueId: 'premier-league',
    kickoffWib: '22:00 WIB',
    match: 'Manchester City vs Aston Villa',
    picks: [
      { marketType: 'AH 0.0', selection: 'Man City (0.0)', odds: 1.26, confidence: 85, tier: 'safe' },
      { marketType: '1X2', selection: 'Man City Win (1)', odds: 1.56, confidence: 77, tier: 'balanced' },
      { marketType: 'BTTS', selection: 'BTTS Yes', odds: 1.72, confidence: 73, tier: 'balanced' },
      { marketType: 'Over/Under', selection: 'Over 3.5 Goals', odds: 2.38, confidence: 58, tier: 'longshot' },
    ],
    analysis: {
      xgForm: 'Etihad menghasilkan rata-rata 18.4 tembakan/laga dengan konversi klinis.',
      squadInjury: 'Playmaker utama kembali fit 100%, menambah kreativitas half-space.',
      tactics: 'Villa gemar garis offside tinggi yang rentan umpan terobosan vertikal.',
      matchContext: 'Kedua tim mengincar zona UCL sehingga tempo terbuka sejak babak pertama.',
      valueOdds: 'Potensi skor tinggi memberi nilai lebih pada opsi Over & BTTS.',
    },
  },
  {
    id: 'epl-4',
    league: 'Premier League',
    leagueId: 'premier-league',
    kickoffWib: '22:00 WIB',
    match: 'Tottenham vs Brighton',
    picks: [
      { marketType: 'Over/Under', selection: 'Over 2.5 Goals', odds: 1.54, confidence: 81, tier: 'safe' },
      { marketType: 'BTTS', selection: 'BTTS Yes', odds: 1.52, confidence: 82, tier: 'safe' },
      { marketType: '1X2', selection: 'Tottenham Win (1)', odds: 1.94, confidence: 69, tier: 'balanced' },
      { marketType: 'Double Chance', selection: 'X2 (Seri / Brighton)', odds: 1.88, confidence: 64, tier: 'longshot' },
    ],
    analysis: {
      xgForm: 'Gabungan xG kedua tim menembus 3.38 per laga dalam 6 pertandingan terakhir.',
      squadInjury: 'Kedua kubu turun dengan kekuatan serang penuh meski lini belakang tipis.',
      tactics: 'Sama-sama agresif menekan tinggi, membuka ruang transisi di kedua sisi.',
      matchContext: 'Pertemuan historis selalu menghasilkan minimal 3 gol dalam 5 edisi terakhir.',
      valueOdds: 'Market gol (BTTS / Over 2.5) jadi pilihan paling konsisten secara statistik.',
    },
  },
  {
    id: 'epl-5',
    league: 'Premier League',
    leagueId: 'premier-league',
    kickoffWib: '00:30 WIB',
    match: 'Manchester United vs West Ham',
    picks: [
      { marketType: 'Double Chance', selection: '1X (Man Utd / Seri)', odds: 1.25, confidence: 84, tier: 'safe' },
      { marketType: 'AH 0.0', selection: 'Man Utd (0.0)', odds: 1.42, confidence: 79, tier: 'safe' },
      { marketType: '1X2', selection: 'Man Utd Win (1)', odds: 1.84, confidence: 70, tier: 'balanced' },
      { marketType: 'Over/Under', selection: 'Over 2.5 Goals', odds: 1.76, confidence: 68, tier: 'balanced' },
      { marketType: '1X2', selection: 'Draw (X)', odds: 3.70, confidence: 46, tier: 'longshot' },
    ],
    analysis: {
      xgForm: 'Man Utd tak terkalahkan di 5 laga kandang terakhir dengan rata-rata xG 1.92.',
      squadInjury: 'Gelandang bertahan utama kembali dari skorsing, menstabilkan transisi.',
      tactics: 'West Ham mengandalkan set-piece dan serangan balik sisi kanan.',
      matchContext: 'Tekanan wajib menang di Old Trafford membuat tuan rumah tampil agresif.',
      valueOdds: 'AH 0.0 memberi proteksi penuh terhadap potensi hasil imbang.',
    },
  },
  {
    id: 'epl-6',
    league: 'Premier League',
    leagueId: 'premier-league',
    kickoffWib: '21:00 WIB',
    match: 'Fulham vs Brentford',
    picks: [
      { marketType: 'BTTS', selection: 'BTTS Yes', odds: 1.66, confidence: 77, tier: 'safe' },
      { marketType: 'AH 0.0', selection: 'Fulham (0.0)', odds: 1.64, confidence: 74, tier: 'balanced' },
      { marketType: '1X2', selection: 'Fulham Win (1)', odds: 2.24, confidence: 63, tier: 'balanced' },
      { marketType: 'Over/Under', selection: 'Over 3.5 Goals', odds: 2.85, confidence: 51, tier: 'longshot' },
    ],
    analysis: {
      xgForm: 'Derby London Barat dengan catatan BTTS tembus 7 dari 9 laga terakhir.',
      squadInjury: 'Penyerang sayap Fulham tampil tajam; Brentford mengandalkan duet striker.',
      tactics: 'Umpan silang sayap dan bola mati menjadi senjata dominan kedua tim.',
      matchContext: 'Persaingan papan tengah tanpa beban degradasi memicu permainan terbuka.',
      valueOdds: 'Harga 2.24 untuk Fulham Win menawarkan value menarik vs model 2.10.',
    },
  },
  {
    id: 'epl-7',
    league: 'Premier League',
    leagueId: 'premier-league',
    kickoffWib: '22:00 WIB',
    match: 'Bournemouth vs Nottingham Forest',
    picks: [
      { marketType: 'Double Chance', selection: '1X (Bournemouth / Seri)', odds: 1.33, confidence: 80, tier: 'safe' },
      { marketType: 'Over/Under', selection: 'Over 2.5 Goals', odds: 1.82, confidence: 70, tier: 'balanced' },
      { marketType: '1X2', selection: 'Bournemouth Win (1)', odds: 2.08, confidence: 65, tier: 'balanced' },
      { marketType: '1X2', selection: 'Forest Win (2)', odds: 3.40, confidence: 47, tier: 'longshot' },
    ],
    analysis: {
      xgForm: 'Bournemouth mencatat xGA rendah (0.98) saat bermain di Vitality Stadium.',
      squadInjury: 'Skuad relatif utuh; Forest masih memantau kondisi gelandang box-to-box.',
      tactics: 'Counter-pressing intens tuan rumah kerap memaksa lawan melakukan turnover.',
      matchContext: 'Pertarungan ketat memperebutkan posisi paruh atas klasemen.',
      valueOdds: 'Double Chance 1X sangat solid dengan probabilitas historis >78%.',
    },
  },
  {
    id: 'epl-8',
    league: 'Premier League',
    leagueId: 'premier-league',
    kickoffWib: '22:00 WIB',
    match: 'Crystal Palace vs Everton',
    picks: [
      { marketType: 'Over/Under', selection: 'Under 2.5 Goals', odds: 1.72, confidence: 76, tier: 'safe' },
      { marketType: 'Double Chance', selection: '1X (Palace / Seri)', odds: 1.34, confidence: 81, tier: 'safe' },
      { marketType: 'AH 0.0', selection: 'Crystal Palace (0.0)', odds: 1.58, confidence: 73, tier: 'balanced' },
      { marketType: '1X2', selection: 'Draw (X)', odds: 3.25, confidence: 52, tier: 'longshot' },
    ],
    analysis: {
      xgForm: 'Kedua tim mencatat rata-rata total gol di bawah 2.1 dalam 5 laga terakhir.',
      squadInjury: 'Everton solid di lini belakang namun minim opsi penyelesaian akhir.',
      tactics: 'Blok rendah Everton menghadapi dominasi bola hati-hati dari Palace.',
      matchContext: 'Duel taktis ketat dengan margin kemenangan tipis atau imbang.',
      valueOdds: 'Under 2.5 dan Draw memiliki edge statistik kuat di Selhurst Park.',
    },
  },
  {
    id: 'epl-9',
    league: 'Premier League',
    leagueId: 'premier-league',
    kickoffWib: '23:30 WIB',
    match: 'Wolves vs Ipswich Town',
    picks: [
      { marketType: 'Double Chance', selection: '1X (Wolves / Seri)', odds: 1.29, confidence: 82, tier: 'safe' },
      { marketType: '1X2', selection: 'Wolves Win (1)', odds: 1.88, confidence: 71, tier: 'balanced' },
      { marketType: 'BTTS', selection: 'BTTS Yes', odds: 1.79, confidence: 69, tier: 'balanced' },
      { marketType: 'Over/Under', selection: 'Over 3.5 Goals', odds: 2.95, confidence: 49, tier: 'longshot' },
    ],
    analysis: {
      xgForm: 'Wolves unggul kualitas xG di kandang (1.76 vs 1.12 milik tim tamu).',
      squadInjury: 'Penyerang utama tuan rumah dalam performa puncak.',
      tactics: 'Kecepatan transisi Wolves berpotensi membongkar ruang di belakang bek sayap.',
      matchContext: 'Poin krusial mengamankan jarak aman dari zona merah.',
      valueOdds: 'Market 1X2 Wolves di 1.88 masih lebih tinggi dari kalkulasi fair value 1.78.',
    },
  },
  {
    id: 'epl-10',
    league: 'Premier League',
    leagueId: 'premier-league',
    kickoffWib: '02:00 WIB',
    match: 'Leicester City vs Southampton',
    picks: [
      { marketType: 'Over/Under', selection: 'Over 2.5 Goals', odds: 1.65, confidence: 75, tier: 'safe' },
      { marketType: 'BTTS', selection: 'BTTS Yes', odds: 1.62, confidence: 77, tier: 'balanced' },
      { marketType: 'AH 0.0', selection: 'Leicester (0.0)', odds: 1.54, confidence: 74, tier: 'balanced' },
      { marketType: '1X2', selection: 'Leicester Win (1)', odds: 2.15, confidence: 62, tier: 'longshot' },
    ],
    analysis: {
      xgForm: 'Pertahanan kedua tim sama-sama kebobolan rata-rata >1.8 gol per laga.',
      squadInjury: 'Minim rotasi di lini depan; kedua tim mengejar kemenangan wajib.',
      tactics: 'Build-up berisiko dari lini belakang tim tamu sering menghasilkan peluang bersih.',
      matchContext: 'Laga enam poin yang memaksa kedua pelatih bermain lebih terbuka.',
      valueOdds: 'Kombinasi gol (BTTS / Over 2.5) menjadi sektor paling efisien.',
    },
  },

  // ================= LA LIGA (10) =================
  {
    id: 'lal-1',
    league: 'La Liga',
    leagueId: 'la-liga',
    kickoffWib: '03:00 WIB',
    match: 'Real Madrid vs Sevilla',
    picks: [
      { marketType: 'Double Chance', selection: '1X (Real Madrid / Seri)', odds: 1.15, confidence: 91, tier: 'safe' },
      { marketType: 'AH 0.0', selection: 'Real Madrid (0.0)', odds: 1.24, confidence: 87, tier: 'safe' },
      { marketType: '1X2', selection: 'Real Madrid Win (1)', odds: 1.48, confidence: 80, tier: 'balanced' },
      { marketType: 'Over/Under', selection: 'Over 2.5 Goals', odds: 1.66, confidence: 74, tier: 'balanced' },
      { marketType: 'Over/Under', selection: 'Over 3.5 Goals', odds: 2.55, confidence: 56, tier: 'longshot' },
    ],
    analysis: {
      xgForm: 'Real Madrid mencatat xG kandang 2.62/laga dengan rekor 9 kemenangan dari 10 laga.',
      squadInjury: 'Sayap kiri dan lini tengah inti tersedia; Sevilla absen 2 bek rotasi.',
      tactics: 'Dominasi transisi cepat Bernabeu memaksa Sevilla bertahan sangat dalam.',
      matchContext: 'Tuan rumah menjaga jarak poin dalam perburuan gelar La Liga.',
      valueOdds: 'Home Win & Over 2.5 punya korelasi kuat terhadap pola skor Bernabeu.',
    },
  },
  {
    id: 'lal-2',
    league: 'La Liga',
    leagueId: 'la-liga',
    kickoffWib: '00:30 WIB',
    match: 'Barcelona vs Villarreal',
    picks: [
      { marketType: 'Over/Under', selection: 'Over 2.5 Goals', odds: 1.46, confidence: 84, tier: 'safe' },
      { marketType: '1X2', selection: 'Barcelona Win (1)', odds: 1.54, confidence: 78, tier: 'balanced' },
      { marketType: 'BTTS', selection: 'BTTS Yes', odds: 1.60, confidence: 76, tier: 'balanced' },
      { marketType: 'Over/Under', selection: 'Over 3.5 Goals', odds: 2.20, confidence: 61, tier: 'longshot' },
    ],
    analysis: {
      xgForm: 'Barcelona menghasilkan xG tertinggi liga (2.78); Villarreal sangat efektif saat counter.',
      squadInjury: 'Lini serang inti Barca lengkap, sementara Villarreal mengandalkan kecepatan sayap.',
      tactics: 'High-line Barcelona hampir selalu membuka peluang duel terbuka dua arah.',
      matchContext: 'Historis pertemuan mencatat rata-rata 3.9 gol dalam 6 laga terakhir.',
      valueOdds: 'Over 2.5 & BTTS menawarkan konsistensi tinggi berbasis xG.',
    },
  },
  {
    id: 'lal-3',
    league: 'La Liga',
    leagueId: 'la-liga',
    kickoffWib: '22:15 WIB',
    match: 'Atletico Madrid vs Real Betis',
    picks: [
      { marketType: 'Double Chance', selection: '1X (Atletico / Seri)', odds: 1.24, confidence: 85, tier: 'safe' },
      { marketType: 'AH 0.0', selection: 'Atletico Madrid (0.0)', odds: 1.38, confidence: 81, tier: 'safe' },
      { marketType: '1X2', selection: 'Atletico Win (1)', odds: 1.76, confidence: 73, tier: 'balanced' },
      { marketType: '1X2', selection: 'Draw (X)', odds: 3.60, confidence: 47, tier: 'longshot' },
    ],
    analysis: {
      xgForm: 'Metropolitano tetap menjadi benteng dengan xGA hanya 0.79 per pertandingan.',
      squadInjury: 'Duet penyerang utama tuan rumah dalam kondisi bugar.',
      tactics: 'Struktur 5-3-2 rapat meredam kreativitas lini tengah Betis.',
      matchContext: 'Atletico konsisten meraih poin penuh di kandang melawan tim 8 besar.',
      valueOdds: 'Odds 1.76 sedikit undervalued dibanding probabilitas kemenangan kandang 61%.',
    },
  },
  {
    id: 'lal-4',
    league: 'La Liga',
    leagueId: 'la-liga',
    kickoffWib: '20:00 WIB',
    match: 'Athletic Bilbao vs Real Sociedad',
    picks: [
      { marketType: 'Double Chance', selection: '1X (Bilbao / Seri)', odds: 1.31, confidence: 81, tier: 'safe' },
      { marketType: 'Over/Under', selection: 'Under 2.5 Goals', odds: 1.64, confidence: 76, tier: 'safe' },
      { marketType: 'AH 0.0', selection: 'Athletic Bilbao (0.0)', odds: 1.56, confidence: 74, tier: 'balanced' },
      { marketType: '1X2', selection: 'Bilbao Win (1)', odds: 2.18, confidence: 64, tier: 'longshot' },
    ],
    analysis: {
      xgForm: 'Derby Basque selalu ketat dengan rata-rata tembakan tepat sasaran rendah.',
      squadInjury: 'Kedua tim memprioritaskan soliditas lini tengah dan bek sayap.',
      tactics: 'Duel fisik dan pressing di area tengah mendominasi jalannya laga.',
      matchContext: 'San Mames memberi dorongan ekstra bagi Bilbao di laga derby.',
      valueOdds: 'AH 0.0 Bilbao atau Under 2.5 selaras dengan karakter derby Basque.',
    },
  },
  {
    id: 'lal-5',
    league: 'La Liga',
    leagueId: 'la-liga',
    kickoffWib: '03:00 WIB',
    match: 'Girona vs Celta Vigo',
    picks: [
      { marketType: 'BTTS', selection: 'BTTS Yes', odds: 1.66, confidence: 76, tier: 'safe' },
      { marketType: 'Over/Under', selection: 'Over 2.5 Goals', odds: 1.74, confidence: 73, tier: 'balanced' },
      { marketType: '1X2', selection: 'Girona Win (1)', odds: 2.02, confidence: 67, tier: 'balanced' },
      { marketType: '1X2', selection: 'Celta Vigo Win (2)', odds: 3.55, confidence: 45, tier: 'longshot' },
    ],
    analysis: {
      xgForm: 'Girona bermain progresif di Montilivi; Celta mencatat 5 laga beruntun mencetak gol.',
      squadInjury: 'Komposisi lini serang kedua tim tampil dengan opsi utama.',
      tactics: 'Sama-sama mengandalkan overload sisi sayap dan cut-back.',
      matchContext: 'Pertandingan terbuka tanpa tekanan defensif ekstrem.',
      valueOdds: 'BTTS Yes di 1.66 memiliki probabilitas model 66%.',
    },
  },
  {
    id: 'lal-6',
    league: 'La Liga',
    leagueId: 'la-liga',
    kickoffWib: '22:15 WIB',
    match: 'Valencia vs Osasuna',
    picks: [
      { marketType: 'Double Chance', selection: '1X (Valencia / Seri)', odds: 1.32, confidence: 79, tier: 'safe' },
      { marketType: 'Over/Under', selection: 'Under 2.5 Goals', odds: 1.62, confidence: 77, tier: 'safe' },
      { marketType: 'AH 0.0', selection: 'Valencia (0.0)', odds: 1.58, confidence: 72, tier: 'balanced' },
      { marketType: '1X2', selection: 'Draw (X)', odds: 3.15, confidence: 53, tier: 'longshot' },
    ],
    analysis: {
      xgForm: 'Mestalla menghasilkan banyak laga bertempo terkontrol dan minim gol.',
      squadInjury: 'Pertahanan rapat; Osasuna disiplin dalam formasi 4-1-4-1 tandang.',
      tactics: 'Sulit tercipta banyak peluang bersih di sepertiga akhir.',
      matchContext: 'Kedua tim mengutamakan satu poin aman sebelum mencari celah.',
      valueOdds: 'Under 2.5 sangat cocok untuk profil Safe Value.',
    },
  },
  {
    id: 'lal-7',
    league: 'La Liga',
    leagueId: 'la-liga',
    kickoffWib: '00:30 WIB',
    match: 'Mallorca vs Rayo Vallecano',
    picks: [
      { marketType: 'Double Chance', selection: '1X (Mallorca / Seri)', odds: 1.35, confidence: 80, tier: 'safe' },
      { marketType: 'AH 0.0', selection: 'Mallorca (0.0)', odds: 1.62, confidence: 73, tier: 'balanced' },
      { marketType: '1X2', selection: 'Mallorca Win (1)', odds: 2.28, confidence: 62, tier: 'balanced' },
      { marketType: '1X2', selection: 'Rayo Win (2)', odds: 3.30, confidence: 46, tier: 'longshot' },
    ],
    analysis: {
      xgForm: 'Mallorca kuat dalam duel udara dan bertahan solid di Son Moix.',
      squadInjury: 'Target man utama tuan rumah siap tampil 90 menit.',
      tactics: 'Transisi langsung ke kotak penalti memanfaatkan umpan silang akurat.',
      matchContext: 'Rekor kandang Mallorca sangat kompetitif melawan tim papan tengah.',
      valueOdds: 'Mallorca AH 0.0 memberikan rasio risiko-imbalan ideal.',
    },
  },
  {
    id: 'lal-8',
    league: 'La Liga',
    leagueId: 'la-liga',
    kickoffWib: '20:00 WIB',
    match: 'Getafe vs Espanyol',
    picks: [
      { marketType: 'Over/Under', selection: 'Under 2.5 Goals', odds: 1.54, confidence: 82, tier: 'safe' },
      { marketType: 'Double Chance', selection: '1X (Getafe / Seri)', odds: 1.27, confidence: 83, tier: 'safe' },
      { marketType: '1X2', selection: 'Getafe Win (1)', odds: 1.96, confidence: 68, tier: 'balanced' },
      { marketType: '1X2', selection: 'Draw (X)', odds: 3.20, confidence: 51, tier: 'longshot' },
    ],
    analysis: {
      xgForm: 'Getafe memiliki persentase laga Under 2.5 tertinggi di La Liga (74%).',
      squadInjury: 'Kuartet bek Getafe lengkap dan terorganisir.',
      tactics: 'Tempo lambat, banyak pelanggaran taktis, minim transisi terbuka.',
      matchContext: 'Espanyol cenderung bermain reaktif saat melawat ke Coliseum.',
      valueOdds: 'Under 2.5 menjadi anchor defensif yang sangat kuat.',
    },
  },
  {
    id: 'lal-9',
    league: 'La Liga',
    leagueId: 'la-liga',
    kickoffWib: '02:00 WIB',
    match: 'Alaves vs Las Palmas',
    picks: [
      { marketType: 'AH 0.0', selection: 'Alaves (0.0)', odds: 1.52, confidence: 75, tier: 'safe' },
      { marketType: 'BTTS', selection: 'BTTS Yes', odds: 1.88, confidence: 67, tier: 'balanced' },
      { marketType: '1X2', selection: 'Alaves Win (1)', odds: 2.12, confidence: 64, tier: 'balanced' },
      { marketType: 'Over/Under', selection: 'Over 2.5 Goals', odds: 2.22, confidence: 58, tier: 'longshot' },
    ],
    analysis: {
      xgForm: 'Alaves dominan dalam xG kandang vs tim dengan penguasaan bola rapuh.',
      squadInjury: 'Tidak ada absensi krusial di lini depan tuan rumah.',
      tactics: 'Pressing intens Mendizorroza menekan build-up pendek Las Palmas.',
      matchContext: 'Kemenangan kandang krusial dalam persaingan papan bawah.',
      valueOdds: 'Odds 2.12 mencerminkan peluang nilai di atas estimasi pasar.',
    },
  },
  {
    id: 'lal-10',
    league: 'La Liga',
    leagueId: 'la-liga',
    kickoffWib: '03:00 WIB',
    match: 'Real Valladolid vs Leganes',
    picks: [
      { marketType: 'Over/Under', selection: 'Under 2.5 Goals', odds: 1.60, confidence: 77, tier: 'safe' },
      { marketType: 'Double Chance', selection: 'X2 (Seri / Leganes)', odds: 1.55, confidence: 73, tier: 'balanced' },
      { marketType: '1X2', selection: 'Draw (X)', odds: 3.05, confidence: 54, tier: 'longshot' },
      { marketType: '1X2', selection: 'Leganes Win (2)', odds: 2.95, confidence: 50, tier: 'longshot' },
    ],
    analysis: {
      xgForm: 'Kedua tim mencatat produktivitas rendah (<1.05 xG/laga).',
      squadInjury: 'Komposisi defensif penuh menjadi prioritas kedua pelatih.',
      tactics: 'Berhati-hati menghindari kesalahan individual di area penalti.',
      matchContext: 'Duel dua tim promosi yang cenderung berakhir ketat.',
      valueOdds: 'Draw & Under 2.5 memiliki nilai statistik signifikan.',
    },
  },

  // ================= SERIE A (10) =================
  {
    id: 'isa-1',
    league: 'Serie A',
    leagueId: 'serie-a',
    kickoffWib: '02:45 WIB',
    match: 'Inter Milan vs Napoli',
    picks: [
      { marketType: 'Double Chance', selection: '1X (Inter / Seri)', odds: 1.24, confidence: 86, tier: 'safe' },
      { marketType: 'AH 0.0', selection: 'Inter Milan (0.0)', odds: 1.40, confidence: 81, tier: 'safe' },
      { marketType: '1X2', selection: 'Inter Milan Win (1)', odds: 1.86, confidence: 72, tier: 'balanced' },
      { marketType: 'BTTS', selection: 'BTTS Yes', odds: 1.76, confidence: 71, tier: 'balanced' },
      { marketType: 'Over/Under', selection: 'Over 3.5 Goals', odds: 2.80, confidence: 52, tier: 'longshot' },
    ],
    analysis: {
      xgForm: 'Inter memimpin Serie A dalam xG diferensial (+1.48 per laga di San Siro).',
      squadInjury: 'Trio gelandang utama siap mengontrol tempo sejak menit awal.',
      tactics: 'Rotasi posisi bek sayap Inter menciptakan superioritas jumlah di sayap.',
      matchContext: 'Big match penentu momentum scudetto dengan kualitas eksekusi tinggi.',
      valueOdds: 'AH 0.0 Inter di 1.40 sangat solid sebagai tulang punggung slip.',
    },
  },
  {
    id: 'isa-2',
    league: 'Serie A',
    leagueId: 'serie-a',
    kickoffWib: '00:00 WIB',
    match: 'Juventus vs AC Milan',
    picks: [
      { marketType: 'Over/Under', selection: 'Under 2.5 Goals', odds: 1.74, confidence: 76, tier: 'safe' },
      { marketType: 'Double Chance', selection: '1X (Juventus / Seri)', odds: 1.35, confidence: 79, tier: 'safe' },
      { marketType: 'AH 0.0', selection: 'Juventus (0.0)', odds: 1.65, confidence: 71, tier: 'balanced' },
      { marketType: '1X2', selection: 'Draw (X)', odds: 3.20, confidence: 53, tier: 'longshot' },
    ],
    analysis: {
      xgForm: 'Juventus punya pertahanan kandang paling disiplin (0.64 xGA/laga).',
      squadInjury: 'Kedua tim kehilangan satu opsi rotasi sayap, fokus pada kontrol tengah.',
      tactics: 'Blok menengah rapat meminimalkan peluang transisi berbahaya.',
      matchContext: 'Duel klasik yang secara historis berjalan hati-hati dan taktis.',
      valueOdds: 'Under 2.5 dan Draw memberi ekspektasi tinggi di laga berjarak tipis.',
    },
  },
  {
    id: 'isa-3',
    league: 'Serie A',
    leagueId: 'serie-a',
    kickoffWib: '21:00 WIB',
    match: 'Atalanta vs Lazio',
    picks: [
      { marketType: 'Over/Under', selection: 'Over 2.5 Goals', odds: 1.68, confidence: 78, tier: 'safe' },
      { marketType: 'BTTS', selection: 'BTTS Yes', odds: 1.65, confidence: 79, tier: 'balanced' },
      { marketType: '1X2', selection: 'Atalanta Win (1)', odds: 1.92, confidence: 70, tier: 'balanced' },
      { marketType: 'Over/Under', selection: 'Over 3.5 Goals', odds: 2.65, confidence: 55, tier: 'longshot' },
    ],
    analysis: {
      xgForm: 'Atalanta mencatat rata-rata 2.2 gol kandang; Lazio tajam lewat serangan balik.',
      squadInjury: 'Lini depan kedua kubu fit untuk skema man-to-man pressing.',
      tactics: 'Duel satu lawan satu di seluruh lapangan memicu banyak peluang berkualitas.',
      matchContext: 'Perebutan zona Liga Champions mendorong kedua tim tampil menyerang.',
      valueOdds: 'BTTS & Over 2.5 mendapat dukungan kuat dari data xG kedua tim.',
    },
  },
  {
    id: 'isa-4',
    league: 'Serie A',
    leagueId: 'serie-a',
    kickoffWib: '02:45 WIB',
    match: 'AS Roma vs Fiorentina',
    picks: [
      { marketType: 'Double Chance', selection: '1X (AS Roma / Seri)', odds: 1.32, confidence: 80, tier: 'safe' },
      { marketType: 'BTTS', selection: 'BTTS Yes', odds: 1.75, confidence: 72, tier: 'balanced' },
      { marketType: '1X2', selection: 'AS Roma Win (1)', odds: 2.10, confidence: 66, tier: 'balanced' },
      { marketType: '1X2', selection: 'Fiorentina Win (2)', odds: 3.45, confidence: 46, tier: 'longshot' },
    ],
    analysis: {
      xgForm: 'Olimpico memberi keuntungan signifikan bagi Roma (68% rasio poin kandang).',
      squadInjury: 'Playmaker kreatif Roma kembali starter setelah pemulihan ringan.',
      tactics: 'Fiorentina menekan lewat fullback, meninggalkan ruang untuk serangan balik Roma.',
      matchContext: 'Selisih poin tipis di klasemen zona Eropa membuat laga intens.',
      valueOdds: 'Roma Win di 2.10 menawarkan margin edge di atas model fair odds 1.98.',
    },
  },
  {
    id: 'isa-5',
    league: 'Serie A',
    leagueId: 'serie-a',
    kickoffWib: '21:00 WIB',
    match: 'Bologna vs Torino',
    picks: [
      { marketType: 'Double Chance', selection: '1X (Bologna / Seri)', odds: 1.28, confidence: 83, tier: 'safe' },
      { marketType: 'AH 0.0', selection: 'Bologna (0.0)', odds: 1.46, confidence: 77, tier: 'safe' },
      { marketType: '1X2', selection: 'Bologna Win (1)', odds: 1.95, confidence: 69, tier: 'balanced' },
      { marketType: 'Over/Under', selection: 'Under 1.5 Goals', odds: 2.90, confidence: 49, tier: 'longshot' },
    ],
    analysis: {
      xgForm: 'Bologna stabil di Dall’Ara dengan hanya 1 kekalahan dari 11 laga.',
      squadInjury: 'Struktur lini tengah tuan rumah terjaga dengan rotasi minim.',
      tactics: 'Penguasaan bola sabar Bologna membongkar blok medium Torino.',
      matchContext: 'Torino kesulitan mencetak gol saat bertandang ke tim 8 besar.',
      valueOdds: 'AH 0.0 Bologna menjadi opsi rendah risiko yang efisien.',
    },
  },
  {
    id: 'isa-6',
    league: 'Serie A',
    leagueId: 'serie-a',
    kickoffWib: '18:30 WIB',
    match: 'Udinese vs Genoa',
    picks: [
      { marketType: 'Over/Under', selection: 'Under 2.5 Goals', odds: 1.66, confidence: 76, tier: 'safe' },
      { marketType: 'AH 0.0', selection: 'Udinese (0.0)', odds: 1.54, confidence: 74, tier: 'balanced' },
      { marketType: '1X2', selection: 'Udinese Win (1)', odds: 2.15, confidence: 64, tier: 'balanced' },
      { marketType: '1X2', selection: 'Draw (X)', odds: 3.10, confidence: 53, tier: 'longshot' },
    ],
    analysis: {
      xgForm: 'Kickoff sore di Italia sering menghasilkan tempo lebih terukur dan minim gol.',
      squadInjury: 'Genoa mengandalkan pertahanan 3 bek yang solid di kotak penalti.',
      tactics: 'Pertarungan bola kedua dan set-piece di area tengah.',
      matchContext: 'Kedua tim berada di posisi nyaman papan tengah.',
      valueOdds: 'Under 2.5 punya konsistensi tinggi dalam 7 pertemuan terakhir.',
    },
  },
  {
    id: 'isa-7',
    league: 'Serie A',
    leagueId: 'serie-a',
    kickoffWib: '21:00 WIB',
    match: 'Parma vs Como',
    picks: [
      { marketType: 'BTTS', selection: 'BTTS Yes', odds: 1.64, confidence: 78, tier: 'safe' },
      { marketType: 'Over/Under', selection: 'Over 2.5 Goals', odds: 1.76, confidence: 73, tier: 'balanced' },
      { marketType: '1X2', selection: 'Parma Win (1)', odds: 2.35, confidence: 60, tier: 'longshot' },
      { marketType: '1X2', selection: 'Como Win (2)', odds: 2.85, confidence: 53, tier: 'longshot' },
    ],
    analysis: {
      xgForm: 'Dua tim ofensif yang mencatat rasio kebobolan >1.6 gol per pertandingan.',
      squadInjury: 'Kreativitas lini serang kedua tim lengkap tanpa suspensi.',
      tactics: 'Sama-sama mengincar kemenangan penuh lewat permainan progresif.',
      matchContext: 'Intensitas tinggi di Ennio Tardini biasanya melahirkan banyak peluang.',
      valueOdds: 'Market BTTS & Over 2.5 jauh lebih aman daripada memilih pemenang.',
    },
  },
  {
    id: 'isa-8',
    league: 'Serie A',
    leagueId: 'serie-a',
    kickoffWib: '00:00 WIB',
    match: 'Empoli vs Cagliari',
    picks: [
      { marketType: 'Over/Under', selection: 'Under 2.5 Goals', odds: 1.62, confidence: 77, tier: 'safe' },
      { marketType: 'Double Chance', selection: '1X (Empoli / Seri)', odds: 1.38, confidence: 76, tier: 'balanced' },
      { marketType: '1X2', selection: 'Draw (X)', odds: 3.05, confidence: 55, tier: 'longshot' },
      { marketType: '1X2', selection: 'Empoli Win (1)', odds: 2.40, confidence: 58, tier: 'longshot' },
    ],
    analysis: {
      xgForm: 'Kedua tim mencatat konversi peluang rendah dan bermain pragmatis.',
      squadInjury: 'Fokus utama mempertahankan clean sheet di babak pertama.',
      tactics: 'Pertahanan zonal rapat mengurangi tembakan dari dalam kotak penalti.',
      matchContext: 'Laga krusial menghindari zona degradasi membuat kedua tim ekstra waspada.',
      valueOdds: 'Under 2.5 dan Draw layak masuk kombinasi value.',
    },
  },
  {
    id: 'isa-9',
    league: 'Serie A',
    leagueId: 'serie-a',
    kickoffWib: '02:45 WIB',
    match: 'Hellas Verona vs Lecce',
    picks: [
      { marketType: 'Double Chance', selection: '1X (Verona / Seri)', odds: 1.36, confidence: 78, tier: 'safe' },
      { marketType: 'AH 0.0', selection: 'Verona (0.0)', odds: 1.68, confidence: 71, tier: 'balanced' },
      { marketType: '1X2', selection: 'Verona Win (1)', odds: 2.34, confidence: 61, tier: 'balanced' },
      { marketType: '1X2', selection: 'Lecce Win (2)', odds: 3.15, confidence: 48, tier: 'longshot' },
    ],
    analysis: {
      xgForm: 'Verona tampil lebih agresif di Bentegodi dibanding saat tandang.',
      squadInjury: 'Lecce absen satu gelandang jangkar karena akumulasi kartu.',
      tactics: 'Tekanan sayap Verona memberi keunggulan dalam situasi bola mati.',
      matchContext: 'Poin penuh penting bagi tuan rumah di hadapan pendukung sendiri.',
      valueOdds: 'AH 0.0 memberi bantalan aman menghadapi potensi seri.',
    },
  },
  {
    id: 'isa-10',
    league: 'Serie A',
    leagueId: 'serie-a',
    kickoffWib: '21:00 WIB',
    match: 'Monza vs Venezia',
    picks: [
      { marketType: 'Double Chance', selection: '1X (Monza / Seri)', odds: 1.30, confidence: 80, tier: 'safe' },
      { marketType: '1X2', selection: 'Monza Win (1)', odds: 1.98, confidence: 68, tier: 'balanced' },
      { marketType: 'BTTS', selection: 'BTTS Yes', odds: 1.80, confidence: 69, tier: 'balanced' },
      { marketType: 'Over/Under', selection: 'Over 2.5 Goals', odds: 2.02, confidence: 64, tier: 'longshot' },
    ],
    analysis: {
      xgForm: 'Monza unggul kualitas penguasaan bola dan penciptaan peluang kandang.',
      squadInjury: 'Venezia masih kesulitan menjaga organisasi defensif saat tandang.',
      tactics: 'Kombinasi umpan pendek Monza efektif menembus lini kedua lawan.',
      matchContext: 'Laga yang wajib dimaksimalkan tuan rumah untuk mendongkrak klasemen.',
      valueOdds: 'Monza 1X2 di 1.98 menawarkan potensi profit yang seimbang.',
    },
  },

  // ================= BUNDESLIGA (10) =================
  {
    id: 'bun-1',
    league: 'Bundesliga',
    leagueId: 'bundesliga',
    kickoffWib: '21:30 WIB',
    match: 'Bayern Munich vs RB Leipzig',
    picks: [
      { marketType: 'Double Chance', selection: '1X (Bayern / Seri)', odds: 1.18, confidence: 89, tier: 'safe' },
      { marketType: 'Over/Under', selection: 'Over 2.5 Goals', odds: 1.44, confidence: 85, tier: 'safe' },
      { marketType: '1X2', selection: 'Bayern Munich Win (1)', odds: 1.54, confidence: 78, tier: 'balanced' },
      { marketType: 'BTTS', selection: 'BTTS Yes', odds: 1.58, confidence: 77, tier: 'balanced' },
      { marketType: 'Over/Under', selection: 'Over 3.5 Goals', odds: 2.15, confidence: 62, tier: 'longshot' },
    ],
    analysis: {
      xgForm: 'Allianz Arena mencatat rata-rata 3.8 total gol/laga musim ini.',
      squadInjury: 'Striker utama Bayern dalam tren 6 gol dari 4 laga terakhir.',
      tactics: 'Leipzig berani keluar menekan, menciptakan ruang transisi dua arah.',
      matchContext: 'Papan atas Bundesliga selalu menyajikan tempo tinggi selama 90 menit.',
      valueOdds: 'Over 2.5 & Bayern Win menjadi opsi utama dengan edge jelas.',
    },
  },
  {
    id: 'bun-2',
    league: 'Bundesliga',
    leagueId: 'bundesliga',
    kickoffWib: '00:30 WIB',
    match: 'Bayer Leverkusen vs Borussia Dortmund',
    picks: [
      { marketType: 'Over/Under', selection: 'Over 2.5 Goals', odds: 1.52, confidence: 82, tier: 'safe' },
      { marketType: 'BTTS', selection: 'BTTS Yes', odds: 1.55, confidence: 81, tier: 'safe' },
      { marketType: '1X2', selection: 'Leverkusen Win (1)', odds: 1.78, confidence: 72, tier: 'balanced' },
      { marketType: 'Over/Under', selection: 'Over 3.5 Goals', odds: 2.35, confidence: 59, tier: 'longshot' },
    ],
    analysis: {
      xgForm: 'Kedua tim masuk top 3 produktivitas tembakan tepat sasaran Bundesliga.',
      squadInjury: 'Kualitas wingback Leverkusen dan sayap cepat Dortmund dalam kondisi prima.',
      tactics: 'Skema menyerang 3-4-2-1 vs 4-2-3-1 menghasilkan banyak situasi kotak penalti.',
      matchContext: 'Pertarungan gengsi dan posisi klasemen atas di BayArena.',
      valueOdds: 'BTTS Yes dan Over 2.5 memiliki probabilitas historis >76%.',
    },
  },
  {
    id: 'bun-3',
    league: 'Bundesliga',
    leagueId: 'bundesliga',
    kickoffWib: '21:30 WIB',
    match: 'VfB Stuttgart vs Eintracht Frankfurt',
    picks: [
      { marketType: 'BTTS', selection: 'BTTS Yes', odds: 1.56, confidence: 80, tier: 'safe' },
      { marketType: 'Over/Under', selection: 'Over 2.5 Goals', odds: 1.60, confidence: 78, tier: 'balanced' },
      { marketType: '1X2', selection: 'Stuttgart Win (1)', odds: 1.98, confidence: 68, tier: 'balanced' },
      { marketType: '1X2', selection: 'Frankfurt Win (2)', odds: 3.45, confidence: 46, tier: 'longshot' },
    ],
    analysis: {
      xgForm: 'Stuttgart produktif di MHPArena; Frankfurt sangat tajam saat serangan balik.',
      squadInjury: 'Penyerang kedua tim berada di jajaran top skor sementara liga.',
      tactics: 'Permainan vertikal cepat meminimalkan fase tempo lambat di tengah.',
      matchContext: 'Perebutan tiket kompetisi Eropa musim depan.',
      valueOdds: 'Pasar gol menjadi jalur paling logis dengan varians terjaga.',
    },
  },
  {
    id: 'bun-4',
    league: 'Bundesliga',
    leagueId: 'bundesliga',
    kickoffWib: '21:30 WIB',
    match: 'SC Freiburg vs Wolfsburg',
    picks: [
      { marketType: 'Double Chance', selection: '1X (Freiburg / Seri)', odds: 1.33, confidence: 81, tier: 'safe' },
      { marketType: 'AH 0.0', selection: 'Freiburg (0.0)', odds: 1.56, confidence: 74, tier: 'balanced' },
      { marketType: '1X2', selection: 'Freiburg Win (1)', odds: 2.12, confidence: 65, tier: 'balanced' },
      { marketType: '1X2', selection: 'Draw (X)', odds: 3.40, confidence: 49, tier: 'longshot' },
    ],
    analysis: {
      xgForm: 'Freiburg konsisten mengumpulkan poin kandang melawan tim setara.',
      squadInjury: 'Organisasi pertahanan dan spesialis bola mati siap tampil penuh.',
      tactics: 'Eksekusi tendangan sudut dan tendangan bebas menjadi pembeda utama.',
      matchContext: 'Wolfsburg cenderung tidak konsisten saat bermain di luar kandang.',
      valueOdds: 'Freiburg AH 0.0 aman secara struktural.',
    },
  },
  {
    id: 'bun-5',
    league: 'Bundesliga',
    leagueId: 'bundesliga',
    kickoffWib: '23:30 WIB',
    match: 'Borussia Monchengladbach vs Werder Bremen',
    picks: [
      { marketType: 'Over/Under', selection: 'Over 2.5 Goals', odds: 1.64, confidence: 76, tier: 'safe' },
      { marketType: 'BTTS', selection: 'BTTS Yes', odds: 1.58, confidence: 78, tier: 'balanced' },
      { marketType: '1X2', selection: 'Gladbach Win (1)', odds: 2.05, confidence: 66, tier: 'balanced' },
      { marketType: 'Over/Under', selection: 'Over 3.5 Goals', odds: 2.50, confidence: 54, tier: 'longshot' },
    ],
    analysis: {
      xgForm: 'Kedua klub termasuk tim dengan rasio BTTS tertinggi di Bundesliga (72%).',
      squadInjury: 'Lini depan kreatif lengkap sementara lini belakang rawan celah.',
      tactics: 'Tempo menyerang langsung membuat kedua kiper aktif bekerja.',
      matchContext: 'Borussia-Park hampir selalu menghasilkan skor minimal 2-1 atau 2-2.',
      valueOdds: 'BTTS Yes di 1.58 cocok untuk kombinasi Balanced.',
    },
  },
  {
    id: 'bun-6',
    league: 'Bundesliga',
    leagueId: 'bundesliga',
    kickoffWib: '21:30 WIB',
    match: 'Mainz 05 vs Hoffenheim',
    picks: [
      { marketType: 'Double Chance', selection: '1X (Mainz / Seri)', odds: 1.32, confidence: 80, tier: 'safe' },
      { marketType: 'AH 0.0', selection: 'Mainz 05 (0.0)', odds: 1.52, confidence: 75, tier: 'balanced' },
      { marketType: '1X2', selection: 'Mainz Win (1)', odds: 2.04, confidence: 67, tier: 'balanced' },
      { marketType: 'Over/Under', selection: 'Over 3.5 Goals', odds: 2.75, confidence: 50, tier: 'longshot' },
    ],
    analysis: {
      xgForm: 'Mainz mencatat peningkatan xG signifikan dalam 5 laga kandang terakhir.',
      squadInjury: 'Hoffenheim menghadapi masalah konsistensi di sektor bek sayap.',
      tactics: 'Gegenpressing agresif Mainz menyulitkan transisi awal tim tamu.',
      matchContext: 'Kemenangan kandang mendongkrak posisi Mainz ke zona atas.',
      valueOdds: 'Mainz 1X2 di atas 2.00 memiliki nilai tambah dibanding fair model 1.92.',
    },
  },
  {
    id: 'bun-7',
    league: 'Bundesliga',
    leagueId: 'bundesliga',
    kickoffWib: '21:30 WIB',
    match: 'Union Berlin vs Augsburg',
    picks: [
      { marketType: 'Over/Under', selection: 'Under 2.5 Goals', odds: 1.72, confidence: 76, tier: 'safe' },
      { marketType: 'Double Chance', selection: '1X (Union Berlin / Seri)', odds: 1.29, confidence: 81, tier: 'safe' },
      { marketType: '1X2', selection: 'Union Berlin Win (1)', odds: 1.96, confidence: 67, tier: 'balanced' },
      { marketType: '1X2', selection: 'Draw (X)', odds: 3.30, confidence: 51, tier: 'longshot' },
    ],
    analysis: {
      xgForm: 'An der Alten Forsterei terkenal ketat dengan rata-rata xG gabungan 2.05.',
      squadInjury: 'Kedua tim mengedepankan ketahanan fisik dan struktur 3 bek.',
      tactics: 'Minim ruang di sepertiga akhir; gol sering lahir dari situasi bola mati.',
      matchContext: 'Laga berimbang antara dua tim pekerja keras.',
      valueOdds: 'Under 2.5 menawarkan stabilitas tinggi di luar tren gol Bundesliga.',
    },
  },
  {
    id: 'bun-8',
    league: 'Bundesliga',
    leagueId: 'bundesliga',
    kickoffWib: '02:30 WIB',
    match: 'St. Pauli vs Holstein Kiel',
    picks: [
      { marketType: 'Double Chance', selection: '1X (St. Pauli / Seri)', odds: 1.28, confidence: 81, tier: 'safe' },
      { marketType: '1X2', selection: 'St. Pauli Win (1)', odds: 1.88, confidence: 70, tier: 'balanced' },
      { marketType: 'BTTS', selection: 'BTTS Yes', odds: 1.74, confidence: 71, tier: 'balanced' },
      { marketType: '1X2', selection: 'Holstein Kiel Win (2)', odds: 3.85, confidence: 43, tier: 'longshot' },
    ],
    analysis: {
      xgForm: 'St. Pauli unggul organisasi pertahanan dibanding Kiel yang kerap kebobolan.',
      squadInjury: 'Dukungan penuh Millerntor mengangkat intensitas pressing tuan rumah.',
      tactics: 'Kontrol lini kedua dan transisi cepat melalui sektor sayap.',
      matchContext: 'Duel krusial dua tim yang berjuang mengamankan status kasta tertinggi.',
      valueOdds: 'St. Pauli Win di 1.88 cukup solid melawan pertahanan terlemah tandang.',
    },
  },
  {
    id: 'bun-9',
    league: 'Bundesliga',
    leagueId: 'bundesliga',
    kickoffWib: '21:30 WIB',
    match: 'VfL Bochum vs Heidenheim',
    picks: [
      { marketType: 'BTTS', selection: 'BTTS Yes', odds: 1.66, confidence: 75, tier: 'safe' },
      { marketType: 'Over/Under', selection: 'Over 2.5 Goals', odds: 1.78, confidence: 72, tier: 'balanced' },
      { marketType: 'AH 0.0', selection: 'Heidenheim (0.0)', odds: 2.02, confidence: 64, tier: 'longshot' },
      { marketType: '1X2', selection: 'Heidenheim Win (2)', odds: 2.75, confidence: 53, tier: 'longshot' },
    ],
    analysis: {
      xgForm: 'Bochum agresif di kandang namun sering meninggalkan celah saat transisi balik.',
      squadInjury: 'Lini tengah kedua kubu siap beradu intensitas 90 menit.',
      tactics: 'Banyak umpan panjang langsung ke area penalti yang memicu duel kedua.',
      matchContext: 'Kedua tim mengincar tiga poin penuh tanpa bermain terlalu defensif.',
      valueOdds: 'BTTS Yes & Over 2.5 menjadi sektor paling konsisten.',
    },
  },
  {
    id: 'bun-10',
    league: 'Bundesliga',
    leagueId: 'bundesliga',
    kickoffWib: '23:30 WIB',
    match: 'RB Leipzig vs VfB Stuttgart (Midweek)',
    picks: [
      { marketType: 'Over/Under', selection: 'Over 2.5 Goals', odds: 1.56, confidence: 80, tier: 'safe' },
      { marketType: 'BTTS', selection: 'BTTS Yes', odds: 1.54, confidence: 81, tier: 'safe' },
      { marketType: '1X2', selection: 'RB Leipzig Win (1)', odds: 2.05, confidence: 66, tier: 'balanced' },
      { marketType: 'Over/Under', selection: 'Over 3.5 Goals', odds: 2.40, confidence: 57, tier: 'longshot' },
    ],
    analysis: {
      xgForm: 'Laga tunda/midweek yang mempertemukan dua filosofi pressing menyerang.',
      squadInjury: 'Kedalaman skuad Leipzig memberi keunggulan kesegaran babak kedua.',
      tactics: 'Transisi kilat membuat peluang berkualitas tercipta di kedua kotak penalti.',
      matchContext: 'Poin vital untuk posisi 4 besar Bundesliga.',
      valueOdds: 'Over 2.5 memiliki tingkat probabilitas tinggi di atas 72%.',
    },
  },

  // ================= CHAMPIONS LEAGUE (10) =================
  {
    id: 'ucl-1',
    league: 'Champions League',
    leagueId: 'champions-league',
    kickoffWib: '03:00 WIB',
    match: 'Bayern Munich vs PSG',
    picks: [
      { marketType: 'Over/Under', selection: 'Over 2.5 Goals', odds: 1.54, confidence: 80, tier: 'safe' },
      { marketType: 'BTTS', selection: 'BTTS Yes', odds: 1.56, confidence: 79, tier: 'safe' },
      { marketType: '1X2', selection: 'Bayern Munich Win (1)', odds: 1.72, confidence: 74, tier: 'balanced' },
      { marketType: 'Over/Under', selection: 'Over 3.5 Goals', odds: 2.30, confidence: 59, tier: 'longshot' },
    ],
    analysis: {
      xgForm: 'Bayern dominan di kandang UCL dengan xG >2.4; PSG cepat dalam serangan balik.',
      squadInjury: 'Pemain kunci lini serang kedua raksasa tersedia sebagai starter.',
      tactics: 'Tekanan sayap Bayern menguji ketahanan transisi bek sayap PSG.',
      matchContext: 'Laga fase krusial Eropa yang menentukan posisi unggulan.',
      valueOdds: 'Kombinasi gol dan Bayern Win mendapat dukungan metrik kuat.',
    },
  },
  {
    id: 'ucl-2',
    league: 'Champions League',
    leagueId: 'champions-league',
    kickoffWib: '03:00 WIB',
    match: 'Liverpool vs Real Madrid',
    picks: [
      { marketType: 'BTTS', selection: 'BTTS Yes', odds: 1.55, confidence: 81, tier: 'safe' },
      { marketType: 'Over/Under', selection: 'Over 2.5 Goals', odds: 1.60, confidence: 78, tier: 'balanced' },
      { marketType: 'AH 0.0', selection: 'Liverpool (0.0)', odds: 1.50, confidence: 76, tier: 'balanced' },
      { marketType: '1X2', selection: 'Real Madrid Win (2)', odds: 3.45, confidence: 47, tier: 'longshot' },
    ],
    analysis: {
      xgForm: 'Duel intensitas tertinggi dengan ancaman serangan balik kelas dunia di kedua sisi.',
      squadInjury: 'Kedalaman lini depan kedua tim menjamin kualitas penyelesaian akhir.',
      tactics: 'Pressing Anfield berhadapan dengan ketenangan progresi bola Madrid.',
      matchContext: 'Rivalitas klasik Eropa yang hampir selalu menghadirkan drama gol.',
      valueOdds: 'BTTS Yes merupakan jalur paling rasional di laga dengan kualitas serang elite.',
    },
  },
  {
    id: 'ucl-3',
    league: 'Champions League',
    leagueId: 'champions-league',
    kickoffWib: '03:00 WIB',
    match: 'Inter Milan vs Arsenal',
    picks: [
      { marketType: 'Double Chance', selection: '1X (Inter / Seri)', odds: 1.40, confidence: 79, tier: 'safe' },
      { marketType: 'Over/Under', selection: 'Under 2.5 Goals', odds: 1.78, confidence: 74, tier: 'balanced' },
      { marketType: 'AH 0.0', selection: 'Inter Milan (0.0)', odds: 1.80, confidence: 70, tier: 'balanced' },
      { marketType: '1X2', selection: 'Draw (X)', odds: 3.25, confidence: 53, tier: 'longshot' },
    ],
    analysis: {
      xgForm: 'Pertemuan dua pertahanan terbaik UCL dengan catatan clean sheet impresif.',
      squadInjury: 'Struktur defensif kedua tim nyaris lengkap tanpa cedera inti.',
      tactics: 'Organisasi 3-5-2 Inter meredam pola overload sayap Arsenal.',
      matchContext: 'Kedua pelatih menerapkan pendekatan kalkulatif di fase liga UCL.',
      valueOdds: 'Under 2.5 dan Draw menawarkan value sangat baik di laga ketat ini.',
    },
  },
  {
    id: 'ucl-4',
    league: 'Champions League',
    leagueId: 'champions-league',
    kickoffWib: '00:45 WIB',
    match: 'Barcelona vs Benfica',
    picks: [
      { marketType: 'Double Chance', selection: '1X (Barcelona / Seri)', odds: 1.18, confidence: 88, tier: 'safe' },
      { marketType: 'Over/Under', selection: 'Over 2.5 Goals', odds: 1.52, confidence: 81, tier: 'safe' },
      { marketType: '1X2', selection: 'Barcelona Win (1)', odds: 1.56, confidence: 77, tier: 'balanced' },
      { marketType: 'Over/Under', selection: 'Over 3.5 Goals', odds: 2.28, confidence: 60, tier: 'longshot' },
    ],
    analysis: {
      xgForm: 'Barcelona mengemas rata-rata 2.9 gol di laga kandang UCL.',
      squadInjury: 'Lini serang utama tampil eksplosif; Benfica tetap mengancam lewat counter.',
      tactics: 'Penguasaan bola tinggi Barca membuka peluang gol di kedua babak.',
      matchContext: 'Tuan rumah membidik kepastian posisi 8 besar klasemen liga UCL.',
      valueOdds: 'Over 2.5 memiliki probabilitas konsisten di atas 75%.',
    },
  },
  {
    id: 'ucl-5',
    league: 'Champions League',
    leagueId: 'champions-league',
    kickoffWib: '03:00 WIB',
    match: 'Manchester City vs Juventus',
    picks: [
      { marketType: 'Double Chance', selection: '1X (Man City / Seri)', odds: 1.21, confidence: 86, tier: 'safe' },
      { marketType: 'AH 0.0', selection: 'Man City (0.0)', odds: 1.32, confidence: 82, tier: 'safe' },
      { marketType: '1X2', selection: 'Man City Win (1)', odds: 1.68, confidence: 74, tier: 'balanced' },
      { marketType: '1X2', selection: 'Draw (X)', odds: 3.75, confidence: 46, tier: 'longshot' },
    ],
    analysis: {
      xgForm: 'Man City mendominasi teritori dengan rata-rata 67% penguasaan bola di kandang.',
      squadInjury: 'Juventus fokus memperkuat blok pertahanan 4-4-1-1.',
      tactics: 'Sabar membongkar low block lawan melalui kombinasi half-space.',
      matchContext: 'Penting bagi City mengamankan poin penuh kandang.',
      valueOdds: 'Man City AH 0.0 menjadi pilihan protektif bernilai tinggi.',
    },
  },
  {
    id: 'ucl-6',
    league: 'Champions League',
    leagueId: 'champions-league',
    kickoffWib: '03:00 WIB',
    match: 'Atletico Madrid vs Bayer Leverkusen',
    picks: [
      { marketType: 'BTTS', selection: 'BTTS Yes', odds: 1.68, confidence: 75, tier: 'safe' },
      { marketType: 'AH 0.0', selection: 'Atletico Madrid (0.0)', odds: 1.72, confidence: 72, tier: 'balanced' },
      { marketType: '1X2', selection: 'Atletico Win (1)', odds: 2.35, confidence: 61, tier: 'longshot' },
      { marketType: '1X2', selection: 'Leverkusen Win (2)', odds: 2.95, confidence: 52, tier: 'longshot' },
    ],
    analysis: {
      xgForm: 'Kedua tim mencatat konversi peluang efisien di kompetisi Eropa.',
      squadInjury: 'Komposisi terbaik tersedia di kedua kubu untuk duel intensitas tinggi.',
      tactics: 'Kontrol transisi menjadi penentu hasil di Metropolitano.',
      matchContext: 'Pertandingan seimbang dengan margin gol tipis.',
      valueOdds: 'BTTS Yes di 1.68 sejalan dengan karakter serangan kedua tim.',
    },
  },
  {
    id: 'ucl-7',
    league: 'Champions League',
    leagueId: 'champions-league',
    kickoffWib: '00:45 WIB',
    match: 'AC Milan vs Feyenoord',
    picks: [
      { marketType: 'Double Chance', selection: '1X (AC Milan / Seri)', odds: 1.22, confidence: 85, tier: 'safe' },
      { marketType: '1X2', selection: 'AC Milan Win (1)', odds: 1.66, confidence: 75, tier: 'balanced' },
      { marketType: 'Over/Under', selection: 'Over 2.5 Goals', odds: 1.74, confidence: 72, tier: 'balanced' },
      { marketType: 'Over/Under', selection: 'Over 3.5 Goals', odds: 2.70, confidence: 51, tier: 'longshot' },
    ],
    analysis: {
      xgForm: 'San Siro memberi keunggulan kualitas individu di sepertiga akhir bagi Milan.',
      squadInjury: 'Feyenoord mengandalkan pressing muda namun rentan saat transisi bertahan.',
      tactics: 'Kecepatan sayap kiri Milan akan dieksploitasi secara konsisten.',
      matchContext: 'Kemenangan kandang krusial dalam persaingan tiket knockout.',
      valueOdds: 'Milan Win di 1.66 masih memiliki edge statistik +4%.',
    },
  },
  {
    id: 'ucl-8',
    league: 'Champions League',
    leagueId: 'champions-league',
    kickoffWib: '03:00 WIB',
    match: 'Borussia Dortmund vs Sporting CP',
    picks: [
      { marketType: 'BTTS', selection: 'BTTS Yes', odds: 1.62, confidence: 77, tier: 'safe' },
      { marketType: 'Over/Under', selection: 'Over 2.5 Goals', odds: 1.68, confidence: 74, tier: 'balanced' },
      { marketType: '1X2', selection: 'Dortmund Win (1)', odds: 1.96, confidence: 68, tier: 'balanced' },
      { marketType: '1X2', selection: 'Sporting Win (2)', odds: 3.50, confidence: 46, tier: 'longshot' },
    ],
    analysis: {
      xgForm: 'Signal Iduna Park selalu mendorong tempo agresif dari tuan rumah.',
      squadInjury: 'Striker utama kedua kubu memiliki rata-rata tembakan tinggi.',
      tactics: 'Pertandingan terbuka dengan banyak duel transisi cepat.',
      matchContext: 'Atmosfer Yellow Wall memberi keunggulan psikologis bagi Dortmund.',
      valueOdds: 'BTTS Yes & Over 2.5 adalah pilihan paling konsisten.',
    },
  },
  {
    id: 'ucl-9',
    league: 'Champions League',
    leagueId: 'champions-league',
    kickoffWib: '00:45 WIB',
    match: 'PSV Eindhoven vs Shakhtar Donetsk',
    picks: [
      { marketType: 'Double Chance', selection: '1X (PSV / Seri)', odds: 1.19, confidence: 87, tier: 'safe' },
      { marketType: '1X2', selection: 'PSV Win (1)', odds: 1.56, confidence: 78, tier: 'balanced' },
      { marketType: 'Over/Under', selection: 'Over 2.5 Goals', odds: 1.64, confidence: 75, tier: 'balanced' },
      { marketType: 'Over/Under', selection: 'Over 3.5 Goals', odds: 2.55, confidence: 54, tier: 'longshot' },
    ],
    analysis: {
      xgForm: 'PSV memiliki rasio kemenangan kandang impresif dan xG >2.3 per laga.',
      squadInjury: 'Lini tengah kreatif PSV dalam performa terbaik musim ini.',
      tactics: 'Dominasi penguasaan bola penuh di Philips Stadion.',
      matchContext: 'Kesempatan emas PSV mengamankan poin penuh fase grup.',
      valueOdds: 'PSV Win dan Over 2.5 selaras dengan tren kandang mereka.',
    },
  },
  {
    id: 'ucl-10',
    league: 'Champions League',
    leagueId: 'champions-league',
    kickoffWib: '03:00 WIB',
    match: 'AS Monaco vs Aston Villa',
    picks: [
      { marketType: 'BTTS', selection: 'BTTS Yes', odds: 1.64, confidence: 77, tier: 'safe' },
      { marketType: 'Over/Under', selection: 'Over 2.5 Goals', odds: 1.75, confidence: 73, tier: 'balanced' },
      { marketType: 'AH 0.0', selection: 'AS Monaco (0.0)', odds: 1.78, confidence: 69, tier: 'balanced' },
      { marketType: '1X2', selection: 'AS Monaco Win (1)', odds: 2.42, confidence: 59, tier: 'longshot' },
    ],
    analysis: {
      xgForm: 'Dua tim penuh energi dengan xG produktif di panggung Eropa.',
      squadInjury: 'Kedalaman lini serang kedua tim memungkinkan rotasi berkualitas.',
      tactics: 'Pressing vertikal beradu dengan transisi cepat sayap.',
      matchContext: 'Sama-sama mengincar finis delapan besar guna menghindari playoff.',
      valueOdds: 'BTTS Yes menjadi pilihan paling tahan varians.',
    },
  },

  // ================= EREDIVISIE (10) =================
  {
    id: 'ere-1',
    league: 'Eredivisie',
    leagueId: 'eredivisie',
    kickoffWib: '02:00 WIB',
    match: 'PSV Eindhoven vs AZ Alkmaar',
    picks: [
      { marketType: 'Double Chance', selection: '1X (PSV / Seri)', odds: 1.16, confidence: 90, tier: 'safe' },
      { marketType: 'Over/Under', selection: 'Over 2.5 Goals', odds: 1.48, confidence: 83, tier: 'safe' },
      { marketType: '1X2', selection: 'PSV Win (1)', odds: 1.46, confidence: 80, tier: 'balanced' },
      { marketType: 'BTTS', selection: 'BTTS Yes', odds: 1.65, confidence: 74, tier: 'balanced' },
      { marketType: 'Over/Under', selection: 'Over 3.5 Goals', odds: 2.18, confidence: 61, tier: 'longshot' },
    ],
    analysis: {
      xgForm: 'PSV mencetak rata-rata 3.1 gol di kandang Eredivisie musim ini.',
      squadInjury: 'Lini depan PSV lengkap; AZ punya kecepatan counter di sisi kiri.',
      tactics: 'Tekanan konstan sejak menit awal membuat pertahanan AZ bekerja keras.',
      matchContext: 'Laga papan atas yang hampir selalu menghasilkan hujan gol.',
      valueOdds: 'Over 2.5 dan PSV Win adalah kombinasi standar berkualitas.',
    },
  },
  {
    id: 'ere-2',
    league: 'Eredivisie',
    leagueId: 'eredivisie',
    kickoffWib: '20:30 WIB',
    match: 'Ajax vs Feyenoord',
    picks: [
      { marketType: 'BTTS', selection: 'BTTS Yes', odds: 1.54, confidence: 82, tier: 'safe' },
      { marketType: 'Over/Under', selection: 'Over 2.5 Goals', odds: 1.58, confidence: 79, tier: 'safe' },
      { marketType: 'AH 0.0', selection: 'Ajax (0.0)', odds: 1.72, confidence: 71, tier: 'balanced' },
      { marketType: '1X2', selection: 'Ajax Win (1)', odds: 2.28, confidence: 62, tier: 'longshot' },
    ],
    analysis: {
      xgForm: 'De Klassieker hampir selalu menghadirkan intensitas xG tinggi di kedua sisi.',
      squadInjury: 'Pemain kunci lini tengah kedua kubu siap tampil penuh.',
      tactics: 'Duel penguasaan bola vs pressing tinggi menciptakan peluang terbuka.',
      matchContext: 'Rivalitas terbesar Belanda dengan motivasi maksimal.',
      valueOdds: 'BTTS & Over 2.5 jauh lebih aman daripada menebak sisi pemenang.',
    },
  },
  {
    id: 'ere-3',
    league: 'Eredivisie',
    leagueId: 'eredivisie',
    kickoffWib: '22:45 WIB',
    match: 'FC Twente vs FC Utrecht',
    picks: [
      { marketType: 'Double Chance', selection: '1X (Twente / Seri)', odds: 1.30, confidence: 81, tier: 'safe' },
      { marketType: 'BTTS', selection: 'BTTS Yes', odds: 1.66, confidence: 75, tier: 'balanced' },
      { marketType: '1X2', selection: 'FC Twente Win (1)', odds: 1.94, confidence: 69, tier: 'balanced' },
      { marketType: 'Over/Under', selection: 'Over 3.5 Goals', odds: 2.65, confidence: 53, tier: 'longshot' },
    ],
    analysis: {
      xgForm: 'Twente sangat solid di De Grolsch Veste dengan konversi peluang stabil.',
      squadInjury: 'Kedua tim memperebutkan zona playoff Eropa dengan skuad utama.',
      tactics: 'Kombinasi sayap tuan rumah cukup konsisten menciptakan peluang bersih.',
      matchContext: 'Selisih tipis di tabel klasemen menuntut permainan proaktif.',
      valueOdds: 'Twente Win di 1.94 menawarkan margin positif tipis.',
    },
  },
  {
    id: 'ere-4',
    league: 'Eredivisie',
    leagueId: 'eredivisie',
    kickoffWib: '00:45 WIB',
    match: 'Go Ahead Eagles vs Sparta Rotterdam',
    picks: [
      { marketType: 'Double Chance', selection: '1X (Eagles / Seri)', odds: 1.32, confidence: 79, tier: 'safe' },
      { marketType: 'BTTS', selection: 'BTTS Yes', odds: 1.70, confidence: 74, tier: 'balanced' },
      { marketType: '1X2', selection: 'Go Ahead Win (1)', odds: 2.04, confidence: 66, tier: 'balanced' },
      { marketType: '1X2', selection: 'Draw (X)', odds: 3.45, confidence: 48, tier: 'longshot' },
    ],
    analysis: {
      xgForm: 'Eagles konsisten mencetak gol di kandang dengan dukungan atmosfer kompak.',
      squadInjury: 'Sparta tetap mengandalkan transisi cepat lini tengah.',
      tactics: 'Duel intens di sektor flank dan pemanfaatan bola mati.',
      matchContext: 'Kedua tim bersaing ketat di papan tengah Eredivisie.',
      valueOdds: 'Eagles 1X atau BTTS Yes sejalan dengan tren statistik 6 laga terakhir.',
    },
  },
  {
    id: 'ere-5',
    league: 'Eredivisie',
    leagueId: 'eredivisie',
    kickoffWib: '22:30 WIB',
    match: 'NEC Nijmegen vs SC Heerenveen',
    picks: [
      { marketType: 'Over/Under', selection: 'Over 2.5 Goals', odds: 1.62, confidence: 77, tier: 'safe' },
      { marketType: 'BTTS', selection: 'BTTS Yes', odds: 1.60, confidence: 78, tier: 'balanced' },
      { marketType: '1X2', selection: 'NEC Win (1)', odds: 1.98, confidence: 67, tier: 'balanced' },
      { marketType: 'Over/Under', selection: 'Over 3.5 Goals', odds: 2.50, confidence: 55, tier: 'longshot' },
    ],
    analysis: {
      xgForm: 'Heerenveen sering terlibat laga skor besar saat bermain tandang.',
      squadInjury: 'Sektor serang kedua tim tampil atraktif dan agresif.',
      tactics: 'Struktur defensif terbuka memicu banyak tembakan dari dalam kotak penalti.',
      matchContext: 'Target poin penuh untuk mengamankan posisi 8 besar.',
      valueOdds: 'BTTS Yes & Over 2.5 sangat cocok untuk profil Safe/Balanced.',
    },
  },
  {
    id: 'ere-6',
    league: 'Eredivisie',
    leagueId: 'eredivisie',
    kickoffWib: '02:00 WIB',
    match: 'FC Groningen vs NAC Breda',
    picks: [
      { marketType: 'Double Chance', selection: '1X (Groningen / Seri)', odds: 1.31, confidence: 80, tier: 'safe' },
      { marketType: 'AH 0.0', selection: 'Groningen (0.0)', odds: 1.54, confidence: 74, tier: 'balanced' },
      { marketType: '1X2', selection: 'Groningen Win (1)', odds: 2.08, confidence: 65, tier: 'balanced' },
      { marketType: '1X2', selection: 'NAC Breda Win (2)', odds: 3.45, confidence: 46, tier: 'longshot' },
    ],
    analysis: {
      xgForm: 'Groningen punya rekor kandang lebih disiplin dalam menahan laju xGA.',
      squadInjury: 'Lini tengah tuan rumah lengkap dan solid.',
      tactics: 'Disiplin posisi meredam transisi cepat NAC.',
      matchContext: 'Poin kandang menjadi modal utama menjauh dari papan bawah.',
      valueOdds: 'Groningen AH 0.0 memberikan proteksi aman.',
    },
  },
  {
    id: 'ere-7',
    league: 'Eredivisie',
    leagueId: 'eredivisie',
    kickoffWib: '18:15 WIB',
    match: 'PEC Zwolle vs Fortuna Sittard',
    picks: [
      { marketType: 'BTTS', selection: 'BTTS Yes', odds: 1.68, confidence: 75, tier: 'safe' },
      { marketType: 'Over/Under', selection: 'Over 2.5 Goals', odds: 1.80, confidence: 71, tier: 'balanced' },
      { marketType: '1X2', selection: 'PEC Zwolle Win (1)', odds: 2.25, confidence: 61, tier: 'longshot' },
      { marketType: '1X2', selection: 'Fortuna Win (2)', odds: 3.10, confidence: 49, tier: 'longshot' },
    ],
    analysis: {
      xgForm: 'Zwolle produktif di kandang namun belum mencatatkan clean sheet konsisten.',
      squadInjury: 'Striker kedua kubu bugar untuk duel langsung.',
      tactics: 'Permainan terbuka terutama selepas menit ke-60.',
      matchContext: 'Laga relatif seimbang antara dua tim papan tengah.',
      valueOdds: 'BTTS Yes paling stabil dibanding memilih pemenang.',
    },
  },
  {
    id: 'ere-8',
    league: 'Eredivisie',
    leagueId: 'eredivisie',
    kickoffWib: '00:45 WIB',
    match: 'Heracles Almelo vs Willem II',
    picks: [
      { marketType: 'Double Chance', selection: '1X (Heracles / Seri)', odds: 1.34, confidence: 79, tier: 'safe' },
      { marketType: 'AH 0.0', selection: 'Heracles (0.0)', odds: 1.60, confidence: 72, tier: 'balanced' },
      { marketType: '1X2', selection: 'Heracles Win (1)', odds: 2.16, confidence: 63, tier: 'balanced' },
      { marketType: 'Over/Under', selection: 'Over 2.5 Goals', odds: 1.94, confidence: 65, tier: 'longshot' },
    ],
    analysis: {
      xgForm: 'Heracles bermain lebih percaya diri di atas rumput sintetis Erve Asito.',
      squadInjury: 'Tidak ada gangguan cedera besar di susunan starter utama.',
      tactics: 'Tempo sirkulasi bola cepat memaksa tim tamu turun bertahan.',
      matchContext: 'Laga penting menjaga jarak aman dari zona play-off degradasi.',
      valueOdds: 'AH 0.0 Heracles memiliki nilai defensif yang sehat.',
    },
  },
  {
    id: 'ere-9',
    league: 'Eredivisie',
    leagueId: 'eredivisie',
    kickoffWib: '22:30 WIB',
    match: 'RKC Waalwijk vs Almere City',
    picks: [
      { marketType: 'Over/Under', selection: 'Over 2.5 Goals', odds: 1.72, confidence: 74, tier: 'safe' },
      { marketType: 'BTTS', selection: 'BTTS Yes', odds: 1.66, confidence: 75, tier: 'balanced' },
      { marketType: '1X2', selection: 'RKC Win (1)', odds: 2.22, confidence: 61, tier: 'longshot' },
      { marketType: '1X2', selection: 'Draw (X)', odds: 3.40, confidence: 48, tier: 'longshot' },
    ],
    analysis: {
      xgForm: 'Dua pertahanan dengan rasio kebobolan tinggi (>2.0 gol/laga).',
      squadInjury: 'Kedua tim memprioritaskan serangan balik agresif demi 3 poin.',
      tactics: 'Minim kontrol lini tengah membuat laga berpotensi jual-beli serangan.',
      matchContext: 'Duel krusial zona degradasi yang memicu permainan terbuka.',
      valueOdds: 'BTTS & Over 2.5 di atas 1.66 memiliki ekspektasi positif.',
    },
  },
  {
    id: 'ere-10',
    league: 'Eredivisie',
    leagueId: 'eredivisie',
    kickoffWib: '02:00 WIB',
    match: 'Feyenoord vs FC Twente (Tunda)',
    picks: [
      { marketType: 'Double Chance', selection: '1X (Feyenoord / Seri)', odds: 1.24, confidence: 85, tier: 'safe' },
      { marketType: 'Over/Under', selection: 'Over 2.5 Goals', odds: 1.62, confidence: 77, tier: 'balanced' },
      { marketType: '1X2', selection: 'Feyenoord Win (1)', odds: 1.72, confidence: 74, tier: 'balanced' },
      { marketType: 'Over/Under', selection: 'Over 3.5 Goals', odds: 2.48, confidence: 55, tier: 'longshot' },
    ],
    analysis: {
      xgForm: 'De Kuip memberi keunggulan xG (+0.95) signifikan bagi Feyenoord.',
      squadInjury: 'Skuad utama tuan rumah fit menghadapi laga tunda penting.',
      tactics: 'Pressing intens dan lebar lapangan De Kuip mendikte tempo laga.',
      matchContext: 'Kemenangan mendongkrak Feyenoord menempel ketat posisi dua besar.',
      valueOdds: 'Feyenoord Win dan Over 2.5 layak diandalkan.',
    },
  },
];

/**
 * Data dummy hasil ekstraksi OCR screenshot platform sportsbook untuk Mode Manual.
 */
export const MOCK_EXTRACTED_SCREENSHOTS = [
  {
    id: 'ocr-1',
    league: 'Premier League',
    kickoffWib: '19:30 WIB',
    match: 'Arsenal vs Chelsea',
    marketType: '1X2',
    selection: 'Arsenal Win (1)',
    odds: 1.84,
  },
  {
    id: 'ocr-2',
    league: 'La Liga',
    kickoffWib: '03:00 WIB',
    match: 'Real Madrid vs Sevilla',
    marketType: 'Over/Under',
    selection: 'Over 2.5 Goals',
    odds: 1.72,
  },
  {
    id: 'ocr-3',
    league: 'Serie A',
    kickoffWib: '02:45 WIB',
    match: 'Inter Milan vs Napoli',
    marketType: 'BTTS',
    selection: 'BTTS Yes',
    odds: 1.78,
  },
  {
    id: 'ocr-4',
    league: 'Bundesliga',
    kickoffWib: '21:30 WIB',
    match: 'Bayern Munich vs RB Leipzig',
    marketType: '1X2',
    selection: 'Bayern Win (1)',
    odds: 1.56,
  },
  {
    id: 'ocr-5',
    league: 'Champions League',
    kickoffWib: '03:00 WIB',
    match: 'Liverpool vs Real Madrid',
    marketType: 'Double Chance',
    selection: '1X (Liverpool / Seri)',
    odds: 1.38,
  },
  {
    id: 'ocr-6',
    league: 'Eredivisie',
    kickoffWib: '02:00 WIB',
    match: 'PSV Eindhoven vs AZ Alkmaar',
    marketType: 'AH 0.0',
    selection: 'PSV Eindhoven (0.0)',
    odds: 1.32,
  },
];

/**
 * Mengubah satu match dari MATCH_POOL + pick terpilih menjadi objek Leg siap pakai Bet Slip.
 */
function createLegFromMatch(matchItem, pick) {
  return {
    id: `${matchItem.id}-${pick.marketType}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    matchId: matchItem.id,
    league: matchItem.league,
    leagueId: matchItem.leagueId,
    kickoffWib: matchItem.kickoffWib,
    match: matchItem.match,
    marketType: pick.marketType,
    selection: pick.selection,
    odds: Number(pick.odds.toFixed(2)),
    confidence: pick.confidence,
    analysis: matchItem.analysis,
  };
}

/**
 * Memilih pick terbaik dari sebuah match berdasarkan profil risiko, target per-leg odds, & filter market.
 */
function chooseBestPickForMatch(matchItem, riskProfile, preferredMarkets, targetPerLegOdds) {
  const hasMarketFilter = preferredMarkets && preferredMarkets.length > 0;
  let candidates = hasMarketFilter
    ? matchItem.picks.filter((p) => preferredMarkets.includes(p.marketType))
    : matchItem.picks;

  // Jika filter market sangat ketat hingga kosong di match ini, fallback ke semua picks match tsb
  if (candidates.length === 0) {
    candidates = matchItem.picks;
  }

  // Skor kesesuaian tier + kedekatan dengan target odds per leg agar total perkalian presisi
  const scored = candidates.map((pick) => {
    const tierMatchBonus = pick.tier === riskProfile ? 0 : 0.45;
    const oddsDistance = Math.abs(Math.log(pick.odds) - Math.log(targetPerLegOdds));
    const confidenceBonus = riskProfile === 'safe' ? -pick.confidence * 0.005 : 0;
    return {
      pick,
      score: tierMatchBonus + oddsDistance + confidenceBonus,
    };
  });

  scored.sort((a, b) => a.score - b.score);
  return scored[0].pick;
}

/**
 * Menyusun tiket parlay Mode Auto sesuai konfigurasi user.
 */
export function generateAutoParlayTicket({
  selectedLeagues,
  riskProfile = 'balanced',
  legCount = 5,
  preferredMarkets = [],
  seedOffset = 0,
}) {
  const profile = RISK_PROFILES.find((r) => r.id === riskProfile) || RISK_PROFILES[1];
  const targetMidTotal =
    riskProfile === 'safe' ? 9.5 : riskProfile === 'balanced' ? 32 : 125;
  const targetPerLegOdds = Math.pow(targetMidTotal, 1 / Math.max(legCount, 3));

  // Filter laga berdasarkan liga yang dipilih
  let pool = MATCH_POOL.filter(
    (m) => !selectedLeagues.length || selectedLeagues.includes(m.leagueId)
  );

  // Fallback jika semua filter tidak mengembalikan cukup laga
  if (pool.length < legCount) {
    const extras = MATCH_POOL.filter((m) => !pool.some((p) => p.id === m.id));
    pool = [...pool, ...extras];
  }

  // Beri prioritas laga yang punya market favorit sesuai filter, lalu beri variasi urutan (seedOffset)
  const prioritized = [...pool]
    .map((matchItem, idx) => {
      const matchesPreferred =
        preferredMarkets.length === 0 ||
        matchItem.picks.some((p) => preferredMarkets.includes(p.marketType));
      const bestPick = chooseBestPickForMatch(
        matchItem,
        riskProfile,
        preferredMarkets,
        targetPerLegOdds
      );
      const fitDelta = Math.abs(bestPick.odds - targetPerLegOdds);
      // Rotasi deterministik-ringan agar klik ulang menghasilkan variasi segar tapi tetap optimal
      const rotationTie = ((idx + seedOffset) % pool.length) * 0.025;
      return {
        matchItem,
        bestPick,
        priority: (matchesPreferred ? 0 : 10) + fitDelta + rotationTie,
      };
    })
    .sort((a, b) => a.priority - b.priority);

  // Jika Mix Liga dipilih (>1 liga), usahakan merata lintas liga yang dipilih
  const selected = [];
  const usedIds = new Set();

  if (selectedLeagues.length > 1) {
    let round = 0;
    while (selected.length < legCount && round < 10) {
      for (const leagueId of selectedLeagues) {
        if (selected.length >= legCount) break;
        const candidate = prioritized.find(
          (item) =>
            item.matchItem.leagueId === leagueId && !usedIds.has(item.matchItem.id)
        );
        if (candidate) {
          usedIds.add(candidate.matchItem.id);
          selected.push(createLegFromMatch(candidate.matchItem, candidate.bestPick));
        }
      }
      round += 1;
    }
  }

  for (const item of prioritized) {
    if (selected.length >= legCount) break;
    if (!usedIds.has(item.matchItem.id)) {
      usedIds.add(item.matchItem.id);
      selected.push(createLegFromMatch(item.matchItem, item.bestPick));
    }
  }

  return {
    legs: selected,
    profile,
  };
}

/**
 * Mencari leg pengganti dari daftar cadangan (MATCH_POOL) yang belum ada di Bet Slip.
 */
export function findSwapReplacementLeg({
  legToReplace,
  activeLegs,
  riskProfile = 'balanced',
  selectedLeagues = [],
  preferredMarkets = [],
}) {
  const activeMatchIds = new Set(activeLegs.map((l) => l.matchId));
  const targetPerLegOdds =
    riskProfile === 'safe' ? 1.42 : riskProfile === 'balanced' ? 1.85 : 2.55;

  // Prioritas 1: Liga sama (atau liga terpilih) yang belum dipakai di slip
  let candidates = MATCH_POOL.filter(
    (m) =>
      !activeMatchIds.has(m.id) &&
      m.id !== legToReplace.matchId &&
      (m.leagueId === legToReplace.leagueId ||
        selectedLeagues.includes(m.leagueId))
  );

  // Prioritas 2: Semua match cadangan lain di MATCH_POOL
  if (candidates.length === 0) {
    candidates = MATCH_POOL.filter(
      (m) => !activeMatchIds.has(m.id) && m.id !== legToReplace.matchId
    );
  }

  // Prioritas 3 (edge case jika semua 60 match masuk slip): rotasi market lain dari match pool
  if (candidates.length === 0) {
    candidates = MATCH_POOL.filter((m) => m.id !== legToReplace.matchId);
  }

  const chosenMatch =
    candidates[Math.floor(Math.random() * Math.min(candidates.length, 6))] ||
    candidates[0];

  const chosenPick = chooseBestPickForMatch(
    chosenMatch,
    riskProfile,
    preferredMarkets,
    targetPerLegOdds
  );

  return createLegFromMatch(chosenMatch, chosenPick);
}

/**
 * Simulasi ekstraksi Mode Manual dari teks bebas dan/atau screenshot yang di-upload.
 */
export function extractManualMatches({ textInput = '', screenshotCount = 0 }) {
  const rows = [];
  const trimmed = textInput.trim();

  if (trimmed) {
    const lines = trimmed
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);

    lines.forEach((line, index) => {
      // Mendukung format: "Arsenal vs Chelsea | 1X2 | 1.85" atau "Arsenal vs Chelsea"
      const parts = line.split(/[|;,]+/).map((p) => p.trim());
      const matchName = parts[0] || `Match ${index + 1}`;
      const marketLabel = parts[1] || '1X2 (Home)';
      const parsedOdds = Number.parseFloat(parts[2]);
      const validOdds =
        Number.isFinite(parsedOdds) && parsedOdds >= 1.01
          ? Number(parsedOdds.toFixed(2))
          : Number((1.55 + (index % 4) * 0.18).toFixed(2));

      // Cek apakah tim cocok dengan MATCH_POOL agar bisa mengambil nama liga & kickoff realistis
      const matchedPool = MATCH_POOL.find(
        (m) =>
          m.match.toLowerCase().includes(matchName.toLowerCase()) ||
          matchName.toLowerCase().includes(m.match.toLowerCase())
      );

      rows.push({
        id: `manual-txt-${Date.now()}-${index}`,
        league: matchedPool ? matchedPool.league : 'Custom Input',
        kickoffWib: matchedPool ? matchedPool.kickoffWib : `${20 + (index % 3)}:45 WIB`,
        match: matchName,
        selection: marketLabel,
        odds: validOdds,
        source: 'text',
      });
    });
  }

  if (screenshotCount > 0) {
    const countToExtract = Math.min(MOCK_EXTRACTED_SCREENSHOTS.length, Math.max(3, screenshotCount * 2));
    const existingNames = new Set(rows.map((r) => r.match.toLowerCase()));

    MOCK_EXTRACTED_SCREENSHOTS.slice(0, countToExtract).forEach((item, idx) => {
      if (!existingNames.has(item.match.toLowerCase())) {
        rows.push({
          id: `manual-ocr-${Date.now()}-${idx}`,
          league: item.league,
          kickoffWib: item.kickoffWib,
          match: item.match,
          selection: item.selection,
          odds: item.odds,
          source: 'screenshot',
        });
      }
    });
  }

  return rows;
}

/**
 * Mengubah baris tabel Mode Manual menjadi leg Bet Slip lengkap dengan Analisis 5 Pilar & Confidence Score.
 */
export function buildParlayFromManualRows({ rows, riskProfile = 'balanced' }) {
  return rows
    .filter((r) => r.match && r.match.trim().length > 0)
    .map((row, idx) => {
      const numericOdds = Number.parseFloat(row.odds);
      const safeOdds =
        Number.isFinite(numericOdds) && numericOdds >= 1.01
          ? Number(numericOdds.toFixed(2))
          : 1.5;

      // Hitung confidence realistis berbasis implied probability + kalibrasi profil risiko
      const implied = Math.round((1 / safeOdds) * 100);
      const profileAdjustment =
        riskProfile === 'safe' ? 11 : riskProfile === 'balanced' ? 7 : 2;
      const confidence = Math.max(42, Math.min(92, implied + profileAdjustment));

      const matchedPool = MATCH_POOL.find(
        (m) =>
          m.match.toLowerCase() === row.match.trim().toLowerCase() ||
          row.match.toLowerCase().includes(m.match.toLowerCase())
      );

      const fallbackAnalysis = {
        xgForm: `Evaluasi performa terkini untuk ${row.match.trim()} menunjukkan tren konversi peluang positif.`,
        squadInjury: 'Tidak ada laporan cedera mendadak pada starter inti jelang kickoff.',
        tactics: `Karakter ${row.selection || 'market pilihan'} selaras dengan gaya main kedua kesebelasan.`,
        matchContext: 'Motivasi poin penuh menjaga intensitas kompetitif sepanjang 90 menit.',
        valueOdds: `Odds input ${safeOdds.toFixed(2)} berada dalam kisaran wajar model probabilitas (${confidence}%).`,
      };

      return {
        id: `manual-leg-${Date.now()}-${idx}`,
        matchId: matchedPool ? matchedPool.id : `custom-${idx}-${Date.now()}`,
        league: matchedPool ? matchedPool.league : row.league || 'Custom League',
        kickoffWib: matchedPool ? matchedPool.kickoffWib : row.kickoffWib || '21:00 WIB',
        match: row.match.trim(),
        marketType: row.selection || 'Custom Market',
        selection: row.selection || 'Custom Market',
        odds: safeOdds,
        confidence,
        analysis: matchedPool ? matchedPool.analysis : fallbackAnalysis,
      };
    });
}
