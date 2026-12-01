// =====================================================================
// 🎶 音楽（ファイルを使わず、ブラウザの中で作るオリジナル曲）
//   Music.compose(曲) で「いつ・どの楽器が・どの音を鳴らすか」の一覧を作り、Music.play() で鳴らす
//   曲: 田植えマーチ（march）・コーラのあわ（cola）・シークレット・ラッシュ（secret）・稲むら祭り（matsuri）・ネオン・チャージ（neon）。ランダム曲も作れる
//   🎶 2026-11-30: 雨あがりのカフェ（lofi）・ピコピコ大冒険（chip）・いなむーロック（rock）・流れ星トランス（trance）を足した
//   🎻 2026-11-29: 曲ごとに楽器を増やした（グロッケン・クラリネット・エレピ・ギター・琴・三味線・締太鼓・鉦・アルペジオ・ストリングス など）。
//      増やした楽器は extra / leadExtra で足す（メロディとドラムの音は前と同じなので、リズムの譜面は変わらない）。
//      鳴らすときは、楽器ごとの道（左右・残響・やまびこ）を通して、最後にまとめて音の大きさをそろえる（mixer）
//   リズムの譜面は Music.chart(曲, 難しさ) で、曲のメロディ・ドラムの音に合わせて作る
//   BGM: ほかのゲームやホームで流す（はじめはOFF。設定の「BGM」でON・大きさ）。保存は inamu_bgm
//   sfx.js（SoundManager）の後に読み込む
// =====================================================================
(function () {
    'use strict';
    const SCALES = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], yo: [0, 2, 5, 7, 9] }; // yo: 和風の5つの音（ヨナ抜き）
    // コード進行（音階の何番目の音から作る和音か）
    const PROGS = {
        major: { A: [0, 4, 5, 3], B: [5, 3, 0, 4], C: [3, 4, 2, 5] },
        minor: { A: [0, 5, 2, 6], B: [3, 0, 6, 2], C: [5, 6, 4, 4] },
        yo: { A: [0, 3, 0, 4], B: [3, 2, 0, 1], C: [1, 3, 4, 0] }
    };
    function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
    const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

    // ---------------- 曲の形（スタイル） ----------------
    // drums(add, info): add(step, { ch, v }) でドラムを置く。info = { sec, b, n, fill, first }
    const STYLES = {
        march: {
            lo: 0, hi: 11, start: 4, leadOct: 0,
            rhythms: [[[0, 4], [4, 2], [6, 2], [8, 4], [12, 4]], [[0, 2], [2, 2], [4, 4], [8, 2], [10, 2], [12, 4]], [[0, 6], [6, 2], [8, 4], [12, 2], [14, 2]], [[0, 4], [4, 4], [8, 2], [10, 2], [12, 4]]],
            end: [[0, 4], [4, 4], [8, 8]],
            drums(add, i) {
                if (i.sec === 'outro') { add(0, { ch: 'kick' }); add(0, { ch: 'crash' }); return; }
                add(0, { ch: 'kick' }); add(8, { ch: 'kick' });
                if (i.sec !== 'intro' || i.b > 0) { add(4, { ch: 'snare' }); add(12, { ch: 'snare' }); }
                for (let s = 0; s < 16; s += 2) add(s, { ch: 'hat', v: s % 4 ? 0.6 : 1 });
                if (i.first && i.sec !== 'intro') add(0, { ch: 'crash' });
                if (i.fill) for (let s = 8; s < 16; s++) add(s, { ch: 'snare', v: 0.35 + (s - 8) * 0.08 });
            },
            bass: [[0, 'r', 3], [4, 'f', 3], [8, 'r', 3], [12, 't', 2], [14, 'a', 2, 0.8]],
            bassB: [[0, 'r', 2], [2, 'f', 2, 0.8], [4, 'o', 2], [6, 'f', 2, 0.8], [8, 'r', 2], [10, 't', 2, 0.8], [12, 'f', 2], [14, 'a', 2, 0.8]],
            chord: { at: [2, 6, 10, 14], len: 1 }
        },
        cola: {
            lo: 0, hi: 11, start: 2, leadOct: 0,
            rhythms: [[[0, 3], [3, 3], [6, 2], [8, 2], [10, 3], [13, 3]], [[0, 2], [2, 1], [3, 3], [8, 4], [12, 2], [14, 2]], [[0, 3], [3, 3], [6, 4], [10, 2], [12, 4]], [[2, 2], [4, 2], [6, 2], [8, 3], [11, 5]]],
            end: [[0, 3], [3, 3], [6, 10]],
            drums(add, i) {
                if (i.sec === 'outro') { add(0, { ch: 'kick' }); add(0, { ch: 'crash' }); return; }
                add(0, { ch: 'kick' }); add(6, { ch: 'kick', v: 0.7 }); add(10, { ch: 'kick', v: 0.8 });
                if (i.sec !== 'intro') { add(4, { ch: 'snare' }); add(12, { ch: 'snare' }); add(4, { ch: 'clap' }); add(12, { ch: 'clap' }); }
                [2, 6, 10, 14].forEach(s => add(s, { ch: 'hat', v: 1, open: true }));
                [0, 4, 8, 12, 15].forEach(s => add(s, { ch: 'hat', v: 0.45 }));
                if (i.first && i.sec !== 'intro') add(0, { ch: 'crash' });
                if (i.fill) [12, 13, 14, 15].forEach((s, k) => add(s, { ch: 'snare', v: 0.5 + k * 0.12 }));
            },
            bass: [[0, 'r', 3], [3, 'r', 1, 0.7], [4, 'o', 2], [6, 'r', 2], [8, 'f', 2], [10, 'o', 1, 0.7], [11, 'r', 2], [14, 'a', 2, 0.8]],
            bassB: [[0, 'r', 2], [2, 'o', 1, 0.7], [3, 'r', 1], [4, 't', 2], [6, 'f', 1, 0.8], [7, 'o', 1, 0.7], [8, 'r', 2], [10, 's', 2, 0.8], [12, 'f', 2], [14, 'a', 1, 0.8], [15, 'o', 1, 0.7]],
            chord: { at: [0], len: 16, pad: true, stab: [6, 14] }
        },
        secret: {
            lo: 0, hi: 11, start: 4, leadOct: 12,
            rhythms: [[[0, 2], [2, 2], [4, 1], [5, 1], [6, 2], [8, 2], [10, 2], [12, 1], [13, 1], [14, 2]], [[0, 3], [3, 3], [6, 2], [8, 6], [14, 2]], [[0, 2], [2, 2], [4, 2], [6, 2], [8, 3], [11, 3], [14, 2]], [[0, 4], [4, 2], [6, 2], [8, 2], [10, 1], [11, 1], [12, 4]]],
            end: [[0, 2], [2, 2], [4, 2], [6, 2], [8, 8]],
            drums(add, i) {
                if (i.sec === 'outro') { add(0, { ch: 'kick' }); add(0, { ch: 'crash' }); return; }
                for (let s = 0; s < 16; s++) add(s, { ch: 'hat', v: s % 2 ? 0.35 : 0.8 });
                if (i.sec === 'intro' && i.b < 2) return;
                add(0, { ch: 'kick' }); add(10, { ch: 'kick' }); if (i.b % 2) add(7, { ch: 'kick', v: 0.6 });
                add(4, { ch: 'snare' }); add(12, { ch: 'snare' });
                if (i.first && i.sec !== 'intro') add(0, { ch: 'crash' });
                if (i.fill) for (let s = 8; s < 16; s++) add(s, { ch: 'snare', v: 0.4 + (s - 8) * 0.07 });
            },
            bass: [[0, 'r', 2], [2, 'r', 2, 0.8], [4, 'o', 1], [6, 'r', 2, 0.8], [8, 'r', 2], [10, 'f', 2, 0.8], [12, 'r', 2], [14, 'a', 2, 0.8]],
            bassB: [[0, 'r', 1], [1, 'r', 1, 0.6], [2, 'o', 2], [4, 'r', 1], [5, 'r', 1, 0.6], [6, 'f', 2], [8, 'r', 1], [9, 'r', 1, 0.6], [10, 'o', 2], [12, 't', 2], [14, 'a', 2, 0.8]],
            chord: { at: [0], len: 16, pad: true }
        }
    };
    // 🏮 和風（太鼓・拍子木・琴のような音）と ⚡ テクノ（四つ打ち）
    STYLES.wa = {
        lo: 0, hi: 9, start: 4, leadOct: 0,
        rhythms: [[[0, 4], [4, 2], [6, 2], [8, 6], [14, 2]], [[0, 2], [2, 2], [4, 4], [8, 4], [12, 4]], [[0, 6], [6, 2], [8, 2], [10, 2], [12, 4]], [[0, 3], [3, 1], [4, 4], [8, 3], [11, 1], [12, 4]]],
        end: [[0, 4], [4, 4], [8, 8]],
        drums(add, i) {
            if (i.sec === 'outro') { add(0, { ch: 'taiko' }); add(0, { ch: 'crash' }); return; }
            add(0, { ch: 'taiko' }); add(8, { ch: 'taiko', v: 0.8 }); if (i.b % 2) add(14, { ch: 'taiko', v: 0.6 });
            [4, 12].forEach(s => add(s, { ch: 'wood' }));
            if (i.sec !== 'intro') [2, 6, 10, 14].forEach(s => add(s, { ch: 'wood', v: 0.45 }));
            if (i.first && i.sec !== 'intro') add(0, { ch: 'crash', v: 0.7 });
            if (i.fill) [12, 13, 14, 15].forEach((s, k) => add(s, { ch: 'taiko', v: 0.5 + k * 0.15 }));
        },
        bass: [[0, 'r', 6], [6, 'f', 2, 0.7], [8, 'o', 4], [12, 'f', 2, 0.8], [14, 'a', 2, 0.7]],
        bassB: [[0, 'r', 3], [3, 'r', 1, 0.6], [4, 'f', 4], [8, 'r', 3], [11, 'f', 1, 0.6], [12, 'o', 2], [14, 'a', 2, 0.8]],
        chord: { at: [0], len: 16, pad: true }
    };
    STYLES.neon = {
        lo: 0, hi: 11, start: 4, leadOct: 12,
        rhythms: [[[0, 1], [1, 1], [2, 1], [3, 1], [4, 2], [6, 2], [8, 1], [9, 1], [10, 2], [12, 2], [14, 2]], [[0, 2], [2, 2], [4, 2], [6, 2], [8, 4], [12, 2], [14, 2]], [[0, 3], [3, 3], [6, 2], [8, 3], [11, 3], [14, 2]], [[0, 2], [4, 2], [6, 2], [8, 2], [10, 2], [12, 4]]],
        end: [[0, 2], [2, 2], [4, 4], [8, 8]],
        drums(add, i) {
            if (i.sec === 'outro') { add(0, { ch: 'kick' }); add(0, { ch: 'crash' }); return; }
            [0, 4, 8, 12].forEach(s => add(s, { ch: 'kick' }));
            if (i.sec === 'intro' && i.b < 2) return;
            [4, 12].forEach(s => add(s, { ch: 'clap', v: 1.4 }));
            [2, 6, 10, 14].forEach(s => add(s, { ch: 'hat', v: 1, open: true }));
            for (let s = 1; s < 16; s += 2) add(s, { ch: 'hat', v: 0.3 });
            if (i.first && i.sec !== 'intro') add(0, { ch: 'crash' });
            if (i.fill) for (let s = 8; s < 16; s++) add(s, { ch: 'snare', v: 0.35 + (s - 8) * 0.08 });
        },
        bass: [[0, 'r', 1], [2, 'o', 2], [4, 'r', 1, 0.7], [6, 'o', 2], [8, 'r', 1], [10, 'o', 2], [12, 'f', 1, 0.7], [14, 'o', 2]],
        bassB: [[0, 'r', 1], [2, 'o', 1], [3, 'r', 1, 0.5], [4, 'r', 1], [6, 'o', 1], [8, 'r', 1], [10, 'o', 1], [11, 'f', 1, 0.5], [12, 't', 1], [14, 'o', 1], [15, 'a', 1, 0.6]],
        chord: { at: [3, 11], len: 1 }
    };
    // ================= 🎻 楽器（音色）と、増やすパート =================
    //   楽器: w 波の形・v 大きさ・a/d/s/r 音の形・oct 高さ（半音）・lp こもらせる・q 強調・fe [はじめ, 終わり, 秒] こもり方が変わる
    //         det [セント...] 少しずらした音を重ねる（厚くなる）・vib [速さ, 深さ(セント), かかるまで] ゆらす・fm [比, 深さ, 秒] 鐘やエレピの音
    //         dist ひずみ（ギター）・bend はじめに少し高い音から下がる・br 息の音
    //   mix: 楽器ごとの道。pan 左右・rv 残響・dl やまびこ・vol 大きさ。rev 残響全体
    //   extra(X, 小節): 小節ごとにパートを足す。leadExtra(X, メロディの音, 小節): メロディに合わせて足す
    const inSec = (bi, ...s) => s.includes(bi.sec);
    const main = bi => inSec(bi, 'A', 'B', 'C');
    Object.assign(STYLES.march, {
        inst: {
            lead: [{ w: 'sawtooth', det: [-6, 6], v: 0.032, fe: [700, 2600, 0.07], q: 1, a: 0.02, d: 0.15, s: 0.75, r: 0.08, vib: [5.2, 8, 0.25] }, { w: 'square', v: 0.01, oct: 12, lp: 2600, d: 0.1, s: 0.5, r: 0.05 }],
            bass: [{ w: 'triangle', v: 0.15, d: 0.12, s: 0.6, r: 0.06 }, { w: 'sawtooth', v: 0.022, lp: 420, d: 0.1, s: 0.5, r: 0.05 }],
            chord: [{ w: 'sawtooth', det: [-5, 5], v: 0.013, lp: 1300, a: 0.01, d: 0.08, s: 0.5, r: 0.05 }],
            bell: [{ w: 'sine', fm: [3.5, 1.2, 0.3], v: 0.032, d: 0.45, s: 0, r: 0.25 }],
            harm: [{ w: 'square', v: 0.014, lp: 1500, a: 0.02, d: 0.1, s: 0.8, r: 0.06, vib: [5, 6, 0.3] }],
            str: [{ w: 'sawtooth', det: [-8, 0, 8], v: 0.007, lp: 1800, a: 0.3, d: 0.3, s: 0.8, r: 0.4 }]
        },
        mix: { rev: 0.45, lead: { rv: 0.18 }, bell: { pan: 0.3, rv: 0.35, dl: 0.12 }, harm: { pan: -0.3, rv: 0.2 }, chord: { pan: 0.15, rv: 0.15 }, str: { pan: -0.1, rv: 0.45 }, bass: { rv: 0.05 }, snare: { rv: 0.12 }, ghost: { pan: 0.12, rv: 0.06 }, hat: { pan: 0.2 }, crash: { pan: -0.2, rv: 0.2 }, cym: { pan: 0.25, rv: 0.25 }, _: { rv: 0.12 } },
        extra(X, bi) {
            if (main(bi)) [3, 7, 10, 11, 15].forEach(s => X.add(bi, s, { ch: 'ghost', v: 0.28 }));       // 小太鼓のこまかい音（行進）
            if (inSec(bi, 'B', 'C', 'outro')) X.tones(bi, -12).forEach(m => X.add(bi, 0, { ch: 'str', midi: m, dur: X.barLen * 0.98 }));
            if (inSec(bi, 'C')) [0, 8].forEach(s => X.add(bi, s, { ch: 'cym', v: s ? 0.6 : 1 }));       // 合わせシンバル
            if (bi.sec === 'outro') X.tones(bi, 12).forEach((m, k) => X.add(bi, k, { ch: 'bell', midi: m, dur: 1 }));
        },
        leadExtra(X, e, bi) {
            if (inSec(bi, 'A', 'C') && (e.step % 4 === 0 || e.steps >= 4)) X.lead(e, 'bell', 12, { dur: Math.min(e.dur, 0.5), v: 0.9 });  // グロッケン
            if (inSec(bi, 'B', 'C')) X.lead(e, 'harm', 0, { third: true });                                                          // クラリネット（3度下）
        }
    });
    Object.assign(STYLES.cola, {
        inst: {
            lead: [{ w: 'square', v: 0.02, lp: 3000, d: 0.12, s: 0.5, r: 0.1, vib: [6, 10, 0.2] }, { w: 'triangle', v: 0.04, d: 0.15, s: 0.5, r: 0.12 }, { w: 'sine', v: 0.014, oct: 12, d: 0.08, s: 0.2, r: 0.1 }],
            bass: [{ w: 'sawtooth', v: 0.055, fe: [1400, 350, 0.12], q: 3, d: 0.1, s: 0.5, r: 0.04 }, { w: 'sine', v: 0.06, d: 0.15, s: 0.7, r: 0.05 }],
            chord: [{ w: 'sawtooth', det: [-9, 0, 9], v: 0.006, lp: 1500, a: 0.3, d: 0.4, s: 0.8, r: 0.5 }],
            stab: [{ w: 'sine', fm: [1, 1.6, 0.25], v: 0.026, d: 0.3, s: 0.2, r: 0.15, oct: 12 }],
            ep: [{ w: 'sine', fm: [1, 1.8, 0.3], v: 0.026, d: 0.35, s: 0.25, r: 0.2 }, { w: 'sine', fm: [14, 0.25, 0.05], v: 0.005, d: 0.05, s: 0, r: 0.05 }],
            arp: [{ w: 'sawtooth', v: 0.016, fe: [5000, 700, 0.15], q: 2, d: 0.12, s: 0, r: 0.06 }],
            bell: [{ w: 'sine', fm: [3.5, 1, 0.3], v: 0.022, d: 0.35, s: 0, r: 0.2 }]
        },
        mix: { rev: 0.45, lead: { rv: 0.2, dl: 0.12 }, ep: { pan: -0.3, rv: 0.2 }, arp: { pan: 0.35, rv: 0.15, dl: 0.3 }, chord: { rv: 0.4 }, stab: { pan: 0.2, rv: 0.2 }, bell: { pan: 0.3, rv: 0.35, dl: 0.2 }, shaker: { pan: 0.4 }, tamb: { pan: -0.35, rv: 0.1 }, hat: { pan: 0.15 }, clap: { rv: 0.15 }, _: { rv: 0.1 } },
        extra(X, bi) {
            if (main(bi)) {
                [[0, 1], [3, 0.7], [6, 0.8], [10, 0.7]].forEach(([s, v]) => X.tones(bi, 0).forEach(m => X.add(bi, s, { ch: 'ep', midi: m, dur: X.s16 * 2.5, v })));  // エレピ
                for (let s = 0; s < 16; s++) X.add(bi, s, { ch: 'shaker', v: s % 2 ? 0.5 : 0.9 });
            }
            if (inSec(bi, 'B', 'C')) { const T = X.tones(bi, 12).concat([X.deg(bi.c + 7) + 12]), pat = [0, 1, 2, 3, 2, 1, 2, 3]; const st = bi.sec === 'C' ? 1 : 2; for (let s = 0, k = 0; s < 16; s += st, k++) X.add(bi, s, { ch: 'arp', midi: T[pat[k % 8]], dur: X.s16 * 1.5, v: s % 4 ? 0.7 : 1 }); }
            if (inSec(bi, 'B')) [4, 12].forEach(s => X.add(bi, s, { ch: 'tamb' }));
            if (bi.sec === 'outro') X.tones(bi, 12).forEach((m, k) => X.add(bi, k * 2, { ch: 'bell', midi: m, dur: 1.2 }));
        },
        leadExtra(X, e, bi) { if (inSec(bi, 'B')) X.lead(e, 'bell', 12, { dur: Math.min(e.dur, 0.4), v: 0.6 }); }
    });
    Object.assign(STYLES.secret, {
        inst: {
            lead: [{ w: 'sawtooth', det: [-10, 10], v: 0.024, lp: 3200, q: 1, d: 0.08, s: 0.7, r: 0.06, vib: [6, 12, 0.18] }, { w: 'square', v: 0.011, oct: -12, lp: 1800, d: 0.08, s: 0.5, r: 0.05 }],
            bass: [{ w: 'sawtooth', v: 0.065, fe: [1100, 380, 0.1], q: 5, d: 0.12, s: 0.5, r: 0.04 }, { w: 'sine', v: 0.05, d: 0.12, s: 0.7, r: 0.04 }],
            chord: [{ w: 'sawtooth', det: [-12, 0, 12], v: 0.006, lp: 1400, a: 0.15, d: 0.3, s: 0.8, r: 0.35 }],
            gtr: [{ w: 'sawtooth', det: [-8, 8], v: 0.014, dist: 5, lp: 2400, d: 0.05, s: 0.6, r: 0.04 }],
            arp: [{ w: 'square', v: 0.011, lp: 4000, d: 0.05, s: 0.3, r: 0.03 }],
            str: [{ w: 'sawtooth', det: [-7, 7], v: 0.008, lp: 2200, a: 0.2, d: 0.3, s: 0.9, r: 0.4, vib: [5, 6, 0.4] }]
        },
        mix: { rev: 0.4, lead: { rv: 0.15, dl: 0.12 }, arp: { pan: 0.3, rv: 0.1, dl: 0.25 }, str: { pan: -0.2, rv: 0.4 }, chord: { rv: 0.3 }, ride: { pan: 0.3, rv: 0.1 }, tom: { rv: 0.2 }, riser: { rv: 0.3 }, hat: { pan: 0.2 }, _: { rv: 0.1 } },
        extra(X, bi) {
            const r = X.deg(bi.c) - 12;
            const pw = (s, dur, v) => [r, r + 7, r + 12].forEach((m, k) => X.add(bi, s, { ch: 'gtr', midi: m, dur, v: v * (k === 2 ? 0.6 : 1) }));   // パワーコード
            if (inSec(bi, 'A')) for (let s = 0; s < 16; s += 2) pw(s, X.s16 * 1.1, s % 4 ? 0.75 : 1);
            if (inSec(bi, 'B')) { pw(0, X.s16 * 7.5, 1); pw(8, X.s16 * 7.5, 0.9); }
            if (inSec(bi, 'B', 'C')) { X.tones(bi, -12).forEach(m => X.add(bi, 0, { ch: 'str', midi: m, dur: X.barLen * 0.98 })); const T = X.tones(bi, 12).concat([X.deg(bi.c + 7) + 12]); for (let s = 0; s < 16; s++) X.add(bi, s, { ch: 'arp', midi: T[s % 4], dur: X.s16 * 0.8, v: s % 4 ? 0.65 : 1 }); }
            if (inSec(bi, 'C')) [0, 4, 8, 12].forEach(s => X.add(bi, s, { ch: 'ride' }));
            if (bi.fill) [12, 13, 14, 15].forEach((s, k) => X.add(bi, s, { ch: 'tom', f: [220, 180, 150, 120][k] }));
            X.riser(bi, ['B', 'C']);
        }
    });
    Object.assign(STYLES.wa, {
        inst: {
            lead: [{ w: 'sine', v: 0.07, a: 0.04, d: 0.2, s: 0.6, r: 0.25, vib: [5.5, 18, 0.25], br: 0.25 }, { w: 'triangle', v: 0.018, oct: 12, a: 0.04, d: 0.15, s: 0.3, r: 0.2 }],
            bass: [{ w: 'sine', v: 0.14, d: 0.2, s: 0.6, r: 0.1 }, { w: 'triangle', v: 0.025, oct: 12, d: 0.1, s: 0.2, r: 0.05 }],
            chord: [{ w: 'sine', det: [-6, 6], v: 0.009, a: 0.4, d: 0.4, s: 0.9, r: 0.6 }, { w: 'triangle', v: 0.004, oct: 12, a: 0.5, d: 0.4, s: 0.8, r: 0.6 }],
            koto: [{ w: 'sawtooth', v: 0.022, fe: [4200, 900, 0.18], q: 1.5, d: 0.35, s: 0, r: 0.2, bend: 1.012 }, { w: 'triangle', v: 0.028, d: 0.4, s: 0, r: 0.2 }],
            shami: [{ w: 'sawtooth', v: 0.02, fe: [3000, 600, 0.07], q: 4, d: 0.12, s: 0, r: 0.06, bend: 1.02 }],
            harm: [{ w: 'sine', v: 0.028, a: 0.03, d: 0.15, s: 0.6, r: 0.2, vib: [6, 20, 0.2], br: 0.3 }]
        },
        mix: { rev: 0.6, lead: { rv: 0.35, dl: 0.1 }, koto: { pan: -0.3, rv: 0.35 }, shami: { pan: 0.3, rv: 0.15 }, harm: { pan: 0.2, rv: 0.4, dl: 0.15 }, chord: { rv: 0.5 }, shime: { pan: 0.25, rv: 0.1 }, kane: { pan: -0.2, rv: 0.3 }, taiko: { rv: 0.25 }, wood: { pan: -0.1, rv: 0.15 }, _: { rv: 0.15 } },
        extra(X, bi) {
            if (inSec(bi, 'A', 'C', 'intro')) { const pat = [0, 2, 4, 5, 4, 2, 1, 2]; for (let k = 0; k < 8; k++) X.add(bi, k * 2, { ch: 'koto', midi: X.deg(bi.c + pat[k]), dur: X.s16 * 3, v: k % 2 ? 0.7 : 1 }); }  // 琴
            if (inSec(bi, 'B')) [0, 3, 6, 8, 11, 14].forEach((s, k) => X.add(bi, s, { ch: 'shami', midi: X.deg(bi.c + (k % 2 ? 2 : 0)) - 12, dur: X.s16, v: k % 2 ? 0.7 : 1 }));  // 三味線
            if (main(bi)) { (bi.fill ? [2, 3, 6, 8, 9, 10, 11, 12, 13, 14, 15] : [2, 3, 6, 10, 11, 14]).forEach(s => X.add(bi, s, { ch: 'shime', v: s % 4 === 2 ? 0.9 : 0.6 })); }  // 締太鼓
            if (inSec(bi, 'B', 'C')) [0, 4, 8, 12].forEach((s, k) => X.add(bi, s, { ch: 'kane', v: [1, 0.5, 0.8, 0.5][k] })); else if (inSec(bi, 'A')) [0, 8].forEach(s => X.add(bi, s, { ch: 'kane', v: 0.7 }));  // 鉦
        },
        leadExtra(X, e, bi) { if (inSec(bi, 'B')) X.lead(e, 'harm', 12, { v: 0.7 }); }  // 篠笛（オクターブ上）
    });
    Object.assign(STYLES.neon, {
        inst: {
            lead: [{ w: 'sawtooth', det: [-15, -5, 5, 15], v: 0.02, lp: 4200, q: 1, d: 0.06, s: 0.6, r: 0.06 }, { w: 'square', v: 0.009, oct: 12, lp: 5000, d: 0.05, s: 0.3, r: 0.03 }],
            bass: [{ w: 'sawtooth', v: 0.055, fe: [2600, 260, 0.11], q: 11, d: 0.08, s: 0.4, r: 0.03 }, { w: 'sine', v: 0.05, oct: -12, d: 0.08, s: 0.6, r: 0.03 }],
            chord: [{ w: 'sawtooth', det: [-10, 10], v: 0.013, fe: [4000, 1200, 0.08], d: 0.06, s: 0.3, r: 0.06 }],
            pump: [{ w: 'sawtooth', det: [-12, 0, 12], v: 0.007, lp: 2000, a: 0.12, d: 0.1, s: 0.9, r: 0.04 }],
            arp: [{ w: 'square', v: 0.01, fe: [6000, 1500, 0.06], d: 0.05, s: 0.2, r: 0.03 }]
        },
        mix: { rev: 0.4, lead: { rv: 0.2, dl: 0.2 }, arp: { pan: 0.4, rv: 0.1, dl: 0.35 }, pump: { pan: -0.15, rv: 0.3 }, chord: { pan: 0.2, rv: 0.2 }, riser: { rv: 0.4 }, ride: { pan: 0.3, rv: 0.1 }, hat: { pan: 0.15 }, clap: { rv: 0.15 }, _: { rv: 0.1 } },
        extra(X, bi) {
            if (main(bi)) [0, 4, 8, 12].forEach(s => X.tones(bi, 0).forEach(m => X.add(bi, s, { ch: 'pump', midi: m, dur: X.beat * 0.85 })));   // キックに合わせて息をするパッド
            if (inSec(bi, 'B', 'C')) { const T = X.tones(bi, 12).concat([X.deg(bi.c + 7) + 12]); for (let s = 0; s < 16; s++) X.add(bi, s, { ch: 'arp', midi: T[s % 4] + (s >= 8 && bi.sec === 'C' ? 12 : 0), dur: X.s16 * 0.8, v: s % 4 ? 0.6 : 1 }); }
            if (inSec(bi, 'C')) [0, 4, 8, 12].forEach(s => X.add(bi, s, { ch: 'ride', v: 0.8 }));
            X.riser(bi, ['B', 'C']);
            if (bi.first && inSec(bi, 'B', 'C')) X.add(bi, 0, { ch: 'boom' });
        }
    });
    // ================= 🎶 新しい曲の形（2026-11-30） =================
    //   ☕ lofi（ゆったり・エレピ・レコードのぱちぱち）・👾 chip（ピコピコ・8ビットの太鼓 kit: 'chip'）・🎸 rock（ギター）・🌠 trance（キラキラ・盛り上がり）
    //   ドラムは譜面のために、ふつうの名前（kick・snare・hat・crash）で置く。音だけ inst.kit で変える
    STYLES.lofi = {
        lo: 0, hi: 9, start: 4, leadOct: 0,
        rhythms: [[[0, 3], [3, 3], [8, 2], [10, 6]], [[2, 2], [4, 4], [10, 2], [12, 4]], [[0, 4], [6, 2], [8, 4], [12, 2], [14, 2]], [[0, 2], [3, 3], [6, 6], [12, 4]]],
        end: [[0, 4], [4, 12]],
        drums(add, i) {
            if (i.sec === 'outro') { add(0, { ch: 'kick', v: 0.8 }); add(0, { ch: 'crash', v: 0.4 }); return; }
            for (let s = 0; s < 16; s += 2) add(s, { ch: 'hat', v: s % 4 ? 0.35 : 0.6 });
            if (i.sec === 'intro' && i.b === 0) return;
            add(0, { ch: 'kick' }); add(7, { ch: 'kick', v: 0.7 }); add(10, { ch: 'kick', v: 0.85 });
            add(4, { ch: 'snare', v: 0.7 }); add(12, { ch: 'snare', v: 0.75 });
            if (i.first && i.sec !== 'intro') add(0, { ch: 'crash', v: 0.45 });
            if (i.fill) [14, 15].forEach(s => add(s, { ch: 'snare', v: 0.4 }));
        },
        bass: [[0, 'r', 5], [6, 't', 1, 0.6], [7, 'f', 2], [10, 's', 2, 0.8], [12, 'f', 2], [14, 'a', 2, 0.8]],
        bassB: [[0, 'r', 3], [4, 't', 3], [7, 'f', 1, 0.6], [8, 's', 3], [12, 'f', 2], [14, 'a', 2, 0.8]],
        chord: { at: [0], len: 16, pad: true },
        inst: {
            kit: 'lofi',
            lead: [{ w: 'triangle', v: 0.05, a: 0.03, d: 0.2, s: 0.6, r: 0.2, vib: [5, 10, 0.3], br: 0.2 }, { w: 'sine', v: 0.018, oct: 12, a: 0.03, d: 0.1, s: 0.4, r: 0.15 }],
            bass: [{ w: 'sine', v: 0.15, d: 0.2, s: 0.7, r: 0.1 }, { w: 'triangle', v: 0.02, oct: 12, lp: 600, d: 0.1, s: 0.4, r: 0.05 }],
            chord: [{ w: 'sine', det: [-5, 5], v: 0.006, a: 0.5, d: 0.4, s: 0.9, r: 0.8 }],
            ep: [{ w: 'sine', fm: [1, 1.4, 0.5], v: 0.028, a: 0.005, d: 0.6, s: 0.25, r: 0.3 }, { w: 'sine', fm: [14, 0.2, 0.05], v: 0.004, d: 0.05, s: 0, r: 0.05 }],
            vibe: [{ w: 'sine', fm: [4, 0.6, 0.4], v: 0.02, d: 0.8, s: 0, r: 0.4, vib: [5, 4, 0] }]
        },
        mix: { rev: 0.5, lead: { rv: 0.3, dl: 0.18 }, ep: { pan: -0.25, rv: 0.3 }, vibe: { pan: 0.3, rv: 0.35, dl: 0.2 }, chord: { rv: 0.5 }, crackle: { pan: 0.1 }, hat: { pan: 0.2 }, snare: { rv: 0.15 }, _: { rv: 0.12 } },
        extra(X, bi) {
            for (let k = 0; k < 6; k++) X.add(bi, Math.floor(X.R() * 16), { ch: 'crackle', v: 0.4 + X.R() * 0.6 });   // レコードのぱちぱち
            if (bi.sec === 'outro') return;
            const T = X.tones(bi, 0).concat([X.deg(bi.c + 6)]);                                                         // セブンスの和音（エレピ）
            [[0, 1, 4], [6, 0.7, 3], [11, 0.6, 4]].forEach(([s, v, l]) => T.forEach(m => X.add(bi, s, { ch: 'ep', midi: m, dur: X.s16 * l, v })));
            if (inSec(bi, 'B')) { const A = [bi.c, bi.c + 2, bi.c + 4, bi.c + 6, bi.c + 7, bi.c + 6, bi.c + 4, bi.c + 2]; A.forEach((d, k) => X.add(bi, k * 2, { ch: 'vibe', midi: X.deg(d) + 12, dur: X.s16 * 3, v: k % 2 ? 0.6 : 0.9 })); }
        },
        leadExtra(X, e, bi) { if (inSec(bi, 'B')) X.lead(e, 'vibe', 12, { v: 0.5, dur: Math.min(e.dur, 0.6) }); }
    };
    STYLES.chip = {
        lo: 0, hi: 11, start: 4, leadOct: 12,
        rhythms: [[[0, 2], [2, 2], [4, 2], [6, 1], [7, 1], [8, 4], [12, 2], [14, 2]], [[0, 3], [3, 3], [6, 2], [8, 2], [10, 2], [12, 4]], [[0, 1], [1, 1], [2, 2], [4, 2], [6, 2], [8, 2], [10, 2], [12, 2], [14, 2]], [[0, 4], [4, 4], [8, 2], [10, 2], [12, 4]]],
        end: [[0, 2], [2, 2], [4, 2], [6, 2], [8, 8]],
        drums(add, i) {
            if (i.sec === 'outro') { add(0, { ch: 'kick' }); add(0, { ch: 'crash' }); return; }
            for (let s = 0; s < 16; s += 2) add(s, { ch: 'hat', v: s % 4 ? 0.5 : 0.9 });
            if (i.sec === 'intro' && i.b === 0) return;
            add(0, { ch: 'kick' }); add(8, { ch: 'kick' }); if (i.b % 2) add(10, { ch: 'kick', v: 0.7 });
            add(4, { ch: 'snare' }); add(12, { ch: 'snare' });
            if (i.first && i.sec !== 'intro') add(0, { ch: 'crash' });
            if (i.fill) [12, 13, 14, 15].forEach((s, k) => add(s, { ch: 'snare', v: 0.5 + k * 0.15 }));
        },
        bass: [[0, 'r', 2], [2, 'o', 2], [4, 'r', 2], [6, 'o', 2], [8, 'r', 2], [10, 'o', 2], [12, 'f', 2], [14, 'a', 2]],
        bassB: [[0, 'r', 2], [2, 't', 2], [4, 'f', 2], [6, 'o', 2], [8, 'r', 2], [10, 't', 2], [12, 'f', 2], [14, 'a', 2]],
        chord: { at: [], len: 1 },
        inst: {
            kit: 'chip',
            lead: [{ w: 'square', v: 0.022, d: 0.05, s: 0.8, r: 0.03, vib: [6, 15, 0.2] }],
            bass: [{ w: 'triangle', v: 0.12, d: 0.05, s: 0.9, r: 0.02 }],
            arp: [{ w: 'square', v: 0.01, d: 0.03, s: 0.6, r: 0.02 }],
            harm: [{ w: 'square', v: 0.011, d: 0.05, s: 0.7, r: 0.03 }],
            coin: [{ w: 'square', v: 0.014, d: 0.08, s: 0.4, r: 0.05 }]
        },
        mix: { rev: 0.15, lead: { dl: 0.12, rv: 0.08 }, arp: { pan: 0.3 }, harm: { pan: -0.3 }, coin: { pan: 0.2, dl: 0.2 }, _: { rv: 0.05 } },
        extra(X, bi) {
            if (bi.sec === 'outro') { [0, 2, 4, 7].forEach((d, k) => X.add(bi, k, { ch: 'coin', midi: X.deg(d) + 24, dur: X.s16 * 2 })); return; }
            if (main(bi)) { const T = X.tones(bi, 12), pat = bi.sec === 'C' ? [0, 1, 2, 1, 0, 1, 2, 3] : [0, 1, 2, 1]; for (let s = 0; s < 16; s++) { const k = pat[s % pat.length]; X.add(bi, s, { ch: 'arp', midi: k === 3 ? T[0] + 12 : T[k], dur: X.s16 * 0.8, v: s % 4 ? 0.6 : 1 }); } }  // 速いアルペジオ
            if (bi.first && main(bi)) [0, 1, 2].forEach(k => X.add(bi, k, { ch: 'coin', midi: X.deg(bi.c + k * 2) + 24, dur: X.s16, v: 0.8 }));  // 区切りの頭の「ピロリン」
        },
        leadExtra(X, e, bi) { if (inSec(bi, 'B', 'C')) X.lead(e, 'harm', 0, { third: true }); }
    };
    STYLES.rock = {
        lo: 0, hi: 11, start: 4, leadOct: 12,
        rhythms: [[[0, 3], [3, 3], [6, 2], [8, 4], [12, 4]], [[0, 2], [2, 2], [4, 2], [6, 2], [8, 6], [14, 2]], [[0, 4], [4, 2], [6, 2], [8, 3], [11, 3], [14, 2]], [[0, 2], [2, 4], [6, 2], [8, 2], [10, 2], [12, 4]]],
        end: [[0, 4], [4, 4], [8, 8]],
        drums(add, i) {
            if (i.sec === 'outro') { add(0, { ch: 'kick' }); add(0, { ch: 'crash' }); return; }
            if (i.sec === 'intro' && i.b < 2) { if (i.b === 1) [8, 10, 12, 13, 14, 15].forEach((s, k) => add(s, { ch: 'snare', v: 0.5 + k * 0.1 })); return; }
            add(0, { ch: 'kick' }); add(6, { ch: 'kick', v: 0.8 }); add(8, { ch: 'kick' }); if (i.b % 2) add(10, { ch: 'kick', v: 0.8 });
            add(4, { ch: 'snare' }); add(12, { ch: 'snare' });
            for (let s = 0; s < 16; s += 2) add(s, { ch: 'hat', v: s % 4 ? 0.55 : 1, open: i.sec === 'C' && s % 4 === 2 });
            if (i.first && i.sec !== 'intro') add(0, { ch: 'crash' });
            if (i.fill) for (let s = 8; s < 16; s++) add(s, { ch: 'snare', v: 0.45 + (s - 8) * 0.08 });
        },
        bass: [[0, 'r', 2], [2, 'r', 2, 0.8], [4, 'r', 2], [6, 'r', 2, 0.8], [8, 'r', 2], [10, 'r', 2, 0.8], [12, 'f', 2], [14, 'a', 2]],
        bassB: [[0, 'r', 2], [2, 'o', 2, 0.8], [4, 'r', 2], [6, 'f', 2, 0.8], [8, 'r', 2], [10, 'o', 2, 0.8], [12, 't', 2], [14, 'a', 2]],
        chord: { at: [], len: 1 },
        inst: {
            lead: [{ w: 'sawtooth', det: [-6, 6], v: 0.02, dist: 6, lp: 3400, q: 1, a: 0.005, d: 0.1, s: 0.8, r: 0.08, vib: [5.5, 22, 0.25], bend: 0.97 }, { w: 'square', v: 0.005, oct: -12, dist: 3, lp: 2000, d: 0.1, s: 0.6, r: 0.06 }],
            harmg: [{ w: 'sawtooth', det: [-8, 8], v: 0.012, dist: 6, lp: 3000, a: 0.005, d: 0.1, s: 0.8, r: 0.08, vib: [5.5, 18, 0.25] }],
            gtr: [{ w: 'sawtooth', det: [-9, 9], v: 0.015, dist: 8, lp: 2200, d: 0.06, s: 0.7, r: 0.05 }],
            mute: [{ w: 'sawtooth', v: 0.02, dist: 6, fe: [1800, 500, 0.08], d: 0.06, s: 0.1, r: 0.03 }],
            bass: [{ w: 'sawtooth', v: 0.055, lp: 700, d: 0.1, s: 0.6, r: 0.04 }, { w: 'sine', v: 0.06, d: 0.12, s: 0.7, r: 0.04 }],
            org: [{ w: 'sine', v: 0.011, a: 0.02, d: 0.1, s: 0.9, r: 0.1 }, { w: 'sine', v: 0.006, oct: 12, a: 0.02, d: 0.1, s: 0.9, r: 0.1 }, { w: 'sine', v: 0.004, oct: 19, a: 0.02, d: 0.1, s: 0.9, r: 0.1 }]
        },
        mix: { rev: 0.3, lead: { rv: 0.2, dl: 0.15 }, harmg: { pan: 0.3, rv: 0.2, dl: 0.1 }, gtr: { pan: -0.35, rv: 0.1 }, mute: { pan: 0.35, rv: 0.05 }, org: { pan: 0.2, rv: 0.3 }, crash: { pan: -0.2, rv: 0.2 }, cym: { pan: 0.25, rv: 0.2 }, tom: { rv: 0.15 }, _: { rv: 0.08 } },
        extra(X, bi) {
            const r = X.deg(bi.c) - 12;
            const pw = (ch, s, dur, v) => [r, r + 7, r + 12].forEach((m, k) => X.add(bi, s, { ch, midi: m, dur, v: v * (k === 2 ? 0.6 : 1) }));   // パワーコード
            if (bi.sec === 'intro') { if (bi.b < 2) pw('gtr', 0, X.barLen * 0.95, 1); else for (let s = 0; s < 16; s += 2) pw('mute', s, X.s16 * 1.2, s % 4 ? 0.7 : 1); return; }
            if (bi.sec === 'outro') { pw('gtr', 0, X.barLen * 1.5, 1); return; }
            if (inSec(bi, 'A')) for (let s = 0; s < 16; s += 2) pw('mute', s, X.s16 * 1.2, s % 4 ? 0.7 : 1);       // 刻み（ミュート）
            if (inSec(bi, 'B')) { pw('gtr', 0, X.s16 * 7.5, 1); pw('gtr', 8, X.s16 * 5.5, 0.9); pw('gtr', 14, X.s16 * 2, 0.8); X.tones(bi, 0).forEach(m => X.add(bi, 0, { ch: 'org', midi: m, dur: X.barLen * 0.95 })); }
            if (inSec(bi, 'C')) { [0, 3, 4, 7, 8, 11, 12, 15].forEach((s, k) => pw('gtr', s, X.s16 * (k % 2 ? 0.9 : 2.8), k % 2 ? 0.7 : 1)); if (bi.b % 4 === 0) X.add(bi, 0, { ch: 'cym' }); }  // ギャロップ
            if (bi.fill) [12, 13, 14, 15].forEach((s, k) => X.add(bi, s, { ch: 'tom', f: [220, 180, 150, 120][k] }));
            X.riser(bi, ['C']);
            if (bi.first && inSec(bi, 'C')) X.add(bi, 0, { ch: 'boom' });
        },
        leadExtra(X, e, bi) { if (inSec(bi, 'C')) X.lead(e, 'harmg', 0, { third: true }); }   // ツインギター
    };
    STYLES.trance = {
        lo: 0, hi: 11, start: 4, leadOct: 12,
        rhythms: [[[0, 3], [3, 3], [6, 2], [8, 3], [11, 3], [14, 2]], [[0, 2], [2, 2], [4, 4], [8, 2], [10, 2], [12, 4]], [[0, 3], [3, 3], [6, 4], [10, 2], [12, 2], [14, 2]], [[0, 6], [6, 2], [8, 6], [14, 2]]],
        end: [[0, 4], [4, 4], [8, 8]],
        drums(add, i) {
            if (i.sec === 'outro') { add(0, { ch: 'kick' }); add(0, { ch: 'crash' }); return; }
            if (i.sec === 'B' && i.b < 4) { [2, 6, 10, 14].forEach(s => add(s, { ch: 'hat', v: 0.6, open: true })); return; }   // ブレイク（太鼓なし）
            [0, 4, 8, 12].forEach(s => add(s, { ch: 'kick' }));
            if (i.sec === 'intro' && i.b < 2) return;
            [2, 6, 10, 14].forEach(s => add(s, { ch: 'hat', v: 1, open: true }));
            if (i.sec !== 'intro') { [4, 12].forEach(s => add(s, { ch: 'clap', v: 1.3 })); for (let s = 1; s < 16; s += 2) add(s, { ch: 'hat', v: 0.3 }); }
            if (i.first && i.sec !== 'intro') add(0, { ch: 'crash' });
            if (i.fill) for (let s = (i.sec === 'B' ? 0 : 8); s < 16; s += (s < 8 ? 2 : 1)) add(s, { ch: 'snare', v: 0.3 + s * 0.04 });   // だんだん細かく
        },
        bass: [[2, 'r', 2], [6, 'r', 2], [10, 'r', 2], [14, 'r', 2]],
        bassB: [[1, 'r', 1, 0.6], [2, 'r', 1], [3, 'o', 1, 0.7], [5, 'r', 1, 0.6], [6, 'r', 1], [7, 'o', 1, 0.7], [9, 'r', 1, 0.6], [10, 'r', 1], [11, 'o', 1, 0.7], [13, 'r', 1, 0.6], [14, 'r', 1], [15, 'a', 1, 0.7]],
        chord: { at: [0], len: 16, pad: true },
        inst: {
            lead: [{ w: 'sawtooth', det: [-22, -11, 0, 11, 22], v: 0.026, lp: 5000, a: 0.005, d: 0.15, s: 0.7, r: 0.12 }, { w: 'square', v: 0.006, oct: 12, lp: 4000, d: 0.1, s: 0.5, r: 0.08 }],
            bass: [{ w: 'sawtooth', v: 0.06, fe: [1600, 300, 0.1], q: 4, d: 0.1, s: 0.3, r: 0.03 }, { w: 'sine', v: 0.07, d: 0.1, s: 0.6, r: 0.03 }],
            chord: [{ w: 'sawtooth', det: [-15, -5, 5, 15], v: 0.007, lp: 2400, a: 0.25, d: 0.3, s: 0.85, r: 0.5 }],
            pluck: [{ w: 'sawtooth', det: [-6, 6], v: 0.016, fe: [6000, 600, 0.12], q: 3, d: 0.15, s: 0, r: 0.08 }],
            bell: [{ w: 'sine', fm: [3.5, 1, 0.4], v: 0.02, d: 0.5, s: 0, r: 0.3 }],
            pump: [{ w: 'sawtooth', det: [-12, 0, 12], v: 0.007, lp: 2000, a: 0.12, d: 0.1, s: 0.9, r: 0.04 }]
        },
        mix: { rev: 0.5, lead: { rv: 0.3, dl: 0.3 }, pluck: { pan: 0.3, rv: 0.2, dl: 0.35 }, chord: { rv: 0.45, vol: 0.9 }, bell: { pan: -0.3, rv: 0.4, dl: 0.25 }, pump: { pan: -0.15, rv: 0.3 }, riser: { rv: 0.4 }, hat: { pan: 0.15 }, clap: { rv: 0.2 }, _: { rv: 0.1 } },
        extra(X, bi) {
            if (bi.sec === 'outro') { X.tones(bi, 12).forEach((m, k) => X.add(bi, k * 2, { ch: 'bell', midi: m, dur: 1.5 })); return; }
            const T = X.tones(bi, 12).concat([X.deg(bi.c + 7) + 12]), pat = [0, 2, 1, 2, 0, 3, 2, 1];
            if (inSec(bi, 'A', 'C', 'intro') && !(bi.sec === 'intro' && bi.b < 2)) for (let s = 0; s < 16; s++) X.add(bi, s, { ch: 'pluck', midi: T[pat[s % 8]], dur: X.s16 * 0.9, v: s % 4 ? 0.6 : 1 });   // 16分のプラック
            if (inSec(bi, 'B')) for (let s = 0; s < 16; s += 2) X.add(bi, s, { ch: 'bell', midi: T[pat[(s / 2) % 8]] + 12, dur: X.s16 * 3, v: 0.7 });   // ブレイクの鐘
            if (inSec(bi, 'C')) [0, 4, 8, 12].forEach(s => X.tones(bi, 0).forEach(m => X.add(bi, s, { ch: 'pump', midi: m, dur: X.beat * 0.85 })));  // キックに合わせて息をするパッド
            X.riser(bi, ['A', 'C']);
            if (bi.first && inSec(bi, 'C')) X.add(bi, 0, { ch: 'boom' });
        },
        leadExtra(X, e, bi) { if (inSec(bi, 'C')) X.lead(e, 'lead', -12, { v: 0.5 }); else if (inSec(bi, 'B') && bi.b >= 4) X.lead(e, 'bell', 12, { v: 0.6, dur: Math.min(e.dur, 0.5) }); }
    };
    const SONGS = {
        march: { id: 'march', name: '田植えマーチ', bpm: 112, key: 60, scale: 'major', style: 'march', seed: 11, form: [['intro', 2], ['A', 8], ['B', 8], ['C', 4], ['A', 8], ['outro', 1]] },
        cola: { id: 'cola', name: 'コーラのあわ', bpm: 140, key: 65, scale: 'major', style: 'cola', seed: 23, form: [['intro', 4], ['A', 8], ['B', 8], ['A', 8], ['C', 4], ['B', 8], ['outro', 1]] },
        secret: { id: 'secret', name: 'シークレット・ラッシュ', bpm: 172, key: 57, scale: 'minor', style: 'secret', seed: 37, form: [['intro', 4], ['A', 8], ['B', 8], ['A', 8], ['C', 8], ['B', 8], ['A', 8], ['outro', 1]] },
        matsuri: { id: 'matsuri', name: '稲むら祭り', bpm: 96, key: 62, scale: 'yo', style: 'wa', seed: 53, form: [['intro', 2], ['A', 8], ['B', 8], ['C', 4], ['A', 8], ['outro', 1]] },
        neon: { id: 'neon', name: 'ネオン・チャージ', bpm: 190, key: 62, scale: 'minor', style: 'neon', seed: 71, form: [['intro', 4], ['A', 8], ['B', 8], ['A', 8], ['C', 8], ['B', 8], ['A', 8], ['outro', 1]] },
        lofi: { id: 'lofi', name: '雨あがりのカフェ', bpm: 82, key: 63, scale: 'major', style: 'lofi', seed: 89, form: [['intro', 2], ['A', 8], ['B', 8], ['A', 8], ['outro', 1]] },
        chip: { id: 'chip', name: 'ピコピコ大冒険', bpm: 152, key: 60, scale: 'major', style: 'chip', seed: 97, form: [['intro', 2], ['A', 8], ['B', 8], ['A', 8], ['C', 8], ['B', 8], ['outro', 1]] },
        rock: { id: 'rock', name: 'いなむーロック', bpm: 164, key: 64, scale: 'minor', style: 'rock', seed: 101, form: [['intro', 4], ['A', 8], ['B', 8], ['A', 8], ['C', 8], ['B', 8], ['outro', 1]] },
        trance: { id: 'trance', name: '流れ星トランス', bpm: 138, key: 57, scale: 'minor', style: 'trance', seed: 113, form: [['intro', 4], ['A', 8], ['B', 8], ['C', 8], ['B', 8], ['outro', 1]] }
    };
    function randomSong(seed, bpm) {
        const r = rng(seed * 7 + 3), list = ['march', 'cola', 'secret', 'wa', 'neon', 'chip', 'rock', 'trance'], style = list[Math.floor(r() * list.length)];
        const scale = style === 'wa' ? 'yo' : style === 'secret' || style === 'neon' || style === 'rock' || style === 'trance' || r() < 0.4 ? 'minor' : 'major';
        return { id: 'random', name: 'ランダム曲', bpm, key: (scale === 'minor' ? 55 : 58) + Math.floor(r() * 7), scale, style, seed, form: [['intro', 2], ['A', 8], ['B', 8], ['A', 8], ['outro', 1]] };
    }

    // 🥁 ノリ（すべての曲）: メインの区切りで、ゴーストノート（小さなスネア）と、4小節ごとのタムのフィル
    function groove(add, i, style) {
        if (!['A', 'B', 'C'].includes(i.sec)) return;
        if (!['chip', 'wa', 'trance', 'neon'].includes(style)) [7, 15].forEach(s => add(s, { ch: 'ghost', v: 0.28 }));
        if (i.b % 4 === 3 && !i.fill) [12, 13, 14, 15].forEach((s, k) => add(s, { ch: 'tom', f: [220, 185, 150, 120][k], v: 0.5 + k * 0.12 }));
    }
    // ---------------- 作曲: 鳴らす音の一覧を作る ----------------
    const cache = {};
    function compose(def) {
        const key = JSON.stringify([def.style, def.bpm, def.key, def.scale, def.seed, def.form]);
        if (cache[key]) return cache[key];
        const st = STYLES[def.style], sc = SCALES[def.scale], prog = PROGS[def.scale];
        const beat = 60 / def.bpm, s16 = beat / 4, barLen = beat * 4;
        const N = sc.length;
        const deg = d => def.key + 12 * Math.floor(d / N) + sc[((d % N) + N) % N];
        const isChordTone = (d, c) => [0, 2, 4].includes((((d - c) % N) + N) % N);
        const snap = (d, c) => { for (let k = 0; k < 4; k++) { if (isChordTone(d - k, c)) return d - k; if (isChordTone(d + k, c)) return d + k; } return d; };
        const events = [];
        const melodies = {};
        const makeMelody = (sec, n) => {
            const R = rng(def.seed * 131 + sec.charCodeAt(0) * 17 + n);
            const motif = [0, 1].map(() => st.rhythms[Math.floor(R() * st.rhythms.length)]);
            const MV = [-2, -1, -1, 1, 1, 2, 0, 3, -3, 1];
            const moves = motif.map(bar => bar.map(() => MV[Math.floor(R() * MV.length)]));
            const out = []; let d = st.start;
            for (let b = 0; b < n; b++) {
                const c = prog[sec][b % 4], last = b === n - 1, rh = last ? st.end : motif[b % 2];
                rh.forEach(([step, len], k) => {
                    let m = moves[b % 2][k % moves[b % 2].length];
                    if (b >= 4 && R() < 0.35) m = -m;
                    d += m;
                    if (d < st.lo) d = st.lo + (st.lo - d);
                    if (d > st.hi) d = st.hi - (d - st.hi);
                    if (step % 4 === 0) d = snap(d, c);
                    const fin = last && k === rh.length - 1;
                    if (fin) { d = Math.round(d / N) * N; if (d < st.lo) d += N; if (d > st.hi) d -= N; }
                    out.push({ b, step, len, d, fin });
                });
            }
            return out;
        };
        let bar = 0;
        const bars = []; // 小節の情報（あとでパートを足すのに使う）
        def.form.forEach(([sec, n], si) => {
            const last = si === def.form.length - 1, start = bar;
            for (let b = 0; b < n; b++, bar++) {
                const c = prog[sec] ? prog[sec][b % 4] : 0, t0 = bar * barLen;
                bars.push({ bar, sec, b, n, c, t0, fill: b === n - 1 && !last && sec !== 'outro', first: b === 0 });
                const add = (step, o) => events.push(Object.assign({ t: t0 + step * s16, bar, step, sec, v: 1 }, o));
                st.drums(add, { sec, b, n, fill: b === n - 1 && !last && sec !== 'outro', first: b === 0 });
                // 🥁 ノリ（2026-12-02）: ゴーストノート・4小節ごとの小さなタムのフィル（譜面には使わない音なので、譜面は変わらない）
                groove(add, { sec, b, n, fill: b === n - 1 && !last && sec !== 'outro' }, def.style);
                // ベース（2026-12-02: コードの音で動く）: r 根音・f 5度・o オクターブ上・t 3度・s 7度・a 次のコードへつなぐ半音。サビ（B・C）は bassB
                const root = deg(c) - 24;
                const nextC = b < n - 1 ? (prog[sec] ? prog[sec][(b + 1) % 4] : c) : (() => { const nx = def.form[si + 1]; return nx && prog[nx[0]] ? prog[nx[0]][0] : 0; })();
                const nr = deg(nextC) - 24, bassNote = w => w === 'o' ? root + 12 : w === 'f' ? root + 7 : w === 't' ? deg(c + 2) - 24 : w === 's' ? deg(c + 6) - 24 : w === 'a' ? nr + (nr > root ? -1 : 1) : root;
                const bp = (sec === 'B' || sec === 'C') && st.bassB ? st.bassB : st.bass;
                if (sec === 'outro') add(0, { ch: 'bass', midi: root, dur: barLen });
                else if (!(sec === 'intro' && def.style === 'march' && b === 0)) bp.forEach(([s, w, len, v]) => add(s, { ch: 'bass', midi: bassNote(w), dur: len * s16 * 0.9, v: v || 1 }));
                // 和音
                const tones = [c, c + 2, c + 4].map(x => deg(x) - 12);
                if (sec === 'outro') tones.forEach(m => add(0, { ch: 'chord', midi: m, dur: barLen, pad: true }));
                else if (sec !== 'intro' || b >= n - 2) {
                    if (st.chord.pad) tones.forEach(m => add(0, { ch: 'chord', midi: m, dur: barLen * 0.98, pad: true }));
                    else st.chord.at.forEach(s => tones.forEach(m => add(s, { ch: 'chord', midi: m, dur: st.chord.len * s16 * 0.9 })));
                    if (st.chord.stab) st.chord.stab.forEach(s => tones.forEach(m => add(s, { ch: 'stab', midi: m, dur: s16 * 0.9 })));
                }
            }
            // メロディ
            if (prog[sec]) {
                const k = sec + n, mel = melodies[k] || (melodies[k] = makeMelody(sec, n));
                mel.forEach((m, mi) => events.push({ t: (start + m.b) * barLen + m.step * s16, bar: start + m.b, step: m.step, sec, ch: 'lead', midi: deg(m.d) + st.leadOct, d: m.d, steps: m.len, dur: m.len * s16 * 0.92, fin: m.fin, sb: m.b, first: mi === 0, lastInBar: !mel[mi + 1] || mel[mi + 1].b !== m.b, v: 1 }));
            }
            if (sec === 'outro') events.push({ t: start * barLen, bar: start, step: 0, sec, ch: 'lead', midi: deg(N) + st.leadOct, d: N, steps: 16, dur: barLen * 0.95, fin: true, v: 1 });
        });
        // 🎻 増やすパート（別の乱数を使い、メロディ・ドラムの音は変えない）
        if (st.extra || st.leadExtra) {
            const X = {
                deg, N, s16, barLen, beat, R: rng(def.seed * 977 + 5),
                add(bi, step, o) { events.push(Object.assign({ t: bi.t0 + step * s16, bar: bi.bar, step, sec: bi.sec, v: 1 }, o)); },
                tones(bi, oct) { return [bi.c, bi.c + 2, bi.c + 4].map(x => deg(x) + (oct || 0)); },
                // メロディの音に合わせて、ほかの楽器を鳴らす（oct: 半音・third: 3度下）
                lead(e, ch, oct, o) { o = o || {}; const shift = e.midi - deg(e.d); events.push({ t: e.t, bar: e.bar, step: e.step, sec: e.sec, ch, midi: (o.third ? deg(e.d - 2) + shift : e.midi) + (oct || 0), dur: o.dur || e.dur, v: o.v || 1 }); },
                // 次の小節から secs の区切りが始まるとき、ザーッと上がる音
                riser(bi, secs) { const nx = bars[bi.bar + 1]; if (nx && nx.first && secs.includes(nx.sec)) X.add(bi, 0, { ch: 'riser', dur: barLen }); }
            };
            const leads = events.filter(e => e.ch === 'lead');
            if (st.extra) bars.forEach(bi => st.extra(X, bi));
            if (st.leadExtra) leads.forEach(e => st.leadExtra(X, e, bars[e.bar]));
        }
        events.sort((a, b) => a.t - b.t);
        const out = { def, events, beat, s16, barLen, bars: bar, len: bar * barLen + (def.form[def.form.length - 1][0] === 'outro' ? 0.6 : 0), lo: st.lo, hi: st.hi };
        cache[key] = out;
        return out;
    }

    // ---------------- 譜面: 曲の音に合わせてノーツを置く ----------------
    //   diff: 0 EASY・1 NORMAL・2 HARD・3 EXPERT・4 MASTER（2026-11-30: 16分・和音・裏のハイハットも）・5 APPEND（6レーン・3つの和音・長押し中にも）
    function chart(def, diff) {
        const comp = compose(def), beat = comp.beat;
        const R = rng(def.seed * 53 + diff * 11 + 7);
        const LANES = diff >= 5 ? 6 : 4, notes = [], mid = LANES / 2;
        // ノーツの間は、速い曲でも難しさごとに最低これだけあける（秒）
        const minGap = Math.max([0.98, 0.48, 0.24, 0.24, 0.24, 0.24][diff] * beat, [0.45, 0.3, 0.14, 0.1, 0.085, 0.075][diff]);
        const grid = [4, 2, 1, 1, 1, 1][diff], holdMin = [8, 8, 6, 6, 6, 6][diff];
        const maxChord = diff >= 5 ? 3 : 2; // 同時に押す数（APPEND だけ3つ）
        const at = t => notes.filter(n => Math.abs(n.t - t) < 0.01).length;
        const span = comp.hi - comp.lo + 1;
        const laneOf = d => Math.max(0, Math.min(LANES - 1, Math.floor((d - comp.lo) / span * LANES)));
        // そのレーンの、その時間（長押しなら終わりまで）に、ほかのノーツがないか
        const free = (l, t, end) => !notes.some(n => n.lane === l && t <= (n.end || n.t) + 0.04 && (end || t) >= n.t - 0.04);
        const put = (t, lane, type, end) => {
            if (!free(lane, t, end)) { const alt = [lane + 1, lane - 1, lane + 2, lane - 2, lane + 3, lane - 3].find(l => l >= 0 && l < LANES && free(l, t, end)); if (alt === undefined) return null; lane = alt; }
            const n = { t, lane, type }; if (type === 'hold') n.end = end;
            notes.push(n); return n;
        };
        const startAt = beat * 2;
        const lead = comp.events.filter(e => e.ch === 'lead' && e.t >= startAt);
        const leadBars = new Set(lead.map(e => e.bar));
        // メロディ
        // レーンは音の上がり下がりで動かす（上がると右・下がると左・同じ音は同じレーン）。区切りの頭は音の高さで決める
        let lastT = -9, prevD = null, prevLane = 1;
        for (const e of lead) {
            if (e.step % grid !== 0 && !e.fin) continue;
            if (e.t - lastT < minGap - 1e-6) continue;
            let lane;
            if (prevD === null || e.first) lane = laneOf(e.d);
            else {
                const dd = e.d - prevD;
                if (dd === 0) lane = prevLane;
                else { lane = prevLane + Math.sign(dd) * (Math.abs(dd) >= 3 ? 2 : 1); if (lane < 0 || lane >= LANES) lane = prevLane - Math.sign(dd); }
                lane = Math.max(0, Math.min(LANES - 1, lane));
            }
            let n;
            if (e.steps >= holdMin && e.dur >= beat * 0.9) n = put(e.t, lane, 'hold', e.t + Math.max(beat * 0.9, e.dur * 0.85));
            else {
                // フリック: 区切りの頭（シンバルの音）・4小節ごとの終わり・むずかしいほど多く
                const fl = e.sec !== 'outro' && ((diff >= 1 && e.first && e.bar > 2) || (diff >= 2 && e.lastInBar && e.sb % 4 === 3) || (diff >= 3 && e.lastInBar && e.sb % 2 === 1 && e.steps <= 2) || (diff >= 4 && e.lastInBar) || (diff >= 4 && e.steps <= 1 && R() < 0.12));
                n = put(e.t, lane, fl ? 'flick' : 'tap');
            }
            if (n) { prevLane = n.lane; prevD = e.d; }
            // APPEND: 小節の頭・2拍目のメロディに、反対側の和音
            if (n && diff >= 5 && n.type !== 'hold' && e.step % 8 === 0) put(e.t, LANES - 1 - n.lane, 'tap');
            lastT = e.t;
        }
        // ドラム（メロディのない小節・強い音で和音）
        // 太鼓はキック、拍子木・手拍子はスネアとして数える
        const asDrum = e => e.ch === 'taiko' ? Object.assign({}, e, { ch: 'kick' }) : (e.ch === 'wood' || e.ch === 'clap') ? Object.assign({}, e, { ch: 'snare', v: Math.min(1, e.v || 1) }) : e;
        const drums = comp.events.map(asDrum).filter(e => (e.ch === 'kick' || e.ch === 'snare' || e.ch === 'crash' || e.ch === 'hat') && e.t >= startAt && e.sec !== 'outro')
            .filter((e, i, a) => !(e.ch === 'snare' && a[i - 1] && a[i - 1].ch === 'snare' && Math.abs(a[i - 1].t - e.t) < 0.01));
        let lastD = -9;
        for (const e of drums) {
            const noLead = !leadBars.has(e.bar);
            if (noLead) {
                const okType = diff === 0 ? (e.ch === 'kick' && e.step % 8 === 0) : diff === 1 ? ((e.ch === 'kick' || e.ch === 'snare') && e.step % 4 === 0) : diff === 2 ? ((e.ch === 'kick' || e.ch === 'snare') && e.step % 2 === 0) : diff === 3 ? (e.ch !== 'crash' && e.step % 2 === 0 && (e.ch !== 'hat' || e.step % 4 === 2)) : e.ch !== 'crash';
                if (!okType || e.t - lastD < minGap - 1e-6) continue;
                if (notes.some(n => Math.abs(n.t - e.t) < 0.01)) continue;
                const n0 = put(e.t, e.ch === 'kick' ? (e.bar % 2 ? mid - 1 : mid) : e.ch === 'snare' ? (e.step % 8 === 4 ? 0 : LANES - 1) : Math.floor(R() * LANES), 'tap');
                // MASTER・APPEND: スネアは両はしの和音
                if (n0 && diff >= 4 && e.ch === 'snare' && e.step % 8 === 4) put(e.t, LANES - 1 - n0.lane, 'tap');
                lastD = e.t;
            } else if (diff >= 2) {
                // 強い音（クラッシュ・スネア）に、もう1つノーツを足す。MASTER から: キックの頭と、裏のハイハットにも
                const want = e.ch === 'crash' || (e.ch === 'snare' && e.step % 4 === 0 && e.v >= 1 && (diff >= 3 || e.bar % 2 === 0)) || (diff >= 3 && e.ch === 'kick' && e.step === 0)
                    || (diff >= 4 && ((e.ch === 'kick' && e.step % 4 === 0) || (e.ch === 'hat' && e.step % 4 === 2 && (diff >= 5 || e.bar % 2 === 0))));
                if (!want || (diff >= 4 && at(e.t) >= maxChord)) continue; // MASTER から: 和音は maxChord まで
                const same = notes.find(n => Math.abs(n.t - e.t) < 0.01);
                if (same) {
                    const l = LANES - 1 - same.lane === same.lane ? (same.lane + 2) % LANES : LANES - 1 - same.lane; put(e.t, l, 'tap');
                    if (diff >= 5 && e.ch === 'crash' && at(e.t) < maxChord) put(e.t, (same.lane + mid) % LANES, 'tap'); // APPEND: クラッシュは3つの和音
                }
                else if (diff >= 3 && notes.every(n => Math.abs(n.t - e.t) >= minGap - 1e-6 || n.type === 'hold')) put(e.t, e.ch === 'kick' ? mid - 1 : e.ch === 'hat' ? Math.floor(R() * LANES) : mid, 'tap');
            }
        }
        notes.sort((a, b) => a.t - b.t || a.lane - b.lane);
        return { notes, beat, len: comp.len + 1.2 };
    }

    // ---------------- 鳴らす ----------------
    // 残響（部屋のひびき）: ザーッという音が少しずつ小さくなるものを作って、たたみこむ
    const IRS = new WeakMap();
    function impulse(ctx) {
        if (IRS.has(ctx)) return IRS.get(ctx);
        const sec = 2.4, len = Math.floor(ctx.sampleRate * sec), buf = ctx.createBuffer(2, len, ctx.sampleRate);
        for (let ch = 0; ch < 2; ch++) { const d = buf.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
        IRS.set(ctx, buf); return buf;
    }
    const CURVES = {};
    function distCurve(k) { if (CURVES[k]) return CURVES[k]; const n = 1024, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; c[i] = Math.tanh(x * k) / Math.tanh(k); } return (CURVES[k] = c); }
    // 楽器ごとの道（左右・残響・やまびこ）→ まとめて音の大きさをそろえる
    function mixer(ctx, dest, def, mix) {
        mix = mix || {};
        const beat = 60 / def.bpm;
        const master = ctx.createGain(); master.gain.value = 0.6; // 2026-12-02: 太鼓とベースを作り直して大きくなった分、全体を少し下げる
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -14; comp.knee.value = 10; comp.ratio.value = 3; comp.attack.value = 0.005; comp.release.value = 0.2;
        master.connect(comp); comp.connect(dest);
        const rev = ctx.createConvolver(); rev.buffer = impulse(ctx);
        const revOut = ctx.createGain(); revOut.gain.value = mix.rev === undefined ? 0.45 : mix.rev; rev.connect(revOut); revOut.connect(master);
        const dly = ctx.createDelay(2); dly.delayTime.value = Math.min(1.9, beat * 0.75);
        const fb = ctx.createGain(); fb.gain.value = 0.32; const dlp = ctx.createBiquadFilter(); dlp.type = 'lowpass'; dlp.frequency.value = 2800;
        dly.connect(dlp); dlp.connect(fb); fb.connect(dly);
        const dOut = ctx.createGain(); dOut.gain.value = 0.5; dlp.connect(dOut); dOut.connect(master);
        const strips = {};
        function strip(ch) {
            if (strips[ch]) return strips[ch];
            const m = mix[ch] || mix._ || {};
            const g = ctx.createGain(); g.gain.value = m.vol === undefined ? 1 : m.vol;
            let out = g;
            if (m.pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = m.pan; g.connect(p); out = p; }
            out.connect(master);
            if (m.rv) { const sg = ctx.createGain(); sg.gain.value = m.rv; out.connect(sg); sg.connect(rev); }
            if (m.dl) { const sg = ctx.createGain(); sg.gain.value = m.dl; out.connect(sg); sg.connect(dly); }
            return (strips[ch] = g);
        }
        return { master, strip };
    }
    function tone(ctx, out, t, dur, freq, o, vel) {
        const dets = o.det || [0];
        const a = o.a || 0.005, dd = o.d || 0.08, s = o.s === undefined ? 0.7 : o.s, r = o.r || 0.05;
        const v = (o.v || 0.05) * (vel || 1) / Math.sqrt(dets.length);
        const hold = Math.max(a + dd, dur), end = t + hold + r + 0.05;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(v, t + a);
        g.gain.exponentialRampToValueAtTime(Math.max(0.0001, v * s), t + a + dd);
        g.gain.setValueAtTime(Math.max(0.0001, v * s), t + hold);
        g.gain.exponentialRampToValueAtTime(0.0001, t + hold + r);
        let into = g;
        if (o.lp || o.fe) {
            const f = ctx.createBiquadFilter(); f.type = 'lowpass'; if (o.q) f.Q.value = o.q;
            if (o.fe) { f.frequency.setValueAtTime(o.fe[0], t); f.frequency.exponentialRampToValueAtTime(o.fe[1], t + o.fe[2]); } else f.frequency.value = o.lp;
            f.connect(into); into = f;
        }
        if (o.dist) { const ws = ctx.createWaveShaper(); ws.curve = distCurve(o.dist); ws.connect(into); into = ws; }
        let vib = null;
        if (o.vib) {
            const l = ctx.createOscillator(); l.frequency.value = o.vib[0];
            vib = ctx.createGain(); vib.gain.setValueAtTime(0, t); vib.gain.linearRampToValueAtTime(o.vib[1], t + (o.vib[2] || 0.15));
            l.connect(vib); l.start(t); l.stop(end);
        }
        let fm = null;
        if (o.fm) {
            const m = ctx.createOscillator(); m.frequency.value = freq * o.fm[0];
            fm = ctx.createGain(); fm.gain.setValueAtTime(freq * o.fm[1], t); fm.gain.exponentialRampToValueAtTime(Math.max(0.01, freq * o.fm[1] * 0.04), t + (o.fm[2] || 0.4));
            m.connect(fm); m.start(t); m.stop(end);
        }
        let first = null;
        for (const dc of dets) {
            const osc = ctx.createOscillator(); osc.type = o.w || 'sine';
            if (o.bend) { osc.frequency.setValueAtTime(freq * o.bend, t); osc.frequency.exponentialRampToValueAtTime(freq, t + 0.06); } else osc.frequency.setValueAtTime(freq, t);
            if (dc) osc.detune.value = dc;
            if (vib) vib.connect(osc.detune);
            if (fm) fm.connect(osc.frequency);
            osc.connect(into); osc.start(t); osc.stop(end);
            first = first || osc;
        }
        if (o.br) noise(ctx, out, t, Math.min(0.3, hold), v * o.br, 'bandpass', Math.min(8000, freq * 2), 1.5);
        g.connect(out);
        first.onended = () => { try { g.disconnect(); } catch (e) {} };
    }
    function noise(ctx, out, t, dur, v, type, freq, q, freq2) {
        const src = ctx.createBufferSource(); src.buffer = SoundManager.noiseBuffer(); src.loop = true;
        const f = ctx.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); if (freq2) f.frequency.exponentialRampToValueAtTime(freq2, t + dur); if (q) f.Q.value = q;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        src.connect(f); f.connect(g); g.connect(out);
        src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.05);
        src.onended = () => { try { g.disconnect(); } catch (e) {} };
    }
    // 高さが下がる太鼓の音（キック・タム・太鼓など）
    // 🥁 金属の音（ハイハット・シンバル）: 少しずらした高さの四角い波を6つ重ねた音を、はじめに1回だけ作って覚える（軽くするため）。
    //   鳴らすときは、それを再生して、高いところだけ通す
    const METAL_F = [205.3, 304.4, 369.6, 522.7, 540, 800], METAL_BUF = new WeakMap();
    function metalBuf(ctx) {
        let b = METAL_BUF.get(ctx); if (b) return b;
        const sr = ctx.sampleRate, n = Math.floor(sr * 1.8); b = ctx.createBuffer(1, n, sr); const d = b.getChannelData(0);
        for (let i = 0; i < n; i++) { let s = 0; for (const f of METAL_F) s += ((i * f * 1.7 / sr) % 1) < 0.5 ? 1 : -1; d[i] = s / 6; }
        METAL_BUF.set(ctx, b); return b;
    }
    function metal(ctx, out, t, len, v, hp, q) {
        const src = ctx.createBufferSource(); src.buffer = metalBuf(ctx);
        const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp || 7000; f.Q.value = q || 0.8;
        const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v * 1.1, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
        src.connect(f); f.connect(g); g.connect(out); src.start(t, Math.random() * 0.05); src.stop(t + len + 0.02);
        src.onended = () => { try { g.disconnect(); } catch (e) {} };
    }
    // sat: 少しひずませる（キックを太く）
    const SAT = {};
    function drum(ctx, out, t, f0, f1, len, v, bend, type, sat) {
        const o = ctx.createOscillator(), g = ctx.createGain();
        if (type) o.type = type;
        if (sat) { const ws = ctx.createWaveShaper(); ws.curve = SAT[sat] || (SAT[sat] = (() => { const n = 512, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; c[i] = Math.tanh(x * sat); } return c; })()); ws.connect(out); out = ws; } // このあとの g.connect(out) が、ひずみを通る
        o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + (bend || len * 0.6));
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
        o.connect(g); g.connect(out); o.start(t); o.stop(t + len + 0.03); o.onended = () => { try { g.disconnect(); } catch (er) {} };
    }
    // 🥁 曲ごとの太鼓の音（inst.kit）。ないものは、ふつうの音
    const KITS = {
        chip: {
            kick(ctx, out, t, v) { drum(ctx, out, t, 220, 55, 0.12, 0.2 * v, 0.08, 'square'); },
            snare(ctx, out, t, v) { noise(ctx, out, t, 0.09, 0.12 * v, 'highpass', 1800); drum(ctx, out, t, 420, 200, 0.04, 0.05 * v, 0.03, 'square'); },
            ghost(ctx, out, t, v) { noise(ctx, out, t, 0.05, 0.06 * v, 'highpass', 2000); },
            hat(ctx, out, t, v, e) { noise(ctx, out, t, e.open ? 0.08 : 0.025, 0.03 * v, 'highpass', 9000); },
            crash(ctx, out, t, v) { noise(ctx, out, t, 0.5, 0.045 * v, 'highpass', 3000); }
        },
        lofi: {
            kick(ctx, out, t, v) { drum(ctx, out, t, 115, 44, 0.42, 0.5 * v, 0.1, 'sine', 1.3); noise(ctx, out, t, 0.02, 0.05 * v, 'lowpass', 900); },
            snare(ctx, out, t, v) { noise(ctx, out, t, 0.22, 0.12 * v, 'bandpass', 1800, 0.6); drum(ctx, out, t, 210, 160, 0.08, 0.1 * v, 0.05, 'triangle'); },
            ghost(ctx, out, t, v) { noise(ctx, out, t, 0.08, 0.04 * v, 'bandpass', 1800, 0.6); },
            hat(ctx, out, t, v, e) { metal(ctx, out, t, e.open ? 0.22 : 0.04, 0.03 * v, 6000); }
        }
    };
    function voice(ctx, mx, e, t, inst) {
        const v = e.v || 1, out = mx.strip(e.ch);
        const kit = inst.kit && KITS[inst.kit];
        if (kit && kit[e.ch]) { kit[e.ch](ctx, out, t, v, e); return; }
        switch (e.ch) {
            case 'crackle': noise(ctx, out, t, 0.004 + Math.random() * 0.01, 0.03 * v, 'highpass', 2500); break;   // レコードのぱちぱち
            // 🥁 2026-12-02: 太鼓を作り直し。キック＝重さ（高さが下がる音）＋アタック＋低い響き・スネア＝胴の音2つ＋「パシッ」（2つのザー）
            case 'kick': drum(ctx, out, t, 160, 50, 0.3, 0.45 * v, 0.06, 'sine', 1.6); noise(ctx, out, t, 0.012, 0.16 * v, 'bandpass', 3000, 0.6); break;
            case 'snare': case 'ghost': {
                const k = e.ch === 'ghost' ? 0.32 : 1;
                drum(ctx, out, t, 240, 185, 0.09, 0.18 * v * k, 0.05, 'triangle');
                if (e.ch === 'ghost') noise(ctx, out, t, 0.1, 0.2 * v * k, 'bandpass', 3200, 0.7);
                else { noise(ctx, out, t, 0.2, 0.2 * v, 'bandpass', 3200, 0.7); noise(ctx, out, t, 0.09, 0.09 * v, 'highpass', 7000); }
                break;
            }
            case 'clap': [0, 0.01, 0.021].forEach(d => noise(ctx, out, t + d, 0.028, 0.07 * v, 'bandpass', 1200, 1.1)); noise(ctx, out, t + 0.03, 0.2, 0.055 * v, 'bandpass', 1300, 0.9); break;
            case 'taiko': drum(ctx, out, t, 120, 52, 0.5, 0.5 * v, 0.3); noise(ctx, out, t, 0.08, 0.08 * v, 'lowpass', 500); break;
            case 'shime': drum(ctx, out, t, 330, 230, 0.12, 0.2 * v); noise(ctx, out, t, 0.04, 0.06 * v, 'bandpass', 1500, 2); break;
            case 'wood': tone(ctx, out, t, 0.02, 1250, { w: 'triangle', v: 0.06, d: 0.03, s: 0.1, r: 0.02 }, v); noise(ctx, out, t, 0.03, 0.03 * v, 'bandpass', 2600, 3); break;
            case 'kane': tone(ctx, out, t, 0.05, 1850, { w: 'sine', fm: [2.76, 2.5, 0.2], v: 0.035, d: 0.25, s: 0, r: 0.15 }, v); noise(ctx, out, t, 0.05, 0.02 * v, 'highpass', 6000); break;
            case 'hat': metal(ctx, out, t, e.open ? 0.32 : 0.055, 0.095 * v, 7500); if (e.open) noise(ctx, out, t, 0.22, 0.03 * v, 'highpass', 9000); break; // 閉じた音は金属だけ（軽く） // 金属の音（いくつかの四角い波）
            case 'shaker': noise(ctx, out, t, 0.05, 0.022 * v, 'bandpass', 6500, 1.2); break;
            case 'tamb': noise(ctx, out, t, 0.14, 0.04 * v, 'highpass', 8000); noise(ctx, out, t, 0.08, 0.03 * v, 'bandpass', 11000, 2); break;
            case 'ride': metal(ctx, out, t, 0.7, 0.035 * v, 5200, 1.6); tone(ctx, out, t, 0.02, 3300, { w: 'sine', v: 0.012, d: 0.4, s: 0, r: 0.1 }, v); break;
            case 'crash': case 'cym': { const L = e.ch === 'cym' ? 1.0 : 1.6; metal(ctx, out, t, L, 0.05 * v, 4000, 1.2); noise(ctx, out, t, L, 0.05 * v, 'highpass', 5000); break; }
            case 'tom': drum(ctx, out, t, e.f || 150, (e.f || 150) * 0.55, 0.32, 0.38 * v, 0.12); noise(ctx, out, t, 0.04, 0.05 * v, 'bandpass', (e.f || 150) * 6, 1); break;
            case 'boom': drum(ctx, out, t, 90, 32, 0.9, 0.4 * v, 0.5); noise(ctx, out, t, 0.9, 0.04 * v, 'lowpass', 900, 0, 200); break;
            case 'riser': {
                // だんだん大きく・高くなるザーッという音（次の区切りの前）
                const d = e.dur || 1, src = ctx.createBufferSource(); src.buffer = SoundManager.noiseBuffer(); src.loop = true;
                const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.2; f.frequency.setValueAtTime(400, t); f.frequency.exponentialRampToValueAtTime(7000, t + d);
                const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05 * v, t + d * 0.95); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
                src.connect(f); f.connect(g); g.connect(out); src.start(t); src.stop(t + d + 0.05); src.onended = () => { try { g.disconnect(); } catch (er) {} };
                break;
            }
            default: {
                const list = inst[e.ch] || inst.lead;
                for (const o of list) tone(ctx, out, t, e.dur || 0.1, mtof(e.midi + (o.oct || 0)), o, v);
            }
        }
    }
    // 曲を鳴らす。at: 鳴らし始める時刻（AudioContext の時計）。loop: くり返す。戻り値の stop() で止める
    function play(def, opts) {
        opts = opts || {};
        const SM = window.SoundManager; if (!SM) return null;
        SM.init();
        const ctx = opts.ctx || SM.ctx; if (!ctx) return null; // opts.ctx: 音を先に作っておくとき（テスト）
        const comp = compose(def), sty = STYLES[def.style], inst = sty.inst;
        const g = ctx.createGain(); g.connect(opts.dest || SM.getDest());
        const mx = mixer(ctx, g, def, sty.mix);
        const vol = opts.vol === undefined ? 0.8 : opts.vol;
        const at = opts.at || ctx.currentTime + 0.1;
        g.gain.setValueAtTime(opts.fadeIn ? 0.0001 : vol, ctx.currentTime);
        if (opts.fadeIn) g.gain.exponentialRampToValueAtTime(Math.max(0.0001, vol), at + opts.fadeIn);
        let base = at, i = 0, stopped = false;
        const ev = comp.events;
        const pump = () => {
            if (stopped) return;
            const now = ctx.currentTime, horizon = now + (opts.horizon || (document.hidden ? 1.5 : 0.3));
            for (;;) {
                if (i >= ev.length) { if (opts.loop) { i = 0; base += comp.len + (opts.gap || 0); } else break; }
                const e = ev[i], t = base + e.t;
                if (t > horizon) break;
                if (t >= now - 0.03) voice(ctx, mx, e, Math.max(t, now), inst);
                i++;
            }
        };
        pump();
        const timer = opts.horizon ? 0 : setInterval(pump, 40);
        return {
            at, comp,
            stop(fade) {
                if (stopped) return; stopped = true; clearInterval(timer);
                const f = fade === undefined ? 0.4 : fade, n = ctx.currentTime;
                try { g.gain.cancelScheduledValues(n); g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), n); g.gain.exponentialRampToValueAtTime(0.0001, n + Math.max(0.02, f)); } catch (e) {}
                setTimeout(() => { try { g.disconnect(); } catch (e) {} }, (f + 3) * 1000);
            },
            setVol(v) { try { g.gain.setTargetAtTime(Math.max(0.0001, v), ctx.currentTime, 0.1); } catch (e) {} }
        };
    }

    // ---------------- BGM（ほかのゲーム・ホーム） ----------------
    const BGM = {
        on: false, vol: 0.5, cur: null, curId: null,
        load() { try { const s = JSON.parse(localStorage.getItem('inamu_bgm') || '{}'); this.on = !!s.on; if (typeof s.vol === 'number') this.vol = s.vol; } catch (e) {} },
        save() { try { localStorage.setItem('inamu_bgm', JSON.stringify({ on: this.on, vol: this.vol })); } catch (e) {} },
        set(on, vol) { if (on !== undefined) this.on = !!on; if (vol !== undefined) this.vol = Math.max(0, Math.min(1, vol)); this.save(); if (this.cur) this.cur.setVol(this.level()); this.tick(); },
        level() { return this.vol * 0.55; },
        // 今の画面に合う曲（リズムは自分の曲を流すので止める）
        pick() {
            if (!this.on || this.vol <= 0) return null;
            const open = n => window[n] && window[n].isOpen && window[n].isOpen();
            if (open('RhythmGame')) return null;
            if (open('BlockGame')) return 'neon';
            if (open('IdleFarm')) return 'matsuri';
            if (open('TowerDefense')) return 'cola';
            try { if (typeof gameState !== 'undefined' && gameState.isPlaying) return 'secret'; } catch (e) {}
            return 'march';
        },
        tick() {
            const id = this.pick();
            if (id === this.curId) return;
            if (this.cur) { this.cur.stop(1.2); this.cur = null; this.curId = null; }
            const SM = window.SoundManager;
            if (!id || !SM || !SM.ctx || SM.ctx.state !== 'running') return;
            this.cur = play(SONGS[id], { loop: true, gap: 1.0, vol: this.level(), fadeIn: 1.5, at: SM.ctx.currentTime + 0.3 });
            this.curId = id;
        },
        initUI() {
            const chk = document.getElementById('check-bgm'), sl = document.getElementById('volume-bgm');
            if (chk) { chk.checked = this.on; chk.addEventListener('change', () => { try { SoundManager.init(); SoundManager.resume(); } catch (e) {} this.set(chk.checked); }); }
            if (sl) { sl.value = Math.round(this.vol * 100); sl.addEventListener('input', () => this.set(undefined, sl.value / 100)); }
        }
    };
    BGM.load();
    if (typeof document !== 'undefined') {
        const go = () => { BGM.initUI(); setInterval(() => BGM.tick(), 1000); };
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
        // 画面を押すまで音は出せないので、押したらすぐ確かめる
        document.addEventListener('pointerdown', () => setTimeout(() => BGM.tick(), 50), true);
    }
    window.Music = { SONGS, compose, chart, play, randomSong, BGM };
})();
