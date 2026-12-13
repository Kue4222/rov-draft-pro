// RoV Draft Pro — Self-Play Tournament Arena & AI Auto-Audit Engine
// Runs automated multi-game / Bo5 Global BP AI vs AI tournaments across all 12 Pro Styles
// and generates a forensic Auto-Audit exposing over-biased heroes, untouched pro meta,
// Blue vs Red balance, per-style cohesion, and any broken-comp blind spots!

window.RovDraft = window.RovDraft || {};

(function (ns) {
  const STYLE_POOL = [
    'RPL', 'FS_SKIRMISH', 'BAC_TF', 'AOG', 'GCS', 'HKA_COUNTER',
    'ASL', 'TEAMFIGHT', 'MACRO', 'POKE', 'DIVE'
  ];

  let stopFlag = false;
  let running = false;
  let lastReport = null;

  function stopArena() {
    stopFlag = true;
  }

  function isRunning() {
    return running;
  }

  function getLastReport() {
    return lastReport;
  }

  function auditTeamDraft(ids, enIds, uiLanes, simDiag, globalPoolUsedSize = 0) {
    const SF = ns.Stockfish;
    const CS = ns.CombatSim;
    const PS = ns.ProStats;
    const hs = ids.map((id) => ns.HERO_MAP[id]).filter(Boolean);
    const enHs = enIds.map((id) => ns.HERO_MAP[id]).filter(Boolean);
    const cov = SF.solveOptimalLanes(hs);
    const coh = SF.evaluateGamePlanCohesion(hs, enHs);
    const comp = ns.AIAdvisor.analyzeTeam(ids, enIds);

    const issues = [];
    if (cov.duplicates > 0 || cov.missing.length > 0) issues.push(`เลนทับซ้อน (${cov.duplicates})`);
    if (comp.damageSplit.ad < 18) issues.push(`ขาด AD (${comp.damageSplit.ad}%)`);
    if (comp.damageSplit.ap < 15) issues.push(`ขาด AP (${comp.damageSplit.ap}%)`);
    if (!hs.some((h) => h.roles.includes('Marksman'))) issues.push('ไม่มี Marksman');
    if (!hs.some((h) => h.roles.includes('Mage') || h.dmg === 'AP')) issues.push('ไม่มี Mage/AP');
    const hasFront = hs.some((h) => h.stats.tank >= 7.5 || Boolean(ns.HeroKits.getKit(h.id).combat.engage));
    if (!hasFront) issues.push('ไม่มีแนวหน้า/ตัวเปิดไฟต์');
    if (simDiag && simDiag.goldConflict) issues.push('แย่งฟาร์ม (3+ Greedy)');
    if (simDiag && simDiag.squishySupUnprotected) issues.push('ซัพบางขาดแนวหน้าค้ำ');
    if (coh.cohesionPct < 58) issues.push(`Cohesion ต่ำ (${coh.cohesionPct}%)`);

    const offMetaLeaks = globalPoolUsedSize >= 15
      ? [] // Late-series Global BP (Games 4-5) legitimately unlocks deep pocket picks!
      : ids.filter((id) => {
          const pres = PS && PS.getBaselineStats ? (PS.getBaselineStats(id).presence || 0) : 0;
          if (pres >= 1.5) return false;
          const maxDuel = Math.max(0, ...enIds.map((eid) => CS ? CS.computeFirstPrinciplesDuel(id, eid) : 0));
          return maxDuel < 8.5;
        });
    if (offMetaLeaks.length) issues.push(`หลุดนอกเมต้า (${offMetaLeaks.join(',')})`);

    const laneHallucinations = ids.filter((id, idx) => uiLanes[idx] && !ns.HERO_MAP[id].lanes.includes(uiLanes[idx]));
    if (laneHallucinations.length) issues.push(`เลนผิดตำแหน่ง (${laneHallucinations.join(',')})`);

    return {
      ok: issues.length === 0,
      issues,
      offMetaLeaks,
      cohesionPct: coh.cohesionPct,
      ad: comp.damageSplit.ad,
      ap: comp.damageSplit.ap,
      lineup: ids.map((id, idx) => `${id}:${uiLanes[idx] || '?'}`)
    };
  }

  async function runSelfPlayTournament(options = {}) {
    if (running) return null;
    running = true;
    stopFlag = false;

    const totalGames = Math.max(2, Math.min(80, Number(options.games) || 12));
    const useGlobalBP = Boolean(options.globalBP);
    const maxDepth = Number(options.maxDepth) || 3;
    const abBudgetMs = Number(options.abBudgetMs) || 180;
    const mctsBudgetMs = Number(options.mctsBudgetMs) || 80;
    const useWorker = options.useWorker === true;
    const onProgress = typeof options.onProgress === 'function' ? options.onProgress : null;

    const SF = ns.Stockfish;
    const CS = ns.CombatSim;
    const PS = ns.ProStats;

    const heroPicks = {};
    const heroBans = {};
    const heroWins = {};
    const styleStats = {};
    STYLE_POOL.forEach((st) => { styleStats[st] = { games: 0, wins: 0, cohSum: 0 }; });

    let blueWins = 0;
    let redWins = 0;
    let netBlueSum = 0;
    let totalCohesionSum = 0;
    let totalSidesAudited = 0;
    let cleanSides = 0;
    const flaggedGames = [];
    const gamesLog = [];
    const startMs = performance.now();

    let seriesEng = null;
    try {
      for (let gi = 0; gi < totalGames; gi++) {
        if (stopFlag) break;

        const blueStyle = STYLE_POOL[gi % STYLE_POOL.length];
        const redStyle = STYLE_POOL[(gi * 3 + 5) % STYLE_POOL.length];

        if (useGlobalBP) {
          const gameInSeries = gi % 5;
          if (gameInSeries === 0 || !seriesEng) {
            seriesEng = new ns.DraftEngine();
            seriesEng.initSeries('BO5', 'RPL4', false);
            seriesEng.globalBP = true;
            seriesEng.playMode = 'SOLO';
            seriesEng.metaProfile = 'COMBINED';
          }
          seriesEng.currentGameIndex = gameInSeries;
        } else {
          seriesEng = new ns.DraftEngine();
          seriesEng.initSeries('BO1', 'RPL4', false);
          seriesEng.globalBP = false;
          seriesEng.playMode = 'SOLO';
          seriesEng.metaProfile = 'COMBINED';
        }

        const eng = seriesEng;
        const seq = eng.getSequence();
        const g = eng.currentGame;
        g.draftSeed = (gi + 1) * 7919 + 1337;

        for (let stepIdx = 0; stepIdx < seq.length; stepIdx++) {
          if (stopFlag) break;
          const st = eng.getCurrentStep();
          if (!st) break;
          // Distinct AI style per side!
          eng.aiStyle = st.side === 'blue' ? blueStyle : redStyle;
          const res = await SF.runStockfishSearch(eng, {
            isAITurn: true,
            useWorker,
            allowPonderHit: false,
            maxDepth,
            abBudgetMs,
            mctsBudgetMs,
            limit: 3
          });
          if (!res || !res.recommendations || !res.recommendations.length) break;
          // Controlled slight top-2 variety when essentially tied (< 1.0 pt) to mirror real multi-coach variance
          let pick = res.recommendations[0];
          if (res.recommendations.length >= 2 && (res.recommendations[0].score - res.recommendations[1].score) <= 1.0 && ((gi + stepIdx) % 3 === 0)) {
            pick = res.recommendations[1];
          }
          eng.lockIn(pick.hero.id);
        }

        if (stopFlag) break;

        const bIds = g.picks.blue.filter(Boolean);
        const rIds = g.picks.red.filter(Boolean);
        const bBans = g.bans.blue.filter(Boolean);
        const rBans = g.bans.red.filter(Boolean);
        if (bIds.length < 5 || rIds.length < 5) continue;

        const sim = CS.simulate5v5Matchup(bIds, rIds);
        const comp = ns.AIAdvisor.compareDrafts(bIds, rIds);
        const combinedEdge = sim.netBlue * 0.65 + (comp.blueProb - 50) * 0.35;
        const winner = combinedEdge >= 0 ? 'blue' : 'red';
        g.winner = winner;
        if (winner === 'blue') blueWins++; else redWins++;
        netBlueSum += sim.netBlue;

        const guSide = eng.getGlobalUsedBySide();
        const bAudit = auditTeamDraft(bIds, rIds, g.lanes.blue, sim.diagnostics.blue, guSide.blue.size);
        const rAudit = auditTeamDraft(rIds, bIds, g.lanes.red, sim.diagnostics.red, guSide.red.size);

        totalSidesAudited += 2;
        if (bAudit.ok) cleanSides++;
        if (rAudit.ok) cleanSides++;
        totalCohesionSum += bAudit.cohesionPct + rAudit.cohesionPct;

        styleStats[blueStyle].games++;
        styleStats[blueStyle].cohSum += bAudit.cohesionPct;
        if (winner === 'blue') styleStats[blueStyle].wins++;

        styleStats[redStyle].games++;
        styleStats[redStyle].cohSum += rAudit.cohesionPct;
        if (winner === 'red') styleStats[redStyle].wins++;

        bBans.concat(rBans).forEach((id) => { heroBans[id] = (heroBans[id] || 0) + 1; });
        bIds.forEach((id) => {
          heroPicks[id] = (heroPicks[id] || 0) + 1;
          if (winner === 'blue') heroWins[id] = (heroWins[id] || 0) + 1;
        });
        rIds.forEach((id) => {
          heroPicks[id] = (heroPicks[id] || 0) + 1;
          if (winner === 'red') heroWins[id] = (heroWins[id] || 0) + 1;
        });

        const gameRecord = {
          game: gi + 1,
          globalBPGame: useGlobalBP ? ((gi % 5) + 1) : 1,
          blueStyle,
          redStyle,
          winner,
          netBlue: sim.netBlue,
          blueProb: comp.blueProb,
          bans: [...bBans, ...rBans],
          blueIds: bIds.slice(),
          redIds: rIds.slice(),
          blueOk: Boolean(bAudit.ok),
          redOk: Boolean(rAudit.ok),
          blue: bAudit,
          red: rAudit
        };
        gamesLog.push(gameRecord);
        if (!bAudit.ok || !rAudit.ok) flaggedGames.push(gameRecord);

        if (onProgress) {
          onProgress({
            completed: gi + 1,
            total: totalGames,
            blueWins,
            redWins,
            flaggedCount: flaggedGames.length,
            lastGame: gameRecord
          });
        }
        await new Promise((r) => setTimeout(r, 0));
      }

      const completedGames = gamesLog.length;
      const heroRows = ns.HEROES.map((h) => {
        const p = heroPicks[h.id] || 0;
        const b = heroBans[h.id] || 0;
        const w = heroWins[h.id] || 0;
        const presPct = completedGames ? Number((((p + b) / completedGames) * 100).toFixed(1)) : 0;
        const pickPct = completedGames ? Number(((p / completedGames) * 100).toFixed(1)) : 0;
        const banPct = completedGames ? Number(((b / completedGames) * 100).toFixed(1)) : 0;
        const wrPct = p ? Number(((w / p) * 100).toFixed(1)) : 0;
        const proPres = PS && PS.getBaselineStats ? (PS.getBaselineStats(h.id).presence || 0) : 0;
        return { id: h.id, name: h.name, lanes: h.lanes.join('/'), picks: p, bans: b, presPct, pickPct, banPct, wrPct, proPres };
      });

      const overBiased = heroRows
        .filter((r) => r.presPct >= 65 || r.pickPct >= 45)
        .sort((a, b) => b.presPct - a.presPct)
        .slice(0, 12);

      const untouchedProMeta = heroRows
        .filter((r) => r.proPres >= 25 && r.picks === 0 && r.bans === 0)
        .sort((a, b) => b.proPres - a.proPres)
        .slice(0, 12);

      const offMetaLeaksSummary = heroRows
        .filter((r) => r.proPres < 1.5 && r.picks > 0)
        .sort((a, b) => b.picks - a.picks)
        .slice(0, 10);

      const styleSummary = Object.keys(styleStats)
        .filter((k) => styleStats[k].games > 0)
        .map((k) => ({
          style: k,
          games: styleStats[k].games,
          wins: styleStats[k].wins,
          winPct: Number(((styleStats[k].wins / styleStats[k].games) * 100).toFixed(1)),
          avgCohesion: Number((styleStats[k].cohSum / styleStats[k].games).toFixed(1))
        }))
        .sort((a, b) => b.winPct - a.winPct);

      lastReport = {
        completedGames,
        globalBP: useGlobalBP,
        elapsedMs: Math.round(performance.now() - startMs),
        blueWins,
        redWins,
        blueWinPct: completedGames ? Number(((blueWins / completedGames) * 100).toFixed(1)) : 50,
        avgNetBlue: completedGames ? Number((netBlueSum / completedGames).toFixed(2)) : 0,
        avgCohesion: totalSidesAudited ? Number((totalCohesionSum / totalSidesAudited).toFixed(1)) : 0,
        cleanSideRate: totalSidesAudited ? Number(((cleanSides / totalSidesAudited) * 100).toFixed(1)) : 100,
        uniqueHeroesPicked: heroRows.filter((r) => r.picks > 0).length,
        uniqueHeroesTouched: heroRows.filter((r) => r.picks + r.bans > 0).length,
        overBiased,
        untouchedProMeta,
        offMetaLeaksSummary,
        styleSummary,
        flaggedGames: flaggedGames.slice(0, 15),
        gamesLog: gamesLog.slice(),
        topPicked: heroRows.slice().sort((a, b) => b.picks - a.picks).slice(0, 15),
        topBanned: heroRows.slice().sort((a, b) => b.bans - a.bans).slice(0, 12)
      };

      return lastReport;
    } finally {
      running = false;
    }
  }

  function trainNeuralFromLastReport(opts = {}) {
    if (!lastReport || !Array.isArray(lastReport.gamesLog) || !lastReport.gamesLog.length) {
      return { ok: false, error: 'กรุณารัน Self-Play Arena อย่างน้อย 1 รอบก่อนเทรนโมเดลครับ' };
    }
    if (!ns.NeuralModel || typeof ns.NeuralModel.trainOnSelfPlayGames !== 'function') {
      return { ok: false, error: 'ไม่พบโมดูล NeuralModel' };
    }
    return ns.NeuralModel.trainOnSelfPlayGames(lastReport.gamesLog, opts);
  }

  ns.SelfPlayArena = {
    STYLE_POOL,
    runSelfPlayTournament,
    trainNeuralFromLastReport,
    stopArena,
    isRunning,
    getLastReport
  };
})(window.RovDraft);
