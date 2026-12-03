// =====================================================================
// 🌾 いなむー農園（放置・育成の世界）
//   田んぼ（上の景色）をタップしてお米をとる → お米で働き手（ユニット）を雇うと、自動でお米が増える
//   景色: 昼と夜（2分でひとまわり）・四季（4分ごとに変わる。季節ごとにボーナス）・育つ稲・歩く働き手
//   強化: 働き手が10・25・50…人で力が2倍、タップの力、農園ぜんたいの強化
//   転生: お米をたくさんとったら最初からやり直し、種もみをもらう（2026-11-29: 使わない通貨の倍率はなくした。通貨は使って強くする）
//          種もみで「種もみの木」の力を覚える（自動タップ・値引き・閉じている間の時間を長く…）
//   実績20個（1つで生産+1%）。閉じている間も増える（ふつうは8時間・半分の速さ）
//   🧪 研究所: 時間がたつと終わる研究（閉じている間も進む）。ずっと続く力
//   🤖 自動化: 働き手・強化を自動で買う、決めた数の種もみで自動で転生（転生の回数で使えるようになる）
//   🏆 チャレンジ: しばりのある回（今の回は取っておき、終わると戻る）。クリアでずっと続くごほうび
//   🌌 天地返し: 2段目の転生。種もみ・種もみの木も最初にもどるかわりに 🌾黄金の稲穂（使わない1つで生産+50%）、黄金の木で強い力
//   🌠 創世: 3段目の転生（2026-11-28）。黄金の稲穂・黄金の木も最初にもどるかわりに 💎星の宝石（使わない1つで生産・タップ+100%）、星の木
//   🍀 スキル: 農園の実績でもらえる「🍀 実りの葉」で覚える木（141・🌲 深い森をふくむ）
//   タップは1秒に20回まで（CPS 20）
//   記録はこの端末（localStorage）に保存
// =====================================================================
(function () {
    'use strict';
    const SAVE_KEY = 'inamu_idle';
    const UNITS = [[1e44, '載'], [1e40, '正'], [1e36, '澗'], [1e32, '溝'], [1e28, '穣'], [1e24, '𥝱'], [1e20, '垓'], [1e16, '京'], [1e12, '兆'], [1e8, '億'], [1e4, '万']];
    // ⚙ 設定（2026-12-03）: num = 'jp'（万・億・兆）か 'sci'（1.00e15）
    const OPT_KEY = 'inamu_idle_opts';
    const optW = () => { let o = null; try { o = JSON.parse(localStorage.getItem(OPT_KEY) || 'null'); } catch (e) {} return Object.assign({ num: 'jp' }, o || {}); };
    let NUMF = optW().num;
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
    // 働き手の「×2」の強化（その人数になったら買える）。2026-11-29: 250・300・400・500人を足した
    const MILESTONES = [10, 25, 50, 100, 150, 200, 250, 300, 400, 500];
    // 💰 転生以外の値段（2026-11-29: 全体的に下げた）。働き手・強化（お米）は半分、研究の時間とスキルの木（🍀）は 0.7倍
    const PRICE_DOWN = 0.5, LAB_DOWN = 0.7, TREE_DOWN = 0.7;
    // 📉 インフレしないように（2026-11-29）: 生産・タップの倍率が SOFT_C 倍をこえたら、こえた分は SOFT_P 乗にする
    //   （例: 1000倍 → そのまま・100万倍 → 1000 × 1000^0.4 ≒ 1.6万倍）。チャレンジの「生産 1/10」などは、おさえたあとにかける
    const SOFT_C = 1e3, SOFT_P = 0.55;
    const soft = m => m <= SOFT_C ? m : SOFT_C * Math.pow(m / SOFT_C, SOFT_P);
    const GLOBAL_UPS = [
        { id: 'g_fert', name: '肥料をまく', desc: '全部の生産 ×1.5', need: s => totalOwned(s) >= 50, cost: 5e5, mult: 1.5 },
        { id: 'g_canal', name: '用水路をひく', desc: '全部の生産 ×1.5', need: s => totalOwned(s) >= 150, cost: 5e8, mult: 1.5 },
        { id: 'g_mill', name: '大きな精米機', desc: '全部の生産 ×2', need: s => totalOwned(s) >= 300, cost: 5e11, mult: 2 },
        { id: 'g_sickle', name: '黄金の鎌', desc: 'シークレットキメラのボーナス ×2', need: s => (s.golden || 0) >= 20, cost: 1e7 },
        // ⬆ 2026-11-29 に足した強化（生産・タップ・キメラ）
        { id: 'g_rain', name: 'にわか雨', desc: '全部の生産 ×1.5', need: s => totalOwned(s) >= 30, cost: 5e4, mult: 1.5 },
        { id: 'g_seedling', name: '強い苗', desc: '全部の生産 ×1.5', need: s => totalOwned(s) >= 100, cost: 5e6, mult: 1.5 },
        { id: 'g_drone', name: 'ドローンで見回り', desc: '全部の生産 ×2', need: s => totalOwned(s) >= 400, cost: 5e13, mult: 2 },
        { id: 'g_water', name: '水の神さま', desc: '全部の生産 ×2', need: s => totalOwned(s) >= 500, cost: 5e15, mult: 2 },
        { id: 'g_sun', name: '太陽の光', desc: '全部の生産 ×2', need: s => totalOwned(s) >= 750, cost: 5e17, mult: 2 },
        { id: 'g_planter', name: '自動の田植え機', desc: '全部の生産 ×2', need: s => totalOwned(s) >= 1000, cost: 5e19, mult: 2 },
        { id: 'g_starfert', name: '星の肥料', desc: '全部の生産 ×3', need: s => totalOwned(s) >= 1500, cost: 5e22, mult: 3 },
        { id: 'g_glove', name: '軍手', desc: 'タップ ×2', need: s => s.clickUps >= 3, cost: 5e3, tap: 2 },
        { id: 'g_hand', name: '名人の手', desc: 'タップ ×3', need: s => s.clicks >= 2000, cost: 5e7, tap: 3 },
        { id: 'g_bait', name: 'キメラのえさ', desc: 'シークレットキメラのボーナス ×2', need: s => (s.golden || 0) >= 50, cost: 1e9, gold: 2 }
    ];
    // 🌳 種もみの木（2026-11-28 改: 何回でも覚えられる・上限なし。値段は cost × gr^Lv）。desc(Lv) は そのLvの力
    //   （2026-11-28 弱く: Lv1 は前と同じ、Lv2 からは少しずつ。値段は買うたびに2.5倍）。val(Lv) が力
    const lin = (l, a, b) => l ? a + b * (l - 1) : 0;
    const r3 = v => Math.round(v * 1000) / 1000;
    const PERKS = [
        // ☀ 2026-11-29: 1回目の転生でもらう種もみ1つで、すぐ強くなれるように（生産）
        { id: 'sun', name: 'お日さまの恵み', cost: 1, gr: 2.5, val: l => l ? lin(l, 2, 0.25) : 1, desc: l => `生産 ×${r3(lin(l, 2, 0.25))}` },
        { id: 'early', name: '早起きの農家', cost: 2, gr: 2.5, val: l => lin(l, 8, 2), desc: l => `閉じている間に増える時間 +${lin(l, 8, 2)}時間` },
        { id: 'pray', name: '豊作の祈り', cost: 1, gr: 2.5, val: l => l ? lin(l, 3, 0.5) : 1, desc: l => `タップの力 ×${lin(l, 3, 0.5)}` },
        { id: 'eye', name: '黄金の目', cost: 3, gr: 2.5, val: l => l ? lin(l, 2, 0.2) : 1, desc: l => `シークレットキメラが${r3(lin(l, 2, 0.2))}倍よく来る` },
        { id: 'auto', name: '自動の手', cost: 2, gr: 2.5, val: l => lin(l, 5, 1), desc: l => `1秒に${lin(l, 5, 1)}回、自動でタップ` },
        { id: 'haggle', name: '値切り上手', cost: 4, gr: 2.5, val: l => l ? 0.9 * Math.pow(0.98, l - 1) : 1, desc: l => `働き手の値段 ×${r3(0.9 * Math.pow(0.98, l - 1))}` },
        { id: 'memory', name: '実りの記憶', cost: 5, gr: 2.5, val: l => l, desc: l => `転生したとき、田植えの稲${lin(l, 10, 5)}人・扇の稲畑${lin(l, 5, 2)}人から始まる` },
        { id: 'barn', name: '永遠の米蔵', cost: 8, gr: 2.5, val: l => l ? lin(l, 1, 0.1) : 0.5, desc: l => `閉じている間も ${r3(lin(l, 1, 0.1))}倍の速さで増える` },
        { id: 'seasons', name: '四季の恵み', cost: 10, gr: 2.5, val: l => l ? lin(l, 2, 0.2) : 1, desc: l => `季節のボーナス ×${r3(lin(l, 2, 0.2))}` }
    ];
    // 🌲 種もみの大樹（高いけれど強い・何回でも）
    //   大樹は足し算（Lvごとに +20% など）・値段は買うたびに3倍
    const BIG_PERKS = [
        { id: 'n_harvest', name: '大豊作の祈り', cost: 50, gr: 3, val: l => 1 + 0.2 * l, desc: l => `生産 +${20 * l}%` },
        { id: 'n_hand', name: '神の手', cost: 60, gr: 3, val: l => 1 + 0.3 * l, desc: l => `タップ +${30 * l}%` },
        { id: 'n_seed', name: '種の泉', cost: 100, gr: 3, val: l => 0.1 * l, desc: l => `もらえる種もみ +${10 * l}%` },
        { id: 'n_cheap', name: '大商人', cost: 120, gr: 3, val: l => Math.max(0.5, 1 - 0.03 * l), desc: l => `働き手の値段 -${Math.min(50, 3 * l)}%` },
        { id: 'n_gold', name: '黄金の招き', cost: 150, gr: 3, val: l => 1 + 0.2 * l, desc: l => `シークレットキメラのボーナス +${20 * l}%` },
        { id: 'n_lab', name: '研究の天才', cost: 200, gr: 3, val: l => 1 + 0.1 * l, desc: l => `研究の速さ +${10 * l}%` },
        { id: 'n_start', name: '豊かな出発', cost: 300, gr: 3, val: l => l ? 1000 * Math.pow(10, l) : 0, desc: l => `転生したあと、お米 🌾${fmt(1000 * Math.pow(10, l))} から始まる` },
        { id: 'n_ach', name: '実績の誇り', cost: 500, gr: 3, val: l => 0.005 * l, desc: l => `実績1つの力 +1% → +${r3(1 + 0.5 * l)}%` },
        { id: 'n_ear', name: '稲穂の導き', cost: 800, gr: 3, val: l => 0.1 * l, desc: l => `生産 +${10 * l}%（稲穂の導き）` },
        { id: 'n_all', name: '農園の神', cost: 2000, gr: 3, val: l => 1 + 0.5 * l, desc: l => `生産・タップ +${50 * l}%` }
    ];
    const PERK_BY = {};
    const ALL_PERKS = PERKS.concat(BIG_PERKS);
    ALL_PERKS.forEach(p => { PERK_BY[p.id] = p; });
    const perkCost = (p, lv) => Math.ceil(p.cost * Math.pow(p.gr, lv));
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
        ['chal5', '五つのりこえた', 'チャレンジを5つクリア', s => Object.keys(s.chals || {}).length >= 5], ['ten1', '天地返し', '天地返しをする', s => (s.tenchis || 0) >= 1]
    ];
    // 🏅 むずかしい実績 100個（2026-11-28）。[id, 名前, 説明, (s, IF) => 取れたか, ★の数]
    const treeCount = () => { try { return Object.keys(JSON.parse(localStorage.getItem('inamu_idle_tree') || '{}')).length; } catch (e) { return 0; } };
    const resTotal = s => Object.values(s.res || {}).reduce((a, b) => a + b, 0);
    (function () {
        const A = (id, name, desc, test, tier) => ACH.push([id, name, desc, test, tier]);
        [[1e18, '米の銀河'], [1e21, '米の銀河団'], [1e24, '米の大宇宙'], [1e27, '米の多元宇宙'], [1e30, '米の果て'], [1e33, '米の神話'], [1e36, '米の伝説'], [1e40, '米の永遠'], [1e44, '米の無限'], [1e48, '米そのもの']]
            .forEach(([v, n], i) => A('x_rice' + i, n, `お米を ${fmt(v)} とる`, s => s.allTime >= v, i < 4 ? 3 : 4));
        [[750, '農業都市'], [1000, '米の帝国'], [1500, '千五百の田'], [2000, '大地の主'], [3000, '世界の農園']].forEach(([v, n], i) => A('x_own' + i, n, `働き手を${v}人`, s => totalOwned(s) >= v, i < 2 ? 3 : 4));
        PRODUCERS.forEach((p, i) => { A(`x_pw${i}a`, `${p.name}の村`, `${p.name}を300人`, s => s.owned[i] >= 300, 3); A(`x_pw${i}b`, `${p.name}の国`, `${p.name}を500人`, s => s.owned[i] >= 500, 4); });
        A('x_all100', 'みんなそろって', '全部の働き手を100人ずつ', s => s.owned.every(n => n >= 100), 3);
        [[3e4, 'タップの鬼'], [1e5, '指が止まらない'], [3e5, '連打の神'], [1e6, '百万回の指']].forEach(([v, n], i) => A('x_tap' + i, n, `${v.toLocaleString()}回タップ`, s => s.clicks >= v, i < 2 ? 3 : 4));
        [[100, 'キメラ博士'], [200, 'キメラの王'], [500, 'キメラ牧場'], [1000, 'キメラの神'], [2500, 'キメラそのもの']].forEach(([v, n], i) => A('x_gold' + i, n, `シークレットキメラを${v}回`, s => (s.golden || 0) >= v, i < 2 ? 3 : 4));
        [[10, '転生の達人'], [25, '輪廻の旅人'], [50, '五十の命'], [100, '百の命'], [250, '生まれ変わりの王'], [500, '永遠の輪'], [1000, '千の命']].forEach(([v, n], i) => A('x_reb' + i, n, `${v}回転生する`, s => s.rebirths >= v, i < 3 ? 3 : 4));
        [[100, '種もみ長者'], [500, '種もみの山'], [1000, '種もみの海'], [5000, '種もみの星'], [1e4, '種もみの王'], [1e5, '種もみの神']].forEach(([v, n], i) => A('x_seed' + i, n, `種もみを合わせて${v.toLocaleString()}もらう`, s => (s.seedsAll || 0) >= v, i < 3 ? 3 : 4));
        [[20, '研究の虫'], [30, '博士'], [40, '大博士'], [50, '研究の神'], [58, '全部わかった']].forEach(([v, n], i) => A('x_res' + i, n, `研究のLvを合わせて${v}`, s => resTotal(s) >= v, i < 3 ? 3 : 4));
        [[2, '二度目の天地'], [5, '天地の旅人'], [10, '天地の達人'], [25, '天地の王'], [50, '天地の神'], [100, '百の天地']].forEach(([v, n], i) => A('x_ten' + i, n, `天地返しを${v}回`, s => (s.tenchis || 0) >= v, i < 2 ? 3 : 4));
        [[10, '稲穂の束'], [50, '稲穂の山'], [100, '稲穂の海'], [500, '黄金の大地'], [1000, '黄金の星']].forEach(([v, n], i) => A('x_ear' + i, n, `黄金の稲穂を合わせて${v}もらう`, s => (s.earsAll || 0) >= v, i < 2 ? 3 : 4));
        [[1, '世界のはじまり'], [3, '三つの世界'], [10, '十の世界'], [25, '世界をつくる者']].forEach(([v, n], i) => A('x_sou' + i, n, `創世を${v}回`, s => (s.souseis || 0) >= v, 4));
        [[10, '星の宝石箱'], [100, '星の宝物庫']].forEach(([v, n], i) => A('x_gem' + i, n, `星の宝石を合わせて${v}もらう`, s => (s.gemsAll || 0) >= v, 4));
        [[10, '十時間の農家'], [50, '五十時間の農家'], [100, '百時間の農家'], [300, '一生の農家']].forEach(([v, n], i) => A('x_play' + i, n, `農園で${v}時間遊ぶ`, s => (s.played || 0) >= v * 3600, i < 2 ? 3 : 4));
        [[1e9, '1秒に10億'], [1e12, '1秒に1兆'], [1e15, '1秒に1000兆'], [1e18, '1秒に100京'], [1e21, '1秒に10垓']].forEach(([v, n], i) => A('x_rps' + i, n, `1秒に ${fmt(v)} とれる`, (s, F) => !!F && F.rps() >= v, i < 2 ? 3 : 4));
        [[1e6, '黄金の指'], [1e9, '神の指'], [1e12, '宇宙の指']].forEach(([v, n], i) => A('x_cp' + i, n, `タップ1回で ${fmt(v)}`, (s, F) => !!F && F.clickPower() >= v, i < 1 ? 3 : 4));
        [[20, 'スキルの芽'], [40, 'スキルの若木'], [60, 'スキルの大樹'], [80, 'スキルの森'], [95, 'スキルの大森林'], [141, 'スキルを全部']].forEach(([v, n], i) => A('x_tree' + i, n, `スキルを${v}こ覚える`, () => treeCount() >= v, i < 2 ? 3 : 4));
        A('x_perks', '種もみの木の主', '種もみの木と大樹を全部覚える', s => ALL_PERKS.every(p => s.perks[p.id]), 3);
        A('x_chal15', '全部のりこえた', '転生のチャレンジを15こ全部クリア', s => CHALLENGES.filter(c => !c.tier).every(c => (s.chals || {})[c.id]), 4);
        A('x_chalT', '天地をこえた', '天地返しのチャレンジを全部クリア', s => CHALLENGES.filter(c => c.tier === 't').every(c => (s.chals || {})[c.id]), 4);
        A('x_chalS', '世界をこえた', '創世のチャレンジを全部クリア', s => CHALLENGES.filter(c => c.tier === 's').every(c => (s.chals || {})[c.id]), 4);
        A('x_eperks', '黄金の木の主', '黄金の木を全部覚える', s => EPERKS.every(p => s.eperks[p.id]), 4);
        A('x_sperks', '星の木の主', '星の木を全部覚える', s => SPERKS.every(p => (s.sperks || {})[p.id]), 4);
        // 🏅 2026-11-29 に20こ追加
        const perkLv = (s, list) => list.reduce((a, p) => a + ((s.perks || {})[p.id] || 0), 0);
        A('x_leaf0', '葉っぱ集め', '🍀実りの葉を合わせて500もらう', () => leafW().earned >= 500, 3);
        A('x_leaf1', '実りの森', '🍀実りの葉を合わせて3000もらう', () => leafW().earned >= 3000, 4);
        A('x_own5', '五千人の農園', '働き手を5000人', s => totalOwned(s) >= 5000, 4);
        A('x_sou4', '五十の世界', '創世を50回', s => (s.souseis || 0) >= 50, 4);
        A('x_gem2', '星の宝石の山', '星の宝石を合わせて1000もらう', s => (s.gemsAll || 0) >= 1000, 4);
        A('x_ten6', '天地の果て', '天地返しを250回', s => (s.tenchis || 0) >= 250, 4);
        A('x_seed6', '種もみの宇宙', '種もみを合わせて100万もらう', s => (s.seedsAll || 0) >= 1e6, 4);
        A('x_ear5', '黄金の宇宙', '黄金の稲穂を合わせて1万もらう', s => (s.earsAll || 0) >= 1e4, 4);
        A('x_rps5', '1秒に1𥝱', `1秒に ${fmt(1e24)} とれる`, (s, F) => !!F && F.rps() >= 1e24, 4);
        A('x_rps6', '1秒に1穣', `1秒に ${fmt(1e28)} とれる`, (s, F) => !!F && F.rps() >= 1e28, 4);
        A('x_cp3', '星の指', `タップ1回で ${fmt(1e15)}`, (s, F) => !!F && F.clickPower() >= 1e15, 4);
        A('x_perkLv', '種もみの森', '種もみの木と大樹のLvを合わせて100', s => perkLv(s, ALL_PERKS) >= 100, 3);
        A('x_perkLv2', '種もみの大森林', '種もみの木と大樹のLvを合わせて300', s => perkLv(s, ALL_PERKS) >= 300, 4);
        A('x_bigLv', '大樹の主', '種もみの大樹のLvを合わせて30', s => perkLv(s, BIG_PERKS) >= 30, 4);
        A('x_play4', '五百時間の農家', '農園で500時間遊ぶ', s => (s.played || 0) >= 500 * 3600, 4);
        A('x_tap4', '三百万回の指', '3,000,000回タップ', s => s.clicks >= 3e6, 4);
        A('x_gold5', 'キメラの宇宙', 'シークレットキメラを5000回', s => (s.golden || 0) >= 5000, 4);
        A('x_rice10', '米の向こう側', `お米を ${fmt(1e52)} とる`, s => s.allTime >= 1e52, 4);
        A('x_chalAll', 'すべての試練', 'チャレンジを35こ全部クリア', s => CHALLENGES.every(c => (s.chals || {})[c.id]), 4);
        A('x_reb7', '二千の命', '2000回転生する', s => s.rebirths >= 2000, 4);
        // 🪐 新宇宙（2026-11-29）
        [[1, '新しい宇宙'], [3, '三つの宇宙'], [10, '十の宇宙']].forEach(([v, n], i) => A('x_cos' + i, n, `新宇宙を${v}回`, s => (s.cosmos || 0) >= v, 4));
        A('x_uperks', '宇宙の木の主', '宇宙の木を全部覚える', s => UPERKS.every(p => (s.uperks || {})[p.id]), 4);
    })();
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
        { id: 'c5', name: '大急ぎ', rule: '15分以内に（時間切れで失敗）', goal: 1e9, reward: '研究の速さ ×1.5', limit: 900 },
        // （2026-11-28 追加）どのチャレンジ中も、シークレットキメラは来ない
        { id: 'c6', name: '手作業なし', rule: 'タップできない（自動のタップも0）', goal: 1e8, reward: '生産 ×1.5' },
        { id: 'c7', name: '高い人件費', rule: '働き手の値段が3倍', goal: 1e9, reward: '働き手の値段 -5%' },
        { id: 'c8', name: '小さな村', rule: '雇えるのは安い3種類だけ', goal: 1e8, reward: 'タップ ×2' },
        { id: 'c9', name: '超大急ぎ', rule: '8分以内に（時間切れで失敗）', goal: 1e8, reward: '研究の速さ ×1.5', limit: 480 },
        { id: 'c10', name: '大ききん', rule: '生産が 1/100', goal: 1e8, reward: 'もらえる種もみ ×1.5' },
        { id: 'c11', name: '田植えだけ・強化なし', rule: '雇えるのは「田植えの稲」だけ・強化が買えない', goal: 1e5, reward: 'タップ ×5' },
        { id: 'c12', name: '少数精鋭の冷夏', rule: '働き手はどれも10人まで・生産が 1/10', goal: 1e6, reward: '生産 ×2' },
        { id: 'c13', name: '季節も種もなし', rule: '季節のボーナスと、種もみの力（生産+5%）がない', goal: 1e9, reward: '季節のボーナス ×1.5' },
        { id: 'c14', name: '倍増なし', rule: '働き手の「×2」の強化が買えない', goal: 1e9, reward: '生産 ×2' },
        { id: 'c15', name: '究極の試練', rule: '生産が 1/10・強化が買えない・20分以内に', goal: 1e9, reward: '生産・タップ ×3', limit: 1200 },
        // 🌌 天地返しのチャレンジ（めあて: 種もみ。種もみ・種もみの木・転生の回数も最初から。転生はできる）ru: しばり、rw: ごほうび
        { id: 't1', tier: 't', name: '種もみの木なし', rule: '種もみの木・大樹の力がない', goal: 30, ru: { perksOff: 1 }, rw: { seed: 1.25 }, reward: 'もらえる種もみ ×1.25' },
        { id: 't2', tier: 't', name: 'けちな神様', rule: 'もらえる種もみが半分', goal: 30, ru: { seedGainMul: 0.5 }, rw: { seed: 1.3 }, reward: 'もらえる種もみ ×1.3' },
        { id: 't3', tier: 't', name: '急ぎの天地', rule: '30分以内に', goal: 20, limit: 1800, ru: {}, rw: { lab: 1.5 }, reward: '研究の速さ ×1.5' },
        { id: 't4', tier: 't', name: '強化なしの大地', rule: '強化が買えない', goal: 20, ru: { upsOff: 1 }, rw: { prod: 2 }, reward: '生産 ×2' },
        { id: 't5', tier: 't', name: '田植えの国', rule: '雇えるのは「田植えの稲」だけ', goal: 10, ru: { hireMax: 1 }, rw: { tap: 3 }, reward: 'タップ ×3' },
        { id: 't6', tier: 't', name: '冷たい大地', rule: '生産が 1/10', goal: 20, ru: { prodMul: 0.1 }, rw: { prod: 2 }, reward: '生産 ×2' },
        { id: 't7', tier: 't', name: '季節も種もなし', rule: '季節のボーナスと、種もみの力（生産+5%）がない', goal: 25, ru: { seasonOff: 1, seedOff: 1 }, rw: { seed: 1.3 }, reward: 'もらえる種もみ ×1.3' },
        { id: 't8', tier: 't', name: '手作りの農園', rule: '自動化が動かない', goal: 30, ru: { noAuto: 1 }, rw: { prod: 1.5, tap: 1.5 }, reward: '生産・タップ ×1.5' },
        { id: 't9', tier: 't', name: '研究所の休み', rule: '研究の力がない', goal: 30, ru: { labOff: 1 }, rw: { lab: 2 }, reward: '研究の速さ ×2' },
        { id: 't10', tier: 't', name: '天地の試練', rule: '種もみの木なし・強化なし・生産が 1/10', goal: 10, ru: { perksOff: 1, upsOff: 1, prodMul: 0.1 }, rw: { ear: 1.5 }, reward: '生産 ×1.5' },
        // 🌠 創世のチャレンジ（めあて: 黄金の稲穂。稲穂・黄金の木・天地返しの回数も最初から。転生・天地返しはできる）
        { id: 's1', tier: 's', name: '黄金の木なし', rule: '黄金の木の力がない', goal: 5, ru: { eperksOff: 1 }, rw: { ear: 1.5 }, reward: '生産 ×1.5' },
        { id: 's2', tier: 's', name: '種もみの力なし', rule: '種もみの力（生産+5%）と種もみの木の力がない', goal: 5, ru: { seedOff: 1, perksOff: 1 }, rw: { prod: 3 }, reward: '生産 ×3' },
        { id: 's3', tier: 's', name: '急ぎの創世', rule: '60分以内に', goal: 3, limit: 3600, ru: {}, rw: { lab: 2 }, reward: '研究の速さ ×2' },
        { id: 's4', tier: 's', name: '強化なしの世界', rule: '強化が買えない', goal: 5, ru: { upsOff: 1 }, rw: { tap: 3 }, reward: 'タップ ×3' },
        { id: 's5', tier: 's', name: '小さな世界', rule: '雇えるのは安い3種類だけ', goal: 3, ru: { hireMax: 3 }, rw: { prod: 3 }, reward: '生産 ×3' },
        { id: 's6', tier: 's', name: '大ききんの世界', rule: '生産が 1/100', goal: 3, ru: { prodMul: 0.01 }, rw: { seed: 1.5 }, reward: 'もらえる種もみ ×1.5' },
        { id: 's7', tier: 's', name: '手作りの世界', rule: '自動化が動かない', goal: 5, ru: { noAuto: 1 }, rw: { prod: 2 }, reward: '生産 ×2' },
        { id: 's8', tier: 's', name: '研究所なし', rule: '研究の力がない', goal: 5, ru: { labOff: 1 }, rw: { lab: 2 }, reward: '研究の速さ ×2' },
        { id: 's9', tier: 's', name: '稲穂の力なし', rule: '黄金の稲穂の力がない', goal: 5, ru: { earOff: 1 }, rw: { ear: 2 }, reward: '生産 ×2' },
        { id: 's10', tier: 's', name: '創世の試練', rule: '生産が 1/10・強化なし・黄金の木の力がない', goal: 3, ru: { prodMul: 0.1, upsOff: 1, eperksOff: 1 }, rw: { prod: 5, tap: 5 }, reward: '生産・タップ ×5' }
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
    // 🌠 星の木（創世でもらう 💎星の宝石 で覚える）
    const SPERKS = [
        { id: 's_ears', name: '天の恵み', cost: 1, desc: 'もらえる黄金の稲穂 ×2' },
        { id: 's_seed', name: '星の土', cost: 1, desc: 'もらえる種もみ ×3' },
        { id: 's_keepE', name: '星の記憶', cost: 2, desc: '創世しても、黄金の木を覚えたまま' },
        { id: 's_lab', name: '星の研究所', cost: 2, desc: '研究の速さ ×3' },
        { id: 's_autoT', name: '自動の天地返し', cost: 3, desc: '自動化に「自動で天地返し」が増える' },
        { id: 's_gold', name: '流れ星のキメラ', cost: 3, desc: 'シークレットキメラが2倍よく来る・ボーナス ×5' },
        { id: 's_start', name: '星の開拓', cost: 4, desc: '転生・天地返し・創世のあと、お米 🌾1兆 から始まる' },
        { id: 's_prod', name: '創世の力', cost: 6, desc: '生産・タップ ×10' }
    ];
    // 🪐 新宇宙（4段目の転生・2026-11-29）: 創世を3回すると使える。星の宝石・星の木・星の無限強化も最初にもどして 🔮宇宙のかけら をもらう
    //   宇宙のかけら = √(これまでの星の宝石 ÷ COS_BASE)。宇宙の木（1回ずつ）と宇宙の無限強化で使う
    const COS_BASE = 20;
    const UPERKS = [
        { id: 'u_prod', name: '宇宙の豊作', cost: 1, desc: '生産 ×100' },
        { id: 'u_tap', name: '宇宙の指', cost: 1, desc: 'タップ ×50' },
        { id: 'u_gem', name: '宇宙の宝石箱', cost: 2, desc: 'もらえる星の宝石 ×3' },
        { id: 'u_lab', name: '宇宙の研究所', cost: 2, desc: '研究の速さ ×5' },
        { id: 'u_gold', name: '宇宙のキメラ', cost: 2, desc: 'シークレットキメラのボーナス ×10' },
        { id: 'u_start', name: '宇宙の開拓', cost: 3, desc: '創世・新宇宙のあと、黄金の稲穂 20 から始まる' },
        { id: 'u_autoS', name: '自動の創世', cost: 4, desc: '自動化に「自動で創世」が増える' },
        { id: 'u_keepS', name: '宇宙の記憶', cost: 6, desc: '新宇宙をしても、星の木を覚えたまま' }
    ];
    // ♾ 無制限の強化（2026-11-29）: 転生（種もみ）・天地返し（黄金の稲穂）・創世（星の宝石）のそれぞれに。Lvに上限なし・値段は base × gr^Lv
    //   種もみのものは天地返し・創世で、稲穂のものは創世で最初にもどる（その段階の木と同じ）。力はたし算（Lvごとに少しずつ）
    const INF = {
        S: { key: 'infS', cur: 'seeds', spent: 'spent', icon: '🌱', title: '♾ 種もみの無限強化（何回でも強くできる）', items: [
            { id: 'prod', name: '無限の豊作', unit: 0.1, base: 50, gr: 1.25, desc: v => `生産 +${Math.round(v * 100)}%` },
            { id: 'tap', name: '無限の指', unit: 0.2, base: 40, gr: 1.25, desc: v => `タップ +${Math.round(v * 100)}%` },
            { id: 'seed', name: '無限の実り', unit: 0.03, base: 100, gr: 1.3, desc: v => `もらえる種もみ +${Math.round(v * 100)}%` }] },
        E: { key: 'infE', cur: 'ears', spent: 'earsSpent', icon: '🌾', title: '♾ 黄金の無限強化（何回でも強くできる）', items: [
            { id: 'prod', name: '黄金の大地', unit: 0.25, base: 3, gr: 1.3, desc: v => `生産 +${Math.round(v * 100)}%` },
            { id: 'ear', name: '黄金の輝き', unit: 0.05, base: 5, gr: 1.35, desc: v => `もらえる黄金の稲穂 +${Math.round(v * 100)}%` },
            { id: 'lab', name: '黄金の知恵', unit: 0.1, base: 4, gr: 1.3, desc: v => `研究の速さ +${Math.round(v * 100)}%` }] },
        G: { key: 'infG', cur: 'gems', spent: 'gemsSpent', icon: '💎', title: '♾ 星の無限強化（何回でも強くできる）', items: [
            { id: 'all', name: '星の祝福', unit: 0.5, base: 1, gr: 1.4, desc: v => `生産・タップ +${Math.round(v * 100)}%` },
            { id: 'gem', name: '星のかけら', unit: 0.05, base: 2, gr: 1.45, desc: v => `もらえる星の宝石 +${Math.round(v * 100)}%` },
            { id: 'gold', name: '星のキメラ', unit: 0.3, base: 1, gr: 1.4, desc: v => `シークレットキメラのボーナス +${Math.round(v * 100)}%` }] },
        U: { key: 'infU', cur: 'kakera', spent: 'kakeraSpent', icon: '🔮', title: '♾ 宇宙の無限強化（何回でも強くできる）', items: [
            { id: 'all', name: '宇宙の力', unit: 1, base: 1, gr: 1.5, desc: v => `生産・タップ +${Math.round(v * 100)}%` },
            { id: 'gem', name: '宇宙の宝石', unit: 0.1, base: 1, gr: 1.45, desc: v => `もらえる星の宝石 +${Math.round(v * 100)}%` },
            { id: 'kak', name: '宇宙の結晶', unit: 0.05, base: 2, gr: 1.5, desc: v => `もらえる宇宙のかけら +${Math.round(v * 100)}%` }] }
    };
    // 🎉 農園のイベント（2026-11-29）: 開いている間、数分おきにどれかが起きる（チャレンジ中は起きない）
    //   eff: prod 生産・tap タップ・price 働き手と強化の値段・lab 研究の速さ・gold キメラの来やすさ。rice: すぐにお米（1秒の生産 × この秒数）
    const EVENTS = [
        { id: 'harvest', icon: '🌾', name: '大豊作', desc: '生産 ×3', sec: 60, eff: { prod: 3 } },
        { id: 'rain', icon: '☔', name: 'めぐみの雨', desc: 'タップ ×5', sec: 45, eff: { tap: 5 } },
        { id: 'swarm', icon: '🦄', name: 'キメラの大群', desc: 'シークレットキメラがとてもよく来る', sec: 60, eff: { gold: 5 } },
        { id: 'sale', icon: '🏷', name: '大安売り', desc: '働き手と強化が半額', sec: 60, eff: { price: 0.5 } },
        { id: 'idea', icon: '🧪', name: 'ひらめき', desc: '研究の速さ ×3', sec: 90, eff: { lab: 3 } },
        { id: 'fest', icon: '🏮', name: '収穫祭', desc: '生産・タップ ×2', sec: 120, eff: { prod: 2, tap: 2 } },
        { id: 'star', icon: '🌠', name: '流れ星', desc: '5分ぶんのお米が降ってきた', sec: 6, rice: 300 }
    ];
    const RUN_KEYS = ['rice', 'total', 'owned', 'ups', 'clickUps'];
    const REB_BASE = 1e10, TEN_BASE = 100, SOU_BASE = 50; // 転生・天地返し・創世に必要な量（ずっと同じ）
    const TEN_NEED = 1000; // 🌌 天地返しは、種もみを合わせて1000から（2026-12-02: 前は100からで、転生からすぐだったので遠くした。1000で稲穂5つ）
    // 🍀 スキルツリー（農園の実績でもらえる🍀実りの葉で覚える。転生・天地返し・創世でも消えない）
    //   x, y: 木の中の場所（列・段）。req: 先に覚えるもの（どれか1つでよい: any）
    const TREE_KEY = 'inamu_idle_tree';
    // 🍀 実りの葉（2026-11-28）: 農園の実績を取るともらえる（★の数で 5・15・40・100）。スキルツリーはこれで覚える
    //   got: 葉をもらった実績（前に取った実績の分も、はじめの1回でまとめてもらえる）
    const LEAF_KEY = 'inamu_idle_leaf';
    const LEAF_TIER = [0, 5, 15, 40, 100];
    const leafW = () => { let w = null; try { w = JSON.parse(localStorage.getItem(LEAF_KEY) || 'null'); } catch (e) {} w = Object.assign({ n: 0, earned: 0, spent: 0 }, w || {}); w.got = w.got || {}; return w; };
    const leafSave = w => { try { localStorage.setItem(LEAF_KEY, JSON.stringify(w)); } catch (e) {} };
    const STREE = [
        { id: 'root', icon: '🌱', name: '農園の心得', cost: 2, desc: '生産 +10%', x: 3, y: 0, req: [] },
        { id: 'p1', icon: '🟫', name: '肥えた土', cost: 4, desc: '生産 +15%', x: 1, y: 1, req: ['root'] },
        { id: 't1', icon: '💪', name: '力強い手', cost: 4, desc: 'タップ +50%', x: 3, y: 1, req: ['root'] },
        { id: 'u1', icon: '🏷', name: '値切り名人', cost: 4, desc: '働き手の値段 -5%', x: 5, y: 1, req: ['root'] },
        { id: 'p2', icon: '🌾', name: '新しい品種', cost: 8, desc: '生産 +25%', x: 0, y: 2, req: ['p1'] },
        { id: 'p3', icon: '🤝', name: '働き手の連携', cost: 10, desc: '雇っている働き手の種類1つにつき生産 +3%', x: 2, y: 2, req: ['p1'] },
        { id: 't2', icon: '👆', name: '連打の極意', cost: 8, desc: '自動で1秒に2回タップ', x: 3, y: 2, req: ['t1'] },
        { id: 'u2', icon: '🌙', name: '夜ふかし', cost: 8, desc: '閉じている間に増える時間 +4時間', x: 4, y: 2, req: ['u1'] },
        { id: 'u3', icon: '🦄', name: 'キメラの好物', cost: 12, desc: 'シークレットキメラが1.5倍よく来る', x: 6, y: 2, req: ['u1'] },
        { id: 's1', icon: '🌰', name: '種もみ倉庫', cost: 20, desc: '転生でもらえる種もみ +20%', x: 0, y: 3, req: ['p2'] },
        { id: 'p4', icon: '🌍', name: '豊穣の大地', cost: 30, desc: '生産 ×1.5', x: 1.5, y: 3, req: ['p2', 'p3'], any: true },
        { id: 't3', icon: '🔱', name: '黄金の鎌', cost: 16, desc: 'タップ ×2', x: 3, y: 3, req: ['t2'] },
        { id: 'u4', icon: '🔬', name: '研究熱心', cost: 16, desc: '研究の速さ ×1.5', x: 5, y: 3, req: ['u2', 'u3'], any: true },
        { id: 's2', icon: '✨', name: '稲穂の輝き', cost: 40, desc: '生産 +50%', x: 0, y: 4, req: ['s1'] },
        { id: 'top', icon: '👑', name: 'いなむーの加護', cost: 60, desc: '生産・タップ ×2', x: 3, y: 4.6, req: ['p4', 't3', 'u4'] }
    ];
    // 🌟 ツリーの続き（2026-11-28 改: スキルの道はやめて、木を80こ大きくした）。「いなむーの加護」の下に7列 × 11段 ＋ 一番下の3つ。
    //   上の段を覚えると下が開く（4段ごとに、となりの列からも進める）。e: 力の種類（laneVal で合計）、v: 1つの力
    const pct = v => `${Math.round(v * 1000) / 10}%`;
    const TCOLS = [
        { e: 'S', icon: '🌰', name: '種の力', v: 0.06, fmt: v => `もらえる種もみ +${pct(v)}` },
        { e: 'P', icon: '🌾', name: '豊作', v: 0.10, fmt: v => `生産 +${pct(v)}` },
        { e: 'G', icon: '🦄', name: 'キメラ呼び', v: 0.06, fmt: v => `キメラがよく来る・ボーナス +${pct(v)}` },
        { e: 'T', icon: '💪', name: '剛腕', v: 0.15, fmt: v => `タップ +${pct(v)}`, alt: { e: 'A', icon: '👆', name: '自動の指', v: 0.5, fmt: v => `自動で1秒に ${v}回タップ` } },
        { e: 'R', icon: '🔬', name: '研究熱', v: 0.08, fmt: v => `研究の速さ +${pct(v)}` },
        { e: 'C', icon: '🏷', name: '商売上手', v: 0.015, fmt: v => `働き手の値段 -${pct(v)}` },
        { e: 'E', icon: '✨', name: '稲穂の光', v: 0.03, fmt: v => `生産 +${pct(v)}（稲穂）`, alt: { e: 'O', icon: '🌙', name: '夜の番', v: 1, fmt: v => `閉じている間に増える時間 +${v}時間` } }
    ];
    const TREE_Y0 = 5.6, TREE_ROWS = 11;
    TCOLS.forEach((C, c) => {
        for (let r = 0; r < TREE_ROWS; r++) {
            const K = C.alt && r % 2 ? C.alt : C, id = `x${c}_${r}`;
            const req = r === 0 ? ['top'] : r % 4 === 3 ? [`x${c}_${r - 1}`, `x${c - 1}_${r - 1}`, `x${c + 1}_${r - 1}`].filter(q => { const m = /^x(-?\d+)_/.exec(q); return +m[1] >= 0 && +m[1] < TCOLS.length; }) : [`x${c}_${r - 1}`];
            STREE.push({ id, icon: K.icon, name: `${K.name} ${Math.floor(r / (C.alt ? 2 : 1)) + 1}`, cost: Math.round(6 * Math.pow(1.3, r)), desc: K.fmt(K.v), x: c, y: TREE_Y0 + r, req, any: r % 4 === 3, e: K.e, v: K.v });
        }
    });
    [[1, '豊穣の神', 'P', 1.0, '生産 +100%'], [3, '剛腕の神', 'T', 2.0, 'タップ +200%'], [5, '商いの神', 'C', 0.1, '働き手の値段 -10%']].forEach(([c, name, e, v, desc]) => {
        STREE.push({ id: `x${c}_top`, icon: '👑', name, cost: 250, desc, x: c, y: TREE_Y0 + TREE_ROWS, req: [`x${c - 1}_${TREE_ROWS - 1}`, `x${c}_${TREE_ROWS - 1}`, `x${c + 1}_${TREE_ROWS - 1}`], e, v });
    });
    // 🌟 特別なスキル（2026-12-02）: 3人の神から枝分かれ。ふつうの「+○%」ではなく、遊び方が変わるもの
    const SP_Y = TREE_Y0 + TREE_ROWS + 1;
    [
        ['sp_lab2', '🧪', 'ふたつの研究', 400, '研究を2つ同時にできる', 0, 0, ['x1_top']],
        ['sp_labq', '📋', '研究の予約', 300, '研究が終わると、次の研究を自動で始める', 2, 0, ['x1_top']],
        ['sp_chim', '🦄', 'キメラの群れ', 350, 'キメラが、いつも1体多く来る', 3, 0, ['x3_top']],
        ['sp_catch', '🪤', 'キメラのわな', 450, 'キメラが来ると、1秒で自動でつかまえる', 4, 0, ['x3_top']],
        ['sp_keep', '🏡', 'ふるさと', 400, '転生しても、働き手が1割のこる', 5, 0, ['x5_top']],
        ['sp_fest', '🎉', 'お祭り好き', 300, 'イベントが2倍長く、2倍よく起きる', 6, 0, ['x5_top']],
        ['sp_lab3', '🧪', 'みっつの研究', 900, '研究を3つ同時にできる', 0, 1, ['sp_lab2']],
        ['sp_season', '🍂', '四季の恵み', 700, '全部の季節のボーナスを、いつも同時にもらう', 2, 1, ['sp_labq', 'sp_chim'], true],
        ['sp_twin', '✨', 'ふたごのボーナス', 600, 'キメラのボーナスが2つ同時に起きる', 4, 1, ['sp_catch']],
        ['sp_rice', '🌰', '実りの転生', 700, '転生しても、お米の1割を持ったまま始まる', 6, 1, ['sp_keep', 'sp_fest'], true],
        ['sp_away', '🌙', '眠らない農園', 800, '閉じている間に増えるお米 ×2・時間 +12時間', 1, 2, ['sp_lab3', 'sp_season'], true],
        ['sp_time', '⏳', '時のしずく', 800, 'キメラをつかまえるたびに、研究が20秒早く終わる', 3, 2, ['sp_season', 'sp_twin'], true],
        ['sp_king', '👑', '農園の王', 1500, '生産・タップ ×3・キメラのボーナス ×2', 5, 2, ['sp_twin', 'sp_rice'], true]
    ].forEach(([id, icon, name, cost, desc, x, y, req, any]) => STREE.push({ id, icon, name, cost, desc, x, y: SP_Y + y, req, any: !!any, sp: true }));
    // 🌲 深い森（2026-12-03）: 特別なスキルの下に、🍀 およそ5000こ分。7列 × 4段（ふつうの木の3倍の力）→ 特別な4つ → 森の王
    const DF_Y = SP_Y + 3;
    TCOLS.forEach((C, c) => {
        for (let r = 0; r < 4; r++) {
            const K = C.alt && r % 2 ? C.alt : C, v = K.v * 3;
            STREE.push({ id: `d${c}_${r}`, icon: K.icon, name: `森の${K.name} ${C.alt ? Math.floor(r / 2) + 1 : r + 1}`, cost: [130, 170, 210, 260][r], desc: K.fmt(v), x: c, y: DF_Y + r, req: r ? [`d${c}_${r - 1}`] : ['sp_away', 'sp_time', 'sp_king'], any: !r, e: K.e, v, df: true });
        }
    });
    [
        ['df_lab4', '🧪', 'よっつの研究', '研究を4つ同時にできる', 0, [0, 1]],
        ['df_keep', '🏡', 'ふるさとの絆', '転生しても、働き手が3割のこる', 2, [1, 2, 3]],
        ['df_away', '🌙', '夜明けの農園', '閉じている間に増えるもの ×2・時間 +24時間', 4, [3, 4, 5]],
        ['df_gold', '🦄', 'キメラの楽園', 'キメラのボーナス ×3', 6, [5, 6]]
    ].forEach(([id, icon, name, desc, x, cs]) => STREE.push({ id, icon, name, cost: 300, desc, x, y: DF_Y + 4, req: cs.map(c => `d${c}_3`), any: true, sp: true, df: true }));
    STREE.push({ id: 'df_king', icon: '🌳', name: '森の王', cost: 600, desc: '生産・タップ ×5', x: 3, y: DF_Y + 5, req: ['df_lab4', 'df_keep', 'df_away', 'df_gold'], sp: true, df: true });
    const TREE_H = DF_Y + 6; // 木の高さ（段）
    STREE.forEach(n => { n.cost = Math.max(1, Math.round(n.cost * TREE_DOWN)); }); // 🍀 スキルの木の値段も下げる（2026-11-29）
    const nodeOf = id => STREE.find(x => x.id === id) || null;
    // 前の「スキルの道」（P0〜E24）で使ったスターは返す
    const OLD_LANES = { P: 0, T: 0, A: 0, C: 0, G: 0, R: 0, S: 0, E: 0 };
    function refundLanes() {
        let t; try { t = JSON.parse(localStorage.getItem(TREE_KEY) || '{}'); } catch (e) { return; }
        let back = 0, n = 0;
        for (const k of Object.keys(t)) { const m = /^([PTACGRSE])(\d+)$/.exec(k); if (!m || !(m[1] in OLD_LANES)) continue; const i = +m[2]; back += Math.round(4 * Math.pow(1.17, i) * (i % 5 === 4 ? 2 : 1)); n++; delete t[k]; }
        if (!n) return;
        try { localStorage.setItem(TREE_KEY, JSON.stringify(t)); } catch (e) {}
        if (window.Meta && Meta.addStars) Meta.addStars(back, `スキルの道（${n}こ）の払いもどし`);
    }
    const treeHas = id => { try { return !!(JSON.parse(localStorage.getItem(TREE_KEY) || '{}')[id]); } catch (e) { return false; } };
    // 1.23e15 の形（+ はつけない）
    function sci(n) { let e = Math.floor(Math.log10(n)), m = n / Math.pow(10, e); if (m >= 9.995) { m /= 10; e++; } return m.toFixed(2) + 'e' + e; }
    function fmt(n) {
        if (!isFinite(n)) return '∞';
        if (NUMF === 'sci' && n >= 1e6) return sci(n);
        if (n < 1e4 || (NUMF === 'sci' && n < 1e6)) return n < 10 ? (Math.round(n * 10) / 10).toLocaleString() : Math.floor(n).toLocaleString();
        if (n >= 1e48) return sci(n);
        for (const [v, u] of UNITS) if (n >= v) { const x = n / v; return (x < 100 ? x.toFixed(2) : x < 1000 ? x.toFixed(1) : Math.floor(x).toLocaleString()) + u; }
        return String(Math.floor(n));
    }
    function totalOwned(s) { return s.owned.reduce((a, b) => a + b, 0); }
    function fresh(seeds) { return { rice: 0, total: 0, allTime: 0, clicks: 0, owned: PRODUCERS.map(() => 0), ups: {}, clickUps: 0, seeds: seeds || 0, spent: 0, perks: {}, ach: {}, golden: 0, rebirths: 0, played: 0, last: Date.now(), started: Date.now(), res: {}, resCur: null, chals: {}, chal: null, chalT: 0, chalSave: null, auto: { buy: false, ups: false, reb: false, rebN: 10, skipW: {}, skipU: {}, ten: false, tenN: 5, perk: false, skipP: {}, sou: false, souN: 3 }, rebRun: 0, ears: 0, earsSpent: 0, eperks: {}, tenchis: 0, seen: {}, resProg: {}, seedsAll: 0, earsAll: 0, gems: 0, gemsSpent: 0, gemsAll: 0, sperks: {}, souseis: 0, infS: {}, infE: {}, infG: {}, kakera: 0, kakeraSpent: 0, kakeraAll: 0, uperks: {}, infU: {}, cosmos: 0 }; }
    const seasonIdx = () => Math.floor(Date.now() / (4 * 60 * 1000)) % 4;

    const IF = {
        el: {}, raf: 0, s: null, buyN: 1, boost: { mult: 1, until: 0 }, goldens: [], tab: 'workers',
        isOpen() { return !!(this.el.root && !this.el.root.hidden); },
        activityKey() { return 'idle'; },
        load() {
            refundLanes(); this._tree = null;
            try { const d = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); if (d && Array.isArray(d.owned)) { const f = fresh(); this.s = Object.assign(f, d); while (this.s.owned.length < PRODUCERS.length) this.s.owned.push(0); this.s.perks = this.s.perks || {}; this.s.ach = this.s.ach || {}; this.s.auto = Object.assign(f.auto, d.auto || {}); if (!(this.s.auto.rebN >= 1)) this.s.auto.rebN = 10; if (!(this.s.auto.tenN >= 1)) this.s.auto.tenN = 5; if (!(this.s.auto.souN >= 1)) this.s.auto.souN = 3; this.s.uperks = this.s.uperks || {}; this.migrate(); return; } } catch (e) {}
            this.s = fresh();
        },
        // 前の記録に、あとから増えた数を入れる
        migrate() {
            const s = this.s;
            for (const k in s.perks || {}) if (s.perks[k] === true) s.perks[k] = 1;
            s.auto.skipW = s.auto.skipW || {}; s.auto.skipP = s.auto.skipP || {}; s.rebRun = s.rebRun || 0; s.auto.skipU = s.auto.skipU || {}; s.resProg = s.resProg || {}; s.sperks = s.sperks || {};
            s.seedsAll = Math.max(s.seedsAll || 0, s.seeds + (s.spent || 0));
            s.earsAll = Math.max(s.earsAll || 0, (s.ears || 0) + (s.earsSpent || 0));
            s.gemsAll = Math.max(s.gemsAll || 0, (s.gems || 0) + (s.gemsSpent || 0));
        },
        save() { if (!this.s) return; this.s.last = Date.now(); try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.s)); } catch (e) {} },
        homeRecords() {
            if (!this.s) this.load();
            const s = this.s;
            return [['お米（これまで）', fmt(s.allTime)], ['1秒に', fmt(this.rps())], ['働き手', `${totalOwned(s)}人`], ['種もみ', `${s.seeds}（使った ${s.spent || 0}）`], ['転生', `${s.rebirths}回`], ...(s.tenchis ? [['天地返し', `${s.tenchis}回・稲穂 ${s.ears}`]] : []), ...(s.souseis ? [['創世', `${s.souseis}回・宝石 ${s.gems}`]] : []), ['研究', `Lv ${Object.values(s.res || {}).reduce((a, b) => a + b, 0)}`], ['チャレンジ', `${Object.keys(s.chals || {}).length} / ${CHALLENGES.length}`], ['実績', `${Object.keys(s.ach || {}).length} / ${ACH.length}`]];
        },
        season() { return SEASONS[seasonIdx()]; },
        // 季節のボーナス（🍂 四季の恵み: 全部の季節のぶんを同時に）
        seasonVal(k) { if (this.tree('sp_season')) return k === 'golden' ? Math.max(...SEASONS.map(x => x.golden || 1)) : SEASONS.reduce((a, x) => a + (x[k] || 0), 0); const v = this.season()[k]; return k === 'golden' ? (v || 1) : (v || 0); },
        pl(id) { if (this.rule('perksOff')) return 0; const v = (this.s.perks || {})[id]; return v === true ? 1 : v || 0; }, // 種もみの木の Lv
        pv(id) { return PERK_BY[id].val(this.pl(id)); }, // 種もみの木の力
        seasonMul(v) { if (this.s.chal === 'c13' || this.rule('seasonOff')) return 0; return v * this.pv('seasons') * (this.s.chals.c13 ? 1.5 : 1); },
        upsBlocked() { return ['c2', 'c11', 'c15'].includes(this.s.chal) || !!this.rule('upsOff'); },
        seedMult() { return 1; }, // 2026-11-29: 使わない種もみの倍率はなし
        achMult() { return 1 + Object.keys(this.s.ach || {}).length * (0.01 + this.pv('n_ach')); },
        globalMult() { let m = 1; for (const g of GLOBAL_UPS) if (g.mult && this.s.ups[g.id]) m *= g.mult; return m; },
        prodMult(i) { let m = 1; for (const ms of MILESTONES) if (this.s.ups[i + ':' + ms]) m *= 2; return m; },
        rl(id) { if (this.rule('labOff')) return 0; return (this.s.res || {})[id] || 0; },
        // スキルの道: 覚えた分の力の合計（覚えなおすと計算しなおす）
        // ツリーの続き（80こ）: 覚えた分の力の合計（覚えなおすと計算しなおす）
        laneVal(key) {
            this.tree('root');
            if (this._lvT !== this._tree) { this._lvT = this._tree; this._lv = {}; for (const n of STREE) if (n.e && this._tree[n.id]) this._lv[n.e] = (this._lv[n.e] || 0) + n.v; }
            return this._lv[key] || 0;
        },
        // 🏆 今のチャレンジのしばり・クリアしたチャレンジのごほうび（新しいチャレンジは ru・rw で書く）
        chalOf(id) { return CHALLENGES.find(x => x.id === (id || this.s.chal)) || null; },
        tierOf(id) { const c = this.chalOf(id); return c ? c.tier || 'r' : null; },
        rule(k) { const c = this.s && this.s.chal && this.chalOf(); return c && c.ru ? c.ru[k] : undefined; },
        chalRw(k) { let m = 1; for (const c of CHALLENGES) if (c.rw && c.rw[k] && this.s.chals[c.id]) m *= c.rw[k]; return m; },
        canReb() { return !this.s.chal || this.tierOf() !== 'r'; },
        canTen() { return !this.s.chal || this.tierOf() === 's'; },
        ep(id) { return !this.rule('eperksOff') && !!this.s.eperks[id]; },
        // 種もみをもらうのに必要なお米（2026-11-29: するたびに1.2倍はやめて、もとの数を 1億 → 100億 に）
        rebBase() { return REB_BASE; },
        gemMult() { return (this.s.sperks || {}).s_prod ? 10 : 1; }, // 使わない宝石の倍率はなし（星の木「創世の力」だけ）
        leaves() { return leafW().n; },
        // 取った実績の分の葉をもらう（もらった数を返す）
        grantLeaves() {
            const s = this.s; if (!s) return 0;
            const w = leafW(), T = (window.Meta && Meta.TIERS_OLD && Meta.TIERS_OLD.farm) || {}; let add = 0;
            for (const [id, , , , tier] of ACH) if (s.ach[id] && !w.got[id]) { const v = LEAF_TIER[T[id] || tier || 1]; w.got[id] = v; add += v; }
            if (!add) return 0;
            w.n += add; w.earned += add; leafSave(w);
            return add;
        },
        spendLeaves(n) { const w = leafW(); if (w.n < n) return false; w.n -= n; w.spent += n; leafSave(w); return true; },
        tree(id) { if (!this._tree) { try { this._tree = JSON.parse(localStorage.getItem(TREE_KEY) || '{}'); } catch (e) { this._tree = {}; } } return !!this._tree[id]; },
        treeProd() { let m = 1; if (this.tree('root')) m *= 1.1; if (this.tree('p1')) m *= 1.15; if (this.tree('p2')) m *= 1.25; if (this.tree('p3')) m *= 1 + 0.03 * this.s.owned.filter(n => n > 0).length; if (this.tree('p4')) m *= 1.5; if (this.tree('top')) m *= 2; return m * (1 + this.laneVal('P')); },
        // 使わない稲穂の倍率はなし。前に「稲穂1つの力」だったもの（木・大樹・チャレンジのごほうび）は、生産の力にした
        earMult() { if (this.rule('earOff')) return 1; return this.chalRw('ear') * (1 + (this.tree('s2') ? 0.5 : 0) + this.laneVal('E') + this.pv('n_ear')); },
        upk(id) { return !!(this.s.uperks || {})[id]; },
        allMult() { return soft(this.allMultRaw()) * (this.rule('prodMul') || 1) * (['c3', 'c12', 'c15'].includes(this.s.chal) ? 0.1 : this.s.chal === 'c10' ? 0.01 : 1); },
        allMultRaw() { return (this.tree('sp_king') ? 3 : 1) * (this.tree('df_king') ? 5 : 1) * (this.upk('u_prod') ? 100 : 1) * this.inf('U', 'all') * this.evMul('prod') * this.inf('S', 'prod') * this.inf('E', 'prod') * this.inf('G', 'all') * this.chalRw('prod') * this.seedMult() * this.achMult() * this.globalMult() * this.earMult() * (1 + 0.1 * this.rl('prod')) * (this.s.chals.c2 ? 1.5 : 1) * (this.s.chals.c6 ? 1.5 : 1) * (this.s.chals.c12 ? 2 : 1) * (this.s.chals.c14 ? 2 : 1) * (this.s.chals.c15 ? 3 : 1) * this.pv('n_harvest') * this.pv('n_all') * this.pv('sun') * this.treeProd() * this.gemMult() * (1 + this.seasonMul(this.seasonVal('prod'))); },
        globalTap() { let m = 1; for (const g of GLOBAL_UPS) if (g.tap && this.s.ups[g.id]) m *= g.tap; return m; },
        // ♾ 無制限の強化の Lv・力（1 + unit × Lv）。チャレンジで木が止まっているときは、その段階のものも止まる
        infLv(T, id) { return ((this.s[INF[T].key] || {})[id]) || 0; },
        inf(T, id) {
            if (T === 'S' && this.rule('perksOff')) return 1;
            if (T === 'E' && this.rule('eperksOff')) return 1;
            const it = INF[T].items.find(x => x.id === id); return 1 + it.unit * this.infLv(T, id);
        },
        infCost(T, it) { return Math.ceil(it.base * Math.pow(it.gr, this.infLv(T, it.id))); },
        buyInf(key) {
            const [T, id] = key.split(':'), D = INF[T], it = D && D.items.find(x => x.id === id), s = this.s;
            if (!it) return;
            const c = this.infCost(T, it);
            if ((s[D.cur] || 0) < c) { try { SoundManager.sfx('ui', 'error'); } catch (e) {} return; }
            s[D.cur] -= c; s[D.spent] = (s[D.spent] || 0) + c;
            s[D.key] = s[D.key] || {}; s[D.key][id] = (s[D.key][id] || 0) + 1;
            this.save(); sfx('upgrade', { gap: 0 }); this.renderPanel(true);
        },
        // 🎉 イベントの力（起きていないときは 1）
        evNow() { const e = this.s && this.s.ev; return e && e.until > Date.now() ? EVENTS.find(x => x.id === e.id) : null; },
        evMul(k) { const e = this.evNow(); return e && e.eff && e.eff[k] ? e.eff[k] : 1; },
        startEvent(id) {
            const s = this.s, ev = id ? EVENTS.find(x => x.id === id) : EVENTS[Math.floor(Math.random() * EVENTS.length)];
            if (!ev) return;
            s.ev = { id: ev.id, until: Date.now() + ev.sec * 1000 * (this.tree('sp_fest') ? 2 : 1) };
            if (ev.rice) this.earn(this.rps() * ev.rice);
            this.toast(`${ev.icon} イベント「${ev.name}」！ ${ev.desc}${ev.rice ? '' : `（${ev.sec}秒）`}`); sfx('season', { gap: 0 }); this.flash = 0.6;
            s.evCount = (s.evCount || 0) + 1;
            this.save();
        },
        goldenMult() { return (this.tree('sp_king') ? 2 : 1) * (this.tree('df_gold') ? 3 : 1) * (this.upk('u_gold') ? 10 : 1) * this.inf('G', 'gold') * (this.s.ups.g_sickle ? 2 : 1) * (this.s.ups.g_bait ? 2 : 1) * (1 + 0.1 * this.rl('golden')) * (this.ep('e_gold') ? 3 : 1) * (this.s.sperks.s_gold ? 5 : 1) * (1 + this.laneVal('G')) * this.pv('n_gold'); },
        labSpeed() { return Math.round((this.upk('u_lab') ? 5 : 1) * this.evMul('lab') * this.inf('E', 'lab') * this.chalRw('lab') * (this.ep('e_lab') ? 2 : 1) * (this.s.chals.c5 ? 1.5 : 1) * (this.tree('u4') ? 1.5 : 1) * (this.s.sperks.s_lab ? 3 : 1) * (1 + this.laneVal('R')) * (this.s.chals.c9 ? 1.5 : 1) * this.pv('n_lab') * 100) / 100; },
        resTime(r) { return r.base * LAB_DOWN * Math.pow(1.7, this.rl(r.id)) / this.labSpeed(); },
        canHire(i) { const c = this.s.chal, hm = this.rule('hireMax'); if (hm && i >= hm) return false; if ((c === 'c1' || c === 'c11') && i > 0) return false; if (c === 'c8' && i > 2) return false; if ((c === 'c4' || c === 'c12') && this.s.owned[i] >= 10) return false; return true; },
        unlocked(t) {
            const s = this.s;
            if (t === 'lab') return s.allTime >= 1e6 || s.rebirths > 0 || (s.tenchis || 0) > 0;
            if (t === 'auto') return s.rebirths >= 1 || (s.tenchis || 0) > 0;
            if (t === 'chal') return s.rebirths >= 3 || (s.tenchis || 0) > 0 || (s.souseis || 0) > 0;
            if (t === 'tenchi') return s.rebirths >= 5 || (s.tenchis || 0) > 0 || (s.souseis || 0) > 0;
            if (t === 'sousei') return (s.tenchis || 0) >= 3 || (s.souseis || 0) > 0;
            if (t === 'cosmos') return (s.souseis || 0) >= 3 || (s.cosmos || 0) > 0;
            return true;
        },
        // 天地返し・創世に必要な量（2026-11-29: するたびに2倍はやめて、もとの数を 種もみ 20 → 100・稲穂 10 → 50 に）
        tenchiBase() { return TEN_BASE; },
        soushiBase() { return SOU_BASE; },
        earsRaw() { const n = this.s.seeds + (this.s.spent || 0); return n < TEN_NEED ? 0 : Math.floor(Math.pow(n / this.tenchiBase(), 0.7)); },
        earsAvailable() { return Math.floor(this.earsRaw() * (this.s.sperks.s_ears ? 2 : 1) * this.inf('E', 'ear')); },
        gemsAvailable() { return Math.floor(Math.pow(((this.s.ears || 0) + (this.s.earsSpent || 0)) / this.soushiBase(), 0.6) * this.inf('G', 'gem') * this.inf('U', 'gem') * (this.upk('u_gem') ? 3 : 1)); },
        kakeraAvailable() { return Math.floor(Math.sqrt(((this.s.gems || 0) + (this.s.gemsSpent || 0)) / COS_BASE) * this.inf('U', 'kak')); },
        rpsOf(i) { return PRODUCERS[i].rps * this.s.owned[i] * this.prodMult(i) * this.allMult(); },
        rps() { let r = 0; for (let i = 0; i < PRODUCERS.length; i++) r += this.rpsOf(i); return r * (Date.now() < this.boost.until ? this.boost.mult : 1); },
        clickPower() {
            const base = soft(this.tapMultRaw()) * (1 + this.s.clickUps) * Math.pow(2, Math.floor(this.s.clickUps / 5));
            if (this.s.chal === 'c6') return 0; // 手作業なし
            return (base + this.rps() * 0.01 * Math.min(10, this.s.clickUps + 1)) * (1 + this.seasonMul(this.seasonVal('tap'))) * (this.tree('sp_king') ? 3 : 1) * (this.tree('df_king') ? 5 : 1);
        },
        // タップの倍率（おさえる前）
        tapMultRaw() {
            return (this.upk('u_tap') ? 50 : 1) * this.inf('U', 'all') * this.evMul('tap') * this.inf('S', 'tap') * this.inf('G', 'all') * this.globalTap() * this.chalRw('tap') * this.seedMult() * this.achMult() * this.earMult() * this.pv('pray') * (this.s.chals.c1 ? 3 : 1) * (1 + 0.25 * this.rl('tap')) * (this.tree('t1') ? 1.5 : 1) * (this.tree('t3') ? 2 : 1) * (this.tree('top') ? 2 : 1) * (1 + this.laneVal('T')) * this.gemMult() * (this.s.chals.c8 ? 2 : 1) * (this.s.chals.c11 ? 5 : 1) * (this.s.chals.c15 ? 3 : 1) * this.pv('n_hand') * this.pv('n_all');
        },
        cost(i, n) { const p = PRODUCERS[i], gr = this.ep('e_cheap') ? 1.13 : 1.15; let c = 0; for (let k = 0; k < n; k++) c += p.cost * Math.pow(gr, this.s.owned[i] + k); return Math.ceil(c * PRICE_DOWN * this.evMul('price') * this.pv('haggle') * this.pv('n_cheap') * (this.s.chal === 'c7' ? 3 : 1) * (this.s.chals.c7 ? 0.95 : 1) * (1 - 0.02 * this.rl('cost')) * (this.s.chals.c4 ? 0.95 : 1) * (this.tree('u1') ? 0.95 : 1) * (1 - this.laneVal('C'))); },
        maxBuy(i) { let n = 0; const cap = this.s.chal === 'c4' || this.s.chal === 'c12' ? Math.max(0, 10 - this.s.owned[i]) : 1000; while (n < cap && this.cost(i, n + 1) <= this.s.rice) n++; return n; },
        seedsAvailable() { if (this.s.chal && this.tierOf() === 'r') return 0; return Math.floor(this.inf('S', 'seed') * Math.sqrt(this.s.total / this.rebBase()) * (this.rule('seedGainMul') || 1) * this.chalRw('seed') * (this.ep('e_seed') ? 2 : 1) * (1 + 0.05 * this.rl('seed')) * (this.s.chals.c3 ? 1.25 : 1) * (this.tree('s1') ? 1.2 : 1) * (this.s.sperks.s_seed ? 3 : 1) * (1 + this.laneVal('S')) * (this.s.chals.c10 ? 1.5 : 1) * (1 + this.pv('n_seed'))); },
        upgrades(all) {
            const out = [];
            if (this.s.chal !== 'c14') PRODUCERS.forEach((p, i) => MILESTONES.forEach(ms => { if (this.s.owned[i] >= ms && !this.s.ups[i + ':' + ms]) out.push({ id: i + ':' + ms, name: `${p.name} ×2`, desc: `${p.name}が${ms}人になった記念。力が2倍`, cost: Math.ceil(p.cost * ms * 8 * Math.pow(2.5, MILESTONES.indexOf(ms)) * PRICE_DOWN * this.evMul('price')), icon: p.k }); }));
            for (const g of GLOBAL_UPS) if (!this.s.ups[g.id] && g.need(this.s)) out.push({ id: g.id, name: g.name, desc: g.desc, cost: Math.ceil(g.cost * PRICE_DOWN * this.evMul('price')), icon: null });
            const nc = this.s.clickUps + 1;
            out.push({ id: 'click', name: `タップの力アップ Lv${nc}`, desc: 'タップでとれるお米が増える（5段ごとに2倍）', cost: Math.ceil(25 * Math.pow(5, nc - 1)), icon: null });
            out.sort((a, b) => a.cost - b.cost);
            return all ? out : out.slice(0, 12);
        },

        init() {
            const root = document.createElement('div');
            root.id = 'if-root'; root.className = 'mg-root'; root.hidden = true;
            root.innerHTML = `
                <div class="mg-top"><div class="mg-title">🌾 いなむー農園</div><div class="bg-top-btns"><button id="if-btn-opt" title="設定">⚙</button><button id="if-btn-help" title="遊び方">ℹ</button><button id="if-btn-close" title="ホームへ">🏠</button></div></div>
                <div id="if-scene-wrap"><canvas id="if-scene"></canvas>
                    <div id="if-hud"><div id="if-rice"></div><div id="if-rps"></div></div>
                    <div id="if-season"></div><div id="if-boost"></div><div id="if-event" hidden></div><div id="if-chalbar" hidden></div>
                    <div id="if-tapnote">👆 田んぼをタップしてお米をとろう</div>
                </div>
                <div id="if-tabs"><button data-t="workers">👥 働き手</button><button data-t="ups">⬆ 強化</button><button data-t="tree">🍀 スキル</button><button data-t="seeds">🌱 種もみ</button><button data-t="lab">🧪 研究</button><button data-t="auto">🤖 自動</button><button data-t="chal">🏆 挑戦</button><button data-t="tenchi">🌌 天地返し</button><button data-t="sousei">🌠 創世</button><button data-t="cosmos">🪐 新宇宙</button><button data-t="ach">🏅 実績</button><button data-t="stats">📊 記録</button></div>
                <div id="if-panel"></div>
                <div id="if-dialog" class="mg-dialog" hidden><div class="bg-panel" id="if-dialog-body"></div></div>`;
            document.body.appendChild(root);
            const $ = id => root.querySelector('#' + id);
            this.el = { root, scene: $('if-scene'), rice: $('if-rice'), rps: $('if-rps'), season: $('if-season'), boostEl: $('if-boost'), tapnote: $('if-tapnote'), tabs: $('if-tabs'), panel: $('if-panel'), chalbar: $('if-chalbar'), event: $('if-event'), golden: $('if-golden'), dialog: $('if-dialog'), dialogBody: $('if-dialog-body') };
            $('if-btn-close').onclick = () => this.close();
            $('if-btn-opt').onclick = () => this.openOpts();
            $('if-btn-help').onclick = () => this.dialog('🌾 遊び方', '上の田んぼをタップしてお米をとろう。お米で「働き手」（ユニット）を雇うと、自動でお米が増えていく。\n\n働き手が10・25・50…人になると「強化」で力が2倍に。ときどき飛んでくるシークレットキメラをタップするとボーナス！\n\n季節は4分ごとに変わり、季節ごとにボーナスがある（春: 生産+10%、夏: タップ+50%、秋: 生産+25%、冬: タップ×2）。\n\nお米をたくさんとったら「転生」で最初からやり直し、種もみをもらう。種もみで「種もみの木」や「無限強化」を覚えて強くなる（使わずに持っているだけでは強くならない）。\n\n実績1つで生産+1%と 🍀実りの葉（★の数で 5・15・40・100）。\n\n🌙 閉じている間も、お米が増える。しばらく開いておくと、種もみ・稲穂・宝石・かけらの増える速さもおぼえて、閉じている間に増える。もどってくると、少しのあいだ生産×3。\n⚙ 設定: 数字の書き方（万・億・兆 か 1.00e○○）を変えられる。\n\n🧪 研究: 時間がたつと終わって、ずっと続く力になる（閉じていても進む）。\n🤖 自動: 転生すると使える。働き手や強化を自動で買い、決めた数の種もみで自動で転生。\n🏆 チャレンジ: しばりのある回。今の農園は取っておかれ、終わるともどる。クリアでずっと続くごほうび。\n🌌 天地返し: 種もみをたくさん集めたら、種もみも最初にもどして 🌾黄金の稲穂 をもらう。黄金の木と無限強化で強い力。\n🌠 創世: 天地返しを3回すると使える。黄金の稲穂も最初にもどして 💎星の宝石 をもらう。星の木と無限強化でとても強い力。\n🪐 新宇宙: 創世を3回すると使える。星の宝石も最初にもどして 🔮宇宙のかけら をもらう。宇宙の木と無限強化で、もっと強い力。\n🍀 スキル: 農園の実績でもらえる 🍀実りの葉 で覚える（141こ）。転生しても消えない。\n📉 生産・タップの倍率が1000倍をこえると、こえた分は少しずつおさえられる（数字がふくらみすぎないように。いつでも少しずつ強くなる）。\n\nタップは1秒に20回まで。', [['OK', () => {}]]);
            this.el.tabs.onclick = e => { const b = e.target.closest('button'); if (b) { this.tab = b.dataset.t; b.classList.remove('if-new'); this.renderPanel(true); sfx('buy', { gap: 0 }); } };
            this.el.scene.addEventListener('pointerdown', e => { e.preventDefault(); this.tap(e.clientX, e.clientY); });
            // 動いているので、click（押して・はなす）ではなく、押した瞬間につかまえる（2026-11-29 直し: タッチでつかまえられなかった）
            this.el.panel.addEventListener('click', e => {
                const it = e.target.closest('[data-buy]'); if (it) { this.buy(+it.dataset.buy); return; }
                const up = e.target.closest('[data-up]'); if (up) { this.buyUp(up.dataset.up); return; }
                const pk = e.target.closest('[data-perk]'); if (pk) { this.buyPerk(pk.dataset.perk); return; }
                const ik = e.target.closest('[data-inf]'); if (ik) { this.buyInf(ik.dataset.inf); return; }
                const bn = e.target.closest('[data-n]'); if (bn) { this.buyN = +bn.dataset.n; this.renderPanel(true); return; }
                const rs = e.target.closest('[data-res]'); if (rs) { this.startResearch(rs.dataset.res); return; }
                const au = e.target.closest('[data-auto]'); if (au) { this.toggleAuto(au.dataset.auto); return; }
                const rn = e.target.closest('[data-rebn]'); if (rn) { this.s.auto.rebP = this.stepPct(this.autoPct('rebP'), +rn.dataset.rebn); sfx('buy', { gap: 0 }); this.renderPanel(true); return; }
                const ch = e.target.closest('[data-chal]'); if (ch) { this.askChallenge(ch.dataset.chal); return; }
                const ep = e.target.closest('[data-eperk]'); if (ep) { this.buyEPerk(ep.dataset.eperk); return; }
                const sp = e.target.closest('[data-sperk]'); if (sp) { this.buySPerk(sp.dataset.sperk); return; }
                const sw = e.target.closest('[data-skipw]'); if (sw) { const k = sw.dataset.skipw; this.s.auto.skipW[k] = !this.s.auto.skipW[k]; sfx('buy', { gap: 0 }); this.renderPanel(true); return; }
                const sp2 = e.target.closest('[data-skipp]'); if (sp2) { const k = sp2.dataset.skipp; this.s.auto.skipP[k] = !this.s.auto.skipP[k]; sfx('buy', { gap: 0 }); this.renderPanel(true); return; }
                const su = e.target.closest('[data-skipu]'); if (su) { const k = su.dataset.skipu; this.s.auto.skipU[k] = !this.s.auto.skipU[k]; sfx('buy', { gap: 0 }); this.renderPanel(true); return; }
                const tnn = e.target.closest('[data-tenn]'); if (tnn) { this.s.auto.tenP = this.stepPct(this.autoPct('tenP'), +tnn.dataset.tenn); sfx('buy', { gap: 0 }); this.renderPanel(true); return; }
                if (e.target.closest('#if-btn-respause')) { this.pauseResearch(); return; }
                if (e.target.closest('#if-btn-sousei')) { this.askSousei(); return; }
                if (e.target.closest('#if-btn-cosmos')) { this.doCosmos(this.kakeraAvailable()); return; }
                const upk = e.target.closest('[data-uperk]'); if (upk) { this.buyUPerk(upk.dataset.uperk); return; }
                const snn = e.target.closest('[data-soun]'); if (snn) { this.s.auto.souP = this.stepPct(this.autoPct('souP'), +snn.dataset.soun); sfx('buy', { gap: 0 }); this.renderPanel(true); return; }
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
            setInterval(() => { if (this.isOpen() && this.s) this.rateTick(); }, 60000); // 🌙 閉じている間のために、ふだんの増える速さをおぼえる
        },
        open() {
            if (!this.el.root) this.init();
            if (window.closeOtherGames) closeOtherGames(this);
            this.load();
            this.el.root.hidden = false;
            this.layout();
            const s = this.s;
            const away = Math.min(this.awayCapH() * 3600, (Date.now() - (s.last || Date.now())) / 1000);
            if (away > 30) this.offline(away);
            this._sess = Date.now(); this.rateTick();
            this.lastSeason = seasonIdx();
            this.plants = null;
            this.renderPanel(true);
            this.nextGolden = Date.now() + this.goldenGap() * 0.5;
            this.last = performance.now();
            cancelAnimationFrame(this.raf);
            // 軽量化（2026-12-02）: 田んぼの絵は1秒に30回（タップのつぶが出ているときだけ毎回）
            this._dacc = 0;
            const loop = now => { this.raf = requestAnimationFrame(loop); const dt = Math.min(1, (now - this.last) / 1000); this.last = now; this.update(dt); this._dacc += dt; if (this._dacc >= 1 / 31 || (this.parts && this.parts.length) || (this.floats && this.floats.length)) { this.draw(this._dacc); this._dacc = 0; } };
            this.raf = requestAnimationFrame(loop);
        },
        close() { this.save(); cancelAnimationFrame(this.raf); this.raf = 0; if (this.el.root) this.el.root.hidden = true; if (window.Hub && Hub.current === 'farm') Hub.renderRecords(); },
        layout() {
            const c = this.el.scene, w = Math.min(window.innerWidth - 16, 1000), h = Math.round(Math.max(170, Math.min(300, w * 0.36)));
            const dpr = Math.min(2, window.devicePixelRatio || 1);
            c.style.width = w + 'px'; c.style.height = h + 'px'; c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
            this.W = w; this.H = h; this.dpr = dpr; this.plants = null;
        },
        // 🌙 閉じている間に増える時間（時間）と、ふだんの何倍の速さか
        awayCapH() { return 8 + this.pv('early') + this.laneVal('O') + this.rl('offline') + (this.tree('u2') ? 4 : 0) + (this.tree('sp_away') ? 12 : 0) + (this.tree('df_away') ? 24 : 0); },
        awayEff() { return this.pv('barn') * (this.tree('sp_away') ? 2 : 1) * (this.tree('df_away') ? 2 : 1); },
        // 1分ごとに「これまでにもらった 種もみ・稲穂・宝石・かけら」をおぼえる（開いている間だけ。60こまで）
        rateTick() {
            const s = this.s, h = s.rh = s.rh || [];
            h.push([Date.now(), s.seedsAll || 0, s.earsAll || 0, s.gemsAll || 0, s.kakeraAll || 0, this._sess || 0]);
            if (h.length > 60) h.splice(0, h.length - 60);
        },
        // 開いている間の、1秒に増える 種もみ・稲穂・宝石・かけら（2分以上はかっていないと null）
        rates() {
            const h = this.s.rh || []; let T = 0; const d = [0, 0, 0, 0];
            for (let i = 1; i < h.length; i++) { const a = h[i - 1], b = h[i]; if (a[5] !== b[5]) continue; const dt = (b[0] - a[0]) / 1000; if (dt <= 0 || dt > 600) continue; T += dt; for (let k = 0; k < 4; k++) d[k] += Math.max(0, b[k + 1] - a[k + 1]); }
            return T >= 120 ? d.map(v => v / T) : null;
        },
        // 🌙 おかえりなさい: お米・種もみなど（ふだんの速さ × awayEff）＋ もどってきたら少しのあいだ生産 ×3
        offline(away) {
            const s = this.s, eff = this.awayEff(), lines = [];
            const gain = this.rps() * away * eff;
            if (gain > 0) { this.earn(gain); lines.push(`🌾 お米 +${fmt(gain)}`); }
            const R = this.rates(); let got = false;
            if (R && !s.chal) [['seeds', 'seedsAll', '🌱 種もみ'], ['ears', 'earsAll', '🌾 黄金の稲穂'], ['gems', 'gemsAll', '💎 星の宝石'], ['kakera', 'kakeraAll', '🔮 宇宙のかけら']].forEach(([k, ka, name], i) => {
                const n = Math.floor(R[i] * away * eff); if (n <= 0) return;
                s[k] = (s[k] || 0) + n; s[ka] = (s[ka] || 0) + n; lines.push(`${name} +${fmt(n)}`); got = true;
            });
            if (away >= 600) { const dur = Math.min(1800, away * 0.05); this.boost = { mult: 3, until: Date.now() + dur * 1000 }; lines.push(`✨ おかえりボーナス: ${Math.max(1, Math.round(dur / 60))}分間、生産 ×3`); }
            if (!lines.length) return;
            const hint = got || s.chal ? '' : `\n\n💡 しばらく開いておくと、種もみ などの増える速さをおぼえて、閉じている間もその ${Math.round(eff * 100)}% の速さで増えるようになります。`;
            this.dialog('おかえりなさい！', `いない間（${Math.floor(away / 3600)}時間${Math.floor(away % 3600 / 60)}分）に、ふだんの ${Math.round(eff * 100)}% の速さで増えました（最大 ${this.awayCapH()}時間まで）。\n\n${lines.join('\n')}${hint}`, [['やった！', () => {}]]);
        },
        // ⚙ 設定
        openOpts() {
            const body = this.el.dialogBody, o = optW(); body.innerHTML = '';
            const h = document.createElement('h3'); h.textContent = '⚙ 設定';
            const sec = document.createElement('div'); sec.className = 'if-opts';
            const t = document.createElement('b'); t.textContent = '🔢 数字の書き方'; sec.appendChild(t);
            [['jp', '万・億・兆', '例: 1.23兆・4,567京'], ['sci', '1.00e○○', '例: 1.23e12・4.57e19（100万から）']].forEach(([k, name, ex]) => {
                const b = document.createElement('button'); b.className = 'if-opt' + (o.num === k ? ' on' : ''); b.dataset.num = k;
                const n1 = document.createElement('b'); n1.textContent = (o.num === k ? '✅ ' : '') + name; const n2 = document.createElement('small'); n2.textContent = ex; b.append(n1, n2);
                b.onclick = () => { const w = optW(); w.num = k; try { localStorage.setItem(OPT_KEY, JSON.stringify(w)); } catch (e) {} NUMF = k; this._treeKey = null; this.renderPanel(true); this.openOpts(); sfx('buy', { gap: 0 }); };
                sec.appendChild(b);
            });
            const row = document.createElement('div'); row.className = 'bg-choice'; const x = document.createElement('button'); x.textContent = '閉じる'; x.onclick = () => { this.el.dialog.hidden = true; }; row.appendChild(x);
            body.append(h, sec, row); this.el.dialog.hidden = false;
        },
        earn(v) { this.s.rice += v; this.s.total += v; this.s.allTime += v; },
        // キメラのよく来る度（1 = ふつう）。よく来るほど、間をあけて「同時に何体も」来る（2026-12-02）
        goldenRate() { return this.evMul('gold') * this.pv('eye') * (1 + this.laneVal('G')) * (this.tree('u3') ? 1.5 : 1) * this.seasonVal('golden'); },
        goldenCount() { const m = this.goldenRate(); return m >= 25 ? 5 : m >= 12 ? 4 : m >= 5 ? 3 : m >= 2 ? 2 : 1; },
        goldenGap() { return Math.max(3000, (40000 + Math.random() * 60000) / this.goldenRate() * this.goldenCount()); }, // 何体も来るときは、そのぶん間があく

        update(dt) {
            const s = this.s;
            s.played = (s.played || 0) + dt;
            this.earn(this.rps() * dt);
            const al = this.pv('auto'); if (al) { const iv = 1 / al; this.autoT = (this.autoT || 0) + dt; let k = 0; while (this.autoT >= iv && k++ < 200) { this.autoT -= iv; this.earn(this.clickPower()); s.clicks++; } if (k >= 200) this.autoT = 0; }
            if (this.tree('t2')) { this.autoT2 = (this.autoT2 || 0) + dt; while (this.autoT2 >= 0.5) { this.autoT2 -= 0.5; this.earn(this.clickPower()); } }
            const at = this.laneVal('A'); if (at > 0) { this.autoT3 = (this.autoT3 || 0) + dt * at; while (this.autoT3 >= 1) { this.autoT3 -= 1; this.earn(this.clickPower()); } }
            // 軽量化: 上の文字は1秒に10回まで、変わったときだけ書きかえる（毎回書くと、画面の計算が毎回おきて重い）
            const se = this.season();
            if ((this._uiT = (this._uiT || 0) + dt) >= 0.1) {
                this._uiT = 0;
                const setT = (el, t) => { if (el && el._t !== t) { el._t = t; el.textContent = t; } };
                setT(this.el.rice, `🌾 ${fmt(s.rice)}`);
                setT(this.el.rps, `1秒に ${fmt(this.rps())}・タップ ${fmt(this.clickPower())}`);
                setT(this.el.season, `${se.icon} ${se.name}: ${se.desc}${this.seasonMul(1) !== 1 ? `（×${Math.round(this.seasonMul(1) * 10) / 10}）` : ''}`);
                setT(this.el.boostEl, Date.now() < this.boost.until ? `✨ 生産×${this.boost.mult}（あと${Math.ceil((this.boost.until - Date.now()) / 1000)}秒）` : '');
                const op = s.clicks < 10 ? '1' : '0'; if (this.el.tapnote.style.opacity !== op) this.el.tapnote.style.opacity = op;
            }
            if (seasonIdx() !== this.lastSeason) { this.lastSeason = seasonIdx(); sfx('season', { gap: 0 }); this.toast(`${se.icon} ${se.name}になった！ ${se.desc}`); this.plants = null; }
            if ((this._t = (this._t || 0) + dt) > 0.3) { this._t = 0; this.tick(); this.renderPanel(false); this.checkAch(); }
            if (s.chal) s.chalT = (s.chalT || 0) + dt;
            // シークレットキメラが飛んでくる
            if (!this.goldens.length && !s.chal && Date.now() > this.nextGolden) this.spawnGolden();
            // 🎉 イベント: 3〜6分ごと（チャレンジ中は起きない）
            if (!this.nextEvent) this.nextEvent = Date.now() + 90000 + Math.random() * 90000;
            if (!s.chal && !this.evNow() && Date.now() > this.nextEvent) { this.startEvent(); this.nextEvent = Date.now() + (180000 + Math.random() * 180000) * (this.tree('sp_fest') ? 0.5 : 1); }
            const ev = this.evNow(); if (this.el.event) { const t = ev ? `${ev.icon} ${ev.name}: ${ev.desc}（あと${Math.ceil((s.ev.until - Date.now()) / 1000)}秒）` : ''; if (this.el.event.textContent !== t) this.el.event.textContent = t; this.el.event.hidden = !ev; }
            if (this.goldens.length && s.chal) { this.goldens.forEach(g => g.el.remove()); this.goldens = []; }
            for (const g of this.goldens.slice()) {
                g.t += dt; if (g.t < 0) continue;
                g.el.hidden = false;
                const W = window.innerWidth, dist = g.t * g.v;
                const x = g.dir > 0 ? -40 + dist : W + 40 - dist, y = g.y + Math.sin(g.t * 2.2) * 26;
                g.el.style.transform = `translate(${Math.round(x - 32)}px, ${Math.round(y - 32)}px)`; // transform で動かす（軽い）
                if (this.tree('sp_catch') && g.t > 1) { this.catchGolden(g); continue; } // 🪤 キメラのわな
                if (dist > W + 80) { g.el.remove(); this.goldens = this.goldens.filter(q => q !== g); if (!this.goldens.length) this.nextGolden = Date.now() + this.goldenGap(); }
            }
            for (const p of this.parts || []) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 400 * dt; p.life -= dt; }
            this.parts = (this.parts || []).filter(p => p.life > 0);
            for (const f of this.floats || []) { f.y -= 50 * dt; f.life -= dt; }
            this.floats = (this.floats || []).filter(f => f.life > 0);
            if (this.harvest > 0) this.harvest -= dt;
        },
        tap(cx, cy) {
            if (this.s.chal === 'c6') { if (!this._noTapT || performance.now() - this._noTapT > 1500) { this._noTapT = performance.now(); this.toastSmall('🏆 チャレンジ中: タップできません'); } return; }
            const now = performance.now();
            this._taps = (this._taps || []).filter(t => now - t < 1000);
            if (this._taps.length >= 20) return; // 1秒に20回まで
            this._taps.push(now);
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
            // 2026-11-29: 買ったとき・買えないときのお知らせは出さない（音だけ）
            if (!this.canHire(i)) { try { SoundManager.sfx('ui', 'error'); } catch (e) {} return; }
            let n = this.buyN || Math.max(1, this.maxBuy(i));
            if (this.s.chal === 'c4' || this.s.chal === 'c12') n = Math.min(n, 10 - this.s.owned[i]);
            const c = this.cost(i, n);
            if (this.s.rice < c) { try { SoundManager.sfx('ui', 'error'); } catch (e) {} return; }
            this.s.rice -= c; this.s.owned[i] += n;
            if (window.Meta) Meta.emit('farm', 'buy', { n });
            sfx('buy', { gap: 0 });
            this.renderPanel(true);
        },
        buyUp(id) {
            const u = this.upgrades().find(x => x.id === id);
            if (this.upsBlocked()) { try { SoundManager.sfx('ui', 'error'); } catch (e) {} return; }
            if (!u || this.s.rice < u.cost) { try { SoundManager.sfx('ui', 'error'); } catch (e) {} return; }
            this.s.rice -= u.cost;
            if (id === 'click') this.s.clickUps++; else this.s.ups[id] = true;
            sfx('upgrade', { gap: 0 });
            this.renderPanel(true);
        },
        // ♾ 無制限の強化のボタン（種もみ・黄金の稲穂・星の宝石のタブの下）
        infSection(P, T, mk, into) { // into: まとめた一覧に入れる（見出しは付けない）
            const D = INF[T], s = this.s;
            if (!into) P.appendChild(mk('div', 'if-sub', D.title));
            const g = into || mk('div', 'if-tree');
            D.items.forEach(it => {
                const lv = this.infLv(T, it.id), c = this.infCost(T, it);
                const b = mk('button', 'if-perk if-inf' + (lv ? ' got' : '') + ((s[D.cur] || 0) < c ? ' poor' : '')); b.dataset.inf = T + ':' + it.id;
                b.append(mk('b', '', `${it.name}${lv ? `　Lv${lv}` : ''}`), mk('span', '', lv ? `今: ${it.desc(it.unit * lv)}` : it.desc(it.unit)));
                if (lv) b.appendChild(mk('span', 'if-perk-next', `次 Lv${lv + 1}: ${it.desc(it.unit * (lv + 1))}`));
                b.appendChild(mk('span', 'if-item-cost', `${D.icon}${c.toLocaleString()}`));
                g.appendChild(b);
            });
            if (!into) P.appendChild(g);
        },
        buyPerk(id) {
            const p = ALL_PERKS.find(x => x.id === id), s = this.s;
            if (!p) return;
            if (this.rule('perksOff')) { try { SoundManager.sfx('ui', 'error'); } catch (e) {} return; }
            const lv = this.pl(id), c = perkCost(p, lv);
            if (s.seeds < c) { try { SoundManager.sfx('ui', 'error'); } catch (e) {} return; }
            s.seeds -= c; s.spent = (s.spent || 0) + c; s.perks[id] = lv + 1;
            sfx('upgrade', { gap: 0 });
            this.renderPanel(true);
        },
        // 0.3秒ごと: 研究・自動化・チャレンジ・新しく使えるようになったもの
        tick() {
            const s = this.s;
            for (const c of this.activeRes()) {
                if (Date.now() < c.end) continue;
                const r = RESEARCH.find(x => x.id === c.id);
                s.res[c.id] = (s.res[c.id] || 0) + 1; delete s.resProg[c.id];
                if (s.resCur === c) s.resCur = null; else s.resMore = (s.resMore || []).filter(q => q !== c);
                if (!s.resCur && s.resMore && s.resMore.length) s.resCur = s.resMore.shift();
                if (r) { sfx('upgrade', { gap: 0 }); this.toast(`🧪 研究完了！「${r.name}」Lv${s.res[r.id]}（${r.desc}）`); }
                // 📋 研究の予約: 同じ研究（MAXなら、次の研究）を自動で始める
                if (this.tree('sp_labq')) { const busy = this.activeRes().map(q => q.id), nx = [r].concat(RESEARCH).find(q => q && this.rl(q.id) < q.max && !busy.includes(q.id)); if (nx) this.startResearch(nx.id, true); }
                this.renderPanel(true);
            }
            if (this.unlocked('auto') && !this.rule('noAuto')) {
                let bought = false;
                // 🌳 種もみの木を自動で（安いものから・選んだものだけ）
                if (s.auto.perk && this.perkAutoOk() && !this.rule('perksOff')) {
                    let k = 0;
                    while (k < 30) {
                        let best = null, bc = Infinity;
                        for (const p of ALL_PERKS) { if (s.auto.skipP[p.id]) continue; const c = perkCost(p, this.pl(p.id)); if (c <= s.seeds && c < bc) { best = p; bc = c; } }
                        if (!best) break;
                        s.seeds -= bc; s.spent = (s.spent || 0) + bc; s.perks[best.id] = this.pl(best.id) + 1; k++;
                    }
                    if (k) this._seedKey = null;
                }
                // ♾ 種もみの無限強化も（種もみの木の自動と同じスイッチ・くわしい設定で選べる）
                if (s.auto.perk && this.perkAutoOk() && !this.rule('perksOff') && this.autoLayer('S', null)) this._seedKey = null;
                // 🌌 黄金の木・🌠 星の木・🪐 宇宙の木と、それぞれの無限強化（その段階まで来たら使える）
                if (s.auto.eup && this.unlocked('tenchi') && !this.rule('eperksOff')) this.autoLayer('E', EPERKS);
                if (s.auto.sup && this.unlocked('sousei')) this.autoLayer('G', SPERKS);
                if (s.auto.uup && this.unlocked('cosmos')) this.autoLayer('U', UPERKS);
                if (s.auto.buy) for (let i = PRODUCERS.length - 1; i >= 0; i--) {
                    const locked = s.owned[i] === 0 && i > 0 && s.owned[i - 1] === 0;
                    if (locked || s.auto.skipW[i]) continue;
                    let k = 0; while (k < 50 && this.canHire(i) && this.cost(i, 1) <= s.rice) { s.rice -= this.cost(i, 1); s.owned[i]++; k++; bought = true; }
                }
                if (s.auto.ups && !this.upsBlocked()) for (const u of this.upgrades(true)) if (u.cost <= s.rice && !s.auto.skipU[this.upKind(u.id)]) { s.rice -= u.cost; if (u.id === 'click') s.clickUps++; else s.ups[u.id] = true; bought = true; }
                if (bought && this.tab !== 'workers') this._upKey = null;
                if (s.auto.reb && this.canReb()) { const gain = this.seedsAvailable() - (s.seeds + (s.spent || 0)); if (this.autoOK(gain, s.lastReb, 'rebP', s.seeds + (s.spent || 0))) this.doRebirth(gain, true); }
                if (s.sperks.s_autoT && s.auto.ten && this.canTen()) { const g = this.earsAvailable(); if (this.autoOK(g, s.lastTen, 'tenP', (s.ears || 0) + (s.earsSpent || 0))) this.doTenchi(g, true); }
                if (this.upk('u_autoS') && s.auto.sou && !s.chal) { const g = this.gemsAvailable(); if (this.autoOK(g, s.lastSou, 'souP', (s.gems || 0) + (s.gemsSpent || 0))) this.doSousei(g, true); }
            }
            if (s.chal) {
                const c = this.chalOf();
                const bar = this.el.chalbar; bar.hidden = false;
                bar.innerHTML = '';
                const now = this.chalNow(c);
                const t = document.createElement('span'); t.textContent = `🏆 ${c.name}: ${this.chalUnit(c)}${fmt(now)} / ${fmt(c.goal)}${c.limit ? `・のこり ${Math.max(0, Math.ceil(c.limit - s.chalT))}秒` : ''}`;
                const b = document.createElement('button'); b.textContent = 'ℹ';
                bar.append(t, b);
                if (now >= c.goal) this.endChallenge(true);
                else if (c.limit && s.chalT >= c.limit) this.endChallenge(false, '⏰ 時間切れ…');
            } else this.el.chalbar.hidden = true;
            s.seen = s.seen || {};
            const news = [];
            for (const [t, name] of [['lab', '🧪 研究所'], ['auto', '🤖 自動化'], ['chal', '🏆 チャレンジ'], ['tenchi', '🌌 天地返し'], ['sousei', '🌠 創世'], ['cosmos', '🪐 新宇宙']]) {
                const ok = this.unlocked(t);
                const btn = this.el.tabs.querySelector(`[data-t="${t}"]`); if (btn) btn.hidden = !ok;
                if (ok && !s.seen[t]) { s.seen[t] = 1; news.push(name); if (btn) btn.classList.add('if-new'); }
            }
            if (news.length) { this.toast(`🔓 ${news.join('・')} が使えるようになった！`); sfx('golden', { gap: 0 }); }
        },
        // 🤖 自動の転生（2026-12-02）: 前回もらった数の ○% 以上もらえるときにする。前回がない（1回目）ときは、しない（0 とくらべない）
        autoPct(k) { return this.s.auto[k] || 100; },
        stepPct(v, d) { const L = [10, 25, 50, 75, 90, 100, 110, 125, 150, 200, 300, 500, 1000]; let i = L.indexOf(v); if (i < 0) i = L.indexOf(100); return L[Math.max(0, Math.min(L.length - 1, i + d))]; },
        // 前回の○%以上で自動。前回がない（天地返し・創世のあとなど）ときは、今持っている数の○%（0こなら、1こでももらえれば）で（2026-12-03）
        autoOK(gain, last, k, held) { const base = last > 0 ? last : Math.max(0, held || 0); return gain > 0 && gain >= Math.ceil(base * this.autoPct(k) / 100); },
        // 研究しているもの（🧪 ふたつの研究・みっつの研究 で同時にいくつも）
        resSlots() { return 1 + (this.tree('sp_lab2') ? 1 : 0) + (this.tree('sp_lab3') ? 1 : 0) + (this.tree('df_lab4') ? 1 : 0); },
        activeRes() { const s = this.s; return [s.resCur].concat(s.resMore || []).filter(Boolean); },
        startResearch(id, quiet) {
            const s = this.s, r = RESEARCH.find(x => x.id === id);
            if (!r || this.rl(id) >= r.max) { if (!quiet) try { SoundManager.sfx('ui', 'error'); } catch (e) {} return; }
            const act = this.activeRes();
            if (act.some(c => c.id === id)) return;
            if (act.length >= this.resSlots()) { if (!quiet) { this.toastSmall(this.resSlots() > 1 ? `⏸ 研究は${this.resSlots()}つまで。どれかを「中断」してね` : '⏸ 今の研究を「中断」してから始めてね'); try { SoundManager.sfx('ui', 'error'); } catch (e) {} } return; }
            const dur = this.resTime(r), f = Math.min(0.999, s.resProg[id] || 0); // 中断した研究は続きから
            const c = { id, end: Date.now() + dur * (1 - f) * 1000, dur };
            if (!s.resCur) s.resCur = c; else (s.resMore = s.resMore || []).push(c);
            if (!quiet) sfx('buy', { gap: 0 }); this.save(); this.renderPanel(true);
        },
        // 研究を中断（進んだ分は取っておく）
        pauseResearch(id) {
            const s = this.s, c = id ? this.activeRes().find(q => q.id === id) : s.resCur;
            if (!c) return;
            const left = Math.max(0, (c.end - Date.now()) / 1000), f = Math.max(0, Math.min(0.999, 1 - left / (c.dur || 1)));
            s.resProg[c.id] = f; if (s.resCur === c) { s.resCur = (s.resMore || []).shift() || null; } else s.resMore = s.resMore.filter(q => q !== c);
            const r = RESEARCH.find(x => x.id === c.id);
            sfx('buy', { gap: 0 }); this.toastSmall(`⏸ 「${r ? r.name : ''}」を中断（${Math.floor(f * 100)}%まで。あとで続きから）`);
            this.save(); this.renderPanel(true);
        },
        perkAutoOk() { return this.s.rebirths >= 8 || (this.s.tenchis || 0) > 0 || (this.s.souseis || 0) > 0; },
        upKind(id) { return id === 'click' ? 'click' : GLOBAL_UPS.some(g => g.id === id) ? 'g' : 'w' + id.split(':')[0]; },
        // 🤖 転生系の強化を自動で買う: 木（1回ずつ）を安いものから、そのあと無限強化を安いものから。買えたら true
        //   skipP（くわしい設定で OFF にしたもの）は買わない。キーは 木のid・'inf:S:prod' など
        autoLayer(T, perks) {
            const D = INF[T], s = this.s, own = { E: 'eperks', G: 'sperks', U: 'uperks' }[T], skip = s.auto.skipP || {};
            let k = 0;
            while (k < 40) {
                let best = null, bc = Infinity;
                if (perks) { s[own] = s[own] || {}; for (const p of perks) if (!s[own][p.id] && !skip[p.id] && p.cost <= (s[D.cur] || 0) && p.cost < bc) { best = { p }; bc = p.cost; } }
                if (!best) for (const it of D.items) { if (skip['inf:' + T + ':' + it.id]) continue; const c = this.infCost(T, it); if (c <= (s[D.cur] || 0) && c < bc) { best = { it }; bc = c; } }
                if (!best) break;
                s[D.cur] -= bc; s[D.spent] = (s[D.spent] || 0) + bc;
                if (best.p) s[own][best.p.id] = true; else { s[D.key] = s[D.key] || {}; s[D.key][best.it.id] = (s[D.key][best.it.id] || 0) + 1; }
                k++;
            }
            if (k && this.tab !== 'auto') this._seedKey = this._tenKey = this._souKey = null;
            return k > 0;
        },
        toggleAuto(k) { this.s.auto[k] = !this.s.auto[k]; sfx('buy', { gap: 0 }); this.renderPanel(true); },
        // 段階ごとのチャレンジ: 転生（この回のお米）・天地返し（種もみも最初から）・創世（黄金の稲穂も最初から）
        chalKeys(c) { const t = c.tier || 'r'; return RUN_KEYS.concat(t === 'r' ? [] : ['seeds', 'spent', 'perks', 'rebRun', 'infS'], t === 's' ? ['ears', 'earsSpent', 'eperks', 'tenchis', 'infE'] : []); },
        chalNow(c) { const s = this.s, t = c.tier || 'r'; return t === 'r' ? s.total : t === 't' ? s.seeds + (s.spent || 0) : (s.ears || 0) + (s.earsSpent || 0); },
        chalUnit(c) { return { r: '🌾', t: '🌱', s: '🌾黄金 ' }[c.tier || 'r']; },
        chalGoalText(c) { const t = c.tier || 'r'; return t === 'r' ? `この回で 🌾${fmt(c.goal)} とる` : t === 't' ? `種もみを ${c.goal} 集める（種もみ・種もみの木も最初から。転生できる）` : `黄金の稲穂を ${c.goal} 集める（稲穂・黄金の木も最初から。転生・天地返しできる）`; },
        askChallenge(id) {
            const c = CHALLENGES.find(x => x.id === id), s = this.s;
            if (!c || s.chal) return;
            if ((c.tier === 't' && !this.unlocked('tenchi')) || (c.tier === 's' && !this.unlocked('sousei'))) return;
            const keys = this.chalKeys(c);
            this.dialog(`🏆 ${c.name}`, `しばり: ${c.rule}
めあて: ${this.chalGoalText(c)}
ごほうび: ${c.reward}（ずっと）

今の農園は取っておかれ、終わるともどります。${(c.tier || 'r') === 'r' ? 'チャレンジ中は転生できません。' : ''}チャレンジ中はシークレットキメラが来ません。`, [['はじめる', () => {
                s.chalSave = JSON.parse(JSON.stringify(keys.reduce((o, k) => (o[k] = s[k], o), {})));
                const f = fresh(); keys.forEach(k => { s[k] = f[k]; });
                s.chal = id; s.chalT = 0;
                if (id === 'c6') s.rice = Math.max(s.rice, 500); // 手作業なし: タップできないので、最初の働き手を雇えるように
                sfx('season', { gap: 0 }); this.toast(`🏆 チャレンジ「${c.name}」スタート！`); this.save(); this.renderPanel(true);
            }], ['やめる', () => {}]]);
        },
        endChallenge(win, why) {
            const s = this.s, c = CHALLENGES.find(x => x.id === s.chal);
            if (!c) return;
            const first = win && !s.chals[c.id];
            if (win) s.chals[c.id] = Date.now();
            if (s.chalSave) Object.keys(s.chalSave).forEach(k => { s[k] = s.chalSave[k]; });
            s.chal = null; s.chalSave = null; s.chalT = 0; this.el.chalbar.hidden = true;
            this.save(); this.renderPanel(true);
            if (win) { sfx('rebirth', { gap: 0 }); this.dialog(`🏆 チャレンジクリア！`, `「${c.name}」をのりこえた！
${first ? `ごほうび: ${c.reward}（ずっと）` : '（ごほうびはもうもらっています）'}

前の農園にもどりました。`, [['やった！', () => {}]]); }
            else this.toast(`${why || '🏆 チャレンジをやめた'}。前の農園にもどりました`);
        },
        treeCan(n) {
            if (this.tree(n.id)) return false;
            if (n.L) return this.tree(n.L.from) && (n.k === 0 || this.tree(n.L.key + (n.k - 1)));
            return !n.req.length || (n.any ? n.req.some(r => this.tree(r)) : n.req.every(r => this.tree(r)));
        },
        buyTree(id) {
            const n = nodeOf(id);
            if (!n || !this.treeCan(n)) { try { SoundManager.sfx('ui', 'error'); } catch (e) {} return; }
            if (!this.spendLeaves(n.cost)) { try { SoundManager.sfx('ui', 'error'); } catch (e) {} return; }
            this._tree = null; const t = (() => { try { return JSON.parse(localStorage.getItem(TREE_KEY) || '{}'); } catch (e) { return {}; } })(); t[id] = Date.now();
            try { localStorage.setItem(TREE_KEY, JSON.stringify(t)); } catch (e) {}
            this._tree = null;
            sfx('upgrade', { gap: 0 }); this.flash = 0.6;
            this.renderPanel(true);
        },
        buySPerk(id) {
            const p = SPERKS.find(x => x.id === id), s = this.s;
            if (!p || s.sperks[id] || s.gems < p.cost) { try { SoundManager.sfx('ui', 'error'); } catch (e) {} return; }
            s.gems -= p.cost; s.gemsSpent = (s.gemsSpent || 0) + p.cost; s.sperks[id] = true;
            sfx('upgrade', { gap: 0 }); this.renderPanel(true);
        },
        // 転生などのあと、はじめのお米・働き手
        applyStart() {
            const s = this.s;
            const ml = this.pl('memory'); if (ml) { s.owned[0] = 10 + 5 * (ml - 1); s.owned[1] = 5 + 2 * (ml - 1); }
            if (this.ep('e_start')) s.rice = 1e6;
            const nl = this.pl('n_start'); if (nl) s.rice = Math.max(s.rice, this.pv('n_start'));
            if (s.sperks.s_start) s.rice = Math.max(s.rice, 1e12);
        },
        buyEPerk(id) {
            const p = EPERKS.find(x => x.id === id), s = this.s;
            if (!p || s.eperks[id] || s.ears < p.cost) { try { SoundManager.sfx('ui', 'error'); } catch (e) {} return; }
            s.ears -= p.cost; s.earsSpent = (s.earsSpent || 0) + p.cost; s.eperks[id] = true;
            sfx('upgrade', { gap: 0 }); this.renderPanel(true);
        },
        // 2026-11-29: 確認は出さない（押したらすぐ）
        askTenchi() { const gain = this.earsAvailable(); if (gain > 0 && this.canTen()) this.doTenchi(gain); },
        // 今の記録から、消すものを消して、のこすものをのこす
        // 前の転生などから4秒たっていないとき・自動のときは、静かにする（音・お知らせ・光なし）
        quietPrestige(auto) { const now = Date.now(), q = auto || now - (this._lastPrestige || 0) < 4000; this._lastPrestige = now; return q; },
        carry(drop) { const keep = Object.assign({}, this.s); RUN_KEYS.concat(drop).forEach(k => delete keep[k]); delete keep.last; return keep; },
        doTenchi(gain, auto) {
            const s = this.s;
            if (gain <= 0 || !this.canTen()) return;
            const keep = this.carry(['seeds', 'spent', 'infS'].concat(s.eperks.e_keep ? [] : ['perks']));
            keep.ears = (s.ears || 0) + gain; keep.earsAll = (s.earsAll || 0) + gain; keep.tenchis = (s.tenchis || 0) + 1; keep.rebRun = 0; keep.lastTen = gain; delete keep.lastReb;
            this.s = Object.assign(fresh(), keep); this.applyStart();
            this.save(); if (window.Meta) Meta.emit('farm', 'tenchi', {});
            if (!this.quietPrestige(auto)) { sfx('rebirth', { gap: 0 }); this.flash = 1.5; this.toast('🌌 天と地がひっくり返った！ 黄金の稲穂を手に入れた'); }
            this.renderPanel(true);
        },
        // 🌠 創世（3段目の転生）
        askSousei() { const gain = this.gemsAvailable(); if (gain > 0 && !this.s.chal) this.doSousei(gain); },
        doSousei(gain, auto) {
            const s = this.s;
            if (gain <= 0 || s.chal) return;
            const keep = this.carry(['seeds', 'spent', 'perks', 'infS', 'ears', 'earsSpent', 'infE'].concat(s.sperks.s_keepE ? [] : ['eperks']));
            keep.gems = (s.gems || 0) + gain; keep.gemsAll = (s.gemsAll || 0) + gain; keep.souseis = (s.souseis || 0) + 1; keep.rebRun = 0; keep.lastSou = gain; delete keep.lastReb; delete keep.lastTen;
            if (this.upk('u_start')) keep.ears = 20;
            this.s = Object.assign(fresh(), keep); this.applyStart();
            this.save(); if (window.Meta) Meta.emit('farm', 'sousei', {});
            if (!this.quietPrestige(auto)) { sfx('rebirth', { gap: 0 }); this.flash = 2.2; this.toast('🌠 新しい世界が生まれた！ 星の宝石を手に入れた'); }
            this.renderPanel(true);
        },
        // 🪐 新宇宙（4段目の転生）: 星の宝石・星の木（宇宙の記憶があれば残る）・星の無限強化も、その下の全部も最初にもどす。回数（転生・天地返し・創世）は残る
        doCosmos(gain) {
            const s = this.s;
            if (gain <= 0 || s.chal || !this.unlocked('cosmos')) return;
            const keep = this.carry(['seeds', 'spent', 'perks', 'infS', 'ears', 'earsSpent', 'infE', 'eperks', 'gems', 'gemsSpent', 'infG'].concat(this.upk('u_keepS') ? [] : ['sperks']));
            keep.kakera = (s.kakera || 0) + gain; keep.kakeraAll = (s.kakeraAll || 0) + gain; keep.cosmos = (s.cosmos || 0) + 1; keep.rebRun = 0;
            if (this.upk('u_start')) keep.ears = 20;
            this.s = Object.assign(fresh(), keep); this.applyStart();
            this.save(); if (window.Meta) Meta.emit('farm', 'cosmos', {});
            if (!this.quietPrestige(false)) { sfx('rebirth', { gap: 0 }); this.flash = 3; this.toast('🪐 宇宙が生まれかわった！ 宇宙のかけらを手に入れた'); }
            this.renderPanel(true);
        },
        buyUPerk(id) {
            const p = UPERKS.find(x => x.id === id), s = this.s;
            s.uperks = s.uperks || {};
            if (!p || s.uperks[id] || (s.kakera || 0) < p.cost) { try { SoundManager.sfx('ui', 'error'); } catch (e) {} return; }
            s.kakera -= p.cost; s.kakeraSpent = (s.kakeraSpent || 0) + p.cost; s.uperks[id] = true;
            this.save(); sfx('upgrade', { gap: 0 }); this.renderPanel(true);
        },
        checkAch() {
            const s = this.s;
            if (!this._leafOld) { this._leafOld = true; const a = this.grantLeaves(); if (a) this.toast(`🍀 今まで取った実績の分の「実りの葉」 +${a}`); }
            for (const [id, name, , test] of ACH) if (!s.ach[id] && test(s, this)) { s.ach[id] = Date.now(); this.toast(`🏅 実績「${name}」（生産+1%・🍀+${this.grantLeaves()}）`); }
        },
        // 🦄 シークレットキメラ: よく来るほど同時に何体も（goldenCount）・🦄 キメラの群れで +1体
        get golden() { return this.goldens[0] || null; },
        spawnGolden() {
            const keys = typeof SECRET_CHIMERAS !== 'undefined' ? Object.values(SECRET_CHIMERAS).map(c => c.id) : [];
            const n = this.goldenCount() + (this.tree('sp_chim') ? 1 : 0), H = window.innerHeight;
            for (let k = 0; k < n; k++) {
                const id = keys[Math.floor(Math.random() * keys.length)], spr = typeof ASSETS !== 'undefined' && ASSETS[id];
                const el = document.createElement('div'); el.className = 'if-goldx'; el.hidden = true;
                if (spr) { const im = document.createElement('img'); im.src = spr.toDataURL(); el.appendChild(im); } else el.textContent = '✨';
                // 前の速さ（田んぼの絵のはばを11秒）の1.6倍。左右どちらからでも、高さはランダム。2体目からは少しずつおくれて来る
                const dir = Math.random() < 0.5 ? 1 : -1;
                const g = { t: -k * 0.45, dir, v: 3.2 * Math.min(window.innerWidth - 16, 1000) / 11 * (k ? 0.9 + Math.random() * 0.25 : 1), y: 70 + Math.random() * Math.max(10, H - 170), el };
                el.classList.toggle('flip', dir < 0); el.style.left = '0px'; el.style.top = '0px'; el.style.transform = 'translate(-200px, -200px)';
                el.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); this.catchGolden(g); });
                this.el.root.appendChild(el); this.goldens.push(g);
            }
            sfx('golden', { gap: 0 });
        },
        catchGolden(g) {
            g = g || this.goldens[0]; if (!g || !this.goldens.includes(g)) return;
            g.el.remove(); this.goldens = this.goldens.filter(q => q !== g);
            if (!this.goldens.length) this.nextGolden = Date.now() + this.goldenGap();
            this.s.golden = (this.s.golden || 0) + 1;
            if (window.Meta) Meta.emit('farm', 'golden', {});
            const sickle = Math.round(this.goldenMult() * 10) / 10;
            for (let k = 0; k < (this.tree('sp_twin') ? 2 : 1); k++) { // ✨ ふたごのボーナス: 2回
                const roll = Math.random();
                if (roll < 0.4) { this.boost = { mult: Math.max(this.boost.until > Date.now() ? this.boost.mult : 0, 7 * sickle), until: Date.now() + 30000 }; this.toast(`✨ 30秒間、生産が${7 * sickle}倍！`); }
                else if (roll < 0.55) { if (!(this.boost.until > Date.now() && this.boost.mult > 3 * sickle)) this.boost = { mult: 3 * sickle, until: Date.now() + 60000 }; this.toast(`🌾 大豊作！ 60秒間、生産が${3 * sickle}倍！`); }
                else { const v = Math.max(this.rps() * 900, this.clickPower() * 50) * sickle; this.earn(v); this.toast(`✨ ボーナス 🌾${fmt(v)}！`); }
            }
            if (this.tree('sp_time')) this.activeRes().forEach(c => { c.end -= 20000; }); // ⏳ 時のしずく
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
        askRebirth() { const s = this.s, gain = this.seedsAvailable() - (s.seeds + (s.spent || 0)); if (gain > 0) this.doRebirth(gain); },
        doRebirth(gain, auto) {
            const s = this.s;
            if (gain <= 0 || !this.canReb()) return;
            const keep = this.carry([]);
            keep.seeds = s.seeds + gain; keep.seedsAll = (s.seedsAll || 0) + gain; keep.rebirths = s.rebirths + 1; keep.rebRun = (s.rebRun || 0) + 1; keep.lastReb = gain;
            this.s = Object.assign(fresh(), keep); this.applyStart();
            if (this.tree('sp_keep') || this.tree('df_keep')) { const k = this.tree('df_keep') ? 0.3 : 0.1; this.s.owned = this.s.owned.map((n, i) => Math.max(n, Math.floor((s.owned[i] || 0) * k))); } // 🏡 働き手が1割（ふるさとの絆で3割）のこる
            if (this.tree('sp_rice')) this.s.rice += Math.floor(s.rice * 0.1); // 🌰 お米の1割
            this.save(); if (window.Meta) Meta.emit('farm', 'rebirth', {});
            if (!this.quietPrestige(auto)) { sfx('rebirth', { gap: 0 }); this.flash = 0.8; this.toast('🌱 生まれ変わった！'); }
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
                const key = `${s.seeds}:${gain}:${JSON.stringify(s.perks)}`;
                if (full || key !== this._seedKey) {
                    this._seedKey = key; P.innerHTML = '';
                    const head = mk('div', 'if-seed-head');
                    head.append(mk('div', 'if-seed-big', `🌱 種もみ ${s.seeds}`), mk('div', '', `種もみは、種もみの木・無限強化で使う・これまでにもらった種もみ ${earned}`));
                    const rb = mk('button', 'bg-big if-rebirth', gain > 0 ? `🌱 転生する（+${gain}）` : s.chal && this.tierOf() === 'r' ? 'チャレンジ中は転生できません' : `転生するには、この回でもっとお米をとる（あと 🌾${fmt(Math.pow(earned + 1, 2) * this.rebBase() - s.total)}）`);
                    head.appendChild(mk('div', 'if-ten-need', `種もみは、この回のお米 🌾${fmt(REB_BASE)} で1つ（4倍で2つ、9倍で3つ…）`));
                    rb.id = 'if-btn-rebirth'; rb.disabled = gain <= 0;
                    const perkBtn = (p, big) => {
                        const lv = this.pl(p.id), c = perkCost(p, lv), b = mk('button', 'if-perk' + (big ? ' if-bigperk' : '') + (lv ? ' got' : '') + (s.seeds < c ? ' poor' : '')); b.dataset.perk = p.id;
                        b.append(mk('b', '', `${p.name}${lv ? `　Lv${lv}` : ''}`));
                        if (lv) b.append(mk('span', '', `今: ${p.desc(lv)}`), mk('span', 'if-perk-next', `次 Lv${lv + 1}: ${p.desc(lv + 1)}`)); else b.append(mk('span', '', p.desc(1)));
                        b.append(mk('span', 'if-item-cost', `🌱${c.toLocaleString()}`));
                        return b;
                    };
                    // 🌳 強化は1つの一覧にまとめる（2026-12-02: 前は 木・大樹・無限強化 の3つに分かれていた）。大樹と無限強化は、ふちの色でわかる
                    P.append(head, rb, mk('div', 'if-sub', '🌳 種もみの強化（ずっと続く・何回でも強くできる）'));
                    const tree = mk('div', 'if-tree'); PERKS.forEach(p => tree.appendChild(perkBtn(p))); BIG_PERKS.forEach(p => tree.appendChild(perkBtn(p, true)));
                    this.infSection(P, 'S', mk, tree); P.appendChild(tree);
                }
            } else if (this.tab === 'tree') {
                const stars = this.leaves(), key = stars + ':' + treeCount();
                if (full || key !== this._treeKey) {
                    this._treeKey = key; P.innerHTML = '';
                    P.appendChild(mk('div', 'if-sub', `🍀 スキルツリー（今 🍀${stars.toLocaleString()}・🍀実りの葉は農園の実績でもらえる・ずっと消えない）`));
                    const wrap = mk('div', 'if-tree-wrap'), cols = 7, rows = TREE_H; wrap.style.aspectRatio = `${cols} / ${rows}`;
                    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('class', 'if-tree-lines'); svg.setAttribute('viewBox', `0 0 ${cols * 100} ${rows * 100}`); svg.setAttribute('preserveAspectRatio', 'none');
                    STREE.forEach(n => n.req.forEach(r => { const a = STREE.find(x => x.id === r); const l = document.createElementNS('http://www.w3.org/2000/svg', 'line'); l.setAttribute('x1', (a.x + 0.5) * 100); l.setAttribute('y1', (a.y + 0.5) * 100); l.setAttribute('x2', (n.x + 0.5) * 100); l.setAttribute('y2', (n.y + 0.5) * 100); l.setAttribute('class', this.tree(a.id) && this.tree(n.id) ? 'on' : this.tree(a.id) ? 'next' : ''); svg.appendChild(l); }));
                    wrap.appendChild(svg);
                    STREE.forEach(n => {
                        const got = this.tree(n.id), can = this.treeCan(n);
                        const b = mk('button', 'if-tnode' + (n.sp ? ' sp' : '') + (n.df ? ' df' : '') + (got ? ' got' : can ? (stars >= n.cost ? ' can' : ' poor') : ' lock'));
                        b.dataset.tree = n.id; b.style.left = ((n.x + 0.5) / cols * 100) + '%'; b.style.top = ((n.y + 0.5) / rows * 100) + '%';
                        b.title = `${n.name}: ${n.desc}`;
                        b.append(mk('span', 'if-tnode-ic', n.icon), mk('b', '', n.name), mk('span', 'if-tnode-d', n.desc), mk('span', 'if-item-cost', got ? '✅' : `🍀${n.cost}`));
                        wrap.appendChild(b);
                    });
                    P.appendChild(wrap);
                }
            } else if (this.tab === 'lab') {
                const key = JSON.stringify([s.res, this.activeRes().map(c => c.id), s.resProg, this.resSlots()]);
                if (full || key !== this._labKey) {
                    this._labKey = key; P.innerHTML = '';
                    P.appendChild(mk('div', 'if-sub', `🧪 研究所（${this.resSlots() > 1 ? `${this.resSlots()}つ同時に` : '1つずつ'}。時間がたつと終わる・閉じていても進む・中断しても進んだ分は取っておく）${this.labSpeed() > 1 ? `・速さ ×${this.labSpeed()}` : ''}${this.tree('sp_labq') ? '・📋 終わると次を自動で' : ''}`));
                    if (s.resCur) { const pb = mk('button', 'if-respause', this.activeRes().length > 1 ? '⏸ 研究を全部中断する' : '⏸ 今の研究を中断する'); pb.id = 'if-btn-respause'; P.appendChild(pb); }
                    const g = mk('div', 'if-labs');
                    RESEARCH.forEach(r => {
                        const lv = this.rl(r.id), max = lv >= r.max, cur = this.activeRes().some(c => c.id === r.id), full = this.activeRes().length >= this.resSlots();
                        const b = mk('button', 'if-lab' + (cur ? ' cur' : '') + (max ? ' got' : '') + (full && !cur ? ' poor' : '')); b.dataset.res = r.id;
                        b.append(mk('span', 'if-up-ic', r.icon));
                        const tx = mk('div', 'if-up-text');
                        tx.append(mk('b', '', `${r.name} Lv${lv}/${r.max}`), mk('span', '', `${r.desc}（今 ${lv}回分）`));
                        const f = s.resProg[r.id] || 0;
                        const bar = mk('i', 'if-lab-bar'); const fill = mk('i'); if (f && !cur) fill.style.width = (f * 100) + '%'; bar.appendChild(fill); tx.appendChild(bar);
                        tx.appendChild(mk('span', 'if-item-cost if-lab-time', max ? 'MAX' : cur ? '' : f ? `⏸ 続きから（${Math.floor(f * 100)}%・のこり ${this.dur(this.resTime(r) * (1 - f))}）` : `⏱ ${this.dur(this.resTime(r))}`));
                        b.appendChild(tx); g.appendChild(b);
                    });
                    P.appendChild(g);
                }
                for (const c of this.activeRes()) {
                    const b = P.querySelector(`[data-res="${c.id}"]`);
                    if (b) { const left = Math.max(0, (c.end - Date.now()) / 1000), f = 1 - left / (c.dur || 1); b.querySelector('.if-lab-bar i').style.width = (f * 100) + '%'; b.querySelector('.if-lab-time').textContent = `🧪 研究中… のこり ${this.dur(left)}`; }
                }
            } else if (this.tab === 'auto') {
                const key = JSON.stringify(s.auto) + s.rebirths + ':' + !!s.sperks.s_autoT + ':' + s.owned.map(n => n > 0 ? 1 : 0).join('');
                if (full || key !== this._autoKey) {
                    this._autoKey = key; P.innerHTML = '';
                    P.appendChild(mk('div', 'if-sub', '🤖 自動化（転生の回数で使えるようになる・ずっと続く）'));
                    const g = mk('div', 'if-autos');
                    const T = s.tenchis > 0;
                    [['buy', '👥 働き手を自動で雇う', '高い働き手から、買えるだけ雇う（下の「くわしい設定」で選べる）', T || s.rebirths >= 1, '転生1回'], ['ups', '⬆ 強化を自動で買う', '買える強化を安いものから買う（下の「くわしい設定」で選べる）', T || s.rebirths >= 2, '転生2回'], ['reb', '🌱 自動で転生', s.lastReb ? `前回（🌱${s.lastReb}）の ${this.autoPct('rebP')}%（🌱${Math.ceil(s.lastReb * this.autoPct('rebP') / 100)}）以上もらえるとき、自動で転生` : `前回の ${this.autoPct('rebP')}% 以上もらえるとき、自動で転生（前回がないときは、今持っている🌱の ${this.autoPct('rebP')}% 以上で）`, T || s.rebirths >= 5, '転生5回'], ['ten', '🌌 自動で天地返し', s.lastTen ? `前回（🌾${s.lastTen}）の ${this.autoPct('tenP')}%（🌾${Math.ceil(s.lastTen * this.autoPct('tenP') / 100)}）以上もらえるとき、自動で天地返し` : `前回の ${this.autoPct('tenP')}% 以上もらえるとき、自動で天地返し（前回がないときは、今持っている🌾の ${this.autoPct('tenP')}% 以上で）`, !!s.sperks.s_autoT, '星の木「自動の天地返し」'], ['sou', '🌠 自動で創世', s.lastSou ? `前回（💎${s.lastSou}）の ${this.autoPct('souP')}%（💎${Math.ceil(s.lastSou * this.autoPct('souP') / 100)}）以上もらえるとき、自動で創世` : `前回の ${this.autoPct('souP')}% 以上もらえるとき、自動で創世（前回がないときは、今持っている💎の ${this.autoPct('souP')}% 以上で）`, this.upk('u_autoS'), '宇宙の木「自動の創世」'], ['perk', '🌳 種もみの木を自動で覚える', '買える種もみの木・大樹・♾無限強化を、安いものから覚える（下の「くわしい設定」で選べる）', this.perkAutoOk(), '転生8回'],
                        ['eup', '🌌 黄金の木・無限強化を自動で', '黄金の稲穂で、黄金の木（安いものから）と ♾黄金の無限強化を買う', this.unlocked('tenchi'), '天地返しが使えるようになる'],
                        ['sup', '🌠 星の木・無限強化を自動で', '星の宝石で、星の木（安いものから）と ♾星の無限強化を買う', this.unlocked('sousei'), '創世が使えるようになる'],
                        ['uup', '🪐 宇宙の木・無限強化を自動で', '宇宙のかけらで、宇宙の木（安いものから）と ♾宇宙の無限強化を買う', this.unlocked('cosmos'), '新宇宙が使えるようになる']].forEach(([k, name, desc, ok, need]) => {
                        const r = mk('div', 'if-auto' + (ok ? '' : ' poor'));
                        const tx = mk('div', 'if-up-text'); tx.append(mk('b', '', name), mk('span', '', ok ? desc : `🔒 ${need}で使える`));
                        r.appendChild(tx);
                        if (k === 'reb' && ok) { const nb = mk('div', 'if-rebn'); [['-1', '−'], ['1', '+']].forEach(([m, t]) => { const x = mk('button', '', t); x.dataset.rebn = m; nb.appendChild(x); }); nb.insertBefore(mk('b', '', `${this.autoPct('rebP')}%`), nb.lastChild); r.appendChild(nb); }
                        if (k === 'sou' && ok) { const nb = mk('div', 'if-rebn'); [['-1', '−'], ['1', '+']].forEach(([m, t]) => { const x = mk('button', '', t); x.dataset.soun = m; nb.appendChild(x); }); nb.insertBefore(mk('b', '', `${this.autoPct('souP')}%`), nb.lastChild); r.appendChild(nb); }
                        if (k === 'ten' && ok) { const nb = mk('div', 'if-rebn'); [['-1', '−'], ['1', '+']].forEach(([m, t]) => { const x = mk('button', '', t); x.dataset.tenn = m; nb.appendChild(x); }); nb.insertBefore(mk('b', '', `${this.autoPct('tenP')}%`), nb.lastChild); r.appendChild(nb); }
                        if (ok) { const sw = mk('button', 'if-switch' + (s.auto[k] ? ' on' : ''), s.auto[k] ? 'ON' : 'OFF'); sw.dataset.auto = k; r.appendChild(sw); }
                        g.appendChild(r);
                    });
                    P.appendChild(g);
                    // くわしい設定: 何を買って、何を買わないか
                    if (T || s.rebirths >= 1) {
                        P.appendChild(mk('div', 'if-sub', '⚙ くわしい設定（押して ON / OFF。OFF のものは自動で買わない）'));
                        const chip = (label, on, attr, v) => { const b = mk('button', 'if-chip' + (on ? ' on' : ''), (on ? '✅ ' : '⛔ ') + label); b.dataset[attr] = v; return b; };
                        const w = mk('div', 'if-chips'); w.appendChild(mk('b', 'if-chips-t', '👥 雇う働き手'));
                        PRODUCERS.forEach((p, i) => { if (i === 0 || s.owned[i] > 0 || s.owned[i - 1] > 0) w.appendChild(chip(p.name, !s.auto.skipW[i], 'skipw', i)); });
                        const u = mk('div', 'if-chips'); u.appendChild(mk('b', 'if-chips-t', '⬆ 買う強化'));
                        u.append(chip('タップの力アップ', !s.auto.skipU.click, 'skipu', 'click'), chip('農園ぜんたいの強化（肥料・用水路・精米機・黄金の鎌）', !s.auto.skipU.g, 'skipu', 'g'));
                        PRODUCERS.forEach((p, i) => { if (s.owned[i] > 0) u.appendChild(chip(`${p.name} ×2`, !s.auto.skipU['w' + i], 'skipu', 'w' + i)); });
                        P.append(w, u);
                        if (this.perkAutoOk()) {
                            const pk = mk('div', 'if-chips'); pk.appendChild(mk('b', 'if-chips-t', '🌳 自動で覚える種もみの木'));
                            ALL_PERKS.forEach(p => pk.appendChild(chip(p.name, !s.auto.skipP[p.id], 'skipp', p.id)));
                            INF.S.items.forEach(it => pk.appendChild(chip('♾ ' + it.name, !s.auto.skipP['inf:S:' + it.id], 'skipp', 'inf:S:' + it.id)));
                            P.appendChild(pk);
                        }
                        // 🌌🌠🪐 それぞれの木・無限強化で、自動で買うもの
                        [['E', EPERKS, '🌌 自動で買う黄金の木・無限強化', 'tenchi'], ['G', SPERKS, '🌠 自動で買う星の木・無限強化', 'sousei'], ['U', UPERKS, '🪐 自動で買う宇宙の木・無限強化', 'cosmos']].forEach(([T, list, title, need]) => {
                            if (!this.unlocked(need)) return;
                            const c = mk('div', 'if-chips'); c.appendChild(mk('b', 'if-chips-t', title));
                            list.forEach(p => c.appendChild(chip(p.name, !s.auto.skipP[p.id], 'skipp', p.id)));
                            INF[T].items.forEach(it => c.appendChild(chip('♾ ' + it.name, !s.auto.skipP['inf:' + T + ':' + it.id], 'skipp', 'inf:' + T + ':' + it.id)));
                            P.appendChild(c);
                        });
                    }
                }
            } else if (this.tab === 'chal') {
                const key = JSON.stringify([s.chals, s.chal, this.unlocked('tenchi'), this.unlocked('sousei')]);
                if (full || key !== this._chalKey) {
                    this._chalKey = key; P.innerHTML = '';
                    P.appendChild(mk('div', 'if-sub', `🏆 チャレンジ ${Object.keys(s.chals).length}/${CHALLENGES.length}（今の農園は取っておかれ、終わるともどる・チャレンジ中はシークレットキメラが来ない）`));
                    if (s.chal) { const q = mk('button', 'bg-big if-chalquit', '🚪 チャレンジをやめる'); q.id = 'if-btn-chalquit'; P.appendChild(q); }
                    [['r', '🌱 転生のチャレンジ（この回のお米）', true], ['t', '🌌 天地返しのチャレンジ（種もみ・種もみの木も最初から）', this.unlocked('tenchi')], ['s', '🌠 創世のチャレンジ（黄金の稲穂・黄金の木も最初から）', this.unlocked('sousei')]].forEach(([tier, title, open]) => {
                        const list = CHALLENGES.filter(c => (c.tier || 'r') === tier), n = list.filter(c => s.chals[c.id]).length;
                        P.appendChild(mk('div', 'if-sub if-chal-tier', `${title}　${n}/${list.length}${open ? '' : '　🔒 ' + (tier === 't' ? '天地返しが使えると開く' : '創世が使えると開く')}`));
                        if (!open) return;
                        const g = mk('div', 'if-chals');
                        list.forEach(c => {
                            const got = !!s.chals[c.id], cur = s.chal === c.id;
                            const b = mk('button', 'if-chal' + (got ? ' got' : '') + (cur ? ' cur' : '') + (s.chal && !cur ? ' poor' : '')); if (!s.chal) b.dataset.chal = c.id;
                            const tx = mk('div', 'if-up-text');
                            tx.append(mk('b', '', `${got ? '✅' : cur ? '▶' : '🏆'} ${c.name}`), mk('span', '', `しばり: ${c.rule}`), mk('span', '', `めあて: ${tier === 'r' ? '🌾' + fmt(c.goal) : tier === 't' ? `🌱種もみ ${c.goal}` : `🌾黄金の稲穂 ${c.goal}`}${c.limit ? `（${Math.round(c.limit / 60)}分以内）` : ''}`), mk('span', 'if-item-cost', `ごほうび: ${c.reward}`));
                            b.appendChild(tx); g.appendChild(b);
                        });
                        P.appendChild(g);
                    });
                }
            } else if (this.tab === 'tenchi') {
                const gain = this.earsAvailable(), key = `${s.ears}:${gain}:${Object.keys(s.eperks).length}:${s.chal}`;
                if (full || key !== this._tenKey) {
                    this._tenKey = key; P.innerHTML = '';
                    const head = mk('div', 'if-seed-head if-ten-head');
                    head.append(mk('div', 'if-seed-big', `🌾 黄金の稲穂 ${s.ears}`), mk('div', '', `稲穂は、黄金の木・無限強化で使う・天地返し ${s.tenchis || 0}回`));
                    const earned = s.seeds + (s.spent || 0), next = earned < TEN_NEED ? TEN_NEED : Math.ceil(this.tenchiBase() * Math.pow(this.earsRaw() + 1, 1 / 0.7));
                    head.appendChild(mk('div', 'if-ten-need', `天地返しは、種もみを合わせて ${TEN_NEED} 集めてから（そのとき稲穂 ${Math.floor(Math.pow(TEN_NEED / TEN_BASE, 0.7))}つ・集めるほど多く）`));
                    const rb = mk('button', 'bg-big if-tenchi', !this.canTen() ? 'チャレンジ中はできません' : gain > 0 ? `🌌 天地返し（稲穂 +${gain}）` : `天地返しには、種もみをもっと集める（今 ${earned} / ${next}）`);
                    rb.id = 'if-btn-tenchi'; rb.disabled = gain <= 0 || !this.canTen();
                    P.append(head, rb, mk('div', 'if-sub', '🌟 黄金の強化（稲穂で、ずっと続く強い力）'));
                    const tree = mk('div', 'if-tree');
                    EPERKS.forEach(p => { const b = mk('button', 'if-perk if-eperk' + (s.eperks[p.id] ? ' got' : s.ears < p.cost ? ' poor' : '')); b.dataset.eperk = p.id; b.append(mk('b', '', (s.eperks[p.id] ? '✅ ' : '') + p.name), mk('span', '', p.desc), mk('span', 'if-item-cost', s.eperks[p.id] ? '覚えた' : `🌾${p.cost}`)); tree.appendChild(b); });
                    this.infSection(P, 'E', mk, tree); P.appendChild(tree);
                }
            } else if (this.tab === 'sousei') {
                const gain = this.gemsAvailable(), key = `${s.gems}:${gain}:${Object.keys(s.sperks).length}:${!!s.chal}`;
                if (full || key !== this._souKey) {
                    this._souKey = key; P.innerHTML = '';
                    const head = mk('div', 'if-seed-head if-sou-head');
                    head.append(mk('div', 'if-seed-big', `💎 星の宝石 ${s.gems}`), mk('div', '', `宝石は、星の木・無限強化で使う・創世 ${s.souseis || 0}回`));
                    const earsHere = (s.ears || 0) + (s.earsSpent || 0), next = Math.ceil(this.soushiBase() * Math.pow(gain + 1, 1 / 0.6));
                    head.appendChild(mk('div', 'if-ten-need', `星の宝石は、黄金の稲穂 ${SOU_BASE} で1つ（集めるほど多く）`));
                    const rb = mk('button', 'bg-big if-sousei', s.chal ? 'チャレンジ中はできません' : gain > 0 ? `🌠 創世（宝石 +${gain}）` : `創世には、黄金の稲穂をもっと集める（今 ${earsHere} / ${next}）`);
                    rb.id = 'if-btn-sousei'; rb.disabled = gain <= 0 || !!s.chal;
                    P.append(head, rb, mk('div', 'if-sub', '🌠 星の強化（宝石で、ずっと続くとても強い力）'));
                    const tree = mk('div', 'if-tree');
                    SPERKS.forEach(p => { const b = mk('button', 'if-perk if-sperk' + (s.sperks[p.id] ? ' got' : s.gems < p.cost ? ' poor' : '')); b.dataset.sperk = p.id; b.append(mk('b', '', (s.sperks[p.id] ? '✅ ' : '') + p.name), mk('span', '', p.desc), mk('span', 'if-item-cost', s.sperks[p.id] ? '覚えた' : `💎${p.cost}`)); tree.appendChild(b); });
                    this.infSection(P, 'G', mk, tree); P.appendChild(tree);
                }
            } else if (this.tab === 'cosmos') {
                const gain = this.kakeraAvailable(), key = `${s.kakera}:${gain}:${Object.keys(s.uperks || {}).length}:${!!s.chal}:${JSON.stringify(s.infU)}`;
                if (full || key !== this._cosKey) {
                    this._cosKey = key; P.innerHTML = '';
                    const head = mk('div', 'if-seed-head if-sou-head');
                    head.append(mk('div', 'if-seed-big', `🔮 宇宙のかけら ${s.kakera || 0}`), mk('div', '', `かけらは、宇宙の木・無限強化で使う・新宇宙 ${s.cosmos || 0}回`));
                    const gemsHere = (s.gems || 0) + (s.gemsSpent || 0), next = Math.ceil(COS_BASE * Math.pow(gain + 1, 2));
                    head.appendChild(mk('div', 'if-ten-need', `宇宙のかけらは、星の宝石 ${COS_BASE} で1つ（4倍で2つ、9倍で3つ…）。星の宝石・星の木・星の無限強化と、その下の全部が最初にもどる（転生・天地返し・創世の回数・研究・チャレンジ・自動化・実績・スキルはそのまま）`));
                    const rb = mk('button', 'bg-big if-cosmos', s.chal ? 'チャレンジ中はできません' : gain > 0 ? `🪐 新宇宙（かけら +${gain}）` : `新宇宙には、星の宝石をもっと集める（今 ${gemsHere} / ${next}）`);
                    rb.id = 'if-btn-cosmos'; rb.disabled = gain <= 0 || !!s.chal;
                    P.append(head, rb, mk('div', 'if-sub', '🪐 宇宙の強化（かけらで、ずっと続くとても強い力）'));
                    const tree = mk('div', 'if-tree');
                    UPERKS.forEach(p => { const got = this.upk(p.id), b = mk('button', 'if-perk if-sperk' + (got ? ' got' : (s.kakera || 0) < p.cost ? ' poor' : '')); b.dataset.uperk = p.id; b.append(mk('b', '', (got ? '✅ ' : '') + p.name), mk('span', '', p.desc), mk('span', 'if-item-cost', got ? '覚えた' : `🔮${p.cost}`)); tree.appendChild(b); });
                    this.infSection(P, 'U', mk, tree); P.appendChild(tree);
                }
            } else if (this.tab === 'ach') {
                const n = Object.keys(s.ach).length;
                if (full || n !== this._achN) {
                    this._achN = n; P.innerHTML = '';
                    P.appendChild(mk('div', 'if-sub', `🏅 実績 ${n}/${ACH.length}（1つで生産+1%、今 +${n}%・🍀実りの葉も ★の数で 5・15・40・100）`));
                    const g = mk('div', 'if-achs');
                    ACH.forEach(([id, name, desc]) => { const d = mk('div', 'if-ach' + (s.ach[id] ? ' got' : '')); d.append(mk('b', '', (s.ach[id] ? '🏅 ' : '🔒 ') + name), mk('span', '', desc)); g.appendChild(d); });
                    P.appendChild(g);
                }
            } else if (this.tab === 'stats') {
                P.innerHTML = '';
                const rows = [['お米（これまでの合計）', fmt(s.allTime)], ['お米（この回）', fmt(s.total)], ['1秒に', fmt(this.rps())], ['タップ1回', fmt(this.clickPower())], ['生産の倍率', `×${fmt(this.allMult())}（おさえる前 ×${fmt(this.allMultRaw())}）`], ['タップした回数', s.clicks.toLocaleString()], ['働き手', `${totalOwned(s)}人`], ['シークレットキメラ', `${s.golden || 0}回つかまえた`], ['転生', `${s.rebirths}回`], ['遊んだ時間', `${Math.floor((s.played || 0) / 3600)}時間${Math.floor((s.played || 0) % 3600 / 60)}分`], ['🌌 天地返し', `${s.tenchis || 0}回`], ['🌾 黄金の稲穂（これまで）', `${s.earsAll || 0}`], ['🌠 創世', `${s.souseis || 0}回`], ['💎 星の宝石（これまで）', `${s.gemsAll || 0}`], ['🪐 新宇宙', `${s.cosmos || 0}回`], ['🔮 宇宙のかけら（これまで）', `${s.kakeraAll || 0}`], ['🧪 研究のLv', `${Object.values(s.res || {}).reduce((a, b) => a + b, 0)}`], ['🌟 覚えたスキル', `${treeCount()} / ${STREE.length}`], ['🌙 閉じている間', `最大 ${this.awayCapH()}時間・ふだんの ${Math.round(this.awayEff() * 100)}% の速さ${this.rates() ? '' : '（種もみ などの速さは、はかっているところ）'}`], ['🍀 実りの葉', `${leafW().n.toLocaleString()}（これまで ${leafW().earned.toLocaleString()}）`]];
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
    IF.LEAF_TIER = LEAF_TIER;
    IF.DATA = { PRODUCERS, STREE, ALL_PERKS, perkCost, INF }; // 🛠 テスト・バランス調べ用
    IF.achUnlocked = function () { if (!this.s) this.load(); return this.s.ach || {}; };
    window.IdleFarm = IF;
})();
