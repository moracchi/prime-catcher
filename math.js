/**
 * けんちゃんの 素数を捕まえろ！ — 数学ロジック＆出題モジュール
 * 素数判定、素因数分解、特別な素数の豆知識、バランス調整済みランダム出題を提供します。
 */
(function (global) {
  'use strict';

  const PC = (global.PrimeCatcher = global.PrimeCatcher || {});

  // メルセンヌ素数（2^p - 1 の形）
  const MERSENNE_PRIMES = new Set([3, 7, 31, 127, 8191]);
  // フェルマー素数（2^(2^n) + 1 の形）
  const FERMAT_PRIMES = new Set([3, 5, 17, 257, 65537]);
  // 素数判定キャッシュ
  const primeCache = new Map();

  /**
   * 整数 n が素数かどうかを判定する
   * @param {number} n 判定したい整数
   * @returns {boolean} 素数なら true
   */
  function isPrime(n) {
    if (!Number.isInteger(n) || n < 2) return false;
    if (primeCache.has(n)) return primeCache.get(n);

    let result = true;
    if (n === 2 || n === 3) {
      result = true;
    } else if (n % 2 === 0 || n % 3 === 0) {
      result = false;
    } else {
      for (let i = 5; i * i <= n; i += 6) {
        if (n % i === 0 || n % (i + 2) === 0) {
          result = false;
          break;
        }
      }
    }
    if (n <= 10000) primeCache.set(n, result);
    return result;
  }

  /**
   * 2以上の整数 n を素因数分解し、昇順の配列で返す
   * 例: 12 -> [2, 2, 3]
   * @param {number} n 分解する整数
   * @returns {number[]} 素因数の配列
   */
  function factorize(n) {
    const factors = [];
    if (!Number.isInteger(n) || n < 2) return factors;
    let rem = n;
    while (rem % 2 === 0) {
      factors.push(2);
      rem /= 2;
    }
    while (rem % 3 === 0) {
      factors.push(3);
      rem /= 3;
    }
    for (let i = 5; i * i <= rem; i += 6) {
      while (rem % i === 0) {
        factors.push(i);
        rem /= i;
      }
      while (rem % (i + 2) === 0) {
        factors.push(i + 2);
        rem /= i + 2;
      }
    }
    if (rem > 1) factors.push(rem);
    return factors;
  }

  /**
   * 素因数分解を見やすい掛け算文字列にする
   * 例: 12 -> "2×2×3"
   * @param {number} n 合成数
   * @returns {string} 掛け算の式
   */
  function formatFactors(n) {
    const f = factorize(n);
    if (f.length <= 1) return String(n);
    return f.join('×');
  }

  /**
   * 合成数を2つの分かりやすい約数のペアに分ける（演出用）
   * 例: 12 -> [3, 4], 91 -> [7, 13]
   * @param {number} n 合成数
   * @returns {number[]} 分裂させるピースの配列
   */
  function getSplitPieces(n) {
    const f = factorize(n);
    if (f.length <= 4) return f;
    // 因数が多すぎる場合は見やすさのため最大4個にまとめる
    const pieces = [...f];
    while (pieces.length > 4) {
      const a = pieces.shift();
      const b = pieces.shift();
      pieces.push(a * b);
      pieces.sort((x, y) => x - y);
    }
    return pieces;
  }

  /**
   * 回文数かどうか（2桁以上、または1桁指定）
   * @param {number} n 整数
   * @returns {boolean}
   */
  function isPalindromePrime(n) {
    if (n < 11 || !isPrime(n)) return false;
    const s = String(n);
    return s === s.split('').reverse().join('');
  }

  /**
   * 特別な素数のタグ・豆知識を返す
   * @param {number} n 捕まえた素数
   * @param {number|null} prevCaughtPrime 直前に捕まえた素数
   * @returns {{ tag: string, note: string, special: boolean } | null}
   */
  function getPrimeTrivia(n, prevCaughtPrime) {
    if (!isPrime(n)) return null;

    if (n === 2) {
      return {
        tag: '👑 ただひとつのぐうすう！',
        note: '2は ぐうすうで ただひとつの そすうだよ！',
        special: true
      };
    }
    if (prevCaughtPrime !== null && Math.abs(n - prevCaughtPrime) === 2) {
      const low = Math.min(n, prevCaughtPrime);
      const high = Math.max(n, prevCaughtPrime);
      return {
        tag: '👯 ふたごそすう！',
        note: `${low}と${high}は さ(差)が2の ふたごそすう！`,
        special: true
      };
    }
    if (n === 5) {
      return {
        tag: '✨ 1のくらいが5！',
        note: '1のくらいが5の そすうは 5だけだよ！',
        special: true
      };
    }
    if (MERSENNE_PRIMES.has(n)) {
      return {
        tag: '🌟 メルセンヌそすう！',
        note: `${n}は 2をなんかいもかけて 1ひいた すごいそすう！`,
        special: true
      };
    }
    if (isPalindromePrime(n)) {
      return {
        tag: '🪞 かいぶんそすう！',
        note: `${n}は ぎゃくから よんでも おなじ そすう！`,
        special: true
      };
    }
    if (FERMAT_PRIMES.has(n)) {
      return {
        tag: '💎 フェルマーそすう！',
        note: `${n}は めずらしい フェルマーそすうだよ！`,
        special: true
      };
    }
    if (n === 37 || n === 73) {
      return {
        tag: '🔄 ミラーそすう！',
        note: `${n}は ひっくりかえした ${n === 37 ? 73 : 37}も そすう！`,
        special: true
      };
    }
    if (n === 97) {
      return {
        tag: '🏆 2けた さいだい！',
        note: '97は 2けたで いちばん おおきい そすう！',
        special: true
      };
    }
    if (n === 997) {
      return {
        tag: '🏆 3けた さいだい！',
        note: '997は 3けたで いちばん おおきい そすう！',
        special: true
      };
    }
    // 双子素数の片割れか（豆知識としてさりげなく）
    if (isPrime(n - 2) || isPrime(n + 2)) {
      return null;
    }
    return null;
  }

  /**
   * 合成数ミス時のやさしいひとことコメントを生成する
   * @param {number} n 合成数
   * @returns {string}
   */
  function getCompositeHint(n) {
    const expr = formatFactors(n);
    if (n === 57) {
      return `57 = ${expr}（ひっかけで ゆうめい！）`;
    }
    if (n === 91) {
      return `91 = ${expr}（7のだんに きをつけて！）`;
    }
    if (n === 51) {
      return `51 = ${expr}（5+1=6 だから 3でわれる！）`;
    }
    if (n === 87) {
      return `87 = ${expr}（8+7=15 だから 3でわれる！）`;
    }
    if (n === 111) {
      return `111 = ${expr}（1+1+1=3 だから 3でわれる！）`;
    }
    const root = Math.round(Math.sqrt(n));
    if (root * root === n && isPrime(root)) {
      return `${n} = ${root}×${root}（そすうの 2じょう！）`;
    }
    if (n % 2 === 0) {
      return `${n} = ${expr}（ぐうすう だよ！）`;
    }
    if (n % 5 === 0) {
      return `${n} = ${expr}（5で われるよ！）`;
    }
    if (n % 3 === 0) {
      return `${n} = ${expr}（3で われるよ！）`;
    }
    return `${n} = ${expr}`;
  }

  /**
   * 指定範囲 [2, maxN] のすべての素数配列を返す
   * @param {number} maxN 上限値
   * @returns {number[]}
   */
  function getPrimesUpTo(maxN) {
    const list = [];
    for (let i = 2; i <= maxN; i++) {
      if (isPrime(i)) list.push(i);
    }
    return list;
  }

  /**
   * ランダムモード用のスマート出題器を作成する
   * 素数・ひっかけ合成数（2でも5でも割れない奇数）・やさしい合成数を
   * 難易度に応じて気持ちよくミックスします。
   * @param {number} maxN 上限（50, 100, 300, 1000）
   */
  function createRandomGenerator(maxN) {
    const primes = [];
    const trickyComposites = []; // 偶数でも5の倍数でもない合成数（9, 15, 21, 51, 57, 91...）
    const easyComposites = [];   // 偶数や5の倍数の合成数

    for (let n = 2; n <= maxN; n++) {
      if (isPrime(n)) {
        primes.push(n);
      } else if (n % 2 !== 0 && n % 5 !== 0) {
        trickyComposites.push(n);
      } else {
        easyComposites.push(n);
      }
    }

    // 範囲別の出現比率
    let primeRatio = 0.43;
    let trickyRatio = 0.25;
    if (maxN >= 100 && maxN < 300) {
      primeRatio = 0.42;
      trickyRatio = 0.34;
    } else if (maxN >= 300 && maxN < 1000) {
      primeRatio = 0.40;
      trickyRatio = 0.40;
    } else if (maxN >= 1000) {
      primeRatio = 0.38;
      trickyRatio = 0.44;
    }

    const recent = [];
    const maxRecent = Math.min(18, Math.floor(maxN * 0.3));
    let count = 0;

    function pickFrom(pool) {
      if (pool.length === 0) return 2;
      for (let tries = 0; tries < 20; tries++) {
        // 序盤はやや小さめの数が出やすいように優しくする
        let idx;
        if (count < 10 && maxN > 50 && Math.random() < 0.65) {
          idx = Math.floor(Math.pow(Math.random(), 1.8) * pool.length);
        } else {
          idx = Math.floor(Math.random() * pool.length);
        }
        const val = pool[idx];
        if (!recent.includes(val)) return val;
      }
      return pool[Math.floor(Math.random() * pool.length)];
    }

    return {
      next() {
        count++;
        const r = Math.random();
        let chosen;
        if (r < primeRatio) {
          chosen = pickFrom(primes);
        } else if (r < primeRatio + trickyRatio && trickyComposites.length > 0) {
          chosen = pickFrom(trickyComposites);
        } else {
          chosen = pickFrom(easyComposites);
        }
        recent.push(chosen);
        if (recent.length > maxRecent) recent.shift();
        return chosen;
      }
    };
  }

  PC.Math = {
    isPrime,
    factorize,
    formatFactors,
    getSplitPieces,
    isPalindromePrime,
    getPrimeTrivia,
    getCompositeHint,
    getPrimesUpTo,
    createRandomGenerator
  };
})(window);
