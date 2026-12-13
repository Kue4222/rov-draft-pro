// RoV Draft Pro — Zero-Tier Grandmaster AI & Mind-Game Studio Controller

(function () {
  const ns = window.RovDraft;
  const engine = new ns.DraftEngine();
  engine.loadLocal();

  // UI & Grandmaster state
  let activeFilter = 'ALL';
  let searchQuery = '';
  let sortBy = 'kit';
  let proStatsFilter = 'ALL';
  let proStatsSort = 'presence';
  let proStatsSearch = '';
  let activeCenterTab = 'pool';
  let timerRemaining = engine.timerSetting;
  let timerPaused = false;
  let timerInterval = null;
  let aiTimeout = null;
  let lastLockedSlot = null;
  let toastTimer = null;

  let latestSF = null;
  let latestSFKey = '';
  let sfTurnSeq = 0;

  const $ = (id) => document.getElementById(id);

  const el = {
    selFormat: $('selFormat'),
    selSeries: $('selSeries'),
    selMetaProfile: $('selMetaProfile'),
    btnGlobalBP: $('btnGlobalBP'),
    btnBlindMode: $('btnBlindMode'),
    selPlayMode: $('selPlayMode'),
    selAIStyle: $('selAIStyle'),
    btnUndo: $('btnUndo'),
    btnRedo: $('btnRedo'),
    btnSwapSides: $('btnSwapSides'),
    btnResetGame: $('btnResetGame'),
    btnExportPNG: $('btnExportPNG'),
    btnShare: $('btnShare'),
    btnStreamMode: $('btnStreamMode'),
    btnMute: $('btnMute'),

    gameTabs: $('gameTabs'),
    game7Banner: $('game7Banner'),
    evalBadgeMini: $('evalBadgeMini'),
    probBlueTxt: $('probBlueTxt'),
    probRedTxt: $('probRedTxt'),
    probBlueFill: $('probBlueFill'),

    blueScore: $('blueScore'),
    btnBlueWin: $('btnBlueWin'),
    blueBans: $('blueBans'),
    bluePicks: $('bluePicks'),
    blueCompFooter: $('blueCompFooter'),

    redScore: $('redScore'),
    btnRedWin: $('btnRedWin'),
    redBans: $('redBans'),
    redPicks: $('redPicks'),
    redCompFooter: $('redCompFooter'),

    phaseHud: $('phaseHud'),
    phaseTitle: $('phaseTitle'),
    phaseSub: $('phaseSub'),
    timerClock: $('timerClock'),
    timerBar: $('timerBar'),
    btnTimerToggle: $('btnTimerToggle'),
    btnTimerCycle: $('btnTimerCycle'),

    heroCountBadge: $('heroCountBadge'),
    aiCoachStrip: $('aiCoachStrip'),
    aiMetaBadge: $('aiMetaBadge'),
    btnLlmQuickPill: $('btnLlmQuickPill'),
    aiTurnPrompt: $('aiTurnPrompt'),
    aiPoolAlert: $('aiPoolAlert'),
    sfTelemetry: $('sfTelemetry'),
    sfDepthChip: $('sfDepthChip'),
    sfNodesChip: $('sfNodesChip'),
    sfEvalChip: $('sfEvalChip'),
    sfPvLine: $('sfPvLine'),
    btnStopThink: $('btnStopThink'),
    sfProgressBar: $('sfProgressBar'),
    mindGameBar: $('mindGameBar'),
    aiRecList: $('aiRecList'),
    sfMultiPvBar: $('sfMultiPvBar'),
    heroSearch: $('heroSearch'),
    btnClearSearch: $('btnClearSearch'),
    selSortBy: $('selSortBy'),
    laneFilters: $('laneFilters'),
    heroGrid: $('heroGrid'),
    stagedPreview: $('stagedPreview'),
    btnInspectHero: $('btnInspectHero'),
    btnRandomPick: $('btnRandomPick'),
    btnLockIn: $('btnLockIn'),

    analyticsContent: $('analyticsContent'),
    proStatsContent: $('proStatsContent'),
    globalContent: $('globalContent'),
    coachContent: $('coachContent'),
    llmContent: $('llmContent'),

    heroModal: $('heroModal'),
    heroModalBody: $('heroModalBody'),
    btnCloseModal: $('btnCloseModal'),
    toast: $('toast')
  };

  function showToast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.toast.classList.add('hidden'), 2800);
  }

  function escapeHTML(val) {
    return String(val ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getStat(heroId) {
    return ns.ProStats.getStats(heroId, engine.metaProfile);
  }

  function getKit(heroId) {
    return ns.HeroKits.getKit(heroId);
  }

  function currentTurnKey() {
    const g = engine.currentGame;
    return `${engine.currentGameIndex}|${g.stepIndex}|${engine.format}|${g.bans.blue.join(',')}|${g.bans.red.join(',')}|${g.picks.blue.join(',')}|${g.picks.red.join(',')}`;
  }

  function formatEvalStr(val) {
    if (val > 0.05) return `+${val.toFixed(2)} BLUE`;
    if (val < -0.05) return `${val.toFixed(2)} RED`;
    return '0.00 EVEN';
  }

  function formatPV(pv) {
    if (!pv || !pv.length) return '—';
    return pv.slice(0, 4).map((node) => {
      const h = safeHeroLookup(node.heroId);
      const dot = node.side === 'blue' ? '🔵' : '🔴';
      const act = node.type === 'ban' ? '✕' : '';
      return `${dot}${act}${h ? h.name : node.heroId}`;
    }).join(' → ');
  }

  function syncBlindBodyClass() {
    const hideHints = engine.blindSparring && !engine.isDraftComplete();
    document.body.classList.toggle('blind-active', hideHints);
    el.btnBlindMode.classList.toggle('active', engine.blindSparring);
  }

  // ==================== TIMER ====================
  function resetTurnTimer() {
    timerRemaining = engine.timerSetting;
    updateTimerUI();
  }

  function updateTimerUI() {
    const step = engine.getCurrentStep();
    if (!step || engine.format === 'FREE') {
      el.timerClock.textContent = '∞';
      el.timerClock.classList.remove('urgent');
      el.timerBar.style.width = '100%';
      el.btnTimerCycle.textContent = engine.timerSetting ? `${engine.timerSetting}s` : '∞';
      return;
    }

    el.btnTimerCycle.textContent = engine.timerSetting ? `${engine.timerSetting}s` : '∞';
    el.btnTimerToggle.textContent = timerPaused ? '▶' : '⏸';

    if (engine.timerSetting === 0) {
      el.timerClock.textContent = '∞';
      el.timerClock.classList.remove('urgent');
      el.timerBar.style.width = '100%';
      return;
    }

    el.timerClock.textContent = String(Math.max(0, timerRemaining));
    el.timerClock.classList.toggle('urgent', timerRemaining <= 10 && !timerPaused);
    const pct = Math.max(0, Math.min(100, (timerRemaining / engine.timerSetting) * 100));
    el.timerBar.style.width = `${pct}%`;
  }

  function startTimerTick() {
    if (timerInterval) clearInterval(timerInterval);
    timerInterval = setInterval(() => {
      if (timerPaused || engine.timerSetting === 0 || engine.format === 'FREE') return;
      const step = engine.getCurrentStep();
      if (!step) return;

      timerRemaining--;
      if (timerRemaining <= 10 && timerRemaining > 0) ns.AudioSFX.playTick(timerRemaining <= 5);
      updateTimerUI();

      if (timerRemaining <= 0 && !engine.isAITurn()) {
        const turnKey = currentTurnKey();
        const freshRecId = (latestSF && latestSFKey === turnKey)
          ? latestSF.recommendations?.[0]?.hero?.id
          : null;
        let fallback = (engine.selectedHeroId && engine.getHeroAvailability(engine.selectedHeroId).ok)
          ? engine.selectedHeroId
          : (freshRecId && engine.getHeroAvailability(freshRecId).ok ? freshRecId : null);
        if (!fallback) {
          ns.Stockfish.forceFinishSearch();
          if (timerRemaining <= -2) {
            const avail = ns.HEROES.filter((h) => engine.getHeroAvailability(h.id).ok);
            avail.sort((a, b) => ns.Stockfish.getHeroKitPower(b.id) - ns.Stockfish.getHeroKitPower(a.id));
            fallback = avail[0]?.id || null;
          }
        }
        if (fallback) executeLockIn(fallback);
      }
    }, 1000);
  }

  function shouldHideLiveHints() {
    return !engine.isDraftComplete() && (
      engine.blindSparring ||
      engine.playMode === 'VS_AI_RED' ||
      engine.playMode === 'VS_AI_BLUE'
    );
  }

  // ==================== ULTRA-DEEP GRANDMASTER HYBRID SEARCH ====================
  async function runTurnGrandmaster() {
    clearTimeout(aiTimeout);
    latestSF = null;
    latestSFKey = '';
    const step = engine.getCurrentStep();
    if (!step) {
      el.sfTelemetry.classList.remove('thinking');
      el.btnStopThink.classList.add('hidden');
      el.sfProgressBar.style.width = '100%';
      el.sfDepthChip.textContent = 'DONE';
      el.sfNodesChip.textContent = 'Draft Complete';
      el.sfPvLine.textContent = 'เปิดแท็บ "วิเคราะห์ AI" ดูจำลองไฟต์ 5v5, เงื่อนไขชนะ, จิตวิทยาการแบน และรายงานตรวจดราฟ!';
      el.aiRecList.innerHTML = '';
      if (el.sfMultiPvBar) { el.sfMultiPvBar.innerHTML = ''; el.sfMultiPvBar.classList.add('hidden'); }
      if (ns.Stockfish.stopPondering) ns.Stockfish.stopPondering();
      return;
    }

    const mySeq = ++sfTurnSeq;
    const key = currentTurnKey();
    const isAI = engine.isAITurn();
    const hideHints = shouldHideLiveHints();
    el.aiRecList.innerHTML = '';
    if (el.sfMultiPvBar) { el.sfMultiPvBar.innerHTML = ''; el.sfMultiPvBar.classList.add('hidden'); }

    // Update live Bayesian Mind-Game Reader (hidden during VS-AI / Blind Sparring matches!)
    renderMindGameBar(step);

    // On HUMAN turns in VS_AI_RED / VS_AI_BLUE (when hints are hidden), skip foreground Coach hints
    // and silently engage Stockfish Pondering inside the Web Worker while the human thinks!
    if (!isAI && hideHints && (engine.playMode === 'VS_AI_RED' || engine.playMode === 'VS_AI_BLUE')) {
      el.sfTelemetry.classList.remove('thinking');
      el.btnStopThink.classList.add('hidden');
      el.sfProgressBar.style.width = '100%';
      const wReady = ns.Stockfish.getEngineMode && ns.Stockfish.getEngineMode() === 'ready';
      const startedPonder = ns.Stockfish.startPondering ? ns.Stockfish.startPondering(engine, engine.selectedHeroId) : false;
      el.sfDepthChip.textContent = startedPonder ? '⚡ PONDERING' : (wReady ? '⚡ WORKER READY' : 'VS AI');
      el.sfNodesChip.textContent = startedPonder ? 'AI กำลังคิดล่วงหน้าเบื้องหลัง (60fps)' : 'ซ่อนคำแนะนำระหว่างแข่ง';
      el.sfEvalChip.textContent = 'EVAL • LIVE';
      el.sfPvLine.textContent = 'PV: ⚔️ โหมดดวลสดกับ AI — ปิดคำแนะนำระหว่างแข่ง (เปิดวิเคราะห์เต็มหลังจบเกม)';
      return;
    }

    const wReady = ns.Stockfish.getEngineMode && ns.Stockfish.getEngineMode() === 'ready';
    el.sfTelemetry.classList.add('thinking');
    el.btnStopThink.classList.toggle('hidden', !isAI);
    el.sfProgressBar.style.width = '8%';
    el.sfDepthChip.textContent = isAI ? (wReady ? '⚡ W • D1/10' : 'AB D1/8') : (hideHints ? 'VS AI' : 'AB D1/5');
    el.sfNodesChip.textContent = isAI ? (wReady ? 'Web Worker thinking...' : 'deep thinking...') : (hideHints ? 'ซ่อนคำแนะนำระหว่างแข่ง' : 'deep thinking...');
    if (hideHints) {
      el.sfEvalChip.textContent = 'EVAL • LIVE';
      el.sfPvLine.textContent = isAI
        ? 'PV: 🧠 AI กำลังคำนวณกลไก 5v5 และจำลองจบเกมสดๆ...'
        : 'PV: ⚔️ โหมดดวลสดกับ AI — ปิดคำแนะนำระหว่างแข่ง (เปิดวิเคราะห์เต็มหลังจบเกม)';
    }

    const result = await ns.Stockfish.runStockfishSearch(engine, {
      isAITurn: isAI,
      allowPonderHit: isAI && (engine.playMode === 'VS_AI_RED' || engine.playMode === 'VS_AI_BLUE'),
      maxDepth: isAI ? (wReady ? 10 : 8) : 5,
      abBudgetMs: isAI ? 14500 : 1500,
      mctsBudgetMs: isAI ? 8500 : 800,
      limit: 4,
      onProgress: (p) => {
        if (mySeq !== sfTurnSeq) return;
        const wPrefix = p.llmFused
          ? '🤖 LLM×SF • '
          : (p.ponderHit ? '⚡ PONDER HIT • ' : (p.workerUsed ? '⚡ W • MLP-NNUE • ' : 'MLP-NNUE • '));
        let stageTag = `${wPrefix}AB D${p.depth}/${p.maxDepth}`;
        if (p.stage === 'LLM_PRIOR') stageTag = '🤖 LLM Mind+Prior • AB';
        else if (p.stage === 'LLM_VERIFY') stageTag = `🛡️ LLM Judge+Veto • AB D${p.depth}`;
        else if (p.stage === 'MCTS') stageTag = `${wPrefix}PUCT MCTS ${p.rollouts}`;
        el.sfDepthChip.textContent = stageTag;
        el.sfNodesChip.textContent = p.stage === 'LLM_PRIOR'
          ? 'LLM กำลังวาง Policy Prior ให้ Stockfish...'
          : `${p.nodes.toLocaleString()} nodes (${(p.elapsedMs / 1000).toFixed(1)}s)`;
        if (shouldHideLiveHints()) {
          el.sfEvalChip.textContent = 'EVAL • LIVE';
          el.sfPvLine.textContent = isAI
            ? (p.ponderHit ? 'PV: ⚡ AI คิดดักทางไว้ล่วงหน้าแล้ว — พร้อมลงตัวระดับ Grandmaster!' : 'PV: 🧠 AI กำลังคำนวณกลไก 5v5 และจำลองจบเกมสดๆ...')
            : 'PV: ⚔️ โหมดดวลสดกับ AI — ปิดคำแนะนำระหว่างแข่ง (เปิดวิเคราะห์เต็มหลังจบเกม)';
        } else {
          el.sfEvalChip.textContent = `EVAL ${formatEvalStr(p.evalBlue)}`;
          el.sfPvLine.textContent = `PV: ${formatPV(p.pv)}`;
        }
        el.sfProgressBar.style.width = `${p.pct}%`;
      }
    });

    if (mySeq !== sfTurnSeq || !result) return;
    if (currentTurnKey() !== key) return;

    latestSF = result;
    latestSFKey = key;

    el.sfTelemetry.classList.remove('thinking');
    el.btnStopThink.classList.add('hidden');
    el.sfProgressBar.style.width = '100%';
    const llmUsed = Boolean((result.llmCoThought && result.llmCoThought.used) || result.llmPriorUsed);
    const vetoUsed = Boolean(result.llmCoThought && result.llmCoThought.vetoTriggered);
    const donePrefix = vetoUsed
      ? '🛡️ Veto • LLM×SF • '
      : (llmUsed
        ? '🤖 LLM×SF • MLP • '
        : (result.ponderHit ? '⚡ PONDER HIT • ' : (result.workerUsed ? '⚡ W • MLP-NNUE • ' : 'MLP-NNUE • ')));
    el.sfDepthChip.textContent = `${donePrefix}AB D${result.depth} + ${result.rollouts} MCTS`;
    const llmMs = result.llmCoThought && result.llmCoThought.elapsedMs ? ` + LLM ${(result.llmCoThought.elapsedMs / 1000).toFixed(1)}s` : '';
    el.sfNodesChip.textContent = `${result.nodes.toLocaleString()} nodes (${(result.elapsedMs / 1000).toFixed(1)}s${llmMs})`;
    if (shouldHideLiveHints()) {
      el.sfEvalChip.textContent = 'EVAL • LIVE';
      el.sfPvLine.textContent = isAI
        ? (llmUsed ? 'PV: 🤖 LLM×Stockfish ผสานกลยุทธ์เสร็จสิ้น — กำลังล็อกตัว!' : (result.ponderHit ? 'PV: ⚡ Ponder Hit! AI คิดล่วงหน้าไว้แล้ว — กำลังล็อกตัว!' : 'PV: 🧠 AI คำนวณกลไก 5v5 เสร็จสิ้น — กำลังล็อกตัว!'))
        : 'PV: ⚔️ โหมดดวลสดกับ AI — เลือกตัวด้วยกึ๋นของคุณเอง (ตรวจ Accuracy & จำลอง 5v5 หลังจบเกม)';
    } else {
      el.sfEvalChip.textContent = `EVAL ${formatEvalStr(result.evalBlue)}`;
      el.sfPvLine.textContent = llmUsed && result.llmCoThought && result.llmCoThought.thaiReason
        ? `🤖 LLM×SF: ${result.llmCoThought.thaiReason}`
        : `PV: ${formatPV(result.pv)}`;
    }

    updateMiniEvalBadge(result.evalBlue);
    renderAIRecChips(result.recommendations, step);
    renderMultiPVBar(result.multiPV, step);

    if (engine.isAITurn()) {
      aiTimeout = setTimeout(() => {
        if (mySeq !== sfTurnSeq || !engine.isAITurn()) return;
        const recs = result.recommendations;
        if (!recs.length) return;
        // Grandmaster plays strictly optimal #1 (or #2 only if virtually tied within 0.8 pts)
        let chosen = recs[0];
        if (recs.length >= 2 && (recs[0].score - recs[1].score) <= 0.8 && Math.random() < 0.15) {
          chosen = recs[1];
        }
        executeLockIn(chosen.hero.id);
      }, 220);
    }
  }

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

  function renderMindGameBar(step) {
    if (shouldHideLiveHints()) {
      el.mindGameBar.classList.add('hidden');
      return;
    }
    const g = engine.currentGame;
    const enemySide = step.side === 'blue' ? 'red' : 'blue';
    const enemyBans = g.bans[enemySide].filter(Boolean);
    const enemyPicks = g.picks[enemySide].filter(Boolean);

    if (!enemyBans.length && !enemyPicks.length) {
      el.mindGameBar.classList.add('hidden');
      return;
    }

    const enemyLabel = engine.getSideLabel(enemySide);
    const myPicks = g.picks[step.side].filter(Boolean);
    const mind = ns.MindGame.analyzeOpponentMind(enemyBans, enemyPicks, g.picks[step.side], g.bans[step.side]);
    const latestClue = mind.banClues[mind.banClues.length - 1];
    const baitCls = mind.baitProb >= 55 ? 'bait-pill high' : 'bait-pill';

    // Live Last-Pick Snipe & Open Combo Radar
    let snipeHTML = '';
    if (ns.Stockfish && typeof ns.Stockfish.analyzeLastPickSnipeThreats === 'function' && (myPicks.length >= 2 || enemyPicks.length >= 1)) {
      const bannedSet = new Set([...g.bans.blue, ...g.bans.red].filter(Boolean));
      const pickedSet = new Set([...g.picks.blue, ...g.picks.red].filter(Boolean));
      const globalUsed = engine.getGlobalUsedBySide();
      const enemyGlobal = globalUsed[enemySide] || new Set();
      const threats = ns.Stockfish.analyzeLastPickSnipeThreats(myPicks, enemyPicks, bannedSet, pickedSet, enemyGlobal);
      if (threats.length) {
        const pills = threats.slice(0, 2).map((t) => {
          if (t.kind === 'combo' && t.synPartners.length) {
            const pNames = t.synPartners.slice(0, 2).map((id) => safeHeroLookup(id)?.name || id).join('/');
            return `<span style="display:inline-flex;align-items:center;gap:3px;padding:1px 6px;border-radius:99px;background:rgba(245,158,11,0.16);border:1px solid rgba(245,158,11,0.45);color:#fde68a;font-size:10px;font-weight:700">✂️ ระวังคู่คอมโบ: ${escapeHTML(t.hero.name)} (+${escapeHTML(pNames)})</span>`;
          }
          const tNames = t.counteredTargets.slice(0, 2).map((id) => safeHeroLookup(id)?.name || id).join('/');
          return `<span style="display:inline-flex;align-items:center;gap:3px;padding:1px 6px;border-radius:99px;background:rgba(255,46,85,0.16);border:1px solid rgba(255,46,85,0.45);color:#fda4af;font-size:10px;font-weight:700">🎯 ระวังสไนป์ (${escapeHTML(t.lane)}): ${escapeHTML(t.hero.name)} (${t.counteredTargets.length} ตัว: ${escapeHTML(tNames)})</span>`;
        }).join(' ');
        snipeHTML = `<div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:4px">${pills}</div>`;
      }
    }

    el.mindGameBar.innerHTML = `
      <div style="flex:1;min-width:0">
        <div>
          <strong>🔍 อ่านใจ ${escapeHTML(enemyLabel)}:</strong>
          <span style="color:#fde68a;font-weight:700">${escapeHTML(mind.topIntent.name)} (${escapeHTML(mind.topIntent.prob)}%)</span>
          ${latestClue ? `<span style="color:#cbd5e1"> · ${escapeHTML(latestClue.text)}</span>` : ''}
        </div>
        ${snipeHTML}
      </div>
      <span class="${baitCls}" title="${escapeHTML(mind.baitNote)}">🎭 แบนหลอก ${escapeHTML(mind.baitProb)}%</span>`;
    el.mindGameBar.classList.remove('hidden');
  }

  function updateMiniEvalBadge(evalBlue) {
    el.evalBadgeMini.classList.remove('blue', 'red');
    if (evalBlue > 0.1) {
      el.evalBadgeMini.classList.add('blue');
      el.evalBadgeMini.textContent = `+${evalBlue.toFixed(2)}`;
    } else if (evalBlue < -0.1) {
      el.evalBadgeMini.classList.add('red');
      el.evalBadgeMini.textContent = evalBlue.toFixed(2);
    } else {
      el.evalBadgeMini.textContent = '0.00';
    }
  }

  // ==================== ACTIONS & CHESS.COM MOVE GRADING ====================
  function buildMoveIntentAnalysis(heroId, step, precomputedMind = null) {
    const hero = safeHeroLookup(heroId);
    if (!hero || !step) {
      return { tag: '🎯 Kit', reason: 'เลือกตามความคุ้มค่าของสกิล', intentFactors: ['🎯 Kit Value'] };
    }

    const kit = getKit(hero.id);
    const g = engine.currentGame;
    const side = step.side;
    const enemySide = side === 'blue' ? 'red' : 'blue';
    const myPickIds = g.picks[side].filter(Boolean);
    const enemyPickIds = g.picks[enemySide].filter(Boolean);
    const myHeroes = myPickIds.map(safeHeroLookup).filter(Boolean);
    const enemyHeroes = enemyPickIds.map(safeHeroLookup).filter(Boolean);
    const enemyMind = precomputedMind || ns.MindGame.analyzeOpponentMind(
      g.bans[enemySide], enemyPickIds, myPickIds, g.bans[side]
    );

    const factors = [];
    const clauses = [];
    let tag = '';

    if (step.type === 'ban') {
      // 1. Cut enemy synergy
      const enemySynId = enemyPickIds.find((eid) =>
        ns.SYNERGY_PAIRS.some((s) => (s.a === hero.id && s.b === eid) || (s.b === hero.id && s.a === eid))
      );
      if (enemySynId) {
        const eh = safeHeroLookup(enemySynId);
        tag = tag || '✂️ ตัดคอมโบ';
        factors.push('✂️ ตัดคอมโบ');
        clauses.push(`ตัดคู่คอมโบของ ${eh ? eh.name : enemySynId}`);
      }

      // 2. Protect our picks from First-Principles mechanical counter or CoachBrain threat
      const protId = myPickIds.find((mid) => {
        const cr = (ns.CoachBrain && ns.CoachBrain.getCustomCounterRule) ? ns.CoachBrain.getCustomCounterRule(hero.id, mid) : null;
        if (cr && cr.strength === 0) return false;
        if (cr && cr.strength >= 2) return true;
        return ns.CombatSim ? ns.CombatSim.computeFirstPrinciplesDuel(hero.id, mid) >= 7.0 : (ns.Stockfish.getCounterWeight(hero.id, mid) >= 3);
      });
      if (protId) {
        const mh = safeHeroLookup(protId);
        const mechNote = ns.CombatSim ? ns.CombatSim.explainDuelMechanic(hero.id, protId) : '';
        tag = tag || '🛡️ ปกป้องแผน';
        factors.push('🛡️ ปกป้องแผน');
        clauses.push(`กัน ${hero.name} แก้ทาง ${mh ? mh.name : protId}${mechNote ? ` (${mechNote})` : ''}`);
      }

      // 3. Deny inferred enemy intent (discounted by baitProb inside MindGame)
      if (enemyMind && enemyMind.likelyEnemyHeroBonus && enemyMind.likelyEnemyHeroBonus[hero.id] >= 7) {
        tag = tag || '🔍 ดักแผนศัตรู';
        factors.push('🔍 ดักแผนศัตรู');
        clauses.push(`ดักแผน ${enemyMind.topIntent.name} (${enemyMind.topIntent.prob}%)`);
      }

      // 4. Choke open enemy lane
      if (enemyPickIds.length >= 2) {
        const enemyCov = ns.AIAdvisor.computeLaneCoverage(enemyHeroes);
        const openEnemyLanes = enemyCov.feasibleMissingLanes || enemyCov.missing;
        const pinchLane = hero.lanes.find((l) => openEnemyLanes.includes(l));
        if (pinchLane) {
          const laneInfo = safeLaneLookup(pinchLane);
          tag = tag || '✂️ Choke Ban';
          factors.push(`✂️ บีบ ${pinchLane}`);
          clauses.push(`บีบเลน${laneInfo ? laneInfo.th : pinchLane}ที่ศัตรูยังขาด`);
        }
      }

      // 5. Kit utility threat
      const mech = kit.mech || {};
      if (!clauses.length || factors.length < 2) {
        const kitTraits = [];
        if (mech.resetUlt) kitTraits.push('รีอัลติ');
        if (mech.suppression) kitTraits.push('ล็อกตายห้ามล้าง');
        if (mech.saveAlly) kitTraits.push('เซฟเพื่อน');
        if (mech.globalMacro) kitTraits.push('คุมแมพข้ามเลน');
        if (mech.trueTankMelt) kitTraits.push('ละลายแทงก์');
        const traitTxt = kitTraits.length ? kitTraits.join('/') : kit.badge;
        factors.push(`🎯 ${traitTxt}`);
        clauses.push(`ตัดกลไก ${hero.name} (${kit.badge})`);
      }

      return {
        tag: tag || '🎭 ตัดกลไกโกง',
        reason: clauses.slice(0, 3).join(' · '),
        intentFactors: factors.slice(0, 4)
      };
    }

    // PICK ANALYSIS
    // 1. Breaks enemy conditional win condition
    if (enemyHeroes.length >= 1) {
      const beforeEn = ns.ConditionalRules.evaluateConditions(enemyHeroes, myHeroes);
      const afterEn = ns.ConditionalRules.evaluateConditions(enemyHeroes, [...myHeroes, hero]);
      if (afterEn.netScore <= beforeEn.netScore - 10) {
        tag = tag || '💥 ทำลายแผนศัตรู';
        factors.push('💥 ทำลายแผนศัตรู');
        clauses.push(`ทำลายเงื่อนไขชนะฝั่งตรงข้าม (${kit.badge})`);
      }
    }

    // 2. Advances / completes own conditional win condition
    const rawBeforeMy = ns.ConditionalRules.evaluateConditions(myHeroes, enemyHeroes);
    const rawAfterMy = ns.ConditionalRules.evaluateConditions([...myHeroes, hero], enemyHeroes);
    const filterCond = (res) => {
      const plans = enemyHeroes.length ? res.activePlans : res.activePlans.filter((p) => p.ruleType !== 'matchup');
      return {
        plans,
        net: plans.reduce((acc, p) => acc + (Number(p.delta) || 0), 0)
      };
    };
    const bMy = filterCond(rawBeforeMy);
    const aMy = filterCond(rawAfterMy);
    const metNow = aMy.plans.find((p) => p.status === 'MET' && !bMy.plans.some((bp) => bp.id === p.id && bp.status === 'MET'));
    if (metNow || (aMy.net >= bMy.net + 12)) {
      tag = tag || '✅ ปิดเงื่อนไขชนะ';
      factors.push('✅ เงื่อนไขชนะ');
      clauses.push(metNow ? `ปิดแผน ${metNow.name}` : `เสริมเงื่อนไขชนะ (${kit.badge})`);
    }

    // 3. First-Principles Mechanical Counter + CoachBrain (aligned 100% with Stockfish & CombatSim!)
    const isSingleLockMove = Boolean(kit.mech && kit.mech.suppression);
    const counterPairs = enemyPickIds
      .map((eid) => {
        const cr = (ns.CoachBrain && ns.CoachBrain.getCustomCounterRule) ? ns.CoachBrain.getCustomCounterRule(hero.id, eid) : null;
        if (cr && cr.strength === 0) return { eid, duel: 0, isCoach: false };
        if (cr && cr.strength >= 2) return { eid, duel: cr.strength >= 3 ? 14 : 9, isCoach: true };
        return { eid, duel: ns.CombatSim ? ns.CombatSim.computeFirstPrinciplesDuel(hero.id, eid) : 0, isCoach: false };
      })
      .filter((x) => x.duel >= 6.5)
      .sort((a, b) => b.duel - a.duel);
    const effectiveHits = isSingleLockMove ? counterPairs.slice(0, 1) : counterPairs;
    if (effectiveHits.length) {
      const hasBest = effectiveHits[0].duel >= 8.5;
      const mechNote = ns.CombatSim ? ns.CombatSim.explainDuelMechanic(hero.id, effectiveHits[0].eid) : '';
      tag = tag || (hasBest ? '⚔️ ชนะกลไกขาด' : '⚔️ ได้เปรียบกลไก');
      factors.push(hasBest ? '⚔️ ชนะกลไกขาด' : '⚔️ ได้เปรียบกลไก');
      clauses.push(`${mechNote ? `${mechNote} ใส่ ` : 'แก้ทาง '}${effectiveHits.slice(0, 2).map((x) => safeHeroLookup(x.eid)?.name || x.eid).join('/')}`);
    }

    // 4. Synergy with allies
    const allySyn = myPickIds.find((mid) =>
      ns.SYNERGY_PAIRS.some((s) => (s.a === hero.id && s.b === mid) || (s.b === hero.id && s.a === mid))
    );
    if (allySyn) {
      const ah = safeHeroLookup(allySyn);
      tag = tag || '✨ Combo';
      factors.push('✨ คอมโบทีม');
      clauses.push(`จับคู่คอมโบ ${ah ? ah.name : allySyn}`);
    }

    // 5. Flex ambiguity (respect M1 liliana caveat: check lanes.length >= 2, NOT mech.flexLane alone)
    const flexLanes = (kit.flex && Array.isArray(kit.flex.lanes) && kit.flex.lanes.length) ? kit.flex.lanes : hero.lanes;
    if (myPickIds.length <= 2 && flexLanes.length >= 2) {
      tag = tag || '🎭 Flex หลอกเลน';
      factors.push(`🎭 Flex ${flexLanes.join('/')}`);
      clauses.push(`โยกได้ ${flexLanes.join('/')} ซ่อนแผนเลน`);
    }

    // 6. Lane fit & kit role fallback
    const myCov = ns.AIAdvisor.computeLaneCoverage(myHeroes);
    const openLanes = myCov.feasibleMissingLanes || myCov.missing;
    const fitLane = flexLanes.find((l) => openLanes.includes(l));
    if (fitLane && (!clauses.length || factors.length < 2)) {
      factors.push(`📍 เลน ${fitLane}`);
      clauses.push(`เติมเลน ${fitLane} (${kit.badge})`);
    }
    if (!clauses.length) {
      factors.push(`🎯 ${kit.badge}`);
      clauses.push(`${kit.badge} — ${kit.role ? kit.role.slice(0, 64) : hero.name}`);
    }

    return {
      tag: tag || '🎯 Kit Value',
      reason: clauses.slice(0, 3).join(' · '),
      intentFactors: factors.slice(0, 4)
    };
  }

  function computeReviewMetaForMove(heroId) {
    const step = engine.getCurrentStep();
    if (!step || !safeHeroLookup(heroId)) return null;

    let bestHeroId = heroId;
    let bestScore = 0;
    let playedScore = 0;
    let bestTag = '🎯 Kit';
    let playedRec = null;

    const isFreshSF = Boolean(latestSF && latestSFKey === currentTurnKey() && latestSF.allScored?.length);
    if (isFreshSF) {
      bestHeroId = latestSF.allScored[0].hero.id;
      bestScore = latestSF.allScored[0].score;
      bestTag = latestSF.recommendations?.[0]?.tag || '🎯 Kit';
      const found = latestSF.allScored.find((x) => x.hero.id === heroId);
      playedScore = found ? found.score : (ns.Stockfish.quickEvalMove(engine, heroId) ?? (bestScore - 10));
      playedRec = latestSF.recommendations?.find((r) => r.hero?.id === heroId) || null;
    } else {
      playedScore = ns.Stockfish.quickEvalMove(engine, heroId) ?? 0;
      bestScore = playedScore;
    }

    const synth = buildMoveIntentAnalysis(heroId, step, isFreshSF ? latestSF.enemyMind : null);
    const tag = (playedRec && playedRec.tag) ? playedRec.tag : synth.tag;
    const reason = (playedRec && playedRec.reason) ? playedRec.reason : synth.reason;
    const intentFactors = (playedRec && Array.isArray(playedRec.intentFactors) && playedRec.intentFactors.length)
      ? playedRec.intentFactors.slice(0, 8)
      : synth.intentFactors;

    const grade = ns.Stockfish.classifyMoveAccuracy(heroId, bestHeroId, playedScore, bestScore, bestTag);
    return {
      bestHeroId,
      bestTag,
      tag,
      reason,
      intentFactors,
      symbol: grade.symbol,
      label: grade.label,
      cls: grade.cls,
      acc: grade.acc,
      loss: grade.loss
    };
  }

  function executeLockIn(heroId) {
    if (!engine.getHeroAvailability(heroId).ok) return;
    const reviewMeta = computeReviewMetaForMove(heroId);
    const res = engine.lockIn(heroId, reviewMeta);
    if (!res.ok) return;

    latestSF = null;
    latestSFKey = '';
    lastLockedSlot = res.action;
    if (res.action.type === 'ban') ns.AudioSFX.playBan();
    else ns.AudioSFX.playPick();

    resetTurnTimer();

    if (res.complete) {
      setTimeout(() => ns.AudioSFX.playComplete(), 220);
      switchCenterTab('analytics');
      showToast('🎉 ดราฟครบแล้ว! เปิดรายงานเงื่อนไขชนะ, จิตวิทยาการแบน และตรวจดราฟให้เรียบร้อย!');
    }

    renderAll();
    runTurnGrandmaster();
  }

  function selectHero(heroId, autoLockOnDouble = false) {
    if (engine.isAITurn()) return;
    const avail = engine.getHeroAvailability(heroId);
    if (!avail.ok) return;

    if (autoLockOnDouble && engine.selectedHeroId === heroId) {
      executeLockIn(heroId);
      return;
    }

    engine.selectedHeroId = heroId;
    ns.AudioSFX.playSelect();
    renderHeroGrid();
    renderLockInBar();
    // Live Stockfish Pondering Pivot: as soon as human clicks a hero in VS-AI mode, secretly ponder the AI's reply!
    if (!engine.isAITurn() && (engine.playMode === 'VS_AI_RED' || engine.playMode === 'VS_AI_BLUE') && ns.Stockfish.startPondering) {
      ns.Stockfish.startPondering(engine, heroId);
    }
  }

  function renderMultiPVBar(multiPV, step) {
    if (!el.sfMultiPvBar) return;
    if (shouldHideLiveHints() || !Array.isArray(multiPV) || !multiPV.length) {
      el.sfMultiPvBar.innerHTML = '';
      el.sfMultiPvBar.classList.add('hidden');
      return;
    }
    const accent = { best: '#facc15', safe: '#38bdf8', trap: '#f472b6' };
    el.sfMultiPvBar.innerHTML = `
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:6px;margin-top:6px">
        ${multiPV.slice(0, 3).map((line) => {
          const col = accent[line.kind] || '#94a3b8';
          const pvStr = formatPV((line.pv || []).slice(0, 4));
          return `
            <button type="button" class="sf-mpv-card" data-mpv-hero="${escapeHTML(line.hero?.id || '')}"
              style="text-align:left;padding:5px 8px;border-radius:7px;background:rgba(15,23,42,0.72);border:1px solid ${col}44;border-left:3px solid ${col};cursor:pointer;color:#e2e8f0">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:4px;font-size:10.5px;font-weight:800">
                <span style="color:${col}">${escapeHTML(line.label)}</span>
                <span style="font-family:var(--font-display);font-size:10px;color:#cbd5e1">${escapeHTML(formatEvalStr(line.evalBlue))}</span>
              </div>
              <div style="font-size:11.5px;font-weight:800;color:#fff;margin-top:2px">${escapeHTML(line.hero?.name || '')} <span style="font-size:10px;font-weight:600;color:#94a3b8">(${escapeHTML(line.confidence || 0)}%)</span></div>
              <div style="font-size:9.5px;color:#94a3b8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:1px" title="${escapeHTML(pvStr)}">${escapeHTML(pvStr)}</div>
            </button>`;
        }).join('')}
      </div>`;
    el.sfMultiPvBar.classList.remove('hidden');
    el.sfMultiPvBar.querySelectorAll('[data-mpv-hero]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const hid = btn.dataset.mpvHero;
        if (hid && !engine.isAITurn()) selectHero(hid, false);
      });
    });
  }

  function switchCenterTab(tabName) {
    activeCenterTab = tabName;
    document.querySelectorAll('.center-tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === tabName));
    $('tabPool').classList.toggle('active', tabName === 'pool');
    $('tabAnalytics').classList.toggle('active', tabName === 'analytics');
    $('tabProStats').classList.toggle('active', tabName === 'prostats');
    $('tabGlobal').classList.toggle('active', tabName === 'global');
    if ($('tabCoach')) $('tabCoach').classList.toggle('active', tabName === 'coach');
    if ($('tabLLM')) $('tabLLM').classList.toggle('active', tabName === 'llm');
    if (tabName === 'analytics') renderAnalyticsTab();
    if (tabName === 'prostats') renderProStatsTab();
    if (tabName === 'global') renderGlobalTab();
    if (tabName === 'coach') renderCoachTab();
    if (tabName === 'llm') renderLLMTab();
  }

  // ==================== RENDERING ====================
  function syncTopControls() {
    el.selFormat.value = engine.format;
    el.selSeries.value = engine.seriesFormat;
    el.selMetaProfile.value = engine.metaProfile;
    if (el.selAIStyle) el.selAIStyle.value = engine.aiStyle || 'RANDOM';
    el.selPlayMode.value = engine.playMode;
    el.btnGlobalBP.classList.toggle('active', engine.globalBP);
    el.heroCountBadge.textContent = String(ns.HEROES.length);
    syncBlindBodyClass();
  }

  function renderGameTabs() {
    el.gameTabs.innerHTML = engine.games.map((g, idx) => {
      const active = idx === engine.currentGameIndex ? 'active' : '';
      const dot = g.winner ? `<span class="win-dot ${g.winner}"></span>` : '';
      return `<button class="game-tab ${active}" data-game="${idx}">G${idx + 1}${dot}</button>`;
    }).join('');
    el.game7Banner.classList.toggle('hidden', !engine.isGame7Reset());
  }

  function renderScoreboardAndBans() {
    const g = engine.currentGame;
    const blueTeam = engine.getSideTeam('blue');
    const redTeam = engine.getSideTeam('red');
    const step = engine.getCurrentStep();

    el.blueScore.textContent = String(blueTeam.score);
    el.redScore.textContent = String(redTeam.score);
    el.btnBlueWin.classList.toggle('won', g.winner === 'blue');
    el.btnRedWin.classList.toggle('won', g.winner === 'red');

    ['blue', 'red'].forEach((side) => {
      const container = side === 'blue' ? el.blueBans : el.redBans;
      container.innerHTML = g.bans[side].map((heroId, idx) => {
        const hero = heroId ? safeHeroLookup(heroId) : null;
        const isActive = step && step.type === 'ban' && step.side === side && step.slot === idx;
        const isFlashing = lastLockedSlot && lastLockedSlot.type === 'ban' && lastLockedSlot.side === side && lastLockedSlot.slot === idx;
        const cls = ['ban-slot', hero ? 'filled' : '', isActive ? 'active-turn' : '', isFlashing ? 'just-locked' : ''].filter(Boolean).join(' ');
        const kit = hero ? getKit(hero.id) : null;
        const title = engine.format === 'FREE'
          ? (hero ? `${hero.name} (${kit.badge}) — คลิกขวาเพื่อลบ` : 'คลิกเพื่อเลือกช่องแบนนี้')
          : (hero ? `แบน: ${hero.name} (${kit.badge})` : `Ban ${idx + 1}`);

        return `
          <div class="${cls}" data-side="${side}" data-type="ban" data-slot="${idx}" title="${title}">
            ${hero ? `${ns.HeroArt.getHeroPortraitHTML(hero, 'ban')}<span class="ban-name">${hero.name}</span>` : `<span class="ban-placeholder">BAN ${idx + 1}</span>`}
          </div>`;
      }).join('');
    });

    el.phaseHud.classList.remove('turn-blue', 'turn-red', 'complete');
    if (!step) {
      el.phaseHud.classList.add('complete');
      el.phaseTitle.textContent = 'DRAFT COMPLETE';
      el.phaseSub.textContent = 'ดราฟครบ 10 ตัวเรียบร้อย!';
    } else {
      el.phaseHud.classList.add(step.side === 'blue' ? 'turn-blue' : 'turn-red');
      el.phaseTitle.textContent = step.phase;
      const sideLabel = engine.getSideLabel(step.side);
      const actionLabel = step.type === 'ban' ? 'กำลังแบน (BANNING)' : 'กำลังเลือกตัว (PICKING)';
      const aiNote = engine.isAITurn() ? ' 🧠 Grandmaster AI คิดลึก...' : '';
      el.phaseSub.textContent = `${sideLabel} ${actionLabel}${aiNote}`;
    }

    updateTimerUI();
  }

  function renderPicks() {
    const g = engine.currentGame;
    const step = engine.getCurrentStep();
    const comp = ns.AIAdvisor.compareDrafts(g.picks.blue, g.picks.red);

    el.probBlueTxt.textContent = `${comp.blueProb}%`;
    el.probRedTxt.textContent = `${comp.redProb}%`;
    el.probBlueFill.style.width = `${comp.blueProb}%`;
    updateMiniEvalBadge(comp.evalScore);

    ['blue', 'red'].forEach((side) => {
      const container = side === 'blue' ? el.bluePicks : el.redPicks;
      container.innerHTML = g.picks[side].map((heroId, idx) => {
        const hero = heroId ? safeHeroLookup(heroId) : null;
        const kit = hero ? getKit(hero.id) : null;
        const laneId = g.lanes[side][idx];
        const laneInfo = laneId ? safeLaneLookup(laneId) : null;
        const isActive = step && step.type === 'pick' && step.side === side && step.slot === idx;
        const isSwapSel = engine.swapPending && engine.swapPending.side === side && engine.swapPending.slot === idx;
        const isFlashing = lastLockedSlot && lastLockedSlot.type === 'pick' && lastLockedSlot.side === side && lastLockedSlot.slot === idx;

        const cls = ['pick-slot', hero ? 'has-splash' : '', isActive ? 'active-turn' : '', isSwapSel ? 'swap-selected' : '', isFlashing ? 'just-locked' : ''].filter(Boolean).join(' ');

        if (!hero) {
          const emptyTxt = isActive ? (step.side === 'blue' ? '🔵 เลือกฮีโร่...' : '🔴 เลือกฮีโร่...') : `PICK ${idx + 1}`;
          return `
            <div class="${cls}" data-side="${side}" data-type="pick" data-slot="${idx}">
              <div class="pick-avatar"><span class="pick-slot-num">${idx + 1}</span></div>
              <div class="pick-info">
                <div class="pick-empty-text">${emptyTxt}</div>
                <div class="pick-hero-sub">${engine.format === 'FREE' ? 'คลิกเพื่อเลือกช่องนี้' : 'รอการเลือก'}</div>
              </div>
            </div>`;
        }

        const laneBtn = laneInfo
          ? `<button class="lane-pill-btn" data-action="lane" data-side="${side}" data-slot="${idx}" style="border-color:${laneInfo.color};color:${laneInfo.color}" title="คลิกเพื่อเปลี่ยนเลน">${ns.HeroArt.getLaneIconSVG(laneId)} ${laneInfo.short}</button>`
          : '';

        return `
          <div class="${cls}" data-side="${side}" data-type="pick" data-slot="${idx}" data-hero="${hero.id}">
            ${ns.HeroArt.getHeroSplashHTML(hero)}
            <div class="pick-avatar" style="border-color:${hero.palette[2]}">
              ${ns.HeroArt.getHeroPortraitHTML(hero, 'slot')}
            </div>
            <div class="pick-info">
              <div class="pick-hero-name">${hero.name}</div>
              <div class="pick-hero-sub">
                <span class="kit-chip-inline">${kit.badge}</span>
                <span class="dmg-chip dmg-${hero.dmg}">${hero.dmg}</span>
              </div>
              <div class="pick-controls">
                ${laneBtn}
                <button class="swap-slot-btn" data-action="swap" data-side="${side}" data-slot="${idx}" title="สลับตำแหน่งฮีโร่ในทีม">⇄</button>
                <button class="swap-slot-btn" data-action="inspect" data-hero="${hero.id}" title="ดูสกิลและหน้าที่ของฮีโร่">ℹ</button>
              </div>
            </div>
          </div>`;
      }).join('');

      const teamData = side === 'blue' ? comp.blue : comp.red;
      const oppPicksIds = (side === 'blue' ? g.picks.red : g.picks.blue).filter(Boolean);
      const myHeroObjs = (g.picks[side] || []).filter(Boolean).map((id) => safeHeroLookup(id)).filter(Boolean);
      const oppHeroObjs = oppPicksIds.map((id) => safeHeroLookup(id)).filter(Boolean);
      const coh = (ns.Stockfish && typeof ns.Stockfish.evaluateGamePlanCohesion === 'function' && myHeroObjs.length >= 1)
        ? ns.Stockfish.evaluateGamePlanCohesion(myHeroObjs, oppHeroObjs)
        : null;
      const cohColor = !coh ? 'var(--text-dim)' : (coh.cohesionPct >= 72 ? '#4ade80' : (coh.cohesionPct >= 55 ? 'var(--gold)' : '#fb7185'));
      const footer = side === 'blue' ? el.blueCompFooter : el.redCompFooter;
      const laneDots = ns.LANE_ORDER.map((l) => `<span class="lane-dot-chip ${teamData.laneCov.assigned[l] ? 'ok' : ''}">${l}</span>`).join('');
      const showScore = !engine.blindSparring || engine.isDraftComplete();

      footer.innerHTML = `
        <div class="dmg-bar-mini" title="AD ${teamData.damageSplit.ad}% / AP ${teamData.damageSplit.ap}% / True ${teamData.damageSplit.trueDmg}%">
          <div class="dmg-seg-ad" style="width:${teamData.damageSplit.ad}%"></div>
          <div class="dmg-seg-ap" style="width:${teamData.damageSplit.ap}%"></div>
          <div class="dmg-seg-true" style="width:${teamData.damageSplit.trueDmg}%"></div>
        </div>
        <div class="comp-mini-row">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:4px">
            <span>AD ${teamData.damageSplit.ad}% · AP ${teamData.damageSplit.ap}%${teamData.damageSplit.trueDmg ? ` · T ${teamData.damageSplit.trueDmg}%` : ''}</span>
            <span style="display:flex;gap:6px;align-items:center">
              ${showScore && coh ? `<strong style="font-family:var(--font-display);font-size:10px;color:${cohColor}" title="${escapeHTML(`${coh.planName} (${coh.timingLabel})${coh.insuranceNote ? ' — ' + coh.insuranceNote : ''}`)}">COH ${coh.cohesionPct}%</strong>` : ''}
              <strong style="font-family:var(--font-display);color:${showScore ? 'var(--gold)' : 'var(--text-dim)'}">${showScore ? `COMP ${teamData.compScore || '-'}` : 'BLIND'}</strong>
            </span>
          </div>
          <div class="lane-dots">${laneDots}</div>
        </div>`;
    });

    lastLockedSlot = null;
  }

  function formatFactorLabels(factors) {
    if (!Array.isArray(factors) || !factors.length) return [];
    return factors
      .map((f) => (typeof f === 'string' ? f : (f && typeof f === 'object' ? (f.label || f.factor || f.text || f.detail || '') : '')))
      .filter(Boolean)
      .slice(0, 4);
  }

  function renderAIRecChips(recs, step) {
    if (shouldHideLiveHints() || !recs || !recs.length || !step) {
      el.aiRecList.innerHTML = '';
      return;
    }
    el.aiRecList.innerHTML = recs.map((r) => {
      const heroName = escapeHTML(r.hero?.name || r.hero?.id || '');
      const heroId = escapeHTML(r.hero?.id || '');
      const kitBadge = escapeHTML(r.kit?.badge || '');
      const tag = escapeHTML(r.tag || '');
      const tagCls = escapeHTML(/^[a-z0-9 _-]+$/i.test(String(r.tagCls || '')) ? r.tagCls : 'tag-blind');
      const reason = escapeHTML(r.reason || '');
      const swing = escapeHTML(r.swing ?? '0');
      const conf = Number.isFinite(Number(r.confidence)) ? `${Math.round(Number(r.confidence))}%` : '';
      const factorLabels = formatFactorLabels(r.intentFactors);
      const factorHint = factorLabels.length ? ` [${factorLabels.join(' · ')}]` : '';
      const titleTxt = escapeHTML(`${r.hero?.name || ''} (${r.kit?.badge || ''}) [${r.tag || ''} · ${conf}]: ${r.reason || ''}${factorHint}`);

      let replyLine = '';
      if (r.predictedReply && r.predictedReply.hero) {
        const isSameSide = r.predictedReply.side === step.side;
        const prefix = isSameSide ? 'ตาต่อไปจับคู่' : (r.predictedReply.type === 'ban' ? 'ศัตรูอาจแบน' : 'ศัตรูอาจสวน');
        replyLine = `<div class="ai-reply-hint">↳ ${escapeHTML(prefix)}: <strong>${escapeHTML(r.predictedReply.hero.name)}</strong></div>`;
      }
      return `
        <button class="ai-rec-chip" data-rec-hero="${heroId}" title="${titleTxt}">
          <div class="ai-rec-av">${ns.HeroArt.getHeroPortraitHTML(r.hero, 'mini')}</div>
          <div class="ai-rec-meta">
            <div class="ai-rec-top">
              <span class="ai-strat-tag ${tagCls}">${tag}</span>
              <span style="display:inline-flex;align-items:center;gap:4px;white-space:nowrap;flex-shrink:0">
                ${conf ? `<span style="font-size:9.5px;font-weight:800;color:#7dd3fc">${conf}</span>` : ''}
                <span class="ai-swing-val">+${swing}</span>
              </span>
            </div>
            <div class="ai-rec-name">${heroName} <span style="color:#7dd3fc;font-size:9.5px">· ${kitBadge}</span></div>
            <div class="ai-rec-reason">${reason}${factorLabels.length ? ` · ${escapeHTML(factorLabels.slice(0, 2).join(' '))}` : ''}</div>
            ${replyLine}
          </div>
        </button>`;
    }).join('');
  }

  function renderAICoachStrip() {
    const resolvedStyleId = ns.Stockfish && typeof ns.Stockfish.resolveEngineStyle === 'function'
      ? ns.Stockfish.resolveEngineStyle(engine)
      : 'RPL';
    const styleMeta = (ns.Stockfish && ns.Stockfish.AI_STYLES && ns.Stockfish.AI_STYLES[resolvedStyleId])
      ? ns.Stockfish.AI_STYLES[resolvedStyleId].label
      : 'RPL';
    const hideHints = shouldHideLiveHints();
    el.aiMetaBadge.textContent = engine.blindSparring && !engine.isDraftComplete()
      ? `⚔️ โหมดซ้อมจริง (ซ่อนคำใบ้)`
      : (hideHints ? `⚔️ ดวลสดกับ AI · ${styleMeta}` : `🧠 GRANDMASTER AI · ${styleMeta}`);

    const step = engine.getCurrentStep();
    if (!step) {
      el.aiTurnPrompt.textContent = 'ดราฟเสร็จสิ้น — เปิดแท็บ "วิเคราะห์ AI" ดูจำลองไฟต์ 5v5, เงื่อนไขชนะ, จิตวิทยาการแบน และตรวจดราฟได้เลย';
      el.aiPoolAlert.classList.add('hidden');
      el.mindGameBar.classList.add('hidden');
      el.aiRecList.innerHTML = '';
      return;
    }

    const sideLabel = engine.getSideLabel(step.side);
    if (hideHints) {
      el.aiTurnPrompt.textContent = engine.isAITurn()
        ? `🧠 Grandmaster AI (${sideLabel}) กำลังคิดลึกเต็มพิกัด (PVS Depth 8 Exact Solver + 14k MCTS)...`
        : `⚔️ ตาของคุณ (${sideLabel}) — ดวลสดกับ AI โปร · ปิดคำแนะนำระหว่างแข่ง (เปิดจำลอง 5v5 & ตรวจ Accuracy หลังจบเกม)`;
      el.aiPoolAlert.classList.add('hidden');
      el.mindGameBar.classList.add('hidden');
      el.aiRecList.innerHTML = '';
      return;
    }

    el.aiTurnPrompt.textContent = step.type === 'ban'
      ? `${sideLabel} วิเคราะห์เหตุผลการแบน (ตัดแผน / ปกป้องคอมพ์ / อ่านใจศัตรู):`
      : `${sideLabel} วิเคราะห์การเลือกตัว (เข้าเงื่อนไขชนะ / ทำลายแผนศัตรู / Flex):`;

    const alerts = ns.AIAdvisor.getPoolDepletionAlerts(engine, step.side);
    if (alerts.length) {
      el.aiPoolAlert.textContent = alerts[0].text;
      el.aiPoolAlert.classList.remove('hidden');
    } else {
      el.aiPoolAlert.classList.add('hidden');
    }

    renderMindGameBar(step);

    if (latestSF && latestSFKey === currentTurnKey()) {
      renderAIRecChips(latestSF.recommendations, step);
    } else {
      el.aiRecList.innerHTML = '';
    }
  }

  function matchesFilter(hero) {
    const kit = getKit(hero.id);
    if (searchQuery) {
      const q = searchQuery.toLowerCase().trim();
      const hay = `${hero.name} ${hero.th} ${kit.badge} ${kit.role} ${hero.roles.join(' ')} ${hero.lanes.join(' ')} ${hero.dmg}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (activeFilter === 'ALL') return true;
    if (activeFilter === 'AVAIL') return engine.getHeroAvailability(hero.id).ok;
    const mechFilter = ns.HeroKits.MECHANIC_FILTERS.find((m) => m.id === activeFilter);
    if (mechFilter) return mechFilter.test(hero, kit);
    return hero.lanes.includes(activeFilter);
  }

  function renderHeroGrid() {
    const filtered = ns.HEROES.filter(matchesFilter);

    filtered.sort((a, b) => {
      if (sortBy === 'kit') {
        return ns.Stockfish.getHeroKitPower(b.id) - ns.Stockfish.getHeroKitPower(a.id) || a.name.localeCompare(b.name);
      }
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      const sa = getStat(a.id);
      const sb = getStat(b.id);
      if (sortBy === 'presence') return sb.presence - sa.presence || sb.winRate - sa.winRate;
      if (sortBy === 'winRate') return sb.winRate - sa.winRate || sb.presence - sa.presence;
      return a.name.localeCompare(b.name);
    });

    if (!filtered.length) {
      el.heroGrid.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:32px;color:var(--text-dim);font-size:13px">ไม่พบฮีโร่ที่ตรงกับคำค้นหา</div>`;
      return;
    }

    el.heroGrid.innerHTML = filtered.map((hero) => {
      const kit = getKit(hero.id);
      const avail = engine.getHeroAvailability(hero.id);
      const isSelected = engine.selectedHeroId === hero.id;
      const cls = ['hero-card', !avail.ok ? 'disabled' : '', isSelected ? 'selected' : ''].filter(Boolean).join(' ');

      let stamp = '';
      if (!avail.ok && avail.reason !== 'COMPLETE') {
        const label = avail.reason === 'BANNED' ? 'BANNED' : (avail.reason === 'PICKED' ? 'PICKED' : 'USED BP');
        stamp = `<div class="hero-status-stamp ${avail.reason}">${label}</div>`;
      }

      return `
        <div class="${cls}" data-hero-id="${hero.id}" title="${hero.name} (${kit.badge}) • ${kit.role}">
          <div class="hero-card-art">
            ${ns.HeroArt.getHeroPortraitHTML(hero, 'card')}
            <span class="hero-kit-pill">${kit.badge}</span>
            <span class="hero-dmg-dot ${hero.dmg}" title="Damage: ${hero.dmg}"></span>
            ${stamp}
          </div>
          <div class="hero-card-name">${hero.name}</div>
          <div class="hero-card-stats">
            <span style="color:#94a3b8">${hero.lanes.join('/')}</span>
            <span style="color:#cbd5e1">${hero.dmg}</span>
          </div>
        </div>`;
    }).join('');
  }

  function renderLockInBar() {
    const step = engine.getCurrentStep();
    const hero = safeHeroLookup(engine.selectedHeroId);

    el.btnLockIn.classList.remove('mode-ban', 'mode-pick-blue', 'mode-pick-red');

    if (!step) {
      el.stagedPreview.innerHTML = `<div class="staged-empty">✅ ดราฟครบแล้ว — เปิดแท็บ <strong>📊 วิเคราะห์ AI</strong> เพื่อดูเงื่อนไขชนะ, จิตวิทยาการแบน และรายงานตรวจดราฟ!</div>`;
      el.btnLockIn.textContent = 'COMPLETE';
      el.btnLockIn.disabled = true;
      el.btnInspectHero.classList.add('hidden');
      el.btnRandomPick.disabled = true;
      return;
    }

    el.btnRandomPick.disabled = engine.isAITurn();

    if (step.type === 'ban') {
      el.btnLockIn.classList.add('mode-ban');
      el.btnLockIn.textContent = `LOCK BAN`;
    } else {
      el.btnLockIn.classList.add(step.side === 'blue' ? 'mode-pick-blue' : 'mode-pick-red');
      el.btnLockIn.textContent = `LOCK PICK`;
    }

    if (!hero) {
      el.stagedPreview.innerHTML = `<div class="staged-empty">คลิกเลือกฮีโร่ด้านบน (ดับเบิลคลิก หรือกด Enter เพื่อ Lock In • คลิกขวาดูความสามารถสกิล)</div>`;
      el.btnLockIn.disabled = true;
      el.btnInspectHero.classList.add('hidden');
      return;
    }

    const kit = getKit(hero.id);
    const lanesTxt = hero.lanes.map((l) => safeLaneLookup(l)?.th || l).join('/');
    const risk = shouldHideLiveHints() ? null : ns.AIAdvisor.evaluateStagedPickRisk(engine, hero.id);
    let riskHTML = '';
    if (risk) {
      const cls = risk.level === 'safe' ? 'safe-pick-hint' : 'blunder-alert';
      riskHTML = `<div class="${cls}">${risk.message}</div>`;
    }

    el.stagedPreview.innerHTML = `
      <div class="staged-av">${ns.HeroArt.getHeroPortraitHTML(hero, 'mini')}</div>
      <div class="staged-meta">
        <div class="staged-title">${hero.name} <span class="kit-chip-inline">${kit.badge}</span> <span class="dmg-chip dmg-${hero.dmg}">${hero.dmg}</span></div>
        <div class="staged-sub">เลน: ${lanesTxt} · ${kit.role}</div>
        ${riskHTML}
      </div>`;
    el.btnLockIn.disabled = engine.isAITurn();
    el.btnInspectHero.classList.remove('hidden');
  }

  // ==================== SVG 0-20 MINUTE POWER-SPIKE CHART ====================
  function buildPowerCurveSVG(bCurve, rCurve, blueLabel = 'Blue Side', redLabel = 'Red Side') {
    const W = 560, H = 155, padL = 34, padR = 16, padT = 18, padB = 26;
    const mins = ns.Stockfish.TIMELINE_MINS;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const toX = (i) => padL + (i / (mins.length - 1)) * plotW;
    const toY = (v) => padT + ((100 - Math.max(25, Math.min(100, v))) / 75) * plotH;

    const bPts = bCurve.map((v, i) => `${toX(i).toFixed(1)},${toY(v).toFixed(1)}`).join(' ');
    const rPts = rCurve.map((v, i) => `${toX(i).toFixed(1)},${toY(v).toFixed(1)}`).join(' ');

    const gridLines = [40, 60, 80, 100].map((v) => {
      const y = toY(v).toFixed(1);
      return `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="rgba(148,163,184,0.12)" stroke-dasharray="3,3"/>
              <text x="${padL - 6}" y="${Number(y) + 3}" text-anchor="end" fill="#64748b" font-size="9" font-family="Orbitron">${v}</text>`;
    }).join('');
    const xLabels = mins.map((m, i) => `<text x="${toX(i).toFixed(1)}" y="${H - 6}" text-anchor="middle" fill="#94a3b8" font-size="9.5" font-family="Orbitron">${m}m</text>`).join('');
    const bDots = bCurve.map((v, i) => `<circle cx="${toX(i).toFixed(1)}" cy="${toY(v).toFixed(1)}" r="3.5" fill="#00d2ff" stroke="#060913" stroke-width="1.5"/>`).join('');
    const rDots = rCurve.map((v, i) => `<circle cx="${toX(i).toFixed(1)}" cy="${toY(v).toFixed(1)}" r="3.5" fill="#ff2e55" stroke="#060913" stroke-width="1.5"/>`).join('');

    return `
      <svg class="power-curve-svg" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
        ${gridLines}${xLabels}
        <polyline fill="none" stroke="#00d2ff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" points="${bPts}"/>
        <polyline fill="none" stroke="#ff2e55" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" points="${rPts}"/>
        ${bDots}${rDots}
        <circle cx="${padL + 8}" cy="10" r="4" fill="#00d2ff"/><text x="${padL + 16}" y="13" fill="#00d2ff" font-size="10" font-weight="800" font-family="Orbitron">${blueLabel}</text>
        <circle cx="${padL + 104}" cy="10" r="4" fill="#ff2e55"/><text x="${padL + 112}" y="13" fill="#ff2e55" font-size="10" font-weight="800" font-family="Orbitron">${redLabel}</text>
      </svg>`;
  }

  // ==================== TAB 2: GRANDMASTER WAR ROOM ====================
  function renderAnalyticsTab() {
    const g = engine.currentGame;
    const blueLabel = engine.getSideLabel('blue');
    const redLabel = engine.getSideLabel('red');

    if (engine.blindSparring && !engine.isDraftComplete()) {
      el.analyticsContent.innerHTML = `
        <div class="an-card" style="text-align:center;padding:34px 18px;border-color:rgba(255,46,85,0.45)">
          <div style="font-size:34px;margin-bottom:8px">⚔️</div>
          <div class="an-title" style="font-size:15px">โหมดซ้อมจริงกำลังเปิดอยู่ (Blind Sparring)</div>
          <p style="font-size:13px;color:var(--text-muted);max-width:440px;margin:0 auto 14px;line-height:1.55">
            ระบบซ่อนการวิเคราะห์ไว้ชั่วคราวเพื่อให้คุณดราฟสู้กับ Grandmaster AI ด้วยฝีมือตัวเอง 100% — พอครบ 10 ตัว ระบบจะปลดล็อก <strong>เงื่อนไขชัยชนะ, จิตวิทยาการแบน, กราฟ 0–20 นาที และรายงานตรวจดราฟ</strong> ให้อัตโนมัติ!
          </p>
          <button id="btnDisableBlindNow" class="act-btn gold-btn">ปิดโหมดซ้อมจริงเพื่อดูผลทันที</button>
        </div>`;
      const b = $('btnDisableBlindNow');
      if (b) b.addEventListener('click', () => { engine.blindSparring = false; renderAll(); });
      return;
    }

    const comp = ns.AIAdvisor.compareDrafts(g.picks.blue, g.picks.red);
    const sf = comp.stockfish;

    // 1. Match Simulator Banner
    let simBannerHTML = '';
    if (engine.isDraftComplete()) {
      const hasNextGame = engine.currentGameIndex < engine.games.length - 1;
      const simRes = g.simResult;
      simBannerHTML = `
        <div class="sim-banner">
          <div>
            <div style="font-family:var(--font-display);font-size:12px;font-weight:900;color:#fef08a">
              ${simRes ? `🏆 ผลจำลองเกม ${engine.currentGameIndex + 1}: ${escapeHTML(simRes.headline)}` : `⚔️ ดราฟเกมที่ ${engine.currentGameIndex + 1} เสร็จสมบูรณ์!`}
            </div>
            <div style="font-size:11.5px;color:#e2e8f0;margin-top:2px">
              ${simRes ? `MVP: <strong>${escapeHTML(simRes.mvp)}</strong> · เวลาจบเกม ${escapeHTML(simRes.duration)} (โอกาสชนะตามคอมพ์ ${escapeHTML(simRes.winProbUsed)}%)` : 'กดปุ่มเพื่อจำลองผลการแข่งขันจากเงื่อนไขคอมพ์และไปดราฟเกมถัดไปพร้อมล็อก Global BP!'}
            </div>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            <button id="btnSimulateMatch" class="act-btn gold-btn">🎲 ${simRes ? 'จำลองผลใหม่' : 'จำลองผลแข่งเกมนี้'}</button>
            ${hasNextGame ? `<button id="btnNextSeriesGame" class="act-btn" style="border-color:var(--blue);color:var(--blue)">➡ ไปเกม ${engine.currentGameIndex + 2} (Global BP)</button>` : ''}
          </div>
        </div>`;
    }

    // 2. Conditional Win-Condition & Pro Comp Blueprint Cards
    function renderConditionalCard(data, sideLabel, sideColor) {
      const blueprints = data.compBlueprints?.activeBlueprints || [];
      const bpHTML = blueprints.slice(0, 2).map((bp) => {
        const isComp = bp.status === 'COMPLETE';
        const statusTxt = isComp
          ? `<span style="color:#4ade80;font-weight:800">🧩 คอมพ์ครบสูตร (+${bp.delta})</span>`
          : `<span style="color:#7dd3fc;font-weight:800">🧩 กำลังก่อคอมพ์ (+${bp.delta})</span>`;
        return `
          <div class="cond-plan-card ${isComp ? 'MET' : 'PARTIAL'}">
            <div style="display:flex;justify-content:space-between;gap:6px;margin-bottom:2px">
              <strong style="color:#fff">${escapeHTML(bp.name)}</strong>
              ${statusTxt}
            </div>
            <div style="font-size:11px;color:#cbd5e1">${escapeHTML(bp.desc)}</div>
          </div>`;
      }).join('');

      const plans = data.conditional?.activePlans || [];
      const plansHTML = plans.map((p) => {
        const badge = p.status === 'MET'
          ? `<span style="color:#4ade80;font-weight:800">✅ เข้าเงื่อนไขครบ (+${p.delta})</span>`
          : (p.status === 'BROKEN'
            ? `<span style="color:#fb7185;font-weight:800">❌ โดนทำลายแผน (${p.delta})</span>`
            : `<span style="color:#fde68a;font-weight:800">⚠️ ยังขาดเงื่อนไข (+${p.delta})</span>`);
        const condList = p.conditions.map((c) => `<div style="font-size:10.5px;color:${c.met ? '#86efac' : '#fde68a'};margin-top:2px">${c.met ? '✓' : '○'} ${c.label}</div>`).join('');
        const killerList = p.killers.map((k) => `<div style="font-size:10.5px;color:#fda4af;margin-top:2px">💥 ${k.label}</div>`).join('');
        return `
          <div class="cond-plan-card ${p.status}">
            <div style="display:flex;justify-content:space-between;gap:6px;margin-bottom:2px">
              <strong style="color:#fff">${p.name}</strong>
              ${badge}
            </div>
            <div style="font-size:11px;color:#cbd5e1;margin-bottom:3px">${p.summary}</div>
            ${condList}${killerList}
          </div>`;
      }).join('');

      const body = (bpHTML || plansHTML)
        ? `${bpHTML}${plansHTML}`
        : `<div class="note-item info">ยังไม่มีแผนเงื่อนไขเฉพาะตัวที่เปิดทำงาน — เพิ่มตัวคอมโบหรือแกนคอมพ์เพื่อปลดล็อกเงื่อนไขชนะ</div>`;

      return `
        <div class="an-card" style="border-top:2px solid ${sideColor}">
          <div class="an-title" style="color:${sideColor}">🎯 แผนคอมพ์ & เงื่อนไขชัยชนะของ ${sideLabel}</div>
          ${body}
        </div>`;
    }

    // 3. Mind-Game & Ban Psychology Analysis (NEW!)
    const blueMind = ns.MindGame.analyzeOpponentMind(g.bans.blue, g.picks.blue, g.picks.red, g.bans.red);
    const redMind = ns.MindGame.analyzeOpponentMind(g.bans.red, g.picks.red, g.picks.blue, g.bans.blue);

    function renderMindBox(mind, sideLabel, sideColor, sideBans, sidePicks, enemyPicks, enemyBans) {
      const clues = mind.banClues.map((c) => `<div style="font-size:11px;color:#e2e8f0;margin-top:3px">• ${escapeHTML(c.text)}</div>`).join('')
        || '<div style="font-size:11px;color:var(--text-dim)">ยังไม่มีข้อมูลแบน</div>';
      let pivotNoteHTML = '';
      const validPicks = (sidePicks || []).filter(Boolean);
      const validBans = (sideBans || []).filter(Boolean);
      if (validPicks.length >= 4 && validBans.length >= 2 && mind.baitProb < 55) {
        const earlyMind = ns.MindGame.analyzeOpponentMind(validBans.slice(0, 2), validPicks.slice(0, 3), (enemyPicks || []).filter(Boolean).slice(0, 3), (enemyBans || []).filter(Boolean).slice(0, 2));
        if (earlyMind.baitProb >= 55) {
          pivotNoteHTML = `<div class="note-item warn" style="font-size:11px">🎭 Phase 1 แบนหลอก ${escapeHTML(earlyMind.baitProb)}% (${escapeHTML(earlyMind.topIntent.name)}) → พลิกแผนใน Phase 2!</div>`;
        }
      }
      return `
        <div class="an-card" style="border-top:2px solid ${sideColor}">
          <div class="an-title" style="color:${sideColor}">🧠 จิตวิทยาการแบน-เลือกของ ${escapeHTML(sideLabel)}</div>
          <div style="font-size:12px;margin-bottom:4px">
            แผนหลักที่อ่านได้: <strong style="color:#fde68a">${escapeHTML(mind.topIntent.name)} (${escapeHTML(mind.topIntent.prob)}%)</strong>
          </div>
          <div class="note-item ${mind.baitProb >= 55 ? 'warn' : 'info'}" style="font-size:11px">${escapeHTML(mind.baitNote)}</div>
          ${pivotNoteHTML}
          ${clues}
        </div>`;
    }

    // 4. 12-Axis Bars
    const stat12Defs = [
      ['early', 'ต้นเกม / Invade (0–4m)'],
      ['mid', 'กลางเกม / Tempo (5–12m)'],
      ['late', 'เลทเกม / Full Build (15m+)'],
      ['teamfight', 'ทีมไฟต์ 5v5 (Teamfight)'],
      ['cc', 'ซีซี / ล็อกเป้าหมาย (CC)'],
      ['mobility', 'ความพริ้ว / โถมล้วง'],
      ['tank', 'แนวหน้า / เช็กพุ่มปลอดภัย'],
      ['waveClear', 'เคลียร์เวฟ / กันป้อมบ้าน'],
      ['objective', 'ตีมังกร / ดาร์กสเลเยอร์'],
      ['siege', 'ดันป้อม / ชิง High Ground'],
      ['vision', 'เปิดแมพ / กันตัวหายตัว'],
      ['peel', 'เซฟแครี่ / กันตัวล้วง (Peel)']
    ];
    const barsHTML = stat12Defs.map(([k, label]) => `
      <div class="stat-compare-row">
        <span class="stat-num-b">${sf.b12[k]}</span>
        <div class="stat-track left"><div class="stat-fill-b" style="width:${sf.b12[k]}%"></div></div>
        <span class="stat-label-mid" style="font-size:10.5px">${label}</span>
        <div class="stat-track"><div class="stat-fill-r" style="width:${sf.r12[k]}%"></div></div>
        <span class="stat-num-r">${sf.r12[k]}</span>
      </div>`).join('');

    // 5. Power Curve
    let spikeNote = 'เส้นพลังทั้งสองฝั่งใกล้เคียงกันตลอด 20 นาที — ตัดสินกันที่จังหวะไฟต์และการคุมออบเจ็กต์';
    if (sf.earlyGap >= 9) spikeNote = `⚠️ <strong>Early Dead-Window ของ ${redLabel}:</strong> นาที 2–8 ฝั่ง ${blueLabel} แรงกว่า +${sf.earlyGap} แต้ม ต้องบุกป่าเร่งปิดเกม!`;
    else if (sf.earlyGap <= -9) spikeNote = `⚠️ <strong>Early Dead-Window ของ ${blueLabel}:</strong> นาที 2–8 ฝั่ง ${redLabel} แรงกว่า +${Math.abs(sf.earlyGap)} แต้ม ระวังโดนบุกป่า!`;
    else if (sf.lateGap >= 8) spikeNote = `📈 <strong>Late Scaling:</strong> นาที 17–20 ฝั่ง ${blueLabel} สเกลแรงกว่า +${sf.lateGap} แต้ม`;
    else if (sf.lateGap <= -8) spikeNote = `📈 <strong>Late Scaling:</strong> นาที 17–20 ฝั่ง ${redLabel} สเกลแรงกว่า +${Math.abs(sf.lateGap)} แต้ม`;

    // 6. Archetype & 5v5 Lane Duels
    const archBadgeStyle = sf.archEdge > 2 ? 'background:rgba(0,210,255,0.2);color:var(--blue);border:1px solid var(--blue)'
      : (sf.archEdge < -2 ? 'background:rgba(255,46,85,0.2);color:var(--red);border:1px solid var(--red)'
      : 'background:rgba(148,163,184,0.14);color:#cbd5e1;border:1px solid var(--border-subtle)');
    const archBadgeTxt = sf.archEdge > 2 ? `${blueLabel} ชนะทาง +${sf.archEdge}` : (sf.archEdge < -2 ? `${redLabel} ชนะทาง +${Math.abs(sf.archEdge)}` : 'สูสี (NEUTRAL)');

    const laneRowsHTML = sf.laneMatchups.map((m) => {
      const laneMeta = safeLaneLookup(m.lane) || { color: '#94a3b8' };
      const badgeStyle = m.diff >= 4 ? 'background:rgba(0,210,255,0.22);color:var(--blue)'
        : (m.diff <= -4 ? 'background:rgba(255,46,85,0.22);color:var(--red)'
        : 'background:rgba(148,163,184,0.14);color:#cbd5e1');
      return `
        <div class="lane-duel-row">
          <div class="lane-duel-side">
            <div class="lane-duel-av">${m.blue ? ns.HeroArt.getHeroPortraitHTML(m.blue, 'mini') : ''}</div>
            <div style="min-width:0">
              <div style="font-size:12px;font-weight:800;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${m.blue ? m.blue.name : '—'}</div>
              <div style="font-size:9.5px;color:var(--text-dim)">${m.blue ? `${getKit(m.blue.id).badge} · ${m.blue.dmg}` : 'ยังไม่มีตัว'}</div>
            </div>
          </div>
          <div class="lane-duel-mid">
            <span style="font-family:var(--font-display);font-size:10px;font-weight:900;color:${laneMeta.color}">${m.lane}</span>
            <span class="lane-duel-badge" style="${badgeStyle}">${m.verdict}</span>
          </div>
          <div class="lane-duel-side red">
            <div class="lane-duel-av">${m.red ? ns.HeroArt.getHeroPortraitHTML(m.red, 'mini') : ''}</div>
            <div style="min-width:0">
              <div style="font-size:12px;font-weight:800;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${m.red ? m.red.name : '—'}</div>
              <div style="font-size:9.5px;color:var(--text-dim)">${m.red ? `${getKit(m.red.id).badge} · ${m.red.dmg}` : 'ยังไม่มีตัว'}</div>
            </div>
          </div>
        </div>`;
    }).join('');

    // 7. Chess.com Draft Accuracy Review
    const moveLog = g.moveLog || [];
    let reviewCardHTML = '';
    if (moveLog.length) {
      const bMoves = moveLog.filter((m) => m.side === 'blue');
      const rMoves = moveLog.filter((m) => m.side === 'red');
      const avgAcc = (arr) => arr.length ? Math.round(arr.reduce((s, m) => s + (Number.isFinite(Number(m.acc)) ? Number(m.acc) : 85), 0) / arr.length) : '-';
      const moveRows = moveLog.map((m, idx) => {
        const played = safeHeroLookup(m.heroId);
        const best = safeHeroLookup(m.bestHeroId);
        const sideTag = m.side === 'blue' ? `<span style="color:var(--blue);font-weight:800">${escapeHTML(blueLabel)}</span>` : `<span style="color:var(--red);font-weight:800">${escapeHTML(redLabel)}</span>`;
        const altTxt = (best && m.bestHeroId !== m.heroId && m.loss > 2.0)
          ? `<span style="color:#fde68a">แนะนำ: ${escapeHTML(best.name)}</span>`
          : `<span style="color:#4ade80">ตรงใจ Grandmaster</span>`;
        const reasonTxt = m.reason || m.reviewMeta?.reason || '';
        const tagTxt = m.tag || m.reviewMeta?.tag || m.bestTag || '';
        const factorLabels = formatFactorLabels(m.intentFactors || m.reviewMeta?.intentFactors);
        const factorsHTML = factorLabels.length
          ? `<div style="display:flex;flex-wrap:wrap;gap:3px;margin-top:3px">${factorLabels.map((fl) => `<span style="font-size:9.5px;padding:1px 5px;border-radius:4px;background:rgba(148,163,184,0.16);color:#e2e8f0">${escapeHTML(fl)}</span>`).join('')}</div>`
          : '';
        const tagHTML = tagTxt ? `<span style="font-size:10px;font-weight:700;color:#7dd3fc;margin-right:4px">[${escapeHTML(tagTxt)}]</span>` : '';
        return `
          <tr>
            <td style="text-align:left;color:var(--text-dim)">#${idx + 1}</td>
            <td style="text-align:left">${sideTag} <span style="font-size:10px;color:var(--text-dim)">${m.type === 'ban' ? 'BAN' : 'PICK'}</span></td>
            <td style="text-align:left;font-weight:800;color:#fff">${played ? escapeHTML(played.name) : escapeHTML(m.heroId)}</td>
            <td class="mv-reason" style="white-space:normal;min-width:190px;max-width:340px;text-align:left;font-size:11px;line-height:1.35;color:#cbd5e1">
              ${(tagHTML || reasonTxt) ? `<div>${tagHTML}${escapeHTML(reasonTxt || '—')}</div>` : '<span style="color:var(--text-dim)">—</span>'}
              ${factorsHTML}
            </td>
            <td><span class="mv-badge ${escapeHTML(m.cls)}">${escapeHTML(m.symbol)} ${escapeHTML(m.label)}</span></td>
            <td style="text-align:right;font-size:11px">${altTxt}</td>
          </tr>`;
      }).join('');

      reviewCardHTML = `
        <div class="an-card">
          <div class="an-title">📋 CHESS.COM-STYLE DRAFT ACCURACY REVIEW</div>
          <div class="review-acc-grid">
            <div class="acc-box" style="border-left:3px solid var(--blue)">
              <div><div style="font-size:11px;font-weight:800;color:var(--blue)">${escapeHTML(blueLabel)} ACCURACY</div><div style="font-size:10.5px;color:var(--text-muted)">${bMoves.length} moves</div></div>
              <div class="acc-pct" style="color:var(--blue)">${avgAcc(bMoves)}%</div>
            </div>
            <div class="acc-box" style="border-right:3px solid var(--red)">
              <div class="acc-pct" style="color:var(--red)">${avgAcc(rMoves)}%</div>
              <div style="text-align:right"><div style="font-size:11px;font-weight:800;color:var(--red)">${escapeHTML(redLabel)} ACCURACY</div><div style="font-size:10.5px;color:var(--text-muted)">${rMoves.length} moves</div></div>
            </div>
          </div>
          <div class="pro-table-wrap" style="max-height:240px;overflow-y:auto">
            <table class="pro-table">
              <thead><tr><th style="text-align:left">#</th><th style="text-align:left">TURN</th><th style="text-align:left">PLAYED</th><th style="text-align:left">REASON / INTENT</th><th>GRADE</th><th>GRANDMASTER BEST</th></tr></thead>
              <tbody>${moveRows}</tbody>
            </table>
          </div>
        </div>`;
    }

    // 8. Team Counter-Items & Notes
    function buildTeamNotes(data, sideLabel, sideColor, sideKey) {
      const items = [];
      ns.AIAdvisor.getPoolDepletionAlerts(engine, sideKey).forEach((a) => items.push(`<div class="note-item warn">${a.text}</div>`));
      data.synergies.forEach((s) => {
        const ha = safeHeroLookup(s.a);
        const hb = safeHeroLookup(s.b);
        items.push(`<div class="note-item synergy">✨ <strong>คอมโบ ${ha ? ha.name : escapeHTML(s.a)} + ${hb ? hb.name : escapeHTML(s.b)}:</strong> ${s.reason}</div>`);
      });
      data.counters.forEach((c) => {
        const ch = safeHeroLookup(c.hero);
        const targetsTxt = c.targets.map((id) => safeHeroLookup(id)?.name || escapeHTML(id)).join(', ');
        items.push(`<div class="note-item counter">⚔️ <strong>${ch ? ch.name : escapeHTML(c.hero)} แก้ทาง ${targetsTxt}:</strong> ${c.reason}</div>`);
      });
      data.notes.forEach((n) => items.push(`<div class="note-item ${n.type}">${n.type === 'good' ? '✅' : '⚠️'} ${n.text}</div>`));
      const ciHTML = data.counterItems.length
        ? `<div style="margin-top:8px"><div style="font-size:11px;font-weight:800;color:var(--gold);margin-bottom:4px">🛡️ ไอเทมแก้ทางแนะนำ (VS ฝั่งตรงข้าม)</div>${data.counterItems.map((ci) => `<div class="item-chip-row"><strong>${ci.item}</strong> (${ci.th})<div style="font-size:10.5px;color:var(--text-muted)">${ci.reason}</div></div>`).join('')}</div>`
        : '';
      return `
        <div class="an-card" style="border-top:2px solid ${sideColor}">
          <div class="an-title" style="color:${sideColor}">${sideLabel} — จุดแข็ง-จุดอ่อน & ไอเทมแก้ทาง</div>
          ${items.join('') || '<div class="note-item info">เลือกฮีโร่เพื่อเริ่มวิเคราะห์</div>'}
          ${ciHTML}
        </div>`;
    }

    // 2b. Game-Plan Cohesion & Adaptive Insurance Breakdown
    const bHeroList = g.picks.blue.filter(Boolean).map((id) => safeHeroLookup(id)).filter(Boolean);
    const rHeroList = g.picks.red.filter(Boolean).map((id) => safeHeroLookup(id)).filter(Boolean);
    const blueCoh = ns.Stockfish.evaluateGamePlanCohesion(bHeroList, rHeroList);
    const redCoh = ns.Stockfish.evaluateGamePlanCohesion(rHeroList, bHeroList);

    function renderCohesionCard(coh, sideLabel, sideColor) {
      const pctColor = coh.cohesionPct >= 72 ? '#4ade80' : (coh.cohesionPct >= 55 ? 'var(--gold)' : '#fb7185');
      const metHTML = coh.metNotes.map((m) => `<div style="font-size:11px;color:#86efac;margin-top:2px">✅ ${escapeHTML(m)}</div>`).join('');
      const clashHTML = coh.clashNotes.map((c) => `<div style="font-size:11px;color:#fda4af;margin-top:2px">⚠️ ${escapeHTML(c)}</div>`).join('');
      const insHTML = coh.insuranceNote
        ? `<div class="note-item ${coh.insuranceMet ? 'good' : 'warn'}" style="font-size:11px;margin-top:5px">${escapeHTML(coh.insuranceNote)}</div>`
        : '';
      return `
        <div class="an-card" style="border-top:2px solid ${sideColor}">
          <div class="an-title" style="color:${sideColor};display:flex;justify-content:space-between;align-items:center;gap:6px">
            <span>🧩 ความกลมกลืนแผนเกม (${escapeHTML(sideLabel)})</span>
            <strong style="font-family:var(--font-display);font-size:13px;color:${pctColor}">COHESION ${coh.cohesionPct}%</strong>
          </div>
          <div style="display:flex;justify-content:space-between;font-size:11.5px;margin-bottom:4px">
            <strong style="color:#fff">${escapeHTML(coh.planName)}</strong>
            <span style="color:var(--text-muted)">${escapeHTML(coh.timingLabel)}</span>
          </div>
          <div style="height:6px;border-radius:99px;background:rgba(255,255,255,0.08);overflow:hidden;margin-bottom:6px">
            <div style="height:100%;width:${coh.cohesionPct}%;background:${pctColor};border-radius:99px"></div>
          </div>
          ${metHTML}${clashHTML}${insHTML}
          ${(!metHTML && !clashHTML && !insHTML) ? '<div style="font-size:11px;color:var(--text-dim)">เลือกฮีโร่ 2+ ตัวเพื่อตรวจความกลมกลืนของจังหวะเกมและตัวประกัน</div>' : ''}
        </div>`;
    }

    // 2c. Pro In-Game Execution Playbook (0–20m Macro Coaching based on RPL/AIC pro guides)
    const bluePlaybook = (ns.Stockfish && typeof ns.Stockfish.buildProExecutionPlaybook === 'function')
      ? ns.Stockfish.buildProExecutionPlaybook(bHeroList, rHeroList)
      : null;
    const redPlaybook = (ns.Stockfish && typeof ns.Stockfish.buildProExecutionPlaybook === 'function')
      ? ns.Stockfish.buildProExecutionPlaybook(rHeroList, bHeroList)
      : null;

    function renderPlaybookCard(pb, sideLabel, sideColor) {
      if (!pb) {
        return `
          <div class="an-card" style="border-top:2px solid ${sideColor}">
            <div class="an-title" style="color:${sideColor}">📋 คู่มือเดินเกม 0–20 นาที (${escapeHTML(sideLabel)})</div>
            <div style="font-size:11px;color:var(--text-dim)">เลือกฮีโร่ 2+ ตัวเพื่อสร้างแผนเดินเกมจริง (เวฟ 1 · เช็กพุ่ม · เกมนำ/เกมตาม · ปิดบ้าน)</div>
          </div>`;
      }
      return `
        <div class="an-card" style="border-top:2px solid ${sideColor}">
          <div class="an-title" style="color:${sideColor}">📋 คู่มือเดินเกม 0–20 นาทีแบบนักแข่ง (${escapeHTML(sideLabel)})</div>
          <div style="font-size:11px;line-height:1.5;display:flex;flex-direction:column;gap:5px">
            <div style="padding:5px 7px;border-radius:6px;background:rgba(56,189,248,0.08);border-left:2px solid #38bdf8">
              <strong style="color:#7dd3fc">⏱️ 0–4 นาที (เวฟ 1 & ป่าต้นเกม):</strong> <span style="color:#e2e8f0">${escapeHTML(pb.earlyWaveTip)}</span>
            </div>
            <div style="padding:5px 7px;border-radius:6px;background:rgba(168,85,247,0.08);border-left:2px solid #c084fc">
              <strong style="color:#e9d5ff">👁️ เช็กพุ่ม & วิชั่น:</strong> <span style="color:#e2e8f0">${escapeHTML(pb.bushTip)}</span>
            </div>
            <div style="padding:5px 7px;border-radius:6px;background:rgba(74,222,128,0.07);border-left:2px solid #4ade80">
              <strong style="color:#86efac">📈 4–12 นาที (เกมนำ):</strong> <span style="color:#e2e8f0">${escapeHTML(pb.leadTip)}</span>
            </div>
            <div style="padding:5px 7px;border-radius:6px;background:rgba(245,158,11,0.08);border-left:2px solid #f59e0b">
              <strong style="color:#fde68a">🛡️ 4–12 นาที (เกมตาม):</strong> <span style="color:#e2e8f0">${escapeHTML(pb.followTip)}</span>
            </div>
            <div style="padding:5px 7px;border-radius:6px;background:rgba(255,46,85,0.08);border-left:2px solid #fb7185">
              <strong style="color:#fda4af">🏆 14+ นาที (ไฟต์ดาร์ก & ตีบ้าน):</strong> <span style="color:#e2e8f0">${escapeHTML(pb.lateTip)}</span>
            </div>
            ${pb.economyTip ? `<div style="padding:5px 7px;border-radius:6px;background:rgba(234,179,8,0.08);border-left:2px solid #eab308">
              <strong style="color:#fef08a">💰 เศรษฐกิจ / บัฟฟ้า / โยกข้าง:</strong> <span style="color:#e2e8f0">${escapeHTML(pb.economyTip)}</span>
            </div>` : ''}
          </div>
        </div>`;
    }

    // 2a. First-Principles 5v5 Combat Physics Simulation Breakdown (Early 0-5m / Mid 6-13m / Late 14-20m)
    const bluePickIdsClean = g.picks.blue.filter(Boolean);
    const redPickIdsClean = g.picks.red.filter(Boolean);
    const combatSim = (ns.CombatSim && bluePickIdsClean.length >= 1 && redPickIdsClean.length >= 1)
      ? ns.CombatSim.simulate5v5Matchup(bluePickIdsClean, redPickIdsClean)
      : null;

    function fmtPhaseEdge(val) {
      if (val >= 2.0) return { txt: `${blueLabel} +${val.toFixed(1)}`, color: 'var(--blue)' };
      if (val <= -2.0) return { txt: `${redLabel} +${Math.abs(val).toFixed(1)}`, color: 'var(--red)' };
      return { txt: 'สูสี (Even)', color: '#cbd5e1' };
    }

    let combatSimCardHTML = '';
    if (combatSim) {
      const eP = fmtPhaseEdge(combatSim.earlyEdge);
      const mP = fmtPhaseEdge(combatSim.midEdge);
      const lP = fmtPhaseEdge(combatSim.lateEdge);
      const netP = fmtPhaseEdge(combatSim.netBlue);
      const bReasons = combatSim.reasonsBlue.length
        ? combatSim.reasonsBlue.map((r) => `<div style="font-size:11px;color:#bae6fd;margin-top:3px">⚡ ${escapeHTML(r)}</div>`).join('')
        : '<div style="font-size:11px;color:var(--text-dim)">ยังไม่มีกลไกได้เปรียบชัดเจน</div>';
      const rReasons = combatSim.reasonsRed.length
        ? combatSim.reasonsRed.map((r) => `<div style="font-size:11px;color:#fecdd3;margin-top:3px">⚡ ${escapeHTML(r)}</div>`).join('')
        : '<div style="font-size:11px;color:var(--text-dim)">ยังไม่มีกลไกได้เปรียบชัดเจน</div>';

      const diag = combatSim.diagnostics || {};
      const fmtSmallEdge = (v) => v >= 0.6 ? `${blueLabel} +${v.toFixed(1)}` : (v <= -0.6 ? `${redLabel} +${Math.abs(v).toFixed(1)}` : 'สูสี');
      const fmtDiagPills = (d) => {
        if (!d) return '';
        const pills = [];
        if (d.goldConflict) pills.push(`<span style="color:#fda4af">⚠️ แย่งฟาร์ม (${d.goldGreedy} ตัวเลท)</span>`);
        else if (d.goldGreedy >= 1) pills.push(`<span style="color:#86efac">💰 ปั้นแครี่หลักลงตัว (${d.goldGreedy}${d.goldAccel ? '+เร่งทอง' : ''})</span>`);
        if (d.blueBuffConflict) pills.push(`<span style="color:#fde68a">🔵 แย่งบัฟฟ้า (JGL+MID)</span>`);
        if (d.squishySupUnprotected) pills.push(`<span style="color:#fda4af">⚠️ ซัพบางขาดแนวหน้า DSL/JGL</span>`);
        else if (d.hasSquishySup && d.nonSupFrontlines >= 1) pills.push(`<span style="color:#86efac">🛡️ ซัพบางมีแนวหน้าค้ำ (${d.nonSupFrontlines})</span>`);
        const styleLine = d.teamStyle
          ? `<div style="margin-top:6px;padding:4px 7px;border-radius:6px;background:rgba(15,23,42,0.55);font-size:10.5px;color:#e2e8f0"><strong>${escapeHTML(d.teamStyle.label)}</strong><div style="font-size:10px;color:#94a3b8">↳ แนวทางแก้: ${escapeHTML(d.teamStyle.counterTip)}</div></div>`
          : '';
        const pillsLine = pills.length
          ? `<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px;font-size:10px;font-weight:700">${pills.join(' · ')}</div>`
          : '';
        return `${pillsLine}${styleLine}`;
      };

      combatSimCardHTML = `
        <div class="an-card" style="border-top:2px solid #a855f7">
          <div class="an-title" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px">
            <span>⚔️ จำลองการต่อสู้ 5v5 จากกลไกจริง (First-Principles Physics Sim)</span>
            <strong style="font-family:var(--font-display);font-size:12px;color:${netP.color}">5v5 NET: ${escapeHTML(netP.txt)}</strong>
          </div>
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:8px">
            <div style="padding:7px 9px;border-radius:8px;background:rgba(15,23,42,0.75);border:1px solid rgba(148,163,184,0.18);text-align:center">
              <div style="font-size:10px;color:var(--text-muted);font-weight:700">EARLY (0–5 นาที)</div>
              <div style="font-size:12px;font-weight:900;color:${eP.color};margin-top:2px">${escapeHTML(eP.txt)}</div>
            </div>
            <div style="padding:7px 9px;border-radius:8px;background:rgba(15,23,42,0.75);border:1px solid rgba(148,163,184,0.18);text-align:center">
              <div style="font-size:10px;color:var(--text-muted);font-weight:700">MID (6–13 นาที)</div>
              <div style="font-size:12px;font-weight:900;color:${mP.color};margin-top:2px">${escapeHTML(mP.txt)}</div>
            </div>
            <div style="padding:7px 9px;border-radius:8px;background:rgba(15,23,42,0.75);border:1px solid rgba(148,163,184,0.18);text-align:center">
              <div style="font-size:10px;color:var(--text-muted);font-weight:700">LATE (14–20 นาที)</div>
              <div style="font-size:12px;font-weight:900;color:${lP.color};margin-top:2px">${escapeHTML(lP.txt)}</div>
            </div>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:8px;justify-content:space-between;padding:6px 10px;margin-bottom:8px;border-radius:7px;background:rgba(168,85,247,0.08);border:1px solid rgba(168,85,247,0.22);font-size:10.5px;color:#e2e8f0">
            <span>🔺 <strong>สามเหลี่ยม 3v3 (MID+JGL+SUP):</strong> <strong style="color:#fde68a">${escapeHTML(fmtSmallEdge(diag.triangleEdge || 0))}</strong></span>
            <span>🏃 <strong>โยกเวฟข้าง DSL (Proxy Tempo):</strong> <strong style="color:#7dd3fc">${escapeHTML(fmtSmallEdge(diag.dslSideEdge || 0))}</strong></span>
          </div>
          <div class="notes-grid" style="margin-bottom:0">
            <div style="padding:8px 10px;border-radius:8px;background:rgba(0,210,255,0.06);border-left:2px solid var(--blue)">
              <div style="font-size:11px;font-weight:800;color:var(--blue);margin-bottom:3px">🔵 กลไกที่ได้เปรียบของ ${escapeHTML(blueLabel)}</div>
              ${bReasons}
              ${fmtDiagPills(diag.blue)}
            </div>
            <div style="padding:8px 10px;border-radius:8px;background:rgba(255,46,85,0.06);border-left:2px solid var(--red)">
              <div style="font-size:11px;font-weight:800;color:var(--red);margin-bottom:3px">🔴 กลไกที่ได้เปรียบของ ${escapeHTML(redLabel)}</div>
              ${rReasons}
              ${fmtDiagPills(diag.red)}
            </div>
          </div>
        </div>`;
    }

    // 2a-bis. Championship Pro Coach Draft Structure Card (Blue B1/Flex vs Red R1+R2/R5 & Global BP Pinch)
    const coachStruct = (ns.Stockfish && typeof ns.Stockfish.analyzeProCoachDraftStructure === 'function' && (bluePickIdsClean.length >= 1 || redPickIdsClean.length >= 1))
      ? ns.Stockfish.analyzeProCoachDraftStructure(engine)
      : null;
    let coachStructCardHTML = '';
    if (coachStruct && (coachStruct.bluePoints.length || coachStruct.redPoints.length)) {
      const bPts = coachStruct.bluePoints.map((p) => `<div style="font-size:11px;color:#e0f2fe;margin-top:3px">• ${escapeHTML(p)}</div>`).join('')
        || '<div style="font-size:11px;color:var(--text-dim)">รอเปิด B1</div>';
      const rPts = coachStruct.redPoints.map((p) => `<div style="font-size:11px;color:#ffe4e6;margin-top:3px">• ${escapeHTML(p)}</div>`).join('')
        || '<div style="font-size:11px;color:var(--text-dim)">รอเปิด R1+R2</div>';
      const pinchHTML = coachStruct.pinchAlerts.length
        ? `<div style="margin-top:8px;padding:6px 9px;border-radius:7px;background:rgba(245,158,11,0.12);border:1px solid rgba(245,158,11,0.35);font-size:11px;color:#fde68a">${coachStruct.pinchAlerts.map((a) => escapeHTML(a)).join('<br>')}</div>`
        : '';
      coachStructCardHTML = `
        <div class="an-card" style="border-top:2px solid var(--gold)">
          <div class="an-title" style="color:var(--gold)">🏆 มุมมองโค้ชดราฟต์ (Blue B1/Flex vs Red R1–R2/R5 & Global BP)</div>
          <div class="notes-grid" style="margin-bottom:0">
            <div style="padding:7px 9px;border-radius:7px;background:rgba(0,210,255,0.05);border-left:2px solid var(--blue)">
              <div style="font-size:11px;font-weight:800;color:var(--blue);margin-bottom:2px">🔵 แผนฝั่ง ${escapeHTML(blueLabel)} (First Pick / Flex)</div>
              ${bPts}
            </div>
            <div style="padding:7px 9px;border-radius:7px;background:rgba(255,46,85,0.05);border-left:2px solid var(--red)">
              <div style="font-size:11px;font-weight:800;color:var(--red);margin-bottom:2px">🔴 แผนฝั่ง ${escapeHTML(redLabel)} (Double-Pick / Last Pick R5)</div>
              ${rPts}
            </div>
          </div>
          ${pinchHTML}
        </div>`;
    }

    // 2a-ter. Per-Hero Challenger Spell (Purify/Flicker), Counter-Items & Early Lane-Swap Simulation Card
    const laneSwapSim = (ns.CombatSim && typeof ns.CombatSim.evaluateEarlyLaneSwap === 'function' && bluePickIdsClean.length >= 2 && redPickIdsClean.length >= 2)
      ? ns.CombatSim.evaluateEarlyLaneSwap(bluePickIdsClean, redPickIdsClean)
      : null;
    const blueItemGuide = (ns.CombatSim && typeof ns.CombatSim.buildHeroItemSpellGuide === 'function' && bluePickIdsClean.length >= 1)
      ? ns.CombatSim.buildHeroItemSpellGuide(bluePickIdsClean, redPickIdsClean)
      : [];
    const redItemGuide = (ns.CombatSim && typeof ns.CombatSim.buildHeroItemSpellGuide === 'function' && redPickIdsClean.length >= 1)
      ? ns.CombatSim.buildHeroItemSpellGuide(redPickIdsClean, bluePickIdsClean)
      : [];

    function renderSpellItemSide(guide, sideLabel, color, swapInfo) {
      const rows = guide.map((gItem) => {
        const itemStr = gItem.items.map((it) => `<span style="color:#fde68a;font-weight:700">${escapeHTML(it.name)}</span> <span style="color:#94a3b8">(${escapeHTML(it.why)})</span>`).join(' · ');
        return `
          <div style="padding:5px 7px;border-radius:6px;background:rgba(15,23,42,0.55);border:1px solid rgba(148,163,184,0.14);font-size:10.5px">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
              <strong style="color:#f8fafc">${escapeHTML(gItem.heroName)} <span style="color:#64748b;font-size:9.5px">[${escapeHTML(gItem.lane)}]</span></strong>
              <span style="padding:1px 6px;border-radius:4px;background:rgba(56,189,248,0.15);color:#7dd3fc;font-weight:800;font-size:9.5px">✨ ${escapeHTML(gItem.spell)}</span>
            </div>
            <div style="font-size:10px;color:#cbd5e1;margin-top:2px">${escapeHTML(gItem.spellReason)}</div>
            ${itemStr ? `<div style="font-size:10px;margin-top:2px">🛡️ ${itemStr}</div>` : ''}
          </div>`;
      }).join('');
      const swapBox = swapInfo
        ? `<div style="margin-top:6px;padding:6px 8px;border-radius:6px;background:${swapInfo.recommended ? 'rgba(245,158,11,0.12)' : 'rgba(74,222,128,0.08)'};border-left:2px solid ${swapInfo.recommended ? '#f59e0b' : '#4ade80'};font-size:10.5px">
             <div style="font-weight:800;color:${swapInfo.recommended ? '#fde68a' : '#86efac'}">${escapeHTML(swapInfo.verdict)}</div>
             <div style="color:#cbd5e1;margin-top:1px">${escapeHTML(swapInfo.reason)} · <em>ความเสี่ยงมังกรแรก: ${escapeHTML(swapInfo.objectiveRisk)}</em></div>
           </div>`
        : '';
      return `
        <div class="an-card" style="border-top:2px solid ${color}">
          <div class="an-title" style="color:${color}">✨ สกิลชาเลนเจอร์ / ไอเทมแก้ทาง / สลับเลน — ${escapeHTML(sideLabel)}</div>
          <div style="display:flex;flex-direction:column;gap:5px">${rows || '<div style="font-size:11px;color:var(--text-dim)">เลือกฮีโร่เพื่อดูแผน Purify / ไอเทมแก้ทางรายตัว</div>'}</div>
          ${swapBox}
        </div>`;
    }

    const spellItemGridHTML = (blueItemGuide.length || redItemGuide.length)
      ? `<div class="notes-grid">
           ${renderSpellItemSide(blueItemGuide, blueLabel, 'var(--blue)', laneSwapSim ? laneSwapSim.blue : null)}
           ${renderSpellItemSide(redItemGuide, redLabel, 'var(--red)', laneSwapSim ? laneSwapSim.red : null)}
         </div>`
      : '';

    el.analyticsContent.innerHTML = `
      ${simBannerHTML}
      ${combatSimCardHTML}
      ${spellItemGridHTML}
      ${coachStructCardHTML}
      <div class="notes-grid">
        ${renderCohesionCard(blueCoh, blueLabel, 'var(--blue)')}
        ${renderCohesionCard(redCoh, redLabel, 'var(--red)')}
      </div>
      <div class="notes-grid">
        ${renderPlaybookCard(bluePlaybook, blueLabel, 'var(--blue)')}
        ${renderPlaybookCard(redPlaybook, redLabel, 'var(--red)')}
      </div>
      <div class="notes-grid">
        ${renderConditionalCard(comp.blue, blueLabel, 'var(--blue)')}
        ${renderConditionalCard(comp.red, redLabel, 'var(--red)')}
      </div>
      <div class="notes-grid">
        ${renderMindBox(blueMind, blueLabel, 'var(--blue)', g.bans.blue, g.picks.blue, g.picks.red, g.bans.red)}
        ${renderMindBox(redMind, redLabel, 'var(--red)', g.bans.red, g.picks.red, g.picks.blue, g.bans.blue)}
      </div>
      <div class="an-card">
        <div class="an-title" style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:6px">
          <span>⚡ GRANDMASTER EVAL (${formatEvalStr(comp.evalScore)}) & 12-AXIS POWER</span>
          <span style="color:var(--text-muted);font-size:10.5px">คำนวณจากสกิล+เงื่อนไขล้วนๆ (Zero-Tier)</span>
        </div>
        <div style="display:flex;justify-content:space-between;font-family:var(--font-display);font-weight:900;font-size:17px;margin-bottom:5px">
          <span style="color:var(--blue)">${blueLabel} ${comp.blueProb}% (Score ${comp.blue.compScore})</span>
          <span style="color:var(--red)">(Score ${comp.red.compScore}) ${comp.redProb}% ${redLabel}</span>
        </div>
        <div class="prob-bar" style="height:11px;margin-bottom:14px"><div class="prob-fill-blue" style="width:${comp.blueProb}%"></div></div>
        ${barsHTML}
      </div>
      <div class="an-card">
        <div class="an-title">📈 0–20 MINUTE POWER-SPIKE TIMELINE</div>
        ${buildPowerCurveSVG(sf.bCurve, sf.rCurve, blueLabel, redLabel)}
        <div class="note-item info" style="margin-top:6px;margin-bottom:0">${spikeNote}</div>
      </div>
      <div class="an-card">
        <div class="an-title">♟️ COMP ARCHETYPE MATCHUP & EXACT 5v5 LANE DUELS</div>
        <div class="arch-matchup-row" style="margin-bottom:10px">
          <div class="arch-pill-card" style="border-left:3px solid var(--blue)"><div style="font-size:12px;font-weight:800;color:#fff">${sf.bArch.name}</div><div style="font-size:10.5px;color:var(--text-muted)">${sf.bArch.desc}</div></div>
          <div class="arch-vs-badge" style="${archBadgeStyle}">${archBadgeTxt}</div>
          <div class="arch-pill-card" style="border-right:3px solid var(--red);text-align:right"><div style="font-size:12px;font-weight:800;color:#fff">${sf.rArch.name}</div><div style="font-size:10.5px;color:var(--text-muted)">${sf.rArch.desc}</div></div>
        </div>
        <div class="lane-matchup-grid">${laneRowsHTML}</div>
      </div>
      ${reviewCardHTML}
      <div class="notes-grid">
        ${buildTeamNotes(comp.blue, blueLabel, 'var(--blue)', 'blue')}
        ${buildTeamNotes(comp.red, redLabel, 'var(--red)', 'red')}
      </div>`;

    const btnSim = $('btnSimulateMatch');
    if (btnSim) {
      btnSim.addEventListener('click', () => {
        const res = ns.Stockfish.simulateMatchOutcome(engine);
        engine.currentGame.simResult = res;
        engine.currentGame.winner = res.winner;
        engine.recalcScores();
        engine.saveLocal();
        ns.AudioSFX.playComplete();
        renderAll();
        showToast(`🏆 ${res.headline}`);
      });
    }
    const btnNextG = $('btnNextSeriesGame');
    if (btnNextG) {
      btnNextG.addEventListener('click', () => {
        clearTimeout(aiTimeout);
        engine.switchGame(engine.currentGameIndex + 1);
        resetTurnTimer();
        switchCenterTab('pool');
        renderAll();
        runTurnGrandmaster();
        showToast(`🔥 เริ่มเกมที่ ${engine.currentGameIndex + 1}! ล็อก Global BP เรียบร้อย`);
      });
    }
  }

  // ==================== TAB 3: PRO 2026 REFERENCE STATS (ZERO FAKE TIERS) ====================
  function renderProStatsTab() {
    const tInfo = ns.ProStats.TOURNAMENTS[engine.metaProfile];
    const rows = ns.HEROES
      .map((hero) => ({ hero, ps: getStat(hero.id), kit: getKit(hero.id) }))
      .filter(({ hero, kit }) => {
        if (proStatsFilter !== 'ALL' && !hero.lanes.includes(proStatsFilter)) return false;
        if (proStatsSearch) {
          const q = proStatsSearch.toLowerCase().trim();
          const hay = `${hero.name} ${hero.th} ${kit.badge} ${hero.lanes.join(' ')}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });

    rows.sort((a, b) => {
      const k = proStatsSort;
      if (k === 'name') return a.hero.name.localeCompare(b.hero.name);
      return (b.ps[k] ?? 0) - (a.ps[k] ?? 0) || b.ps.presence - a.ps.presence;
    });

    const thSort = (key, label) => `<th data-ps-sort="${key}" class="${proStatsSort === key ? 'active-sort' : ''}">${label}${proStatsSort === key ? ' ▼' : ''}</th>`;

    const tableRows = rows.map(({ hero, ps, kit }) => {
      const wrColor = ps.winRate >= 55 ? '#4ade80' : (ps.winRate < 47 ? '#fb7185' : '#e2e8f0');
      const trendHTML = ps.trend > 2 ? `<span class="trend-up">▲ +${ps.trend}%</span>`
        : (ps.trend < -2 ? `<span class="trend-dn">▼ ${ps.trend}%</span>` : `<span class="trend-eq">—</span>`);

      return `
        <tr data-ps-hero="${hero.id}">
          <td>
            <div class="pro-hero-cell">
              <div class="pro-hero-av">${ns.HeroArt.getHeroPortraitHTML(hero, 'mini')}</div>
              <div>
                <div style="font-weight:800;color:#fff">${hero.name} <span class="kit-chip-inline" style="font-size:9px;padding:0 4px">${kit.badge}</span></div>
                <div style="font-size:10px;color:var(--text-dim)">${hero.lanes.join('/')} · ${hero.dmg}</div>
              </div>
            </div>
          </td>
          <td><span class="pres-bar-inline"><span class="pres-bar-fill" style="width:${ps.presence}%"></span></span><strong style="color:var(--gold)">${ps.presence}%</strong></td>
          <td>${ps.picks} <span style="color:var(--text-dim);font-size:10.5px">(${ps.pickRate}%)</span></td>
          <td>${ps.bans} <span style="color:var(--text-dim);font-size:10.5px">(${ps.banRate}%)</span></td>
          <td style="font-weight:800;color:${wrColor}">${ps.winRate}%</td>
          <td style="font-size:11px"><span style="color:var(--blue)">${ps.blueWR}%</span> / <span style="color:var(--red)">${ps.redWR}%</span></td>
          <td>${trendHTML}</td>
        </tr>`;
    }).join('');

    const laneBtns = ['ALL', 'DSL', 'JGL', 'MID', 'ADL', 'SUP'].map((l) => `<button class="filter-pill ${proStatsFilter === l ? 'active' : ''}" data-ps-lane="${l}">${l === 'ALL' ? 'ทุกเลน' : l}</button>`).join('');

    el.proStatsContent.innerHTML = `
      <div class="an-card">
        <div class="an-title" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px">
          <span>📈 ${tInfo.name} (ข้อมูลอ้างอิง — ไม่บังคับสมอง AI)</span>
          <span style="font-size:10.5px;color:var(--text-muted);font-family:var(--font-ui)">${tInfo.subtitle}</span>
        </div>
        <div class="pro-summary-grid">
          <div class="pro-kpi"><div class="pro-kpi-label">จำนวนเกมอ้างอิง</div><div class="pro-kpi-val" style="color:var(--gold)">${tInfo.games} GAMES</div></div>
          <div class="pro-kpi"><div class="pro-kpi-label">BLUE vs RED WIN RATE</div><div class="pro-kpi-val"><span style="color:var(--blue)">${tInfo.blueWinRate}%</span> / <span style="color:var(--red)">${tInfo.redWinRate}%</span></div></div>
          <div class="pro-kpi"><div class="pro-kpi-label">CHAMPION / STATUS</div><div class="pro-kpi-val" style="font-size:12px;font-family:var(--font-ui)">${tInfo.champion}</div></div>
        </div>
        <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-bottom:8px">
          <input id="psSearchInput" type="text" class="search-input" style="max-width:240px;padding:5px 10px" placeholder="ค้นหาฮีโร่หรือสกิล..." value="${escapeHTML(proStatsSearch)}" />
          <div style="display:flex;gap:4px;flex-wrap:wrap">${laneBtns}</div>
        </div>
        <div class="pro-table-wrap" style="max-height:380px;overflow-y:auto">
          <table class="pro-table">
            <thead>
              <tr>
                ${thSort('name', 'HERO / KIT')}
                ${thSort('presence', 'P+B%')}
                ${thSort('picks', 'PICKS')}
                ${thSort('bans', 'BANS')}
                ${thSort('winRate', 'WIN%')}
                ${thSort('blueWR', 'B / R WR')}
                ${thSort('trend', 'TREND')}
              </tr>
            </thead>
            <tbody>${tableRows}</tbody>
          </table>
        </div>
      </div>
      <div class="an-card" style="border-top:2px solid #22d3ee">
        <div class="an-title" style="color:#67e8f9">🧪 Self-Play Tournament Arena & AI Auto-Audit</div>
        <div style="font-size:11.5px;color:var(--text-muted);margin-bottom:8px">
          ให้ AI 12 สไตล์ดราฟต์สู้กันเองอัตโนมัติ (Single หรือ Bo5 Global BP) เพื่อจับจุดบอด: ตัวที่หยิบซ้ำบ่อยเกิน, ตัวโปรที่ไม่เคยถูกแตะ, สมดุล Blue/Red, และคอมพ์ที่พัง
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:8px">
          <select id="spGamesCount" class="sort-select" style="max-width:110px">
            <option value="5">5 เกม (1 Bo5)</option>
            <option value="10" selected>10 เกม (2 Bo5)</option>
            <option value="20">20 เกม (4 Bo5)</option>
            <option value="30">30 เกม (6 Bo5)</option>
          </select>
          <select id="spMode" class="sort-select" style="max-width:150px">
            <option value="global" selected>🌐 Global BP Bo5</option>
            <option value="single">⚔️ Single Games</option>
          </select>
          <button id="btnRunSelfPlay" class="act-btn gold-btn">▶ รัน Self-Play Arena</button>
          <button id="btnStopSelfPlay" class="act-btn danger hidden">⏹ หยุด</button>
        </div>
        <div id="spProgressBox" style="font-size:11px;color:#7dd3fc;margin-bottom:6px"></div>
        <div id="spReportBox"></div>
        <div style="margin-top:10px;padding:8px 10px;border-radius:8px;background:rgba(168,85,247,0.08);border:1px solid rgba(168,85,247,0.28)">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:6px">
            <strong style="font-size:11.5px;color:#e9d5ff">🧬 AlphaZero Neural Model (Trained Value + Policy MLP ใน Worker)</strong>
            <span id="nnModelBadge" style="font-size:10px;color:#86efac">${(() => {
              const ni = ns.NeuralModel ? ns.NeuralModel.getInfo() : null;
              if (!ni) return 'ไม่พบ NeuralModel';
              const tag = ni.source === 'finetuned' ? `Fine-Tuned (+${ni.selfPlayGamesTrained} SP games)` : (ni.source === 'imported' ? 'Imported Weights' : 'Pre-Trained 2026');
              return `${tag} · ${ni.totalParams.toLocaleString()} params${ni.policyAcc ? ` · Policy ${ni.policyAcc}%` : ''}`;
            })()}</span>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
            <button id="btnTrainNeuralSP" class="act-btn gold-btn">🔥 เทรน Neural Net จากผล Self-Play</button>
            <button id="btnExportNeural" class="act-btn">📤 Export Weights</button>
            <button id="btnImportNeural" class="act-btn">📥 Import Weights</button>
            <button id="btnResetNeural" class="act-btn danger">↺ Reset Pre-Trained</button>
          </div>
          <div id="nnTrainStatus" style="font-size:10.5px;color:#cbd5e1;margin-top:5px">น้ำหนักใหม่จะบันทึกถาวรลงเครื่องและซิงก์เข้า Stockfish Web Worker ทันที!</div>
        </div>
      </div>

      ${(() => {
        if (!ns.ScoutingSeries) return '';
        const sc = ns.ScoutingSeries.getState();
        const presets = ns.ScoutingSeries.PRO_SQUAD_PRESETS || {};
        const presetOpts = `<option value="">-- เลือก Preset ทีมโปร --</option>` + Object.keys(presets).map((k) =>
          `<option value="${escapeHTML(k)}">${escapeHTML(presets[k].name)}</option>`
        ).join('');
        const chokes = sc.enabled ? ns.ScoutingSeries.analyzePoolChokeOpportunities(engine) : [];
        const chokeHtml = chokes.length
          ? `<div style="margin:6px 0;padding:6px 8px;border-radius:7px;background:rgba(244,63,94,0.12);border-left:3px solid #f43f5e;font-size:11px">
               <strong style="color:#fda4af">💀 Pool Choke Radar (${chokes.length} เลนกำลังหมดตัวเล่น!):</strong>
               ${chokes.map((c) => `<div>• <strong>${escapeHTML(c.sideLabel)} ${c.lane} (${escapeHTML(c.playerName)})</strong> เหลือตัวถนัด ${c.remainingCount} ตัว → แบนตัด: ${c.targets.map((id) => escapeHTML(ns.HERO_MAP[id]?.name || id)).join(', ') || '-'}</div>`).join('')}
             </div>`
          : (sc.enabled ? '<div style="font-size:10.5px;color:#86efac;margin:5px 0">✅ พูลผู้เล่นทั้ง 2 ฝั่งยังเพียงพอ — AI พร้อม Target Ban ตัวซิกเนเจอร์อัตโนมัติ</div>' : '');

        const renderSideRows = (sideKey, title, color) => {
          const r = sc.rosters[sideKey];
          return `
            <div style="flex:1;min-width:250px;padding:7px 9px;border-radius:8px;background:rgba(15,23,42,0.65);border-top:2px solid ${color}">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:5px;margin-bottom:6px">
                <strong style="font-size:11px;color:${color}">${title}</strong>
                <select id="selScPreset_${sideKey}" class="sort-select" style="font-size:10px;max-width:170px">${presetOpts}</select>
              </div>
              ${ns.ScoutingSeries.LANES.map((ln) => {
                const p = r[ln];
                return `<div style="display:grid;grid-template-columns:34px 1fr 1fr;gap:4px;align-items:center;margin-bottom:4px;font-size:10px">
                  <span style="font-weight:800;color:${color}">${ln}</span>
                  <input data-sc-side="${sideKey}" data-sc-lane="${ln}" data-sc-field="signatures" class="search-input" style="padding:3px 5px;font-size:10px" value="${escapeHTML(p.signatures.join(','))}" placeholder="⭐ Signature (id)" title="Signature Hero IDs คั่นด้วย ," />
                  <input data-sc-side="${sideKey}" data-sc-lane="${ln}" data-sc-field="comfort" class="search-input" style="padding:3px 5px;font-size:10px" value="${escapeHTML(p.comfort.join(','))}" placeholder="✅ Comfort (id)" title="Comfort Hero IDs คั่นด้วย ," />
                </div>`;
              }).join('')}
            </div>`;
        };

        return `
          <div class="an-card" style="border-top:2px solid #f43f5e">
            <div class="an-title" style="color:#fda4af;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px">
              <span>🎯 5v5 Scouting & Player Hero Pool (Target Ban + Pool Choke ใน Worker)</span>
              <label style="font-size:11px;font-weight:800;color:${sc.enabled ? '#4ade80' : '#94a3b8'};cursor:pointer;display:flex;align-items:center;gap:5px">
                <input id="chkScoutingEnabled" type="checkbox" ${sc.enabled ? 'checked' : ''} />
                ${sc.enabled ? '🟢 เปิดใช้งานใน Stockfish' : '⚪ ปิดอยู่'}
              </label>
            </div>
            <div style="font-size:11px;color:var(--text-muted);margin-bottom:6px">
              ใส่พูลฮีโร่จริงของผู้เล่น 5 ตำแหน่ง (หรือโหลด Preset ทีมโปร 1 คลิก) เพื่อให้ AI <strong>Target Ban ตัวซิกเนเจอร์</strong>, <strong>ฆ่าพูลเกม 3–6</strong> และหยิบตัวเข้ามือผู้เล่นฝั่งเรา!
            </div>
            ${chokeHtml}
            <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px">
              ${renderSideRows('blue', '🔵 Blue Side 5v5 Pool', 'var(--blue)')}
              ${renderSideRows('red', '🔴 Red Side 5v5 Pool', 'var(--red)')}
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
              <button id="btnSaveScouting" class="act-btn gold-btn">💾 บันทึกพูล 5v5</button>
              <button id="btnExportScouting" class="act-btn">📤 Export Team JSON</button>
              <button id="btnImportScouting" class="act-btn">📥 Import Team JSON</button>
              <button id="btnResetScouting" class="act-btn danger">🗑️ ล้างโปรไฟล์</button>
            </div>
          </div>`;
      })()}

      <details class="csv-import-box">
        <summary style="cursor:pointer;font-weight:700;color:#fde68a">📥 นำเข้าสถิติอัปเดตล่าสุดจาก Liquipedia / CSV</summary>
        <div style="margin-top:6px">วางข้อมูลแบบ <code>HeroName, Picks, Bans, WinRate</code> บรรทัดละ 1 ตัว</div>
        <textarea id="csvImportInput" class="csv-textarea" placeholder="Flowborn, 35, 42, 62.9&#10;Dolia, 28, 50, 60.7"></textarea>
        <div style="display:flex;gap:6px;align-items:center">
          <select id="csvTargetTourney" class="sort-select">
            <option value="AIC26">🌐 AIC 2026 (Live)</option>
            <option value="RPL26W">🇹🇭 RPL 2026 Winter</option>
            <option value="AOG26W">🇻🇳 AOG 2026 Winter</option>
            <option value="GCS26S">🇹🇼 GCS 2026 Summer</option>
            <option value="APL26">🌐 APL 2026</option>
            <option value="RPL26S">🇹🇭 RPL 2026 Summer</option>
            <option value="AOG26S">🇻🇳 AOG 2026 Spring</option>
            <option value="GCS26P">🇹🇼 GCS 2026 Spring</option>
            <option value="AIC25">🌐 AIC 2025</option>
            <option value="APL25">🌐 APL 2025</option>
            <option value="ASL24S">🇮🇩 ASL Indonesia</option>
          </select>
          <button id="btnApplyCSV" class="act-btn gold-btn">บันทึก</button>
          <button id="btnResetCSV" class="act-btn danger">คืนค่าเดิม</button>
        </div>
      </details>`;

    const psSearch = $('psSearchInput');
    if (psSearch) {
      psSearch.addEventListener('input', (e) => {
        proStatsSearch = e.target.value;
        renderProStatsTab();
        const nextInput = $('psSearchInput');
        if (nextInput) { nextInput.focus(); nextInput.setSelectionRange(proStatsSearch.length, proStatsSearch.length); }
      });
    }
    el.proStatsContent.querySelectorAll('[data-ps-lane]').forEach((b) => b.addEventListener('click', () => { proStatsFilter = b.dataset.psLane; renderProStatsTab(); }));
    el.proStatsContent.querySelectorAll('[data-ps-sort]').forEach((th) => th.addEventListener('click', () => { proStatsSort = th.dataset.psSort; renderProStatsTab(); }));
    el.proStatsContent.querySelectorAll('[data-ps-hero]').forEach((tr) => tr.addEventListener('click', () => openHeroModal(tr.dataset.psHero)));

    const btnApplyCSV = $('btnApplyCSV');
    if (btnApplyCSV) btnApplyCSV.addEventListener('click', () => {
      const res = ns.ProStats.importCustomCSV($('csvTargetTourney').value, $('csvImportInput').value);
      showToast(res.ok ? `✅ อัปเดตสถิติ ${res.count} ตัวแล้ว!` : '⚠️ รูปแบบไม่ถูกต้อง');
      if (res.ok) renderAll();
    });
    const btnResetCSV = $('btnResetCSV');
    if (btnResetCSV) btnResetCSV.addEventListener('click', () => { ns.ProStats.resetCustomStats(); showToast('คืนค่าสถิติเริ่มต้นแล้ว'); renderAll(); });
  }

  // ==================== TAB 4: GLOBAL BP HISTORY ====================
  function renderGlobalTab() {
    const usedA = new Set(), usedB = new Set();
    engine.games.forEach((g, idx) => {
      if (engine.seriesFormat === 'BO7' && idx === 6) return;
      const bKey = g.blueTeamKey, rKey = bKey === 'A' ? 'B' : 'A';
      g.picks.blue.filter(Boolean).forEach((id) => (bKey === 'A' ? usedA : usedB).add(id));
      g.picks.red.filter(Boolean).forEach((id) => (rKey === 'A' ? usedA : usedB).add(id));
    });

    const curBlueKey = engine.currentGame.blueTeamKey;
    const blueUsed = curBlueKey === 'A' ? usedA : usedB;
    const redUsed = curBlueKey === 'A' ? usedB : usedA;
    const blueLabel = engine.getSideLabel('blue');
    const redLabel = engine.getSideLabel('red');

    function renderUsedList(sideLabel, set, color) {
      // Group used heroes by primary lane (Global BP Role-Depletion Matrix across G1-G7!)
      const byLane = { DSL: [], JGL: [], MID: [], ADL: [], SUP: [] };
      set.forEach((id) => {
        const h = safeHeroLookup(id);
        if (!h) return;
        const primary = (h.lanes && h.lanes[0]) || 'DSL';
        if (byLane[primary]) byLane[primary].push(h);
        else byLane.DSL.push(h);
      });
      const laneRows = ns.LANE_ORDER.map((lane) => {
        const laneInfo = safeLaneLookup(lane) || { color: '#94a3b8' };
        const usedInLane = byLane[lane];
        // Count remaining strong picks in this lane for Global BP choke awareness
        let remainStrong = 0;
        for (let i = 0; i < ns.HEROES.length; i++) {
          const hh = ns.HEROES[i];
          if (!set.has(hh.id) && hh.lanes.includes(lane) && ns.Stockfish.getHeroKitPower(hh.id) >= 40) remainStrong++;
        }
        const chips = usedInLane.map((h) => `<div class="used-hero-chip"><div class="mini-av">${ns.HeroArt.getHeroPortraitHTML(h, 'mini')}</div><span>${escapeHTML(h.name)}</span></div>`).join('');
        return `
          <div style="display:flex;align-items:center;gap:6px;padding:4px 0;border-bottom:1px solid rgba(255,255,255,0.05)">
            <span style="min-width:34px;font-family:var(--font-display);font-size:10px;font-weight:900;color:${laneInfo.color}">${lane}</span>
            <div class="used-chips" style="flex:1">${chips || '<span style="font-size:10.5px;color:var(--text-dim)">ยังไม่ใช้</span>'}</div>
            <span style="font-size:10px;color:${remainStrong <= 6 ? '#fb7185' : '#94a3b8'};white-space:nowrap">ใช้ ${usedInLane.length} · เหลือ ${remainStrong}</span>
          </div>`;
      }).join('');
      return `
        <div class="an-card" style="border-top:2px solid ${color}">
          <div class="an-title" style="color:${color}">${sideLabel} — Role Matrix (ใช้ไป ${set.size} ตัว · เกม ${engine.currentGameIndex + 1})</div>
          ${laneRows}
        </div>`;
    }

    const summaryGames = engine.games.map((g, idx) => {
      const bp = g.picks.blue.filter(Boolean).map((id) => safeHeroLookup(id)?.name || escapeHTML(id)).join(', ') || '-';
      const rp = g.picks.red.filter(Boolean).map((id) => safeHeroLookup(id)?.name || escapeHTML(id)).join(', ') || '-';
      const winLabel = g.winner ? engine.getSideLabel(g.winner) : '';
      return `
        <div style="padding:8px 10px;border-radius:8px;background:rgba(6,9,19,0.55);border:1px solid var(--border-subtle);margin-bottom:6px;font-size:12px">
          <div style="font-weight:800;color:var(--gold);margin-bottom:3px">Game ${idx + 1} ${winLabel ? `— ชนะ: ${winLabel}` : ''}</div>
          <div><span style="color:var(--blue);font-weight:700">${blueLabel}:</span> ${bp}</div>
          <div><span style="color:var(--red);font-weight:700">${redLabel}:</span> ${rp}</div>
        </div>`;
    }).join('');

    const seriesRec = ns.ScoutingSeries && typeof ns.ScoutingSeries.recommendNextGameSide === 'function'
      ? ns.ScoutingSeries.recommendNextGameSide(engine)
      : null;
    const g7Plan = ns.ScoutingSeries && typeof ns.ScoutingSeries.buildGame7PocketPlan === 'function'
      ? ns.ScoutingSeries.buildGame7PocketPlan()
      : null;
    const seriesPlannerHtml = seriesRec ? `
      <div class="an-card" style="border-top:2px solid #f59e0b">
        <div class="an-title" style="color:#fde68a">♟️ SERIES Bo5 / Bo7 CROSS-GAME PLANNER (เลือกฝั่งเกมหน้า + แผน Game 7)</div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:6px;margin-bottom:8px;font-size:11px">
          <div style="padding:6px 8px;border-radius:7px;background:rgba(0,210,255,0.08);border:1px solid rgba(0,210,255,0.22)">
            <div style="font-size:9.5px;color:#7dd3fc">BLUE SIDE พูลเกมหน้า</div>
            <div style="font-weight:800;color:#e0f2fe">B1 Anchors: ${seriesRec.blueAnchorsLeft} · R5 Counters: ${seriesRec.blueCountersLeft}</div>
          </div>
          <div style="padding:6px 8px;border-radius:7px;background:rgba(244,63,94,0.08);border:1px solid rgba(244,63,94,0.22)">
            <div style="font-size:9.5px;color:#fda4af">RED SIDE พูลเกมหน้า</div>
            <div style="font-weight:800;color:#ffe4e6">B1 Anchors: ${seriesRec.redAnchorsLeft} · R5 Counters: ${seriesRec.redCountersLeft}</div>
          </div>
        </div>
        ${seriesRec.isGame7Next ? `<div style="font-size:11.5px;font-weight:800;color:#facc15;margin-bottom:5px">${escapeHTML(seriesRec.headline)}</div>` : ''}
        <div style="font-size:11.5px;line-height:1.55;color:#e2e8f0;margin-bottom:8px">
          <div>🔵 ${escapeHTML(seriesRec.blueAdvice)}</div>
          <div style="margin-top:3px">🔴 ${escapeHTML(seriesRec.redAdvice)}</div>
        </div>
        ${g7Plan ? `
          <div style="padding:7px 9px;border-radius:7px;background:rgba(15,23,42,0.72);border:1px solid rgba(250,204,21,0.28);font-size:11px">
            <div style="font-weight:800;color:#fde68a;margin-bottom:4px">🏆 GAME 7 BLIND-RESET ULTIMATE POCKET COMP (${escapeHTML(g7Plan.note)})</div>
            <div style="color:#bae6fd"><strong>Blue Side G7:</strong> ${g7Plan.blueComp.map((c) => `${c.lane}:${escapeHTML(c.name)}`).join(' · ')}</div>
            <div style="color:#fecdd3;margin-top:2px"><strong>Red Side G7:</strong> ${g7Plan.redComp.map((c) => `${c.lane}:${escapeHTML(c.name)}`).join(' · ')}</div>
          </div>` : ''}
      </div>` : '';

    el.globalContent.innerHTML = `
      <div class="an-card">
        <div class="an-title">🌐 GLOBAL BAN-PICK STATUS (${engine.globalBP ? 'เปิดใช้งาน' : 'ปิดอยู่'})</div>
        <div style="font-size:12.5px;color:var(--text-muted);line-height:1.5">
          ${engine.isGame7Reset()
            ? '⚡ <strong style="color:var(--gold)">GAME 7 FINAL RESET!</strong> ปลดล็อกฮีโร่ทุกตัวให้ทั้ง 2 ทีมเลือกได้อิสระตามกติกา RPL / AIC!'
            : 'ฮีโร่ที่แต่ละทีมเคยเลือกในเกมก่อนหน้าจะถูกล็อก (USED BP) ห้ามทีมเดิมใช้ซ้ำในเกมถัดไป และ Grandmaster AI จะคำนวณกลไกที่เหลือข้ามเกมเพื่อบีบเลนคุณ!'}
        </div>
      </div>
      ${seriesPlannerHtml}
      <div class="global-team-grid">
        ${renderUsedList(blueLabel, blueUsed, 'var(--blue)')}
        ${renderUsedList(redLabel, redUsed, 'var(--red)')}
      </div>
      <div class="an-card"><div class="an-title">📜 ประวัติการดราฟแต่ละเกมในซีรีส์</div>${summaryGames}</div>`;
  }

  function syncLlmQuickPill() {
    if (!el.btnLlmQuickPill || !ns.LLMBrain) return;
    const on = ns.LLMBrain.isCoThinkActive();
    const backend = typeof ns.LLMBrain.getActiveBackend === 'function' ? ns.LLMBrain.getActiveBackend() : null;
    el.btnLlmQuickPill.textContent = on && backend ? backend.pillText : '🤖 LLM: OFF';
    el.btnLlmQuickPill.style.borderColor = on ? '#4ade80' : 'rgba(168,85,247,0.5)';
    el.btnLlmQuickPill.style.color = on ? '#86efac' : '#d8b4fe';
  }

  function renderAll() {
    syncTopControls();
    syncLlmQuickPill();
    renderGameTabs();
    renderScoreboardAndBans();
    renderPicks();
    renderAICoachStrip();
    renderHeroGrid();
    renderLockInBar();
    if (activeCenterTab === 'analytics') renderAnalyticsTab();
    if (activeCenterTab === 'prostats') renderProStatsTab();
    if (activeCenterTab === 'global') renderGlobalTab();
    if (activeCenterTab === 'coach') renderCoachTab();
    if (activeCenterTab === 'llm') renderLLMTab();
  }

  // ==================== TAB 5: TRAINABLE COACH BRAIN ("สอน AI / ป้อนความรู้โค้ช") ====================
  function renderCoachTab() {
    if (!el.coachContent || !ns.CoachBrain) return;
    const cb = ns.CoachBrain.getState();
    const sortedHeroes = ns.HEROES.slice().sort((a, b) => a.name.localeCompare(b.name));
    const heroOpts = sortedHeroes.map((h) => `<option value="${h.id}">${escapeHTML(h.name)} (${h.lanes.join('/')})</option>`).join('');

    const g = engine.currentGame;
    const curBluePicks = g.picks.blue.filter(Boolean);
    const curRedPicks = g.picks.red.filter(Boolean);
    const canSaveCurrent = curBluePicks.length >= 3 && curRedPicks.length >= 3;

    const counterRows = cb.counters.length
      ? cb.counters.map((c) => {
          const ha = safeHeroLookup(c.hero)?.name || c.hero;
          const hb = safeHeroLookup(c.target)?.name || c.target;
          const badge = c.strength === 3
            ? '<span style="color:#4ade80;font-weight:800">⚔️ ชนะทางเด็ด ★★★</span>'
            : (c.strength === 2
              ? '<span style="color:#7dd3fc;font-weight:800">⚔️ ได้เปรียบ ★★</span>'
              : '<span style="color:#fb7185;font-weight:800">❌ ไม่ชนะทาง (ล้างกฎเดิม)</span>');
          return `
            <div class="note-item info" style="display:flex;justify-content:space-between;align-items:center;gap:8px">
              <div><strong>${escapeHTML(ha)}</strong> → <strong>${escapeHTML(hb)}</strong> · ${badge}${c.note ? ` <span style="color:var(--text-muted)">(${escapeHTML(c.note)})</span>` : ''}</div>
              <button class="act-btn danger" data-del-counter="${escapeHTML(c.id)}" style="padding:2px 7px;font-size:11px">✕</button>
            </div>`;
        }).join('')
      : '<div style="font-size:11.5px;color:var(--text-dim)">ยังไม่มีกฎแก้ทางที่โค้ชสอนเพิ่ม — เลือกฮีโร่ด้านบนแล้วกดสอน AI ได้เลย (มีผลทันทีและเขียนทับข้อมูลเดิม!)</div>';

    const pairRows = cb.pairs.length
      ? cb.pairs.map((p) => {
          const ha = safeHeroLookup(p.a)?.name || p.a;
          const hb = safeHeroLookup(p.b)?.name || p.b;
          const badge = p.kind === 'avoid'
            ? '<span style="color:#fb7185;font-weight:800">🚫 ห้ามจับคู่กัน</span>'
            : '<span style="color:#4ade80;font-weight:800">✨ คู่คอมโบเด็ด</span>';
          return `
            <div class="note-item ${p.kind === 'avoid' ? 'warn' : 'synergy'}" style="display:flex;justify-content:space-between;align-items:center;gap:8px">
              <div><strong>${escapeHTML(ha)}</strong> + <strong>${escapeHTML(hb)}</strong> · ${badge}${p.note ? ` <span style="color:var(--text-muted)">(${escapeHTML(p.note)})</span>` : ''}</div>
              <button class="act-btn danger" data-del-pair="${escapeHTML(p.id)}" style="padding:2px 7px;font-size:11px">✕</button>
            </div>`;
        }).join('')
      : '<div style="font-size:11.5px;color:var(--text-dim)">ยังไม่มีคู่คอมโบหรือคู่ห้ามจับที่โค้ชสอนเพิ่ม</div>';

    const matchRows = cb.matches.length
      ? cb.matches.slice(0, 12).map((m) => {
          const bNames = m.bluePicks.map((id) => safeHeroLookup(id)?.name || id).join(', ');
          const rNames = m.redPicks.map((id) => safeHeroLookup(id)?.name || id).join(', ');
          const winTag = m.winner === 'blue'
            ? '<span style="color:var(--blue);font-weight:800">Blue Side ชนะ</span>'
            : '<span style="color:var(--red);font-weight:800">Red Side ชนะ</span>';
          return `
            <div style="padding:7px 9px;border-radius:7px;background:rgba(6,9,19,0.55);border:1px solid var(--border-subtle);margin-bottom:5px;font-size:11px;display:flex;justify-content:space-between;gap:8px;align-items:center">
              <div>
                <div style="font-weight:800;color:var(--gold)">${escapeHTML(m.label)} · ${winTag} <span style="color:var(--text-dim);font-weight:400">(${escapeHTML(m.ts || '')})</span></div>
                <div style="color:#cbd5e1"><span style="color:var(--blue)">B:</span> ${escapeHTML(bNames)}</div>
                <div style="color:#cbd5e1"><span style="color:var(--red)">R:</span> ${escapeHTML(rNames)}</div>
              </div>
              <button class="act-btn danger" data-del-match="${escapeHTML(m.id)}" style="padding:2px 7px;font-size:11px;flex-shrink:0">✕</button>
            </div>`;
        }).join('')
      : '<div style="font-size:11.5px;color:var(--text-dim)">ยังไม่มีประวัติเกมซ้อม — ดราฟอย่างน้อยฝั่งละ 3 ตัวแล้วกดปุ่ม "จำดราฟเกมนี้" เพื่อให้ AI ค่อยๆ เรียนรู้แนวทางทีมคุณ</div>';

    el.coachContent.innerHTML = `
      <div class="an-card" style="border-top:2px solid var(--gold)">
        <div class="an-title" style="color:var(--gold);display:flex;justify-content:space-between;flex-wrap:wrap;gap:6px">
          <span>🧠 สอน AI โดยตรง (เขียนทับข้อมูลเดิมได้ทันที)</span>
          <span style="font-size:10.5px;color:var(--text-muted)">กฎแก้ทาง ${cb.counters.length} · คู่คอมโบ/ห้ามจับ ${cb.pairs.length} · จำเกมซ้อม ${cb.matches.length} เกม</span>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:8px">
          <select id="cbHeroA" class="sort-select" style="min-width:140px">${heroOpts}</select>
          <select id="cbRuleType" class="sort-select" style="min-width:155px">
            <option value="counter3">⚔️ ชนะทางเด็ด ★★★</option>
            <option value="counter2">⚔️ ได้เปรียบ ★★</option>
            <option value="counter0">❌ ไม่ชนะทาง (ล้างกฎเดิม)</option>
            <option value="combo">✨ คู่คอมโบเด็ด</option>
            <option value="avoid">🚫 ห้ามจับคู่กัน</option>
          </select>
          <select id="cbHeroB" class="sort-select" style="min-width:140px">${heroOpts}</select>
          <input id="cbRuleNote" type="text" class="search-input" style="max-width:210px;padding:5px 8px" placeholder="เหตุผลสั้นๆ (ไม่บังคับ)..." />
          <button id="btnAddCoachRule" class="act-btn gold-btn">➕ สอน AI</button>
        </div>
        <div style="margin-bottom:6px;font-size:11px;font-weight:800;color:#7dd3fc">⚔️ กฎแก้ทางที่โค้ชสอน (${cb.counters.length})</div>
        ${counterRows}
        <div style="margin:10px 0 6px;font-size:11px;font-weight:800;color:#fde68a">✨ คู่คอมโบ / 🚫 คู่ห้ามจับ (${cb.pairs.length})</div>
        ${pairRows}
      </div>

      <div class="an-card" style="border-top:2px solid var(--blue)">
        <div class="an-title" style="color:var(--blue)">📚 บันทึกเกมซ้อม / แมตช์แข่งจริงให้ AI เรียนรู้ (Scrim Learner)</div>
        <div style="font-size:11.5px;color:var(--text-muted);margin-bottom:8px">
          AI จะค่อยๆ เรียนรู้จากประวัติเกมซ้อมแบบสะสม (1 เกมเป็นแรงจูงใจเบาๆ หลายเกมค่อยชัดขึ้น ไม่ยึดติดตาเดียว)
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:10px">
          <input id="cbMatchLabel" type="text" class="search-input" style="max-width:200px;padding:5px 8px" placeholder="ชื่อแมตช์ (เช่น Scrim G1)..." />
          <button id="btnLearnBlueWin" class="act-btn" style="border-color:var(--blue);color:var(--blue)" ${canSaveCurrent ? '' : 'disabled'}>💾 จำเกมนี้ (Blue Side ชนะ)</button>
          <button id="btnLearnRedWin" class="act-btn" style="border-color:var(--red);color:var(--red)" ${canSaveCurrent ? '' : 'disabled'}>💾 จำเกมนี้ (Red Side ชนะ)</button>
        </div>
        ${matchRows}
      </div>

      <div class="an-card" style="border-top:2px solid #22d3ee">
        <div class="an-title" style="color:#67e8f9">🧪 Self-Play Tournament Arena & AI Auto-Audit</div>
        <div style="font-size:11.5px;color:var(--text-muted);margin-bottom:8px">
          ให้ AI 12 สไตล์ดราฟต์สู้กันเองอัตโนมัติ (Single หรือ Bo5 Global BP) เพื่อจับจุดบอด: ตัวที่หยิบซ้ำบ่อยเกิน, ตัวโปรที่ไม่เคยถูกแตะ, สมดุล Blue/Red, และคอมพ์ที่พัง
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:8px">
          <select id="spGamesCount" class="sort-select" style="max-width:110px">
            <option value="5">5 เกม (1 Bo5)</option>
            <option value="10" selected>10 เกม (2 Bo5)</option>
            <option value="20">20 เกม (4 Bo5)</option>
            <option value="30">30 เกม (6 Bo5)</option>
          </select>
          <select id="spMode" class="sort-select" style="max-width:150px">
            <option value="global" selected>🌐 Global BP Bo5</option>
            <option value="single">⚔️ Single Games</option>
          </select>
          <button id="btnRunSelfPlay" class="act-btn gold-btn">▶ รัน Self-Play Arena</button>
          <button id="btnStopSelfPlay" class="act-btn danger hidden">⏹ หยุด</button>
        </div>
        <div id="spProgressBox" style="font-size:11px;color:#7dd3fc;margin-bottom:6px"></div>
        <div id="spReportBox"></div>
        <div style="margin-top:10px;padding:8px 10px;border-radius:8px;background:rgba(168,85,247,0.08);border:1px solid rgba(168,85,247,0.28)">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:6px">
            <strong style="font-size:11.5px;color:#e9d5ff">🧬 AlphaZero Neural Model (Trained Value + Policy MLP ใน Worker)</strong>
            <span id="nnModelBadge" style="font-size:10px;color:#86efac">${(() => {
              const ni = ns.NeuralModel ? ns.NeuralModel.getInfo() : null;
              if (!ni) return 'ไม่พบ NeuralModel';
              const tag = ni.source === 'finetuned' ? `Fine-Tuned (+${ni.selfPlayGamesTrained} SP games)` : (ni.source === 'imported' ? 'Imported Weights' : 'Pre-Trained 2026');
              return `${tag} · ${ni.totalParams.toLocaleString()} params${ni.policyAcc ? ` · Policy ${ni.policyAcc}%` : ''}`;
            })()}</span>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
            <button id="btnTrainNeuralSP" class="act-btn gold-btn">🔥 เทรน Neural Net จากผล Self-Play</button>
            <button id="btnExportNeural" class="act-btn">📤 Export Weights</button>
            <button id="btnImportNeural" class="act-btn">📥 Import Weights</button>
            <button id="btnResetNeural" class="act-btn danger">↺ Reset Pre-Trained</button>
          </div>
          <div id="nnTrainStatus" style="font-size:10.5px;color:#cbd5e1;margin-top:5px">น้ำหนักใหม่จะบันทึกถาวรลงเครื่องและซิงก์เข้า Stockfish Web Worker ทันที!</div>
        </div>
      </div>

      ${(() => {
        if (!ns.ScoutingSeries) return '';
        const sc = ns.ScoutingSeries.getState();
        const presets = ns.ScoutingSeries.PRO_SQUAD_PRESETS || {};
        const presetOpts = `<option value="">-- เลือก Preset ทีมโปร --</option>` + Object.keys(presets).map((k) =>
          `<option value="${escapeHTML(k)}">${escapeHTML(presets[k].name)}</option>`
        ).join('');
        const chokes = sc.enabled ? ns.ScoutingSeries.analyzePoolChokeOpportunities(engine) : [];
        const chokeHtml = chokes.length
          ? `<div style="margin:6px 0;padding:6px 8px;border-radius:7px;background:rgba(244,63,94,0.12);border-left:3px solid #f43f5e;font-size:11px">
               <strong style="color:#fda4af">💀 Pool Choke Radar (${chokes.length} เลนกำลังหมดตัวเล่น!):</strong>
               ${chokes.map((c) => `<div>• <strong>${escapeHTML(c.sideLabel)} ${c.lane} (${escapeHTML(c.playerName)})</strong> เหลือตัวถนัด ${c.remainingCount} ตัว → แบนตัด: ${c.targets.map((id) => escapeHTML(ns.HERO_MAP[id]?.name || id)).join(', ') || '-'}</div>`).join('')}
             </div>`
          : (sc.enabled ? '<div style="font-size:10.5px;color:#86efac;margin:5px 0">✅ พูลผู้เล่นทั้ง 2 ฝั่งยังเพียงพอ — AI พร้อม Target Ban ตัวซิกเนเจอร์อัตโนมัติ</div>' : '');

        const renderSideRows = (sideKey, title, color) => {
          const r = sc.rosters[sideKey];
          return `
            <div style="flex:1;min-width:250px;padding:7px 9px;border-radius:8px;background:rgba(15,23,42,0.65);border-top:2px solid ${color}">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:5px;margin-bottom:6px">
                <strong style="font-size:11px;color:${color}">${title}</strong>
                <select id="selScPreset_${sideKey}" class="sort-select" style="font-size:10px;max-width:170px">${presetOpts}</select>
              </div>
              ${ns.ScoutingSeries.LANES.map((ln) => {
                const p = r[ln];
                return `<div style="display:grid;grid-template-columns:34px 1fr 1fr;gap:4px;align-items:center;margin-bottom:4px;font-size:10px">
                  <span style="font-weight:800;color:${color}">${ln}</span>
                  <input data-sc-side="${sideKey}" data-sc-lane="${ln}" data-sc-field="signatures" class="search-input" style="padding:3px 5px;font-size:10px" value="${escapeHTML(p.signatures.join(','))}" placeholder="⭐ Signature (id)" title="Signature Hero IDs คั่นด้วย ," />
                  <input data-sc-side="${sideKey}" data-sc-lane="${ln}" data-sc-field="comfort" class="search-input" style="padding:3px 5px;font-size:10px" value="${escapeHTML(p.comfort.join(','))}" placeholder="✅ Comfort (id)" title="Comfort Hero IDs คั่นด้วย ," />
                </div>`;
              }).join('')}
            </div>`;
        };

        return `
          <div class="an-card" style="border-top:2px solid #f43f5e">
            <div class="an-title" style="color:#fda4af;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px">
              <span>🎯 5v5 Scouting & Player Hero Pool (Target Ban + Pool Choke ใน Worker)</span>
              <label style="font-size:11px;font-weight:800;color:${sc.enabled ? '#4ade80' : '#94a3b8'};cursor:pointer;display:flex;align-items:center;gap:5px">
                <input id="chkScoutingEnabled" type="checkbox" ${sc.enabled ? 'checked' : ''} />
                ${sc.enabled ? '🟢 เปิดใช้งานใน Stockfish' : '⚪ ปิดอยู่'}
              </label>
            </div>
            <div style="font-size:11px;color:var(--text-muted);margin-bottom:6px">
              ใส่พูลฮีโร่จริงของผู้เล่น 5 ตำแหน่ง (หรือโหลด Preset ทีมโปร 1 คลิก) เพื่อให้ AI <strong>Target Ban ตัวซิกเนเจอร์</strong>, <strong>ฆ่าพูลเกม 3–6</strong> และหยิบตัวเข้ามือผู้เล่นฝั่งเรา!
            </div>
            ${chokeHtml}
            <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px">
              ${renderSideRows('blue', '🔵 Blue Side 5v5 Pool', 'var(--blue)')}
              ${renderSideRows('red', '🔴 Red Side 5v5 Pool', 'var(--red)')}
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
              <button id="btnSaveScouting" class="act-btn gold-btn">💾 บันทึกพูล 5v5</button>
              <button id="btnExportScouting" class="act-btn">📤 Export Team JSON</button>
              <button id="btnImportScouting" class="act-btn">📥 Import Team JSON</button>
              <button id="btnResetScouting" class="act-btn danger">🗑️ ล้างโปรไฟล์</button>
            </div>
          </div>`;
      })()}

      <details class="csv-import-box">
        <summary style="cursor:pointer;font-weight:700;color:#fde68a">📦 แชร์ / สำรองสมอง AI (Export / Import JSON)</summary>
        <div style="margin-top:6px;font-size:11px;color:var(--text-muted)">คัดลอก JSON ไปแชร์ให้โค้ชคนอื่น หรือวาง JSON เพื่อนำเข้าความรู้ทั้งหมด</div>
        <textarea id="cbJsonBox" class="csv-textarea" style="min-height:90px">${escapeHTML(ns.CoachBrain.exportJSON())}</textarea>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px">
          <button id="btnCopyCoachJson" class="act-btn">📋 คัดลอก JSON</button>
          <button id="btnImportCoachJson" class="act-btn gold-btn">📥 นำเข้า JSON</button>
          <button id="btnResetCoachBrain" class="act-btn danger">🗑️ ล้างความรู้ที่สอนทั้งหมด</button>
        </div>
      </details>`;

    // Default Hero B to 2nd hero so A !== B out of the box
    const selB = $('cbHeroB');
    if (selB && sortedHeroes.length > 1) selB.selectedIndex = 1;

    const btnAdd = $('btnAddCoachRule');
    if (btnAdd) btnAdd.addEventListener('click', () => {
      const a = $('cbHeroA').value;
      const b = $('cbHeroB').value;
      const t = $('cbRuleType').value;
      const note = $('cbRuleNote').value;
      let res;
      if (t === 'counter3') res = ns.CoachBrain.addCounterRule(a, b, 3, note);
      else if (t === 'counter2') res = ns.CoachBrain.addCounterRule(a, b, 2, note);
      else if (t === 'counter0') res = ns.CoachBrain.addCounterRule(a, b, 0, note);
      else if (t === 'combo') res = ns.CoachBrain.addPairRule(a, b, 'combo', note);
      else res = ns.CoachBrain.addPairRule(a, b, 'avoid', note);
      if (!res.ok) { showToast(`⚠️ ${res.error}`); return; }
      showToast('🧠 บันทึกความรู้ลงสมอง AI แล้ว! มีผลทันที');
      renderAll();
      runTurnGrandmaster();
    });

    el.coachContent.querySelectorAll('[data-del-counter]').forEach((btn) => btn.addEventListener('click', () => {
      ns.CoachBrain.removeCounterRule(btn.dataset.delCounter);
      showToast('ลบกฎแก้ทางแล้ว');
      renderAll();
      runTurnGrandmaster();
    }));
    el.coachContent.querySelectorAll('[data-del-pair]').forEach((btn) => btn.addEventListener('click', () => {
      ns.CoachBrain.removePairRule(btn.dataset.delPair);
      showToast('ลบกฎคู่ฮีโร่แล้ว');
      renderAll();
      runTurnGrandmaster();
    }));
    el.coachContent.querySelectorAll('[data-del-match]').forEach((btn) => btn.addEventListener('click', () => {
      ns.CoachBrain.removeScrimMatch(btn.dataset.delMatch);
      showToast('ลบประวัติเกมซ้อมแล้ว');
      renderAll();
      runTurnGrandmaster();
    }));

    const saveMatch = (winner) => {
      const label = $('cbMatchLabel')?.value || `Scrim G${engine.currentGameIndex + 1}`;
      const res = ns.CoachBrain.recordScrimMatch({
        label,
        winner,
        bluePicks: curBluePicks,
        redPicks: curRedPicks,
        blueBans: g.bans.blue.filter(Boolean),
        redBans: g.bans.red.filter(Boolean)
      });
      if (!res.ok) { showToast(`⚠️ ${res.error}`); return; }
      showToast(`📚 AI จำเกม "${label}" (${winner === 'blue' ? 'Blue Side' : 'Red Side'} ชนะ) เรียบร้อย!`);
      renderAll();
      runTurnGrandmaster();
    };
    const btnBlue = $('btnLearnBlueWin');
    if (btnBlue) btnBlue.addEventListener('click', () => saveMatch('blue'));
    const btnRed = $('btnLearnRedWin');
    if (btnRed) btnRed.addEventListener('click', () => saveMatch('red'));

    const btnCopy = $('btnCopyCoachJson');
    if (btnCopy) btnCopy.addEventListener('click', () => {
      const txt = ns.CoachBrain.exportJSON();
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(() => showToast('📋 คัดลอก JSON สมอง AI แล้ว!'));
      }
    });
    const btnImp = $('btnImportCoachJson');
    if (btnImp) btnImp.addEventListener('click', () => {
      const res = ns.CoachBrain.importJSON($('cbJsonBox')?.value || '');
      if (!res.ok) { showToast(`⚠️ ${res.error}`); return; }
      showToast(`📥 นำเข้าความรู้โค้ชแล้ว (${res.counts.counters} แก้ทาง, ${res.counts.pairs} คู่, ${res.counts.matches} เกมซ้อม)!`);
      renderAll();
      runTurnGrandmaster();
    });
    const btnReset = $('btnResetCoachBrain');
    if (btnReset) btnReset.addEventListener('click', () => {
      ns.CoachBrain.resetAll();
      showToast('🗑️ ล้างความรู้โค้ชทั้งหมดกลับสู่ค่าเริ่มต้นแล้ว');
      renderAll();
      runTurnGrandmaster();
    });

    // Self-Play Tournament Arena & Auto-Audit UI bindings
    function renderSelfPlayReport(rep) {
      const box = $('spReportBox');
      if (!box) return;
      if (!rep) { box.innerHTML = ''; return; }
      const overStr = rep.overBiased.length
        ? rep.overBiased.map((r) => `<span style="color:#fda4af">${escapeHTML(r.name)} (${r.presPct}%)</span>`).join(', ')
        : '<span style="color:#86efac">ไม่มีตัวที่ Over-biased!</span>';
      const untouchedStr = rep.untouchedProMeta.length
        ? rep.untouchedProMeta.slice(0, 8).map((r) => `<span style="color:#fde68a">${escapeHTML(r.name)} (Pro ${r.proPres}%)</span>`).join(', ')
        : '<span style="color:#86efac">ครอบคลุมเมต้าโปรหลักครบ!</span>';
      const leakStr = rep.offMetaLeaksSummary.length
        ? rep.offMetaLeaksSummary.map((r) => `${escapeHTML(r.name)} (${r.picks}x)`).join(', ')
        : '<span style="color:#86efac">0 ตัว!</span>';
      const flaggedRows = rep.flaggedGames.length
        ? rep.flaggedGames.slice(0, 6).map((fg) => `
            <div style="padding:4px 7px;border-radius:6px;background:rgba(244,63,94,0.08);border-left:2px solid #f43f5e;font-size:10.5px;margin-top:4px">
              <strong>G${fg.game} (${escapeHTML(fg.blueStyle)} vs ${escapeHTML(fg.redStyle)})</strong>
              ${!fg.blue.ok ? `<div>Blue Side: ${escapeHTML(fg.blue.issues.join(' · '))}</div>` : ''}
              ${!fg.red.ok ? `<div>Red Side: ${escapeHTML(fg.red.issues.join(' · '))}</div>` : ''}
            </div>`).join('')
        : '<div style="font-size:11px;color:#86efac;margin-top:4px">✅ ทุกเกมโครงสร้างทีมผ่านมาตรฐาน 100%!</div>';

      box.innerHTML = `
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:6px;margin-bottom:8px">
          <div style="padding:6px 8px;border-radius:7px;background:rgba(15,23,42,0.7);text-align:center">
            <div style="font-size:9.5px;color:#94a3b8">BLUE / RED WR</div>
            <div style="font-size:12px;font-weight:900;color:#e2e8f0">${rep.blueWinPct}% / ${(100 - rep.blueWinPct).toFixed(1)}%</div>
          </div>
          <div style="padding:6px 8px;border-radius:7px;background:rgba(15,23,42,0.7);text-align:center">
            <div style="font-size:9.5px;color:#94a3b8">CLEAN COMPS</div>
            <div style="font-size:12px;font-weight:900;color:${rep.cleanSideRate >= 90 ? '#86efac' : '#fde68a'}">${rep.cleanSideRate}%</div>
          </div>
          <div style="padding:6px 8px;border-radius:7px;background:rgba(15,23,42,0.7);text-align:center">
            <div style="font-size:9.5px;color:#94a3b8">AVG COHESION</div>
            <div style="font-size:12px;font-weight:900;color:#7dd3fc">${rep.avgCohesion}%</div>
          </div>
          <div style="padding:6px 8px;border-radius:7px;background:rgba(15,23,42,0.7);text-align:center">
            <div style="font-size:9.5px;color:#94a3b8">HERO VARIETY</div>
            <div style="font-size:12px;font-weight:900;color:#facc15">${rep.uniqueHeroesPicked} picked / ${rep.uniqueHeroesTouched} touched</div>
          </div>
        </div>
        <div style="font-size:11px;line-height:1.5;color:#e2e8f0">
          <div>🔥 <strong>Over-Biased (≥65% P+B):</strong> ${overStr}</div>
          <div>💤 <strong>เมต้าโปร ≥25% ที่ยังไม่ถูกแตะ:</strong> ${untouchedStr}</div>
          <div>⚠️ <strong>หลุดตัวนอกเมต้า 0%:</strong> ${leakStr}</div>
        </div>
        <div style="margin-top:6px"><strong style="font-size:11px;color:#cbd5e1">🔍 เกมที่ตรวจพบจุดบอด (${rep.flaggedGames.length}/${rep.completedGames} เกม):</strong>${flaggedRows}</div>`;
    }

    if (ns.SelfPlayArena && ns.SelfPlayArena.getLastReport()) {
      renderSelfPlayReport(ns.SelfPlayArena.getLastReport());
    }
    const btnRunSP = $('btnRunSelfPlay');
    const btnStopSP = $('btnStopSelfPlay');
    if (btnRunSP && ns.SelfPlayArena) {
      btnRunSP.addEventListener('click', async () => {
        if (ns.SelfPlayArena.isRunning()) return;
        const count = Number($('spGamesCount')?.value || 10);
        const globalBP = $('spMode')?.value === 'global';
        btnRunSP.disabled = true;
        if (btnStopSP) btnStopSP.classList.remove('hidden');
        const pBox = $('spProgressBox');
        if (pBox) pBox.textContent = `⏳ กำลังเริ่มจำลอง ${count} เกม (${globalBP ? 'Global BP Bo5' : 'Single'})...`;
        const rep = await ns.SelfPlayArena.runSelfPlayTournament({
          games: count,
          globalBP,
          maxDepth: 3,
          abBudgetMs: 140,
          mctsBudgetMs: 60,
          onProgress: (p) => {
            if (pBox) pBox.textContent = `⏳ เกม ${p.completed}/${p.total} · Blue ${p.blueWins} – Red ${p.redWins} · Flagged: ${p.flaggedCount}`;
          }
        });
        btnRunSP.disabled = false;
        if (btnStopSP) btnStopSP.classList.add('hidden');
        if (pBox && rep) pBox.textContent = `✅ จบการทดสอบ ${rep.completedGames} เกม ใน ${(rep.elapsedMs / 1000).toFixed(1)}s`;
        renderSelfPlayReport(rep);
      });
    }
    if (btnStopSP && ns.SelfPlayArena) {
      btnStopSP.addEventListener('click', () => {
        ns.SelfPlayArena.stopArena();
        showToast('⏹ กำลังหยุด Self-Play Arena...');
      });
    }

    // AlphaZero Neural Model Online Fine-Tuning & Weights Export/Import/Reset
    const btnTrainNN = $('btnTrainNeuralSP');
    if (btnTrainNN && ns.SelfPlayArena && ns.NeuralModel) {
      btnTrainNN.addEventListener('click', async () => {
        const statusEl = $('nnTrainStatus');
        btnTrainNN.disabled = true;
        try {
          if (!ns.SelfPlayArena.getLastReport() || !ns.SelfPlayArena.getLastReport().gamesLog?.length) {
            if (statusEl) statusEl.textContent = '⏳ ยังไม่มีผล Arena — กำลังรัน 5 เกม Global BP อัตโนมัติเพื่อเก็บข้อมูลเทรน...';
            const rep = await ns.SelfPlayArena.runSelfPlayTournament({ games: 5, globalBP: true, maxDepth: 2, abBudgetMs: 90, mctsBudgetMs: 30 });
            renderSelfPlayReport(rep);
          }
          if (statusEl) statusEl.textContent = '🔥 กำลังรัน Adam Gradient Descent อัปเดตน้ำหนัก Value + Policy MLP...';
          await new Promise((r) => setTimeout(r, 20));
          const tr = ns.SelfPlayArena.trainNeuralFromLastReport({ epochs: 14, lr: 0.006 });
          if (tr && tr.ok) {
            const msg = `✅ เทรนสำเร็จจาก ${tr.gamesUsed} เกม (${tr.valSamples} Value + ${tr.polSamples} Policy samples · Loss ${tr.valueLoss}) — ซิงก์เข้า Worker แล้ว!`;
            if (statusEl) { statusEl.textContent = msg; statusEl.style.color = '#86efac'; }
            showToast('🧬 อัปเดตน้ำหนัก AlphaZero Neural Net สำเร็จ!');
            renderCoachTab();
          } else {
            if (statusEl) { statusEl.textContent = `⚠️ ${tr?.error || 'เทรนไม่สำเร็จ'}`; statusEl.style.color = '#fda4af'; }
          }
        } finally {
          btnTrainNN.disabled = false;
        }
      });
    }
    const btnExpNN = $('btnExportNeural');
    if (btnExpNN && ns.NeuralModel) {
      btnExpNN.addEventListener('click', () => {
        const json = JSON.stringify(ns.NeuralModel.exportWeightsSnapshot());
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(json).then(() => showToast('📤 คัดลอก Neural Weights JSON ลงคลิปบอร์ดแล้ว!'));
        } else {
          window.prompt('คัดลอก Neural Weights JSON:', json);
        }
      });
    }
    const btnImpNN = $('btnImportNeural');
    if (btnImpNN && ns.NeuralModel) {
      btnImpNN.addEventListener('click', () => {
        const raw = window.prompt('วาง Neural Weights JSON ที่ต้องการนำเข้า:');
        if (!raw) return;
        try {
          ns.NeuralModel.importWeightsJSON(raw);
          showToast('📥 นำเข้าน้ำหนัก AlphaZero Neural Net สำเร็จ!');
          renderCoachTab();
        } catch (err) {
          showToast(`⚠️ ${err && err.message ? err.message : err}`);
        }
      });
    }
    const btnRstNN = $('btnResetNeural');
    if (btnRstNN && ns.NeuralModel) {
      btnRstNN.addEventListener('click', () => {
        ns.NeuralModel.resetToPretrained();
        showToast('↺ รีเซ็ตกลับไปใช้น้ำหนัก Pre-Trained 2026 แล้ว');
        renderCoachTab();
      });
    }

    // 5v5 Scouting & Player Hero Pool UI Bindings
    if (ns.ScoutingSeries) {
      const chkSc = $('chkScoutingEnabled');
      if (chkSc) chkSc.addEventListener('change', () => {
        ns.ScoutingSeries.setEnabled(chkSc.checked);
        showToast(chkSc.checked ? '🎯 เปิด 5v5 Scouting & Target Ban ใน Stockfish แล้ว!' : 'ปิดโหมด 5v5 Scouting แล้ว');
        renderCoachTab();
        if (!engine.isDraftComplete()) runTurnGrandmaster();
      });
      ['blue', 'red'].forEach((sk) => {
        const selP = $(`selScPreset_${sk}`);
        if (selP) selP.addEventListener('change', () => {
          if (!selP.value) return;
          ns.ScoutingSeries.applyPreset(sk, selP.value);
          showToast(`🏆 โหลด Preset ทีมโปรให้ ${sk === 'blue' ? 'Blue Side' : 'Red Side'} แล้ว!`);
          renderCoachTab();
          if (!engine.isDraftComplete()) runTurnGrandmaster();
        });
      });
      const btnSaveSc = $('btnSaveScouting');
      if (btnSaveSc) btnSaveSc.addEventListener('click', () => {
        el.coachContent.querySelectorAll('[data-sc-side]').forEach((inp) => {
          const sk = inp.dataset.scSide;
          const ln = inp.dataset.scLane;
          const field = inp.dataset.scField;
          ns.ScoutingSeries.updatePlayer(sk, ln, { [field]: inp.value });
        });
        ns.ScoutingSeries.setEnabled(true);
        showToast('💾 บันทึกพูลผู้เล่น 5v5 และซิงก์เข้า Stockfish Worker แล้ว!');
        renderCoachTab();
        if (!engine.isDraftComplete()) runTurnGrandmaster();
      });
      const btnExpSc = $('btnExportScouting');
      if (btnExpSc) btnExpSc.addEventListener('click', () => {
        const j = ns.ScoutingSeries.exportJSON();
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(j).then(() => showToast('📤 คัดลอกโปรไฟล์ Scouting JSON ลงคลิปบอร์ดแล้ว!'));
        } else {
          window.prompt('คัดลอก Scouting JSON:', j);
        }
      });
      const btnImpSc = $('btnImportScouting');
      if (btnImpSc) btnImpSc.addEventListener('click', () => {
        const raw = window.prompt('วาง Scouting Team JSON:');
        if (!raw) return;
        try {
          ns.ScoutingSeries.importJSON(raw);
          showToast('📥 นำเข้าโปรไฟล์ Scouting 5v5 สำเร็จ!');
          renderCoachTab();
          if (!engine.isDraftComplete()) runTurnGrandmaster();
        } catch (err) {
          showToast(`⚠️ ${err && err.message ? err.message : err}`);
        }
      });
      const btnRstSc = $('btnResetScouting');
      if (btnRstSc) btnRstSc.addEventListener('click', () => {
        ns.ScoutingSeries.resetScouting();
        showToast('🗑️ ล้างโปรไฟล์ Scouting 5v5 แล้ว');
        renderCoachTab();
      });
    }
  }

  // ==================== TAB 6: HYBRID STOCKFISH x MULTI-BACKEND LLM BRAIN & LIVE COACH CHAT ====================
  const llmChatHistory = [];
  let llmChatSeq = 0;

  function renderLLMTab() {
    if (!el.llmContent || !ns.LLMBrain) return;
    const st = ns.LLMBrain.getStatus();
    const active = st.activeBackend || { kind: 'none', label: 'Stockfish Dual-Head NNUE Only', pillText: '🤖 LLM: OFF' };
    const modelOpts = ns.LLMBrain.MODELS.map((m) =>
      `<option value="${escapeHTML(m.id)}" ${m.id === st.selectedModelId ? 'selected' : ''}>${escapeHTML(m.name)} (${escapeHTML(m.size)} · ${escapeHTML(m.vram)})</option>`
    ).join('');
    const selectedMeta = ns.LLMBrain.MODELS.find((m) => m.id === st.selectedModelId) || ns.LLMBrain.MODELS[0];

    const cloudPresets = ns.LLMBrain.CLOUD_PRESETS || {};
    const cloudOpts = Object.keys(cloudPresets).map((k) => {
      const p = cloudPresets[k];
      return `<option value="${escapeHTML(k)}" ${k === st.cloudProvider ? 'selected' : ''}>${escapeHTML(p.name)}</option>`;
    }).join('');
    const activePreset = cloudPresets[st.cloudProvider] || cloudPresets.gemini || { keyHint: 'API Key...' };

    const statusColor = st.ready ? '#4ade80' : (st.status === 'loading' ? '#facc15' : (st.status === 'error' ? '#fb7185' : '#94a3b8'));
    const statusLabel = st.ready
      ? `✅ พร้อมใช้งาน: ${active.label} (Full 2-Stage LLM×SF)`
      : (st.status === 'loading' ? `⏳ กำลังโหลดโมเดลลง WebGPU (${st.progress.pct}%)...` : '⚪ ใช้ Stockfish Dual-Head NNUE 12-Neuron ฟรีทันที (ยังไม่เปิด LLM)');

    const cacheHitsTotal = (st.stats?.priorHits || 0) + (st.stats?.verifyHits || 0);
    const savedTok = st.stats?.savedTokensEst || 0;

    const lastCT = st.lastCoThought;
    const lastCTHtml = lastCT
      ? `<div style="margin-top:8px;padding:7px 9px;border-radius:7px;background:rgba(168,85,247,0.12);border-left:3px solid #a855f7;font-size:11px">
           <div style="font-weight:800;color:#e9d5ff">🧠 ผลคิดร่วมล่าสุด (${lastCT.cacheHit ? '⚡ Cache Hit 0ms' : `${(lastCT.elapsedMs / 1000).toFixed(1)}s`}): โหวตให้ ${escapeHTML(lastCT.chosenName)} (+${lastCT.boost}) ${lastCT.changedTop1 ? '⚡ เปลี่ยนอันดับ #1!' : '✅ ยืนยันตรงกับ Stockfish'}</div>
           ${lastCT.thaiReason ? `<div style="color:#f1f5f9;margin-top:3px">${escapeHTML(lastCT.thaiReason)}</div>` : ''}
           ${lastCT.enemyNext ? `<div style="color:#cbd5e1;font-size:10px;margin-top:2px">👁️ คาดการณ์ตาหน้าศัตรู: ${escapeHTML(lastCT.enemyNext)}</div>` : ''}
         </div>`
      : '';

    const chatRows = llmChatHistory.length
      ? llmChatHistory.map((m) => `
          <div data-chat-id="${m.id}" style="padding:7px 10px;border-radius:8px;margin-bottom:6px;font-size:11.5px;line-height:1.5;white-space:pre-wrap;${m.role === 'user'
            ? 'background:rgba(0,210,255,0.10);border-left:2px solid var(--blue);color:#e0f2fe'
            : 'background:rgba(15,23,42,0.75);border-left:2px solid #a855f7;color:#f1f5f9'}">
            <strong style="font-size:10px;color:${m.role === 'user' ? 'var(--blue)' : '#c084fc'}">${m.role === 'user' ? '👤 คุณ' : '🤖 หัวหน้าโค้ช LLM×Stockfish'}</strong>
            <div class="llm-chat-body" style="margin-top:2px">${escapeHTML(m.text)}</div>
          </div>`).join('')
      : '<div style="font-size:11.5px;color:var(--text-dim);padding:6px">ลองกดปุ่มคำถามด่วนด้านล่าง หรือพิมพ์ถามโค้ชเรื่องดราฟต์นี้ได้เลย (ตอบได้ทันทีด้วย Stockfish Dual-Head NNUE แม้ยังไม่เปิด LLM!)</div>';

    el.llmContent.innerHTML = `
      <div class="an-card" style="border-top:2px solid #a855f7">
        <div class="an-title" style="color:#d8b4fe;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px">
          <span>🤖 Hybrid Stockfish Dual-Head NNUE × LLM (Full 2-Stage + LRU Cache)</span>
          <span style="font-size:10.5px;font-weight:800;color:${statusColor}">${escapeHTML(statusLabel)}</span>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:8px;font-size:10.5px">
          <span id="llmGpuBadge" style="color:#7dd3fc">${st.gpu ? escapeHTML(st.gpu.label) : '🔍 กำลังตรวจเช็กการ์ดจอ WebGPU...'}</span>
          <span style="margin-left:auto;color:#86efac;background:rgba(34,197,94,0.12);padding:2px 7px;border-radius:6px;border:1px solid rgba(34,197,94,0.3)">⚡ Cache: ${st.cacheSize} บอร์ด · Hits: ${cacheHitsTotal} (ประหยัด ~${savedTok} tokens)</span>
          ${st.cacheSize > 0 ? '<button id="btnClearLlmCache" class="act-btn" style="padding:2px 7px;font-size:10px">🧹 ล้าง Cache</button>' : ''}
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:6px">
          <select id="selLlmModel" class="sort-select" style="flex:1;min-width:220px">${modelOpts}</select>
          <button id="btnLoadLlm" class="act-btn gold-btn" ${st.status === 'loading' ? 'disabled' : ''}>⬇️ โหลดโมเดลลงเครื่อง (WebGPU ฟรี 100%)</button>
          ${st.loadedModelId ? '<button id="btnUnloadLlm" class="act-btn danger">🗑️ คืน VRAM</button>' : ''}
        </div>
        <div style="font-size:10.5px;color:var(--text-muted);margin-bottom:6px">💡 ${escapeHTML(selectedMeta.note)} (แคชถาวรในเครื่อง + ตัด &lt;think&gt; อัตโนมัติสำหรับ Qwen3/DeepSeek)</div>
        <div class="sf-progress-track" style="margin-bottom:4px"><div id="llmProgressBar" class="sf-progress-fill" style="width:${st.progress.pct}%;background:linear-gradient(90deg,#a855f7,#38bdf8)"></div></div>
        <div id="llmProgressText" style="font-size:10.5px;color:#cbd5e1;margin-bottom:8px">${escapeHTML(st.progress.text)}</div>

        <div style="display:flex;gap:12px;flex-wrap:wrap;align-items:center;padding:8px 10px;border-radius:8px;background:rgba(15,23,42,0.65);border:1px solid rgba(168,85,247,0.25)">
          <label style="display:flex;align-items:center;gap:6px;font-size:11.5px;font-weight:700;color:#f8fafc;cursor:pointer">
            <input id="chkLlmCoThink" type="checkbox" ${st.coThinkEnabled ? 'checked' : ''} />
            🧠 Full 2-Stage Co-Thinker (Stage 0 Policy Prior + Stage 3 Verify ทุกตา)
          </label>
          <label style="display:flex;align-items:center;gap:6px;font-size:11px;color:#cbd5e1;margin-left:auto">
            น้ำหนักเสียงโค้ช LLM: <strong id="llmWeightVal" style="color:#fde68a">±${st.coThinkWeight}</strong>
            <input id="rngLlmWeight" type="range" min="2" max="8" step="0.5" value="${st.coThinkWeight}" style="width:90px" />
          </label>
        </div>
        ${st.lastError ? `<div style="margin-top:6px;font-size:10.5px;color:#fda4af">⚠️ ข้อผิดพลาดล่าสุด: ${escapeHTML(st.lastError)}</div>` : ''}
        ${lastCTHtml}
      </div>

      <div class="an-card" style="border-top:2px solid #22c55e">
        <div class="an-title" style="color:#86efac;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px">
          <span>☁️ ฟรี / ประหยัดสุดบน Cloud API (Gemini 2.5 Flash-Lite · Groq 70B · OpenRouter)</span>
          <span style="font-size:10px;color:${st.cloudEnabled && st.cloudHasKey ? '#4ade80' : '#94a3b8'}">${st.cloudEnabled && st.cloudHasKey ? `🟢 เปิดใช้ (${escapeHTML(st.cloudModel)})` : '⚪ ปิดอยู่ (ไม่ส่งข้อมูลออกเน็ต)'}</span>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:6px;font-size:11px">
          <label style="display:flex;align-items:center;gap:5px;color:#f8fafc;font-weight:700;cursor:pointer">
            <input id="chkCloudApi" type="checkbox" ${st.cloudEnabled ? 'checked' : ''} /> เปิดใช้ Cloud API
          </label>
          <select id="selCloudProvider" class="sort-select" style="flex:1;min-width:210px">${cloudOpts}</select>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:6px;font-size:11px">
          <input id="inpCloudKey" type="password" class="search-input" style="flex:1;min-width:190px;padding:5px 8px" value="" placeholder="${escapeHTML(st.cloudHasKey ? `บันทึก Key แล้ว (${st.cloudApiKeyMasked}) — พิมพ์ใหม่เพื่อเปลี่ยน` : activePreset.keyHint)}" />
          <input id="inpCloudModel" type="text" class="search-input" style="width:185px;padding:5px 8px" value="${escapeHTML(st.cloudModel)}" placeholder="gemini-2.5-flash-lite" />
          <input id="inpCloudUrl" type="text" class="search-input" style="flex:1;min-width:220px;padding:5px 8px" value="${escapeHTML(st.cloudUrl)}" placeholder="https://..." />
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
          <button id="btnSaveCloud" class="act-btn gold-btn">💾 บันทึก Cloud API</button>
          <button id="btnTestLlmConn" class="act-btn">🔌 ทดสอบการเชื่อมต่อ</button>
          <span id="llmConnTestMsg" style="font-size:10.5px;color:#cbd5e1">คีย์เก็บไว้ในเบราว์เซอร์ของคุณเท่านั้น (Zero Fetch ตอนเปิดเว็บ)</span>
        </div>
      </div>

      <div class="an-card" style="border-top:2px solid #38bdf8">
        <div class="an-title" style="color:#7dd3fc">💬 แชทถามหัวหน้าโค้ช LLM×Stockfish สดๆ (อิงบอร์ดดราฟต์ปัจจุบัน 100%)</div>
        <div style="display:flex;gap:5px;flex-wrap:wrap;margin-bottom:8px">
          <button class="filter-pill" data-llm-quick="ตานี้ควรแบนหรือหยิบตัวไหนดีที่สุด และมีกับดักอะไรต้องระวัง?">🎯 ตานี้ลงตัวไหนดี?</button>
          <button class="filter-pill" data-llm-quick="ช่วยเปรียบเทียบ 3 แผน Multi-PV (Best / Safe / Trap) ให้ฟังแบบโค้ชโปรหน่อย">🔀 เทียบ 3 แผน Multi-PV</button>
          <button class="filter-pill" data-llm-quick="วิเคราะห์แผน Purify, ไอเทมแก้ทางหลัก และการสลับเลนต้นเกมของดราฟต์นี้">✨ Purify / ไอเทม / สลับเลน</button>
          <button class="filter-pill meta-pill" id="btnLlmBroadcastReport">📝 สรุปหลังดราฟต์แบบถ่ายทอดสด</button>
        </div>
        <div id="llmChatLog" style="max-height:240px;overflow-y:auto;padding:4px 2px;margin-bottom:8px">${chatRows}</div>
        <div style="display:flex;gap:6px">
          <input id="llmChatInput" type="text" class="search-input" style="flex:1;padding:6px 10px" placeholder="ถามโค้ช LLM ได้เลย เช่น ทำไมไม่ควรหยิบตัวล้วง, เกม 0-10 นาทีเดินยังไง..." />
          <button id="btnSendLlmChat" class="act-btn gold-btn">ส่งคำถาม</button>
        </div>
      </div>

      <details class="csv-import-box">
        <summary style="cursor:pointer;font-weight:700;color:#94a3b8">⚙️ ขั้นสูง: เชื่อมต่อ Local Ollama ในเครื่อง (Optional · Timeout 12s)</summary>
        <div style="margin-top:6px;display:flex;gap:6px;flex-wrap:wrap;align-items:center;font-size:11px">
          <label style="display:flex;align-items:center;gap:5px;color:#e2e8f0">
            <input id="chkOllama" type="checkbox" ${st.ollamaEnabled ? 'checked' : ''} /> ใช้ Local Ollama
          </label>
          <input id="inpOllamaUrl" type="text" class="search-input" style="flex:1;min-width:180px;padding:4px 7px" value="${escapeHTML(st.ollamaUrl)}" placeholder="http://localhost:11434/v1/chat/completions" />
          <input id="inpOllamaModel" type="text" class="search-input" style="width:130px;padding:4px 7px" value="${escapeHTML(st.ollamaModel)}" placeholder="qwen3:4b" />
          <button id="btnSaveOllama" class="act-btn">บันทึก</button>
        </div>
      </details>`;

    // Async WebGPU check (local hardware API only — zero network!)
    if (!st.gpu) {
      ns.LLMBrain.checkWebGPU().then((gpu) => {
        const badge = $('llmGpuBadge');
        if (badge) badge.textContent = gpu.label;
      });
    }

    const btnClr = $('btnClearLlmCache');
    if (btnClr) btnClr.addEventListener('click', () => {
      ns.LLMBrain.clearCaches();
      showToast('🧹 ล้าง LLM Cache เรียบร้อย');
      renderLLMTab();
    });

    const selM = $('selLlmModel');
    if (selM) selM.addEventListener('change', () => {
      ns.LLMBrain.updateSettings({ selectedModelId: selM.value });
      renderLLMTab();
    });

    const btnLoad = $('btnLoadLlm');
    if (btnLoad) btnLoad.addEventListener('click', async () => {
      const mId = $('selLlmModel')?.value || st.selectedModelId;
      btnLoad.disabled = true;
      const res = await ns.LLMBrain.loadModel(mId, (p) => {
        const bar = $('llmProgressBar');
        const txt = $('llmProgressText');
        if (bar) bar.style.width = `${p.pct}%`;
        if (txt) txt.textContent = p.text;
      });
      showToast(res.ok ? `🤖 โหลด ${res.modelId || mId} สำเร็จ! โหมด Full 2-Stage LLM×Stockfish พร้อมทำงาน` : `⚠️ ${res.error}`);
      syncLlmQuickPill();
      renderLLMTab();
      if (res.ok && !engine.isDraftComplete() && !engine.isAITurn()) runTurnGrandmaster();
    });

    const btnUnload = $('btnUnloadLlm');
    if (btnUnload) btnUnload.addEventListener('click', async () => {
      await ns.LLMBrain.unloadModel();
      showToast('🗑️ คืนหน่วยความจำ GPU แล้ว');
      syncLlmQuickPill();
      renderLLMTab();
    });

    const chkCT = $('chkLlmCoThink');
    if (chkCT) chkCT.addEventListener('change', () => {
      ns.LLMBrain.updateSettings({ coThinkEnabled: chkCT.checked });
      syncLlmQuickPill();
      showToast(chkCT.checked ? '🧠 เปิดโหมด Full 2-Stage LLM×Stockfish แล้ว' : 'ปิดโหมด LLM Co-Thinker (ใช้เฉพาะแชท)');
    });

    const rngW = $('rngLlmWeight');
    if (rngW) rngW.addEventListener('input', () => {
      const v = Number(rngW.value);
      const lbl = $('llmWeightVal');
      if (lbl) lbl.textContent = `±${v}`;
      ns.LLMBrain.updateSettings({ coThinkWeight: v });
    });

    const selProv = $('selCloudProvider');
    if (selProv) selProv.addEventListener('change', () => {
      const p = cloudPresets[selProv.value];
      if (p) {
        const mInp = $('inpCloudModel');
        const uInp = $('inpCloudUrl');
        if (mInp) mInp.value = p.defaultModel;
        if (uInp) uInp.value = p.url;
      }
    });

    const btnSaveCloud = $('btnSaveCloud');
    if (btnSaveCloud) btnSaveCloud.addEventListener('click', () => {
      const patch = {
        cloudEnabled: Boolean($('chkCloudApi')?.checked),
        cloudProvider: $('selCloudProvider')?.value || 'gemini',
        cloudModel: $('inpCloudModel')?.value || activePreset.defaultModel,
        cloudUrl: $('inpCloudUrl')?.value || activePreset.url
      };
      const typedKey = ($('inpCloudKey')?.value || '').trim();
      if (typedKey) patch.cloudApiKey = typedKey;
      ns.LLMBrain.updateSettings(patch);
      syncLlmQuickPill();
      showToast(patch.cloudEnabled ? `☁️ บันทึกและเปิดใช้ ${patch.cloudModel} แล้ว!` : '💾 บันทึกการตั้งค่า Cloud API แล้ว');
      renderLLMTab();
    });

    const btnTestConn = $('btnTestLlmConn');
    if (btnTestConn) btnTestConn.addEventListener('click', async () => {
      const msgEl = $('llmConnTestMsg');
      btnTestConn.disabled = true;
      if (msgEl) msgEl.textContent = '⏳ กำลังทดสอบการเชื่อมต่อ...';
      const r = await ns.LLMBrain.testConnection();
      btnTestConn.disabled = false;
      if (msgEl) {
        msgEl.textContent = r.message;
        msgEl.style.color = r.ok ? '#4ade80' : '#fb7185';
      }
      showToast(r.message);
    });

    async function sendChatQuestion(qText, isReport = false) {
      const q = String(qText || '').trim();
      if (!q) return;
      const userId = ++llmChatSeq;
      const botId = ++llmChatSeq;
      llmChatHistory.push({ id: userId, role: 'user', text: q });
      const botEntry = { id: botId, role: 'assistant', text: '⏳ กำลังคิด...' };
      llmChatHistory.push(botEntry);
      if (llmChatHistory.length > 16) llmChatHistory.splice(0, llmChatHistory.length - 16);
      renderLLMTab();
      const updateStream = (_delta, full) => {
        botEntry.text = full;
        const box = $('llmChatLog');
        const target = box ? box.querySelector(`[data-chat-id="${botId}"] .llm-chat-body`) : null;
        if (target) {
          target.textContent = full;
          box.scrollTop = box.scrollHeight;
        }
      };
      if (isReport) {
        await ns.LLMBrain.generatePostDraftReportStream(engine, updateStream);
      } else {
        await ns.LLMBrain.askCoachStream(q, engine, latestSF, updateStream);
      }
      const box = $('llmChatLog');
      if (box) box.scrollTop = box.scrollHeight;
    }

    el.llmContent.querySelectorAll('[data-llm-quick]').forEach((b) => {
      b.addEventListener('click', () => sendChatQuestion(b.dataset.llmQuick, false));
    });
    const btnRep = $('btnLlmBroadcastReport');
    if (btnRep) btnRep.addEventListener('click', () => sendChatQuestion('📝 เขียนบทวิเคราะห์หลังดราฟต์แบบโค้ชถ่ายทอดสด', true));

    const btnSend = $('btnSendLlmChat');
    const inpChat = $('llmChatInput');
    if (btnSend && inpChat) {
      const fire = () => {
        const val = inpChat.value;
        inpChat.value = '';
        sendChatQuestion(val, false);
      };
      btnSend.addEventListener('click', fire);
      inpChat.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') fire(); });
    }

    const btnSaveOl = $('btnSaveOllama');
    if (btnSaveOl) btnSaveOl.addEventListener('click', () => {
      ns.LLMBrain.updateSettings({
        ollamaEnabled: Boolean($('chkOllama')?.checked),
        ollamaUrl: $('inpOllamaUrl')?.value || 'http://localhost:11434/v1/chat/completions',
        ollamaModel: $('inpOllamaModel')?.value || 'qwen3:4b'
      });
      syncLlmQuickPill();
      showToast('⚙️ บันทึกการตั้งค่า Local Ollama แล้ว');
      renderLLMTab();
    });
  }

  // ==================== HERO INSPECT MODAL (ZERO TIERS, MECHANIC-FIRST!) ====================
  function openHeroModal(heroId) {
    const hero = safeHeroLookup(heroId);
    if (!hero) return;

    const kit = getKit(hero.id);
    const allStats = ns.ProStats.getAllTournamentStats(heroId);
    const ax12 = ns.Stockfish.getHero12Axis(hero.id);

    const synergies = ns.SYNERGY_PAIRS
      .filter((s) => s.a === heroId || s.b === heroId)
      .map((s) => {
        const partnerId = s.a === heroId ? s.b : s.a;
        const partner = safeHeroLookup(partnerId);
        return `<div class="note-item synergy">✨ คู่ <strong>${partner ? partner.name : escapeHTML(partnerId)}</strong> — ${s.reason}</div>`;
      }).join('');

    let matchupHTML = '';
    if (ns.Matchups) {
      const victims = ns.Matchups.getTargetsOf(heroId);
      const enemies = ns.Matchups.getCountersFor(heroId);
      const toNames = (arr) => (arr || []).slice(0, 7).map((id) => safeHeroLookup(id)?.name).filter(Boolean).join(', ');
      if (victims.best.length || victims.good.length) {
        const bTxt = toNames(victims.best);
        const gTxt = toNames(victims.good);
        matchupHTML += `<div class="note-item counter">⚔️ <strong>ชนะทางเด็ด (RoVLab):</strong> ${bTxt ? `<strong>★★★ ${bTxt}</strong>` : ''}${bTxt && gTxt ? ' · ' : ''}${gTxt ? `★★ ${gTxt}` : ''}</div>`;
      }
      if (enemies.best.length || enemies.good.length) {
        const bTxt = toNames(enemies.best);
        const gTxt = toNames(enemies.good);
        matchupHTML += `<div class="note-item warn">⚠️ <strong>แพ้ทาง (ระวังโดนสวน):</strong> ${bTxt ? `<strong>★★★ ${bTxt}</strong>` : ''}${bTxt && gTxt ? ' · ' : ''}${gTxt ? `★★ ${gTxt}` : ''}</div>`;
      }
    }
    const counters = matchupHTML || ns.COUNTER_RULES
      .filter((r) => r.hero === heroId)
      .map((r) => `<div class="note-item counter">⚔️ แก้ทาง: <strong>${r.counters.slice(0, 6).map((id) => safeHeroLookup(id)?.name).filter(Boolean).join(', ')}</strong> (${r.reason})</div>`).join('');

    const statLabels = [
      ['early', 'ต้นเกม (Early)'],
      ['late', 'เลทเกม (Late)'],
      ['teamfight', 'ทีมไฟต์'],
      ['cc', 'CC / คุมจังหวะ'],
      ['waveClear', 'เคลียร์เวฟ / กันบ้าน'],
      ['peel', 'เซฟแครี่ (Peel)']
    ];
    const statsHTML = statLabels.map(([k, lbl]) => `
      <div class="m-stat-row">
        <div style="display:flex;justify-content:space-between"><span>${lbl}</span><strong>${ax12[k]}/10</strong></div>
        <div class="m-stat-bar"><div class="m-stat-fill" style="width:${ax12[k] * 10}%"></div></div>
      </div>`).join('');

    const tourneyCards = [
      ['RPL26S', 'RPL 2026 Summer'],
      ['RPL26W', 'RPL 2026 Winter'],
      ['AIC26',  'AIC 2026 (Dec)']
    ].map(([id, title]) => {
      const s = allStats[id];
      return `
        <div class="modal-tourney-box">
          <div style="font-weight:800;color:var(--gold);margin-bottom:3px">${title}</div>
          <div>P+B: <strong>${s.presence}%</strong></div>
          <div>P: ${s.picks} · B: ${s.bans}</div>
          <div>WR: <strong style="color:${s.winRate >= 55 ? '#4ade80' : '#e2e8f0'}">${s.winRate}%</strong></div>
        </div>`;
    }).join('');

    const hasCustom = Boolean(ns.HeroArt.getCustomPortrait(hero.id));

    el.heroModalBody.innerHTML = `
      <div class="modal-splash-banner">
        ${ns.HeroArt.getHeroSplashHTML(hero)}
        <div class="modal-splash-overlay">
          <div class="modal-hero-av" style="width:66px;height:66px">${ns.HeroArt.getHeroPortraitHTML(hero, 'modal')}</div>
          <div>
            <h2 style="font-family:var(--font-display);font-size:20px;margin-bottom:3px;text-shadow:0 2px 8px #000">${hero.name} <span class="kit-chip-inline">${kit.badge}</span></h2>
            <div style="font-size:12px;color:#e2e8f0;margin-bottom:2px;text-shadow:0 1px 4px #000">${hero.roles.join(' / ')} • เลน: ${hero.lanes.map((l) => safeLaneLookup(l)?.th || l).join(', ')} • <span class="dmg-chip dmg-${hero.dmg}">${hero.dmg}</span></div>
            <div style="font-size:11px;color:var(--text-muted)">คำค้นไทย: ${hero.th}</div>
          </div>
        </div>
      </div>
      <div class="wincond-box" style="margin-bottom:10px">
        <div class="wincond-title">🎯 ตัวนี้ทำอะไรได้ / เอามาทำอะไรเพื่อชนะเกม</div>
        <div class="wincond-desc">${kit.role}</div>
      </div>
      <div class="modal-stat-grid">${statsHTML}</div>
      ${synergies ? `<div style="margin-top:6px">${synergies}</div>` : ''}
      ${counters ? `<div style="margin-top:5px">${counters}</div>` : ''}
      <div style="font-size:10.5px;font-weight:800;color:var(--text-dim);margin:10px 0 4px">📊 สถิติแข่งโปรอ้างอิงปี 2026</div>
      <div class="modal-tourney-grid">${tourneyCards}</div>
      <div class="custom-img-box">
        <span>อัปโหลดรูปภาพฮีโร่เอง (บันทึกในเครื่อง)</span>
        <div style="display:flex;gap:6px">
          <label class="act-btn" style="cursor:pointer">📷 เลือกรูป<input type="file" accept="image/*" id="customImgInput" data-hero="${hero.id}" style="display:none" /></label>
          ${hasCustom ? `<button class="act-btn danger" id="btnResetHeroImg" data-hero="${hero.id}">คืนค่าเดิม</button>` : ''}
        </div>
      </div>`;

    el.heroModal.classList.remove('hidden');

    const fileInput = $('customImgInput');
    if (fileInput) fileInput.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => { ns.HeroArt.setCustomPortrait(hero.id, reader.result); showToast(`อัปเดตรูปภาพ ${hero.name} เรียบร้อย!`); openHeroModal(hero.id); renderAll(); };
      reader.readAsDataURL(file);
    });
    const resetBtn = $('btnResetHeroImg');
    if (resetBtn) resetBtn.addEventListener('click', () => { ns.HeroArt.setCustomPortrait(hero.id, null); showToast(`คืนค่ารูปภาพ ${hero.name} แล้ว`); openHeroModal(hero.id); renderAll(); });
  }

  // ==================== EVENT LISTENERS ====================
  el.btnStopThink.addEventListener('click', () => {
    ns.Stockfish.forceFinishSearch();
    showToast('⚡ หยุดคิดล่วงหน้า — ให้ AI ลงตัวที่ดีที่สุดที่คำนวณได้ตอนนี้ทันที!');
  });
  if (el.btnLlmQuickPill) {
    el.btnLlmQuickPill.addEventListener('click', () => switchCenterTab('llm'));
  }

  el.selFormat.addEventListener('change', (e) => { engine.setFormat(e.target.value); resetTurnTimer(); renderAll(); runTurnGrandmaster(); });
  el.selSeries.addEventListener('change', (e) => { engine.initSeries(e.target.value, engine.format); resetTurnTimer(); renderAll(); showToast(`เปลี่ยนซีรีส์เป็น ${e.target.value} แล้ว`); runTurnGrandmaster(); });
  el.selMetaProfile.addEventListener('change', (e) => { engine.metaProfile = e.target.value; engine.saveLocal(); renderAll(); showToast(`📊 สลับตารางสถิติอ้างอิงเป็น ${ns.ProStats.TOURNAMENTS[engine.metaProfile].name}`); });
  el.btnGlobalBP.addEventListener('click', () => { engine.globalBP = !engine.globalBP; engine.saveLocal(); renderAll(); runTurnGrandmaster(); showToast(engine.globalBP ? 'เปิดโหมด Global Ban-Pick แล้ว' : 'ปิดโหมด Global Ban-Pick แล้ว'); });

  el.btnBlindMode.addEventListener('click', () => {
    engine.blindSparring = !engine.blindSparring;
    renderAll();
    showToast(engine.blindSparring
      ? '⚔️ เปิดโหมดซ้อมจริง! ซ่อนคำใบ้ & Mind-Game Bar ระหว่างดราฟ แล้วค่อยเฉลยพร้อมตรวจดราฟตอนจบ'
      : '🎓 เปิดโหมดโค้ช! โชว์คำแนะนำ Grandmaster & อ่านใจศัตรูแบบเรียลไทม์');
  });

  el.selPlayMode.addEventListener('change', (e) => { engine.playMode = e.target.value; renderAll(); runTurnGrandmaster(); });
  if (el.selAIStyle) {
    el.selAIStyle.addEventListener('change', (e) => {
      engine.aiStyle = e.target.value;
      engine.saveLocal();
      latestSF = null;
      latestSFKey = '';
      renderAll();
      runTurnGrandmaster();
      const stLabel = ns.Stockfish?.AI_STYLES?.[engine.aiStyle]?.label || engine.aiStyle;
      showToast(`🎯 สลับสไตล์ AI เป็น ${stLabel}`);
    });
  }
  el.btnUndo.addEventListener('click', () => { clearTimeout(aiTimeout); if (engine.undo()) { resetTurnTimer(); renderAll(); runTurnGrandmaster(); showToast('ย้อนกลับ 1 ขั้น'); } });
  el.btnRedo.addEventListener('click', () => { clearTimeout(aiTimeout); if (engine.redo()) { resetTurnTimer(); renderAll(); runTurnGrandmaster(); showToast('ทำซ้ำ 1 ขั้น'); } });
  el.btnSwapSides.addEventListener('click', () => { engine.swapSidesCurrentGame(); renderAll(); runTurnGrandmaster(); showToast('สลับฝั่ง Blue / Red เรียบร้อย'); });
  el.btnResetGame.addEventListener('click', () => { clearTimeout(aiTimeout); engine.resetCurrentGame(); resetTurnTimer(); renderAll(); runTurnGrandmaster(); showToast(`รีเซ็ตเกมที่ ${engine.currentGameIndex + 1} เรียบร้อย`); });
  el.btnExportPNG.addEventListener('click', () => { ns.ExportCanvas.exportDraftPNG(engine); showToast('📸 ดาวน์โหลดรูปภาพสรุปดราฟ 1920×1080 PNG แล้ว!'); });

  el.btnShare.addEventListener('click', () => {
    const url = engine.buildShareURL();
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(() => showToast('🔗 คัดลอกลิงก์แชร์ดราฟลงคลิปบอร์ดแล้ว!'))
        .catch(() => { window.location.hash = url.split('#')[1]; showToast('🔗 อัปเดตลิงก์แชร์ที่ Address Bar แล้ว!'); });
    } else { window.location.hash = url.split('#')[1]; showToast('🔗 อัปเดตลิงก์แชร์ที่ Address Bar แล้ว!'); }
  });

  el.btnStreamMode.addEventListener('click', () => {
    const on = document.body.classList.toggle('stream-mode');
    el.btnStreamMode.classList.toggle('active', on);
    showToast(on ? '📺 เปิดโหมดสตรีม / OBS (ซ่อนแผงโค้ช)' : 'ปิดโหมดสตรีมแล้ว');
  });

  el.btnMute.addEventListener('click', () => { const m = !ns.AudioSFX.isMuted(); ns.AudioSFX.setMuted(m); el.btnMute.textContent = m ? '🔇' : '🔊'; });

  el.btnBlueWin.addEventListener('click', () => { engine.setWinner('blue'); renderAll(); });
  el.btnRedWin.addEventListener('click', () => { engine.setWinner('red'); renderAll(); });

  el.gameTabs.addEventListener('click', (e) => {
    const btn = e.target.closest('.game-tab');
    if (!btn) return;
    clearTimeout(aiTimeout);
    engine.switchGame(Number(btn.dataset.game));
    resetTurnTimer();
    renderAll();
    runTurnGrandmaster();
  });

  el.btnTimerToggle.addEventListener('click', () => { timerPaused = !timerPaused; updateTimerUI(); });
  el.btnTimerCycle.addEventListener('click', () => { const opts = [30, 45, 60, 0]; engine.timerSetting = opts[(opts.indexOf(engine.timerSetting) + 1) % opts.length]; resetTurnTimer(); });

  document.querySelectorAll('.center-tab').forEach((btn) => btn.addEventListener('click', () => switchCenterTab(btn.dataset.tab)));
  el.heroSearch.addEventListener('input', (e) => { searchQuery = e.target.value; el.btnClearSearch.classList.toggle('hidden', !searchQuery); renderHeroGrid(); });
  el.btnClearSearch.addEventListener('click', () => { searchQuery = ''; el.heroSearch.value = ''; el.btnClearSearch.classList.add('hidden'); renderHeroGrid(); el.heroSearch.focus(); });
  el.selSortBy.addEventListener('change', (e) => { sortBy = e.target.value; renderHeroGrid(); });
  el.laneFilters.addEventListener('click', (e) => {
    const pill = e.target.closest('.filter-pill');
    if (!pill) return;
    activeFilter = pill.dataset.filter;
    el.laneFilters.querySelectorAll('.filter-pill').forEach((p) => p.classList.toggle('active', p === pill));
    renderHeroGrid();
  });

  el.aiRecList.addEventListener('click', (e) => { const chip = e.target.closest('.ai-rec-chip'); if (chip) selectHero(chip.dataset.recHero, true); });
  el.heroGrid.addEventListener('click', (e) => { const card = e.target.closest('.hero-card'); if (card) selectHero(card.dataset.heroId, false); });
  el.heroGrid.addEventListener('dblclick', (e) => { const card = e.target.closest('.hero-card'); if (card) selectHero(card.dataset.heroId, true); });
  el.heroGrid.addEventListener('contextmenu', (e) => { const card = e.target.closest('.hero-card'); if (card) { e.preventDefault(); openHeroModal(card.dataset.heroId); } });

  el.btnLockIn.addEventListener('click', () => { if (engine.selectedHeroId && !engine.isAITurn()) executeLockIn(engine.selectedHeroId); });
  el.btnInspectHero.addEventListener('click', () => { if (engine.selectedHeroId) openHeroModal(engine.selectedHeroId); });
  el.btnRandomPick.addEventListener('click', () => {
    if (engine.isAITurn()) return;
    const pool = ns.HEROES.filter((h) => engine.getHeroAvailability(h.id).ok);
    if (pool.length) selectHero(pool[Math.floor(Math.random() * pool.length)].id, false);
  });

  function handleSlotContainerClick(e) {
    const laneBtn = e.target.closest('[data-action="lane"]');
    if (laneBtn) { engine.cycleSlotLane(laneBtn.dataset.side, Number(laneBtn.dataset.slot)); ns.AudioSFX.playSelect(); renderPicks(); return; }
    const inspectBtn = e.target.closest('[data-action="inspect"]');
    if (inspectBtn) { openHeroModal(inspectBtn.dataset.hero); return; }

    const swapBtn = e.target.closest('[data-action="swap"]');
    if (swapBtn) {
      const side = swapBtn.dataset.side, slot = Number(swapBtn.dataset.slot);
      if (engine.swapPending && engine.swapPending.side === side) {
        if (engine.swapPending.slot !== slot) { engine.swapPickSlots(side, engine.swapPending.slot, slot); ns.AudioSFX.playSelect(); showToast('⇄ สลับตำแหน่งฮีโร่เรียบร้อย'); }
        engine.swapPending = null;
      } else { engine.swapPending = { side, slot }; showToast('คลิกปุ่ม ⇄ ที่อีกช่องในทีมเดียวกันเพื่อสลับ'); }
      renderPicks();
      return;
    }

    if (engine.format === 'FREE') {
      const slotEl = e.target.closest('[data-slot]');
      if (slotEl) {
        engine.freeTarget = { side: slotEl.dataset.side, type: slotEl.dataset.type, slot: Number(slotEl.dataset.slot) };
        renderScoreboardAndBans(); renderPicks(); renderAICoachStrip(); renderLockInBar(); runTurnGrandmaster();
      }
    }
  }

  function handleSlotContextMenu(e) {
    if (engine.format !== 'FREE') return;
    const slotEl = e.target.closest('[data-slot]');
    if (!slotEl) return;
    e.preventDefault();
    engine.clearFreeSlot(slotEl.dataset.side, slotEl.dataset.type, Number(slotEl.dataset.slot));
    renderAll(); runTurnGrandmaster(); showToast('ล้างช่องเรียบร้อย');
  }

  [el.bluePicks, el.redPicks, el.blueBans, el.redBans].forEach((node) => {
    node.addEventListener('click', handleSlotContainerClick);
    node.addEventListener('contextmenu', handleSlotContextMenu);
  });

  el.btnCloseModal.addEventListener('click', () => el.heroModal.classList.add('hidden'));
  el.heroModal.addEventListener('click', (e) => { if (e.target === el.heroModal) el.heroModal.classList.add('hidden'); });

  document.addEventListener('keydown', (e) => {
    const tag = document.activeElement?.tagName;
    const isInput = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
    if (e.key === 'Escape') { el.heroModal.classList.add('hidden'); engine.swapPending = null; renderPicks(); return; }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); el.btnUndo.click(); return; }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); el.btnRedo.click(); return; }
    if (isInput) { if (e.key === 'Enter' && document.activeElement === el.heroSearch && engine.selectedHeroId) el.btnLockIn.click(); return; }
    if (e.key === 'Enter' && engine.selectedHeroId && !engine.isAITurn()) { e.preventDefault(); executeLockIn(engine.selectedHeroId); }
    else if (e.key === '/') { e.preventDefault(); el.heroSearch.focus(); }
    else if (e.key === ' ') { e.preventDefault(); el.btnTimerToggle.click(); }
    else if (e.key.toLowerCase() === 'm') { el.btnMute.click(); }
  });

  renderAll();
  startTimerTick();
  runTurnGrandmaster();
})();
