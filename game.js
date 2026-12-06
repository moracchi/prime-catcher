/**
 * けんちゃんの 素数を捕まえろ！ — メインゲームエンジン
 * 数字が手前から奥へ流れる 3D 遠近ロード、演出、入力、UI、図鑑コレクションを管理します。
 */
(function (global) {
  'use strict';

  const PC = global.PrimeCatcher;
  const M = PC.Math;
  const A = PC.Audio;

  // ===== 定数 =====
  const MAX_LIVES = 5;
  const FEVER_THRESHOLD = 10;
  const DEX_MAX = 1000;
  const ALL_DEX_PRIMES = M.getPrimesUpTo(DEX_MAX); // 168個
  const STORAGE_SCORES = 'pc_highscores_v1';
  const STORAGE_DEX = 'pc_primedex_v1';

  // ネタバレ防止用のカラフルなキャンディパレット（素数/合成数に関係なく割り当て）
  const CARD_PALETTES = [
    { name: 'pink',   main: '#ff5c93', dark: '#d62467', light: '#ffe1ec', glow: 'rgba(255,92,147,0.45)' },
    { name: 'cyan',   main: '#06b6d4', dark: '#0e7490', light: '#d8f8ff', glow: 'rgba(6,182,212,0.45)' },
    { name: 'yellow', main: '#f59e0b', dark: '#b45309', light: '#fef3c7', glow: 'rgba(245,158,11,0.45)' },
    { name: 'purple', main: '#8b5cf6', dark: '#5b21b6', light: '#ede9fe', glow: 'rgba(139,92,246,0.45)' },
    { name: 'orange', main: '#f97316', dark: '#c2410c', light: '#ffedd5', glow: 'rgba(249,115,22,0.45)' },
    { name: 'mint',   main: '#10b981', dark: '#047857', light: '#d1fae5', glow: 'rgba(16,185,129,0.45)' }
  ];

  // 空・景色のテーマ（進行に応じて変化）
  const SKY_THEMES = [
    { top: '#0ea5e9', mid: '#7dd3fc', low: '#fef9c3', hill1: '#4ade80', hill2: '#22c55e', roadA: '#3b2d7a', roadB: '#4c3a9c' },
    { top: '#06b6d4', mid: '#67e8f9', low: '#d9f99d', hill1: '#34d399', hill2: '#10b981', roadA: '#233b6e', roadB: '#2d4d8f' },
    { top: '#f43f5e', mid: '#fb923c', low: '#fef08a', hill1: '#a78bfa', hill2: '#7c3aed', roadA: '#3d2463', roadB: '#513182' },
    { top: '#6366f1', mid: '#c084fc', low: '#fbcfe8', hill1: '#38bdf8', hill2: '#0284c7', roadA: '#241c54', roadB: '#35297a' }
  ];

  // スピード設定（zSpeed = 1秒あたりの奥行き進行量、1.0でゲート到達）
  const SPEED_PRESETS = {
    slow:   { label: 'ゆっくり', zBase: 0.138, zMax: 0.195, intervalBase: 2.35, intervalMin: 1.75, ramp: 0.0012 },
    normal: { label: 'ふつう',   zBase: 0.188, zMax: 0.295, intervalBase: 1.70, intervalMin: 1.12, ramp: 0.0020 },
    fast:   { label: 'はやい',   zBase: 0.262, zMax: 0.415, intervalBase: 1.18, intervalMin: 0.76, ramp: 0.0028 }
  };

  // 3レーンのロード内相対 X オフセット
  const LANE_OFFSETS = [-0.60, 0, 0.60];
  // 順番モード用のジグザグレーン順（見やすく重ならない）
  const SEQ_LANE_PATTERN = [1, 0, 1, 2];

  // ===== DOM 要素 =====
  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');
  const elFlash = document.getElementById('screen-flash');
  const elFloatingAudio = document.getElementById('floating-audio');
  const elHud = document.getElementById('hud');
  const elHudScore = document.getElementById('hud-score');
  const elHudCombo = document.getElementById('hud-combo');
  const elHudComboChip = document.getElementById('hud-combo-chip');
  const elHudProgressLabel = document.getElementById('hud-progress-label');
  const elHudProgress = document.getElementById('hud-progress');
  const elHudProgressTrack = document.getElementById('hud-progress-track');
  const elHudProgressFill = document.getElementById('hud-progress-fill');
  const elHudLives = document.getElementById('hud-lives');
  const elFeverBanner = document.getElementById('fever-banner');
  const elPlayHint = document.getElementById('play-hint');
  const elMascotDock = document.getElementById('mascot-dock');
  const elMascotBubble = document.getElementById('mascot-bubble');
  const elCountdown = document.getElementById('countdown-overlay');
  const elCountdownText = document.getElementById('countdown-text');

  // 画面・モーダル
  const scrTitle = document.getElementById('screen-title');
  const scrPause = document.getElementById('screen-pause');
  const scrResult = document.getElementById('screen-result');
  const modDex = document.getElementById('modal-dex');
  const modHelp = document.getElementById('modal-help');

  // タイトル設定要素
  const optSequential = document.getElementById('opt-sequential');
  const optRandom = document.getElementById('opt-random');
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

  // 図鑑要素
  const elDexSummary = document.getElementById('dex-summary');
  const elDexProgressFill = document.getElementById('dex-progress-fill');
  const elDexDetail = document.getElementById('dex-detail');
  const elDexGrid = document.getElementById('dex-grid');

  // ===== 永続データ =====
  let highScores = loadJson(STORAGE_SCORES, {});
  let primeDex = new Set(loadJson(STORAGE_DEX, []).filter((n) => Number.isInteger(n) && n >= 2 && n <= DEX_MAX));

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

  // ===== 設定＆状態 =====
  const config = {
    mode: 'sequential', // 'sequential' | 'random'
    seqGoal: 100,       // 50, 100, 200, 0(エンドレス)
    randMax: 100,       // 50, 100, 300, 1000
    speed: 'normal',    // 'slow' | 'normal' | 'fast'
    practice: false
  };

  let state = 'title'; // 'title' | 'countdown' | 'playing' | 'paused' | 'result'
  let dexRange = 100;
  let dexReturnTo = 'title';

  // キャンバスサイズ（CSSピクセル）
  let W = window.innerWidth;
  let H = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  // ポインター位置（ホバー演出用）
  let pointerX = -9999;
  let pointerY = -9999;
  let hoveredId = null;

  // アニメーション用時間
  let globalTime = 0;
  let roadScroll = 0;
  let lastFrameTime = performance.now();

  // 背景のふわふわ雲＆星
  const clouds = [];
  const bgStars = [];
  for (let i = 0; i < 8; i++) {
    clouds.push({
      x: Math.random(),
      y: 0.04 + Math.random() * 0.19,
      scale: 0.65 + Math.random() * 0.85,
      speed: 0.006 + Math.random() * 0.012
    });
  }
  for (let i = 0; i < 38; i++) {
    bgStars.push({
      x: Math.random(),
      y: Math.random() * 0.34,
      r: 1.5 + Math.random() * 2.8,
      phase: Math.random() * Math.PI * 2,
      speed: 1.6 + Math.random() * 2.5
    });
  }

  // デモ用（タイトル画面の背景を流れる数字）
  let demoItems = [];
  let demoSpawnTimer = 0;
  let demoNextNum = 2;

  // ゲームセッション状態
  let session = null;
  let nextEntityId = 1;
  let countdownTimers = [];
  let resultTimer = null;
  let flashTimer = null;
  let mascotTimer = null;
  let hintTimer = null;

  // エフェクト配列
  let particles = [];
  let rings = [];
  let beams = [];
  let splitPieces = [];
  let escapedPrimes = [];
  let floatTexts = [];
  let milestoneBanner = null;
  let shakeMag = 0;
  let gatePulse = { color: '#38bdf8', intensity: 0 };
  let celebrateConfetti = false;

  // ===== 3D 遠近投影 =====
  // z = 0.0 が手前（画面下）、z = 1.0 が奥のゲート（消失点）
  function getRoadMetrics() {
    const isPortrait = H > W * 1.15;
    const vpX = W * 0.5;
    const vpY = isPortrait ? Math.max(H * 0.25, 175) : Math.max(H * 0.265, 150);
    const nearY = isPortrait ? H * 0.885 : H * 0.905;
    const nearHalfW = isPortrait
      ? Math.min(W * 0.47, 300)
      : Math.min(W * 0.43, H * 0.58, 430);
    const farHalfW = Math.max(nearHalfW * 0.20, 46);
    const k = 1.05; // 視認性と立体感を両立する遠近係数
    const invFar = 1 / (1 + k);
    return { vpX, vpY, nearY, nearHalfW, farHalfW, k, invFar, denom: 1 - invFar, isPortrait };
  }

  /**
   * 3D ロード座標 (laneOffset, z) を 2D スクリーン座標に変換する
   * @param {number} laneOffset -1(左端) 〜 0(中央) 〜 +1(右端)
   * @param {number} z 0(手前) 〜 1(奥のゲート)
   */
  function project(laneOffset, z) {
    const m = getRoadMetrics();
    const clampedZ = Math.max(-0.2, z);
    const inv = 1 / (1 + clampedZ * m.k);
    const t = (1 - inv) / m.denom; // 0(手前) -> 1(奥)
    const y = m.nearY + (m.vpY - m.nearY) * t;
    const halfW = m.nearHalfW + (m.farHalfW - m.nearHalfW) * t;
    const x = m.vpX + laneOffset * halfW;
    const scale = Math.max(0.18, 1 - t * 0.68);
    return { x, y, scale, t, halfW };
  }

  function getBaseCardSize() {
    const m = getRoadMetrics();
    // 3レーンが横並びでも重ならない基準サイズ
    const maxByRoad = m.nearHalfW * 0.54;
    const maxByHeight = H * 0.165;
    const w = Math.max(76, Math.min(maxByRoad, maxByHeight * 1.16, 134));
    const h = w * 0.86;
    return { w, h };
  }

  // ===== キャンバスリサイズ =====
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

  // ===== ハイスコアキー =====
  function getScoreKey() {
    const sub = config.mode === 'sequential' ? `g${config.seqGoal}` : `r${config.randMax}`;
    return `${config.mode}_${sub}_${config.speed}`;
  }

  function getModeDescription() {
    const sp = SPEED_PRESETS[config.speed].label;
    const pract = config.practice ? ' / れんしゅう' : '';
    if (config.mode === 'sequential') {
      const g = config.seqGoal === 0 ? '∞ ずっと' : `${config.seqGoal}まで`;
      return `2から じゅんばん（${g} / ${sp}${pract}）`;
    }
    return `ランダム（2〜${config.randMax} / ${sp}${pract}）`;
  }

  function updateTitleMeta() {
    const best = highScores[getScoreKey()] || 0;
    elTitleHighscore.textContent = best.toLocaleString();
    elDexCountBadge.textContent = `${primeDex.size}/${ALL_DEX_PRIMES.length}`;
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
    }, 140);
  }

  function setMascot(mood, text, durationMs = 2200) {
    elMascotDock.setAttribute('data-mood', mood);
    if (text) {
      elMascotBubble.textContent = text;
    }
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
        x,
        y,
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

  function spawnCatchBeam(tx, ty, color, isSpecial) {
    const sx = W * 0.5;
    const sy = H + 10;
    beams.push({
      sx,
      sy,
      tx,
      ty,
      color: isSpecial ? '#ffd23f' : color,
      isSpecial,
      life: 0,
      maxLife: 0.28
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
      n,
      x,
      y,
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
      x,
      y,
      text,
      sub: opts.sub || '',
      color: opts.color || '#ffffff',
      stroke: opts.stroke || '#2b1e54',
      size: opts.size || 28,
      vy: opts.vy !== undefined ? opts.vy : -72,
      life: 0,
      maxLife: opts.maxLife || 0.95
    });
  }

  function showMilestone(text) {
    milestoneBanner = { text, life: 0, maxLife: 1.7 };
  }

  // ===== セッション生成＆開始 =====
  function createSession() {
    return {
      items: [],
      score: 0,
      combo: 0,
      maxCombo: 0,
      isFever: false,
      lives: config.practice ? Infinity : MAX_LIVES,
      caughtCount: 0,
      passedCount: 0,
      wrongCount: 0,
      missedCount: 0,
      spawnedCount: 0,
      finishedSpawning: false,
      nextSeqNum: 2,
      seqLaneIdx: 0,
      lastLane: -1,
      paletteCursor: Math.floor(Math.random() * CARD_PALETTES.length),
      spawnTimer: 0.35, // すぐ最初の数字が出る
      randGen: config.mode === 'random' ? M.createRandomGenerator(config.randMax) : null,
      prevCaughtPrime: null,
      caughtPrimes: [],      // 今回捕まえた素数（重複ありを後で整理）
      newDexPrimes: new Set(),
      mistakes: [],          // { n, type: 'wrong' | 'escaped', expr }
      themeIndex: 0,
      nextMilestone: config.mode === 'sequential' ? 20 : 10,
      ended: false
    };
  }

  function clearCountdownTimers() {
    countdownTimers.forEach((id) => clearTimeout(id));
    countdownTimers = [];
    clearTimeout(resultTimer);
    resultTimer = null;
  }

  function startGame() {
    A.unlock();
    A.playUiClick();
    clearCountdownTimers();

    session = createSession();
    particles = [];
    rings = [];
    beams = [];
    splitPieces = [];
    escapedPrimes = [];
    floatTexts = [];
    milestoneBanner = null;
    celebrateConfetti = false;
    shakeMag = 0;
    A.setFever(false);

    hideAllScreens();
    elFloatingAudio.classList.add('hidden');
    elHud.classList.remove('hidden');
    elMascotDock.classList.remove('hidden');
    elFeverBanner.classList.add('hidden');

    updateHud();
    setMascot('happy', config.mode === 'sequential' ? '2から スタートだよ！ じゅんびは いい？' : 'なにが でるかな？ そすうだけ キャッチ！', 0);

    // 操作ヒントを表示
    clearTimeout(hintTimer);
    elPlayHint.classList.remove('hidden', 'fade-out');

    state = 'countdown';
    elCountdown.classList.remove('hidden');

    const steps = [
      { label: '3', num: 3, delay: 0, isGo: false },
      { label: '2', num: 2, delay: 620, isGo: false },
      { label: '1', num: 1, delay: 1240, isGo: false },
      { label: 'GO!!', num: 0, delay: 1860, isGo: true }
    ];

    steps.forEach((st) => {
      const id = setTimeout(() => {
        if (state !== 'countdown') return;
        elCountdownText.textContent = st.label;
        elCountdownText.className = 'countdown-text' + (st.isGo ? ' is-go' : '');
        // アニメーション再トリガー
        void elCountdownText.offsetWidth;
        A.playCountdown(st.num);
        if (st.isGo) {
          state = 'playing';
          A.startBgm();
          spawnStarBurst(W * 0.5, H * 0.48, 22, ['#ffd23f', '#ff4d8d', '#38bdf8', '#22c55e'], 1.15);
          setMascot('star', 'いくよー！ そすうを つかまえろ！', 1800);
          hintTimer = setTimeout(() => {
            elPlayHint.classList.add('fade-out');
            setTimeout(() => elPlayHint.classList.add('hidden'), 650);
          }, 5200);
        }
      }, st.delay);
      countdownTimers.push(id);
    });

    const hideId = setTimeout(() => {
      elCountdown.classList.add('hidden');
    }, 2400);
    countdownTimers.push(hideId);
  }

  function hideAllScreens() {
    scrTitle.classList.add('hidden');
    scrPause.classList.add('hidden');
    scrResult.classList.add('hidden');
    modDex.classList.add('hidden');
    modHelp.classList.add('hidden');
    elCountdown.classList.add('hidden');
  }

  function goToTitle() {
    clearCountdownTimers();
    A.stopBgm();
    A.setFever(false);
    state = 'title';
    session = null;
    celebrateConfetti = false;
    hoveredId = null;

    hideAllScreens();
    elHud.classList.add('hidden');
    elMascotDock.classList.add('hidden');
    elFeverBanner.classList.add('hidden');
    elPlayHint.classList.add('hidden');
    elFloatingAudio.classList.remove('hidden');
    scrTitle.classList.remove('hidden');
    updateTitleMeta();
  }

  function pauseGame() {
    if (state !== 'playing') return;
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
      const done = session.caughtCount + session.passedCount + session.wrongCount + session.missedCount;
      if (config.seqGoal > 0) {
        const total = config.seqGoal - 1; // 2〜goal の個数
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
    } else {
      elHudProgressLabel.textContent = `2〜${config.randMax}`;
      elHudProgress.textContent = `★ ${session.caughtCount}こ`;
      elHudProgressTrack.classList.add('hidden');
    }

    // ライフ表示
    if (config.practice) {
      elHudLives.innerHTML = '<span class="lives-infinite">💖 ∞</span>';
    } else {
      let html = '';
      for (let i = 0; i < MAX_LIVES; i++) {
        html += i < session.lives
          ? '<span>❤️</span>'
          : '<span class="heart-lost">🤍</span>';
      }
      elHudLives.innerHTML = html;
    }

    elFeverBanner.classList.toggle('hidden', !session.isFever);
  }

  // ===== 数字スポーン =====
  function pickLane(isSeq) {
    const busyLanes = new Set();
    for (const it of session.items) {
      if (it.z < 0.25) busyLanes.add(it.lane);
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
      value = session.randGen.next();
    }

    const lane = pickLane(config.mode === 'sequential');
    session.lastLane = lane;

    // ランダム性を持たせつつ連続同色を避ける（素数・合成数とは完全無関係）
    const step = 1 + Math.floor(Math.random() * (CARD_PALETTES.length - 1));
    session.paletteCursor = (session.paletteCursor + step) % CARD_PALETTES.length;
    const palette = CARD_PALETTES[session.paletteCursor];

    session.items.push({
      id: nextEntityId++,
      value,
      isPrime: M.isPrime(value),
      lane,
      z: 0.0,
      spawnAge: 0,
      palette,
      wobblePhase: Math.random() * Math.PI * 2,
      resolved: false
    });

    session.spawnedCount++;
    A.playSpawn();
    updateHud();
  }

  // ===== 判定処理 =====
  function handleCatchAttempt(item) {
    if (!session || !item || item.resolved || state !== 'playing') return;
    item.resolved = true;

    const p = project(LANE_OFFSETS[item.lane], item.z);
    const base = getBaseCardSize();
    const cardR = base.w * p.scale * 0.55;

    if (item.isPrime) {
      // === 素数キャッチ成功！ ===
      session.caughtCount++;
      session.combo++;
      if (session.combo > session.maxCombo) session.maxCombo = session.combo;

      // タイミング評価（手前ほど高得点！）
      let rating = 'NICE';
      let ratingLabel = 'NICE!';
      let ratingColor = '#38bdf8';
      let basePts = 100;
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

      // 特別な素数チェック
      const trivia = M.getPrimeTrivia(item.value, session.prevCaughtPrime);
      const isSpecial = Boolean(trivia && trivia.special);
      session.prevCaughtPrime = item.value;

      // FEVER 突入チェック
      const enteredFever = !session.isFever && session.combo >= FEVER_THRESHOLD;
      if (enteredFever) {
        session.isFever = true;
        A.setFever(true);
        A.playFever();
        triggerFlash('flash-fever');
        spawnConfettiRain(42);
        showMilestone('🌈 FEVER TIME!! スコア×2 ✨');
      }

      const comboBonus = Math.min(session.combo * 10, 150);
      const specialBonus = isSpecial ? 100 : 0;
      const mult = session.isFever ? 2 : 1;
      const gained = (basePts + comboBonus + specialBonus) * mult;
      session.score += gained;

      // 図鑑登録
      session.caughtPrimes.push(item.value);
      let isNewDex = false;
      if (item.value <= DEX_MAX && !primeDex.has(item.value)) {
        primeDex.add(item.value);
        session.newDexPrimes.add(item.value);
        saveJson(STORAGE_DEX, Array.from(primeDex).sort((a, b) => a - b));
        isNewDex = true;
      }

      // 音＆エフェクト
      A.playCatch(session.combo, rating, isSpecial);
      spawnCatchBeam(p.x, p.y - base.h * p.scale * 0.45, item.palette.main, isSpecial);
      const burstColors = isSpecial
        ? ['#ffd23f', '#ff4d8d', '#ffffff', '#38bdf8', '#a855f7']
        : [item.palette.main, '#ffd23f', '#ffffff', '#38bdf8'];
      spawnStarBurst(p.x, p.y - base.h * p.scale * 0.45, isSpecial ? 32 : (rating === 'PERFECT' ? 24 : 16), burstColors, isSpecial ? 1.25 : 1.0);
      spawnRing(p.x, p.y - base.h * p.scale * 0.45, cardR * 2.4, ratingColor, 7, 0.42);
      if (rating === 'PERFECT' || isSpecial) {
        spawnRing(p.x, p.y - base.h * p.scale * 0.45, cardR * 3.1, '#ffffff', 4, 0.52);
        if (!enteredFever) triggerFlash('flash-good');
      }

      const subText = isSpecial
        ? trivia.tag
        : (isNewDex ? '📖 ずかん NEW!' : `★ ${item.value} は そすう！`);
      addFloatText(p.x, p.y - base.h * p.scale * 0.55, `${ratingLabel} +${gained}`, {
        sub: subText,
        color: isSpecial ? '#fff59d' : ratingColor,
        stroke: '#2b1e54',
        size: isSpecial ? 28 : 24,
        maxLife: isSpecial ? 1.35 : 0.98
      });

      // マスコット反応
      if (enteredFever) {
        setMascot('fever', 'フィーバー！！ スコアが 2ばいだよー！！', 2600);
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

      // ランダムモードのステージ変化（10個キャッチごと）
      if (config.mode === 'random' && session.caughtCount >= session.nextMilestone) {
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

      const cy = p.y - base.h * p.scale * 0.45;
      spawnSplitPieces(p.x, cy, p.scale, item.value, item.palette);
      spawnRing(p.x, cy, cardR * 2.1, '#fb7185', 6, 0.36);
      addFloatText(p.x, cy - 12, `${item.value} = ${expr}`, {
        sub: 'ごうせいすう！ パカッ💥',
        color: '#ffe4e6',
        stroke: '#9f1239',
        size: 26,
        vy: -54,
        maxLife: 1.45
      });

      setMascot('oops', `あちゃー！ ${hint}`, 3200);
      consumeLife();
    }

    // 配列から削除
    session.items = session.items.filter((it) => it.id !== item.id);
    checkSequentialMilestone(item.value);
    checkSequentialClear();
  }

  function handleGateReached(item) {
    if (!session || item.resolved) return;
    item.resolved = true;

    const p = project(LANE_OFFSETS[item.lane], 1.0);
    const m = getRoadMetrics();

    if (!item.isPrime) {
      // === 合成数を無事にスルー成功！ ===
      session.passedCount++;
      session.combo++;
      if (session.combo > session.maxCombo) session.maxCombo = session.combo;

      const enteredFever = !session.isFever && session.combo >= FEVER_THRESHOLD;
      if (enteredFever) {
        session.isFever = true;
        A.setFever(true);
        A.playFever();
        triggerFlash('flash-fever');
        spawnConfettiRain(42);
        showMilestone('🌈 FEVER TIME!! スコア×2 ✨');
      }

      const mult = session.isFever ? 2 : 1;
      const gained = 30 * mult;
      session.score += gained;

      A.playPass();
      gatePulse = { color: '#22c55e', intensity: 1.0 };
      spawnRing(p.x, m.vpY - 10, 44, '#4ade80', 4, 0.35);

      const expr = M.formatFactors(item.value);
      addFloatText(p.x, m.vpY - 26, `OK! +${gained}`, {
        sub: `${item.value} = ${expr}`,
        color: '#bbf7d0',
        stroke: '#14532d',
        size: 17,
        vy: -40,
        maxLife: 0.92
      });

      if (enteredFever) {
        setMascot('fever', 'フィーバー！！ このちょうしだよ！', 2400);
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
      addFloatText(p.x, m.vpY - 34, `${item.value} にげられた！`, {
        sub: `${item.value} は そすうだったよ！`,
        color: '#fef08a',
        stroke: '#9f1239',
        size: 20,
        vy: -44,
        maxLife: 1.35
      });

      setMascot('oops', `おしいっ！ ${item.value} は そすうだったよ〜！`, 2700);
      consumeLife();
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
    if (session.isFever) {
      session.isFever = false;
      A.setFever(false);
    }
  }

  function consumeLife() {
    if (!config.practice) {
      session.lives = Math.max(0, session.lives - 1);
    }
    updateHud();
    if (!config.practice && session.lives <= 0 && !session.ended) {
      finishGame(false);
    }
  }

  function checkSequentialClear() {
    if (!session || session.ended) return;
    if (config.mode === 'sequential' && config.seqGoal > 0 && session.finishedSpawning && session.items.length === 0) {
      finishGame(true);
    }
  }

  // ===== ゲーム終了＆リザルト表示 =====
  function finishGame(isCleared) {
    if (!session || session.ended) return;
    session.ended = true;
    state = 'result';
    A.stopBgm();
    A.setFever(false);

    if (isCleared) {
      // クリアボーナス
      const clearBonus = config.practice ? 300 : (500 + session.lives * 150);
      session.score += clearBonus;
      A.playClear();
      celebrateConfetti = true;
      spawnConfettiRain(70);
    } else {
      A.playGameOver();
    }

    // ハイスコア更新（通常モードのみ保存）
    const key = getScoreKey();
    const prevBest = highScores[key] || 0;
    let isNewRecord = false;
    if (!config.practice && session.score > prevBest) {
      highScores[key] = session.score;
      saveJson(STORAGE_SCORES, highScores);
      isNewRecord = session.score > 0;
    }
    const bestAfter = highScores[key] || 0;

    // 成績計算
    const correct = session.caughtCount + session.passedCount;
    const total = correct + session.wrongCount + session.missedCount;
    const accuracy = total > 0 ? Math.round((correct / total) * 100) : 0;

    // ランク判定
    let rank = 'C';
    let rankClass = 'rank-c';
    if ((isCleared && session.mistakes.length === 0) || (accuracy >= 98 && total >= 15)) {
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

    // UI 反映
    elHud.classList.add('hidden');
    elMascotDock.classList.add('hidden');
    elFeverBanner.classList.add('hidden');
    elPlayHint.classList.add('hidden');
    elFloatingAudio.classList.remove('hidden');

    elResNewRecord.classList.toggle('hidden', !isNewRecord);
    if (isCleared) {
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
    elResBest.textContent = config.practice
      ? `${bestAfter.toLocaleString()}（れんしゅうは きろくがい）`
      : bestAfter.toLocaleString();

    elStatCaught.textContent = String(session.caughtCount);
    elStatPassed.textContent = String(session.passedCount);
    elStatCombo.textContent = String(session.maxCombo);
    elStatAccuracy.textContent = `${accuracy}%`;

    // 捕まえた素数一覧（昇順ユニーク）
    const uniqueCaught = Array.from(new Set(session.caughtPrimes)).sort((a, b) => a - b);
    elNewDexNote.textContent = session.newDexPrimes.size > 0
      ? `（ずかん NEW ${session.newDexPrimes.size}こ！）`
      : '';
    if (uniqueCaught.length === 0) {
      elResCaughtList.innerHTML = '<span class="empty-note" style="color:#64748b">つぎは 2 や 3 を つかまえてみよう！</span>';
    } else {
      elResCaughtList.innerHTML = uniqueCaught
        .map((n) => {
          const isNew = session.newDexPrimes.has(n);
          return `<span class="prime-pill${isNew ? ' is-new' : ''}">${n}${isNew ? '✨' : ''}</span>`;
        })
        .join('');
    }

    // 間違えた数字（ふくしゅう）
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

    updateTitleMeta();
    clearTimeout(resultTimer);
    resultTimer = setTimeout(() => {
      if (state === 'result') {
        scrResult.classList.remove('hidden');
      }
    }, isCleared ? 650 : 380);
  }

  // ===== ヒット判定（手前の数字を優先＆タップしやすい余裕付き） =====
  function findHitItem(clientX, clientY) {
    if (!session || state !== 'playing') return null;
    const base = getBaseCardSize();

    // 手前（z が小さい）順でチェック
    const sorted = [...session.items].sort((a, b) => a.z - b.z);
    for (const it of sorted) {
      if (it.resolved) continue;
      const p = project(LANE_OFFSETS[it.lane], it.z);
      const cw = base.w * p.scale;
      const ch = base.h * p.scale;
      const depthH = Math.max(4, 12 * p.scale);
      const cx = p.x;
      const cy = p.y - ch * 0.5 - depthH * 0.5;

      // 奥に行って小さくなってもタップしやすいように最小ヒット半径を確保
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
    return null;
  }

  // ポインターイベント（マウス・タッチ両対応）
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
      // 何もない場所をタップしても小さな水紋を出して手触りを良くする
      spawnRing(x, y, 26, 'rgba(255,255,255,0.65)', 3, 0.25);
    }
  });

  // キーボード操作（1/2/3 または ←/↓/→ で各レーン最奥の数字をキャッチ、P/Esc で一時停止）
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    const k = e.key.toLowerCase();

    if (k === 'escape' || k === 'p') {
      if (!modDex.classList.contains('hidden')) {
        closeDex();
        return;
      }
      if (!modHelp.classList.contains('hidden')) {
        closeHelp();
        return;
      }
      if (state === 'playing') {
        pauseGame();
        return;
      }
      if (state === 'paused') {
        resumeGame();
        return;
      }
    }

    if (state !== 'playing' || !session) return;

    let lane = -1;
    if (k === '1' || k === 'arrowleft' || k === 'a') lane = 0;
    else if (k === '2' || k === 'arrowdown' || k === 's') lane = 1;
    else if (k === '3' || k === 'arrowright' || k === 'd') lane = 2;

    if (lane !== -1) {
      e.preventDefault();
      // そのレーンで最も奥（ゲートに近い）の未判定アイテムを捕まえる
      const inLane = session.items.filter((it) => !it.resolved && it.lane === lane);
      if (inLane.length > 0) {
        inLane.sort((a, b) => b.z - a.z);
        handleCatchAttempt(inLane[0]);
      }
    }
  });

  // タブがバックグラウンドに行ったら自動一時停止
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state === 'playing') {
      pauseGame();
    }
  });

  // ===== そすうずかんモーダル =====
  function openDex(from) {
    A.unlock();
    A.playUiClick();
    dexReturnTo = from;
    if (from === 'title') scrTitle.classList.add('hidden');
    if (from === 'result') scrResult.classList.add('hidden');
    modDex.classList.remove('hidden');
    renderDex();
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

  function renderDex() {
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
      optRandom.classList.toggle('hidden', config.mode !== 'random');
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

  document.getElementById('dex-tabs').querySelectorAll('.choice-chip').forEach((tab) => {
    tab.addEventListener('click', () => {
      A.playUiClick();
      document.getElementById('dex-tabs').querySelectorAll('.choice-chip').forEach((t) => t.classList.remove('active'));
      tab.classList.add('active');
      dexRange = Number(tab.dataset.range);
      elDexDetail.textContent = '光っている そすうを タップしてみてね！';
      renderDex();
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
    const zSpeed = Math.min(preset.zMax, preset.zBase + progress * preset.ramp);
    const ratio = (zSpeed - preset.zBase) / Math.max(0.001, preset.zMax - preset.zBase);
    const interval = preset.intervalBase - (preset.intervalBase - preset.intervalMin) * ratio;
    return { zSpeed, interval };
  }

  function update(dt) {
    globalTime += dt;

    // 雲をゆっくり流す
    for (const c of clouds) {
      c.x += c.speed * dt;
      if (c.x > 1.2) c.x = -0.2;
    }

    // 画面シェイク減衰
    if (shakeMag > 0) {
      shakeMag = Math.max(0, shakeMag - dt * 42);
    }

    // ゲート発光減衰
    if (gatePulse.intensity > 0) {
      gatePulse.intensity = Math.max(0, gatePulse.intensity - dt * 2.8);
    }

    // ロードスクロール（手前0 → 奥1 へ進む！）
    if (state === 'playing' && session) {
      const { zSpeed, interval } = getCurrentSpeed();
      roadScroll = (roadScroll + zSpeed * dt * 1.0) % 1;

      // 数字スポーン
      if (!session.finishedSpawning) {
        session.spawnTimer -= dt;
        if (session.spawnTimer <= 0) {
          spawnNumberItem();
          session.spawnTimer = interval;
        }
      }

      // 数字の奥行き更新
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

      // FEVER 中は時々キラキラ紙ふぶきを降らせる
      if (session && session.isFever && Math.random() < dt * 10) {
        spawnConfettiRain(1);
      }
    } else if (state !== 'paused') {
      // タイトル・カウントダウン・リザルト中の背景デモスクロール
      const demoSpeed = 0.14;
      roadScroll = (roadScroll + demoSpeed * dt) % 1;

      if (state === 'title') {
        demoSpawnTimer -= dt;
        if (demoSpawnTimer <= 0) {
          const lane = Math.floor(Math.random() * 3);
          const pal = CARD_PALETTES[demoNextNum % CARD_PALETTES.length];
          demoItems.push({
            value: demoNextNum,
            lane,
            z: 0,
            spawnAge: 0,
            palette: pal,
            wobblePhase: Math.random() * Math.PI * 2
          });
          demoNextNum = demoNextNum >= 31 ? 2 : demoNextNum + 1;
          demoSpawnTimer = 1.4;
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
    }

    // パーティクル更新
    for (const pt of particles) {
      pt.life += dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += pt.gravity * dt;
      pt.rot += pt.vrot * dt;
    }
    particles = particles.filter((pt) => pt.life < pt.maxLife);

    // リング更新
    for (const r of rings) r.life += dt;
    rings = rings.filter((r) => r.life < r.maxLife);

    // 捕獲ビーム更新
    for (const b of beams) b.life += dt;
    beams = beams.filter((b) => b.life < b.maxLife);

    // 合成数分裂ピース更新
    for (const sp of splitPieces) {
      sp.life += dt;
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.vy += 680 * dt;
      sp.rot += sp.vrot * dt;
    }
    splitPieces = splitPieces.filter((sp) => sp.life < sp.maxLife);

    // 逃げた素数更新
    for (const ep of escapedPrimes) {
      ep.life += dt;
      ep.x += ep.vx * dt;
      ep.y += ep.vy * dt;
      ep.vy -= 30 * dt;
    }
    escapedPrimes = escapedPrimes.filter((ep) => ep.life < ep.maxLife);

    // フローティングテキスト更新
    for (const ft of floatTexts) {
      ft.life += dt;
      ft.y += ft.vy * dt;
      ft.vy *= Math.pow(0.28, dt);
    }
    floatTexts = floatTexts.filter((ft) => ft.life < ft.maxLife);

    // マイルストーンバナー更新
    if (milestoneBanner) {
      milestoneBanner.life += dt;
      if (milestoneBanner.life >= milestoneBanner.maxLife) {
        milestoneBanner = null;
      }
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
      const sx = (Math.random() - 0.5) * 2 * shakeMag;
      const sy = (Math.random() - 0.5) * 1.4 * shakeMag;
      ctx.translate(sx, sy);
    }

    const m = getRoadMetrics();
    const isFever = Boolean(session && session.isFever);
    const theme = SKY_THEMES[(session ? session.themeIndex : 0) % SKY_THEMES.length];

    // 1. 空の背景
    const skyGrad = ctx.createLinearGradient(0, 0, 0, m.vpY + 80);
    if (isFever) {
      const hShift = (globalTime * 80) % 360;
      skyGrad.addColorStop(0, `hsl(${hShift}, 88%, 58%)`);
      skyGrad.addColorStop(0.55, `hsl(${(hShift + 55) % 360}, 92%, 72%)`);
      skyGrad.addColorStop(1, `hsl(${(hShift + 115) % 360}, 95%, 86%)`);
    } else {
      skyGrad.addColorStop(0, theme.top);
      skyGrad.addColorStop(0.6, theme.mid);
      skyGrad.addColorStop(1, theme.low);
    }
    ctx.fillStyle = skyGrad;
    ctx.fillRect(-20, -20, W + 40, m.vpY + 120);

    // キラキラ星（空）
    for (const st of bgStars) {
      const tw = 0.35 + 0.65 * Math.sin(globalTime * st.speed + st.phase);
      ctx.fillStyle = `rgba(255, 255, 255, ${isFever ? tw * 0.95 : tw * 0.55})`;
      drawStar(st.x * W, st.y * H, 4, st.r * (isFever ? 1.8 : 1.2), st.r * 0.45, globalTime * 0.4);
      ctx.fill();
    }

    // 大きな虹のアーチ（奥の背景）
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

    // ふわふわ雲
    for (const c of clouds) {
      drawCloud(c.x * W, c.y * H, c.scale * (W < 600 ? 0.72 : 1));
    }

    // 2. 地面（草原＆パステル丘）
    const groundGrad = ctx.createLinearGradient(0, m.vpY, 0, H);
    if (isFever) {
      groundGrad.addColorStop(0, '#a7f3d0');
      groundGrad.addColorStop(0.5, '#38bdf8');
      groundGrad.addColorStop(1, '#818cf8');
    } else {
      groundGrad.addColorStop(0, theme.hill1);
      groundGrad.addColorStop(1, theme.hill2);
    }
    ctx.fillStyle = groundGrad;
    ctx.fillRect(-20, m.vpY, W + 40, H - m.vpY + 40);

    // 遠景のぷっくり丘
    ctx.fillStyle = isFever ? 'rgba(255,255,255,0.28)' : theme.hill1;
    ctx.beginPath();
    ctx.ellipse(W * 0.14, m.vpY + 12, W * 0.30, 52, 0, Math.PI, 0);
    ctx.ellipse(W * 0.86, m.vpY + 14, W * 0.32, 58, 0, Math.PI, 0);
    ctx.fill();

    // 地面のチェック模様っぽい遠近ストライプ（横方向への流れ感）
    const stripeCount = 10;
    for (let i = 0; i < stripeCount; i++) {
      const z0 = (i / stripeCount + roadScroll) % 1;
      const z1 = Math.min(1, z0 + 0.5 / stripeCount);
      if (z1 <= z0) continue;
      const p0 = project(0, z0);
      const p1 = project(0, z1);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.fillRect(-20, p1.y, W + 40, p0.y - p1.y);
    }

    // 3. 3D ナンバーロード（手前 → 奥のベルトコンベア）
    drawRoad(m, theme, isFever);

    // 4. サイドのキャンディポール（奥から手前の順に描画）
    drawSidePoles(isFever);

    // 5. 奥のワープゲート（合成数OKゲート）
    drawFarGate(m, isFever);

    // 6. 流れる数字カード（奥 z=1 → 手前 z=0 の順＝ペインターズアルゴリズムで重なり正確！）
    const activeItems = state === 'title' ? demoItems : (session ? session.items : []);
    const sortedForDraw = [...activeItems].sort((a, b) => b.z - a.z);
    for (const it of sortedForDraw) {
      drawNumberCard(it, state === 'title');
    }

    // 7. 捕獲ビーム
    drawBeams();

    // 8. 合成数分裂ピース
    drawSplitPieces();

    // 9. 逃げた素数
    drawEscapedPrimes();

    // 10. 衝撃波リング
    drawRings();

    // 11. パーティクル（星・紙ふぶき・ハート）
    drawParticles();

    // 12. フローティングテキスト
    drawFloatTexts();

    // 13. マイルストーンバナー
    if (milestoneBanner) {
      drawMilestoneBanner(milestoneBanner);
    }

    ctx.restore();
  }

  function drawRoad(m, theme, isFever) {
    const pNearL = project(-1.08, -0.08);
    const pNearR = project(1.08, -0.08);
    const pFarL = project(-1.08, 1.0);
    const pFarR = project(1.08, 1.0);

    // ロードの白い外側縁石
    ctx.beginPath();
    ctx.moveTo(pNearL.x, pNearL.y);
    ctx.lineTo(pFarL.x, pFarL.y);
    ctx.lineTo(pFarR.x, pFarR.y);
    ctx.lineTo(pNearR.x, pNearR.y);
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.fill();

    // ロード本体
    const rNearL = project(-1, -0.08);
    const rNearR = project(1, -0.08);
    const rFarL = project(-1, 1.0);
    const rFarR = project(1, 1.0);

    const roadGrad = ctx.createLinearGradient(0, m.nearY, 0, m.vpY);
    if (isFever) {
      roadGrad.addColorStop(0, '#311b6e');
      roadGrad.addColorStop(0.5, '#581c87');
      roadGrad.addColorStop(1, '#be185d');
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

    // ロード上のクリップ内でベルトコンベア帯＆シェブロン矢印（手前→奥！）を描く
    ctx.save();
    ctx.clip();

    // 交互のベルト帯（手前端 -0.08 〜 奥 1.0 までシームレスにスクロール）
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
      ctx.fillStyle = isFever ? 'rgba(255, 255, 255, 0.13)' : 'rgba(255, 255, 255, 0.065)';
      ctx.beginPath();
      ctx.moveTo(aL.x, aL.y);
      ctx.lineTo(bL.x, bL.y);
      ctx.lineTo(bR.x, bR.y);
      ctx.lineTo(aR.x, aR.y);
      ctx.closePath();
      ctx.fill();
    }

    // 3レーンの区切りライン
    [-0.31, 0.31].forEach((off) => {
      const pn = project(off, -0.05);
      const pf = project(off, 1.0);
      ctx.beginPath();
      ctx.moveTo(pn.x, pn.y);
      ctx.lineTo(pf.x, pf.y);
      ctx.strokeStyle = isFever ? 'rgba(255, 232, 102, 0.48)' : 'rgba(125, 211, 252, 0.35)';
      ctx.lineWidth = 3;
      ctx.stroke();
    });

    // 各レーンに「奥向き (^)」の光るシェブロン矢印！手前から奥への流れが一目でわかる！
    const chevCount = 7;
    for (let i = 0; i < chevCount; i++) {
      const z = (i / chevCount + roadScroll) % 1;
      const alpha = Math.sin(z * Math.PI) * (isFever ? 0.55 : 0.34);
      if (alpha <= 0.02) continue;

      const zTip = Math.min(1.0, z + 0.042);
      for (const laneOff of LANE_OFFSETS) {
        const pL = project(laneOff - 0.17, z);
        const pR = project(laneOff + 0.17, z);
        const pTip = project(laneOff, zTip);

        ctx.beginPath();
        ctx.moveTo(pL.x, pL.y);
        ctx.lineTo(pTip.x, pTip.y);
        ctx.lineTo(pR.x, pR.y);
        ctx.strokeStyle = isFever
          ? `hsla(${(globalTime * 160 + z * 240) % 360}, 95%, 72%, ${alpha})`
          : `rgba(125, 211, 252, ${alpha})`;
        ctx.lineWidth = Math.max(2, 5.5 * pL.scale);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.stroke();
      }
    }

    // タイミングゾーン（手前 PERFECT ラインのさりげない光線）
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

    // ロード左右のネオンエッジライン
    [[-1.02, '#ff5c93'], [1.02, '#38bdf8']].forEach(([off, col]) => {
      const pn = project(off, -0.08);
      const pf = project(off, 1.0);
      ctx.beginPath();
      ctx.moveTo(pn.x, pn.y);
      ctx.lineTo(pf.x, pf.y);
      ctx.strokeStyle = isFever ? `hsl(${(globalTime * 180) % 360}, 95%, 65%)` : col;
      ctx.lineWidth = 4;
      ctx.stroke();
    });
  }

  function drawSidePoles(isFever) {
    const poleCount = 6;
    const list = [];
    for (let i = 0; i < poleCount; i++) {
      const z = (i / poleCount + roadScroll) % 1;
      list.push({ z, id: i });
    }
    // 奥から手前へ描画（ポール固有の id で色を固定し、ラップ時の色ズレを防止）
    list.sort((a, b) => b.z - a.z);
    const colors = ['#ff5c93', '#ffd23f', '#38bdf8', '#22c55e', '#a855f7', '#fb923c'];

    list.forEach(({ z, id }) => {
      for (const side of [-1, 1]) {
        const p = project(side * 1.18, z);
        const poleH = 62 * p.scale;
        const poleW = Math.max(2.5, 7 * p.scale);
        const bulbR = Math.max(3.5, 11 * p.scale);

        // 影
        ctx.fillStyle = 'rgba(0,0,0,0.14)';
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, bulbR * 1.1, bulbR * 0.35, 0, 0, Math.PI * 2);
        ctx.fill();

        // 支柱
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(p.x - poleW * 0.5, p.y - poleH, poleW, poleH);

        // 先端のキャンディ玉
        const c = isFever
          ? `hsl(${(globalTime * 220 + z * 300) % 360}, 95%, 65%)`
          : colors[(id + (side > 0 ? 3 : 0)) % colors.length];
        ctx.fillStyle = c;
        ctx.beginPath();
        ctx.arc(p.x, p.y - poleH, bulbR, 0, Math.PI * 2);
        ctx.fill();

        // ツヤ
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
    // ゲート内部のポータル光膜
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

    // 回転する渦リング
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

    // ゲートアーチ本体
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

    // ゲート上部の小さなプレート「スルー GATE」
    const tagW = Math.max(88, Math.min(130, gateW * 0.72));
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

  function drawNumberCard(item, isDemo) {
    const p = project(LANE_OFFSETS[item.lane], item.z);
    const base = getBaseCardSize();

    // 出現時のぷっくりバウンド（0 〜 0.28秒）
    const u = Math.min(1, item.spawnAge / 0.28);
    let popScale = 1;
    if (u < 1) {
      // 弾むオーバーシュート
      popScale = 0.2 + 0.8 * (1 + Math.sin(u * Math.PI * 1.35) * (1 - u) * 0.55);
    }

    // ゲート直前で吸い込まれる微小演出
    let gateAlpha = isDemo ? 0.58 : 1;
    let suckScale = 1;
    if (item.z > 0.90) {
      const g = (item.z - 0.90) / 0.10;
      suckScale = 1 - g * 0.18;
      gateAlpha *= Math.max(0.25, 1 - g * 0.65);
    }

    const isHover = !isDemo && item.id === hoveredId;
    const hoverScale = isHover ? 1.09 : 1.0;

    // 軽いふわふわ揺れ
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

    // 1. ロード上の接地シャドウ
    ctx.fillStyle = 'rgba(18, 12, 48, 0.34)';
    ctx.beginPath();
    ctx.ellipse(cx, groundY + 2 * s, cw * 0.48, Math.max(4, 12 * s), 0, 0, Math.PI * 2);
    ctx.fill();

    // 2. ホバー時の回転ターゲットリング
    if (isHover) {
      ctx.save();
      ctx.translate(cx, topY + ch * 0.5);
      ctx.rotate(globalTime * 2.8);
      ctx.strokeStyle = '#ffd23f';
      ctx.lineWidth = 4;
      ctx.setLineDash([10, 7]);
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(cw, ch) * 0.63, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 3. 3D キャンディの厚み（底面ブロック）
    roundRectPath(cx - cw * 0.5, topY + depthH, cw, ch, radius);
    ctx.fillStyle = item.palette.dark;
    ctx.fill();

    // 4. 外側カラフルフレーム
    roundRectPath(cx - cw * 0.5, topY, cw, ch, radius);
    ctx.fillStyle = item.palette.main;
    ctx.fill();
    ctx.lineWidth = Math.max(2, 4 * s);
    ctx.strokeStyle = isHover ? '#fff7b0' : '#ffffff';
    ctx.stroke();

    // 5. 内側フェイス（真っ白ベースで 2〜1000 が圧倒的に読みやすい！）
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
    faceGrad.addColorStop(1, item.palette.light);
    ctx.fillStyle = faceGrad;
    ctx.fill();

    // 6. 上部のキャンディ光沢ハイライト
    roundRectPath(
      cx - cw * 0.38,
      topY + inset * 1.15,
      cw * 0.76,
      Math.max(3, (ch - inset * 2) * 0.24),
      999
    );
    ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
    ctx.fill();

    // 7. 数字テキスト（桁数に応じて最適サイズ）
    const str = String(item.value);
    const len = str.length;
    const sizeFactor = len === 1 ? 0.60 : len === 2 ? 0.54 : len === 3 ? 0.42 : 0.34;
    const fontSize = Math.max(12, Math.round(ch * sizeFactor));

    ctx.font = `900 ${fontSize}px "M PLUS Rounded 1c", "Hiragino Maru Gothic ProN", "Yu Gothic UI", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // さりげない立体文字影
    const textY = topY + ch * 0.53;
    ctx.fillStyle = 'rgba(43, 30, 84, 0.14)';
    ctx.fillText(str, cx, textY + Math.max(1, 2.5 * s));

    // クッキリ本体文字
    ctx.fillStyle = '#24174c';
    ctx.fillText(str, cx, textY);

    ctx.restore();
  }

  function drawBeams() {
    for (const b of beams) {
      const t = b.life / b.maxLife;
      const alpha = 1 - t;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.lineCap = 'round';

      // 外側グロー
      ctx.beginPath();
      ctx.moveTo(b.sx, b.sy);
      ctx.lineTo(b.tx, b.ty);
      ctx.strokeStyle = b.color;
      ctx.lineWidth = (b.isSpecial ? 22 : 14) * (1 - t * 0.5);
      ctx.stroke();

      // 内側白コア
      ctx.beginPath();
      ctx.moveTo(b.sx, b.sy);
      ctx.lineTo(b.tx, b.ty);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = (b.isSpecial ? 9 : 6) * (1 - t * 0.5);
      ctx.stroke();

      // キャッチネット風サークル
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
      const alpha = Math.max(0, 1 - t);
      const flap = Math.sin(globalTime * 28) * 0.55;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(ep.x, ep.y);

      // 小さなパタパタ羽（左右）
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

      // 逃げていくミニ数字バッジ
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

      // 画面端からはみ出さないようにクランプ
      const x = Math.max(96, Math.min(W - 96, ft.x));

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
