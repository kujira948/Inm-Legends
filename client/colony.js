// =====================================================================
// 🏕 いなむ～（2026-12-02）: 広いマップで、自分のコアを守るサンドボックス
//   - 上から見たマップ（56×56マス）。木・しげみ・岩・鉄の岩・水がある（乱数の種で毎回ちがう）
//   - 💰お金で人を雇う（雇うほど高くなる）。人には 🍎食べもの（朝と夕方に1こ）と 🛏寝床がいる
//   - 人の仕事（役わり）: おまかせ・採取（木・しげみ・畑）・採掘（岩・鉄）・建築・製造（製造所で武器）・研究（研究所）・防衛（夜に戦う）
//   - とったものは 💰 で売れる → もっと人を雇う。木と石で 壁・扉・寝床・家・畑・倉庫・研究所・製造所・罠・かがり火、研究すると 弓の塔・大砲
//   - 夜になると、マップのはしから 👾 モンスターがコアをねらって来る（壁はこわして進む・コウモリは飛んでくる）。コアのHPが0で終わり
//   - 記録: 何日目の夜まで守ったか（ベスト）。続きは自動で保存（inamu_colony）
//   座標: マス（x, y）。人・モンスターは小数のマス座標。絵は 1マス = TS px（カメラで拡大）
// =====================================================================
(function () {
    'use strict';
    const N = 56, TS = 24;
    const DAY = 100, NIGHT = 55; // 昼・夜の長さ（秒・速さ ×1）
    const SAVE_KEY = 'inamu_colony', BEST_KEY = 'inamu_colony_best';
    const T_GRASS = 0, T_DIRT = 1, T_WATER = 2, T_SAND = 3;
    const O_NONE = 0, O_TREE = 1, O_BUSH = 2, O_ROCK = 3, O_ORE = 4, O_BUSH0 = 5; // O_BUSH0: 実のないしげみ（また実る）
    const RES = { wood: { ic: '🪵', name: '木', price: 2 }, stone: { ic: '🪨', name: '石', price: 3 }, iron: { ic: '🔩', name: '鉄', price: 8 }, food: { ic: '🍎', name: '食べもの', price: 2 } };
    const NODE = { [O_TREE]: { res: 'wood', n: 6, time: 2.5, uses: 1, job: 'gather', name: '🌲 木' }, [O_BUSH]: { res: 'food', n: 4, time: 2, uses: 1, job: 'gather', name: '🍎 実のなるしげみ' }, [O_ROCK]: { res: 'stone', n: 4, time: 3.5, uses: 3, job: 'mine', name: '🪨 岩' }, [O_ORE]: { res: 'iron', n: 3, time: 4, uses: 3, job: 'mine', name: '🔩 鉄の岩' } };
    // 建物（cost: 置くときに使う・work: 建てるのにかかる仕事・block: 敵が通れない（こわして進む）・door: 人は通れる）
    const B = {
        wall: { name: '木の壁', ic: '🧱', cost: { wood: 2 }, hp: 80, work: 2, block: true, paint: true, desc: '敵を止める' },
        swall: { name: '石の壁', ic: '🧱', cost: { stone: 3 }, hp: 240, work: 3, block: true, paint: true, need: 'stone', desc: 'とてもかたい壁' },
        door: { name: '扉', ic: '🚪', cost: { wood: 4 }, hp: 80, work: 3, block: true, door: true, desc: '人だけ通れる' },
        bed: { name: '寝床', ic: '🛏', cost: { wood: 6 }, hp: 40, work: 3, beds: 1, desc: '1人が夜ねむる' },
        house: { name: '家', ic: '🏠', cost: { wood: 24, stone: 8 }, hp: 220, work: 12, w: 2, h: 2, beds: 3, block: true, door: true, light: 2.2, desc: '3人がねむれる・中は安全' },
        farm: { name: '畑', ic: '🌱', cost: { wood: 3 }, hp: 30, work: 2, paint: true, desc: '食べものが育つ' },
        store: { name: '倉庫', ic: '📦', cost: { wood: 12 }, hp: 90, work: 5, desc: 'とったものを、ここにもしまえる' },
        torch: { name: 'かがり火', ic: '🔥', cost: { wood: 4 }, hp: 30, work: 2, light: 4, desc: '夜をてらす' },
        lab: { name: '研究所', ic: '🧪', cost: { wood: 30, stone: 15 }, hp: 160, work: 16, w: 2, h: 2, block: true, door: true, light: 2, desc: '研究の人が研究する' },
        shop: { name: '製造所', ic: '🔧', cost: { wood: 25, stone: 20 }, hp: 160, work: 16, w: 2, h: 2, block: true, door: true, light: 2, desc: '製造の人が武器を作る' },
        trap: { name: 'トゲの罠', ic: '💥', cost: { wood: 3, iron: 1 }, hp: 60, work: 3, trap: true, paint: true, desc: 'ふんだ敵にダメージ' },
        tower: { name: '弓の塔', ic: '🏹', cost: { wood: 12, stone: 6, iron: 2 }, hp: 140, work: 10, block: true, range: 5, dmg: 9, cd: 0.9, need: 'tower', light: 1.6, desc: '近くの敵を自動でうつ' },
        cannon: { name: '大砲', ic: '💥', cost: { stone: 20, iron: 12 }, hp: 220, work: 14, block: true, range: 6.5, dmg: 30, cd: 2.4, splash: 1.4, need: 'cannon', light: 1.6, desc: 'まとめてふきとばす' }
    };
    const BUILD_ORDER = ['wall', 'swall', 'door', 'bed', 'house', 'farm', 'store', 'torch', 'lab', 'shop', 'trap', 'tower', 'cannon'];
    const R = [
        { id: 'tools', name: '鉄の道具', ic: '⛏', pts: 40, cost: { iron: 4 }, desc: '採取・採掘が1.5倍の速さ' },
        { id: 'stone', name: '石の壁', ic: '🧱', pts: 30, cost: { stone: 6 }, desc: '石の壁が作れる' },
        { id: 'tower', name: '弓の塔', ic: '🏹', pts: 50, cost: { wood: 10 }, desc: '弓の塔が作れる' },
        { id: 'farm2', name: 'よく育つ畑', ic: '🌱', pts: 40, cost: { food: 10 }, desc: '畑の実りが2倍' },
        { id: 'trap2', name: 'するどい罠', ic: '💥', pts: 45, cost: { iron: 4 }, desc: '罠のダメージ2倍' },
        { id: 'armor', name: 'よろい', ic: '🛡', pts: 60, cost: { iron: 8 }, desc: '人のHP +60%' },
        { id: 'cannon', name: '大砲', ic: '💥', pts: 90, cost: { iron: 10, stone: 10 }, need: 'tower', desc: '大砲が作れる' },
        { id: 'core', name: 'コアの守り', ic: '💎', pts: 80, cost: { stone: 30 }, desc: 'コアのHP +300・コアのうつ力が強くなる' }
    ];
    const C = [
        { id: 'sword', name: '剣', ic: '🗡', cost: { wood: 2, iron: 3 }, work: 8, desc: '防衛の人が持つと、近くの敵に強い' },
        { id: 'bow', name: '弓', ic: '🏹', cost: { wood: 5, iron: 1 }, work: 8, desc: '防衛の人が持つと、遠くからうてる' }
    ];
    const ROLES = [['auto', 'おまかせ', '🔁'], ['gather', '採取', '🌲'], ['mine', '採掘', '⛏'], ['build', '建築', '🔨'], ['craft', '製造', '🔧'], ['research', '研究', '🧪'], ['guard', '防衛', '⚔']];
    const ROLE_COL = { auto: '#d6dbe6', gather: '#6abe45', mine: '#9aa3b2', build: '#e0a100', craft: '#ff8a3d', research: '#5fd8ff', guard: '#ff5a6e' };
    const MON = {
        slime: { name: 'スライム', hp: 30, spd: 0.9, dmg: 3, col: '#6fd36f', r: 0.32, from: 1, coin: 1 },
        wolf: { name: 'オオカミ', hp: 24, spd: 1.9, dmg: 3, col: '#b8c0cc', r: 0.3, from: 2, coin: 1 },
        golem: { name: 'ゴーレム', hp: 150, spd: 0.55, dmg: 12, col: '#a07850', r: 0.44, from: 4, breaker: 2.5, coin: 4 },
        bat: { name: 'コウモリ', hp: 16, spd: 2.1, dmg: 2, col: '#8e5bd6', r: 0.26, from: 5, fly: true, coin: 1 },
        boss: { name: 'まおう', hp: 700, spd: 0.65, dmg: 24, col: '#d63a5a', r: 0.62, boss: true, breaker: 3, coin: 60 }
    };
    const NAMES = ['コメ太', 'イネ子', 'もみじ', 'あわ吉', 'ソーダ', 'ラムネ', 'こむぎ', 'ぬか助', 'はるか', 'ひえ丸', 'きびこ', 'たけし', 'みのり', 'あおば', 'つくし', 'わら太', 'すずな', 'なずな', 'ごろう', 'さくら', 'かえで', 'ゆず', 'まめ', 'くるみ'];
    const KIND = 'colony';
    const snd = (k, o) => { try { if (window.SoundManager) SoundManager.sfx('ui', k, Object.assign({ gap: 60 }, o || {})); } catch (e) {} };
    const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
    const fmtCost = c => Object.keys(c).map(k => `${RES[k].ic}${c[k]}`).join(' ');
    const idx = (x, y) => y * N + x;
    const inb = (x, y) => x >= 0 && y >= 0 && x < N && y < N;
    function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
    // なめらかなノイズ（マップ作り）
    function noiseMap(seed, scale) {
        const r = rng(seed), G = Math.ceil(N / scale) + 2, g = [];
        for (let i = 0; i < G * G; i++) g.push(r());
        const sm = t => t * t * (3 - 2 * t);
        return (x, y) => { const fx = x / scale, fy = y / scale, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = sm(fx - x0), ty = sm(fy - y0); const v = (a, b) => g[b * G + a]; return (v(x0, y0) * (1 - tx) + v(x0 + 1, y0) * tx) * (1 - ty) + (v(x0, y0 + 1) * (1 - tx) + v(x0 + 1, y0 + 1) * tx) * ty; };
    }
    // ふたつに分ける木（ヒープ）: A* とモンスターの道で使う
    class Heap { constructor() { this.a = []; } push(k, v) { const a = this.a; a.push([k, v]); let i = a.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (a[p][0] <= a[i][0]) break; [a[p], a[i]] = [a[i], a[p]]; i = p; } } pop() { const a = this.a, top = a[0], last = a.pop(); if (a.length) { a[0] = last; let i = 0; for (;;) { const l = i * 2 + 1, r = l + 1; let m = i; if (l < a.length && a[l][0] < a[m][0]) m = l; if (r < a.length && a[r][0] < a[m][0]) m = r; if (m === i) break; [a[m], a[i]] = [a[i], a[m]]; i = m; } } return top; } get size() { return this.a.length; } }
    const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

    // =====================================================================
    const CL = {
        el: {}, st: null, raf: 0, cam: { x: N / 2, y: N / 2, z: 1.4 }, tool: null, tab: null, sel: null, speed: 1,
        isOpen() { return !!(this.el.root && !this.el.root.hidden); },
        activityKey() { return 'colony'; },
        best() { try { return JSON.parse(localStorage.getItem(BEST_KEY) || '{}'); } catch (e) { return {}; } },
        hasSave() { try { return !!localStorage.getItem(SAVE_KEY); } catch (e) { return false; } },

        // ---------------- 🗺 新しいマップ ----------------
        newGame(seed) {
            seed = seed || Math.floor(Math.random() * 2 ** 31);
            const r = rng(seed), n1 = noiseMap(seed + 1, 9), n2 = noiseMap(seed + 7, 6), n3 = noiseMap(seed + 13, 5), n4 = noiseMap(seed + 21, 4);
            const ter = new Uint8Array(N * N), obj = new Uint8Array(N * N), amt = new Uint8Array(N * N);
            const c = N / 2;
            for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
                const i = idx(x, y), d = Math.hypot(x - c + 0.5, y - c + 0.5);
                const w = n1(x, y);
                if (w > 0.74 && d > 9) ter[i] = T_WATER; else if (w > 0.68 && d > 8) ter[i] = T_SAND; else ter[i] = n4(x, y) > 0.72 ? T_DIRT : T_GRASS;
                if (ter[i] === T_WATER || d < 5.5) continue;
                const f = n2(x, y), m = n3(x, y), q = r();
                if (f > 0.58 && q < 0.55 + (f - 0.58) * 2) { obj[i] = O_TREE; amt[i] = 1; }
                else if (m > 0.66 && q < 0.5) { obj[i] = q < 0.12 ? O_ORE : O_ROCK; amt[i] = 3; }
                else if (q < 0.035) { obj[i] = O_BUSH; amt[i] = 1; }
                else if (q < 0.05 && d > 7) { obj[i] = O_TREE; amt[i] = 1; }
            }
            // コアのまわりに、かならず少しずつある（はじめが楽になるように）
            const near = (o, n, d0, d1) => { let k = 0; for (let t = 0; t < 400 && k < n; t++) { const a = r() * Math.PI * 2, dd = d0 + r() * (d1 - d0), x = Math.round(c + Math.cos(a) * dd), y = Math.round(c + Math.sin(a) * dd), i = idx(x, y); if (inb(x, y) && ter[i] !== T_WATER && !obj[i]) { obj[i] = o; amt[i] = o === O_ROCK || o === O_ORE ? 3 : 1; k++; } } };
            near(O_TREE, 10, 6, 10); near(O_BUSH, 6, 6, 10); near(O_ROCK, 5, 7, 12); near(O_ORE, 2, 9, 14);
            const st = {
                v: 1, seed, ter, obj, amt, regrow: {}, day: 1, t: 0, res: { wood: 40, stone: 0, iron: 0, food: 30 }, coin: 80,
                core: { x: c - 1, y: c - 1, hp: 400, maxHp: 400, cd: 0 }, blds: [], nextId: 1, ppl: [], mons: [], shots: [], fx: [], hires: 0,
                research: { done: {}, cur: null, prog: 0 }, crafts: [], weapons: { sword: 0, bow: 0 },
                stats: { kills: 0, built: 0, gathered: 0, sold: 0, hired: 0, crafted: 0, bossKills: 0 }, over: false, spawnQ: []
            };
            this.st = st;
            this.addPerson(c - 2.5, c + 1.5); this.addPerson(c + 1.5, c + 1.5);
            this.cam = { x: c, y: c, z: 1.5 };
            this.afterLoad();
            this.save();
        },
        addPerson(x, y) {
            const st = this.st, used = new Set(st.ppl.map(p => p.name));
            const name = NAMES.find(n => !used.has(n)) || ('ひと' + (st.ppl.length + 1));
            const p = { id: st.nextId++, name, x, y, role: 'auto', hp: 60, maxHp: 60, hungry: 0, tired: false, bed: 0, carry: null, job: null, path: null, weapon: null, down: false, cd: 0, col: ['#ffd6a8', '#f2c08a', '#e6a874', '#ffe0c4'][st.ppl.length % 4] };
            if (st.research.done.armor) { p.maxHp = 96; p.hp = 96; }
            st.ppl.push(p); this.assignBeds();
            return p;
        },
        // ---------------- 💾 保存 ----------------
        save() {
            const st = this.st; if (!st || st.over) return;
            const o = Object.assign({}, st, { ter: Array.from(st.ter), obj: Array.from(st.obj), amt: Array.from(st.amt), ppl: st.ppl.map(p => Object.assign({}, p, { job: null, path: null })), shots: [], fx: [] });
            try { localStorage.setItem(SAVE_KEY, JSON.stringify(o)); } catch (e) {}
        },
        load() {
            let o = null; try { o = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch (e) { o = null; }
            if (!o || !o.ter || o.ter.length !== N * N) return false;
            o.ter = Uint8Array.from(o.ter); o.obj = Uint8Array.from(o.obj); o.amt = Uint8Array.from(o.amt);
            o.shots = []; o.fx = []; o.spawnQ = o.spawnQ || []; o.regrow = o.regrow || {};
            this.st = o; this.afterLoad();
            const c = o.core; this.cam = { x: c.x + 1, y: c.y + 1, z: 1.5 };
            return true;
        },
        afterLoad() { this.occDirty = true; this.flowDirty = true; this.mapDirty = true; this.rebuildOcc(); },

        // ---------------- 🧱 マスの中身 ----------------
        rebuildOcc() {
            const st = this.st, occ = this.occ = new Int32Array(N * N);
            for (const b of st.blds) { const D = B[b.type]; for (let dy = 0; dy < (D.h || 1); dy++) for (let dx = 0; dx < (D.w || 1); dx++) occ[idx(b.x + dx, b.y + dy)] = b.id; }
            const c = st.core; for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) occ[idx(c.x + dx, c.y + dy)] = -1;
            this.bmap = new Map(st.blds.map(b => [b.id, b]));
            this.occDirty = false; this.flowDirty = true;
        },
        bAt(x, y) { if (!inb(x, y)) return null; const id = this.occ[idx(x, y)]; return id > 0 ? this.bmap.get(id) : null; },
        isCore(x, y) { const c = this.st.core; return x >= c.x && x < c.x + 2 && y >= c.y && y < c.y + 2; },
        // 人が歩けるか
        walk(x, y) {
            if (!inb(x, y)) return false;
            const i = idx(x, y), st = this.st;
            if (st.ter[i] === T_WATER) return false;
            const o = st.obj[i]; if (o && o !== O_BUSH0) return false;
            const id = this.occ[i]; if (id === -1) return false;
            if (id > 0) { const b = this.bmap.get(id), D = B[b.type]; if (D.block && !D.door && b.done) return false; }
            return true;
        },
        // ---------------- 🚶 A*（人の道） ----------------
        //   goal(x, y): そこに着いたらよい。ゴールの近くを先にさがす（hx, hy）
        path(sx, sy, goal, hx, hy, maxN) {
            sx = Math.floor(sx); sy = Math.floor(sy);
            if (!inb(sx, sy)) return null;
            if (goal(sx, sy)) return [];
            const g = new Float32Array(N * N).fill(1e9), from = new Int32Array(N * N).fill(-1), h = new Heap();
            const s0 = idx(sx, sy); g[s0] = 0; h.push(Math.hypot(sx - hx, sy - hy), s0);
            let n = 0; maxN = maxN || 2600;
            while (h.size && n++ < maxN) {
                const [, i] = h.pop(), x = i % N, y = (i - x) / N;
                if (goal(x, y) && i !== s0) { const out = []; let k = i; while (k !== s0) { out.push([k % N, Math.floor(k / N)]); k = from[k]; } return out.reverse(); }
                for (const [dx, dy] of DIRS) {
                    const nx = x + dx, ny = y + dy; if (!inb(nx, ny)) continue;
                    if (!this.walk(nx, ny)) continue; // 着く場所も、歩けるところだけ
                    if (dx && dy && (!this.walk(x + dx, y) || !this.walk(x, y + dy))) continue;
                    const j = idx(nx, ny), ng = g[i] + (dx && dy ? 1.414 : 1);
                    if (ng < g[j]) { g[j] = ng; from[j] = i; h.push(ng + Math.hypot(nx - hx, ny - hy), j); }
                }
            }
            return null;
        },
        // ---------------- 👾 モンスターの道（コアまでのきょり。壁はこわして進むので、通れるけれど遠い） ----------------
        flow() {
            const st = this.st, d = this.fdist = new Float32Array(N * N).fill(1e9), h = new Heap(), c = st.core;
            for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) { const i = idx(c.x + dx, c.y + dy); d[i] = 0; h.push(0, i); }
            while (h.size) {
                const [k, i] = h.pop(); if (k > d[i]) continue;
                const x = i % N, y = (i - x) / N;
                for (const [dx, dy] of DIRS) {
                    const nx = x + dx, ny = y + dy; if (!inb(nx, ny)) continue;
                    const j = idx(nx, ny); if (st.ter[j] === T_WATER) continue;
                    const o = st.obj[j]; if (o && o !== O_BUSH0) continue;
                    if (dx && dy) { const a = idx(x + dx, y), b2 = idx(x, y + dy); if (this.hard(a) || this.hard(b2)) continue; }
                    let cost = dx && dy ? 1.414 : 1;
                    const id = this.occ[j]; if (id > 0) { const b = this.bmap.get(id); if (B[b.type].block && b.done) cost += 4 + b.hp / 25; }
                    if (d[i] + cost < d[j]) { d[j] = d[i] + cost; h.push(d[j], j); }
                }
            }
            this.flowDirty = false;
        },
        hard(i) { const st = this.st; if (st.ter[i] === T_WATER) return true; const o = st.obj[i]; if (o && o !== O_BUSH0) return true; const id = this.occ[i]; if (id > 0) { const b = this.bmap.get(id); return B[b.type].block && b.done; } return false; },

        // ---------------- 🔨 建てる ----------------
        canPlace(type, x, y) {
            const D = B[type], st = this.st;
            if (D.need && !st.research.done[D.need]) return '研究がいる';
            for (let dy = 0; dy < (D.h || 1); dy++) for (let dx = 0; dx < (D.w || 1); dx++) {
                const X = x + dx, Y = y + dy, i = idx(X, Y);
                if (!inb(X, Y) || st.ter[i] === T_WATER || st.obj[i] || this.occ[i]) return 'ここには置けない';
                if (st.mons.some(m => Math.floor(m.x) === X && Math.floor(m.y) === Y)) return 'モンスターがいる';
            }
            for (const k in D.cost) if ((st.res[k] || 0) < D.cost[k]) return `${RES[k].name}が足りない`;
            return '';
        },
        place(type, x, y) {
            const why = this.canPlace(type, x, y); if (why) return why;
            const D = B[type], st = this.st;
            for (const k in D.cost) st.res[k] -= D.cost[k];
            const b = { id: st.nextId++, type, x, y, hp: Math.round(D.hp * 0.3), maxHp: D.hp, prog: 0, done: false, cd: 0, grow: 0 };
            st.blds.push(b); this.rebuildOcc(); snd('click', { gap: 30 });
            return '';
        },
        remove(b) {
            const st = this.st, D = B[b.type], k = b.done ? 0.5 : 1;
            for (const r in D.cost) st.res[r] += Math.floor(D.cost[r] * k);
            st.blds = st.blds.filter(x => x !== b);
            st.ppl.forEach(p => { if (p.bed === b.id) p.bed = 0; if (p.job && p.job.b === b.id) p.job = null; });
            this.rebuildOcc(); this.assignBeds();
        },
        bedSlots() { const out = []; for (const b of this.st.blds) { const n = b.done ? (B[b.type].beds || 0) : 0; for (let i = 0; i < n; i++) out.push(b.id); } return out; },
        assignBeds() {
            const st = this.st, slots = this.bedSlots(), used = {};
            st.ppl.forEach(p => { if (p.bed && slots.includes(p.bed)) { used[p.bed] = (used[p.bed] || 0) + 1; if (used[p.bed] > slots.filter(s => s === p.bed).length) { used[p.bed]--; p.bed = 0; } } else p.bed = 0; });
            st.ppl.forEach(p => { if (p.bed) return; const id = slots.find(s => (used[s] || 0) < slots.filter(q => q === s).length); if (id) { p.bed = id; used[id] = (used[id] || 0) + 1; } });
        },
        hireCost() { return Math.round(40 * Math.pow(1.4, this.st.hires)); },
        hire() {
            const st = this.st, c = this.hireCost(); if (st.coin < c) { snd('error'); return false; }
            st.coin -= c; st.hires++; st.stats.hired++;
            const p = this.addPerson(st.core.x + 1 + (Math.random() - 0.5) * 2, st.core.y + 2.6);
            this.log(`👤 ${p.name} を雇った！（🛏寝床と 🍎食べものを用意しよう）`); snd('win', { gap: 0 });
            this.emitStat(); return true;
        },
        sell(k, n) {
            const st = this.st; n = Math.min(n, Math.floor(st.res[k] || 0)); if (n <= 0) return 0;
            st.res[k] -= n; const c = n * RES[k].price; st.coin += c; st.stats.sold += c; snd('click', { gap: 20 });
            return c;
        },
        startResearch(id) {
            const st = this.st, r = R.find(x => x.id === id); if (!r || st.research.done[id] || st.research.cur) return false;
            if (r.need && !st.research.done[r.need]) return false;
            for (const k in r.cost) if ((st.res[k] || 0) < r.cost[k]) { snd('error'); return false; }
            for (const k in r.cost) st.res[k] -= r.cost[k];
            st.research.cur = id; st.research.prog = 0; snd('click'); return true;
        },
        orderCraft(id) {
            const st = this.st, c = C.find(x => x.id === id); if (!c) return false;
            for (const k in c.cost) if ((st.res[k] || 0) < c.cost[k]) { snd('error'); return false; }
            for (const k in c.cost) st.res[k] -= c.cost[k];
            st.crafts.push({ id, prog: 0 }); snd('click'); return true;
        },

        // ---------------- ⏱ 進める ----------------
        isNight() { return this.st.t >= DAY; },
        update(dt) {
            const st = this.st; if (!st || st.over) return;
            if (this.occDirty) this.rebuildOcc();
            if (this.flowDirty || !this.fdist) { this._fT = (this._fT || 0) - dt; if (this._fT <= 0 || !this.fdist) { this.flow(); this._fT = 0.3; } }
            const before = st.t; st.t += dt;
            if (before < DAY && st.t >= DAY) this.dusk();
            if (st.t >= DAY + NIGHT) { st.t -= DAY + NIGHT; this.dawn(); }
            // モンスターが出てくる
            if (st.spawnQ.length && this.isNight()) { while (st.spawnQ.length && st.spawnQ[0].at <= st.t) this.spawn(st.spawnQ.shift()); }
            // 畑・しげみ
            const fm = st.research.done.farm2 ? 2 : 1;
            for (const b of st.blds) if (b.type === 'farm' && b.done && b.grow < 1) b.grow = Math.min(1, b.grow + dt / 70);
            this._fm = fm;
            for (const p of st.ppl) this.person(p, dt);
            for (const m of st.mons) this.monster(m, dt);
            st.mons = st.mons.filter(m => m.hp > 0 || (this.kill(m), false));
            this.defense(dt);
            for (const s of st.shots) { s.t += dt; }
            st.shots = st.shots.filter(s => s.t < s.dur);
            for (const f of st.fx) f.t += dt;
            st.fx = st.fx.filter(f => f.t < f.dur);
            if (st.core.hp <= 0) { this.gameOver(); return; }
            // 💎 昼のあいだ、コアは少しずつなおる
            if (!this.isNight() && st.core.hp < st.core.maxHp) st.core.hp = Math.min(st.core.maxHp, st.core.hp + dt * 1.5);
        },
        dusk() {
            const st = this.st;
            this.meal('夕方');
            // 夜のモンスター
            const day = st.day, list = [], budget = 2 + day * 2 + Math.floor(Math.pow(day, 1.45)), r = rng(st.seed + day * 977);
            let left = budget;
            if (day % 5 === 0) { list.push('boss'); left -= 12; }
            const kinds = Object.keys(MON).filter(k => !MON[k].boss && MON[k].from <= day);
            while (left > 0) { const k = kinds[Math.floor(r() * kinds.length)], c = k === 'golem' ? 4 : k === 'slime' ? 1 : 1.5; list.push(k); left -= c; }
            const sides = 1 + Math.min(3, Math.floor(day / 3));
            const sideList = [0, 1, 2, 3].sort(() => r() - 0.5).slice(0, sides);
            st.spawnQ = list.map((k, i) => ({ k, at: DAY + 2 + (i / list.length) * NIGHT * 0.6, side: sideList[i % sides], r: r() }));
            this.log(`🌙 ${day}日目の夜。👾 モンスターが ${list.length}体 来る！${day % 5 === 0 ? '（👑 まおうもいる！）' : ''}`);
            snd('count', { gap: 0 });
        },
        dawn() {
            const st = this.st;
            st.day++;
            // 残ったモンスターは朝日で消える
            st.mons.forEach(m => { st.fx.push({ k: 'puff', x: m.x, y: m.y, t: 0, dur: 0.6 }); }); st.mons = []; st.spawnQ = [];
            st.ppl.forEach(p => { p.sleeping = false; p.working = false; if (p.down) { p.down = false; p.hp = Math.round(p.maxHp * 0.4); } const b = p.bed && this.bmap.get(p.bed); p.tired = !(b && b.done) && p.role !== 'guard'; if (b && b.done) p.hp = p.maxHp; p.job = null; p.path = null; });
            this.meal('朝');
            // しげみがまた実る・木が少し生える
            for (const k of Object.keys(st.regrow)) { if (--st.regrow[k] <= 0) { const i = +k; if (st.obj[i] === O_BUSH0) { st.obj[i] = O_BUSH; this.tileDirty(i); } delete st.regrow[k]; } }
            const r = rng(st.seed + st.day * 131);
            for (let k = 0, t = 0; k < 4 && t < 200; t++) { const x = Math.floor(r() * N), y = Math.floor(r() * N), i = idx(x, y); if (st.ter[i] !== T_WATER && !st.obj[i] && !this.occ[i] && Math.hypot(x - N / 2, y - N / 2) > 8) { st.obj[i] = O_TREE; st.amt[i] = 1; this.tileDirty(i); k++; } }
            this.flowDirty = true;
            this.log(`☀ ${st.day}日目の朝。${st.day - 1}日目の夜を守りきった！`);
            snd('win', { gap: 0 });
            const b = this.best(); if (st.day - 1 > (b.days || 0)) try { localStorage.setItem(BEST_KEY, JSON.stringify({ days: st.day - 1, ppl: st.ppl.length, at: Date.now() })); } catch (e) {}
            try { if (window.Meta) Meta.emit(KIND, 'result', { night: true, days: st.day - 1, ppl: st.ppl.length }); } catch (e) {}
            this.emitStat();
            this.save();
        },
        meal(when) {
            const st = this.st; let fed = 0, hungry = [];
            for (const p of st.ppl) { if (st.res.food >= 1) { st.res.food -= 1; p.hungry = 0; fed++; } else { p.hungry++; hungry.push(p); } }
            const leave = hungry.filter(p => p.hungry >= 4);
            if (leave.length) { st.ppl = st.ppl.filter(p => !leave.includes(p)); this.log(`😢 おなかがすいて ${leave.map(p => p.name).join('・')} が出ていった…`); this.assignBeds(); }
            else if (hungry.length) this.log(`⚠ ${when}ごはんが足りない！ ${hungry.length}人がおなかをすかせている（🍎をとろう）`);
        },
        spawn(q) {
            const st = this.st, D = MON[q.k], mult = 1 + 0.12 * (st.day - 1);
            let x, y; const t = 1 + q.r * (N - 2);
            if (q.side === 0) { x = t; y = 0.5; } else if (q.side === 1) { x = N - 0.5; y = t; } else if (q.side === 2) { x = t; y = N - 0.5; } else { x = 0.5; y = t; }
            // 水の上なら、近くの陸に
            for (let k = 0; k < 30 && st.ter[idx(Math.floor(x), Math.floor(y))] === T_WATER; k++) { x = Math.min(N - 0.5, Math.max(0.5, x + (N / 2 - x) * 0.05)); y = Math.min(N - 0.5, Math.max(0.5, y + (N / 2 - y) * 0.05)); }
            st.mons.push({ id: st.nextId++, k: q.k, x, y, hp: Math.round(D.hp * mult), maxHp: Math.round(D.hp * mult), cd: 0, anim: Math.random() * 6 });
        },
        kill(m) {
            const st = this.st, D = MON[m.k]; st.stats.kills++; st.coin += D.coin; if (D.boss) { st.stats.bossKills++; this.log('👑 まおうをたおした！ 💰+' + D.coin); }
            st.fx.push({ k: 'puff', x: m.x, y: m.y, t: 0, dur: 0.5 }, { k: 'txt', x: m.x, y: m.y - 0.3, text: '💰+' + D.coin, t: 0, dur: 0.9 });
        },
        gameOver() {
            const st = this.st; if (st.over) return;
            st.over = true; snd('lose', { gap: 0 });
            const days = st.day - 1 + (this.isNight() ? 0 : 0), b = this.best();
            const nb = days > (b.days || 0);
            if (nb) try { localStorage.setItem(BEST_KEY, JSON.stringify({ days, ppl: st.ppl.length, at: Date.now() })); } catch (e) {}
            try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
            try { if (window.Meta) Meta.emit(KIND, 'result', { over: true, days, ppl: st.ppl.length, kills: st.stats.kills }); } catch (e) {}
            this.dialog('💥 コアがこわされた…', `${st.day}日目の${this.isNight() ? '夜' : '昼'}に、コアがこわされた。\n守りきった夜: ${days}回${nb ? '（🏆 自己ベスト！）' : `（🏆 ベスト ${b.days || 0}回）`}\n👥 ${st.ppl.length}人・👾 たおした ${st.stats.kills}体`, [['🆕 はじめから', () => { this.newGame(); this.renderAll(); }], ['🏠 ホームへ', () => this.close()]]);
        },
        emitStat() { try { const st = this.st; if (window.Meta) Meta.emit(KIND, 'stat', { ppl: st.ppl.length, built: st.stats.built, kills: st.stats.kills, research: Object.keys(st.research.done).length, crafted: st.stats.crafted, sold: st.stats.sold, boss: st.stats.bossKills }); } catch (e) {} },

        // ---------------- 👤 人 ----------------
        drop(p) { // 近くの倉庫かコア
            const st = this.st; let best = { x: st.core.x + 1, y: st.core.y + 1, d: Math.hypot(p.x - st.core.x - 1, p.y - st.core.y - 1), core: true };
            for (const b of st.blds) if (b.type === 'store' && b.done) { const d = Math.hypot(p.x - b.x - 0.5, p.y - b.y - 0.5); if (d < best.d) best = { x: b.x + 0.5, y: b.y + 0.5, d, b }; }
            return best;
        },
        speedOf(p) { return 3 * (p.hungry >= 2 ? 0.6 : 1) * (p.tired ? 0.85 : 1); },
        workMul(p) { return (p.hungry >= 2 ? 0.6 : 1) * (p.tired ? 0.75 : 1); },
        reserved(key, p) { return this.st.ppl.some(q => q !== p && q.job && q.job.key === key); },
        // 仕事をさがす
        findJob(p) {
            const st = this.st, night = this.isNight();
            if (night && p.role === 'guard') return this.guardJob(p);
            if (night) { const b = p.bed && this.bmap.get(p.bed); if (b && b.done) return { k: 'sleep', b: b.id, x: b.x + (B[b.type].w || 1) / 2, y: b.y + (B[b.type].h || 1) / 2 }; return { k: 'huddle' }; }
            if (p.carry) return { k: 'drop' };
            const order = { auto: ['build', 'farm', 'need', 'mine'], gather: ['farm', 'gather'], mine: ['mine'], build: ['build', 'repair', 'need'], craft: ['craft', 'need'], research: ['research', 'need'], guard: ['repair', 'build', 'need'] }[p.role] || ['need'];
            for (const k of order) { const j = this.jobOf(k, p); if (j) return j; }
            if (p.role !== 'auto') for (const k of ['need', 'mine']) { const j = this.jobOf(k, p); if (j) return j; }
            return null;
        },
        jobOf(k, p) {
            const st = this.st;
            if (k === 'build' || k === 'repair') {
                let best = null;
                for (const b of st.blds) {
                    if (k === 'build' ? b.done : (!b.done || b.hp >= b.maxHp * 0.95)) continue;
                    const key = 'b' + b.id; if (st.ppl.filter(q => q !== p && q.job && q.job.key === key).length >= 2) continue;
                    if (this.isNight() && k === 'build') continue;
                    const d = Math.hypot(b.x - p.x, b.y - p.y); if (!best || d < best.d) best = { b, d, key };
                }
                return best ? { k: k, b: best.b.id, key: best.key } : null;
            }
            if (k === 'farm') {
                let best = null; for (const b of st.blds) { if (b.type !== 'farm' || !b.done || b.grow < 1) continue; const key = 'f' + b.id; if (this.reserved(key, p)) continue; const d = Math.hypot(b.x - p.x, b.y - p.y); if (!best || d < best.d) best = { b, d, key }; }
                return best ? { k: 'farm', b: best.b.id, key: best.key } : null;
            }
            if (k === 'craft') { const sh = st.blds.find(b => b.type === 'shop' && b.done); if (!sh || !st.crafts.length) return null; return { k: 'craft', b: sh.id, key: 'c' + p.id }; }
            if (k === 'research') { const lb = st.blds.find(b => b.type === 'lab' && b.done); if (!lb || !st.research.cur) return null; return { k: 'research', b: lb.id, key: 'r' + p.id }; }
            // 採取・採掘: 足りないものを先に
            let want;
            if (k === 'mine') want = st.res.iron * 3 < st.res.stone ? [O_ORE, O_ROCK] : [O_ROCK, O_ORE];
            else if (k === 'gather') want = st.res.food < st.ppl.length * 3 + 6 ? [O_BUSH, O_TREE] : [O_TREE, O_BUSH];
            else { // need（おまかせ）
                const foodLow = st.res.food < st.ppl.length * 3 + 6, woodLow = st.res.wood < 25;
                want = foodLow ? [O_BUSH, O_TREE] : woodLow ? [O_TREE, O_BUSH] : (p.id % 2 ? [O_TREE, O_BUSH] : [O_ROCK, O_TREE, O_ORE]);
            }
            for (const o of want) { const j = this.nearestNode(p, o); if (j) return j; }
            return null;
        },
        nearestNode(p, o) {
            const st = this.st, px = Math.floor(p.x), py = Math.floor(p.y); let best = null;
            for (let r = 1; r < N && !best; r++) {
                for (let y = py - r; y <= py + r; y++) for (let x = px - r; x <= px + r; x++) {
                    if (Math.max(Math.abs(x - px), Math.abs(y - py)) !== r || !inb(x, y)) continue;
                    const i = idx(x, y); if (st.obj[i] !== o) continue;
                    const key = 'n' + i; if (this.reserved(key, p) || (this.bad && this.bad[key] > Date.now())) continue;
                    const d = Math.hypot(x - p.x, y - p.y); if (!best || d < best.d) best = { i, x, y, d, key };
                }
                if (r > 30) break;
            }
            return best ? { k: 'node', i: best.i, key: best.key } : null;
        },
        guardJob(p) {
            const st = this.st, c = st.core; let best = null;
            for (const m of st.mons) { const d = Math.hypot(m.x - p.x, m.y - p.y), dc = Math.hypot(m.x - c.x - 1, m.y - c.y - 1); if (dc > 16) continue; if (!best || d < best.d) best = { m, d }; }
            if (best) return { k: 'fight', m: best.m.id };
            return { k: 'patrol' };
        },
        // 目的の場所へ歩く道を作る（着いたら true）
        goTo(p, goal, hx, hy) {
            if (p.path && p.path.length) return false;
            if (goal(Math.floor(p.x), Math.floor(p.y))) return true;
            const pa = this.path(p.x, p.y, goal, hx, hy);
            if (!pa) { if (p.job && p.job.key) { this.bad = this.bad || {}; this.bad[p.job.key] = Date.now() + 8000; } p.job = null; return false; }
            p.path = pa; return pa.length === 0;
        },
        adj(bx, by, w, h) { return (x, y) => x >= bx - 1 && x <= bx + w && y >= by - 1 && y <= by + h && !(x >= bx && x < bx + w && y >= by && y < by + h); },
        person(p, dt) {
            const st = this.st;
            if (p.down) return;
            p.cd = Math.max(0, p.cd - dt);
            // 歩く
            if (p.path && p.path.length) {
                const [tx, ty] = p.path[0], gx = tx + 0.5, gy = ty + 0.5, dx = gx - p.x, dy = gy - p.y, d = Math.hypot(dx, dy), sp = this.speedOf(p) * dt;
                if (!this.walk(tx, ty) && !(p.path.length === 1)) { p.path = null; return; }
                if (d <= sp) { p.x = gx; p.y = gy; p.path.shift(); } else { p.x += dx / d * sp; p.y += dy / d * sp; }
                p.face = dx < 0 ? -1 : 1; p.walkT = (p.walkT || 0) + dt;
                return;
            }
            if (!p.job) { p.think = (p.think || 0) - dt; if (p.think > 0) return; p.think = 0.4 + Math.random() * 0.3; p.job = this.findJob(p); p.workT = 0; p.working = false; p.sleeping = false; if (!p.job) return; }
            const j = p.job;
            if (j.k === 'drop') {
                const d = this.drop(p), g = d.core ? this.adj(st.core.x, st.core.y, 2, 2) : this.adj(d.b.x, d.b.y, 1, 1);
                const here = d.core ? g(Math.floor(p.x), Math.floor(p.y)) : (Math.floor(p.x) === d.b.x && Math.floor(p.y) === d.b.y) || g(Math.floor(p.x), Math.floor(p.y));
                if (!here) { if (!this.goTo(p, d.core ? g : (x, y) => (x === d.b.x && y === d.b.y) || g(x, y), d.x, d.y)) return; }
                if (p.carry) { st.res[p.carry.r] += p.carry.n; st.stats.gathered += p.carry.n; st.fx.push({ k: 'txt', x: p.x, y: p.y - 0.6, text: `${RES[p.carry.r].ic}+${p.carry.n}`, t: 0, dur: 0.9 }); p.carry = null; }
                p.job = null; return;
            }
            if (j.k === 'node') {
                const i = j.i, x = i % N, y = (i - x) / N, o = st.obj[i];
                if (!NODE[o]) { p.job = null; return; }
                if (!this.adj(x, y, 1, 1)(Math.floor(p.x), Math.floor(p.y))) { if (!this.goTo(p, this.adj(x, y, 1, 1), x, y)) return; }
                const D = NODE[o]; p.workT += dt * this.workMul(p) * (st.research.done.tools ? 1.5 : 1); p.face = x + 0.5 < p.x ? -1 : 1; p.working = true;
                if (p.workT >= D.time) {
                    p.carry = { r: D.res, n: D.n }; p.working = false;
                    if (o === O_BUSH) { st.obj[i] = O_BUSH0; st.regrow[i] = 2; }
                    else if (--st.amt[i] <= 0) { st.obj[i] = O_NONE; this.flowDirty = true; }
                    this.tileDirty(i); p.job = { k: 'drop' };
                }
                return;
            }
            if (j.k === 'farm') {
                const b = this.bmap.get(j.b); if (!b || b.grow < 1) { p.job = null; return; }
                if (!(Math.floor(p.x) === b.x && Math.floor(p.y) === b.y) && !this.adj(b.x, b.y, 1, 1)(Math.floor(p.x), Math.floor(p.y))) { if (!this.goTo(p, (x, y) => (x === b.x && y === b.y) || this.adj(b.x, b.y, 1, 1)(x, y), b.x, b.y)) return; }
                p.workT += dt * this.workMul(p); p.working = true;
                if (p.workT >= 2) { b.grow = 0; p.carry = { r: 'food', n: 4 * (this._fm || 1) }; p.working = false; p.job = { k: 'drop' }; }
                return;
            }
            if (j.k === 'build' || j.k === 'repair') {
                const b = this.bmap.get(j.b); if (!b || (j.k === 'build' && b.done) || (j.k === 'repair' && b.hp >= b.maxHp)) { p.job = null; p.working = false; return; }
                const D = B[b.type], w = D.w || 1, h = D.h || 1, g = this.adj(b.x, b.y, w, h);
                const onIt = Math.floor(p.x) >= b.x && Math.floor(p.x) < b.x + w && Math.floor(p.y) >= b.y && Math.floor(p.y) < b.y + h && !D.block;
                if (!g(Math.floor(p.x), Math.floor(p.y)) && !onIt) { if (!this.goTo(p, g, b.x, b.y)) return; }
                p.working = true; p.face = b.x + w / 2 < p.x ? -1 : 1;
                if (j.k === 'build') {
                    b.prog += dt * this.workMul(p); b.hp = Math.min(b.maxHp, Math.round(D.hp * (0.3 + 0.7 * b.prog / D.work)));
                    if (b.prog >= D.work) { b.done = true; b.hp = b.maxHp; st.stats.built++; p.job = null; p.working = false; this.rebuildOcc(); this.assignBeds(); snd('click', { gap: 40 }); this.emitStat(); }
                } else { b.hp = Math.min(b.maxHp, b.hp + dt * 12 * this.workMul(p)); if (b.hp >= b.maxHp) { p.job = null; p.working = false; } }
                return;
            }
            if (j.k === 'craft' || j.k === 'research') {
                const b = this.bmap.get(j.b); if (!b || !b.done) { p.job = null; return; }
                const g = this.adj(b.x, b.y, 2, 2);
                if (!g(Math.floor(p.x), Math.floor(p.y))) { if (!this.goTo(p, g, b.x + 1, b.y + 1)) return; }
                p.working = true;
                if (j.k === 'craft') {
                    const c = st.crafts[0]; if (!c) { p.job = null; p.working = false; return; }
                    c.prog += dt * this.workMul(p); const D = C.find(x => x.id === c.id);
                    if (c.prog >= D.work) { st.crafts.shift(); st.weapons[c.id]++; st.stats.crafted++; this.log(`${D.ic} ${D.name}ができた（防衛の人が持つ）`); this.equip(); this.emitStat(); p.job = null; p.working = false; }
                } else {
                    const r = R.find(x => x.id === st.research.cur); if (!r) { p.job = null; p.working = false; return; }
                    st.research.prog += dt * this.workMul(p);
                    if (st.research.prog >= r.pts) {
                        st.research.done[r.id] = true; st.research.cur = null; st.research.prog = 0; this.log(`🧪 研究「${r.name}」ができた！ ${r.desc}`); snd('achieve', { gap: 0 });
                        if (r.id === 'armor') st.ppl.forEach(q => { q.maxHp = 96; q.hp = Math.max(q.hp, 60); });
                        if (r.id === 'core') { st.core.maxHp += 300; st.core.hp += 300; }
                        this.emitStat(); p.job = null; p.working = false;
                    }
                }
                return;
            }
            if (j.k === 'sleep') {
                const b = this.bmap.get(j.b); if (!b) { p.job = null; return; }
                const w = B[b.type].w || 1, h = B[b.type].h || 1, on = (x, y) => x >= b.x && x < b.x + w && y >= b.y && y < b.y + h;
                if (!on(Math.floor(p.x), Math.floor(p.y))) { if (!this.goTo(p, on, b.x, b.y)) return; }
                p.sleeping = true; if (!this.isNight()) { p.sleeping = false; p.job = null; }
                return;
            }
            if (j.k === 'huddle') { // 寝床がない: コアのそばで休む
                const g = this.adj(st.core.x - 1, st.core.y - 1, 4, 4);
                if (!g(Math.floor(p.x), Math.floor(p.y)) && !this.adj(st.core.x, st.core.y, 2, 2)(Math.floor(p.x), Math.floor(p.y))) { if (!this.goTo(p, (x, y) => g(x, y) || this.adj(st.core.x, st.core.y, 2, 2)(x, y), st.core.x + 1, st.core.y + 1)) return; }
                p.sleeping = true; if (!this.isNight()) { p.sleeping = false; p.job = null; }
                return;
            }
            if (j.k === 'fight' || j.k === 'patrol') {
                if (!this.isNight()) { p.job = null; return; }
                const m = j.m && st.mons.find(q => q.id === j.m);
                if (!m || m.hp <= 0) {
                    const nj = this.guardJob(p); p.job = nj;
                    if (nj.k === 'patrol') { const c = st.core, ring = (x, y) => Math.max(Math.abs(x + 0.5 - c.x - 1), Math.abs(y + 0.5 - c.y - 1)) <= 3.5 && !this.isCore(x, y); if (!ring(Math.floor(p.x), Math.floor(p.y)) && (!p.path || !p.path.length)) p.path = this.path(p.x, p.y, ring, c.x + 1, c.y + 1, 1500) || null; } // 見回り: コアのまわりへ
                    return;
                }
                const reach = p.weapon === 'bow' ? 4 : 0.9, d = Math.hypot(m.x - p.x, m.y - p.y);
                if (d > reach) {
                    p.re = (p.re || 0) - dt;
                    if (!p.path || !p.path.length || p.re <= 0) { p.re = 0.6; const tx = Math.floor(m.x), ty = Math.floor(m.y); const pa = this.path(p.x, p.y, (x, y) => Math.hypot(x + 0.5 - m.x, y + 0.5 - m.y) <= Math.max(1, reach), tx, ty, 900); p.path = pa; if (!pa) p.job = null; }
                    return;
                }
                p.path = null; p.face = m.x < p.x ? -1 : 1;
                if (p.cd <= 0) {
                    const dmg = p.weapon === 'sword' ? 11 : p.weapon === 'bow' ? 7 : 4; p.cd = p.weapon === 'bow' ? 1 : 0.8; m.hp -= dmg; p.hit = 0.15;
                    if (p.weapon === 'bow') st.shots.push({ x0: p.x, y0: p.y, x1: m.x, y1: m.y, t: 0, dur: 0.18, col: '#ffe08a' });
                }
                return;
            }
            p.job = null;
        },
        equip() { // 武器を防衛の人から順に
            const st = this.st, order = st.ppl.filter(p => !p.weapon).sort((a, b) => (b.role === 'guard') - (a.role === 'guard'));
            for (const p of order) { if (p.role !== 'guard') continue; if (st.weapons.bow > 0 && (st.weapons.sword <= 0 || p.id % 2)) { st.weapons.bow--; p.weapon = 'bow'; } else if (st.weapons.sword > 0) { st.weapons.sword--; p.weapon = 'sword'; } }
        },

        // ---------------- 👾 モンスター ----------------
        monster(m, dt) {
            const st = this.st, D = MON[m.k], c = st.core;
            m.cd = Math.max(0, m.cd - dt); m.anim += dt * 4; m.hitT = Math.max(0, (m.hitT || 0) - dt);
            const cx = c.x + 1, cy = c.y + 1, dc = Math.hypot(m.x - cx, m.y - cy);
            // 近くの人をなぐる
            const near = st.ppl.find(p => !p.down && !p.sleepSafe && Math.hypot(p.x - m.x, p.y - m.y) < 0.7);
            if (near && m.cd <= 0) { near.hp -= D.dmg; m.cd = 1; near.hurt = 0.2; if (near.hp <= 0) { near.down = true; near.job = null; near.path = null; this.log(`💫 ${near.name} がたおれた（朝になると起きる）`); } return; }
            if (dc < 1.6) { if (m.cd <= 0) { c.hp -= D.dmg; m.cd = 1; this.coreHit = 0.25; } return; }
            let tx, ty;
            if (D.fly || !this.fdist) { tx = cx; ty = cy; }
            else {
                const x = Math.floor(m.x), y = Math.floor(m.y), here = inb(x, y) ? this.fdist[idx(x, y)] : 1e9;
                let bi = -1, bd = here;
                for (const [dx, dy] of DIRS) { const nx = x + dx, ny = y + dy; if (!inb(nx, ny)) continue; const v = this.fdist[idx(nx, ny)]; if (v < bd) { bd = v; bi = idx(nx, ny); } }
                if (bi < 0) { tx = cx; ty = cy; }
                else {
                    const bx = bi % N, by = (bi - bx) / N, b = this.bAt(bx, by);
                    if (b && B[b.type].block && b.done) { // 壁をこわす
                        if (m.cd <= 0) { b.hp -= D.dmg * (D.breaker || 1); m.cd = 1; b.hitT = 0.2; if (b.hp <= 0) this.destroy(b); }
                        return;
                    }
                    tx = bx + 0.5; ty = by + 0.5;
                }
            }
            const dx = tx - m.x, dy = ty - m.y, d = Math.hypot(dx, dy) || 1, sp = D.spd * dt;
            m.x += dx / d * Math.min(sp, d); m.y += dy / d * Math.min(sp, d); m.face = dx < 0 ? -1 : 1;
            // 罠
            const b = this.bAt(Math.floor(m.x), Math.floor(m.y));
            if (b && b.type === 'trap' && b.done && !D.fly && (b.cd || 0) <= 0) { m.hp -= 20 * (st.research.done.trap2 ? 2 : 1); m.hitT = 0.2; b.cd = 0.8; b.hp -= 6; st.fx.push({ k: 'spark', x: m.x, y: m.y, t: 0, dur: 0.3 }); if (b.hp <= 0) this.destroy(b); }
        },
        destroy(b) {
            const st = this.st; st.blds = st.blds.filter(x => x !== b);
            st.fx.push({ k: 'puff', x: b.x + 0.5, y: b.y + 0.5, t: 0, dur: 0.6 });
            st.ppl.forEach(p => { if (p.bed === b.id) p.bed = 0; });
            this.rebuildOcc(); this.assignBeds();
            this.log(`💥 ${B[b.type].name}がこわされた！`);
        },
        defense(dt) {
            const st = this.st;
            for (const b of st.blds) {
                if (b.cd > 0) b.cd -= dt;
                b.hitT = Math.max(0, (b.hitT || 0) - dt);
                const D = B[b.type]; if (!D.range || !b.done || b.cd > 0) continue;
                const cx = b.x + 0.5, cy = b.y + 0.5; let best = null;
                for (const m of st.mons) { const d = Math.hypot(m.x - cx, m.y - cy); if (d <= D.range && (!best || d < best.d)) best = { m, d }; }
                if (!best) continue;
                b.cd = D.cd; const m = best.m;
                if (D.splash) { for (const q of st.mons) if (Math.hypot(q.x - m.x, q.y - m.y) <= D.splash) { q.hp -= D.dmg; q.hitT = 0.2; } st.fx.push({ k: 'boom', x: m.x, y: m.y, t: 0, dur: 0.4 }); }
                else { m.hp -= D.dmg; m.hitT = 0.2; }
                st.shots.push({ x0: cx, y0: cy - 0.3, x1: m.x, y1: m.y, t: 0, dur: D.splash ? 0.3 : 0.15, col: D.splash ? '#ffb347' : '#fff3c4' });
            }
            // コアも撃つ（はじめから少し・研究「コアの守り」で強く）
            const c = st.core, strong = !!st.research.done.core; c.cd = Math.max(0, (c.cd || 0) - dt);
            if (c.cd <= 0) { let best = null; for (const m of st.mons) { const d = Math.hypot(m.x - c.x - 1, m.y - c.y - 1); if (d <= 4.5 && (!best || d < best.d)) best = { m, d }; } if (best) { best.m.hp -= strong ? 12 : 5; best.m.hitT = 0.2; c.cd = strong ? 0.7 : 1.2; st.shots.push({ x0: c.x + 1, y0: c.y + 1, x1: best.m.x, y1: best.m.y, t: 0, dur: 0.15, col: '#9fe8ff' }); } }
            // 家の中でねている人は安全
            st.ppl.forEach(p => { const b = p.sleeping && p.bed && this.bmap.get(p.bed); p.sleepSafe = !!(b && B[b.type].block && b.done && this.isNight()); });
        },

        // ---------------- 🎨 描く ----------------
        tileDirty(i) { (this.dirtyTiles = this.dirtyTiles || []).push(i); },
        drawTile(x0, i) {
            const st = this.st, x = i % N, y = (i - x) / N, px = x * TS, py = y * TS, t = st.ter[i], h = ((x * 73856093) ^ (y * 19349663)) >>> 0;
            const v = (h % 13) / 13;
            x0.fillStyle = t === T_WATER ? '#2f7fd0' : t === T_SAND ? `hsl(45, 55%, ${68 + v * 4}%)` : t === T_DIRT ? `hsl(30, 35%, ${42 + v * 5}%)` : `hsl(${100 + v * 12}, 45%, ${40 + v * 5}%)`;
            x0.fillRect(px, py, TS, TS);
            if (t === T_WATER) { x0.strokeStyle = 'rgba(255,255,255,0.35)'; x0.lineWidth = 1.2; x0.beginPath(); x0.moveTo(px + 4, py + 9 + v * 6); x0.quadraticCurveTo(px + 12, py + 5 + v * 6, px + 20, py + 9 + v * 6); x0.stroke(); }
            else if (t === T_GRASS && h % 5 === 0) { x0.strokeStyle = 'rgba(30,80,20,0.5)'; x0.lineWidth = 1; x0.beginPath(); x0.moveTo(px + 6 + v * 10, py + 18); x0.lineTo(px + 7 + v * 10, py + 13); x0.moveTo(px + 9 + v * 10, py + 18); x0.lineTo(px + 11 + v * 10, py + 14); x0.stroke(); }
            const o = st.obj[i];
            if (o === O_TREE) {
                x0.fillStyle = '#6b4423'; x0.fillRect(px + 10, py + 13, 4, 9);
                x0.fillStyle = '#1f6b2e'; x0.beginPath(); x0.arc(px + 12, py + 10, 9, 0, Math.PI * 2); x0.fill();
                x0.fillStyle = '#2f8f3e'; x0.beginPath(); x0.arc(px + 10, py + 8, 5.5, 0, Math.PI * 2); x0.fill();
                x0.strokeStyle = '#123d1b'; x0.lineWidth = 1.2; x0.beginPath(); x0.arc(px + 12, py + 10, 9, 0, Math.PI * 2); x0.stroke();
            } else if (o === O_BUSH || o === O_BUSH0) {
                x0.fillStyle = '#2e7d32'; x0.beginPath(); x0.arc(px + 8, py + 14, 6, 0, Math.PI * 2); x0.arc(px + 16, py + 14, 6, 0, Math.PI * 2); x0.arc(px + 12, py + 9, 6, 0, Math.PI * 2); x0.fill();
                if (o === O_BUSH) { x0.fillStyle = '#ff3b4f'; [[8, 12], [15, 15], [12, 8], [17, 10], [9, 17]].forEach(([a, b]) => { x0.beginPath(); x0.arc(px + a, py + b, 1.9, 0, Math.PI * 2); x0.fill(); }); }
            } else if (o === O_ROCK || o === O_ORE) {
                x0.fillStyle = '#8d95a3'; x0.beginPath(); x0.moveTo(px + 3, py + 20); x0.lineTo(px + 6, py + 8); x0.lineTo(px + 13, py + 4); x0.lineTo(px + 20, py + 9); x0.lineTo(px + 21, py + 20); x0.closePath(); x0.fill();
                x0.strokeStyle = '#5b6372'; x0.lineWidth = 1.2; x0.stroke();
                x0.fillStyle = 'rgba(255,255,255,0.25)'; x0.beginPath(); x0.moveTo(px + 7, py + 9); x0.lineTo(px + 13, py + 5); x0.lineTo(px + 12, py + 11); x0.closePath(); x0.fill();
                if (o === O_ORE) { x0.fillStyle = '#e8a25a'; [[9, 14], [15, 12], [13, 17], [17, 16]].forEach(([a, b]) => x0.fillRect(px + a - 1.5, py + b - 1.5, 3, 3)); }
            }
        },
        renderMap() {
            const st = this.st;
            if (!this.mapCv) { this.mapCv = document.createElement('canvas'); this.mapCv.width = N * TS; this.mapCv.height = N * TS; }
            const x0 = this.mapCv.getContext('2d');
            if (this.mapDirty) { for (let i = 0; i < N * N; i++) this.drawTile(x0, i); this.mapDirty = false; this.dirtyTiles = []; }
            else if (this.dirtyTiles && this.dirtyTiles.length) { this.dirtyTiles.forEach(i => this.drawTile(x0, i)); this.dirtyTiles = []; }
        },
        layout() {
            const c = this.el.cv, r = c.parentElement.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
            const w = Math.max(200, Math.floor(r.width)), h = Math.max(200, Math.floor(r.height));
            c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); c.style.width = w + 'px'; c.style.height = h + 'px';
            this.W = w; this.H = h; this.dpr = dpr;
        },
        toScreen(x, y) { const z = this.cam.z * TS; return [(x - this.cam.x) * z + this.W / 2, (y - this.cam.y) * z + this.H / 2]; },
        toWorld(sx, sy) { const z = this.cam.z * TS; return [(sx - this.W / 2) / z + this.cam.x, (sy - this.H / 2) / z + this.cam.y]; },
        draw() {
            const st = this.st, c = this.el.cv, x = c.getContext('2d'); if (!st) return;
            this.renderMap();
            const z = this.cam.z, S = TS * z, now = performance.now() / 1000;
            x.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
            x.fillStyle = '#123'; x.fillRect(0, 0, this.W, this.H);
            const [ox, oy] = this.toScreen(0, 0);
            x.imageSmoothingEnabled = z < 1.2;
            x.drawImage(this.mapCv, ox, oy, N * S, N * S);
            x.imageSmoothingEnabled = true;
            const W2 = this.W, H2 = this.H, vis = (wx, wy, r) => { const [sx, sy] = this.toScreen(wx, wy); return sx > -r * S && sy > -r * S && sx < W2 + r * S && sy < H2 + r * S; };
            // コア
            { const cc = st.core, [sx, sy] = this.toScreen(cc.x, cc.y), pul = 0.5 + 0.5 * Math.sin(now * 3);
                x.fillStyle = '#3b3f5c'; x.fillRect(sx + S * 0.1, sy + S * 0.1, S * 1.8, S * 1.8);
                const g = x.createRadialGradient(sx + S, sy + S, S * 0.1, sx + S, sy + S, S * 0.9); g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, '#7fe3ff'); g.addColorStop(1, 'rgba(60,140,255,0.2)');
                x.fillStyle = g; x.beginPath(); x.moveTo(sx + S, sy + S * 0.15); x.lineTo(sx + S * 1.7, sy + S); x.lineTo(sx + S, sy + S * 1.85); x.lineTo(sx + S * 0.3, sy + S); x.closePath(); x.fill();
                x.strokeStyle = `rgba(160,240,255,${0.5 + pul * 0.5})`; x.lineWidth = 2; x.stroke();
                if (this.coreHit > 0) { x.fillStyle = 'rgba(255,60,60,0.45)'; x.fillRect(sx, sy, S * 2, S * 2); }
                this.bar(x, sx + S * 0.1, sy - S * 0.22, S * 1.8, cc.hp / cc.maxHp, '#7fe3ff'); }
            // 建物
            for (const b of st.blds) { if (!vis(b.x, b.y, 3)) continue; this.drawB(x, b, S, now); }
            // 人
            for (const p of st.ppl) { if (!vis(p.x, p.y, 2)) continue; this.drawP(x, p, S, now); }
            // モンスター
            for (const m of st.mons) { if (!vis(m.x, m.y, 2)) continue; this.drawM(x, m, S, now); }
            // 弾・つぶ
            for (const s of st.shots) { const k = s.t / s.dur, [ax, ay] = this.toScreen(s.x0, s.y0), [bx, by] = this.toScreen(s.x1, s.y1); x.strokeStyle = s.col; x.lineWidth = Math.max(1.5, S * 0.07); x.globalAlpha = 1 - k * 0.5; x.beginPath(); const hx = ax + (bx - ax) * k, hy = ay + (by - ay) * k; x.moveTo(ax + (bx - ax) * Math.max(0, k - 0.35), ay + (by - ay) * Math.max(0, k - 0.35)); x.lineTo(hx, hy); x.stroke(); x.globalAlpha = 1; }
            for (const f of st.fx) {
                const k = f.t / f.dur, [sx, sy] = this.toScreen(f.x, f.y);
                if (f.k === 'txt') { x.globalAlpha = 1 - k; x.font = `bold ${Math.max(11, S * 0.42)}px sans-serif`; x.textAlign = 'center'; x.lineWidth = 3; x.strokeStyle = 'rgba(0,0,0,0.6)'; x.strokeText(f.text, sx, sy - k * S * 0.6); x.fillStyle = '#fff3b0'; x.fillText(f.text, sx, sy - k * S * 0.6); x.globalAlpha = 1; }
                else if (f.k === 'puff') { x.globalAlpha = 1 - k; x.fillStyle = '#e8e2f0'; for (let i = 0; i < 5; i++) { const a = i * 1.26; x.beginPath(); x.arc(sx + Math.cos(a) * S * 0.4 * k, sy + Math.sin(a) * S * 0.4 * k, S * 0.16 * (1 - k * 0.5), 0, Math.PI * 2); x.fill(); } x.globalAlpha = 1; }
                else if (f.k === 'boom') { x.globalAlpha = 1 - k; x.fillStyle = '#ffb347'; x.beginPath(); x.arc(sx, sy, S * 1.4 * (0.3 + k), 0, Math.PI * 2); x.fill(); x.globalAlpha = 1; }
                else if (f.k === 'spark') { x.strokeStyle = `rgba(255,240,180,${1 - k})`; x.lineWidth = 2; for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.4; x.beginPath(); x.moveTo(sx, sy); x.lineTo(sx + Math.cos(a) * S * 0.5 * (0.4 + k), sy + Math.sin(a) * S * 0.5 * (0.4 + k)); x.stroke(); } }
            }
            // 置く場所の見本
            if (this.tool && this.hover && this.tool !== 'del') {
                const D = B[this.tool], [hx, hy] = this.hover, ok = !this.canPlace(this.tool, hx, hy), [sx, sy] = this.toScreen(hx, hy);
                x.fillStyle = ok ? 'rgba(120,255,140,0.35)' : 'rgba(255,80,80,0.35)'; x.fillRect(sx, sy, S * (D.w || 1), S * (D.h || 1));
                x.strokeStyle = ok ? '#7bed9f' : '#ff6b81'; x.lineWidth = 2; x.strokeRect(sx, sy, S * (D.w || 1), S * (D.h || 1));
                if (D.range) { x.strokeStyle = 'rgba(255,255,255,0.4)'; x.setLineDash([5, 4]); x.beginPath(); x.arc(sx + S / 2, sy + S / 2, D.range * S, 0, Math.PI * 2); x.stroke(); x.setLineDash([]); }
            }
            if (this.sel && this.sel.b) { const b = this.bmap.get(this.sel.b); if (b) { const D = B[b.type], [sx, sy] = this.toScreen(b.x, b.y); x.strokeStyle = '#ffd700'; x.lineWidth = 2; x.strokeRect(sx - 1, sy - 1, S * (D.w || 1) + 2, S * (D.h || 1) + 2); if (D.range) { x.strokeStyle = 'rgba(255,215,0,0.5)'; x.setLineDash([5, 4]); x.beginPath(); x.arc(sx + S / 2, sy + S / 2, D.range * S, 0, Math.PI * 2); x.stroke(); x.setLineDash([]); } } }
            // 夜（明かりのまわりだけ明るい）
            this.drawNight(x, S);
        },
        bar(x, sx, sy, w, f, col) { x.fillStyle = 'rgba(0,0,0,0.6)'; x.fillRect(sx, sy, w, Math.max(3, w * 0.08)); x.fillStyle = col; x.fillRect(sx + 1, sy + 1, Math.max(0, (w - 2) * Math.max(0, Math.min(1, f))), Math.max(1, w * 0.08 - 2)); },
        drawB(x, b, S, now) {
            const D = B[b.type], [sx, sy] = this.toScreen(b.x, b.y), w = (D.w || 1) * S, h = (D.h || 1) * S;
            x.globalAlpha = b.done ? 1 : 0.5;
            const t = b.type;
            if (t === 'wall' || t === 'swall') { x.fillStyle = t === 'wall' ? '#8a5a2b' : '#8d95a3'; x.fillRect(sx + 1, sy + 1, S - 2, S - 2); x.strokeStyle = t === 'wall' ? '#5a3410' : '#5b6372'; x.lineWidth = Math.max(1, S * 0.06); x.strokeRect(sx + 1, sy + 1, S - 2, S - 2); x.beginPath(); if (t === 'wall') { x.moveTo(sx + S * 0.33, sy + 1); x.lineTo(sx + S * 0.33, sy + S - 1); x.moveTo(sx + S * 0.66, sy + 1); x.lineTo(sx + S * 0.66, sy + S - 1); } else { x.moveTo(sx + 1, sy + S / 2); x.lineTo(sx + S - 1, sy + S / 2); x.moveTo(sx + S / 2, sy + 1); x.lineTo(sx + S / 2, sy + S / 2); } x.stroke(); }
            else if (t === 'door') { x.fillStyle = '#b07d3a'; x.fillRect(sx + S * 0.12, sy + 1, S * 0.76, S - 2); x.strokeStyle = '#5a3410'; x.lineWidth = Math.max(1, S * 0.06); x.strokeRect(sx + S * 0.12, sy + 1, S * 0.76, S - 2); x.fillStyle = '#ffd94a'; x.beginPath(); x.arc(sx + S * 0.7, sy + S * 0.55, S * 0.06, 0, Math.PI * 2); x.fill(); }
            else if (t === 'bed') { x.fillStyle = '#4a7fd6'; x.fillRect(sx + S * 0.15, sy + S * 0.1, S * 0.7, S * 0.8); x.fillStyle = '#fff'; x.fillRect(sx + S * 0.22, sy + S * 0.14, S * 0.56, S * 0.22); }
            else if (t === 'house') { x.fillStyle = '#e8d2a8'; x.fillRect(sx + 2, sy + h * 0.35, w - 4, h * 0.63); x.fillStyle = '#c0392b'; x.beginPath(); x.moveTo(sx, sy + h * 0.4); x.lineTo(sx + w / 2, sy + 2); x.lineTo(sx + w, sy + h * 0.4); x.closePath(); x.fill(); x.fillStyle = '#8a5a2b'; x.fillRect(sx + w * 0.42, sy + h * 0.66, w * 0.16, h * 0.32); x.fillStyle = '#ffe9a0'; x.fillRect(sx + w * 0.16, sy + h * 0.52, w * 0.16, h * 0.14); x.fillRect(sx + w * 0.68, sy + h * 0.52, w * 0.16, h * 0.14); }
            else if (t === 'farm') { x.fillStyle = '#6b4a2b'; x.fillRect(sx + 1, sy + 1, S - 2, S - 2); const ripe = b.grow >= 1; x.fillStyle = ripe ? '#f2c94c' : `rgb(${90 + b.grow * 80},${170 + b.grow * 30},70)`; for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { x.beginPath(); x.arc(sx + S * (0.22 + i * 0.28), sy + S * (0.32 + j * 0.38), S * (0.06 + b.grow * 0.06), 0, Math.PI * 2); x.fill(); } }
            else if (t === 'store') { x.fillStyle = '#c8893c'; x.fillRect(sx + S * 0.1, sy + S * 0.15, S * 0.8, S * 0.7); x.strokeStyle = '#6b4423'; x.lineWidth = Math.max(1, S * 0.06); x.strokeRect(sx + S * 0.1, sy + S * 0.15, S * 0.8, S * 0.7); x.beginPath(); x.moveTo(sx + S * 0.1, sy + S * 0.15); x.lineTo(sx + S * 0.9, sy + S * 0.85); x.moveTo(sx + S * 0.9, sy + S * 0.15); x.lineTo(sx + S * 0.1, sy + S * 0.85); x.stroke(); }
            else if (t === 'torch') { x.fillStyle = '#6b4423'; x.fillRect(sx + S * 0.44, sy + S * 0.4, S * 0.12, S * 0.5); const fl = 0.8 + 0.2 * Math.sin(now * 12 + b.id); x.fillStyle = '#ffb347'; x.beginPath(); x.ellipse(sx + S / 2, sy + S * 0.32, S * 0.14 * fl, S * 0.22 * fl, 0, 0, Math.PI * 2); x.fill(); x.fillStyle = '#fff3b0'; x.beginPath(); x.ellipse(sx + S / 2, sy + S * 0.36, S * 0.06, S * 0.1, 0, 0, Math.PI * 2); x.fill(); }
            else if (t === 'lab' || t === 'shop') {
                x.fillStyle = t === 'lab' ? '#3d6f9e' : '#7a5a3a'; x.fillRect(sx + 2, sy + 2, w - 4, h - 4); x.strokeStyle = 'rgba(0,0,0,0.5)'; x.lineWidth = Math.max(1, S * 0.06); x.strokeRect(sx + 2, sy + 2, w - 4, h - 4);
                x.font = `${Math.round(S * 0.9)}px sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t === 'lab' ? '🧪' : '🔧', sx + w / 2, sy + h / 2); x.textBaseline = 'alphabetic';
                const busy = this.st.ppl.some(p => p.working && p.job && p.job.b === b.id); if (busy) { x.fillStyle = 'rgba(255,255,255,0.7)'; x.beginPath(); x.arc(sx + w * 0.85, sy + h * 0.15, S * 0.08 + Math.sin(now * 6) * S * 0.03, 0, Math.PI * 2); x.fill(); }
            }
            else if (t === 'trap') { x.fillStyle = '#5b4a3a'; x.fillRect(sx + S * 0.15, sy + S * 0.15, S * 0.7, S * 0.7); x.fillStyle = '#d6dbe6'; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const cx = sx + S * (0.27 + i * 0.23), cy = sy + S * (0.3 + j * 0.23); x.beginPath(); x.moveTo(cx - S * 0.06, cy + S * 0.05); x.lineTo(cx, cy - S * 0.08); x.lineTo(cx + S * 0.06, cy + S * 0.05); x.closePath(); x.fill(); } }
            else if (t === 'tower' || t === 'cannon') {
                x.fillStyle = t === 'tower' ? '#8a5a2b' : '#5b6372'; x.beginPath(); x.arc(sx + S / 2, sy + S / 2, S * 0.42, 0, Math.PI * 2); x.fill(); x.strokeStyle = 'rgba(0,0,0,0.5)'; x.lineWidth = Math.max(1, S * 0.06); x.stroke();
                x.fillStyle = t === 'tower' ? '#e8c07a' : '#2a2f3c'; x.beginPath(); x.arc(sx + S / 2, sy + S / 2, S * 0.2, 0, Math.PI * 2); x.fill();
            }
            x.globalAlpha = 1;
            if (!b.done) { this.bar(x, sx + 2, sy + h - Math.max(3, w * 0.1) - 1, w - 4, b.prog / B[t].work, '#ffd94a'); x.strokeStyle = 'rgba(255,217,74,0.8)'; x.setLineDash([4, 3]); x.lineWidth = 1.5; x.strokeRect(sx + 1, sy + 1, w - 2, h - 2); x.setLineDash([]); }
            else if (b.hp < b.maxHp) this.bar(x, sx + 2, sy - 3, w - 4, b.hp / b.maxHp, '#7bed9f');
            if (b.hitT > 0) { x.fillStyle = 'rgba(255,80,80,0.4)'; x.fillRect(sx, sy, w, h); }
        },
        drawP(x, p, S, now) {
            const [sx, sy] = this.toScreen(p.x, p.y), r = S * 0.24;
            if (p.sleeping && p.sleepSafe) return; // 家の中
            x.fillStyle = 'rgba(0,0,0,0.25)'; x.beginPath(); x.ellipse(sx, sy + r * 1.1, r * 0.9, r * 0.35, 0, 0, Math.PI * 2); x.fill();
            if (p.down || p.sleeping) { x.fillStyle = ROLE_COL[p.role]; x.beginPath(); x.ellipse(sx, sy + r * 0.4, r * 1.2, r * 0.55, 0, 0, Math.PI * 2); x.fill(); x.fillStyle = p.col; x.beginPath(); x.arc(sx - r * 0.9, sy + r * 0.2, r * 0.55, 0, Math.PI * 2); x.fill(); x.font = `bold ${Math.max(9, r * 1.1)}px sans-serif`; x.textAlign = 'center'; x.fillStyle = '#fff'; x.fillText(p.down ? '💫' : 'z', sx + r * 0.9, sy - r * 0.6 - Math.sin(now * 2) * r * 0.3); return; }
            const bob = p.path && p.path.length ? Math.abs(Math.sin((p.walkT || 0) * 10)) * r * 0.25 : 0, wk = p.working ? Math.sin(now * 10) * r * 0.3 : 0;
            x.fillStyle = ROLE_COL[p.role]; x.beginPath(); x.ellipse(sx, sy + r * 0.45 - bob, r * 0.75, r * 0.7, 0, 0, Math.PI * 2); x.fill(); x.strokeStyle = 'rgba(0,0,0,0.55)'; x.lineWidth = Math.max(1, S * 0.04); x.stroke();
            x.fillStyle = p.hurt > 0 ? '#ff8080' : p.col; x.beginPath(); x.arc(sx, sy - r * 0.45 - bob, r * 0.62, 0, Math.PI * 2); x.fill(); x.stroke();
            x.fillStyle = '#222'; x.beginPath(); x.arc(sx + (p.face || 1) * r * 0.22, sy - r * 0.5 - bob, Math.max(1, r * 0.1), 0, Math.PI * 2); x.fill();
            if (p.working || p.weapon) { x.strokeStyle = p.weapon === 'sword' ? '#e6ecf3' : p.weapon === 'bow' ? '#b07d3a' : '#9aa3b2'; x.lineWidth = Math.max(1.5, S * 0.06); x.beginPath(); const hx = sx + (p.face || 1) * r * 0.85, hy = sy - r * 0.1 - bob; x.moveTo(hx, hy); x.lineTo(hx + (p.face || 1) * r * 0.5, hy - r * 0.6 + wk); x.stroke(); }
            if (p.carry) { x.font = `${Math.max(9, r * 1.2)}px sans-serif`; x.textAlign = 'center'; x.fillText(RES[p.carry.r].ic, sx, sy - r * 1.4 - bob); }
            if (p.hp < p.maxHp) this.bar(x, sx - r, sy - r * 1.9, r * 2, p.hp / p.maxHp, '#7bed9f');
            if (p.hungry >= 2) { x.font = `${Math.max(9, r)}px sans-serif`; x.fillText('⚠', sx + r, sy - r * 1.3); }
            if (S > 34 || (this.sel && this.sel.p === p.id)) { x.font = `bold ${Math.max(9, S * 0.26)}px sans-serif`; x.textAlign = 'center'; x.lineWidth = 3; x.strokeStyle = 'rgba(0,0,0,0.6)'; x.strokeText(p.name, sx, sy + r * 2.2); x.fillStyle = '#fff'; x.fillText(p.name, sx, sy + r * 2.2); }
            if (this.sel && this.sel.p === p.id) { x.strokeStyle = '#ffd700'; x.lineWidth = 2; x.beginPath(); x.arc(sx, sy, r * 1.6, 0, Math.PI * 2); x.stroke(); }
        },
        drawM(x, m, S, now) {
            const D = MON[m.k], [sx, sy] = this.toScreen(m.x, m.y), r = S * D.r, sq = 1 + Math.sin(m.anim) * 0.08;
            if (!D.fly) { x.fillStyle = 'rgba(0,0,0,0.3)'; x.beginPath(); x.ellipse(sx, sy + r * 0.8, r * 0.9, r * 0.3, 0, 0, Math.PI * 2); x.fill(); }
            const yy = D.fly ? sy - r * 0.8 + Math.sin(m.anim * 2) * r * 0.2 : sy;
            if (D.fly) { x.fillStyle = D.col; x.beginPath(); x.ellipse(sx - r * 1.1, yy - r * 0.2, r * 0.9, r * (0.25 + Math.abs(Math.sin(m.anim * 3)) * 0.3), -0.4, 0, Math.PI * 2); x.ellipse(sx + r * 1.1, yy - r * 0.2, r * 0.9, r * (0.25 + Math.abs(Math.sin(m.anim * 3)) * 0.3), 0.4, 0, Math.PI * 2); x.fill(); }
            x.fillStyle = m.hitT > 0 ? '#ffffff' : D.col; x.beginPath(); x.ellipse(sx, yy, r * sq, r / sq, 0, 0, Math.PI * 2); x.fill(); x.strokeStyle = 'rgba(0,0,0,0.6)'; x.lineWidth = Math.max(1, S * 0.05); x.stroke();
            if (m.k === 'wolf') { x.fillStyle = D.col; x.beginPath(); x.moveTo(sx - r * 0.6, yy - r * 0.6); x.lineTo(sx - r * 0.35, yy - r * 1.25); x.lineTo(sx - r * 0.05, yy - r * 0.75); x.moveTo(sx + r * 0.6, yy - r * 0.6); x.lineTo(sx + r * 0.35, yy - r * 1.25); x.lineTo(sx + r * 0.05, yy - r * 0.75); x.fill(); }
            if (D.boss) { x.fillStyle = '#ffd700'; x.beginPath(); x.moveTo(sx - r * 0.6, yy - r * 0.8); x.lineTo(sx - r * 0.4, yy - r * 1.4); x.lineTo(sx - r * 0.1, yy - r * 0.95); x.lineTo(sx + r * 0.1, yy - r * 1.5); x.lineTo(sx + r * 0.3, yy - r * 0.95); x.lineTo(sx + r * 0.6, yy - r * 1.4); x.lineTo(sx + r * 0.6, yy - r * 0.8); x.closePath(); x.fill(); }
            x.fillStyle = D.boss || m.k === 'golem' ? '#ffdd55' : '#fff'; const ex = (m.face || 1) * r * 0.15;
            x.beginPath(); x.arc(sx - r * 0.32 + ex, yy - r * 0.12, r * 0.2, 0, Math.PI * 2); x.arc(sx + r * 0.32 + ex, yy - r * 0.12, r * 0.2, 0, Math.PI * 2); x.fill();
            x.fillStyle = '#1b1b24'; x.beginPath(); x.arc(sx - r * 0.3 + ex * 1.5, yy - r * 0.1, r * 0.09, 0, Math.PI * 2); x.arc(sx + r * 0.34 + ex * 1.5, yy - r * 0.1, r * 0.09, 0, Math.PI * 2); x.fill();
            if (m.hp < m.maxHp) this.bar(x, sx - r, yy - r * 1.5, r * 2, m.hp / m.maxHp, '#ff6b81');
        },
        drawNight(x, S) {
            const st = this.st, t = st.t;
            // 夕方〜夜〜明け方の暗さ
            let dark = 0; if (t > DAY - 12 && t < DAY) dark = (t - (DAY - 12)) / 12 * 0.72; else if (t >= DAY) dark = 0.72; if (t > DAY + NIGHT - 6) dark = 0.72 * (DAY + NIGHT - t) / 6;
            if (dark <= 0.01) return;
            if (!this.lightCv) this.lightCv = document.createElement('canvas');
            const q = 4, L = this.lightCv, lw = Math.ceil(this.W / q), lh = Math.ceil(this.H / q); if (L.width !== lw || L.height !== lh) { L.width = lw; L.height = lh; }
            const lx = L.getContext('2d'); lx.globalCompositeOperation = 'source-over'; lx.clearRect(0, 0, lw, lh); lx.fillStyle = `rgba(8,12,40,${dark})`; lx.fillRect(0, 0, lw, lh);
            lx.globalCompositeOperation = 'destination-out';
            const light = (wx, wy, rr) => { const [sx, sy] = this.toScreen(wx, wy), R0 = rr * S / q; if (sx / q < -R0 || sy / q < -R0 || sx / q > lw + R0 || sy / q > lh + R0) return; const g = lx.createRadialGradient(sx / q, sy / q, 0, sx / q, sy / q, R0); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.6, 'rgba(0,0,0,0.7)'); g.addColorStop(1, 'rgba(0,0,0,0)'); lx.fillStyle = g; lx.beginPath(); lx.arc(sx / q, sy / q, R0, 0, Math.PI * 2); lx.fill(); };
            light(st.core.x + 1, st.core.y + 1, 6.5);
            for (const b of st.blds) { const D = B[b.type]; if (D.light && b.done) light(b.x + (D.w || 1) / 2, b.y + (D.h || 1) / 2, D.light); }
            for (const p of st.ppl) if (p.role === 'guard' && !p.down) light(p.x, p.y, 1.6);
            lx.globalCompositeOperation = 'source-over';
            x.drawImage(L, 0, 0, this.W, this.H);
        },

        // ---------------- 🖐 さわる ----------------
        bindInput() {
            const cv = this.el.cv, P = new Map();
            let down = null, pinch = null;
            const pos = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
            const tileAt = (sx, sy) => { const [wx, wy] = this.toWorld(sx, sy); return [Math.floor(wx), Math.floor(wy)]; };
            cv.addEventListener('pointerdown', e => {
                cv.setPointerCapture(e.pointerId); const [sx, sy] = pos(e); P.set(e.pointerId, [sx, sy]);
                if (P.size === 2) { const [a, b] = [...P.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), z: this.cam.z, cx: (a[0] + b[0]) / 2, cy: (a[1] + b[1]) / 2, cam: { ...this.cam } }; down = null; return; }
                down = { sx, sy, cam: { ...this.cam }, moved: false, btn: e.button, painted: new Set() };
                if (this.tool && B[this.tool] && B[this.tool].paint && e.button === 0) { const [tx, ty] = tileAt(sx, sy); this.tryPlace(tx, ty, down.painted); }
            });
            cv.addEventListener('pointermove', e => {
                const [sx, sy] = pos(e); if (P.has(e.pointerId)) P.set(e.pointerId, [sx, sy]);
                this.hover = tileAt(sx, sy);
                if (pinch && P.size >= 2) { const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); this.zoomAt(pinch.cx, pinch.cy, pinch.z * d / pinch.d, pinch.cam); const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; this.cam.x -= (mx - pinch.cx) / (this.cam.z * TS); this.cam.y -= (my - pinch.cy) / (this.cam.z * TS); pinch.cx = mx; pinch.cy = my; pinch.cam = { ...this.cam }; pinch.z = this.cam.z; pinch.d = d; return; }
                if (!down) return;
                if (Math.hypot(sx - down.sx, sy - down.sy) > 6) down.moved = true;
                if (this.tool && B[this.tool] && B[this.tool].paint && down.btn === 0) { const [tx, ty] = tileAt(sx, sy); this.tryPlace(tx, ty, down.painted); return; }
                if (down.moved) { this.cam.x = down.cam.x - (sx - down.sx) / (this.cam.z * TS); this.cam.y = down.cam.y - (sy - down.sy) / (this.cam.z * TS); this.clampCam(); }
            });
            const up = e => {
                P.delete(e.pointerId); if (P.size < 2) pinch = null;
                if (!down) return; const d = down; down = null;
                if (d.moved || d.painted.size) return;
                const [sx, sy] = pos(e); this.tap(sx, sy);
            };
            cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', e => { P.delete(e.pointerId); down = null; pinch = null; });
            cv.addEventListener('pointerleave', () => { this.hover = null; });
            cv.addEventListener('wheel', e => { e.preventDefault(); const [sx, sy] = pos(e); this.zoomAt(sx, sy, this.cam.z * (e.deltaY < 0 ? 1.12 : 1 / 1.12)); }, { passive: false });
            cv.addEventListener('contextmenu', e => e.preventDefault());
            window.addEventListener('keydown', e => {
                if (!this.isOpen() || !this.el.dialog.hidden) return;
                if (document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
                const k = e.key, step = 3 / this.cam.z;
                if (k === 'ArrowLeft' || k === 'a' || k === 'A') this.cam.x -= step; else if (k === 'ArrowRight' || k === 'd' || k === 'D') this.cam.x += step;
                else if (k === 'ArrowUp' || k === 'w' || k === 'W') this.cam.y -= step; else if (k === 'ArrowDown' || k === 's' || k === 'S') this.cam.y += step;
                else if (k === '+' || k === '=') this.zoomAt(this.W / 2, this.H / 2, this.cam.z * 1.15); else if (k === '-') this.zoomAt(this.W / 2, this.H / 2, this.cam.z / 1.15);
                else if (k === ' ') { this.setSpeed(this.speed ? 0 : 1); } else if (k === 'Escape') { this.setTool(null); this.sel = null; this.renderPanel(); }
                else return;
                e.preventDefault(); this.clampCam();
            });
        },
        zoomAt(sx, sy, nz, base) {
            const cam = base || this.cam, [wx, wy] = (() => { const z = cam.z * TS; return [(sx - this.W / 2) / z + cam.x, (sy - this.H / 2) / z + cam.y]; })();
            nz = Math.max(0.55, Math.min(3, nz)); this.cam.z = nz; this.cam.x = wx - (sx - this.W / 2) / (nz * TS); this.cam.y = wy - (sy - this.H / 2) / (nz * TS); this.clampCam();
        },
        clampCam() { this.cam.x = Math.max(0, Math.min(N, this.cam.x)); this.cam.y = Math.max(0, Math.min(N, this.cam.y)); },
        tryPlace(tx, ty, painted) {
            const k = tx + ',' + ty; if (painted && painted.has(k)) return; if (painted) painted.add(k);
            if (this.tool === 'del') { const b = this.bAt(tx, ty); if (b) { this.remove(b); this.renderTop(); } return; }
            const why = this.place(this.tool, tx, ty);
            if (why && !(painted && painted.size > 1)) this.flash(why);
            this.renderTop();
        },
        tap(sx, sy) {
            const st = this.st, [wx, wy] = this.toWorld(sx, sy), tx = Math.floor(wx), ty = Math.floor(wy);
            if (this.tool) { this.tryPlace(tx, ty); this.renderPanel(); return; }
            const p = st.ppl.find(q => Math.hypot(q.x - wx, q.y - wy) < 0.5);
            if (p) { this.sel = { p: p.id }; this.tab = 'sel'; this.renderPanel(); return; }
            const b = this.bAt(tx, ty);
            if (b) { this.sel = { b: b.id }; this.tab = 'sel'; this.renderPanel(); return; }
            if (inb(tx, ty) && this.isCore(tx, ty)) { this.sel = { core: true }; this.tab = 'sel'; this.renderPanel(); return; }
            if (inb(tx, ty) && NODE[st.obj[idx(tx, ty)]]) { const D = NODE[st.obj[idx(tx, ty)]]; this.flash(`${D.name}: ${D.job === 'mine' ? '⛏ 採掘' : '🌲 採取'}の人がとる（${RES[D.res].ic}${D.n}）`); return; }
            this.sel = null; if (this.tab === 'sel') { this.tab = null; } this.renderPanel();
        },
        flash(t) { const e = this.el.msg; e.textContent = t; e.classList.remove('show'); void e.offsetWidth; e.classList.add('show'); },
        log(t) { this.flash(t); (this.logs = this.logs || []).unshift(t); this.logs.length = Math.min(this.logs.length, 30); },

        // ---------------- 🖥 画面 ----------------
        init() {
            const root = mk('div', 'mg-root cl-root'); root.id = 'cl-root'; root.hidden = true;
            root.innerHTML = `
                <div id="cl-top"><div class="cl-clock"><b id="cl-day"></b><i id="cl-tbar"><i></i></i></div><div id="cl-res"></div>
                    <div class="cl-topbtns"><button id="cl-spd" title="速さ（スペースで止める）"></button><button id="cl-help" title="遊び方">❓</button><button id="cl-exit" title="ホームへ">🚪</button></div></div>
                <div id="cl-view"><canvas id="cl-cv"></canvas><div id="cl-msg"></div><div id="cl-toolbar" hidden></div></div>
                <div id="cl-panel" hidden></div>
                <div id="cl-bar"><button data-t="build">🔨<span>建てる</span></button><button data-t="ppl">👥<span>人</span></button><button data-t="sell">💰<span>売る</span></button><button data-t="lab">🧪<span>研究</span></button><button data-t="shop">🔧<span>製造</span></button><button data-t="info">📊<span>記録</span></button></div>
                <div id="cl-dialog" class="mg-dialog" hidden><div class="bg-panel" id="cl-dialog-body"></div></div>`;
            document.body.appendChild(root);
            const $ = id => root.querySelector('#' + id);
            this.el = { root, cv: $('cl-cv'), view: $('cl-view'), day: $('cl-day'), tbar: root.querySelector('#cl-tbar i'), res: $('cl-res'), spd: $('cl-spd'), msg: $('cl-msg'), panel: $('cl-panel'), bar: $('cl-bar'), tb: $('cl-toolbar'), dialog: $('cl-dialog'), dbody: $('cl-dialog-body') };
            $('cl-exit').onclick = () => this.close();
            $('cl-help').onclick = () => this.help();
            $('cl-spd').onclick = () => this.setSpeed(this.speed >= 3 ? 0 : this.speed + 1);
            this.el.bar.onclick = e => { const b = e.target.closest('button'); if (!b) return; this.tab = this.tab === b.dataset.t ? null : b.dataset.t; this.sel = null; if (this.tab !== 'build') this.setTool(null); this.renderPanel(); snd('click', { gap: 0 }); };
            this.bindInput();
            window.addEventListener('resize', () => { if (this.isOpen()) this.layout(); });
            // 下の欄を開け閉めしたときも、マップの大きさを合わせる
            try { new ResizeObserver(() => { if (this.isOpen()) this.layout(); }).observe(this.el.view); } catch (e) {}
        },
        open(fresh) {
            if (!this.el.root) this.init();
            if (window.closeOtherGames) closeOtherGames(this);
            this.el.root.hidden = false;
            if (fresh || !this.load()) { this.newGame(); if (!fresh || fresh === 'first') this.help(true); }
            this.speed = 1; this.tool = null; this.tab = null; this.sel = null;
            this.layout(); this.renderAll();
            cancelAnimationFrame(this.raf); this.last = performance.now(); this._saveT = 0;
            const loop = now => {
                this.raf = requestAnimationFrame(loop); const rdt = Math.min(0.1, (now - this.last) / 1000); this.last = now;
                if (this.st && !this.st.over && this.speed > 0 && this.el.dialog.hidden) { for (let i = 0; i < this.speed; i++) this.update(rdt); }
                this.coreHit = Math.max(0, (this.coreHit || 0) - rdt);
                this.st && this.st.ppl.forEach(p => { p.hurt = Math.max(0, (p.hurt || 0) - rdt); });
                this.draw();
                if ((this._uiT = (this._uiT || 0) + rdt) > 0.25) { this._uiT = 0; this.renderTop(); if (this.tab && this.tab !== 'build') this.renderPanel(true); }
                if ((this._saveT += rdt) > 15) { this._saveT = 0; this.save(); }
            };
            this.raf = requestAnimationFrame(loop);
        },
        close() { this.save(); cancelAnimationFrame(this.raf); this.raf = 0; if (this.el.root) this.el.root.hidden = true; if (window.Hub && Hub.current === 'colony') Hub.renderRecords(); },
        setSpeed(s) { this.speed = s; this.renderTop(); },
        setTool(t) {
            this.tool = t; const tb = this.el.tb;
            if (!t) { tb.hidden = true; return; }
            tb.hidden = false; tb.innerHTML = '';
            const D = t === 'del' ? { name: 'こわす', ic: '🗑' } : B[t];
            tb.append(mk('b', '', `${D.ic} ${D.name}${t === 'del' ? '（押した建物をこわす・半分もどる）' : `（${fmtCost(D.cost)}）${D.paint ? '・なぞると続けて置ける' : ''}`}`));
            const x = mk('button', '', '✋ やめる'); x.onclick = () => { this.setTool(null); this.renderPanel(); }; tb.appendChild(x);
        },
        renderAll() { this.renderTop(); this.renderPanel(); },
        renderTop() {
            const st = this.st; if (!st) return;
            const night = this.isNight(), left = night ? DAY + NIGHT - st.t : DAY - st.t;
            const t = `${night ? '🌙' : '☀'} ${st.day}日目 ${night ? '夜' : '昼'}（${night ? '朝' : '夜'}まで ${Math.ceil(left)}秒）`;
            if (this.el.day._t !== t) { this.el.day._t = t; this.el.day.textContent = t; }
            this.el.tbar.style.width = (night ? (st.t - DAY) / NIGHT : st.t / DAY) * 100 + '%'; this.el.tbar.parentElement.classList.toggle('night', night);
            const r = `${Object.keys(RES).map(k => `${RES[k].ic}${Math.floor(st.res[k])}`).join(' ')} 💰${st.coin} ❤${Math.max(0, Math.ceil(st.core.hp))}/${st.core.maxHp} 👥${st.ppl.length}`;
            if (this.el.res._t !== r) { this.el.res._t = r; this.el.res.textContent = r; }
            const sp = this.speed ? `⏩ ×${this.speed}` : '⏸ 止まっている'; if (this.el.spd._t !== sp) { this.el.spd._t = sp; this.el.spd.textContent = sp; }
            this.el.bar.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.t === this.tab));
        },
        renderPanel(soft) {
            const P = this.el.panel, st = this.st, tab = this.tab;
            if (!tab || !st) { P.hidden = true; P.innerHTML = ''; this._pk = ''; return; }
            // 中身が変わったときだけ作り直す（毎回作ると押しにくい）
            const key = tab + JSON.stringify(this.sel) + (tab === 'ppl' || tab === 'sel' ? st.ppl.map(p => p.id + p.role + p.weapon + p.hungry + p.bed + (p.down ? 1 : 0) + Math.ceil(p.hp / 10)).join() + st.coin : '') + (tab === 'sell' ? JSON.stringify(st.res) + st.coin : '') + (tab === 'lab' || tab === 'shop' ? JSON.stringify(st.research) + JSON.stringify(st.crafts) + JSON.stringify(st.res) + JSON.stringify(st.weapons) : '') + (tab === 'build' ? JSON.stringify(st.res) + Object.keys(st.research.done).join() : '') + (tab === 'info' ? st.day + ':' + (this.logs || []).length : '') + (tab === 'sel' && this.sel && this.sel.b ? JSON.stringify(this.bmap.get(this.sel.b) || {}) : '');
            if (soft && key === this._pk) return; this._pk = key;
            P.hidden = false; P.innerHTML = '';
            const head = (t) => { const h = mk('div', 'cl-ph'); h.append(mk('b', '', t)); const x = mk('button', 'cl-px', '✕'); x.onclick = () => { this.tab = null; this.sel = null; this.setTool(null); this.renderPanel(); this.renderTop(); }; h.appendChild(x); P.appendChild(h); };
            const can = c => Object.keys(c).every(k => (st.res[k] || 0) >= c[k]);
            if (tab === 'build') {
                head('🔨 建てる（えらんでから、マップを押す）');
                const g = mk('div', 'cl-grid');
                BUILD_ORDER.forEach(t => {
                    const D = B[t], lock = D.need && !st.research.done[D.need];
                    const b = mk('button', 'cl-card' + (this.tool === t ? ' on' : '') + (lock ? ' lock' : !can(D.cost) ? ' poor' : ''));
                    b.append(mk('span', 'cl-ic', D.ic), mk('b', '', D.name), mk('small', '', lock ? `🔒 研究「${(R.find(r => r.id === D.need) || {}).name}」` : D.desc), mk('i', '', fmtCost(D.cost)));
                    b.onclick = () => { if (lock) { this.flash('🧪 研究所で研究すると作れる'); return; } this.setTool(this.tool === t ? null : t); this.renderPanel(); };
                    g.appendChild(b);
                });
                const del = mk('button', 'cl-card' + (this.tool === 'del' ? ' on' : '')); del.append(mk('span', 'cl-ic', '🗑'), mk('b', '', 'こわす'), mk('small', '', '建物をこわす（半分もどる）')); del.onclick = () => { this.setTool(this.tool === 'del' ? null : 'del'); this.renderPanel(); };
                g.appendChild(del); P.appendChild(g);
            } else if (tab === 'ppl') {
                head(`👥 人（${st.ppl.length}人・🛏寝床 ${this.bedSlots().length}）`);
                const c = this.hireCost(), hb = mk('button', 'cl-hire' + (st.coin < c ? ' poor' : ''), `👤 人を雇う（💰${c}）`); hb.onclick = () => { this.hire(); this.renderAll(); }; P.appendChild(hb);
                P.appendChild(mk('div', 'cl-note', '雇うほど高くなる。1人に 🍎朝と夕方に1こ・🛏寝床が1つ いる。役わりを押すと変わる'));
                st.ppl.forEach(p => P.appendChild(this.personRow(p)));
            } else if (tab === 'sell') {
                head(`💰 売る（今 💰${st.coin}）`);
                Object.keys(RES).forEach(k => {
                    const r = mk('div', 'cl-row'); r.append(mk('b', '', `${RES[k].ic} ${RES[k].name} ${Math.floor(st.res[k])}`), mk('small', '', `1こ 💰${RES[k].price}`));
                    [[10, '10こ'], [Math.floor(st.res[k] / 2), '半分'], [Math.floor(st.res[k]), '全部']].forEach(([n, l]) => { const b = mk('button', '', `${l}`); b.disabled = n <= 0; b.onclick = () => { const c = this.sell(k, n); this.flash(`💰 +${c}`); this.renderAll(); }; r.appendChild(b); });
                    P.appendChild(r);
                });
                P.appendChild(mk('div', 'cl-note', '⚠ 🍎食べものは、みんなのごはん。売りすぎに注意'));
            } else if (tab === 'lab') {
                const lab = st.blds.find(b => b.type === 'lab' && b.done);
                head('🧪 研究' + (lab ? '' : '（まず 研究所 を建てよう）'));
                const cur = st.research.cur && R.find(r => r.id === st.research.cur);
                if (cur) { const w = mk('div', 'cl-prog'); w.append(mk('b', '', `${cur.ic} ${cur.name} を研究中（${Math.floor(st.research.prog)} / ${cur.pts}）`)); const bar = mk('i'); bar.appendChild(mk('i')); bar.firstChild.style.width = (st.research.prog / cur.pts * 100) + '%'; w.appendChild(bar); P.appendChild(w); if (!st.ppl.some(p => p.role === 'research')) P.appendChild(mk('div', 'cl-note', '⚠ 「🧪 研究」の役わりの人がいないと進まない（👥 人 で変える）')); }
                const g = mk('div', 'cl-grid');
                R.forEach(r => {
                    const done = st.research.done[r.id], lock = r.need && !st.research.done[r.need];
                    const b = mk('button', 'cl-card' + (done ? ' got' : lock || !lab || cur ? ' lock' : !can(r.cost) ? ' poor' : ''));
                    b.append(mk('span', 'cl-ic', r.ic), mk('b', '', r.name), mk('small', '', r.desc), mk('i', '', done ? '✅ できた' : `${fmtCost(r.cost)}・🧪${r.pts}`));
                    b.onclick = () => { if (done || lock || !lab || cur) return; if (this.startResearch(r.id)) this.renderAll(); };
                    g.appendChild(b);
                });
                P.appendChild(g);
            } else if (tab === 'shop') {
                const sh = st.blds.find(b => b.type === 'shop' && b.done);
                head('🔧 製造（武器）' + (sh ? '' : '（まず 製造所 を建てよう）'));
                P.appendChild(mk('div', 'cl-note', `持っている武器: 🗡${st.weapons.sword} 🏹${st.weapons.bow}・作る順番 ${st.crafts.length}こ。できた武器は「⚔ 防衛」の人が持つ`));
                if (st.crafts.length && !st.ppl.some(p => p.role === 'craft')) P.appendChild(mk('div', 'cl-note', '⚠ 「🔧 製造」の役わりの人がいないと進まない'));
                const g = mk('div', 'cl-grid');
                C.forEach(c => { const b = mk('button', 'cl-card' + (!sh ? ' lock' : !can(c.cost) ? ' poor' : '')); b.append(mk('span', 'cl-ic', c.ic), mk('b', '', c.name), mk('small', '', c.desc), mk('i', '', fmtCost(c.cost))); b.onclick = () => { if (!sh) return; if (this.orderCraft(c.id)) this.renderAll(); }; g.appendChild(b); });
                P.appendChild(g);
            } else if (tab === 'info') {
                const b = this.best();
                head('📊 記録');
                [[`☀ いま`, `${st.day}日目`], ['🏆 ベスト', `${b.days || 0}回の夜を守った`], ['👾 たおした', `${st.stats.kills}体`], ['🔨 建てた', `${st.stats.built}こ`], ['💰 売った', `${st.stats.sold}`]].forEach(([a, v]) => { const r = mk('div', 'cl-row'); r.append(mk('b', '', a), mk('span', '', v)); P.appendChild(r); });
                const nb = mk('button', 'cl-hire', '🆕 はじめからやり直す'); nb.onclick = () => this.dialog('はじめからやり直す？', '今のマップは消えます。', [['🆕 やり直す', () => { this.newGame(); this.renderAll(); }], ['やめる', () => {}]]); P.appendChild(nb);
                P.appendChild(mk('div', 'cl-sub', '📜 できごと'));
                (this.logs || []).slice(0, 12).forEach(t => P.appendChild(mk('div', 'cl-log', t)));
            } else if (tab === 'sel') {
                const s = this.sel || {};
                if (s.p) { const p = st.ppl.find(q => q.id === s.p); if (!p) { this.tab = null; return this.renderPanel(); } head(`👤 ${p.name}`); P.appendChild(this.personRow(p, true)); }
                else if (s.core) { head('💎 コア'); P.appendChild(mk('div', 'cl-note', `HP ${Math.ceil(st.core.hp)} / ${st.core.maxHp}。ここが こわされると終わり。とってきたものは、ここ（か倉庫）にしまう。近くの敵を少しうつ${st.research.done.core ? '（強化ずみ）' : ''}。`)); }
                else if (s.b) {
                    const b = this.bmap.get(s.b); if (!b) { this.tab = null; return this.renderPanel(); }
                    const D = B[b.type]; head(`${D.ic} ${D.name}`);
                    P.appendChild(mk('div', 'cl-note', `${D.desc}・HP ${Math.ceil(b.hp)} / ${b.maxHp}${b.done ? '' : `・🔨 建てている（${Math.floor(b.prog / D.work * 100)}%）`}${b.type === 'farm' ? `・実り ${Math.floor(b.grow * 100)}%` : ''}${D.beds ? `・🛏 ${st.ppl.filter(p => p.bed === b.id).map(p => p.name).join('・') || 'だれもいない'}` : ''}`));
                    const del = mk('button', 'cl-hire', b.done ? '🗑 こわす（半分もどる）' : '✕ やめる（全部もどる）'); del.onclick = () => { this.remove(b); this.sel = null; this.tab = null; this.renderAll(); }; P.appendChild(del);
                    if (b.type === 'lab') { const x = mk('button', 'cl-hire', '🧪 研究を見る'); x.onclick = () => { this.tab = 'lab'; this.sel = null; this.renderAll(); }; P.appendChild(x); }
                    if (b.type === 'shop') { const x = mk('button', 'cl-hire', '🔧 製造を見る'); x.onclick = () => { this.tab = 'shop'; this.sel = null; this.renderAll(); }; P.appendChild(x); }
                }
            }
        },
        personRow(p, big) {
            const st = this.st, r = mk('div', 'cl-person' + (big ? ' big' : ''));
            const jobJP = { node: '採っている', drop: 'はこんでいる', build: '建てている', repair: 'なおしている', farm: '畑で収穫', craft: '武器を作っている', research: '研究している', sleep: 'ねている', huddle: 'コアのそばで休む', fight: '戦っている', patrol: '見回り' };
            const status = p.down ? '💫 たおれている' : p.job ? (jobJP[p.job.k] || '') : 'ひま';
            const top = mk('div', 'cl-pt');
            const nm = mk('b', '', p.name); nm.onclick = () => { this.sel = { p: p.id }; this.cam.x = p.x; this.cam.y = p.y; this.tab = 'sel'; this.renderPanel(); };
            top.append(nm, mk('small', '', `❤${Math.ceil(p.hp)}/${p.maxHp} ${p.bed ? '🛏' : '⚠寝床なし'} ${p.hungry ? `⚠おなかすいた×${p.hungry}` : '🍎'} ${p.weapon === 'sword' ? '🗡' : p.weapon === 'bow' ? '🏹' : ''}・${status}`));
            r.appendChild(top);
            const roles = mk('div', 'cl-roles');
            ROLES.forEach(([k, n, ic]) => { const b = mk('button', p.role === k ? 'on' : '', `${ic}${n}`); b.style.setProperty('--rc', ROLE_COL[k]); b.onclick = () => { p.role = k; p.job = null; p.path = null; p.working = false; if (k === 'guard') this.equip(); else if (p.weapon && k !== 'guard') { st.weapons[p.weapon]++; p.weapon = null; } this.renderPanel(); }; roles.appendChild(b); });
            r.appendChild(roles);
            return r;
        },
        dialog(title, text, buttons) {
            const body = this.el.dbody; body.innerHTML = '';
            body.append(mk('h3', '', title)); if (text) { const p = mk('p', '', text); p.style.whiteSpace = 'pre-line'; p.style.textAlign = 'left'; body.appendChild(p); }
            const row = mk('div', 'bg-choice'); buttons.forEach(([t, fn]) => { const b = mk('button', '', t); b.onclick = () => { this.el.dialog.hidden = true; fn(); }; row.appendChild(b); }); body.appendChild(row);
            this.el.dialog.hidden = false;
        },
        help(first) {
            this.dialog(first ? '🏕 いなむ～へようこそ！' : '❓ 遊び方', [
                '💎 まん中のコアを、夜にやってくる 👾 モンスターから守ろう。',
                '👥 人は自動で働く。「👥 人」で役わり（🌲採取・⛏採掘・🔨建築・🔧製造・🧪研究・⚔防衛）を変えられる。',
                '🔨「建てる」でえらんでマップを押すと、建築の人が建てる。🧱壁・🚪扉・🛏寝床・🏠家・🌱畑・📦倉庫・🔥かがり火・🧪研究所・🔧製造所・💥罠。',
                '🍎 人は朝と夕方に1こ食べる。🛏寝床がないと次の日つかれる。',
                '💰「売る」でとったものをお金にして、もっと人を雇おう（雇うほど高くなる）。',
                '🌙 夜は 防衛 の人が戦う（🔧製造所で 🗡剣・🏹弓 を作ると強い）。🧪研究すると 🏹弓の塔・💥大砲。',
                '🖐 ドラッグでマップを動かす・ホイール／2本指で拡大。キーは WASD／矢印・スペースで止める。'
            ].join('\n'), [['はじめる！', () => {}]]);
        },
        // ホームの記録（hub.js）
        homeRecords() {
            const b = this.best(); let cur = null; try { cur = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch (e) {}
            return [['守りきった夜（ベスト）', `${b.days || 0}回`], ['いまのマップ', cur ? `${cur.day}日目・👥${(cur.ppl || []).length}人` : 'なし'], ['たおしたモンスター', cur ? `${cur.stats.kills}体` : '－']];
        },
        // テスト用: まとめて時間を進める（描かない）
        step(sec, dt) { dt = dt || 0.1; for (let t = 0; t < sec; t += dt) this.update(dt); }
    };
    CL.DATA = { N, B, R, C, MON, RES, DAY, NIGHT };
    window.Colony = CL;
})();
