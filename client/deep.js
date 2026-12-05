// =====================================================================
// 🕯 灯の底（あかりのそこ・2026-12-05）: 暗い地下の国を、細い剣ひとつで進む。横から見たアクション
//   ・さす（Z / J）: 前を細い剣でさす。敵の弾をさすと消せる。おしつづけてはなすと「溜め突き」（前へとびこむ・×2.5・つらぬく）
//   ・パリィ（X / K）: 敵の攻撃（やり・はさみ・弾）が当たる瞬間に合わせると、はじいて敵に「すき」ができる（すきの敵には ×2）。弾ははね返る
//   ・回避（C / L / Shift）: すばやく走りぬける。その間は当たらない。ぎりぎりでよけると「見切り」（次のさす ×2）
//   ・ふいうち: 敵の後ろからさすと ×3。敵はふり向くのがおそいので、回避で後ろへまわる。こうらむしは前からはほとんど効かない
//   ・いやす（V / Q をおしつづける）: さして ためた「灯の油」を使って、灯（体力）を1つもどす
//   ・敵が落とす「たましい」を集めると Lv が上がり、3つから1つ選ぶ（自動でたたかう武器・力。武器4つ・力4つまで・Lv5まで）。🎲 ふりなおしは2回
//   ・光るむし（強いむし）と ぬしは 🎁 宝箱を落とす。武器が Lv5 で、合う力を持っていると、宝箱で「進化」する
//   ・3つの場所: 苔の洞（0分）→ 結晶の坑（3分20秒）→ 灰の都（6分40秒）。5分で「大あごの番人」、10分で「底の主」（たおすと夜明け）
//   ・1回ごとに「灯のかけら」を持ち帰って、🔓 ひらく で 武器・力・灯もり（3人）をふやしたり、ずっと強くなったりする。夜明けのあとは「深さ」を上げられる
//   記録: localStorage 'inamu_deep'（アカウントにも送る）。Meta.emit('deep', 'result', ...) で実績・ミッション・ランキング
//   🎨 2026-12-05 作りこみ: 灯もりと むしに 体の動き（走る・とぶ・さす・パリィ・回避・いやす・やられる・たおれる）。場所ごとの景色
// =====================================================================
(function () {
    'use strict';
    const SAVE = 'inamu_deep';
    const GROUND = 440, WORLD_W = 2400, GRAV = 1900, RUN_SEC = 600, BOSS1_AT = 300;
    const PLATS = [[300, 335, 170], [700, 315, 150], [1050, 345, 200], [1400, 310, 160], [1750, 335, 180], [2100, 315, 150]]; // [x, y, 幅]（地面から 95〜130・ジャンプは 136 まで）
    const sfx = (k, o) => { try { if (window.SoundManager) SoundManager.sfx('dp', k, o || { gap: 40 }); } catch (e) {} };
    const rnd = (a, b) => a + Math.random() * (b - a);
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const lerp = (a, b, k) => a + (b - a) * k;
    const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
    const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
    const mix = (a, b, k) => { const A = hex(a), B = hex(b); return `rgb(${Math.round(lerp(A[0], B[0], k))},${Math.round(lerp(A[1], B[1], k))},${Math.round(lerp(A[2], B[2], k))})`; };
    const rgba = (h, a) => { const A = hex(h); return `rgba(${A[0]},${A[1]},${A[2]},${a})`; };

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
    // 🧬 進化: 武器が Lv5 で、need の力を持っていると、🎁 宝箱で進化する
    const EVOS = {
        orbit: { need: 'vigor', icon: '☀', name: '大いなる灯', desc: '大きな灯が6つ、速く広く回る' },
        needle: { need: 'haste', icon: '🌧', name: '影の雨', desc: '針を5本ずつ・すぐに・どこまでもつらぬく' },
        quake: { need: 'might', icon: '⛰', name: '大地割り', desc: '大きな波が遠くまで走る・当たると すき' },
        aura: { need: 'magnet', icon: '💫', name: '聖なる輪', desc: '広い輪・中の敵はおそくなる' },
        blade: { need: 'swift', icon: '🌪', name: '嵐の刃', desc: '刃が4つ、まわりを回りつづける' },
        star: { need: 'shadow', icon: '☄', name: '流星群', desc: '星を8つ、広く落とす' }
    };
    // 👤 灯もり（ひらくと選べる）
    const CHARS = {
        akari: { name: '灯もり', icon: '🕯', cost: 0, desc: 'ふつう。はじめは 影の針', start: 'needle', hp: 0, spd: 1, back: 0, parry: 0, cloak: '#26324f', trim: '#8aa2c8', lamp: '#ffcf6b' },
        kage: { name: '影ぬい', icon: '🌑', cost: 120, desc: '速い・ふいうち ×4・灯 −1。はじめは はね返る刃', start: 'blade', hp: -1, spd: 1.15, back: 1, parry: 0, cloak: '#2b2140', trim: '#b48cff', lamp: '#c9a4ff' },
        tate: { name: '盾もち', icon: '🛡', cost: 120, desc: 'パリィしやすい・灯 +1・少しおそい。はじめは 光の輪', start: 'aura', hp: 1, spd: 0.92, back: 0, parry: 0.08, cloak: '#3b3023', trim: '#ffd98a', lamp: '#ffb070' }
    };
    const PERMS = [
        { id: 'hp', icon: '🕯', name: '灯をふやす', desc: 'はじめの灯（体力）+1', max: 3, cost: lv => 60 * (lv + 1) },
        { id: 'atk', icon: '🗡', name: '剣をとぐ', desc: 'さす力 +10%', max: 5, cost: lv => 40 * (lv + 1) },
        { id: 'pick', icon: '🧲', name: 'たましい集め', desc: '引きよせる広さ +10%', max: 5, cost: lv => 30 * (lv + 1) },
        { id: 'oil', icon: '🫙', name: '油つぼ', desc: '灯の油のたまり +20%', max: 3, cost: lv => 50 * (lv + 1) }
    ];
    const KS = 0.8; // 灯もりの大きさ（2026-12-05 背を小さく）
    const MAXLV = 5, W_SLOTS = 4, P_SLOTS = 4, HEAL_COST = 33, HEAL_SEC = 0.9, CHARGE_SEC = 0.45, MAX_DEPTH = 5;
    // 🗺 場所（時間で変わる）
    const AREAS = [
        { at: 0, name: '苔の洞', sky: ['#050d0c', '#0b1f1c', '#11322b'], far: '#0e2622', mid: '#153530', ground: '#08120f', edge: '#4fa57c', glow: '#86ffc8', prop: 'moss' },
        { at: 200, name: '結晶の坑', sky: ['#090614', '#150e2b', '#231840'], far: '#1b1433', mid: '#261d48', ground: '#0c0916', edge: '#9a7ae8', glow: '#dcc0ff', prop: 'crystal' },
        { at: 400, name: '灰の都', sky: ['#100706', '#241009', '#38190e'], far: '#26140e', mid: '#371e14', ground: '#120906', edge: '#e08a52', glow: '#ffb47a', prop: 'ruin' }
    ];
    const areaAt = t => t >= AREAS[2].at ? 2 : t >= AREAS[1].at ? 1 : 0;

    // ---------------- 地底のむし ----------------
    //   atk: 近くでかまえて（wind）→ 攻撃（act・パリィできる）→ すき（rec）。shoot: 弾（パリィではね返る）
    const FOES = {
        crawl: { name: 'はいむし', hp: 20, spd: 55, r: 16, xp: 1, col: '#7fa9b8', turn: 0.55 },
        hop: { name: 'とびむし', hp: 28, spd: 95, r: 14, xp: 2, col: '#9bb57a', turn: 0.4, hop: true },
        lance: { name: 'やりむし', hp: 45, spd: 70, r: 17, xp: 3, col: '#c99470', turn: 0.6, atk: { range: 120, wind: 0.6, act: 0.22, rec: 0.75, reach: 78 } },
        wing: { name: 'はねむし', hp: 18, spd: 110, r: 13, xp: 2, col: '#a991c4', turn: 0.2, fly: true, shoot: { cd: 2.8, wind: 0.5 } },
        shell: { name: 'こうらむし', hp: 70, spd: 40, r: 21, xp: 4, col: '#c8ad6a', turn: 0.8, shield: true, atk: { range: 85, wind: 0.75, act: 0.2, rec: 0.85, reach: 62 } },
        boss1: { name: '大あごの番人', hp: 1400, spd: 120, r: 46, xp: 60, col: '#c07465', turn: 0.7, boss: 1 },
        boss2: { name: '底の主', hp: 3600, spd: 140, r: 40, xp: 150, col: '#93a2c8', turn: 0.35, boss: 2, fly: true }
    };

    const DW = {
        el: {}, raf: 0, g: null, keys: {}, press: {}, last: 0,
        isOpen() { return !!(this.el.root && !this.el.root.hidden); },
        activityKey() { return 'deep'; },
        // ---------------- 記録 ----------------
        data() {
            if (this._d) return this._d;
            let d = null; try { d = JSON.parse(localStorage.getItem(SAVE) || 'null'); } catch (e) {}
            d = Object.assign({ ember: 0, unl: {}, perm: {}, runs: 0, best: 0, clears: 0, kills: 0, bosses: 0, char: 'akari', chars: {}, depth: 0, maxDepth: 0, evos: 0 }, d || {});
            d.unl = d.unl || {}; d.perm = d.perm || {}; d.chars = d.chars || {}; if (!CHARS[d.char] || !this.hasChar(d.char, d)) d.char = 'akari';
            return (this._d = d);
        },
        saveData() { try { localStorage.setItem(SAVE, JSON.stringify(this.data())); } catch (e) {} },
        unlocked(id) { const W = WEAPONS[id] || PASSIVES[id]; return !!W && (W.cost === 0 || !!this.data().unl[id]); },
        allUnlocked() { return Object.keys(WEAPONS).concat(Object.keys(PASSIVES)).every(id => this.unlocked(id)); },
        hasChar(id, d) { return !!CHARS[id] && (CHARS[id].cost === 0 || !!(d || this.data()).chars[id]); },
        allChars() { return Object.keys(CHARS).every(id => this.hasChar(id)); },
        hasSave() { return this.data().runs > 0; },
        homeRecords() {
            const d = this.data();
            return [['出発', `${d.runs}回`], ['いちばん長く', d.best ? mmss(d.best) : 'まだ'], ['夜明け', `${d.clears}回`], ['たおした', `${d.kills.toLocaleString()}ひき`], ['灯のかけら', `${d.ember.toLocaleString()}`]].concat(d.maxDepth ? [['深さ', `${d.maxDepth}まで`]] : []);
        },

        // ---------------- 画面 ----------------
        init() {
            const root = document.createElement('div');
            root.id = 'dp-root'; root.className = 'mg-root'; root.hidden = true;
            root.innerHTML = `
                <div id="dp-menu" class="bg-panel dp-panel">
                    <canvas id="dp-hero" width="300" height="150"></canvas>
                    <h2>🕯 灯の底</h2>
                    <p class="dp-lead">光のとどかない地下の国。小さな灯もりが、細い剣ひとつで底をめざす。</p>
                    <div class="dp-rec" id="dp-rec"></div>
                    <div class="dp-pickrow" id="dp-chars"></div>
                    <div class="dp-pickrow" id="dp-depths"></div>
                    <button id="dp-go" class="bg-big">▶ 出発する</button>
                    <div class="bg-choice"><button id="dp-tutgo">📘 練習</button><button id="dp-unlock">🔓 ひらく（武器・力・灯もり）</button><button id="dp-howto">📖 たたかい方</button></div>
                    <button id="dp-close" class="bg-back">🏠 ホーム</button>
                </div>
                <div id="dp-game" hidden>
                    <canvas id="dp-canvas"></canvas>
                    <div class="dp-top"><button id="dp-pause" title="止める">⏸</button></div>
                    <div id="dp-tut" hidden><div class="dp-tut-step"></div><b class="dp-tut-title"></b><p class="dp-tut-text"></p><div class="dp-tut-btns"><button id="dp-tut-skip">⏭ とばす</button><button id="dp-tut-quit">🚪 練習をやめる</button></div></div>
                    <div id="dp-pad">
                        <div class="dp-pad-l"><button data-k="left">◀</button><button data-k="down" class="dp-b-down">▼</button><button data-k="right">▶</button></div>
                        <div class="dp-pad-r"><button data-k="heal" class="dp-b-heal">🫙<small>いやす</small></button><button data-k="dodge" class="dp-b-dodge">💨<small>回避</small></button><button data-k="parry" class="dp-b-parry">🛡<small>パリィ</small></button><button data-k="attack" class="dp-b-atk">🗡<small>さす</small></button><button data-k="jump" class="dp-b-jump">⤒<small>とぶ</small></button></div>
                    </div>
                </div>
                <div id="dp-dialog" hidden><div class="bg-panel dp-panel" id="dp-dialog-body"></div></div>`;
            document.body.appendChild(root);
            const $ = id => root.querySelector('#' + id);
            this.el = { root, menu: $('dp-menu'), game: $('dp-game'), canvas: $('dp-canvas'), dialog: $('dp-dialog'), body: $('dp-dialog-body'), rec: $('dp-rec'), pad: $('dp-pad'), chars: $('dp-chars'), depths: $('dp-depths'), hero: $('dp-hero'), tut: $('dp-tut'), tutgo: $('dp-tutgo') };
            this.ctx = this.el.canvas.getContext('2d');
            $('dp-go').onclick = () => { const d = this.data(); if (!d.tut && !d.runs) this.dialog('📘 はじめてですか？', '<p>まずは 練習が おすすめ。3分くらいで、おわると 灯のかけら +30</p>', [['📘 練習する', () => this.startTutorial(), 'bg-big'], ['▶ そのまま出発', () => this.start()]]); else this.start(); };
            $('dp-tutgo').onclick = () => this.startTutorial();
            $('dp-tut-skip').onclick = () => { const g = this.g; if (g && g.tut && !g.over) { sfx('pickc', { gap: 0 }); this.tutNext(); } };
            $('dp-tut-quit').onclick = () => { if (this.g && this.g.tut) { this.g.over = true; this.toMenu(); } };
            $('dp-unlock').onclick = () => this.openUnlock();
            $('dp-howto').onclick = () => this.openHowto();
            $('dp-close').onclick = () => this.close();
            $('dp-pause').onclick = () => this.pause();
            // ⌨ キー
            const KEYMAP = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'jump', KeyW: 'jump', Space: 'attack', ArrowDown: 'down', KeyS: 'down', KeyZ: 'attack', KeyJ: 'attack', KeyX: 'parry', KeyK: 'parry', KeyC: 'dodge', KeyL: 'dodge', ShiftLeft: 'dodge', ShiftRight: 'dodge', KeyV: 'heal', KeyQ: 'heal' };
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
            // 🖱 画面をクリック（タップ）= さす・右クリック = パリィ（2026-12-05）
            const cv = this.el.canvas, ptr = {};
            cv.addEventListener('pointerdown', e => { if (!this.g || this.g.over || this.g.paused || this.g.choose) return; e.preventDefault(); const k = e.button === 2 ? 'parry' : 'attack'; ptr[e.pointerId] = k; if (!this.keys[k]) this.press[k] = performance.now(); this.keys[k] = true; try { cv.setPointerCapture(e.pointerId); } catch (x) {} });
            const up = e => { const k = ptr[e.pointerId]; if (k) { delete ptr[e.pointerId]; this.keys[k] = false; } };
            cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
            cv.addEventListener('contextmenu', e => e.preventDefault());
            window.addEventListener('resize', () => { if (this.isOpen()) this.layout(); });
            document.addEventListener('visibilitychange', () => { if (document.hidden && this.g && !this.g.over && !this.g.paused && !this.g.choose) this.pause(); });
            this.bgs = AREAS.map((A, i) => this.makeBg(i));
        },
        open() {
            if (!this.el.root) this.init();
            if (window.closeOtherGames) closeOtherGames(this);
            this.el.root.hidden = false;
            this.toMenu();
        },
        close() {
            if (this.g && !this.g.over) this.finish(false, true);
            this.stop(); this.g = null; cancelAnimationFrame(this.heroRaf); this.heroRaf = 0;
            if (this.el.root) this.el.root.hidden = true;
        },
        stop() { cancelAnimationFrame(this.raf); this.raf = 0; },
        toMenu() {
            this.stop(); this.g = null;
            this.el.game.hidden = true; this.el.dialog.hidden = true; this.el.menu.hidden = false; this.el.tut.hidden = true; this.el.pad.querySelectorAll('button').forEach(b => b.classList.remove('hint'));
            this.renderRec(); this.heroLoop();
        },
        renderRec() {
            const r = this.el.rec, d = this.data(); r.innerHTML = '';
            this.homeRecords().forEach(([a, b]) => { const s = document.createElement('span'); s.textContent = `${a} ${b}`; r.appendChild(s); });
            this.el.tutgo.classList.toggle('dp-new', !d.tut); this.el.tutgo.textContent = d.tut ? '📘 練習' : '📘 練習（はじめての人へ）';
            // 👤 灯もりを選ぶ
            const C = this.el.chars; C.innerHTML = '';
            for (const [id, CH] of Object.entries(CHARS)) {
                const have = this.hasChar(id), b = document.createElement('button');
                b.className = 'dp-pick' + (d.char === id ? ' on' : '') + (have ? '' : ' lock'); b.dataset.char = id;
                b.innerHTML = `<span></span><small></small>`; b.querySelector('span').textContent = `${CH.icon} ${CH.name}`; b.querySelector('small').textContent = have ? CH.desc : `🔒 灯のかけら ${CH.cost} でひらく`;
                b.onclick = () => { if (!this.hasChar(id)) { this.openUnlock(); return; } d.char = id; this.saveData(); this.renderRec(); sfx('pickc', { gap: 0 }); };
                C.appendChild(b);
            }
            // 🕳 深さ（夜明けにたどりつくと、次の深さがひらく）
            const D = this.el.depths; D.innerHTML = ''; D.hidden = !d.maxDepth;
            if (d.maxDepth) {
                const lab = document.createElement('div'); lab.className = 'dp-pickhead'; lab.textContent = '🕳 深さ: 深いほど むしが強く、かけらが多い'; D.appendChild(lab);
                for (let i = 0; i <= d.maxDepth; i++) { const b = document.createElement('button'); b.className = 'dp-depth' + (d.depth === i ? ' on' : ''); b.dataset.depth = i; b.textContent = i ? `深さ ${i}` : 'ふつう'; b.onclick = () => { d.depth = i; this.saveData(); this.renderRec(); }; D.appendChild(b); }
            }
        },
        // メニューの上で、灯もりが立っている（動き）
        heroLoop() {
            cancelAnimationFrame(this.heroRaf);
            const cv = this.el.hero, c = cv.getContext('2d'), d = this.data();
            const p = this.newPlayer(this.data().char); p.x = 150; p.y = 128;
            const tick = now => {
                if (!this.isOpen() || this.el.menu.hidden) { this.heroRaf = 0; return; }
                this.heroRaf = requestAnimationFrame(tick);
                const t = now / 1000, CH = CHARS[d.char] || CHARS.akari;
                c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height);
                const gl = c.createRadialGradient(150, 95, 4, 150, 95, 120); gl.addColorStop(0, rgba(CH.lamp, 0.25)); gl.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = gl; c.fillRect(0, 0, 300, 150);
                c.fillStyle = '#0b1020'; c.fillRect(0, 128, 300, 22); c.strokeStyle = '#3d5478'; c.beginPath(); c.moveTo(0, 128.5); c.lineTo(300, 128.5); c.stroke();
                p.char = d.char; p.anim = t; p.face = 1; this.stepCosmetic(p, 1 / 60, 0);
                c.save(); c.translate(150, 128); c.scale(2.1, 2.1); c.translate(-150, -128); this.drawKnight(c, p, CH, 1); c.restore();
            };
            this.heroRaf = requestAnimationFrame(tick);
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
            const L = this.keyLabel(), row = (ic, name, key, note) => `<div class="dp-hrow"><b>${ic} ${name}</b><span class="dp-key">${key}</span><small>${note}</small></div>`;
            this.dialog('📖 たたかい方', `
                <div class="dp-howto">
                ${row('🏃', '動く', L.move, '')}
                ${row('⤒', 'とぶ', L.jump, '空中で もう1回 → 二段ジャンプ。' + L.down + ' で足場からおりる')}
                ${row('🗡', 'さす', L.attack, '長おしして はなすと 溜め突き ×2.5')}
                ${row('🛡', 'パリィ', L.parry, '当たる瞬間に。敵に すき ができる（×2）')}
                ${row('💨', '回避', L.dodge, 'すりぬける。ぎりぎりなら 見切り（次 ×2）')}
                ${row('🫙', 'いやす', L.heal + ' 長おし', '灯の油を使って 灯 +1')}
                </div>
                <div class="dp-howto">
                ${row('🌑', 'ふいうち', '後ろから さす', '×3。こうらむしは前から ほぼ効かない')}
                ${row('🟥', '赤い所', '敵の攻撃が とどく', '赤が強いほど もうすぐ来る')}
                ${row('✨', 'たましい', '集めて Lv アップ', '武器か力を 1つ選ぶ。武器は自動')}
                ${row('🎁', '宝箱', '光るむし・ぬしが落とす', 'Lv5 の武器 ＋ 合う力 → 進化')}
                </div>
                <p class="dp-evos">🧬 ☀ 灯＋灯の器　🌧 針＋速い手　⛰ 地走り＋力の石　💫 輪＋引きよせ　🌪 刃＋風の羽　☄ 星＋影の心得</p>
                <p>5分で 番人、10分で 底の主。底の主をたおすと 夜明け。</p>`, [['とじる', () => { this.el.dialog.hidden = true; }]]);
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
            const buy = (cost, fn) => { d.ember -= cost; fn(); this.saveData(); sfx('level', { gap: 0 }); if (window.Meta) Meta.emit('deep', 'unlock', { all: this.allUnlocked(), chars: this.allChars() }); this.openUnlock(); };
            for (const [id, W] of Object.entries(WEAPONS)) if (W.cost) card(W.icon, `武器: ${W.name}`, W.desc(1), W.cost, this.unlocked(id), () => buy(W.cost, () => { d.unl[id] = 1; }));
            for (const [id, P] of Object.entries(PASSIVES)) if (P.cost) card(P.icon, `力: ${P.name}`, P.desc, P.cost, this.unlocked(id), () => buy(P.cost, () => { d.unl[id] = 1; }));
            for (const [id, CH] of Object.entries(CHARS)) if (CH.cost) card(CH.icon, `灯もり: ${CH.name}`, CH.desc, CH.cost, this.hasChar(id), () => buy(CH.cost, () => { d.chars[id] = 1; }));
            for (const P of PERMS) { const lv = d.perm[P.id] || 0, max = lv >= P.max; card(P.icon, `${P.name} ${lv}/${P.max}`, `${P.desc}（ずっと）`, max ? 0 : P.cost(lv), max, () => buy(P.cost(lv), () => { d.perm[P.id] = lv + 1; }), '✅ いちばん上'); }
            box.appendChild(grid);
            this.dialog('🔓 ひらく', box, [['とじる', () => { this.el.dialog.hidden = true; this.renderRec(); }]]);
        },
        layout() {
            const c = this.el.canvas, w = window.innerWidth, h = window.innerHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
            c.style.width = w + 'px'; c.style.height = h + 'px'; c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
            this.touch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
            this.el.pad.hidden = !this.touch;
            // 見える広さ（世界の単位）: 横 1150 くらい（2026-12-05 遠目に）。たて長の画面でも横 760 はかならず見える
            const s = Math.min(w / 760, Math.max(w / 1150, h / 640)) * dpr;
            this.view = { s, w: c.width / s, h: c.height / s, pad: (this.touch ? 165 : 40) * dpr / s };
        },

        // ---------------- 1回の出発 ----------------
        newPlayer(char) {
            const CH = CHARS[char] || CHARS.akari;
            return { x: 300, y: GROUND, vx: 0, vy: 0, face: 1, onGround: true, hp: 0, maxHp: 0, inv: 0, atkT: 0, atkCD: 0, atkHit: new Set(), parryT: 0, parryCD: 0, parryOK: false, parryFx: 0, dodgeT: 0, dodgeCD: 0, dodgeDir: 1, mikiri: 0, mikiriShown: false, jumpBuf: 0, coyote: 0, walk: 0,
                oil: 0, healT: 0, charge: 0, hold: false, atkBuf: 0, airJ: 1, flipT: 0, lungeT: 0, lungeHit: new Set(), hurtT: 0, sq: 0, sqV: 0, lampA: 0, lampV: 0, cape: null, blinkT: 2, anim: 0, char, ch: CH, wasGround: true };
        },
        start() {
            const d = this.data(), perm = d.perm, CH = CHARS[d.char] || CHARS.akari;
            const p = this.newPlayer(d.char), maxHp = Math.max(3, 5 + (perm.hp || 0) + CH.hp); p.hp = p.maxHp = maxHp;
            this.g = {
                t: 0, over: false, paused: false, choose: null, stop: 0, shake: 0, flash: 0, char: d.char in CHARS ? d.char : 'akari', depth: clamp(d.depth || 0, 0, d.maxDepth || 0),
                p, foes: [], shots: [], orbs: [], gems: [], boxes: [], fx: [], texts: [], waves: [], dead: [],
                xp: 0, lv: 1, need: this.needXp(1), xpAll: 0, kills: 0, parries: 0, backs: 0, mikiris: 0, dodges: 0, rerolls: 2, evo: {}, evos: 0, chestN: 0, eliteKills: 0, eliteAt: 60,
                weapons: {}, passives: {}, wcd: {}, spawnT: 1, boss1: false, boss2: false, bossKills: 0, clear: false, pending: 0, swarm: {}, areaI: 0
            };
            if (CH.start) this.g.weapons[CH.start] = 1; // 灯もりの はじめの武器（ひらいていなくても持てる）
            this.keys = {}; this.press = {};
            cancelAnimationFrame(this.heroRaf); this.heroRaf = 0;
            this.el.menu.hidden = true; this.el.dialog.hidden = true; this.el.game.hidden = false;
            this.layout(); this.motes = null; this.el.tut.hidden = true; this.el.pad.querySelectorAll('button').forEach(b => b.classList.remove('hint'));
            sfx('start', { gap: 0 });
            this.last = performance.now(); this.stop(); this.raf = requestAnimationFrame(t => this.frame(t));
        },
        needXp(lv) { return 5 + (lv - 1) * 4 + Math.floor((lv - 1) * (lv - 1) * 0.15); },
        wl(id) { return (this.g && this.g.weapons[id]) || 0; },
        pl(id) { return (this.g && this.g.passives[id]) || 0; },
        ev(id) { return !!(this.g && this.g.evo[id]); },
        might() { return (1 + 0.15 * this.pl('might')); },
        ch() { return CHARS[(this.g && this.g.char) || 'akari'] || CHARS.akari; },
        pause() {
            const g = this.g; if (!g || g.over || g.choose) return;
            g.paused = true; this.keys = {};
            this.dialog('⏸ 止めている', g.tut ? '' : this.buildList(), [['▶ つづける', () => this.resume(), 'bg-big'], g.tut ? ['🚪 練習をやめる', () => { g.over = true; this.toMenu(); }] : ['🚪 やめて帰る（かけらは持ち帰る）', () => { this.el.dialog.hidden = true; this.finish(false, true); }]]);
        },
        resume() { const g = this.g; if (!g) return; g.paused = false; this.el.dialog.hidden = true; this.last = performance.now(); },
        // 今持っている武器・力
        buildList() {
            const g = this.g, box = document.createElement('div'); box.className = 'dp-have';
            const add = (icon, name, lv) => { const s = document.createElement('span'); s.textContent = `${icon} ${name} ${lv}`; box.appendChild(s); };
            Object.entries(g.weapons).forEach(([id, lv]) => g.evo[id] ? add(EVOS[id].icon, EVOS[id].name, '（進化）') : add(WEAPONS[id].icon, WEAPONS[id].name, 'Lv' + lv));
            Object.entries(g.passives).forEach(([id, lv]) => add(PASSIVES[id].icon, PASSIVES[id].name, 'Lv' + lv));
            if (!box.children.length) box.textContent = '（まだ細い剣だけ）';
            return box;
        },
        frame(now) {
            this.raf = requestAnimationFrame(t => this.frame(t));
            const g = this.g; if (!g) return;
            let dt = clamp((now - this.last) / 1000, 0, 0.05); this.last = now;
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
            const ai = areaAt(g.t); if (ai !== g.areaI) { g.areaI = ai; g.areaT = 4; g.areaFrom = ai - 1; g.areaText = AREAS[ai].name; sfx('alarm', { gap: 0 }); }
            if (g.areaT > 0) g.areaT -= dt;
            this.updatePlayer(dt);
            if (g.tut) this.tutUpdate(dt); if (g.over) return;
            this.spawn(dt);
            this.updateFoes(dt);
            this.updateOrbs(dt);
            this.updateWeapons(dt);
            this.updateGems(dt);
            for (const f of g.fx) f.life -= dt;
            g.fx = g.fx.filter(f => f.life > 0);
            for (const t of g.texts) { t.life -= dt; t.y -= 30 * dt; }
            g.texts = g.texts.filter(t => t.life > 0);
            for (const e of g.dead) { e.life -= dt; e.vy += GRAV * 0.5 * dt; e.y = Math.min(GROUND, e.y + e.vy * dt); e.x += e.vx * dt; e.rot += e.spin * dt; }
            g.dead = g.dead.filter(e => e.life > 0);
            g.shake = Math.max(0, g.shake - dt * 30); g.flash = Math.max(0, g.flash - dt * 3);
            if (p.hp <= 0) this.finish(false);
            else if (g.pending > 0 && !g.choose && !g.paused) this.levelUp();
        },
        pressed(k, win) { const t = this.press[k]; if (t && performance.now() - t <= (win || 130)) { this.press[k] = 0; return true; } return false; },
        updatePlayer(dt) {
            const g = this.g, p = g.p, K = this.keys, CH = this.ch();
            const spd = 300 * (1 + 0.08 * this.pl('swift')) * CH.spd; // 2026-12-05 速く（前は 250）
            p.inv = Math.max(0, p.inv - dt); p.atkCD = Math.max(0, p.atkCD - dt); p.parryCD = Math.max(0, p.parryCD - dt); p.dodgeCD = Math.max(0, p.dodgeCD - dt); p.mikiri = Math.max(0, p.mikiri - dt); p.hurtT = Math.max(0, p.hurtT - dt); p.parryFx = Math.max(0, p.parryFx - dt);
            if (p.parryT > 0) { p.parryT -= dt; if (p.parryT <= 0 && !p.parryOK) p.parryCD = 0.45; }
            if (p.atkT > 0) p.atkT -= dt;
            const vx0 = p.vx;
            // 💨 回避
            if (this.pressed('dodge') && p.dodgeCD <= 0 && p.dodgeT <= 0 && p.lungeT <= 0) {
                p.dodgeDir = K.left && !K.right ? -1 : K.right && !K.left ? 1 : p.face; p.face = p.dodgeDir;
                p.dodgeT = 0.2; p.inv = Math.max(p.inv, 0.28); p.dodgeCD = 0.42 * Math.pow(0.88, this.pl('step')); p.mikiriShown = false; g.dodges++; p.healT = 0; p.charge = 0;
                sfx('dodge'); this.puff(p.x, p.y - 4, 8, '#9fc3ff');
            }
            if (p.lungeT > 0) { // ⚡ 溜め突き: 前へとびこむ
                p.lungeT -= dt; p.vx = p.face * 820; p.vy = Math.min(p.vy, 0) * 0.3;
                if (Math.random() < 0.8) g.fx.push({ k: 'ghost', x: p.x, y: p.y, face: p.face, life: 0.18, max: 0.18, col: CH.trim });
                this.lunge();
            } else if (p.dodgeT > 0) {
                p.dodgeT -= dt; p.vx = p.dodgeDir * 740; p.vy = Math.min(p.vy, 0) * 0.5;
                if (Math.random() < 0.7) g.fx.push({ k: 'ghost', x: p.x, y: p.y, face: p.face, life: 0.22, max: 0.22, col: '#5f86c9' });
            } else if (p.healT > 0) { p.vx = 0; }
            else {
                const dir = (K.right ? 1 : 0) - (K.left ? 1 : 0);
                p.vx = dir * spd * (p.charge > 0.15 ? 0.45 : 1); if (dir && p.atkT <= 0) p.face = dir;
                if (dir && p.onGround) p.walk += dt * 11 * CH.spd;
            }
            // ⤒ ジャンプ（地面をはなれて少しの間・ボタンを少し早く押してもとべる）
            p.coyote = p.onGround ? 0.1 : p.coyote - dt;
            if (this.pressed('jump', 120)) p.jumpBuf = 0.12; else p.jumpBuf -= dt;
            if (p.onGround) p.airJ = 1;
            if (p.jumpBuf > 0 && p.healT <= 0) {
                if (p.coyote > 0) { p.vy = -720; p.onGround = false; p.coyote = 0; p.jumpBuf = 0; p.sqV = 7; sfx('jump'); this.puff(p.x, p.y, 4, '#8aa2c8'); }
                else if (p.airJ > 0) { // ⤒⤒ 二段ジャンプ（空中で1回）
                    p.airJ--; p.vy = -640; p.jumpBuf = 0; p.flipT = 0.32; p.sqV = 6; sfx('jump');
                    g.fx.push({ k: 'ring', x: p.x, y: p.y - 2, life: 0.25, max: 0.25, col: '#9fc3ff' }); this.puff(p.x, p.y, 6, '#9fc3ff'); if (g.tut) g.tut.dj = (g.tut.dj || 0) + 1;
                }
            }
            if (!K.jump && p.vy < -200) p.vy += GRAV * dt * 1.4; // はなすと低く
            // 🗡 さす: はなしたときに出す（2026-12-05: 前は おしたときに出たので、溜めようとすると先に ふつうのさすが出た）
            //   おしつづけて CHARGE_SEC たってから はなす → 溜め突き。それより早く はなす → ふつうのさす（待ち時間中なら少しのあいだ おぼえておく）
            if (this.pressed('attack')) { p.hold = true; p.charge = 0; }
            if (p.hold) {
                if (K.attack && p.dodgeT <= 0 && p.lungeT <= 0) { const c0 = p.charge; p.charge += dt; if (c0 < CHARGE_SEC && p.charge >= CHARGE_SEC) { sfx('guard'); g.fx.push({ k: 'ring', x: p.x + p.face * 30, y: p.y - 20, life: 0.25, max: 0.25, col: '#ffe9a8' }); } }
                else {
                    p.hold = false;
                    if (p.dodgeT <= 0 && p.lungeT <= 0) { if (p.charge >= CHARGE_SEC) { p.lungeT = 0.17; p.lungeHit = new Set(); p.inv = Math.max(p.inv, 0.22); p.healT = 0; sfx('back'); g.shake = 4; } else p.atkBuf = 0.18; }
                    p.charge = 0;
                }
            }
            if (p.atkBuf > 0) { p.atkBuf -= dt; if (p.atkCD <= 0 && p.dodgeT <= 0 && p.lungeT <= 0) { p.atkBuf = 0; p.atkT = 0.2; p.atkCD = 0.28; p.atkHit = new Set(); p.healT = 0; sfx('slash'); } }
            // 🛡 パリィ
            if (this.pressed('parry') && p.parryCD <= 0 && p.parryT <= 0) { p.parryT = 0.2 + 0.04 * this.pl('parry') + CH.parry; p.parryOK = false; p.healT = 0; sfx('guard'); }
            // 🫙 いやす（立ち止まって おしつづける）
            const canHeal = K.heal && p.onGround && p.oil >= HEAL_COST && p.hp < p.maxHp && p.dodgeT <= 0 && p.lungeT <= 0 && p.atkT <= 0 && !K.left && !K.right;
            if (canHeal) {
                p.healT += dt; if (Math.random() < 0.5) g.fx.push({ k: 'rise', x: p.x + rnd(-14, 14), y: p.y - rnd(0, 20), life: 0.7, max: 0.7, col: CH.lamp });
                if (p.healT >= HEAL_SEC) { p.healT = 0; p.oil -= HEAL_COST; if (g.tut) g.tut.healed++; p.hp = Math.min(p.maxHp, p.hp + 1); sfx('heal', { gap: 0 }); g.texts.push({ x: p.x, y: p.y - 64, text: '🕯 +1', col: '#ffcf6b', life: 0.9, size: 17 }); g.fx.push({ k: 'ring', x: p.x, y: p.y - 26, life: 0.4, max: 0.4, col: CH.lamp }); }
            } else p.healT = 0;
            // 動く・落ちる
            const py0 = p.y;
            p.vy += GRAV * dt; p.x += p.vx * dt; p.y += p.vy * dt;
            p.x = clamp(p.x, 16, WORLD_W - 16);
            p.onGround = false;
            if (p.y >= GROUND) { p.y = GROUND; p.vy = 0; p.onGround = true; }
            else if (p.vy >= 0 && !(K.down)) for (const [x, y, w] of PLATS) if (p.x > x - 4 && p.x < x + w + 4 && py0 <= y + 1 && p.y >= y) { p.y = y; p.vy = 0; p.onGround = true; }
            if (p.onGround && !p.wasGround) { p.sqV = -9; this.puff(p.x, p.y, 5, '#6f84a8'); }
            p.wasGround = p.onGround;
            this.stepCosmetic(p, dt, (p.vx - vx0) / Math.max(dt, 1e-3));
            // 🗡 さした先に当たる（0.04〜0.14秒のあいだ）
            if (p.atkT > 0.06 && p.atkT < 0.17) this.thrust();
        },
        // 体の動き（見た目だけ）: つぶれ・のび・マント・腰の灯・まばたき
        stepCosmetic(p, dt, ax) {
            p.anim = (p.anim || 0) + dt; p.flipT = Math.max(0, (p.flipT || 0) - dt);
            p.sqV += (-p.sq * 180 - p.sqV * 14) * dt; p.sq += p.sqV * dt; p.sq = clamp(p.sq, -0.35, 0.35);
            p.lampV += (-Math.sin(p.lampA) * 40 - ax * 0.004 * p.face - p.lampV * 3) * dt; p.lampA = clamp(p.lampA + p.lampV * dt, -1.3, 1.3);
            p.blinkT -= dt; if (p.blinkT < -0.12) p.blinkT = rnd(2, 4.5);
            // 🧥 マント: 肩から5つの点。前の点のうしろ・下へ（動くと うしろへなびく）
            const ax0 = p.x - p.face * 4, ay0 = p.y - 30 + (p.dodgeT > 0 ? 10 : p.healT > 0 ? 7 : 0);
            if (!p.cape) { p.cape = []; for (let i = 0; i < 5; i++) p.cape.push({ x: ax0 - p.face * i * 4, y: ay0 + i * 6 }); }
            let px = ax0, py = ay0; const k = Math.min(1, dt * 16), trail = clamp(-p.vx * 0.012, -9, 9), lift = clamp(-p.vy * 0.006, -4, 4);
            for (let i = 0; i < p.cape.length; i++) {
                const q = p.cape[i], tx = px - p.face * 3.2 + trail * (0.4 + i * 0.25) + Math.sin(p.anim * 3 + i) * 0.6, ty = py + 6 - Math.abs(trail) * 0.25 * i * 0.3 + lift * i * 0.4;
                q.x += (tx - q.x) * k; q.y += (Math.min(ty, p.y - 1) - q.y) * k; const dx = q.x - px, dy = q.y - py, dl = Math.hypot(dx, dy) || 1; if (dl > 7) { q.x = px + dx / dl * 7; q.y = py + dy / dl * 7; } px = q.x; py = q.y; // 1つの間は 7 まで（のびすぎない）
            }
        },
        // さす: 前の細い四角
        thrustBox() { const p = this.g.p; return { x1: p.face > 0 ? p.x + 6 : p.x - 92, x2: p.face > 0 ? p.x + 92 : p.x - 6, y1: p.y - 30, y2: p.y - 8 }; },
        // ダメージの倍（ふいうち・すき・見切り・こうら）を決めて当てる
        strike(e, base, lunge) {
            const g = this.g, p = g.p, CH = this.ch();
            const back = (p.x - e.x) * e.face < 0 && !e.stun;
            let m = base, tag = lunge ? '溜め突き！' : '';
            if (back) { m *= 3 + 0.6 * this.pl('shadow') + CH.back; tag = 'ふいうち！'; g.backs++; }
            if (e.stun > 0) { m *= 2; tag = tag || 'すき！'; }
            if (p.mikiri > 0) { m *= 2; p.mikiri = 0; tag = tag || '見切り！'; }
            if (FOES[e.t].shield && !back && !(e.stun > 0) && !lunge) { m *= 0.15; tag = 'カキン'; sfx('clank'); this.puff(e.x + e.face * e.r, e.y - e.r, 5, '#e0c574'); }
            if (g.tut) { g.tut.hits++; if (e.stun > 0) g.tut.stunHits++; if (lunge) g.tut.lunges++; }
            this.hurtFoe(e, m, tag, back ? '#d9a6ff' : lunge ? '#ffe9a8' : '#fff');
            p.oil = Math.min(100, p.oil + (back ? 18 : 10) * (1 + 0.2 * (this.data().perm.oil || 0)));
            g.fx.push({ k: 'slash', x: e.x - p.face * e.r * 0.3, y: e.y - e.r, face: p.face, life: 0.16, max: 0.16, col: back ? '#e0b8ff' : '#ffffff', big: back || lunge });
            if (back || e.stun > 0 || lunge) { g.stop = 0.07; g.shake = 5; }
            e.vx += p.face * (FOES[e.t].boss ? 20 : 160); e.sq = 0.3;
        },
        thrust() {
            const g = this.g, p = g.p, B = this.thrustBox();
            for (const e of g.foes) {
                if (e.dead || p.atkHit.has(e)) continue;
                if (e.x + e.r < B.x1 || e.x - e.r > B.x2 || e.y - e.r * 1.6 > B.y2 || e.y < B.y1 - 4) continue;
                p.atkHit.add(e);
                this.strike(e, 12 * (1 + 0.1 * (this.data().perm.atk || 0)) * this.might());
            }
            // 敵の弾をさすと消える
            for (const o of g.orbs) if (o.foe && o.x > B.x1 && o.x < B.x2 && o.y > B.y1 - 8 && o.y < B.y2 + 8) { o.dead = true; this.puff(o.x, o.y, 6, '#d59bff'); sfx('clank'); if (this.g.tut) this.g.tut.cut++; }
        },
        lunge() {
            const g = this.g, p = g.p;
            for (const e of g.foes) {
                if (e.dead || e.hide || p.lungeHit.has(e)) continue;
                if (Math.abs(e.x - p.x) > e.r + 30 || e.y - e.r * 1.8 > p.y - 8 || e.y < p.y - 60) continue;
                p.lungeHit.add(e); this.strike(e, 12 * 2.5 * (1 + 0.1 * (this.data().perm.atk || 0)) * this.might(), true);
            }
        },
        hurtFoe(e, dmg, tag, col) {
            const g = this.g; if (e.dead) return;
            dmg = Math.max(1, Math.round(dmg));
            e.hp -= dmg; e.flash = 0.12; e.sq = Math.max(e.sq || 0, 0.15);
            g.texts.push({ x: e.x + rnd(-8, 8), y: e.y - e.r * 2 - 6, text: tag ? `${tag} ${dmg}` : String(dmg), col: col || '#fff', life: tag ? 0.9 : 0.6, size: tag ? 18 : 13, pop: 0.15 });
            sfx(tag === 'ふいうち！' ? 'back' : 'hit');
            if (e.hp <= 0) { if (e.tut) { e.hp = e.max; this.puff(e.x, e.y - e.r, 8, FOES[e.t].col); } else this.killFoe(e); }
        },
        killFoe(e) {
            const g = this.g, F = FOES[e.t];
            e.dead = true; g.kills++;
            this.puff(e.x, e.y - e.r, F.boss ? 40 : e.elite ? 24 : 10, F.col);
            g.dead.push({ t: e.t, x: e.x, y: e.y, r: e.r, face: e.face, elite: e.elite, life: F.boss ? 1.4 : 0.6, max: F.boss ? 1.4 : 0.6, vy: F.fly ? 0 : -220, vx: (e.x < g.p.x ? -1 : 1) * 60, rot: 0, spin: (e.x < g.p.x ? -1 : 1) * (F.boss ? 1 : 6) });
            let xp = Math.round(F.xp * (1 + g.t / 400) * (e.elite ? 5 : 1));
            if (e.elite || F.boss) { g.boxes.push({ x: e.x, y: e.y - 20, vy: -320 }); if (e.elite) g.eliteKills++; }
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
            p.hp -= n; if (g.tut) p.hp = Math.max(1, p.hp); p.inv = 1.0; p.hurtT = 0.35; p.healT = 0; p.charge = 0; g.shake = 9; g.flash = 0.6; g.stop = 0.08;
            sfx('hurt', { gap: 0 }); this.puff(p.x, p.y - 20, 10, '#ff6a6a');
            return true;
        },
        // 攻撃が来た: パリィ → はじく / 回避中 → 見切り / ほかは当たる。返すのは 'parry' | 'dodge' | 'hit' | ''
        incoming(e, dmg) {
            const g = this.g, p = g.p;
            if (p.parryT > 0) {
                p.parryOK = true; p.parryT = 0; p.parryCD = 0.15; p.inv = Math.max(p.inv, 0.35); p.parryFx = 0.3; g.parries++;
                p.oil = Math.min(100, p.oil + 20);
                if (e) { e.stun = (FOES[e.t].boss ? 1.6 : 1.4) * (1 + 0.2 * this.pl('parry')); e.st = 'stun'; e.vx = -e.face * 140; e.sq = 0.3; }
                g.stop = 0.12; g.shake = 7; g.flash = 0.25;
                g.texts.push({ x: p.x, y: p.y - 64, text: 'パリィ！', col: '#8fd8ff', life: 0.8, size: 20, pop: 0.2 });
                g.fx.push({ k: 'ring', x: p.x + p.face * 18, y: p.y - 22, life: 0.3, max: 0.3 });
                for (let i = 0; i < 8; i++) g.fx.push({ k: 'spark', x: p.x + p.face * 18, y: p.y - 24, a: rnd(0, Math.PI * 2), life: 0.25, max: 0.25 });
                sfx('parry', { gap: 0 });
                return 'parry';
            }
            if (p.dodgeT > 0 || p.lungeT > 0 || (p.inv > 0 && p.dodgeCD > 0.2)) {
                if (!p.mikiriShown) { p.mikiriShown = true; p.mikiri = 1.5; g.mikiris++; g.texts.push({ x: p.x, y: p.y - 60, text: '見切り', col: '#b5ffcf', life: 0.7, size: 15 }); }
                return 'dodge';
            }
            return this.hurtPlayer(dmg) ? 'hit' : '';
        },
        // ---------------- むしが出てくる ----------------
        spawn(dt) {
            const g = this.g, v = this.view, cam = this.camX(); if (g.tut) return;
            if (!g.boss1 && g.t >= BOSS1_AT) { g.boss1 = true; this.addFoe('boss1', this.edgeX(cam, v)); this.banner('大あごの番人'); }
            if (!g.boss2 && g.t >= RUN_SEC) { g.boss2 = true; this.addFoe('boss2', this.edgeX(cam, v)); this.banner('底の主'); }
            for (const at of [120, 240, 420, 540]) if (g.t >= at && !g.swarm[at]) { g.swarm[at] = 1; for (let i = 0; i < 12; i++) this.addFoe(at >= 400 ? 'hop' : 'crawl', this.edgeX(cam, v) + rnd(-60, 60)); }
            // ✨ 光るむし（強いむし・🎁 宝箱を落とす）: 60秒から 75秒ごと
            if (g.t >= g.eliteAt) {
                g.eliteAt += 75;
                const kinds = ['crawl', 'hop'].concat(g.t > 70 ? ['lance'] : [], g.t > 120 ? ['wing'] : [], g.t > 180 ? ['shell'] : []);
                const e = this.addFoe(kinds[Math.floor(Math.random() * kinds.length)], this.edgeX(cam, v)); this.makeElite(e);
                g.texts.push({ x: clamp(e.x, cam + 60, cam + v.w - 60), y: GROUND - 200, text: `✨ 光る${FOES[e.t].name}`, col: '#e0c574', life: 1.6, size: 18 });
                sfx('alarm', { gap: 0 });
            }
            g.spawnT -= dt; if (g.spawnT > 0) return;
            const bossOn = g.foes.some(e => FOES[e.t].boss && !e.dead);
            g.spawnT = Math.max(0.3, 1.5 - g.t / 240) * (bossOn ? 2.2 : 1) * (1 - 0.06 * g.depth);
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
        makeElite(e) { e.elite = true; e.hp = e.max = e.hp * 5; e.r = e.r * 1.35; return e; },
        edgeX(cam, v) {
            const L = cam - 50, R = cam + v.w + 50, okL = L > 20, okR = R < WORLD_W - 20;
            return (okL && (!okR || Math.random() < 0.5)) ? L : okR ? R : rnd(20, WORLD_W - 20);
        },
        addFoe(type, x) {
            const F = FOES[type], g = this.g, hp = Math.round(F.hp * (F.boss ? 1 : 1 + g.t / 150) * (1 + 0.35 * (g.depth || 0)));
            const e = { t: type, r: F.r, x: clamp(x, 20, WORLD_W - 20), y: F.fly ? GROUND - rnd(120, 260) : GROUND, vx: 0, vy: 0, hp, max: hp, face: x < g.p.x ? 1 : -1, turnT: 0, st: 'walk', stT: 0, stun: 0, hit: {}, flash: 0, cd: rnd(0.5, 2), anim: Math.random() * 6, phase: 0, wp: Math.random() * 6, sq: 0, slowT: 0 };
            if (F.boss === 2) e.y = GROUND - 170;
            g.foes.push(e); return e;
        },
        banner(name) { const g = this.g; g.bannerT = 3; g.bannerText = name; sfx('alarm', { gap: 0 }); },
        updateFoes(dt) {
            const g = this.g, p = g.p;
            for (const e of g.foes) {
                if (e.dead) continue;
                const F = FOES[e.t], slow = e.slowT > 0 ? 0.5 : 1; e.slowT = Math.max(0, e.slowT - dt);
                e.flash = Math.max(0, e.flash - dt); e.anim += dt; e.sq = Math.max(0, (e.sq || 0) - dt * 1.8);
                for (const k in e.hit) e.hit[k] -= dt;
                const dx = p.x - e.x, want = dx >= 0 ? 1 : -1;
                if (e.stun > 0) { e.stun -= dt; e.vx *= Math.pow(0.02, dt); e.x += e.vx * dt; if (e.stun <= 0) { e.st = 'walk'; e.stT = 0; } this.fall(e, dt); continue; }
                if (e.dummy) { e.vx *= Math.pow(0.02, dt); e.x += e.vx * dt; this.fall(e, dt); continue; } // 練習の わらのむし（動かない）
                // 🔄 ふり向くのはおそい（その間に後ろからさせる）
                if (want !== e.face && (e.st === 'walk')) { e.turnT += dt; if (e.turnT >= F.turn) { e.face = want; e.turnT = 0; } } else e.turnT = 0;
                if (F.boss === 1) this.boss1(e, dt);
                else if (F.boss === 2) this.boss2(e, dt);
                else if (F.atk) this.melee(e, dt, F);
                else if (F.shoot) this.flyer(e, dt, F);
                else if (F.hop) { if (e.y >= GROUND && (e.cd -= dt) <= 0) { e.vy = -rnd(420, 560); e.vx = e.face * F.spd * 2.2; e.cd = rnd(0.6, 1.2); e.sq = 0.25; } if (e.y >= GROUND && e.vy >= 0) e.vx *= Math.pow(0.001, dt); }
                else e.vx = e.face * F.spd;
                const wasAir = e.y < GROUND;
                e.x += e.vx * dt * slow; e.x = clamp(e.x, 14, WORLD_W - 14);
                e.wp += Math.abs(e.vx) * dt * slow * 0.12;
                if (!F.fly) { this.fall(e, dt); if (wasAir && e.y >= GROUND) e.sq = 0.22; }
                // 🩸 体に当たる（回避中は すりぬける）
                if (!F.fly || F.boss) {
                    const hx = Math.abs(p.x - e.x) < e.r + 10, hy = p.y > e.y - e.r * 1.9 && p.y - 34 < e.y;
                    if (hx && hy && !e.tame && p.dodgeT <= 0 && p.lungeT <= 0 && p.inv <= 0) { if (this.hurtPlayer(F.boss ? 2 : 1)) p.vx = 0; }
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
                    e.st = 'walk'; e.cd = rnd(1.2, 2); e.vx = 0; g.shake = 12; sfx('boom'); e.sq = 0.3;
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
                    if (Math.abs(o.x - p.x) < o.r + 10 && o.y > p.y - 38 - o.r && o.y < p.y + o.r) {
                        const r = this.incoming(null, 1);
                        if (r === 'parry') { o.foe = false; o.vx = -o.vx * 1.6; o.vy = -o.vy * 1.2; o.life = 2; o.dmg = 30 * this.might(); }
                        else if (r !== 'dodge') o.dead = true;
                    }
                } else for (const e of g.foes) if (!e.dead && Math.abs(e.x - o.x) < e.r + o.r && Math.abs(e.y - e.r - o.y) < e.r * 1.4 + o.r) { if (g.tut) g.tut.reflect++; this.hurtFoe(e, o.dmg, 'はね返し', '#8fd8ff'); if (!e.dead) { e.stun = Math.max(e.stun, 0.8); e.st = 'stun'; } o.dead = true; break; }
            }
            g.orbs = g.orbs.filter(o => !o.dead);
            for (const w of g.waves) {
                w.x += w.dir * 420 * dt; w.life -= dt;
                if (!w.hit && Math.abs(w.x - p.x) < 22 && p.y > GROUND - 30) { const r = this.incoming(null, 1); if (r) w.hit = true; }
            }
            g.waves = g.waves.filter(w => w.life > 0);
        },
        // ---------------- 自動の武器（進化すると 形と強さが変わる） ----------------
        updateWeapons(dt) {
            const g = this.g, p = g.p, haste = Math.pow(0.92, this.pl('haste')), M = this.might(), cy = p.y - 24;
            const ready = (id, cd) => { g.wcd[id] = (g.wcd[id] || 0) - dt; if (g.wcd[id] > 0) return false; g.wcd[id] = cd * haste; return true; };
            const hitOnce = (e, id, cd, dmg) => { if ((e.hit[id] || 0) > 0) return; e.hit[id] = cd; this.hurtFoe(e, dmg); };
            const alive = g.foes.filter(e => !e.dead && !e.hide);
            // 🔥 めぐる灯（☀ 大いなる灯）
            let lv = this.wl('orbit');
            if (lv) {
                const E = this.ev('orbit'), n = E ? 6 : [1, 2, 2, 3, 4][lv - 1], R = E ? 112 : 70 + lv * 6, hr = E ? 18 : 12; g.orbA = (g.orbA || 0) + dt * (E ? 4.4 : 3.2);
                g.orbPts = []; g.orbBig = E;
                for (let i = 0; i < n; i++) { const a = g.orbA + i * Math.PI * 2 / n, x = p.x + Math.cos(a) * R, y = cy + Math.sin(a) * R * 0.7; g.orbPts.push([x, y]); for (const e of alive) if (Math.abs(e.x - x) < e.r + hr && Math.abs(e.y - e.r - y) < e.r + hr) hitOnce(e, 'orbit', 0.45, (7 + lv * 3) * M * (E ? 1.8 : 1)); }
            } else g.orbPts = null;
            // 🗡 影の針（🌧 影の雨）
            lv = this.wl('needle');
            if (lv && alive.length && ready('needle', this.ev('needle') ? 0.55 : 1.3 - lv * 0.1)) {
                const near = alive.slice().sort((a, b) => Math.abs(a.x - p.x) + Math.abs(a.y - p.y) - Math.abs(b.x - p.x) - Math.abs(b.y - p.y))[0];
                if (Math.abs(near.x - p.x) < 600) {
                    const E = this.ev('needle'), n = E ? 5 : [1, 1, 2, 2, 3][lv - 1], base = Math.atan2(near.y - near.r - cy, near.x - p.x);
                    for (let i = 0; i < n; i++) { const a = base + (i - (n - 1) / 2) * 0.12; g.shots.push({ k: 'needle', x: p.x, y: cy, vx: Math.cos(a) * 620, vy: Math.sin(a) * 620, life: 1.2, dmg: (10 + lv * 4) * M * (E ? 1.3 : 1), pierce: E ? 99 : lv >= 5 ? 2 : lv >= 3 ? 1 : 0, hits: new Set(), evo: E }); }
                    sfx('needle');
                }
            }
            // 🌊 地走り（⛰ 大地割り）
            lv = this.wl('quake');
            if (lv && ready('quake', 3.2 - lv * 0.2)) { const E = this.ev('quake'); [-1, 1].forEach(dir => g.shots.push({ k: 'quake', x: p.x, y: GROUND, vx: dir * 520, vy: 0, life: (E ? 900 : 300 + lv * 40) / 520, dmg: (18 + lv * 6) * M * (E ? 1.6 : 1), pierce: 99, hits: new Set(), evo: E })); sfx('quake'); if (E) g.shake = Math.max(g.shake, 4); }
            // ⭕ 光の輪（💫 聖なる輪）
            lv = this.wl('aura');
            if (lv) { const E = this.ev('aura'), R = 55 + lv * 10 + (E ? 45 : 0); g.auraR = R; g.auraEvo = E; for (const e of alive) if (Math.hypot(e.x - p.x, e.y - e.r - cy) < R + e.r) { hitOnce(e, 'aura', 0.5, (3 + lv * 1.5) * M * (E ? 1.6 : 1)); if (E) e.slowT = 0.3; } } else g.auraR = 0;
            // 🌀 はね返る刃（🌪 嵐の刃: まわりを回りつづける）
            lv = this.wl('blade');
            if (lv && this.ev('blade')) {
                g.bladeA = (g.bladeA || 0) + dt * 5; g.bladePts = [];
                for (let i = 0; i < 4; i++) { const a = g.bladeA + i * Math.PI / 2, x = p.x + Math.cos(a) * 95, y = cy + Math.sin(a) * 60; g.bladePts.push([x, y, a]); for (const e of alive) if (Math.abs(e.x - x) < e.r + 16 && Math.abs(e.y - e.r - y) < e.r + 16) hitOnce(e, 'blade' + i, 0.3, (14 + lv * 5) * M * 1.4); }
            } else {
                g.bladePts = null;
                if (lv && ready('blade', 2.2 - lv * 0.15)) { const n = [1, 1, 2, 2, 3][lv - 1]; for (let i = 0; i < n; i++) g.shots.push({ k: 'blade', x: p.x, y: cy - i * 18, vx: p.face * (560 + i * 40), vy: 0, back: false, life: 2.5, dmg: (14 + lv * 5) * M, pierce: 99, hitCD: new Map(), spin: 0 }); sfx('blade'); }
            }
            // 🌠 星の雨（☄ 流星群）
            lv = this.wl('star');
            if (lv && alive.length && ready('star', this.ev('star') ? 1.6 : 2.8 - lv * 0.2)) {
                const E = this.ev('star'), cam = this.camX(), on = alive.filter(e => e.x > cam && e.x < cam + this.view.w);
                for (let i = 0; i < (E ? 8 : [1, 2, 2, 3, 4][lv - 1]) && on.length; i++) { const e = on[Math.floor(Math.random() * on.length)]; g.shots.push({ k: 'star', x: e.x + rnd(-20, 20) + (E ? rnd(-40, 40) : 0), y: GROUND - 520 - rnd(0, E ? 200 : 0), tx: e.x, ty: e.y - e.r, vx: 0, vy: 1400, life: 1.4, dmg: (26 + lv * 8) * M * (E ? 1.3 : 1), pierce: 0, hits: new Set(), evo: E }); }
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
                    if (s.y >= s.ty) { const R = s.evo ? 70 : 45; s.life = 0; this.puff(s.x, s.y, 8, '#fff2a6'); g.fx.push({ k: 'boom', x: s.x, y: s.y, life: 0.25, max: 0.25, r: R }); for (const e of alive) if (Math.hypot(e.x - s.x, e.y - e.r - s.y) < R + e.r) this.hurtFoe(e, s.dmg); sfx('star'); continue; }
                } else {
                    for (const e of alive) {
                        if (s.hits.has(e)) continue;
                        const hy = s.k === 'quake' ? !FOES[e.t].fly && Math.abs(e.y - GROUND) < 30 : Math.abs(e.y - e.r - s.y) < e.r + 8;
                        if (hy && Math.abs(e.x - s.x) < e.r + 8) { s.hits.add(e); this.hurtFoe(e, s.dmg); if (s.k === 'quake' && s.evo && !e.dead && !FOES[e.t].boss) { e.stun = Math.max(e.stun, 0.6); e.st = 'stun'; } if (s.pierce-- <= 0) { s.life = 0; break; } }
                    }
                }
                s.x += s.vx * dt; s.y += s.vy * dt;
            }
            g.shots = g.shots.filter(s => s.life > 0);
        },
        // ✨ たましい・🎁 宝箱
        updateGems(dt) {
            const g = this.g, p = g.p, R = 70 * (1 + 0.3 * this.pl('magnet')) * (1 + 0.1 * (this.data().perm.pick || 0));
            for (const m of g.gems) {
                const dx = p.x - m.x, dy = p.y - 20 - m.y, d = Math.hypot(dx, dy) || 1;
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
            for (const b of g.boxes) {
                b.vy = (b.vy || 0) + GRAV * 0.8 * dt; b.y = Math.min(GROUND, b.y + b.vy * dt); if (b.y >= GROUND) b.vy = 0;
                if (Math.abs(b.x - p.x) < 26 && Math.abs(b.y - p.y) < 40 && !g.choose && !g.paused) { b.got = true; this.openChest(); break; }
            }
            g.boxes = g.boxes.filter(b => !b.got);
        },
        // 🎁 宝箱: 進化できる武器があれば進化。なければ 1〜3つ強くなる
        openChest() {
            const g = this.g, out = []; g.chestN++;
            const evo = Object.keys(EVOS).find(id => this.wl(id) >= MAXLV && this.pl(EVOS[id].need) > 0 && !g.evo[id]);
            if (evo) { g.evo[evo] = 1; g.evos++; out.push(`<p class="dp-evo">${EVOS[evo].icon} <b>${WEAPONS[evo].name} が「${EVOS[evo].name}」に進化した！</b><br><small>${EVOS[evo].desc}</small></p>`); g.flash = 0.8; }
            else {
                const n = Math.random() < 0.15 ? 3 : Math.random() < 0.4 ? 2 : 1;
                for (let i = 0; i < n; i++) {
                    const c = this.choices().find(x => x.type === 'w' || x.type === 'p'); if (!c) break;
                    if (c.type === 'w') g.weapons[c.id] = c.lv; else { g.passives[c.id] = c.lv; if (c.id === 'vigor') { g.p.maxHp++; g.p.hp = Math.min(g.p.maxHp, g.p.hp + 1); } }
                    const D = c.type === 'w' ? WEAPONS[c.id] : PASSIVES[c.id]; out.push(`<p>${D.icon} ${D.name} ${c.lv === 1 ? '（あたらしい）' : 'Lv' + c.lv}</p>`);
                }
                if (!out.length) { g.bonusEmber = (g.bonusEmber || 0) + 15; out.push('<p>✨ 灯のかけら +15</p>'); }
            }
            const hint = Object.keys(EVOS).filter(id => this.wl(id) >= MAXLV && !g.evo[id] && !this.pl(EVOS[id].need)).map(id => `${WEAPONS[id].icon}→${EVOS[id].icon} には ${PASSIVES[EVOS[id].need].icon}${PASSIVES[EVOS[id].need].name}`);
            g.paused = true; this.keys = {}; sfx(evo ? 'clear' : 'level', { gap: 0 });
            this.dialog('🎁 宝箱', `<div class="dp-chest">${out.join('')}${hint.length ? `<p class="dp-hint">🧬 進化のかぎ: ${hint.join('・')}</p>` : ''}</div>`, [['▶ つづける', () => this.resume(), 'bg-big']]);
        },
        // ---------------- Lv アップ: 3つから1つ ----------------
        choices() {
            const g = this.g, out = [];
            const wN = Object.keys(g.weapons).length, pN = Object.keys(g.passives).length;
            for (const id of Object.keys(WEAPONS)) { const lv = this.wl(id); if (!this.unlocked(id) && !lv) continue; if (lv ? lv < MAXLV : wN < W_SLOTS) out.push({ type: 'w', id, lv: lv + 1 }); }
            for (const id of Object.keys(PASSIVES)) { const lv = this.pl(id); if (!this.unlocked(id)) continue; if (lv ? lv < MAXLV : pN < P_SLOTS) out.push({ type: 'p', id, lv: lv + 1 }); }
            for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
            const pick = out.slice(0, 3);
            if (!pick.length) pick.push({ type: 'heal' }, { type: 'ember' });
            return pick;
        },
        levelUp() {
            const g = this.g; if (g.pending > 0) g.pending--; this.keys = {};
            this.showChoices(this.choices());
            sfx('level', { gap: 0 });
        },
        showChoices(list) {
            const g = this.g; g.choose = list;
            const box = document.createElement('div'); box.className = 'dp-choices';
            list.forEach((c, i) => {
                const b = document.createElement('button'); b.className = 'dp-card can'; b.dataset.i = i;
                const D = c.type === 'w' ? WEAPONS[c.id] : c.type === 'p' ? PASSIVES[c.id] : null;
                const icon = D ? D.icon : c.type === 'heal' ? '🕯' : '✨';
                const name = D ? `${D.name} ${c.lv === 1 ? '（あたらしい）' : 'Lv' + c.lv}` : c.type === 'heal' ? '灯をともす' : '灯のかけら';
                // 🧬 進化のかぎになる力・Lv5 になる武器には、しるし
                const keyOf = c.type === 'p' ? Object.keys(EVOS).find(w => EVOS[w].need === c.id && this.wl(w) && !g.evo[w]) : null;
                const evoW = c.type === 'w' && c.lv === MAXLV && EVOS[c.id];
                const desc = (c.type === 'w' ? D.desc(c.lv) : c.type === 'p' ? D.desc : c.type === 'heal' ? '灯（体力）を2つ回復' : '持ち帰る灯のかけら +10') + (keyOf ? `（🧬 ${WEAPONS[keyOf].name} の進化のかぎ）` : evoW ? `（🧬 ${PASSIVES[evoW.need].name} があれば 宝箱で進化）` : '');
                b.innerHTML = `<span class="dp-ic">${icon}</span><b></b><small></small><em>${c.type === 'w' ? '武器' : c.type === 'p' ? '力' : ''}</em>`;
                b.querySelector('b').textContent = name; b.querySelector('small').textContent = desc;
                if (keyOf || evoW) b.classList.add('key');
                b.onclick = () => this.pick(i);
                box.appendChild(b);
            });
            const btns = g.rerolls > 0 && list.some(c => c.type === 'w' || c.type === 'p') ? [[`🎲 ふりなおす（あと${g.rerolls}回）`, () => { g.rerolls--; sfx('pickc', { gap: 0 }); this.showChoices(this.choices()); }]] : [];
            this.dialog(`✨ Lv ${g.lv - g.pending}　ひとつ選ぶ`, box, btns);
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
        embersOf(g) { return Math.floor((Math.floor(g.xpAll / 4) + Math.floor(g.kills / 10) + g.bossKills * 20 + (g.clear ? 100 : 0) + (g.bonusEmber || 0) + g.eliteKills * 3) * (1 + 0.3 * (g.depth || 0))); },
        finish(clear, quit) {
            const g = this.g; if (!g || g.over) return;
            if (g.tut) { g.over = true; return; } // 練習は記録しない
            g.over = true; g.clear = !!clear;
            const d = this.data(), ember = this.embersOf(g), sec = Math.floor(g.t);
            d.runs++; d.ember += ember; d.kills += g.kills; d.bosses += g.bossKills; d.evos = (d.evos || 0) + g.evos; if (clear) d.clears++;
            let newDepth = false; if (clear && g.depth >= (d.maxDepth || 0) && (d.maxDepth || 0) < MAX_DEPTH) { d.maxDepth = (d.maxDepth || 0) + 1; newDepth = true; }
            const best = sec > d.best; if (best) d.best = sec;
            this.saveData();
            if (window.Meta) Meta.emit('deep', 'result', { sec, kills: g.kills, lv: g.lv, clear: !!clear, boss: g.bossKills, parries: g.parries, backs: g.backs, mikiri: g.mikiris, evo: g.evos, chests: g.chestN, elites: g.eliteKills, depth: g.depth, char: g.char });
            if (quit && !this.isOpen()) return;
            sfx(clear ? 'clear' : 'die', { gap: 0 });
            const html = `<div class="dp-res">
                <p class="dp-res-big">${clear ? '🌅 夜明けにたどりついた！' : quit ? '🚪 帰ってきた' : '🕯 灯が消えた…'}</p>
                <p>${CHARS[g.char].icon} ${CHARS[g.char].name}${g.depth ? `　🕳 深さ ${g.depth}` : ''}　🗺 ${AREAS[areaAt(g.t)].name}</p>
                <p>⏱ ${mmss(sec)}${best ? '（いちばん長い！）' : ''}　✨ Lv ${g.lv}　🗡 ${g.kills}ひき</p>
                <p>🛡 パリィ ${g.parries}　🌑 ふいうち ${g.backs}　💨 見切り ${g.mikiris}${g.bossKills ? `　👑 ぬしをたおした ${g.bossKills}` : ''}</p>
                ${g.chestN || g.evos ? `<p>🎁 宝箱 ${g.chestN}${g.evos ? `　🧬 進化 ${g.evos}` : ''}</p>` : ''}
                ${newDepth ? `<p class="dp-ember">🕳 深さ ${d.maxDepth} がひらいた！</p>` : ''}
                <p class="dp-ember">🕯 灯のかけら +${ember}（今 ${d.ember.toLocaleString()}）</p></div>`;
            this.dialog(clear ? '🌅 夜明け' : '🕯 おわり', html, [['▶ もう一度', () => this.start(), 'bg-big'], ['🔓 ひらく', () => { this.toMenu(); this.openUnlock(); }], ['もどる', () => this.toMenu()]]);
        },

        // ---------------- 📘 練習（チュートリアル・2026-12-05） ----------------
        //   1つずつ「やること」を出して、できたら次へ。練習のむしは たおれない（`e.tut`）・体にふれても いたくない（`e.tame`）・動かない（`e.dummy`）。灯は1より へらない
        keyLabel() {
            return this.touch ? { move: '◀ ▶', jump: '⤒', down: '▼', attack: '🗡 か 画面タップ', parry: '🛡', dodge: '💨', heal: '🫙' }
                : { move: '← → / A D', jump: '↑ / W', down: '↓ / S', attack: 'スペース / クリック / Z', parry: '右クリック / X', dodge: 'Shift / C', heal: 'V / Q' };
        },
        tutSteps() {
            const W = this, near = g => PLATS.slice().sort((a, b) => Math.abs(a[0] + a[2] / 2 - g.p.x) - Math.abs(b[0] + b[2] / 2 - g.p.x))[0];
            const have = (g, t) => g.foes.find(e => e.t === t && !e.dead);
            const ensure = (g, t, o) => have(g, t) || W.tutFoe(t, 200, o);
            return [
                { title: '動く', keys: ['left', 'right'], text: L => `<span class="dp-key">${L.move}</span> で 左右に動く`, done: g => g.tut.moved >= 300 },
                { title: 'とぶ', keys: ['jump'], text: L => `<span class="dp-key">${L.jump}</span> で とぶ。▼ の足場に のろう`, target: g => { const P = near(g); return [P[0] + P[2] / 2, P[1] - 10]; }, done: g => g.p.onGround && g.p.y < GROUND - 40 },
                { title: '二段ジャンプ', keys: ['jump'], text: L => `空中で もう一度 <span class="dp-key">${L.jump}</span>`, done: g => (g.tut.dj || 0) >= 1 },
                { title: 'おりる', keys: ['down'], text: L => `足場の上で <span class="dp-key">${L.down}</span> を おしたまま`, done: g => g.tut.dropped },
                { title: 'さす', keys: ['attack'], text: L => `<span class="dp-key">${L.attack}</span> で さす。3回 当てよう`, setup: g => { g.foes = []; W.tutFoe('crawl', 150, { dummy: true }); }, done: g => g.tut.hits >= 3 },
                { title: 'ふいうち', keys: ['jump', 'dodge', 'attack'], text: L => `後ろから さすと ×3。とびこえるか <span class="dp-key">${L.dodge}</span> で 後ろへ`, setup: g => { g.foes = []; W.tutFoe('crawl', 220); }, target: g => { const e = have(g, 'crawl'); return e && [e.x - e.face * 45, e.y - 50]; }, done: g => g.backs > g.tut.base.backs },
                { title: 'パリィ', keys: ['parry'], text: L => `<b class="dp-red">赤い所</b> = 攻撃が とどく所。いちばん赤くなったら <span class="dp-key">${L.parry}</span>`, setup: g => { g.foes = []; W.tutFoe('lance', 220); }, done: g => g.parries > g.tut.base.parries },
                { title: 'すきをつく', keys: ['attack', 'parry'], text: L => `パリィで ふらふらの敵を さすと ×2`, setup: g => ensure(g, 'lance'), done: g => g.tut.stunHits >= 1 },
                { title: '回避と見切り', keys: ['dodge'], text: L => `赤い所で <span class="dp-key">${L.dodge}</span>。ぎりぎりなら 見切り（次 ×2）`, setup: g => ensure(g, 'lance'), done: g => g.mikiris > g.tut.base.mikiris },
                { title: '弾', keys: ['attack', 'parry'], text: L => `赤い線 = ねらい。弾は さすと消え、パリィで はね返る`, setup: g => { g.foes = []; g.orbs = []; W.tutFoe('wing', 260); }, done: g => g.tut.reflect + g.tut.cut >= 1 },
                { title: '溜め突き', keys: ['attack'], text: L => `<span class="dp-key">${L.attack}</span> を長おし → 光ったら はなす（×2.5・こうらも通る）`, setup: g => { g.foes = []; g.orbs = []; W.tutFoe('shell', 200, { dummy: true }); }, done: g => g.tut.lunges >= 1 },
                { title: 'いやす', keys: ['heal'], text: L => `止まって <span class="dp-key">${L.heal}</span> を長おし。灯の油（黄色いぼう）で 灯 +1`, setup: g => { g.foes = []; g.p.hp = Math.min(2, g.p.maxHp); g.p.oil = 70; }, done: g => g.tut.healed >= 1 },
                { title: 'たましいと Lv', keys: [], text: () => '青い光を集めて Lv アップ → 1つ選ぶ。武器は 自動でたたかう', setup: g => { g.gems = []; for (let i = 0; i < 6; i++) g.gems.push({ x: clamp(g.p.x + (i - 2.5) * 50, 30, WORLD_W - 30), y: GROUND - 20, v: 1 }); }, done: g => g.lv >= 2 && !g.choose && !g.pending },
                { title: '宝箱と進化', keys: [], text: () => '🎁 を ひろう。Lv5 の武器 ＋ 合う力 → 進化', setup: g => { g.boxes = [{ x: W.tutX(140), y: GROUND - 60 }]; }, target: g => g.boxes[0] && [g.boxes[0].x, g.boxes[0].y - 30], done: g => g.chestN >= 1 && !g.paused }
            ];
        },
        tutX(dx) { const p = this.g.p, side = p.x < WORLD_W / 2 ? 1 : -1; return clamp(p.x + side * dx, 40, WORLD_W - 40); },
        tutFoe(t, dx, o) { const e = this.addFoe(t, this.tutX(dx)); e.tut = true; e.tame = true; e.face = this.g.p.x >= e.x ? 1 : -1; e.cd = 1; Object.assign(e, o || {}); return e; },
        startTutorial() {
            this.start();
            const g = this.g; g.tut = { i: -1, ok: 0, moved: 0, hits: 0, stunHits: 0, lunges: 0, reflect: 0, cut: 0, healed: 0, dropped: false, base: {} };
            g.weapons = {}; g.spawnT = 1e9;
            this.tutNext();
        },
        tutNext() {
            const g = this.g, T = this.tutSteps(); if (!g || !g.tut) return;
            g.tut.i++; g.tut.ok = 0; g.tut.base = { backs: g.backs, parries: g.parries, mikiris: g.mikiris };
            if (g.tut.i >= T.length) { this.tutEnd(); return; }
            const S = T[g.tut.i]; if (S.setup) S.setup(g);
            this.renderTut();
        },
        tutUpdate(dt) {
            const g = this.g, p = g.p, T = this.tutSteps(), S = T[g.tut.i]; if (!S) return;
            g.tut.moved += Math.abs(p.vx) * dt;
            if (S.title === 'おりる' && g.tut.wasPlat && this.keys.down) g.tut.dropping = true; // 前のときに足場の上にいて ↓
            g.tut.wasPlat = p.onGround && p.y < GROUND - 40;
            if (g.tut.dropping && p.onGround && p.y >= GROUND) g.tut.dropped = true;
            if (g.tut.ok > 0) { g.tut.ok -= dt; if (g.tut.ok <= 0) this.tutNext(); return; }
            if (S.done(g)) { g.tut.ok = 1.3; sfx('level', { gap: 0 }); g.texts.push({ x: p.x, y: p.y - 80, text: '✅ できた！', col: '#b5ffcf', life: 1.2, size: 22, pop: 0.2 }); this.renderTut(true); }
        },
        renderTut(ok) {
            const g = this.g, box = this.el.tut; if (!g || !g.tut) { box.hidden = true; return; }
            const T = this.tutSteps(), S = T[g.tut.i]; if (!S) { box.hidden = true; return; }
            box.hidden = false; box.classList.toggle('ok', !!ok);
            box.querySelector('.dp-tut-step').textContent = `📘 練習 ${g.tut.i + 1} / ${T.length}`;
            box.querySelector('.dp-tut-title').textContent = (ok ? '✅ ' : '') + S.title;
            box.querySelector('.dp-tut-text').innerHTML = S.text(this.keyLabel());
            this.el.pad.querySelectorAll('button').forEach(b => b.classList.toggle('hint', S.keys.includes(b.dataset.k)));
        },
        tutEnd() {
            const g = this.g, d = this.data(); g.over = true; this.el.tut.hidden = true;
            this.el.pad.querySelectorAll('button').forEach(b => b.classList.remove('hint'));
            const first = !d.tut; d.tut = 1; if (first) d.ember += 30; this.saveData();
            sfx('clear', { gap: 0 });
            this.dialog('📘 練習おわり！', `<div class="dp-res">
                <p class="dp-res-big">たたかい方は ばっちり</p>
                <p>後ろから ふいうち・赤くなったら パリィ・かたい敵には 溜め突き</p>
                <p>5分で 番人、10分で 底の主。たおすと 夜明け</p>
                ${first ? '<p class="dp-ember">🕯 灯のかけら +30</p>' : ''}</div>`, [['▶ 出発する', () => this.start(), 'bg-big'], ['もどる', () => this.toMenu()]]);
        },
        // ---------------- 🟥 攻撃のとどく所（赤く光る） ----------------
        //   返すもの: { k: 'rect', x1, x2, y1, y2, a } / { k: 'ray', x, y, ang, len, a } / { k: 'land', x, w, a }。a は 0〜1（1 = もうすぐ当たる・当たっている）
        dangerZones(e) {
            const g = this.g, p = g.p, F = FOES[e.t], out = [], f = e.face, side = (x, len) => f > 0 ? [x, x + len] : [x - len, x];
            if (e.dead || e.hide || e.stun > 0) return out;
            if (F.atk && !F.boss) {
                const A = F.atk, [x1, x2] = side(e.x, e.r + A.reach + (e.st === 'wind' ? 20 : 0));
                if (e.st === 'wind') out.push({ k: 'rect', x1, x2, y1: e.y - 64, y2: e.y, a: 0.25 + 0.65 * clamp(1 - e.stT / A.wind, 0, 1) });
                else if (e.st === 'act' && !e.hitDone) out.push({ k: 'rect', x1, x2, y1: e.y - 64, y2: e.y, a: 1 });
            } else if (F.shoot && e.st === 'wind') {
                out.push({ k: 'ray', x: e.x, y: e.y, ang: Math.atan2(p.y - 24 - e.y, p.x - e.x), len: 560, a: 0.3 + 0.6 * clamp(1 - e.stT / F.shoot.wind, 0, 1) });
            } else if (F.boss === 1) {
                const k = st => clamp(1 - e.stT / st, 0, 1);
                if (e.st === 'swind' || (e.st === 'sweep' && !e.hitDone)) { const [x1, x2] = side(e.x, e.r + 110); out.push({ k: 'rect', x1, x2, y1: e.y - 95, y2: e.y, a: e.st === 'sweep' ? 1 : 0.25 + 0.65 * k(0.7) }); }
                else if (e.st === 'cwind' || e.st === 'charge') { const len = e.st === 'cwind' ? 560 * 1.1 : 560 * Math.max(0, e.stT); const [x1, x2] = side(e.x, e.r + len); out.push({ k: 'rect', x1: clamp(x1, 0, WORLD_W), x2: clamp(x2, 0, WORLD_W), y1: e.y - e.r * 2, y2: e.y, a: e.st === 'charge' ? 1 : 0.25 + 0.65 * k(0.8) }); }
                else if (e.st === 'jwind' || e.st === 'jump') {
                    let lx;
                    if (e.st === 'jwind') lx = e.x + clamp((p.x - e.x) * 1.1, -520, 520) * (2 * 900 / GRAV);
                    else { const tl = (-e.vy + Math.sqrt(Math.max(0, e.vy * e.vy + 2 * GRAV * (GROUND - e.y)))) / GRAV; lx = e.x + e.vx * tl; }
                    lx = clamp(lx, 14, WORLD_W - 14);
                    out.push({ k: 'land', x: lx, w: e.r + 30, a: e.st === 'jump' ? 1 : 0.3 + 0.6 * k(0.5) });
                    out.push({ k: 'rect', x1: lx - e.r - 420 * 1.2, x2: lx + e.r + 420 * 1.2, y1: GROUND - 30, y2: GROUND, a: (e.st === 'jump' ? 0.6 : 0.3) });
                }
            } else if (F.boss === 2) {
                if (e.st === 'fwind') { const base = Math.atan2(p.y - 24 - e.y, p.x - e.x); for (let i = -2; i <= 2; i++) out.push({ k: 'ray', x: e.x, y: e.y, ang: base + i * 0.22, len: 700, a: 0.3 + 0.6 * clamp(1 - e.stT / 0.6, 0, 1) }); }
                else if (e.st === 'bwind' || (e.st === 'slash' && !e.hitDone)) { const [x1, x2] = side(e.x, e.r + 100); out.push({ k: 'rect', x1, x2, y1: e.y - 90, y2: Math.min(GROUND, e.y + 150), a: e.st === 'slash' ? 1 : 0.3 + 0.6 * clamp(1 - e.stT / 0.5, 0, 1) }); }
                else if (e.st === 'blink' && e.stT < 0.3) { const bx = clamp(p.x - p.face * 110, 40, WORLD_W - 40); out.push({ k: 'land', x: bx, w: 34, a: 0.5 }); }
            }
            return out;
        },
        drawDanger(c, z, t) {
            const pul = 0.85 + Math.sin(t * (z.a >= 1 ? 40 : 14)) * 0.15, a = z.a * pul;
            if (z.k === 'rect') {
                const gr = c.createLinearGradient(0, z.y1, 0, z.y2); gr.addColorStop(0, `rgba(255,40,40,${0.05 + a * 0.12})`); gr.addColorStop(1, `rgba(255,40,40,${0.12 + a * 0.33})`);
                c.fillStyle = gr; c.fillRect(z.x1, z.y1, z.x2 - z.x1, z.y2 - z.y1);
                c.strokeStyle = `rgba(255,90,70,${0.35 + a * 0.6})`; c.lineWidth = z.a >= 1 ? 3 : 2; c.strokeRect(z.x1, z.y1, z.x2 - z.x1, z.y2 - z.y1);
                c.fillStyle = `rgba(255,70,60,${0.4 + a * 0.5})`; c.fillRect(z.x1, z.y2 - 3, z.x2 - z.x1, 3);
            } else if (z.k === 'ray') {
                const ex = z.x + Math.cos(z.ang) * z.len, ey = z.y + Math.sin(z.ang) * z.len;
                c.lineCap = 'round'; c.strokeStyle = `rgba(255,40,40,${0.08 + a * 0.2})`; c.lineWidth = 18; c.beginPath(); c.moveTo(z.x, z.y); c.lineTo(ex, ey); c.stroke();
                c.strokeStyle = `rgba(255,110,90,${0.3 + a * 0.6})`; c.lineWidth = 1.5; c.setLineDash([10, 8]); c.beginPath(); c.moveTo(z.x, z.y); c.lineTo(ex, ey); c.stroke(); c.setLineDash([]); c.lineCap = 'butt';
            } else if (z.k === 'land') {
                c.fillStyle = `rgba(255,40,40,${0.12 + a * 0.3})`; c.beginPath(); c.ellipse(z.x, GROUND - 2, z.w, 10, 0, 0, 7); c.fill();
                c.strokeStyle = `rgba(255,90,70,${0.4 + a * 0.6})`; c.lineWidth = 2.5; c.stroke();
                c.beginPath(); c.moveTo(z.x - 9, GROUND - 52); c.lineTo(z.x + 9, GROUND - 52); c.lineTo(z.x, GROUND - 38); c.closePath(); c.fillStyle = `rgba(255,90,70,${0.5 + a * 0.5})`; c.fill();
            }
        },
        // ---------------- 絵 ----------------
        camX() { const v = this.view, p = this.g.p; return v.w >= WORLD_W ? (WORLD_W - v.w) / 2 : clamp(p.x - v.w / 2, 0, WORLD_W - v.w); },
        camY() { const v = this.view; return GROUND + v.pad - v.h; },
        puff(x, y, n, col) { const g = this.g; for (let i = 0; i < n; i++) g.fx.push({ k: 'dot', x, y, vx: rnd(-160, 160), vy: rnd(-220, 40), col, life: rnd(0.3, 0.7), max: 0.7 }); },
        // 場所ごとの景色（奥の岩・つらら・草・結晶・こわれた柱）を1回だけ作る
        makeBg(ai) {
            let seed = 7 + ai * 101; const R = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
            const far = [], mid = [], props = [], hang = [], tufts = [], fore = [], shafts = [];
            for (let x = -200; x < WORLD_W + 400; x += 60 + R() * 90) far.push([x, 60 + R() * 200, 30 + R() * 60, R()]);
            for (let x = -200; x < WORLD_W + 400; x += 120 + R() * 160) mid.push([x, 80 + R() * 160, 26 + R() * 40, R()]);
            for (let x = 40; x < WORLD_W; x += 90 + R() * 160) props.push([x, 0.6 + R() * 0.8, R()]);
            for (let x = 20; x < WORLD_W; x += 70 + R() * 120) hang.push([x, 40 + R() * 110, R()]);
            for (let x = 0; x < WORLD_W; x += 14 + R() * 26) tufts.push([x, R()]);
            for (let x = -100; x < WORLD_W + 600; x += 260 + R() * 300) fore.push([x, 30 + R() * 50, R()]);
            for (let i = 0; i < 6; i++) shafts.push([R() * WORLD_W, 40 + R() * 60, R()]);
            return { far, mid, props, hang, tufts, fore, shafts };
        },
        draw() {
            const g = this.g, c = this.ctx, v = this.view; if (!g || !v) return;
            const W = this.el.canvas.width, H = this.el.canvas.height, cam = this.camX(), camY = this.camY();
            const ai = areaAt(g.t), bk = clamp((g.t - AREAS[ai].at) / 8, 0, 1), from = ai > 0 && bk < 1 ? ai - 1 : -1;
            c.setTransform(1, 0, 0, 1, 0, 0);
            const sx = g.shake ? rnd(-g.shake, g.shake) : 0, sy = g.shake ? rnd(-g.shake, g.shake) : 0;
            // 景色（場所が変わるときは、うすくかさねて変える）
            if (from >= 0) { this.drawScene(c, from, 1, cam, camY, v, W, H, sx, sy); this.drawScene(c, ai, bk, cam, camY, v, W, H, sx, sy); }
            else this.drawScene(c, ai, 1, cam, camY, v, W, H, sx, sy);
            c.setTransform(v.s, 0, 0, v.s, (-cam + sx) * v.s, (-camY + sy) * v.s);
            const A = AREAS[ai];
            // ✨ たましい（ゆらゆら光る）
            for (const m of g.gems) { const col = m.heal ? '#ffcf6b' : m.big ? '#e0a8ff' : '#8fe3ff', r = m.heal ? 6 : m.big ? 6 : 4, bob = m.pull ? 0 : Math.sin(g.t * 4 + m.x) * 2; c.fillStyle = col; c.shadowColor = col; c.shadowBlur = 8; c.beginPath(); c.moveTo(m.x, m.y - r + bob); c.lineTo(m.x + r * 0.7, m.y + bob); c.lineTo(m.x, m.y + r + bob); c.lineTo(m.x - r * 0.7, m.y + bob); c.fill(); }
            c.shadowBlur = 0;
            // 🎁 宝箱（光ってゆれる）
            for (const b of g.boxes) this.drawChest(c, b.x, b.y, g.t);
            // 地面の波
            // 🟥 攻撃のとどく所
            for (const e of g.foes) if (e.x > cam - 700 && e.x < cam + v.w + 700) for (const z of this.dangerZones(e)) this.drawDanger(c, z, g.t);
            for (const w of g.waves) { const x2 = w.x + w.dir * 110; c.fillStyle = `rgba(255,40,40,${0.25 * Math.min(1, w.life)})`; c.fillRect(Math.min(w.x, x2), GROUND - 30, 110, 30); }
            for (const o of g.orbs) if (o.foe) { c.strokeStyle = 'rgba(255,70,60,0.35)'; c.lineWidth = o.r * 1.6; c.lineCap = 'round'; c.beginPath(); c.moveTo(o.x, o.y); c.lineTo(o.x + o.vx * 0.3, o.y + o.vy * 0.3); c.stroke(); c.lineCap = 'butt'; }
            if (g.tut && !g.over) { const S = this.tutSteps()[g.tut.i], tg = S && S.target && S.target(g); if (tg) { const by = Math.sin(g.t * 6) * 6; c.fillStyle = '#b5ffcf'; c.shadowColor = '#b5ffcf'; c.shadowBlur = 12; c.beginPath(); c.moveTo(tg[0] - 12, tg[1] - 30 + by); c.lineTo(tg[0] + 12, tg[1] - 30 + by); c.lineTo(tg[0], tg[1] - 12 + by); c.closePath(); c.fill(); c.shadowBlur = 0; } }
            for (const w of g.waves) { c.fillStyle = `rgba(255,140,110,${Math.min(1, w.life)})`; c.beginPath(); c.moveTo(w.x - 16, GROUND); c.lineTo(w.x, GROUND - 26); c.lineTo(w.x + 16, GROUND); c.fill(); }
            // たおれたむし
            for (const e of g.dead) { c.save(); c.globalAlpha = clamp(e.life / e.max, 0, 1); c.translate(e.x, e.y - e.r); c.rotate(e.rot); c.translate(-e.x, -(e.y - e.r)); this.drawFoe(c, { t: e.t, x: e.x, y: e.y, r: e.r, face: e.face, anim: 0, wp: 0, st: 'dead', hp: 1, max: 1, flash: 0, stun: 0, sq: 0, elite: e.elite }); c.restore(); }
            // むし
            for (const e of g.foes) if (!e.hide && e.x > cam - 140 && e.x < cam + v.w + 140) this.drawFoe(c, e);
            // 光の輪
            if (g.auraR) { const p = g.p, col = g.auraEvo ? '255,240,190' : '255,230,150'; c.strokeStyle = `rgba(${col},${g.auraEvo ? 0.45 : 0.25})`; c.lineWidth = g.auraEvo ? 4 : 3; c.beginPath(); c.arc(p.x, p.y - 24, g.auraR, 0, 7); c.stroke(); c.fillStyle = `rgba(${col},${g.auraEvo ? 0.09 : 0.05})`; c.fill(); if (g.auraEvo) { c.save(); c.translate(p.x, p.y - 24); c.rotate(g.t); c.setLineDash([6, 10]); c.beginPath(); c.arc(0, 0, g.auraR - 8, 0, 7); c.stroke(); c.restore(); c.setLineDash([]); } }
            // 灯もり（光・残像・体）
            const p = g.p, CH = this.ch();
            for (const f of g.fx) if (f.k === 'ghost') { c.globalAlpha = (f.life / f.max) * 0.45; this.drawGhost(c, f.x, f.y, f.face, f.col || '#5f86c9'); }
            c.globalAlpha = 1;
            const gl = c.createRadialGradient(p.x, p.y - 30, 4, p.x, p.y - 30, 100); gl.addColorStop(0, rgba(CH.lamp, 0.2 + (p.healT > 0 ? 0.2 : 0))); gl.addColorStop(1, rgba(CH.lamp, 0));
            c.fillStyle = gl; c.fillRect(p.x - 100, p.y - 130, 200, 200);
            if (!(p.inv > 0 && p.dodgeT <= 0 && p.lungeT <= 0 && Math.floor(p.inv * 14) % 2 && !p.parryOK)) this.drawKnight(c, p, CH, 1);
            if (g.orbPts) for (const [x, y] of g.orbPts) { const R = g.orbBig ? 11 : 7; c.fillStyle = g.orbBig ? '#ffd27a' : '#ffb347'; c.shadowColor = '#ffb347'; c.shadowBlur = g.orbBig ? 22 : 14; c.beginPath(); c.arc(x, y, R, 0, 7); c.fill(); c.fillStyle = '#fff3c9'; c.beginPath(); c.arc(x, y, R * 0.42, 0, 7); c.fill(); }
            c.shadowBlur = 0;
            if (g.bladePts) for (const [x, y, a] of g.bladePts) { c.save(); c.translate(x, y); c.rotate(a * 3); c.strokeStyle = '#dff6ff'; c.shadowColor = '#9fe0ff'; c.shadowBlur = 10; c.lineWidth = 3.5; c.beginPath(); c.arc(0, 0, 13, 0, 4.2); c.stroke(); c.restore(); }
            c.shadowBlur = 0;
            // とんでいるもの
            for (const s of g.shots) {
                if (s.k === 'needle') { c.strokeStyle = s.evo ? '#e8dcff' : '#c9b6ff'; c.lineWidth = s.evo ? 3 : 2; c.beginPath(); c.moveTo(s.x, s.y); c.lineTo(s.x - s.vx * 0.035, s.y - s.vy * 0.035); c.stroke(); }
                else if (s.k === 'quake') { const hgt = s.evo ? 40 : 22; c.fillStyle = s.evo ? 'rgba(255,190,120,0.8)' : 'rgba(120,200,255,0.75)'; c.beginPath(); c.moveTo(s.x - 14 - (s.evo ? 8 : 0), GROUND); c.lineTo(s.x, GROUND - hgt - Math.random() * 8); c.lineTo(s.x + 14 + (s.evo ? 8 : 0), GROUND); c.fill(); }
                else if (s.k === 'blade') { c.save(); c.translate(s.x, s.y); c.rotate(s.spin); c.strokeStyle = '#dff6ff'; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 11, 0, 4.2); c.stroke(); c.restore(); }
                else if (s.k === 'star') { const col = s.evo ? '#ffb47a' : '#fff2a6'; c.fillStyle = col; c.shadowColor = col; c.shadowBlur = 12; c.beginPath(); c.arc(s.x, s.y, s.evo ? 8 : 6, 0, 7); c.fill(); c.shadowBlur = 0; c.strokeStyle = rgba(s.evo ? '#ffb47a' : '#fff2a6', 0.4); c.lineWidth = s.evo ? 4 : 2; c.beginPath(); c.moveTo(s.x, s.y); c.lineTo(s.x, s.y - 70); c.stroke(); }
            }
            for (const o of g.orbs) { c.fillStyle = o.foe ? '#d59bff' : '#8fd8ff'; c.shadowColor = c.fillStyle; c.shadowBlur = 12; c.beginPath(); c.arc(o.x, o.y, o.r + Math.sin(g.t * 20) * 0.8, 0, 7); c.fill(); c.shadowBlur = 0; c.fillStyle = '#fff'; c.beginPath(); c.arc(o.x, o.y, o.r * 0.4, 0, 7); c.fill(); }
            // エフェクト
            for (const f of g.fx) {
                const a = f.life / (f.max || 1);
                if (f.k === 'dot') { f.x += f.vx * 0.016; f.y += f.vy * 0.016; f.vy += 8; c.globalAlpha = a; c.fillStyle = f.col; c.fillRect(f.x - 2, f.y - 2, 4, 4); }
                else if (f.k === 'rise') { f.y -= 0.9; c.globalAlpha = a; c.fillStyle = f.col; c.beginPath(); c.arc(f.x, f.y, 2, 0, 7); c.fill(); }
                else if (f.k === 'ring') { c.globalAlpha = a; c.strokeStyle = f.col || '#8fd8ff'; c.lineWidth = 4; c.beginPath(); c.arc(f.x, f.y, 34 - a * 20, 0, 7); c.stroke(); }
                else if (f.k === 'boom') { c.globalAlpha = a; c.strokeStyle = '#fff2a6'; c.lineWidth = 3; c.beginPath(); c.arc(f.x, f.y, (f.r || 45) * 1.1 - a * 30, 0, 7); c.stroke(); }
                else if (f.k === 'spark') { const d = (1 - a) * 30; c.globalAlpha = a; c.strokeStyle = '#cfefff'; c.lineWidth = 2; c.beginPath(); c.moveTo(f.x + Math.cos(f.a) * d, f.y + Math.sin(f.a) * d); c.lineTo(f.x + Math.cos(f.a) * (d + 10), f.y + Math.sin(f.a) * (d + 10)); c.stroke(); }
                else if (f.k === 'slash') { // さした所に 白い すじ
                    c.globalAlpha = a; c.strokeStyle = f.col; c.lineWidth = f.big ? 4 : 2.5; const L = (f.big ? 46 : 30) * (1.2 - a * 0.4);
                    c.beginPath(); c.moveTo(f.x - f.face * L * 0.6, f.y - 3); c.lineTo(f.x + f.face * L * 0.6, f.y + 3); c.stroke();
                    c.lineWidth = 1.5; c.beginPath(); c.moveTo(f.x - 6, f.y - L * 0.35); c.lineTo(f.x + 6, f.y + L * 0.35); c.stroke();
                }
            }
            c.globalAlpha = 1;
            for (const t of g.texts) { const pop = t.pop && t.life > (t.pop ? 0.9 - t.pop : 0) ? 1.25 : 1; c.globalAlpha = Math.min(1, t.life * 2); c.font = `bold ${Math.round(t.size * pop)}px sans-serif`; c.textAlign = 'center'; c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,0.7)'; c.strokeText(t.text, t.x, t.y); c.fillStyle = t.col; c.fillText(t.text, t.x, t.y); }
            c.globalAlpha = 1;
            // 手前の影（草・岩のかげ）
            c.fillStyle = 'rgba(2,3,6,0.85)';
            for (const [x, h, k] of this.bgs[ai].fore) { const X = x - cam * 0.25; if (X < cam - 200 || X > cam + v.w + 200) continue; c.beginPath(); c.moveTo(X - 70, GROUND + v.pad + 10); c.quadraticCurveTo(X - 40, GROUND + v.pad - h, X, GROUND + v.pad - h * 0.6); c.quadraticCurveTo(X + 30, GROUND + v.pad - h * 1.1, X + 80, GROUND + v.pad + 10); c.fill(); }
            // 🕯 灯もりのまわりだけ明るい
            c.setTransform(1, 0, 0, 1, 0, 0);
            const px = (p.x - cam) * v.s, py = (p.y - 30 - camY) * v.s, rad = Math.max(W, H) * 0.75;
            const dk = c.createRadialGradient(px, py, 60 * v.s, px, py, rad); dk.addColorStop(0, 'rgba(0,0,0,0)'); dk.addColorStop(1, 'rgba(0,0,8,0.5)');
            c.fillStyle = dk; c.fillRect(0, 0, W, H);
            if (g.flash) { c.fillStyle = `rgba(255,255,255,${g.flash * 0.25})`; c.fillRect(0, 0, W, H); }
            if (p.hurtT > 0) { c.fillStyle = `rgba(255,40,40,${p.hurtT * 0.35})`; c.fillRect(0, 0, W, H); }
            this.drawHud(c, W, H, A);
        },
        // 景色: 空 → 光のすじ → 遠くの岩 → つらら → 場所のもの → 地面・足場
        drawScene(c, ai, alpha, cam, camY, v, W, H, sx, sy) {
            const A = AREAS[ai], B = this.bgs[ai], g = this.g, t = g.t, top = camY, ceil = GROUND - 470;
            c.globalAlpha = alpha;
            c.setTransform(1, 0, 0, 1, 0, 0);
            const bgG = c.createLinearGradient(0, 0, 0, H); bgG.addColorStop(0, A.sky[0]); bgG.addColorStop(0.6, A.sky[1]); bgG.addColorStop(1, A.sky[2]);
            c.fillStyle = bgG; c.fillRect(0, 0, W, H);
            c.setTransform(v.s, 0, 0, v.s, (-cam + sx) * v.s, (-camY + sy) * v.s);
            // 光のすじ（天井のすきまから）
            for (const [x, w, k] of B.shafts) { const X = x + cam * 0.7, sway = Math.sin(t * 0.3 + k * 6) * 10; const gr = c.createLinearGradient(0, ceil, 0, GROUND); gr.addColorStop(0, rgba(A.glow, 0.09)); gr.addColorStop(1, rgba(A.glow, 0)); c.fillStyle = gr; c.beginPath(); c.moveTo(X - w * 0.3, ceil - 40); c.lineTo(X + w * 0.3, ceil - 40); c.lineTo(X + w + 120 + sway, GROUND); c.lineTo(X - w + 120 + sway, GROUND); c.fill(); }
            // 遠くの岩・塔・結晶（ゆっくり動く）
            c.fillStyle = A.far;
            for (const [x, h, w, k] of B.far) {
                const X = x + cam * 0.6;
                if (A.prop === 'ruin') { c.fillRect(X - w * 0.4, GROUND - 230 - h, w * 0.8, 230 + h); c.beginPath(); c.moveTo(X - w * 0.55, GROUND - 230 - h); c.lineTo(X, GROUND - 270 - h - k * 40); c.lineTo(X + w * 0.55, GROUND - 230 - h); c.fill(); }
                else if (A.prop === 'crystal') { c.beginPath(); c.moveTo(X - w * 0.5, GROUND); c.lineTo(X - w * 0.3, GROUND - 260 - h); c.lineTo(X, GROUND - 300 - h); c.lineTo(X + w * 0.3, GROUND - 250 - h); c.lineTo(X + w * 0.5, GROUND); c.fill(); }
                else { c.beginPath(); c.moveTo(X - w, GROUND); c.lineTo(X - w * 0.6, GROUND - 260 - h); c.lineTo(X + w * 0.6, GROUND - 260 - h); c.lineTo(X + w, GROUND); c.fill(); }
                c.beginPath(); c.moveTo(X - w * 0.7, ceil - 400); c.lineTo(X, ceil + h * 0.6); c.lineTo(X + w * 0.7, ceil - 400); c.fill();
            }
            // つらら（先が光る）
            c.fillStyle = A.mid;
            for (const [x, h, w, k] of B.mid) { const X = x + cam * 0.3; c.beginPath(); c.moveTo(X - w, ceil - 400); c.quadraticCurveTo(X - w * 0.3, ceil + h * 0.5, X, ceil + h); c.quadraticCurveTo(X + w * 0.3, ceil + h * 0.5, X + w, ceil - 400); c.fill(); if (k > 0.55) { c.fillStyle = rgba(A.glow, 0.35 + Math.sin(t * 2 + k * 9) * 0.15); c.beginPath(); c.arc(X, ceil + h + 8 + Math.sin(t + k * 5) * 2, 3, 0, 7); c.fill(); c.fillStyle = A.mid; } }
            // 天井からたれるもの（根・くさり）
            c.strokeStyle = rgba(A.edge, 0.35); c.lineWidth = 1.5;
            for (const [x, h, k] of B.hang) { if (x < cam - 40 || x > cam + v.w + 40) continue; const sw = Math.sin(t * 1.2 + k * 7) * 4; c.beginPath(); c.moveTo(x, top - 20); c.quadraticCurveTo(x + sw, top + h * 0.5, x + sw * 1.5, top + h); c.stroke(); if (k > 0.5) { c.fillStyle = rgba(A.glow, 0.6); c.beginPath(); c.arc(x + sw * 1.5, top + h + 3, 2.5, 0, 7); c.fill(); } }
            // きり
            const fog = c.createLinearGradient(0, GROUND - 200, 0, GROUND); fog.addColorStop(0, rgba(A.glow, 0)); fog.addColorStop(1, rgba(A.glow, 0.08));
            c.fillStyle = fog; c.fillRect(cam - 50, GROUND - 200, v.w + 100, 200);
            // ただよう光（場所の色）
            if (!this.motes) { this.motes = []; for (let i = 0; i < 60; i++) this.motes.push({ x: rnd(0, WORLD_W), y: rnd(GROUND - 450, GROUND), s: rnd(0.5, 2.2), p: rnd(0, 6), up: A.prop === 'ruin' }); }
            for (const m of this.motes) { if (alpha === 1) m.p += 0.01; const y = A.prop === 'ruin' ? GROUND - ((GROUND - m.y + t * 25 * m.s) % 450) : m.y + Math.sin(m.p) * 10, a = 0.25 + Math.sin(m.p * 2) * 0.2; c.fillStyle = rgba(A.glow, a); c.beginPath(); c.arc(m.x + Math.sin(m.p * 0.7) * 20, y, m.s, 0, 7); c.fill(); }
            // 場所のもの（光るきのこ・結晶・こわれた柱とランタン）
            for (const [x, s, k] of B.props) {
                if (x < cam - 80 || x > cam + v.w + 80) continue;
                if (A.prop === 'moss') {
                    for (let i = 0; i < 3; i++) { const mx = x + i * 9 * s - 9, mh = (12 + i * 5 + k * 8) * s, cap = (6 + (i % 2) * 3) * s; c.strokeStyle = '#3b5a4c'; c.lineWidth = 2 * s; c.beginPath(); c.moveTo(mx, GROUND); c.quadraticCurveTo(mx + 2, GROUND - mh * 0.5, mx + Math.sin(t + i + k * 5) * 1.5, GROUND - mh); c.stroke(); const glow = 0.5 + Math.sin(t * 1.5 + i + k * 9) * 0.25; c.fillStyle = rgba(A.glow, glow); c.shadowColor = A.glow; c.shadowBlur = 10; c.beginPath(); c.ellipse(mx + Math.sin(t + i + k * 5) * 1.5, GROUND - mh, cap, cap * 0.55, 0, Math.PI, 0); c.fill(); c.shadowBlur = 0; }
                } else if (A.prop === 'crystal') {
                    for (let i = 0; i < 3; i++) { const cx = x + (i - 1) * 8 * s, ch = (22 + i * 10 + k * 14) * s * (i === 1 ? 1.3 : 0.8), cw = 6 * s, lean = (i - 1) * 0.25; c.save(); c.translate(cx, GROUND); c.rotate(lean); const gr = c.createLinearGradient(-cw, -ch, cw, 0); gr.addColorStop(0, rgba(A.glow, 0.95)); gr.addColorStop(1, rgba(A.edge, 0.5)); c.fillStyle = gr; c.shadowColor = A.glow; c.shadowBlur = 8 + Math.sin(t * 2 + k * 7 + i) * 4; c.beginPath(); c.moveTo(-cw, 0); c.lineTo(-cw * 0.8, -ch * 0.8); c.lineTo(0, -ch); c.lineTo(cw * 0.8, -ch * 0.8); c.lineTo(cw, 0); c.fill(); c.shadowBlur = 0; c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 1; c.beginPath(); c.moveTo(-cw * 0.4, -ch * 0.15); c.lineTo(0, -ch * 0.95); c.stroke(); c.restore(); }
                } else {
                    const ph = (40 + k * 70) * s; c.fillStyle = '#2a1a14'; c.fillRect(x - 9 * s, GROUND - ph, 18 * s, ph); c.fillStyle = '#3a241a'; c.fillRect(x - 12 * s, GROUND - ph - 6 * s, 24 * s, 7 * s); c.strokeStyle = 'rgba(0,0,0,0.4)'; c.lineWidth = 1; for (let y = GROUND - ph + 12; y < GROUND; y += 12) { c.beginPath(); c.moveTo(x - 9 * s, y); c.lineTo(x + 9 * s, y); c.stroke(); }
                    if (k > 0.45) { const ly = GROUND - ph - 6 * s - 12, sw = Math.sin(t * 2 + k * 8) * 0.2; c.save(); c.translate(x, ly); c.rotate(sw); c.strokeStyle = '#5a3a26'; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, 8); c.stroke(); c.fillStyle = rgba(A.glow, 0.85 + Math.sin(t * 9 + k * 20) * 0.1); c.shadowColor = A.glow; c.shadowBlur = 14; c.fillRect(-4, 8, 8, 9); c.shadowBlur = 0; c.restore(); }
                }
            }
            // 地面・足場
            c.fillStyle = A.ground; c.fillRect(cam - 50, GROUND, v.w + 100, v.pad + 400);
            c.strokeStyle = A.edge; c.lineWidth = 2; c.beginPath(); c.moveTo(cam - 50, GROUND + 1); c.lineTo(cam + v.w + 50, GROUND + 1); c.stroke();
            c.fillStyle = mix(A.ground, A.edge, 0.15);
            for (let x = Math.floor(cam / 46) * 46; x < cam + v.w + 50; x += 46) { c.beginPath(); c.moveTo(x, GROUND + 2); c.lineTo(x + 10, GROUND + 9); c.lineTo(x + 24, GROUND + 4); c.fill(); }
            // 地面の草・小さい結晶・がれき
            for (const [x, k] of B.tufts) {
                if (x < cam - 20 || x > cam + v.w + 20) continue;
                if (A.prop === 'moss') { c.strokeStyle = rgba(A.edge, 0.7); c.lineWidth = 1.3; const sw = Math.sin(t * 2 + x * 0.05) * 1.5; c.beginPath(); c.moveTo(x, GROUND); c.lineTo(x - 2 + sw, GROUND - 5 - k * 6); c.moveTo(x + 2, GROUND); c.lineTo(x + 3 + sw, GROUND - 4 - k * 8); c.stroke(); }
                else if (A.prop === 'crystal') { if (k > 0.5) { c.fillStyle = rgba(A.glow, 0.55); c.beginPath(); c.moveTo(x - 2, GROUND); c.lineTo(x, GROUND - 4 - k * 5); c.lineTo(x + 2, GROUND); c.fill(); } }
                else if (k > 0.4) { c.fillStyle = '#3a241a'; c.fillRect(x, GROUND - 3 - k * 3, 4 + k * 5, 3 + k * 3); }
            }
            for (const [x, y, w] of PLATS) {
                if (x + w < cam - 20 || x > cam + v.w + 20) continue;
                c.fillStyle = mix(A.ground, A.mid, 0.4); c.beginPath(); c.moveTo(x, y); c.lineTo(x + w, y); c.lineTo(x + w - 14, y + 22); c.lineTo(x + 14, y + 22); c.fill();
                c.strokeStyle = A.edge; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y + 1); c.lineTo(x + w, y + 1); c.stroke();
                c.strokeStyle = rgba(A.edge, 0.35); c.lineWidth = 1.2; for (let i = 0; i < 4; i++) { const hx = x + 20 + i * (w - 40) / 3, hl = 10 + ((hx * 7) % 18), sw = Math.sin(t * 1.5 + hx) * 2; c.beginPath(); c.moveTo(hx, y + 20); c.quadraticCurveTo(hx + sw, y + 20 + hl * 0.5, hx + sw, y + 20 + hl); c.stroke(); }
            }
            // 壁
            c.fillStyle = '#05080f'; c.fillRect(-400, top - 50, 400, v.h + 600); c.fillRect(WORLD_W, top - 50, 400, v.h + 600);
            c.globalAlpha = 1;
        },
        drawChest(c, x, y, t) {
            const bob = Math.sin(t * 3) * 1.5, gl = c.createRadialGradient(x, y - 12, 2, x, y - 12, 40); gl.addColorStop(0, 'rgba(255,220,120,0.45)'); gl.addColorStop(1, 'rgba(255,220,120,0)'); c.fillStyle = gl; c.fillRect(x - 40, y - 52, 80, 80);
            c.fillStyle = '#7a4a22'; c.fillRect(x - 13, y - 14 + bob, 26, 14); c.fillStyle = '#a8662e'; c.beginPath(); c.moveTo(x - 14, y - 13 + bob); c.quadraticCurveTo(x, y - 26 + bob, x + 14, y - 13 + bob); c.fill();
            c.fillStyle = '#ffd94a'; c.fillRect(x - 2.5, y - 14 + bob, 5, 6); c.strokeStyle = '#2a160a'; c.lineWidth = 1.5; c.strokeRect(x - 13, y - 14 + bob, 26, 14);
            if (Math.sin(t * 6) > 0.7) { c.fillStyle = '#fff8d0'; c.beginPath(); c.arc(x + 9, y - 20 + bob, 1.8, 0, 7); c.fill(); }
        },
        // 残像（回避・溜め突き）: 体の形だけ
        drawGhost(c, x, y, face, col) {
            c.save(); c.translate(x, y); c.scale(KS, KS); c.translate(-x, -y);
            c.fillStyle = col; c.beginPath();
            c.moveTo(x - 12, y); c.quadraticCurveTo(x - 15, y - 22, x - 9, y - 32); c.lineTo(x + 9, y - 32); c.quadraticCurveTo(x + 15, y - 22, x + 12, y); c.closePath(); c.fill();
            c.beginPath(); c.arc(x + face * 1, y - 39, 9, 0, 7); c.fill();
            c.restore();
        },
        // 🧍 灯もり（ポーズで手足・剣・マント・腰の灯が動く）
        //   pose: idle（息）/ run（足を交互・剣はうしろ）/ jump・fall / atk（引いて→つく）/ charge（引いてふるえる）/ lunge（のびる）/ parry（剣を立てる）/ dodge（低く）/ heal（ひざをつく）/ hurt（のけぞる）
        drawKnight(c, p, CH, alpha) {
            const t = p.anim || 0, f = p.face || 1;
            const pose = p.lungeT > 0 ? 'lunge' : p.dodgeT > 0 ? 'dodge' : p.hurtT > 0.12 ? 'hurt' : p.healT > 0 ? 'heal' : (p.parryT > 0 || p.parryFx > 0) ? 'parry' : p.atkT > 0 ? 'atk' : p.charge > 0.12 ? 'charge' : !p.onGround ? (p.vy < 0 ? 'jump' : 'fall') : Math.abs(p.vx) > 10 ? 'run' : 'idle';
            const w = p.walk || 0, breath = Math.sin(t * 2.2) * 0.8;
            let lean = 0, crouch = 0, hx = 6, hy = -20, sa = 0.6, sl = 22, feet = [[-4, 0], [5, 0]], arm2 = 0.6;
            if (pose === 'idle') { crouch = breath * 0.6; hx = 7; hy = -17 + breath * 0.3; sa = 0.75; }
            else if (pose === 'run') { lean = 0.14; crouch = Math.abs(Math.sin(w)) * -1.5; hx = 2; hy = -17; sa = 2.6; feet = [[Math.sin(w) * 9, -Math.max(0, Math.cos(w)) * 6], [Math.sin(w + Math.PI) * 9, -Math.max(0, Math.cos(w + Math.PI)) * 6]]; arm2 = 0.6 + Math.sin(w) * 0.6; }
            else if (pose === 'jump') { lean = -0.05; hx = 8; hy = -24; sa = -0.5; feet = [[-3, -7], [6, -9]]; }
            else if (pose === 'fall') { lean = 0.05; hx = 8; hy = -26; sa = -1.1; feet = [[-5, -1], [5, -3]]; }
            else if (pose === 'atk') { const u = 1 - p.atkT / 0.2, ex = u < 0.15 ? -u / 0.15 : u < 0.7 ? 1 : 1 - (u - 0.7) / 0.3; lean = 0.25 * Math.max(0, ex); hx = 2 + ex * 14; hy = -21; sa = 0; sl = 30; feet = [[-7, 0], [9, 0]]; }
            else if (pose === 'charge') { const tr = p.charge >= CHARGE_SEC ? Math.sin(t * 60) * 0.8 : 0; crouch = 3; lean = -0.05; hx = -6 + tr; hy = -21; sa = 0; sl = 30; feet = [[-9, 0], [8, 0]]; }
            else if (pose === 'lunge') { lean = 0.4; crouch = 2; hx = 18; hy = -20; sa = 0; sl = 40; feet = [[-14, 0], [10, -2]]; }
            else if (pose === 'parry') { crouch = 2; hx = 10; hy = -22; sa = -1.25; sl = 26; feet = [[-6, 0], [7, 0]]; }
            else if (pose === 'dodge') { lean = 0.55; crouch = 10; hx = -2; hy = -12; sa = 2.9; feet = [[-13, 0], [11, -1]]; }
            else if (pose === 'heal') { crouch = 8; lean = -0.04; hx = 9; hy = -14; sa = 1.3; feet = [[-7, 0], [6, 0]]; }
            else if (pose === 'hurt') { lean = -0.35; hx = 4; hy = -30; sa = -2.2; feet = [[-6, -2], [6, 0]]; }
            const sq = p.sq || 0;
            c.save(); c.globalAlpha = alpha;
            // 🧥 マント（世界の座標・体のうしろ。足もとを中心に 体と同じだけ小さく）
            if (p.cape) {
                c.save(); c.translate(p.x, p.y); c.scale(KS, KS); c.translate(-p.x, -p.y);
                const sh = [p.x - f * 6, p.y - 30 + crouch];
                c.fillStyle = mix(CH.cloak, '#000000', 0.25); c.beginPath(); c.moveTo(sh[0] + f * 8, sh[1]); c.lineTo(sh[0], sh[1]);
                p.cape.forEach((q, i) => c.lineTo(q.x - f * (i * 0.6), q.y));
                const last = p.cape[p.cape.length - 1]; c.lineTo(last.x + f * 6, last.y - 2);
                for (let i = p.cape.length - 2; i >= 0; i--) c.lineTo(p.cape[i].x + f * (7 - i * 0.3), p.cape[i].y);
                c.closePath(); c.fill(); c.strokeStyle = rgba(CH.trim, 0.5); c.lineWidth = 1; c.stroke();
                c.restore();
            }
            c.translate(p.x, p.y); c.scale(f * KS, KS);
            if (p.flipT > 0) { const a = (1 - p.flipT / 0.32) * Math.PI * 2; c.translate(0, -20); c.rotate(a); c.translate(0, 20); } // 二段ジャンプで くるっと
            c.scale(1 - sq * 0.45, 1 + sq); c.rotate(lean);
            const D = '#10131c', CL = CH.cloak;
            // 🏮 腰の灯（うしろ・ふりこ）
            if (pose !== 'heal') {
                const ax = -6, ay = -13 + crouch, a = (p.lampA || 0) * f, lx = ax + Math.sin(a) * 9, ly = ay + Math.cos(a) * 9;
                c.strokeStyle = '#5b4a3a'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(ax, ay); c.lineTo(lx, ly - 3); c.stroke();
                this.lantern(c, lx, ly, CH, 1);
            }
            // 足（ひざを少しまげて）
            const leg = (fx, fy, back) => { const hpx = back ? -3 : 3, hpy = -11 + crouch; c.strokeStyle = back ? '#0b0d14' : D; c.lineWidth = 3.6; c.beginPath(); c.moveTo(hpx, hpy); c.quadraticCurveTo((hpx + fx) / 2 + 3, (hpy + fy) / 2 - 1, fx, fy - 2); c.stroke(); c.fillStyle = back ? '#0b0d14' : '#1a1f2e'; c.beginPath(); c.ellipse(fx + 1.5, fy - 1.3, 3.6, 1.8, 0, 0, 7); c.fill(); };
            if (pose === 'heal') { leg(-8, 0, true); leg(6, 0, false); } else { leg(feet[0][0], feet[0][1], true); leg(feet[1][0], feet[1][1], false); }
            // うしろの うで
            c.strokeStyle = mix(CL, '#000000', 0.35); c.lineWidth = 3.4; c.beginPath(); c.moveTo(-3, -26 + crouch); c.lineTo(-3 - Math.cos(arm2) * 6, -26 + crouch + Math.sin(arm2) * 8); c.stroke();
            // からだ（マント・すそはぎざぎざ・ふち）
            const by = crouch, hem = Math.sin(t * 4) * (pose === 'run' ? 1.5 : 0.6);
            const gr = c.createLinearGradient(-12, -32 + by, 12, by); gr.addColorStop(0, mix(CL, '#ffffff', 0.12)); gr.addColorStop(1, mix(CL, '#000000', 0.3));
            c.fillStyle = gr; c.beginPath();
            c.moveTo(-8, -31 + by); c.lineTo(8, -31 + by); c.quadraticCurveTo(13, -18 + by, 11, -7 + by);
            c.lineTo(7, -9 + by + hem); c.lineTo(3, -6 + by); c.lineTo(-1, -9 + by - hem); c.lineTo(-5, -6 + by); c.lineTo(-11, -8 + by + hem);
            c.quadraticCurveTo(-13, -19 + by, -8, -31 + by); c.closePath(); c.fill();
            c.strokeStyle = rgba(CH.trim, 0.45); c.lineWidth = 1; c.stroke(); // ふちは うすく（ステッカーっぽく見えないように）
            c.strokeStyle = rgba(CH.trim, 0.45); c.beginPath(); c.moveTo(-9, -16 + by); c.lineTo(10, -16 + by); c.stroke(); // ベルト
            // 頭（フード・とがった先はうしろ・中は暗く・目が光る・まばたき）
            const hdy = -39 + by + (pose === 'idle' ? breath * 0.4 : 0) + (pose === 'run' ? Math.abs(Math.sin(w)) * -1 : 0);
            c.fillStyle = mix(CL, '#ffffff', 0.05); c.beginPath(); c.moveTo(-9, hdy + 8); c.quadraticCurveTo(-11, hdy - 6, -2, hdy - 10); c.quadraticCurveTo(-10 - (pose === 'run' ? 3 : 0), hdy - 13 + Math.sin(t * 3) * 1, -14 - (pose === 'run' || pose === 'dodge' ? 3 : 0), hdy - 7); c.quadraticCurveTo(-9, hdy - 8, 10, hdy - 4); c.quadraticCurveTo(12, hdy + 5, 9, hdy + 8); c.closePath(); c.fill();
            c.strokeStyle = rgba(CH.trim, 0.45); c.lineWidth = 1; c.stroke();
            c.fillStyle = '#05060a'; c.beginPath(); c.ellipse(3.5, hdy + 1, 6.2, 5.6, 0, 0, 7); c.fill();
            const blink = p.blinkT < 0 ? 0.2 : 1, eyeCol = pose === 'hurt' ? '#ff8a7a' : CH.lamp;
            c.fillStyle = eyeCol; c.shadowColor = eyeCol; c.shadowBlur = 8;
            c.beginPath(); c.ellipse(1.6, hdy + 0.5, 1.5, 1.7 * blink, 0, 0, 7); c.ellipse(6.4, hdy + 0.5, 1.5, 1.7 * blink, 0, 0, 7); c.fill(); c.shadowBlur = 0;
            // 前の うでと 剣
            const shx = 3, shy = -26 + by, hxx = hx, hyy = hy + by;
            c.strokeStyle = mix(CL, '#000000', 0.1); c.lineWidth = 3.6; c.beginPath(); c.moveTo(shx, shy); c.lineTo(hxx, hyy); c.stroke();
            c.fillStyle = '#c9d2e6'; c.beginPath(); c.arc(hxx, hyy, 1.8, 0, 7); c.fill();
            if (pose === 'heal') { this.lantern(c, hxx + 3, hyy + 2, CH, 1.6); }
            else {
                const ca = Math.cos(sa), sn = Math.sin(sa), tipX = hxx + ca * sl, tipY = hyy + sn * sl;
                c.strokeStyle = '#e8f1ff'; c.lineWidth = pose === 'atk' || pose === 'lunge' ? 2.4 : 1.9; c.beginPath(); c.moveTo(hxx - ca * 3, hyy - sn * 3); c.lineTo(tipX, tipY); c.stroke();
                c.strokeStyle = '#8a7a5a'; c.lineWidth = 2; c.beginPath(); c.moveTo(hxx - sn * 3.5, hyy + ca * 3.5); c.lineTo(hxx + sn * 3.5, hyy - ca * 3.5); c.stroke(); // つば
                if (pose === 'atk' && p.atkT > 0.06 && p.atkT < 0.17) { c.strokeStyle = 'rgba(255,255,255,0.45)'; c.lineWidth = 7; c.beginPath(); c.moveTo(tipX - 20, tipY); c.lineTo(tipX + 52, tipY); c.stroke(); c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(tipX, tipY); c.lineTo(tipX + 56, tipY); c.stroke(); }
                if (pose === 'charge') { const k = Math.min(1, p.charge / CHARGE_SEC), col = k >= 1 ? '#fff4c2' : '#ffd27a'; c.fillStyle = col; c.shadowColor = col; c.shadowBlur = 10 + k * 14; c.beginPath(); c.arc(tipX, tipY, 2 + k * 4, 0, 7); c.fill(); c.shadowBlur = 0; }
                if (pose === 'lunge') { c.strokeStyle = 'rgba(255,240,190,0.6)'; c.lineWidth = 3; for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(-30 - i * 10, -30 + i * 9 + by); c.lineTo(-8 - i * 6, -30 + i * 9 + by); c.stroke(); } }
                if (pose === 'parry') { c.strokeStyle = `rgba(143,216,255,${p.parryFx > 0 ? 0.95 : 0.7})`; c.lineWidth = p.parryFx > 0 ? 4 : 2.5; c.beginPath(); c.arc(10, -24 + by, p.parryFx > 0 ? 30 : 24, -1.2, 1.2); c.stroke(); }
            }
            c.restore();
            if (p.mikiri > 0) { c.fillStyle = 'rgba(181,255,207,0.85)'; c.beginPath(); c.arc(p.x + f * 30, p.y - 22, 3 + Math.sin(t * 10), 0, 7); c.fill(); }
        },
        lantern(c, x, y, CH, s) {
            const fl = 0.85 + Math.sin((this.g ? this.g.t : performance.now() / 1000) * 11) * 0.15;
            const gl = c.createRadialGradient(x, y + 2 * s, 0, x, y + 2 * s, 16 * s * fl); gl.addColorStop(0, rgba(CH.lamp, 0.55)); gl.addColorStop(1, rgba(CH.lamp, 0)); c.fillStyle = gl; c.fillRect(x - 16 * s, y - 14 * s, 32 * s, 32 * s);
            c.fillStyle = '#3a2e22'; c.fillRect(x - 3 * s, y - 3.5 * s, 6 * s, 1.6 * s); c.fillRect(x - 3 * s, y + 5 * s, 6 * s, 1.6 * s);
            c.fillStyle = CH.lamp; c.fillRect(x - 2.4 * s, y - 2 * s, 4.8 * s, 7 * s);
            c.fillStyle = '#fff6d8'; c.fillRect(x - 0.8 * s, y + 0.5 * s, 1.6 * s, 3 * s * fl);
        },
        // 🐛 むし（種類ごとの体と動き）。e.st === 'dead' はたおれたところ
        drawFoe(c, e) {
            const F = FOES[e.t], x = e.x, y = e.y, r = e.r, f = e.face || 1, t = e.anim || 0, wp = e.wp || 0;
            const warn = ['wind', 'swind', 'cwind', 'jwind', 'fwind', 'bwind'].includes(e.st), dead = e.st === 'dead';
            const body = e.flash > 0 ? '#e9eefc' : '#1d1f25', body2 = e.flash > 0 ? '#ffffff' : '#2b2e36', rim = F.col; // 2026-12-05 色をおちつかせた（前は青っぽい体に あざやかな ふち）
            const sq = e.sq || 0;
            c.save();
            // つぶれ・のび（地面を中心に）
            c.translate(x, y); c.scale(1 + sq * 0.5, 1 - sq * 0.45); c.translate(-x, -y);
            if (e.elite) { const gl = c.createRadialGradient(x, y - r, r * 0.4, x, y - r, r * 2.4); gl.addColorStop(0, 'rgba(255,220,110,0.35)'); gl.addColorStop(1, 'rgba(255,220,110,0)'); c.fillStyle = gl; c.fillRect(x - r * 2.5, y - r * 3.5, r * 5, r * 5); }
            if (warn) { c.shadowColor = '#ff5050'; c.shadowBlur = 16; }
            c.lineWidth = 1.5; c.strokeStyle = e.elite ? '#e0c574' : rim;
            const legs = (n, sp, len, baseY, phaseMul) => { c.strokeStyle = '#3a3630'; c.lineWidth = 2; for (let i = 0; i < n; i++) { const lx = x + (i - (n - 1) / 2) * sp, ph = wp * phaseMul + i * Math.PI * (i % 2 ? 1 : 0) + i, k = dead ? 0 : Math.sin(ph) * len * 0.35, lift = dead ? 0 : Math.max(0, Math.cos(ph)) * 3; c.beginPath(); c.moveTo(lx, baseY); c.quadraticCurveTo(lx + f * 2 + k * 0.5, baseY - len * 0.2 - lift, lx + k + f * 2, y - lift); c.stroke(); } c.strokeStyle = e.elite ? '#e0c574' : rim; };
            const eyes = (ex, ey, rr) => { c.fillStyle = e.stun > 0 ? '#ffffff' : warn ? '#ff6060' : dead ? '#555' : rim; c.shadowColor = c.fillStyle; c.shadowBlur = dead ? 0 : 6; c.beginPath(); c.arc(ex, ey, rr, 0, 7); c.arc(ex - f * rr * 2.2, ey - 1, rr, 0, 7); c.fill(); c.shadowBlur = 0; };
            if (e.t === 'crawl') { // はいむし: 3つの節が波のように動く・触角
                legs(4, r * 0.55, r * 0.7, y - r * 0.5, 1);
                for (let i = 2; i >= 0; i--) { const sx = x - f * i * r * 0.62, sy = y - r * 0.75 - (dead ? 0 : Math.sin(wp + i * 1.2) * 2), rr = r * (0.75 - i * 0.1); c.fillStyle = i ? body : body2; c.beginPath(); c.ellipse(sx, sy, rr * 1.1, rr * 0.85, 0, 0, 7); c.fill(); c.stroke(); c.strokeStyle = 'rgba(255,255,255,0.08)'; c.beginPath(); c.arc(sx, sy - rr * 0.2, rr * 0.6, Math.PI * 1.15, Math.PI * 1.85); c.stroke(); c.strokeStyle = e.elite ? '#e0c574' : rim; }
                c.lineWidth = 1.3; c.beginPath(); const ax = x + f * r * 0.6, ay = y - r * 1.2, sw = dead ? 0 : Math.sin(t * 6) * 3; c.moveTo(ax, ay); c.quadraticCurveTo(ax + f * 8, ay - 10, ax + f * 12 + sw, ay - 14); c.moveTo(ax - f * 3, ay); c.quadraticCurveTo(ax + f * 2, ay - 12, ax + f * 4 - sw, ay - 17); c.stroke();
                eyes(x + f * r * 0.75, y - r * 0.85, Math.max(2, r * 0.12));
            } else if (e.t === 'hop') { // とびむし: とぶ前にしゃがむ・空中では足がのびる
                const air = y < GROUND - 1 && !dead, crouch = !air && e.cd < 0.25 && !dead ? 4 : 0, by = y - r * 0.9 + crouch;
                c.strokeStyle = '#3a3630'; c.lineWidth = 2.6; c.beginPath(); const kx = x - f * r * 0.9, ky = air ? by + 2 : by - r * 0.7; c.moveTo(x - f * r * 0.3, by); c.lineTo(kx, ky); c.lineTo(air ? x - f * r * 1.6 : x - f * r * 0.4, air ? by + r * 0.9 : y); c.stroke();
                c.lineWidth = 1.6; c.beginPath(); c.moveTo(x + f * r * 0.3, by + r * 0.3); c.lineTo(x + f * r * 0.6, air ? by + r * 0.9 : y); c.stroke(); c.strokeStyle = e.elite ? '#e0c574' : rim; c.lineWidth = 2;
                c.fillStyle = body; c.beginPath(); c.ellipse(x, by, r * 1.15, r * 0.8, air ? -f * 0.2 : 0, 0, 7); c.fill(); c.stroke();
                c.fillStyle = body2; c.beginPath(); c.ellipse(x + f * r * 0.8, by - r * 0.3, r * 0.55, r * 0.5, 0, 0, 7); c.fill(); c.stroke();
                eyes(x + f * r * 1.05, by - r * 0.35, Math.max(2, r * 0.13));
            } else if (e.t === 'lance') { // やりむし: 立ったかまきり。かまえる → つく → へたる
                const L = e.st === 'wind' ? -0.3 : e.st === 'act' ? 0.35 : e.st === 'rec' ? 0.25 : Math.sin(t * 2) * 0.05;
                legs(2, r * 0.8, r * 0.8, y - r * 0.6, 1);
                c.save(); c.translate(x, y - r * 0.6); c.rotate(L * f);
                c.fillStyle = body; c.beginPath(); c.ellipse(-f * r * 0.3, -r * 0.1, r * 0.9, r * 0.6, f * -0.3, 0, 7); c.fill(); c.stroke();
                c.fillStyle = body2; c.beginPath(); c.ellipse(f * r * 0.2, -r * 0.9, r * 0.45, r * 0.75, f * 0.2, 0, 7); c.fill(); c.stroke();
                c.beginPath(); c.moveTo(f * r * 0.2, -r * 1.7); c.lineTo(f * r * 0.95, -r * 1.45); c.lineTo(f * r * 0.2, -r * 1.15); c.closePath(); c.fill(); c.stroke();
                const out = e.st === 'act' ? 70 : e.st === 'wind' ? -10 : e.st === 'rec' ? 8 : 18, ly = e.st === 'rec' ? -r * 0.3 : -r * 0.9;
                c.strokeStyle = '#ffd2b0'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(-f * 10, ly); c.lineTo(f * (r + out), ly + (e.st === 'rec' ? 6 : 0)); c.stroke();
                c.fillStyle = '#ffd2b0'; c.beginPath(); c.moveTo(f * (r + out + 8), ly); c.lineTo(f * (r + out), ly - 3); c.lineTo(f * (r + out), ly + 3); c.fill();
                c.restore();
                eyes(x + f * r * 0.65 + (L > 0 ? f * 6 : 0), y - r * 2.15, Math.max(2, r * 0.12));
            } else if (e.t === 'wing') { // はねむし: 羽ばたく・うつ前におなかが光る
                const wf = dead ? 0 : Math.sin(t * 28), cy = y - r * 0.2;
                c.fillStyle = 'rgba(210,190,255,0.3)'; c.strokeStyle = 'rgba(230,215,255,0.5)'; c.lineWidth = 1;
                for (const s of [-1, 1]) { c.beginPath(); c.ellipse(x + s * r * 0.5, cy - r * 0.7, r * 1.2, r * (0.3 + Math.abs(wf) * 0.25), s * (-0.5 - wf * 0.5), 0, 7); c.fill(); c.stroke(); }
                c.strokeStyle = e.elite ? '#e0c574' : rim; c.lineWidth = 2;
                const glow = e.st === 'wind' ? 0.5 + Math.sin(t * 30) * 0.3 : 0.15;
                c.fillStyle = body; c.beginPath(); c.ellipse(x - f * r * 0.3, cy + r * 0.2, r * 0.75, r * 0.55, f * 0.4, 0, 7); c.fill(); c.stroke();
                c.fillStyle = rgba(F.col, glow); c.beginPath(); c.ellipse(x - f * r * 0.45, cy + r * 0.3, r * 0.4, r * 0.3, 0, 0, 7); c.fill();
                c.fillStyle = body2; c.beginPath(); c.arc(x + f * r * 0.35, cy - r * 0.2, r * 0.6, 0, 7); c.fill(); c.stroke();
                eyes(x + f * r * 0.6, cy - r * 0.25, Math.max(2, r * 0.13));
            } else if (e.t === 'shell') { // こうらむし: 前に こうら・かまえると体を上げる
                const up = e.st === 'wind' ? -5 : e.st === 'act' ? -2 : 0, lean = e.st === 'act' ? 0.15 : e.st === 'wind' ? -0.12 : 0;
                legs(4, r * 0.5, r * 0.6, y - r * 0.4, 0.8);
                c.save(); c.translate(x, y); c.rotate(lean * f); c.translate(-x, -y);
                c.fillStyle = body; c.beginPath(); c.ellipse(x, y - r * 0.85 + up, r * 1.15, r * 0.85, 0, Math.PI, 0); c.lineTo(x + r * 1.15, y - r * 0.5 + up); c.lineTo(x - r * 1.15, y - r * 0.5 + up); c.closePath(); c.fill(); c.stroke();
                c.strokeStyle = 'rgba(224,197,116,0.35)'; c.lineWidth = 1.3; for (let i = -1; i <= 1; i++) { c.beginPath(); c.moveTo(x + i * r * 0.45, y - r * 1.6 + up); c.lineTo(x + i * r * 0.55, y - r * 0.55 + up); c.stroke(); }
                c.strokeStyle = '#e0c574'; c.lineWidth = 5; c.beginPath(); c.arc(x, y - r * 0.9 + up, r * 1.2, f > 0 ? -1.1 : Math.PI - 1.1 + 0.2, f > 0 ? 1.0 : Math.PI + 1.1); c.stroke();
                c.restore();
                eyes(x + f * r * 0.9, y - r * 0.75 + up, Math.max(2, r * 0.11));
            } else if (F.boss === 1) { // 大あごの番人: 6本の足・大きなあごが開いて閉じる
                const st = e.st, crouch = st === 'jwind' ? 10 : st === 'charge' ? 4 : 0, air = y < GROUND - 1, open = st === 'swind' ? 0.75 : st === 'sweep' ? 0.05 : st === 'charge' ? 0.45 : st === 'cwind' ? 0.6 : 0.22 + Math.sin(t * 3) * 0.06;
                c.strokeStyle = '#3a3630'; c.lineWidth = 4;
                for (let i = 0; i < 3; i++) for (const s of [-1, 1]) { const lx = x + (i - 1) * r * 0.6, ph = wp * 0.6 + i * 2 + (s > 0 ? Math.PI : 0), k = dead ? 0 : Math.sin(ph) * 10, lift = dead ? 0 : Math.max(0, Math.cos(ph)) * 6; c.beginPath(); c.moveTo(lx, y - r * 0.7 + crouch); c.lineTo(lx + s * 10 + k * 0.4, y - r * 0.9 - lift + crouch); c.lineTo(lx + k + s * 6, air ? y - 6 : y - lift * 0.5); c.stroke(); }
                const by = y - r * 0.95 + crouch;
                c.strokeStyle = rim; c.lineWidth = 2.5;
                c.fillStyle = body; c.beginPath(); c.ellipse(x - f * r * 0.15, by, r * 1.2, r * 0.85, 0, 0, 7); c.fill(); c.stroke();
                c.strokeStyle = 'rgba(255,138,122,0.3)'; c.lineWidth = 2; for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(x - f * r * 0.3, by + r * 0.4, r * (0.5 + i * 0.25), Math.PI * 1.15, Math.PI * 1.85); c.stroke(); }
                c.fillStyle = body2; c.strokeStyle = rim; c.lineWidth = 2.5; c.beginPath(); c.ellipse(x + f * r * 0.85, by - r * 0.1, r * 0.55, r * 0.5, 0, 0, 7); c.fill(); c.stroke();
                // あご（上と下）
                const jx = x + f * r * 1.2, jy = by;
                c.fillStyle = '#d8b0a4'; c.strokeStyle = '#5a2a22'; c.lineWidth = 2;
                for (const s of [-1, 1]) { const a = s * open; c.save(); c.translate(jx, jy + s * 4); c.rotate(-f * a); c.scale(f, 1); c.beginPath(); c.moveTo(0, -s * 4); c.quadraticCurveTo(r * 0.8, -s * 8, r * 1.0, s * 4); c.lineTo(r * 0.75, s * 2); c.quadraticCurveTo(r * 0.45, -s * 2, 0, s * 4); c.closePath(); c.fill(); c.stroke(); c.restore(); }
                eyes(x + f * r * 1.0, by - r * 0.3, 4);
            } else if (F.boss === 2) { // 底の主: ぼろぼろの衣がゆれる・お面・まわりを回る光
                const hide = 1;
                c.globalAlpha *= hide;
                const sw = Math.sin(t * 2.5);
                c.fillStyle = body; c.beginPath(); c.moveTo(x - r * 0.7, y - r * 0.9);
                for (let i = 0; i <= 8; i++) { const k = i / 8, bx = x - r * 1.1 + k * r * 2.2, byy = y + r * 1.1 + Math.sin(t * 4 + i * 1.3) * 7 + (i % 2) * 8; c.lineTo(bx + sw * 4 * (1 - Math.abs(k - 0.5)), byy); }
                c.lineTo(x + r * 0.7, y - r * 0.9); c.quadraticCurveTo(x, y - r * 1.7, x - r * 0.7, y - r * 0.9); c.fill(); c.strokeStyle = rim; c.lineWidth = 2; c.stroke();
                // 長い うで（切るときは大きな弧）
                c.strokeStyle = '#2a3654'; c.lineWidth = 4; const armA = e.st === 'bwind' ? -1.8 : e.st === 'slash' ? 0.9 : Math.sin(t * 2) * 0.3 + 0.6;
                c.beginPath(); c.moveTo(x + f * r * 0.5, y - r * 0.4); c.lineTo(x + f * (r * 0.5 + Math.cos(armA) * r * 1.1), y - r * 0.4 + Math.sin(armA) * r * 1.1); c.stroke();
                if (e.st === 'slash' || e.st === 'bwind') { c.strokeStyle = e.st === 'slash' ? '#dfe6ff' : 'rgba(223,230,255,0.35)'; c.lineWidth = e.st === 'slash' ? 4 : 2; c.beginPath(); c.arc(x, y, r + 60, f > 0 ? -1 : Math.PI - 1, f > 0 ? 1 : Math.PI + 1); c.stroke(); }
                // お面
                c.fillStyle = '#d8deea'; c.beginPath(); c.ellipse(x + f * r * 0.15, y - r * 0.95, r * 0.42, r * 0.55, 0, 0, 7); c.fill(); c.strokeStyle = '#6a7594'; c.lineWidth = 1.5; c.stroke();
                c.fillStyle = '#05060a'; c.beginPath(); c.ellipse(x + f * r * 0.02, y - r * 1.0, r * 0.09, r * 0.16, 0, 0, 7); c.ellipse(x + f * r * 0.3, y - r * 1.0, r * 0.09, r * 0.16, 0, 0, 7); c.fill();
                c.fillStyle = warn ? '#ff6060' : '#9fb4ff'; c.shadowColor = c.fillStyle; c.shadowBlur = 8; c.beginPath(); c.arc(x + f * r * 0.02, y - r * 0.98, 2, 0, 7); c.arc(x + f * r * 0.3, y - r * 0.98, 2, 0, 7); c.fill();
                if (!dead) for (let i = 0; i < 3; i++) { const a = t * 1.5 + i * 2.09; c.fillStyle = 'rgba(159,180,255,0.85)'; c.beginPath(); c.arc(x + Math.cos(a) * r * 1.3, y - r * 1.6 + Math.sin(a) * r * 0.3, 4, 0, 7); c.fill(); }
                c.shadowBlur = 0;
            }
            c.shadowBlur = 0;
            if (e.elite && !dead) { c.fillStyle = '#e0c574'; const cx = x, cy = y - r * 2.15 - (F.fly ? 0 : 0); c.beginPath(); c.moveTo(cx - 7, cy); c.lineTo(cx - 7, cy - 6); c.lineTo(cx - 3.5, cy - 3); c.lineTo(cx, cy - 8); c.lineTo(cx + 3.5, cy - 3); c.lineTo(cx + 7, cy - 6); c.lineTo(cx + 7, cy); c.fill(); }
            c.restore();
            if (dead) return;
            if (warn) { c.fillStyle = '#ff7070'; c.font = `bold ${F.boss ? 26 : 18}px sans-serif`; c.textAlign = 'center'; c.fillText('!', x, y - r * 2.4 - (e.elite ? 10 : 0) + Math.sin(t * 20) * 1.5); }
            if (e.stun > 0) { c.strokeStyle = '#ffffff'; c.lineWidth = 1.5; for (let i = 0; i < 3; i++) { const a = t * 5 + i * 2.1; c.beginPath(); c.arc(x + Math.cos(a) * r * 0.8, y - r * 2.1 + Math.sin(a) * 4, 2.5, 0, 7); c.stroke(); } }
            // 体力（へっていたら）
            if (e.hp < e.max && !F.boss) { c.fillStyle = 'rgba(0,0,0,0.5)'; c.fillRect(x - r, y - r * 2.2 - 6, r * 2, 3); c.fillStyle = e.elite ? '#e0c574' : F.col; c.fillRect(x - r, y - r * 2.2 - 6, r * 2 * Math.max(0, e.hp / e.max), 3); }
        },
        drawHud(c, W, H, A) {
            const g = this.g, k = Math.min(2, window.devicePixelRatio || 1), p = g.p, CH = this.ch();
            c.setTransform(k, 0, 0, k, 0, 0);
            const w = W / k;
            // XP
            c.fillStyle = 'rgba(0,0,0,0.55)'; c.fillRect(0, 0, w, 7); c.fillStyle = '#8fe3ff'; c.fillRect(0, 0, w * g.xp / g.need, 7);
            // 灯（体力）: 小さなランタン
            for (let i = 0; i < p.maxHp; i++) { const on = i < p.hp, x = 18 + i * 22, y = 30; c.fillStyle = '#3a2e22'; c.fillRect(x - 6, y - 11, 12, 2.5); c.fillRect(x - 6, y + 8, 12, 2.5); c.fillStyle = on ? CH.lamp : 'rgba(255,255,255,0.12)'; if (on) { c.shadowColor = CH.lamp; c.shadowBlur = 10; } c.fillRect(x - 4.5, y - 8.5, 9, 16.5); c.shadowBlur = 0; if (on) { c.fillStyle = '#fff6d8'; c.fillRect(x - 1, y - 2 + Math.sin(g.t * 9 + i) * 1, 2, 6); } }
            // 🫙 灯の油（いやす）
            const oy = 46, ow = Math.max(120, p.maxHp * 22 - 4), canHeal = p.oil >= HEAL_COST;
            c.fillStyle = 'rgba(0,0,0,0.55)'; c.fillRect(12, oy, ow, 7); c.fillStyle = canHeal ? '#ffcf6b' : '#a88a4a'; c.fillRect(12, oy, ow * p.oil / 100, 7);
            c.strokeStyle = 'rgba(255,255,255,0.25)'; c.lineWidth = 1; for (const m of [HEAL_COST, HEAL_COST * 2, HEAL_COST * 3]) { c.beginPath(); c.moveTo(12 + ow * m / 100, oy); c.lineTo(12 + ow * m / 100, oy + 7); c.stroke(); }
            if (p.healT > 0) { c.fillStyle = '#fff'; c.fillRect(12, oy + 8, ow * p.healT / HEAL_SEC, 2); }
            c.font = 'bold 14px sans-serif'; c.textAlign = 'left'; c.fillStyle = '#cfe3ff';
            c.fillText(`Lv ${g.lv}　🗡 ${g.kills}${canHeal && p.hp < p.maxHp ? `　🫙 ${this.touch ? 'いやす' : 'V'}` : ''}`, 14, 72);
            // 持っているもの（進化は 金色）
            let x = 14; c.font = '15px sans-serif';
            for (const [id, lv] of Object.entries(g.weapons)) { if (g.evo[id]) { c.fillStyle = '#e0c574'; c.fillText(`${EVOS[id].icon}★`, x, 94); } else { c.fillStyle = '#cfe3ff'; c.fillText(`${WEAPONS[id].icon}${lv}`, x, 94); } x += 36; }
            c.fillStyle = '#cfe3ff'; x += 6; for (const [id, lv] of Object.entries(g.passives)) { c.fillText(`${PASSIVES[id].icon}${lv}`, x, 94); x += 36; }
            // 時間・場所
            c.textAlign = 'center'; c.font = 'bold 20px sans-serif'; c.fillStyle = g.t >= RUN_SEC ? '#ffcf6b' : '#e8f1ff';
            if (g.tut) { c.fillStyle = '#b5ffcf'; c.fillText('📘 練習', w / 2, 32); }
            else {
            c.fillText(mmss(Math.min(g.t, 5999)), w / 2, 32);
            c.font = '11px sans-serif'; c.fillStyle = '#8aa2c8'; c.fillText(`${A.name}${g.depth ? `・深さ ${g.depth}` : ''}　` + (g.t < BOSS1_AT ? `番人まで ${mmss(BOSS1_AT - g.t)}` : g.t < RUN_SEC ? `底の主まで ${mmss(RUN_SEC - g.t)}` : '底の主をたおすと夜明け'), w / 2, 48);
            }
            // ぬしの体力
            const boss = g.foes.find(e => FOES[e.t].boss);
            if (boss) { const bw = Math.min(420, w - 40); c.fillStyle = 'rgba(0,0,0,0.6)'; c.fillRect(w / 2 - bw / 2, 58, bw, 10); c.fillStyle = FOES[boss.t].col; c.fillRect(w / 2 - bw / 2, 58, bw * Math.max(0, boss.hp / boss.max), 10); c.fillStyle = '#fff'; c.font = 'bold 12px sans-serif'; c.fillText(FOES[boss.t].name, w / 2, 82); }
            if (g.bannerT > 0) { c.globalAlpha = Math.min(1, g.bannerT); c.font = 'bold 30px serif'; c.fillStyle = '#f0e6d0'; c.fillText(g.bannerText, w / 2, (H / k) * 0.35); c.globalAlpha = 1; }
            // 場所が変わった（左右に線をひいて 名前）
            if (g.areaT > 0) { const a = Math.min(1, g.areaT, 4 - g.areaT + 0.2), yy = (H / k) * 0.24; c.globalAlpha = clamp(a, 0, 1); c.font = 'bold 24px serif'; c.fillStyle = A.glow; c.fillText(g.areaText, w / 2, yy); c.strokeStyle = A.glow; c.lineWidth = 1; c.beginPath(); c.moveTo(w / 2 - 150, yy + 10); c.lineTo(w / 2 - 50, yy + 10); c.moveTo(w / 2 + 50, yy + 10); c.lineTo(w / 2 + 150, yy + 10); c.stroke(); c.globalAlpha = 1; }
        }
    };
    window.DeepWorld = DW;
    DW.DATA = { WEAPONS, PASSIVES, PERMS, FOES, EVOS, CHARS, AREAS, GROUND, WORLD_W, RUN_SEC, BOSS1_AT, HEAL_COST, CHARGE_SEC }; // 🛠 テスト用
})();
