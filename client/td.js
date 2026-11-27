// =====================================================================
// 🏰 いなむーディフェンス（タワーディフェンス）: いなむーのユニットを道のまわりに置いて、かかし軍団を止める
//   稲 = 撃つ塔（8方向・広がる・追いかける・連射・レーザー・毒・氷・狙撃）／コーラ = 爆発する弾／ソーダ = まわりを強くする
//   盾は道の上に置いて敵を足止めする。同じユニットを重ねると合成（レベルアップ、最大Lv5）
//   10ウェーブごとにボス。30ウェーブ守ればクリア（そのあとも続けられる）
// =====================================================================
(function () {
    'use strict';
    const GW = 16, GH = 9;
    const snd = (g, k, o) => { try { if (window.SoundManager) SoundManager.sfx(g, k, o || {}); } catch (e) {} };
    const MAPS = [
        { name: '草原', path: [[-1, 1], [3, 1], [3, 6], [7, 6], [7, 2], [11, 2], [11, 7], [16, 7]] },
        { name: '川ぞい', path: [[-1, 4], [2, 4], [2, 1], [6, 1], [6, 7], [10, 7], [10, 1], [13, 1], [13, 5], [16, 5]] },
        { name: 'うずまき', path: [[-1, 0], [14, 0], [14, 8], [1, 8], [1, 2], [12, 2], [12, 6], [4, 6], [4, 4], [9, 4]] }
    ];
    const ENEMY = {
        normal: { hp: 1, speed: 1.0, armor: 0, reward: 2, tint: '#d8b56a', size: 0.62 },
        fast: { hp: 0.55, speed: 1.9, armor: 0, reward: 2, tint: '#7fe0ff', size: 0.55 },
        tank: { hp: 2.6, speed: 0.6, armor: 3, reward: 5, tint: '#9a9aa8', size: 0.75 },
        swarm: { hp: 0.32, speed: 1.35, armor: 0, reward: 1, tint: '#b6ff7f', size: 0.45 },
        boss: { hp: 16, speed: 0.48, armor: 6, reward: 60, tint: '#ff5f6d', size: 1.0, lives: 5 }
    };
    // ユニット → 塔の強さ
    function towerSpec(key) {
        const U = (typeof UNIT_TYPES !== 'undefined' && UNIT_TYPES[key]) || {};
        const p = U.power || 10, cost = Math.round((U.cost || 8) * 3);
        const base = { key, name: U.name || key, cost, kind: 'shoot', range: 3, dmg: p, cd: 1.2, splash: 0 };
        if (U.type === 'rice' && U.fireType === 'none') {
            return { ...base, kind: 'block', hp: Math.round((U.hp || 100) * 1.6), regen: U.special === 'wood_regen' ? 4 : 0, reflect: U.special === 'iron_reflect' ? 0.3 : 0, absorb: U.special === 'aura_absorb' ? 1 : 0, range: 0, desc: '道の上に置く。敵が止まって攻撃してくる' };
        }
        if (U.type === 'rice') {
            const a = U.action, f = U.fireType;
            if (a === 'sniper') return { ...base, range: 7, dmg: p * 3, cd: 2.4, strong: true, desc: '遠くの一番強い敵を撃つ' };
            if (a === 'laser') return { ...base, kind: 'laser', range: 4.5, dmg: p * 1.5, cd: 2.0, desc: '一直線にまとめて貫く' };
            if (a === 'homing') return { ...base, range: 3.6, dmg: p * 1.3, cd: 0.9, desc: '追いかける弾' };
            if (a === 'poison') return { ...base, range: 3, dmg: p * 0.6, cd: 1.8, splash: 1.0, poison: p * 1.4, desc: '当たったまわりに毒（3秒）' };
            if (a === 'frost') return { ...base, kind: 'pulse', range: 2.1, dmg: p, cd: 1.6, slow: 0.45, desc: 'まわり全部に冷気。敵がおそくなる' };
            if (f === '8dir') return { ...base, kind: 'pulse', range: 2.0, dmg: p * 1.6, cd: 1.4, desc: 'まわり全部に米粒' };
            if (f === 'circle6') return { ...base, range: 3, dmg: p * 1.5, cd: 1.6, splash: 1.0, desc: '当たったまわりにも当たる' };
            if (f === 'burst') return { ...base, range: 3, dmg: p * 1.5, cd: 1.1, burst: 3, desc: '3連射' };
            return { ...base, desc: '弾を撃つ' };
        }
        if (U.type === 'cola') {
            const a = U.action;
            const c = { ...base, kind: 'shell', range: 3.8, dmg: p * 1.2, cd: 2.2, splash: 0.9, desc: '爆発する弾' };
            if (a === 'megaton') return { ...c, dmg: p * 1.7, cd: 3.6, splash: 1.6, desc: '大爆発' };
            if (a === 'blackhole') return { ...c, dmg: p * 0.8, slow: 0.7, splash: 1.3, desc: '吸いこんでおそくする' };
            if (a === 'geyser') return { ...c, push: 0.8, desc: '敵を道の後ろへ押しもどす' };
            if (a === 'charge') return { ...c, dmg: p * 2.2, cd: 3.2, desc: 'ためて強い一発' };
            if (a === 'zero') return { ...c, dmg: p * 1.0, cd: 1.1, splash: 0.6, desc: '軽くて速い' };
            if (a === 'bounce') return { ...c, chain: 3, desc: '3体にはねる' };
            if (a === 'split' || a === 'spread') return { ...c, burst: 3, dmg: p * 0.8, desc: '3つに分かれる' };
            if (a === 'pierce') return { ...c, kind: 'laser', dmg: p * 1.3, desc: '貫く' };
            return c;
        }
        if (U.type === 'soda') {
            const s = U.special;
            return { ...base, kind: 'aura', range: 1.6, dmg: 0, cd: 999, haste: s === 'breeze_haste' ? 0.3 : s === 'ocean_heal' ? 0.2 : 0, power: s === 'quelle_bubble' ? 0.3 : s === 'ocean_heal' ? 0.2 : 0, mana: s === 'ocean_heal' ? 1 : 0, desc: 'まわりの塔を強くする' };
        }
        return base;
    }

    const TD = {
        el: {}, raf: 0, mapIdx: 0,
        isOpen() { return !!(this.el.root && !this.el.root.hidden); },
        init() {
            const root = document.createElement('div');
            root.id = 'td-root'; root.className = 'mg-root'; root.hidden = true;
            root.innerHTML = `
                <div id="td-setup" class="bg-panel">
                    <h2>🏰 いなむーディフェンス</h2>
                    <div class="bg-rule">道を通ってくるかかし軍団を、いなむーのユニットで止めよう。下の一覧からユニットを選んで、草の上をタップすると置ける（盾は道の上）。置いた塔をタップすると強化・売却。同じユニットを重ねて置くと<b>合成</b>してレベルアップ。敵がゴールに着くとライフが減る。30ウェーブ守ればクリア！</div>
                    <div class="bg-row"><span class="bg-label">マップ</span><div class="bg-choice" id="td-maps"></div></div>
                    <div class="bg-note" id="td-best"></div>
                    <button id="td-btn-start" class="bg-big">▶ はじめる</button>
                    <button id="td-btn-close" class="bg-back">← ホームにもどる</button>
                </div>
                <div id="td-game" hidden>
                    <div class="mg-top"><div class="mg-title" id="td-hud"></div>
                        <div class="bg-top-btns"><button id="td-btn-wave">▶ 次のウェーブ</button><button id="td-btn-speed">×1</button><button id="td-btn-exit">やめる</button></div></div>
                    <canvas id="td-canvas"></canvas>
                    <div id="td-panel"></div>
                    <div id="td-bar"></div>
                    <div id="td-msg" class="mg-msg"></div>
                </div>
                <div id="td-dialog" class="mg-dialog" hidden><div class="bg-panel" id="td-dialog-body"></div></div>`;
            document.body.appendChild(root);
            const $ = id => root.querySelector('#' + id);
            this.el = { root, setup: $('td-setup'), game: $('td-game'), canvas: $('td-canvas'), hud: $('td-hud'), bar: $('td-bar'), panel: $('td-panel'), msg: $('td-msg'), dialog: $('td-dialog'), dialogBody: $('td-dialog-body'), best: $('td-best'), maps: $('td-maps') };
            MAPS.forEach((m, i) => { const b = document.createElement('button'); b.textContent = m.name; b.dataset.i = i; this.el.maps.appendChild(b); });
            this.el.maps.onclick = e => { const b = e.target.closest('button'); if (b) { this.mapIdx = +b.dataset.i; this.renderSetup(); } };
            $('td-btn-start').onclick = () => this.start();
            $('td-btn-close').onclick = () => this.close();
            $('td-btn-exit').onclick = () => this.toSetup();
            $('td-btn-wave').onclick = () => this.nextWave(true);
            $('td-btn-speed').onclick = () => { this.speed = this.speed === 1 ? 2 : this.speed === 2 ? 3 : 1; $('td-btn-speed').textContent = '×' + this.speed; };
            this.el.canvas.addEventListener('click', e => this.clickCanvas(e));
            window.addEventListener('resize', () => { if (this.isOpen() && this.st) this.layout(); });
        },
        open() {
            if (!this.el.root) this.init();
            if (window.closeOtherGames) closeOtherGames(this);
            this.el.root.hidden = false;
            this.toSetup();
        },
        close() { cancelAnimationFrame(this.raf); this.raf = 0; this.st = null; if (this.el.root) this.el.root.hidden = true; },
        toSetup() { cancelAnimationFrame(this.raf); this.raf = 0; this.st = null; this.el.game.hidden = true; this.el.setup.hidden = false; this.el.dialog.hidden = true; this.renderSetup(); },
        best() { try { return JSON.parse(localStorage.getItem('inamu_td_best') || '{}'); } catch (e) { return {}; } },
        renderSetup() {
            this.el.maps.querySelectorAll('button').forEach(b => b.classList.toggle('on', +b.dataset.i === this.mapIdx));
            const b = this.best()[this.mapIdx];
            this.el.best.textContent = b ? `このマップの最高: ウェーブ ${b}${b >= 30 ? '（クリア済み 🏆）' : ''}` : 'まだ記録がありません';
        },

        start() {
            const map = MAPS[this.mapIdx];
            // 道のマス
            const pathCells = new Set(), pts = [];
            for (let i = 0; i < map.path.length - 1; i++) {
                const [x0, y0] = map.path[i], [x1, y1] = map.path[i + 1];
                const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
                for (let k = 0; k <= n; k++) { const x = x0 + Math.sign(x1 - x0) * k, y = y0 + Math.sign(y1 - y0) * k; if (x >= 0 && x < GW && y >= 0 && y < GH) pathCells.add(x + ',' + y); }
            }
            map.path.forEach(p => pts.push({ x: p[0] + 0.5, y: p[1] + 0.5 }));
            const segLen = []; let total = 0;
            for (let i = 0; i < pts.length - 1; i++) { const l = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y); segLen.push(l); total += l; }
            this.st = { map, pathCells, pts, segLen, total, wave: 0, lives: 20, mana: 70, towers: [], enemies: [], shots: [], fx: [], spawnQ: [], spawnT: 0, sel: null, pick: null, over: false, time: 0, waveActive: false, auto: 6 };
            this.speed = 1; this.el.root.querySelector('#td-btn-speed').textContent = '×1';
            this.el.setup.hidden = true; this.el.game.hidden = false;
            this.buildBar();
            this.layout();
            this.say('ユニットを選んで、草の上に置こう。準備ができたら「▶ 次のウェーブ」');
            this.last = performance.now();
            const loop = now => { this.raf = requestAnimationFrame(loop); const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now; for (let i = 0; i < this.speed; i++) this.update(dt); this.draw(); };
            this.raf = requestAnimationFrame(loop);
        },
        // ユニットの一覧（自分のデッキがあれば先に）
        buildBar() {
            const keys = typeof UNIT_TYPES !== 'undefined' ? Object.keys(UNIT_TYPES) : [];
            this.specs = {};
            keys.forEach(k => { this.specs[k] = towerSpec(k); });
            const bar = this.el.bar; bar.innerHTML = '';
            keys.forEach(k => {
                const s = this.specs[k];
                const b = document.createElement('button'); b.className = 'td-unit'; b.dataset.k = k;
                const spr = typeof ASSETS !== 'undefined' && ASSETS[k];
                if (spr) { const im = document.createElement('img'); im.src = spr.toDataURL(); b.appendChild(im); }
                const c = document.createElement('span'); c.textContent = '💧' + s.cost; b.appendChild(c);
                b.title = `${s.name}: ${s.desc}`;
                b.onclick = () => { const st = this.st; st.pick = st.pick === k ? null : k; st.sel = null; this.renderBar(); this.renderPanel(); if (st.pick) this.say(`${s.name}（💧${s.cost}）: ${s.desc}。${s.kind === 'block' ? '道の上' : '草の上'}をタップして置く。同じユニットの上に置くと合成`); };
                bar.appendChild(b);
            });
            this.renderBar();
        },
        renderBar() {
            const st = this.st;
            this.el.bar.querySelectorAll('.td-unit').forEach(b => { const s = this.specs[b.dataset.k]; b.classList.toggle('on', st.pick === b.dataset.k); b.classList.toggle('poor', st.mana < s.cost); });
        },
        layout() {
            const vw = Math.min(window.innerWidth - 16, 1100), vh = window.innerHeight - (window.innerHeight < 520 ? 150 : 230); // 横持ちのスマホは下の欄を小さく
            // 縦長の画面（スマホを縦に持ったとき）は、マップを横だおしにして（9×16）マスを大きくする
            this.portrait = window.innerHeight > window.innerWidth * 1.15;
            const cols = this.portrait ? GH : GW, rows = this.portrait ? GW : GH;
            this.cell = Math.max(18, Math.floor(Math.min(vw / cols, vh / rows)));
            this.el.canvas.width = cols * this.cell; this.el.canvas.height = rows * this.cell;
        },
        say(t) { this.el.msg.textContent = t || ''; },

        // ---------------- ウェーブ ----------------
        nextWave(early) {
            const st = this.st;
            if (!st || st.over || st.spawnQ.length) return;
            if (early && st.waveActive) { st.mana += 5; }
            st.wave++;
            const w = st.wave;
            const hp = 18 * Math.pow(1.17, w - 1) + w * 5;
            const list = [];
            if (w % 10 === 0) { list.push('boss'); for (let i = 0; i < w / 2; i++) list.push('normal'); }
            else {
                const n = 6 + Math.floor(w * 0.9);
                for (let i = 0; i < n; i++) {
                    let t = 'normal';
                    if (w >= 3 && i % 4 === 1) t = 'fast';
                    if (w >= 6 && i % 5 === 2) t = 'tank';
                    if (w >= 4 && w % 3 === 0 && i % 2 === 0) t = 'swarm';
                    list.push(t);
                    if (t === 'swarm') list.push('swarm');
                }
            }
            st.spawnQ = list.map(t => ({ t, hp }));
            st.spawnT = 0; st.waveActive = true; st.auto = 10;
            snd('ui', w % 10 === 0 ? 'alarm' : 'count');
            this.say(w % 10 === 0 ? `⚠ ウェーブ ${w}: ボスが来る！` : `ウェーブ ${w}`);
        },
        posAt(d) {
            const st = this.st;
            let i = 0;
            while (i < st.segLen.length && d > st.segLen[i]) { d -= st.segLen[i]; i++; }
            if (i >= st.segLen.length) { const p = st.pts[st.pts.length - 1]; return { x: p.x, y: p.y }; }
            const a = st.pts[i], b = st.pts[i + 1], f = d / st.segLen[i];
            return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
        },

        // ---------------- 進める ----------------
        update(dt) {
            const st = this.st;
            if (!st || st.over) return;
            st.time += dt;
            st.mana += dt * (1 + st.towers.reduce((s, t) => s + (t.spec.mana || 0), 0));
            // 出す
            if (st.spawnQ.length) {
                st.spawnT -= dt;
                if (st.spawnT <= 0) {
                    const q = st.spawnQ.shift(), E = ENEMY[q.t];
                    const hp = q.hp * E.hp;
                    st.enemies.push({ t: q.t, hp, max: hp, d: 0, speed: E.speed, armor: E.armor + Math.floor(st.wave / 8), slowT: 0, slow: 0, poisonT: 0, poison: 0, blockT: 0, x: -1, y: 0 });
                    st.spawnT = q.t === 'swarm' ? 0.35 : q.t === 'boss' ? 2 : 0.8;
                }
            } else if (st.waveActive && !st.enemies.length) {
                st.waveActive = false;
                st.mana += 10 + st.wave * 2;
                if (st.wave === 30) { this.saveBest(); snd('ui', 'win'); this.dialog('🏆 30ウェーブ守りきった！クリア！', 'このまま続けると、どこまで守れるか挑戦できます。', [['続ける', () => {}], ['やめる', () => this.toSetup()]]); }
            } else if (!st.waveActive && st.wave > 0) {
                st.auto -= dt;
                if (st.auto <= 0) this.nextWave(false);
            }
            // 塔の強化（ソーダ）
            for (const t of st.towers) { t.haste = 0; t.power = 0; }
            for (const a of st.towers) if (a.spec.kind === 'aura') for (const t of st.towers) if (t !== a && Math.hypot(t.x - a.x, t.y - a.y) <= a.spec.range + 0.01) { t.haste += a.spec.haste * (1 + (a.lv - 1) * 0.3); t.power += a.spec.power * (1 + (a.lv - 1) * 0.3); }
            // 敵が進む
            for (const e of st.enemies) {
                if (e.slowT > 0) e.slowT -= dt; else e.slow = 0;
                if (e.poisonT > 0) { e.poisonT -= dt; e.hp -= e.poison * dt; }
                const p = this.posAt(e.d);
                // 盾に止められる
                const blk = st.towers.find(t => t.spec.kind === 'block' && t.hp > 0 && Math.hypot(t.x + 0.5 - p.x, t.y + 0.5 - p.y) < 0.6);
                if (blk) {
                    const dmgToShield = (ENEMY[e.t].size * 12 + st.wave) * dt * (e.t === 'boss' ? 4 : 1);
                    blk.hp -= dmgToShield;
                    if (blk.spec.reflect) e.hp -= dmgToShield * blk.spec.reflect * 3;
                    if (blk.spec.absorb) st.mana += dt * 0.5;
                    if (blk.hp <= 0) { st.towers.splice(st.towers.indexOf(blk), 1); st.fx.push({ x: blk.x + 0.5, y: blk.y + 0.5, r: 0.8, t: 0.4, c: '#c8a36b' }); snd('event', 'boom'); }
                } else e.d += e.speed * (1 - e.slow) * dt;
                const q = this.posAt(e.d); e.x = q.x; e.y = q.y;
                if (e.d >= st.total) { e.hp = -1; e.escaped = true; st.lives -= ENEMY[e.t].lives || 1; snd('ui', 'error'); }
            }
            for (const t of st.towers) if (t.spec.kind === 'block' && t.spec.regen) t.hp = Math.min(t.maxHp, t.hp + t.spec.regen * t.lv * dt);
            // 撃つ
            for (const t of st.towers) {
                const sp = t.spec;
                if (sp.kind === 'block' || sp.kind === 'aura') continue;
                t.cd -= dt * (1 + t.haste);
                if (t.cd > 0) continue;
                const cx = t.x + 0.5, cy = t.y + 0.5, range = sp.range + (t.lv - 1) * 0.2;
                const inR = st.enemies.filter(e => e.hp > 0 && Math.hypot(e.x - cx, e.y - cy) <= range);
                if (!inR.length) continue;
                const dmg = sp.dmg * Math.pow(1.5, t.lv - 1) * (1 + t.power);
                t.cd = sp.cd;
                if (sp.kind === 'pulse') {
                    inR.forEach(e => this.hit(e, dmg, sp));
                    st.fx.push({ x: cx, y: cy, r: range, t: 0.25, c: sp.slow ? '#9fe8ff' : '#fff3b0' });
                    continue;
                }
                // ねらう敵: 狙撃は一番強い、ほかはゴールに一番近い
                const target = sp.strong ? inR.reduce((a, b) => b.hp > a.hp ? b : a) : inR.reduce((a, b) => b.d > a.d ? b : a);
                const n = sp.burst || 1;
                for (let i = 0; i < n; i++) {
                    if (sp.kind === 'laser') {
                        const ang = Math.atan2(target.y - cy, target.x - cx);
                        st.enemies.forEach(e => { if (e.hp <= 0) return; const dx = e.x - cx, dy = e.y - cy; const along = dx * Math.cos(ang) + dy * Math.sin(ang); const off = Math.abs(-dx * Math.sin(ang) + dy * Math.cos(ang)); if (along > 0 && along < range + 1 && off < 0.45) this.hit(e, dmg, sp); });
                        st.fx.push({ line: true, x: cx, y: cy, x2: cx + Math.cos(ang) * (range + 1), y2: cy + Math.sin(ang) * (range + 1), t: 0.2, c: '#fff6a0' });
                    } else {
                        const tg = sp.burst && sp.kind !== 'shell' ? target : (i === 0 ? target : inR[Math.floor(Math.random() * inR.length)]);
                        st.shots.push({ x: cx, y: cy, tg, dmg, sp, spd: sp.kind === 'shell' ? 6 : 10, delay: i * 0.12, c: sp.kind === 'shell' ? '#5b2d0e' : '#fffbe6', chain: sp.chain || 0 });
                    }
                }
                if (Math.random() < 0.5) snd('event', 'pew', { gap: 60 });
            }
            // 弾
            for (const s of st.shots) {
                if (s.delay > 0) { s.delay -= dt; continue; }
                const tg = s.tg;
                if (!tg || tg.hp <= 0) { s.dead = true; continue; }
                const dx = tg.x - s.x, dy = tg.y - s.y, d = Math.hypot(dx, dy);
                if (d < 0.2) {
                    if (s.sp.splash) { st.enemies.forEach(e => { if (e.hp > 0 && Math.hypot(e.x - tg.x, e.y - tg.y) <= s.sp.splash) this.hit(e, s.dmg, s.sp); }); st.fx.push({ x: tg.x, y: tg.y, r: s.sp.splash, t: 0.3, c: s.sp.poison ? '#9b59b6' : s.sp.kind === 'shell' ? '#ff9f43' : '#fff3b0' }); }
                    else this.hit(tg, s.dmg, s.sp);
                    if (s.chain > 0) { const nx = st.enemies.filter(e => e.hp > 0 && e !== tg && Math.hypot(e.x - tg.x, e.y - tg.y) < 2.2)[0]; if (nx) { s.tg = nx; s.chain--; continue; } }
                    s.dead = true;
                } else { const m = Math.min(d, s.spd * dt); s.x += dx / d * m; s.y += dy / d * m; }
            }
            st.shots = st.shots.filter(s => !s.dead);
            // たおした
            for (const e of st.enemies) if (e.hp <= 0 && !e.escaped && !e.counted) { e.counted = true; st.mana += ENEMY[e.t].reward + Math.floor(st.wave / 5); if (e.t === 'boss') { snd('event', 'boom'); st.fx.push({ x: e.x, y: e.y, r: 1.6, t: 0.6, c: '#ff5f6d' }); } }
            st.enemies = st.enemies.filter(e => e.hp > 0);
            st.fx.forEach(f => { f.t -= dt; }); st.fx = st.fx.filter(f => f.t > 0);
            if (st.lives <= 0 && !st.over) {
                st.over = true; this.saveBest(); snd('ui', 'lose');
                this.dialog('やぶられた…', `ウェーブ ${st.wave} まで守りました。`, [['もう一度', () => this.start()], ['メニューへ', () => this.toSetup()]]);
            }
        },
        hit(e, dmg, sp) {
            e.hp -= Math.max(1, dmg - e.armor);
            if (sp.slow) { e.slow = Math.max(e.slow, sp.slow); e.slowT = 2; }
            if (sp.poison) { e.poison = sp.poison; e.poisonT = 3; }
            if (sp.push && e.t !== 'boss') e.d = Math.max(0, e.d - sp.push);
        },
        saveBest() { const b = this.best(); if (!b[this.mapIdx] || this.st.wave > b[this.mapIdx]) { b[this.mapIdx] = this.st.wave; try { localStorage.setItem('inamu_td_best', JSON.stringify(b)); } catch (e) {} } },

        // ---------------- 置く・強化・売る ----------------
        clickCanvas(ev) {
            const st = this.st; if (!st || st.over) return;
            const r = this.el.canvas.getBoundingClientRect();
            let gx = Math.floor((ev.clientX - r.left) / r.width * (this.portrait ? GH : GW)), gy = Math.floor((ev.clientY - r.top) / r.height * (this.portrait ? GW : GH));
            if (this.portrait) [gx, gy] = [gy, gx]; // 横だおしの表示 → マップのマス
            if (gx < 0 || gy < 0 || gx >= GW || gy >= GH) return;
            const onPath = st.pathCells.has(gx + ',' + gy);
            const here = st.towers.find(t => t.x === gx && t.y === gy);
            if (st.pick) {
                const sp = this.specs[st.pick];
                if (here) {
                    if (here.key === st.pick) { this.upgrade(here); return; }
                    this.say('ここにはもう置いてあります。'); snd('ui', 'error'); return;
                }
                if ((sp.kind === 'block') !== onPath) { this.say(sp.kind === 'block' ? '盾は道の上に置きます。' : '道の上には置けません（盾だけ置けます）。'); snd('ui', 'error'); return; }
                if (st.mana < sp.cost) { this.say('💧マナが足りません。'); snd('ui', 'error'); return; }
                st.mana -= sp.cost;
                st.towers.push({ key: st.pick, spec: sp, x: gx, y: gy, lv: 1, cd: 0, hp: sp.hp || 0, maxHp: sp.hp || 0, spent: sp.cost, haste: 0, power: 0 });
                snd('event', 'toss');
                this.renderBar();
                return;
            }
            st.sel = here || null;
            this.renderPanel();
        },
        upgradeCost(t) { return Math.round(t.spec.cost * (0.8 + t.lv * 0.6)); },
        upgrade(t) {
            const st = this.st;
            if (t.lv >= 5) { this.say('これ以上は強くなりません（Lv5）。'); return; }
            const c = this.upgradeCost(t);
            if (st.mana < c) { this.say(`💧マナが足りません（合成に ${c}）。`); snd('ui', 'error'); return; }
            st.mana -= c; t.spent += c; t.lv++;
            if (t.spec.kind === 'block') { t.maxHp = Math.round(t.spec.hp * (1 + (t.lv - 1) * 0.6)); t.hp = t.maxHp; }
            snd('event', 'merge');
            st.fx.push({ x: t.x + 0.5, y: t.y + 0.5, r: 0.9, t: 0.4, c: '#ffd700' });
            this.renderPanel(); this.renderBar();
        },
        renderPanel() {
            const st = this.st, P = this.el.panel;
            P.innerHTML = '';
            const t = st.sel;
            if (!t) return;
            const info = document.createElement('span');
            info.textContent = `${t.spec.name} Lv${t.lv}${t.spec.kind === 'block' ? `（HP ${Math.ceil(t.hp)}/${t.maxHp}）` : ''}　${t.spec.desc}`;
            const up = document.createElement('button'); up.textContent = t.lv >= 5 ? '最大' : `合成して強化（💧${this.upgradeCost(t)}）`; up.disabled = t.lv >= 5; up.onclick = () => this.upgrade(t);
            const sell = document.createElement('button'); sell.textContent = `売る（💧${Math.floor(t.spent * 0.6)}）`;
            sell.onclick = () => { st.mana += Math.floor(t.spent * 0.6); st.towers.splice(st.towers.indexOf(t), 1); st.sel = null; this.renderPanel(); this.renderBar(); };
            P.append(info, up, sell);
        },
        dialog(title, text, buttons) {
            const body = this.el.dialogBody; body.innerHTML = '';
            const h = document.createElement('h3'); h.textContent = title; body.appendChild(h);
            if (text) { const p = document.createElement('p'); p.textContent = text; body.appendChild(p); }
            const row = document.createElement('div'); row.className = 'bg-choice';
            buttons.forEach(([t, fn]) => { const b = document.createElement('button'); b.textContent = t; b.onclick = () => { this.el.dialog.hidden = true; fn(); }; row.appendChild(b); });
            body.appendChild(row); this.el.dialog.hidden = false;
        },

        // ---------------- 描く ----------------
        draw() {
            const st = this.st; if (!st) return;
            const c = this.el.canvas, x = c.getContext('2d'), cs = this.cell, P = this.portrait;
            // マップの位置 → 画面の位置（縦長の画面は x と y を入れかえる）
            const X = (gx, gy) => (P ? gy : gx) * cs, Y = (gx, gy) => (P ? gx : gy) * cs;
            x.imageSmoothingEnabled = false;
            for (let gy = 0; gy < GH; gy++) for (let gx = 0; gx < GW; gx++) {
                const path = st.pathCells.has(gx + ',' + gy);
                x.fillStyle = path ? ((gx + gy) % 2 ? '#c9a46a' : '#c09a5f') : ((gx + gy) % 2 ? '#4e9a4a' : '#479144');
                x.fillRect(X(gx, gy), Y(gx, gy), cs, cs);
            }
            // ゴール
            const end = st.pts[st.pts.length - 1];
            x.fillStyle = 'rgba(255,80,80,0.35)'; x.beginPath(); x.arc(X(end.x, end.y), Y(end.x, end.y), cs * 0.6, 0, Math.PI * 2); x.fill();
            const spr = k => typeof ASSETS !== 'undefined' && ASSETS[k];
            const sel = st.sel;
            if (sel && sel.spec.range) { x.strokeStyle = 'rgba(255,255,255,0.6)'; x.setLineDash([6, 4]); x.beginPath(); x.arc(X(sel.x + 0.5, sel.y + 0.5), Y(sel.x + 0.5, sel.y + 0.5), (sel.spec.range + (sel.lv - 1) * 0.2) * cs, 0, Math.PI * 2); x.stroke(); x.setLineDash([]); }
            for (const t of st.towers) {
                const s = spr(t.key), tx = X(t.x, t.y), ty = Y(t.x, t.y);
                if (t.spec.kind === 'aura') { x.fillStyle = 'rgba(120,200,255,0.12)'; x.beginPath(); x.arc(tx + cs / 2, ty + cs / 2, t.spec.range * cs, 0, Math.PI * 2); x.fill(); }
                if (s) x.drawImage(s, tx + cs * 0.05, ty + cs * 0.02, cs * 0.9, cs * 0.9);
                else { x.fillStyle = '#fff'; x.fillRect(tx + 6, ty + 6, cs - 12, cs - 12); }
                if (t.lv > 1) { x.fillStyle = '#ffd700'; x.font = `bold ${Math.round(cs * 0.28)}px sans-serif`; x.textAlign = 'right'; x.fillText('★' + t.lv, tx + cs - 2, ty + cs - 3); }
                if (t.spec.kind === 'block') bar(x, tx + 3, ty + 2, cs - 6, t.hp / t.maxHp, '#7bed9f');
                if (t === sel) { x.strokeStyle = '#ffd700'; x.lineWidth = 2; x.strokeRect(tx + 1, ty + 1, cs - 2, cs - 2); }
            }
            // 敵（かかし軍団）
            const sc = spr('scarecrow');
            for (const e of st.enemies) {
                const E = ENEMY[e.t], sz = cs * E.size, ex = X(e.x, e.y), ey = Y(e.x, e.y);
                x.fillStyle = E.tint; x.globalAlpha = 0.55; x.beginPath(); x.ellipse(ex, ey + sz * 0.35, sz * 0.45, sz * 0.16, 0, 0, Math.PI * 2); x.fill(); x.globalAlpha = 1;
                if (sc) x.drawImage(sc, ex - sz / 2, ey - sz / 2, sz, sz);
                if (!sc || e.t !== 'normal') { x.strokeStyle = E.tint; x.lineWidth = e.t === 'boss' ? 3 : 2; x.beginPath(); x.arc(ex, ey, sz * 0.52, 0, Math.PI * 2); x.stroke(); }
                if (e.slowT > 0) { x.fillStyle = 'rgba(150,220,255,0.35)'; x.beginPath(); x.arc(ex, ey, sz * 0.5, 0, Math.PI * 2); x.fill(); }
                bar(x, ex - sz / 2, ey - sz / 2 - 6, sz, e.hp / e.max, e.t === 'boss' ? '#ff5f6d' : '#ffd166');
            }
            for (const s of st.shots) { if (s.delay > 0) continue; x.fillStyle = s.c; x.beginPath(); x.arc(X(s.x, s.y), Y(s.x, s.y), s.sp.kind === 'shell' ? cs * 0.14 : cs * 0.08, 0, Math.PI * 2); x.fill(); }
            for (const f of st.fx) {
                x.globalAlpha = Math.max(0, Math.min(1, f.t * 3)); x.strokeStyle = f.c; x.lineWidth = 3;
                if (f.line) { x.beginPath(); x.moveTo(X(f.x, f.y), Y(f.x, f.y)); x.lineTo(X(f.x2, f.y2), Y(f.x2, f.y2)); x.stroke(); }
                else { x.beginPath(); x.arc(X(f.x, f.y), Y(f.x, f.y), f.r * cs, 0, Math.PI * 2); x.stroke(); }
                x.globalAlpha = 1;
            }
            const next = !st.waveActive && st.wave > 0 ? `（次まで ${Math.ceil(st.auto)}秒）` : '';
            this.el.hud.textContent = `🏰 ウェーブ ${st.wave}${next}　❤ ${Math.max(0, st.lives)}　💧 ${Math.floor(st.mana)}`;
            if ((this._t = (this._t || 0) + 1) % 15 === 0) this.renderBar();
        }
    };
    function bar(x, px, py, w, f, col) { x.fillStyle = 'rgba(0,0,0,0.6)'; x.fillRect(px, py, w, 4); x.fillStyle = col; x.fillRect(px, py, Math.max(0, Math.min(1, f)) * w, 4); }
    window.TowerDefense = TD;
})();
