// =====================================================================
// 🪢 わすれ野 3段めの暮らし（2026-12-11）: 釣り・畑・料理の力・天気・住人3人（庭師・釣り人・先生）
//   wasure.js の Wasure に足す（wasure-deep.js のあと）
//   釣り: 釣り竿を持って水に右クリック → 浮きがしずんだら（0.9秒の間に）もう一度押す。場所・天気・時間で魚が変わる
//   畑: 鍬で土を畑にする → 種をまく → 朝ごとに育つ（雨の日は少し早い）→ 右クリックでとる
// =====================================================================
(function () {
    'use strict';
    const WS = window.Wasure, D = window.WasureData, G = window.WasureGen, A = window.WasureArt;
    const { T, ITEMS, CROPS, FISH, MEMS } = D;
    const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
    const pick = (L) => L[Math.floor(Math.random() * L.length)];
    const ws = (k, o, x) => { try { if (!window.SoundManager) return; const p = WS.st && WS.st.p; let pan = 0; if (x != null && p) { const d = x - p.x; if (Math.abs(d) > 30) return; pan = clamp(d / 20, -0.8, 0.8); } SoundManager.sfx('ws', k, Object.assign({ gap: 50, pan }, o || {})); } catch (e) {} };
    const mk = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
    const SEEDS = [['seed_wheat', 3, 2], ['seed_turnip', 3, 2], ['seed_bean', 3, 2], ['seed_redpot', 3, 3], ['seed_wgreen', 3, 3], ['seed_cotton', 2, 3], ['seed_gentian', 1, 4], ['seed_nagori', 1, 40]];
    // 先生が読むと、思い出がもう少しわかる
    const READ = {
        redumb: '持ち手に、小さく名前がほってある。「コ」の字だけ読める',
        kidcloth: 'そでの丸い生き物のししゅうの下に、糸で2文字。1文字めは「コ」',
        oneway: '切符の裏に、えんぴつで「むかえに行く」',
        letterU: '「元気にしていますか。こちらの相棒は」から先は、にじんでいる。毎年同じ1行から始まる',
        slate: '石板に、2つの名前がならんでいる。1つは「コト」。もう1つは、こすれて読めない'
    };
    Object.assign(WS.SELL, { fish: [1, 2], feather: [4, 1], book: [1, 2], oldpaper: [5, 1], pflower: [3, 1], blueore: [2, 1], silverore: [2, 1], ruby: [1, 3], whitestone: [1, 2], whitepow: [2, 1], wheat: [4, 1], turnip: [3, 1], bean: [6, 1], redpot: [3, 1], wgreen: [3, 1], nagori: [1, 30] });

    const baseNewDay = WS.onNewDay, baseBreak = WS.breakTile, baseResWhen = WS.resWhen;
    Object.assign(WS, {
        // ---------------- 右クリック（wasure.js の use から） ----------------
        use3(a, v, i) {
            const st = this.st, id = this.held(), it = id && ITEMS[id];
            if (v === T.CROP) { this.harvest(i); return true; }
            if (v === T.SHELF) { st.read = st.read || {}; if (st.read[i]) this.toast('読んだ本ばかり'); else { st.read[i] = 1; this.give('book', 1); ws('chest', { gap: 0 }, a.x); } return true; }
            if (it && it.hoe) return this.till(a, v);
            if (it && it.seed) return this.plant(a, v, id);
            return false;
        },

        // ---------------- 釣り ----------------
        // 竿は遠くまでとどく（9マス）
        cast3(a) {
            const id = this.held(); if (!id || !ITEMS[id].fish) return false;
            const p = this.st.p; if (Math.hypot(a.x + 0.5 - p.x, a.y + 0.5 - p.y + 1) > 9) return false;
            if (this.tileAt(a.x, a.y) !== T.WATER) { this.toast('水に向けて投げる'); return true; }
            this.cast(a); return true;
        },
        cast(a) {
            const st = this.st, p = st.p;
            let y = a.y; while (y > 0 && this.tileAt(a.x, y - 1) === T.WATER) y--;
            const bait = this.take('bait', 1) ? 1 : 0;
            st.fish = { x: a.x + 0.5, y: y + 0.2, wait: (2.5 + Math.random() * 4.5) * (bait ? 0.5 : 1), bite: 0, bait };
            ws('cast', { gap: 0 }, a.x); p.face = a.x + 0.5 >= p.x ? 1 : -1;
        },
        reel() {
            const st = this.st, f = st.fish; st.fish = null; if (!f) return;
            if (f.bite > 0) this.catchFish(f); else { this.toast('まだ何もかかっていない'); ws('splash', { gap: 0, pitch: 1.6 }, f.x); }
        },
        fishPool(f) {
            const st = this.st, y = f.y, ph = this.phase();
            if (y < 31) return FISH.garden; if (y >= 199) return FISH.white; if (y >= 158) return FISH.town; if (y >= 112) return FISH.deep;
            let L = FISH.lake.slice(); if (st.wx === 'rain' || ph === 'dusk') L = L.concat(FISH.lakeRain, FISH.lakeRain);
            if (st.ended && ph === 'night') L = L.concat(FISH.night, FISH.night);
            return L;
        },
        catchFish(f) {
            const st = this.st; st.fishBook = st.fishBook || {};
            const r = Math.random();
            if (r < (f.bait ? 0.04 : 0.06)) { this.give('boot', 1); this.toast('長靴が釣れた'); ws('splash', { gap: 0 }, f.x); return; }
            if (r < 0.1) { this.give('ticket', 8); this.toast('手紙入りのびん。中に切符が入っていた'); ws('coin', { gap: 0 }); return; }
            const L = this.fishPool(f), sp = (f.bait && Math.random() < 0.5) ? L[L.length - 1] : pick(L);
            const first = !st.fishBook[sp]; st.fishBook[sp] = (st.fishBook[sp] || 0) + 1; st.fishN = (st.fishN || 0) + 1;
            this.give('fish', 1); this.toast(`${sp}を釣った${first ? '。初めての魚' : ''}`); ws('reel', { gap: 0 }, f.x); this.mark(first ? 'surprise' : 'note');
        },

        // ---------------- 畑 ----------------
        till(a, v) {
            const st = this.st;
            if (![T.GRASS, T.DIRT, T.SAND, T.MUD].includes(v) || this.tileAt(a.x, a.y - 1) !== T.AIR) { this.toast('上があいた土を畑にする'); return true; }
            G.setTile(st.w, a.x, a.y, T.SOIL, true); ws('digDirt', { gap: 0 }, a.x); this.dust(a.x + 0.5, a.y + 0.5, T.DIRT, 6); st.fogDirty = true; return true;
        },
        plant(a, v, id) {
            const st = this.st; let x = a.x, y = a.y;
            if (v === T.SOIL) y = a.y - 1; else if (!(v === T.AIR && this.tileAt(x, y + 1) === T.SOIL)) { this.toast('畑にまく'); return true; }
            if (this.tileAt(x, y) !== T.AIR) return true;
            const i = G.idx(x, y); G.setTile(st.w, x, y, T.CROP, true); this.take(id, 1);
            st.crops = st.crops || {}; st.crops[i] = { k: ITEMS[id].seed, d: 0 }; ws('place', { gap: 0, pitch: 1.3 }, x); return true;
        },
        harvest(i) {
            const st = this.st, c = (st.crops || {})[i]; if (!c) { G.setTile(st.w, i % G.W, Math.floor(i / G.W), T.AIR, false); return; }
            const K = CROPS[c.k]; if (c.d < K.days) { this.toast(`${K.name}。あと${Math.ceil(K.days - c.d)}日`); return; }
            const x = i % G.W, y = Math.floor(i / G.W); G.setTile(st.w, x, y, T.AIR, false); delete st.crops[i];
            this.give(K.out, K.n); this.give('seed_' + c.k, Math.random() < 0.5 ? 2 : 1); st.stats.harv = (st.stats.harv || 0) + 1;
            ws('harvest', { gap: 0 }, x); this.mark('note'); for (let k = 0; k < 6; k++) st.fx.push({ x: x + 0.5, y: y + 0.5, vx: (Math.random() - 0.5) * 4, vy: -3 - Math.random() * 3, g: 20, t: 0.5, col: A.C.green[1], s: 2 });
        },
        // 草を切ると、ときどき種（場所で変わる）
        breakTile(x, y, cut) {
            const v = this.tileAt(x, y); baseBreak.call(this, x, y, cut);
            if (v === T.TALL && Math.random() < 0.18) { const b = G.biome(x); this.give(b === 'forest' ? 'seed_bean' : Math.random() < 0.5 ? 'seed_wheat' : 'seed_turnip', 1); }
            if (v === T.CROP) { const st = this.st, i = G.idx(x, y), c = st.crops && st.crops[i]; if (c) { if (c.d >= CROPS[c.k].days) this.give(CROPS[c.k].out, CROPS[c.k].n); else this.give('seed_' + c.k, 1); delete st.crops[i]; } }
        },
        onNewDay() {
            baseNewDay.call(this);
            const st = this.st, rain = st.wx === 'rain';
            for (const i in st.crops || {}) st.crops[i].d += rain ? 1.5 : 1;
            const R = G.rng((st.w.seed ^ Math.imul(st.day, 0x27d4eb2d)) >>> 0); st.wx = R() < 0.25 ? 'rain' : 'sun';
            if (st.wx === 'rain') this.toast('雨の朝');
        },

        // ---------------- 住人（庭師・釣り人・先生） ----------------
        resWhen(k) {
            const st = this.st;
            if (k === 'gardener') return (st.stats.harv || 0) >= 3;
            if (k === 'fisher') return (st.fishN || 0) >= 15;
            if (k === 'teacher') return !!st.areas.town;
            return baseResWhen.call(this, k);
        },
        shop3(k, box, again, pay) {
            const st = this.st, p = st.p, tk = () => p.inv.ticket || 0;
            if (k === 'gardener') {
                box.appendChild(mk('small', '', '種'));
                SEEDS.forEach(([id, n, c]) => this.row(box, id, `${ITEMS[id].name} ${n}こ・切符${c}`, '買う', () => { if (pay(c)) { this.give(id, n); ws('coin', { gap: 0 }); } again(); }, tk() < c));
                if (!p.inv.hoe) this.row(box, 'hoe', '鍬・切符6', '買う', () => { if (pay(6)) { this.give('hoe', 1); ws('coin', { gap: 0 }); } again(); }, tk() < 6);
            } else if (k === 'fisher') {
                this.row(box, 'bait', 'えさ 5こ・切符3', '買う', () => { if (pay(3)) { this.give('bait', 5); ws('coin', { gap: 0 }); } again(); }, tk() < 3);
                if (!p.inv.fishrod) this.row(box, 'fishrod', '釣り竿・切符5', '買う', () => { if (pay(5)) { this.give('fishrod', 1); ws('coin', { gap: 0 }); } again(); }, tk() < 5);
                const book = st.fishBook || {}, all = [].concat(...Object.values(FISH)), got = all.filter(n => book[n]);
                box.appendChild(mk('small', '', `魚の本 ${got.length}/${all.length}`));
                box.appendChild(mk('p', 'ws-note', got.length ? got.map(n => `${n} ${book[n]}`).join('・') : 'まだ1ぴきも書いていない'));
            } else if (k === 'teacher') {
                box.appendChild(mk('small', '', '古い文字を読む'));
                const has = MEMS.filter(id => p.inv[id] > 0);
                if (!has.length) box.appendChild(mk('p', 'ws-note', '読める物を持っていない'));
                has.forEach(id => this.row(box, id, ITEMS[id].name, '読む', () => this.dialog(ITEMS[id].name, `${ITEMS[id].mem}。\n${READ[id]}`, [['とじる', () => {}]])));
            }
        },

        // ---------------- 毎こま ----------------
        lifeFrame(dt) {
            const st = this.st, p = st.p, f = st.fish;
            if (f) {
                if (Math.hypot(f.x - p.x, f.y - p.y) > 9 || this.held() !== 'fishrod' || this.tileAt(f.x, f.y + 0.3) !== T.WATER) st.fish = null;
                else if (f.bite > 0) { if ((f.bite -= dt) <= 0) { st.fish = null; this.toast('逃げられた'); } }
                else if ((f.wait -= dt) <= 0) { f.bite = 0.9; ws('bite', { gap: 0 }, f.x); this.mark('surprise'); }
            }
            if ((st.cropT = (st.cropT || 0) - dt) <= 0) { st.cropT = 2; for (const i in st.crops || {}) if (st.w.t[i] !== T.CROP) delete st.crops[i]; }
        },
        lifeDraw(c, ox, oy, S, s, now, x0, y0, x1, y1) {
            const st = this.st;
            for (const i in st.crops || {}) {
                const x = i % G.W, y = Math.floor(i / G.W); if (x < x0 - 1 || x > x1 + 1 || y < y0 - 1 || y > y1 + 1) continue;
                const cr = st.crops[i], K = CROPS[cr.k], k = clamp(cr.d / K.days, 0, 1), px = ox + x * S, py = oy + (y + 1) * S, h = (5 + k * 9) * s;
                c.fillStyle = A.C.green[3]; c.fillRect(px + 7 * s, py - h, 2 * s, h); c.fillStyle = A.C.green[1]; c.fillRect(px + 3 * s, py - h * 0.55, 4 * s, 2 * s); c.fillRect(px + 9 * s, py - h * 0.8, 4 * s, 2 * s); if (k > 0.4) { c.fillRect(px + 2 * s, py - h * 0.3, 5 * s, 2 * s); c.fillRect(px + 9 * s, py - h * 0.45, 5 * s, 2 * s); }
                if (k >= 1) { const img = A.icon(K.out), sway = Math.sin(now * 2 + x) * s * 0.5; c.drawImage(img, px + 2 * s + sway, py - 17 * s, 12 * s, 12 * s); }
            }
            const f = st.fish; if (f) {
                const p = st.p, hx = ox + (p.x + p.face * 0.9) * S, hy = oy + (p.y - 1.6) * S, bx = ox + f.x * S, by = oy + (f.y + (f.bite > 0 ? 0.35 : Math.sin(now * 3) * 0.06)) * S;
                c.strokeStyle = 'rgba(241,234,219,0.8)'; c.lineWidth = Math.max(1, s * 0.6); c.beginPath(); c.moveTo(hx, hy); c.quadraticCurveTo((hx + bx) / 2, Math.max(hy, by) + S * 0.6, bx, by); c.stroke();
                c.fillStyle = A.C.shu; c.fillRect(bx - 2 * s, by - 2 * s, 4 * s, 2 * s); c.fillStyle = A.C.paper[0]; c.fillRect(bx - 2 * s, by, 4 * s, 2 * s);
                if (f.bite > 0) { c.strokeStyle = 'rgba(241,234,219,0.9)'; c.beginPath(); c.arc(bx, by + s, (4 + (0.9 - f.bite) * 10) * s, 0, 7); c.stroke(); }
            }
        },
        // 🌧 雨（峰では雪）: 空が見える所だけ
        rainDraw(c, v, ph, now) {
            const st = this.st; if (st.wx !== 'rain') return; const cv = this.el.cv, S = this.S;
            for (let i = 0; i < 120; i++) {
                const x = (A.hash(i, 11) * cv.width + now * (i % 3 + 1) * 13) % cv.width, y = (A.hash(i, 5) * cv.height + now * 520 * (0.8 + A.hash(i, 2) * 0.4)) % cv.height;
                const tx = Math.floor(v.x0 + x / S), ty = Math.floor(v.y0 + y / S); if (tx < 0 || tx >= G.W || ty >= (st.w.surf[tx] || 0) || ty < 30) continue;
                if (G.biome(tx) === 'peak') { c.fillStyle = 'rgba(246,242,234,0.8)'; c.fillRect(x + Math.sin(now * 2 + i) * 6, (y * 0.25 + i * 7) % cv.height, 3, 3); }
                else { c.fillStyle = 'rgba(149,163,174,0.55)'; c.fillRect(x, y, 1.5, 10); }
            }
        },
        saveLife() { const st = this.st; return { crops: st.crops || {}, fishN: st.fishN || 0, fishBook: st.fishBook || {}, wx: st.wx || 'sun', read: st.read || {} }; },
        loadLife(o) { const st = this.st; st.crops = o.crops || {}; st.fishN = o.fishN || 0; st.fishBook = o.fishBook || {}; st.wx = o.wx || 'sun'; st.read = o.read || {}; }
    });
})();
