// =====================================================================
// 🌾 いなむー農園（放置・育成ゲーム）
//   田んぼ（上の景色）をタップしてお米をとる → お米で働き手（ユニット）を雇うと、自動でお米が増える
//   景色: 昼と夜（2分でひとまわり）・四季（4分ごとに変わる。季節ごとにボーナス）・育つ稲・歩く働き手
//   強化: 働き手が10・25・50…人で力が2倍、タップの力、農園ぜんたいの強化
//   転生: お米をたくさんとったら最初からやり直し、種もみをもらう（使わない種もみ1つで生産+5%）
//          種もみで「種もみの木」の力を覚える（自動タップ・値引き・閉じている間の時間を長く…）
//   実績20個（1つで生産+1%）。閉じている間も増える（ふつうは8時間・半分の速さ）
//   記録はこの端末（localStorage）に保存
// =====================================================================
(function () {
    'use strict';
    const SAVE_KEY = 'inamu_idle';
    const sfx = (k, o) => { try { if (window.SoundManager) SoundManager.sfx('farm', k, o || { gap: 30 }); } catch (e) {} };
    const PRODUCERS = [
        { k: 'RICE_BASIC', name: '田植えの稲', cost: 15, rps: 0.1, desc: 'のんびり田植え。最初の仲間' },
        { k: 'RICE_SPREAD', name: '扇の稲畑', cost: 100, rps: 1, desc: '扇のように広がる畑' },
        { k: 'RICE_SEEKER', name: '狩人の稲', cost: 1100, rps: 8, desc: '実った穂を見のがさない' },
        { k: 'RICE_BURST', name: '嵐の稲', cost: 12000, rps: 47, desc: '3倍速で刈りとる' },
        { k: 'COLA_STRAIGHT', name: 'コーラ工場', cost: 130000, rps: 260, desc: '炭酸の力で脱穀' },
        { k: 'SODA_LARGE', name: 'ソーダの泉', cost: 1.4e6, rps: 1400, desc: 'しゅわしゅわの水で育つ' },
        { k: 'RICE_LASER', name: '光の稲', cost: 2e7, rps: 7800, desc: '光合成が止まらない' },
        { k: 'COLA_MEGATON', name: 'メガトン精米所', cost: 3.3e8, rps: 44000, desc: '一度に山ほど精米' },
        { k: 'RICE_SHIELD_MAGIC', name: '魔力の結界田', cost: 5.1e9, rps: 260000, desc: '魔力で一年中実る' },
        { k: 'SECRET', name: 'シークレット研究所', cost: 7.5e10, rps: 1.6e6, desc: 'キメラの力で新しい米を作る' }
    ];
    const MILESTONES = [10, 25, 50, 100, 150, 200];
    const GLOBAL_UPS = [
        { id: 'g_fert', name: '肥料をまく', desc: '全部の生産 ×1.5', need: s => totalOwned(s) >= 50, cost: 5e5, mult: 1.5 },
        { id: 'g_canal', name: '用水路をひく', desc: '全部の生産 ×1.5', need: s => totalOwned(s) >= 150, cost: 5e8, mult: 1.5 },
        { id: 'g_mill', name: '大きな精米機', desc: '全部の生産 ×2', need: s => totalOwned(s) >= 300, cost: 5e11, mult: 2 },
        { id: 'g_sickle', name: '黄金の鎌', desc: 'シークレットキメラのボーナス ×2', need: s => (s.golden || 0) >= 20, cost: 1e7 }
    ];
    const PERKS = [
        { id: 'early', name: '早起きの農家', cost: 3, desc: '閉じている間に増える時間 8時間 → 16時間' },
        { id: 'pray', name: '豊作の祈り', cost: 5, desc: 'タップの力 ×3' },
        { id: 'eye', name: '黄金の目', cost: 8, desc: 'シークレットキメラが2倍よく来る' },
        { id: 'auto', name: '自動の手', cost: 10, desc: '1秒に5回、自動でタップ' },
        { id: 'haggle', name: '値切り上手', cost: 15, desc: '働き手の値段 -10%' },
        { id: 'memory', name: '実りの記憶', cost: 20, desc: '転生したとき、田植えの稲10人・扇の稲畑5人から始まる' },
        { id: 'barn', name: '永遠の米蔵', cost: 30, desc: '閉じている間も、いつもと同じ速さで増える' },
        { id: 'seasons', name: '四季の恵み', cost: 40, desc: '季節のボーナスが2倍' }
    ];
    const SEASONS = [
        { name: '春', icon: '🌸', desc: '生産 +10%', prod: 0.10, tap: 0, sky: ['#9fd8ff', '#e6f7ff'], ground: '#5fb65a', leaf: '#7fd36b' },
        { name: '夏', icon: '🌻', desc: 'タップ +50%', prod: 0, tap: 0.5, sky: ['#5fb8ff', '#d4f0ff'], ground: '#3f9f45', leaf: '#4fc35a' },
        { name: '秋', icon: '🍁', desc: '生産 +25%・キメラがよく来る', prod: 0.25, tap: 0, sky: ['#ffb37a', '#ffe6c4'], ground: '#b58a3c', leaf: '#e2b23a', golden: 1.5 },
        { name: '冬', icon: '⛄', desc: 'タップ ×2', prod: 0, tap: 1, sky: ['#b9cbe0', '#eef4fb'], ground: '#e9eef5', leaf: '#c9d7c0' }
    ];
    const ACH = [
        ['rice1', 'はじめての収穫', 'お米を1000とる', s => s.allTime >= 1e3], ['rice2', '米どころ', 'お米を100万とる', s => s.allTime >= 1e6],
        ['rice3', '米の国', 'お米を10億とる', s => s.allTime >= 1e9], ['rice4', '米の星', 'お米を1兆とる', s => s.allTime >= 1e12],
        ['rice5', '米の宇宙', 'お米を1000兆とる', s => s.allTime >= 1e15], ['own1', '小さな農園', '働き手を10人', s => totalOwned(s) >= 10],
        ['own2', 'にぎやかな村', '働き手を50人', s => totalOwned(s) >= 50], ['own3', '大農場', '働き手を100人', s => totalOwned(s) >= 100],
        ['own4', '米の王国', '働き手を250人', s => totalOwned(s) >= 250], ['own5', '伝説の農園', '働き手を500人', s => totalOwned(s) >= 500],
        ['tap1', 'タップ見習い', '100回タップ', s => s.clicks >= 100], ['tap2', 'タップ職人', '1000回タップ', s => s.clicks >= 1000],
        ['tap3', '指の達人', '10000回タップ', s => s.clicks >= 10000], ['gold1', 'キメラを見た', 'シークレットキメラを1回つかまえる', s => (s.golden || 0) >= 1],
        ['gold2', 'キメラ使い', 'シークレットキメラを10回', s => (s.golden || 0) >= 10], ['gold3', 'キメラの友', 'シークレットキメラを50回', s => (s.golden || 0) >= 50],
        ['reb1', '生まれ変わり', '転生する', s => s.rebirths >= 1], ['reb2', '輪廻の農家', '5回転生する', s => s.rebirths >= 5],
        ['seed1', '種もみ集め', '種もみを10', s => (s.seeds + (s.spent || 0)) >= 10], ['lab', '研究所の主', 'シークレット研究所を雇う', s => s.owned[9] >= 1]
    ];
    const UNITS = [[1e44, '載'], [1e40, '正'], [1e36, '澗'], [1e32, '溝'], [1e28, '穣'], [1e24, '𥝱'], [1e20, '垓'], [1e16, '京'], [1e12, '兆'], [1e8, '億'], [1e4, '万']];
    function fmt(n) {
        if (!isFinite(n)) return '∞';
        if (n < 1e4) return n < 10 ? (Math.round(n * 10) / 10).toLocaleString() : Math.floor(n).toLocaleString();
        if (n >= 1e48) return n.toExponential(2);
        for (const [v, u] of UNITS) if (n >= v) { const x = n / v; return (x < 100 ? x.toFixed(2) : x < 1000 ? x.toFixed(1) : Math.floor(x).toLocaleString()) + u; }
        return String(Math.floor(n));
    }
    function totalOwned(s) { return s.owned.reduce((a, b) => a + b, 0); }
    function fresh(seeds) { return { rice: 0, total: 0, allTime: 0, clicks: 0, owned: PRODUCERS.map(() => 0), ups: {}, clickUps: 0, seeds: seeds || 0, spent: 0, perks: {}, ach: {}, golden: 0, rebirths: 0, played: 0, last: Date.now(), started: Date.now() }; }
    const seasonIdx = () => Math.floor(Date.now() / (4 * 60 * 1000)) % 4;

    const IF = {
        el: {}, raf: 0, s: null, buyN: 1, boost: { mult: 1, until: 0 }, golden: null, tab: 'workers',
        isOpen() { return !!(this.el.root && !this.el.root.hidden); },
        activityKey() { return 'idle'; },
        load() {
            try { const d = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); if (d && Array.isArray(d.owned)) { const f = fresh(); this.s = Object.assign(f, d); while (this.s.owned.length < PRODUCERS.length) this.s.owned.push(0); this.s.perks = this.s.perks || {}; this.s.ach = this.s.ach || {}; return; } } catch (e) {}
            this.s = fresh();
        },
        save() { if (!this.s) return; this.s.last = Date.now(); try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.s)); } catch (e) {} },
        homeRecords() {
            if (!this.s) this.load();
            const s = this.s;
            return [['お米（これまで）', fmt(s.allTime)], ['1秒に', fmt(this.rps())], ['働き手', `${totalOwned(s)}人`], ['種もみ', `${s.seeds}（使った ${s.spent || 0}）`], ['転生', `${s.rebirths}回`], ['実績', `${Object.keys(s.ach || {}).length} / ${ACH.length}`]];
        },
        season() { return SEASONS[seasonIdx()]; },
        seasonMul(v) { return v * (this.s.perks.seasons ? 2 : 1); },
        seedMult() { return 1 + this.s.seeds * 0.05; },
        achMult() { return 1 + Object.keys(this.s.ach || {}).length * 0.01; },
        globalMult() { let m = 1; for (const g of GLOBAL_UPS) if (g.mult && this.s.ups[g.id]) m *= g.mult; return m; },
        prodMult(i) { let m = 1; for (const ms of MILESTONES) if (this.s.ups[i + ':' + ms]) m *= 2; return m; },
        allMult() { return this.seedMult() * this.achMult() * this.globalMult() * (1 + this.seasonMul(this.season().prod)); },
        rpsOf(i) { return PRODUCERS[i].rps * this.s.owned[i] * this.prodMult(i) * this.allMult(); },
        rps() { let r = 0; for (let i = 0; i < PRODUCERS.length; i++) r += this.rpsOf(i); return r * (Date.now() < this.boost.until ? this.boost.mult : 1); },
        clickPower() {
            const base = (1 + this.s.clickUps) * Math.pow(2, Math.floor(this.s.clickUps / 5)) * this.seedMult() * this.achMult() * (this.s.perks.pray ? 3 : 1);
            return (base + this.rps() * 0.01 * Math.min(10, this.s.clickUps + 1)) * (1 + this.seasonMul(this.season().tap));
        },
        cost(i, n) { const p = PRODUCERS[i]; let c = 0; for (let k = 0; k < n; k++) c += p.cost * Math.pow(1.15, this.s.owned[i] + k); return Math.ceil(c * (this.s.perks.haggle ? 0.9 : 1)); },
        maxBuy(i) { let n = 0; while (n < 1000 && this.cost(i, n + 1) <= this.s.rice) n++; return n; },
        seedsAvailable() { return Math.floor(Math.sqrt(this.s.total / 1e8)); },
        upgrades() {
            const out = [];
            PRODUCERS.forEach((p, i) => MILESTONES.forEach(ms => { if (this.s.owned[i] >= ms && !this.s.ups[i + ':' + ms]) out.push({ id: i + ':' + ms, name: `${p.name} ×2`, desc: `${p.name}が${ms}人になった記念。力が2倍`, cost: p.cost * ms * 8 * Math.pow(2.5, MILESTONES.indexOf(ms)), icon: p.k }); }));
            for (const g of GLOBAL_UPS) if (!this.s.ups[g.id] && g.need(this.s)) out.push({ id: g.id, name: g.name, desc: g.desc, cost: g.cost, icon: null });
            const nc = this.s.clickUps + 1;
            out.push({ id: 'click', name: `タップの力アップ Lv${nc}`, desc: 'タップでとれるお米が増える（5段ごとに2倍）', cost: Math.ceil(50 * Math.pow(6, nc - 1)), icon: null });
            return out.sort((a, b) => a.cost - b.cost).slice(0, 12);
        },

        init() {
            const root = document.createElement('div');
            root.id = 'if-root'; root.className = 'mg-root'; root.hidden = true;
            root.innerHTML = `
                <div class="mg-top"><div class="mg-title">🌾 いなむー農園</div><div class="bg-top-btns"><button id="if-btn-help" title="遊び方">ℹ</button><button id="if-btn-close" title="ホームへ">🏠</button></div></div>
                <div id="if-scene-wrap"><canvas id="if-scene"></canvas>
                    <div id="if-hud"><div id="if-rice"></div><div id="if-rps"></div></div>
                    <div id="if-season"></div><div id="if-boost"></div>
                    <div id="if-tapnote">👆 田んぼをタップしてお米をとろう</div>
                </div>
                <div id="if-tabs"><button data-t="workers">👥 働き手</button><button data-t="ups">⬆ 強化</button><button data-t="seeds">🌱 種もみ</button><button data-t="ach">🏅 実績</button><button data-t="stats">📊 記録</button></div>
                <div id="if-panel"></div>
                <div id="if-golden" hidden></div>
                <div id="if-dialog" class="mg-dialog" hidden><div class="bg-panel" id="if-dialog-body"></div></div>`;
            document.body.appendChild(root);
            const $ = id => root.querySelector('#' + id);
            this.el = { root, scene: $('if-scene'), rice: $('if-rice'), rps: $('if-rps'), season: $('if-season'), boostEl: $('if-boost'), tapnote: $('if-tapnote'), tabs: $('if-tabs'), panel: $('if-panel'), golden: $('if-golden'), dialog: $('if-dialog'), dialogBody: $('if-dialog-body') };
            $('if-btn-close').onclick = () => this.close();
            $('if-btn-help').onclick = () => this.dialog('🌾 遊び方', '上の田んぼをタップしてお米をとろう。お米で「働き手」（ユニット）を雇うと、自動でお米が増えていく。\n\n働き手が10・25・50…人になると「強化」で力が2倍に。ときどき飛んでくるシークレットキメラをタップするとボーナス！\n\n季節は4分ごとに変わり、季節ごとにボーナスがある（春: 生産+10%、夏: タップ+50%、秋: 生産+25%、冬: タップ×2）。\n\nお米をたくさんとったら「転生」で最初からやり直し、種もみをもらう。使わない種もみ1つで生産+5%。種もみで「種もみの木」の力を覚えることもできる。\n\n実績1つで生産+1%。閉じている間も増える。', [['OK', () => {}]]);
            this.el.tabs.onclick = e => { const b = e.target.closest('button'); if (b) { this.tab = b.dataset.t; this.renderPanel(true); sfx('buy', { gap: 0 }); } };
            this.el.scene.addEventListener('pointerdown', e => { e.preventDefault(); this.tap(e.clientX, e.clientY); });
            this.el.golden.onclick = () => this.catchGolden();
            this.el.panel.addEventListener('click', e => {
                const it = e.target.closest('[data-buy]'); if (it) { this.buy(+it.dataset.buy); return; }
                const up = e.target.closest('[data-up]'); if (up) { this.buyUp(up.dataset.up); return; }
                const pk = e.target.closest('[data-perk]'); if (pk) { this.buyPerk(pk.dataset.perk); return; }
                const bn = e.target.closest('[data-n]'); if (bn) { this.buyN = +bn.dataset.n; this.renderPanel(true); return; }
                if (e.target.closest('#if-btn-rebirth')) this.askRebirth();
            });
            document.addEventListener('visibilitychange', () => { if (this.s) this.save(); });
            window.addEventListener('beforeunload', () => { if (this.s) this.save(); });
            window.addEventListener('resize', () => { if (this.isOpen()) this.layout(); });
            setInterval(() => { if (this.isOpen()) this.save(); }, 5000);
        },
        open() {
            if (!this.el.root) this.init();
            if (window.closeOtherGames) closeOtherGames(this);
            this.load();
            this.el.root.hidden = false;
            this.layout();
            const s = this.s;
            const cap = (s.perks.early ? 16 : 8) * 3600;
            const away = Math.min(cap, (Date.now() - (s.last || Date.now())) / 1000);
            if (away > 30) {
                const gain = this.rps() * away * (s.perks.barn ? 1 : 0.5);
                if (gain > 0) { this.earn(gain); this.dialog('おかえりなさい！', `いない間（${Math.floor(away / 3600)}時間${Math.floor(away % 3600 / 60)}分）に、働き手が 🌾${fmt(gain)} とってくれました。`, [['やった！', () => {}]]); }
            }
            this.lastSeason = seasonIdx();
            this.plants = null;
            this.renderPanel(true);
            this.nextGolden = Date.now() + this.goldenGap() * 0.5;
            this.last = performance.now();
            cancelAnimationFrame(this.raf);
            const loop = now => { this.raf = requestAnimationFrame(loop); const dt = Math.min(1, (now - this.last) / 1000); this.last = now; this.update(dt); this.draw(dt); };
            this.raf = requestAnimationFrame(loop);
        },
        close() { this.save(); cancelAnimationFrame(this.raf); this.raf = 0; if (this.el.root) this.el.root.hidden = true; if (window.Hub && Hub.current === 'farm') Hub.renderRecords(); },
        layout() {
            const c = this.el.scene, w = Math.min(window.innerWidth - 16, 1000), h = Math.round(Math.max(170, Math.min(300, w * 0.36)));
            const dpr = Math.min(2, window.devicePixelRatio || 1);
            c.style.width = w + 'px'; c.style.height = h + 'px'; c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
            this.W = w; this.H = h; this.dpr = dpr; this.plants = null;
        },
        earn(v) { this.s.rice += v; this.s.total += v; this.s.allTime += v; },
        goldenGap() { return (40000 + Math.random() * 60000) / (this.s.perks.eye ? 2 : 1) / (this.season().golden || 1); },

        update(dt) {
            const s = this.s;
            s.played = (s.played || 0) + dt;
            this.earn(this.rps() * dt);
            if (s.perks.auto) { this.autoT = (this.autoT || 0) + dt; while (this.autoT >= 0.2) { this.autoT -= 0.2; this.earn(this.clickPower()); s.clicks++; } }
            this.el.rice.textContent = `🌾 ${fmt(s.rice)}`;
            this.el.rps.textContent = `1秒に ${fmt(this.rps())}・タップ ${fmt(this.clickPower())}`;
            const se = this.season();
            this.el.season.textContent = `${se.icon} ${se.name}: ${se.desc}${s.perks.seasons ? '（×2）' : ''}`;
            this.el.boostEl.textContent = Date.now() < this.boost.until ? `✨ 生産×${this.boost.mult}（あと${Math.ceil((this.boost.until - Date.now()) / 1000)}秒）` : '';
            this.el.tapnote.style.opacity = s.clicks < 10 ? 1 : 0;
            if (seasonIdx() !== this.lastSeason) { this.lastSeason = seasonIdx(); sfx('season', { gap: 0 }); this.toast(`${se.icon} ${se.name}になった！ ${se.desc}`); this.plants = null; }
            if ((this._t = (this._t || 0) + dt) > 0.3) { this._t = 0; this.renderPanel(false); this.checkAch(); }
            // シークレットキメラが飛んでくる
            if (!this.golden && Date.now() > this.nextGolden) this.spawnGolden();
            if (this.golden) {
                const g = this.golden; g.t += dt;
                const r = this.el.scene.getBoundingClientRect();
                const x = r.left + (g.t / 11) * r.width, y = r.top + r.height * 0.25 + Math.sin(g.t * 2.2) * r.height * 0.15;
                this.el.golden.style.left = (x - 32) + 'px'; this.el.golden.style.top = (y - 32) + 'px';
                if (g.t > 11) { this.golden = null; this.el.golden.hidden = true; this.nextGolden = Date.now() + this.goldenGap(); }
            }
            for (const p of this.parts || []) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 400 * dt; p.life -= dt; }
            this.parts = (this.parts || []).filter(p => p.life > 0);
            for (const f of this.floats || []) { f.y -= 50 * dt; f.life -= dt; }
            this.floats = (this.floats || []).filter(f => f.life > 0);
            if (this.harvest > 0) this.harvest -= dt;
        },
        tap(cx, cy) {
            const v = this.clickPower();
            this.earn(v); this.s.clicks++;
            sfx('tap', { gap: 25 });
            const r = this.el.scene.getBoundingClientRect(), x = cx - r.left, y = cy - r.top;
            this.floats = this.floats || []; this.parts = this.parts || [];
            this.floats.push({ x, y, text: '+' + fmt(v), life: 0.9 });
            for (let i = 0; i < 6; i++) this.parts.push({ x, y, vx: (Math.random() - 0.5) * 220, vy: -150 - Math.random() * 200, life: 0.7, c: Math.random() < 0.5 ? '#fff6d0' : '#ffe08a' });
            this.harvest = 0.25; this.harvestX = x;
        },
        buy(i) {
            const n = this.buyN || Math.max(1, this.maxBuy(i));
            const c = this.cost(i, n);
            if (this.s.rice < c) { try { SoundManager.sfx('ui', 'error'); } catch (e) {} return; }
            this.s.rice -= c; this.s.owned[i] += n;
            sfx('buy', { gap: 0 });
            this.toastSmall(`${PRODUCERS[i].name} を ${n}人 雇った！`);
            this.renderPanel(true);
        },
        buyUp(id) {
            const u = this.upgrades().find(x => x.id === id);
            if (!u || this.s.rice < u.cost) { try { SoundManager.sfx('ui', 'error'); } catch (e) {} return; }
            this.s.rice -= u.cost;
            if (id === 'click') this.s.clickUps++; else this.s.ups[id] = true;
            sfx('upgrade', { gap: 0 });
            this.toastSmall(`⬆ ${u.name}`);
            this.renderPanel(true);
        },
        buyPerk(id) {
            const p = PERKS.find(x => x.id === id), s = this.s;
            if (!p || s.perks[id] || s.seeds < p.cost) { try { SoundManager.sfx('ui', 'error'); } catch (e) {} return; }
            s.seeds -= p.cost; s.spent = (s.spent || 0) + p.cost; s.perks[id] = true;
            sfx('upgrade', { gap: 0 }); this.toast(`🌱 「${p.name}」を覚えた！`);
            this.renderPanel(true);
        },
        checkAch() {
            const s = this.s;
            for (const [id, name, , test] of ACH) if (!s.ach[id] && test(s)) { s.ach[id] = Date.now(); this.toast(`🏅 実績「${name}」（生産+1%）`); }
        },
        spawnGolden() {
            const keys = typeof SECRET_CHIMERAS !== 'undefined' ? Object.values(SECRET_CHIMERAS).map(c => c.id) : [];
            const id = keys[Math.floor(Math.random() * keys.length)];
            const spr = typeof ASSETS !== 'undefined' && ASSETS[id];
            this.el.golden.innerHTML = '';
            if (spr) { const im = document.createElement('img'); im.src = spr.toDataURL(); this.el.golden.appendChild(im); } else this.el.golden.textContent = '✨';
            this.el.golden.hidden = false;
            this.golden = { t: 0 };
            sfx('golden', { gap: 0 });
        },
        catchGolden() {
            if (!this.golden) return;
            this.golden = null; this.el.golden.hidden = true;
            this.nextGolden = Date.now() + this.goldenGap();
            this.s.golden = (this.s.golden || 0) + 1;
            const sickle = this.s.ups.g_sickle ? 2 : 1;
            const roll = Math.random();
            if (roll < 0.4) { this.boost = { mult: 7 * sickle, until: Date.now() + 30000 }; this.toast(`✨ 30秒間、生産が${7 * sickle}倍！`); }
            else if (roll < 0.55) { this.boost = { mult: 3 * sickle, until: Date.now() + 60000 }; this.toast(`🌾 大豊作！ 60秒間、生産が${3 * sickle}倍！`); }
            else { const g = Math.max(this.rps() * 900, this.clickPower() * 50) * sickle; this.earn(g); this.toast(`✨ ボーナス 🌾${fmt(g)}！`); }
            sfx('catch', { gap: 0 });
        },
        toast(t) { const d = document.createElement('div'); d.className = 'if-toast'; d.textContent = t; this.el.root.appendChild(d); setTimeout(() => d.remove(), 2800); },
        toastSmall(t) { const d = document.createElement('div'); d.className = 'if-toast small'; d.textContent = t; this.el.root.appendChild(d); setTimeout(() => d.remove(), 1400); },
        askRebirth() {
            const s = this.s, sa = this.seedsAvailable(), earned = s.seeds + (s.spent || 0), gain = sa - earned;
            if (gain <= 0) return;
            this.dialog('🌱 転生しますか？', `お米・働き手・強化は最初にもどります（種もみの木・実績はそのまま）。\nそのかわり種もみが ${gain} 増えます。`, [['転生する', () => {
                const keep = { seeds: s.seeds + gain, spent: s.spent || 0, perks: s.perks, ach: s.ach, golden: s.golden, rebirths: s.rebirths + 1, allTime: s.allTime, clicks: s.clicks, played: s.played };
                this.s = Object.assign(fresh(), keep);
                if (this.s.perks.memory) { this.s.owned[0] = 10; this.s.owned[1] = 5; }
                this.save(); sfx('rebirth', { gap: 0 }); this.toast('🌱 生まれ変わった！'); this.renderPanel(true);
            }], ['やめる', () => {}]]);
        },
        dialog(title, text, buttons) {
            const body = this.el.dialogBody; body.innerHTML = '';
            const h = document.createElement('h3'); h.textContent = title;
            const p = document.createElement('p'); p.style.whiteSpace = 'pre-line'; p.style.textAlign = 'left'; p.textContent = text;
            const row = document.createElement('div'); row.className = 'bg-choice';
            buttons.forEach(([t, fn]) => { const b = document.createElement('button'); b.textContent = t; b.onclick = () => { this.el.dialog.hidden = true; fn(); }; row.appendChild(b); });
            body.append(h, p, row); this.el.dialog.hidden = false;
        },
        icon(k) {
            let spr = null;
            if (k === 'SECRET') { const c = typeof SECRET_CHIMERAS !== 'undefined' ? Object.values(SECRET_CHIMERAS)[0] : null; spr = c && typeof ASSETS !== 'undefined' && ASSETS[c.id]; }
            else spr = typeof ASSETS !== 'undefined' && ASSETS[k];
            return spr || null;
        },
        iconURL(k) { this._icons = this._icons || {}; if (this._icons[k]) return this._icons[k]; const s = this.icon(k); return s ? (this._icons[k] = s.toDataURL()) : ''; },

        // ---------------- 下の欄（タブ） ----------------
        renderPanel(full) {
            const s = this.s, P = this.el.panel;
            this.el.tabs.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.t === this.tab));
            const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
            if (this.tab === 'workers') {
                if (full || !P.querySelector('.if-shop')) {
                    P.innerHTML = '';
                    const bn = mk('div', 'if-buyn'); [[1, '×1'], [10, '×10'], [0, '最大']].forEach(([n, t]) => { const b = mk('button', n === this.buyN ? 'on' : '', t); b.dataset.n = n; bn.appendChild(b); }); P.appendChild(bn);
                    const shop = mk('div', 'if-shop');
                    PRODUCERS.forEach((p, i) => {
                        const b = mk('button', 'if-item'); b.dataset.buy = i;
                        const u = this.iconURL(p.k); if (u) { const im = document.createElement('img'); im.src = u; b.appendChild(im); }
                        const t = mk('div', 'if-item-text'); b.appendChild(t);
                        b.appendChild(mk('div', 'if-owned'));
                        shop.appendChild(b);
                    });
                    P.appendChild(shop);
                }
                let shownLocked = false;
                P.querySelectorAll('.if-item').forEach((b, i) => {
                    const p = PRODUCERS[i], n = this.buyN || Math.max(1, this.maxBuy(i)), c = this.cost(i, n);
                    const locked = s.owned[i] === 0 && i > 0 && s.owned[i - 1] === 0;
                    b.hidden = locked && shownLocked; if (locked) shownLocked = true;
                    b.classList.toggle('poor', s.rice < c);
                    const t = b.querySelector('.if-item-text'); t.innerHTML = '';
                    t.append(mk('b', '', locked ? '？？？' : p.name), document.createElement('br'), mk('span', 'if-item-desc', locked ? 'まだ見ぬ働き手' : p.desc), document.createElement('br'),
                        mk('span', 'if-item-cost', `🌾${fmt(c)}（×${n}）・1人 ${fmt(p.rps * this.prodMult(i) * this.allMult())}/秒`));
                    b.querySelector('.if-owned').textContent = s.owned[i];
                });
            } else if (this.tab === 'ups') {
                const ups = this.upgrades(), key = ups.map(u => u.id).join(',');
                if (full || key !== this._upKey) {
                    this._upKey = key; P.innerHTML = '';
                    const g = mk('div', 'if-ups');
                    ups.forEach(u => { const b = mk('button', 'if-up'); b.dataset.up = u.id; const ic = u.icon && this.iconURL(u.icon); if (ic) { const im = document.createElement('img'); im.src = ic; b.appendChild(im); } else b.appendChild(mk('span', 'if-up-ic', u.id === 'click' ? '👆' : '🏗')); const tx = mk('div', 'if-up-text'); tx.append(mk('b', '', u.name), mk('span', '', u.desc), mk('span', 'if-item-cost', `🌾${fmt(u.cost)}`)); b.appendChild(tx); g.appendChild(b); });
                    P.appendChild(g);
                }
                P.querySelectorAll('.if-up').forEach((b, k) => { const u = ups[k]; if (u) b.classList.toggle('poor', s.rice < u.cost); });
            } else if (this.tab === 'seeds') {
                const sa = this.seedsAvailable(), earned = s.seeds + (s.spent || 0), gain = Math.max(0, sa - earned);
                const key = `${s.seeds}:${gain}:${Object.keys(s.perks).length}`;
                if (full || key !== this._seedKey) {
                    this._seedKey = key; P.innerHTML = '';
                    const head = mk('div', 'if-seed-head');
                    head.append(mk('div', 'if-seed-big', `🌱 種もみ ${s.seeds}`), mk('div', '', `使わない種もみ1つで生産+5%（今 +${s.seeds * 5}%）・これまでにもらった種もみ ${earned}`));
                    const rb = mk('button', 'bg-big if-rebirth', gain > 0 ? `🌱 転生する（+${gain}）` : `転生するには、この回でもっとお米をとる（あと 🌾${fmt(Math.pow(earned + 1, 2) * 1e8 - s.total)}）`);
                    rb.id = 'if-btn-rebirth'; rb.disabled = gain <= 0;
                    P.append(head, rb, mk('div', 'if-sub', '🌳 種もみの木（種もみを使って、ずっと続く力を覚える）'));
                    const tree = mk('div', 'if-tree');
                    PERKS.forEach(p => { const b = mk('button', 'if-perk' + (s.perks[p.id] ? ' got' : s.seeds < p.cost ? ' poor' : '')); b.dataset.perk = p.id; b.append(mk('b', '', (s.perks[p.id] ? '✅ ' : '') + p.name), mk('span', '', p.desc), mk('span', 'if-item-cost', s.perks[p.id] ? '覚えた' : `🌱${p.cost}`)); tree.appendChild(b); });
                    P.appendChild(tree);
                }
            } else if (this.tab === 'ach') {
                const n = Object.keys(s.ach).length;
                if (full || n !== this._achN) {
                    this._achN = n; P.innerHTML = '';
                    P.appendChild(mk('div', 'if-sub', `🏅 実績 ${n}/${ACH.length}（1つで生産+1%、今 +${n}%）`));
                    const g = mk('div', 'if-achs');
                    ACH.forEach(([id, name, desc]) => { const d = mk('div', 'if-ach' + (s.ach[id] ? ' got' : '')); d.append(mk('b', '', (s.ach[id] ? '🏅 ' : '🔒 ') + name), mk('span', '', desc)); g.appendChild(d); });
                    P.appendChild(g);
                }
            } else if (this.tab === 'stats') {
                P.innerHTML = '';
                const rows = [['お米（これまでの合計）', fmt(s.allTime)], ['お米（この回）', fmt(s.total)], ['1秒に', fmt(this.rps())], ['タップ1回', fmt(this.clickPower())], ['タップした回数', s.clicks.toLocaleString()], ['働き手', `${totalOwned(s)}人`], ['シークレットキメラ', `${s.golden || 0}回つかまえた`], ['転生', `${s.rebirths}回`], ['遊んだ時間', `${Math.floor((s.played || 0) / 3600)}時間${Math.floor((s.played || 0) % 3600 / 60)}分`], ['生産の倍率', `×${this.allMult().toFixed(2)}`]];
                const g = mk('div', 'if-stats');
                rows.forEach(([a, b]) => { const r = mk('div', 'hub-rec'); r.append(mk('span', '', a), mk('b', '', b)); g.appendChild(r); });
                P.appendChild(g);
            }
        },

        // ---------------- 景色 ----------------
        draw(dt) {
            const c = this.el.scene, x = c.getContext('2d'), W = this.W, H = this.H, s = this.s, se = this.season();
            x.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
            const t = Date.now() / 1000, day = (t % 120) / 120;        // 2分で1日
            const sunUp = Math.sin(day * Math.PI * 2);                  // 1: 真昼, -1: 真夜中
            const dark = Math.max(0, Math.min(0.75, -sunUp * 0.9));
            // 空
            const g = x.createLinearGradient(0, 0, 0, H * 0.6);
            g.addColorStop(0, se.sky[0]); g.addColorStop(1, se.sky[1]);
            x.fillStyle = g; x.fillRect(0, 0, W, H);
            if (sunUp < 0.2 && sunUp > -0.2) { x.fillStyle = `rgba(255,140,60,${(0.2 - Math.abs(sunUp)) * 2})`; x.fillRect(0, 0, W, H * 0.6); }
            // 太陽と月
            const ang = day * Math.PI * 2 - Math.PI / 2;
            const sx = W / 2 + Math.cos(ang) * W * 0.42, sy = H * 0.62 - Math.sin(-ang) * 0 - Math.sin(day * Math.PI * 2) * H * 0.5;
            x.fillStyle = '#fff3b0'; x.beginPath(); x.arc(sx, sy, 16, 0, Math.PI * 2); x.fill();
            const mx = W / 2 - Math.cos(ang) * W * 0.42, my = H * 0.62 + Math.sin(day * Math.PI * 2) * H * 0.5;
            x.fillStyle = '#f5f3e7'; x.beginPath(); x.arc(mx, my, 12, 0, Math.PI * 2); x.fill();
            // 雲
            for (let i = 0; i < 4; i++) { const cx = ((t * (6 + i * 3) + i * 300) % (W + 200)) - 100, cy = H * (0.1 + i * 0.07); x.fillStyle = 'rgba(255,255,255,0.8)'; x.beginPath(); x.arc(cx, cy, 14, 0, Math.PI * 2); x.arc(cx + 16, cy - 6, 18, 0, Math.PI * 2); x.arc(cx + 34, cy, 13, 0, Math.PI * 2); x.fill(); }
            // 夜
            if (dark > 0) {
                x.fillStyle = `rgba(10,15,40,${dark})`; x.fillRect(0, 0, W, H);
                x.fillStyle = `rgba(255,255,255,${dark})`;
                for (let i = 0; i < 40; i++) { const px = (i * 97.3) % W, py = (i * 53.7) % (H * 0.5); if ((t * 2 + i) % 5 > 0.5) x.fillRect(px, py, 2, 2); }
            }
            // 山
            x.fillStyle = se.name === '冬' ? '#cdd9e6' : '#6f9e6a';
            x.beginPath(); x.moveTo(0, H * 0.55); for (let i = 0; i <= 8; i++) x.lineTo(i * W / 8, H * (0.42 + ((i * 37) % 10) / 70)); x.lineTo(W, H * 0.6); x.lineTo(0, H * 0.6); x.fill();
            // 地面
            x.fillStyle = se.ground; x.fillRect(0, H * 0.55, W, H * 0.45);
            x.fillStyle = 'rgba(80,140,200,0.55)'; x.fillRect(0, H * 0.62, W, H * 0.34); // 水を張った田んぼ
            // 稲（働き手が多いほど増える）
            const nPl = Math.min(90, 12 + Math.floor(Math.sqrt(totalOwned(s)) * 6));
            if (!this.plants || this.plants.length !== nPl) { this.plants = []; for (let i = 0; i < nPl; i++) this.plants.push({ x: (i + 0.5) / nPl * W + (Math.random() - 0.5) * 8, y: H * (0.66 + (i % 4) * 0.075) + Math.random() * 4, ph: Math.random() * 6, g: Math.random() }); }
            for (const p of this.plants) {
                const sway = Math.sin(t * 1.6 + p.ph) * 2 + (this.harvest > 0 ? Math.max(0, 1 - Math.abs(p.x - this.harvestX) / 120) * 6 : 0);
                const ripe = (Math.sin(t * 0.15 + p.ph) + 1) / 2;
                x.strokeStyle = se.leaf; x.lineWidth = 2;
                x.beginPath(); x.moveTo(p.x, p.y); x.quadraticCurveTo(p.x + sway * 0.5, p.y - 10, p.x + sway, p.y - 18); x.stroke();
                x.beginPath(); x.moveTo(p.x, p.y); x.quadraticCurveTo(p.x - 4, p.y - 8, p.x - 7 + sway * 0.5, p.y - 12); x.stroke();
                x.fillStyle = ripe > 0.5 ? '#f2c94c' : '#d9e87a';
                x.beginPath(); x.ellipse(p.x + sway + 1, p.y - 20, 2.4, 5, 0.3, 0, Math.PI * 2); x.fill();
            }
            // 働き手（種類ごとに最大3人、田んぼを歩く）
            x.imageSmoothingEnabled = false;
            let k = 0;
            PRODUCERS.forEach((p, i) => {
                const n = Math.min(3, s.owned[i]);
                const spr = this.icon(p.k);
                for (let j = 0; j < n; j++, k++) {
                    const speed = 18 + (k % 5) * 6, span = W - 60;
                    const pos = (t * speed + k * 137) % (span * 2), xx = 30 + (pos < span ? pos : span * 2 - pos), dir = pos < span ? 1 : -1;
                    const yy = H * (0.7 + (k % 3) * 0.08), bob = Math.abs(Math.sin(t * 6 + k)) * 3, size = i >= 7 ? 34 : 26;
                    x.fillStyle = 'rgba(0,0,0,0.2)'; x.beginPath(); x.ellipse(xx, yy + size * 0.45, size * 0.3, 4, 0, 0, Math.PI * 2); x.fill();
                    if (spr) { x.save(); x.translate(xx, yy - bob); x.scale(dir, 1); x.drawImage(spr, -size / 2, -size / 2, size, size); x.restore(); }
                }
            });
            if (dark > 0.3) { x.fillStyle = `rgba(255,220,120,${(dark - 0.3) * 0.5})`; for (let i = 0; i < 12; i++) { const fx = (i * 83 + t * 20) % W, fy = H * 0.6 + Math.sin(t + i) * 20 + (i % 3) * 20; x.beginPath(); x.arc(fx, fy, 2, 0, Math.PI * 2); x.fill(); } } // ホタル
            if (se.name === '冬') { x.fillStyle = 'rgba(255,255,255,0.85)'; for (let i = 0; i < 50; i++) { const fx = (i * 61 + Math.sin(t + i) * 20) % W, fy = (t * (20 + i % 10) + i * 40) % H; x.fillRect(fx, fy, 2, 2); } }
            if (se.name === '秋') { for (let i = 0; i < 10; i++) { const fx = (i * 113 + t * 30) % W, fy = (t * 25 + i * 70) % H; x.fillStyle = i % 2 ? '#e2733a' : '#f2c94c'; x.fillRect(fx, fy, 4, 3); } }
            if (se.name === '春') { for (let i = 0; i < 14; i++) { const fx = (i * 89 + t * 22) % W, fy = (t * 18 + i * 55) % H; x.fillStyle = '#ffc0d9'; x.fillRect(fx, fy, 3, 3); } }
            // タップのつぶ・数字
            for (const p of this.parts || []) { x.globalAlpha = Math.max(0, p.life * 1.5); x.fillStyle = p.c; x.beginPath(); x.ellipse(p.x, p.y, 2.5, 4, 0.5, 0, Math.PI * 2); x.fill(); }
            x.globalAlpha = 1; x.textAlign = 'center'; x.font = 'bold 18px sans-serif';
            for (const f of this.floats || []) { x.globalAlpha = Math.min(1, f.life * 2); x.lineWidth = 3; x.strokeStyle = 'rgba(0,0,0,0.6)'; x.strokeText(f.text, f.x, f.y); x.fillStyle = '#fff3b0'; x.fillText(f.text, f.x, f.y); }
            x.globalAlpha = 1;
        }
    };
    window.IdleFarm = IF;
})();
