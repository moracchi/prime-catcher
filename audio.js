/**
 * 素数をつかまえろ！Another — ポップ効果音＆BGMモジュール
 * 外部音声ファイル不要の Web Audio API プロシージャルシンセサイザーです。
 * 通常トイポップ BGM と Another クールシンセ BGM の2種類を搭載しています。
 */
(function (global) {
  'use strict';

  const PC = (global.PrimeCatcher = global.PrimeCatcher || {});

  function midiToFreq(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  // コンボ用Cメジャー・ペンタトニックスケール
  const COMBO_SCALE = [
    60, 62, 64, 67, 69,
    72, 74, 76, 79, 81,
    84, 86, 88, 91, 93,
    96
  ];

  // ① 通常トイポップ BGM（Cメジャー 64ステップ = 8小節）
  const POP_MELODY = [
    72, 0, 76, 0, 79, 76, 79, 84,
    83, 0, 79, 0, 74, 79, 76, 74,
    72, 0, 76, 79, 81, 0, 79, 76,
    77, 0, 76, 74, 79, 0, 0, 0,
    76, 79, 84, 0, 81, 79, 76, 0,
    74, 76, 79, 0, 83, 0, 79, 0,
    77, 0, 81, 0, 84, 81, 79, 77,
    79, 0, 76, 74, 79, 0, 83, 0
  ];

  const POP_BASS = [
    48, 0, 55, 0, 48, 0, 55, 0,
    43, 0, 50, 0, 43, 0, 50, 0,
    45, 0, 52, 0, 45, 0, 52, 0,
    41, 0, 48, 0, 43, 0, 50, 0,
    48, 0, 55, 0, 48, 0, 55, 0,
    43, 0, 50, 0, 43, 0, 50, 0,
    41, 0, 48, 0, 41, 0, 48, 0,
    43, 0, 50, 0, 43, 50, 47, 50
  ];

  const POP_CHORDS = [
    [72, 76, 79, 84],
    [71, 74, 79, 83],
    [72, 76, 81, 84],
    [72, 77, 79, 83],
    [72, 76, 79, 84],
    [71, 74, 79, 83],
    [72, 77, 81, 84],
    [71, 74, 79, 83]
  ];

  // ② Another シンセポップ BGM（Am - F - G - Em のワクワク疾走系 64ステップ）
  const ANOTHER_MELODY = [
    81, 0, 84, 83, 81, 0, 76, 79,
    77, 0, 81, 79, 77, 0, 72, 76,
    79, 0, 83, 81, 79, 76, 74, 76,
    79, 0, 76, 0, 83, 0, 0, 0,
    81, 84, 88, 0, 86, 84, 83, 81,
    77, 81, 84, 0, 83, 81, 79, 77,
    79, 0, 83, 86, 84, 83, 81, 79,
    83, 0, 81, 79, 84, 0, 88, 0
  ];

  const ANOTHER_BASS = [
    45, 57, 45, 57, 45, 57, 45, 52,
    41, 53, 41, 53, 41, 53, 41, 48,
    43, 55, 43, 55, 43, 55, 43, 50,
    40, 52, 40, 52, 43, 55, 47, 55,
    45, 57, 45, 57, 45, 57, 48, 55,
    41, 53, 41, 53, 41, 53, 45, 53,
    43, 55, 43, 55, 43, 55, 47, 55,
    40, 52, 43, 55, 44, 56, 47, 56
  ];

  const ANOTHER_CHORDS = [
    [69, 72, 76, 81],
    [69, 72, 77, 81],
    [71, 74, 79, 83],
    [71, 76, 79, 83],
    [69, 72, 76, 81],
    [69, 72, 77, 81],
    [71, 74, 79, 83],
    [71, 76, 80, 83]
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
  let slowMode = false;
  let bgmStyle = 'pop'; // 'pop' | 'another'
  let bgmTimerId = null;
  let bgmStep = 0;
  let nextNoteTime = 0;

  try {
    const savedSe = localStorage.getItem('pc_se_enabled');
    const savedBgm = localStorage.getItem('pc_bgm_enabled');
    if (savedSe !== null) seEnabled = savedSe === '1';
    if (savedBgm !== null) bgmEnabled = savedBgm === '1';
  } catch (_) {}

  function ensureContext() {
    if (!ctx) {
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();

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
      bgmGain.gain.setValueAtTime(bgmEnabled ? 0.23 : 0, ctx.currentTime);

      seGain.connect(compressor);
      bgmGain.connect(compressor);
      compressor.connect(masterGain);
      masterGain.connect(ctx.destination);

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
    playTone({
      freq: 520,
      endFreq: 780,
      type: 'sine',
      startTime: audio.currentTime,
      duration: 0.075,
      volume: 0.18
    });
  }

  function playSpawn() {
    if (!seEnabled) return;
    const audio = ensureContext();
    if (!audio) return;
    playTone({
      freq: 290,
      endFreq: 420,
      type: 'sine',
      startTime: audio.currentTime,
      duration: 0.06,
      volume: 0.042
    });
  }

  function playCatch(combo, rating, isSpecial) {
    if (!seEnabled) return;
    const audio = ensureContext();
    if (!audio) return;
    const t = audio.currentTime;

    const idx = Math.min(Math.max(0, combo - 1), COMBO_SCALE.length - 1);
    const rootMidi = COMBO_SCALE[idx];
    const rootFreq = midiToFreq(rootMidi);

    playTone({
      freq: rootFreq * 0.92,
      endFreq: rootFreq,
      type: 'triangle',
      startTime: t,
      duration: 0.22,
      volume: 0.34,
      filterFreq: 5600
    });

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
      playNoise(t, 0.06, 0.07, 5000, seGain);
    } else if (rating === 'LUCKY') {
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

    if (isSpecial) {
      [0, 4, 7, 12, 16].forEach((semi, i) => {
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

  function playPass(isFast = false) {
    if (!seEnabled) return;
    const audio = ensureContext();
    if (!audio) return;
    const t = audio.currentTime;
    const shift = isFast ? 1.15 : 1.0;
    playTone({
      freq: 523.25 * shift,
      endFreq: 659.25 * shift,
      type: 'sine',
      startTime: t,
      duration: 0.10,
      volume: 0.13
    });
    playTone({
      freq: 783.99 * shift,
      type: 'sine',
      startTime: t + 0.045,
      duration: 0.11,
      volume: 0.09
    });
  }

  function playWrongComposite() {
    if (!seEnabled) return;
    const audio = ensureContext();
    if (!audio) return;
    const t = audio.currentTime;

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

  function playGoldBonus() {
    if (!seEnabled) return;
    const audio = ensureContext();
    if (!audio) return;
    const t = audio.currentTime;
    // チャリーン✨ ゴールデンコイン音
    playTone({ freq: 987.77, type: 'sine', startTime: t, duration: 0.12, volume: 0.22 });
    playTone({ freq: 1318.5, type: 'sine', startTime: t + 0.07, duration: 0.32, volume: 0.24 });
    playTone({ freq: 1975.5, type: 'sine', startTime: t + 0.12, duration: 0.28, volume: 0.14 });
  }

  function playChallengeWin() {
    if (!seEnabled) return;
    const audio = ensureContext();
    if (!audio) return;
    const t = audio.currentTime;
    [67, 72, 76, 79, 84].forEach((m, i) => {
      playTone({
        freq: midiToFreq(m),
        type: 'triangle',
        startTime: t + i * 0.045,
        duration: 0.32,
        volume: 0.22
      });
    });
  }

  function playItemHeart() {
    if (!seEnabled) return;
    const audio = ensureContext();
    if (!audio) return;
    const t = audio.currentTime;
    [64, 69, 72, 76, 81].forEach((m, i) => {
      playTone({
        freq: midiToFreq(m),
        type: 'sine',
        startTime: t + i * 0.055,
        duration: 0.28,
        volume: 0.21
      });
    });
  }

  function playItemSlow() {
    if (!seEnabled) return;
    const audio = ensureContext();
    if (!audio) return;
    const t = audio.currentTime;
    // クリスタルな時間減速チャイム
    [88, 84, 79, 76, 72].forEach((m, i) => {
      playTone({
        freq: midiToFreq(m),
        type: 'sine',
        startTime: t + i * 0.055,
        duration: 0.36,
        volume: 0.19
      });
    });
    playTone({
      freq: 520,
      endFreq: 210,
      type: 'triangle',
      startTime: t,
      duration: 0.42,
      volume: 0.14
    });
  }

  function playItemMagnet() {
    if (!seEnabled) return;
    const audio = ensureContext();
    if (!audio) return;
    const t = audio.currentTime;
    // ビリビリッと一気に吸い寄せる電磁シンセ
    playNoise(t, 0.12, 0.14, 3200, seGain);
    playTone({
      freq: 260,
      endFreq: 1040,
      type: 'sawtooth',
      startTime: t,
      duration: 0.22,
      volume: 0.18,
      filterFreq: 3600
    });
    [72, 76, 79, 84, 88].forEach((m, i) => {
      playTone({
        freq: midiToFreq(m),
        type: 'triangle',
        startTime: t + 0.06 + i * 0.035,
        duration: 0.28,
        volume: 0.18
      });
    });
  }

  function playScan() {
    if (!seEnabled) return;
    const audio = ensureContext();
    if (!audio) return;
    const t = audio.currentTime;
    // レーダースキャン音（ピピ・シュイーン♪）
    playTone({ freq: 880, type: 'sine', startTime: t, duration: 0.06, volume: 0.18 });
    playTone({ freq: 1174, type: 'sine', startTime: t + 0.07, duration: 0.06, volume: 0.18 });
    playTone({
      freq: 520,
      endFreq: 1560,
      type: 'triangle',
      startTime: t + 0.12,
      duration: 0.26,
      volume: 0.18,
      filterFreq: 6000
    });
  }

  function playBadge() {
    if (!seEnabled) return;
    const audio = ensureContext();
    if (!audio) return;
    const t = audio.currentTime;
    [72, 76, 79, 88].forEach((m, i) => {
      playTone({
        freq: midiToFreq(m),
        type: 'sine',
        startTime: t + i * 0.06,
        duration: 0.34,
        volume: 0.18
      });
    });
  }

  function playTimeWarn() {
    if (!seEnabled) return;
    const audio = ensureContext();
    if (!audio) return;
    playTone({
      freq: 880,
      endFreq: 740,
      type: 'triangle',
      startTime: audio.currentTime,
      duration: 0.07,
      volume: 0.16
    });
  }

  /**
   * ランクイン順位発表前のワクワク・ドラムロール（約0.9秒）
   */
  function playDrumroll() {
    if (!seEnabled) return;
    const audio = ensureContext();
    if (!audio) return;
    const t = audio.currentTime;
    const hits = 14;
    for (let i = 0; i < hits; i++) {
      const f = i / (hits - 1);
      const at = t + i * 0.062;
      // スネア風の軽いノイズ＋ピッチ上昇トーン
      playNoise(at, 0.038, 0.05 + f * 0.11, 1600 + f * 1200, seGain);
      playTone({
        freq: 220 + f * 240,
        type: 'triangle',
        startTime: at,
        duration: 0.055,
        volume: 0.07 + f * 0.11,
        filterFreq: 2200
      });
    }
  }

  /**
   * ランクイン確定ファンファーレ（1位 / 2〜3位 / 4〜10位で豪華さが変化）
   * @param {number} place 1〜10 の順位
   */
  function playRankIn(place) {
    if (!seEnabled) return;
    const audio = ensureContext();
    if (!audio) return;
    const t = audio.currentTime;

    if (place === 1) {
      // 1位：王者のグランドファンファーレ！
      const seq = [
        { m: 72, at: 0.00, d: 0.12 },
        { m: 72, at: 0.11, d: 0.10 },
        { m: 72, at: 0.21, d: 0.12 },
        { m: 76, at: 0.33, d: 0.18 },
        { m: 79, at: 0.50, d: 0.16 },
        { m: 84, at: 0.66, d: 0.72 }
      ];
      seq.forEach((n) => {
        playTone({ freq: midiToFreq(n.m), type: 'triangle', startTime: t + n.at, duration: n.d + 0.1, volume: 0.28, filterFreq: 5200 });
        playTone({ freq: midiToFreq(n.m - 12), type: 'sine', startTime: t + n.at, duration: n.d + 0.08, volume: 0.16 });
      });
      // キラキラ和音＋ハープアルペジオ
      [76, 79, 84, 88, 91, 96].forEach((m, i) => {
        playTone({ freq: midiToFreq(m), type: 'sine', startTime: t + 0.66 + i * 0.045, duration: 0.65, volume: 0.15 });
      });
      playNoise(t + 0.66, 0.22, 0.09, 4200, seGain);
    } else if (place <= 3) {
      // 2〜3位：表彰台ファンファーレ！
      const seq = [
        { m: 67, at: 0.00, d: 0.11 },
        { m: 72, at: 0.10, d: 0.11 },
        { m: 76, at: 0.20, d: 0.12 },
        { m: 79, at: 0.32, d: 0.15 },
        { m: 84, at: 0.46, d: 0.52 }
      ];
      seq.forEach((n) => {
        playTone({ freq: midiToFreq(n.m), type: 'triangle', startTime: t + n.at, duration: n.d + 0.08, volume: 0.25 });
      });
      [76, 79, 88].forEach((m, i) => {
        playTone({ freq: midiToFreq(m), type: 'sine', startTime: t + 0.46 + i * 0.04, duration: 0.48, volume: 0.14 });
      });
    } else {
      // 4〜10位：ポップなランクインジングル
      [72, 76, 79, 84].forEach((m, i) => {
        playTone({ freq: midiToFreq(m), type: 'triangle', startTime: t + i * 0.075, duration: 0.34, volume: 0.22 });
        playTone({ freq: midiToFreq(m + 12), type: 'sine', startTime: t + i * 0.075 + 0.02, duration: 0.26, volume: 0.09 });
      });
    }
  }

  /**
   * ランキング登録完了のキラリン決定音
   */
  function playRankSave() {
    if (!seEnabled) return;
    const audio = ensureContext();
    if (!audio) return;
    const t = audio.currentTime;
    [72, 79, 84, 88, 96].forEach((m, i) => {
      playTone({ freq: midiToFreq(m), type: i % 2 === 0 ? 'triangle' : 'sine', startTime: t + i * 0.045, duration: 0.36, volume: 0.2 });
    });
    playNoise(t, 0.08, 0.07, 4800, seGain);
  }

  /**
   * 打ち上げ花火のポップな炸裂音
   */
  function playFireworkPop() {
    if (!seEnabled) return;
    const audio = ensureContext();
    if (!audio) return;
    const t = audio.currentTime;
    playNoise(t, 0.14, 0.075, 2200, seGain);
    playTone({ freq: 240, endFreq: 75, type: 'sine', startTime: t, duration: 0.13, volume: 0.14 });
    playTone({ freq: 1180 + Math.random() * 480, type: 'sine', startTime: t + 0.03, duration: 0.18, volume: 0.08 });
  }

  function playFever() {
    if (!seEnabled) return;
    const audio = ensureContext();
    if (!audio) return;
    const t = audio.currentTime;
    [60, 64, 67, 72, 76, 79, 84].forEach((m, i) => {
      playTone({
        freq: midiToFreq(m),
        type: i % 2 === 0 ? 'triangle' : 'sine',
        startTime: t + i * 0.048,
        duration: 0.36,
        volume: 0.22
      });
    });
  }

  function playStageUp() {
    if (!seEnabled) return;
    const audio = ensureContext();
    if (!audio) return;
    const t = audio.currentTime;
    [64, 67, 72, 76].forEach((m, i) => {
      playTone({
        freq: midiToFreq(m),
        type: 'triangle',
        startTime: t + i * 0.07,
        duration: 0.28,
        volume: 0.2
      });
    });
  }

  function playCountdown(num) {
    if (!seEnabled) return;
    const audio = ensureContext();
    if (!audio) return;
    const t = audio.currentTime;
    if (num > 0) {
      playTone({
        freq: midiToFreq(67),
        type: 'triangle',
        startTime: t,
        duration: 0.14,
        volume: 0.24
      });
    } else {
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

    const isAnother = bgmStyle === 'another';
    const melArr = isAnother ? ANOTHER_MELODY : POP_MELODY;
    const bassArr = isAnother ? ANOTHER_BASS : POP_BASS;
    const chordArr = isAnother ? ANOTHER_CHORDS : POP_CHORDS;

    const mel = melArr[step % melArr.length];
    const bass = bassArr[step % bassArr.length];
    const bar = Math.floor((step % 64) / 8);

    if (mel > 0) {
      playTone({
        freq: midiToFreq(mel),
        type: isAnother && !slowMode ? 'square' : 'triangle',
        startTime: time,
        duration: stepDur * (slowMode ? 1.8 : 1.35),
        attack: 0.008,
        volume: isAnother && !slowMode ? 0.14 : 0.35,
        filterFreq: slowMode ? 1600 : (feverMode ? 4800 : (isAnother ? 2400 : 3200)),
        dest: bgmGain
      });
    }

    if (bass > 0) {
      playTone({
        freq: midiToFreq(bass),
        type: isAnother ? 'triangle' : 'sine',
        startTime: time,
        duration: stepDur * 1.15,
        attack: 0.006,
        volume: isAnother ? 0.32 : 0.44,
        filterFreq: slowMode ? 650 : 950,
        dest: bgmGain
      });
    }

    const beatInBar = step % 8;
    if (beatInBar === 0 || beatInBar === 4 || (isAnother && beatInBar === 6)) {
      playTone({
        freq: isAnother ? 135 : 120,
        endFreq: 46,
        type: 'sine',
        startTime: time,
        duration: 0.085,
        attack: 0.002,
        volume: slowMode ? 0.18 : 0.32,
        filterFreq: 400,
        dest: bgmGain
      });
    }
    if (beatInBar % 2 === 1 && !slowMode) {
      playNoise(time, 0.03, feverMode ? 0.14 : (isAnother ? 0.11 : 0.08), 6500, bgmGain);
    }

    if (feverMode || slowMode) {
      const chord = chordArr[bar % chordArr.length];
      const n1 = chord[(step * 2) % chord.length];
      const n2 = chord[(step * 2 + 1) % chord.length];
      playTone({
        freq: midiToFreq(n1 + 12),
        type: 'sine',
        startTime: time,
        duration: stepDur * (slowMode ? 1.2 : 0.65),
        volume: slowMode ? 0.09 : 0.12,
        dest: bgmGain
      });
      if (feverMode) {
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
  }

  function bgmTick() {
    if (!bgmPlaying || !ctx) return;
    let bpm = bgmStyle === 'another' ? 130 : 122;
    if (feverMode) bpm += 14;
    if (slowMode) bpm = Math.round(bpm * 0.72);

    const stepDur = 60 / bpm / 2;
    const lookAhead = 0.14;

    while (nextNoteTime < ctx.currentTime + lookAhead) {
      scheduleBgmStep(bgmStep, nextNoteTime, stepDur);
      nextNoteTime += stepDur;
      bgmStep = (bgmStep + 1) % 64;
    }
  }

  function startBgm() {
    const audio = ensureContext();
    if (!audio || bgmPlaying) return;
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

  function setSlow(isSlow) {
    slowMode = Boolean(isSlow);
  }

  function setBgmStyle(style) {
    bgmStyle = style === 'another' ? 'another' : 'pop';
  }

  function toggleSe() {
    seEnabled = !seEnabled;
    if (seGain && ctx) {
      seGain.gain.setTargetAtTime(seEnabled ? 0.9 : 0, ctx.currentTime, 0.02);
    }
    try { localStorage.setItem('pc_se_enabled', seEnabled ? '1' : '0'); } catch (_) {}
    if (seEnabled) playUiClick();
    return seEnabled;
  }

  function toggleBgm() {
    bgmEnabled = !bgmEnabled;
    if (bgmGain && ctx) {
      bgmGain.gain.setTargetAtTime(bgmEnabled ? 0.23 : 0, ctx.currentTime, 0.04);
    }
    try { localStorage.setItem('pc_bgm_enabled', bgmEnabled ? '1' : '0'); } catch (_) {}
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
    setSlow,
    setBgmStyle,
    playUiClick,
    playSpawn,
    playCatch,
    playPass,
    playWrongComposite,
    playMissedPrime,
    playGoldBonus,
    playChallengeWin,
    playItemHeart,
    playItemSlow,
    playItemMagnet,
    playScan,
    playBadge,
    playTimeWarn,
    playDrumroll,
    playRankIn,
    playRankSave,
    playFireworkPop,
    playFever,
    playStageUp,
    playCountdown,
    playClear,
    playGameOver
  };
})(window);
