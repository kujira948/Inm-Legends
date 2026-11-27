// =====================================================================
// 🟦 ブロック（落ちものパズル）
//   7種類のブロック・ホールド・ネクスト5個・ゴースト・ハードドロップ・回転のかべけり・Tスピン・REN・B2B・全消し
//   モード: 40ライン（タイムアタック）／CPUと対戦（よわい・ふつう・つよい）／オンライン（部屋。2〜4人のバトル）
//   消したラインに応じて「おじゃまライン」を相手に送る。送られたラインは、次にラインを消したときに相殺できる
// =====================================================================
(function () {
    'use strict';
    const W = 10, H = 40, VIS = 20;
    const snd = (g, k, o) => { try { if (window.SoundManager) SoundManager.sfx(g, k, o || {}); } catch (e) {} };
    const send = o => { if (typeof socket !== 'undefined' && socket && socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(o)); };
    const CPU_JP = ['', 'とてもよわい', 'よわい', 'ふつう', 'つよい', 'さいきょう'];

    // ---------------- ブロックの形（4×4 の中の位置） ----------------
    const SHAPES = {
        I: [[0, 1], [1, 1], [2, 1], [3, 1]], O: [[1, 0], [2, 0], [1, 1], [2, 1]], T: [[1, 0], [0, 1], [1, 1], [2, 1]],
        S: [[1, 0], [2, 0], [0, 1], [1, 1]], Z: [[0, 0], [1, 0], [1, 1], [2, 1]], J: [[0, 0], [0, 1], [1, 1], [2, 1]], L: [[2, 0], [0, 1], [1, 1], [2, 1]]
    };
    const TYPES = 'IOTSZJL';
    // ブロックの色（オリジナル）
    const COLORS = { I: '#5fd8ff', O: '#ffd863', T: '#c48bff', S: '#7fe08e', Z: '#ff7d8e', J: '#7092ff', L: '#ffae63', G: '#7d8491' };
    function cells(type, rot) {
        const n = type === 'I' ? 4 : type === 'O' ? 4 : 3;
        let c = SHAPES[type].map(p => p.slice());
        if (type === 'O') return c;
        for (let r = 0; r < rot; r++) c = c.map(([x, y]) => [n - 1 - y, x]);
        return c;
    }
    const CELLS = {};
    for (const t of TYPES) CELLS[t] = [0, 1, 2, 3].map(r => cells(t, r));
    // 回転のかべけり（ふつうのブロック・I）
    const KICK = {
        '0>1': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]], '1>0': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
        '1>2': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]], '2>1': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
        '2>3': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]], '3>2': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
        '3>0': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]], '0>3': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]]
    };
    const KICK_I = {
        '0>1': [[0, 0], [-2, 0], [1, 0], [-2, 1], [1, -2]], '1>0': [[0, 0], [2, 0], [-1, 0], [2, -1], [-1, 2]],
        '1>2': [[0, 0], [-1, 0], [2, 0], [-1, -2], [2, 1]], '2>1': [[0, 0], [1, 0], [-2, 0], [1, 2], [-2, -1]],
        '2>3': [[0, 0], [2, 0], [-1, 0], [2, -1], [-1, 2]], '3>2': [[0, 0], [-2, 0], [1, 0], [-2, 1], [1, -2]],
        '3>0': [[0, 0], [1, 0], [-2, 0], [1, 2], [-2, -1]], '0>3': [[0, 0], [-1, 0], [2, 0], [-1, -2], [2, 1]]
    };
    // 送るおじゃまライン
    const COMBO = [0, 0, 1, 1, 1, 2, 2, 3, 3, 4, 4, 4, 5];
    function attackOf(lines, tspin, mini, b2b, combo, pc) {
        let a = 0;
        if (tspin && !mini) a = [0, 2, 4, 6][lines];
        else if (tspin && mini) a = [0, 0, 1][lines] || 0;
        else a = [0, 0, 1, 2, 4][lines];
        if (b2b && a) a += 1;
        a += COMBO[Math.min(combo, COMBO.length - 1)] || 0;
        if (pc) a += 10;
        return a;
    }
    function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

    // ---------------- 1人ぶんのゲーム ----------------
    class Game {
        constructor(seed, opts) {
            this.opts = opts || {};
            this.board = Array.from({ length: H }, () => new Array(W).fill(0));
            this.rand = rng(seed);
            this.bag = []; this.queue = [];
            this.hold = null; this.canHold = true;
            this.lines = 0; this.pieces = 0; this.sent = 0; this.combo = -1; this.b2b = false;
            this.pending = []; // 来ているおじゃま [{ lines, col }]
            this.dead = false; this.time = 0;
            this.gravity = this.opts.gravity || 1; // 1秒に落ちるマス
            this.fall = 0; this.lockT = 0; this.lockResets = 0; this.lastRot = false; this.lastKick = 0;
            this.lastClear = null; this.events = [];
            while (this.queue.length < 6) this.refill();
            this.spawn();
        }
        refill() { if (!this.bag.length) { this.bag = TYPES.split(''); for (let i = 6; i > 0; i--) { const j = Math.floor(this.rand() * (i + 1)); [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]]; } } this.queue.push(this.bag.pop()); }
        spawn(type) {
            const t = type || this.queue.shift();
            if (!type) this.refill();
            this.cur = { t, r: 0, x: 3, y: H - VIS - 1 }; // 下の段が見えるところから出る
            this.lockT = 0; this.lockResets = 0; this.lastRot = false; this.fall = 0;
            if (!this.fits(this.cur.t, 0, this.cur.x, this.cur.y)) { this.dead = true; this.events.push('dead'); }
        }
        fits(t, r, x, y) {
            for (const [cx, cy] of CELLS[t][r]) {
                const X = x + cx, Y = y + cy;
                if (X < 0 || X >= W || Y >= H) return false;
                if (Y >= 0 && this.board[Y][X]) return false;
            }
            return true;
        }
        onGround() { return !this.fits(this.cur.t, this.cur.r, this.cur.x, this.cur.y + 1); }
        touched() { if (this.onGround() && this.lockResets < 15) { this.lockT = 0; this.lockResets++; } }
        move(dx) { const c = this.cur; if (this.dead || !this.fits(c.t, c.r, c.x + dx, c.y)) return false; c.x += dx; this.lastRot = false; this.touched(); return true; }
        rotate(d) {
            const c = this.cur; if (this.dead || c.t === 'O') return false;
            const nr = (c.r + d + 4) % 4;
            const tests = d === 2 ? [[0, 0], [0, -1], [1, 0], [-1, 0]] : (c.t === 'I' ? KICK_I : KICK)[`${c.r}>${nr}`];
            for (let i = 0; i < tests.length; i++) {
                const [kx, ky] = tests[i];
                if (this.fits(c.t, nr, c.x + kx, c.y - ky)) { c.x += kx; c.y -= ky; c.r = nr; this.lastRot = true; this.lastKick = i; this.touched(); return true; }
            }
            return false;
        }
        ghostY() { const c = this.cur; let y = c.y; while (this.fits(c.t, c.r, c.x, y + 1)) y++; return y; }
        softDrop() { const c = this.cur; if (this.fits(c.t, c.r, c.x, c.y + 1)) { c.y++; this.lastRot = false; return true; } return false; }
        hardDrop() { if (this.dead) return; const y = this.ghostY(); if (y !== this.cur.y) this.lastRot = false; this.cur.y = y; this.lock(); }
        doHold() {
            if (this.dead || !this.canHold) return;
            const t = this.cur.t;
            if (this.hold) { const h = this.hold; this.hold = t; this.spawn(h); } else { this.hold = t; this.spawn(); }
            this.canHold = false;
        }
        // Tスピン: Tを回して止めたとき、4すみのうち3つ以上がうまっている
        tspinCheck() {
            const c = this.cur;
            if (c.t !== 'T' || !this.lastRot) return null;
            const filled = (x, y) => x < 0 || x >= W || y >= H || (y >= 0 && this.board[y][x]);
            const cx = c.x + 1, cy = c.y + 1;
            const corners = [[cx - 1, cy - 1], [cx + 1, cy - 1], [cx + 1, cy + 1], [cx - 1, cy + 1]];
            const n = corners.filter(([x, y]) => filled(x, y)).length;
            if (n < 3) return null;
            const front = [[0, 1], [1, 2], [2, 3], [3, 0]][c.r];
            const frontN = front.filter(i => filled(...corners[i])).length;
            return { mini: frontN < 2 && this.lastKick !== 4 };
        }
        lock() {
            const c = this.cur;
            const ts = this.tspinCheck();
            let above = true;
            for (const [cx, cy] of CELLS[c.t][c.r]) { const y = c.y + cy; if (y >= 0) this.board[y][c.x + cx] = c.t; if (y >= H - VIS) above = false; }
            this.pieces++;
            // ライン消し
            const full = [];
            for (let y = 0; y < H; y++) if (this.board[y].every(v => v)) full.push(y);
            for (const y of full) { this.board.splice(y, 1); this.board.unshift(new Array(W).fill(0)); }
            const n = full.length;
            let atk = 0;
            if (n) {
                this.combo++;
                const special = n === 4 || !!ts;
                const pc = this.board.every(r => r.every(v => !v));
                atk = attackOf(n, !!ts, ts && ts.mini, special && this.b2b, this.combo, pc);
                this.b2b = special ? true : false;
                this.lines += n;
                this.lastClear = { n, tspin: !!ts, mini: !!(ts && ts.mini), pc, combo: this.combo, b2b: special && this.b2b, at: this.time };
                this.events.push('clear');
                // 来ているおじゃまを先に打ち消す
                while (atk > 0 && this.pending.length) { const p = this.pending[0]; const k = Math.min(atk, p.lines); p.lines -= k; atk -= k; if (!p.lines) this.pending.shift(); }
                if (atk > 0) { this.sent += atk; this.events.push({ attack: atk }); }
            } else {
                this.combo = -1;
                if (ts) this.lastClear = { n: 0, tspin: true, mini: ts.mini, at: this.time };
                this.applyGarbage();
                this.events.push('lock');
            }
            if (above && !n) { this.dead = true; this.events.push('dead'); return; }
            this.canHold = true;
            this.spawn();
        }
        receive(lines) { if (lines > 0 && !this.dead) this.pending.push({ lines, col: Math.floor(this.rand() * W) }); }
        applyGarbage() {
            let total = 0;
            while (this.pending.length && total < 8) {
                const p = this.pending[0];
                const k = Math.min(p.lines, 8 - total);
                for (let i = 0; i < k; i++) {
                    if (this.board[0].some(v => v)) { this.dead = true; this.events.push('dead'); }
                    this.board.shift();
                    const row = new Array(W).fill('G'); row[p.col] = 0;
                    this.board.push(row);
                }
                p.lines -= k; total += k;
                if (!p.lines) this.pending.shift();
            }
            if (total) this.events.push('garbage');
        }
        pendingTotal() { return this.pending.reduce((s, p) => s + p.lines, 0); }
        // 時間を進める（重力・置くまでの時間）
        tick(dt, softHeld, sdf) {
            if (this.dead) return;
            this.time += dt;
            const g = softHeld ? Math.max(this.gravity * (sdf || 20), 20) : this.gravity;
            this.fall += g * dt;
            while (this.fall >= 1) { this.fall -= 1; if (!this.softDrop()) { this.fall = 0; break; } }
            if (this.onGround()) { this.lockT += dt; if (this.lockT >= 0.5) this.lock(); }
            else this.lockT = 0;
        }
        // 見えている盤を文字にする（オンラインで相手に見せる）
        snapshot() {
            const rows = this.board.slice(H - VIS).map(r => r.slice());
            if (!this.dead) for (const [cx, cy] of CELLS[this.cur.t][this.cur.r]) { const y = this.cur.y + cy - (H - VIS); if (y >= 0 && y < VIS) rows[y][this.cur.x + cx] = this.cur.t; }
            return rows.map(r => r.map(v => v ? v : '.').join('')).join('');
        }
        height() { for (let y = 0; y < H; y++) if (this.board[y].some(v => v)) return H - y; return 0; }
    }

    // ---------------- CPU（置ける場所を全部ためして、点のいちばん高いところへ） ----------------
    function evalBoard(b) {
        const heights = new Array(W).fill(0);
        let holes = 0;
        for (let x = 0; x < W; x++) {
            let seen = false;
            for (let y = 0; y < H; y++) { if (b[y][x]) { if (!seen) { heights[x] = H - y; seen = true; } } else if (seen) holes++; }
        }
        let agg = 0, bump = 0, maxH = 0;
        for (let x = 0; x < W; x++) { agg += heights[x]; maxH = Math.max(maxH, heights[x]); if (x) bump += Math.abs(heights[x] - heights[x - 1]); }
        return { agg, holes, bump, maxH };
    }
    function bestPlacement(g, level) {
        let best = null;
        const tryType = (t, useHold) => {
            for (let r = 0; r < 4; r++) {
                if (t === 'O' && r) break;
                for (let x = -2; x < W; x++) {
                    let y = H - VIS - 1;
                    if (!g.fits(t, r, x, y)) continue;
                    while (g.fits(t, r, x, y + 1)) y++;
                    const b = g.board.map(row => row.slice());
                    for (const [cx, cy] of CELLS[t][r]) if (y + cy >= 0) b[y + cy][x + cx] = t;
                    let lines = 0;
                    for (let yy = 0; yy < H; yy++) if (b[yy].every(v => v)) { lines++; b.splice(yy, 1); b.unshift(new Array(W).fill(0)); }
                    const e = evalBoard(b);
                    let score = -0.51 * e.agg + 0.76 * lines * (lines >= 2 || e.maxH > 10 ? 1.4 : 0.6) - 0.36 * e.holes * 3 - 0.18 * e.bump - (e.maxH > 14 ? 3 : 0);
                    if (level <= 2) score += Math.random() * (level === 1 ? 7 : 3);
                    if (!best || score > best.score) best = { score, t, r, x, hold: useHold };
                }
            }
        };
        tryType(g.cur.t, false);
        if (g.canHold && level >= 3) tryType(g.hold || g.queue[0], true);
        return best;
    }
    function cpuStep(g, level) {
        if (g.dead) return;
        const p = bestPlacement(g, level);
        if (!p) { g.hardDrop(); return; }
        if (p.hold) g.doHold();
        const c = g.cur;
        if (c.t !== p.t) { g.hardDrop(); return; }
        // 回してから横へ
        for (let i = 0; i < p.r; i++) g.rotate(1);
        let guard = 20;
        while (c.x !== p.x && guard--) if (!g.move(p.x > c.x ? 1 : -1)) break;
        g.hardDrop();
    }

    // ---------------- 画面 ----------------
    const BG = {
        mode: null, level: 3, games: [], me: null, raf: 0, el: {}, keys: {}, das: 133, arr: 10, sdf: 20,
        online: null, opp: {}, names: [],
        isOpen() { return !!(this.el.root && !this.el.root.hidden); },
        activityKey() { return 'block-' + (this.mode === '40l' ? 'solo' : this.mode === 'cpu' ? 'cpu' : 'menu'); },
        init() {
            const root = document.createElement('div');
            root.id = 'bk-root'; root.className = 'mg-root'; root.hidden = true;
            root.innerHTML = `
                <div id="bk-setup" class="bg-panel">
                    <h2>🟦 ブロック</h2>
                    <div class="bg-rule">落ちてくるブロックを並べて、横1列をそろえると消える。<b>操作</b>: ← → 移動 / ↓ ゆっくり落とす / スペース 一気に落とす / ↑・X 右回転 / Z 左回転 / A 180°回転 / C・Shift ホールド。スマホは画面のボタン。<br>2列以上・Tスピン・REN（続けて消す）で、相手に「おじゃまライン」を送れる。</div>
                    <div class="bg-modes">
                        <div class="bg-mode"><button id="bk-btn-40" class="bg-big">⏱ 40ライン（ひとりでタイムアタック）</button><div class="bg-note" id="bk-best"></div></div>
                        <div class="bg-mode"><button id="bk-btn-cpu" class="bg-big">🤖 CPUと対戦</button>
                            <div class="bg-row"><span class="bg-label">CPUの強さ</span><div class="bg-choice" id="bk-level"><button data-lv="1">とてもよわい</button><button data-lv="2">よわい</button><button data-lv="3">ふつう</button><button data-lv="4">つよい</button><button data-lv="5">さいきょう</button></div></div></div>
                        <div class="bg-mode"><div class="bg-mode-title">🌐 オンライン（部屋）</div>
                            <div class="bg-row"><span class="bg-label">部屋の人数</span><div class="bg-choice" id="bk-n"><button data-n="2">2人</button><button data-n="3">3人</button><button data-n="4">4人</button></div></div>
                            <div class="bg-note">2人以上そろって、作った人が「開始」を押すと始まります。最後まで残った人の勝ち。</div>
                            <div id="bk-lobby"></div></div>
                        <div class="bg-mode"><div class="bg-mode-title">⚙ 操作の速さ</div>
                            <div class="bg-row"><span class="bg-label">押しっぱなしで動き出すまで</span><div class="bg-choice" id="bk-das"><button data-v="83">はやい</button><button data-v="133">ふつう</button><button data-v="183">おそい</button></div></div>
                            <div class="bg-row"><span class="bg-label">動き出したあとの速さ</span><div class="bg-choice" id="bk-arr"><button data-v="0">一瞬</button><button data-v="10">はやい</button><button data-v="33">ふつう</button></div></div></div>
                    </div>
                    <button id="bk-btn-close" class="bg-back">← ホームにもどる</button>
                </div>
                <div id="bk-game" hidden>
                    <div class="mg-top"><div class="mg-title" id="bk-title">🟦 ブロック</div><div class="bg-top-btns"><button id="bk-btn-retry">やり直す</button><button id="bk-btn-exit">ホームへ</button></div></div>
                    <div id="bk-field">
                        <div id="bk-mainwrap"><canvas id="bk-main"></canvas><div id="bk-banner"></div></div>
                        <div id="bk-opps"></div>
                    </div>
                    <div id="bk-touch">
                        <button data-k="left">◀</button><button data-k="soft">▼</button><button data-k="right">▶</button>
                        <button data-k="ccw">⟲</button><button data-k="cw">⟳</button><button data-k="hold">HOLD</button><button data-k="hard" class="bk-hard">⤓</button>
                    </div>
                    <div id="bk-msg" class="mg-msg"></div>
                </div>
                <div id="bk-dialog" class="mg-dialog" hidden><div class="bg-panel" id="bk-dialog-body"></div></div>`;
            document.body.appendChild(root);
            const $ = id => root.querySelector('#' + id);
            this.el = { root, setup: $('bk-setup'), game: $('bk-game'), main: $('bk-main'), opps: $('bk-opps'), msg: $('bk-msg'), title: $('bk-title'), banner: $('bk-banner'), lobby: $('bk-lobby'), dialog: $('bk-dialog'), dialogBody: $('bk-dialog-body'), best: $('bk-best') };
            this.n = 2;
            try { const s = JSON.parse(localStorage.getItem('inamu_block_handling') || '{}'); if (s.das) this.das = s.das; if (s.arr !== undefined) this.arr = s.arr; } catch (e) {}
            $('bk-level').onclick = e => { const b = e.target.closest('button'); if (b) { this.level = +b.dataset.lv; this.renderSetup(); } };
            $('bk-n').onclick = e => { const b = e.target.closest('button'); if (b) { this.n = +b.dataset.n; this.renderSetup(); } };
            $('bk-das').onclick = e => { const b = e.target.closest('button'); if (b) { this.das = +b.dataset.v; this.saveHandling(); this.renderSetup(); } };
            $('bk-arr').onclick = e => { const b = e.target.closest('button'); if (b) { this.arr = +b.dataset.v; this.saveHandling(); this.renderSetup(); } };
            $('bk-btn-40').onclick = () => this.start('40l');
            $('bk-btn-cpu').onclick = () => this.start('cpu');
            $('bk-btn-close').onclick = () => this.close();
            $('bk-btn-exit').onclick = () => this.toSetup();
            $('bk-btn-retry').onclick = () => { if (this.mode && this.mode !== 'online') this.start(this.mode); };
            window.addEventListener('keydown', e => this.key(e, true));
            window.addEventListener('keyup', e => this.key(e, false));
            // スマホのボタン（押している間くり返す）
            root.querySelectorAll('#bk-touch button').forEach(b => {
                const k = b.dataset.k;
                const down = ev => { ev.preventDefault(); this.press(k, true); };
                const up = ev => { ev.preventDefault(); this.press(k, false); };
                b.addEventListener('pointerdown', down); b.addEventListener('pointerup', up); b.addEventListener('pointerleave', up); b.addEventListener('pointercancel', up);
            });
        },
        saveHandling() { try { localStorage.setItem('inamu_block_handling', JSON.stringify({ das: this.das, arr: this.arr })); } catch (e) {} },
        open() {
            if (!this.el.root) this.init();
            if (window.closeOtherGames) closeOtherGames(this);
            this.el.root.hidden = false;
            this.toSetup();
        },
        close() {
            this.stop();
            if (window.Lobby && Lobby.box === this.el.lobby) Lobby.unmount();
            if (this.mode === 'online') send({ type: 'xg_leave' });
            this.mode = null;
            if (this.el.root) this.el.root.hidden = true;
        },
        toSetup() {
            this.stop();
            if (this.mode === 'online') send({ type: 'xg_leave' });
            this.mode = null;
            this.el.game.hidden = true; this.el.setup.hidden = false; this.el.dialog.hidden = true;
            this.renderSetup();
            if (window.Lobby) Lobby.mount(this.el.lobby, 'block', { settings: () => ({ n: this.n }) });
        },
        renderSetup() {
            const r = this.el.root;
            r.querySelectorAll('#bk-level button').forEach(b => b.classList.toggle('on', +b.dataset.lv === this.level));
            r.querySelectorAll('#bk-n button').forEach(b => b.classList.toggle('on', +b.dataset.n === this.n));
            r.querySelectorAll('#bk-das button').forEach(b => b.classList.toggle('on', +b.dataset.v === this.das));
            r.querySelectorAll('#bk-arr button').forEach(b => b.classList.toggle('on', +b.dataset.v === this.arr));
            const best = +(localStorage.getItem('inamu_block_40l') || 0);
            this.el.best.textContent = best ? `自己ベスト: ${fmt(best)}` : 'まだ記録がありません';
        },
        stop() { cancelAnimationFrame(this.raf); this.raf = 0; clearInterval(this.netTimer); this.keys = {}; },

        start(mode, opts) {
            this.stop();
            if (window.Lobby && Lobby.box === this.el.lobby) Lobby.unmount();
            this.mode = mode;
            const seed = (opts && opts.seed) || Math.floor(Math.random() * 2 ** 31);
            this.me = new Game(seed, { gravity: mode === '40l' ? 1 : 1 });
            this.games = [this.me];
            this.cpu = null; this.opp = {};
            if (mode === 'cpu') { this.cpu = new Game(seed ^ 0x5a5a5a, {}); this.games.push(this.cpu); this.cpuT = 0; }
            this.el.setup.hidden = true; this.el.game.hidden = false; this.el.dialog.hidden = true;
            this.el.title.textContent = mode === '40l' ? '⏱ 40ライン' : mode === 'cpu' ? `🤖 CPU（${CPU_JP[this.level]}）と対戦` : '🌐 オンライン バトル';
            this.el.root.querySelector('#bk-btn-retry').hidden = mode === 'online';
            this.layout();
            this.countdown = 2.4; this.over = false; this.elapsed = 0;
            this.say('');
            this.last = performance.now();
            const loop = now => { this.raf = requestAnimationFrame(loop); const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now; this.update(dt); this.draw(); };
            this.raf = requestAnimationFrame(loop);
            if (mode === 'online') this.netTimer = setInterval(() => this.sendState(), 200);
            snd('ui', 'count');
        },
        layout() {
            const vw = window.innerWidth, vh = window.innerHeight;
            const touch = matchMedia('(pointer: coarse)').matches;
            this.el.root.querySelector('#bk-touch').style.display = touch ? '' : 'none';
            const opps = this.mode === 'cpu' ? 1 : this.mode === 'online' ? this.names.length - 1 : 0;
            const narrow = vw < 640;
            this.side = narrow ? 3.6 : 5; // ホールド・ネクストの欄の幅（マス）
            const landscapeTouch = touch && vw > vh; // 横持ちのスマホ: ボタンは左右のはしに出すので、下をあけなくてよい
            const availH = vh - (touch && !landscapeTouch ? 250 : 100);
            // せまい画面: 相手1人は右に小さく、2人以上は下に並べる
            const oppRatio = opps === 1 ? (narrow ? 0.42 : 0.8) : (narrow ? 0.5 : 0.55);
            const widthCells = W + this.side * 2 + (opps === 1 ? W * oppRatio + 1.5 : opps > 1 && !narrow ? (W * oppRatio + 1) * Math.min(opps, 2) : 0);
            this.cell = Math.max(12, Math.floor(Math.min(availH / VIS, (Math.min(vw, 1100) - 24) / widthCells)));
            const c = this.el.main, cs = this.cell;
            c.width = Math.round((W + this.side * 2) * cs); c.height = VIS * cs + 4;
            this.el.opps.innerHTML = '';
            this.oppCanvas = {};
            const mk = (key, name) => {
                const box = document.createElement('div'); box.className = 'bk-opp';
                const cv = document.createElement('canvas'); const oc = Math.max(7, Math.floor(cs * oppRatio));
                cv.width = W * oc + 4; cv.height = VIS * oc + 4; cv.dataset.cell = oc;
                const nm = document.createElement('div'); nm.className = 'bk-opp-name'; nm.textContent = name;
                box.append(nm, cv); this.el.opps.appendChild(box); this.oppCanvas[key] = cv;
            };
            if (this.mode === 'cpu') mk('cpu', `CPU（${CPU_JP[this.level]}）`);
            if (this.mode === 'online') this.names.forEach((nm, i) => { if (i !== this.seat) mk(i, nm); });
        },

        // ---------------- 操作 ----------------
        key(e, down) {
            if (!this.isOpen() || this.el.game.hidden || !this.mode) return;
            if (document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
            const map = { ArrowLeft: 'left', ArrowRight: 'right', ArrowDown: 'soft', ' ': 'hard', ArrowUp: 'cw', x: 'cw', X: 'cw', z: 'ccw', Z: 'ccw', Control: 'ccw', a: '180', A: '180', c: 'hold', C: 'hold', Shift: 'hold' };
            const k = map[e.key];
            if (!k) return;
            e.preventDefault();
            if (down && e.repeat) return;
            this.press(k, down);
        },
        press(k, down) {
            const g = this.me;
            if (!g || this.countdown > 0 || this.over) { this.keys[k] = down && (k === 'left' || k === 'right' || k === 'soft') ? { t: 0, first: true } : null; return; }
            if (!down) { this.keys[k] = null; return; }
            if (k === 'left' || k === 'right') { this.keys.left = this.keys.right = null; this.keys[k] = { t: 0, rep: 0 }; g.move(k === 'left' ? -1 : 1); return; }
            if (k === 'soft') { this.keys.soft = { t: 0 }; return; }
            if (k === 'hard') { g.hardDrop(); return; }
            if (k === 'cw') g.rotate(1);
            else if (k === 'ccw') g.rotate(-1);
            else if (k === '180') g.rotate(2);
            else if (k === 'hold') g.doHold();
        },
        // 押しっぱなし（DAS / ARR）
        handleHeld(dt) {
            const g = this.me;
            for (const k of ['left', 'right']) {
                const h = this.keys[k]; if (!h) continue;
                h.t += dt * 1000;
                if (h.t >= this.das) {
                    if (this.arr === 0) { while (g.move(k === 'left' ? -1 : 1)); }
                    else { h.rep += dt * 1000; while (h.rep >= this.arr) { h.rep -= this.arr; if (!g.move(k === 'left' ? -1 : 1)) break; } }
                }
            }
        },

        update(dt) {
            if (this.countdown > 0) { const before = Math.ceil(this.countdown); this.countdown -= dt; if (Math.ceil(this.countdown) !== before && this.countdown > 0) snd('ui', 'count'); if (this.countdown <= 0) snd('ui', 'go'); return; }
            if (this.over) return;
            this.elapsed += dt;
            this.handleHeld(dt);
            // だんだん速くなる（対戦）
            if (this.mode !== '40l') { const gv = 1 + this.elapsed / 30; this.games.forEach(g => { g.gravity = gv; }); }
            this.me.tick(dt, !!this.keys.soft, this.sdf);
            if (this.cpu) {
                this.cpu.tick(dt, false);
                const pps = [0, 0.5, 0.9, 1.5, 2.3, 3.2][this.level] * (1 + this.elapsed / 240);
                this.cpuT += dt;
                if (this.cpuT >= 1 / pps) { this.cpuT = 0; cpuStep(this.cpu, this.level); }
            }
            this.handleEvents();
            this.checkEnd();
        },
        handleEvents() {
            for (const g of this.games) {
                const evs = g.events; g.events = [];
                for (const e of evs) {
                    if (e === 'clear' && g === this.me) { const c = g.lastClear; snd('mj', c.n >= 4 || c.tspin ? 'riichi' : 'call'); this.showBanner(c); }
                    else if (e === 'lock' && g === this.me) snd('mj', 'tile');
                    else if (e === 'garbage' && g === this.me) snd('event', 'boom', { gap: 80 });
                    else if (e && e.attack) {
                        if (this.mode === 'cpu') (g === this.me ? this.cpu : this.me).receive(e.attack);
                        if (this.mode === 'online' && g === this.me) send({ type: 'xg_attack', lines: e.attack });
                    }
                }
            }
        },
        showBanner(c) {
            const parts = [];
            if (c.tspin) parts.push(c.mini ? 'Tスピン ミニ' : 'Tスピン');
            if (c.n) parts.push(['', 'シングル', 'ダブル', 'トリプル', 'クアッド'][c.n]);
            if (c.b2b) parts.unshift('B2B');
            if (c.combo > 0) parts.push(`${c.combo} REN`);
            if (c.pc) parts.push('全消し！');
            if (!parts.length || (c.n === 1 && !c.tspin && c.combo <= 0)) return;
            const b = this.el.banner; b.textContent = parts.join(' '); b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
        },
        checkEnd() {
            const me = this.me;
            if (this.mode === '40l') {
                if (me.lines >= 40) {
                    this.over = true;
                    const t = this.elapsed;
                    const best = +(localStorage.getItem('inamu_block_40l') || 0);
                    const nb = !best || t < best;
                    if (nb) try { localStorage.setItem('inamu_block_40l', String(t)); } catch (e) {}
                    snd('ui', 'win');
                    this.result('🏁 40ライン達成！', `タイム ${fmt(t)}${nb ? '（自己ベスト！）' : `（自己ベスト ${fmt(best)}）`}\n${me.pieces}個・1秒に${(me.pieces / t).toFixed(2)}個`);
                } else if (me.dead) { this.over = true; snd('ui', 'lose'); this.result('ゲームオーバー', `${me.lines}ライン`); }
            } else if (this.mode === 'cpu') {
                if (me.dead || this.cpu.dead) {
                    this.over = true;
                    const win = !me.dead;
                    if (window.Records) Records.add('block', { win, mode: 'cpu' });
                    snd('ui', win ? 'win' : 'lose');
                    this.result(win ? '🏆 あなたの勝ち！' : '負け…', `送ったおじゃま ${me.sent}ライン・${me.lines}ライン消し・${fmt(this.elapsed)}`);
                }
            } else if (this.mode === 'online' && me.dead && !this.sentDead) {
                this.sentDead = true; send({ type: 'xg_dead' }); this.sendState();
                this.say('やられた…ほかの人の決着を待っています');
                snd('ui', 'lose');
            }
        },
        result(title, text) {
            const body = this.el.dialogBody;
            body.innerHTML = '';
            const h = document.createElement('h3'); h.textContent = title;
            const p = document.createElement('p'); p.style.whiteSpace = 'pre-line'; p.textContent = text;
            const row = document.createElement('div'); row.className = 'bg-choice';
            const again = document.createElement('button'); again.textContent = 'もう一度';
            again.onclick = () => { this.el.dialog.hidden = true; if (this.mode === 'online') this.toSetup(); else this.start(this.mode); };
            const back = document.createElement('button'); back.textContent = 'メニューへ'; back.onclick = () => this.toSetup();
            row.append(again, back); body.append(h, p, row);
            setTimeout(() => { this.el.dialog.hidden = false; }, 500);
        },
        say(t) { this.el.msg.textContent = t || ''; },

        // ---------------- 描く ----------------
        draw() {
            const c = this.el.main, x = c.getContext('2d'), cs = this.cell, g = this.me;
            x.clearRect(0, 0, c.width, c.height);
            const sd = this.side || 5, ox = cs * sd, oy = 2;
            // 盤
            x.fillStyle = '#0b0e16'; x.fillRect(ox, oy, W * cs, VIS * cs);
            x.strokeStyle = 'rgba(255,255,255,0.05)'; x.lineWidth = 1;
            for (let i = 1; i < W; i++) { x.beginPath(); x.moveTo(ox + i * cs + 0.5, oy); x.lineTo(ox + i * cs + 0.5, oy + VIS * cs); x.stroke(); }
            for (let j = 1; j < VIS; j++) { x.beginPath(); x.moveTo(ox, oy + j * cs + 0.5); x.lineTo(ox + W * cs, oy + j * cs + 0.5); x.stroke(); }
            for (let y = 0; y < VIS; y++) for (let i = 0; i < W; i++) { const v = g.board[H - VIS + y][i]; if (v) block(x, ox + i * cs, oy + y * cs, cs, COLORS[v]); }
            if (!g.dead && this.countdown <= 0) {
                const gy = g.ghostY();
                for (const [cx, cy] of CELLS[g.cur.t][g.cur.r]) { const yy = gy + cy - (H - VIS); if (yy >= 0) { x.strokeStyle = COLORS[g.cur.t]; x.globalAlpha = 0.45; x.lineWidth = 2; x.strokeRect(ox + (g.cur.x + cx) * cs + 2, oy + yy * cs + 2, cs - 4, cs - 4); x.globalAlpha = 1; } }
                for (const [cx, cy] of CELLS[g.cur.t][g.cur.r]) { const yy = g.cur.y + cy - (H - VIS); if (yy >= 0) block(x, ox + (g.cur.x + cx) * cs, oy + yy * cs, cs, COLORS[g.cur.t]); }
            }
            x.strokeStyle = '#5b6b8c'; x.lineWidth = 2; x.strokeRect(ox - 1, oy - 1, W * cs + 2, VIS * cs + 2);
            // おじゃまのメーター（左）
            const pend = g.pendingTotal();
            if (pend) { x.fillStyle = '#ff4d5e'; const hgt = Math.min(VIS, pend) * cs; x.fillRect(ox - cs * 0.45, oy + VIS * cs - hgt, cs * 0.35, hgt); }
            // ホールド・ネクスト
            x.fillStyle = '#9fb0d0'; x.font = `bold ${Math.round(cs * 0.6)}px sans-serif`; x.textAlign = 'center';
            x.font = `bold ${Math.round(cs * (sd < 5 ? 0.5 : 0.6))}px sans-serif`;
            x.fillText('HOLD', cs * sd / 2, cs * 0.9);
            if (g.hold) mini(x, g.hold, cs * sd / 2, cs * 2.2, cs * (sd < 5 ? 0.6 : 0.75), g.canHold ? 1 : 0.35);
            x.fillStyle = '#9fb0d0'; x.fillText('NEXT', ox + W * cs + cs * sd / 2, cs * 0.9);
            g.queue.slice(0, 5).forEach((t, i) => mini(x, t, ox + W * cs + cs * sd / 2, cs * (2.2 + i * 2.6), cs * (sd < 5 ? (i ? 0.5 : 0.6) : (i ? 0.6 : 0.75)), 1));
            // 数字
            x.textAlign = 'left'; x.fillStyle = '#cfd8ea'; x.font = `${Math.round(cs * (sd < 5 ? 0.46 : 0.55))}px sans-serif`;
            const st = this.mode === '40l' ? [`ライン ${g.lines}/40`, `タイム ${fmt(this.elapsed)}`, `${(g.pieces / Math.max(1, this.elapsed)).toFixed(2)} 個/秒`] : [`ライン ${g.lines}`, `送った ${g.sent}`, `${fmt(this.elapsed)}`];
            st.forEach((s, i) => x.fillText(s, cs * 0.2, oy + VIS * cs - cs * (3.2 - i * 1.1)));
            if (this.countdown > 0) { x.fillStyle = 'rgba(0,0,0,0.5)'; x.fillRect(ox, oy, W * cs, VIS * cs); x.fillStyle = '#ffd700'; x.font = `bold ${cs * 3}px sans-serif`; x.textAlign = 'center'; x.fillText(String(Math.ceil(this.countdown - 0.4) || 'GO'), ox + W * cs / 2, oy + VIS * cs / 2); }
            if (g.dead) { x.fillStyle = 'rgba(0,0,0,0.55)'; x.fillRect(ox, oy, W * cs, VIS * cs); x.fillStyle = '#ff6b81'; x.font = `bold ${cs * 1.6}px sans-serif`; x.textAlign = 'center'; x.fillText('KO', ox + W * cs / 2, oy + VIS * cs / 2); }
            // 相手
            if (this.cpu) drawMini(this.oppCanvas.cpu, this.cpu.snapshot(), this.cpu.dead, this.cpu.pendingTotal());
            if (this.mode === 'online') for (const k in this.oppCanvas) { const o = this.opp[k] || {}; drawMini(this.oppCanvas[k], o.b || '', !!o.ko, o.pending || 0); }
        },

        // ---------------- オンライン ----------------
        sendState() {
            if (this.mode !== 'online' || !this.me) return;
            send({ type: 'xg_state', b: this.me.snapshot(), lines: this.me.lines, sent: this.me.sent, pending: this.me.pendingTotal() });
        },
        onServer(d) {
            if (d.game !== 'block') return;
            switch (d.type) {
                case 'xg_start':
                    if (!this.el.root) this.init();
                    if (window.Lobby) { Lobby.started(); if (Lobby.box === this.el.lobby) Lobby.unmount(); }
                    if (window.closeOtherGames) closeOtherGames(this);
                    this.el.root.hidden = false;
                    this.names = d.names; this.seat = d.seat; this.sentDead = false;
                    this.start('online', { seed: d.seed });
                    this.say(`${d.names.length}人でバトル！ 最後まで残った人の勝ち`);
                    break;
                case 'xg_state': if (this.mode === 'online') this.opp[d.seat] = Object.assign(this.opp[d.seat] || {}, { b: d.b, pending: d.pending }); break;
                case 'xg_garbage': if (this.mode === 'online' && this.me) this.me.receive(d.lines); break;
                case 'xg_ko': if (this.mode === 'online') { this.opp[d.seat] = Object.assign(this.opp[d.seat] || {}, { ko: true }); if (d.seat !== this.seat) this.say(`${this.names[d.seat]} がやられた！`); } break;
                case 'xg_end':
                    if (this.mode !== 'online') return;
                    this.over = true;
                    { const win = d.winner === this.seat; if (window.Records) Records.add('block', { win, mode: 'online' }); snd('ui', win ? 'win' : 'lose');
                      this.result(win ? '🏆 あなたの勝ち！' : d.winner >= 0 ? `${this.names[d.winner]} の勝ち` : '引き分け', `送ったおじゃま ${this.me.sent}ライン・${this.me.lines}ライン消し`); }
                    break;
            }
        }
    };
    function fmt(t) { const m = Math.floor(t / 60), s = t - m * 60; return `${m}:${s.toFixed(2).padStart(5, '0')}`; }
    function block(x, px, py, cs, color) {
        x.fillStyle = color; x.fillRect(px + 1, py + 1, cs - 2, cs - 2);
        x.fillStyle = 'rgba(255,255,255,0.28)'; x.fillRect(px + 1, py + 1, cs - 2, Math.max(2, cs * 0.18));
        x.fillStyle = 'rgba(0,0,0,0.22)'; x.fillRect(px + 1, py + cs - 1 - Math.max(2, cs * 0.14), cs - 2, Math.max(2, cs * 0.14));
    }
    function mini(x, t, cx, cy, cs, alpha) {
        const cl = CELLS[t][0];
        const minX = Math.min(...cl.map(p => p[0])), maxX = Math.max(...cl.map(p => p[0])), minY = Math.min(...cl.map(p => p[1])), maxY = Math.max(...cl.map(p => p[1]));
        const w = (maxX - minX + 1) * cs, h = (maxY - minY + 1) * cs;
        x.globalAlpha = alpha;
        for (const [px, py] of cl) block(x, cx - w / 2 + (px - minX) * cs, cy - h / 2 + (py - minY) * cs, cs, COLORS[t]);
        x.globalAlpha = 1;
    }
    function drawMini(cv, b, ko, pending) {
        if (!cv) return;
        const x = cv.getContext('2d'), cs = +cv.dataset.cell;
        x.fillStyle = '#0b0e16'; x.fillRect(0, 0, cv.width, cv.height);
        for (let i = 0; i < Math.min(b.length, W * VIS); i++) { const v = b[i]; if (v && v !== '.') block(x, 2 + (i % W) * cs, 2 + Math.floor(i / W) * cs, cs, COLORS[v] || COLORS.G); }
        x.strokeStyle = '#5b6b8c'; x.lineWidth = 2; x.strokeRect(1, 1, cv.width - 2, cv.height - 2);
        if (pending) { x.fillStyle = '#ff4d5e'; const h = Math.min(VIS, pending) * cs; x.fillRect(0, cv.height - h, 3, h); }
        if (ko) { x.fillStyle = 'rgba(0,0,0,0.6)'; x.fillRect(0, 0, cv.width, cv.height); x.fillStyle = '#ff6b81'; x.font = `bold ${cs * 2}px sans-serif`; x.textAlign = 'center'; x.fillText('KO', cv.width / 2, cv.height / 2); }
    }
    window.BlockGame = BG;
    window.BlockEngine = { Game, cpuStep, attackOf, CELLS };
})();
