// ===============================================================
// 🔊 音とエフェクト（2026-11-21）
//   - 音はファイルを使わず、ブラウザの中で作る（読み込みが軽い）
//   - 2026-12-01: 電子音っぽさをへらした。世界ごとの音は「たたいたものの音」（木・石・金属・ガラス・マリンバ・鐘。下の NATURAL）。
//     のこりの四角い波・のこぎりの波は、やわらかい三角の波にして、こもらせる。鳴らすたびに高さを少しだけゆらす（同じ音のくり返しにしない）
//   - ユニットごとに「撃つ音・置いた音・やられた音・投げた音」と、撃ったときの光を持つ
//   - 左右の位置に合わせて、音が左右のスピーカーから聞こえる
//   - 同じ音は短い間に何度も鳴らさない・同時に鳴る音の数に上限（重くならないように）
//   main.js より先に読み込む
// ===============================================================

// 音の部品: T = 音程のある音、N = ザーッという音（ノイズ）
//   f→f2 へ d 秒かけて変わる。v = 大きさ、at = 何秒あとに鳴らすか、lp = こもらせる
const SOUND_RECIPES = (() => {
const T = (w, f, f2, d, v, o) => Object.assign({ w, f, f2, d, v }, o || {});
const N = (ft, ff, ff2, d, v, o) => Object.assign({ n: 1, ft, ff, ff2, d, v }, o || {});
return {
    // ---- 稲が撃つ音 ----
    fire: {
        RICE_BASIC: [T('triangle', 880, 520, 0.06, 0.05)],
        RICE_SPREAD: [T('sine', 660, 990, 0.05, 0.045), T('sine', 790, 1180, 0.05, 0.035, { at: 0.03 })],
        RICE_SEEKER: [T('sine', 420, 1300, 0.14, 0.045), T('square', 1300, 1250, 0.04, 0.012, { at: 0.12, lp: 4000 })],
        RICE_BURST: [T('square', 320, 160, 0.04, 0.03, { lp: 2500 }), T('square', 320, 160, 0.04, 0.026, { at: 0.05, lp: 2500 }), T('square', 320, 160, 0.04, 0.022, { at: 0.1, lp: 2500 })],
        RICE_LASER: [T('sawtooth', 2200, 500, 0.16, 0.035, { lp: 3200 }), T('sine', 1100, 1100, 0.12, 0.02)],
        RICE_POISON: [T('sine', 260, 420, 0.09, 0.05), T('sine', 330, 520, 0.07, 0.04, { at: 0.06 }), N('bandpass', 800, 800, 0.08, 0.025)],
        RICE_FROST: [T('sine', 2100, 2600, 0.1, 0.025), N('highpass', 5000, 5000, 0.12, 0.03), T('triangle', 1600, 1500, 0.08, 0.02, { at: 0.04 })],
        RICE_SNIPER: [N('highpass', 1800, 1800, 0.05, 0.08), T('square', 240, 70, 0.14, 0.045, { lp: 1200 })],
        // シークレットの系統ごと
        'F:rapid': [T('square', 900, 700, 0.035, 0.022, { lp: 4000 })],
        'F:area': [N('lowpass', 900, 300, 0.12, 0.055), T('sine', 160, 80, 0.12, 0.06)],
        'F:snipe': [N('highpass', 2000, 2000, 0.05, 0.07), T('sawtooth', 300, 90, 0.15, 0.035, { lp: 1500 })],
        'F:homing': [T('sine', 500, 1400, 0.12, 0.04)],
        'F:guard': [T('triangle', 220, 200, 0.12, 0.05)],
        'F:hinder': [T('sine', 400, 250, 0.15, 0.04), T('sine', 407, 256, 0.15, 0.03)],
        'F:support': [T('sine', 1320, 1320, 0.1, 0.025), T('sine', 1760, 1760, 0.12, 0.02, { at: 0.05 })],
        FINAL: [T('sawtooth', 110, 55, 0.18, 0.05, { lp: 1200 }), T('sine', 1760, 1320, 0.12, 0.025)],
        _default: [T('triangle', 700, 420, 0.06, 0.045)]
    },
    // ---- 置いた（出てきた）音 ----
    summon: {
        RICE_SHIELD_WOOD: [T('triangle', 180, 150, 0.08, 0.09), N('lowpass', 900, 400, 0.06, 0.06)],
        RICE_SHIELD_IRON: [T('square', 620, 600, 0.25, 0.03, { lp: 2500 }), T('square', 930, 910, 0.2, 0.022, { lp: 2500 })],
        RICE_SHIELD_MAGIC: [T('sine', 880, 880, 0.1, 0.04), T('sine', 1110, 1110, 0.1, 0.04, { at: 0.06 }), T('sine', 1320, 1320, 0.16, 0.04, { at: 0.12 })],
        RICE_LASER: [T('sawtooth', 600, 1800, 0.12, 0.025, { lp: 3000 }), T('sine', 1200, 1600, 0.1, 0.03, { at: 0.06 })],
        RICE_POISON: [T('sine', 200, 320, 0.1, 0.05), T('sine', 260, 380, 0.1, 0.04, { at: 0.08 })],
        RICE_FROST: [T('sine', 1800, 2400, 0.12, 0.03), N('highpass', 6000, 6000, 0.15, 0.025)],
        RICE_SNIPER: [T('square', 400, 400, 0.04, 0.025, { lp: 3000 }), T('square', 600, 600, 0.06, 0.025, { at: 0.06, lp: 3000 })],
        rice: [T('sine', 400, 800, 0.08, 0.06), T('triangle', 800, 1200, 0.06, 0.04, { at: 0.07 })],
        cola: [N('bandpass', 3000, 6000, 0.18, 0.035), T('sine', 900, 1300, 0.05, 0.03)],
        soda: [T('sine', 500, 900, 0.05, 0.04), T('sine', 700, 1200, 0.05, 0.035, { at: 0.05 }), T('sine', 600, 1100, 0.05, 0.03, { at: 0.1 })],
        secret: [T('square', 523, 523, 0.1, 0.028, { lp: 3000 }), T('square', 659, 659, 0.1, 0.028, { at: 0.09, lp: 3000 }), T('square', 784, 784, 0.1, 0.028, { at: 0.18, lp: 3000 }), T('square', 1047, 1047, 0.25, 0.032, { at: 0.27, lp: 3000 })],
        FINAL: [T('sawtooth', 220, 220, 0.5, 0.025, { lp: 1800 }), T('sawtooth', 277, 277, 0.5, 0.022, { lp: 1800 }), T('sawtooth', 330, 330, 0.5, 0.022, { lp: 1800 }), T('sine', 880, 1760, 0.5, 0.025)]
    },
    // ---- コーラを投げた音 ----
    throw: {
        COLA_STRAIGHT: [T('sawtooth', 1400, 180, 0.18, 0.045, { lp: 4000 }), N('bandpass', 4000, 1500, 0.15, 0.04)],
        COLA_BOUNCE: [T('sine', 180, 620, 0.12, 0.07), T('sine', 300, 700, 0.1, 0.04, { at: 0.12 })],
        COLA_SPLIT: [N('bandpass', 2500, 2500, 0.06, 0.08), T('triangle', 1200, 400, 0.08, 0.04, { at: 0.04 })],
        COLA_CHARGE: [T('sawtooth', 60, 180, 0.35, 0.055, { lp: 700 }), N('lowpass', 400, 1200, 0.3, 0.05)],
        COLA_PIERCE: [N('highpass', 800, 4000, 0.22, 0.06), T('sine', 700, 1400, 0.15, 0.03)],
        COLA_SPREAD: [T('triangle', 1300, 1900, 0.08, 0.04), T('triangle', 1600, 2400, 0.08, 0.035, { at: 0.05 }), N('highpass', 6000, 6000, 0.1, 0.03)],
        COLA_MEGATON: [T('sine', 90, 40, 0.4, 0.12), N('lowpass', 300, 100, 0.35, 0.1)],
        COLA_BLACK: [T('sine', 500, 55, 0.45, 0.07), T('sine', 503, 57, 0.45, 0.05)],
        COLA_MENTOS: [N('bandpass', 1200, 5000, 0.4, 0.07, { q: 2 }), T('sine', 300, 900, 0.3, 0.03)],
        COLA_ZERO: [T('square', 1500, 2400, 0.07, 0.022, { lp: 5000 }), T('square', 2400, 1500, 0.07, 0.018, { at: 0.07, lp: 5000 })],
        _default: [N('bandpass', 2000, 4000, 0.15, 0.05), T('triangle', 300, 120, 0.12, 0.05)]
    },
    // ---- やられた音（材質ごと） ----
    death: {
        rice: [N('lowpass', 1500, 300, 0.15, 0.08), T('triangle', 300, 90, 0.12, 0.05)],
        wood: [N('lowpass', 1200, 200, 0.2, 0.1), T('triangle', 140, 70, 0.15, 0.07)],
        iron: [T('square', 420, 200, 0.3, 0.035, { lp: 2000 }), N('highpass', 2500, 2500, 0.15, 0.05)],
        magic: [T('sine', 1300, 300, 0.3, 0.05), T('sine', 1650, 380, 0.3, 0.03)],
        cola: [N('bandpass', 3000, 800, 0.3, 0.07), T('sine', 600, 150, 0.2, 0.04)],
        soda: [T('sine', 900, 200, 0.15, 0.06), N('highpass', 3000, 3000, 0.1, 0.03)],
        secret: [T('sawtooth', 400, 60, 0.5, 0.05, { lp: 1500 }), N('lowpass', 800, 100, 0.5, 0.08)]
    },
    // ---- 当たった音（材質ごと・とても短い） ----
    hit: {
        rice: [T('triangle', 1400, 900, 0.03, 0.028)],
        wood: [T('triangle', 260, 200, 0.04, 0.06), N('lowpass', 1200, 1200, 0.03, 0.03)],
        iron: [T('square', 1800, 1750, 0.07, 0.016, { lp: 4000 })],
        magic: [T('sine', 2000, 2400, 0.06, 0.025)],
        cola: [N('bandpass', 3500, 3500, 0.04, 0.035)],
        soda: [T('sine', 1200, 1600, 0.04, 0.03)],
        secret: [T('triangle', 900, 700, 0.05, 0.032)],
        player: [T('square', 150, 60, 0.12, 0.05, { lp: 900 }), N('lowpass', 900, 900, 0.1, 0.06)]
    },
    // ---- 出来事 ----
    event: {
        toss: [N('bandpass', 1200, 2400, 0.1, 0.03), T('sine', 300, 500, 0.08, 0.03)],
        merge: [T('sine', 523, 523, 0.08, 0.05), T('sine', 659, 659, 0.08, 0.05, { at: 0.06 }), T('sine', 784, 784, 0.08, 0.05, { at: 0.12 }), T('sine', 1047, 1047, 0.18, 0.05, { at: 0.18 })],
        secret: [T('square', 392, 392, 0.12, 0.03, { lp: 3000 }), T('square', 523, 523, 0.12, 0.03, { at: 0.1, lp: 3000 }), T('square', 659, 659, 0.12, 0.03, { at: 0.2, lp: 3000 }), T('square', 784, 784, 0.12, 0.03, { at: 0.3, lp: 3000 }), T('square', 1047, 1047, 0.45, 0.04, { at: 0.4, lp: 3000 }), N('highpass', 5000, 9000, 0.6, 0.03, { at: 0.4 })],
        final: [T('sawtooth', 110, 220, 0.8, 0.04, { lp: 1500 }), T('sawtooth', 165, 330, 0.8, 0.03, { lp: 1500 }), T('sine', 880, 1760, 0.8, 0.03), N('highpass', 3000, 9000, 0.8, 0.03)],
        boom: [N('lowpass', 800, 100, 0.4, 0.13), T('sine', 70, 35, 0.35, 0.12)],
        clash: [T('square', 1200, 1100, 0.05, 0.022, { lp: 5000 }), N('highpass', 3000, 3000, 0.04, 0.03)],
        bubble: [T('sine', 800, 1600, 0.06, 0.05)],
        pew: [T('triangle', 150, 40, 0.1, 0.05)]
    },
    // ---- 画面の操作 ----
    ui: {
        click: [T('square', 1000, 1000, 0.025, 0.02, { lp: 4000 })],
        open: [T('sine', 600, 900, 0.06, 0.04)],
        close: [T('sine', 900, 600, 0.06, 0.035)],
        start: [N('bandpass', 600, 3000, 0.3, 0.04), T('square', 392, 392, 0.1, 0.025, { lp: 3000, at: 0.05 }), T('square', 523, 523, 0.1, 0.025, { lp: 3000, at: 0.13 }), T('square', 659, 659, 0.2, 0.03, { lp: 3000, at: 0.21 })],
        count: [T('square', 880, 880, 0.08, 0.03, { lp: 3000 })],
        go: [T('square', 1320, 1320, 0.25, 0.04, { lp: 3000 }), T('square', 660, 660, 0.25, 0.025, { lp: 3000 })],
        win: [T('square', 523, 523, 0.12, 0.035, { lp: 3500 }), T('square', 659, 659, 0.12, 0.035, { at: 0.12, lp: 3500 }), T('square', 784, 784, 0.12, 0.035, { at: 0.24, lp: 3500 }), T('square', 1047, 1047, 0.5, 0.04, { at: 0.36, lp: 3500 }), T('triangle', 262, 262, 0.86, 0.04)],
        lose: [T('triangle', 392, 392, 0.2, 0.05), T('triangle', 349, 349, 0.2, 0.05, { at: 0.2 }), T('triangle', 311, 311, 0.2, 0.05, { at: 0.4 }), T('triangle', 262, 262, 0.6, 0.05, { at: 0.6 })],
        alarm: [T('sawtooth', 600, 900, 0.15, 0.03, { lp: 2500 }), T('sawtooth', 600, 900, 0.15, 0.03, { at: 0.2, lp: 2500 }), T('sawtooth', 600, 900, 0.15, 0.03, { at: 0.4, lp: 2500 })],
        heart: [T('sine', 70, 50, 0.1, 0.12), T('sine', 65, 45, 0.12, 0.09, { at: 0.16 })],
        bell: [T('sine', 392, 390, 1.6, 0.05), T('sine', 392, 390, 1.6, 0.05, { at: 1.2 })],
        error: [T('square', 200, 150, 0.12, 0.03, { lp: 2000 })],
        achieve: [T('sine', 784, 784, 0.08, 0.05), T('sine', 988, 988, 0.08, 0.05, { at: 0.07 }), T('sine', 1175, 1175, 0.08, 0.05, { at: 0.14 }), T('sine', 1568, 1568, 0.3, 0.05, { at: 0.21 })]
    },
    // ---- 🀄 麻雀 ----
    mj: {
        tile: [N('bandpass', 2600, 1800, 0.045, 0.07), T('square', 1900, 1500, 0.02, 0.018, { lp: 4500 })],
        draw: [N('bandpass', 1800, 1400, 0.03, 0.03)],
        call: [T('square', 660, 880, 0.08, 0.035, { lp: 3000 }), T('square', 880, 880, 0.12, 0.03, { at: 0.08, lp: 3000 })],
        riichi: [T('sine', 523, 523, 0.1, 0.05), T('sine', 784, 784, 0.3, 0.05, { at: 0.1 }), N('highpass', 4000, 8000, 0.3, 0.02, { at: 0.1 })],
        dora: [T('sine', 1175, 1568, 0.15, 0.035)]
    },
    // ---- 🏰 キングディフェンス ----
    td: {
        rice: [T('triangle', 1400, 900, 0.05, 0.02)],
        laser: [T('sawtooth', 1800, 600, 0.18, 0.025, { lp: 5000 }), N('highpass', 4000, 8000, 0.12, 0.02)],
        frost: [N('bandpass', 4000, 6000, 0.25, 0.03), T('sine', 2000, 2600, 0.2, 0.02)],
        launch: [T('square', 300, 520, 0.12, 0.03, { lp: 2000 }), N('bandpass', 900, 1600, 0.1, 0.03)],
        blast: [N('lowpass', 1200, 120, 0.45, 0.12), T('sine', 90, 40, 0.4, 0.1)],
        die: [T('square', 520, 180, 0.12, 0.025, { lp: 2500 }), N('bandpass', 1500, 600, 0.1, 0.03)],
        coin: [T('square', 1318, 1318, 0.05, 0.02, { lp: 5000 }), T('square', 1760, 1760, 0.08, 0.02, { at: 0.05, lp: 5000 })],
        place: [T('sine', 300, 600, 0.08, 0.05), N('lowpass', 900, 300, 0.08, 0.04)],
        upgrade: [T('sine', 523, 523, 0.07, 0.04), T('sine', 784, 784, 0.07, 0.04, { at: 0.06 }), T('sine', 1047, 1047, 0.15, 0.04, { at: 0.12 })],
        awaken: [T('sawtooth', 220, 880, 0.6, 0.035, { lp: 2500 }), T('square', 523, 1047, 0.6, 0.02, { lp: 3000 }), N('highpass', 3000, 9000, 0.7, 0.03, { at: 0.2 })],
        castle: [N('lowpass', 600, 80, 0.4, 0.13), T('square', 140, 60, 0.3, 0.05, { lp: 900 })],
        boss: [T('sawtooth', 70, 55, 1.1, 0.06, { lp: 600 }), T('sawtooth', 104, 82, 1.1, 0.04, { lp: 700 }), N('lowpass', 400, 120, 1.0, 0.05)],
        thunder: [N('lowpass', 6000, 200, 0.7, 0.16), T('sawtooth', 1200, 60, 0.5, 0.05, { lp: 4000 })],
        heal: [T('sine', 660, 990, 0.25, 0.04), T('sine', 880, 1320, 0.3, 0.035, { at: 0.12 })],
        stop: [T('sine', 1600, 200, 0.6, 0.04), N('bandpass', 3000, 500, 0.6, 0.03)],
        wave: [T('square', 392, 392, 0.12, 0.03, { lp: 2500 }), T('square', 523, 523, 0.18, 0.03, { at: 0.12, lp: 2500 })],
        clear: [T('square', 523, 523, 0.12, 0.035, { lp: 3500 }), T('square', 659, 659, 0.12, 0.035, { at: 0.12, lp: 3500 }), T('square', 784, 784, 0.12, 0.035, { at: 0.24, lp: 3500 }), T('square', 1047, 1047, 0.6, 0.04, { at: 0.36, lp: 3500 })]
    },
    // ---- 🌾 いなむー農園 ----
    farm: {
        tap: [N('bandpass', 2400, 1400, 0.06, 0.05), T('triangle', 700, 1100, 0.05, 0.025)],
        buy: [T('square', 880, 880, 0.05, 0.025, { lp: 4000 }), T('square', 1320, 1320, 0.08, 0.025, { at: 0.05, lp: 4000 })],
        upgrade: [T('sine', 523, 523, 0.07, 0.04), T('sine', 659, 659, 0.07, 0.04, { at: 0.07 }), T('sine', 1047, 1047, 0.18, 0.04, { at: 0.14 })],
        golden: [T('sine', 1568, 2093, 0.25, 0.03), T('sine', 2093, 2637, 0.3, 0.025, { at: 0.12 })],
        catch: [T('square', 784, 784, 0.08, 0.035, { lp: 4000 }), T('square', 1047, 1047, 0.08, 0.035, { at: 0.08, lp: 4000 }), T('square', 1568, 1568, 0.25, 0.04, { at: 0.16, lp: 4000 })],
        rebirth: [T('sine', 262, 1047, 1.0, 0.05), T('triangle', 392, 1568, 1.0, 0.03), N('highpass', 3000, 9000, 1.0, 0.02, { at: 0.3 })],
        season: [T('sine', 659, 659, 0.15, 0.03), T('sine', 880, 880, 0.3, 0.03, { at: 0.15 })]
    },
    // ---- 🕯 灯の底（2026-12-05）: 細い剣・パリィの金属音・むしの音 ----
    dp: {
        slash: [N('highpass', 3000, 6000, 0.07, 0.05), T('sine', 1800, 900, 0.06, 0.02)],
        hit: [N('bandpass', 1400, 700, 0.06, 0.06), T('triangle', 300, 150, 0.06, 0.04)],
        back: [N('bandpass', 2000, 600, 0.12, 0.08), T('sine', 220, 90, 0.18, 0.07), T('sine', 1320, 1760, 0.12, 0.025, { at: 0.04 })],
        clank: [T('square', 1500, 1400, 0.06, 0.02, { lp: 5000 }), N('highpass', 4000, 4000, 0.05, 0.03)],
        guard: [N('highpass', 2500, 4000, 0.05, 0.02)],
        parry: [T('sine', 2093, 2093, 0.25, 0.05), T('sine', 3136, 3136, 0.3, 0.03, { at: 0.02 }), N('highpass', 5000, 5000, 0.08, 0.05)],
        dodge: [N('bandpass', 900, 2600, 0.15, 0.04)],
        jump: [T('sine', 300, 500, 0.06, 0.025)],
        hurt: [T('triangle', 220, 80, 0.25, 0.08), N('lowpass', 1200, 200, 0.2, 0.07)],
        pick: [T('sine', 1400, 1900, 0.04, 0.018)],
        heal: [T('sine', 660, 990, 0.2, 0.04), T('sine', 990, 1320, 0.2, 0.03, { at: 0.08 })],
        level: [T('sine', 523, 523, 0.08, 0.04), T('sine', 784, 784, 0.08, 0.04, { at: 0.08 }), T('sine', 1047, 1047, 0.25, 0.04, { at: 0.16 })],
        pickc: [T('sine', 880, 1320, 0.1, 0.04)],
        wind: [T('sawtooth', 200, 420, 0.2, 0.02, { lp: 1200 })],
        shoot: [T('sine', 700, 300, 0.15, 0.03)],
        needle: [T('triangle', 2200, 1600, 0.04, 0.015)],
        quake: [N('lowpass', 600, 120, 0.3, 0.07), T('sine', 80, 40, 0.3, 0.06)],
        blade: [N('bandpass', 2500, 1200, 0.15, 0.025)],
        star: [T('sine', 1760, 880, 0.15, 0.03), N('highpass', 3000, 3000, 0.1, 0.03)],
        boom: [N('lowpass', 700, 90, 0.4, 0.12), T('sine', 60, 30, 0.4, 0.1)],
        bigboom: [N('lowpass', 1600, 60, 0.75, 0.2), T('sine', 95, 24, 0.75, 0.2), T('triangle', 180, 40, 0.22, 0.12), N('bandpass', 2400, 500, 0.12, 0.09)],
        thud: [N('lowpass', 1100, 120, 0.28, 0.12), T('sine', 120, 45, 0.28, 0.12), N('bandpass', 2000, 700, 0.06, 0.05)],
        rush: [N('bandpass', 500, 1900, 0.35, 0.09), T('sine', 90, 60, 0.3, 0.07)],
        boss: [T('sawtooth', 110, 40, 1.0, 0.05, { lp: 900 }), N('lowpass', 900, 80, 1.0, 0.09)],
        alarm: [T('triangle', 147, 147, 0.6, 0.06), T('triangle', 139, 139, 0.6, 0.05, { at: 0.3 })],
        start: [T('sine', 392, 392, 0.3, 0.03), T('sine', 523, 523, 0.5, 0.03, { at: 0.2 })],
        clear: [T('sine', 523, 523, 0.2, 0.04), T('sine', 659, 659, 0.2, 0.04, { at: 0.18 }), T('sine', 784, 784, 0.2, 0.04, { at: 0.36 }), T('sine', 1047, 1047, 0.8, 0.045, { at: 0.54 })],
        die: [T('triangle', 330, 110, 1.0, 0.06)],
        miss: [T('square', 200, 150, 0.12, 0.03, { lp: 2000 })]
    },
    // ---- 🎵 リズム（叩いた音。レーンごとに高さが変わる） ----
    rh: {
        // 🎵 ノーツを押した音（2026-11-29: 曲に負けないように、大きく・はっきりした「タンッ」に。レーンごとに少し高さが変わる）
        tick: [N('bandpass', 2500, 1800, 0.035, 0.07, { q: 1.2 }), T('sine', 1600, 1600, 0.03, 0.035)],
        down: [T('sine', 2200, 2200, 0.04, 0.04)],
        perfect: [N('bandpass', 3800, 2600, 0.045, 0.39, { q: 0.9 }), N('highpass', 7000, 9000, 0.03, 0.156), T('triangle', 1568, 1568, 0.09, 0.195), T('sine', 3136, 3136, 0.07, 0.078, { at: 0.005 }), T('sine', 240, 120, 0.05, 0.208)],
        great: [N('bandpass', 3200, 2200, 0.045, 0.338, { q: 0.9 }), N('highpass', 7000, 9000, 0.025, 0.117), T('triangle', 1319, 1319, 0.08, 0.156), T('sine', 220, 110, 0.05, 0.182)],
        good: [N('bandpass', 2400, 1600, 0.045, 0.286, { q: 0.9 }), T('triangle', 988, 988, 0.07, 0.117), T('sine', 200, 100, 0.05, 0.156)],
        flick: [N('highpass', 2500, 9000, 0.12, 0.286), N('bandpass', 3500, 2500, 0.04, 0.234, { q: 0.9 }), T('sine', 900, 2400, 0.1, 0.156)],
        release: [T('sine', 1760, 2350, 0.09, 0.156), N('highpass', 5000, 8000, 0.07, 0.13), T('triangle', 1568, 1568, 0.06, 0.091)],
        miss: [T('square', 160, 100, 0.09, 0.05, { lp: 1000 }), N('lowpass', 600, 200, 0.07, 0.08)],
        combo: [T('square', 1047, 1047, 0.07, 0.025, { lp: 5000 }), T('square', 1319, 1319, 0.07, 0.025, { at: 0.07, lp: 5000 }), T('square', 1568, 1568, 0.07, 0.025, { at: 0.14, lp: 5000 }), T('square', 2093, 2093, 0.2, 0.03, { at: 0.21, lp: 5000 }), N('highpass', 5000, 9000, 0.4, 0.02, { at: 0.2 })],
        fc: [T('square', 784, 784, 0.1, 0.035, { lp: 4000 }), T('square', 988, 988, 0.1, 0.035, { at: 0.1, lp: 4000 }), T('square', 1175, 1175, 0.1, 0.035, { at: 0.2, lp: 4000 }), T('square', 1568, 1568, 0.6, 0.04, { at: 0.3, lp: 4000 }), T('triangle', 392, 392, 0.9, 0.05, { at: 0.3 }), N('highpass', 4000, 9000, 0.9, 0.03, { at: 0.3 })],
        ap: [T('sawtooth', 523, 523, 0.1, 0.03, { lp: 3500 }), T('sawtooth', 659, 659, 0.1, 0.03, { at: 0.09, lp: 3500 }), T('sawtooth', 784, 784, 0.1, 0.03, { at: 0.18, lp: 3500 }), T('sawtooth', 1047, 1047, 0.1, 0.03, { at: 0.27, lp: 3500 }), T('square', 1319, 1319, 0.1, 0.03, { at: 0.36, lp: 4000 }), T('square', 2093, 2093, 0.9, 0.04, { at: 0.45, lp: 5000 }), T('triangle', 262, 262, 1.3, 0.06, { at: 0.45 }), N('highpass', 3000, 9000, 1.3, 0.035, { at: 0.45 })]
    },
    // ---- 🟦 ブロック ----
    bk: {
        move: [T('square', 520, 520, 0.018, 0.012, { lp: 3000 })],
        soft: [T('square', 330, 300, 0.02, 0.012, { lp: 2000 })],
        rotate: [T('triangle', 760, 1000, 0.035, 0.025)],
        rotspin: [T('triangle', 900, 1500, 0.06, 0.035), T('sine', 1800, 2400, 0.06, 0.02, { at: 0.02 })],
        hold: [T('sine', 400, 900, 0.08, 0.03), N('bandpass', 2000, 4500, 0.07, 0.025)],
        hard: [N('lowpass', 1800, 200, 0.12, 0.09), T('sine', 180, 55, 0.13, 0.1), T('square', 2000, 1200, 0.02, 0.01, { lp: 4000 })],
        lock: [T('triangle', 320, 230, 0.05, 0.04), N('bandpass', 2600, 1800, 0.03, 0.03)],
        clear1: [T('square', 784, 784, 0.08, 0.03, { lp: 4500 }), N('highpass', 3000, 7000, 0.18, 0.03)],
        clear2: [T('square', 784, 784, 0.07, 0.03, { lp: 4500 }), T('square', 988, 988, 0.12, 0.03, { at: 0.06, lp: 4500 }), N('highpass', 3000, 7000, 0.22, 0.035)],
        clear3: [T('square', 784, 784, 0.06, 0.03, { lp: 4500 }), T('square', 988, 988, 0.06, 0.03, { at: 0.05, lp: 4500 }), T('square', 1175, 1175, 0.14, 0.032, { at: 0.1, lp: 4500 }), N('highpass', 3000, 8000, 0.26, 0.04)],
        clear4: [T('sawtooth', 523, 523, 0.06, 0.03, { lp: 4000 }), T('sawtooth', 659, 659, 0.06, 0.03, { at: 0.05, lp: 4000 }), T('sawtooth', 784, 784, 0.06, 0.03, { at: 0.1, lp: 4000 }), T('square', 1047, 1047, 0.3, 0.035, { at: 0.15, lp: 5000 }), T('sine', 130, 65, 0.4, 0.1), N('highpass', 2500, 9000, 0.5, 0.045)],
        tspin: [T('sawtooth', 300, 1200, 0.22, 0.03, { lp: 3000 }), T('square', 1175, 1175, 0.08, 0.03, { at: 0.18, lp: 4500 }), T('square', 1568, 1568, 0.25, 0.032, { at: 0.26, lp: 4500 }), N('highpass', 3000, 9000, 0.4, 0.035, { at: 0.18 })],
        b2b: [T('sine', 1568, 1568, 0.08, 0.03), T('sine', 2093, 2093, 0.2, 0.03, { at: 0.07 })],
        pc: [T('square', 523, 523, 0.1, 0.035, { lp: 4000 }), T('square', 659, 659, 0.1, 0.035, { at: 0.1, lp: 4000 }), T('square', 784, 784, 0.1, 0.035, { at: 0.2, lp: 4000 }), T('square', 1047, 1047, 0.1, 0.035, { at: 0.3, lp: 4000 }), T('square', 1319, 1319, 0.1, 0.035, { at: 0.4, lp: 4000 }), T('square', 2093, 2093, 0.7, 0.04, { at: 0.5, lp: 5000 }), N('highpass', 3000, 9000, 1.0, 0.04, { at: 0.5 })],
        garbage: [N('lowpass', 600, 90, 0.32, 0.12), T('square', 95, 50, 0.25, 0.05, { lp: 600 })],
        attack: [N('bandpass', 1000, 5200, 0.18, 0.05), T('sawtooth', 300, 1300, 0.14, 0.02, { lp: 3000 })],
        danger: [T('sine', 72, 50, 0.1, 0.13), T('sine', 66, 45, 0.12, 0.1, { at: 0.16 })],
        ko: [N('lowpass', 2500, 70, 0.9, 0.16), T('sawtooth', 420, 40, 0.8, 0.05, { lp: 1500 }), T('sine', 90, 30, 0.7, 0.12)]
    }
};
})();
// ===== 🔔 2026-12-01: 自然な音（たたいたものの音）。世界ごとに作り直した =====
//   M(高さ, 材質, 長さ, 大きさ) … 木・石（樹脂）・金属・ガラス・マリンバ・鐘。材質ごとに「鳴る音の高さの比」と「消える早さ」がちがう
//   それぞれを、すぐ鳴ってすっと消える sine の音（T）を重ねて作る
const MAT = {
    wood: [[1, 1, 1], [2.4, 0.45, 0.55], [3.9, 0.22, 0.35]],
    stone: [[1, 1, 1], [1.58, 0.6, 0.7], [2.37, 0.4, 0.5], [3.2, 0.25, 0.35]],
    metal: [[1, 1, 1], [2.76, 0.5, 0.8], [5.4, 0.3, 0.6], [8.93, 0.15, 0.4]],
    glass: [[1, 1, 1], [2.32, 0.4, 0.7], [4.25, 0.2, 0.5]],
    marimba: [[1, 1, 1], [4, 0.22, 0.35], [10, 0.05, 0.15]],
    bell: [[1, 1, 1], [2, 0.5, 0.85], [2.76, 0.4, 0.7], [5.4, 0.25, 0.5], [8.9, 0.1, 0.3]]
};
const M = (f, mat, d, v, o) => MAT[mat].map(([r, a, k]) => Object.assign({ w: 'sine', f: f * r, f2: f * r, d: d * k, v: v * a }, o || {}));
const N2 = (ft, ff, ff2, d, v, o) => Object.assign({ n: 1, ft, ff, ff2, d, v }, o || {});
const T2 = (w, f, f2, d, v, o) => Object.assign({ w, f, f2, d, v }, o || {});
const click = (ff, v, o) => N2('highpass', ff, ff, 0.008, v, o);              // こつっ（当たった瞬間）
const arp = (notes, mat, step, d, v, o) => [].concat(...notes.map((f, i) => M(f, mat, d, v, Object.assign({}, o || {}, { at: ((o && o.at) || 0) + i * step }))));
const NATURAL = {
    ui: {
        click: [N2('bandpass', 3200, 3200, 0.012, 0.035, { q: 1.5 }), ...M(1800, 'wood', 0.04, 0.018)],
        open: [N2('bandpass', 700, 2200, 0.12, 0.022, { q: 0.8 }), ...M(1320, 'glass', 0.18, 0.01, { at: 0.03 })],
        close: [N2('bandpass', 2200, 700, 0.12, 0.02, { q: 0.8 }), ...M(990, 'glass', 0.15, 0.009, { at: 0.02 })],
        start: [...arp([523, 659, 784], 'marimba', 0.09, 0.55, 0.05), N2('bandpass', 4000, 9000, 0.4, 0.01, { at: 0.18 })],
        count: [N2('bandpass', 2500, 2500, 0.012, 0.05, { q: 2 }), ...M(880, 'wood', 0.12, 0.06)],
        go: [N2('bandpass', 2800, 2800, 0.012, 0.06, { q: 2 }), ...M(1175, 'wood', 0.15, 0.06), ...M(1760, 'bell', 0.7, 0.03, { at: 0.01 })],
        win: [...arp([523, 659, 784], 'bell', 0.12, 0.7, 0.035), ...M(1047, 'bell', 1.3, 0.04, { at: 0.36 }), ...M(262, 'marimba', 1.0, 0.05, { at: 0.36 })],
        lose: [...arp([392, 349, 311], 'marimba', 0.2, 0.45, 0.05), ...M(262, 'marimba', 0.9, 0.05, { at: 0.6 })],
        alarm: [...arp([880, 880, 880], 'bell', 0.2, 0.25, 0.03)],
        bell: [...M(392, 'bell', 2.2, 0.045), ...M(392, 'bell', 2.2, 0.045, { at: 1.2 })], // 🔔 いなむ～の鐘の塔
        error: [...M(170, 'wood', 0.14, 0.07), N2('lowpass', 700, 300, 0.06, 0.03)],
        achieve: [...arp([1568, 1976, 2349], 'bell', 0.07, 0.5, 0.028), ...M(3136, 'bell', 0.9, 0.028, { at: 0.21 })]
    },
    // ☗ ♟ 将棋・チェス（駒を置く音）
    bg: {
        shogi: [click(2200, 0.16), ...M(1050, 'wood', 0.07, 0.09), ...M(1900, 'wood', 0.04, 0.05), T2('sine', 200, 120, 0.05, 0.07)],
        shogiCap: [click(2200, 0.17), ...M(1050, 'wood', 0.07, 0.09), ...M(1900, 'wood', 0.04, 0.05), T2('sine', 200, 120, 0.05, 0.07), click(2600, 0.08, { at: 0.07 }), ...M(1250, 'wood', 0.05, 0.05, { at: 0.07 })],
        chess: [N2('lowpass', 1800, 900, 0.02, 0.05), ...M(480, 'wood', 0.09, 0.09), ...M(1150, 'wood', 0.05, 0.035), T2('sine', 130, 80, 0.06, 0.08)],
        chessCap: [N2('lowpass', 1800, 900, 0.02, 0.05), ...M(480, 'wood', 0.09, 0.09), T2('sine', 130, 80, 0.06, 0.08), N2('lowpass', 2200, 1000, 0.02, 0.04, { at: 0.06 }), ...M(620, 'wood', 0.08, 0.07, { at: 0.06 })],
        check: [...M(1319, 'bell', 0.5, 0.025)]
    },
    // ⚫ リバーシ（石を置く・ひっくり返る）
    rv: {
        place: [click(2800, 0.1), ...M(2100, 'stone', 0.05, 0.06), T2('sine', 220, 140, 0.04, 0.05)],
        flip: [click(4000, 0.04), ...M(3000, 'stone', 0.03, 0.025)]
    },
    // 🀄 麻雀（樹脂の牌がぶつかる音）
    mj: {
        tile: [click(3000, 0.09), ...M(2400, 'stone', 0.05, 0.05), ...M(3700, 'stone', 0.035, 0.03, { at: 0.012 }), N2('bandpass', 1200, 800, 0.03, 0.03)],
        draw: [N2('bandpass', 1500, 900, 0.06, 0.03, { q: 0.7 }), ...M(2600, 'stone', 0.03, 0.02, { at: 0.04 })],
        call: [...M(784, 'bell', 0.3, 0.03), ...M(1047, 'bell', 0.45, 0.03, { at: 0.08 })],
        riichi: [click(3000, 0.06), ...M(1900, 'wood', 0.08, 0.05), ...M(1047, 'bell', 0.8, 0.035, { at: 0.1 })],
        dora: [...M(1568, 'bell', 0.5, 0.025)]
    },
    // 🏰 キング（弓・魔法・爆発・コイン）
    td: {
        rice: [N2('bandpass', 2500, 1500, 0.03, 0.02), ...M(900, 'wood', 0.05, 0.018)],
        laser: [N2('highpass', 3000, 6000, 0.15, 0.022), ...M(2200, 'glass', 0.15, 0.014)],
        frost: [N2('bandpass', 5000, 7000, 0.25, 0.028), ...M(2600, 'glass', 0.25, 0.014)],
        launch: [N2('lowpass', 900, 300, 0.12, 0.06), T2('sine', 160, 90, 0.1, 0.05)],
        blast: [N2('lowpass', 1200, 120, 0.45, 0.12), T2('sine', 90, 40, 0.4, 0.1)],
        die: [N2('bandpass', 1500, 500, 0.1, 0.035), ...M(600, 'wood', 0.06, 0.025)],
        coin: [...M(2000, 'metal', 0.15, 0.025), ...M(2600, 'metal', 0.2, 0.022, { at: 0.05 })],
        place: [...M(300, 'wood', 0.1, 0.07), N2('lowpass', 900, 300, 0.08, 0.04)],
        upgrade: arp([523, 784, 1047], 'bell', 0.06, 0.35, 0.035),
        castle: [N2('lowpass', 600, 80, 0.4, 0.13), ...M(120, 'wood', 0.3, 0.06)],
        boss: [T2('sine', 70, 55, 1.1, 0.08), N2('lowpass', 300, 100, 1.0, 0.06), ...M(110, 'metal', 1.2, 0.02)],
        thunder: [N2('lowpass', 6000, 200, 0.8, 0.18), N2('lowpass', 400, 60, 1.2, 0.12, { at: 0.1 })],
        heal: arp([660, 880, 1320], 'glass', 0.1, 0.4, 0.03),
        stop: [...M(1600, 'glass', 0.6, 0.03), N2('bandpass', 3000, 500, 0.6, 0.03)],
        wave: arp([392, 523], 'marimba', 0.12, 0.4, 0.045),
        clear: [...arp([523, 659, 784], 'bell', 0.12, 0.7, 0.035), ...M(1047, 'bell', 1.4, 0.04, { at: 0.36 })]
    },
    // 🌾 農園（葉っぱ・コイン・鐘）
    farm: {
        tap: [N2('bandpass', 2400, 1400, 0.06, 0.04), ...M(700, 'wood', 0.05, 0.02)],
        buy: [...M(2000, 'metal', 0.12, 0.022), ...M(2700, 'metal', 0.18, 0.02, { at: 0.05 })],
        upgrade: arp([523, 659, 1047], 'marimba', 0.07, 0.4, 0.04),
        golden: arp([1568, 2093, 2637], 'bell', 0.1, 0.5, 0.025),
        catch: arp([784, 1047, 1568], 'bell', 0.08, 0.6, 0.03),
        rebirth: [N2('highpass', 2000, 9000, 1.0, 0.03), ...arp([262, 392, 523, 784], 'bell', 0.2, 1.2, 0.035)],
        season: [...arp([1319, 1760, 2093, 1568], 'glass', 0.09, 0.6, 0.015)]
    },
    // 🟦 ブロック
    bk: {
        move: [N2('bandpass', 4200, 4200, 0.008, 0.018, { q: 2 })],
        soft: [N2('bandpass', 2500, 2500, 0.01, 0.014, { q: 2 })],
        rotate: [N2('bandpass', 1800, 3200, 0.04, 0.022, { q: 1 }), ...M(1400, 'wood', 0.03, 0.014)],
        rotspin: [N2('bandpass', 1500, 4000, 0.07, 0.028), ...M(1760, 'glass', 0.15, 0.02, { at: 0.02 })],
        hold: [N2('bandpass', 900, 2400, 0.08, 0.028, { q: 0.8 }), ...M(880, 'wood', 0.06, 0.03)],
        hard: [N2('lowpass', 1400, 200, 0.1, 0.1), T2('sine', 140, 55, 0.12, 0.12), ...M(300, 'wood', 0.08, 0.05)],
        lock: [...M(420, 'wood', 0.06, 0.05), N2('bandpass', 1800, 1200, 0.02, 0.03)],
        clear1: [...M(1047, 'marimba', 0.35, 0.05), N2('highpass', 5000, 9000, 0.2, 0.015)],
        clear2: [...arp([1047, 1319], 'marimba', 0.06, 0.35, 0.05), N2('highpass', 5000, 9000, 0.22, 0.018)],
        clear3: [...arp([1047, 1319, 1568], 'marimba', 0.05, 0.38, 0.05), N2('highpass', 5000, 9000, 0.26, 0.02)],
        clear4: [...arp([523, 659, 784], 'marimba', 0.05, 0.4, 0.05), ...M(1047, 'bell', 0.9, 0.04, { at: 0.15 }), T2('sine', 130, 65, 0.4, 0.1), N2('highpass', 3000, 9000, 0.5, 0.03)],
        tspin: [N2('bandpass', 1000, 5000, 0.2, 0.03), ...M(1175, 'bell', 0.5, 0.035, { at: 0.15 }), ...M(1568, 'bell', 0.6, 0.035, { at: 0.23 })],
        b2b: [...M(1568, 'bell', 0.4, 0.025), ...M(2093, 'bell', 0.5, 0.025, { at: 0.07 })],
        pc: [...arp([523, 659, 784, 1047, 1319], 'bell', 0.1, 0.6, 0.032), ...M(2093, 'bell', 1.4, 0.035, { at: 0.5 }), N2('highpass', 3000, 9000, 1.0, 0.03, { at: 0.5 })],
        garbage: [N2('lowpass', 500, 80, 0.35, 0.12), T2('sine', 80, 45, 0.3, 0.08)],
        attack: [N2('bandpass', 800, 4000, 0.2, 0.05, { q: 0.7 })],
        ko: [N2('lowpass', 2000, 60, 1.0, 0.16), T2('sine', 90, 30, 0.8, 0.12), ...M(220, 'metal', 0.8, 0.03)]
    },
    // 🎵 リズム（叩いた音: 木の打楽器＋シェイカー。レーンごとの高さは pitch で）
    rh: {
        perfect: [N2('highpass', 6000, 8000, 0.04, 0.12), ...M(1568, 'marimba', 0.14, 0.2), N2('bandpass', 2600, 2000, 0.03, 0.25, { q: 1 }), T2('sine', 180, 90, 0.06, 0.18)],
        great: [N2('highpass', 6000, 8000, 0.035, 0.09), ...M(1319, 'marimba', 0.13, 0.17), N2('bandpass', 2400, 1800, 0.03, 0.22, { q: 1 }), T2('sine', 170, 85, 0.05, 0.16)],
        good: [...M(988, 'marimba', 0.12, 0.13), N2('bandpass', 2000, 1500, 0.03, 0.18, { q: 1 }), T2('sine', 160, 80, 0.05, 0.14)],
        flick: [N2('bandpass', 1500, 7000, 0.12, 0.25, { q: 0.8 }), ...M(2093, 'glass', 0.12, 0.08)],
        release: [...M(2349, 'glass', 0.1, 0.12), N2('highpass', 6000, 8000, 0.05, 0.08)],
        miss: [N2('lowpass', 500, 200, 0.08, 0.08), T2('sine', 120, 80, 0.07, 0.06)],
        combo: [...arp([1047, 1319, 1568], 'bell', 0.07, 0.4, 0.025), ...M(2093, 'bell', 0.6, 0.028, { at: 0.21 })],
        fc: [...arp([784, 988, 1175], 'bell', 0.1, 0.6, 0.032), ...M(1568, 'bell', 1.2, 0.035, { at: 0.3 }), ...M(392, 'marimba', 0.9, 0.05, { at: 0.3 })],
        ap: [...arp([523, 659, 784, 1047, 1319], 'bell', 0.09, 0.6, 0.03), ...M(2093, 'bell', 1.6, 0.035, { at: 0.45 }), ...M(262, 'marimba', 1.3, 0.06, { at: 0.45 }), N2('highpass', 3000, 9000, 1.3, 0.025, { at: 0.45 })]
    }
};
for (const g in NATURAL) SOUND_RECIPES[g] = Object.assign(SOUND_RECIPES[g] || {}, NATURAL[g]);

