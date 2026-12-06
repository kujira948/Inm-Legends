// =====================================================================
// 📊 アンケート（2026-12-06）: サイトを 開いたとき、まだ 答えていない アンケートを 1人 1回だけ 聞く
//   - サーバーが つないだとき { type: 'survey_state', done } を 送る → まだの ものを、ほかの 画面が 出ていないときに 出す
//   - 出したら この端末に 記録（inamu_survey）。とじても もう 聞かない。答えは サーバー（admin-tools.js）が その人の 記録に 残す
//   - 結果は 🛠 開発者のツールの「📊 アンケート」タブ
//   - えらべるものは サーバーの SURVEYS と そろえる
// =====================================================================
(function () {
    'use strict';
    const KEY = 'inamu_survey';
    const SURVEYS = [
        { id: 'fun1', q: 'どの世界が おもしろい？', sub: '3つまで えらんでね', max: 3, opts: ['king', 'farm', 'colony', 'deep', 'shogi', 'chess', 'mahjong', 'reversi', 'block', 'rhythm'] }
    ];
    const GAMES_OPEN = ['BoardGames', 'Mahjong', 'Reversi', 'BlockGame', 'TowerDefense', 'IdleFarm', 'RhythmGame', 'Colony', 'DeepWorld'];
    const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
    const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } };
    const mark = id => { try { const a = read(); a[id] = 1; localStorage.setItem(KEY, JSON.stringify(a)); } catch (e) {} };
    const sendWs = o => { try { if (typeof socket !== 'undefined' && socket && socket.readyState === WebSocket.OPEN) { socket.send(JSON.stringify(o)); return true; } } catch (e) {} return false; };

    const Survey = {
        SURVEYS, cur: null, picks: [], _t: 0,
        game(id) { const G = window.Hub && Hub.games && Hub.games[id]; return G ? { ic: G.icon, n: G.name } : { ic: '🎮', n: id }; },
        // 聞いてよいか（ほかの 画面・ガイド・遊んでいる 世界・アカウントの 画面が 出ていない）
        busy() {
            const menu = document.getElementById('menu'), pop = document.getElementById('hub-popup');
            if (!menu || menu.classList.contains('hidden')) return true;
            if (pop && !pop.classList.contains('hidden')) return true;
            if (window.Coach && Coach.isActive && Coach.isActive()) return true;
            if (typeof NameGate !== 'undefined' && NameGate.isOpen && NameGate.isOpen()) return true;
            if (window.Account && (!Account.info() || (Account.panel && !Account.panel.hidden))) return true;
            if (window.DM && DM.isOpen && DM.isOpen()) return true;
            return GAMES_OPEN.some(k => { try { return window[k] && window[k].isOpen && window[k].isOpen(); } catch (e) { return false; } });
        },
        onServer(d) {
            if (d.type === 'survey_state') {
                const done = new Set(d.done || []), local = read();
                if (local.off) return; // テスト用
                const S = SURVEYS.find(s => !done.has(s.id) && !local[s.id]);
                clearInterval(this._t); if (!S) return;
                let n = 0;
                this._t = setInterval(() => { n++; if (n > 600) { clearInterval(this._t); return; } if (n < 5 || this.busy()) return; clearInterval(this._t); if (!read()[S.id]) this.open(S); }, 500); // 少し まってから・あいたら 出す（5分まで）
            } else if (d.type === 'survey_res') {
                const m = document.getElementById('hub-popup');
                if (!m || m.dataset.kind !== 'survey') return;
                const note = m.querySelector('.sv-note'); if (note) { note.textContent = d.text || ''; note.classList.toggle('bad', !d.ok); }
                if (d.ok) { const b = m.querySelector('.sv-go'); if (b) b.disabled = true; setTimeout(() => { if (m.dataset.kind === 'survey') m.classList.add('hidden'); }, 1200); }
            }
        },
        open(S) {
            if (!window.Hub || !Hub.popup) return;
            this.cur = S; this.picks = []; mark(S.id); // 1回だけ（とじても もう 聞かない）
            const box = mk('div', 'sv-box');
            box.append(mk('b', 'sv-q', S.q), mk('div', 'sv-sub', S.sub));
            const grid = mk('div', 'sv-grid'), cnt = mk('div', 'sv-cnt'), go = mk('button', 'sv-go', '送る'), note = mk('div', 'sv-note');
            const upd = () => { cnt.textContent = `${this.picks.length} / ${S.max}`; go.disabled = !this.picks.length; grid.querySelectorAll('button').forEach(b => { const on = this.picks.includes(b.dataset.id); b.classList.toggle('on', on); b.querySelector('.sv-n').textContent = on ? String(this.picks.indexOf(b.dataset.id) + 1) : ''; }); };
            S.opts.forEach(id => {
                const g = this.game(id), b = mk('button', 'sv-opt'); b.dataset.id = id;
                b.append(mk('span', 'sv-ic', g.ic), mk('span', 'sv-name', g.n), mk('span', 'sv-n', ''));
                b.onclick = () => { const i = this.picks.indexOf(id); if (i >= 0) this.picks.splice(i, 1); else if (this.picks.length < S.max) this.picks.push(id); upd(); };
                grid.appendChild(b);
            });
            go.onclick = () => { if (!this.picks.length) return; if (!sendWs({ type: 'survey', id: S.id, picks: this.picks.slice() })) { note.textContent = '⚠ サーバーに つながっていません'; note.classList.add('bad'); } };
            const row = mk('div', 'sv-row'); row.append(cnt, go);
            box.append(grid, row, note); upd();
            const m = Hub.popup('📊 アンケート', '', box); if (m) m.dataset.kind = 'survey';
        }
    };
    window.Survey = Survey;
})();
