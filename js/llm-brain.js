// RoV Draft Pro — Hybrid Stockfish × Multi-Backend LLM Grandmaster Co-Thinker (v2)
// Supports 3 economical + ultra-smart AI layers with ZERO network fetches on boot:
//   1. In-Browser WebGPU WebLLM (100% Free, 0 API Key): Qwen3 (0.6B/1.7B/4B), DeepSeek-R1-Distill-1.5B, Gemma-2-2B, Qwen2.5-1.5B
//   2. Optional Free/Cheap Cloud API (BYOK): Google Gemini 2.5 Flash-Lite, Groq Llama-3.3-70B, OpenRouter, Custom OpenAI-compatible
//   3. Optional Local Ollama (100% Private Local Server)
// Features: Full 2-Stage Fusion (Stage 0 Pre-Search Policy Prior + Stage 3 Post-Search Verification),
//           LRU Position Cache (0ms/0-token repeats), AbortController Timeouts (never locks busy),
//           Qwen3/DeepSeek <think> tag stripper, and strict Stockfish legality grounding (0% hallucination).

window.RovDraft = window.RovDraft || {};

(function (ns) {
  const SETTINGS_KEY = 'rov_draft_pro_llm_brain_v2';
  const LEGACY_SETTINGS_KEY = 'rov_draft_pro_llm_brain_v1';

  const MODELS = [
    {
      id: 'Qwen3-1.7B-q4f16_1-MLC',
      name: 'Qwen3 1.7B (แนะนำ · ฉลาด+ประหยัดสุด)',
      size: '~1.1 GB',
      vram: '2 GB+ VRAM',
      note: 'เจนใหม่ล่าสุด ฉลาดและแม่น JSON+ภาษาไทยกว่า Qwen2.5 มาก ใช้ VRAM เท่าเดิม',
      isQwen3: true
    },
    {
      id: 'Qwen3-0.6B-q4f16_1-MLC',
      name: 'Qwen3 0.6B (เบาสุด · โหลดไวมาก)',
      size: '~450 MB',
      vram: '1 GB+ VRAM',
      note: 'ประหยัด RAM/VRAM ที่สุด เหมาะกับโน้ตบุ๊ก/การ์ดจอออนบอร์ด คิดไวเสี้ยววิ',
      isQwen3: true
    },
    {
      id: 'Qwen3-4B-q4f16_1-MLC',
      name: 'Qwen3 4B (Grandmaster Pro)',
      size: '~2.5 GB',
      vram: '4 GB+ VRAM',
      note: 'อ่านเกม 5v5 กับดักดราฟต์ และอธิบายโค้ชภาษาไทยระดับสูงสุดในเบราว์เซอร์',
      isQwen3: true
    },
    {
      id: 'DeepSeek-R1-Distill-Qwen-1.5B-q4f16_1-MLC',
      name: 'DeepSeek-R1 Distill 1.5B (สาย Reasoning)',
      size: '~1.1 GB',
      vram: '2 GB+ VRAM',
      note: 'เด่นด้านตรรกะแก้ทางคอมพ์และจับแพตเทิร์นดักแบน (ตัด <think> อัตโนมัติ)',
      isReasoning: true
    },
    {
      id: 'gemma-2-2b-it-q4f16_1-MLC',
      name: 'Google Gemma 2 2B Instruct',
      size: '~1.6 GB',
      vram: '3 GB+ VRAM',
      note: 'โมเดลจาก Google ภาษาไทยลื่นไหล อ่านคำอธิบายโค้ชเข้าใจง่าย'
    },
    {
      id: 'Qwen2.5-1.5B-Instruct-q4f16_1-MLC',
      name: 'Qwen2.5 1.5B Instruct (รุ่นคลาสสิกเสถียร)',
      size: '~1.1 GB',
      vram: '2 GB+ VRAM',
      note: 'ตัวสำรองเสถียร 100% รองรับการ์ดจอและเบราว์เซอร์ WebGPU ทุกรุ่น'
    }
  ];

  const CLOUD_PRESETS = {
    gemini: {
      id: 'gemini',
      name: 'Google Gemini 2.5 Flash-Lite (ฟรี Tier 1,000 ตา/วัน · เร็วมาก)',
      url: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
      defaultModel: 'gemini-2.5-flash-lite',
      pillLabel: '☁️ Gemini×SF',
      keyHint: 'AIza... (รับฟรีที่ aistudio.google.com)'
    },
    groq: {
      id: 'groq',
      name: 'Groq Free Tier (Llama 3.3 70B · เร็ว 300+ tok/s ฟรี)',
      url: 'https://api.groq.com/openai/v1/chat/completions',
      defaultModel: 'llama-3.3-70b-versatile',
      pillLabel: '☁️ Groq×SF',
      keyHint: 'gsk_... (รับฟรีที่ console.groq.com)'
    },
    openrouter: {
      id: 'openrouter',
      name: 'OpenRouter (เลือกโมเดลฟรี/ถูกได้ทุกค่าย)',
      url: 'https://openrouter.ai/api/v1/chat/completions',
      defaultModel: 'google/gemini-2.5-flash-lite',
      pillLabel: '☁️ Router×SF',
      keyHint: 'sk-or-... (openrouter.ai)'
    },
    custom: {
      id: 'custom',
      name: 'Custom OpenAI-Compatible Endpoint',
      url: 'https://api.openai.com/v1/chat/completions',
      defaultModel: 'gpt-4o-mini',
      pillLabel: '☁️ Cloud×SF',
      keyHint: 'API Key...'
    }
  };

  let settings = {
    selectedModelId: MODELS[0].id,
    coThinkEnabled: true,
    coThinkWeight: 5.5,
    // Cloud API (BYOK, optional — NEVER called unless cloudEnabled && cloudApiKey!)
    cloudEnabled: false,
    cloudProvider: 'gemini',
    cloudUrl: CLOUD_PRESETS.gemini.url,
    cloudModel: CLOUD_PRESETS.gemini.defaultModel,
    cloudApiKey: '',
    // Local Ollama (optional)
    ollamaEnabled: false,
    ollamaUrl: 'http://localhost:11434/v1/chat/completions',
    ollamaModel: 'qwen3:4b'
  };

  function loadSettings() {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY) || localStorage.getItem(LEGACY_SETTINGS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          settings = Object.assign({}, settings, parsed);
        }
      }
    } catch (_) {}
  }

  function saveSettings() {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch (_) {}
  }

  loadSettings();

  let webllmModule = null;
  let mlcEngine = null;
  let loadedModelId = null;
  let status = 'idle'; // 'idle' | 'loading' | 'ready' | 'error'
  let lastProgress = { pct: 0, text: 'ยังไม่โหลดโมเดล (ใช้ Stockfish Dual-Head NNUE + PUCT ฟรีทันที หรือเลือก WebGPU/Cloud ด้านล่าง)' };
  let gpuInfo = null;
  let busy = false;
  let lastCoThought = null;
  let lastError = '';

  // ==================== CROSS-TURN & Bo5/Bo7 STRATEGIC DRAFT MEMORY ====================
  const draftMemory = {
    gameIndex: 0,
    ourPlan: '',
    enemySuspectedPlan: '',
    trapsSpotted: [],
    seriesNotes: [],
    vetoHistory: []
  };

  function syncDraftMemoryContext(engine) {
    if (!engine || !engine.currentGame) return;
    const gi = Number(engine.currentGameIndex) || 0;
    const stepIdx = Number(engine.currentGame.stepIndex) || 0;
    if (gi !== draftMemory.gameIndex) {
      if (draftMemory.ourPlan) {
        draftMemory.seriesNotes.push(`G${draftMemory.gameIndex + 1}: ${draftMemory.ourPlan}`);
        if (draftMemory.seriesNotes.length > 6) draftMemory.seriesNotes.shift();
      }
      draftMemory.gameIndex = gi;
      draftMemory.ourPlan = '';
      draftMemory.enemySuspectedPlan = '';
      draftMemory.trapsSpotted = [];
      draftMemory.vetoHistory = [];
    } else if (stepIdx === 0 && (engine.currentGame.bans.blue || []).filter(Boolean).length === 0) {
      draftMemory.ourPlan = '';
      draftMemory.enemySuspectedPlan = '';
      draftMemory.trapsSpotted = [];
      draftMemory.vetoHistory = [];
    }
  }

  function formatMemorySnippet() {
    const parts = [];
    if (draftMemory.ourPlan) parts.push(`OurPlan:${draftMemory.ourPlan}`);
    if (draftMemory.enemySuspectedPlan) parts.push(`EnemySuspect:${draftMemory.enemySuspectedPlan}`);
    if (draftMemory.trapsSpotted.length) parts.push(`Traps:${draftMemory.trapsSpotted.slice(-2).join(';')}`);
    if (draftMemory.seriesNotes.length) parts.push(`Series:${draftMemory.seriesNotes.slice(-2).join(' | ')}`);
    return parts.join(' | ');
  }

  function resetDraftMemory(fullSeries = false) {
    draftMemory.ourPlan = '';
    draftMemory.enemySuspectedPlan = '';
    draftMemory.trapsSpotted = [];
    draftMemory.vetoHistory = [];
    if (fullSeries) draftMemory.seriesNotes = [];
  }

  function getDraftMemory() {
    return {
      gameIndex: draftMemory.gameIndex,
      ourPlan: draftMemory.ourPlan,
      enemySuspectedPlan: draftMemory.enemySuspectedPlan,
      trapsSpotted: draftMemory.trapsSpotted.slice(),
      seriesNotes: draftMemory.seriesNotes.slice(),
      vetoHistory: draftMemory.vetoHistory.slice()
    };
  }

  // ==================== LRU STATE CACHE (SAVES TOKENS & GPU ON REPEATS / UNDO / PONDER!) ====================
  const MAX_CACHE = 96;
  const priorCache = new Map();
  const verifyCache = new Map();
  const stats = {
    priorCalls: 0,
    priorHits: 0,
    verifyCalls: 0,
    verifyHits: 0,
    savedTokensEst: 0,
    timeouts: 0
  };

  function lruSet(map, key, val) {
    if (map.has(key)) map.delete(key);
    map.set(key, val);
    if (map.size > MAX_CACHE) {
      const oldestKey = map.keys().next().value;
      if (oldestKey !== undefined) map.delete(oldestKey);
    }
  }

  function clearCaches() {
    priorCache.clear();
    verifyCache.clear();
  }

  function getActiveBackend() {
    if (settings.cloudEnabled && settings.cloudApiKey && settings.cloudUrl) {
      const preset = CLOUD_PRESETS[settings.cloudProvider] || CLOUD_PRESETS.custom;
      return {
        kind: 'cloud',
        provider: settings.cloudProvider || 'custom',
        label: `Cloud API (${settings.cloudModel || preset.defaultModel})`,
        pillText: preset.pillLabel || '☁️ Cloud×SF',
        model: settings.cloudModel || preset.defaultModel
      };
    }
    if (status === 'ready' && mlcEngine) {
      const shortM = String(loadedModelId || '').replace(/-q4f\d+_1-MLC$/i, '');
      return {
        kind: 'webgpu',
        provider: 'webgpu',
        label: `WebGPU (${shortM})`,
        pillText: '🤖 WebGPU×SF',
        model: loadedModelId
      };
    }
    if (settings.ollamaEnabled && settings.ollamaUrl) {
      return {
        kind: 'ollama',
        provider: 'ollama',
        label: `Local Ollama (${settings.ollamaModel || 'qwen3:4b'})`,
        pillText: '🖥️ Ollama×SF',
        model: settings.ollamaModel || 'qwen3:4b'
      };
    }
    return {
      kind: 'none',
      provider: 'none',
      label: 'Stockfish Dual-Head NNUE Only',
      pillText: '🤖 LLM: OFF',
      model: ''
    };
  }

  function makeBoardCacheKey(engine, stageTag, extraKey = '') {
    const g = engine.currentGame;
    const step = engine.getCurrentStep();
    const backend = getActiveBackend();
    return [
      stageTag,
      backend.kind,
      backend.model,
      Number(settings.coThinkWeight || 5.5).toFixed(1),
      engine.aiStyle || 'RPL',
      engine.format || 'RPL4',
      g.stepIndex,
      step ? `${step.side}:${step.type}` : 'done',
      'bb:' + (g.bans.blue || []).filter(Boolean).join(','),
      'rb:' + (g.bans.red || []).filter(Boolean).join(','),
      'bp:' + (g.picks.blue || []).filter(Boolean).join(','),
      'rp:' + (g.picks.red || []).filter(Boolean).join(','),
      extraKey
    ].join('|');
  }

  // ==================== <think> TAG STRIPPER & ROBUST JSON EXTRACTOR (QWEN3 / DEEPSEEK-R1 SAFE!) ====================
  function stripThinkTags(rawText) {
    let s = String(rawText || '');
    // Remove closed <think>...</think> blocks
    s = s.replace(/<think>[\s\S]*?<\/think>/gi, '');
    // If truncated mid-thought (unclosed <think>), strip from <think> to end unless JSON follows
    const openIdx = s.search(/<think>/i);
    if (openIdx >= 0) {
      const before = s.slice(0, openIdx).trim();
      const after = s.slice(openIdx);
      const jsonIdx = after.indexOf('{');
      s = before || (jsonIdx >= 0 ? after.slice(jsonIdx) : '');
    }
    return s.trim();
  }

  function extractJsonBlock(rawText) {
    let s = stripThinkTags(rawText);
    if (!s) return null;
    // Strip ```json ... ``` markdown fences
    s = s.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
    try { return JSON.parse(s); } catch (_) {}
    const start = s.indexOf('{');
    const end = s.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try { return JSON.parse(s.slice(start, end + 1)); } catch (_) {}
    }
    return null;
  }

  function isThinkingModel(modelId) {
    const m = String(modelId || '').toLowerCase();
    return m.includes('qwen3') || m.includes('deepseek-r1') || m.includes('qwq');
  }

  // ==================== WEBGPU HARDWARE CHECK & LAZY WEBLLM LOADER ====================
  async function checkWebGPU() {
    if (gpuInfo) return gpuInfo;
    if (typeof navigator === 'undefined' || !navigator.gpu) {
      gpuInfo = { supported: false, label: 'เบราว์เซอร์นี้ยังไม่เปิด WebGPU (แนะนำ Chrome/Edge รุ่นล่าสุด หรือใช้ Cloud API ด้านล่าง)' };
      return gpuInfo;
    }
    try {
      const adapter = await navigator.gpu.requestAdapter();
      if (!adapter) {
        gpuInfo = { supported: false, label: 'ไม่พบการ์ดจอที่รองรับ WebGPU (เช็ก Hardware Acceleration หรือใช้ Cloud API ฟรี)' };
        return gpuInfo;
      }
      const info = adapter.info || (typeof adapter.requestAdapterInfo === 'function' ? await adapter.requestAdapterInfo() : {}) || {};
      const maxBufMB = adapter.limits && adapter.limits.maxBufferSize
        ? Math.round(adapter.limits.maxBufferSize / (1024 * 1024))
        : 0;
      const desc = [info.vendor, info.architecture, info.description].filter(Boolean).join(' · ') || 'WebGPU Hardware Ready';
      gpuInfo = {
        supported: true,
        vendor: info.vendor || '',
        architecture: info.architecture || '',
        description: info.description || '',
        maxBufferMB: maxBufMB,
        label: `✅ WebGPU พร้อมใช้งาน (${desc}${maxBufMB ? ` · MaxBuf ${maxBufMB}MB` : ''})`
      };
      return gpuInfo;
    } catch (err) {
      gpuInfo = { supported: false, label: `ตรวจ WebGPU ไม่สำเร็จ: ${err && err.message ? err.message : err}` };
      return gpuInfo;
    }
  }

  async function importWebLLMLazy() {
    if (webllmModule) return webllmModule;
    const urls = [
      'https://esm.run/@mlc-ai/web-llm',
      'https://cdn.jsdelivr.net/npm/@mlc-ai/web-llm/+esm'
    ];
    let lastErr = null;
    for (let i = 0; i < urls.length; i++) {
      try {
        webllmModule = await import(urls[i]);
        if (webllmModule && typeof webllmModule.CreateMLCEngine === 'function') {
          return webllmModule;
        }
      } catch (err) {
        lastErr = err;
      }
    }
    throw lastErr || new Error('ไม่สามารถโหลดไลบรารี @mlc-ai/web-llm ได้ (ตรวจสอบอินเทอร์เน็ตหรือเปิดผ่าน http://localhost:8787/)');
  }

  function resolveAvailableWebLLMModel(mod, requestedId) {
    const list = mod && mod.prebuiltAppConfig && Array.isArray(mod.prebuiltAppConfig.model_list)
      ? mod.prebuiltAppConfig.model_list
      : null;
    if (!list || !list.length) return { id: requestedId, fallbackUsed: false };
    const ids = new Set(list.map((m) => m.model_id));
    if (ids.has(requestedId)) return { id: requestedId, fallbackUsed: false };

    // Case-insensitive match
    const lowerReq = String(requestedId || '').toLowerCase();
    const ciHit = list.find((m) => String(m.model_id || '').toLowerCase() === lowerReq);
    if (ciHit) return { id: ciHit.model_id, fallbackUsed: false };

    // Graceful fallback if CDN version lacks a brand-new Qwen3 ID
    const fallbackOrder = [
      'Qwen3-1.7B-q4f16_1-MLC',
      'Qwen3-0.6B-q4f16_1-MLC',
      'Qwen2.5-1.5B-Instruct-q4f16_1-MLC',
      'Qwen2.5-3B-Instruct-q4f16_1-MLC',
      'Llama-3.2-3B-Instruct-q4f16_1-MLC',
      'Qwen2.5-0.5B-Instruct-q4f16_1-MLC'
    ];
    for (let i = 0; i < fallbackOrder.length; i++) {
      if (ids.has(fallbackOrder[i])) {
        return { id: fallbackOrder[i], fallbackUsed: true };
      }
    }
    return { id: requestedId, fallbackUsed: false };
  }

  async function loadModel(modelId = settings.selectedModelId, onProgress = null) {
    if (status === 'loading') return { ok: false, error: 'กำลังโหลดโมเดลอยู่แล้ว' };
    if (mlcEngine && loadedModelId === modelId && status === 'ready') {
      return { ok: true, modelId };
    }

    const gpu = await checkWebGPU();
    if (!gpu.supported) {
      status = 'error';
      lastProgress = { pct: 0, text: gpu.label };
      if (onProgress) onProgress(lastProgress);
      return { ok: false, error: gpu.label };
    }

    status = 'loading';
    settings.selectedModelId = modelId;
    saveSettings();
    lastProgress = { pct: 2, text: 'กำลังเชื่อมต่อ WebLLM Runtime (โหลดครั้งแรกจะแคชลงเครื่องถาวร)...' };
    if (onProgress) onProgress(lastProgress);

    try {
      if (mlcEngine && typeof mlcEngine.unload === 'function') {
        try { await mlcEngine.unload(); } catch (_) {}
      }
      mlcEngine = null;
      loadedModelId = null;

      const mod = await importWebLLMLazy();
      const resolved = resolveAvailableWebLLMModel(mod, modelId);
      const actualModelId = resolved.id;
      if (resolved.fallbackUsed) {
        lastProgress = { pct: 5, text: `CDN ยังไม่มี ${modelId} → สลับเป็น ${actualModelId} อัตโนมัติ...` };
        if (onProgress) onProgress(lastProgress);
      }

      mlcEngine = await mod.CreateMLCEngine(actualModelId, {
        initProgressCallback: (rep) => {
          const pct = Math.max(2, Math.min(99, Math.round((Number(rep && rep.progress) || 0) * 100)));
          lastProgress = {
            pct,
            text: (rep && rep.text) ? rep.text : `กำลังโหลดน้ำหนักโมเดล (${pct}%)...`
          };
          if (onProgress) onProgress(lastProgress);
        }
      });

      loadedModelId = actualModelId;
      status = 'ready';
      lastError = '';
      clearCaches();
      lastProgress = { pct: 100, text: `✅ โหลด ${actualModelId} สำเร็จ! พร้อมช่วย Stockfish คิดแบบ Full 2-Stage` };
      if (onProgress) onProgress(lastProgress);
      return { ok: true, modelId: actualModelId, fallbackUsed: resolved.fallbackUsed };
    } catch (err) {
      status = 'error';
      mlcEngine = null;
      loadedModelId = null;
      const msg = String(err && err.message ? err.message : err);
      lastError = msg;
      lastProgress = { pct: 0, text: `❌ โหลดโมเดลไม่สำเร็จ: ${msg}` };
      if (onProgress) onProgress(lastProgress);
      return { ok: false, error: msg };
    }
  }

  async function unloadModel() {
    if (mlcEngine && typeof mlcEngine.unload === 'function') {
      try { await mlcEngine.unload(); } catch (_) {}
    }
    mlcEngine = null;
    loadedModelId = null;
    status = 'idle';
    clearCaches();
    lastProgress = { pct: 0, text: 'คืนหน่วยความจำ GPU แล้ว (กลับไปใช้โหมด Stockfish Dual-Head NNUE)' };
    return { ok: true };
  }

  function isReady() {
    return getActiveBackend().kind !== 'none';
  }

  function isCoThinkActive() {
    return Boolean(settings.coThinkEnabled) && isReady();
  }

  function getStatus() {
    const active = getActiveBackend();
    return {
      status,
      ready: active.kind !== 'none',
      coThinkActive: isCoThinkActive(),
      activeBackend: active,
      loadedModelId,
      selectedModelId: settings.selectedModelId,
      coThinkEnabled: Boolean(settings.coThinkEnabled),
      coThinkWeight: Number(settings.coThinkWeight) || 5.5,
      cloudEnabled: Boolean(settings.cloudEnabled),
      cloudProvider: settings.cloudProvider || 'gemini',
      cloudUrl: settings.cloudUrl,
      cloudModel: settings.cloudModel,
      cloudHasKey: Boolean(settings.cloudApiKey && settings.cloudApiKey.trim().length >= 6),
      cloudApiKeyMasked: settings.cloudApiKey ? (settings.cloudApiKey.slice(0, 6) + '••••' + settings.cloudApiKey.slice(-4)) : '',
      ollamaEnabled: Boolean(settings.ollamaEnabled),
      ollamaUrl: settings.ollamaUrl,
      ollamaModel: settings.ollamaModel,
      progress: lastProgress,
      gpu: gpuInfo,
      busy,
      lastCoThought,
      lastError,
      cacheSize: priorCache.size + verifyCache.size,
      stats: Object.assign({}, stats)
    };
  }

  function updateSettings(patch) {
    if (!patch || typeof patch !== 'object') return getStatus();
    let cacheDirty = false;
    if (typeof patch.selectedModelId === 'string') settings.selectedModelId = patch.selectedModelId;
    if (typeof patch.coThinkEnabled === 'boolean') settings.coThinkEnabled = patch.coThinkEnabled;
    if (Number.isFinite(Number(patch.coThinkWeight))) {
      settings.coThinkWeight = Math.max(1.5, Math.min(8.5, Number(patch.coThinkWeight)));
      cacheDirty = true;
    }
    if (typeof patch.cloudEnabled === 'boolean') { settings.cloudEnabled = patch.cloudEnabled; cacheDirty = true; }
    if (typeof patch.cloudProvider === 'string' && CLOUD_PRESETS[patch.cloudProvider]) {
      settings.cloudProvider = patch.cloudProvider;
      cacheDirty = true;
    }
    if (typeof patch.cloudUrl === 'string') { settings.cloudUrl = patch.cloudUrl.trim(); cacheDirty = true; }
    if (typeof patch.cloudModel === 'string') { settings.cloudModel = patch.cloudModel.trim(); cacheDirty = true; }
    if (typeof patch.cloudApiKey === 'string') { settings.cloudApiKey = patch.cloudApiKey.trim(); cacheDirty = true; }
    if (typeof patch.ollamaEnabled === 'boolean') { settings.ollamaEnabled = patch.ollamaEnabled; cacheDirty = true; }
    if (typeof patch.ollamaUrl === 'string') { settings.ollamaUrl = patch.ollamaUrl.trim(); cacheDirty = true; }
    if (typeof patch.ollamaModel === 'string') { settings.ollamaModel = patch.ollamaModel.trim(); cacheDirty = true; }
    if (cacheDirty) clearCaches();
    saveSettings();
    return getStatus();
  }

  // ==================== HTTP FETCH WITH ABORT TIMEOUT (NEVER HANGS BUSY!) ====================
  async function fetchWithTimeout(url, fetchOpts, timeoutMs = 12000) {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
    try {
      const merged = controller ? Object.assign({}, fetchOpts, { signal: controller.signal }) : fetchOpts;
      return await fetch(url, merged);
    } catch (err) {
      if (err && err.name === 'AbortError') {
        stats.timeouts++;
        throw new Error(`หมดเวลาเชื่อมต่อ LLM (${Math.round(timeoutMs / 1000)}s timeout)`);
      }
      throw err;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  async function runCompletion(messages, { temperature = 0.22, maxTokens = 220, stream = false, onChunk = null, timeoutMs = 12000, jsonMode = false } = {}) {
    const active = getActiveBackend();

    // 1. Optional Free/Cheap Cloud API (Gemini Flash-Lite / Groq / OpenRouter / Custom)
    if (active.kind === 'cloud') {
      const headers = {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${settings.cloudApiKey}`
      };
      if (settings.cloudProvider === 'openrouter') {
        headers['HTTP-Referer'] = 'http://localhost:8787/';
        headers['X-Title'] = 'RoV Draft Pro';
      }
      const body = {
        model: active.model,
        messages,
        temperature,
        max_tokens: maxTokens,
        stream: false
      };
      if (jsonMode && settings.cloudProvider !== 'custom') {
        body.response_format = { type: 'json_object' };
      }
      const resp = await fetchWithTimeout(settings.cloudUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify(body)
      }, timeoutMs);
      if (!resp.ok) {
        const errTxt = await resp.text().catch(() => '');
        throw new Error(`Cloud API HTTP ${resp.status}${errTxt ? `: ${errTxt.slice(0, 120)}` : ''}`);
      }
      const data = await resp.json();
      const rawText = (data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content) || '';
      const clean = stripThinkTags(rawText);
      if (onChunk && clean) onChunk(clean, clean);
      return clean;
    }

    // 2. In-Browser WebGPU WebLLM (100% Free, 0 API Key)
    if (active.kind === 'webgpu' && mlcEngine) {
      if (stream) {
        const chunks = await mlcEngine.chat.completions.create({
          messages,
          temperature,
          max_tokens: maxTokens,
          stream: true
        });
        let rawFull = '';
        for await (const chunk of chunks) {
          const delta = chunk.choices && chunk.choices[0] && chunk.choices[0].delta ? (chunk.choices[0].delta.content || '') : '';
          if (delta) {
            rawFull += delta;
            const visible = stripThinkTags(rawFull);
            if (onChunk && visible) onChunk(delta, visible);
          }
        }
        return stripThinkTags(rawFull);
      }
      const res = await mlcEngine.chat.completions.create({
        messages,
        temperature,
        max_tokens: maxTokens,
        stream: false
      });
      const rawText = (res && res.choices && res.choices[0] && res.choices[0].message && res.choices[0].message.content) || '';
      return stripThinkTags(rawText);
    }

    // 3. Optional Local Ollama / OpenAI-compatible Endpoint
    if (active.kind === 'ollama') {
      const resp = await fetchWithTimeout(settings.ollamaUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: active.model,
          messages,
          temperature,
          max_tokens: maxTokens,
          stream: false
        })
      }, timeoutMs);
      if (!resp.ok) throw new Error(`Local Ollama HTTP ${resp.status}`);
      const data = await resp.json();
      const rawText = (data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content) || '';
      const clean = stripThinkTags(rawText);
      if (onChunk && clean) onChunk(clean, clean);
      return clean;
    }

    return null;
  }

  async function testConnection() {
    const active = getActiveBackend();
    if (active.kind === 'none') {
      return { ok: false, message: 'ยังไม่ได้เปิดใช้งาน WebGPU, Cloud API หรือ Local Ollama' };
    }
    if (busy) {
      return { ok: false, message: 'LLM กำลังประมวลผลอยู่ รอสักครู่แล้วกดทดสอบใหม่ครับ' };
    }
    busy = true;
    const t0 = performance.now();
    try {
      const reply = await runCompletion([
        { role: 'user', content: 'Reply with OK only. /no_think' }
      ], { temperature: 0, maxTokens: 16, stream: false, timeoutMs: 10000 });
      const ms = Math.round(performance.now() - t0);
      lastError = '';
      return { ok: Boolean(reply), latencyMs: ms, message: `✅ เชื่อมต่อ ${active.label} สำเร็จ (${ms}ms · "${String(reply).slice(0, 24)}")` };
    } catch (err) {
      const msg = String(err && err.message ? err.message : err);
      lastError = msg;
      return { ok: false, message: `❌ เชื่อมต่อไม่สำเร็จ: ${msg}` };
    } finally {
      busy = false;
    }
  }

  // ==================== COMPACT, TOKEN-SAVING ZERO-HALLUCINATION DRAFT BRIEFING ====================
  function buildDraftBriefing(engine, sfResult, compact = false) {
    const g = engine.currentGame;
    const step = engine.getCurrentStep();
    const bPicks = g.picks.blue.filter(Boolean);
    const rPicks = g.picks.red.filter(Boolean);
    const bBans = g.bans.blue.filter(Boolean);
    const rBans = g.bans.red.filter(Boolean);
    const fmtHero = (id) => {
      const h = ns.HERO_MAP && ns.HERO_MAP[id];
      return compact ? id : (h ? `${h.name}(${h.id})` : id);
    };
    const bCov = ns.Stockfish.solveOptimalLanes(bPicks.map((id) => ns.HERO_MAP[id]).filter(Boolean));
    const rCov = ns.Stockfish.solveOptimalLanes(rPicks.map((id) => ns.HERO_MAP[id]).filter(Boolean));
    const sim5 = (ns.CombatSim && bPicks.length >= 1 && rPicks.length >= 1)
      ? ns.CombatSim.simulate5v5Matchup(bPicks, rPicks)
      : null;

    const lines = [];
    lines.push(`TURN:${step ? `${step.side.toUpperCase()} ${step.type.toUpperCase()} (${g.stepIndex + 1}/18)` : 'DONE'} | Style:${engine.aiStyle} | GBP:${engine.globalBP ? `G${engine.currentGameIndex + 1}` : 'OFF'}`);
    lines.push(`BANS: B=[${bBans.map(fmtHero).join(',') || '-'}] R=[${rBans.map(fmtHero).join(',') || '-'}]`);
    lines.push(`BLUE:[${bPicks.map(fmtHero).join(',') || '-'}] need:[${(bCov.missing || []).join(',')}]`);
    lines.push(`RED:[${rPicks.map(fmtHero).join(',') || '-'}] need:[${(rCov.missing || []).join(',')}]`);

    if (sim5) {
      lines.push(`5v5: NetB=${sim5.netBlue}(E${sim5.earlyEdge}/M${sim5.midEdge}/L${sim5.lateEdge})${compact ? '' : ` | B:${sim5.reasonsBlue.slice(0, 2).join(';')} | R:${sim5.reasonsRed.slice(0, 2).join(';')}`}`);
    }
    if (sfResult && sfResult.enemyMind && sfResult.enemyMind.topIntent) {
      lines.push(`MIND: ${sfResult.enemyMind.topIntent.name}(${sfResult.enemyMind.topIntent.prob}%,bait=${sfResult.enemyMind.baitProb}%)`);
    }

    if (sfResult && Array.isArray(sfResult.recommendations) && sfResult.recommendations.length) {
      lines.push(`CANDIDATES(D${sfResult.depth}):`);
      const topList = sfResult.recommendations.slice(0, 6);
      topList.forEach((rec, idx) => {
        const nextTxt = rec.predictedReply && rec.predictedReply.hero
          ? ` ->${rec.predictedReply.side[0].toUpperCase()}${rec.predictedReply.type[0].toUpperCase()}:${rec.predictedReply.hero.id}`
          : '';
        lines.push(`#${idx + 1} id="${rec.hero.id}" (${rec.hero.lanes.join('/')}) SF=${rec.score.toFixed(1)} ${rec.tag}${compact ? '' : ` | ${rec.reason}`}${nextTxt}`);
      });
    }
    if (!compact && sfResult && Array.isArray(sfResult.multiPV) && sfResult.multiPV.length) {
      lines.push('MULTI-PV: ' + sfResult.multiPV.map((l) => `${l.kind.toUpperCase()}=${l.hero?.id}(${l.evalBlue >= 0 ? '+' : ''}${l.evalBlue})`).join(' | '));
    }
    return lines.join('\n');
  }

  // ==================== STAGE 0: PRE-SEARCH LLM MIND-READING + POLICY PRIOR (FULL 2-STAGE + LRU CACHE!) ====================
  async function computePolicyPrior(engine, topCandidates = [], enemyMind = null, opts = {}) {
    if (!isCoThinkActive() || busy || !Array.isArray(topCandidates) || topCandidates.length < 2) {
      return null;
    }
    syncDraftMemoryContext(engine);
    const candIds = new Set(topCandidates.map((h) => h.id));
    const cacheKey = makeBoardCacheKey(engine, 'PRIOR', topCandidates.slice(0, 6).map((h) => h.id).join(','));
    const cached = priorCache.get(cacheKey);
    if (cached) {
      if (!opts.speculative) {
        stats.priorHits++;
        stats.savedTokensEst += 240;
      }
      return Object.assign({}, cached, { cacheHit: true, elapsedMs: 0 });
    }

    busy = true;
    const t0 = performance.now();
    try {
      const g = engine.currentGame;
      const step = engine.getCurrentStep();
      if (!step) return null;
      const active = getActiveBackend();
      const bP = g.picks.blue.filter(Boolean);
      const rP = g.picks.red.filter(Boolean);
      const bans = [...g.bans.blue, ...g.bans.red].filter(Boolean);
      const candStr = topCandidates.slice(0, 10).map((h) => `${h.id}(${h.lanes.join('/')})`).join(',');
      const mindStr = enemyMind && enemyMind.topIntent ? `${enemyMind.topIntent.name}(${enemyMind.topIntent.prob}%,b=${enemyMind.baitProb}%)` : '-';
      const memStr = formatMemorySnippet();
      const noThinkHint = isThinkingModel(active.model) ? ' /no_think' : '';

      const messages = [
        {
          role: 'system',
          content: 'RoV Stockfish Neural Policy & Mind-Read Head. Score up to 4 heroes strictly from Legal IDs for AB ordering & PUCT-MCTS, and read enemy hidden comp/bait. ' +
            'Output ONLY JSON: {"priors":{"<id>":<-6..6>},"enemyThreats":["<id>"],"enemyPlan":"<short Thai>","plan":"<short Thai>"}'
        },
        {
          role: 'user',
          content: `${step.side.toUpperCase()} ${step.type.toUpperCase()} (${g.stepIndex + 1}/18) Style:${engine.aiStyle} Mind:${mindStr}${memStr ? `\nMem:${memStr}` : ''}\n` +
            `Ban:[${bans.join(',')}] B:[${bP.join(',')}] R:[${rP.join(',')}]\n` +
            `Legal:${candStr}\nJSON only.${noThinkHint}`
        }
      ];

      stats.priorCalls++;
      const raw = await runCompletion(messages, { temperature: 0.2, maxTokens: 150, stream: false, timeoutMs: 11000, jsonMode: true });
      const parsed = extractJsonBlock(raw);
      if (!parsed || typeof parsed !== 'object') return null;

      const maxW = Math.min(6.5, Number(settings.coThinkWeight) || 5.5);
      const priors = {};
      if (parsed.priors && typeof parsed.priors === 'object') {
        Object.keys(parsed.priors).forEach((k) => {
          const id = String(k).trim().toLowerCase();
          const v = Number(parsed.priors[k]);
          if (candIds.has(id) && Number.isFinite(v)) {
            priors[id] = Number(Math.max(-maxW, Math.min(maxW, v)).toFixed(2));
          }
        });
      }
      const enemyThreats = Array.isArray(parsed.enemyThreats)
        ? parsed.enemyThreats.map((x) => String(x || '').trim().toLowerCase()).filter((id) => ns.HERO_MAP && ns.HERO_MAP[id]).slice(0, 3)
        : [];
      const plan = typeof parsed.plan === 'string' ? parsed.plan.trim().slice(0, 110) : '';
      const enemyPlan = typeof parsed.enemyPlan === 'string' ? parsed.enemyPlan.trim().slice(0, 90) : '';

      if (!opts.speculative) {
        if (plan) draftMemory.ourPlan = plan;
        if (enemyPlan) draftMemory.enemySuspectedPlan = enemyPlan;
      }

      const out = {
        priors,
        enemyThreats,
        enemyPlan,
        plan,
        modelId: active.model,
        backendKind: active.kind,
        cacheHit: false,
        elapsedMs: Math.round(performance.now() - t0)
      };
      lruSet(priorCache, cacheKey, out);
      lastError = '';
      return out;
    } catch (err) {
      lastError = String(err && err.message ? err.message : err);
      return null;
    } finally {
      busy = false;
    }
  }

  // Background Speculative LLM Pondering: pre-warms Stage-0 Policy Prior into LRU Cache during human's turn!
  async function speculativePonderPrior(hypotheticalEngine, topCandidates = [], enemyMind = null) {
    if (!isCoThinkActive() || busy) return null;
    return computePolicyPrior(hypotheticalEngine, topCandidates, enemyMind, { speculative: true });
  }

  // ==================== STAGE 3: MULTI-PV 3-BRANCH JUDGE + BOUNDED ±10 DEVIL'S ADVOCATE BLUNDER VETO ====================
  function isVetoPickStructurallySafe(engine, pickId) {
    const step = engine && engine.getCurrentStep ? engine.getCurrentStep() : null;
    if (!step || step.type !== 'pick') return true;
    const h = ns.HERO_MAP && ns.HERO_MAP[pickId];
    if (!h) return false;
    const g = engine.currentGame;
    const myIds = (g.picks[step.side] || []).filter(Boolean);
    const enIds = (g.picks[step.side === 'blue' ? 'red' : 'blue'] || []).filter(Boolean);
    // 1. Must never cause duplicate lanes
    if (ns.Stockfish && typeof ns.Stockfish.solveOptimalLanes === 'function') {
      const nextHs = [...myIds, pickId].map((id) => ns.HERO_MAP[id]).filter(Boolean);
      const cov = ns.Stockfish.solveOptimalLanes(nextHs);
      if (cov.duplicates > 0) return false;
    }
    // 2. Must never hallucinate/pick a 0%-presence off-meta hero unless genuine hard counter (>=8.5) or late Global BP
    const gu = engine.getGlobalUsedBySide ? engine.getGlobalUsedBySide() : { blue: new Set(), red: new Set() };
    const poolUsed = (gu[step.side] && gu[step.side].size) || 0;
    if (poolUsed < 15 && ns.ProStats && typeof ns.ProStats.getBaselineStats === 'function') {
      const pres = ns.ProStats.getBaselineStats(pickId).presence || 0;
      if (pres < 1.5) {
        const maxDuel = ns.CombatSim && enIds.length
          ? Math.max(0, ...enIds.map((eid) => ns.CombatSim.computeFirstPrinciplesDuel(pickId, eid)))
          : 0;
        if (maxDuel < 8.5) return false;
      }
    }
    return true;
  }

  function applyCoThoughtToResult(sfResult, candMap, meta) {
    const {
      pickId, boost, avoidId, thaiReason, enemyNext, modelId, elapsedMs, cacheHit,
      vetoTriggered, vetoReason, chosenBranch
    } = meta;
    const origTopId = sfResult.recommendations[0].hero.id;

    const updated = sfResult.recommendations.map((rec) => {
      const clone = Object.assign({}, rec);
      let llmDelta = 0;
      if (rec.hero.id === pickId) llmDelta = boost;
      else if (vetoTriggered && rec.hero.id === origTopId && origTopId !== pickId) {
        llmDelta = -Math.min(5.0, boost * 0.55);
      } else if (avoidId && rec.hero.id === avoidId && avoidId !== pickId) {
        llmDelta = -Math.min(3.5, boost * 0.45);
      }
      clone.sfScore = rec.score;
      clone.llmDelta = Number(llmDelta.toFixed(2));
      clone.score = Number((rec.score + llmDelta).toFixed(2));
      if (rec.hero.id === pickId && thaiReason) {
        const prefix = vetoTriggered
          ? `🛡️ Veto${chosenBranch ? `(${chosenBranch})` : ''}: `
          : '🤖 LLM×SF: ';
        clone.reason = `${prefix}${thaiReason}`;
        const badge = vetoTriggered ? '🛡️ Devil\'s Advocate Veto' : (cacheHit ? '⚡ LLM Cache' : '🤖 LLM×SF Judge');
        clone.intentFactors = [...(rec.intentFactors || []).slice(0, 3), badge];
      }
      return clone;
    });

    updated.sort((a, b) => b.score - a.score);
    const finalTopId = updated[0].hero.id;
    const coThought = {
      used: true,
      cacheHit: Boolean(cacheHit),
      vetoTriggered: Boolean(vetoTriggered && finalTopId !== origTopId),
      vetoReason: vetoReason || '',
      chosenBranch: chosenBranch || 'BEST',
      modelId,
      chosenId: pickId,
      chosenName: candMap[pickId].hero.name,
      origTopId,
      finalTopId,
      changedTop1: finalTopId !== origTopId,
      boost,
      avoidId: Object.prototype.hasOwnProperty.call(candMap, avoidId) ? avoidId : '',
      enemyNext,
      thaiReason,
      elapsedMs
    };
    lastCoThought = coThought;

    if (coThought.vetoTriggered && vetoReason) {
      draftMemory.trapsSpotted.push(`${candMap[origTopId]?.hero?.name || origTopId}: ${vetoReason}`);
      if (draftMemory.trapsSpotted.length > 4) draftMemory.trapsSpotted.shift();
      draftMemory.vetoHistory.push(`S${(sfResult.stepIndex || 0) + 1}: ${origTopId}->${pickId}`);
      if (draftMemory.vetoHistory.length > 6) draftMemory.vetoHistory.shift();
    }

    return Object.assign({}, sfResult, {
      recommendations: updated,
      llmCoThought: coThought
    });
  }

  async function deliberateWithStockfish(engine, sfResult) {
    if (!sfResult || !Array.isArray(sfResult.recommendations) || sfResult.recommendations.length < 2) {
      return sfResult;
    }
    if (!isCoThinkActive() || busy) return sfResult;
    syncDraftMemoryContext(engine);

    const candidates = sfResult.recommendations.slice(0, 6);
    const candMap = {};
    candidates.forEach((r) => { candMap[r.hero.id] = r; });

    const topSig = candidates.map((r) => r.hero.id).join(',');
    const cacheKey = makeBoardCacheKey(engine, 'VERIFY_V2', topSig);
    const cached = verifyCache.get(cacheKey);
    if (cached && Object.prototype.hasOwnProperty.call(candMap, cached.pickId)) {
      stats.verifyHits++;
      stats.savedTokensEst += 380;
      return applyCoThoughtToResult(sfResult, candMap, Object.assign({}, cached, { elapsedMs: 0, cacheHit: true }));
    }

    busy = true;
    const t0 = performance.now();
    try {
      const active = getActiveBackend();
      const briefing = buildDraftBriefing(engine, sfResult, true);
      const mpvLines = (sfResult.multiPV || []).map((l) => {
        const pvTxt = (l.pv || []).slice(0, 4).map((m) => `${m.side[0].toUpperCase()}${m.type[0].toUpperCase()}:${m.heroId}`).join('>');
        return `${l.kind.toUpperCase()}[id="${l.hero?.id || l.heroId}",eval=${l.evalBlue >= 0 ? '+' : ''}${l.evalBlue},pv=${pvTxt}]`;
      }).join(' | ');
      const memStr = formatMemorySnippet();
      const noThinkHint = isThinkingModel(active.model) ? ' /no_think' : '';

      const messages = [
        {
          role: 'system',
          content: 'World Championship RoV Head Coach & Devil\'s Advocate Judge inside Stockfish. ' +
            'Compare the 3 Multi-PV branches (BEST/SAFE/TRAP) and stress-test #1 against enemy R5 snipes, Purify/Item counters, and frontline/economy traps. ' +
            'Set "veto":true ONLY if #1 walks into a lethal blunder and a Multi-PV SAFE/TRAP or legal candidate avoids it (bounded ±10 max). ' +
            'Output ONLY JSON: {"pick":"<legal_id>","branch":"BEST|SAFE|TRAP","veto":false,"vetoReason":"<short Thai if veto>","delta":<1..10>,"avoid":"<id_or_empty>","enemyNext":"<short>","thaiReason":"<1-2 concise Thai sentences>"}'
        },
        {
          role: 'user',
          content: briefing +
            (mpvLines ? `\nMULTI-PV BRANCHES: ${mpvLines}` : '') +
            (memStr ? `\nSTRATEGIC MEMORY: ${memStr}` : '') +
            `\nJudge branches & stress-test #1. JSON only.${noThinkHint}`
        }
      ];

      stats.verifyCalls++;
      const raw = await runCompletion(messages, { temperature: 0.2, maxTokens: 210, stream: false, timeoutMs: 12000, jsonMode: true });
      const parsed = extractJsonBlock(raw);
      if (!parsed || typeof parsed.pick !== 'string') return sfResult;

      const pickId = parsed.pick.trim().toLowerCase();
      if (!Object.prototype.hasOwnProperty.call(candMap, pickId)) {
        return sfResult;
      }

      const origTopId = sfResult.recommendations[0].hero.id;
      const wantsVeto = Boolean(parsed.veto) && pickId !== origTopId;
      const vetoSafe = wantsVeto ? isVetoPickStructurallySafe(engine, pickId) : false;
      const vetoTriggered = wantsVeto && vetoSafe;

      // Bounded Grandmaster Veto: up to ±10.0 when Devil's Advocate Veto triggers safely; else ±coThinkWeight!
      const maxW = vetoTriggered ? 10.0 : (Number(settings.coThinkWeight) || 5.5);
      const rawDelta = Number(parsed.delta);
      let boost = Number.isFinite(rawDelta) ? Math.max(1.0, Math.min(maxW, rawDelta)) : Math.min(4.0, maxW);
      if (vetoTriggered) {
        const gap = Math.max(0, sfResult.recommendations[0].score - candMap[pickId].score);
        boost = Number(Math.min(10.0, Math.max(boost, Math.min(10.0, gap * 0.65 + 1.2))).toFixed(2));
      }

      const avoidId = typeof parsed.avoid === 'string' ? parsed.avoid.trim().toLowerCase() : '';
      const thaiReason = typeof parsed.thaiReason === 'string' ? parsed.thaiReason.trim().slice(0, 185) : '';
      const vetoReason = typeof parsed.vetoReason === 'string' ? parsed.vetoReason.trim().slice(0, 120) : '';
      const enemyNext = typeof parsed.enemyNext === 'string' ? parsed.enemyNext.trim().slice(0, 60) : '';
      const chosenBranch = ['BEST', 'SAFE', 'TRAP'].includes(String(parsed.branch || '').toUpperCase())
        ? String(parsed.branch).toUpperCase()
        : 'BEST';

      const meta = {
        pickId,
        boost,
        avoidId,
        thaiReason,
        vetoTriggered,
        vetoReason,
        chosenBranch,
        enemyNext,
        modelId: active.model,
        elapsedMs: Math.round(performance.now() - t0),
        cacheHit: false
      };
      lruSet(verifyCache, cacheKey, meta);
      lastError = '';
      return applyCoThoughtToResult(sfResult, candMap, meta);
    } catch (err) {
      lastError = String(err && err.message ? err.message : err);
      return sfResult;
    } finally {
      busy = false;
    }
  }

  // ==================== INSTANT ZERO-DOWNLOAD LOCAL SYNTHESIS FALLBACK (ALWAYS WORKS!) ====================
  function synthesizeLocalCoachAnswer(question, engine, latestSF) {
    const g = engine.currentGame;
    const step = engine.getCurrentStep();
    const bPicks = g.picks.blue.filter(Boolean);
    const rPicks = g.picks.red.filter(Boolean);
    const q = String(question || '').toLowerCase();
    const parts = [];

    parts.push('🧠 [โหมดวิเคราะห์สด Stockfish Dual-Head NNUE + CombatSim — โหลด WebGPU Qwen3 หรือเสียบ Gemini/Groq API ด้านบนเพื่อปลดล็อก LLM แท้]');

    if (latestSF && latestSF.recommendations && latestSF.recommendations.length && step) {
      const top = latestSF.recommendations[0];
      const mpv = latestSF.multiPV || [];
      parts.push(`\n🎯 ตาปัจจุบัน (${step.side === 'blue' ? 'Blue Side' : 'Red Side'} ${step.type.toUpperCase()}): แนะนำอันดับ 1 คือ **${top.hero.name}** (${top.confidence}%) — ${top.reason}`);
      if (mpv.length >= 2) {
        parts.push(`🔀 เปรียบเทียบแผน Multi-PV:\n` + mpv.map((l) => `• ${l.label}: ${l.hero?.name} (Eval ${l.evalBlue >= 0 ? '+' : ''}${l.evalBlue}) — ${l.summary}`).join('\n'));
      }
    }

    if (bPicks.length >= 1 && rPicks.length >= 1 && ns.CombatSim) {
      const sim = ns.CombatSim.simulate5v5Matchup(bPicks, rPicks);
      parts.push(`\n⚔️ ภาพรวมไฟต์ 5v5: Net Blue ${sim.netBlue >= 0 ? '+' : ''}${sim.netBlue} (Early ${sim.earlyEdge} / Mid ${sim.midEdge} / Late ${sim.lateEdge})`);
      if (sim.reasonsBlue.length) parts.push(`🔵 จุดแข็ง Blue Side: ${sim.reasonsBlue.slice(0, 2).join(' · ')}`);
      if (sim.reasonsRed.length) parts.push(`🔴 จุดแข็ง Red Side: ${sim.reasonsRed.slice(0, 2).join(' · ')}`);
      if (q.includes('ไอเทม') || q.includes('item') || q.includes('purify') || q.includes('สลับ') || q.includes('swap')) {
        const swap = ns.CombatSim.evaluateEarlyLaneSwap(bPicks, rPicks);
        parts.push(`\n🔄 แผนสลับเลน: Blue = ${swap.blue.verdict} | Red = ${swap.red.verdict}`);
      }
    } else {
      parts.push('\n💡 ดราฟต์เพิ่มอีกอย่างน้อยฝั่งละ 1–2 ตัว เพื่อให้วิเคราะห์ 5v5 Physics, Purify/Item และแผนสลับเลนได้ละเอียดยิ่งขึ้นครับ');
    }

    return parts.join('\n');
  }

  // ==================== STREAMING THAI HEAD COACH CHAT & POST-DRAFT REPORT ====================
  async function askCoachStream(question, engine, latestSF, onChunk) {
    const cleanQ = String(question || '').trim();
    if (!cleanQ) return '';

    if (!isReady()) {
      const localText = synthesizeLocalCoachAnswer(cleanQ, engine, latestSF);
      if (onChunk) onChunk(localText, localText);
      return localText;
    }

    if (busy) {
      const msg = '⏳ โค้ช LLM กำลังคิดคำตอบอีกชุดอยู่ รอสักครู่แล้วกดถามใหม่นะครับ';
      if (onChunk) onChunk(msg, msg);
      return msg;
    }

    busy = true;
    try {
      const active = getActiveBackend();
      const briefing = buildDraftBriefing(engine, latestSF, false);
      const noThinkHint = isThinkingModel(active.model) ? '\n/no_think' : '';
      const messages = [
        {
          role: 'system',
          content: 'คุณคือหัวหน้าโค้ชดราฟต์ RoV (Arena of Valor) ระดับแชมป์โลก RPL/AIC ที่ทำงานร่วมกับ Stockfish Engine. ' +
            'ตอบคำถามเป็นภาษาไทยกระชับ ชัดเจน แบบโค้ชมืออาชีพ อ้างอิงเฉพาะฮีโร่และข้อมูลจริงในบริบทดราฟต์ที่ให้เท่านั้น (ห้ามแต่งชื่อฮีโร่ที่ไม่ได้อยู่ในเกม และใช้คำว่า Blue Side / Red Side เท่านั้น).'
        },
        {
          role: 'user',
          content: `ข้อมูลบอร์ดดราฟต์ล่าสุด:\n${briefing}\n\nคำถามจากผู้เล่น/โค้ช: ${cleanQ}${noThinkHint}`
        }
      ];
      const out = await runCompletion(messages, { temperature: 0.4, maxTokens: 420, stream: true, onChunk, timeoutMs: 25000 });
      lastError = '';
      return out;
    } catch (err) {
      const msg = String(err && err.message ? err.message : err);
      lastError = msg;
      const fallback = `⚠️ LLM ขัดข้อง (${msg})\n\n` + synthesizeLocalCoachAnswer(cleanQ, engine, latestSF);
      if (onChunk) onChunk(fallback, fallback);
      return fallback;
    } finally {
      busy = false;
    }
  }

  async function generatePostDraftReportStream(engine, onChunk) {
    const q = 'สรุปบทวิเคราะห์ดราฟต์ 5v5 แบบโค้ชถ่ายทอดสด: 1) Win Condition ของ Blue Side vs Red Side 2) จุดชี้ชะตา 0-20 นาที 3) สกิลชาเลนเจอร์ (Purify/Flicker) และไอเทมแก้ทางตัวหลัก 4) จุดพลาดหรือตาที่เปลี่ยนเกมมากที่สุด';
    return askCoachStream(q, engine, null, onChunk);
  }

  ns.LLMBrain = {
    MODELS,
    CLOUD_PRESETS,
    checkWebGPU,
    loadModel,
    unloadModel,
    isReady,
    isCoThinkActive,
    getActiveBackend,
    getStatus,
    updateSettings,
    clearCaches,
    getDraftMemory,
    resetDraftMemory,
    testConnection,
    stripThinkTags,
    extractJsonBlock,
    buildDraftBriefing,
    computePolicyPrior,
    speculativePonderPrior,
    isVetoPickStructurallySafe,
    deliberateWithStockfish,
    askCoachStream,
    generatePostDraftReportStream
  };
})(window.RovDraft);