const SoundManager = {
    ctx: null,
    masterGain: null,
    volume: 0.8,
    muted: false,
    active: 0,          // いま鳴っている音の数
    MAX_VOICES: 48,     // これより多いときは、新しい音を鳴らさない（たたいた音は、いくつかの音を重ねるので多め）
    _noise: null,
    init() {
        if (this.ctx) return;
        try {
            this.ctx = new (window.AudioContext || window.webkitAudioContext)();
            this.masterGain = this.ctx.createGain();
            this.masterGain.gain.setValueAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime);
            // 大きな音がたくさん重なっても割れないように
            const comp = this.ctx.createDynamicsCompressor();
            this.masterGain.connect(comp);
            comp.connect(this.ctx.destination);
        } catch (e) {}
    },
    setVolume(val) {
        this.volume = Math.max(0, Math.min(1, val));
        if (this.masterGain && this.ctx) this.masterGain.gain.setValueAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime);
    },
    setMute(mute) {
        this.muted = !!mute;
        if (this.masterGain && this.ctx) this.masterGain.gain.setValueAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime);
    },
    resume() {
        if (this.ctx && this.ctx.state === 'suspended') { try { this.ctx.resume(); } catch (e) {} }
    },
    // 鳴らしてよいか: 音が止まっている（まだ画面を押していない・裏のタブ）ときは作らない
    //   同じ音は gap ミリ秒に1回まで（弾がたくさん出たときに音を作りすぎて重くなるのを防ぐ）
    _last: {},
    can(name, gap = 50) {
        if (!this.ctx || this.muted || this.ctx.state !== 'running') return false;
        if (name === 'victory') return true;
        const now = performance.now();
        if (now - (this._last[name] || 0) < gap) return false;
        this._last[name] = now;
        return true;
    },
    getDest() {
        this.init();
        return this.masterGain || (this.ctx ? this.ctx.destination : null);
    },
    noiseBuffer() {
        if (!this._noise) {
            const len = this.ctx.sampleRate;
            const b = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
            const d = b.getChannelData(0);
            for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
            this._noise = b;
        }
        return this._noise;
    },
    // recipe（部品の配列）を鳴らす。pan: -1(左)〜1(右)、pitch: 高さの倍率、important: 上限をこえても鳴らす
    play(recipe, pan = 0, pitch = 1, important = false) {
        if (!recipe || !this.ctx) return;
        if (!important && this.active >= this.MAX_VOICES) return;
        const c = this.ctx;
        let out = this.getDest();
        if (pan && c.createStereoPanner) {
            const p = c.createStereoPanner();
            p.pan.value = Math.max(-1, Math.min(1, pan));
            p.connect(out);
            out = p;
        }
        const now = c.currentTime;
        pitch *= 1 + (Math.random() - 0.5) * 0.03; // 少しだけゆらす
        for (const l of recipe) {
            const t = now + (l.at || 0);
            const g = c.createGain();
            const v = l.v || 0.05;
            g.gain.setValueAtTime(0.0001, t);
            g.gain.exponentialRampToValueAtTime(v, t + Math.min(0.01, l.d / 4));
            g.gain.exponentialRampToValueAtTime(0.0001, t + l.d);
            let src;
            if (l.n) {
                src = c.createBufferSource();
                src.buffer = this.noiseBuffer();
                const f = c.createBiquadFilter();
                f.type = l.ft || 'lowpass';
                f.frequency.setValueAtTime(l.ff * pitch, t);
                if (l.ff2 && l.ff2 !== l.ff) f.frequency.exponentialRampToValueAtTime(l.ff2 * pitch, t + l.d);
                if (l.q) f.Q.value = l.q;
                src.connect(f); f.connect(g);
                src.start(t, Math.random() * 0.5);
            } else {
                src = c.createOscillator();
                const harsh = l.w === 'square' || l.w === 'sawtooth'; // 電子音っぽい波は、やわらかく
                src.type = harsh ? 'triangle' : (l.w || 'sine');
                src.frequency.setValueAtTime(l.f * pitch, t);
                if (l.f2 && l.f2 !== l.f) src.frequency.exponentialRampToValueAtTime(Math.max(20, l.f2 * pitch), t + l.d);
                if (l.lp || harsh) {
                    const f = c.createBiquadFilter();
                    f.type = 'lowpass'; f.frequency.value = Math.min(l.lp || 3500, 3500);
                    src.connect(f); f.connect(g);
                } else src.connect(g);
                src.start(t);
            }
            src.stop(t + l.d + 0.03);
            g.connect(out);
            this.active++;
            src.onended = () => { this.active--; try { g.disconnect(); } catch (e) {} };
        }
    },
    // 名前で鳴らす（group: fire/summon/throw/death/hit/event/ui）
    sfx(group, key, opts = {}) {
        this.init(); this.resume();
        const tab = SOUND_RECIPES[group];
        if (!tab) return;
        const recipe = tab[key] || tab._default;
        if (!recipe) return;
        if (!this.can(group + ':' + key, opts.gap === undefined ? 50 : opts.gap)) return;
        this.play(recipe, opts.pan || 0, opts.pitch || 1, !!opts.important);
    },

    // ---- 前からある呼び方（そのまま使える） ----
    playSummon() { this.sfx('event', 'toss'); },
    playFire() { this.sfx('event', 'pew'); },
    playHit() { this.sfx('event', 'clash'); },
    playExplosion() { this.sfx('event', 'boom', { gap: 80 }); },
    playVictory() { this.sfx('ui', 'win', { gap: 0, important: true }); }
};

