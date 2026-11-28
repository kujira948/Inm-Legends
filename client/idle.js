// =====================================================================
// 🌾 いなむー農園（放置・育成ゲーム）
//   田んぼ（上の景色）をタップしてお米をとる → お米で働き手（ユニット）を雇うと、自動でお米が増える
//   景色: 昼と夜（2分でひとまわり）・四季（4分ごとに変わる。季節ごとにボーナス）・育つ稲・歩く働き手
//   強化: 働き手が10・25・50…人で力が2倍、タップの力、農園ぜんたいの強化
//   転生: お米をたくさんとったら最初からやり直し、種もみをもらう（使わない種もみ1つで生産+5%）
//          種もみで「種もみの木」の力を覚える（自動タップ・値引き・閉じている間の時間を長く…）
//   実績20個（1つで生産+1%）。閉じている間も増える（ふつうは8時間・半分の速さ）
//   🧪 研究所: 時間がたつと終わる研究（閉じている間も進む）。ずっと続く力
//   🤖 自動化: 働き手・強化を自動で買う、決めた数の種もみで自動で転生（転生の回数で使えるようになる）
//   🏆 チャレンジ: しばりのある回（今の回は取っておき、終わると戻る）。クリアでずっと続くごほうび
//   🌌 天地返し: 2段目の転生。種もみ・種もみの木も最初にもどるかわりに 🌾黄金の稲穂（使わない1つで生産+50%）、黄金の木で強い力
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
        ['seed1', '種もみ集め', '種もみを10', s => (s.seeds + (s.spent || 0)) >= 10], ['lab', '研究所の主', 'シークレット研究所を雇う', s => s.owned[9] >= 1],
        ['res1', '研究者', '研究のLvを合わせて10', s => Object.values(s.res || {}).reduce((a, b) => a + b, 0) >= 10], ['chal1', '挑戦者', 'チャレンジを1つクリア', s => Object.keys(s.chals || {}).length >= 1],
        ['chal5', '全部のりこえた', 'チャレンジを全部クリア', s => Object.keys(s.chals || {}).length >= 5], ['ten1', '天地返し', '天地返しをする', s => (s.tenchis || 0) >= 1]
    ];
    // 🧪 研究（Lvごとに時間がのびる。base 秒 × 1.7^Lv）
    const RESEARCH = [
        { id: 'prod', icon: '🌾', name: '品種改良', desc: '生産 +10%', max: 10, base: 60 },
        { id: 'tap', icon: '👆', name: '鎌をとぐ', desc: 'タップ +25%', max: 10, base: 45 },
        { id: 'cost', icon: '🏷', name: 'やとい方の工夫', desc: '働き手の値段 -2%', max: 10, base: 90 },
        { id: 'seed', icon: '🌱', name: '種もみの研究', desc: 'もらえる種もみ +5%', max: 10, base: 120 },
        { id: 'offline', icon: '🌙', name: '夜の見回り', desc: '閉じている間に増える時間 +1時間', max: 8, base: 100 },
        { id: 'golden', icon: '✨', name: 'キメラの研究', desc: 'シークレットキメラのボーナス +10%', max: 10, base: 80 }
    ];
    // 🏆 チャレンジ（goal: この回でとったお米）
    const CHALLENGES = [
        { id: 'c1', name: '田植えだけ', rule: '雇えるのは「田植えの稲」だけ', goal: 1e6, reward: 'タップの力 ×3' },
        { id: 'c2', name: '強化なし', rule: '「⬆ 強化」が買えない', goal: 1e8, reward: '生産 ×1.5' },
        { id: 'c3', name: '冷夏', rule: '生産が 1/10', goal: 1e8, reward: 'もらえる種もみ +25%' },
        { id: 'c4', name: '少数精鋭', rule: '働き手はどれも10人まで', goal: 1e7, reward: '働き手の値段 -5%' },
        { id: 'c5', name: '大急ぎ', rule: '15分以内に（時間切れで失敗）', goal: 1e9, reward: '研究の速さ ×1.5', limit: 900 }
    ];
    // 🌌 黄金の木（黄金の稲穂で覚える）
    const EPERKS = [
        { id: 'e_seed', name: '豊かな土', cost: 1, desc: 'もらえる種もみ ×2' },
        { id: 'e_keep', name: '受けつぐ知恵', cost: 2, desc: '天地返ししても、種もみの木を覚えたまま' },
        { id: 'e_cheap', name: '村の人気者', cost: 3, desc: '働き手の値段の上がり方がゆるくなる（1.15倍 → 1.13倍）' },
        { id: 'e_lab', name: '大研究所', cost: 4, desc: '研究の速さ ×2' },
        { id: 'e_gold', name: '黄金の田', cost: 5, desc: 'シークレットキメラのボーナス ×3' },
        { id: 'e_start', name: '開拓者', cost: 8, desc: '転生・天地返しのあと、お米 🌾100万 から始まる' }
    ];
    const RUN_KEYS = ['rice', 'total', 'owned', 'ups', 'clickUps'];
    // 🌟 スキルツリー（全部のゲームの実績・デイリーでもらえる🌟スターで覚える。転生・天地返しでも消えない）
    //   x, y: 木の中の場所（列・段）。req: 先に覚えるもの（どれか1つでよい: any）
    const TREE_KEY = 'inamu_idle_tree';
    const STREE = [
        { id: 'root', icon: '🌱', name: '農園の心得', cost: 10, desc: '生産 +10%', x: 3, y: 0, req: [] },
        { id: 'p1', icon: '🟫', name: '肥えた土', cost: 20, desc: '生産 +15%', x: 1, y: 1, req: ['root'] },
        { id: 't1', icon: '💪', name: '力強い手', cost: 20, desc: 'タップ +50%', x: 3, y: 1, req: ['root'] },
        { id: 'u1', icon: '🏷', name: '値切り名人', cost: 20, desc: '働き手の値段 -5%', x: 5, y: 1, req: ['root'] },
        { id: 'p2', icon: '🌾', name: '新しい品種', cost: 40, desc: '生産 +25%', x: 0, y: 2, req: ['p1'] },
        { id: 'p3', icon: '🤝', name: '働き手の連携', cost: 50, desc: '雇っている働き手の種類1つにつき生産 +3%', x: 2, y: 2, req: ['p1'] },
        { id: 't2', icon: '👆', name: '連打の極意', cost: 40, desc: '自動で1秒に2回タップ', x: 3, y: 2, req: ['t1'] },
        { id: 'u2', icon: '🌙', name: '夜ふかし', cost: 40, desc: '閉じている間に増える時間 +4時間', x: 4, y: 2, req: ['u1'] },
        { id: 'u3', icon: '🦄', name: 'キメラの好物', cost: 60, desc: 'シークレットキメラが1.5倍よく来る', x: 6, y: 2, req: ['u1'] },
        { id: 's1', icon: '🌰', name: '種もみ倉庫', cost: 100, desc: '転生でもらえる種もみ +20%', x: 0, y: 3, req: ['p2'] },
        { id: 'p4', icon: '🌍', name: '豊穣の大地', cost: 150, desc: '生産 ×1.5', x: 1.5, y: 3, req: ['p2', 'p3'], any: true },
        { id: 't3', icon: '🔱', name: '黄金の鎌', cost: 80, desc: 'タップ ×2', x: 3, y: 3, req: ['t2'] },
        { id: 'u4', icon: '🔬', name: '研究熱心', cost: 80, desc: '研究の速さ ×1.5', x: 5, y: 3, req: ['u2', 'u3'], any: true },
        { id: 's2', icon: '✨', name: '稲穂の輝き', cost: 200, desc: '黄金の稲穂1つの力 +50% → +75%', x: 0, y: 4, req: ['s1'] },
        { id: 'top', icon: '👑', name: 'いなむーの加護', cost: 300, desc: '生産・タップ ×2', x: 3, y: 4.6, req: ['p4', 't3', 'u4'] }
    ];
    const treeHas = id => { try { return !!(JSON.parse(localStorage.getItem(TREE_KEY) || '{}')[id]); } catch (e) { return false; } };
    const UNITS = [[1e44, '載'], [1e40, '正'], [1e36, '澗'], [1e32, '溝'], [1e28, '穣'], [1e24, '𥝱'], [1e20, '垓'], [1e16, '京'], [1e12, '兆'], [1e8, '億'], [1e4, '万']];
    function fmt(n) {
        if (!isFinite(n)) return '∞';
        if (n < 1e4) return n < 10 ? (Math.round(n * 10) / 10).toLocaleString() : Math.floor(n).toLocaleString();
        if (n >= 1e48) return n.toExponential(2);
        for (const [v, u] of UNITS) if (n >= v) { const x = n / v; return (x < 100 ? x.toFixed(2) : x < 1000 ? x.toFixed(1) : Math.floor(x).toLocaleString()) + u; }
        return String(Math.floor(n));
    }
    function totalOwned(s) { return s.owned.reduce((a, b) => a + b, 0); }
    function fresh(seeds) { return { rice: 0, total: 0, allTime: 0, clicks: 0, owned: PRODUCERS.map(() => 0), ups: {}, clickUps: 0, seeds: seeds || 0, spent: 0, perks: {}, ach: {}, golden: 0, rebirths: 0, played: 0, last: Date.now(), started: Date.now(), res: {}, resCur: null, chals: {}, chal: null, chalT: 0, chalSave: null, auto: { buy: false, ups: false, reb: false, rebN: 10 }, ears: 0, earsSpent: 0, eperks: {}, tenchis: 0, seen: {} }; }
    const seasonIdx = () => Math.floor(Date.now() / (4 * 60 * 1000)) % 4;

    const IF = {
        el: {}, raf: 0, s: null, buyN: 1, boost: { mult: 1, until: 0 }, golden: null, tab: 'workers',
        isOpen() { return !!(this.el.root && !this.el.root.hidden); },
        activityKey() { return 'idle'; },
        load() {
            try { const d = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); if (d && Array.isArray(d.owned)) { const f = fresh(); this.s = Object.assign(f, d); while (this.s.owned.length < PRODUCERS.length) this.s.owned.push(0); this.s.perks = this.s.perks || {}; this.s.ach = this.s.ach || {}; this.s.auto = Object.assign(f.auto, d.auto || {}); return; } } catch (e) {}
            this.s = fresh();
        },
        save() { if (!this.s) return; this.s.last = Date.now(); try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.s)); } catch (e) {} },
        homeRecords() {
            if (!this.s) this.load();
            const s = this.s;
            return [['お米（これまで）', fmt(s.allTime)], ['1秒に', fmt(this.rps())], ['働き手', `${totalOwned(s)}人`], ['種もみ', `${s.seeds}（使った ${s.spent || 0}）`], ['転生', `${s.rebirths}回`], ...(s.tenchis ? [['🌌 天地返し', `${s.tenchis}回・稲穂 ${s.ears}`]] : []), ['🧪 研究', `Lv ${Object.values(s.res || {}).reduce((a, b) => a + b, 0)}`], ['🏆 チャレンジ', `${Object.keys(s.chals || {}).length} / ${CHALLENGES.length}`], ['実績', `${Object.keys(s.ach || {}).length} / ${ACH.length}`]];
        },
        season() { return SEASONS[seasonIdx()]; },
        seasonMul(v) { return v * (this.s.perks.seasons ? 2 : 1); },
        seedMult() { return 1 + this.s.seeds * 0.05; },
        achMult() { return 1 + Object.keys(this.s.ach || {}).length * 0.01; },
        globalMult() { let m = 1; for (const g of GLOBAL_UPS) if (g.mult && this.s.ups[g.id]) m *= g.mult; return m; },
        prodMult(i) { let m = 1; for (const ms of MILESTONES) if (this.s.ups[i + ':' + ms]) m *= 2; return m; },
        rl(id) { return (this.s.res || {})[id] || 0; },
        tree(id) { if (!this._tree) { try { this._tree = JSON.parse(localStorage.getItem(TREE_KEY) || '{}'); } catch (e) { this._tree = {}; } } return !!this._tree[id]; },
        treeProd() { let m = 1; if (this.tree('root')) m *= 1.1; if (this.tree('p1')) m *= 1.15; if (this.tree('p2')) m *= 1.25; if (this.tree('p3')) m *= 1 + 0.03 * this.s.owned.filter(n => n > 0).length; if (this.tree('p4')) m *= 1.5; if (this.tree('top')) m *= 2; return m; },
        earMult() { return 1 + (this.s.ears || 0) * (this.tree('s2') ? 0.75 : 0.5); },
        allMult() { return this.seedMult() * this.achMult() * this.globalMult() * this.earMult() * (1 + 0.1 * this.rl('prod')) * (this.s.chals.c2 ? 1.5 : 1) * (this.s.chal === 'c3' ? 0.1 : 1) * this.treeProd() * (1 + this.seasonMul(this.season().prod)); },
        goldenMult() { return (this.s.ups.g_sickle ? 2 : 1) * (1 + 0.1 * this.rl('golden')) * (this.s.eperks.e_gold ? 3 : 1); },
        labSpeed() { return (this.s.eperks.e_lab ? 2 : 1) * (this.s.chals.c5 ? 1.5 : 1) * (this.tree('u4') ? 1.5 : 1); },
        resTime(r) { return r.base * Math.pow(1.7, this.rl(r.id)) / this.labSpeed(); },
        canHire(i) { const c = this.s.chal; if (c === 'c1' && i > 0) return false; if (c === 'c4' && this.s.owned[i] >= 10) return false; return true; },
        unlocked(t) {
            const s = this.s;
            if (t === 'lab') return s.allTime >= 1e6 || s.rebirths > 0 || (s.tenchis || 0) > 0;
            if (t === 'auto') return s.rebirths >= 1 || (s.tenchis || 0) > 0;
            if (t === 'chal' || t === 'tenchi') return s.rebirths >= 3 || (s.tenchis || 0) > 0;
            return true;
        },
        earsAvailable() { const e = s => s.seeds + (s.spent || 0); return Math.floor(Math.pow(e(this.s) / 20, 0.7)); },
        rpsOf(i) { return PRODUCERS[i].rps * this.s.owned[i] * this.prodMult(i) * this.allMult(); },
        rps() { let r = 0; for (let i = 0; i < PRODUCERS.length; i++) r += this.rpsOf(i); return r * (Date.now() < this.boost.until ? this.boost.mult : 1); },
        clickPower() {
            const base = (1 + this.s.clickUps) * Math.pow(2, Math.floor(this.s.clickUps / 5)) * this.seedMult() * this.achMult() * this.earMult() * (this.s.perks.pray ? 3 : 1) * (this.s.chals.c1 ? 3 : 1) * (1 + 0.25 * this.rl('tap')) * (this.tree('t1') ? 1.5 : 1) * (this.tree('t3') ? 2 : 1) * (this.tree('top') ? 2 : 1);
            return (base + this.rps() * 0.01 * Math.min(10, this.s.clickUps + 1)) * (1 + this.seasonMul(this.season().tap));
        },
        cost(i, n) { const p = PRODUCERS[i], gr = this.s.eperks.e_cheap ? 1.13 : 1.15; let c = 0; for (let k = 0; k < n; k++) c += p.cost * Math.pow(gr, this.s.owned[i] + k); return Math.ceil(c * (this.s.perks.haggle ? 0.9 : 1) * (1 - 0.02 * this.rl('cost')) * (this.s.chals.c4 ? 0.95 : 1) * (this.tree('u1') ? 0.95 : 1)); },
        maxBuy(i) { let n = 0; const cap = this.s.chal === 'c4' ? Math.max(0, 10 - this.s.owned[i]) : 1000; while (n < cap && this.cost(i, n + 1) <= this.s.rice) n++; return n; },
        seedsAvailable() { if (this.s.chal) return 0; return Math.floor(Math.sqrt(this.s.total / 1e8) * (this.s.eperks.e_seed ? 2 : 1) * (1 + 0.05 * this.rl('seed')) * (this.s.chals.c3 ? 1.25 : 1) * (this.tree('s1') ? 1.2 : 1)); },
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
                    <div id="if-season"></div><div id="if-boost"></div><div id="if-chalbar" hidden></div>
                    <div id="if-tapnote">👆 田んぼをタップしてお米をとろう</div>
                </div>
                <div id="if-tabs"><button data-t="workers">👥 働き手</button><button data-t="ups">⬆ 強化</button><button data-t="tree">🌟 スキル</button><button data-t="seeds">🌱 種もみ</button><button data-t="lab">🧪 研究</button><button data-t="auto">🤖 自動</button><button data-t="chal">🏆 挑戦</button><button data-t="tenchi">🌌 天地返し</button><button data-t="ach">🏅 実績</button><button data-t="stats">📊 記録</button></div>
                <div id="if-panel"></div>
                <div id="if-golden" hidden></div>
                <div id="if-dialog" class="mg-dialog" hidden><div class="bg-panel" id="if-dialog-body"></div></div>`;
            document.body.appendChild(root);
            const $ = id => root.querySelector('#' + id);
            this.el = { root, scene: $('if-scene'), rice: $('if-rice'), rps: $('if-rps'), season: $('if-season'), boostEl: $('if-boost'), tapnote: $('if-tapnote'), tabs: $('if-tabs'), panel: $('if-panel'), chalbar: $('if-chalbar'), golden: $('if-golden'), dialog: $('if-dialog'), dialogBody: $('if-dialog-body') };
            $('if-btn-close').onclick = () => this.close();
            $('if-btn-help').onclick = () => this.dialog('🌾 遊び方', '上の田んぼをタップしてお米をとろう。お米で「働き手」（ユニット）を雇うと、自動でお米が増えていく。\n\n働き手が10・25・50…人になると「強化」で力が2倍に。ときどき飛んでくるシークレットキメラをタップするとボーナス！\n\n季節は4分ごとに変わり、季節ごとにボーナスがある（春: 生産+10%、夏: タップ+50%、秋: 生産+25%、冬: タップ×2）。\n\nお米をたくさんとったら「転生」で最初からやり直し、種もみをもらう。使わない種もみ1つで生産+5%。種もみで「種もみの木」の力を覚えることもできる。\n\n実績1つで生産+1%。閉じている間も増える。\n\n🧪 研究: 時間がたつと終わって、ずっと続く力になる（閉じていても進む）。\n🤖 自動: 転生すると使える。働き手や強化を自動で買い、決めた数の種もみで自動で転生。\n🏆 チャレンジ: しばりのある回。今の農園は取っておかれ、終わるともどる。クリアでずっと続くごほうび。\n🌌 天地返し: 種もみをたくさん集めたら、種もみも最初にもどして 🌾黄金の稲穂 をもらう。使わない稲穂1つで生産+50%、黄金の木で強い力。', [['OK', () => {}]]);
            this.el.tabs.onclick = e => { const b = e.target.closest('button'); if (b) { this.tab = b.dataset.t; b.classList.remove('if-new'); this.renderPanel(true); sfx('buy', { gap: 0 }); } };
            this.el.scene.addEventListener('pointerdown', e => { e.preventDefault(); this.tap(e.clientX, e.clientY); });
            this.el.golden.onclick = () => this.catchGolden();
            this.el.panel.addEventListener('click', e => {
                const it = e.target.closest('[data-buy]'); if (it) { this.buy(+it.dataset.buy); return; }
                const up = e.target.closest('[data-up]'); if (up) { this.buyUp(up.dataset.up); return; }
                const pk = e.target.closest('[data-perk]'); if (pk) { this.buyPerk(pk.dataset.perk); return; }
                const bn = e.target.closest('[data-n]'); if (bn) { this.buyN = +bn.dataset.n; this.renderPanel(true); return; }
                const rs = e.target.closest('[data-res]'); if (rs) { this.startResearch(rs.dataset.res); return; }
                const au = e.target.closest('[data-auto]'); if (au) { this.toggleAuto(au.dataset.auto); return; }
                const rn = e.target.closest('[data-rebn]'); if (rn) { this.s.auto.rebN = Math.max(1, Math.round(this.s.auto.rebN * (+rn.dataset.rebn))); sfx('buy', { gap: 0 }); this.renderPanel(true); return; }
                const ch = e.target.closest('[data-chal]'); if (ch) { this.askChallenge(ch.dataset.chal); return; }
                const ep = e.target.closest('[data-eperk]'); if (ep) { this.buyEPerk(ep.dataset.eperk); return; }
                const tn = e.target.closest('[data-tree]'); if (tn) { this.buyTree(tn.dataset.tree); return; }
                if (e.target.closest('#if-btn-chalquit')) { this.dialog('チャレンジをやめますか？', 'この回の前の農園にもどります（チャレンジのごほうびはもらえません）。', [['やめる', () => this.endChallenge(false)], ['続ける', () => {}]]); return; }
                if (e.target.closest('#if-btn-tenchi')) { this.askTenchi(); return; }
                if (e.target.closest('#if-btn-rebirth')) this.askRebirth();
            });
            this.el.chalbar.addEventListener('click', e => { if (e.target.closest('button')) { this.tab = 'chal'; this.renderPanel(true); } });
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
            const cap = ((s.perks.early ? 16 : 8) + this.rl('offline') + (this.tree('u2') ? 4 : 0)) * 3600;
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
        goldenGap() { return (40000 + Math.random() * 60000) / (this.s.perks.eye ? 2 : 1) / (this.tree('u3') ? 1.5 : 1) / (this.season().golden || 1); },

        update(dt) {
            const s = this.s;
            s.played = (s.played || 0) + dt;
            this.earn(this.rps() * dt);
            if (s.perks.auto) { this.autoT = (this.autoT || 0) + dt; while (this.autoT >= 0.2) { this.autoT -= 0.2; this.earn(this.clickPower()); s.clicks++; } }
            if (this.tree('t2')) { this.autoT2 = (this.autoT2 || 0) + dt; while (this.autoT2 >= 0.5) { this.autoT2 -= 0.5; this.earn(this.clickPower()); } }
            this.el.rice.textContent = `🌾 ${fmt(s.rice)}`;
            this.el.rps.textContent = `1秒に ${fmt(this.rps())}・タップ ${fmt(this.clickPower())}`;
            const se = this.season();
            this.el.season.textContent = `${se.icon} ${se.name}: ${se.desc}${s.perks.seasons ? '（×2）' : ''}`;
            this.el.boostEl.textContent = Date.now() < this.boost.until ? `✨ 生産×${this.boost.mult}（あと${Math.ceil((this.boost.until - Date.now()) / 1000)}秒）` : '';
            this.el.tapnote.style.opacity = s.clicks < 10 ? 1 : 0;
            if (seasonIdx() !== this.lastSeason) { this.lastSeason = seasonIdx(); sfx('season', { gap: 0 }); this.toast(`${se.icon} ${se.name}になった！ ${se.desc}`); this.plants = null; }
            if ((this._t = (this._t || 0) + dt) > 0.3) { this._t = 0; this.tick(); this.renderPanel(false); this.checkAch(); }
            if (s.chal) s.chalT = (s.chalT || 0) + dt;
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
            if (window.Meta) Meta.emit('farm', 'tap', { n: 1 });
            sfx('tap', { gap: 25 });
            const r = this.el.scene.getBoundingClientRect(), x = cx - r.left, y = cy - r.top;
            this.floats = this.floats || []; this.parts = this.parts || [];
            this.floats.push({ x, y, text: '+' + fmt(v), life: 0.9 });
            for (let i = 0; i < 6; i++) this.parts.push({ x, y, vx: (Math.random() - 0.5) * 220, vy: -150 - Math.random() * 200, life: 0.7, c: Math.random() < 0.5 ? '#fff6d0' : '#ffe08a' });
            this.harvest = 0.25; this.harvestX = x;
        },
        buy(i) {
            if (!this.canHire(i)) { try { SoundManager.sfx('ui', 'error'); } catch (e) {} this.toastSmall(this.s.chal === 'c1' ? '🏆 チャレンジ中: 田植えの稲だけ' : '🏆 チャレンジ中: 10人まで'); return; }
            let n = this.buyN || Math.max(1, this.maxBuy(i));
            if (this.s.chal === 'c4') n = Math.min(n, 10 - this.s.owned[i]);
            const c = this.cost(i, n);
            if (this.s.rice < c) { try { SoundManager.sfx('ui', 'error'); } catch (e) {} return; }
            this.s.rice -= c; this.s.owned[i] += n;
            if (window.Meta) Meta.emit('farm', 'buy', { n });
            sfx('buy', { gap: 0 });
            this.toastSmall(`${PRODUCERS[i].name} を ${n}人 雇った！`);
            this.renderPanel(true);
        },
        buyUp(id) {
            const u = this.upgrades().find(x => x.id === id);
            if (this.s.chal === 'c2') { this.toastSmall('🏆 チャレンジ中: 強化は買えません'); try { SoundManager.sfx('ui', 'error'); } catch (e) {} return; }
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
        // 0.3秒ごと: 研究・自動化・チャレンジ・新しく使えるようになったもの
        tick() {
            const s = this.s;
            if (s.resCur && Date.now() >= s.resCur.end) {
                const r = RESEARCH.find(x => x.id === s.resCur.id);
                s.res[s.resCur.id] = (s.res[s.resCur.id] || 0) + 1; s.resCur = null;
                if (r) { sfx('upgrade', { gap: 0 }); this.toast(`🧪 研究完了！「${r.name}」Lv${s.res[r.id]}（${r.desc}）`); }
                this.renderPanel(true);
            }
            if (this.unlocked('auto')) {
                let bought = false;
                if (s.auto.buy) for (let i = PRODUCERS.length - 1; i >= 0; i--) {
                    const locked = s.owned[i] === 0 && i > 0 && s.owned[i - 1] === 0;
                    if (locked) continue;
                    let k = 0; while (k < 50 && this.canHire(i) && this.cost(i, 1) <= s.rice) { s.rice -= this.cost(i, 1); s.owned[i]++; k++; bought = true; }
                }
                if (s.auto.ups && s.chal !== 'c2') for (const u of this.upgrades()) if (u.cost <= s.rice) { s.rice -= u.cost; if (u.id === 'click') s.clickUps++; else s.ups[u.id] = true; bought = true; }
                if (bought && this.tab !== 'workers') this._upKey = null;
                if (s.auto.reb && !s.chal) { const gain = this.seedsAvailable() - (s.seeds + (s.spent || 0)); if (gain >= s.auto.rebN) this.doRebirth(gain, true); }
            }
            if (s.chal) {
                const c = CHALLENGES.find(x => x.id === s.chal);
                const bar = this.el.chalbar; bar.hidden = false;
                bar.innerHTML = '';
                const t = document.createElement('span'); t.textContent = `🏆 ${c.name}: 🌾${fmt(s.total)} / ${fmt(c.goal)}${c.limit ? `・のこり ${Math.max(0, Math.ceil(c.limit - s.chalT))}秒` : ''}`;
                const b = document.createElement('button'); b.textContent = 'ℹ';
                bar.append(t, b);
                if (s.total >= c.goal) this.endChallenge(true);
                else if (c.limit && s.chalT >= c.limit) this.endChallenge(false, '⏰ 時間切れ…');
            } else this.el.chalbar.hidden = true;
            s.seen = s.seen || {};
            const news = [];
            for (const [t, name] of [['lab', '🧪 研究所'], ['auto', '🤖 自動化'], ['chal', '🏆 チャレンジ'], ['tenchi', '🌌 天地返し']]) {
                const ok = this.unlocked(t);
                const btn = this.el.tabs.querySelector(`[data-t="${t}"]`); if (btn) btn.hidden = !ok;
                if (ok && !s.seen[t]) { s.seen[t] = 1; news.push(name); if (btn) btn.classList.add('if-new'); }
            }
            if (news.length) { this.toast(`🔓 ${news.join('・')} が使えるようになった！`); sfx('golden', { gap: 0 }); }
        },
        startResearch(id) {
            const s = this.s, r = RESEARCH.find(x => x.id === id);
            if (!r || s.resCur || this.rl(id) >= r.max) { try { SoundManager.sfx('ui', 'error'); } catch (e) {} return; }
            s.resCur = { id, end: Date.now() + this.resTime(r) * 1000, dur: this.resTime(r) };
            sfx('buy', { gap: 0 }); this.save(); this.renderPanel(true);
        },
        toggleAuto(k) { this.s.auto[k] = !this.s.auto[k]; sfx('buy', { gap: 0 }); this.renderPanel(true); },
        askChallenge(id) {
            const c = CHALLENGES.find(x => x.id === id), s = this.s;
            if (!c || s.chal) return;
            this.dialog(`🏆 ${c.name}`, `しばり: ${c.rule}
