// RoV Draft Pro — 5v5 Player Scouting & Hero Pool Choke + Bo5/Bo7 Series Cross-Game Planner
// Upgrades Stockfish from single-game drafting to World-Championship Bo5/Bo7 Head Coach IQ:
//   1. 5v5 Player Hero Pool Scouting (Signature / Comfort / Avoid / Playstyle per lane DSL/JGL/MID/ADL/SUP)
//      + Target Ban & Global BP Pool Choke Detection (bans out enemy players with <=3 playable heroes left!)
//      + Export/Import JSON & 1-Click Pro Archetype Squad Presets (strictly Blue Side / Red Side, ZERO .tier reads!)
//   2. Bo5 / Bo7 Series Planner:
//      - Series Resource Conservation (Games 1-2 save niche pocket counters vs Games 4-6 ALL-IN)
//      - Next-Game Side Selector (Blue Side First-Pick B1 vs Red Side Last-Counter R5 based on remaining Global BP pools)
//      - Game 7 Blind-Reset Ultimate Pocket Comp Prep

window.RovDraft = window.RovDraft || {};

(function (ns) {
  const STORAGE_KEY = 'rov_draft_pro_scouting_series_v1';
  const LANES = ['DSL', 'JGL', 'MID', 'ADL', 'SUP'];

  const PRO_SQUAD_PRESETS = {
    rpl_tempo: {
      id: 'rpl_tempo',
      name: '🏆 RPL Tempo & Eland\'orr Flex Squad',
      desc: 'สไตล์เร่งปิดเกม 10–13 นาที เด่น Eland\'orr Flex + Billow/Marja + Dolia/Rouie',
      players: {
        DSL: { name: 'Tempo DSL', signatures: ['marja', 'biron', 'ryoma'], comfort: ['florentino', 'omen', 'yena', 'tachi'], avoid: ['taara'], playstyle: 'aggressive' },
        JGL: { name: 'Tempo JGL', signatures: ['billow', 'elandorr', 'tamyn'], comfort: ['tachi', 'sinestrea', 'edras', 'aoi'], avoid: ['yan'], playstyle: 'aggressive' },
        MID: { name: 'Tempo MID', signatures: ['liliana', 'lorion', 'iggy'], comfort: ['zata', 'rouie', 'annette', 'krixi'], avoid: ['aleister'], playstyle: 'aggressive' },
        ADL: { name: 'Tempo ADL', signatures: ['elandorr', 'capheny', 'stuart'], comfort: ['hayate', 'violet', 'valhein', 'fennik'], avoid: ['yorn'], playstyle: 'aggressive' },
        SUP: { name: 'Tempo SUP', signatures: ['dolia', 'ybneth', 'mina'], comfort: ['thane', 'rouie', 'enzo', 'toro'], avoid: ['alice'], playstyle: 'aggressive' }
      }
    },
    rpl_control: {
      id: 'rpl_control',
      name: '🛡️ RPL Control Teamfight Squad',
      desc: 'สไตล์คุมจังหวะทีมไฟต์ 5v5 แน่นๆ ปั้นแครี่เลทเกมและตัวเปิดไฟต์ระดับท็อป',
      players: {
        DSL: { name: 'Control DSL', signatures: ['florentino', 'omen', 'maloch'], comfort: ['biron', 'marja', 'skud', 'riktor'], avoid: ['zuka'], playstyle: 'balanced' },
        JGL: { name: 'Control JGL', signatures: ['tachi', 'zephys', 'sinestrea'], comfort: ['billow', 'taara', 'nakroth', 'keera'], avoid: ['kaine'], playstyle: 'balanced' },
        MID: { name: 'Control MID', signatures: ['lorion', 'dirak', 'iggy'], comfort: ['liliana', 'yue', 'krixi', 'evita'], avoid: ['paine'], playstyle: 'scaling' },
        ADL: { name: 'Control ADL', signatures: ['hayate', 'capheny', 'flowborn'], comfort: ['violet', 'wisp', 'elsu', 'stuart'], avoid: ['valhein'], playstyle: 'scaling' },
        SUP: { name: 'Control SUP', signatures: ['thane', 'toro', 'teemee'], comfort: ['ybneth', 'lumburr', 'baldum', 'zip'], avoid: ['grakk'], playstyle: 'peel' }
      }
    },
    gcs_macro: {
      id: 'gcs_macro',
      name: '🗺️ GCS Split-Macro & Utility-MID Squad',
      desc: 'สไตล์โยกแมพ 4-1, Rouie/Annette MID + โรมแทงก์ค้ำ + Violet/Eland\'orr ป่า',
      players: {
        DSL: { name: 'Macro DSL', signatures: ['omen', 'marja', 'toro'], comfort: ['florentino', 'edras', 'murad', 'taara'], avoid: ['allain'], playstyle: 'macro' },
        JGL: { name: 'Macro JGL', signatures: ['elandorr', 'violet', 'nakroth'], comfort: ['marja', 'fennik', 'billow', 'aoi'], avoid: ['butterfly'], playstyle: 'macro' },
        MID: { name: 'Macro MID', signatures: ['rouie', 'annette', 'iggy'], comfort: ['gildur', 'heino', 'liliana', 'elsu'], avoid: ['veera'], playstyle: 'macro' },
        ADL: { name: 'Macro ADL', signatures: ['elsu', 'hayate', 'wisp'], comfort: ['flowborn', 'capheny', 'fennik', 'violet'], avoid: ['telannas'], playstyle: 'macro' },
        SUP: { name: 'Macro SUP', signatures: ['tachi', 'maloch', 'ybneth'], comfort: ['taara', 'zip', 'teemee', 'baldum'], avoid: ['helen'], playstyle: 'macro' }
      }
    },
    aog_skirmish: {
      id: 'aog_skirmish',
      name: '⚔️ AOG Fast-Invade & Skirmish Dive Squad',
      desc: 'สไตล์บุกป่าเดือดตั้งแต่เลเวล 1–4 ตัวล้วงเบิร์สต์ไว ชอบปะทะกลางแม่น้ำ',
      players: {
        DSL: { name: 'Skirmish DSL', signatures: ['yena', 'qi', 'ryoma'], comfort: ['florentino', 'biron', 'riktor', 'tamyn'], avoid: ['kilgroth'], playstyle: 'aggressive' },
        JGL: { name: 'Skirmish JGL', signatures: ['aoi', 'keera', 'billow'], comfort: ['nakroth', 'tamyn', 'sinestrea', 'paine'], avoid: ['rourke'], playstyle: 'aggressive' },
        MID: { name: 'Skirmish MID', signatures: ['zata', 'raz', 'tulen'], comfort: ['lorion', 'liliana', 'evita', 'krixi'], avoid: ['kahlii'], playstyle: 'aggressive' },
        ADL: { name: 'Skirmish ADL', signatures: ['valhein', 'stuart', 'elandorr'], comfort: ['violet', 'hayate', 'fennik', 'capheny'], avoid: ['yorn'], playstyle: 'aggressive' },
        SUP: { name: 'Skirmish SUP', signatures: ['krizzix', 'enzo', 'riktor'], comfort: ['baldum', 'ybneth', 'dolia', 'dyadia'], avoid: ['alice'], playstyle: 'aggressive' }
      }
    }
  };

  function makeEmptyRoster(sideLabel) {
    const players = {};
    LANES.forEach((ln) => {
      players[ln] = { name: `${sideLabel} ${ln}`, signatures: [], comfort: [], avoid: [], playstyle: 'balanced' };
    });
    return players;
  }

  let state = {
    enabled: false,
    bluePreset: '',
    redPreset: '',
    rosters: {
      blue: makeEmptyRoster('Blue'),
      red: makeEmptyRoster('Red')
    }
  };

  function normalizeHeroList(list, maxLen = 6) {
    if (!Array.isArray(list)) return [];
    const seen = new Set();
    const out = [];
    for (let i = 0; i < list.length && out.length < maxLen; i++) {
      const id = String(list[i] || '').trim().toLowerCase();
      if (!id || seen.has(id)) continue;
      if (ns.HERO_MAP && !Object.prototype.hasOwnProperty.call(ns.HERO_MAP, id)) continue;
      seen.add(id);
      out.push(id);
    }
    return out;
  }

  function sanitizeRoster(raw, fallbackLabel) {
    const clean = makeEmptyRoster(fallbackLabel);
    if (!raw || typeof raw !== 'object') return clean;
    LANES.forEach((ln) => {
      const p = raw[ln];
      if (!p || typeof p !== 'object') return;
      clean[ln] = {
        name: String(p.name || `${fallbackLabel} ${ln}`).trim().slice(0, 28) || `${fallbackLabel} ${ln}`,
        signatures: normalizeHeroList(p.signatures, 4),
        comfort: normalizeHeroList(p.comfort, 8),
        avoid: normalizeHeroList(p.avoid, 5),
        playstyle: ['balanced', 'aggressive', 'scaling', 'macro', 'peel'].includes(p.playstyle) ? p.playstyle : 'balanced'
      };
    });
    return clean;
  }

  function loadState() {
    if (typeof localStorage === 'undefined') return;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        state.enabled = Boolean(parsed.enabled);
        state.bluePreset = typeof parsed.bluePreset === 'string' ? parsed.bluePreset : '';
        state.redPreset = typeof parsed.redPreset === 'string' ? parsed.redPreset : '';
        state.rosters = {
          blue: sanitizeRoster(parsed.rosters && parsed.rosters.blue, 'Blue'),
          red: sanitizeRoster(parsed.rosters && parsed.rosters.red, 'Red')
        };
      }
    } catch (_) {}
  }

  function saveState() {
    if (typeof localStorage === 'undefined') return;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (_) {}
  }

  loadState();

  function getState() {
    return {
      enabled: Boolean(state.enabled),
      bluePreset: state.bluePreset,
      redPreset: state.redPreset,
      rosters: {
        blue: sanitizeRoster(state.rosters.blue, 'Blue'),
        red: sanitizeRoster(state.rosters.red, 'Red')
      }
    };
  }

  function syncFromSnapshot(snap) {
    if (!snap || typeof snap !== 'object') return false;
    state = {
      enabled: Boolean(snap.enabled),
      bluePreset: typeof snap.bluePreset === 'string' ? snap.bluePreset : '',
      redPreset: typeof snap.redPreset === 'string' ? snap.redPreset : '',
      rosters: {
        blue: sanitizeRoster(snap.rosters && snap.rosters.blue, 'Blue'),
        red: sanitizeRoster(snap.rosters && snap.rosters.red, 'Red')
      }
    };
    return true;
  }

  function setEnabled(flag) {
    state.enabled = Boolean(flag);
    saveState();
    return getState();
  }

  function applyPreset(side, presetId) {
    if (side !== 'blue' && side !== 'red') return { ok: false, error: 'Invalid side' };
    const preset = PRO_SQUAD_PRESETS[presetId];
    if (!preset) return { ok: false, error: 'Preset not found' };
    state.rosters[side] = sanitizeRoster(preset.players, side === 'blue' ? 'Blue' : 'Red');
    if (side === 'blue') state.bluePreset = presetId;
    else state.redPreset = presetId;
    state.enabled = true;
    saveState();
    return { ok: true, state: getState() };
  }

  function updatePlayer(side, lane, patch) {
    if ((side !== 'blue' && side !== 'red') || !LANES.includes(lane) || !patch) return { ok: false };
    const cur = state.rosters[side][lane] || { name: `${side} ${lane}`, signatures: [], comfort: [], avoid: [], playstyle: 'balanced' };
    const parseCSV = (v, maxLen) => Array.isArray(v) ? normalizeHeroList(v, maxLen) : normalizeHeroList(String(v || '').split(/[,\s]+/), maxLen);
    state.rosters[side][lane] = {
      name: typeof patch.name === 'string' ? patch.name.trim().slice(0, 28) || cur.name : cur.name,
      signatures: patch.signatures !== undefined ? parseCSV(patch.signatures, 4) : cur.signatures,
      comfort: patch.comfort !== undefined ? parseCSV(patch.comfort, 8) : cur.comfort,
      avoid: patch.avoid !== undefined ? parseCSV(patch.avoid, 5) : cur.avoid,
      playstyle: ['balanced', 'aggressive', 'scaling', 'macro', 'peel'].includes(patch.playstyle) ? patch.playstyle : cur.playstyle
    };
    saveState();
    return { ok: true, state: getState() };
  }

  function resetScouting() {
    state = {
      enabled: false,
      bluePreset: '',
      redPreset: '',
      rosters: {
        blue: makeEmptyRoster('Blue'),
        red: makeEmptyRoster('Red')
      }
    };
    saveState();
    return getState();
  }

  function exportJSON() {
    return JSON.stringify(getState(), null, 2);
  }

  function importJSON(raw) {
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!parsed || typeof parsed !== 'object' || !parsed.rosters) {
      throw new Error('ไฟล์โปรไฟล์ Scouting JSON ไม่ถูกต้อง');
    }
    syncFromSnapshot(parsed);
    saveState();
    return getState();
  }

  // ==================== 1. SCOUTING TARGET-BAN & POOL CHOKE ENGINE ====================
  function getRemainingPlayerPool(side, lane, unavailableSet) {
    const p = state.rosters[side] && state.rosters[side][lane];
    if (!p) return { name: lane, remSig: [], remComf: [], totalPlayable: 99, defined: false };
    const totalDefined = p.signatures.length + p.comfort.length;
    if (totalDefined === 0) return { name: p.name, remSig: [], remComf: [], totalPlayable: 99, defined: false };
    const remSig = p.signatures.filter((id) => !unavailableSet.has(id));
    const remComf = p.comfort.filter((id) => !unavailableSet.has(id) && !remSig.includes(id));
    return {
      name: p.name,
      remSig,
      remComf,
      totalPlayable: remSig.length + remComf.length,
      defined: true
    };
  }

  // Computes Scouting bonus for Stockfish move ordering & board evaluation:
  //   - Pick: prefers our open-lane player's Signatures (+7.5) & Comfort (+3.8), avoids Weak heroes (-12.5)
  //   - Ban:  Target Bans enemy open-lane Signatures (+8.5) AND unleashes POOL CHOKE (+11..+16) when enemy lane player has <=3 playable heroes left!
  function computeScoutingMoveBonus(heroId, side, isBan, openLanesSet, unavailableForTargetSet) {
    if (!state.enabled || !heroId) return { bonus: 0, reason: '' };
    const targetSide = isBan ? (side === 'blue' ? 'red' : 'blue') : side;
    const h = ns.HERO_MAP && ns.HERO_MAP[heroId];
    if (!h) return { bonus: 0, reason: '' };
    const hLanes = Array.isArray(h.lanes) ? h.lanes : [];
    const targetLanes = openLanesSet && openLanesSet.size > 0
      ? hLanes.filter((ln) => openLanesSet.has(ln))
      : hLanes;
    if (!targetLanes.length) return { bonus: 0, reason: '' };

    let bestBonus = 0;
    let bestReason = '';

    for (let i = 0; i < targetLanes.length; i++) {
      const ln = targetLanes[i];
      const p = state.rosters[targetSide] && state.rosters[targetSide][ln];
      if (!p) continue;

      if (isBan) {
        const pool = getRemainingPlayerPool(targetSide, ln, unavailableForTargetSet || new Set());
        const isSig = p.signatures.includes(heroId);
        const isComf = p.comfort.includes(heroId);
        if (!isSig && !isComf) continue;

        let b = isSig ? 8.8 : 4.2;
        let reason = isSig ? `🎯 Target Ban ตัดซิกเนเจอร์ ${p.name} (${ln})` : `🎯 ตัดพูลถนัด ${p.name} (${ln})`;

        // POOL CHOKE AMPLIFICATION (Games 3-6 Global BP or narrow player pool!)
        if (pool.defined && pool.totalPlayable <= 2) {
          b += isSig ? 9.5 : 8.0;
          reason = `💀 Pool Choke! บีบพูล ${p.name} (${ln}) เหลือตัวถนัดแค่ ${pool.totalPlayable} ตัว!`;
        } else if (pool.defined && pool.totalPlayable === 3) {
          b += isSig ? 5.5 : 4.2;
          reason = `🗜️ Pool Choke ${p.name} (${ln}) เหลือตัวถนัด 3 ตัว`;
        }
        if (b > bestBonus) { bestBonus = b; bestReason = reason; }
      } else {
        if (p.avoid.includes(heroId)) {
          if (bestBonus === 0 || -12.5 < bestBonus) {
            bestBonus = -12.5;
            bestReason = `⚠️ ${p.name} (${ln}) ไม่ถนัดตัวนี้`;
          }
        } else if (p.signatures.includes(heroId)) {
          if (7.8 > bestBonus) {
            bestBonus = 7.8;
            bestReason = `⭐ Signature Pick เข้ามือ ${p.name} (${ln})`;
          }
        } else if (p.comfort.includes(heroId)) {
          if (3.8 > bestBonus) {
            bestBonus = 3.8;
            bestReason = `✅ Comfort Pool ของ ${p.name} (${ln})`;
          }
        }
      }
    }
    return { bonus: Number(bestBonus.toFixed(2)), reason: bestReason };
  }

  function analyzePoolChokeOpportunities(engine) {
    if (!state.enabled || !engine || !engine.currentGame) return [];
    const g = engine.currentGame;
    const banned = new Set([...(g.bans.blue || []), ...(g.bans.red || [])].filter(Boolean));
    const picked = new Set([...(g.picks.blue || []), ...(g.picks.red || [])].filter(Boolean));
    const gu = engine.getGlobalUsedBySide ? engine.getGlobalUsedBySide() : { blue: new Set(), red: new Set() };

    const alerts = [];
    ['blue', 'red'].forEach((side) => {
      const sideLabel = side === 'blue' ? 'Blue Side' : 'Red Side';
      const picks = (g.picks[side] || []).filter(Boolean);
      const cov = ns.Stockfish ? ns.Stockfish.solveOptimalLanes(picks.map((id) => ns.HERO_MAP[id]).filter(Boolean)) : { missing: LANES };
      const openLanes = cov.feasibleMissingLanes || cov.missing || [];
      const unavail = new Set([...banned, ...picked, ...(gu[side] || [])]);

      openLanes.forEach((ln) => {
        const pool = getRemainingPlayerPool(side, ln, unavail);
        if (!pool.defined) return;
        if (pool.totalPlayable <= 3) {
          alerts.push({
            side,
            sideLabel,
            lane: ln,
            playerName: pool.name,
            remainingCount: pool.totalPlayable,
            severity: pool.totalPlayable <= 2 ? 'CRITICAL' : 'HIGH',
            targets: [...pool.remSig, ...pool.remComf].slice(0, 3)
          });
        }
      });
    });
    return alerts.sort((a, b) => a.remainingCount - b.remainingCount);
  }

  // ==================== 2. SERIES Bo5 / Bo7 CROSS-GAME PLANNER ====================
  const B1_POWER_ANCHORS = ['rouie', 'dolia', 'marja', 'elandorr', 'tamyn', 'ybneth', 'billow', 'astrid', 'sinestrea', 'annette', 'lorion', 'florentino'];
  const R5_COUNTER_SNIPERS = ['hayate', 'florentino', 'stuart', 'chaugnar', 'omen', 'mina', 'baldum', 'zip', 'lauriel', 'elsu', 'valhein', 'tachi'];

  // Series Resource Planner: calculates whether to conserve high-leverage pocket counters in Games 1-2
  // vs going 100% ALL-IN on elimination/match-point games (G4-G6)!
  function computeSeriesResourceDelta(heroId, side, engine, myIds, enemyIds) {
    if (!engine || !engine.globalBP || (engine.isGame7Reset && engine.isGame7Reset())) return 0;
    const gi = Number(engine.currentGameIndex) || 0;
    const totalGames = Array.isArray(engine.games) ? engine.games.length : 1;
    const lastBpGame = engine.seriesFormat === 'BO7' ? 5 : (totalGames - 1);
    const gamesLeft = Math.max(0, lastBpGame - gi);
    if (gamesLeft < 2) return 0; // Match-point / late series -> ALL-IN, zero holdback!

    // Early series (G1-G2): conserve high-leverage niche counter-snipers unless enemy actually triggered their counter target!
    if (R5_COUNTER_SNIPERS.includes(heroId) && ns.CombatSim && enemyIds.length >= 1) {
      const maxDuel = Math.max(0, ...enemyIds.map((eid) => ns.CombatSim.computeFirstPrinciplesDuel(heroId, eid)));
      if (maxDuel < 6.5) {
        // Enemy doesn't require this specific pocket counter yet -> conserve it for Games 3-5!
        return -2.4;
      }
    }
    return 0;
  }

  // Next-Game Side Selector: analyzes remaining Global BP pools of BOTH sides after current game
  // and recommends Blue Side (First Pick B1) vs Red Side (Last Counter R5)!
  function recommendNextGameSide(engine) {
    if (!engine) return null;
    const gu = engine.getGlobalUsedBySide ? engine.getGlobalUsedBySide() : { blue: new Set(), red: new Set() };
    const g = engine.currentGame;
    // Include current game's picks as spent for NEXT game planning!
    const nextBlueUsed = new Set([...gu.blue, ...((g && g.picks && g.picks.blue) || []).filter(Boolean)]);
    const nextRedUsed = new Set([...gu.red, ...((g && g.picks && g.picks.red) || []).filter(Boolean)]);

    const isNextGame7 = engine.seriesFormat === 'BO7' && (Number(engine.currentGameIndex) + 1) >= 6;
    if (isNextGame7) {
      return {
        isGame7Next: true,
        recommendedForBlue: 'BLUE',
        recommendedForRed: 'RED',
        blueAnchorsLeft: B1_POWER_ANCHORS.length,
        redAnchorsLeft: B1_POWER_ANCHORS.length,
        blueCountersLeft: R5_COUNTER_SNIPERS.length,
        redCountersLeft: R5_COUNTER_SNIPERS.length,
        headline: '🏆 เกมหน้าคือ GAME 7 BLIND-RESET (ปลดล็อกฮีโร่ครบ 129 ตัว!)',
        blueAdvice: 'เกม 7 ปลดล็อกทุกตัว — Blue Side ได้เปรียบ First Pick หยิบคอมโบซิกเนเจอร์สุดโหดก่อน (Rouie/Dolia/Marja/Eland\'orr)',
        redAdvice: 'Red Side ได้เปรียบ Last Pick R5 สวนปิดกล่อง — เตรียมแผนรับมือคอมพ์สุดแกร่งของ Blue Side ให้พร้อม!'
      };
    }

    const bAnchors = B1_POWER_ANCHORS.filter((id) => !nextBlueUsed.has(id));
    const rAnchors = B1_POWER_ANCHORS.filter((id) => !nextRedUsed.has(id));
    const bCounters = R5_COUNTER_SNIPERS.filter((id) => !nextBlueUsed.has(id));
    const rCounters = R5_COUNTER_SNIPERS.filter((id) => !nextRedUsed.has(id));

    // If a team still has >= 5 elite B1 anchors left while opponent burned many -> BLUE SIDE (First Pick B1) dominates!
    // If top B1 anchors are depleted (<= 4 left) while R5 counter-snipers remain rich (>= 6) -> RED SIDE (Last Counter R5) dominates!
    function decideFor(anchorsLeft, countersLeft, oppAnchorsLeft) {
      const blueScore = anchorsLeft.length * 1.45 + Math.max(0, anchorsLeft.length - oppAnchorsLeft.length) * 0.8;
      const redScore = countersLeft.length * 1.15 + (anchorsLeft.length <= 4 ? 3.5 : 0);
      const prefer = blueScore >= redScore ? 'BLUE' : 'RED';
      const reason = prefer === 'BLUE'
        ? `เหลือตัวเปิด B1 ระดับท็อปถึง ${anchorsLeft.length} ตัว (${anchorsLeft.slice(0, 3).map((id) => ns.HERO_MAP[id]?.name || id).join(', ')}) — เลือก Blue Side คุม First Pick ชิงตัวแกนก่อนได้เปรียบกว่า!`
        : `ตัวเปิด B1 เหลือน้อย (${anchorsLeft.length} ตัว) แต่ยังมีตัวแก้ทาง R5 เหลือ ${countersLeft.length} ตัว (${countersLeft.slice(0, 3).map((id) => ns.HERO_MAP[id]?.name || id).join(', ')}) — เลือก Red Side ถือ R5 สวนปิดเกมคุ้มกว่า!`;
      return { prefer, blueScore: Number(blueScore.toFixed(1)), redScore: Number(redScore.toFixed(1)), reason };
    }

    const blueDec = decideFor(bAnchors, bCounters, rAnchors);
    const redDec = decideFor(rAnchors, rCounters, bAnchors);

    return {
      isGame7Next: false,
      nextGameNumber: (Number(engine.currentGameIndex) || 0) + 2,
      blueAnchorsLeft: bAnchors.length,
      redAnchorsLeft: rAnchors.length,
      blueCountersLeft: bCounters.length,
      redCountersLeft: rCounters.length,
      blueAdvice: `Blue Side → แนะนำเลือก ${blueDec.prefer === 'BLUE' ? '🔵 Blue Side (First Pick)' : '🔴 Red Side (Last Counter R5)'}: ${blueDec.reason}`,
      redAdvice: `Red Side → แนะนำเลือก ${redDec.prefer === 'BLUE' ? '🔵 Blue Side (First Pick)' : '🔴 Red Side (Last Counter R5)'}: ${redDec.reason}`,
      bluePrefer: blueDec.prefer,
      redPrefer: redDec.prefer
    };
  }

  // Game 7 Blind-Reset Ultimate Pocket Comp Prep:
  // Synthesizes the highest-power 5-lane blind-reset lineup for Blue Side & Red Side (honoring Scouting Signatures if enabled!)
  function buildGame7PocketPlan() {
    const defaultBlue = ['marja', 'billow', 'lorion', 'elandorr', 'dolia'];
    const defaultRed  = ['florentino', 'tachi', 'liliana', 'hayate', 'ybneth'];

    function pickBestForSide(side, fallback) {
      if (!state.enabled) return fallback;
      const used = new Set();
      const lineup = [];
      LANES.forEach((ln, idx) => {
        const p = state.rosters[side] && state.rosters[side][ln];
        let chosen = null;
        if (p) {
          const pool = [...p.signatures, ...p.comfort];
          for (let i = 0; i < pool.length; i++) {
            const id = pool[i];
            const h = ns.HERO_MAP && ns.HERO_MAP[id];
            if (h && !used.has(id) && h.lanes.includes(ln)) { chosen = id; break; }
          }
        }
        if (!chosen) chosen = !used.has(fallback[idx]) ? fallback[idx] : fallback.find((x) => !used.has(x)) || fallback[idx];
        used.add(chosen);
        lineup.push(chosen);
      });
      return lineup;
    }

    const blueComp = pickBestForSide('blue', defaultBlue);
    const redComp = pickBestForSide('red', defaultRed);
    const sim = ns.CombatSim ? ns.CombatSim.simulate5v5Matchup(blueComp, redComp) : { netBlue: 0 };
    return {
      blueComp: blueComp.map((id, i) => ({ lane: LANES[i], id, name: ns.HERO_MAP[id]?.name || id })),
      redComp: redComp.map((id, i) => ({ lane: LANES[i], id, name: ns.HERO_MAP[id]?.name || id })),
      simNetBlue: sim.netBlue || 0,
      note: state.enabled
        ? 'จัดจาก Signature Pool ของผู้เล่น 5v5 ที่ตั้งค่าไว้ (ปลดล็อกทุกตัวใน Game 7 Blind-Reset)'
        : 'จัดจากคอมพ์แชมป์โลก 2026 ที่ Synergy & 5v5 Physics แกร่งสุด (เปิด Scouting 5v5 เพื่อปรับตามผู้เล่นจริง!)'
    };
  }

  ns.ScoutingSeries = {
    LANES,
    PRO_SQUAD_PRESETS,
    getState,
    syncFromSnapshot,
    setEnabled,
    applyPreset,
    updatePlayer,
    resetScouting,
    exportJSON,
    importJSON,
    getRemainingPlayerPool,
    computeScoutingMoveBonus,
    analyzePoolChokeOpportunities,
    computeSeriesResourceDelta,
    recommendNextGameSide,
    buildGame7PocketPlan
  };
})(window.RovDraft);
