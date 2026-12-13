// RoV Tournament Draft Engine — RPL/AIC 4-Ban, Ranked 3-Ban, Free Sandbox, Global Ban-Pick (Bo1-Bo7)

window.RovDraft = window.RovDraft || {};

(function (ns) {
  const STORAGE_KEY = 'rov_draft_pro_state_v1';

  // Authentic RPL / AIC 4-Ban sequence (18 steps: 8 Bans, 10 Picks)
  const SEQ_RPL4 = [
    // Phase 1 Bans
    { phase: 'BAN PHASE 1', phaseTh: 'ช่วงแบนรอบที่ 1', side: 'blue', type: 'ban', slot: 0 },
    { phase: 'BAN PHASE 1', phaseTh: 'ช่วงแบนรอบที่ 1', side: 'red',  type: 'ban', slot: 0 },
    { phase: 'BAN PHASE 1', phaseTh: 'ช่วงแบนรอบที่ 1', side: 'blue', type: 'ban', slot: 1 },
    { phase: 'BAN PHASE 1', phaseTh: 'ช่วงแบนรอบที่ 1', side: 'red',  type: 'ban', slot: 1 },
    // Phase 1 Picks (B1 -> R1,R2 -> B2,B3 -> R3)
    { phase: 'PICK PHASE 1', phaseTh: 'ช่วงเลือกรอบที่ 1', side: 'blue', type: 'pick', slot: 0 },
    { phase: 'PICK PHASE 1', phaseTh: 'ช่วงเลือกรอบที่ 1', side: 'red',  type: 'pick', slot: 0 },
    { phase: 'PICK PHASE 1', phaseTh: 'ช่วงเลือกรอบที่ 1', side: 'red',  type: 'pick', slot: 1 },
    { phase: 'PICK PHASE 1', phaseTh: 'ช่วงเลือกรอบที่ 1', side: 'blue', type: 'pick', slot: 1 },
    { phase: 'PICK PHASE 1', phaseTh: 'ช่วงเลือกรอบที่ 1', side: 'blue', type: 'pick', slot: 2 },
    { phase: 'PICK PHASE 1', phaseTh: 'ช่วงเลือกรอบที่ 1', side: 'red',  type: 'pick', slot: 2 },
    // Phase 2 Bans (Red bans first: R3 -> B3 -> R4 -> B4)
    { phase: 'BAN PHASE 2', phaseTh: 'ช่วงแบนรอบที่ 2', side: 'red',  type: 'ban', slot: 2 },
    { phase: 'BAN PHASE 2', phaseTh: 'ช่วงแบนรอบที่ 2', side: 'blue', type: 'ban', slot: 2 },
    { phase: 'BAN PHASE 2', phaseTh: 'ช่วงแบนรอบที่ 2', side: 'red',  type: 'ban', slot: 3 },
    { phase: 'BAN PHASE 2', phaseTh: 'ช่วงแบนรอบที่ 2', side: 'blue', type: 'ban', slot: 3 },
    // Phase 2 Picks (R4 -> B4,B5 -> R5)
    { phase: 'PICK PHASE 2', phaseTh: 'ช่วงเลือกรอบที่ 2', side: 'red',  type: 'pick', slot: 3 },
    { phase: 'PICK PHASE 2', phaseTh: 'ช่วงเลือกรอบที่ 2', side: 'blue', type: 'pick', slot: 3 },
    { phase: 'PICK PHASE 2', phaseTh: 'ช่วงเลือกรอบที่ 2', side: 'blue', type: 'pick', slot: 4 },
    { phase: 'PICK PHASE 2', phaseTh: 'ช่วงเลือกรอบที่ 2', side: 'red',  type: 'pick', slot: 4 }
  ];

  // Classic Ranked 3-Ban sequence (16 steps: 6 Bans, 10 Picks)
  const SEQ_RANK3 = [
    { phase: 'BAN PHASE', phaseTh: 'ช่วงแบนฮีโร่', side: 'blue', type: 'ban', slot: 0 },
    { phase: 'BAN PHASE', phaseTh: 'ช่วงแบนฮีโร่', side: 'red',  type: 'ban', slot: 0 },
    { phase: 'BAN PHASE', phaseTh: 'ช่วงแบนฮีโร่', side: 'blue', type: 'ban', slot: 1 },
    { phase: 'BAN PHASE', phaseTh: 'ช่วงแบนฮีโร่', side: 'red',  type: 'ban', slot: 1 },
    { phase: 'BAN PHASE', phaseTh: 'ช่วงแบนฮีโร่', side: 'blue', type: 'ban', slot: 2 },
    { phase: 'BAN PHASE', phaseTh: 'ช่วงแบนฮีโร่', side: 'red',  type: 'ban', slot: 2 },
    { phase: 'PICK PHASE', phaseTh: 'ช่วงเลือกฮีโร่', side: 'blue', type: 'pick', slot: 0 },
    { phase: 'PICK PHASE', phaseTh: 'ช่วงเลือกฮีโร่', side: 'red',  type: 'pick', slot: 0 },
    { phase: 'PICK PHASE', phaseTh: 'ช่วงเลือกฮีโร่', side: 'red',  type: 'pick', slot: 1 },
    { phase: 'PICK PHASE', phaseTh: 'ช่วงเลือกฮีโร่', side: 'blue', type: 'pick', slot: 1 },
    { phase: 'PICK PHASE', phaseTh: 'ช่วงเลือกฮีโร่', side: 'blue', type: 'pick', slot: 2 },
    { phase: 'PICK PHASE', phaseTh: 'ช่วงเลือกฮีโร่', side: 'red',  type: 'pick', slot: 2 },
    { phase: 'PICK PHASE', phaseTh: 'ช่วงเลือกฮีโร่', side: 'red',  type: 'pick', slot: 3 },
    { phase: 'PICK PHASE', phaseTh: 'ช่วงเลือกฮีโร่', side: 'blue', type: 'pick', slot: 3 },
    { phase: 'PICK PHASE', phaseTh: 'ช่วงเลือกฮีโร่', side: 'blue', type: 'pick', slot: 4 },
    { phase: 'PICK PHASE', phaseTh: 'ช่วงเลือกฮีโร่', side: 'red',  type: 'pick', slot: 4 }
  ];

  const SERIES_GAMES = { BO1: 1, BO3: 3, BO5: 5, BO7: 7 };

  function isValidHeroId(heroId) {
    return typeof heroId === 'string' && Boolean(ns.HERO_MAP) && Object.prototype.hasOwnProperty.call(ns.HERO_MAP, heroId);
  }

  function isValidLaneId(laneId) {
    return typeof laneId === 'string' && (!ns.LANES || Object.prototype.hasOwnProperty.call(ns.LANES, laneId));
  }

  function encodeBase64UTF8(str) {
    if (typeof TextEncoder !== 'undefined') {
      const bytes = new TextEncoder().encode(str);
      let bin = '';
      const chunk = 0x8000;
      for (let i = 0; i < bytes.length; i += chunk) {
        bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
      }
      return btoa(bin);
    }
    return btoa(unescape(encodeURIComponent(str)));
  }

  function decodeBase64UTF8(b64) {
    const bin = atob(b64);
    if (typeof TextDecoder !== 'undefined') {
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) {
        bytes[i] = bin.charCodeAt(i);
      }
      try {
        return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
      } catch (_) {
        // Fallback for legacy Latin1/ASCII strings if not valid UTF-8
        return bin;
      }
    }
    try {
      return decodeURIComponent(escape(bin));
    } catch (_) {
      return bin;
    }
  }

  function createEmptyGame(banCount, blueTeamKey = 'A') {
    return {
      blueTeamKey, // 'A' or 'B' so Global BP follows the actual team even if sides swap!
      bans: {
        blue: new Array(banCount).fill(null),
        red: new Array(banCount).fill(null)
      },
      picks: {
        blue: new Array(5).fill(null),
        red: new Array(5).fill(null)
      },
      lanes: {
        blue: [null, null, null, null, null],
        red: [null, null, null, null, null]
      },
      manualLanes: {
        blue: [false, false, false, false, false],
        red: [false, false, false, false, false]
      },
      stepIndex: 0,
      winner: null, // 'blue' | 'red' | null
      draftSeed: Math.floor(Math.random() * 1000000),
      resolvedAIStyle: ['RPL', 'FS_SKIRMISH', 'BAC_TF', 'AOG', 'GCS', 'HKA_COUNTER', 'ASL', 'TEAMFIGHT', 'MACRO', 'POKE', 'DIVE'][Math.floor(Math.random() * 11)],
      moveLog: [], // Chess.com-style move-by-move accuracy records
      simResult: null, // Simulated match outcome summary
      history: [],
      redoStack: []
    };
  }

  class DraftEngine {
    constructor() {
      this.teams = {
        A: { score: 0 },
        B: { score: 0 }
      };
      this.format = 'RPL4'; // 'RPL4' | 'RANK3' | 'FREE'
      this.seriesFormat = 'BO5'; // 'BO1' | 'BO3' | 'BO5' | 'BO7'
      this.metaProfile = 'COMBINED'; // 'COMBINED' | 'AIC26' | 'RPL26W' | 'AOG26W' | 'GCS26S' | 'APL26' | 'RPL26S' | 'AIC25'
      this.aiStyle = 'RANDOM'; // 'RANDOM' | 'RPL' | 'GCS' | 'AOG' | 'TEAMFIGHT' | 'MACRO' | 'POKE' | 'DIVE'
      this.globalBP = true;
      this.blindSparring = false; // Hide AI hints & eval bar during draft until complete!
      this.playMode = 'SOLO'; // 'SOLO' | 'VS_AI_RED' | 'VS_AI_BLUE' | 'AI_VS_AI'
      this.timerSetting = 45; // 30, 45, 60, 0 (unlimited)
      this.currentGameIndex = 0;
      this.games = [];
      this.freeTarget = { side: 'blue', type: 'ban', slot: 0 }; // active target in FREE mode
      this.selectedHeroId = null; // hover/staged selection before Lock In
      this.swapPending = null; // { side, slot } when swapping 2 slots
      this.initSeries('BO5', 'RPL4', false);
    }

    getBanCount() {
      return this.format === 'RANK3' ? 3 : 4;
    }

    getSequence() {
      if (this.format === 'RANK3') return SEQ_RANK3;
      return SEQ_RPL4;
    }

    initSeries(seriesFormat = this.seriesFormat, format = this.format, persist = true) {
      this.seriesFormat = seriesFormat;
      this.format = format;
      const count = SERIES_GAMES[seriesFormat] || 5;
      const banCount = this.getBanCount();
      this.games = [];
      for (let i = 0; i < count; i++) {
        this.games.push(createEmptyGame(banCount, i % 2 === 0 ? 'A' : 'B'));
      }
      this.currentGameIndex = 0;
      this.teams.A.score = 0;
      this.teams.B.score = 0;
      this.selectedHeroId = null;
      this.swapPending = null;
      this.freeTarget = { side: 'blue', type: 'ban', slot: 0 };
      if (persist) this.saveLocal();
    }

    get currentGame() {
      return this.games[this.currentGameIndex];
    }

    getSideLabel(side) {
      return side === 'blue' ? 'Blue Side' : 'Red Side';
    }

    getSideTeam(side) {
      const g = this.currentGame;
      const key = side === 'blue' ? g.blueTeamKey : (g.blueTeamKey === 'A' ? 'B' : 'A');
      const label = this.getSideLabel(side);
      return {
        key,
        name: label,
        tag: label,
        score: this.teams[key]?.score || 0
      };
    }

    isGame7Reset() {
      return this.seriesFormat === 'BO7' && this.currentGameIndex === 6;
    }

    // Returns { blue: Set<heroId>, red: Set<heroId> } used by each side's team in OTHER games
    getGlobalUsedBySide() {
      const res = { blue: new Set(), red: new Set() };
      if (!this.globalBP || this.isGame7Reset() || this.games.length <= 1) return res;

      const curBlueKey = this.currentGame.blueTeamKey;
      const curRedKey = curBlueKey === 'A' ? 'B' : 'A';

      this.games.forEach((g, idx) => {
        if (idx === this.currentGameIndex) return;
        const gBlueKey = g.blueTeamKey;
        const gRedKey = gBlueKey === 'A' ? 'B' : 'A';

        g.picks.blue.forEach((id) => {
          if (!id) return;
          if (gBlueKey === curBlueKey) res.blue.add(id);
          if (gBlueKey === curRedKey) res.red.add(id);
        });
        g.picks.red.forEach((id) => {
          if (!id) return;
          if (gRedKey === curBlueKey) res.blue.add(id);
          if (gRedKey === curRedKey) res.red.add(id);
        });
      });

      return res;
    }

    getCurrentStep() {
      if (this.format === 'FREE') {
        return {
          phase: 'FREE SANDBOX',
          phaseTh: 'โหมดอิสระ (คลิกช่องเพื่อวางตัว)',
          side: this.freeTarget.side,
          type: this.freeTarget.type,
          slot: this.freeTarget.slot
        };
      }
      const seq = this.getSequence();
      if (this.currentGame.stepIndex >= seq.length) return null;
      return seq[this.currentGame.stepIndex];
    }

    isDraftComplete() {
      if (this.format === 'FREE') {
        const g = this.currentGame;
        return g.picks.blue.every(Boolean) && g.picks.red.every(Boolean);
      }
      return this.currentGame.stepIndex >= this.getSequence().length;
    }

    getUsedInCurrentGame() {
      const g = this.currentGame;
      const banned = new Set([...g.bans.blue, ...g.bans.red].filter(Boolean));
      const picked = new Set([...g.picks.blue, ...g.picks.red].filter(Boolean));
      return { banned, picked };
    }

    // Check if a hero can be selected for the current step (or target)
    getHeroAvailability(heroId) {
      if (!isValidHeroId(heroId)) return { ok: false, reason: 'INVALID' };
      const { banned, picked } = this.getUsedInCurrentGame();
      if (banned.has(heroId)) return { ok: false, reason: 'BANNED' };
      if (picked.has(heroId)) return { ok: false, reason: 'PICKED' };

      const step = this.getCurrentStep();
      if (!step) return { ok: false, reason: 'COMPLETE' };

      // Global Ban-Pick restricts PICKING heroes your team already played earlier in the series.
      // Note: You CAN still BAN a hero your team already played if the enemy hasn't played it!
      if (step.type === 'pick') {
        const globalUsed = this.getGlobalUsedBySide();
        if (globalUsed[step.side].has(heroId)) {
          return { ok: false, reason: 'GLOBAL_USED' };
        }
      }

      return { ok: true, reason: null };
    }

    ensureManualLanes(g = this.currentGame) {
      if (!g.manualLanes || typeof g.manualLanes !== 'object') {
        g.manualLanes = {
          blue: [false, false, false, false, false],
          red: [false, false, false, false, false]
        };
      }
      ['blue', 'red'].forEach((s) => {
        if (!Array.isArray(g.manualLanes[s]) || g.manualLanes[s].length !== 5) {
          const prev = Array.isArray(g.manualLanes[s]) ? g.manualLanes[s] : [];
          g.manualLanes[s] = [0, 1, 2, 3, 4].map((i) => Boolean(prev[i]));
        }
      });
      return g.manualLanes;
    }

    snapshotGame() {
      const g = this.currentGame;
      const manualLanes = this.ensureManualLanes(g);
      return JSON.stringify({
        bans: g.bans,
        picks: g.picks,
        lanes: g.lanes,
        manualLanes,
        stepIndex: g.stepIndex,
        moveLog: g.moveLog || []
      });
    }

    pushHistory() {
      const g = this.currentGame;
      g.history.push(this.snapshotGame());
      if (g.history.length > 60) g.history.shift();
      g.redoStack = [];
    }

    // Compact self-contained bipartite fallback + AIAdvisor delegation for optimal dynamic lane solving
    _solveBipartiteLanes(slotHeroes, pinnedLanes, preferredLanes) {
      const getCandLanes = (h) => {
        if (!h) return [];
        const kit = (ns.HeroKits && typeof ns.HeroKits.getKit === 'function') ? ns.HeroKits.getKit(h.id) : null;
        const raw = (kit && kit.flex && Array.isArray(kit.flex.lanes) && kit.flex.lanes.length) ? kit.flex.lanes : (h.lanes || []);
        return raw.filter((l, idx) => l && raw.indexOf(l) === idx);
      };

      const activeIndices = [];
      for (let i = 0; i < slotHeroes.length; i++) {
        if (slotHeroes[i]) activeIndices.push(i);
      }

      if (ns.AIAdvisor && typeof ns.AIAdvisor.solveLaneConfigurations === 'function') {
        const res = ns.AIAdvisor.solveLaneConfigurations(slotHeroes, { pinnedLanes, preferredLanes });
        return {
          slotLanes: res.slotLanes,
          onRoleCount: activeIndices.length - res.duplicates
        };
      }

      let maxCovered = -1;
      let bestFit = -Infinity;
      let bestSlotLanes = new Array(slotHeroes.length).fill(null);
      const curSlotLanes = new Array(slotHeroes.length).fill(null);

      const dfs = (k, used, covered, fit) => {
        if (k === activeIndices.length) {
          if (covered > maxCovered || (covered === maxCovered && fit > bestFit)) {
            maxCovered = covered;
            bestFit = fit;
            bestSlotLanes = curSlotLanes.slice();
          }
          return;
        }
        const slotIdx = activeIndices[k];
        const hero = slotHeroes[slotIdx];
        const lanes = getCandLanes(hero);
        const pin = pinnedLanes ? pinnedLanes[slotIdx] : null;
        const pref = preferredLanes ? preferredLanes[slotIdx] : null;
        let placed = false;

        for (let i = 0; i < lanes.length; i++) {
          const lane = lanes[i];
          if (used.has(lane)) continue;
          placed = true;
          used.add(lane);
          curSlotLanes[slotIdx] = lane;
          let delta = i === 0 ? 12 : (i === 1 ? 3 : 1);
          if (pin && pin === lane) delta += 100;
          if (pref && pref === lane) delta += 0.5;
          dfs(k + 1, used, covered + 1, fit + delta);
          curSlotLanes[slotIdx] = null;
          used.delete(lane);
        }
        if (!placed) dfs(k + 1, used, covered, fit);
      };

      dfs(0, new Set(), 0, 0);
      return { slotLanes: bestSlotLanes, onRoleCount: Math.max(0, maxCovered) };
    }

    // Dynamically re-solve ALL picked slots on `side` so flex picks never trap subsequent picks off-role
    autoAssignLane(side, slot, heroId) {
      const g = this.currentGame;
      const manualLanes = this.ensureManualLanes(g);
      if (typeof slot === 'number' && slot >= 0 && slot < 5) {
        manualLanes[side][slot] = false;
      }

      const slotHeroes = [0, 1, 2, 3, 4].map((i) => {
        const id = (i === slot && heroId) ? heroId : g.picks[side][i];
        return isValidHeroId(id) ? ns.HERO_MAP[id] : null;
      });

      const hasAny = slotHeroes.some(Boolean);
      if (!hasAny) {
        g.lanes[side] = [null, null, null, null, null];
        return;
      }

      const prevLanes = g.lanes[side].slice();
      const unconstrained = this._solveBipartiteLanes(slotHeroes, null, prevLanes);

      // Respect valid manual overrides that preserve optimal team on-role coverage; relax conflicting ones cleanly
      const acceptedPins = [null, null, null, null, null];
      let hasAcceptedPin = false;
      for (let i = 0; i < 5; i++) {
        const h = slotHeroes[i];
        if (!h || i === slot || !manualLanes[side][i]) {
          if (!h) manualLanes[side][i] = false;
          continue;
        }
        const cur = prevLanes[i];
        const kit = (ns.HeroKits && typeof ns.HeroKits.getKit === 'function') ? ns.HeroKits.getKit(h.id) : null;
        const candLanes = (kit && kit.flex && Array.isArray(kit.flex.lanes) && kit.flex.lanes.length) ? kit.flex.lanes : (h.lanes || []);
        if (cur && candLanes.includes(cur) && !acceptedPins.includes(cur)) {
          const testPins = acceptedPins.slice();
          testPins[i] = cur;
          const testRes = this._solveBipartiteLanes(slotHeroes, testPins, prevLanes);
          if (testRes.onRoleCount === unconstrained.onRoleCount && testRes.slotLanes[i] === cur) {
            acceptedPins[i] = cur;
            hasAcceptedPin = true;
            continue;
          }
        }
        manualLanes[side][i] = false;
      }

      const finalSolve = hasAcceptedPin
        ? this._solveBipartiteLanes(slotHeroes, acceptedPins, prevLanes)
        : unconstrained;

      const resolved = finalSolve.slotLanes.slice();
      const usedSet = new Set(resolved.filter(Boolean));
      const laneOrder = Array.isArray(ns.LANE_ORDER) ? ns.LANE_ORDER : ['DSL', 'JGL', 'MID', 'ADL', 'SUP'];

      // Fill any unavoidable off-role conflict slots with remaining unused lanes
      for (let i = 0; i < 5; i++) {
        const h = slotHeroes[i];
        if (!h) {
          resolved[i] = null;
          continue;
        }
        if (!resolved[i]) {
          const prevLane = (isValidLaneId(prevLanes[i]) && laneOrder.includes(prevLanes[i])) ? prevLanes[i] : null;
          const fallback = (prevLane && !usedSet.has(prevLane))
            ? prevLane
            : (laneOrder.find((l) => !usedSet.has(l)) || h.lanes[0] || laneOrder[0]);
          resolved[i] = fallback;
          usedSet.add(fallback);
        }
      }

      g.lanes[side] = resolved;
    }

    lockIn(heroId = this.selectedHeroId, reviewMeta = null) {
      const step = this.getCurrentStep();
      if (!step || !heroId) return { ok: false };
      if (!isValidHeroId(heroId)) return { ok: false, reason: 'INVALID' };
      const avail = this.getHeroAvailability(heroId);
      if (!avail.ok) return { ok: false, reason: avail.reason };

      const g = this.currentGame;
      this.pushHistory();

      if (step.type === 'ban') {
        g.bans[step.side][step.slot] = heroId;
      } else {
        g.picks[step.side][step.slot] = heroId;
        this.autoAssignLane(step.side, step.slot, heroId);
      }

      if (!Array.isArray(g.moveLog)) g.moveLog = [];
      if (reviewMeta) {
        const cleanFactors = Array.isArray(reviewMeta.intentFactors) ? reviewMeta.intentFactors.slice(0, 8) : [];
        const entry = {
          stepIndex: g.stepIndex,
          side: step.side,
          type: step.type,
          slot: step.slot,
          heroId,
          bestHeroId: reviewMeta.bestHeroId ?? null,
          bestTag: reviewMeta.bestTag || '',
          tag: reviewMeta.tag || reviewMeta.bestTag || '',
          reason: reviewMeta.reason || '',
          intentFactors: cleanFactors,
          symbol: reviewMeta.symbol || '✓',
          label: reviewMeta.label || 'Good',
          cls: reviewMeta.cls || 'mv-good',
          acc: Number.isFinite(Number(reviewMeta.acc)) ? Number(reviewMeta.acc) : 85,
          loss: Number.isFinite(Number(reviewMeta.loss)) ? Number(reviewMeta.loss) : 0
        };
        entry.reviewMeta = {
          bestHeroId: entry.bestHeroId,
          bestTag: entry.bestTag,
          tag: entry.tag,
          reason: entry.reason,
          intentFactors: cleanFactors.slice(),
          symbol: entry.symbol,
          label: entry.label,
          cls: entry.cls,
          acc: entry.acc,
          loss: entry.loss
        };
        g.moveLog.push(entry);
      }

      const actionInfo = { ...step, heroId };

      if (this.format === 'FREE') {
        this.advanceFreeTarget();
      } else {
        g.stepIndex++;
      }

      this.selectedHeroId = null;
      this.saveLocal();
      return { ok: true, action: actionInfo, complete: this.isDraftComplete() };
    }

    advanceFreeTarget() {
      const g = this.currentGame;
      const banCount = this.getBanCount();
      // Find next empty slot naturally
      for (let i = 0; i < banCount; i++) {
        if (!g.bans.blue[i]) { this.freeTarget = { side: 'blue', type: 'ban', slot: i }; return; }
        if (!g.bans.red[i])  { this.freeTarget = { side: 'red',  type: 'ban', slot: i }; return; }
      }
      for (let i = 0; i < 5; i++) {
        if (!g.picks.blue[i]) { this.freeTarget = { side: 'blue', type: 'pick', slot: i }; return; }
        if (!g.picks.red[i])  { this.freeTarget = { side: 'red',  type: 'pick', slot: i }; return; }
      }
    }

    clearFreeSlot(side, type, slot) {
      if (this.format !== 'FREE') return false;
      const g = this.currentGame;
      const manualLanes = this.ensureManualLanes(g);
      this.pushHistory();
      if (type === 'ban') {
        g.bans[side][slot] = null;
      } else {
        g.picks[side][slot] = null;
        g.lanes[side][slot] = null;
        manualLanes[side][slot] = false;
        this.autoAssignLane(side, null, null);
      }
      this.freeTarget = { side, type, slot };
      this.saveLocal();
      return true;
    }

    undo() {
      const g = this.currentGame;
      if (!g.history.length) return false;
      g.redoStack.push(this.snapshotGame());
      const prev = JSON.parse(g.history.pop());
      g.bans = prev.bans;
      g.picks = prev.picks;
      g.lanes = prev.lanes;
      g.manualLanes = prev.manualLanes || { blue: [false, false, false, false, false], red: [false, false, false, false, false] };
      this.ensureManualLanes(g);
      g.stepIndex = prev.stepIndex;
      g.moveLog = prev.moveLog || [];
      this.selectedHeroId = null;
      this.swapPending = null;
      this.saveLocal();
      return true;
    }

    redo() {
      const g = this.currentGame;
      if (!g.redoStack.length) return false;
      g.history.push(this.snapshotGame());
      const next = JSON.parse(g.redoStack.pop());
      g.bans = next.bans;
      g.picks = next.picks;
      g.lanes = next.lanes;
      g.manualLanes = next.manualLanes || { blue: [false, false, false, false, false], red: [false, false, false, false, false] };
      this.ensureManualLanes(g);
      g.stepIndex = next.stepIndex;
      g.moveLog = next.moveLog || [];
      this.selectedHeroId = null;
      this.swapPending = null;
      this.saveLocal();
      return true;
    }

    resetCurrentGame() {
      const banCount = this.getBanCount();
      const blueKey = this.currentGame.blueTeamKey;
      this.games[this.currentGameIndex] = createEmptyGame(banCount, blueKey);
      this.selectedHeroId = null;
      this.swapPending = null;
      this.freeTarget = { side: 'blue', type: 'ban', slot: 0 };
      this.recalcScores();
      this.saveLocal();
    }

    swapSidesCurrentGame() {
      const g = this.currentGame;
      g.blueTeamKey = g.blueTeamKey === 'A' ? 'B' : 'A';
      this.recalcScores();
      this.saveLocal();
    }

    swapPickSlots(side, slotA, slotB) {
      if (slotA === slotB) return;
      const g = this.currentGame;
      const manualLanes = this.ensureManualLanes(g);
      this.pushHistory();
      const tmpH = g.picks[side][slotA];
      g.picks[side][slotA] = g.picks[side][slotB];
      g.picks[side][slotB] = tmpH;

      const tmpL = g.lanes[side][slotA];
      g.lanes[side][slotA] = g.lanes[side][slotB];
      g.lanes[side][slotB] = tmpL;

      const tmpM = manualLanes[side][slotA];
      manualLanes[side][slotA] = manualLanes[side][slotB];
      manualLanes[side][slotB] = tmpM;
      this.saveLocal();
    }

    cycleSlotLane(side, slot) {
      const g = this.currentGame;
      if ((side !== 'blue' && side !== 'red') || typeof slot !== 'number' || slot < 0 || slot >= 5) return;
      if (!g.picks[side][slot] || !isValidHeroId(g.picks[side][slot])) return;
      const manualLanes = this.ensureManualLanes(g);
      const laneOrder = Array.isArray(ns.LANE_ORDER) && ns.LANE_ORDER.length ? ns.LANE_ORDER : ['DSL', 'JGL', 'MID', 'ADL', 'SUP'];
      const cur = g.lanes[side][slot];
      const idx = laneOrder.indexOf(cur);
      const next = laneOrder[(idx + 1) % laneOrder.length];
      // If another slot on the same team has `next`, swap them neatly!
      const conflict = g.lanes[side].findIndex((l, i) => i !== slot && l === next);
      if (conflict !== -1) {
        g.lanes[side][conflict] = cur;
        manualLanes[side][conflict] = false;
      }
      g.lanes[side][slot] = next;
      manualLanes[side][slot] = true;
      this.saveLocal();
    }

    setFormat(newFormat) {
      if (this.format === newFormat) return;
      this.format = newFormat;
      const banCount = this.getBanCount();
      this.games.forEach((g) => {
        while (g.bans.blue.length < banCount) g.bans.blue.push(null);
        while (g.bans.red.length < banCount) g.bans.red.push(null);
        if (g.bans.blue.length > banCount) g.bans.blue = g.bans.blue.slice(0, banCount);
        if (g.bans.red.length > banCount) g.bans.red = g.bans.red.slice(0, banCount);
        if (newFormat !== 'FREE') {
          const seq = this.getSequence();
          if (g.stepIndex > seq.length) g.stepIndex = seq.length;
        }
      });
      this.selectedHeroId = null;
      this.saveLocal();
    }

    setWinner(side) {
      const g = this.currentGame;
      g.winner = g.winner === side ? null : side;
      this.recalcScores();
      this.saveLocal();
    }

    recalcScores() {
      let a = 0, b = 0;
      this.games.forEach((g) => {
        if (!g.winner) return;
        const winKey = g.winner === 'blue' ? g.blueTeamKey : (g.blueTeamKey === 'A' ? 'B' : 'A');
        if (winKey === 'A') a++;
        else b++;
      });
      this.teams.A.score = a;
      this.teams.B.score = b;
    }

    switchGame(index) {
      if (index < 0 || index >= this.games.length) return;
      this.currentGameIndex = index;
      this.selectedHeroId = null;
      this.swapPending = null;
      this.saveLocal();
    }

    isAITurn() {
      if (this.format === 'FREE' || this.isDraftComplete()) return false;
      const step = this.getCurrentStep();
      if (!step) return false;
      if (this.playMode === 'AI_VS_AI') return true;
      if (this.playMode === 'VS_AI_RED' && step.side === 'red') return true;
      if (this.playMode === 'VS_AI_BLUE' && step.side === 'blue') return true;
      return false;
    }

    exportStateObject() {
      return {
        v: 2,
        teams: {
          A: { score: this.teams.A.score },
          B: { score: this.teams.B.score }
        },
        format: this.format,
        seriesFormat: this.seriesFormat,
        metaProfile: this.metaProfile,
        aiStyle: this.aiStyle || 'RANDOM',
        globalBP: this.globalBP,
        currentGameIndex: this.currentGameIndex,
        games: this.games.map((g) => ({
          blueTeamKey: g.blueTeamKey,
          bans: g.bans,
          picks: g.picks,
          lanes: g.lanes,
          manualLanes: g.manualLanes || {
            blue: [false, false, false, false, false],
            red: [false, false, false, false, false]
          },
          stepIndex: g.stepIndex,
          winner: g.winner,
          draftSeed: Number.isFinite(g.draftSeed) ? g.draftSeed : 0,
          resolvedAIStyle: g.resolvedAIStyle || 'RPL',
          moveLog: g.moveLog || [],
          simResult: g.simResult || null
        }))
      };
    }

    importStateObject(obj) {
      if (!obj || typeof obj !== 'object' || !Array.isArray(obj.games) || !obj.games.length) return false;
      this.teams = {
        A: { score: 0 },
        B: { score: 0 }
      };
      const validFormats = ['RPL4', 'RANK3', 'FREE'];
      const validSeries = ['BO1', 'BO3', 'BO5', 'BO7'];
      const validMeta = ['COMBINED', 'AIC26', 'RPL26W', 'AOG26W', 'GCS26S', 'APL26', 'RPL26S', 'AOG26S', 'GCS26P', 'AIC25', 'APL25', 'ASL24S'];
      const validStyles = ['RANDOM', 'RPL', 'FS_SKIRMISH', 'BAC_TF', 'AOG', 'GCS', 'HKA_COUNTER', 'ASL', 'TEAMFIGHT', 'MACRO', 'POKE', 'DIVE'];
      const concreteStyles = ['RPL', 'FS_SKIRMISH', 'BAC_TF', 'AOG', 'GCS', 'HKA_COUNTER', 'ASL', 'TEAMFIGHT', 'MACRO', 'POKE', 'DIVE'];
      this.format = validFormats.includes(obj.format) ? obj.format : 'RPL4';
      this.seriesFormat = validSeries.includes(obj.seriesFormat) ? obj.seriesFormat : 'BO5';
      this.metaProfile = validMeta.includes(obj.metaProfile) ? obj.metaProfile : 'COMBINED';
      this.aiStyle = validStyles.includes(obj.aiStyle) ? obj.aiStyle : 'RANDOM';
      this.globalBP = obj.globalBP !== undefined ? Boolean(obj.globalBP) : true;
      const rawIdx = Number(obj.currentGameIndex);
      this.currentGameIndex = Math.max(0, Math.min(obj.games.length - 1, Number.isFinite(rawIdx) ? Math.floor(rawIdx) : 0));

      const banCount = this.getBanCount();
      const maxSteps = this.format === 'FREE' ? (banCount * 2 + 10) : this.getSequence().length;
      const legacyTokens = [obj.teams?.A?.tag, obj.teams?.B?.tag, obj.teams?.A?.name, obj.teams?.B?.name]
        .filter((t) => typeof t === 'string' && t.trim())
        .map((t) => t.trim())
        .sort((a, b) => b.length - a.length);

      const normSlots = (arr, len) => {
        const src = Array.isArray(arr) ? arr : [];
        const out = new Array(len).fill(null);
        for (let i = 0; i < len; i++) {
          const v = src[i];
          if (typeof v === 'string' && (!ns.HERO_MAP || Object.prototype.hasOwnProperty.call(ns.HERO_MAP, v))) {
            out[i] = v;
          }
        }
        return out;
      };
      const normLanes = (arr) => {
        const src = Array.isArray(arr) ? arr : [];
        const out = new Array(5).fill(null);
        for (let i = 0; i < 5; i++) {
          const v = src[i];
          if (typeof v === 'string' && (!ns.LANES || Object.prototype.hasOwnProperty.call(ns.LANES, v))) {
            out[i] = v;
          }
        }
        return out;
      };
      const normManualLanes = (arr) => {
        const src = Array.isArray(arr) ? arr : [];
        const out = [false, false, false, false, false];
        for (let i = 0; i < 5; i++) {
          out[i] = Boolean(src[i]);
        }
        return out;
      };
      const cleanStr = (v, fallback = '', maxLen = 240) => {
        if (typeof v !== 'string') return (typeof v === 'number' && Number.isFinite(v)) ? String(v) : fallback;
        return v.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, maxLen);
      };
      const normIntentFactors = (arr) => {
        if (!Array.isArray(arr)) return [];
        const out = [];
        for (let i = 0; i < arr.length && out.length < 8; i++) {
          const item = arr[i];
          if (typeof item === 'string') {
            const s = cleanStr(item, '', 96);
            if (s) out.push(s);
          } else if (item && typeof item === 'object' && !Array.isArray(item)) {
            const label = cleanStr(item.label ?? item.factor ?? item.text, '', 64);
            const detail = cleanStr(item.detail ?? '', '', 120);
            const kind = cleanStr(item.kind ?? '', '', 32);
            if (label || detail) {
              const normObj = { label: label || detail };
              if (detail && detail !== normObj.label) normObj.detail = detail;
              if (kind) normObj.kind = kind;
              out.push(normObj);
            }
          }
        }
        return out;
      };
      const normMoveLog = (arr) => {
        if (!Array.isArray(arr)) return [];
        return arr
          .filter((m) => m && typeof m === 'object' && !Array.isArray(m) && (m.side === 'blue' || m.side === 'red') && typeof m.heroId === 'string')
          .slice(0, 40)
          .map((m) => {
            const rm = (m.reviewMeta && typeof m.reviewMeta === 'object' && !Array.isArray(m.reviewMeta)) ? m.reviewMeta : {};
            const clsRaw = cleanStr(m.cls ?? rm.cls, 'mv-good', 40);
            const clsSafe = /^[a-z0-9 _-]+$/i.test(clsRaw) ? clsRaw : 'mv-good';
            const accNum = Number(m.acc ?? rm.acc);
            const lossNum = Number(m.loss ?? rm.loss);
            const stepNum = Number(m.stepIndex);
            const slotNum = Number(m.slot);
            const bestHeroRaw = typeof m.bestHeroId === 'string' ? m.bestHeroId : (typeof rm.bestHeroId === 'string' ? rm.bestHeroId : null);
            const bestTag = cleanStr(m.bestTag ?? rm.bestTag, '', 64);
            const tag = cleanStr(m.tag ?? rm.tag ?? bestTag, '', 64);
            const reason = cleanStr(m.reason ?? rm.reason, '', 360);
            const intentFactors = normIntentFactors(m.intentFactors ?? rm.intentFactors);
            const bestHeroId = bestHeroRaw ? cleanStr(bestHeroRaw, '', 64) : null;
            const symbol = cleanStr(m.symbol ?? rm.symbol, '✓', 16);
            const label = cleanStr(m.label ?? rm.label, 'Good', 40);
            const acc = Number.isFinite(accNum) ? Math.max(0, Math.min(100, Math.round(accNum))) : 85;
            const loss = Number.isFinite(lossNum) ? Math.max(0, lossNum) : 0;

            return {
              stepIndex: Number.isFinite(stepNum) ? Math.max(0, Math.floor(stepNum)) : 0,
              side: m.side,
              type: m.type === 'ban' ? 'ban' : 'pick',
              slot: Number.isFinite(slotNum) ? Math.max(0, Math.floor(slotNum)) : 0,
              heroId: cleanStr(m.heroId, '', 64),
              bestHeroId,
              bestTag,
              tag,
              reason,
              intentFactors,
              symbol,
              label,
              cls: clsSafe,
              acc,
              loss,
              reviewMeta: {
                bestHeroId,
                bestTag,
                tag,
                reason,
                intentFactors: intentFactors.map((f) => (typeof f === 'string' ? f : { ...f })),
                symbol,
                label,
                cls: clsSafe,
                acc,
                loss
              }
            };
          });
      };

      this.games = obj.games.map((g) => {
        const src = (g && typeof g === 'object' && !Array.isArray(g)) ? g : {};
        let simResult = null;
        if (src.simResult && typeof src.simResult === 'object' && !Array.isArray(src.simResult)) {
          const rawWin = src.simResult.winner;
          const winner = (rawWin === 'blue' || rawWin === 'red') ? rawWin : null;
          const winLabel = winner ? this.getSideLabel(winner) : 'ทีมที่ชนะ';
          let headline = cleanStr(src.simResult.headline, '', 300);
          if (headline) {
            if (/^.*?(?=\s+ชนะ(?:นาที|เกมในนาที))/.test(headline)) {
              headline = headline.replace(/^.*?(?=\s+ชนะ(?:นาที|เกมในนาที))/, winLabel);
            } else if (/^[^\s<>"']+(?:\s+[^\s<>"']+){0,2}(?=\s+(?:won|wins)\b)/i.test(headline)) {
              headline = headline.replace(/^[^\s<>"']+(?:\s+[^\s<>"']+){0,2}(?=\s+(?:won|wins)\b)/i, winLabel);
            }
            for (const tok of legacyTokens) {
              if (headline.startsWith(tok)) {
                headline = winLabel + headline.slice(tok.length);
              } else if (tok.length >= 2) {
                const escaped = tok.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                const re = new RegExp(`(^|[\\s:(\\[])(${escaped})(?=$|[\\s:)\\],.])`, 'gi');
                headline = headline.replace(re, `$1${winLabel}`);
              }
            }
          }
          const rawProb = Number(src.simResult.winProbUsed);
          const winProbUsed = Number.isFinite(rawProb) ? Math.max(0, Math.min(100, Math.round(rawProb * 10) / 10)) : 50;
          const duration = cleanStr(src.simResult.duration, '-', 32) || '-';
          const mvp = cleanStr(src.simResult.mvp, '-', 80) || '-';
          if (headline || src.simResult.duration || src.simResult.mvp) {
            simResult = {
              winner,
              duration,
              mvp,
              winProbUsed,
              headline: headline || `${winLabel} จบเกม`
            };
          }
        }
        const rawStep = Number(src.stepIndex);
        const stepIndex = Number.isFinite(rawStep) ? Math.max(0, Math.min(maxSteps, Math.floor(rawStep))) : 0;
        return {
          blueTeamKey: src.blueTeamKey === 'B' ? 'B' : 'A',
          bans: {
            blue: normSlots(src.bans?.blue, banCount),
            red: normSlots(src.bans?.red, banCount)
          },
          picks: {
            blue: normSlots(src.picks?.blue, 5),
            red: normSlots(src.picks?.red, 5)
          },
          lanes: {
            blue: normLanes(src.lanes?.blue),
            red: normLanes(src.lanes?.red)
          },
          manualLanes: {
            blue: normManualLanes(src.manualLanes?.blue),
            red: normManualLanes(src.manualLanes?.red)
          },
          stepIndex,
          winner: src.winner === 'blue' || src.winner === 'red' ? src.winner : null,
          draftSeed: Number.isFinite(Number(src.draftSeed)) ? Math.floor(Number(src.draftSeed)) : Math.floor(Math.random() * 1000000),
          resolvedAIStyle: concreteStyles.includes(src.resolvedAIStyle) ? src.resolvedAIStyle : concreteStyles[Math.floor(Math.random() * concreteStyles.length)],
          moveLog: normMoveLog(src.moveLog),
          simResult,
          history: [],
          redoStack: []
        };
      });
      this.recalcScores();
      this.selectedHeroId = null;
      this.swapPending = null;
      this.saveLocal();
      return true;
    }

    saveLocal() {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.exportStateObject()));
      } catch (_) {}
    }

    loadLocal() {
      try {
        // First check URL hash share payload
        if (window.location.hash && window.location.hash.startsWith('#draft=')) {
          const raw = decodeURIComponent(window.location.hash.slice(7));
          const parsed = JSON.parse(decodeBase64UTF8(raw));
          if (this.importStateObject(parsed)) return true;
        }
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          return this.importStateObject(JSON.parse(raw));
        }
      } catch (_) {}
      return false;
    }

    buildShareURL() {
      const data = encodeBase64UTF8(JSON.stringify(this.exportStateObject()));
      const base = window.location.href.split('#')[0];
      return `${base}#draft=${encodeURIComponent(data)}`;
    }
  }

  ns.DraftEngine = DraftEngine;
})(window.RovDraft);