めあて: この回で 🌾${fmt(c.goal)} とる
ごほうび: ${c.reward}（ずっと）

今の農園（お米・働き手・強化）は取っておかれ、終わるともどります。チャレンジ中は転生できません。`, [['はじめる', () => {
                s.chalSave = JSON.parse(JSON.stringify(RUN_KEYS.reduce((o, k) => (o[k] = s[k], o), {})));
                const f = fresh(); RUN_KEYS.forEach(k => { s[k] = f[k]; });
                s.chal = id; s.chalT = 0;
                sfx('season', { gap: 0 }); this.toast(`🏆 チャレンジ「${c.name}」スタート！`); this.save(); this.renderPanel(true);
            }], ['やめる', () => {}]]);
        },
        endChallenge(win, why) {
            const s = this.s, c = CHALLENGES.find(x => x.id === s.chal);
            if (!c) return;
            const first = win && !s.chals[c.id];
            if (win) s.chals[c.id] = Date.now();
            if (s.chalSave) RUN_KEYS.forEach(k => { if (s.chalSave[k] !== undefined) s[k] = s.chalSave[k]; });
            s.chal = null; s.chalSave = null; s.chalT = 0; this.el.chalbar.hidden = true;
            this.save(); this.renderPanel(true);
            if (win) { sfx('rebirth', { gap: 0 }); this.dialog(`🏆 チャレンジクリア！`, `「${c.name}」をのりこえた！
