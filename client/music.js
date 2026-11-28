// =====================================================================
// 🎶 音楽（ファイルを使わず、ブラウザの中で作るオリジナル曲）
//   Music.compose(曲) で「いつ・どの楽器が・どの音を鳴らすか」の一覧を作り、Music.play() で鳴らす
//   曲: 田植えマーチ（march）・コーラのあわ（cola）・シークレット・ラッシュ（secret）。ランダム曲も作れる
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
            bass: [[0, 'r', 4], [4, 'f', 4], [8, 'r', 4], [12, 'f', 4]],
            chord: { at: [2, 6, 10, 14], len: 1 },
            inst: {
                lead: [{ w: 'square', v: 0.05, lp: 3200, d: 0.08, s: 0.6, r: 0.06 }, { w: 'triangle', v: 0.025, oct: 12, d: 0.1, s: 0.4, r: 0.05 }],
                bass: [{ w: 'triangle', v: 0.16, d: 0.12, s: 0.6, r: 0.05 }],
                chord: [{ w: 'triangle', v: 0.022, d: 0.05, s: 0.3, r: 0.04 }]
            }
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
            bass: [[0, 'r', 2], [2, 'o', 2], [4, 'r', 2], [6, 'o', 2], [8, 'r', 2], [10, 'o', 2], [12, 'f', 2], [14, 'o', 2]],
            chord: { at: [0], len: 16, pad: true, stab: [6, 14] },
            inst: {
                lead: [{ w: 'triangle', v: 0.07, d: 0.15, s: 0.5, r: 0.12 }, { w: 'sine', v: 0.03, oct: 12, d: 0.08, s: 0.2, r: 0.1 }],
                bass: [{ w: 'sawtooth', v: 0.07, lp: 700, d: 0.1, s: 0.5, r: 0.04 }],
                chord: [{ w: 'sine', v: 0.018, a: 0.15, d: 0.3, s: 0.8, r: 0.4 }],
                stab: [{ w: 'triangle', v: 0.02, d: 0.05, s: 0.2, r: 0.04, oct: 12 }]
            }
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
            bass: [[0, 'r', 3], [3, 'r', 3], [6, 'r', 2], [8, 'f', 2], [10, 'r', 3], [13, 'o', 3]],
            chord: { at: [0], len: 16, pad: true },
            inst: {
                lead: [{ w: 'sawtooth', v: 0.04, lp: 2600, d: 0.08, s: 0.6, r: 0.05 }, { w: 'square', v: 0.018, oct: -12, lp: 1800, d: 0.08, s: 0.5, r: 0.05 }],
                bass: [{ w: 'sawtooth', v: 0.08, lp: 520, q: 4, d: 0.12, s: 0.5, r: 0.04 }],
                chord: [{ w: 'sawtooth', v: 0.012, lp: 1100, a: 0.08, d: 0.3, s: 0.7, r: 0.3 }]
            }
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
        bass: [[0, 'r', 6], [8, 'f', 6]],
        chord: { at: [0], len: 16, pad: true },
        inst: {
            lead: [{ w: 'triangle', v: 0.09, d: 0.22, s: 0.12, r: 0.3 }, { w: 'sine', v: 0.03, oct: 12, d: 0.18, s: 0.08, r: 0.2 }],
            bass: [{ w: 'sine', v: 0.15, d: 0.2, s: 0.6, r: 0.1 }],
            chord: [{ w: 'sine', v: 0.014, a: 0.3, d: 0.4, s: 0.9, r: 0.5 }]
        }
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
        bass: [[0, 'r', 1], [2, 'o', 2], [6, 'o', 2], [10, 'o', 2], [14, 'o', 2]],
        chord: { at: [3, 11], len: 1 },
        inst: {
            lead: [{ w: 'square', v: 0.035, lp: 3500, d: 0.06, s: 0.5, r: 0.04 }, { w: 'sawtooth', v: 0.018, oct: 12, lp: 4000, d: 0.05, s: 0.3, r: 0.03 }],
            bass: [{ w: 'sawtooth', v: 0.08, lp: 650, q: 6, d: 0.08, s: 0.4, r: 0.03 }],
            chord: [{ w: 'sawtooth', v: 0.02, lp: 2400, d: 0.05, s: 0.3, r: 0.05 }]
        }
    };
    const SONGS = {
        march: { id: 'march', name: '田植えマーチ', bpm: 112, key: 60, scale: 'major', style: 'march', seed: 11, form: [['intro', 2], ['A', 8], ['B', 8], ['C', 4], ['A', 8], ['outro', 1]] },
        cola: { id: 'cola', name: 'コーラのあわ', bpm: 140, key: 65, scale: 'major', style: 'cola', seed: 23, form: [['intro', 4], ['A', 8], ['B', 8], ['A', 8], ['C', 4], ['B', 8], ['outro', 1]] },
        secret: { id: 'secret', name: 'シークレット・ラッシュ', bpm: 172, key: 57, scale: 'minor', style: 'secret', seed: 37, form: [['intro', 4], ['A', 8], ['B', 8], ['A', 8], ['C', 8], ['B', 8], ['A', 8], ['outro', 1]] },
        matsuri: { id: 'matsuri', name: '稲むら祭り', bpm: 96, key: 62, scale: 'yo', style: 'wa', seed: 53, form: [['intro', 2], ['A', 8], ['B', 8], ['C', 4], ['A', 8], ['outro', 1]] },
        neon: { id: 'neon', name: 'ネオン・チャージ', bpm: 190, key: 62, scale: 'minor', style: 'neon', seed: 71, form: [['intro', 4], ['A', 8], ['B', 8], ['A', 8], ['C', 8], ['B', 8], ['A', 8], ['outro', 1]] }
    };
    function randomSong(seed, bpm) {
        const r = rng(seed * 7 + 3), style = ['march', 'cola', 'secret', 'wa', 'neon'][Math.floor(r() * 5)];
        const scale = style === 'wa' ? 'yo' : style === 'secret' || style === 'neon' || r() < 0.4 ? 'minor' : 'major';
        return { id: 'random', name: 'ランダム曲', bpm, key: (scale === 'minor' ? 55 : 58) + Math.floor(r() * 7), scale, style, seed, form: [['intro', 2], ['A', 8], ['B', 8], ['A', 8], ['outro', 1]] };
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
        def.form.forEach(([sec, n], si) => {
            const last = si === def.form.length - 1, start = bar;
            for (let b = 0; b < n; b++, bar++) {
                const c = prog[sec] ? prog[sec][b % 4] : 0, t0 = bar * barLen;
                const add = (step, o) => events.push(Object.assign({ t: t0 + step * s16, bar, step, sec, v: 1 }, o));
                st.drums(add, { sec, b, n, fill: b === n - 1 && !last && sec !== 'outro', first: b === 0 });
                // ベース
                const root = deg(c) - 24;
                if (sec === 'outro') add(0, { ch: 'bass', midi: root, dur: barLen });
                else if (!(sec === 'intro' && def.style === 'march' && b === 0)) st.bass.forEach(([s, w, len]) => add(s, { ch: 'bass', midi: w === 'r' ? root : w === 'o' ? root + 12 : root + 7, dur: len * s16 * 0.9 }));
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
        events.sort((a, b) => a.t - b.t);
        const out = { def, events, beat, s16, barLen, bars: bar, len: bar * barLen + (def.form[def.form.length - 1][0] === 'outro' ? 0.6 : 0), lo: st.lo, hi: st.hi };
        cache[key] = out;
        return out;
    }

    // ---------------- 譜面: 曲の音に合わせてノーツを置く ----------------
    function chart(def, diff) {
        const comp = compose(def), beat = comp.beat;
        const R = rng(def.seed * 53 + diff * 11 + 7);
        const LANES = 4, notes = [];
        // ノーツの間は、速い曲でも難しさごとに最低これだけあける（秒）
        const minGap = Math.max([beat * 0.98, beat * 0.48, beat * 0.24, beat * 0.24][diff], [0.45, 0.3, 0.14, 0.1][diff]);
        const grid = [4, 2, 1, 1][diff], holdMin = [8, 8, 6, 6][diff];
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
                const fl = e.sec !== 'outro' && ((diff >= 1 && e.first && e.bar > 2) || (diff >= 2 && e.lastInBar && e.sb % 4 === 3) || (diff >= 3 && e.lastInBar && e.sb % 2 === 1 && e.steps <= 2));
                n = put(e.t, lane, fl ? 'flick' : 'tap');
            }
            if (n) { prevLane = n.lane; prevD = e.d; }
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
                const okType = diff === 0 ? (e.ch === 'kick' && e.step % 8 === 0) : diff === 1 ? ((e.ch === 'kick' || e.ch === 'snare') && e.step % 4 === 0) : diff === 2 ? ((e.ch === 'kick' || e.ch === 'snare') && e.step % 2 === 0) : (e.ch !== 'crash' && e.step % 2 === 0 && (e.ch !== 'hat' || e.step % 4 === 2));
                if (!okType || e.t - lastD < minGap - 1e-6) continue;
                if (notes.some(n => Math.abs(n.t - e.t) < 0.01)) continue;
                put(e.t, e.ch === 'kick' ? (e.bar % 2 ? 1 : 2) : e.ch === 'snare' ? (e.step % 8 === 4 ? 0 : 3) : Math.floor(R() * LANES), 'tap');
                lastD = e.t;
            } else if (diff >= 2) {
                // 強い音（クラッシュ・スネア）に、もう1つノーツを足す
                const want = e.ch === 'crash' || (e.ch === 'snare' && e.step % 4 === 0 && e.v >= 1 && (diff === 3 || e.bar % 2 === 0)) || (diff === 3 && e.ch === 'kick' && e.step === 0);
                if (!want) continue;
                const same = notes.find(n => Math.abs(n.t - e.t) < 0.01);
                if (same) { const l = LANES - 1 - same.lane === same.lane ? (same.lane + 2) % LANES : LANES - 1 - same.lane; put(e.t, l, 'tap'); }
                else if (diff === 3 && notes.every(n => Math.abs(n.t - e.t) >= minGap - 1e-6 || n.type === 'hold')) put(e.t, e.ch === 'kick' ? 1 : 2, 'tap');
            }
        }
        notes.sort((a, b) => a.t - b.t || a.lane - b.lane);
        return { notes, beat, len: comp.len + 1.2 };
    }

    // ---------------- 鳴らす ----------------
    function tone(ctx, out, t, dur, freq, o, vel) {
        const osc = ctx.createOscillator(); osc.type = o.w || 'sine'; osc.frequency.setValueAtTime(freq, t);
        const g = ctx.createGain(), a = o.a || 0.005, dd = o.d || 0.08, s = o.s === undefined ? 0.7 : o.s, r = o.r || 0.05, v = (o.v || 0.05) * (vel || 1);
        const hold = Math.max(a + dd, dur);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(v, t + a);
        g.gain.exponentialRampToValueAtTime(Math.max(0.0001, v * s), t + a + dd);
        g.gain.setValueAtTime(Math.max(0.0001, v * s), t + hold);
        g.gain.exponentialRampToValueAtTime(0.0001, t + hold + r);
        let node = osc;
        if (o.lp) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; if (o.q) f.Q.value = o.q; osc.connect(f); node = f; }
        node.connect(g); g.connect(out);
        osc.start(t); osc.stop(t + hold + r + 0.05);
        osc.onended = () => { try { g.disconnect(); } catch (e) {} };
    }
    function noise(ctx, out, t, dur, v, type, freq, q) {
        const src = ctx.createBufferSource(); src.buffer = SoundManager.noiseBuffer();
        const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; if (q) f.Q.value = q;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        src.connect(f); f.connect(g); g.connect(out);
        src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.05);
        src.onended = () => { try { g.disconnect(); } catch (e) {} };
    }
    function voice(ctx, out, e, t, inst) {
        const v = e.v || 1;
        switch (e.ch) {
            case 'kick': {
                const o = ctx.createOscillator(), g = ctx.createGain();
                o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.14);
                g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.42 * v, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
                o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.25); o.onended = () => { try { g.disconnect(); } catch (er) {} };
                break;
            }
            case 'snare': noise(ctx, out, t, 0.14, 0.16 * v, 'bandpass', 1900, 0.8); tone(ctx, out, t, 0.02, 190, { w: 'triangle', v: 0.08, d: 0.05, s: 0.2, r: 0.03 }, v); break;
            case 'clap': noise(ctx, out, t + 0.01, 0.09, 0.07 * v, 'bandpass', 1300, 1.5); break;
            case 'taiko': {
                const o = ctx.createOscillator(), g = ctx.createGain();
                o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(52, t + 0.3);
                g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5 * v, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
                o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.5); o.onended = () => { try { g.disconnect(); } catch (er) {} };
                noise(ctx, out, t, 0.08, 0.08 * v, 'lowpass', 500);
                break;
            }
            case 'wood': tone(ctx, out, t, 0.02, 1250, { w: 'triangle', v: 0.06, d: 0.03, s: 0.1, r: 0.02 }, v); noise(ctx, out, t, 0.03, 0.03 * v, 'bandpass', 2600, 3); break;
            case 'hat': noise(ctx, out, t, e.open ? 0.12 : 0.035, 0.035 * v, 'highpass', 8000); break;
            case 'crash': noise(ctx, out, t, 1.3, 0.06 * v, 'highpass', 5000); break;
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
        const ctx = SM.ctx; if (!ctx) return null;
        const comp = compose(def), inst = STYLES[def.style].inst;
        const g = ctx.createGain(); g.connect(SM.getDest());
        const vol = opts.vol === undefined ? 0.8 : opts.vol;
        const at = opts.at || ctx.currentTime + 0.1;
        g.gain.setValueAtTime(opts.fadeIn ? 0.0001 : vol, ctx.currentTime);
        if (opts.fadeIn) g.gain.exponentialRampToValueAtTime(Math.max(0.0001, vol), at + opts.fadeIn);
        let base = at, i = 0, stopped = false;
        const ev = comp.events;
        const pump = () => {
            if (stopped) return;
            const now = ctx.currentTime, horizon = now + (document.hidden ? 1.5 : 0.3);
            for (;;) {
                if (i >= ev.length) { if (opts.loop) { i = 0; base += comp.len + (opts.gap || 0); } else break; }
                const e = ev[i], t = base + e.t;
                if (t > horizon) break;
                if (t >= now - 0.03) voice(ctx, g, e, Math.max(t, now), inst);
                i++;
            }
        };
        pump();
        const timer = setInterval(pump, 40);
        return {
            at, comp,
            stop(fade) {
                if (stopped) return; stopped = true; clearInterval(timer);
                const f = fade === undefined ? 0.4 : fade, n = ctx.currentTime;
                try { g.gain.cancelScheduledValues(n); g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), n); g.gain.exponentialRampToValueAtTime(0.0001, n + Math.max(0.02, f)); } catch (e) {}
                setTimeout(() => { try { g.disconnect(); } catch (e) {} }, (f + 1.5) * 1000);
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