// ===============================================================
// ✨ ユニットごとのエフェクト（撃った・置いた・やられた・投げた）と、画面のゆれ
// ===============================================================
const FX_STYLES = {
    RICE_BASIC: ['#fff7a8', 'spark'], RICE_SPREAD: ['#9be37a', 'ring'], RICE_SEEKER: ['#7ef2ff', 'spark'], RICE_BURST: ['#ffb347', 'flash'],
    RICE_LASER: ['#00ffff', 'beam'], RICE_POISON: ['#c07af0', 'bubbles'], RICE_FROST: ['#cfeaff', 'snow'], RICE_SNIPER: ['#ff6b6b', 'cross'],
    RICE_SHIELD_WOOD: ['#d39a5c', 'square'], RICE_SHIELD_IRON: ['#dfe7f0', 'square'], RICE_SHIELD_MAGIC: ['#c9a6ff', 'ring'],
    COLA_STRAIGHT: ['#9ff3ff', 'zap'], COLA_BOUNCE: ['#ffd166', 'ring'], COLA_SPLIT: ['#ff9f43', 'spark'], COLA_CHARGE: ['#ff6b3d', 'flash'],
    COLA_PIERCE: ['#ffffff', 'beam'], COLA_SPREAD: ['#ffe066', 'star'], COLA_MEGATON: ['#e74c3c', 'ring'], COLA_BLACK: ['#9b59b6', 'implode'],
    COLA_MENTOS: ['#a8ffde', 'bubbles'], COLA_ZERO: ['#e8eef2', 'spark'],
    SODA_SMALL: ['#8fe3ff', 'bubbles'], SODA_MEDIUM: ['#6fd3ff', 'bubbles'], SODA_LARGE: ['#4fb8ff', 'bubbles'],
    'F:rapid': ['#ffd700', 'spark'], 'F:area': ['#ff7f50', 'ring'], 'F:snipe': ['#ff4d6d', 'cross'], 'F:homing': ['#7ef2ff', 'spark'],
    'F:guard': ['#a0c4ff', 'square'], 'F:hinder': ['#b388ff', 'bubbles'], 'F:support': ['#7bed9f', 'star'],
    FINAL: ['#ffffff', 'star']
};

