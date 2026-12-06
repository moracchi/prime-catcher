/**
 * 素数をつかまえろ！Another — メインゲームエンジン
 * 手前から奥へ数字が流れる 3D 遠近ロード、4つのモード、
 * 特殊カード（ゴールド / CHANCE）、アイテムオーブ（💖 / ❄️ / 🧲 / ⏰）、
 * ヒントスキャン・早送りダッシュ・実績バッジ・そすうずかんを管理します。
 */
(function (global) {
  'use strict';

  const PC = global.PrimeCatcher;
  const M = PC.Math;
  const A = PC.Audio;

  // ===== 定数 =====
  const MAX_LIVES = 5;
  const FEVER_THRESHOLD = 10;
  const TIME_ATTACK_SEC = 60;
  const TIME_PENALTY_SEC = 3;
  const INITIAL_SCANS = 3;
  const MAX_SCANS = 5;
  const SLOW_DURATION = 5.0;
  const DEX_MAX = 1000;
  const ALL_DEX_PRIMES = M.getPrimesUpTo(DEX_MAX); // 168個

  const STORAGE_SCORES = 'pc_highscores_v1';
  const STORAGE_DEX = 'pc_primedex_v1';
  const STORAGE_BADGES = 'pc_badges_v1';
  const STORAGE_RANKINGS = 'pc_rankings_v1';
  const STORAGE_PLAYER = 'pc_last_player_v1';
  const RANKING_LIMIT = 10;

  const MODE_META = {
    sequential: { icon: '🔢', label: 'じゅんばん' },
    random:     { icon: '🎲', label: 'ランダム' },
    timeattack: { icon: '⏱️', label: '60びょう' },
    dojo:       { icon: '😈', label: '道場' }
  };

  // 実績バッジ定義（12種）
  const BADGE_DEFS = [
    { id: 'first_prime',   icon: '🌟', name: 'はじめてのそすう',   desc: 'そすうを 1こ つかまえる' },
    { id: 'twin_hunter',   icon: '👯', name: 'ふたごハンター',     desc: 'ふたごそすうを れんぞくキャッチ' },
    { id: 'fever_master',  icon: '🌈', name: 'フィーバー！',       desc: '10コンボで FEVER に とつにゅう' },
    { id: 'combo_20',      icon: '💎', name: '20れんぞく！',       desc: '20コンボを たっせいする' },
    { id: 'gold_get',      icon: '✨', name: 'ゴールドハンター',   desc: 'ゴールドカードに せいかいする' },
    { id: 'challenge_win', icon: '🎯', name: 'みやぶり名人',       desc: 'CHANCE カードを 正しく見やぶる' },
    { id: 'trap_57',       icon: '🕵️', name: '57のわな回避',       desc: 'ゆうめいな 57(3×19) を スルー！' },
    { id: 'trap_91',       icon: '🦊', name: '91のわな回避',       desc: 'ゆうめいな 91(7×13) を スルー！' },
    { id: 'magnet_zap',    icon: '🧲', name: 'マグネット名人',     desc: 'マグネットで そすうを 一気キャッチ' },
    { id: 'seq_100',       icon: '👑', name: '100までせいは！',    desc: 'じゅんばん「100まで」を クリア' },
    { id: 'dojo_10',       icon: '😈', name: 'Anotherの達人',      desc: 'ひっかけ道場で 10もん せいかい' },
    { id: 'dex_25',        icon: '📖', name: 'ずかんコレクター',   desc: 'そすうずかんを 25こ あつめる' }
  ];

  // ネタバレ防止用のカラフルなキャンディパレット
  const CARD_PALETTES = [
    { name: 'pink',   main: '#ff5c93', dark: '#d62467', light: '#ffe1ec' },
    { name: 'cyan',   main: '#06b6d4', dark: '#0e7490', light: '#d8f8ff' },
    { name: 'yellow', main: '#f59e0b', dark: '#b45309', light: '#fef3c7' },
    { name: 'purple', main: '#8b5cf6', dark: '#5b21b6', light: '#ede9fe' },
    { name: 'orange', main: '#f97316', dark: '#c2410c', light: '#ffedd5' },
    { name: 'mint',   main: '#10b981', dark: '#047857', light: '#d1fae5' }
  ];

  // アイテムオーブの見た目定義
  const ITEM_DEFS = {
    heart:  { emoji: '💖', label: 'HP+1',   bg1: '#ffe4e6', bg2: '#fb7185', ring: '#e11d48' },
    time:   { emoji: '⏰', label: '+5びょう', bg1: '#fef9c3', bg2: '#f59e0b', ring: '#b45309' },
    slow:   { emoji: '❄️', label: 'スロー',  bg1: '#e0f2fe', bg2: '#38bdf8', ring: '#0284c7' },
    magnet: { emoji: '🧲', label: '全キャッチ', bg1: '#f3e8ff', bg2: '#a855f7', ring: '#6d28d9' }
  };

  // 空・景色のテーマ
  const SKY_THEMES = [
    { top: '#0ea5e9', mid: '#7dd3fc', low: '#fef9c3', hill1: '#4ade80', hill2: '#22c55e', roadA: '#3b2d7a', roadB: '#4c3a9c' },
    { top: '#06b6d4', mid: '#67e8f9', low: '#d9f99d', hill1: '#34d399', hill2: '#10b981', roadA: '#233b6e', roadB: '#2d4d8f' },
    { top: '#f43f5e', mid: '#fb923c', low: '#fef08a', hill1: '#a78bfa', hill2: '#7c3aed', roadA: '#3d2463', roadB: '#513182' },
    { top: '#312e81', mid: '#7c3aed', low: '#f472b6', hill1: '#38bdf8', hill2: '#1d4ed8', roadA: '#1e1b4b', roadB: '#3b0764' }
  ];

  // スピード設定
  const SPEED_PRESETS = {
    slow:   { label: 'ゆっくり', zBase: 0.138, zMax: 0.195, intervalBase: 2.35, intervalMin: 1.72, ramp: 0.0012 },
    normal: { label: 'ふつう',   zBase: 0.188, zMax: 0.295, intervalBase: 1.70, intervalMin: 1.12, ramp: 0.0020 },
    fast:   { label: 'はやい',   zBase: 0.262, zMax: 0.415, intervalBase: 1.18, intervalMin: 0.76, ramp: 0.0028 }
  };

  const LANE_OFFSETS = [-0.60, 0, 0.60];
  const SEQ_LANE_PATTERN = [1, 0, 1, 2];

  // ===== DOM 要素 =====
  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');
  const elFlash = document.getElementById('screen-flash');
  const elBadgeToast = document.getElementById('badge-toast');
  const elBadgeToastIcon = document.getElementById('badge-toast-icon');
  const elBadgeToastName = document.getElementById('badge-toast-name');
  const elFloatingAudio = document.getElementById('floating-audio');

  const elHud = document.getElementById('hud');
  const elHudScore = document.getElementById('hud-score');
  const elHudCombo = document.getElementById('hud-combo');
  const elHudComboChip = document.getElementById('hud-combo-chip');
  const elHudProgressChip = document.getElementById('hud-progress-chip');
  const elHudProgressLabel = document.getElementById('hud-progress-label');
  const elHudProgress = document.getElementById('hud-progress');
  const elHudProgressTrack = document.getElementById('hud-progress-track');
  const elHudProgressFill = document.getElementById('hud-progress-fill');
  const elHudLives = document.getElementById('hud-lives');

  const elFeverBanner = document.getElementById('fever-banner');
  const elSlowBanner = document.getElementById('slow-banner');
  const elSlowTimerText = document.getElementById('slow-timer-text');
  const elPlayHint = document.getElementById('play-hint');
  const elMascotDock = document.getElementById('mascot-dock');
  const elMascotBubble = document.getElementById('mascot-bubble');
  const elSkillDock = document.getElementById('skill-dock');
  const btnScan = document.getElementById('btn-scan');
  const elScanCount = document.getElementById('scan-count');
  const btnBoost = document.getElementById('btn-boost');
  const elCountdown = document.getElementById('countdown-overlay');
  const elCountdownText = document.getElementById('countdown-text');

  // 画面・モーダル
  const scrTitle = document.getElementById('screen-title');
  const scrPause = document.getElementById('screen-pause');
  const scrResult = document.getElementById('screen-result');
  const modDex = document.getElementById('modal-dex');
  const modHelp = document.getElementById('modal-help');
  const modRankIn = document.getElementById('modal-rankin');
  const modRanking = document.getElementById('modal-ranking');

  // ランクイン演出＆登録要素
  const elRankInPanel = document.getElementById('rankin-panel');
  const elRankInKicker = document.getElementById('rankin-kicker');
  const elRankInStage = document.getElementById('rankin-medal-stage');
  const elRankInCrown = document.getElementById('rankin-crown');
  const elRankInMedal = document.getElementById('rankin-medal');
  const elRankInPlaceNum = document.getElementById('rankin-place-num');
  const elRankInHeadline = document.getElementById('rankin-headline');
  const elRankInSub = document.getElementById('rankin-sub');
  const elRankInScoreNum = document.getElementById('rankin-score-num');
  const elRankInGradeTag = document.getElementById('rankin-grade-tag');
  const elRankInFormArea = document.getElementById('rankin-form-area');
  const elRankInNameInput = document.getElementById('rankin-name-input');
  const elIconPicker = document.getElementById('icon-picker');

  // ランキング表要素
  const elRankingPodium = document.getElementById('ranking-podium');
  const elRankingList = document.getElementById('ranking-list');
  const btnRankingClear = document.getElementById('btn-ranking-clear');

  // タイトル設定要素
  const optSequential = document.getElementById('opt-sequential');
  const optRandom = document.getElementById('opt-random');
  const optDojo = document.getElementById('opt-dojo');
  const practiceWrap = document.getElementById('practice-wrap');
  const chkPractice = document.getElementById('chk-practice');
  const elTitleHighscore = document.getElementById('title-highscore');
  const elDexCountBadge = document.getElementById('dex-count-badge');

  // オーディオボタン
  const btnSeTitle = document.getElementById('btn-se-title');
  const btnBgmTitle = document.getElementById('btn-bgm-title');
  const btnSe = document.getElementById('btn-se');
  const btnBgm = document.getElementById('btn-bgm');

  // リザルト要素
  const elResNewRecord = document.getElementById('result-new-record');
  const elResRankInPill = document.getElementById('result-rankin-pill');
  const elResHeading = document.getElementById('result-heading');
  const elResModeInfo = document.getElementById('result-mode-info');
  const elResRank = document.getElementById('result-rank');
  const elResScore = document.getElementById('result-score');
  const elResBest = document.getElementById('result-best');
  const elStatCaught = document.getElementById('stat-caught');
  const elStatPassed = document.getElementById('stat-passed');
  const elStatCombo = document.getElementById('stat-combo');
  const elStatAccuracy = document.getElementById('stat-accuracy');
  const elNewDexNote = document.getElementById('new-dex-note');
  const elResCaughtList = document.getElementById('result-caught-list');
  const elResMissList = document.getElementById('result-miss-list');

  // 図鑑＆バッジ要素
  const viewDexPrimes = document.getElementById('view-dex-primes');
  const viewDexBadges = document.getElementById('view-dex-badges');
  const elBadgeTabCount = document.getElementById('badge-tab-count');
  const elDexSummary = document.getElementById('dex-summary');
  const elDexProgressFill = document.getElementById('dex-progress-fill');
  const elDexDetail = document.getElementById('dex-detail');
  const elDexGrid = document.getElementById('dex-grid');
  const elBadgeSummary = document.getElementById('badge-summary');
  const elBadgeGrid = document.getElementById('badge-grid');

  // ===== 永続データ =====
  let highScores = loadJson(STORAGE_SCORES, {});
  let primeDex = new Set(loadJson(STORAGE_DEX, []).filter((n) => Number.isInteger(n) && n >= 2 && n <= DEX_MAX));
  let unlockedBadges = new Set(loadJson(STORAGE_BADGES, []).filter((id) => typeof id === 'string'));
  let rankings = loadRankings();
  let lastPlayer = loadJson(STORAGE_PLAYER, { name: 'けんちゃん', icon: '🌟' });

  function loadRankings() {
    const base = { sequential: [], random: [], timeattack: [], dojo: [] };
    const raw = loadJson(STORAGE_RANKINGS, null);
    if (!raw || typeof raw !== 'object') return base;
    for (const key of Object.keys(base)) {
      if (Array.isArray(raw[key])) {
        base[key] = raw[key]
          .filter((e) => e && typeof e.score === 'number' && Number.isFinite(e.score))
          .slice(0, RANKING_LIMIT);
      }
    }
    return base;
  }

  function saveRankings() {
    saveJson(STORAGE_RANKINGS, rankings);
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function loadJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function saveJson(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch (_) {}
  }

  // ===== 実績バッジ解除＆トーストキュー =====
  const toastQueue = [];
  let toastActive = false;

  function unlockBadge(id) {
    if (unlockedBadges.has(id)) return;
    const def = BADGE_DEFS.find((b) => b.id === id);
    if (!def) return;
    unlockedBadges.add(id);
    saveJson(STORAGE_BADGES, Array.from(unlockedBadges));
    toastQueue.push(def);
    processToastQueue();
  }

  function processToastQueue() {
    if (toastActive || toastQueue.length === 0) return;
    toastActive = true;
    const def = toastQueue.shift();
    elBadgeToastIcon.textContent = def.icon;
    elBadgeToastName.textContent = def.name;
    elBadgeToast.classList.remove('hidden');
    A.playBadge();
    setTimeout(() => {
      elBadgeToast.classList.add('hidden');
      setTimeout(() => {
        toastActive = false;
        processToastQueue();
      }, 220);
    }, 2400);
  }

  // ===== 設定＆状態 =====
  const config = {
    mode: 'sequential', // 'sequential' | 'random' | 'timeattack' | 'dojo'
    seqGoal: 100,       // 50, 100, 200, 0(エンドレス)
    randMax: 100,       // 50, 100, 300, 1000
    dojoMax: 100,       // 100, 300, 1000
    speed: 'normal',    // 'slow' | 'normal' | 'fast'
    practice: false
  };

  let state = 'title'; // 'title' | 'countdown' | 'playing' | 'paused' | 'result'
  let dexRange = 100;
  let dexView = 'primes'; // 'primes' | 'badges'
  let dexReturnTo = 'title';
  let rankingTab = 'all'; // 'all' | 'sequential' | 'random' | 'timeattack' | 'dojo'
  let rankingReturnTo = 'title';
  let highlightRankId = null;
  let pendingRankEntry = null;
  let selectedPlayerIcon = (lastPlayer && lastPlayer.icon) || '🌟';
  let rankInTimers = [];
  let rankInRollInterval = null;
  let clearConfirmTimer = null;

  // キャンバスサイズ
  let W = window.innerWidth;
  let H = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  // 入力・早送り状態
  let pointerX = -9999;
  let pointerY = -9999;
  let hoveredId = null;
  let boostByButton = false;
  let boostByKey = false;
  let boostByHold = false;
  let canvasHoldTimer = null;

  function isBoosting() {
    return state === 'playing' && (boostByButton || boostByKey || boostByHold);
  }

  function clearAllBoosts() {
    boostByButton = false;
    boostByKey = false;
    boostByHold = false;
    clearTimeout(canvasHoldTimer);
    canvasHoldTimer = null;
    btnBoost.classList.remove('is-active');
  }

  // アニメーション時間
  let globalTime = 0;
  let roadScroll = 0;
  let lastFrameTime = performance.now();

  // 背景の雲・星・雪結晶（スロー演出用）
  const clouds = [];
  const bgStars = [];
  const snowFlakes = [];
  for (let i = 0; i < 8; i++) {
    clouds.push({
      x: Math.random(),
      y: 0.04 + Math.random() * 0.19,
      scale: 0.65 + Math.random() * 0.85,
      speed: 0.006 + Math.random() * 0.012
    });
  }
  for (let i = 0; i < 42; i++) {
    bgStars.push({
      x: Math.random(),
      y: Math.random() * 0.34,
      r: 1.5 + Math.random() * 2.8,
      phase: Math.random() * Math.PI * 2,
      speed: 1.6 + Math.random() * 2.5
    });
  }
  for (let i = 0; i < 28; i++) {
    snowFlakes.push({
      x: Math.random(),
      y: Math.random(),
      r: 3 + Math.random() * 5,
      speed: 0.08 + Math.random() * 0.12,
      phase: Math.random() * Math.PI * 2
    });
  }

  // タイトル画面デモ用
  let demoItems = [];
  let demoSpawnTimer = 0;
  let demoNextNum = 2;

  // ゲームセッション
  let session = null;
  let nextEntityId = 1;
  let countdownTimers = [];
  let resultTimer = null;
  let flashTimer = null;
  let mascotTimer = null;
  let hintTimer = null;

  // エフェクト配列
  let particles = [];
  let fireworks = [];
  let rings = [];
  let beams = [];
  let splitPieces = [];
  let escapedPrimes = [];
  let floatTexts = [];
  let scanWave = null; // { z: 0..1.05 }
  let milestoneBanner = null;
  let shakeMag = 0;
  let gatePulse = { color: '#38bdf8', intensity: 0 };
  let celebrateConfetti = false;
  let celebrateFireworks = false;
  let fireworkSpawnTimer = 0;

  // ===== 3D 遠近投影（z=0 手前 → z=1 奥のゲート） =====
  function getRoadMetrics() {
    const isPortrait = H > W * 1.15;
    const vpX = W * 0.5;
    const vpY = isPortrait ? Math.max(H * 0.25, 175) : Math.max(H * 0.265, 150);
    const nearY = isPortrait ? H * 0.885 : H * 0.905;
    const nearHalfW = isPortrait
      ? Math.min(W * 0.47, 300)
      : Math.min(W * 0.43, H * 0.58, 430);
    const farHalfW = Math.max(nearHalfW * 0.20, 46);
    const k = 1.05;
    const invFar = 1 / (1 + k);
    return { vpX, vpY, nearY, nearHalfW, farHalfW, k, invFar, denom: 1 - invFar, isPortrait };
  }

  function project(laneOffset, z) {
    const m = getRoadMetrics();
    const clampedZ = Math.max(-0.2, z);
    const inv = 1 / (1 + clampedZ * m.k);
    const t = (1 - inv) / m.denom;
    const y = m.nearY + (m.vpY - m.nearY) * t;
    const halfW = m.nearHalfW + (m.farHalfW - m.nearHalfW) * t;
    const x = m.vpX + laneOffset * halfW;
    const scale = Math.max(0.18, 1 - t * 0.68);
    return { x, y, scale, t, halfW };
  }

  function getBaseCardSize() {
    const m = getRoadMetrics();
    const maxByRoad = m.nearHalfW * 0.54;
    const maxByHeight = H * 0.165;
    const w = Math.max(76, Math.min(maxByRoad, maxByHeight * 1.16, 134));
    const h = w * 0.86;
    return { w, h };
  }

  function resizeCanvas() {
    W = window.innerWidth;
    H = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(W * dpr);
    canvas.height = Math.floor(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resizeCanvas);
  resizeCanvas();

  // ===== スコアキー＆説明 =====
  function getScoreKey() {
    if (config.mode === 'sequential') return `sequential_g${config.seqGoal}_${config.speed}`;
    if (config.mode === 'random') return `random_r${config.randMax}_${config.speed}`;
    if (config.mode === 'timeattack') return `timeattack_r${config.randMax}_${config.speed}`;
    return `dojo_d${config.dojoMax}_${config.speed}`;
  }

  function getModeDescription() {
    const sp = SPEED_PRESETS[config.speed].label;
    const isPract = config.practice && config.mode !== 'timeattack';
    const pract = isPract ? ' / れんしゅう' : '';
    if (config.mode === 'sequential') {
      const g = config.seqGoal === 0 ? '∞ ずっと' : `${config.seqGoal}まで`;
      return `2から じゅんばん（${g} / ${sp}${pract}）`;
    }
    if (config.mode === 'random') {
      return `ランダム（2〜${config.randMax} / ${sp}${pract}）`;
    }
    if (config.mode === 'timeattack') {
      return `60びょうアタック（2〜${config.randMax} / ${sp}）`;
    }
    return `Another ひっかけ道場（〜${config.dojoMax} / ${sp}${pract}）`;
  }

  function updateTitleMeta() {
    const best = highScores[getScoreKey()] || 0;
    elTitleHighscore.textContent = best.toLocaleString();
    elDexCountBadge.textContent = `${primeDex.size}/${ALL_DEX_PRIMES.length}`;
    elBadgeTabCount.textContent = `${unlockedBadges.size}/${BADGE_DEFS.length}`;
    // タイムアタック時はれんしゅう（ライフ∞）トグルをグレーアウト
    practiceWrap.classList.toggle('is-disabled', config.mode === 'timeattack');
  }

  function syncAudioButtons() {
    const seOn = A.isSeEnabled();
    const bgmOn = A.isBgmEnabled();

    btnSeTitle.textContent = seOn ? '🔊 こうかおん' : '🔇 こうかおん';
    btnSeTitle.classList.toggle('is-off', !seOn);
    btnBgmTitle.textContent = bgmOn ? '🎵 おんがく' : '🔕 おんがく';
    btnBgmTitle.classList.toggle('is-off', !bgmOn);

    btnSe.textContent = seOn ? '🔊' : '🔇';
    btnSe.classList.toggle('is-off', !seOn);
    btnBgm.textContent = bgmOn ? '🎵' : '🔕';
    btnBgm.classList.toggle('is-off', !bgmOn);
  }

  // ===== 演出ヘルパー =====
  function triggerFlash(cls) {
    elFlash.className = 'screen-flash ' + cls;
    clearTimeout(flashTimer);
    flashTimer = setTimeout(() => {
      elFlash.className = 'screen-flash';
    }, 150);
  }

  function setMascot(mood, text, durationMs = 2200) {
    elMascotDock.setAttribute('data-mood', mood);
    if (text) elMascotBubble.textContent = text;
    clearTimeout(mascotTimer);
    if (durationMs > 0) {
      mascotTimer = setTimeout(() => {
        const baseMood = session && session.isFever ? 'fever' : 'happy';
        elMascotDock.setAttribute('data-mood', baseMood);
      }, durationMs);
    }
  }

  function spawnStarBurst(x, y, count, colors, speedMul = 1) {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
      const spd = (110 + Math.random() * 240) * speedMul;
      const shapes = ['star', 'circle', 'confetti', 'heart'];
      const shape = shapes[Math.floor(Math.random() * (i % 3 === 0 ? 4 : 3))];
      particles.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 90 * speedMul,
        gravity: shape === 'confetti' ? 280 : 480,
        size: shape === 'confetti' ? 6 + Math.random() * 6 : 5 + Math.random() * 8,
        color: colors[Math.floor(Math.random() * colors.length)],
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 10,
        life: 0,
        maxLife: 0.55 + Math.random() * 0.45,
        shape
      });
    }
  }

  function spawnConfettiRain(count) {
    const cols = ['#ff4d8d', '#ffd23f', '#22c55e', '#38bdf8', '#a855f7', '#fb923c'];
    for (let i = 0; i < count; i++) {
      particles.push({
        x: Math.random() * W,
        y: -15 - Math.random() * 40,
        vx: (Math.random() - 0.5) * 90,
        vy: 130 + Math.random() * 170,
        gravity: 35,
        size: 6 + Math.random() * 6,
        color: cols[Math.floor(Math.random() * cols.length)],
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 9,
        life: 0,
        maxLife: 2.2 + Math.random() * 1.4,
        shape: Math.random() < 0.25 ? 'star' : 'confetti'
      });
    }
  }

  function spawnRing(x, y, maxR, color, width = 6, maxLife = 0.42) {
    rings.push({ x, y, maxR, color, width, life: 0, maxLife });
  }

  function spawnCatchBeam(tx, ty, color, isSpecial, sx = W * 0.5, sy = H + 10, isElectric = false) {
    beams.push({
      sx, sy, tx, ty,
      color: isSpecial ? '#ffd23f' : color,
      isSpecial,
      isElectric,
      life: 0,
      maxLife: isElectric ? 0.36 : 0.28
    });
  }

  function spawnSplitPieces(x, y, scale, n, palette) {
    const pieces = M.getSplitPieces(n);
    const total = pieces.length;
    for (let i = 0; i < total; i++) {
      const spread = total === 1 ? 0 : (i / (total - 1)) * 2 - 1;
      splitPieces.push({
        text: String(pieces[i]),
        x: x + spread * 14,
        y,
        vx: spread * (145 + Math.random() * 45) + (Math.random() - 0.5) * 20,
        vy: -220 - Math.random() * 90,
        rot: spread * 0.25,
        vrot: spread * 3.2 + (Math.random() - 0.5) * 1.2,
        scale: Math.max(0.55, scale * 0.85),
        color: palette.main,
        dark: palette.dark,
        life: 0,
        maxLife: 1.08
      });
    }
  }

  function spawnEscapedPrime(x, y, n, palette) {
    escapedPrimes.push({
      n, x, y,
      vx: (Math.random() < 0.5 ? -1 : 1) * (55 + Math.random() * 45),
      vy: -135,
      color: palette.main,
      dark: palette.dark,
      life: 0,
      maxLife: 1.15
    });
  }

  function addFloatText(x, y, text, opts = {}) {
    floatTexts.push({
      x, y, text,
      sub: opts.sub || '',
      color: opts.color || '#ffffff',
      stroke: opts.stroke || '#2b1e54',
      size: opts.size || 26,
      vy: opts.vy !== undefined ? opts.vy : -72,
      life: 0,
      maxLife: opts.maxLife || 0.95
    });
  }

  function showMilestone(text) {
    milestoneBanner = { text, life: 0, maxLife: 1.75 };
  }

  /**
   * ランクインお祝い用の打ち上げ花火を発射する
   */
  function launchFirework(xOpt) {
    const cols = ['#ff4d8d', '#fde047', '#38bdf8', '#4ade80', '#c084fc', '#fb923c'];
    const color = cols[Math.floor(Math.random() * cols.length)];
    const x = xOpt !== undefined ? xOpt : W * (0.14 + Math.random() * 0.72);
    const targetY = H * (0.13 + Math.random() * 0.30);
    fireworks.push({
      x,
      y: H + 10,
      targetY,
      vy: -(520 + Math.random() * 200),
      vx: (Math.random() - 0.5) * 70,
      color,
      trail: []
    });
  }

  function explodeFirework(fw) {
    const palette = [fw.color, '#ffffff', '#fde047', '#ff7eb3', '#7dd3fc'];
    const count = 28;
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.14;
      const ringSpd = (i % 2 === 0 ? 185 : 115) + Math.random() * 55;
      particles.push({
        x: fw.x,
        y: fw.y,
        vx: Math.cos(ang) * ringSpd,
        vy: Math.sin(ang) * ringSpd,
        gravity: 165,
        size: i % 3 === 0 ? 8 : 5.5,
        color: palette[i % palette.length],
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 8,
        life: 0,
        maxLife: 0.78 + Math.random() * 0.45,
        shape: i % 3 === 0 ? 'star' : 'circle'
      });
    }
    spawnRing(fw.x, fw.y, 110, fw.color, 5, 0.48);
    A.playFireworkPop();
  }

  // ===== セッション生成＆開始 =====
  function createSession() {
    const isTA = config.mode === 'timeattack';
    const isPract = config.practice && !isTA;
    const isDojo = config.mode === 'dojo';

    let gen = null;
    if (config.mode === 'random' || isTA) {
      gen = M.createRandomGenerator(config.randMax);
    } else if (isDojo) {
      gen = M.createDojoGenerator(config.dojoMax);
    }

    return {
      items: [],
      score: 0,
      combo: 0,
      maxCombo: 0,
      isFever: false,
      lives: isTA || isPract ? Infinity : MAX_LIVES,
      isPracticeRun: isPract,
      timeLeft: isTA ? TIME_ATTACK_SEC : 0,
      lastWarnSec: 11,
      slowTimer: 0,
      scansLeft: INITIAL_SCANS,
      nextScanChargeCombo: 10,
      caughtCount: 0,
      passedCount: 0,
      wrongCount: 0,
      missedCount: 0,
      spawnedCount: 0,
      nextItemSpawnAt: 6 + Math.floor(Math.random() * 4),
      finishedSpawning: false,
      nextSeqNum: 2,
      seqLaneIdx: 0,
      lastLane: -1,
      paletteCursor: Math.floor(Math.random() * CARD_PALETTES.length),
      spawnTimer: 0.35,
      gen,
      prevCaughtPrime: null,
      caughtPrimes: [],
      newDexPrimes: new Set(),
      mistakes: [],
      themeIndex: isDojo ? 3 : 0,
      nextMilestone: config.mode === 'sequential' ? 20 : 10,
      ended: false
    };
  }

  function clearCountdownTimers() {
    countdownTimers.forEach((id) => clearTimeout(id));
    countdownTimers = [];
    clearTimeout(resultTimer);
    resultTimer = null;
    clearRankInTimers();
  }

  function clearRankInTimers() {
    rankInTimers.forEach((id) => clearTimeout(id));
    rankInTimers = [];
    if (rankInRollInterval !== null) {
      clearInterval(rankInRollInterval);
      rankInRollInterval = null;
    }
  }

  function startGame() {
    A.unlock();
    A.playUiClick();
    clearCountdownTimers();
    clearAllBoosts();

    session = createSession();
    particles = [];
    fireworks = [];
    rings = [];
    beams = [];
    splitPieces = [];
    escapedPrimes = [];
    floatTexts = [];
    scanWave = null;
    milestoneBanner = null;
    celebrateConfetti = false;
    celebrateFireworks = false;
    pendingRankEntry = null;
    highlightRankId = null;
    shakeMag = 0;

    // モードに合わせた BGM 切替
    A.setBgmStyle(config.mode === 'dojo' || config.mode === 'timeattack' ? 'another' : 'pop');
    A.setFever(false);
    A.setSlow(false);

    hideAllScreens();
    elFloatingAudio.classList.add('hidden');
    elHud.classList.remove('hidden');
    elMascotDock.classList.remove('hidden');
    elSkillDock.classList.remove('hidden');
    elFeverBanner.classList.add('hidden');
    elSlowBanner.classList.add('hidden');
    elHudProgressChip.classList.remove('is-urgent');

    updateHud();

    const startMsg =
      config.mode === 'sequential' ? '2から スタートだよ！ じゅんびは いい？'
      : config.mode === 'timeattack' ? '60びょう で なんこ つかまえられるかな！？'
      : config.mode === 'dojo' ? 'ひっかけ道場へ ようこそ！ 57や91に きをつけて！'
      : 'なにが でるかな？ そすうだけ キャッチ！';
    setMascot('happy', startMsg, 0);

    clearTimeout(hintTimer);
    elPlayHint.classList.remove('hidden', 'fade-out');

    state = 'countdown';
    elCountdown.classList.remove('hidden');

    const steps = [
      { label: '3', num: 3, delay: 0, isGo: false },
      { label: '2', num: 2, delay: 600, isGo: false },
      { label: '1', num: 1, delay: 1200, isGo: false },
      { label: 'GO!!', num: 0, delay: 1800, isGo: true }
    ];

    steps.forEach((st) => {
      const id = setTimeout(() => {
        if (state !== 'countdown') return;
        elCountdownText.textContent = st.label;
        elCountdownText.className = 'countdown-text' + (st.isGo ? ' is-go' : '');
        void elCountdownText.offsetWidth;
        A.playCountdown(st.num);
        if (st.isGo) {
          state = 'playing';
          A.startBgm();
          spawnStarBurst(W * 0.5, H * 0.48, 24, ['#ffd23f', '#ff4d8d', '#38bdf8', '#22c55e', '#a855f7'], 1.15);
          setMascot('star', 'いくよー！ そすうを つかまえろ！', 1800);
          hintTimer = setTimeout(() => {
            elPlayHint.classList.add('fade-out');
            setTimeout(() => elPlayHint.classList.add('hidden'), 650);
          }, 5000);
        }
      }, st.delay);
      countdownTimers.push(id);
    });

    const hideId = setTimeout(() => {
      elCountdown.classList.add('hidden');
    }, 2350);
    countdownTimers.push(hideId);
  }

  function hideAllScreens() {
    scrTitle.classList.add('hidden');
    scrPause.classList.add('hidden');
    scrResult.classList.add('hidden');
    modDex.classList.add('hidden');
    modHelp.classList.add('hidden');
    modRankIn.classList.add('hidden');
    modRanking.classList.add('hidden');
    elCountdown.classList.add('hidden');
  }

  function goToTitle() {
    clearCountdownTimers();
    clearAllBoosts();
    A.stopBgm();
    A.setFever(false);
    A.setSlow(false);
    state = 'title';
    session = null;
    celebrateConfetti = false;
    celebrateFireworks = false;
    pendingRankEntry = null;
    hoveredId = null;
    scanWave = null;

    hideAllScreens();
    elHud.classList.add('hidden');
    elMascotDock.classList.add('hidden');
    elSkillDock.classList.add('hidden');
    elFeverBanner.classList.add('hidden');
    elSlowBanner.classList.add('hidden');
    elPlayHint.classList.add('hidden');
    elFloatingAudio.classList.remove('hidden');
    scrTitle.classList.remove('hidden');
    updateTitleMeta();
  }

  function pauseGame() {
    if (state !== 'playing') return;
    clearAllBoosts();
    state = 'paused';
    A.stopBgm();
    A.playUiClick();
    scrPause.classList.remove('hidden');
  }

  function resumeGame() {
    if (state !== 'paused') return;
    state = 'playing';
    scrPause.classList.add('hidden');
    A.playUiClick();
    A.startBgm();
    lastFrameTime = performance.now();
  }

  // ===== HUD 更新 =====
  function updateHud(popCombo = false) {
    if (!session) return;
    elHudScore.textContent = session.score.toLocaleString();
    elHudCombo.textContent = session.isFever ? `${session.combo} 🔥` : String(session.combo);
    elHudComboChip.classList.toggle('is-fever', session.isFever);

    if (popCombo) {
      elHudComboChip.classList.remove('pop');
      void elHudComboChip.offsetWidth;
      elHudComboChip.classList.add('pop');
      setTimeout(() => elHudComboChip.classList.remove('pop'), 160);
    }

    if (config.mode === 'sequential') {
      elHudProgressChip.classList.remove('is-urgent');
      const done = session.caughtCount + session.passedCount + session.wrongCount + session.missedCount;
      if (config.seqGoal > 0) {
        const total = config.seqGoal - 1;
        const currentDisp = Math.min(config.seqGoal, session.nextSeqNum - (session.spawnedCount > 0 ? 1 : 0));
        elHudProgressLabel.textContent = 'じゅんばん';
        elHudProgress.textContent = `${Math.max(2, currentDisp)} / ${config.seqGoal}`;
        elHudProgressTrack.classList.remove('hidden');
        elHudProgressFill.style.width = `${Math.min(100, (done / total) * 100)}%`;
      } else {
        elHudProgressLabel.textContent = 'いまの すうじ';
        elHudProgress.textContent = `${Math.max(2, session.nextSeqNum - 1)} 〜 ∞`;
        elHudProgressTrack.classList.add('hidden');
      }
    } else if (config.mode === 'timeattack') {
      const sec = Math.max(0, session.timeLeft);
      elHudProgressLabel.textContent = 'のこりじかん';
      elHudProgress.textContent = `${sec.toFixed(1)}s`;
      elHudProgressTrack.classList.remove('hidden');
      elHudProgressFill.style.width = `${Math.min(100, (sec / TIME_ATTACK_SEC) * 100)}%`;
      elHudProgressChip.classList.toggle('is-urgent', sec <= 10 && sec > 0);
    } else if (config.mode === 'dojo') {
      elHudProgressChip.classList.remove('is-urgent');
      elHudProgressLabel.textContent = `😈 道場 〜${config.dojoMax}`;
      elHudProgress.textContent = `★ ${session.caughtCount}こ`;
      elHudProgressTrack.classList.add('hidden');
    } else {
      elHudProgressChip.classList.remove('is-urgent');
      elHudProgressLabel.textContent = `2〜${config.randMax}`;
      elHudProgress.textContent = `★ ${session.caughtCount}こ`;
      elHudProgressTrack.classList.add('hidden');
    }

    // ライフ表示
    if (config.mode === 'timeattack') {
      elHudLives.innerHTML = '<span class="lives-infinite">⏱️ -3s/ミス</span>';
    } else if (session.isPracticeRun) {
      elHudLives.innerHTML = '<span class="lives-infinite">💖 ∞</span>';
    } else {
      let html = '';
      for (let i = 0; i < MAX_LIVES; i++) {
        html += i < session.lives ? '<span>❤️</span>' : '<span class="heart-lost">🤍</span>';
      }
      elHudLives.innerHTML = html;
    }

    // スキャン回数表示
    elScanCount.textContent = String(session.scansLeft);
    btnScan.classList.toggle('is-empty', session.scansLeft <= 0);

    // バナー表示
    elFeverBanner.classList.toggle('hidden', !session.isFever);
    if (session.slowTimer > 0) {
      elSlowBanner.classList.remove('hidden');
      elSlowTimerText.textContent = session.slowTimer.toFixed(1);
    } else {
      elSlowBanner.classList.add('hidden');
    }
  }

  // ===== スポーン（数字カード ＆ アイテムオーブ） =====
  function pickLane(isSeq) {
    const busyLanes = new Set();
    for (const it of session.items) {
      if (it.z < 0.24) busyLanes.add(it.lane);
    }

    if (isSeq) {
      const preferred = SEQ_LANE_PATTERN[session.seqLaneIdx % SEQ_LANE_PATTERN.length];
      session.seqLaneIdx++;
      if (!busyLanes.has(preferred)) return preferred;
    }

    const candidates = [0, 1, 2].filter((l) => !busyLanes.has(l) && l !== session.lastLane);
    if (candidates.length > 0) {
      return candidates[Math.floor(Math.random() * candidates.length)];
    }
    const free = [0, 1, 2].filter((l) => !busyLanes.has(l));
    if (free.length > 0) {
      return free[Math.floor(Math.random() * free.length)];
    }
    return (session.lastLane + 1) % 3;
  }

  function spawnBonusOrb() {
    if (!session || session.finishedSpawning) return;
    const busy = new Set(session.items.filter((it) => it.z < 0.25).map((it) => it.lane));
    const free = [0, 1, 2].filter((l) => !busy.has(l));
    if (free.length === 0) return;

    const lane = free[Math.floor(Math.random() * free.length)];
    const pool = ['slow', 'magnet'];
    if (config.mode === 'timeattack') {
      pool.push('time', 'time'); // タイムアタックは +5びょうオーブが出やすい！
    } else if (!session.isPracticeRun && session.lives < MAX_LIVES) {
      pool.push('heart', 'heart'); // ライフ減少時はハート回復が出やすい！
    } else {
      pool.push('slow');
    }
    const itemType = pool[Math.floor(Math.random() * pool.length)];

    session.items.push({
      id: nextEntityId++,
      kind: 'item',
      itemType,
      lane,
      z: 0.0,
      spawnAge: 0,
      wobblePhase: Math.random() * Math.PI * 2,
      resolved: false
    });
  }

  function spawnNumberItem() {
    if (!session || session.finishedSpawning) return;

    let value;
    if (config.mode === 'sequential') {
      if (config.seqGoal > 0 && session.nextSeqNum > config.seqGoal) {
        session.finishedSpawning = true;
        return;
      }
      value = session.nextSeqNum;
      session.nextSeqNum++;
      if (config.seqGoal > 0 && session.nextSeqNum > config.seqGoal) {
        session.finishedSpawning = true;
      }
    } else {
      value = session.gen.next();
    }

    const lane = pickLane(config.mode === 'sequential');
    session.lastLane = lane;

    const step = 1 + Math.floor(Math.random() * (CARD_PALETTES.length - 1));
    session.paletteCursor = (session.paletteCursor + step) % CARD_PALETTES.length;
    const palette = CARD_PALETTES[session.paletteCursor];

    // 特殊カード決定（素数・合成数の両方に付くのでネタバレなし！）
    let variant = 'normal';
    if (session.spawnedCount >= 4) {
      const challengeRate = config.mode === 'dojo' ? 0.19 : 0.12;
      if (M.isChallengeCandidate(value) && Math.random() < challengeRate) {
        variant = 'challenge';
      } else if (Math.random() < 0.11) {
        variant = 'gold';
      }
    }

    session.items.push({
      id: nextEntityId++,
      kind: 'number',
      value,
      isPrime: M.isPrime(value),
      variant,
      scanned: false,
      lane,
      z: 0.0,
      spawnAge: 0,
      palette,
      wobblePhase: Math.random() * Math.PI * 2,
      resolved: false
    });

    session.spawnedCount++;
    A.playSpawn();

    // ときどき別レーンにキラキラボーナスオーブを同時出現させる
    if (session.spawnedCount >= session.nextItemSpawnAt && !session.finishedSpawning) {
      spawnBonusOrb();
      session.nextItemSpawnAt = session.spawnedCount + 7 + Math.floor(Math.random() * 5);
    }

    updateHud();
  }

  // ===== スキル：ヒントスキャン =====
  function triggerScan() {
    if (!session || state !== 'playing') return;
    if (session.scansLeft <= 0) {
      setMascot('happy', 'スキャンは 10コンボごとに +1 かいふくするよ！', 1800);
      return;
    }
    const targets = session.items.filter((it) => it.kind === 'number' && !it.resolved && !it.scanned);
    if (targets.length === 0) {
      setMascot('happy', 'すうじが ながれてきたら おしてね！', 1600);
      return;
    }

    session.scansLeft--;
    scanWave = { z: -0.05 };
    A.playScan();
    triggerFlash('flash-scan');
    for (const it of targets) {
      it.scanned = true;
    }
    setMascot('star', '🔍 レーダースキャン！ ヒントを ひょうじしたよ！', 2200);
    updateHud();
  }

  // ===== アイテムオーブ取得 =====
  function collectOrb(orb) {
    if (!session || orb.resolved || state !== 'playing') return;
    orb.resolved = true;

    const p = project(LANE_OFFSETS[orb.lane], orb.z);
    const base = getBaseCardSize();
    const cy = p.y - base.h * p.scale * 0.5;
    const def = ITEM_DEFS[orb.itemType];

    spawnRing(p.x, cy, 95, def.bg2, 7, 0.45);
    spawnStarBurst(p.x, cy, 24, [def.bg2, '#ffffff', '#ffd23f'], 1.15);

    if (orb.itemType === 'heart') {
      A.playItemHeart();
      if (!session.isPracticeRun && session.lives < MAX_LIVES) {
        session.lives++;
        addFloatText(p.x, cy, '💖 ライフ +1！', { color: '#ffe4e6', stroke: '#9f1239', size: 26 });
        setMascot('star', 'やったー！ ハートが 1つ かいふくしたよ！', 2000);
      } else {
        session.score += 150;
        addFloatText(p.x, cy, '💖 まんたん +150！', { color: '#ffe4e6', stroke: '#9f1239', size: 24 });
      }
    } else if (orb.itemType === 'time') {
      A.playItemHeart();
      session.timeLeft = Math.min(TIME_ATTACK_SEC + 15, session.timeLeft + 5);
      addFloatText(p.x, cy, '⏰ +5.0びょう！', { color: '#fef08a', stroke: '#92400e', size: 27 });
      setMascot('star', 'タイムプラス！ まだまだ いけるよー！', 2000);
    } else if (orb.itemType === 'slow') {
      A.playItemSlow();
      triggerFlash('flash-ice');
      session.slowTimer = SLOW_DURATION;
      A.setSlow(true);
      addFloatText(p.x, cy, '❄️ スロータイム！', {
        sub: '5びょうかん ゆっくり！',
        color: '#e0f2fe',
        stroke: '#075985',
        size: 26,
        maxLife: 1.2
      });
      setMascot('star', '❄️ じかんが ゆっくりになったよ！ じっくり見よう！', 2400);
    } else if (orb.itemType === 'magnet') {
      A.playItemMagnet();
      triggerFlash('flash-magnet');
      shakeMag = 7;

      const primesOnRoad = session.items.filter((it) => it.kind === 'number' && !it.resolved && it.isPrime);
      if (primesOnRoad.length > 0) {
        addFloatText(p.x, cy - 18, `🧲 ${primesOnRoad.length}こ 全キャッチ!!`, {
          color: '#f3e8ff',
          stroke: '#4c1d95',
          size: 28,
          maxLife: 1.25
        });
        for (const pr of primesOnRoad) {
          handleCatchAttempt(pr, { fromMagnet: true, beamOriginX: p.x, beamOriginY: cy });
        }
        unlockBadge('magnet_zap');
        setMascot('fever', `🧲 そすうマグネット！ ${primesOnRoad.length}こ いっきにキャッチ！`, 2400);
      } else {
        session.score += 150;
        addFloatText(p.x, cy, '🧲 ボーナス +150', {
          sub: 'いまは そすうが なかったよ！',
          color: '#f3e8ff',
          stroke: '#4c1d95',
          size: 23,
          maxLife: 1.15
        });
        setMascot('wink', '🧲 いま流れてるのは ごうせいすう だけだね！', 2200);
      }
    }

    session.items = session.items.filter((it) => !it.resolved);
    updateHud();
    checkSequentialClear();
  }

  // ===== コンボ加算＆共通ボーナス判定 =====
  function incrementCombo() {
    session.combo++;
    if (session.combo > session.maxCombo) session.maxCombo = session.combo;

    if (session.combo >= 20) unlockBadge('combo_20');

    // 10コンボごとにヒントスキャンを +1 チャージ！
    if (session.combo >= session.nextScanChargeCombo) {
      if (session.scansLeft < MAX_SCANS) {
        session.scansLeft++;
        addFloatText(W - 100, H - 105, '🔍 スキャン +1!', {
          color: '#a5f3fc',
          stroke: '#0e7490',
          size: 19,
          vy: -42,
          maxLife: 1.2
        });
      }
      session.nextScanChargeCombo += 10;
    }

    // FEVER 突入チェック
    const enteredFever = !session.isFever && session.combo >= FEVER_THRESHOLD;
    if (enteredFever) {
      session.isFever = true;
      A.setFever(true);
      A.playFever();
      triggerFlash('flash-fever');
      spawnConfettiRain(42);
      showMilestone('🌈 FEVER TIME!! スコア×2 ✨');
      unlockBadge('fever_master');
    }

    // 道場モード 10問正解バッジ
    if (config.mode === 'dojo' && (session.caughtCount + session.passedCount) >= 10) {
      unlockBadge('dojo_10');
    }

    return enteredFever;
  }

  // ===== 判定処理（クリック捕獲） =====
  function handleCatchAttempt(item, opts = {}) {
    if (!session || !item || item.resolved || state !== 'playing') return;
    if (item.kind === 'item') {
      collectOrb(item);
      return;
    }
    item.resolved = true;

    const p = project(LANE_OFFSETS[item.lane], item.z);
    const base = getBaseCardSize();
    const cardR = base.w * p.scale * 0.55;
    const cy = p.y - base.h * p.scale * 0.48;

    if (item.isPrime) {
      // === 素数キャッチ成功！ ===
      session.caughtCount++;
      unlockBadge('first_prime');

      const enteredFever = incrementCombo();

      let rating = 'NICE';
      let ratingLabel = opts.fromMagnet ? 'MAGNET!' : 'NICE!';
      let ratingColor = opts.fromMagnet ? '#e9d5ff' : '#38bdf8';
      let basePts = 100;
      if (!opts.fromMagnet) {
        if (item.z < 0.36) {
          rating = 'PERFECT';
          ratingLabel = 'はやっ! PERFECT!!';
          ratingColor = '#ffd23f';
          basePts = 150;
        } else if (item.z >= 0.77) {
          rating = 'LUCKY';
          ratingLabel = 'ギリギリ LUCKY!';
          ratingColor = '#a78bfa';
          basePts = 80;
        }
      } else {
        rating = 'PERFECT';
        basePts = 140;
      }

      const trivia = M.getPrimeTrivia(item.value, session.prevCaughtPrime);
      const isSpecial = Boolean(trivia && trivia.special);
      if (trivia && trivia.isTwin) unlockBadge('twin_hunter');
      session.prevCaughtPrime = item.value;

      const isGold = item.variant === 'gold';
      const isChallenge = item.variant === 'challenge';

      const comboBonus = Math.min(session.combo * 10, 150);
      const specialBonus = isSpecial ? 100 : 0;
      const challengeBonus = isChallenge ? 300 : 0;
      const feverMult = session.isFever ? 2 : 1;
      const goldMult = isGold ? 3 : 1;
      const gained = (basePts + comboBonus + specialBonus) * feverMult * goldMult + challengeBonus;
      session.score += gained;

      if (isGold) {
        unlockBadge('gold_get');
        A.playGoldBonus();
      }
      if (isChallenge) {
        unlockBadge('challenge_win');
        A.playChallengeWin();
      }

      // 図鑑登録
      session.caughtPrimes.push(item.value);
      let isNewDex = false;
      if (item.value <= DEX_MAX && !primeDex.has(item.value)) {
        primeDex.add(item.value);
        session.newDexPrimes.add(item.value);
        saveJson(STORAGE_DEX, Array.from(primeDex).sort((a, b) => a - b));
        isNewDex = true;
        if (primeDex.size >= 25) unlockBadge('dex_25');
      }

      // 音＆エフェクト
      if (!opts.fromMagnet) {
        A.playCatch(session.combo, rating, isSpecial);
      }
      spawnCatchBeam(
        p.x,
        cy,
        opts.fromMagnet ? '#a855f7' : (isGold ? '#ffd23f' : item.palette.main),
        isSpecial || isGold,
        opts.beamOriginX !== undefined ? opts.beamOriginX : W * 0.5,
        opts.beamOriginY !== undefined ? opts.beamOriginY : H + 10,
        Boolean(opts.fromMagnet)
      );

      const burstColors = isGold
        ? ['#fde047', '#f59e0b', '#ffffff', '#ff4d8d']
        : isSpecial || isChallenge
          ? ['#ffd23f', '#ff4d8d', '#ffffff', '#38bdf8', '#a855f7']
          : [item.palette.main, '#ffd23f', '#ffffff', '#38bdf8'];
      const pCount = (isGold || isChallenge || isSpecial) ? 34 : (rating === 'PERFECT' ? 24 : 16);
      spawnStarBurst(p.x, cy, pCount, burstColors, (isGold || isChallenge) ? 1.3 : 1.0);
      spawnRing(p.x, cy, cardR * 2.5, isGold ? '#fde047' : ratingColor, 7, 0.42);
      if (rating === 'PERFECT' || isSpecial || isGold || isChallenge) {
        spawnRing(p.x, cy, cardR * 3.2, '#ffffff', 4, 0.52);
        if (!enteredFever && !opts.fromMagnet) triggerFlash('flash-good');
      }

      const subText = isChallenge
        ? '🎯 みやぶった！ +300'
        : isGold
          ? '✨ GOLD ×3 ボーナス！'
          : isSpecial
            ? trivia.tag
            : isNewDex
              ? '📖 ずかん NEW!'
              : `★ ${item.value} は そすう！`;

      addFloatText(p.x, cy - 10, `${ratingLabel} +${gained}`, {
        sub: subText,
        color: isGold ? '#fef08a' : isChallenge ? '#f5d0fe' : ratingColor,
        stroke: '#2b1e54',
        size: (isGold || isChallenge || isSpecial) ? 27 : 23,
        maxLife: (isGold || isChallenge || isSpecial) ? 1.32 : 0.96
      });

      // マスコット反応（マグネット一括時は collectOrb 側で喋らせる）
      if (!opts.fromMagnet) {
        if (enteredFever) {
          setMascot('fever', 'フィーバー！！ スコアが 2ばいだよー！！', 2600);
        } else if (isChallenge) {
          setMascot('star', `🎯 すごい！ ${item.value} が ほんものの そすうって みやぶった！`, 2700);
        } else if (isGold) {
          setMascot('star', `✨ ゴールドキャッチ！ スコア 3ばいだよー！！`, 2400);
        } else if (isSpecial) {
          setMascot('star', trivia.note, 2900);
        } else if (isNewDex) {
          setMascot('star', `やった！ ${item.value} を ずかんに とうろく！`, 2000);
        } else {
          const cheers = [
            `ナイス！ ${item.value} キャッチ！`,
            `すごい！ ${item.value} は そすう！`,
            `バッチリ！ ${session.combo}れんぞく！`,
            `キラキラ〜！ さすがだね！`
          ];
          setMascot(session.isFever ? 'fever' : 'star', cheers[session.caughtCount % cheers.length], 1700);
        }
      }

      // ランダム / タイムアタック / 道場のステージ変化（10キャッチごと）
      if (config.mode !== 'sequential' && session.caughtCount >= session.nextMilestone) {
        session.themeIndex = (session.themeIndex + 1) % SKY_THEMES.length;
        showMilestone(`🌟 そすう ${session.nextMilestone}こ キャッチ！`);
        A.playStageUp();
        spawnConfettiRain(26);
        session.nextMilestone += 10;
      }

      updateHud(true);
    } else {
      // === 合成数をうっかりクリック！ ===
      session.wrongCount++;
      resetCombo();
      const expr = M.formatFactors(item.value);
      const hint = M.getCompositeHint(item.value);
      session.mistakes.push({ n: item.value, type: 'wrong', expr });

      A.playWrongComposite();
      triggerFlash('flash-bad');
      shakeMag = 13;

      spawnSplitPieces(p.x, cy, p.scale, item.value, item.palette);
      spawnRing(p.x, cy, cardR * 2.1, '#fb7185', 6, 0.36);
      const timeNote = config.mode === 'timeattack' ? `（-${TIME_PENALTY_SEC}s）` : '';
      addFloatText(p.x, cy - 12, `${item.value} = ${expr}`, {
        sub: `ごうせいすう！ パカッ💥${timeNote}`,
        color: '#ffe4e6',
        stroke: '#9f1239',
        size: 25,
        vy: -52,
        maxLife: 1.45
      });

      setMascot('oops', `あちゃー！ ${hint}`, 3200);
      applyMissPenalty();
    }

    session.items = session.items.filter((it) => it.id !== item.id);
    checkSequentialMilestone(item.value);
    checkSequentialClear();
  }

  // ===== 判定処理（奥のゲート到達） =====
  function handleGateReached(item) {
    if (!session || item.resolved) return;
    item.resolved = true;

    // アイテムオーブはスルーしてもノーペナルティ
    if (item.kind === 'item') {
      const pOrb = project(LANE_OFFSETS[item.lane], 1.0);
      spawnRing(pOrb.x, getRoadMetrics().vpY - 12, 26, 'rgba(255,255,255,0.5)', 3, 0.28);
      return;
    }

    const p = project(LANE_OFFSETS[item.lane], 1.0);
    const m = getRoadMetrics();

    if (!item.isPrime) {
      // === 合成数を無事にスルー成功！ ===
      session.passedCount++;
      const enteredFever = incrementCombo();

      const fast = isBoosting();
      const isGold = item.variant === 'gold';
      const isChallenge = item.variant === 'challenge';

      const mult = session.isFever ? 2 : 1;
      const goldMult = isGold ? 3 : 1;
      const fastBonus = fast ? 10 : 0;
      const challengeBonus = isChallenge ? 300 : 0;
      const gained = (30 * mult * goldMult) + fastBonus + challengeBonus;
      session.score += gained;

      // 有名ひっかけ回避バッジ！
      if (item.value === 57) unlockBadge('trap_57');
      if (item.value === 91) unlockBadge('trap_91');
      if (isGold) {
        unlockBadge('gold_get');
        A.playGoldBonus();
      } else if (isChallenge) {
        unlockBadge('challenge_win');
        A.playChallengeWin();
      } else {
        A.playPass(fast);
      }

      gatePulse = { color: isChallenge ? '#c084fc' : isGold ? '#fde047' : '#22c55e', intensity: 1.0 };
      spawnRing(p.x, m.vpY - 10, isChallenge || isGold ? 64 : 44, isGold ? '#fde047' : '#4ade80', 4.5, 0.36);

      const expr = M.formatFactors(item.value);
      const label = isChallenge
        ? `🎯 みやぶった! +${gained}`
        : isGold
          ? `✨ GOLD OK! +${gained}`
          : fast
            ? `💨 FAST OK! +${gained}`
            : `OK! +${gained}`;

      addFloatText(p.x, m.vpY - 28, label, {
        sub: `${item.value} = ${expr}`,
        color: isGold ? '#fef08a' : isChallenge ? '#f5d0fe' : '#bbf7d0',
        stroke: isChallenge ? '#4c1d95' : '#14532d',
        size: isChallenge || isGold ? 21 : 17,
        vy: -40,
        maxLife: isChallenge || isGold ? 1.25 : 0.92
      });

      if (enteredFever) {
        setMascot('fever', 'フィーバー！！ このちょうしだよ！', 2400);
      } else if (isChallenge) {
        setMascot('star', `🎯 おみごと！ ${item.value} = ${expr} の わなを 回避！`, 2600);
      } else if (item.value === 57 || item.value === 91) {
        setMascot('star', `🕵️ さすが！ ひっかけの ${item.value} (${expr}) を 見やぶった！`, 2600);
      } else if (session.passedCount % 4 === 0) {
        setMascot(session.isFever ? 'fever' : 'wink', `スルーOK！ ${item.value} = ${expr} だね！`, 1900);
      }

      updateHud(true);
    } else {
      // === 素数を逃してしまった！ ===
      session.missedCount++;
      resetCombo();
      session.mistakes.push({ n: item.value, type: 'escaped', expr: 'そすう' });

      A.playMissedPrime();
      triggerFlash('flash-bad');
      shakeMag = 10;
      gatePulse = { color: '#fb7185', intensity: 1.0 };

      spawnEscapedPrime(p.x, m.vpY - 16, item.value, item.palette);
      spawnRing(p.x, m.vpY - 12, 54, '#fb7185', 5, 0.42);
      const timeNote = config.mode === 'timeattack' ? ` (-${TIME_PENALTY_SEC}s)` : '';
      addFloatText(p.x, m.vpY - 34, `${item.value} にげられた！${timeNote}`, {
        sub: `${item.value} は そすうだったよ！`,
        color: '#fef08a',
        stroke: '#9f1239',
        size: 19,
        vy: -44,
        maxLife: 1.35
      });

      setMascot('oops', `おしいっ！ ${item.value} は そすうだったよ〜！`, 2700);
      applyMissPenalty();
    }

    checkSequentialMilestone(item.value);
  }

  function checkSequentialMilestone(val) {
    if (!session || session.ended || config.mode !== 'sequential') return;
    if (val >= session.nextMilestone && (config.seqGoal === 0 || session.nextMilestone < config.seqGoal)) {
      session.themeIndex = (session.themeIndex + 1) % SKY_THEMES.length;
      showMilestone(`🎉 ${session.nextMilestone} とっぱ！`);
      A.playStageUp();
      spawnConfettiRain(24);
      session.nextMilestone += 20;
    }
  }

  function resetCombo() {
    session.combo = 0;
    session.nextScanChargeCombo = 10;
    if (session.isFever) {
      session.isFever = false;
      A.setFever(false);
    }
  }

  function applyMissPenalty() {
    if (config.mode === 'timeattack') {
      session.timeLeft = Math.max(0, session.timeLeft - TIME_PENALTY_SEC);
      updateHud();
      if (session.timeLeft <= 0 && !session.ended) {
        finishGame(true, true);
      }
      return;
    }
    if (!session.isPracticeRun) {
      session.lives = Math.max(0, session.lives - 1);
    }
    updateHud();
    if (!session.isPracticeRun && session.lives <= 0 && !session.ended) {
      finishGame(false, false);
    }
  }

  function checkSequentialClear() {
    if (!session || session.ended) return;
    if (config.mode === 'sequential' && config.seqGoal > 0 && session.finishedSpawning) {
      const remainingNums = session.items.filter((it) => it.kind === 'number' && !it.resolved);
      if (remainingNums.length === 0) {
        if (config.seqGoal >= 100) unlockBadge('seq_100');
        finishGame(true, false);
      }
    }
  }

  // ===== ゲーム終了＆リザルト =====
  function finishGame(isCleared, isTimeUp = false) {
    if (!session || session.ended) return;
    session.ended = true;
    clearAllBoosts();
    state = 'result';
    A.stopBgm();
    A.setFever(false);
    A.setSlow(false);

    if (isCleared && !isTimeUp) {
      const clearBonus = session.isPracticeRun ? 300 : (500 + session.lives * 150);
      session.score += clearBonus;
      A.playClear();
      celebrateConfetti = true;
      spawnConfettiRain(70);
    } else if (isTimeUp) {
      A.playClear();
      celebrateConfetti = session.score >= 1200;
      if (celebrateConfetti) spawnConfettiRain(48);
    } else {
      A.playGameOver();
    }

    const key = getScoreKey();
    const prevBest = highScores[key] || 0;
    let isNewRecord = false;
    if (!session.isPracticeRun && session.score > prevBest) {
      highScores[key] = session.score;
      saveJson(STORAGE_SCORES, highScores);
      isNewRecord = session.score > 0;
    }
    const bestAfter = highScores[key] || 0;

    const correct = session.caughtCount + session.passedCount;
    const total = correct + session.wrongCount + session.missedCount;
    const accuracy = total > 0 ? Math.round((correct / total) * 100) : 0;

    let rank = 'C';
    let rankClass = 'rank-c';
    if ((isCleared && !isTimeUp && session.mistakes.length === 0) || (accuracy >= 98 && total >= 15)) {
      rank = 'S+';
      rankClass = 'rank-sp';
    } else if (accuracy >= 92 && total >= 10) {
      rank = 'S';
      rankClass = 'rank-s';
    } else if (accuracy >= 82 && total >= 6) {
      rank = 'A';
      rankClass = 'rank-a';
    } else if (accuracy >= 66) {
      rank = 'B';
      rankClass = 'rank-b';
    }

    elHud.classList.add('hidden');
    elMascotDock.classList.add('hidden');
    elSkillDock.classList.add('hidden');
    elFeverBanner.classList.add('hidden');
    elSlowBanner.classList.add('hidden');
    elPlayHint.classList.add('hidden');
    elFloatingAudio.classList.remove('hidden');

    elResNewRecord.classList.toggle('hidden', !isNewRecord);
    elResRankInPill.classList.add('hidden');
    if (isTimeUp) {
      elResHeading.textContent = '⏱️ タイムアップ！！';
    } else if (isCleared) {
      elResHeading.textContent = session.mistakes.length === 0
        ? '👑 パーフェクト クリア！！'
        : '🎉 ゴール クリア！！';
    } else if (session.caughtCount >= 15) {
      elResHeading.textContent = '🌟 すごい！ よくがんばったね！';
    } else {
      elResHeading.textContent = '✨ おつかれさま！';
    }

    elResModeInfo.textContent = getModeDescription();
    elResRank.textContent = rank;
    elResRank.className = `rank-badge ${rankClass}`;
    elResScore.textContent = session.score.toLocaleString();
    elResBest.textContent = session.isPracticeRun
      ? `${bestAfter.toLocaleString()}（れんしゅうは きろくがい）`
      : bestAfter.toLocaleString();

    elStatCaught.textContent = String(session.caughtCount);
    elStatPassed.textContent = String(session.passedCount);
    elStatCombo.textContent = String(session.maxCombo);
    elStatAccuracy.textContent = `${accuracy}%`;

    const uniqueCaught = Array.from(new Set(session.caughtPrimes)).sort((a, b) => a - b);
    elNewDexNote.textContent = session.newDexPrimes.size > 0
      ? `（ずかん NEW ${session.newDexPrimes.size}こ！）`
      : '';
    if (uniqueCaught.length === 0) {
      elResCaughtList.innerHTML = '<span class="empty-note" style="color:#64748b">つぎは そすうを つかまえてみよう！</span>';
    } else {
      elResCaughtList.innerHTML = uniqueCaught
        .map((n) => {
          const isNew = session.newDexPrimes.has(n);
          return `<span class="prime-pill${isNew ? ' is-new' : ''}">${n}${isNew ? '✨' : ''}</span>`;
        })
        .join('');
    }

    if (session.mistakes.length === 0) {
      elResMissList.innerHTML = '<span class="empty-note">🎊 ノーミス！！ かんぺき だよ！！</span>';
    } else {
      elResMissList.innerHTML = session.mistakes
        .map((mk) => {
          if (mk.type === 'wrong') {
            return `<div class="miss-item"><span><strong>${mk.n}</strong> ＝ ${mk.expr}</span><span class="miss-tag-wrong">クリックした</span></div>`;
          }
          return `<div class="miss-item"><span><strong>${mk.n}</strong> は そすう！</span><span class="miss-tag-escaped">にがした</span></div>`;
        })
        .join('');
    }

    // ランクイン判定（通常モード＆タイムアタック、スコア > 0 で TOP 10 以内）
    const place = !session.isPracticeRun ? getTentativeRank(config.mode, session.score) : null;
    const isAllTimeTop1 = !session.isPracticeRun && isOverallFirst(session.score);
    if (place !== null) {
      pendingRankEntry = {
        mode: config.mode,
        detail: getShortModeDetail(),
        score: session.score,
        rank,
        caught: session.caughtCount,
        passed: session.passedCount,
        maxCombo: session.maxCombo,
        accuracy,
        cleared: Boolean(isCleared && !isTimeUp),
        date: formatTodayShort(),
        place,
        isAllTimeTop1
      };
    } else {
      pendingRankEntry = null;
    }

    updateTitleMeta();
    clearTimeout(resultTimer);
    resultTimer = setTimeout(() => {
      if (state !== 'result') return;
      if (pendingRankEntry) {
        openRankInCelebration(pendingRankEntry);
      } else {
        scrResult.classList.remove('hidden');
      }
    }, isCleared ? 620 : 380);
  }

  // ===== ランキングロジック＆ワクワク演出 =====
  function getShortModeDetail() {
    const sp = SPEED_PRESETS[config.speed].label;
    if (config.mode === 'sequential') {
      return `${config.seqGoal === 0 ? '∞ずっと' : config.seqGoal + 'まで'}・${sp}`;
    }
    if (config.mode === 'dojo') {
      return `〜${config.dojoMax}・${sp}`;
    }
    return `2〜${config.randMax}・${sp}`;
  }

  function formatTodayShort() {
    const d = new Date();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${mm}/${dd}`;
  }

  function getTentativeRank(mode, score) {
    if (!Number.isFinite(score) || score <= 0) return null;
    const list = rankings[mode] || [];
    for (let i = 0; i < list.length; i++) {
      if (score > list[i].score) return i + 1;
    }
    if (list.length < RANKING_LIMIT) return list.length + 1;
    return null;
  }

  function getAllRankingEntries() {
    const all = [];
    for (const mode of Object.keys(MODE_META)) {
      const list = rankings[mode] || [];
      for (const entry of list) {
        all.push({ ...entry, mode });
      }
    }
    all.sort((a, b) => (b.score - a.score) || (b.accuracy - a.accuracy) || ((b.ts || 0) - (a.ts || 0)));
    return all.slice(0, RANKING_LIMIT);
  }

  function isOverallFirst(score) {
    if (score <= 0) return false;
    const all = getAllRankingEntries();
    return all.length === 0 || score > all[0].score;
  }

  function openRankInCelebration(entry) {
    clearRankInTimers();
    const place = entry.place;
    const meta = MODE_META[entry.mode];

    // 背景でお祝い花火＆虹色紙ふぶきスタート！
    celebrateConfetti = true;
    celebrateFireworks = true;
    fireworkSpawnTimer = 0.25;
    spawnConfettiRain(36);

    // 初期状態（ドラムロール中）
    elRankInPanel.classList.remove('is-place-1');
    elRankInStage.className = 'rankin-medal-stage is-rolling';
    elRankInMedal.className = 'rankin-medal';
    elRankInKicker.textContent = '🥁 ドキドキ… じゅんい はっぴょう！';
    elRankInHeadline.textContent = 'ランキング いり けってい！';
    elRankInSub.textContent = `${meta.icon} ${meta.label}（${entry.detail}）`;
    elRankInPlaceNum.textContent = '?';
    elRankInScoreNum.textContent = '0';
    elRankInGradeTag.textContent = entry.rank;
    elRankInFormArea.classList.add('is-waiting');

    // 前回の名前・アイコンをセット
    const defName = (lastPlayer && lastPlayer.name) ? lastPlayer.name : 'けんちゃん';
    selectedPlayerIcon = (lastPlayer && lastPlayer.icon) ? lastPlayer.icon : '🌟';
    elRankInNameInput.value = defName;
    syncIconPicker();

    modRankIn.classList.remove('hidden');
    A.playDrumroll();

    // 順位ルーレット＆スコアカウントアップ（約0.9秒）
    const startTs = performance.now();
    const duration = 900;
    let rollVal = 10;
    rankInRollInterval = setInterval(() => {
      const ratio = Math.min(1, (performance.now() - startTs) / duration);
      rollVal = rollVal <= 1 ? 10 : rollVal - 1;
      elRankInPlaceNum.textContent = String(rollVal);
      elRankInScoreNum.textContent = Math.round(entry.score * (1 - Math.pow(1 - ratio, 2))).toLocaleString();
    }, 62);

    // ドラムロール終了 → 順位ドンッ！！
    const revealId = setTimeout(() => {
      clearInterval(rankInRollInterval);
      rankInRollInterval = null;

      elRankInPlaceNum.textContent = String(place);
      elRankInScoreNum.textContent = entry.score.toLocaleString();

      const tierClass = place === 1 ? 'tier-1' : place === 2 ? 'tier-2' : place === 3 ? 'tier-3' : 'tier-top10';
      elRankInMedal.className = `rankin-medal ${tierClass}`;
      elRankInStage.className = `rankin-medal-stage is-revealed${place <= 3 ? ' show-crown' : ''}`;
      elRankInCrown.textContent = place === 1 ? '👑' : place === 2 ? '🥈' : '🥉';

      if (place === 1) {
        elRankInPanel.classList.add('is-place-1');
        elRankInKicker.textContent = '✨🎊 NEW CHAMPION!! 🎊✨';
        elRankInHeadline.textContent = '👑 新チャンピオン たんじょう！！';
        triggerFlash('flash-fever');
        spawnConfettiRain(65);
        launchFirework(W * 0.22);
        launchFirework(W * 0.78);
        rankInTimers.push(setTimeout(() => launchFirework(W * 0.5), 260));
      } else if (place === 2) {
        elRankInKicker.textContent = '🎉 すごい！ ひょうしょうだい！ 🎉';
        elRankInHeadline.textContent = '🥈 堂々の 第2い ゲット！！';
        triggerFlash('flash-good');
        spawnConfettiRain(45);
        launchFirework(W * 0.28);
        launchFirework(W * 0.72);
      } else if (place === 3) {
        elRankInKicker.textContent = '🎉 やったね！ ひょうしょうだい！ 🎉';
        elRankInHeadline.textContent = '🥉 第3い ランクイン！！';
        triggerFlash('flash-good');
        spawnConfettiRain(38);
        launchFirework(W * 0.5);
      } else {
        elRankInKicker.textContent = '⭐ ナイスプレイ！ ⭐';
        elRankInHeadline.textContent = `🎉 第${place}い ランクイン！！`;
        triggerFlash('flash-good');
        spawnConfettiRain(28);
        launchFirework(W * 0.5);
      }

      if (entry.isAllTimeTop1) {
        elRankInSub.textContent = `${meta.icon} ${meta.label}（${entry.detail}） ／ 🌟 そうごう でも 1い!!`;
      }

      spawnStarBurst(W * 0.5, H * 0.34, place === 1 ? 38 : 24, ['#fde047', '#ff4d8d', '#38bdf8', '#ffffff', '#c084fc'], 1.35);
      A.playRankIn(place);

      // 登録フォームをふわっと有効化
      const formId = setTimeout(() => {
        elRankInFormArea.classList.remove('is-waiting');
      }, 280);
      rankInTimers.push(formId);
    }, duration);
    rankInTimers.push(revealId);
  }

  function syncIconPicker() {
    elIconPicker.querySelectorAll('.icon-opt').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.icon === selectedPlayerIcon);
    });
  }

  function savePendingRanking() {
    if (!pendingRankEntry) return;
    clearRankInTimers();

    const rawName = (elRankInNameInput.value || '').trim().slice(0, 10);
    const name = rawName || 'けんちゃん';
    const id = `r_${Date.now()}_${Math.floor(Math.random() * 10000)}`;

    const record = {
      id,
      name,
      icon: selectedPlayerIcon || '🌟',
      mode: pendingRankEntry.mode,
      detail: pendingRankEntry.detail,
      score: pendingRankEntry.score,
      rank: pendingRankEntry.rank,
      caught: pendingRankEntry.caught,
      maxCombo: pendingRankEntry.maxCombo,
      accuracy: pendingRankEntry.accuracy,
      cleared: pendingRankEntry.cleared,
      date: pendingRankEntry.date,
      ts: Date.now()
    };

    lastPlayer = { name: record.name, icon: record.icon };
    saveJson(STORAGE_PLAYER, lastPlayer);

    const list = rankings[record.mode] || [];
    list.push(record);
    list.sort((a, b) => (b.score - a.score) || (b.accuracy - a.accuracy) || ((b.ts || 0) - (a.ts || 0)));
    rankings[record.mode] = list.slice(0, RANKING_LIMIT);
    saveRankings();

    const finalPlace = rankings[record.mode].findIndex((e) => e.id === id) + 1;
    if (finalPlace > 0) {
      elResRankInPill.textContent = finalPlace === 1
        ? '👑 ランキング 第1い！'
        : `🏆 ランキング 第${finalPlace}い！`;
      elResRankInPill.classList.remove('hidden');
    }

    const modeToOpen = record.mode;
    pendingRankEntry = null;

    // 登録完了のキラキラ演出＆そのままランキング表へ！
    A.playRankSave();
    triggerFlash('flash-good');
    spawnConfettiRain(44);
    launchFirework(W * 0.25);
    launchFirework(W * 0.75);

    modRankIn.classList.add('hidden');
    openRanking('result', modeToOpen, id);
  }

  function skipPendingRanking() {
    clearRankInTimers();
    A.playUiClick();
    pendingRankEntry = null;
    celebrateFireworks = false;
    modRankIn.classList.add('hidden');
    if (state === 'result') {
      scrResult.classList.remove('hidden');
    }
  }

  function openRanking(from, initialTab = null, justAddedId = null) {
    A.unlock();
    if (!justAddedId) A.playUiClick();
    rankingReturnTo = from;
    highlightRankId = justAddedId;
    if (initialTab) rankingTab = initialTab;

    if (from === 'title') scrTitle.classList.add('hidden');
    if (from === 'result') scrResult.classList.add('hidden');
    resetClearConfirm();

    document.getElementById('ranking-tabs').querySelectorAll('.choice-chip').forEach((t) => {
      t.classList.toggle('active', t.dataset.rmode === rankingTab);
    });

    modRanking.classList.remove('hidden');
    renderRankingTable();

    if (justAddedId) {
      setTimeout(() => {
        const el = modRanking.querySelector('.is-just-added');
        if (el && typeof el.scrollIntoView === 'function') {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, 120);
    }
  }

  function closeRanking() {
    A.playUiClick();
    resetClearConfirm();
    celebrateFireworks = false;
    modRanking.classList.add('hidden');
    if (rankingReturnTo === 'result' && state === 'result') {
      scrResult.classList.remove('hidden');
    } else {
      scrTitle.classList.remove('hidden');
    }
  }

  function resetClearConfirm() {
    clearTimeout(clearConfirmTimer);
    clearConfirmTimer = null;
    btnRankingClear.classList.remove('is-confirm');
    btnRankingClear.textContent = '🗑️ リセット';
  }

  function renderRankingTable() {
    const entries = rankingTab === 'all' ? getAllRankingEntries() : (rankings[rankingTab] || []);

    if (entries.length === 0) {
      elRankingPodium.innerHTML = '';
      elRankingPodium.classList.add('hidden');
      const scopeName = rankingTab === 'all' ? 'まだ きろくが ないよ！' : `${MODE_META[rankingTab].icon} ${MODE_META[rankingTab].label}の きろくが まだ ないよ！`;
      elRankingList.innerHTML = `<div class="ranking-empty">🏆 ${scopeName}<br>プレイして 1いを めざそう！✨</div>`;
      return;
    }

    elRankingPodium.classList.remove('hidden');
    // 表彰台は左から 2位・1位・3位 の並び
    const podiumOrder = [
      { idx: 1, place: 2, medal: '🥈 2い' },
      { idx: 0, place: 1, medal: '🥇 1い' },
      { idx: 2, place: 3, medal: '🥉 3い' }
    ];

    elRankingPodium.innerHTML = podiumOrder.map(({ idx, place, medal }) => {
      const e = entries[idx];
      if (!e) {
        return `<div class="podium-slot place-${place} is-empty"><div>${medal}</div><div>---</div></div>`;
      }
      const isNew = e.id && e.id === highlightRankId;
      const mInfo = MODE_META[e.mode] || { icon: '', label: '' };
      const subLine = rankingTab === 'all'
        ? `${mInfo.icon}${mInfo.label}・${escapeHtml(e.detail || '')}`
        : `${escapeHtml(e.detail || '')}`;
      return `
        <div class="podium-slot place-${place}${isNew ? ' is-just-added' : ''}">
          ${place === 1 ? '<div class="podium-crown" aria-hidden="true">👑</div>' : ''}
          <div class="podium-medal">${medal}${isNew ? ' <span class="new-tag-badge">NEW!</span>' : ''}</div>
          <div class="podium-avatar">${escapeHtml(e.icon || '🌟')}</div>
          <div class="podium-name">${escapeHtml(e.name)}</div>
          <div class="podium-score">${e.score.toLocaleString()}</div>
          <div class="podium-meta">${subLine}<br>★${e.caught || 0} / ${e.maxCombo || 0}combo</div>
        </div>
      `;
    }).join('');

    const rest = entries.slice(3);
    if (rest.length === 0) {
      elRankingList.innerHTML = '';
      return;
    }

    elRankingList.innerHTML = rest.map((e, i) => {
      const place = i + 4;
      const isNew = e.id && e.id === highlightRankId;
      const mInfo = MODE_META[e.mode] || { icon: '', label: '' };
      const modePrefix = rankingTab === 'all' ? `${mInfo.icon}${mInfo.label} ` : '';
      const clearMark = e.cleared ? ' 🏁' : '';
      return `
        <div class="rank-row${isNew ? ' is-just-added' : ''}">
          <div class="rank-num-badge">${place}</div>
          <div class="rank-avatar">${escapeHtml(e.icon || '🌟')}</div>
          <div class="rank-main">
            <div class="rank-name-line">
              <span class="rank-name-text">${escapeHtml(e.name)}${clearMark}</span>
              ${isNew ? '<span class="new-tag-badge">NEW!</span>' : ''}
            </div>
            <div class="rank-detail-line">${modePrefix}${escapeHtml(e.detail || '')} ・ ★${e.caught || 0} ・ 最大${e.maxCombo || 0}連 ・ ${e.accuracy ?? 0}% ・ ${escapeHtml(e.date || '')}</div>
          </div>
          <div class="rank-score-col">
            <div class="rank-score-val">${e.score.toLocaleString()}</div>
            <span class="rank-grade-mini">${escapeHtml(e.rank || 'A')}</span>
          </div>
        </div>
      `;
    }).join('');
  }

  // ===== ヒット判定（手前優先＆親切サイズ） =====
  function findHitItem(clientX, clientY) {
    if (!session || state !== 'playing') return null;
    const base = getBaseCardSize();

    const sorted = [...session.items].sort((a, b) => a.z - b.z);
    for (const it of sorted) {
      if (it.resolved) continue;
      const p = project(LANE_OFFSETS[it.lane], it.z);
      if (it.kind === 'item') {
        const r = Math.max(36, base.w * 0.38 * p.scale + 12);
        const cx = p.x;
        const cy = p.y - base.h * p.scale * 0.52;
        if (Math.hypot(clientX - cx, clientY - cy) <= r) return it;
      } else {
        const cw = base.w * p.scale;
        const ch = base.h * p.scale;
        const depthH = Math.max(4, 12 * p.scale);
        const cx = p.x;
        const cy = p.y - ch * 0.5 - depthH * 0.5;
        const pad = 12;
        const halfW = Math.max(cw * 0.5 + pad, 34);
        const halfH = Math.max(ch * 0.5 + pad, 34);
        if (
          clientX >= cx - halfW &&
          clientX <= cx + halfW &&
          clientY >= cy - halfH &&
          clientY <= cy + halfH
        ) {
          return it;
        }
      }
    }
    return null;
  }

  // ポインターイベント（空いた場所の長押しで早送りダッシュ！）
  canvas.addEventListener('pointermove', (e) => {
    const rect = canvas.getBoundingClientRect();
    pointerX = e.clientX - rect.left;
    pointerY = e.clientY - rect.top;
    if (state === 'playing') {
      const hit = findHitItem(pointerX, pointerY);
      hoveredId = hit ? hit.id : null;
      canvas.style.cursor = hit ? 'pointer' : 'default';
    } else {
      hoveredId = null;
      canvas.style.cursor = 'default';
    }
  });

  canvas.addEventListener('pointerleave', () => {
    pointerX = -9999;
    pointerY = -9999;
    hoveredId = null;
    boostByHold = false;
    clearTimeout(canvasHoldTimer);
  });

  canvas.addEventListener('pointerdown', (e) => {
    A.unlock();
    if (state !== 'playing') return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const hit = findHitItem(x, y);
    if (hit) {
      handleCatchAttempt(hit);
    } else {
      spawnRing(x, y, 26, 'rgba(255,255,255,0.65)', 3, 0.25);
      clearTimeout(canvasHoldTimer);
      canvasHoldTimer = setTimeout(() => {
        if (state === 'playing') {
          boostByHold = true;
          btnBoost.classList.add('is-active');
        }
      }, 170);
    }
  });

  const endCanvasHold = () => {
    clearTimeout(canvasHoldTimer);
    if (boostByHold) {
      boostByHold = false;
      if (!isBoosting()) btnBoost.classList.remove('is-active');
    }
  };
  window.addEventListener('pointerup', endCanvasHold);
  window.addEventListener('pointercancel', endCanvasHold);
  window.addEventListener('blur', clearAllBoosts);

  // 右下早送りボタン
  btnBoost.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    A.unlock();
    if (state !== 'playing') return;
    boostByButton = true;
    btnBoost.classList.add('is-active');
  });
  const endBtnBoost = () => {
    boostByButton = false;
    if (!isBoosting()) btnBoost.classList.remove('is-active');
  };
  btnBoost.addEventListener('pointerup', endBtnBoost);
  btnBoost.addEventListener('pointerleave', endBtnBoost);
  btnBoost.addEventListener('pointercancel', endBtnBoost);

  btnScan.addEventListener('click', () => {
    A.unlock();
    triggerScan();
  });

  // キーボード操作
  window.addEventListener('keydown', (e) => {
    const isTyping = e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA');
    if (isTyping) {
      if (e.key === 'Enter' && !modRankIn.classList.contains('hidden') && !elRankInFormArea.classList.contains('is-waiting')) {
        e.preventDefault();
        savePendingRanking();
      }
      return;
    }

    const k = e.key.toLowerCase();
    if (k === 'shift' || k === 'arrowup') {
      if (state === 'playing') {
        e.preventDefault();
        boostByKey = true;
        btnBoost.classList.add('is-active');
      }
      return;
    }
    if (e.repeat) return;

    if (k === 'escape' || k === 'p') {
      if (!modRanking.classList.contains('hidden')) { closeRanking(); return; }
      if (!modDex.classList.contains('hidden')) { closeDex(); return; }
      if (!modHelp.classList.contains('hidden')) { closeHelp(); return; }
      if (state === 'playing') { pauseGame(); return; }
      if (state === 'paused') { resumeGame(); return; }
    }

    if (state !== 'playing' || !session) return;

    if (k === ' ' || k === 'h') {
      e.preventDefault();
      triggerScan();
      return;
    }

    let lane = -1;
    if (k === '1' || k === 'arrowleft' || k === 'a') lane = 0;
    else if (k === '2' || k === 'arrowdown' || k === 's') lane = 1;
    else if (k === '3' || k === 'arrowright' || k === 'd') lane = 2;

    if (lane !== -1) {
      e.preventDefault();
      const inLane = session.items.filter((it) => !it.resolved && it.lane === lane);
      if (inLane.length > 0) {
        inLane.sort((a, b) => b.z - a.z);
        handleCatchAttempt(inLane[0]);
      }
    }
  });

  window.addEventListener('keyup', (e) => {
    const k = e.key.toLowerCase();
    if (k === 'shift' || k === 'arrowup') {
      boostByKey = false;
      if (!isBoosting()) btnBoost.classList.remove('is-active');
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state === 'playing') {
      pauseGame();
    }
  });

  // ===== ずかん ＆ バッジモーダル =====
  function openDex(from) {
    A.unlock();
    A.playUiClick();
    dexReturnTo = from;
    if (from === 'title') scrTitle.classList.add('hidden');
    if (from === 'result') scrResult.classList.add('hidden');
    modDex.classList.remove('hidden');
    renderDexModal();
  }

  function closeDex() {
    A.playUiClick();
    modDex.classList.add('hidden');
    if (dexReturnTo === 'result' && state === 'result') {
      scrResult.classList.remove('hidden');
    } else {
      scrTitle.classList.remove('hidden');
    }
  }

  function renderDexModal() {
    elBadgeTabCount.textContent = `${unlockedBadges.size}/${BADGE_DEFS.length}`;
    viewDexPrimes.classList.toggle('hidden', dexView !== 'primes');
    viewDexBadges.classList.toggle('hidden', dexView !== 'badges');
    if (dexView === 'primes') renderDexPrimes();
    else renderBadges();
  }

  function renderDexPrimes() {
    const caughtTotal = primeDex.size;
    const allTotal = ALL_DEX_PRIMES.length;
    elDexSummary.textContent = `${caughtTotal} / ${allTotal} こ（${Math.round((caughtTotal / allTotal) * 100)}%）`;
    elDexProgressFill.style.width = `${(caughtTotal / allTotal) * 100}%`;

    const minV = dexRange === 100 ? 2 : dexRange === 300 ? 101 : 301;
    const maxV = dexRange;
    const list = ALL_DEX_PRIMES.filter((n) => n >= minV && n <= maxV);

    elDexGrid.innerHTML = '';
    list.forEach((n) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      const isCaught = primeDex.has(n);
      btn.className = 'dex-cell' + (isCaught ? ' caught' : '');
      btn.textContent = isCaught ? String(n) : '?';
      if (isCaught) {
        btn.addEventListener('click', () => {
          A.playCatch((ALL_DEX_PRIMES.indexOf(n) % 12) + 1, 'NICE', false);
          elDexGrid.querySelectorAll('.selected').forEach((el) => el.classList.remove('selected'));
          btn.classList.add('selected');
          showDexDetail(n);
        });
      }
      elDexGrid.appendChild(btn);
    });
  }

  function showDexDetail(n) {
    const order = ALL_DEX_PRIMES.indexOf(n) + 1;
    const tags = [];
    if (n === 2) tags.push('👑 ただひとつのぐうすう');
    if (M.isPrime(n - 2)) tags.push(`👯 ${n - 2}と ふたごそすう`);
    if (M.isPrime(n + 2)) tags.push(`👯 ${n + 2}と ふたごそすう`);
    if (M.isPalindromePrime(n)) tags.push('🪞 かいぶんそすう');
    if ([3, 7, 31, 127].includes(n)) tags.push('🌟 メルセンヌそすう');
    if ([3, 5, 17, 257].includes(n)) tags.push('💎 フェルマーそすう');

    const bin = n.toString(2);
    const extra = tags.length > 0 ? ` ／ ${tags.join(' ・ ')}` : '';
    elDexDetail.innerHTML = `<span><strong>${n}</strong>（${order}ばんめの そすう）${extra} <small style="color:#64748b">［2しんすう: ${bin}］</small></span>`;
  }

  function renderBadges() {
    elBadgeSummary.textContent = `${unlockedBadges.size} / ${BADGE_DEFS.length} こ`;
    elBadgeGrid.innerHTML = BADGE_DEFS.map((b) => {
      const ok = unlockedBadges.has(b.id);
      return `
        <div class="ach-card${ok ? ' unlocked' : ''}">
          <span class="ach-icon">${b.icon}</span>
          <div>
            <div class="ach-name">${ok ? b.name : '？？？'}</div>
            <div class="ach-desc">${b.desc}</div>
          </div>
        </div>
      `;
    }).join('');
  }

  function openHelp() {
    A.unlock();
    A.playUiClick();
    scrTitle.classList.add('hidden');
    modHelp.classList.remove('hidden');
  }

  function closeHelp() {
    A.playUiClick();
    modHelp.classList.add('hidden');
    scrTitle.classList.remove('hidden');
  }

  // ===== ボタンのイベント配線 =====
  document.querySelectorAll('.mode-card').forEach((btn) => {
    btn.addEventListener('click', () => {
      A.unlock();
      A.playUiClick();
      config.mode = btn.dataset.mode;
      document.querySelectorAll('.mode-card').forEach((b) => {
        const active = b.dataset.mode === config.mode;
        b.classList.toggle('active', active);
        b.setAttribute('aria-pressed', String(active));
      });
      optSequential.classList.toggle('hidden', config.mode !== 'sequential');
      optRandom.classList.toggle('hidden', config.mode !== 'random' && config.mode !== 'timeattack');
      optDojo.classList.toggle('hidden', config.mode !== 'dojo');
      updateTitleMeta();
    });
  });

  document.querySelectorAll('.chip-row[data-group]').forEach((row) => {
    const group = row.dataset.group;
    row.querySelectorAll('.choice-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        A.unlock();
        A.playUiClick();
        row.querySelectorAll('.choice-chip').forEach((c) => c.classList.remove('active'));
        chip.classList.add('active');
        if (group === 'seqGoal') config.seqGoal = Number(chip.dataset.value);
        if (group === 'randMax') config.randMax = Number(chip.dataset.value);
        if (group === 'dojoMax') config.dojoMax = Number(chip.dataset.value);
        if (group === 'speed') config.speed = chip.dataset.value;
        updateTitleMeta();
      });
    });
  });

  chkPractice.addEventListener('change', () => {
    A.unlock();
    A.playUiClick();
    config.practice = chkPractice.checked;
  });

  document.getElementById('dex-mode-tabs').querySelectorAll('.choice-chip').forEach((tab) => {
    tab.addEventListener('click', () => {
      A.playUiClick();
      document.getElementById('dex-mode-tabs').querySelectorAll('.choice-chip').forEach((t) => t.classList.remove('active'));
      tab.classList.add('active');
      dexView = tab.dataset.view;
      renderDexModal();
    });
  });

  document.getElementById('dex-tabs').querySelectorAll('.choice-chip').forEach((tab) => {
    tab.addEventListener('click', () => {
      A.playUiClick();
      document.getElementById('dex-tabs').querySelectorAll('.choice-chip').forEach((t) => t.classList.remove('active'));
      tab.classList.add('active');
      dexRange = Number(tab.dataset.range);
      elDexDetail.textContent = '光っている そすうを タップしてみてね！';
      renderDexPrimes();
    });
  });

  document.getElementById('btn-start').addEventListener('click', startGame);
  document.getElementById('btn-pause').addEventListener('click', pauseGame);
  document.getElementById('btn-resume').addEventListener('click', resumeGame);
  document.getElementById('btn-restart-pause').addEventListener('click', startGame);
  document.getElementById('btn-quit-pause').addEventListener('click', () => { A.playUiClick(); goToTitle(); });
  document.getElementById('btn-home').addEventListener('click', () => { A.playUiClick(); goToTitle(); });

  document.getElementById('btn-retry').addEventListener('click', startGame);
  document.getElementById('btn-result-home').addEventListener('click', () => { A.playUiClick(); goToTitle(); });
  document.getElementById('btn-result-dex').addEventListener('click', () => openDex('result'));
  document.getElementById('btn-result-ranking').addEventListener('click', () => openRanking('result', config.mode, highlightRankId));

  document.getElementById('btn-ranking').addEventListener('click', () => openRanking('title', 'all', null));
  document.getElementById('btn-close-ranking').addEventListener('click', closeRanking);
  document.getElementById('ranking-tabs').querySelectorAll('.choice-chip').forEach((tab) => {
    tab.addEventListener('click', () => {
      A.playUiClick();
      resetClearConfirm();
      document.getElementById('ranking-tabs').querySelectorAll('.choice-chip').forEach((t) => t.classList.remove('active'));
      tab.classList.add('active');
      rankingTab = tab.dataset.rmode;
      renderRankingTable();
    });
  });

  btnRankingClear.addEventListener('click', () => {
    A.playUiClick();
    if (!btnRankingClear.classList.contains('is-confirm')) {
      btnRankingClear.classList.add('is-confirm');
      btnRankingClear.textContent = rankingTab === 'all' ? '⚠️ ぜんぶ けす？' : '⚠️ この表を けす？';
      clearConfirmTimer = setTimeout(resetClearConfirm, 3600);
      return;
    }
    if (rankingTab === 'all') {
      rankings = { sequential: [], random: [], timeattack: [], dojo: [] };
    } else {
      rankings[rankingTab] = [];
    }
    highlightRankId = null;
    saveRankings();
    resetClearConfirm();
    renderRankingTable();
  });

  // ランクイン登録モーダル内の操作
  elIconPicker.querySelectorAll('.icon-opt').forEach((btn) => {
    btn.addEventListener('click', () => {
      A.playUiClick();
      selectedPlayerIcon = btn.dataset.icon;
      syncIconPicker();
    });
  });

  document.getElementById('quick-names').querySelectorAll('.quick-name-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      A.playUiClick();
      elRankInNameInput.value = chip.dataset.name;
    });
  });

  document.getElementById('btn-rankin-save').addEventListener('click', savePendingRanking);
  document.getElementById('btn-rankin-skip').addEventListener('click', skipPendingRanking);

  document.getElementById('btn-dex').addEventListener('click', () => openDex('title'));
  document.getElementById('btn-close-dex').addEventListener('click', closeDex);
  document.getElementById('btn-help').addEventListener('click', openHelp);
  document.getElementById('btn-close-help').addEventListener('click', closeHelp);
  document.getElementById('btn-help-ok').addEventListener('click', closeHelp);

  const onToggleSe = () => { A.unlock(); A.toggleSe(); syncAudioButtons(); };
  const onToggleBgm = () => { A.unlock(); A.toggleBgm(); syncAudioButtons(); };
  btnSeTitle.addEventListener('click', onToggleSe);
  btnSe.addEventListener('click', onToggleSe);
  btnBgmTitle.addEventListener('click', onToggleBgm);
  btnBgm.addEventListener('click', onToggleBgm);

  // ===== 更新ロジック =====
  function getCurrentSpeed() {
    const preset = SPEED_PRESETS[config.speed];
    const progress = session ? session.spawnedCount : 0;
    let zSpeed = Math.min(preset.zMax, preset.zBase + progress * preset.ramp);
    const ratio = (zSpeed - preset.zBase) / Math.max(0.001, preset.zMax - preset.zBase);
    let interval = preset.intervalBase - (preset.intervalBase - preset.intervalMin) * ratio;

    // タイムアタックは少しテンポアップして爽快に
    if (config.mode === 'timeattack') {
      zSpeed *= 1.1;
      interval *= 0.86;
    }

    // 早送り or スロー倍率
    let flowMul = 1.0;
    if (isBoosting()) {
      flowMul = 2.65;
    } else if (session && session.slowTimer > 0) {
      flowMul = 0.50;
    }
    return { zSpeed: zSpeed * flowMul, interval, flowMul };
  }

  function update(dt) {
    globalTime += dt;

    for (const c of clouds) {
      c.x += c.speed * dt;
      if (c.x > 1.2) c.x = -0.2;
    }

    if (session && session.slowTimer > 0) {
      for (const sf of snowFlakes) {
        sf.y += sf.speed * dt;
        sf.x += Math.sin(globalTime * 1.8 + sf.phase) * 0.015 * dt;
        if (sf.y > 1.05) { sf.y = -0.05; sf.x = Math.random(); }
      }
    }

    if (shakeMag > 0) shakeMag = Math.max(0, shakeMag - dt * 42);
    if (gatePulse.intensity > 0) gatePulse.intensity = Math.max(0, gatePulse.intensity - dt * 2.8);

    // スキャンレーザー波
    if (scanWave) {
      scanWave.z += dt * 2.6;
      if (scanWave.z > 1.08) scanWave = null;
    }

    if (state === 'playing' && session) {
      // スロータイマー減算
      if (session.slowTimer > 0) {
        session.slowTimer = Math.max(0, session.slowTimer - dt);
        elSlowTimerText.textContent = session.slowTimer.toFixed(1);
        if (session.slowTimer <= 0) {
          A.setSlow(false);
          elSlowBanner.classList.add('hidden');
        }
      }

      // タイムアタックタイマー
      if (config.mode === 'timeattack') {
        session.timeLeft = Math.max(0, session.timeLeft - dt);
        const ceilSec = Math.ceil(session.timeLeft);
        if (ceilSec <= 10 && ceilSec >= 1 && ceilSec < session.lastWarnSec) {
          session.lastWarnSec = ceilSec;
          A.playTimeWarn();
        }
        elHudProgress.textContent = `${session.timeLeft.toFixed(1)}s`;
        elHudProgressFill.style.width = `${Math.min(100, (session.timeLeft / TIME_ATTACK_SEC) * 100)}%`;
        elHudProgressChip.classList.toggle('is-urgent', session.timeLeft <= 10 && session.timeLeft > 0);
        if (session.timeLeft <= 0 && !session.ended) {
          finishGame(true, true);
          return;
        }
      }

      const { zSpeed, interval, flowMul } = getCurrentSpeed();
      roadScroll = (roadScroll + zSpeed * dt) % 1;

      if (!session.finishedSpawning) {
        session.spawnTimer -= dt * flowMul;
        if (session.spawnTimer <= 0) {
          spawnNumberItem();
          session.spawnTimer = interval;
        }
      }

      const reached = [];
      for (const it of session.items) {
        it.spawnAge += dt;
        it.z += zSpeed * dt;
        if (it.z >= 1.0 && !it.resolved) {
          reached.push(it);
        }
      }
      if (reached.length > 0) {
        for (const it of reached) {
          if (state !== 'playing') break;
          handleGateReached(it);
        }
        if (session) {
          session.items = session.items.filter((it) => !it.resolved);
          checkSequentialClear();
        }
      }

      if (session && session.isFever && Math.random() < dt * 10) {
        spawnConfettiRain(1);
      }
    } else if (state !== 'paused') {
      const demoSpeed = 0.14;
      roadScroll = (roadScroll + demoSpeed * dt) % 1;

      if (state === 'title') {
        demoSpawnTimer -= dt;
        if (demoSpawnTimer <= 0) {
          const lane = Math.floor(Math.random() * 3);
          const pal = CARD_PALETTES[demoNextNum % CARD_PALETTES.length];
          demoItems.push({
            kind: 'number',
            value: demoNextNum,
            variant: demoNextNum === 7 || demoNextNum === 23 ? 'gold' : (demoNextNum === 19 || demoNextNum === 57 ? 'challenge' : 'normal'),
            scanned: false,
            lane,
            z: 0,
            spawnAge: 0,
            palette: pal,
            wobblePhase: Math.random() * Math.PI * 2
          });
          demoNextNum = demoNextNum >= 31 ? 2 : demoNextNum + 1;
          demoSpawnTimer = 1.35;
        }
        for (const d of demoItems) {
          d.spawnAge += dt;
          d.z += demoSpeed * dt;
        }
        demoItems = demoItems.filter((d) => d.z < 1.02);
      } else {
        demoItems = [];
      }

      if (celebrateConfetti && Math.random() < dt * 22) {
        spawnConfettiRain(2);
      }
      if (celebrateFireworks) {
        fireworkSpawnTimer -= dt;
        if (fireworkSpawnTimer <= 0) {
          launchFirework();
          fireworkSpawnTimer = 0.72 + Math.random() * 0.65;
        }
      }
    }

    // 打ち上げ花火の更新
    for (const fw of fireworks) {
      fw.trail.push({ x: fw.x, y: fw.y });
      if (fw.trail.length > 8) fw.trail.shift();
      fw.x += fw.vx * dt;
      fw.y += fw.vy * dt;
      fw.vy += 120 * dt;
      if (fw.y <= fw.targetY || fw.vy >= -40) {
        fw.exploded = true;
        explodeFirework(fw);
      }
    }
    fireworks = fireworks.filter((fw) => !fw.exploded);

    for (const pt of particles) {
      pt.life += dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += pt.gravity * dt;
      pt.rot += pt.vrot * dt;
    }
    particles = particles.filter((pt) => pt.life < pt.maxLife);

    for (const r of rings) r.life += dt;
    rings = rings.filter((r) => r.life < r.maxLife);

    for (const b of beams) b.life += dt;
    beams = beams.filter((b) => b.life < b.maxLife);

    for (const sp of splitPieces) {
      sp.life += dt;
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.vy += 680 * dt;
      sp.rot += sp.vrot * dt;
    }
    splitPieces = splitPieces.filter((sp) => sp.life < sp.maxLife);

    for (const ep of escapedPrimes) {
      ep.life += dt;
      ep.x += ep.vx * dt;
      ep.y += ep.vy * dt;
      ep.vy -= 30 * dt;
    }
    escapedPrimes = escapedPrimes.filter((ep) => ep.life < ep.maxLife);

    for (const ft of floatTexts) {
      ft.life += dt;
      ft.y += ft.vy * dt;
      ft.vy *= Math.pow(0.28, dt);
    }
    floatTexts = floatTexts.filter((ft) => ft.life < ft.maxLife);

    if (milestoneBanner) {
      milestoneBanner.life += dt;
      if (milestoneBanner.life >= milestoneBanner.maxLife) milestoneBanner = null;
    }
  }

  // ===== 描画ユーティリティ =====
  function roundRectPath(x, y, w, h, r) {
    const rad = Math.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  function drawStar(x, y, spikes, outerR, innerR, rot) {
    ctx.beginPath();
    for (let i = 0; i < spikes * 2; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const a = rot + (i * Math.PI) / spikes - Math.PI / 2;
      const sx = x + Math.cos(a) * r;
      const sy = y + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.closePath();
  }

  function drawHeart(x, y, size, rot) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.beginPath();
    const s = size * 0.6;
    ctx.moveTo(0, s * 0.7);
    ctx.bezierCurveTo(-s * 1.4, -s * 0.2, -s * 0.9, -s * 1.3, 0, -s * 0.5);
    ctx.bezierCurveTo(s * 0.9, -s * 1.3, s * 1.4, -s * 0.2, 0, s * 0.7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawCloud(cx, cy, s) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(s, s);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.arc(-26, 6, 19, 0, Math.PI * 2);
    ctx.arc(28, 7, 21, 0, Math.PI * 2);
    ctx.arc(10, -10, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // ===== メイン描画 =====
  function draw() {
    ctx.save();
    if (shakeMag > 0.2) {
      ctx.translate(
        (Math.random() - 0.5) * 2 * shakeMag,
        (Math.random() - 0.5) * 1.4 * shakeMag
      );
    }

    const m = getRoadMetrics();
    const isFever = Boolean(session && session.isFever);
    const isSlow = Boolean(session && session.slowTimer > 0);
    const boosting = isBoosting();
    const theme = SKY_THEMES[(session ? session.themeIndex : 0) % SKY_THEMES.length];

    // 1. 空の背景
    const skyGrad = ctx.createLinearGradient(0, 0, 0, m.vpY + 80);
    if (isFever) {
      const hShift = (globalTime * 80) % 360;
      skyGrad.addColorStop(0, `hsl(${hShift}, 88%, 58%)`);
      skyGrad.addColorStop(0.55, `hsl(${(hShift + 55) % 360}, 92%, 72%)`);
      skyGrad.addColorStop(1, `hsl(${(hShift + 115) % 360}, 95%, 86%)`);
    } else if (isSlow) {
      skyGrad.addColorStop(0, '#0284c7');
      skyGrad.addColorStop(0.6, '#7dd3fc');
      skyGrad.addColorStop(1, '#e0f2fe');
    } else {
      skyGrad.addColorStop(0, theme.top);
      skyGrad.addColorStop(0.6, theme.mid);
      skyGrad.addColorStop(1, theme.low);
    }
    ctx.fillStyle = skyGrad;
    ctx.fillRect(-20, -20, W + 40, m.vpY + 120);

    // キラキラ星
    for (const st of bgStars) {
      const tw = 0.35 + 0.65 * Math.sin(globalTime * st.speed + st.phase);
      ctx.fillStyle = `rgba(255, 255, 255, ${isFever ? tw * 0.95 : tw * 0.58})`;
      drawStar(st.x * W, st.y * H, 4, st.r * (isFever ? 1.8 : 1.25), st.r * 0.45, globalTime * 0.4);
      ctx.fill();
    }

    // 虹のアーチ
    ctx.save();
    const rainbowCols = ['rgba(255,77,141,0.22)', 'rgba(255,159,67,0.22)', 'rgba(255,210,63,0.24)', 'rgba(34,197,94,0.22)', 'rgba(56,189,248,0.22)', 'rgba(168,85,247,0.22)'];
    const baseRad = Math.min(W, H) * 0.46;
    rainbowCols.forEach((col, i) => {
      ctx.beginPath();
      ctx.arc(m.vpX, m.vpY + 34, baseRad - i * 11, Math.PI, 0, false);
      ctx.strokeStyle = isFever ? col.replace('0.22', '0.45').replace('0.24', '0.48') : col;
      ctx.lineWidth = 11;
      ctx.stroke();
    });
    ctx.restore();

    for (const c of clouds) {
      drawCloud(c.x * W, c.y * H, c.scale * (W < 600 ? 0.72 : 1));
    }

    // 2. 地面
    const groundGrad = ctx.createLinearGradient(0, m.vpY, 0, H);
    if (isFever) {
      groundGrad.addColorStop(0, '#a7f3d0');
      groundGrad.addColorStop(0.5, '#38bdf8');
      groundGrad.addColorStop(1, '#818cf8');
    } else if (isSlow) {
      groundGrad.addColorStop(0, '#bae6fd');
      groundGrad.addColorStop(1, '#0ea5e9');
    } else {
      groundGrad.addColorStop(0, theme.hill1);
      groundGrad.addColorStop(1, theme.hill2);
    }
    ctx.fillStyle = groundGrad;
    ctx.fillRect(-20, m.vpY, W + 40, H - m.vpY + 40);

    ctx.fillStyle = isFever ? 'rgba(255,255,255,0.28)' : isSlow ? '#e0f2fe' : theme.hill1;
    ctx.beginPath();
    ctx.ellipse(W * 0.14, m.vpY + 12, W * 0.30, 52, 0, Math.PI, 0);
    ctx.ellipse(W * 0.86, m.vpY + 14, W * 0.32, 58, 0, Math.PI, 0);
    ctx.fill();

    // 地面のシームレス遠近ストライプ
    const stripeCount = 10;
    const gStep = 1 / stripeCount;
    const gOff = roadScroll % gStep;
    for (let i = -2; i <= stripeCount; i++) {
      const z0 = Math.max(-0.08, i * gStep + gOff);
      const z1 = Math.min(1.0, i * gStep + gOff + gStep * 0.5);
      if (z1 <= z0) continue;
      const p0 = project(0, z0);
      const p1 = project(0, z1);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.085)';
      ctx.fillRect(-20, p1.y, W + 40, p0.y - p1.y);
    }

    // 3. 3D ナンバーロード
    drawRoad(m, theme, isFever, isSlow, boosting);

    // 4. サイドのキャンディポール
    drawSidePoles(isFever, isSlow);

    // 5. 奥のワープゲート
    drawFarGate(m, isFever);

    // 6. 数字カード ＆ アイテムオーブ（奥 → 手前）
    const activeItems = state === 'title' ? demoItems : (session ? session.items : []);
    const sortedForDraw = [...activeItems].sort((a, b) => b.z - a.z);
    for (const it of sortedForDraw) {
      if (it.kind === 'item') drawItemOrb(it);
      else drawNumberCard(it, state === 'title');
    }

    // 7. スキャンレーザー波
    if (scanWave) drawScanWave(scanWave.z);

    // 8. 各種エフェクト
    drawBeams();
    drawSplitPieces();
    drawEscapedPrimes();
    drawFireworks();
    drawRings();
    drawParticles();

    // 9. 早送り / FEVER のスピードライン（集中線）
    if (boosting || isFever) {
      drawSpeedLines(m, boosting);
    }

    // 10. スロー中のクリスタル雪結晶＆青い周辺光
    if (isSlow) {
      drawSlowOverlay();
    }

    // 11. フローティングテキスト＆マイルストーンバナー
    drawFloatTexts();
    if (milestoneBanner) drawMilestoneBanner(milestoneBanner);

    ctx.restore();
  }

  function drawRoad(m, theme, isFever, isSlow, boosting) {
    const pNearL = project(-1.08, -0.08);
    const pNearR = project(1.08, -0.08);
    const pFarL = project(-1.08, 1.0);
    const pFarR = project(1.08, 1.0);

    ctx.beginPath();
    ctx.moveTo(pNearL.x, pNearL.y);
    ctx.lineTo(pFarL.x, pFarL.y);
    ctx.lineTo(pFarR.x, pFarR.y);
    ctx.lineTo(pNearR.x, pNearR.y);
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.fill();

    const rNearL = project(-1, -0.08);
    const rNearR = project(1, -0.08);
    const rFarL = project(-1, 1.0);
    const rFarR = project(1, 1.0);

    const roadGrad = ctx.createLinearGradient(0, m.nearY, 0, m.vpY);
    if (isFever) {
      roadGrad.addColorStop(0, '#311b6e');
      roadGrad.addColorStop(0.5, '#581c87');
      roadGrad.addColorStop(1, '#be185d');
    } else if (isSlow) {
      roadGrad.addColorStop(0, '#0c4a6e');
      roadGrad.addColorStop(1, '#0369a1');
    } else {
      roadGrad.addColorStop(0, theme.roadA);
      roadGrad.addColorStop(1, theme.roadB);
    }

    ctx.beginPath();
    ctx.moveTo(rNearL.x, rNearL.y);
    ctx.lineTo(rFarL.x, rFarL.y);
    ctx.lineTo(rFarR.x, rFarR.y);
    ctx.lineTo(rNearR.x, rNearR.y);
    ctx.closePath();
    ctx.fillStyle = roadGrad;
    ctx.fill();

    ctx.save();
    ctx.clip();

    // シームレスなベルト帯
    const bands = 10;
    const stepZ = 1 / bands;
    const bandOffset = roadScroll % stepZ;
    for (let i = -2; i <= bands; i++) {
      const z0 = Math.max(-0.08, i * stepZ + bandOffset);
      const z1 = Math.min(1.0, i * stepZ + bandOffset + stepZ * 0.5);
      if (z1 <= z0) continue;
      const aL = project(-1, z0);
      const aR = project(1, z0);
      const bL = project(-1, z1);
      const bR = project(1, z1);
      ctx.fillStyle = isFever ? 'rgba(255,255,255,0.13)' : boosting ? 'rgba(253,224,71,0.14)' : 'rgba(255,255,255,0.065)';
      ctx.beginPath();
      ctx.moveTo(aL.x, aL.y);
      ctx.lineTo(bL.x, bL.y);
      ctx.lineTo(bR.x, bR.y);
      ctx.lineTo(aR.x, aR.y);
      ctx.closePath();
      ctx.fill();
    }

    // 3レーン区切り
    [-0.31, 0.31].forEach((off) => {
      const pn = project(off, -0.05);
      const pf = project(off, 1.0);
      ctx.beginPath();
      ctx.moveTo(pn.x, pn.y);
      ctx.lineTo(pf.x, pf.y);
      ctx.strokeStyle = isFever ? 'rgba(255,232,102,0.48)' : 'rgba(125,211,252,0.35)';
      ctx.lineWidth = 3;
      ctx.stroke();
    });

    // 奥向きの光るシェブロン矢印 (^)
    const chevCount = 7;
    for (let i = 0; i < chevCount; i++) {
      const z = (i / chevCount + roadScroll) % 1;
      const alpha = Math.sin(z * Math.PI) * (boosting ? 0.72 : isFever ? 0.55 : 0.34);
      if (alpha <= 0.02) continue;
      const zTip = Math.min(1.0, z + 0.044);
      for (const laneOff of LANE_OFFSETS) {
        const pL = project(laneOff - 0.17, z);
        const pR = project(laneOff + 0.17, z);
        const pTip = project(laneOff, zTip);

        ctx.beginPath();
        ctx.moveTo(pL.x, pL.y);
        ctx.lineTo(pTip.x, pTip.y);
        ctx.lineTo(pR.x, pR.y);
        ctx.strokeStyle = boosting
          ? `rgba(253, 224, 71, ${alpha})`
          : isFever
            ? `hsla(${(globalTime * 160 + z * 240) % 360}, 95%, 72%, ${alpha})`
            : isSlow
              ? `rgba(186, 230, 253, ${alpha})`
              : `rgba(125, 211, 252, ${alpha})`;
        ctx.lineWidth = Math.max(2, 5.5 * pL.scale);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.stroke();
      }
    }

    // 手前 PERFECT ライン
    const pPerfL = project(-1, 0.36);
    const pPerfR = project(1, 0.36);
    ctx.beginPath();
    ctx.moveTo(pPerfL.x, pPerfL.y);
    ctx.lineTo(pPerfR.x, pPerfR.y);
    ctx.setLineDash([10, 8]);
    ctx.strokeStyle = 'rgba(255, 210, 63, 0.32)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.restore();

    // ネオンエッジライン
    [[-1.02, '#ff5c93'], [1.02, '#38bdf8']].forEach(([off, col]) => {
      const pn = project(off, -0.08);
      const pf = project(off, 1.0);
      ctx.beginPath();
      ctx.moveTo(pn.x, pn.y);
      ctx.lineTo(pf.x, pf.y);
      ctx.strokeStyle = boosting ? '#fde047' : isFever ? `hsl(${(globalTime * 180) % 360}, 95%, 65%)` : col;
      ctx.lineWidth = 4;
      ctx.stroke();
    });
  }

  function drawSidePoles(isFever, isSlow) {
    const poleCount = 6;
    const list = [];
    for (let i = 0; i < poleCount; i++) {
      list.push({ z: (i / poleCount + roadScroll) % 1, id: i });
    }
    list.sort((a, b) => b.z - a.z);
    const colors = ['#ff5c93', '#ffd23f', '#38bdf8', '#22c55e', '#a855f7', '#fb923c'];

    list.forEach(({ z, id }) => {
      for (const side of [-1, 1]) {
        const p = project(side * 1.18, z);
        const poleH = 62 * p.scale;
        const poleW = Math.max(2.5, 7 * p.scale);
        const bulbR = Math.max(3.5, 11 * p.scale);

        ctx.fillStyle = 'rgba(0,0,0,0.14)';
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, bulbR * 1.1, bulbR * 0.35, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(p.x - poleW * 0.5, p.y - poleH, poleW, poleH);

        const c = isFever
          ? `hsl(${(globalTime * 220 + z * 300) % 360}, 95%, 65%)`
          : isSlow
            ? '#7dd3fc'
            : colors[(id + (side > 0 ? 3 : 0)) % colors.length];
        ctx.fillStyle = c;
        ctx.beginPath();
        ctx.arc(p.x, p.y - poleH, bulbR, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = 'rgba(255,255,255,0.65)';
        ctx.beginPath();
        ctx.arc(p.x - bulbR * 0.3, p.y - poleH - bulbR * 0.3, bulbR * 0.32, 0, Math.PI * 2);
        ctx.fill();
      }
    });
  }

  function drawFarGate(m, isFever) {
    const pL = project(-1.05, 1.0);
    const pR = project(1.05, 1.0);
    const gateW = pR.x - pL.x;
    const gateH = Math.max(44, gateW * 0.42);
    const cx = m.vpX;
    const baseY = m.vpY;

    ctx.save();
    const portalGrad = ctx.createRadialGradient(cx, baseY - gateH * 0.35, 4, cx, baseY - gateH * 0.35, gateW * 0.55);
    if (gatePulse.intensity > 0.05) {
      portalGrad.addColorStop(0, '#ffffff');
      portalGrad.addColorStop(0.5, gatePulse.color);
      portalGrad.addColorStop(1, 'rgba(255,255,255,0)');
    } else if (isFever) {
      portalGrad.addColorStop(0, 'rgba(255,255,255,0.92)');
      portalGrad.addColorStop(0.5, `hsla(${(globalTime * 150) % 360}, 95%, 68%, 0.6)`);
      portalGrad.addColorStop(1, 'rgba(255,255,255,0)');
    } else {
      portalGrad.addColorStop(0, 'rgba(224,242,254,0.88)');
      portalGrad.addColorStop(0.55, 'rgba(56,189,248,0.38)');
      portalGrad.addColorStop(1, 'rgba(56,189,248,0)');
    }

    ctx.fillStyle = portalGrad;
    ctx.beginPath();
    ctx.ellipse(cx, baseY, gateW * 0.5, gateH, 0, Math.PI, 0);
    ctx.closePath();
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.ellipse(cx, baseY, gateW * 0.48, gateH * 0.96, 0, Math.PI, 0);
    ctx.clip();
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([7, 7]);
    ctx.lineDashOffset = -globalTime * 35;
    ctx.beginPath();
    ctx.ellipse(cx, baseY, gateW * 0.32, gateH * 0.65, 0, Math.PI, 0);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    const archStroke = gatePulse.intensity > 0.1
      ? gatePulse.color
      : (isFever ? `hsl(${(globalTime * 180) % 360}, 92%, 62%)` : '#ffffff');
    ctx.beginPath();
    ctx.ellipse(cx, baseY, gateW * 0.52, gateH, 0, Math.PI, 0);
    ctx.strokeStyle = '#2b1e54';
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(cx, baseY, gateW * 0.52, gateH, 0, Math.PI, 0);
    ctx.strokeStyle = archStroke;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.stroke();

    const tagW = Math.max(90, Math.min(132, gateW * 0.72));
    const tagH = 22;
    const tagY = baseY - gateH - tagH * 0.78;
    roundRectPath(cx - tagW * 0.5, tagY, tagW, tagH, 999);
    ctx.fillStyle = gatePulse.intensity > 0.15 ? gatePulse.color : '#10b981';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = `900 ${Math.round(tagH * 0.5)}px "M PLUS Rounded 1c", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('ごうせいすう OK', cx, tagY + tagH * 0.53);

    ctx.restore();
  }

  function drawItemOrb(orb) {
    const p = project(LANE_OFFSETS[orb.lane], orb.z);
    const base = getBaseCardSize();
    const def = ITEM_DEFS[orb.itemType];

    const u = Math.min(1, orb.spawnAge / 0.28);
    const popScale = u < 1 ? 0.2 + 0.8 * (1 + Math.sin(u * Math.PI * 1.35) * (1 - u) * 0.55) : 1;
    const isHover = orb.id === hoveredId;
    const s = p.scale * popScale * (isHover ? 1.14 : 1.0);
    const r = Math.max(12, base.w * 0.34 * s);
    const bob = Math.sin(globalTime * 6.5 + orb.wobblePhase) * 6 * p.scale;

    const cx = p.x;
    const cy = p.y - base.h * p.scale * 0.52 + bob;

    ctx.save();
    if (orb.z > 0.88) {
      ctx.globalAlpha = Math.max(0.2, 1 - (orb.z - 0.88) / 0.12);
    }

    // 地面の影
    ctx.fillStyle = 'rgba(18, 12, 48, 0.26)';
    ctx.beginPath();
    ctx.ellipse(cx, p.y + 2 * s, r * 0.9, Math.max(3, r * 0.26), 0, 0, Math.PI * 2);
    ctx.fill();

    // 回転する光輪
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(globalTime * 2.5);
    ctx.strokeStyle = def.bg2;
    ctx.lineWidth = Math.max(2, 3.5 * s);
    ctx.setLineDash([6 * s, 5 * s]);
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.24, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // オーブ本体
    const g = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.1, cx, cy, r);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.45, def.bg1);
    g.addColorStop(1, def.bg2);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = Math.max(2, 4 * s);
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();

    // 絵文字
    ctx.font = `${Math.max(13, Math.round(r * 1.08))}px "Segoe UI Emoji", "Apple Color Emoji", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(def.emoji, cx, cy + 1);

    // ミニラベル
    if (s > 0.38) {
      const lw = Math.max(46, r * 2.15);
      const lh = Math.max(13, 18 * s);
      roundRectPath(cx - lw * 0.5, cy + r * 0.72, lw, lh, 999);
      ctx.fillStyle = def.ring;
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = `900 ${Math.max(9, Math.round(lh * 0.62))}px "M PLUS Rounded 1c", sans-serif`;
      ctx.fillText(def.label, cx, cy + r * 0.72 + lh * 0.54);
    }

    ctx.restore();
  }

  function drawNumberCard(item, isDemo) {
    const p = project(LANE_OFFSETS[item.lane], item.z);
    const base = getBaseCardSize();

    const u = Math.min(1, item.spawnAge / 0.28);
    const popScale = u < 1 ? 0.2 + 0.8 * (1 + Math.sin(u * Math.PI * 1.35) * (1 - u) * 0.55) : 1;

    let gateAlpha = isDemo ? 0.58 : 1;
    let suckScale = 1;
    if (item.z > 0.90) {
      const g = (item.z - 0.90) / 0.10;
      suckScale = 1 - g * 0.18;
      gateAlpha *= Math.max(0.25, 1 - g * 0.65);
    }

    const isHover = !isDemo && item.id === hoveredId;
    const hoverScale = isHover ? 1.09 : 1.0;
    const isGold = item.variant === 'gold';
    const isChallenge = item.variant === 'challenge';

    const bob = Math.sin(globalTime * 5.2 + item.wobblePhase) * 3.5 * p.scale;

    const s = p.scale * popScale * suckScale * hoverScale;
    const cw = base.w * s;
    const ch = base.h * s;
    const depthH = Math.max(4, 12 * s);
    const radius = Math.max(8, 22 * s);

    const cx = p.x;
    const groundY = p.y;
    const topY = groundY - ch - depthH * 0.5 + bob;

    ctx.save();
    ctx.globalAlpha = gateAlpha;

    // 1. 接地シャドウ
    ctx.fillStyle = 'rgba(18, 12, 48, 0.34)';
    ctx.beginPath();
    ctx.ellipse(cx, groundY + 2 * s, cw * 0.48, Math.max(4, 12 * s), 0, 0, Math.PI * 2);
    ctx.fill();

    // 2. 特殊カードのオーラ（ネタバレなし！）
    if (isGold) {
      const pulse = 1 + Math.sin(globalTime * 8) * 0.06;
      const g = ctx.createRadialGradient(cx, topY + ch * 0.5, cw * 0.2, cx, topY + ch * 0.5, cw * 0.82 * pulse);
      g.addColorStop(0, 'rgba(254, 240, 138, 0.65)');
      g.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, topY + ch * 0.5, cw * 0.82 * pulse, 0, Math.PI * 2);
      ctx.fill();
    } else if (isChallenge) {
      const pulse = 1 + Math.sin(globalTime * 10) * 0.08;
      const g = ctx.createRadialGradient(cx, topY + ch * 0.5, cw * 0.2, cx, topY + ch * 0.5, cw * 0.85 * pulse);
      g.addColorStop(0, 'rgba(217, 70, 239, 0.62)');
      g.addColorStop(1, 'rgba(109, 40, 217, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, topY + ch * 0.5, cw * 0.85 * pulse, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. ホバー時の回転ターゲットリング
    if (isHover) {
      ctx.save();
      ctx.translate(cx, topY + ch * 0.5);
      ctx.rotate(globalTime * 2.8);
      ctx.strokeStyle = '#ffd23f';
      ctx.lineWidth = 4;
      ctx.setLineDash([10, 7]);
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(cw, ch) * 0.64, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // フレーム色（ゴールド / CHANCE / 通常6色）
    const frameDark = isGold ? '#92400e' : isChallenge ? '#4c1d95' : item.palette.dark;
    const frameLight = isGold ? '#fef9c3' : isChallenge ? '#fae8ff' : item.palette.light;

    // 4. 3D 厚み
    roundRectPath(cx - cw * 0.5, topY + depthH, cw, ch, radius);
    ctx.fillStyle = frameDark;
    ctx.fill();

    // 5. 外側フレーム
    roundRectPath(cx - cw * 0.5, topY, cw, ch, radius);
    if (isGold) {
      const gg = ctx.createLinearGradient(cx - cw * 0.5, topY, cx + cw * 0.5, topY + ch);
      gg.addColorStop(0, '#fef08a');
      gg.addColorStop(0.5, '#f59e0b');
      gg.addColorStop(1, '#fde047');
      ctx.fillStyle = gg;
    } else if (isChallenge) {
      const cg = ctx.createLinearGradient(cx - cw * 0.5, topY, cx + cw * 0.5, topY + ch);
      cg.addColorStop(0, '#a855f7');
      cg.addColorStop(0.5, '#ec4899');
      cg.addColorStop(1, '#6366f1');
      ctx.fillStyle = cg;
    } else {
      ctx.fillStyle = item.palette.main;
    }
    ctx.fill();
    ctx.lineWidth = Math.max(2, (isGold || isChallenge ? 4.8 : 4) * s);
    ctx.strokeStyle = isHover || isGold ? '#fffbeb' : '#ffffff';
    ctx.stroke();

    // 6. 内側フェイス（真っ白ベースで数字くっきり！）
    const inset = Math.max(4, 9.5 * s);
    roundRectPath(
      cx - cw * 0.5 + inset,
      topY + inset,
      cw - inset * 2,
      ch - inset * 2,
      Math.max(5, radius - inset * 0.7)
    );
    const faceGrad = ctx.createLinearGradient(0, topY + inset, 0, topY + ch - inset);
    faceGrad.addColorStop(0, '#ffffff');
    faceGrad.addColorStop(1, frameLight);
    ctx.fillStyle = faceGrad;
    ctx.fill();

    // 7. 光沢ハイライト
    roundRectPath(
      cx - cw * 0.38,
      topY + inset * 1.15,
      cw * 0.76,
      Math.max(3, (ch - inset * 2) * 0.24),
      999
    );
    ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
    ctx.fill();

    // ゴールドカードの周囲を回る小さなキラキラ星
    if (isGold && s > 0.35) {
      for (let i = 0; i < 2; i++) {
        const a = globalTime * 3.2 + i * Math.PI;
        const sx = cx + Math.cos(a) * cw * 0.52;
        const sy = topY + ch * 0.5 + Math.sin(a) * ch * 0.46;
        ctx.fillStyle = '#fef08a';
        drawStar(sx, sy, 4, 8 * s, 3 * s, globalTime * 2);
        ctx.fill();
      }
    }

    // 8. 数字テキスト
    const str = String(item.value);
    const len = str.length;
    const sizeFactor = len === 1 ? 0.60 : len === 2 ? 0.54 : len === 3 ? 0.42 : 0.34;
    const fontSize = Math.max(12, Math.round(ch * sizeFactor));

    ctx.font = `900 ${fontSize}px "M PLUS Rounded 1c", "Hiragino Maru Gothic ProN", "Yu Gothic UI", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const textY = topY + ch * 0.53;
    ctx.fillStyle = 'rgba(43, 30, 84, 0.14)';
    ctx.fillText(str, cx, textY + Math.max(1, 2.5 * s));
    ctx.fillStyle = isChallenge ? '#3b0764' : isGold ? '#78350f' : '#24174c';
    ctx.fillText(str, cx, textY);

    // 9. 上部ミニタグ（スキャン済みヒント > CHANCE > GOLD）
    if (!isDemo && item.scanned) {
      const hintLabel = item.isPrime ? '★ そすう!' : `÷${M.smallestFactor(item.value)}`;
      const pillBg = item.isPrime ? '#ff4d8d' : '#10b981';
      drawCardTopPill(cx, topY, s, hintLabel, pillBg);
    } else if (isChallenge && s > 0.32) {
      drawCardTopPill(cx, topY, s, '⚠️ CHANCE', '#7c3aed');
    } else if (isGold && s > 0.32) {
      drawCardTopPill(cx, topY, s, '✨ ×3 GOLD', '#d97706');
    }

    ctx.restore();
  }

  function drawCardTopPill(cx, topY, s, text, bg) {
    const fz = Math.max(9.5, Math.round(13.5 * s));
    ctx.font = `900 ${fz}px "M PLUS Rounded 1c", sans-serif`;
    const pw = Math.max(46, ctx.measureText(text).width + 14 * Math.max(0.65, s));
    const ph = Math.max(16, 22 * s);
    const py = topY - ph * 0.68;

    roundRectPath(cx - pw * 0.5, py, pw, ph, 999);
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.lineWidth = Math.max(1.5, 2.4 * s);
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, cx, py + ph * 0.54);
  }

  function drawScanWave(z) {
    const pL = project(-1.12, Math.min(1, z));
    const pR = project(1.12, Math.min(1, z));
    const pBackL = project(-1.12, Math.max(-0.08, z - 0.14));
    const pBackR = project(1.12, Math.max(-0.08, z - 0.14));

    ctx.save();
    const grad = ctx.createLinearGradient(0, pL.y, 0, pBackL.y);
    grad.addColorStop(0, 'rgba(34, 211, 238, 0.78)');
    grad.addColorStop(1, 'rgba(34, 211, 238, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(pL.x, pL.y);
    ctx.lineTo(pR.x, pR.y);
    ctx.lineTo(pBackR.x, pBackR.y);
    ctx.lineTo(pBackL.x, pBackL.y);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(pL.x, pL.y);
    ctx.lineTo(pR.x, pR.y);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6 * pL.scale;
    ctx.stroke();
    ctx.restore();
  }

  function drawSpeedLines(m, boosting) {
    ctx.save();
    const count = boosting ? 20 : 12;
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + Math.floor(globalTime * 18) * 0.13;
      const dist0 = Math.min(W, H) * (boosting ? 0.34 : 0.42);
      const dist1 = Math.max(W, H) * 0.78;
      const x0 = m.vpX + Math.cos(ang) * dist0;
      const y0 = m.vpY + Math.sin(ang) * dist0;
      const x1 = m.vpX + Math.cos(ang) * dist1;
      const y1 = m.vpY + Math.sin(ang) * dist1;

      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.strokeStyle = boosting
        ? 'rgba(255, 248, 180, 0.28)'
        : `hsla(${(globalTime * 180 + i * 32) % 360}, 95%, 80%, 0.16)`;
      ctx.lineWidth = boosting ? 3 : 2;
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawSlowOverlay() {
    ctx.save();
    const vig = ctx.createRadialGradient(W * 0.5, H * 0.5, Math.min(W, H) * 0.3, W * 0.5, H * 0.5, Math.max(W, H) * 0.72);
    vig.addColorStop(0, 'rgba(186,230,253,0)');
    vig.addColorStop(1, 'rgba(56,189,248,0.28)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    for (const sf of snowFlakes) {
      drawStar(sf.x * W, sf.y * H, 6, sf.r, sf.r * 0.35, globalTime * 0.9 + sf.phase);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawBeams() {
    for (const b of beams) {
      const t = b.life / b.maxLife;
      ctx.save();
      ctx.globalAlpha = 1 - t;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      if (b.isElectric) {
        // マグネット用のジグザグ稲妻ビーム！
        const segs = 6;
        const buildPath = () => {
          ctx.beginPath();
          ctx.moveTo(b.sx, b.sy);
          for (let i = 1; i < segs; i++) {
            const f = i / segs;
            const jx = (Math.random() - 0.5) * 26;
            const jy = (Math.random() - 0.5) * 26;
            ctx.lineTo(b.sx + (b.tx - b.sx) * f + jx, b.sy + (b.ty - b.sy) * f + jy);
          }
          ctx.lineTo(b.tx, b.ty);
        };
        buildPath();
        ctx.strokeStyle = '#c084fc';
        ctx.lineWidth = 14 * (1 - t * 0.4);
        ctx.stroke();
        buildPath();
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 5 * (1 - t * 0.4);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo(b.sx, b.sy);
        ctx.lineTo(b.tx, b.ty);
        ctx.strokeStyle = b.color;
        ctx.lineWidth = (b.isSpecial ? 22 : 14) * (1 - t * 0.5);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(b.sx, b.sy);
        ctx.lineTo(b.tx, b.ty);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = (b.isSpecial ? 9 : 6) * (1 - t * 0.5);
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.arc(b.tx, b.ty, 20 + t * 28, 0, Math.PI * 2);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawSplitPieces() {
    for (const sp of splitPieces) {
      const t = sp.life / sp.maxLife;
      const alpha = t < 0.7 ? 1 : Math.max(0, 1 - (t - 0.7) / 0.3);
      const sz = 44 * sp.scale;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(sp.x, sp.y);
      ctx.rotate(sp.rot);

      roundRectPath(-sz * 0.55, -sz * 0.45, sz * 1.1, sz * 0.9, 12 * sp.scale);
      ctx.fillStyle = '#fff1f2';
      ctx.fill();
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = '#f43f5e';
      ctx.stroke();

      ctx.fillStyle = '#9f1239';
      ctx.font = `900 ${Math.max(13, Math.round(sz * 0.48))}px "M PLUS Rounded 1c", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(sp.text, 0, 1);

      ctx.restore();
    }
  }

  function drawEscapedPrimes() {
    for (const ep of escapedPrimes) {
      const t = ep.life / ep.maxLife;
      const flap = Math.sin(globalTime * 28) * 0.55;

      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - t);
      ctx.translate(ep.x, ep.y);

      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(side * 18, -2);
        ctx.rotate(side * flap);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(side * 10, 0, 12, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.fillStyle = ep.color;
      ctx.beginPath();
      ctx.arc(0, 0, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = '900 15px "M PLUS Rounded 1c", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(ep.n), 0, 1);

      ctx.restore();
    }
  }

  function drawFireworks() {
    for (const fw of fireworks) {
      ctx.save();
      for (let i = 0; i < fw.trail.length; i++) {
        const pt = fw.trail[i];
        const f = (i + 1) / fw.trail.length;
        ctx.fillStyle = fw.color;
        ctx.globalAlpha = f * 0.7;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 2 + f * 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(fw.x, fw.y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawRings() {
    for (const r of rings) {
      const t = r.life / r.maxLife;
      const ease = 1 - Math.pow(1 - t, 3);
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - t);
      ctx.beginPath();
      ctx.arc(r.x, r.y, Math.max(2, r.maxR * ease), 0, Math.PI * 2);
      ctx.strokeStyle = r.color;
      ctx.lineWidth = Math.max(1, r.width * (1 - t * 0.75));
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawParticles() {
    for (const pt of particles) {
      const t = pt.life / pt.maxLife;
      const alpha = t < 0.65 ? 1 : Math.max(0, 1 - (t - 0.65) / 0.35);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;

      if (pt.shape === 'star') {
        drawStar(pt.x, pt.y, 5, pt.size, pt.size * 0.46, pt.rot);
        ctx.fill();
      } else if (pt.shape === 'heart') {
        drawHeart(pt.x, pt.y, pt.size, pt.rot);
      } else if (pt.shape === 'confetti') {
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.rot);
        const wobble = Math.cos(pt.life * 12 + pt.rot);
        ctx.fillRect(-pt.size * 0.55, -pt.size * 0.3 * wobble, pt.size * 1.1, Math.max(2, pt.size * 0.6 * Math.abs(wobble)));
      } else {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size * 0.55, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawFloatTexts() {
    for (const ft of floatTexts) {
      const t = ft.life / ft.maxLife;
      const pop = t < 0.14 ? 0.65 + (t / 0.14) * 0.48 : t < 0.25 ? 1.13 - ((t - 0.14) / 0.11) * 0.13 : 1;
      const alpha = t < 0.68 ? 1 : Math.max(0, 1 - (t - 0.68) / 0.32);
      const x = Math.max(100, Math.min(W - 100, ft.x));

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(x, ft.y);
      ctx.scale(pop, pop);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      ctx.font = `900 ${ft.size}px "M PLUS Rounded 1c", sans-serif`;
      ctx.lineJoin = 'round';
      ctx.lineWidth = Math.max(4, ft.size * 0.26);
      ctx.strokeStyle = ft.stroke;
      ctx.strokeText(ft.text, 0, 0);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, 0, 0);

      if (ft.sub) {
        const subSz = Math.max(13, Math.round(ft.size * 0.58));
        ctx.font = `900 ${subSz}px "M PLUS Rounded 1c", sans-serif`;
        ctx.lineWidth = Math.max(3.5, subSz * 0.28);
        ctx.strokeStyle = ft.stroke;
        ctx.strokeText(ft.sub, 0, ft.size * 0.85);
        ctx.fillStyle = '#ffffff';
        ctx.fillText(ft.sub, 0, ft.size * 0.85);
      }

      ctx.restore();
    }
  }

  function drawMilestoneBanner(mb) {
    const t = mb.life / mb.maxLife;
    let scale = 1;
    let alpha = 1;
    if (t < 0.16) {
      scale = 0.5 + (t / 0.16) * 0.6;
      alpha = t / 0.16;
    } else if (t < 0.26) {
      scale = 1.1 - ((t - 0.16) / 0.10) * 0.1;
    } else if (t > 0.78) {
      alpha = Math.max(0, 1 - (t - 0.78) / 0.22);
    }

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(W * 0.5, H * 0.40);
    ctx.scale(scale, scale);

    const fontSize = W < 500 ? 22 : 30;
    ctx.font = `900 ${fontSize}px "M PLUS Rounded 1c", sans-serif`;
    const tw = ctx.measureText(mb.text).width;
    const bw = tw + 46;
    const bh = fontSize + 24;

    roundRectPath(-bw * 0.5, -bh * 0.5, bw, bh, 999);
    const g = ctx.createLinearGradient(-bw * 0.5, 0, bw * 0.5, 0);
    g.addColorStop(0, '#ff4d8d');
    g.addColorStop(0.5, '#f59e0b');
    g.addColorStop(1, '#06b6d4');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(mb.text, 0, 2);
    ctx.restore();
  }

  // ===== メインループ =====
  function loop(now) {
    const dt = Math.min(0.05, Math.max(0, (now - lastFrameTime) / 1000));
    lastFrameTime = now;

    update(dt);
    draw();
    requestAnimationFrame(loop);
  }

  // ===== 初期化 =====
  syncAudioButtons();
  updateTitleMeta();
  requestAnimationFrame(loop);
})(window);