${first ? `ごほうび: ${c.reward}（ずっと）` : '（ごほうびはもうもらっています）'}

前の農園にもどりました。`, [['やった！', () => {}]]); }
            else this.toast(`${why || '🏆 チャレンジをやめた'}。前の農園にもどりました`);
        },
        treeCan(n) { return !this.tree(n.id) && (!n.req.length || (n.any ? n.req.some(r => this.tree(r)) : n.req.every(r => this.tree(r)))); },
        buyTree(id) {
            const n = STREE.find(x => x.id === id);
            if (!n || !this.treeCan(n)) { try { SoundManager.sfx('ui', 'error'); } catch (e) {} return; }
            if (!window.Meta || !Meta.spend(n.cost)) { try { SoundManager.sfx('ui', 'error'); } catch (e) {} this.toastSmall('🌟 スターが足りません（どのゲームでも、実績・デイリーでもらえる）'); return; }
            this._tree = null; const t = (() => { try { return JSON.parse(localStorage.getItem(TREE_KEY) || '{}'); } catch (e) { return {}; } })(); t[id] = Date.now();
            try { localStorage.setItem(TREE_KEY, JSON.stringify(t)); } catch (e) {}
            this._tree = null;
            sfx('upgrade', { gap: 0 }); this.toast(`🌟 「${n.name}」を覚えた！（${n.desc}）`); this.flash = 0.6;
            this.renderPanel(true);
        },
        buyEPerk(id) {
            const p = EPERKS.find(x => x.id === id), s = this.s;
            if (!p || s.eperks[id] || s.ears < p.cost) { try { SoundManager.sfx('ui', 'error'); } catch (e) {} return; }
            s.ears -= p.cost; s.earsSpent = (s.earsSpent || 0) + p.cost; s.eperks[id] = true;
            sfx('upgrade', { gap: 0 }); this.toast(`🌌 「${p.name}」を覚えた！`); this.renderPanel(true);
        },
        askTenchi() {
            const s = this.s, gain = this.earsAvailable();
            if (gain <= 0 || s.chal) return;
            this.dialog('🌌 天地返しをしますか？', `お米・働き手・強化に加えて、種もみ・種もみの木${s.eperks.e_keep ? '（「受けつぐ知恵」で、木は残る）' : ''}・転生も最初にもどります。
