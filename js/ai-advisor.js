// Zero-Tier Mechanic-First AI Advisor & Composition Analyzer
// Connects HeroKits, ConditionalRules, MindGame, and Grandmaster Stockfish Engine cleanly!

window.RovDraft = window.RovDraft || {};

(function (ns) {
  const LANE_LIST = () => (Array.isArray(ns.LANE_ORDER) && ns.LANE_ORDER.length ? ns.LANE_ORDER : ['DSL', 'JGL', 'MID', 'ADL', 'SUP']);

  function safeHeroLookup(id) {
    return (typeof id === 'string' && ns.HERO_MAP && Object.prototype.hasOwnProperty.call(ns.HERO_MAP, id))
      ? ns.HERO_MAP[id]
      : null;
  }

  function safeLaneLookup(id) {
    return (typeof id === 'string' && ns.LANES && Object.prototype.hasOwnProperty.call(ns.LANES, id))
      ? ns.LANES[id]
      : null;
  }

  function getCandidateLanes(hero) {
    if (!hero) return [];
    const kit = (ns.HeroKits && typeof ns.HeroKits.getKit === 'function') ? ns.HeroKits.getKit(hero.id) : null;
    const raw = (kit && kit.flex && Array.isArray(kit.flex.lanes) && kit.flex.lanes.length)
      ? kit.flex.lanes
      : (Array.isArray(hero.lanes) ? hero.lanes : []);
    const valid = [];
    for (let i = 0; i < raw.length; i++) {
      const l = raw[i];
      if (l && (!ns.LANES || Object.prototype.hasOwnProperty.call(ns.LANES, l)) && !valid.includes(l)) {
        valid.push(l);
      }
    }
    return valid;
  }

  // Standalone Exact Multi-Config Bipartite Lane Solver (ZERO Stockfish delegation, ZERO .tier reads!)
  function solveLaneConfigurations(heroesOrIds, options = {}) {
    const lanesOrder = LANE_LIST();
    const items = Array.isArray(heroesOrIds) ? heroesOrIds : [];
    const len = items.length;
    const pinnedInput = options.pinnedLanes || null;
    const preferredLanes = options.preferredLanes || null;

    const slots = [];
    for (let i = 0; i < len; i++) {
      const raw = items[i];
      let hero = null;
      if (typeof raw === 'string') {
        hero = safeHeroLookup(raw);
      } else if (raw && typeof raw === 'object' && typeof raw.id === 'string') {
        hero = safeHeroLookup(raw.id) || (Array.isArray(raw.lanes) ? raw : null);
      }
      if (!hero) continue;
      const candLanes = getCandidateLanes(hero);
      const pin = pinnedInput ? (Array.isArray(pinnedInput) ? pinnedInput[i] : pinnedInput[i]) : null;
      const validPin = (typeof pin === 'string' && (!ns.LANES || Object.prototype.hasOwnProperty.call(ns.LANES, pin))) ? pin : null;
      const pref = preferredLanes ? preferredLanes[i] : null;
      slots.push({
        slotIdx: i,
        hero,
        candLanes,
        pin: validPin,
        pref: typeof pref === 'string' ? pref : null
      });
    }

    const activeCount = slots.length;
    if (activeCount === 0) {
      return {
        assigned: {},
        slotLanes: new Array(len).fill(null),
        missing: [...lanesOrder],
        duplicates: 0,
        flexPermutations: 1,
        feasibleMissingLanes: [...lanesOrder],
        mandatoryMissingLanes: [...lanesOrder],
        missingSets: [[...lanesOrder]],
        flexAmbiguityScore: 0
      };
    }

    let maxCovered = -1;
    let bestFitScore = -Infinity;
    let bestConfig = null;
    const allMaxConfigs = [];
    const curSlotLanes = new Array(len).fill(null);

    function backtrack(idx, usedLanes, currentMap, covered, fitScore) {
      if (idx === activeCount) {
        if (covered > maxCovered) {
          maxCovered = covered;
          bestFitScore = fitScore;
          allMaxConfigs.length = 0;
          const snap = { assigned: { ...currentMap }, slotLanes: curSlotLanes.slice(), fitScore };
          allMaxConfigs.push(snap);
          bestConfig = snap;
        } else if (covered === maxCovered) {
          const snap = { assigned: { ...currentMap }, slotLanes: curSlotLanes.slice(), fitScore };
          allMaxConfigs.push(snap);
          if (fitScore > bestFitScore) {
            bestFitScore = fitScore;
            bestConfig = snap;
          }
        }
        return;
      }

      const s = slots[idx];
      const lanes = s.candLanes;
      let placed = false;

      for (let i = 0; i < lanes.length; i++) {
        const lane = lanes[i];
        if (usedLanes.has(lane)) continue;
        placed = true;
        usedLanes.add(lane);
        currentMap[lane] = s.hero.id;
        curSlotLanes[s.slotIdx] = lane;

        let delta = i === 0 ? 12 : (i === 1 ? 3 : 1);
        if (s.pin && s.pin === lane) delta += 100;
        if (s.pref && s.pref === lane) delta += 0.5;

        backtrack(idx + 1, usedLanes, currentMap, covered + 1, fitScore + delta);

        curSlotLanes[s.slotIdx] = null;
        delete currentMap[lane];
        usedLanes.delete(lane);
      }

      if (!placed) {
        backtrack(idx + 1, usedLanes, currentMap, covered, fitScore);
      }
    }

    backtrack(0, new Set(), {}, 0, 0);

    const bestAssigned = bestConfig ? bestConfig.assigned : {};
    const slotLanes = bestConfig ? bestConfig.slotLanes : new Array(len).fill(null);
    const missing = lanesOrder.filter((l) => !bestAssigned[l]);
    const duplicates = Math.max(0, activeCount - maxCovered);
    const flexPermutations = maxCovered === activeCount ? allMaxConfigs.length : 0;

    const feasibleMissingSet = new Set();
    const mandatoryMissingSet = new Set(lanesOrder);
    for (let c = 0; c < allMaxConfigs.length; c++) {
      const cfg = allMaxConfigs[c];
      for (let li = 0; li < lanesOrder.length; li++) {
        const lane = lanesOrder[li];
        if (!cfg.assigned[lane]) {
          feasibleMissingSet.add(lane);
        } else {
          mandatoryMissingSet.delete(lane);
        }
      }
    }

    const feasibleMissingLanes = lanesOrder.filter((l) => feasibleMissingSet.has(l));
    const mandatoryMissingLanes = lanesOrder.filter((l) => mandatoryMissingSet.has(l));

    // Distinct "what lanes are still open" sets across every valid lane plan (flex option value)
    const missingSetKeys = new Set();
    const missingSets = [];
    for (let c = 0; c < allMaxConfigs.length; c++) {
      const ms = lanesOrder.filter((l) => !allMaxConfigs[c].assigned[l]);
      const k = ms.join(',');
      if (!missingSetKeys.has(k)) { missingSetKeys.add(k); missingSets.push(ms); }
    }

    // M1 liliana caveat: true lane-masking ambiguity requires candLanes.length >= 2 (NOT mech.flexLane alone)
    const flexCount = slots.filter((s) => s.candLanes.length >= 2).length;
    let flexAmbiguityScore = 0;
    if (flexCount > 0) {
      const extraOpenLanes = Math.max(0, feasibleMissingLanes.length - Math.max(0, 5 - maxCovered));
      const permFactor = Math.max(0, flexPermutations - 1);
      flexAmbiguityScore = Math.min(100, Math.round(flexCount * 16 + extraOpenLanes * 12 + Math.min(40, permFactor * 8)));
    }

    return {
      assigned: bestAssigned,
      slotLanes,
      missing,
      duplicates,
      flexPermutations,
      feasibleMissingLanes,
      mandatoryMissingLanes,
      missingSets,
      flexAmbiguityScore
    };
  }

  function computeLaneCoverage(heroes, options = {}) {
    return solveLaneConfigurations(heroes, options);
  }

  function findTeamSynergies(heroIds) {
    const set = new Set(heroIds);
    return ns.SYNERGY_PAIRS.filter((s) => set.has(s.a) && set.has(s.b));
  }

  function findCountersAgainst(myHeroIds, enemyHeroIds) {
    const mySet = new Set(myHeroIds);
    const enemySet = new Set(enemyHeroIds);
    const hitMap = {};

    // 1. CoachBrain overrides + First-Principles 5v5 Combat Physics (PRIMARY — matches Stockfish AI 100%!)
    myHeroIds.forEach((mid) => {
      const hKit = ns.HeroKits ? ns.HeroKits.getKit(mid) : { mech: {}, badge: 'Counter' };
      const isSingleLock = Boolean(hKit.mech && hKit.mech.suppression);
      const bestTargets = [];
      const goodTargets = [];
      let topReason = '';
      let bestDuel = 0;

      enemyHeroIds.forEach((eid) => {
        const coachRule = (ns.CoachBrain && ns.CoachBrain.getCustomCounterRule)
          ? ns.CoachBrain.getCustomCounterRule(mid, eid)
          : null;
        if (coachRule && coachRule.strength === 0) return; // explicitly disabled by Coach
        if (coachRule && coachRule.strength >= 2) {
          if (coachRule.strength >= 3) bestTargets.push(eid);
          else goodTargets.push(eid);
          if (!topReason && coachRule.note) topReason = `🧠 โค้ชสอน: ${coachRule.note}`;
          return;
        }
        const duel = ns.CombatSim ? ns.CombatSim.computeFirstPrinciplesDuel(mid, eid) : 0;
        if (duel >= 9.0) {
          bestTargets.push(eid);
          if (duel > bestDuel) {
            bestDuel = duel;
            topReason = ns.CombatSim.explainDuelMechanic(mid, eid);
          }
        } else if (duel >= 6.5) {
          goodTargets.push(eid);
          if (duel > bestDuel) {
            bestDuel = duel;
            topReason = ns.CombatSim.explainDuelMechanic(mid, eid);
          }
        }
      });

      const targets = isSingleLock
        ? [...bestTargets, ...goodTargets].slice(0, 1)
        : [...bestTargets, ...goodTargets];
      if (targets.length) {
        const starLabel = bestTargets.length ? 'ชนะกลไกขาด' : 'ได้เปรียบกลไก';
        hitMap[mid] = {
          hero: mid,
          targets,
          strength: bestTargets.length ? 3 : 2,
          reason: topReason || `${starLabel} (${hKit ? hKit.badge : 'Counter'})`
        };
      }
    });

    // 2. Supplement with curated COUNTER_RULES only when CombatSim doesn't already cover and Coach didn't override to 0
    for (const rule of (ns.COUNTER_RULES || [])) {
      if (mySet.has(rule.hero)) {
        const targets = rule.counters.filter((eid) => {
          if (!enemySet.has(eid)) return false;
          if (ns.CoachBrain && ns.CoachBrain.getCustomCounterRule) {
            const cr = ns.CoachBrain.getCustomCounterRule(rule.hero, eid);
            if (cr && cr.strength === 0) return false;
          }
          // Skip contradicted static rules where CombatSim says this hero actually LOSES the matchup
          if (ns.CombatSim && ns.CombatSim.computeFirstPrinciplesDuel(rule.hero, eid) <= -4.0) return false;
          return true;
        });
        if (targets.length) {
          if (hitMap[rule.hero]) {
            const hKit = ns.HeroKits ? ns.HeroKits.getKit(rule.hero) : { mech: {} };
            if (!hKit.mech || !hKit.mech.suppression) {
              targets.forEach((t) => { if (!hitMap[rule.hero].targets.includes(t)) hitMap[rule.hero].targets.push(t); });
            }
          } else {
            hitMap[rule.hero] = { hero: rule.hero, targets, strength: 2, reason: rule.reason };
          }
        }
      }
    }

    return Object.values(hitMap).sort((a, b) => (b.strength - a.strength) || (b.targets.length - a.targets.length));
  }

  function determineWinCondition(heroes, stats) {
    if (heroes.length < 2) {
      return { title: 'กำลังก่อรูปแผนการเล่น', desc: 'เลือกฮีโร่เพิ่มเพื่อวิเคราะห์ Win Condition และเงื่อนไขชนะของทีม' };
    }
    const tags = heroes.flatMap((h) => h.tags);
    const countTag = (t) => tags.filter((x) => x === t).length;
    const pokeCount = countTag('poke') + countTag('long-range') + countTag('siege');
    const diveCount = countTag('dive') + countTag('pickoff') + countTag('mobility');
    const splitCount = countTag('split-push') + countTag('global') + countTag('macro');

    if (stats.early >= 82 && stats.early > stats.late + 4) {
      return { title: '⚡ Early Tempo / สโนว์บอลต้นเกม', desc: 'บุกป่า-ชิงมังกรแรกตั้งแต่ต้นเกม เร่งจังหวะปิดป้อมใน 10–13 นาที อย่าปล่อยยื้อเลทเกม' };
    }
    if (stats.late >= 87 && countTag('hypercarry') + countTag('late') + countTag('scaling') >= 2) {
      return { title: '📈 Late Hypercarry / สเกลเลทเกม', desc: 'เน้นฟาร์มปลอดภัยและรับไฟต์หน้าป้อม รอไอเทมหลัก 3 ชิ้นแล้วทีมไฟต์เลทเกมจะกินขาด' };
    }
    if (pokeCount >= 4) {
      return { title: '🎯 Poke & Siege / โป๊กกดเลือดชิงป้อม', desc: 'ยิงตอดเลือดศัตรูให้เหลือน้อยก่อนเข้าไฟต์ ค่อยๆ ตอดป้อมและคุมโซนดาร์กสเลเยอร์' };
    }
    if (splitCount >= 3 && stats.mobility >= 74) {
      return { title: '🗺️ Macro & Split Push / โยกเลนแยกดัน', desc: 'ใช้ความพริ้วและสกิลข้ามแมพกดดัน 2 เลนพร้อมกัน บังคับศัตรูแยกกำลังแล้วค่อยรุมเก็บ' };
    }
    if (stats.teamfight >= 88 && stats.cc >= 66) {
      return { title: '🛡️ 5v5 Teamfight / รวบไฟต์ปิดเกม', desc: 'รวมตัวสู้ไฟต์ใหญ่หน้าออบเจ็กต์ (Dark Slayer / Abyssal) ใช้ CC ต่อเนื่องละลายยกทีม' };
    }
    if (diveCount >= 4) {
      return { title: '🗡️ Dive & Pick-off / โถมล้วงแถวหลัง', desc: 'ดักพุ่มและพุ่งล้วงเก็บแครี่/เมจฝั่งตรงข้ามให้ไวก่อนที่แนวหน้าศัตรูจะตั้งหลักได้' };
    }
    return { title: '⚖️ Balanced Mid-Game / สมดุลทุกช่วงเกม', desc: 'เล่นคุมจังหวะกลางเกม เทรดออบเจ็กต์ตามความได้เปรียบของเลนและจังหวะคูลดาวน์อัลติ' };
  }

  function getCounterItems(enemyHeroes) {
    if (!enemyHeroes.length) return [];
    const items = [];
    const eTags = enemyHeroes.flatMap((h) => h.tags);
    const hasTag = (t) => eTags.filter((x) => x === t).length;

    if (hasTag('heal') + hasTag('sustain') >= 2) {
      items.push({
        item: 'Curse of Death / Tome of the Reaper',
        th: 'ดาบตัดเลือด / คัมภีร์ตัดเลือด',
        reason: `ศัตรูมีฮีล/ดูดเลือดหนัก (${enemyHeroes.filter((h) => h.tags.includes('heal') || h.tags.includes('sustain')).slice(0, 3).map((h) => h.name).join(', ')})`
      });
    }
    const apCount = enemyHeroes.filter((h) => h.dmg === 'AP').length;
    if (apCount >= 2) {
      items.push({
        item: 'Medallion of Troy / Gaia\'s Standard',
        th: 'เกราะกันเวท Troy / เกอา',
        reason: `ศัตรูมีตัวดาเมจเวทถึง ${apCount} ตัว รีบขึ้นกันเวทตั้งแต่ชิ้นที่ 2–3`
      });
    }
    if (enemyHeroes.filter((h) => h.stats.cc >= 8).length >= 2) {
      items.push({
        item: 'Purifying Bracers + Gilded Greaves',
        th: 'ไอเทมโรมล้างสถานะ + รองเท้ากันสถานะ',
        reason: `ศัตรูมี CC หนัก (${enemyHeroes.filter((h) => h.stats.cc >= 8).slice(0, 3).map((h) => h.name).join(', ')})`
      });
    }
    const stealthHeroes = enemyHeroes.filter((h) => h.tags.includes('stealth'));
    if (stealthHeroes.length >= 1) {
      items.push({
        item: 'Ring of the Fiend (Vision Support)',
        th: 'ไอเทมโรมส่องหายตัว (เปิดแมพ)',
        reason: `แก้ทางตัวหายตัว (${stealthHeroes.map((h) => h.name).join(', ')})`
      });
    }
    const aaCarries = enemyHeroes.filter((h) => h.roles.includes('Marksman') && (h.tags.includes('dps') || h.tags.includes('hypercarry')));
    if (aaCarries.length >= 1) {
      items.push({
        item: 'Shield of the Lost / Mail of Pain',
        th: 'โล่ลดความเร็วโจมตี / เกราะสะท้อน',
        reason: `ตัดจังหวะยิงรัวของ ${aaCarries.map((h) => h.name).join(', ')}`
      });
    }
    const burstDivers = enemyHeroes.filter((h) => h.tags.includes('dive') && h.tags.includes('burst'));
    if (burstDivers.length >= 2) {
      items.push({
        item: 'Arctic Orb / Blade of Eternity',
        th: 'ลูกแก้วแข็ง / ตายเกิด (กันเบิร์สต์)',
        reason: `เอาตัวรอดจากคอมพ์พุ่งล้วงเบิร์สต์ (${burstDivers.slice(0, 3).map((h) => h.name).join(', ')})`
      });
    }
    return items.slice(0, 4);
  }

  function analyzeTeam(pickIds, enemyPickIds) {
    const heroes = (Array.isArray(pickIds) ? pickIds : []).map(safeHeroLookup).filter(Boolean);
    const enemyHeroes = (Array.isArray(enemyPickIds) ? enemyPickIds : []).map(safeHeroLookup).filter(Boolean);
    const count = heroes.length;

    const stats = { early: 0, late: 0, cc: 0, mobility: 0, tank: 0, teamfight: 0, push: 0 };
    let adWeight = 0, apWeight = 0, trueWeight = 0;
    let kitPowerSum = 0;

    heroes.forEach((h) => {
      Object.keys(stats).forEach((k) => { stats[k] += h.stats[k]; });
      kitPowerSum += ns.Stockfish.getHeroKitPower(h.id);
      if (h.dmg === 'AD') adWeight += 1;
      else if (h.dmg === 'AP') apWeight += 1;
      else if (h.dmg === 'TRUE') { trueWeight += 0.65; adWeight += 0.35; }
      else { adWeight += 0.55; apWeight += 0.45; }
    });

    if (count > 0) {
      Object.keys(stats).forEach((k) => { stats[k] = Math.round((stats[k] / count) * 10); });
    }

    const totalDmg = adWeight + apWeight + trueWeight || 1;
    const adPct = count ? Math.round((adWeight / totalDmg) * 100) : 0;
    const apPct = count ? Math.round((apWeight / totalDmg) * 100) : 0;
    const damageSplit = { ad: adPct, ap: apPct, trueDmg: count ? Math.max(0, 100 - adPct - apPct) : 0 };

    const myIds = heroes.map((h) => h.id);
    const enIds = enemyHeroes.map((h) => h.id);
    const laneCov = computeLaneCoverage(heroes);
    const synergies = findTeamSynergies(myIds);
    const counters = findCountersAgainst(myIds, enIds);
    const compBlueprints = (ns.Matchups && typeof ns.Matchups.evaluateCompBlueprints === 'function')
      ? ns.Matchups.evaluateCompBlueprints(myIds, enIds)
      : { score: 0, activeBlueprints: [] };
    const conditional = ns.ConditionalRules.evaluateConditions(heroes, enemyHeroes);
    const winCondition = determineWinCondition(heroes, stats);
    const counterItems = getCounterItems(enemyHeroes);

    const notes = [];
    if (count >= 3) {
      if (damageSplit.ap < 15) notes.push({ type: 'warn', text: 'ขาดดาเมจเวท (Full AD) ศัตรูออกเกราะกันกายภาพแก้ทางง่าย' });
      else if (damageSplit.ad < 15) notes.push({ type: 'warn', text: 'ดาเมจเวทล้วน (Full AP) ศัตรูออก Troy/กันเวทคุ้มมาก' });
      else notes.push({ type: 'good', text: `ดาเมจสมดุลดี (AD ${damageSplit.ad}% / AP ${damageSplit.ap}%${damageSplit.trueDmg ? ` / True ${damageSplit.trueDmg}%` : ''})` });

      if (stats.tank < 46) notes.push({ type: 'warn', text: 'แนวหน้าบางมาก ขาดแทงก์เปิดไฟต์หรือเช็กพุ่ม' });
      else if (stats.tank >= 62) notes.push({ type: 'good', text: 'แนวหน้าแข็งแกร่ง ยืนโซนคุมมังกร/ดาร์กได้ดี' });

      if (stats.cc < 50) notes.push({ type: 'warn', text: 'CC น้อย เสี่ยงโดนตัวล้วงพริ้วฝั่งตรงข้ามป่วนฟรี' });
      else if (stats.cc >= 70) notes.push({ type: 'good', text: 'CC ล้นทีม ปิดจังหวะทีมไฟต์โหดมาก' });
    }

    // Pure Comp-Blueprint + Real-Matchup + Condition Comp Score (ZERO Tier Weight!)
    let power = 0;
    if (count > 0) {
      power += (kitPowerSum / count) * 1.1;
      power += (stats.teamfight * 0.13) + (stats.cc * 0.11) + (stats.mobility * 0.09);
      power += conditional.netScore * 0.65;
      power += compBlueprints.score * 0.45;
      if (count >= 3 && damageSplit.ap >= 18 && damageSplit.ad >= 25) power += 6;
      if (count >= 3 && stats.tank >= 48) power += 5;
      if (count >= 4 && laneCov.missing.length <= (5 - count)) power += 6;
      power += synergies.length * 6.5;
      power += counters.reduce((acc, c) => acc + c.targets.length * (c.strength === 3 ? 6.8 : 4.6), 0);
      if (count === 5) {
        if (damageSplit.ap < 12 || damageSplit.ad < 12) power -= 9;
        if (stats.tank < 44) power -= 8;
        if (laneCov.missing.length > 0) power -= laneCov.missing.length * 9;
      }
    }

    const compScore = count ? Math.max(30, Math.min(99, Math.round(power))) : 0;

    return {
      count, stats, damageSplit, laneCov, synergies, counters, compBlueprints, conditional,
      winCondition, counterItems, notes, power, compScore
    };
  }

  function compareDrafts(bluePicks, redPicks) {
    const blue = analyzeTeam(bluePicks, redPicks);
    const red = analyzeTeam(redPicks, bluePicks);

    const blueHeroes = (Array.isArray(bluePicks) ? bluePicks : []).map(safeHeroLookup).filter(Boolean);
    const redHeroes = (Array.isArray(redPicks) ? redPicks : []).map(safeHeroLookup).filter(Boolean);

    const b12 = ns.Stockfish.compute12AxisAvg(blueHeroes);
    const r12 = ns.Stockfish.compute12AxisAvg(redHeroes);
    const bCurve = ns.Stockfish.computePowerCurve(blueHeroes);
    const rCurve = ns.Stockfish.computePowerCurve(redHeroes);
    const bArch = ns.Stockfish.classifyArchetype(blueHeroes, b12);
    const rArch = ns.Stockfish.classifyArchetype(redHeroes, r12);
    const archEdge = (blueHeroes.length >= 3 && redHeroes.length >= 3)
      ? ((ns.Stockfish.ARCHETYPE_MATRIX[bArch.id] && ns.Stockfish.ARCHETYPE_MATRIX[bArch.id][rArch.id]) || 0)
      : 0;
    const laneMatchups = ns.Stockfish.computeLaneMatchups(blueHeroes, redHeroes);
    const earlyGap = Math.round(((bCurve[0] + bCurve[1] + bCurve[2]) - (rCurve[0] + rCurve[1] + rCurve[2])) / 3);
    const lateGap  = Math.round(((bCurve[5] + bCurve[6]) - (rCurve[5] + rCurve[6])) / 2);

    const stockfish = {
      b12, r12, bCurve, rCurve, bArch, rArch, archEdge, laneMatchups,
      bFlexPerms: blue.laneCov.flexPermutations,
      rFlexPerms: red.laneCov.flexPermutations,
      bFeasibleMissing: blue.laneCov.feasibleMissingLanes,
      rFeasibleMissing: red.laneCov.feasibleMissingLanes,
      bFlexAmbiguity: blue.laneCov.flexAmbiguityScore,
      rFlexAmbiguity: red.laneCov.flexAmbiguityScore,
      earlyGap, lateGap
    };

    let blueProb = 50;
    let evalScore = 0;
    if (blue.count > 0 || red.count > 0) {
      const rawDiff = (blue.power - red.power) + archEdge * 0.6;
      blueProb = Math.round(50 + Math.tanh(rawDiff / 26) * 26);
      evalScore = Number((rawDiff / 12).toFixed(2));
    }
    return { blue, red, blueProb, redProb: 100 - blueProb, evalScore, stockfish };
  }

  // Live Blunder & Condition-Risk Checker when user clicks/stages a hero before Lock In!
  function evaluateStagedPickRisk(engine, heroId) {
    const step = engine.getCurrentStep();
    if (!step || step.type !== 'pick' || !heroId) return null;
    const hero = safeHeroLookup(heroId);
    if (!hero) return null;

    const side = step.side;
    const enemySide = side === 'blue' ? 'red' : 'blue';
    const g = engine.currentGame;
    const myPickIds = g.picks[side].filter(Boolean);
    const enemyPickIds = g.picks[enemySide].filter(Boolean);
    const { banned, picked } = engine.getUsedInCurrentGame();
    const enemyGlobal = engine.getGlobalUsedBySide()[enemySide];

    const myHeroes = myPickIds.map(safeHeroLookup).filter(Boolean);
    const enemyHeroes = enemyPickIds.map(safeHeroLookup).filter(Boolean);
    const laneCov = computeLaneCoverage(myHeroes);
    const afterLaneCov = computeLaneCoverage([...myHeroes, hero]);
    const openLanes = laneCov.feasibleMissingLanes || laneCov.missing;
    const candLanes = getCandidateLanes(hero);

    if (myPickIds.length > 0 && (!candLanes.some((l) => openLanes.includes(l)) || afterLaneCov.duplicates > laneCov.duplicates)) {
      return { level: 'danger', message: `⚠️ เลนทับซ้อน! ทีมมีตัวเลน ${hero.lanes.join('/')} ครบแล้ว (ยังขาดเลน ${openLanes.join(', ')})` };
    }

    // Check if adding this hero triggers a BROKEN conditional plan right away!
    const rawAfterMyCond = ns.ConditionalRules.evaluateConditions([...myHeroes, hero], enemyHeroes);
    const afterPlans = enemyHeroes.length ? rawAfterMyCond.activePlans : rawAfterMyCond.activePlans.filter((p) => p.ruleType !== 'matchup');
    const brokenPlan = afterPlans.find((p) => p.status === 'BROKEN');
    if (brokenPlan && brokenPlan.killers.length) {
      return { level: 'danger', message: `⚠️ แผนเสี่ยงพัง! ${brokenPlan.killers[0].label}` };
    }

    // CoachBrain custom pair rules (immediate warn on Avoid Pair, praise on Custom Combo!)
    if (ns.CoachBrain) {
      for (let i = 0; i < myPickIds.length; i++) {
        const pr = ns.CoachBrain.getCustomPairRule(heroId, myPickIds[i]);
        if (pr) {
          const pName = safeHeroLookup(myPickIds[i])?.name || myPickIds[i];
          if (pr.kind === 'avoid') {
            return { level: 'danger', message: `🚫 กฎโค้ชห้ามจับคู่! ไม่ควรจับ ${hero.name} คู่กับ ${pName}${pr.note ? ` (${pr.note})` : ''}` };
          }
          return { level: 'safe', message: `🧠 กฎโค้ชคอมโบ! ${hero.name} + ${pName}${pr.note ? ` — ${pr.note}` : ''}` };
        }
      }
    }

    // 5v5 Reality Check: single-target suppressor (Aleister/Arum/Omen) vs 2+ enemy dive threats!
    const stagedKit = ns.HeroKits ? ns.HeroKits.getKit(heroId) : { mech: {} };
    if (stagedKit.mech && stagedKit.mech.suppression && enemyHeroes.length >= 2) {
      const enDivers = enemyHeroes.filter((e) => {
        const em = ns.HeroKits ? ns.HeroKits.getKit(e.id).mech : {};
        return em.diveThreat || (e.stats.mobility >= 8 && e.roles.includes('Fighter'));
      }).length;
      if (enDivers >= 2) {
        return { level: 'warn', message: `⚠️ ระวังโดนรุม! ศัตรูมีตัวโถม ${enDivers} ตัว — ${hero.name} ล็อกได้แค่ตัวเดียว อาจโดนอีก 4 ตัวโถมสวน (ลองดู Annette/Zip/Thane/Baldum)` };
      }
    }

    // Check existing enemy hard counters (First-Principles CombatSim + CoachBrain!)
    const hardCounterEnemies = enemyPickIds.filter((eid) => {
      const coachRule = (ns.CoachBrain && ns.CoachBrain.getCustomCounterRule) ? ns.CoachBrain.getCustomCounterRule(eid, heroId) : null;
      if (coachRule && coachRule.strength === 0) return false;
      if (coachRule && coachRule.strength >= 2) return true;
      const duel = ns.CombatSim ? ns.CombatSim.computeFirstPrinciplesDuel(eid, heroId) : 0;
      return duel >= 8.5;
    });
    if (hardCounterEnemies.length) {
      const names = hardCounterEnemies.slice(0, 2).map((eid) => safeHeroLookup(eid)?.name).filter(Boolean).join(' / ');
      const mechNote = ns.CombatSim ? ns.CombatSim.explainDuelMechanic(hardCounterEnemies[0], heroId) : '';
      return { level: 'danger', message: `⚠️ อันตราย! ฝั่งตรงข้ามมี ${names} แก้ทางตรงๆ${mechNote ? ` (${mechNote})` : ''}!` };
    }

    // Check open enemy mechanical hard counters still available (only viable 2026 pro or high-duel counters in open enemy lane!)
    if (enemyPickIds.length < 5 && myPickIds.length <= 3) {
      const enemyCov = computeLaneCoverage(enemyHeroes);
      const enemyOpen = enemyCov.feasibleMissingLanes || enemyCov.missing;
      const openCounters = ns.HEROES
        .filter((h) => !banned.has(h.id) && !picked.has(h.id) && !enemyGlobal.has(h.id))
        .filter((h) => enemyPickIds.length === 0 || getCandidateLanes(h).some((l) => enemyOpen.includes(l)))
        .map((h) => ({ h, duel: ns.CombatSim ? ns.CombatSim.computeFirstPrinciplesDuel(h.id, heroId) : 0 }))
        .filter((x) => x.duel >= 9.0)
        .sort((a, b) => b.duel - a.duel)
        .map((x) => x.h.name);
      if (openCounters.length >= 2) {
        return { level: 'warn', message: `⚠️ เสี่ยงโดนสวน! ศัตรูยังเปิดว่างหยิบ ${openCounters.slice(0, 3).join(' / ')} มาแก้ทางกลไกได้` };
      }
    }

    // Positive: Hard-counters existing enemy pick (First-Principles CombatSim + CoachBrain!)
    const bestTargets = enemyPickIds
      .map((eid) => {
        const coachRule = (ns.CoachBrain && ns.CoachBrain.getCustomCounterRule) ? ns.CoachBrain.getCustomCounterRule(heroId, eid) : null;
        if (coachRule && coachRule.strength === 0) return { eid, score: 0 };
        if (coachRule && coachRule.strength >= 2) return { eid, score: 15 };
        return { eid, score: ns.CombatSim ? ns.CombatSim.computeFirstPrinciplesDuel(heroId, eid) : 0 };
      })
      .filter((x) => x.score >= 8.5)
      .sort((a, b) => b.score - a.score);
    if (bestTargets.length) {
      const names = bestTargets.slice(0, 2).map((x) => safeHeroLookup(x.eid)?.name).filter(Boolean).join(' / ');
      const mechNote = ns.CombatSim ? ns.CombatSim.explainDuelMechanic(heroId, bestTargets[0].eid) : '';
      return { level: 'safe', message: `⚔️ ชนะกลไกตรงๆ! ${hero.name} แก้ทาง ${names}${mechNote ? ` (${mechNote})` : ''}!` };
    }

    // Positive: Direct Pro Synergy combo (e.g. Liliana + Krizzix)!
    const synHit = (ns.SYNERGY_PAIRS || []).find((s) =>
      (s.a === heroId && myPickIds.includes(s.b)) || (s.b === heroId && myPickIds.includes(s.a))
    );
    if (synHit) {
      const pId = synHit.a === heroId ? synHit.b : synHit.a;
      const pHero = safeHeroLookup(pId);
      return { level: 'safe', message: `✨ คอมโบเด็ดคู่ ${pHero ? pHero.name : pId}! ${synHit.reason}` };
    }

    // Positive: completes a Conditional Win-Condition!
    const rawBeforeMyCond = ns.ConditionalRules.evaluateConditions(myHeroes, enemyHeroes);
    const beforePlans = enemyHeroes.length ? rawBeforeMyCond.activePlans : rawBeforeMyCond.activePlans.filter((p) => p.ruleType !== 'matchup');
    const metNow = afterPlans.find((p) => p.status === 'MET' && !beforePlans.some((bp) => bp.id === p.id && bp.status === 'MET'));
    if (metNow) {
      return { level: 'safe', message: `✅ เข้าเงื่อนไขชนะ! ปิดแผน ${metNow.name} สำเร็จ!` };
    }

    // Positive: breaks an enemy Conditional Win-Condition!
    if (enemyHeroes.length > 0) {
      const beforeEnCond = ns.ConditionalRules.evaluateConditions(enemyHeroes, myHeroes);
      const afterEnCond = ns.ConditionalRules.evaluateConditions(enemyHeroes, [...myHeroes, hero]);
      if (afterEnCond.netScore <= beforeEnCond.netScore - 12) {
        return { level: 'safe', message: `💥 โคตรเด็ด! หยิบ ${hero.name} ทำลายเงื่อนไขชนะของคอมพ์ฝั่งตรงข้ามได้ทันที!` };
      }
    }

    const kit = ns.HeroKits.getKit(hero.id);
    return { level: 'safe', message: `✅ ลงตัว (${kit.badge}) — ${kit.role}` };
  }

  function getPoolDepletionAlerts(engine, side) {
    if (!engine.globalBP || engine.isGame7Reset() || engine.games.length <= 1) return [];
    const g = engine.currentGame;
    const myHeroes = g.picks[side].map(safeHeroLookup).filter(Boolean);
    const laneCov = computeLaneCoverage(myHeroes);
    const { banned, picked } = engine.getUsedInCurrentGame();
    const globalUsed = engine.getGlobalUsedBySide()[side];

    const mandatory = laneCov.mandatoryMissingLanes || laneCov.missing;
    const feasible = laneCov.feasibleMissingLanes || laneCov.missing;
    const orderedMissing = [...mandatory, ...feasible.filter((l) => !mandatory.includes(l))];

    const alerts = [];
    for (const lane of orderedMissing) {
      const remainingKey = ns.HEROES.filter((h) => {
        if (!getCandidateLanes(h).includes(lane)) return false;
        if (banned.has(h.id) || picked.has(h.id) || globalUsed.has(h.id)) return false;
        return ns.Stockfish.getHeroKitPower(h.id) >= 36;
      });
      if (remainingKey.length <= 5) {
        const laneMeta = safeLaneLookup(lane);
        alerts.push({ lane, remaining: remainingKey.length, text: `⚠️ ${laneMeta ? laneMeta.th : lane} (${lane}) ตัวสกิลเด่นเหลือเพียง ${remainingKey.length} ตัวใน Global BP` });
      }
    }
    alerts.sort((a, b) => a.remaining - b.remaining);
    return alerts.slice(0, 2);
  }

  ns.AIAdvisor = {
    solveLaneConfigurations,
    analyzeTeam,
    compareDrafts,
    evaluateStagedPickRisk,
    computeLaneCoverage,
    getPoolDepletionAlerts
  };
})(window.RovDraft);
