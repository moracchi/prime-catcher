/**
 * けんちゃんの 素数を捕まえろ！ — ポップ効果音＆BGMモジュール
 * 外部音声ファイル不要の Web Audio API プロシージャルシンセサイザーです。
 */
(function (global) {
  'use strict';

  const PC = (global.PrimeCatcher = global.PrimeCatcher || {});

  // 音名（MIDIノート番号）から周波数(Hz)へ変換
  function midiToFreq(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  // コンボ用Cメジャー・ペンタトニックスケール（明るく外れのない響き）
  const COMBO_SCALE = [
    60, 62, 64, 67, 69, // C4 D4 E4 G4 A4
    72, 74, 76, 79, 81, // C5 D5 E5 G5 A5
    84, 86, 88, 91, 93, // C6 D6 E6 G6 A6
    96                  // C7
  ];

  // ポップで楽しいトイポップBGM（8分音符 × 64ステップ = 8小節ループ）
  // 0 は休符
  const BGM_MELODY = [
    // C (1小節)
    72, 0, 76, 0, 79, 76, 79, 84,
    // G (2小節)
    83, 0, 79, 0, 74, 79, 76, 74,
    // Am (3小節)
    72, 0, 76, 79, 81, 0, 79, 76,
    // F -> G (4小節)
    77, 0, 76, 74, 79, 0, 0, 0,
    // C (5小節)
    76, 79, 84, 0, 81, 79, 76, 0,
    // G (6小節)
    74, 76, 79, 0, 83, 0, 79, 0,
    // F (7小節)
    77, 0, 81, 0, 84, 81, 79, 77,
    // G -> Cへ戻る (8小節)
    79, 0, 76, 74, 79, 0, 83, 0
  ];

  const BGM_BASS = [
    // C
    48, 0, 55, 0, 48, 0, 55, 0,
    // G
    43, 0, 50, 0, 43, 0, 50, 0,
    // Am
    45, 0, 52, 0, 45, 0, 52, 0,
    // F / G
    41, 0, 48, 0, 43, 0, 50, 0,
    // C
    48, 0, 55, 0, 48, 0, 55, 0,
    // G
    43, 0, 50, 0, 43, 0, 50, 0,
    // F
    41, 0, 48, 0, 41, 0, 48, 0,
    // G
    43, 0, 50, 0, 43, 50, 47, 50
  ];

  // 各小節のコード構成音（FEVER中のキラキラアルペジオ用）
  const BGM_CHORDS = [
    [72, 76, 79, 84], // C
    [71, 74, 79, 83], // G
    [72, 76, 81, 84], // Am
    [72, 77, 79, 83], // F-G
    [72, 76, 79, 84], // C
    [71, 74, 79, 83], // G
    [72, 77, 81, 84], // F
    [71, 74, 79, 83]  // G
  ];

  let ctx = null;
  let masterGain = null;
  let seGain = null;
  let bgmGain = null;
  let noiseBuffer = null;

  let seEnabled = true;
  let bgmEnabled = true;
  let bgmPlaying = false;
  let feverMode = false;
  let bgmTimerId = null;
  let bgmStep = 0;
  let nextNoteTime = 0;

  // 設定の復元
  try {
    const savedSe = localStorage.getItem('pc_se_enabled');
    const savedBgm = localStorage.getItem('pc_bgm_enabled');
    if (savedSe !== null) seEnabled = savedSe === '1';
    if (savedBgm !== null) bgmEnabled = savedBgm === '1';
  } catch (_) {
    // プライベートモード等で失敗しても無視
  }

  /**
   * AudioContext を初期化する（初回ユーザー操作時に呼ぶ）
   */
  function ensureContext() {
    if (!ctx) {
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();

      // 音割れ防止のコンプレッサー
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-14, ctx.currentTime);
      compressor.knee.setValueAtTime(18, ctx.currentTime);
      compressor.ratio.setValueAtTime(6, ctx.currentTime);
      compressor.attack.setValueAtTime(0.005, ctx.currentTime);
      compressor.release.setValueAtTime(0.12, ctx.currentTime);

      masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(0.85, ctx.currentTime);

      seGain = ctx.createGain();
      seGain.gain.setValueAtTime(seEnabled ? 0.9 : 0, ctx.currentTime);

      bgmGain = ctx.createGain();
      bgmGain.gain.setValueAtTime(bgmEnabled ? 0.24 : 0, ctx.currentTime);

      seGain.connect(compressor);
      bgmGain.connect(compressor);
      compressor.connect(masterGain);
      masterGain.connect(ctx.destination);

      // シェイカー／パーカッション用のホワイトノイズバッファ
      const sampleRate = ctx.sampleRate;
      const length = Math.floor(sampleRate * 0.25);
      noiseBuffer = ctx.createBuffer(1, length, sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
    }

    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  /**
   * 汎用トーン発音ヘルパー
   */
  function playTone(opts) {
    const audio = ensureContext();
    if (!audio) return;

    const {
      freq = 440,
      endFreq = null,
      type = 'triangle',
      startTime = audio.currentTime,
      duration = 0.18,
      attack = 0.006,
      volume = 0.25,
      filterFreq = 4800,
      dest = seGain
    } = opts;

    const osc = audio.createOscillator();
    const filter = audio.createBiquadFilter();
    const gain = audio.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + duration);
    }

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFreq, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(dest);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  /**
   * 軽いノイズ（シェイカー／弾け音）を鳴らす
   */
  function playNoise(startTime, duration, volume, highpassFreq, dest) {
    if (!ctx || !noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(highpassFreq, startTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(dest);

    src.start(startTime);
    src.stop(startTime + duration + 0.01);
  }

  // ===== 効果音（SE） =====

  function playUiClick() {
    if (!seEnabled) return;
    const audio = ensureContext();
    if (!audio) return;
    const t = audio.currentTime;
    playTone({
      freq: 520,
      endFreq: 760,
      type: 'sine',
      startTime: t,
      duration: 0.075,
      volume: 0.18
    });
  }

  function playSpawn() {
    if (!seEnabled) return;
    const audio = ensureContext();
    if (!audio) return;
    const t = audio.currentTime;
    playTone({
      freq: 290,
      endFreq: 420,
      type: 'sine',
      startTime: t,
      duration: 0.06,
      volume: 0.045
    });
  }

  /**
   * 素数キャッチ成功音
   * @param {number} combo 現在のコンボ数
   * @param {'PERFECT'|'NICE'|'LUCKY'} rating タイミング評価
   * @param {boolean} isSpecial 特別な素数か
   */
  function playCatch(combo, rating, isSpecial) {
    if (!seEnabled) return;
    const audio = ensureContext();
    if (!audio) return;
    const t = audio.currentTime;

    const idx = Math.min(Math.max(0, combo - 1), COMBO_SCALE.length - 1);
    const rootMidi = COMBO_SCALE[idx];
    const rootFreq = midiToFreq(rootMidi);

    // ぷっくり弾けるマリンバ基音
    playTone({
      freq: rootFreq * 0.92,
      endFreq: rootFreq,
      type: 'triangle',
      startTime: t,
      duration: 0.22,
      volume: 0.34,
      filterFreq: 5600
    });

    // キラキラの5度／オクターブベル
    playTone({
      freq: midiToFreq(rootMidi + 7),
      type: 'sine',
      startTime: t + 0.035,
      duration: 0.24,
      volume: 0.2
    });

    if (rating === 'PERFECT') {
      playTone({
        freq: midiToFreq(rootMidi + 12),
        type: 'sine',
        startTime: t + 0.065,
        duration: 0.3,
        volume: 0.22
      });
      // しゅわっとスパークルノイズ
      playNoise(t, 0.06, 0.07, 5000, seGain);
    } else if (rating === 'LUCKY') {
      // ギリギリセーフはちょっと跳ねる2音
      playTone({
        freq: midiToFreq(rootMidi + 4),
        type: 'triangle',
        startTime: t + 0.05,
        duration: 0.16,
        volume: 0.18
      });
      playTone({
        freq: midiToFreq(rootMidi + 12),
        type: 'sine',
        startTime: t + 0.095,
        duration: 0.24,
        volume: 0.18
      });
    }

    // 特別な素数（2、双子素数、回文素数など）はハープ風アルペジオ追加
    if (isSpecial) {
      const sparkle = [0, 4, 7, 12, 16];
      sparkle.forEach((semi, i) => {
        playTone({
          freq: midiToFreq(72 + semi),
          type: 'sine',
          startTime: t + 0.04 + i * 0.042,
          duration: 0.34,
          volume: 0.16
        });
      });
    }
  }

  /**
   * 合成数を無事にスルーしたときのやさしい音
   */
  function playPass() {
    if (!seEnabled) return;
    const audio = ensureContext();
    if (!audio) return;
    const t = audio.currentTime;
    playTone({
      freq: 523.25, // C5
      endFreq: 659.25, // E5
      type: 'sine',
      startTime: t,
      duration: 0.11,
      volume: 0.13
    });
    playTone({
      freq: 783.99, // G5
      type: 'sine',
      startTime: t + 0.05,
      duration: 0.12,
      volume: 0.09
    });
  }

  /**
   * 合成数をうっかりクリックしたときのコミカルな分裂音
   */
  function playWrongComposite() {
    if (!seEnabled) return;
    const audio = ensureContext();
    if (!audio) return;
    const t = audio.currentTime;

    // パカッと割れる音
    playNoise(t, 0.055, 0.14, 1800, seGain);
    playTone({
      freq: 360,
      endFreq: 165,
      type: 'sawtooth',
      startTime: t,
      duration: 0.24,
      volume: 0.19,
      filterFreq: 1200
    });
    // ぼよよ〜ん感の2音目
    playTone({
      freq: 220,
      endFreq: 130,
      type: 'triangle',
      startTime: t + 0.11,
      duration: 0.26,
      volume: 0.26,
      filterFreq: 1100
    });
  }

  /**
   * 素数を逃してしまったときの「ひゅ〜ん」音
   */
  function playMissedPrime() {
    if (!seEnabled) return;
    const audio = ensureContext();
    if (!audio) return;
    const t = audio.currentTime;
    playTone({
      freq: 680,
      endFreq: 210,
      type: 'sine',
      startTime: t,
      duration: 0.34,
      volume: 0.24
    });
    playTone({
      freq: 510,
      endFreq: 170,
      type: 'triangle',
      startTime: t + 0.06,
      duration: 0.28,
      volume: 0.12
    });
  }

  /**
   * FEVER TIME 突入ファンファーレ
   */
  function playFever() {
    if (!seEnabled) return;
    const audio = ensureContext();
    if (!audio) return;
    const t = audio.currentTime;
    const notes = [60, 64, 67, 72, 76, 79, 84];
    notes.forEach((m, i) => {
      playTone({
        freq: midiToFreq(m),
        type: i % 2 === 0 ? 'triangle' : 'sine',
        startTime: t + i * 0.048,
        duration: 0.36,
        volume: 0.22
      });
    });
  }

  /**
   * ステージ突破 / マイルストーン音
   */
  function playStageUp() {
    if (!seEnabled) return;
    const audio = ensureContext();
    if (!audio) return;
    const t = audio.currentTime;
    const notes = [64, 67, 72, 76];
    notes.forEach((m, i) => {
      playTone({
        freq: midiToFreq(m),
        type: 'triangle',
        startTime: t + i * 0.07,
        duration: 0.28,
        volume: 0.2
      });
    });
  }

  /**
   * カウントダウン音 (3, 2, 1, 0=GO)
   */
  function playCountdown(num) {
    if (!seEnabled) return;
    const audio = ensureContext();
    if (!audio) return;
    const t = audio.currentTime;
    if (num > 0) {
      playTone({
        freq: midiToFreq(67), // G4
        type: 'triangle',
        startTime: t,
        duration: 0.14,
        volume: 0.24
      });
    } else {
      // GO!
      [72, 76, 79, 84].forEach((m, i) => {
        playTone({
          freq: midiToFreq(m),
          type: 'triangle',
          startTime: t + i * 0.03,
          duration: 0.35,
          volume: 0.2
        });
      });
    }
  }

  /**
   * クリア祝福ファンファーレ
   */
  function playClear() {
    if (!seEnabled) return;
    const audio = ensureContext();
    if (!audio) return;
    const t = audio.currentTime;
    const seq = [
      { m: 72, d: 0.12, at: 0 },
      { m: 76, d: 0.12, at: 0.11 },
      { m: 79, d: 0.12, at: 0.22 },
      { m: 84, d: 0.22, at: 0.33 },
      { m: 79, d: 0.12, at: 0.52 },
      { m: 84, d: 0.55, at: 0.64 }
    ];
    seq.forEach((n) => {
      playTone({
        freq: midiToFreq(n.m),
        type: 'triangle',
        startTime: t + n.at,
        duration: n.d + 0.1,
        volume: 0.26
      });
      playTone({
        freq: midiToFreq(n.m - 12),
        type: 'sine',
        startTime: t + n.at,
        duration: n.d + 0.08,
        volume: 0.12
      });
    });
    // ラスト和音
    [76, 79, 88].forEach((m) => {
      playTone({
        freq: midiToFreq(m),
        type: 'sine',
        startTime: t + 0.64,
        duration: 0.65,
        volume: 0.15
      });
    });
  }

  /**
   * ゲームオーバー（やさしくコミカルなジングル）
   */
  function playGameOver() {
    if (!seEnabled) return;
    const audio = ensureContext();
    if (!audio) return;
    const t = audio.currentTime;
    const seq = [
      { m: 72, at: 0.0, d: 0.18 },
      { m: 71, at: 0.17, d: 0.18 },
      { m: 69, at: 0.34, d: 0.18 },
      { m: 67, at: 0.52, d: 0.48 }
    ];
    seq.forEach((n) => {
      playTone({
        freq: midiToFreq(n.m),
        type: 'triangle',
        startTime: t + n.at,
        duration: n.d,
        volume: 0.22,
        filterFreq: 2400
      });
    });
  }

  // ===== BGM ループスケジューラ =====

  function scheduleBgmStep(step, time, stepDur) {
    if (!bgmEnabled || !ctx) return;

    const mel = BGM_MELODY[step % BGM_MELODY.length];
    const bass = BGM_BASS[step % BGM_BASS.length];
    const bar = Math.floor((step % 64) / 8);

    // マリンバ風メロディ
    if (mel > 0) {
      playTone({
        freq: midiToFreq(mel),
        type: 'triangle',
        startTime: time,
        duration: stepDur * 1.4,
        attack: 0.008,
        volume: 0.36,
        filterFreq: feverMode ? 4800 : 3200,
        dest: bgmGain
      });
    }

    // ぽよんとした丸いベース
    if (bass > 0) {
      playTone({
        freq: midiToFreq(bass),
        type: 'sine',
        startTime: time,
        duration: stepDur * 1.25,
        attack: 0.008,
        volume: 0.44,
        filterFreq: 900,
        dest: bgmGain
      });
    }

    // 軽いリズム（キック＆シェイカー）
    const beatInBar = step % 8;
    if (beatInBar === 0 || beatInBar === 4) {
      playTone({
        freq: 120,
        endFreq: 48,
        type: 'sine',
        startTime: time,
        duration: 0.09,
        attack: 0.002,
        volume: 0.32,
        filterFreq: 400,
        dest: bgmGain
      });
    }
    if (beatInBar % 2 === 1) {
      playNoise(time, 0.032, feverMode ? 0.14 : 0.08, 6500, bgmGain);
    }

    // FEVER中はキラキラ16分アルペジオを追加
    if (feverMode) {
      const chord = BGM_CHORDS[bar % BGM_CHORDS.length];
      const n1 = chord[(step * 2) % chord.length];
      const n2 = chord[(step * 2 + 1) % chord.length];
      playTone({
        freq: midiToFreq(n1 + 12),
        type: 'sine',
        startTime: time,
        duration: stepDur * 0.65,
        volume: 0.12,
        dest: bgmGain
      });
      playTone({
        freq: midiToFreq(n2 + 12),
        type: 'sine',
        startTime: time + stepDur * 0.5,
        duration: stepDur * 0.65,
        volume: 0.1,
        dest: bgmGain
      });
    }
  }

  function bgmTick() {
    if (!bgmPlaying || !ctx) return;
    const bpm = feverMode ? 136 : 122;
    const stepDur = 60 / bpm / 2; // 8分音符
    const lookAhead = 0.14;

    while (nextNoteTime < ctx.currentTime + lookAhead) {
      scheduleBgmStep(bgmStep, nextNoteTime, stepDur);
      nextNoteTime += stepDur;
      bgmStep = (bgmStep + 1) % 64;
    }
  }

  function startBgm() {
    const audio = ensureContext();
    if (!audio) return;
    if (bgmPlaying) return;
    bgmPlaying = true;
    bgmStep = 0;
    nextNoteTime = audio.currentTime + 0.06;
    bgmTimerId = setInterval(bgmTick, 45);
  }

  function stopBgm() {
    bgmPlaying = false;
    if (bgmTimerId !== null) {
      clearInterval(bgmTimerId);
      bgmTimerId = null;
    }
  }

  function setFever(isFever) {
    feverMode = Boolean(isFever);
  }

  function toggleSe() {
    seEnabled = !seEnabled;
    if (seGain && ctx) {
      seGain.gain.setTargetAtTime(seEnabled ? 0.9 : 0, ctx.currentTime, 0.02);
    }
    try {
      localStorage.setItem('pc_se_enabled', seEnabled ? '1' : '0');
    } catch (_) {}
    if (seEnabled) playUiClick();
    return seEnabled;
  }

  function toggleBgm() {
    bgmEnabled = !bgmEnabled;
    if (bgmGain && ctx) {
      bgmGain.gain.setTargetAtTime(bgmEnabled ? 0.24 : 0, ctx.currentTime, 0.04);
    }
    try {
      localStorage.setItem('pc_bgm_enabled', bgmEnabled ? '1' : '0');
    } catch (_) {}
    if (seEnabled) playUiClick();
    return bgmEnabled;
  }

  PC.Audio = {
    unlock: ensureContext,
    isSeEnabled: () => seEnabled,
    isBgmEnabled: () => bgmEnabled,
    toggleSe,
    toggleBgm,
    startBgm,
    stopBgm,
    setFever,
    playUiClick,
    playSpawn,
    playCatch,
    playPass,
    playWrongComposite,
    playMissedPrime,
    playFever,
    playStageUp,
    playCountdown,
    playClear,
    playGameOver
  };
})(window);