const Fx = {
    list: [],
    MAX: 160,
    families: {},  // シークレットのキー → 系統（main.js が入れる）
    shakeAmt: 0,
    hurt: 0,       // 自分が大きなダメージを受けたときの赤いふち
    flash: 0,      // シークレット誕生などの白い光
    isLight: () => false, // 画質「低」か（main.js が入れる）
    shakeOn() { try { return localStorage.getItem('inamu_shake') !== '0'; } catch (e) { return true; } },
    _shake: null,

    // 'S/GATLING_SPRITE' → 系統つきのキー、それ以外はそのまま
    parse(key) {
        if (key && key.startsWith('S/')) {
            const k = key.slice(2), fam = this.families[k] || 'rapid';
            let h = 0; for (let i = 0; i < k.length; i++) h = (h * 31 + k.charCodeAt(i)) >>> 0;
            return { base: 'F:' + fam, pitch: 0.85 + (h % 40) / 100, kind: 'secret' };
        }
        if (key === 'FINAL') return { base: 'FINAL', pitch: 1, kind: 'final' };
        const kind = !key ? 'rice' : key.startsWith('COLA') ? 'cola' : key.startsWith('SODA') ? 'soda' : 'rice';
        return { base: key, pitch: 1, kind };
    },
    material(key) {
        const p = this.parse(key);
        if (p.kind === 'secret' || p.kind === 'final') return 'secret';
        if (key === 'RICE_SHIELD_WOOD') return 'wood';
        if (key === 'RICE_SHIELD_IRON') return 'iron';
        if (key === 'RICE_SHIELD_MAGIC') return 'magic';
        return p.kind;
    },
    pan(x) { return Math.max(-0.8, Math.min(0.8, (x / 576) * 2 - 1)) * 0.8; },

    // ユニットの出来事: kind = fire / summon / death / throw
    unit(kind, key, x, y, side) {
        const p = this.parse(key);
        const pan = this.pan(x);
        if (kind === 'fire') {
            SoundManager.sfx('fire', SOUND_RECIPES.fire[p.base] ? p.base : '_default', { pan, pitch: p.pitch, gap: 70 });
        } else if (kind === 'summon') {
            const k = SOUND_RECIPES.summon[p.base] ? p.base : (p.kind === 'final' ? 'FINAL' : p.kind);
            SoundManager.sfx('summon', k, { pan, pitch: p.pitch, gap: 40 });
        } else if (kind === 'throw') {
            SoundManager.sfx('throw', SOUND_RECIPES.throw[p.base] ? p.base : '_default', { pan, gap: 40 });
        } else if (kind === 'death') {
            SoundManager.sfx('death', this.material(key), { pan, pitch: p.pitch, gap: 60 });
        }
        // 見た目
        if (kind === 'fire' && this.isLight()) return; // 画質「低」: 撃つたびの光は出さない
        const st = FX_STYLES[p.base] || (p.kind === 'cola' ? ['#ffb380', 'spark'] : ['#ffffff', 'spark']);
        const life = kind === 'fire' ? 9 : kind === 'summon' ? 20 : kind === 'death' ? 18 : 14;
        const size = kind === 'fire' ? 9 : kind === 'summon' ? 18 : kind === 'death' ? 16 : 12;
        this.add({ x, y, color: st[0], shape: kind === 'death' ? 'burst' : st[1], life, max: life, size, dir: side === 'right' ? -1 : 1, kind });
    },
    // 出来事: merge / secret / final / boom / toss
    event(name, x, y) {
        const pan = x === undefined ? 0 : this.pan(x);
        const important = name === 'merge' || name === 'secret' || name === 'final';
        SoundManager.sfx('event', name, { pan, gap: important ? 0 : 60, important });
        if (name === 'boom') { this.shake(3); if (x !== undefined) this.add({ x, y, color: '#ff9f43', shape: 'burst', life: 16, max: 16, size: 26 }); }
        if (name === 'merge' && x !== undefined) {
            this.add({ x, y, color: '#ffd700', shape: 'ring', life: 22, max: 22, size: 26 });
            this.add({ x, y, color: '#fff3b0', shape: 'star', life: 22, max: 22, size: 22 });
            this.add({ x, y: y - 14, color: '#ffe066', shape: 'text', text: '合成！', life: 30, max: 30, size: 10 });
        }
        if (name === 'secret' || name === 'final') {
            this.flash = name === 'final' ? 1 : 0.7;
            this.shake(name === 'final' ? 6 : 4);
            if (x !== undefined) {
                this.add({ x, y, color: '#ffd700', shape: 'ring', life: 30, max: 30, size: 48 });
                this.add({ x, y, color: '#ffffff', shape: 'star', life: 30, max: 30, size: 40 });
            }
        }
    },
    // ダメージを受けた（ホストでも参加者でも、ダメージの数字と同じタイミングで呼ばれる）
    onDamage(x, y, amount, kind, mat, mine) {
        if (kind === 'player') {
            SoundManager.sfx('hit', 'player', { pan: this.pan(x), gap: 70 });
            if (amount >= 12) this.shake(Math.min(6, amount / 9));
            if (mine && amount >= 12) this.hurt = Math.min(1, this.hurt + amount / 60);
        } else {
            SoundManager.sfx('hit', mat || 'rice', { pan: this.pan(x), gap: 45 });
            if (!this.isLight()) this.add({ x, y: y + 12, color: '#ffffff', shape: 'flash', life: 4, max: 4, size: 7 });
        }
    },
    shake(n) {
        if (this._shake === null) this._shake = this.shakeOn();
        if (!this._shake) return;
        this.shakeAmt = Math.min(8, Math.max(this.shakeAmt, n));
    },
    add(e) {
        this.list.push(e);
        if (this.list.length > this.MAX) this.list.splice(0, this.list.length - this.MAX);
    },
    reset() { this.list = []; this.shakeAmt = 0; this.hurt = 0; this.flash = 0; },
    // 毎フレーム（描く前）: 画面のゆれの量
    shakeOffset() {
        if (this.shakeAmt < 0.3) { this.shakeAmt = 0; return [0, 0]; }
        const a = this.shakeAmt;
        this.shakeAmt *= 0.82;
        return [(Math.random() - 0.5) * 2 * a, (Math.random() - 0.5) * 2 * a];
    },
    // 盤の上に描く（盤と同じ座標）
    draw(c) {
        if (!this.list.length) return;
        c.save();
        c.lineCap = 'round';
        for (const e of this.list) {
            const t = 1 - e.life / e.max; // 0 → 1
            const a = Math.max(0, e.life / e.max);
            c.globalAlpha = a;
            c.strokeStyle = c.fillStyle = e.color;
            const s = e.size;
            switch (e.shape) {
                case 'ring':
                    c.lineWidth = 2; c.beginPath(); c.arc(e.x, e.y, 3 + s * t, 0, Math.PI * 2); c.stroke(); break;
                case 'flash':
                    c.beginPath(); c.arc(e.x, e.y, s * (1 - t * 0.5), 0, Math.PI * 2); c.fill(); break;
                case 'square': {
                    const r = 6 + s * t; c.lineWidth = 2; c.strokeRect(e.x - r, e.y - r, r * 2, r * 2); break;
                }
                case 'beam':
                    c.lineWidth = 3 * a + 1; c.beginPath(); c.moveTo(e.x, e.y); c.lineTo(e.x + e.dir * (10 + s * 2 * t), e.y); c.stroke(); break;
                case 'cross': {
                    const r = 4 + s * t; c.lineWidth = 1.5;
                    c.beginPath(); c.arc(e.x, e.y, r, 0, Math.PI * 2);
                    c.moveTo(e.x - r - 3, e.y); c.lineTo(e.x + r + 3, e.y); c.moveTo(e.x, e.y - r - 3); c.lineTo(e.x, e.y + r + 3); c.stroke(); break;
                }
                case 'snow': {
                    const r = 3 + s * t; c.lineWidth = 1.5; c.beginPath();
                    for (let i = 0; i < 3; i++) { const an = i * Math.PI / 3; c.moveTo(e.x - Math.cos(an) * r, e.y - Math.sin(an) * r); c.lineTo(e.x + Math.cos(an) * r, e.y + Math.sin(an) * r); }
                    c.stroke(); break;
                }
                case 'bubbles':
                    c.lineWidth = 1.2; c.beginPath();
                    for (let i = 0; i < 3; i++) { const bx = e.x + (i - 1) * 6, by = e.y - 4 - s * t * (1 + i * 0.4); c.moveTo(bx + 2.5, by); c.arc(bx, by, 2.5, 0, Math.PI * 2); }
                    c.stroke(); break;
                case 'zap': {
                    c.lineWidth = 2; c.beginPath(); let px = e.x, py = e.y; c.moveTo(px, py);
                    for (let i = 0; i < 4; i++) { px += e.dir * 5; py += (i % 2 ? -1 : 1) * 4; c.lineTo(px, py); }
                    c.stroke(); break;
                }
                case 'star': case 'burst': {
                    const n = e.shape === 'star' ? 8 : 10, r1 = 3 + s * 0.3 * t, r2 = 4 + s * t;
                    c.lineWidth = e.shape === 'star' ? 2 : 1.6; c.beginPath();
                    for (let i = 0; i < n; i++) { const an = i / n * Math.PI * 2 + (e.shape === 'burst' ? 0.3 : 0); c.moveTo(e.x + Math.cos(an) * r1, e.y + Math.sin(an) * r1); c.lineTo(e.x + Math.cos(an) * r2, e.y + Math.sin(an) * r2); }
                    c.stroke(); break;
                }
                case 'implode':
                    c.lineWidth = 2; c.beginPath(); c.arc(e.x, e.y, Math.max(1, s * (1 - t)), 0, Math.PI * 2); c.stroke(); break;
                case 'text':
                    c.font = 'bold 10px ' + (typeof GAME_FONT !== 'undefined' ? GAME_FONT : 'sans-serif');
                    c.textAlign = 'center'; c.lineWidth = 3; c.strokeStyle = '#000';
                    c.fillText(e.text, e.x, e.y - 10 * t); break;
                default: { // spark
                    const r1 = 2 + s * 0.4 * t, r2 = 3 + s * t; c.lineWidth = 1.5; c.beginPath();
                    for (let i = 0; i < 4; i++) { const an = i * Math.PI / 2 + Math.PI / 4; c.moveTo(e.x + Math.cos(an) * r1, e.y + Math.sin(an) * r1); c.lineTo(e.x + Math.cos(an) * r2, e.y + Math.sin(an) * r2); }
                    c.stroke();
                }
            }
            e.life--;
        }
        c.restore();
        this.list = this.list.filter(e => e.life > 0);
    },
    // 画面全体（盤の座標ではなく、キャンバスいっぱい）: 赤いふち・白い光
    drawScreen(c, w, h) {
        if (this.hurt > 0.02) {
            const a = this.hurt * 0.45, b = Math.round(Math.min(w, h) * 0.06);
            c.fillStyle = `rgba(255, 30, 30, ${a})`;
            c.fillRect(0, 0, w, b); c.fillRect(0, h - b, w, b); c.fillRect(0, 0, b, h); c.fillRect(w - b, 0, b, h);
            this.hurt *= 0.9;
        } else this.hurt = 0;
        if (this.flash > 0.02) {
            c.fillStyle = `rgba(255, 255, 240, ${this.flash * 0.6})`;
            c.fillRect(0, 0, w, h);
            this.flash *= 0.85;
        } else this.flash = 0;
    }
};
// ほかのファイル（キング・農園・リズム・ブロック・音楽）から window.SoundManager で使えるように
window.SoundManager = SoundManager;
window.Fx = Fx;
