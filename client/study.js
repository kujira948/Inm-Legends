// =====================================================================
// 📚 勉強（2026-12-07）: 一問一答。入力する問題・いくつも答える問題・選ぶ問題。間違えた問題は「苦手」に残り、苦手だけ解ける
//   もと: https://github.com/y37108279-dot/history-study（作った人の許可をもらって、このサイトの形に作り直した）
//   問題は study-data.js（STUDY_SETS）。自分で作った問題も足せる（同じ書き方）
//   記録: localStorage 'inamu_study'（アカウントにも送る）。ランキングの点には入れない（遊んだ時間には入る）
// =====================================================================
(function () {
    'use strict';
    const SAVE = 'inamu_study', OWN_MAX = 5, OWN_Q = 300, OWN_LEN = 20000; // 5科目で10万文字まで（アカウントの記録の上限は51万文字）
    const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
    const snd = (k, o) => { try { if (window.SoundManager) SoundManager.sfx('ui', k, o || {}); } catch (e) {} };
    // くらべる前にそろえる: 全角の英数字 → 半角・空白と中点を消す・カタカナ → ひらがな
    const norm = s => String(s == null ? '' : s).normalize('NFKC').toLowerCase().replace(/[\s・「」『』]+/g, '').replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60));
    const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    // カンマで分ける。"…" の中のカンマはそのまま（表計算ソフトの CSV）
    function cells(l) { const o = []; let t = '', q = false; for (let i = 0; i < l.length; i++) { const c = l[i]; if (c === '"') { if (q && l[i + 1] === '"') { t += '"'; i++; } else if (q || !t.trim()) q = !q; else t += c; } else if (!q && (c === ',' || c === '，')) { o.push(t.trim()); t = ''; } else t += c; } o.push(t.trim()); return o; }
    // 1行に1問「問題,答え,選択肢」。使えない行は bad に行番号
    function parse(text) {
        const qs = [], bad = [];
        String(text || '').replace(/^﻿/, '').split(/\r\n|\r|\n/).forEach((l, i) => {
            l = l.trim(); if (!l) return;
            const c = cells(l);
            if (c[0] === '問題' && c[1] === '答え') return;
            const ans = (c[1] || '').split('|').map(g => g.split(/[/／]/).map(x => x.trim()).filter(Boolean)).filter(g => g.length);
            if (!c[0] || !ans.length || ans.some(g => g.some(x => !norm(x)))) { bad.push(i + 1); return; }
            let opt = null;
            if (c[2]) { opt = [...new Set(c.slice(2).join(',').split('|').map(x => x.trim()).filter(Boolean))]; if (ans.length !== 1 || opt.length < 2 || !opt.some(o => ans[0].some(a => norm(a) === norm(o)))) { bad.push(i + 1); return; } }
            qs.push({ q: c[0], ans, opt });
        });
        return { qs, bad };
    }
    // ins: 入力（答えの数だけ）。順番は自由・同じ答えは1回だけ数える
    function judge(q, ins) {
        const G = q.ans.map(g => g.map(norm)), I = ins.map(norm); if (I.length !== G.length || I.some(x => !x)) return false;
        const used = I.map(() => false), go = k => k >= G.length || I.some((x, i) => { if (used[i] || !G[k].includes(x)) return false; used[i] = true; if (go(k + 1)) return true; used[i] = false; return false; });
        return go(0);
    }
    const ansText = q => q.ans.map(g => g[0]).join('、');
    const altText = q => q.ans.filter(g => g.length > 1).map(g => g.slice(1).join('・')).join('、');

    const ST = {
        el: {}, run: null, _d: null, _sets: null,
        isOpen() { return !!(this.el.root && !this.el.root.hidden); },
        data() {
            if (this._d) return this._d;
            let d = null; try { d = JSON.parse(localStorage.getItem(SAVE) || 'null'); } catch (e) {}
            if (!d || typeof d !== 'object' || Array.isArray(d)) d = {};
            d = Object.assign({ set: 'history', mode: 'all', n: 10, order: 'mix', rec: {}, own: [], last: 0 }, d);
            if (!d.rec || typeof d.rec !== 'object') d.rec = {};
            d.own = (Array.isArray(d.own) ? d.own : []).filter(o => o && o.id && o.name && typeof o.csv === 'string');
            return (this._d = d);
        },
        save() { try { localStorage.setItem(SAVE, JSON.stringify(this.data())); } catch (e) {} },
        sets() { if (!this._sets) this._sets = (window.STUDY_SETS || []).concat(this.data().own.map(o => ({ id: o.id, icon: '📝', name: o.name, note: '自分の問題', csv: o.csv, own: true }))).map(s => Object.assign({}, s, { qs: parse(s.csv).qs })).filter(s => s.qs.length); return this._sets; },
        cur() { const L = this.sets(), d = this.data(); return L.find(s => s.id === d.set) || L[0]; },
        // 科目ごとの記録: c 正解・w 不正解・weak 苦手な問題（問題文で覚える）
        rec(id) { const R = this.data().rec, r = R[id] || (R[id] = {}); r.c = r.c || 0; r.w = r.w || 0; if (!Array.isArray(r.weak)) r.weak = []; return r; },
        weak(s) { const w = new Set(this.rec(s.id).weak); return s.qs.filter(q => w.has(q.q)); },
        homeRecords() {
            let c = 0, w = 0, weak = 0; for (const s of this.sets()) { const r = this.rec(s.id); c += r.c; w += r.w; weak += this.weak(s).length; }
            const d = this.data(); return [['解いた問題', `${c + w}問`], ['正解', `${c}問`], ['正答率', c + w ? `${Math.round(c / (c + w) * 100)}%` : '－'], ['苦手な問題', `${weak}問`], ['最後に勉強した日', d.last ? new Date(d.last).toLocaleDateString('ja-JP') : '－']];
        },

        init() {
            const root = mk('div', 'mg-root'); root.id = 'st-root'; root.hidden = true;
            root.innerHTML = `
                <div id="st-setup" class="bg-panel">
                    <h2>📚 勉強</h2>
                    <div id="st-sets" class="st-sets"></div>
                    <div class="bg-row"><span class="bg-label">出題</span><div class="bg-choice" id="st-mode"></div></div>
                    <div class="bg-row"><span class="bg-label">問題数</span><div class="bg-choice" id="st-n"></div></div>
                    <div class="bg-row"><span class="bg-label">順番</span><div class="bg-choice" id="st-order"></div></div>
                    <div class="st-right"><button id="st-go" class="bg-big"></button><div class="st-side"><button id="st-add">➕ 問題を追加</button><button id="st-del" hidden>🗑 この科目を消す</button><button id="st-reset">🔄 記録をリセット</button></div><div id="st-weak" class="st-list"></div></div>
                    <button id="st-close" class="bg-back">🏠 ホーム</button>
                </div>
                <div id="st-quiz" hidden>
                    <div class="mg-top"><div class="mg-title" id="st-title"></div><div class="bg-top-btns"><span id="st-count"></span><button id="st-exit" title="やめる">🚪 やめる</button></div></div>
                    <div class="st-bar"><i id="st-fill"></i></div>
                    <div class="bg-panel st-card" id="st-card">
                        <p id="st-q"></p>
                        <form id="st-form" autocomplete="off"><div id="st-in"></div><div id="st-res" role="status" hidden></div><div class="st-btns"><button type="submit" id="st-check" class="bg-big">答え合わせ</button><button type="button" id="st-show" class="bg-back">答えを見る</button></div></form>
                    </div>
                </div>
                <div id="st-end" class="bg-panel" hidden></div>
                <div id="st-dialog" class="mg-dialog" hidden><div class="bg-panel" id="st-dialog-body"></div></div>`;
            document.body.appendChild(root);
            const $ = id => root.querySelector('#st-' + id);
            this.el = { root, setup: $('setup'), quiz: $('quiz'), end: $('end'), sets: $('sets'), mode: $('mode'), n: $('n'), order: $('order'), go: $('go'), weak: $('weak'), del: $('del'), title: $('title'), count: $('count'), fill: $('fill'), card: $('card'), q: $('q'), form: $('form'), inp: $('in'), res: $('res'), check: $('check'), show: $('show'), dialog: $('dialog'), body: $('dialog-body') };
            if (window.wideSetup) wideSetup(this.el.setup, '.st-right');
            $('go').onclick = () => this.start();
            $('add').onclick = () => this.openAdd();
            $('del').onclick = () => { const s = this.cur(); this.ask(`「${s.name}」を消しますか？`, '🗑 消す', () => { const d = this.data(); d.own = d.own.filter(o => o.id !== s.id); delete d.rec[s.id]; d.set = 'history'; this._sets = null; this.save(); this.renderSetup(); }); };
            $('reset').onclick = () => { const s = this.cur(); this.ask(`「${s.name}」の記録と苦手な問題を消しますか？`, '🔄 リセット', () => { delete this.data().rec[s.id]; this.save(); this.renderSetup(); }); };
            $('close').onclick = () => this.close();
            $('exit').onclick = () => { if (this.run && this.run.ok + this.run.miss.length) this.finish(true); else this.toSetup(); };
            this.el.form.onsubmit = e => { e.preventDefault(); if (this._ime) return; if (this.run && this.run.done) this.next(); else this.check(); };
            this.el.show.onclick = () => this.answer(null, true);
            this.el.form.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.isComposing || e.keyCode === 229)) { this._ime = true; setTimeout(() => { this._ime = false; }, 0); } }); // 変換を決める Enter では答え合わせしない
            window.addEventListener('keydown', e => { // 1〜9 で選ぶ
                if (!this.isOpen() || !this.run || this.run.done || this.el.quiz.hidden || !this.el.dialog.hidden || e.ctrlKey || e.altKey || e.metaKey || !/^[1-9]$/.test(e.key) || /^(INPUT|TEXTAREA)$/.test((e.target || {}).tagName || '')) return;
                const b = this.el.inp.querySelectorAll('.st-opt')[+e.key - 1]; if (b) { e.preventDefault(); b.click(); }
            });
        },
        open() {
            if (!this.el.root) this.init();
            if (window.closeOtherGames) closeOtherGames(this);
            this._d = null; this._sets = null;
            this.el.root.hidden = false; this.toSetup();
        },
        close() { this.run = null; if (this.el.root) { this.el.root.hidden = true; this.el.dialog.hidden = true; } if (window.Hub && Hub.current === 'study') Hub.renderRecords(); },
        page(k) { for (const p of ['setup', 'quiz', 'end']) this.el[p].hidden = p !== k; this.el.root.scrollTop = 0; },
        toSetup() { this.run = null; this.el.dialog.hidden = true; this.page('setup'); this.renderSetup(); },
        dialog(title, node, btns) {
            const B = this.el.body; B.innerHTML = ''; B.appendChild(mk('h3', '', title)); if (node) B.appendChild(node);
            const r = mk('div', 'bg-choice'); btns.forEach(([t, fn]) => { const b = mk('button', '', t); b.onclick = fn; r.appendChild(b); }); B.appendChild(r); this.el.dialog.hidden = false;
        },
        ask(text, yes, fn) { const close = () => { this.el.dialog.hidden = true; }; this.dialog(text, null, [[yes, () => { close(); fn(); }], ['戻る', close]]); },

        renderSetup() {
            const d = this.data(), s = this.cur(), E = this.el, weak = this.weak(s); if (d.mode === 'weak' && !weak.length) d.mode = 'all';
            E.sets.innerHTML = '';
            for (const x of this.sets()) {
                const r = this.rec(x.id), b = mk('button', 'st-set' + (x === s ? ' on' : '')), t = r.c + r.w; b.dataset.id = x.id;
                b.append(mk('b', '', `${x.icon} ${x.name}`), mk('span', '', x.note), mk('small', '', `${x.qs.length}問・正答率 ${t ? Math.round(r.c / t * 100) + '%' : '－'}・苦手 ${this.weak(x).length}問`));
                b.onclick = () => { d.set = x.id; this.save(); snd('click'); this.renderSetup(); }; E.sets.appendChild(b);
            }
            const pick = (box, key, L) => { box.innerHTML = ''; for (const [v, t, off] of L) { const b = mk('button', d[key] === v ? 'on' : '', t); b.dataset.v = v; b.disabled = !!off; b.onclick = () => { d[key] = v; this.save(); snd('click'); this.renderSetup(); }; box.appendChild(b); } };
            pick(E.mode, 'mode', [['all', '全部から'], ['weak', `苦手だけ ${weak.length}問`, !weak.length]]);
            pick(E.n, 'n', [[10, '10問'], [20, '20問'], [0, '全部']]);
            pick(E.order, 'order', [['mix', 'ばらばら'], ['line', '順番どおり']]);
            const pool = d.mode === 'weak' ? weak.length : s.qs.length;
            E.go.textContent = `▶ ${s.name}を始める・${d.n ? Math.min(d.n, pool) : pool}問`; E.del.hidden = !s.own;
            E.weak.innerHTML = ''; E.weak.appendChild(mk('b', 'st-lh', `苦手な問題 ${weak.length}問`));
            if (weak.length) weak.forEach(q => E.weak.appendChild(this.row(q))); else E.weak.appendChild(mk('p', 'st-empty', '間違えた問題がここに残ります'));
        },
        row(q) { const r = mk('div', 'st-row'); r.append(mk('span', '', q.q), mk('b', '', ansText(q))); return r; },

        // ---------------- 出題 ----------------
        start(deck, o) {
            const d = this.data(), s = this.cur(); o = o || {}; const review = !o.again && d.mode === 'weak';
            if (!deck) { deck = (review ? this.weak(s) : s.qs).slice(); if (d.order === 'mix') shuffle(deck); if (d.n) deck = deck.slice(0, d.n); }
            if (!deck.length) return;
            this.run = { set: s, deck: deck.slice(), i: -1, ok: 0, miss: [], done: true, review, t: Date.now() };
            snd('start'); this.page('quiz'); this.el.title.textContent = `${s.icon} ${s.name}${review ? '・苦手だけ' : ''}`; this.next();
        },
        next() {
            const R = this.run; if (!R || !R.done) return; if (++R.i >= R.deck.length) { this.finish(); return; }
            const q = R.deck[R.i], E = this.el; R.done = false;
            E.count.textContent = `${R.i + 1} / ${R.deck.length}`; E.fill.style.width = `${R.i / R.deck.length * 100}%`;
            E.q.textContent = q.q; E.inp.innerHTML = ''; E.inp.className = q.opt ? 'st-opts' : 'st-ins'; E.res.hidden = true; E.res.className = ''; E.card.classList.remove('ok', 'ng');
            E.check.hidden = !!q.opt; E.check.textContent = '答え合わせ'; E.show.hidden = false;
            if (q.opt) shuffle(q.opt.slice()).forEach((t, i) => { const b = mk('button', 'st-opt'); b.type = 'button'; b.dataset.v = t; b.append(mk('i', '', String(i + 1)), mk('span', '', t)); b.onclick = () => this.answer([t]); E.inp.appendChild(b); });
            else q.ans.forEach((g, i) => { const x = mk('input'); x.type = 'text'; x.maxLength = 60; x.spellcheck = false; x.setAttribute('autocapitalize', 'off'); x.placeholder = q.ans.length > 1 ? `${i + 1}つ目の答え` : '答えを入力'; x.setAttribute('aria-label', x.placeholder); E.inp.appendChild(x); });
            if (!q.opt && q.ans.length > 1) E.inp.appendChild(mk('small', 'st-hint', '順番はどれからでも大丈夫です'));
            const f = E.inp.querySelector('input'); if (f) f.focus(); else if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
        },
        check() {
            const R = this.run; if (!R || R.done) return; const q = R.deck[R.i]; if (q.opt) return;
            const I = [...this.el.inp.querySelectorAll('input')], e = I.find(x => !x.value.trim()); if (e) { e.focus(); snd('error'); return; } // まだ入れていない所へ
            this.answer(I.map(x => x.value));
        },
        // ins が null（答えを見る）は不正解に数える
        answer(ins, shown) {
            const R = this.run; if (!R || R.done) return; const q = R.deck[R.i], E = this.el, d = this.data(), rec = this.rec(R.set.id), ok = !!ins && judge(q, ins); R.done = true;
            if (ok) { R.ok++; rec.c++; if (R.review) rec.weak = rec.weak.filter(x => x !== q.q); } else { R.miss.push(q); rec.w++; if (!rec.weak.includes(q.q)) rec.weak.push(q.q); }
            d.last = Date.now(); this.save(); snd(ok ? 'achieve' : 'error', { gap: 0 });
            E.card.classList.add(ok ? 'ok' : 'ng'); E.inp.querySelectorAll('input').forEach(x => { x.disabled = true; const v = norm(x.value); x.classList.add(v && q.ans.some(g => g.some(a => norm(a) === v)) ? 'ok' : 'ng'); });
            E.inp.querySelectorAll('.st-opt').forEach(b => { b.disabled = true; if (q.ans[0].some(a => norm(a) === norm(b.dataset.v))) b.classList.add('ok'); else if (ins && b.dataset.v === ins[0]) b.classList.add('ng'); });
            E.res.innerHTML = ''; E.res.hidden = false; E.res.className = ok ? 'ok' : 'ng'; E.res.appendChild(mk('b', '', ok ? '正解！' : shown ? '答え' : '不正解'));
            if (!ok) E.res.appendChild(mk('span', 'st-ans', ansText(q))); const alt = altText(q); if (alt) E.res.appendChild(mk('small', '', `ほかの書き方: ${alt}`));
            E.fill.style.width = `${(R.i + 1) / R.deck.length * 100}%`; E.show.hidden = true; E.check.hidden = false; E.check.textContent = R.i + 1 < R.deck.length ? '次の問題' : '結果を見る'; E.check.focus();
        },
        finish(quit) {
            const R = this.run, E = this.el.end; if (!R) return; const n = R.ok + R.miss.length, pct = Math.round(R.ok / n * 100); this.run = null;
            if (n >= 5 && window.Meta) Meta.emit('study', 'result', { n, ok: R.ok }); // 5問から「今日した世界」に数える
            this.page('end'); E.innerHTML = ''; E.append(mk('h2', '', quit ? 'ここまでの結果' : pct === 100 ? '🎉 全問正解！' : '結果'), mk('p', 'st-score', `${R.ok} / ${n}問正解`), mk('p', 'st-pct', `正答率 ${pct}%`));
            if (R.miss.length) { const L = mk('div', 'st-list'); L.appendChild(mk('b', 'st-lh', '間違えた問題')); R.miss.forEach(q => L.appendChild(this.row(q))); E.appendChild(L); }
            if (!quit) snd(pct >= 60 ? 'win' : 'go', { gap: 0 });
            const B = mk('div', 'st-endbtns'), add = (t, c, fn) => { const b = mk('button', c, t); b.onclick = fn; B.appendChild(b); return b; };
            if (R.miss.length) add('🔄 間違えた問題をもう一度', 'bg-big', () => this.start(shuffle(R.miss.slice()), { again: true }));
            add('▶ 新しく始める', R.miss.length ? 'bg-back' : 'bg-big', () => { if (this.data().mode === 'weak' && !this.weak(R.set).length) this.data().mode = 'all'; this.start(); }); add('📚 科目を選ぶ', 'bg-back', () => this.toSetup()); E.appendChild(B);
        },

        // ---------------- 自分の問題 ----------------
        openAdd() {
            const d = this.data(), box = mk('div', 'st-add'), close = () => { this.el.dialog.hidden = true; };
            if (d.own.length >= OWN_MAX) { this.dialog(`追加できるのは${OWN_MAX}科目までです`, null, [['閉じる', close]]); return; }
            const name = mk('input'); name.type = 'text'; name.maxLength = 12; name.placeholder = '科目の名前'; name.id = 'st-own-name';
            const ta = mk('textarea'); ta.id = 'st-own-csv'; ta.rows = 7; ta.maxLength = OWN_LEN; ta.placeholder = '日本で一番高い山は？,富士山\n東北地方の県を2つ,青森県|秋田県\n地球に一番近い恒星は？,太陽,太陽|月|火星';
            const how = mk('div', 'st-how'); ['1行に1問。「問題,答え」の形で書きます。', '「|」で区切ると、全部答える問題になります。', '「/」で区切ると、どれか1つで正解になります。', '3つ目に選択肢を「|」で区切って書くと、選ぶ問題になります。'].forEach(t => how.appendChild(mk('p', '', t)));
            const file = mk('input'); file.type = 'file'; file.accept = '.csv,.txt,text/csv,text/plain'; file.hidden = true; const fb = mk('button', 'st-file', '📂 CSVファイルを読み込む'); fb.onclick = () => file.click(); const msg = mk('p', 'st-msg');
            file.onchange = async () => { const f = file.files[0]; file.value = ''; if (!f) return; const t = f.size > OWN_LEN * 4 ? null : this.decode(await f.arrayBuffer()); if (t == null || t.length > OWN_LEN) { msg.textContent = 'ファイルが大きすぎます'; return; } ta.value = t; if (!name.value) name.value = f.name.replace(/\.[^.]*$/, '').slice(0, 12); msg.textContent = `${parse(ta.value).qs.length}問を読み込みました`; };
            box.append(name, how, ta, fb, file, msg);
            this.dialog('➕ 問題を追加', box, [['追加する', () => { const e = this.addOwn(name.value, ta.value); if (e) { msg.textContent = e; snd('error'); } else { close(); this.renderSetup(); snd('achieve'); } }], ['戻る', close]]);
        },
        decode(buf) { try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch (e) { return new TextDecoder('shift_jis').decode(buf); } }, // Excel の CSV は Shift_JIS のことがある
        addOwn(name, csv) {
            name = String(name || '').trim().slice(0, 12); csv = String(csv || '').trim(); const d = this.data(), P = parse(csv);
            if (d.own.length >= OWN_MAX) return `追加できるのは${OWN_MAX}科目までです`;
            if (!name) return '科目の名前を入れてください'; if (P.bad.length) return `${P.bad.slice(0, 5).join('・')}行目の書き方を確かめてください`; if (!P.qs.length) return '問題を入れてください';
            if (P.qs.length > OWN_Q || csv.length > OWN_LEN) return P.qs.length > OWN_Q ? `1つの科目は${OWN_Q}問までです` : '文が長すぎます';
            const id = 'own' + Date.now().toString(36); d.own.push({ id, name, csv }); d.set = id; d.mode = 'all'; this._sets = null; this.save(); return '';
        }
    };
    ST.parse = parse; ST.judge = judge; // 🛠 テスト用
    window.Study = ST;
})();
