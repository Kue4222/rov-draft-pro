// RoV Draft Pro — Trainable Coach Knowledge & Scrim-Learning Engine ("สอน AI / ป้อนความรู้โค้ช")
// Allows coaches & players to override counters, add custom combos / avoid-pairs,
// and feed real pro/scrim draft history so the AI adapts to ANY patch or team style!
// Persists in localStorage + supports clean JSON Export/Import (100% file://-safe).

window.RovDraft = window.RovDraft || {};

(function (ns) {
  const STORAGE_KEY = 'rov_draft_pro_coach_brain_v1';
  let revision = 0;

  function createEmptyState() {
    return {
      version: 1,
      counters: [], // { id, hero, target, strength: 3|2|0, note }  (strength 0 = explicitly NOT a counter)
      pairs: [],    // { id, a, b, kind: 'combo'|'avoid', note }
      matches: []   // { id, ts, label, winner: 'blue'|'red', bluePicks:[], redPicks:[], blueBans:[], redBans:[] }
    };
  }

  let state = createEmptyState();
  let scrimStats = {
    totalMatches: 0,
    heroWins: {},
    heroGames: {},
    pairWins: {},
    pairGames: {},
    vsWins: {},
    vsGames: {}
  };

  function safeHeroId(id) {
    return (typeof id === 'string' && ns.HERO_MAP && Object.prototype.hasOwnProperty.call(ns.HERO_MAP, id)) ? id : null;
  }

  function pairKey(a, b) {
    return a < b ? `${a}|${b}` : `${b}|${a}`;
  }

  function vsKey(atk, vic) {
    return `${atk}>${vic}`;
  }

  function recomputeScrimStats() {
    const s = {
      totalMatches: state.matches.length,
      heroWins: {},
      heroGames: {},
      pairWins: {},
      pairGames: {},
      vsWins: {},
      vsGames: {}
    };

    for (let m = 0; m < state.matches.length; m++) {
      const match = state.matches[m];
      const winSide = match.winner === 'red' ? 'red' : 'blue';
      const winPicks = (winSide === 'blue' ? match.bluePicks : match.redPicks).filter(safeHeroId);
      const losePicks = (winSide === 'blue' ? match.redPicks : match.bluePicks).filter(safeHeroId);

      // Hero win/game counts
      winPicks.forEach((id) => {
        s.heroWins[id] = (s.heroWins[id] || 0) + 1;
        s.heroGames[id] = (s.heroGames[id] || 0) + 1;
      });
      losePicks.forEach((id) => {
        s.heroGames[id] = (s.heroGames[id] || 0) + 1;
      });

      // Co-pick synergy pairs (winning team vs losing team)
      for (let i = 0; i < winPicks.length; i++) {
        for (let j = i + 1; j < winPicks.length; j++) {
          const pk = pairKey(winPicks[i], winPicks[j]);
          s.pairWins[pk] = (s.pairWins[pk] || 0) + 1;
          s.pairGames[pk] = (s.pairGames[pk] || 0) + 1;
        }
      }
      for (let i = 0; i < losePicks.length; i++) {
        for (let j = i + 1; j < losePicks.length; j++) {
          const pk = pairKey(losePicks[i], losePicks[j]);
          s.pairGames[pk] = (s.pairGames[pk] || 0) + 1;
        }
      }

      // Cross-team matchup win/loss (winner hero > loser hero)
      for (let i = 0; i < winPicks.length; i++) {
        for (let j = 0; j < losePicks.length; j++) {
          const vk = vsKey(winPicks[i], losePicks[j]);
          s.vsWins[vk] = (s.vsWins[vk] || 0) + 1;
          s.vsGames[vk] = (s.vsGames[vk] || 0) + 1;
          const rk = vsKey(losePicks[j], winPicks[i]);
          s.vsGames[rk] = (s.vsGames[rk] || 0) + 1;
        }
      }
    }

    scrimStats = s;
  }

  function save() {
    revision++;
    recomputeScrimStats();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {}
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        state = {
          version: 1,
          counters: Array.isArray(parsed.counters) ? parsed.counters.filter((c) => c && safeHeroId(c.hero) && safeHeroId(c.target)) : [],
          pairs: Array.isArray(parsed.pairs) ? parsed.pairs.filter((p) => p && safeHeroId(p.a) && safeHeroId(p.b) && p.a !== p.b) : [],
          matches: Array.isArray(parsed.matches) ? parsed.matches.filter((m) => m && Array.isArray(m.bluePicks) && Array.isArray(m.redPicks)) : []
        };
        revision++;
        recomputeScrimStats();
      }
    } catch (_) {
      state = createEmptyState();
    }
  }

  function getRevision() {
    return revision;
  }

  function getState() {
    return {
      counters: state.counters.slice(),
      pairs: state.pairs.slice(),
      matches: state.matches.slice(),
      stats: scrimStats
    };
  }

  // ==================== COACH RULE MUTATORS ====================
  function addCounterRule(heroId, targetId, strength = 3, note = '') {
    const h = safeHeroId(heroId);
    const t = safeHeroId(targetId);
    if (!h || !t || h === t) return { ok: false, error: 'กรุณาเลือกฮีโร่ 2 ตัวที่ต่างกัน' };
    const cleanStrength = [3, 2, 0].includes(Number(strength)) ? Number(strength) : 3;
    state.counters = state.counters.filter((c) => !(c.hero === h && c.target === t));
    state.counters.unshift({
      id: `cnt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      hero: h,
      target: t,
      strength: cleanStrength,
      note: String(note || '').trim().slice(0, 120)
    });
    save();
    return { ok: true };
  }

  function removeCounterRule(id) {
    state.counters = state.counters.filter((c) => c.id !== id);
    save();
  }

  function addPairRule(aId, bId, kind = 'combo', note = '') {
    const a = safeHeroId(aId);
    const b = safeHeroId(bId);
    if (!a || !b || a === b) return { ok: false, error: 'กรุณาเลือกฮีโร่ 2 ตัวที่ต่างกัน' };
    const cleanKind = kind === 'avoid' ? 'avoid' : 'combo';
    const pk = pairKey(a, b);
    state.pairs = state.pairs.filter((p) => pairKey(p.a, p.b) !== pk);
    state.pairs.unshift({
      id: `pair_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      a,
      b,
      kind: cleanKind,
      note: String(note || '').trim().slice(0, 120)
    });
    save();
    return { ok: true };
  }

  function removePairRule(id) {
    state.pairs = state.pairs.filter((p) => p.id !== id);
    save();
  }

  function recordScrimMatch({ label = '', winner = 'blue', bluePicks = [], redPicks = [], blueBans = [], redBans = [] }) {
    const bp = bluePicks.map(safeHeroId).filter(Boolean);
    const rp = redPicks.map(safeHeroId).filter(Boolean);
    if (bp.length < 3 || rp.length < 3) {
      return { ok: false, error: 'ต้องมีฮีโร่อย่างน้อยฝั่งละ 3 ตัวเพื่อบันทึกให้ AI เรียนรู้' };
    }
    state.matches.unshift({
      id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      ts: new Date().toISOString().slice(0, 10),
      label: String(label || `Scrim #${state.matches.length + 1}`).trim().slice(0, 60),
      winner: winner === 'red' ? 'red' : 'blue',
      bluePicks: bp.slice(0, 5),
      redPicks: rp.slice(0, 5),
      blueBans: (blueBans || []).map(safeHeroId).filter(Boolean).slice(0, 4),
      redBans: (redBans || []).map(safeHeroId).filter(Boolean).slice(0, 4)
    });
    if (state.matches.length > 80) state.matches = state.matches.slice(0, 80);
    save();
    return { ok: true };
  }

  function removeScrimMatch(id) {
    state.matches = state.matches.filter((m) => m.id !== id);
    save();
  }

  function resetAll() {
    state = createEmptyState();
    save();
  }

  function exportJSON() {
    return JSON.stringify(state, null, 2);
  }

  function importJSON(rawText) {
    try {
      const parsed = JSON.parse(String(rawText || ''));
      if (!parsed || typeof parsed !== 'object') return { ok: false, error: 'JSON ไม่ถูกต้อง' };
      const next = createEmptyState();
      if (Array.isArray(parsed.counters)) {
        next.counters = parsed.counters
          .filter((c) => c && safeHeroId(c.hero) && safeHeroId(c.target) && c.hero !== c.target)
          .map((c) => ({
            id: c.id || `cnt_${Math.random().toString(36).slice(2, 8)}`,
            hero: c.hero,
            target: c.target,
            strength: [3, 2, 0].includes(Number(c.strength)) ? Number(c.strength) : 3,
            note: String(c.note || '').slice(0, 120)
          }));
      }
      if (Array.isArray(parsed.pairs)) {
        next.pairs = parsed.pairs
          .filter((p) => p && safeHeroId(p.a) && safeHeroId(p.b) && p.a !== p.b)
          .map((p) => ({
            id: p.id || `pair_${Math.random().toString(36).slice(2, 8)}`,
            a: p.a,
            b: p.b,
            kind: p.kind === 'avoid' ? 'avoid' : 'combo',
            note: String(p.note || '').slice(0, 120)
          }));
      }
      if (Array.isArray(parsed.matches)) {
        next.matches = parsed.matches
          .filter((m) => m && Array.isArray(m.bluePicks) && Array.isArray(m.redPicks))
          .slice(0, 80);
      }
      state = next;
      save();
      return { ok: true, counts: { counters: next.counters.length, pairs: next.pairs.length, matches: next.matches.length } };
    } catch (_) {
      return { ok: false, error: 'อ่านไฟล์ JSON ไม่ได้ กรุณาตรวจสอบรูปแบบ' };
    }
  }

  // ==================== AI ENGINE QUERY HOOKS ====================
  // Returns overridden counter strength (3, 2, or 0) or null if no custom override exists
  function getCustomCounterOverride(attackerId, victimId) {
    for (let i = 0; i < state.counters.length; i++) {
      const c = state.counters[i];
      if (c.hero === attackerId && c.target === victimId) return c.strength;
    }
    return null;
  }

  function getCustomCounterRule(attackerId, victimId) {
    for (let i = 0; i < state.counters.length; i++) {
      const c = state.counters[i];
      if (c.hero === attackerId && c.target === victimId) return c;
    }
    return null;
  }

  function getCustomPairRule(aId, bId) {
    const pk = pairKey(aId, bId);
    for (let i = 0; i < state.pairs.length; i++) {
      if (pairKey(state.pairs[i].a, state.pairs[i].b) === pk) return state.pairs[i];
    }
    return null;
  }

  // Gradual Bayesian-shrunk delta from learned scrim/pro matches:
  // 1 game -> gentle nudge (~2-3 pts); 4+ games -> strong empirical signal (~8-12 pts), never overfits 1 game!
  function shrunkRateDelta(wins, games, scale) {
    if (!games) return 0;
    const posterior = (wins + 1.5) / (games + 3.0); // prior 50% with pseudocount 3
    return (posterior - 0.5) * 2 * scale;
  }

  function evaluateTeamCoachAdjustments(myIds, enemyIds) {
    let delta = 0;
    const mySet = new Set(myIds);

    // 1. Custom Coach Pair Rules (immediate high-priority signal: +24 combo, -28 avoid!)
    for (let i = 0; i < state.pairs.length; i++) {
      const p = state.pairs[i];
      if (mySet.has(p.a) && mySet.has(p.b)) {
        delta += p.kind === 'avoid' ? -28 : 24;
      }
    }

    // 2. Gradual Learned Scrim / Pro Match Adjustments
    if (scrimStats.totalMatches > 0) {
      let scrimDelta = 0;
      for (let i = 0; i < myIds.length; i++) {
        const id = myIds[i];
        scrimDelta += shrunkRateDelta(scrimStats.heroWins[id] || 0, scrimStats.heroGames[id] || 0, 7);
        for (let j = i + 1; j < myIds.length; j++) {
          const pk = pairKey(id, myIds[j]);
          scrimDelta += shrunkRateDelta(scrimStats.pairWins[pk] || 0, scrimStats.pairGames[pk] || 0, 12);
        }
        for (let k = 0; k < enemyIds.length; k++) {
          const vk = vsKey(id, enemyIds[k]);
          scrimDelta += shrunkRateDelta(scrimStats.vsWins[vk] || 0, scrimStats.vsGames[vk] || 0, 11);
        }
      }
      delta += Math.max(-24, Math.min(24, scrimDelta));
    }

    return delta;
  }

  function syncFromSnapshot(snap) {
    if (!snap || typeof snap !== 'object') {
      state = createEmptyState();
    } else {
      state = {
        version: 1,
        counters: Array.isArray(snap.counters) ? snap.counters : [],
        pairs: Array.isArray(snap.pairs) ? snap.pairs : [],
        matches: Array.isArray(snap.matches) ? snap.matches : []
      };
    }
    revision++;
    recomputeScrimStats();
  }

  // Load persisted coach knowledge on startup (skip in worker)
  if (!self.__ROV_IN_WORKER__) {
    load();
  }

  ns.CoachBrain = {
    getRevision,
    getState,
    syncFromSnapshot,
    addCounterRule,
    removeCounterRule,
    addPairRule,
    removePairRule,
    recordScrimMatch,
    removeScrimMatch,
    resetAll,
    exportJSON,
    importJSON,
    getCustomCounterOverride,
    getCustomCounterRule,
    getCustomPairRule,
    evaluateTeamCoachAdjustments
  };
})(window.RovDraft);
