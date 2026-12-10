// =====================================================================
// 🎼 リズムの曲の楽譜（2026-12-03 作り直し・すべてオリジナル）
//   読み方は music.js の「楽譜で書く曲」を見てね。music.js より前に読み込む
//   1曲ごとに、ジャンル・調・テンポ・リズムの形・展開を変えている
//     march  J-POP（マーチ風ポップ・最後のサビで半音上がる）
//     cola   FUTURE BASS（ハーフタイムのドロップ・コードを刻む）
//     secret アニソン × J-ROCK（ギターのリフ・サビは四つ打ち・ギターソロ風の16分）
//     matsuri 和風エレクトロニック（篠笛・三味線・太鼓 × 四つ打ち）
//     neon   HARDCORE（ひずんだキック・キックの連打からドロップ）
//     lofi   JAZZ HIPHOP（はねる16分・セブンスのコード・ビブラフォンのソロ）
//     chip   8ビット × FUNK（スラップベースのソロ・16分の裏）
//     rock   METAL（ツーバス・ギャロップ・ブレイクダウン・ギターソロ）
//     trance ORCHESTRAL TRANCE（ストリングスとティンパニ・ブレイクからドロップ）
//     swing  ELECTRO SWING（はねる8分・ブラスのかけあい・クラリネット）
//     techno ACID TECHNO（アシッドのベースがメロディ・ダブのコード）
//     art    ARTCORE（ピアノ・ストリングス・速いブレイクビーツ・ピアノの16分）
// =====================================================================
(function () {
    'use strict';
    // 🎻 よく使う楽器（音色）
    const I = {
        lead: [{ w: 'sawtooth', det: [-6, 6], v: 0.026, fe: [900, 3000, 0.06], q: 1, a: 0.01, d: 0.15, s: 0.75, r: 0.1, vib: [5.5, 10, 0.3] }, { w: 'square', v: 0.008, oct: 12, lp: 3000, d: 0.1, s: 0.5, r: 0.05 }],
        brass: [{ w: 'sawtooth', det: [-8, 0, 8], v: 0.022, fe: [500, 2600, 0.05], q: 1.2, a: 0.015, d: 0.2, s: 0.7, r: 0.12 }],
        piano: [{ w: 'triangle', v: 0.05, a: 0.002, d: 0.6, s: 0.15, r: 0.3 }, { w: 'sine', fm: [2, 1.5, 0.4], v: 0.02, a: 0.002, d: 0.5, s: 0.1, r: 0.3 }, { w: 'sine', v: 0.01, oct: 12, d: 0.2, s: 0, r: 0.1 }],
        bell: [{ w: 'sine', fm: [3.5, 1.2, 0.3], v: 0.028, d: 0.45, s: 0, r: 0.3 }],
        pad: [{ w: 'sawtooth', det: [-10, 0, 10], v: 0.007, lp: 1600, a: 0.3, d: 0.3, s: 0.85, r: 0.5 }],
        str: [{ w: 'sawtooth', det: [-8, 0, 8], v: 0.008, lp: 2200, a: 0.25, d: 0.3, s: 0.9, r: 0.45, vib: [5, 6, 0.4] }],
        str2: [{ w: 'sawtooth', det: [-9, 0, 9], v: 0.02, lp: 2600, a: 0.1, d: 0.3, s: 0.9, r: 0.3, vib: [5.2, 10, 0.35] }, { w: 'triangle', v: 0.012, oct: -12, a: 0.1, d: 0.3, s: 0.8, r: 0.3 }],
        pbass: [{ w: 'sawtooth', v: 0.05, fe: [1200, 400, 0.1], q: 2, d: 0.12, s: 0.6, r: 0.05 }, { w: 'sine', v: 0.07, d: 0.15, s: 0.8, r: 0.05 }],
        sub: [{ w: 'sine', v: 0.16, a: 0.005, d: 0.2, s: 0.85, r: 0.08 }, { w: 'triangle', v: 0.02, oct: 12, lp: 500, d: 0.1, s: 0.4, r: 0.05 }],
        saw: [{ w: 'sawtooth', det: [-22, -9, 0, 9, 22], v: 0.024, lp: 3800, a: 0.01, d: 0.25, s: 0.7, r: 0.15 }],
        superlead: [{ w: 'sawtooth', det: [-25, -12, 0, 12, 25], v: 0.03, lp: 5200, a: 0.005, d: 0.12, s: 0.75, r: 0.1 }, { w: 'square', v: 0.007, oct: 12, lp: 4500, d: 0.1, s: 0.5, r: 0.08 }],
        chop: [{ w: 'square', v: 0.03, bp: [1500, 1.6], a: 0.004, d: 0.12, s: 0.6, r: 0.06, bend: 1.03, vib: [6, 12, 0.15] }, { w: 'sawtooth', v: 0.014, bp: [2800, 3], d: 0.08, s: 0.4, r: 0.05 }, { w: 'sine', v: 0.012, d: 0.1, s: 0.5, r: 0.05 }],
        pluck: [{ w: 'sawtooth', det: [-6, 6], v: 0.02, fe: [5500, 600, 0.12], q: 3, d: 0.15, s: 0, r: 0.08 }],
        arp: [{ w: 'square', v: 0.011, fe: [5000, 1400, 0.06], d: 0.05, s: 0.25, r: 0.03 }],
        pump: [{ w: 'sawtooth', det: [-12, 0, 12], v: 0.008, lp: 2200, a: 0.12, d: 0.1, s: 0.9, r: 0.04 }],
        gtr: [{ w: 'sawtooth', det: [-9, 9], v: 0.016, dist: 8, lp: 2600, d: 0.06, s: 0.75, r: 0.05 }],
        mute: [{ w: 'sawtooth', v: 0.022, dist: 6, fe: [1800, 450, 0.07], d: 0.06, s: 0.1, r: 0.03 }],
        gtrlead: [{ w: 'sawtooth', det: [-5, 5], v: 0.02, dist: 6, lp: 3600, q: 1, a: 0.005, d: 0.1, s: 0.85, r: 0.08, vib: [5.5, 22, 0.25], bend: 0.97 }, { w: 'square', v: 0.005, oct: -12, dist: 3, lp: 2000, d: 0.1, s: 0.6, r: 0.06 }],
        harmg: [{ w: 'sawtooth', det: [-8, 8], v: 0.012, dist: 6, lp: 3000, a: 0.005, d: 0.1, s: 0.8, r: 0.08, vib: [5.5, 18, 0.25] }],
        org: [{ w: 'sine', v: 0.011, a: 0.02, d: 0.1, s: 0.9, r: 0.1 }, { w: 'sine', v: 0.006, oct: 12, a: 0.02, d: 0.1, s: 0.9, r: 0.1 }, { w: 'sine', v: 0.004, oct: 19, a: 0.02, d: 0.1, s: 0.9, r: 0.1 }],
        flute: [{ w: 'sine', v: 0.07, a: 0.03, d: 0.2, s: 0.65, r: 0.2, vib: [5.5, 18, 0.25], br: 0.3 }, { w: 'triangle', v: 0.016, oct: 12, a: 0.03, d: 0.15, s: 0.3, r: 0.2 }],
        koto: [{ w: 'sawtooth', v: 0.022, fe: [4200, 900, 0.18], q: 1.5, d: 0.35, s: 0, r: 0.2, bend: 1.012 }, { w: 'triangle', v: 0.028, d: 0.4, s: 0, r: 0.2 }],
        shami: [{ w: 'sawtooth', v: 0.022, fe: [3000, 600, 0.07], q: 4, d: 0.12, s: 0, r: 0.06, bend: 1.02 }],
        ep: [{ w: 'sine', fm: [1, 1.4, 0.5], v: 0.03, a: 0.004, d: 0.7, s: 0.25, r: 0.3 }, { w: 'sine', fm: [14, 0.2, 0.05], v: 0.004, d: 0.05, s: 0, r: 0.05 }],
        vibe: [{ w: 'sine', fm: [4, 0.6, 0.4], v: 0.034, d: 0.9, s: 0, r: 0.4, vib: [5, 4, 0] }],
        tpt: [{ w: 'sawtooth', v: 0.026, bp: [1300, 1.2], a: 0.03, d: 0.2, s: 0.7, r: 0.12, vib: [5, 12, 0.3] }, { w: 'square', v: 0.006, lp: 1800, a: 0.03, d: 0.2, s: 0.6, r: 0.1 }],
        clar: [{ w: 'square', v: 0.022, lp: 1900, a: 0.03, d: 0.15, s: 0.8, r: 0.1, vib: [5.2, 14, 0.3] }, { w: 'triangle', v: 0.02, a: 0.03, d: 0.15, s: 0.7, r: 0.1 }],
        upright: [{ w: 'triangle', v: 0.16, a: 0.004, d: 0.25, s: 0.3, r: 0.08 }, { w: 'sine', v: 0.05, fm: [1, 0.6, 0.08], d: 0.1, s: 0.2, r: 0.05 }],
        sq: [{ w: 'square', v: 0.024, d: 0.05, s: 0.8, r: 0.03, vib: [6, 15, 0.25] }],
        sq2: [{ w: 'square', v: 0.012, d: 0.04, s: 0.5, r: 0.02 }],
        chipbass: [{ w: 'triangle', v: 0.13, d: 0.05, s: 0.9, r: 0.02 }],
        slap: [{ w: 'sawtooth', v: 0.05, fe: [2600, 500, 0.08], q: 3, a: 0.002, d: 0.12, s: 0.5, r: 0.04 }, { w: 'sine', v: 0.09, d: 0.15, s: 0.7, r: 0.05 }],
        acid: [{ w: 'sawtooth', v: 0.045, fe: [3000, 320, 0.14], q: 14, a: 0.003, d: 0.1, s: 0.45, r: 0.03 }, { w: 'sine', v: 0.05, d: 0.1, s: 0.6, r: 0.03 }],
        stab: [{ w: 'sawtooth', det: [-7, 7], v: 0.016, fe: [2400, 500, 0.15], q: 2, d: 0.15, s: 0, r: 0.1 }],
        reese: [{ w: 'sawtooth', det: [-14, 14], v: 0.05, lp: 900, d: 0.1, s: 0.7, r: 0.04 }, { w: 'sine', v: 0.07, d: 0.1, s: 0.8, r: 0.04 }],
        pizz: [{ w: 'triangle', v: 0.04, d: 0.15, s: 0, r: 0.08 }, { w: 'sawtooth', v: 0.008, lp: 2000, d: 0.1, s: 0, r: 0.05 }],
        horn: [{ w: 'sawtooth', v: 0.022, lp: 1400, a: 0.06, d: 0.3, s: 0.8, r: 0.2, vib: [5, 8, 0.4] }, { w: 'triangle', v: 0.014, a: 0.06, d: 0.3, s: 0.8, r: 0.2 }],
        hit: [{ w: 'sawtooth', det: [-12, 0, 12], v: 0.03, fe: [4000, 800, 0.2], d: 0.25, s: 0, r: 0.2 }],
        coin: [{ w: 'square', v: 0.014, d: 0.08, s: 0.4, r: 0.05 }]
    };
    const M = window.MusicScores = {};

    // ───────────────── 🌾 田植えマーチ（J-POP）D → 最後のサビで E♭ ─────────────────
    //   マーチの小太鼓で始まり、Aメロは休みの多いはずむメロディ、Bメロでのぼって「タタッ・タ」のキメ、サビは7度と B7 で明るく切なく。落ちサビのあと半音上がる
    M.march = {
        name: '🌾 田植えマーチ', genre: 'J-POP', bpm: 128, seed: 11, scale: ['D', 'E', 'F#', 'G', 'A', 'B', 'C#'],
        chords: {
            I: 'Gmaj7 A/G F#m7 Em7,A7',
            A: 'Dmaj7 F#m7 Gmaj7 A6 Bm7 F#m7 Gmaj7 A7sus4,A7',
            B: 'Em7 F#m7 Gmaj7 A Bm7 F#m7 Gmaj7 A7sus4',
            C: 'Gmaj7 A/G F#m7 B7 Em7 A7sus4,A7 Dmaj7,Bm7 Em7,A7',
            D: 'Gmaj7 A/G F#m7 Bb7',
            O: 'D D'
        },
        mel: {
            I: 'r:2 D5:1 E5:1 F#5:2 A5:2 G5:3 F#5:1 E5:2 D5:2 | E5:3 D5:1 C#5:2 D5:2 E5:6 r:2 | r:2 C#5:1 D5:1 E5:2 F#5:2 E5:3 D5:1 C#5:2 A4:2 | B4:2! r:1 B4:1 C#5:2! r:2 E5:2! r:2 A5:2! r:2',
            A: 'r:2 F#4:2 A4:2 A4:1 B4:1 A4:4 F#4:2 E4:2 | r:2 F#4:2 A4:2 A4:1 C#5:1 B4:4 A4:2 F#4:2 | r:2 G4:2 B4:2 B4:1 D5:1 C#5:3 B4:1 A4:2 F#4:2 | E4:4 F#4:2 E4:2 r:8 |'
                + ' r:2 D5:2 D5:1 C#5:1 B4:2 A4:2 B4:2 D5:2 E5:2 | F#5:4 E5:2 C#5:2 A4:4 r:4 | r:2 B4:2 C#5:2 D5:2 E5:2 F#5:2 G5:2 E5:2 | A5:6 G5:2 E5:4 r:4',
            B: 'G4:4 B4:4 D5:6 r:2 | A4:4 C#5:4 E5:6 r:2 | B4:4 D5:4 F#5:4 E5:2 D5:2 | C#5:8 r:4 A4:2 C#5:2 |'
                + ' D5:3 D5:3 E5:2 F#5:3 F#5:3 A5:2 | A5:3 G5:3 F#5:2 E5:4 C#5:4 | D5:2 E5:2 F#5:2 G5:2 A5:2 B5:2 C#6:2 D6:2 | r:16',
            Ca: 'r:2 D5:1 E5:1 F#5:2 A5:2 G5:3 F#5:1 E5:2 D5:2 | E5:3 D5:1 C#5:2 D5:2 E5:6 r:2 | r:2 C#5:1 D5:1 E5:2 F#5:2 E5:3 D5:1 C#5:2 A4:2 |',
            Cb: 'B4:3 C#5:1 D#5:2 F#5:2 A5:6 r:2 | r:2 G5:1 G5:1 F#5:2 G5:2 B5:4 A5:2 G5:2 | A5:4 D5:2 E5:2 G5:3 F#5:1 E5:2 C#5:2 |',
            Cc: 'D5:3 E5:1 F#5:4 F#5:2 E5:2 D5:2 B4:2 | E5:6 r:2 A4:2 B4:2 C#5:2 E5:2',
            Ce: 'D5:3 E5:1 F#5:4 A5:2 G5:2 F#5:2 E5:2 | E5:4 D5:2 E5:2 G5:4 F#5:2 E5:2',
            D: 'Bb4:4 D5:2 F5:2 Ab5:6 r:2',
            O: 'D5:12! r:4 | r:16'
        },
        drums: {
            intro: { k: 'x.......x.......', s: 'X.oox.ooX.o.x.oo' },
            verse: { k: 'x......x..x.....', s: '....x..g....x..g', h: 'x.o.x.o.x.o.x.o.' },
            build: { k: 'x...x...x...x...', s: '....x.......x...', h: 'x...x...x...x...', o: '..x...x...x...x.' },
            chorus: { k: 'x.....x...x.x...', s: '....x.......x..g', h: 'xoxoxoxoxoxoxoxo', tamb: '....x.......x...' },
            soft: { k: 'x.......x.......', h: '..o...o...o...o.' },
            f1: { k: 'x.....x.........', s: '....x.....x.xXxX', h: 'xoxoxoxoxo......' },
            f2: { k: 'x.....x.........', s: '....x...........', t: '........hhmmllff', h: 'xoxoxoxo........' },
            roll: { k: 'x...............', s: 'o.o.x.x.xxxxXXXX' },
            end: { k: 'x...............', c: 'X...............' }
        },
        bass: { I: 'R:4 r:4 R:4 r:4', V: 'R:3 R:1 r:2 5:2 R:2 8:2 7:2 5:2', B: 'R:2 R:2 R:2 R:2 R:2 R:2 R:2 R:2', C: 'R:2 8:2 R:2 8:2 R:2 8:2 5:2 >:2', L: 'R:16', Z: 'r:16' },
        parts: {
            brassD: { ch: 'brass', dbl: 0, max: 3 }, glockD: { ch: 'bell', dbl: 12, max: 2, v: 0.7 },
            pianoV: { ch: 'piano', rh: 'x..x..x...x..x..', len: 2, c: 62 }, padS: { ch: 'pad', pad: true, c: 57 },
            pianoB: { ch: 'piano', rh: 'x.x.x.x.x.x.x.x.', len: 1, c: 64, v: 0.8 }, strB: { ch: 'str', pad: true, c: 60 }, glockB: { ch: 'bell', arp: '0...1...2...3...', len: 3, c: 76, v: 0.7 },
            brassC: { ch: 'brass', rh: '......x.......x.', len: 2, c: 64, v: 0.8 }, pianoC: { ch: 'piano', rh: 'x.xx.xx.x.xx.xx.', len: 1, c: 64, v: 0.75 }, strC: { ch: 'str', pad: true, c: 67 },
            pianoD: { ch: 'piano', rh: 'x.......x.......', len: 8, c: 60 }, harmC: { ch: 'brass', dbl: 0, third: true, v: 0.5, max: 4 },
            brassE: { ch: 'brass', rh: 'x...............', len: 12, c: 64 },
            riser: { fx: 'riser' }, boom: { fx: 'boom' }
        },
        form: [
            { s: 'intro', n: 4, ch: 'I', mel: 'I', dr: 'intro', bs: 'I', pt: ['brassD', 'glockD', 'padS'], kime: { bar: -1, rh: 'X..xX...X...X...', ch: 'brass' } },
            { s: 'A', n: 8, ch: 'A', mel: 'A', dr: 'verse', fill: 'f1', bs: 'V', pt: ['pianoV', 'padS'], cr: true },
            { s: 'B', n: 8, ch: 'B', mel: 'B', dr: 'build', bs: 'B', pt: ['pianoB', 'strB', 'glockB', 'riser'], cr: true, kime: { bar: -1, rh: 'X..X..X...X.X...', ch: 'brass', roll: '..............xX' } },
            { s: 'C', n: 8, ch: 'C', mel: ['Ca', 'Cb', 'Cc'], dr: 'chorus', fill: 'f2', bs: 'C', pt: ['brassC', 'pianoC', 'strC', 'glockD', 'boom'], cr: true },
            { s: 'E', n: 4, ch: 'I', mel: 'I', dr: 'chorus', bs: 'C', pt: ['brassD', 'glockD', 'pianoC'], cr: true, kime: { bar: -1, rh: 'X..xX...X...X...', ch: 'brass' } },
            { s: 'D', n: 4, ch: 'D', mel: ['Ca', 'D'], dr: 'soft', fill: 'roll', bs: 'L', pt: ['pianoD', 'padS', 'riser'] },
            { s: 'C', n: 8, ch: 'C', mel: ['Ca', 'Cb', 'Ce'], tr: 1, dr: 'chorus', fill: 'f2', bs: 'C', pt: ['brassC', 'pianoC', 'strC', 'glockD', 'harmC', 'boom'], cr: true },
            { s: 'outro', n: 2, ch: 'O', mel: 'O', tr: 1, dr: 'end', bs: ['L', 'Z'], pt: ['brassE', 'glockD'] }
        ],
        inst: { lead: I.lead, brass: I.brass, piano: I.piano, bell: I.bell, pad: I.pad, str: I.str, bass: I.pbass },
        mix: { gain: 1.15, rev: 0.42, lead: { rv: 0.2, dl: 0.1 }, brass: { pan: -0.25, rv: 0.2 }, piano: { pan: 0.2, rv: 0.2 }, bell: { pan: 0.35, rv: 0.35, dl: 0.15 }, pad: { rv: 0.4 }, str: { pan: -0.15, rv: 0.45 }, hat: { pan: 0.2 }, tamb: { pan: -0.3 }, snare: { rv: 0.12 }, ghost: { pan: 0.1 }, crash: { pan: -0.2, rv: 0.2 }, _: { rv: 0.1 } }
    };

    // ───────────────── 🥤 コーラのあわ（FUTURE BASS）E ─────────────────
    //   声を切ったようなリード（チョップ）と、3・3・2で刻むスーパーソーのコード。ドロップはハーフタイム（スネアは3拍目）。ビルドのあと1小節の「無音」
    M.cola = {
        name: '🥤 コーラのあわ', genre: 'FUTURE BASS', bpm: 150, seed: 23,
        chords: {
            V: 'Amaj7 E/G# F#m7 Badd9 Amaj7 E/G# C#m7 Badd9',
            U: 'Amaj7 Badd9 C#m7 Badd9',
            X: 'Amaj7 Badd9 G#m7 C#m7 Amaj7 Badd9 Emaj7,G#m7 C#m7',
            O: 'Amaj7 E'
        },
        mel: {
            X1: 'C#6:2 B5:1 G#5:1 r:2 E5:2 r:1 G#5:2 B5:1 C#6:2 B5:2 | r:2 C#6:2 D#6:2 B5:2 r:2 F#5:2 G#5:1 F#5:1 D#5:2 | B5:2 G#5:1 F#5:1 r:2 D#5:2 r:1 F#5:2 G#5:1 B5:2 D#6:2 | C#6:4 B5:2 G#5:2 E5:6 r:2 |',
            X2: 'C#6:2 B5:1 G#5:1 r:2 E5:2 r:1 G#5:2 B5:1 C#6:2 E6:2 | r:2 D#6:2 C#6:2 B5:2 r:2 F#5:2 G#5:1 B5:1 C#6:2 | E6:3 D#6:1 B5:2 G#5:2 F#5:2 G#5:2 B5:2 D#6:2 |',
            X3: 'C#6:6 r:2 B5:1 C#6:1 r:2 E6:2! r:2',
            X4: 'C#6:8! r:8',
            V: 'r:4 E5:2 F#5:2 G#5:3 E5:1 C#5:4 | B4:2 C#5:2 B4:2 G#4:2 r:4 E4:2 F#4:2 | r:4 A4:2 B4:2 C#5:3 E5:1 C#5:2 B4:2 | C#5:6 B4:2 D#5:4 r:4 |'
                + ' r:4 E5:2 F#5:2 G#5:3 B5:1 G#5:4 | F#5:2 E5:2 F#5:2 G#5:2 r:4 B4:2 C#5:2 | E5:4 D#5:2 C#5:2 B4:4 G#4:2 B4:2 | C#5:8 r:8',
            U: 'E5:2 E5:2 F#5:2 G#5:2 E5:2 E5:2 F#5:2 G#5:2 | F#5:2 F#5:2 G#5:2 A5:2 F#5:2 F#5:2 G#5:2 A5:2 | G#5:2 E5:2 G#5:2 B5:2 G#5:1 A5:1 B5:1 C#6:1 D#6:1 E6:1 F#6:1 G#6:1 | r:16',
            O: 'C#6:4 B5:4 G#5:8 | E5:16'
        },
        drums: {
            intro: { k: 'x.........x.....', h: '..o...o...o...o.' },
            verse: { k: 'x.........x.....', s: '........x.......', h: 'x.x.x.x.x.xxx.x.', snap: '....x.......x...' },
            u1: { k: 'x...x...x...x...', s: 'x...x...x...x...' }, u2: { k: 'x.x.x.x.x.x.x.x.', s: 'x.x.x.x.x.x.x.x.' }, u3: { k: 'x.x.x.x.xxxxxxxx', s: 'xxxxxxxxXXXXXXXX' },
            drop: { k: 'x.....x...x.....', s: '........X.......', p: '........x.......', h: '..x...x...x...x.', o: '..............x.' },
            dfill: { k: 'x.....x...x.....', s: '........X...xxXX', p: '........x.......' },
            brk: { h: 'x.x.x.x.x.x.x.x.', snap: '....x.......x...' },
            end: { k: 'x...............', c: 'X...............' }
        },
        bass: { V: 'R:8 5:4 R:4', X: 'R:3 R:3 R:2 R:3 R:3 R:2', L: 'R:16', Z: 'r:16' },
        parts: {
            padV: { ch: 'pad', pad: true, c: 60 }, plk: { ch: 'pluck', arp: '0.2.1.3.2.1.3.4.', len: 1, c: 64, v: 0.8 },
            sawX: { ch: 'saw', rh: 'x..x..x.x..x..x.', len: 2, c: 64 }, pumpX: { ch: 'pump', rh: 'x...x...x...x...', len: 4, c: 60 },
            sparkle: { ch: 'bell', arp: '....3.......4...', len: 2, c: 80, v: 0.6 }, pianoK: { ch: 'piano', rh: 'x...x...x...x...', len: 4, c: 60 },
            sawU: { ch: 'saw', rh: 'x...x...x...x...', len: 3, c: 62, v: 0.6 },
            riser: { fx: 'riser', bar: -2, len: 1 }, boom: { fx: 'boom' }
        },
        form: [
            { s: 'intro', n: 4, ch: 'X', mel: 'X1', dr: 'intro', bs: 'L', pt: ['padV', 'sparkle'] },
            { s: 'A', n: 8, ch: 'V', mel: 'V', dr: 'verse', bs: 'V', pt: ['padV', 'plk'], cr: true },
            { s: 'B', n: 4, ch: 'U', mel: 'U', dr: ['u1', 'u2', 'u3', 'u3'], bs: ['L', 'L', 'L', 'Z'], pt: ['sawU', 'riser'], kime: { bar: -1, rh: 'X...............', ch: 'saw' } },
            { s: 'C', n: 8, ch: 'X', mel: ['X1', 'X2', 'X3'], dr: 'drop', fill4: 'dfill', fill: 'dfill', bs: 'X', pt: ['sawX', 'pumpX', 'sparkle', 'boom'], cr: true },
            { s: 'D', n: 4, ch: 'X', mel: 'X1', leadCh: 'piano', dr: 'brk', bs: 'L', pt: ['padV', 'sparkle'] },
            { s: 'B', n: 4, ch: 'U', mel: 'U', dr: ['u1', 'u2', 'u3', 'u3'], bs: ['L', 'L', 'L', 'Z'], pt: ['sawU', 'plk', 'riser'], kime: { bar: -1, rh: 'X...............', ch: 'saw' } },
            { s: 'C', n: 8, ch: 'X', mel: ['X1', 'X2', 'X4'], dr: 'drop', fill4: 'dfill', bs: 'X', pt: ['sawX', 'pumpX', 'sparkle', 'plk', 'boom'], cr: true },
            { s: 'outro', n: 2, ch: 'O', mel: 'O', dr: 'end', bs: ['L', 'Z'], pt: ['padV'] }
        ],
        inst: { kit: 'trap', lead: I.chop, piano: I.piano, pad: I.pad, pluck: I.pluck, saw: I.saw, pump: I.pump, bell: I.bell, bass: I.sub },
        mix: { gain: 0.85, rev: 0.45, lead: { rv: 0.22, dl: 0.18 }, piano: { rv: 0.3, dl: 0.1 }, saw: { rv: 0.25, vol: 0.9 }, pump: { pan: -0.2, rv: 0.3 }, pluck: { pan: 0.3, rv: 0.2, dl: 0.3 }, bell: { pan: 0.35, rv: 0.4, dl: 0.25 }, pad: { rv: 0.5 }, hat: { pan: 0.2 }, snap: { pan: -0.2, rv: 0.2 }, clap: { rv: 0.2 }, _: { rv: 0.1 } }
    };

    // ───────────────── ✨ シークレット・ラッシュ（アニソン × J-ROCK）Am → C ─────────────────
    //   ギターと同じ動きのリフで始まり、Aメロは低く刻む。Bメロでのぼって「ジャン・ジャン・ジャジャーン」。サビは四つ打ちで高く。間奏はギターソロ風の16分
    M.secret = {
        name: '✨ シークレット・ラッシュ', genre: 'アニソン × J-ROCK', bpm: 176, seed: 37, scale: ['A', 'B', 'C', 'D', 'E', 'F', 'G'],
        chords: {
            I: 'Am F G E7sus4,E7 Fmaj7 G Em7 Am7',
            R: 'Am F G E7sus4,E7',
            A: 'Am Am/G Fmaj7 E7 Am Am/G Dm7 E7',
            B: 'Fmaj7 G Em7 Am Dm7 Em7 Fmaj7 G',
            C: 'Fmaj7 G Em7 Am7 Fmaj7 G E7sus4,E7 Am',
            S: 'Dm7 Em7 Fmaj7 G Dm7 Em7 F,G E7',
            O: 'Am Am'
        },
        mel: {
            R: 'A4:2 A4:1 C5:1 r:1 D5:1 E5:2 G5:2 E5:1 D5:1 C5:2 D5:2 | C5:2 C5:1 F5:1 r:1 E5:1 F5:2 A5:2 G5:1 F5:1 E5:2 C5:2 | B4:2 B4:1 D5:1 r:1 E5:1 G5:2 B5:2 A5:1 G5:1 E5:2 D5:2 | E5:4! r:2 D5:1 E5:1 G#5:4! r:2 B5:2',
            A: 'r:2 E4:1 E4:1 A4:2 B4:2 C5:2 B4:2 A4:2 E4:2 | r:2 E4:1 E4:1 A4:2 B4:2 C5:2 D5:2 C5:2 B4:2 | A4:3 G4:1 A4:2 C5:2 A4:4 r:2 F4:2 | G#4:4 A4:2 B4:2 E4:4 r:4 |'
                + ' r:2 E5:1 E5:1 E5:2 D5:2 C5:2 D5:2 E5:2 C5:2 | r:2 D5:1 D5:1 D5:2 C5:2 B4:2 C5:2 D5:2 B4:2 | C5:2 D5:2 F5:2 E5:2 D5:2 C5:2 A4:2 C5:2 | B4:6 r:2 G#4:2 A4:2 B4:2 D5:2',
            B: 'C5:4 A4:2 C5:2 F5:4 E5:2 C5:2 | D5:4 B4:2 D5:2 G5:4 F5:2 D5:2 | E5:4 D5:2 E5:2 G5:4 B5:4 | A5:8 G5:2 E5:2 C5:2 E5:2 |'
                + ' F5:3 F5:3 E5:2 D5:3 D5:3 C5:2 | E5:3 E5:3 D5:2 B4:4 G4:4 | A4:2 C5:2 E5:2 F5:2 A5:2 C6:2 B5:2 A5:2 | G5:2! r:2 G5:2! r:2 G5:2! r:1 A5:1 B5:4!',
            Ca: 'C6:3 B5:3 A5:2 G5:4 E5:2 G5:2 | A5:3 G5:3 D5:2 D5:4 r:2 B4:1 C5:1 | D5:3 E5:3 G5:2 E5:4 D5:2 C5:2 | C5:4 B4:2 C5:2 E5:6 r:2 |',
            Cb: 'C6:3 B5:3 A5:2 G5:4 A5:2 C6:2 | D6:3 C6:3 B5:2 G5:4 r:2 G5:1 A5:1 | A5:6 B5:2 G#5:4 E5:4 | A5:12! r:4',
            S: 'D5:1 F5:1 A5:1 C6:1 A5:1 F5:1 D5:1 F5:1 A5:2 C6:2 A5:2 F5:2 | E5:1 G5:1 B5:1 D6:1 B5:1 G5:1 E5:1 G5:1 B5:2 D6:2 B5:2 G5:2 | F5:1 A5:1 C6:1 E6:1 C6:1 A5:1 F5:1 A5:1 C6:4 A5:2 G5:2 | G5:4 A5:2 B5:2 D6:4 B5:2 G5:2 |'
                + ' A5:2 G5:2 F5:2 E5:2 D5:2 E5:2 F5:2 A5:2 | G5:2 E5:2 D5:2 B4:2 D5:2 E5:2 G5:2 B5:2 | C6:4 A5:4 D6:4 B5:4 | E6:4! r:2 D6:1 B5:1 G#5:4! r:4',
            O: 'E5:2! r:1 E5:2! r:1 A5:4! r:6 | r:16'
        },
        drums: {
            riff: { k: 'x.....x.x.......', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.' },
            verse: { k: 'x......xx.......', s: '....x..g....x...', h: 'x.x.x.x.x.x.x.x.' },
            pre: { k: 'x...x...x...x...', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.' },
            chorus: { k: 'x...x...x...x...', s: '....x.......x...', o: '..x...x...x...x.', h: 'x...x...x...x...' },
            solo: { k: 'x.x.x.x.x.x.x.x.', s: '....x.......x...', r: 'x.x.x.x.x.x.x.x.' },
            f1: { k: 'x.......x.......', s: '....x...xxxxXXXX' },
            f2: { k: 'x.......', s: '....x...........', t: '........hhmmllff' },
            end: { k: 'x...............', c: 'X...............' }
        },
        bass: { R: 'R:2 R:2 R:2 R:2 R:2 R:2 R:2 R:2', A: 'R:2 r:2 R:2 R:2 r:2 R:2 5:2 R:2', C: 'R:2 R:2 R:2 R:2 R:2 R:2 8:2 R:2', S: 'R:1 R:1 R:1 R:1 R:1 R:1 R:1 R:1 R:1 R:1 R:1 R:1 R:1 R:1 R:1 R:1', L: 'R:16', Z: 'r:16' },
        parts: {
            gtrD: { ch: 'gtr', dbl: -12, max: 2 }, gtrP: { ch: 'gtr', power: true, rh: 'x.......x.......', len: 7, c: 40 }, muteA: { ch: 'mute', power: true, rh: 'x.x.x.x.x.x.x.x.', len: 1, c: 40 },
            gtrB: { ch: 'gtr', power: true, rh: 'x.....x.....x...', len: 4, c: 40 }, pianoB: { ch: 'piano', arp: '0.1.2.3.2.1.0.1.', len: 2, c: 64, v: 0.7 },
            strC: { ch: 'str', pad: true, c: 64 }, synC: { ch: 'bell', dbl: 12, max: 2, v: 0.5 }, harm: { ch: 'harm', dbl: 0, third: true, v: 0.6, max: 4 },
            riser: { fx: 'riser' }, boom: { fx: 'boom' }
        },
        form: [
            { s: 'intro', n: 8, ch: 'I', mel: ['R', 'Ca'], dr: 'riff', fill: 'f1', bs: 'R', pt: ['gtrD', 'gtrP'], cr: true },
            { s: 'A', n: 8, ch: 'A', mel: 'A', dr: 'verse', fill: 'f1', bs: 'A', pt: ['muteA'], cr: true },
            { s: 'B', n: 8, ch: 'B', mel: 'B', dr: 'pre', bs: 'C', pt: ['gtrB', 'pianoB', 'riser'], cr: true, kime: { bar: -1, rh: 'X...X...X..xX...', ch: 'gtr', c: 52 } },
            { s: 'C', n: 8, ch: 'C', mel: ['Ca', 'Cb'], dr: 'chorus', fill: 'f2', bs: 'C', pt: ['gtrP', 'strC', 'synC', 'boom'], cr: true },
            { s: 'E', n: 4, ch: 'R', mel: 'R', dr: 'riff', bs: 'R', pt: ['gtrD', 'gtrP'], cr: true, kime: { bar: -1, rh: 'X.....x...X.X...', ch: null } },
            { s: 'D', n: 8, ch: 'S', mel: 'S', dr: 'solo', bs: 'S', pt: ['gtrP', 'pianoB'], cr: true, kime: { bar: -1, rh: 'X.....xxX.......', ch: 'gtr', c: 52 } },
            { s: 'C', n: 8, ch: 'C', mel: ['Ca', 'Cb'], dr: 'chorus', fill: 'f2', bs: 'C', pt: ['gtrP', 'strC', 'synC', 'harm', 'boom'], cr: true },
            { s: 'outro', n: 2, ch: 'O', mel: 'O', dr: 'end', bs: ['L', 'Z'], pt: ['gtrP'], kime: { bar: 0, rh: 'X..X..X.........', ch: 'gtr', c: 52 } }
        ],
        inst: { kit: 'rock', lead: I.lead, gtr: I.gtr, mute: I.mute, piano: I.piano, str: I.str, bell: I.bell, harm: I.harmg, bass: I.pbass },
        mix: { rev: 0.32, lead: { rv: 0.18, dl: 0.12 }, gtr: { pan: -0.35, rv: 0.1 }, mute: { pan: 0.35, rv: 0.05 }, piano: { pan: 0.25, rv: 0.2 }, str: { pan: -0.1, rv: 0.4 }, bell: { pan: 0.3, rv: 0.3 }, harm: { pan: 0.3, rv: 0.2 }, crash: { pan: -0.2, rv: 0.2 }, ride: { pan: 0.3 }, _: { rv: 0.08 } }
    };

    // ───────────────── 🏮 稲むら祭り（和風エレクトロニック）D（ヨナ抜き） ─────────────────
    //   篠笛のソロ → 三味線と拍子木の掛け合い → 太鼓が「ドン・ドン・ドドドド」と速くなって、四つ打ちのドロップ。間の琴のソロは太鼓なし
    M.matsuri = {
        name: '🏮 稲むら祭り', genre: '和風エレクトロニック', bpm: 145, seed: 53,
        chords: { I: 'D5 D5 Em7 A7sus4', V: 'Em7 D/F# G A Em7 Em7 G A7sus4', U: 'G A Bm7 A7sus4', X: 'Bm7 G A D Bm7 G A7sus4 D', K: 'Bm7 G A7sus4 D', O: 'D D' },
        mel: {
            I: 'r:4 A5:6 B5:2 A5:2 G5:2 | E5:8 D5:4 r:4 | r:4 E5:2 G5:2 A5:4 B5:2 D6:2 | B5:8 A5:4 r:4',
            V: 'E5:4 r:2 G5:2 E5:2 D5:2 B4:4 | D5:4 r:2 E5:2 D5:2 B4:2 A4:4 | B4:2 D5:2 E5:2 G5:2 A5:4 G5:2 E5:2 | E5:8 r:8 |'
                + ' E5:4 r:2 G5:2 A5:2 B5:2 A5:4 | G5:4 r:2 A5:2 G5:2 E5:2 D5:4 | E5:2 G5:2 E5:2 D5:2 B4:2 D5:2 E5:2 G5:2 | A5:8 r:8',
            U: 'D5:2 E5:2 G5:2 E5:2 D5:2 E5:2 G5:2 A5:2 | E5:2 G5:2 A5:2 G5:2 E5:2 G5:2 A5:2 B5:2 | G5:1 A5:1 B5:1 A5:1 G5:1 A5:1 B5:1 D6:1 E6:2 D6:2 E6:2 G6:2 | r:16',
            X: 'B5:3 A5:1 B5:2 D6:2 B5:2 A5:2 G5:2 E5:2 | G5:3 A5:1 B5:4 A5:2 G5:2 E5:4 | E5:3 G5:1 A5:2 B5:2 A5:2 G5:2 E5:2 D5:2 | E5:4 D5:4 r:2 D5:1 E5:1 G5:2 A5:2 |'
                + ' B5:3 A5:1 B5:2 D6:2 E6:2 D6:2 B5:2 A5:2 | B5:3 D6:1 E6:4 D6:2 B5:2 A5:4 | G5:2 A5:2 B5:2 A5:2 G5:2 E5:2 D5:2 E5:2 | D5:8! r:2 A4:2! D5:2! r:2',
            K: 'B4:2 D5:2 E5:2 G5:2 A5:2 G5:2 E5:2 D5:2 | B4:2 G4:2 A4:2 B4:2 D5:4 B4:4 | A4:2 B4:2 D5:2 E5:2 G5:2 E5:2 D5:2 B4:2 | A4:4 D5:4 r:8',
            O: 'D6:8! r:8 | r:16'
        },
        drums: {
            intro: { taiko: 'x.......x.......', kane: 'x...............' },
            verse: { k: 'x...x...x...x...', wood: '..x...x...x...x.', shime: '..x.x..x..x.x..x', taiko: 'x.......x.......' },
            u1: { taiko: 'x...x...x...x...', kane: 'x.......x.......' }, u2: { taiko: 'x.x.x.x.x.x.x.x.', kane: 'x...x...x...x...' }, u3: { taiko: 'xxxxxxxxXXXXXXXX' },
            drop: { k: 'x...x...x...x...', p: '....x.......x...', o: '..x...x...x...x.', taiko: 'x.....x...x.....', kane: 'x.......x.......', shime: '...x...x...x.x.x' },
            dfill: { k: 'x...x...x...x...', p: '....x...........', taiko: '........xxXxXXXX' },
            brk: { kane: 'x.......x.......', wood: '....x.......x...' },
            end: { taiko: 'X...............', kane: 'x...............', c: 'x...............' }
        },
        bass: { V: 'R:6 5:2 R:4 8:4', X: 'r:2 R:2 r:2 R:2 r:2 R:2 r:2 R:2', L: 'R:16', Z: 'r:16' },
        parts: {
            shami: { ch: 'shami', arp: '0.0.2.1.0.0.3.1.', len: 1, c: 57 }, koto: { ch: 'koto', arp: '0.1.2.3.4.3.2.1.', len: 2, c: 69, v: 0.8 },
            sawX: { ch: 'saw', rh: 'x.....x.....x...', len: 4, c: 62, v: 0.9 }, pumpX: { ch: 'pump', rh: 'x...x...x...x...', len: 4, c: 60 },
            padI: { ch: 'pad', pad: true, c: 57 }, flute8: { ch: 'flute2', dbl: -12, v: 0.4 },
            riser: { fx: 'riser', bar: -2, len: 1 }, boom: { fx: 'boom' }
        },
        form: [
            { s: 'intro', n: 4, ch: 'I', mel: 'I', dr: 'intro', bs: 'L', pt: ['padI'] },
            { s: 'A', n: 8, ch: 'V', mel: 'V', dr: 'verse', bs: 'V', pt: ['shami', 'padI'], cr: true },
            { s: 'B', n: 4, ch: 'U', mel: 'U', dr: ['u1', 'u2', 'u3', 'u3'], bs: ['L', 'L', 'L', 'Z'], pt: ['koto', 'riser'], kime: { bar: -1, rh: 'X..X..X.........', ch: 'saw' } },
            { s: 'C', n: 8, ch: 'X', mel: 'X', dr: 'drop', fill4: 'dfill', fill: 'dfill', bs: 'X', pt: ['sawX', 'pumpX', 'koto', 'flute8', 'boom'], cr: true },
            { s: 'D', n: 4, ch: 'K', mel: 'K', leadCh: 'koto', dr: 'brk', bs: 'L', pt: ['padI'] },
            { s: 'B', n: 4, ch: 'U', mel: 'U', dr: ['u1', 'u2', 'u3', 'u3'], bs: ['L', 'L', 'L', 'Z'], pt: ['shami', 'riser'], kime: { bar: -1, rh: 'X..X..X.........', ch: 'saw' } },
            { s: 'C', n: 8, ch: 'X', mel: 'X', dr: 'drop', fill4: 'dfill', bs: 'X', pt: ['sawX', 'pumpX', 'koto', 'shami', 'flute8', 'boom'], cr: true },
            { s: 'outro', n: 2, ch: 'O', mel: 'O', dr: 'end', bs: ['L', 'Z'], pt: ['padI'] }
        ],
        inst: { lead: I.flute, flute2: I.flute, koto: I.koto, shami: I.shami, saw: I.saw, pump: I.pump, pad: I.pad, bass: I.sub },
        mix: { rev: 0.55, lead: { rv: 0.35, dl: 0.12 }, flute2: { pan: 0.2, rv: 0.4 }, koto: { pan: -0.3, rv: 0.35 }, shami: { pan: 0.3, rv: 0.15 }, saw: { rv: 0.25, vol: 0.8 }, pump: { rv: 0.3 }, pad: { rv: 0.5 }, shime: { pan: 0.25, rv: 0.1 }, kane: { pan: -0.2, rv: 0.3 }, taiko: { rv: 0.25 }, wood: { pan: -0.1, rv: 0.15 }, hat: { pan: 0.2 }, clap: { rv: 0.2 }, _: { rv: 0.12 } }
    };

    // ───────────────── ⚡ ネオン・チャージ（HARDCORE）F#m ─────────────────
    //   アルペジオだけで始まり、ひずんだキックの四つ打ち。ビルドはキックが4分→8分→16分と速くなって、スタッター（ドッ・ドッ・ドドドド）でドロップ。ピアノのハーフタイムのブレイク
    M.neon = {
        name: '⚡ ネオン・チャージ', genre: 'HARDCORE', bpm: 190, seed: 71,
        chords: {
            I: 'F#m D A E',
            V: 'F#m F#m/E Dmaj7 C#7 F#m F#m/E Bm7 C#7',
            U: 'Dmaj7 E F#m F#m Dmaj7 E C#7sus4 C#7',
            X: 'F#m D A E F#m D Bm,C#7 F#m',
            X2: 'F#m D A E F#m D Bm7 F#m',
            K: 'Dmaj7 E C#m7 F#m Bm7 E Dmaj7 C#7',
            O: 'F#m F#m'
        },
        mel: {
            Z: 'r:16 | r:16 | r:16 | r:16',
            Xa: 'C#6:2 C#6:2 B5:2 C#6:2 r:2 A5:2 B5:2 C#6:2 | D6:2 D6:2 C#6:2 A5:2 r:2 F#5:2 A5:2 D6:2 | E6:2 E6:2 D6:2 C#6:2 r:2 A5:2 C#6:2 E6:2 | B5:4 G#5:2 E5:2 G#5:4 B5:4 |',
            Xb: 'C#6:2 C#6:2 B5:2 C#6:2 r:2 A5:2 B5:2 C#6:2 | F#6:2 F#6:2 E6:2 D6:2 r:2 C#6:2 D6:2 E6:2 | D6:2 C#6:2 B5:2 F#5:2 G#5:2 B5:2 C#6:2 F6:2 | F#6:6! E6:2 C#6:4 r:4',
            Xc: 'C#6:2 C#6:2 B5:2 C#6:2 r:2 A5:2 B5:2 C#6:2 | F#6:2 F#6:2 E6:2 D6:2 r:2 C#6:2 D6:2 E6:2 | D6:2 E6:2 F#6:2 E6:2 D6:2 C#6:2 B5:2 C#6:2 | F#6:12! r:4',
            V: 'F#5:2 A5:2 C#6:2 A5:2 B5:4 A5:2 F#5:2 | E5:2 F#5:2 A5:2 F#5:2 E5:4 C#5:4 | D5:2 F#5:2 A5:2 C#6:2 B5:2 A5:2 F#5:2 A5:2 | G#5:6 F5:2 G#5:4 r:4 |'
                + ' F#5:2 A5:2 C#6:2 E6:2 D6:4 C#6:2 A5:2 | B5:2 C#6:2 A5:2 F#5:2 E5:4 F#5:2 A5:2 | B5:4 A5:2 B5:2 D6:4 C#6:2 B5:2 | C#6:8 r:8',
            U: 'A5:8 C#6:8 | B5:8 E6:8 | C#6:4 A5:4 F#5:4 A5:4 | C#6:2 A5:2 F#5:2 A5:2 C#6:2 E6:2 F#6:4 |'
                + ' F#6:8 E6:8 | D6:4 E6:4 B5:8 | C#6:2 B5:2 C#6:2 D6:2 E6:1 F#6:1 G#6:1 F#6:1 E6:1 F#6:1 G#6:1 B6:1 | r:16',
            K: 'A5:4 C#6:4 B5:4 A5:4 | G#5:4 B5:4 E6:8 | E6:4 C#6:4 B5:4 G#5:4 | A5:12 r:4 | D6:4 C#6:4 B5:4 F#5:4 | G#5:4 B5:4 E6:4 D6:4 | C#6:4 A5:4 F#5:8 | F5:4 G#5:4 C#6:8',
            O: 'F#5:2! r:1 F#5:2! r:1 F#6:4! r:6 | r:16'
        },
        drums: {
            i0: { o: '..x...x...x...x.' }, i1: { k: 'x...x...x...x...', o: '..x...x...x...x.' },
            verse: { k: 'x...x...x...x...', p: '....x.......x...', o: '..x...x...x...x.', h: 'x.x.x.x.x.x.x.x.' },
            u1: { k: 'x...x...x...x...' }, u2: { k: 'x.x.x.x.x.x.x.x.' }, u3: { k: 'x.x.x.x.x.x.x.x.', s: 'x.x.x.x.x.x.x.x.' }, u4: { k: 'xxxxxxxxxxxxxxxx', s: 'xxxxxxxxXXXXXXXX' },
            drop: { k: 'x...x...x...x...', p: '....x.......x...', o: '..x...x...x...x.', h: 'xoxoxoxoxoxoxoxo' },
            kroll: { k: 'x...x...x.x.xxxx', p: '....x.......x...', s: '............xxXX' },
            brk: { k: 'x.........x.....', s: '........x.......', h: '..o...o...o...o.' },
            end: { k: 'x...............', c: 'X...............' }
        },
        bass: { X: 'r:2 R:2 r:2 R:2 r:2 R:2 r:2 R:2', L: 'R:16', Z: 'r:16' },
        parts: {
            arpI: { ch: 'arp', arp: '0120120120120120', len: 1, c: 66, v: 0.8 }, sawX: { ch: 'saw', rh: '..x...x...x...x.', len: 2, c: 64 },
            pianoV: { ch: 'piano', rh: 'x..x..x.x..x..x.', len: 2, c: 62 }, padK: { ch: 'pad', pad: true, c: 60 }, strK: { ch: 'str', pad: true, c: 67 },
            leadO: { ch: 'lead2', dbl: -12, v: 0.45 }, riser: { fx: 'riser', bar: -2, len: 2 }, boom: { fx: 'boom' }
        },
        form: [
            { s: 'intro', n: 8, ch: 'I', mel: ['Z', 'Xa'], dr: ['i0', 'i0', 'i0', 'i0', 'i1', 'i1', 'i1', 'i1'], fill: 'kroll', bs: ['L'], pt: ['arpI'] },
            { s: 'A', n: 8, ch: 'V', mel: 'V', dr: 'verse', fill: 'kroll', bs: 'X', pt: ['pianoV', 'arpI'], cr: true },
            { s: 'B', n: 8, ch: 'U', mel: 'U', dr: ['u1', 'u1', 'u2', 'u2', 'u3', 'u3', 'u4', 'u4'], bs: ['L', 'L', 'L', 'L', 'L', 'L', 'L', 'Z'], pt: ['strK', 'arpI', 'riser'], kime: { bar: -1, rh: 'X..X..X.X.X.XXXX', ch: 'saw' } },
            { s: 'C', n: 8, ch: 'X', mel: ['Xa', 'Xb'], dr: 'drop', fill4: 'kroll', fill: 'kroll', bs: 'X', pt: ['sawX', 'leadO', 'boom'], cr: true },
            { s: 'C', n: 8, ch: 'X2', mel: ['Xa', 'Xc'], dr: 'drop', fill4: 'kroll', bs: 'X', pt: ['sawX', 'leadO', 'arpI'], cr: true },
            { s: 'D', n: 8, ch: 'K', mel: 'K', leadCh: 'piano', dr: 'brk', bs: 'L', pt: ['padK', 'strK', 'riser'], cr: true, kime: { bar: -1, rh: 'X..X..X.X.X.XXXX', ch: 'saw' } },
            { s: 'C', n: 8, ch: 'X2', mel: ['Xa', 'Xc'], dr: 'drop', fill4: 'kroll', bs: 'X', pt: ['sawX', 'leadO', 'arpI', 'boom'], cr: true },
            { s: 'outro', n: 2, ch: 'O', mel: 'O', dr: 'end', bs: ['L', 'Z'], pt: ['padK'], kime: { bar: 0, rh: 'X..X..X.........', ch: 'saw' } }
        ],
        inst: { kit: 'hard', lead: I.superlead, lead2: I.superlead, saw: I.saw, arp: I.arp, piano: I.piano, pad: I.pad, str: I.str, bass: I.reese },
        mix: { gain: 0.62, rev: 0.4, lead: { rv: 0.22, dl: 0.18 }, lead2: { pan: 0.2, rv: 0.25 }, saw: { pan: -0.15, rv: 0.25, vol: 0.85 }, arp: { pan: 0.35, rv: 0.15, dl: 0.3 }, piano: { pan: 0.15, rv: 0.3 }, pad: { rv: 0.5 }, str: { pan: -0.2, rv: 0.45 }, hat: { pan: 0.15 }, clap: { rv: 0.15 }, _: { rv: 0.08 } }
    };

    // ───────────────── ☕ 雨あがりのカフェ（JAZZ HIPHOP）A♭ ─────────────────
    //   はねる16分のビート・エレピのセブンス。ミュートしたトランペットのメロディは、拍のうしろから入る。間はビブラフォンのソロ
    M.lofi = {
        name: '☕ 雨あがりのカフェ', genre: 'JAZZ HIPHOP', bpm: 88, seed: 89, swing: { u: 16, a: 0.4 },
        chords: {
            I: 'Abmaj7 G7',
            A: 'Abmaj7 G7 Cm7 Bbm7,Eb7 Abmaj7 G7 Cm7 Fm7,Bb7',
            B: 'Dbmaj7 C7 Fm7 Bbm7,Eb7 Abmaj7 Dm7b5,G7 Cm7 Fm7,Bb7',
            O: 'Abmaj7 Abmaj7'
        },
        mel: {
            Aa: 'r:2 Eb5:2 G5:3 F5:1 Eb5:2 C5:4 r:2 | r:2 D5:2 F5:3 Eb5:1 D5:2 B4:4 r:2 | r:2 C5:1 D5:1 Eb5:2 G5:2 Bb5:4 G5:2 F5:2 | Ab5:3 F5:1 Db5:4 Db5:2 Bb4:2 G4:4 |'
                + ' r:2 Eb5:2 G5:3 Bb5:1 C6:2 Bb5:2 G5:4 | F5:3 Eb5:1 D5:2 B4:2 D5:2 F5:2 Ab5:4 |',
            Ab: 'G5:8 r:2 Eb5:2 F5:2 G5:2 | Ab5:4 G5:2 F5:2 D5:4 r:4',
            Ac: 'G5:4 Bb5:4 C6:4 Bb5:2 G5:2 | Ab5:4 F5:4 D5:4 Bb4:4',
            B: 'F5:1 Ab5:1 C6:1 Ab5:1 F5:2 Eb5:2 Db5:2 r:2 C5:2 Db5:2 | E5:2 G5:2 Bb5:2 Db6:2 C6:4 r:4 | Ab5:1 G5:1 F5:1 Eb5:1 C5:2 Eb5:2 F5:4 Ab5:2 C6:2 | Db6:2 C6:2 Bb5:2 Ab5:2 G5:2 Bb5:2 Db6:2 Eb6:2 |'
                + ' C6:4 Bb5:1 Ab5:1 G5:2 Eb5:4 r:4 | F5:2 Ab5:2 C6:2 Ab5:2 B5:2 G5:2 F5:2 D5:2 | Eb5:4 G5:4 Bb5:2 G5:2 F5:2 Eb5:2 | C5:6 r:2 F5:2 D5:2 Bb4:4',
            O: 'C6:8 Bb5:4 G5:4 | Ab5:16'
        },
        drums: {
            i0: { h: 'x.x.x.x.x.x.x.x.' },
            beat: { k: 'x......x..x.....', s: '....x.......x...', h: 'x.xox.xox.xox.xo' },
            beatB: { k: 'x.......x.x.....', s: '....x..g....x.g.', h: 'x.xox.xox.xox.xo', shaker: 'xoxoxoxoxoxoxoxo' },
            fill: { k: 'x......x........', s: '....x.......x.xx', h: 'x.xox.xox.x.....' },
            end: { k: 'x...............', h: 'x...............' }
        },
        bass: { A: 'R:6 R:2 5:4 >:4', L: 'R:16', Z: 'r:16' },
        parts: {
            ep: { ch: 'ep', rh: 'x.....x...x.....', len: 4, c: 60, n: 4 }, epI: { ch: 'ep', rh: 'x.......x.......', len: 7, c: 60, n: 4 },
            vibeB: { ch: 'vibe', arp: '0...2...1...3...', len: 3, c: 72, v: 0.5 }, padO: { ch: 'pad', pad: true, c: 60 }
        },
        form: [
            { s: 'intro', n: 2, ch: 'I', dr: 'i0', bs: 'L', pt: ['epI'] },
            { s: 'A', n: 8, ch: 'A', mel: ['Aa', 'Ab'], dr: 'beat', fill: 'fill', bs: 'A', pt: ['ep'] },
            { s: 'B', n: 8, ch: 'B', mel: 'B', leadCh: 'vibe', dr: 'beatB', fill: 'fill', bs: 'A', pt: ['ep'] },
            { s: 'A', n: 8, ch: 'A', mel: ['Aa', 'Ac'], dr: 'beatB', bs: 'A', pt: ['ep', 'vibeB'] },
            { s: 'outro', n: 2, ch: 'O', mel: 'O', dr: 'end', bs: ['L', 'Z'], pt: ['epI', 'padO'] }
        ],
        inst: { kit: 'lofi', lead: I.tpt, vibe: I.vibe, ep: I.ep, pad: I.pad, bass: I.upright },
        mix: { gain: 1.4, rev: 0.5, lead: { rv: 0.3, dl: 0.15 }, vibe: { pan: 0.25, rv: 0.35, dl: 0.2 }, ep: { pan: -0.2, rv: 0.3 }, pad: { rv: 0.5 }, hat: { pan: 0.2 }, shaker: { pan: 0.35 }, snare: { rv: 0.15 }, _: { rv: 0.12 } }
    };

    // ───────────────── 👾 ピコピコ大冒険（8ビット × FUNK）E ドリア ─────────────────
    //   スラップベースのリフで始まり、四角い波のメロディが16分の裏で跳ねる。Bメロはかけあい、間奏はベースのソロ
    M.chip = {
        name: '👾 ピコピコ大冒険', genre: '8ビット × FUNK', bpm: 116, seed: 97,
        chords: { I: 'Em7 A7 Em7 A7', A: 'Em7 A7 Em7 A7 Cmaj7 B7 Em7 A7', B: 'Cmaj7 Bm7 Am7 D7 Cmaj7 B7 Em7 Em7', O: 'Em7 Em7' },
        mel: {
            BS: 'E2:1 E2:1 r:1 E3:1 r:1 E2:1 G2:1 A2:1 r:1 B2:1 r:1 E3:1 D3:2 B2:2 | A2:1 A2:1 r:1 A3:1 r:1 A2:1 C#3:1 E3:1 r:1 G3:1 r:1 A3:1 G3:2 E3:2 |'
                + ' E2:1 E2:1 r:1 E3:1 r:1 G2:1 A2:1 B2:1 D3:1 E3:1 G3:1 A3:1 B3:4 | A3:2 G3:1 E3:1 D3:1 B2:1 A2:2 r:8',
            A: 'r:2 B4:1 D5:1 r:1 E5:2 D5:1 B4:2 r:2 G4:1 A4:1 B4:2 | r:2 C#5:1 E5:1 r:1 G5:2 E5:1 C#5:2 r:2 A4:2 r:2 | r:2 B4:1 D5:1 r:1 E5:2 D5:1 B4:2 r:2 D5:1 E5:1 G5:2 | A5:3 G5:1 E5:2 C#5:1 D5:1 E5:4 r:4 |'
                + ' r:2 G5:1 E5:1 r:1 C5:2 E5:1 G5:2 B5:2 A5:1 G5:1 E5:2 | F#5:3 D#5:1 F#5:2 A5:2 B5:4 r:4 | G5:1 F#5:1 E5:1 D5:1 B4:2 D5:2 E5:4 r:4 | r:2 E5:1 E5:1 r:2 E5:2! r:2 G5:2! A5:2! r:2',
            B: 'E5:2 G5:2 B5:4 r:8 | D5:2 F#5:2 A5:4 r:8 | C5:2 E5:2 G5:2 A5:2 B5:2 A5:2 G5:2 E5:2 | F#5:6 r:10 | E5:2 G5:2 B5:4 r:4 C6:2 B5:2 | A5:2 F#5:2 D#5:4 r:4 B4:2 D#5:2 | E5:2 F#5:2 G5:2 A5:2 B5:2 C#6:2 D6:2 E6:2 | r:16',
            Br: 'r:8 B5:1 A5:1 G5:1 E5:1 r:4 | r:8 A5:1 F#5:1 E5:1 D5:1 r:4 | r:16 | r:6 A5:1 B5:1 C6:1 A5:1 F#5:1 D5:1 r:4 | r:16 | r:16 | r:16 | r:16',
            Ca: 'E5:2 r:1 E5:1 G5:2 A5:1 B5:3 A5:1 G5:1 E5:2 D5:2 | E5:2 r:1 E5:1 G5:2 A5:1 C#6:3 B5:1 A5:1 G5:2 E5:2 | E5:2 r:1 E5:1 G5:2 A5:1 B5:3 D6:1 E6:2 D6:2 B5:1 | C#6:4 B5:2 A5:2 G5:1 A5:1 G5:1 E5:1 r:4 |',
            Cb: 'G5:2 r:1 G5:1 B5:2 C6:1 D6:3 C6:1 B5:1 G5:2 E5:2 | F#5:2 r:1 F#5:1 A5:2 B5:1 D#6:3 C#6:1 B5:1 A5:2 F#5:2 | G5:2 F#5:2 E5:2 D5:2 E5:4 G5:2 B5:2 | A5:8! r:2 E5:2! r:2 G5:2!',
            O: 'E5:2! r:1 G5:2! r:1 B5:2! E6:8! | r:16'
        },
        drums: {
            intro: { k: 'x.....x...x..x..', s: '....x.......x...', h: 'xoxoxoxoxoxoxoxo' },
            groove: { k: 'x.....x...x..x..', s: '....x..g.g..x...', h: 'xoxoxoxoxoxoxoxo' },
            grooveB: { k: 'x...x..x..x.....', s: '....x.......x..g', h: 'x.xox.xox.xox.xo' },
            hook: { k: 'x.....x...x..x..', s: '....x..g.g..x...', h: 'xoxoxoxoxoxoxox.', o: '..............x.' },
            solo: { k: 'x.......x.......', h: 'x.x.x.x.x.x.x.x.', s: '....x.......x...' },
            f1: { k: 'x.....x.........', s: '....x...x.xxXXXX' },
            end: { k: 'x...............', c: 'X...............' }
        },
        bass: { F: 'R:2 r:1 R:1 b3:1 r:1 R:1 r:1 7:1 8:1 r:2 5:1 4:1 b3:2', B: 'R:3 R:1 r:2 5:2 8:2 r:2 7:2 5:2', L: 'R:16', Z: 'r:16' },
        parts: {
            chick: { ch: 'sq2', rh: '..x..x.x..x..x..', len: 1, c: 64, v: 0.8 }, arpB: { ch: 'arp', arp: '0123012301230123', len: 1, c: 69, v: 0.6 },
            resp: { ch: 'sq2', mel: 'Br', oct: 0, v: 1.2 }, harm: { ch: 'sq2', dbl: 0, third: true, v: 0.8 }, coin: { ch: 'coin', arp: '024.............', len: 1, c: 76 }
        },
        form: [
            { s: 'intro', n: 4, ch: 'I', mel: 'BS', leadCh: 'slap', dr: 'intro', fill: 'f1', pt: ['coin'] },
            { s: 'A', n: 8, ch: 'A', mel: 'A', dr: 'groove', fill: 'f1', bs: 'F', pt: ['chick'], cr: true },
            { s: 'B', n: 8, ch: 'B', mel: 'B', dr: 'grooveB', bs: 'B', pt: ['arpB', 'resp'], cr: true, kime: { bar: -1, rh: 'X..X..X...X.....', ch: 'sq2' } },
            { s: 'C', n: 8, ch: 'A', mel: ['Ca', 'Cb'], dr: 'hook', fill: 'f1', bs: 'F', pt: ['chick', 'harm', 'coin'], cr: true },
            { s: 'D', n: 4, ch: 'I', mel: 'BS', leadCh: 'slap', dr: 'solo', fill: 'f1', pt: ['chick'], cr: true },
            { s: 'C', n: 8, ch: 'A', mel: ['Ca', 'Cb'], dr: 'hook', fill: 'f1', bs: 'F', pt: ['chick', 'harm', 'arpB'], cr: true },
            { s: 'outro', n: 2, ch: 'O', mel: 'O', dr: 'end', bs: ['L', 'Z'], pt: ['coin'] }
        ],
        inst: { kit: 'chip', lead: I.sq, sq2: I.sq2, arp: I.arp, coin: I.coin, slap: I.slap, bass: I.slap },
        mix: { gain: 1.6, rev: 0.18, lead: { dl: 0.12, rv: 0.08 }, sq2: { pan: -0.3, rv: 0.08 }, arp: { pan: 0.3, dl: 0.15 }, coin: { pan: 0.2, dl: 0.2 }, slap: { rv: 0.05 }, _: { rv: 0.05 } }
    };

    // ───────────────── 🎸 いなむーロック（METAL）Em ─────────────────
    //   ♭5 の入った重いリフ・ツーバス・ギャロップ。サビは3度のツインギター。ブレイクダウンはメロディなしで、キックとギターの刻みを合わせる。ソロは16分のアルペジオ
    M.rock = {
        name: '🎸 いなむーロック', genre: 'METAL', bpm: 180, seed: 101, bassLo: 28, scale: ['E', 'F#', 'G', 'A', 'B', 'C', 'D'],
        chords: {
            R: 'E5 E5 C5 D5,B5',
            A: 'Em C D Bm Em C D B7',
            B: 'Am Am C C D D B7sus4 B7',
            C: 'C D Em Em C D B7 B7',
            K: 'E5 E5 E5 E5 C5 C5 B5 B5',
            S: 'Am D G C F#m7b5 B7 Em Em',
            O: 'E5 E5'
        },
        mel: {
            R: 'E3:1 E3:1 G3:1 E3:1 E3:1 A3:1 E3:1 E3:1 Bb3:1 A3:1 G3:1 E3:1 D4:2 E4:2 | E3:1 E3:1 G3:1 E3:1 E3:1 A3:1 E3:1 E3:1 B3:2 A3:2 G3:2 F#3:2 | C4:2 C4:1 C4:1 B3:2 B3:1 B3:1 A3:2 A3:1 A3:1 G3:2 F#3:2 | D4:4! r:2 D4:2! r:2 F#4:2! B3:4!',
            A: 'B4:4 G4:2 E4:2 F#4:4 G4:2 A4:2 | G4:4 E4:2 C4:2 E4:4 G4:2 C5:2 | A4:4 F#4:2 D4:2 E4:2 F#4:2 A4:2 D5:2 | B4:8 A4:4 F#4:4 |'
                + ' B4:4 G4:2 E4:2 F#4:4 G4:2 B4:2 | E5:4 D5:2 C5:2 G4:4 E4:2 G4:2 | F#4:2 A4:2 D5:2 F#5:2 E5:2 D5:2 A4:2 F#4:2 | D#5:8 r:8',
            B: 'E5:4 r:2 E5:2 D5:2 C5:2 B4:2 A4:2 | C5:8 B4:4 A4:4 | G5:4 r:2 G5:2 F#5:2 E5:2 D5:2 C5:2 | E5:8 D5:4 C5:4 | A5:4 r:2 A5:2 G5:2 F#5:2 E5:2 D5:2 | F#5:8 E5:4 D5:4 | E5:4 E5:4 E5:4 E5:4 | D#5:4! F#5:4! A5:4! B5:4!',
            C: 'G5:6 E5:2 G5:4 A5:4 | F#5:6 D5:2 F#5:4 A5:4 | B5:6 A5:2 G5:4 F#5:4 | E5:12 r:4 | G5:6 E5:2 G5:4 C6:4 | B5:6 A5:2 F#5:4 D6:4 | D#6:6 C6:2 B5:4 A5:4 | F#5:8! r:8',
            S: 'A4:1 C5:1 E5:1 A5:1 E5:1 C5:1 A4:1 C5:1 E5:1 A5:1 C6:1 A5:1 E5:2 C5:2 | D5:1 F#5:1 A5:1 D6:1 A5:1 F#5:1 D5:1 F#5:1 A5:1 D6:1 F#6:1 D6:1 A5:2 F#5:2 |'
                + ' G4:1 B4:1 D5:1 G5:1 D5:1 B4:1 G4:1 B4:1 D5:1 G5:1 B5:1 G5:1 D5:2 B4:2 | C5:1 E5:1 G5:1 C6:1 G5:1 E5:1 C5:1 E5:1 G5:1 C6:1 E6:1 C6:1 G5:2 E5:2 |'
                + ' F#5:2 A5:2 C6:2 E6:2 C6:2 A5:2 F#5:2 E5:2 | D#5:2 F#5:2 A5:2 B5:2 C6:1 B5:1 A5:1 F#5:1 D#5:2 B4:2 | E5:1 F#5:1 G5:1 A5:1 B5:1 C6:1 D#6:1 E6:1 F#6:2 G6:2 F#6:2 D#6:2 | E6:8! r:8',
            O: 'E5:2! r:1 E5:1! r:2 G5:2! E5:4! r:4 | r:16'
        },
        drums: {
            riff: { k: 'xxxxxxxxxxxxxxxx', s: '....x.......x...', c: 'x.......x.......' },
            verse: { k: 'x.x.x.x.x.x.x.x.', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.' },
            pre: { k: 'xxxxxxxxxxxxxxxx', s: '....x.......x...', r: 'x...x...x...x...' },
            chorus: { k: 'x.x.x.x.x.x.x.x.', s: '....x.......x...', c: 'x.......x.......' },
            brk: { k: 'x..x..x...x..x..', s: '........X.......', c: 'x...............' },
            solo: { k: 'xxxxxxxxxxxxxxxx', s: '..x...x...x...x.', r: 'x...x...x...x...' },
            f1: { k: 'x.x.x.x.', s: '....x...xxxxXXXX' },
            f2: { k: 'x.x.x.x.', s: '....x...', t: '........hhmmllff' },
            end: { k: 'x...............', c: 'X...............' }
        },
        bass: { E: 'R:2 R:2 R:2 R:2 R:2 R:2 R:2 R:2', S: 'R:1 R:1 R:1 R:1 R:1 R:1 R:1 R:1 R:1 R:1 R:1 R:1 R:1 R:1 R:1 R:1', K: 'R:3 R:3 R:4 R:3 R:3', L: 'R:16', Z: 'r:16' },
        parts: {
            mute8: { ch: 'mute', power: true, rh: 'x.x.x.x.x.x.x.x.', len: 1, c: 40 }, gtrC: { ch: 'gtr', power: true, rh: 'x.......x.......', len: 8, c: 40 },
            gal: { ch: 'gtr', power: true, rh: 'x..xx..xx..xx..x', len: 1, c: 40 }, chug: { ch: 'mute', power: true, rh: 'x..x..x...x..x..', len: 2, c: 40 },
            twin: { ch: 'harmg', dbl: 0, third: true, v: 0.8 }, orgC: { ch: 'org', pad: true, c: 60 }, riffD: { ch: 'gtr', dbl: 12, max: 2, v: 0.5 },
            boom: { fx: 'boom' }, riser: { fx: 'riser' }
        },
        form: [
            { s: 'intro', n: 4, ch: 'R', mel: 'R', dr: 'riff', bs: 'E', pt: ['riffD'], cr: true, kime: { bar: -1, rh: 'X.....X...X.X...', ch: null } },
            { s: 'A', n: 8, ch: 'A', mel: 'A', dr: 'verse', fill: 'f1', bs: 'E', pt: ['mute8'], cr: true },
            { s: 'B', n: 8, ch: 'B', mel: 'B', dr: 'pre', bs: 'E', pt: ['gal', 'riser'], cr: true, kime: { bar: -1, rh: 'X...X...X...X...', ch: 'gtr', c: 52 } },
            { s: 'C', n: 8, ch: 'C', mel: 'C', dr: 'chorus', fill: 'f2', bs: 'E', pt: ['gtrC', 'twin', 'orgC', 'boom'], cr: true },
            { s: 'D', n: 8, ch: 'K', dr: 'brk', bs: 'K', pt: ['chug'], cr: true, kime: { bar: -1, rh: 'X..X..X...X.X.X.', ch: 'gtr', c: 52 } },
            { s: 'E', n: 8, ch: 'S', mel: 'S', dr: 'solo', fill: 'f1', bs: 'S', pt: ['gtrC', 'orgC'], cr: true },
            { s: 'C', n: 8, ch: 'C', mel: 'C', dr: 'chorus', fill: 'f2', bs: 'E', pt: ['gtrC', 'twin', 'orgC', 'boom'], cr: true },
            { s: 'outro', n: 2, ch: 'O', mel: 'O', dr: 'end', bs: ['L', 'Z'], pt: ['gtrC'] }
        ],
        inst: { kit: 'rock', lead: I.gtrlead, harmg: I.harmg, gtr: I.gtr, mute: I.mute, org: I.org, bass: I.pbass },
        mix: { gain: 0.78, rev: 0.28, lead: { rv: 0.2, dl: 0.12 }, harmg: { pan: 0.3, rv: 0.2, dl: 0.1 }, gtr: { pan: -0.35, rv: 0.1 }, mute: { pan: 0.35, rv: 0.05 }, org: { pan: 0.2, rv: 0.3 }, crash: { pan: -0.2, rv: 0.2 }, ride: { pan: 0.3 }, tom: { rv: 0.15 }, _: { rv: 0.08 } }
    };

    // ───────────────── 🌠 流れ星トランス（ORCHESTRAL TRANCE）Gm ─────────────────
    //   ストリングスとティンパニで始まり、ホルンがテーマを吹く。プラックが転がるAメロ → 太鼓が消えてピアノでテーマ → スネアのロールで、スーパーソーのドロップ
    M.trance = {
        name: '🌠 流れ星トランス', genre: 'ORCHESTRAL TRANCE', bpm: 138, seed: 113,
        chords: {
            I: 'Gm Ebmaj7 Cm7 D Gm Ebmaj7 Cm7 D7',
            A: 'Gm Gm Ebmaj7 Ebmaj7 Cm7 Cm7 D7sus4 D',
            B: 'Ebmaj7 F Gm Gm Ebmaj7 F Bb D',
            U: 'Ebmaj7 F Gm D',
            X: 'Ebmaj7 F Gm Dm/F Cm7 F Bb D',
            X2: 'Ebmaj7 F Gm Bb/F Cm7 D7sus4,D7 Gm Gm',
            O: 'Gm Gm'
        },
        mel: {
            Z: 'r:16 | r:16 | r:16 | r:16',
            I: 'D5:4 G5:4 Bb5:6 A5:2 | G5:8 Eb5:8 | G5:4 C6:4 Eb6:6 D6:2 | C6:4 Bb5:4 A5:4 F#5:4',
            A: 'D5:4 r:4 G5:2 A5:2 Bb5:4 | A5:4 G5:4 D5:8 | Eb5:4 r:4 G5:2 Bb5:2 D6:4 | C6:4 Bb5:4 G5:8 | G5:4 r:4 C6:2 D6:2 Eb6:4 | D6:4 C6:4 G5:8 | A5:8 G5:4 A5:4 | F#5:12 r:4',
            B: 'G5:4 Bb5:4 C6:4 D6:4 | C6:8 A5:8 | G5:4 Bb5:4 D6:4 Eb6:4 | D6:16 | Eb6:4 D6:4 C6:4 Bb5:4 | A5:8 C6:4 F6:4 | D6:4 C6:4 Bb5:8 | F#5:8 A5:8',
            U: 'G5:2 G5:2 Bb5:2 Bb5:2 C6:2 C6:2 D6:2 D6:2 | A5:2 C6:2 F6:2 C6:2 A5:2 C6:2 F6:2 C6:2 | G5:1 A5:1 Bb5:1 C6:1 D6:1 Eb6:1 F6:1 G6:1 F6:1 Eb6:1 D6:1 C6:1 Bb5:1 A5:1 G5:1 F#5:1 | r:16',
            Xa: 'G5:2 Bb5:2 G5:1 F5:1 G5:2 Bb5:2 C6:2 D6:4 | C6:2 A5:2 F5:2 A5:2 C6:4 Bb5:2 A5:2 | G5:2 Bb5:2 G5:1 F5:1 G5:2 Bb5:2 D6:2 Eb6:2 D6:2 |',
            Xb: 'F6:4 D6:4 A5:4 F5:4 | Eb6:2 D6:2 C6:2 Bb5:2 G5:4 Bb5:2 C6:2 | A5:4 C6:4 F6:4 Eb6:2 C6:2 | D6:4 C6:2 Bb5:2 F5:4 Bb5:2 C6:2 | F#6:8! r:4 D6:2 C6:2',
            Xc: 'F6:4 D6:4 Bb5:4 F5:4 | Eb6:2 D6:2 C6:2 Bb5:2 G5:4 Bb5:2 C6:2 | G5:4 A5:4 F#5:4 A5:4 | G5:16! | r:16',
            O: 'r:16 | r:16'
        },
        drums: {
            tim: { tim: 'x.......x...x.x.' }, i1: { k: 'x...x...x...x...', tim: 'x...............' },
            groove: { k: 'x...x...x...x...', p: '....x.......x...', o: '..x...x...x...x.', h: '.x.x.x.x.x.x.x.x' },
            u1: { s: 'x...x...x...x...' }, u2: { s: 'x.x.x.x.x.x.x.x.' }, u3: { s: 'xxxxxxxxXXXXXXXX' },
            drop: { k: 'x...x...x...x...', p: '....x.......x...', o: '..x...x...x...x.', h: 'xoxoxoxoxoxoxoxo' },
            dfill: { k: 'x...x...x...x...', p: '....x...........', s: '........xxxxXXXX' },
            end: { tim: 'x...............', c: 'x...............' }
        },
        bass: { G: 'r:2 R:1 R:1 r:2 R:1 R:1 r:2 R:1 R:1 r:2 R:1 R:1', L: 'R:16', Z: 'r:16' },
        parts: {
            strP: { ch: 'str', pad: true, c: 62 }, plk: { ch: 'pluck', arp: '0.1.2.1.3.1.2.1.', len: 1, c: 67, v: 0.8 }, pianoB: { ch: 'piano', rh: 'x.......x.......', len: 8, c: 57, v: 0.7 },
            sawX: { ch: 'saw', rh: 'x..x..x...x..x..', len: 2, c: 62, v: 0.7 }, pumpX: { ch: 'pump', rh: 'x...x...x...x...', len: 4, c: 60 },
            hit: { ch: 'hit', rh: 'x...............................', len: 4, c: 60 }, octX: { ch: 'lead2', dbl: -12, v: 0.4 }, horn: { ch: 'horn', dbl: -12, v: 0.4 },
            riser: { fx: 'riser', bar: -2, len: 1 }, boom: { fx: 'boom' }
        },
        form: [
            { s: 'intro', n: 8, ch: 'I', mel: ['Z', 'I'], leadCh: 'horn', dr: ['tim', 'tim', 'tim', 'tim', 'i1', 'i1', 'i1', 'i1'], bs: 'L', pt: ['strP'] },
            { s: 'A', n: 8, ch: 'A', mel: 'A', dr: 'groove', fill: 'dfill', bs: 'G', pt: ['plk', 'strP'], cr: true },
            { s: 'B', n: 8, ch: 'B', mel: 'B', leadCh: 'piano', bs: 'L', pt: ['strP', 'pianoB'] },
            { s: 'B', n: 4, ch: 'U', mel: 'U', dr: ['u1', 'u2', 'u3', 'u3'], bs: ['L', 'L', 'L', 'Z'], pt: ['strP', 'riser'], kime: { bar: -1, rh: 'X...............', ch: 'hit' } },
            { s: 'C', n: 8, ch: 'X', mel: ['Xa', 'Xb'], dr: 'drop', fill: 'dfill', bs: 'G', pt: ['sawX', 'pumpX', 'plk', 'hit', 'octX', 'boom'], cr: true },
            { s: 'C', n: 8, ch: 'X2', mel: ['Xa', 'Xc'], dr: 'drop', bs: 'G', pt: ['sawX', 'pumpX', 'strP', 'hit', 'horn'], cr: true },
            { s: 'outro', n: 2, ch: 'O', mel: 'O', dr: 'end', bs: ['L', 'Z'], pt: ['strP'] }
        ],
        inst: { lead: I.superlead, lead2: I.superlead, horn: I.horn, piano: I.piano, str: I.str, pluck: I.pluck, saw: I.saw, pump: I.pump, hit: I.hit, bass: I.reese },
        mix: { gain: 1.3, rev: 0.5, lead: { rv: 0.3, dl: 0.3 }, lead2: { rv: 0.3 }, horn: { pan: -0.15, rv: 0.4 }, piano: { rv: 0.4, dl: 0.15 }, str: { pan: -0.1, rv: 0.5 }, pluck: { pan: 0.3, rv: 0.2, dl: 0.35 }, saw: { rv: 0.3, vol: 0.8 }, pump: { rv: 0.3 }, hit: { rv: 0.45 }, tim: { rv: 0.4 }, hat: { pan: 0.15 }, clap: { rv: 0.2 }, _: { rv: 0.1 } }
    };

    // ───────────────── 🎩 ほうき星スウィング（ELECTRO SWING）Dm ─────────────────
    //   はねる8分 × 四つ打ち。クラリネットのメロディ → ブラスの「パッ・パッ・パーラ」とクラリネットのかけあい → みんなでサビ。間はドラムとベースだけ
    M.swing = {
        name: '🎩 ほうき星スウィング', genre: 'ELECTRO SWING', bpm: 124, seed: 131, swing: { u: 8, a: 0.62 },
        chords: { I: 'Dm6 A7 Dm6 A7', A: 'Dm6 Dm6 A7 A7 Gm6 Dm6 E7 A7', B: 'Gm6 Gm6 Dm6 Dm6 E7 E7 A7 A7', C: 'Dm6 A7 Dm6 A7 Gm6 Dm6 E7,A7 Dm6', K: 'Dm6 Dm6 A7 A7', O: 'Dm6 Dm6' },
        mel: {
            A: 'A4:2 D5:2 F5:2 A5:2 G#5:2 A5:2 F5:4 | D5:2 E5:2 F5:2 D5:2 B4:4 r:4 | E5:2 A5:2 C#6:2 E6:2 D6:2 C#6:2 A5:4 | G5:2 F5:2 E5:2 C#5:2 A4:4 r:4 |'
                + ' D5:2 G5:2 Bb5:2 D6:2 C#6:2 D6:2 Bb5:4 | A5:2 G5:2 F5:2 E5:2 D5:4 r:4 | B4:2 D5:2 E5:2 G#5:2 B5:4 G#5:4 | A5:2 G5:2 E5:2 C#5:2 A4:4 r:4',
            B: 'G5:2! r:2 G5:2! r:2 Bb5:4 A5:2 G5:2 | D6:8 r:8 | F5:2! r:2 F5:2! r:2 A5:4 G5:2 F5:2 | D5:8 r:8 | E5:2! r:2 E5:2! r:2 G#5:4 B5:2 D6:2 | B5:8 r:8 | A5:2 C#6:2 E6:2 C#6:2 G5:2 E5:2 C#5:2 E5:2 | A5:4! r:12',
            Br: 'r:16 | r:8 F5:2 E5:2 D5:2 A4:2 | r:16 | r:8 A4:2 B4:2 D5:2 F5:2 | r:16 | r:8 G#5:2 F5:2 E5:2 D5:2 | r:16 | r:4 E5:2 F5:2 G5:2 G#5:2 A5:4',
            C: 'D5:2 F5:2 A5:2 B5:2 A5:4 F5:2 D5:2 | C#5:2 E5:2 G5:2 A5:2 G5:4 E5:4 | D5:2 F5:2 A5:2 D6:2 C#6:2 D6:2 A5:4 | G5:2 F5:2 E5:2 F5:2 E5:4 C#5:4 |'
                + ' Bb5:2 A5:2 G5:2 E5:2 G5:4 Bb5:4 | A5:2 G5:2 F5:2 D5:2 F5:4 A5:4 | G#5:2 B5:2 D6:2 B5:2 C#6:2 E6:2 G6:2 E6:2 | D6:4! r:2 A5:2! D5:4! r:4',
            O: 'D6:4! r:2 D6:2! r:8 | r:16'
        },
        drums: {
            intro: { h: 'x.x.x.x.x.x.x.x.', snap: '....x.......x...', scratch: '............x.x.' },
            four: { k: 'x...x...x...x...', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.', snap: '....x.......x...' },
            fourB: { k: 'x...x...x...x...', s: '....x..g....x...', r: 'x.xxx.xxx.xxx.xx', snap: '....x.......x...' },
            brk: { k: 'x...x...x...x...', s: '....x..g.g..x..g', h: 'x.x.x.x.x.x.x.x.', scratch: '..........x.x...' },
            f1: { k: 'x...x...x.......', s: '....x.......xXxX' },
            end: { k: 'x...............', c: 'X...............' }
        },
        bass: { W: 'R:4 3:4 5:4 >:4', W2: 'R:4 5:4 8:4 >:4', L: 'R:16', Z: 'r:16' },
        parts: {
            pno: { ch: 'piano', rh: '....x.......x...', len: 2, c: 62 }, pnoI: { ch: 'piano', rh: 'x...x...x...x...', len: 2, c: 62 },
            clarR: { ch: 'clar', mel: 'Br' }, brassC: { ch: 'brass', dbl: 0, third: false, v: 0.55 }, brassS: { ch: 'brass', rh: '......x.......x.', len: 2, c: 62, v: 0.8 },
            scr: { ch: 'scratch', rh: '............x.x.', len: 1 }, clarC: { ch: 'clar', dbl: -12, v: 0.5 }
        },
        form: [
            { s: 'intro', n: 4, ch: 'I', dr: 'intro', bs: 'L', pt: ['pnoI'] },
            { s: 'A', n: 8, ch: 'A', mel: 'A', leadCh: 'clar', dr: 'four', fill: 'f1', bs: 'W', pt: ['pno'], cr: true },
            { s: 'B', n: 8, ch: 'B', mel: 'B', leadCh: 'brass', dr: 'fourB', fill: 'f1', bs: 'W', pt: ['pno', 'clarR'], cr: true },
            { s: 'C', n: 8, ch: 'C', mel: 'C', leadCh: 'brass', dr: 'four', fill: 'f1', bs: 'W2', pt: ['pno', 'brassS', 'clarC'], cr: true },
            { s: 'D', n: 4, ch: 'K', dr: 'brk', bs: 'W', kime: { bar: -1, rh: 'X..X..X.X.......', ch: 'brass', c: 62 } },
            { s: 'C', n: 8, ch: 'C', mel: 'C', leadCh: 'brass', dr: 'fourB', bs: 'W2', pt: ['pno', 'brassS', 'clarC'], cr: true },
            { s: 'outro', n: 2, ch: 'O', mel: 'O', leadCh: 'brass', dr: 'end', bs: ['L', 'Z'], pt: ['pnoI'] }
        ],
        inst: { kit: 'jazz', lead: I.clar, clar: I.clar, brass: I.brass, piano: I.piano, bass: I.upright },
        mix: { gain: 1.25, rev: 0.38, clar: { pan: -0.2, rv: 0.25, dl: 0.1 }, brass: { pan: 0.15, rv: 0.25 }, piano: { pan: 0.25, rv: 0.25 }, snap: { pan: -0.25, rv: 0.2 }, ride: { pan: 0.3 }, hat: { pan: 0.2 }, scratch: { pan: 0.3 }, _: { rv: 0.1 } }
    };

    // ───────────────── 🔩 鉄のたんぼ（ACID TECHNO）Fm ─────────────────
    //   アシッドベース（くせのある「ビュウ」という音）がメロディ。ダブのコードがやまびこで残る。ドラムは少しずつ足していく
    M.techno = {
        name: '🔩 鉄のたんぼ', genre: 'ACID TECHNO', bpm: 132, seed: 137,
        chords: { A: 'Fm7', B: 'Fm7 Fm7 Db Eb', O: 'Fm7 Fm7' },
        mel: {
            a1: 'F2:1 F2:1 F3:1 F2:1 r:1 Ab2:1 F2:1 C3:1 F2:1 r:1 Eb3:1 F2:1 F3:1 r:1 C3:1 Ab2:1 |',
            a2: 'F2:1 F2:1 F3:1 F2:1 r:1 Ab2:1 F2:1 C3:1 F2:1 Bb2:1 C3:1 Eb3:1 F3:2 Eb3:1 C3:1 |',
            a3: 'F2:2 r:2 F3:2 r:2 Ab3:2 r:2 C4:2! r:2 |',
            B: 'F2:1 F3:1 C3:1 F2:1 Ab2:1 F3:1 C3:1 F2:1 F2:1 F3:1 C3:1 F2:1 Eb3:1 F3:1 C3:1 Ab2:1 | F2:1 F3:1 C3:1 F2:1 Ab2:1 F3:1 C3:1 F2:1 F2:1 F3:1 C3:1 F2:1 Eb3:1 F3:1 C3:1 Ab2:1 |'
                + ' Db2:1 Db3:1 Ab2:1 Db2:1 F2:1 Db3:1 Ab2:1 Db2:1 Db2:1 Db3:1 Ab2:1 Db2:1 C3:1 Db3:1 Ab2:1 F2:1 | Eb2:1 Eb3:1 Bb2:1 Eb2:1 G2:1 Eb3:1 Bb2:1 Eb2:1 Eb2:1 Eb3:1 Bb2:1 Eb2:1 Db3:1 Eb3:1 Bb2:1 G2:1',
            O: 'F2:2! r:14 | r:16'
        },
        drums: {
            k: { k: 'x...x...x...x...' }, kh: { k: 'x...x...x...x...', o: '..x...x...x...x.' },
            full: { k: 'x...x...x...x...', o: '..x...x...x...x.', h: 'oooooooooooooooo', p: '....x.......x...', rim: '...x..x....x..x.' },
            hats: { o: '..x...x...x...x.', h: 'oooooooooooooooo' },
            peak: { k: 'x...x...x...x...', o: '..x...x...x...x.', h: 'xoxoxoxoxoxoxoxo', p: '....x.......x...', rim: '...x..x....x..x.', cow: '..........x.....' },
            pfill: { k: 'x...x...x...x...', o: '..x...x...x...x.', p: '....x...x.x.xxxx' },
            end: { k: 'x...............', c: 'x...............' }
        },
        bass: {},
        parts: {
            dub: { ch: 'stab', rh: '...x.....x....x.', len: 1, c: 60, v: 0.9 }, dub2: { ch: 'stab', rh: '...x.....x....x.', len: 1, c: 65, v: 0.7 },
            padT: { ch: 'pad', pad: true, c: 56, v: 0.8 }, riser: { fx: 'riser' }, boom: { fx: 'boom' }
        },
        form: [
            { s: 'intro', n: 8, ch: 'A', dr: ['k', 'k', 'kh', 'kh', 'full', 'full', 'full', 'full'], fill: 'pfill', pt: ['padT'] },
            { s: 'A', n: 8, ch: 'A', mel: ['a1', 'a2', 'a1', 'a2', 'a1', 'a2', 'a1', 'a3'], leadCh: 'acid', dr: 'full', fill: 'pfill', pt: ['dub'], cr: true },
            { s: 'B', n: 8, ch: 'B', mel: 'B', leadCh: 'acid', dr: 'full', fill4: 'pfill', fill: 'pfill', pt: ['dub', 'padT'], cr: true },
            { s: 'D', n: 4, ch: 'A', mel: ['a1', 'a2', 'a1', 'a3'], leadCh: 'acid', dr: 'hats', pt: ['padT', 'riser'] },
            { s: 'C', n: 8, ch: 'B', mel: 'B', mtr: 12, leadCh: 'acid', dr: 'peak', fill4: 'pfill', fill: 'pfill', pt: ['dub', 'dub2', 'padT', 'boom'], cr: true },
            { s: 'outro', n: 2, ch: 'O', mel: 'O', leadCh: 'acid', dr: 'end', pt: ['padT'] }
        ],
        inst: { kit: '909', lead: I.acid, acid: I.acid, stab: I.stab, pad: I.pad },
        mix: { rev: 0.4, acid: { rv: 0.08, dl: 0.12 }, stab: { pan: 0.2, rv: 0.3, dl: 0.55 }, pad: { rv: 0.5, vol: 0.8 }, hat: { pan: 0.2 }, rim: { pan: -0.25, dl: 0.2 }, cow: { pan: 0.3, dl: 0.3 }, clap: { rv: 0.25 }, _: { rv: 0.08 } }
    };

    // ───────────────── 🎹 ガラスの夜明け（ARTCORE）B♭ ─────────────────
    //   ピアノのテーマで始まり、ブレイクビーツが入る。Bメロはストリングスがのびのびと歌い、サビはピアノとスーパーソーで。間奏はピアノの16分のかけ上がり
    M.art = {
        name: '🎹 ガラスの夜明け', genre: 'ARTCORE', bpm: 174, seed: 149,
        chords: {
            I: 'Ebmaj7 F/Eb Dm7 Gm7',
            A: 'Bbmaj7 F/A Gm7 F Ebmaj7 Dm7 Cm7 F7sus4',
            B: 'Gm7 Dm7 Ebmaj7 Bb/D Cm7 Gm7 Ebmaj7 F7sus4',
            C: 'Ebmaj7 F/Eb Dm7 Gm7 Cm7 F7sus4,F7 Bbmaj7 Bbmaj7',
            R: 'Ebmaj7 F Dm7 Gm7 Cm7 F Bb Bb',
            O: 'Bbmaj7 Bbmaj7'
        },
        mel: {
            Ca: 'G5:2 Bb5:2 D6:3 C6:1 Bb5:2 G5:2 F5:2 G5:2 | A5:4 C6:2 A5:2 F5:4 Eb5:2 F5:2 | F5:2 A5:2 C6:3 Bb5:1 A5:2 F5:2 E5:2 F5:2 | D6:6 C6:2 Bb5:4 A5:2 Bb5:2 |',
            Cb: 'G5:2 Bb5:2 Eb6:3 D6:1 C6:2 Bb5:2 G5:2 Bb5:2 | Bb5:4 C6:4 A5:4 Eb6:4 | D6:2 C6:2 Bb5:2 A5:2 Bb5:2 D6:2 F6:4 | F6:8! r:8',
            A: 'D5:4 F5:2 A5:2 C6:4 Bb5:2 A5:2 | C6:4 A5:2 F5:2 A5:4 F5:2 C5:2 | Bb5:4 G5:2 D5:2 F5:4 D5:2 Bb4:2 | A4:2 C5:2 F5:2 A5:2 G5:4 F5:2 C5:2 |'
                + ' G5:4 Bb5:2 D6:2 C6:4 Bb5:2 G5:2 | A5:4 F5:2 D5:2 C5:4 D5:2 F5:2 | Eb5:2 G5:2 Bb5:2 C6:2 D6:2 C6:2 Bb5:2 G5:2 | Bb5:8 r:4 F5:2 G5:2',
            B: 'D6:8 Bb5:8 | A5:8 F5:8 | G5:8 Bb5:8 | F5:12 r:4 | Eb6:8 C6:8 | D6:8 Bb5:8 | G5:4 Bb5:4 Eb6:4 D6:4 | C6:4! r:4 F5:4! r:4',
            R: 'Eb5:1 G5:1 Bb5:1 D6:1 Bb5:1 G5:1 Eb5:1 G5:1 Bb5:1 D6:1 G6:1 D6:1 Bb5:2 G5:2 | F5:1 A5:1 C6:1 F6:1 C6:1 A5:1 F5:1 A5:1 C6:1 F6:1 A6:1 F6:1 C6:2 A5:2 |'
                + ' D5:1 F5:1 A5:1 C6:1 A5:1 F5:1 D5:1 F5:1 A5:1 C6:1 F6:1 C6:1 A5:2 F5:2 | G5:1 Bb5:1 D6:1 F6:1 D6:1 Bb5:1 G5:1 Bb5:1 D6:1 F6:1 G6:1 F6:1 D6:2 Bb5:2 |'
                + ' C6:2 Bb5:2 G5:2 Eb5:2 G5:2 Bb5:2 C6:2 Eb6:2 | F6:2 Eb6:2 C6:2 A5:2 C6:2 Eb6:2 F6:2 A6:2 | Bb6:4! F6:4! D6:4! Bb5:4! | r:16',
            O: 'D6:4 F6:4 Bb6:8! | r:16'
        },
        drums: {
            light: { k: 'x.........x.....', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.' },
            brk: { k: 'x.....x...x.....x.x.......x..x..', s: '....x..g.g..x..g....x.......x.g.', h: 'x.x.x.x.x.x.x.x.................', r: '................x...x...x...x...' },
            ride: { k: 'x.......x.......', s: '....x.......x...', r: 'x...x...x...x...' },
            f1: { k: 'x.....x...', s: '....x...xxxxXXXX' },
            f2: { k: 'x.....x.', s: '....x...', t: '........hhmmllff' },
            end: { k: 'x...............', c: 'X...............' }
        },
        bass: { A: 'R:6 R:2 5:4 R:4', C: 'R:2 R:4 R:2 5:2 R:2 8:2 R:2', L: 'R:16', Z: 'r:16' },
        parts: {
            strP: { ch: 'str', pad: true, c: 62 }, pizz: { ch: 'pizz', arp: '0.2...1.3.2.....', len: 1, c: 67, v: 0.8 }, arpB: { ch: 'piano', arp: '0123432101234321', len: 1, c: 60, v: 0.55 },
            sawC: { ch: 'saw', dbl: 0, v: 0.45 }, strC: { ch: 'str', pad: true, c: 67 }, hit: { ch: 'hit', rh: 'x...............................', len: 4, c: 60, v: 0.8 },
            riser: { fx: 'riser' }, boom: { fx: 'boom' }
        },
        form: [
            { s: 'intro', n: 4, ch: 'I', mel: 'Ca', bs: 'L', pt: ['strP'] },
            { s: 'A', n: 8, ch: 'A', mel: 'A', dr: 'light', fill: 'f1', bs: 'A', pt: ['pizz', 'strP'], cr: true },
            { s: 'B', n: 8, ch: 'B', mel: 'B', leadCh: 'str2', dr: 'ride', bs: 'A', pt: ['arpB', 'riser'], cr: true, kime: { bar: -1, rh: 'X.......X.......', ch: 'hit', roll: '............xxXX' } },
            { s: 'C', n: 8, ch: 'C', mel: ['Ca', 'Cb'], dr: 'brk', fill: 'f2', bs: 'C', pt: ['sawC', 'strC', 'hit', 'boom'], cr: true },
            { s: 'D', n: 8, ch: 'R', mel: 'R', dr: 'brk', bs: 'C', pt: ['strP', 'riser'], cr: true, kime: { bar: -1, rh: 'X..X..X...X.X...', ch: 'hit' } },
            { s: 'C', n: 8, ch: 'C', mel: ['Ca', 'Cb'], dr: 'brk', fill: 'f2', bs: 'C', pt: ['sawC', 'strC', 'arpB', 'hit', 'boom'], cr: true },
            { s: 'outro', n: 2, ch: 'O', mel: 'O', dr: 'end', bs: ['L', 'Z'], pt: ['strP'] }
        ],
        inst: { lead: I.piano, str2: I.str2, piano: I.piano, str: I.str, pizz: I.pizz, saw: I.saw, hit: I.hit, bass: I.sub },
        mix: { rev: 0.45, lead: { rv: 0.3, dl: 0.1 }, str2: { pan: -0.1, rv: 0.45 }, piano: { pan: 0.2, rv: 0.3 }, str: { pan: -0.15, rv: 0.5 }, pizz: { pan: 0.3, rv: 0.25 }, saw: { rv: 0.3, vol: 0.8 }, hit: { rv: 0.45 }, hat: { pan: 0.2 }, ride: { pan: 0.3 }, _: { rv: 0.1 } }
    };

    // =====================================================================
    // 🎧 BGM だけの曲（2026-12-10）: 世界ごとに、しずかに流れる曲。リズムの曲の一覧には出さない（bgm: true）
    //   どれも短い形をくり返す（ループ）。メロディは高くしすぎず、効果音のじゃまにならないように
    // =====================================================================
    const B = (o) => Object.assign({ bgm: true }, o);
    // ───── 🪢 野の歌（わすれ野の昼）F: オルゴールとフルート。歩く速さ ─────
    M.bgm_wsday = B({
        name: '🪢 野の歌', genre: 'BGM', bpm: 84, seed: 301,
        chords: { I: 'Fmaj7 Csus4', A: 'Fmaj7 Am7 Bbmaj7 C6 Dm7 Am7 Bbmaj7 Csus4,C', B: 'Gm7 Am7 Bbmaj7 F/A Gm7 Am7 Bbmaj7 Csus4', O: 'Fmaj7 Fmaj7' },
        mel: {
            A: 'r:2 C5:2 F5:3 G5:1 A5:4 G5:2 F5:2 | E5:6 C5:2 r:4 A4:2 C5:2 | D5:3 F5:1 Bb5:4 A5:2 G5:2 F5:2 D5:2 | E5:8 r:4 C5:2 E5:2 |'
                + ' F5:3 E5:1 D5:4 r:2 A4:2 D5:2 F5:2 | E5:4 C5:4 r:4 G4:2 A4:2 | Bb4:3 C5:1 D5:4 F5:2 E5:2 D5:2 Bb4:2 | C5:12 r:4',
            B: 'Bb4:2 D5:2 G5:4 F5:2 D5:2 Bb4:4 | C5:2 E5:2 A5:4 G5:2 E5:2 C5:4 | D5:2 F5:2 Bb5:4 A5:2 F5:2 D5:2 F5:2 | A5:6 G5:2 F5:4 r:4 |'
                + ' G5:3 F5:1 D5:4 Bb4:4 D5:4 | E5:3 D5:1 C5:4 A4:4 C5:4 | D5:2 F5:2 Bb5:2 A5:2 G5:2 F5:2 E5:2 D5:2 | C5:8 r:8',
            O: 'A5:8 G5:4 C5:4 | F5:16'
        },
        drums: { walk: { k: 'x.......x.......', rim: '....o.......o...', shaker: 'x.o.x.o.x.o.x.o.' }, end: { k: 'x...............' } },
        bass: { A: 'R:6 5:2 R:4 >:4', L: 'R:16', Z: 'r:16' },
        parts: { box: { ch: 'bell', arp: '0.1.2.1.0.1.2.1.', len: 2, c: 72, v: 0.4 }, pad: { ch: 'pad', pad: true, c: 60 } },
        form: [
            { s: 'intro', n: 2, ch: 'I', bs: 'L', pt: ['box', 'pad'] },
            { s: 'A', n: 8, ch: 'A', mel: 'A', dr: 'walk', bs: 'A', pt: ['box'] },
            { s: 'B', n: 8, ch: 'B', mel: 'B', leadCh: 'bell', dr: 'walk', bs: 'A', pt: ['pad'] },
            { s: 'A', n: 8, ch: 'A', mel: 'A', dr: 'walk', bs: 'A', pt: ['box', 'pad'] },
            { s: 'outro', n: 2, ch: 'O', mel: 'O', dr: 'end', bs: ['L', 'Z'], pt: ['pad'] }
        ],
        inst: { kit: 'lofi', lead: I.flute, bell: I.bell, pad: I.pad, bass: I.upright },
        mix: { gain: 1.2, rev: 0.5, lead: { rv: 0.35, dl: 0.15 }, bell: { pan: 0.3, rv: 0.4, dl: 0.12 }, pad: { rv: 0.5 }, shaker: { pan: 0.35 }, rim: { pan: -0.2 }, _: { rv: 0.15 } }
    });
    // ───── 🌫 霧の夜（わすれ野の夜）Dm: ほとんど音のない、遠いフルートと鐘 ─────
    M.bgm_wsnight = B({
        name: '🌫 霧の夜', genre: 'BGM', bpm: 64, seed: 307,
        chords: { I: 'Dm9 Bbmaj7', A: 'Dm9 Bbmaj7 Gm9 A7sus4 Dm9 Fmaj7 Gm7 A7', O: 'Dm9 Dm9' },
        mel: {
            A: 'r:4 A4:4 D5:6 E5:2 | F5:8 E5:4 D5:4 | r:4 Bb4:4 D5:4 C5:4 | A4:12 r:4 | r:4 A4:2 D5:2 F5:4 G5:4 | A5:8 G5:4 F5:4 | E5:4 D5:4 Bb4:4 C5:4 | A4:16',
            O: 'D5:16 | r:16'
        },
        drums: { far: { tim: 'o...............................' } },
        bass: { A: 'R:16', Z: 'r:16' },
        parts: { pad: { ch: 'pad', pad: true, c: 57 }, str: { ch: 'str', pad: true, c: 64, v: 0.5 }, drop: { ch: 'bell', arp: '0.......2.......', len: 6, c: 74, v: 0.3 } },
        form: [
            { s: 'intro', n: 2, ch: 'I', bs: 'A', pt: ['pad'] },
            { s: 'A', n: 8, ch: 'A', mel: 'A', dr: 'far', bs: 'A', pt: ['pad'] },
            { s: 'A', n: 8, ch: 'A', mel: 'A', leadCh: 'bell', dr: 'far', bs: 'A', pt: ['pad', 'str', 'drop'] },
            { s: 'outro', n: 2, ch: 'O', mel: 'O', bs: ['A', 'Z'], pt: ['pad'] }
        ],
        inst: { lead: I.flute, bell: I.bell, pad: I.pad, str: I.str, bass: I.sub },
        mix: { gain: 1.3, rev: 0.65, lead: { rv: 0.5, dl: 0.25 }, bell: { pan: 0.25, rv: 0.55, dl: 0.3 }, pad: { rv: 0.6 }, str: { pan: -0.2, rv: 0.6 }, bass: { vol: 0.6 } }
    });
    // ───── 🕯 灯の底 Em: ホルンと鐘、心臓のようなキック ─────
    M.bgm_deep = B({
        name: '🕯 灯の底', genre: 'BGM', bpm: 76, seed: 311,
        chords: { I: 'Em Cmaj7', A: 'Em Cmaj7 Am7 B7 Em G/D Cmaj7 B7', B: 'Am7 D9 Gmaj7 Cmaj7 F#m7b5 B7 Em Em', O: 'Em Em' },
        mel: {
            A: 'E4:4 G4:4 B4:6 A4:2 | G4:4 E4:4 r:8 | A4:4 C5:4 E5:6 D5:2 | D#5:8 B4:4 r:4 | E5:4 F#5:2 G5:2 B5:6 A5:2 | G5:4 F#5:4 D5:8 | E5:3 D5:1 C5:4 B4:4 A4:4 | B4:12 r:4',
            B: 'C5:2 E5:2 A5:4 G5:4 E5:4 | F#5:2 A5:2 C6:4 B5:4 A5:4 | B5:6 A5:2 F#5:4 D5:4 | E5:8 G5:4 B4:4 | A5:4 F#5:4 C5:4 E5:4 | D#5:6 F#5:2 B5:8 | G5:4 F#5:4 E5:4 B4:4 | E5:16',
            O: 'B4:8 G4:4 E4:4 | E4:16'
        },
        drums: { pulse: { k: 'x.o.............', shaker: '....o.......o...' }, walk: { k: 'x.o.......x.....', s: '........o.......', shaker: '..o...o...o...o.' }, end: { tim: 'x...............' } },
        bass: { A: 'R:8 5:4 R:4', L: 'R:16', Z: 'r:16' },
        parts: { str: { ch: 'str', pad: true, c: 55 }, bellA: { ch: 'bell', arp: '0...1...2...1...', len: 4, c: 76, v: 0.3 } },
        form: [
            { s: 'intro', n: 2, ch: 'I', dr: 'pulse', bs: 'L', pt: ['str'] },
            { s: 'A', n: 8, ch: 'A', mel: 'A', dr: 'pulse', bs: 'A', pt: ['str'] },
            { s: 'B', n: 8, ch: 'B', mel: 'B', leadCh: 'bell', dr: 'walk', bs: 'A', pt: ['str', 'bellA'] },
            { s: 'A', n: 8, ch: 'A', mel: 'A', dr: 'walk', bs: 'A', pt: ['str', 'bellA'] },
            { s: 'outro', n: 2, ch: 'O', mel: 'O', dr: 'end', bs: ['L', 'Z'], pt: ['str'] }
        ],
        inst: { kit: 'lofi', lead: I.horn, bell: I.bell, str: I.str, bass: I.sub },
        mix: { gain: 1.25, rev: 0.6, lead: { rv: 0.45, dl: 0.2 }, bell: { pan: 0.3, rv: 0.55, dl: 0.25 }, str: { pan: -0.15, rv: 0.55 }, shaker: { pan: 0.4 }, _: { rv: 0.2 } }
    });
    // ───── 🌾 田んぼの昼（農園）D: 篠笛と琴、太鼓と締太鼓 ─────
    M.bgm_farm = B({
        name: '🌾 田んぼの昼', genre: 'BGM', bpm: 96, seed: 313, scale: ['D', 'E', 'F#', 'A', 'B'],
        chords: { I: 'D G/D', A: 'D Bm G A D Bm Em7 A', B: 'G A F#m Bm G A D D', O: 'D D' },
        mel: {
            A: 'A4:2 B4:2 D5:4 E5:2 D5:2 B4:4 | A4:4 F#4:4 A4:8 | B4:2 D5:2 E5:4 F#5:2 E5:2 D5:4 | E5:8 r:4 A4:4 | D5:2 E5:2 F#5:4 A5:2 F#5:2 E5:4 | D5:4 B4:4 F#4:8 | E5:2 D5:2 B4:4 A4:2 B4:2 D5:4 | E5:12 r:4',
            B: 'B4:2 D5:2 B4:2 A4:2 B4:8 | E5:2 F#5:2 E5:2 D5:2 E5:8 | F#5:4 E5:4 A4:4 B4:4 | D5:4 B4:4 F#4:8 | B4:2 D5:2 E5:4 D5:2 B4:2 A4:4 | A4:2 B4:2 D5:4 E5:4 F#5:4 | A5:4 F#5:4 E5:4 D5:4 | D5:16',
            O: 'F#5:4 E5:4 D5:8 | D5:16'
        },
        drums: { dance: { taiko: 'x.......x.......', shime: '....x.......x.x.', shaker: 'x.o.x.o.x.o.x.o.' }, fill: { taiko: 'x.......x...x.x.', shime: '....x...xxxxxxxx' }, end: { taiko: 'x...............' } },
        bass: { A: 'R:4 5:4 R:4 5:4', L: 'R:16', Z: 'r:16' },
        parts: { koto: { ch: 'koto', arp: '0...1...2...3...', len: 3, c: 62, v: 0.5 }, pad: { ch: 'pad', pad: true, c: 60, v: 0.7 } },
        form: [
            { s: 'intro', n: 2, ch: 'I', dr: 'end', bs: 'L', pt: ['koto', 'pad'] },
            { s: 'A', n: 8, ch: 'A', mel: 'A', dr: 'dance', fill: 'fill', bs: 'A', pt: ['koto'] },
            { s: 'B', n: 8, ch: 'B', mel: 'B', leadCh: 'koto', dr: 'dance', fill: 'fill', bs: 'A', pt: ['pad'] },
            { s: 'A', n: 8, ch: 'A', mel: 'A', dr: 'dance', bs: 'A', pt: ['koto', 'pad'] },
            { s: 'outro', n: 2, ch: 'O', mel: 'O', dr: 'end', bs: ['L', 'Z'], pt: ['pad'] }
        ],
        inst: { lead: I.flute, koto: I.koto, pad: I.pad, bass: I.upright },
        mix: { gain: 1.2, rev: 0.45, lead: { rv: 0.3, dl: 0.12 }, koto: { pan: 0.25, rv: 0.3 }, pad: { rv: 0.5 }, shaker: { pan: -0.3 }, shime: { pan: 0.2 }, _: { rv: 0.15 } }
    });
    // ───── 🏕 たき火の村（いなむ～）G: クラリネットとギターのつま弾き ─────
    M.bgm_colony = B({
        name: '🏕 たき火の村', genre: 'BGM', bpm: 104, seed: 317,
        chords: { I: 'G Cadd9', A: 'G D/F# Em7 Cadd9 G D/F# Cadd9 D', B: 'Em7 Cadd9 G D Em7 Cadd9 Am7 D', O: 'G G' },
        mel: {
            A: 'D5:2 B4:2 D5:2 G5:4 F#5:2 E5:2 D5:2 | A4:4 D5:4 F#5:4 E5:4 | E5:2 G5:2 B5:4 A5:2 G5:2 E5:4 | D5:6 E5:2 G5:8 | D5:2 B4:2 D5:2 G5:4 A5:2 B5:2 G5:2 | F#5:4 A5:4 D5:8 | E5:2 G5:2 C6:4 B5:2 A5:2 G5:4 | A5:8 F#5:4 D5:4',
            B: 'B4:4 E5:4 G5:4 F#5:2 E5:2 | E5:4 D5:2 C5:2 G4:8 | B4:2 D5:2 G5:4 B5:4 A5:4 | F#5:8 A5:4 r:4 | G5:3 F#5:1 E5:4 B4:4 E5:4 | E5:4 G5:4 C6:4 B5:2 A5:2 | A5:4 G5:2 E5:2 C5:4 E5:4 | D5:12 r:4',
            O: 'B5:4 A5:4 G5:8 | G5:16'
        },
        drums: { walk: { k: 'x.......x.......', s: '....x.......x...', tamb: '..x...x...x...x.' }, walkB: { k: 'x.....x.x.......', s: '....x.......x..g', h: 'x.x.x.x.x.x.x.x.', tamb: '....x.......x...' }, fill: { k: 'x.......x.......', s: '....x...x.x.x.xx' }, end: { k: 'x...............', c: 'o...............' } },
        bass: { A: 'R:4 5:2 R:2 8:4 5:4', L: 'R:16', Z: 'r:16' },
        parts: { gtr: { ch: 'pluck', arp: '0.1.2.3.2.1.0.1.', len: 2, c: 60, v: 0.5 }, pad: { ch: 'pad', pad: true, c: 60, v: 0.7 } },
        form: [
            { s: 'intro', n: 2, ch: 'I', bs: 'L', pt: ['gtr'] },
            { s: 'A', n: 8, ch: 'A', mel: 'A', dr: 'walk', fill: 'fill', bs: 'A', pt: ['gtr'] },
            { s: 'B', n: 8, ch: 'B', mel: 'B', dr: 'walkB', fill: 'fill', bs: 'A', pt: ['gtr', 'pad'] },
            { s: 'A', n: 8, ch: 'A', mel: 'A', dr: 'walkB', bs: 'A', pt: ['gtr', 'pad'] },
            { s: 'outro', n: 2, ch: 'O', mel: 'O', dr: 'end', bs: ['L', 'Z'], pt: ['pad'] }
        ],
        inst: { kit: 'lofi', lead: I.clar, pluck: I.pluck, pad: I.pad, bass: I.upright },
        mix: { gain: 1.2, rev: 0.4, lead: { rv: 0.3, dl: 0.1 }, pluck: { pan: 0.3, rv: 0.25 }, pad: { rv: 0.45 }, tamb: { pan: -0.35 }, hat: { pan: 0.2 }, _: { rv: 0.12 } }
    });
    // ───── 🏰 城の見はり（キングディフェンス）Cm: 金管と小太鼓の行進 ─────
    M.bgm_king = B({
        name: '🏰 城の見はり', genre: 'BGM', bpm: 112, seed: 331,
        chords: { I: 'Cm Ab', A: 'Cm Ab Eb Bb Cm Ab Fm G', B: 'Ab Bb Gm Cm Ab Bb Gsus4 G', O: 'Cm Cm' },
        mel: {
            A: 'C5:4 Eb5:2 G5:2 C6:6 Bb5:2 | Ab5:4 G5:2 F5:2 Eb5:8 | G5:4 Bb5:2 G5:2 Eb5:4 G5:4 | F5:6 D5:2 Bb4:8 | C5:4 Eb5:2 G5:2 C6:4 D6:4 | Eb6:4 D6:2 C6:2 Ab5:8 | Ab5:4 F5:4 C6:4 Ab5:4 | B5:8 D6:4 G5:4',
            B: 'Eb5:2 Eb5:2 Ab5:4 C6:4 Ab5:4 | F5:2 F5:2 Bb5:4 D6:4 Bb5:4 | G5:2 Bb5:2 D6:4 Bb5:4 G5:4 | C6:8 G5:4 Eb5:4 | Ab5:4 C6:4 Eb6:6 C6:2 | D6:4 Bb5:4 F5:8 | G5:4 C6:4 D6:8 | B5:12 r:4',
            O: 'G5:4 B5:4 C6:8 | C6:16'
        },
        drums: { march: { k: 'x.......x.......', s: '....x..o....x.oo', h: 'x.x.x.x.x.x.x.x.' }, marchB: { k: 'x...x...x...x...', s: 'x.oox.o.x.oox.o.', tim: 'x...............' }, roll: { k: 'x...............', s: 'o.o.x.x.xxxxXXXX' }, end: { k: 'x...............', c: 'x...............', tim: 'x...............' } },
        bass: { A: 'R:4 R:2 5:2 R:4 5:4', L: 'R:16', Z: 'r:16' },
        parts: { str: { ch: 'str', pad: true, c: 60 }, horn: { ch: 'horn', rh: 'x.......x.......', len: 6, c: 55, v: 0.6 } },
        form: [
            { s: 'intro', n: 2, ch: 'I', dr: 'marchB', bs: 'L', pt: ['str', 'horn'] },
            { s: 'A', n: 8, ch: 'A', mel: 'A', dr: 'march', fill: 'roll', bs: 'A', pt: ['str'] },
            { s: 'B', n: 8, ch: 'B', mel: 'B', dr: 'marchB', fill: 'roll', bs: 'A', pt: ['str', 'horn'] },
            { s: 'A', n: 8, ch: 'A', mel: 'A', dr: 'march', bs: 'A', pt: ['str', 'horn'] },
            { s: 'outro', n: 2, ch: 'O', mel: 'O', dr: 'end', bs: ['L', 'Z'], pt: ['str'] }
        ],
        inst: { lead: I.brass, horn: I.horn, str: I.str, bass: I.pbass },
        mix: { gain: 1.1, rev: 0.45, lead: { rv: 0.25, dl: 0.08 }, horn: { pan: -0.25, rv: 0.35 }, str: { pan: 0.2, rv: 0.45 }, hat: { pan: 0.25 }, snare: { rv: 0.15 }, _: { rv: 0.15 } }
    });
    // ───── 📚 放課後の図書室（勉強）Eb: ビブラフォンとエレピ、はねる16分 ─────
    M.bgm_study = B({
        name: '📚 放課後の図書室', genre: 'BGM', bpm: 80, seed: 337, swing: { u: 16, a: 0.35 },
        chords: { I: 'Ebmaj7 Abmaj7', A: 'Ebmaj7 Cm7 Fm7 Bb7 Gm7 C7 Fm7 Bb7', B: 'Abmaj7 Bb7 Gm7 Cm7 Fm7 Bb7 Ebmaj7 Ebmaj7', O: 'Ebmaj7 Ebmaj7' },
        mel: {
            A: 'r:2 G5:2 Bb5:2 D6:2 C6:4 Bb5:4 | G5:6 Eb5:2 C5:8 | r:2 Ab5:2 C6:2 Eb6:2 D6:4 C6:2 Ab5:2 | Bb5:8 r:4 F5:2 G5:2 | Bb5:4 A5:2 Bb5:2 D6:4 Bb5:4 | G5:4 E5:4 C5:8 | Ab5:2 G5:2 F5:2 Eb5:2 C5:4 Ab4:4 | Bb4:12 r:4',
            B: 'C5:2 Eb5:2 G5:4 Ab5:4 G5:4 | F5:4 D5:4 Bb4:8 | D5:2 F5:2 Bb5:4 G5:4 D5:4 | Eb5:6 G5:2 C6:8 | C6:4 Ab5:4 F5:4 Eb5:4 | D5:4 F5:4 Ab5:4 Bb5:4 | G5:4 Bb5:4 Eb6:8 | D6:4 Bb5:4 G5:8',
            O: 'Bb5:8 G5:8 | Eb5:16'
        },
        drums: { soft: { k: 'x.......x.......', h: 'x.x.x.x.x.x.x.x.' }, beat: { k: 'x......x..x.....', s: '....x.......x...', h: 'x.xox.xox.xox.xo' }, end: { k: 'x...............' } },
        bass: { A: 'R:6 R:2 5:4 >:4', L: 'R:16', Z: 'r:16' },
        parts: { ep: { ch: 'ep', rh: 'x.....x...x.....', len: 4, c: 60, n: 4, v: 0.8 }, epI: { ch: 'ep', rh: 'x.......x.......', len: 7, c: 60, n: 4 } },
        form: [
            { s: 'intro', n: 2, ch: 'I', bs: 'L', pt: ['epI'] },
            { s: 'A', n: 8, ch: 'A', mel: 'A', dr: 'soft', bs: 'A', pt: ['ep'] },
            { s: 'B', n: 8, ch: 'B', mel: 'B', dr: 'beat', bs: 'A', pt: ['ep'] },
            { s: 'A', n: 8, ch: 'A', mel: 'A', dr: 'beat', bs: 'A', pt: ['ep'] },
            { s: 'outro', n: 2, ch: 'O', mel: 'O', dr: 'end', bs: ['L', 'Z'], pt: ['epI'] }
        ],
        inst: { kit: 'lofi', lead: I.vibe, ep: I.ep, pad: I.pad, bass: I.upright },
        mix: { gain: 1.35, rev: 0.5, lead: { rv: 0.3, dl: 0.15 }, ep: { pan: -0.2, rv: 0.3 }, hat: { pan: 0.2 }, snare: { rv: 0.15 }, _: { rv: 0.12 } }
    });
    // ───── ♟ 盤の前で（将棋・チェス・麻雀・リバーシ）Am: ピアノとストリングス。考えるじゃまをしない ─────
    M.bgm_table = B({
        name: '♟ 盤の前で', genre: 'BGM', bpm: 72, seed: 347,
        chords: { I: 'Am7 Fmaj7', A: 'Am7 Dm7 G7 Cmaj7 Fmaj7 Bm7b5 E7 Am7', B: 'Fmaj7 G Em7 Am7 Dm7 G7 Cmaj7 E7', O: 'Am7 Am7' },
        mel: {
            A: 'E5:4 A5:4 G5:2 E5:2 C5:4 | D5:4 F5:4 A5:6 G5:2 | F5:4 D5:4 B4:8 | C5:4 E5:4 G5:4 B5:4 | A5:6 G5:2 F5:4 E5:4 | D5:4 F5:4 A5:4 B4:4 | G#5:6 E5:2 B4:8 | A4:12 r:4',
            B: 'C5:2 F5:2 A5:4 C6:4 A5:4 | B5:4 D6:4 G5:8 | E5:2 G5:2 B5:4 D6:4 B5:4 | C6:8 A5:4 E5:4 | F5:4 A5:4 C6:4 D6:4 | B5:6 G5:2 F5:8 | E5:4 G5:4 B5:4 C6:4 | B5:8 G#5:4 E5:4',
            O: 'C6:8 B5:4 E5:4 | A5:16'
        },
        drums: { brush: { r: 'o.....o.o.....o.' } },
        bass: { A: 'R:8 5:8', L: 'R:16', Z: 'r:16' },
        parts: { str: { ch: 'str', pad: true, c: 57, v: 0.7 }, pno: { ch: 'piano', rh: '..x...x...x...x.', len: 2, c: 57, v: 0.45 } },
        form: [
            { s: 'intro', n: 2, ch: 'I', bs: 'L', pt: ['str'] },
            { s: 'A', n: 8, ch: 'A', mel: 'A', bs: 'A', pt: ['str'] },
            { s: 'B', n: 8, ch: 'B', mel: 'B', dr: 'brush', bs: 'A', pt: ['str', 'pno'] },
            { s: 'A', n: 8, ch: 'A', mel: 'A', dr: 'brush', bs: 'A', pt: ['str', 'pno'] },
            { s: 'outro', n: 2, ch: 'O', mel: 'O', bs: ['L', 'Z'], pt: ['str'] }
        ],
        inst: { lead: I.piano, piano: I.piano, str: I.str, bass: I.upright },
        mix: { gain: 1.3, rev: 0.55, lead: { rv: 0.35, dl: 0.1 }, piano: { pan: 0.2, rv: 0.35 }, str: { pan: -0.2, rv: 0.55 }, ride: { pan: 0.3 }, _: { rv: 0.2 } }
    });
})();