研究・チャレンジ・自動化・実績はそのまま。

そのかわり 🌾黄金の稲穂 が ${gain} 増えます（使わない稲穂1つで生産+50%）。`, [['天地返し！', () => {
                const keep = { ears: s.ears + gain, earsSpent: s.earsSpent || 0, eperks: s.eperks, tenchis: (s.tenchis || 0) + 1, ach: s.ach, golden: s.golden, rebirths: s.rebirths, allTime: s.allTime, clicks: s.clicks, played: s.played, res: s.res, resCur: s.resCur, chals: s.chals, auto: s.auto, seen: s.seen, perks: s.eperks.e_keep ? s.perks : {} };
                this.s = Object.assign(fresh(), keep);
                if (this.s.perks.memory) { this.s.owned[0] = 10; this.s.owned[1] = 5; }
                if (this.s.eperks.e_start) this.s.rice = 1e6;
                this.save(); sfx('rebirth', { gap: 0 }); this.flash = 1.5; this.toast('🌌 天と地がひっくり返った！ 黄金の稲穂を手に入れた'); if (window.Meta) Meta.emit('farm', 'tenchi', {}); this.renderPanel(true);
            }], ['やめる', () => {}]]);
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
            if (window.Meta) Meta.emit('farm', 'golden', {});
            const sickle = Math.round(this.goldenMult() * 10) / 10;
            const roll = Math.random();
            if (roll < 0.4) { this.boost = { mult: 7 * sickle, until: Date.now() + 30000 }; this.toast(`✨ 30秒間、生産が${7 * sickle}倍！`); }
            else if (roll < 0.55) { this.boost = { mult: 3 * sickle, until: Date.now() + 60000 }; this.toast(`🌾 大豊作！ 60秒間、生産が${3 * sickle}倍！`); }
            else { const g = Math.max(this.rps() * 900, this.clickPower() * 50) * sickle; this.earn(g); this.toast(`✨ ボーナス 🌾${fmt(g)}！`); }
            sfx('catch', { gap: 0 });
        },
        // 大きなお知らせは1つずつ順番に（重ならないように）
        toast(t) { (this._tq = this._tq || []).push(t); if (!this._tqBusy) this.nextToast(); },
        nextToast() {
            const t = this._tq.shift();
            if (t === undefined) { this._tqBusy = false; return; }
            this._tqBusy = true;
            const d = document.createElement('div'); d.className = 'if-toast'; d.textContent = t; this.el.root.appendChild(d);
            setTimeout(() => { d.remove(); this.nextToast(); }, this._tq.length ? 1300 : 2800);
        },
        toastSmall(t) { const d = document.createElement('div'); d.className = 'if-toast small'; d.textContent = t; this.el.root.appendChild(d); setTimeout(() => d.remove(), 1400); },
        askRebirth() {
            const s = this.s, sa = this.seedsAvailable(), earned = s.seeds + (s.spent || 0), gain = sa - earned;
            if (gain <= 0) return;
            this.dialog('🌱 転生しますか？', `お米・働き手・強化は最初にもどります（種もみの木・実績はそのまま）。\nそのかわり種もみが ${gain} 増えます。`, [['転生する', () => this.doRebirth(gain)], ['やめる', () => {}]]);
        },
        doRebirth(gain, auto) {
            const s = this.s;
            if (gain <= 0 || s.chal) return;
            const keep = { seeds: s.seeds + gain, spent: s.spent || 0, perks: s.perks, ach: s.ach, golden: s.golden, rebirths: s.rebirths + 1, allTime: s.allTime, clicks: s.clicks, played: s.played, res: s.res, resCur: s.resCur, chals: s.chals, auto: s.auto, ears: s.ears, earsSpent: s.earsSpent, eperks: s.eperks, tenchis: s.tenchis, seen: s.seen };
            this.s = Object.assign(fresh(), keep);
            if (this.s.perks.memory) { this.s.owned[0] = 10; this.s.owned[1] = 5; }
            if (this.s.eperks.e_start) this.s.rice = 1e6;
            this.save(); sfx('rebirth', { gap: 0 }); this.flash = 0.8; if (window.Meta) Meta.emit('farm', 'rebirth', {});
            if (auto) this.toastSmall(`🤖 自動で転生（種もみ +${gain}）`); else this.toast('🌱 生まれ変わった！');
            this.renderPanel(true);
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
        dur(sec) { sec = Math.ceil(sec); return sec >= 3600 ? `${Math.floor(sec / 3600)}時間${Math.floor(sec % 3600 / 60)}分` : sec >= 60 ? `${Math.floor(sec / 60)}分${sec % 60}秒` : `${sec}秒`; },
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
            } else if (this.tab === 'tree') {
                const stars = window.Meta ? Meta.stars() : 0, key = stars + ':' + STREE.filter(n => this.tree(n.id)).length;
                if (full || key !== this._treeKey) {
                    this._treeKey = key; P.innerHTML = '';
                    P.appendChild(mk('div', 'if-sub', `🌟 スキルツリー（今 🌟${stars.toLocaleString()}・全部のゲームの実績とデイリーでもらえる・ずっと消えない）`));
                    const wrap = mk('div', 'if-tree-wrap'), cols = 7, rows = 5.6;
                    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('class', 'if-tree-lines'); svg.setAttribute('viewBox', `0 0 ${cols * 100} ${rows * 100}`); svg.setAttribute('preserveAspectRatio', 'none');
                    STREE.forEach(n => n.req.forEach(r => { const a = STREE.find(x => x.id === r); const l = document.createElementNS('http://www.w3.org/2000/svg', 'line'); l.setAttribute('x1', (a.x + 0.5) * 100); l.setAttribute('y1', (a.y + 0.5) * 100); l.setAttribute('x2', (n.x + 0.5) * 100); l.setAttribute('y2', (n.y + 0.5) * 100); l.setAttribute('class', this.tree(a.id) && this.tree(n.id) ? 'on' : this.tree(a.id) ? 'next' : ''); svg.appendChild(l); }));
                    wrap.appendChild(svg);
                    STREE.forEach(n => {
                        const got = this.tree(n.id), can = this.treeCan(n);
                        const b = mk('button', 'if-tnode' + (got ? ' got' : can ? (stars >= n.cost ? ' can' : ' poor') : ' lock'));
                        b.dataset.tree = n.id; b.style.left = ((n.x + 0.5) / cols * 100) + '%'; b.style.top = ((n.y + 0.5) / rows * 100) + '%';
                        b.title = `${n.name}: ${n.desc}`;
                        b.append(mk('span', 'if-tnode-ic', n.icon), mk('b', '', n.name), mk('span', 'if-tnode-d', n.desc), mk('span', 'if-item-cost', got ? '✅' : `🌟${n.cost}`));
                        wrap.appendChild(b);
                    });
                    P.appendChild(wrap);
                }
            } else if (this.tab === 'lab') {
                const key = JSON.stringify([s.res, s.resCur && s.resCur.id]);
                if (full || key !== this._labKey) {
                    this._labKey = key; P.innerHTML = '';
                    P.appendChild(mk('div', 'if-sub', `🧪 研究所（1つずつ。時間がたつと終わる・閉じていても進む）${this.labSpeed() > 1 ? `・速さ ×${this.labSpeed()}` : ''}`));
                    const g = mk('div', 'if-labs');
                    RESEARCH.forEach(r => {
                        const lv = this.rl(r.id), max = lv >= r.max, cur = s.resCur && s.resCur.id === r.id;
                        const b = mk('button', 'if-lab' + (cur ? ' cur' : '') + (max ? ' got' : '') + (s.resCur && !cur ? ' poor' : '')); b.dataset.res = r.id;
                        b.append(mk('span', 'if-up-ic', r.icon));
                        const tx = mk('div', 'if-up-text');
                        tx.append(mk('b', '', `${r.name} Lv${lv}/${r.max}`), mk('span', '', `${r.desc}（今 ${lv}回分）`));
                        const bar = mk('i', 'if-lab-bar'); bar.appendChild(mk('i')); tx.appendChild(bar);
                        tx.appendChild(mk('span', 'if-item-cost if-lab-time', max ? 'MAX' : cur ? '' : `⏱ ${this.dur(this.resTime(r))}`));
                        b.appendChild(tx); g.appendChild(b);
                    });
                    P.appendChild(g);
                }
                if (s.resCur) {
                    const b = P.querySelector(`[data-res="${s.resCur.id}"]`);
                    if (b) { const left = Math.max(0, (s.resCur.end - Date.now()) / 1000), f = 1 - left / (s.resCur.dur || 1); b.querySelector('.if-lab-bar i').style.width = (f * 100) + '%'; b.querySelector('.if-lab-time').textContent = `🧪 研究中… のこり ${this.dur(left)}`; }
                }
            } else if (this.tab === 'auto') {
                const key = JSON.stringify(s.auto) + s.rebirths;
                if (full || key !== this._autoKey) {
                    this._autoKey = key; P.innerHTML = '';
                    P.appendChild(mk('div', 'if-sub', '🤖 自動化（転生の回数で使えるようになる・ずっと続く）'));
                    const g = mk('div', 'if-autos');
                    const T = s.tenchis > 0;
                    [['buy', '👥 働き手を自動で雇う', '高い働き手から、買えるだけ雇う', T || s.rebirths >= 1, '転生1回'], ['ups', '⬆ 強化を自動で買う', '買える強化を安いものから買う', T || s.rebirths >= 2, '転生2回'], ['reb', '🌱 自動で転生', `種もみが ${s.auto.rebN} 以上増えるとき、自動で転生`, T || s.rebirths >= 5, '転生5回']].forEach(([k, name, desc, ok, need]) => {
                        const r = mk('div', 'if-auto' + (ok ? '' : ' poor'));
                        const tx = mk('div', 'if-up-text'); tx.append(mk('b', '', name), mk('span', '', ok ? desc : `🔒 ${need}で使える`));
                        r.appendChild(tx);
                        if (k === 'reb' && ok) { const nb = mk('div', 'if-rebn'); [['0.5', '－'], ['2', '＋']].forEach(([m, t]) => { const x = mk('button', '', t); x.dataset.rebn = m; nb.appendChild(x); }); nb.insertBefore(mk('b', '', `🌱${s.auto.rebN}`), nb.lastChild); r.appendChild(nb); }
                        if (ok) { const sw = mk('button', 'if-switch' + (s.auto[k] ? ' on' : ''), s.auto[k] ? 'ON' : 'OFF'); sw.dataset.auto = k; r.appendChild(sw); }
                        g.appendChild(r);
                    });
                    P.appendChild(g);
                }
            } else if (this.tab === 'chal') {
                const key = JSON.stringify([s.chals, s.chal]);
                if (full || key !== this._chalKey) {
                    this._chalKey = key; P.innerHTML = '';
                    P.appendChild(mk('div', 'if-sub', `🏆 チャレンジ ${Object.keys(s.chals).length}/${CHALLENGES.length}（今の農園は取っておかれ、終わるともどる）`));
                    if (s.chal) { const q = mk('button', 'bg-big if-chalquit', '🚪 チャレンジをやめる'); q.id = 'if-btn-chalquit'; P.appendChild(q); }
                    const g = mk('div', 'if-chals');
                    CHALLENGES.forEach(c => {
                        const got = !!s.chals[c.id], cur = s.chal === c.id;
                        const b = mk('button', 'if-chal' + (got ? ' got' : '') + (cur ? ' cur' : '') + (s.chal && !cur ? ' poor' : '')); if (!s.chal) b.dataset.chal = c.id;
                        const tx = mk('div', 'if-up-text');
                        tx.append(mk('b', '', `${got ? '✅' : cur ? '▶' : '🏆'} ${c.name}`), mk('span', '', `しばり: ${c.rule}`), mk('span', '', `めあて: 🌾${fmt(c.goal)}`), mk('span', 'if-item-cost', `ごほうび: ${c.reward}`));
                        b.appendChild(tx); g.appendChild(b);
                    });
                    P.appendChild(g);
                }
            } else if (this.tab === 'tenchi') {
                const gain = this.earsAvailable(), key = `${s.ears}:${gain}:${Object.keys(s.eperks).length}:${!!s.chal}`;
                if (full || key !== this._tenKey) {
                    this._tenKey = key; P.innerHTML = '';
                    const head = mk('div', 'if-seed-head if-ten-head');
                    head.append(mk('div', 'if-seed-big', `🌾 黄金の稲穂 ${s.ears}`), mk('div', '', `使わない稲穂1つで生産・タップ +50%（今 ×${this.earMult().toFixed(1)}）・天地返し ${s.tenchis || 0}回`));
                    const earned = s.seeds + (s.spent || 0), next = Math.ceil(20 * Math.pow(gain + 1, 1 / 0.7));
                    const rb = mk('button', 'bg-big if-tenchi', s.chal ? 'チャレンジ中はできません' : gain > 0 ? `🌌 天地返し（稲穂 +${gain}）` : `天地返しには、種もみをもっと集める（今 ${earned} / ${next}）`);
                    rb.id = 'if-btn-tenchi'; rb.disabled = gain <= 0 || !!s.chal;
                    P.append(head, rb, mk('div', 'if-sub', '🌟 黄金の木（稲穂を使って、ずっと続く強い力を覚える）'));
                    const tree = mk('div', 'if-tree');
                    EPERKS.forEach(p => { const b = mk('button', 'if-perk if-eperk' + (s.eperks[p.id] ? ' got' : s.ears < p.cost ? ' poor' : '')); b.dataset.eperk = p.id; b.append(mk('b', '', (s.eperks[p.id] ? '✅ ' : '') + p.name), mk('span', '', p.desc), mk('span', 'if-item-cost', s.eperks[p.id] ? '覚えた' : `🌾${p.cost}`)); tree.appendChild(b); });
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
                const rows = [['お米（これまでの合計）', fmt(s.allTime)], ['お米（この回）', fmt(s.total)], ['1秒に', fmt(this.rps())], ['タップ1回', fmt(this.clickPower())], ['タップした回数', s.clicks.toLocaleString()], ['働き手', `${totalOwned(s)}人`], ['シークレットキメラ', `${s.golden || 0}回つかまえた`], ['転生', `${s.rebirths}回`], ['遊んだ時間', `${Math.floor((s.played || 0) / 3600)}時間${Math.floor((s.played || 0) % 3600 / 60)}分`], ['生産の倍率', `×${this.allMult().toFixed(2)}`], ['🌌 天地返し', `${s.tenchis || 0}回`], ['🧪 研究のLv', `${Object.values(s.res || {}).reduce((a, b) => a + b, 0)}`]];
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
            if (this.flash > 0) { this.flash -= dt; x.fillStyle = `rgba(255,236,150,${Math.min(0.8, this.flash * 0.6)})`; x.fillRect(0, 0, W, H); }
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
    IF.ACH_LIST = ACH;
    IF.achUnlocked = function () { if (!this.s) this.load(); return this.s.ach || {}; };
    window.IdleFarm = IF;
})();
