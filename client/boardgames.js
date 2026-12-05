// =====================================================================
// ♟ ☗ 将棋・チェスの画面（2人・3人・4人）
//   対戦方法: オンライン（部屋を作る・一覧から入る。作った人が開始、空いた席はCPU）／CPUと対戦／同じ画面で交代
//   ルールは boardgames-engine.js（BoardEngine）
// =====================================================================
(function () {
    'use strict';
    const E = window.BoardEngine;
    const GAME_JP = { chess: 'チェス', shogi: '将棋' };
    const SEAT_JP = ['下', '左', '上', '右'];
    const CHESS2_COLORS = ['#f5f5f5', '#222'];
    const MULTI_COLORS = ['#e74c3c', '#3498db', '#f1c40f', '#2ecc71'];
    const MULTI_COLOR_JP = ['赤', '青', '黄', '緑'];
    const CPU_JP = ['', 'とてもよわい', 'よわい', 'ふつう', 'つよい', 'さいきょう'];
    const SHOGI_HAND_ORDER = ['R', 'B', 'G', 'S', 'N', 'L', 'P'];

    const BG = {
        game: 'chess', n: 2,
        mode: null,          // 'online' | 'cpu' | 'local'
        state: null,
        seats: [],           // [{ kind: 'me'|'human'|'cpu'|'online', name, level }]
        mySeat: 0,           // オンライン・CPU戦での自分の席
        sel: null,           // 選んだ駒 { x, y } または { hand: 'P' }
        targets: [],         // 選んだ駒の指せる手
        cpuTimer: null,
        el: {},

        isOpen() { return !!(this.el.root && !this.el.root.hidden); },

        // ---------------- 画面づくり ----------------
        init() {
            const root = document.createElement('div');
            root.id = 'bg-root';
            root.hidden = true;
            root.innerHTML = `
                <div id="bg-setup" class="bg-panel">
                    <h2 id="bg-setup-title">チェス</h2>
                    <div id="bg-resume" class="bg-resume" hidden></div>
                    <div class="bg-row"><span class="bg-label">人数</span>
                        <div class="bg-choice" id="bg-n">
                            <button data-n="2">2人</button><button data-n="3">3人</button><button data-n="4">4人</button>
                        </div></div>
                    <div class="bg-row"><span class="bg-label">持ち時間</span>
                        <div class="bg-choice" id="bg-tc-main">
                            <button data-v="0">なし</button><button data-v="60">1分</button><button data-v="180">3分</button><button data-v="300">5分</button><button data-v="600">10分</button><button data-v="1800">30分</button>
                        </div></div>
                    <div class="bg-row"><span class="bg-label">秒読み・加算</span>
                        <div class="bg-choice" id="bg-tc-extra">
                            <button data-m="none" data-v="0">なし</button>
                            <button data-m="byoyomi" data-v="10">秒読み10秒</button><button data-m="byoyomi" data-v="30">秒読み30秒</button><button data-m="byoyomi" data-v="60">秒読み60秒</button>
                            <button data-m="increment" data-v="2">加算+2秒</button><button data-m="increment" data-v="5">加算+5秒</button><button data-m="increment" data-v="10">加算+10秒</button>
                        </div></div>
                    <div class="bg-note" id="bg-tc-note"></div>
                    <div class="bg-row"><span class="bg-label">CPUの強さ</span>
                        <div class="bg-choice" id="bg-cpu-level">
                            <button data-lv="1">とてもよわい</button><button data-lv="2">よわい</button><button data-lv="3">ふつう</button><button data-lv="4">つよい</button><button data-lv="5">さいきょう</button>
                        </div></div>
                    <div class="bg-rule" id="bg-rule"></div>
                    <div class="bg-modes">
                        <div class="bg-mode">
                            <div class="bg-mode-title">🌐 オンライン（部屋）</div>
                            <div class="bg-note">部屋を作るか、一覧から入ります。作った人が「開始」を押すと始まり、空いている席にはCPUが入ります。</div>
                            <div id="bg-lobby"></div>
                        </div>
                        <div class="bg-mode">
                            <button id="bg-btn-cpu" class="bg-big">🤖 CPUと対戦</button>
                            <div class="bg-note">自分1人と、ほかの席はすべてCPU。</div>
                        </div>
                        <div class="bg-mode">
                            <button id="bg-btn-local" class="bg-big">👥 交代で遊ぶ</button>
                            <div class="bg-note">1台の画面を回して指します。席ごとにCPUにもできます。</div>
                            <div id="bg-local-seats"></div>
                        </div>
                    </div>
                    <button id="bg-btn-close" class="bg-back">🏠 ホーム</button>
                </div>
                <div id="bg-game" hidden>
                    <div id="bg-top">
                        <div id="bg-title"></div>
                        <div id="bg-turn"></div>
                        <div class="bg-top-btns">
                            <button id="bg-btn-resign" title="投了する">🏳 投了</button>
                            <button id="bg-btn-exit" title="やめる">🚪</button>
                        </div>
                    </div>
                    <div id="bg-players"></div>
                    <div id="bg-arena"><div id="bg-hands-l" class="bg-hands-side"></div><div id="bg-board-wrap"><div id="bg-board"></div></div><div id="bg-hands-r" class="bg-hands-side"></div></div>
                    <div id="bg-hands"></div>
                    <div id="bg-msg"></div>
                </div>
                <div id="bg-dialog" hidden><div class="bg-panel" id="bg-dialog-body"></div></div>`;
            document.body.appendChild(root);
            const $ = id => root.querySelector('#' + id);
            this.el = { root, setup: $('bg-setup'), game: $('bg-game'), board: $('bg-board'), wrap: $('bg-board-wrap'), turn: $('bg-turn'), title: $('bg-title'),
                players: $('bg-players'), hands: $('bg-hands'), handsL: $('bg-hands-l'), handsR: $('bg-hands-r'), msg: $('bg-msg'), dialog: $('bg-dialog'), dialogBody: $('bg-dialog-body'),
                lobby: $('bg-lobby'), localSeats: $('bg-local-seats'), rule: $('bg-rule'), resume: $('bg-resume') };
            if (window.wideSetup) wideSetup(this.el.setup, '.bg-modes');
            this.cpuLevel = 3;
            this.tc = { main: 0, mode: 'none', extra: 0 };
            $('bg-tc-main').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; this.tc = E.normalizeTc({ ...this.tc, main: +b.dataset.v }); this.renderSetup(); });
            $('bg-tc-extra').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.disabled) return; this.tc = E.normalizeTc({ ...this.tc, mode: b.dataset.m, extra: +b.dataset.v }); this.renderSetup(); });
            this.clockTimer = setInterval(() => this.tickClock(), 250);
            $('bg-n').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; this.n = +b.dataset.n; this.renderSetup(); });
            $('bg-cpu-level').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; this.cpuLevel = +b.dataset.lv; this.renderSetup(); });
            $('bg-btn-cpu').onclick = () => this.startLocal('cpu');
            $('bg-btn-local').onclick = () => this.startLocal('local');
            $('bg-btn-close').onclick = () => this.close();
            $('bg-btn-resign').onclick = () => this.askResign();
            $('bg-btn-exit').onclick = () => this.askExit();
            this.el.board.addEventListener('click', e => { const c = e.target.closest('.bg-cell'); if (c) this.clickCell(+c.dataset.x, +c.dataset.y); });
            this.el.game.addEventListener('click', e => { const h = e.target.closest('.bg-hand-piece'); if (h) this.clickHand(h.dataset.t, +h.dataset.seat); });
            window.addEventListener('resize', () => { if (this.isOpen() && this.state) { this.layout(); this.render(); } });
            this.localKinds = ['human', 'human', 'human', 'human'];
        },

        open(game) {
            if (!this.el.root) this.init();
            if (typeof cancelMatch === 'function' && gameState && gameState.isMatching) cancelMatch(); // いなむーのマッチングは止める
            if (window.Mahjong && Mahjong.isOpen()) Mahjong.close();
            if (window.closeOtherGames) closeOtherGames(this);
            this.game = game;
            this.el.root.hidden = false;
            this.el.setup.hidden = false;
            this.el.game.hidden = true;
            this.renderSetup();
            this.mountLobby();
        },
        // オンラインの部屋の一覧（設定画面にいる間だけ）
        mountLobby() {
            if (window.Lobby) Lobby.mount(this.el.lobby, this.game, { settings: () => ({ n: this.n, tc: this.tc, level: this.cpuLevel }) });
        },
        unmountLobby() { if (window.Lobby && Lobby.box === this.el.lobby) Lobby.unmount(); },
        close() {
            this.unmountLobby();
            this.stopCpu();
            this.state = null;
            this.mode = null;
            if (this.el.root) this.el.root.hidden = true;
        },

        // 💾 終わっていない CPU・交代の 対局を おぼえておく（2026-12-06「テーブルゲーム系は 終わってない前回のデータを覚えて」）。ゲームごとに 1つ
        saveKey(g) { return 'inamu_bg_save_' + (g || this.game); },
        loadSave(g) { try { const d = JSON.parse(localStorage.getItem(this.saveKey(g)) || 'null'); return d && d.state && d.state.winner === null ? d : null; } catch (e) { return null; } },
        saveLocal() {
            if (this.mode !== 'cpu' && this.mode !== 'local') return;
            const s = this.state, k = this.saveKey();
            try {
                if (!s || s.winner !== null) { localStorage.removeItem(k); return; }
                const ck = this.clock ? { left: this.clock.left.map((v, i) => i === this.clock.seat ? Math.max(0, v - (Date.now() - this.clock.turnStart)) : v), seat: this.clock.seat } : null;
                localStorage.setItem(k, JSON.stringify({ v: 1, at: Date.now(), mode: this.mode, n: this.n, seats: this.seats, mySeat: this.mySeat, tc: this.tc, cpuLevel: this.cpuLevel, state: s, clock: ck }));
            } catch (e) {}
        },
        resumeLocal() {
            const d = this.loadSave(); if (!d) return false;
            this.unmountLobby(); this.mode = d.mode; this.n = d.n; this.seats = d.seats; this.mySeat = d.mySeat || 0; this.tc = d.tc || this.tc; this.cpuLevel = d.cpuLevel || this.cpuLevel;
            this.begin(d.state, d.clock ? { left: d.clock.left.slice(), seat: d.clock.seat, turnStart: Date.now() } : null);
            this.say('💾 前回の つづきから'); return true;
        },
        renderResume() {
            const box = this.el.resume, d = this.loadSave(); box.hidden = !d; box.innerHTML = ''; if (!d) return;
            const t = mk => { const b = document.createElement('button'); b.textContent = mk; return b; };
            const info = document.createElement('div'); info.className = 'bg-resume-info'; info.textContent = `💾 終わっていない 対局（${d.mode === 'cpu' ? 'CPU' : '交代'}・${d.n}人・${(d.state.ply || (d.state.log || []).length || 0) || ''}${d.state.ply || (d.state.log || []).length ? '手目' : ''}）`.replace('・）', '）');
            const go = t('▶ つづきから'); go.className = 'bg-big bg-resume-go'; go.onclick = () => this.resumeLocal();
            const del = t('🗑 すてる'); del.className = 'bg-resume-del'; del.onclick = () => { try { localStorage.removeItem(this.saveKey()); } catch (e) {} this.renderResume(); };
            box.append(info, go, del);
        },
        renderSetup() {
            const r = this.el.root;
            delete r.dataset.theme; this.renderResume();
            r.querySelector('#bg-setup-title').textContent = (this.game === 'chess' ? '♟ ' : '☗ ') + GAME_JP[this.game];
            r.querySelectorAll('#bg-n button').forEach(b => b.classList.toggle('on', +b.dataset.n === this.n));
            r.querySelectorAll('#bg-cpu-level button').forEach(b => b.classList.toggle('on', +b.dataset.lv === this.cpuLevel));
            r.querySelectorAll('#bg-tc-main button').forEach(b => b.classList.toggle('on', +b.dataset.v === this.tc.main));
            r.querySelectorAll('#bg-tc-extra button').forEach(b => {
                b.classList.toggle('on', b.dataset.m === this.tc.mode && (+b.dataset.v === this.tc.extra || b.dataset.m === 'none'));
                b.disabled = b.dataset.m === 'increment' && this.tc.main === 0; // 持ち時間なしでは加算は使えない
            });
            r.querySelector('#bg-tc-note').textContent = tcText(this.tc) + '。' + (E.clockOn(this.tc)
                ? (this.tc.mode === 'byoyomi' ? '持ち時間を使い切ったら、1手を秒読みの時間内に指す。' : this.tc.mode === 'increment' ? '1手指すたびに持ち時間が増える。' : '') + '時間切れは負け（3・4人はその人だけ脱落）。CPUの考える時間は数えない。'
                : '');
            this.el.rule.textContent = this.n === 2
                ? (this.game === 'chess' ? '8×8の盤・正式ルール（チェックメイトで勝ち。キャスリング・アンパッサン・プロモーションあり）' : '9×9の盤・正式ルール（詰みで勝ち。二歩・打ち歩詰め・千日手あり）')
                : `十字形の盤（${this.game === 'chess' ? '14×14' : '15×15'}）・${this.n}人で順番に指す。王を取られた人は脱落し、最後に残った人の勝ち。${this.game === 'shogi' ? '取った駒は持ち駒。自分以外の陣地に入ると成れる。' : 'ポーンは真ん中の線（8段目）でプロモーション。'}`;
            // 同じ画面で交代: 席ごとに人／CPU
            const ls = this.el.localSeats;
            ls.innerHTML = '';
            for (let i = 0; i < this.n; i++) {
                const row = document.createElement('div');
                row.className = 'bg-seat-row';
                const lab = document.createElement('span');
                lab.textContent = `${this.seatLabel(i)}`;
                const sel = document.createElement('select');
                ['human', 'cpu'].forEach(k => { const o = document.createElement('option'); o.value = k; o.textContent = k === 'human' ? '人' : 'CPU'; sel.appendChild(o); });
                sel.value = this.localKinds[i];
                sel.onchange = () => { this.localKinds[i] = sel.value; };
                row.append(lab, sel);
                ls.appendChild(row);
            }
        },
        seatLabel(i, n) {
            n = n || this.n;
            const pos = SEAT_JP[[0, 2][i] !== undefined && n === 2 ? [0, 2][i] : i];
            if (this.game === 'chess' && n === 2) return i === 0 ? '白（下）' : '黒（上）';
            if (n === 2) return i === 0 ? '先手（下）' : '後手（上）';
            return `${MULTI_COLOR_JP[i]}（${pos}）`;
        },
        // 「席の名前 + プレイヤー名」（名前がないときは席の名前だけ）
        // 🎨 その席の人のスキンの class（相手のスキンは、部屋の対戦でサーバーから届く）
        skinCls(i) { const sk = (this.seats[i] || {}).skin; return sk && window.Skins ? Skins.cls(this.game, sk) : ''; },
        who(i, n) { const nm = (this.seats[i] || {}).name; return this.seatLabel(i, n) + (nm ? ' ' + nm : ''); },
        seatColor(i) { return this.state && this.state.n === 2 ? (this.game === 'chess' ? CHESS2_COLORS[i] : '#c8a96b') : MULTI_COLORS[i]; },

        // ---------------- 対局の開始 ----------------
        startLocal(mode) {
            this.unmountLobby();
            this.mode = mode;
            const name = (document.getElementById('player-name') || {}).value || 'あなた';
            this.seats = [];
            for (let i = 0; i < this.n; i++) {
                if (mode === 'cpu') this.seats.push(i === 0 ? { kind: 'me', name } : { kind: 'cpu', name: `CPU（${CPU_JP[this.cpuLevel]}）`, level: this.cpuLevel });
                else this.seats.push(this.localKinds[i] === 'cpu' ? { kind: 'cpu', name: `CPU（${CPU_JP[this.cpuLevel]}）`, level: this.cpuLevel } : { kind: 'human', name: '' });
            }
            // 🎨 自分（交代で遊ぶときは1人目）の駒は、つけているスキン
            if (this.seats[0] && this.seats[0].kind !== 'cpu') this.seats[0].skin = (window.Skins ? Skins.on(this.game) : null);
            this.mySeat = 0;
            this.begin(E.create(this.game, this.n));
        },
        begin(state, clock) {
            this.state = state;
            if (this.mode !== 'online') this.clock = clock || (E.clockOn(this.tc) ? E.clockCreate(this.tc, state.n, Date.now()) : null);
            else this.clock = clock || null;
            this.sel = null; this.targets = [];
            this.el.setup.hidden = true;
            this.el.game.hidden = false;
            this.cell = 0;
            this.el.title.textContent = `${this.game === 'chess' ? '♟' : '☗'} ${GAME_JP[this.game]} ${this.n}人` + (this.mode === 'online' ? '（オンライン）' : this.mode === 'cpu' ? '（CPU）' : '（交代）') + (E.clockOn(this.tc) ? ` ⏱${tcText(this.tc)}` : '');
            this.render();
            this.afterMove();
        },

        // ---------------- 盤の表示 ----------------
        viewRot() {
            if (this.mode === 'local') return 0;
            return this.state.rot[this.mySeat] || 0;
        },
        render() {
            const s = this.state, N = s.N, k = this.viewRot();
            // マスの大きさは、始めたときと画面の大きさが変わったときだけ計算する（タッチや文字で盤がガタつかないように）
            const cell = this.cell || this.layout();
            const b = this.el.board;
            b.style.setProperty('--cell', cell + 'px');
            b.style.gridTemplateColumns = `repeat(${N}, ${cell}px)`;
            const skb = s.game === 'chess' && window.Skins ? Skins.on('chess') : null; // ♟ チェスは盤のスキン（自分の画面だけ）
            b.className = 'bg-board-' + s.game + (s.n === 2 ? ' bg-two' : '') + (skb ? ' skb-' + skb : '');
            this.el.root.dataset.theme = s.game; // 盤の見た目（チェス: 緑とクリーム、将棋: 木の盤）
            const tgt = new Map();
            this.targets.forEach(m => tgt.set(m.t[0] + ',' + m.t[1], m));
            const last = s.last;
            const checkK = [];
            for (let i = 0; i < s.n; i++) if (s.alive[i] && E.inCheck(s, i)) { const kp = E.kingPos(s, i); if (kp) checkK.push(kp.join(',')); }
            const frag = document.createDocumentFragment();
            for (let vy = 0; vy < N; vy++) for (let vx = 0; vx < N; vx++) {
                const [x, y] = rotP(vx, vy, k, N); // 画面のマス → 盤のマス
                const d = document.createElement('div');
                d.className = 'bg-cell';
                if (!s.valid[y * N + x]) { d.classList.add('bg-void'); frag.appendChild(d); continue; }
                d.dataset.x = x; d.dataset.y = y;
                if (s.game === 'chess') { d.classList.add((x + y) % 2 ? 'bg-dark' : 'bg-light'); if (skb) d.style.backgroundPosition = `${-(vx % 4) * cell}px ${-(vy % 4) * cell}px`; } // 絵は4マスぶん。マスごとに場所をずらす
                else if (s.game === 'shogi' && s.n > 2) {
                    // 3・4人の将棋: 各自の陣地（腕）にうすく色をつける
                    const arm = s.arm;
                    const zoneOf = (x < arm) ? 1 : (x >= N - arm) ? 3 : (y < arm) ? 2 : (y >= N - arm) ? 0 : -1;
                    const seat = s.rot.indexOf(zoneOf);
                    if (seat >= 0) d.style.background = `color-mix(in srgb, ${MULTI_COLORS[seat]} 14%, #e3c27a)`;
                }
                if (this.sel && !this.sel.hand && this.sel.x === x && this.sel.y === y) d.classList.add('bg-sel');
                if (last && ((last.f && last.f[0] === x && last.f[1] === y) || (last.t[0] === x && last.t[1] === y))) d.classList.add('bg-last');
                if (checkK.includes(x + ',' + y)) d.classList.add('bg-check');
                // チェス2人: 盤のふちに座標（a〜h・1〜8）
                if (s.game === 'chess' && s.n === 2) {
                    if (vx === 0) { const c = document.createElement('span'); c.className = 'bg-coord bg-coord-rank'; c.textContent = String(N - y); d.appendChild(c); }
                    if (vy === N - 1) { const c = document.createElement('span'); c.className = 'bg-coord bg-coord-file'; c.textContent = 'abcdefgh'[x]; d.appendChild(c); }
                }
                // 将棋2人: 星（3・6本目の線が交わるところ）
                if (s.game === 'shogi' && s.n === 2 && (vx === 2 || vx === 5) && (vy === 2 || vy === 5)) { const st = document.createElement('span'); st.className = 'bg-star'; d.appendChild(st); }
                const p = s.board[y * N + x];
                if (p) {
                    const pe = document.createElement('div');
                    pe.className = 'bg-piece bg-piece-' + s.game + (s.game === 'chess' ? '' : this.skinCls(p.o)); // 🎨 駒は持ち主のスキン（チェスは盤のスキンなので、駒はそのまま）
                    const skn = s.game === 'chess' ? skb : (this.seats[p.o] || {}).skin;
                    if (skn && this._mvFresh && last && last.t[0] === x && last.t[1] === y) { pe.classList.add('sk-mv'); if (s.game === 'chess') pe.classList.add('skm-' + skn); } // ✨ スキンの動き
                    pe.textContent = E.label(s, p) + (s.game === 'chess' ? '\uFE0E' : ''); // ♟ が絵文字にならないように
                    const ang = ((s.rot[p.o] - k + 4) % 4) * 90;
                    if (s.game === 'shogi') {
                        pe.style.transform = `rotate(${ang}deg)`;
                        if (p.pr) pe.classList.add('bg-promoted');
                        if (s.n > 2) pe.style.boxShadow = `inset 0 -4px 0 ${MULTI_COLORS[p.o]}`;
                    } else {
                        if (s.n === 2) pe.classList.add(p.o === 0 ? 'bg-cw' : 'bg-cb');
                        else pe.style.color = this.seatColor(p.o);
                    }
                    d.appendChild(pe);
                }
                if (tgt.has(x + ',' + y)) d.classList.add(p ? 'bg-target-cap' : 'bg-target');
                frag.appendChild(d);
            }
            b.innerHTML = '';
            b.appendChild(frag);
            this._mvFresh = false;
            this.renderPlayers();
            this.renderHands();
            this.renderTurn();
            this.renderClocks();
        },
        renderPlayers() {
            const s = this.state, P = this.el.players;
            P.innerHTML = '';
            for (let i = 0; i < s.n; i++) {
                const d = document.createElement('div');
                d.className = 'bg-player' + (s.turn === i && s.winner === null ? ' bg-player-turn' : '') + (!s.alive[i] && s.n > 2 ? ' bg-player-out' : '');
                const dot = document.createElement('span');
                dot.className = 'bg-dot';
                dot.style.background = this.seatColor(i);
                const nm = document.createElement('span');
                const seat = this.seats[i] || {};
                nm.textContent = `${this.seatLabel(i, s.n)} ${seat.name || ''}${(this.mode !== 'local' && i === this.mySeat) ? '（あなた）' : ''}${!s.alive[i] && s.n > 2 ? ' ✖脱落' : ''}`;
                d.append(dot, nm);
                if (this.clock && seat.kind !== 'cpu' && !seat.bot) {
                    const ck = document.createElement('span');
                    ck.className = 'bg-clock';
                    ck.dataset.seat = i;
                    d.appendChild(ck);
                }
                P.appendChild(d);
            }
        },
        // 盤の大きさ（画面に収まるように）。将棋は横が広ければ持ち駒の台を盤の左右に置く
        layout() {
            const s = this.state;
            if (!s) return 20;
            const vw = window.innerWidth, vh = window.innerHeight;
            const shogi = s.game === 'shogi';
            const wide = shogi && vw >= 640;
            this.wideHands = wide;
            const sideW = wide ? Math.round(Math.min(190, Math.max(110, vw * 0.17))) : 0;
            this.el.game.style.setProperty('--side', sideW + 'px');
            const topH = this.el.game.querySelector('#bg-top').offsetHeight + Math.max(this.el.players.offsetHeight, s.n > 2 ? 80 : 40);
            const handsH = shogi && !wide ? s.n * 52 + 8 : 0;
            const frame = shogi && s.n === 2 ? 40 : 8;
            const availH = vh - topH - 52 - handsH - frame - 24;
            const availW = vw - 24 - (wide ? sideW * 2 + 28 : 0) - frame;
            this.cell = Math.max(16, Math.floor(Math.min(availW, availH) / s.N));
            this.el.game.style.setProperty('--hp', Math.max(30, Math.min(56, Math.round(this.cell * 0.92))) + 'px');
            return this.cell;
        },
        renderHands() {
            const s = this.state, H = this.el.hands, L = this.el.handsL, R = this.el.handsR;
            H.innerHTML = ''; L.innerHTML = ''; R.innerHTML = '';
            if (s.game !== 'shogi') { H.hidden = true; L.hidden = R.hidden = true; return; }
            const wide = this.wideHands;
            H.hidden = wide; L.hidden = R.hidden = !wide;
            const k = this.viewRot();
            for (let i = 0; i < s.n; i++) {
                if (!s.alive[i]) continue;
                const row = document.createElement('div');
                row.className = 'bg-hand-row bg-komadai';
                // 画面の下・右の人は右の台、上・左の人は左の台
                const pos = ((s.rot[i] - k) % 4 + 4) % 4;
                if (wide) (pos === 0 || pos === 3 ? R : L).appendChild(row); else H.appendChild(row);
                const lab = document.createElement('span');
                lab.className = 'bg-hand-label';
                lab.style.borderColor = this.seatColor(i);
                lab.textContent = `${this.seatLabel(i, s.n)}の持ち駒:`;
                row.appendChild(lab);
                const h = s.hands[i];
                let any = false;
                SHOGI_HAND_ORDER.forEach(t => {
                    if (!h[t]) return;
                    any = true;
                    const b = document.createElement('button');
                    b.className = 'bg-hand-piece' + (this.sel && this.sel.hand === t && this.sel.seat === i ? ' bg-sel' : '') + this.skinCls(i);
                    b.dataset.t = t; b.dataset.seat = i;
                    b.textContent = E.SHOGI_NAME[t];
                    if (h[t] > 1) { const c = document.createElement('span'); c.className = 'bg-hand-count'; c.textContent = h[t]; b.appendChild(c); }
                    row.appendChild(b);
                });
                if (!any) { const e = document.createElement('span'); e.className = 'bg-hand-none'; e.textContent = 'なし'; row.appendChild(e); }

            }
        },
        renderTurn() {
            const s = this.state;
            let t;
            if (s.winner !== null) t = s.winner === -1 ? `引き分け（${s.reason}）` : `🏆 ${this.who(s.winner, s.n)} の勝ち！（${s.reason}）`;
            else {
                const who = this.seats[s.turn] || {};
                t = `${this.who(s.turn, s.n)} の番`;
                if (this.isMyTurn()) t = '▶ あなたの番です' + (this.mode === 'local' ? `（${this.seatLabel(s.turn, s.n)}）` : '');
                if (who.kind === 'cpu' || who.bot) t += ' 🤖 考え中…';
                if (s.n === 2 && E.inCheck(s, s.turn)) t += s.game === 'chess' ? '　⚠ チェック！' : '　⚠ 王手！';
            }
            this.el.turn.textContent = t;
            this.el.root.querySelector('#bg-btn-resign').disabled = s.winner !== null || !this.canResign();
        },
        say(t) { this.el.msg.textContent = t || ''; },

        // ---------------- 操作 ----------------
        isMyTurn() {
            const s = this.state;
            if (!s || s.winner !== null) return false;
            const seat = this.seats[s.turn] || {};
            if (this.mode === 'local') return seat.kind === 'human';
            return s.turn === this.mySeat && (seat.kind === 'me' || seat.kind === 'online');
        },
        canResign() {
            if (this.mode === 'local') return this.isMyTurn();
            return this.state.alive[this.mySeat];
        },
        clickCell(x, y) {
            const s = this.state;
            if (!this.isMyTurn()) return;
            const tm = this.targets.filter(m => m.t[0] === x && m.t[1] === y);
            if (tm.length) { this.choose(tm); return; }
            const p = s.board[y * s.N + x];
            if (p && p.o === s.turn) {
                this.sel = { x, y };
                this.targets = E.legalMoves(s).filter(m => m.f && m.f[0] === x && m.f[1] === y);
                if (!this.targets.length) this.say('その駒は動かせません。');
                else this.say('');
            } else { this.sel = null; this.targets = []; }
            this.render();
        },
        clickHand(t, seat) {
            const s = this.state;
            if (!this.isMyTurn() || seat !== s.turn) return;
            this.sel = { hand: t, seat };
            this.targets = E.legalMoves(s).filter(m => m.d === t);
            this.say(this.targets.length ? `${E.SHOGI_NAME[t]}を打つ場所を選んでください。` : 'そこには打てません。');
            this.render();
        },
        // 同じマスに複数の手（成る・成らない／プロモーション）があるときは選ぶ
        choose(ms) {
            if (ms.length === 1) { this.submit(ms[0]); return; }
            const body = this.el.dialogBody;
            body.innerHTML = '';
            const h = document.createElement('h3');
            h.textContent = this.state.game === 'chess' ? 'プロモーション' : '成りますか？';
            body.appendChild(h);
            const row = document.createElement('div');
            row.className = 'bg-choice';
            const name = m => this.state.game === 'chess' ? ({ Q: '♛ クイーン', R: '♜ ルーク', B: '♝ ビショップ', N: '♞ ナイト' })[m.pr] : (m.pr ? '成る' : '成らない');
            ms.forEach(m => { const b = document.createElement('button'); b.textContent = name(m); b.onclick = () => { this.el.dialog.hidden = true; this.submit(m); }; row.appendChild(b); });
            body.appendChild(row);
            const c = document.createElement('button'); c.className = 'bg-back'; c.textContent = 'やめる'; c.onclick = () => { this.el.dialog.hidden = true; };
            body.appendChild(c);
            this.el.dialog.hidden = false;
        },
        submit(m) {
            this.sel = null; this.targets = [];
            if (this.mode === 'online') {
                // サーバーが確かめてから全員に配る（自分の画面にもサーバーから届いたときに反映）
                if (socket && socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: 'bg_move', move: m }));
                this.say('送信中…');
                this.render();
                return;
            }
            this.applyMove(m);
        },
        applyMove(m, clockMsg) {
            const legal = E.findLegal(this.state, m);
            if (!legal) { this.say('その手は指せません。'); this.render(); return; }
            const before = this.state;
            this.state = E.play(this.state, legal);
            // 🔊 駒を置く音（将棋は「パチッ」・チェスは「コトッ」。取ったら2回・王手は鐘）
            try {
                const cnt = st => st.board.filter(Boolean).length, cap = cnt(this.state) < cnt(before);
                const sfx = k => window.SoundManager && SoundManager.sfx('bg', k, { gap: 0 });
                sfx(before.game === 'shogi' ? (cap ? 'shogiCap' : 'shogi') : (cap ? 'chessCap' : 'chess'));
                const t = this.state.turn; if (this.state.winner === null && this.state.alive[t] && E.inCheck(this.state, t)) setTimeout(() => sfx('check'), 120);
            } catch (e) {}
            if (this.mode === 'online') { if (clockMsg) this.setClockFromServer(clockMsg); }
            else if (this.clock) {
                // CPUが考えた時間は数えない
                const now = Date.now();
                const c = (this.seats[before.turn] || {}).kind === 'cpu' ? { ...this.clock, turnStart: now } : this.clock;
                this.clock = E.clockAfterMove(this.tc, c, this.state.turn, now);
            }
            this.announce(before, this.state);
            this._mvFresh = true; // ✨ 次に描くとき、置いた駒に動きを付ける
            this.render();
            try { const sk = before.game === 'chess' ? Skins.on('chess') : (this.seats[before.turn] || {}).skin, t = legal.t; if (sk && window.Skins && t) Skins.fx(before.game, sk, this.el.board.querySelector(`.bg-cell[data-x="${t[0]}"][data-y="${t[1]}"]`)); } catch (e) {}
            this.afterMove();
        },
        setClockFromServer(c) { this.clock = c ? { left: c.left.slice(), seat: c.seat, turnStart: Date.now() } : null; },
        // 残り時間の表示（0.25秒ごと）。CPU戦・交代は、時間切れもここで決める
        tickClock() {
            if (!this.isOpen() || !this.state || !this.clock) return;
            const s = this.state;
            if (s.winner === null && this.mode !== 'online') {
                const seat = this.seats[this.clock.seat] || {};
                if (seat.kind === 'cpu') this.clock = { ...this.clock, turnStart: Date.now() }; // CPUの番は時計を止める
                else if (Date.now() > E.clockDeadline(this.tc, this.clock)) { this.timeUp(this.clock.seat); return; }
            }
            this.renderClocks();
        },
        timeUp(seat) {
            const before = this.state;
            this.state = E.resign(this.state, seat, '時間切れ');
            const now = Date.now();
            this.clock = E.clockSwitch(this.clock, this.state.turn, now);
            this.clock.left = this.clock.left.slice(); this.clock.left[seat] = 0;
            this.sel = null; this.targets = [];
            this.announce(before, this.state);
            this.say(`⏱ ${this.who(seat, this.state.n)} が時間切れ！`);
            this.render();
            this.afterMove();
        },
        renderClocks() {
            if (!this.clock || !this.state) return;
            const now = Date.now(), s = this.state;
            const frozen = s.winner !== null;
            this.el.players.querySelectorAll('.bg-clock').forEach(el => {
                const i = +el.dataset.seat;
                const c = frozen ? { ...this.clock, turnStart: now } : this.clock;
                const v = E.clockView(this.tc, c, i, now);
                const txt = v.byo !== null && v.ms <= 0 ? `秒読み ${Math.ceil(v.byo / 1000)}` : fmtClock(v.ms);
                const low = (v.byo !== null && v.ms <= 0 ? v.byo : v.ms) <= 10000 && s.alive[i] && !frozen;
                if (el.textContent !== '⏱' + txt) el.textContent = '⏱' + txt;
                el.classList.toggle('bg-clock-low', low);
                el.classList.toggle('bg-clock-run', !frozen && this.clock.seat === i && s.alive[i]);
            });
        },
        announce(before, after) {
            const out = [];
            for (let i = 0; i < after.n; i++) if (before.alive[i] && !after.alive[i] && after.n > 2) out.push(`${this.who(i, after.n)} が脱落！`);
            this.say(out.join(' '));
        },
        afterMove() {
            const s = this.state;
            if (!s) return;
            this.saveLocal(); // 💾 1手ごと（終わったら けす）
            if (s.winner !== null) { this.showResult(); return; }
            const seat = this.seats[s.turn] || {};
            if (seat.kind === 'cpu') this.runCpu();
        },
        runCpu() {
            this.stopCpu();
            const s = this.state, lv = (this.seats[s.turn] || {}).level || 2;
            this.cpuTimer = setTimeout(() => {
                if (this.state !== s) return;
                const m = E.aiMove(s, lv);
                if (!m) { this.state = E.resign(s, s.turn, '指せる手がない'); this.render(); this.afterMove(); return; }
                this.applyMove(m);
            }, 450);
        },
        stopCpu() { if (this.cpuTimer) { clearTimeout(this.cpuTimer); this.cpuTimer = null; } },

        // ---------------- 投了・終わり ----------------
        confirm(text, yes) {
            const body = this.el.dialogBody;
            body.innerHTML = '';
            const p = document.createElement('p'); p.textContent = text; body.appendChild(p);
            const row = document.createElement('div'); row.className = 'bg-choice';
            const y = document.createElement('button'); y.textContent = 'はい'; y.onclick = () => { this.el.dialog.hidden = true; yes(); };
            const n = document.createElement('button'); n.textContent = 'いいえ'; n.onclick = () => { this.el.dialog.hidden = true; };
            row.append(y, n); body.appendChild(row);
            this.el.dialog.hidden = false;
        },
        askResign() {
            if (!this.state || this.state.winner !== null) return;
            this.confirm('投了しますか？', () => {
                if (this.mode === 'online') { if (socket && socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: 'bg_resign' })); return; }
                const seat = this.mode === 'local' ? this.state.turn : this.mySeat;
                const before = this.state;
                this.state = E.resign(this.state, seat, '投了');
                if (this.clock) this.clock = E.clockSwitch(this.clock, this.state.turn, Date.now());
                this.announce(before, this.state);
                this.render();
                this.afterMove();
            });
        },
        askExit() {
            const playing = this.state && this.state.winner === null;
            const go = () => {
                if (this.mode === 'online' && socket && socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: 'bg_leave' }));
                this.stopCpu();
                this.state = null;
                this.el.game.hidden = true;
                this.el.setup.hidden = false;
                this.mode = null;
                this.renderSetup();
                this.mountLobby();
            };
            if (playing) this.confirm(this.mode === 'online' ? '対局を抜けますか？（投了あつかいになります）' : '対局をやめますか？', go); else go();
        },
        showResult() {
            this.stopCpu();
            const s = this.state;
            const body = this.el.dialogBody;
            body.innerHTML = '';
            const h = document.createElement('h3');
            const meWin = this.mode !== 'local' && s.winner === this.mySeat;
            try { if (window.SoundManager && !s._sounded) { s._sounded = true; SoundManager.sfx('ui', this.mode === 'local' || meWin ? 'win' : s.winner === -1 ? 'close' : 'lose', { gap: 0 }); } } catch (e) {}
            if (this.mode !== 'local' && window.Records && !s._recorded) { s._recorded = true; Records.add(this.game, { win: meWin, draw: s.winner === -1, mode: this.mode }); if (window.Meta) Meta.emit(this.game, 'result', { win: meWin, draw: s.winner === -1, mode: this.mode, n: s.n, level: this.cpuLevel, ply: s.ply }); }
            h.textContent = s.winner === -1 ? '引き分け' : (this.mode === 'local' ? `${this.seatLabel(s.winner, s.n)} の勝ち！` : (meWin ? '🏆 あなたの勝ち！' : `${this.who(s.winner, s.n)} の勝ち`));
            const p = document.createElement('p'); p.textContent = s.reason || '';
            const row = document.createElement('div'); row.className = 'bg-choice';
            const again = document.createElement('button'); again.textContent = 'もう一度';
            again.onclick = () => { this.el.dialog.hidden = true; if (this.mode === 'online') this.askExit(); else this.startLocal(this.mode); };
            const ok = document.createElement('button'); ok.textContent = '盤を見る';
            ok.onclick = () => { this.el.dialog.hidden = true; };
            const quit = document.createElement('button'); quit.textContent = '🚪 やめる';
            quit.onclick = () => { this.el.dialog.hidden = true; if (this.mode === 'online' && socket && socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: 'bg_leave' })); this.stopCpu(); this.state = null; this.mode = null; this.close(); };
            again.textContent = '🔁 もう一度'; ok.textContent = '👀 盤を見る';
            row.append(again, ok, quit);
            body.append(h, p, row);
            this.el.dialog.hidden = false;
            this.renderTurn();
        },

        // ---------------- オンライン ----------------
        // サーバーからのメッセージ（main.js の handleServerMessage から呼ばれる）
        onServer(d) {
            switch (d.type) {
                case 'bg_start': {
                    if (!this.el.root) this.init();
                    if (window.Lobby) { Lobby.started(); this.unmountLobby(); }
                    this.el.root.hidden = false;
                    this.game = d.game; this.n = d.n;
                    this.mode = 'online';
                    this.mySeat = d.seat;
                    this.seats = d.names.map((nm, i) => ({ kind: 'online', name: nm, bot: !!(d.cpu && d.cpu[i]), skin: (d.skins && d.skins[i]) || null })); // bot: サーバーが指すCPU・skin: その人のスキン
                    this.tc = E.normalizeTc(d.tc);
                    this.begin(d.state ? d.state : E.create(d.game, d.n), d.clock ? { left: d.clock.left.slice(), seat: d.clock.seat, turnStart: Date.now() } : null); // 💾 state があれば前回のつづき
                    this.say(`${d.state ? '💾 前回のつづきから！' : '対局開始！'} あなたは ${this.seatLabel(d.seat, d.n)} です。`);
                    break;
                }
                case 'bg_move':
                    if (this.mode !== 'online' || !this.state) return;
                    this.applyMove(d.move, d.clock);
                    break;
                case 'bg_resign':
                    if (this.mode !== 'online' || !this.state) return;
                    { const before = this.state; this.state = E.resign(this.state, d.seat, d.reason || '投了'); if (d.clock) this.setClockFromServer(d.clock);
                      this.announce(before, this.state); if (d.reason === '時間切れ') this.say(`⏱ ${this.who(d.seat, this.state.n)} が時間切れ！`);
                      this.render(); this.afterMove(); }
                    break;
                case 'bg_error':
                    this.say(d.reason || 'その手は指せません。');
                    if (this.state) this.render();
                    break;
            }
        }
    };

    // 時間の決まりの文（例: 3分＋秒読み30秒）
    function tcText(tc) {
        if (!E.clockOn(tc)) return '時間制限なし';
        const m = tc.main ? (tc.main >= 60 ? tc.main / 60 + '分' : tc.main + '秒') : '持ち時間なし';
        return m + (tc.mode === 'byoyomi' ? `＋秒読み${tc.extra}秒` : tc.mode === 'increment' ? `＋1手ごとに${tc.extra}秒加算` : '');
    }
    function fmtClock(ms) {
        const t = Math.ceil(ms / 1000);
        return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0');
    }
    function rotP(x, y, k, N) { for (let i = 0; i < k; i++) [x, y] = [N - 1 - y, x]; return [x, y]; }

    // 🎲 アイコン: 将棋とチェスのアイコンは、この盤で使っている駒と同じ絵にする
    //   色・形・字は styles.css の .bg-piece-shogi（五角形・木の色・「王」）と .bg-piece-chess.bg-cw（白の ♟）と同じ
    function pieceIcons() {
        if (!window.Icons || !Icons.setPicture) return;
        try {
            // ☗ 将棋の駒
            const W = 84, H = 96, c = document.createElement('canvas'); c.width = W; c.height = H;
            const x = c.getContext('2d');
            x.beginPath(); [[0.5, 0], [0.88, 0.18], [1, 1], [0, 1], [0.12, 0.18]].forEach(([u, v], i) => i ? x.lineTo(u * W, v * H) : x.moveTo(u * W, v * H)); x.closePath();
            const g = x.createLinearGradient(W * 0.46, 0, W * 0.54, H); g.addColorStop(0, '#fcebc4'); g.addColorStop(0.7, '#f2d39a'); g.addColorStop(1, '#e3bb75');
            x.fillStyle = g; x.fill();
            x.fillStyle = '#1b120c'; x.font = `${Math.round(W * 0.5 / 0.82)}px "Yuji Syuku", "Hiragino Mincho ProN", "Yu Mincho", serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
            x.fillText('王', W / 2, H * 0.6);
            Icons.setPicture('shogi', c.toDataURL());
            // ♟ チェスの駒（白）
            const S = 96, d = document.createElement('canvas'); d.width = S; d.height = S;
            const y = d.getContext('2d'), fs = S * 0.92;
            y.font = `${fs}px "Segoe UI Symbol", "DejaVu Sans", "Noto Sans Symbols2", serif`; y.textAlign = 'center'; y.textBaseline = 'middle';
            y.shadowColor = 'rgba(0, 0, 0, 0.35)'; y.shadowOffsetY = S * 0.04; y.shadowBlur = S * 0.02;
            y.lineWidth = fs * 0.044; y.strokeStyle = '#222'; y.lineJoin = 'round'; Icons.rawText(y, '\u265F\uFE0E', S / 2, S * 0.53, true);
            y.shadowColor = 'transparent'; y.fillStyle = '#f9f9f9'; Icons.rawText(y, '\u265F\uFE0E', S / 2, S * 0.53);
            Icons.setPicture('pawn', trimSquare(d));
        } catch (e) {}
    }
    // 字のまわりのすき間を切って、正方形の画像にする（チェスの駒の字は、まわりのすき間が大きいので）
    function trimSquare(c) {
        const x = c.getContext('2d'), { width: w, height: h } = c, a = x.getImageData(0, 0, w, h).data;
        let x0 = w, y0 = h, x1 = -1, y1 = -1;
        for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) if (a[(yy * w + xx) * 4 + 3] > 8) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (yy < y0) y0 = yy; if (yy > y1) y1 = yy; }
        if (x1 < 0) return c.toDataURL();
        const s = Math.max(x1 - x0, y1 - y0) + 1, o = document.createElement('canvas'); o.width = s; o.height = s;
        o.getContext('2d').drawImage(c, x0, y0, x1 - x0 + 1, y1 - y0 + 1, (s - (x1 - x0 + 1)) / 2, (s - (y1 - y0 + 1)) / 2, x1 - x0 + 1, y1 - y0 + 1);
        return o.toDataURL();
    }
    // 将棋の字（Yuji Syuku）を読みこんでから描く
    if (document.fonts && document.fonts.load) document.fonts.load('60px "Yuji Syuku"', '王').then(pieceIcons, pieceIcons); else pieceIcons();

    window.BoardGames = BG;
})();
