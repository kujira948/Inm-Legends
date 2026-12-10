// =====================================================================
// 🪢 わすれ野 2段め（2026-12-10）: 部屋と住人5人・切符で売り買い・お守り・地図・帰り糸・線路が直る・水の中の空気の泡
//   wasure.js の Wasure に足す
//   部屋: かべで囲まれて広さ24〜200マス・扉1つ・明かり・寝床。住人は1部屋に1人。初めは名前も仕事も忘れている
// =====================================================================
(function () {
    'use strict';
    const WS = window.Wasure, D = window.WasureData, G = window.WasureGen, A = window.WasureArt;
    const { T, TILES, ITEMS, BOSSES, RESIDENTS, CHARMS } = D;
    const ws = (k, o) => { try { if (window.SoundManager) SoundManager.sfx('ws', k, Object.assign({ gap: 50 }, o || {})); } catch (e) {} };
    const ORDER = ['seller', 'smith', 'sewer', 'mapper', 'conductor', 'gardener', 'fisher', 'teacher'];
    // 物売りが買う物: [何こで, 切符何まい]
    const SELL = { wood: [10, 1], stone: [10, 1], dirt: [20, 1], sand: [12, 1], coal: [5, 1], cuore: [4, 1], copper: [2, 1], ironore: [3, 1], iron: [1, 1], quartz: [2, 1], amber: [1, 2], glass: [1, 1], sap: [2, 1], mush: [4, 1], reed: [6, 1], clay: [8, 1], fogball: [1, 1], glassbit: [2, 1], gear: [1, 1], spring: [1, 1], rust: [2, 1], leather: [1, 1] };
    const STOCK = [['torch', 4, 2], ['mush', 3, 2], ['salve', 1, 4], ['arrow', 20, 3], ['fabric', 1, 3], ['glass', 1, 4], ['sap', 2, 3], ['bamboo', 3, 2], ['thread', 4, 3], ['shard', 2, 2], ['leather', 1, 4], ['reed', 4, 2]];
    const DECO = [['ribbon', '赤いひも'], ['flower', '花'], ['bellD', '小さな鈴']];
    const mk = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
    const icon = (id) => { const cv = document.createElement('canvas'); cv.width = 16; cv.height = 16; cv.getContext('2d').drawImage(A.icon(id), 0, 0); return cv; };

    Object.assign(WS, {
        // ---------------- 部屋 ----------------
        // 寝床から広げて、閉じた部屋か見る（扉は外とのさかい）
        findRoom(bed) {
            const t = this.st.w.t, W = G.W, seen = new Set([bed]), q = [bed]; let door = 0, torch = 0;
            while (q.length) {
                const i = q.pop(), x = i % W; if (seen.size > 200) return { ok: false, open: 1, size: seen.size };
                if (t[i] === T.TORCH) torch++;
                for (const j of [i - 1, i + 1, i - W, i + W]) {
                    if (j < 0 || j >= t.length || Math.abs((j % W) - x) > 1) return { ok: false, open: 1, size: seen.size };
                    if (seen.has(j)) continue; const u = t[j];
                    if (u === T.DOOR || u === T.DOOR_OPEN) { door = 1; continue; }
                    if (TILES[u] && TILES[u].solid) continue;
                    if (u === T.WATER) return { ok: false, open: 1, size: seen.size };
                    seen.add(j); q.push(j);
                }
            }
            const ok = seen.size >= 24 && door && torch > 0;
            return { ok, size: seen.size, door, torch };
        },
        rooms() { const st = this.st, out = []; for (const i of st.w.placed) if (st.w.t[i] === T.BED) { const r = this.findRoom(i); if (r.ok) out.push(i); } return out; },
        resWhen(k) {
            const st = this.st;
            if (k === 'seller') return true;
            if (k === 'smith') return (st.got.iron || 0) >= 20;
            if (k === 'sewer') return !!st.beaten.wheel;
            if (k === 'mapper') return Object.keys(st.areas).length >= 4;
            if (k === 'conductor') return !!st.beaten.train;
            return false;
        },
        // 3秒ごと: 部屋を数えて、空いた部屋に住人が来る
        townRooms() {
            const st = this.st, R = this.rooms(), before = st.roomN || 0; st.roomN = R.length;
            if (st.roomN > before) { ws('room', { gap: 0 }); if (st.pal.curl <= 0) st.pal.vy = -10; this.mark('note'); this.toast('部屋ができた'); }
            for (const k in st.res) { const r = st.res[k]; if (r.bed != null && !R.includes(r.bed)) r.bed = null; }
            for (const k of ORDER) {
                const used = Object.values(st.res).map(r => r.bed), free = R.find(i => !used.includes(i));
                if (free == null) break;
                if (st.res[k] && st.res[k].bed == null) { st.res[k].bed = free; continue; }
                if (!st.res[k] && this.resWhen(k)) { st.res[k] = { bed: free, mem: false }; this.toast('知らない人が部屋に来た'); this.mark('surprise'); ws('door', { gap: 0 }); }
            }
        },
        // 1秒ごと: 場所を見た・線路が直る・部屋
        townTick() {
            const st = this.st, p = st.p, x = Math.floor(p.x);
            const ar = p.y >= 199 ? 'white' : p.y >= 158 ? 'town' : p.y < 31 && x >= 388 ? 'garden' : p.y > 111 ? 'stone' : p.y > (st.w.surf[x] || 70) + 12 ? 'roots' : G.biome(x);
            if (!st.areas[ar]) { st.areas[ar] = 1; if (Object.keys(st.areas).length > 1) this.toast(G.AREA_JP[ar]); this.renderGoal(); }
            // 地図: 見た所（4マスごと）
            const cx = Math.floor(p.x / 4), cy = Math.floor(p.y / 4), CW = G.W / 4, CH = G.H / 4;
            for (let dy = -3; dy <= 3; dy++) for (let dx = -4; dx <= 4; dx++) { const X = cx + dx, Y = cy + dy; if (X >= 0 && Y >= 0 && X < CW && Y < CH) st.seen[Y * CW + X] = 1; }
            for (const k in st.w.sites) { const a = st.w.sites[k].a; if (p.x >= a.x0 - 3 && p.x <= a.x1 + 3 && p.y >= a.y0 - 3 && p.y <= a.y1 + 3) st.visit[k] = 1; }
            // 線路は20秒で直る
            for (const i in st.railDug) if (st.play - st.railDug[i] > 20) { if (st.w.t[i] === T.AIR) st.w.t[i] = T.RAIL; delete st.railDug[i]; }
            if ((st.roomT = (st.roomT || 0) - 1) <= 0) { st.roomT = 3; this.townRooms(); }
        },
        // 毎こま: 水の中の空気の泡（湖の底）
        townFrame(dt) {
            const st = this.st, p = st.p, S = st.w.sites.ship; if (!S) return;
            st.bubT = st.bubT || {};
            S.bubbles.forEach(([x, y], i) => { if ((st.bubT[i] || 0) > 0) { st.bubT[i] -= dt; return; } if (Math.abs(p.x - x - 0.5) < 1 && Math.abs(p.y - 0.9 - y) < 1.4) { st.bubT[i] = 10; p.air = this.maxAir(); ws('bubble', { gap: 0 }); } });
        },
        onNewDay() { this.st.stock = null; },
        stock() {
            const st = this.st; if (st.stock && st.stock.d === st.day) return st.stock.L;
            const R = G.rng((st.w.seed ^ Math.imul(st.day, 2654435761)) >>> 0), L = STOCK.slice().sort(() => R() - 0.5).slice(0, 4).map(([id, n, c]) => ({ id, n, c, left: 3 }));
            st.stock = { d: st.day, L }; return L;
        },

        // ---------------- 住人 ----------------
        resPos(k) { const r = this.st.res[k]; if (!r || r.bed == null) return null; const W = G.W; return { x: (r.bed % W) + (k.length % 2 ? 1.6 : -0.6), y: Math.floor(r.bed / W) + 1 }; },
        useResident(a) {
            const st = this.st; for (const k in st.res) { const q = this.resPos(k); if (q && Math.abs(a.fx - q.x) < 0.8 && a.fy < q.y + 0.2 && a.fy > q.y - 1.9) { this.talk(k); return true; } }
            return false;
        },
        talk(k) {
            const st = this.st, r = st.res[k], R = RESIDENTS[k]; ws('talk', { gap: 0 });
            if (!r.mem) {
                const has = (st.p.inv[R.item] || 0) > 0;
                this.dialog('知らない人', `名前も仕事も忘れている。\n${ITEMS[R.item].name}を見せたら、思い出すかもしれない。`, has ? [['わたす', () => { this.take(R.item, 1); r.mem = true; ws('remember', { gap: 0 }); this.mark('thanks'); this.toast(`${R.name}だったことを思い出した`); this.save(); }], ['とじる', () => {}]] : [['とじる', () => {}]]);
                return;
            }
            this.openShop(k);
        },
        shopHead(title) { const P0 = this.el.panel; P0.innerHTML = ''; P0.hidden = false; const head = mk('div', 'ws-phead'); head.appendChild(mk('b', '', title)); const x = mk('button', '', 'とじる'); x.onclick = () => this.closePanel(); head.appendChild(x); P0.appendChild(head); const tk = mk('p', 'ws-note', `切符 ${this.st.p.inv.ticket || 0}まい`); P0.appendChild(tk); return P0; },
        row(box, id, label, btn, fn, dis) { const r = mk('div', 'ws-recipe' + (dis ? '' : ' ok')); r.appendChild(icon(id)); r.appendChild(mk('span', 'ws-rn', label)); const b = mk('button', '', btn); b.disabled = !!dis; b.onclick = fn; r.appendChild(b); box.appendChild(r); },
        openShop(k) {
            const st = this.st, R = RESIDENTS[k], p = st.p; this.panel = 'shop'; this.shopK = k;
            const P0 = this.shopHead(R.name), box = mk('div', 'ws-make'), again = () => { this.renderBar(); this.openShop(k); };
            const pay = (n) => this.take('ticket', n);
            if (k === 'seller') {
                box.appendChild(mk('small', '', '今日の品'));
                this.stock().forEach(o => this.row(box, o.id, `${ITEMS[o.id].name} ${o.n}こ・切符${o.c}`, '買う', () => { if (o.left > 0 && pay(o.c)) { o.left--; this.give(o.id, o.n); ws('coin', { gap: 0 }); } again(); }, !o.left || (p.inv.ticket || 0) < o.c));
                box.appendChild(mk('small', '', '買い取り'));
                Object.keys(SELL).filter(id => (p.inv[id] || 0) >= SELL[id][0]).forEach(id => { const [n, c] = SELL[id]; this.row(box, id, `${ITEMS[id].name} ${n}こ → 切符${c}`, '売る', () => { if (this.take(id, n)) { this.give('ticket', c); ws('coin', { gap: 0 }); } again(); }); });
            } else if (k === 'smith') {
                box.appendChild(mk('small', '', '武器を強くする。3回まで'));
                Object.keys(p.inv).filter(id => ITEMS[id] && ITEMS[id].weapon && p.inv[id] > 0).forEach(id => { const lv = st.up[id] || 0, iron = 3 * (lv + 1), tk = 5 * (lv + 1); this.row(box, id, lv >= 3 ? `${ITEMS[id].name}・これ以上は強くならない` : `${ITEMS[id].name}+${lv}・鉄${iron}・切符${tk}`, '強くする', () => { if (lv < 3 && (p.inv.iron || 0) >= iron && (p.inv.ticket || 0) >= tk) { this.take('iron', iron); pay(tk); st.up[id] = lv + 1; ws('craft', { gap: 0 }); this.toast(`${ITEMS[id].name}が強くなった`); } again(); }, lv >= 3 || (p.inv.iron || 0) < iron || (p.inv.ticket || 0) < tk); });
            } else if (k === 'sewer') {
                this.row(box, 'returnthread', '帰り糸・切符3', '買う', () => { if (pay(3)) { this.give('returnthread', 1); ws('coin', { gap: 0 }); } again(); }, (p.inv.ticket || 0) < 3);
                box.appendChild(mk('small', '', `${st.pal.s.name}のかざり・布2`));
                DECO.forEach(([d, nm]) => this.row(box, 'fabric', nm + (st.pal.s.deco === d ? '・つけている' : ''), st.pal.s.deco === d ? '外す' : 'つける', () => { if (st.pal.s.deco === d) st.pal.s.deco = null; else if (this.take('fabric', 2)) { st.pal.s.deco = d; this.mark('note'); } again(); }, st.pal.s.deco !== d && (p.inv.fabric || 0) < 2));
            } else if (k === 'mapper') {
                this.row(box, 'smearmap', '地図を見る。宝の箱にしるしがつく', '見る', () => this.openMap());
            } else if (k === 'conductor') {
                box.appendChild(mk('small', '', '線路で行く。切符2'));
                const dest = [['home', '寝床']].concat(Object.keys(st.visit).map(s => [s, BOSSES[s].place]));
                dest.forEach(([s, nm]) => this.row(box, 'punch', nm, '行く', () => { if ((p.inv.ticket || 0) < 2) return; if (this.travel(s)) { pay(2); this.closePanel(); } }, (p.inv.ticket || 0) < 2 || (s === 'home' && st.bed == null)));
            } else if (this.shop3) this.shop3(k, box, again, pay);
            P0.appendChild(box);
        },
        travel(s) {
            const st = this.st, p = st.p; if (st.boss) { this.toast('戦っていると使えない'); return false; }
            let x, y; if (s === 'home') { if (st.bed == null) return false; x = st.bed % G.W + 0.5; y = Math.floor(st.bed / G.W) + 1; }
            else { const S = st.w.sites[s], i = S.altar; x = i % G.W + 0.5 - 2; y = Math.floor(i / G.W) + 1; }
            p.x = x; p.y = y; p.vx = p.vy = 0; p.peak = y; st.pal.x = x - 1; st.pal.y = y; st.foes = []; ws('morning', { gap: 0 });
            const v = this.view(); this.cam.x = Math.max(0, Math.min(G.W - v.w, p.x - v.w / 2)); this.cam.y = Math.max(0, Math.min(G.H - v.h, p.y - 1 - v.h / 2)); this.lightT = 0;
            return true;
        },
        // 帰り糸: 家の寝床へもどる。戦っていると使えない
        goHome() {
            const st = this.st, p = st.p;
            if (st.boss || st.foes.some(f => !f.die && Math.abs(f.x - p.x) < 8 && Math.abs(f.y - p.y) < 6)) { this.toast('戦っていると使えない'); return; }
            if (st.bed == null) { this.toast('寝床がない'); return; }
            if (this.take('returnthread', 1)) { this.travel('home'); this.toast('糸をたどって帰った'); }
        },

        // ---------------- お守り ----------------
        toggleCharm(id) {
            const p = this.st.p; p.charms = p.charms || [];
            const i = p.charms.indexOf(id); if (i >= 0) { p.charms.splice(i, 1); return true; }
            if (p.charms.length >= 3) { this.toast('お守りは3つまで'); return false; }
            p.charms.push(id); ws('keepsake', { gap: 0 }); this.toast(CHARMS[id].text); return true;
        },

        // ---------------- 地図 ----------------
        openMap() {
            const st = this.st, P0 = this.el.panel; this.panel = 'map'; P0.innerHTML = ''; P0.hidden = false;
            const head = mk('div', 'ws-phead'); head.appendChild(mk('b', '', '地図')); const x = mk('button', '', 'とじる'); x.onclick = () => this.closePanel(); head.appendChild(x); P0.appendChild(head);
            const cv = mk('canvas', 'ws-map'); cv.width = G.W; cv.height = G.H; const c = cv.getContext('2d'), t = st.w.t, CW = G.W / 4;
            const im = c.createImageData(G.W, G.H), d = im.data;
            const col = (v) => v === T.WATER ? [149, 163, 174] : v === T.AIR || !TILES[v] ? null : TILES[v].tree ? [118, 134, 111] : v === T.SAND ? [200, 178, 122] : v === T.SNOW ? [241, 234, 219] : v === T.THICK ? [95, 59, 42] : v === T.OLDWALL ? [61, 58, 54] : TILES[v].ore ? [224, 163, 58] : TILES[v].solid ? [107, 122, 135] : [160, 138, 86];
            for (let y = 0; y < G.H; y++) for (let xx = 0; xx < G.W; xx++) {
                const o = (y * G.W + xx) * 4; if (!st.seen[Math.floor(y / 4) * CW + Math.floor(xx / 4)]) { d[o] = 39; d[o + 1] = 37; d[o + 2] = 31; d[o + 3] = 255; continue; }
                const k = col(t[G.idx(xx, y)]) || (y < st.w.surf[xx] ? [195, 204, 211] : [94, 87, 71]); d[o] = k[0]; d[o + 1] = k[1]; d[o + 2] = k[2]; d[o + 3] = 255;
            }
            c.putImageData(im, 0, 0);
            const dot = (xx, y, cl, r) => { c.fillStyle = cl; c.fillRect(Math.round(xx) - r, Math.round(y) - r, r * 2 + 1, r * 2 + 1); };
            for (const k in st.w.sites) { const i = st.w.sites[k].altar, sx = i % G.W, sy = Math.floor(i / G.W); if (st.seen[Math.floor(sy / 4) * CW + Math.floor(sx / 4)]) dot(sx, sy, st.beaten[k] ? '#9fae94' : '#c8553d', 2); }
            // 宝のしるし（地図かきか、迷わない鈴）
            if ((st.res.mapper && st.res.mapper.mem) || (st.p.charms || []).includes('bellc')) for (const i in st.w.loot) { const b = st.chests[i]; if (b && Object.keys(b).length) dot(i % G.W, Math.floor(i / G.W), '#e0a33a', 1); }
            if (st.bed != null) dot(st.bed % G.W, Math.floor(st.bed / G.W), '#f1eadb', 2);
            dot(st.p.x, st.p.y - 1, '#f1eadb', 2); dot(st.pal.x, st.pal.y - 0.5, (D.PAL_COLORS[st.pal.s.color] || D.PAL_COLORS[0]).body, 1);
            P0.appendChild(cv);
            P0.appendChild(mk('p', 'ws-note', '赤は大わすれの台。白は自分と寝床' + ((st.res.mapper && st.res.mapper.mem) || (st.p.charms || []).includes('bellc') ? '。黄は宝の箱' : '')));
        },

        // ---------------- かく ----------------
        drawTown(c, ox, oy, S, s, now) {
            const st = this.st;
            for (const k in st.res) { const q = this.resPos(k); if (!q) continue; A.drawResident(c, ox + q.x * S, oy + q.y * S, s, k, st.res[k].mem, now); }
            const B = st.w.sites.ship; if (B) { st.bubT = st.bubT || {}; B.bubbles.forEach(([x, y], i) => { if ((st.bubT[i] || 0) > 0) return; const px = ox + (x + 0.5) * S, py = oy + (y + 0.5) * S + Math.sin(now * 2 + i) * s * 2; if (px < -S || py < -S || px > this.el.cv.width + S || py > this.el.cv.height + S) return; c.strokeStyle = 'rgba(241,234,219,0.85)'; c.lineWidth = s; c.beginPath(); c.arc(px, py, 5 * s, 0, 7); c.stroke(); c.fillStyle = 'rgba(241,234,219,0.35)'; c.fillRect(px - 2 * s, py - 3 * s, 2 * s, 2 * s); }); }
        }
    });
    WS.SELL = SELL;
})();
