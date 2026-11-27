// =====================================================================
// 🎵 いなむーリズム（音楽のない音ゲー）
//   4つのレーン（D F J K / スマホはレーンをタップ）。上から来るノーツを、判定ラインでタイミングよく押す
//   ノーツ: タップ／長押し（終わりまで押し続ける）／フリック（スマホは上にはらう。キーボードはスペースを押しながら）
//   判定: PERFECT ±45ms・GREAT ±90ms・GOOD ±130ms・それより外は MISS。スコアは100万点満点
//   音楽のかわりに、拍の音と叩いた音でリズムをとる。譜面は曲ごと・難しさごとに決まった形（ランダム譜面もある）
// =====================================================================
(function () {
    'use strict';
    const LANES = 4, KEYS = ['d', 'f', 'j', 'k'];
    const WIN = { perfect: 0.045, great: 0.09, good: 0.13, miss: 0.16 };
    const LANE_COL = ['#ff7eb6', '#7ec8ff', '#7effc2', '#ffd27e'];
    const SONGS = [
        { id: 'march', name: '田植えマーチ', bpm: 112, len: 64, seed: 11 },
        { id: 'cola', name: 'コーラのあわ', bpm: 140, len: 70, seed: 23 },
        { id: 'secret', name: 'シークレット・ラッシュ', bpm: 172, len: 76, seed: 37 }
    ];
    const DIFFS = [{ id: 'easy', name: 'EASY', col: '#7ed957' }, { id: 'normal', name: 'NORMAL', col: '#5ab8ff' }, { id: 'hard', name: 'HARD', col: '#ffb13b' }, { id: 'expert', name: 'EXPERT', col: '#ff4f6d' }];
    const snd = (k, o) => { try { if (window.SoundManager) SoundManager.sfx('rh', k, o || { gap: 0 }); } catch (e) {} };
    function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

    // 譜面をつくる（同じ曲・同じ難しさなら毎回同じ）
    function makeChart(song, diff, seed) {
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
            try { const s = JSON.parse(localStorage.getItem('inamu_rhythm_set') || '{}'); if (s.speed) this.speed = s.speed; if (typeof s.offset === 'number') this.offset = s.offset; } catch (e) {}
            const root = document.createElement('div');
            root.id = 'rh-root'; root.className = 'mg-root'; root.hidden = true;
            root.innerHTML = `
                <div id="rh-setup" class="bg-panel">
                    <h2>🎵 いなむーリズム</h2>
                    <div class="bg-rule">上から来るノーツが、下の線に重なった瞬間に押す。<b>キーボード</b>: D F J K（フリックはスペースを押しながら）。<b>スマホ</b>: レーンをタップ、長押しは指をはなさない、フリックは上にはらう。音楽はなく、拍の音でリズムをとります。</div>
                    <div class="bg-row"><span class="bg-label">曲</span><div class="bg-choice" id="rh-songs"></div></div>
                    <div class="bg-row"><span class="bg-label">難しさ</span><div class="bg-choice" id="rh-diffs"></div></div>
                    <div class="bg-note" id="rh-best"></div>
                    <div class="bg-row"><span class="bg-label">ノーツの速さ</span><div class="bg-choice"><button id="rh-spd-down">－</button><b id="rh-spd"></b><button id="rh-spd-up">＋</button></div></div>
                    <div class="bg-row"><span class="bg-label">タイミング調整</span><div class="bg-choice"><button id="rh-off-down">早く</button><b id="rh-off"></b><button id="rh-off-up">遅く</button></div></div>
                    <button id="rh-btn-start" class="bg-big">▶ スタート</button>
                    <button id="rh-btn-close" class="bg-back">← ホームにもどる</button>
                </div>
                <div id="rh-game" hidden>
                    <div class="mg-top"><div class="mg-title" id="rh-title"></div><div class="bg-top-btns"><button id="rh-btn-exit">やめる</button></div></div>
                    <canvas id="rh-canvas"></canvas>
                </div>
                <div id="rh-dialog" class="mg-dialog" hidden><div class="bg-panel" id="rh-dialog-body"></div></div>`;
            document.body.appendChild(root);
            const $ = id => root.querySelector('#' + id);
            this.el = { root, setup: $('rh-setup'), game: $('rh-game'), canvas: $('rh-canvas'), title: $('rh-title'), songs: $('rh-songs'), diffs: $('rh-diffs'), best: $('rh-best'), dialog: $('rh-dialog'), dialogBody: $('rh-dialog-body') };
            SONGS.concat([{ id: 'random', name: '🎲 ランダム譜面' }]).forEach((s, i) => { const b = document.createElement('button'); b.textContent = s.name; b.dataset.i = i; this.el.songs.appendChild(b); });
            DIFFS.forEach((d, i) => { const b = document.createElement('button'); b.textContent = d.name; b.dataset.i = i; b.style.color = d.col; this.el.diffs.appendChild(b); });
            this.el.songs.onclick = e => { const b = e.target.closest('button'); if (b) { this.songIdx = +b.dataset.i; this.renderSetup(); } };
            this.el.diffs.onclick = e => { const b = e.target.closest('button'); if (b) { this.diff = +b.dataset.i; this.renderSetup(); } };
            $('rh-spd-down').onclick = () => { this.speed = Math.max(1, this.speed - 1); this.saveSet(); };
            $('rh-spd-up').onclick = () => { this.speed = Math.min(12, this.speed + 1); this.saveSet(); };
            $('rh-off-down').onclick = () => { this.offset = Math.round((this.offset - 0.01) * 100) / 100; this.saveSet(); };
            $('rh-off-up').onclick = () => { this.offset = Math.round((this.offset + 0.01) * 100) / 100; this.saveSet(); };
            $('rh-btn-start').onclick = () => this.start();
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
        saveSet() { try { localStorage.setItem('inamu_rhythm_set', JSON.stringify({ speed: this.speed, offset: this.offset })); } catch (e) {} this.renderSetup(); },
        bests() { try { return JSON.parse(localStorage.getItem('inamu_rhythm_best') || '{}'); } catch (e) { return {}; } },
        open() {
            if (!this.el.root) this.init();
            if (window.closeOtherGames) closeOtherGames(this);
            this.el.root.hidden = false;
            this.toSetup();
        },
        close() { this.stop(); if (this.el.root) this.el.root.hidden = true; },
        stop() { cancelAnimationFrame(this.raf); this.raf = 0; this.play = null; },
        toSetup() { this.stop(); this.el.game.hidden = true; this.el.setup.hidden = false; this.el.dialog.hidden = true; this.renderSetup(); },
        renderSetup() {
            const r = this.el.root;
            this.el.songs.querySelectorAll('button').forEach(b => b.classList.toggle('on', +b.dataset.i === this.songIdx));
            this.el.diffs.querySelectorAll('button').forEach(b => b.classList.toggle('on', +b.dataset.i === this.diff));
            r.querySelector('#rh-spd').textContent = String(this.speed);
            r.querySelector('#rh-off').textContent = `${this.offset >= 0 ? '+' : ''}${Math.round(this.offset * 1000)}ms`;
            const song = SONGS[this.songIdx];
            const b = song && this.bests()[song.id + ':' + this.diff];
            this.el.best.textContent = !song ? '毎回ちがう譜面（記録は残りません）' : b ? `自己ベスト: ${b.score.toLocaleString()}（${b.rank}）${b.fc ? ' FULL COMBO' : ''}${b.ap ? ' ALL PERFECT' : ''}` : 'まだ記録がありません';
        },
        layout() {
            const c = this.el.canvas;
            const w = Math.min(window.innerWidth - 16, 760), h = Math.max(360, window.innerHeight - 80);
            const dpr = Math.min(2, window.devicePixelRatio || 1);
            c.style.width = w + 'px'; c.style.height = h + 'px';
            c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
            this.dpr = dpr; this.W = w; this.H = h;
        },

        start() {
            const random = this.songIdx >= SONGS.length;
            const song = random ? { id: 'random', name: 'ランダム譜面', bpm: 100 + Math.floor(Math.random() * 80), len: 60, seed: Math.floor(Math.random() * 1e6) } : SONGS[this.songIdx];
            const chart = makeChart(song, this.diff, song.seed);
            const total = chart.notes.reduce((s, n) => s + (n.type === 'hold' ? 2 : 1), 0);
            this.play = { song, chart, total, notes: chart.notes.map(n => ({ ...n, done: false, holding: false })), judge: { perfect: 0, great: 0, good: 0, miss: 0 }, points: 0, combo: 0, maxCombo: 0, last: null, fx: [], t0: 0, nextBeat: 0, lanesDown: new Array(LANES).fill(false), flickMod: false, ended: false };
            this.el.setup.hidden = true; this.el.game.hidden = false; this.el.dialog.hidden = true;
            this.el.title.textContent = `🎵 ${song.name}（${DIFFS[this.diff].name}）BPM ${song.bpm}`;
            this.layout();
            try { if (window.SoundManager) { SoundManager.init(); if (SoundManager.ctx) SoundManager.ctx.resume(); } } catch (e) {}
            this.play.t0 = performance.now() / 1000 + 1.0; // 1秒後に0秒
            this.play.nextBeat = 0;
            const loop = () => { this.raf = requestAnimationFrame(loop); this.update(); this.draw(); };
            cancelAnimationFrame(this.raf);
            this.raf = requestAnimationFrame(loop);
        },
        now() { return performance.now() / 1000 - this.play.t0 - this.offset; },

        // ---------------- 判定 ----------------
        grade(dt) { const a = Math.abs(dt); return a <= WIN.perfect ? 'perfect' : a <= WIN.great ? 'great' : a <= WIN.good ? 'good' : null; },
        mark(g, lane) {
            const P = this.play;
            P.judge[g]++;
            if (g === 'miss') { P.combo = 0; snd('miss', { gap: 60 }); }
            else { P.combo++; P.maxCombo = Math.max(P.maxCombo, P.combo); P.points += { perfect: 1, great: 0.7, good: 0.4 }[g]; }
            P.last = { g, at: performance.now() };
            if (g !== 'miss') P.fx.push({ lane, at: performance.now(), g });
        },
        hit(lane, flick) {
            const P = this.play; if (!P || P.ended) return;
            const t = this.now();
            const cand = P.notes.find(n => !n.done && !n.holding && n.lane === lane && Math.abs(n.t - t) <= WIN.miss);
            if (!cand) { snd('tick', { gap: 30 }); return; }
            if (cand.type === 'flick' && !flick) { cand.pending = t; return; } // フリック: はらうのを待つ
            const g = this.grade(cand.t - t) || 'miss';
            if (cand.type === 'hold') { cand.holding = true; cand.headGrade = g; this.mark(g, lane); }
            else { cand.done = true; this.mark(g, lane); }
            snd(cand.type === 'flick' ? 'flick' : g === 'perfect' ? 'perfect' : g === 'great' ? 'great' : 'good', { gap: 0 });
        },
        flick(lane) {
            const P = this.play; if (!P) return;
            const t = this.now();
            const cand = P.notes.find(n => !n.done && n.type === 'flick' && n.lane === lane && Math.abs(n.t - t) <= WIN.miss);
            if (!cand) return;
            cand.done = true;
            const g = this.grade(cand.t - t) || 'good';
            this.mark(g, lane); snd('flick', { gap: 0 });
        },
        release(lane) {
            const P = this.play; if (!P) return;
            const t = this.now();
            for (const n of P.notes) if (n.holding && n.lane === lane && !n.done) {
                n.done = true; n.holding = false;
                const g = t >= n.end - WIN.good ? (t >= n.end - WIN.great ? 'perfect' : 'great') : 'miss';
                this.mark(g, lane);
            }
        },
        key(e, down) {
            if (!this.play || !this.isOpen() || this.el.game.hidden) return;
            if (e.key === ' ') { e.preventDefault(); this.play.flickMod = down; return; }
            const lane = KEYS.indexOf(e.key.toLowerCase());
            if (lane < 0) return;
            e.preventDefault();
            if (down) { if (e.repeat) return; this.play.lanesDown[lane] = true; this.hit(lane, this.play.flickMod); }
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
            this.play.lanesDown[lane] = true;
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
                if (P.nextBeat >= 0 && P.nextBeat * P.chart.beat < P.chart.len - 1.5) snd(P.nextBeat % 4 === 0 ? 'down' : 'tick', { gap: 0 });
                P.nextBeat++;
            }
            for (const n of P.notes) {
                if (n.done) continue;
                if (n.holding) { if (t >= n.end) { n.done = true; n.holding = false; this.mark('perfect', n.lane); } continue; }
                // フリックを押したまま、はらわずに時間が過ぎた
                if (n.type === 'flick' && n.pending !== undefined && t - n.t > WIN.good) { n.done = true; this.mark('good', n.lane); continue; }
                if (t - n.t > WIN.miss) { n.done = true; this.mark('miss', n.lane); if (n.type === 'hold') this.mark('miss', n.lane); }
            }
            if (t > P.chart.len) this.finish();
        },
        finish() {
            const P = this.play; P.ended = true;
            const score = Math.round(1000000 * P.points / Math.max(1, P.total));
            const rank = score >= 950000 ? 'S' : score >= 900000 ? 'A' : score >= 800000 ? 'B' : score >= 700000 ? 'C' : 'D';
            const fc = P.judge.miss === 0, ap = fc && P.judge.great === 0 && P.judge.good === 0;
            let nb = false;
            if (P.song.id !== 'random') {
                const b = this.bests(), k = P.song.id + ':' + this.diff;
                if (!b[k] || score > b[k].score) { b[k] = { score, rank, fc, ap }; nb = true; try { localStorage.setItem('inamu_rhythm_best', JSON.stringify(b)); } catch (e) {} }
            }
            try { if (window.SoundManager) SoundManager.sfx('ui', rank === 'S' || rank === 'A' ? 'win' : 'achieve', { gap: 0 }); } catch (e) {}
            const body = this.el.dialogBody; body.innerHTML = '';
            const h = document.createElement('h3'); h.textContent = `${P.song.name}（${DIFFS[this.diff].name}）`;
            const big = document.createElement('div'); big.className = 'rh-res-score'; big.textContent = `${score.toLocaleString()}　${rank}`;
            const tag = document.createElement('div'); tag.className = 'rh-res-tag'; tag.textContent = (ap ? 'ALL PERFECT！' : fc ? 'FULL COMBO！' : '') + (nb ? '　自己ベスト更新！' : '');
            const tb = document.createElement('div'); tb.className = 'mj-deltas';
            [['PERFECT', P.judge.perfect], ['GREAT', P.judge.great], ['GOOD', P.judge.good], ['MISS', P.judge.miss], ['最大コンボ', P.maxCombo]].forEach(([a, b]) => { const r = document.createElement('div'); const x = document.createElement('span'); x.textContent = a; const y = document.createElement('b'); y.textContent = b; r.append(x, y); tb.appendChild(r); });
            const row = document.createElement('div'); row.className = 'bg-choice';
            const again = document.createElement('button'); again.textContent = 'もう一度'; again.onclick = () => this.start();
            const back = document.createElement('button'); back.textContent = '曲をえらぶ'; back.onclick = () => this.toSetup();
            row.append(again, back);
            body.append(h, big, tag, tb, row);
            this.el.dialog.hidden = false;
        },

        // ---------------- 描く（ななめのレーン） ----------------
        draw() {
            const P = this.play; if (!P) return;
            const c = this.el.canvas, x = c.getContext('2d'), d = this.dpr, w = this.W, h = this.H;
            x.setTransform(d, 0, 0, d, 0, 0);
            const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#120a2a'); g.addColorStop(1, '#2b1446');
            x.fillStyle = g; x.fillRect(0, 0, w, h);
            const judgeY = h * 0.84, topY = h * 0.04;
            const botW = w * 0.92, topW = w * 0.22;
            const laneX = (lane, y, frac) => { const k = (y - topY) / (judgeY - topY); const width = topW + (botW - topW) * k; return w / 2 - width / 2 + width * (lane + frac) / LANES; };
            // レーン
            for (let l = 0; l < LANES; l++) {
                x.beginPath(); x.moveTo(laneX(l, topY, 0), topY); x.lineTo(laneX(l, topY, 1), topY); x.lineTo(laneX(l, h, 1), h); x.lineTo(laneX(l, h, 0), h); x.closePath();
                x.fillStyle = P.lanesDown[l] ? 'rgba(255,255,255,0.12)' : (l % 2 ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.06)'); x.fill();
                x.strokeStyle = 'rgba(255,255,255,0.12)'; x.lineWidth = 1; x.stroke();
            }
            // 判定ライン
            x.strokeStyle = '#fff'; x.lineWidth = 3; x.shadowColor = '#c08bff'; x.shadowBlur = 12;
            x.beginPath(); x.moveTo(laneX(0, judgeY, 0), judgeY); x.lineTo(laneX(LANES - 1, judgeY, 1), judgeY); x.stroke(); x.shadowBlur = 0;
            const t = this.now();
            const span = 2.6 / (this.speed * 0.35 + 0.3); // 画面に見える秒数
            const yOf = tt => { const f = 1 - (tt - t) / span; return topY + (judgeY - topY) * Math.pow(Math.max(0, f), 1.6); };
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
                    x.fillStyle = 'rgba(126,255,194,0.35)';
                    x.beginPath(); x.moveTo(laneX(n.lane, y2, 0.2), y2); x.lineTo(laneX(n.lane, y2, 0.8), y2); x.lineTo(laneX(n.lane, y1, 0.8), y1); x.lineTo(laneX(n.lane, y1, 0.2), y1); x.closePath(); x.fill();
                    if (!n.holding) this.noteBar(x, laneX, n.lane, y1, '#7effc2', judgeY, topY);
                    if (n.end <= t + span) this.noteBar(x, laneX, n.lane, y2, '#b9ffe0', judgeY, topY);
                    continue;
                }
                const y = yOf(n.t);
                if (y < topY || y > h) continue;
                this.noteBar(x, laneX, n.lane, y, n.type === 'flick' ? '#ff6bd6' : LANE_COL[n.lane], judgeY, topY);
                if (n.type === 'flick') { const cx = laneX(n.lane, y, 0.5), s = 6 + 10 * (y - topY) / (judgeY - topY); x.fillStyle = '#fff'; x.beginPath(); x.moveTo(cx, y - s * 1.6); x.lineTo(cx - s, y - s * 0.4); x.lineTo(cx + s, y - s * 0.4); x.closePath(); x.fill(); }
            }
            // 叩いたときの光
            const now = performance.now();
            P.fx = P.fx.filter(f => now - f.at < 300);
            for (const f of P.fx) {
                const k = (now - f.at) / 300, cx = laneX(f.lane, judgeY, 0.5), rad = 20 + 50 * k;
                x.strokeStyle = f.g === 'perfect' ? `rgba(255,230,120,${1 - k})` : `rgba(150,210,255,${1 - k})`; x.lineWidth = 4;
                x.beginPath(); x.ellipse(cx, judgeY, rad, rad * 0.35, 0, 0, Math.PI * 2); x.stroke();
            }
            // キーの文字
            x.font = 'bold 14px sans-serif'; x.textAlign = 'center'; x.fillStyle = 'rgba(255,255,255,0.45)';
            for (let l = 0; l < LANES; l++) x.fillText(KEYS[l].toUpperCase(), laneX(l, h - 10, 0.5), h - 10);
            // コンボ・判定・スコア
            const score = Math.round(1000000 * P.points / Math.max(1, P.total));
            x.textAlign = 'right'; x.font = 'bold 20px sans-serif'; x.fillStyle = '#fff'; x.fillText(score.toLocaleString().padStart(9, ' '), w - 12, 30);
            if (P.combo >= 3) { x.textAlign = 'center'; x.font = `bold ${Math.round(h * 0.09)}px sans-serif`; x.fillStyle = 'rgba(255,255,255,0.85)'; x.fillText(String(P.combo), w / 2, h * 0.36); x.font = 'bold 14px sans-serif'; x.fillText('COMBO', w / 2, h * 0.36 + 20); }
            if (P.last && now - P.last.at < 500) {
                const col = { perfect: '#ffe36e', great: '#ff8ae2', good: '#7ec8ff', miss: '#9aa' }[P.last.g];
                x.textAlign = 'center'; x.font = `bold ${Math.round(h * 0.055)}px sans-serif`; x.fillStyle = col;
                x.globalAlpha = 1 - (now - P.last.at) / 500; x.fillText(P.last.g.toUpperCase(), w / 2, h * 0.55); x.globalAlpha = 1;
            }
            if (t < 0) { x.textAlign = 'center'; x.font = 'bold 28px sans-serif'; x.fillStyle = '#fff'; x.fillText('READY', w / 2, h * 0.5); }
            // 進み具合
            x.fillStyle = 'rgba(255,255,255,0.15)'; x.fillRect(0, 0, w, 4); x.fillStyle = '#c08bff'; x.fillRect(0, 0, w * Math.max(0, Math.min(1, t / P.chart.len)), 4);
        },
        noteBar(x, laneX, lane, y, col, judgeY, topY) {
            const k = (y - topY) / (judgeY - topY), th = 6 + 12 * k;
            const x1 = laneX(lane, y, 0.06), x2 = laneX(lane, y, 0.94);
            x.fillStyle = col; x.shadowColor = col; x.shadowBlur = 10;
            const r = th / 2;
            x.beginPath(); x.moveTo(x1 + r, y - th / 2); x.lineTo(x2 - r, y - th / 2); x.arc(x2 - r, y, r, -Math.PI / 2, Math.PI / 2); x.lineTo(x1 + r, y + th / 2); x.arc(x1 + r, y, r, Math.PI / 2, -Math.PI / 2); x.fill();
            x.shadowBlur = 0; x.fillStyle = 'rgba(255,255,255,0.7)'; x.fillRect(x1 + r, y - th * 0.15, x2 - x1 - 2 * r, Math.max(1, th * 0.18));
        }
    };
    window.RhythmGame = RG;
    window.RhythmChart = makeChart;
})();
