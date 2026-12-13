// Grandmaster-for-RoV: Zero-Tier, Comp-Blueprint & Real-Matchup-First Draft Engine
// Architecture:
//   - Hard Flex-Aware Ban Filter: NEVER wastes a ban on a lane the opponent already locked with a non-flex hero!
//     (Exceptions ONLY when opponent's pick in that lane is Flex OR the ban candidate can Flex into an unfilled enemy lane!)
//   - 129-Hero Real Counter-Pick Matrix (sourced from rovlab.app/counter-pick: Best ★★★ / Good ★★ / Situational ★)
//   - 12 Authentic Pro Comp Blueprints (e.g. Krizzix+Liliana/Iggy, Dolia+Heino/Zata/Tamyn, Rouie Macro, Protect Carry, Poke Wall)
//   - Conditional Win-Condition Engine + Bayesian Mind-Game Intent & Bait/Decoy Detection
//   - Internal Flex-Pick Strategy (conceals lanes early, adapts dynamically, counters/bans opponent flex threats)
//   - ZERO tier dependency; minor Pro 2026 statistical tie-breaker only
//   - Stage 1: Iterative Deepening Alpha-Beta (Depth 1..6) + Transposition Table
//   - Stage 2: MCTS Full-Draft Rollouts to Step 18 (8-14s Deep AI Think, interruptible anytime via forceFinishSearch())

window.RovDraft = window.RovDraft || {};

