// =====================================================================
// 🪢 わすれ野（2026-12-10・1段め・管理者だけに公開）: なんでも忘れてしまう土地を、ぜんぶ覚えてくれる相棒といっしょに掘り進む
//   設計: docs/WASURENO.md。土地は wasure-gen.js・相棒の覚える仕組みは wasure-pal.js・表は wasure-data.js・絵は wasure-art.js
//   1段め: 草地と根の層（横240）・毒の霧・ふた・口おおい・霧玉・掘る・置く・作る・箱・寝床・昼と夜・忘れる夜・わすれもの4つ・相棒（札10・合図・覚える1〜6・手帳）
//   画面はゆらさない・寄せない。出る数字はなし（体力は紐の長さ）
// =====================================================================
(function () {
    'use strict';
    const D = window.WasureData, G = window.WasureGen, P = window.WasurePal, A = window.WasureArt;
    const { T, TILES, ITEMS, RECIPES, FOES, TIME, TEXT, GOALS } = D;
    const SAVE = 'inamu_wasure', GRAV = 50, JUMP_V = Math.sqrt(2 * GRAV * 3.4), PAL_JUMP = Math.sqrt(2 * GRAV * 4.2), WALK = 7, REACH = 5;
    // 🔊 わすれ野の音: 離れた所の音は左右にふって小さく。画面の外は鳴らさない
    const ws = (k, o, x) => { try { if (!window.SoundManager) return; const W = window.Wasure, p = W && W.st && W.st.p; let pan = 0; if (x != null && p) { const d = x - p.x; if (Math.abs(d) > 30) return; pan = clamp(d / 20, -0.8, 0.8); } SoundManager.sfx('ws', k, Object.assign({ gap: 50, pan }, o || {})); } catch (e) {} };
    // 掘る・こわす音は、相手の材でかえる
    const mat = (v) => { const d = TILES[v] || {}; return d.tree || v === T.TRUNK ? 'Wood' : d.ore ? 'Ore' : d.tier >= 1 || v === T.STONE ? 'Stone' : 'Dirt'; };
    const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
    const solidV = v => !!(TILES[v] && TILES[v].solid);
    const isTool = id => !!(ITEMS[id] && (ITEMS[id].tool || ITEMS[id].weapon || ITEMS[id].mask));

    const WS = {
        el: {}, st: null, raf: 0, keys: {}, mouse: { x: 0, y: 0, l: false }, S: 48, cam: { x: 0, y: 0 },
        isOpen() { return !!(this.el.root && !this.el.root.hidden); },
        activityKey() { return 'wasure'; },
        hasSave() { try { return !!localStorage.getItem(SAVE); } catch (e) { return false; } },
        homeRecords() {
            let d = null; try { d = JSON.parse(localStorage.getItem(SAVE) || 'null'); } catch (e) {}
            if (!d) return [['相棒', 'まだ会っていない']];
            return [['日', `${d.day}日目`], ['相棒', d.pal && d.pal.s ? d.pal.s.name : 'コト'], ['結び目', `${d.pal && d.pal.s ? d.pal.s.knots.length : 0}こ`], ['思い出させた', `${(d.stats && d.stats.rem) || 0}`]];
        },

        // ---------------- 画面 ----------------
        init() {
            const root = document.createElement('div'); root.id = 'ws-root'; root.className = 'mg-root'; root.hidden = true;
            root.innerHTML = `
                <canvas id="ws-cv"></canvas>
                <div class="ws-top"><div id="ws-goal" title="押すと消える"></div><button id="ws-help" title="遊び方">？</button><button id="ws-home">ホーム</button></div>
                <div id="ws-toast"></div>
                <div id="ws-bar"></div>
                <div id="ws-pad"><div class="ws-stick"><i></i></div><div class="ws-pbtn"><button data-k="pal">相棒</button><button data-k="inv">持ち物</button><button data-k="dodge">よける</button><button data-k="jump">跳ぶ</button></div></div>
                <div id="ws-panel" class="ws-paper" hidden></div>
                <div id="ws-dlg" class="ws-paper" hidden></div>
                <div id="ws-turn">横にしてください</div>`;
            document.body.appendChild(root);
            const $ = id => root.querySelector('#' + id);
            this.el = { root, cv: $('ws-cv'), goal: $('ws-goal'), toast: $('ws-toast'), bar: $('ws-bar'), pad: $('ws-pad'), panel: $('ws-panel'), dlg: $('ws-dlg') };
            this.ctx = this.el.cv.getContext('2d');
            $('ws-home').onclick = () => this.close();
            $('ws-help').onclick = () => this.dialog('わすれ野', TEXT.how, [['とじる', () => {}]]);
            this.el.goal.onclick = () => { if (this.st) { this.st.goalOff = true; this.renderGoal(); } };
            // ⌨
            const KEY = { KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', Space: 'jump', KeyW: 'jump', ArrowUp: 'jump', KeyS: 'down', ArrowDown: 'down', ShiftLeft: 'dodge', ShiftRight: 'dodge' };
            window.addEventListener('keydown', e => {
                if (!this.isOpen() || !this.st) return;
                if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
                if (e.code === 'Escape') { this.closePanel(); e.preventDefault(); return; }
                if (e.code === 'KeyE') { this.panel === 'inv' ? this.closePanel() : this.openInv(); e.preventDefault(); return; }
                if (e.code === 'KeyQ') { this.panel === 'sig' ? this.closePanel() : this.openSig(); e.preventDefault(); return; }
                const dg = /^Digit([0-9])$/.exec(e.code); if (dg) { this.st.sel = (+dg[1] + 9) % 10; this.renderBar(); e.preventDefault(); return; }
                const k = KEY[e.code]; if (!k) return; e.preventDefault(); this.keys[k] = true;
            });
            window.addEventListener('keyup', e => { const k = KEY[e.code]; if (k) this.keys[k] = false; });
            window.addEventListener('blur', () => { this.keys = {}; this.mouse.l = false; });
            // 🖱 左で掘る・攻撃・右で置く・開く。スマホは押した所で（置く物を持っていれば置く）
            const cv = this.el.cv;
            const aim = e => { const r = cv.getBoundingClientRect(); this.mouse.x = e.clientX - r.left; this.mouse.y = e.clientY - r.top; };
            cv.addEventListener('pointermove', aim);
            cv.addEventListener('pointerdown', e => {
                if (!this.st || this.panel) return; aim(e); e.preventDefault();
                if (e.pointerType === 'touch') { const it = this.held(); if (it && ITEMS[it].place != null) this.use(); else if (this.hitPal()) this.openSig(); else this.mouse.l = true; return; }
                if (e.button === 2) { if (this.hitPal()) this.openSig(); else this.use(); } else if (e.button === 0) this.mouse.l = true;
            });
            const up = () => { this.mouse.l = false; }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('pointerleave', up);
            cv.addEventListener('contextmenu', e => e.preventDefault());
            cv.addEventListener('wheel', e => { if (!this.st) return; e.preventDefault(); this.st.sel = (this.st.sel + (e.deltaY > 0 ? 1 : 9)) % 10; this.renderBar(); }, { passive: false });
            // 📱 左の輪と右のボタン
            const stick = root.querySelector('.ws-stick'), knob = stick.querySelector('i'); let sid = null;
            const sm = e => { const r = stick.getBoundingClientRect(), dx = (e.clientX - r.left - r.width / 2) / (r.width / 2), dy = (e.clientY - r.top - r.height / 2) / (r.height / 2); this.keys.left = dx < -0.3; this.keys.right = dx > 0.3; this.keys.down = dy > 0.6; knob.style.transform = `translate(${clamp(dx, -1, 1) * 24}px, ${clamp(dy, -1, 1) * 24}px)`; };
            stick.addEventListener('pointerdown', e => { sid = e.pointerId; stick.setPointerCapture(sid); sm(e); e.preventDefault(); });
            stick.addEventListener('pointermove', e => { if (e.pointerId === sid) sm(e); });
            const se = e => { if (e.pointerId !== sid) return; sid = null; this.keys.left = this.keys.right = this.keys.down = false; knob.style.transform = ''; };
            stick.addEventListener('pointerup', se); stick.addEventListener('pointercancel', se);
            root.querySelectorAll('.ws-pbtn button').forEach(b => {
                const k = b.dataset.k;
                b.addEventListener('pointerdown', e => { e.preventDefault(); if (k === 'inv') this.panel === 'inv' ? this.closePanel() : this.openInv(); else if (k === 'pal') this.panel === 'sig' ? this.closePanel() : this.openSig(); else this.keys[k] = true; });
                const off = () => { if (k === 'jump' || k === 'dodge') this.keys[k] = false; }; b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('pointerleave', off);
            });
            window.addEventListener('resize', () => { if (this.isOpen()) this.layout(); });
            document.addEventListener('visibilitychange', () => { if (document.hidden && this.st) this.save(); });
        },
        layout() {
            const cv = this.el.cv, w = window.innerWidth, h = window.innerHeight;
            cv.width = w; cv.height = h;
            this.S = h >= 640 && w >= 1000 ? 48 : 32; // 机は3倍・スマホは2倍
            this.touch = window.matchMedia && matchMedia('(pointer: coarse)').matches;
            this.el.pad.hidden = !this.touch;
            this.lightT = 0;
        },
        open(fresh) {
            if (!this.el.root) this.init();
            if (window.closeOtherGames) closeOtherGames(this);
            this.el.root.hidden = false; this.layout();
            this.panel = null; this.el.panel.hidden = true; this.el.dlg.hidden = true;
            if (fresh || !this.load()) this.wake();
            { const v = this.view(), p = this.st.p; this.cam.x = clamp(p.x - v.w / 2, 0, G.W - v.w); this.cam.y = clamp(p.y - 1 - v.h / 2, 0, G.H - v.h); this.lightT = 0; }
            this.renderBar(); this.renderGoal();
            cancelAnimationFrame(this.raf); this.last = performance.now(); this.saveT = 0;
            const loop = now => { this.raf = requestAnimationFrame(loop); const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000)); this.last = now; if (this.st && !this.paused()) this.update(dt); if (!window.Gfx || Gfx.drawNow(this)) this.draw(); };
            this.raf = requestAnimationFrame(loop);
        },
        close() {
            if (this.st) this.save();
            cancelAnimationFrame(this.raf); this.raf = 0; this.keys = {}; this.mouse.l = false;
            if (this.el.root) this.el.root.hidden = true;
            if (window.Hub && Hub.current === 'wasure') Hub.renderRecords();
        },
        // 🎧 BGM（music.js の BGM.pick が聞く）: 昼は野の歌、霧が来てからと夜は霧の夜
        bgm() { const st = this.st; if (!st || !st.awake) return 'bgm_wsday'; const ph = this.phase(); return ph === 'night' || (ph === 'dusk' && this.fogFront() >= 0) ? 'bgm_wsnight' : 'bgm_wsday'; },
        paused() { return !!this.panel || !this.el.dlg.hidden || !this.st.awake; },

        // ---------------- はじめ ----------------
        newState(seed, name, color) {
            const w = G.gen(seed), p = { x: w.spawn.x, y: w.spawn.y, vx: 0, vy: 0, w: 0.8, h: 1.8, face: 1, onG: false, hp: 100, max: 100, inv: {}, bar: Array(10).fill(null), sel: 0, hurtT: 0, dodgeT: 0, dodgeCD: 0, atkCD: 0, swingT: 0, fogT: 0, clearT: 0, peak: w.spawn.y, slowT: 0 };
            const st = { v: 1, w, day: 1, t: 0, play: 0, p, pal: { s: P.create(name, color), x: w.spawn.x - 2, y: w.spawn.y, vx: 0, vy: 0, w: 0.7, h: 0.8, face: 1, onG: false, hp: 60, curl: 0, gone: 0, mark: null, mq: [], mcd: {}, atkCD: 0, lastX: 0, stuckT: 0, offT: 0, wait: false, learn: null, revT: 0, scanT: 0 },
                foes: [], drops: [], fx: [], chests: {}, bed: null, got: {}, made: {}, stats: { rem: 0, deaths: 0 }, goalOff: false, awake: false, fogm: null, fogT: 0, dig: null, pity: {}, hint: null, pointed: {}, lastTorch: null, act: { dig: -9, fight: -9 }, warned: {} };
            st.fogm = G.fogMask(w);
            return st;
        },
        wake() {
            this.st = this.newState((Math.random() * 1e9) >>> 0, 'コト', 0);
            const box = document.createElement('div'), pick = { c: 0 };
            const t = document.createElement('p'); t.textContent = TEXT.wake; t.style.whiteSpace = 'pre-line';
            const nm = document.createElement('input'); nm.type = 'text'; nm.value = 'コト'; nm.maxLength = 8; nm.className = 'ws-name';
            const cols = document.createElement('div'); cols.className = 'ws-cols';
            D.PAL_COLORS.forEach((c, i) => { const b = document.createElement('button'); b.className = 'ws-col' + (i ? '' : ' on'); b.style.background = c.body; b.title = c.name; b.onclick = () => { pick.c = i; cols.querySelectorAll('.ws-col').forEach((x, j) => x.classList.toggle('on', j === i)); }; cols.appendChild(b); });
            box.append(t, nm, cols);
            this.dialog('もやの朝', box, [['目をさます', () => { const s = this.st.pal.s; s.name = nm.value.trim().slice(0, 8) || 'コト'; s.color = pick.c; this.st.awake = true; this.mark('question'); this.toast(`${s.name}が目をさました`); this.save(); }]], true);
        },

        // ---------------- 保存 ----------------
        save() {
            const st = this.st; if (!st || !st.awake) return;
            const o = { v: 1, w: G.encode(st.w), day: st.day, t: Math.round(st.t), play: Math.round(st.play), p: { x: st.p.x, y: st.p.y, hp: st.p.hp, inv: st.p.inv, bar: st.p.bar, sel: st.p.sel }, pal: { s: st.pal.s, x: st.pal.x, y: st.pal.y, hp: st.pal.hp, wait: st.pal.wait }, chests: st.chests, bed: st.bed, got: st.got, made: st.made, stats: st.stats, goalOff: st.goalOff, pity: st.pity, lastTorch: st.lastTorch };
            try { localStorage.setItem(SAVE, JSON.stringify(o)); } catch (e) { this.toast('保存できなかった'); }
            try { if (window.Meta && Meta.flushPlay) Meta.flushPlay(); } catch (e) {}
        },
        load() {
            let o = null; try { o = JSON.parse(localStorage.getItem(SAVE) || 'null'); } catch (e) {}
            if (!o || o.v !== 1 || !o.w) return false;
            const st = this.newState(o.w.seed, 'コト', 0);
            st.w = G.decode(o.w); st.day = o.day || 1; st.t = o.t || 0; st.play = o.play || 0;
            Object.assign(st.p, o.p || {}); st.p.bar = (st.p.bar || []).concat(Array(10).fill(null)).slice(0, 10);
            if (o.pal) { st.pal.s = Object.assign(P.create(), o.pal.s || {}); st.pal.x = o.pal.x; st.pal.y = o.pal.y; st.pal.hp = o.pal.hp == null ? 60 : o.pal.hp; st.pal.wait = !!o.pal.wait; }
            Object.assign(st, { chests: o.chests || {}, bed: o.bed == null ? null : o.bed, got: o.got || {}, made: o.made || {}, stats: Object.assign(st.stats, o.stats || {}), goalOff: !!o.goalOff, pity: o.pity || {}, lastTorch: o.lastTorch == null ? null : o.lastTorch, awake: true });
            st.fogm = G.fogMask(st.w);
            this.st = st; return true;
        },

        // ---------------- 持ち物 ----------------
        held() { const st = this.st; const id = st.p.bar[st.p.sel]; return id && st.p.inv[id] > 0 ? id : null; },
        give(id, n) {
            const st = this.st, p = st.p; if (!id || !n) return;
            p.inv[id] = (p.inv[id] || 0) + n; st.got[id] = (st.got[id] || 0) + n;
            if (!p.bar.includes(id)) { const i = p.bar.indexOf(null); if (i >= 0) p.bar[i] = id; }
            this.renderBar(); this.renderGoal();
        },
        take(id, n) { const p = this.st.p; if ((p.inv[id] || 0) < n) return false; p.inv[id] -= n; if (p.inv[id] <= 0) { delete p.inv[id]; const i = p.bar.indexOf(id); if (i >= 0) p.bar[i] = null; } this.renderBar(); return true; },
        bestTool() { let b = D.HAND; for (const id in this.st.p.inv) { const t = ITEMS[id] && ITEMS[id].tool; if (t && t.power > b.power) b = t; } return b; },
        weapon() { let d = D.HAND.dmg; for (const id in this.st.p.inv) { const w = ITEMS[id] && ITEMS[id].weapon; if (w && w > d) d = w; } return d; },
        endure() { return this.st.p.inv.mask ? ITEMS.mask.mask : TIME.ENDURE; },

        // ---------------- 時間 ----------------
        dayLen() { return this.st.day === 1 ? TIME.DAY1 : TIME.DAY; },
        phase() { const t = this.st.t, d = this.dayLen(); return t < TIME.MORN && this.st.day > 1 ? 'morn' : t < d ? 'day' : t < d + TIME.DUSK ? 'dusk' : 'night'; },
        fogFront() { const t = this.st.t, d = this.dayLen(); if (t < d) return -1; if (t >= d + TIME.DUSK) return 999; return (t - d) * TIME.FOG_SPEED * (this.st.day === 1 ? 0.5 : 1); }, // 両はしから寄ってくる（1日目は半分の速さ）
        fogCover(x) { const k = this.fogFront(); return k >= 999 || (k >= 0 && (x < k || x > G.W - 1 - k)); },
        fogAt(x, y) { const st = this.st; x = Math.floor(x); y = Math.floor(y); if (!st.fogm || x < 0 || y < 0 || x >= G.W || y >= G.H) return false; return !!st.fogm[G.idx(x, y)] && this.fogCover(x); },
        newDay(slept) {
            const st = this.st; st.day++; st.t = 0;
            const v = this.view(); const back = G.forget(st.w, slept ? null : { x0: Math.floor(v.x0), y0: Math.floor(v.y0), x1: Math.ceil(v.x1), y1: Math.ceil(v.y1) });
            if (back.length) { this.mark('question'); this.toast(TEXT.forgot); }
            for (let k = 0; k < 8; k++) { const x = 4 + Math.floor(Math.random() * (G.W - 8)); st.drops.push({ x: x + 0.5, y: this.surfY(x), id: 'fogball', n: 1, until: this.dayLen() / 2, bob: Math.random() * 6 }); }
            st.fogm = G.fogMask(st.w); st.warned = {}; this.save();
        },
        surfY(x) { const w = this.st.w; for (let y = 0; y < G.H; y++) if (solidV(w.t[G.idx(x, y)])) return y; return G.H - 1; },

        // ---------------- 動き ----------------
        tileAt(x, y) { x = Math.floor(x); y = Math.floor(y); if (x < 0 || x >= G.W || y >= G.H) return T.BEDROCK; if (y < 0) return T.AIR; return this.st.w.t[G.idx(x, y)]; },
        solidAt(x, y) { return solidV(this.tileAt(x, y)); },
        // 箱の形でぶつかる（x: まん中・y: 足もと）
        move(e, dt, noPlat) {
            e.x += e.vx * dt;
            const hw = e.w / 2;
            for (let y = Math.floor(e.y - e.h + 0.01); y <= Math.floor(e.y - 0.01); y++) {
                if (e.vx > 0 && this.solidAt(e.x + hw, y)) { e.x = Math.floor(e.x + hw) - hw - 0.001; e.hitX = 1; }
                else if (e.vx < 0 && this.solidAt(e.x - hw, y)) { e.x = Math.floor(e.x - hw) + 1 + hw + 0.001; e.hitX = -1; }
            }
            const oy = e.y; e.vy = Math.min(30, e.vy + GRAV * dt * (e.fly ? 0 : 1)); e.y += e.vy * dt; e.onG = false;
            for (let x = Math.floor(e.x - hw + 0.01); x <= Math.floor(e.x + hw - 0.01); x++) {
                const v = this.tileAt(x, e.y);
                if (e.vy >= 0 && (solidV(v) || (TILES[v] && TILES[v].plat && !noPlat && oy <= Math.floor(e.y) + 0.01))) { e.y = Math.floor(e.y); e.vy = 0; e.onG = true; }
                else if (e.vy < 0 && this.solidAt(x, e.y - e.h)) { e.y = Math.floor(e.y - e.h) + 1 + e.h; e.vy = 0; }
            }
            e.x = clamp(e.x, 0.5, G.W - 0.5);
        },
        view() { const S = this.S, w = this.el.cv.width / S, h = this.el.cv.height / S; return { x0: this.cam.x, y0: this.cam.y, x1: this.cam.x + w, y1: this.cam.y + h, w, h }; },
        aimTile() { const S = this.S; return { x: Math.floor(this.cam.x + this.mouse.x / S), y: Math.floor(this.cam.y + this.mouse.y / S), fx: this.cam.x + this.mouse.x / S, fy: this.cam.y + this.mouse.y / S }; },
        inReach(x, y) { const p = this.st.p; return Math.hypot(x + 0.5 - p.x, y + 0.5 - (p.y - 0.9)) <= REACH; },
        hitPal() { const a = this.aimTile(), q = this.st.pal; return Math.abs(a.fx - q.x) < 0.7 && a.fy < q.y + 0.2 && a.fy > q.y - 1.1; },

        update(dt) {
            const st = this.st, p = st.p, k = this.keys;
            st.t += dt; st.play += dt;
            if (st.t >= this.dayLen() + TIME.DUSK + TIME.NIGHT) this.newDay(false);
            const ph = this.phase(), d0 = this.dayLen();
            // 🌫 霧の知らせ（60秒前・30秒前）
            for (const s of [60, 30]) if (st.t >= d0 - s && st.t < d0 && !st.warned[s]) { st.warned[s] = 1; this.mark('fog'); this.toast(TEXT.fogSoon); ws('fogWarn', { gap: 0 }); }
            if (ph === 'dusk' && !st.warned.dusk) { st.warned.dusk = 1; st.fogm = G.fogMask(st.w); }
            if (st.fogDirty && (st.fogT -= dt) <= 0) { st.fogT = 0.3; st.fogDirty = false; st.fogm = G.fogMask(st.w); }
            // 🚶 自分
            p.hurtT = Math.max(0, p.hurtT - dt); p.dodgeT = Math.max(0, p.dodgeT - dt); p.dodgeCD = Math.max(0, p.dodgeCD - dt); p.atkCD = Math.max(0, p.atkCD - dt); p.swingT = Math.max(0, p.swingT - dt); p.slowT = Math.max(0, p.slowT - dt); p.flash = Math.max(0, (p.flash || 0) - dt);
            const sp = WALK * (p.slowT > 0 ? 0.65 : 1);
            const dir = (k.right ? 1 : 0) - (k.left ? 1 : 0);
            if (p.dodgeT > 0) p.vx = p.face * 14;
            else { const tv = dir * sp; p.vx += (tv - p.vx) * Math.min(1, dt * (p.onG ? 18 : 8)); if (dir) p.face = dir; }
            if (k.jump && p.onG) { p.vy = -JUMP_V; p.onG = false; k.jumpHeld = true; ws('jump', { gap: 120 }); }
            if (!k.jump && p.vy < -6) p.vy *= 0.85; // 短く押すと低く
            if (k.dodge && p.dodgeCD <= 0) { k.dodge = false; p.dodgeT = 0.3; p.dodgeCD = 1.2; p.slowT = 0; ws('dodge', { gap: 0 }); }
            const wasG = p.onG; if (!wasG) p.peak = Math.min(p.peak, p.y);
            this.move(p, dt, k.down);
            if (p.onG && !wasG) { const fall = p.y - p.peak; if (fall > 1.5) ws('land', { gap: 100, pitch: fall > 6 ? 0.8 : 1 }); if (fall > 8) this.hurt(Math.round((fall - 8) * 6), null); p.peak = p.y; }
            if (p.onG) p.peak = p.y;
            if (p.onG && Math.abs(p.vx) > 2) { p.stepT = (p.stepT || 0) + dt * Math.abs(p.vx); if (p.stepT > 2.2) { p.stepT = 0; ws('step', { gap: 0, pitch: 0.9 + Math.random() * 0.2 }); } }
            // ⛏ 掘る・⚔ 攻撃（押している間）
            p.digging = false;
            if (this.mouse.l && st.awake) this.act(dt);
            else st.dig = null;
            // 🎁 落ちている物を拾う
            for (let i = st.drops.length - 1; i >= 0; i--) {
                const o = st.drops[i]; if (o.until != null && st.t > o.until && st.t < this.dayLen()) { st.drops.splice(i, 1); continue; }
                const dx = p.x - o.x, dy = (p.y - 0.9) - (o.y - 0.4), dd = Math.hypot(dx, dy);
                if (dd < 2.2) { o.x += dx * dt * 8; o.y += dy * dt * 8; }
                if (dd < 0.7) { if (o.pile) for (const id in o.pile) this.give(id, o.pile[id]); else this.give(o.id, o.n); st.drops.splice(i, 1); ws('pick', { gap: 40, pitch: 0.95 + Math.random() * 0.15 }); }
            }
            // 🌫 霧
            if (this.fogAt(p.x, p.y - 1)) { if (p.fogT === 0) ws('fogIn', { gap: 2000 }); p.fogT += dt; p.clearT = 0; if (p.fogT > this.endure()) this.hurt(p.max * TIME.FOG_HURT * dt, 'fog'); }
            else if (p.fogT > 0) { p.clearT += dt; if (p.clearT >= TIME.CLEAR) { p.fogT = 0; p.clearT = 0; } }
            this.updatePal(dt);
            this.updateFoes(dt);
            for (let i = st.fx.length - 1; i >= 0; i--) { const f = st.fx[i]; f.t -= dt; f.x += f.vx * dt; f.y += f.vy * dt; f.vy += (f.g || 0) * dt; if (f.t <= 0) st.fx.splice(i, 1); }
            if (st.hint && (st.hint.t -= dt) <= 0) st.hint = null;
            // 🧠 毎秒: していることを数える・覚えたか
            st.secT = (st.secT || 0) + dt;
            if (st.secT >= 1) {
                st.secT -= 1;
                const job = st.play - st.act.fight < 1.2 ? 'fight' : st.play - st.act.dig < 1.2 ? 'dig' : Math.abs(p.vx) > 1 ? 'walk' : null;
                if (job) P.note(st.pal.s, 'job', { k: job, sec: 1 }, st.play);
                const got = P.tick(st.pal.s, 1); if (got) this.learned(got);
                if (p.hp < p.max * 0.25) this.mark('red');
                this.renderGoal();
            }
            // 📷 カメラ（ゆらさない・寄せない）
            const v = this.view(), tx = clamp(p.x - v.w / 2, 0, G.W - v.w), ty = clamp(p.y - 1 - v.h / 2, 0, G.H - v.h);
            this.cam.x += (tx - this.cam.x) * Math.min(1, dt * 8); this.cam.y += (ty - this.cam.y) * Math.min(1, dt * 8);
            if ((this.saveT += dt) > 15) { this.saveT = 0; this.save(); }
        },
        hurt(n, from) {
            const st = this.st, p = st.p;
            if (from !== 'fog' && (p.hurtT > 0 || p.dodgeT > 0)) return false;
            p.hp -= n; if (from !== 'fog') { p.hurtT = 0.6; p.flash = 0.06; ws('hurt', { gap: 80 }); }
            if (from && from !== 'fog') { st.hits = st.hits || {}; st.hits[from] = (st.hits[from] || 0) + 1; if (st.hits[from] % 6 === 0) P.note(st.pal.s, 'foe', { type: from }, st.play); }
            if (p.hp <= 0) this.die(from);
            return true;
        },
        die(from) {
            const st = this.st, p = st.p, pile = {};
            for (const id in p.inv) { if (isTool(id) || ITEMS[id].keep) continue; const n = Math.floor(p.inv[id] / 3); if (n > 0) { pile[id] = n; this.take(id, n); } }
            if (Object.keys(pile).length) st.drops.push({ x: p.x, y: p.y, pile, id: 'cloth', n: 0 });
            if (from && FOES[from]) P.note(st.pal.s, 'foe', { type: from }, st.play);
            st.stats.deaths++; ws('die', { gap: 0 });
            let sx = st.w.room.x0 + 2.5, sy = st.w.room.y1 + 1;
            if (st.bed != null && st.w.t[st.bed] === T.BED) { sx = st.bed % G.W + 0.5; sy = Math.floor(st.bed / G.W) + 1; }
            p.x = sx; p.y = sy; p.vx = p.vy = 0; p.hp = p.max; p.fogT = 0; p.peak = sy;
            st.pal.x = sx - 1; st.pal.y = sy;
            this.toast(st.bed != null ? '倒れた。寝床で目がさめた' : '倒れた。ほら穴で目がさめた');
            this.save();
        },
        // ⛏ 掘る・⚔ 攻撃
        act(dt) {
            const st = this.st, p = st.p, a = this.aimTile();
            p.face = a.fx >= p.x ? 1 : -1;
            // 近くにわすれものがいれば攻撃
            const near = st.foes.filter(f => !f.die && Math.abs(f.x - p.x) < 2.6 && Math.abs((f.y - f.h / 2) - (p.y - 0.9)) < 2 && Math.sign(f.x - p.x || 1) === p.face);
            if (near.length && (Math.hypot(a.fx - near[0].x, a.fy - (near[0].y - near[0].h / 2)) < 2.5 || !this.inReach(a.x, a.y) || this.tileAt(a.x, a.y) === T.AIR)) {
                if (p.atkCD <= 0) { p.atkCD = 0.45; p.swingT = 0.3; st.act.fight = st.play; const dmg = this.weapon(); near.forEach(f => this.hitFoe(f, dmg, p.x)); ws('swing', { gap: 0 }); }
                return;
            }
            if (!this.inReach(a.x, a.y)) { st.dig = null; return; }
            const v = this.tileAt(a.x, a.y), def = TILES[v]; if (v === T.AIR || !def || def.hard >= 1e8) { st.dig = null; return; }
            const tool = this.bestTool(), i = G.idx(a.x, a.y);
            if (def.tier > tool.tier) { if (!st.dig || st.dig.i !== i) { this.mark('question'); this.toast(def.tier === 2 ? '石のつるはしがいる' : 'つるはしがいる'); ws('nope', { gap: 0 }); } st.dig = { i, k: 0 }; return; }
            if (!st.dig || st.dig.i !== i) st.dig = { i, k: 0 };
            const help = P.active(st.pal.s, 'job:dig')[0], q = st.pal, mult = help && q.curl <= 0 && Math.hypot(q.x - (a.x + 0.5), q.y - a.y) < 4 ? 1 + 0.15 * (help.lv + 1) : 1;
            st.dig.k += dt * tool.power * mult / def.hard; p.digging = true; st.act.dig = st.play;
            if (Math.random() < dt * 8) this.dust(a.x + 0.5, a.y + 0.5, v, 1);
            if ((st.digS = (st.digS || 0) - dt) <= 0) { st.digS = 0.22; ws('dig' + mat(v), { gap: 0, pitch: 0.92 + Math.random() * 0.16 }, a.x + 0.5); }
            if (st.dig.k >= 1) { st.dig = null; this.breakTile(a.x, a.y); }
        },
        breakTile(x, y) {
            const st = this.st, v = this.tileAt(x, y), def = TILES[v], i = G.idx(x, y);
            if (v === T.CHEST && st.chests[i] && Object.keys(st.chests[i]).length) { this.toast('箱の中が空のときだけ取れる'); return; }
            if (def.tree) { // 🌲 木は1本ごと
                const seen = new Set([i]), q = [[x, y]]; let trunks = 0;
                while (q.length && seen.size < 60) { const [a, b] = q.shift(); const tv = this.tileAt(a, b); if (tv === T.TRUNK) trunks++; G.setTile(st.w, a, b, T.AIR, false); for (const [dx, dy] of [[0, -1], [1, 0], [-1, 0], [0, 1]]) { const X = a + dx, Y = b + dy, j = G.idx(X, Y); if (X >= 0 && X < G.W && Y >= 0 && !seen.has(j) && TILES[this.tileAt(X, Y)].tree) { seen.add(j); q.push([X, Y]); } } }
                if (trunks) this.give('wood', clamp(Math.round(trunks * 1.6), 6, 12));
                ws(trunks >= 3 ? 'treeFall' : 'breakWood', { gap: 0 }, x + 0.5);
                this.dust(x + 0.5, y + 0.5, T.TRUNK, 8);
            } else {
                G.setTile(st.w, x, y, T.AIR, false);
                if (v === T.DOOR || v === T.DOOR_OPEN) for (const dy of [-1, 1]) { const o = this.tileAt(x, y + dy); if (o === T.DOOR || o === T.DOOR_OPEN) G.setTile(st.w, x, y + dy, T.AIR, false); }
                if (def.drop) this.give(def.drop, 1);
                if (v === T.CHEST) delete st.chests[i];
                if (st.bed === i) st.bed = null;
                if (def.ore) P.note(st.pal.s, 'ore', { ore: def.drop }, st.play);
                this.dust(x + 0.5, y + 0.5, v, 8);
                ws(v === T.CHEST || v === T.DOOR || v === T.DOOR_OPEN || v === T.BENCH || v === T.BED ? 'breakWood' : 'break' + mat(v), { gap: 0 }, x + 0.5);
                // 上の木・きのこ・明かりは、支えがなくなると落ちる
                const up = this.tileAt(x, y - 1); if (up === T.MUSH || up === T.TORCH) { G.setTile(st.w, x, y - 1, T.AIR, false); this.give(TILES[up].drop, 1); }
            }
            st.fogDirty = true;
        },
        dust(x, y, v, n) { const st = this.st, col = { [T.DIRT]: A.C.straw[2], [T.GRASS]: A.C.green[1], [T.STONE]: A.C.blue[2], [T.COAL]: A.C.ink[1], [T.COPPER]: A.C.copper, [T.TRUNK]: A.C.straw[3] }[v] || A.C.paper[2]; for (let i = 0; i < n; i++) st.fx.push({ x, y, vx: (Math.random() - 0.5) * 6, vy: -Math.random() * 6, g: 30, t: 0.4 + Math.random() * 0.3, col, s: 2 }); if (st.fx.length > 200) st.fx.splice(0, st.fx.length - 200); },
        // 🧱 置く・開く（右クリック）
        use() {
            const st = this.st, a = this.aimTile(); if (!this.inReach(a.x, a.y)) return;
            const v = this.tileAt(a.x, a.y), def = TILES[v], i = G.idx(a.x, a.y);
            if (def && def.toggle != null) { // 扉・ふた
                G.setTile(st.w, a.x, a.y, def.toggle, true);
                if (v === T.DOOR || v === T.DOOR_OPEN) for (const dy of [-1, 1]) { const o = this.tileAt(a.x, a.y + dy); if (o === v) G.setTile(st.w, a.x, a.y + dy, def.toggle, true); }
                st.fogDirty = true; st.fogT = 0; ws(TILES[def.toggle] && solidV(def.toggle) ? 'doorClose' : 'door', { gap: 0 }, a.x + 0.5); return;
            }
            if (v === T.CHEST) { ws('chest', { gap: 0 }); this.openChest(i); return; }
            if (v === T.BED) { this.sleep(i); return; }
            if (v === T.BENCH || v === T.FURNACE) { this.openInv(); return; }
            if (TILES[v] && TILES[v].drop === 'mush' && v === T.MUSH) { this.breakTile(a.x, a.y); return; }
            const id = this.held(); if (!id) return;
            const it = ITEMS[id];
            if (it.heal) { this.eat(id); return; }
            if (it.place == null || v !== T.AIR) return;
            const pv = it.place, sol = solidV(pv);
            const blocked = (x, y) => [st.p, st.pal, ...st.foes].some(e => x + 1 > e.x - e.w / 2 && x < e.x + e.w / 2 && y + 1 > e.y - e.h && y < e.y);
            if (sol && blocked(a.x, a.y)) return;
            const below = this.solidAt(a.x, a.y + 1), any = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => this.tileAt(a.x + dx, a.y + dy) !== T.AIR), under = a.y > st.w.surf[a.x];
            if (['bench', 'furnace', 'chest', 'bed'].includes(id) && !below) { this.toast('床の上に置く'); return; }
            if (id === 'door') { if (this.tileAt(a.x, a.y - 1) !== T.AIR || !below || blocked(a.x, a.y - 1)) { this.toast('高さ2マスの所に置く'); return; } G.setTile(st.w, a.x, a.y - 1, T.DOOR, true); }
            else if (!any && !under) return;
            G.setTile(st.w, a.x, a.y, pv, true); this.take(id, 1);
            if (id === 'chest') st.chests[i] = {};
            if (id === 'bed') { st.bed = i; this.toast('ここで目がさめるようになった'); }
            if (id === 'torch') { const gap = st.lastTorch == null ? 0 : Math.abs(st.lastTorch - a.x); P.note(st.pal.s, 'torch', { gap }, st.play); st.lastTorch = a.x; }
            if (['bench', 'furnace'].includes(id)) st.made[id] = true;
            st.fogDirty = true; st.fogT = 0; ws(id === 'torch' ? 'torch' : sol && TILES[pv] && (TILES[pv].tier >= 1 || pv === T.STONE) ? 'placeStone' : 'place', { gap: 0, pitch: 0.95 + Math.random() * 0.1 }, a.x + 0.5); this.renderGoal();
        },
        eat(id) { const st = this.st, p = st.p; if (p.hp >= p.max) return; P.note(st.pal.s, 'heal', { f: p.hp / p.max }, st.play); this.take(id, 1); p.hp = Math.min(p.max, p.hp + ITEMS[id].heal); ws('eat', { gap: 0 }); },
        sleep(i) {
            const st = this.st, ph = this.phase();
            st.bed = i;
            if (ph !== 'night' && ph !== 'dusk') { this.toast('ここで目がさめるようになった。夜に寝られる'); return; }
            if (st.foes.some(f => Math.hypot(f.x - st.p.x, f.y - st.p.y) < 12)) { this.toast('近くにわすれものがいて、寝られない'); return; }
            if (this.fogAt(st.p.x, st.p.y - 1)) { this.toast('霧の中では寝られない'); return; }
            st.foes = []; this.newDay(true); st.p.hp = st.p.max; this.toast('朝になった'); ws('sleep', { gap: 0 }); setTimeout(() => { if (this.isOpen()) ws('morning', { gap: 0 }); }, 900);
        },

        // ---------------- 相棒 ----------------
        mark(k) {
            const q = this.st && this.st.pal; if (!q) return;
            const now = this.st.play; if ((q.mcd[k] || -99) > now) return;
            q.mcd[k] = now + 8; if (q.mq.includes(k)) return;
            q.mq.push(k); q.mq.sort((a, b) => D.MARKS[a] - D.MARKS[b]);
        },
        learned(k) {
            const st = this.st, q = st.pal; q.learn = { k, t: 4 }; this.mark('idea'); ws('knot', { gap: 0 });
            this.toast(`${TEXT.learned}。${P.line(k)}`);
        },
        updatePal(dt) {
            const st = this.st, q = st.pal, p = st.p, s = q.s;
            q.atkCD = Math.max(0, q.atkCD - dt); q.flash = Math.max(0, (q.flash || 0) - dt); q.knots = s.knots.length;
            // 札
            if (q.mark) { q.mark.t -= dt; if (q.mark.t <= 0) q.mark = null; }
            if (!q.mark && q.mq.length) { q.mark = { k: q.mq.shift(), t: 1.6 }; const c = { question: 'chirpQ', sad: 'chirpSad', sweat: 'chirpSad', surprise: 'chirpBig', fog: 'chirpBig', red: 'chirpBig', idea: null }[q.mark.k]; if (c !== null) ws(c || 'chirp', { gap: 300 }, q.x); }
            // 丸まっている（体力がない）: 30秒か、2秒さわると起きる
            if (q.curl > 0) {
                q.curl -= dt; q.vx = 0;
                if (Math.abs(p.x - q.x) < 1 && Math.abs(p.y - q.y) < 1.5) { q.revT += dt; if (q.revT >= 2) { q.curl = 0; this.mark('thanks'); } } else q.revT = 0;
                if (q.curl <= 0) { q.hp = 60; q.revT = 0; }
                this.move(q, dt); return;
            }
            if (q.gone > 0) { q.gone -= dt; if (q.gone <= 0) this.palWarp(); return; }
            if (q.learn) { q.learn.t -= dt; q.vx = 0; this.move(q, dt); if (q.learn.t <= 0) q.learn = null; return; }
            // どこへ行くか
            const dist = Math.hypot(p.x - q.x, p.y - q.y);
            let tx = q.wait ? q.x : p.x - p.face * 2.6, foe = null;
            const fightK = P.active(s, 'job:fight')[0], stance = P.active(s, 'fight')[0];
            const range = fightK ? 10 : 5;
            const hate = P.active(s, 'foe:').map(k => k.foe);
            for (const f of st.foes) { if (f.die || Math.abs(f.x - p.x) > range || Math.abs(f.y - p.y) > 5) continue; if (!foe || hate.includes(f.type) && !hate.includes(foe.type) || Math.abs(f.x - q.x) < Math.abs(foe.x - q.x)) foe = f; }
            if (foe && !q.wait) {
                if (hate.includes(foe.type)) { if (!foe.sw) { foe.sw = 1; this.mark('sweat'); } foe.lure = 3; }
                tx = stance ? (stance.near ? foe.x + Math.sign(foe.x - p.x || 1) * 1.2 : p.x + Math.sign(foe.x - p.x || 1) * 1.6) : foe.x;
                if (Math.abs(foe.x - q.x) < 1.1 && Math.abs(foe.y - q.y) < 1.4 && q.atkCD <= 0) { q.atkCD = 1; this.hitFoe(foe, Math.max(1, Math.round(this.weapon() * 0.35)), q.x); }
            }
            const walkK = P.active(s, 'job:walk')[0]; if (walkK && !foe && !q.wait) tx = p.x + p.face * 2.6;
            const dx = tx - q.x, spd = WALK * (dist > 6 ? 1.4 : 1);
            if (Math.abs(dx) > 0.5) { q.vx += (Math.sign(dx) * spd - q.vx) * Math.min(1, dt * 10); q.face = Math.sign(dx); } else q.vx *= 0.7;
            if (q.onG && (q.hitX || (p.y < q.y - 1.5 && dist < 8 && Math.abs(dx) < 3))) { q.vy = -PAL_JUMP; q.onG = false; }
            q.hitX = 0; this.move(q, dt);
            // 引っかからない決まり: 24マスより離れる・3秒進めない・画面の外に4秒
            if (Math.abs(q.x - q.lastX) < 0.3 && dist > 3 && !q.wait) q.stuckT += dt; else { q.stuckT = 0; q.lastX = q.x; }
            const v = this.view(), off = q.x < v.x0 - 1 || q.x > v.x1 + 1 || q.y < v.y0 - 1 || q.y > v.y1 + 2;
            q.offT = off ? q.offT + dt : 0;
            if (!q.wait && (dist > 24 || q.stuckT > 3 || q.offT > 4)) { q.gone = 0.5; q.stuckT = 0; q.offT = 0; }
            // 覚えたことで手伝う
            if ((q.scanT -= dt) <= 0) { q.scanT = 2; this.palScan(); }
            const torchK = P.active(s, 'torch')[0];
            if (torchK && p.inv.torch > 0 && q.onG && q.y > st.w.surf[Math.floor(q.x)] + 4) {
                const near = st.lastTorch != null && Math.abs(st.lastTorch - q.x) < torchK.gap && Math.abs(q.y - (st.lastTorchY || q.y)) < 8;
                const tx2 = Math.floor(q.x), ty2 = Math.floor(q.y - 0.5);
                if (!near && this.tileAt(tx2, ty2) === T.AIR && this.light(tx2, ty2) < 8) { G.setTile(st.w, tx2, ty2, T.TORCH, true); this.take('torch', 1); st.lastTorch = tx2; st.lastTorchY = ty2; this.mark('note'); }
            }
            const healK = P.active(s, 'heal')[0];
            if (healK && p.inv.mush > 0 && p.hp < p.max * healK.at && (q.feedT = (q.feedT || 0) - dt) <= 0) { q.feedT = 20; this.eat('mush'); this.mark('note'); this.toast(`${s.name}がきのこをくれた`); }
        },
        palScan() {
            const st = this.st, q = st.pal, s = q.s;
            for (const k of P.active(s, 'ore:')) {
                const r = [0, 8, 12, 16][k.lv], want = k.ore === 'coal' ? T.COAL : T.COPPER, cx = Math.floor(q.x), cy = Math.floor(q.y);
                let best = null; for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) { if (x < 0 || y < 0 || x >= G.W || y >= G.H) continue; const i = G.idx(x, y); if (st.w.t[i] !== want || st.pointed[i]) continue; const d = Math.hypot(x - cx, y - cy); if (d <= r && (!best || d < best.d)) best = { i, d, x, y }; }
                if (best) { st.pointed[best.i] = 1; st.hint = { x: best.x, y: best.y, t: 6 }; this.mark('point'); return; }
            }
        },
        palWarp() {
            const st = this.st, q = st.pal, p = st.p;
            for (const dx of [-p.face * 1.5, -p.face * 2.5, p.face * 1.5, 0]) { const x = p.x + dx; if (!this.solidAt(x, p.y - 0.5) && !this.solidAt(x, p.y - 1)) { q.x = x; q.y = p.y; q.vx = q.vy = 0; q.lastX = q.x; return; } }
            q.x = p.x; q.y = p.y;
        },

        // ---------------- わすれもの ----------------
        updateFoes(dt) {
            const st = this.st, p = st.p, ph = this.phase(), under = p.y > st.w.surf[clamp(Math.floor(p.x), 0, G.W - 1)] + 6;
            if ((st.spawnT = (st.spawnT || 2) - dt) <= 0) {
                st.spawnT = 3;
                const cap = under ? 8 : 6, near = st.foes.filter(f => Math.abs(f.x - p.x) < 30).length;
                const night = ph === 'night' || ph === 'dusk';
                if (near < cap && Math.random() < (under ? (night ? 0.55 : 0.42) : 0.5)) this.spawn(under, ph);
            }
            for (let i = st.foes.length - 1; i >= 0; i--) {
                const f = st.foes[i], F = FOES[f.type];
                if (Math.abs(f.x - p.x) > 40 || Math.abs(f.y - p.y) > 40) { st.foes.splice(i, 1); continue; }
                f.flash = Math.max(0, f.flash - dt); f.stun = Math.max(0, f.stun - dt); f.cd = Math.max(0, f.cd - dt); f.lure = Math.max(0, (f.lure || 0) - dt);
                if (f.die > 0) { f.die += dt; if (f.die >= 0.8) { st.foes.splice(i, 1); this.remembered(f); } continue; }
                // 夜の地上には、わすれものは出ない（霧と影だけ）: 霧に入ると消える
                if (!under && this.fogAt(f.x, f.y - 0.5) && f.type !== 'lint') { st.foes.splice(i, 1); continue; }
                const tgt = f.lure > 0 && st.pal.curl <= 0 ? st.pal : p, dx = tgt.x - f.x, ad = Math.abs(dx); f.dir = dx >= 0 ? 1 : -1;
                if (f.stun > 0) { f.vx *= 0.8; this.move(f, dt); continue; }
                if (f.type === 'glove') {
                    if (f.tel > 0) { f.tel -= dt; f.vx = 0; if (f.tel <= 0) { f.vx = f.dir * 9; f.vy = -13; f.leap = true; f.onG = false; } }
                    else if (f.leap) { if (f.onG) { f.leap = false; f.stun = 1; f.vx = 0; } }
                    else { f.vx = f.dir * F.speed; if (ad < 4 && f.onG && f.cd <= 0) { f.tel = 0.6; f.cd = 2.5; } if (f.hitX && f.onG) f.vy = -12; }
                } else if (f.type === 'cup') {
                    if (f.tel > 0) { f.tel -= dt; f.vx = 0; if (f.tel <= 0) f.rolling = true; }
                    else if (f.rolling) { f.vx = clamp(f.vx + f.dir * 6 * dt, -F.speed * 1.6, F.speed * 1.6); f.roll = (f.roll || 0) + f.vx * dt * 2; if (f.hitX) { f.rolling = false; f.stun = 1; f.vx = 0; f.cd = 1.5; } }
                    else if (f.cd <= 0 && ad < 12) { f.tel = 0.6; }
                } else if (f.type === 'kite') {
                    f.fly = true;
                    if (f.tel > 0) { f.tel -= dt; f.vx *= 0.9; f.vy *= 0.9; if (f.tel <= 0) { const a = Math.atan2((tgt.y - 0.9) - f.y, dx); f.vx = Math.cos(a) * 12; f.vy = Math.sin(a) * 12; f.dive = 1.1; } }
                    else if (f.dive > 0) { f.dive -= dt; if (f.dive <= 0) f.vy = -6; }
                    else { const hy = tgt.y - 6, hx = tgt.x - f.dir * 4; f.vx += (clamp(hx - f.x, -1, 1) * F.speed - f.vx) * dt * 2; f.vy += (clamp(hy - f.y, -1, 1) * F.speed - f.vy) * dt * 2; if (f.cd <= 0 && ad < 7) { f.tel = 0.7; f.cd = 3; } }
                    f.x += f.vx * dt; f.y += f.vy * dt; if (this.solidAt(f.x, f.y - 0.5)) { f.vy = -4; f.dive = 0; f.y -= 0.2; }
                } else if (f.type === 'lint') {
                    if (f.tel > 0) { f.tel -= dt; f.vx = 0; if (f.tel <= 0) { f.vx = f.dir * 8; f.vy = -6; f.leap = true; } }
                    else if (f.leap) { if (f.onG) f.leap = false; }
                    else { f.vx = f.dir * F.speed; if (ad < 3 && f.cd <= 0 && f.onG) { f.tel = 0.5; f.cd = 2.5; } if (f.hitX && f.onG) f.vy = -11; }
                }
                if (f.tel > 0 && !f.telS) { f.telS = 1; ws('tel', { gap: 60, pitch: f.type === 'kite' ? 1.3 : f.type === 'cup' ? 0.8 : 1 }, f.x); } else if (f.tel <= 0) f.telS = 0;
                f.hitX = 0; if (f.type !== 'kite') this.move(f, dt);
                // ぶつかる（攻撃の動きの間だけ）
                const hitting = f.type === 'glove' ? f.leap : f.type === 'cup' ? f.rolling : f.type === 'kite' ? f.dive > 0 : f.leap || f.tel <= 0;
                const touch = (e) => Math.abs(e.x - f.x) < (e.w + F.w) / 2 && e.y - e.h < f.y && e.y > f.y - F.h;
                if (hitting && touch(p)) { if (this.hurt(F.atk * (f.old ? 1.3 : 1), f.type) && f.type === 'lint') p.slowT = 4; if (f.type === 'cup') { f.rolling = false; f.stun = 0.8; f.vx = -f.dir * 4; } }
                if (hitting && st.pal.curl <= 0 && touch(st.pal) && (st.pal.hitCD = (st.pal.hitCD || 0) - dt) <= 0) { st.pal.hitCD = 0.8; st.pal.hp -= F.atk * 0.6; st.pal.flash = 0.06; if (st.pal.hp <= 0) { st.pal.curl = 30; st.pal.hp = 0; } }
            }
            if (p.dodgeT > 0) p.slowT = 0; // よけると糸くずが取れる
        },
        spawn(under, ph) {
            const st = this.st, p = st.p, side = Math.random() < 0.5 ? -1 : 1, x = Math.floor(clamp(p.x + side * (18 + Math.random() * 10), 2, G.W - 3));
            let type, y;
            if (under) {
                type = 'lint';
                y = null; for (let dy = -6; dy <= 6; dy++) { const yy = Math.floor(p.y) + dy; if (this.tileAt(x, yy) === T.AIR && this.tileAt(x, yy - 1) === T.AIR && this.solidAt(x, yy + 1)) { y = yy + 1; break; } }
                if (y == null) return;
            } else {
                if (ph === 'night') return;
                type = ph === 'dusk' ? 'kite' : Math.random() < 0.5 ? 'glove' : 'cup';
                y = this.surfY(x); if (type === 'kite') y -= 7;
                if (this.fogAt(x, y - 1)) return;
            }
            // 家の明かりから20マスの中には出ない
            for (const i of st.w.placed) { const v = st.w.t[i]; if ((v === T.TORCH || v === T.BED) && Math.abs(i % G.W - x) < 20 && Math.abs(Math.floor(i / G.W) - y) < 20) return; }
            const F = FOES[type], old = Math.random() < 0.03;
            st.foes.push({ type, x: x + 0.5, y, vx: 0, vy: 0, w: F.w * (old ? 1.5 : 1), h: F.h * (old ? 1.5 : 1), hp: F.hp * (old ? 4 : 1), max: F.hp * (old ? 4 : 1), old, dir: 1, tel: 0, cd: 1, stun: 0, flash: 0, die: 0 });
            if (Math.abs(x - p.x) < 22) this.mark('surprise');
        },
        hitFoe(f, dmg, fromX) {
            if (f.die) return;
            f.hp -= dmg; f.flash = 0.04; f.vx = Math.sign(f.x - fromX || 1) * 5; f.vy = -4; f.tel = 0; f.leap = false; f.rolling = false; f.dive = 0; f.lastDist = Math.abs(f.x - this.st.p.x);
            this.dust(f.x, f.y - f.h / 2, -1, 3); ws('hit', { gap: 30, pitch: f.hp <= 0 ? 0.8 : 1 }, f.x);
            if (f.hp <= 0) { f.die = 0.001; f.vx = 0; }
        },
        // 思い出した: 光の粒が集まって、元の品になる
        remembered(f) {
            const st = this.st, F = FOES[f.type];
            st.stats.rem++; P.note(st.pal.s, 'fight', { dist: f.lastDist == null ? 2 : f.lastDist }, st.play);
            for (const id in F.drop) this.give(id, F.drop[id]);
            st.pity[f.type] = (st.pity[f.type] || 0) + 1;
            if (f.old || Math.random() < 0.08 || st.pity[f.type] >= 11) { st.pity[f.type] = 0; this.give(F.item, 1); this.toast(`${F.name}が思い出した。${ITEMS[F.item].name}を拾った`); ws('keepsake', { gap: 0 }); }
            for (let i = 0; i < 10; i++) st.fx.push({ x: f.x + Math.cos(i) * 1.2, y: f.y - 0.5 + Math.sin(i) * 1.2, vx: -Math.cos(i) * 2.2, vy: -Math.sin(i) * 2.2, t: 0.5, col: A.C.amber, s: 2 });
            ws('remember', { gap: 200 }, f.x);
        },

        // ---------------- 光 ----------------
        sun() { const ph = this.phase(), t = this.st.t, d = this.dayLen(); if (ph === 'morn') return 6 + 9 * t / TIME.MORN; if (ph === 'day') return 15; if (ph === 'dusk') return 15 - 9 * (t - d) / TIME.DUSK; return 5; },
        calcLight() {
            const st = this.st, v = this.view(), x0 = Math.max(0, Math.floor(v.x0) - 10), x1 = Math.min(G.W - 1, Math.ceil(v.x1) + 10), y0 = Math.max(0, Math.floor(v.y0) - 10), y1 = Math.min(G.H - 1, Math.ceil(v.y1) + 10);
            const W = x1 - x0 + 1, H = y1 - y0 + 1, L = new Float32Array(W * H), sun = this.sun(), t = st.w.t;
            for (let x = x0; x <= x1; x++) { let open = true; for (let y = 0; y <= y1; y++) { const tv = t[G.idx(x, y)]; if (solidV(tv)) open = false; if (y >= y0) { let l = open ? sun : 0; const li = TILES[tv] && TILES[tv].light; if (li) l = Math.max(l, li + 4); L[(y - y0) * W + (x - x0)] = l; } } }
            const glow = (e, n) => { const ex = Math.floor(e.x) - x0, ey = Math.floor(e.y - 0.5) - y0; if (ex >= 0 && ey >= 0 && ex < W && ey < H) L[ey * W + ex] = Math.max(L[ey * W + ex], n); };
            glow(st.p, 7); glow(st.pal, 6);
            const S = (i, j) => { const k = solidV(t[G.idx(x0 + (i % W), y0 + ((i / W) | 0))]) ? 3 : 1; const nv = L[j] - k; if (nv > L[i]) L[i] = nv; };
            for (let pass = 0; pass < 2; pass++) {
                for (let y = 0; y < H; y++) { for (let x = 1; x < W; x++) S(y * W + x, y * W + x - 1); for (let x = W - 2; x >= 0; x--) S(y * W + x, y * W + x + 1); }
                for (let x = 0; x < W; x++) { for (let y = 1; y < H; y++) S(y * W + x, (y - 1) * W + x); for (let y = H - 2; y >= 0; y--) S(y * W + x, (y + 1) * W + x); }
            }
            this.L = { L, x0, y0, W, H };
        },
        light(x, y) { const l = this.L; if (!l) return 15; const i = x - l.x0, j = y - l.y0; if (i < 0 || j < 0 || i >= l.W || j >= l.H) return 0; return l.L[j * l.W + i]; },

        // ---------------- かく ----------------
        draw() {
            const st = this.st, c = this.ctx, cv = this.el.cv, S = this.S, s = S / 16; if (!st) return;
            c.imageSmoothingEnabled = false;
            const now = performance.now() / 1000;
            if ((this.lightT -= 1 / 60) <= 0) { this.lightT = 0.2; this.calcLight(); }
            const v = this.view(), ph = this.phase();
            // 空
            const sky = c.createLinearGradient(0, 0, 0, cv.height);
            const SK = { morn: ['#efe2cc', '#f1eadb'], day: ['#c3ccd3', '#f1eadb'], dusk: ['#d7a98c', '#ddd3bd'], night: ['#46525e', '#6b7a87'] }[ph];
            sky.addColorStop(0, SK[0]); sky.addColorStop(1, SK[1]); c.fillStyle = sky; c.fillRect(0, 0, cv.width, cv.height);
            // 遠くの景色（3枚）
            const gy = (st.w.surf[G.W >> 1] - v.y0) * S;
            [0.1, 0.3, 0.6].forEach((k, i) => { const img = A.hills(i, cv.width, Math.max(200, cv.height * 0.6)); const off = -((v.x0 * S * k) % cv.width); const top = gy - img.height * 0.82 + i * 20; c.drawImage(img, off, top); });
            // マス
            const x0 = Math.max(0, Math.floor(v.x0)), x1 = Math.min(G.W - 1, Math.ceil(v.x1)), y0 = Math.max(0, Math.floor(v.y0)), y1 = Math.min(G.H - 1, Math.ceil(v.y1));
            const ox = -v.x0 * S, oy = -v.y0 * S, t = st.w.t;
            for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
                const tv = t[G.idx(x, y)], px = Math.round(ox + x * S), py = Math.round(oy + y * S), n = (x * 7 + y * 13) & 3;
                if (y > st.w.surf[x] && !solidV(tv)) c.drawImage(A.back(n, y > 95), px, py, S, S);
                if (tv === T.AIR) continue;
                c.drawImage(A.tile(tv, n), px, py, S, S);
                if (solidV(tv)) { c.fillStyle = A.C.ink[1]; if (!solidV(this.tileAt(x, y - 1))) c.fillRect(px, py, S, s); if (!solidV(this.tileAt(x - 1, y))) c.fillRect(px, py, s, S); if (!solidV(this.tileAt(x + 1, y))) c.fillRect(px + S - s, py, s, S); }
            }
            // 掘っているひび・相棒の指さし
            if (st.dig && st.dig.k > 0) { const x = st.dig.i % G.W, y = (st.dig.i / G.W) | 0, px = ox + x * S, py = oy + y * S; c.strokeStyle = A.C.ink[0]; c.lineWidth = s; const n = Math.ceil(st.dig.k * 4); c.beginPath(); for (let i = 0; i < n; i++) { c.moveTo(px + S * (0.2 + i * 0.18), py + S * 0.2); c.lineTo(px + S * (0.5 - i * 0.05), py + S * (0.5 + i * 0.1)); } c.stroke(); }
            if (st.hint) { c.strokeStyle = A.C.paper[0]; c.lineWidth = s * 1.5; c.setLineDash([s * 3, s * 2]); c.strokeRect(ox + st.hint.x * S + s, oy + st.hint.y * S + s, S - 2 * s, S - 2 * s); c.setLineDash([]); }
            const a = this.aimTile(); if (!this.touch && this.inReach(a.x, a.y)) { c.strokeStyle = 'rgba(241,234,219,0.55)'; c.lineWidth = s; c.strokeRect(ox + a.x * S, oy + a.y * S, S, S); }
            // 落ちている物
            for (const o of st.drops) { const img = A.icon(o.pile ? 'cloth' : o.id), bob = Math.sin(now * 3 + (o.bob || 0)) * s; c.drawImage(img, ox + o.x * S - 6 * s, oy + o.y * S - 13 * s + bob, 12 * s, 12 * s); }
            // わすれもの・相棒・自分
            for (const f of st.foes) A.drawFoe(c, ox + f.x * S, oy + f.y * S, s, f, now);
            const q = st.pal; A.drawPal(c, ox + q.x * S, oy + q.y * S, s, Object.assign({ ear: this.palEar() }, q), q.s.color, now);
            A.drawPlayer(c, ox + st.p.x * S, oy + st.p.y * S, s, st.p, now);
            for (const f of st.fx) { c.fillStyle = f.col; c.fillRect(ox + f.x * S, oy + f.y * S, f.s * s, f.s * s); }
            // 暗さ（まっ黒にしない: いちばん暗くて 墨1 の70%）。1マス1点の小さな絵をなめらかに広げる（マスのさかいに線が出ない・光がやわらかい）
            this.overlay(c, 0, x0, y0, x1, y1, (x, y) => { const al = (1 - clamp(this.light(x, y), 0, 15) / 15) * 0.72; return al > 0.03 ? al : 0; }, [40, 37, 33], ox, oy);
            // 🌫 毒の霧
            const front = this.fogFront(), morn = ph === 'morn' ? 1 - st.t / TIME.MORN : 0;
            if (front >= 0 || morn > 0) {
                this.overlay(c, 1, x0, y0, x1, y1, (x, y) => {
                    if (!st.fogm[G.idx(x, y)]) return 0; const on = this.fogCover(x) ? 1 : morn; if (on <= 0) return 0;
                    return (0.42 + Math.sin(now * 0.7 + x * 0.4 + y * 0.25) * 0.08 + (y - st.w.surf[x] > -3 ? 0.08 : 0)) * on;
                }, [207, 224, 196], ox, oy);
                if (front >= 0 && front < 999) for (const fx of [front, G.W - 1 - front]) { const px = ox + fx * S, g = c.createLinearGradient(px - 3 * S, 0, px + 3 * S, 0); g.addColorStop(0, 'rgba(159,184,154,0)'); g.addColorStop(0.5, 'rgba(159,184,154,0.6)'); g.addColorStop(1, 'rgba(159,184,154,0)'); c.fillStyle = g; c.fillRect(px - 3 * S, 0, 6 * S, oy + 72 * S); }
            }
            // 時刻の色（かけ算）
            const TINT = { morn: ['#f6e7cf', 0.15], day: null, dusk: [front >= 0 ? '#d9e3cc' : '#e8b98f', front >= 0 ? 0.3 : 0.25], night: ['#6f7f6a', 0.5] }[ph];
            if (TINT) { c.save(); c.globalCompositeOperation = 'multiply'; c.globalAlpha = TINT[1]; c.fillStyle = TINT[0]; c.fillRect(0, 0, cv.width, cv.height); c.restore(); }
            // 霧の中: 画面の角から白く・たえる時間の輪
            if (st.p.fogT > 0) {
                const k = clamp(st.p.fogT / this.endure(), 0, 1), g = c.createRadialGradient(cv.width / 2, cv.height / 2, Math.min(cv.width, cv.height) * (0.5 - 0.25 * k), cv.width / 2, cv.height / 2, Math.max(cv.width, cv.height) * 0.75);
                g.addColorStop(0, 'rgba(241,234,219,0)'); g.addColorStop(1, `rgba(241,234,219,${0.35 + 0.5 * k})`); c.fillStyle = g; c.fillRect(0, 0, cv.width, cv.height);
                const px = ox + st.p.x * S, py = oy + (st.p.y - 2.2) * S; c.strokeStyle = A.C.paper[0]; c.lineWidth = s; c.beginPath(); c.arc(px, py, 5 * s, -Math.PI / 2, -Math.PI / 2 + (1 - k) * Math.PI * 2); c.stroke();
            }
            // 札（相棒の頭の上）
            if (q.mark) { const k = q.mark.t, al = k > 1.5 ? (1.6 - k) * 10 : k < 0.1 ? k * 10 : 1, rise = k > 1.5 ? (k - 1.5) * 10 * 3 * s : 0; A.drawMark(c, ox + q.x * S + Math.sin(now * 2) * s * 0.5, oy + (q.y - 1.2) * S + rise, s, q.mark.k, clamp(al, 0, 1)); }
            this.drawHud(c, s);
        },
        // マスごとの濃さ（0〜1）を、1マス1点の絵にしてから広げて重ねる
        overlay(c, k, x0, y0, x1, y1, fn, rgb, ox, oy) {
            const w = x1 - x0 + 1, h = y1 - y0 + 1, S = this.S; if (w <= 0 || h <= 0) return;
            this._ov = this._ov || []; let o = this._ov[k]; if (!o) { o = this._ov[k] = document.createElement('canvas'); }
            if (o.width !== w || o.height !== h) { o.width = w; o.height = h; }
            const x = o.getContext('2d'), im = x.createImageData(w, h), d = im.data;
            for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const a = fn(x0 + i, y0 + j), p = (j * w + i) * 4; d[p] = rgb[0]; d[p + 1] = rgb[1]; d[p + 2] = rgb[2]; d[p + 3] = Math.round(clamp(a, 0, 1) * 255); }
            x.putImageData(im, 0, 0);
            c.save(); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.drawImage(o, ox + (x0 - 0.5) * S + S / 2, oy + (y0 - 0.5) * S + S / 2, w * S, h * S); c.restore();
        },
        palEar() { const st = this.st, q = st.pal; if (q.mark && q.mark.k === 'question') return 'one'; if (q.mark && (q.mark.k === 'sad')) return 'down'; if (q.mark && q.mark.k === 'fog' || this.fogFront() >= 0 && this.phase() !== 'day') return 'shake'; if (q.curl > 0) return 'down'; return 'up'; },
        drawHud(c, s) {
            const st = this.st, cv = this.el.cv, p = st.p, q = st.pal;
            // 紐（体力）
            const rope = (x, y, len, k, col) => { c.fillStyle = A.C.ink[1]; c.fillRect(x - 2, y - 2, 6, 10); c.fillRect(x + len * k + 2, y - 2, 6, 10); c.fillStyle = 'rgba(39,37,31,0.35)'; c.fillRect(x + 4, y + 1, len, 4); c.fillStyle = col; c.fillRect(x + 4, y, len * k, 5); c.fillStyle = 'rgba(255,255,255,0.3)'; for (let i = 8; i < len * k; i += 10) c.fillRect(x + 4 + i, y, 2, 5); };
            c.fillStyle = 'rgba(241,234,219,0.82)'; c.fillRect(8, 12, 200, 42); c.fillRect(cv.width / 2 - 30, 52 + 2, 60, 20); // 暗い所でも読めるように、紙の色をしく
            const pk = clamp(p.hp / p.max, 0, 1); rope(16, 22, 180, pk, pk < 0.25 ? A.C.shu : A.C.straw[1]);
            const qk = q.curl > 0 ? 0 : clamp(q.hp / 60, 0, 1); rope(16, 40, 110, qk, (D.PAL_COLORS[q.s.color] || D.PAL_COLORS[0]).body);
            c.font = '14px "DotGothic16", sans-serif'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillStyle = A.C.ink[1]; c.fillText(q.s.name + (q.wait ? '・待つ' : ''), 140, 43);
            // 空の時計（半円の窓に太陽と月）
            const cx = cv.width / 2, cy = 52, r = 34, d = this.dayLen();
            c.save(); c.beginPath(); c.arc(cx, cy, r, Math.PI, 0); c.closePath(); c.fillStyle = A.C.paper[0]; c.fill(); c.clip();
            const soon = clamp((st.t - (d - 60)) / 60, 0, 1); if (soon > 0 && st.t < d + TIME.DUSK) { c.fillStyle = 'rgba(159,184,154,0.7)'; c.fillRect(cx - r, cy - r, r * soon * (st.t >= d ? 2 : 0.5), r); c.fillRect(cx + r - r * soon * (st.t >= d ? 2 : 0.5), cy - r, r * soon * 2, r); }
            if (st.t >= d + TIME.DUSK) { c.fillStyle = 'rgba(111,127,106,0.6)'; c.fillRect(cx - r, cy - r, 2 * r, r); }
            const sa = Math.PI + Math.PI * clamp(st.t / (d + TIME.DUSK), 0, 1); c.fillStyle = A.C.amber; c.beginPath(); c.arc(cx + Math.cos(sa) * r * 0.7, cy + Math.sin(sa) * r * 0.7, 6, 0, 7); c.fill();
            if (st.t >= d + TIME.DUSK) { const ma = Math.PI + Math.PI * (st.t - d - TIME.DUSK) / TIME.NIGHT; c.fillStyle = A.C.blue[1]; c.beginPath(); c.arc(cx + Math.cos(ma) * r * 0.7, cy + Math.sin(ma) * r * 0.7, 5, 0, 7); c.fill(); }
            c.restore();
            c.strokeStyle = A.C.ink[1]; c.lineWidth = 2; c.beginPath(); c.arc(cx, cy, r, Math.PI, 0); c.closePath(); c.stroke();
            c.font = '13px "DotGothic16", sans-serif'; c.textAlign = 'center'; c.fillStyle = A.C.ink[1]; c.fillText(`${st.day}日目`, cx, cy + 12);
        },

        // ---------------- 画面の部品 ----------------
        toast(t) { const el = this.el.toast; el.textContent = t; el.classList.add('on'); clearTimeout(this._tt); this._tt = setTimeout(() => el.classList.remove('on'), 2600); },
        renderGoal() {
            const st = this.st, el = this.el.goal; if (!st) return;
            const g = GOALS.find(x => !x.done(Object.assign({ day: st.day }, st)));
            el.hidden = st.goalOff || !g; if (g) el.textContent = g.text;
        },
        renderBar() {
            const st = this.st, B = this.el.bar; if (!st) return; B.innerHTML = '';
            st.p.bar.forEach((id, i) => {
                const b = document.createElement('button'); b.className = 'ws-slot' + (i === st.p.sel ? ' on' : ''); b.dataset.i = i;
                if (id && st.p.inv[id] > 0) { const img = A.icon(id), cv = document.createElement('canvas'); cv.width = 16; cv.height = 16; cv.getContext('2d').drawImage(img, 0, 0); b.appendChild(cv); b.title = ITEMS[id].name; const n = st.p.inv[id]; if (n > 1) { const sp = document.createElement('span'); sp.textContent = n; b.appendChild(sp); } }
                b.onclick = () => { st.p.sel = i; this.renderBar(); };
                B.appendChild(b);
            });
        },
        dialog(title, body, btns, noClose) {
            const d = this.el.dlg; d.innerHTML = '';
            const h = document.createElement('h3'); h.textContent = title; d.appendChild(h);
            if (typeof body === 'string') { const p = document.createElement('p'); p.textContent = body; p.style.whiteSpace = 'pre-line'; d.appendChild(p); } else d.appendChild(body);
            const row = document.createElement('div'); row.className = 'ws-btns';
            btns.forEach(([l, fn]) => { const b = document.createElement('button'); b.textContent = l; b.onclick = () => { d.hidden = true; fn(); }; row.appendChild(b); });
            d.appendChild(row); d.hidden = false; void noClose;
        },
        closePanel() { this.panel = null; this.el.panel.hidden = true; this.chestI = null; },
        stationNear(kind) { const p = this.st.p, t = this.st.w.t; for (let y = Math.floor(p.y) - 5; y <= Math.floor(p.y) + 3; y++) for (let x = Math.floor(p.x) - 5; x <= Math.floor(p.x) + 5; x++) { if (x < 0 || y < 0 || x >= G.W || y >= G.H) continue; const d = TILES[t[G.idx(x, y)]]; if (d && d.station === kind) return true; } return false; },
        canMake(r) { const inv = this.st.p.inv; return Object.entries(r.need).every(([id, n]) => (inv[id] || 0) >= n) && (!r.at || this.stationNear(r.at)); },
        make(r) {
            if (!this.canMake(r)) return; const st = this.st;
            for (const [id, n] of Object.entries(r.need)) this.take(id, n);
            this.give(r.out, r.n || 1); st.made[r.out] = true; ws('craft', { gap: 0 }); this.openInv(); this.renderGoal();
        },
        openInv() {
            const st = this.st, P0 = this.el.panel; this.panel = 'inv'; P0.innerHTML = ''; P0.hidden = false;
            const head = document.createElement('div'); head.className = 'ws-phead'; head.innerHTML = '<b>持ち物と作る</b>'; const x = document.createElement('button'); x.textContent = 'とじる'; x.onclick = () => this.closePanel(); head.appendChild(x); P0.appendChild(head);
            const wrap = document.createElement('div'); wrap.className = 'ws-cols2';
            const inv = document.createElement('div'); inv.className = 'ws-inv';
            const ids = Object.keys(st.p.inv).filter(id => st.p.inv[id] > 0);
            if (!ids.length) { const e = document.createElement('p'); e.textContent = 'まだ何も持っていない'; inv.appendChild(e); }
            ids.forEach(id => { const b = document.createElement('button'); b.className = 'ws-item'; const cv = document.createElement('canvas'); cv.width = 16; cv.height = 16; cv.getContext('2d').drawImage(A.icon(id), 0, 0); b.append(cv, Object.assign(document.createElement('span'), { textContent: `${ITEMS[id].name} ${st.p.inv[id]}` })); b.title = '押すと、選んでいる列に入れる'; b.onclick = () => { const p = st.p, j = p.bar.indexOf(id); if (j >= 0) p.bar[j] = null; p.bar[p.sel] = id; this.renderBar(); }; inv.appendChild(b); });
            const mk = document.createElement('div'); mk.className = 'ws-make';
            const known = r => Object.keys(r.need).some(id => st.got[id]);
            const list = RECIPES.slice().sort((a, b) => (this.canMake(b) - this.canMake(a)) || (known(b) - known(a)));
            list.forEach(r => {
                const row = document.createElement('div'); row.className = 'ws-recipe' + (this.canMake(r) ? ' ok' : '') + (known(r) ? '' : ' unknown');
                const cv = document.createElement('canvas'); cv.width = 16; cv.height = 16; cv.getContext('2d').drawImage(A.icon(r.out), 0, 0);
                const nm = document.createElement('span'); nm.className = 'ws-rn';
                if (known(r)) { nm.textContent = ITEMS[r.out].name + ((r.n || 1) > 1 ? ` ${r.n}こ` : ''); const need = document.createElement('small'); need.textContent = Object.entries(r.need).map(([id, n]) => `${ITEMS[id].name}${n}`).join('・') + (r.at ? `・${TILES[r.at === 'bench' ? T.BENCH : T.FURNACE].name}の近く` : ''); nm.appendChild(need); }
                else { nm.textContent = '？？？'; cv.style.filter = 'brightness(0)'; cv.style.opacity = '0.3'; }
                const b = document.createElement('button'); b.textContent = '作る'; b.disabled = !this.canMake(r); b.onclick = () => this.make(r);
                row.append(cv, nm, b); mk.appendChild(row);
            });
            wrap.append(inv, mk); P0.appendChild(wrap);
        },
        openChest(i) {
            const st = this.st, P0 = this.el.panel, box = st.chests[i] || (st.chests[i] = {}); this.panel = 'chest'; this.chestI = i; P0.innerHTML = ''; P0.hidden = false;
            const head = document.createElement('div'); head.className = 'ws-phead'; head.innerHTML = '<b>箱</b>'; const x = document.createElement('button'); x.textContent = 'とじる'; x.onclick = () => this.closePanel(); head.appendChild(x); P0.appendChild(head);
            const wrap = document.createElement('div'); wrap.className = 'ws-cols2';
            const col = (title, src, dst, toBox) => { const d = document.createElement('div'); d.className = 'ws-inv'; const h = document.createElement('small'); h.textContent = title; d.appendChild(h); Object.keys(src).filter(id => src[id] > 0).forEach(id => { const b = document.createElement('button'); b.className = 'ws-item'; const cv = document.createElement('canvas'); cv.width = 16; cv.height = 16; cv.getContext('2d').drawImage(A.icon(id), 0, 0); b.append(cv, Object.assign(document.createElement('span'), { textContent: `${ITEMS[id].name} ${src[id]}` })); b.onclick = () => { const n = src[id]; if (toBox) { if (!dst[id] && Object.keys(dst).length >= 24) { this.toast('箱がいっぱい'); return; } this.take(id, n); dst[id] = (dst[id] || 0) + n; } else { delete src[id]; this.give(id, n); } this.openChest(i); }; d.appendChild(b); }); return d; };
            wrap.append(col('持ち物。押すと箱へ', st.p.inv, box, true), col('箱の中。押すと持ち物へ', box, st.p.inv, false)); P0.appendChild(wrap);
        },
        openSig() {
            const st = this.st, P0 = this.el.panel, q = st.pal; this.panel = 'sig'; P0.innerHTML = ''; P0.hidden = false;
            const head = document.createElement('div'); head.className = 'ws-phead'; head.innerHTML = `<b></b>`; head.querySelector('b').textContent = q.s.name; const x = document.createElement('button'); x.textContent = 'とじる'; x.onclick = () => this.closePanel(); head.appendChild(x); P0.appendChild(head);
            const row = document.createElement('div'); row.className = 'ws-sig';
            const btn = (l, fn) => { const b = document.createElement('button'); b.textContent = l; b.onclick = fn; row.appendChild(b); };
            btn('ほめる', () => { const r = P.praise(q.s, st.play, true); this.closePanel(); this.mark(r ? 'note' : 'question'); if (!r) this.toast('何をほめたか、わからなかった'); });
            btn('しかる', () => { const r = P.praise(q.s, st.play, false); this.closePanel(); this.mark(r ? 'sad' : 'question'); });
            btn(q.wait ? '来る' : '待つ', () => { q.wait = !q.wait; this.closePanel(); });
            btn('手帳', () => this.openBook());
            P0.appendChild(row);
            const n = document.createElement('p'); n.className = 'ws-note'; n.textContent = 'ほめると、8秒前までにしたことを少し多く覚える。しかると少し減る。'; P0.appendChild(n);
        },
        openBook() {
            const st = this.st, P0 = this.el.panel, s = st.pal.s; this.panel = 'book'; P0.innerHTML = ''; P0.hidden = false;
            const head = document.createElement('div'); head.className = 'ws-phead'; head.innerHTML = '<b></b>'; head.querySelector('b').textContent = `${s.name}の手帳`; const x = document.createElement('button'); x.textContent = 'とじる'; x.onclick = () => this.closePanel(); head.appendChild(x); P0.appendChild(head);
            const L = document.createElement('div'); L.className = 'ws-book';
            const old = document.createElement('div'); old.className = 'ws-line old'; old.textContent = '古い結び目。まだ読めない'; L.appendChild(old);
            if (!s.knots.length) { const e = document.createElement('p'); e.textContent = 'まだ何も書いていない。いっしょに掘ると、くせを覚える。'; L.appendChild(e); }
            s.knots.forEach(k => {
                const r = document.createElement('div'); r.className = 'ws-line' + (k.on ? '' : ' off');
                const t = document.createElement('span'); t.textContent = P.line(k); r.appendChild(t);
                const b = (l, fn, on) => { const e = document.createElement('button'); e.textContent = l; if (on) e.className = 'on'; e.onclick = () => { fn(); this.openBook(); }; r.appendChild(e); };
                b('そのまま', () => { if (!k.on && !P.setOn(s, k.key, true)) this.toast(`同時に使えるのは${P.SLOTS}つまで`); }, k.on);
                b('休む', () => P.setOn(s, k.key, false), !k.on);
                b('忘れて', () => { if (confirm('この結び目をほどきますか？')) P.drop(s, k.key); });
                L.appendChild(r);
            });
            P0.appendChild(L);
        }
    };
    window.Wasure = WS;
})();
