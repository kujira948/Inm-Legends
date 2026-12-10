// =====================================================================
// 🪢 わすれ野 土地（2026-12-10・1段め）: 番号から土地を作る・霧のとどく所・忘れる夜・保存の形
//   画面を使わない（tests/wasure.test.js がそのまま読む）
//   横240・縦120マス。0〜55 は空、地面は 60〜72、根の層 80〜110、いちばん下は 岩盤
// =====================================================================
(function (root) {
    'use strict';
    const D = typeof module !== 'undefined' && module.exports ? require('./wasure-data.js') : root.WasureData;
    const { T, TILES } = D;
    const W = 240, H = 120, SAFE_IN = 6;
    // 番号から決まる乱数
    function rng(seed) { let a = (seed >>> 0) || 1; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
    const solid = v => !!(TILES[v] && TILES[v].solid);
    const idx = (x, y) => y * W + x;
    const inb = (x, y) => x >= 0 && y >= 0 && x < W && y < H;

    function gen(seed) {
        const R = rng(seed), t = new Uint8Array(W * H), surf = new Int16Array(W);
        const set = (x, y, v) => { if (inb(x, y)) t[idx(x, y)] = v; };
        const get = (x, y) => inb(x, y) ? t[idx(x, y)] : T.BEDROCK;
        // 地面の高さ（なだらかな丘）
        const ph = [R() * 6.28, R() * 6.28, R() * 6.28];
        for (let x = 0; x < W; x++) surf[x] = Math.round(65 + Math.sin(x / 23 + ph[0]) * 3 + Math.sin(x / 9 + ph[1]) * 1.6 + Math.sin(x / 51 + ph[2]) * 2.5);
        const SX = W >> 1; for (let x = SX - 8; x <= SX + 8; x++) surf[x] = Math.round(surf[x] * 0.3 + surf[SX] * 0.7); // 始めの所は平ら
        for (let x = 0; x < W; x++) {
            const s = surf[x], dirtTo = s + 8 + Math.floor(R() * 4);
            for (let y = s; y < H; y++) {
                let v = y === s ? T.GRASS : y < dirtTo ? T.DIRT : y < 80 ? (R() < 0.75 ? T.STONE : T.DIRT) : y < 110 ? (R() < 0.55 ? T.DIRT : T.STONE) : T.STONE;
                if (y >= H - 3) v = T.BEDROCK;
                t[idx(x, y)] = v;
            }
        }
        // 根の層: 太い根が横に走る
        for (let k = 0; k < 34; k++) {
            let x = Math.floor(R() * W), y = 82 + Math.floor(R() * 26); const len = 8 + Math.floor(R() * 20), dir = R() < 0.5 ? -1 : 1;
            for (let i = 0; i < len; i++) { if (get(x, y) !== T.BEDROCK) set(x, y, T.ROOT); x += dir; if (R() < 0.25) y += R() < 0.5 ? -1 : 1; }
        }
        // ほら穴（くねくねの道）
        const carve = (x, y, r) => { for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (dx * dx + dy * dy <= r * r + 0.5) { const X = Math.round(x + dx), Y = Math.round(y + dy); if (inb(X, Y) && Y > surf[Math.max(0, Math.min(W - 1, X))] + 4 && t[idx(X, Y)] !== T.BEDROCK) t[idx(X, Y)] = T.AIR; } };
        for (let k = 0; k < 16; k++) {
            let x = R() * W, y = 80 + R() * 30, a = R() * 6.28; const len = 20 + R() * 40;
            for (let i = 0; i < len; i++) { carve(x, y, 1 + (R() < 0.3 ? 1 : 0)); a += (R() - 0.5) * 0.8; x += Math.cos(a); y += Math.sin(a) * 0.6; y = Math.max(78, Math.min(H - 5, y)); }
        }
        // 鉱石のかたまり
        const blob = (v, y0, y1, n, size) => {
            for (let k = 0; k < n; k++) {
                let x = Math.floor(R() * W), y = y0 + Math.floor(R() * (y1 - y0)); const m = size[0] + Math.floor(R() * (size[1] - size[0] + 1));
                for (let i = 0; i < m; i++) { const c = get(x, y); if (c === T.STONE || c === T.DIRT || c === T.ROOT) set(x, y, v); x += Math.floor(R() * 3) - 1; y += Math.floor(R() * 3) - 1; y = Math.max(y0, Math.min(y1, y)); }
            }
        };
        blob(T.COAL, 74, 112, 46, [6, 12]);
        blob(T.COPPER, 82, 112, 40, [6, 11]);
        // 安全なほら穴（始めの所の右）: 入り口から9マスの坂道 → 部屋。霧は入り口から6マスまで
        const cx = SX + 6, top = surf[cx];
        let y = top, x = cx;
        for (let i = 0; i < 10; i++) { for (let h = 0; h < 3; h++) set(x, y - h, T.AIR); set(x, y + 1, get(x, y + 1) === T.AIR ? T.DIRT : get(x, y + 1)); x++; y++; }
        const room = { x0: x, y0: y - 3, x1: x + 6, y1: y };
        for (let yy = room.y0; yy <= room.y1; yy++) for (let xx = room.x0; xx <= room.x1; xx++) set(xx, yy, T.AIR);
        for (let xx = room.x0 - 1; xx <= room.x1 + 1; xx++) { if (get(xx, room.y1 + 1) === T.AIR || !solid(get(xx, room.y1 + 1))) set(xx, room.y1 + 1, T.STONE); if (!solid(get(xx, room.y0 - 1))) set(xx, room.y0 - 1, T.STONE); }
        for (let yy = room.y0; yy <= room.y1; yy++) if (!solid(get(room.x1 + 1, yy))) set(room.x1 + 1, yy, T.STONE);
        // 木（ほら穴の上と始めの所にはない）
        let nx = 3 + Math.floor(R() * 5);
        for (let x2 = 2; x2 < W - 2; x2++) {
            if (x2 < nx) continue; nx = x2 + 5 + Math.floor(R() * 8);
            if (Math.abs(x2 - SX) < 3 || (x2 >= cx - 1 && x2 <= room.x1 + 2)) continue;
            const s = surf[x2]; if (get(x2, s) !== T.GRASS) continue;
            const hgt = 4 + Math.floor(R() * 4);
            for (let i = 1; i <= hgt; i++) set(x2, s - i, T.TRUNK);
            for (let dy = -2; dy <= 1; dy++) for (let dx = -2; dx <= 2; dx++) if (Math.abs(dx) + Math.abs(dy) < 4 && !(dx === 0 && dy > -1)) { const X = x2 + dx, Y = s - hgt + dy; if (get(X, Y) === T.AIR) set(X, Y, T.LEAF); }
        }
        // きのこ（草の上と、ほら穴の床）
        for (let x2 = 1; x2 < W - 1; x2++) { const s = surf[x2]; if (get(x2, s - 1) === T.AIR && get(x2, s) === T.GRASS && R() < 0.05) set(x2, s - 1, T.MUSH); }
        for (let k = 0; k < 120; k++) { const x2 = Math.floor(R() * W), y2 = 80 + Math.floor(R() * 32); if (get(x2, y2) === T.AIR && solid(get(x2, y2 + 1)) && R() < 0.5) set(x2, y2, T.MUSH); }
        const spawn = { x: SX + 0.5, y: surf[SX] };
        return { seed, w: W, h: H, t, base: t.slice(), surf, spawn, room, placed: new Set(), dug: [] };
    }

    // 🌫 霧が入れる所（1 = 入る）: 上に何もない所（外）と、そこから閉じていない所を6マスまで
    function fogMask(world) {
        const { t } = world, m = new Uint8Array(W * H), d = new Int16Array(W * H).fill(-1), q = [];
        for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) { const v = t[idx(x, y)]; if (solid(v)) break; if (y >= 44) { m[idx(x, y)] = 1; d[idx(x, y)] = 0; q.push(idx(x, y)); } }
        for (let h = 0; h < q.length; h++) {
            const i = q[h], x = i % W, y = (i / W) | 0, k = d[i]; if (k >= SAFE_IN) continue;
            for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                const X = x + dx, Y = y + dy; if (!inb(X, Y)) continue; const j = idx(X, Y);
                if (d[j] >= 0 || solid(t[j]) || Y < 44) continue;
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
        for (const i of world.dug) { if (seen.has(i)) continue; seen.add(i); if (world.t[i] === T.AIR && world.base[i] !== T.AIR) list.push(i); }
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

    const api = { W, H, SAFE_IN, gen, fogMask, setTile, forget, encode, decode, reach, solid, idx, rng };
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    else root.WasureGen = api;
})(typeof window !== 'undefined' ? window : globalThis);
