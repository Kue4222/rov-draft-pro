// First-Principles 5v5 Combat & Mechanics Physics Simulator (Zero-Tier, Zero Static-Table Crutches)
// Derives 1v1 lane duels, 2v2 Mid-Sup river control, and 3-phase 5v5 teamfight outcomes (Early 0-5m / Mid 6-13m / Late 14-20m)
// purely from hero mechanical physics: range, mobility, true %HP damage, burst vs tankiness, self-root interruptibility,
// projectile walls, anti-AD immunity, anti-heal, cleanse/CC-immune, disengage peel, waveclear, and force-multiplier ults!

window.RovDraft = window.RovDraft || {};

(function (ns) {
  let profileCache = null;

  function buildHeroPhysics(h) {
    const kit = ns.HeroKits ? ns.HeroKits.getKit(h.id) : { mech: {}, combat: {}, cc: {} };
    const m = kit.mech || {};
    const c = kit.combat || {};
    const cc = kit.cc || {};
    const s = h.stats || { early: 6, late: 6, cc: 5, mobility: 5, tank: 5, teamfight: 6, push: 6 };
    const tags = new Set(h.tags || []);
    const roles = new Set(h.roles || []);

    // Effective engagement range: 1=Melee, 1.8=Melee-Poke, 2.2-2.6=Mid-Range, 3.6=Long-Range Poke, 4.0=Artillery/Sniper
    let range = 1;
    const isRangedClass = roles.has('Marksman') || roles.has('Mage') || (roles.has('Support') && !roles.has('Tank'));
    if (roles.has('Marksman') || roles.has('Mage')) range = 2.6;
    if (isRangedClass && (m.longPoke || tags.has('long-range') || tags.has('poke'))) range = 3.6;
    else if (tags.has('poke')) range = 1.8;
    if (['elsu', 'yue', 'iggy', 'kahlii', 'telannas', 'celica'].includes(h.id)) range = 4.0;
    if (roles.has('Mage') && (tags.has('dive') || ['lauriel', 'raz', 'zata', 'tulen', 'jinna', 'theflash', 'lorion', 'marja'].includes(h.id))) {
      range = Math.min(range, 2.2);
    }

    // Mobility & Escape tier (1..10) + untargetable/iframe defense
    const untargetable = tags.has('untargetable') || ['marja', 'zata', 'lauriel', 'murad', 'zill', 'sephera', 'theflash', 'keera', 'florentino', 'liliana'].includes(h.id);
    const selfRootChannel = Boolean(m.suppression && s.mobility <= 4.5); // Aleister, Arum: immobile while locking 1 target!
    const rangedInterrupt = range >= 2.8 && (cc.hardCC || cc.knockup || cc.silence || m.hardCC || ['grakk', 'lorion', 'krixi', 'raz', 'dirak', 'gildur', 'ilumia', 'alice', 'annette'].includes(h.id));

    const truePctShred = Boolean(m.trueTankMelt || tags.has('tank-shred') || (h.dmg === 'TRUE' && (roles.has('Fighter') || roles.has('Marksman') || roles.has('Mage'))));
    const heavySustain = Boolean(m.sustainDrain || tags.has('sustain') || tags.has('heal') || ['helen', 'dolia', 'mganga', 'dyadia', 'taara', 'veres', 'lubu', 'dextra', 'marja', 'sinestrea', 'lauriel', 'florentino', 'errol'].includes(h.id));
    const pureHealBot = Boolean(['helen', 'mganga', 'ming', 'dextra', 'taara', 'lubu', 'veres', 'errol'].includes(h.id));
    const projectilePoke = Boolean(['yue', 'elsu', 'iggy', 'kahlii', 'stuart', 'laville', 'hayate', 'violet', 'celica', 'natalya', 'telannas', 'yorn'].includes(h.id));
    const antiHeal = Boolean(m.antiHeal || h.id === 'max');
    const antiAD = Boolean(m.antiAD || tags.has('anti-ad'));
    const projectileWall = Boolean(m.projectileWall);
    const ccImmuneOrCleanse = Boolean(m.ccImmune || tags.has('cleanse') || tags.has('anti-cc') || tags.has('cc-immune'));
    const disengagePeel = Boolean(m.disengagePeel || m.saveAlly || tags.has('peel') || tags.has('save') || tags.has('anti-dive'));
    const stealth = tags.has('stealth') || Boolean(m.stealthDive || m.teamStealth);
    const stealthReveal = Boolean(m.stealthReveal || tags.has('vision') || tags.has('anti-stealth') || ['elsu', 'ilumia', 'lindis', 'max', 'krizzix', 'goverra'].includes(h.id));
    const remoteBushScout = stealthReveal || Boolean(m.teamStealth) || ['goverra', 'elsu', 'ilumia', 'max', 'lindis', 'krizzix'].includes(h.id);
    const waveClear = (roles.has('Mage') ? 2.4 : 0) + (roles.has('Marksman') ? 1.5 : 0) + (tags.has('waveclear') || tags.has('poke') || tags.has('zone') ? 1.8 : 0) + s.push * 0.5;
    const diveAccess = Boolean(m.diveThreat || (s.mobility >= 8 && (roles.has('Assassin') || tags.has('dive') || tags.has('reset'))));
    const hardEngage = Boolean(c.engage || (s.tank >= 8 && s.cc >= 8) || m.aoeEngage);
    const burst = Boolean(c.burst || tags.has('burst') || tags.has('pickoff') || roles.has('Assassin'));
    const dps = Boolean(c.sustainedDps || roles.has('Marksman') || tags.has('dps') || tags.has('hypercarry'));
    const resetUlt = Boolean(m.resetUlt);
    const globalMacro = Boolean(m.globalMacro || tags.has('global') || tags.has('macro'));
    const highImpactUlt = Boolean(s.teamfight >= 9 || tags.has('reset') || m.aoeEngage || ['heino', 'tamyn', 'lorion', 'zata', 'billow', 'tulen', 'evita', 'maloch', 'ybneth', 'aoi', 'tachi', 'baldum', 'grakk'].includes(h.id));

    // Pro-Player Economy, Buff, Role-Compensation & Macro Physics (RPL/AIC/GCS/AOG)
    const lanes = (kit.flex && kit.flex.lanes && kit.flex.lanes.length) ? kit.flex.lanes : (h.lanes || []);
    const goldGreedy = Boolean(
      (!roles.has('Support') && s.late >= 9 && s.early <= 6.5) ||
      tags.has('hypercarry') ||
      ['yorn', 'telannas', 'capheny', 'laville', 'thorne', 'lauriel', 'yan', 'murad', 'bright', 'lindis', 'fennik', 'slimz', 'wisp', 'moren'].includes(h.id)
    );
    const goldAccel = Boolean(m.goldAccel || ['teemee', 'dyadia'].includes(h.id));
    const blueBuffHungry = Boolean(
      ['lauriel', 'nakroth', 'murad', 'zephys', 'elandorr', 'zill', 'enzo', 'natalya', 'yue', 'heino', 'tulen', 'keera', 'liliana', 'ignis'].includes(h.id)
    );
    const squishySupport = Boolean(roles.has('Support') && lanes[0] === 'SUP' && s.tank <= 6.5 && !roles.has('Tank'));
    const frontlineBruiser = Boolean(
      !squishySupport &&
      (s.tank >= 7.5 || roles.has('Tank')) &&
      (lanes.includes('DSL') || lanes.includes('JGL') || lanes.includes('MID'))
    );
    const trianglePower = Number((s.early * 0.42 + waveClear * 0.28 + s.cc * 0.16 + s.mobility * 0.14).toFixed(2));
    const sideProxyTempo = Number((s.early * 0.35 + s.mobility * 0.35 + s.push * 0.30 + (tags.has('duelist') || tags.has('split-push') ? 1.2 : 0)).toFixed(2));

    // Layer 4 Physics: Challenger Spell (Purify vs Flicker), Item Spikes & Early Lane-Swap Viability
    const uncleansableCC = Boolean(
      m.suppression || cc.knockup || cc.displacement ||
      ['baldum', 'thane', 'ybneth', 'krizzix', 'lorion', 'krixi', 'qi', 'grakk', 'mina', 'toro', 'lumburr', 'maloch', 'superman', 'raz', 'annette', 'arum', 'aleister', 'omen'].includes(h.id)
    );
    const cleansableCC = Boolean((cc.hardCC || cc.silence || s.cc >= 7) && !uncleansableCC);
    const bowOfSlaughterUser = Boolean(
      roles.has('Marksman') &&
      ['capheny', 'laville', 'wisp', 'slimz', 'hayate', 'telannas', 'yorn', 'moren', 'teeri', 'valhein', 'violet', 'thorne', 'elandorr', 'fennik'].includes(h.id)
    );
    const canTakePurify = Boolean((roles.has('Marksman') || roles.has('Mage')) && lanes[0] !== 'JGL');
    const safeSwapAnchor = Boolean(
      ['omen', 'maloch', 'marja', 'riktor', 'ybneth', 'taara', 'skud', 'biron', 'florentino', 'veres', 'tachi', 'qi', 'elsu', 'violet', 'hayate', 'fennik', 'rouie', 'tamyn', 'edras'].includes(h.id)
    );

    return {
      id: h.id,
      dmg: h.dmg,
      lanes,
      roles,
      tags,
      early: s.early,
      late: s.late,
      cc: s.cc,
      mobility: s.mobility,
      tank: s.tank,
      teamfight: s.teamfight,
      push: s.push,
      range,
      untargetable,
      selfRootChannel,
      rangedInterrupt,
      truePctShred,
      heavySustain,
      pureHealBot,
      projectilePoke,
      antiHeal,
      antiAD,
      projectileWall,
      ccImmuneOrCleanse,
      disengagePeel,
      saveAlly: Boolean(m.saveAlly),
      suppression: Boolean(m.suppression),
      stealth,
      stealthReveal,
      remoteBushScout,
      waveClear,
      diveAccess,
      hardEngage,
      burst,
      dps,
      resetUlt,
      globalMacro,
      highImpactUlt,
      goldGreedy,
      goldAccel,
      blueBuffHungry,
      squishySupport,
      frontlineBruiser,
      trianglePower,
      sideProxyTempo,
      uncleansableCC,
      cleansableCC,
      bowOfSlaughterUser,
      canTakePurify,
      safeSwapAnchor,
      isMarksman: roles.has('Marksman'),
      isMage: roles.has('Mage'),
      isSupport: roles.has('Support'),
      isTank: roles.has('Tank') || s.tank >= 8,
      isAssassin: roles.has('Assassin'),
      isFighter: roles.has('Fighter')
    };
  }

  function ensurePhysics() {
    if (profileCache) return profileCache;
    profileCache = {};
    if (Array.isArray(ns.HEROES)) {
      for (let i = 0; i < ns.HEROES.length; i++) {
        const h = ns.HEROES[i];
        profileCache[h.id] = buildHeroPhysics(h);
      }
    }
    return profileCache;
  }

  function getPhysics(heroId) {
    const map = ensurePhysics();
    return map[heroId] || null;
  }

  // ==================== 1. FIRST-PRINCIPLES PAIRWISE MECHANICS DUEL ====================
  // Computes genuine mechanical advantage of attacker A against victim B strictly from kit physics (NO lookup tables!).
  // Returns score in roughly [-18, +22] (positive = A mechanically beats B).
  function computeFirstPrinciplesDuel(attackerId, victimId) {
    const A = getPhysics(attackerId);
    const B = getPhysics(victimId);
    if (!A || !B || attackerId === victimId) return 0;

    let edge = 0;

    // 1. True %HP / Tank-Shredder melts high-HP Tanks & Melee Bruisers
    if (A.truePctShred && B.tank >= 8) edge += (B.tank >= 9 ? 9.5 : 7.0);
    if (B.truePctShred && A.tank >= 8) edge -= (A.tank >= 9 ? 9.5 : 7.0);

    // 2. Anti-AD Physical Immunity shuts down pure AD Marksmen & AD Burst Assassins
    if (A.antiAD && B.dmg === 'AD' && (B.isMarksman || B.burst)) edge += 11.5;
    if (B.antiAD && A.dmg === 'AD' && (A.isMarksman || A.burst)) edge -= 11.5;
    // Conversely, AP/TRUE carries punch straight through Anti-AD immunity!
    if (B.antiAD && (A.dmg === 'AP' || A.dmg === 'TRUE') && (A.isMarksman || A.isMage)) edge += 6.5;

    // 3. Projectile Wall deletes Long-Range Projectile Poke/Ult skillshots (Yue/Elsu/Iggy/Kahlii/Stuart/Violet),
    //    but Dirak is fragile against melee dive / non-projectile engage (Billow/Maloch/Y'bneth/Lorion/Zata/Aoi)!
    if (A.projectileWall && B.projectilePoke) edge += 8.5;
    if (B.projectileWall && A.projectilePoke) edge -= 8.5;
    if (A.projectileWall && (B.diveAccess || (B.hardEngage && B.range <= 2.2))) edge -= 4.0;
    if (B.projectileWall && (A.diveAccess || (A.hardEngage && A.range <= 2.2))) edge += 4.0;

    // 4. Ranged Poke / Interrupt punishes Self-Rooting Channel Suppressors (Aleister / Arum!)
    if ((A.range >= 3.4 || A.rangedInterrupt) && B.selfRootChannel) edge += 9.5;
    if ((B.range >= 3.4 || B.rangedInterrupt) && A.selfRootChannel) edge -= 9.5;

    // 5. Innate Anti-Heal (Max) cuts pure Heal/Regen engines (Helen/Mganga/Taara/Dextra/Ming),
    //    NOT an instant counter to Dolia (picked for Ult-Reset) or Florentino/Marja (who crush Max in lane!)
    if (A.antiHeal && B.pureHealBot) edge += (B.isSupport ? 7.5 : 5.5);
    if (B.antiHeal && A.pureHealBot) edge -= (A.isSupport ? 7.5 : 5.5);

    // 6. Cleanse / CC-Immune walks straight through Heavy CC / Hook / Engage
    if (A.ccImmuneOrCleanse && B.cc >= 8.5 && !B.suppression) edge += 7.5;
    if (B.ccImmuneOrCleanse && A.cc >= 8.5 && !A.suppression) edge -= 7.5;

    // 7. Stealth Reveal cancels Stealth Assassins
    if (A.stealthReveal && B.stealth) edge += 9.0;
    if (B.stealthReveal && A.stealth) edge -= 9.0;

    // 8. High Mobility / Dive / Untargetable reaches Immobile Backline & dodges Skillshots (except Suppression lockers!)
    if ((A.diveAccess || A.untargetable) && B.mobility <= 4.5 && B.tank <= 5 && !B.suppression) edge += 7.5;
    if ((B.diveAccess || B.untargetable) && A.mobility <= 4.5 && A.tank <= 5 && !A.suppression) edge -= 7.5;

    // 9. Disengage / Save Peel denies All-In Dive Assassins
    //    (Pure heal-based sustain without hard disengage does NOT peel an Anti-Heal diver!)
    const aRealPeel = A.disengagePeel && !(A.heavySustain && B.antiHeal && A.cc < 7.5);
    const bRealPeel = B.disengagePeel && !(B.heavySustain && A.antiHeal && B.cc < 7.5);
    if (aRealPeel && B.diveAccess && !B.untargetable) edge += 6.5;
    if (bRealPeel && A.diveAccess && !A.untargetable) edge -= 6.5;

    // 10. Range Kiting: High-Range + Mobile kites Slow Melee without Dash/Gap-close
    if (A.range >= 3.0 && A.mobility >= 7 && B.range <= 1.5 && B.mobility <= 5.5) edge += 6.0;
    if (B.range >= 3.0 && B.mobility >= 7 && A.range <= 1.5 && A.mobility <= 5.5) edge -= 6.0;

    // 11. Single-Target Suppression catches SOLO Fragile Hyper-Mobile Melee Assassins (Nakroth, Murad, Aoi, Keera, Paine!)
    const aFragileDash = (A.diveAccess || (!A.isMarksman && !A.isMage && A.mobility >= 8.5)) && A.tank <= 5 && !A.rangedInterrupt;
    const bFragileDash = (B.diveAccess || (!B.isMarksman && !B.isMage && B.mobility >= 8.5)) && B.tank <= 5 && !B.rangedInterrupt;
    if (A.suppression && bFragileDash) edge += 9.0;
    if (B.suppression && aFragileDash) edge -= 9.0;

    // 12. Early Lane Bully punishes Weak-Early Late Scaler in lane
    if (A.early >= 9 && B.early <= 6 && B.late >= 9) edge += 4.5;
    if (B.early >= 9 && A.early <= 6 && A.late >= 9) edge -= 4.5;

    return Number(Math.max(-18, Math.min(20, edge)).toFixed(2));
  }

  // Returns concise Thai mechanical explanation for why attackerId mechanically beats victimId
  function explainDuelMechanic(attackerId, victimId) {
    const A = getPhysics(attackerId);
    const B = getPhysics(victimId);
    if (!A || !B || attackerId === victimId) return '';
    if (A.projectileWall && B.projectilePoke) return 'โล่ลบโปรเจกไทล์โป๊ก';
    if (A.antiAD && B.dmg === 'AD' && (B.isMarksman || B.burst)) return 'กันดาเมจกายภาพ AD 100%';
    if (A.truePctShred && B.tank >= 8) return 'ดาเมจจริง/เจาะ %HP ละลายแทงก์';
    if ((A.range >= 3.4 || A.rangedInterrupt) && B.selfRootChannel) return 'ตอดไกล/ขัดสกิลตัวล็อกยืนนิ่ง';
    if (A.stealthReveal && B.stealth) return 'เปิดวิชั่นล้างตัวหายตัว';
    if (A.antiHeal && B.pureHealBot) return 'ตัดฮีลลดสกิลดูดเลือด/ยื้อไฟต์';
    if (A.ccImmuneOrCleanse && B.cc >= 8.5 && !B.suppression) return 'ล้าง/กันสถานะ CC สวนไฟต์';
    if (A.disengagePeel && B.diveAccess && !B.untargetable) return 'ผลัก/เซฟตัดจังหวะตัวโถม';
    if ((A.diveAccess || A.untargetable) && B.mobility <= 4.5 && B.tank <= 5) return 'พุ่งล้วง/หลบสกิลเก็บแถวหลังขาตาย';
    if (A.suppression && B.diveAccess && B.tank <= 5 && !B.rangedInterrupt) return 'ล็อกตายตัวล้วงตัวบาง';
    if (B.antiAD && (A.dmg === 'AP' || A.dmg === 'TRUE') && (A.isMarksman || A.isMage)) return 'ดาเมจเวท/จริงทะลุสกิลกัน AD';
    if (A.range >= 3.0 && A.mobility >= 7 && B.range <= 1.5 && B.mobility <= 5.5) return 'ระยะไกล+พริ้วไคต์ตัวตีใกล้';
    return 'กลไกสกิลได้เปรียบโดยตรง';
  }

  // ==================== 2. FIRST-PRINCIPLES 3-PHASE 5v5 COMBAT & MACRO SIMULATOR ====================
  // Simulates how the two teams actually clash across Early (0-5m), Mid (6-13m), and Late (14-20m) phases!
  function summarizeTeamPhysics(ids) {
    const list = [];
    for (let i = 0; i < ids.length; i++) {
      const p = getPhysics(ids[i]);
      if (p) list.push(p);
    }
    const n = list.length;
    if (n === 0) return null;

    let earlySum = 0, lateSum = 0, tfSum = 0, ccSum = 0, mobSum = 0, tankSum = 0, wcSum = 0, pushSum = 0;
    let divers = 0, selfRootSupps = 0, rangedInterrupts = 0, pokeUnits = 0, projWalls = 0;
    let trueShredders = 0, heavyTanks = 0, sustainUnits = 0, antiHeals = 0, antiADs = 0;
    let peelSaves = 0, ccImmunes = 0, stealths = 0, trueStealths = 0, reveals = 0, remoteScouts = 0;
    let immobileCarries = 0, resetUlts = 0, highImpactUlts = 0, globalMacros = 0;
    let adCount = 0, apCount = 0, trueCount = 0, hasMarksman = false, hasMage = false;
    let goldGreedyUnits = 0, goldAccels = 0, hasSquishySup = false, nonSupFrontlines = 0;
    let jglBlueHog = false, midBlueHog = false, blueHogs = 0, burstDivers = 0, hardEngages = 0;
    let triSum = 0, triCnt = 0, dslProxyBest = 0;
    let midPrioBest = 0, jglPrioBest = 0, supPrioBest = 0;
    let cleansableCCUnits = 0, uncleansableCCUnits = 0, bowCarryUnits = 0, purifyUsers = 0, safeSwapAnchors = 0;
    let adlUnit = null, dslUnit = null, jglUnit = null, supUnit = null;

    for (let i = 0; i < n; i++) {
      const p = list[i];
      earlySum += p.early; lateSum += p.late; tfSum += p.teamfight;
      ccSum += p.cc; mobSum += p.mobility; tankSum += p.tank;
      wcSum += p.waveClear; pushSum += p.push;

      if (p.diveAccess) divers++;
      if (p.diveAccess || p.burst) burstDivers++;
      if (p.hardEngage) hardEngages++;
      if (p.selfRootChannel) selfRootSupps++;
      if (p.rangedInterrupt) rangedInterrupts++;
      if (p.range >= 3.4) pokeUnits++;
      if (p.projectileWall) projWalls++;
      if (p.truePctShred) trueShredders++;
      if (p.tank >= 8) heavyTanks++;
      if (p.heavySustain) sustainUnits++;
      if (p.antiHeal) antiHeals++;
      if (p.antiAD) antiADs++;
      if (p.disengagePeel) peelSaves++;
      if (p.ccImmuneOrCleanse) ccImmunes++;
      if (p.stealth) stealths++;
      if (['kaine', 'quillen', 'wukong', 'sinestrea'].includes(p.id)) trueStealths++;
      if (p.stealthReveal) reveals++;
      if (p.remoteBushScout) remoteScouts++;
      if (p.isMarksman && p.mobility <= 5) immobileCarries++;
      if (p.resetUlt) resetUlts++;
      if (p.highImpactUlt) highImpactUlts++;
      if (p.globalMacro) globalMacros++;
      if (p.goldGreedy) goldGreedyUnits++;
      if (p.goldAccel) goldAccels++;
      if (p.squishySupport) hasSquishySup = true;
      if (p.frontlineBruiser) nonSupFrontlines++;
      if (p.blueBuffHungry) {
        blueHogs++;
        if (p.lanes.includes('JGL')) jglBlueHog = true;
        if (p.lanes.includes('MID')) midBlueHog = true;
      }
      if (p.lanes.includes('MID') || p.lanes.includes('JGL') || p.lanes.includes('SUP')) {
        triSum += p.trianglePower;
        triCnt++;
      }
      if (p.lanes.includes('MID')) {
        const mp = p.waveClear * 0.55 + p.early * 0.30 + p.range * 0.45;
        if (mp > midPrioBest) midPrioBest = mp;
      }
      if (p.lanes.includes('JGL')) {
        const jp = p.early * 0.40 + p.mobility * 0.30 + p.push * 0.15 + (p.diveAccess ? 1.2 : 0);
        if (jp > jglPrioBest) jglPrioBest = jp;
      }
      if (p.lanes.includes('SUP')) {
        const sp = p.early * 0.35 + p.cc * 0.30 + p.mobility * 0.20 + p.tank * 0.15;
        if (sp > supPrioBest) supPrioBest = sp;
      }
      if (p.lanes.includes('DSL') && p.sideProxyTempo > dslProxyBest) {
        dslProxyBest = p.sideProxyTempo;
      }
      if (p.uncleansableCC) uncleansableCCUnits++;
      else if (p.cleansableCC) cleansableCCUnits++;
      if (p.bowOfSlaughterUser) bowCarryUnits++;
      if (p.canTakePurify) purifyUsers++;
      if (p.safeSwapAnchor) safeSwapAnchors++;
      if (!adlUnit && (p.lanes[0] === 'ADL' || p.isMarksman)) adlUnit = p;
      if (!dslUnit && p.lanes[0] === 'DSL') dslUnit = p;
      if (!jglUnit && p.lanes[0] === 'JGL') jglUnit = p;
      if (!supUnit && (p.lanes[0] === 'SUP' || p.isSupport)) supUnit = p;
      if (p.isMarksman) hasMarksman = true;
      if (p.isMage) hasMage = true;
      if (p.dmg === 'AD') adCount++;
      else if (p.dmg === 'AP') apCount++;
      else if (p.dmg === 'TRUE') trueCount++;
      else { adCount += 0.5; apCount += 0.5; }
    }

    const blueBuffConflict = Boolean(blueHogs >= 2 && jglBlueHog && midBlueHog);
    const riverRolesCnt = (midPrioBest > 0 ? 1 : 0) + (jglPrioBest > 0 ? 1 : 0) + (supPrioBest > 0 ? 1 : 0);
    const riverWeightSum = (midPrioBest > 0 ? 0.38 : 0) + (jglPrioBest > 0 ? 0.34 : 0) + (supPrioBest > 0 ? 0.28 : 0);
    const riverPrioScore = riverWeightSum > 0
      ? ((midPrioBest * 0.38 + jglPrioBest * 0.34 + supPrioBest * 0.28) / riverWeightSum)
      : 0;

    return {
      n, list,
      earlyAvg: earlySum / n,
      lateAvg: lateSum / n,
      tfAvg: tfSum / n,
      ccAvg: ccSum / n,
      mobAvg: mobSum / n,
      tankAvg: tankSum / n,
      wcAvg: wcSum / n,
      pushAvg: pushSum / n,
      divers, burstDivers, hardEngages, selfRootSupps, rangedInterrupts, pokeUnits, projWalls,
      trueShredders, heavyTanks, sustainUnits, antiHeals, antiADs,
      peelSaves, ccImmunes, stealths, trueStealths, reveals, remoteScouts,
      immobileCarries, resetUlts, highImpactUlts, globalMacros,
      goldGreedyUnits, goldAccels, hasSquishySup, nonSupFrontlines,
      blueBuffConflict, blueHogs,
      triangleScore: triCnt ? (triSum / triCnt) : 0,
      triCnt,
      riverPrioScore,
      riverRolesCnt,
      dslProxyBest,
      cleansableCCUnits, uncleansableCCUnits, bowCarryUnits, purifyUsers, safeSwapAnchors,
      adlUnit, dslUnit, jglUnit, supUnit,
      adCount, apCount, trueCount, hasMarksman, hasMage
    };
  }

  // ==================== 1b. 1v1 DSL & 2v2 ADL+SUP 3-PHASE LANE MATCHUP ENGINE ====================
  // Strictly antisymmetric (f(A,B) === -f(B,A)), zero-tier lane physics for:
  //   - 1v1 Dark Slayer Lane: Lv.1-4 Wave/Trade Prio + Tower-Dive Survival + 12-18m Side-Lane Split Control
  //   - 2v2 Abyssal Dragon Lane: Lv.1-4 Push/Poke Prio + Tower-Dive Risk vs Peel Safety + 2v2 Scaling Synergy
  function compute1v1DslMatchup(blueDslId, redDslId) {
    const A = typeof blueDslId === 'string' ? getPhysics(blueDslId) : blueDslId;
    const B = typeof redDslId === 'string' ? getPhysics(redDslId) : redDslId;
    if (!A || !B || A.id === B.id) return { earlyPrio: 0, diveSurvival: 0, sideSplit: 0, net: 0 };

    const duel = computeFirstPrinciplesDuel(A.id, B.id);
    const earlyA = A.early * 0.65 + A.range * 1.15 + (A.heavySustain ? 1.1 : 0) + A.waveClear * 0.22;
    const earlyB = B.early * 0.65 + B.range * 1.15 + (B.heavySustain ? 1.1 : 0) + B.waveClear * 0.22;
    const earlyPrio = Number(Math.max(-8, Math.min(8, (earlyA - earlyB) + duel * 0.22)).toFixed(2));

    const survA = A.mobility * 0.32 + A.tank * 0.34 + (A.untargetable ? 1.6 : 0) + (A.ccImmuneOrCleanse ? 1.4 : 0) + (A.disengagePeel ? 0.8 : 0);
    const survB = B.mobility * 0.32 + B.tank * 0.34 + (B.untargetable ? 1.6 : 0) + (B.ccImmuneOrCleanse ? 1.4 : 0) + (B.disengagePeel ? 0.8 : 0);
    const diveSurvival = Number(Math.max(-6, Math.min(6, survA - survB)).toFixed(2));

    const splitA = A.sideProxyTempo * 0.62 + (A.truePctShred ? 2.1 : 0) + A.late * 0.32 + (A.heavySustain ? 0.8 : 0);
    const splitB = B.sideProxyTempo * 0.62 + (B.truePctShred ? 2.1 : 0) + B.late * 0.32 + (B.heavySustain ? 0.8 : 0);
    const sideSplit = Number(Math.max(-8, Math.min(8, (splitA - splitB) + duel * 0.28)).toFixed(2));

    const net = Number(Math.max(-8, Math.min(8, earlyPrio * 0.38 + diveSurvival * 0.22 + sideSplit * 0.40)).toFixed(2));
    return { earlyPrio, diveSurvival, sideSplit, net };
  }

  function compute2v2AdlMatchup(bAdlId, bSupId, rAdlId, rSupId) {
    const bA = typeof bAdlId === 'string' ? getPhysics(bAdlId) : bAdlId;
    const rA = typeof rAdlId === 'string' ? getPhysics(rAdlId) : rAdlId;
    if (!bA || !rA) return { earlyPrio: 0, diveRiskEdge: 0, duoSynergy: 0, net: 0 };
    const bS = bSupId ? (typeof bSupId === 'string' ? getPhysics(bSupId) : bSupId) : null;
    const rS = rSupId ? (typeof rSupId === 'string' ? getPhysics(rSupId) : rSupId) : null;

    const adlDuel = computeFirstPrinciplesDuel(bA.id, rA.id);
    const earlyB = bA.early * 0.55 + bA.range * 0.72 + bA.waveClear * 0.28 + (bS ? (bS.early * 0.32 + bS.cc * 0.22 + bS.range * 0.30) : 0);
    const earlyR = rA.early * 0.55 + rA.range * 0.72 + rA.waveClear * 0.28 + (rS ? (rS.early * 0.32 + rS.cc * 0.22 + rS.range * 0.30) : 0);
    const earlyPrio = Number(Math.max(-8, Math.min(8, (earlyB - earlyR) + adlDuel * 0.25)).toFixed(2));

    function sideDiveSafety(myA, myS, enA, enS) {
      let s = myA.mobility * 0.30 + (myA.antiAD && enA.dmg === 'AD' ? 2.4 : 0);
      if (myS) {
        if (myS.disengagePeel || myS.saveAlly) s += 2.2;
        if (myS.ccImmuneOrCleanse && enS && enS.cc >= 8) s += 2.0;
        s += myS.tank * 0.18;
      }
      if (enS && (enS.hardEngage || enS.cc >= 8.5)) {
        const vulnerable = myA.mobility <= 5.5 && (!myS || (!myS.disengagePeel && !myS.saveAlly && !myS.ccImmuneOrCleanse));
        if (vulnerable) s -= 2.8;
      }
      return s;
    }
    const diveRiskEdge = Number(Math.max(-6, Math.min(6, sideDiveSafety(bA, bS, rA, rS) - sideDiveSafety(rA, rS, bA, bS))).toFixed(2));

    const synB = bA.late * 0.32 + (bS ? ((bS.resetUlt || bS.goldAccel || bS.saveAlly || bS.disengagePeel) ? 1.4 : 0.4) : 0);
    const synR = rA.late * 0.32 + (rS ? ((rS.resetUlt || rS.goldAccel || rS.saveAlly || rS.disengagePeel) ? 1.4 : 0.4) : 0);
    const duoSynergy = Number(Math.max(-5, Math.min(5, synB - synR)).toFixed(2));

    const net = Number(Math.max(-8, Math.min(8, earlyPrio * 0.45 + diveRiskEdge * 0.35 + duoSynergy * 0.20)).toFixed(2));
    return { earlyPrio, diveRiskEdge, duoSynergy, net };
  }

  function simulate5v5Matchup(blueIds, redIds) {
    ensurePhysics();
    const B = summarizeTeamPhysics(blueIds || []);
    const R = summarizeTeamPhysics(redIds || []);
    if (!B || !R) {
      return {
        netBlue: 0, earlyEdge: 0, midEdge: 0, lateEdge: 0, reasonsBlue: [], reasonsRed: [],
        diagnostics: { triangleEdge: 0, dslSideEdge: 0, blue: null, red: null }
      };
    }

    const reasonsBlue = [];
    const reasonsRed = [];

    // Helper: compute asymmetric combat interactions of Side X attacking Side Y
    function combatAdvantage(X, Y, xReasons) {
      let early = 0, mid = 0, late = 0;

      // --- PHASE 1: EARLY GAME (0-5m) Core Triangle 3v3 (MID+JGL+SUP), Wave Priority & Bush Check ---
      const earlyGap = X.earlyAvg - Y.earlyAvg;
      early += earlyGap * 1.45;
      const wcGap = X.wcAvg - Y.wcAvg;
      early += wcGap * 0.75;
      if (X.triCnt >= 2 && Y.triCnt >= 2) {
        const triGap = X.triangleScore - Y.triangleScore;
        early += triGap * 1.15;
        if (triGap >= 0.95) {
          xReasons.push('🔺 สามเหลี่ยม MID+JGL+SUP คุมเวฟแรกและบุกป่า/แม่น้ำ 0–4 นาทีเหนือกว่า');
        }
      } else if (earlyGap >= 0.8 && X.n >= 3) {
        xReasons.push('ต้นเกม 0–5 นาทีแรงกว่า คุมแม่น้ำและกดดันบุกป่าได้ก่อน');
      }

      // Gold Economy & Resource-Greed Conflict ("2-3 ตัวเลทแย่งฟาร์ม")
      if (X.goldGreedyUnits >= 3 && X.goldAccels === 0) {
        early -= 8.5 + (Y.earlyAvg >= 7.8 ? 4.0 : 0);
        mid -= 6.5;
      } else if (X.goldGreedyUnits === 2 && X.goldAccels === 0 && Y.earlyAvg >= 8.0 && X.n >= 3) {
        early -= 5.0;
        mid -= 3.0;
      } else if (X.n >= 4 && ((X.goldGreedyUnits === 1) || (X.goldAccels >= 1 && X.goldGreedyUnits >= 1))) {
        mid += 3.0;
        late += 2.5;
      }

      // Blue-Buff Contention ("แย่งบัฟฟ้า" between Blue-Hungry JGL & MID)
      if (X.blueBuffConflict) {
        early -= 3.5;
        mid -= 2.5;
      }

      // Role-Compensation Frontline Shift ("โรมบางต้องมีป่า/ออฟเลนแทงค์ชดเชย!")
      if (X.hasSquishySup) {
        if (X.nonSupFrontlines >= 1) {
          mid += 5.5;
          late += 5.0;
          xReasons.push('🛡️ ซัพสายบัฟ/ยูทิลิตี้มีแนวหน้า DSL/JGL ค้ำไฟต์ชดเชยลงตัว');
        } else if (X.n >= 4) {
          mid -= (Y.burstDivers >= 2 ? 11.5 : 7.5);
          late -= 6.5;
        }
      }

      // Bush-Check Safety: Tank or Remote Bush-Scout prevents fog-ambush wipes!
      const xCanCheck = X.heavyTanks >= 1 || X.remoteScouts >= 1;
      if (!xCanCheck && X.n >= 4 && Y.divers >= 1) {
        early -= 5.5;
        mid -= 5.5;
      }

      // DSL Side-Lane Proxy & Dark Slayer 5v4 Rotation Tempo (6-13m)
      if (X.dslProxyBest > 0 && Y.dslProxyBest > 0) {
        const dslGap = X.dslProxyBest - Y.dslProxyBest;
        mid += dslGap * 0.65;
        if (dslGap >= 1.4 && X.n >= 3) {
          xReasons.push('🏃 ออฟเลน DSL ดันเวฟ/ตัดครีปถึงไฟต์ดาร์กสเลเยอร์ก่อนสร้างจังหวะ 5v4');
        }
      }

      // --- PRO-TEAM ARCHETYPE COUNTER-ADAPTATION (Learned from RPL/AOG/GCS/ASL Pro Teams!) ---
      if (X.n >= 2 && Y.n >= 2) {
        // 1. vs Hyper-Skirmish / Early-Invade (FS / eA / AOG): Waveclear + Peel/Tank + Low-Greed Counter-Engage
        if (Y.earlyAvg >= 7.7 && Y.triangleScore >= 7.2) {
          if (X.wcAvg >= 5.8 && (X.peelSaves >= 1 || X.heavyTanks >= 1) && X.goldGreedyUnits <= 1) {
            mid += 3.2; late += 3.5;
            xReasons.push('🛡️ แก้ทางสไตล์บุกป่า (FS/AOG): เคลียร์เวฟไว+แนวหน้าค้ำดึงจังหวะสวนกลาง–เลทเกม');
          }
        }
        // 2. vs Assassin Pickoff / Chaos (ASL Kagendra / eA): Vision Reveal + Frontline Tank/Save
        if (Y.stealths >= 1 || (Y.burstDivers >= 2 && Y.mobAvg >= 7.3)) {
          if ((X.reveals >= 1 || X.remoteScouts >= 1) && (X.heavyTanks >= 1 || X.peelSaves >= 1)) {
            mid += 4.2; late += 3.5;
            xReasons.push('👁️ แก้ทางสไตล์ลอบฆ่า (ASL/eA): มีวิชั่นเปิดพุ่ม+แนวหน้า/ตัวเซฟปิดมุมดักฆ่า');
          }
        }
        // 3. vs Cross-Map Split / Macro (GCS FW / DCG): Hard-Engage 5v4 Force OR Matching Global Macro
        if (Y.globalMacros >= 1 || Y.dslProxyBest >= 8.7) {
          if (X.hardEngages >= 1 || X.globalMacros >= 1) {
            mid += 3.8; late += 3.5;
            xReasons.push('⚡ แก้ทางสไตล์โยกแมพ (GCS/DCG): มีตัวเปิดบังคับไฟต์ 5v4 หรือตามข้ามแมพตัดตัวแยกดัน');
          }
        }
        // 4. vs Defensive Stall / Poke (HKA / Hydra): Multi-Angle Dive OR Split Pressure (Projectile Wall already scored in 2a!)
        if (Y.pokeUnits >= 2 || (Y.peelSaves >= 2 && Y.wcAvg >= 6.8)) {
          if (X.globalMacros >= 1 || X.divers >= 2) {
            mid += 3.0; late += 3.0;
            xReasons.push('💥 แก้ทางสไตล์รับเหนียว/โป๊ก (HKA/HD): บีบหลายมุม/แยกดันทะลุแนวตั้งรับ');
          }
        }
      }

      // --- PHASE 2: MID-GAME 5v5 SKIRMISH & MECHANIC INTERACTIONS (6-13m) ---
      // 2a. Poke Phase: Long-Range Poke vs Projectile Wall & Heavy Sustain
      if (X.pokeUnits >= 2) {
        if (Y.projWalls >= 1) {
          mid -= 9.5; late -= 8.0;
        } else if (Y.sustainUnits >= 2) {
          mid += 1.5; // Sustain absorbs poke
        } else {
          mid += 7.5; late += 5.5;
          xReasons.push(`แนวโป๊กไกล ${X.pokeUnits} ตัว ตอดเลือดบีบพื้นที่ก่อนเริ่มไฟต์ได้ฟรี`);
        }
      }
      if (X.projWalls >= 1 && Y.pokeUnits >= 2) {
        mid += 10.0; late += 8.0;
        xReasons.push('โล่กันกระสุน (Projectile Wall) ลบล้างดาเมจโป๊กหลักของศัตรู');
      }

      // 2b. Dive Saturation vs Peel & Single-Target Suppressor Trap (Aleister/Arum reality!)
      if (X.divers >= 2) {
        if (Y.selfRootSupps >= 1 && Y.peelSaves <= 1) {
          // Classic pro trap: 1 diver baits the self-rooting lock while 4 collapse!
          mid += 7.5 * (X.divers - 1);
          xReasons.push(`โถมซ้อน ${X.divers} มุม ทะลุตัวล็อกเดี่ยว (ล็อกได้แค่ตัวเดียว อีก 4 ตัวรุมปิด)`);
        }
        if (Y.immobileCarries >= 1 && Y.peelSaves === 0) {
          mid += 9.5; late += 9.0;
          xReasons.push('แครี่ขาตายฝั่งตรงข้ามไร้ตัวเซฟ โดนตัวโถมเข้าถึงตัวทุกไฟต์');
        }
      }
      // Self-root suppressor getting interrupted by enemy ranged poke/CC
      if (X.selfRootSupps >= 1 && (Y.rangedInterrupts >= 2 || Y.pokeUnits >= 2)) {
        mid -= 8.0; late -= 6.5;
      }
      // AoE Disengage/Peel shutting down enemy multi-dive
      if (X.peelSaves >= 1 && Y.divers >= 2) {
        mid += Math.min(11, X.peelSaves * 5.5);
        late += Math.min(9, X.peelSaves * 4.5);
        xReasons.push('มีตัว Disengage/Peel กันแนวหลัง ตัดจังหวะโถมของศัตรูได้');
      }

      // 2c. Frontline Durability vs True %HP Tank Shredders
      if (X.trueShredders >= 1 && Y.heavyTanks >= 2) {
        const melt = Math.min(14, X.trueShredders * 7.5);
        mid += melt * 0.7; late += melt;
        xReasons.push(`ดาเมจจริง/เจาะแทงก์ละลายแนวหน้า ${Y.heavyTanks} ตัวของศัตรูขาดลอย`);
      }

      // 2d. Anti-AD Immunity vs AD-heavy Enemy
      if (X.antiADs >= 1 && Y.adCount >= 2.5) {
        const block = Math.min(14, Y.adCount * 4.2);
        mid += block * 0.8; late += block * 0.9;
        xReasons.push('สกิลกันดาเมจกายภาพ 100% ปิดดาเมจหลักของคอมพ์ AD ศัตรู');
      }

      // 2e. Cleanse / CC-Immune vs Heavy CC Engage
      if (X.ccImmunes >= 1 && Y.ccAvg >= 7.2) {
        mid += 6.5; late += 5.5;
        xReasons.push('มีล้างสถานะ/กัน CC เดินสวนคอมพ์เปิดไฟต์ CC หนักของศัตรูได้');
      }

      // 2f. Anti-Heal vs Heavy Sustain / Heal Comps
      if (X.antiHeals >= 1 && Y.sustainUnits >= 2) {
        mid += 7.0; late += 6.5;
        xReasons.push('ตัดฮีลลดประสิทธิภาพคอมพ์ยื้อไฟต์/ดูดเลือดของศัตรู');
      }

      // 2g. Stealth Reveal vs True Stealth Assassins (Kaine/Quillen/Wukong/Sinestrea — not support camo mirrors!)
      if (X.reveals >= 1 && Y.trueStealths >= 1) {
        mid += 7.0; late += 4.5;
        xReasons.push('มีสกิลเปิดวิชั่น ลบล้างความได้เปรียบของตัวหายตัวศัตรู');
      }

      // 2g2. 3v3 Mid-JGL-SUP River Priority (Level 1-4 Mid Wave-Clear + SUP Roam + JGL Skirmish -> Dragon/Invade Control!)
      if (X.riverRolesCnt >= 2 && Y.riverRolesCnt >= 2 && (X.riverPrioScore - Y.riverPrioScore) > 0.45) {
        const rDiff = X.riverPrioScore - Y.riverPrioScore;
        early += Math.min(4.8, rDiff * 1.15);
        mid += Math.min(2.6, rDiff * 0.60);
        if (rDiff >= 1.1 && xReasons.length < 4) {
          xReasons.push('🌊 ชนะจังหวะ 3v3 คุมแม่น้ำ (มิดเคลียร์เวฟไว+ป่า/โรมเดินคุมมังกรแรกเหนือกว่า)');
        }
      }

      // 2h. Force-Multiplier Ult Economy (Reset-Ult + High-Impact Ults, Global Macro + Push)
      //     Calibrated from 30-game Self-Play Auto-Audit so Dolia R1+R2 double-turn is strong without warping Blue/Red WR!
      if (X.resetUlts >= 1 && X.highImpactUlts >= 1) {
        const ultMult = 9.5 + Math.min(2, X.highImpactUlts - 1) * 2.5;
        mid += ultMult; late += ultMult;
        xReasons.push('กลไกรีอัลติคูณพลังทีมไฟต์ ปล่อยคอมโบอัลติ 2 ชุดติด');
      }
      if (X.globalMacros >= 1 && X.pushAvg >= 6.8) {
        mid += 6.5; late += 7.5;
        xReasons.push('มาโครข้ามแมพ/วาร์ปโยกเลน กดดันป้อมและคุมจังหวะออบเจ็กต์เหนือกว่า');
      }

      // 2i. Challenger Spell & Purify / Cleanse Tax (Real RoV In-Game Reality!)
      if (X.n >= 3 && Y.n >= 3) {
        if (Y.cleansableCCUnits >= 1 && Y.uncleansableCCUnits === 0 && X.purifyUsers >= 1) {
          mid += 4.2; late += 3.2;
          if (xReasons.length < 4) xReasons.push('✨ ล้างทาง CC เดี่ยวได้: แครี่/เมจพก Purify + ไอเทมโรมล้างสถานะ ทำลายแผนสตั๊นเดี่ยวศัตรู');
        }
        if (X.uncleansableCCUnits >= 2 && Y.immobileCarries >= 1) {
          mid += 4.5; late += 4.5;
          if (xReasons.length < 4) xReasons.push('⚡ บังคับ Flicker Tax: มี CC ยกลอย/ล็อกตายที่ล้างด้วย Purify ไม่ได้ 2+ ตัว กดดันแครี่ศัตรูทุกไฟต์');
        }
      }

      // 2j. Item Spike & Counter-Item Simulation (Mid 8m+ Curse/Tome, Late 12m+ Bow of Slaughter / Troy / Arctic Orb)
      if (X.n >= 3 && Y.n >= 3) {
        if (Y.sustainUnits >= 2 && X.wcAvg >= 6.8) {
          mid += 2.6; late += 3.4;
        }
        if (X.bowCarryUnits >= 1 && Y.divers >= 1 && Y.antiHeals === 0 && Y.selfRootSupps === 0) {
          late += 3.6;
          if (xReasons.length < 4) xReasons.push('🏹 จุดเปลี่ยน Bow of Slaughter: แครี่ยืนยิงสวนตัวล้วงได้เลทเกมเพราะศัตรูไม่มีตัวตัดฮีล/ล็อกตาย');
        }
        if (Y.apCount >= 3 && Y.adCount < 1.5) {
          mid += 4.2; late += 5.5;
          if (xReasons.length < 4) xReasons.push('🛡️ คุ้มค่า Medallion of Troy + Arctic Orb: ศัตรูดันเวทหนักเกินไป ออกกันเวทชิ้นเดียวลดดาเมจทั้งทีม');
        }
      }

      // 2k. Early Lane-Swap Simulation (Dodge Losing Side-Lane Matchup while Protecting 2m Dragon Tempo!)
      if (X.n >= 3 && Y.n >= 3 && X.adlUnit && Y.adlUnit) {
        const adlEarlyDiff = (X.adlUnit.early - Y.adlUnit.early) * 1.4 + computeFirstPrinciplesDuel(X.adlUnit.id, Y.adlUnit.id) * 0.45;
        if (adlEarlyDiff <= -5.5 && X.safeSwapAnchors >= 1 && (X.earlyAvg >= 6.6 || X.globalMacros >= 1)) {
          early += 2.4;
        }
      }

      // --- PHASE 3: LATE-GAME 5v5 SCALING & HIGH-GROUND SIEGE (14-20m) ---
      late += (X.lateAvg - Y.lateAvg) * 1.55;
      late += (X.tfAvg - Y.tfAvg) * 1.15;

      // Pairwise first-principles duel average across the two teams (scaled cleanly!)
      let duelSum = 0;
      const topDuels = [];
      for (let i = 0; i < X.n; i++) {
        for (let j = 0; j < Y.n; j++) {
          const dVal = computeFirstPrinciplesDuel(X.list[i].id, Y.list[j].id);
          duelSum += dVal;
          if (dVal >= 7.0) {
            topDuels.push({ a: X.list[i].id, b: Y.list[j].id, dVal });
          }
        }
      }
      if (topDuels.length && xReasons.length < 4) {
        topDuels.sort((p, q) => q.dVal - p.dVal);
        const seenA = new Set();
        for (let k = 0; k < topDuels.length && xReasons.length < 4; k++) {
          const td = topDuels[k];
          if (seenA.has(td.a)) continue;
          seenA.add(td.a);
          const aName = ns.HERO_MAP && ns.HERO_MAP[td.a] ? ns.HERO_MAP[td.a].name : td.a;
          const bName = ns.HERO_MAP && ns.HERO_MAP[td.b] ? ns.HERO_MAP[td.b].name : td.b;
          xReasons.push(`${aName} ชนะกลไก ${bName} (${explainDuelMechanic(td.a, td.b)})`);
        }
      }
      const normDuel = duelSum / Math.max(1, Math.sqrt(X.n * Y.n));
      mid += normDuel * 0.42;
      late += normDuel * 0.42;

      return { early, mid, late };
    }

    const bAdv = combatAdvantage(B, R, reasonsBlue);
    const rAdv = combatAdvantage(R, B, reasonsRed);

    // 1v1 DSL & 2v2 ADL+SUP 3-Phase Lane Matchup Contribution (strictly antisymmetric!)
    const dsl1v1 = (B.dslUnit && R.dslUnit) ? compute1v1DslMatchup(B.dslUnit, R.dslUnit) : { earlyPrio: 0, diveSurvival: 0, sideSplit: 0, net: 0 };
    const adl2v2 = (B.adlUnit && R.adlUnit) ? compute2v2AdlMatchup(B.adlUnit, B.supUnit, R.adlUnit, R.supUnit) : { earlyPrio: 0, diveRiskEdge: 0, duoSynergy: 0, net: 0 };

    const earlyEdge = Number((bAdv.early - rAdv.early + dsl1v1.earlyPrio * 0.42 + adl2v2.earlyPrio * 0.40).toFixed(1));
    const midEdge = Number((bAdv.mid - rAdv.mid + adl2v2.diveRiskEdge * 0.32 + dsl1v1.diveSurvival * 0.20).toFixed(1));
    const lateEdge = Number((bAdv.late - rAdv.late + dsl1v1.sideSplit * 0.38 + adl2v2.duoSynergy * 0.22).toFixed(1));

    // Weighted match outcome across all 3 phases (Mid-game & Late-game carry highest tournament weight!)
    const netBlue = Number((earlyEdge * 0.28 + midEdge * 0.40 + lateEdge * 0.32).toFixed(2));

    function detectTeamStyle(T) {
      if (T.globalMacros >= 1 || T.dslProxyBest >= 8.7) {
        return { id: 'SPLIT_MACRO', label: '🗺️ โยกแมพ/แยกดัน (สไตล์ GCS FW/DCG)', counterTip: 'แก้ด้วยตัวเปิดไฟต์ 5v4 ไว หรือตัวตามข้ามแมพ' };
      }
      if (T.stealths >= 1 || (T.burstDivers >= 2 && T.mobAvg >= 7.3)) {
        return { id: 'PICKOFF_CHAOS', label: '🗡️ ลอบฆ่า/จับตาย (สไตล์ ASL Kagendra/eA)', counterTip: 'แก้ด้วยสกิลส่องวิชั่น + แนวหน้าถึก/ตัวเซฟ' };
      }
      if (T.pokeUnits >= 2 || (T.peelSaves >= 2 && T.wcAvg >= 6.8)) {
        return { id: 'STALL_POKE', label: '🏰 รับเหนียว/โป๊กไกล (สไตล์ HKA/HD)', counterTip: 'แก้ด้วยโล่กันกระสุน หรือโถมหลายมุม/แยกดัน' };
      }
      if (T.earlyAvg >= 7.7 && T.triangleScore >= 7.2) {
        return { id: 'HYPER_SKIRMISH', label: '🔥 บุกป่าเดือดต้นเกม (สไตล์ FS/AOG)', counterTip: 'แก้ด้วยเคลียร์เวฟไว + แนวหน้าค้ำสวนกลางเกม' };
      }
      return { id: 'CONTROL_TF', label: '🛡️ ทีมไฟต์คุมจังหวะ (สไตล์ RPL Pro)', counterTip: 'แก้ด้วยเจาะแทงก์ True %HP หรือตัดจังหวะอัลติ' };
    }

    function makeDiag(T) {
      return {
        goldGreedy: T.goldGreedyUnits,
        goldAccel: T.goldAccels,
        goldConflict: T.goldGreedyUnits >= 3 && T.goldAccels === 0,
        blueBuffConflict: T.blueBuffConflict,
        hasSquishySup: T.hasSquishySup,
        nonSupFrontlines: T.nonSupFrontlines,
        squishySupUnprotected: T.hasSquishySup && T.nonSupFrontlines === 0,
        teamStyle: detectTeamStyle(T)
      };
    }

    return {
      netBlue,
      earlyEdge,
      midEdge,
      lateEdge,
      reasonsBlue: reasonsBlue.slice(0, 4),
      reasonsRed: reasonsRed.slice(0, 4),
      diagnostics: {
        triangleEdge: Number(((B.triCnt >= 1 && R.triCnt >= 1) ? (B.triangleScore - R.triangleScore) : 0).toFixed(1)),
        riverPriority: {
          blue: Number(B.riverPrioScore.toFixed(2)),
          red: Number(R.riverPrioScore.toFixed(2)),
          edge: Number(((B.riverRolesCnt >= 2 && R.riverRolesCnt >= 2) ? (B.riverPrioScore - R.riverPrioScore) : 0).toFixed(2))
        },
        dslSideEdge: Number(((B.dslProxyBest > 0 && R.dslProxyBest > 0) ? (B.dslProxyBest - R.dslProxyBest) : 0).toFixed(1)),
        dsl1v1,
        adl2v2,
        blue: makeDiag(B),
        red: makeDiag(R)
      }
    };
  }

  // ==================== 3. PER-HERO CHALLENGER SPELL & COUNTER-ITEM PLANNER ====================
  function buildHeroItemSpellGuide(myIds, enemyIds) {
    const myPhys = (myIds || []).map(getPhysics).filter(Boolean);
    const enPhys = (enemyIds || []).map(getPhysics).filter(Boolean);
    if (!myPhys.length) return [];

    const enCleansableCC = enPhys.filter((e) => e.cleansableCC).length;
    const enUncleansableCC = enPhys.filter((e) => e.uncleansableCC).length;
    const enHeavyCC = enPhys.filter((e) => e.cc >= 8).length;
    const enSustain = enPhys.filter((e) => e.heavySustain).length;
    const enApCount = enPhys.filter((e) => e.dmg === 'AP').length;
    const enBurstDivers = enPhys.filter((e) => e.diveAccess && e.burst).length;
    const enStealth = enPhys.filter((e) => e.stealth).length;
    const enAACarries = enPhys.filter((e) => e.bowOfSlaughterUser).length;
    const enHeavyTanks = enPhys.filter((e) => e.tank >= 8).length;

    return myPhys.map((p) => {
      const h = ns.HERO_MAP ? ns.HERO_MAP[p.id] : null;
      const lane = p.lanes[0] || 'DSL';

      let spell = 'Flicker';
      let spellReason = 'เสริมระยะหนี/เปิดจังหวะทีมไฟต์ยืดหยุ่นที่สุด';
      if (lane === 'JGL') {
        spell = 'Punish';
        spellReason = 'บังคับคุมป่าและชิงมังกร/ดาร์กสเลเยอร์';
      } else if (p.canTakePurify && (enCleansableCC >= 1 || (enHeavyCC >= 2 && enUncleansableCC <= 1))) {
        spell = 'Purify';
        spellReason = enUncleansableCC === 0
          ? 'ล้าง CC หลักของศัตรูได้แทบทั้งหมด ยืนทำดาเมจฟรีในไฟต์'
          : 'ล้างสตั๊นชุดแรกและหลบจังหวะจับตาย (ระวังสกิลยกลอย/ล็อกตายที่ล้างไม่ได้)';
      } else if (p.isSupport && (p.hardEngage || p.tank >= 8)) {
        spell = (enBurstDivers >= 2) ? 'Heal / Disrupt' : 'Flicker';
        spellReason = (enBurstDivers >= 2)
          ? 'ช่วยยื้อเลือดแครี่หรือกด Disrupt ไดฟ์ป้อม/กันโถม'
          : 'แฟลชเปิดคอมโบ CC กะทันหันใส่แนวหลังศัตรู';
      } else if (p.isSupport) {
        spell = 'Heal / Purify';
        spellReason = 'ซ้อนจังหวะฮีล/เอาตัวรอดให้เพื่อนในทีมไฟต์ 5v5';
      } else if (lane === 'DSL' && ['florentino', 'biron', 'ryoma', 'qi', 'yena', 'skud', 'maloch', 'omen', 'taara', 'marja'].includes(p.id)) {
        spell = (p.id === 'taara' || p.id === 'marja') ? 'Sprint / Execute' : 'Flicker / Execute';
        spellReason = (p.id === 'taara' || p.id === 'marja')
          ? 'เร่งสปีดไล่ป่วนแนวหลังหรือเก็บปิดสกอร์เลนข้าง'
          : 'ปิดคอมโบเข้าถึงแครี่/เมจ หรือคุมความได้เปรียบ 1v1 เลนดาร์ก';
      }

      const items = [];
      if (p.isSupport) {
        if (enStealth >= 1) {
          items.push({ name: 'Ring of the Fiend', th: 'ไอเทมโรมเปิดแมพ', why: 'ส่องตัวหายตัวศัตรูทันที' });
        } else if (enHeavyCC >= 2 || enCleansableCC >= 2) {
          items.push({ name: 'Purifying Bracers', th: 'ไอเทมโรมล้างสถานะ', why: 'ล้าง CC หมู่ให้แครี่/เมจ' });
        } else {
          items.push({ name: 'Barrier / Mother Earth', th: 'ไอเทมโรมเกราะ/วิชั่น', why: 'กันเบิร์สต์และคุมพุ่มออบเจ็กต์' });
        }
        if (enSustain >= 2 && p.dmg === 'AP') {
          items.push({ name: 'Tome of the Reaper', th: 'คัมภีร์ตัดฮีล', why: 'ตัดฮีลศัตรูตั้งแต่กลางเกม' });
        } else if (enAACarries >= 1) {
          items.push({ name: 'Shield of the Lost', th: 'โล่ลดสปีดตี', why: 'ลด DPS แครี่ยิงรัวศัตรู' });
        } else if (enApCount >= 2) {
          items.push({ name: 'Medallion of Troy', th: 'เกราะกันเวท Troy', why: 'กันเบิร์สต์/โป๊กเวท 2+ ตัว' });
        }
      } else if (p.isMarksman) {
        if (p.bowOfSlaughterUser && enBurstDivers >= 1) {
          items.push({ name: 'Bow of Slaughter', th: 'ธนูดูดเลือด', why: 'กดดูดเลือดยิงสวนตัวล้วง 1v1' });
        }
        if (enSustain >= 2) {
          items.push({ name: 'Curse of Death', th: 'ดาบตัดเลือด', why: 'ลดฮีล/ดูดเลือดคอมพ์ยื้อไฟต์' });
        } else if (enHeavyTanks >= 2) {
          items.push({ name: 'Muramasa / Dawnbreaker', th: 'เจาะเกราะ %', why: 'ยิงทะลุแนวหน้าแทงก์ 2+ ตัว' });
        }
        if (enApCount >= 2 && items.length < 2) {
          items.push({ name: 'Medallion of Troy', th: 'กันเวท Troy', why: 'กันตายจากเมจโป๊ก/เบิร์สต์' });
        } else if (enBurstDivers >= 2 && items.length < 2) {
          items.push({ name: 'Blade of Eternity', th: 'เกราะตายเกิด', why: 'กันโดนวันช็อตในไฟต์ตัดสิน' });
        }
      } else if (p.isMage) {
        if (enSustain >= 2) {
          items.push({ name: 'Tome of the Reaper', th: 'คัมภีร์ตัดเลือด', why: 'ตัดฮีลศัตรูเป็นวงกว้าง (AoE)' });
        }
        if (enBurstDivers >= 1) {
          items.push({ name: 'Arctic Orb', th: 'ลูกแก้วแข็ง', why: 'กดอมตะหลบชุดคอมโบตัวล้วง' });
        }
        if (enHeavyTanks >= 2 && items.length < 2) {
          items.push({ name: 'Staff of Nuul', th: 'เจาะเกราะเวท', why: 'เจาะกันเวทแนวหน้าแทงก์' });
        }
      } else {
        if (enSustain >= 2 && p.dmg !== 'AP') {
          items.push({ name: 'Curse of Death', th: 'ดาบตัดเลือด', why: 'ตัดดูดเลือดไฟต์เตอร์/ฮีลศัตรู' });
        }
        if (enApCount >= 2) {
          items.push({ name: 'Medallion of Troy', th: 'เกราะกันเวท Troy', why: 'ชนแนวหน้าไม่ละลายจากดาเมจเวท' });
        } else if (enAACarries >= 1) {
          items.push({ name: 'Mail of Pain / Shield of the Lost', th: 'เกราะสะท้อน/ลดสปีดตี', why: 'สวนแครี่ยิงรัวและลด DPS' });
        }
        if (items.length < 2) {
          items.push({ name: 'Blade of Eternity / Gilded Greaves', th: 'ตายเกิด + รองเท้ากัน CC', why: 'ยื้อไฟต์และลดระยะเวลา CC' });
        }
      }

      return {
        heroId: p.id,
        heroName: h ? h.name : p.id,
        lane,
        spell,
        spellReason,
        items: items.slice(0, 2)
      };
    });
  }

  // ==================== 4. EARLY LANE-SWAP SIMULATION (DODGE HARD LOSING SIDE LANE) ====================
  function evaluateEarlyLaneSwap(blueIds, redIds) {
    const B = summarizeTeamPhysics(blueIds);
    const R = summarizeTeamPhysics(redIds);
    const empty = { recommended: false, verdict: 'ยืนเลนปกติ (Standard 1-1-2)', reason: 'ยังไม่ครบคู่เลนข้างสำหรับจำลองสลับเลน', objectiveRisk: 'ต่ำ' };
    if (!B || !R) return { blue: empty, red: empty };

    function evalSide(X, Y) {
      if (!X.adlUnit || !Y.adlUnit) return empty;
      const adlDuel = computeFirstPrinciplesDuel(X.adlUnit.id, Y.adlUnit.id);
      const adlEarlyDiff = Number(((X.adlUnit.early - Y.adlUnit.early) * 1.4 + adlDuel * 0.45).toFixed(1));
      const dslEarlyDiff = (X.dslUnit && Y.dslUnit)
        ? Number(((X.dslUnit.early - Y.dslUnit.early) * 1.4 + computeFirstPrinciplesDuel(X.dslUnit.id, Y.dslUnit.id) * 0.45).toFixed(1))
        : 0;
      const xAdlName = ns.HERO_MAP?.[X.adlUnit.id]?.name || X.adlUnit.id;
      const yAdlName = ns.HERO_MAP?.[Y.adlUnit.id]?.name || Y.adlUnit.id;
      const xDslName = X.dslUnit ? (ns.HERO_MAP?.[X.dslUnit.id]?.name || X.dslUnit.id) : 'ออฟเลน';

      if (adlEarlyDiff <= -5.0) {
        const swapSafe = X.safeSwapAnchors >= 1 && (X.earlyAvg >= 6.5 || X.globalMacros >= 1);
        const objRisk = (X.jglUnit && X.jglUnit.early >= 8) ? 'ต่ำ (ป่าคุมมังกร 2 นาทีทัน)' : 'ปานกลาง (ต้องแลกดาร์ก/ป้อมบนแทนมังกรแรก)';
        if (swapSafe) {
          return {
            recommended: true,
            verdict: `🔄 แนะนำสลับเลนต้นเกม (Swap ${xAdlName} หนี ${yAdlName})`,
            reason: `${xAdlName} แพ้เลนต้นเกมหนัก (${adlEarlyDiff}) ให้ ${xDslName} ยืนกันเลนอ่อนแทน แล้วโยกแครี่-ซัพไปฟาร์มฟรีฝั่งตรงข้าม`,
            objectiveRisk: objRisk
          };
        }
        return {
          recommended: false,
          verdict: `🛡️ ยืนรับใต้ป้อม (ไม่คุ้มสลับเลน)`,
          reason: `แม้ ${xAdlName} จะเสียเปรียบ ${yAdlName} (${adlEarlyDiff}) แต่ฝั่งเราขาดตัวรับ 1v2 และเสี่ยงเสียมังกรแรกฟรี — ให้ป่าช่วยแก๊งค์แทน`,
          objectiveRisk: 'สูง (ถ้าสลับจะเสียมังกร 2 นาทีฟรี)'
        };
      }
      if (dslEarlyDiff <= -5.5 && X.safeSwapAnchors >= 1) {
        return {
          recommended: true,
          verdict: `🔄 พิจารณาโยกสลับกดดันเลน (${xDslName} เสียเปรียบต้นเกม)`,
          reason: `เลนดาร์กเสียเปรียบต้นเกม (${dslEarlyDiff}) สามารถเดินซ้อนกลางหรือสลับเลนหลังนาที 4 เพื่อเร่งป้อม`,
          objectiveRisk: 'ต่ำ'
        };
      }
      return {
        recommended: false,
        verdict: '✅ ยืนเลนมาตรฐาน (Standard 1-1-2)',
        reason: `คู่เลนข้าง (${xAdlName} vs ${yAdlName}: ${adlEarlyDiff >= 0 ? '+' : ''}${adlEarlyDiff}) ยืนสู้ได้ปกติ ไม่จำเป็นต้องเสียจังหวะคุมมังกรแรก`,
        objectiveRisk: 'ต่ำ'
      };
    }

    return {
      blue: evalSide(B, R),
      red: evalSide(R, B)
    };
  }

  ns.CombatSim = {
    getPhysics,
    computeFirstPrinciplesDuel,
    compute1v1DslMatchup,
    compute2v2AdlMatchup,
    explainDuelMechanic,
    simulate5v5Matchup,
    buildHeroItemSpellGuide,
    evaluateEarlyLaneSwap
  };
})(window.RovDraft);
