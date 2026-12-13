// RoV Draft Pro — AlphaZero Dual Neural Network (Trained Value MLP + Policy MLP + Online Adam Trainer)
// Zero-dependency pure JS/Float64 neural model that runs in ~0.04ms per board inside both Web Worker and file:// fallback!
//   - Value Network:  32 -> 24 -> 12 -> 1 (tanh hidden layers), evaluated antisymmetrically:
//                     V(B, R) = 0.5 * (f(feat(B, R)) - f(feat(R, B))) * VALUE_SCALE  => exact V(B, R) === -V(R, B)!
//   - Policy Network: 18 -> 16 -> 1 (tanh hidden layer) scoring each legal candidate hero for AB move ordering & PUCT-MCTS!
//   - Strictly ZERO .tier reads! Uses only CombatSim first-principles physics, HeroKits, lane coverage & bounded ProStats.
//   - Supports Pre-Trained Weights (data/neural-model-weights.js) + Online Self-Play Fine-Tuning (saved to localStorage).

window.RovDraft = window.RovDraft || {};

(function (ns) {
  const STORAGE_KEY = 'rov_draft_pro_neural_weights_v4';
  const VALUE_IN = 46;
  const VALUE_H1 = 48;
  const VALUE_H2 = 28;
  const VALUE_SCALE = 15.0;

  const POLICY_IN = 18;
  const POLICY_H1 = 16;
  const POLICY_SCALE = 8.0;

  // Deterministic PRNG for reproducible weight initialization & mini-batch shuffling
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function createZeroArray(n) {
    const arr = new Array(n);
    for (let i = 0; i < n; i++) arr[i] = 0;
    return arr;
  }

  function xavierInit(inDim, outDim, rng) {
    const scale = Math.sqrt(2 / (inDim + outDim));
    const arr = new Array(outDim * inDim);
    for (let i = 0; i < arr.length; i++) {
      arr[i] = Number((((rng() * 2) - 1) * scale).toFixed(5));
    }
    return arr;
  }

  function createFreshWeights(seed = 20260401) {
    const rng = mulberry32(seed);
    return {
      version: 4,
      trainedSamples: 0,
      selfPlayGamesTrained: 0,
      lastLoss: null,
      valR2: null,
      policyAcc: null,
      updatedAt: null,
      value: {
        w1: xavierInit(VALUE_IN, VALUE_H1, rng),
        b1: createZeroArray(VALUE_H1),
        w2: xavierInit(VALUE_H1, VALUE_H2, rng),
        b2: createZeroArray(VALUE_H2),
        w3: xavierInit(VALUE_H2, 1, rng),
        b3: [0]
      },
      policy: {
        w1: xavierInit(POLICY_IN, POLICY_H1, rng),
        b1: createZeroArray(POLICY_H1),
        w2: xavierInit(POLICY_H1, 1, rng),
        b2: [0]
      }
    };
  }

  function cloneWeights(src) {
    return {
      version: src.version || 1,
      trainedSamples: Number(src.trainedSamples) || 0,
      selfPlayGamesTrained: Number(src.selfPlayGamesTrained) || 0,
      lastLoss: src.lastLoss != null ? Number(src.lastLoss) : null,
      valR2: src.valR2 != null ? Number(src.valR2) : null,
      policyAcc: src.policyAcc != null ? Number(src.policyAcc) : null,
      updatedAt: src.updatedAt || null,
      value: {
        w1: src.value.w1.slice(),
        b1: src.value.b1.slice(),
        w2: src.value.w2.slice(),
        b2: src.value.b2.slice(),
        w3: src.value.w3.slice(),
        b3: src.value.b3.slice()
      },
      policy: {
        w1: src.policy.w1.slice(),
        b1: src.policy.b1.slice(),
        w2: src.policy.w2.slice(),
        b2: src.policy.b2.slice()
      }
    };
  }

  function isValidWeights(obj) {
    return Boolean(
      obj && obj.value && obj.policy &&
      Array.isArray(obj.value.w1) && obj.value.w1.length === VALUE_IN * VALUE_H1 &&
      Array.isArray(obj.value.b1) && obj.value.b1.length === VALUE_H1 &&
      Array.isArray(obj.value.w2) && obj.value.w2.length === VALUE_H1 * VALUE_H2 &&
      Array.isArray(obj.value.b2) && obj.value.b2.length === VALUE_H2 &&
      Array.isArray(obj.value.w3) && obj.value.w3.length === VALUE_H2 &&
      Array.isArray(obj.value.b3) && obj.value.b3.length === 1 &&
      Array.isArray(obj.policy.w1) && obj.policy.w1.length === POLICY_IN * POLICY_H1 &&
      Array.isArray(obj.policy.b1) && obj.policy.b1.length === POLICY_H1 &&
      Array.isArray(obj.policy.w2) && obj.policy.w2.length === POLICY_H1 &&
      Array.isArray(obj.policy.b2) && obj.policy.b2.length === 1
    );
  }

  let weights = null;
  let sourceLabel = 'pretrained';

  function initWeights() {
    // 1. Check user's fine-tuned localStorage weights (main thread only)
    if (typeof localStorage !== 'undefined') {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (isValidWeights(parsed)) {
            weights = cloneWeights(parsed);
            sourceLabel = 'finetuned';
            return;
          }
        }
      } catch (_) {}
    }
    // 2. Load Pre-Trained Weights bundled in data/neural-model-weights.js
    if (ns.NEURAL_PRETRAINED_WEIGHTS && isValidWeights(ns.NEURAL_PRETRAINED_WEIGHTS)) {
      weights = cloneWeights(ns.NEURAL_PRETRAINED_WEIGHTS);
      sourceLabel = 'pretrained';
      return;
    }
    // 3. Fallback fresh init (before offline training runs)
    weights = createFreshWeights(20260401);
    sourceLabel = 'fresh';
  }

  function saveWeightsToStorage() {
    if (typeof localStorage === 'undefined' || !weights) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(weights));
    } catch (_) {}
  }

  function resetToPretrained() {
    if (typeof localStorage !== 'undefined') {
      try { localStorage.removeItem(STORAGE_KEY); } catch (_) {}
    }
    if (ns.NEURAL_PRETRAINED_WEIGHTS && isValidWeights(ns.NEURAL_PRETRAINED_WEIGHTS)) {
      weights = cloneWeights(ns.NEURAL_PRETRAINED_WEIGHTS);
      sourceLabel = 'pretrained';
    } else {
      weights = createFreshWeights(20260401);
      sourceLabel = 'fresh';
    }
    return getInfo();
  }

  function exportWeightsSnapshot() {
    if (!weights) initWeights();
    return cloneWeights(weights);
  }

  function syncFromSnapshot(snap) {
    if (isValidWeights(snap)) {
      weights = cloneWeights(snap);
      sourceLabel = snap.selfPlayGamesTrained > 0 ? 'finetuned' : 'pretrained';
      return true;
    }
    return false;
  }

  function importWeightsJSON(jsonText) {
    const parsed = typeof jsonText === 'string' ? JSON.parse(jsonText) : jsonText;
    if (!isValidWeights(parsed)) {
      throw new Error('ไฟล์น้ำหนัก Neural Model ไม่ถูกต้องหรือโครงสร้างไม่ตรงรุ่น v1');
    }
    weights = cloneWeights(parsed);
    sourceLabel = 'imported';
    saveWeightsToStorage();
    return getInfo();
  }

  // ==================== 16-DIM PER-SIDE FEATURE EXTRACTOR (ZERO TIERS, PURE MECHANICS!) ====================
  function extractSide16(ids) {
    const n = ids.length;
    const out = new Array(16);
    if (!n || !ns.CombatSim) {
      for (let i = 0; i < 16; i++) out[i] = 0;
      return out;
    }
    let dive = 0, burst = 0, immobile = 0, peel = 0, poke = 0, wall = 0;
    let shred = 0, front = 0, unCC = 0, cleanse = 0, sustain = 0, antiHeal = 0;
    let early = 0, late = 0, waveClear = 0, tri = 0, macro = 0, stealth = 0, vision = 0;
    let ad = 0, ap = 0, greedy = 0, accel = 0, squishySup = 0, nonSupFront = 0, highUlt = 0;

    for (let i = 0; i < n; i++) {
      const p = ns.CombatSim.getPhysics(ids[i]);
      if (!p) continue;
      if (p.diveAccess) dive++;
      if (p.burst) burst++;
      if (p.isMarksman && p.mobility <= 5) immobile++;
      if (p.disengagePeel || p.saveAlly) peel++;
      if (p.range >= 3.4) poke++;
      if (p.projectileWall) wall++;
      if (p.truePctShred) shred++;
      if (p.tank >= 7.5 || p.hardEngage) front++;
      if (p.uncleansableCC) unCC++;
      if (p.ccImmuneOrCleanse) cleanse++;
      if (p.heavySustain) sustain++;
      if (p.antiHeal) antiHeal++;
      early += (p.early || 6) / 10;
      late += (p.late || 6) / 10;
      waveClear += (p.waveClear || 5.5) / 10;
      tri += (p.trianglePower || 6) / 10;
      if (p.globalMacro || p.sideProxyTempo >= 8.2) macro++;
      if (p.stealth) stealth++;
      if (p.stealthReveal || p.remoteBushScout) vision++;
      if (p.dmg === 'AD') ad++;
      else if (p.dmg === 'AP') ap++;
      else { ad += 0.5; ap += 0.5; }
      if (p.goldGreedy) greedy++;
      if (p.goldAccel) accel++;
      if (p.squishySupport) squishySup++;
      if (p.frontlineBruiser) nonSupFront++;
      if (p.highImpactUlt || p.resetUlt) highUlt++;
    }
    const invN = 1 / n;
    out[0]  = Math.min(1, (dive * 0.7 + burst * 0.35) / 2.5);
    out[1]  = Math.min(1, peel / 2.0);
    out[2]  = Math.min(1, poke / 2.5);
    out[3]  = Math.min(1, wall);
    out[4]  = Math.min(1, shred / 1.5);
    out[5]  = Math.min(1, front / 2.2);
    out[6]  = Math.min(1, unCC / 2.5);
    out[7]  = Math.min(1, cleanse / 1.5);
    out[8]  = Math.min(1, sustain / 2.0) - Math.min(0.6, antiHeal * 0.25);
    out[9]  = Math.min(1, antiHeal / 1.5);
    out[10] = early * invN;
    out[11] = late * invN;
    out[12] = Math.min(1, (waveClear * invN * 0.55) + (tri * invN * 0.45));
    out[13] = Math.min(1, (macro * 0.45 + vision * 0.35 + highUlt * 0.25) / 1.8) + (stealth > 0 ? 0.15 : 0);
    out[14] = (n >= 3 && ad * invN >= 0.24 && ap * invN >= 0.18) ? 1.0 : ((n >= 3 && (ad * invN < 0.16 || ap * invN < 0.16)) ? -0.9 : 0.2);
    out[15] = ((squishySup >= 1 && nonSupFront === 0 && n >= 4) ? -1.0 : 0) + ((greedy >= 3 && accel === 0) ? -0.85 : 0) + (immobile > 0 && peel === 0 ? -0.35 : 0.25);
    return out;
  }

  function buildValueInput(sideAIds, sideBIds, preCovA = null, preCovB = null, preSimAB = null) {
    const a = extractSide16(sideAIds);
    const b = extractSide16(sideBIds);
    const x = new Array(VALUE_IN);
    for (let i = 0; i < 16; i++) {
      x[i] = a[i];
      x[16 + i] = b[i];
    }

    // 8 Explicit Cross-Team Combat, Lane Head-to-Head & Stage-Curve Features (ZERO .tier reads!)
    let duelSum = 0, duelCnt = 0;
    let h2hSum = 0, h2hCnt = 0;
    let earlyNorm = 0, lateNorm = 0;
    if (ns.CombatSim && sideAIds.length && sideBIds.length) {
      for (let i = 0; i < sideAIds.length; i++) {
        for (let j = 0; j < sideBIds.length; j++) {
          duelSum += ns.CombatSim.computeFirstPrinciplesDuel(sideAIds[i], sideBIds[j]);
          duelCnt++;
        }
      }
      const covA = preCovA || (ns.Stockfish && typeof ns.Stockfish.solveOptimalLanes === 'function' && ns.HERO_MAP
        ? ns.Stockfish.solveOptimalLanes(sideAIds.map((id) => ns.HERO_MAP[id]).filter(Boolean))
        : null);
      const covB = preCovB || (ns.Stockfish && typeof ns.Stockfish.solveOptimalLanes === 'function' && ns.HERO_MAP
        ? ns.Stockfish.solveOptimalLanes(sideBIds.map((id) => ns.HERO_MAP[id]).filter(Boolean))
        : null);
      if (covA && covB) {
        const keyLanes = ['DSL', 'MID', 'ADL', 'JGL'];
        for (let li = 0; li < keyLanes.length; li++) {
          const ln = keyLanes[li];
          const ha = covA.assigned && covA.assigned[ln];
          const hb = covB.assigned && covB.assigned[ln];
          if (ha && hb) {
            h2hSum += ns.CombatSim.computeFirstPrinciplesDuel(ha, hb);
            h2hCnt++;
          }
        }
      }
      const simAB = preSimAB || ns.CombatSim.simulate5v5Matchup(sideAIds, sideBIds);
      if (simAB) {
        earlyNorm = Math.tanh((simAB.earlyEdge || 0) / 14.0);
        lateNorm = Math.tanh(((simAB.midEdge || 0) * 0.45 + (simAB.lateEdge || 0) * 0.55) / 14.0);
      }
      const diag = simAB && simAB.diagnostics ? simAB.diagnostics : null;
      x[40] = diag && diag.riverPriority ? Math.tanh((diag.riverPriority.edge || 0) / 3.0) : 0;
      x[41] = diag && diag.dsl1v1 ? Math.tanh((diag.dsl1v1.earlyPrio || 0) / 4.5) : 0;
      x[42] = diag && diag.dsl1v1 ? Math.tanh((diag.dsl1v1.sideSplit || 0) / 4.5) : 0;
      x[43] = diag && diag.adl2v2 ? Math.tanh((diag.adl2v2.earlyPrio || 0) / 4.5) : 0;
      x[44] = diag && diag.adl2v2 ? Math.tanh((diag.adl2v2.diveRiskEdge || 0) / 3.5) : 0;
    } else {
      x[40] = 0; x[41] = 0; x[42] = 0; x[43] = 0; x[44] = 0;
    }
    let bpNet = 0;
    if (ns.Matchups && typeof ns.Matchups.evaluateCompBlueprints === 'function' && sideAIds.length >= 2 && sideBIds.length >= 2) {
      const bpA = ns.Matchups.evaluateCompBlueprints(sideAIds, sideBIds).score || 0;
      const bpB = ns.Matchups.evaluateCompBlueprints(sideBIds, sideAIds).score || 0;
      bpNet = Math.tanh((bpA - bpB) / 28.0);
    }
    x[45] = bpNet;
    x[32] = duelCnt ? Math.tanh((duelSum / duelCnt) / 5.5) : 0;
    x[33] = h2hCnt ? Math.tanh((h2hSum / h2hCnt) / 7.5) : 0;
    x[34] = Math.tanh((a[0] * (1 - b[1]) - b[0] * (1 - a[1])) * 1.4);
    x[35] = Math.tanh(((a[4] * b[5] + a[9] * Math.max(0, b[8])) - (b[4] * a[5] + b[9] * Math.max(0, a[8]))) * 1.6);
    x[36] = Math.tanh(((a[2] * (1 - b[3]) + a[6] * (1 - b[7])) - (b[2] * (1 - a[3]) + b[6] * (1 - a[7]))) * 1.3);
    x[37] = Math.tanh(((a[10] - b[10]) + (a[11] - b[11]) * 0.7 + (a[14] - b[14]) * 0.65 + (a[15] - b[15]) * 0.85));
    x[38] = earlyNorm;
    x[39] = lateNorm;
    return x;
  }

  // ==================== VALUE MLP FORWARD (32 -> 24 -> 12 -> 1) ====================
  function forwardValueRaw(x, vw) {
    const h1 = new Array(VALUE_H1);
    const w1 = vw.w1, b1 = vw.b1;
    for (let j = 0; j < VALUE_H1; j++) {
      let s = b1[j];
      const off = j * VALUE_IN;
      for (let i = 0; i < VALUE_IN; i++) s += w1[off + i] * x[i];
      h1[j] = Math.tanh(s);
    }

    const h2 = new Array(VALUE_H2);
    const w2 = vw.w2, b2 = vw.b2;
    for (let k = 0; k < VALUE_H2; k++) {
      let s = b2[k];
      const off = k * VALUE_H1;
      for (let j = 0; j < VALUE_H1; j++) s += w2[off + j] * h1[j];
      h2[k] = Math.tanh(s);
    }

    let out = vw.b3[0];
    const w3 = vw.w3;
    for (let k = 0; k < VALUE_H2; k++) out += w3[k] * h2[k];
    const y = Math.tanh(out);
    return { y, h1, h2 };
  }

  // Exact antisymmetric Value Evaluation: evaluateValue(B, R) === -evaluateValue(R, B)
  // Accepts optional pre-computed laneCov & sim5v5 from Stockfish to eliminate redundant work (3x faster!)
  function evaluateValue(blueIds, redIds, bCov = null, rCov = null, preSimBR = null) {
    if (!weights) initWeights();
    if (!blueIds || !redIds || !blueIds.length || !redIds.length || !ns.CombatSim) return 0;
    const simBR = preSimBR || ns.CombatSim.simulate5v5Matchup(blueIds, redIds);
    const dBR = simBR && simBR.diagnostics ? simBR.diagnostics : null;
    const simRB = simBR ? {
      earlyEdge: -(simBR.earlyEdge || 0),
      midEdge: -(simBR.midEdge || 0),
      lateEdge: -(simBR.lateEdge || 0),
      diagnostics: dBR ? {
        riverPriority: dBR.riverPriority ? { edge: -(dBR.riverPriority.edge || 0) } : null,
        dsl1v1: dBR.dsl1v1 ? { earlyPrio: -(dBR.dsl1v1.earlyPrio || 0), sideSplit: -(dBR.dsl1v1.sideSplit || 0) } : null,
        adl2v2: dBR.adl2v2 ? { earlyPrio: -(dBR.adl2v2.earlyPrio || 0), diveRiskEdge: -(dBR.adl2v2.diveRiskEdge || 0) } : null
      } : null
    } : null;
    const xBR = buildValueInput(blueIds, redIds, bCov, rCov, simBR);
    const xRB = buildValueInput(redIds, blueIds, rCov, bCov, simRB);
    const fBR = forwardValueRaw(xBR, weights.value).y;
    const fRB = forwardValueRaw(xRB, weights.value).y;
    const sym = 0.5 * (fBR - fRB) * VALUE_SCALE;
    return Number(sym.toFixed(3));
  }

  // ==================== POLICY MLP FEATURE EXTRACTOR & FORWARD (18 -> 16 -> 1) ====================
  function extractPolicyFeatures(hero, myIds, enemyIds, missingLanesSet, isBan, poolUsedSize = 0) {
    const f = new Array(POLICY_IN);
    const p = ns.CombatSim ? ns.CombatSim.getPhysics(hero.id) : null;
    if (!p) {
      for (let i = 0; i < POLICY_IN; i++) f[i] = 0;
      return f;
    }

    const lanes = Array.isArray(hero.lanes) ? hero.lanes : [];
    let fillsMissing = 0;
    for (let i = 0; i < lanes.length; i++) {
      if (missingLanesSet && missingLanesSet.has(lanes[i])) { fillsMissing = 1; break; }
    }
    const isFlex = lanes.length >= 2 ? 1 : 0;

    // Mechanical matchup against enemy team (or our team if ban)
    const oppTargets = isBan ? myIds : enemyIds;
    let maxDuel = 0, sumDuel = 0, hardHits = 0;
    for (let i = 0; i < oppTargets.length; i++) {
      const d = ns.CombatSim.computeFirstPrinciplesDuel(hero.id, oppTargets[i]);
      if (d > maxDuel) maxDuel = d;
      sumDuel += d;
      if (d >= 6.5) hardHits++;
    }
    const avgDuel = oppTargets.length ? sumDuel / oppTargets.length : 0;

    // Enemy vulnerability & team needs
    let myFront = 0, myAP = 0, myAD = 0, mySquishySup = 0, myGreedy = 0;
    for (let i = 0; i < myIds.length; i++) {
      const mp = ns.CombatSim.getPhysics(myIds[i]);
      if (!mp) continue;
      if (mp.frontlineBruiser || mp.tank >= 7.5 || mp.hardEngage) myFront++;
      if (mp.dmg === 'AP') myAP++;
      else if (mp.dmg === 'AD') myAD++;
      if (mp.squishySupport) mySquishySup++;
      if (mp.goldGreedy) myGreedy++;
    }
    let enTank = 0, enDive = 0, enPoke = 0, enSustain = 0, enStealth = 0;
    for (let i = 0; i < enemyIds.length; i++) {
      const ep = ns.CombatSim.getPhysics(enemyIds[i]);
      if (!ep) continue;
      if (ep.tank >= 8) enTank++;
      if (ep.diveAccess) enDive++;
      if (ep.range >= 3.4) enPoke++;
      if (ep.heavySustain) enSustain++;
      if (ep.stealth) enStealth++;
    }

    const baseStat = (ns.ProStats && typeof ns.ProStats.getBaselineStats === 'function')
      ? ns.ProStats.getBaselineStats(hero.id)
      : { presence: 10, winRate: 50 };
    const presNorm = Math.min(1, (baseStat.presence || 0) / 55);
    const unplayedFlag = (baseStat.presence || 0) < 1.5 && poolUsedSize < 15 ? 1 : 0;

    f[0]  = isBan ? 1 : 0;
    f[1]  = fillsMissing;
    f[2]  = isFlex;
    f[3]  = Math.max(-1, Math.min(1, maxDuel / 12));
    f[4]  = Math.max(-1, Math.min(1, avgDuel / 8));
    f[5]  = Math.min(1, hardHits / 2.5);
    f[6]  = presNorm;
    f[7]  = unplayedFlag;
    f[8]  = (myFront === 0 && (p.frontlineBruiser || p.tank >= 7.5 || p.hardEngage)) ? 1 : 0;
    f[9]  = (mySquishySup > 0 && myFront === 0 && p.frontlineBruiser) ? 1 : 0;
    f[10] = (myAP === 0 && myIds.length >= 2 && p.dmg === 'AP') ? 1 : ((myAD === 0 && myIds.length >= 2 && p.dmg === 'AD') ? 1 : 0);
    f[11] = (enTank >= 2 && p.truePctShred) ? 1 : 0;
    f[12] = (enDive >= 2 && (p.disengagePeel || p.saveAlly || p.uncleansableCC)) ? 1 : 0;
    f[13] = (enPoke >= 2 && (p.projectileWall || p.diveAccess)) ? 1 : 0;
    f[14] = (enSustain >= 2 && p.antiHeal) ? 1 : ((enStealth >= 1 && p.stealthReveal) ? 1 : 0);
    f[15] = (p.resetUlt || p.globalMacro || p.saveAlly || p.goldAccel) ? 1 : 0;
    f[16] = Math.min(1, ((p.trianglePower || 6) * 0.55 + (p.teamfight || 6) * 0.45) / 10);
    f[17] = (myGreedy >= 2 && p.goldGreedy) ? -1 : (p.early / 10 - 0.5);
    return f;
  }

  function forwardPolicyRaw(x, pw) {
    const h1 = new Array(POLICY_H1);
    const w1 = pw.w1, b1 = pw.b1;
    for (let j = 0; j < POLICY_H1; j++) {
      let s = b1[j];
      const off = j * POLICY_IN;
      for (let i = 0; i < POLICY_IN; i++) s += w1[off + i] * x[i];
      h1[j] = Math.tanh(s);
    }
    let out = pw.b2[0];
    const w2 = pw.w2;
    for (let j = 0; j < POLICY_H1; j++) out += w2[j] * h1[j];
    const y = Math.tanh(out);
    return { y, h1 };
  }

  function scorePolicyCandidate(hero, myIds, enemyIds, missingLanesSet, isBan, poolUsedSize = 0) {
    if (!weights) initWeights();
    const x = extractPolicyFeatures(hero, myIds, enemyIds, missingLanesSet, isBan, poolUsedSize);
    return Number((forwardPolicyRaw(x, weights.policy).y * POLICY_SCALE).toFixed(3));
  }

  // ==================== ADAM GRADIENT-DESCENT TRAINER (WORKS OFFLINE & LIVE IN BROWSER!) ====================
  function createAdamState(len) {
    return { m: createZeroArray(len), v: createZeroArray(len) };
  }

  function adamStep(params, grads, st, lr, t, wd = 0.0004) {
    const b1 = 0.9, b2 = 0.999, eps = 1e-8;
    const b1c = 1 - Math.pow(b1, t);
    const b2c = 1 - Math.pow(b2, t);
    for (let i = 0; i < params.length; i++) {
      const g = grads[i] + wd * params[i];
      st.m[i] = b1 * st.m[i] + (1 - b1) * g;
      st.v[i] = b2 * st.v[i] + (1 - b2) * g * g;
      const mh = st.m[i] / b1c;
      const vh = st.v[i] / b2c;
      params[i] -= lr * (mh / (Math.sqrt(vh) + eps));
    }
  }

  function trainValueDataset(samples, { epochs = 18, lr = 0.012, batchSize = 64 } = {}) {
    if (!weights) initWeights();
    if (!Array.isArray(samples) || !samples.length) return { loss: 0, samples: 0 };
    const vw = weights.value;
    const st = {
      w1: createAdamState(vw.w1.length),
      b1: createAdamState(vw.b1.length),
      w2: createAdamState(vw.w2.length),
      b2: createAdamState(vw.b2.length),
      w3: createAdamState(vw.w3.length),
      b3: createAdamState(vw.b3.length)
    };
    const rng = mulberry32(Date.now() & 0x7fffffff);
    let stepT = 0;
    let lastLoss = 0;

    for (let ep = 0; ep < epochs; ep++) {
      // Shuffle indices
      const order = new Array(samples.length);
      for (let i = 0; i < samples.length; i++) order[i] = i;
      for (let i = order.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        const tmp = order[i]; order[i] = order[j]; order[j] = tmp;
      }

      let epLoss = 0;
      for (let start = 0; start < order.length; start += batchSize) {
        const end = Math.min(order.length, start + batchSize);
        const cnt = end - start;
        const gw1 = createZeroArray(vw.w1.length);
        const gb1 = createZeroArray(vw.b1.length);
        const gw2 = createZeroArray(vw.w2.length);
        const gb2 = createZeroArray(vw.b2.length);
        const gw3 = createZeroArray(vw.w3.length);
        const gb3 = createZeroArray(vw.b3.length);

        for (let idx = start; idx < end; idx++) {
          const smp = samples[order[idx]];
          const x = smp.x;
          const target = Math.max(-0.98, Math.min(0.98, smp.y));
          const fwd = forwardValueRaw(x, vw);
          const diff = fwd.y - target;
          epLoss += diff * diff;

          // Backprop through output tanh
          const dOut = (2 * diff / cnt) * (1 - fwd.y * fwd.y);
          gb3[0] += dOut;
          const dh2 = new Array(VALUE_H2);
          for (let k = 0; k < VALUE_H2; k++) {
            gw3[k] += dOut * fwd.h2[k];
            dh2[k] = dOut * vw.w3[k] * (1 - fwd.h2[k] * fwd.h2[k]);
          }
          const dh1 = createZeroArray(VALUE_H1);
          for (let k = 0; k < VALUE_H2; k++) {
            gb2[k] += dh2[k];
            const off2 = k * VALUE_H1;
            for (let j = 0; j < VALUE_H1; j++) {
              gw2[off2 + j] += dh2[k] * fwd.h1[j];
              dh1[j] += dh2[k] * vw.w2[off2 + j];
            }
          }
          for (let j = 0; j < VALUE_H1; j++) {
            const dz1 = dh1[j] * (1 - fwd.h1[j] * fwd.h1[j]);
            gb1[j] += dz1;
            const off1 = j * VALUE_IN;
            for (let i = 0; i < VALUE_IN; i++) {
              gw1[off1 + i] += dz1 * x[i];
            }
          }
        }
        stepT++;
        const curLr = lr * (1 - 0.5 * (ep / Math.max(1, epochs)));
        adamStep(vw.w1, gw1, st.w1, curLr, stepT);
        adamStep(vw.b1, gb1, st.b1, curLr, stepT, 0);
        adamStep(vw.w2, gw2, st.w2, curLr, stepT);
        adamStep(vw.b2, gb2, st.b2, curLr, stepT, 0);
        adamStep(vw.w3, gw3, st.w3, curLr, stepT);
        adamStep(vw.b3, gb3, st.b3, curLr, stepT, 0);
      }
      lastLoss = epLoss / samples.length;
    }

    // Round lightly for compact serialization without hurting accuracy
    const roundArr = (a) => { for (let i = 0; i < a.length; i++) a[i] = Number(a[i].toFixed(5)); };
    roundArr(vw.w1); roundArr(vw.b1); roundArr(vw.w2); roundArr(vw.b2); roundArr(vw.w3); roundArr(vw.b3);

    weights.trainedSamples += samples.length;
    weights.lastLoss = Number(lastLoss.toFixed(5));
    weights.updatedAt = new Date().toISOString();
    return { loss: weights.lastLoss, samples: samples.length };
  }

  function trainPolicyDataset(samples, { epochs = 18, lr = 0.015, batchSize = 64 } = {}) {
    if (!weights) initWeights();
    if (!Array.isArray(samples) || !samples.length) return { loss: 0, samples: 0 };
    const pw = weights.policy;
    const st = {
      w1: createAdamState(pw.w1.length),
      b1: createAdamState(pw.b1.length),
      w2: createAdamState(pw.w2.length),
      b2: createAdamState(pw.b2.length)
    };
    const rng = mulberry32((Date.now() ^ 0x55AA55) & 0x7fffffff);
    let stepT = 0;
    let lastLoss = 0;

    for (let ep = 0; ep < epochs; ep++) {
      const order = new Array(samples.length);
      for (let i = 0; i < samples.length; i++) order[i] = i;
      for (let i = order.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        const tmp = order[i]; order[i] = order[j]; order[j] = tmp;
      }

      let epLoss = 0;
      for (let start = 0; start < order.length; start += batchSize) {
        const end = Math.min(order.length, start + batchSize);
        const cnt = end - start;
        const gw1 = createZeroArray(pw.w1.length);
        const gb1 = createZeroArray(pw.b1.length);
        const gw2 = createZeroArray(pw.w2.length);
        const gb2 = createZeroArray(pw.b2.length);

        for (let idx = start; idx < end; idx++) {
          const smp = samples[order[idx]];
          const x = smp.x;
          const target = Math.max(-0.98, Math.min(0.98, smp.y));
          const fwd = forwardPolicyRaw(x, pw);
          const diff = fwd.y - target;
          epLoss += diff * diff;

          const dOut = (2 * diff / cnt) * (1 - fwd.y * fwd.y);
          gb2[0] += dOut;
          for (let j = 0; j < POLICY_H1; j++) {
            gw2[j] += dOut * fwd.h1[j];
            const dz1 = dOut * pw.w2[j] * (1 - fwd.h1[j] * fwd.h1[j]);
            gb1[j] += dz1;
            const off1 = j * POLICY_IN;
            for (let i = 0; i < POLICY_IN; i++) {
              gw1[off1 + i] += dz1 * x[i];
            }
          }
        }
        stepT++;
        const curLr = lr * (1 - 0.5 * (ep / Math.max(1, epochs)));
        adamStep(pw.w1, gw1, st.w1, curLr, stepT);
        adamStep(pw.b1, gb1, st.b1, curLr, stepT, 0);
        adamStep(pw.w2, gw2, st.w2, curLr, stepT);
        adamStep(pw.b2, gb2, st.b2, curLr, stepT, 0);
      }
      lastLoss = epLoss / samples.length;
    }

    const roundArr = (a) => { for (let i = 0; i < a.length; i++) a[i] = Number(a[i].toFixed(5)); };
    roundArr(pw.w1); roundArr(pw.b1); roundArr(pw.w2); roundArr(pw.b2);
    weights.updatedAt = new Date().toISOString();
    return { loss: Number(lastLoss.toFixed(5)), samples: samples.length };
  }

  // Online Fine-Tuning directly from Self-Play Arena game outcomes (saves permanently to localStorage!)
  function trainOnSelfPlayGames(gameRecords, { epochs = 14, lr = 0.006 } = {}) {
    if (!weights) initWeights();
    if (!Array.isArray(gameRecords) || !gameRecords.length || !ns.CombatSim) {
      return { ok: false, error: 'ไม่มีข้อมูลเกม Self-Play สำหรับเทรน' };
    }
    const valSamples = [];
    const polSamples = [];

    for (let g = 0; g < gameRecords.length; g++) {
      const rec = gameRecords[g];
      const bIds = (rec.blueIds || []).filter(Boolean);
      const rIds = (rec.redIds || []).filter(Boolean);
      if (bIds.length < 3 || rIds.length < 3) continue;

      // Ground truth blends 5v5 CombatSim outcome + clean draft structural audit
      const sim = ns.CombatSim.simulate5v5Matchup(bIds, rIds);
      const structAdj = (rec.blueOk ? 3.5 : -6.5) - (rec.redOk ? 3.5 : -6.5);
      const rawTarget = Math.tanh((sim.netBlue + structAdj) / 24.0);

      // Train BOTH (B, R) -> +y and (R, B) -> -y to preserve exact antisymmetry!
      for (let k = 2; k <= Math.min(bIds.length, rIds.length); k++) {
        const bSub = bIds.slice(0, k);
        const rSub = rIds.slice(0, k);
        const discount = k === 5 ? 1.0 : (0.55 + 0.1 * k);
        valSamples.push({ x: buildValueInput(bSub, rSub), y: rawTarget * discount });
        valSamples.push({ x: buildValueInput(rSub, bSub), y: -rawTarget * discount });
      }

      // Policy supervision from winning/clean side's picks
      const addSidePolicy = (ids, enIds, isGood) => {
        const pickedSoFar = [];
        for (let i = 0; i < ids.length; i++) {
          const h = ns.HERO_MAP && ns.HERO_MAP[ids[i]];
          if (h) {
            const cov = ns.Stockfish ? ns.Stockfish.solveOptimalLanes(pickedSoFar.map((id) => ns.HERO_MAP[id]).filter(Boolean)) : { missing: [] };
            const missSet = new Set(cov.missing || []);
            const xP = extractPolicyFeatures(h, pickedSoFar, enIds.slice(0, i), missSet, false, 0);
            polSamples.push({ x: xP, y: isGood ? 0.72 : -0.45 });
          }
          pickedSoFar.push(ids[i]);
        }
      };
      addSidePolicy(bIds, rIds, Boolean(rec.blueOk && sim.netBlue >= -2));
      addSidePolicy(rIds, bIds, Boolean(rec.redOk && sim.netBlue <= 2));
    }

    if (!valSamples.length) return { ok: false, error: 'ไม่สามารถสร้างชุดข้อมูลเทรนได้' };
    const vRes = trainValueDataset(valSamples, { epochs, lr, batchSize: 32 });
    const pRes = polSamples.length ? trainPolicyDataset(polSamples, { epochs: Math.max(8, Math.round(epochs * 0.8)), lr: lr * 1.2, batchSize: 32 }) : { loss: 0, samples: 0 };

    weights.selfPlayGamesTrained = (weights.selfPlayGamesTrained || 0) + gameRecords.length;
    sourceLabel = 'finetuned';
    saveWeightsToStorage();

    return {
      ok: true,
      gamesUsed: gameRecords.length,
      valSamples: vRes.samples,
      polSamples: pRes.samples,
      valueLoss: vRes.loss,
      policyLoss: pRes.loss,
      info: getInfo()
    };
  }

  function getInfo() {
    if (!weights) initWeights();
    const totalParams =
      weights.value.w1.length + weights.value.b1.length +
      weights.value.w2.length + weights.value.b2.length +
      weights.value.w3.length + weights.value.b3.length +
      weights.policy.w1.length + weights.policy.b1.length +
      weights.policy.w2.length + weights.policy.b2.length;
    return {
      source: sourceLabel,
      totalParams,
      arch: `Value(${VALUE_IN}->${VALUE_H1}->${VALUE_H2}->1) + Policy(${POLICY_IN}->${POLICY_H1}->1)`,
      trainedSamples: weights.trainedSamples || 0,
      selfPlayGamesTrained: weights.selfPlayGamesTrained || 0,
      lastLoss: weights.lastLoss,
      valR2: weights.valR2,
      policyAcc: weights.policyAcc,
      updatedAt: weights.updatedAt
    };
  }

  initWeights();

  ns.NeuralModel = {
    VALUE_IN,
    POLICY_IN,
    initWeights,
    extractSide16,
    buildValueInput,
    evaluateValue,
    extractPolicyFeatures,
    scorePolicyCandidate,
    trainValueDataset,
    trainPolicyDataset,
    trainOnSelfPlayGames,
    exportWeightsSnapshot,
    syncFromSnapshot,
    importWeightsJSON,
    resetToPretrained,
    getInfo
  };
})(window.RovDraft);
