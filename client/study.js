// =====================================================================
// 📚 勉強（2026-12-07）: 一問一答。入力する問題・いくつも答える問題・選ぶ問題。間違えた問題は「苦手」に残り、苦手だけ解ける
//   もと: https://github.com/y37108279-dot/history-study（作った人の許可をもらって、このサイトの形に作り直した）
//   科目（英語・数学など）→ 単元（江戸時代など）の順に選ぶ。💬 みんなの問題: 投稿・質問・回答（server/study-board.js）
//   問題は study-data.js（STUDY_SETS）、採点は study-core.js。自分で作った問題も足せる（同じ書き方）
//   記録: localStorage 'inamu_study'（アカウントにも送る）。ランキングの点にも入る（時間・正解の数・対戦の勝ち。meta.js の score）
// =====================================================================
(function () {
    'use strict';
    const SAVE = 'inamu_study', OWN_MAX = 5, OWN_Q = 300, OWN_LEN = 30000; // 5科目で15万文字まで（アカウントの記録の上限は51万文字）
    const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
    const snd = (k, o) => { try { if (window.SoundManager) SoundManager.sfx('ui', k, o || {}); } catch (e) {} };
    // 🔊 勉強の音（正解・まちがい・5問続けて正解・終わり）
    const sts = (k, o) => { try { if (window.SoundManager) SoundManager.sfx('st', k, Object.assign({ gap: 0 }, o || {})); } catch (e) {} };
    const { SUBJECTS, norm, make, parse, judge, ansText, altText } = window.StudyCore; // 採点・問題の書き方
    const LOG_MAX = 1000; // 📈 正答率の記録は1000回分まで
    const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const ago = t => { const m = Math.floor((Date.now() - t) / 60000); return m < 1 ? 'たった今' : m < 60 ? `${m}分前` : m < 1440 ? `${Math.floor(m / 60)}時間前` : new Date(t).toLocaleDateString('ja-JP', { month: 'numeric', day: 'numeric' }); };
    const pad2 = n => String(n).padStart(2, '0'), hm = t => { const D = new Date(t); return `${D.getHours()}:${pad2(D.getMinutes())}`; };
    const secT = ms => ms < 60000 ? `${(ms / 1000).toFixed(1)}秒` : `${Math.floor(ms / 60000)}分${Math.round(ms % 60000 / 1000)}秒`; // ⏱ 1問の平均
    const durT = ms => { const m = Math.round(ms / 60000); return m < 1 ? `${Math.round(ms / 1000)}秒` : m < 60 ? `${m}分` : `${Math.floor(m / 60)}時間${m % 60 ? `${m % 60}分` : ''}`; }; // 勉強した時間
    const N_MAX = 999; // 問題数の入力の上
    const sjName = k => { const x = SUBJECTS.find(s => s[0] === k) || SUBJECTS[SUBJECTS.length - 1]; return `${x[1]} ${x[2]}`; };

    const ST = {
        el: {}, run: null, _d: null, _sets: null, tab: 'solve', list: null, th: null, bsj: 'all',
        isOpen() { return !!(this.el.root && !this.el.root.hidden); },
        data() {
            if (this._d) return this._d;
            let d = null; try { d = JSON.parse(localStorage.getItem(SAVE) || 'null'); } catch (e) {}
            if (!d || typeof d !== 'object' || Array.isArray(d)) d = {};
            d = Object.assign({ sj: 'soc', set: 'history', mode: 'all', n: 10, scope: 'set', rec: {}, own: [], last: 0, log: [] }, d); delete d.order; // 2026-12-10 順番はいつもばらばら
            if (!(d.n === -1 || (d.n >= 0 && d.n <= N_MAX && d.n === Math.floor(d.n)))) d.n = 10; if (!['set', 'sj', 'all'].includes(d.scope)) d.scope = 'set';
            if (!d.rec || typeof d.rec !== 'object') d.rec = {};
            d.own = (Array.isArray(d.own) ? d.own : []).filter(o => o && o.id && o.name && typeof o.csv === 'string');
            d.log = (Array.isArray(d.log) ? d.log : []).filter(l => Array.isArray(l) && l[0] > 0 && l[3] > 0 && l[2] >= 0 && l[2] <= l[3]);
            return (this._d = d);
        },
        save() { try { localStorage.setItem(SAVE, JSON.stringify(this.data())); } catch (e) {} },
        sets() { if (!this._sets) this._sets = (window.STUDY_SETS || []).concat(this.data().own.map(o => ({ id: o.id, sj: o.sj || 'etc', icon: '📝', name: o.name, note: '自分の問題', csv: o.csv, own: true }))).map(s => Object.assign({}, s, { qs: parse(s.csv).qs })).filter(s => s.qs.length); return this._sets; },
        // その問題の単元（記録をつける所）
        setOf(q) { const L = this.sets(); if (this._qmK !== L) { this._qmK = L; this._qm = new Map(); for (const s of L) for (const x of s.qs) this._qm.set(x, s); } return this._qm.get(q) || null; },
        // 📚 出す範囲（2026-12-10）: set この単元・sj この科目の全部・all 全部の科目。{ set（いくつもなら まとめた仮の単元）, sets, qs, weak }
        pool() {
            const d = this.data(), s = this.cur(), sc = d.scope, L = sc === 'all' ? this.sets() : sc === 'sj' ? this.sets().filter(x => x.sj === d.sj) : s ? [s] : [];
            const uq = a => { const seen = new Set(); return a.filter(q => !seen.has(q.q) && seen.add(q.q)); }, qs = uq([].concat(...L.map(x => x.qs))), weak = uq([].concat(...L.map(x => this.weak(x)))), /* 同じ問題（まとめた単元）は1つ */ X = SUBJECTS.find(x => x[0] === d.sj) || SUBJECTS[SUBJECTS.length - 1];
            const set = sc === 'set' ? s : L.length ? { id: sc === 'all' ? '*all' : '*' + d.sj, sj: sc === 'all' ? '' : d.sj, icon: sc === 'all' ? '📚' : X[1], name: sc === 'all' ? '全部の科目' : `${X[2]}の全部`, qs, multi: true } : null;
            return { set, sets: L, qs, weak };
        },
        // いま選んでいる単元。その科目に問題がなければ null
        cur() { const d = this.data(), L = this.sets().filter(s => s.sj === d.sj); return L.find(s => s.id === d.set) || L[0] || null; },
        // 科目ごとの記録: c 正解・w 不正解・weak 苦手な問題（問題文で覚える）
        rec(id) { const R = this.data().rec, r = R[id] || (R[id] = {}); r.c = r.c || 0; r.w = r.w || 0; if (!Array.isArray(r.weak)) r.weak = []; return r; },
        weak(s) { const w = new Set(this.rec(s.id).weak); return s.qs.filter(q => w.has(q.q)); },
        homeRecords() {
            let c = 0, w = 0, weak = 0; for (const s of this.sets()) { const r = this.rec(s.id); c += r.c; w += r.w; weak += this.weak(s).length; }
            const d = this.data(); return [['解いた問題', `${c + w}問`], ['正解', `${c}問`], ['正答率', c + w ? `${Math.round(c / (c + w) * 100)}%` : '－'], ['苦手な問題', `${weak}問`], ['対戦', d.vs ? `${d.vs.n}回・${d.vs.w}勝` : '－'], ['最後に勉強した日', d.last ? new Date(d.last).toLocaleDateString('ja-JP') : '－']];
        },

        init() {
            const root = mk('div', 'mg-root'); root.id = 'st-root'; root.hidden = true;
            root.innerHTML = `
                <div id="st-setup" class="bg-panel">
                    <h2>📚 勉強</h2>
                    <div id="st-tabs" class="ws-tabs"><button data-t="solve">📖 解く</button><button data-t="battle">⚔ 対戦</button><button data-t="graph">📈 正答率</button><button data-t="board">💬 みんなの問題</button></div>
                    <div id="st-board" hidden></div>
                    <div id="st-graph" hidden></div>
                    <div id="st-sj" class="st-sj"></div>
                    <div id="st-sets" class="st-sets"></div>
                    <div class="bg-row"><span class="bg-label">範囲</span><div class="bg-choice" id="st-scope"></div></div>
                    <div class="bg-row"><span class="bg-label">出題</span><div class="bg-choice" id="st-mode"></div></div>
                    <div class="bg-row"><span class="bg-label">問題数</span><div class="bg-choice st-nrow" id="st-n"></div></div>
                    <div class="st-right"><div id="st-vs" hidden></div><div class="bg-mode"><button id="st-go" class="bg-big"></button></div><div id="st-weak" class="bg-mode st-weak"></div><div class="st-side"><button id="st-add">➕ 問題を追加</button><button id="st-del" hidden>🗑 この単元を消す</button><button id="st-reset">🔄 記録をリセット</button></div></div>
                    <button id="st-close" class="bg-back">🏠 ホーム</button>
                </div>
                <div id="st-quiz" hidden>
                    <div class="mg-top"><div class="mg-title" id="st-title"></div><div class="bg-top-btns"><span id="st-count"></span><button id="st-exit" title="やめる">🚪 やめる</button></div></div>
                    <div id="st-hud"></div>
                    <div class="st-bar"><i id="st-fill"></i></div>
                    <div id="st-stat" class="st-stat"></div>
                    <div class="bg-panel st-card" id="st-card">
                        <p id="st-q"></p>
                        <form id="st-form" autocomplete="off"><div id="st-in"></div><div id="st-res" role="status" hidden></div><div class="st-btns"><button type="submit" id="st-check" class="bg-big">答え合わせ</button><button type="button" id="st-show" class="bg-back">わからない</button></div></form>
                    </div>
                </div>
                <div id="st-end" class="bg-panel" hidden></div>
                <div id="st-dialog" class="mg-dialog" hidden><div class="bg-panel" id="st-dialog-body"></div></div>`;
            document.body.appendChild(root);
            const $ = id => root.querySelector('#st-' + id);
            this.el = { root, setup: $('setup'), quiz: $('quiz'), end: $('end'), tabs: $('tabs'), board: $('board'), graph: $('graph'), sj: $('sj'), sets: $('sets'), mode: $('mode'), n: $('n'), scope: $('scope'), stat: $('stat'), go: $('go'), weak: $('weak'), vs: $('vs'), hud: $('hud'), side: root.querySelector('.st-side'), del: $('del'), title: $('title'), count: $('count'), fill: $('fill'), card: $('card'), q: $('q'), form: $('form'), inp: $('in'), res: $('res'), check: $('check'), show: $('show'), dialog: $('dialog'), body: $('dialog-body') };
            if (window.wideSetup) wideSetup(this.el.setup, '.st-right', { top: 'h2, .ws-tabs, #st-board, #st-graph' }); this.el.wide = this.el.setup.querySelector('.ws-body');
            this.el.tabs.onclick = e => { const b = e.target.closest('button'); if (b) { snd('click'); this.setTab(b.dataset.t); } };
            $('go').onclick = () => this.start();
            $('add').onclick = () => this.openAdd();
            $('del').onclick = () => { const s = this.cur(); this.ask(`「${s.name}」を消しますか？`, '🗑 消す', () => { const d = this.data(); d.own = d.own.filter(o => o.id !== s.id); delete d.rec[s.id]; d.log = d.log.filter(l => l[1] !== s.id); d.set = ''; this._sets = null; this.save(); this.renderSetup(); }); };
            $('reset').onclick = () => { const s = this.cur(); this.ask(`「${s.name}」の記録と苦手な問題を消しますか？`, '🔄 リセット', () => { const d = this.data(); delete d.rec[s.id]; d.log = d.log.filter(l => l[1] !== s.id); this.save(); this.renderSetup(); }); };
            $('close').onclick = () => this.close();
            $('exit').onclick = () => { if (this.vsActive()) { const R = this.run; this.ask('やめると負けになります', '🚪 やめる', () => { if (this.run === R) { this.vsQuit(); this.tab = 'battle'; this.toSetup(); } }); } else if (this.run && this.run.ok + this.run.miss.length) this.finish(true); else this.toSetup(); };
            this.el.form.onsubmit = e => { e.preventDefault(); if (this._ime) return; if (this.run && this.run.done) { if (!this.run.vs) this.next(); } else this.check(); };
            for (const b of [this.el.check, this.el.show]) b.addEventListener('pointerdown', e => { if (this.vsActive()) e.preventDefault(); }); // ⚔ 入力らんを選んだまま（スマホのキーボードを閉じない）
            this.el.show.onclick = () => this.answer(null, true);
            this.el.form.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.isComposing || e.keyCode === 229)) { this._ime = true; setTimeout(() => { this._ime = false; }, 0); } }); // 変換を決める Enter では答え合わせしない
            window.addEventListener('resize', () => { if (this.isOpen() && this.tab === 'graph' && !this.el.setup.hidden) this.renderGraph(); });
            window.addEventListener('keydown', e => { // 1〜9 で選ぶ
                if (!this.isOpen() || !this.run || this.run.done || this.el.quiz.hidden || !this.el.dialog.hidden || e.ctrlKey || e.altKey || e.metaKey || !/^[1-9]$/.test(e.key) || /^(INPUT|TEXTAREA)$/.test((e.target || {}).tagName || '')) return;
                const b = this.el.inp.querySelectorAll('.st-opt')[+e.key - 1]; if (b) { e.preventDefault(); b.click(); }
            });
        },
        open() {
            if (!this.el.root) this.init();
            if (window.closeOtherGames) closeOtherGames(this);
            this._d = null; this._sets = null; this.tab = 'solve';
            this.el.root.hidden = false; this.toSetup();
        },
        close() { this.vsQuit(); this.vsUnmount(); this.run = null; this.leave(); if (this.el.root) { this.el.root.hidden = true; this.el.dialog.hidden = true; } if (window.Hub && Hub.current === 'study') Hub.renderRecords(); },
        page(k) { for (const p of ['setup', 'quiz', 'end']) this.el[p].hidden = p !== k; this.el.root.scrollTop = 0; },
        toSetup() { this.run = null; this.el.dialog.hidden = true; this.page('setup'); this.renderSetup(); },
        setTab(t) { if (t !== 'battle') this.vsUnmount(); this.tab = t; if (t === 'board') { this.th = null; this.tell('list'); } else this.leave(); this.renderSetup(); },
        dialog(title, node, btns) {
            const B = this.el.body; B.innerHTML = ''; B.appendChild(mk('h3', '', title)); if (node) B.appendChild(node);
            const r = mk('div', 'bg-choice'); btns.forEach(([t, fn]) => { const b = mk('button', '', t); b.onclick = fn; r.appendChild(b); }); B.appendChild(r); this.el.dialog.hidden = false;
        },
        ask(text, yes, fn) { const close = () => { this.el.dialog.hidden = true; }; this.dialog(text, null, [[yes, () => { close(); fn(); }], ['戻る', close]]); },

        renderSetup() {
            const d = this.data(), s = this.cur(), E = this.el, P = this.pool(), weak = P.weak; if (d.mode === 'weak' && !weak.length) d.mode = 'all';
            const board = this.tab === 'board', graph = this.tab === 'graph'; E.tabs.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.t === this.tab)); E.wide.hidden = board || graph; E.board.hidden = !board; E.graph.hidden = !graph; if (board) { this.renderBoard(); return; } if (graph) { this.renderGraph(); return; }
            const vs = this.tab === 'battle'; E.vs.hidden = !vs; E.go.parentNode.hidden = E.side.hidden = vs; if (vs) this.renderBattle();
            E.sj.innerHTML = ''; for (const [k, ic, nm] of SUBJECTS) { const n = this.sets().filter(x => x.sj === k).length; if (k === 'etc' && !n && d.sj !== k) continue; const b = mk('button', (k === d.sj ? 'on' : '') + (n ? '' : ' none')); b.dataset.sj = k; b.append(mk('i', '', ic), mk('b', '', nm), mk('small', '', n ? `${n}つ` : 'なし')); b.onclick = () => { d.sj = k; this.save(); snd('click'); this.renderSetup(); }; E.sj.appendChild(b); }
            for (const r of [E.mode, E.n, E.scope]) r.parentNode.hidden = !s || vs; E.go.disabled = !s; E.root.querySelector('#st-reset').hidden = !s; E.del.hidden = !s || !s.own; E.weak.hidden = !s || vs;
            if (!s) { E.sets.innerHTML = ''; E.sets.appendChild(mk('p', 'st-empty', 'この科目の問題はまだありません。「問題を追加」から作れます。')); E.go.textContent = '▶ 始める'; return; }
            E.sets.innerHTML = '';
            for (const x of this.sets().filter(x => x.sj === d.sj)) {
                const r = this.rec(x.id), b = mk('button', 'st-set' + (x === s ? ' on' : '')), t = r.c + r.w; b.dataset.id = x.id;
                b.append(mk('b', '', `${x.icon} ${x.name}`), mk('span', '', x.note), mk('small', '', `${x.qs.length}問・正答率 ${t ? Math.round(r.c / t * 100) + '%' : '－'}・苦手 ${this.weak(x).length}問`));
                b.onclick = () => { d.set = x.id; this.save(); snd('click'); this.renderSetup(); }; E.sets.appendChild(b);
            }
            const pick = (box, key, L) => { box.innerHTML = ''; for (const [v, t, off] of L) { const b = mk('button', d[key] === v ? 'on' : '', t); b.dataset.v = v; b.disabled = !!off; b.onclick = () => { d[key] = v; this.save(); snd('click'); this.renderSetup(); }; box.appendChild(b); } };
            pick(E.mode, 'mode', [['all', '全部から'], ['weak', `苦手だけ ${weak.length}問`, !weak.length]]);
            const X = SUBJECTS.find(x => x[0] === d.sj) || SUBJECTS[SUBJECTS.length - 1], all = this.sets();
            const nq = L => new Set([].concat(...L.map(x => x.qs.map(q => q.q)))).size; pick(E.scope, 'scope', [['set', 'この単元'], ['sj', `${X[2]}の全部 ${nq(all.filter(x => x.sj === d.sj))}問`], ['all', `全部の科目 ${nq(all)}問`]]);
            { // 問題数: 自分で入れる・全部・無限
                E.n.innerHTML = ''; const x = mk('input'); x.type = 'number'; x.min = 1; x.max = N_MAX; x.step = 1; x.inputMode = 'numeric'; x.id = 'st-nin'; x.setAttribute('aria-label', '問題数'); x.value = d.n > 0 ? d.n : ''; x.placeholder = '数'; x.classList.toggle('on', d.n > 0);
                const set = v => { d.n = v; this.save(); this.renderSetup(); }; x.onchange = () => { const v = Math.round(Number(x.value)); set(v >= 1 ? Math.min(N_MAX, v) : 10); };
                const unit = mk('span', 'st-nunit', '問'), a = mk('button', d.n === 0 ? 'on' : '', '全部'), inf = mk('button', d.n === -1 ? 'on' : '', '♾ 無限'); a.dataset.v = '0'; inf.dataset.v = '-1'; a.onclick = () => { snd('click'); set(0); }; inf.onclick = () => { snd('click'); set(-1); };
                E.n.append(x, unit, a, inf);
            }
            const pool = d.mode === 'weak' ? weak.length : P.qs.length;
            E.go.textContent = d.n === -1 ? '▶ 始める・♾ 無限' : `▶ 始める・${d.n ? Math.min(d.n, pool) : pool}問`; E.go.disabled = !pool;
            E.weak.innerHTML = ''; E.weak.appendChild(mk('b', 'st-lh', `苦手な問題 ${weak.length}問`));
            if (weak.length) { const L = mk('div', 'st-list'); weak.forEach(q => L.appendChild(this.row(q))); E.weak.appendChild(L); } else E.weak.appendChild(mk('p', 'st-empty', '間違えた問題がここに残ります'));
        },
        // ---------------- 📈 正答率の推移 ----------------
        // log: [始めた時刻, 単元, 正解, 解いた数, かかったミリ秒]（1回ごと・LOG_MAX 回まで。時間は 2026-12-10 から）。by: run 1回ごと・day 1日ごと・week 1週間ごと（月曜から）
        points(by, sj, set) {
            const of = {}; for (const s of this.sets()) of[s.id] = s; const M = new Map();
            for (const [t, id, c, n, ms0] of this.data().log) {
                const s = of[id]; if (!s || (sj && s.sj !== sj) || (set && id !== set)) continue;
                const D = new Date(t); if (by !== 'run') { D.setHours(0, 0, 0, 0); if (by === 'week') D.setDate(D.getDate() - (D.getDay() + 6) % 7); }
                const ms = ms0 > 0 ? ms0 : 0, k = by === 'run' ? t : +D, p = M.get(k); if (p) { p.c += c; p.n += n; p.ms += ms; p.mn += ms ? n : 0; if (by === 'run' && p.name !== s.name) p.name = '全部から'; } else M.set(k, { t: by === 'run' ? t : +D, c, n, ms, mn: ms ? n : 0, name: s.name }); // 1回で いくつもの 単元（範囲が 科目の全部）は 1つに
            }
            return [...M.values()].sort((a, b) => a.t - b.t).slice(-30).map(p => Object.assign(p, { pct: Math.round(p.c / p.n * 100), avg: p.mn ? p.ms / p.mn : 0 }));
        },
        renderGraph() {
            const G = this.el.graph, g = this.gf || (this.gf = { by: 'run', sj: '', set: '' }); G.innerHTML = '';
            const again = (k, v) => { g[k] = v; if (k === 'sj') g.set = ''; snd('click'); this.renderGraph(); }, sel = (k, label, L) => { const s = mk('select'); s.dataset.k = k; s.setAttribute('aria-label', label); for (const [v, t] of L) { const o = mk('option', '', t); o.value = v; o.selected = g[k] === v; s.appendChild(o); } s.onchange = () => again(k, s.value); return s; };
            const bar = mk('div', 'st-gbar'), by = mk('div', 'bg-choice'); for (const [v, t] of [['run', '1回ごと'], ['day', '1日ごと'], ['week', '1週間ごと']]) { const b = mk('button', g.by === v ? 'on' : '', t); b.dataset.by = v; b.onclick = () => again('by', v); by.appendChild(b); }
            bar.append(by, sel('sj', '科目', [['', 'すべての科目'], ...SUBJECTS.filter(s => this.sets().some(x => x.sj === s[0])).map(s => [s[0], s[2]])]));
            if (g.sj) bar.appendChild(sel('set', '単元', [['', 'すべての単元'], ...this.sets().filter(s => s.sj === g.sj).map(s => [s.id, s.name])])); G.appendChild(bar);
            const P = this.points(g.by, g.sj, g.set); if (!P.length) { G.appendChild(mk('p', 'st-empty st-mid', '問題を解くと、ここに正答率のグラフが出ます')); return; }
            const c = P.reduce((a, p) => a + p.c, 0), n = P.reduce((a, p) => a + p.n, 0), L = P[P.length - 1], B = P[P.length - 2], df = B ? L.pct - B.pct : null, unit = { run: '前の回', day: '前の日', week: '前の週' }[g.by];
            const ms = P.reduce((a, p) => a + p.ms, 0), mn = P.reduce((a, p) => a + p.mn, 0);
            const tiles = mk('div', 'st-tiles'); for (const [t, v, s] of [[g.by === 'run' ? '最後の回' : g.by === 'day' ? '最後の日' : '最後の週', `${L.pct}%`, df == null ? '' : df ? `${unit}より${df > 0 ? '＋' : '－'}${Math.abs(df)}` : `${unit}と同じ`], ['全体の正答率', `${Math.round(c / n * 100)}%`, `${c} / ${n}問正解`], ['1問の平均', mn ? secT(ms / mn) : '－', L.avg ? `最後 ${secT(L.avg)}` : ''], ['勉強した時間', ms ? durT(ms) : '－', `${P.length}${g.by === 'run' ? '回' : g.by === 'day' ? '日' : '週'}分`]]) { const e = mk('div', 'st-tile'); e.append(mk('span', '', t), mk('b', '', v), mk('small', '', s)); tiles.appendChild(e); } G.appendChild(tiles);
            const box = mk('div', 'st-chart'); G.appendChild(box); this.drawGraph(box, P, g.by);
            const det = mk('details', 'st-table'), tb = mk('table'), tr = (tag, A) => { const r = mk('tr'); A.forEach(t => r.appendChild(mk(tag, '', t))); tb.appendChild(r); }; det.appendChild(mk('summary', '', '表で見る')); tr('th', ['日付', ...(g.by === 'run' ? ['単元'] : []), '正答率', '正解', '解いた数', '1問の平均', '勉強した時間']);
            P.slice().reverse().forEach(p => tr('td', [this.gDate(p, g.by), ...(g.by === 'run' ? [p.name] : []), `${p.pct}%`, `${p.c}問`, `${p.n}問`, p.avg ? secT(p.avg) : '－', p.ms ? durT(p.ms) : '－'])); det.appendChild(tb); G.appendChild(det);
        },
        gDate(p, by) { const D = new Date(p.t), d = `${D.getMonth() + 1}/${D.getDate()}`; return by === 'run' ? `${d} ${D.getHours()}:${String(D.getMinutes()).padStart(2, '0')}` : by === 'week' ? `${d}の週` : d; },
        drawGraph(box, P, by) {
            const NS = 'http://www.w3.org/2000/svg', W = Math.max(280, box.clientWidth || 600), H1 = 230, H2 = 70, T = 34, gap = 44, l = 46, r = 44, H = T + H1 + gap + H2 + gap + H2 + 26, X = i => P.length < 2 ? (l + W - r) / 2 : l + 14 + i * (W - l - r - 28) / (P.length - 1), Y = v => T + H1 - v / 100 * H1;
            const svg = document.createElementNS(NS, 'svg'), el = (k, a, t) => { const e = document.createElementNS(NS, k); for (const n in a) e.setAttribute(n, a[n]); if (t != null) e.textContent = t; svg.appendChild(e); return e; };
            svg.setAttribute('width', W); svg.setAttribute('height', H); svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('tabindex', '0'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', `正答率の推移。最後は${P[P.length - 1].pct}%`);
            el('text', { x: 0, y: 14, class: 'h' }, '正答率'); for (const v of [0, 25, 50, 75, 100]) { el('line', { x1: l, x2: W - r, y1: Y(v), y2: Y(v), class: v ? 'g' : 'g0' }); el('text', { x: l - 8, y: Y(v) + 4, 'text-anchor': 'end' }, `${v}%`); }
            const pts = P.map((p, i) => `${X(i).toFixed(1)},${Y(p.pct).toFixed(1)}`); if (P.length > 1) { el('path', { d: `M${X(0)},${Y(0)}L${pts.join('L')}L${X(P.length - 1)},${Y(0)}Z`, class: 'area' }); el('polyline', { points: pts.join(' '), class: 'ln' }); }
            // 解いた問題の数（下の棒）
            const y0 = T + H1 + gap + H2, mxN = Math.max(...P.map(p => p.n)), bw = Math.min(24, Math.max(3, (P.length > 1 ? X(1) - X(0) : 24) - 2)); el('text', { x: 0, y: y0 - H2 - 14, class: 'h' }, '解いた問題'); el('text', { x: l - 8, y: y0 - H2 + 4, 'text-anchor': 'end' }, `${mxN}問`); el('line', { x1: l, x2: W - r, y1: y0 - H2, y2: y0 - H2, class: 'g' });
            const bar = (v, mx, yb, c, i) => { const h = Math.max(v ? 2 : 0, v / (mx || 1) * H2), k = Math.min(4, bw / 2, h), x = X(i) - bw / 2; return el('path', { d: h ? `M${x},${yb}v${-(h - k)}q0,${-k} ${k},${-k}h${bw - 2 * k}q${k},0 ${k},${k}v${h - k}z` : '', class: c }); };
            const bars = P.map((p, i) => bar(p.n, mxN, y0, 'bar', i)); el('line', { x1: l, x2: W - r, y1: y0, y2: y0, class: 'g0' });
            // ⏱ 勉強した時間（その下の棒・2026-12-10）
            const y1 = y0 + gap + H2, mxT = Math.max(...P.map(p => p.ms)); el('text', { x: 0, y: y1 - H2 - 14, class: 'h' }, '勉強した時間'); el('text', { x: l - 8, y: y1 - H2 + 4, 'text-anchor': 'end' }, mxT ? durT(mxT) : '0分'); el('line', { x1: l, x2: W - r, y1: y1 - H2, y2: y1 - H2, class: 'g' });
            const tbars = P.map((p, i) => bar(p.ms, mxT, y1, 'bar t', i)); el('line', { x1: l, x2: W - r, y1: y1, y2: y1, class: 'g0' });
            // 日付は重ならない数だけ
            const D = P.map(p => { const d = new Date(p.t); return `${d.getMonth() + 1}/${d.getDate()}`; }), m = Math.max(1, Math.ceil(P.length / Math.max(2, Math.floor((W - l - r) / 64)))); let was = ''; P.forEach((p, i) => { if ((P.length - 1 - i) % m || D[i] === was) return; was = D[i]; el('text', { x: X(i), y: y1 + 18, 'text-anchor': 'middle' }, D[i]); });
            const cross = el('line', { y1: T, y2: y1, class: 'cr', visibility: 'hidden' }), dots = P.map((p, i) => el('circle', { cx: X(i), cy: Y(p.pct), r: P.length > 16 && i < P.length - 1 ? 0 : 4.5, class: 'dot' })), e = P.length - 1; el('text', { x: X(e) + 10, y: Y(P[e].pct) + 5, class: 'v' }, `${P[e].pct}%`);
            const tip = mk('div', 'st-tip'); tip.hidden = true; let cur = -1;
            const show = i => {
                if (i === cur) return; cur = i; bars.concat(tbars).forEach((b, k) => b.classList.toggle('on', k % P.length === i)); dots.forEach((c, k) => c.setAttribute('r', k === i ? 6 : P.length > 16 && k < P.length - 1 ? 0 : 4.5));
                if (i < 0) { tip.hidden = true; cross.setAttribute('visibility', 'hidden'); return; }
                const p = P[i]; cross.setAttribute('x1', X(i)); cross.setAttribute('x2', X(i)); cross.setAttribute('visibility', 'visible');
                tip.innerHTML = ''; tip.append(mk('b', '', `${p.pct}%`), mk('span', '', `${p.c} / ${p.n}問正解`), mk('span', '', p.ms ? `1問 ${secT(p.avg)}・${durT(p.ms)}` : '時間の記録なし'), mk('small', '', this.gDate(p, by) + (by === 'run' ? `・${p.name}` : ''))); tip.hidden = false;
                const w = tip.offsetWidth; tip.style.left = `${Math.max(0, Math.min(W - w, X(i) + (X(i) > W / 2 ? -w - 12 : 12)))}px`; tip.style.top = `${T + 4}px`;
            };
            const at = ev => { const x = ev.clientX - svg.getBoundingClientRect().left; let b = 0; P.forEach((p, i) => { if (Math.abs(X(i) - x) < Math.abs(X(b) - x)) b = i; }); show(b); };
            svg.addEventListener('pointermove', at); svg.addEventListener('pointerdown', at); svg.addEventListener('pointerleave', () => show(-1)); svg.addEventListener('focus', () => { if (cur < 0) show(P.length - 1); }); svg.addEventListener('blur', () => show(-1));
            svg.addEventListener('keydown', ev => { const s = { ArrowLeft: -1, ArrowRight: 1 }[ev.key]; if (s) { ev.preventDefault(); show(Math.max(0, Math.min(P.length - 1, (cur < 0 ? P.length - 1 : cur) + s))); } });
            box.innerHTML = ''; box.append(svg, tip);
        },
        row(q) { const r = mk('div', 'st-row'); r.append(mk('span', '', q.q), mk('b', '', ansText(q))); return r; },

        // ---------------- 出題 ----------------
        // 順番はいつもばらばら（2026-12-10）。d.n: 問題数・0 全部・-1 ♾ 無限（解ききったら混ぜ直して続ける）
        start(deck, o) {
            const d = this.data(), P = this.pool(); o = o || {}; const s = o.set || P.set, review = !o.again && !o.set && d.mode === 'weak', endless = !o.again && (o.endless != null ? !!o.endless : !deck && d.n === -1);
            if (!deck) { deck = shuffle((review ? P.weak : P.qs).slice()); if (d.n > 0) deck = deck.slice(0, d.n); }
            if (!deck.length || !s) return;
            this.run = { set: s, deck: deck.slice(), src: endless ? (o.set && o.set.qs || deck).slice() : null, i: -1, ok: 0, miss: [], done: true, review, t: Date.now(), spent: 0, logs: {} };
            snd('start'); this.page('quiz'); this.el.title.textContent = `${s.icon} ${s.name}${review ? '・苦手だけ' : ''}${endless ? '・♾' : ''}`; this.next();
        },
        // ⏱ 始めた時間と1問の平均（どのモードでも）
        timeText(R) { const n = R.ok + R.miss.length; return `始めた時間 ${hm(R.t)}・1問の平均 ${n ? secT(R.spent / n) : '－'}`; },
        stat() { const R = this.run; if (R && this.el.stat) this.el.stat.textContent = this.timeText(R); },
        next() {
            const R = this.run; if (!R || !R.done) return; if (R.vs && R.i + 1 >= R.deck.length) { if (R.vs.rule === 'race') return; R.deck.push(...R.deck.slice(0, R.vs.size)); } // 🏁 解ききったら、相手を待つ // ⚔ 長い対戦で解ききったら最初から
            if (R.src && R.i + 1 >= R.deck.length) R.deck.push(...shuffle(R.src.slice())); // ♾ 解ききったら、混ぜ直して続ける
            if (++R.i >= R.deck.length) { this.finish(); return; }
            R.qt = performance.now(); this.stat();
            const q = R.deck[R.i], E = this.el, old = R.vs && !q.opt && E.inp.className === 'st-ins' ? [...E.inp.querySelectorAll('input')] : []; R.done = false;
            if (!R.vs) E.count.textContent = R.src ? `${R.i + 1}問目` : `${R.i + 1} / ${R.deck.length}`; E.fill.style.width = R.src ? '0%' : `${R.i / R.deck.length * 100}%`;
            E.q.textContent = q.q; if (old.length !== q.ans.length) { old.length = 0; E.inp.innerHTML = ''; } else E.inp.querySelectorAll('small').forEach(x => x.remove()); // ⚔ 対戦は同じ入力らんを使う（スマホのキーボードが閉じない）
            E.inp.className = q.opt ? 'st-opts' : 'st-ins'; E.res.hidden = true; E.res.className = ''; E.card.classList.remove('ok', 'ng');
            const multi = !!q.opt && q.ans.length > 1; E.check.hidden = !!q.opt && !multi; E.check.textContent = '答え合わせ'; E.show.hidden = false;
            if (q.opt) shuffle(q.opt.slice()).forEach((t, i) => { const b = mk('button', 'st-opt'); b.type = 'button'; b.dataset.v = t; b.append(mk('i', '', String(i + 1)), mk('span', '', t)); b.onclick = () => { if (multi) { if (!R.done) { b.classList.toggle('on'); snd('click'); } } else this.answer([t]); }; E.inp.appendChild(b); });
            if (multi) E.inp.appendChild(mk('small', 'st-hint', `正しいものを${q.ans.length}つ選びます`)); // ☑ 全部選ぶ問題（2026-12-10）
            else q.ans.forEach((g, i) => { const x = old[i] || mk('input'); x.value = ''; x.className = ''; x.readOnly = x.disabled = false; x.type = 'text'; x.maxLength = 200; x.spellcheck = false; x.setAttribute('autocapitalize', 'off'); x.placeholder = (q.ord && R.set.labels || [])[i] || (q.ans.length > 1 ? `${i + 1}つ目の答え` : '答えを入力'); x.setAttribute('aria-label', x.placeholder); if (!old[i]) E.inp.appendChild(x); });
            if (!q.opt && !q.ord && q.ans.length > 1) E.inp.appendChild(mk('small', 'st-hint', '順番はどれからでも大丈夫です'));
            const f = E.inp.querySelector('input'); if (f) f.focus(); else if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
        },
        check() {
            const R = this.run; if (!R || R.done) return; const q = R.deck[R.i];
            if (q.opt) { if (q.ans.length < 2) return; const S = [...this.el.inp.querySelectorAll('.st-opt.on')].map(b => b.dataset.v), h = this.el.inp.querySelector('.st-hint'); if (S.length !== q.ans.length) { if (h) h.textContent = `${q.ans.length}つ選んでください・いま${S.length}つ`; snd('error'); return; } this.answer(S); return; }
            const I = [...this.el.inp.querySelectorAll('input')], e = I.find(x => !x.value.trim()); if (e) { e.focus(); snd('error'); return; } // まだ入れていない所へ
            this.answer(I.map(x => x.value));
        },
        // ins が null（わからない）は不正解に数える
        answer(ins, shown) {
            const R = this.run; if (!R || R.done) return; if (R.vs) { this.vsAnswer(ins, shown); return; }
            const q = R.deck[R.i], E = this.el, ok = !!ins && judge(q, ins); R.done = true; this.grade(q, ok); this.showRes(q, ins, ok, shown);
            if (!R.src) E.fill.style.width = `${(R.i + 1) / R.deck.length * 100}%`; E.show.hidden = true; E.check.hidden = false; E.check.textContent = R.src || R.i + 1 < R.deck.length ? '次の問題' : '結果を見る'; E.check.focus();
        },
        // 記録（解くとき・対戦で同じ）
        grade(q, ok) {
            const R = this.run, d = this.data(), S = this.setOf(q) || R.set, rec = this.rec(S.id), ms = Math.max(0, Math.min(600000, performance.now() - (R.qt || performance.now()))); R.spent = (R.spent || 0) + ms;
            if (ok) { R.ok++; rec.c++; if (R.review) rec.weak = rec.weak.filter(x => x !== q.q); } else { R.miss.push(q); rec.w++; if (!rec.weak.includes(q.q)) rec.weak.push(q.q); }
            R.logs = R.logs || {}; let L = R.logs[S.id]; if (!L) { L = R.logs[S.id] = [R.t, S.id, 0, 0, 0]; d.log.push(L); if (d.log.length > LOG_MAX) d.log.splice(0, d.log.length - LOG_MAX); } L[3]++; if (ok) L[2]++; L[4] = Math.round(L[4] + ms); // 📈 1回ごと・単元ごとの記録（途中でやめても残る）
            d.last = Date.now(); this.save(); this.stat(); R.streak = ok ? (R.streak || 0) + 1 : 0; sts(!ok ? 'ng' : R.streak % 5 === 0 ? 'combo' : 'ok', { pitch: ok ? 1 + Math.min(4, (R.streak - 1) % 5) * 0.03 : 1 }); if (window.Meta) Meta.emit('study', 'answer', { ok }); // 📅 ミッション
        },
        showRes(q, ins, ok, shown) {
            const E = this.el, vs = this.vsActive();
            E.card.classList.add(ok ? 'ok' : 'ng'); E.inp.querySelectorAll('input').forEach((x, i) => { if (vs) x.readOnly = true; else x.disabled = true; const v = norm(x.value); x.classList.add(v && (q.ord ? [q.ans[i]] : q.ans).some(g => g.some(a => norm(a) === v)) ? 'ok' : 'ng'); });
            E.inp.querySelectorAll('.st-opt').forEach(b => { b.disabled = true; b.classList.remove('on'); if (q.ans.some(g => g.some(a => norm(a) === norm(b.dataset.v)))) b.classList.add('ok'); else if (ins && ins.includes(b.dataset.v)) b.classList.add('ng'); });
            E.res.innerHTML = ''; E.res.hidden = false; E.res.className = ok ? 'ok' : 'ng'; E.res.appendChild(mk('b', '', ok ? '正解！' : shown ? '答え' : '不正解'));
            if (!ok) E.res.appendChild(mk('span', 'st-ans', ansText(q))); const alt = !vs && altText(q); if (alt) E.res.appendChild(mk('small', '', `ほかの書き方: ${alt}`));
        },
        finish(quit) {
            const R = this.run, E = this.el.end; if (!R) return; const n = R.ok + R.miss.length, pct = Math.round(R.ok / n * 100); this.run = null;
            if (n >= 5 && window.Meta) Meta.emit('study', 'result', { n, ok: R.ok }); // 5問から「今日した世界」に数える
            this.page('end'); E.innerHTML = ''; E.append(mk('h2', '', quit ? 'ここまでの結果' : pct === 100 ? '🎉 全問正解！' : '結果'), mk('p', 'st-score', `${R.ok} / ${n}問正解`), mk('p', 'st-pct', `正答率 ${pct}%`), mk('p', 'st-time', `${this.timeText(R)}・かかった時間 ${durT(R.spent)}`));
            if (R.miss.length) { const L = mk('div', 'st-list'); L.appendChild(mk('b', 'st-lh', '間違えた問題')); R.miss.forEach(q => L.appendChild(this.row(q))); E.appendChild(L); }
            if (!quit) { if (pct >= 60) sts('done'); else snd('go', { gap: 0 }); }
            const B = mk('div', 'st-endbtns'), add = (t, c, fn) => { const b = mk('button', c, t); b.onclick = fn; B.appendChild(b); return b; };
            if (R.miss.length) add('🔄 間違えた問題をもう一度', 'bg-big', () => this.start(shuffle([...new Set(R.miss)]), { again: true, set: R.set }));
            const bd = R.set.board; // 💬 みんなの問題を続けて解いたとき
            add('▶ 新しく始める', R.miss.length ? 'bg-back' : 'bg-big', () => { if (bd) { this.toSetup(); this.tell('quiz', bd.id ? { id: bd.id } : { sj: bd.sj }); return; } if (this.data().mode === 'weak' && !this.pool().weak.length) this.data().mode = 'all'; this.start(); });
            if (bd) add('💬 みんなの問題へ', 'bg-back', () => { this.tab = 'board'; this.toSetup(); }); add('📈 正答率の推移', 'bg-back', () => { const s = R.set; this.gf = { by: 'run', sj: s.sj || '', set: s.multi ? '' : s.id }; this.page('setup'); this.setTab('graph'); }); add('📚 単元を選ぶ', 'bg-back', () => { this.tab = 'solve'; this.toSetup(); }); E.appendChild(B);
        },

        // ---------------- 自分の問題 ----------------
        openAdd() {
            const d = this.data(), box = mk('div', 'st-add'), close = () => { this.el.dialog.hidden = true; };
            if (d.own.length >= OWN_MAX) { this.dialog(`追加できるのは${OWN_MAX}つまでです`, null, [['閉じる', close]]); return; }
            const name = mk('input'); name.type = 'text'; name.maxLength = 30; name.placeholder = '単元の名前'; let sj = d.sj; const sb = this.sjPick(() => sj, v => { sj = v; }); name.id = 'st-own-name';
            const ta = mk('textarea'); ta.id = 'st-own-csv'; ta.rows = 7; ta.maxLength = OWN_LEN; ta.placeholder = '日本で一番高い山は？,富士山\n東北地方の県を2つ,青森県|秋田県\n地球に一番近い恒星は？,太陽,太陽|月|火星';
            const how = mk('div', 'st-how'); ['1行に1問。「問題,答え」の形で書きます。', '「|」で区切ると、全部答える問題になります。', '「>」で区切ると、書いた順に全部答える問題になります。', '「/」で区切ると、どれか1つで正解になります。1/2 のような分数はそのまま書けます。', '3つ目に選択肢を「|」で区切って書くと、選ぶ問題になります。'].forEach(t => how.appendChild(mk('p', '', t)));
            const file = mk('input'); file.type = 'file'; file.accept = '.csv,.txt,text/csv,text/plain'; file.hidden = true; const fb = mk('button', 'st-file', '📂 CSVファイルを読み込む'); fb.onclick = () => file.click(); const msg = mk('p', 'st-msg');
            file.onchange = async () => { const f = file.files[0]; file.value = ''; if (!f) return; const t = f.size > OWN_LEN * 4 ? null : this.decode(await f.arrayBuffer()); if (t == null || t.length > OWN_LEN) { msg.textContent = 'ファイルが大きすぎます'; return; } ta.value = t; if (!name.value) name.value = f.name.replace(/\.[^.]*$/, '').slice(0, 30); msg.textContent = `${parse(ta.value).qs.length}問を読み込みました`; };
            box.append(sb, name, how, ta, fb, file, msg);
            this.dialog('➕ 問題を追加', box, [['追加する', () => { const e = this.addOwn(name.value, ta.value, sj); if (e) { msg.textContent = e; snd('error'); } else { close(); this.renderSetup(); snd('achieve'); } }], ['戻る', close]]);
        },
        decode(buf) { try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch (e) { return new TextDecoder('shift_jis').decode(buf); } }, // Excel の CSV は Shift_JIS のことがある
        // 科目を選ぶボタンの列
        sjPick(get, set) { const box = mk('div', 'bg-choice st-sjpick'); for (const [k, ic, nm] of SUBJECTS) { const b = mk('button', get() === k ? 'on' : '', `${ic} ${nm}`); b.dataset.sj = k; b.type = 'button'; b.onclick = () => { set(k); box.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); }; box.appendChild(b); } return box; },
        addOwn(name, csv, sj) {
            name = String(name || '').trim().slice(0, 30); csv = String(csv || '').trim(); const d = this.data(), P = parse(csv);
            if (d.own.length >= OWN_MAX) return `追加できるのは${OWN_MAX}つまでです`;
            if (!name) return '単元の名前を入れてください'; if (P.bad.length) return `${P.bad.slice(0, 5).join('・')}行目の書き方を確かめてください`; if (!P.qs.length) return '問題を入れてください';
            if (P.qs.length > OWN_Q || csv.length > OWN_LEN) return P.qs.length > OWN_Q ? `1つの単元は${OWN_Q}問までです` : '文が長すぎます';
            const id = 'own' + Date.now().toString(36); sj = SUBJECTS.some(x => x[0] === sj) ? sj : d.sj; d.own.push({ id, name, csv, sj }); d.sj = sj; d.set = id; d.mode = 'all'; this._sets = null; this.save(); return '';
        },

        // ---------------- 💬 みんなの問題 ----------------
        //   2026-12-10: ▶ 続けて解く（ふつうの問題と同じ画面）・いくつも投稿して1つの「まとめ」に・📦 あとからまとめる・✏ 編集・選ぶ問題は正しい選択肢も違う選択肢もいくつでも
        tell(act, o) { try { if (typeof socket !== 'undefined' && socket && socket.readyState === WebSocket.OPEN) { socket.send(JSON.stringify(Object.assign({ type: 'study', act }, o))); return true; } } catch (e) {} this.bmsg('サーバーにつながっていません。少し待ってください', true); return false; },
        leave() { if (this.th || this.tab === 'board') { this.th = null; try { if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: 'study', act: 'leave' })); } catch (e) {} } },
        bmsg(t, bad) { const m = this.el.root && (this.el.dialog.hidden ? this.el.board : this.el.body).querySelector('.st-msg'); if (m) { m.textContent = t; m.classList.toggle('bad', !!bad); } if (bad && t) snd('error'); },
        onServer(d) {
            if (!this.isOpen() || this.tab !== 'board') return;
            if (d.type === 'study_error') { this.bmsg(d.text, true); if (/消されました/.test(d.text)) { this.th = null; this.tell('list'); } return; }
            if (d.type === 'study_list') { if (!this.th) { this.list = d.list || []; this.renderBoard(); } return; }
            if (d.type === 'study_gone') { if (this.th && this.th.id === d.id) { this.th = null; this.list = null; this.renderBoard(); this.tell('list'); } return; }
            if (d.type === 'study_deleted') { this.th = null; this.list = null; this.renderBoard(); this.tell('list'); this.bmsg(`${d.n}つの投稿を消しました`); return; }
            if (d.type === 'study_quiz') { this.boardQuiz(d); return; }
            const old = this.th, want = d.made || d.edited || this._want === d.th.id || (old && old.id === d.th.id); if (!want) return;
            this._want = null; this.th = d.th; if (d.made || d.edited) { this.el.dialog.hidden = true; snd('achieve'); }
            const S = this.data(); S.th = S.th || {}; if (d.th.mine) { S.th[d.th.id] = Date.now(); this.save(); }
            if (old && old.id === d.th.id && old.open === d.th.open && !d.edited) this.renderPosts(); else this.renderBoard(); // 書いている途中の文は消さない
            if (d.made && d.n > 1) this.bmsg(`${d.n}問を1問ずつ投稿しました`);
            if (d.res != null) { sts(d.res ? 'ok' : 'ng'); this.bmsg(d.res ? '正解！' : '不正解。もう一度答えるか、答えを見ることができます', false); if (!d.res) this.el.board.querySelectorAll('.st-ins input').forEach(x => { x.value = ''; }); }
        },
        // ▶ 続けて解く: サーバーから答えごともらって、ふつうの問題と同じ画面で解く（問題数・♾ は「解く」の設定。まとめ1つのときは全部）
        boardQuiz(d) {
            const deck = shuffle((d.deck || []).map(x => make(x.q, x.a, x.o)).filter(Boolean)); if (!deck.length) { this.bmsg('解ける問題がまだありません', true); return; }
            const n = this.data().n, X = SUBJECTS.find(s => s[0] === d.sj), one = !!d.id;
            const set = { id: 'board', sj: X ? d.sj : '', icon: '💬', name: d.name || 'みんなの問題', qs: deck, multi: true, board: { id: d.id, sj: d.sj } };
            this.start(!one && n > 0 ? deck.slice(0, n) : deck, { set, endless: !one && n === -1 });
        },
        renderBoard() {
            const B = this.el.board; B.innerHTML = ''; if (this.th) { this.renderThread(B); return; }
            const bar = mk('div', 'st-bbar'), f = mk('div', 'bg-choice'); for (const [k, t] of [['all', 'すべて'], ...SUBJECTS.map(s => [s[0], `${s[1]} ${s[2]}`])]) { const b = mk('button', this.bsj === k ? 'on' : '', t); b.dataset.sj = k; b.onclick = () => { this.bsj = k; this.renderBoard(); }; f.appendChild(b); }
            const btns = mk('div', 'st-bbtns'), play = mk('button', 'st-play', '▶ 続けて解く'), add = mk('button', 'st-post', '➕ 問題を投稿'); play.onclick = () => { snd('click'); this.tell('quiz', { sj: this.bsj }); }; add.onclick = () => this.openPost(); btns.append(play, add);
            const mine = (this.list || []).filter(t => t.mine); if (mine.length >= 2) { const m = mk('button', 'st-merge-btn', '📦 自分の問題をまとめる'); m.onclick = () => this.openMerge(); btns.appendChild(m); }
            bar.append(f, btns); B.append(bar, mk('p', 'st-msg'));
            if (!this.list) { B.appendChild(mk('p', 'st-empty st-mid', '読み込んでいます…')); return; }
            if (mine.length) B.appendChild(mk('small', 'st-mine', `自分の問題 ${mine.reduce((a, t) => a + (t.k || 1), 0)} / 100問`));
            const L = this.list.filter(t => this.bsj === 'all' || t.sj === this.bsj), seen = this.data().th || {}; if (!L.length) { B.appendChild(mk('p', 'st-empty st-mid', 'まだ投稿がありません。最初の問題を投稿してみましょう。')); return; }
            const box = mk('div', 'st-ths'); for (const t of L) {
                const b = mk('button', 'st-th'); b.dataset.id = t.id; const top = mk('span', 'st-thtop'); top.append(mk('i', '', sjName(t.sj)), mk('small', '', `${t.name}・${ago(t.time)}`));
                if (t.mine) { top.appendChild(mk('em', '', '自分の投稿')); if (!t.lastMine && t.last > (seen[t.id] || 0)) top.appendChild(mk('em', 'new', '新着')); } else if (t.open) top.appendChild(mk('em', '', '答えを見た'));
                b.append(top, mk('b', '', t.group ? `📦 ${t.q}` : t.q), mk('small', '', `${t.group ? `${t.k}問・` : ''}回答 ${t.na}・質問 ${t.nq}`)); b.onclick = () => { this._want = t.id; snd('click'); this.tell('open', { id: t.id }); }; box.appendChild(b);
            } B.appendChild(box);
        },
        renderThread(B) {
            const t = this.th, back = mk('button', 'st-back', '← 一覧へ'); back.onclick = () => { this.th = null; this.list = null; this.renderBoard(); this.tell('list'); };
            const card = mk('div', 'bg-mode st-tcard'), top = mk('div', 'st-thtop'); top.append(mk('i', '', sjName(t.sj)), mk('small', '', `${t.name}・${ago(t.time)}`)); card.appendChild(top);
            const showBtn = () => { const sh = mk('button', 'bg-back', '👁 答えを見る'); sh.type = 'button'; sh.onclick = () => this.ask(t.group ? '答えを見ると、全部の答えが見えます' : '答えを見ると、この問題には回答できなくなります', '👁 答えを見る', () => this.tell('show', { id: t.id })); return sh; };
            if (t.group) { // 📦 まとめ: 問題の一覧と「続けて解く」
                card.appendChild(mk('p', 'st-tq', `📦 ${t.title}・${t.items.length}問`)); const ol = mk('ol', 'st-gq');
                t.items.forEach(it => { const li = mk('li'); li.appendChild(mk('span', '', it.q)); if (it.ans) li.appendChild(mk('small', '', ansText({ ans: it.ans, ord: it.ord }))); ol.appendChild(li); }); card.appendChild(ol);
                const r = mk('div', 'st-btns'), go = mk('button', 'bg-big', '▶ 続けて解く'); go.type = 'button'; go.onclick = () => { snd('click'); this.tell('quiz', { id: t.id }); }; r.appendChild(go); if (!t.open) r.appendChild(showBtn()); card.appendChild(r);
            } else if (t.open) {
                card.appendChild(mk('p', 'st-tq', t.q)); const q = { ans: t.ans, ord: t.ord }, a = mk('div', 'st-tans'); a.append(mk('small', '', '答え'), mk('b', '', ansText(q))); const alt = altText(q); if (alt) a.appendChild(mk('small', '', `ほかの書き方: ${alt}`)); if (t.note) a.appendChild(mk('p', '', t.note)); card.appendChild(a);
            } else {
                card.appendChild(mk('p', 'st-tq', t.q));
                const f = mk('form', 'st-tform'), I = mk('div', t.opt ? 'st-opts' : 'st-ins'), multi = !!t.opt && t.n > 1; f.autocomplete = 'off'; const go = ins => this.tell('ans', { id: t.id, ins });
                if (t.opt) t.opt.forEach(o => { const b = mk('button', 'st-opt'); b.type = 'button'; b.dataset.v = o; b.appendChild(mk('span', '', o)); b.onclick = () => { if (multi) { b.classList.toggle('on'); snd('click'); } else go([o]); }; I.appendChild(b); });
                else for (let i = 0; i < t.n; i++) { const x = mk('input'); x.type = 'text'; x.maxLength = 200; x.placeholder = t.n > 1 ? `${i + 1}つ目の答え` : '答えを入力'; x.setAttribute('aria-label', x.placeholder); I.appendChild(x); }
                if (multi) I.appendChild(mk('small', 'st-hint', `正しいものを${t.n}つ選びます`));
                const r = mk('div', 'st-btns'); if (!t.opt || multi) { const s = mk('button', 'bg-big', '回答する'); s.type = 'submit'; r.appendChild(s); } r.appendChild(showBtn());
                f.append(I, r); f.onsubmit = e => { e.preventDefault(); if (t.opt) { const S = [...I.querySelectorAll('.st-opt.on')].map(b => b.dataset.v); if (S.length !== t.n) this.bmsg(`${t.n}つ選んでください`, true); else go(S); return; } const L = [...I.querySelectorAll('input')], z = L.find(x => !x.value.trim()); if (z) z.focus(); else if (L.length) go(L.map(x => x.value)); }; card.appendChild(f);
            }
            card.appendChild(mk('p', 'st-msg')); const head = mk('div', 'st-thead'); head.appendChild(back);
            if (t.raw) { const e = mk('button', 'st-back', '✏ 編集'); e.onclick = () => this.openPost(t); head.appendChild(e); }
            if (t.del) { const d = mk('button', 'st-back', '🗑 投稿を消す'); d.onclick = () => this.ask('この問題と書きこみを全部消しますか？', '🗑 消す', () => this.tell('del', { id: t.id })); head.appendChild(d); }
            if (t.staff && !t.mine) { const d = mk('button', 'st-back', `🛠 ${t.name}の投稿を全部消す`); d.onclick = () => this.ask(`${t.name}の投稿を全部消しますか？`, '🗑 全部消す', () => this.tell('delby', { id: t.id })); head.appendChild(d); }
            const talk = mk('div', 'bg-mode st-talk'), P = mk('div', 'st-posts'), f2 = mk('form', 'st-say'), x = mk('textarea'); x.rows = 2; x.maxLength = 1000; x.placeholder = t.mine ? '返事を書く' : 'この問題に質問する'; x.setAttribute('aria-label', x.placeholder); const s2 = mk('button', '', t.mine ? '返事する' : '質問する'); s2.type = 'submit';
            f2.append(x, s2); f2.onsubmit = e => { e.preventDefault(); if (!x.value.trim()) { x.focus(); return; } if (this.tell('say', { id: t.id, text: x.value })) this._said = x; }; talk.append(mk('b', 'st-lh', '質問と回答'), P, f2);
            const G = mk('div', 'st-tgrid'); G.append(card, talk); B.append(head, G); this.renderPosts();
        },
        renderPosts() {
            const t = this.th, P = this.el.board.querySelector('.st-posts'); if (!P) return; const bottom = P.scrollHeight - P.scrollTop - P.clientHeight < 40; P.innerHTML = '';
            if (this._said && t.posts.length && t.posts[t.posts.length - 1].mine) { this._said.value = ''; this._said = null; this.bmsg(''); }
            if (!t.posts.length) P.appendChild(mk('p', 'st-empty', 'まだ質問も回答もありません'));
            for (const p of t.posts) {
                const r = mk('div', 'st-p ' + p.k), h = mk('div', 'st-thtop'); h.append(mk('i', p.k === 'a' ? (p.ok ? 'ok' : 'ng') : '', p.k === 'q' ? '質問' : p.k === 'r' ? '投稿者の返事' : p.ok ? '回答・正解' : '回答・不正解'), mk('small', '', `${p.name}・${ago(p.time)}`));
                if (p.del) { const d = mk('button', 'st-x', '🗑'); d.title = '消す'; d.onclick = () => this.ask('この書きこみを消しますか？', '🗑 消す', () => this.tell('del', { id: t.id, pid: p.id })); h.appendChild(d); }
                r.append(h, mk('p', p.text == null ? 'hide' : '', p.text == null ? '答えを見るか正解すると読めます' : p.text)); P.appendChild(r);
            }
            if (bottom) P.scrollTop = P.scrollHeight;
        },
        // ➕ 投稿・✏ 編集（t があるとき）。問題を足すと、いくつも1回で投稿できる（📦 1つにまとめる か 1問ずつ）
        openPost(t) {
            const edit = !!(t && t.raw), box = mk('div', 'st-add st-pbox'), close = () => { this.el.dialog.hidden = true; }; let sj = edit ? t.sj : this.bsj !== 'all' ? this.bsj : this.data().sj, group = true;
            const title = mk('input'); title.type = 'text'; title.id = 'st-p-title'; title.maxLength = 40; title.placeholder = 'まとめの名前'; title.setAttribute('aria-label', 'まとめの名前'); title.value = edit ? t.title || '' : '';
            const gb = mk('div', 'bg-choice st-pgroup'); for (const [v, s] of [[true, '📦 1つにまとめる'], [false, '1問ずつ投稿']]) { const b = mk('button', v === group ? 'on' : '', s); b.type = 'button'; b.dataset.g = v ? '1' : '0'; b.onclick = () => { group = v; gb.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); sync(); }; gb.appendChild(b); }
            const list = mk('div', 'st-pitems'), cards = [], more = mk('button', 'st-file', '➕ 問題を足す'); more.type = 'button';
            const sync = () => { const many = cards.length > 1; title.hidden = !many || (!edit && !group); gb.hidden = !many || edit; cards.forEach((c, i) => { c.no.textContent = many ? `${i + 1}問目` : ''; c.x.hidden = !many; }); more.hidden = cards.length >= 100; };
            const addCard = src => { const c = this.postCard(src, cards.length === 0, () => { if (cards.length > 1) { cards.splice(cards.indexOf(c), 1); c.el.remove(); sync(); } }); cards.push(c); list.appendChild(c.el); sync(); return c; };
            more.onclick = () => { const c = addCard(); c.q.focus(); }; (edit ? t.raw : [null]).forEach(addCard);
            box.append(this.sjPick(() => sj, v => { sj = v; }), title, list, more, gb, mk('p', 'st-msg'));
            this.dialog(edit ? '✏ 問題を編集' : '➕ 問題を投稿', box, [[edit ? '保存する' : '投稿する', () => {
                const items = []; for (let i = 0; i < cards.length; i++) { const r = cards[i].get(); if (typeof r === 'string') { this.bmsg(cards.length > 1 ? `${i + 1}問目: ${r}` : r, true); return; } items.push(r); }
                if (items.length > 1 && (edit || group) && !title.value.trim()) { this.bmsg('まとめの名前を入れてください', true); title.focus(); return; }
                if (edit) this.tell('edit', { id: t.id, sj, title: title.value, items }); else this.tell('post', { sj, items, title: title.value, group });
            }], ['戻る', close]]);
        },
        // 1問のらん: ⌨ 入力する問題（答えはいくつでも）か ☑ 選ぶ問題（正しい選択肢・違う選択肢をいくつでも）
        postCard(src, first, remove) {
            const esc = x => x.trim().replace(/[|>/／]/g, c => ({ '|': '｜', '>': '＞' }[c] || '⁄')); // 区切りの文字は、ふつうの文字として送る
            let kind = src && src.o ? 'opt' : 'in'; const el = mk('div', 'st-pcard'), hd = mk('div', 'st-pcard-top'), no = mk('b', 'st-pno'), x = mk('button', 'st-x', '🗑'); x.type = 'button'; x.title = 'この問題を消す'; x.onclick = remove; hd.append(no, x);
            const q = mk('textarea'); q.rows = 2; q.maxLength = 1000; q.placeholder = '問題文'; q.setAttribute('aria-label', '問題文'); q.value = src ? src.q : ''; if (first) q.id = 'st-p-q';
            const note = mk('textarea'); note.rows = 2; note.maxLength = 1000; note.placeholder = '解説・書かなくても投稿できます'; note.setAttribute('aria-label', '解説'); note.value = src ? src.note || '' : ''; if (first) note.id = 'st-p-note';
            const kb = mk('div', 'bg-choice'), A = mk('div', 'st-pa'), hint = mk('p', 'st-hint');
            const row = (label, cls, vals, min, max) => { // 入力らんの列: ➕ で足す・✕ で減らす
                const R = mk('div', 'st-prow ' + cls), L = mk('div', 'st-plist'), plus = mk('button', 'st-file', `➕ ${label}を足す`); plus.type = 'button'; R.append(mk('small', '', label), L, plus);
                const upd = () => { plus.hidden = L.children.length >= max; L.querySelectorAll('.st-x').forEach(b => { b.hidden = L.children.length <= min; }); };
                const addI = v => { const w = mk('div', 'st-pin'), i = mk('input'); i.type = 'text'; i.maxLength = 200; i.placeholder = label; i.setAttribute('aria-label', label); i.value = v || ''; const d = mk('button', 'st-x', '✕'); d.type = 'button'; d.title = '減らす'; d.onclick = () => { if (L.children.length > min) { w.remove(); upd(); } }; w.append(i, d); L.appendChild(w); upd(); return i; };
                plus.onclick = () => { if (L.children.length < max) addI('').focus(); }; (vals.length ? vals : Array(min).fill('')).forEach(addI); return R;
            };
            const vals = cls => [...A.querySelectorAll(`.st-prow.${cls} input`)].map(i => i.value.trim()).filter(Boolean);
            let ins0 = [], good0 = [], bad0 = [];
            if (src && !src.o) ins0 = String(src.a || '').split('|').map(g => g.split(/\s*[/／]\s*/).join('、'));
            if (src && src.o) { good0 = String(src.a || '').split('|').map(s => s.trim()).filter(Boolean); bad0 = String(src.o).split('|').map(s => s.trim()).filter(s => s && !good0.some(g => norm(g) === norm(s))); }
            const draw = () => { A.innerHTML = ''; kb.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.k === kind));
                if (kind === 'in') { A.appendChild(row('答え', 'ans', ins0, 1, 10)); hint.textContent = '別の書き方も正解にするときは「、」で区切ります。例: ゴッホ、ファン・ゴッホ。答えを2つ以上にすると、全部答える問題になります'; }
                else { A.append(row('正しい選択肢', 'good', good0, 1, 9), row('違う選択肢', 'bad', bad0.length ? bad0 : ['', '', ''], 1, 9)); hint.textContent = '正しい選択肢を2つ以上にすると、全部選ぶ問題になります。選択肢の順番は自動で混ざります'; } };
            for (const [k, s] of [['in', '⌨ 入力する問題'], ['opt', '☑ 選ぶ問題']]) { const b = mk('button', '', s); b.type = 'button'; b.dataset.k = k; b.onclick = () => { if (kind === k) return; if (kind === 'in') { good0 = vals('ans').map(v => v.split('、')[0]); } else { ins0 = vals('good'); bad0 = vals('bad'); } kind = k; draw(); }; kb.appendChild(b); } draw();
            el.append(hd, q, kb, A, hint, note);
            const get = () => {
                if (!q.value.trim()) return '問題文を入れてください'; let a, o = '';
                if (kind === 'in') { const G = vals('ans'); if (!G.length) return '答えを入れてください'; a = G.map(v => v.split('、').map(esc).filter(Boolean).join(' / ')).filter(Boolean).join('|'); }
                else { const g = vals('good'), b = vals('bad'); if (!g.length) return '正しい選択肢を入れてください'; if (!b.length) return '違う選択肢を1つ以上入れてください'; a = g.map(esc).join('|'); o = shuffle(g.concat(b).map(esc)).join('|'); }
                if (!make(q.value, a, o)) return '答えと選択肢を確かめてください';
                return { q: q.value, a, o, note: note.value };
            };
            return { el, no, x, q, get };
        },
        // 📦 自分の投稿をえらんで、1つのまとめにする
        openMerge() {
            const mine = (this.list || []).filter(t => t.mine), box = mk('div', 'st-add st-merge'), close = () => { this.el.dialog.hidden = true; };
            const title = mk('input'); title.type = 'text'; title.id = 'st-m-title'; title.maxLength = 40; title.placeholder = 'まとめの名前'; title.setAttribute('aria-label', 'まとめの名前');
            const L = mk('div', 'st-mlist'); mine.forEach(t => { const l = mk('label'), c = mk('input'); c.type = 'checkbox'; c.value = t.id; l.append(c, mk('span', '', `${t.group ? '📦 ' : ''}${t.q}${t.group ? `・${t.k}問` : ''}`)); L.appendChild(l); });
            box.append(mk('p', 'st-hint', 'まとめたい問題を2つ以上選びます。質問と回答もいっしょになります'), L, title, mk('p', 'st-msg'));
            this.dialog('📦 自分の問題をまとめる', box, [['まとめる', () => { const ids = [...L.querySelectorAll('input:checked')].map(c => c.value); if (ids.length < 2) { this.bmsg('2つ以上選んでください', true); return; } if (!title.value.trim()) { this.bmsg('まとめの名前を入れてください', true); title.focus(); return; } this.tell('merge', { ids, title: title.value }); }], ['戻る', close]]);
        }
    };
    window.Study = ST;
})();
