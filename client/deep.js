// =====================================================================
// 🕯 灯の底（あかりのそこ・2026-12-05）: 暗い地下の国を、細い剣ひとつで進む。横から見たアクション
//   ・さす（Z / J）: 前を細い剣でさす。敵の弾をさすと消せる
//   ・パリィ（X / K）: 敵の攻撃（やり・はさみ・弾）が当たる瞬間に合わせると、はじいて敵に「すき」ができる（すきの敵には ×2）。弾ははね返る
//   ・回避（C / L / Shift）: すばやく走りぬける。その間は当たらない。ぎりぎりでよけると「見切り」（次のさす ×2）
//   ・ふいうち: 敵の後ろからさすと ×3。敵はふり向くのがおそいので、回避で後ろへまわる。こうらむしは前からはほとんど効かない
//   ・敵が落とす「たましい」を集めると Lv が上がり、3つから1つ選ぶ（自動でたたかう武器・力。武器4つ・力4つまで・Lv5まで）
//   ・5分で「大あごの番人」、10分で「底の主」。底の主をたおすと夜明け（クリア）
//   ・1回ごとに「灯のかけら」を持ち帰って、🔓 ひらく で新しい武器・力をふやしたり、ずっと強くなったりする
//   記録: localStorage 'inamu_deep'（アカウントにも送る）。Meta.emit('deep', 'result', ...) で実績・ミッション・ランキング
// =====================================================================
(function () {
    'use strict';
    const SAVE = 'inamu_deep';
    const GROUND = 440, WORLD_W = 2400, GRAV = 1900, RUN_SEC = 600, BOSS1_AT = 300;
    const PLATS = [[300, 330, 170], [700, 270, 150], [1050, 340, 200], [1400, 260, 160], [1750, 330, 180], [2100, 280, 150]]; // [x, y, 幅]
    const sfx = (k, o) => { try { if (window.SoundManager) SoundManager.sfx('dp', k, o || { gap: 40 }); } catch (e) {} };
    const rnd = (a, b) => a + Math.random() * (b - a);
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

    // ---------------- 武器（自動でたたかう）・力 ----------------
    //   cost: 🔓 ひらく のときの灯のかけら（0 = はじめから使える）
    const WEAPONS = {
        orbit: { icon: '🔥', name: 'めぐる灯', cost: 0, desc: lv => `まわりを灯が ${[1, 2, 2, 3, 4][lv - 1]}つ回る（${7 + lv * 3}）` },
        needle: { icon: '🗡', name: '影の針', cost: 0, desc: lv => `近い敵へ針を ${[1, 1, 2, 2, 3][lv - 1]}本とばす（${10 + lv * 4}${lv >= 3 ? '・つらぬく' : ''}）` },
        quake: { icon: '🌊', name: '地走り', cost: 30, desc: lv => `地面を走る波を左右へ（${18 + lv * 6}・とどく ${300 + lv * 40}）` },
        aura: { icon: '⭕', name: '光の輪', cost: 40, desc: lv => `まわりの敵を少しずつけずる（広さ ${55 + lv * 10}・${3 + lv * 1.5}）` },
        blade: { icon: '🌀', name: 'はね返る刃', cost: 50, desc: lv => `前へ投げてもどってくる刃 ${[1, 1, 2, 2, 3][lv - 1]}つ（${14 + lv * 5}・つらぬく）` },
        star: { icon: '🌠', name: '星の雨', cost: 80, desc: lv => `敵に星を ${[1, 2, 2, 3, 4][lv - 1]}つ落とす（${26 + lv * 8}・まわりにも）` }
    };
    const PASSIVES = {
        might: { icon: '💪', name: '力の石', cost: 0, desc: '全部の攻撃 +15%' },
        vigor: { icon: '🕯', name: '灯の器', cost: 0, desc: '灯（体力）の最大 +1・1つ回復' },
        magnet: { icon: '🧲', name: '引きよせ', cost: 0, desc: 'たましいを引きよせる広さ +30%' },
        swift: { icon: '🪶', name: '風の羽', cost: 20, desc: '走る速さ +8%' },
        parry: { icon: '🛡', name: '受け流しの心得', cost: 30, desc: 'パリィの受けつけ +0.04秒・すきが長く' },
        shadow: { icon: '🌑', name: '影の心得', cost: 30, desc: 'ふいうち ×+0.6' },
        haste: { icon: '⏩', name: '速い手', cost: 50, desc: '武器の待ち時間 −8%' },
        step: { icon: '💨', name: '風の足', cost: 30, desc: '回避の待ち時間 −12%' }
    };
    const PERMS = [
        { id: 'hp', icon: '🕯', name: '灯をふやす', desc: 'はじめの灯（体力）+1', max: 3, cost: lv => 60 * (lv + 1) },
        { id: 'atk', icon: '🗡', name: '剣をとぐ', desc: 'さす力 +10%', max: 5, cost: lv => 40 * (lv + 1) },
        { id: 'pick', icon: '🧲', name: 'たましい集め', desc: '引きよせる広さ +10%', max: 5, cost: lv => 30 * (lv + 1) }
    ];
    const MAXLV = 5, W_SLOTS = 4, P_SLOTS = 4;

    // ---------------- 地底のむし ----------------
    //   atk: 近くでかまえて（wind）→ 攻撃（act・パリィできる）→ すき（rec）。shoot: 弾（パリィではね返る）
    const FOES = {
        crawl: { name: 'はいむし', hp: 20, spd: 55, r: 16, xp: 1, col: '#7fd3ff', turn: 0.55 },
        hop: { name: 'とびむし', hp: 28, spd: 95, r: 14, xp: 2, col: '#b5ff7f', turn: 0.4, hop: true },
        lance: { name: 'やりむし', hp: 45, spd: 70, r: 17, xp: 3, col: '#ffb27f', turn: 0.6, atk: { range: 120, wind: 0.6, act: 0.22, rec: 0.75, reach: 78 } },
        wing: { name: 'はねむし', hp: 18, spd: 110, r: 13, xp: 2, col: '#d59bff', turn: 0.2, fly: true, shoot: { cd: 2.8, wind: 0.5 } },
        shell: { name: 'こうらむし', hp: 70, spd: 40, r: 21, xp: 4, col: '#ffe27f', turn: 0.8, shield: true, atk: { range: 85, wind: 0.75, act: 0.2, rec: 0.85, reach: 62 } },
        boss1: { name: '大あごの番人', hp: 1400, spd: 120, r: 46, xp: 60, col: '#ff8a7a', turn: 0.7, boss: 1 },
        boss2: { name: '底の主', hp: 3600, spd: 140, r: 40, xp: 150, col: '#9fb4ff', turn: 0.35, boss: 2, fly: true }
    };

    const DW = {
        el: {}, raf: 0, g: null, keys: {}, press: {}, last: 0,
        isOpen() { return !!(this.el.root && !this.el.root.hidden); },
        activityKey() { return 'deep'; },
        // ---------------- 記録 ----------------
        data() {
            if (this._d) return this._d;
            let d = null; try { d = JSON.parse(localStorage.getItem(SAVE) || 'null'); } catch (e) {}
            d = Object.assign({ ember: 0, unl: {}, perm: {}, runs: 0, best: 0, clears: 0, kills: 0, bosses: 0 }, d || {});
            d.unl = d.unl || {}; d.perm = d.perm || {};
            return (this._d = d);
        },
        saveData() { try { localStorage.setItem(SAVE, JSON.stringify(this.data())); } catch (e) {} },
        unlocked(id) { const W = WEAPONS[id] || PASSIVES[id]; return !!W && (W.cost === 0 || !!this.data().unl[id]); },
        allUnlocked() { return Object.keys(WEAPONS).concat(Object.keys(PASSIVES)).every(id => this.unlocked(id)); },
        hasSave() { return this.data().runs > 0; },
        homeRecords() {
            const d = this.data();
            return [['出発', `${d.runs}回`], ['いちばん長く', d.best ? mmss(d.best) : 'まだ'], ['夜明け', `${d.clears}回`], ['たおした', `${d.kills.toLocaleString()}ひき`], ['灯のかけら', `${d.ember.toLocaleString()}`]];
        },

        // ---------------- 画面 ----------------
        init() {
            const root = document.createElement('div');
            root.id = 'dp-root'; root.className = 'mg-root'; root.hidden = true;
            root.innerHTML = `
                <div id="dp-menu" class="bg-panel dp-panel">
                    <h2>🕯 灯の底</h2>
                    <p class="dp-lead">光のとどかない地下の国。小さな灯もりが、細い剣ひとつで底をめざす。</p>
                    <div class="dp-rec" id="dp-rec"></div>
                    <button id="dp-go" class="bg-big">▶ 出発する</button>
                    <div class="bg-choice"><button id="dp-unlock">🔓 ひらく（武器・力）</button><button id="dp-howto">📖 たたかい方</button></div>
                    <button id="dp-close" class="bg-back">🏠 ホーム</button>
                </div>
                <div id="dp-game" hidden>
                    <canvas id="dp-canvas"></canvas>
                    <div class="dp-top"><button id="dp-pause" title="止める">⏸</button></div>
                    <div id="dp-pad">
                        <div class="dp-pad-l"><button data-k="left">◀</button><button data-k="right">▶</button></div>
                        <div class="dp-pad-r"><button data-k="dodge" class="dp-b-dodge">💨<small>回避</small></button><button data-k="parry" class="dp-b-parry">🛡<small>パリィ</small></button><button data-k="attack" class="dp-b-atk">🗡<small>さす</small></button><button data-k="jump" class="dp-b-jump">⤒<small>とぶ</small></button></div>
                    </div>
                </div>
                <div id="dp-dialog" hidden><div class="bg-panel dp-panel" id="dp-dialog-body"></div></div>`;
            document.body.appendChild(root);
            const $ = id => root.querySelector('#' + id);
            this.el = { root, menu: $('dp-menu'), game: $('dp-game'), canvas: $('dp-canvas'), dialog: $('dp-dialog'), body: $('dp-dialog-body'), rec: $('dp-rec'), pad: $('dp-pad') };
            this.ctx = this.el.canvas.getContext('2d');
            $('dp-go').onclick = () => this.start();
            $('dp-unlock').onclick = () => this.openUnlock();
            $('dp-howto').onclick = () => this.openHowto();
            $('dp-close').onclick = () => this.close();
            $('dp-pause').onclick = () => this.pause();
            // ⌨ キー
            const KEYMAP = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'jump', KeyW: 'jump', Space: 'jump', KeyZ: 'attack', KeyJ: 'attack', KeyX: 'parry', KeyK: 'parry', KeyC: 'dodge', KeyL: 'dodge', ShiftLeft: 'dodge', ShiftRight: 'dodge' };
            window.addEventListener('keydown', e => {
                if (!this.isOpen() || !this.g || this.g.over) return;
                if (e.code === 'Escape' || e.code === 'KeyP') { if (this.g.paused) this.resume(); else this.pause(); e.preventDefault(); return; }
                const k = KEYMAP[e.code]; if (!k) return;
                e.preventDefault(); if (!this.keys[k]) this.press[k] = performance.now(); this.keys[k] = true;
            });
            window.addEventListener('keyup', e => { const k = KEYMAP[e.code]; if (k) this.keys[k] = false; });
            window.addEventListener('blur', () => { this.keys = {}; });
            // 📱 画面のボタン（何本の指でも）
            this.el.pad.querySelectorAll('button').forEach(b => {
                const k = b.dataset.k;
                const on = e => { e.preventDefault(); if (!this.keys[k]) this.press[k] = performance.now(); this.keys[k] = true; b.classList.add('on'); };
                const off = e => { e.preventDefault(); this.keys[k] = false; b.classList.remove('on'); };
                b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('pointerleave', off);
            });
            window.addEventListener('resize', () => { if (this.isOpen()) this.layout(); });
            document.addEventListener('visibilitychange', () => { if (document.hidden && this.g && !this.g.over && !this.g.paused && !this.g.choose) this.pause(); });
            this.bg = this.makeBg();
        },
        open() {
            if (!this.el.root) this.init();
            if (window.closeOtherGames) closeOtherGames(this);
            this.el.root.hidden = false;
            this.toMenu();
        },
        close() {
            if (this.g && !this.g.over) this.finish(false, true);
            this.stop(); this.g = null;
            if (this.el.root) this.el.root.hidden = true;
        },
        stop() { cancelAnimationFrame(this.raf); this.raf = 0; },
        toMenu() {
            this.stop(); this.g = null;
            this.el.game.hidden = true; this.el.dialog.hidden = true; this.el.menu.hidden = false;
            this.renderRec();
        },
        renderRec() {
            const r = this.el.rec; r.innerHTML = '';
            this.homeRecords().forEach(([a, b]) => { const s = document.createElement('span'); s.textContent = `${a} ${b}`; r.appendChild(s); });
        },
        dialog(title, html, buttons) {
            const B = this.el.body; B.innerHTML = '';
            const h = document.createElement('h3'); h.textContent = title; B.appendChild(h);
            if (html) { const p = document.createElement('div'); p.className = 'dp-dtext'; if (typeof html === 'string') p.innerHTML = html; else p.appendChild(html); B.appendChild(p); }
            const row = document.createElement('div'); row.className = 'bg-choice dp-drow';
            (buttons || []).forEach(([t, fn, cls]) => { const b = document.createElement('button'); b.textContent = t; if (cls) b.className = cls; b.onclick = fn; row.appendChild(b); });
            B.appendChild(row);
            this.el.dialog.hidden = false;
        },
        openHowto() {
            this.dialog('📖 たたかい方', `
                <p><b>動く</b> ← → / A D　<b>とぶ</b> ↑ / W / スペース</p>
                <p><b>🗡 さす</b> Z / J … 前を細い剣でさす。敵の弾もさして消せる。</p>
                <p><b>🛡 パリィ</b> X / K … 敵の攻撃が当たる瞬間に合わせると、はじいて敵に「すき」ができる（すきの敵には ×2）。弾ははね返る。早すぎると空ぶり。</p>
                <p><b>💨 回避</b> C / L / Shift … すばやく走りぬける。その間は当たらない。ぎりぎりでよけると「見切り」（次のさす ×2）。</p>
                <p><b>🌑 ふいうち</b> … 敵の後ろからさすと ×3。むしはふり向くのがおそいので、回避やジャンプで後ろへまわろう。こうらむしは前からはほとんど効かない。</p>
                <p><b>✨ たましい</b> … たおした敵が落とす光。集めると Lv が上がり、自動でたたかう武器や力を3つから1つ選べる。</p>
                <p>5分で「大あごの番人」、10分で「底の主」が来る。底の主をたおすと夜明け。持ち帰った「灯のかけら」で 🔓 ひらく。</p>
                <p>スマホは画面の下のボタン（横向きがおすすめ）。Esc / P で止める。</p>`, [['とじる', () => { this.el.dialog.hidden = true; }]]);
        },
        openUnlock() {
            const d = this.data(), box = document.createElement('div');
            const head = document.createElement('p'); head.className = 'dp-ember'; head.textContent = `🕯 灯のかけら ${d.ember.toLocaleString()}`; box.appendChild(head);
            const grid = document.createElement('div'); grid.className = 'dp-unl';
            const card = (icon, name, desc, cost, got, onbuy, note) => {
                const b = document.createElement('button'); b.className = 'dp-card' + (got ? ' got' : d.ember >= cost ? ' can' : ' poor');
                b.innerHTML = `<span class="dp-ic">${icon}</span><b></b><small></small><em></em>`;
                b.querySelector('b').textContent = name; b.querySelector('small').textContent = desc; b.querySelector('em').textContent = got ? (note || '✅ ひらいた') : `🕯 ${cost}`;
                b.onclick = () => { if (got) return; if (d.ember < cost) { sfx('miss', { gap: 0 }); return; } onbuy(); };
                grid.appendChild(b);
            };
            const buy = (cost, fn) => { d.ember -= cost; fn(); this.saveData(); sfx('level', { gap: 0 }); if (window.Meta) Meta.emit('deep', 'unlock', { all: this.allUnlocked() }); this.openUnlock(); };
            for (const [id, W] of Object.entries(WEAPONS)) if (W.cost) card(W.icon, `武器: ${W.name}`, W.desc(1), W.cost, this.unlocked(id), () => buy(W.cost, () => { d.unl[id] = 1; }));
            for (const [id, P] of Object.entries(PASSIVES)) if (P.cost) card(P.icon, `力: ${P.name}`, P.desc, P.cost, this.unlocked(id), () => buy(P.cost, () => { d.unl[id] = 1; }));
            for (const P of PERMS) { const lv = d.perm[P.id] || 0, max = lv >= P.max; card(P.icon, `${P.name} ${lv}/${P.max}`, `${P.desc}（ずっと）`, max ? 0 : P.cost(lv), max, () => buy(P.cost(lv), () => { d.perm[P.id] = lv + 1; }), '✅ いちばん上'); }
            box.appendChild(grid);
            this.dialog('🔓 ひらく', box, [['とじる', () => { this.el.dialog.hidden = true; this.renderRec(); }]]);
        },
        layout() {
            const c = this.el.canvas, w = window.innerWidth, h = window.innerHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
            c.style.width = w + 'px'; c.style.height = h + 'px'; c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
            this.touch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
            this.el.pad.hidden = !this.touch;
            // 見える広さ（世界の単位）: 横 800 くらい。たて長の画面でも横 560 はかならず見える
            const s = Math.min(w / 560, Math.max(w / 800, h / 460)) * dpr;
            this.view = { s, w: c.width / s, h: c.height / s, pad: (this.touch ? 165 : 40) * dpr / s };
        },

        // ---------------- 1回の出発 ----------------
        start() {
            const d = this.data(), perm = d.perm;
            const maxHp = 5 + (perm.hp || 0);
            this.g = {
                t: 0, over: false, paused: false, choose: null, stop: 0, shake: 0, flash: 0,
                p: { x: 300, y: GROUND, vx: 0, vy: 0, face: 1, onGround: true, hp: maxHp, maxHp, inv: 0, atkT: 0, atkCD: 0, atkHit: new Set(), parryT: 0, parryCD: 0, parryOK: false, dodgeT: 0, dodgeCD: 0, dodgeDir: 1, mikiri: 0, mikiriShown: false, jumpBuf: 0, coyote: 0, walk: 0 },
                foes: [], shots: [], orbs: [], gems: [], fx: [], texts: [], waves: [],
                xp: 0, lv: 1, need: this.needXp(1), xpAll: 0, kills: 0, parries: 0, backs: 0, mikiris: 0, dodges: 0,
                weapons: {}, passives: {}, wcd: {}, spawnT: 1, boss1: false, boss2: false, bossKills: 0, clear: false, pending: 0, swarm: {}
            };
            this.keys = {}; this.press = {};
            this.el.menu.hidden = true; this.el.dialog.hidden = true; this.el.game.hidden = false;
            this.layout(); this.motes = null;
            sfx('start', { gap: 0 });
            this.last = performance.now(); this.stop(); this.raf = requestAnimationFrame(t => this.frame(t));
        },
        needXp(lv) { return 5 + (lv - 1) * 4 + Math.floor((lv - 1) * (lv - 1) * 0.15); },
        wl(id) { return (this.g && this.g.weapons[id]) || 0; },
        pl(id) { return (this.g && this.g.passives[id]) || 0; },
        might() { return (1 + 0.15 * this.pl('might')); },
        pause() {
            const g = this.g; if (!g || g.over || g.choose) return;
            g.paused = true; this.keys = {};
            this.dialog('⏸ 止めている', this.buildList(), [['▶ つづける', () => this.resume(), 'bg-big'], ['🚪 やめて帰る（かけらは持ち帰る）', () => { this.el.dialog.hidden = true; this.finish(false, true); }]]);
        },
        resume() { const g = this.g; if (!g) return; g.paused = false; this.el.dialog.hidden = true; this.last = performance.now(); },
        // 今持っている武器・力
        buildList() {
            const g = this.g, box = document.createElement('div'); box.className = 'dp-have';
            const add = (icon, name, lv) => { const s = document.createElement('span'); s.textContent = `${icon} ${name} Lv${lv}`; box.appendChild(s); };
            Object.entries(g.weapons).forEach(([id, lv]) => add(WEAPONS[id].icon, WEAPONS[id].name, lv));
            Object.entries(g.passives).forEach(([id, lv]) => add(PASSIVES[id].icon, PASSIVES[id].name, lv));
            if (!box.children.length) box.textContent = '（まだ細い剣だけ）';
            return box;
        },
        frame(now) {
            this.raf = requestAnimationFrame(t => this.frame(t));
            const g = this.g; if (!g) return;
            let dt = Math.min(0.05, (now - this.last) / 1000); this.last = now;
            if (!g.paused && !g.choose && !g.over) {
                if (g.stop > 0) { g.stop -= dt; dt = 0; }
                const n = dt > 1 / 50 ? 2 : 1;
                for (let i = 0; i < n; i++) this.update(dt / n);
            }
            this.draw();
        },
        // ---------------- うごき ----------------
        update(dt) {
            const g = this.g, p = g.p;
            if (!dt) return;
            g.t += dt;
            this.updatePlayer(dt);
            this.spawn(dt);
            this.updateFoes(dt);
            this.updateOrbs(dt);
            this.updateWeapons(dt);
            this.updateGems(dt);
            for (const f of g.fx) f.life -= dt;
            g.fx = g.fx.filter(f => f.life > 0);
            for (const t of g.texts) { t.life -= dt; t.y -= 30 * dt; }
            g.texts = g.texts.filter(t => t.life > 0);
            g.shake = Math.max(0, g.shake - dt * 30); g.flash = Math.max(0, g.flash - dt * 3);
            if (p.hp <= 0) this.finish(false);
            else if (g.pending > 0 && !g.choose) this.levelUp();
        },
        pressed(k, win) { const t = this.press[k]; if (t && performance.now() - t <= (win || 130)) { this.press[k] = 0; return true; } return false; },
        updatePlayer(dt) {
            const g = this.g, p = g.p, K = this.keys;
            const spd = 250 * (1 + 0.08 * this.pl('swift'));
            p.inv = Math.max(0, p.inv - dt); p.atkCD = Math.max(0, p.atkCD - dt); p.parryCD = Math.max(0, p.parryCD - dt); p.dodgeCD = Math.max(0, p.dodgeCD - dt); p.mikiri = Math.max(0, p.mikiri - dt);
            if (p.parryT > 0) { p.parryT -= dt; if (p.parryT <= 0 && !p.parryOK) p.parryCD = 0.45; }
            if (p.atkT > 0) p.atkT -= dt;
            // 💨 回避
            if (this.pressed('dodge') && p.dodgeCD <= 0 && p.dodgeT <= 0) {
                p.dodgeDir = K.left && !K.right ? -1 : K.right && !K.left ? 1 : p.face; p.face = p.dodgeDir;
                p.dodgeT = 0.22; p.inv = Math.max(p.inv, 0.3); p.dodgeCD = 0.55 * Math.pow(0.88, this.pl('step')); p.mikiriShown = false; g.dodges++;
                sfx('dodge'); this.puff(p.x, p.y - 10, 6, '#9fc3ff');
            }
            if (p.dodgeT > 0) {
                p.dodgeT -= dt; p.vx = p.dodgeDir * 640; p.vy = Math.min(p.vy, 0) * 0.5;
                if (Math.random() < 0.6) g.fx.push({ k: 'ghost', x: p.x, y: p.y, face: p.face, life: 0.2, max: 0.2 });
            } else {
                const dir = (K.right ? 1 : 0) - (K.left ? 1 : 0);
                p.vx = dir * spd; if (dir && p.atkT <= 0) p.face = dir;
                if (dir && p.onGround) p.walk += dt * 10;
            }
            // ⤒ ジャンプ（地面をはなれて少しの間・ボタンを少し早く押してもとべる）
            p.coyote = p.onGround ? 0.1 : p.coyote - dt;
            if (this.pressed('jump', 120)) p.jumpBuf = 0.12; else p.jumpBuf -= dt;
            if (p.jumpBuf > 0 && p.coyote > 0) { p.vy = -640; p.onGround = false; p.coyote = 0; p.jumpBuf = 0; sfx('jump'); }
            if (!K.jump && p.vy < -200) p.vy += GRAV * dt * 1.4; // はなすと低く
            // 🗡 さす
            if (this.pressed('attack') && p.atkCD <= 0 && p.dodgeT <= 0) { p.atkT = 0.2; p.atkCD = 0.3; p.atkHit = new Set(); sfx('slash'); }
            // 🛡 パリィ
            if (this.pressed('parry') && p.parryCD <= 0 && p.parryT <= 0) { p.parryT = 0.2 + 0.04 * this.pl('parry'); p.parryOK = false; sfx('guard'); }
            // 動く・落ちる
            const py0 = p.y;
            p.vy += GRAV * dt; p.x += p.vx * dt; p.y += p.vy * dt;
            p.x = clamp(p.x, 16, WORLD_W - 16);
            p.onGround = false;
            if (p.y >= GROUND) { p.y = GROUND; p.vy = 0; p.onGround = true; }
            else if (p.vy >= 0 && !(K.down)) for (const [x, y, w] of PLATS) if (p.x > x - 4 && p.x < x + w + 4 && py0 <= y + 1 && p.y >= y) { p.y = y; p.vy = 0; p.onGround = true; }
            // 🗡 さした先に当たる（0.04〜0.14秒のあいだ）
            if (p.atkT > 0.06 && p.atkT < 0.17) this.thrust();
        },
        // さす: 前の細い四角
        thrustBox() { const p = this.g.p; return { x1: p.face > 0 ? p.x + 6 : p.x - 92, x2: p.face > 0 ? p.x + 92 : p.x - 6, y1: p.y - 34, y2: p.y - 8 }; },
        thrust() {
            const g = this.g, p = g.p, B = this.thrustBox();
            for (const e of g.foes) {
                if (e.dead || p.atkHit.has(e)) continue;
                if (e.x + e.r < B.x1 || e.x - e.r > B.x2 || e.y - e.r * 1.6 > B.y2 || e.y < B.y1 - 4) continue;
                p.atkHit.add(e);
                const back = (p.x - e.x) * e.face < 0 && !e.stun;
                let m = 12 * (1 + 0.1 * (this.data().perm.atk || 0)) * this.might(), tag = '';
                if (back) { m *= 3 + 0.6 * this.pl('shadow'); tag = 'ふいうち！'; g.backs++; }
                if (e.stun > 0) { m *= 2; tag = tag || 'すき！'; }
                if (p.mikiri > 0) { m *= 2; p.mikiri = 0; tag = tag || '見切り！'; }
                if (FOES[e.t].shield && !back && !(e.stun > 0)) { m *= 0.15; tag = 'カキン'; sfx('clank'); this.puff(e.x - e.face * -e.r, e.y - e.r, 5, '#ffe27f'); }
                this.hurtFoe(e, m, tag, back ? '#d9a6ff' : '#fff');
                if (back || e.stun > 0) { g.stop = 0.07; g.shake = 5; }
                e.vx += p.face * (FOES[e.t].boss ? 20 : 160);
            }
            // 敵の弾をさすと消える
            for (const o of g.orbs) if (o.foe && o.x > B.x1 && o.x < B.x2 && o.y > B.y1 - 8 && o.y < B.y2 + 8) { o.dead = true; this.puff(o.x, o.y, 6, '#d59bff'); sfx('clank'); }
        },
        hurtFoe(e, dmg, tag, col) {
            const g = this.g; if (e.dead) return;
            dmg = Math.max(1, Math.round(dmg));
            e.hp -= dmg; e.flash = 0.12;
            g.texts.push({ x: e.x + rnd(-8, 8), y: e.y - e.r * 2 - 6, text: tag ? `${tag} ${dmg}` : String(dmg), col: col || '#fff', life: tag ? 0.9 : 0.6, size: tag ? 18 : 13 });
            sfx(tag === 'ふいうち！' ? 'back' : 'hit');
            if (e.hp <= 0) this.killFoe(e);
        },
        killFoe(e) {
            const g = this.g, F = FOES[e.t];
            e.dead = true; g.kills++;
            this.puff(e.x, e.y - e.r, F.boss ? 40 : 10, F.col);
            let xp = Math.round(F.xp * (1 + g.t / 400));
            if (F.boss) {
                g.bossKills++; g.shake = 14; g.stop = 0.25; sfx('boss');
                for (let i = 0; i < 12; i++) g.gems.push({ x: e.x + rnd(-60, 60), y: e.y - rnd(10, 80), vy: -rnd(100, 300), v: Math.ceil(xp / 12), big: true });
                if (F.boss === 2) { g.clear = true; setTimeout(() => { if (this.g === g && !g.over) this.finish(true); }, 1200); }
                return;
            }
            g.gems.push({ x: e.x, y: e.y - 8, vy: -160, v: xp, big: xp >= 5 });
            if (Math.random() < 0.015) g.gems.push({ x: e.x, y: e.y - 8, vy: -200, heal: true });
        },
        // 🩸 当たった（パリィ・回避は呼ぶ前に見る）
        hurtPlayer(n) {
            const g = this.g, p = g.p;
            if (p.inv > 0) return false;
            p.hp -= n; p.inv = 1.0; g.shake = 9; g.flash = 0.6; g.stop = 0.08;
            sfx('hurt', { gap: 0 }); this.puff(p.x, p.y - 20, 10, '#ff6a6a');
            return true;
        },
        // 攻撃が来た: パリィ → はじく / 回避中 → 見切り / ほかは当たる。返すのは 'parry' | 'dodge' | 'hit' | ''
        incoming(e, dmg) {
            const g = this.g, p = g.p;
            if (p.parryT > 0) {
                p.parryOK = true; p.parryT = 0; p.parryCD = 0.15; p.inv = Math.max(p.inv, 0.35); g.parries++;
                if (e) { e.stun = (FOES[e.t].boss ? 1.6 : 1.4) * (1 + 0.2 * this.pl('parry')); e.st = 'stun'; e.vx = -e.face * 140; }
                g.stop = 0.12; g.shake = 7; g.flash = 0.25;
                g.texts.push({ x: p.x, y: p.y - 64, text: 'パリィ！', col: '#8fd8ff', life: 0.8, size: 20 });
                g.fx.push({ k: 'ring', x: p.x + p.face * 18, y: p.y - 22, life: 0.3, max: 0.3 });
                sfx('parry', { gap: 0 });
                return 'parry';
            }
            if (p.dodgeT > 0 || (p.inv > 0 && p.dodgeCD > 0.2)) {
                if (!p.mikiriShown) { p.mikiriShown = true; p.mikiri = 1.5; g.mikiris++; g.texts.push({ x: p.x, y: p.y - 60, text: '見切り', col: '#b5ffcf', life: 0.7, size: 15 }); }
                return 'dodge';
            }
            return this.hurtPlayer(dmg) ? 'hit' : '';
        },
        // ---------------- むしが出てくる ----------------
        spawn(dt) {
            const g = this.g, v = this.view, cam = this.camX();
            if (!g.boss1 && g.t >= BOSS1_AT) { g.boss1 = true; this.addFoe('boss1', this.edgeX(cam, v)); this.banner('大あごの番人'); }
            if (!g.boss2 && g.t >= RUN_SEC) { g.boss2 = true; this.addFoe('boss2', this.edgeX(cam, v)); this.banner('底の主'); }
            for (const at of [120, 240, 420, 540]) if (g.t >= at && !g.swarm[at]) { g.swarm[at] = 1; for (let i = 0; i < 12; i++) this.addFoe(at >= 400 ? 'hop' : 'crawl', this.edgeX(cam, v) + rnd(-60, 60)); }
            g.spawnT -= dt; if (g.spawnT > 0) return;
            const bossOn = g.foes.some(e => FOES[e.t].boss && !e.dead);
            g.spawnT = Math.max(0.3, 1.5 - g.t / 240) * (bossOn ? 2.2 : 1);
            if (g.foes.length >= 70) return;
            const t = g.t, pool = [['crawl', 10]];
            if (t > 40) pool.push(['hop', 5]); if (t > 70) pool.push(['lance', 4 + t / 90]); if (t > 120) pool.push(['wing', 3 + t / 120]); if (t > 180) pool.push(['shell', 2 + t / 150]);
            const n = t > 360 ? 2 : 1;
            for (let i = 0; i < n; i++) {
                let r = Math.random() * pool.reduce((a, x) => a + x[1], 0), type = 'crawl';
                for (const [k, w] of pool) { r -= w; if (r <= 0) { type = k; break; } }
                this.addFoe(type, this.edgeX(cam, v));
            }
        },
        edgeX(cam, v) {
            const L = cam - 50, R = cam + v.w + 50, okL = L > 20, okR = R < WORLD_W - 20;
            return (okL && (!okR || Math.random() < 0.5)) ? L : okR ? R : rnd(20, WORLD_W - 20);
        },
        addFoe(type, x) {
            const F = FOES[type], g = this.g, hp = Math.round(F.hp * (F.boss ? 1 : 1 + g.t / 150));
            const e = { t: type, r: F.r, x: clamp(x, 20, WORLD_W - 20), y: F.fly ? GROUND - rnd(120, 260) : GROUND, vx: 0, vy: 0, hp, max: hp, face: x < g.p.x ? 1 : -1, turnT: 0, st: 'walk', stT: 0, stun: 0, hit: {}, flash: 0, cd: rnd(0.5, 2), anim: Math.random() * 6, phase: 0 };
            if (F.boss === 2) e.y = GROUND - 170;
            g.foes.push(e); return e;
        },
        banner(name) { const g = this.g; g.bannerT = 3; g.bannerText = name; sfx('alarm', { gap: 0 }); },
        updateFoes(dt) {
            const g = this.g, p = g.p;
            for (const e of g.foes) {
                if (e.dead) continue;
                const F = FOES[e.t];
                e.flash = Math.max(0, e.flash - dt); e.anim += dt;
                for (const k in e.hit) e.hit[k] -= dt;
                const dx = p.x - e.x, want = dx >= 0 ? 1 : -1;
                if (e.stun > 0) { e.stun -= dt; e.vx *= Math.pow(0.02, dt); e.x += e.vx * dt; if (e.stun <= 0) { e.st = 'walk'; e.stT = 0; } this.fall(e, dt); continue; }
                // 🔄 ふり向くのはおそい（その間に後ろからさせる）
                if (want !== e.face && (e.st === 'walk')) { e.turnT += dt; if (e.turnT >= F.turn) { e.face = want; e.turnT = 0; } } else e.turnT = 0;
                if (F.boss === 1) this.boss1(e, dt);
                else if (F.boss === 2) this.boss2(e, dt);
                else if (F.atk) this.melee(e, dt, F);
                else if (F.shoot) this.flyer(e, dt, F);
                else if (F.hop) { if (e.y >= GROUND && (e.cd -= dt) <= 0) { e.vy = -rnd(420, 560); e.vx = e.face * F.spd * 2.2; e.cd = rnd(0.6, 1.2); } if (e.y >= GROUND && e.vy >= 0) e.vx *= Math.pow(0.001, dt); }
                else e.vx = e.face * F.spd;
                e.x += e.vx * dt; e.x = clamp(e.x, 14, WORLD_W - 14);
                if (!F.fly) this.fall(e, dt);
                // 🩸 体に当たる（回避中は すりぬける）
                if (!F.fly || F.boss) {
                    const hx = Math.abs(p.x - e.x) < e.r + 10, hy = p.y > e.y - e.r * 1.9 && p.y - 40 < e.y;
                    if (hx && hy && p.dodgeT <= 0 && p.inv <= 0) { if (this.hurtPlayer(F.boss ? 2 : 1)) p.vx = 0; }
                }
            }
            // むしどうしが重なりすぎないように
            const L = g.foes.filter(e => !e.dead && !FOES[e.t].fly).sort((a, b) => a.x - b.x);
            for (let i = 1; i < L.length; i++) { const a = L[i - 1], b = L[i], d = b.x - a.x, m = (a.r + b.r) * 0.7; if (d < m) { const s = (m - d) / 2; a.x -= s * 0.5; b.x += s * 0.5; } }
            g.foes = g.foes.filter(e => !e.dead);
            if (g.bannerT > 0) g.bannerT -= dt;
        },
        fall(e, dt) { e.vy += GRAV * dt; e.y += e.vy * dt; if (e.y >= GROUND) { e.y = GROUND; e.vy = 0; } },
        // やりむし・こうらむし: 近づく → かまえる → 攻撃 → すき
        melee(e, dt, F) {
            const p = this.g.p, A = F.atk, dist = Math.abs(p.x - e.x);
            if (e.st === 'walk') {
                e.vx = dist > A.range * 0.8 ? e.face * F.spd : 0;
                e.cd -= dt;
                if (dist < A.range && e.cd <= 0 && (p.x - e.x) * e.face > 0) { e.st = 'wind'; e.stT = A.wind; e.vx = 0; sfx('wind'); }
            } else if (e.st === 'wind') { e.vx = 0; if ((e.stT -= dt) <= 0) { e.st = 'act'; e.stT = A.act; e.hitDone = false; e.vx = e.face * 260; } }
            else if (e.st === 'act') {
                e.vx *= Math.pow(0.01, dt);
                if (!e.hitDone) {
                    const x1 = e.face > 0 ? e.x : e.x - e.r - A.reach, x2 = e.face > 0 ? e.x + e.r + A.reach : e.x;
                    if (p.x + 10 > x1 && p.x - 10 < x2 && p.y > e.y - 60 && p.y - 44 < e.y) { e.hitDone = true; this.incoming(e, 1); }
                }
                if ((e.stT -= dt) <= 0 && e.st === 'act') { e.st = 'rec'; e.stT = A.rec; }
            } else if (e.st === 'rec') { e.vx = 0; if ((e.stT -= dt) <= 0) { e.st = 'walk'; e.cd = rnd(0.8, 1.8); } }
        },
        // はねむし: 少しはなれて飛び、弾をうつ
        flyer(e, dt, F) {
            const p = this.g.p, dx = p.x - e.x, want = 230;
            e.face = dx >= 0 ? 1 : -1;
            const tx = p.x - e.face * want, ty = GROUND - 170 + Math.sin(e.anim * 1.7) * 50;
            e.vx += (clamp(tx - e.x, -1, 1) * F.spd - e.vx) * dt * 2;
            e.y += (ty - e.y) * dt * 1.5;
            if (e.st === 'walk') { if ((e.cd -= dt) <= 0 && Math.abs(dx) < 520) { e.st = 'wind'; e.stT = F.shoot.wind; } }
            else if (e.st === 'wind' && (e.stT -= dt) <= 0) {
                const ang = Math.atan2(p.y - 24 - e.y, p.x - e.x);
                this.g.orbs.push({ x: e.x, y: e.y, vx: Math.cos(ang) * 230, vy: Math.sin(ang) * 230, r: 8, foe: true, life: 4, src: e });
                e.st = 'walk'; e.cd = F.shoot.cd * rnd(0.8, 1.2); sfx('shoot');
            }
        },
        // 大あごの番人: 歩く → 突進 / とびかかり（着地の波）/ なぎはらい（パリィできる）
        boss1(e, dt) {
            const g = this.g, p = g.p, dist = Math.abs(p.x - e.x);
            if (e.st === 'walk') {
                e.vx = e.face * 90; e.cd -= dt;
                if (e.cd <= 0) {
                    const r = Math.random();
                    if (dist < 150 && r < 0.55) { e.st = 'swind'; e.stT = 0.7; }
                    else if (r < 0.75) { e.st = 'cwind'; e.stT = 0.8; e.face = p.x >= e.x ? 1 : -1; }
                    else { e.st = 'jwind'; e.stT = 0.5; }
                    e.vx = 0; sfx('wind');
                }
            } else if (e.st === 'swind') { e.vx = 0; if ((e.stT -= dt) <= 0) { e.st = 'sweep'; e.stT = 0.25; e.hitDone = false; } }
            else if (e.st === 'sweep') {
                if (!e.hitDone) { const x1 = e.face > 0 ? e.x : e.x - e.r - 110, x2 = e.face > 0 ? e.x + e.r + 110 : e.x; if (p.x + 10 > x1 && p.x - 10 < x2 && p.y > e.y - 90) { e.hitDone = true; this.incoming(e, 2); } }
                if (e.st === 'sweep' && (e.stT -= dt) <= 0) { e.st = 'walk'; e.cd = rnd(1, 1.8); }
            } else if (e.st === 'cwind') { e.vx = 0; if ((e.stT -= dt) <= 0) { e.st = 'charge'; e.stT = 1.1; } }
            else if (e.st === 'charge') {
                e.vx = e.face * 560; if (Math.random() < 0.5) this.puff(e.x - e.face * e.r, e.y - 6, 1, '#6d5a4a');
                if (e.x <= 50 || e.x >= WORLD_W - 50) { e.st = 'stun'; e.stun = 1.4; e.vx = 0; g.shake = 10; sfx('boom'); }
                else if ((e.stT -= dt) <= 0) { e.st = 'walk'; e.cd = rnd(1, 2); }
            } else if (e.st === 'jwind') { e.vx = 0; if ((e.stT -= dt) <= 0) { e.st = 'jump'; e.vy = -900; e.vx = clamp((p.x - e.x) * 1.1, -520, 520); } }
            else if (e.st === 'jump') {
                if (e.y >= GROUND && e.vy >= 0) {
                    e.st = 'walk'; e.cd = rnd(1.2, 2); e.vx = 0; g.shake = 12; sfx('boom');
                    [-1, 1].forEach(dir => g.waves.push({ x: e.x + dir * e.r, dir, life: 1.2, hit: false }));
                }
            }
        },
        // 底の主: 浮かぶ → 弾をおうぎに / 後ろに消えて切る（パリィできる）/ むしを呼ぶ
        boss2(e, dt) {
            const g = this.g, p = g.p;
            e.y += (GROUND - 160 + Math.sin(e.anim * 1.3) * 30 - e.y) * dt * 2;
            if (e.st === 'walk') {
                e.face = p.x >= e.x ? 1 : -1;
                e.vx = clamp(p.x - e.x, -1, 1) * 80 * (Math.abs(p.x - e.x) > 200 ? 1 : -0.5); e.cd -= dt;
                if (e.cd <= 0) { const r = Math.random(); e.st = r < 0.45 ? 'fwind' : r < 0.85 ? 'blink' : 'call'; e.stT = e.st === 'fwind' ? 0.6 : e.st === 'blink' ? 0.4 : 0.8; e.vx = 0; sfx('wind'); }
            } else if (e.st === 'fwind') { if ((e.stT -= dt) <= 0) {
                const base = Math.atan2(p.y - 24 - e.y, p.x - e.x);
                for (let i = -2; i <= 2; i++) { const a = base + i * 0.22; g.orbs.push({ x: e.x, y: e.y, vx: Math.cos(a) * 250, vy: Math.sin(a) * 250, r: 9, foe: true, life: 4, src: e }); }
                sfx('shoot'); e.st = 'walk'; e.cd = rnd(1.2, 2);
            } } else if (e.st === 'blink') { e.hide = true; if ((e.stT -= dt) <= 0) { e.hide = false; e.x = clamp(p.x - p.face * 110, 40, WORLD_W - 40); e.face = p.x >= e.x ? 1 : -1; e.st = 'bwind'; e.stT = 0.5; this.puff(e.x, e.y, 14, '#9fb4ff'); } }
            else if (e.st === 'bwind') { if ((e.stT -= dt) <= 0) { e.st = 'slash'; e.stT = 0.22; e.hitDone = false; e.vx = e.face * 300; } }
            else if (e.st === 'slash') {
                e.vx *= Math.pow(0.02, dt);
                if (!e.hitDone) { const x1 = e.face > 0 ? e.x : e.x - e.r - 100, x2 = e.face > 0 ? e.x + e.r + 100 : e.x; if (p.x + 10 > x1 && p.x - 10 < x2 && Math.abs(p.y - 30 - e.y) < 120) { e.hitDone = true; this.incoming(e, 2); } }
                if (e.st === 'slash' && (e.stT -= dt) <= 0) { e.st = 'walk'; e.cd = rnd(1, 1.6); }
            } else if (e.st === 'call') { if ((e.stT -= dt) <= 0) { for (let i = 0; i < 4; i++) this.addFoe(i % 2 ? 'wing' : 'crawl', e.x + rnd(-200, 200)); e.st = 'walk'; e.cd = rnd(1.5, 2.5); } }
        },
        // 弾（敵の弾・はね返した弾）と 地面を走る波（番人のとびかかり）
        updateOrbs(dt) {
            const g = this.g, p = g.p;
            for (const o of g.orbs) {
                o.x += o.vx * dt; o.y += o.vy * dt; o.life -= dt;
                if (o.life <= 0 || o.y > GROUND + 10 || o.x < -20 || o.x > WORLD_W + 20) { o.dead = true; continue; }
                if (o.foe) {
                    if (Math.abs(o.x - p.x) < o.r + 10 && o.y > p.y - 46 - o.r && o.y < p.y + o.r) {
                        const r = this.incoming(null, 1);
                        if (r === 'parry') { o.foe = false; o.vx = -o.vx * 1.6; o.vy = -o.vy * 1.2; o.life = 2; o.dmg = 30 * this.might(); }
                        else if (r !== 'dodge') o.dead = true;
                    }
                } else for (const e of g.foes) if (!e.dead && Math.abs(e.x - o.x) < e.r + o.r && Math.abs(e.y - e.r - o.y) < e.r * 1.4 + o.r) { this.hurtFoe(e, o.dmg, 'はね返し', '#8fd8ff'); if (!e.dead) { e.stun = Math.max(e.stun, 0.8); e.st = 'stun'; } o.dead = true; break; }
            }
            g.orbs = g.orbs.filter(o => !o.dead);
            for (const w of g.waves) {
                w.x += w.dir * 420 * dt; w.life -= dt;
                if (!w.hit && Math.abs(w.x - p.x) < 22 && p.y > GROUND - 30) { const r = this.incoming(null, 1); if (r) w.hit = true; }
            }
            g.waves = g.waves.filter(w => w.life > 0);
        },
        // ---------------- 自動の武器 ----------------
        updateWeapons(dt) {
            const g = this.g, p = g.p, haste = Math.pow(0.92, this.pl('haste')), M = this.might(), cy = p.y - 24;
            const ready = (id, cd) => { g.wcd[id] = (g.wcd[id] || 0) - dt; if (g.wcd[id] > 0) return false; g.wcd[id] = cd * haste; return true; };
            const hitOnce = (e, id, cd, dmg) => { if ((e.hit[id] || 0) > 0) return; e.hit[id] = cd; this.hurtFoe(e, dmg); };
            const alive = g.foes.filter(e => !e.dead && !e.hide);
            // 🔥 めぐる灯
            let lv = this.wl('orbit');
            if (lv) {
                const n = [1, 2, 2, 3, 4][lv - 1], R = 70 + lv * 6; g.orbA = (g.orbA || 0) + dt * 3.2;
                g.orbPts = [];
                for (let i = 0; i < n; i++) { const a = g.orbA + i * Math.PI * 2 / n, x = p.x + Math.cos(a) * R, y = cy + Math.sin(a) * R * 0.7; g.orbPts.push([x, y]); for (const e of alive) if (Math.abs(e.x - x) < e.r + 12 && Math.abs(e.y - e.r - y) < e.r + 12) hitOnce(e, 'orbit', 0.45, (7 + lv * 3) * M); }
            } else g.orbPts = null;
            // 🗡 影の針
            lv = this.wl('needle');
            if (lv && alive.length && ready('needle', 1.3 - lv * 0.1)) {
                const near = alive.slice().sort((a, b) => Math.abs(a.x - p.x) + Math.abs(a.y - p.y) - Math.abs(b.x - p.x) - Math.abs(b.y - p.y))[0];
                if (Math.abs(near.x - p.x) < 600) {
                    const n = [1, 1, 2, 2, 3][lv - 1], base = Math.atan2(near.y - near.r - cy, near.x - p.x);
                    for (let i = 0; i < n; i++) { const a = base + (i - (n - 1) / 2) * 0.12; g.shots.push({ k: 'needle', x: p.x, y: cy, vx: Math.cos(a) * 560, vy: Math.sin(a) * 560, life: 1.2, dmg: (10 + lv * 4) * M, pierce: lv >= 5 ? 2 : lv >= 3 ? 1 : 0, hits: new Set() }); }
                    sfx('needle');
                }
            }
            // 🌊 地走り
            lv = this.wl('quake');
            if (lv && ready('quake', 3.2 - lv * 0.2)) { [-1, 1].forEach(dir => g.shots.push({ k: 'quake', x: p.x, y: GROUND, vx: dir * 520, vy: 0, life: (300 + lv * 40) / 520, dmg: (18 + lv * 6) * M, pierce: 99, hits: new Set() })); sfx('quake'); }
            // ⭕ 光の輪
            lv = this.wl('aura');
            if (lv) { const R = 55 + lv * 10; g.auraR = R; for (const e of alive) if (Math.hypot(e.x - p.x, e.y - e.r - cy) < R + e.r) hitOnce(e, 'aura', 0.5, (3 + lv * 1.5) * M); } else g.auraR = 0;
            // 🌀 はね返る刃
            lv = this.wl('blade');
            if (lv && ready('blade', 2.2 - lv * 0.15)) { const n = [1, 1, 2, 2, 3][lv - 1]; for (let i = 0; i < n; i++) g.shots.push({ k: 'blade', x: p.x, y: cy - i * 18, vx: p.face * (560 + i * 40), vy: 0, back: false, life: 2.5, dmg: (14 + lv * 5) * M, pierce: 99, hitCD: new Map(), spin: 0 }); sfx('blade'); }
            // 🌠 星の雨
            lv = this.wl('star');
            if (lv && alive.length && ready('star', 2.8 - lv * 0.2)) {
                const cam = this.camX(), on = alive.filter(e => e.x > cam && e.x < cam + this.view.w);
                for (let i = 0; i < [1, 2, 2, 3, 4][lv - 1] && on.length; i++) { const e = on[Math.floor(Math.random() * on.length)]; g.shots.push({ k: 'star', x: e.x + rnd(-20, 20), y: GROUND - 520, tx: e.x, ty: e.y - e.r, vx: 0, vy: 1400, life: 1, dmg: (26 + lv * 8) * M, pierce: 0, hits: new Set() }); }
            }
            // とんでいるもの
            for (const s of g.shots) {
                s.life -= dt;
                if (s.k === 'blade') {
                    s.spin += dt * 18;
                    if (!s.back && Math.abs(s.x - p.x) > 330) s.back = true;
                    if (s.back) { const a = Math.atan2(cy - s.y, p.x - s.x); s.vx = Math.cos(a) * 620; s.vy = Math.sin(a) * 620; if (Math.hypot(p.x - s.x, cy - s.y) < 20) s.life = 0; }
                    for (const e of alive) { if (Math.abs(e.x - s.x) < e.r + 14 && Math.abs(e.y - e.r - s.y) < e.r + 14 && !((s.hitCD.get(e) || 0) > g.t)) { s.hitCD.set(e, g.t + 0.3); this.hurtFoe(e, s.dmg); } }
                } else if (s.k === 'star') {
                    if (s.y >= s.ty) { s.life = 0; this.puff(s.x, s.y, 8, '#fff2a6'); g.fx.push({ k: 'boom', x: s.x, y: s.y, life: 0.25, max: 0.25 }); for (const e of alive) if (Math.hypot(e.x - s.x, e.y - e.r - s.y) < 45 + e.r) this.hurtFoe(e, s.dmg); sfx('star'); continue; }
                } else {
                    for (const e of alive) {
                        if (s.hits.has(e)) continue;
                        const hy = s.k === 'quake' ? !FOES[e.t].fly && Math.abs(e.y - GROUND) < 30 : Math.abs(e.y - e.r - s.y) < e.r + 8;
                        if (hy && Math.abs(e.x - s.x) < e.r + 8) { s.hits.add(e); this.hurtFoe(e, s.dmg); if (s.pierce-- <= 0) { s.life = 0; break; } }
                    }
                }
                s.x += s.vx * dt; s.y += s.vy * dt;
            }
            g.shots = g.shots.filter(s => s.life > 0);
        },
        // ✨ たましい
        updateGems(dt) {
            const g = this.g, p = g.p, R = 70 * (1 + 0.3 * this.pl('magnet')) * (1 + 0.1 * (this.data().perm.pick || 0));
            for (const m of g.gems) {
                const dx = p.x - m.x, dy = p.y - 20 - m.y, d = Math.hypot(dx, dy);
                if (m.pull || d < R) { m.pull = true; const sp = 420 + (m.sp = (m.sp || 0) + dt * 600); m.x += dx / d * sp * dt; m.y += dy / d * sp * dt; }
                else { m.vy = (m.vy || 0) + GRAV * 0.6 * dt; m.y = Math.min(GROUND - 6, m.y + m.vy * dt); if (m.y >= GROUND - 6) m.vy = 0; }
                if (d < 18) {
                    m.got = true;
                    if (m.heal) { if (p.hp < p.maxHp) { p.hp++; g.texts.push({ x: p.x, y: p.y - 60, text: '🕯 +1', col: '#ffcf6b', life: 0.8, size: 15 }); } sfx('heal', { gap: 0 }); }
                    else { g.xp += m.v; g.xpAll += m.v; sfx('pick', { gap: 25 }); while (g.xp >= g.need) { g.xp -= g.need; g.lv++; g.need = this.needXp(g.lv); g.pending++; } }
                }
            }
            g.gems = g.gems.filter(m => !m.got);
            if (g.gems.length > 260) { const old = g.gems.splice(0, g.gems.length - 200); const v = old.reduce((a, m) => a + (m.v || 0), 0); g.gems.push({ x: old[0].x, y: GROUND - 10, v, big: true }); }
        },
        // ---------------- Lv アップ: 3つから1つ ----------------
        choices() {
            const g = this.g, out = [];
            const wN = Object.keys(g.weapons).length, pN = Object.keys(g.passives).length;
            for (const id of Object.keys(WEAPONS)) { const lv = this.wl(id); if (!this.unlocked(id)) continue; if (lv ? lv < MAXLV : wN < W_SLOTS) out.push({ type: 'w', id, lv: lv + 1 }); }
            for (const id of Object.keys(PASSIVES)) { const lv = this.pl(id); if (!this.unlocked(id)) continue; if (lv ? lv < MAXLV : pN < P_SLOTS) out.push({ type: 'p', id, lv: lv + 1 }); }
            for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
            const pick = out.slice(0, 3);
            if (!pick.length) pick.push({ type: 'heal' }, { type: 'ember' });
            return pick;
        },
        levelUp() {
            const g = this.g; g.pending--; this.keys = {};
            const list = this.choices(); g.choose = list;
            sfx('level', { gap: 0 });
            const box = document.createElement('div'); box.className = 'dp-choices';
            list.forEach((c, i) => {
                const b = document.createElement('button'); b.className = 'dp-card can'; b.dataset.i = i;
                const D = c.type === 'w' ? WEAPONS[c.id] : c.type === 'p' ? PASSIVES[c.id] : null;
                const icon = D ? D.icon : c.type === 'heal' ? '🕯' : '✨';
                const name = D ? `${D.name} ${c.lv === 1 ? '（あたらしい）' : 'Lv' + c.lv}` : c.type === 'heal' ? '灯をともす' : '灯のかけら';
                const desc = c.type === 'w' ? D.desc(c.lv) : c.type === 'p' ? D.desc : c.type === 'heal' ? '灯（体力）を2つ回復' : '持ち帰る灯のかけら +10';
                b.innerHTML = `<span class="dp-ic">${icon}</span><b></b><small></small><em>${c.type === 'w' ? '武器' : c.type === 'p' ? '力' : ''}</em>`;
                b.querySelector('b').textContent = name; b.querySelector('small').textContent = desc;
                b.onclick = () => this.pick(i);
                box.appendChild(b);
            });
            this.dialog(`✨ Lv ${g.lv - g.pending}　ひとつ選ぶ`, box, []);
        },
        pick(i) {
            const g = this.g; if (!g || !g.choose) return;
            const c = g.choose[i]; if (!c) return;
            if (c.type === 'w') g.weapons[c.id] = c.lv;
            else if (c.type === 'p') { g.passives[c.id] = c.lv; if (c.id === 'vigor') { g.p.maxHp++; g.p.hp = Math.min(g.p.maxHp, g.p.hp + 1); } }
            else if (c.type === 'heal') g.p.hp = Math.min(g.p.maxHp, g.p.hp + 2);
            else g.bonusEmber = (g.bonusEmber || 0) + 10;
            g.choose = null; this.el.dialog.hidden = true; this.last = performance.now(); sfx('pickc', { gap: 0 });
        },
        // ---------------- 終わり ----------------
        embersOf(g) { return Math.floor(g.xpAll / 4) + Math.floor(g.kills / 10) + g.bossKills * 20 + (g.clear ? 100 : 0) + (g.bonusEmber || 0); },
        finish(clear, quit) {
            const g = this.g; if (!g || g.over) return;
            g.over = true; g.clear = !!clear;
            const d = this.data(), ember = this.embersOf(g), sec = Math.floor(g.t);
            d.runs++; d.ember += ember; d.kills += g.kills; d.bosses += g.bossKills; if (clear) d.clears++;
            const best = sec > d.best; if (best) d.best = sec;
            this.saveData();
            if (window.Meta) Meta.emit('deep', 'result', { sec, kills: g.kills, lv: g.lv, clear: !!clear, boss: g.bossKills, parries: g.parries, backs: g.backs, mikiri: g.mikiris });
            if (quit && !this.isOpen()) return;
            sfx(clear ? 'clear' : 'die', { gap: 0 });
            const html = `<div class="dp-res">
                <p class="dp-res-big">${clear ? '🌅 夜明けにたどりついた！' : quit ? '🚪 帰ってきた' : '🕯 灯が消えた…'}</p>
                <p>⏱ ${mmss(sec)}${best ? '（いちばん長い！）' : ''}　✨ Lv ${g.lv}　🗡 ${g.kills}ひき</p>
                <p>🛡 パリィ ${g.parries}　🌑 ふいうち ${g.backs}　💨 見切り ${g.mikiris}${g.bossKills ? `　👑 ぬしをたおした ${g.bossKills}` : ''}</p>
                <p class="dp-ember">🕯 灯のかけら +${ember}（今 ${d.ember.toLocaleString()}）</p></div>`;
            this.dialog(clear ? '🌅 夜明け' : '🕯 おわり', html, [['▶ もう一度', () => this.start(), 'bg-big'], ['🔓 ひらく', () => { this.toMenu(); this.openUnlock(); }], ['もどる', () => this.toMenu()]]);
        },

        // ---------------- 絵 ----------------
        camX() { const v = this.view, p = this.g.p; return v.w >= WORLD_W ? (WORLD_W - v.w) / 2 : clamp(p.x - v.w / 2, 0, WORLD_W - v.w); },
        camY() { const v = this.view; return GROUND + v.pad - v.h; },
        puff(x, y, n, col) { const g = this.g; for (let i = 0; i < n; i++) g.fx.push({ k: 'dot', x, y, vx: rnd(-160, 160), vy: rnd(-220, 40), col, life: rnd(0.3, 0.7), max: 0.7 }); },
        // 奥の岩（2つの層）を1回だけ作る
        makeBg() {
            let seed = 7; const R = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
            const far = [], mid = [];
            for (let x = -200; x < WORLD_W + 400; x += 60 + R() * 90) far.push([x, 60 + R() * 200, 30 + R() * 60]);
            for (let x = -200; x < WORLD_W + 400; x += 120 + R() * 160) mid.push([x, 80 + R() * 160, 26 + R() * 40, R()]);
            return { far, mid };
        },
        draw() {
            const g = this.g, c = this.ctx, v = this.view; if (!g || !v) return;
            const W = this.el.canvas.width, H = this.el.canvas.height, cam = this.camX(), camY = this.camY();
            c.setTransform(1, 0, 0, 1, 0, 0);
            const bgG = c.createLinearGradient(0, 0, 0, H); bgG.addColorStop(0, '#070a14'); bgG.addColorStop(0.6, '#121b30'); bgG.addColorStop(1, '#1a2540');
            c.fillStyle = bgG; c.fillRect(0, 0, W, H);
            const sx = g.shake ? rnd(-g.shake, g.shake) : 0, sy = g.shake ? rnd(-g.shake, g.shake) : 0;
            c.setTransform(v.s, 0, 0, v.s, (-cam + sx) * v.s, (-camY + sy) * v.s);
            const top = camY, ceil = GROUND - 470;
            // 奥: 遠い柱（ゆっくり動く）
            c.fillStyle = '#16213a';
            for (const [x, h, w] of this.bg.far) { const X = x + cam * 0.6; c.beginPath(); c.moveTo(X - w, GROUND); c.lineTo(X - w * 0.6, GROUND - 260 - h); c.lineTo(X + w * 0.6, GROUND - 260 - h); c.lineTo(X + w, GROUND); c.fill(); c.beginPath(); c.moveTo(X - w * 0.7, ceil - 400); c.lineTo(X, ceil + h * 0.6); c.lineTo(X + w * 0.7, ceil - 400); c.fill(); }
            c.fillStyle = '#1d2a47';
            for (const [x, h, w, k] of this.bg.mid) { const X = x + cam * 0.3; c.beginPath(); c.moveTo(X - w, ceil - 400); c.quadraticCurveTo(X - w * 0.3, ceil + h * 0.5, X, ceil + h); c.quadraticCurveTo(X + w * 0.3, ceil + h * 0.5, X + w, ceil - 400); c.fill(); if (k > 0.6) { c.fillStyle = 'rgba(120,170,255,0.35)'; c.beginPath(); c.arc(X, ceil + h + 8, 3, 0, 7); c.fill(); c.fillStyle = '#1d2a47'; } }
            // きり
            const fog = c.createLinearGradient(0, GROUND - 200, 0, GROUND); fog.addColorStop(0, 'rgba(90,120,180,0)'); fog.addColorStop(1, 'rgba(90,120,180,0.12)');
            c.fillStyle = fog; c.fillRect(cam - 50, GROUND - 200, v.w + 100, 200);
            // ただよう光
            if (!this.motes) { this.motes = []; for (let i = 0; i < 50; i++) this.motes.push({ x: rnd(0, WORLD_W), y: rnd(GROUND - 450, GROUND), s: rnd(0.5, 2), p: rnd(0, 6) }); }
            for (const m of this.motes) { m.p += 0.01; const y = m.y + Math.sin(m.p) * 10, a = 0.25 + Math.sin(m.p * 2) * 0.2; c.fillStyle = `rgba(170,210,255,${a})`; c.beginPath(); c.arc(m.x + Math.sin(m.p * 0.7) * 20, y, m.s, 0, 7); c.fill(); }
            // 地面・足場
            c.fillStyle = '#090d16'; c.fillRect(cam - 50, GROUND, v.w + 100, v.pad + 400);
            c.strokeStyle = '#3d5478'; c.lineWidth = 2; c.beginPath(); c.moveTo(cam - 50, GROUND + 1); c.lineTo(cam + v.w + 50, GROUND + 1); c.stroke();
            c.fillStyle = '#1a2438';
            for (let x = Math.floor(cam / 46) * 46; x < cam + v.w + 50; x += 46) { c.beginPath(); c.moveTo(x, GROUND + 2); c.lineTo(x + 10, GROUND + 9); c.lineTo(x + 24, GROUND + 4); c.fill(); }
            for (const [x, y, w] of PLATS) { if (x + w < cam - 20 || x > cam + v.w + 20) continue; c.fillStyle = '#0d1320'; c.beginPath(); c.moveTo(x, y); c.lineTo(x + w, y); c.lineTo(x + w - 14, y + 22); c.lineTo(x + 14, y + 22); c.fill(); c.strokeStyle = '#4a6590'; c.beginPath(); c.moveTo(x, y + 1); c.lineTo(x + w, y + 1); c.stroke(); }
            // 壁
            c.fillStyle = '#05080f'; c.fillRect(-400, top - 50, 400, v.h + 600); c.fillRect(WORLD_W, top - 50, 400, v.h + 600);
            // ✨ たましい
            for (const m of g.gems) { c.fillStyle = m.heal ? '#ffcf6b' : m.big ? '#e0a8ff' : '#8fe3ff'; c.shadowColor = c.fillStyle; c.shadowBlur = 8; const r = m.heal ? 6 : m.big ? 6 : 4; c.beginPath(); c.moveTo(m.x, m.y - r); c.lineTo(m.x + r * 0.7, m.y); c.lineTo(m.x, m.y + r); c.lineTo(m.x - r * 0.7, m.y); c.fill(); }
            c.shadowBlur = 0;
            // 地面の波
            for (const w of g.waves) { c.fillStyle = `rgba(255,140,110,${Math.min(1, w.life)})`; c.beginPath(); c.moveTo(w.x - 16, GROUND); c.lineTo(w.x, GROUND - 26); c.lineTo(w.x + 16, GROUND); c.fill(); }
            // むし
            for (const e of g.foes) if (!e.hide && e.x > cam - 120 && e.x < cam + v.w + 120) this.drawFoe(c, e);
            // 光の輪
            if (g.auraR) { const p = g.p; c.strokeStyle = 'rgba(255,230,150,0.25)'; c.lineWidth = 3; c.beginPath(); c.arc(p.x, p.y - 24, g.auraR, 0, 7); c.stroke(); c.fillStyle = 'rgba(255,230,150,0.05)'; c.fill(); }
            this.drawPlayer(c, g.p);
            if (g.orbPts) for (const [x, y] of g.orbPts) { c.fillStyle = '#ffb347'; c.shadowColor = '#ffb347'; c.shadowBlur = 14; c.beginPath(); c.arc(x, y, 7, 0, 7); c.fill(); c.fillStyle = '#fff3c9'; c.beginPath(); c.arc(x, y, 3, 0, 7); c.fill(); }
            c.shadowBlur = 0;
            // とんでいるもの
            for (const s of g.shots) {
                if (s.k === 'needle') { c.strokeStyle = '#c9b6ff'; c.lineWidth = 2; c.beginPath(); c.moveTo(s.x, s.y); c.lineTo(s.x - s.vx * 0.03, s.y - s.vy * 0.03); c.stroke(); }
                else if (s.k === 'quake') { c.fillStyle = 'rgba(120,200,255,0.75)'; c.beginPath(); c.moveTo(s.x - 14, GROUND); c.lineTo(s.x, GROUND - 22 - Math.random() * 8); c.lineTo(s.x + 14, GROUND); c.fill(); }
                else if (s.k === 'blade') { c.save(); c.translate(s.x, s.y); c.rotate(s.spin); c.strokeStyle = '#dff6ff'; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 11, 0, 4.2); c.stroke(); c.restore(); }
                else if (s.k === 'star') { c.fillStyle = '#fff2a6'; c.shadowColor = '#fff2a6'; c.shadowBlur = 12; c.beginPath(); c.arc(s.x, s.y, 6, 0, 7); c.fill(); c.shadowBlur = 0; c.strokeStyle = 'rgba(255,242,166,0.4)'; c.beginPath(); c.moveTo(s.x, s.y); c.lineTo(s.x, s.y - 60); c.stroke(); }
            }
            for (const o of g.orbs) { c.fillStyle = o.foe ? '#d59bff' : '#8fd8ff'; c.shadowColor = c.fillStyle; c.shadowBlur = 12; c.beginPath(); c.arc(o.x, o.y, o.r, 0, 7); c.fill(); c.shadowBlur = 0; c.fillStyle = '#fff'; c.beginPath(); c.arc(o.x, o.y, o.r * 0.4, 0, 7); c.fill(); }
            // エフェクト
            for (const f of g.fx) {
                const a = f.life / (f.max || 1);
                if (f.k === 'dot') { f.x += f.vx * 0.016; f.y += f.vy * 0.016; f.vy += 8; c.globalAlpha = a; c.fillStyle = f.col; c.fillRect(f.x - 2, f.y - 2, 4, 4); }
                else if (f.k === 'ring') { c.globalAlpha = a; c.strokeStyle = '#8fd8ff'; c.lineWidth = 4; c.beginPath(); c.arc(f.x, f.y, 34 - a * 20, 0, 7); c.stroke(); }
                else if (f.k === 'boom') { c.globalAlpha = a; c.strokeStyle = '#fff2a6'; c.lineWidth = 3; c.beginPath(); c.arc(f.x, f.y, 50 - a * 30, 0, 7); c.stroke(); }
                else if (f.k === 'ghost') { c.globalAlpha = a * 0.5; this.drawBody(c, f.x, f.y, f.face, '#5f86c9', 0); }
            }
            c.globalAlpha = 1;
            for (const t of g.texts) { c.globalAlpha = Math.min(1, t.life * 2); c.font = `bold ${t.size}px sans-serif`; c.textAlign = 'center'; c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,0.7)'; c.strokeText(t.text, t.x, t.y); c.fillStyle = t.col; c.fillText(t.text, t.x, t.y); }
            c.globalAlpha = 1;
            // 🕯 灯もりのまわりだけ明るい
            c.setTransform(1, 0, 0, 1, 0, 0);
            const px = (g.p.x - cam) * v.s, py = (g.p.y - 30 - camY) * v.s, rad = Math.max(W, H) * 0.75;
            const dk = c.createRadialGradient(px, py, 60 * v.s, px, py, rad); dk.addColorStop(0, 'rgba(0,0,0,0)'); dk.addColorStop(1, 'rgba(0,0,8,0.45)');
            c.fillStyle = dk; c.fillRect(0, 0, W, H);
            if (g.flash) { c.fillStyle = `rgba(255,255,255,${g.flash * 0.25})`; c.fillRect(0, 0, W, H); }
            this.drawHud(c, W, H);
        },
        // 灯もり: 黒いマントとフード。フードの中に あたたかい目の光。細い剣
        drawBody(c, x, y, face, cloak, walk) {
            const bob = Math.sin(walk) * 1.5;
            c.fillStyle = cloak; c.beginPath();
            c.moveTo(x - 12, y); c.quadraticCurveTo(x - 15, y - 22, x - 9, y - 32 + bob); c.lineTo(x + 9, y - 32 + bob); c.quadraticCurveTo(x + 15, y - 22, x + 12, y);
            c.lineTo(x + 6, y - 3); c.lineTo(x, y + 1); c.lineTo(x - 6, y - 3); c.closePath(); c.fill();
            // フード（とがった先は後ろへ）
            c.beginPath(); c.moveTo(x - 11, y - 30 + bob); c.quadraticCurveTo(x - 12, y - 48 + bob, x + face * 2, y - 50 + bob); c.quadraticCurveTo(x - face * 16, y - 58 + bob, x - face * 20, y - 44 + bob); c.quadraticCurveTo(x + 13, y - 46 + bob, x + 11, y - 30 + bob); c.fill();
        },
        drawPlayer(c, p) {
            if (p.inv > 0 && p.dodgeT <= 0 && Math.floor(p.inv * 14) % 2 && !p.parryOK) return;
            const bob = Math.sin(p.walk) * 1.5;
            // 体の光
            const gl = c.createRadialGradient(p.x, p.y - 30, 4, p.x, p.y - 30, 90); gl.addColorStop(0, 'rgba(255,190,100,0.22)'); gl.addColorStop(1, 'rgba(255,190,100,0)');
            c.fillStyle = gl; c.fillRect(p.x - 90, p.y - 120, 180, 180);
            this.drawBody(c, p.x, p.y, p.face, '#232f4a', p.walk);
            c.strokeStyle = '#8aa2c8'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(p.x - 12, p.y); c.quadraticCurveTo(p.x - 15, p.y - 22, p.x - 9, p.y - 32 + bob); c.stroke(); c.beginPath(); c.moveTo(p.x + 12, p.y); c.quadraticCurveTo(p.x + 15, p.y - 22, p.x + 9, p.y - 32 + bob); c.stroke();
            // フードの中: 暗い顔と あたたかい目
            c.fillStyle = '#05060a'; c.beginPath(); c.ellipse(p.x + p.face * 3, p.y - 38 + bob, 7, 6, 0, 0, 7); c.fill();
            c.fillStyle = '#ffcf6b'; c.shadowColor = '#ffb347'; c.shadowBlur = 8;
            c.beginPath(); c.arc(p.x + p.face * 1, p.y - 38 + bob, 1.6, 0, 7); c.arc(p.x + p.face * 6, p.y - 38 + bob, 1.6, 0, 7); c.fill(); c.shadowBlur = 0;
            // 細い剣（さすときはのびる）
            const atk = p.atkT > 0, reach = atk ? (p.atkT > 0.06 ? 86 : 40) : 22, hy = p.y - (atk ? 21 : 16);
            c.strokeStyle = '#e8f1ff'; c.lineWidth = atk ? 2.4 : 1.8; c.beginPath(); c.moveTo(p.x + p.face * 6, hy); c.lineTo(p.x + p.face * (6 + reach), hy - (atk ? 0 : 6)); c.stroke();
            if (atk && p.atkT > 0.06) { c.strokeStyle = 'rgba(255,255,255,0.5)'; c.lineWidth = 8; c.beginPath(); c.moveTo(p.x + p.face * 30, hy); c.lineTo(p.x + p.face * 92, hy); c.stroke(); }
            // パリィのかまえ
            if (p.parryT > 0) { c.strokeStyle = 'rgba(143,216,255,0.85)'; c.lineWidth = 3; c.beginPath(); c.arc(p.x + p.face * 10, p.y - 24, 24, p.face > 0 ? -1.2 : Math.PI - 1.2 + 0.4, p.face > 0 ? 1.2 : Math.PI + 1.2 + 0.4); c.stroke(); }
            if (p.mikiri > 0) { c.fillStyle = 'rgba(181,255,207,0.8)'; c.beginPath(); c.arc(p.x + p.face * (6 + 22), p.y - 22, 3, 0, 7); c.fill(); }
        },
        drawFoe(c, e) {
            const F = FOES[e.t], x = e.x, y = e.y, r = e.r, f = e.face, warn = e.st === 'wind' || e.st === 'swind' || e.st === 'cwind' || e.st === 'jwind' || e.st === 'fwind' || e.st === 'bwind';
            const body = e.flash > 0 ? '#e9eefc' : '#18233a';
            c.lineWidth = 2; c.strokeStyle = F.col;
            if (warn) { c.shadowColor = '#ff5050'; c.shadowBlur = 16; }
            if (F.fly) {
                // 羽
                const wf = Math.sin(e.anim * 30) * 0.6;
                c.fillStyle = 'rgba(200,180,255,0.25)';
                c.beginPath(); c.ellipse(x - r * 0.6, y - r * 0.9, r * 1.1, r * 0.45, -0.6 + wf, 0, 7); c.fill();
                c.beginPath(); c.ellipse(x + r * 0.6, y - r * 0.9, r * 1.1, r * 0.45, 0.6 - wf, 0, 7); c.fill();
                c.fillStyle = body; c.beginPath(); c.ellipse(x, y - r * 0.2, r, r * 0.85, 0, 0, 7); c.fill(); c.stroke();
            } else {
                // 足
                c.strokeStyle = '#2c3a55'; c.lineWidth = 2;
                for (let i = -1; i <= 1; i++) { const k = Math.sin(e.anim * 12 + i) * 4; c.beginPath(); c.moveTo(x + i * r * 0.5, y - r * 0.5); c.lineTo(x + i * r * 0.7 + k, y); c.stroke(); }
                c.strokeStyle = F.col; c.fillStyle = body;
                c.beginPath(); c.ellipse(x, y - r * 0.9, r * 1.15, r * 0.85, 0, 0, 7); c.fill(); c.stroke();
            }
            c.shadowBlur = 0;
            const ey = F.fly ? y - r * 0.3 : y - r * 1.05;
            // こうら（前がわ）
            if (F.shield) { c.strokeStyle = '#ffe27f'; c.lineWidth = 5; c.beginPath(); c.arc(x, y - r * 0.9, r * 1.2, f > 0 ? -1.1 : Math.PI - 1.1 + 0.2, f > 0 ? 1.0 : Math.PI + 1.1); c.stroke(); }
            // やり
            if (e.t === 'lance') { const out = e.st === 'act' ? 70 : e.st === 'wind' ? -6 : 18; c.strokeStyle = '#ffd2b0'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(x - f * 6, y - r); c.lineTo(x + f * (r + out), y - r); c.stroke(); }
            // 番人: 大きなあご
            if (F.boss === 1) { c.strokeStyle = '#ffb0a0'; c.lineWidth = 5; const open = e.st === 'sweep' || e.st === 'charge' ? 0.5 : 0.2; c.beginPath(); c.arc(x + f * r * 0.9, y - r * 0.9, r * 0.6, f > 0 ? -1.6 + open : Math.PI + 0.2 - open, f > 0 ? -0.2 : Math.PI + 1.6 - open); c.stroke(); c.beginPath(); c.arc(x + f * r * 0.9, y - r * 0.6, r * 0.6, f > 0 ? 0.2 : Math.PI - 1.6, f > 0 ? 1.6 - open : Math.PI - 0.2 + open); c.stroke(); }
            // 底の主: 長い腕
            if (F.boss === 2 && (e.st === 'slash' || e.st === 'bwind')) { c.strokeStyle = '#dfe6ff'; c.lineWidth = 3; c.beginPath(); c.arc(x, y, r + 60, f > 0 ? -1 : Math.PI - 1, f > 0 ? 1 : Math.PI + 1); c.stroke(); }
            // 目（前がわ）
            c.fillStyle = e.stun > 0 ? '#ffffff' : warn ? '#ff6060' : F.col; c.shadowColor = c.fillStyle; c.shadowBlur = 6;
            c.beginPath(); c.arc(x + f * r * 0.55, ey, Math.max(2, r * 0.13), 0, 7); c.arc(x + f * r * 0.25, ey - 1, Math.max(2, r * 0.13), 0, 7); c.fill(); c.shadowBlur = 0;
            if (warn) { c.fillStyle = '#ff7070'; c.font = `bold ${F.boss ? 26 : 18}px sans-serif`; c.textAlign = 'center'; c.fillText('!', x, y - r * 2.4); }
            if (e.stun > 0) { c.strokeStyle = '#ffffff'; c.lineWidth = 1.5; for (let i = 0; i < 3; i++) { const a = e.anim * 5 + i * 2.1; c.beginPath(); c.arc(x + Math.cos(a) * r * 0.8, y - r * 2.1 + Math.sin(a) * 4, 2.5, 0, 7); c.stroke(); } }
            // 体力（へっていたら）
            if (e.hp < e.max && !F.boss) { c.fillStyle = 'rgba(0,0,0,0.5)'; c.fillRect(x - r, y - r * 2.2 - 6, r * 2, 3); c.fillStyle = F.col; c.fillRect(x - r, y - r * 2.2 - 6, r * 2 * Math.max(0, e.hp / e.max), 3); }
        },
        drawHud(c, W, H) {
            const g = this.g, k = Math.min(2, window.devicePixelRatio || 1), p = g.p;
            c.setTransform(k, 0, 0, k, 0, 0);
            const w = W / k;
            // XP
            c.fillStyle = 'rgba(0,0,0,0.55)'; c.fillRect(0, 0, w, 7); c.fillStyle = '#8fe3ff'; c.fillRect(0, 0, w * g.xp / g.need, 7);
            // 灯（体力）
            for (let i = 0; i < p.maxHp; i++) { const on = i < p.hp, x = 16 + i * 22, y = 28; c.fillStyle = on ? '#ffcf6b' : 'rgba(255,255,255,0.15)'; if (on) { c.shadowColor = '#ffb347'; c.shadowBlur = 10; } c.beginPath(); c.moveTo(x, y - 10); c.quadraticCurveTo(x + 8, y, x, y + 8); c.quadraticCurveTo(x - 8, y, x, y - 10); c.fill(); c.shadowBlur = 0; }
            c.font = 'bold 14px sans-serif'; c.textAlign = 'left'; c.fillStyle = '#cfe3ff';
            c.fillText(`Lv ${g.lv}　🗡 ${g.kills}`, 14, 56);
            // 持っているもの
            let x = 14; c.font = '15px sans-serif';
            for (const [id, lv] of Object.entries(g.weapons)) { c.fillText(`${WEAPONS[id].icon}${lv}`, x, 78); x += 36; }
            x += 6; for (const [id, lv] of Object.entries(g.passives)) { c.fillText(`${PASSIVES[id].icon}${lv}`, x, 78); x += 36; }
            // 時間
            c.textAlign = 'center'; c.font = 'bold 20px sans-serif'; c.fillStyle = g.t >= RUN_SEC ? '#ffcf6b' : '#e8f1ff';
            c.fillText(mmss(Math.min(g.t, 5999)), w / 2, 32);
            c.font = '11px sans-serif'; c.fillStyle = '#8aa2c8'; c.fillText(g.t < BOSS1_AT ? `番人まで ${mmss(BOSS1_AT - g.t)}` : g.t < RUN_SEC ? `底の主まで ${mmss(RUN_SEC - g.t)}` : '底の主をたおすと夜明け', w / 2, 48);
            // ぬしの体力
            const boss = g.foes.find(e => FOES[e.t].boss);
            if (boss) { const bw = Math.min(420, w - 40); c.fillStyle = 'rgba(0,0,0,0.6)'; c.fillRect(w / 2 - bw / 2, 58, bw, 10); c.fillStyle = FOES[boss.t].col; c.fillRect(w / 2 - bw / 2, 58, bw * Math.max(0, boss.hp / boss.max), 10); c.fillStyle = '#fff'; c.font = 'bold 12px sans-serif'; c.fillText(FOES[boss.t].name, w / 2, 82); }
            if (g.bannerT > 0) { c.globalAlpha = Math.min(1, g.bannerT); c.font = 'bold 30px serif'; c.fillStyle = '#f0e6d0'; c.fillText(g.bannerText, w / 2, (H / k) * 0.35); c.globalAlpha = 1; }
        }
    };
    window.DeepWorld = DW;
    DW.DATA = { WEAPONS, PASSIVES, PERMS, FOES, GROUND, WORLD_W, RUN_SEC, BOSS1_AT }; // 🛠 テスト用
})();
