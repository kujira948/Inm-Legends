// =====================================================================
// 🟦 ブロック（落ちものパズル）
//   7種類のブロック・ホールド・ネクスト5個・ゴースト・ハードドロップ・回転は SRS（かべけり）・Tスピン・REN・B2B・全消し
//   モード: 40ライン／CPUバトル（CPU 1〜3体）／CPU観戦／オンライン（部屋。2〜4人、空いた席はCPU）。キーと細かい設定は ⚙
//   消したラインに応じて「おじゃまライン」を相手に送る。送られたラインは、次にラインを消したときに相殺できる
// =====================================================================
(function () {
    'use strict';
    const W = 10, H = 40, VIS = 20;
    const SPAWN_Y = H - VIS; // ブロックが出てくる段: 見えているいちばん上（2026-11-28: 前は1段上で、ブロックの上半分が見えなかった）
    // 2026-12-01: 積み上がって、出る場所にぶつかる・出てすぐ着地するときは、20段目より上（見えない2段）に出す（tetr.io などと同じ）。
    //   上の2段は、盤の上に少しだけ見せる（TOP_ROWS）。そこでも置けないときだけ負け
    const TOP_ROWS = 2;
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
    const BASE_COLORS = Object.assign({}, COLORS); // 🎨 スキンを外したときにもどす色
    // 🎨 スキン（skins.js）: pal（ミノの色）・st（形: def / jelly / pixel / neon / gem）。
    //   盤を描く前に、その盤の持ち主のスキンに切りかえる（自分の盤は MY・相手の盤は相手のスキン・CPU は標準）
    //   st 'img': ミノの絵（sheet: 横に I O T S Z J L おじゃま の8マス・tools/gen_skins.py）。色から何番目の絵かをさがす（SHEET_IDX）
    let STYLE = 'def', MY = null, BGSRC = null, SHEET = null, SHEET_IDX = {};
    function useSkin(d) {
        Object.assign(COLORS, BASE_COLORS, (d && d.pal) || {}); STYLE = (d && d.st) || 'def'; BGSRC = (d && d.bg) || null; SHEET = (d && d.sheet) || null;
        SHEET_IDX = {}; 'IOTSZJLG'.split('').forEach((k, i) => { SHEET_IDX[COLORS[k]] = i; });
    }
    // 🖼 盤の地の色（スキンの模様の画像があれば、くり返して敷く）
    const PATS = new WeakMap();
    function boardFill(x) {
        const im = BGSRC && window.Skins && Skins.image(BGSRC);
        if (!im) return '#0b0e16';
        let m = PATS.get(x); if (!m) PATS.set(x, m = {});
        return m[BGSRC] || (m[BGSRC] = x.createPattern(im, 'repeat'));
    }
    function cells(type, rot) {
        const n = type === 'I' ? 4 : type === 'O' ? 4 : 3;
        let c = SHAPES[type].map(p => p.slice());
        if (type === 'O') return c;
        for (let r = 0; r < rot; r++) c = c.map(([x, y]) => [n - 1 - y, x]);
        return c;
    }
    const CELLS = {};
    for (const t of TYPES) CELLS[t] = [0, 1, 2, 3].map(r => cells(t, r));
    // 🔄 回転は SRS（スーパーローテーションシステム）。回したい向きに置けないときは、表の順に少しずらして置けるところをさがす（かべけり）
    //   向き: 0 = 出てきたとき・1 = 右に回した（R）・2 = 2回（180°）・3 = 左に回した（L）
    //   表の [x, y] は、右が＋・「上」が＋（SRS の表と同じ書き方）。画面の y は下が＋なので、使うときは y を引く
    //   2026-11-28: 前は上下が逆になっていて、下にもぐりこむ回転（Tスピントリプルなど）ができなかったのを直した
    // おじゃまが 来てから 盤に 上がるまでの 待ち（秒）。この間に 消せば 打ち消せる（2026-12-05 「猶予を少し伸ばして」・前は 0）
    const GARBAGE_DELAY = 1.2;
    const KICK = { // J・L・S・T・Z
        '0>1': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]], '1>0': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]],
        '1>2': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]], '2>1': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
        '2>3': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]], '3>2': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
        '3>0': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]], '0>3': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]]
    };
    const KICK_I = { // I
        '0>1': [[0, 0], [-2, 0], [1, 0], [-2, -1], [1, 2]], '1>0': [[0, 0], [2, 0], [-1, 0], [2, 1], [-1, -2]],
        '1>2': [[0, 0], [-1, 0], [2, 0], [-1, 2], [2, -1]], '2>1': [[0, 0], [1, 0], [-2, 0], [1, -2], [-2, 1]],
        '2>3': [[0, 0], [2, 0], [-1, 0], [2, 1], [-1, -2]], '3>2': [[0, 0], [-2, 0], [1, 0], [-2, -1], [1, 2]],
        '3>0': [[0, 0], [1, 0], [-2, 0], [1, -2], [-2, 1]], '0>3': [[0, 0], [-1, 0], [2, 0], [-1, 2], [2, -1]]
    };
    // 180°回転のかべけり（SRS にはないので、よく使われる SRS+ の表。どのブロックも同じ）
    const KICK_180 = {
        '0>2': [[0, 0], [0, 1], [1, 1], [-1, 1], [1, 0], [-1, 0]], '2>0': [[0, 0], [0, -1], [-1, -1], [1, -1], [-1, 0], [1, 0]],
        '1>3': [[0, 0], [1, 0], [1, 2], [1, 1], [0, 2], [0, 1]], '3>1': [[0, 0], [-1, 0], [-1, 2], [-1, 1], [0, 2], [0, 1]]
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
            this.score = 0; this.level = 1; // スコア（tetr.io と同じ: 消した列・Tスピン・B2B×1.5・REN 50×n・全消し・ソフトドロップ1/マス・ハードドロップ2/マス）×レベル
            this.pending = []; // 来ているおじゃま [{ lines, col }]
            this.dead = false; this.time = 0;
            this.gravity = this.opts.gravity || 1; // 1秒に落ちるマス
            this.fall = 0; this.lockT = 0; this.lockResets = 0; this.lastRot = false; this.lastKick = 0;
            this.lastClear = null; this.events = [];
            while (this.queue.length < 6) this.refill();
            this.spawn();
        }
        refill() { if (!this.bag.length) { this.bag = TYPES.split(''); for (let i = 6; i > 0; i--) { const j = Math.floor(this.rand() * (i + 1)); [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]]; } } this.queue.push(this.bag.pop()); }
        // 出てくる高さ: ふつうは見えているいちばん上。ぶつかる・すぐ着地するなら、上の見えない段へ（2段まで）
        spawnY(t) { let y = SPAWN_Y; for (let k = 0; k < TOP_ROWS && (!this.fits(t, 0, 3, y) || !this.fits(t, 0, 3, y + 1)); k++) y--; return y; }
        spawn(type) {
            const t = type || this.queue.shift();
            if (!type) this.refill();
            this.cur = { t, r: 0, x: 3, y: this.spawnY(t) };
            this.lockT = 0; this.lockResets = 0; this.lastRot = false; this.fall = 0; this.lowY = null; this.lowCheck();
            if (!this.fits(this.cur.t, 0, this.cur.x, this.cur.y)) { this.dead = true; this.events.push('dead'); }
            else this.events.push('spawn');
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
        // 新しくいちばん下の段に来たら、のばせる回数をもどす。くらべるのは ブロックの いちばん下のマス（箱の位置は 回すと かわるので使わない）
        //   2026-12-05: I を かべぎわで 回しつづけると 箱の位置だけ下がって 回数がもどり、ずっと置かれなかったのを直した
        bottom() { const c = this.cur; let m = -99; for (const q of CELLS[c.t][c.r]) m = Math.max(m, q[1]); return c.y + m; }
        lowCheck() { const b = this.bottom(); if (b > (this.lowY == null ? -99 : this.lowY)) { this.lowY = b; this.lockResets = 0; this.grounded = false; } }
        // 動かす・回すと 置くまでの時間が もどる（15回まで）。一度 地面についたら、回して うかせても 1回と数える
        touched() { this.lowCheck(); if ((this.onGround() || this.grounded) && this.lockResets < 15) { this.lockT = 0; this.lockResets++; } }
        move(dx) { const c = this.cur; if (this.dead || !this.fits(c.t, c.r, c.x + dx, c.y)) return false; c.x += dx; this.lastRot = false; this.touched(); return true; }
        rotate(d) {
            const c = this.cur; if (this.dead || c.t === 'O') return false;
            const nr = (c.r + d + 4) % 4;
            const tests = (d === 2 ? KICK_180 : c.t === 'I' ? KICK_I : KICK)[`${c.r}>${nr}`];
            for (let i = 0; i < tests.length; i++) {
                const [kx, ky] = tests[i];
                // lastKick: 何番目のずらし方で回ったか（90°回転の5番目＝Tスピントリプルなどは、ミニではなくふつうのTスピンにする）。180°は -1
                if (this.fits(c.t, nr, c.x + kx, c.y - ky)) { c.x += kx; c.y -= ky; c.r = nr; this.lastRot = true; this.lastKick = d === 2 ? -1 : i; this.touched(); return true; }
            }
            return false;
        }
        ghostY() { const c = this.cur; let y = c.y; while (this.fits(c.t, c.r, c.x, y + 1)) y++; return y; }
        softDrop(byPlayer) { const c = this.cur; if (this.fits(c.t, c.r, c.x, c.y + 1)) { c.y++; this.lastRot = false; if (byPlayer) this.score += 1; this.lowCheck(); return true; } return false; }
        hardDrop() { if (this.dead) return; const y = this.ghostY(), c = this.cur; this.events.push({ hard: { t: c.t, r: c.r, x: c.x, from: c.y, to: y } }); this.score += 2 * (y - c.y); if (y !== c.y) this.lastRot = false; c.y = y; this.lock(); }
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
            for (const [cx, cy] of CELLS[c.t][c.r]) { const y = c.y + cy; if (y >= 0) this.board[y][c.x + cx] = c.t; }
            this.pieces++;
            this.events.push({ locked: { t: c.t, cells: CELLS[c.t][c.r].map(([cx, cy]) => [c.x + cx, c.y + cy - (H - VIS)]) } });
            // ライン消し
            const full = [];
            for (let y = 0; y < H; y++) if (this.board[y].every(v => v)) full.push(y);
            const rows = full.map(y => ({ y: y - (H - VIS), cells: this.board[y].slice() }));
            for (const y of full) { this.board.splice(y, 1); this.board.unshift(new Array(W).fill(0)); }
            const n = full.length;
            let atk = 0;
            if (n) {
                this.combo++;
                const special = n === 4 || !!ts;
                const b2bNow = special && this.b2b; // B2B は「前に消したのもむずかしい消し方」のときだけ（2026-12-03: いつも付いていたのを直す）
                const pc = this.board.every(r => r.every(v => !v));
                // スコア
                let pts = ts && !ts.mini ? [400, 800, 1200, 1600][n] : ts ? ([100, 200, 400][n] || 400) : [0, 100, 300, 500, 800][n];
                if (b2bNow) pts *= 1.5;
                if (this.combo > 0) pts += 50 * this.combo;
                if (pc) pts += [0, 800, 1200, 1800, 2000][n] || 2000;
                this.score += Math.round(pts * this.level);
                atk = attackOf(n, !!ts, ts && ts.mini, b2bNow, this.combo, pc);
                this.b2b = special ? true : false;
                this.lines += n;
                if (this.opts.levelUp) this.level = 1 + Math.floor(this.lines / 10);
                this.lastClear = { n, tspin: !!ts, mini: !!(ts && ts.mini), pc, combo: this.combo, b2b: b2bNow, at: this.time, rows };
                this.events.push('clear');
                // 来ているおじゃまを先に打ち消す
                while (atk > 0 && this.pending.length) { const p = this.pending[0]; const k = Math.min(atk, p.lines); p.lines -= k; atk -= k; if (!p.lines) this.pending.shift(); }
                if (atk > 0) { this.sent += atk; this.events.push({ attack: atk }); }
            } else {
                this.combo = -1;
                if (ts) { this.lastClear = { n: 0, tspin: true, mini: ts.mini, at: this.time }; this.score += (ts.mini ? 100 : 400) * this.level; }
                this.applyGarbage();
                this.events.push('lock');
            }
            // 2026-12-03: 見えている場所より上に置いても負けにしない。次のブロックが出られない（重なる）ときだけ負け（spawn で見る）
            this.canHold = true;
            this.spawn();
        }
        receive(lines) { if (lines > 0 && !this.dead) this.pending.push({ lines, col: Math.floor(this.rand() * W), at: this.time + GARBAGE_DELAY }); }
        applyGarbage() {
            let total = 0;
            while (this.pending.length && total < 8) {
                const p = this.pending[0]; if ((p.at || 0) > this.time) break; // まだ 待ちの間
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
        pendingReady() { return this.pending.reduce((s, p) => s + ((p.at || 0) <= this.time ? p.lines : 0), 0); }
        // 時間を進める（重力・置くまでの時間）
        tick(dt, softHeld, sdf) {
            if (this.dead) return;
            this.time += dt;
            const g = softHeld ? Math.max(this.gravity * (sdf || 20), 20) : this.gravity;
            this.fall += g * dt;
            while (this.fall >= 1) { this.fall -= 1; if (!this.softDrop(softHeld)) { this.fall = 0; break; } }
            if (this.onGround()) { this.grounded = true; this.lockT += dt; if (this.lockT >= 0.5) this.lock(); }
            else if (!this.grounded) this.lockT = 0; // 地面についたあとに うかせても 時間は もどらない（とまるだけ）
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
                    let y = SPAWN_Y;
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
        if (level >= 4) { cpuSmart(g, level); return; } // つよい・さいきょう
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

    // ---------------- 🤖 つよいCPU（2026-12-01: つよい・さいきょう） ----------------
    //   置き方を全部さがす（左右・回転・ゆっくり落とす → すきまに差しこむ・Tスピン）。さいきょうは次のブロックまで読む（2手）
    //   点のつけ方（テンプレ）: 穴・でこぼこ・高さ・右か左のはしの「井戸」（テトリス用のたて穴）・Tスピンダブルのくぼみ（TSD）・攻撃・B2B・REN
    const fitsB = (b, t, r, x, y) => { for (const [cx, cy] of CELLS[t][r]) { const X = x + cx, Y = y + cy; if (X < 0 || X >= W || Y >= H) return false; if (Y >= 0 && b[Y][X]) return false; } return true; };
    function rotB(b, t, r, x, y, d) {
        if (t === 'O') return null;
        const nr = (r + d + 4) % 4, tests = (d === 2 ? KICK_180 : t === 'I' ? KICK_I : KICK)[`${r}>${nr}`];
        for (let i = 0; i < tests.length; i++) { const [kx, ky] = tests[i]; if (fitsB(b, t, nr, x + kx, y - ky)) return { x: x + kx, y: y - ky, r: nr, kick: d === 2 ? -1 : i }; }
        return null;
    }
    // 置ける場所と、そこへの動かし方（さがす）
    function searchMoves(b, t, sx, sy, sr) {
        sr = sr || 0;
        const K = (x, y, r) => (r * 64 + y) * 16 + (x + 3);
        const start = { x: sx, y: sy, r: sr, rot: false, kick: 0, path: [] };
        if (!fitsB(b, t, sr, sx, sy)) return [];
        const seen = new Set([K(sx, sy, sr) * 2]), q = [start], ends = new Map();
        for (let qi = 0; qi < q.length && qi < 4000; qi++) {
            const s = q[qi];
            if (!fitsB(b, t, s.r, s.x, s.y + 1)) { const k = K(s.x, s.y, s.r) * 2 + (s.rot ? 1 : 0); if (!ends.has(k)) ends.set(k, s); }
            const nexts = [];
            if (fitsB(b, t, s.r, s.x - 1, s.y)) nexts.push({ x: s.x - 1, y: s.y, r: s.r, rot: false, kick: 0, a: 'L' });
            if (fitsB(b, t, s.r, s.x + 1, s.y)) nexts.push({ x: s.x + 1, y: s.y, r: s.r, rot: false, kick: 0, a: 'R' });
            if (fitsB(b, t, s.r, s.x, s.y + 1)) { let y = s.y + 1; while (fitsB(b, t, s.r, s.x, y + 1)) y++; nexts.push({ x: s.x, y, r: s.r, rot: false, kick: 0, a: 'D' }); }
            for (const [d, a] of [[1, 'CW'], [-1, 'CCW'], [2, 'F']]) { const o = rotB(b, t, s.r, s.x, s.y, d); if (o) nexts.push({ x: o.x, y: o.y, r: o.r, rot: true, kick: o.kick, a }); }
            for (const n of nexts) {
                // 回して着いたところ（Tスピン）は、別の場所としてあつかう
                const k = K(n.x, n.y, n.r) * 2 + (n.rot && t === 'T' ? 1 : 0);
                if (seen.has(k)) continue;
                seen.add(k);
                q.push({ x: n.x, y: n.y, r: n.r, rot: n.rot, kick: n.kick, path: s.path.concat([n.a]) });
            }
        }
        return [...ends.values()];
    }
    // 置いてみる: 新しい盤・消えた段・Tスピン・攻撃
    function placeB(b, t, s, st) {
        let ts = null;
        if (t === 'T' && s.rot) {
            const filled = (x, y) => x < 0 || x >= W || y >= H || (y >= 0 && b[y][x]);
            const cx = s.x + 1, cy = s.y + 1, cor = [[cx - 1, cy - 1], [cx + 1, cy - 1], [cx + 1, cy + 1], [cx - 1, cy + 1]];
            if (cor.filter(([x, y]) => filled(x, y)).length >= 3) { const front = [[0, 1], [1, 2], [2, 3], [3, 0]][s.r]; ts = { mini: front.filter(i => filled(...cor[i])).length < 2 && s.kick !== 4 }; }
        }
        const nb = b.map(row => row.slice());
        let above = true;
        for (const [cx, cy] of CELLS[t][s.r]) { const y = s.y + cy; if (y >= 0) nb[y][s.x + cx] = t; if (y >= H - VIS) above = false; }
        let n = 0;
        for (let y = 0; y < H; y++) if (nb[y].every(v => v)) { nb.splice(y, 1); nb.unshift(new Array(W).fill(0)); n++; }
        const special = n === 4 || (!!ts && n > 0);
        const pc = n > 0 && nb.every(r => r.every(v => !v));
        const combo = n ? st.combo + 1 : -1;
        const atk = n ? attackOf(n, !!ts, ts && ts.mini, special && st.b2b, combo, pc) : 0;
        return { b: nb, n, ts, atk, pc, combo, b2b: n ? special : st.b2b, broke: n > 0 && st.b2b && !special, dead: above && !n };
    }
    function evalSmart(b, r, st) {
        const hs = new Array(W).fill(0); let holes = 0, covered = 0, colT = 0;
        for (let x = 0; x < W; x++) {
            let top = -1;
            for (let y = 0; y < H; y++) { if (b[y][x]) { if (top < 0) { top = y; hs[x] = H - y; } } else if (top >= 0) { holes++; covered += Math.min(6, y - top); } }
            for (let y = H - VIS - 2; y < H - 1; y++) if (!!b[y][x] !== !!b[y + 1][x]) colT++;
        }
        let rowT = 0; for (let y = H - VIS - 2; y < H; y++) { let p = true; for (let x = 0; x < W; x++) { const f = !!b[y][x]; if (f !== p) rowT++; p = f; } if (!p) rowT++; }
        const maxH = Math.max(...hs);
        // 井戸（いちばん低い列）。はし（0 か 9）なら、テトリス用に深いほどよい
        let wc = 0; for (let x = 1; x < W; x++) if (hs[x] < hs[wc]) wc = x;
        const nb = (x) => x < 0 || x >= W ? 99 : hs[x];
        const wellD = Math.min(nb(wc - 1), nb(wc + 1)) - hs[wc];
        let bump = 0, bump2 = 0;
        for (let x = 0; x < W - 1; x++) { if (x === wc || x + 1 === wc) continue; const d = Math.abs(hs[x] - hs[x + 1]); bump += d; bump2 += d * d; }
        let otherWells = 0; for (let x = 0; x < W; x++) { if (x === wc) continue; const d = Math.min(nb(x - 1), nb(x + 1)) - hs[x]; if (d >= 3) otherWells += d - 2; }
        // Tスピンダブルのくぼみ（テンプレ）: 下の段は1マスだけ、上の段は3マスあいていて、どちらかの上に屋根
        let tsd = 0;
        for (let y = H - VIS; y < H - 1 && tsd < 1; y++) for (let x = 0; x <= W - 3; x++) {
            const lo = b[y + 1], mid = b[y], hi = b[y - 1];
            if (!lo[x + 1] && lo[x] && lo[x + 2] && !mid[x] && !mid[x + 1] && !mid[x + 2] && (hi[x] || hi[x + 2]) && !hi[x + 1]) {
                const fl = lo.filter(v => v).length, fm = mid.filter(v => v).length;
                if (fl === W - 1 && fm === W - 3) { tsd = 1; break; }
                if (fl >= W - 3 && fm >= W - 6) tsd = Math.max(tsd, 0.25 + 0.08 * (fl + fm - (2 * W - 9))); // つくっているとちゅうも少し
            }
        }
        let s = -6.5 * holes - 0.6 * covered - 1.1 * colT - 0.45 * rowT - 0.32 * bump - 0.06 * bump2 - 2.2 * otherWells;
        s -= 0.6 * Math.pow(Math.max(0, maxH - 7), 1.4) + (maxH > 15 ? 25 : 0);
        s += (wc === 0 || wc === W - 1 ? 0.9 : 0.35) * Math.min(4, Math.max(0, wellD));
        s += tsd * 3.2;
        // 消したとき
        if (r) {
            const danger = maxH > 11 || st.pending > 3, big = r.n === 4 || (r.ts && r.n >= 2) || r.pc;
            // 安全なときは、テトリス・Tスピンのために小さく消さない（あぶないときは、なんでも消す）
            s += (big || danger ? 3.2 : 0.8) * r.atk;
            if (r.n === 4) s += 4;
            if (r.ts && r.n >= 2) s += 5;
            if (r.n && !big) s += danger ? 1.6 * r.n : -2.2 * r.n;
            if (r.broke) s -= 3.5;
            if (r.b2b) s += 1.2;
            if (r.combo > 0) s += 0.6 * r.combo;
            if (r.pc) s += 20;
            if (r.ts && r.ts.mini && r.n === 0) s -= 1;
            if (r.dead) s -= 1000;
        }
        return s;
    }
    // 2手目（次のブロック）: ふつうに落とすだけで、いちばんよいところ
    function bestDrop(b, t, st) {
        let best = -1e9;
        for (let r = 0; r < 4; r++) {
            if (t === 'O' && r) break;
            for (let x = -2; x < W; x++) {
                let y = SPAWN_Y - 2; if (!fitsB(b, t, r, x, y)) continue;
                while (fitsB(b, t, r, x, y + 1)) y++;
                const p = placeB(b, t, { x, y, r, rot: false, kick: 0 }, st);
                const v = evalSmart(p.b, p, st); if (v > best) best = v;
            }
        }
        return best;
    }
    function cpuSmart(g, level) {
        const st = { b2b: g.b2b, combo: g.combo, pending: g.pendingTotal() };
        const cands = [];
        const tryPiece = (t, hold, next) => {
            const sx = hold ? 3 : g.cur.x, sy = hold ? g.spawnY(t) : g.cur.y, sr = hold ? 0 : g.cur.r;
            for (const s of searchMoves(g.board, t, sx, sy, sr)) {
                const p = placeB(g.board, t, s, st);
                cands.push({ s, t, hold, next, p, v: evalSmart(p.b, p, st) });
            }
        };
        tryPiece(g.cur.t, false, g.queue[0]);
        if (g.canHold) { const ht = g.hold || g.queue[0]; if (ht !== g.cur.t) tryPiece(ht, true, g.hold ? g.queue[0] : g.queue[1]); }
        if (!cands.length) { g.hardDrop(); return; }
        cands.sort((a, b) => b.v - a.v);
        let best = cands[0];
        if (level >= 5) {
            let bv = -1e9;
            for (const c of cands.slice(0, 10)) { const st2 = { b2b: c.p.b2b, combo: c.p.combo, pending: Math.max(0, st.pending - c.p.atk) }; const v = c.v + 0.85 * bestDrop(c.p.b, c.next, st2); if (v > bv) { bv = v; best = c; } }
        }
        if (best.hold) { g.doHold(); if (g.cur.t !== best.t) { g.hardDrop(); return; } }
        // 動かし方どおりに
        for (const a of best.s.path) {
            if (a === 'L') g.move(-1); else if (a === 'R') g.move(1);
            else if (a === 'CW') g.rotate(1); else if (a === 'CCW') g.rotate(-1); else if (a === 'F') g.rotate(2);
            else if (a === 'D') { while (g.softDrop(false)); }
        }
        g.hardDrop();
    }

    // ---------------- 設定（キー・速さ・見た目）。この端末に保存 ----------------
    const ACTIONS = [['left', '◀ 左'], ['right', '▶ 右'], ['soft', '▼ ゆっくり落とす'], ['hard', '⤓ 一気に落とす'], ['cw', '⟳ 右回転'], ['ccw', '⟲ 左回転'], ['r180', '🔄 180°回転'], ['hold', '📦 ホールド']];
    const DEFAULT_KEYS = { left: ['ArrowLeft'], right: ['ArrowRight'], soft: ['ArrowDown'], hard: ['Space'], cw: ['ArrowUp', 'KeyX'], ccw: ['KeyZ', 'ControlLeft'], r180: ['KeyA'], hold: ['KeyC', 'ShiftLeft'] };
    // 横移動は tetr.io と同じ（2026-12-02・ver 3）: DAS 167ms（10フレーム）ためると動き出し、そのあと ARR 33ms ごと（0 なら一瞬で端まで）。
    //   左右を両方押したら、あとから押した方へ動く。DCD: 回転・ホールド・一気に落とすのあと、ためた横移動を少し待つ。SDF: ゆっくり落とすの速さ（×6）
    //   ver が古いときは、DAS・ARR・SDF を1回だけ新しい値に入れかえる（キーはそのまま）
    const DEFAULT_SET = { ver: 3, das: 167, arr: 33, sdf: 6, dcd: 0, ghost: true, grid: true, shake: true, fps: false, keys: DEFAULT_KEYS };
    const keyLabel = code => ({ Space: 'スペース', ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', ShiftLeft: '左Shift', ShiftRight: '右Shift', ControlLeft: '左Ctrl', ControlRight: '右Ctrl', Enter: 'Enter' })[code] || code.replace(/^Key/, '').replace(/^Digit/, '').replace(/^Numpad/, 'テンキー');
    function loadSet() {
        let s = {};
        try { s = JSON.parse(localStorage.getItem('inamu_block_settings') || 'null') || {}; } catch (e) {}
        if (!s.ver || s.ver < 3) { delete s.das; delete s.arr; delete s.sdf; delete s.dcd; s.ver = 3; try { localStorage.setItem('inamu_block_settings', JSON.stringify(s)); } catch (e) {} }
        return { ...DEFAULT_SET, ...s, keys: { ...DEFAULT_KEYS, ...(s.keys || {}) } };
    }

    // ---------------- 画面 ----------------
    const BG = {
        mode: null, level: 3, cpuCount: 1, watchCount: 3, n: 2, raf: 0, el: {}, keys: {}, set: null,
        locals: [], me: null, view: null, opp: {}, names: [], seat: 0, cpuSeats: [], over: false,
        isOpen() { return !!(this.el.root && !this.el.root.hidden); },
        solo() { return this.mode === '40l' || this.mode === 'endless' || this.mode === 'ultra'; },
        activityKey() { return 'block-' + (this.solo() ? 'solo' : this.mode === 'cpu' || this.mode === 'watch' ? 'cpu' : 'menu'); },
        init() {
            this.set = loadSet();
            const root = document.createElement('div');
            root.id = 'bk-root'; root.className = 'mg-root'; root.hidden = true;
            root.innerHTML = `
                <div id="bk-setup" class="bg-panel bk-setup">
                    <h2>🟦 ブロック</h2>
                    <div class="bk-modes">
                        <button id="bk-btn-40" class="bk-mode"><span class="bk-mode-ic">⏱</span><b>40ライン</b><small id="bk-best"></small></button>
                        <button id="bk-btn-ultra" class="bk-mode"><span class="bk-mode-ic">⚡</span><b>ウルトラ</b><small id="bk-best-u"></small></button>
                        <button id="bk-btn-endless" class="bk-mode"><span class="bk-mode-ic">♾</span><b>エンドレス</b><small id="bk-best-e"></small></button>
                        <button id="bk-btn-erank" class="bk-mode"><span class="bk-mode-ic">🏆</span><b>エンドレスのランキング</b><small>みんなの最高スコア</small></button>
                        <div class="bk-mode bk-mode-box"><button id="bk-btn-cpu" class="bk-mode-main"><span class="bk-mode-ic">🤖</span><b>CPUバトル</b></button>
                            <div class="bg-choice bk-mini" id="bk-cpun"><button data-n="1">1体</button><button data-n="2">2体</button><button data-n="3">3体</button></div></div>
                        <div class="bk-mode bk-mode-box"><button id="bk-btn-watch" class="bk-mode-main"><span class="bk-mode-ic">👀</span><b>CPU観戦</b></button>
                            <div class="bg-choice bk-mini" id="bk-watchn"><button data-n="2">2体</button><button data-n="3">3体</button><button data-n="4">4体</button></div></div>
                    </div>
                    <div class="bg-row bk-row"><span class="bg-label">CPUの強さ</span><div class="bg-choice" id="bk-level"><button data-lv="1">とてもよわい</button><button data-lv="2">よわい</button><button data-lv="3">ふつう</button><button data-lv="4">つよい</button><button data-lv="5">さいきょう</button></div></div>
                    <div class="bg-mode bk-online"><div class="bg-mode-title">🌐 部屋で対戦</div>
                        <div class="bg-row"><span class="bg-label">人数</span><div class="bg-choice" id="bk-n"><button data-n="2">2人</button><button data-n="3">3人</button><button data-n="4">4人</button></div></div><div class="bg-note">空いた席にはCPUが入ります。</div>
                        <div id="bk-lobby"></div></div>
                    <div class="bg-choice bk-foot"><button id="bk-btn-set">⚙ 設定・キー</button><button id="bk-btn-help">ℹ 遊び方</button><button id="bk-btn-close">🏠 ホーム</button></div>
                </div>
                <div id="bk-game" hidden>
                    <div class="mg-top"><div class="mg-title" id="bk-title">🟦 ブロック</div><div class="bg-top-btns"><button id="bk-btn-retry" title="やり直す">🔁</button><button id="bk-btn-set2" title="設定">⚙</button><button id="bk-btn-exit" title="やめる">🚪</button></div></div>
                    <div id="bk-field">
                        <div id="bk-mainwrap"><canvas id="bk-main"></canvas><div id="bk-banner"></div></div>
                        <div id="bk-opps"></div>
                    </div>
                    <div id="bk-touch">
                        <button data-k="left">◀</button><button data-k="soft">▼</button><button data-k="right">▶</button>
                        <button data-k="ccw">⟲</button><button data-k="cw">⟳</button><button data-k="hold">📦</button><button data-k="hard" class="bk-hard">⤓</button>
                    </div>
                    <div id="bk-msg" class="mg-msg"></div>
                </div>
                <div id="bk-dialog" class="mg-dialog" hidden><div class="bg-panel" id="bk-dialog-body"></div></div>`;
            document.body.appendChild(root);
            const $ = id => root.querySelector('#' + id);
            this.el = { bestU: $('bk-best-u'), bestE: $('bk-best-e'), root, setup: $('bk-setup'), game: $('bk-game'), main: $('bk-main'), opps: $('bk-opps'), msg: $('bk-msg'), title: $('bk-title'), banner: $('bk-banner'), lobby: $('bk-lobby'), dialog: $('bk-dialog'), dialogBody: $('bk-dialog-body'), best: $('bk-best') };
            if (window.wideSetup) wideSetup(this.el.setup, '.bk-online');
            const choice = (id, fn) => { $(id).onclick = e => { const b = e.target.closest('button'); if (b) { fn(b); this.renderSetup(); } }; };
            choice('bk-level', b => { this.level = +b.dataset.lv; });
            choice('bk-n', b => { this.n = +b.dataset.n; });
            choice('bk-cpun', b => { this.cpuCount = +b.dataset.n; });
            choice('bk-watchn', b => { this.watchCount = +b.dataset.n; });
            $('bk-btn-40').onclick = () => this.start('40l');
            $('bk-btn-endless').onclick = () => this.start('endless');
            $('bk-btn-ultra').onclick = () => this.start('ultra');
            $('bk-btn-erank').onclick = () => this.openEndlessRank();
            $('bk-btn-cpu').onclick = () => this.start('cpu');
            $('bk-btn-watch').onclick = () => this.start('watch');
            $('bk-btn-close').onclick = () => this.close();
            $('bk-btn-set').onclick = () => this.openSettings();
            $('bk-btn-set2').onclick = () => this.openSettings();
            $('bk-btn-help').onclick = () => this.dialog('ℹ 遊び方', '落ちてくるブロックを並べて、横1列そろえると消える。2列以上・Tスピン・REN（続けて消す）で、相手に「おじゃまライン」を送れる。上までつまったら負け。\n\nキーは ⚙ 設定 で変えられる（はじめは ←→ 移動・↓ ゆっくり・スペース 一気に落とす・↑/X 右回転・Z 左回転・A 180°・C/Shift ホールド）。スマホは画面のボタン。', [['OK', () => {}]]);
            $('bk-btn-exit').onclick = () => { if (this.mode && !this.over && !this.solo()) this.dialog('やめますか？', '', [['🚪 やめる', () => this.toSetup()], ['続ける', () => {}]]); else this.toSetup(); };
            $('bk-btn-retry').onclick = () => { if (this.mode && this.mode !== 'online') this.start(this.mode); };
            window.addEventListener('keydown', e => this.key(e, true));
            window.addEventListener('keyup', e => this.key(e, false));
            window.addEventListener('blur', () => this.releaseAll()); // ほかの画面にうつったら、押しっぱなしをやめる
            document.addEventListener('visibilitychange', () => { if (document.hidden) this.releaseAll(); });
            root.querySelectorAll('#bk-touch button').forEach(b => {
                const k = b.dataset.k;
                const down = ev => { ev.preventDefault(); this.press(k, true); };
                const up = ev => { ev.preventDefault(); this.press(k, false); };
                b.addEventListener('pointerdown', down); b.addEventListener('pointerup', up); b.addEventListener('pointerleave', up); b.addEventListener('pointercancel', up);
            });
            window.addEventListener('resize', () => { if (this.isOpen() && this.mode) this.layout(); });
        },
        saveSet() { try { localStorage.setItem('inamu_block_settings', JSON.stringify(this.set)); } catch (e) {} },
        open() {
            if (!this.el.root) this.init();
            if (window.closeOtherGames) closeOtherGames(this);
            this.el.root.hidden = false;
            this.toSetup();
            if (!this._erep) { this._erep = 1; setTimeout(() => this.reportEndless(), 1500); } // 🏆 前からの自己ベストも、ランキングへ（1回だけ）
        },
        close() {
            this.stop();
            if (window.Lobby && Lobby.box === this.el.lobby) Lobby.unmount();
            if (this.mode === 'online') send({ type: 'xg_leave' });
            this.mode = null;
            if (this.el.root) this.el.root.hidden = true;
            if (window.Hub && Hub.current === 'block') Hub.renderRecords();
        },
        toSetup() {
            this.stop();
            if (this.mode === 'online') send({ type: 'xg_leave' });
            this.mode = null;
            this.el.game.hidden = true; this.el.setup.hidden = false; this.el.dialog.hidden = true;
            this.renderSetup();
            if (window.Lobby) Lobby.mount(this.el.lobby, 'block', { settings: () => ({ n: this.n, level: this.level }) });
        },
        renderSetup() {
            const r = this.el.root, on = (sel, f) => r.querySelectorAll(sel + ' button').forEach(b => b.classList.toggle('on', f(b)));
            on('#bk-level', b => +b.dataset.lv === this.level);
            on('#bk-n', b => +b.dataset.n === this.n);
            on('#bk-cpun', b => +b.dataset.n === this.cpuCount);
            on('#bk-watchn', b => +b.dataset.n === this.watchCount);
            const best = +(localStorage.getItem('inamu_block_40l') || 0);
            this.el.best.textContent = best ? `🏆 ${fmt(best)}` : '';
            const be = endlessBest();
            this.el.bestE.textContent = be.score ? `🏆 ${be.score.toLocaleString()}` : '死ぬまで続く';
            const bu = ultraBest();
            this.el.bestU.textContent = bu.score ? `🏆 ${bu.score.toLocaleString()}` : '2分のスコアアタック';
        },
        stop() { cancelAnimationFrame(this.raf); this.raf = 0; clearInterval(this.netTimer); this.keys = {}; },

        // ---------------- 設定の画面 ----------------
        openSettings() {
            const S = this.set, body = this.el.dialogBody;
            body.innerHTML = '';
            const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
            body.appendChild(mk('h3', '', '⚙ 設定'));
            const slider = (label, key, min, max, step, unit, fmtv) => {
                const row = mk('div', 'bk-set-row');
                const lab = mk('span', 'bk-set-lab', label), val = mk('b', 'bk-set-val');
                const inp = document.createElement('input'); inp.type = 'range'; inp.min = min; inp.max = max; inp.step = step; inp.value = S[key];
                const show = () => { val.textContent = fmtv ? fmtv(+inp.value) : inp.value + unit; };
                inp.oninput = () => { S[key] = +inp.value; show(); this.saveSet(); };
                show(); row.append(lab, inp, val); return row;
            };
            body.appendChild(slider('⏳ 動き出すまで（DAS）', 'das', 0, 300, 1, 'ms'));
            body.appendChild(slider('⏩ 横に動く間かく（ARR）', 'arr', 0, 300, 1, 'ms', v => v === 0 ? '一瞬' : v + 'ms'));
            body.appendChild(slider('⏸ 回転のあと待つ（DCD）', 'dcd', 0, 200, 1, 'ms'));
            body.appendChild(slider('▼ ゆっくり落とす速さ（SDF）', 'sdf', 2, 41, 1, '', v => v >= 41 ? '一瞬' : '×' + v));
            body.appendChild(mk('div', 'bk-set-sub', 'tetr.io と同じ動き方: 左右を両方押すと、あとから押した方へ動く。ARR を 0 にすると、ためたあと一瞬で端まで（はじめは DAS 167ms・ARR 33ms・DCD 0ms・SDF ×6）'));
            const toggles = mk('div', 'bk-set-toggles');
            [['ghost', '👻 ゴースト'], ['grid', '#️⃣ マス目の線'], ['shake', '📳 ゆれ'], ['fps', '📈 FPS表示']].forEach(([k, l]) => {
                const b = mk('button', S[k] ? 'on' : '', l); b.onclick = () => { S[k] = !S[k]; b.classList.toggle('on', S[k]); this.saveSet(); }; toggles.appendChild(b);
            });
            body.appendChild(toggles);
            body.appendChild(mk('div', 'bk-set-sub', '⌨ キー（押して、使いたいキーを押す。Esc でやめる）'));
            const grid = mk('div', 'bk-keys');
            const renderKeys = () => {
                grid.innerHTML = '';
                ACTIONS.forEach(([a, label]) => {
                    const row = mk('div', 'bk-key-row');
                    row.appendChild(mk('span', '', label));
                    const b = mk('button', 'bk-key', (S.keys[a] || []).map(keyLabel).join(' / ') || '－');
                    b.onclick = () => {
                        b.textContent = '…キーを押す'; b.classList.add('wait');
                        const onKey = e => {
                            e.preventDefault(); e.stopPropagation();
                            window.removeEventListener('keydown', onKey, true);
                            if (e.code !== 'Escape') {
                                for (const k in S.keys) S.keys[k] = (S.keys[k] || []).filter(c => c !== e.code); // ほかの動きと重ならないように
                                S.keys[a] = [e.code].concat((S.keys[a] || []).filter(c => c !== e.code)).slice(0, 2);
                                this.saveSet();
                            }
                            renderKeys();
                        };
                        window.addEventListener('keydown', onKey, true);
                    };
                    row.appendChild(b); grid.appendChild(row);
                });
            };
            renderKeys();
            body.appendChild(grid);
            const row = mk('div', 'bg-choice');
            const reset = mk('button', '', '↩ はじめにもどす'); reset.onclick = () => { this.set = { ...DEFAULT_SET, keys: { ...DEFAULT_KEYS } }; this.saveSet(); this.openSettings(); };
            const ok = mk('button', '', '✅ OK'); ok.onclick = () => { this.el.dialog.hidden = true; };
            row.append(reset, ok); body.appendChild(row);
            this.el.dialog.hidden = false;
        },

        // ---------------- 始める ----------------
        // locals: この画面で動かすゲーム（自分・CPU）。オンラインでは自分と、部屋を作った人ならCPUの席も
        start(mode, opts) {
            this.stop();
            if (window.Lobby && Lobby.box === this.el.lobby) Lobby.unmount();
            this.mode = mode; this.over = false; this.opp = {}; this.sentDead = {};
            if (mode !== 'online') this.skins = [];
            const seed = (opts && opts.seed) || Math.floor(Math.random() * 2 ** 31);
            this.locals = [];
            const myName = (document.getElementById('player-name') || {}).value || 'あなた';
            if (mode === '40l' || mode === 'ultra') this.locals.push({ seat: 0, g: new Game(seed, {}), cpu: false, name: myName });
            else if (mode === 'endless') { this.locals.push({ seat: 0, g: new Game(seed, { levelUp: true }), cpu: false, name: myName }); this.garbT = 14; }
            else if (mode === 'cpu') {
                this.locals.push({ seat: 0, g: new Game(seed, {}), cpu: false, name: myName });
                for (let i = 1; i <= this.cpuCount; i++) this.locals.push({ seat: i, g: new Game(seed ^ (0x5a5a5a * i), {}), cpu: true, name: `🤖${i}`, t: Math.random() * 0.3 });
            } else if (mode === 'watch') {
                for (let i = 0; i < this.watchCount; i++) this.locals.push({ seat: i, g: new Game(seed ^ (0x3c3c3c * (i + 1)), {}), cpu: true, name: `🤖${i + 1}`, t: Math.random() * 0.3 });
            } else if (mode === 'online') {
                this.locals.push({ seat: this.seat, g: new Game(seed, {}), cpu: false, name: myName });
                if (this.isHost) this.cpuSeats.forEach(s => this.locals.push({ seat: s, g: new Game(seed ^ (0x777 * (s + 1)), {}), cpu: true, name: this.names[s], t: Math.random() * 0.3 }));
            }
            this.me = this.locals.find(l => !l.cpu) || null;
            this.view = this.me || this.locals[0];
            this.el.setup.hidden = true; this.el.game.hidden = false; this.el.dialog.hidden = true;
            this.el.title.textContent = { endless: '♾ エンドレス', '40l': '⏱ 40ライン', ultra: '⚡ ウルトラ（2分のスコアアタック）', cpu: `🤖 CPUバトル（${CPU_JP[this.level]}）`, watch: `👀 CPU観戦（${CPU_JP[this.level]}）`, online: '🌐 オンライン' }[mode];
            this.el.root.querySelector('#bk-btn-retry').hidden = mode === 'online';
            this.layout();
            this.countdown = 2.4; this.elapsed = 0; this.dir = null; this._ucnt = 0;
            this.say(mode === 'watch' ? '👀 CPUどうしのバトル。最後まで残るのは？' : '');
            this.last = performance.now();
            const loop = now => { this.raf = requestAnimationFrame(loop); const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now; this.update(dt); this.draw(); };
            this.raf = requestAnimationFrame(loop);
            if (mode === 'online') this.netTimer = setInterval(() => this.sendState(), 200);
            snd('ui', 'count');
        },
        // 画面に出す相手（ミニ盤）
        others() {
            const list = this.locals.filter(l => l !== this.view).map(l => ({ key: 'L' + l.seat, name: l.name, local: l }));
            if (this.mode === 'online') this.names.forEach((nm, s) => { if (!this.locals.some(l => l.seat === s)) list.push({ key: 'R' + s, name: nm, seat: s }); });
            return list;
        },
        layout() {
            const vw = window.innerWidth, vh = window.innerHeight;
            const touch = matchMedia('(pointer: coarse)').matches;
            this.el.root.querySelector('#bk-touch').style.display = touch && this.me ? '' : 'none';
            const others = this.others(), opps = others.length;
            const narrow = vw < 640;
            this.side = narrow ? 3.6 : 5;
            const landscapeTouch = touch && vw > vh;
            const availH = vh - (touch && !landscapeTouch && this.me ? 250 : 100);
            const oppRatio = opps === 1 ? (narrow ? 0.42 : 0.8) : (narrow ? 0.4 : 0.5);
            const widthCells = W + this.side * 2 + (opps === 1 ? W * oppRatio + 1.5 : opps > 1 && !narrow ? (W * oppRatio + 1) * Math.min(opps, 2) : 0);
            this.cell = Math.max(12, Math.floor(Math.min(availH / (VIS + TOP_ROWS), (Math.min(vw, 1200) - 24) / widthCells)));
            const c = this.el.main, cs = this.cell;
            // 🖥 高解像度の画面では、こまかく描く（ぼやけない）
            const dpr = this.dpr = window.Gfx ? Gfx.dpr(2) : Math.min(2, window.devicePixelRatio || 1), cw = Math.round((W + this.side * 2) * cs), ch = (VIS + TOP_ROWS) * cs + 4;
            c.width = Math.round(cw * dpr); c.height = Math.round(ch * dpr); c.style.width = cw + 'px'; c.style.height = ch + 'px';
            this.el.opps.innerHTML = '';
            this.oppCanvas = {};
            others.forEach(o => {
                const box = document.createElement('div'); box.className = 'bk-opp';
                const cv = document.createElement('canvas'); const oc = Math.max(7, Math.floor(cs * oppRatio));
                cv.width = W * oc + 4; cv.height = VIS * oc + 4; cv.dataset.cell = oc;
                const nm = document.createElement('div'); nm.className = 'bk-opp-name'; nm.textContent = o.name;
                box.append(nm, cv); this.el.opps.appendChild(box); this.oppCanvas[o.key] = cv;
            });
        },

        // ---------------- 操作（キーは設定から） ----------------
        key(e, down) {
            if (!down && this.keys) { const k0 = ACTIONS.map(a => a[0]).find(a => (this.set.keys[a] || []).includes(e.code)); if (k0 && this.keys[k0 === 'r180' ? '180' : k0]) { this.press(k0 === 'r180' ? '180' : k0, false); return; } }
            if (!this.isOpen() || this.el.game.hidden || !this.mode || !this.el.dialog.hidden) return;
            if (document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
            const k = ACTIONS.map(a => a[0]).find(a => (this.set.keys[a] || []).includes(e.code));
            if (!k) return;
            e.preventDefault();
            if (down && e.repeat) return;
            this.press(k === 'r180' ? '180' : k, down);
        },
        press(k, down) {
            const g = this.me && this.me.g;
            // ⏩ 先行入力（2026-12-01）: カウントダウンの間に押したものは覚えておいて、GO のときに使う（一気に落とすは使わない）。左右は押しっぱなしで DAS がたまる
            if (g && this.countdown > 0 && !this.over && !g.dead && this.set.buffer !== false) {
                this.buf = (this.buf || []).filter(x => x !== k);
                if (down && k !== 'hard') { this.buf.push(k); if (k === 'left' || k === 'right') { this.keys[k] = { t: 0, rep: 0 }; this.dir = k; } else if (k === 'soft') this.keys.soft = { t: 0 }; }
                else if (!down) { this.keys[k] = null; if (k === this.dir) { const o = k === 'left' ? 'right' : 'left'; this.dir = this.keys[o] ? o : null; } }
                return;
            }
            if (!g || this.countdown > 0 || this.over || g.dead) { this.keys[k] = null; if (k === this.dir) this.dir = null; return; }
            if (!down) {
                this.keys[k] = null;
                // 左右を両方押していて、あとの方をはなしたら、まだ押している方へ（そこから DAS をためなおす）
                if (k === this.dir) { const o = k === 'left' ? 'right' : 'left'; this.dir = null; if (this.keys[o]) { this.dir = o; this.keys[o].t = 0; this.keys[o].rep = 0; if (g.move(o === 'left' ? -1 : 1)) snd('bk', 'move', { gap: 25 }); } }
                return;
            }
            if (k === 'left' || k === 'right') { this.keys[k] = { t: 0, rep: 0 }; this.dir = k; if (g.move(k === 'left' ? -1 : 1)) snd('bk', 'move', { gap: 25 }); return; }
            if (k === 'soft') { this.keys.soft = { t: 0 }; if (this.set.sdf >= 41) while (g.softDrop(true)); snd('bk', 'soft', { gap: 40 }); return; }
            if (k === 'hard') { g.hardDrop(); this.cut(); return; }
            let ok = false;
            if (k === 'cw') ok = g.rotate(1);
            else if (k === 'ccw') ok = g.rotate(-1);
            else if (k === '180') ok = g.rotate(2);
            else if (k === 'hold') { const was = g.canHold; g.doHold(); if (was) { snd('bk', 'hold', { gap: 0 }); this.cut(); } return; }
            if (ok) this.cut();
            if (ok) snd('bk', g.cur.t === 'T' && g.tspinCheck() ? 'rotspin' : 'rotate', { gap: 20 });
        },
        releaseAll() { if (!this.keys) return; for (const k of ['left', 'right', 'soft']) this.keys[k] = null; this.dir = null; },
        // ⏸ DCD: 回転・ホールド・一気に落としたあと、ためてある横移動を少し待つ
        cut() { const h = this.dir && this.keys[this.dir], d = this.set.dcd || 0; if (h && d > 0 && h.t >= this.set.das) h.rep = Math.min(h.rep, -d); },
        handleHeld(dt) {
            const g = this.me && this.me.g; if (!g) return;
            const S = this.set, k = this.dir, h = k && this.keys[k];
            if (h) {
                const was = h.t, step = k === 'left' ? -1 : 1; h.t += dt * 1000;
                if (h.t >= S.das) {
                    // たまった瞬間に1マス（ARR 0 なら端まで）、そのあとは ARR ごと
                    h.rep += was < S.das ? (h.t - S.das) + (S.arr || 0) : dt * 1000;
                    if (h.rep >= 0) {
                        if (!S.arr) { let m = false; while (g.move(step)) m = true; if (m) snd('bk', 'move', { gap: 60 }); h.rep = 0; }
                        else while (h.rep >= S.arr) { h.rep -= S.arr; if (!g.move(step)) { h.rep = Math.min(h.rep, S.arr); break; } snd('bk', 'move', { gap: 45 }); }
                    }
                }
            }
            if (this.keys.soft && S.sdf >= 41) while (g.softDrop(true));
        },

        update(dt) {
            if (this.countdown > 0) {
                const before = Math.ceil(this.countdown); this.countdown -= dt;
                for (const k of ['left', 'right']) if (this.keys[k]) this.keys[k].t += dt * 1000; // ⏩ DAS をためる
                if (Math.ceil(this.countdown) !== before && this.countdown > 0) snd('ui', 'count');
                if (this.countdown <= 0) {
                    snd('ui', 'go');
                    // ⏩ 先行入力: ホールド → 回転 → 左右 の順に
                    const b = this.buf || []; this.buf = [];
                    const held = { left: this.keys.left, right: this.keys.right, soft: this.keys.soft }, last = this.dir;
                    ['hold', 'cw', 'ccw', '180'].forEach(k => { if (b.includes(k)) this.press(k, true); });
                    (last === 'left' ? ['right', 'left'] : ['left', 'right']).forEach(k => { if (held[k]) { const t = held[k].t; this.press(k, true); if (this.keys[k]) this.keys[k].t = t; } });
                    if (held.soft) this.press('soft', true);
                }
                return;
            }
            if (this.over) return;
            this.elapsed += dt;
            this.handleHeld(dt);
            let gv = this.mode === '40l' ? 1 + this.elapsed / 60 : this.mode === 'ultra' ? 1.2 : 1 + this.elapsed / 30;
            if (this.mode === 'ultra') { const left = ULTRA - this.elapsed; if (left <= 10 && left > 0 && Math.ceil(left) !== this._ucnt) { this._ucnt = Math.ceil(left); snd('ui', 'count'); } }
            if (this.mode === 'endless' && this.me) {
                const lv = this.me.g.level, sec = Math.pow(Math.max(0.05, 0.8 - (lv - 1) * 0.007), lv - 1);
                gv = Math.min(60, Math.max(1 / sec, 1 + this.elapsed / 40));
                this.garbT -= dt;
                if (this.garbT <= 0 && !this.me.g.dead) { this.me.g.receive(this.elapsed > 240 ? 2 : 1); this.garbT = Math.max(3, 13 - this.elapsed / 25); }
            }
            const pps = [0, 0.5, 0.9, 1.5, 2.3, 3.2][this.level] * (1 + this.elapsed / 240);
            for (const l of this.locals) {
                if (l.g.dead) continue;
                l.g.gravity = gv;
                if (l.cpu) {
                    l.g.tick(dt, false);
                    l.t = (l.t || 0) + dt;
                    if (l.t >= 1 / pps) { l.t = 0; cpuStep(l.g, this.level); }
                } else l.g.tick(dt, !!this.keys.soft, Math.min(40, this.set.sdf));
            }
            this.handleEvents();
            const vg = this.view && this.view.g;
            if (vg && !vg.dead && vg.height() > 15) { this.dangerT = (this.dangerT || 0) - dt; if (this.dangerT <= 0) { this.dangerT = 0.9; snd('bk', 'danger', { gap: 0 }); } } else this.dangerT = 0;
            this.checkEnd();
        },
        // おじゃまを送る相手: 生きている相手からランダム
        handleEvents() {
            for (const l of this.locals) {
                const evs = l.g.events; l.g.events = [];
                const viewing = l === this.view;
                for (const e of evs) {
                    if (e === 'clear' && l === this.me && !l.cpu && window.Meta) { const c = l.g.lastClear; Meta.emit('block', 'clear', { n: c.n, tspin: c.tspin, mini: c.mini, pc: c.pc, combo: c.combo, b2b: c.b2b }); }
                    if (e === 'clear' && viewing) { const c = l.g.lastClear; this.clearFx(c); this.showBanner(c); }
                    else if (e === 'lock' && viewing) snd('bk', 'lock', { gap: 40 });
                    else if (e === 'garbage' && viewing) { snd('bk', 'garbage', { gap: 80 }); this.addFx({ k: 'garbage', dur: 450 }); if (this.set.shake) this.shakeT = 0.25; }
                    else if (e === 'dead' && viewing) this.koFx(l.g);
                    else if (e && e.hard && viewing) { this.addFx({ k: 'trail', dur: 220, ...e.hard }); snd('bk', 'hard', { gap: 0 }); if (this.set.shake) this.bumpT = 0.09; this.hardFx(e.hard, l); }
                    else if (e && e.locked && viewing) this.addFx({ k: 'lockflash', dur: 180, cells: e.locked.cells });
                    if (e && e.attack && viewing) { snd('bk', 'attack', { gap: 0 }); this.addFx({ k: 'atk', dur: 900, n: e.attack }); }
                    if (e && e.attack) {
                        if (this.mode === 'online') send({ type: 'xg_attack', lines: e.attack, as: l.seat });
                        else { const tg = this.locals.filter(o => o !== l && !o.g.dead); if (tg.length) tg[Math.floor(Math.random() * tg.length)].g.receive(e.attack); }
                    }
                }
            }
        },
        addFx(f) { f.at = performance.now(); (this.fx = this.fx || []).push(f); if (this.fx.length > 60) this.fx.shift(); },
        burst(px, py, col, n, sp) { const P = this.bparts = this.bparts || []; for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, v = (sp || 1) * (60 + Math.random() * 260); P.push({ x: px, y: py, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, life: 0.5 + Math.random() * 0.5, c: col, s: 2 + Math.random() * 3 }); } if (P.length > 700) P.splice(0, P.length - 700); },
        clearFx(c) {
            const cs = this.cell, ox = cs * (this.side || 5), oy = 2 + TOP_ROWS * cs, pitch = 1 + 0.06 * Math.min(12, Math.max(0, c.combo || 0));
            // ✨ スキンのつぶ（消した段に）
            const skId = this.view === this.me && window.Skins ? Skins.on('block') : null;
            if (skId) { const cv = this.el.main, r = cv.getBoundingClientRect(), k = r.width / (cv.width / (this.dpr || 1)); (c.rows || []).forEach(rw => { if (rw.y >= 0) for (let i = 0; i < W; i += 3) Skins.fx('block', skId, { x: r.left + (ox + (i + 1) * cs) * k, y: r.top + (oy + (rw.y + 0.5) * cs) * k }, c.n >= 4 || c.tspin ? 0.9 : 0.6); }); }
            snd('bk', c.pc ? 'pc' : c.tspin ? 'tspin' : 'clear' + Math.min(4, c.n), { gap: 0, pitch });
            if (c.b2b) setTimeout(() => snd('bk', 'b2b', { gap: 0 }), 120);
            (c.rows || []).forEach(r => {
                this.addFx({ k: 'row', dur: 320, y: r.y });
                if (r.y >= 0) r.cells.forEach((v, i) => { if (v) this.burst(ox + (i + 0.5) * cs, oy + (r.y + 0.5) * cs, COLORS[v], c.n >= 4 || c.tspin ? 4 : 2, c.n >= 4 ? 1.4 : 1); });
            });
            if (c.pc) { this.addFx({ k: 'text', dur: 1600, text: 'ALL CLEAR!', rainbow: true }); for (let i = 0; i < 80; i++) this.burst(ox + Math.random() * W * cs, oy + Math.random() * VIS * cs, Object.values(COLORS)[i % 7], 1, 1.5); }
            else if (c.tspin && c.n) this.addFx({ k: 'text', dur: 1000, text: `T-SPIN ${['', 'SINGLE', 'DOUBLE', 'TRIPLE'][c.n] || ''}`, col: '#c77dff' });
            else if (c.n >= 4) this.addFx({ k: 'text', dur: 1000, text: 'QUAD!', col: '#5ee7ff' });
            if (c.n >= 4 || (c.tspin && c.n >= 2) || c.pc) { if (this.set.shake) this.shakeT = Math.max(this.shakeT || 0, 0.18); }
        },
        // ✨ 一気に落としたところに、スキンのつぶ（小さく）
        hardFx(h, l) {
            const skId = l === this.me && window.Skins ? Skins.on('block') : null; if (!skId) return;
            const cv = this.el.main, r = cv.getBoundingClientRect(), k = r.width / (cv.width / (this.dpr || 1)), cs = this.cell, ox = cs * (this.side || 5), oy = 2 + TOP_ROWS * cs;
            const cl = CELLS[h.t][h.r], bx = h.x + cl.reduce((a, c) => a + c[0], 0) / 4 + 0.5, by = h.to + Math.max(...cl.map(c => c[1])) + 1 - (H - VIS);
            Skins.fx('block', skId, { x: r.left + (ox + bx * cs) * k, y: r.top + (oy + by * cs) * k }, 0.5);
        },
        koFx(g) {
            snd('bk', 'ko', { gap: 0 });
            const cs = this.cell, ox = cs * (this.side || 5), oy = 2 + TOP_ROWS * cs;
            for (let y = 0; y < VIS; y += 2) for (let i = 0; i < W; i += 2) { const v = g.board[H - VIS + y][i]; if (v) this.burst(ox + (i + 0.5) * cs, oy + (y + 0.5) * cs, COLORS[v], 1, 1.6); }
            this.addFx({ k: 'text', dur: 1400, text: 'K.O.', col: '#ff6b81' });
            if (this.set.shake) this.shakeT = 0.4;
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
            const alive = this.locals.filter(l => !l.g.dead);
            if (this.mode === 'endless') {
                const g = this.me.g;
                if (g.dead) {
                    this.over = true;
                    const b = endlessBest(), nb = g.score > (b.score || 0);
                    if (nb) try { localStorage.setItem('inamu_block_endless', JSON.stringify({ score: g.score, lines: g.lines, level: g.level, time: this.elapsed })); } catch (e) {}
                    if (nb) this.reportEndless(); // 🏆 みんなのランキングへ
                    snd('ui', nb ? 'win' : 'lose');
                    if (window.Meta) Meta.emit('block', 'result', { mode: 'endless', score: g.score, lines: g.lines, time: this.elapsed });
                    this.result(nb ? '🏆 自己ベスト！' : '💥 おしまい', `⭐ スコア ${g.score.toLocaleString()}\nレベル ${g.level}・${g.lines}ライン・⏱ ${fmt(this.elapsed)}${nb ? '' : `\n🏆 ベスト ${(b.score || 0).toLocaleString()}`}`);
                }
            } else if (this.mode === 'ultra') {
                const g = this.me.g;
                if (this.elapsed >= ULTRA && !g.dead) {
                    this.over = true; this.elapsed = ULTRA;
                    const b = ultraBest(), nb = g.score > (b.score || 0);
                    if (nb) try { localStorage.setItem('inamu_block_ultra', JSON.stringify({ score: g.score, lines: g.lines, pieces: g.pieces })); } catch (e) {}
                    snd('ui', 'win');
                    if (window.Meta) Meta.emit('block', 'result', { mode: 'ultra', done: true, score: g.score, lines: g.lines });
                    this.result(nb ? '🏆 自己ベスト！' : '⏱ タイムアップ！', `⭐ スコア ${g.score.toLocaleString()}\n${g.lines}ライン・${g.pieces}個・${(g.pieces / ULTRA).toFixed(2)}個/秒${nb ? '' : `\n🏆 ベスト ${(b.score || 0).toLocaleString()}`}`);
                } else if (g.dead) { this.over = true; snd('ui', 'lose'); this.result('💥 おしまい', `⭐ ${g.score.toLocaleString()}・${g.lines}ライン（2分たつ前につまると、記録になりません）`); }
            } else if (this.mode === '40l') {
                const g = this.me.g;
                if (g.lines >= 40) {
                    this.over = true;
                    const t = this.elapsed, best = +(localStorage.getItem('inamu_block_40l') || 0), nb = !best || t < best;
                    if (nb) try { localStorage.setItem('inamu_block_40l', String(t)); } catch (e) {}
                    snd('ui', 'win');
                    if (window.Meta) Meta.emit('block', 'result', { mode: '40l', done: true, time: t });
                    this.result('🏁 40ライン！', `⏱ ${fmt(t)}${nb ? '　🏆 自己ベスト！' : `（🏆 ${fmt(best)}）`}\n${g.pieces}個・${(g.pieces / t).toFixed(2)}個/秒・⭐ ${g.score.toLocaleString()}`);
                } else if (g.dead) { this.over = true; snd('ui', 'lose'); this.result('💥 おしまい', `${g.lines}ライン`); }
            } else if (this.mode === 'cpu') {
                if (this.me.g.dead || alive.length <= 1) {
                    this.over = true;
                    const win = !this.me.g.dead;
                    const place = win ? 1 : alive.length + 1;
                    if (window.Records) Records.add('block', { win, mode: 'cpu' });
                    if (window.Meta) Meta.emit('block', 'result', { mode: 'cpu', win, level: this.level, cpus: this.locals.length - 1 });
                    snd('ui', win ? 'win' : 'lose');
                    this.result(win ? '🏆 あなたの勝ち！' : `💥 ${place}位`, `送ったおじゃま ${this.me.g.sent}・${this.me.g.lines}ライン・⏱ ${fmt(this.elapsed)}`);
                }
            } else if (this.mode === 'watch') {
                if (this.view.g.dead && alive.length) { this.view = alive[0]; this.layout(); }
                if (alive.length <= 1) { this.over = true; snd('ui', 'win'); this.result(alive.length ? `🏆 ${alive[0].name} の勝ち！` : '引き分け', `⏱ ${fmt(this.elapsed)}`); }
            } else if (this.mode === 'online') {
                for (const l of this.locals) if (l.g.dead && !this.sentDead[l.seat]) { this.sentDead[l.seat] = true; send({ type: 'xg_dead', as: l.seat }); }
                if (this.me.g.dead && !this.saidDead) { this.saidDead = true; this.sendState(); this.say('💥 やられた…決着を待っています'); snd('ui', 'lose'); }
            }
        },
        result(title, text) {
            const body = this.el.dialogBody;
            body.innerHTML = '';
            const h = document.createElement('h3'); h.textContent = title;
            const p = document.createElement('p'); p.style.whiteSpace = 'pre-line'; p.textContent = text;
            const row = document.createElement('div'); row.className = 'bg-choice';
            const again = document.createElement('button'); again.textContent = '🔁 もう一度';
            again.onclick = () => { this.el.dialog.hidden = true; if (this.mode === 'online') this.toSetup(); else this.start(this.mode); };
            const back = document.createElement('button'); back.textContent = '🚪 やめる'; back.onclick = () => this.toSetup();
            row.append(again, back); body.append(h, p, row);
            setTimeout(() => { if (this.over && !this.el.game.hidden) this.el.dialog.hidden = false; }, 500); // メニューにもどったあとは出さない
        },
        say(t) { this.el.msg.textContent = t || ''; },
        // 🏆 エンドレスのランキング（2026-12-03）: 自己ベストをサーバーへ送り、みんなの最高スコアを見る
        reportEndless() { const b = endlessBest(); if (b && b.score > 0) send({ type: 'endless_report', score: b.score, lines: b.lines, level: b.level, time: b.time }); },
        async openEndlessRank() {
            this.reportEndless();
            const body = this.el.dialogBody; body.innerHTML = '';
            const h = document.createElement('h3'); h.textContent = '🏆 エンドレスのランキング'; body.appendChild(h);
            const box = document.createElement('div'); box.className = 'bk-erank'; box.textContent = '読みこみ中…'; body.appendChild(box);
            const row = document.createElement('div'); row.className = 'bg-choice'; const cl = document.createElement('button'); cl.textContent = 'とじる'; cl.onclick = () => { this.el.dialog.hidden = true; }; row.appendChild(cl); body.appendChild(row);
            this.el.dialog.hidden = false;
            let data = null;
            try { await new Promise(r => setTimeout(r, 300)); const tk = (() => { try { return localStorage.getItem('inamu_user_token') || ''; } catch (e) { return ''; } })(); const r = await fetch('/api/endless_ranking', { headers: { 'x-user-token': tk } }); if (r.ok) data = await r.json(); } catch (e) {}
            box.innerHTML = '';
            if (!data) { box.textContent = 'ランキングを読みこめませんでした。'; return; }
            if (!data.list.length) { box.textContent = 'まだだれも記録がありません。エンドレスで遊んでみよう！'; return; }
            data.list.forEach((p, i) => {
                const r = document.createElement('div'); r.className = 'bk-erank-row' + (i < 3 ? ' top' + (i + 1) : '');
                const nm = document.createElement('span'); nm.className = 'bk-erank-name'; nm.textContent = p.name;
                const rk = document.createElement('b'); rk.textContent = i < 3 ? ['🥇', '🥈', '🥉'][i] : (i + 1) + '';
                const sc = document.createElement('span'); sc.className = 'bk-erank-sc'; sc.textContent = p.score.toLocaleString();
                const sub = document.createElement('small'); sub.textContent = `Lv${p.level}・${p.lines}ライン・${fmt(p.time)}`;
                r.append(rk, nm, sc, sub); box.appendChild(r);
            });
            const me = document.createElement('div'); me.className = 'bk-erank-me';
            me.textContent = data.me && data.me.rank ? `あなた: ${data.me.rank}位 / ${data.n}人（${data.me.best.score.toLocaleString()}）` : 'あなたの記録はまだありません（エンドレスで遊ぶと、ここに出ます）';
            box.appendChild(me);
        },
        dialog(title, text, buttons) {
            const body = this.el.dialogBody; body.innerHTML = '';
            const h = document.createElement('h3'); h.textContent = title; body.appendChild(h);
            if (text) { const p = document.createElement('p'); p.style.whiteSpace = 'pre-line'; p.style.textAlign = 'left'; p.textContent = text; body.appendChild(p); }
            const row = document.createElement('div'); row.className = 'bg-choice';
            buttons.forEach(([t, fn]) => { const b = document.createElement('button'); b.textContent = t; b.onclick = () => { this.el.dialog.hidden = true; fn(); }; row.appendChild(b); });
            body.appendChild(row); this.el.dialog.hidden = false;
        },

        // ---------------- 描く ----------------
        draw() {
            const c = this.el.main, x = c.getContext('2d'), cs = this.cell, v = this.view, g = v.g, S = this.set;
            const mainSkin = v === this.me && !v.cpu ? MY : null;
            useSkin(mainSkin);
            const dpr = this.dpr || 1;
            x.setTransform(1, 0, 0, 1, 0, 0);
            x.clearRect(0, 0, c.width, c.height);
            x.setTransform(dpr, 0, 0, dpr, 0, 0);
            const now = performance.now(), fdt = Math.min(0.05, (now - (this._fl || now)) / 1000); this._fl = now;
            if (fdt > 0) this.fpsAvg = this.fpsAvg ? this.fpsAvg * 0.95 + (1 / fdt) * 0.05 : 1 / fdt;
            if (this.shakeT > 0) { this.shakeT -= fdt || 1 / 60; x.translate((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 6); }
            if (this.bumpT > 0) { this.bumpT -= fdt || 1 / 60; x.translate(0, 3); }
            const sd = this.side || 5, ox = cs * sd, oy = 2 + TOP_ROWS * cs; // 盤の上の2段は、出てくるブロックを見せる
            x.fillStyle = boardFill(x); x.fillRect(ox, oy, W * cs, VIS * cs);
            if (S.grid) {
                x.strokeStyle = 'rgba(255,255,255,0.05)'; x.lineWidth = 1;
                x.beginPath(); // 線はまとめて1回で描く
                for (let i = 1; i < W; i++) { x.moveTo(ox + i * cs + 0.5, oy); x.lineTo(ox + i * cs + 0.5, oy + VIS * cs); }
                for (let j = 1; j < VIS; j++) { x.moveTo(ox, oy + j * cs + 0.5); x.lineTo(ox + W * cs, oy + j * cs + 0.5); }
                x.stroke();
            }
            for (let y = -TOP_ROWS; y < VIS; y++) for (let i = 0; i < W; i++) { const val = g.board[H - VIS + y][i]; if (val) { if (y < 0) x.globalAlpha = 0.6; block(x, ox + i * cs, oy + y * cs, cs, COLORS[val]); x.globalAlpha = 1; } }
            if (!g.dead) { // カウントダウンの間も、最初のブロックを見せる（上から暗くする）
                if (S.ghost) {
                    const gy = g.ghostY();
                    for (const [cx, cy] of CELLS[g.cur.t][g.cur.r]) { const yy = gy + cy - (H - VIS); if (yy >= 0) { x.strokeStyle = COLORS[g.cur.t]; x.globalAlpha = 0.45; x.lineWidth = 2; x.strokeRect(ox + (g.cur.x + cx) * cs + 2, oy + yy * cs + 2, cs - 4, cs - 4); x.globalAlpha = 1; } }
                }
                for (const [cx, cy] of CELLS[g.cur.t][g.cur.r]) { const yy = g.cur.y + cy - (H - VIS); if (yy >= -TOP_ROWS) { if (yy < 0) x.globalAlpha = 0.75; block(x, ox + (g.cur.x + cx) * cs, oy + yy * cs, cs, COLORS[g.cur.t]); x.globalAlpha = 1; } }
            }
            // エフェクト
            this.fx = (this.fx || []).filter(f => now - f.at < f.dur);
            for (const f of this.fx) {
                const k = (now - f.at) / f.dur;
                if (f.k === 'trail') {
                    for (const [cx, cy] of CELLS[f.t][f.r]) {
                        const top = f.from + cy - (H - VIS), bot = f.to + cy - (H - VIS);
                        if (bot < 0) continue;
                        const y0 = oy + Math.max(0, top) * cs, y1 = oy + bot * cs;
                        const gr = x.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, COLORS[f.t]);
                        x.globalAlpha = (1 - k) * 0.55; x.fillStyle = gr; x.fillRect(ox + (f.x + cx) * cs + cs * 0.15, y0, cs * 0.7, y1 - y0); x.globalAlpha = 1;
                    }
                } else if (f.k === 'lockflash') {
                    x.fillStyle = `rgba(255,255,255,${(1 - k) * 0.6})`;
                    for (const [cx, cy] of f.cells) if (cy >= 0) x.fillRect(ox + cx * cs + 1, oy + cy * cs + 1, cs - 2, cs - 2);
                } else if (f.k === 'row') {
                    if (f.y < 0) continue;
                    const e = 1 - Math.pow(1 - k, 3), wd = W * cs * (0.2 + 0.8 * e);
                    x.fillStyle = `rgba(255,255,255,${(1 - k) * 0.85})`; x.fillRect(ox + (W * cs - wd) / 2, oy + f.y * cs + cs * 0.5 * e * 0.6, wd, cs * (1 - e * 0.6));
                } else if (f.k === 'garbage') {
                    const gr = x.createLinearGradient(0, oy + VIS * cs, 0, oy + VIS * cs * 0.55); gr.addColorStop(0, `rgba(255,60,80,${(1 - k) * 0.55})`); gr.addColorStop(1, 'rgba(255,60,80,0)');
                    x.fillStyle = gr; x.fillRect(ox, oy, W * cs, VIS * cs);
                }
            }
            // 危ない（高く積みすぎ）
            if (!g.dead && g.height() > 15) { x.strokeStyle = `rgba(255,60,80,${0.5 + 0.4 * Math.sin(now / 150)})`; x.lineWidth = 4; x.strokeRect(ox - 2, oy - 2, W * cs + 4, VIS * cs + 4); }
            x.strokeStyle = '#5b6b8c'; x.lineWidth = 2; x.strokeRect(ox - 1, oy - 1, W * cs + 2, VIS * cs + 2);
            const pend = g.pendingTotal();
            if (pend) { // 赤 = 次に置くと上がる・うすい だいだい = まだ 待ち（この間に 消せば 打ち消せる）
                const rdy = Math.min(VIS, g.pendingReady()), hgt = Math.min(VIS, pend) * cs, hr = rdy * cs;
                x.fillStyle = `rgba(255,170,90,${0.55 + 0.25 * Math.sin(now / 120)})`; x.fillRect(ox - cs * 0.45, oy + VIS * cs - hgt, cs * 0.35, hgt - hr);
                if (hr) { x.fillStyle = '#ff4d5e'; x.fillRect(ox - cs * 0.45, oy + VIS * cs - hr, cs * 0.35, hr); }
            }
            x.fillStyle = '#9fb0d0'; x.textAlign = 'center';
            x.font = `bold ${Math.round(cs * (sd < 5 ? 0.5 : 0.6))}px "DotGothic16", sans-serif`;
            x.fillText('HOLD', cs * sd / 2, cs * 0.9);
            if (g.hold) mini(x, g.hold, cs * sd / 2, cs * 2.2, cs * (sd < 5 ? 0.6 : 0.75), g.canHold ? 1 : 0.35);
            x.fillStyle = '#9fb0d0'; x.fillText('NEXT', ox + W * cs + cs * sd / 2, cs * 0.9);
            g.queue.slice(0, 5).forEach((t, i) => mini(x, t, ox + W * cs + cs * sd / 2, cs * (2.2 + i * 2.6), cs * (sd < 5 ? (i ? 0.5 : 0.6) : (i ? 0.6 : 0.75)), 1));
            x.textAlign = 'left'; x.fillStyle = '#cfd8ea'; x.font = `${Math.round(cs * (sd < 5 ? 0.46 : 0.55))}px "DotGothic16", sans-serif`;
            const st = this.mode === 'ultra' ? [`⏳ 残り ${fmt(Math.max(0, ULTRA - this.elapsed))}`, `📏 ${g.lines}`, `⚡ ${(g.pieces / Math.max(1, this.elapsed)).toFixed(2)}`] : this.mode === '40l' ? [`📏 ${g.lines}/40`, `⏱ ${fmt(this.elapsed)}`, `⚡ ${(g.pieces / Math.max(1, this.elapsed)).toFixed(2)}`] : this.mode === 'endless' ? [`📶 Lv ${g.level}`, `📏 ${g.lines}`, `⏱ ${fmt(this.elapsed)}`] : [`📏 ${g.lines}`, `💥 ${g.sent}`, `⏱ ${fmt(this.elapsed)}`];
            x.fillStyle = '#9fb0d0'; x.font = `bold ${Math.round(cs * 0.45)}px "DotGothic16", sans-serif`; x.fillText('SCORE', cs * 0.2, oy + VIS * cs - cs * 5.6);
            x.fillStyle = '#ffd166'; x.font = `bold ${Math.round(cs * (sd < 5 ? 0.62 : 0.8))}px "DotGothic16", sans-serif`; x.fillText(g.score.toLocaleString(), cs * 0.2, oy + VIS * cs - cs * 4.6);
            x.fillStyle = '#cfd8ea'; x.font = `${Math.round(cs * (sd < 5 ? 0.46 : 0.55))}px "DotGothic16", sans-serif`;
            st.forEach((s, i) => x.fillText(s, cs * 0.2, oy + VIS * cs - cs * (3.2 - i * 1.1)));
            if (this.mode === 'watch') { x.fillStyle = '#ffd700'; x.fillText(`👀 ${v.name}`, cs * 0.2, cs * 5.5); }
            if (S.fps && this.fpsAvg) { x.fillStyle = '#7fe08e'; x.font = `bold ${Math.round(cs * 0.45)}px monospace`; x.textAlign = 'left'; x.fillText(`${Math.round(this.fpsAvg)} FPS`, cs * 0.2, oy + VIS * cs - cs * 0.3); }
            if (this.countdown > 0) { x.fillStyle = 'rgba(0,0,0,0.5)'; x.fillRect(ox, oy, W * cs, VIS * cs); x.fillStyle = '#ffd700'; x.font = `bold ${cs * 3}px "DotGothic16", sans-serif`; x.textAlign = 'center'; x.fillText(String(Math.ceil(this.countdown - 0.4) || 'GO'), ox + W * cs / 2, oy + VIS * cs / 2); }
            if (g.dead) { x.fillStyle = 'rgba(0,0,0,0.55)'; x.fillRect(ox, oy, W * cs, VIS * cs); x.fillStyle = '#ff6b81'; x.font = `bold ${cs * 1.6}px "DotGothic16", sans-serif`; x.textAlign = 'center'; x.fillText('KO', ox + W * cs / 2, oy + VIS * cs / 2); }
            // 火花・大きな文字・攻撃の数
            const BP = this.bparts = (this.bparts || []).filter(p => p.life > 0);
            for (const p of BP) { p.x += p.vx * fdt; p.y += p.vy * fdt; p.vy += 700 * fdt; p.life -= fdt; x.globalAlpha = Math.min(1, p.life * 2); x.fillStyle = p.c; x.fillRect(p.x - p.s / 2, p.y - p.s / 2, p.s, p.s); }
            x.globalAlpha = 1;
            for (const f of this.fx) {
                const k = (now - f.at) / f.dur;
                if (f.k === 'text') {
                    const sc = k < 0.15 ? 0.6 + k / 0.15 * 0.6 : 1.2 - Math.min(0.2, (k - 0.15));
                    x.save(); x.translate(ox + W * cs / 2, oy + VIS * cs * 0.4); x.scale(sc, sc); x.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1;
                    x.textAlign = 'center'; x.font = `bold ${Math.round(cs * 1.5)}px "DotGothic16", sans-serif`;
                    if (f.rainbow) { const rg = x.createLinearGradient(-W * cs / 2, 0, W * cs / 2, 0); Object.values(COLORS).slice(0, 7).forEach((c, i) => rg.addColorStop(((i / 6) + now / 1200) % 1, c)); x.fillStyle = rg; } else x.fillStyle = f.col;
                    x.shadowColor = '#000'; x.shadowBlur = 8; x.lineWidth = 4; x.strokeStyle = 'rgba(0,0,0,0.6)'; x.fillText(f.text, 0, 0);
                    x.restore(); x.globalAlpha = 1; x.shadowBlur = 0;
                } else if (f.k === 'atk') {
                    x.globalAlpha = 1 - k; x.fillStyle = '#ffd166'; x.textAlign = 'center'; x.font = `bold ${Math.round(cs * 1.1)}px "DotGothic16", sans-serif`;
                    x.fillText(`⚔ +${f.n}`, ox + W * cs + cs * (this.side || 5) / 2, oy + VIS * cs * (0.7 - k * 0.3)); x.globalAlpha = 1;
                }
            }
            for (const o of this.others()) {
                const cv = this.oppCanvas[o.key]; if (!cv) continue;
                if (o.local) { useSkin(o.local === this.me && !o.local.cpu ? MY : null); drawMini(cv, o.local.g.snapshot(), o.local.g.dead, o.local.g.pendingTotal()); }
                else { const d = this.opp[o.seat] || {}; useSkin(window.Skins ? Skins.dataOf('block', (this.skins || [])[o.seat]) : null); drawMini(cv, d.b || '', !!d.ko, d.pending || 0); } // 🎨 相手の盤は相手のスキン
            }
            useSkin(mainSkin);
        },

        // ---------------- オンライン ----------------
        sendState() {
            if (this.mode !== 'online') return;
            for (const l of this.locals) send({ type: 'xg_state', as: l.seat, b: l.g.snapshot(), lines: l.g.lines, sent: l.g.sent, pending: l.g.pendingTotal() });
        },
        onServer(d) {
            if (d.game !== 'block') return;
            switch (d.type) {
                case 'xg_start':
                    if (!this.el.root) this.init();
                    if (window.Lobby) { Lobby.started(); if (Lobby.box === this.el.lobby) Lobby.unmount(); }
                    if (window.closeOtherGames) closeOtherGames(this);
                    this.el.root.hidden = false;
                    this.names = d.names; this.seat = d.seat; this.saidDead = false; this.skins = d.skins || []; // skins: 席ごとのスキン
                    this.cpuSeats = (d.cpu || []).map((c, i) => c ? i : -1).filter(i => i >= 0);
                    this.isHost = d.host === d.seat;
                    if (d.level) this.level = d.level;
                    this.start('online', { seed: d.seed });
                    this.say(`${d.names.length}人でバトル！ 最後まで残った人の勝ち`);
                    break;
                case 'xg_state': if (this.mode === 'online' && !this.locals.some(l => l.seat === d.seat)) this.opp[d.seat] = Object.assign(this.opp[d.seat] || {}, { b: d.b, pending: d.pending }); break;
                case 'xg_garbage': if (this.mode === 'online') { const l = this.locals.find(x => x.seat === (d.to === undefined ? this.seat : d.to)); if (l) l.g.receive(d.lines); } break;
                case 'xg_ko': if (this.mode === 'online') { this.opp[d.seat] = Object.assign(this.opp[d.seat] || {}, { ko: true }); if (d.seat !== this.seat) this.say(`💥 ${this.names[d.seat]} KO`); } break;
                case 'xg_end':
                    if (this.mode !== 'online') return;
                    this.over = true;
                    { const win = d.winner === this.seat; if (window.Records) Records.add('block', { win, mode: 'online' }); if (window.Meta) Meta.emit('block', 'result', { mode: 'online', win }); snd('ui', win ? 'win' : 'lose');
                      this.result(win ? '🏆 あなたの勝ち！' : d.winner >= 0 ? `🏆 ${this.names[d.winner]} の勝ち` : '引き分け', `送ったおじゃま ${this.me.g.sent}・${this.me.g.lines}ライン`); }
                    break;
            }
        }
    };
    const ULTRA = 120; // ⚡ ウルトラ: 2分
    function ultraBest() { try { return JSON.parse(localStorage.getItem('inamu_block_ultra') || '{}'); } catch (e) { return {}; } }
    function endlessBest() { try { return JSON.parse(localStorage.getItem('inamu_block_endless') || '{}'); } catch (e) { return {}; } }
    function fmt(t) { const m = Math.floor(t / 60), s = t - m * 60; return `${m}:${s.toFixed(2).padStart(5, '0')}`; }
    const SPR = new Map();
    function block(x, px, py, cs, color) {
        if (STYLE === 'img') { const im = SHEET && window.Skins && Skins.image(SHEET), i = SHEET_IDX[color]; if (im && i !== undefined) { const c = im.naturalHeight; x.drawImage(im, i * c, 0, c, c, px, py, cs, cs); return; } }
        const key = STYLE + color + cs + (window.Gfx ? Gfx.lv : '');
        let sp = SPR.get(key);
        if (!sp) {
            if (SPR.size > 500) SPR.clear();
            const d = window.Gfx ? Gfx.dpr(2) : Math.min(2, window.devicePixelRatio || 1); sp = document.createElement('canvas'); sp.width = sp.height = Math.max(1, Math.ceil(cs * d));
            const sx = sp.getContext('2d'); sx.scale(d, d); rawBlock(sx, 0, 0, cs, color); SPR.set(key, sp);
        }
        x.drawImage(sp, px, py, cs, cs);
    }
    function rawBlock(x, px, py, cs, color) {
        if (STYLE !== 'def' && STYLE !== 'img') { skinBlock(x, px + 1, py + 1, cs - 2, color); return; }
        x.fillStyle = color; x.fillRect(px + 1, py + 1, cs - 2, cs - 2);
        x.fillStyle = 'rgba(255,255,255,0.28)'; x.fillRect(px + 1, py + 1, cs - 2, Math.max(2, cs * 0.18));
        x.fillStyle = 'rgba(0,0,0,0.22)'; x.fillRect(px + 1, py + cs - 1 - Math.max(2, cs * 0.14), cs - 2, Math.max(2, cs * 0.14));
    }
    // 🎨 スキンの形のブロック（s: 1マスの大きさ）
    function skinBlock(x, px, py, s, color) {
        const poly = (pts, fill) => { x.beginPath(); pts.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.closePath(); x.fillStyle = fill; x.fill(); };
        if (STYLE === 'jelly') { // ゼリー: まるい・てかてか
            const r = s * 0.3; x.beginPath(); x.moveTo(px + r, py); x.arcTo(px + s, py, px + s, py + s, r); x.arcTo(px + s, py + s, px, py + s, r); x.arcTo(px, py + s, px, py, r); x.arcTo(px, py, px + s, py, r); x.closePath();
            x.fillStyle = color; x.fill(); x.strokeStyle = 'rgba(0,0,0,0.2)'; x.lineWidth = Math.max(1, s * 0.07); x.stroke();
            x.fillStyle = 'rgba(255,255,255,0.55)'; x.beginPath(); x.ellipse(px + s * 0.36, py + s * 0.3, s * 0.2, s * 0.1, -0.5, 0, Math.PI * 2); x.fill();
        } else if (STYLE === 'pixel') { // レトロ: 黒いふち・ドット
            const b = Math.max(1, Math.round(s * 0.16));
            x.fillStyle = '#111'; x.fillRect(px, py, s, s); x.fillStyle = color; x.fillRect(px + 1, py + 1, s - 2, s - 2);
            x.fillStyle = 'rgba(255,255,255,0.55)'; x.fillRect(px + 1, py + 1, s - 2, b); x.fillRect(px + 1, py + 1, b, s - 2);
            x.fillStyle = 'rgba(0,0,0,0.35)'; x.fillRect(px + 1, py + s - 1 - b, s - 2, b); x.fillRect(px + s - 1 - b, py + 1, b, s - 2);
            x.fillStyle = 'rgba(255,255,255,0.85)'; x.fillRect(px + b + 1, py + b + 1, b, b);
        } else if (STYLE === 'neon') { // ネオン: 暗い中に光るふち
            x.save(); x.globalAlpha *= 0.22; x.fillStyle = color; x.fillRect(px, py, s, s); x.restore();
            x.strokeStyle = color; x.lineWidth = Math.max(1.5, s * 0.13); x.strokeRect(px + s * 0.1, py + s * 0.1, s * 0.8, s * 0.8);
            x.save(); x.globalAlpha *= 0.35; x.lineWidth = Math.max(2, s * 0.3); x.strokeRect(px + s * 0.1, py + s * 0.1, s * 0.8, s * 0.8); x.restore();
            x.fillStyle = color; x.fillRect(px + s * 0.38, py + s * 0.38, s * 0.24, s * 0.24);
        } else { // 宝石: カットした面
            const i = s * 0.24;
            x.fillStyle = color; x.fillRect(px, py, s, s);
            poly([[px, py], [px + s, py], [px + s - i, py + i], [px + i, py + i]], 'rgba(255,255,255,0.5)');
            poly([[px, py], [px + i, py + i], [px + i, py + s - i], [px, py + s]], 'rgba(255,255,255,0.22)');
            poly([[px + s, py], [px + s, py + s], [px + s - i, py + s - i], [px + s - i, py + i]], 'rgba(0,0,0,0.22)');
            poly([[px, py + s], [px + i, py + s - i], [px + s - i, py + s - i], [px + s, py + s]], 'rgba(0,0,0,0.4)');
            x.fillStyle = 'rgba(255,255,255,0.85)'; x.fillRect(px + i + 1, py + i + 1, Math.max(1, s * 0.12), Math.max(1, s * 0.12));
        }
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
        const k = b + '|' + ko + '|' + pending + '|' + STYLE + COLORS.T + COLORS.I + BGSRC + SHEET;
        if (cv._k === k) return; cv._k = k;
        const x = cv.getContext('2d'), cs = +cv.dataset.cell;
        x.fillStyle = boardFill(x); x.fillRect(0, 0, cv.width, cv.height);
        for (let i = 0; i < Math.min(b.length, W * VIS); i++) { const v = b[i]; if (v && v !== '.') block(x, 2 + (i % W) * cs, 2 + Math.floor(i / W) * cs, cs, COLORS[v] || COLORS.G); }
        x.strokeStyle = '#5b6b8c'; x.lineWidth = 2; x.strokeRect(1, 1, cv.width - 2, cv.height - 2);
        if (pending) { x.fillStyle = '#ff4d5e'; const h = Math.min(VIS, pending) * cs; x.fillRect(0, cv.height - h, 3, h); }
        if (ko) { x.fillStyle = 'rgba(0,0,0,0.6)'; x.fillRect(0, 0, cv.width, cv.height); x.fillStyle = '#ff6b81'; x.font = `bold ${cs * 2}px "DotGothic16", sans-serif`; x.textAlign = 'center'; x.fillText('KO', cv.width / 2, cv.height / 2); }
    }
    BG.Game = Game; BG.KICK = KICK; BG.KICK_I = KICK_I; BG.KICK_180 = KICK_180; // テストで使う
    BG.skin = d => { MY = d || null; useSkin(MY); }; // 🎨 自分のスキン（skins.js）
    // 🎨 スキンの見本（スキンの画面）: T・O・I・L を並べて描く
    BG.preview = (c, d) => {
        const x = c.getContext('2d'), keep = { col: Object.assign({}, COLORS), st: STYLE, bg: BGSRC, sh: SHEET, idx: SHEET_IDX }, cs = 13;
        useSkin(d);
        x.fillStyle = boardFill(x); x.fillRect(0, 0, c.width, c.height);
        [['T', 6, 17, [[1, 0], [0, 1], [1, 1], [2, 1]]], ['O', 52, 17, [[0, 0], [1, 0], [0, 1], [1, 1]]], ['I', 86, 4, [[0, 0], [0, 1], [0, 2], [0, 3]]], ['L', 104, 17, [[0, 0], [0, 1], [0, 2], [1, 2]].map(([a, b]) => [a, b - 1])]].forEach(([t, ox, oy, cl]) => cl.forEach(([a, b]) => block(x, ox + a * cs, oy + b * cs, cs, COLORS[t])));
        Object.assign(COLORS, keep.col); STYLE = keep.st; BGSRC = keep.bg; SHEET = keep.sh; SHEET_IDX = keep.idx;
    };
    window.BlockGame = BG;
    window.BlockEngine = { Game, cpuStep, attackOf, CELLS };
})();
