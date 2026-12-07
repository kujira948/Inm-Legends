// =====================================================================
// ⚔ 勉強の対戦（2026-12-07）: 1対1・制限時間は1分〜10分。正解すると自分が1回復して相手に攻撃（決まりは study-core.js の BATTLE）
//   study.js の Study に足す。問題の画面（#st-quiz）は同じものを使い、上に体力と時間（#st-hud）を出す
//   相手: ほかの人（部屋・server/study-battle.js が答え合わせと体力を持つ）か CPU（この画面だけで動かす）
//   this.run.vs = { mode: 'net' か 'cpu', seat: 自分の席, names, hp: [席0, 席1], sec 制限時間, at 始まる時刻, end 終わる時刻, cpu }
// =====================================================================
(function () {
    'use strict';
    const ST = window.Study, C = window.StudyCore, B = C.BATTLE;
    const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
    const snd = (k, o) => { try { if (window.SoundManager) SoundManager.sfx('ui', k, o || {}); } catch (e) {} };
    // CPU: 1問にかかる秒・正解する確率
    const CPU = [['易しい', 14, 0.6], ['普通', 10, 0.75], ['難しい', 7, 0.85], ['とても難しい', 4.5, 0.95]];
    // ✏ 鉛筆の剣士（もとは右向き。相手は CSS で左向きにする）
    const FIGHTER = '<svg viewBox="0 0 64 72" aria-hidden="true"><g class="leg"><path d="M25 58v9M35 58v9" stroke="#3a4157" stroke-width="4" stroke-linecap="round"/></g><path d="M20 20h20v39H20z" fill="var(--c)"/><path d="M20 20h6v39h-6z" fill="#fff" opacity=".13"/><path d="M34 20h6v39h-6z" fill="#000" opacity=".16"/><path d="M20 20 30 3l10 17z" fill="#d9c6a3"/><path d="m27 8.500 3-5.500 3 5.500z" fill="#2b3040"/><path d="M20 53h20v6H20z" fill="#8c93a6"/><path d="M31 30v5M37 30v5" stroke="#171b28" stroke-width="2.600" stroke-linecap="round"/><g class="arm"><path d="M38 43h8" stroke="#3a4157" stroke-width="4" stroke-linecap="round"/><path d="M47 48V20l3-5 3 5v28z" fill="#c3cad8"/><path d="M50 15l3 5v28h-3z" fill="#929bb0"/><path d="M44 46h12" stroke="#6b5a3e" stroke-width="3.500" stroke-linecap="round"/></g></svg>';

    const clock = n => n < 60 ? String(n) : `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`;

    Object.assign(ST, {
        CPU,
        vsSec() { const n = this.data().vsec; return B.SECS.includes(n) ? n : B.SEC; },
        // ---------------- 準備 ----------------
        renderBattle() {
            const d = this.data(), s = this.cur(), V = this.el.vs, lv = Math.max(0, Math.min(CPU.length - 1, d.cpu == null ? 1 : d.cpu | 0));
            if (!V.firstChild) {
                const tm = mk('div', 'bg-mode'); tm.append(mk('b', 'st-lh', '⏱ 制限時間'), mk('div', 'bg-choice sv-sec'));
                const cpu = mk('div', 'bg-mode'); cpu.append(mk('b', 'st-lh', '🤖 CPUと対戦'), mk('div', 'bg-choice sv-lv'), mk('button', 'bg-big sv-go', '▶ 始める')); cpu.lastChild.onclick = () => this.startCpu();
                const net = mk('div', 'bg-mode'); net.append(mk('b', 'st-lh', '🌐 ほかの人と対戦'), mk('div', 'sv-lobby'));
                const how = mk('div', 'bg-mode sv-how'); ['2人に同じ問題が出ます。', '体力は10。正解すると1回復して、相手を攻撃します。', '20%の確率でクリティカル。攻撃が2倍になります。', '答えがいくつもある問題は、必ずクリティカルです。', '時間がきたら、体力の低いほうが負けです。'].forEach(t => how.appendChild(mk('p', '', t)));
                V.append(tm, cpu, net, how);
            }
            const L = V.querySelector('.sv-lv'); L.innerHTML = ''; CPU.forEach(([t], i) => { const b = mk('button', i === lv ? 'on' : '', t); b.onclick = () => { d.cpu = i; this.save(); snd('click'); this.renderBattle(); }; L.appendChild(b); });
            const T = V.querySelector('.sv-sec'), sec = this.vsSec(); T.innerHTML = ''; B.SECS.forEach(n => { const b = mk('button', n === sec ? 'on' : '', `${n / 60}分`); b.onclick = () => { d.vsec = n; this.save(); snd('click'); this.renderBattle(); }; T.appendChild(b); });
            V.querySelector('.sv-go').disabled = !s;
            const box = V.querySelector('.sv-lobby'); if (window.Lobby && Lobby.box !== box) Lobby.mount(box, 'study', { onCreate: () => { const x = this.cur(); if (!x || x.own) { Lobby.note = x ? '自分の問題はCPUとの対戦で使えます' : 'この科目の問題はまだありません'; Lobby.render(); } else Lobby.create('study', { set: x.id, sec: this.vsSec() }); } });
        },
        vsUnmount() { const b = this.el.vs && this.el.vs.querySelector('.sv-lobby'); if (b && window.Lobby && Lobby.box === b) Lobby.unmount(); },
        vsActive() { return !!(this.run && this.run.vs); },
        activityKey() { return this.vsActive() && this.run.vs.mode === 'cpu' ? 'study-cpu' : 'study'; },
        vsSend(o) { try { if (socket && socket.readyState === WebSocket.OPEN) { socket.send(JSON.stringify(o)); return true; } } catch (e) {} return false; },

        // ---------------- 始める ----------------
        startCpu() {
            const s = this.cur(); if (!s) return; this.vsUnmount(); const L = CPU[Math.max(0, Math.min(CPU.length - 1, this.data().cpu == null ? 1 : this.data().cpu | 0))];
            this.vsBegin(s, C.deck(s.qs), { mode: 'cpu', seat: 0, names: ['あなた', `CPU・${L[0]}`], cpu: { sec: L[1], acc: L[2], i: 0, next: 0 } }, B.READY, this.vsSec());
        },
        vsBegin(set, deck, vs, ready, sec) {
            clearInterval(this._vt); const now = performance.now(); Object.assign(vs, { sec, size: deck.length, hp: [B.HP, B.HP], at: now + ready, end: now + ready + sec * 1000, shown: -1 });
            this.tab = 'battle'; this.net = vs.mode === 'net' ? { again: false, gone: false } : null;
            this.run = { set, deck, i: -1, ok: 0, miss: [], done: true, t: Date.now(), vs };
            this.el.dialog.hidden = true; this.page('quiz'); this.el.title.textContent = `⚔ ${set.icon || '📚'} ${set.name}`; this.el.count.textContent = '';
            const H = this.el.hud, side = (k, name) => `<div class="sv-side ${k}"><span class="sv-name"></span><b class="sv-n"></b><div class="sv-hp">${'<i></i>'.repeat(B.HP)}</div></div>`;
            H.innerHTML = `${side('me')}<div class="sv-time" role="timer"></div>${side('op')}<div class="sv-stage"><div class="sv-f me">${FIGHTER}</div><div class="sv-f op">${FIGHTER}</div></div>`;
            H.querySelector('.me .sv-name').textContent = vs.names[vs.seat]; H.querySelector('.op .sv-name').textContent = vs.names[1 - vs.seat];
            this.el.quiz.classList.add('vs', 'wait'); this.vsHp(); this.vsTick(); this._vt = setInterval(() => this.vsTick(), 100);
        },
        vsHp() { const v = this.run.vs; for (const [k, s] of [['me', v.seat], ['op', 1 - v.seat]]) { const e = this.el.hud.querySelector('.sv-side.' + k), n = v.hp[s]; e.querySelector('.sv-n').textContent = n; e.classList.toggle('low', n <= 3); e.querySelectorAll('.sv-hp i').forEach((x, i) => x.classList.toggle('on', i < n)); } },
        vsTick() {
            const R = this.run, v = R && R.vs; if (!v) { clearInterval(this._vt); return; } const now = performance.now(), T = this.el.hud.querySelector('.sv-time');
            if (now < v.at) { const n = Math.ceil((v.at - now) / 1000); if (n !== v.shown) { v.shown = n; T.textContent = n; snd('tick'); } return; }
            if (R.i < 0) { this.el.quiz.classList.remove('wait'); snd('start'); if (v.cpu) v.cpu.next = now + this.cpuSec(R.deck[0]) * 1000; this.next(); }
            const left = Math.max(0, Math.ceil((v.end - now) / 1000)); if (left !== v.shown) { v.shown = left; T.textContent = clock(left); T.classList.toggle('low', left <= 10); if (left <= 5 && left > 0) snd('tick'); }
            if (v.mode === 'net') { if (typeof socket === 'undefined' || !socket || socket.readyState !== WebSocket.OPEN) this.vsEnd(null, 'cut'); return; }
            while (v.cpu.next <= now && v.cpu.next < v.end) { // 🤖 画面が止まっていたときは、その間のぶんも
                const q = R.deck[v.cpu.i++ % R.deck.length], ok = Math.random() < v.cpu.acc; v.cpu.next += this.cpuSec(R.deck[v.cpu.i % R.deck.length]) * 1000 + (ok ? B.OK_MS : B.NG_MS);
                this.vsShow(1, ok, ok ? C.strike(v.hp, 1, q) : null); if (v.hp[0] <= 0) { this.vsEnd(1, 'ko'); return; }
            }
            if (now >= v.end) this.vsEnd(C.winner(v.hp), 'time');
        },
        cpuSec(q) { const v = this.run.vs; return v.cpu.sec * (q.opt ? 0.6 : 1 + 0.4 * (q.ans.length - 1)) * (0.75 + Math.random() * 0.5); },

        // ---------------- 答える ----------------
        vsAnswer(ins, shown) {
            const R = this.run, v = R.vs; R.done = true; this.el.show.disabled = true;
            if (v.mode === 'net') { v.ins = ins; v.dunno = shown; this.el.inp.querySelectorAll('input').forEach(x => { x.readOnly = true; }); this.el.inp.querySelectorAll('.st-opt').forEach(b => { b.disabled = true; }); if (!this.vsSend({ type: 'sb_ans', i: R.i, ins })) this.vsEnd(null, 'cut'); return; }
            const q = R.deck[R.i], ok = !!ins && C.judge(q, ins); this.vsDone(q, ins, ok, shown); this.vsShow(0, ok, ok ? C.strike(v.hp, 0, q) : null); if (v.hp[1] <= 0) this.vsEnd(0, 'ko');
        },
        vsDone(q, ins, ok, shown) { const R = this.run; this.grade(q, ok); this.showRes(q, ins, ok, shown); clearTimeout(this._nx); this._nx = setTimeout(() => { if (this.run === R) { this.el.show.disabled = false; this.next(); } }, ok ? B.OK_MS : B.NG_MS); },
        // 攻撃・回復の動き。数字だけ出す（クリティカルは大きく）
        vsShow(seat, ok, r) {
            const v = this.run.vs, me = seat === v.seat, H = this.el.hud, A = H.querySelector('.sv-f.' + (me ? 'me' : 'op')), D = H.querySelector('.sv-f.' + (me ? 'op' : 'me'));
            const play = (e, c) => { e.classList.remove('atk', 'hit', 'miss', 'crit'); void e.offsetWidth; e.classList.add(...c); }, pop = (e, t, c) => { const p = mk('b', 'sv-pop ' + c, t); e.appendChild(p); setTimeout(() => p.remove(), 900); };
            if (!ok) { play(A, ['miss']); return; }
            play(A, ['atk']); play(D, r.crit ? ['hit', 'crit'] : ['hit']); pop(D, r.dmg, r.crit ? 'crit' : ''); if (r.heal) pop(A, r.heal, 'heal'); if (!me) snd('error', { gap: 0 }); this.vsHp();
        },

        // ---------------- 終わり ----------------
        // win: 勝った席・-1 引き分け・null 通信が切れた。why: ko 体力が0・time 時間・left 相手が抜けた・cut 切れた
        vsEnd(win, why) {
            const R = this.run, v = R && R.vs; if (!v) return; clearInterval(this._vt); clearTimeout(this._nx); this.run = null; this.el.quiz.classList.remove('vs', 'wait'); this.el.show.disabled = false;
            const d = this.data(), me = v.hp[v.seat], op = v.hp[1 - v.seat], w = win === v.seat, n = R.ok + R.miss.length, E = this.el.end;
            if (win != null) { d.vs = d.vs || { n: 0, w: 0 }; d.vs.n++; if (w) d.vs.w++; this.save(); if (n && window.Meta) Meta.emit('study', 'result', { vs: true, win: w, draw: win < 0, mode: v.mode === 'net' ? 'online' : 'cpu', n, ok: R.ok }); }
            this.page('end'); E.innerHTML = ''; E.append(mk('h2', 'sv-end' + (w ? ' win' : ''), win == null ? '通信が切れました' : win < 0 ? '引き分け' : w ? '勝ち！' : '負け'), mk('p', 'st-pct', { ko: w ? '相手の体力を0にしました' : '体力が0になりました', time: win < 0 ? '時間切れ。体力が同じでした' : '時間切れ。体力の高いほうが勝ちです', left: '相手が抜けました', cut: 'この対戦は記録に入りません' }[why] || ''));
            const t = mk('div', 'sv-sum'); for (const [a, b] of [[v.names[v.seat], me], [v.names[1 - v.seat], op]]) { const x = mk('div'); x.append(mk('span', '', a), mk('b', '', b), mk('small', '', '残りの体力')); t.appendChild(x); } E.append(t, mk('p', '', `${R.ok} / ${n}問正解`));
            if (R.miss.length) { const L = mk('div', 'st-list'), seen = new Set(); L.appendChild(mk('b', 'st-lh', '間違えた問題')); R.miss.forEach(q => { if (!seen.has(q.q)) { seen.add(q.q); L.appendChild(this.row(q)); } }); E.appendChild(L); }
            const btns = mk('div', 'st-endbtns'), add = (x, c, fn) => { const b = mk('button', c, x); b.onclick = fn; btns.appendChild(b); return b; };
            if (v.mode === 'cpu') add('🔄 もう一度', 'bg-big', () => { this.run = null; this.vsBegin(R.set, C.deck(R.set.qs), { mode: 'cpu', seat: 0, names: v.names, cpu: Object.assign(v.cpu, { i: 0, next: 0 }) }, B.READY, v.sec); });
            else if (win != null) { const b = add('🔄 もう一度', 'bg-big sv-again', () => { if (this.vsSend({ type: 'sb_again' })) { b.disabled = true; b.textContent = '相手を待っています…'; } }); if (why === 'left') this.vsGone(); }
            add('⚔ 対戦の準備へ', 'bg-back', () => { this.vsQuit(); this.tab = 'battle'; this.toSetup(); }); E.appendChild(btns); snd(w ? 'win' : 'go', { gap: 0 });
        },
        vsGone() { const b = this.el.end.querySelector('.sv-again'); if (b) { b.disabled = true; b.textContent = '相手が抜けました'; } },
        // 途中でやめる・画面を閉じる・終わったあと離れる
        vsQuit() { clearInterval(this._vt); clearTimeout(this._nx); if (this.net) this.vsSend({ type: 'sb_leave' }); this.net = null; if (this.vsActive()) { const d = this.data(); d.vs = d.vs || { n: 0, w: 0 }; d.vs.n++; this.save(); this.run = null; } // 途中でやめたら負け
            if (this.el.quiz) { this.el.quiz.classList.remove('vs', 'wait'); this.el.show.disabled = false; } },

        // ---------------- サーバーから ----------------
        onBattle(d) {
            if (d.type === 'sb_start') {
                if (window.Lobby) Lobby.started(); if (window.RoomsUI) RoomsUI.close(); if (!this.isOpen()) this.open(); this.vsUnmount(); this.leave();
                const set = this.sets().find(s => s.id === d.set) || { id: d.set, name: '勉強', icon: '📚', qs: [] };
                this.vsBegin(set, d.deck.map(q => ({ q: q.q, ans: Array.from({ length: q.n }, () => []), ord: q.ord, opt: q.opt })), { mode: 'net', seat: d.seat, names: d.names }, d.ready, d.sec); return;
            }
            if (!this.net) return; const R = this.run, v = R && R.vs;
            if (d.type === 'sb_again') { const b = this.el.end.querySelector('.sv-again'); if (b && !b.disabled) b.textContent = '🔄 もう一度・相手が待っています'; return; }
            if (d.type === 'sb_gone') { if (!v) this.vsGone(); return; }
            if (!v || v.mode !== 'net') return;
            if (d.type === 'sb_end') { v.hp = d.hp; this.vsEnd(d.win, d.why); return; }
            if (d.type !== 'sb_res') return; v.hp = d.hp;
            if (d.seat === v.seat) { const q = R.deck[d.i]; q.ans = d.ans; this.vsDone(q, v.ins, d.ok, v.dunno); }
            this.vsShow(d.seat, d.ok, d);
        }
    });
})();
