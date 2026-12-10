// =====================================================================
// 🪢 わすれ野 絵（2026-12-10・1段め）: 全部コードでかく。1マス16ドット。色は docs/WASURENO-DESIGN.md の6色
//   マス・持ち物の絵は 16×16 の小さな画面にかいてとっておき、大きくして写す
// =====================================================================
(function () {
    'use strict';
    const D = window.WasureData, { T } = D;
    const C = {
        paper: ['#f1eadb', '#ddd3bd', '#bfb39a', '#9a8f78'], green: ['#c6cfb8', '#9fae94', '#76866f', '#4f5c4b'], blue: ['#c3ccd3', '#95a3ae', '#6b7a87', '#46525e'],
        straw: ['#e2d3a4', '#c8b27a', '#a08a56', '#74623a'], rust: ['#d7a98c', '#b57e5f', '#8c5a40', '#5f3b2a'], ink: ['#5a5650', '#3d3a36', '#27251f', '#16140f'],
        amber: '#e0a33a', amber2: '#9c6a1f', shu: '#c8553d', ai: '#3f5f8a', fog: '#cfe0c4', fog2: '#9fb89a', scarf: '#c9a3a0', copper: '#7f9c82'
    };
    const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
    const hash = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
    // 文字の絵（1文字 = 1ドット。'.' はぬらない）
    function sprite(rows, pal) {
        const c = mk(rows[0].length, rows.length), x = c.getContext('2d');
        rows.forEach((r, y) => { for (let i = 0; i < r.length; i++) { const k = r[i]; if (k !== '.' && pal[k]) { x.fillStyle = pal[k]; x.fillRect(i, y, 1, 1); } } });
        return c;
    }

    // ---------------- マス ----------------
    const tileCache = new Map();
    function tile(v, n) {
        const key = v * 8 + (n & 3); if (tileCache.has(key)) return tileCache.get(key);
        const c = mk(16, 16), x = c.getContext('2d'), R = (i, j) => hash(i + n * 31, j + v * 17);
        const fill = col => { x.fillStyle = col; x.fillRect(0, 0, 16, 16); };
        const dots = (col, k, sz) => { x.fillStyle = col; for (let i = 0; i < k; i++) x.fillRect(Math.floor(R(i, 1) * (16 - sz)), Math.floor(R(i, 2) * (16 - sz)), sz, sz); };
        const p = (col, a, b, w, h) => { x.fillStyle = col; x.fillRect(a, b, w || 1, h || 1); };
        switch (v) {
            case T.DIRT: fill(C.straw[2]); dots(C.straw[3], 6, 2); dots(C.straw[1], 3, 1); break;
            case T.GRASS: fill(C.straw[2]); dots(C.straw[3], 4, 2); p(C.green[1], 0, 0, 16, 3); p(C.green[2], 0, 3, 16, 1); for (let i = 0; i < 16; i += 3) p(C.green[1], i + (n & 1), 3, 1, 1 + (i % 2)); break;
            case T.STONE: case T.SBRICK: fill(C.blue[2]); dots(C.blue[3], 5, 2); if (v === T.SBRICK) { p(C.blue[3], 0, 7, 16, 1); p(C.blue[3], 7, 0, 1, 7); p(C.blue[3], 3, 8, 1, 8); p(C.blue[3], 11, 8, 1, 8); p(C.blue[1], 0, 0, 16, 1); } else { p(C.blue[3], 3, 5, 5, 1); p(C.blue[3], 8, 6, 1, 4); p(C.blue[1], 10, 11, 3, 1); } break;
            case T.ROOT: fill(C.straw[2]); dots(C.straw[3], 3, 2); p(C.rust[3], 0, 5, 16, 3); p(C.straw[3], 0, 8, 16, 1); p(C.rust[2], 2, 6, 6, 1); break;
            case T.COAL: fill(C.blue[2]); dots(C.blue[3], 3, 2); p(C.ink[2], 3, 3, 3, 3); p(C.ink[1], 9, 5, 3, 3); p(C.ink[2], 5, 10, 4, 3); p(C.ink[0], 4, 3, 1, 1); break;
            case T.COPPER: fill(C.blue[2]); dots(C.blue[3], 3, 2); x.strokeStyle = C.copper; x.lineWidth = 2; x.beginPath(); x.moveTo(2, 4); x.quadraticCurveTo(8, 6, 7, 12); x.moveTo(10, 3); x.quadraticCurveTo(13, 8, 11, 14); x.stroke(); p(C.rust[1], 3, 4, 1, 1); p(C.rust[1], 11, 9, 1, 1); break;
            case T.TRUNK: p(C.straw[3], 5, 0, 6, 16); p(C.straw[2], 6, 0, 2, 16); p(C.rust[3], 9, 4, 1, 3); p(C.rust[3], 7, 11, 1, 2); break;
            case T.LEAF: x.fillStyle = C.green[2]; x.beginPath(); x.arc(8, 8, 7, 0, 7); x.fill(); x.fillStyle = C.green[1]; x.beginPath(); x.arc(6, 6, 4, 0, 7); x.fill(); p(C.green[0], 5, 4, 2, 1); break;
            case T.BEDROCK: fill(C.ink[1]); dots(C.ink[2], 6, 2); break;
            case T.PLANK: fill(C.straw[1]); p(C.straw[2], 0, 4, 16, 1); p(C.straw[2], 0, 9, 16, 1); p(C.straw[2], 0, 14, 16, 1); p(C.straw[3], 5, 1, 1, 3); p(C.straw[3], 11, 6, 1, 3); p(C.straw[3], 3, 11, 1, 3); break;
            case T.TORCH: p(C.straw[3], 7, 7, 2, 9); p(C.amber, 6, 3, 4, 4); p(C.paper[0], 7, 4, 2, 2); p(C.amber2, 7, 6, 2, 1); break;
            case T.BENCH: p(C.straw[2], 1, 6, 14, 3); p(C.straw[1], 1, 6, 14, 1); p(C.straw[3], 2, 9, 2, 7); p(C.straw[3], 12, 9, 2, 7); p(C.blue[2], 4, 4, 4, 2); break;
            case T.FURNACE: p(C.blue[2], 1, 2, 14, 14); p(C.blue[1], 1, 2, 14, 1); p(C.ink[1], 5, 8, 6, 6); p(C.amber, 6, 11, 4, 3); p(C.shu, 7, 12, 2, 2); p(C.blue[3], 1, 7, 14, 1); break;
            case T.CHEST: p(C.straw[2], 1, 5, 14, 11); p(C.straw[1], 1, 5, 14, 2); p(C.straw[3], 1, 9, 14, 1); p(C.rust[2], 7, 8, 2, 3); break;
            case T.BED: p(C.paper[1], 0, 8, 16, 4); p(C.paper[0], 1, 7, 5, 2); p(C.straw[3], 0, 12, 16, 2); p(C.straw[3], 0, 14, 2, 2); p(C.straw[3], 14, 14, 2, 2); p(C.green[2], 6, 8, 10, 2); break;
            case T.DOOR: fill(C.straw[2]); p(C.straw[3], 0, 0, 16, 1); p(C.straw[3], 5, 0, 1, 16); p(C.straw[3], 10, 0, 1, 16); p(C.ink[1], 12, 8, 2, 2); break;
            case T.DOOR_OPEN: p(C.straw[3], 0, 0, 3, 16); p(C.straw[2], 1, 0, 1, 16); break;
            case T.LID: p(C.straw[2], 0, 0, 16, 6); p(C.straw[3], 0, 5, 16, 1); p(C.straw[3], 4, 0, 1, 6); p(C.straw[3], 11, 0, 1, 6); p(C.ink[1], 7, 2, 2, 2); break;
            case T.LID_OPEN: p(C.straw[3], 0, 0, 3, 6); break;
            case T.PLAT: p(C.straw[1], 0, 0, 16, 3); p(C.straw[3], 0, 3, 16, 1); p(C.straw[3], 2, 4, 1, 3); p(C.straw[3], 13, 4, 1, 3); break;
            case T.MUSH: p(C.paper[1], 7, 10, 2, 6); p(C.rust[1], 4, 7, 8, 3); p(C.rust[0], 5, 6, 6, 1); p(C.paper[0], 6, 8, 1, 1); break;
            default: break;
        }
        tileCache.set(key, c); return c;
    }
    // 地下の うしろ（掘った所・ほら穴）
    const backCache = new Map();
    function back(n, deep) {
        const key = (n & 3) + (deep ? 4 : 0); if (backCache.has(key)) return backCache.get(key);
        const c = mk(16, 16), x = c.getContext('2d');
        x.fillStyle = deep ? '#5e5747' : '#6f6650'; x.fillRect(0, 0, 16, 16);
        x.fillStyle = deep ? '#544d3f' : '#635a46'; for (let i = 0; i < 4; i++) x.fillRect(Math.floor(hash(i, n) * 14), Math.floor(hash(n, i + 9) * 14), 2, 2);
        backCache.set(key, c); return c;
    }

    // ---------------- 持ち物の絵 ----------------
    const iconCache = new Map();
    function icon(id) {
        if (iconCache.has(id)) return iconCache.get(id);
        const I = D.ITEMS[id] || {}, c = mk(16, 16), x = c.getContext('2d');
        const p = (col, a, b, w, h) => { x.fillStyle = col; x.fillRect(a, b, w || 1, h || 1); };
        const ball = (col, hi) => { x.fillStyle = C.ink[1]; x.beginPath(); x.arc(8, 9, 6, 0, 7); x.fill(); x.fillStyle = col; x.beginPath(); x.arc(8, 9, 5, 0, 7); x.fill(); if (hi) p(hi, 6, 6, 2, 2); };
        const tool = (col, kind) => { x.save(); x.translate(8, 8); x.rotate(-Math.PI / 4); p(C.straw[3], -1, -2, 2, 10); if (kind === 'pick') { p(C.ink[1], -6, -5, 12, 3); p(col, -5, -4, 10, 1); } else { p(C.ink[1], -2, -9, 4, 9); p(col, -1, -8, 2, 7); p(C.straw[3], -3, 0, 6, 1); } x.restore(); };
        if (I.place != null && ['torch', 'bench', 'furnace', 'chest', 'bed', 'door', 'lid', 'plat'].includes(id)) x.drawImage(tile(I.place, 0), 0, 0);
        else switch (id) {
            case 'dirt': ball(C.straw[2], C.straw[1]); break;
            case 'stone': ball(C.blue[2], C.blue[1]); break;
            case 'wood': p(C.ink[1], 2, 5, 12, 7); p(C.straw[2], 3, 6, 10, 5); p(C.straw[1], 3, 6, 10, 1); p(C.straw[0], 11, 7, 2, 3); break;
            case 'coal': ball(C.ink[1], C.ink[0]); break;
            case 'cuore': ball(C.blue[2]); p(C.copper, 5, 7, 5, 2); p(C.rust[1], 8, 10, 2, 1); break;
            case 'copper': p(C.ink[1], 2, 6, 12, 6); p('#b37b52', 3, 7, 10, 4); p('#d7a98c', 3, 7, 10, 1); break;
            case 'fogball': x.fillStyle = 'rgba(207,224,196,0.6)'; x.beginPath(); x.arc(8, 8, 7, 0, 7); x.fill(); x.fillStyle = '#eef3e8'; x.beginPath(); x.arc(8, 8, 4, 0, 7); x.fill(); break;
            case 'cloth': p(C.paper[2], 3, 4, 10, 9); p(C.paper[1], 3, 4, 10, 2); p(C.paper[3], 6, 8, 5, 1); break;
            case 'shard': p(C.blue[1], 4, 5, 7, 6); p(C.blue[2], 7, 8, 5, 4); p(C.paper[0], 5, 6, 2, 1); break;
            case 'bamboo': p(C.straw[1], 3, 2, 2, 12); p(C.straw[1], 8, 3, 2, 11); p(C.straw[3], 3, 7, 2, 1); p(C.straw[3], 8, 8, 2, 1); break;
            case 'thread': x.strokeStyle = C.paper[2]; x.lineWidth = 1.5; x.beginPath(); x.arc(8, 8, 5, 0, 5); x.stroke(); x.beginPath(); x.arc(8, 8, 2.5, 1, 6); x.stroke(); break;
            case 'mush': x.drawImage(tile(T.MUSH, 0), 0, -3); break;
            case 'pick1': tool(C.straw[2], 'pick'); break; case 'pick2': tool(C.blue[2], 'pick'); break; case 'pick3': tool('#b37b52', 'pick'); break;
            case 'sword1': tool(C.straw[2], 'sword'); break; case 'sword2': tool(C.blue[1], 'sword'); break; case 'sword3': tool('#b37b52', 'sword'); break;
            case 'mask': p(C.paper[1], 3, 5, 10, 6); p(C.paper[2], 3, 7, 10, 1); p(C.ink[0], 1, 6, 2, 1); p(C.ink[0], 13, 6, 2, 1); break;
            default: p(C.paper[1], 3, 3, 10, 10); p(C.ink[0], 3, 3, 10, 1); p(C.ink[0], 7, 1, 2, 3); break; // わすれものの品: 小さな札
        }
        iconCache.set(id, c); return c;
    }

    // ---------------- 自分（旅人） ----------------
    const PL = { h: C.straw[1], H: C.straw[2], d: C.straw[3], k: C.ink[2], e: C.paper[0], s: C.scarf, S: '#a8817b', c: C.paper[1], C: C.paper[2], b: C.straw[2], B: C.straw[3], l: C.straw[3], o: C.ink[1] };
    const PLAYER = [
        ['.......hh.......', '.....hhHHh......', '...hhHHHHHhh....', '.hhHHHHHHHHHhh..', 'dddddddddddddddd', '....kkkkkkk.....', '....kekkkek.....', '....kkkkkkk.....', '...sssssssss....', '..SsssssssssS...', '..bbcccccccss...', '.bBBcccccccC.s..', '.bBBcccccccC..s.', '.bBBccCCcccC....', '..bbcccccccC....', '....ccccccc.....', '....BBBBBBB.....', '....cccCccc.....', '....cc...cc.....', '....cc...cc.....', '....cc...cc.....', '....cc...cc.....', '....ll...ll.....', '...lll...lll....'],
        ['.......hh.......', '.....hhHHh......', '...hhHHHHHhh....', '.hhHHHHHHHHHhh..', 'dddddddddddddddd', '....kkkkkkk.....', '....kekkkek.....', '....kkkkkkk.....', '...sssssssss....', '..SsssssssssSs..', '..bbcccccccC.s..', '.bBBcccccccC..s.', '.bBBcccccccC....', '.bBBccCCcccC....', '..bbcccccccC....', '....ccccccc.....', '....BBBBBBB.....', '....cccCccc.....', '...cc....cc.....', '...cc.....cc....', '..cc......cc....', '..cc.......cc...', '.ll........ll...', '.ll.........ll..']
    ].map(r => sprite(r, PL));
    function drawPlayer(c, sx, sy, s, p, t) {
        const moving = Math.abs(p.vx) > 0.5 && p.onG, f = moving ? Math.floor(t / 0.16) % 2 : 0, bob = moving && f ? -s : 0;
        c.save(); c.translate(Math.round(sx), Math.round(sy + bob)); if (p.face < 0) c.scale(-1, 1);
        if (p.hurtT > 0.56 || p.flash > 0) c.filter = 'brightness(1.8)';
        c.globalAlpha = p.dodgeT > 0 ? 0.55 : 1;
        c.drawImage(PLAYER[f], -8 * s, -24 * s, 16 * s, 24 * s);
        // 布（走るとうしろへ）
        c.fillStyle = C.scarf; const fl = Math.min(4, Math.abs(p.vx) / 2); c.fillRect(-(5 + fl) * s, -15 * s + Math.sin(t * 6) * s * 0.5, (2 + fl) * s, s);
        // 持っている物
        if (p.swingT > 0 || p.digging) { const a = p.swingT > 0 ? (1 - p.swingT / 0.3) * 2.2 - 1.2 : Math.sin(t * 18) * 0.8; c.translate(4 * s, -12 * s); c.rotate(a); c.fillStyle = C.straw[3]; c.fillRect(0, -s, 9 * s, 2 * s); c.fillStyle = p.digging ? C.blue[2] : C.paper[2]; c.fillRect(7 * s, -3 * s, 3 * s, 6 * s); }
        c.restore();
    }

    // ---------------- 相棒（オボエ） ----------------
    const PAL_ROWS = ['.....B.....', '....BBB....', '...BBBBB...', '..BBBBBBB..', '..BBBBBBB..', '.BBBBBBBBB.', '.BBeBBBeBB.', '.BBBBBBBBB.', 'BBhBBBBBBBB', 'BBBBBBBBBBB', '.BBBBBBBBB.', '..SSSSSSS..', '...SSSSS...'];
    const palCache = new Map();
    function palSprite(ci) { if (palCache.has(ci)) return palCache.get(ci); const P = D.PAL_COLORS[ci] || D.PAL_COLORS[0]; const sp = sprite(PAL_ROWS, { B: P.body, S: P.shade, e: C.ink[2], h: P.ear }); palCache.set(ci, sp); return sp; }
    // ear: 'up' | 'down' | 'one' | 'shake'
    function drawPal(c, sx, sy, s, q, ci, t) {
        const P = D.PAL_COLORS[ci] || D.PAL_COLORS[0];
        c.save(); c.translate(Math.round(sx), Math.round(sy)); if (q.face < 0) c.scale(-1, 1);
        if (q.flash > 0) c.filter = 'brightness(1.8)';
        const curl = q.curl > 0 || q.gone > 0;
        // しっぽ（結び目つき）
        const knots = Math.min(12, q.knots || 0);
        c.strokeStyle = P.shade; c.lineWidth = Math.max(1, s * 1.2); c.beginPath();
        const pts = []; for (let i = 0; i <= 10; i++) { const k = i / 10; pts.push([-5 * s - k * 9 * s, -2 * s - Math.sin(k * 2.6) * 7 * s - Math.sin(t * 3 + k * 3) * s * k]); }
        if (curl) { c.arc(0, -5 * s, 7 * s, 0.3, 5.9); } else { c.moveTo(pts[0][0], pts[0][1]); for (const p of pts) c.lineTo(p[0], p[1]); }
        c.stroke();
        if (!curl) for (let i = 0; i < knots + 1; i++) { const p = pts[Math.min(10, 2 + i * 0.7 | 0)]; c.fillStyle = i === 0 ? C.ink[0] : P.shade; c.fillRect(p[0] - s, p[1] - s, s * 2, s * 2); }
        // 体
        const sq = q.onG && Math.abs(q.vx) > 0.5 ? Math.abs(Math.sin(t * 10)) * 0.12 : Math.sin(t * 2) * 0.03;
        const sp = palSprite(ci);
        if (curl) { c.globalAlpha = q.gone > 0 ? Math.max(0.2, 1 - q.gone) : 1; c.drawImage(sp, -5.5 * s, -9 * s, 11 * s, 9 * s); }
        else c.drawImage(sp, -5.5 * s, -13 * s * (1 - sq), 11 * s, 13 * s * (1 - sq));
        // 耳（葉の形）
        if (!curl) {
            const ear = q.ear || 'up', base = -11 * s * (1 - sq);
            const leaf = (x0, ang) => { c.save(); c.translate(x0, base); c.rotate(ang + (ear === 'shake' ? Math.sin(t * 40) * 0.15 : 0)); c.fillStyle = P.body; c.fillRect(-s, -5 * s, 2 * s, 5 * s); c.fillStyle = P.ear; c.fillRect(-s * 0.5, -4 * s, s, 3 * s); c.restore(); };
            const up = ear === 'up' || ear === 'shake', down = ear === 'down';
            leaf(-2.5 * s, down ? -2.2 : up ? -0.35 : -1.9);
            leaf(2.5 * s, down ? 2.2 : 0.35);
        }
        c.restore();
    }
    // 🏷 札（紙の札に筆の絵）
    function drawMark(c, sx, sy, s, k, a) {
        c.save(); c.globalAlpha = a; c.translate(Math.round(sx), Math.round(sy));
        c.fillStyle = C.ink[1]; c.fillRect(-0.5 * s, -16 * s, s, 3 * s);
        c.fillStyle = C.ink[1]; c.fillRect(-6.5 * s, -14 * s, 13 * s, 15 * s); c.fillStyle = C.paper[0]; c.fillRect(-5.5 * s, -13 * s, 11 * s, 13 * s);
        c.strokeStyle = k === 'red' ? C.shu : k === 'fog' ? C.ai : k === 'sweat' ? C.blue[2] : C.ink[1]; c.fillStyle = c.strokeStyle; c.lineWidth = 2 * s; c.lineCap = 'round';
        const L = (pts) => { c.beginPath(); c.moveTo(pts[0] * s, pts[1] * s); for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i] * s, pts[i + 1] * s); c.stroke(); };
        const dot = (x, y) => { c.fillRect((x - 1) * s, (y - 1) * s, 2 * s, 2 * s); };
        switch (k) {
            case 'red': c.beginPath(); c.arc(0, -7 * s, 3 * s, 0, 7); c.stroke(); L([2, -4, 3, -1]); L([-2, -4, -3, -1]); break;
            case 'surprise': L([0, -11, 0, -5]); dot(0, -2.5); L([-4, -11, -3, -8]); L([4, -11, 3, -8]); break;
            case 'sweat': c.beginPath(); c.moveTo(0, -11 * s); c.quadraticCurveTo(4 * s, -5 * s, 0, -3 * s); c.quadraticCurveTo(-4 * s, -5 * s, 0, -11 * s); c.fill(); break;
            case 'idea': c.beginPath(); c.arc(0, -6 * s, 2 * s, 0, 7); c.fill(); L([-4, -10, -3, -9]); L([4, -10, 3, -9]); L([0, -12, 0, -11]); break;
            case 'point': L([-4, -4, 2, -9]); L([2, -9, -1, -9]); L([2, -9, 2, -6]); break;
            case 'question': c.beginPath(); c.arc(0, -8.5 * s, 2.5 * s, Math.PI, 0.4 * Math.PI); c.stroke(); L([0.5, -6, 0, -5]); dot(0, -2.5); break;
            case 'thanks': c.beginPath(); c.arc(-1 * s, -5 * s, 3 * s, Math.PI, 2 * Math.PI); c.stroke(); L([-4, -5, 2, -5]); dot(2, -9); break;
            case 'note': dot(-3, -4); dot(3, -6); L([-3, -4, -3, -10, 3, -12, 3, -6]); break;
            case 'sad': c.beginPath(); c.moveTo(-4 * s, -9 * s); c.quadraticCurveTo(0, -11 * s, 3 * s, -4 * s); c.stroke(); break;
            case 'fog': for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(-4 * s, (-10 + i * 3) * s); c.quadraticCurveTo(-2 * s, (-12 + i * 3) * s, 0, (-10 + i * 3) * s); c.quadraticCurveTo(2 * s, (-8 + i * 3) * s, 4 * s, (-10 + i * 3) * s); c.stroke(); } break;
        }
        c.restore();
    }

    // ---------------- わすれもの ----------------
    const GLOVE = sprite(['..p.p.p.p.....', '..p.p.p.p.....', '..ppppppp.....', '.ppppppppp....', '.pppPpppppp...', '.ppppppppppP..', '.pppppppppP...', '..ppppppppp...', '..CCCCCCCC....', '..CcCcCcCC....', '..CCCCCCCC....', '..............'], { p: C.paper[1], P: C.paper[2], C: C.paper[3], c: C.paper[2] });
    const CUP = sprite(['.kkk.kkkkkk.', '.bBBbBBBBBb.', '.bBBBBBBBBb.', '.bBBBBBBBBb.', '.bBBBBBbBBb.', '.bBBBBBBBBb.', '..bBBBBBBb..', '..bBBBBBBb..', '...bbbbbb...', '...kkkkkk...'], { k: C.blue[3], b: C.blue[2], B: C.blue[1] });
    const KITE = sprite(['......k......', '.....kpk.....', '....kpppk....', '...kpp.ppk...', '..kpppppppk..', '.kppppkppppk.', 'kpppppkpppppk', '.kppppkppppk.', '..kpppppppk..', '...kpppppk...', '....kpppk....', '.....kpk.....', '......k......'], { k: C.straw[3], p: C.paper[1] });
    const FOE_SP = { glove: GLOVE, cup: CUP, kite: KITE };
    function drawFoe(c, sx, sy, s, f, t) {
        c.save(); c.translate(Math.round(sx), Math.round(sy));
        if (f.die > 0) { c.globalAlpha = Math.max(0, 1 - f.die / 0.8); }
        const tel = f.tel > 0;
        if (tel) c.rotate(-0.15 * f.dir * Math.min(1, f.tel * 4));
        if (f.type === 'cup' && f.vx) c.rotate(f.roll || 0);
        if (f.flash > 0) c.filter = 'brightness(2)';
        const sc = f.old ? 1.5 : 1;
        if (f.type === 'lint') {
            c.strokeStyle = C.paper[3]; c.lineWidth = s * 1.2;
            for (let i = 0; i < 5; i++) { c.beginPath(); c.ellipse(Math.sin(t * 3 + i) * s, -6 * s * sc, (4 + i % 3) * s * sc, (3 + (i * 2) % 3) * s * sc, i + t, 0, 7); c.stroke(); }
        } else {
            const sp = FOE_SP[f.type], w = sp.width * s * sc, h = sp.height * s * sc;
            if (tel) { c.globalAlpha *= 1; c.filter = (f.flash > 0 ? 'brightness(2) ' : '') + 'drop-shadow(0 0 ' + (s * 1.5) + 'px #ffffff)'; }
            if (f.dir < 0) c.scale(-1, 1);
            c.drawImage(sp, -w / 2, -h, w, h);
            if (f.dir < 0) c.scale(-1, 1);
            if (f.type === 'kite') { c.strokeStyle = C.paper[2]; c.lineWidth = s; c.beginPath(); c.moveTo(0, 0); for (let i = 1; i <= 6; i++) c.lineTo(Math.sin(t * 5 + i) * 2 * s * (f.tel > 0 ? 0.1 : 1), i * 3 * s); c.stroke(); }
        }
        // ほどけた糸
        c.strokeStyle = f.die > 0 ? C.amber : C.paper[3]; c.lineWidth = Math.max(1, s * 0.7); c.beginPath(); c.moveTo(2 * s, -3 * s); c.quadraticCurveTo(6 * s, -1 * s + Math.sin(t * 4) * s, 9 * s, 0); c.stroke();
        // 攻撃の合図: 朱の点
        if (tel) { c.fillStyle = C.shu; c.fillRect(f.dir * 9 * s * sc - s, -8 * s * sc, 2 * s, 2 * s); }
        if (f.old) { c.fillStyle = C.paper[0]; c.fillRect(-4 * s, -4 * s * sc, 8 * s, 2 * s); }
        c.restore();
    }

    // ---------------- 空と遠くの景色 ----------------
    const hillCache = new Map();
    function hills(layer, w, h) {
        const key = layer + ':' + w + ':' + h; if (hillCache.has(key)) return hillCache.get(key);
        const c = mk(w * 2, h), x = c.getContext('2d');
        const col = [C.blue[1], C.green[2], C.green[3]][layer], base = h * [0.55, 0.68, 0.8][layer], amp = h * [0.12, 0.08, 0.05][layer];
        x.fillStyle = col; x.beginPath(); x.moveTo(0, h);
        for (let i = 0; i <= w * 2; i += 8) x.lineTo(i, base - Math.abs(Math.sin(i / (90 + layer * 40) + layer)) * amp - Math.sin(i / 37 + layer * 2) * amp * 0.3);
        x.lineTo(w * 2, h); x.fill();
        if (layer === 1) { x.fillStyle = C.green[3]; for (let i = 20; i < w * 2; i += 140) { x.fillRect(i, base - amp * 1.4, 6, amp * 1.4); x.fillRect(i + 30, base - amp, 4, amp); } } // 古い村の跡（石の柵）
        hillCache.set(key, c); return c;
    }

    window.WasureArt = { C, tile, back, icon, drawPlayer, drawPal, drawMark, drawFoe, hills, hash };
})();
