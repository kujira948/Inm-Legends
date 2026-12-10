// =====================================================================
// 🎵 リズム（音ゲー）
//   4つのレーン（D F J K / スマホはレーンをタップ）。上から来るノーツを、判定ラインでタイミングよく押す
//   ノーツ: タップ／長押し（終わりまで押し続ける）／フリック（押すだけでもよい。スマホは上にはらってもよい）
//   難しさ: EASY・NORMAL・HARD・EXPERT・MASTER（16分・和音が多い）・APPEND（6レーン S D F J K L）。譜面は music.js の chart
//   判定: PERFECT ±40ms・GREAT ±80ms・GOOD ±115ms・それより外は MISS。スコアは100万点満点
//   HP: ミスで減る（難しいほど多く）・ミスしないと少しずつ回復・0になったら失敗（FAILED）
//   ⏱ タイミングを測る: 一定の間かくで来るノーツを押して、ずれの平均を出す（そのまま調整に入れられる）
//   曲は music.js が作るオリジナル曲。譜面は曲のメロディ・ドラムに合わせて作る（Music.chart）。
//   時間は音の時計（AudioContext）に合わせる。音が出せないときは、ふつうの時計で動く
// =====================================================================
(function () {
    'use strict';
    // レーンの数は、APPEND だけ6つ（start で決める）
    const KEYS4 = ['d', 'f', 'j', 'k'], KEYS6 = ['s', 'd', 'f', 'j', 'k', 'l'];
    let LANES = 4, KEYS = KEYS4;
    const APPEND = 5;
    const WIN = { perfect: 0.040, great: 0.080, good: 0.115, miss: 0.145 };
    const HP_MISS = [5, 7, 9, 12, 13, 13], HP_GAIN = 0.6;
    const LANE_COL = ['#ff7eb6', '#7ec8ff', '#7effc2', '#ffd27e'];
    const BASE_LANE = LANE_COL.slice(), BG_COL = ['#120a2a', '#2b1446']; // 🎨 スキン（skins.js）でかわる
    let NOTE_ST = 'def'; // 🎨 ノーツの形（def / petal 夜桜 / veil 月の静寂 / jelly / spark / …）
    let BG_IMG = null;   // 🖼 スキンの背景の画像（skins/rh_….jpg）
    // レーンの色（6レーンのときは、4色をくり返す）
    const laneCol = l => LANE_COL[LANES === 6 ? [0, 1, 2, 3, 1, 0][l] : l];
    // 🎼 曲の一覧（2026-12-03 作り直し）: 楽譜は music-scores.js。長さ（len）は曲から計算する（曲がないときの目安 64秒）
    const SONGS = Object.keys(window.MusicScores || {}).filter(id => !window.MusicScores[id].bgm).map(id => // 🎧 BGM だけの曲（bgm: true）は出さない（2026-12-10）
        { const s = window.MusicScores[id]; return { id, name: s.name, genre: s.genre, bpm: s.bpm, seed: s.seed, len: 64 }; });
    if (window.Music) SONGS.forEach(s => { try { const d = Music.SONGS[s.id]; if (d) s.len = Math.round(Music.compose(d).len); } catch (e) {} });
    // 曲と難しさごとのレベル（1〜15）: ノーツの多さから
    const LV_CACHE = {};
    function levelOf(song, diff) {
        const k = song.id + ':' + diff;
        if (LV_CACHE[k]) return LV_CACHE[k];
        try { const c = makeChart(song, diff, song.seed); const w = c.notes.reduce((a, n) => a + (n.type === 'hold' ? 1.4 : n.type === 'flick' ? 1.2 : 1), 0); return (LV_CACHE[k] = Math.max(1, Math.min(diff >= 4 ? 25 : 15, Math.round(w / Math.max(20, c.len - 3) * 2.3 + diff * 0.6 + (diff >= APPEND ? 2 : 0))))); } catch (e) { return 1; }
    }
    const DIFFS = [{ id: 'easy', name: 'EASY', col: '#7ed957' }, { id: 'normal', name: 'NORMAL', col: '#5ab8ff' }, { id: 'hard', name: 'HARD', col: '#ffb13b' }, { id: 'expert', name: 'EXPERT', col: '#ff4f6d' }, { id: 'master', name: 'MASTER', col: '#c86bff' }, { id: 'append', name: 'APPEND', col: '#ff9df0' }];
    // 押した音は、ほかの音が多くても必ず鳴らす（important）
    const snd = (k, o) => { try { if (window.SoundManager) SoundManager.sfx('rh', k, Object.assign({ gap: 0, important: true }, o || {})); } catch (e) {} };
    const LANE_PITCH = [1, 1.122, 1.26, 1.335, 1.498, 1.682];
    const JCOL = { perfect: '#ffe36e', great: '#ff8ae2', good: '#7ec8ff', miss: '#ff5f6d' };
    function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

    // 譜面をつくる（同じ曲・同じ難しさなら毎回同じ）。曲（music.js）があれば曲に合わせる
    function makeChart(song, diff, seed) {
        if (window.Music) { const def = song.id === 'random' ? Music.randomSong(song.seed, song.bpm) : Music.SONGS[song.id]; if (def) return Music.chart(def, diff); }
        return makeChartOld(song, diff, seed);
    }
    function makeChartOld(song, diff, seed) {
        diff = Math.min(3, diff); // 曲がないときの古い作り方は EXPERT まで
        const r = rng((seed || song.seed) * 31 + diff * 7 + 1);
        const beat = 60 / song.bpm;
        const step = [1, 0.5, 0.5, 0.25][diff];             // 細かさ（拍）
        const density = [0.55, 0.6, 0.62, 0.66][diff];
        const chord = [0, 0.05, 0.14, 0.22][diff];
        const holdP = [0.04, 0.08, 0.1, 0.12][diff];
        const flickP = [0, 0.04, 0.08, 0.1][diff];
        const notes = [];
        const busy = new Array(LANES).fill(-1); // 長押し中のレーン（終わる時間）
        let lastLane = 0;
        const start = 2.0, end = song.len;
        for (let t = start, i = 0; t < end; t += step * beat, i++) {
            const onBeat = Math.abs((t - start) / beat - Math.round((t - start) / beat)) < 1e-6;
            const p = onBeat ? density + 0.25 : density * (diff >= 2 ? 0.75 : 0.5);
            // 8小節ごとに少し休む
            const bar = Math.floor((t - start) / (beat * 4));
            if (bar % 8 === 7 && diff < 3) continue;
            if (r() > p) continue;
            const free = [...Array(LANES).keys()].filter(l => busy[l] < t - 0.01);
            if (!free.length) continue;
            let lane = free[Math.floor(r() * free.length)];
            if (diff >= 2 && r() < 0.35) { const n = (lastLane + (r() < 0.5 ? 1 : -1) + LANES) % LANES; if (free.includes(n)) lane = n; } // 階段
            lastLane = lane;
            const roll = r();
            if (roll < holdP && t + beat * 2 < end) {
                const len = beat * (diff >= 2 ? [1, 1.5, 2][Math.floor(r() * 3)] : 2);
                notes.push({ t, lane, type: 'hold', end: t + len }); busy[lane] = t + len;
            } else if (roll < holdP + flickP) notes.push({ t, lane, type: 'flick' });
            else notes.push({ t, lane, type: 'tap' });
            if (r() < chord) {
                const others = free.filter(l => l !== lane);
                if (others.length) notes.push({ t, lane: others[Math.floor(r() * others.length)], type: 'tap' });
            }
        }
        notes.sort((a, b) => a.t - b.t);
        return { notes, beat, len: end + 1.5 };
    }

    const RG = {
        el: {}, raf: 0, songIdx: 0, diff: 1, speed: 6, offset: 0, play: null,
        isOpen() { return !!(this.el.root && !this.el.root.hidden); },
        init() {
            try { const s = JSON.parse(localStorage.getItem('inamu_rhythm_set') || '{}'); if (s.speed) this.speed = s.speed; if (typeof s.offset === 'number') this.offset = s.offset; if (s.easing === false) this.easing = false; } catch (e) {}
            const root = document.createElement('div');
            root.id = 'rh-root'; root.className = 'mg-root'; root.hidden = true;
            root.innerHTML = `
                <div id="rh-setup" class="bg-panel">
                    <h2>🎵 リズム</h2>
                    <div class="bg-rule">上から来るノーツが、下の線に重なった瞬間に押す。<b>キーボード</b>: D F J K（APPEND は S D F J K L の6レーン）。<b>スマホ</b>: レーンをタップ、長押しは指をはなさない。ピンクの矢印（フリック）は押すだけでも、上にはらってもOK。曲のメロディやドラムに合わせてノーツが来ます。</div>
                    <div class="bg-row"><span class="bg-label">曲</span><div class="bg-choice" id="rh-songs"></div></div>
                    <div class="bg-row"><span class="bg-label">難しさ</span><div class="bg-choice" id="rh-diffs"></div></div>
                    <div class="bg-mode rh-startbox"><b id="rh-now"></b><div id="rh-best"></div><button id="rh-btn-start" class="bg-big">▶ スタート</button><button id="rh-btn-create" class="bg-back">✏ クリエイト譜面</button></div>
                    <div class="bg-mode rh-setbox"><div class="bg-mode-title">⚙ 設定</div>
                    <div class="bg-row"><span class="bg-label">ノーツの速さ</span><div class="bg-choice"><button id="rh-spd-down">－</button><b id="rh-spd"></b><button id="rh-spd-up">＋</button></div></div>
                    <div class="bg-row"><span class="bg-label">ノーツの動き</span><div class="bg-choice" id="rh-ease"><button data-e="1">奥はゆっくり</button><button data-e="0">同じ速さ</button></div></div>
                    <div class="bg-row"><span class="bg-label">タイミング調整</span><div class="bg-choice"><button id="rh-off-down">早く</button><b id="rh-off"></b><button id="rh-off-up">遅く</button><button id="rh-calib" class="rh-calib-btn">⏱ ずれを測る</button></div></div>
                    </div>
                    <button id="rh-btn-close" class="bg-back">🏠 ホーム</button>
                </div>
                <div id="rh-game" hidden>
                    <div class="mg-top"><div class="mg-title" id="rh-title"></div><div class="bg-top-btns"><button id="rh-btn-exit" title="やめる">🚪</button></div></div>
                    <canvas id="rh-canvas"></canvas>
                </div>
                <div id="rh-dialog" class="mg-dialog" hidden><div class="bg-panel" id="rh-dialog-body"></div></div>`;
            document.body.appendChild(root);
            const $ = id => root.querySelector('#' + id);
            this.el = { root, setup: $('rh-setup'), game: $('rh-game'), canvas: $('rh-canvas'), title: $('rh-title'), songs: $('rh-songs'), diffs: $('rh-diffs'), best: $('rh-best'), dialog: $('rh-dialog'), dialogBody: $('rh-dialog-body') };
            if (window.wideSetup) wideSetup(this.el.setup, '.rh-startbox, .rh-setbox');
            SONGS.concat([{ id: 'random', name: '🎲 ランダム曲' }]).forEach((s, i) => { const b = document.createElement('button'); b.dataset.i = i; const n = document.createElement('span'); n.textContent = s.name; b.appendChild(n); if (s.id !== 'random') { const lv = document.createElement('small'); lv.className = 'rh-song-lv'; lv.textContent = `${s.genre ? s.genre + '・' : ''}Lv ${levelOf(s, 0)}〜${levelOf(s, APPEND)}・BPM ${s.bpm}`; b.appendChild(lv); } this.el.songs.appendChild(b); });
            DIFFS.forEach((d, i) => { const b = document.createElement('button'); b.textContent = d.name; b.dataset.i = i; b.style.color = d.col; this.el.diffs.appendChild(b); });
            this.el.songs.onclick = e => { const b = e.target.closest('button'); if (b) { this.songIdx = +b.dataset.i; this.renderSetup(); } };
            this.el.diffs.onclick = e => { const b = e.target.closest('button'); if (b) { this.diff = +b.dataset.i; this.renderSetup(); } };
            $('rh-spd-down').onclick = () => { this.speed = Math.max(1, this.speed - 1); this.saveSet(); };
            $('rh-spd-up').onclick = () => { this.speed = Math.min(12, this.speed + 1); this.saveSet(); };
            $('rh-off-down').onclick = () => { this.offset = Math.round((this.offset - 0.01) * 100) / 100; this.saveSet(); };
            $('rh-off-up').onclick = () => { this.offset = Math.round((this.offset + 0.01) * 100) / 100; this.saveSet(); };
            $('rh-btn-start').onclick = () => this.start();
            $('rh-ease').onclick = e => { const b = e.target.closest('button'); if (b) { this.easing = b.dataset.e === '1'; this.saveSet(); } };
            $('rh-calib').onclick = () => this.start({ calib: true });
            $('rh-btn-create').onclick = () => window.RhythmEdit && RhythmEdit.open();
            $('rh-btn-close').onclick = () => this.close();
            $('rh-btn-exit').onclick = () => this.toSetup();
            window.addEventListener('keydown', e => this.key(e, true));
            window.addEventListener('keyup', e => this.key(e, false));
            const cv = this.el.canvas;
            cv.addEventListener('pointerdown', e => this.pDown(e));
            cv.addEventListener('pointermove', e => this.pMove(e));
            cv.addEventListener('pointerup', e => this.pUp(e));
            cv.addEventListener('pointercancel', e => this.pUp(e));
            window.addEventListener('resize', () => { if (this.play) this.layout(); });
        },
        saveSet() { try { localStorage.setItem('inamu_rhythm_set', JSON.stringify({ speed: this.speed, offset: this.offset, easing: this.easing !== false })); } catch (e) {} this.renderSetup(); },
        bests() { try { return JSON.parse(localStorage.getItem('inamu_rhythm_best') || '{}'); } catch (e) { return {}; } },
        open() {
            if (!this.el.root) this.init();
            if (window.closeOtherGames) closeOtherGames(this);
            this.el.root.hidden = false;
            this.toSetup();
        },
        close() { this.stop(); if (this.el.root) this.el.root.hidden = true; if (window.Skins && Skins.endTry) Skins.endTry('rhythm'); },
        stop() { cancelAnimationFrame(this.raf); this.raf = 0; clearTimeout(this.resT); if (this.music) { this.music.stop(0.3); this.music = null; } this.play = null; },
        toSetup() { this.stop(); this.el.game.hidden = true; this.el.setup.hidden = false; this.el.dialog.hidden = true; if (window.Skins && Skins.endTry) Skins.endTry('rhythm'); this.renderSetup(); },
        renderSetup() {
            const r = this.el.root;
            this.el.songs.querySelectorAll('button').forEach(b => b.classList.toggle('on', +b.dataset.i === this.songIdx));
            this.el.diffs.querySelectorAll('button').forEach(b => { b.classList.toggle('on', +b.dataset.i === this.diff); const sg = SONGS[this.songIdx]; b.textContent = DIFFS[+b.dataset.i].name + (sg ? ` Lv${levelOf(sg, +b.dataset.i)}` : ''); });
            r.querySelector('#rh-spd').textContent = String(this.speed);
            r.querySelectorAll('#rh-ease button').forEach(b => b.classList.toggle('on', (b.dataset.e === '1') === (this.easing !== false)));
            r.querySelector('#rh-off').textContent = `${this.offset >= 0 ? '+' : ''}${Math.round(this.offset * 1000)}ms`;
            const song = SONGS[this.songIdx];
            const b = song && this.bests()[song.id + ':' + this.diff];
            r.querySelector('#rh-now').textContent = `${song ? song.name : '🎲 ランダム曲'}・${DIFFS[this.diff].name}`;
            this.el.best.textContent = !song ? '毎回違う曲と譜面です。記録は残りません' : b ? `自己ベスト: ${b.score.toLocaleString()}（${b.rank}${b.acc !== undefined ? `・精度 ${b.acc.toFixed(2)}%` : ''}）${b.fc ? ' FULL COMBO' : ''}${b.ap ? ' ALL PERFECT' : ''}` : 'まだ記録がありません';
        },
        layout() {
            const c = this.el.canvas;
            const w = Math.min(window.innerWidth - 16, 760), h = Math.max(220, window.innerHeight - 70);
            const dpr = window.Gfx ? Gfx.dpr(2) : Math.min(2, window.devicePixelRatio || 1);
            c.style.width = w + 'px'; c.style.height = h + 'px';
            c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
            this.dpr = dpr; this.W = w; this.H = h;
        },

        start(opts) {
            this.lastOpts = opts || null;
            const calib = !!(opts && opts.calib), custom = opts && opts.custom; // custom: ✏ クリエイト譜面（rhythm-edit.js）{ name, song, lanes, notes }
            if (!calib && this.songIdx > SONGS.length) this.songIdx = SONGS.length;
            const random = this.songIdx >= SONGS.length;
            const cs = custom && SONGS.find(s => s.id === custom.song);
            const song = calib ? { id: 'calib', name: '⏱ ずれを測る', bpm: 100, seed: 1 } : cs ? { id: 'custom', songId: cs.id, name: '✏ ' + (custom.name || 'クリエイト譜面'), bpm: cs.bpm, seed: cs.seed } : random ? { id: 'random', name: 'ランダム曲', bpm: 100 + Math.floor(Math.random() * 80), len: 60, seed: Math.floor(Math.random() * 1e6) } : SONGS[this.songIdx];
            LANES = cs ? (custom.lanes === 6 ? 6 : 4) : !calib && this.diff >= APPEND ? 6 : 4; KEYS = LANES === 6 ? KEYS6 : KEYS4; // APPEND は6レーン
            const chart = calib ? { beat: 0.6, len: 2 + 24 * 0.6 + 1, notes: Array.from({ length: 24 }, (_, i) => ({ t: 2 + i * 0.6, lane: i % 2 ? 2 : 1, type: 'tap' })) }
                : cs ? { beat: 60 / cs.bpm, len: (window.Music ? Music.compose(Music.SONGS[cs.id]).len : cs.len) + 1.2, notes: custom.notes.filter(n => n.lane < LANES).map(n => ({ ...n })).sort((a, b) => a.t - b.t) }
                : makeChart(song, this.diff, song.seed);
            const total = chart.notes.reduce((s, n) => s + (n.type === 'hold' ? 2 : 1), 0);
            this.play = { custom: !!cs, song, chart, total, notes: chart.notes.map(n => ({ ...n, done: false, holding: false })), judge: { perfect: 0, great: 0, good: 0, miss: 0 }, points: 0, combo: 0, maxCombo: 0, last: null, fx: [], t0: 0, nextBeat: 0, lanesDown: new Array(LANES).fill(false), flickMod: false, ended: false, parts: [], beams: new Array(LANES).fill(0), missAt: new Array(LANES).fill(0), mile: null, audioT0: 0, hp: 100, calib, diffs: [] };
            this.el.setup.hidden = true; this.el.game.hidden = false; this.el.dialog.hidden = true;
            this.el.title.textContent = calib ? '⏱ ずれを測る（音に合わせて、線に重なったら押す）' : cs ? `${song.name}（クリエイト譜面・${LANES}レーン・${chart.notes.length}ノーツ）BPM ${song.bpm}` : `🎵 ${song.name}（${DIFFS[this.diff].name} Lv${levelOf(song, this.diff)}）BPM ${song.bpm}`;
            this.layout();
            try { if (window.SoundManager) { SoundManager.init(); if (SoundManager.ctx) SoundManager.ctx.resume(); } } catch (e) {}
            this.play.t0 = performance.now() / 1000 + 1.2; // 1.2秒後に0秒
            this.play.nextBeat = 0;
            // 曲（音が出せるときだけ）。時間は曲の時計に合わせる
            if (this.music) { this.music.stop(0.2); this.music = null; }
            const ctx = window.SoundManager && SoundManager.ctx;
            if (calib && ctx && ctx.state === 'running') {
                // 一定の間かくの「カッ」という音（音の時計で正確に）
                const at = ctx.currentTime + 1.2, out = SoundManager.getDest();
                chart.notes.forEach(n => { const o = ctx.createOscillator(), g = ctx.createGain(), t = at + n.t; o.type = 'square'; o.frequency.value = 1760; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05); o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.07); });
                this.play.audioT0 = at;
            } else if (window.Music && ctx && ctx.state === 'running') {
                const def = song.id === 'random' ? Music.randomSong(song.seed, song.bpm) : Music.SONGS[song.songId || song.id];
                if (def) { this.music = Music.play(def, { at: ctx.currentTime + 1.2, vol: 0.75 }); if (this.music) this.play.audioT0 = this.music.at; }
            }
            const loop = () => { this.raf = requestAnimationFrame(loop); this.update(); this.draw(); };
            cancelAnimationFrame(this.raf);
            this.raf = requestAnimationFrame(loop);
        },
        now() {
            const P = this.play, ctx = window.SoundManager && SoundManager.ctx;
            if (P.audioT0 && ctx) {
                // 音が耳に届く時刻に合わせる（getOutputTimestamp が使えるときは、スピーカーまでの遅れも入る）
                if (ctx.getOutputTimestamp) { const o = ctx.getOutputTimestamp(); if (o && o.contextTime > 0) return o.contextTime + (performance.now() - o.performanceTime) / 1000 - P.audioT0 - this.offset; }
                return ctx.currentTime - (ctx.outputLatency || ctx.baseLatency || 0) - P.audioT0 - this.offset;
            }
            return performance.now() / 1000 - P.t0 - this.offset;
        },

        // ---------------- 判定 ----------------
        // 🎯 精度: 判定したノーツの点の合計 ÷ 数（PERFECT 100%・GREAT 70%・GOOD 40%・MISS 0%）
        acc(P) { P = P || this.play; const J = P.judge, n = J.perfect + J.great + J.good + J.miss; return n ? 100 * P.points / n : 100; },
        grade(dt) { const a = Math.abs(dt); return a <= WIN.perfect ? 'perfect' : a <= WIN.great ? 'great' : a <= WIN.good ? 'good' : null; },
        mark(g, lane) {
            const P = this.play;
            P.judge[g]++;
            if (g === 'miss') { P.combo = 0; snd('miss', { gap: 60 }); P.hp -= HP_MISS[this.diff] || 7; P.hpHit = performance.now(); if (P.hp <= 0 && !P.ended && !P.custom) { P.hp = 0; this.fail(); } } // クリエイト譜面は、HPが0でも続ける
            else { P.combo++; P.maxCombo = Math.max(P.maxCombo, P.combo); P.points += { perfect: 1, great: 0.7, good: 0.4 }[g]; P.hp = Math.min(100, P.hp + HP_GAIN * (g === 'good' ? 0.5 : 1)); }
            P.last = { g, at: performance.now() };
            if (g !== 'miss') { P.fx.push({ lane, at: performance.now(), g }); this.spark(lane, g); this.skinFx(lane, g); }
            else P.missAt[lane] = performance.now();
            // コンボの区切り（50ごと）
            if (g !== 'miss' && P.combo > 0 && P.combo % 50 === 0) { P.mile = { n: P.combo, at: performance.now() }; snd('combo', { gap: 0 }); for (let l = 0; l < LANES; l++) this.spark(l, 'perfect', 10); }
        },
        // 判定ラインから火花
        // ✨ スキンのつぶ（PERFECT・GREAT のとき）
        skinFx(lane, g) {
            if (g === 'good' || !window.Skins || !this.laneCX) return;
            const id = Skins.on('rhythm'); if (!id) return;
            const r = this.el.canvas.getBoundingClientRect();
            Skins.fx('rhythm', id, { x: r.left + this.laneCX(lane), y: r.top + this.H * 0.84 }, g === 'perfect' ? 0.8 : 0.55);
        },
        spark(lane, g, n) {
            const P = this.play; if (!P || !this.W) return;
            const cnt = n || { perfect: 16, great: 10, good: 6 }[g] || 4;
            const col = g === 'perfect' ? ['#fff6b0', '#ffe36e', '#ffffff'] : g === 'great' ? ['#ffc2f0', '#ff8ae2'] : ['#bfe6ff', '#7ec8ff'];
            const cx = this.laneCX ? this.laneCX(lane) : this.W / 2, cy = this.H * 0.84;
            for (let i = 0; i < cnt; i++) { const a = -Math.PI * (0.1 + Math.random() * 0.8); const sp = 120 + Math.random() * (g === 'perfect' ? 320 : 220); P.parts.push({ x: cx + (Math.random() - 0.5) * 30, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.45 + Math.random() * 0.35, max: 0.8, c: col[i % col.length], s: 2 + Math.random() * 3 }); }
            if (P.parts.length > 500) P.parts.splice(0, P.parts.length - 500);
        },
        hit(lane, flick) {
            const P = this.play; if (!P || P.ended) return;
            const t = this.now();
            if (P.calib) {
                // どのレーンでもよい。いちばん近いノーツとのずれを記録
                const n = P.notes.filter(x => !x.done).sort((a, b) => Math.abs(a.t - t) - Math.abs(b.t - t))[0];
                if (!n || Math.abs(n.t - t) > 0.3) { snd('tick', { gap: 30 }); return; }
                n.done = true; P.diffs.push(t - n.t);
                const g = this.grade(n.t - t) || 'good'; P.last = { g, at: performance.now() }; P.fx.push({ lane: n.lane, at: performance.now(), g }); this.spark(n.lane, g);
                snd(g, { gap: 0 });
                return;
            }
            const cand = P.notes.find(n => !n.done && !n.holding && n.lane === lane && Math.abs(n.t - t) <= WIN.miss);
            if (!cand) { snd('tick', { gap: 30 }); return; }
            const g = this.grade(cand.t - t) || 'miss';
            if (cand.type === 'hold') { cand.holding = true; cand.headGrade = g; this.mark(g, lane); }
            else { cand.done = true; this.mark(g, lane); }
            snd(g === 'miss' ? 'miss' : cand.type === 'flick' ? 'flick' : g, { gap: 0, pitch: LANE_PITCH[lane] });
        },
        flick(lane) {
            const P = this.play; if (!P) return;
            const t = this.now();
            const cand = P.notes.find(n => !n.done && n.type === 'flick' && n.lane === lane && Math.abs(n.t - t) <= WIN.miss);
            if (!cand) return;
            cand.done = true;
            const g = this.grade(cand.t - t) || 'good';
            this.mark(g, lane); snd('flick', { gap: 0, pitch: LANE_PITCH[lane] });
        },
        release(lane) {
            const P = this.play; if (!P) return;
            const t = this.now();
            for (const n of P.notes) if (n.holding && n.lane === lane && !n.done) {
                n.done = true; n.holding = false;
                const g = t >= n.end - WIN.good ? (t >= n.end - WIN.great ? 'perfect' : 'great') : 'miss';
                this.mark(g, lane); if (g !== 'miss') snd('release', { gap: 0, pitch: LANE_PITCH[lane] });
            }
        },
        key(e, down) {
            if (!this.play || !this.isOpen() || this.el.game.hidden) return;
            if (e.key === ' ') { e.preventDefault(); this.play.flickMod = down; return; }
            const lane = KEYS.indexOf(e.key.toLowerCase());
            if (lane < 0) return;
            e.preventDefault();
            if (down) { if (e.repeat) return; this.play.lanesDown[lane] = true; this.play.beams[lane] = performance.now(); this.hit(lane, this.play.flickMod); }
            else { this.play.lanesDown[lane] = false; this.release(lane); }
        },
        laneAt(x) {
            const w = this.W, judgeW = w * 0.92, left = (w - judgeW) / 2;
            return Math.max(0, Math.min(LANES - 1, Math.floor((x - left) / (judgeW / LANES))));
        },
        pDown(e) {
            if (!this.play) return;
            e.preventDefault();
            const r = this.el.canvas.getBoundingClientRect();
            const lane = this.laneAt(e.clientX - r.left);
            this.pointers = this.pointers || {};
            this.pointers[e.pointerId] = { lane, y: e.clientY, flicked: false };
            try { this.el.canvas.setPointerCapture(e.pointerId); } catch (er) {}
            this.play.lanesDown[lane] = true; this.play.beams[lane] = performance.now();
            this.hit(lane, false);
        },
        pMove(e) {
            const p = this.pointers && this.pointers[e.pointerId];
            if (!p || p.flicked) return;
            if (p.y - e.clientY > 28) { p.flicked = true; this.flick(p.lane); }
        },
        pUp(e) {
            const p = this.pointers && this.pointers[e.pointerId];
            if (!p) return;
            delete this.pointers[e.pointerId];
            if (this.play) { this.play.lanesDown[p.lane] = false; this.release(p.lane); }
        },

        update() {
            const P = this.play; if (!P || P.ended) return;
            const t = this.now();
            // 拍の音
            while (P.nextBeat * P.chart.beat <= t + 0.005) {
                if (!P.audioT0 && P.nextBeat >= 0 && P.nextBeat * P.chart.beat < P.chart.len - 1.5) snd(P.nextBeat % 4 === 0 ? 'down' : 'tick', { gap: 0 });
                P.nextBeat++;
            }
            for (const n of P.notes) {
                if (n.done) continue;
                if (n.holding) {
                    if (t >= n.end) { n.done = true; n.holding = false; this.mark('perfect', n.lane); snd('release', { gap: 0, pitch: LANE_PITCH[n.lane] }); }
                    else if (Math.random() < 0.5) { const cx = this.laneCX ? this.laneCX(n.lane) : 0; P.parts.push({ x: cx + (Math.random() - 0.5) * 24, y: this.H * 0.84, vx: (Math.random() - 0.5) * 60, vy: -80 - Math.random() * 160, life: 0.4, max: 0.4, c: '#b9ffe0', s: 2 }); }
                    continue;
                }
                // フリックを押したまま、はらわずに時間が過ぎた
                if (n.type === 'flick' && n.pending !== undefined && t - n.t > WIN.good) { n.done = true; this.mark('good', n.lane); continue; }
                if (P.calib) { if (t - n.t > 0.3) n.done = true; continue; }
                if (t - n.t > WIN.miss) { n.done = true; this.mark('miss', n.lane); if (n.type === 'hold' && !P.ended) this.mark('miss', n.lane); if (P.ended) return; }
            }
            if (t > P.chart.len) { if (P.calib) this.finishCalib(); else this.finish(); }
        },
        // HP が0: 曲を止めて失敗
        fail() {
            const P = this.play; P.ended = true; P.failed = true; P.endAt = performance.now(); P.endTag = 'FAILED';
            if (this.music) { this.music.stop(0.8); this.music = null; }
            snd('miss', { gap: 0 }); try { SoundManager.sfx('ui', 'lose', { gap: 0 }); } catch (e) {}
            clearTimeout(this.resT);
            this.resT = setTimeout(() => { if (this.play === P) this.showResult(); }, 1800);
        },
        finishCalib() {
            const P = this.play; P.ended = true;
            const d = P.diffs, n = d.length;
            const mean = n ? d.reduce((a, b) => a + b, 0) / n : 0, sd = n ? Math.sqrt(d.reduce((a, b) => a + (b - mean) * (b - mean), 0) / n) : 0;
            const ms = v => `${v >= 0 ? '+' : ''}${Math.round(v * 1000)}ms`;
            const next = Math.round((this.offset + mean) * 1000) / 1000;
            this.dialog('⏱ ずれの平均', n < 6 ? `押した回数が少ないので、うまく測れませんでした（${n}回）。もう一度ためしてください。` : `${n}回押しました。\n平均のずれ: ${ms(mean)}（${mean > 0 ? 'おそめ' : mean < 0 ? 'はやめ' : 'ぴったり'}）\nばらつき: ±${Math.round(sd * 1000)}ms\n\n今の調整 ${ms(this.offset)} → ${ms(next)} にすると、ずれがなくなります。`,
                (n >= 6 ? [[`✅ ${ms(next)} にする`, () => { this.offset = next; this.saveSet(); this.toSetup(); }]] : []).concat([['🔁 もう一度', () => this.start({ calib: true })], ['もどる', () => this.toSetup()]]));
        },
        dialog(title, text, buttons) {
            const body = this.el.dialogBody; body.innerHTML = '';
            const h = document.createElement('h3'); h.textContent = title;
            const p = document.createElement('p'); p.style.whiteSpace = 'pre-line'; p.textContent = text;
            const row = document.createElement('div'); row.className = 'bg-choice';
            buttons.forEach(([t, fn]) => { const b = document.createElement('button'); b.textContent = t; b.onclick = () => { this.el.dialog.hidden = true; fn(); }; row.appendChild(b); });
            body.append(h, p, row); this.el.dialog.hidden = false;
        },
        finish() {
            const P = this.play; P.ended = true;
            const fc0 = P.judge.miss === 0, ap0 = fc0 && P.judge.great === 0 && P.judge.good === 0;
            P.endAt = performance.now(); P.endTag = ap0 ? 'ALL PERFECT' : fc0 ? 'FULL COMBO' : '';
            if (P.endTag) { snd(ap0 ? 'ap' : 'fc', { gap: 0 }); for (let i = 0; i < 160; i++) P.parts.push({ x: Math.random() * this.W, y: -10 - Math.random() * this.H * 0.4, vx: (Math.random() - 0.5) * 80, vy: 80 + Math.random() * 160, life: 2.4, max: 2.4, c: ['#ff7eb6', '#7ec8ff', '#7effc2', '#ffd27e', '#ffffff'][i % 5], s: 3 + Math.random() * 3, conf: true }); }
            clearTimeout(this.resT);
            this.resT = setTimeout(() => { if (this.play === P) this.showResult(); }, P.endTag ? 2200 : 500);
        },
        showResult() {
            const P = this.play;
            const score = Math.round(1000000 * P.points / Math.max(1, P.total));
            const rank = P.failed ? 'F' : score >= 950000 ? 'S' : score >= 900000 ? 'A' : score >= 800000 ? 'B' : score >= 700000 ? 'C' : 'D';
            const fc = !P.failed && P.judge.miss === 0, ap = fc && P.judge.great === 0 && P.judge.good === 0;
            let nb = false;
            if (P.song.id !== 'random' && P.song.id !== 'custom' && !P.failed) {
                const b = this.bests(), k = P.song.id + ':' + this.diff;
                if (!b[k] || score > b[k].score) { b[k] = { score, rank, fc, ap, acc: Math.round(this.acc(P) * 100) / 100 }; nb = true; try { localStorage.setItem('inamu_rhythm_best', JSON.stringify(b)); } catch (e) {} }
            }
            try { if (window.SoundManager) SoundManager.sfx('ui', rank === 'S' || rank === 'A' ? 'win' : 'achieve', { gap: 0 }); } catch (e) {}
            if (window.Meta) Meta.emit('rhythm', 'result', { song: P.song.id, random: P.song.id === 'random' || P.song.id === 'custom', custom: P.song.id === 'custom', diff: this.diff, score, rank, fc, ap, maxCombo: P.maxCombo, failed: !!P.failed });
            const body = this.el.dialogBody; body.innerHTML = '';
            const h = document.createElement('h3'); h.textContent = P.custom ? `${P.song.name}（クリエイト譜面）` : `${P.song.name}（${DIFFS[this.diff].name}）`;
            const big = document.createElement('div'); big.className = 'rh-res-score'; big.textContent = P.failed ? `💔 FAILED（${score.toLocaleString()}）` : `${score.toLocaleString()}　${rank}`;
            const tag = document.createElement('div'); tag.className = 'rh-res-tag'; tag.textContent = (ap ? 'ALL PERFECT！' : fc ? 'FULL COMBO！' : '') + (nb ? '　自己ベスト更新！' : '');
            const tb = document.createElement('div'); tb.className = 'mj-deltas';
            [['🎯 精度', `${this.acc(P).toFixed(2)}%`], ['PERFECT', P.judge.perfect], ['GREAT', P.judge.great], ['GOOD', P.judge.good], ['MISS', P.judge.miss], ['最大コンボ', P.maxCombo]].forEach(([a, b]) => { const r = document.createElement('div'); const x = document.createElement('span'); x.textContent = a; const y = document.createElement('b'); y.textContent = b; r.append(x, y); tb.appendChild(r); });
            const row = document.createElement('div'); row.className = 'bg-choice';
            const again = document.createElement('button'); again.textContent = 'もう一度'; again.onclick = () => this.start(this.lastOpts && this.lastOpts.custom ? this.lastOpts : undefined);
            const back = document.createElement('button'); back.textContent = '曲をえらぶ'; back.onclick = () => this.toSetup();
            row.append(again, back);
            if (P.custom && window.RhythmEdit) { const ed = document.createElement('button'); ed.textContent = '✏ 譜面づくりにもどる'; ed.onclick = () => { this.stop(); this.el.dialog.hidden = true; RhythmEdit.open(); }; row.appendChild(ed); }
            body.append(h, big, tag, tb, row);
            this.el.dialog.hidden = false;
        },

        // ---------------- 描く（ななめのレーン） ----------------
        draw() {
            const P = this.play; if (!P) return;
            const c = this.el.canvas, x = c.getContext('2d'), d = this.dpr, w = this.W, h = this.H;
            x.setTransform(d, 0, 0, d, 0, 0);
            const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, BG_COL[0]); g.addColorStop(1, BG_COL[1]);
            x.fillStyle = g; x.fillRect(0, 0, w, h);
            const bgi = BG_IMG && window.Skins && Skins.image(BG_IMG);
            if (bgi) { coverImg(x, bgi, w, h); x.fillStyle = 'rgba(0,0,0,0.5)'; x.fillRect(0, 0, w, h); } // 🖼 スキンの背景（ノーツが見えるように暗く）
            const judgeY = h * 0.84, topY = h * 0.04;
            const botW = w * 0.92, topW = w * 0.22;
            const laneX = (lane, y, frac) => { const k = (y - topY) / (judgeY - topY); const width = topW + (botW - topW) * k; return w / 2 - width / 2 + width * (lane + frac) / LANES; };
            this.laneCX = l => laneX(l, judgeY, 0.5);
            const now = performance.now(), dt = Math.min(0.05, (now - (this._lastDraw || now)) / 1000); this._lastDraw = now;
            // 拍に合わせて光る（小節の頭は強く）
            const tb = this.now(), bt = tb / P.chart.beat, ph = bt - Math.floor(bt), down = Math.floor(bt) % 4 === 0;
            if (tb > 0 && tb < P.chart.len - 1) {
                const k = Math.pow(1 - ph, 3) * (down ? 0.35 : 0.18);
                const rg = x.createRadialGradient(w / 2, judgeY, 10, w / 2, judgeY, h * 0.9);
                rg.addColorStop(0, `rgba(192,139,255,${k})`); rg.addColorStop(1, 'rgba(192,139,255,0)');
                x.fillStyle = rg; x.fillRect(0, 0, w, h);
                x.fillStyle = `rgba(255,255,255,${k * 0.5})`; x.fillRect(0, 0, 4, h); x.fillRect(w - 4, 0, 4, h);
            }
            // レーン
            for (let l = 0; l < LANES; l++) {
                x.beginPath(); x.moveTo(laneX(l, topY, 0), topY); x.lineTo(laneX(l, topY, 1), topY); x.lineTo(laneX(l, h, 1), h); x.lineTo(laneX(l, h, 0), h); x.closePath();
                x.fillStyle = P.lanesDown[l] ? 'rgba(255,255,255,0.12)' : (l % 2 ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.06)'); x.fill();
                x.strokeStyle = 'rgba(255,255,255,0.12)'; x.lineWidth = 1; x.stroke();
            }
            // 押したレーンの光（ビーム）・ミスの赤
            for (let l = 0; l < LANES; l++) {
                const bk = P.lanesDown[l] ? 1 : Math.max(0, 1 - (now - P.beams[l]) / 220);
                if (bk > 0) {
                    const by = judgeY - h * 0.45;
                    const gr = x.createLinearGradient(0, judgeY, 0, by); gr.addColorStop(0, laneCol(l) + 'aa'); gr.addColorStop(1, laneCol(l) + '00');
                    x.globalAlpha = bk * 0.8; x.fillStyle = gr;
                    x.beginPath(); x.moveTo(laneX(l, by, 0.08), by); x.lineTo(laneX(l, by, 0.92), by); x.lineTo(laneX(l, judgeY, 0.92), judgeY); x.lineTo(laneX(l, judgeY, 0.08), judgeY); x.closePath(); x.fill(); x.globalAlpha = 1;
                }
                const mk = Math.max(0, 1 - (now - P.missAt[l]) / 350);
                if (mk > 0) { x.fillStyle = `rgba(255,60,80,${mk * 0.35})`; x.beginPath(); x.moveTo(laneX(l, topY, 0), topY); x.lineTo(laneX(l, topY, 1), topY); x.lineTo(laneX(l, h, 1), h); x.lineTo(laneX(l, h, 0), h); x.closePath(); x.fill(); }
            }
            // 判定ライン
            x.strokeStyle = '#fff'; x.lineWidth = 3; x.shadowColor = '#c08bff'; x.shadowBlur = 12;
            x.beginPath(); x.moveTo(laneX(0, judgeY, 0), judgeY); x.lineTo(laneX(LANES - 1, judgeY, 1), judgeY); x.stroke(); x.shadowBlur = 0;
            const t = this.now();
            const span = 2.6 / (this.speed * 0.35 + 0.3); // 画面に見える秒数
            const ez = this.easing === false ? 1 : 1.12, yOf = tt => { const f = 1 - (tt - t) / span; return topY + (judgeY - topY) * Math.pow(Math.max(0, f), ez); }; // イージング: ON は奥でゆっくり→手前で速く（1.12乗）・OFF は同じ速さ
            // 拍の線
            for (let b = Math.ceil(t / P.chart.beat); b * P.chart.beat < t + span; b++) {
                if (b < 0) continue;
                const y = yOf(b * P.chart.beat);
                x.strokeStyle = b % 4 === 0 ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.06)'; x.lineWidth = 1;
                x.beginPath(); x.moveTo(laneX(0, y, 0), y); x.lineTo(laneX(LANES - 1, y, 1), y); x.stroke();
            }
            // ノーツ
            for (const n of P.notes) {
                if (n.done || n.t > t + span) continue;
                if (n.type === 'hold') {
                    const y1 = n.holding ? judgeY : yOf(n.t), y2 = yOf(Math.min(n.end, t + span));
                    if (y1 < topY) continue;
                    x.fillStyle = n.holding ? `rgba(126,255,194,${0.5 + 0.2 * Math.sin(now / 60)})` : 'rgba(126,255,194,0.35)';
                    x.beginPath(); x.moveTo(laneX(n.lane, y2, 0.2), y2); x.lineTo(laneX(n.lane, y2, 0.8), y2); x.lineTo(laneX(n.lane, y1, 0.8), y1); x.lineTo(laneX(n.lane, y1, 0.2), y1); x.closePath(); x.fill();
                    if (!n.holding) this.noteBar(x, laneX, n.lane, y1, '#7effc2', judgeY, topY);
                    if (n.end <= t + span) this.noteBar(x, laneX, n.lane, y2, '#b9ffe0', judgeY, topY);
                    continue;
                }
                const y = yOf(n.t);
                if (y < topY || y > h) continue;
                this.noteBar(x, laneX, n.lane, y, n.type === 'flick' ? '#ff6bd6' : laneCol(n.lane), judgeY, topY);
                if (n.type === 'flick') { const cx = laneX(n.lane, y, 0.5), s = 6 + 10 * (y - topY) / (judgeY - topY); x.fillStyle = '#fff'; x.beginPath(); x.moveTo(cx, y - s * 1.6); x.lineTo(cx - s, y - s * 0.4); x.lineTo(cx + s, y - s * 0.4); x.closePath(); x.fill(); }
            }
            // 叩いたときの光
            P.fx = P.fx.filter(f => now - f.at < 320);
            for (const f of P.fx) {
                const k = (now - f.at) / 320, cx = laneX(f.lane, judgeY, 0.5), rad = 20 + 60 * k;
                const c = f.g === 'perfect' ? '255,230,120' : f.g === 'great' ? '255,138,226' : '150,210,255';
                x.strokeStyle = `rgba(${c},${1 - k})`; x.lineWidth = 5 * (1 - k) + 1;
                x.beginPath(); x.ellipse(cx, judgeY, rad, rad * 0.35, 0, 0, Math.PI * 2); x.stroke();
                if (k < 0.4) { x.fillStyle = `rgba(255,255,255,${(0.4 - k) * 1.5})`; x.beginPath(); x.ellipse(cx, judgeY, 26, 10, 0, 0, Math.PI * 2); x.fill(); }
            }
            // 火花・紙吹雪
            for (const p of P.parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.conf ? 40 : 520) * dt; if (p.conf) p.vx += Math.sin(now / 200 + p.y) * 4 * dt; p.life -= dt; }
            P.parts = P.parts.filter(p => p.life > 0 && p.y < h + 20);
            for (const p of P.parts) { x.globalAlpha = Math.min(1, p.life / p.max * 2); x.fillStyle = p.c; if (p.conf) { x.save(); x.translate(p.x, p.y); x.rotate(p.x * 0.05 + now / 300); x.fillRect(-p.s, -p.s / 2, p.s * 2, p.s); x.restore(); } else x.fillRect(p.x - p.s / 2, p.y - p.s / 2, p.s, p.s); }
            x.globalAlpha = 1;
            // キーの文字
            x.font = 'bold 14px "DotGothic16", sans-serif'; x.textAlign = 'center'; x.fillStyle = 'rgba(255,255,255,0.45)';
            for (let l = 0; l < LANES; l++) x.fillText(KEYS[l].toUpperCase(), laneX(l, h - 10, 0.5), h - 10);
            // コンボ・判定・スコア
            const score = Math.round(1000000 * P.points / Math.max(1, P.total));
            if (!P.calib) {
                x.textAlign = 'right'; x.fillStyle = '#9aa7c7'; x.font = `bold ${Math.round(Math.max(12, h * 0.022))}px "DotGothic16", sans-serif`; x.fillText('SCORE', w - 14, 26);
                x.fillStyle = '#fff'; x.font = `bold ${Math.round(Math.max(26, h * 0.06))}px "DotGothic16", sans-serif`; x.shadowColor = '#c08bff'; x.shadowBlur = 10; x.fillText(score.toLocaleString(), w - 14, 26 + Math.max(26, h * 0.06)); x.shadowBlur = 0;
                const ac = this.acc(P); x.font = `bold ${Math.round(Math.max(15, h * 0.03))}px "DotGothic16", sans-serif`; x.fillStyle = ac >= 95 ? '#ffe36e' : ac >= 85 ? '#ff8ae2' : '#9fd0ff'; x.fillText(`精度 ${ac.toFixed(2)}%`, w - 14, 26 + Math.max(26, h * 0.06) + Math.max(20, h * 0.04));
                // HP
                const bw = Math.min(240, w * 0.34), bx = 14, by = 16, hpf = Math.max(0, P.hp) / 100, shake = P.hpHit && now - P.hpHit < 250 ? (Math.random() - 0.5) * 6 : 0;
                x.fillStyle = 'rgba(0,0,0,0.5)'; x.fillRect(bx + shake, by, bw, 14);
                x.fillStyle = hpf > 0.5 ? '#5fe08a' : hpf > 0.25 ? '#ffd166' : '#ff5f6d'; x.fillRect(bx + shake + 2, by + 2, (bw - 4) * hpf, 10);
                x.strokeStyle = 'rgba(255,255,255,0.5)'; x.lineWidth = 1; x.strokeRect(bx + shake, by, bw, 14);
                x.textAlign = 'left'; x.fillStyle = '#fff'; x.font = 'bold 12px "DotGothic16", sans-serif'; x.fillText(`HP ${Math.ceil(Math.max(0, P.hp))}`, bx, by + 30);
            } else {
                const d = P.diffs, mean = d.length ? d.reduce((a, b) => a + b, 0) / d.length : 0;
                x.textAlign = 'center'; x.fillStyle = '#fff'; x.font = `bold ${Math.round(Math.max(18, h * 0.035))}px "DotGothic16", sans-serif`;
                x.fillText(d.length ? `平均のずれ ${mean >= 0 ? '+' : ''}${Math.round(mean * 1000)}ms（${d.length}回）` : '音に合わせて、線に重なったら押す', w / 2, h * 0.2);
                if (d.length) { x.font = '14px "DotGothic16", sans-serif'; x.fillStyle = '#9aa7c7'; x.fillText(`さっき: ${d[d.length - 1] >= 0 ? '+' : ''}${Math.round(d[d.length - 1] * 1000)}ms（＋はおそい・－ははやい）`, w / 2, h * 0.2 + 24); }
            }
            if (P.combo >= 3 && !P.calib) {
                const pop = P.last && P.last.g !== 'miss' ? Math.max(0, 1 - (now - P.last.at) / 120) : 0;
                // 2026-12-01: 右に寄せる（まん中のノーツが見やすいように）。スコアの下
                const fs = Math.round(Math.min(h * 0.1, w * 0.15) * (1 + pop * 0.18)), cx = w - 16, cy = h * 0.4;
                x.textAlign = 'right'; x.font = `bold ${fs}px "DotGothic16", sans-serif`;
                const cg = x.createLinearGradient(0, cy - fs, 0, cy); cg.addColorStop(0, '#ffffff'); cg.addColorStop(1, P.combo >= 100 ? '#ffd27e' : P.combo >= 50 ? '#ff8ae2' : '#c08bff');
                x.fillStyle = cg; x.globalAlpha = 0.92; x.shadowColor = 'rgba(0,0,0,0.6)'; x.shadowBlur = 8; x.fillText(String(P.combo), cx, cy); x.font = `bold ${Math.round(Math.max(13, fs * 0.24))}px "DotGothic16", sans-serif`; x.fillText('COMBO', cx, cy + Math.max(18, fs * 0.32)); x.globalAlpha = 1; x.shadowBlur = 0;
            }
            if (P.last && now - P.last.at < 500) {
                const age = now - P.last.at, sc = age < 90 ? 1.35 - age / 90 * 0.35 : 1;
                x.save(); x.translate(w / 2, h * 0.55); x.scale(sc, sc);
                x.textAlign = 'center'; x.font = `bold ${Math.round(h * 0.055)}px "DotGothic16", sans-serif`; x.fillStyle = JCOL[P.last.g];
                x.shadowColor = JCOL[P.last.g]; x.shadowBlur = P.last.g === 'perfect' ? 16 : 6;
                x.globalAlpha = 1 - age / 500; x.fillText(P.last.g.toUpperCase(), 0, 0); x.restore(); x.globalAlpha = 1; x.shadowBlur = 0;
            }
            if (P.mile && now - P.mile.at < 1200) {
                const k = (now - P.mile.at) / 1200;
                x.save(); x.translate(w / 2, h * 0.22); x.scale(1 + (1 - k) * 0.3, 1 + (1 - k) * 0.3); x.globalAlpha = 1 - k;
                x.textAlign = 'center'; x.font = `bold ${Math.round(h * 0.06)}px "DotGothic16", sans-serif`; x.fillStyle = '#ffd27e'; x.shadowColor = '#ff8ae2'; x.shadowBlur = 20;
                x.fillText(`${P.mile.n} COMBO!`, 0, 0); x.restore(); x.globalAlpha = 1; x.shadowBlur = 0;
            }
            if (P.ended && P.endTag) {
                const k = Math.min(1, (now - P.endAt) / 400);
                x.save(); x.translate(w / 2, h * 0.45); x.scale(0.5 + k * 0.5, 0.5 + k * 0.5);
                x.textAlign = 'center'; x.font = `bold ${Math.round(Math.min(w * 0.1, h * 0.09))}px "DotGothic16", sans-serif`;
                const rg = x.createLinearGradient(-w * 0.4, 0, w * 0.4, 0); ['#ff7eb6', '#ffd27e', '#7effc2', '#7ec8ff', '#c08bff'].forEach((c, i) => rg.addColorStop(((i / 4) + now / 1500) % 1, c));
                x.fillStyle = rg; x.shadowColor = '#fff'; x.shadowBlur = 18; x.fillText(P.endTag + '!', 0, 0); x.restore(); x.shadowBlur = 0;
            }
            if (t < 0) { x.textAlign = 'center'; x.font = 'bold 28px "DotGothic16", sans-serif'; x.fillStyle = '#fff'; x.fillText('READY', w / 2, h * 0.5); }
            // 進み具合
            x.fillStyle = 'rgba(255,255,255,0.15)'; x.fillRect(0, 0, w, 4); x.fillStyle = '#c08bff'; x.fillRect(0, 0, w * Math.max(0, Math.min(1, t / P.chart.len)), 4);
        },
        noteBar(x, laneX, lane, y, col, judgeY, topY) {
            const k = Math.max(0, (y - topY) / (judgeY - topY)), th = 9 + 9 * Math.pow(k, 0.6); // 2026-12-03: 奥でうすくなりすぎないように（イージングで上にいるときも太さを保つ）
            const x1 = laneX(lane, y, 0.06), x2 = laneX(lane, y, 0.94);
            if (NOTE_ST !== 'def') { skinNote(x, x1, x2, y, th, col); return; }
            x.fillStyle = col; x.shadowColor = col; x.shadowBlur = 10;
            const r = th / 2;
            x.beginPath(); x.moveTo(x1 + r, y - th / 2); x.lineTo(x2 - r, y - th / 2); x.arc(x2 - r, y, r, -Math.PI / 2, Math.PI / 2); x.lineTo(x1 + r, y + th / 2); x.arc(x1 + r, y, r, Math.PI / 2, -Math.PI / 2); x.fill();
            x.shadowBlur = 0; x.fillStyle = 'rgba(255,255,255,0.7)'; x.fillRect(x1 + r, y - th * 0.15, x2 - x1 - 2 * r, Math.max(1, th * 0.18));
        }
    };
    // 🎨 スキンの形のノーツ（x1〜x2: 横のはば・th: 高さ）
    function skinNote(x, x1, x2, y, th, col) {
        const w = x2 - x1, r = th / 2;
        if (NOTE_ST === 'jelly' || NOTE_ST === 'spark' || NOTE_ST === 'crystal') { skinNote2(x, x1, x2, y, th, col); return; }
        // 2026-12-01: 夜桜と月の静寂は、シンプルで神秘的に（光る細い線と、やわらかいにじみ）
        if (NOTE_ST === 'petal' || NOTE_ST === 'veil') {
            let g = x.createLinearGradient(x1, 0, x2, 0); g.addColorStop(0, col + '00'); g.addColorStop(0.22, col); g.addColorStop(0.5, '#ffffff'); g.addColorStop(0.78, col); g.addColorStop(1, col + '00');
            const sh = 0.85 + 0.15 * Math.sin(performance.now() / 650 + x1 * 0.02);
            const hg = x.createLinearGradient(0, y - th, 0, y + th); hg.addColorStop(0, col + '00'); hg.addColorStop(0.5, col + (NOTE_ST === 'veil' ? '50' : '40')); hg.addColorStop(1, col + '00');
            x.globalAlpha = sh; x.fillStyle = hg; x.fillRect(x1 + w * 0.15, y - th, w * 0.7, th * 2); // にじみ
            const lh = Math.max(3, th * (NOTE_ST === 'veil' ? 0.26 : 0.8)); // 夜桜は太め（2026-12-02）
            if (NOTE_ST === 'petal') { // 2026-12-03: 夜桜は背景（ピンク）ととけないように、こいふちと白いしんをつける
                x.globalAlpha = 1; x.fillStyle = 'rgba(30,4,20,0.85)'; x.beginPath(); x.ellipse(x1 + w / 2, y, w / 2 + 2, lh / 2 + 2.5, 0, 0, Math.PI * 2); x.fill();
                g = x.createLinearGradient(x1, 0, x2, 0); g.addColorStop(0, col); g.addColorStop(0.3, '#ffe3f0'); g.addColorStop(0.5, '#ffffff'); g.addColorStop(0.7, '#ffe3f0'); g.addColorStop(1, col);
            }
            x.fillStyle = g; x.shadowColor = NOTE_ST === 'veil' ? '#ffffff' : col; x.shadowBlur = 12;
            x.beginPath(); x.ellipse(x1 + w / 2, y, w / 2, lh / 2, 0, 0, Math.PI * 2); x.fill(); x.shadowBlur = 0;
            if (NOTE_ST === 'petal') { x.strokeStyle = '#ffffff'; x.lineWidth = 1.5; x.stroke(); }
            if (NOTE_ST === 'petal') { const s = Math.max(2, th * 0.34); x.fillStyle = '#ff5fa2'; x.beginPath(); x.ellipse(x1 + w / 2, y, s, s * 0.55, -0.6, 0, Math.PI * 2); x.fill(); } // 花びらをひとつだけ
            x.globalAlpha = 1;
            return;
        }
        const pill = () => { x.beginPath(); x.moveTo(x1 + r, y - r); x.lineTo(x2 - r, y - r); x.arc(x2 - r, y, r, -Math.PI / 2, Math.PI / 2); x.lineTo(x1 + r, y + r); x.arc(x1 + r, y, r, Math.PI / 2, -Math.PI / 2); x.closePath(); };
        if (NOTE_ST === 'bubble') { // あわ: すきとおった玉をならべる
            const n = 3, rr = Math.min(w / (n * 2), th * 0.75);
            for (let i = 0; i < n; i++) { const cx = x1 + w * (i + 0.5) / n; x.beginPath(); x.arc(cx, y, rr, 0, Math.PI * 2); x.fillStyle = col + '55'; x.fill(); x.strokeStyle = col; x.lineWidth = Math.max(1.5, rr * 0.22); x.stroke();
                x.fillStyle = 'rgba(255,255,255,0.8)'; x.beginPath(); x.arc(cx - rr * 0.35, y - rr * 0.35, rr * 0.22, 0, Math.PI * 2); x.fill(); }
        } else if (NOTE_ST === 'flame') { // ほのお: 上にゆらゆら
            const g = x.createLinearGradient(0, y - r, 0, y + r); g.addColorStop(0, '#fff6b0'); g.addColorStop(0.5, col); g.addColorStop(1, '#b71c00');
            pill(); x.fillStyle = g; x.shadowColor = col; x.shadowBlur = 16; x.fill(); x.shadowBlur = 0;
            const t = performance.now() / 120; x.fillStyle = col;
            for (let i = 0; i < 4; i++) { const fx = x1 + w * (i + 0.5) / 4, fh = th * (0.7 + 0.35 * Math.sin(t + i * 1.7)); x.beginPath(); x.moveTo(fx - th * 0.35, y - r + 1); x.quadraticCurveTo(fx, y - r - fh * 1.2, fx + th * 0.35, y - r + 1); x.fill(); }
        } else { // レトロ: 四角・黒いふち
            const b = Math.max(1, Math.round(th * 0.15));
            x.fillStyle = '#000'; x.fillRect(x1, y - r - b, w, th + b * 2); x.fillStyle = col; x.fillRect(x1 + b, y - r, w - b * 2, th);
            x.fillStyle = 'rgba(255,255,255,0.7)'; x.fillRect(x1 + b, y - r, w - b * 2, b); x.fillStyle = 'rgba(0,0,0,0.35)'; x.fillRect(x1 + b, y + r - b, w - b * 2, b);
        }
    }
    // 🎨 深海のクラゲ（すきとおった傘と足）・花火大会（光の線と星）・オーロラ（氷の結晶）
    function skinNote2(x, x1, x2, y, th, col) {
        const w = x2 - x1, r = th / 2, cx = x1 + w / 2;
        if (NOTE_ST === 'jelly') {
            const g = x.createLinearGradient(0, y - r, 0, y + r); g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, col); g.addColorStop(1, col + '55');
            x.shadowColor = col; x.shadowBlur = 14; x.fillStyle = g;
            x.beginPath(); x.moveTo(x1, y + r * 0.6); x.quadraticCurveTo(x1, y - r * 1.4, cx, y - r * 1.4); x.quadraticCurveTo(x2, y - r * 1.4, x2, y + r * 0.6); x.closePath(); x.fill();
            x.shadowBlur = 0; x.strokeStyle = col + 'aa'; x.lineWidth = Math.max(1, th * 0.12);
            const t = performance.now() / 260;
            for (let i = 1; i < 6; i++) { const tx = x1 + w * i / 6; x.beginPath(); x.moveTo(tx, y + r * 0.6); x.quadraticCurveTo(tx + Math.sin(t + i) * th * 0.4, y + r * 1.4, tx, y + r * 2.2); x.stroke(); }
        } else if (NOTE_ST === 'spark') {
            x.shadowColor = col; x.shadowBlur = 16; x.strokeStyle = col; x.lineWidth = th * 0.7; x.lineCap = 'round';
            x.beginPath(); x.moveTo(x1 + r, y); x.lineTo(x2 - r, y); x.stroke();
            x.shadowBlur = 0; x.strokeStyle = '#fffbe8'; x.lineWidth = Math.max(1.5, th * 0.25); x.beginPath(); x.moveTo(x1 + r, y); x.lineTo(x2 - r, y); x.stroke(); x.lineCap = 'butt';
            const tw = 0.8 + 0.3 * Math.sin(performance.now() / 90 + x1);
            [x1 + r, x2 - r].forEach(sx => { const R = th * 1.1 * tw; x.fillStyle = '#ffffff'; x.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, rr = i % 2 ? R * 0.3 : R; x.lineTo(sx + Math.cos(a) * rr, y + Math.sin(a) * rr); } x.closePath(); x.fill(); });
        } else {
            const g = x.createLinearGradient(x1, y - r, x1, y + r); g.addColorStop(0, '#ffffff'); g.addColorStop(0.5, col); g.addColorStop(1, '#ffffff');
            x.shadowColor = col; x.shadowBlur = 12; x.fillStyle = g;
            x.beginPath(); x.moveTo(x1, y); x.lineTo(x1 + th, y - r); x.lineTo(x2 - th, y - r); x.lineTo(x2, y); x.lineTo(x2 - th, y + r); x.lineTo(x1 + th, y + r); x.closePath(); x.fill();
            x.shadowBlur = 0; x.strokeStyle = 'rgba(255,255,255,0.85)'; x.lineWidth = 1; x.stroke();
            x.beginPath(); x.moveTo(x1 + th, y - r); x.lineTo(cx, y + r); x.lineTo(x2 - th, y - r); x.strokeStyle = 'rgba(255,255,255,0.5)'; x.stroke();
        }
    }
    // 🖼 画像を、すき間なくいっぱいに（はみ出たところは切る）
    function coverImg(x, im, w, h) { const s = Math.max(w / im.naturalWidth, h / im.naturalHeight), iw = im.naturalWidth * s, ih = im.naturalHeight * s; x.drawImage(im, (w - iw) / 2, (h - ih) / 2, iw, ih); }
    RG.skin = d => { LANE_COL.splice(0, 4, ...((d && d.lanes) || BASE_LANE)); BG_COL.splice(0, 2, ...((d && d.bg) || ['#120a2a', '#2b1446'])); NOTE_ST = (d && d.st) || 'def'; BG_IMG = (d && d.img) || null; if (BG_IMG && window.Skins) Skins.image(BG_IMG); };
    // 🎨 スキンの見本（スキンの画面）: 4つのレーンにノーツ
    RG.preview = (c, d) => {
        const x = c.getContext('2d'), W = c.width, H = c.height, lanes = (d && d.lanes) || BASE_LANE, bg = (d && d.bg) || ['#120a2a', '#2b1446'], keep = NOTE_ST;
        const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, bg[0]); g.addColorStop(1, bg[1]); x.fillStyle = g; x.fillRect(0, 0, W, H);
        const bgi = d && d.img && window.Skins && Skins.image(d.img); if (bgi) { coverImg(x, bgi, W, H); x.fillStyle = 'rgba(0,0,0,0.3)'; x.fillRect(0, 0, W, H); }
        const lw = W / 4, laneX = (l, y, f) => (l + f) * lw;
        x.strokeStyle = 'rgba(255,255,255,0.15)'; for (let l = 1; l < 4; l++) { x.beginPath(); x.moveTo(l * lw, 0); x.lineTo(l * lw, H); x.stroke(); }
        NOTE_ST = (d && d.st) || 'def';
        [[0, 0.7], [1, 0.35], [2, 0.8], [3, 0.5]].forEach(([l, k]) => RG.noteBar(x, laneX, l, H * k, lanes[l], H, 0));
        NOTE_ST = keep; x.shadowBlur = 0;
    };
    RG.SONGS = SONGS; RG.DIFFS = DIFFS; RG.makeChart = makeChart; // ✏ クリエイト譜面（rhythm-edit.js）から使う
    window.RhythmGame = RG;
    window.RhythmChart = makeChart;
})();
