// Bayesian Enemy Intent & Mind-Game Reader ("อ่านใจจากการแบน/เลือก + ตรวจแบนหลอก Bait Ban!")
// Analyzes EVERY ban and pick of the opponent to infer:
//   1. What hidden strategy/comp they want to play (Bayesian posterior probabilities)
//   2. Which of OUR plans they are trying to shut down ("เขาจะตัดอะไรเรา?")
//   3. Probability that an enemy ban is a DECOY / BAIT BAN ("หรือเขาหลอกเรา!")
//   4. Which specific heroes the enemy is likely preparing to pick next!

window.RovDraft = window.RovDraft || {};

(function (ns) {
  const INTENTS = {
    DIVE_MOBILITY: {
      id: 'DIVE_MOBILITY',
      name: '🗡️ คอมพ์โถมล้วง / ตัวพริ้ว',
      banSignals: ['omen', 'annette', 'baldum', 'zip', 'thane', 'bonnie', 'arum', 'aleister'],
      pickSignals: ['florentino', 'nakroth', 'aoi', 'billow', 'tamyn', 'murad', 'zata', 'paine', 'keera', 'airi', 'zuka', 'evita', 'yan'],
      likelyTargets: ['florentino', 'tamyn', 'billow', 'aoi', 'nakroth', 'murad', 'zata', 'paine'],
      counterPlan: 'หยิบตัวล็อกตายหรือ Disengage (Arum, Aleister, Omen, Annette, Baldum, Zip)'
    },
    HEAVY_CC_ENGAGE: {
      id: 'HEAVY_CC_ENGAGE',
      name: '⛓️ คอมพ์รวบไฟต์ / CC หนัก',
      banSignals: ['chaugnar', 'toro', 'zip', 'annette', 'laville'],
      pickSignals: ['ybneth', 'lorion', 'krizzix', 'baldum', 'grakk', 'krixi', 'gildur', 'diaochan', 'mina', 'bijan', 'qi'],
      likelyTargets: ['ybneth', 'lorion', 'krizzix', 'grakk', 'baldum', 'gildur'],
      counterPlan: 'หยิบ Chaugnar / Toro ล้างสถานะ หรือตัวกันเปิดไฟต์/ตีแยกเลน'
    },
    TANK_SUSTAIN: {
      id: 'TANK_SUSTAIN',
      name: '🛡️ คอมพ์แทงก์หนา / ฮีล-ดูดเลือดยื้อ',
      banSignals: ['hayate', 'florentino', 'lauriel', 'maloch', 'veres', 'tachi'],
      pickSignals: ['taara', 'skud', 'toro', 'ybneth', 'biron', 'helen', 'dyadia', 'aya', 'dolia', 'marja', 'arduin', 'cresht', 'edras'],
      likelyTargets: ['taara', 'ybneth', 'toro', 'biron', 'helen', 'aya', 'skud'],
      counterPlan: 'หยิบตัวดาเมจจริงละลายเลือด (Hayate, Florentino, Lauriel, Maloch) หรือ Max ตัดฮีล'
    },
    POKE_SIEGE: {
      id: 'POKE_SIEGE',
      name: '🎯 คอมพ์โป๊กไกล / ตอดป้อม',
      banSignals: ['zata', 'billow', 'aoi', 'raz', 'nakroth', 'bijan', 'dirak'],
      pickSignals: ['elsu', 'yue', 'iggy', 'heino', 'goverra', 'kahlii', 'violet', 'liliana', 'flowborn', 'telannas'],
      likelyTargets: ['elsu', 'yue', 'iggy', 'heino', 'goverra', 'flowborn'],
      counterPlan: 'หยิบ Dirak กางโล่กันกระสุน หรือคอมพ์โถมข้ามแนวหน้า (Billow, Zata, Bijan, Aoi)'
    },
    STEALTH_PICKOFF: {
      id: 'STEALTH_PICKOFF',
      name: '👁️ คอมพ์หายตัว / ดักซุ่มเก็บ',
      banSignals: ['elsu', 'krizzix', 'ilumia'],
      pickSignals: ['kaine', 'sinestrea', 'wukong', 'quillen', 'krizzix'],
      likelyTargets: ['sinestrea', 'kaine', 'wukong', 'quillen'],
      counterPlan: 'หยิบตัวเปิดวิชั่น (Elsu, Ilumia, Lindis, Krizzix) + แทงก์เช็กพุ่ม'
    },
    HYPERCARRY_PROTECT: {
      id: 'HYPERCARRY_PROTECT',
      name: '👑 คอมพ์ปั้นแครี่เลทเกม',
      banSignals: ['stuart', 'mina', 'valhein', 'kriknak', 'paine', 'riktor', 'ryoma'],
      pickSignals: ['capheny', 'laville', 'yorn', 'thorne', 'telannas', 'flowborn', 'teemee', 'dyadia', 'ming', 'zip', 'lumburr'],
      likelyTargets: ['flowborn', 'capheny', 'teemee', 'dyadia', 'laville', 'zip'],
      counterPlan: 'หยิบ Stuart/Mina หรือคอมพ์บุกป่าเร่งปิดเกมต้นเกม (Valhein, Eland\'orr, Ryoma)'
    },
    GLOBAL_MACRO: {
      id: 'GLOBAL_MACRO',
      name: '🗺️ คอมพ์โยกแมพ / วาร์ปแยกดัน',
      banSignals: ['omen', 'nakroth', 'airi', 'xeniel', 'edras'],
      pickSignals: ['rouie', 'elandorr', 'edras', 'goverra', 'xeniel', 'bijan', 'superman', 'elsu', 'nakroth'],
      likelyTargets: ['rouie', 'elandorr', 'edras', 'goverra', 'xeniel'],
      counterPlan: 'หยิบตัวจับตายขวางวงวาร์ป (Arum, Aleister, Omen) หรือเปิดไฟต์บังคับสู้ 5v5'
    }
  };

  function safeHeroLookup(id) {
    return (typeof id === 'string' && ns.HERO_MAP && Object.prototype.hasOwnProperty.call(ns.HERO_MAP, id))
      ? ns.HERO_MAP[id]
      : null;
  }

  function getKitSafe(heroId) {
    return (ns.HeroKits && typeof ns.HeroKits.getKit === 'function')
      ? ns.HeroKits.getKit(heroId)
      : { badge: '', role: '', winCondition: '', cc: {}, combat: {}, spikes: {}, flex: {}, mech: {} };
  }

  function getHeroLanesSafe(hero) {
    if (!hero) return [];
    const kit = getKitSafe(hero.id);
    if (kit.flex && Array.isArray(kit.flex.lanes) && kit.flex.lanes.length) {
      return kit.flex.lanes;
    }
    return Array.isArray(hero.lanes) ? hero.lanes : [];
  }

  function countValidLanePermutations(heroes) {
    const n = heroes.length;
    if (n === 0) return { perms: 1, flexLaneSet: new Set() };
    let maxCovered = -1;
    let perms = 0;
    const flexLaneSet = new Set();

    function dfs(idx, used, curAssign, covered) {
      if (idx === n) {
        if (covered > maxCovered) {
          maxCovered = covered;
          perms = 1;
          flexLaneSet.clear();
        } else if (covered === maxCovered) {
          perms++;
        } else {
          return;
        }
        for (let i = 0; i < n; i++) {
          if (getHeroLanesSafe(heroes[i]).length >= 2 && curAssign[i]) {
            flexLaneSet.add(curAssign[i]);
          }
        }
        return;
      }
      const lanes = getHeroLanesSafe(heroes[idx]);
      let any = false;
      for (let i = 0; i < lanes.length; i++) {
        const l = lanes[i];
        if (!used.has(l)) {
          any = true;
          used.add(l);
          curAssign[idx] = l;
          dfs(idx + 1, used, curAssign, covered + 1);
          curAssign[idx] = null;
          used.delete(l);
        }
      }
      if (!any) {
        curAssign[idx] = null;
        dfs(idx + 1, used, curAssign, covered);
      }
    }

    dfs(0, new Set(), new Array(n).fill(null), 0);
    return { perms: Math.max(1, perms), flexLaneSet };
  }

  function evalCondScoreSafe(allyIds, enemyIds) {
    if (!ns.ConditionalRules || typeof ns.ConditionalRules.evaluateConditions !== 'function') {
      return { netScore: 0, activePlans: [] };
    }
    const res = ns.ConditionalRules.evaluateConditions(allyIds, enemyIds);
    // Respect M1 stealth_ambush caveat: skip ruleType === 'matchup' when enemyIds is empty
    const hasEnemy = Array.isArray(enemyIds) && enemyIds.length > 0;
    const plans = (res.activePlans || []).filter((p) => hasEnemy || p.ruleType !== 'matchup');
    const netScore = plans.reduce((acc, p) => acc + (Number(p.delta) || 0), 0);
    return { netScore, activePlans: plans };
  }

  function scoreBanIntentSignals(bid) {
    const h = safeHeroLookup(bid);
    if (!h) return [];
    const kit = getKitSafe(bid);
    const mech = kit.mech || {};
    const cc = kit.cc || {};
    const combat = kit.combat || {};
    const spikes = kit.spikes || {};

    const hits = {};
    Object.values(INTENTS).forEach((intent) => {
      if (intent.banSignals.includes(bid)) {
        hits[intent.id] = (hits[intent.id] || 0) + 26;
      }
    });

    // Kit-based counter-ban inference for all 129 heroes (zero .tier reads!)
    if (!hits.DIVE_MOBILITY && (mech.suppression || (combat.disengage && cc.hardCC))) {
      hits.DIVE_MOBILITY = 18;
    }
    if (!hits.HEAVY_CC_ENGAGE && (mech.ccImmune || (combat.disengage && !combat.dive && h.stats.tank >= 7))) {
      hits.HEAVY_CC_ENGAGE = 16;
    }
    if (!hits.TANK_SUSTAIN && (mech.trueTankMelt || combat.antiHeal)) {
      hits.TANK_SUSTAIN = 16;
    }
    if (!hits.POKE_SIEGE && (mech.projectileWall || (combat.dive && combat.burst && combat.engage))) {
      hits.POKE_SIEGE = 14;
    }
    if (!hits.STEALTH_PICKOFF && mech.stealthReveal) {
      hits.STEALTH_PICKOFF = 18;
    }
    if (!hits.HYPERCARRY_PROTECT && (combat.antiShield || (spikes.early && combat.dive && !spikes.late))) {
      hits.HYPERCARRY_PROTECT = 14;
    }
    if (!hits.GLOBAL_MACRO && (mech.suppression && h.lanes.includes('DSL'))) {
      hits.GLOBAL_MACRO = 14;
    }

    return Object.keys(hits)
      .map((id) => ({ id, name: INTENTS[id].name, weight: hits[id] }))
      .sort((a, b) => b.weight - a.weight);
  }

  function scorePickIntentSignals(pid) {
    const h = safeHeroLookup(pid);
    if (!h) return [];
    const kit = getKitSafe(pid);
    const mech = kit.mech || {};
    const cc = kit.cc || {};
    const combat = kit.combat || {};
    const tags = Array.isArray(h.tags) ? h.tags : [];

    const hits = {};
    Object.values(INTENTS).forEach((intent) => {
      if (intent.pickSignals.includes(pid)) {
        hits[intent.id] = (hits[intent.id] || 0) + 38;
      }
    });

    // Hybrid kit-based pick intent inference across all 129 heroes (zero .tier reads!)
    if (!hits.DIVE_MOBILITY && ((combat.dive && (h.stats.mobility >= 7 || combat.burst)) || mech.diveThreat)) {
      hits.DIVE_MOBILITY = 24;
    }
    if (!hits.HEAVY_CC_ENGAGE && ((cc.knockup || cc.suppress || mech.aoeEngage) && combat.engage)) {
      hits.HEAVY_CC_ENGAGE = 24;
    }
    if (!hits.TANK_SUSTAIN && (mech.sustainDrain || (h.stats.tank >= 8 && (tags.includes('heal') || tags.includes('sustain') || combat.peel)))) {
      hits.TANK_SUSTAIN = 24;
    }
    if (!hits.POKE_SIEGE && ((combat.poke && combat.range === 'long') || mech.longPoke || mech.towerSiege)) {
      hits.POKE_SIEGE = 24;
    }
    if (!hits.STEALTH_PICKOFF && (mech.stealthDive || mech.teamStealth)) {
      hits.STEALTH_PICKOFF = 28;
    }
    if (!hits.HYPERCARRY_PROTECT && (mech.hyperScale || combat.protectEnabler || mech.goldAccel)) {
      hits.HYPERCARRY_PROTECT = 24;
    }
    if (!hits.GLOBAL_MACRO && (combat.globalMacro || tags.includes('split-push'))) {
      hits.GLOBAL_MACRO = 24;
    }

    // Fallback kit/role intent signals for remaining heroes (129/129 pick coverage, zero .tier reads)
    if (Object.keys(hits).length === 0) {
      if (combat.engage || cc.knockup || cc.suppress || cc.displacement) {
        hits.HEAVY_CC_ENGAGE = 24;
      }
      if (combat.burst && (h.stats.mobility >= 8 || combat.resetSnowball || tags.includes('pickoff'))) {
        hits.DIVE_MOBILITY = 24;
      }
      if (combat.zone || combat.waveClear || (combat.range === 'long' && combat.sustainedDps) || tags.includes('zone')) {
        hits.POKE_SIEGE = 24;
      }
      if (h.stats.tank >= 7 && (combat.peel || tags.includes('frontline') || tags.includes('shield'))) {
        hits.TANK_SUSTAIN = 24;
      }
      if (combat.peel || tags.includes('anti-dive') || combat.protectEnabler) {
        hits.HYPERCARRY_PROTECT = 20;
      }
      if (Object.keys(hits).length === 0) {
        hits.HEAVY_CC_ENGAGE = 16;
      }
    }

    return Object.keys(hits).map((id) => ({ id, weight: hits[id] }));
  }

  function computeFlexThreatSignals(ePicks) {
    const enemyHeroes = (Array.isArray(ePicks) ? ePicks : []).map(safeHeroLookup).filter(Boolean);
    const flexPicks = [];
    let extraLaneOpts = 0;

    enemyHeroes.forEach((h) => {
      const lanes = getHeroLanesSafe(h);
      const kit = getKitSafe(h.id);
      // Respect M1 liliana caveat: check lanes.length >= 2, NOT mech.flexLane alone
      if (lanes.length >= 2) {
        extraLaneOpts += (lanes.length - 1);
        flexPicks.push({
          heroId: h.id,
          name: h.name,
          lanes: lanes.slice(),
          viability: (kit.flex && kit.flex.viability) || (lanes.length >= 3 ? 3 : 2),
          badge: kit.badge || ''
        });
      }
    });

    if (flexPicks.length === 0) {
      const emptySignals = [];
      emptySignals.flexPicks = [];
      emptySignals.ambiguityScore = 0;
      emptySignals.openPivotLanes = [];
      emptySignals.pivotThreats = [];
      emptySignals.summary = '';
      return emptySignals;
    }

    const { perms, flexLaneSet } = countValidLanePermutations(enemyHeroes);
    const openPivotLanes = (ns.LANE_ORDER || ['DSL', 'JGL', 'MID', 'ADL', 'SUP']).filter((l) => flexLaneSet.has(l));
    const ambiguityScore = Math.min(100, Math.round(flexPicks.length * 20 + extraLaneOpts * 10 + Math.min(40, Math.max(0, perms - 1) * 7)));
    const pivotThreats = flexPicks.map((fp) => ({
      heroId: fp.heroId,
      name: fp.name,
      lanes: fp.lanes,
      viability: fp.viability,
      badge: fp.badge,
      pivotRoles: `${fp.name} โยกได้ ${fp.lanes.join('/')}`
    }));
    const summary = `ศัตรูมีตัว Flex ${flexPicks.map((f) => `${f.name} (${f.lanes.join('/')})`).join(', ')} — ยังซ่อนเลน ${openPivotLanes.join('/')}`;

    const signalsArr = pivotThreats.slice();
    signalsArr.flexPicks = flexPicks;
    signalsArr.ambiguityScore = ambiguityScore;
    signalsArr.openPivotLanes = openPivotLanes;
    signalsArr.pivotThreats = pivotThreats;
    signalsArr.summary = summary;
    return signalsArr;
  }

  // Analyze opponent's bans & picks -> Bayesian intent posteriors + Bait/Decoy detector + Cut/Protect + Flex signals!
  function analyzeOpponentMind(enemyBanIds, enemyPickIds, myPickIds, myBanIds) {
    const isHeroId = (id) => typeof id === 'string' && ns.HERO_MAP && Object.prototype.hasOwnProperty.call(ns.HERO_MAP, id);
    const eBans = Array.isArray(enemyBanIds) ? enemyBanIds.filter(isHeroId) : [];
    const ePicks = Array.isArray(enemyPickIds) ? enemyPickIds.filter(isHeroId) : [];
    const mPicks = Array.isArray(myPickIds) ? myPickIds.filter(isHeroId) : [];
    const mBans = Array.isArray(myBanIds) ? myBanIds.filter(isHeroId) : [];
    const usedSet = new Set([...eBans, ...ePicks, ...mPicks, ...mBans]);

    const rawScores = {};
    const banDrivenScores = {};
    const pickDrivenScores = {};

    Object.keys(INTENTS).forEach((k) => {
      rawScores[k] = 5; // uniform weak prior
      banDrivenScores[k] = 0;
      pickDrivenScores[k] = 0;
    });

    const myCondBase = mPicks.length >= 1 ? evalCondScoreSafe(mPicks, ePicks) : null;
    const enemyCondBase = ePicks.length >= 1 ? evalCondScoreSafe(ePicks, mPicks) : null;

    // 1. Classify Enemy Bans strictly separating defensive bans (CUT_US / PROTECT) BEFORE offensive scoring!
    const banClues = [];
    const defensiveBans = [];

    eBans.forEach((bid) => {
      const h = safeHeroLookup(bid);
      if (!h) return;

      // 1a. CUT_US: Did enemy ban to cut our existing pick's synergy or hero-specific conditional enabler?
      const cutOurSyn = (ns.SYNERGY_PAIRS || []).find((s) => (s.a === bid && mPicks.includes(s.b)) || (s.b === bid && mPicks.includes(s.a)));
      let cutOurCondPlan = null;
      const HERO_SPECIFIC_CUT_PLANS = new Set(['dolia_reset', 'protect_hypercarry', 'rouie_macro', 'aya_juggernaut', 'gold_accel_snowball']);
      if (!cutOurSyn && myCondBase) {
        const withBid = evalCondScoreSafe([...mPicks, bid], ePicks);
        const newlyMet = withBid.activePlans.find((p) =>
          HERO_SPECIFIC_CUT_PLANS.has(p.id)
          && p.status === 'MET'
          && !myCondBase.activePlans.some((bp) => bp.id === p.id && bp.status === 'MET')
        );
        if (newlyMet) {
          cutOurCondPlan = newlyMet;
        }
      }

      if (cutOurSyn || cutOurCondPlan) {
        const partnerId = cutOurSyn ? (cutOurSyn.a === bid ? cutOurSyn.b : cutOurSyn.a) : null;
        const partnerHero = partnerId ? safeHeroLookup(partnerId) : null;
        const clue = cutOurSyn
          ? {
              heroId: bid,
              hero: h.name,
              kind: 'CUT_US',
              text: `แบน ${h.name} เพื่อตัดคู่คอมโบของ ${partnerHero ? partnerHero.name : partnerId} ฝั่งเรา`
            }
          : {
              heroId: bid,
              hero: h.name,
              kind: 'CUT_US',
              text: `แบน ${h.name} เพื่อตัดตัวเติมเงื่อนไขแผน ${cutOurCondPlan.name} ของฝั่งเรา`
            };
        banClues.push(clue);
        defensiveBans.push(clue);
        return; // DO NOT add defensive CUT_US ban to banDrivenScores or rawScores!
      }

      // 1b. PROTECT: Did enemy ban to protect their picks from our counter or conditional killer?
      const rule = (ns.COUNTER_RULES || []).find((r) => r.hero === bid);
      const protectedEnemy = rule ? rule.counters.find((c) => ePicks.includes(c)) : null;
      let breaksEnemyCond = null;
      if (!protectedEnemy && enemyCondBase) {
        const existingPlanIds = new Set(enemyCondBase.activePlans.filter((ep) => ep.status !== 'BROKEN').map((ep) => ep.id));
        const ifWePickedBid = evalCondScoreSafe(ePicks, [...mPicks, bid]);
        const brokenNow = ifWePickedBid.activePlans.find((p) => p.status === 'BROKEN' && existingPlanIds.has(p.id));
        if (brokenNow) {
          breaksEnemyCond = brokenNow;
        }
      }

      if (protectedEnemy || breaksEnemyCond) {
        const protHero = protectedEnemy ? safeHeroLookup(protectedEnemy) : null;
        const clue = protectedEnemy
          ? {
              heroId: bid,
              hero: h.name,
              kind: 'PROTECT',
              text: `แบน ${h.name} เพื่อปกป้อง ${protHero ? protHero.name : protectedEnemy} ไม่ให้โดนแก้ทาง`
            }
          : {
              heroId: bid,
              hero: h.name,
              kind: 'PROTECT',
              text: `แบน ${h.name} เพื่อปกป้องแผน ${breaksEnemyCond.name} ไม่ให้โดนทำลาย`
            };
        banClues.push(clue);
        defensiveBans.push(clue);
        return; // DO NOT add defensive PROTECT ban to banDrivenScores or rawScores!
      }

      // 1c. Offensive REVEAL or GENERAL ban
      const intentHits = scoreBanIntentSignals(bid);
      if (intentHits.length) {
        intentHits.forEach((hit) => {
          banDrivenScores[hit.id] += hit.weight;
        });
        banClues.push({
          heroId: bid,
          hero: h.name,
          kind: 'REVEAL',
          intentId: intentHits[0].id,
          intentIds: intentHits.map((x) => x.id),
          intentName: intentHits[0].name,
          text: `แบน ${h.name} → ส่งสัญญาณอยากเล่น ${intentHits[0].name}`
        });
      } else {
        banClues.push({
          heroId: bid,
          hero: h.name,
          kind: 'GENERAL',
          text: `แบน ${h.name} (ตัดตัวสกิลโกงทั่วไป หรืออาจแบนหลอก)`
        });
      }
    });

    // 2. Score clues from Enemy Picks ("เขาหยิบตัวนี้ยืนยันแผนอะไร?")
    ePicks.forEach((pid) => {
      const pickHits = scorePickIntentSignals(pid);
      pickHits.forEach((hit) => {
        pickDrivenScores[hit.id] += hit.weight;
      });
    });

    // 3. Bait / Decoy Ban Detector ("หรือเขาหลอกเรา!") using ONLY offensive REVEAL bans
    const totalRevealBanScore = Object.values(banDrivenScores).reduce((a, b) => a + b, 0);
    const topBanIntent = Object.values(INTENTS).slice().sort((a, b) => (banDrivenScores[b.id] - banDrivenScores[a.id]) || (pickDrivenScores[b.id] - pickDrivenScores[a.id]))[0];
    const topPickIntent = Object.values(INTENTS).slice().sort((a, b) => pickDrivenScores[b.id] - pickDrivenScores[a.id])[0];

    let baitProb = 12;
    let baitNote = 'ยังไม่มีสัญญาณหลอกชัดเจน — ติดตามตัว Pick รอบแรกเพื่อยืนยันแผน';

    if (totalRevealBanScore === 0) {
      if (defensiveBans.length > 0) {
        baitProb = ePicks.length === 0 ? 15 : 8;
        baitNote = 'แบนของศัตรูเน้นตัดคอมโบ/ปกป้องแผนตัวเอง ยังไม่พบสัญญาณแบนหลอก';
      } else if (eBans.length >= 1 && ePicks.length === 0) {
        baitProb = 28;
        baitNote = 'ช่วงแบนทั่วไป ยังไม่พบสัญญาณแผนหลักหรือแบนหลอกชัดเจน';
      }
    } else if (ePicks.length === 0) {
      baitProb = 28;
      baitNote = `ช่วงแบนรอบแรกมีโอกาส ~${baitProb}% ที่ศัตรูจงใจ "แบนหลอก (Bait Ban)" เพื่อล่อให้เราหยิบตัวแก้ทางผิดแผน — แนะนำหยิบ Flex ก่อน`;
    } else {
      const banVal = banDrivenScores[topBanIntent.id] || 0;
      const pickValOnBan = pickDrivenScores[topBanIntent.id] || 0;
      const topPickVal = pickDrivenScores[topPickIntent.id] || 0;

      if (ePicks.length >= 2 && pickValOnBan === 0 && topPickVal >= 24) {
        baitProb = Math.min(92, Math.round(70 + Math.min(14, ePicks.length * 2)));
        baitNote = `🎭 ตรวจพบการแบนหลอกสูง (${baitProb}%)! ศัตรูแบนหลอกแนว ${topBanIntent.name} แต่หยิบจริงไปทาง ${topPickIntent.name}!`;
      } else if (ePicks.length === 1 && pickValOnBan === 0 && topPickVal >= 24) {
        baitProb = Math.min(62, Math.round(46 + Math.min(12, banVal / 4)));
        baitNote = `⚠️ น่าสงสัยแบนหลอก (${baitProb}%): แบนชี้ไป ${topBanIntent.name} แต่ตัว Pick แรกเป็น ${topPickIntent.name}`;
      } else if (pickValOnBan >= 24) {
        baitProb = Math.max(5, Math.min(15, 12 - Math.floor(pickValOnBan / 18)));
        baitNote = `✅ ยืนยันแผนจริง (โอกาสหลอกต่ำ ${baitProb}%): แบนและตัวที่หยิบสอดคล้องกันชัดเจน (${topBanIntent.name})`;
      } else {
        baitProb = 22;
        baitNote = 'ข้อมูลยังไม่ชี้ขาดชัดเจน — รอดูตัวเลือกถัดไปของศัตรูเพื่อยืนยันแผน';
      }
    }

    baitProb = Math.max(0, Math.min(95, Math.round(baitProb)));

    // Retroactively reclassify contradicted REVEAL clues to BAIT when baitProb >= 55
    if (baitProb >= 55 && ePicks.length >= 1) {
      for (let i = 0; i < banClues.length; i++) {
        const clue = banClues[i];
        if (clue.kind === 'REVEAL' && Array.isArray(clue.intentIds)) {
          const confirmed = clue.intentIds.some((iid) => (pickDrivenScores[iid] || 0) >= 24);
          if (!confirmed) {
            clue.kind = 'BAIT';
            clue.text = `🎭 แบนหลอก (Bait): แบน ${clue.hero} ล่อแนว ${clue.intentName} แต่หยิบจริงไป ${topPickIntent.name}`;
          }
        }
      }
    }

    // 4. Discount banDrivenScores by banTrust BEFORE computing posterior intent probabilities
    const banTrust = baitProb >= 55
      ? Math.max(0.05, Number(((1 - baitProb / 100) * 0.4).toFixed(3)))
      : Math.max(0.25, Number((1 - baitProb / 120).toFixed(3)));

    Object.keys(INTENTS).forEach((k) => {
      rawScores[k] = 5 + (banDrivenScores[k] * banTrust) + pickDrivenScores[k];
    });

    const total = Object.values(rawScores).reduce((a, b) => a + b, 0) || 1;
    const ranked = Object.values(INTENTS)
      .map((intent) => ({
        ...intent,
        prob: Math.round((rawScores[intent.id] / total) * 100),
        banScore: banDrivenScores[intent.id],
        pickScore: pickDrivenScores[intent.id]
      }))
      .sort((a, b) => b.prob - a.prob);

    // 5. Flex Threat Signals (respecting M1 liliana caveat!)
    const flexThreatSignals = computeFlexThreatSignals(ePicks);

    // 6. Build likelihood boost map excluding usedSet & discounted by baitProb/banTrust
    const likelyEnemyHeroBonus = {};
    const addTargetBonus = (hid, val) => {
      if (!hid || usedSet.has(hid)) return;
      if (!Object.prototype.hasOwnProperty.call(ns.HERO_MAP, hid)) return;
      likelyEnemyHeroBonus[hid] = Math.min(18, Number(((likelyEnemyHeroBonus[hid] || 0) + val).toFixed(2)));
    };

    const top2 = ranked.slice(0, 2);
    top2.forEach((intent, idx) => {
      if (intent.prob >= 18) {
        const isBanOnly = intent.pickScore === 0 && intent.banScore > 0;
        const confidenceFactor = isBanOnly ? (ePicks.length === 0 ? Math.max(0.55, banTrust) : banTrust) : 1.0;
        const w = (intent.prob / 100) * (idx === 0 ? 25 : 11) * confidenceFactor;
        intent.likelyTargets.forEach((hid) => addTargetBonus(hid, w));
      }
    });

    // Enrich with M1 SYNERGY_PAIRS & ConditionalRules enablers for confirmed enemy picks
    if (ePicks.length >= 1) {
      (ns.SYNERGY_PAIRS || []).forEach((s) => {
        if (ePicks.includes(s.a) && !usedSet.has(s.b)) addTargetBonus(s.b, 3.8);
        if (ePicks.includes(s.b) && !usedSet.has(s.a)) addTargetBonus(s.a, 3.8);
      });

      if (enemyCondBase) {
        const partialPlans = enemyCondBase.activePlans.filter((p) => p.status === 'PARTIAL');
        if (partialPlans.length) {
          // Check top synergy candidates among unused heroes to see if they complete enemy's partial conditional plan
          for (let i = 0; i < ns.HEROES.length; i++) {
            const cand = ns.HEROES[i];
            if (usedSet.has(cand.id)) continue;
            if (!(ns.SYNERGY_PAIRS || []).some((s) => (s.a === cand.id && ePicks.includes(s.b)) || (s.b === cand.id && ePicks.includes(s.a)))
              && !getKitSafe(cand.id).combat?.protectEnabler
              && !getKitSafe(cand.id).mech?.saveAlly
              && !(safeHeroLookup(cand.id)?.stats?.tank >= 8)) {
              continue;
            }
            const withCand = evalCondScoreSafe([...ePicks, cand.id], mPicks);
            const completed = withCand.activePlans.some((p) => p.status === 'MET' && partialPlans.some((pp) => pp.id === p.id));
            if (completed) addTargetBonus(cand.id, 4.5);
          }
        }
      }
    }

    return {
      ranked,
      topIntent: ranked[0],
      secondIntent: ranked[1],
      banClues,
      defensiveBans,
      baitProb,
      baitNote,
      banTrust,
      flexThreatSignals,
      likelyEnemyHeroBonus
    };
  }

  ns.MindGame = {
    INTENTS,
    analyzeOpponentMind
  };
})(window.RovDraft);
