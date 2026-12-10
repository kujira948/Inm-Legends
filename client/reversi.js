// =====================================================================
// ⚫ リバーシの画面（2人）: CPUと対戦（よわい・ふつう・つよい）／同じ画面で交代／オンライン（部屋）
//   ルールは reversi-engine.js（ReversiEngine）
// =====================================================================
(function () {
    'use strict';
    const R = window.ReversiEngine;
    const CPU_JP = ['', 'とてもよわい', 'よわい', 'ふつう', 'つよい', 'さいきょう'];
    const RV_SAVE = 'inamu_rv_save'; // 💾 終わっていない 対局（2026-12-06）
    const snd = (g, k, o) => { try { if (window.SoundManager) SoundManager.sfx(g, k, o || {}); } catch (e) {} };

    const RV = {
        level: 3, myColor: 'random',
        mode: null, state: null, seats: [], mySeat: 0, cpuTimer: null, el: {},
        isOpen() { return !!(this.el.root && !this.el.root.hidden); },
        activityKey() { return 'reversi-' + (this.mode && this.mode !== 'online' ? this.mode : 'menu'); },

        init() {
            const root = document.createElement('div');
            root.id = 'rv-root'; root.className = 'mg-root'; root.hidden = true;
            root.innerHTML = `
                <div id="rv-setup" class="bg-panel">
                    <div id="rv-resume" class="bg-resume" hidden></div>
                    <h2>⚫ リバーシ</h2>
                    <div class="bg-rule">8×8の盤。相手の石をはさむと自分の色になる。打てるところがなければパス。最後に石の多いほうの勝ち。</div>
                    <div class="bg-row"><span class="bg-label">CPUの強さ</span>
                        <div class="bg-choice" id="rv-level"><button data-lv="1">とてもよわい</button><button data-lv="2">よわい</button><button data-lv="3">ふつう</button><button data-lv="4">つよい</button><button data-lv="5">さいきょう</button></div></div>
                    <div class="bg-row"><span class="bg-label">自分の色</span>
                        <div class="bg-choice" id="rv-color"><button data-c="black">⚫ 黒・先手</button><button data-c="white">⚪ 白・後手</button><button data-c="random">おまかせ</button></div></div>
                    <div class="bg-modes">
                        <div class="bg-mode"><button id="rv-btn-cpu" class="bg-big">🤖 CPUと対戦</button></div>
                        <div class="bg-mode"><button id="rv-btn-local" class="bg-big">👥 交代で遊ぶ</button></div>
                        <div class="bg-mode"><div class="bg-mode-title">🌐 部屋で対戦</div>
                            <div class="bg-note">部屋を作るか、一覧から入ります。2人そろって、作った人が「開始」を押すと始まります。色はくじ引きです。</div>
                            <div id="rv-lobby"></div></div>
                    </div>
                    <button id="rv-btn-close" class="bg-back">🏠 ホーム</button>
                </div>
                <div id="rv-game" hidden>
                    <div class="mg-top"><div class="mg-title" id="rv-title">⚫ リバーシ</div><div class="bg-top-btns"><button id="rv-btn-resign" title="投了する">🏳 投了</button><button id="rv-btn-exit" title="やめる">🚪</button></div></div>
                    <div id="rv-score"></div>
                    <div id="rv-board"></div>
                    <div id="rv-msg" class="mg-msg"></div>
                </div>
                <div id="rv-dialog" class="mg-dialog" hidden><div class="bg-panel" id="rv-dialog-body"></div></div>`;
            document.body.appendChild(root);
            const $ = id => root.querySelector('#' + id);
            this.el = { root, setup: $('rv-setup'), game: $('rv-game'), board: $('rv-board'), score: $('rv-score'), msg: $('rv-msg'), title: $('rv-title'), lobby: $('rv-lobby'), dialog: $('rv-dialog'), dialogBody: $('rv-dialog-body') };
            if (window.wideSetup) wideSetup(this.el.setup, '.bg-modes');
            $('rv-level').onclick = e => { const b = e.target.closest('button'); if (b) { this.level = +b.dataset.lv; this.renderSetup(); } };
            $('rv-color').onclick = e => { const b = e.target.closest('button'); if (b) { this.myColor = b.dataset.c; this.renderSetup(); } };
            $('rv-btn-cpu').onclick = () => this.startLocal('cpu');
            $('rv-btn-local').onclick = () => this.startLocal('local');
            $('rv-btn-close').onclick = () => this.close();
            $('rv-btn-exit').onclick = () => this.askExit();
            $('rv-btn-resign').onclick = () => this.askResign();
            this.el.board.addEventListener('click', e => { const c = e.target.closest('.rv-cell'); if (c) this.click(+c.dataset.i); });
            window.addEventListener('resize', () => { if (this.isOpen() && this.state) this.render(); });
        },
        open() {
            if (!this.el.root) this.init();
            closeOtherGames(this);
            this.el.root.hidden = false; this.el.setup.hidden = false; this.el.game.hidden = true;
            this.renderSetup();
            if (window.Lobby) Lobby.mount(this.el.lobby, 'reversi', { settings: () => ({}) });
        },
        close() {
            if (window.Lobby && Lobby.box === this.el.lobby) Lobby.unmount();
            if (this.mode === 'online') send({ type: 'xg_leave' });
            clearTimeout(this.cpuTimer);
            this.state = null; this.mode = null;
            if (this.el.root) this.el.root.hidden = true;
        },
        // 💾 終わっていない CPU・交代の 対局を おぼえておく（2026-12-06）
        loadSave() { try { const d = JSON.parse(localStorage.getItem(RV_SAVE) || 'null'); return d && d.state && d.state.winner === null ? d : null; } catch (e) { return null; } },
        saveLocal() {
            if (this.mode !== 'cpu' && this.mode !== 'local') return;
            try { const s = this.state; if (!s || s.winner !== null) localStorage.removeItem(RV_SAVE); else localStorage.setItem(RV_SAVE, JSON.stringify({ v: 1, at: Date.now(), mode: this.mode, seats: this.seats, mySeat: this.mySeat, level: this.level, state: Object.assign({}, s, { flipped: [] }) })); } catch (e) {}
        },
        resumeLocal() {
            const d = this.loadSave(); if (!d) return false;
            if (window.Lobby && Lobby.box === this.el.lobby) Lobby.unmount();
            this.mode = d.mode; this.seats = d.seats; this.mySeat = d.mySeat || 0; this.level = d.level || this.level;
            this.begin(d.state); this.say('💾 前回の つづきから'); return true;
        },
        renderResume() {
            const box = this.el.root.querySelector('#rv-resume'), d = this.loadSave(); box.hidden = !d; box.innerHTML = ''; if (!d) return;
            const info = document.createElement('div'); info.className = 'bg-resume-info'; info.textContent = `💾 終わっていない 対局（${d.mode === 'cpu' ? 'CPU' : '交代'}）`;
            const go = document.createElement('button'); go.className = 'bg-big bg-resume-go'; go.textContent = '▶ つづきから'; go.onclick = () => this.resumeLocal();
            const del = document.createElement('button'); del.className = 'bg-resume-del'; del.textContent = '🗑 すてる'; del.onclick = () => { try { localStorage.removeItem(RV_SAVE); } catch (e) {} this.renderResume(); };
            box.append(info, go, del);
        },
        renderSetup() {
            const r = this.el.root; this.renderResume();
            r.querySelectorAll('#rv-level button').forEach(b => b.classList.toggle('on', +b.dataset.lv === this.level));
            r.querySelectorAll('#rv-color button').forEach(b => b.classList.toggle('on', b.dataset.c === this.myColor));
        },
        startLocal(mode) {
            if (window.Lobby && Lobby.box === this.el.lobby) Lobby.unmount();
            this.mode = mode;
            const name = (document.getElementById('player-name') || {}).value || 'あなた';
            if (mode === 'cpu') {
                this.mySeat = this.myColor === 'black' ? 0 : this.myColor === 'white' ? 1 : (Math.random() < 0.5 ? 0 : 1);
                this.seats = [0, 1].map(i => i === this.mySeat ? { kind: 'me', name } : { kind: 'cpu', name: `CPU（${CPU_JP[this.level]}）` });
            } else { this.mySeat = 0; this.seats = [{ kind: 'human', name: '黒の人' }, { kind: 'human', name: '白の人' }]; }
            this.seats[this.mySeat].skin = window.Skins ? Skins.on('reversi') : null; // 🎨 自分の石は、つけているスキン
            this.begin(R.create());
        },
        begin(state) {
            this.state = state;
            this.el.setup.hidden = true; this.el.game.hidden = false; this.el.dialog.hidden = true;
            this.el.title.textContent = '⚫ リバーシ' + (this.mode === 'online' ? '（オンライン）' : this.mode === 'cpu' ? '（CPU）' : '（交代）');
            snd('ui', 'start');
            this.after();
        },
        myTurn() {
            const s = this.state;
            if (!s || s.winner !== null) return false;
            if (this.mode === 'local') return true;
            return s.turn === this.mySeat;
        },
        click(i) {
            if (!this.myTurn()) return;
            if (!R.legal(this.state).includes(i)) { this.say('そこには打てません。'); snd('ui', 'error'); return; }
            if (this.mode === 'online') { send({ type: 'xg_move', move: i }); this.say('送信中…'); return; }
            this.apply(i);
        },
        apply(i) {
            const t = R.play(this.state, i);
            if (!t) return;
            this.state = t;
            this._mvFresh = true;
            snd('rv', 'place', { gap: 0 }); // 🔊 石を置く「コトッ」→ ひっくり返る石の数だけ「カチッ」
            (t.flipped || []).slice(0, 8).forEach((_, k) => setTimeout(() => snd('rv', 'flip', { gap: 0 }), 90 + k * 45));
            this.after();
            this._mvFresh = false;
            try { const sk = (this.seats[t.board[i] - 1] || {}).skin, cell = this.el.board && this.el.board.children[i]; if (sk && window.Skins) { Skins.fx('reversi', sk, cell); (t.flipped || []).slice(0, 10).forEach((f, k) => setTimeout(() => Skins.fx('reversi', sk, this.el.board.children[f], 0.45), 90 + k * 45)); } } catch (e) {}
        },
        after() {
            const s = this.state;
            this.saveLocal(); // 💾 1手ごと（終わったら けす）
            this.render();
            if (s.winner !== null) { setTimeout(() => this.showResult(), 600); return; }
            if (s.passed) this.say(`${this.who(1 - s.turn)} は打てるところがないのでパス`);
            if (this.mode === 'cpu' && s.turn !== this.mySeat) {
                clearTimeout(this.cpuTimer);
                this.cpuTimer = setTimeout(() => { if (this.state !== s) return; const m = R.ai(s, this.level); if (m !== null) this.apply(m); }, 500);
            }
        },
        skinCls(seat) { const sk = (this.seats[seat] || {}).skin; return sk && window.Skins ? Skins.cls('reversi', sk) : ''; }, // 🎨 その席の石のスキン
        who(seat) { return (seat === 0 ? '⚫ ' : '⚪ ') + ((this.seats[seat] || {}).name || ''); },
        say(t) { this.el.msg.textContent = t || ''; },
        render() {
            const s = this.state, B = this.el.board;
            const size = Math.max(240, Math.min(window.innerWidth - 24, window.innerHeight - 170, 620));
            B.style.setProperty('--rv', size + 'px');
            const legal = this.myTurn() ? R.legal(s) : [];
            const flipped = new Set(s.flipped || []);
            B.innerHTML = '';
            for (let i = 0; i < 64; i++) {
                const c = document.createElement('div');
                c.className = 'rv-cell' + (legal.includes(i) ? ' rv-can' : '') + (s.last === i ? ' rv-last' : '');
                c.dataset.i = i;
                if (s.board[i]) { const d = document.createElement('div'); d.className = 'rv-disc ' + (s.board[i] === 1 ? 'rv-black' : 'rv-white') + (flipped.has(i) ? ' rv-flip' : '') + (this._mvFresh && s.last === i ? ' sk-mv' : '') + this.skinCls(s.board[i] - 1); c.appendChild(d); }
                if ([18, 21, 42, 45].includes(i)) { const st = document.createElement('i'); st.className = 'rv-star'; c.appendChild(st); }
                B.appendChild(c);
            }
            const [k, w] = R.count(s.board);
            this.el.score.innerHTML = '';
            [0, 1].forEach(seat => {
                const d = document.createElement('div');
                d.className = 'rv-player' + (s.turn === seat && s.winner === null ? ' on' : '');
                d.textContent = `${this.who(seat)}${seat === this.mySeat && this.mode !== 'local' ? '（あなた）' : ''}　${seat === 0 ? k : w}`;
                this.el.score.appendChild(d);
            });
            if (s.winner === null && !s.passed) this.say(this.myTurn() ? (this.mode === 'local' ? `${this.who(s.turn)} の番です` : 'あなたの番です') : `${this.who(s.turn)} が考えています…`);
            this.el.root.querySelector('#rv-btn-resign').disabled = s.winner !== null || (this.mode !== 'local' && this.mode !== 'online' && false);
        },
        dialog(title, text, buttons) {
            const body = this.el.dialogBody;
            body.innerHTML = '';
            const h = document.createElement('h3'); h.textContent = title; body.appendChild(h);
            if (text) { const p = document.createElement('p'); p.textContent = text; body.appendChild(p); }
            const row = document.createElement('div'); row.className = 'bg-choice';
            buttons.forEach(([t, fn]) => { const b = document.createElement('button'); b.textContent = t; b.onclick = () => { this.el.dialog.hidden = true; fn(); }; row.appendChild(b); });
            body.appendChild(row);
            this.el.dialog.hidden = false;
        },
        showResult() {
            const s = this.state; if (!s) return;
            const [k, w] = R.count(s.board);
            let title = s.winner === -1 ? '引き分け' : `${this.who(s.winner)} の勝ち！`;
            if (this.mode !== 'local' && window.Records && !s._recorded) { s._recorded = true; Records.add('reversi', { win: s.winner === this.mySeat, draw: s.winner === -1, mode: this.mode }); const cnt = R.count(s.board); if (window.Meta) Meta.emit('reversi', 'result', { win: s.winner === this.mySeat, draw: s.winner === -1, mode: this.mode, level: this.level, mine: cnt[this.mySeat], theirs: cnt[1 - this.mySeat] }); }
            if (this.mode !== 'local' && s.winner === this.mySeat) { title = '🏆 あなたの勝ち！'; snd('ui', 'win'); }
            else if (this.mode !== 'local' && s.winner === 1 - this.mySeat) snd('ui', 'lose');
            this.dialog(title, s.resigned !== undefined ? `${this.who(s.resigned)} が投了しました` : `⚫ ${k} － ${w} ⚪`, [
                ['🔁 もう一度', () => { if (this.mode === 'online') this.askExit(); else this.startLocal(this.mode); }], ['👀 盤を見る', () => {}], ['🚪 やめる', () => { if (this.mode === 'online') send({ type: 'xg_leave' }); this.state = null; this.mode = null; this.close(); }]]);
        },
        askResign() {
            const s = this.state; if (!s || s.winner !== null) return;
            this.dialog('投了しますか？', '', [['はい', () => {
                if (this.mode === 'online') { send({ type: 'xg_resign' }); return; }
                this.state = R.resign(s, this.mode === 'local' ? s.turn : this.mySeat); this.after();
            }], ['いいえ', () => {}]]);
        },
        askExit() {
            const go = () => {
                if (this.mode === 'online') send({ type: 'xg_leave' });
                clearTimeout(this.cpuTimer);
                this.state = null; this.mode = null;
                this.el.game.hidden = true; this.el.setup.hidden = false;
                this.renderSetup();
                if (window.Lobby) Lobby.mount(this.el.lobby, 'reversi', { settings: () => ({}) });
            };
            if (this.state && this.state.winner === null) this.dialog(this.mode === 'online' ? '対局を抜けますか？（負けになります）' : '対局をやめますか？', '', [['はい', go], ['いいえ', () => {}]]);
            else go();
        },
        // オンライン（server/extra-games-server.js）
        onServer(d) {
            switch (d.type) {
                case 'xg_start':
                    if (d.game !== 'reversi') return;
                    if (!this.el.root) this.init();
                    if (window.Lobby) { Lobby.started(); if (Lobby.box === this.el.lobby) Lobby.unmount(); }
                    closeOtherGames(this);
                    this.el.root.hidden = false;
                    this.mode = 'online'; this.mySeat = d.seat;
                    this.seats = d.names.map((nm, i) => ({ kind: 'online', name: nm, skin: (d.skins && d.skins[i]) || null })); // skin: その人の石のスキン
                    this.begin(d.state ? d.state : R.create()); // 💾 state があれば前回のつづき
                    this.say(`${d.state ? '💾 前回のつづきから！' : '対局開始！'} あなたは ${d.seat === 0 ? '⚫ 黒（先手）' : '⚪ 白（後手）'} です。`);
                    break;
                case 'xg_move':
                    if (this.mode !== 'online' || !this.state || d.game !== 'reversi') return;
                    this.apply(d.move);
                    break;
                case 'xg_end':
                    if (this.mode !== 'online' || !this.state || d.game !== 'reversi') return;
                    if (this.state.winner === null) { this.state = { ...this.state, winner: d.winner, resigned: d.loser }; this.after(); }
                    break;
                case 'xg_error':
                    if (this.mode === 'online') this.say(d.reason || 'できませんでした。');
                    break;
            }
        }
    };
    function send(o) { if (typeof socket !== 'undefined' && socket && socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(o)); }
    // ほかの世界の画面が開いていたら閉じる
    function closeOtherGames(me) {
        for (const n of ['BoardGames', 'Mahjong', 'Reversi', 'BlockGame', 'TowerDefense', 'IdleFarm', 'RhythmGame', 'Colony', 'DeepWorld', 'Wasure', 'Study']) {
            const g = window[n];
            if (g && g !== me && g.isOpen && g.isOpen()) g.close();
        }
        if (typeof cancelMatch === 'function' && typeof gameState !== 'undefined' && gameState.isMatching) cancelMatch();
    }
    window.closeOtherGames = closeOtherGames;
    // 🎲 アイコン: ⚫ ⚪ は、この盤で使っている石と同じ絵にする（styles.css の .rv-black・.rv-white と同じ色の付け方）
    (function discIcons() {
        if (!window.Icons || !Icons.setPicture) return;
        const make = stops => {
            const S = 96, c = document.createElement('canvas'); c.width = S; c.height = S;
            const x = c.getContext('2d'), r = S * 0.41, cx = S / 2, cy = S / 2 - S * 0.02, d = r * 2;
            const gx = cx - r + 0.35 * d, gy = cy - r + 0.3 * d, g = x.createRadialGradient(gx, gy, 0, gx, gy, 0.955 * d);
            stops.forEach(([p, col]) => g.addColorStop(p, col));
            x.shadowColor = 'rgba(0, 0, 0, 0.5)'; x.shadowOffsetY = S * 0.05; x.shadowBlur = S * 0.07;
            x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fillStyle = g; x.fill();
            return c.toDataURL();
        };
        try {
            Icons.setPicture('discB', make([[0, '#5a5a5a'], [0.6, '#111'], [1, '#000']]));
            Icons.setPicture('discW', make([[0, '#fff'], [0.55, '#e6e6e6'], [1, '#bdbdbd']]));
        } catch (e) {}
    })();

    window.Reversi = RV;
})();