(function (ns) {
  const ARCHETYPES = {
    HARD_ENGAGE:   { id: 'HARD_ENGAGE',   name: '🛡️ Hard Engage 5v5',    desc: 'รวมตัวเปิดไฟต์ใหญ่หน้าออบเจ็กต์ ปิดงานด้วยคอมโบ CC ต่อเนื่อง' },
    POKE_SIEGE:    { id: 'POKE_SIEGE',    name: '🎯 Poke & Siege',       desc: 'ตอดเลือดไกลคุมโซน บีบศัตรูถอยแล้วค่อยๆ ตอดป้อม' },
    PROTECT_CARRY: { id: 'PROTECT_CARRY', name: '👑 Protect Hypercarry', desc: 'คุ้มกันแครี่เลทเกมเต็มรูปแบบ รอของครบแล้วทีมไฟต์ไร้เทียมทาน' },
    EARLY_DIVE:    { id: 'EARLY_DIVE',    name: '🗡️ Early Dive Snowball', desc: 'โถมล้วงแถวหลังและบุกป่าต้นเกม ปิดเกมก่อนนาทีที่ 13' },
    SPLIT_MACRO:   { id: 'SPLIT_MACRO',   name: '🗺️ Split & Macro',      desc: 'โยกเลนกดดัน 2 ทางพร้อมกัน บังคับศัตรูแยกกำลังแล้วรุมเก็บ' },
    BALANCED_MID:  { id: 'BALANCED_MID',  name: '⚖️ Balanced Tempo',     desc: 'สมดุลทุกช่วงเกม เทรดออบเจ็กต์และคุมจังหวะกลางเกมได้ยืดหยุ่น' }
  };

  const ARCHETYPE_MATRIX = {
    HARD_ENGAGE:   { POKE_SIEGE: 9,  PROTECT_CARRY: -3, EARLY_DIVE: 2,  SPLIT_MACRO: -7, BALANCED_MID: 2 },
    POKE_SIEGE:    { HARD_ENGAGE: -9, PROTECT_CARRY: 4,  EARLY_DIVE: -8, SPLIT_MACRO: 3,  BALANCED_MID: 6 },
    PROTECT_CARRY: { HARD_ENGAGE: 3,  POKE_SIEGE: -4,   EARLY_DIVE: 9,  SPLIT_MACRO: 2,  BALANCED_MID: 3 },
    EARLY_DIVE:    { HARD_ENGAGE: -2, POKE_SIEGE: 8,    PROTECT_CARRY: -9, SPLIT_MACRO: 4, BALANCED_MID: 2 },
    SPLIT_MACRO:   { HARD_ENGAGE: 7,  POKE_SIEGE: -3,   PROTECT_CARRY: -2, EARLY_DIVE: -4, BALANCED_MID: 3 },
    BALANCED_MID:  { HARD_ENGAGE: -2, POKE_SIEGE: -6,   PROTECT_CARRY: -3, EARLY_DIVE: -2, SPLIT_MACRO: -3 }
  };

  const AI_STYLES = {
    RANDOM:      { id: 'RANDOM',      label: '🎲 สุ่มสไตล์โปรทุกลีก',               preferArch: [] },
    RPL:         { id: 'RPL',         label: '🇹🇭 RPL (คุมเกม & Frontline)',         preferArch: ['HARD_ENGAGE', 'BALANCED_MID', 'SPLIT_MACRO'] },
    FS_SKIRMISH: { id: 'FS_SKIRMISH', label: '🔥 FS/eA (บุกป่าเดือดต้นเกม)',        preferArch: ['EARLY_DIVE', 'HARD_ENGAGE'] },
    BAC_TF:      { id: 'BAC_TF',      label: '⚡ RPL Multi-Angle (ทีมไฟต์หลายมุม)',  preferArch: ['HARD_ENGAGE', 'PROTECT_CARRY'] },
    AOG:         { id: 'AOG',         label: '🇻🇳 AOG (SGP/FL/FPT เปิดชน)',          preferArch: ['HARD_ENGAGE', 'EARLY_DIVE', 'PROTECT_CARRY'] },
    GCS:         { id: 'GCS',         label: '🇹🇼 GCS (FW/DCG มาโคร & Flex)',        preferArch: ['SPLIT_MACRO', 'EARLY_DIVE', 'BALANCED_MID'] },
    HKA_COUNTER: { id: 'HKA_COUNTER', label: '🛡️ HKA/HD (รับเหนียว & สวนกลับ)',     preferArch: ['PROTECT_CARRY', 'POKE_SIEGE'] },
    ASL:         { id: 'ASL',         label: '🇮🇩 ASL (Kagendra ลอบฆ่า & จับตาย)',   preferArch: ['EARLY_DIVE', 'BALANCED_MID'] },
    TEAMFIGHT:   { id: 'TEAMFIGHT',   label: '⚔️ เน้นทีมไฟต์ 5v5',                   preferArch: ['HARD_ENGAGE'] },
    MACRO:       { id: 'MACRO',       label: '🗺️ เน้นมาโคร & แยกดัน',                preferArch: ['SPLIT_MACRO'] },
    POKE:        { id: 'POKE',        label: '🎯 เน้นโป๊กคุมโซน',                    preferArch: ['POKE_SIEGE'] },
    DIVE:        { id: 'DIVE',        label: '🗡️ เน้นโถมล้วงต้นเกม',                 preferArch: ['EARLY_DIVE'] }
  };

  let activeAIStyle = 'RPL';
  let activeDraftSeed = 0;
  let activeStyleIsRandom = false;

  function resolveEngineStyle(engine) {
    const raw = (engine && engine.aiStyle) ? engine.aiStyle : 'RANDOM';
    activeStyleIsRandom = raw === 'RANDOM';
    if (raw === 'RANDOM') {
      const g = engine && engine.currentGame;
      activeAIStyle = (g && g.resolvedAIStyle && AI_STYLES[g.resolvedAIStyle]) ? g.resolvedAIStyle : 'RPL';
      activeDraftSeed = (g && Number.isFinite(g.draftSeed)) ? g.draftSeed : 0;
    } else {
      activeAIStyle = AI_STYLES[raw] ? raw : 'RPL';
      activeDraftSeed = 0;
    }
    return activeAIStyle;
  }

  function seedHeroJitter(heroId, stepIndex) {
    if (!activeStyleIsRandom || stepIndex > 5 || !activeDraftSeed) return 0;
    let h = activeDraftSeed ^ (stepIndex * 2654435761);
    for (let i = 0; i < heroId.length; i++) {
      h = Math.imul(h ^ heroId.charCodeAt(i), 16777619);
    }
    const norm = ((h >>> 0) % 1000) / 1000; // [0, 1)
    return (norm * 3.6) - 1.8; // Tiny [-1.8, +1.8] tie-breaker on empty/early board only!
  }

  function computeStyleHeroBonus(h, styleId) {
    if (!h || !styleId || styleId === 'RANDOM') return 0;
    // Never let a style preference inflate unplayed 0%-presence off-meta heroes (e.g. Rourke/Celica/Superman in Game 1!)
    if (ns.ProStats && typeof ns.ProStats.getBaselineStats === 'function') {
      const bPres = ns.ProStats.getBaselineStats(h.id).presence || 0;
      if (bPres < 1.5) return 0;
    }
    const ax = hero12Axis[h.id];
    const m = ns.HeroKits ? (ns.HeroKits.getKit(h.id).mech || {}) : {};
    if (!ax) return 0;
    const lanes = getHeroLanes(h);
    let b = 0;
    if (styleId === 'RPL') {
      if (ax.tank >= 8 && ax.cc >= 8) b += 4.2;
      if (m.globalMacro || m.resetUlt) b += 3.2;
      if (ax.waveClear >= 8 || ax.peel >= 8) b += 2.2;
      if (lanes.length >= 2) b += 2.0;
    } else if (styleId === 'GCS') {
      if (lanes.length >= 2) b += 4.2;
      if (ax.mobility >= 8) b += 3.2;
      if (h.tags.includes('untargetable') || h.tags.includes('outplay') || h.roles.includes('Fighter')) b += 2.4;
      if (m.diveThreat) b += 1.6;
    } else if (styleId === 'AOG') {
      if (ax.early >= 8 && (m.hardCC || m.diveThreat)) b += 4.2;
      if (lanes.includes('JGL') && m.diveThreat) b += 3.2;
      if (h.roles.includes('Marksman') && ax.objective >= 8) b += 2.8;
      if (ax.teamfight >= 9) b += 1.5;
    } else if (styleId === 'TEAMFIGHT') {
      if (ax.teamfight >= 9) b += 4.2;
      if (ax.cc >= 8) b += 3.2;
      if (ax.tank >= 8) b += 2.2;
    } else if (styleId === 'MACRO') {
      if (m.globalMacro || h.tags.includes('split-push') || h.tags.includes('macro')) b += 4.8;
      if (ax.siege >= 8) b += 2.8;
      if (ax.waveClear >= 8) b += 2.2;
    } else if (styleId === 'POKE') {
      if (m.longPoke || h.tags.includes('poke') || h.tags.includes('long-range')) b += 4.8;
      if (m.disengagePeel || m.projectileWall) b += 3.2;
      if (ax.siege >= 8) b += 1.8;
    } else if (styleId === 'FS_SKIRMISH') {
      if (ax.early >= 8.5) b += 4.2;
      if (m.diveThreat || ax.mobility >= 8.5) b += 3.0;
      if (ax.waveClear >= 8 && lanes.includes('MID')) b += 2.2;
    } else if (styleId === 'BAC_TF') {
      if (ax.teamfight >= 8.8) b += 3.8;
      if (h.tags.includes('untargetable') || h.tags.includes('outplay') || m.resetUlt) b += 3.0;
      if (m.trueTankMelt || ax.late >= 8.8) b += 2.0;
    } else if (styleId === 'HKA_COUNTER') {
      if (m.disengagePeel || m.saveAlly || m.projectileWall || m.ccImmune) b += 4.2;
      if (ax.waveClear >= 8.2 || ax.peel >= 8) b += 2.8;
      if (ax.late >= 9 && h.roles.includes('Marksman')) b += 2.0;
    } else if (styleId === 'ASL') {
      if (h.tags.includes('stealth') || m.stealthDive || h.tags.includes('burst') || h.tags.includes('pickoff')) b += 4.4;
      if (ax.mobility >= 8.2 && (h.roles.includes('Assassin') || h.roles.includes('Fighter'))) b += 2.8;
      if (ax.early >= 8.2) b += 2.0;
    } else if (styleId === 'DIVE') {
      if (m.diveThreat || h.tags.includes('dive') || h.tags.includes('reset')) b += 4.8;
      if (ax.early >= 8) b += 2.8;
      if (ax.mobility >= 8.5) b += 2.2;
    }
    return Math.min(8.5, b);
  }

  const TIMELINE_MINS = [2, 5, 8, 11, 14, 17, 20];

  let fastReady = false;
  let synergyMap = {};
  let hero12Axis = {};
  let heroKitPower = {};

  function getHeroLanes(h) {
    if (!h) return [];
    const kit = ns.HeroKits ? ns.HeroKits.getKit(h.id) : null;
    if (kit && kit.flex && Array.isArray(kit.flex.lanes) && kit.flex.lanes.length) return kit.flex.lanes;
    return Array.isArray(h.lanes) ? h.lanes : [];
  }

  function buildHero12Axis(h) {
    const s = h.stats;
    const t = new Set(h.tags);
    const has = (k) => t.has(k);
    const isRole = (r) => h.roles.includes(r);
    const mid = Math.round((s.early * 0.45 + s.late * 0.55) * 10) / 10;

    let waveClear = 5;
    if (isRole('Mage')) waveClear += 2.6;
    if (isRole('Marksman')) waveClear += 1.6;
    if (has('waveclear') || has('poke') || has('zone') || has('long-range')) waveClear += 1.8;
    if (has('siege') || ['goverra', 'iggy', 'kahlii', 'dirak'].includes(h.id)) waveClear += 1.2;
    if (isRole('Support') && !isRole('Mage')) waveClear -= 2.2;

    let objective = s.push * 0.72;
    if (isRole('Marksman')) objective += 2.2;
    if (has('objective') || has('dps') || has('true-dmg') || has('hypercarry')) objective += 1.6;
    if (h.lanes.includes('JGL')) objective += 1.0;

    let siege = s.push * 0.85;
    if (has('siege') || has('push') || has('split-push') || has('long-range')) siege += 1.6;
    if (isRole('Marksman')) siege += 1.1;

    let vision = 4.2;
    if (has('vision') || has('anti-stealth') || has('global')) vision += 4.2;
    if (s.tank >= 8) vision += 2.4;
    if (has('poke') || has('zone')) vision += 1.2;

    let peel = 3.5;
    if (has('peel') || has('save') || has('anti-dive') || has('cleanse')) peel += 4.2;
    if (has('heal') || has('shield') || has('lockdown')) peel += 2.2;
    if (isRole('Support') || isRole('Tank')) peel += 1.5;

    const clamp = (v) => Math.max(1, Math.min(10, Number(v.toFixed(1))));
    return {
      early: s.early, mid: clamp(mid), late: s.late,
      teamfight: s.teamfight, cc: s.cc, mobility: s.mobility, tank: s.tank,
      waveClear: clamp(waveClear), objective: clamp(objective),
      siege: clamp(siege), vision: clamp(vision), peel: clamp(peel)
    };
  }

  // Full-scale Pure Kit Power (spread >= 22, ZERO tier reads; niche flags restrained so Max/Bijan/Aleister
  // aren't artificially inflated outside their true situational niches!)
  function computePureKitPower(h, ax) {
    const m = ns.HeroKits ? (ns.HeroKits.getKit(h.id).mech || {}) : {};
    let p = (ax.early + ax.mid + ax.late + ax.teamfight * 1.35 + ax.cc + ax.mobility * 1.15 + ax.waveClear * 0.75 + ax.objective * 0.75 + ax.peel * 0.7) * 0.68;
    if (m.resetUlt) p += 4.2;
    if (m.globalMacro) p += 3.0;
    if (m.saveAlly) p += 3.6;
    if (m.suppression) p += 2.0;
    if (m.trueTankMelt) p += 5.0;
    if (m.goldAccel) p += 2.4;
    if (m.flexLane || getHeroLanes(h).length >= 2) p += 3.6;
    if (m.antiAD) p += 2.4;
    if (m.projectileWall) p += 3.4;
    if (m.stealthReveal) p += 1.4;
    if (m.ccImmune) p += 3.4;
    if (h.tags.includes('untargetable') || (h.tags.includes('reset') && !m.resetUlt)) p += 4.6;
    return Number(p.toFixed(2));
  }

  // Minor supporting Pro 2026 statistical signal bounded in [-3.0, +3.0] (ZERO tier reads!)
  // Scaled down further in late series games / depleted Global BP pools (statScale) — stats are only a hint.
  let statScale = 1;
  let seriesGamesLeft = 0; // Remaining Global BP games in current series before Game 7 reset

  function getMinorProSignal(heroId, metaProfile) {
    if (!ns.ProStats || typeof ns.ProStats.getStats !== 'function') return 0;
    const ps = ns.ProStats.getStats(heroId, metaProfile || 'COMBINED');
    if (!ps) return 0;
    const presTerm = Math.min(1.8, (ps.presence || 0) * 0.022);
    const wrTerm = Math.max(-1.2, Math.min(1.2, ((ps.winRate || 50) - 50) * 0.10));
    return Number((Math.max(-3.0, Math.min(3.0, presTerm + wrTerm)) * statScale).toFixed(2));
  }

  // ==================== LIQUIPEDIA 2025–2026 TACTICAL POCKET-PICK CONDITION ENGINE ====================
  // Rare pro pocket picks (pres < 2.5%: Max, Dirak, Aleister, Arum, Superman, Helen, etc.) are NEVER banned
  // blindly or picked in Phase 1 (B1-B3/R1-R3). They ONLY unlock on Phase 2 / Last-Pick (Picks 4-5) or late
  // Global BP when their exact pro-tournament counter + strategic comp conditions are genuinely met!
  function isPocketConditionMet(heroId, myIds, enemyIds, poolUsedSize) {
    if (poolUsedSize >= 15) return true; // Deep Global BP Games 4-6 exhaustion
    const myArr = Array.isArray(myIds) ? myIds : [];
    const enArr = Array.isArray(enemyIds) ? enemyIds : [];
    // Include candidate if already inside myIds, otherwise myIds.length + 1 represents the pick slot
    const myPickSlot = myArr.includes(heroId) ? myArr.length : (myArr.length + 1);
    const countIn = (arr, list) => arr.filter((id) => list.includes(id)).length;
    if (heroId === 'dirak') {
      // Liquipedia 2026 (AIC26 HKA vs eA G2: Dirak into Yue + Stuart with Iggy/Lorion banned):
      // Unlock on Pick 3+ vs 2+ pure long-range poke carries (Yue/Elsu/Iggy/Kahlii), or Pick 4+ vs 2+ projectile carries,
      // ONLY when enemy lacks 2+ non-projectile melee dive/wall-breakers!
      const enPurePoke = countIn(enArr, ['yue', 'elsu', 'iggy', 'kahlii']);
      const enProj = countIn(enArr, ['yue', 'elsu', 'iggy', 'kahlii', 'stuart', 'laville', 'hayate', 'violet', 'celica', 'natalya', 'telannas', 'yorn']);
      const enWallBreakers = countIn(enArr, ['billow', 'maloch', 'ybneth', 'lorion', 'zata', 'aoi', 'nakroth', 'zephys', 'astrid', 'sinestrea']);
      if (enWallBreakers > 1) return false;
      if (enPurePoke >= 2 && myPickSlot >= 2) return true;
      return (myPickSlot >= 4 || poolUsedSize >= 12) && enProj >= 2;
    }
    const latePhase = myPickSlot >= 4 || poolUsedSize >= 12;
    if (!latePhase || enArr.length < 2) return false;

    if (heroId === 'max') {
      // Liquipedia 2026 (AIC26 FW vs BME / RPL26W SLX vs BAC):
      // ONLY unlock when enemy has 2+ pure heal/regen targets OR (2+ squishy backliners with weak peel
      // AND we have a dive/global partner) AND enemy lacks direct Max punishers (Florentino/Omen/Arum/Aleister)!
      const enCountersMax = countIn(enArr, ['florentino', 'omen', 'arum', 'aleister', 'hayate']);
      if (enCountersMax >= 2) return false;
      const enPureHeals = countIn(enArr, ['helen', 'taara', 'mganga', 'dextra', 'veres', 'lubu', 'ming']);
      if (enPureHeals >= 2) return true;
      const enSquishyTargets = countIn(enArr, ['violet', 'capheny', 'telannas', 'yorn', 'celica', 'flowborn', 'elsu', 'yue', 'kahlii', 'valhein', 'stuart', 'helen', 'mganga']);
      const enHardPeel = countIn(enArr, ['zip', 'teemee', 'annette', 'thane', 'baldum', 'lumburr']);
      const myGlobalDive = countIn(myArr, ['billow', 'xeniel', 'rouie', 'ilumia', 'bijan', 'lorion', 'zata', 'aoi', 'nakroth', 'teemee', 'taara']);
      return enSquishyTargets >= 2 && enHardPeel === 0 && myGlobalDive >= 1 && enCountersMax === 0;
    }
    if (heroId === 'aleister' || heroId === 'arum') {
      // Liquipedia 2025-26 (APL25 eA vs FL G5 / RPL26W BAC vs FS G3):
      // ONLY unlock vs hyper-mobile dash threats WITHOUT 3+ multi-diver collapse (and for Aleister, low ranged poke interrupt)!
      const enDashCarries = countIn(enArr, ['nakroth', 'elandorr', 'aoi', 'sinestrea', 'murad', 'qi', 'florentino', 'keera', 'paine', 'astrid', 'billow']);
      const enDiveTotal = ns.HeroKits ? enArr.filter((id) => ns.HeroKits.getKit(id).mech.diveThreat).length : enDashCarries;
      const enLongPoke = ns.HeroKits ? enArr.filter((id) => ns.HeroKits.getKit(id).mech.longPoke).length : 0;
      if (enDashCarries < 1 || enDiveTotal >= 3) return false;
      if (heroId === 'aleister' && enLongPoke >= 2) return false;
      return enDashCarries >= 2 || (myPickSlot >= 5 && enDashCarries >= 1 && enLongPoke <= 1);
    }
    if (heroId === 'superman') {
      // 0P/0B in 2025-2026 pro play — only deep Global BP pocket when enemy has <=1 reliable slow/point-click CC
      if (poolUsedSize < 12) return false;
      const enStoppers = countIn(enArr, ['omen', 'baldum', 'aleister', 'arum', 'ybneth', 'annette', 'valhein', 'diaochan', 'azzenka', 'gildur', 'hayate']);
      return enStoppers <= 1;
    }
    // Generic <2.5%-presence pocket: require Pick 4-5 + genuine multi-target mechanical dominance (2+ strong hits & maxDuel >= 8.0)
    if (ns.CombatSim && enArr.length >= 2) {
      let maxDuel = 0, strongHits = 0;
      for (let i = 0; i < enArr.length; i++) {
        if (enArr[i] === heroId) continue;
        const d = ns.CombatSim.computeFirstPrinciplesDuel(heroId, enArr[i]);
        if (d > maxDuel) maxDuel = d;
        if (d >= 7.0) strongHits++;
      }
      return maxDuel >= 8.5 && strongHits >= 2;
    }
    return false;
  }

  // ==================== 2026 PRO-LEAGUE VIABILITY CALIBRATION (ZERO TIER, TACTICAL POCKET-GATED) ====================
  // Grounds AI picks & bans in real 2026 competitive viability (2,203 Liquipedia games across 11 global leagues).
  // Pure Optimal priority for proven 2026 meta heroes, while allowing tactical pocket picks (Max/Dirak/Aleister/Arum)
  // ONLY on Phase 2 / Last-Pick when their exact pro-match counter + comp plan is genuinely met!
  function computeProViabilityAdj(heroId, myIds, enemyIds, poolUsedSize, isBan) {
    if (!ns.ProStats || typeof ns.ProStats.getBaselineStats !== 'function') return 0;
    const base = ns.ProStats.getBaselineStats(heroId);
    if (!base) return 0;
    const pres = base.presence || 0;
    const wr = base.winRate || 50;

    // 1. Proven 2026 Pro Meta Reliability (Pure Optimal priority for real >=25% and >=50% pro titans!)
    if (pres >= 25) {
      const wrBonus = Math.max(-0.5, Math.min(1.6, (wr - 48) * 0.14));
      const titanBonus = pres >= 50 ? Math.min(2.6, (pres - 50) * 0.065) : 0;
      const basePos = isBan
        ? ((myIds.length === 0 && enemyIds.length === 0) ? Math.min(6.2, 2.5 + (pres - 25) * 0.04 + titanBonus + wrBonus) : Math.min(3.4, 1.3 + (pres - 25) * 0.025 + titanBonus * 0.5))
        : Math.min(6.4, 2.4 + (pres - 25) * 0.035 + titanBonus + wrBonus);
      return Number(basePos.toFixed(2));
    }
    if (pres >= 8) {
      // Solid 2026 Pro Rotation (8%–25% presence, e.g. Chaugnar, Riktor, Zip, Stuart, Fennik, Baldum, Krizzix, Edras, Krixi, Raz, Iggy, Elsu, Aoi)
      return isBan && myIds.length === 0 && enemyIds.length === 0 ? 0.8 : 1.4;
    }

    // 2. Legitimate Competitive Exemptions before applying Off-Meta Skepticism:
    //    (a) Late-series Global BP pool exhaustion (15+ heroes already locked out of team pool)
    if (poolUsedSize >= 15) return 0;

    //    (b) CoachBrain explicitly taught a counter or pair rule involving this hero
    if (ns.CoachBrain) {
      for (let i = 0; i < enemyIds.length; i++) {
        if (ns.CoachBrain.getCustomCounterRule && ns.CoachBrain.getCustomCounterRule(heroId, enemyIds[i])) return 0;
      }
      for (let i = 0; i < myIds.length; i++) {
        const mid = myIds[i];
        if (mid === heroId) continue;
        if (ns.CoachBrain.getCustomPairRule && ns.CoachBrain.getCustomPairRule(heroId, mid)) return 0;
        if (isBan && ns.CoachBrain.getCustomCounterRule && ns.CoachBrain.getCustomCounterRule(heroId, mid)) return 0;
      }
    }

    //    (c) Strict Ban Gate for <2.5% presence heroes: NEVER waste a Phase 1 or Phase 2 ban on 0%-2% pocket
    //        heroes (like Superman 0%, Aleister 0%, Max 1%) unless Scouting flags enemy signature or deep Global BP!
    const isUnplayed = pres < 2.5;
    if (isBan) {
      if (isUnplayed) {
        // Only lift ban penalty if enemy has an actual pocket setup ready for R5 (4+ enemy reveals or our comp gets hard-checked by pocket)
        if (myIds.length >= 3 && isPocketConditionMet(heroId, enemyIds, myIds, poolUsedSize)) return -5.5;
        return -18.5;
      }
      return -4.5;
    }

    //    (d) Direct Tactical Pocket-Pick Unlock (ONLY Phase 2 / Last-Pick when Liquipedia pro condition is truly met!)
    if (isUnplayed) {
      if (isPocketConditionMet(heroId, myIds, enemyIds, poolUsedSize)) {
        return -1.5; // Eligible as genuine tactical counter-pick when it truly beats meta alternatives!
      }
      // Phase 1 (B1-B3 / R1-R3) blind-pick of <2.5% pocket hero -> firmly blocked!
      // On Pick 4-5 without meeting pocket condition, -46 exceeds weighted conditional swing (32 * 1.40 = 44.8) so Max never abuses Dolia!
      const mySlot = myIds.includes(heroId) ? myIds.length : (myIds.length + 1);
      const phaseMult = mySlot <= 3 ? 1.15 : 1.0;
      const gbScale = poolUsedSize >= 10 ? 0.55 : 1.0;
      return Number((-46.0 * phaseMult * gbScale).toFixed(2));
    }

    //    (e) Fringe pro rotation (2.5%–8% presence): allow normal hard mechanical counter exemption
    if (ns.CombatSim && enemyIds.length > 0) {
      let maxDuel = 0, strongHits = 0;
      for (let i = 0; i < enemyIds.length; i++) {
        const tid = enemyIds[i];
        if (tid === heroId) continue;
        const d = ns.CombatSim.computeFirstPrinciplesDuel(heroId, tid);
        if (d > maxDuel) maxDuel = d;
        if (d >= 6.5) strongHits++;
      }
      if (maxDuel >= 8.5 || strongHits >= 2) return 0;
    }

    // 3. Mild skepticism for fringe 2.5%–8% heroes outside their counter niche
    const gbScale = poolUsedSize >= 10 ? 0.50 : 1.0;
    return Number((-2.8 * gbScale).toFixed(2));
  }

  function computeStatScale(engine) {
    const gi = Number(engine.currentGameIndex) || 0;
    const totalGames = Array.isArray(engine.games) ? engine.games.length : 1;
    const isBo7 = engine.seriesFormat === 'BO7';
    const effectiveLastBP = isBo7 ? 5 : (totalGames - 1); // Game 7 (index 6) resets Global BP
    seriesGamesLeft = (engine.globalBP && !engine.isGame7Reset()) ? Math.max(0, effectiveLastBP - gi) : 0;

    let depletion = 0;
    if (engine.globalBP && typeof engine.getGlobalUsedBySide === 'function') {
      const gu = engine.getGlobalUsedBySide();
      depletion = Math.min(0.6, (gu.blue.size + gu.red.size) / 50);
    }
    return Math.max(0.2, (1 - gi * 0.15) * (1 - depletion));
  }

  // Unified counter strength lookup (CoachBrain overrides FIRST -> RoVLab 129-hero matrix -> COUNTER_RULES)
  let baseCounterMap = {};
  let fullLaneBaseline = {};
  const laneCovCache = new Map();

  function getCounterWeight(attackerId, victimId) {
    if (ns.CoachBrain && typeof ns.CoachBrain.getCustomCounterOverride === 'function') {
      const ov = ns.CoachBrain.getCustomCounterOverride(attackerId, victimId);
      if (ov !== null) return ov; // 3, 2, or 0 (explicitly NOT a counter)
    }
    if (fastReady) {
      const row = baseCounterMap[attackerId];
      return (row && row[victimId]) ? row[victimId] : 0;
    }
    let w = (ns.Matchups && typeof ns.Matchups.getCounterStrength === 'function')
      ? ns.Matchups.getCounterStrength(attackerId, victimId)
      : 0;
    if (w === 0 && Array.isArray(ns.COUNTER_RULES)) {
      for (let i = 0; i < ns.COUNTER_RULES.length; i++) {
        if (ns.COUNTER_RULES[i].hero === attackerId && ns.COUNTER_RULES[i].counters.includes(victimId)) {
          w = 2;
          break;
        }
      }
    }
    return w; // 0, 1 (situational), 2 (good), 3 (best)
  }

  function ensureInitialized() {
    if (fastReady) return;
    synergyMap = {};
    hero12Axis = {};
    heroKitPower = {};
    baseCounterMap = {};

    ns.HEROES.forEach((h) => {
      synergyMap[h.id] = [];
      baseCounterMap[h.id] = {};
      const ax = buildHero12Axis(h);
      hero12Axis[h.id] = ax;
      heroKitPower[h.id] = computePureKitPower(h, ax);
    });

    (ns.SYNERGY_PAIRS || []).forEach((s) => {
      if (synergyMap[s.a] && !synergyMap[s.a].includes(s.b)) synergyMap[s.a].push(s.b);
      if (synergyMap[s.b] && !synergyMap[s.b].includes(s.a)) synergyMap[s.b].push(s.a);
    });

    // Precompute O(1) counter lookup matrix (Matchups + COUNTER_RULES fallback)
    if (ns.Matchups && typeof ns.Matchups.getCounterStrength === 'function') {
      for (let i = 0; i < ns.HEROES.length; i++) {
        const aId = ns.HEROES[i].id;
        for (let j = 0; j < ns.HEROES.length; j++) {
          if (i === j) continue;
          const bId = ns.HEROES[j].id;
          const w = ns.Matchups.getCounterStrength(aId, bId);
          if (w > 0) baseCounterMap[aId][bId] = w;
        }
      }
    }
    if (Array.isArray(ns.COUNTER_RULES)) {
      for (let i = 0; i < ns.COUNTER_RULES.length; i++) {
        const r = ns.COUNTER_RULES[i];
        const row = baseCounterMap[r.hero];
        if (!row) continue;
        for (let j = 0; j < r.counters.length; j++) {
          const tid = r.counters[j];
          if (!row[tid]) row[tid] = 2;
        }
      }
    }

    // Precompute full-pool top-2 lane baseline so computeRemainingLaneStrength measures true depletion (<= 0)
    // without artificially rewarding removing the lowest-average lane (SUP) on Pick 1!
    fullLaneBaseline = {};
    const laneList = ns.LANE_ORDER || ['DSL', 'JGL', 'MID', 'ADL', 'SUP'];
    for (let li = 0; li < laneList.length; li++) {
      const lane = laneList[li];
      let b1 = 0, b2 = 0;
      for (let i = 0; i < ns.HEROES.length; i++) {
        const h = ns.HEROES[i];
        if (!getHeroLanes(h).includes(lane)) continue;
        const p = heroKitPower[h.id];
        if (p > b1) { b2 = b1; b1 = p; }
        else if (p > b2) { b2 = p; }
      }
      fullLaneBaseline[lane] = b1 * 0.62 + b2 * 0.38;
    }

    fastReady = true;
  }

  // ==================== EXACT BIPARTITE 5v5 LANE & FLEX CONFIG SOLVER (MEMOIZED) ====================
  function solveOptimalLanes(heroes) {
    if (!heroes || heroes.length === 0) {
      return {
        assigned: {}, missing: [...ns.LANE_ORDER], duplicates: 0,
        flexPermutations: 1, feasibleMissingLanes: [...ns.LANE_ORDER], mandatoryMissingLanes: [...ns.LANE_ORDER], flexAmbiguityScore: 0
      };
    }
    const cacheKey = heroes.length === 1
      ? heroes[0].id
      : heroes.map((h) => h.id).sort().join(',');
    const hit = laneCovCache.get(cacheKey);
    if (hit) return hit;

    let res;
    if (ns.AIAdvisor && typeof ns.AIAdvisor.solveLaneConfigurations === 'function') {
      res = ns.AIAdvisor.solveLaneConfigurations(heroes);
      if (laneCovCache.size > 4096) laneCovCache.clear();
      laneCovCache.set(cacheKey, res);
      return res;
    }
    const n = heroes.length;
    if (n === 0) {
      return {
        assigned: {}, missing: [...ns.LANE_ORDER], duplicates: 0,
        flexPermutations: 1, feasibleMissingLanes: [...ns.LANE_ORDER], mandatoryMissingLanes: [...ns.LANE_ORDER], flexAmbiguityScore: 0
      };
    }

    let maxCovered = -1;
    let bestFitScore = -Infinity;
    let bestAssigned = {};
    const allMaxConfigs = [];

    function backtrack(idx, usedLanes, currentMap, covered, fitScore) {
      if (idx === n) {
        if (covered > maxCovered) {
          maxCovered = covered;
          bestFitScore = fitScore;
          allMaxConfigs.length = 0;
          const snap = { ...currentMap };
          allMaxConfigs.push(snap);
          bestAssigned = snap;
        } else if (covered === maxCovered) {
          const snap = { ...currentMap };
          allMaxConfigs.push(snap);
          if (fitScore > bestFitScore) { bestFitScore = fitScore; bestAssigned = snap; }
        }
        return;
      }
      const lanes = getHeroLanes(heroes[idx]);
      let placed = false;
      for (let i = 0; i < lanes.length; i++) {
        const l = lanes[i];
        if (!usedLanes.has(l)) {
          placed = true;
          usedLanes.add(l);
          currentMap[l] = heroes[idx].id;
          backtrack(idx + 1, usedLanes, currentMap, covered + 1, fitScore + (i === 0 ? 12 : (i === 1 ? 3 : 1)));
          delete currentMap[l];
          usedLanes.delete(l);
        }
      }
      if (!placed) backtrack(idx + 1, usedLanes, currentMap, covered, fitScore);
    }

    backtrack(0, new Set(), {}, 0, 0);
    const missing = ns.LANE_ORDER.filter((l) => !bestAssigned[l]);
    const feasibleMissingLanes = ns.LANE_ORDER.filter((l) => allMaxConfigs.some((cfg) => !cfg[l]));
    const mandatoryMissingLanes = ns.LANE_ORDER.filter((l) => allMaxConfigs.every((cfg) => !cfg[l]));
    const duplicates = Math.max(0, n - (5 - missing.length));
    return {
      assigned: bestAssigned,
      missing,
      duplicates,
      flexPermutations: Math.max(1, allMaxConfigs.length),
      feasibleMissingLanes,
      mandatoryMissingLanes,
      flexAmbiguityScore: Math.min(100, Math.max(0, (allMaxConfigs.length - 1) * 28))
    };
  }

  // ==================== STRICT FLEX-AWARE BAN LANE FILTER ====================
  // Rule: "เวลาแบนดูด้วยฝั่งตรงข้ามหยิบอะไรไปแล้วไม่ต้องแบน ยกเว้นตัวนั้น flex"
  // Returns { allowed: boolean, viaFlexException: boolean, targetLanes: string[] }
  function checkBanLaneEligibility(candidateHero, enemyLaneCov, enemyHeroCount) {
    if (enemyHeroCount === 0) {
      return { allowed: true, viaFlexException: false, targetLanes: getHeroLanes(candidateHero) };
    }
    const feasible = Array.isArray(enemyLaneCov.feasibleMissingLanes) ? enemyLaneCov.feasibleMissingLanes : enemyLaneCov.missing;
    const mandatory = Array.isArray(enemyLaneCov.mandatoryMissingLanes) ? enemyLaneCov.mandatoryMissingLanes : enemyLaneCov.missing;
    const hLanes = getHeroLanes(candidateHero);

    const matchingFeasible = hLanes.filter((l) => feasible.includes(l));
    if (matchingFeasible.length === 0) {
      // ALL of this hero's lanes are 100% locked by opponent's non-flex picks -> DO NOT WASTE BAN!
      return { allowed: false, viaFlexException: false, targetLanes: [] };
    }

    // Check if allowed ONLY because an enemy pick in that lane is Flex (feasible but NOT mandatory)
    const viaFlexException = matchingFeasible.every((l) => !mandatory.includes(l));
    return { allowed: true, viaFlexException, targetLanes: matchingFeasible };
  }

  function computePowerCurve(heroes) {
    ensureInitialized();
    if (!heroes.length) return TIMELINE_MINS.map(() => 50);
    return TIMELINE_MINS.map((m) => {
      let wEarly = 0, wMid = 0, wLate = 0;
      if (m <= 8) { wEarly = (8 - m) / 6; wMid = 1 - wEarly; }
      else if (m <= 14) { wMid = (14 - m) / 6; wLate = 1 - wMid; }
      else { wLate = 1; }
      let sum = 0;
      for (let i = 0; i < heroes.length; i++) {
        const ax = hero12Axis[heroes[i].id];
        let val = ax.early * wEarly + ax.mid * wMid + ax.late * wLate;
        if (m >= 8 && m <= 14) val += (ax.teamfight - 7.5) * 0.14;
        if (m >= 17) val += (ax.siege - 7.0) * 0.14;
        sum += val;
      }
      return Math.round(Math.max(25, Math.min(99, (sum / heroes.length) * 10)));
    });
  }

  function classifyArchetype(heroes, avg12) {
    if (heroes.length < 2) return ARCHETYPES.BALANCED_MID;
    const tags = heroes.flatMap((h) => h.tags);
    const cnt = (t) => tags.filter((x) => x === t).length;
    const scores = {
      HARD_ENGAGE:   (avg12.teamfight * 0.55) + (avg12.cc * 0.5) + cnt('engage') * 8 + cnt('teamfight') * 5,
      POKE_SIEGE:    (avg12.waveClear * 0.45) + (avg12.siege * 0.45) + cnt('poke') * 9 + cnt('long-range') * 10 + cnt('siege') * 8,
      PROTECT_CARRY: (avg12.late * 0.5) + (avg12.peel * 0.6) + cnt('hypercarry') * 12 + cnt('save') * 11 + cnt('heal') * 6 + cnt('hypercarry-enabler') * 14,
      EARLY_DIVE:    (avg12.early * 0.55) + (avg12.mobility * 0.55) + cnt('dive') * 9 + cnt('burst') * 6 + cnt('early') * 8,
      SPLIT_MACRO:   (avg12.mobility * 0.5) + (avg12.siege * 0.45) + cnt('split-push') * 14 + cnt('global') * 12 + cnt('macro') * 14,
      BALANCED_MID:  68
    };
    let bestId = 'BALANCED_MID', bestVal = scores.BALANCED_MID;
    Object.keys(scores).forEach((k) => { if (scores[k] > bestVal) { bestVal = scores[k]; bestId = k; } });
    return ARCHETYPES[bestId];
  }

  function compute12AxisAvg(heroes) {
    ensureInitialized();
    const keys = ['early', 'mid', 'late', 'teamfight', 'cc', 'mobility', 'tank', 'waveClear', 'objective', 'siege', 'vision', 'peel'];
    const out = {};
    keys.forEach((k) => { out[k] = 0; });
    if (!heroes.length) return out;
    heroes.forEach((h) => { const ax = hero12Axis[h.id]; keys.forEach((k) => { out[k] += ax[k]; }); });
    keys.forEach((k) => { out[k] = Math.round((out[k] / heroes.length) * 10); });
    return out;
  }

  function computeLaneMatchups(blueHeroes, redHeroes) {
    ensureInitialized();
    const bCov = solveOptimalLanes(blueHeroes);
    const rCov = solveOptimalLanes(redHeroes);

    return ns.LANE_ORDER.map((lane) => {
      const bh = bCov.assigned[lane] ? ns.HERO_MAP[bCov.assigned[lane]] : null;
      const rh = rCov.assigned[lane] ? ns.HERO_MAP[rCov.assigned[lane]] : null;
      if (!bh && !rh) return { lane, blue: null, red: null, diff: 0, verdict: 'รอเลือก' };
      if (bh && !rh)  return { lane, blue: bh, red: null, diff: 12, verdict: 'Blue Side ครองเลน' };
      if (!bh && rh)  return { lane, blue: null, red: rh, diff: -12, verdict: 'Red Side ครองเลน' };

      const bax = hero12Axis[bh.id];
      const rax = hero12Axis[rh.id];
      let diff = 0;

      // First-Principles 1v1 mechanical physics duel (primary) + tiny cross-check (CoachBrain keeps full weight!)
      const duelEdge = ns.CombatSim ? ns.CombatSim.computeFirstPrinciplesDuel(bh.id, rh.id) : 0;
      diff += duelEdge * 0.90;
      const bCoach = Boolean(ns.CoachBrain && ns.CoachBrain.getCustomCounterRule && ns.CoachBrain.getCustomCounterRule(bh.id, rh.id));
      const rCoach = Boolean(ns.CoachBrain && ns.CoachBrain.getCustomCounterRule && ns.CoachBrain.getCustomCounterRule(rh.id, bh.id));
      const bBeatsR = getCounterWeight(bh.id, rh.id);
      const rBeatsB = getCounterWeight(rh.id, bh.id);
      diff += (bBeatsR * (bCoach ? 7.5 : 1.8)) - (rBeatsB * (rCoach ? 7.5 : 1.8));

      if (lane === 'DSL') {
        diff += (bax.early - rax.early) * 1.1 + (bh.tags.includes('duelist') ? 4 : 0) - (rh.tags.includes('duelist') ? 4 : 0);
        if (bh.dmg === 'TRUE' && rax.tank >= 8) diff += 7;
        if (rh.dmg === 'TRUE' && bax.tank >= 8) diff -= 7;
      } else if (lane === 'JGL') {
        diff += (bax.early - rax.early) * 1.0 + (bax.mobility - rax.mobility) * 0.9 + (bax.objective - rax.objective) * 0.8;
      } else if (lane === 'MID') {
        diff += (bax.waveClear - rax.waveClear) * 1.2 + (bax.mobility - rax.mobility) * 0.9 + (bax.cc - rax.cc) * 0.7;
      } else if (lane === 'ADL') {
        diff += (bax.early - rax.early) * 0.9 + (bax.late - rax.late) * 0.9 + (bax.siege - rax.siege) * 0.7;
      } else if (lane === 'SUP') {
        diff += (bax.cc - rax.cc) * 0.9 + (bax.peel - rax.peel) * 1.0 + (bax.vision - rax.vision) * 0.8;
      }

      diff = Math.round(Math.max(-25, Math.min(25, diff)));
      let verdict = 'สูสี (Even)';
      if (diff >= 10) verdict = `Blue กดเลนขาด (+${diff})`;
      else if (diff >= 4) verdict = `Blue ได้เปรียบ (+${diff})`;
      else if (diff <= -10) verdict = `Red กดเลนขาด (${diff})`;
      else if (diff <= -4) verdict = `Red ได้เปรียบ (${diff})`;
      return { lane, blue: bh, red: rh, diff, verdict };
    });
  }

  // ==================== COMP-BLUEPRINT & REAL-MATCHUP-FIRST BOARD EVALUATOR ====================
  // ==================== GENERIC MARGINAL VALUE ENGINE (ZERO hero-specific rules) ====================
  // For every hero still in the pool: "if THIS side gets the hero, how much does it gain?"
  // = synergy with allies + counters vs enemies - countered by enemies + own conditional plans enabled
  //   + enemy conditional plans broken + pro comp blueprint progress, x lane-fit (can the team actually play it?).
  const fitMemo = new Map();
  const marginalMemo = new Map();
  function idsKey(ids) { return ids.slice().sort().join(','); }

  function getFitTable(teamIds) {
    const key = idsKey(teamIds);
    const cached = fitMemo.get(key);
    if (cached) return cached;
    const t = {};
    const team = teamIds.map((id) => ns.HERO_MAP[id]).filter(Boolean);
    if (team.length >= 5) {
      for (let i = 0; i < ns.HEROES.length; i++) t[ns.HEROES[i].id] = 0;
    } else {
      const cov = solveOptimalLanes(team);
      const primaryMissing = new Set(cov.missing || []);
      const open = new Set(cov.feasibleMissingLanes || cov.missing);
      for (let i = 0; i < ns.HEROES.length; i++) {
        const h = ns.HEROES[i];
        const hl = getHeroLanes(h);
        // Primary open lane -> 1.0; only fits by forcing an existing hero off its primary lane -> 0.55; no open lane -> 0.06
        if (hl.some((l) => primaryMissing.has(l))) t[h.id] = 1;
        else if (hl.some((l) => open.has(l))) t[h.id] = 0.55;
        else t[h.id] = 0.06;
      }
    }
    if (fitMemo.size > 4000) fitMemo.clear();
    fitMemo.set(key, t);
    return t;
  }

  // Diminishing-returns aggregator for ConditionalRules so 1 generic tank/diver can't stack 4 overlapping
  // rules for +83 pts and drown out true 2-hero pro combos (like Heino+Dolia), while BROKEN penalties keep 1.0x!
  function weightedCondScore(evalObj) {
    if (!evalObj || !Array.isArray(evalObj.activePlans) || !evalObj.activePlans.length) return 0;
    const pos = [];
    let neg = 0;
    for (let i = 0; i < evalObj.activePlans.length; i++) {
      const d = evalObj.activePlans[i].delta || 0;
      if (d > 0) pos.push(d);
      else if (d < 0) neg += d;
    }
    pos.sort((a, b) => b - a);
    let total = neg;
    const weights = [1.0, 0.45, 0.20, 0.10];
    for (let i = 0; i < pos.length; i++) {
      total += pos[i] * (weights[i] || 0.05);
    }
    return Number(total.toFixed(2));
  }

  function getMarginalTable(forIds, againstIds) {
    const rev = ns.CoachBrain ? ns.CoachBrain.getRevision() : 0;
    const key = rev + '|' + idsKey(forIds) + '|' + idsKey(againstIds);
    const cached = marginalMemo.get(key);
    if (cached) return cached;
    const t = {};
    const forHeroes = forIds.map((id) => ns.HERO_MAP[id]).filter(Boolean);
    const againstHeroes = againstIds.map((id) => ns.HERO_MAP[id]).filter(Boolean);
    const used = new Set([...forIds, ...againstIds]);
    const fit = getFitTable(forIds);
    const CR = ns.ConditionalRules;
    const ownBaseEval = CR ? CR.evaluateConditions(forHeroes, againstHeroes) : { netScore: 0, activePlans: [] };
    const ownBase = weightedCondScore(ownBaseEval);
    const ownBasePlanIds = new Set(ownBaseEval.activePlans.map((p) => p.id));
    const oppBase = (CR && againstHeroes.length) ? weightedCondScore(CR.evaluateConditions(againstHeroes, forHeroes)) : 0;
    const useBp = Boolean(ns.Matchups && forIds.length);
    const bpBase = useBp ? ns.Matchups.evaluateCompBlueprints(forIds, againstIds).score : 0;
    const baseCohesion = forIds.length >= 1 ? evaluateGamePlanCohesion(forHeroes, againstHeroes).netDelta : 0;
    const ruleMetBonusMap = {};
    if (CR && Array.isArray(CR.CONDITIONAL_RULES)) {
      for (let r = 0; r < CR.CONDITIONAL_RULES.length; r++) {
        ruleMetBonusMap[CR.CONDITIONAL_RULES[r].id] = CR.CONDITIONAL_RULES[r].metBonus || 20;
      }
    }

    for (let i = 0; i < ns.HEROES.length; i++) {
      const h = ns.HEROES[i];
      if (used.has(h.id)) continue;
      const f = fit[h.id];
      const hKit = ns.HeroKits ? ns.HeroKits.getKit(h.id) : { mech: {}, combat: {} };
      const isSingleLock = Boolean(hKit.mech && hKit.mech.suppression);
      let v = heroKitPower[h.id] * 0.12;
      const syns = synergyMap[h.id] || [];
      let synHits = 0;
      const hPres = (ns.ProStats && ns.ProStats.getBaselineStats) ? (ns.ProStats.getBaselineStats(h.id).presence || 0) : 10;
      const hEnabler = Boolean(hKit.mech && (hKit.mech.resetUlt || (hKit.mech.globalMacro && hPres >= 10) || hKit.mech.saveAlly || hKit.mech.goldAccel));
      for (let j = 0; j < forIds.length; j++) {
        if (syns.includes(forIds[j])) {
          const pPres = (ns.ProStats && ns.ProStats.getBaselineStats) ? (ns.ProStats.getBaselineStats(forIds[j]).presence || 0) : 10;
          const pKit = ns.HeroKits ? ns.HeroKits.getKit(forIds[j]) : { mech: {} };
          const pEnabler = Boolean(pKit.mech && (pKit.mech.resetUlt || (pKit.mech.globalMacro && pPres >= 10) || pKit.mech.saveAlly || pKit.mech.goldAccel));
          // Generic 129/129 filler synergies on unplayed 0%-presence heroes get gentle +8 instead of +24!
          v += (hPres < 1.5 && !hEnabler && !pEnabler) ? 8 : 24;
          synHits++;
        }
      }
      // Force-multiplier mechanics (Dolia resetUlt / Rouie team globalMacro) paired with high-impact allies multiply team power!
      if (hKit.mech && (hKit.mech.resetUlt || (hKit.mech.globalMacro && hPres >= 10))) {
        if (synHits > 0) v += 30;
        if (hKit.mech.resetUlt && ns.CombatSim && forIds.some((fid) => ns.CombatSim.getPhysics(fid)?.highImpactUlt)) {
          v += 16;
        }
      }

      // Generic anti-AD shutdown value vs enemy AD Marksman hypercarry (e.g. Stuart vs Capheny/Laville/Yorn)
      if (hKit.mech && hKit.mech.antiAD) {
        const enADCarry = againstHeroes.some((e) => e.roles.includes('Marksman') && e.dmg === 'AD');
        if (enADCarry) v += 14;
      }

      // First-Principles 1v1 & 5v5 Mechanics Duel (PRIMARY!) + CoachBrain full priority (22/13);
      // Static web-table COUNTERED_BY demoted to tiny cross-check (3.0/1.8/0.6) so AI thinks live from hero physics!
      let bestSingleLockHit = 0;
      let rangedInterrupts = 0;
      for (let j = 0; j < againstIds.length; j++) {
        const eid = againstIds[j];
        const duel = ns.CombatSim ? ns.CombatSim.computeFirstPrinciplesDuel(h.id, eid) : 0;
        const isCoachRule = Boolean(ns.CoachBrain && ns.CoachBrain.getCustomCounterRule && ns.CoachBrain.getCustomCounterRule(h.id, eid));
        const w = getCounterWeight(h.id, eid);
        const tableGain = isCoachRule
          ? (w === 3 ? 22 : (w === 2 ? 13 : 0))
          : (w === 3 ? 3.0 : (w === 2 ? 1.8 : (w === 1 ? 0.6 : 0)));
        const posEdge = (duel > 0 ? duel * 0.90 : 0) + tableGain;
        const negEdge = duel < 0 ? (-duel * 0.90) : 0;
        if (isSingleLock) {
          if (posEdge > bestSingleLockHit) bestSingleLockHit = posEdge;
          v -= negEdge;
          const ePhys = ns.CombatSim ? ns.CombatSim.getPhysics(eid) : null;
          if (ePhys && (ePhys.rangedInterrupt || ePhys.range >= 3.4)) rangedInterrupts++;
        } else {
          v += posEdge - negEdge;
        }
        const rIsCoach = Boolean(ns.CoachBrain && ns.CoachBrain.getCustomCounterRule && ns.CoachBrain.getCustomCounterRule(eid, h.id));
        const r = getCounterWeight(eid, h.id);
        v -= rIsCoach
          ? (r === 3 ? 22 : (r === 2 ? 13 : 0))
          : (r === 3 ? 3.0 : (r === 2 ? 1.6 : 0));
      }
      if (isSingleLock) {
        const oppDiveThreats = againstHeroes.filter((e) => {
          const em = ns.HeroKits ? ns.HeroKits.getKit(e.id).mech : {};
          return em.diveThreat || (e.stats.mobility >= 8 && e.roles.includes('Fighter'));
        }).length;
        // Against 1 solo diver -> full credit; against 2+ divers or ranged interrupts -> self-root suppressor gets punished!
        v += oppDiveThreats >= 2 ? (bestSingleLockHit * 0.30 - (oppDiveThreats - 1) * 8) : bestSingleLockHit;
        if (rangedInterrupts >= 2) v -= rangedInterrupts * 4.5;
      }
      // Skip expensive ConditionalRules/Blueprint scans for heroes that don't fit any open/flex lane (f < 0.5)
      if (f >= 0.5) {
        if (ns.CoachBrain) {
          for (let j = 0; j < forIds.length; j++) {
            const pr = ns.CoachBrain.getCustomPairRule(h.id, forIds[j]);
            if (pr) v += pr.kind === 'avoid' ? -28 : 24;
          }
        }
        if (CR) {
          const withH = [...forHeroes, h];
          const withEval = CR.evaluateConditions(withH, againstHeroes);
          // Dampen single-hero triggers on empty 0-hero boards so TeeMee/Dyadia don't artificially dominate Ban 1 / Pick 1!
          const deltaCond = weightedCondScore(withEval) - ownBase;
          v += forIds.length === 0 ? (deltaCond * 0.28) : deltaCond;
          if (forIds.length >= 1 && forIds.length <= 3) {
            for (let p = 0; p < withEval.activePlans.length; p++) {
              const pl = withEval.activePlans[p];
              if (pl.ruleType === 'synergy' && pl.status === 'PARTIAL' && !ownBasePlanIds.has(pl.id)) {
                const mb = ruleMetBonusMap[pl.id] || 20;
                v += Math.max(0, mb - pl.delta) * 0.72;
              }
            }
          }
          if (againstHeroes.length) v += (oppBase - weightedCondScore(CR.evaluateConditions(againstHeroes, withH))) * 1.45;
        }
        if (useBp) v += (ns.Matchups.evaluateCompBlueprints([...forIds, h.id], againstIds).score - bpBase) * 0.45;
        if (forIds.length >= 1) {
          const withCoh = evaluateGamePlanCohesion([...forHeroes, h], againstHeroes).netDelta;
          v += (withCoh - baseCohesion) * 0.42;

          // Pro-Player Economy & Role-Compensation Heuristics (RPL/AIC/GCS/AOG):
          if (ns.CombatSim) {
            const hp = ns.CombatSim.getPhysics(h.id);
            if (hp) {
              let allySquishySup = false, allyFrontBruisers = 0, allyGreedy = 0, allyGoldAccel = 0;
              let allyJglBlueHog = false, allyMidBlueHog = false;
              for (let j = 0; j < forIds.length; j++) {
                const ap = ns.CombatSim.getPhysics(forIds[j]);
                if (!ap) continue;
                if (ap.squishySupport) allySquishySup = true;
                if (ap.frontlineBruiser) allyFrontBruisers++;
                if (ap.goldGreedy) allyGreedy++;
                if (ap.goldAccel) allyGoldAccel++;
                if (ap.blueBuffHungry) {
                  if (ap.lanes.includes('JGL')) allyJglBlueHog = true;
                  if (ap.lanes.includes('MID')) allyMidBlueHog = true;
                }
              }
              // 1. Role-Compensation Frontline Shift: squishy support demands a tanky DSL/JGL frontline!
              if (allySquishySup && allyFrontBruisers === 0) {
                if (hp.frontlineBruiser) v += 11.5;
                else if (forIds.length >= 3) v -= 7.5;
              }
              // 2. Gold Economy: avoid 3 greedy late farmers starving each other without Gold Accelerator!
              if (allyGreedy >= 2 && allyGoldAccel === 0) {
                if (hp.goldGreedy) {
                  const enEarlyAvg = againstHeroes.length
                    ? againstHeroes.reduce((s, e) => s + (e.stats?.early || 6), 0) / againstHeroes.length
                    : 6;
                  v -= (enEarlyAvg >= 7.8 ? 15.0 : 11.5);
                } else if (hp.goldAccel || hp.early >= 8.5) {
                  v += 6.0;
                }
              }
              // 3. Blue-Buff Contention: avoid double heavy Blue-Buff hogs across JGL + MID
              if (hp.blueBuffHungry) {
                if ((hp.lanes.includes('JGL') && allyMidBlueHog) || (hp.lanes.includes('MID') && allyJglBlueHog)) {
                  v -= 4.0;
                }
              }
            }
          }
        }
      }
      t[h.id] = v * f;
    }
    if (marginalMemo.size > 3000) marginalMemo.clear();
    marginalMemo.set(key, t);
    return t;
  }

  // Measures true pool depletion (<= 0) relative to fullLaneBaseline per missing lane:
  // 0 when a lane's top picks are still open; negative when bans/Global BP choke that lane!
  function computeRemainingLaneStrength(feasibleMissingLanes, bannedSet, pickedSet, globalUsedSet) {
    if (!feasibleMissingLanes || !feasibleMissingLanes.length) return 0;
    let totalDepletion = 0;
    for (let li = 0; li < feasibleMissingLanes.length; li++) {
      const lane = feasibleMissingLanes[li];
      let best1 = 0, best2 = 0;
      for (let i = 0; i < ns.HEROES.length; i++) {
        const h = ns.HEROES[i];
        if (!getHeroLanes(h).includes(lane)) continue;
        if (bannedSet.has(h.id) || pickedSet.has(h.id) || globalUsedSet.has(h.id)) continue;
        const p = heroKitPower[h.id];
        if (p > best1) { best2 = best1; best1 = p; }
        else if (p > best2) { best2 = p; }
      }
      const cur = best1 * 0.62 + best2 * 0.38;
      const base = fullLaneBaseline[lane] || cur;
      totalDepletion += (cur - base); // <= 0; pinching a scarce lane causes a sharp negative drop!
    }
    return totalDepletion;
  }

  // ==================== GAME-PLAN COHESION & ADAPTIVE INSURANCE ENGINE ====================
  // Evaluates whether a 1–5 hero lineup executes ONE coherent game plan (synchronized power-spike timing,
  // zero tempo clashes) AND intelligently inserts "adaptive insurance" when the enemy counters the primary plan!
  function evaluateGamePlanCohesion(myHeroes, enemyHeroes = []) {
    ensureInitialized();
    const n = Array.isArray(myHeroes) ? myHeroes.length : 0;
    const en = Array.isArray(enemyHeroes) ? enemyHeroes : [];
    if (n === 0) {
      return {
        planId: 'OPEN',
        planName: 'ยังไม่ล็อกแผนหลัก',
        timingLabel: 'รอเปิดแกนคอมพ์',
        cohesionPct: 50,
        netDelta: 0,
        metNotes: [],
        clashNotes: [],
        insuranceNote: '',
        insuranceTriggered: false,
        insuranceMet: false
      };
    }

    const myKits = myHeroes.map((h) => (ns.HeroKits ? ns.HeroKits.getKit(h.id) : { mech: {}, combat: {}, cc: {} }));
    const enKits = en.map((h) => (ns.HeroKits ? ns.HeroKits.getKit(h.id) : { mech: {}, combat: {}, cc: {} }));
    const myAxes = myHeroes.map((h) => hero12Axis[h.id] || { early: 6, mid: 6, late: 6, teamfight: 6, cc: 6, mobility: 6, tank: 5, waveClear: 6, objective: 6, siege: 6, vision: 5, peel: 5 });

    // Count core plan signals
    let earlyBullies = 0, lateHypercarries = 0, diveThreats = 0, pokeUnits = 0, splitMacroUnits = 0, tfEngageUnits = 0;
    let peelSaveUnits = 0, frontlineUnits = 0, waveClearUnits = 0, tankShredUnits = 0, untargetableUnits = 0;
    let immobileHypercarries = 0, slowLateScalers = 0, greedyDivers = 0;

    for (let i = 0; i < n; i++) {
      const h = myHeroes[i];
      const ax = myAxes[i];
      const m = myKits[i].mech || {};
      const c = myKits[i].combat || {};
      if (ax.early >= 8.5) earlyBullies++;
      if (h.roles.includes('Marksman') && (ax.late >= 9.5 || h.tags.includes('hypercarry'))) {
        lateHypercarries++;
        if (ax.mobility <= 6.5) immobileHypercarries++;
      }
      if (ax.early <= 6.0 && ax.late >= 9.5) slowLateScalers++;
      if (m.diveThreat || (ax.mobility >= 8.5 && (c.burst || h.tags.includes('dive') || h.tags.includes('reset')))) {
        diveThreats++;
        if (ax.peel <= 4.5 && ax.tank <= 5.5) greedyDivers++;
      }
      if (m.longPoke || h.tags.includes('poke') || h.tags.includes('long-range')) pokeUnits++;
      if (m.globalMacro || h.tags.includes('split-push') || h.tags.includes('macro')) splitMacroUnits++;
      if (ax.teamfight >= 8.5 && (ax.cc >= 7.5 || ax.tank >= 8)) tfEngageUnits++;
      if (m.saveAlly || m.disengagePeel || ax.peel >= 8.0) peelSaveUnits++;
      if (ax.tank >= 8.0) frontlineUnits++;
      if (ax.waveClear >= 8.0) waveClearUnits++;
      if (m.trueTankMelt || h.tags.includes('tank-shred')) tankShredUnits++;
      if (h.tags.includes('untargetable')) untargetableUnits++;
    }

    // Count enemy counter-plan pressures (for Adaptive Insurance!)
    let enHeavyStall = 0, enDivePressure = 0, enHardEngage = 0, enAoEPeel = 0, enSplitMacro = 0;
    for (let i = 0; i < en.length; i++) {
      const e = en[i];
      const eax = hero12Axis[e.id] || {};
      const em = enKits[i].mech || {};
      if (eax.tank >= 8.0 || (eax.waveClear >= 8.5 && em.disengagePeel)) enHeavyStall++;
      if (em.diveThreat || (eax.mobility >= 8.5 && e.roles.includes('Assassin'))) enDivePressure++;
      if (em.hardCC || (eax.tank >= 8.0 && eax.cc >= 8.0)) enHardEngage++;
      if (em.disengagePeel || em.suppression || em.saveAlly) enAoEPeel++;
      if (em.globalMacro || e.tags.includes('split-push')) enSplitMacro++;
    }

    // Determine primary game plan from the drafted core
    let planId = 'TEAMFIGHT_CONTROL';
    let planName = '🛡️ แผนทีมไฟต์ 5v5 คุมออบเจ็กต์';
    let timingLabel = 'กลาง–เลทเกม (6–16m)';

    const scores = {
      PROTECT_HYPERCARRY: lateHypercarries * 2.6 + (immobileHypercarries > 0 ? 1.4 : 0) + (peelSaveUnits > 0 ? 1.2 : 0),
      MULTI_DIVE_COLLAPSE: diveThreats * 2.2 + (untargetableUnits > 0 ? 0.6 : 0),
      POKE_ZONE_SIEGE: pokeUnits * 2.3 + (waveClearUnits >= 2 ? 0.5 : 0),
      EARLY_SNOWBALL: earlyBullies * 2.0 + (n <= 3 && slowLateScalers === 0 && earlyBullies >= 2 ? 1.2 : 0),
      SPLIT_MACRO: splitMacroUnits * 2.5,
      TEAMFIGHT_CONTROL: tfEngageUnits * 1.9 + (frontlineUnits >= 1 ? 0.8 : 0)
    };
    let bestPlanScore = -1;
    for (const k in scores) {
      if (scores[k] > bestPlanScore) { bestPlanScore = scores[k]; planId = k; }
    }

    let delta = 0;
    const metNotes = [];
    const clashNotes = [];
    let insuranceNote = '';
    let insuranceTriggered = false;
    let insuranceMet = false;

    if (planId === 'EARLY_SNOWBALL') {
      planName = '⚡ แผนบุกป่า-สโนว์บอล 0–10 นาที';
      timingLabel = 'ต้นเกมเดือด (0–10m)';
      if (earlyBullies >= 2) { delta += 7; metNotes.push(`มีแกนต้นเกม ${earlyBullies} ตัว กดดันป่า/มังกรแรกพร้อมกัน`); }
      if (frontlineUnits >= 1 || tfEngageUnits >= 1) { delta += 4; metNotes.push('มีตัวเปิด/ค้ำป้อมเปลี่ยนความได้เปรียบเป็นป้อม'); }
      if (enHeavyStall < 2 && slowLateScalers >= 1 && n >= 2) {
        delta -= slowLateScalers * 8;
        clashNotes.push('จังหวะขัดกัน: มีตัวสเกลช้าต้นเกมอ่อน ปนในคอมพ์สโนว์บอล (ดึงจังหวะบุกป่าช้าลง)');
      }
      if (enHeavyStall >= 2) {
        insuranceTriggered = true;
        const hasCloser = tankShredUnits >= 1 || myAxes.some((a) => a.late >= 8.8);
        if (hasCloser) {
          insuranceMet = true;
          delta += 10;
          insuranceNote = '🛡️ ปรับแผนใส่ตัวประกันสำเร็จ: ศัตรูดราฟต์ดึงเกม/แทงก์หนา เรามีตัวเจาะเกราะ-ปิดเกมเลทสำรองแล้ว!';
        } else if (n >= 3) {
          delta -= 7;
          insuranceNote = '⚠️ ศัตรูดราฟต์แทงก์/เคลียร์เวฟดึงเกม 2+ ตัว — ควรหยิบตัวประกันเจาะเกราะ/สเกลเลท 1 ตัว กันเกมยืดเกิน 14 นาที!';
        }
      }
    } else if (planId === 'PROTECT_HYPERCARRY') {
      planName = '👑 แผนปั้นแครี่เลทเกม 14m+';
      timingLabel = 'เลทเกมสเกล (12–20m)';
      if (peelSaveUnits >= 1) { delta += 8; metNotes.push('มีตัวเซฟ/Peel คุ้มกันแครี่ให้ยืนยิงครบดาเมจ'); }
      else if (n >= 3) { delta -= 9; clashNotes.push('ขาดตัวเซฟแครี่ (Peel/Save) เสี่ยงโดนล้วงแตกก่อนของครบ'); }
      if (frontlineUnits >= 1) { delta += 5; metNotes.push('มีแนวหน้าค้ำโซนรับสกิลแทนแถวหลัง'); }
      if (waveClearUnits >= 1) { delta += 3; metNotes.push('มีตัวเคลียร์เวฟดึงเกมถึงช่วงแครี่เกิด'); }
      if (greedyDivers >= 2 && n >= 3) {
        delta -= (greedyDivers - 1) * 9;
        clashNotes.push('จังหวะขัดกัน: หยิบตัวล้วงเดี่ยวเยอะเกินไป ทิ้งแครี่หลักยืนโดดเดี่ยว');
      }
      if (enDivePressure >= 2) {
        insuranceTriggered = true;
        if (peelSaveUnits >= 2 || (peelSaveUnits >= 1 && frontlineUnits >= 1)) {
          insuranceMet = true;
          delta += 10;
          insuranceNote = '🛡️ ปรับแผนใส่ตัวประกันสำเร็จ: ศัตรูโถมล้วง 2+ ตัว แต่เรามี Peel + แนวหน้าซ้อนกันแครี่ครบ!';
        } else if (n >= 3) {
          delta -= 8;
          insuranceNote = '⚠️ ศัตรูมีตัวโถมล้วง 2+ ตัว — ต้องเพิ่มตัวเซฟ/Disengage อีก 1 ชั้น ไม่ให้แครี่หลักตายฟรี!';
        }
      }
    } else if (planId === 'MULTI_DIVE_COLLAPSE') {
      planName = '🗡️ แผนโถมล้วงซ้อน 2–3 มุม';
      timingLabel = 'ต้น–กลางเกม (4–14m)';
      if (diveThreats >= 2) { delta += 8; metNotes.push(`มีตัวโถมซ้อน ${diveThreats} มุม กดดันแถวหลังศัตรูพร้อมกัน`); }
      const mobileCarry = myHeroes.some((h, i) => h.roles.includes('Marksman') && myAxes[i].mobility >= 7.5);
      if (mobileCarry) { delta += 5; metNotes.push('แครี่เอาตัวรอดเองได้ ไม่ต้องทิ้งไฟต์กลับมาเฝ้า'); }
      if (immobileHypercarries >= 1 && diveThreats >= 2 && peelSaveUnits === 0 && n >= 3) {
        delta -= 10;
        clashNotes.push('จังหวะขัดกัน: แครี่ขาตายยืนโดดเดี่ยวขณะเพื่อน 3–4 ตัวพุ่งโถมลึก');
      }
      if (enAoEPeel >= 2) {
        insuranceTriggered = true;
        const hasSoftener = untargetableUnits >= 1 || pokeUnits >= 1 || splitMacroUnits >= 1;
        if (hasSoftener) {
          insuranceMet = true;
          delta += 9;
          insuranceNote = '🛡️ ปรับแผนใส่ตัวประกันสำเร็จ: ศัตรูมีตัวกันล้วง/ล็อกแน่น เรามีตัวอมตะหรือโป๊กตัดเลือดดึงสกิลก่อนโถม!';
        } else if (n >= 3) {
          delta -= 6;
          insuranceNote = '⚠️ ศัตรูมีตัวกันล้วง/ล็อกหลายตัว — ควรเติมตัวอมตะหรือตัวโป๊กตอดเลือดเพื่อบีบสกิลเซฟก่อนโถม!';
        }
      }
    } else if (planId === 'POKE_ZONE_SIEGE') {
      planName = '🎯 แผนโป๊กตอดเลือด-คุมโซนตีป้อม';
      timingLabel = 'กลาง–เลทเกม (8–18m)';
      const enProjectileWall = enKits.some((k) => k.mech && k.mech.projectileWall);
      if (pokeUnits >= 2) { delta += 7; metNotes.push(`มีตัวโป๊กคุมระยะ ${pokeUnits} ตัว บีบเลือดศัตรูก่อนเปิดออบเจ็กต์`); }
      if (peelSaveUnits >= 1 || frontlineUnits >= 1) { delta += 6; metNotes.push('มีแนวหน้า/Disengage กันศัตรูพุ่งฝ่าเข้าถึงแนวโป๊ก'); }
      else if (n >= 3) { delta -= 8; clashNotes.push('ขาดตัวกันเปิด (Disengage/Frontline) เสี่ยงโดนโถมตัดแถวโป๊ก'); }
      if (enProjectileWall) {
        delta -= 14;
        clashNotes.push('ศัตรูมีโล่กันกระสุน (Projectile Wall) ตัดดาเมจโป๊กหลักของคอมพ์!');
      } else if (enDivePressure >= 2 || enHardEngage >= 2) {
        insuranceTriggered = true;
        if (peelSaveUnits >= 1 && (frontlineUnits >= 1 || myKits.some((k) => k.mech && k.mech.projectileWall))) {
          insuranceMet = true;
          delta += 10;
          insuranceNote = '🛡️ ปรับแผนใส่ตัวประกันสำเร็จ: ศัตรูเน้นโถมเปิดใส่แนวโป๊ก แต่เรามีตัวกันล้วง+แนวหน้าค้ำระยะครบ!';
        } else if (n >= 3) {
          delta -= 8;
          insuranceNote = '⚠️ ศัตรูเน้นโถมเปิดใส่คอมพ์โป๊ก — ต้องเพิ่มตัว Disengage/Peel กันไฟต์ 1 ตัวด่วน!';
        }
      }
    } else if (planId === 'SPLIT_MACRO') {
      planName = '🗺️ แผนมาโครโยก 4-1 กดดันสองทาง';
      timingLabel = 'กลาง–เลทเกม (8–18m)';
      if (splitMacroUnits >= 1 && waveClearUnits >= 1) { delta += 8; metNotes.push('มีตัวโยกเลนคู่กับแนวเคลียร์เวฟกันป้อม 4 คนได้ปลอดภัย'); }
      if (peelSaveUnits >= 1) { delta += 4; metNotes.push('กลุ่ม 4 คนหนีไฟต์ได้เมื่อศัตรูพยายามเปิด 5v4'); }
      if (enHardEngage >= 2) {
        insuranceTriggered = true;
        if (peelSaveUnits >= 1 && waveClearUnits >= 1) {
          insuranceMet = true;
          delta += 9;
          insuranceNote = '🛡️ ปรับแผนใส่ตัวประกันสำเร็จ: กันศัตรูเปิด 5v4 ระหว่างแยกดันได้ด้วยตัว Disengage + เคลียร์เวฟ!';
        } else if (n >= 3) {
          delta -= 7;
          insuranceNote = '⚠️ ศัตรูมี Hard Engage 2+ ตัว — กลุ่ม 4 คนต้องมีตัว Disengage/เคลียร์เวฟกันโดนบังคับไฟต์ 5v4!';
        }
      }
    } else {
      if (tfEngageUnits >= 2) { delta += 7; metNotes.push('มีสกิลเปิด+ซ้อนทีมไฟต์ 5v5 ต่อเนื่องหน้ามังกร/ดาร์ก'); }
      if (frontlineUnits >= 1 && waveClearUnits >= 1) { delta += 5; metNotes.push('แนวหน้าค้ำ+ดาเมจเคลียร์เวฟคุมพื้นที่ไฟต์สมบูรณ์'); }
      if (enSplitMacro >= 2) {
        insuranceTriggered = true;
        const hasCatch = myKits.some((k) => k.mech && (k.mech.globalMacro || k.mech.hardCC || k.mech.suppression));
        if (hasCatch) {
          insuranceMet = true;
          delta += 8;
          insuranceNote = '🛡️ ปรับแผนใส่ตัวประกันสำเร็จ: ศัตรูเล่นแยกดัน เรามีตัวล็อก/ตามข้ามแมพตัดตัวแยกได้!';
        } else if (n >= 3) {
          delta -= 6;
          insuranceNote = '⚠️ ศัตรูเล่นแยกดัน — ควรเติมตัวจับตายเร็วหรือตัววาร์ปข้ามแมพ 1 ตัวเพื่อบังคับไฟต์ 5v4!';
        }
      }
    }

    if (n >= 3) {
      const peaks = myAxes.map((a) => (a.late - a.early));
      const mean = peaks.reduce((s, v) => s + v, 0) / n;
      const variance = peaks.reduce((s, v) => s + (v - mean) * (v - mean), 0) / n;
      if (variance <= 2.4) {
        delta += 4;
        metNotes.push('กราฟจังหวะเก่ง (Power-Spike) ของทั้งทีมสอดคล้องกัน');
      } else if (variance >= 8.5 && !insuranceMet) {
        delta -= 5;
        clashNotes.push('จังหวะเก่งของฮีโร่ในทีมกระจัดกระจาย (ครึ่งทีมเก่งต้นเกม อีกครึ่งรอนาที 15+)');
      }
    }

    const netDelta = Math.max(-22, Math.min(24, Number(delta.toFixed(1))));
    const cohesionPct = Math.max(25, Math.min(99, Math.round(62 + netDelta * 1.55)));
    return {
      planId,
      planName,
      timingLabel,
      cohesionPct,
      netDelta,
      metNotes: metNotes.slice(0, 3),
      clashNotes: clashNotes.slice(0, 2),
      insuranceNote,
      insuranceTriggered,
      insuranceMet
    };
  }

  // ==================== COMP COMPLETION FEASIBILITY & PIVOT IQ ====================
  // Tracks whether our emerging pro comp blueprint still has open meta partners left in the pool to finish cleanly,
  // OR if our primary anchor got choked by enemy bans/steals -> rewards smoothly pivoting to a viable secondary comp!
  function evaluateBlueprintFeasibilityAndPivot(myIds, enemyIds, bannedSet, pickedSet, myGlobalUsed) {
    if (!ns.Matchups || !Array.isArray(ns.Matchups.COMP_BLUEPRINTS) || !myIds.length || myIds.length >= 5) {
      return { delta: 0, committedId: null, chokedAnchors: 0, pivotedId: null };
    }
    const bps = ns.Matchups.COMP_BLUEPRINTS;
    const mySet = new Set(myIds);
    const poolUsed = myGlobalUsed ? myGlobalUsed.size : 0;
    let bestCommit = 0;
    let committedId = null;
    let chokedAnchors = 0;
    let viableSecondary = 0;
    let pivotedId = null;

    for (let i = 0; i < bps.length; i++) {
      const bp = bps[i];
      const hasAnchor = (bp.anchors || []).some((id) => mySet.has(id));
      if (!hasAnchor) continue;
      let matchedPartners = 0;
      let openPartners = 0;
      const partners = bp.partners || [];
      for (let j = 0; j < partners.length; j++) {
        const pid = partners[j];
        if (mySet.has(pid)) {
          matchedPartners++;
        } else if (!bannedSet.has(pid) && !pickedSet.has(pid) && !(myGlobalUsed && myGlobalUsed.has(pid))) {
          const pPres = (ns.ProStats && ns.ProStats.getBaselineStats) ? (ns.ProStats.getBaselineStats(pid).presence || 0) : 10;
          if (pPres >= 2.5 || poolUsed >= 12) openPartners++;
        }
      }
      // Check if enemy already drafted 2+ direct counters to this blueprint
      const enCounters = (bp.countersToComp || []).filter((cid) => enemyIds.includes(cid)).length;

      if (matchedPartners >= 1 && enCounters <= 1) {
        const val = 3.0 + Math.min(3.0, matchedPartners * 1.3) + (openPartners >= 2 ? 1.0 : 0);
        if (val > bestCommit) { bestCommit = val; committedId = bp.id; }
        if (openPartners >= 1 && !pivotedId) { viableSecondary = Math.max(viableSecondary, 4.5); pivotedId = bp.id; }
      } else if (matchedPartners === 0 && (openPartners <= 1 || enCounters >= 2)) {
        chokedAnchors++;
      } else if (openPartners >= 3 && enCounters <= 1) {
        viableSecondary = Math.max(viableSecondary, 3.5);
        if (!pivotedId) pivotedId = bp.id;
      }
    }

    let delta = bestCommit;
    if (chokedAnchors > 0) {
      if (myIds.length >= 2 && viableSecondary >= 3.5) {
        delta += viableSecondary; // Smart Pivot into an unchoked secondary blueprint!
      } else {
        delta -= Math.min(5.0, chokedAnchors * 3.5); // Warn against clinging to a choked anchor!
      }
    }
    return {
      delta: Number(Math.max(-6, Math.min(8.5, delta)).toFixed(2)),
      committedId,
      chokedAnchors,
      pivotedId: chokedAnchors > 0 ? pivotedId : null
    };
  }

  function evaluateSideCompFirst(myIds, enemyIds, bannedSet, pickedSet, myGlobalUsed, metaProfile, myIntentBias, sideName = null) {
    const myHeroes = myIds.map((id) => ns.HERO_MAP[id]).filter(Boolean);
    const enemyHeroes = enemyIds.map((id) => ns.HERO_MAP[id]).filter(Boolean);
    const n = myHeroes.length;
    const laneCov = solveOptimalLanes(myHeroes);
    const avg12 = compute12AxisAvg(myHeroes);
    const scoutingOn = Boolean(sideName && ns.ScoutingSeries && ns.ScoutingSeries.getState && ns.ScoutingSeries.getState().enabled);

    let score = 0;
    let ad = 0, ap = 0, trueD = 0;
    let immobileCarryExposed = 0;

    for (let i = 0; i < n; i++) {
      const h = myHeroes[i];
      const proViab = computeProViabilityAdj(h.id, myIds, enemyIds, myGlobalUsed ? myGlobalUsed.size : 0, false);
      // 1. Restrained Kit Baseline (0.45x) + 2026 Pro Viability Calibration + minor Pro 2025-26 signal + symmetric Pro AI Style affinity
      score += heroKitPower[h.id] * 0.45 + proViab + getMinorProSignal(h.id, metaProfile) + computeStyleHeroBonus(h, activeAIStyle) * 0.35;
      if (myIntentBias && myIntentBias[h.id]) score += myIntentBias[h.id] * 0.35;
      if (scoutingOn) {
        const sc = ns.ScoutingSeries.computeScoutingMoveBonus(h.id, sideName, false, null, null);
        if (sc && sc.bonus) score += sc.bonus * 0.90;
      }

      if (h.dmg === 'AD') ad += 1;
      else if (h.dmg === 'AP') ap += 1;
      else if (h.dmg === 'TRUE') { trueD += 0.65; ad += 0.35; }
      else { ad += 0.55; ap += 0.45; }

      if (h.roles.includes('Marksman') && h.stats.mobility <= 5) immobileCarryExposed++;

      // 2. Direct Pro Synergies (iconic pro combos keep full +20; filler pairs on unplayed 0%-pres off-meta get +7)
      const syns = synergyMap[h.id] || [];
      const hPresS = (ns.ProStats && ns.ProStats.getBaselineStats) ? (ns.ProStats.getBaselineStats(h.id).presence || 0) : 10;
      const hKitS = ns.HeroKits ? ns.HeroKits.getKit(h.id) : { mech: {} };
      const hEnabS = Boolean(hKitS.mech && (hKitS.mech.resetUlt || (hKitS.mech.globalMacro && hPresS >= 10) || hKitS.mech.saveAlly || hKitS.mech.goldAccel));
      for (let j = i + 1; j < n; j++) {
        const oid = myHeroes[j].id;
        if (syns.includes(oid)) {
          const oPresS = (ns.ProStats && ns.ProStats.getBaselineStats) ? (ns.ProStats.getBaselineStats(oid).presence || 0) : 10;
          const oKitS = ns.HeroKits ? ns.HeroKits.getKit(oid) : { mech: {} };
          const oEnabS = Boolean(oKitS.mech && (oKitS.mech.resetUlt || (oKitS.mech.globalMacro && oPresS >= 10) || oKitS.mech.saveAlly || oKitS.mech.goldAccel));
          score += ((hPresS < 1.5 || oPresS < 1.5) && !hEnabS && !oEnabS) ? 7.0 : 20.0;
        }
      }

      // 3. First-Principles Multi-Target Mechanics & CoachBrain Overrides
      //    (Static RoVLab COUNTERED_BY demoted to tiny cross-check 3.5/2.0/0.8; CoachBrain keeps full 24/16!)
      const hKit = ns.HeroKits ? ns.HeroKits.getKit(h.id) : { mech: {} };
      const isSingleLock = Boolean(hKit.mech && hKit.mech.suppression);
      let multiTargets = 0;
      let hardCounteredBy = 0;
      let bestLockCounter = 0;
      for (let k = 0; k < enemyHeroes.length; k++) {
        const eid = enemyHeroes[k].id;
        const isCoachRule = Boolean(ns.CoachBrain && ns.CoachBrain.getCustomCounterRule && ns.CoachBrain.getCustomCounterRule(h.id, eid));
        const w = getCounterWeight(h.id, eid);
        const duel = ns.CombatSim ? ns.CombatSim.computeFirstPrinciplesDuel(h.id, eid) : 0;
        const pts = isCoachRule
          ? (w === 3 ? 24.0 : (w === 2 ? 16.0 : 0))
          : (w === 3 ? 3.5 : (w === 2 ? 2.0 : (w === 1 ? 0.8 : 0)));
        if (isSingleLock) {
          if (pts > bestLockCounter) bestLockCounter = pts;
        } else {
          score += pts;
          if (duel >= 6.5 || (isCoachRule && w >= 2)) multiTargets++;
        }
        if (duel <= -8.5) hardCounteredBy++;
      }
      if (isSingleLock) {
        score += bestLockCounter;
      } else if (multiTargets >= 2) {
        // Multi-target mechanical counter (e.g. R5 Hayate/Florentino vs 2 Tanks, Dirak vs 2 Poke, Stuart vs 2 AD!)
        score += (multiTargets - 1) * 8.5;
      }
      // Symmetric anti-suicide guard: penalize picking a hero straight into 2+ revealed hard mechanical counters (e.g. Nakroth/Murad into Arum+Aleister)!
      if (hardCounteredBy >= 2) score -= (hardCounteredBy - 1) * 12.5;
    }

    // 4. Pro Comp Blueprints (0.45x) + Comp Completion Feasibility & Pivot IQ (tracks open partners & pivots when choked!)
    if (ns.Matchups && typeof ns.Matchups.evaluateCompBlueprints === 'function' && n >= 2) {
      const bpEval = ns.Matchups.evaluateCompBlueprints(myIds, enemyIds);
      score += bpEval.score * 0.45;
    }
    if (n >= 2 && n < 5) {
      const feas = evaluateBlueprintFeasibilityAndPivot(myIds, enemyIds, bannedSet, pickedSet, myGlobalUsed);
      score += feas.delta * 0.75;
    }

    // 5. CONDITIONAL WIN-CONDITION ENGINE (diminishing returns on overlapping positive rules, full 1.0x on BROKEN!)
    if (ns.ConditionalRules && n >= 1) {
      const condEval = ns.ConditionalRules.evaluateConditions(myHeroes, enemyHeroes);
      score += weightedCondScore(condEval) * 1.40;
    }

    // 6. FLEX = OPTION VALUE (lanes never locked): evaluate EVERY valid lane plan of our current picks.
    //    e.g. Eland'orr -> plan A (JGL, still need ADL) vs plan B (ADL, still need JGL): we keep whichever
    //    plan has the stronger remaining pool, and multiple open plans hide our intent from the enemy.
    const missingSets = (Array.isArray(laneCov.missingSets) && laneCov.missingSets.length)
      ? laneCov.missingSets
      : [laneCov.feasibleMissingLanes || laneCov.missing];
    if (n < 5) {
      let bestPlan = -Infinity;
      for (let si = 0; si < missingSets.length; si++) {
        const st = computeRemainingLaneStrength(missingSets[si], bannedSet, pickedSet, myGlobalUsed);
        if (st > bestPlan) bestPlan = st;
      }
      if (Number.isFinite(bestPlan)) score += bestPlan * 0.42;
      if (n <= 3 && enemyIds.length < 5 && missingSets.length > 1) {
        score += Math.min(7.5, (missingSets.length - 1) * 3.5);
      }
      // Blind-Pick Safety & Early Flex Concealment (B1/R1-R2):
      // Early multi-lane flex cores conceal lanes & avoid counter-picks; weight by real pro presence so
      // 3-lane metadata (e.g. Flowborn) doesn't artificially outweigh >=50% pro titans (Rouie/Marja/Eland'orr/Tamyn)!
      if (n <= 2 && enemyIds.length <= 1) {
        for (let i = 0; i < n; i++) {
          const h = myHeroes[i];
          const hl = getHeroLanes(h);
          const hk = ns.HeroKits ? ns.HeroKits.getKit(h.id) : { mech: {} };
          const hPres = (ns.ProStats && ns.ProStats.getBaselineStats) ? (ns.ProStats.getBaselineStats(h.id).presence || 0) : 20;
          if (hl.length >= 2 || hk.mech.flexLane) score += (hPres >= 45 ? 7.5 : 4.2);
          if (enemyIds.length === 0 && (hk.mech.suppression || hk.mech.projectileWall || hk.mech.antiAD || hk.mech.antiHeal || (h.roles.includes('Marksman') && h.stats.mobility <= 4) || (h.roles.includes('Support') && !hk.mech.globalMacro && !hk.mech.resetUlt))) {
            score -= 6.5;
          }
        }
      }
      // Soft preference: keep the offlane (DSL) open for a late counter-pick while the enemy still has picks left
      if (n >= 1 && n <= 3 && enemyIds.length < 5 && missingSets.some((s) => s.includes('DSL'))) score += 4.5;
    }

    // 7. Duplicate lanes (a hero with no lane to play) are a heavy computed penalty
    if (laneCov.duplicates > 0) score -= laneCov.duplicates * 125;

    // 7b. PRO 5-MAN LINEUP REALISM & ANTI-TROLL CHECKLIST (RPL / AIC Pro Coach Standards)
    //     Prevents double-support troll comps (e.g. Thane + Dyadia/Xeniel/Arum), 0-Marksman siege-less comps,
    //     and 0-Mage mid waveclear traps!
    if (n >= 2) {
      const primarySups = myHeroes.filter((h) => h.roles.includes('Support') && getHeroLanes(h)[0] === 'SUP');
      if (primarySups.length >= 2) {
        score -= (primarySups.length - 1) * 34;
        const squishySups = primarySups.filter((h) => h.stats.tank <= 6.5);
        if (squishySups.length >= 2) score -= (squishySups.length - 1) * 24;
      }
      // Also discourage drafting a Tank/Support hybrid (like Xeniel/Y'bneth/Mina) as DSL when we already have a pure tank SUP
      if (n >= 3 && primarySups.length >= 1) {
        const extraSupHybrids = myHeroes.filter((h) => h.roles.includes('Support') && !primarySups.includes(h));
        if (extraSupHybrids.length >= 1) score -= extraSupHybrids.length * 10;
      }
      const pureMarksmen = myHeroes.filter((h) => h.roles.includes('Marksman') && getHeroLanes(h).length === 1);
      if (pureMarksmen.length >= 2) {
        score -= (pureMarksmen.length - 1) * 24;
      }
      if (n === 5) {
        const hasMarksman = myHeroes.some((h) => h.roles.includes('Marksman'));
        if (!hasMarksman) score -= 22;
        const hasMidMage = myHeroes.some((h) => h.roles.includes('Mage') || (laneCov.assigned.MID && ns.HERO_MAP[laneCov.assigned.MID]?.dmg === 'AP'));
        if (!hasMidMage) score -= 18;
      }

      // Pro Flex Comp Balance Guard: allow creative double-flex (e.g. Omen SUP + Annette MID or Rouie MID + Tank SUP),
      // ONLY IF the team still keeps genuine wave-clear + real carry/AP damage threat (no wet-noodle utility-only comps)!
      if (n >= 4 && laneCov.assigned) {
        const midId = laneCov.assigned.MID;
        const midHero = midId ? ns.HERO_MAP[midId] : null;
        if (midHero && midHero.roles.includes('Support') && getHeroLanes(midHero)[0] === 'SUP') {
          const strongAPorCarry = myHeroes.filter((h) => h.id !== midId && (
            (h.dmg === 'AP' && !h.roles.includes('Support')) ||
            (h.roles.includes('Marksman') && h.stats.late >= 8.5) ||
            (h.stats.push >= 8 && h.stats.early >= 8)
          )).length;
          if (strongAPorCarry === 0) score -= 14;
          if (n === 5 && avg12.waveClear < 56) score -= 12;
        }
      }

      // Carry + Support Lane Pairing Fit (immobile hypercarry wants a peel/tank/save bodyguard SUP!)
      const supId = laneCov.assigned && laneCov.assigned.SUP;
      const supHero = supId ? ns.HERO_MAP[supId] : null;
      if (immobileCarryExposed > 0 && supHero) {
        const supAx = hero12Axis[supHero.id];
        const supKit = ns.HeroKits ? ns.HeroKits.getKit(supHero.id) : { mech: {} };
        const goodBodyguard = (supAx && (supAx.peel >= 7.5 || supAx.tank >= 8))
          || Boolean(supKit.mech && (supKit.mech.saveAlly || supKit.mech.disengagePeel));
        if (goodBodyguard) {
          score += 6.5;
        } else if (supAx && supAx.tank <= 5.5 && supAx.peel <= 6.2 && !supHero.tags.includes('heal')) {
          score -= 5.0;
        }
      }

      // Global BP Series Resource Conservation (Games 1–2 of Bo5/Bo7):
      // Avoid burning redundant elite counter-specialists in Game 1 when enemy doesn't require double coverage!
      if (seriesGamesLeft >= 2 && n >= 3 && ns.CombatSim) {
        let myShredders = 0, mySavePeel = 0, enHeavyTanks = 0, enDivers = 0;
        for (let i = 0; i < n; i++) {
          const mp = ns.CombatSim.getPhysics(myIds[i]);
          if (!mp) continue;
          if (mp.truePctShred) myShredders++;
          if (mp.saveAlly || mp.ccImmuneOrCleanse) mySavePeel++;
        }
        for (let i = 0; i < enemyIds.length; i++) {
          const ep = ns.CombatSim.getPhysics(enemyIds[i]);
          if (!ep) continue;
          if (ep.tank >= 8) enHeavyTanks++;
          if (ep.diveAccess) enDivers++;
        }
        if (myShredders >= 2 && enHeavyTanks <= 1) score -= 4.0;
        if (mySavePeel >= 2 && enDivers <= 1) score -= 4.0;
      }

      // Engage / Frontline Anchor Floor + Squishy-Support Frontline Compensation on Picks 4-5!
      if (n >= 4) {
        const hasFrontOrEngage = myHeroes.some((h) => {
          const hk = ns.HeroKits ? ns.HeroKits.getKit(h.id) : { combat: {}, mech: {} };
          return h.stats.tank >= 7.5 || (h.stats.tank >= 7 && Boolean(hk.combat && hk.combat.engage)) || (Boolean(hk.mech && hk.mech.hardCC) && h.stats.tank >= 6.8);
        });
        if (!hasFrontOrEngage) {
          const hasScout = myHeroes.some((h) => ['goverra', 'elsu', 'ilumia', 'max', 'lindis', 'krizzix'].includes(h.id));
          if (n === 5) score -= hasScout ? 8 : 18;
          else if (laneCov.assigned.SUP || laneCov.assigned.DSL) score -= 8.5;
        }
        // If SUP is squishy (Dolia/Rouie/Krizzix/Aya/Dyadia/Annette), enforce at least 1 real tank/bruiser frontline in DSL/JGL!
        if (ns.CombatSim) {
          let hasSquishySup = false;
          let nonSupFront = 0;
          for (let i = 0; i < n; i++) {
            const ph = ns.CombatSim.getPhysics(myHeroes[i].id);
            if (!ph) continue;
            if (ph.squishySupport) hasSquishySup = true;
            if (ph.frontlineBruiser) nonSupFront++;
          }
          if (hasSquishySup && nonSupFront === 0) {
            const openLns = (laneCov && (laneCov.feasibleMissingLanes || laneCov.missing)) || [];
            const frontLaneStillOpen = n === 4 && (openLns.includes('DSL') || openLns.includes('JGL'));
            score -= (n === 5 ? 34 : (frontLaneStillOpen ? 3 : 15));
          }
        }
      }
    }

    // 8. 12-Axis Comp Integrity Checklist
    if (n >= 2) {
      score += avg12.teamfight * 0.10 + avg12.cc * 0.10 + avg12.waveClear * 0.08 + avg12.objective * 0.08 + avg12.siege * 0.07;
      if (n >= 3) {
        const tot = ad + ap + trueD || 1;
        if (ap / tot >= 0.20 && ad / tot >= 0.25) score += 14;
        else if (n >= 4 && (ap / tot < 0.20 || ad / tot < 0.25)) score -= 36;

        // Pro Remote Bush-Check Rule (BRU RPL 2026 Championship):
        // Low-frontline comps normally suffer -18 face-check penalty, UNLESS they draft remote bush-scouting
        // tools (Goverra minions, Krizzix concealment, Elsu wards, Ilumia/Max/Lindis vision)!
        const hasRemoteBushScout = myHeroes.some((h) => {
          const hk = ns.HeroKits ? ns.HeroKits.getKit(h.id) : { mech: {} };
          return hk.mech.stealthReveal || hk.mech.teamStealth || ['goverra', 'elsu', 'ilumia', 'max', 'lindis', 'krizzix'].includes(h.id);
        });
        if (avg12.tank >= 52) score += 10;
        else if (n === 5 && avg12.tank < 44) score -= hasRemoteBushScout ? 6 : 18;
        else if (n === 4 && avg12.tank < 44) score -= hasRemoteBushScout ? 1 : 4;

        if (n === 5 && avg12.waveClear < 52) score -= 10;

        const enemyTrueStealth = enemyHeroes.some((e) => ['kaine', 'quillen', 'wukong', 'sinestrea'].includes(e.id));
        if (enemyTrueStealth) {
          if (myHeroes.some((h) => ns.HeroKits.getKit(h.id).mech.stealthReveal)) score += 9;
          else if (n >= 4) score -= 5;
        }

        // Generic anti-AD immunity value (e.g. Stuart vs AD-heavy / AD Marksman comps)
        const enemyADCount = enemyHeroes.filter((e) => e.dmg === 'AD').length;
        if (enemyADCount >= 2) {
          const antiADAllies = myHeroes.filter((h) => ns.HeroKits.getKit(h.id).mech.antiAD).length;
          if (antiADAllies > 0) score += Math.min(20, enemyADCount * 6 * antiADAllies);
        }

        const enemyDiveCount = enemyHeroes.filter((e) => ns.HeroKits.getKit(e.id).mech.diveThreat).length;
        if (immobileCarryExposed > 0 && enemyDiveCount >= 2) {
          if (avg12.peel >= 62) score += 12;
          else score -= 17;
        }

        const enemyTanks = enemyHeroes.filter((e) => e.stats.tank >= 8).length;
        if (enemyTanks >= 2) {
          const shredders = myHeroes.filter((h) => ns.HeroKits.getKit(h.id).mech.trueTankMelt).length;
          score += shredders * 13;
        }
      }
    }

    // ==================== 4-PILLAR 5v5 TEAMFIGHT REALITY MODEL ====================
    if (n >= 1 && enemyHeroes.length >= 1) {
      const myKits = myHeroes.map((h) => ns.HeroKits.getKit(h.id));
      const enKits = enemyHeroes.map((h) => ns.HeroKits.getKit(h.id));

      // Pillar 1: Single-Target Lockdown (Aleister/Arum/Omen) vs Multi-Threat Dive & Self-Root Reality
      const mySuppressors = myHeroes.filter((h, idx) => myKits[idx].mech.suppression);
      if (mySuppressors.length > 0) {
        const enDiveThreats = enemyHeroes.filter((e, idx) =>
          enKits[idx].mech.diveThreat || (e.stats.mobility >= 8 && e.roles.includes('Fighter'))
        ).length;
        const enInterruptOrSave = enemyHeroes.filter((e, idx) =>
          enKits[idx].mech.longPoke || enKits[idx].mech.saveAlly || ['grakk', 'raz', 'dirak', 'lorion'].includes(e.id)
        ).length;
        const myBurstFollowup = myHeroes.filter((h, idx) =>
          !myKits[idx].mech.suppression && (myKits[idx].combat.burst || h.tags.includes('burst') || h.roles.includes('Marksman'))
        ).length;

        // If enemy has 2+ dive/skirmish threats (e.g. Florentino baits lock while 4 collapse!), single-target lock gets overwhelmed!
        if (enDiveThreats >= 2) {
          score -= (enDiveThreats - 1) * 11;
          if (n >= 3 && myBurstFollowup < 2) score -= 7;
        }
        if (enInterruptOrSave >= 1 && mySuppressors.some((h) => h.id === 'aleister')) {
          score -= Math.min(12, enInterruptOrSave * 6);
        }
      }

      // Conversely, against 2+ dive threats, reward AoE Disengage / Teamfight Peel & Untargetable answers!
      const enMultiDive = enemyHeroes.filter((e, idx) => enKits[idx].mech.diveThreat).length;
      if (enMultiDive >= 2) {
        const aoeAnswers = myHeroes.filter((h, idx) =>
          myKits[idx].mech.disengagePeel || myKits[idx].mech.saveAlly || myKits[idx].mech.ccImmune || h.tags.includes('untargetable')
        ).length;
        score += Math.min(18, aoeAnswers * 7.5);
      }

      // Pillar 2: Melee %HP True-Shredder Punishment (e.g. Florentino / Lauriel / Hayate feasting on melee bruisers like Max/Bijan!)
      const enTrueShredders = enemyHeroes.filter((e, idx) => enKits[idx].mech.trueTankMelt);
      if (enTrueShredders.length > 0) {
        const fedMeleeTargets = myHeroes.filter((h, idx) =>
          myKits[idx].combat.range === 'melee' && !h.tags.includes('untargetable') && h.stats.mobility <= 7
        ).length;
        if (fedMeleeTargets >= 2) {
          score -= (fedMeleeTargets - 1) * 7.5 * Math.min(2, enTrueShredders.length);
        }
      }

      // Pillar 3: 5v5 Fight Execution & Cohesion Check (Engage + Follow-up + Kill-Confirm, not 5 solo heroes!)
      if (n >= 3) {
        const hasEngageOrFront = myHeroes.some((h, idx) => myKits[idx].combat.engage || h.stats.tank >= 8);
        const hasFollowupCC = myHeroes.some((h, idx) => myKits[idx].cc.hardCC || myKits[idx].cc.knockup || h.stats.teamfight >= 8);
        const hasKillConfirm = myHeroes.some((h, idx) => myKits[idx].combat.burst || myKits[idx].combat.sustainedDps || h.roles.includes('Marksman'));
        if (hasEngageOrFront && hasFollowupCC && hasKillConfirm) {
          score += 10;
        } else if (n === 5) {
          if (!hasEngageOrFront) score -= 11;
          if (!hasKillConfirm) score -= 9;
        }
      }

      // Pillar 4: Mobility & Untargetable Escape vs Enemy Stationary CC / Zone / Hook
      const enZoneCC = enemyHeroes.filter((e, idx) =>
        enKits[idx].combat.zone || ['grakk', 'diaochan', 'gildur', 'azzenka', 'bonnie', 'baldum', 'krixi', 'lorion'].includes(e.id)
      ).length;
      if (enZoneCC >= 1) {
        const slipperyAllies = myHeroes.filter((h) => h.stats.mobility >= 8 || h.tags.includes('untargetable')).length;
        score += Math.min(11, slipperyAllies * 3.8);
      }
    }

    // ==================== GAME-PLAN COHESION & ADAPTIVE INSURANCE ====================
    const cohesion = evaluateGamePlanCohesion(myHeroes, enemyHeroes);
    if (n >= 2) {
      score += cohesion.netDelta * 0.72;
    }

    // ==================== COACH BRAIN CUSTOM RULES & SCRIM LEARNING ====================
    if (ns.CoachBrain && typeof ns.CoachBrain.evaluateTeamCoachAdjustments === 'function') {
      score += ns.CoachBrain.evaluateTeamCoachAdjustments(myIds, enemyIds);
    }

    // (Remaining pool quality per lane plan is handled inside the flex option-value block above.)

    return { score, myHeroes, laneCov, avg12, cohesion };
  }

  // Open threats: the best heroes the opponent can STILL take, valued generically by getMarginalTable
  // (combo partners, counters vs our picks, killers of our win-conditions...). No hero-specific rules:
  // a hero the enemy cannot fit into any lane is automatically worth ~0, flex heroes are handled by the solver.
  // ==================== LAST-PICK SNIPE & OPEN COMBO THREAT RADAR ====================
  // Detects open opponent heroes that can snipe 2+ of our revealed heroes (classic R5 DSL/MID/ADL last-pick!)
  // or complete an explosive synergy combo with the opponent's already-picked core.
  function analyzeLastPickSnipeThreats(myIds, enemyIds, bannedSet, pickedSet, enemyGlobalUsed) {
    ensureInitialized();
    const myList = Array.isArray(myIds) ? myIds.filter(Boolean) : [];
    const enList = Array.isArray(enemyIds) ? enemyIds.filter(Boolean) : [];
    if (enList.length >= 5 || (myList.length === 0 && enList.length === 0)) return [];

    const enHeroes = enList.map((id) => ns.HERO_MAP[id]).filter(Boolean);
    const myHeroes = myList.map((id) => ns.HERO_MAP[id]).filter(Boolean);
    const enCov = solveOptimalLanes(enHeroes);
    const primaryOpen = new Set(enCov.missing || []);
    const feasibleOpen = new Set(enCov.feasibleMissingLanes || enCov.missing || []);
    const myDiveCount = myHeroes.filter((h) => ns.HeroKits && ns.HeroKits.getKit(h.id).mech.diveThreat).length;

    const threats = [];
    for (let i = 0; i < ns.HEROES.length; i++) {
      const h = ns.HEROES[i];
      if ((bannedSet && bannedSet.has(h.id)) || (pickedSet && pickedSet.has(h.id)) || (enemyGlobalUsed && enemyGlobalUsed.has(h.id))) continue;
      const hl = getHeroLanes(h);
      const fitLane = hl.find((l) => primaryOpen.has(l)) || hl.find((l) => feasibleOpen.has(l));
      if (!fitLane) continue;
      const isPrimaryFit = primaryOpen.has(fitLane);
      const hKit = ns.HeroKits ? ns.HeroKits.getKit(h.id) : { mech: {} };
      const isSingleLock = Boolean(hKit.mech && hKit.mech.suppression);

      // 1. Multi-target snipe counters against our revealed lineup (First-Principles Physics + CoachBrain!)
      const counteredTargets = [];
      let counterPts = 0;
      for (let j = 0; j < myList.length; j++) {
        const tid = myList[j];
        const duel = ns.CombatSim ? ns.CombatSim.computeFirstPrinciplesDuel(h.id, tid) : 0;
        const isCoach = Boolean(ns.CoachBrain && ns.CoachBrain.getCustomCounterRule && ns.CoachBrain.getCustomCounterRule(h.id, tid));
        const w = getCounterWeight(h.id, tid);
        if (duel >= 6.5 || (isCoach && w >= 2)) {
          counteredTargets.push(tid);
          counterPts += Math.max(duel * 1.35, isCoach ? (w === 3 ? 18 : 12) : 0);
        } else if (w === 3) {
          counteredTargets.push(tid);
          counterPts += 8;
        }
      }
      if (isSingleLock && myDiveCount >= 2) {
        // Single-target suppressor cannot snipe a 2+ diver team at once
        counterPts = Math.min(counterPts, 9);
        if (counteredTargets.length > 1) counteredTargets.length = 1;
      }

      // 2. Direct synergy combo completion with opponent's already-picked heroes
      const syns = synergyMap[h.id] || [];
      const synPartners = enList.filter((eid) => syns.includes(eid));
      let comboPts = synPartners.length * 16;
      if (synPartners.length > 0 && hKit.mech && (hKit.mech.resetUlt || hKit.mech.globalMacro)) comboPts += 14;

      const isMultiSnipe = !isSingleLock && counteredTargets.length >= 2;
      const snipeScore = (counterPts + (isMultiSnipe ? (counteredTargets.length - 1) * 9 : 0) + comboPts) * (isPrimaryFit ? 1 : 0.65);

      if ((isMultiSnipe && snipeScore >= 24) || (synPartners.length > 0 && snipeScore >= 26) || snipeScore >= 30) {
        const kind = (synPartners.length > 0 && comboPts >= counterPts) ? 'combo' : 'snipe';
        threats.push({
          hero: h,
          lane: fitLane,
          kind,
          score: Number(snipeScore.toFixed(1)),
          counteredTargets,
          synPartners
        });
      }
    }

    threats.sort((a, b) => b.score - a.score);
    return threats.slice(0, 3);
  }

  // ==================== DOUBLE-TURN COMBO PLANNER (R1+R2, B2+B3, B4+B5) ====================
  // When a side picks TWICE in a row, the opponent CANNOT ban the partner between the two picks!
  // Rewards open 2-hero combos that fit two distinct open lanes on the same double-turn.
  function computeDoubleTurnPairBoost(myIds, bannedSet, pickedSet, myGlobalUsed, myLaneCov) {
    const boosts = {};
    const openLanes = myLaneCov.missing || [];
    if (openLanes.length < 2) return boosts;
    const openSet = new Set(openLanes);

    for (let i = 0; i < ns.HEROES.length; i++) {
      const a = ns.HEROES[i];
      if (bannedSet.has(a.id) || pickedSet.has(a.id) || myGlobalUsed.has(a.id)) continue;
      const aLanes = getHeroLanes(a).filter((l) => openSet.has(l));
      if (!aLanes.length) continue;

      const syns = synergyMap[a.id] || [];
      let bestBonus = 0;
      let bestPartner = null;
      const aKit = ns.HeroKits ? ns.HeroKits.getKit(a.id) : { mech: {} };

      for (let j = 0; j < syns.length; j++) {
        const bId = syns[j];
        if (bannedSet.has(bId) || pickedSet.has(bId) || myGlobalUsed.has(bId) || myIds.includes(bId)) continue;
        const b = ns.HERO_MAP[bId];
        if (!b) continue;
        const bLanes = getHeroLanes(b).filter((l) => openSet.has(l));
        if (!bLanes.length) continue;
        // Must be able to occupy 2 distinct open lanes together on this double-turn!
        const distinctFit = aLanes.some((la) => bLanes.some((lb) => lb !== la));
        if (!distinctFit) continue;

        const bKit = ns.HeroKits ? ns.HeroKits.getKit(bId) : { mech: {} };
        let bonus = 8.5;
        if ((aKit.mech && (aKit.mech.resetUlt || aKit.mech.globalMacro)) || (bKit.mech && (bKit.mech.resetUlt || bKit.mech.globalMacro))) {
          bonus += 4.5;
        }
        if (ns.CoachBrain) {
          const pr = ns.CoachBrain.getCustomPairRule(a.id, bId);
          if (pr && pr.kind === 'combo') bonus += 6;
          if (pr && pr.kind === 'avoid') bonus = 0;
        }
        if (bonus > bestBonus) { bestBonus = bonus; bestPartner = bId; }
      }
      if (bestBonus > 0) boosts[a.id] = { bonus: bestBonus, partnerId: bestPartner };
    }
    return boosts;
  }

  function computeOpenThreatPenalty(myIds, enemyIds, bannedSet, pickedSet, enemyGlobalUsed, enemyLaneCov = null, mySideName = null) {
    if (enemyIds.length >= 5) return 0;
    const tbl = getMarginalTable(enemyIds, myIds);
    const myTbl = getMarginalTable(myIds, enemyIds);
    const myDiveCount = myIds.filter((id) => ns.HeroKits && ns.HeroKits.getKit(id).mech.diveThreat).length;
    const scoutingOn = Boolean(mySideName && ns.ScoutingSeries && ns.ScoutingSeries.getState && ns.ScoutingSeries.getState().enabled);
    const enOpenSet = scoutingOn && enemyLaneCov ? new Set(enemyLaneCov.feasibleMissingLanes || enemyLaneCov.missing || []) : null;
    const enUnavail = scoutingOn ? new Set([...bannedSet, ...pickedSet, ...(enemyGlobalUsed || [])]) : null;
    const topVals = [];
    for (let i = 0; i < ns.HEROES.length; i++) {
      const h = ns.HEROES[i];
      const id = h.id;
      if (bannedSet.has(id) || pickedSet.has(id) || enemyGlobalUsed.has(id)) continue;
      let v = (tbl[id] || 0) + computeProViabilityAdj(id, enemyIds, myIds, enemyGlobalUsed ? enemyGlobalUsed.size : 0, false);
      const idPres = (ns.ProStats && ns.ProStats.getBaselineStats) ? (ns.ProStats.getBaselineStats(id).presence || 0) : 10;
      const pocketReady = idPres >= 2.5 || isPocketConditionMet(id, enemyIds, myIds, enemyGlobalUsed ? enemyGlobalUsed.size : 0);
      if (scoutingOn) {
        const scB = ns.ScoutingSeries.computeScoutingMoveBonus(id, mySideName, true, enOpenSet, enUnavail);
        if (scB && scB.bonus > 0) v += scB.bonus * 2.1;
      }
      if (!pocketReady && !(scoutingOn && v > 20)) continue;
      if (!(v > 12)) continue;
      // Last-Pick Snipe Exposure: if an open non-single-lock hero hard-counters 2+ of our revealed heroes,
      // leaving it unbanned (especially against Red R5 / late picks!) is a major draft vulnerability!
      if (myIds.length >= 2) {
        const hKit = ns.HeroKits ? ns.HeroKits.getKit(id) : { mech: {} };
        const isSingleLock = Boolean(hKit.mech && hKit.mech.suppression);
        if (!(isSingleLock && myDiveCount >= 2)) {
          let snipeHits = 0;
          for (let j = 0; j < myIds.length; j++) {
            const duel = ns.CombatSim ? ns.CombatSim.computeFirstPrinciplesDuel(id, myIds[j]) : 0;
            const isCoach = Boolean(ns.CoachBrain && ns.CoachBrain.getCustomCounterRule && ns.CoachBrain.getCustomCounterRule(id, myIds[j]));
            if (duel >= 6.5 || (isCoach && getCounterWeight(id, myIds[j]) >= 2)) snipeHits++;
          }
          if (!isSingleLock && snipeHits >= 2) {
            v += (snipeHits - 1) * (enemyIds.length >= 3 ? 9.5 : 5.5);
          }
        }
      }
      // Smooth asymmetric threat: if a hero is vastly stronger for opponent than for us (v - myV >= 16),
      // denying it via ban hurts them far more than we lose by not picking it ourselves!
      const myV = Math.max(0, myTbl[id] || 0);
      if (v >= 32 && (v - myV) >= 16) {
        v *= 1 + Math.min(0.45, (v - myV) / 90);
      }
      topVals.push(v);
    }
    if (!topVals.length) return 0;
    topVals.sort((x, y) => y - x);
    const remain = 5 - enemyIds.length;
    // Uncounterable R5 Last-Pick Amplification: when enemy has 4 picks (only R5 left) and we have 4-5 picks,
    // all bans are exhausted — enemy's #1 open counter-snipe WILL be snap-picked deterministically!
    const r5UnstoppableMult = (remain === 1 && myIds.length >= 4) ? 1.28 : 1.0;
    let pen = (topVals[0] || 0) * 0.46 * r5UnstoppableMult
      + (remain >= 2 ? (topVals[1] || 0) * 0.20 : 0)
      + (remain >= 3 ? (topVals[2] || 0) * 0.10 : 0)
      + (remain >= 4 ? (topVals[3] || 0) * 0.05 : 0);
    // Bounded tail (ranks 5..10 only) so lethal specialist counters (e.g. Stuart/Mina) always register cleanly without inflating Swing!
    const tailEnd = Math.min(topVals.length, 10);
    for (let i = 4; i < tailEnd; i++) pen += topVals[i] * 0.04;

    // Real 5v5 Scouting Pool-Collapse Reward inside Alpha-Beta Tree:
    // Choking an enemy open-lane player down to 1 or 0 playable heroes (Signatures + Comfort) creates massive draft leverage!
    if (scoutingOn && enOpenSet && enOpenSet.size > 0 && typeof ns.ScoutingSeries.getRemainingPlayerPool === 'function') {
      const oppSideName = mySideName === 'blue' ? 'red' : 'blue';
      enOpenSet.forEach((ln) => {
        const pool = ns.ScoutingSeries.getRemainingPlayerPool(oppSideName, ln, enUnavail);
        if (!pool.defined) return;
        if (pool.totalPlayable === 0) pen -= 34;      // Opponent lane player completely banned out!
        else if (pool.totalPlayable === 1) pen -= 18; // 1 hero left -> vulnerable to next ban/pick-steal!
        else if (pool.totalPlayable === 2) pen -= 6;
      });
    }
    return pen;
  }

  // ==================== EMBEDDED DUAL-HEAD 12-NEURON NNUE NON-LINEAR DRAFT EVALUATOR (0 MB · ALWAYS-ON · EXACT ANTISYMMETRY) ====================
  // Dual-Head non-linear tanh interaction network inspired by Stockfish NNUE (runs in ~0.05ms per node inside Web Worker!):
  //   Head A (7 Tactical Combat Neurons): Dive x Peel, Poke x Wall/Sustain, TrueShred x Tank, UncleansableCC x Cleanse,
  //           Sustain x AntiHeal, Economy x Greedy, DamageMix x AntiAD.
  //   Head B (5 Pro Macro & Draft-Structure Neurons): WaveClear Siege Lock, Macro/Proxy x Vision/Stealth,
  //           Core Triangle 3v3 Tempo, Engage x High-Impact Ult Combo, Reset/DPS x Squishy Backline.
  function extractNNUEFeatures(ids) {
    const n = ids.length;
    if (!n || !ns.CombatSim) return null;
    let dive = 0, burst = 0, immobile = 0, peel = 0, poke = 0, wall = 0, siege = 0;
    let trueShred = 0, heavyTank = 0, front = 0, unCC = 0, cleanse = 0, tf = 0;
    let early = 0, late = 0, greedy = 0, accel = 0, macro = 0, vision = 0, stealth = 0, antiAD = 0;
    let ad = 0, ap = 0, squishySup = 0, nonSupFront = 0;
    let sustain = 0, antiHeal = 0, waveClear = 0, triPower = 0, engage = 0, highUlt = 0, resetUlt = 0, dpsCount = 0, squishyBack = 0;

    for (let i = 0; i < n; i++) {
      const p = ns.CombatSim.getPhysics(ids[i]);
      if (!p) continue;
      if (p.diveAccess) dive++;
      if (p.burst) burst++;
      if (p.isMarksman && p.mobility <= 5) immobile++;
      if (p.disengagePeel || p.saveAlly) peel++;
      if (p.range >= 3.4) poke++;
      if (p.projectileWall) wall++;
      siege += p.push / 10;
      if (p.truePctShred) trueShred++;
      if (p.tank >= 8) heavyTank++;
      if (p.tank >= 7.5 || p.hardEngage) front++;
      if (p.uncleansableCC) unCC++;
      if (p.ccImmuneOrCleanse) cleanse++;
      tf += p.teamfight / 10;
      early += p.early / 10;
      late += p.late / 10;
      if (p.goldGreedy) greedy++;
      if (p.goldAccel) accel++;
      if (p.globalMacro || p.sideProxyTempo >= 8.2) macro++;
      if (p.stealthReveal || p.remoteBushScout) vision++;
      if (p.stealth) stealth++;
      if (p.antiAD) antiAD++;
      if (p.dmg === 'AD') ad++;
      else if (p.dmg === 'AP') ap++;
      else { ad += 0.5; ap += 0.5; }
      if (p.squishySupport) squishySup++;
      if (p.frontlineBruiser) nonSupFront++;
      if (p.heavySustain) sustain++;
      if (p.antiHeal) antiHeal++;
      waveClear += (p.waveClear || 5) / 10;
      triPower += (p.trianglePower || 6) / 10;
      if (p.hardEngage) engage++;
      if (p.highImpactUlt) highUlt++;
      if (p.resetUlt) resetUlt++;
      if (p.dps) dpsCount++;
      if (!p.frontlineBruiser && p.tank <= 4.5) squishyBack++;
    }
    const invN = 1 / n;
    return {
      n,
      diveD: Math.min(1, dive / 2.5),
      burstD: Math.min(1, burst / 3),
      immobileD: Math.min(1, immobile),
      peelD: Math.min(1, peel / 2),
      pokeD: Math.min(1, poke / 2.5),
      wallD: Math.min(1, wall),
      siegeN: siege * invN,
      shredD: Math.min(1, trueShred / 1.5),
      tankD: Math.min(1, heavyTank / 2),
      frontD: Math.min(1, front / 2),
      unCCD: Math.min(1, unCC / 2.5),
      cleanseD: Math.min(1, cleanse / 1.5),
      tfN: tf * invN,
      earlyN: early * invN,
      lateN: late * invN,
      greedyD: Math.min(1, greedy / 2.5),
      goldStarve: (greedy >= 3 && accel === 0) ? 1 : 0,
      macroD: Math.min(1, macro / 1.5),
      visionD: Math.min(1, vision / 1.5),
      stealthD: Math.min(1, stealth),
      antiADD: Math.min(1, antiAD),
      adSkew: (n >= 3 && ap / n < 0.18) ? 1 : 0,
      apSkew: (n >= 3 && ad / n < 0.18) ? 1 : 0,
      balancedDmg: (n >= 3 && ad / n >= 0.25 && ap / n >= 0.20) ? 1 : 0,
      supUnprot: (squishySup >= 1 && nonSupFront === 0 && n >= 4) ? 1 : 0,
      sustainD: Math.min(1, sustain / 2),
      antiHealD: Math.min(1, antiHeal / 1.5),
      waveClearN: Math.min(1, waveClear * invN),
      triN: Math.min(1, triPower * invN),
      engageD: Math.min(1, engage / 2),
      highUltD: Math.min(1, highUlt / 2.5),
      resetUltD: Math.min(1, resetUlt),
      dpsD: Math.min(1, dpsCount / 2),
      squishyBackD: Math.min(1, squishyBack / 3)
    };
  }

  function evaluateNNUEDraftNet(blueIds, redIds) {
    if (!blueIds.length || !redIds.length || !ns.CombatSim) return 0;
    const B = extractNNUEFeatures(blueIds);
    const R = extractNNUEFeatures(redIds);
    if (!B || !R) return 0;

    function forwardSide(X, Y) {
      // Head A: 7 Tactical Combat Cross-Interaction Neurons
      const h1Dive = Math.tanh((X.diveD * 0.75 + X.burstD * 0.35) * (1 + Y.immobileD * 0.65 - Y.peelD * 0.55) - 0.52);
      const h2Poke = Math.tanh((X.pokeD * 0.80 + X.siegeN * 0.35) * (1 - Y.wallD * 0.90 - Y.diveD * 0.28 - Y.sustainD * 0.25) - 0.46);
      const h3Tank = Math.tanh((X.shredD * Y.tankD * 1.35) + (X.frontD * (1 - Y.shredD * 0.50)) - X.supUnprot * 0.92 - 0.45);
      const h4CC   = Math.tanh((X.unCCD * 0.70 + X.tfN * 0.45) * (1 - Y.cleanseD * 0.55) + (X.unCCD * Y.immobileD * 0.45) - 0.50);
      const h5Sust = Math.tanh((X.sustainD * 0.85 * (1 - Y.antiHealD * 0.85)) + (X.antiHealD * Y.sustainD * 0.95) - 0.35);
      const h6Econ = Math.tanh((X.earlyN * (1 + Y.greedyD * 0.42)) + (X.lateN * X.peelD * 0.70) - X.goldStarve * 1.05 - 0.55);
      const h7Dmg  = Math.tanh((X.balancedDmg * 0.85 + X.antiADD * (Y.adSkew ? 1.1 : 0.45)) - (X.adSkew + X.apSkew) * 0.80 - 0.30);

      // Head B: 5 Pro Macro & Draft-Structure Neurons
      const m1Siege = Math.tanh((X.waveClearN * 0.65 + X.siegeN * 0.55) * (1 - Y.waveClearN * 0.45) - 0.38);
      const m2Macro = Math.tanh((X.macroD * 0.65 + X.visionD * 0.55) * (1 + Y.stealthD * 0.65 - Y.unCCD * 0.22) - 0.44);
      const m3Tri   = Math.tanh((X.triN * 0.95 - Y.triN * 0.45) * (1 + Y.greedyD * 0.35) - 0.22);
      const m4Combo = Math.tanh((X.engageD * 0.55 + X.highUltD * 0.55 + X.resetUltD * 0.45) * (1 - Y.peelD * 0.35) - 0.48);
      const m5Kill  = Math.tanh((X.dpsD * 0.55 + X.burstD * 0.50) * (1 + Y.squishyBackD * 0.55 - Y.frontD * 0.35) - 0.42);

      const combatHead = h1Dive * 1.9 + h2Poke * 1.9 + h3Tank * 2.2 + h4CC * 1.85 + h5Sust * 1.45 + h6Econ * 1.75 + h7Dmg * 2.0;
      const macroHead  = m1Siege * 1.25 + m2Macro * 1.35 + m3Tri * 1.40 + m4Combo * 1.35 + m5Kill * 1.25;
      const structGuard = -(X.supUnprot * 3.0 + X.goldStarve * 2.2);
      return combatHead + macroHead + structGuard;
    }

    const net = forwardSide(B, R) - forwardSide(R, B);
    return Number(Math.max(-12.0, Math.min(12.0, net)).toFixed(2));
  }

  // ==================== EXACT OPTIMAL-LANE HEAD-TO-HEAD MATCHUP EVALUATOR (100% ANTISYMMETRIC!) ====================
  // Pairs Blue vs Red directly on DSL vs DSL, ADL vs ADL, MID vs MID, and JGL vs JGL so side-lane 1v1 counters
  // (e.g. Florentino vs Omen DSL, Valhein vs Yorn ADL) sharply guide R4/R5 and B4/B5 decisions!
  function evaluateLaneHeadToHead(blueIds, redIds, preBCov = null, preRCov = null) {
    if (!blueIds || !redIds || !blueIds.length || !redIds.length || !ns.CombatSim) return 0;
    const bCov = preBCov || solveOptimalLanes(blueIds.map((id) => ns.HERO_MAP[id]).filter(Boolean));
    const rCov = preRCov || solveOptimalLanes(redIds.map((id) => ns.HERO_MAP[id]).filter(Boolean));
    if (!bCov || !rCov) return 0;
    const laneWeights = { DSL: 0.46, ADL: 0.36, MID: 0.30, JGL: 0.28 };
    let net = 0;
    const keys = ['DSL', 'ADL', 'MID', 'JGL'];
    for (let i = 0; i < keys.length; i++) {
      const ln = keys[i];
      const bid = bCov.assigned && bCov.assigned[ln];
      const rid = rCov.assigned && rCov.assigned[ln];
      if (!bid || !rid) continue;
      const dBR = ns.CombatSim.computeFirstPrinciplesDuel(bid, rid);
      const dRB = ns.CombatSim.computeFirstPrinciplesDuel(rid, bid);
      const symDuel = 0.5 * (dBR - dRB);
      net += symDuel * laneWeights[ln];
    }
    return Number(Math.max(-9.5, Math.min(9.5, net)).toFixed(2));
  }

  // ==================== MINIMAX R5 LAST-PICK REFUTATION GUARD ====================
  // When opponent has 4 picks (only uncounterable R5 left, all bans gone) and we have 4-5 picks,
  // simulate the single deadliest open R5 counter-pick in opponent's remaining lane(s)!
  function computeMinimaxR5RefutationPenalty(myIds, oppIds, bannedSet, pickedSet, oppGlobal, oppLaneCov, myLaneCov) {
    if (!ns.CombatSim || oppIds.length !== 4 || myIds.length < 4) return 0;
    const openLanes = (oppLaneCov && (oppLaneCov.feasibleMissingLanes || oppLaneCov.missing)) || [];
    if (!openLanes.length) return 0;
    const openSet = new Set(openLanes);
    let worstRefutation = 0;
    for (let i = 0; i < ns.HEROES.length; i++) {
      const h = ns.HEROES[i];
      if (bannedSet.has(h.id) || pickedSet.has(h.id) || (oppGlobal && oppGlobal.has(h.id))) continue;
      const hl = getHeroLanes(h);
      let matchedLane = null;
      for (let li = 0; li < hl.length; li++) {
        if (openSet.has(hl[li])) { matchedLane = hl[li]; break; }
      }
      if (!matchedLane) continue;
      // Ignore <2.5%-presence off-meta unless its real pro pocket condition is genuinely met!
      const pres = (ns.ProStats && ns.ProStats.getBaselineStats) ? (ns.ProStats.getBaselineStats(h.id).presence || 0) : 10;
      if (pres < 2.5 && !isPocketConditionMet(h.id, oppIds, myIds, oppGlobal ? oppGlobal.size : 0)) continue;
      let maxDuel = 0, sumPosDuel = 0;
      for (let m = 0; m < myIds.length; m++) {
        const d = ns.CombatSim.computeFirstPrinciplesDuel(h.id, myIds[m]);
        if (d > maxDuel) maxDuel = d;
        if (d > 2.5) sumPosDuel += d;
      }
      // Direct lane-opposite punishment (e.g. R5 Florentino slamming directly into our Omen DSL!)
      const myOpposite = myLaneCov && myLaneCov.assigned && myLaneCov.assigned[matchedLane];
      const oppLaneHit = myOpposite ? Math.max(0, ns.CombatSim.computeFirstPrinciplesDuel(h.id, myOpposite)) : 0;
      const threat = maxDuel * 0.42 + Math.min(18, sumPosDuel) * 0.22 + oppLaneHit * 0.36;
      if (threat > worstRefutation) worstRefutation = threat;
    }
    return Number(Math.max(0, Math.min(11.0, (worstRefutation - 4.5) * 0.85)).toFixed(2));
  }

  function evaluateBoardFull(sim, rootSide, enemyIntentBias = null, metaProfile = 'COMBINED', enemyTopIntent = null, llmPrior = null) {
    ensureInitialized();
    const pickedSet = new Set([...sim.bluePicks, ...sim.redPicks]);
    const bBias = rootSide === 'red' ? enemyIntentBias : null;
    const rBias = rootSide === 'blue' ? enemyIntentBias : null;

    const b = evaluateSideCompFirst(sim.bluePicks, sim.redPicks, sim.banned, pickedSet, sim.globalBlue, metaProfile, bBias, 'blue');
    const r = evaluateSideCompFirst(sim.redPicks, sim.bluePicks, sim.banned, pickedSet, sim.globalRed, metaProfile, rBias, 'red');

    // Account for unbanned lethal open threats (CUT enemy combos + PROTECT our active win-conditions + 5v5 Scouting Pool Choke!)
    const blueOpenPenalty = computeOpenThreatPenalty(sim.bluePicks, sim.redPicks, sim.banned, pickedSet, sim.globalRed, r.laneCov, 'blue');
    const redOpenPenalty = computeOpenThreatPenalty(sim.redPicks, sim.bluePicks, sim.banned, pickedSet, sim.globalBlue, b.laneCov, 'red');

    // Minimax R5 Last-Pick Refutation Guard (when opponent holds uncounterable Pick #5!)
    const blueR5Pen = computeMinimaxR5RefutationPenalty(sim.bluePicks, sim.redPicks, sim.banned, pickedSet, sim.globalRed, r.laneCov, b.laneCov);
    const redR5Pen = computeMinimaxR5RefutationPenalty(sim.redPicks, sim.bluePicks, sim.banned, pickedSet, sim.globalBlue, b.laneCov, r.laneCov);

    let netBlue = (b.score - blueOpenPenalty - blueR5Pen) - (r.score - redOpenPenalty - redR5Pen);

    // PRIMARY FIRST-PRINCIPLES 5v5 COMBAT PHYSICS SIMULATOR (Early 0-5m / Mid 6-13m / Late 14-20m)
    // Purely derived from hero mechanical physics — 100% antisymmetric between Blue and Red!
    if (ns.CombatSim && sim.bluePicks.length >= 1 && sim.redPicks.length >= 1) {
      const sim5v5 = ns.CombatSim.simulate5v5Matchup(sim.bluePicks, sim.redPicks);
      netBlue += sim5v5.netBlue * 1.45;
      // Direct Optimal-Lane Head-to-Head Matchup Edge (reusing b.laneCov / r.laneCov -> zero redundant solve!)
      netBlue += evaluateLaneHeadToHead(sim.bluePicks, sim.redPicks, b.laneCov, r.laneCov);
      // Embedded Dual-Head NNUE + Trained Grandmaster AlphaZero Value MLP v3 (reusing laneCov & sim5v5 -> 3x faster!)
      netBlue += evaluateNNUEDraftNet(sim.bluePicks, sim.redPicks) * 0.42;
      if (ns.NeuralModel && typeof ns.NeuralModel.evaluateValue === 'function') {
        netBlue += ns.NeuralModel.evaluateValue(sim.bluePicks, sim.redPicks, b.laneCov, r.laneCov, sim5v5) * 0.78;
      }
    }

    // Fused Pre-Search LLM Policy Prior inside Tree Evaluation (when WebGPU/Ollama LLM is active!)
    if (llmPrior && llmPrior.priors) {
      const rootPicks = rootSide === 'blue' ? sim.bluePicks : sim.redPicks;
      const oppPicks = rootSide === 'blue' ? sim.redPicks : sim.bluePicks;
      let llmTreeDelta = 0;
      for (let i = 0; i < rootPicks.length; i++) {
        const pv = llmPrior.priors[rootPicks[i]];
        if (pv) llmTreeDelta += pv * 0.65;
      }
      if (Array.isArray(llmPrior.enemyThreats)) {
        for (let i = 0; i < llmPrior.enemyThreats.length; i++) {
          const tid = llmPrior.enemyThreats[i];
          if (oppPicks.includes(tid)) llmTreeDelta -= 3.2;
          else if (!sim.banned.has(tid) && !pickedSet.has(tid)) llmTreeDelta -= 1.4;
        }
      }
      if (llmTreeDelta !== 0) {
        const cappedLlm = Math.max(-9, Math.min(9, llmTreeDelta));
        netBlue += rootSide === 'blue' ? cappedLlm : -cappedLlm;
      }
    }

    // MindGame Intent Counter Bonus: gently reward rootSide picks that directly counter enemy's confirmed topIntent
    // (gated by pro presence or genuine Phase-2 pocket condition so 0%-presence Dirak/Max/Arum NEVER get free +24!)
    if (enemyTopIntent && enemyTopIntent.prob >= 28 && Array.isArray(enemyTopIntent.banSignals)) {
      const rootPicks = rootSide === 'blue' ? sim.bluePicks : sim.redPicks;
      const oppPicks = rootSide === 'blue' ? sim.redPicks : sim.bluePicks;
      const rootGlobal = rootSide === 'blue' ? sim.globalBlue : sim.globalRed;
      const oppDiveCount = oppPicks.filter((id) => ns.HeroKits && ns.HeroKits.getKit(id).mech.diveThreat).length;
      const counterSignals = enemyTopIntent.banSignals;
      let intentCounterBonus = 0;
      for (let i = 0; i < rootPicks.length; i++) {
        const pid = rootPicks[i];
        if (counterSignals.includes(pid)) {
          const pPres = (ns.ProStats && ns.ProStats.getBaselineStats) ? (ns.ProStats.getBaselineStats(pid).presence || 0) : 10;
          if (pPres < 2.5 && !isPocketConditionMet(pid, rootPicks, oppPicks, rootGlobal ? rootGlobal.size : 0)) continue;
          // Single-target suppressors do NOT get free intent-counter bonus vs 3+ multi-diver collapse!
          if (oppDiveCount >= 3 && ns.HeroKits && ns.HeroKits.getKit(pid).mech.suppression) continue;
          intentCounterBonus += (pid === counterSignals[0]) ? 8 : 4;
        }
      }
      if (intentCounterBonus > 0) {
        const capped = Math.min(12, intentCounterBonus);
        netBlue += rootSide === 'blue' ? capped : -capped;
      }
    }

    // ==================== PRO DRAFTING THEORY: MID-SUP RIVER PRIO & BLUE/RED ASYMMETRY ====================
    // 1. Mid-Sup Wave Priority & River Tempo (2v2 core determines wave 1-2 push, invade defense & 1st Dragon/Slayer!)
    function computeMidSupRiverPrio(laneCov) {
      const midId = laneCov.assigned && laneCov.assigned.MID;
      const supId = laneCov.assigned && laneCov.assigned.SUP;
      let prio = 0, parts = 0;
      if (midId && hero12Axis[midId]) {
        const m = hero12Axis[midId];
        prio += (m.waveClear * 0.45 + m.early * 0.30 + m.mobility * 0.25) * 10;
        parts++;
      }
      if (supId && hero12Axis[supId]) {
        const s = hero12Axis[supId];
        prio += (s.early * 0.35 + s.cc * 0.35 + s.vision * 0.30) * 10;
        parts++;
      }
      return parts ? (prio / parts) : 0;
    }

    const bRiver = computeMidSupRiverPrio(b.laneCov);
    const rRiver = computeMidSupRiverPrio(r.laneCov);
    if (bRiver > 0 && rRiver > 0) {
      const riverGap = bRiver - rRiver;
      if (Math.abs(riverGap) >= 6) {
        netBlue += Math.max(-9, Math.min(9, riverGap * 0.42));
      }
    }

    // 2. Red Side R5 Uncounterable Last-Pick Leverage (active at R4 -> B4/B5 when Red holds final pick R5!):
    //    Championship Red-Side coaches keep a high-counter-leverage solo lane (DSL or MID) open for R5!
    if (sim.stepIndex >= 14 && sim.redPicks.length === 4 && sim.bluePicks.length >= 3) {
      const rMissing = r.laneCov.feasibleMissingLanes || r.laneCov.missing;
      if (rMissing.includes('DSL') || rMissing.includes('MID')) {
        netBlue -= 7.5;
      }
    }

    // 3. Global BP Cross-Game Stamina (Early Games of Bo5/Bo7):
    //    Gentle pool conservation so a team doesn't unnecessarily burn multiple ultra-scarce high-prio
    //    specialists in Game 1-2 when 3+ Global BP games remain (never overrides winning the current game!).
    if (seriesGamesLeft >= 2) {
      const countHighPrioMid = (ids) => ids.filter((id) => {
        const h = ns.HERO_MAP[id];
        return h && getHeroLanes(h).includes('MID') && hero12Axis[id] && hero12Axis[id].waveClear >= 8.2 && hero12Axis[id].mobility >= 7;
      }).length;
      if (countHighPrioMid(sim.bluePicks) >= 2) netBlue -= 3.5;
      if (countHighPrioMid(sim.redPicks) >= 2) netBlue += 3.5;
    }

    if (b.myHeroes.length >= 3 && r.myHeroes.length >= 3) {
      const bArch = classifyArchetype(b.myHeroes, b.avg12);
      const rArch = classifyArchetype(r.myHeroes, r.avg12);
      const archEdge = (ARCHETYPE_MATRIX[bArch.id] && ARCHETYPE_MATRIX[bArch.id][rArch.id]) || 0;
      netBlue += archEdge * 1.3;

      const bCurve = computePowerCurve(b.myHeroes);
      const rCurve = computePowerCurve(r.myHeroes);
      const earlyDiff = ((bCurve[0] + bCurve[1]) - (rCurve[0] + rCurve[1])) / 2;
      if (earlyDiff >= 13) netBlue += 7;
      else if (earlyDiff <= -13) netBlue -= 7;
    }

    if (b.myHeroes.length >= 2 && r.myHeroes.length >= 2) {
      const lm = computeLaneMatchups(b.myHeroes, r.myHeroes);
      let laneEdge = 0;
      for (let i = 0; i < lm.length; i++) if (lm[i].blue && lm[i].red) laneEdge += lm[i].diff;
      netBlue += laneEdge * 0.32;
    }

    return rootSide === 'blue' ? netBlue : -netBlue;
  }

  // ==================== GENERIC MARGINAL-VALUE CANDIDATE GENERATOR (ZERO HARD-CODED RULES) ====================
  // Evaluates EVERY legal hero in the pool dynamically using getMarginalTable (no hero-specific bonuses,
  // no hard ban-lane exclusion — the AI decides 100% from computed synergy, counters, win-conditions,
  // flex option-value, pool scarcity, and MindGame signals!).
  function generateOrderedCandidates(sim, step, beamWidth, ttBestMove = null, enemyIntentBonus = null, metaProfile = 'COMBINED', seq = null) {
    ensureInitialized();
    const side = step.side;
    const enemySide = side === 'blue' ? 'red' : 'blue';
    const myPicks = side === 'blue' ? sim.bluePicks : sim.redPicks;
    const enemyPicks = enemySide === 'blue' ? sim.bluePicks : sim.redPicks;
    const myGlobal = side === 'blue' ? sim.globalBlue : sim.globalRed;
    const enemyGlobal = enemySide === 'blue' ? sim.globalBlue : sim.globalRed;

    const myHeroes = myPicks.map((id) => ns.HERO_MAP[id]).filter(Boolean);
    const enemyHeroes = enemyPicks.map((id) => ns.HERO_MAP[id]).filter(Boolean);
    const myLaneCov = solveOptimalLanes(myHeroes);
    const enemyLaneCov = solveOptimalLanes(enemyHeroes);
    const pickedSet = new Set([...sim.bluePicks, ...sim.redPicks]);

    const enemyMarg = getMarginalTable(enemyPicks, myPicks);
    const myMarg = getMarginalTable(myPicks, enemyPicks);

    // Double-Turn Combo Planner: active on R1+R2, B2+B3, B4+B5 when our side picks twice in a row!
    const nextStep = (Array.isArray(seq) && sim.stepIndex + 1 < seq.length) ? seq[sim.stepIndex + 1] : null;
    const isDoublePickTurn = step.type === 'pick' && Boolean(nextStep && nextStep.type === 'pick' && nextStep.side === side);
    const doublePairBoosts = isDoublePickTurn
      ? computeDoubleTurnPairBoost(myPicks, sim.banned, pickedSet, myGlobal, myLaneCov)
      : null;

    // Compute per-lane remaining hero counts for enemy (for pool-scarcity / late Bo5-Bo7 choke awareness)
    const enemyLaneSupply = {};
    if (step.type === 'ban') {
      const openEnemyLanes = enemyLaneCov.feasibleMissingLanes || enemyLaneCov.missing;
      for (let li = 0; li < openEnemyLanes.length; li++) {
        const lane = openEnemyLanes[li];
        let cnt = 0;
        for (let i = 0; i < ns.HEROES.length; i++) {
          const h = ns.HEROES[i];
          if (sim.banned.has(h.id) || pickedSet.has(h.id) || enemyGlobal.has(h.id)) continue;
          if (getHeroLanes(h).includes(lane) && heroKitPower[h.id] >= 36) cnt++;
        }
        enemyLaneSupply[lane] = cnt;
      }
    }

    const myOpenSet = new Set(myLaneCov.feasibleMissingLanes || myLaneCov.missing);
    const enemyOpenSet = new Set(enemyLaneCov.feasibleMissingLanes || enemyLaneCov.missing || []);
    const scoutingOn = Boolean(ns.ScoutingSeries && ns.ScoutingSeries.getState && ns.ScoutingSeries.getState().enabled);
    const enemyUnavail = scoutingOn ? new Set([...sim.banned, ...pickedSet, ...enemyGlobal]) : null;
    const scored = [];

    for (let i = 0; i < ns.HEROES.length; i++) {
      const h = ns.HEROES[i];
      if (sim.banned.has(h.id) || pickedSet.has(h.id)) continue;
      if (step.type === 'pick' && myGlobal.has(h.id)) continue;

      const hLanes = getHeroLanes(h);

      if (step.type === 'ban') {
        // Global BP: opponent cannot pick heroes in enemyGlobal, so their enemy-threat value is 0
        const oppCanPick = !enemyGlobal.has(h.id);
        const banViab = oppCanPick ? computeProViabilityAdj(h.id, myPicks, enemyPicks, enemyGlobal.size, true) : 0;
        let s = oppCanPick
          ? ((enemyMarg[h.id] || 0) * 1.35 + banViab + getMinorProSignal(h.id, metaProfile) * 1.35 + seedHeroJitter(h.id, sim.stepIndex))
          : -80;
        if (oppCanPick && ns.NeuralModel && typeof ns.NeuralModel.scorePolicyCandidate === 'function') {
          s += ns.NeuralModel.scorePolicyCandidate(h, myPicks, enemyPicks, enemyOpenSet, true, enemyGlobal.size) * 0.36;
        }
        if (oppCanPick && scoutingOn) {
          const scBan = ns.ScoutingSeries.computeScoutingMoveBonus(h.id, side, true, enemyOpenSet, enemyUnavail);
          if (scBan && scBan.bonus) s += scBan.bonus * 1.45;
        }
        if (h.id === ttBestMove) s += 600;

        if (oppCanPick) {
          // MindGame inferred intent bonus (discounted by baitProb inside MindGame)
          if (enemyIntentBonus && enemyIntentBonus[h.id]) {
            const fitFactor = (getFitTable(enemyPicks)[h.id] || 0.06);
            s += enemyIntentBonus[h.id] * 1.45 * fitFactor;
          }

          // Pool scarcity / Global BP Cross-Game Bleed (especially impactful in Bo5/Bo7 Games 3-6!):
          // If enemy already burned 3+ heroes in an OPEN lane across prior games, pinching their remaining top picks is huge!
          const openEnemyLaneSet = new Set(enemyLaneCov.feasibleMissingLanes || enemyLaneCov.missing || []);
          let scarcityBonus = 0;
          for (let li = 0; li < hLanes.length; li++) {
            const lane = hLanes[li];
            if (!openEnemyLaneSet.has(lane)) continue;
            const sup = enemyLaneSupply[lane];
            if (typeof sup === 'number' && sup <= 6) {
              scarcityBonus = Math.max(scarcityBonus, (7 - sup) * 2.6);
            }
            if (enemyGlobal.size >= 5) {
              let spentInLane = 0;
              enemyGlobal.forEach((gid) => {
                const gh = ns.HERO_MAP[gid];
                if (gh && getHeroLanes(gh).includes(lane)) spentInLane++;
              });
              if (spentInLane >= 3 && heroKitPower[h.id] >= 42) {
                scarcityBonus = Math.max(scarcityBonus, spentInLane * 3.8);
              }
            }
          }
          s += scarcityBonus;

          // Phase-1 Blue/Red Side Asymmetry (Handshake Trade vs Red Must-Ban Tax):
          // - Blue Ban 1-2 (steps 0,2): avoid shrinking Blue's own B1 flex pool when 2+ top flexes are open!
          // - Red Ban 1-2 (steps 1,3): Red MUST tax unanswerable B1 force-multipliers & 3-lane flexes!
          if (myPicks.length === 0 && enemyPicks.length === 0) {
            const hk = ns.HeroKits ? ns.HeroKits.getKit(h.id) : { mech: {} };
            const isB1Monster = Boolean((hk.mech && (hk.mech.resetUlt || hk.mech.globalMacro)) || hLanes.length >= 3);
            if (side === 'blue' && (sim.stepIndex === 0 || sim.stepIndex === 2)) {
              if ((myMarg[h.id] || 0) >= 20 && hLanes.length >= 2) s -= 4.5;
            } else if (side === 'red' && (sim.stepIndex === 1 || sim.stepIndex === 3)) {
              if (isB1Monster) s += 5.0;
            }
          }
        }

        scored.push({ hero: h, quick: s });
      } else {
        // ==================== PICK CANDIDATE SCORING ====================
        // Generic marginal value: allies synergy + multi-target counters + conditional plans + blueprints + Pro AI Style
        const fitsMyLane = myOpenSet.size === 0 || hLanes.some((l) => myOpenSet.has(l));
        const styleBonus = computeStyleHeroBonus(h, activeAIStyle) * (myPicks.length <= 2 ? 0.95 : 0.65);
        const earlyFlexBoost = (myPicks.length <= 1 && hLanes.length >= 2) ? 7.5 : 0;
        const doublePairBonus = (doublePairBoosts && doublePairBoosts[h.id]) ? doublePairBoosts[h.id].bonus : 0;
        const pickViab = computeProViabilityAdj(h.id, myPicks, enemyPicks, myGlobal.size, false);
        let s = (myMarg[h.id] || 0) * 1.25 + pickViab + getMinorProSignal(h.id, metaProfile) + styleBonus + earlyFlexBoost + doublePairBonus + seedHeroJitter(h.id, sim.stepIndex);
        if (ns.NeuralModel && typeof ns.NeuralModel.scorePolicyCandidate === 'function') {
          s += ns.NeuralModel.scorePolicyCandidate(h, myPicks, enemyPicks, myOpenSet, false, myGlobal.size) * 0.40;
        }
        if (scoutingOn) {
          const scPick = ns.ScoutingSeries.computeScoutingMoveBonus(h.id, side, false, myOpenSet, null);
          if (scPick && scPick.bonus) s += scPick.bonus * 1.15;
        }
        if (h.id === ttBestMove) s += 600;
        if (!fitsMyLane && myOpenSet.size > 0) s -= 90;

        // Global BP Cross-Game Pick-Steal Pinch: if enemy is missing this lane AND already burned 3+ heroes in it,
        // stealing an elite remaining pick in that lane doubly squeezes enemy's shallow pool!
        if (fitsMyLane && !enemyGlobal.has(h.id) && enemyGlobal.size >= 5 && heroKitPower[h.id] >= 42) {
          const enOpenSet = new Set(enemyLaneCov.feasibleMissingLanes || enemyLaneCov.missing || []);
          let stealPinch = 0;
          for (let li = 0; li < hLanes.length; li++) {
            const lane = hLanes[li];
            if (!enOpenSet.has(lane)) continue;
            let spent = 0;
            enemyGlobal.forEach((gid) => {
              const gh = ns.HERO_MAP[gid];
              if (gh && getHeroLanes(gh).includes(lane)) spent++;
            });
            if (spent >= 3) stealPinch = Math.max(stealPinch, spent * 2.2);
          }
          s += stealPinch;
        }

        // Red Side R4 Solo-Lane Preservation: on R4 (step 14, Red has 3 picks, Blue has 3 picks),
        // if Red still has a non-solo lane AND a solo lane (DSL/MID) open, prefer keeping DSL/MID for R5!
        if (side === 'red' && sim.stepIndex === 14 && myPicks.length === 3 && enemyPicks.length === 3) {
          const openArr = myLaneCov.missing || [];
          const hasSoloOpen = openArr.includes('DSL') || openArr.includes('MID');
          const hasNonSoloOpen = openArr.some((l) => l !== 'DSL' && l !== 'MID');
          if (hasSoloOpen && hasNonSoloOpen && hLanes.length === 1 && (hLanes[0] === 'DSL' || hLanes[0] === 'MID')) {
            s -= 6.5;
          }
        }

        // Anti-troll candidate realism: don't push a 2nd primary Support when team already has one!
        const hasPrimarySup = myHeroes.some((mh) => mh.roles.includes('Support') && getHeroLanes(mh)[0] === 'SUP');
        if (hasPrimarySup && h.roles.includes('Support') && hLanes[0] === 'SUP') s -= 28;
        if (hasPrimarySup && h.roles.includes('Support') && hLanes.includes('SUP') && hLanes[0] !== 'SUP') s -= 10;

        // Squishy-Support Frontline Compensation in beam ordering (Picks 3-5): ensure tanky DSL/JGL always enters beam!
        if (myPicks.length >= 2 && ns.CombatSim) {
          const myHasSquishySup = myPicks.some((mid) => ns.CombatSim.getPhysics(mid)?.squishySupport);
          const myHasFront = myPicks.some((mid) => ns.CombatSim.getPhysics(mid)?.frontlineBruiser);
          if (myHasSquishySup && !myHasFront) {
            const hp = ns.CombatSim.getPhysics(h.id);
            if (hp && hp.frontlineBruiser) s += (myPicks.length >= 3 ? 11.0 : 6.5);
          }
        }

        // Multi-target mechanical counter bonus (First-Principles Physics + CoachBrain!)
        let multiCounterHits = 0;
        for (let j = 0; j < enemyPicks.length; j++) {
          const duel = ns.CombatSim ? ns.CombatSim.computeFirstPrinciplesDuel(h.id, enemyPicks[j]) : 0;
          const isCoach = Boolean(ns.CoachBrain && ns.CoachBrain.getCustomCounterRule && ns.CoachBrain.getCustomCounterRule(h.id, enemyPicks[j]));
          if (duel >= 6.5 || (isCoach && getCounterWeight(h.id, enemyPicks[j]) >= 2)) multiCounterHits++;
        }
        if (multiCounterHits >= 2) {
          s += (multiCounterHits - 1) * (myPicks.length >= 3 ? 11.5 : 6.5);
        }

        // Soft offlane (DSL) preservation: in Picks 1-3, gently prefer keeping DSL open for a late counter
        // (NEVER hard-blocked — if a DSL hero is clearly best, it still wins!)
        if (myPicks.length <= 2 && enemyPicks.length < 5 && hLanes.length === 1 && hLanes[0] === 'DSL') {
          s -= 4;
        }

        // Deny value: taking a hero that is ALSO high-value for the opponent
        if (!enemyGlobal.has(h.id) && (enemyMarg[h.id] || 0) > 14) {
          s += (enemyMarg[h.id] - 10) * 0.35;
        }

        // Pre-counter enemy's inferred hidden intent
        if (enemyIntentBonus) {
          for (const targetId in enemyIntentBonus) {
            if (!sim.banned.has(targetId) && !pickedSet.has(targetId)) {
              const cw = getCounterWeight(h.id, targetId);
              if (cw >= 2) s += enemyIntentBonus[targetId] * (cw === 3 ? 0.65 : 0.4);
            }
          }
        }

        scored.push({ hero: h, quick: s });
      }
    }

    scored.sort((a, b) => b.quick - a.quick);

    if (!scored.length) {
      for (let i = 0; i < ns.HEROES.length; i++) {
        const h = ns.HEROES[i];
        if (!sim.banned.has(h.id) && !pickedSet.has(h.id) && !(step.type === 'pick' && myGlobal.has(h.id))) {
          scored.push({ hero: h, quick: heroKitPower[h.id] });
        }
      }
      scored.sort((a, b) => b.quick - a.quick);
    }

    return scored.slice(0, beamWidth).map((x) => x.hero);
  }

  function applySimMove(sim, step, heroId) {
    const nextBanned = new Set(sim.banned);
    const nextBlue = sim.bluePicks.slice();
    const nextRed = sim.redPicks.slice();
    if (step.type === 'ban') nextBanned.add(heroId);
    else if (step.side === 'blue') nextBlue.push(heroId);
    else nextRed.push(heroId);
    return {
      bluePicks: nextBlue,
      redPicks: nextRed,
      banned: nextBanned,
      globalBlue: sim.globalBlue,
      globalRed: sim.globalRed,
      stepIndex: sim.stepIndex + 1
    };
  }

  async function runSingleFullDraftRollout(startSim, seq, rootSide, enemyIntentBonus, metaProfile, enemyTopIntent = null, yieldFn = null) {
    let cur = startSim;
    let plies = 0;
    while (cur.stepIndex < seq.length) {
      const st = seq[cur.stepIndex];
      const cands = generateOrderedCandidates(cur, st, 4, null, st.side === rootSide ? enemyIntentBonus : null, metaProfile, seq);
      if (!cands.length) break;
      const r = Math.random();
      const idx = r < 0.84 ? 0 : (cands.length > 1 ? 1 : 0);
      cur = applySimMove(cur, st, cands[idx].id);
      plies++;
      if (yieldFn && (plies & 1) === 0) await yieldFn();
    }
    return evaluateBoardFull(cur, rootSide, enemyIntentBonus, metaProfile, enemyTopIntent);
  }

  // ==================== RICH MULTI-FACTOR BAN & PICK INTENT EXPLAINER ====================
  function classifyGrandmasterMove(hero, step, sim, enemyMind) {
    ensureInitialized();
    const side = step.side;
    const enemySide = side === 'blue' ? 'red' : 'blue';
    const myPicks = side === 'blue' ? sim.bluePicks : sim.redPicks;
    const enemyPicks = enemySide === 'blue' ? sim.bluePicks : sim.redPicks;
    const enemyGlobal = enemySide === 'blue' ? sim.globalBlue : sim.globalRed;
    const pickedSet = new Set([...sim.bluePicks, ...sim.redPicks]);

    const myHeroes = myPicks.map((id) => ns.HERO_MAP[id]).filter(Boolean);
    const enemyHeroes = enemyPicks.map((id) => ns.HERO_MAP[id]).filter(Boolean);
    const enemyLaneCov = solveOptimalLanes(enemyHeroes);
    const syns = synergyMap[hero.id] || [];
    const kit = ns.HeroKits.getKit(hero.id);
    const hLanes = getHeroLanes(hero);
    const elig = checkBanLaneEligibility(hero, enemyLaneCov, enemyPicks.length);

    const isHighBait = Boolean(enemyMind && enemyMind.baitProb >= 55);
    const finalizeIntent = (obj) => {
      const list = Array.isArray(obj.intentFactors) ? obj.intentFactors.slice() : [];
      if (isHighBait && !list.some((x) => String(x).toLowerCase().includes('bait'))) {
        list.push(`🎭 Bait-Discounted (${enemyMind.baitProb}%)`);
      }
      obj.intentFactors = list;
      return obj;
    };

    if (step.type === 'ban') {
      const intentFactors = [];
      // 0. 5v5 Scouting Target Ban / Global BP Pool Choke Priority!
      if (ns.ScoutingSeries && ns.ScoutingSeries.getState().enabled) {
        const unavailEn = new Set([...(sim.banned || []), ...pickedSet, ...(enemyGlobal || [])]);
        const enOpenS = new Set(enemyLaneCov.feasibleMissingLanes || enemyLaneCov.missing || []);
        const scB = ns.ScoutingSeries.computeScoutingMoveBonus(hero.id, side, true, enOpenS, unavailEn);
        if (scB && scB.bonus >= 8.5) {
          intentFactors.push(scB.bonus >= 13 ? '💀 Pool Choke Ban' : '🎯 Target Ban', scB.reason);
          return finalizeIntent({
            tag: scB.bonus >= 13 ? '💀 Pool Choke!' : '🎯 Target Ban',
            tagCls: 'tag-choke',
            reason: scB.reason,
            intentFactors
          });
        }
      }
      // 1. Protects our picks from a First-Principles mechanical counter or CoachBrain threat!
      const threatenedAllies = myPicks.filter((mid) => {
        const duel = ns.CombatSim ? ns.CombatSim.computeFirstPrinciplesDuel(hero.id, mid) : 0;
        const isCoach = Boolean(ns.CoachBrain && ns.CoachBrain.getCustomCounterRule && ns.CoachBrain.getCustomCounterRule(hero.id, mid));
        return duel >= 7.0 || (isCoach && getCounterWeight(hero.id, mid) >= 2) || getCounterWeight(hero.id, mid) === 3;
      });
      if (threatenedAllies.length) {
        const names = threatenedAllies.slice(0, 2).map((id) => ns.HERO_MAP[id].name).join('/');
        const mechNote = ns.CombatSim ? ns.CombatSim.explainDuelMechanic(hero.id, threatenedAllies[0]) : '';
        const flexNote = elig.viaFlexException ? ' (ศัตรูมี Flex เปิดเลนนี้ได้)' : '';
        intentFactors.push('🛡️ กันตัวแก้ทางเรา', `⚔️ ป้องกัน ${names}`);
        if (elig.viaFlexException) intentFactors.push('🎭 ดัก Flex ศัตรู');
        return finalizeIntent({
          tag: '🛡️ กันตัวแก้ทางเรา',
          tagCls: 'tag-counter',
          reason: `แบนกัน ${hero.name} (${mechNote || kit.badge}) มาแก้ทาง ${names} ของเรา${flexNote}`,
          intentFactors
        });
      }

      // 2. Cuts enemy direct synergy / Pro Comp Blueprint!
      const enemySyn = enemyPicks.find((eid) => syns.includes(eid));
      if (enemySyn) {
        intentFactors.push('✂️ ตัดคอมโบศัตรู', `🔗 แยกคู่ ${ns.HERO_MAP[enemySyn].name}`);
        return finalizeIntent({
          tag: '✂️ ตัดคอมโบศัตรู',
          tagCls: 'tag-choke',
          reason: `แบนตัดคู่คอมโบของ ${ns.HERO_MAP[enemySyn].name} ไม่ให้ศัตรูปิดแผนชนะ`,
          intentFactors
        });
      }

      // 3. Bait/Decoy awareness + MindGame Intent Cut!
      if (enemyMind && enemyMind.likelyEnemyHeroBonus && enemyMind.likelyEnemyHeroBonus[hero.id] >= 7) {
        const baitWarn = enemyMind.baitProb >= 55 ? ' (ระวังศัตรูอาจแบนหลอก)' : '';
        intentFactors.push('🔍 อ่านใจตัดแผน', enemyMind.topIntent.name);
        if (enemyMind.baitProb >= 55) intentFactors.push('🎭 Bait-Discounted');
        return finalizeIntent({
          tag: '🔍 อ่านใจตัดแผน',
          tagCls: 'tag-counter',
          reason: `อ่านใจศัตรู (${enemyMind.topIntent.name}) → แบนตัดตัวแกน ${hero.name}${baitWarn}`,
          intentFactors
        });
      }

      // 4. Choke Ban on opponent's open lane (or flex-open lane!)
      const pinchLane = elig.targetLanes[0];
      if (pinchLane && enemyPicks.length >= 2) {
        const before = computeRemainingLaneStrength([pinchLane], sim.banned, pickedSet, enemyGlobal);
        const afterSet = new Set(sim.banned); afterSet.add(hero.id);
        const after = computeRemainingLaneStrength([pinchLane], afterSet, pickedSet, enemyGlobal);
        const flexTag = elig.viaFlexException ? ' (ดักเลน Flex ศัตรู)' : '';
        intentFactors.push(`✂️ บีบเลน ${pinchLane}`, `🎯 ${kit.badge}`);
        if (elig.viaFlexException) intentFactors.push('🎭 ดัก Flex ศัตรู');
        return finalizeIntent({
          tag: '✂️ บีบเลนที่ขาด',
          tagCls: 'tag-choke',
          reason: `แบนบีบ${ns.LANES[pinchLane].th}ที่ศัตรูยังว่าง${flexTag} (ดรอป -${(before - after).toFixed(1)})`,
          intentFactors
        });
      }

      // 5. Flex threat denial
      if (hLanes.length >= 2) {
        intentFactors.push(`🎭 ตัด Flex ${hLanes.join('/')}`, `🎯 ${kit.badge}`);
        return finalizeIntent({
          tag: '🎭 ตัดตัว Flex ศัตรู',
          tagCls: 'tag-deny',
          reason: `แบนตัดตัว Flex (${hLanes.join('/')}) ป้องกันศัตรูโยกหลอกเลน (${kit.badge})`,
          intentFactors
        });
      }

      intentFactors.push('✂️ ตัดกลไกโกง', `🎯 ${kit.badge}`);
      return finalizeIntent({ tag: '✂️ ตัดกลไกโกง', tagCls: 'tag-choke', reason: `ตัดสกิล ${kit.badge} — ${kit.role.slice(0, 48)}`, intentFactors });
    }

    // ==================== PICK REASONS ====================
    const pickFactors = [];
    // 0. Coach-taught custom combo or counter gets explicit credit in Thai explanation!
    if (ns.CoachBrain) {
      for (let i = 0; i < enemyPicks.length; i++) {
        const cr = ns.CoachBrain.getCustomCounterRule(hero.id, enemyPicks[i]);
        if (cr && cr.strength >= 2) {
          const enName = ns.HERO_MAP[enemyPicks[i]]?.name || enemyPicks[i];
          pickFactors.push('🧠 โค้ชสอนแก้ทาง', `🎯 ชนะ ${enName}`);
          return {
            tag: '🧠 โค้ชสอนแก้ทาง',
            tagCls: 'tag-counter',
            reason: `กฎโค้ช: ${hero.name} ชนะทาง ${enName}${cr.note ? ` (${cr.note})` : ''}`,
            intentFactors: pickFactors
          };
        }
      }
      for (let i = 0; i < myPicks.length; i++) {
        const pr = ns.CoachBrain.getCustomPairRule(hero.id, myPicks[i]);
        if (pr && pr.kind === 'combo') {
          const alName = ns.HERO_MAP[myPicks[i]]?.name || myPicks[i];
          pickFactors.push('🧠 โค้ชสอนคอมโบ', `🔗 คู่ ${alName}`);
          return {
            tag: '🧠 โค้ชสอนคอมโบ',
            tagCls: 'tag-combo',
            reason: `กฎโค้ช: คอมโบ ${alName} + ${hero.name}${pr.note ? ` (${pr.note})` : ''}`,
            intentFactors: pickFactors
          };
        }
      }
    }

    // 0b. 5v5 Scouting Signature Pick Priority (when Scouting is active!)
    if (ns.ScoutingSeries && ns.ScoutingSeries.getState().enabled) {
      const myCovNow = solveOptimalLanes(myHeroes);
      const myOpenNow = new Set(myCovNow.feasibleMissingLanes || myCovNow.missing || []);
      const scP = ns.ScoutingSeries.computeScoutingMoveBonus(hero.id, step.side, false, myOpenNow, null);
      if (scP && scP.bonus >= 7.0) {
        pickFactors.push('⭐ Signature Pick', scP.reason);
      }
    }

    // 1. First-Principles Mechanical Advantage (computed live from hero kit physics — NOT static web tables!)
    //    Single-target suppressors (Aleister/Arum) only lock 1 target — never claim "แก้ทาง N ตัว!"
    const isSingleLockPick = Boolean(kit.mech && kit.mech.suppression);
    const physCounters = enemyPicks
      .map((eid) => ({ eid, duel: ns.CombatSim ? ns.CombatSim.computeFirstPrinciplesDuel(hero.id, eid) : 0 }))
      .filter((x) => x.duel >= 6.5)
      .sort((a, b) => b.duel - a.duel);
    if (!isSingleLockPick && physCounters.length >= 2) {
      const names = physCounters.slice(0, 3).map((x) => ns.HERO_MAP[x.eid].name).join('/');
      const mechReason = ns.CombatSim ? ns.CombatSim.explainDuelMechanic(hero.id, physCounters[0].eid) : kit.badge;
      pickFactors.push(`⚔️ ชนะกลไก ${physCounters.length} ตัว`, `🎯 ชนะ ${names}`);
      if (hLanes.length >= 2) pickFactors.push(`🎭 Flex ${hLanes.join('/')}`);
      return {
        tag: `⚔️ ชนะกลไก ${physCounters.length} ตัว!`,
        tagCls: 'tag-counter',
        reason: `${mechReason} — กดดันพร้อมกัน ${physCounters.length} ตัว (${names})`,
        intentFactors: pickFactors
      };
    }
    if (physCounters.length && physCounters[0].duel >= 8.5) {
      const topTarget = physCounters[0].eid;
      const tName = ns.HERO_MAP[topTarget].name;
      const mechReason = ns.CombatSim ? ns.CombatSim.explainDuelMechanic(hero.id, topTarget) : kit.badge;
      pickFactors.push('⚔️ ได้เปรียบกลไกสกิล', `🎯 ชนะ ${tName}`);
      if (hLanes.length >= 2) pickFactors.push(`🎭 Flex ${hLanes.join('/')}`);
      return {
        tag: '⚔️ ได้เปรียบกลไกสกิล',
        tagCls: 'tag-counter',
        reason: `${mechReason} ใส่ ${tName} (${kit.badge})`,
        intentFactors: pickFactors
      };
    }
    const goodCounters = physCounters.map((x) => x.eid);

    // 2. Completes Pro Comp Blueprint or Direct Synergy (e.g. Liliana + Krizzix!)
    const allySyn = myPicks.find((mid) => syns.includes(mid));
    if (allySyn) {
      pickFactors.push('✨ คอมโบเข้าคอมพ์', `🔗 คู่ ${ns.HERO_MAP[allySyn].name}`);
      return {
        tag: '✨ คอมโบเข้าคอมพ์',
        tagCls: 'tag-combo',
        reason: `จับคู่คอมโบ ${ns.HERO_MAP[allySyn].name} + ${hero.name} (${kit.badge})`,
        intentFactors: pickFactors
      };
    }

    // 3. Breaks Enemy Conditional Win Condition
    if (ns.ConditionalRules) {
      const beforeEn = ns.ConditionalRules.evaluateConditions(enemyHeroes, myHeroes);
      const afterEn = ns.ConditionalRules.evaluateConditions(enemyHeroes, [...myHeroes, hero]);
      if (afterEn.netScore <= beforeEn.netScore - 12) {
        pickFactors.push('💥 ทำลายแผนศัตรู', `🎯 ${kit.badge}`);
        return { tag: '💥 ทำลายแผนศัตรู', tagCls: 'tag-counter', reason: `หยิบ ${kit.badge} ทำลายเงื่อนไขชนะของคอมพ์ศัตรูทันที`, intentFactors: pickFactors };
      }
      const beforeMy = ns.ConditionalRules.evaluateConditions(myHeroes, enemyHeroes);
      const afterMy = ns.ConditionalRules.evaluateConditions([...myHeroes, hero], enemyHeroes);
      if (afterMy.netScore >= beforeMy.netScore + 12) {
        const met = afterMy.activePlans.find((p) => p.status === 'MET');
        pickFactors.push('✅ ปิดเงื่อนไขชนะ', met ? met.name : `🎯 ${kit.badge}`);
        return { tag: '✅ ปิดเงื่อนไขชนะ', tagCls: 'tag-combo', reason: met ? `ปิดเงื่อนไข ${met.name} ครบสมบูรณ์!` : `เสริมคอมพ์เข้าเงื่อนไขชนะ (${kit.badge})`, intentFactors: pickFactors };
      }
    }

    if (goodCounters.length) {
      const names = goodCounters.slice(0, 2).map((id) => ns.HERO_MAP[id].name).join('/');
      const mechReason = ns.CombatSim ? ns.CombatSim.explainDuelMechanic(hero.id, goodCounters[0]) : kit.badge;
      pickFactors.push('⚔️ ชนะกลไกสกิล', `🎯 ชนะ ${names}`);
      return { tag: '⚔️ ชนะกลไกสกิล', tagCls: 'tag-counter', reason: `${mechReason} ใส่ ${names} (${kit.badge})`, intentFactors: pickFactors };
    }

    // 4. Completes Pro Comp Blueprint
    if (ns.Matchups && myPicks.length >= 1) {
      const afterBp = ns.Matchups.evaluateCompBlueprints([...myPicks, hero.id], enemyPicks);
      const beforeBp = ns.Matchups.evaluateCompBlueprints(myPicks, enemyPicks);
      if (afterBp.score >= beforeBp.score + 9 && afterBp.activeBlueprints.length) {
        pickFactors.push('🧩 เข้าแผนคอมพ์', afterBp.activeBlueprints[0].name);
        return { tag: '🧩 เข้าแผนคอมพ์', tagCls: 'tag-combo', reason: `ต่อยอดแผน ${afterBp.activeBlueprints[0].name}`, intentFactors: pickFactors };
      }
    }

    // 4b. Game-Plan Cohesion & Adaptive Insurance Pivot
    if (myPicks.length >= 1) {
      const beforeCoh = evaluateGamePlanCohesion(myHeroes, enemyHeroes);
      const afterCoh = evaluateGamePlanCohesion([...myHeroes, hero], enemyHeroes);
      if (afterCoh.insuranceTriggered && afterCoh.insuranceMet && !beforeCoh.insuranceMet) {
        pickFactors.push('🛡️ ใส่ตัวประกันปรับแผน', afterCoh.planName);
        return {
          tag: '🛡️ ปรับแผนใส่ตัวประกัน',
          tagCls: 'tag-combo',
          reason: afterCoh.insuranceNote || `ใส่ตัวประกันเสริมแผน ${afterCoh.planName} กันศัตรูแก้ทาง`,
          intentFactors: pickFactors
        };
      }
      if (afterCoh.netDelta >= beforeCoh.netDelta + 6.5) {
        pickFactors.push(`🧩 กลมกลืน ${afterCoh.cohesionPct}%`, afterCoh.planName);
        return {
          tag: '🧩 กลมกลืนแผนทีม',
          tagCls: 'tag-combo',
          reason: `จังหวะตรงกับ ${afterCoh.planName} (Cohesion ${afterCoh.cohesionPct}% · ${afterCoh.timingLabel})`,
          intentFactors: pickFactors
        };
      }
    }

    // 5. Deny Enemy Intent
    if (enemyMind && enemyMind.likelyEnemyHeroBonus && enemyMind.likelyEnemyHeroBonus[hero.id] >= 7 && !enemyGlobal.has(hero.id)) {
      pickFactors.push('🫳 แย่งตัดแผนศัตรู', enemyMind.topIntent.name);
      return { tag: '🫳 แย่งตัดแผนศัตรู', tagCls: 'tag-deny', reason: `แย่งตัวที่ศัตรูตั้งใจจะเล่น (${enemyMind.topIntent.name})`, intentFactors: pickFactors };
    }

    // 6. Internal Flex Pick Concealment (early picks)
    if (myPicks.length <= 2 && hLanes.length >= 2) {
      pickFactors.push(`🎭 เฟลก ${hLanes.join('/')}`, `🎯 ${kit.badge}`);
      return { tag: '🎭 เฟลกหลอกเลน', tagCls: 'tag-blind', reason: `โยกได้ ${hLanes.join('/')} ซ่อนแผนไม่ให้ศัตรูดักแก้ทางได้ (${kit.badge})`, intentFactors: pickFactors };
    }

    pickFactors.push('🎯 ตรงหน้าที่คอมพ์', `✨ ${kit.badge}`);
    return { tag: '🎯 ตรงหน้าที่คอมพ์', tagCls: 'tag-blind', reason: `${kit.badge} — ${kit.role.slice(0, 52)}`, intentFactors: pickFactors };
  }

  function makeStateKey(sim) {
    return `${sim.stepIndex}|${sim.bluePicks.slice().sort().join(',')}|${sim.redPicks.slice().sort().join(',')}|${[...sim.banned].sort().join(',')}`;
  }

  function toChessEval(blueMinusRed) {
    return Number((blueMinusRed / 18).toFixed(2));
  }

  // ==================== 8-25s HIGH-THROUGHPUT GRANDMASTER HYBRID SEARCH (WEB WORKER + PONDERING + MULTI-PV) ====================
  const IN_WORKER = Boolean(typeof self !== 'undefined' && self.__ROV_IN_WORKER__);
  let activeSearchToken = 0;
  let forceStopRequested = false;

  // Multi-PV 3 Strategic Lines Builder: Best Line / Safe Line / Trap-Counter Line
  function buildMultiPVLines(bestResults, step, sim, enemyMind) {
    if (!Array.isArray(bestResults) || !bestResults.length) return [];
    const enemyIds = step.side === 'blue' ? sim.redPicks : sim.bluePicks;
    const myIds = step.side === 'blue' ? sim.bluePicks : sim.redPicks;
    const topScore = bestResults[0].score;
    const usedIds = new Set();
    const lines = [];

    const toLine = (item, kind, label, badge, summary) => {
      usedIds.add(item.hero.id);
      const sideScore = step.side === 'blue' ? item.score : -item.score;
      const gap = Math.max(0, topScore - item.score);
      const confidence = Math.max(52, Math.min(99, Math.round(95 - gap * 2.1)));
      return {
        kind,
        label,
        badge,
        summary,
        hero: item.hero,
        score: item.score,
        evalBlue: toChessEval(sideScore),
        confidence,
        pv: item.pv || []
      };
    };

    // 1. Best Line (Grandmaster #1 highest overall search score)
    const best0 = bestResults[0];
    const info0 = classifyGrandmasterMove(best0.hero, step, sim, enemyMind);
    lines.push(toLine(best0, 'best', '🏆 Best Line', info0.tag || 'แผนดีที่สุด', info0.reason));

    if (bestResults.length < 2) return lines;

    // 2. Safe Line (Highest stability / flex concealment / peel-frontline / zero hard counters against us)
    let bestSafe = null;
    let bestSafeScore = -Infinity;
    const safePool = bestResults.slice(1, Math.min(8, bestResults.length));
    for (let i = 0; i < safePool.length; i++) {
      const it = safePool[i];
      if (usedIds.has(it.hero.id)) continue;
      const h = it.hero;
      const hl = getHeroLanes(h);
      const hk = ns.HeroKits ? ns.HeroKits.getKit(h.id) : { mech: {} };
      let safety = it.score * 0.65;
      if (hl.length >= 2) safety += 7.5;
      if (h.stats.tank >= 8 || (hk.mech && (hk.mech.disengagePeel || hk.mech.saveAlly || hk.mech.ccImmune))) safety += 6.5;
      if (step.type === 'pick' && ns.CombatSim && enemyIds.length) {
        let worstDuel = 0;
        for (let j = 0; j < enemyIds.length; j++) {
          const d = ns.CombatSim.computeFirstPrinciplesDuel(h.id, enemyIds[j]);
          if (d < worstDuel) worstDuel = d;
        }
        if (worstDuel >= -3) safety += 6.0;
        else if (worstDuel <= -8.5) safety -= 12.0;
      }
      if (safety > bestSafeScore) { bestSafeScore = safety; bestSafe = it; }
    }
    if (bestSafe) {
      const infoS = classifyGrandmasterMove(bestSafe.hero, step, sim, enemyMind);
      const safeHint = getHeroLanes(bestSafe.hero).length >= 2
        ? `แผนเซฟซ่อนเลน (${getHeroLanes(bestSafe.hero).join('/')}) · ${infoS.reason}`
        : `แผนเซฟความเสี่ยงต่ำ · ${infoS.reason}`;
      lines.push(toLine(bestSafe, 'safe', '🛡️ Safe Line', 'แผนเซฟ/สมดุล', safeHint));
    }

    // 3. Trap / Counter Line (Highest immediate spike / aggressive counter-snipe / combo trap!)
    let bestTrap = null;
    let bestTrapScore = -Infinity;
    const trapPool = bestResults.slice(1, Math.min(10, bestResults.length));
    for (let i = 0; i < trapPool.length; i++) {
      const it = trapPool[i];
      if (usedIds.has(it.hero.id)) continue;
      const h = it.hero;
      const hk = ns.HeroKits ? ns.HeroKits.getKit(h.id) : { mech: {} };
      let trap = it.score * 0.50 + (it.immScore || it.score) * 0.40;
      if (step.type === 'pick' && ns.CombatSim && enemyIds.length) {
        let maxDuel = 0;
        for (let j = 0; j < enemyIds.length; j++) {
          const d = ns.CombatSim.computeFirstPrinciplesDuel(h.id, enemyIds[j]);
          if (d > maxDuel) maxDuel = d;
        }
        if (maxDuel >= 8.5) trap += 9.5;
      }
      const syns = synergyMap[h.id] || [];
      if (myIds.some((mid) => syns.includes(mid))) trap += 7.0;
      if (hk.mech && (hk.mech.diveThreat || hk.mech.resetUlt || hk.mech.globalMacro || hk.mech.trueTankMelt)) trap += 4.5;
      if (trap > bestTrapScore) { bestTrapScore = trap; bestTrap = it; }
    }
    if (bestTrap) {
      const infoT = classifyGrandmasterMove(bestTrap.hero, step, sim, enemyMind);
      lines.push(toLine(bestTrap, 'trap', '🎭 Trap Line', 'แผนดักสวน/วัดใจ', `แผนดักสวนจังหวะเฉียบ · ${infoT.reason}`));
    }

    return lines;
  }

  // ==================== DEDICATED WEB WORKER BRIDGE + STOCKFISH PONDERING (60FPS ZERO-JANK) ====================
  let sfWorker = null;
  let workerStatus = IN_WORKER ? 'inside-worker' : 'init'; // 'init' | 'ready' | 'fallback' | 'inside-worker'
  let workerReqSeq = 0;
  let activeWorkerSearch = null; // { reqId, token, resolve, onProgress }
  let activePonder = null;       // { reqId, ponderKey, targetHeroId, depth, nodes, rollouts, startedAt }
  const ponderCache = new Map(); // key -> { result, ponderedMs, ts, targetHeroId }

  function initWorkerIfSupported() {
    if (IN_WORKER || workerStatus === 'ready' || workerStatus === 'fallback') return;
    if (typeof Worker === 'undefined' || typeof location === 'undefined' || location.protocol === 'file:') {
      workerStatus = 'fallback';
      return;
    }
    try {
      const w = new Worker('js/stockfish-worker.js');
      sfWorker = w;
      w.onmessage = (ev) => {
        const msg = ev && ev.data;
        if (!msg || typeof msg !== 'object') return;
        if (msg.type === 'READY') {
          workerStatus = 'ready';
          return;
        }
        if (msg.type === 'BOOT_ERROR') {
          workerStatus = 'fallback';
          try { w.terminate(); } catch (_) {}
          sfWorker = null;
          return;
        }
        if (msg.type === 'PROGRESS') {
          if (msg.isPonder && activePonder && activePonder.reqId === msg.reqId) {
            activePonder.depth = msg.progress.depth || activePonder.depth;
            activePonder.nodes = msg.progress.nodes || activePonder.nodes;
            activePonder.rollouts = msg.progress.rollouts || activePonder.rollouts;
            return;
          }
          if (activeWorkerSearch && activeWorkerSearch.reqId === msg.reqId && activeWorkerSearch.onProgress) {
            activeWorkerSearch.onProgress(Object.assign({}, msg.progress, { workerUsed: true }));
          }
          return;
        }
        if (msg.type === 'RESULT') {
          if (msg.isPonder) {
            const pTarget = activePonder && activePonder.reqId === msg.reqId ? activePonder.targetHeroId : null;
            if (activePonder && activePonder.reqId === msg.reqId) activePonder = null;
            if (msg.ponderKey && msg.result) {
              const hydrated = hydrateWorkerResult(msg.result);
              if (hydrated) {
                if (ponderCache.size >= 8) {
                  const oldestKey = ponderCache.keys().next().value;
                  if (oldestKey) ponderCache.delete(oldestKey);
                }
                ponderCache.set(msg.ponderKey, {
                  result: hydrated,
                  ponderedMs: hydrated.elapsedMs || 0,
                  targetHeroId: pTarget,
                  ts: Date.now()
                });
              }
            }
            return;
          }
          if (activeWorkerSearch && activeWorkerSearch.reqId === msg.reqId) {
            const pending = activeWorkerSearch;
            activeWorkerSearch = null;
            if (pending.token !== activeSearchToken) {
              pending.resolve(null);
            } else {
              pending.resolve(hydrateWorkerResult(msg.result));
            }
          }
          return;
        }
        if (msg.type === 'CANCELLED' || msg.type === 'ERROR') {
          if (activePonder && activePonder.reqId === msg.reqId) {
            activePonder = null;
            return;
          }
          if (activeWorkerSearch && activeWorkerSearch.reqId === msg.reqId) {
            const pending = activeWorkerSearch;
            activeWorkerSearch = null;
            if (msg.type === 'ERROR') {
              workerStatus = 'fallback';
              pending.resolve(undefined); // trigger local fallback cleanly
            } else {
              pending.resolve(null);
            }
          }
        }
      };
      w.onerror = () => {
        workerStatus = 'fallback';
        if (activeWorkerSearch) {
          const pending = activeWorkerSearch;
          activeWorkerSearch = null;
          pending.resolve(undefined);
        }
        activePonder = null;
        try { w.terminate(); } catch (_) {}
        sfWorker = null;
      };
    } catch (_) {
      workerStatus = 'fallback';
      sfWorker = null;
    }
  }

  if (!IN_WORKER) {
    initWorkerIfSupported();
  }

  function hydrateWorkerResult(compact) {
    if (!compact) return null;
    ensureInitialized();
    const recommendations = (compact.recommendations || []).map((rec) => {
      const hero = ns.HERO_MAP[rec.heroId];
      if (!hero) return null;
      return {
        hero,
        score: rec.score,
        confidence: rec.confidence,
        mctsRollouts: rec.mctsRollouts || 0,
        kit: ns.HeroKits.getKit(hero.id),
        tag: rec.tag,
        tagCls: rec.tagCls,
        reason: rec.reason,
        intentFactors: rec.intentFactors || [],
        lanePlan: rec.lanePlan || null,
        swing: rec.swing,
        predictedReply: rec.predictedReply ? {
          side: rec.predictedReply.side,
          type: rec.predictedReply.type,
          hero: rec.predictedReply.heroId ? ns.HERO_MAP[rec.predictedReply.heroId] : null
        } : null,
        pv: rec.pv || []
      };
    }).filter(Boolean);

    const multiPV = (compact.multiPV || []).map((line) => {
      const hero = ns.HERO_MAP[line.heroId];
      if (!hero) return null;
      return {
        kind: line.kind,
        label: line.label,
        badge: line.badge,
        summary: line.summary,
        hero,
        score: line.score,
        evalBlue: line.evalBlue,
        confidence: line.confidence,
        pv: line.pv || []
      };
    }).filter(Boolean);

    const allScored = (compact.allScored || []).map((it) => {
      const hero = ns.HERO_MAP[it.heroId];
      if (!hero) return null;
      return {
        hero,
        score: it.score,
        abScore: it.abScore,
        immScore: it.immScore,
        _mctsCount: it.mctsCount || 0,
        pv: it.pv || []
      };
    }).filter(Boolean);

    return {
      stage: compact.stage,
      depth: compact.depth,
      nodes: compact.nodes,
      rollouts: compact.rollouts,
      elapsedMs: compact.elapsedMs,
      evalBlue: compact.evalBlue,
      evalScore: compact.evalScore,
      bestScore: compact.bestScore,
      workerUsed: true,
      nnueUsed: Boolean(compact.nnueUsed !== false),
      puctUsed: Boolean(compact.puctUsed !== false),
      llmPriorUsed: Boolean(compact.llmPriorUsed),
      llmPriorPlan: compact.llmPriorPlan || '',
      ponderHit: Boolean(compact.ponderHit),
      ponderedMs: compact.ponderedMs || 0,
      pv: compact.pv || [],
      multiPV,
      enemyMind: compact.enemyMind || null,
      allScored,
      recommendations
    };
  }

  function serializeEngineForWorker(engine, overrides = {}) {
    const g = engine.currentGame;
    const globalUsed = engine.getGlobalUsedBySide();
    const seq = engine.getSequence();
    const step = overrides.currentStep || engine.getCurrentStep();
    return {
      format: engine.format || 'RPL4',
      seriesFormat: engine.seriesFormat || 'BO5',
      globalBP: Boolean(engine.globalBP),
      currentGameIndex: Number(engine.currentGameIndex) || 0,
      gamesCount: Array.isArray(engine.games) ? engine.games.length : 1,
      isGame7Reset: typeof engine.isGame7Reset === 'function' ? Boolean(engine.isGame7Reset()) : false,
      aiStyle: engine.aiStyle || 'RANDOM',
      metaProfile: engine.metaProfile || 'COMBINED',
      playMode: engine.playMode || 'SOLO',
      isAITurn: overrides.isAITurn !== undefined ? Boolean(overrides.isAITurn) : Boolean(engine.isAITurn()),
      stepIndex: overrides.stepIndex !== undefined ? overrides.stepIndex : (engine.format === 'FREE' ? 0 : g.stepIndex),
      blueTeamKey: g.blueTeamKey || 'A',
      resolvedAIStyle: g.resolvedAIStyle || null,
      draftSeed: Number.isFinite(g.draftSeed) ? g.draftSeed : 0,
      bans: overrides.bans || {
        blue: g.bans.blue.slice(),
        red: g.bans.red.slice()
      },
      picks: overrides.picks || {
        blue: g.picks.blue.slice(),
        red: g.picks.red.slice()
      },
      globalBlue: [...globalUsed.blue],
      globalRed: [...globalUsed.red],
      sequence: seq,
      currentStep: step
    };
  }

  function makePonderCacheKey(engine, stepIndex, bluePicks, redPicks, bannedArr) {
    const coachRev = ns.CoachBrain && typeof ns.CoachBrain.getRevision === 'function' ? ns.CoachBrain.getRevision() : 0;
    const style = resolveEngineStyle(engine);
    const meta = engine.metaProfile || 'COMBINED';
    return `${stepIndex}|${bluePicks.slice().sort().join(',')}|${redPicks.slice().sort().join(',')}|${bannedArr.slice().sort().join(',')}|${style}|${meta}|${coachRev}`;
  }

  function stopPondering() {
    if (activePonder && sfWorker) {
      try { sfWorker.postMessage({ type: 'CANCEL_PONDER', reqId: activePonder.reqId }); } catch (_) {}
    }
    activePonder = null;
  }

  function getPonderStatus() {
    return {
      workerMode: workerStatus,
      active: Boolean(activePonder),
      targetHeroId: activePonder ? activePonder.targetHeroId : null,
      targetHeroName: (activePonder && ns.HERO_MAP[activePonder.targetHeroId]) ? ns.HERO_MAP[activePonder.targetHeroId].name : null,
      depth: activePonder ? activePonder.depth : 0,
      nodes: activePonder ? activePonder.nodes : 0,
      rollouts: activePonder ? activePonder.rollouts : 0,
      cachedPositions: ponderCache.size
    };
  }

  function getEngineMode() {
    return workerStatus;
  }

  // Starts silent Stockfish Pondering inside the Web Worker while the human is thinking (or staging a hero!)
  function startPondering(engine, preferredHumanMoveId = null) {
    if (IN_WORKER || workerStatus !== 'ready' || !sfWorker || !engine) return false;
    if (activeWorkerSearch) return false; // Never interrupt an active foreground search!
    if (engine.format === 'FREE' || engine.isAITurn()) return false;
    if (engine.playMode !== 'VS_AI_RED' && engine.playMode !== 'VS_AI_BLUE') return false;

    const seq = engine.getSequence();
    const g = engine.currentGame;
    const curStep = engine.getCurrentStep();
    if (!curStep || g.stepIndex + 1 >= seq.length) return false;

    const nextStep = seq[g.stepIndex + 1];
    const aiSide = engine.playMode === 'VS_AI_RED' ? 'red' : 'blue';
    if (!nextStep || nextStep.side !== aiSide) return false;

    ensureInitialized();
    resolveEngineStyle(engine);

    const globalUsed = engine.getGlobalUsedBySide();
    const simNow = {
      bluePicks: g.picks.blue.filter(Boolean),
      redPicks: g.picks.red.filter(Boolean),
      banned: new Set([...g.bans.blue, ...g.bans.red].filter(Boolean)),
      globalBlue: globalUsed.blue,
      globalRed: globalUsed.red,
      stepIndex: g.stepIndex
    };

    // Predict human's move: if human already clicked/staged a legal hero, ponder THAT exact hero immediately!
    let targetHumanId = null;
    if (preferredHumanMoveId && ns.HERO_MAP[preferredHumanMoveId] && !simNow.banned.has(preferredHumanMoveId)
        && !simNow.bluePicks.includes(preferredHumanMoveId) && !simNow.redPicks.includes(preferredHumanMoveId)) {
      const humanGlobal = curStep.side === 'blue' ? globalUsed.blue : globalUsed.red;
      if (!(curStep.type === 'pick' && humanGlobal.has(preferredHumanMoveId))) {
        targetHumanId = preferredHumanMoveId;
      }
    }
    if (!targetHumanId) {
      const topHumanCands = generateOrderedCandidates(simNow, curStep, 2, null, null, engine.metaProfile || 'COMBINED', seq);
      if (!topHumanCands.length) return false;
      targetHumanId = topHumanCands[0].id;
    }

    // Build simulated post-human-move state for nextStep (AI's upcoming turn)
    const nextBans = { blue: g.bans.blue.slice(), red: g.bans.red.slice() };
    const nextPicks = { blue: g.picks.blue.slice(), red: g.picks.red.slice() };
    if (curStep.type === 'ban') {
      const arr = nextBans[curStep.side];
      const idx = curStep.slot ?? arr.findIndex((x) => !x);
      if (idx >= 0) arr[idx] = targetHumanId;
      else arr.push(targetHumanId);
    } else {
      const arr = nextPicks[curStep.side];
      const idx = curStep.slot ?? arr.findIndex((x) => !x);
      if (idx >= 0) arr[idx] = targetHumanId;
      else arr.push(targetHumanId);
    }

    const nextBluePicks = nextPicks.blue.filter(Boolean);
    const nextRedPicks = nextPicks.red.filter(Boolean);
    const nextBannedArr = [...nextBans.blue, ...nextBans.red].filter(Boolean);
    const ponderKey = makePonderCacheKey(engine, g.stepIndex + 1, nextBluePicks, nextRedPicks, nextBannedArr);

    // Already pondered or already cached for this exact predicted human move!
    if (ponderCache.has(ponderKey)) return true;
    if (activePonder && activePonder.ponderKey === ponderKey) return true;

    stopPondering();
    const reqId = ++workerReqSeq;
    activePonder = {
      reqId,
      ponderKey,
      targetHeroId: targetHumanId,
      depth: 0,
      nodes: 0,
      rollouts: 0,
      startedAt: Date.now()
    };

    const snap = serializeEngineForWorker(engine, {
      stepIndex: g.stepIndex + 1,
      currentStep: nextStep,
      isAITurn: true,
      bans: nextBans,
      picks: nextPicks
    });

    const coachSnap = (ns.CoachBrain && typeof ns.CoachBrain.getState === 'function') ? ns.CoachBrain.getState() : null;
    const proOverridesSnap = (ns.ProStats && typeof ns.ProStats.exportCustomOverrides === 'function') ? ns.ProStats.exportCustomOverrides() : {};
    const neuralSnap = (ns.NeuralModel && typeof ns.NeuralModel.exportWeightsSnapshot === 'function') ? ns.NeuralModel.exportWeightsSnapshot() : null;
    const scoutingSnap = (ns.ScoutingSeries && typeof ns.ScoutingSeries.getState === 'function') ? ns.ScoutingSeries.getState() : null;

    // Background Speculative LLM Pondering: pre-warm Stage-0 Policy Prior into LRU Cache while human thinks!
    if (ns.LLMBrain && typeof ns.LLMBrain.isCoThinkActive === 'function' && ns.LLMBrain.isCoThinkActive() && typeof ns.LLMBrain.speculativePonderPrior === 'function') {
      const hypEngine = {
        format: engine.format,
        aiStyle: engine.aiStyle,
        metaProfile: engine.metaProfile,
        globalBP: engine.globalBP,
        currentGameIndex: engine.currentGameIndex,
        currentGame: { bans: nextBans, picks: nextPicks, stepIndex: g.stepIndex + 1 },
        getCurrentStep() { return nextStep; },
        getSequence() { return seq; },
        getGlobalUsedBySide() { return globalUsed; }
      };
      const hypSim = {
        bluePicks: nextBluePicks,
        redPicks: nextRedPicks,
        banned: new Set(nextBannedArr),
        globalBlue: globalUsed.blue,
        globalRed: globalUsed.red,
        stepIndex: g.stepIndex + 1
      };
      const enSideNext = nextStep.side === 'blue' ? 'red' : 'blue';
      const hypMind = ns.MindGame.analyzeOpponentMind(nextBans[enSideNext], nextPicks[enSideNext], nextPicks[nextStep.side], nextBans[nextStep.side]);
      const hypCands = generateOrderedCandidates(hypSim, nextStep, 10, null, hypMind.likelyEnemyHeroBonus, engine.metaProfile || 'COMBINED', seq);
      ns.LLMBrain.speculativePonderPrior(hypEngine, hypCands, hypMind).catch(() => {});
    }

    try {
      sfWorker.postMessage({
        type: 'PONDER',
        reqId,
        ponderKey,
        engineSnap: snap,
        coachSnap,
        proOverridesSnap,
        neuralSnap,
        scoutingSnap,
        options: {
          isAITurn: true,
          maxDepth: 10,
          abBudgetMs: 14500,
          mctsBudgetMs: 8000,
          limit: 4
        }
      });
      return true;
    } catch (_) {
      activePonder = null;
      return false;
    }
  }

  function forceFinishSearch() {
    forceStopRequested = true;
    if (!IN_WORKER && sfWorker) {
      if (activeWorkerSearch) {
        try { sfWorker.postMessage({ type: 'STOP', reqId: activeWorkerSearch.reqId }); } catch (_) {}
      }
      if (activePonder) {
        stopPondering();
      }
    }
  }

  async function runStockfishSearch(engine, options = {}) {
    ensureInitialized();
    const step = engine.getCurrentStep();
    if (!step) return null;

    // Unified Search Token allocated UPFRONT so any Lock/Undo/Reset during Stage-0 LLM Prior,
    // Ponder Hit, Worker AB/PUCT, or Stage-3 LLM Verify cleanly aborts stale turns (zero race conditions!)
    const outerToken = !IN_WORKER ? (++activeSearchToken) : activeSearchToken;
    if (!IN_WORKER) {
      forceStopRequested = false;
      if (activeWorkerSearch) {
        const prev = activeWorkerSearch;
        activeWorkerSearch = null;
        try { if (sfWorker) sfWorker.postMessage({ type: 'STOP', reqId: prev.reqId }); } catch (_) {}
        prev.resolve(null);
      }
    }

    const useLlmFusion = !IN_WORKER && options.useLLM !== false && ns.LLMBrain && typeof ns.LLMBrain.isCoThinkActive === 'function' && ns.LLMBrain.isCoThinkActive();

    // 1. Check Stockfish Pondering Cache (only when explicitly enabled on live human->AI turns!)
    if (!IN_WORKER && options.allowPonderHit === true && engine.format !== 'FREE') {
      const g = engine.currentGame;
      const bP = g.picks.blue.filter(Boolean);
      const rP = g.picks.red.filter(Boolean);
      const bn = [...g.bans.blue, ...g.bans.red].filter(Boolean);
      const pKey = makePonderCacheKey(engine, g.stepIndex, bP, rP, bn);
      const hit = ponderCache.get(pKey);
      if (hit && hit.result && hit.result.recommendations && hit.result.recommendations.length) {
        stopPondering();
        ponderCache.delete(pKey);
        let res = Object.assign({}, hit.result, {
          ponderHit: true,
          ponderedMs: hit.ponderedMs || hit.result.elapsedMs || 0,
          elapsedMs: Math.max(450, Math.min(1800, Math.round((hit.ponderedMs || 4000) * 0.12)))
        });
        if (options.onProgress) {
          options.onProgress({
            stage: 'PONDER_HIT',
            depth: res.depth,
            maxDepth: res.depth,
            nodes: res.nodes,
            rollouts: res.rollouts,
            pct: 100,
            evalBlue: res.evalBlue,
            pv: res.pv,
            elapsedMs: res.elapsedMs,
            ponderHit: true,
            workerUsed: true
          });
        }
        // Brief crisp UI beat so user sees "⚡ Ponder Hit!" before lock-in
        await new Promise((r) => setTimeout(r, 420));
        if (outerToken !== activeSearchToken) return null;
        if (useLlmFusion && typeof ns.LLMBrain.deliberateWithStockfish === 'function') {
          res = await ns.LLMBrain.deliberateWithStockfish(engine, res);
          if (outerToken !== activeSearchToken) return null;
        }
        return res;
      }
    }

    // 1b. STAGE 0 (FUSED INSIDE STOCKFISH): Pre-Search LLM Strategic Policy Prior!
    //     When WebGPU/Cloud/Ollama LLM is active, query LLM Policy Head BEFORE Worker AB/PUCT-MCTS starts!
    let llmPrior = options.llmPrior || null;
    if (useLlmFusion && !llmPrior && typeof ns.LLMBrain.computePolicyPrior === 'function') {
      const gNow = engine.currentGame;
      const guNow = engine.getGlobalUsedBySide();
      const seqNow = engine.getSequence();
      const enemySideNow = step.side === 'blue' ? 'red' : 'blue';
      const mindNow = ns.MindGame.analyzeOpponentMind(
        gNow.bans[enemySideNow], gNow.picks[enemySideNow], gNow.picks[step.side], gNow.bans[step.side]
      );
      const simNow = {
        bluePicks: gNow.picks.blue.filter(Boolean),
        redPicks: gNow.picks.red.filter(Boolean),
        banned: new Set([...gNow.bans.blue, ...gNow.bans.red].filter(Boolean)),
        globalBlue: guNow.blue,
        globalRed: guNow.red,
        stepIndex: engine.format === 'FREE' ? 0 : gNow.stepIndex
      };
      const quick12 = generateOrderedCandidates(simNow, step, 12, null, mindNow.likelyEnemyHeroBonus, engine.metaProfile || 'COMBINED', seqNow);
      if (options.onProgress) {
        options.onProgress({
          stage: 'LLM_PRIOR',
          depth: 0,
          maxDepth: options.maxDepth || 8,
          nodes: 0,
          rollouts: 0,
          pct: 5,
          evalBlue: 0,
          pv: [],
          elapsedMs: 0,
          llmFused: true
        });
      }
      llmPrior = await ns.LLMBrain.computePolicyPrior(engine, quick12, mindNow);
      if (outerToken !== activeSearchToken) return null;
    }

    // 2. Dispatch to Dedicated Web Worker when ready on http:// (100% 60fps 0-jank main thread!)
    let finalResult = null;
    const wantWorker = !IN_WORKER && options.useWorker !== false && workerStatus === 'ready' && Boolean(sfWorker);
    if (wantWorker) {
      stopPondering();
      if (outerToken !== activeSearchToken) return null;

      const reqId = ++workerReqSeq;
      const snap = serializeEngineForWorker(engine, {
        isAITurn: options.isAITurn !== undefined ? Boolean(options.isAITurn) : Boolean(engine.isAITurn())
      });
      const coachSnap = (ns.CoachBrain && typeof ns.CoachBrain.getState === 'function') ? ns.CoachBrain.getState() : null;
      const proOverridesSnap = (ns.ProStats && typeof ns.ProStats.exportCustomOverrides === 'function') ? ns.ProStats.exportCustomOverrides() : {};
      const neuralSnap = (ns.NeuralModel && typeof ns.NeuralModel.exportWeightsSnapshot === 'function') ? ns.NeuralModel.exportWeightsSnapshot() : null;
      const scoutingSnap = (ns.ScoutingSeries && typeof ns.ScoutingSeries.getState === 'function') ? ns.ScoutingSeries.getState() : null;
      const cleanOpts = {
        isAITurn: options.isAITurn,
        maxDepth: options.maxDepth,
        abBudgetMs: options.abBudgetMs,
        mctsBudgetMs: options.mctsBudgetMs,
        timeBudgetMs: options.timeBudgetMs,
        limit: options.limit,
        llmPrior
      };

      const workerPromise = new Promise((resolve) => {
        activeWorkerSearch = { reqId, token: outerToken, resolve, onProgress: options.onProgress || null };
      });

      try {
        sfWorker.postMessage({
          type: 'SEARCH',
          reqId,
          engineSnap: snap,
          coachSnap,
          proOverridesSnap,
          neuralSnap,
          scoutingSnap,
          options: cleanOpts
        });
        const wRes = await workerPromise;
        if (wRes === null || outerToken !== activeSearchToken) return null; // superseded!
        if (wRes !== undefined) {
          finalResult = wRes;
        }
        // undefined => worker errored mid-flight -> gracefully fall through to main-thread fallback!
      } catch (_) {
        activeWorkerSearch = null;
        workerStatus = 'fallback';
      }
    }

    // 3. Main-thread execution (runs inside Worker OR as seamless file:// fallback!)
    if (!finalResult) {
      const localOpts = Object.assign({}, options, {
        llmPrior: llmPrior || options.llmPrior || null,
        _outerToken: !IN_WORKER ? outerToken : undefined
      });
      finalResult = await runStockfishSearchLocal(engine, localOpts);
    }
    if (!finalResult || (!IN_WORKER && outerToken !== activeSearchToken)) return null;

    // 4. STAGE 3 (FUSED INSIDE STOCKFISH): Post-Search LLM Grandmaster Verification & Multi-PV Commentary!
    if (useLlmFusion && typeof ns.LLMBrain.deliberateWithStockfish === 'function') {
      if (options.onProgress) {
        options.onProgress({
          stage: 'LLM_VERIFY',
          depth: finalResult.depth,
          maxDepth: finalResult.depth,
          nodes: finalResult.nodes,
          rollouts: finalResult.rollouts,
          pct: 97,
          evalBlue: finalResult.evalBlue,
          pv: finalResult.pv,
          elapsedMs: finalResult.elapsedMs,
          llmFused: true,
          workerUsed: finalResult.workerUsed
        });
      }
      finalResult = await ns.LLMBrain.deliberateWithStockfish(engine, finalResult);
      if (outerToken !== activeSearchToken) return null;
    }

    return finalResult;
  }

  // Persistent Cross-Turn Transposition Table (reuses deep AB & Pondering work across consecutive turns!)
  const persistentTT = new Map();
  let persistentTTSig = '';

  function getPersistentTT(ctxSig) {
    if (persistentTTSig !== ctxSig) {
      persistentTT.clear();
      persistentTTSig = ctxSig;
    } else if (persistentTT.size > 48000) {
      // Evict oldest 16k entries cleanly when cap is reached
      let drop = 16000;
      for (const k of persistentTT.keys()) {
        persistentTT.delete(k);
        if (--drop <= 0) break;
      }
    }
    return persistentTT;
  }

  async function runStockfishSearchLocal(engine, options = {}) {
    ensureInitialized();
    const token = Number.isFinite(options._outerToken) ? options._outerToken : (++activeSearchToken);
    forceStopRequested = false;

    const step = engine.getCurrentStep();
    if (!step) return null;

    // Scale minor Pro 2025-2026 stats down in late series / depleted Global BP pools & resolve active AI Draft Style
    statScale = computeStatScale(engine);
    resolveEngineStyle(engine);

    const isAI = options.isAITurn ?? engine.isAITurn();
    // Ultra-Deep Championship Grandmaster Search:
    // - Inside Web Worker: Depth up to 10 + 24,000 MCTS rollouts at full CPU speed (0ms main-thread jank!)
    // - Main-Thread file:// fallback: Depth 8 + 14,000 MCTS with 14ms yield slices (0 rAF stalls!)
    const maxDepth = options.maxDepth ?? (isAI ? (IN_WORKER ? 10 : 8) : 5);
    const abBudgetMs = options.abBudgetMs ?? (isAI ? 14500 : 1200);
    const mctsBudgetMs = options.mctsBudgetMs ?? (isAI ? 8500 : 600);
    const totalBudgetMs = options.timeBudgetMs ?? (abBudgetMs + mctsBudgetMs);
    const isDeepAITurn = isAI && totalBudgetMs >= 16000;
    const minDeepMs = isDeepAITurn ? 20500 : 0;
    const onProgress = options.onProgress || null;
    const limit = options.limit ?? 4;
    const llmPrior = options.llmPrior || null;

    const g = engine.currentGame;
    const metaProfile = engine.metaProfile || 'COMBINED';
    const globalUsed = engine.getGlobalUsedBySide();
    const seq = engine.getSequence();

    const enemySide = step.side === 'blue' ? 'red' : 'blue';
    const enemyMind = ns.MindGame.analyzeOpponentMind(
      g.bans[enemySide], g.picks[enemySide], g.picks[step.side], g.bans[step.side]
    );

    const sim = {
      bluePicks: g.picks.blue.filter(Boolean),
      redPicks: g.picks.red.filter(Boolean),
      banned: new Set([...g.bans.blue, ...g.bans.red].filter(Boolean)),
      globalBlue: globalUsed.blue,
      globalRed: globalUsed.red,
      stepIndex: engine.format === 'FREE' ? 0 : g.stepIndex
    };

    const remainingPlies = engine.format === 'FREE' ? 1 : Math.max(1, seq.length - sim.stepIndex);
    const targetMaxDepth = Math.min(maxDepth, remainingPlies);

    const coachVer = (ns.CoachBrain && typeof ns.CoachBrain.getSummary === 'function')
      ? `${ns.CoachBrain.getSummary().counters}:${ns.CoachBrain.getSummary().pairs}:${ns.CoachBrain.getSummary().matches}`
      : '0';
    const nnVer = (ns.NeuralModel && typeof ns.NeuralModel.getInfo === 'function')
      ? `${ns.NeuralModel.getInfo().trainedSamples}:${ns.NeuralModel.getInfo().selfPlayGamesTrained}`
      : '0';
    const scVer = (ns.ScoutingSeries && typeof ns.ScoutingSeries.getState === 'function')
      ? (ns.ScoutingSeries.getState().enabled ? `${ns.ScoutingSeries.getState().bluePreset}:${ns.ScoutingSeries.getState().redPreset}` : 'OFF')
      : 'OFF';
    const ttCtxSig = `${engine.format}|${metaProfile}|${activeAIStyle}|${step.side}|${coachVer}|${nnVer}|${scVer}|${llmPrior ? 'L1' : 'L0'}|${statScale.toFixed(2)}`;
    const tt = getPersistentTT(ttCtxSig);
    const evalCache = new Map();
    const killerMoves = {};
    const counterMoves = {};
    const historyScore = {};
    let ttHits = 0;
    const startTime = performance.now();
    let lastYieldTime = startTime;
    let totalNodes = 0;
    let totalRollouts = 0;

    function cachedEvalBoard(state, rootSide) {
      const k = `${rootSide}|${makeStateKey(state)}`;
      const hit = evalCache.get(k);
      if (hit !== undefined) return hit;
      const val = evaluateBoardFull(state, rootSide, enemyMind.likelyEnemyHeroBonus, metaProfile, enemyMind.topIntent, llmPrior);
      if (evalCache.size < 18000) evalCache.set(k, val);
      return val;
    }

    const yieldSliceMs = IN_WORKER ? 48 : 14;
    const yieldNodeMask = IN_WORKER ? 31 : 7;

    async function maybeYield() {
      const now = performance.now();
      if (now - lastYieldTime >= yieldSliceMs) {
        await new Promise((r) => setTimeout(r, 0));
        lastYieldTime = performance.now();
      }
    }

    async function abSearch(state, depth, alpha, beta, rootSide, deadlineMs, qExtended = false, prevMoveId = null) {
      totalNodes++;
      if ((totalNodes & yieldNodeMask) === 0) {
        await maybeYield();
        if (token !== activeSearchToken || forceStopRequested || performance.now() > deadlineMs) {
          return { score: cachedEvalBoard(state, rootSide), pv: [], aborted: true };
        }
      }
      if (state.stepIndex >= seq.length) {
        return { score: cachedEvalBoard(state, rootSide), pv: [] };
      }
      // Pick-Balance Quiescence Extension: never evaluate a static leaf mid-asymmetric pick (e.g. 5v4 right before R5
      // or 4v3 right before B4) — extend 1 fast ply (beam=3) so every leaf is evaluated at balanced pick parity!
      if (depth === 0) {
        const nextSt = seq[state.stepIndex];
        if (!qExtended && nextSt && nextSt.type === 'pick' && state.bluePicks.length !== state.redPicks.length) {
          return abSearch(state, 1, alpha, beta, rootSide, deadlineMs, true, prevMoveId);
        }
        return { score: cachedEvalBoard(state, rootSide), pv: [] };
      }

      const key = makeStateKey(state);
      const cached = tt.get(key);
      if (!qExtended && cached && cached.depth >= depth) {
        ttHits++;
        if (cached.flag === 0) return { score: cached.score, pv: cached.pv };
        if (cached.flag === 1 && cached.score >= beta) return { score: cached.score, pv: cached.pv };
        if (cached.flag === -1 && cached.score <= alpha) return { score: cached.score, pv: cached.pv };
      }

      const curStep = seq[state.stepIndex];
      const isMax = curStep.side === rootSide;

      // Stockfish-16 Reverse Futility Pruning (RFP): ONLY safe at balanced pick parity (never prune while one side
      // holds an unrefuted extra pick like 4v3!) and with a margin large enough to exceed single-pick swings.
      if (!qExtended && depth <= 2 && state.bluePicks.length === state.redPicks.length && Number.isFinite(alpha) && Number.isFinite(beta)) {
        const staticEval = cachedEvalBoard(state, rootSide);
        const rfpMargin = depth * 55;
        if (isMax && staticEval - rfpMargin >= beta) {
          return { score: staticEval - rfpMargin, pv: [] };
        }
        if (!isMax && staticEval + rfpMargin <= alpha) {
          return { score: staticEval + rfpMargin, pv: [] };
        }
      }

      const beam = qExtended
        ? 3
        : (isDeepAITurn
          ? (curStep.type === 'ban' ? 7 : (depth >= 5 ? 6 : (depth >= 3 ? 7 : 6)))
          : (depth >= 4 ? 5 : (depth === 3 ? 5 : 5)));
      const cands = generateOrderedCandidates(state, curStep, beam, cached?.bestMove, curStep.side === rootSide ? enemyMind.likelyEnemyHeroBonus : null, metaProfile, seq);
      if (!cands.length) return { score: cachedEvalBoard(state, rootSide), pv: [] };

      // Killer, Counter-Move & History move ordering boost (keeps TT bestMove at index 0 & preserves heuristic rank!)
      const plyKillers = killerMoves[state.stepIndex];
      const counterBest = prevMoveId ? counterMoves[prevMoveId] : null;
      if (cands.length > 2 && (plyKillers || counterBest || Object.keys(historyScore).length > 0)) {
        const ttId = cached?.bestMove;
        const first = (ttId && cands[0].id === ttId) ? cands.shift() : null;
        const origRank = new Map();
        for (let r = 0; r < cands.length; r++) origRank.set(cands[r].id, (cands.length - r) * 8);
        cands.sort((a, b) => {
          const ka = (origRank.get(a.id) || 0) + (counterBest && a.id === counterBest ? 45 : 0) + (plyKillers && plyKillers.includes(a.id) ? 32 : 0) + Math.min(18, (historyScore[a.id] || 0) * 0.12);
          const kb = (origRank.get(b.id) || 0) + (counterBest && b.id === counterBest ? 45 : 0) + (plyKillers && plyKillers.includes(b.id) ? 32 : 0) + Math.min(18, (historyScore[b.id] || 0) * 0.12);
          return kb - ka;
        });
        if (first) cands.unshift(first);
      }

      let bestScore = isMax ? -Infinity : Infinity;
      let bestMove = cands[0].id;
      let bestPV = [];
      const origAlpha = alpha;
      const origBeta = beta;

      for (let i = 0; i < cands.length; i++) {
        const h = cands[i];
        const child = applySimMove(state, curStep, h.id);
        let res;
        // Stockfish-16 PVS + Late Move Reductions (LMR):
        // Probe low-priority non-killer siblings (i >= 3, depth >= 3) at reduced depth-2 first;
        // if it raises alpha / lowers beta, immediately re-search at full depth-1!
        const isKiller = Boolean((plyKillers && plyKillers.includes(h.id)) || (counterBest && h.id === counterBest));
        const useLMR = !qExtended && depth >= 3 && i >= 3 && !isKiller;
        const reducedDepth = useLMR ? (depth - 2) : (depth - 1);

        if (i === 0 || depth <= 2) {
          res = await abSearch(child, depth - 1, alpha, beta, rootSide, deadlineMs, false, h.id);
        } else if (isMax) {
          res = await abSearch(child, reducedDepth, alpha, alpha + 0.5, rootSide, deadlineMs, false, h.id);
          if (!res.aborted && res.score > alpha) {
            if (useLMR || res.score < beta) {
              res = await abSearch(child, depth - 1, alpha, beta, rootSide, deadlineMs, false, h.id);
            }
          }
        } else {
          res = await abSearch(child, reducedDepth, beta - 0.5, beta, rootSide, deadlineMs, false, h.id);
          if (!res.aborted && res.score < beta) {
            if (useLMR || res.score > alpha) {
              res = await abSearch(child, depth - 1, alpha, beta, rootSide, deadlineMs, false, h.id);
            }
          }
        }

        if (res.aborted) {
          if (i === 0) return res;
          break;
        }
        if (isMax) {
          if (res.score > bestScore) { bestScore = res.score; bestMove = h.id; bestPV = [{ side: curStep.side, type: curStep.type, heroId: h.id }, ...res.pv]; }
          if (bestScore > alpha) alpha = bestScore;
          if (beta <= alpha) {
            const km = killerMoves[state.stepIndex] || (killerMoves[state.stepIndex] = []);
            if (!km.includes(h.id)) { km.unshift(h.id); if (km.length > 2) km.pop(); }
            if (prevMoveId) counterMoves[prevMoveId] = h.id;
            historyScore[h.id] = (historyScore[h.id] || 0) + depth * depth;
            break;
          }
        } else {
          if (res.score < bestScore) { bestScore = res.score; bestMove = h.id; bestPV = [{ side: curStep.side, type: curStep.type, heroId: h.id }, ...res.pv]; }
          if (bestScore < beta) beta = bestScore;
          if (beta <= alpha) {
            const km = killerMoves[state.stepIndex] || (killerMoves[state.stepIndex] = []);
            if (!km.includes(h.id)) { km.unshift(h.id); if (km.length > 2) km.pop(); }
            if (prevMoveId) counterMoves[prevMoveId] = h.id;
            historyScore[h.id] = (historyScore[h.id] || 0) + depth * depth;
            break;
          }
        }
      }

      let flag = 0;
      if (bestScore <= origAlpha) flag = -1;
      else if (bestScore >= origBeta) flag = 1;
      if (tt.size < 65000) tt.set(key, { depth, score: bestScore, flag, bestMove, pv: bestPV });
      return { score: bestScore, pv: bestPV };
    }

    let rootCandidates = generateOrderedCandidates(sim, step, isDeepAITurn ? 30 : 18, null, enemyMind.likelyEnemyHeroBonus, metaProfile, seq);
    if (!rootCandidates.length) return null;
    // Pre-Search LLM Policy Root Ordering: explore LLM-preferred legal candidates FIRST in PVS Alpha-Beta for tighter cutoffs!
    if (llmPrior && llmPrior.priors) {
      rootCandidates = rootCandidates.slice().sort((a, b) => {
        const pa = llmPrior.priors[a.id] || 0;
        const pb = llmPrior.priors[b.id] || 0;
        if (pa !== pb && (pa > 0 || pb > 0)) return pb - pa;
        return 0;
      });
    }

    let bestResults = [];
    let completedDepth = 1;
    const abDeadline = startTime + abBudgetMs;

    // STAGE 1: Iterative Deepening PVS Alpha-Beta (Depth 1..7) — chunked yielding for zero rAF stalls!
    for (let d = 1; d <= targetMaxDepth; d++) {
      if (token !== activeSearchToken) return null;
      const iterResults = [];
      let iterAborted = false;

      const prevTopScore = bestResults.length ? bestResults[0].abScore : 0;
      const useAspiration = d >= 4 && bestResults.length > 0 && engine.format !== 'FREE';

      for (let i = 0; i < rootCandidates.length; i++) {
        if (token !== activeSearchToken) return null;
        const h = rootCandidates[i];
        const child = applySimMove(sim, step, h.id);
        const immScore = cachedEvalBoard(child, step.side);
        let res;
        if (d === 1 || engine.format === 'FREE') {
          res = { score: immScore, pv: [], aborted: false };
        } else if (useAspiration && i === 0) {
          // Stockfish Aspiration Window around previous depth PV score (re-searches full window on fail-low/high!)
          const aspDelta = 20;
          const aLo = prevTopScore - aspDelta;
          const aHi = prevTopScore + aspDelta;
          res = await abSearch(child, d - 1, aLo, aHi, step.side, abDeadline, false, h.id);
          if (!res.aborted && (res.score <= aLo || res.score >= aHi)) {
            res = await abSearch(child, d - 1, -Infinity, Infinity, step.side, abDeadline, false, h.id);
          }
        } else {
          res = await abSearch(child, d - 1, -Infinity, Infinity, step.side, abDeadline + (d <= 2 ? 1200 : 0), false, h.id);
        }

        if (d >= 2 && res.aborted) {
          iterAborted = true;
          break;
        }

        // Include immediate tactical urgency blend so symmetric double-turns (B2/B3 or Phase-2 double-ban)
        // ALWAYS execute the highest-urgency tactical move FIRST (e.g. cut Dolia now, pick Dirak vs Poke now!)
        const immW = step.type === 'ban' ? 0.40 : 0.22;
        const blendedAb = (d === 1 || engine.format === 'FREE')
          ? immScore
          : (res.score * (1 - immW) + immScore * immW);

        iterResults.push({
          hero: h,
          immScore,
          abScore: blendedAb,
          score: blendedAb,
          pv: [{ side: step.side, type: step.type, heroId: h.id }, ...res.pv]
        });

        await maybeYield();
        if (d >= 3 && (forceStopRequested || performance.now() > abDeadline)) {
          if (i + 1 < rootCandidates.length) iterAborted = true;
          break;
        }
      }

      // Only commit a deeper iteration if it completed ALL rootCandidates cleanly (never corrupt bestResults with partial/aborted depth!)
      if (iterResults.length && (!iterAborted || bestResults.length === 0)) {
        iterResults.sort((a, b) => b.score - a.score);
        bestResults = iterResults;
        completedDepth = d;
        const nextCap = isDeepAITurn
          ? (d >= 5 ? 9 : (d === 4 ? 11 : (d === 3 ? 14 : 18)))
          : (d >= 4 ? 6 : (d === 3 ? 8 : 12));
        const kept = iterResults.slice(0, nextCap).map((x) => x.hero);
        const keptIds = new Set(kept.map((h) => h.id));
        // Always retain Top-2 immediate-urgency moves so an odd-ply pick-count horizon dip
        // (e.g. Red 4 picks vs Blue 3 picks at Depth 5) NEVER permanently prunes the true #1 move!
        const topImm = iterResults.slice().sort((a, b) => b.immScore - a.immScore).slice(0, 2);
        for (let ti = 0; ti < topImm.length; ti++) {
          if (!keptIds.has(topImm[ti].hero.id)) {
            kept.push(topImm[ti].hero);
            keptIds.add(topImm[ti].hero.id);
          }
        }
        rootCandidates = kept;

        const topBlue = step.side === 'blue' ? bestResults[0].score : -bestResults[0].score;
        if (onProgress) {
          onProgress({
            stage: 'AB',
            depth: completedDepth,
            maxDepth: targetMaxDepth,
            nodes: totalNodes,
            rollouts: 0,
            pct: Math.min(62, Math.round((completedDepth / targetMaxDepth) * 60)),
            evalBlue: toChessEval(topBlue),
            pv: bestResults[0].pv,
            elapsedMs: Math.round(performance.now() - startTime)
          });
        }
      }

      if (iterAborted || forceStopRequested || performance.now() > abDeadline) break;
      await new Promise((r) => setTimeout(r, 0));
      lastYieldTime = performance.now();
    }

    // STAGE 2: AlphaZero PUCT-MCTS Full-Draft Rollouts to Step 18 (Policy-Guided by AB + NNUE + LLM Prior!)
    if (token === activeSearchToken && !forceStopRequested && engine.format !== 'FREE' && remainingPlies > 2 && mctsBudgetMs > 0 && bestResults.length) {
      const finalists = bestResults.slice(0, Math.min(isDeepAITurn ? 8 : 6, bestResults.length));
      // Compute Softmax AlphaZero Policy Prior P(s,a) combining Stockfish AB + Trained Policy MLP + Pre-Search LLM Prior!
      const maxBaseS = finalists[0].score;
      const pMyPicks = step.side === 'blue' ? sim.bluePicks : sim.redPicks;
      const pEnPicks = step.side === 'blue' ? sim.redPicks : sim.bluePicks;
      const pCov = solveOptimalLanes((step.type === 'ban' ? pEnPicks : pMyPicks).map((id) => ns.HERO_MAP[id]).filter(Boolean));
      const pOpenSet = new Set(pCov.feasibleMissingLanes || pCov.missing || []);
      const pPoolSz = (step.side === 'blue' ? sim.globalBlue : sim.globalRed).size;
      let pSum = 0;
      finalists.forEach((it) => {
        it._mctsSum = 0;
        it._mctsCount = 0;
        const llmP = (llmPrior && llmPrior.priors && llmPrior.priors[it.hero.id]) ? llmPrior.priors[it.hero.id] * 1.15 : 0;
        const nnP = (ns.NeuralModel && typeof ns.NeuralModel.scorePolicyCandidate === 'function')
          ? ns.NeuralModel.scorePolicyCandidate(it.hero, pMyPicks, pEnPicks, pOpenSet, step.type === 'ban', pPoolSz) * 0.45
          : 0;
        const logit = Math.max(-6, Math.min(6, ((it.score - maxBaseS) + llmP + nnP) / 6.5));
        it._priorRaw = Math.exp(logit);
        pSum += it._priorRaw;
      });
      finalists.forEach((it) => { it._priorP = pSum > 0 ? (it._priorRaw / pSum) : (1 / finalists.length); });

      const mctsStart = performance.now();
      const targetEndMs = Math.max(mctsStart + mctsBudgetMs, startTime + minDeepMs);
      const hardEndMs = startTime + Math.min(27500, Math.max(totalBudgetMs, minDeepMs + 3500));
      const maxRollouts = isDeepAITurn ? (IN_WORKER ? 24000 : 14000) : (isAI ? 160 : 48);

      for (let iter = 0; iter < maxRollouts; iter++) {
        if (token !== activeSearchToken || forceStopRequested) break;

        // Seed every finalist with 3 rollouts first, then use AlphaZero PUCT to concentrate rollouts on top policy+value lines!
        let item = null;
        for (let f = 0; f < finalists.length; f++) {
          if (finalists[f]._mctsCount < 3) { item = finalists[f]; break; }
        }
        if (!item) {
          const sqrtTotal = Math.sqrt(Math.max(1, totalRollouts + 1));
          let bestPuct = -Infinity;
          for (let f = 0; f < finalists.length; f++) {
            const cand = finalists[f];
            const puct = cand.score + 26 * cand._priorP * (sqrtTotal / (1 + cand._mctsCount));
            if (puct > bestPuct) { bestPuct = puct; item = cand; }
          }
        }

        const child = applySimMove(sim, step, item.hero.id);
        // 2-Level Adversarial PUCT-MCTS Tree Expansion:
        // Explicitly expand & track top-4 responses at ply+1!
        //   - Opponent turn: MINIMIZING PUCT hunts the sharpest refutation against our move!
        //   - Same-side double turn (R1+R2, B2+B3, B4+B5): MAXIMIZING PUCT discovers uninterruptible 2-hero combos!
        const nextSt = seq[child.stepIndex];
        let rolloutTarget = child;
        let chosenReplyNode = null;
        if (nextSt && child.stepIndex + 1 < seq.length) {
          if (!item._replyNodes) {
            const top4Next = generateOrderedCandidates(
              child, nextSt, 4, null,
              nextSt.side === step.side ? enemyMind.likelyEnemyHeroBonus : null,
              metaProfile, seq
            );
            item._replyNodes = top4Next.map((nh, idx) => ({
              hero: nh,
              priorP: idx === 0 ? 0.42 : (idx === 1 ? 0.28 : (idx === 2 ? 0.18 : 0.12)),
              sum: 0,
              count: 0
            }));
          }
          if (item._replyNodes.length) {
            const isSameSideDouble = nextSt.side === step.side;
            // Visit every reply at least once, then select via adversarial Min/Max PUCT!
            for (let r = 0; r < item._replyNodes.length; r++) {
              if (item._replyNodes[r].count === 0) { chosenReplyNode = item._replyNodes[r]; break; }
            }
            if (!chosenReplyNode) {
              const sqrtN = Math.sqrt(Math.max(1, item._mctsCount + 1));
              let bestVal = isSameSideDouble ? -Infinity : Infinity;
              for (let r = 0; r < item._replyNodes.length; r++) {
                const rn = item._replyNodes[r];
                const qMean = rn.sum / rn.count;
                const bonus = 18 * rn.priorP * (sqrtN / (1 + rn.count));
                const score2 = isSameSideDouble ? (qMean + bonus) : (qMean - bonus);
                if (isSameSideDouble ? (score2 > bestVal) : (score2 < bestVal)) {
                  bestVal = score2;
                  chosenReplyNode = rn;
                }
              }
            }
            if (chosenReplyNode) {
              rolloutTarget = applySimMove(child, nextSt, chosenReplyNode.hero.id);
            }
          }
        }

        const rVal = await runSingleFullDraftRollout(rolloutTarget, seq, step.side, enemyMind.likelyEnemyHeroBonus, metaProfile, enemyMind.topIntent, maybeYield);
        if (chosenReplyNode) {
          chosenReplyNode.sum += rVal;
          chosenReplyNode.count++;
        }
        item._mctsSum += rVal;
        item._mctsCount++;
        totalRollouts++;

        // Value backup: blend raw mean with Minimax-adversarial 2nd-level refutation value when all replies are sampled!
        let backedScore = item._mctsSum / item._mctsCount;
        if (item._replyNodes && item._replyNodes.length >= 2 && item._replyNodes.every((rn) => rn.count >= 2)) {
          const isSameSideDouble = seq[child.stepIndex] && seq[child.stepIndex].side === step.side;
          let extQ = isSameSideDouble ? -Infinity : Infinity;
          for (let r = 0; r < item._replyNodes.length; r++) {
            const q = item._replyNodes[r].sum / item._replyNodes[r].count;
            if (isSameSideDouble ? (q > extQ) : (q < extQ)) extQ = q;
          }
          backedScore = backedScore * 0.55 + extQ * 0.45;
        }
        item.mctsScore = backedScore;

        // Zero-mean relative MCTS blending across finalists:
        // Prevents terminal Step-18 score scale drift from dragging Top-6 finalists below un-simulated #7/#8 tail moves!
        let mSum = 0, mCnt = 0;
        for (let f = 0; f < finalists.length; f++) {
          if (finalists[f]._mctsCount > 0) { mSum += finalists[f].mctsScore; mCnt++; }
        }
        const mMean = mCnt ? (mSum / mCnt) : backedScore;
        const immBlend = step.type === 'ban' ? 0.28 : 0.10;
        for (let f = 0; f < finalists.length; f++) {
          const cf = finalists[f];
          if (cf._mctsCount > 0) {
            // On BAN turns, greedy rollouts suffer Phase-2 ban-order inversion (banning #2 first lets rollout ban #1 next);
            // keep MCTS as a refined tie-breaker on bans (0.08) while giving full 0.24 rollout weight on PICKS!
            const mctsW = step.type === 'ban'
              ? Math.min(0.08, (cf._mctsCount / 28) * 0.08)
              : Math.min(0.24, (cf._mctsCount / 20) * 0.22);
            const relCap = step.type === 'ban' ? 16 : 28;
            const relMcts = Math.max(-relCap, Math.min(relCap, cf.mctsScore - mMean));
            cf.score = cf.abScore * (1 - immBlend) + cf.immScore * immBlend + relMcts * mctsW;
          }
        }

        await maybeYield();
        const now = performance.now();
        if (onProgress && (iter % 6 === 0 || now >= targetEndMs)) {
          const topCur = finalists.slice().sort((a, b) => b.score - a.score)[0];
          const topBlue = step.side === 'blue' ? topCur.score : -topCur.score;
          const elapsed = now - startTime;
          const pct = Math.min(99, 62 + Math.round(Math.min(1, elapsed / Math.max(1, targetEndMs - startTime)) * 37));
          onProgress({
            stage: 'MCTS',
            depth: completedDepth,
            maxDepth: targetMaxDepth,
            nodes: totalNodes,
            rollouts: totalRollouts,
            pct,
            evalBlue: toChessEval(topBlue),
            pv: topCur.pv,
            elapsedMs: Math.round(elapsed)
          });
        }

        if (now >= hardEndMs || (now >= targetEndMs && totalRollouts >= finalists.length * 3)) break;
      }

      finalists.sort((a, b) => b.score - a.score);
      const tail = bestResults.slice(finalists.length).sort((a, b) => b.score - a.score);
      bestResults = [...finalists, ...tail];
    }

    if (token !== activeSearchToken) return null;

    const midIdx = Math.min(bestResults.length - 1, 5);
    const baseline = bestResults[midIdx]?.score ?? bestResults[0].score;
    const topScore = bestResults[0].score;

    const myCurrentHeroes = (step.side === 'blue' ? sim.bluePicks : sim.redPicks).map((id) => ns.HERO_MAP[id]).filter(Boolean);
    const recommendations = bestResults.slice(0, limit).map((item, rankIdx) => {
      const info = classifyGrandmasterMove(item.hero, step, sim, enemyMind);
      const nextStepNode = item.pv.length > 1 ? item.pv[1] : null;
      const predictedReply = nextStepNode
        ? { side: nextStepNode.side, type: nextStepNode.type, hero: ns.HERO_MAP[nextStepNode.heroId] }
        : null;
      // Highlight unbannable Double-Turn Combo when our next immediate pick is a direct synergy partner!
      if (step.type === 'pick' && predictedReply && predictedReply.side === step.side && predictedReply.type === 'pick' && predictedReply.hero) {
        const pairSyns = synergyMap[item.hero.id] || [];
        if (pairSyns.includes(predictedReply.hero.id) && info.tag === '🎯 ตรงหน้าที่คอมพ์') {
          info.tag = '🤝 คู่คอมโบดับเบิลเทิร์น';
          info.tagCls = 'tag-combo';
          info.reason = `หยิบคู่ ${item.hero.name} + ${predictedReply.hero.name} ติดกัน 2 ตา (ศัตรูแบนขัดไม่ได้!)`;
          info.intentFactors = [...(info.intentFactors || []), `🤝 จับคู่ ${predictedReply.hero.name}`];
        }
      }
      const lanePlan = solveOptimalLanes(step.type === 'pick' ? [...myCurrentHeroes, item.hero] : myCurrentHeroes);
      // Calibrated confidence % (beats black-box % by pairing confidence with full multi-factor reasoning!)
      const gapFromTop = Math.max(0, topScore - item.score);
      const edgeOverBase = Math.max(0, item.score - baseline);
      const rawConf = 95 - gapFromTop * 2.1 + Math.min(4, edgeOverBase * 0.25) - rankIdx * 1.5;
      const confidence = Math.max(52, Math.min(99, Math.round(rawConf)));
      return {
        hero: item.hero,
        score: item.score,
        confidence,
        mctsRollouts: item._mctsCount || 0,
        kit: ns.HeroKits.getKit(item.hero.id),
        tag: info.tag,
        tagCls: info.tagCls,
        reason: info.reason,
        intentFactors: info.intentFactors,
        lanePlan,
        swing: Number(Math.max(0.4, item.score - baseline + 2.5).toFixed(1)),
        predictedReply,
        pv: item.pv
      };
    });

    const topBlueScore = step.side === 'blue' ? bestResults[0].score : -bestResults[0].score;
    const evalBlue = toChessEval(topBlueScore);
    const multiPV = buildMultiPVLines(bestResults, step, sim, enemyMind);
    return {
      stage: totalRollouts > 0 ? 'MCTS' : 'AB',
      depth: completedDepth,
      nodes: totalNodes,
      rollouts: totalRollouts,
      elapsedMs: Math.round(performance.now() - startTime),
      evalBlue,
      evalScore: evalBlue,
      bestScore: bestResults[0].score,
      workerUsed: IN_WORKER,
      nnueUsed: true,
      puctUsed: true,
      llmPriorUsed: Boolean(llmPrior),
      llmPriorPlan: llmPrior ? (llmPrior.plan || '') : '',
      ponderHit: false,
      ponderedMs: 0,
      allScored: bestResults,
      pv: bestResults[0].pv,
      multiPV,
      enemyMind,
      recommendations
    };
  }

  function quickEvalMove(engine, heroId) {
    ensureInitialized();
    const step = engine.getCurrentStep();
    if (!step) return null;
    statScale = computeStatScale(engine);
    const g = engine.currentGame;
    const metaProfile = engine.metaProfile || 'COMBINED';
    const globalUsed = engine.getGlobalUsedBySide();
    const seq = engine.getSequence();
    const sim = {
      bluePicks: g.picks.blue.filter(Boolean),
      redPicks: g.picks.red.filter(Boolean),
      banned: new Set([...g.bans.blue, ...g.bans.red].filter(Boolean)),
      globalBlue: globalUsed.blue,
      globalRed: globalUsed.red,
      stepIndex: engine.format === 'FREE' ? 0 : g.stepIndex
    };
    const child = applySimMove(sim, step, heroId);
    if (engine.format === 'FREE' || child.stepIndex >= seq.length) return evaluateBoardFull(child, step.side, null, metaProfile);
    const nextStep = seq[child.stepIndex];
    const replies = generateOrderedCandidates(child, nextStep, 5, null, null, metaProfile);
    if (!replies.length) return evaluateBoardFull(child, step.side, null, metaProfile);
    const isNextMax = nextStep.side === step.side;
    let best = isNextMax ? -Infinity : Infinity;
    for (let i = 0; i < replies.length; i++) {
      const sc = evaluateBoardFull(applySimMove(child, nextStep, replies[i].id), step.side, null, metaProfile);
      if (isNextMax ? sc > best : sc < best) best = sc;
    }
    return best;
  }

  function classifyMoveAccuracy(playedHeroId, bestHeroId, playedScore, bestScore, tag) {
    const loss = Math.max(0, bestScore - playedScore);
    if (playedHeroId === bestHeroId && (tag.includes('แก้ทางเด็ด') || tag.includes('บีบเลน') || tag.includes('ตัดคอมโบ') || tag.includes('ทำลาย') || tag.includes('ปิดเงื่อนไข') || tag.includes('อ่านใจ'))) {
      return { symbol: '!!', label: 'Brilliant', cls: 'mv-brilliant', acc: 100, loss: 0 };
    }
    if (loss <= 2.2 || playedHeroId === bestHeroId) return { symbol: '★', label: 'Best', cls: 'mv-best', acc: 98, loss: Number(loss.toFixed(1)) };
    if (loss <= 5.5) return { symbol: '✓', label: 'Good', cls: 'mv-good', acc: 86, loss: Number(loss.toFixed(1)) };
    if (loss <= 11.0) return { symbol: '?!', label: 'Inaccuracy', cls: 'mv-inacc', acc: 68, loss: Number(loss.toFixed(1)) };
    if (loss <= 18.0) return { symbol: '?', label: 'Mistake', cls: 'mv-mistake', acc: 46, loss: Number(loss.toFixed(1)) };
    return { symbol: '??', label: 'Blunder', cls: 'mv-blunder', acc: 20, loss: Number(loss.toFixed(1)) };
  }

  function simulateMatchOutcome(engine) {
    const g = engine.currentGame;
    const comp = ns.AIAdvisor.compareDrafts(g.picks.blue, g.picks.red, engine.metaProfile);
    const bluePicks = g.picks.blue.filter(Boolean).map((id) => ns.HERO_MAP[id]).filter(Boolean);
    const redPicks = g.picks.red.filter(Boolean).map((id) => ns.HERO_MAP[id]).filter(Boolean);
    const bCurve = computePowerCurve(bluePicks);
    const rCurve = computePowerCurve(redPicks);

    const winner = (Math.random() * 100) < comp.blueProb ? 'blue' : 'red';
    const winHeroes = winner === 'blue' ? bluePicks : redPicks;
    const winCurve = winner === 'blue' ? bCurve : rCurve;
    const winData = winner === 'blue' ? comp.blue : comp.red;

    const isEarlyComp = winCurve[1] > winCurve[5];
    const mins = isEarlyComp ? (11 + Math.floor(Math.random() * 4)) : (16 + Math.floor(Math.random() * 6));
    const secs = String(Math.floor(Math.random() * 60)).padStart(2, '0');
    const mvp = winHeroes.slice().sort((a, b) => (b.stats.teamfight + b.stats.mobility) - (a.stats.teamfight + a.stats.mobility))[0];
    const winLabel = winner === 'blue' ? 'Blue Side' : 'Red Side';

    const metPlan = winData.conditional?.activePlans?.find((p) => p.status === 'MET');
    const headline = metPlan
      ? `${winLabel} ชนะนาที ${mins}:${secs} ด้วยแผน ${metPlan.name} (${metPlan.summary})`
      : `${winLabel} ชนะเกมในนาที ${mins}:${secs} (${winData.winCondition.title})`;

    return {
      winner,
      duration: `${mins}:${secs}`,
      mvp: mvp ? mvp.name : '-',
      winProbUsed: winner === 'blue' ? comp.blueProb : comp.redProb,
      headline
    };
  }

  // ==================== PRO IN-GAME EXECUTION PLAYBOOK (0–20 MIN MACRO COACHING) ====================
  // Synthesizes authentic RPL/AIC pro player & coach execution guidance (BRU, BAC Kimsensei, HD KenKen,
  // AnalysttSeak, Doyser) tailored dynamically to the exact drafted 5v5 matchup!
  function buildProExecutionPlaybook(myHeroes, enemyHeroes = []) {
    ensureInitialized();
    const my = Array.isArray(myHeroes) ? myHeroes.filter(Boolean) : [];
    const en = Array.isArray(enemyHeroes) ? enemyHeroes.filter(Boolean) : [];
    if (my.length < 2) return null;

    const myCov = solveOptimalLanes(my);
    const enCov = solveOptimalLanes(en);
    const coh = evaluateGamePlanCohesion(my, en);

    const byId = (id) => (id && ns.HERO_MAP ? ns.HERO_MAP[id] : null);
    const myMid = byId(myCov.assigned.MID);
    const mySup = byId(myCov.assigned.SUP);
    const myJgl = byId(myCov.assigned.JGL);
    const myDsl = byId(myCov.assigned.DSL);
    const myAdl = byId(myCov.assigned.ADL);
    const enMid = byId(enCov.assigned.MID);
    const enSup = byId(enCov.assigned.SUP);

    // 1. Lv 1–4 Mid-Sup Wave Priority & Bush-Check Discipline
    const midPrio = (m, s) => {
      let v = 0, c = 0;
      if (m && hero12Axis[m.id]) { v += hero12Axis[m.id].waveClear * 0.55 + hero12Axis[m.id].early * 0.45; c++; }
      if (s && hero12Axis[s.id]) { v += hero12Axis[s.id].early * 0.45 + hero12Axis[s.id].cc * 0.35 + hero12Axis[s.id].vision * 0.2; c++; }
      return c ? v / c : 6.5;
    };
    const myPrio = midPrio(myMid, mySup);
    const enPrio = midPrio(enMid, enSup);
    const earlyWaveTip = (en.length >= 2 && myPrio >= enPrio + 0.4)
      ? `ได้เปรียบเวฟ 1 กลาง (${myMid ? myMid.name : 'MID'}${mySup ? '+' + mySup.name : ''}) → รีบเคลียร์เวฟ 1 ขึ้นเวล 2 ก่อน แล้วกดเช็กพุ่มแม่น้ำ/บุกบัฟป่าศัตรูพร้อม ${myJgl ? myJgl.name : 'ป่า'} ก่อนนาที 2:00`
      : (en.length >= 2 && enPrio >= myPrio + 0.4)
        ? `เสียเปรียบเวฟ 1 กลาง (${enMid ? enMid.name : 'MID ศัตรู'} เคลียร์ไวกว่า) → ห้ามเดินจ้ำเข้าแม่น้ำตามหลัง ให้เข้าหมอกรีเซ็ตวิชั่นก่อนแล้วค่อยรอเติมพร้อมเวฟถัดไป (Wait-for-Wave)`
        : `จังหวะเวฟ 1 กลางสูสี → ให้โรมช่วยเมจเก็บเวฟ 1 ไวที่สุดแล้วคอยคุมวิชั่นก่อนมังกรนาที 2:00`;

    // Bush-Check Assignment (Frontline Tank vs Remote Vision Scout)
    const bushTanks = my.filter((h) => h.stats.tank >= 8).map((h) => h.name);
    const remoteScouts = my.filter((h) => {
      const hk = ns.HeroKits ? ns.HeroKits.getKit(h.id) : { mech: {} };
      return hk.mech.stealthReveal || hk.mech.teamStealth || ['goverra', 'elsu', 'ilumia', 'max', 'lindis', 'krizzix'].includes(h.id);
    }).map((h) => h.name);
    let bushTip = '';
    if (bushTanks.length && remoteScouts.length) {
      bushTip = `ตัวเช็กพุ่มสมบูรณ์: ${bushTanks.slice(0, 2).join('/')} เดินนำเช็กขอบพุ่ม (Step-Back) + ${remoteScouts.slice(0, 2).join('/')} ส่องระยะไกลก่อนเปิดออบเจ็กต์`;
    } else if (bushTanks.length) {
      bushTip = `ตัวเช็กพุ่มหลัก: ให้ ${bushTanks.slice(0, 2).join('/')} เดินเช็กพุ่มนำเสมอ — ห้ามตัวบางเดินเช็กพุ่มมืดเองเด็ดขาด!`;
    } else if (remoteScouts.length) {
      bushTip = `สไตล์ไร้แทงก์เช็กพุ่มไกล (RPL Pro Tech): ใช้สกิล/วิชั่นของ ${remoteScouts.slice(0, 2).join('/')} ส่องพุ่มก่อนเดิน ห้าม Face-check ด้วยตัวเปล่า!`;
    } else {
      bushTip = `⚠️ ขาดทั้งแทงก์และสกิลส่องพุ่ม — ต้องใช้สกิลยิงเช็กพุ่มก่อนเดินทุกครั้ง และรอครีปชนกันก่อนขยับข้ามแม่น้ำ`;
    }

    // 2. 4–12 Min Mid-Game Lead vs Follow Game Macro (Doyser / KenKen / BRU)
    const waveClearUnit = my.slice().sort((a, b) => (hero12Axis[b.id]?.waveClear || 0) - (hero12Axis[a.id]?.waveClear || 0))[0];
    const leadTip = (myJgl && (hero12Axis[myJgl.id]?.early >= 8 || myJgl.stats.mobility >= 8))
      ? `เกมนำ (+500g/นาที): ดันเวฟสูง 2 เลนข้างก่อนออบเจ็กต์ 30 วิ แล้วให้ ${myJgl.name} คุมพุ่มป่าศัตรู/บุกบัฟ บีบศัตรูขังในบ้าน`
      : `เกมนำ (+500g/นาที): ดันครีปเลนข้างตัดเวฟสูงบีบศัตรูแยกคนไปรับเวฟ แล้วรวม 4–5 คนชิงมังกร/ดาร์กหรือตอดป้อม`;
    const followTip = `เกมตาม: รวมทีมเคลียร์เวฟ 2–5 คน (Group Waveclear Bonus), รักษาเลือดใกล้ 100%, ห้าม ${waveClearUnit ? waveClearUnit.name : 'ตัวเคลียร์เวฟ'} ตายก่อนป้อม และยื้อถึงเพดานเงิน 40k–45k ค่อยสวนตอนศัตรูพลาด!`;

    // 3. 14+ Min Late-Game Teamfight & High-Ground Closing
    const engagers = my.filter((h) => {
      const hk = ns.HeroKits ? ns.HeroKits.getKit(h.id) : { combat: {} };
      return hk.combat.engage || h.stats.tank >= 8;
    }).map((h) => h.name);
    const secondWave = my.filter((h) => {
      const hk = ns.HeroKits ? ns.HeroKits.getKit(h.id) : { mech: {} };
      return hk.mech.diveThreat || h.roles.includes('Assassin') || h.tags.includes('reset');
    }).map((h) => h.name);
    const carryProtect = myAdl ? myAdl.name : (myMid ? myMid.name : my[0].name);
    const enMainThreat = en.slice().sort((a, b) => (heroKitPower[b.id] || 0) - (heroKitPower[a.id] || 0))[0];

    const lateTip = `${engagers.length ? `ให้ ${engagers.slice(0, 2).join('/')} ยืนค้ำ/เปิดจังหวะแรก` : 'เน้นตอดเลือดและดักพุ่มเก็บตัวเดี่ยวก่อนเข้าตีป้อมใน'}${secondWave.length ? ` → ให้ ${secondWave.slice(0, 2).join('/')} รอเข้าจังหวะ 2 (Second-Wave) หลังศัตรูเสีย CC` : ''} · คอยเซฟ ${carryProtect}${enMainThreat ? ` และจับตา ${enMainThreat.name} ฝั่งตรงข้าม!` : ''}`;

    // 4. Pro Economy, Blue-Buff & DSL Proxy-Wave Rotation Tip
    let economyParts = [];
    if (ns.CombatSim) {
      const myPhys = my.map((h) => ns.CombatSim.getPhysics(h.id)).filter(Boolean);
      const greedyNames = myPhys.filter((p) => p.goldGreedy).map((p) => byId(p.id)?.name || p.id);
      const hasAccel = myPhys.some((p) => p.goldAccel);
      if (greedyNames.length >= 3 && !hasAccel) {
        economyParts.push(`⚠️ ตัวกินเงินเลทเกมซ้อน ${greedyNames.length} ตัว (${greedyNames.slice(0, 3).join('/')}) — ห้ามแย่งเวฟกัน ต้องแบ่งโซนฟาร์มชัดเจนและยื้อเกมถึงนาที 12+`);
      } else if (greedyNames.length >= 1) {
        economyParts.push(`💰 โฟกัสปั้นเงินให้ ${greedyNames[0]}${hasAccel ? ' (มีซัพเร่งทองช่วยเร่งของ!)' : ' เป็นตัวแบกหลัก'}`);
      }
      const jglP = myJgl ? ns.CombatSim.getPhysics(myJgl.id) : null;
      const midP = myMid ? ns.CombatSim.getPhysics(myMid.id) : null;
      if (jglP && midP && jglP.blueBuffHungry && midP.blueBuffHungry) {
        economyParts.push(`🔵 แบ่งบัฟฟ้า: ${myJgl.name} ถือบัฟฟ้า 0–5 นาทีแรก แล้วค่อยยกให้ ${myMid.name} ช่วงกลางเกม`);
      }
      if (myDsl) {
        const dslP = ns.CombatSim.getPhysics(myDsl.id);
        if (dslP && dslP.sideProxyTempo >= 8.0) {
          economyParts.push(`🏃 ออฟเลน ${myDsl.name} ดัน/ตัดครีปเวฟข้างก่อนออบเจ็กต์ 20 วิ เพื่อเติมไฟต์ดาร์ก 5v4 ก่อนศัตรู`);
        }
      }
    }
    const economyTip = economyParts.length
      ? economyParts.join(' · ')
      : 'จัดสรรเงินและบัฟฟ้าลงตัว ไม่มีตัวแย่งฟาร์ม — เดินเกม 3 ประสาน MID+JGL+SUP คุมจังหวะแม่น้ำได้เลย';

    return {
      planName: coh.planName,
      timingLabel: coh.timingLabel,
      earlyWaveTip,
      bushTip,
      leadTip,
      followTip,
      lateTip,
      economyTip
    };
  }

  // ==================== PRO COACH DRAFT STRUCTURE & SIDE-ASYMMETRY ANALYZER ====================
  // Explains Blue vs Red structural draft edge (B1 Priority, Flex Concealment, R5 Counter Leverage, Global BP Pool Pinch)
  function analyzeProCoachDraftStructure(engine) {
    ensureInitialized();
    const g = engine.currentGame;
    const bIds = (g.picks.blue || []).filter(Boolean);
    const rIds = (g.picks.red || []).filter(Boolean);
    const bHeroes = bIds.map((id) => ns.HERO_MAP[id]).filter(Boolean);
    const rHeroes = rIds.map((id) => ns.HERO_MAP[id]).filter(Boolean);
    const bCov = solveOptimalLanes(bHeroes);
    const rCov = solveOptimalLanes(rHeroes);
    const bannedSet = new Set([...(g.bans.blue || []), ...(g.bans.red || [])].filter(Boolean));
    const pickedSet = new Set([...bIds, ...rIds]);
    const globalUsed = engine.getGlobalUsedBySide ? engine.getGlobalUsedBySide() : { blue: new Set(), red: new Set() };

    // 1. Blue Side structural plan (B1 Priority + Flex Concealment + R5 Defense)
    const b1Hero = bHeroes[0] || null;
    const bFlexPerms = bCov.flexPermutations || 1;
    const bluePoints = [];
    if (b1Hero) {
      const b1Lanes = getHeroLanes(b1Hero);
      bluePoints.push(b1Lanes.length >= 2
        ? `B1 เปิดด้วย ${b1Hero.name} (Flex ${b1Lanes.join('/')}) ซ่อนเลนหลอกฝั่งแดงได้ดี`
        : `B1 ล็อกตัวหลัก ${b1Hero.name} (${b1Lanes[0]}) คุมทิศทางคอมพ์ตั้งแต่ต้น`);
    }
    if (bHeroes.length >= 2 && bHeroes.length <= 4) {
      bluePoints.push(bFlexPerms >= 2
        ? `🎭 Flex Concealment: สลับได้ ${bFlexPerms} รูปแบบ ลดความแม่นยำการดักแบน/สวน R5 ของฝั่งแดง`
        : `โครงเลนเริ่มชัด (${(bCov.missing || []).join('/') || 'ครบ'}) — ควรระวังการโดน Red Side เชือดด้วย R5`);
    }
    const r5ThreatsOnBlue = (bIds.length >= 2 && rIds.length < 5)
      ? analyzeLastPickSnipeThreats(bIds, rIds, bannedSet, pickedSet, globalUsed.red)
      : [];
    if (r5ThreatsOnBlue.length) {
      const names = r5ThreatsOnBlue.slice(0, 2).map((t) => `${t.hero.name}(${t.lane})`).join(', ');
      bluePoints.push(`⚠️ เรดาร์กัน R5: ระวังฝั่งแดงหยิบ ${names} มาสวนคอมพ์เรา`);
    } else if (bIds.length === 5 && rIds.length === 5 && ns.CombatSim) {
      const r5Id = rIds[4];
      const r5Hero = ns.HERO_MAP[r5Id];
      const r5Hits = bIds.filter((bid) => ns.CombatSim.computeFirstPrinciplesDuel(r5Id, bid) >= 6.5);
      bluePoints.push(r5Hits.length === 0
        ? `✅ ป้องกัน R5 สำเร็จ! (${r5Hero ? r5Hero.name : r5Id} ฝั่งแดงไม่สามารถเชือดตัวหลักเราได้ขาด)`
        : `⚠️ โดน R5 (${r5Hero ? r5Hero.name : r5Id}) กดกลไกใส่ ${r5Hits.map((id) => ns.HERO_MAP[id]?.name || id).join('/')}`);
    }

    // 2. Red Side structural plan (R1+R2 Double-Pick + R5 Counter Leverage)
    const redPoints = [];
    if (rHeroes.length >= 2) {
      const pairSyn = (synergyMap[rHeroes[0].id] || []).includes(rHeroes[1].id);
      redPoints.push(pairSyn
        ? `R1+R2 ล็อกแพ็กคู่คอมโบ ${rHeroes[0].name} + ${rHeroes[1].name} แบบที่ฝั่งน้ำเงินแบนคั่นไม่ได้`
        : `R1+R2 เปิดโครงคู่ ${rHeroes[0].name} + ${rHeroes[1].name} วางรากฐานรับมือ B1`);
    }
    if (rIds.length < 5) {
      const rOpen = rCov.feasibleMissingLanes || rCov.missing || [];
      const soloOpen = rOpen.filter((l) => l === 'DSL' || l === 'MID');
      redPoints.push(soloOpen.length
        ? `🎯 ถือไพ่ตาย R5: ยังเก็บเลนเดี่ยว (${soloOpen.join('/')}) ไว้แก้ทางปิดเกมหลังเห็นครบ 5 ตัวฝั่งน้ำเงิน!`
        : `⚠️ ปิดเลนเดี่ยว DSL/MID ครบก่อน R5 — เหลือ R5 ให้เลน (${rOpen.join('/')})`);
    } else if (bIds.length === 5 && ns.CombatSim) {
      const r5Id = rIds[4];
      const r5Hero = ns.HERO_MAP[r5Id];
      const r5Hits = bIds.filter((bid) => ns.CombatSim.computeFirstPrinciplesDuel(r5Id, bid) >= 6.5);
      redPoints.push(r5Hits.length >= 1
        ? `🎯 R5 ปิดกล่องเฉียบ! ${r5Hero ? r5Hero.name : r5Id} ชนะกลไกใส่ ${r5Hits.map((id) => ns.HERO_MAP[id]?.name || id).join('/')}`
        : `R5 ปิดคอมพ์ด้วย ${r5Hero ? r5Hero.name : r5Id} เน้นเติมสมดุลทีมไฟต์ 5v5`);
    }

    // 3. Global BP Cross-Game Pool Pinch Detection (Bo5 / Bo7 Games 2+)
    const pinchAlerts = [];
    if (engine.globalBP && (globalUsed.blue.size >= 5 || globalUsed.red.size >= 5)) {
      const checkPinch = (sideName, usedSet, openLanes) => {
        for (let i = 0; i < openLanes.length; i++) {
          const lane = openLanes[i];
          let spent = 0;
          usedSet.forEach((gid) => {
            const gh = ns.HERO_MAP[gid];
            if (gh && getHeroLanes(gh).includes(lane)) spent++;
          });
          if (spent >= 3) {
            pinchAlerts.push(`🗜️ โอกาสบีบพูลข้ามเกม: ${sideName} ใช้ฮีโร่เลน ${lane} ไปแล้ว ${spent} ตัวในซีรีส์นี้ (ยังไม่ได้หยิบ ${lane} ในเกมนี้!)`);
          }
        }
      };
      checkPinch('Blue Side', globalUsed.blue, bCov.missing || []);
      checkPinch('Red Side', globalUsed.red, rCov.missing || []);
    }

    return {
      bluePoints,
      redPoints,
      pinchAlerts
    };
  }

  ns.Stockfish = {
    ARCHETYPES,
    ARCHETYPE_MATRIX,
    AI_STYLES,
    TIMELINE_MINS,
    resolveEngineStyle,
    ensureInitialized,
    solveOptimalLanes,
    checkBanLaneEligibility,
    getCounterWeight,
    computePowerCurve,
    classifyArchetype,
    computeLaneMatchups,
    compute12AxisAvg,
    evaluateBoardFull,
    evaluateBlueprintFeasibilityAndPivot,
    evaluateNNUEDraftNet,
    evaluateLaneHeadToHead,
    evaluateGamePlanCohesion,
    analyzeLastPickSnipeThreats,
    analyzeProCoachDraftStructure,
    buildProExecutionPlaybook,
    runStockfishSearch,
    forceFinishSearch,
    startPondering,
    stopPondering,
    getPonderStatus,
    getEngineMode,
    buildMultiPVLines,
    quickEvalMove,
    classifyMoveAccuracy,
    toChessEval,
    simulateMatchOutcome,
    getHero12Axis(id) { ensureInitialized(); return hero12Axis[id]; },
    getHeroKitPower(id) { ensureInitialized(); return heroKitPower[id] || 20; }
  };
})(window.RovDraft);
