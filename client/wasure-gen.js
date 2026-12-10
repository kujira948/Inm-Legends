// =====================================================================
// 🪢 わすれ野 土地（2026-12-10・2段め）: 番号から土地を作る・霧のとどく所・忘れる夜・保存の形
//   画面を使わない（tests/wasure.test.js がそのまま読む）
//   横600・縦160マス。地面は 40〜82（峰は高い）、根の層 80〜109、太い根 110〜111、石の層 112〜155、いちばん下は 岩盤
//   横: 湖 0〜89・霧の林 90〜219・草地 220〜379・枯れ砂 380〜499・白い峰 500〜599
// =====================================================================
(function (root) {
    'use strict';
    const D = typeof module !== 'undefined' && module.exports ? require('./wasure-data.js') : root.WasureData;
    const { T, TILES } = D;
    const W = 600, H = 160, SAFE_IN = 6;
    // 番号から決まる乱数
    function rng(seed) { let a = (seed >>> 0) || 1; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
    const solid = v => !!(TILES[v] && TILES[v].solid);
    const idx = (x, y) => y * W + x;
    const inb = (x, y) => x >= 0 && y >= 0 && x < W && y < H;

    function biome(x) { return x < 90 ? 'lake' : x < 220 ? 'forest' : x < 380 ? 'grass' : x < 500 ? 'sand' : 'peak'; }
    const AREA_JP = { lake: 'しずかな湖', forest: '霧の林', grass: 'はじまりの草地', sand: '枯れ砂', peak: '白い峰', roots: '根の層', stone: '石の層' };
    const WATER_Y = 64; // 湖の水の高さ
    // 大わすれの場所（部屋の中の空き: x0〜x1・y0〜y1。y1 が床の上の行）
    const SITE = {
        umbrella: { x0: 136, x1: 166 },
        wheel: { x0: 331, x1: 359, y0: 93, y1: 105 },
        table: { x0: 201, x1: 223, y0: 97, y1: 105 },
        ship: { x0: 15, x1: 75, y0: 92, y1: 108 },
        train: { x0: 440, x1: 520, y0: 126, y1: 150 }
    };

    function gen(seed) {
        const R = rng(seed), t = new Uint8Array(W * H), surf = new Int16Array(W);
        const set = (x, y, v) => { if (inb(x, y)) t[idx(x, y)] = v; };
        const get = (x, y) => inb(x, y) ? t[idx(x, y)] : T.BEDROCK;
        const loot = {};
        // 地面の高さ: 場所ごとの形を作って、9マスでならす
        const ph = [R() * 6.28, R() * 6.28, R() * 6.28, R() * 6.28];
        const raw = new Float32Array(W);
        for (let x = 0; x < W; x++) {
            const b = biome(x), hill = Math.sin(x / 23 + ph[0]) * 3 + Math.sin(x / 9 + ph[1]) * 1.6 + Math.sin(x / 51 + ph[2]) * 2.5;
            let h = 65 + hill;
            if (b === 'lake') h = x < 6 ? 64 : x > 82 ? 65 + hill * 0.3 : 70 + 12 * Math.sin(Math.PI * (x - 6) / 77) + Math.sin(x / 5 + ph[3]) * 1.2;
            else if (b === 'forest') h = 66 + hill * 1.2;
            else if (b === 'sand') h = 64 + Math.sin(x / 14 + ph[3]) * 4 + Math.sin(x / 6) * 1;
            else if (b === 'peak') h = 63 - (x - 500) * 0.22 + Math.sin(x / 11 + ph[3]) * 3 + Math.sin(x / 4) * 1.2;
            raw[x] = h;
        }
        for (let x = 0; x < W; x++) { let s2 = 0, n = 0; for (let k = -4; k <= 4; k++) { const X = x + k; if (X >= 0 && X < W) { s2 += raw[X]; n++; } } surf[x] = Math.round(biome(x) === 'lake' && x >= 8 && x <= 80 ? raw[x] : s2 / n); }
        const SX = 300; for (let x = SX - 8; x <= SX + 8; x++) surf[x] = Math.round(surf[x] * 0.3 + surf[SX] * 0.7); // 始めの所は平ら
        // 停留所の所は平ら
        const SB = surf[151]; for (let x = SITE.umbrella.x0 - 3; x <= SITE.umbrella.x1 + 3; x++) surf[x] = SB;
        for (let k = 1; k <= 14; k++) for (const x of [SITE.umbrella.x0 - 3 - k, SITE.umbrella.x1 + 3 + k]) surf[x] = Math.round(SB + (surf[x] - SB) * k / 15); // 両がわはなだらかに
        for (let x = 0; x < W; x++) {
            const s = surf[x], b = biome(x), dirtTo = s + 8 + Math.floor(R() * 4);
            for (let y = s; y < H; y++) {
                let v = y === s ? T.GRASS : y < dirtTo ? T.DIRT : y < 80 ? (R() < 0.75 ? T.STONE : T.DIRT) : y < 110 ? (R() < 0.55 ? T.DIRT : T.STONE) : T.STONE;
                if (b === 'sand' && y < s + 5) v = T.SAND;
                if (b === 'peak' && y < s + 3) v = T.SNOW;
                if (b === 'lake' && x >= 6 && x <= 82 && y < s + 3) v = R() < 0.5 ? T.CLAY : T.SAND;
                if (y === 110 || y === 111) v = T.THICK; // 太い根: 石の層への道をふさぐ
                if (y >= H - 4) v = T.BEDROCK;
                t[idx(x, y)] = v;
            }
            if (b === 'lake') for (let y = WATER_Y; y < s; y++) t[idx(x, y)] = T.WATER;
        }
        // 根の層: 細い根が横に走る
        for (let k = 0; k < 85; k++) {
            let x = Math.floor(R() * W), y = 82 + Math.floor(R() * 26); const len = 8 + Math.floor(R() * 20), dir = R() < 0.5 ? -1 : 1;
            for (let i = 0; i < len; i++) { const c = get(x, y); if (c === T.DIRT || c === T.STONE) set(x, y, T.ROOT); x += dir; if (R() < 0.25) y += R() < 0.5 ? -1 : 1; y = Math.max(80, Math.min(108, y)); }
        }
        // ほら穴（くねくねの道）。根の層は 78〜107、石の層は 114〜152（太い根はけずらない）
        const carve = (x, y, r, lo, hi) => { for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (dx * dx + dy * dy <= r * r + 0.5) { const X = Math.round(x + dx), Y = Math.round(y + dy); if (inb(X, Y) && Y >= lo && Y <= hi && Y > surf[Math.max(0, Math.min(W - 1, X))] + 4) { const c = t[idx(X, Y)]; if (c !== T.BEDROCK && c !== T.THICK && c !== T.WATER) t[idx(X, Y)] = T.AIR; } } };
        const worm = (n, y0, y1, r2) => { for (let k = 0; k < n; k++) { let x = R() * W, y = y0 + R() * (y1 - y0), a = R() * 6.28; const len = 20 + R() * 45; for (let i = 0; i < len; i++) { carve(x, y, 1 + (R() < r2 ? 1 : 0), y0 - 2, y1 + 2); a += (R() - 0.5) * 0.8; x += Math.cos(a); y += Math.sin(a) * 0.6; y = Math.max(y0, Math.min(y1, y)); } } };
        worm(40, 80, 105, 0.3);
        worm(34, 116, 150, 0.55);
        // 古い線路のトンネル（石の層・トロッコが走る）
        { let y = 131; for (let x = 120; x <= 430; x++) { for (let h = 0; h < 4; h++) set(x, y - h, T.AIR); set(x, y + 1, T.STONE); set(x, y, T.RAIL); if (R() < 0.04) y += R() < 0.5 ? -1 : 1; y = Math.max(126, Math.min(136, y)); } }
        // 鉱石のかたまり（土地の数は表の±15%）
        const blob = (v, y0, y1, n, size, x0, x1) => {
            x0 = x0 || 0; x1 = x1 || W;
            for (let k = 0; k < n; k++) {
                let x = x0 + Math.floor(R() * (x1 - x0)), y = y0 + Math.floor(R() * (y1 - y0)); const m = size[0] + Math.floor(R() * (size[1] - size[0] + 1));
                for (let i = 0; i < m; i++) { const c = get(x, y); if (c === T.STONE || c === T.DIRT || c === T.ROOT) set(x, y, v); x += Math.floor(R() * 3) - 1; y += Math.floor(R() * 3) - 1; y = Math.max(y0, Math.min(y1, y)); }
            }
        };
        blob(T.COAL, 74, 150, 130, [6, 12]);
        blob(T.COPPER, 82, 109, 100, [6, 11]);
        blob(T.QUARTZ, 100, 150, 60, [4, 8]);
        blob(T.IRON, 113, 150, 90, [5, 10]);
        blob(T.IRON, 78, 100, 25, [5, 9], 385, 495);
        blob(T.AMBER, 132, 152, 60, [3, 7]);
        blob(T.CLAY, 70, 95, 30, [8, 14], 0, 100);
        // 安全なほら穴（始めの所の右）: 入り口から9マスの坂道 → 部屋。霧は入り口から6マスまで
        const cx = SX + 6, top = surf[cx];
        let y = top, x = cx;
        for (let i = 0; i < 10; i++) { for (let h = 0; h < 3; h++) set(x, y - h, T.AIR); set(x, y + 1, get(x, y + 1) === T.AIR ? T.DIRT : get(x, y + 1)); x++; y++; }
        const room = { x0: x, y0: y - 3, x1: x + 6, y1: y };
        for (let yy = room.y0; yy <= room.y1; yy++) for (let xx = room.x0; xx <= room.x1; xx++) set(xx, yy, T.AIR);
        for (let xx = room.x0 - 1; xx <= room.x1 + 1; xx++) { if (get(xx, room.y1 + 1) === T.AIR || !solid(get(xx, room.y1 + 1))) set(xx, room.y1 + 1, T.STONE); if (!solid(get(xx, room.y0 - 1))) set(xx, room.y0 - 1, T.STONE); }
        for (let yy = room.y0; yy <= room.y1; yy++) if (!solid(get(room.x1 + 1, yy))) set(room.x1 + 1, yy, T.STONE);

        // ---------------- 大わすれの場所 ----------------
        const sites = {};
        const box = (s, door) => { // 古いかべの部屋
            for (let yy = s.y0 - 1; yy <= s.y1 + 1; yy++) for (let xx = s.x0 - 1; xx <= s.x1 + 1; xx++) set(xx, yy, xx < s.x0 || xx > s.x1 || yy < s.y0 || yy > s.y1 ? T.OLDWALL : (door || T.AIR));
        };
        // 1 ☂ 古い停留所（霧の林の地上）。出口は左右の柱の間
        {
            const s = SITE.umbrella, fl = SB; s.y0 = fl - 12; s.y1 = fl - 1;
            for (let xx = s.x0 - 3; xx <= s.x1 + 3; xx++) for (let yy = fl - 14; yy < fl; yy++) set(xx, yy, T.AIR);
            for (let xx = 147; xx <= 155; xx++) set(xx, fl - 5, T.PLAT); // 屋根
            const altar = idx(151, fl - 1); t[altar] = T.ALTAR;
            const ch = idx(146, fl - 1); t[ch] = T.CHEST; loot[ch] = { smearmap: 1, ticket: 5, bamboo: 3 };
            const shut = []; for (const xx of [s.x0 - 1, s.x1 + 1]) for (let yy = s.y0; yy <= s.y1; yy++) shut.push(idx(xx, yy));
            sites.umbrella = { a: { x0: s.x0, y0: s.y0, x1: s.x1, y1: s.y1 }, altar, shut };
        }
        // 2 🧵 糸の部屋（根の層）。左の糸の扉は雨の骨で開く
        {
            const s = SITE.wheel; box(s);
            for (const yy of [s.y1 - 1, s.y1]) set(s.x0 - 1, yy, T.TDOOR);
            for (let xx = s.x0 + 3; xx <= s.x0 + 6; xx++) set(xx, s.y1 - 4, T.PLAT);
            for (let xx = s.x1 - 6; xx <= s.x1 - 3; xx++) set(xx, s.y1 - 4, T.PLAT);
            const altar = idx(345, s.y1); t[altar] = T.ALTAR;
            // 扉の前まで、ほら穴をつなぐ
            for (let xx = s.x0 - 30; xx < s.x0 - 1; xx++) for (const yy of [s.y1 - 2, s.y1 - 1, s.y1]) if (get(xx, yy) !== T.OLDWALL) set(xx, yy, T.AIR);
            sites.wheel = { a: { x0: s.x0, y0: s.y0, x1: s.x1, y1: s.y1 }, altar, shut: [idx(s.x0 - 1, s.y1 - 1), idx(s.x0 - 1, s.y1)] };
        }
        // 🍽 かくれた家（根の層）。右の扉から入る
        {
            const s = SITE.table; box(s);
            for (const yy of [s.y1 - 1, s.y1]) set(s.x1 + 1, yy, T.DOOR);
            const altar = idx(212, s.y1); t[altar] = T.ALTAR;
            const ch = idx(s.x0 + 1, s.y1); t[ch] = T.CHEST; loot[ch] = { shard: 4, mush: 3, ticket: 4 };
            sites.table = { a: { x0: s.x0, y0: s.y0, x1: s.x1, y1: s.y1 }, altar, shut: [idx(s.x1 + 1, s.y1 - 1), idx(s.x1 + 1, s.y1)] };
        }
        // 3 ⛵ 湖の底: 水でいっぱいの部屋。上の太い根を切って入る。空気の泡が5つ
        {
            const s = SITE.ship; box(s, T.WATER);
            for (let xx = 44; xx <= 46; xx++) set(xx, s.y0 - 1, T.THICK);
            for (let xx = 44; xx <= 46; xx++) for (let yy = surf[xx] + 3; yy < s.y0 - 1; yy++) if (get(xx, yy) !== T.THICK) set(xx, yy, T.DIRT);
            const altar = idx(45, s.y1); t[altar] = T.ALTAR;
            sites.ship = { a: { x0: s.x0, y0: s.y0, x1: s.x1, y1: s.y1 }, altar, shut: [idx(44, s.y0 - 1), idx(45, s.y0 - 1), idx(46, s.y0 - 1)], bubbles: [[20, 94], [33, 101], [57, 96], [70, 104], [45, 99]] };
        }
        // 4 🚂 終着駅（石の層）。左の地下の湖をこえて、改札は泡の面で通れる。線路は3段
        {
            const s = SITE.train; box(s);
            const rails = [136, 143, 150];
            for (const r of rails) for (let xx = s.x0; xx <= s.x1; xx++) set(xx, r, T.RAIL);
            for (const [r, x0] of [[147, 478], [145, 482], [140, 500], [138, 504]]) for (let xx = x0; xx < x0 + 3; xx++) set(xx, r, T.PLAT);
            for (const yy of [149, 150]) set(s.x0 - 1, yy, T.GATE);
            const altar = idx(515, 149); t[altar] = T.ALTAR;
            // 地下の湖
            for (let xx = 396; xx < s.x0 - 1; xx++) { for (let yy = 140; yy <= 150; yy++) set(xx, yy, yy >= 142 ? T.WATER : T.AIR); set(xx, 151, T.STONE); }
            for (let yy = 140; yy <= 150; yy++) set(395, yy, T.STONE);
            for (let xx = 380; xx <= 396; xx++) for (let yy = 136; yy <= 140; yy++) set(xx, yy, T.AIR);
            sites.train = { a: { x0: s.x0, y0: s.y0, x1: s.x1, y1: s.y1 }, altar, shut: [idx(s.x0 - 1, 149), idx(s.x0 - 1, 150)], rails };
        }
        // 🏚 古い村の跡（草地）と、半分うまった家（枯れ砂）: 箱に住人の品
        const ruin = (x0, w, h, items, sandy) => {
            const fl = surf[x0 + (w >> 1)];
            for (let xx = x0; xx < x0 + w; xx++) { surf[xx] = fl; for (let yy = fl - h; yy < fl; yy++) set(xx, yy, T.AIR); set(xx, fl, sandy ? T.SAND : T.GRASS); }
            for (let yy = fl - h; yy < fl; yy++) { if (R() < 0.8) set(x0, yy, T.SBRICK); if (R() < 0.8) set(x0 + w - 1, yy, T.SBRICK); }
            for (let xx = x0; xx < x0 + w; xx++) if (R() < 0.6) set(xx, fl - h, T.SBRICK);
            if (sandy) for (let xx = x0 - 2; xx < x0 + w + 2; xx++) for (let yy = fl - 2; yy < fl; yy++) if (get(xx, yy) === T.AIR && R() < 0.7) set(xx, yy, T.SAND);
            const ch = idx(x0 + 2, fl - 1); set(x0 + 2, fl - 1, T.CHEST); loot[ch] = items;
        };
        ruin(252, 8, 5, { wallet: 1, ticket: 6, cloth: 3 }, false);
        ruin(442, 9, 5, { burntglove: 1, ticket: 6, glassbit: 2 }, true);
        // 地下の古い箱（材料と切符）
        for (let k = 0; k < 10; k++) { const xx = 10 + Math.floor(R() * (W - 20)), y0 = k < 5 ? 84 : 116, y1 = k < 5 ? 106 : 150; for (let yy = y0; yy < y1; yy++) { if (get(xx, yy) === T.AIR && solid(get(xx, yy + 1)) && get(xx, yy + 1) !== T.THICK) { const ch = idx(xx, yy); t[ch] = T.CHEST; loot[ch] = k < 5 ? { ticket: 3, thread: 4, torch: 3 } : { ticket: 6, gear: 2, sap: 2, ironore: 3 }; break; } } }
        const near = (xx) => (xx >= SITE.umbrella.x0 - 4 && xx <= SITE.umbrella.x1 + 4) || (xx >= 250 && xx <= 262) || (xx >= 440 && xx <= 453);
        // 木（ほら穴の上と始めの所にはない）。林は細くて高い。峰は雪の松
        let nx = 3 + Math.floor(R() * 5);
        for (let x2 = 2; x2 < W - 2; x2++) {
            if (x2 < nx) continue; const b = biome(x2); nx = x2 + (b === 'forest' ? 3 + Math.floor(R() * 4) : b === 'sand' ? 14 + Math.floor(R() * 12) : 5 + Math.floor(R() * 8));
            if (b === 'lake' || Math.abs(x2 - SX) < 3 || (x2 >= cx - 1 && x2 <= room.x1 + 2) || near(x2)) continue;
            const s = surf[x2], g = get(x2, s); if (g !== T.GRASS && g !== T.SNOW && g !== T.SAND) continue;
            const pine = b === 'peak', hgt = (b === 'forest' ? 6 : 4) + Math.floor(R() * 4);
            for (let i = 1; i <= hgt; i++) set(x2, s - i, pine ? T.PINE : T.TRUNK);
            const lf = pine ? T.SNOWLEAF : T.LEAF;
            if (pine) { for (let dy = 0; dy <= 3; dy++) for (let dx = -2 + (dy >> 1); dx <= 2 - (dy >> 1); dx++) if (dx) { const X = x2 + dx, Y = s - 2 - dy * 1.5 | 0; if (get(X, Y) === T.AIR) set(X, Y, lf); } set(x2, s - hgt - 1, lf); }
            else for (let dy = -2; dy <= 1; dy++) for (let dx = -2; dx <= 2; dx++) if (Math.abs(dx) + Math.abs(dy) < 4 && !(dx === 0 && dy > -1)) { const X = x2 + dx, Y = s - hgt + dy; if (get(X, Y) === T.AIR) set(X, Y, lf); }
        }
        // 草・あし・きのこ
        for (let x2 = 1; x2 < W - 1; x2++) {
            const s = surf[x2], b = biome(x2); if (get(x2, s - 1) !== T.AIR || near(x2)) continue;
            if (get(x2, s) === T.GRASS && R() < (b === 'forest' ? 0.12 : 0.05)) set(x2, s - 1, T.MUSH);
            else if (get(x2, s) === T.GRASS && R() < 0.18) set(x2, s - 1, T.TALL);
            if ((b === 'lake' || x2 < 100) && (get(x2, s) === T.GRASS || get(x2, s) === T.SAND || get(x2, s) === T.CLAY) && get(x2, s - 1) === T.AIR && R() < 0.5) set(x2, s - 1, T.REED);
        }
        for (let k = 0; k < 260; k++) { const x2 = Math.floor(R() * W), y2 = 80 + Math.floor(R() * 28); if (get(x2, y2) === T.AIR && solid(get(x2, y2 + 1)) && get(x2, y2 + 1) !== T.OLDWALL && R() < 0.5) set(x2, y2, T.MUSH); }
        const spawn = { x: SX + 0.5, y: surf[SX] };
        return { seed, w: W, h: H, t, base: t.slice(), surf, spawn, room, sites, loot, placed: new Set(), dug: [] };
    }

    // 🌫 霧が入れる所（1 = 入る）: 上に何もない所（外）と、そこから閉じていない所を6マスまで
    function fogMask(world) {
        const { t } = world, m = new Uint8Array(W * H), d = new Int16Array(W * H).fill(-1), q = [];
        for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) { const v = t[idx(x, y)]; if (solid(v)) break; if (y >= 30) { m[idx(x, y)] = 1; d[idx(x, y)] = 0; q.push(idx(x, y)); } }
        for (let h = 0; h < q.length; h++) {
            const i = q[h], x = i % W, y = (i / W) | 0, k = d[i]; if (k >= SAFE_IN) continue;
            for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                const X = x + dx, Y = y + dy; if (!inb(X, Y)) continue; const j = idx(X, Y);
                if (d[j] >= 0 || solid(t[j]) || Y < 30) continue;
                d[j] = k + 1; m[j] = 1; q.push(j);
            }
        }
        return m;
    }

    // 🧱 マスを変える（置いた物・掘った跡を覚える）
    function setTile(world, x, y, v, byPlayer) {
        if (!inb(x, y)) return false; const i = idx(x, y), was = world.t[i];
        world.t[i] = v;
        if (v === T.AIR) { world.placed.delete(i); if (was !== T.AIR && world.base[i] === was) { world.dug.push(i); } }
        else if (byPlayer) world.placed.add(i);
        return true;
    }

    // 🌙 忘れる夜: 古い掘り跡から20%を元にもどす。置いた物から6マスの中と、見ている所（view: {x0,y0,x1,y1}）はもどさない
    function forget(world, view, part) {
        part = part == null ? 0.2 : part;
        const near = new Uint8Array(W * H);
        for (const i of world.placed) { const x = i % W, y = (i / W) | 0; for (let dy = -6; dy <= 6; dy++) for (let dx = -6; dx <= 6; dx++) if (inb(x + dx, y + dy)) near[idx(x + dx, y + dy)] = 1; }
        const inView = i => { if (!view) return false; const x = i % W, y = (i / W) | 0; return x >= view.x0 && x <= view.x1 && y >= view.y0 && y <= view.y1; };
        const seen = new Set(), list = [];
        for (const i of world.dug) { if (seen.has(i)) continue; seen.add(i); const bv = world.base[i]; if (world.t[i] === T.AIR && bv !== T.AIR && bv !== T.WATER && !(TILES[bv] && TILES[bv].hard >= 1e8)) list.push(i); }
        const n = Math.ceil(list.length * part), back = [];
        for (const i of list) { if (back.length >= n) break; if (near[i] || inView(i)) continue; world.t[i] = world.base[i]; back.push(i); }
        const gone = new Set(back);
        world.dug = list.filter(i => !gone.has(i));
        return back;
    }

    // 💾 保存: 番号＋変わったマスだけ（同じ物が続くときは1つにまとめる）
    function encode(world) {
        const out = []; let last = -1, run = null;
        const flush = () => { if (run) { out.push((run.i - last).toString(36) + '.' + run.v.toString(36) + (run.n > 1 ? '*' + run.n.toString(36) : '')); last = run.i + run.n - 1; run = null; } };
        for (let i = 0; i < W * H; i++) {
            if (world.t[i] === world.base[i]) { flush(); continue; }
            if (run && run.v === world.t[i] && run.i + run.n === i) run.n++; else { flush(); run = { i, v: world.t[i], n: 1 }; }
        }
        flush();
        const pl = [...world.placed].sort((a, b) => a - b), pd = []; let p = 0; for (const i of pl) { pd.push((i - p).toString(36)); p = i; }
        return { seed: world.seed, d: out.join(','), p: pd.join(','), g: world.dug.slice(-4000).map(i => i.toString(36)).join(',') };
    }
    function decode(s) {
        const world = gen(s.seed);
        let last = -1;
        if (s.d) for (const part of s.d.split(',')) {
            const m = /^([0-9a-z]+)\.([0-9a-z]+)(?:\*([0-9a-z]+))?$/.exec(part); if (!m) continue;
            const i = last + parseInt(m[1], 36), v = parseInt(m[2], 36), n = m[3] ? parseInt(m[3], 36) : 1;
            for (let k = 0; k < n; k++) if (i + k < W * H) world.t[i + k] = v;
            last = i + n - 1;
        }
        let p = 0; if (s.p) for (const x of s.p.split(',')) { p += parseInt(x, 36); world.placed.add(p); }
        if (s.g) world.dug = s.g.split(',').map(x => parseInt(x, 36)).filter(i => i >= 0 && i < W * H);
        return world;
    }

    // 🚶 歩いて行けるか（テスト用）: 立てる所から、横1・上へ3マスまで跳べる・下へは落ちられる
    function reach(world, from, to) {
        const ok = (x, y) => inb(x, y) && !solid(world.t[idx(x, y)]) && !solid(world.t[idx(x, y - 1)]);
        const stand = (x, y) => ok(x, y) && (solid(world.t[idx(x, y + 1)]) || TILES[world.t[idx(x, y + 1)]].plat);
        const fall = (x, y) => { while (inb(x, y + 1) && ok(x, y + 1) && !stand(x, y)) y++; return y; };
        const s = [Math.floor(from.x), fall(Math.floor(from.x), Math.floor(from.y) - 1)], seen = new Set([s.join()]), q = [s];
        while (q.length) {
            const [x, y] = q.shift(); if (x === to.x && y === to.y) return true;
            for (const dx of [-1, 1]) for (let up = 0; up <= 3; up++) {
                let blocked = false; for (let k = 1; k <= up; k++) if (!ok(x, y - k)) blocked = true; if (blocked) break;
                const X = x + dx, Y0 = y - up; if (!ok(X, Y0)) continue;
                const Y = fall(X, Y0); const key = X + ',' + Y; if (!seen.has(key) && stand(X, Y)) { seen.add(key); q.push([X, Y]); }
            }
        }
        return false;
    }

    const api = { W, H, SAFE_IN, WATER_Y, SITE, AREA_JP, gen, biome, fogMask, setTile, forget, encode, decode, reach, solid, idx, rng };
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    else root.WasureGen = api;
})(typeof window !== 'undefined' ? window : globalThis);
