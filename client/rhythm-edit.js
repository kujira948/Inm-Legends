// =====================================================================
// ✏ クリエイト譜面（2026-12-01）: リズムの譜面を自分でつくって、遊べる
//   曲をえらぶ → 線の上をクリック（タップ）して置く。長押しは、押したまま上へのばす。フリック・消すもある
//   ▶ 試し聴き（曲といっしょに見る・その場所から）・🎲 自動でつくる（曲の譜面をもとに）・▶ 遊ぶ（RhythmGame.start({ custom })）
//   保存: この端末（inamu_rhythm_custom・30こまで）。📋 共有コード（文字にして、チャットなどで渡せる）・📥 コードから読みこむ
//   クリエイト譜面のスコアは、自己ベスト・実績・あそびのごほうびには入らない（rhythm.js・meta.js）
// =====================================================================
(function () {
    'use strict';
    const KEY = 'inamu_rhythm_custom', MAX = 30;
    const GRIDS = [[1, '4分'], [2, '8分'], [3, '3連'], [4, '16分']];
    const TOOLS = [['tap', '● タップ'], ['hold', '▮ 長押し'], ['flick', '⇡ フリック'], ['erase', '✕ 消す']];
    const LC = ['#ff7eb6', '#7ec8ff', '#7effc2', '#ffd27e', '#c79bff', '#ffa07a'];
    const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
    const RG = () => window.RhythmGame;
    const songOf = id => (RG().SONGS || []).find(s => s.id === id) || RG().SONGS[0];
    const defOf = id => window.Music && Music.SONGS[id];
    const lenOf = id => { try { return Music.compose(defOf(id)).len; } catch (e) { return 70; } };

    const RE = {
        el: {}, chart: null, view: 0, span: 4, grid: 2, tool: 'tap', play: null, drag: null, hover: null, undo: [],
        list() { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { return []; } },
        saveList(l) { try { localStorage.setItem(KEY, JSON.stringify(l.slice(0, MAX))); return true; } catch (e) { return false; } },
        fresh(songId) { return { id: 'c' + Date.now().toString(36), name: 'わたしの譜面', song: songId || RG().SONGS[0].id, lanes: 4, notes: [] }; },
        init() {
            const root = mk('div', 'mg-root'); root.id = 'rhe-root'; root.hidden = true;
            root.innerHTML = `
                <div class="rhe-top">
                    <b class="rhe-title">✏ クリエイト譜面</b>
                    <input id="rhe-name" maxlength="20" placeholder="譜面の名前">
                    <select id="rhe-song"></select>
                    <select id="rhe-lanes"><option value="4">4レーン</option><option value="6">6レーン</option></select>
                    <span class="rhe-count" id="rhe-count"></span>
                    <button id="rhe-close" class="rhe-x" title="もどる">🚪</button>
                </div>
                <div class="rhe-bar">
                    <div class="bg-choice" id="rhe-tools"></div>
                    <div class="bg-choice" id="rhe-grid"></div>
                    <div class="bg-choice"><button id="rhe-zin" title="大きく">＋</button><button id="rhe-zout" title="小さく">－</button></div>
                </div>
                <div class="rhe-bar">
                    <button id="rhe-play" class="rhe-main">▶ 試し聴き</button>
                    <button id="rhe-try" class="rhe-main rhe-go">🎮 遊ぶ</button>
                    <button id="rhe-save">💾 保存</button>
                    <button id="rhe-load">📂 開く</button>
                    <button id="rhe-auto">🎲 自動でつくる</button>
                    <button id="rhe-undo" title="Ctrl+Z">↶ もどす</button>
                    <button id="rhe-clear">🧹 全部消す</button>
                    <button id="rhe-share">📋 共有コード</button>
                    <button id="rhe-import">📥 コードから</button>
                </div>
                <div class="rhe-help">線の上をクリックで置く・同じところをもう一度で消す（右クリックでも消す）。長押しは押したまま上へ。ホイール・左のものさしをドラッグで動かす。スペースで試し聴き</div>
                <div class="rhe-wrap"><canvas id="rhe-cv"></canvas></div>
                <div class="rhe-pop" id="rhe-pop" hidden></div>`;
            document.body.appendChild(root);
            const $ = id => root.querySelector('#' + id);
            this.el = { root, cv: $('rhe-cv'), name: $('rhe-name'), song: $('rhe-song'), lanes: $('rhe-lanes'), count: $('rhe-count'), tools: $('rhe-tools'), grid: $('rhe-grid'), pop: $('rhe-pop'), play: $('rhe-play') };
            RG().SONGS.forEach(s => { const o = mk('option', '', `${s.name.replace(/^[^\p{L}\p{N}]+/u, '')}（BPM ${s.bpm}）`); o.value = s.id; this.el.song.appendChild(o); });
            TOOLS.forEach(([k, l]) => { const b = mk('button', '', l); b.dataset.k = k; b.onclick = () => { this.tool = k; this.renderBar(); }; this.el.tools.appendChild(b); });
            GRIDS.forEach(([g, l]) => { const b = mk('button', '', l); b.dataset.g = g; b.onclick = () => { this.grid = g; this.renderBar(); }; this.el.grid.appendChild(b); });
            this.el.name.oninput = () => { this.chart.name = this.el.name.value.trim() || 'わたしの譜面'; };
            this.el.song.onchange = () => { if (this.chart.notes.length && !confirm('曲を変えると、置いたノーツの時間がずれます。変えますか？')) { this.el.song.value = this.chart.song; return; } this.stopPlay(); this.chart.song = this.el.song.value; this.view = 0; this.draw(); };
            this.el.lanes.onchange = () => { const n = +this.el.lanes.value; if (n < this.chart.lanes && this.chart.notes.some(x => x.lane >= n) && !confirm('はみ出すレーンのノーツは消えます。いいですか？')) { this.el.lanes.value = this.chart.lanes; return; } this.push(); this.chart.lanes = n; this.chart.notes = this.chart.notes.filter(x => x.lane < n); this.draw(); };
            $('rhe-close').onclick = () => this.close();
            $('rhe-zin').onclick = () => { this.span = Math.max(1.5, this.span / 1.3); this.draw(); };
            $('rhe-zout').onclick = () => { this.span = Math.min(12, this.span * 1.3); this.draw(); };
            this.el.play.onclick = () => this.play ? this.stopPlay() : this.startPlay();
            $('rhe-try').onclick = () => this.tryPlay();
            $('rhe-save').onclick = () => this.save();
            $('rhe-load').onclick = () => this.showLoad();
            $('rhe-auto').onclick = () => this.showAuto();
            $('rhe-undo').onclick = () => this.doUndo();
            $('rhe-clear').onclick = () => { if (this.chart.notes.length && confirm('ノーツを全部消しますか？')) { this.push(); this.chart.notes = []; this.draw(); } };
            $('rhe-share').onclick = () => this.share();
            $('rhe-import').onclick = () => this.importCode();
            const cv = this.el.cv;
            cv.addEventListener('pointerdown', e => this.pDown(e));
            cv.addEventListener('pointermove', e => this.pMove(e));
            cv.addEventListener('pointerup', e => this.pUp(e));
            cv.addEventListener('pointerleave', () => { this.hover = null; this.draw(); });
            cv.addEventListener('contextmenu', e => e.preventDefault());
            cv.addEventListener('wheel', e => { e.preventDefault(); this.scroll(-e.deltaY * 0.004 * this.span); }, { passive: false });
            window.addEventListener('keydown', e => {
                if (!this.isOpen() || /INPUT|SELECT|TEXTAREA/.test((document.activeElement || {}).tagName || '')) return;
                if (e.key === ' ') { e.preventDefault(); this.el.play.click(); }
                else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); this.doUndo(); }
                else if (e.key === 'ArrowUp') { e.preventDefault(); this.scroll(this.beat()); }
                else if (e.key === 'ArrowDown') { e.preventDefault(); this.scroll(-this.beat()); }
            });
            window.addEventListener('resize', () => { if (this.isOpen()) this.layout(); });
        },
        isOpen() { return !!(this.el.root && !this.el.root.hidden); },
        open(chart) {
            if (!this.el.root) this.init();
            if (chart) this.chart = chart; else if (!this.chart) this.chart = this.fresh();
            if (RG().el && RG().el.root) { RG().stop(); RG().el.root.hidden = true; }
            this.el.root.hidden = false;
            this.renderBar(); this.layout();
            try { if (window.SoundManager) { SoundManager.init(); SoundManager.resume(); } } catch (e) {}
        },
        close() { this.stopPlay(); if (this.el.root) this.el.root.hidden = true; if (RG()) RG().open(); },
        beat() { return 60 / songOf(this.chart.song).bpm; },
        len() { return lenOf(this.chart.song); },
        renderBar() {
            this.el.name.value = this.chart.name; this.el.song.value = this.chart.song; this.el.lanes.value = String(this.chart.lanes);
            this.el.tools.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.k === this.tool));
            this.el.grid.querySelectorAll('button').forEach(b => b.classList.toggle('on', +b.dataset.g === this.grid));
            this.draw();
        },
        layout() {
            const cv = this.el.cv, wrap = cv.parentElement, r = wrap.getBoundingClientRect();
            const w = Math.max(240, Math.floor(r.width)), h = Math.max(220, Math.floor(window.innerHeight - r.top - 12));
            const d = window.Gfx ? Gfx.dpr(2) : Math.min(2, window.devicePixelRatio || 1);
            cv.style.width = w + 'px'; cv.style.height = h + 'px'; cv.width = w * d; cv.height = h * d; this.dpr = d; this.W = w; this.H = h;
            this.draw();
        },
        // ---- 座標 ----
        geo() {
            const L = this.chart.lanes, left = 54, laneW = Math.min(90, (this.W - left - 10) / L), x0 = left + Math.max(0, (this.W - left - laneW * L) / 2);
            const base = this.H - 28, pps = (this.H - 40) / this.span;
            return { L, x0, laneW, base, pps, left, yOf: t => base - (t - this.view) * pps, tOf: y => this.view + (base - y) / pps };
        },
        snap(t) { const s = this.beat() / this.grid; return Math.max(0, Math.round(t / s) * s); },
        at(e) { const r = this.el.cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, G = this.geo(); return { x, y, lane: Math.floor((x - G.x0) / G.laneW), t: this.snap(G.tOf(y)), G }; },
        scroll(dt) { this.view = Math.max(0, Math.min(this.len(), this.view + dt)); this.draw(); },
        noteAt(lane, t) { const tol = this.beat() / this.grid / 2 + 1e-4; return this.chart.notes.find(n => n.lane === lane && ((n.type === 'hold' && t >= n.t - tol && t <= n.end + tol) || Math.abs(n.t - t) < tol)); },
        push() { this.undo.push(JSON.stringify(this.chart.notes)); if (this.undo.length > 60) this.undo.shift(); },
        doUndo() { const s = this.undo.pop(); if (s) { this.chart.notes = JSON.parse(s); this.draw(); } },
        addNote(n) {
            const end = n.end || n.t;
            this.chart.notes = this.chart.notes.filter(o => o.lane !== n.lane || (o.end || o.t) < n.t - 1e-4 || o.t > end + 1e-4); // 重なるノーツは消す
            this.chart.notes.push(n); this.chart.notes.sort((a, b) => a.t - b.t || a.lane - b.lane);
        },
        // ---- 操作 ----
        pDown(e) {
            const p = this.at(e);
            if (p.x < p.G.left - 4) { this.drag = { scroll: true, y: p.y, v: this.view }; this.el.cv.setPointerCapture(e.pointerId); return; } // ものさしでスクロール
            if (p.lane < 0 || p.lane >= this.chart.lanes || p.t > this.len()) return;
            const hit = this.noteAt(p.lane, p.t);
            if (e.button === 2 || this.tool === 'erase') { if (hit) { this.push(); this.chart.notes = this.chart.notes.filter(n => n !== hit); this.draw(); } return; }
            if (hit && (this.tool !== 'hold' || hit.type !== 'hold')) { this.push(); this.chart.notes = this.chart.notes.filter(n => n !== hit); this.draw(); return; }
            if (this.tool === 'hold') { this.drag = { lane: p.lane, t: p.t, end: p.t }; this.el.cv.setPointerCapture(e.pointerId); this.draw(); return; }
            this.push(); this.addNote({ t: p.t, lane: p.lane, type: this.tool }); this.tickSound(p.lane); this.draw();
        },
        pMove(e) {
            const p = this.at(e);
            if (this.drag && this.drag.scroll) { this.view = Math.max(0, Math.min(this.len(), this.drag.v + (p.y - this.drag.y) / p.G.pps)); this.draw(); return; }
            if (this.drag) { this.drag.end = Math.max(this.drag.t, p.t); this.draw(); return; }
            this.hover = p.lane >= 0 && p.lane < this.chart.lanes && p.x >= p.G.left ? { lane: p.lane, t: p.t } : null; this.draw();
        },
        pUp() {
            const d = this.drag; this.drag = null; if (!d || d.scroll) return;
            this.push();
            if (d.end - d.t >= this.beat() / this.grid - 1e-4) this.addNote({ t: d.t, lane: d.lane, type: 'hold', end: d.end }); else this.addNote({ t: d.t, lane: d.lane, type: 'tap' });
            this.tickSound(d.lane); this.draw();
        },
        tickSound(lane) { try { SoundManager.sfx('rh', 'good', { gap: 0, pitch: [1, 1.122, 1.26, 1.335, 1.498, 1.682][lane] || 1 }); } catch (e) {} },
        // ---- 試し聴き（今の場所から・曲といっしょに） ----
        startPlay() {
            const SM = window.SoundManager; if (!SM || !window.Music) return;
            SM.init(); SM.resume(); const ctx = SM.ctx; if (!ctx) return;
            const from = this.view, at = ctx.currentTime + 0.15 - from;
            const m = Music.play(defOf(this.chart.song), { at, vol: 0.7 });
            this.play = { m, at, last: from };
            this.el.play.textContent = '■ 止める';
            const loop = () => {
                if (!this.play) return;
                const t = ctx.currentTime - this.play.at;
                for (const n of this.chart.notes) if (n.t > this.play.last && n.t <= t) this.tickSound(n.lane);
                this.play.last = t;
                this.view = Math.max(0, t - this.span * 0.15);
                if (t > this.len() + 0.5) { this.stopPlay(); return; }
                this.draw(t); this.play.raf = requestAnimationFrame(loop);
            };
            this.play.raf = requestAnimationFrame(loop);
        },
        stopPlay() { if (!this.play) return; cancelAnimationFrame(this.play.raf); try { this.play.m && this.play.m.stop(0.15); } catch (e) {} this.play = null; if (this.el.play) this.el.play.textContent = '▶ 試し聴き'; this.draw(); },
        tryPlay() {
            if (!this.chart.notes.length) { this.toast('ノーツを置いてから遊んでね'); return; }
            this.stopPlay(); this.el.root.hidden = true;
            RG().open(); RG().start({ custom: JSON.parse(JSON.stringify(this.chart)) });
        },
        // ---- 保存・開く・自動・共有 ----
        save() {
            const l = this.list().filter(c => c.id !== this.chart.id);
            l.unshift(JSON.parse(JSON.stringify(this.chart)));
            if (l.length > MAX) { this.toast(`保存できるのは ${MAX}こまでです。古いものを消してね`); return; }
            this.toast(this.saveList(l) ? `💾 「${this.chart.name}」を保存しました` : '保存できませんでした');
        },
        popup(title, node) { const p = this.el.pop; p.innerHTML = ''; const h = mk('div', 'rhe-pop-h'); h.append(mk('b', '', title)); const x = mk('button', '', '✕'); x.onclick = () => { p.hidden = true; }; h.appendChild(x); p.append(h, node); p.hidden = false; },
        showLoad() {
            const box = mk('div', 'rhe-list'), l = this.list();
            const nw = mk('button', 'rhe-new', '＋ 新しい譜面'); nw.onclick = () => { this.stopPlay(); this.chart = this.fresh(this.chart.song); this.undo = []; this.view = 0; this.el.pop.hidden = true; this.renderBar(); }; box.appendChild(nw);
            if (!l.length) box.appendChild(mk('div', 'rhe-empty', 'まだ保存した譜面はありません'));
            l.forEach(c => {
                const r = mk('div', 'rhe-item');
                r.append(mk('b', '', c.name), mk('span', '', `${songOf(c.song).name}・${c.lanes}レーン・${c.notes.length}ノーツ`));
                const op = mk('button', '', '開く'); op.onclick = () => { this.stopPlay(); this.chart = c; this.undo = []; this.view = 0; this.el.pop.hidden = true; this.renderBar(); };
                const pl = mk('button', '', '🎮'); pl.title = '遊ぶ'; pl.onclick = () => { this.chart = c; this.el.pop.hidden = true; this.tryPlay(); };
                const del = mk('button', 'rhe-del', '🗑'); del.onclick = () => { if (confirm(`「${c.name}」を消しますか？`)) { this.saveList(this.list().filter(x => x.id !== c.id)); this.showLoad(); } };
                r.append(op, pl, del); box.appendChild(r);
            });
            this.popup('📂 自分の譜面', box);
        },
        showAuto() {
            const box = mk('div', 'rhe-list');
            box.appendChild(mk('div', 'rhe-empty', 'この曲の譜面をもとに、つくりかえられます（いま置いているノーツは入れかわります）'));
            const row = mk('div', 'bg-choice');
            (RG().DIFFS || []).forEach((d, i) => { const b = mk('button', '', d.name); b.style.color = d.col; b.onclick = () => {
                if (this.chart.notes.length && !confirm('いま置いているノーツは入れかわります。いいですか？')) return;
                this.push(); const s = songOf(this.chart.song), c = RG().makeChart(s, i, s.seed);
                this.chart.lanes = i >= 5 ? 6 : 4; this.chart.notes = c.notes.map(n => ({ t: n.t, lane: n.lane, type: n.type, ...(n.type === 'hold' ? { end: n.end } : {}) }));
                this.el.pop.hidden = true; this.renderBar(); }; row.appendChild(b); });
            box.appendChild(row);
            this.popup('🎲 自動でつくる', box);
        },
        code() {
            const c = this.chart, t = { tap: 0, hold: 1, flick: 2 };
            return 'IRC1:' + btoa(unescape(encodeURIComponent(JSON.stringify({ n: c.name, s: c.song, l: c.lanes, x: c.notes.map(n => [Math.round(n.t * 1000), n.lane, t[n.type] || 0].concat(n.type === 'hold' ? [Math.round(n.end * 1000)] : [])) }))));
        },
        decode(code) {
            const m = String(code || '').trim().match(/^IRC1:([A-Za-z0-9+/=]+)$/); if (!m) return null;
            try {
                const o = JSON.parse(decodeURIComponent(escape(atob(m[1]))));
                if (!songOf(o.s) || songOf(o.s).id !== o.s || !Array.isArray(o.x) || o.x.length > 5000) return null;
                const lanes = o.l === 6 ? 6 : 4, T = ['tap', 'hold', 'flick'];
                const notes = o.x.filter(a => Array.isArray(a) && a[1] >= 0 && a[1] < lanes && a[0] >= 0).map(a => ({ t: a[0] / 1000, lane: a[1] | 0, type: T[a[2]] || 'tap', ...(a[2] === 1 && a[3] > a[0] ? { end: a[3] / 1000 } : {}) })).map(n => n.type === 'hold' && !n.end ? { t: n.t, lane: n.lane, type: 'tap' } : n);
                return { id: 'c' + Date.now().toString(36), name: String(o.n || 'もらった譜面').slice(0, 20), song: o.s, lanes, notes };
            } catch (e) { return null; }
        },
        share() {
            const code = this.code(), box = mk('div', 'rhe-list'), ta = mk('textarea', 'rhe-code'); ta.value = code; ta.readOnly = true; ta.rows = 4;
            const cp = mk('button', 'rhe-new', '📋 コピーする'); cp.onclick = async () => { let ok = false; try { await navigator.clipboard.writeText(code); ok = true; } catch (e) { ta.select(); try { ok = document.execCommand('copy'); } catch (er) {} } cp.textContent = ok ? '✅ コピーしました' : 'コピーできませんでした（えらんでコピーしてね）'; };
            box.append(mk('div', 'rhe-empty', 'このコードを渡すと、ほかの人も「📥 コードから」でこの譜面を遊べます'), ta, cp);
            this.popup('📋 共有コード', box);
        },
        importCode() {
            const box = mk('div', 'rhe-list'), ta = mk('textarea', 'rhe-code'); ta.rows = 4; ta.placeholder = 'IRC1: で始まるコードをはりつけ';
            const go = mk('button', 'rhe-new', '📥 読みこむ'); go.onclick = () => { const c = this.decode(ta.value); if (!c) { go.textContent = '⚠ コードが正しくありません'; return; } this.stopPlay(); this.chart = c; this.undo = []; this.view = 0; this.el.pop.hidden = true; this.renderBar(); this.toast(`📥 「${c.name}」を読みこみました（💾 保存すると残ります）`); };
            box.append(ta, go); this.popup('📥 コードから読みこむ', box);
        },
        toast(t) { try { if (window.Progress && Progress.toast) Progress.toast(t); } catch (e) {} },
        // ---- 描く ----
        draw(playT) {
            const cv = this.el.cv; if (!cv || !this.W) return;
            const x = cv.getContext('2d'), G = this.geo(), b = this.beat(), len = this.len();
            x.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
            x.fillStyle = '#0d0a1e'; x.fillRect(0, 0, this.W, this.H);
            // レーン
            for (let l = 0; l < G.L; l++) { x.fillStyle = l % 2 ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.06)'; x.fillRect(G.x0 + l * G.laneW, 0, G.laneW, this.H); }
            x.fillStyle = 'rgba(0,0,0,0.35)'; x.fillRect(0, 0, G.left - 6, this.H);
            // 拍の線（小節は太く・番号）
            const step = b / this.grid, t0 = Math.max(0, Math.floor(G.tOf(this.H) / step) * step);
            x.font = '11px "DotGothic16", sans-serif'; x.textAlign = 'right';
            for (let t = t0; t <= Math.min(len, G.tOf(0)); t += step) {
                const y = G.yOf(t), k = Math.round(t / step), bi = Math.round(t / b), onBeat = k % this.grid === 0, bar = onBeat && bi % 4 === 0;
                x.strokeStyle = bar ? 'rgba(255,255,255,0.55)' : onBeat ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.08)'; x.lineWidth = bar ? 2 : 1;
                x.beginPath(); x.moveTo(G.x0, y); x.lineTo(G.x0 + G.laneW * G.L, y); x.stroke();
                if (bar) { x.fillStyle = '#9fb0d0'; x.fillText(`${bi / 4 + 1}`, G.left - 12, y + 4); }
            }
            const endY = G.yOf(len); if (endY > 0) { x.fillStyle = 'rgba(255,80,100,0.25)'; x.fillRect(G.x0, 0, G.laneW * G.L, endY); }
            // ノーツ
            const bar = (l, t, col, ghost) => { const y = G.yOf(t), x1 = G.x0 + l * G.laneW + 4, w = G.laneW - 8; x.globalAlpha = ghost ? 0.35 : 1; x.fillStyle = col; x.beginPath(); x.roundRect ? x.roundRect(x1, y - 5, w, 10, 5) : x.rect(x1, y - 5, w, 10); x.fill(); x.globalAlpha = 1; };
            const drawN = (n, ghost) => {
                const col = n.type === 'flick' ? '#ff6bd6' : LC[n.lane];
                if (n.type === 'hold') { const y1 = G.yOf(n.t), y2 = G.yOf(n.end); x.globalAlpha = ghost ? 0.25 : 0.55; x.fillStyle = col; x.fillRect(G.x0 + n.lane * G.laneW + G.laneW * 0.25, y2, G.laneW * 0.5, y1 - y2); x.globalAlpha = 1; bar(n.lane, n.end, '#b9ffe0', ghost); }
                bar(n.lane, n.t, col, ghost);
                if (n.type === 'flick') { const y = G.yOf(n.t), cx = G.x0 + (n.lane + 0.5) * G.laneW; x.fillStyle = '#fff'; x.beginPath(); x.moveTo(cx, y - 13); x.lineTo(cx - 6, y - 6); x.lineTo(cx + 6, y - 6); x.fill(); }
            };
            const lo = G.tOf(this.H) - 1, hi = G.tOf(0) + 1;
            for (const n of this.chart.notes) if ((n.end || n.t) >= lo && n.t <= hi) drawN(n);
            if (this.drag && !this.drag.scroll) drawN({ t: this.drag.t, end: Math.max(this.drag.end, this.drag.t + step), lane: this.drag.lane, type: 'hold' }, true);
            else if (this.hover && !this.play) drawN({ t: this.hover.t, lane: this.hover.lane, type: this.tool === 'erase' ? 'tap' : this.tool === 'hold' ? 'tap' : this.tool }, true);
            // 試し聴きの線
            if (playT !== undefined) { const y = G.yOf(playT); x.strokeStyle = '#ffd700'; x.lineWidth = 3; x.beginPath(); x.moveTo(G.x0 - 6, y); x.lineTo(G.x0 + G.laneW * G.L + 6, y); x.stroke(); }
            // 下の線（ここが今の場所）
            x.strokeStyle = 'rgba(192,139,255,0.8)'; x.lineWidth = 2; x.beginPath(); x.moveTo(G.x0, G.base); x.lineTo(G.x0 + G.laneW * G.L, G.base); x.stroke();
            x.textAlign = 'left'; x.fillStyle = '#9fb0d0'; x.font = '11px "DotGothic16", sans-serif';
            const mm = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
            x.fillText(`${mm(this.view)} / ${mm(len)}`, 6, this.H - 8);
            this.el.count.textContent = `${this.chart.notes.length}ノーツ`;
        }
    };
    window.RhythmEdit = RE;
})();
