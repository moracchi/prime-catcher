/**
 * 素数をつかまえろ！Another — 数学ロジック＆出題モジュール
 * 素数判定、素因数分解、最小約数ヒント、特別な素数の豆知識、
 * 通常ランダム＆Anotherひっかけ道場の出題器を提供します。
 */
(function (global) {
  'use strict';

  const PC = (global.PrimeCatcher = global.PrimeCatcher || {});

  // メルセンヌ素数（2^p - 1 の形）
  const MERSENNE_PRIMES = new Set([3, 7, 31, 127, 8191]);
  // フェルマー素数（2^(2^n) + 1 の形）
  const FERMAT_PRIMES = new Set([3, 5, 17, 257, 65537]);
  // 素数っぽく見える有名な「ひっかけ合成数」
  const FAMOUS_TRAPS = new Set([
    21, 27, 33, 39, 49, 51, 57, 63, 69, 77, 81, 87, 91, 93, 99,
    111, 117, 119, 121, 123, 129, 133, 141, 143, 147, 153, 159,
    161, 169, 171, 177, 183, 187, 189, 201, 203, 207, 209, 213,
    217, 219, 221, 231, 237, 247, 249, 253, 259, 267, 273, 287,
    289, 291, 299, 301, 319, 323, 329, 341, 343, 361, 371, 377,
    391, 403, 407, 413, 437, 451, 469, 473, 481, 493, 511, 527,
    529, 533, 551, 559, 561, 589, 611, 629, 667, 689, 697, 703,
    713, 731, 767, 779, 793, 817, 841, 851, 871, 899, 901, 913,
    923, 943, 949, 961, 989
  ]);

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
   * 2以上の整数 n の最小の素因数を返す（ヒントスキャン用）
   * 素数の場合は n 自身を返す
   * @param {number} n 2以上の整数
   * @returns {number}
   */
  function smallestFactor(n) {
    if (!Number.isInteger(n) || n < 2) return n;
    if (n % 2 === 0) return 2;
    if (n % 3 === 0) return 3;
    for (let i = 5; i * i <= n; i += 6) {
      if (n % i === 0) return i;
      if (n % (i + 2) === 0) return i + 2;
    }
    return n;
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
   * 合成数を演出用に最大4個のピースに分割する
   * @param {number} n 合成数
   * @returns {number[]} 分裂させるピースの配列
   */
  function getSplitPieces(n) {
    const f = factorize(n);
    if (f.length <= 4) return f;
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
   * 2桁以上の回文素数かどうか
   * @param {number} n 整数
   * @returns {boolean}
   */
  function isPalindromePrime(n) {
    if (n < 11 || !isPrime(n)) return false;
    const s = String(n);
    return s === s.split('').reverse().join('');
  }

  /**
   * CHANCE（あやしい数チャレンジ）カードに向く数かどうか
   * 素数・合成数の両方を対象にするためネタバレしません
   * @param {number} n 整数
   * @returns {boolean}
   */
  function isChallengeCandidate(n) {
    if (n < 19) return false;
    if (n % 2 === 0 || n % 5 === 0) return false;
    return isPrime(n) || FAMOUS_TRAPS.has(n) || (n >= 27 && !isPrime(n));
  }

  /**
   * 特別な素数のタグ・豆知識を返す
   * @param {number} n 捕まえた素数
   * @param {number|null} prevCaughtPrime 直前に捕まえた素数
   * @returns {{ tag: string, note: string, special: boolean, isTwin?: boolean } | null}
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
        special: true,
        isTwin: true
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
    if (n === 577 || n === 757) {
      return {
        tag: '✨ レアそすう！',
        note: `${n}は 57に にてるけど ほんものの そすう！`,
        special: true
      };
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
      return `57 = ${expr}（グロタンディークそすう…じつは ごうせいすう！）`;
    }
    if (n === 91) {
      return `91 = ${expr}（7のだんの さいきょう ひっかけ！）`;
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
    if (n === 119) {
      return `119 = ${expr}（7×17！ 119ばん に ちゅうい！）`;
    }
    if (n === 143) {
      return `143 = ${expr}（11×13 の ふたごのかけざん！）`;
    }
    if (n === 221) {
      return `221 = ${expr}（13×17！ つよい ひっかけだ！）`;
    }
    if (n === 561) {
      return `561 = ${expr}（有名な カーマイケル数！）`;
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
   * @param {number} maxN 上限（50, 100, 300, 1000）
   */
  function createRandomGenerator(maxN) {
    const primes = [];
    const trickyComposites = []; // 偶数でも5の倍数でもない合成数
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

  /**
   * Another ひっかけ道場用の出題器を作成する
   * 偶数・5の倍数を除外し、奇数素数と有名なひっかけ合成数ばかりが出題されます！
   * @param {number} maxN 上限（100, 300, 1000）
   */
  function createDojoGenerator(maxN) {
    const oddPrimes = [];
    const famousTraps = [];
    const otherOddComposites = [];

    for (let n = 7; n <= maxN; n += 2) {
      if (n % 5 === 0) continue;
      if (isPrime(n)) {
        oddPrimes.push(n);
      } else if (FAMOUS_TRAPS.has(n)) {
        famousTraps.push(n);
      } else {
        otherOddComposites.push(n);
      }
    }

    const recent = [];
    const maxRecent = Math.min(20, Math.floor((oddPrimes.length + famousTraps.length) * 0.4));
    let count = 0;

    function pickFrom(pool) {
      if (pool.length === 0) return 57;
      for (let tries = 0; tries < 24; tries++) {
        let idx;
        if (count < 8 && maxN > 100 && Math.random() < 0.6) {
          idx = Math.floor(Math.pow(Math.random(), 1.7) * pool.length);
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
        if (r < 0.48) {
          chosen = pickFrom(oddPrimes);
        } else if (r < 0.88 && famousTraps.length > 0) {
          chosen = pickFrom(famousTraps);
        } else if (otherOddComposites.length > 0) {
          chosen = pickFrom(otherOddComposites);
        } else {
          chosen = pickFrom(famousTraps);
        }
        recent.push(chosen);
        if (recent.length > maxRecent) recent.shift();
        return chosen;
      }
    };
  }

  PC.Math = {
    isPrime,
    smallestFactor,
    factorize,
    formatFactors,
    getSplitPieces,
    isPalindromePrime,
    isChallengeCandidate,
    isFamousTrap: (n) => FAMOUS_TRAPS.has(n),
    getPrimeTrivia,
    getCompositeHint,
    getPrimesUpTo,
    createRandomGenerator,
    createDojoGenerator
  };
})(window);
