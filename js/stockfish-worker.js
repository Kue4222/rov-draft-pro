// RoV Draft Pro — Dedicated Off-Main-Thread Stockfish Search & Pondering Web Worker
// Runs full PVS Alpha-Beta (Depth 8-10) + UCB1 MCTS Rollouts + Multi-PV off the UI thread for 60fps 0-jank drafting!
// Automatically bypassed on file:// (main-thread fallback keeps 100% file:// compatibility).

self.window = self;
self.__ROV_IN_WORKER__ = true;

try {
  importScripts(
    '../data/heroes.js',
    '../data/hero-kits.js',
    '../data/matchups-and-comps.js',
    'coach-brain.js',
    '../data/pro-stats-2026.js',
    'draft-engine.js',
    'conditional-rules.js',
    'mindgame-engine.js',
    'combat-simulator.js',
    '../data/neural-model-weights.js',
    'neural-model.js',
    'scouting-series.js',
    'ai-advisor.js',
    'stockfish-engine.js'
  );
} catch (err) {
  self.postMessage({ type: 'BOOT_ERROR', error: String(err && err.message ? err.message : err) });
}

(function () {
  const ns = self.RovDraft;
  if (!ns || !ns.Stockfish) {
    self.postMessage({ type: 'BOOT_ERROR', error: 'RovDraft.Stockfish failed to load in worker' });
    return;
  }

  ns.Stockfish.ensureInitialized();
  self.postMessage({ type: 'READY' });

  let activeReqId = 0;

  function buildWorkerEngine(snap) {
    const g = {
      bans: {
        blue: Array.isArray(snap.bans?.blue) ? snap.bans.blue.slice() : [],
        red: Array.isArray(snap.bans?.red) ? snap.bans.red.slice() : []
      },
      picks: {
        blue: Array.isArray(snap.picks?.blue) ? snap.picks.blue.slice() : [],
        red: Array.isArray(snap.picks?.red) ? snap.picks.red.slice() : []
      },
      stepIndex: Number(snap.stepIndex) || 0,
      blueTeamKey: snap.blueTeamKey || 'A',
      resolvedAIStyle: snap.resolvedAIStyle || null,
      draftSeed: Number.isFinite(snap.draftSeed) ? snap.draftSeed : 0
    };
    const globalBlue = new Set(Array.isArray(snap.globalBlue) ? snap.globalBlue : []);
    const globalRed = new Set(Array.isArray(snap.globalRed) ? snap.globalRed : []);
    const seq = Array.isArray(snap.sequence) ? snap.sequence : [];
    const currentStep = snap.currentStep || null;
    const isGame7 = Boolean(snap.isGame7Reset);
    const gamesCount = Number(snap.gamesCount) || 1;

    return {
      format: snap.format || 'RPL4',
      seriesFormat: snap.seriesFormat || 'BO5',
      globalBP: Boolean(snap.globalBP),
      currentGameIndex: Number(snap.currentGameIndex) || 0,
      games: new Array(gamesCount).fill(null),
      aiStyle: snap.aiStyle || 'RANDOM',
      metaProfile: snap.metaProfile || 'COMBINED',
      playMode: snap.playMode || 'SOLO',
      currentGame: g,
      isGame7Reset() { return isGame7; },
      getCurrentStep() { return currentStep; },
      getSequence() { return seq; },
      getGlobalUsedBySide() { return { blue: globalBlue, red: globalRed }; },
      isAITurn() { return Boolean(snap.isAITurn); }
    };
  }

  function compactResult(res) {
    if (!res) return null;
    return {
      stage: res.stage,
      depth: res.depth,
      nodes: res.nodes,
      rollouts: res.rollouts,
      elapsedMs: res.elapsedMs,
      evalBlue: res.evalBlue,
      evalScore: res.evalScore,
      bestScore: res.bestScore,
      workerUsed: true,
      nnueUsed: Boolean(res.nnueUsed !== false),
      puctUsed: Boolean(res.puctUsed !== false),
      llmPriorUsed: Boolean(res.llmPriorUsed),
      llmPriorPlan: res.llmPriorPlan || '',
      pv: res.pv || [],
      enemyMind: res.enemyMind || null,
      multiPV: (res.multiPV || []).map((line) => ({
        kind: line.kind,
        label: line.label,
        badge: line.badge,
        summary: line.summary,
        heroId: line.hero?.id || line.heroId,
        score: line.score,
        evalBlue: line.evalBlue,
        confidence: line.confidence,
        pv: line.pv || []
      })),
      recommendations: (res.recommendations || []).map((rec) => ({
        heroId: rec.hero?.id,
        score: rec.score,
        confidence: rec.confidence,
        mctsRollouts: rec.mctsRollouts || 0,
        tag: rec.tag,
        tagCls: rec.tagCls,
        reason: rec.reason,
        intentFactors: rec.intentFactors || [],
        lanePlan: rec.lanePlan || null,
        swing: rec.swing,
        predictedReply: rec.predictedReply ? {
          side: rec.predictedReply.side,
          type: rec.predictedReply.type,
          heroId: rec.predictedReply.hero?.id || null
        } : null,
        pv: rec.pv || []
      })),
      allScored: (res.allScored || []).slice(0, 16).map((it) => ({
        heroId: it.hero?.id,
        score: it.score,
        abScore: it.abScore,
        immScore: it.immScore,
        mctsCount: it._mctsCount || 0,
        pv: it.pv || []
      }))
    };
  }

  self.onmessage = async function (ev) {
    const msg = ev && ev.data;
    if (!msg || typeof msg !== 'object') return;

    if (msg.type === 'STOP' || msg.type === 'CANCEL_PONDER') {
      if (!msg.reqId || msg.reqId === activeReqId) {
        ns.Stockfish.forceFinishSearch();
      }
      return;
    }

    if (msg.type === 'SEARCH' || msg.type === 'PONDER') {
      const reqId = Number(msg.reqId) || 0;
      activeReqId = reqId;

      try {
        // Sync dynamic CoachBrain rules & ProStats CSV overrides cleanly before every search
        if (msg.coachSnap && ns.CoachBrain && typeof ns.CoachBrain.syncFromSnapshot === 'function') {
          ns.CoachBrain.syncFromSnapshot(msg.coachSnap);
        }
        if (msg.proOverridesSnap !== undefined && ns.ProStats && typeof ns.ProStats.syncCustomOverrides === 'function') {
          ns.ProStats.syncCustomOverrides(msg.proOverridesSnap);
        }
        if (msg.neuralSnap && ns.NeuralModel && typeof ns.NeuralModel.syncFromSnapshot === 'function') {
          ns.NeuralModel.syncFromSnapshot(msg.neuralSnap);
        }
        if (msg.scoutingSnap && ns.ScoutingSeries && typeof ns.ScoutingSeries.syncFromSnapshot === 'function') {
          ns.ScoutingSeries.syncFromSnapshot(msg.scoutingSnap);
        }

        const fakeEngine = buildWorkerEngine(msg.engineSnap || {});
        const opts = Object.assign({}, msg.options || {}, {
          useWorker: false,
          allowPonderHit: false,
          onProgress: (p) => {
            if (reqId !== activeReqId) return;
            self.postMessage({ type: 'PROGRESS', reqId, isPonder: msg.type === 'PONDER', progress: p });
          }
        });

        const res = await ns.Stockfish.runStockfishSearch(fakeEngine, opts);
        if (reqId !== activeReqId && !res) {
          self.postMessage({ type: 'CANCELLED', reqId });
          return;
        }
        self.postMessage({
          type: 'RESULT',
          reqId,
          isPonder: msg.type === 'PONDER',
          ponderKey: msg.ponderKey || null,
          result: compactResult(res)
        });
      } catch (err) {
        self.postMessage({
          type: 'ERROR',
          reqId,
          error: String(err && err.message ? err.message : err)
        });
      }
    }
  };
})();
