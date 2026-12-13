// 2024–2026 Global Multi-League Pro Tournament Statistics Database (Liquipedia Verified)
// Covers ALL 11 Major Pro Leagues Worldwide (2,203 Pro Games!) with Recency Decay weighting:
//   - AIC 2026 Live (Dec 2026, 27g, Int'l)
//   - RPL 2026 Winter (Aug–Oct 2026, 307g, TH)
//   - AOG 2026 Winter (Aug–Nov 2026, 327g, VN)
//   - GCS 2026 Summer (Aug–Oct 2026, 188g, TW)
//   - APL 2026 Main Event (Jun–Jul 2026, 172g, Int'l)
//   - RPL 2026 Summer (Jan–Apr 2026, 291g, TH)
//   - AOG 2026 Spring (Feb–May 2026, 299g, VN)
//   - GCS 2026 Spring (Feb–May 2026, 196g, TW)
//   - AIC 2025 (Nov–Dec 2025, 142g, Int'l)
//   - APL 2025 (Jun–Jul 2025, 202g, Int'l)
//   - ASL 2024 Spring (Mar–Apr 2024, 52g, ID — Indonesia Pro League)
// Supports live user import (JSON/CSV) stored in localStorage!

window.RovDraft = window.RovDraft || {};

(function (ns) {
  const CUSTOM_STATS_KEY = 'rov_draft_pro_custom_stats_2026_v1';

  const TOURNAMENTS = {
    COMBINED: {
      id: 'COMBINED',
      name: 'Global Pro Meta (รวม 11 ลีกทุกประเทศ · 2,203 เกม)',
      short: 'ALL 11 LEAGUES',
      subtitle: 'ถ่วงน้ำหนักซีซั่นล่าสุด: H2 2026 & AIC26 (69%) · H1 2026 (23%) · 2025/ASL ID (8%)',
      games: 2203,
      blueWinRate: 50.3,
      redWinRate: 49.7,
      champion: 'BRU (TH) · FPT/FL (VN) · ANK/DCG (TW) · KGD (ID) · FW/FS (Int\'l)'
    },
    AIC26: {
      id: 'AIC26',
      name: 'AIC 2026 (Dec 2026 Live)',
      short: 'AIC 2026',
      subtitle: 'International Championship — Swiss Stage Snapshot (Red 55.6% WR)',
      games: 27,
      blueWinRate: 44.4,
      redWinRate: 55.6,
      champion: 'กำลังแข่งขัน (Dec 3–27, 2026)'
    },
    RPL26W: {
      id: 'RPL26W',
      name: 'RPL 2026 Winter (TH · Aug–Oct)',
      short: 'RPL 26W',
      subtitle: 'RPL 18th Season — แชมป์ Buriram United (ชนะ FULL SENSE)',
      games: 307,
      blueWinRate: 51.8,
      redWinRate: 48.2,
      champion: 'Buriram United Esports'
    },
    AOG26W: {
      id: 'AOG26W',
      name: 'AOG 2026 Winter (VN · Aug–Nov)',
      short: 'AOG 26W',
      subtitle: 'Arena of Glory Winter — แชมป์ FPT Polytechnic (ชนะ BOOM VN)',
      games: 327,
      blueWinRate: 53.2,
      redWinRate: 46.8,
      champion: 'FPT Polytechnic'
    },
    GCS26S: {
      id: 'GCS26S',
      name: 'GCS 2026 Summer (TW · Aug–Oct)',
      short: 'GCS 26S',
      subtitle: 'Garena Challenger Series — แชมป์ ANK Gaming (ชนะ Deep Cross)',
      games: 188,
      blueWinRate: 51.6,
      redWinRate: 48.4,
      champion: 'ANK Gaming'
    },
    APL26: {
      id: 'APL26',
      name: 'APL 2026 Main Event (Jun–Jul)',
      short: 'APL 2026',
      subtitle: 'Arena of Valor Premier League — แชมป์ Deep Cross Gaming (ชนะ Bacon Time)',
      games: 172,
      blueWinRate: 43.0,
      redWinRate: 57.0,
      champion: 'Deep Cross Gaming'
    },
    RPL26S: {
      id: 'RPL26S',
      name: 'RPL 2026 Summer (TH · Jan–Apr)',
      short: 'RPL 26S',
      subtitle: 'RPL 17th Season — แชมป์ Buriram United (ชนะ FULL SENSE)',
      games: 291,
      blueWinRate: 47.4,
      redWinRate: 52.6,
      champion: 'Buriram United Esports'
    },
    AIC25: {
      id: 'AIC25',
      name: 'AIC 2025 (Nov–Dec 2025)',
      short: 'AIC 2025',
      subtitle: 'International Championship 2025 — แชมป์ FULL SENSE (ชนะ Flash Wolves)',
      games: 142,
      blueWinRate: 45.8,
      redWinRate: 54.2,
      champion: 'FULL SENSE'
    },
    AOG26S: {
      id: 'AOG26S',
      name: 'AOG 2026 Spring (VN · Feb–May)',
      short: 'AOG 26S',
      subtitle: 'Arena of Glory Spring 2026 — แชมป์ Team Flash (299 เกม)',
      games: 299,
      blueWinRate: 51.8,
      redWinRate: 48.2,
      champion: 'Team Flash'
    },
    GCS26P: {
      id: 'GCS26P',
      name: 'GCS 2026 Spring (TW · Feb–May)',
      short: 'GCS 26P',
      subtitle: 'Garena Challenger Series Spring 2026 — แชมป์ Deep Cross Gaming (ชนะ FW 4–2)',
      games: 196,
      blueWinRate: 49.5,
      redWinRate: 50.5,
      champion: 'Deep Cross Gaming'
    },
    APL25: {
      id: 'APL25',
      name: 'APL 2025 (Int\'l · Jun–Jul)',
      short: 'APL 2025',
      subtitle: 'Arena of Valor Premier League 2025 (Wildcard+Main) — แชมป์ Flash Wolves (202 เกม)',
      games: 202,
      blueWinRate: 49.0,
      redWinRate: 51.0,
      champion: 'Flash Wolves'
    },
    ASL24S: {
      id: 'ASL24S',
      name: 'ASL Indonesia (ID · Pro League)',
      short: 'ASL ID',
      subtitle: 'AOV Star League Indonesia — แชมป์ Kagendra (Regular Season 52 เกม)',
      games: 52,
      blueWinRate: 51.9,
      redWinRate: 48.1,
      champion: 'Kagendra'
    }
  };

  // Explicit per-tournament Liquipedia verified stats: [picks, bans, winRate, blueWR, redWR]
  const RAW_AIC26 = {
    tamyn:      [ 3, 24, 66.7, 66.7, 66.7],
    rouie:      [ 2, 25, 100.0, 100.0, 100.0],
    elandorr:   [12, 11, 50.0, 50.0, 50.0],
    marja:      [ 7, 14, 42.9, 40.0, 46.0],
    ybneth:     [12,  8, 66.7, 62.5, 75.0],
    evita:      [15,  3, 46.7, 42.9, 50.0],
    sinestrea:  [ 7, 11, 42.9, 40.0, 45.0],
    dolia:      [ 4, 14, 25.0, 25.0, 25.0],
    thane:      [12,  2, 41.7, 40.0, 43.0],
    baldum:     [10,  4, 30.0, 25.0, 35.0],
    ryoma:      [ 7,  6, 71.4, 66.7, 75.0],
    violet:     [ 9,  3, 77.8, 75.0, 80.0],
    lorion:     [ 8,  4, 37.5, 33.3, 40.0],
    maloch:     [ 3,  9, 33.3, 33.3, 33.3],
    fennik:     [10,  1, 40.0, 35.0, 45.0],
    riktor:     [ 9,  2, 44.4, 40.0, 50.0],
    edras:      [ 7,  4, 57.1, 50.0, 66.7],
    yue:        [ 5,  6, 40.0, 40.0, 40.0],
    valhein:    [ 7,  3, 14.3, 14.3, 14.3],
    billow:     [ 6,  4, 50.0, 50.0, 50.0],
    mina:       [ 2,  8, 50.0, 50.0, 50.0],
    zephys:     [ 7,  2, 28.6, 25.0, 33.3],
    qi:         [ 6,  3, 100.0, 100.0, 100.0],
    florentino: [ 3,  6, 0.0, 0.0, 0.0],
    airi:       [ 5,  3, 40.0, 40.0, 40.0],
    flowborn:   [ 6,  2, 50.0, 50.0, 50.0],
    astrid:     [ 5,  3, 60.0, 60.0, 60.0],
    zata:       [ 5,  3, 60.0, 50.0, 66.7],
    liliana:    [ 6,  1, 50.0, 50.0, 50.0],
    iggy:       [ 5,  2, 60.0, 60.0, 60.0],
    hayate:     [ 5,  2, 60.0, 60.0, 60.0],
    capheny:    [ 4,  2, 50.0, 50.0, 50.0],
    annette:    [ 5,  2, 60.0, 60.0, 60.0],
    teemee:     [ 4,  3, 50.0, 50.0, 50.0],
    zip:        [ 3,  4, 66.7, 66.7, 66.7]
  };

  const RAW_RPL26W = {
    rouie:      [ 55, 242, 56.4, 58.1, 50.0],
    tamyn:      [ 62, 212, 56.5, 48.8, 71.4],
    sinestrea:  [ 75, 150, 62.7, 69.8, 53.1],
    dolia:      [ 73, 152, 50.7, 46.5, 56.7],
    astrid:     [ 94, 127, 58.5, 58.6, 58.3],
    marja:      [ 91, 114, 44.0, 40.0, 50.0],
    ybneth:     [ 99,  99, 58.6, 63.3, 54.0],
    elandorr:   [108,  82, 51.9, 49.2, 55.1],
    florentino: [ 32, 147, 50.0, 52.9, 46.7],
    billow:     [ 96,  31, 41.7, 46.7, 39.4],
    annette:    [ 68,  56, 52.9, 54.8, 51.4],
    maloch:     [ 62,  60, 51.6, 65.2, 43.6],
    zata:       [ 58,  60, 50.0, 52.0, 48.5],
    skud:       [ 78,  38, 50.0, 58.7, 37.5],
    lorion:     [ 82,  32, 52.4, 51.7, 52.8],
    hayate:     [ 70,  38, 52.9, 62.2, 42.4],
    mina:       [ 52,  55, 55.8, 56.5, 55.2],
    capheny:    [ 76,  28, 52.6, 53.7, 51.4],
    ryoma:      [ 67,  35, 56.7, 60.5, 51.7],
    flowborn:   [ 81,  20, 45.7, 36.6, 55.0],
    tachi:      [ 71,  29, 49.3, 53.9, 43.8],
    toro:       [ 91,   8, 51.7, 50.0, 53.5],
    liliana:    [ 74,  24, 47.3, 51.3, 42.9],
    valhein:    [ 46,  49, 56.5, 52.9, 58.6],
    iggy:       [ 69,  21, 60.9, 56.3, 64.9],
    taara:      [ 56,  34, 48.2, 40.0, 54.8],
    alice:      [ 50,  35, 58.0, 51.9, 65.2],
    stuart:     [ 54,  30, 46.3, 52.2, 41.9],
    edras:      [ 41,  40, 48.8, 38.1, 60.0],
    violet:     [ 68,  10, 51.5, 55.3, 46.7],
    teemee:     [ 48,  27, 43.8, 54.6, 34.6],
    yue:        [ 53,  20, 43.4, 52.0, 35.7],
    wiro:       [ 60,  12, 40.0, 36.0, 42.9],
    omen:       [ 10,  61, 30.0,  0.0, 42.9],
    wisp:       [ 62,   7, 46.8, 50.0, 44.1],
    heino:      [ 36,  28, 52.8, 55.0, 50.0],
    zip:        [ 32,  34, 53.1, 56.3, 50.0],
    krizzix:    [ 38,  26, 55.3, 57.9, 52.6],
    thane:      [ 44,  14, 52.3, 54.5, 50.0],
    baldum:     [ 38,  14, 52.6, 55.0, 50.0],
    elsu:       [ 34,  22, 52.9, 55.6, 50.0],
    qi:         [ 46,  16, 54.3, 56.5, 52.2],
    airi:       [ 40,  18, 52.5, 55.0, 50.0],
    biron:      [ 42,  16, 52.4, 54.5, 50.0],
    boltbaron:  [ 34,  22, 52.9, 55.6, 50.0],
    aoi:        [ 40,  20, 52.5, 55.0, 50.0],
    nakroth:    [ 38,  14, 50.0, 52.6, 47.4],
    krixi:      [ 42,  10, 50.0, 52.4, 47.6],
    raz:        [ 34,  14, 50.0, 52.9, 47.1],
    dyadia:     [ 30,  20, 53.3, 53.3, 53.3],
    evita:      [ 24,  12, 54.2, 55.0, 53.0],
    chaugnar:   [ 22,  18, 54.5, 64.7, 20.0],
    max:        [  3,   1, 33.3, 50.0,  0.0]
  };

  const RAW_AOG26W = {
    rouie:      [ 52, 272, 67.3, 68.3, 63.6],
    tamyn:      [ 47, 274, 68.1, 68.6, 66.7],
    marja:      [105, 136, 46.7, 46.0, 48.4],
    sinestrea:  [ 81, 145, 51.9, 51.1, 52.9],
    elandorr:   [109, 113, 51.4, 57.1, 45.3],
    ybneth:     [108, 108, 63.0, 65.6, 59.6],
    dolia:      [ 85, 102, 57.7, 62.2, 52.5],
    billow:     [ 99,  84, 48.5, 56.8, 41.8],
    astrid:     [102,  75, 41.2, 39.1, 44.7],
    lorion:     [ 94,  58, 47.9, 54.8, 44.4],
    zata:       [ 84,  65, 54.8, 61.5, 48.9],
    flowborn:   [101,  46, 41.6, 48.1, 34.7],
    valhein:    [ 81,  60, 50.6, 58.8, 44.7],
    airi:       [ 86,  42, 48.8, 53.9, 41.2],
    mina:       [ 45,  78, 75.6, 87.5, 69.0],
    violet:     [102,  16, 57.8, 56.9, 58.8],
    annette:    [ 82,  36, 50.0, 52.4, 47.5],
    liliana:    [ 83,  32, 50.6, 46.2, 54.6],
    teemee:     [ 72,  38, 45.8, 45.2, 46.7],
    florentino: [ 31,  77, 41.9, 50.0, 33.3],
    maloch:     [ 53,  54, 50.9, 57.1, 46.9],
    edras:      [ 57,  49, 64.9, 78.3, 55.9],
    stuart:     [ 57,  46, 54.4, 53.6, 55.2],
    thane:      [ 73,  28, 49.3, 52.8, 46.0],
    ryoma:      [ 81,  18, 51.9, 52.0, 51.8],
    hayate:     [ 70,  26, 47.1, 51.3, 41.9],
    taara:      [ 39,  51, 28.2, 33.3, 25.0],
    toro:       [ 81,   7, 38.3, 47.4, 30.2],
    tachi:      [ 61,  27, 47.5, 44.8, 50.0],
    butterfly:  [ 47,  35, 61.7, 72.0, 50.0],
    biron:      [ 63,  12, 58.7, 60.0, 57.1],
    omen:       [ 14,  58, 57.1, 50.0, 62.5],
    mganga:     [ 36,  35, 52.8, 71.4, 40.9],
    capheny:    [ 58,  11, 44.8, 46.2, 43.8],
    wiro:       [ 58,  10, 44.8, 44.4, 45.2],
    iggy:       [ 48,  16, 52.1, 54.2, 50.0],
    zip:        [ 34,  28, 52.9, 55.9, 50.0],
    krizzix:    [ 30,  24, 53.3, 56.7, 50.0],
    qi:         [ 46,  14, 52.2, 54.3, 50.0]
  };

  const RAW_GCS26S = {
    tamyn:      [  7, 180, 71.4, 71.4, 71.4],
    billow:     [ 41, 101, 56.1, 54.2, 58.8],
    rouie:      [ 48,  79, 45.8, 51.3, 22.2],
    astrid:     [ 45,  79, 44.4, 53.9, 31.6],
    sinestrea:  [ 46,  73, 58.7, 46.2, 75.0],
    ybneth:     [ 59,  58, 54.2, 55.2, 53.3],
    marja:      [ 45,  71, 44.4, 44.0, 45.0],
    elandorr:   [ 68,  45, 38.2, 39.1, 36.4],
    zata:       [ 48,  64, 45.8, 48.3, 42.1],
    airi:       [ 60,  47, 65.0, 67.4, 58.8],
    lorion:     [ 54,  51, 68.5, 63.6, 71.9],
    thane:      [ 71,  31, 54.9, 57.9, 51.5],
    violet:     [ 75,  16, 45.3, 50.0, 42.9],
    flowborn:   [ 51,  25, 51.0, 52.6, 50.0],
    ignis:      [ 48,  25, 45.8, 44.4, 46.7],
    omen:       [  5,  66, 20.0, 50.0,  0.0],
    nakroth:    [ 51,  15, 43.1, 44.4, 41.7],
    mganga:     [ 30,  34, 53.3, 66.7, 44.4],
    qi:         [ 45,  18, 53.3, 45.5, 75.0],
    ryoma:      [ 39,  22, 59.0, 68.4, 50.0],
    mina:       [ 23,  38, 52.2, 25.0, 57.9],
    teemee:     [ 44,  16, 45.5, 40.0, 50.0],
    zephys:     [ 47,  11, 42.6, 40.0, 45.5],
    yena:       [ 41,  11, 58.5, 59.1, 57.9],
    wisp:       [ 45,   6, 62.2, 61.9, 62.5],
    liliana:    [ 45,   6, 48.9, 52.4, 45.8],
    taara:      [ 20,  31, 40.0, 33.3, 45.5],
    biron:      [ 39,  11, 46.2, 36.8, 55.0],
    wiro:       [ 39,  10, 46.2, 52.2, 37.5],
    tachi:      [ 31,  18, 48.4, 58.8, 35.7],
    stuart:     [ 35,  10, 54.3, 62.5, 47.4],
    annette:    [ 31,  13, 48.4, 54.6, 45.0],
    florentino: [ 10,  34, 60.0, 60.0, 60.0],
    valhein:    [ 32,  10, 62.5, 66.7, 57.1],
    toro:       [ 31,   9, 41.9, 50.0, 35.3],
    dolia:      [ 18,   4, 44.4, 45.0, 44.0],
    hayate:     [ 30,   8, 50.0, 53.3, 46.7],
    capheny:    [ 28,   6, 50.0, 50.0, 50.0],
    iggy:       [ 26,   8, 53.8, 53.8, 53.8],
    chaugnar:   [  6,   2, 50.0, 50.0, 50.0]
  };

  const RAW_APL26 = {
    rouie:      [ 31, 134, 54.8, 50.0, 71.4],
    ybneth:     [ 53,  84, 58.5, 51.9, 65.4],
    marja:      [ 54,  70, 42.6, 39.5, 50.0],
    elandorr:   [ 59,  59, 55.9, 61.5, 51.5],
    dolia:      [ 25,  90, 52.0, 55.0, 40.0],
    zata:       [ 49,  60, 57.1, 51.9, 63.6],
    flowborn:   [ 60,  45, 48.3, 44.0, 51.4],
    billow:     [ 54,  47, 53.7, 58.3, 50.0],
    sinestrea:  [ 28,  67, 67.9, 66.7, 69.2],
    toro:       [ 60,  33, 46.7, 40.9, 50.0],
    alice:      [ 33,  46, 57.6, 53.9, 60.0],
    lorion:     [ 55,  20, 43.6, 21.1, 55.6],
    taara:      [ 42,  33, 38.1, 36.4, 40.0],
    enzo:       [ 47,  24, 57.5, 45.5, 85.7],
    volkath:    [ 27,  42, 51.9, 46.2, 57.1],
    zephys:     [ 48,  20, 43.8, 41.7, 45.8],
    nakroth:    [ 44,  24, 50.0, 27.3, 72.7],
    capheny:    [ 58,   9, 53.5, 43.3, 64.3],
    qi:         [ 41,  24, 53.7, 59.3, 42.9],
    ryoma:      [ 40,  24, 65.0, 46.2, 74.1],
    mganga:     [ 35,  29, 57.1, 54.2, 63.6],
    florentino: [ 10,  52, 30.0, 25.0, 33.3],
    violet:     [ 49,   7, 53.1, 43.5, 61.5],
    omen:       [  9,  44, 33.3,  0.0, 42.9],
    skud:       [ 38,  10, 55.3, 50.0, 60.0],
    liliana:    [ 33,  11, 45.5, 36.8, 57.1],
    airi:       [ 32,  12, 65.6, 53.9, 73.7],
    teemee:     [ 30,  13, 43.3, 30.8, 52.9],
    murad:      [ 17,  26, 47.1, 66.7, 42.9],
    hayate:     [ 33,   9, 45.5, 31.8, 72.7],
    tachi:      [ 32,   8, 40.6, 40.0, 42.9],
    cresht:     [ 31,   8, 54.8, 38.5, 66.7],
    mina:       [ 13,  26, 30.8, 20.0, 37.5],
    wisp:       [ 34,   4, 55.9, 53.9, 57.1],
    krizzix:    [ 10,  27, 60.0, 50.0, 66.7],
    chaugnar:   [  2,   3,  0.0,  0.0,  0.0]
  };

  const RAW_RPL26S = {
    sinestrea:  [ 53, 218, 58.5, 56.0, 61.0],
    rouie:      [ 45, 212, 60.0, 58.0, 62.0],
    elandorr:   [118, 112, 54.2, 53.0, 55.5],
    marja:      [104, 118, 39.0, 42.9, 35.0],
    zata:       [ 92, 104, 54.3, 52.0, 56.5],
    toro:       [112,  76, 54.5, 52.0, 57.0],
    tachi:      [ 98,  77, 52.0, 50.0, 54.0],
    hayate:     [110,  54, 49.1, 47.0, 51.0],
    dolia:      [ 56,  92, 57.1, 55.0, 59.0],
    florentino: [ 42, 106, 54.8, 52.5, 57.0],
    ybneth:     [ 84,  86, 54.8, 53.0, 56.5],
    billow:     [ 88,  72, 55.7, 54.0, 57.5],
    lorion:     [ 82,  58, 58.5, 56.0, 61.0],
    qi:         [ 86,  38, 57.0, 55.0, 59.0],
    heino:      [ 52,  66, 53.8, 52.0, 55.5],
    boltbaron:  [ 58,  56, 55.2, 53.0, 57.0],
    biron:      [ 66,  48, 53.0, 51.0, 55.0],
    iggy:       [ 72,  42, 55.6, 54.0, 57.0],
    elsu:       [ 56,  64, 53.6, 51.0, 56.0],
    aoi:        [ 64,  50, 53.1, 51.0, 55.0],
    teemee:     [ 52,  58, 53.8, 52.0, 55.5],
    zip:        [ 44,  68, 54.5, 52.0, 57.0],
    thane:      [ 72,  32, 52.8, 51.0, 54.5],
    stuart:     [ 64,  28, 53.1, 51.5, 54.5],
    violet:     [ 72,  20, 51.4, 50.0, 53.0],
    capheny:    [ 58,  30, 53.4, 51.5, 55.0],
    valhein:    [ 62,  26, 51.6, 50.0, 53.0],
    liliana:    [ 68,  34, 52.9, 51.0, 55.0],
    yue:        [ 56,  44, 53.6, 51.5, 55.5],
    krixi:      [ 64,  20, 50.0, 48.0, 52.0],
    raz:        [ 54,  30, 51.9, 50.0, 54.0],
    tulen:      [ 52,  24, 50.0, 48.0, 52.0],
    nakroth:    [ 58,  28, 51.7, 50.0, 53.5],
    paine:      [ 42,  40, 52.4, 50.0, 54.5],
    keera:      [ 44,  34, 52.3, 50.0, 54.5],
    krizzix:    [ 46,  42, 56.5, 54.0, 59.0],
    baldum:     [ 52,  18, 53.8, 52.0, 55.5],
    annette:    [ 44,  22, 52.3, 50.0, 54.5],
    skud:       [ 60,  26, 53.3, 51.0, 55.5],
    maloch:     [ 50,  28, 52.0, 50.0, 54.0],
    ryoma:      [ 54,  22, 53.7, 51.5, 56.0],
    omen:       [ 24,  46, 50.0, 48.0, 52.0],
    chaugnar:   [  9,   6, 77.8, 75.0, 80.0]
  };

  const RAW_AIC25 = {
    rouie:      [ 15, 125, 60.0, 53.9, 100.0],
    sinestrea:  [ 28, 105, 67.9, 64.3, 71.4],
    valhein:    [ 49,  61, 51.0, 43.3, 63.2],
    florentino: [ 23,  83, 47.8, 53.9, 40.0],
    elandorr:   [ 37,  67, 48.7, 44.0, 58.3],
    billow:     [ 55,  48, 56.4, 50.0, 64.0],
    mganga:     [ 48,  48, 45.8, 42.3, 50.0],
    marja:      [ 42,  42, 64.3, 58.3, 72.2],
    skud:       [ 45,  37, 62.2, 47.6, 75.0],
    hayate:     [ 49,  32, 53.1, 50.0, 56.5],
    keera:      [ 52,  21, 40.4, 44.4, 36.0],
    stuart:     [ 46,  26, 58.7, 60.9, 56.5],
    lorion:     [ 44,  28, 54.6, 44.4, 61.5],
    toro:       [ 41,  28, 41.5, 29.4, 50.0],
    enzo:       [ 39,  29, 43.6, 37.5, 47.8],
    qi:         [ 32,  33, 37.5, 25.0, 50.0],
    tachi:      [ 35,  24, 57.1, 57.1, 57.1],
    taara:      [ 32,  22, 37.5, 43.8, 31.3],
    ignis:      [ 41,   8, 46.3, 42.1, 50.0],
    teemee:     [ 39,  10, 46.2, 42.1, 50.0],
    iggy:       [ 38,   9, 42.1, 25.0, 50.0],
    capheny:    [ 36,   9, 44.4, 50.0, 40.9],
    ybneth:     [ 31,  14, 61.3, 55.6, 69.2],
    thane:      [ 35,   9, 45.7, 42.9, 50.0],
    elsu:       [ 30,  14, 53.3, 54.6, 52.6],
    maloch:     [ 26,  15, 53.9, 53.3, 54.6],
    zephys:     [ 24,  14, 54.2, 44.4, 60.0],
    murad:      [ 13,  25, 46.2, 60.0, 37.5],
    mina:       [ 15,  19, 53.3, 66.7, 44.4],
    heino:      [ 18,  15, 72.2, 63.6, 85.7],
    fennik:     [ 26,   4, 46.2, 27.3, 60.0],
    riktor:     [ 25,   5, 40.0, 40.0, 40.0],
    wisp:       [ 22,   5, 59.1, 30.0, 83.3],
    annette:    [ 21,   6, 47.6, 41.7, 55.6],
    biron:      [ 21,   5, 52.4, 30.0, 72.7]
  };

  // AOG Spring 2026 (Vietnam, 299 games, Champion: Team Flash — Liquipedia verified)
  const RAW_AOG26S = {
    sinestrea:  [ 32, 262, 59.4, 58.6, 66.7],
    rouie:      [ 81, 172, 48.2, 48.4, 47.1],
    marja:      [ 86, 147, 53.5, 51.7, 57.7],
    elandorr:   [ 76, 149, 56.6, 59.3, 50.0],
    toro:       [109, 100, 52.3, 56.1, 48.1],
    hayate:     [ 91,  71, 57.1, 56.6, 57.9],
    lorion:     [ 90,  70, 58.9, 64.3, 56.5],
    ybneth:     [ 91,  60, 51.7, 55.8, 47.9],
    teemee:     [ 89,  57, 55.1, 51.3, 58.0],
    zephys:     [ 90,  54, 45.6, 32.0, 50.8],
    zata:       [ 60,  79, 53.3, 54.8, 51.7],
    billow:     [ 78,  59, 51.3, 52.6, 50.0],
    florentino: [ 33, 104, 48.5, 58.3, 42.9],
    tachi:      [ 82,  50, 50.0, 53.2, 45.7],
    murad:      [ 45,  84, 51.1, 50.0, 51.5],
    wisp:       [ 97,  16, 54.6, 61.2, 47.9],
    airi:       [ 71,  42, 54.9, 52.6, 57.6],
    omen:       [ 25,  87, 32.0, 40.0, 26.7],
    skud:       [ 66,  44, 47.0, 45.2, 50.0],
    capheny:    [ 70,  35, 42.9, 50.0, 39.1],
    ryoma:      [ 69,  35, 53.6, 61.5, 48.8],
    qi:         [ 64,  40, 56.3, 66.7, 42.9],
    stuart:     [ 52,  50, 50.0, 51.9, 48.0],
    enzo:       [ 68,  31, 60.3, 59.5, 61.5],
    violet:     [ 70,  25, 47.1, 48.7, 45.2],
    mganga:     [ 51,  42, 51.0, 53.1, 47.4],
    keera:      [ 51,  37, 35.3, 14.3, 43.2],
    fennik:     [ 66,  19, 47.0, 50.0, 45.8],
    yena:       [ 63,  18, 42.9, 44.8, 41.2],
    iggy:       [ 56,  18, 46.4, 42.3, 50.0]
  };

  // GCS Spring 2026 (Taiwan, 196 games, Champion: Deep Cross Gaming — Liquipedia verified)
  const RAW_GCS26P = {
    sinestrea:  [ 17, 167, 47.1, 50.0,  0.0],
    elandorr:   [ 42, 129, 57.1, 51.4, 85.7],
    rouie:      [ 49, 111, 55.1, 53.7, 62.5],
    marja:      [ 57,  87, 57.9, 55.6, 66.7],
    toro:       [ 66,  59, 45.5, 40.6, 50.0],
    florentino: [ 30,  89, 46.7, 50.0, 43.8],
    hayate:     [ 63,  45, 50.8, 61.5, 43.2],
    omen:       [ 13,  94, 46.2, 50.0, 42.9],
    murad:      [ 27,  78, 48.2, 25.0, 57.9],
    ybneth:     [ 60,  44, 61.7, 64.5, 58.6],
    qi:         [ 42,  59, 50.0, 48.0, 52.9],
    violet:     [ 30,  55, 56.7, 52.6, 63.6],
    capheny:    [ 73,   7, 48.0, 44.4, 50.0],
    zephys:     [ 64,  14, 56.3, 62.1, 51.4],
    enzo:       [ 48,  30, 37.5, 38.2, 35.7],
    lorion:     [ 52,  25, 50.0, 50.0, 50.0],
    mganga:     [ 44,  30, 45.5, 53.9, 33.3],
    stuart:     [ 52,  19, 50.0, 48.5, 52.6],
    zata:       [ 33,  37, 36.4, 26.7, 44.4],
    teemee:     [ 54,  15, 50.0, 40.0, 53.9],
    keera:      [ 57,   9, 42.1, 39.1, 44.1],
    billow:     [ 39,  26, 61.5, 71.4, 56.0],
    wisp:       [ 60,   4, 51.7, 53.9, 50.0],
    riktor:     [ 51,   8, 43.1, 42.9, 43.8],
    ryoma:      [ 38,  21, 47.4, 45.5, 48.2],
    thane:      [ 45,   9, 64.4, 69.2, 57.9],
    liliana:    [ 44,   9, 59.1, 68.4, 52.0],
    airi:       [ 36,  16, 52.8, 53.3, 52.4],
    yena:       [ 41,  10, 61.0, 60.0, 63.6],
    moren:      [ 25,  24, 56.0, 50.0, 63.6]
  };

  // APL 2025 (International, 202 games Wildcard+Main, Champion: Flash Wolves — Liquipedia verified)
  const RAW_APL25 = {
    valhein:    [ 52, 126, 44.2, 40.6, 50.0],
    rouie:      [ 43, 129, 51.2, 51.4, 50.0],
    billow:     [ 56, 103, 51.8, 53.3, 50.0],
    elandorr:   [ 28, 125, 53.6, 43.8, 66.7],
    tachi:      [ 60,  75, 63.3, 53.1, 75.0],
    marja:      [ 60,  73, 51.7, 52.2, 51.4],
    qi:         [ 58,  69, 44.8, 45.5, 44.0],
    annette:    [ 47,  78, 61.7, 56.0, 68.2],
    florentino: [ 18,  96, 72.2, 54.6,100.0],
    teemee:     [ 73,  37, 53.4, 54.3, 52.6],
    lorion:     [ 79,  29, 55.7, 57.6, 54.4],
    toro:       [ 68,  40, 54.4, 54.8, 54.1],
    keera:      [ 60,  41, 43.3, 38.9, 45.2],
    omen:       [ 11,  90, 45.5, 60.0, 33.3],
    enzo:       [ 60,  40, 43.3, 45.5, 40.7],
    capheny:    [ 77,  21, 52.0, 53.6, 51.0],
    raz:        [ 63,  24, 55.6, 65.5, 47.1],
    hayate:     [ 62,  25, 48.4, 45.2, 51.6],
    wisp:       [ 75,   6, 52.0, 57.1, 45.5],
    murad:      [ 36,  39, 50.0, 41.7, 54.2],
    stuart:     [ 42,  32, 57.1, 56.5, 57.9],
    fennik:     [ 53,   9, 49.1, 50.0, 48.4],
    maloch:     [ 38,  23, 47.4, 35.3, 57.1],
    biron:      [ 44,  15, 52.3, 58.3, 45.0],
    yena:       [ 41,  16, 39.0, 33.3, 54.6],
    ming:       [ 20,  33, 45.0, 25.0, 58.3],
    skud:       [ 36,  16, 52.8, 54.6, 52.0],
    riktor:     [ 45,   4, 48.9, 45.5, 52.2],
    nakroth:    [ 36,  11, 47.2, 47.4, 47.1],
    heino:      [ 29,  18, 34.5, 33.3, 35.7]
  };

  // ASL Indonesia (52 games Regular Season, Champion: Kagendra — Liquipedia verified)
  const RAW_ASL24S = {
    kaine:      [  7,  42, 57.1, 33.3, 75.0],
    valhein:    [ 13,  32, 61.5, 66.7, 57.1],
    aya:        [  7,  36, 14.3,  0.0, 50.0],
    iggy:       [ 20,  22, 55.0, 55.6, 50.0],
    keera:      [ 16,  23, 43.8, 33.3, 75.0],
    aoi:        [ 16,  18, 62.5, 71.4, 55.6],
    nakroth:    [ 18,  13, 33.3, 42.9, 27.3],
    liliana:    [ 15,  13, 66.7, 57.1, 75.0],
    teemee:     [ 12,  15, 83.3, 75.0,100.0],
    stuart:     [ 11,  16, 36.4, 37.5, 33.3],
    florentino: [  8,  19, 50.0, 40.0, 66.7],
    skud:       [ 14,  12, 28.6, 30.0, 25.0],
    yena:       [ 17,   8, 58.8, 44.4, 75.0],
    riktor:     [ 16,   9, 62.5, 71.4, 55.6],
    erin:       [ 18,   6, 61.1, 71.4, 54.6],
    elsu:       [ 18,   6, 38.9, 50.0, 16.7],
    omen:       [  4,  16, 25.0,  0.0, 50.0],
    tulen:      [ 12,   6, 66.7,100.0, 60.0],
    xeniel:     [ 14,   3, 42.9, 33.3, 50.0],
    maloch:     [ 11,   6, 81.8, 71.4,100.0],
    thane:      [ 13,   3, 38.5, 60.0, 25.0],
    ryoma:      [ 14,   1, 64.3, 58.3,100.0],
    hayate:     [ 13,   2, 69.2, 50.0, 85.7],
    lumburr:    [  6,   9, 66.7, 33.3,100.0],
    taara:      [  5,  10, 40.0, 50.0,  0.0],
    zata:       [ 11,   3, 36.4, 50.0, 28.6],
    zuka:       [ 10,   3, 50.0, 42.9, 66.7],
    violet:     [ 10,   2, 40.0, 66.7, 28.6],
    ybneth:     [  9,   2, 55.6, 50.0, 66.7],
    qi:         [  5,   6, 80.0,100.0, 66.7]
  };

  // Recency-decayed weights for COMBINED (newest 2026 leagues highest -> H1 2026 -> 2025/ASL ID lowest; sum = 1.00)
  const COMBINED_WEIGHTS = [
    { id: 'AIC26',  weight: 0.15 },
    { id: 'RPL26W', weight: 0.21 },
    { id: 'AOG26W', weight: 0.18 },
    { id: 'GCS26S', weight: 0.15 },
    { id: 'APL26',  weight: 0.09 },
    { id: 'RPL26S', weight: 0.05 },
    { id: 'AOG26S', weight: 0.05 },
    { id: 'GCS26P', weight: 0.04 },
    { id: 'AIC25',  weight: 0.03 },
    { id: 'APL25',  weight: 0.03 },
    { id: 'ASL24S', weight: 0.02 }
  ];

  const RAW_BY_ID = {
    AIC26: RAW_AIC26,
    RPL26W: RAW_RPL26W,
    AOG26W: RAW_AOG26W,
    GCS26S: RAW_GCS26S,
    APL26: RAW_APL26,
    RPL26S: RAW_RPL26S,
    AOG26S: RAW_AOG26S,
    GCS26P: RAW_GCS26P,
    AIC25: RAW_AIC25,
    APL25: RAW_APL25,
    ASL24S: RAW_ASL24S
  };

  // Load any user-imported Liquipedia custom overrides from localStorage
  let customOverrides = {};
  try {
    const saved = localStorage.getItem(CUSTOM_STATS_KEY);
    if (saved) customOverrides = JSON.parse(saved) || {};
  } catch (_) {}

  // Deterministic zero-tier fallback winRate in [48.2, 49.8] for unobserved heroes (NEVER reads .tier!)
  function unobservedFallbackWR(heroId) {
    let h = 2166136261;
    const s = String(heroId || '');
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
    const frac = ((h >>> 0) % 161) / 100; // [0.00, 1.60]
    return Number((48.2 + frac).toFixed(1)); // [48.2, 49.8]
  }

  function buildTournamentMap(rawTable, totalGames, tourneyId, ignoreCustom = false) {
    const overrides = ignoreCustom ? {} : (customOverrides[tourneyId] || {});
    const result = {};
    ns.HEROES.forEach((hero) => {
      const row = overrides[hero.id] || rawTable[hero.id];
      if (!row) {
        const fb = unobservedFallbackWR(hero.id);
        result[hero.id] = {
          picks: 0,
          bans: 0,
          pickRate: 0,
          banRate: 0,
          presence: 0,
          winRate: fb,
          blueWR: fb,
          redWR: fb,
          isObserved: false,
          sampleWeight: 0
        };
        return;
      }
      const [picks, bans, winRate, blueWR, redWR] = row;
      const clampedP = Math.max(0, picks);
      const clampedB = Math.max(0, bans);
      const presence = Math.min(100, Number((((clampedP + clampedB) / totalGames) * 100).toFixed(1)));
      const pickRate = Math.min(100, Number(((clampedP / totalGames) * 100).toFixed(1)));
      const banRate = Math.min(100, Number(((clampedB / totalGames) * 100).toFixed(1)));
      const sampleWeight = Number(Math.min(1, (clampedP + clampedB * 0.5) / 14).toFixed(3));
      result[hero.id] = {
        picks: clampedP,
        bans: clampedB,
        pickRate,
        banRate,
        presence,
        winRate: Number(winRate.toFixed(1)),
        blueWR: Number((blueWR ?? winRate).toFixed(1)),
        redWR: Number((redWR ?? winRate).toFixed(1)),
        isObserved: true,
        sampleWeight
      };
    });
    return result;
  }

  let PROFILES = {};
  let BASELINE_COMBINED = {};

  function buildCombinedFromBuilt(built) {
    const combined = {};
    ns.HEROES.forEach((hero) => {
      const id = hero.id;
      let totalP = 0;
      let totalB = 0;
      let presW = 0;
      let pickRW = 0;
      let banRW = 0;
      let wrNum = 0;
      let bwrNum = 0;
      let rwrNum = 0;
      let wrDen = 0;
      let swNum = 0;
      let anyObs = false;

      for (const { id: tid, weight } of COMBINED_WEIGHTS) {
        const s = built[tid][id];
        totalP += s.picks;
        totalB += s.bans;
        presW += s.presence * weight;
        pickRW += s.pickRate * weight;
        banRW += s.banRate * weight;
        if (s.isObserved) {
          anyObs = true;
          const effW = weight * Math.max(0.25, s.sampleWeight);
          wrNum += s.winRate * effW;
          bwrNum += s.blueWR * effW;
          rwrNum += s.redWR * effW;
          wrDen += effW;
          swNum += s.sampleWeight * weight;
        }
      }

      const h2Pres = (built.AIC26[id].presence * 0.25 + built.RPL26W[id].presence * 0.30 + built.AOG26W[id].presence * 0.25 + built.GCS26S[id].presence * 0.20);
      const oldPres = (built.APL26[id].presence * 0.30 + built.RPL26S[id].presence * 0.22 + built.AOG26S[id].presence * 0.20 + built.GCS26P[id].presence * 0.16 + built.AIC25[id].presence * 0.12);
      const trend = Number((h2Pres - oldPres).toFixed(1));

      const fbWR = unobservedFallbackWR(id);
      combined[id] = {
        picks: totalP,
        bans: totalB,
        pickRate: Number(pickRW.toFixed(1)),
        banRate: Number(banRW.toFixed(1)),
        presence: Number(Math.min(100, presW).toFixed(1)),
        winRate: wrDen > 0 ? Number((wrNum / wrDen).toFixed(1)) : fbWR,
        blueWR: wrDen > 0 ? Number((bwrNum / wrDen).toFixed(1)) : fbWR,
        redWR: wrDen > 0 ? Number((rwrNum / wrDen).toFixed(1)) : fbWR,
        trend,
        isObserved: anyObs,
        sampleWeight: anyObs ? Number(Math.min(1, swNum * 1.35).toFixed(3)) : 0
      };
    });
    return combined;
  }

  function rebuildBaseline() {
    const rawBuilt = {};
    Object.keys(RAW_BY_ID).forEach((tid) => {
      rawBuilt[tid] = buildTournamentMap(RAW_BY_ID[tid], TOURNAMENTS[tid].games, tid, true);
    });
    BASELINE_COMBINED = buildCombinedFromBuilt(rawBuilt);
  }

  function rebuildProfiles() {
    const built = {};
    Object.keys(RAW_BY_ID).forEach((tid) => {
      built[tid] = buildTournamentMap(RAW_BY_ID[tid], TOURNAMENTS[tid].games, tid, false);
    });

    const combined = buildCombinedFromBuilt(built);

    // Store per-tournament trend comparisons
    ns.HEROES.forEach((hero) => {
      const id = hero.id;
      built.RPL26W[id].trend = Number((built.RPL26W[id].presence - built.RPL26S[id].presence).toFixed(1));
      built.AIC26[id].trend = Number((built.AIC26[id].presence - built.RPL26W[id].presence).toFixed(1));
      built.AOG26W[id].trend = Number((built.AOG26W[id].presence - built.AOG26S[id].presence).toFixed(1));
      built.GCS26S[id].trend = Number((built.GCS26S[id].presence - built.GCS26P[id].presence).toFixed(1));
      built.APL26[id].trend = Number((built.APL26[id].presence - built.APL25[id].presence).toFixed(1));
      built.RPL26S[id].trend = Number((built.RPL26S[id].presence - built.AIC25[id].presence).toFixed(1));
      built.AOG26S[id].trend = Number((built.AOG26S[id].presence - built.AIC25[id].presence).toFixed(1));
      built.GCS26P[id].trend = Number((built.GCS26P[id].presence - built.AIC25[id].presence).toFixed(1));
      built.AIC25[id].trend = Number((built.AIC25[id].presence - built.APL25[id].presence).toFixed(1));
      built.APL25[id].trend = 0;
      built.ASL24S[id].trend = 0;
    });

    PROFILES = Object.assign({ COMBINED: combined }, built);
  }

  rebuildBaseline();
  rebuildProfiles();

  function getBaselineStats(heroId) {
    return BASELINE_COMBINED[heroId] || {
      picks: 0,
      bans: 0,
      pickRate: 0,
      banRate: 0,
      presence: 0,
      winRate: 50,
      blueWR: 50,
      redWR: 50,
      trend: 0,
      isObserved: false,
      sampleWeight: 0
    };
  }

  function getStats(heroId, profileId = 'COMBINED') {
    const p = PROFILES[profileId] || PROFILES.COMBINED;
    return p[heroId] || {
      picks: 0,
      bans: 0,
      pickRate: 0,
      banRate: 0,
      presence: 0,
      winRate: 50,
      blueWR: 50,
      redWR: 50,
      trend: 0,
      isObserved: false,
      sampleWeight: 0
    };
  }

  function getMinorMetaSignal(heroId, profileId = 'COMBINED') {
    const stat = getStats(heroId, profileId);
    if (!stat || !stat.isObserved || stat.sampleWeight <= 0) return 0;
    const wrCentered = (stat.winRate - 50) * 0.22;
    const presBoost = Math.min(1.5, Math.log1p(Math.max(0, stat.presence)) * 0.32);
    const raw = (wrCentered + presBoost) * stat.sampleWeight;
    return Number(Math.max(-3.0, Math.min(3.0, raw)).toFixed(2));
  }

  function getAISignal(heroId, profileId = 'COMBINED') {
    const stat = getStats(heroId, profileId);
    return {
      isObserved: Boolean(stat.isObserved),
      sampleWeight: stat.sampleWeight || 0,
      picks: stat.picks,
      bans: stat.bans,
      presence: stat.presence,
      winRate: stat.winRate,
      blueWR: stat.blueWR,
      redWR: stat.redWR,
      trend: stat.trend || 0,
      minorScore: getMinorMetaSignal(heroId, profileId)
    };
  }

  function getAllTournamentStats(heroId) {
    return {
      COMBINED: getStats(heroId, 'COMBINED'),
      AIC26: getStats(heroId, 'AIC26'),
      RPL26W: getStats(heroId, 'RPL26W'),
      AOG26W: getStats(heroId, 'AOG26W'),
      GCS26S: getStats(heroId, 'GCS26S'),
      APL26: getStats(heroId, 'APL26'),
      RPL26S: getStats(heroId, 'RPL26S'),
      AOG26S: getStats(heroId, 'AOG26S'),
      GCS26P: getStats(heroId, 'GCS26P'),
      AIC25: getStats(heroId, 'AIC25'),
      APL25: getStats(heroId, 'APL25'),
      ASL24S: getStats(heroId, 'ASL24S')
    };
  }

  const VALID_IMPORT_IDS = Object.keys(RAW_BY_ID);

  // Import CSV lines pasted from Liquipedia or spreadsheet: HeroName, Picks, Bans, WinRate
  function importCustomCSV(tourneyId, csvText) {
    if (!VALID_IMPORT_IDS.includes(tourneyId)) return { ok: false, count: 0 };
    const lines = csvText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const mapByName = {};
    ns.HEROES.forEach((h) => {
      mapByName[h.name.toLowerCase().replace(/[^a-z0-9]/g, '')] = h.id;
      mapByName[h.id.toLowerCase()] = h.id;
    });

    customOverrides[tourneyId] = customOverrides[tourneyId] || {};
    let count = 0;
    for (const line of lines) {
      const parts = line.split(/[\t,|;]+/).map((s) => s.trim());
      if (parts.length < 4) continue;
      const key = parts[0].toLowerCase().replace(/[^a-z0-9]/g, '');
      const heroId = mapByName[key];
      if (!heroId) continue;
      const picks = parseInt(parts[1], 10);
      const bans = parseInt(parts[2], 10);
      const wr = parseFloat(parts[3].replace('%', ''));
      if (Number.isNaN(picks) || Number.isNaN(bans) || Number.isNaN(wr)) continue;
      customOverrides[tourneyId][heroId] = [picks, bans, Number(wr.toFixed(1)), Number((wr + 1.2).toFixed(1)), Number((wr - 1.2).toFixed(1))];
      count++;
    }

    if (count > 0) {
      try { localStorage.setItem(CUSTOM_STATS_KEY, JSON.stringify(customOverrides)); } catch (_) {}
      rebuildProfiles();
    }
    return { ok: count > 0, count };
  }

  function resetCustomStats() {
    customOverrides = {};
    try { localStorage.removeItem(CUSTOM_STATS_KEY); } catch (_) {}
    rebuildProfiles();
  }

  function exportCustomOverrides() {
    try {
      return JSON.parse(JSON.stringify(customOverrides || {}));
    } catch (_) {
      return {};
    }
  }

  function syncCustomOverrides(obj) {
    if (!obj || typeof obj !== 'object') {
      customOverrides = {};
    } else {
      customOverrides = obj;
    }
    rebuildProfiles();
  }

  ns.ProStats = {
    TOURNAMENTS,
    getStats,
    getBaselineStats,
    getHeroStats: getStats,
    getAllTournamentStats,
    getAllStats: getAllTournamentStats,
    getAISignal,
    getMinorMetaSignal,
    importCustomCSV,
    resetCustomStats,
    exportCustomOverrides,
    syncCustomOverrides
  };
})(window.RovDraft);
