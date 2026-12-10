// =====================================================================
// 🌾 いなむー農園（放置・育成の世界）
//   田んぼ（上の景色）をタップしてお米をとる → お米で働き手（ユニット）を雇うと、自動でお米が増える
//   景色: 昼と夜（2分でひとまわり）・四季（4分ごとに変わる。季節ごとにボーナス）・育つ稲・歩く働き手
//   強化: 働き手が10・25・50…人で力が2倍、タップの力、農園ぜんたいの強化、♾ 何回でも買える強化（RUPS・2026-12-04）
//   転生（6段・2026-12-04 作り直し）: それぞれの段の通貨で、20この「何回でも買える強化」を買う（LAYERS）
//     🌱 転生 → 種もみ ・ 🌌 天地返し → 黄金の稲穂 ・ 🌠 創世 → 星の宝石 ・ 🪐 新宇宙 → 宇宙のかけら
//     🌀 次元越え → 次元の結晶 ・ 🕳 特異点 → 始まりの光
//   🎁 段ごとのしくみ（2026-12-11）: 関所とむずかしさをなくして、かわりに段ごとにちがうしくみ（苗床・天気・星座・探査・共鳴・はじまりの木）。
//      転生しやすくなった分、段の強化と ♾ 何回でも買える強化は値段を上げて、力を下げた
//   実績200個（1つで生産+1%・🍀 実りの葉）。閉じている間も増える
//   🧪 研究所: 20この研究・どれも Lv100 まで（閉じている間も進む）
//   🤖 自動化・🏆 チャレンジ（35こ）・🎉 イベント
//   🍀 スキル（2026-12-04 作り直し）: 6つの道。実績を全部とっても、最後まで行けるのは3つの道だけ。
//      ほかではもらえない特別な力（キメラを自動でつかまえる・自動の新宇宙…）。振り直しできる
//   タップは1秒に20回まで（CPS 20）
//   記録はこの端末（localStorage）に保存
// =====================================================================
(function () {
    'use strict';
    const SAVE_KEY = 'inamu_idle';
    const UNITS = [[1e44, '載'], [1e40, '正'], [1e36, '澗'], [1e32, '溝'], [1e28, '穣'], [1e24, '𥝱'], [1e20, '垓'], [1e16, '京'], [1e12, '兆'], [1e8, '億'], [1e4, '万']];
    // 🔢 大きな数（2026-12-05）: ふつうの数は 1.8e308 までしか持てない。お米・値段が 1e300 をこえたら「10の何乗か」(l) だけで持つ（Big）
    //   1e300 より小さいときは、ふつうの数のまま（前の記録・計算・テストはそのまま）。保存は 'e1234.5' の文字（読むときにもどす）
    //   Big は valueOf が Infinity なので、ふつうの数とのくらべ（>= 1e52 など）はそのまま正しい。Big どうしは bCmp でくらべる
    const BIG_AT = 300;
    class Big { constructor(l) { this.l = l; } valueOf() { return Infinity; } toString() { return 'e' + this.l; } toJSON() { return 'e' + this.l; } }
    function isBig(x) { return x instanceof Big; }
    function lg(x) { return isBig(x) ? x.l : x > 0 ? Math.log10(x) : -Infinity; }
    function fromL(l) { return l < BIG_AT ? Math.pow(10, l) : new Big(l); }
    function bNorm(x) { return typeof x === 'number' && x >= 1e300 && isFinite(x) ? new Big(Math.log10(x)) : x; }
    function bRevive(x) { return typeof x === 'string' && /^e[\d.]+$/.test(x) ? new Big(+x.slice(1)) : x; }
    function bAdd(a, b) {
        if (!isBig(a) && !isBig(b)) return bNorm(a + b);
        const x = lg(a), y = lg(b), hi = Math.max(x, y), lo = Math.min(x, y);
        return fromL(lo === -Infinity ? hi : hi + Math.log10(1 + Math.pow(10, lo - hi)));
    }
    // a − b（0 より下にはしない）
    function bSub(a, b) {
        if (!isBig(a) && !isBig(b)) return Math.max(0, a - b);
        const x = lg(a), y = lg(b); if (y >= x) return 0;
        const l = y - x < -17 ? x : x + Math.log10(1 - Math.pow(10, y - x));
        return l < BIG_AT ? Math.floor(Math.pow(10, l)) : new Big(l);
    }
    function bMul(a, k) { if (!(k > 0)) return 0; if (!isBig(a)) { const r = a * k; if (r < 1e300) return r; } return fromL(lg(a) + Math.log10(k)); }
    function bCmp(a, b) { if (!isBig(a) && !isBig(b)) return a < b ? -1 : a > b ? 1 : 0; const x = lg(a), y = lg(b); return x < y ? -1 : x > y ? 1 : 0; }
    function bMax(a, b) { return bCmp(a, b) >= 0 ? a : b; }
    function bFloor(x) { return isBig(x) ? x : Math.floor(x); }
    // 値段 = base × gr^lv × mul（大きくなったら Big）
    function bCost(base, gr, lv, mul) { const l = Math.log10(base) + lv * Math.log10(gr) + Math.log10(mul); if (l < 290) { const c = Math.ceil(base * Math.pow(gr, lv) * mul); if (c > 0 && isFinite(c)) return c; } return l < BIG_AT ? Math.ceil(Math.pow(10, l)) : new Big(l); }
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
    // 💰 転生以外の値段（2026-11-29: 全体的に下げた）。働き手・強化（お米）は半分、研究の時間は 0.7倍
    const PRICE_DOWN = 0.5, LAB_DOWN = 0.7;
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
    // ♾ 転生の強化（2026-12-04 作り直し）: 6つの段に20こずつ。どれも何回でも買える（値段は base × gr^Lv）
    //   k: 力の種類（eff で全部の段を合わせる）、v: Lv1つの力
    //   かけ算（1 + v×Lv）: prod 生産・tap タップ・all 両方・gold キメラのボーナス・rate キメラの来やすさ・lab 研究の速さ・season 季節・event イベントの長さ・offE 閉じている間の速さ
    //                       seed/ear/gem/kak/crys/light もらえる通貨。cheap は働き手の値段を ÷(1 + v×Lv)
    //   たし算（v×Lv）: autotap 自動タップ/秒・offH 閉じている間の時間・startW はじめの働き手・startExp はじめのお米（10^(2+合計)）・startEar/startGem/startKak はじめの通貨・ach 実績1つの力
    //   のこす（1 −（1 − v）^Lv）: keepS など。その段より上の転生をしたとき、その段の強化の Lv をこれだけのこす
    const r3 = v => Math.round(v * 1000) / 1000;
    const pct = v => `${Math.round(v * 1000) / 10}%`;
    const KIND = {
        prod: v => `生産 +${pct(v)}`, tap: v => `タップ +${pct(v)}`, all: v => `生産・タップ +${pct(v)}`, gold: v => `キメラのボーナス +${pct(v)}`, rate: v => `キメラが来やすく +${pct(v)}`,
        lab: v => `研究の速さ +${pct(v)}`, season: v => `季節のボーナス +${pct(v)}`, event: v => `イベントの時間 +${pct(v)}`, offE: v => `閉じている間に増える速さ +${pct(v)}`,
        seed: v => `もらえる種もみ +${pct(v)}`, ear: v => `もらえる黄金の稲穂 +${pct(v)}`, gem: v => `もらえる星の宝石 +${pct(v)}`, kak: v => `もらえる宇宙のかけら +${pct(v)}`, crys: v => `もらえる次元の結晶 +${pct(v)}`, light: v => `もらえる始まりの光 +${pct(v)}`,
        cheap: v => `働き手の値段 ${pct(1 - 1 / (1 + v))} 安く`, autotap: v => `自動で1秒に ${r3(v)}回タップ`, offH: v => `閉じている間に増える時間 +${r3(v)}時間`,
        startW: v => `転生などのあと、田植えの稲 ${Math.round(v)}人・扇の稲畑 ${Math.floor(v / 2)}人から`, startExp: v => `転生などのあと、お米 🌾${fmt(fromL(2 + v))} から`,
        startEar: v => `創世などのあと、黄金の稲穂 ${fmt(v)} から`, startGem: v => `新宇宙などのあと、星の宝石 ${fmt(v)} から`, startKak: v => `次元越えなどのあと、宇宙のかけら ${fmt(v)} から`, ach: v => `実績1つの力 +${pct(v)}`,
        keepS: v => `天地返しなどのとき、種もみの強化の Lv を ${pct(v)} のこす`, keepE: v => `創世などのとき、黄金の強化の Lv を ${pct(v)} のこす`, keepG: v => `新宇宙などのとき、星の強化の Lv を ${pct(v)} のこす`,
        keepU: v => `次元越えなどのとき、宇宙の強化の Lv を ${pct(v)} のこす`, keepD: v => `特異点のとき、次元の強化の Lv を ${pct(v)} のこす`
    };
    const FLAT = { autotap: 1, offH: 1, startW: 1, startExp: 1, startEar: 1, startGem: 1, startKak: 1, ach: 1 };
    const isKeep = k => /^keep/.test(k);
    const kindVal = (k, v, lv) => isKeep(k) ? 1 - Math.pow(1 - v, lv) : v * lv; // その Lv の力（表示用）
    // ⚖ 2026-12-11: 関所とむずかしさをなくして転生しやすくした分、段の強化は 値段 ×3・のび +0.1・力 ×0.8（たし算の力と「のこす」は そのまま）
    const LAY_COST = 3, LAY_GR = 0.1, LAY_POW = 0.8;
    const it = a => ({ id: a[0], name: a[1], k: a[2], v: FLAT[a[2]] || isKeep(a[2]) ? a[3] : Math.round(a[3] * LAY_POW * 1e6) / 1e6, base: a[4] * LAY_COST, gr: Math.round((a[5] + LAY_GR) * 100) / 100 });
    const LAYERS = {
        S: { key: 'infS', cur: 'seeds', spent: 'spent', all: 'seedsAll', icon: '🌱', name: '種もみ', title: '🌱 種もみの強化（20こ・どれも何回でも）', items: [
            ['sd_sun', 'お日さまの恵み', 'prod', 0.25, 1, 1.35], ['sd_pray', '豊作の祈り', 'tap', 0.5, 1, 1.35], ['sd_auto', '自動の手', 'autotap', 1, 2, 1.4], ['sd_eye', '黄金の目', 'rate', 0.1, 3, 1.45],
            ['sd_haggle', '値切り上手', 'cheap', 0.05, 4, 1.45], ['sd_early', '早起きの農家', 'offH', 1, 2, 1.45], ['sd_barn', '永遠の米蔵', 'offE', 0.05, 8, 1.5], ['sd_season', '四季の恵み', 'season', 0.1, 10, 1.5],
            ['sd_memory', '実りの記憶', 'startW', 5, 5, 1.5], ['sd_lab', '研究の天才', 'lab', 0.1, 20, 1.5], ['sd_gold', '黄金の招き', 'gold', 0.2, 15, 1.45], ['sd_seed', '種の泉', 'seed', 0.05, 30, 1.5],
            ['sd_start', '豊かな出発', 'startExp', 1, 50, 1.9], ['sd_ach', '実績の誇り', 'ach', 0.002, 60, 1.6], ['sd_harvest', '大豊作の祈り', 'prod', 0.5, 100, 1.55], ['sd_hand', '神の手', 'tap', 1, 100, 1.55],
            ['sd_all', '農園の神', 'all', 0.3, 300, 1.6], ['sd_event', 'お祭り好き', 'event', 0.05, 200, 1.6], ['sd_ear', '稲穂の導き', 'ear', 0.03, 500, 1.7], ['sd_root', '大地の根', 'prod', 1, 1000, 1.65]].map(it) },
        E: { key: 'infE', cur: 'ears', spent: 'earsSpent', all: 'earsAll', icon: '🌾', name: '黄金の稲穂', title: '🌟 黄金の強化（20こ・どれも何回でも）', items: [
            ['ea_seed', '豊かな土', 'seed', 0.25, 1, 1.4], ['ea_keep', '受けつぐ知恵', 'keepS', 0.1, 2, 1.5], ['ea_cheap', '村の人気者', 'cheap', 0.1, 3, 1.5], ['ea_lab', '大研究所', 'lab', 0.25, 4, 1.5],
            ['ea_gold', '黄金の田', 'gold', 0.5, 5, 1.5], ['ea_start', '開拓者', 'startExp', 2, 8, 2], ['ea_prod', '黄金の大地', 'prod', 1, 2, 1.4], ['ea_tap', '黄金の腕', 'tap', 2, 2, 1.4],
            ['ea_ear', '黄金の輝き', 'ear', 0.1, 5, 1.5], ['ea_rate', '黄金のまなざし', 'rate', 0.2, 6, 1.55], ['ea_auto', '黄金の手', 'autotap', 3, 4, 1.5], ['ea_off', '黄金の夜', 'offH', 2, 6, 1.55],
            ['ea_offE', '黄金の寝床', 'offE', 0.1, 10, 1.6], ['ea_season', '黄金の四季', 'season', 0.2, 10, 1.6], ['ea_ach', '黄金の誇り', 'ach', 0.003, 15, 1.6], ['ea_event', '黄金の祭り', 'event', 0.1, 12, 1.6],
            ['ea_w', '黄金の村', 'startW', 10, 8, 1.6], ['ea_all', '黄金の神', 'all', 0.5, 20, 1.6], ['ea_gem', '黄金の星', 'gem', 0.05, 40, 1.8], ['ea_king', '黄金の王', 'prod', 3, 100, 1.8]].map(it) },
        G: { key: 'infG', cur: 'gems', spent: 'gemsSpent', all: 'gemsAll', icon: '💎', name: '星の宝石', title: '🌠 星の強化（20こ・どれも何回でも）', items: [
            ['st_ear', '天の恵み', 'ear', 0.3, 1, 1.45], ['st_seed', '星の土', 'seed', 0.5, 1, 1.45], ['st_keep', '星の記憶', 'keepE', 0.1, 2, 1.55], ['st_lab', '星の研究所', 'lab', 0.5, 2, 1.5],
            ['st_gold', '流れ星のキメラ', 'gold', 1, 3, 1.5], ['st_rate', '流れ星', 'rate', 0.3, 3, 1.55], ['st_start', '星の開拓', 'startExp', 3, 4, 2], ['st_prod', '創世の力', 'prod', 3, 2, 1.45],
            ['st_tap', '星の指', 'tap', 5, 2, 1.45], ['st_all', '星の祝福', 'all', 1, 4, 1.5], ['st_gem', '星のかけら', 'gem', 0.1, 5, 1.6], ['st_off', '星空の番', 'offH', 3, 4, 1.6],
            ['st_offE', '星の寝床', 'offE', 0.15, 6, 1.65], ['st_auto', '星の手', 'autotap', 5, 3, 1.55], ['st_season', '星の四季', 'season', 0.3, 6, 1.65], ['st_event', '星祭り', 'event', 0.15, 6, 1.65],
            ['st_ach', '星の誇り', 'ach', 0.005, 8, 1.7], ['st_cheap', '星の商人', 'cheap', 0.2, 5, 1.6], ['st_kak', '星の結晶', 'kak', 0.05, 20, 1.9], ['st_ears', '星の稲穂', 'startEar', 5, 10, 1.8]].map(it) },
        U: { key: 'infU', cur: 'kakera', spent: 'kakeraSpent', all: 'kakeraAll', icon: '🔮', name: '宇宙のかけら', title: '🪐 宇宙の強化（20こ・どれも何回でも）', items: [
            ['co_prod', '宇宙の豊作', 'prod', 10, 1, 1.5], ['co_tap', '宇宙の指', 'tap', 10, 1, 1.5], ['co_gem', '宇宙の宝石箱', 'gem', 0.3, 2, 1.55], ['co_lab', '宇宙の研究所', 'lab', 1, 2, 1.55],
            ['co_gold', '宇宙のキメラ', 'gold', 3, 2, 1.55], ['co_ears', '宇宙の開拓', 'startEar', 20, 3, 1.8], ['co_keep', '宇宙の記憶', 'keepG', 0.1, 4, 1.6], ['co_all', '宇宙の力', 'all', 3, 2, 1.55],
            ['co_kak', '宇宙の結晶', 'kak', 0.1, 3, 1.7], ['co_rate', '宇宙の流れ星', 'rate', 0.5, 3, 1.6], ['co_seed', '宇宙の土', 'seed', 1, 2, 1.55], ['co_ear', '宇宙の稲穂', 'ear', 0.5, 2, 1.55],
            ['co_off', '宇宙の夜', 'offH', 4, 3, 1.7], ['co_offE', '宇宙の寝床', 'offE', 0.2, 4, 1.7], ['co_auto', '宇宙の手', 'autotap', 10, 3, 1.6], ['co_season', '宇宙の四季', 'season', 0.5, 4, 1.7],
            ['co_event', '宇宙の祭り', 'event', 0.2, 4, 1.7], ['co_ach', '宇宙の誇り', 'ach', 0.01, 6, 1.75], ['co_cheap', '宇宙の商人', 'cheap', 0.3, 3, 1.65], ['co_crys', '宇宙の門', 'crys', 0.05, 30, 2]].map(it) },
        D: { key: 'infD', cur: 'crys', spent: 'crysSpent', all: 'crysAll', icon: '💠', name: '次元の結晶', title: '🌀 次元の強化（20こ・どれも何回でも）', items: [
            ['di_all', '次元の力', 'all', 10, 1, 1.6], ['di_prod', '次元の豊作', 'prod', 30, 1, 1.6], ['di_tap', '次元の指', 'tap', 30, 1, 1.6], ['di_kak', '次元のかけら', 'kak', 0.3, 1, 1.7],
            ['di_gem', '次元の宝石', 'gem', 0.5, 1, 1.7], ['di_ear', '次元の稲穂', 'ear', 1, 1, 1.7], ['di_seed', '次元の土', 'seed', 2, 1, 1.7], ['di_lab', '次元の研究所', 'lab', 2, 2, 1.7],
            ['di_gold', '次元のキメラ', 'gold', 10, 2, 1.7], ['di_rate', '次元の流れ星', 'rate', 1, 2, 1.75], ['di_keep', '次元の記憶', 'keepU', 0.1, 3, 1.8], ['di_gems', '次元の開拓', 'startGem', 5, 3, 1.9],
            ['di_crys', '次元の結晶', 'crys', 0.1, 4, 1.9], ['di_off', '次元の夜', 'offH', 6, 2, 1.8], ['di_offE', '次元の寝床', 'offE', 0.3, 3, 1.8], ['di_auto', '次元の手', 'autotap', 20, 2, 1.75],
            ['di_season', '次元の四季', 'season', 1, 3, 1.8], ['di_event', '次元の祭り', 'event', 0.3, 3, 1.8], ['di_ach', '次元の誇り', 'ach', 0.02, 4, 1.85], ['di_light', '次元の光', 'light', 0.05, 20, 2.2]].map(it) },
        L: { key: 'infL', cur: 'light', spent: 'lightSpent', all: 'lightAll', icon: '🔆', name: '始まりの光', title: '🕳 光の強化（20こ・どれも何回でも）', items: [
            ['li_all', '始まりの力', 'all', 50, 1, 1.8], ['li_prod', '始まりの豊作', 'prod', 100, 1, 1.8], ['li_tap', '始まりの指', 'tap', 100, 1, 1.8], ['li_crys', '始まりの結晶', 'crys', 0.3, 1, 1.9],
            ['li_kak', '始まりのかけら', 'kak', 0.5, 1, 1.9], ['li_gem', '始まりの宝石', 'gem', 1, 1, 1.9], ['li_ear', '始まりの稲穂', 'ear', 2, 1, 1.9], ['li_seed', '始まりの土', 'seed', 5, 1, 1.9],
            ['li_lab', '始まりの研究所', 'lab', 5, 2, 1.9], ['li_gold', '始まりのキメラ', 'gold', 30, 2, 1.9], ['li_rate', '始まりの流れ星', 'rate', 2, 2, 1.95], ['li_keep', '始まりの記憶', 'keepD', 0.1, 3, 2],
            ['li_kaks', '始まりの開拓', 'startKak', 5, 3, 2.1], ['li_light', '始まりの光', 'light', 0.1, 5, 2.2], ['li_off', '始まりの夜', 'offH', 12, 2, 2], ['li_offE', '始まりの寝床', 'offE', 0.5, 3, 2],
            ['li_auto', '始まりの手', 'autotap', 50, 2, 1.95], ['li_season', '始まりの四季', 'season', 2, 3, 2], ['li_event', '始まりの祭り', 'event', 0.5, 3, 2], ['li_ach', '始まりの誇り', 'ach', 0.05, 4, 2.05]].map(it) }
    };
    const ORDER = ['S', 'E', 'G', 'U', 'D', 'L']; // 下の段から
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
    // 🏅 むずかしい実績（2026-11-28 に100個・2026-12-04 に全部で200個）。[id, 名前, 説明, (s, IF) => 取れたか, ★の数]
    const treeCount = () => { try { return Object.keys(JSON.parse(localStorage.getItem('inamu_idle_tree') || '{}')).length; } catch (e) { return 0; } };
    const resTotal = s => Object.values(s.res || {}).reduce((a, b) => a + b, 0);
    const layLv = (s, T) => Object.values(s[LAYERS[T].key] || {}).reduce((a, b) => a + b, 0);
    const layMax = (s, T) => Math.max(0, ...Object.values(s[LAYERS[T].key] || {}));
    const layAll = (s, T) => LAYERS[T].items.every(x => ((s[LAYERS[T].key] || {})[x.id] || 0) >= 1);
    const rupTotal = s => Object.values(s.rup || {}).reduce((a, b) => a + b, 0);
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
        [[20, '研究の虫'], [50, '博士'], [100, '大博士'], [300, '研究の神'], [2000, '全部わかった']].forEach(([v, n], i) => A('x_res' + i, n, `研究のLvを合わせて${v.toLocaleString()}`, s => resTotal(s) >= v, i < 3 ? 3 : 4));
        [[2, '二度目の天地'], [5, '天地の旅人'], [10, '天地の達人'], [25, '天地の王'], [50, '天地の神'], [100, '百の天地']].forEach(([v, n], i) => A('x_ten' + i, n, `天地返しを${v}回`, s => (s.tenchis || 0) >= v, i < 2 ? 3 : 4));
        [[10, '稲穂の束'], [50, '稲穂の山'], [100, '稲穂の海'], [500, '黄金の大地'], [1000, '黄金の星']].forEach(([v, n], i) => A('x_ear' + i, n, `黄金の稲穂を合わせて${v}もらう`, s => (s.earsAll || 0) >= v, i < 2 ? 3 : 4));
        [[1, '世界のはじまり'], [3, '三つの世界'], [10, '十の世界'], [25, '世界をつくる者']].forEach(([v, n], i) => A('x_sou' + i, n, `創世を${v}回`, s => (s.souseis || 0) >= v, 4));
        [[10, '星の宝石箱'], [100, '星の宝物庫']].forEach(([v, n], i) => A('x_gem' + i, n, `星の宝石を合わせて${v}もらう`, s => (s.gemsAll || 0) >= v, 4));
        [[10, '十時間の農家'], [50, '五十時間の農家'], [100, '百時間の農家'], [300, '一生の農家']].forEach(([v, n], i) => A('x_play' + i, n, `農園で${v}時間遊ぶ`, s => (s.played || 0) >= v * 3600, i < 2 ? 3 : 4));
        [[1e9, '1秒に10億'], [1e12, '1秒に1兆'], [1e15, '1秒に1000兆'], [1e18, '1秒に100京'], [1e21, '1秒に10垓']].forEach(([v, n], i) => A('x_rps' + i, n, `1秒に ${fmt(v)} とれる`, (s, F) => !!F && F.rps() >= v, i < 2 ? 3 : 4));
        [[1e6, '黄金の指'], [1e9, '神の指'], [1e12, '宇宙の指']].forEach(([v, n], i) => A('x_cp' + i, n, `タップ1回で ${fmt(v)}`, (s, F) => !!F && F.clickPower() >= v, i < 1 ? 3 : 4));
        [[3, 'スキルの芽'], [6, 'スキルの若木'], [9, 'スキルの大樹'], [12, 'スキルの森'], [15, 'スキルの大森林'], [18, 'スキルの名人']].forEach(([v, n], i) => A('x_tree' + i, n, `スキルを${v}こ覚える`, () => treeCount() >= v, i < 2 ? 3 : 4));
        A('x_perks', '種もみの木の主', '種もみの強化20こを全部 Lv1 以上', s => layAll(s, 'S'), 3);
        A('x_chal15', '全部のりこえた', '転生のチャレンジを15こ全部クリア', s => CHALLENGES.filter(c => !c.tier).every(c => (s.chals || {})[c.id]), 4);
        A('x_chalT', '天地をこえた', '天地返しのチャレンジを全部クリア', s => CHALLENGES.filter(c => c.tier === 't').every(c => (s.chals || {})[c.id]), 4);
        A('x_chalS', '世界をこえた', '創世のチャレンジを全部クリア', s => CHALLENGES.filter(c => c.tier === 's').every(c => (s.chals || {})[c.id]), 4);
        A('x_eperks', '黄金の木の主', '黄金の強化20こを全部 Lv1 以上', s => layAll(s, 'E'), 4);
        A('x_sperks', '星の木の主', '星の強化20こを全部 Lv1 以上', s => layAll(s, 'G'), 4);
        // 🏅 2026-11-29 に20こ追加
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
        A('x_perkLv', '種もみの森', '種もみの強化のLvを合わせて100', s => layLv(s, 'S') >= 100, 3);
        A('x_perkLv2', '種もみの大森林', '種もみの強化のLvを合わせて300', s => layLv(s, 'S') >= 300, 4);
        A('x_bigLv', '大樹の主', '種もみの強化のどれかを Lv30', s => layMax(s, 'S') >= 30, 4);
        A('x_play4', '五百時間の農家', '農園で500時間遊ぶ', s => (s.played || 0) >= 500 * 3600, 4);
        A('x_tap4', '三百万回の指', '3,000,000回タップ', s => s.clicks >= 3e6, 4);
        A('x_gold5', 'キメラの宇宙', 'シークレットキメラを5000回', s => (s.golden || 0) >= 5000, 4);
        A('x_rice10', '米の向こう側', `お米を ${fmt(1e52)} とる`, s => s.allTime >= 1e52, 4);
        A('x_chalAll', 'すべての試練', 'チャレンジを35こ全部クリア', s => CHALLENGES.every(c => (s.chals || {})[c.id]), 4);
        A('x_reb7', '二千の命', '2000回転生する', s => s.rebirths >= 2000, 4);
        // 🪐 新宇宙（2026-11-29）
        [[1, '新しい宇宙'], [3, '三つの宇宙'], [10, '十の宇宙']].forEach(([v, n], i) => A('x_cos' + i, n, `新宇宙を${v}回`, s => (s.cosmos || 0) >= v, 4));
        A('x_uperks', '宇宙の木の主', '宇宙の強化20こを全部 Lv1 以上', s => layAll(s, 'U'), 4);
        // 🏅 2026-12-04 に48こ追加（全部で200こ）
        [[1, '次元の扉'], [3, '三つの次元'], [10, '十の次元'], [25, '次元の旅人']].forEach(([v, n], i) => A('x_dim' + i, n, `次元越えを${v}回`, s => (s.dims || 0) >= v, 4));
        [[1, '特異点'], [3, '三つの特異点'], [10, 'すべての始まり']].forEach(([v, n], i) => A('x_sing' + i, n, `特異点を${v}回`, s => (s.sings || 0) >= v, 4));
        [[10, '結晶の小箱'], [100, '結晶の山'], [1000, '結晶の海']].forEach(([v, n], i) => A('x_crys' + i, n, `次元の結晶を合わせて${v.toLocaleString()}もらう`, s => (s.crysAll || 0) >= v, 4));
        [[10, '光のしずく'], [100, '光の泉']].forEach(([v, n], i) => A('x_light' + i, n, `始まりの光を合わせて${v}もらう`, s => (s.lightAll || 0) >= v, 4));
        [[100, 'かけらの袋'], [1000, 'かけらの山'], [1e4, 'かけらの銀河']].forEach(([v, n], i) => A('x_kak' + i, n, `宇宙のかけらを合わせて${v.toLocaleString()}もらう`, s => (s.kakeraAll || 0) >= v, 4));
        [[25, '二十五の宇宙'], [50, '五十の宇宙']].forEach(([v, n], i) => A('x_cos' + (i + 3), n, `新宇宙を${v}回`, s => (s.cosmos || 0) >= v, 4));
        [['E', 100, '黄金の森', '黄金', 3], ['G', 100, '星の森', '星', 4], ['U', 100, '宇宙の森', '宇宙', 4], ['D', 50, '次元の森', '次元', 4], ['L', 30, '光の森', '光', 4]].forEach(([T, v, n, jp, t]) => A('x_lv' + T, n, `${jp}の強化のLvを合わせて${v}`, s => layLv(s, T) >= v, t));
        A('x_dall', '次元の木の主', '次元の強化20こを全部 Lv1 以上', s => layAll(s, 'D'), 4);
        A('x_lall', '光の木の主', '光の強化20こを全部 Lv1 以上', s => layAll(s, 'L'), 4);
        A('x_res5', 'きわめた研究', 'どれかの研究を Lv100', s => Object.values(s.res || {}).some(v => v >= RES_MAX), 4);
        A('x_res6', 'はば広い研究', '20この研究を全部 Lv10 以上', s => RESEARCH.every(r => ((s.res || {})[r.id] || 0) >= 10), 3);
        A('x_res7', '研究の大全', '20この研究を全部 Lv50 以上', s => RESEARCH.every(r => ((s.res || {})[r.id] || 0) >= 50), 4);
        A('x_rup0', '無限の農家', '⬆ 強化の「何回でも買える強化」のLvを合わせて50（1回の転生の中で）', s => rupTotal(s) >= 50, 3);
        A('x_rup1', '無限の大農家', '⬆ 強化の「何回でも買える強化」のLvを合わせて200（1回の転生の中で）', s => rupTotal(s) >= 200, 4);
        A('x_click', '指の神様', 'タップの力アップ Lv50', s => (s.clickUps || 0) >= 50, 3);
        A('x_road1', '道をきわめた', 'スキルの道を1つ最後まで', () => roadsDone() >= 1, 3);
        A('x_road3', '三つの道', 'スキルの道を3つ最後まで', () => roadsDone() >= 3, 4);
        A('x_respec', 'やり直しの勇気', 'スキルを振り直す', s => (s.respecs || 0) >= 1, 2);
        A('x_sand', '時をあやつる', '⏳ 時の砂を使う', s => (s.sandUsed || 0) >= 1, 3);
        [[1e60, '米の地平線'], [1e70, '米のかなた']].forEach(([v, n], i) => A('x_rice' + (11 + i), n, `お米を ${fmt(v)} とる`, s => s.allTime >= v, 4));
        [[1e32, '1秒に1溝'], [1e40, '1秒に1正']].forEach(([v, n], i) => A('x_rps' + (7 + i), n, `1秒に ${fmt(v)} とれる`, (s, F) => !!F && F.rps() >= v, 4));
        [[1e20, '銀河の指'], [1e30, '宇宙の神の指']].forEach(([v, n], i) => A('x_cp' + (4 + i), n, `タップ1回で ${fmt(v)}`, (s, F) => !!F && F.clickPower() >= v, 4));
        A('x_gold6', 'キメラの永遠', 'シークレットキメラを10000回', s => (s.golden || 0) >= 1e4, 4);
        [[100, 'お祭り男'], [1000, 'お祭りの神']].forEach(([v, n], i) => A('x_event' + i, n, `イベントが${v.toLocaleString()}回起きる`, s => (s.evCount || 0) >= v, i ? 4 : 3));
        A('x_own6', '一万人の農園', '働き手を10000人', s => totalOwned(s) >= 1e4, 4);
        A('x_reb8', '五千の命', '5000回転生する', s => s.rebirths >= 5000, 4);
        A('x_ten7', '天地の永遠', '天地返しを500回', s => (s.tenchis || 0) >= 500, 4);
        A('x_sou5', '百の世界', '創世を100回', s => (s.souseis || 0) >= 100, 4);
        A('x_play5', '千時間の農家', '農園で1000時間遊ぶ', s => (s.played || 0) >= 1000 * 3600, 4);
        // 🗼 2026-12-05 に10こ追加（全部で210こ）: 米の塔・e300 より先
        [[1, '米の塔'], [5, '五段の塔'], [10, '十段の塔'], [25, '雲の上の塔'], [50, '星にとどく塔'], [100, '天をつく塔']].forEach(([v, n], i) => A('x_tw' + i, n, `🗼 米の塔を${v}段（お米を一度に 🌾${fmt(fromL(300 + (v - 1) * 10))} 持つ）`, s => (s.bestL || 0) >= 300 + (v - 1) * 10 - 1e-9, 4));
        A('x_own7', '二万人の農園', '働き手を20000人', s => totalOwned(s) >= 2e4, 4);
        A('x_rup2', '無限の大地主', '⬆ 強化の「何回でも買える強化」のLvを合わせて1000（1回の転生の中で）', s => rupTotal(s) >= 1000, 4);
        A('x_rup3', '無限の王', '⬆ 強化の「何回でも買える強化」のLvを合わせて3000（1回の転生の中で）', s => rupTotal(s) >= 3000, 4);
        A('x_click2', '指の宇宙', 'タップの力アップ Lv500', s => (s.clickUps || 0) >= 500, 4);
    })();
    // 🧪 研究（2026-12-04: 20こ・どれも Lv100 まで）。時間は base × 0.7 × 1.07^Lv ÷ 研究の速さ（🍀「研究の神」で のびない）
    const RES_MAX = 100;
    const RESEARCH = [
        { id: 'prod', icon: '🌾', name: '品種改良', desc: '生産 +10%', base: 60 },
        { id: 'tap', icon: '👆', name: '鎌をとぐ', desc: 'タップ +25%', base: 45 },
        { id: 'cost', icon: '🏷', name: 'やとい方の工夫', desc: '働き手の値段 ×0.99', base: 90 },
        { id: 'seed', icon: '🌱', name: '種もみの研究', desc: 'もらえる種もみ +5%', base: 120 },
        { id: 'offline', icon: '🌙', name: '夜の見回り', desc: '閉じている間に増える時間 +30分', base: 100 },
        { id: 'golden', icon: '✨', name: 'キメラの研究', desc: 'シークレットキメラのボーナス +10%', base: 80 },
        { id: 'auto', icon: '💧', name: '水車の研究', desc: '自動で1秒に0.5回タップ', base: 70 },
        { id: 'start', icon: '🏁', name: '早い出発', desc: '転生などのあと、田植えの稲 +2人', base: 90 },
        { id: 'rate', icon: '🦄', name: 'キメラ呼びの研究', desc: 'シークレットキメラが来やすく +3%', base: 150 },
        { id: 'event', icon: '🎉', name: 'お祭りの研究', desc: 'イベントの時間 +3%', base: 150 },
        { id: 'season', icon: '🍂', name: '季節の研究', desc: '季節のボーナス +3%', base: 150 },
        { id: 'offE', icon: '🛏', name: '寝床の研究', desc: '閉じている間に増える速さ +1%', base: 200 },
        { id: 'labspd', icon: '🔬', name: '研究の研究', desc: '研究の速さ +2%', base: 250 },
        { id: 'boost', icon: '⏱', name: 'ボーナスの研究', desc: 'キメラのボーナス・おかえりボーナスの時間 +2%', base: 300 },
        { id: 'ear', icon: '🌾', name: '稲穂の研究', desc: 'もらえる黄金の稲穂 +3%', base: 300 },
        { id: 'ach', icon: '🏅', name: '実績の研究', desc: '実績1つの力 +0.02%', base: 400 },
        { id: 'gem', icon: '💎', name: '星の研究', desc: 'もらえる星の宝石 +2%', base: 600 },
        { id: 'kak', icon: '🔮', name: '宇宙の研究', desc: 'もらえる宇宙のかけら +2%', base: 1200 },
        { id: 'crys', icon: '💠', name: '次元の研究', desc: 'もらえる次元の結晶 +1%', base: 2400 },
        { id: 'light', icon: '🔆', name: '光の研究', desc: 'もらえる始まりの光 +1%', base: 4800 }
    ];
    RESEARCH.forEach(r => { r.max = RES_MAX; });
    // 🏆 チャレンジ（goal: この回でとったお米）
    const CHALLENGES = [
        { id: 'c1', name: '田植えだけ', rule: '雇えるのは「田植えの稲」だけ', goal: 1e6, reward: 'タップの力 ×3' },
        { id: 'c2', name: '強化なし', rule: '「⬆ 強化」が買えない', goal: 1e8, reward: '生産 ×1.5' },
        { id: 'c3', name: '冷夏', rule: '生産が 1/10', goal: 1e8, reward: 'もらえる種もみ +25%' },
        { id: 'c4', name: '少数精鋭', rule: '働き手はどれも10人まで', goal: 1e7, reward: '働き手の値段 -5%' },
        { id: 'c5', name: '大急ぎ', rule: '15分以内に（時間切れで失敗）', goal: 1e9, reward: '研究の速さ ×1.5', limit: 900 },
        // （2026-11-28 追加）どのチャレンジ中も、シークレットキメラは来ない（🍀「挑戦のキメラ」があれば来る）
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
        // 🌌 天地返しのチャレンジ（めあて: 種もみ。種もみ・種もみの強化・転生の回数も最初から。転生はできる）ru: しばり、rw: ごほうび
        { id: 't1', tier: 't', name: '種もみの強化なし', rule: '種もみの強化の力がない', goal: 30, ru: { perksOff: 1 }, rw: { seed: 1.25 }, reward: 'もらえる種もみ ×1.25' },
        { id: 't2', tier: 't', name: 'けちな神様', rule: 'もらえる種もみが半分', goal: 30, ru: { seedGainMul: 0.5 }, rw: { seed: 1.3 }, reward: 'もらえる種もみ ×1.3' },
        { id: 't3', tier: 't', name: '急ぎの天地', rule: '30分以内に', goal: 20, limit: 1800, ru: {}, rw: { lab: 1.5 }, reward: '研究の速さ ×1.5' },
        { id: 't4', tier: 't', name: '強化なしの大地', rule: '強化が買えない', goal: 20, ru: { upsOff: 1 }, rw: { prod: 2 }, reward: '生産 ×2' },
        { id: 't5', tier: 't', name: '田植えの国', rule: '雇えるのは「田植えの稲」だけ', goal: 10, ru: { hireMax: 1 }, rw: { tap: 3 }, reward: 'タップ ×3' },
        { id: 't6', tier: 't', name: '冷たい大地', rule: '生産が 1/10', goal: 20, ru: { prodMul: 0.1 }, rw: { prod: 2 }, reward: '生産 ×2' },
        { id: 't7', tier: 't', name: '季節も種もなし', rule: '季節のボーナスと、種もみの力（生産+5%）がない', goal: 25, ru: { seasonOff: 1, seedOff: 1 }, rw: { seed: 1.3 }, reward: 'もらえる種もみ ×1.3' },
        { id: 't8', tier: 't', name: '手作りの農園', rule: '自動化が動かない', goal: 30, ru: { noAuto: 1 }, rw: { prod: 1.5, tap: 1.5 }, reward: '生産・タップ ×1.5' },
        { id: 't9', tier: 't', name: '研究所の休み', rule: '研究の力がない', goal: 30, ru: { labOff: 1 }, rw: { lab: 2 }, reward: '研究の速さ ×2' },
        { id: 't10', tier: 't', name: '天地の試練', rule: '種もみの強化なし・⬆ 強化なし・生産が 1/10', goal: 10, ru: { perksOff: 1, upsOff: 1, prodMul: 0.1 }, rw: { ear: 1.5 }, reward: '生産 ×1.5' },
        // 🌠 創世のチャレンジ（めあて: 黄金の稲穂。稲穂・黄金の強化・天地返しの回数も最初から。転生・天地返しはできる）
        { id: 's1', tier: 's', name: '黄金の強化なし', rule: '黄金の強化の力がない', goal: 5, ru: { eperksOff: 1 }, rw: { ear: 1.5 }, reward: '生産 ×1.5' },
        { id: 's2', tier: 's', name: '種もみの力なし', rule: '種もみの力（生産+5%）と種もみの強化の力がない', goal: 5, ru: { seedOff: 1, perksOff: 1 }, rw: { prod: 3 }, reward: '生産 ×3' },
        { id: 's3', tier: 's', name: '急ぎの創世', rule: '60分以内に', goal: 3, limit: 3600, ru: {}, rw: { lab: 2 }, reward: '研究の速さ ×2' },
        { id: 's4', tier: 's', name: '強化なしの世界', rule: '強化が買えない', goal: 5, ru: { upsOff: 1 }, rw: { tap: 3 }, reward: 'タップ ×3' },
        { id: 's5', tier: 's', name: '小さな世界', rule: '雇えるのは安い3種類だけ', goal: 3, ru: { hireMax: 3 }, rw: { prod: 3 }, reward: '生産 ×3' },
        { id: 's6', tier: 's', name: '大ききんの世界', rule: '生産が 1/100', goal: 3, ru: { prodMul: 0.01 }, rw: { seed: 1.5 }, reward: 'もらえる種もみ ×1.5' },
        { id: 's7', tier: 's', name: '手作りの世界', rule: '自動化が動かない', goal: 5, ru: { noAuto: 1 }, rw: { prod: 2 }, reward: '生産 ×2' },
        { id: 's8', tier: 's', name: '研究所なし', rule: '研究の力がない', goal: 5, ru: { labOff: 1 }, rw: { lab: 2 }, reward: '研究の速さ ×2' },
        { id: 's9', tier: 's', name: '稲穂の力なし', rule: '黄金の稲穂の力がない', goal: 5, ru: { earOff: 1 }, rw: { ear: 2 }, reward: '生産 ×2' },
        { id: 's10', tier: 's', name: '創世の試練', rule: '生産が 1/10・⬆ 強化なし・黄金の強化の力がない', goal: 3, ru: { prodMul: 0.1, upsOff: 1, eperksOff: 1 }, rw: { prod: 5, tap: 5 }, reward: '生産・タップ ×5' }
    ];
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
    const RUN_KEYS = ['rice', 'total', 'owned', 'ups', 'clickUps', 'rup'];
    const REB_BASE = 1e10, TEN_BASE = 100, SOU_BASE = 50; // 転生・天地返し・創世に必要な量（1回目）
    // 📈 むずかしさ（段の数²）は 2026-12-11 になくした。何回しても必要な量は同じ
    const TEN_NEED = 1000; // 🌌 天地返しは、種もみを合わせて1000から（2026-12-02: 前は100からで、転生からすぐだったので遠くした。1000で稲穂5つ）
    // 🪐 新宇宙: 宇宙のかけら = √(この回の星の宝石 ÷ COS_BASE)
    // 🌀 次元越え・🕳 特異点（2026-12-04）は とてもむずかしい: 3乗根・必要な量がとても多い。次元越えは新宇宙10回・特異点は次元越え5回から
    const COS_BASE = 20, DIM_BASE = 1e4, SING_BASE = 100, DIM_NEED = 10, SING_NEED = 5;
    // 段の一覧（転生 → 特異点）。もらえる数 = (この回の前の段の通貨 ÷ B)^p × 力
    const PRES = [
        { T: 'S', cnt: 'rebirths', last: 'lastReb', tab: 'seeds', btn: 'if-btn-rebirth', auto: 'reb', icon: '🌱', name: '転生', fl: 0.8, msg: '🌱 生まれ変わった！', ev: 'rebirth' },
        { T: 'E', cnt: 'tenchis', last: 'lastTen', tab: 'tenchi', btn: 'if-btn-tenchi', auto: 'ten', icon: '🌌', name: '天地返し', B: TEN_BASE, p: 0.7, need: TEN_NEED, fl: 1.5, msg: '🌌 天と地がひっくり返った！ 黄金の稲穂を手に入れた', ev: 'tenchi' },
        { T: 'G', cnt: 'souseis', last: 'lastSou', tab: 'sousei', btn: 'if-btn-sousei', auto: 'sou', icon: '🌠', name: '創世', B: SOU_BASE, p: 0.6, fl: 2.2, msg: '🌠 新しい世界が生まれた！ 星の宝石を手に入れた', ev: 'sousei' },
        { T: 'U', cnt: 'cosmos', last: 'lastCos', tab: 'cosmos', btn: 'if-btn-cosmos', auto: 'cos', icon: '🪐', name: '新宇宙', B: COS_BASE, p: 0.5, fl: 3, msg: '🪐 宇宙が生まれかわった！ 宇宙のかけらを手に入れた', ev: 'cosmos' },
        { T: 'D', cnt: 'dims', last: 'lastDim', tab: 'dim', btn: 'if-btn-dim', auto: 'dim', icon: '🌀', name: '次元越え', B: DIM_BASE, p: 1 / 3, fl: 3.5, msg: '🌀 次元をこえた！ 次元の結晶を手に入れた', ev: 'dim' },
        { T: 'L', cnt: 'sings', last: 'lastSing', tab: 'sing', btn: 'if-btn-sing', auto: 'sing', icon: '🕳', name: '特異点', B: SING_BASE, p: 1 / 3, fl: 4, msg: '🕳 特異点にたどりついた！ 始まりの光を手に入れた', ev: 'sing' }
    ];
    // 🚧 関所は 2026-12-11 になくした（かわりに 🎁 段ごとのしくみ）
    const pw = (x, p) => p === 1 / 3 ? Math.cbrt(x) : p === 0.5 ? Math.sqrt(x) : Math.pow(x, p);
    // 🎁 段ごとのしくみ（2026-12-11）: その段を1回すると使える。ずっと続く
    //   🌱 苗床: 働き手を1つえらぶと、転生などのあと10分で力が ×3 まで育つ
    //   🌌 天気: 4つから1つ。よい所と悪い所がある。かえると1分待つ
    //   🌠 星座: 創世1回と、開いている10分ごとに星が1つ。星で順に結ぶ。結んだ星座はずっと続く
    //   🪐 探査: 星へ行って、宇宙のかけらを持って帰る（前の新宇宙でもらった数 × 割合）
    //   🌀 共鳴: 力の種類を1つえらんで ×2。次元越えのたびに、えらび直せる
    //   🕳 はじまりの木: 10分に1回 水をやると年輪が1つ。年輪1つで もらえる種もみ〜始まりの光 +5%（200まで）
    const NAE_MAX = 3, NAE_SEC = 600;
    const SKY = [
        { id: 'rain', icon: '🌧', name: '雨', desc: '生産×2・タップ×0.5', prod: 2, tap: 0.5 },
        { id: 'sun', icon: '☀', name: '晴れ', desc: 'タップ×4・生産×0.7', prod: 0.7, tap: 4 },
        { id: 'wind', icon: '🍃', name: '風', desc: 'キメラが来やすく×2・生産×0.8', prod: 0.8, rate: 2 },
        { id: 'mist', icon: '🌫', name: '霧', desc: '研究の速さ×2・生産×0.8', prod: 0.8, lab: 2 }
    ], SKY_CD = 60;
    const STARS = [
        { id: 'c_cow', icon: '🐄', name: '牛飼い座', need: 3, desc: '生産×2', prod: 2 },
        { id: 'c_ear', icon: '🌾', name: '稲穂座', need: 6, desc: 'タップ×2', tap: 2 },
        { id: 'c_chim', icon: '🦄', name: 'キメラ座', need: 10, desc: 'キメラのボーナス×2', gold: 2 },
        { id: 'c_sage', icon: '🧪', name: '学者座', need: 15, desc: '研究の速さ×1.5', lab: 1.5 },
        { id: 'c_owl', icon: '🌙', name: '夜番座', need: 25, desc: '閉じている間に増える速さ×1.5', offE: 1.5 },
        { id: 'c_gem', icon: '💎', name: '宝石座', need: 40, desc: 'もらえる星の宝石×1.5', gem: 1.5 }
    ], STAR_SEC = 600;
    const PLANETS = [{ icon: '🌕', name: '月', min: 5, k: 0.1 }, { icon: '🔴', name: '火星', min: 15, k: 0.25 }, { icon: '🟠', name: '木星', min: 30, k: 0.5 }, { icon: '🪐', name: '土星', min: 60, k: 1 }, { icon: '🔵', name: '海王星', min: 120, k: 2 }];
    const RESO = [['prod', '生産'], ['tap', 'タップ'], ['gold', 'キメラのボーナス'], ['lab', '研究の速さ'], ['seed', 'もらえる種もみ'], ['ear', 'もらえる黄金の稲穂'], ['gem', 'もらえる星の宝石']];
    const RING_SEC = 600, RING_K = 0.05, RING_MAX = 200;
    const UQ = [['🌱', '苗床'], ['🌦', '天気'], ['✨', '星座'], ['🛰', '探査'], ['🪞', '共鳴'], ['🌳', 'はじまりの木']];
    // ⬆ 何回でも買える強化（お米で買う・転生で最初にもどる）（2026-12-04）。値段は base × gr^Lv
    //   2026-12-11: のびを +1（4 → 5 など）・農地は +25% → +20%
    const RUPS = [
        { id: 'r_prod', icon: '🌾', name: '農地を広げる', desc: '生産 +20%', base: 1e3, gr: 5 },
        { id: 'r_auto', icon: '💧', name: '水車', desc: '自動で1秒に1回タップ', base: 5e3, gr: 5 },
        { id: 'r_cheap', icon: '🏪', name: '村の市場', desc: '働き手の値段 ×0.97', base: 1e4, gr: 6 },
        { id: 'r_gold', icon: '🍙', name: 'キメラのえさ箱', desc: 'シークレットキメラのボーナス +10%', base: 1e5, gr: 6 },
        { id: 'r_rate', icon: '🗼', name: 'キメラの見張り台', desc: 'シークレットキメラが来やすく +5%', base: 1e6, gr: 7 },
        { id: 'r_seed', icon: '🌰', name: '種もみ選び', desc: 'もらえる種もみ +3%', base: 1e9, gr: 10 }
    ];
    // 🍀 スキル（2026-12-04 作り直し）: 「農園の心得」から6つの道に分かれる。どれも、ほかではもらえない特別な力
    //   🍀 実りの葉は実績でもらう。実績を全部とっても、最後まで行けるのは3つの道だけ（値段と、「道の最後は3つまで」のきまり）
    //   覚えたものは「振り直し」で全部わすれて、🍀をもどせる（ただ・何回でも）
    const TREE_KEY = 'inamu_idle_tree';
    // 🍀 実りの葉（2026-11-28）: 農園の実績を取るともらえる（★の数で 5・15・40・100）
    //   got: 葉をもらった実績（前に取った実績の分も、はじめの1回でまとめてもらえる）
    const LEAF_KEY = 'inamu_idle_leaf';
    const LEAF_TIER = [0, 5, 15, 40, 100];
    const leafW = () => { let w = null; try { w = JSON.parse(localStorage.getItem(LEAF_KEY) || 'null'); } catch (e) {} w = Object.assign({ n: 0, earned: 0, spent: 0 }, w || {}); w.got = w.got || {}; return w; };
    const leafSave = w => { try { localStorage.setItem(LEAF_KEY, JSON.stringify(w)); } catch (e) {} };
    const achTier = (id, tier) => (((window.Meta && Meta.TIERS_OLD && Meta.TIERS_OLD.farm) || {})[id]) || tier || 1;
    const LEAF_ALL = ACH.reduce((a, [id, , , , tier]) => a + LEAF_TIER[achTier(id, tier)], 0); // 実績を全部とったときの葉
    const ROADS = [
        { id: 'K', icon: '🦄', name: 'キメラの道', nodes: [
            ['sp_chim', '🦄', 'キメラの群れ', 'シークレットキメラが、いつも1体多く来る'],
            ['sp_catch', '🪤', 'キメラのわな', 'シークレットキメラが来ると、1秒で自動でつかまえる'],
            ['sp_twin', '✨', 'ふたごのボーナス', 'キメラのボーナスが2つ同時に起きる'],
            ['k_chal', '🏆', '挑戦のキメラ', 'チャレンジ中も、シークレットキメラが来る'],
            ['k_gift', '🎁', 'キメラのおみやげ', 'つかまえるたびに、今の転生でもらえる種もみの2%（1つ以上）がもらえる'],
            ['k_king', '👑', 'キメラの王', 'つかまえるたびに、イベントが起きる（起きていないとき）']] },
        { id: 'R', icon: '🧪', name: '研究の道', nodes: [
            ['sp_lab2', '🧪', 'ふたつの研究', '研究を2つ同時にできる'],
            ['sp_labq', '📋', '研究の予約', '研究が終わると、同じ研究（MAXなら次の研究）を自動で始める'],
            ['sp_lab3', '🧪', 'みっつの研究', '研究を3つ同時にできる'],
            ['r_idea', '💡', 'ひらめき', '研究が終わるとき、4回に1回 もう1Lv上がる'],
            ['df_lab4', '🧪', 'よっつの研究', '研究を4つ同時にできる'],
            ['r_god', '👑', '研究の神', '研究の時間が、Lvが上がってものびない']] },
        { id: 'A', icon: '🤖', name: '自動の道', nodes: [
            ['a_res', '🤖', '自動の研究', '研究所が空いていたら、自動で研究を始める（早く終わるものから）'],
            ['a_chal', '🏆', 'つづけて挑戦', 'チャレンジをクリアすると、まだクリアしていない次のチャレンジを自動で始める'],
            ['a_cos', '🪐', '自動の新宇宙', '🤖 自動化に「自動で新宇宙」が増える'],
            ['a_fast', '⚡', '速い自動化', '自動で雇う・強化を買う数が、1回に20倍'],
            ['a_dim', '🌀', '自動の次元越え', '🤖 自動化に「自動で次元越え」が増える'],
            ['a_sing', '👑', '自動の特異点', '🤖 自動化に「自動で特異点」が増える']] },
        { id: 'T', icon: '⏳', name: '時の道', nodes: [
            ['t_lab', '🌙', '夜の研究', '閉じている間、研究が2倍の速さで進む'],
            ['t_sand', '⏳', '時の砂', '閉じていた時間を「時の砂」としてためる（48時間まで）。好きなときに1時間分を使って、お米と研究を進める'],
            ['sp_time', '💧', '時のしずく', 'キメラをつかまえるたびに、研究が20秒早く終わる'],
            ['t_party', '🎊', 'おかえりの宴', 'おかえりボーナスが 生産×3 → ×10・時間が2倍'],
            ['df_away', '🌅', '夜明けの農園', '閉じている間に増えるもの ×2・時間 +24時間'],
            ['t_speed', '👑', '倍速の農園', 'お米と研究が、1.25倍の速さで進む']] },
        { id: 'F', icon: '🎉', name: '祭りの道', nodes: [
            ['sp_fest', '🎉', 'お祭り好き', 'イベントが2倍長く、2倍よく起きる'],
            ['sp_season', '🍂', '四季の恵み', '全部の季節のボーナスを、いつも同時にもらう'],
            ['f_pick', '🎯', 'イベントえらび', '起きるイベントを選べる（この画面の上で）'],
            ['f_two', '🔥', 'もりあがり', 'イベントの力が2倍（大豊作: 生産×3 → ×5 など）'],
            ['f_star', '🌠', '流れ星の雨', 'イベント「流れ星」が 5分ぶん → 1時間ぶん'],
            ['f_king', '👑', '祭りの王', 'イベントが終わると、すぐに次のイベントが起きる']] },
        { id: 'H', icon: '🏡', name: 'ふるさとの道', nodes: [
            ['sp_keep', '🏡', 'ふるさと', '転生しても、働き手が1割のこる'],
            ['sp_rice', '🌰', '実りの転生', '転生しても、お米の1割を持ったまま始まる'],
            ['h_ups', '📜', '強化の記憶', '転生しても、⬆ 強化（タップの力アップ・何回でも買える強化もふくむ）を買ったまま'],
            ['df_keep', '🏘', 'ふるさとの絆', '転生しても、働き手が3割のこる'],
            ['h_deep', '🌌', 'どこでもふるさと', '天地返し・創世・新宇宙・次元越え・特異点でも、ふるさとの道の力が効く'],
            ['h_king', '👑', 'ふるさとの王', '転生しなくても、今の転生でもらえる種もみの1%が、1秒ごとにもらえる']] }
    ];
    // 値段: 心得は葉の1%・道1本（30こ全部）は（葉の88% − 心得）÷ 3（4本目には足りない）。道の中は 2:3:4:5:7:10、7こ目からは 3 + 0.4×j（2026-12-05: 30こにしたので、全体を下げた）
    const ROOT_COST = Math.max(1, Math.round(LEAF_ALL * 0.01)), ROAD_COST = Math.round((LEAF_ALL * 0.88 - ROOT_COST) / 3), ROAD_W = [2, 3, 4, 5, 7, 10];
    const ROAD_MAX = 3; // 道の最後（👑・6つ目）まで行けるのは3つまで
    // 🛤 道の先（2026-12-05）: どの道も 👑 のあとに24こ続いて、全部で30こ。7〜29こ目は4種類の力を順番に（Ⅰ〜Ⅵ・あとほど強い）、30こ目は「〜の極み」（4種類ぜんぶ ×8）
    //   👑 を覚えた道だけ先へ進める（👑 は3つまでなので、先へ進めるのも3本）。🍀 は実績だけ（実績を全部とると、3本を30こ目まで行ける）
    //   木は道ごとに1列で、上から下へ30こ並ぶ
    //   力は effT で ♾ 強化と同じように合わせる（たし算の種類は足す・ほかは ×(1 + v)）
    const EXT_KINDS = {
        K: [['gold', 0.5, '🍙', 'キメラのごちそう'], ['rate', 0.1, '📯', 'キメラの呼び笛'], ['tap', 1, '🐾', 'キメラの爪'], ['all', 0.25, '🌈', 'キメラの加護']],
        R: [['lab', 0.15, '🔬', '研究ノート'], ['seed', 0.05, '🌰', '種の研究'], ['prod', 0.5, '🌾', '品種の研究'], ['all', 0.25, '📚', '大図書館']],
        A: [['autotap', 2, '⚙', '歯車'], ['cheap', 0.05, '🏷', '自動の市場'], ['prod', 0.5, '🏭', '自動の工場'], ['startW', 5, '🤝', '自動の村']],
        T: [['offE', 0.1, '🌙', '夜の農園'], ['offH', 1, '🕰', '長い夜'], ['lab', 0.1, '⌛', '時の研究'], ['prod', 0.5, '☀', '時の恵み']],
        F: [['event', 0.1, '🏮', '祭りのちょうちん'], ['season', 0.1, '🍁', '季節の祭り'], ['gold', 0.3, '🎆', '花火'], ['all', 0.25, '🥁', '祭りばやし']],
        H: [['startExp', 2, '🍚', 'ふるさとの米蔵'], ['seed', 0.05, '🌱', 'ふるさとの土'], ['startW', 5, '🏠', 'ふるさとの家'], ['ear', 0.03, '🌟', 'ふるさとの稲穂']]
    };
    const EXT_N = 24, ROAD_LEN = 6 + EXT_N, NUM = ['Ⅰ', 'Ⅱ', 'Ⅲ', 'Ⅳ', 'Ⅴ', 'Ⅵ'];
    const extTxt = (k, v) => k === 'startExp' ? `はじめのお米 +${r3(v)}けた` : k === 'startW' ? `はじめの働き手 +${Math.round(v)}人` : k === 'autotap' ? `自動タップ +${r3(v)}回/秒` : KIND[k](v);
    const effDesc = e => Object.keys(e).map(k => extTxt(k, e[k])).join('・');
    ROADS.forEach(R => {
        const L = EXT_KINDS[R.id];
        for (let j = 0; j < EXT_N - 1; j++) { const [k, b, icon, name] = L[j % 4], o = Math.floor(j / 4), eff = { [k]: r3(b * (o + 1)) }; R.nodes.push([R.id.toLowerCase() + 'x' + (j + 7), icon, `${name} ${NUM[o]}`, effDesc(eff), eff]); }
        const eff = {}; L.forEach(([k, b]) => { eff[k] = r3(b * 8); });
        R.nodes.push([R.id.toLowerCase() + 'x' + ROAD_LEN, '🌟', `${R.name.replace('の道', '')}の極み`, effDesc(eff), eff]);
    });
    const STREE = [{ id: 'root', icon: '🌱', name: '農園の心得', cost: ROOT_COST, desc: 'スキルの道が開く（6つの道に分かれる）', x: 2.5, y: 0, req: [] }];
    const RW = k => k < 6 ? ROAD_W[k] : 3 + 0.4 * (k - 6), RW_ALL = [...Array(ROAD_LEN).keys()].reduce((a, k) => a + RW(k), 0);
    ROADS.forEach((R, c) => R.nodes.forEach(([id, icon, name, desc, eff], k) => STREE.push({ id, icon, name, desc, eff: eff || null, road: R.id, k, fin: k === 5, ext: k >= 6, sp: k === 5 || k === ROAD_LEN - 1,
        cost: Math.max(1, Math.round(ROAD_COST * RW(k) / RW_ALL)), x: c, y: 1 + k, req: [k ? R.nodes[k - 1][0] : 'root'] })));
    const EXT_NODES = STREE.filter(n => n.ext);
    const TREE_H = 1 + ROAD_LEN, TREE_W = 6; // 木の大きさ（段・列）
    const nodeOf = id => STREE.find(x => x.id === id) || null;
    const treeObj = () => { try { return JSON.parse(localStorage.getItem(TREE_KEY) || '{}') || {}; } catch (e) { return {}; } };
    const roadsDone = () => { const t = treeObj(); return STREE.filter(n => n.fin && t[n.id]).length; };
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
    // 2026-12-04: スキルを作り直したので、前のスキルは消して 🍀 を全部もどす（1回だけ）
    function remakeTree() {
        const w = leafW(); if (w.v4) return;
        w.n = w.earned; w.spent = 0; w.v4 = 1; leafSave(w);
        try { localStorage.setItem(TREE_KEY, '{}'); } catch (e) {}
    }
    // 2026-12-05: 道を30こにして値段を下げた・🗼 米の塔でもらえた 🍀 をやめた → 覚えているスキルの今の値段で、使った 🍀 を数え直す（1回だけ）
    //   米の塔でもらった分（tw 段 × 609）は消す。足りなくなったら、スキルを全部わすれて 🍀 をもどす
    function refitLeaves() {
        const w = leafW(); if (w.v5) return;
        if (w.tw) { w.earned = Math.max(0, w.earned - w.tw * 609); delete w.tw; }
        let t; try { t = JSON.parse(localStorage.getItem(TREE_KEY) || '{}') || {}; } catch (e) { t = {}; }
        let spent = 0; for (const id of Object.keys(t)) { const n = STREE.find(x => x.id === id); if (n) spent += n.cost; else delete t[id]; }
        if (spent > w.earned) { t = {}; spent = 0; }
        try { localStorage.setItem(TREE_KEY, JSON.stringify(t)); } catch (e) {}
        w.spent = spent; w.n = w.earned - spent; w.v5 = 1; leafSave(w);
    }
    // 1.23e15 の形（+ はつけない）
    function sci(n) { let e = Math.floor(Math.log10(n)), m = n / Math.pow(10, e); if (m >= 9.995) { m /= 10; e++; } return m.toFixed(2) + 'e' + e; }
    function sciL(l) { let e = Math.floor(l), m = Math.pow(10, l - e); if (m >= 9.995) { m /= 10; e++; } return m.toFixed(2) + 'e' + e; }
    function fmt(n) {
        if (isBig(n)) return sciL(n.l);
        if (!isFinite(n)) return '∞';
        if (NUMF === 'sci' && n >= 1e6) return sci(n);
        if (n < 1e4 || (NUMF === 'sci' && n < 1e6)) return n < 10 ? (Math.round(n * 10) / 10).toLocaleString() : Math.floor(n).toLocaleString();
        if (n >= 1e48) return sci(n);
        for (const [v, u] of UNITS) if (n >= v) { const x = n / v; return (x < 100 ? x.toFixed(2) : x < 1000 ? x.toFixed(1) : Math.floor(x).toLocaleString()) + u; }
        return String(Math.floor(n));
    }
    function totalOwned(s) { return s.owned.reduce((a, b) => a + b, 0); }
    function fresh(seeds) { return { rice: 0, total: 0, allTime: 0, clicks: 0, owned: PRODUCERS.map(() => 0), ups: {}, clickUps: 0, rup: {}, seeds: seeds || 0, spent: 0, seedFree: 0, ach: {}, golden: 0, rebirths: 0, played: 0, last: Date.now(), started: Date.now(), res: {}, resCur: null, chals: {}, chal: null, chalT: 0, chalSave: null, auto: { buy: false, ups: false, reb: false, rebN: 10, skipW: {}, skipU: {}, ten: false, tenN: 5, perk: false, skipP: {}, sou: false, souN: 3, cos: false, dim: false, sing: false, eup: false, sup: false, uup: false, dup: false, lup: false }, rebRun: 0, ears: 0, earsSpent: 0, tenchis: 0, seen: {}, resProg: {}, seedsAll: 0, earsAll: 0, gems: 0, gemsSpent: 0, gemsAll: 0, souseis: 0, infS: {}, infE: {}, infG: {}, kakera: 0, kakeraSpent: 0, kakeraAll: 0, infU: {}, cosmos: 0, crys: 0, crysSpent: 0, crysAll: 0, infD: {}, dims: 0, light: 0, lightSpent: 0, lightAll: 0, infL: {}, sings: 0, v4: 1 }; }
    const seasonIdx = () => Math.floor(Date.now() / (4 * 60 * 1000)) % 4;

    const IF = {
        el: {}, raf: 0, s: null, buyN: 1, boost: { mult: 1, until: 0 }, goldens: [], tab: 'workers',
        isOpen() { return !!(this.el.root && !this.el.root.hidden); },
        activityKey() { return 'idle'; },
        load() {
            refundLanes(); remakeTree(); refitLeaves(); this._tree = null;
            try { const d = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); if (d && Array.isArray(d.owned)) { const old = !d.v4, f = fresh(); this.s = Object.assign(f, d); ['rice', 'total', 'allTime'].forEach(k => { this.s[k] = bRevive(this.s[k]); }); while (this.s.owned.length < PRODUCERS.length) this.s.owned.push(0); this.s.ach = this.s.ach || {}; this.s.auto = Object.assign(f.auto, d.auto || {}); if (!(this.s.auto.rebN >= 1)) this.s.auto.rebN = 10; if (!(this.s.auto.tenN >= 1)) this.s.auto.tenN = 5; if (!(this.s.auto.souN >= 1)) this.s.auto.souN = 3; if (old) this.remake(); this.migrate(); this.bump(); return; } } catch (e) {}
            this.s = fresh(); this.bump();
        },
        // 前の記録に、あとから増えた数を入れる
        migrate() {
            const s = this.s;
            s.auto.skipW = s.auto.skipW || {}; s.auto.skipP = s.auto.skipP || {}; s.rebRun = s.rebRun || 0; s.auto.skipU = s.auto.skipU || {}; s.resProg = s.resProg || {}; s.rup = s.rup || {};
            ORDER.forEach(T => { const D = LAYERS[T]; s[D.key] = s[D.key] || {}; s[D.all] = Math.max(s[D.all] || 0, (s[D.cur] || 0) + (s[D.spent] || 0)); });
        },
        // 2026-12-04 の作り直し: 前の木（種もみの木・黄金の木・星の木・宇宙の木・無限強化）に使った通貨は全部もどす（チャレンジ中に取っておいた分も）
        remake() {
            const fix = o => {
                if (!o) return;
                [['seeds', 'spent'], ['ears', 'earsSpent'], ['gems', 'gemsSpent'], ['kakera', 'kakeraSpent']].forEach(([c, sp]) => { if (c in o || sp in o) { o[c] = (o[c] || 0) + (o[sp] || 0); o[sp] = 0; } });
                ['perks', 'eperks', 'sperks', 'uperks'].forEach(k => { delete o[k]; });
                ['infS', 'infE', 'infG', 'infU'].forEach(k => { if (k in o) o[k] = {}; });
            };
            fix(this.s); fix(this.s.chalSave);
            this.s.auto.skipP = {}; this.s.v4 = 1;
        },
        save() { if (!this.s) return; this.s.last = Date.now(); try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.s)); } catch (e) {} try { if (window.Meta && Meta.flushPlay) Meta.flushPlay(); } catch (e) {} }, // ⏱ 遊んだ時間もいっしょに
        homeRecords() {
            if (!this.s) this.load();
            const s = this.s;
            return [['これまでのお米', fmt(s.allTime)], ['1秒に', fmt(this.rps())], ['働き手', `${fmt(totalOwned(s))}人`], ['種もみ', `${fmt(s.seeds)}・使った ${fmt(s.spent || 0)}`], ['転生', `${fmt(s.rebirths)}回`],
                ...PRES.slice(1).filter(P => s[P.cnt]).map(P => [P.name, `${fmt(s[P.cnt])}回・${LAYERS[P.T].name} ${fmt(s[LAYERS[P.T].cur] || 0)}`]),
                ['研究', `Lv ${fmt(resTotal(s))}`], ['チャレンジ', `${Object.keys(s.chals || {}).length} / ${CHALLENGES.length}`], ['実績', `${Object.keys(s.ach || {}).length} / ${ACH.length}`]];
        },
        season() { return SEASONS[seasonIdx()]; },
        // 季節のボーナス（🍂 四季の恵み: 全部の季節のぶんを同時に）
        seasonVal(k) { if (this.tree('sp_season')) return k === 'golden' ? Math.max(...SEASONS.map(x => x.golden || 1)) : SEASONS.reduce((a, x) => a + (x[k] || 0), 0); const v = this.season()[k]; return k === 'golden' ? (v || 1) : (v || 0); },
        seasonMul(v) { if (this.s.chal === 'c13' || this.rule('seasonOff')) return 0; return v * this.eff('season') * (1 + 0.03 * this.rl('season')) * (this.s.chals.c13 ? 1.5 : 1); },
        upsBlocked() { return ['c2', 'c11', 'c15'].includes(this.s.chal) || !!this.rule('upsOff'); },
        achMult() { return 1 + Object.keys(this.s.ach || {}).length * (0.01 + this.eff('ach') + 0.0002 * this.rl('ach')); },
        globalMult() { let m = 1; for (const g of GLOBAL_UPS) if (g.mult && this.s.ups[g.id]) m *= g.mult; return m; },
        prodMult(i) { let m = 1; for (const ms of MILESTONES) if (this.s.ups[i + ':' + ms]) m *= 2; return m * this.naeMul(i); },
        rl(id) { if (this.rule('labOff')) return 0; return (this.s.res || {})[id] || 0; }, // 研究の力（研究所の休みのときは 0）
        resLv(id) { return (this.s.res || {})[id] || 0; }, // 研究の Lv（いつも）
        rupLv(id) { return (this.s.rup || {})[id] || 0; }, // ⬆ 何回でも買える強化の Lv
        // 🏆 今のチャレンジのしばり・クリアしたチャレンジのごほうび（新しいチャレンジは ru・rw で書く）
        chalOf(id) { return CHALLENGES.find(x => x.id === (id || this.s.chal)) || null; },
        tierOf(id) { const c = this.chalOf(id); return c ? c.tier || 'r' : null; },
        rule(k) { const c = this.s && this.s.chal && this.chalOf(); return c && c.ru ? c.ru[k] : undefined; },
        chalRw(k) { let m = 1; for (const c of CHALLENGES) if (c.rw && c.rw[k] && this.s.chals[c.id]) m *= c.rw[k]; return m; },
        canReb() { return !this.s.chal || this.tierOf() !== 'r'; },
        canTen() { return !this.s.chal || this.tierOf() === 's'; },
        rebBase() { return REB_BASE; },
        leaves() { return leafW().n; },
        // 取った実績の分の葉をもらう（もらった数を返す）
        grantLeaves() {
            const s = this.s; if (!s) return 0;
            const w = leafW(); let add = 0;
            for (const [id, , , , tier] of ACH) if (s.ach[id] && !w.got[id]) { const v = LEAF_TIER[achTier(id, tier)]; w.got[id] = v; add += v; }
            if (!add) return 0;
            w.n += add; w.earned += add; leafSave(w);
            return add;
        },
        spendLeaves(n) { const w = leafW(); if (w.n < n) return false; w.n -= n; w.spent += n; leafSave(w); return true; },
        tree(id) { if (!this._tree) this._tree = treeObj(); return !!this._tree[id]; },
        earMult() { if (this.rule('earOff')) return 1; return this.chalRw('ear'); }, // 前の「稲穂の力」のチャレンジのごほうび（生産）
        // ♾ 転生の強化: 全部の段の力を種類ごとにまとめる（bump() で計算しなおす）。チャレンジで止まっている段は入れない
        bump() { this._gen = (this._gen || 0) + 1; },
        layerOff(T) { return (T === 'S' && !!this.rule('perksOff')) || (T === 'E' && !!this.rule('eperksOff')); },
        effT() {
            const s = this.s;
            this.tree('root'); const tr = this._tree;
            if (this._eT && this._eS === s && this._eG === this._gen && this._eC === s.chal && this._eTr === tr) return this._eT;
            const m = {};
            // 🛤 道の先のスキル
            for (const n of EXT_NODES) if (tr[n.id]) for (const k in n.eff) { const v = n.eff[k]; if (FLAT[k]) m[k] = (m[k] || 0) + v; else m[k] = (m[k] || 1) * (1 + v); }
            for (const T of ORDER) {
                if (this.layerOff(T)) continue;
                const o = s[LAYERS[T].key] || {};
                for (const x of LAYERS[T].items) {
                    const L = o[x.id] || 0; if (!L) continue;
                    if (FLAT[x.k]) m[x.k] = (m[x.k] || 0) + x.v * L;
                    else if (isKeep(x.k)) m[x.k] = (m[x.k] === undefined ? 1 : m[x.k]) * Math.pow(1 - x.v, L);
                    else m[x.k] = (m[x.k] || 1) * (1 + x.v * L);
                }
            }
            for (const k in m) if (isKeep(k)) m[k] = 1 - m[k];
            this._eT = m; this._eS = s; this._eG = this._gen; this._eC = s.chal; this._eTr = tr;
            return m;
        },
        eff(k) { const t = this.effT()[k], v = t === undefined ? (FLAT[k] || isKeep(k) ? 0 : 1) : t; return this.resoK() === k ? v * 2 : v; }, // 🪞 共鳴で ×2
        lv(T, id) { return ((this.s[LAYERS[T].key] || {})[id]) || 0; },
        layCost(T, x) { return Math.ceil(x.base * Math.pow(x.gr, this.lv(T, x.id))); },
        buyLay(key) {
            const [T, id] = key.split(':'), D = LAYERS[T], x = D && D.items.find(q => q.id === id), s = this.s;
            if (!x) return;
            const c = this.layCost(T, x);
            if ((s[D.cur] || 0) < c) { try { SoundManager.sfx('ui', 'error'); } catch (e) {} return; }
            s[D.cur] -= c; s[D.spent] = (s[D.spent] || 0) + c;
            s[D.key] = s[D.key] || {}; s[D.key][id] = (s[D.key][id] || 0) + 1;
            this.bump(); this.save(); sfx('upgrade', { gap: 0 }); this.renderPanel(true);
        },
        allMult() { return soft(this.allMultRaw()) * (this.rule('prodMul') || 1) * this.skyMul('prod') * this.consMul('prod') * (['c3', 'c12', 'c15'].includes(this.s.chal) ? 0.1 : this.s.chal === 'c10' ? 0.01 : 1) * (this.tree('t_speed') ? 1.25 : 1) * this.towerMult(); },
        allMultRaw() { const c = this.s.chals; return this.eff('prod') * this.eff('all') * this.evMul('prod') * this.chalRw('prod') * this.achMult() * this.globalMult() * this.earMult() * (1 + 0.1 * this.rl('prod')) * (1 + 0.2 * this.rupLv('r_prod')) * (c.c2 ? 1.5 : 1) * (c.c6 ? 1.5 : 1) * (c.c12 ? 2 : 1) * (c.c14 ? 2 : 1) * (c.c15 ? 3 : 1) * (1 + this.seasonMul(this.seasonVal('prod'))); },
        globalTap() { let m = 1; for (const g of GLOBAL_UPS) if (g.tap && this.s.ups[g.id]) m *= g.tap; return m; },
        // 🎉 イベントの力（起きていないときは 1）。🔥 もりあがり: 力が2倍（×3 → ×5・半額 → 1/4）
        evNow() { const e = this.s && this.s.ev; return e && e.until > Date.now() ? EVENTS.find(x => x.id === e.id) : null; },
        evMul(k) { const e = this.evNow(), v = e && e.eff && e.eff[k] ? e.eff[k] : 1; if (v === 1 || !this.tree('f_two')) return v; return v < 1 ? v * v : 1 + (v - 1) * 2; },
        evDesc(ev) { return ev.id === 'star' && this.tree('f_star') ? '1時間ぶんのお米が降ってきた' : ev.desc; },
        startEvent(id) {
            const s = this.s;
            if (!id && s.evPick && this.tree('f_pick')) id = s.evPick; // 🎯 イベントえらび
            const ev = id ? EVENTS.find(x => x.id === id) : EVENTS[Math.floor(Math.random() * EVENTS.length)];
            if (!ev) return;
            const len = ev.sec * 1000 * (this.tree('sp_fest') ? 2 : 1) * this.eff('event') * (1 + 0.03 * this.rl('event'));
            s.ev = { id: ev.id, until: Date.now() + len };
            if (ev.rice) this.earn(this.rps() * (ev.id === 'star' && this.tree('f_star') ? 3600 : ev.rice) * (this.tree('f_two') ? 2 : 1));
            if (this.tree('f_king')) this.nextEvent = s.ev.until + 500; // 👑 祭りの王: 終わったらすぐ次
            sfx('season', { gap: 0 }); this.flash = 0.6;
            s.evCount = (s.evCount || 0) + 1;
            this.save();
        },
        goldenMult() { return this.eff('gold') * this.consMul('gold') * (this.s.ups.g_sickle ? 2 : 1) * (this.s.ups.g_bait ? 2 : 1) * (1 + 0.1 * this.rl('golden')) * (1 + 0.1 * this.rupLv('r_gold')); },
        labSpeed() { return Math.round(this.eff('lab') * this.skyMul('lab') * this.consMul('lab') * this.evMul('lab') * this.chalRw('lab') * (this.s.chals.c5 ? 1.5 : 1) * (this.s.chals.c9 ? 1.5 : 1) * (1 + 0.02 * this.rl('labspd')) * (this.tree('t_speed') ? 1.25 : 1) * 100) / 100; },
        resTime(r) { return r.base * LAB_DOWN * (this.tree('r_god') ? 1 : Math.pow(1.07, this.resLv(r.id))) / this.labSpeed(); },
        canHire(i) { const c = this.s.chal, hm = this.rule('hireMax'); if (hm && i >= hm) return false; if ((c === 'c1' || c === 'c11') && i > 0) return false; if (c === 'c8' && i > 2) return false; if ((c === 'c4' || c === 'c12') && this.s.owned[i] >= 10) return false; return true; },
        // 上の段をしたことがあるか（i: 0 天地返し 〜 4 特異点 から上）
        hi(i) { const s = this.s; return ['tenchis', 'souseis', 'cosmos', 'dims', 'sings'].slice(i).some(k => (s[k] || 0) > 0); },
        unlocked(t) {
            const s = this.s;
            if (t === 'lab') return s.allTime >= 1e6 || s.rebirths > 0 || this.hi(0);
            if (t === 'auto') return s.rebirths >= 1 || this.hi(0);
            if (t === 'chal') return s.rebirths >= 3 || this.hi(0);
            if (t === 'tenchi') return s.rebirths >= 5 || this.hi(0);
            if (t === 'sousei') return (s.tenchis || 0) >= 3 || this.hi(1);
            if (t === 'cosmos') return (s.souseis || 0) >= 3 || this.hi(2);
            if (t === 'dim') return (s.cosmos || 0) >= DIM_NEED || this.hi(3);
            if (t === 'sing') return (s.dims || 0) >= SING_NEED || this.hi(4);
            return true;
        },
        tenchiBase() { return TEN_BASE; },
        soushiBase() { return SOU_BASE; },
        // 🌱 種もみ: この回のお米の √ × 力。seedFree（キメラのおみやげ・ふるさとの王でもらった分）は、転生でもらう数を減らさない
        seedF() { return this.eff('seed') * this.ringMul() * (this.rule('seedGainMul') || 1) * this.chalRw('seed') * (1 + 0.05 * this.rl('seed')) * (this.s.chals.c3 ? 1.25 : 1) * (this.s.chals.c10 ? 1.5 : 1) * (1 + 0.03 * this.rupLv('r_seed')); },
        seedsAvailable() { if (this.s.chal && this.tierOf() === 'r') return 0; const t = this.s.total; return Math.floor((isBig(t) ? Math.pow(10, (t.l - Math.log10(this.rebBase())) / 2) : Math.sqrt(t / this.rebBase())) * this.seedF()); },
        seedRun() { const s = this.s; return s.seeds + (s.spent || 0) - (s.seedFree || 0); },
        seedGain() { return Math.max(0, this.seedsAvailable() - this.seedRun()); },
        addFreeSeeds(n) { const s = this.s; s.seeds += n; s.seedsAll = (s.seedsAll || 0) + n; s.seedFree = (s.seedFree || 0) + n; },
        // 🌌〜🕳 もらえる数 = (この回の前の段の通貨 ÷ B)^p × 力
        gainF(j) { return (j ? this.ringMul() : 1) * (j === 2 ? this.consMul('gem') : 1) * [1, this.eff('ear') * (1 + 0.03 * this.rl('ear')), this.eff('gem') * (1 + 0.02 * this.rl('gem')), this.eff('kak') * (1 + 0.02 * this.rl('kak')), this.eff('crys') * (1 + 0.01 * this.rl('crys')), this.eff('light') * (1 + 0.01 * this.rl('light'))][j]; },
        srcAmt(j) { const D = LAYERS[ORDER[j - 1]]; return (this.s[D.cur] || 0) + (this.s[D.spent] || 0); },
        gainOf(j) { if (j === 0) return this.seedGain(); const P = PRES[j], A = this.srcAmt(j); if (A < (P.need || 0)) return 0; return Math.floor(pw(A / P.B, P.p) * this.gainF(j)); },
        nextNeed(j) { const P = PRES[j]; return Math.max(P.need || 0, Math.ceil(P.B * Math.pow((this.gainOf(j) + 1) / this.gainF(j), 1 / P.p))); },
        earsRaw() { const n = this.srcAmt(1); return n < TEN_NEED ? 0 : Math.floor(Math.pow(n / this.tenchiBase(), 0.7)); },
        earsAvailable() { return this.gainOf(1); },
        gemsAvailable() { return this.gainOf(2); },
        kakeraAvailable() { return this.gainOf(3); },
        crysAvailable() { return this.gainOf(4); },
        lightAvailable() { return this.gainOf(5); },
        rpsOf(i, am) { return PRODUCERS[i].rps * this.s.owned[i] * this.prodMult(i) * (am === undefined ? this.allMult() : am); },
        rps() { const am = this.allMult(); let r = 0; for (let i = 0; i < PRODUCERS.length; i++) r += this.rpsOf(i, am); return r * (Date.now() < this.boost.until ? this.boost.mult : 1); },
        clickPower() {
            const base = soft(this.tapMultRaw()) * this.towerMult() * (1 + this.s.clickUps) * Math.pow(2, Math.floor(this.s.clickUps / 5));
            if (this.s.chal === 'c6') return 0; // 手作業なし
            return (base + this.rps() * 0.01 * Math.min(10, this.s.clickUps + 1)) * (1 + this.seasonMul(this.seasonVal('tap'))) * this.skyMul('tap') * this.consMul('tap');
        },
        // タップの倍率（おさえる前）
        tapMultRaw() { const c = this.s.chals; return this.eff('tap') * this.eff('all') * this.evMul('tap') * this.globalTap() * this.chalRw('tap') * this.achMult() * this.earMult() * (c.c1 ? 3 : 1) * (1 + 0.25 * this.rl('tap')) * (c.c8 ? 2 : 1) * (c.c11 ? 5 : 1) * (c.c15 ? 3 : 1); },
        // 自動タップ（1秒に）: 転生の強化 + 研究「水車の研究」 + ⬆「水車」
        autoTapRate() { return this.eff('autotap') + 0.5 * this.rl('auto') + this.rupLv('r_auto'); },
        cost(i, n) {
            const p = PRODUCERS[i], gr = 1.15, s = this.s;
            const m = PRICE_DOWN * this.evMul('price') / this.eff('cheap') * (s.chal === 'c7' ? 3 : 1) * (s.chals.c7 ? 0.95 : 1) * (s.chals.c4 ? 0.95 : 1);
            const l = Math.log10(p.cost) + s.owned[i] * Math.log10(gr) + Math.log10((Math.pow(gr, n) - 1) / (gr - 1)) + Math.log10(m) + this.rl('cost') * Math.log10(0.99) + this.rupLv('r_cheap') * Math.log10(0.97);
            if (l < 290) { const c = p.cost * Math.pow(gr, s.owned[i]) * (Math.pow(gr, n) - 1) / (gr - 1); const v = Math.ceil(c * PRICE_DOWN * this.evMul('price') / this.eff('cheap') * (s.chal === 'c7' ? 3 : 1) * (s.chals.c7 ? 0.95 : 1) * Math.pow(0.99, this.rl('cost')) * (s.chals.c4 ? 0.95 : 1) * Math.pow(0.97, this.rupLv('r_cheap'))); if (v > 0 && isFinite(v)) return v; }
            return l < BIG_AT ? Math.ceil(Math.pow(10, l)) : new Big(l); // 🔢 大きな数
        },
        // 何人まで買えるか（値段は人数とともに上がるので、半分ずつさがす）
        maxBuy(i) { const cap = this.s.chal === 'c4' || this.s.chal === 'c12' ? Math.max(0, 10 - this.s.owned[i]) : 1000; let lo = 0, hi = cap; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (bCmp(this.cost(i, m), this.s.rice) <= 0) lo = m; else hi = m - 1; } return lo; },
        upgrades(all) {
            const out = [];
            if (this.s.chal !== 'c14') PRODUCERS.forEach((p, i) => MILESTONES.forEach(ms => { if (this.s.owned[i] >= ms && !this.s.ups[i + ':' + ms]) out.push({ id: i + ':' + ms, name: `${p.name} ×2`, desc: `${p.name}が${ms}人になった記念。力が2倍`, cost: Math.ceil(p.cost * ms * 8 * Math.pow(2.5, MILESTONES.indexOf(ms)) * PRICE_DOWN * this.evMul('price')), icon: p.k }); }));
            for (const g of GLOBAL_UPS) if (!this.s.ups[g.id] && g.need(this.s)) out.push({ id: g.id, name: g.name, desc: g.desc, cost: Math.ceil(g.cost * PRICE_DOWN * this.evMul('price')), icon: null });
            const nc = this.s.clickUps + 1;
            out.push({ id: 'click', name: `タップの力アップ Lv${nc}`, desc: 'タップでとれるお米が増える（5段ごとに2倍）', cost: bCost(25, 5, nc - 1, 1), icon: null });
            out.sort((a, b) => bCmp(a.cost, b.cost));
            const list = all ? out : out.slice(0, 12);
            // ♾ 何回でも買える強化（いつも出す）
            RUPS.forEach(r => { const lv = this.rupLv(r.id); list.push({ id: 'rup:' + r.id, name: `♾ ${r.name} Lv${lv + 1}`, desc: `${r.desc}（今 ${lv}回分・何回でも買える）`, cost: bCost(r.base, r.gr, lv, this.evMul('price')), icon: null, ic: r.icon }); });
            return list;
        },
        applyUp(id) { const s = this.s; if (id === 'click') s.clickUps++; else if (id.startsWith('rup:')) { const k = id.slice(4); s.rup = s.rup || {}; s.rup[k] = (s.rup[k] || 0) + 1; } else s.ups[id] = true; },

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
                <div id="if-tabs"><button data-t="workers">👥 働き手</button><button data-t="ups">⬆ 強化</button><button data-t="tree">🍀 スキル</button><button data-t="seeds">🌱 種もみ</button><button data-t="lab">🧪 研究</button><button data-t="auto">🤖 自動</button><button data-t="chal">🏆 挑戦</button><button data-t="tenchi">🌌 天地返し</button><button data-t="sousei">🌠 創世</button><button data-t="cosmos">🪐 新宇宙</button><button data-t="dim">🌀 次元越え</button><button data-t="sing">🕳 特異点</button><button data-t="ach">🏅 実績</button><button data-t="stats">📊 記録</button></div>
                <div id="if-panel"></div>
                <div id="if-dialog" class="mg-dialog" hidden><div class="bg-panel" id="if-dialog-body"></div></div>`;
            document.body.appendChild(root);
            const $ = id => root.querySelector('#' + id);
            this.el = { root, scene: $('if-scene'), rice: $('if-rice'), rps: $('if-rps'), season: $('if-season'), boostEl: $('if-boost'), tapnote: $('if-tapnote'), tabs: $('if-tabs'), panel: $('if-panel'), chalbar: $('if-chalbar'), event: $('if-event'), golden: $('if-golden'), dialog: $('if-dialog'), dialogBody: $('if-dialog-body') };
            $('if-btn-close').onclick = () => this.close();
            $('if-btn-opt').onclick = () => this.openOpts();
            $('if-btn-help').onclick = () => this.dialog('🌾 遊び方', '上の田んぼをタップしてお米をとろう。お米で「働き手」（ユニット）を雇うと、自動でお米が増えていく。\n\n働き手が10・25・50…人になると「強化」で力が2倍に。⬆ 強化には「♾ 何回でも買える強化」もある。ときどき飛んでくるシークレットキメラをタップするとボーナス！\n\n季節は4分ごとに変わり、季節ごとにボーナスがある（春: 生産+10%、夏: タップ+50%、秋: 生産+25%、冬: タップ×2）。\n\nお米をたくさんとったら「転生」で最初からやり直し、種もみをもらう。種もみで「種もみの強化」（20こ・どれも何回でも買える）を買って強くなる（使わずに持っているだけでは強くならない）。\n\n実績（200こ）1つで生産+1%と 🍀実りの葉（★の数で 5・15・40・100）。\n\n🌙 閉じている間も、お米が増える。しばらく開いておくと、種もみなどの増える速さもおぼえて、閉じている間に増える。もどってくると、少しのあいだ生産×3。\n⚙ 設定: 数字の書き方（万・億・兆 か 1.00e○○）を変えられる。\n\n🧪 研究: 20こ・どれも Lv100 まで。時間がたつと終わって、ずっと続く力になる（閉じていても進む）。\n🤖 自動: 転生すると使える。働き手や強化を自動で買い、決めた数で自動で転生など。\n🏆 チャレンジ: しばりのある回。今の農園は取っておかれ、終わるともどる。クリアでずっと続くごほうび。\n\n転生は6段: 🌱 転生（種もみ）→ 🌌 天地返し（黄金の稲穂）→ 🌠 創世（星の宝石）→ 🪐 新宇宙（宇宙のかけら）→ 🌀 次元越え（次元の結晶）→ 🕳 特異点（始まりの光）。上の段をすると、その下の段の通貨と強化が最初にもどる（回数・研究・チャレンジ・自動化・実績・スキルはそのまま）。どの段にも20この強化があって、どれも何回でも買える。\n\n🎁 段ごとのしくみ: その段を1回すると使える。🌱 苗床・🌌 天気・🌠 星座・🪐 探査・🌀 共鳴・🕳 はじまりの木。\n\n🍀 スキル: 🍀実りの葉で覚える。6つの道に分かれていて、ほかではもらえない特別な力（キメラを自動でつかまえる・研究を自動で始める・自動の新宇宙…）。実績を全部とっても、道の最後まで行けるのは3つだけ。「振り直す」で、いつでも🍀を全部もどせる。\n📉 生産・タップの倍率が1000倍をこえると、こえた分は少しずつおさえられる（数字がふくらみすぎないように。いつでも少しずつ強くなる）。\n\nタップは1秒に20回まで。', [['OK', () => {}]]);
            this.el.tabs.onclick = e => { const b = e.target.closest('button'); if (b) { this.tab = b.dataset.t; b.classList.remove('if-new'); this.renderPanel(true); sfx('buy', { gap: 0 }); } };
            this.el.scene.addEventListener('pointerdown', e => { e.preventDefault(); this.tap(e.clientX, e.clientY); });
            this.el.panel.addEventListener('click', e => {
                const q = sel => e.target.closest(sel); let b;
                if ((b = q('[data-buy]'))) { this.buy(+b.dataset.buy); return; }
                if ((b = q('[data-up]'))) { this.buyUp(b.dataset.up); return; }
                if ((b = q('[data-lay]'))) { this.buyLay(b.dataset.lay); return; }
                if ((b = q('[data-pres]'))) { this.askUp(+b.dataset.pres); return; }
                if ((b = q('[data-uq]'))) { const [k, v] = b.dataset.uq.split(':'); this.uqDo(k, v); return; }
                if ((b = q('[data-n]'))) { this.buyN = +b.dataset.n; this.renderPanel(true); return; }
                if ((b = q('[data-res]'))) { this.startResearch(b.dataset.res); return; }
                if ((b = q('[data-auto]'))) { this.toggleAuto(b.dataset.auto); return; }
                if ((b = q('[data-pct]'))) { const [k, d] = b.dataset.pct.split(':'); this.s.auto[k] = this.stepPct(this.autoPct(k), +d); sfx('buy', { gap: 0 }); this.renderPanel(true); return; }
                if ((b = q('[data-chal]'))) { this.askChallenge(b.dataset.chal); return; }
                if ((b = q('[data-skipw]'))) { const k = b.dataset.skipw; this.s.auto.skipW[k] = !this.s.auto.skipW[k]; sfx('buy', { gap: 0 }); this.renderPanel(true); return; }
                if ((b = q('[data-skipp]'))) { const k = b.dataset.skipp; this.s.auto.skipP[k] = !this.s.auto.skipP[k]; sfx('buy', { gap: 0 }); this.renderPanel(true); return; }
                if ((b = q('[data-skipu]'))) { const k = b.dataset.skipu; this.s.auto.skipU[k] = !this.s.auto.skipU[k]; sfx('buy', { gap: 0 }); this.renderPanel(true); return; }
                if ((b = q('[data-evpick]'))) { this.s.evPick = b.dataset.evpick; sfx('buy', { gap: 0 }); this.renderPanel(true); return; }
                if (q('#if-btn-respause')) { this.pauseResearch(); return; }
                if (q('#if-btn-respec')) { this.respec(); return; }
                if (q('#if-btn-sand')) { this.useSand(); return; }
                if ((b = q('[data-tree]'))) { this.buyTree(b.dataset.tree); return; }
                if (q('#if-btn-chalquit')) { this.dialog('チャレンジをやめますか？', 'この回の前の農園にもどります（チャレンジのごほうびはもらえません）。', [['やめる', () => this.endChallenge(false)], ['続ける', () => {}]]); }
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
            const dpr = window.Gfx ? Gfx.dpr(2) : Math.min(2, window.devicePixelRatio || 1);
            c.style.width = w + 'px'; c.style.height = h + 'px'; c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
            this.W = w; this.H = h; this.dpr = dpr; this.plants = null;
        },
        // 🌙 閉じている間に増える時間（時間）と、ふだんの何倍の速さか（5倍まで）
        awayCapH() { return Math.round((8 + this.eff('offH') + 0.5 * this.rl('offline') + (this.tree('df_away') ? 24 : 0)) * 10) / 10; },
        awayEff() { return Math.min(5, 0.5 * this.eff('offE') * this.consMul('offE') * (1 + 0.01 * this.rl('offE')) * (this.tree('df_away') ? 2 : 1)); },
        // 1分ごとに「これまでにもらった 種もみ〜始まりの光」をおぼえる（開いている間だけ。60こまで）。さいごは開いた回のしるし
        rateTick() {
            const s = this.s, h = s.rh = s.rh || [];
            h.push([Date.now()].concat(ORDER.map(T => s[LAYERS[T].all] || 0), [this._sess || 0]));
            if (h.length > 60) h.splice(0, h.length - 60);
        },
        // 開いている間の、1秒に増える 種もみ〜始まりの光（2分以上はかっていないと null）
        rates() {
            const h = this.s.rh || []; let T = 0; const d = ORDER.map(() => 0);
            for (let i = 1; i < h.length; i++) { const a = h[i - 1], b = h[i]; if (a.length !== b.length || a[a.length - 1] !== b[b.length - 1]) continue; const dt = (b[0] - a[0]) / 1000; if (dt <= 0 || dt > 600) continue; T += dt; for (let k = 0; k < d.length && k + 1 < a.length - 1; k++) d[k] += Math.max(0, (b[k + 1] || 0) - (a[k + 1] || 0)); }
            return T >= 120 ? d.map(v => v / T) : null;
        },
        // 🌙 おかえりなさい: お米・種もみなど（ふだんの速さ × awayEff）＋ もどってきたら少しのあいだ生産 ×3（🎊 おかえりの宴で ×10）
        offline(away) {
            const s = this.s, eff = this.awayEff(), lines = [];
            const gain = this.rps() * away * eff;
            if (gain > 0) { this.earn(gain); lines.push(`🌾 お米 +${fmt(gain)}`); }
            const R = this.rates(); let got = false;
            if (R && !s.chal) ORDER.forEach((T, i) => {
                const D = LAYERS[T], n = Math.floor(R[i] * away * eff); if (n <= 0) return;
                s[D.cur] = (s[D.cur] || 0) + n; s[D.all] = (s[D.all] || 0) + n; lines.push(`${D.icon} ${D.name} +${fmt(n)}`); got = true;
            });
            if (this.tree('t_lab') && this.activeRes().length) { this.activeRes().forEach(c => { c.end -= away * 1000; }); lines.push('🌙 夜の研究: 研究が2倍の速さで進んだ'); }
            if (this.tree('t_sand')) { const before = s.sand || 0; s.sand = Math.min(48 * 3600, before + away); if (s.sand > before) lines.push(`⏳ 時の砂 +${this.dur(s.sand - before)}（今 ${this.dur(s.sand)}）`); }
            if (away >= 600) { const party = this.tree('t_party'), mult = party ? 10 : 3, dur = Math.min(1800, away * 0.05) * (party ? 2 : 1) * (1 + 0.02 * this.rl('boost')); this.boost = { mult, until: Date.now() + dur * 1000 }; lines.push(`✨ おかえりボーナス: ${Math.max(1, Math.round(dur / 60))}分間、生産 ×${mult}`); }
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
        // 🗼 米の塔（2026-12-05）: お米を一度に 🌾e300 持ったら1段・そのあと10けたごとに1段（ずっと上がある）。1段で 生産・タップ +10%（おさえたあとにかける）
        //   段は、転生などをしてもへらない（s.bestL = 一度に持ったお米の最高の「10の何乗か」）
        noteBest() { const l = lg(this.s.rice); if (l > (this.s.bestL || 0)) this.s.bestL = l; },
        towerLv() { const b = this.s.bestL || 0; return b < 300 ? 0 : Math.floor((b - 300) / 10 + 1e-9) + 1; },
        towerMult() { return 1 + 0.1 * this.towerLv(); },
        towerNext() { return fromL(300 + 10 * this.towerLv()); },
        earn(v) { if (typeof v === 'number' && !(v > 0 && isFinite(v))) return; const s = this.s; s.rice = bAdd(s.rice, v); s.total = bAdd(s.total, v); s.allTime = bAdd(s.allTime, v); },
        // キメラのよく来る度（1 = ふつう）。よく来るほど、間をあけて「同時に何体も」来る（2026-12-02）
        goldenRate() { return this.skyMul('rate') * this.evMul('gold') * this.eff('rate') * this.seasonVal('golden') * (1 + 0.03 * this.rl('rate')) * (1 + 0.05 * this.rupLv('r_rate')); },
        goldenCount() { const m = this.goldenRate(); return m >= 25 ? 5 : m >= 12 ? 4 : m >= 5 ? 3 : m >= 2 ? 2 : 1; },
        goldenGap() { return Math.max(3000, (40000 + Math.random() * 60000) / this.goldenRate() * this.goldenCount()); }, // 何体も来るときは、そのぶん間があく
        chimOk() { return !this.s.chal || this.tree('k_chal'); }, // キメラが来るか（🏆 挑戦のキメラ: チャレンジ中も）

        update(dt) {
            const s = this.s;
            s.played = (s.played || 0) + dt;
            this.earn(this.rps() * dt);
            const at = this.autoTapRate(); if (at > 0) { this.autoT = (this.autoT || 0) + dt * at; const n = Math.floor(this.autoT); if (n > 0) { this.autoT -= n; this.earn(this.clickPower() * n); s.clicks += n; } }
            // 軽量化: 上の文字は1秒に10回まで、変わったときだけ書きかえる（毎回書くと、画面の計算が毎回おきて重い）
            const se = this.season();
            if ((this._uiT = (this._uiT || 0) + dt) >= 0.1) {
                this._uiT = 0;
                const setT = (el, t) => { if (el && el._t !== t) { el._t = t; el.textContent = t; } };
                setT(this.el.rice, `🌾 ${fmt(s.rice)}`);
                setT(this.el.rps, `1秒に ${fmt(this.rps())}・タップ ${fmt(this.clickPower())}`);
                setT(this.el.season, `${se.icon} ${se.name}: ${se.desc}${this.seasonMul(1) !== 1 ? `（×${fmt(Math.round(this.seasonMul(1) * 10) / 10)}）` : ''}`);
                setT(this.el.boostEl, Date.now() < this.boost.until ? `✨ 生産×${fmt(this.boost.mult)}（あと${Math.ceil((this.boost.until - Date.now()) / 1000)}秒）` : '');
                const op = s.clicks < 10 ? '1' : '0'; if (this.el.tapnote.style.opacity !== op) this.el.tapnote.style.opacity = op;
            }
            if (seasonIdx() !== this.lastSeason) { this.lastSeason = seasonIdx(); sfx('season', { gap: 0 }); this.plants = null; }
            if ((this._t = (this._t || 0) + dt) > 0.3) { this._t = 0; this.tick(); this.renderPanel(false); this.checkAch(); }
            if (s.chal) s.chalT = (s.chalT || 0) + dt;
            // シークレットキメラが飛んでくる
            const chim = this.chimOk();
            if (!this.goldens.length && chim && Date.now() > this.nextGolden) this.spawnGolden();
            // 🎉 イベント: 3〜6分ごと（チャレンジ中は起きない）
            if (!this.nextEvent) this.nextEvent = Date.now() + 90000 + Math.random() * 90000;
            if (!s.chal && !this.evNow() && Date.now() > this.nextEvent) { this.nextEvent = Date.now() + (180000 + Math.random() * 180000) * (this.tree('sp_fest') ? 0.5 : 1); this.startEvent(); }
            const ev = this.evNow(); if (this.el.event) { const t = ev ? `${ev.icon} ${ev.name}: ${this.evDesc(ev)}（あと${Math.ceil((s.ev.until - Date.now()) / 1000)}秒）` : ''; if (this.el.event.textContent !== t) this.el.event.textContent = t; this.el.event.hidden = !ev; }
            if (this.goldens.length && !chim) { this.goldens.forEach(g => g.el.remove()); this.goldens = []; }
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
            if (this.s.chal === 'c6') { if (!this._noTapT || performance.now() - this._noTapT > 1500) { this._noTapT = performance.now(); } return; }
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
            if (bCmp(this.s.rice, c) < 0) { try { SoundManager.sfx('ui', 'error'); } catch (e) {} return; }
            this.s.rice = bSub(this.s.rice, c); this.s.owned[i] += n;
            if (window.Meta) Meta.emit('farm', 'buy', { n });
            sfx('buy', { gap: 0 });
            this.renderPanel(true);
        },
        buyUp(id) {
            const u = this.upgrades().find(x => x.id === id);
            if (this.upsBlocked()) { try { SoundManager.sfx('ui', 'error'); } catch (e) {} return; }
            if (!u || bCmp(this.s.rice, u.cost) < 0) { try { SoundManager.sfx('ui', 'error'); } catch (e) {} return; }
            this.s.rice = bSub(this.s.rice, u.cost); this.applyUp(id);
            sfx('upgrade', { gap: 0 });
            this.renderPanel(true);
        },
        // 0.3秒ごと: 研究・自動化・チャレンジ・新しく使えるようになったもの
        tick() {
            const s = this.s;
            this.noteBest();
            for (const c of this.activeRes()) {
                if (Date.now() < c.end) continue;
                const r = RESEARCH.find(x => x.id === c.id), up = this.tree('r_idea') && Math.random() < 0.25 ? 2 : 1; // 💡 ひらめき
                s.res[c.id] = Math.min(r ? r.max : 1e9, (s.res[c.id] || 0) + up); delete s.resProg[c.id];
                if (s.resCur === c) s.resCur = null; else s.resMore = (s.resMore || []).filter(q => q !== c);
                if (!s.resCur && s.resMore && s.resMore.length) s.resCur = s.resMore.shift();
                if (r) { sfx('upgrade', { gap: 0 }); }
                // 📋 研究の予約: 同じ研究（MAXなら、次の研究）を自動で始める
                if (this.tree('sp_labq')) { const busy = this.activeRes().map(q => q.id), nx = [r].concat(RESEARCH).find(q => q && this.resLv(q.id) < q.max && !busy.includes(q.id)); if (nx) this.startResearch(nx.id, true); }
                this.renderPanel(true);
            }
            // 🤖 自動の研究: 空いていたら、早く終わるものから
            if (this.tree('a_res')) {
                for (let k = 0; k < 4 && this.activeRes().length < this.resSlots(); k++) {
                    const busy = this.activeRes().map(c => c.id), left = r => this.resTime(r) * (1 - (s.resProg[r.id] || 0));
                    const nx = RESEARCH.filter(r => this.resLv(r.id) < r.max && !busy.includes(r.id)).sort((a, b) => left(a) - left(b))[0];
                    if (!nx) break; this.startResearch(nx.id, true);
                }
            }
            // ✨ 星座: 開いている10分ごとに星が1つ
            if (this.uqOn(2)) { const now = Date.now(), dt = Math.min(5, Math.max(0, (now - (this._stT || now)) / 1000)); this._stT = now; s.starT = (s.starT || 0) + dt; if (s.starT >= STAR_SEC) { s.starT -= STAR_SEC; s.stars = (s.stars || 0) + 1; } }
            // 👑 ふるさとの王: 今の転生でもらえる種もみの1%を、1秒ごとに
            if (this.tree('h_king') && !(s.chal && this.tierOf() === 'r')) {
                const now = Date.now(), dt = Math.min(5, Math.max(0, (now - (this._hkT || now)) / 1000)); this._hkT = now;
                s.hkAcc = (s.hkAcc || 0) + this.seedGain() * 0.01 * dt; const n = Math.floor(s.hkAcc);
                if (n > 0) { s.hkAcc -= n; this.addFreeSeeds(n); }
            }
            if (this.unlocked('auto') && !this.rule('noAuto')) {
                let bought = false;
                // ♾ 転生の強化を自動で（その段まで来たら使える・くわしい設定で選べる）
                [['perk', 'S', this.perkAutoOk()], ['eup', 'E', this.unlocked('tenchi')], ['sup', 'G', this.unlocked('sousei')], ['uup', 'U', this.unlocked('cosmos')], ['dup', 'D', this.unlocked('dim')], ['lup', 'L', this.unlocked('sing')]]
                    .forEach(([k, T, ok]) => { if (s.auto[k] && ok && !this.layerOff(T)) this.autoLayer(T); });
                const fast = this.tree('a_fast') ? 20 : 1;
                if (s.auto.buy) for (let i = PRODUCERS.length - 1; i >= 0; i--) {
                    const locked = s.owned[i] === 0 && i > 0 && s.owned[i - 1] === 0;
                    if (locked || s.auto.skipW[i]) continue;
                    let k = 0; while (k < 50 * fast && this.canHire(i)) { const c = this.cost(i, 1); if (bCmp(c, s.rice) > 0) break; s.rice = bSub(s.rice, c); s.owned[i]++; k++; bought = true; }
                }
                if (s.auto.ups && !this.upsBlocked()) for (let r = 0; r < fast; r++) { let any = false; for (const u of this.upgrades(true)) if (bCmp(u.cost, s.rice) <= 0 && !s.auto.skipU[this.upKind(u.id)]) { s.rice = bSub(s.rice, u.cost); this.applyUp(u.id); bought = any = true; } if (!any) break; }
                if (bought && this.tab !== 'workers') this._upKey = null;
                // 自動の転生など（上の段から。1回の tick で1つだけ）
                for (let j = PRES.length - 1; j >= 0; j--) {
                    const P = PRES[j], D = LAYERS[P.T];
                    if (!s.auto[P.auto] || !this.autoUpOk(j) || !this.canUp(j)) continue;
                    const g = this.gainOf(j), held = j ? (s[D.cur] || 0) + (s[D.spent] || 0) : this.seedRun();
                    if (this.autoOK(g, s[P.last], P.auto + 'P', held)) { this.doUp(j, g, true); break; }
                }
            }
            const S = this.s;
            if (S.chal) {
                const c = this.chalOf();
                const bar = this.el.chalbar; bar.hidden = false;
                bar.innerHTML = '';
                const now = this.chalNow(c);
                const t = document.createElement('span'); t.textContent = `🏆 ${c.name}: ${this.chalUnit(c)}${fmt(now)} / ${fmt(c.goal)}${c.limit ? `・のこり ${Math.max(0, Math.ceil(c.limit - S.chalT))}秒` : ''}`;
                const b = document.createElement('button'); b.textContent = 'ℹ';
                bar.append(t, b);
                if (now >= c.goal) this.endChallenge(true);
                else if (c.limit && S.chalT >= c.limit) this.endChallenge(false, '⏰ 時間切れ…');
            } else this.el.chalbar.hidden = true;
            const s2 = this.s;
            s2.seen = s2.seen || {};
            const news = [];
            for (const [t, name] of [['lab', '🧪 研究所'], ['auto', '🤖 自動化'], ['chal', '🏆 チャレンジ'], ['tenchi', '🌌 天地返し'], ['sousei', '🌠 創世'], ['cosmos', '🪐 新宇宙'], ['dim', '🌀 次元越え'], ['sing', '🕳 特異点']]) {
                const ok = this.unlocked(t);
                const btn = this.el.tabs.querySelector(`[data-t="${t}"]`); if (btn) btn.hidden = !ok;
                if (ok && !s2.seen[t]) { s2.seen[t] = 1; news.push(name); if (btn) btn.classList.add('if-new'); }
            }
            if (news.length) { sfx('golden', { gap: 0 }); }
        },
        // 🤖 自動の転生（2026-12-02）: 前回もらった数の ○% 以上もらえるときにする。前回がない（1回目）ときは、しない（0 とくらべない）
        autoPct(k) { return this.s.auto[k] || 100; },
        stepPct(v, d) { const L = [10, 25, 50, 75, 90, 100, 110, 125, 150, 200, 300, 500, 1000]; let i = L.indexOf(v); if (i < 0) i = L.indexOf(100); return L[Math.max(0, Math.min(L.length - 1, i + d))]; },
        // 前回の○%以上で自動。前回がない（天地返し・創世のあとなど）ときは、今持っている数の○%（0こなら、1こでももらえれば）で（2026-12-03）
        autoOK(gain, last, k, held) { const base = last > 0 ? last : Math.max(0, held || 0); return gain > 0 && gain >= Math.ceil(base * this.autoPct(k) / 100); },
        // 自動の転生などが使えるか: 転生5回・天地返しは創世1回・創世は新宇宙1回・新宇宙から上は 🍀 自動の道
        autoUpOk(j) { const s = this.s; return [s.rebirths >= 5 || this.hi(0), this.hi(1), this.hi(2), this.tree('a_cos'), this.tree('a_dim'), this.tree('a_sing')][j]; },
        // 研究しているもの（🧪 ふたつの研究・みっつの研究・よっつの研究 で同時にいくつも）
        resSlots() { return 1 + (this.tree('sp_lab2') ? 1 : 0) + (this.tree('sp_lab3') ? 1 : 0) + (this.tree('df_lab4') ? 1 : 0); },
        activeRes() { const s = this.s; return [s.resCur].concat(s.resMore || []).filter(Boolean); },
        startResearch(id, quiet) {
            const s = this.s, r = RESEARCH.find(x => x.id === id);
            if (!r || this.resLv(id) >= r.max) { if (!quiet) try { SoundManager.sfx('ui', 'error'); } catch (e) {} return; }
            const act = this.activeRes();
            if (act.some(c => c.id === id)) return;
            if (act.length >= this.resSlots()) { if (!quiet) { try { SoundManager.sfx('ui', 'error'); } catch (e) {} } return; }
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
            sfx('buy', { gap: 0 }); 
            this.save(); this.renderPanel(true);
        },
        perkAutoOk() { return this.s.rebirths >= 8 || this.hi(0); },
        upKind(id) { return id === 'click' ? 'click' : id.startsWith('rup:') ? 'rup' : GLOBAL_UPS.some(g => g.id === id) ? 'g' : 'w' + id.split(':')[0]; },
        // 🤖 転生の強化を自動で買う: 安いものから。skipP（くわしい設定で OFF にしたもの・キーは 'S:sd_sun' など）は買わない。買えたら true
        autoLayer(T) {
            const D = LAYERS[T], s = this.s, skip = s.auto.skipP || {}, o = s[D.key] = s[D.key] || {}, lim = this.tree('a_fast') ? 800 : 40;
            let k = 0;
            while (k < lim) {
                let best = null, bc = Infinity;
                for (const x of D.items) { if (skip[T + ':' + x.id]) continue; const c = this.layCost(T, x); if (c <= (s[D.cur] || 0) && c < bc) { best = x; bc = c; } }
                if (!best) break;
                s[D.cur] -= bc; s[D.spent] = (s[D.spent] || 0) + bc; o[best.id] = (o[best.id] || 0) + 1; k++;
                this.bump();
            }
            if (k && this.tab !== 'auto') this._layKey = {};
            return k > 0;
        },
        toggleAuto(k) { this.s.auto[k] = !this.s.auto[k]; sfx('buy', { gap: 0 }); this.renderPanel(true); },
        // 段階ごとのチャレンジ: 転生（この回のお米）・天地返し（種もみも最初から）・創世（黄金の稲穂も最初から）
        chalKeys(c) { const t = c.tier || 'r'; return RUN_KEYS.concat(t === 'r' ? [] : ['seeds', 'spent', 'seedFree', 'rebRun', 'infS'], t === 's' ? ['ears', 'earsSpent', 'tenchis', 'infE'] : []); },
        chalNow(c) { const s = this.s, t = c.tier || 'r'; return t === 'r' ? s.total : t === 't' ? s.seeds + (s.spent || 0) : (s.ears || 0) + (s.earsSpent || 0); },
        chalUnit(c) { return { r: '🌾', t: '🌱', s: '🌾黄金 ' }[c.tier || 'r']; },
        chalGoalText(c) { const t = c.tier || 'r'; return t === 'r' ? `この回で 🌾${fmt(c.goal)} とる` : t === 't' ? `種もみを ${fmt(c.goal)} 集める（種もみ・種もみの強化も最初から。転生できる）` : `黄金の稲穂を ${fmt(c.goal)} 集める（稲穂・黄金の強化も最初から。転生・天地返しできる）`; },
        chalOpen(c) { return !((c.tier === 't' && !this.unlocked('tenchi')) || (c.tier === 's' && !this.unlocked('sousei'))); },
        askChallenge(id) {
            const c = this.chalOf(id), s = this.s;
            if (!c || s.chal || !this.chalOpen(c)) return;
            this.dialog(`🏆 ${c.name}`, `しばり: ${c.rule}
めあて: ${this.chalGoalText(c)}
ごほうび: ${c.reward}（ずっと）

今の農園は取っておかれ、終わるともどります。${(c.tier || 'r') === 'r' ? 'チャレンジ中は転生できません。' : ''}${this.tree('k_chal') ? '' : 'チャレンジ中はシークレットキメラが来ません。'}`, [['はじめる', () => this.startChallenge(id)], ['やめる', () => {}]]);
        },
        startChallenge(id) {
            const c = this.chalOf(id), s = this.s;
            if (!c || s.chal) return;
            const keys = this.chalKeys(c);
            s.chalSave = JSON.parse(JSON.stringify(keys.reduce((o, k) => (o[k] = s[k], o), {})));
            const f = fresh(); keys.forEach(k => { s[k] = f[k]; });
            s.chal = id; s.chalT = 0; this.bump();
            if (id === 'c6') s.rice = bMax(s.rice, 500); // 手作業なし: タップできないので、最初の働き手を雇えるように
            sfx('season', { gap: 0 }); this.save(); this.renderPanel(true);
        },
        endChallenge(win, why) {
            const s = this.s, c = CHALLENGES.find(x => x.id === s.chal);
            if (!c) return;
            const first = win && !s.chals[c.id];
            if (win) s.chals[c.id] = Date.now();
            if (s.chalSave) Object.keys(s.chalSave).forEach(k => { s[k] = bRevive(s.chalSave[k]); });
            s.chal = null; s.chalSave = null; s.chalT = 0; this.el.chalbar.hidden = true; this.bump();
            // 🏆 つづけて挑戦: まだクリアしていない次のチャレンジを自動で
            const nx = win && this.tree('a_chal') ? CHALLENGES.find(q => !s.chals[q.id] && this.chalOpen(q)) : null;
            if (nx) { sfx('rebirth', { gap: 0 }); this.startChallenge(nx.id); return; }
            this.save(); this.renderPanel(true);
            if (win) { sfx('rebirth', { gap: 0 }); this.dialog(`🏆 チャレンジクリア！`, `「${c.name}」をのりこえた！
${first ? `ごほうび: ${c.reward}（ずっと）` : '（ごほうびはもうもらっています）'}

前の農園にもどりました。`, [['やった！', () => {}]]); }
        },
        // 🍀 スキル: 前のものを覚えていて、道の最後は3つまで
        treeCan(n) {
            if (this.tree(n.id)) return false;
            if (n.fin && roadsDone() >= ROAD_MAX) return false;
            return n.req.every(r => this.tree(r));
        },
        buyTree(id) {
            const n = nodeOf(id);
            if (!n || !this.treeCan(n)) { try { SoundManager.sfx('ui', 'error'); } catch (e) {} return; }
            if (!this.spendLeaves(n.cost)) { try { SoundManager.sfx('ui', 'error'); } catch (e) {} return; }
            const t = treeObj(); t[id] = Date.now();
            try { localStorage.setItem(TREE_KEY, JSON.stringify(t)); } catch (e) {}
            this._tree = null; this.bump();
            sfx('upgrade', { gap: 0 }); this.flash = 0.6;
            this.renderPanel(true);
        },
        // 🔄 振り直し: 覚えたスキルを全部わすれて、使った🍀を全部もどす
        respec(now) {
            const go = () => {
                const w = leafW(); w.n += w.spent; w.spent = 0; leafSave(w);
                try { localStorage.setItem(TREE_KEY, '{}'); } catch (e) {}
                this._tree = null; this.bump(); this.s.respecs = (this.s.respecs || 0) + 1;
                sfx('rebirth', { gap: 0 }); this.save(); this.renderPanel(true);
            };
            if (now) { go(); return; }
            this.dialog('🔄 スキルを振り直しますか？', '覚えたスキルを全部わすれて、使った 🍀実りの葉 を全部もどします（何回でも・ただ）。', [['振り直す', go], ['やめる', () => {}]]);
        },
        // ⏳ 時の砂: 1時間分を使って、お米と研究を進める
        useSand() {
            const s = this.s;
            if (!this.tree('t_sand') || (s.sand || 0) < 3600) { try { SoundManager.sfx('ui', 'error'); } catch (e) {} return; }
            s.sand -= 3600; s.sandUsed = (s.sandUsed || 0) + 1;
            const v = this.rps() * 3600; this.earn(v); this.activeRes().forEach(c => { c.end -= 3600 * 1000; });
            sfx('golden', { gap: 0 }); this.save(); this.renderPanel(true);
        },
        // 転生などのあと、はじめのお米・働き手・通貨（j: どの段をしたか）
        applyStart(j) {
            const s = this.s, w = this.eff('startW') + 2 * this.rl('start');
            if (w > 0) { s.owned[0] = Math.max(s.owned[0], Math.round(w)); s.owned[1] = Math.max(s.owned[1], Math.floor(w / 2)); }
            const e = this.eff('startExp'); if (e > 0) s.rice = bMax(s.rice, fromL(2 + e)); // 2026-12-05: 前は e300 までだった（大きな数で上をなくした）
            this.noteBest();
            if (j >= 2) s.ears = Math.max(s.ears || 0, Math.floor(this.eff('startEar')));
            if (j >= 3) s.gems = Math.max(s.gems || 0, Math.floor(this.eff('startGem')));
            if (j >= 4) s.kakera = Math.max(s.kakera || 0, Math.floor(this.eff('startKak')));
        },
        // 🏡 ふるさとの道（転生のとき。🌌 どこでもふるさと で上の段でも）
        homeKeep(o, j) {
            if (j > 0 && !this.tree('h_deep')) return;
            const s = this.s;
            if (this.tree('sp_keep') || this.tree('df_keep')) { const k = this.tree('df_keep') ? 0.3 : 0.1; s.owned = s.owned.map((n, i) => Math.max(n, Math.floor((o.owned[i] || 0) * k))); } // 働き手が1割（ふるさとの絆で3割）のこる
            if (this.tree('sp_rice')) s.rice = bAdd(s.rice, bFloor(bMul(o.rice, 0.1))); // 🌰 お米の1割
            if (this.tree('h_ups')) { s.ups = Object.assign({}, o.ups); s.clickUps = o.clickUps; s.rup = Object.assign({}, o.rup || {}); } // 📜 強化の記憶
        },
        // 前の転生などから4秒たっていないとき・自動のときは、静かにする（音・お知らせ・光なし）
        quietPrestige(auto) { const now = Date.now(), q = auto || now - (this._lastPrestige || 0) < 4000; this._lastPrestige = now; return q; },
        carry(drop) { const keep = Object.assign({}, this.s); RUN_KEYS.concat(drop).forEach(k => delete keep[k]); delete keep.last; return keep; },
        // ---------------- 🎁 段ごとのしくみ（2026-12-11） ----------------
        uqOn(j) { const s = this.s; return j === 0 ? s.rebirths > 0 || this.hi(0) : this.hi(j - 1); },
        naeMul(i) { const n = this.s.nae; if (!n || n.i !== i || !this.uqOn(0)) return 1; return 1 + (NAE_MAX - 1) * Math.min(1, Math.max(0, Date.now() - n.t) / 1000 / NAE_SEC); },
        skyNow() { const k = this.s.sky && this.s.sky.k; return k && this.uqOn(1) ? SKY.find(x => x.id === k) || null : null; },
        skyMul(k) { const w = this.skyNow(); return (w && w[k]) || 1; },
        skyWait() { const w = this.s.sky; return w ? Math.max(0, Math.ceil(SKY_CD - (Date.now() - w.at) / 1000)) : 0; },
        consMul(k) { if (!this.uqOn(2)) return 1; const c = this.s.cons || {}; let m = 1; for (const x of STARS) if (c[x.id] && x[k]) m *= x[k]; return m; },
        probeGain(k) { return Math.max(1, Math.floor((this.s.lastCos || 1) * PLANETS[k].k)); },
        resoK() { const r = this.s && this.s.reso; return r && this.uqOn(4) ? r.k : null; },
        ringMul() { return this.uqOn(5) ? 1 + RING_K * (this.s.ring || 0) : 1; },
        ringWait() { return Math.max(0, Math.ceil(RING_SEC - (Date.now() - (this.s.ringAt || 0)) / 1000)); },
        // できたら true
        uqDo(k, v) {
            const s = this.s, ok = (j) => this.uqOn(j);
            let done = false;
            if (k === 'nae' && ok(0)) { s.nae = { i: +v, t: Date.now() }; done = true; }
            if (k === 'sky' && ok(1) && !this.skyWait() && (!s.sky || s.sky.k !== v) && SKY.some(x => x.id === v)) { s.sky = { k: v, at: Date.now() }; done = true; }
            if (k === 'star' && ok(2)) { const c = s.cons = s.cons || {}, nx = STARS.find(x => !c[x.id]); if (nx && nx.id === v && (s.stars || 0) >= nx.need) { s.stars -= nx.need; c[nx.id] = Date.now(); done = true; } }
            if (k === 'probe' && ok(3) && !s.probe && PLANETS[+v]) { s.probe = { k: +v, until: Date.now() + PLANETS[+v].min * 60000 }; done = true; }
            if (k === 'take' && s.probe && Date.now() >= s.probe.until) { const n = this.probeGain(s.probe.k); s.kakera = (s.kakera || 0) + n; s.kakeraAll = (s.kakeraAll || 0) + n; s.probe = null; done = true; }
            if (k === 'reso' && ok(4) && RESO.some(x => x[0] === v) && (!s.reso || (s.reso.n < (s.dims || 0) && s.reso.k !== v))) { s.reso = { k: v, n: s.dims || 0 }; done = true; }
            if (k === 'water' && ok(5) && !this.ringWait() && (s.ring || 0) < RING_MAX) { s.ring = (s.ring || 0) + 1; s.ringAt = Date.now(); done = true; }
            if (!done) { try { SoundManager.sfx('ui', 'error'); } catch (e) {} return false; }
            this.bump(); sfx('upgrade', { gap: 0 }); this.save(); this.renderPanel(true); return true;
        },
        // 画面: 時間で変わる所だけ1秒ごとに
        uqKey(j, still) {
            const s = this.s, on = this.uqOn(j), tick = still ? 0 : Math.floor(Date.now() / 1000);
            if (!on) return 'off';
            return [j, JSON.stringify([s.nae, s.sky, s.stars, s.cons, s.probe, s.reso, s.ring, s.dims, s.lastCos]), [0, 1, 3, 5].includes(j) ? tick : 0].join('|');
        },
        uqRefresh(P, mk, j) { const box = P.querySelector('.if-uniq'), k = this.uqKey(j); if (!box || box.dataset.k === k) return; box.replaceWith(this.uqBox(j, mk)); },
        uqBox(j, mk) {
            const s = this.s, [ic, nm] = UQ[j], box = mk('div', 'if-uniq'); box.dataset.k = this.uqKey(j);
            const btn = (t, uq, dis, on) => { const b = mk('button', 'if-uq-btn' + (on ? ' on' : ''), t); b.dataset.uq = uq; b.disabled = !!dis; return b; };
            const row = mk('div', 'if-uq-row');
            box.appendChild(mk('b', '', `${ic} ${nm}`));
            if (!this.uqOn(j)) { box.appendChild(mk('div', 'if-uq-note', `🔒 ${PRES[j].name}を1回すると使える`)); return box; }
            if (j === 0) {
                const n = s.nae; box.appendChild(mk('div', 'if-uq-note', '働き手を1つえらぶと、転生のあと10分で力が×3まで育つ'));
                PRODUCERS.forEach((p, i) => row.appendChild(btn(n && n.i === i ? `${p.name} ×${this.naeMul(i).toFixed(2)}` : p.name, 'nae:' + i, false, n && n.i === i)));
            }
            if (j === 1) {
                const w = this.skyWait(); box.appendChild(mk('div', 'if-uq-note', w ? `天気をかえられるまで あと${w}秒` : '天気を1つえらぶ。かえると1分待つ'));
                SKY.forEach(x => row.appendChild(btn(`${x.icon} ${x.name}・${x.desc}`, 'sky:' + x.id, w > 0 || (s.sky && s.sky.k === x.id), s.sky && s.sky.k === x.id)));
            }
            if (j === 2) {
                const c = s.cons || {}, nx = STARS.find(x => !c[x.id]);
                box.appendChild(mk('div', 'if-uq-note', `★${fmt(s.stars || 0)}・創世1回と、開いている10分ごとに星が1つ。星で順に結ぶ`));
                STARS.forEach(x => row.appendChild(btn(`${c[x.id] ? '✅' : x.icon} ${x.name}・${x.desc}${c[x.id] ? '' : `・★${x.need}`}`, 'star:' + x.id, c[x.id] || x !== nx || (s.stars || 0) < x.need, !!c[x.id])));
            }
            if (j === 3) {
                const p = s.probe;
                if (p) { const left = Math.max(0, Math.ceil((p.until - Date.now()) / 1000)), P0 = PLANETS[p.k]; box.appendChild(mk('div', 'if-uq-note', left ? `${P0.icon} ${P0.name}へ行っている・あと${this.dur(left)}` : `${P0.icon} ${P0.name}から帰ってきた`)); row.appendChild(btn(`🔮 受け取る ${fmt(this.probeGain(p.k))}`, 'take:0', left > 0)); }
                else { box.appendChild(mk('div', 'if-uq-note', '星へ行って、宇宙のかけらを持って帰る')); PLANETS.forEach((x, i) => row.appendChild(btn(`${x.icon} ${x.name}・${x.min}分・🔮${fmt(this.probeGain(i))}`, 'probe:' + i))); }
            }
            if (j === 4) {
                const r = s.reso, can = !r || r.n < (s.dims || 0);
                box.appendChild(mk('div', 'if-uq-note', can ? '力を1つえらんで×2。次元越えのたびに、えらび直せる' : '次の次元越えのあと、えらび直せる'));
                RESO.forEach(([k, t]) => row.appendChild(btn(`${r && r.k === k ? '✅ ' : ''}${t}×2`, 'reso:' + k, !can || (r && r.k === k), r && r.k === k)));
            }
            if (j === 5) {
                const w = this.ringWait(), n = s.ring || 0;
                box.appendChild(mk('div', 'if-uq-note', `年輪 ${n}・もらえる種もみから始まりの光まで +${Math.round(RING_K * n * 100)}%`));
                row.appendChild(btn(n >= RING_MAX ? '大きく育った' : w ? `次の水まで あと${this.dur(w)}` : '💧 水をやる', 'water:0', w > 0 || n >= RING_MAX));
            }
            box.appendChild(row); return box;
        },
        canUp(j) { if (j === 0) return this.canReb(); if (j === 1) return this.canTen(); return !this.s.chal && this.unlocked(PRES[j].tab); },
        // 2026-11-29: 確認は出さない（押したらすぐ）
        askUp(j) { const g = this.gainOf(j); if (g > 0 && this.canUp(j)) this.doUp(j, g); },
        // 転生・天地返し・創世・新宇宙・次元越え・特異点（j = 0〜5）
        //   その段の通貨をもらい、下の段の通貨と強化は最初にもどる（強化の Lv は「のこす」力の分だけのこる）。回数・研究・チャレンジ・自動化・実績はそのまま
        doUp(j, gain, auto) {
            const s = this.s, P = PRES[j], D = LAYERS[P.T];
            if (!(gain > 0) || !this.canUp(j)) return;
            const drop = [], kept = {};
            for (let i = 0; i < j; i++) {
                const Li = LAYERS[ORDER[i]], f = this.eff('keep' + ORDER[i]), o = {};
                drop.push(Li.cur, Li.spent, Li.key, PRES[i].last);
                if (f > 0) for (const id in s[Li.key] || {}) { const n = Math.floor(s[Li.key][id] * f); if (n > 0) o[id] = n; }
                kept[Li.key] = o;
            }
            if (j > 0) drop.push('seedFree', 'hkAcc');
            const keep = Object.assign(this.carry(drop), kept);
            keep[D.cur] = (s[D.cur] || 0) + gain; keep[D.all] = (s[D.all] || 0) + gain; keep[P.cnt] = (s[P.cnt] || 0) + 1; keep[P.last] = gain;
            keep.rebRun = j ? 0 : (s.rebRun || 0) + 1;
            if (j === 2) keep.stars = (s.stars || 0) + 1; // ✨ 創世1回で星が1つ
            if (keep.nae) keep.nae = { i: keep.nae.i, t: Date.now() }; // 🌱 苗床は育ち直す
            this.s = Object.assign(fresh(), keep); this.bump(); this.applyStart(j); this.homeKeep(s, j);
            this.save(); if (window.Meta) Meta.emit('farm', P.ev, {});
            if (!this.quietPrestige(auto)) { sfx('rebirth', { gap: 0 }); this.flash = P.fl; }
            this._layKey = {}; this.renderPanel(true);
        },
        // 前の名前（テスト・ほかの画面から）
        askRebirth() { this.askUp(0); }, doRebirth(g, a) { this.doUp(0, g, a); },
        askTenchi() { this.askUp(1); }, doTenchi(g, a) { this.doUp(1, g, a); },
        askSousei() { this.askUp(2); }, doSousei(g, a) { this.doUp(2, g, a); },
        doCosmos(g, a) { this.doUp(3, g, a); }, doDim(g, a) { this.doUp(4, g, a); }, doSing(g, a) { this.doUp(5, g, a); },
        checkAch() {
            const s = this.s;
            if (!this._leafOld) { this._leafOld = true; const a = this.grantLeaves(); if (a) this.toast(`🍀 今まで取った実績の分の「実りの葉」 +${fmt(a)}`); }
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
            const sickle = Math.round(this.goldenMult() * 10) / 10, bt = 1 + 0.02 * this.rl('boost');
            for (let k = 0; k < (this.tree('sp_twin') ? 2 : 1); k++) { // ✨ ふたごのボーナス: 2回
                const roll = Math.random();
                if (roll < 0.4) { this.boost = { mult: Math.max(this.boost.until > Date.now() ? this.boost.mult : 0, 7 * sickle), until: Date.now() + 30000 * bt }; }
                else if (roll < 0.55) { if (!(this.boost.until > Date.now() && this.boost.mult > 3 * sickle)) this.boost = { mult: 3 * sickle, until: Date.now() + 60000 * bt }; }
                else { const v = Math.max(this.rps() * 900, this.clickPower() * 50) * sickle; this.earn(v); }
            }
            if (this.tree('sp_time')) this.activeRes().forEach(c => { c.end -= 20000; }); // ⏳ 時のしずく
            if (this.tree('k_gift')) { const n = Math.max(1, Math.floor(this.seedGain() * 0.02)); this.addFreeSeeds(n); } // 🎁 キメラのおみやげ
            if (this.tree('k_king') && !this.s.chal && !this.evNow()) this.startEvent(); // 👑 キメラの王
            sfx('catch', { gap: 0 });
        },
        // 大きなお知らせは1つずつ順番に（重ならないように）
        // 🔕 2026-12-05: 農園のお知らせは、実績（🏅・🍀）だけにした（イベント・季節・研究・キメラなどは出さない）
        toast(t) { (this._tq = this._tq || []).push(t); if (!this._tqBusy) this.nextToast(); },
        nextToast() {
            const t = this._tq.shift();
            if (t === undefined) { this._tqBusy = false; return; }
            this._tqBusy = true;
            const d = document.createElement('div'); d.className = 'if-toast'; d.textContent = t; this.el.root.appendChild(d);
            setTimeout(() => { d.remove(); this.nextToast(); }, this._tq.length ? 1300 : 2800);
        },
        toastSmall(t) { const d = document.createElement('div'); d.className = 'if-toast small'; d.textContent = t; this.el.root.appendChild(d); setTimeout(() => d.remove(), 1400); },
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
        // 🌱〜🕳 それぞれの段の画面（通貨・転生などのボタン・20この強化）
        layerPanel(P, mk, j, full) {
            const s = this.s, Pj = PRES[j], T = Pj.T, D = LAYERS[T], gain = this.gainOf(j), can = this.canUp(j);
            const key = [s[D.cur] || 0, gain, JSON.stringify(s[D.key] || {}), s.chal || '', NUMF, can, this.uqKey(j, true)].join(':');
            this._layKey = this._layKey || {};
            if (!full && key === this._layKey[T]) { this.uqRefresh(P, mk, j); return; }
            this._layKey[T] = key; P.innerHTML = '';
            const head = mk('div', 'if-seed-head' + (j === 1 ? ' if-ten-head' : j >= 2 ? ' if-sou-head' : ''));
            head.append(mk('div', 'if-seed-big', `${D.icon} ${D.name} ${fmt(s[D.cur] || 0)}`), mk('div', '', `${D.name}は、下の20この強化で使う・${Pj.name} ${fmt(s[Pj.cnt] || 0)}回・これまでにもらった${D.name} ${fmt(s[D.all] || 0)}`));
            let need, txt;
            if (j === 0) {
                need = `種もみは、この回のお米 🌾${fmt(this.rebBase())} で1つ（4倍で2つ、9倍で3つ…）`;
                txt = !can ? 'チャレンジ中は転生できません' : gain > 0 ? `🌱 転生する（+${fmt(gain)}）` : `転生するには、この回でもっとお米をとる（あと 🌾${fmt(Math.max(0, this.rebBase() * Math.pow((this.seedRun() + 1) / this.seedF(), 2) - s.total))}）`;
            } else {
                const F = LAYERS[ORDER[j - 1]], A = this.srcAmt(j);
                need = j === 1 ? `天地返しは、種もみを合わせて ${fmt(TEN_NEED)} 集めてから（そのとき稲穂 ${Math.floor(Math.pow(TEN_NEED / this.tenchiBase(), 0.7))}つ・集めるほど多く）`
                    : `${D.name}は、この回の${F.name} ${fmt(Pj.B)} で1つ（${j === 2 ? '集めるほど多く' : j === 3 ? '4倍で2つ、9倍で3つ…' : '8倍で2つ、27倍で3つ…'}）`;
                need += `。${F.name}と、その下の全部が最初にもどる（回数・研究・チャレンジ・自動化・実績・スキルはそのまま）`;
                txt = !can ? (s.chal ? 'チャレンジ中はできません' : '🔒 まだ使えません') : gain > 0 ? `${Pj.icon} ${Pj.name}（${D.name} +${fmt(gain)}）` : `${Pj.name}には、${F.name}をもっと集める（今 ${fmt(A)} / ${fmt(this.nextNeed(j))}）`;
            }
            head.appendChild(mk('div', 'if-ten-need', need));
            head.appendChild(this.uqBox(j, mk));
            const rb = mk('button', 'bg-big ' + ['if-rebirth', 'if-tenchi', 'if-sousei', 'if-cosmos', 'if-cosmos', 'if-cosmos'][j], txt); rb.id = Pj.btn; rb.dataset.pres = j; rb.disabled = !(gain > 0 && can);
            P.append(head, rb, mk('div', 'if-sub', D.title + (this.layerOff(T) ? '　⛔ チャレンジのしばりで、今は力がない' : '')));
            const g = mk('div', 'if-tree');
            D.items.forEach(x => {
                const lv = this.lv(T, x.id), c = this.layCost(T, x), f = KIND[x.k];
                const b = mk('button', 'if-perk if-inf' + (lv ? ' got' : '') + ((s[D.cur] || 0) < c ? ' poor' : '')); b.dataset.lay = T + ':' + x.id;
                b.append(mk('b', '', `${x.name}${lv ? `　Lv${fmt(lv)}` : ''}`), mk('span', '', lv ? `今: ${f(kindVal(x.k, x.v, lv))}` : f(kindVal(x.k, x.v, 1))));
                if (lv) b.appendChild(mk('span', 'if-perk-next', `次 Lv${fmt(lv + 1)}: ${f(kindVal(x.k, x.v, lv + 1))}`));
                b.appendChild(mk('span', 'if-item-cost', `${D.icon}${fmt(c)}`));
                g.appendChild(b);
            });
            P.appendChild(g);
        },

        // ---------------- 下の欄（タブ） ----------------
        renderPanel(full) {
            const s = this.s, P = this.el.panel;
            this.el.tabs.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.t === this.tab));
            const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
            const pj = PRES.findIndex(x => x.tab === this.tab);
            if (pj >= 0) { this.layerPanel(P, mk, pj, full); return; }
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
                let shownLocked = false; const am = this.allMult();
                P.querySelectorAll('.if-item').forEach((b, i) => {
                    const p = PRODUCERS[i], n = this.buyN || Math.max(1, this.maxBuy(i)), c = this.cost(i, n);
                    const locked = s.owned[i] === 0 && i > 0 && s.owned[i - 1] === 0;
                    b.hidden = locked && shownLocked; if (locked) shownLocked = true;
                    b.classList.toggle('poor', bCmp(s.rice, c) < 0);
                    const t = b.querySelector('.if-item-text'); t.innerHTML = '';
                    t.append(mk('b', '', locked ? '？？？' : p.name), document.createElement('br'), mk('span', 'if-item-desc', locked ? 'まだ見ぬ働き手' : p.desc), document.createElement('br'),
                        mk('span', 'if-item-cost', `🌾${fmt(c)}（×${n}）・1人 ${fmt(p.rps * this.prodMult(i) * am)}/秒`));
                    b.querySelector('.if-owned').textContent = fmt(s.owned[i]);
                });
            } else if (this.tab === 'ups') {
                const ups = this.upgrades(), key = ups.map(u => u.id + '@' + String(u.cost)).join(',') + NUMF + this.towerLv();
                if (full || key !== this._upKey) {
                    this._upKey = key; P.innerHTML = '';
                    if ((s.bestL || 0) >= 250) P.appendChild(mk('div', 'if-sub', `🗼 米の塔 ${this.towerLv()}段: 生産・タップ ×${fmt(Math.round(this.towerMult() * 10) / 10)}（お米を一度に 🌾${fmt(this.towerNext())} 持つと、次の段）`));
                    const g = mk('div', 'if-ups');
                    ups.forEach(u => { const b = mk('button', 'if-up' + (u.ic ? ' if-rup' : '')); b.dataset.up = u.id; const ic = u.icon && this.iconURL(u.icon); if (ic) { const im = document.createElement('img'); im.src = ic; b.appendChild(im); } else b.appendChild(mk('span', 'if-up-ic', u.ic || (u.id === 'click' ? '👆' : '🏗'))); const tx = mk('div', 'if-up-text'); tx.append(mk('b', '', u.name), mk('span', '', u.desc), mk('span', 'if-item-cost', `🌾${fmt(u.cost)}`)); b.appendChild(tx); g.appendChild(b); });
                    P.appendChild(g);
                }
                P.querySelectorAll('.if-up').forEach((b, k) => { const u = ups[k]; if (u) b.classList.toggle('poor', bCmp(s.rice, u.cost) < 0); });
            } else if (this.tab === 'tree') {
                const stars = this.leaves(), key = [stars, treeCount(), Math.floor((s.sand || 0) / 60), s.evPick || '', NUMF].join(':');
                if (full || key !== this._treeKey) {
                    this._treeKey = key; P.innerHTML = '';
                    const fins = roadsDone(), w = leafW();
                    P.appendChild(mk('div', 'if-sub', `🍀 スキル（今 🍀${fmt(stars)}・これまで 🍀${fmt(w.earned)}・実績を全部とると 🍀${fmt(LEAF_ALL)}）。6つの道のうち、👑 まで行けるのは ${ROAD_MAX}つだけ（今 ${fins}/${ROAD_MAX}）。👑 の先は、どの道も30こ目まで続く`));
                    const bar = mk('div', 'if-chips');
                    const rs = mk('button', 'if-chip on', '🔄 振り直す（🍀を全部もどす）'); rs.id = 'if-btn-respec'; bar.appendChild(rs);
                    if (this.tree('t_sand')) { const sb = mk('button', 'if-chip' + ((s.sand || 0) >= 3600 ? ' on' : ''), `⏳ 時の砂 ${this.dur(s.sand || 0)}（1時間分を使う）`); sb.id = 'if-btn-sand'; bar.appendChild(sb); }
                    P.appendChild(bar);
                    if (this.tree('f_pick')) {
                        const pk = mk('div', 'if-chips'); pk.appendChild(mk('b', 'if-chips-t', '🎯 起きるイベント（えらんだものが起きる）'));
                        [['', '🎲 おまかせ']].concat(EVENTS.map(e => [e.id, `${e.icon} ${e.name}`])).forEach(([id, t]) => { const b = mk('button', 'if-chip' + ((s.evPick || '') === id ? ' on' : ''), t); b.dataset.evpick = id; pk.appendChild(b); });
                        P.appendChild(pk);
                    }
                    const wrap = mk('div', 'if-tree-wrap'), cols = TREE_W, rows = TREE_H; wrap.style.aspectRatio = `${cols} / ${rows * (window.innerWidth < 560 ? 1.75 : 1.3)}`;
                    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('class', 'if-tree-lines'); svg.setAttribute('viewBox', `0 0 ${cols * 100} ${rows * 100}`); svg.setAttribute('preserveAspectRatio', 'none');
                    STREE.forEach(n => n.req.forEach(r => { const a = nodeOf(r); const l = document.createElementNS('http://www.w3.org/2000/svg', 'line'); l.setAttribute('x1', (a.x + 0.5) * 100); l.setAttribute('y1', (a.y + 0.5) * 100); l.setAttribute('x2', (n.x + 0.5) * 100); l.setAttribute('y2', (n.y + 0.5) * 100); l.setAttribute('class', this.tree(a.id) && this.tree(n.id) ? 'on' : this.tree(a.id) ? 'next' : ''); svg.appendChild(l); }));
                    wrap.appendChild(svg);
                    STREE.forEach(n => {
                        const got = this.tree(n.id), can = this.treeCan(n), capped = n.fin && !got && fins >= ROAD_MAX;
                        const R = n.road && ROADS.find(r => r.id === n.road);
                        const b = mk('button', 'if-tnode' + (n.sp ? ' sp' : '') + (got ? ' got' : can ? (stars >= n.cost ? ' can' : ' poor') : ' lock'));
                        b.dataset.tree = n.id; b.style.left = ((n.x + 0.5) / cols * 100) + '%'; b.style.top = ((n.y + 0.5) / rows * 100) + '%';
                        const desc = n.desc + (capped ? `（道の最後は${ROAD_MAX}つまで）` : '');
                        b.title = `${R ? R.icon + ' ' + R.name + ': ' : ''}${n.name}: ${desc}`;
                        b.append(mk('span', 'if-tnode-ic', n.icon), mk('b', '', n.name), mk('span', 'if-tnode-d', desc), mk('span', 'if-item-cost', got ? '✅' : `🍀${fmt(n.cost)}`));
                        if (n.ext) { b.classList.add('ext'); b.append(mk('span', 'if-tnode-n', `${n.k + 1}/${ROAD_LEN}`)); if (!this.tree(STREE.find(q => q.fin && q.road === n.road).id)) b.title += '（👑 を覚えると進める）'; }
                        wrap.appendChild(b);
                    });
                    P.appendChild(wrap);
                }
            } else if (this.tab === 'lab') {
                const key = JSON.stringify([s.res, this.activeRes().map(c => c.id), s.resProg, this.resSlots(), NUMF]);
                if (full || key !== this._labKey) {
                    this._labKey = key; P.innerHTML = '';
                    P.appendChild(mk('div', 'if-sub', `🧪 研究所（20こ・どれも Lv${RES_MAX} まで・${this.resSlots() > 1 ? `${this.resSlots()}つ同時に` : '1つずつ'}。時間がたつと終わる・閉じていても進む・中断しても進んだ分は取っておく）${this.labSpeed() > 1 ? `・速さ ×${fmt(this.labSpeed())}` : ''}${this.tree('sp_labq') ? '・📋 終わると次を自動で' : ''}${this.tree('a_res') ? '・🤖 空いたら自動で始める' : ''}`));
                    if (s.resCur) { const pb = mk('button', 'if-respause', this.activeRes().length > 1 ? '⏸ 研究を全部中断する' : '⏸ 今の研究を中断する'); pb.id = 'if-btn-respause'; P.appendChild(pb); }
                    const g = mk('div', 'if-labs');
                    RESEARCH.forEach(r => {
                        const lv = this.resLv(r.id), max = lv >= r.max, cur = this.activeRes().some(c => c.id === r.id), full = this.activeRes().length >= this.resSlots();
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
                const key = JSON.stringify(s.auto) + [s.rebirths, s.tenchis, s.souseis, s.cosmos, s.dims, s.sings, s.lastReb, s.lastTen, s.lastSou, s.lastCos, s.lastDim, s.lastSing].join(',') + ['a_cos', 'a_dim', 'a_sing', 'a_fast'].map(k => this.tree(k) ? 1 : 0).join('') + s.owned.map(n => n > 0 ? 1 : 0).join('') + NUMF;
                if (full || key !== this._autoKey) {
                    this._autoKey = key; P.innerHTML = '';
                    P.appendChild(mk('div', 'if-sub', `🤖 自動化（転生の回数などで使えるようになる・ずっと続く）${this.tree('a_fast') ? '・⚡ 速い自動化' : ''}`));
                    const g = mk('div', 'if-autos');
                    const T0 = this.hi(0);
                    const rows = [['buy', '👥 働き手を自動で雇う', '高い働き手から、買えるだけ雇う（下の「くわしい設定」で選べる）', T0 || s.rebirths >= 1, '転生1回'], ['ups', '⬆ 強化を自動で買う', '買える強化（♾ 何回でも買える強化もふくむ）を安いものから買う（下の「くわしい設定」で選べる）', T0 || s.rebirths >= 2, '転生2回']];
                    const needT = ['転生5回', '創世1回', '新宇宙1回', '🍀 スキル「自動の新宇宙」', '🍀 スキル「自動の次元越え」', '🍀 スキル「自動の特異点」'];
                    PRES.forEach((Pj, j) => {
                        if (j >= 4 && !this.unlocked(Pj.tab)) return;
                        const D = LAYERS[Pj.T], pk = Pj.auto + 'P', last = s[Pj.last], pc = this.autoPct(pk);
                        rows.push([Pj.auto, `${Pj.icon} 自動で${Pj.name}`, last ? `前回（${D.icon}${fmt(last)}）の ${pc}%（${D.icon}${fmt(Math.ceil(last * pc / 100))}）以上もらえるとき、自動で${Pj.name}` : `前回の ${pc}% 以上もらえるとき、自動で${Pj.name}（前回がないときは、今持っている${D.icon}の ${pc}% 以上で）`, this.autoUpOk(j), needT[j], pk]);
                    });
                    [['perk', 'S', this.perkAutoOk(), '転生8回'], ['eup', 'E', this.unlocked('tenchi'), '天地返しが使えるようになる'], ['sup', 'G', this.unlocked('sousei'), '創世が使えるようになる'], ['uup', 'U', this.unlocked('cosmos'), '新宇宙が使えるようになる'], ['dup', 'D', this.unlocked('dim'), ''], ['lup', 'L', this.unlocked('sing'), '']].forEach(([k, T, ok, need]) => {
                        if (!ok && !need) return;
                        rows.push([k, `${LAYERS[T].icon} ${LAYERS[T].name}の強化を自動で買う`, `${LAYERS[T].name}で、強化20こを安いものから買う（下の「くわしい設定」で選べる）`, ok, need]);
                    });
                    rows.forEach(([k, name, desc, ok, need, pk]) => {
                        const r = mk('div', 'if-auto' + (ok ? '' : ' poor'));
                        const tx = mk('div', 'if-up-text'); tx.append(mk('b', '', name), mk('span', '', ok ? desc : `🔒 ${need}で使える`));
                        r.appendChild(tx);
                        if (pk && ok) { const nb = mk('div', 'if-rebn'); [['-1', '−'], ['1', '+']].forEach(([m, t]) => { const x = mk('button', '', t); x.dataset.pct = pk + ':' + m; nb.appendChild(x); }); nb.insertBefore(mk('b', '', `${this.autoPct(pk)}%`), nb.lastChild); r.appendChild(nb); }
                        if (ok) { const sw = mk('button', 'if-switch' + (s.auto[k] ? ' on' : ''), s.auto[k] ? 'ON' : 'OFF'); sw.dataset.auto = k; r.appendChild(sw); }
                        g.appendChild(r);
                    });
                    P.appendChild(g);
                    // くわしい設定: 何を買って、何を買わないか
                    if (T0 || s.rebirths >= 1) {
                        P.appendChild(mk('div', 'if-sub', '⚙ くわしい設定（押して ON / OFF。OFF のものは自動で買わない）'));
                        const chip = (label, on, attr, v) => { const b = mk('button', 'if-chip' + (on ? ' on' : ''), (on ? '✅ ' : '⛔ ') + label); b.dataset[attr] = v; return b; };
                        const w = mk('div', 'if-chips'); w.appendChild(mk('b', 'if-chips-t', '👥 雇う働き手'));
                        PRODUCERS.forEach((p, i) => { if (i === 0 || s.owned[i] > 0 || s.owned[i - 1] > 0) w.appendChild(chip(p.name, !s.auto.skipW[i], 'skipw', i)); });
                        const u = mk('div', 'if-chips'); u.appendChild(mk('b', 'if-chips-t', '⬆ 買う強化'));
                        u.append(chip('タップの力アップ', !s.auto.skipU.click, 'skipu', 'click'), chip('農園ぜんたいの強化（肥料・用水路・精米機・黄金の鎌）', !s.auto.skipU.g, 'skipu', 'g'), chip('♾ 何回でも買える強化', !s.auto.skipU.rup, 'skipu', 'rup'));
                        PRODUCERS.forEach((p, i) => { if (s.owned[i] > 0) u.appendChild(chip(`${p.name} ×2`, !s.auto.skipU['w' + i], 'skipu', 'w' + i)); });
                        P.append(w, u);
                        [['S', this.perkAutoOk()], ['E', this.unlocked('tenchi')], ['G', this.unlocked('sousei')], ['U', this.unlocked('cosmos')], ['D', this.unlocked('dim')], ['L', this.unlocked('sing')]].forEach(([T, ok]) => {
                            if (!ok) return;
                            const c = mk('div', 'if-chips'); c.appendChild(mk('b', 'if-chips-t', `${LAYERS[T].icon} 自動で買う${LAYERS[T].name}の強化`));
                            LAYERS[T].items.forEach(x => c.appendChild(chip(x.name, !s.auto.skipP[T + ':' + x.id], 'skipp', T + ':' + x.id)));
                            P.appendChild(c);
                        });
                    }
                }
            } else if (this.tab === 'chal') {
                const key = JSON.stringify([s.chals, s.chal, this.unlocked('tenchi'), this.unlocked('sousei'), NUMF]);
                if (full || key !== this._chalKey) {
                    this._chalKey = key; P.innerHTML = '';
                    P.appendChild(mk('div', 'if-sub', `🏆 チャレンジ ${Object.keys(s.chals).length}/${CHALLENGES.length}（今の農園は取っておかれ、終わるともどる・${this.tree('k_chal') ? '🏆 挑戦のキメラ: チャレンジ中もシークレットキメラが来る' : 'チャレンジ中はシークレットキメラが来ない'}）`));
                    if (s.chal) { const q = mk('button', 'bg-big if-chalquit', '🚪 チャレンジをやめる'); q.id = 'if-btn-chalquit'; P.appendChild(q); }
                    [['r', '🌱 転生のチャレンジ（この回のお米）', true], ['t', '🌌 天地返しのチャレンジ（種もみ・種もみの強化も最初から）', this.unlocked('tenchi')], ['s', '🌠 創世のチャレンジ（黄金の稲穂・黄金の強化も最初から）', this.unlocked('sousei')]].forEach(([tier, title, open]) => {
                        const list = CHALLENGES.filter(c => (c.tier || 'r') === tier), n = list.filter(c => s.chals[c.id]).length;
                        P.appendChild(mk('div', 'if-sub if-chal-tier', `${title}　${n}/${list.length}${open ? '' : '　🔒 ' + (tier === 't' ? '天地返しが使えると開く' : '創世が使えると開く')}`));
                        if (!open) return;
                        const g = mk('div', 'if-chals');
                        list.forEach(c => {
                            const got = !!s.chals[c.id], cur = s.chal === c.id;
                            const b = mk('button', 'if-chal' + (got ? ' got' : '') + (cur ? ' cur' : '') + (s.chal && !cur ? ' poor' : '')); if (!s.chal) b.dataset.chal = c.id;
                            const tx = mk('div', 'if-up-text');
                            tx.append(mk('b', '', `${got ? '✅' : cur ? '▶' : '🏆'} ${c.name}`), mk('span', '', `しばり: ${c.rule}`), mk('span', '', `めあて: ${tier === 'r' ? '🌾' + fmt(c.goal) : tier === 't' ? `🌱種もみ ${fmt(c.goal)}` : `🌾黄金の稲穂 ${fmt(c.goal)}`}${c.limit ? `（${Math.round(c.limit / 60)}分以内）` : ''}`), mk('span', 'if-item-cost', `ごほうび: ${c.reward}`));
                            b.appendChild(tx); g.appendChild(b);
                        });
                        P.appendChild(g);
                    });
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
                const rows = [['お米（これまでの合計）', fmt(s.allTime)], ['お米（この回）', fmt(s.total)], ['1秒に', fmt(this.rps())], ['タップ1回', fmt(this.clickPower())], ['生産の倍率', `×${fmt(this.allMult())}（おさえる前 ×${fmt(this.allMultRaw())}）`], ['自動タップ', `1秒に ${fmt(this.autoTapRate())}回`], ['タップした回数', fmt(s.clicks)], ['働き手', `${fmt(totalOwned(s))}人`], ['シークレットキメラ', `${fmt(s.golden || 0)}回つかまえた`], ['遊んだ時間', `${Math.floor((s.played || 0) / 3600)}時間${Math.floor((s.played || 0) % 3600 / 60)}分`]];
                PRES.forEach(Pj => { const D = LAYERS[Pj.T]; if (Pj.T !== 'S' && !s[Pj.cnt] && !this.unlocked(Pj.tab)) return; rows.push([`${Pj.icon} ${Pj.name}`, `${fmt(s[Pj.cnt] || 0)}回`], [`${D.icon} ${D.name}（これまで）`, fmt(s[D.all] || 0)]); });
                rows.push(['🧪 研究のLv', fmt(resTotal(s))], ['⬆ 何回でも買える強化', `Lv ${fmt(rupTotal(s))}`], ['🍀 覚えたスキル', `${treeCount()} / ${STREE.length}（道の最後 ${roadsDone()}/${ROAD_MAX}）`], ['🌙 閉じている間', `最大 ${this.awayCapH()}時間・ふだんの ${Math.round(this.awayEff() * 100)}% の速さ${this.rates() ? '' : '（種もみ などの速さは、はかっているところ）'}`], ['🍀 実りの葉', `${fmt(leafW().n)}（これまで ${fmt(leafW().earned)}）`], ['🗼 米の塔', `${this.towerLv()}段（生産・タップ ×${fmt(Math.round(this.towerMult() * 10) / 10)}）・一度に持ったお米の最高 🌾${fmt(fromL(s.bestL || 0))}`]);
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
            x.globalAlpha = 1; x.textAlign = 'center'; x.font = 'bold 18px "DotGothic16", sans-serif';
            for (const f of this.floats || []) { x.globalAlpha = Math.min(1, f.life * 2); x.lineWidth = 3; x.strokeStyle = 'rgba(0,0,0,0.6)'; x.fillStyle = '#fff3b0'; x.fillText(f.text, f.x, f.y); }
            x.globalAlpha = 1;
        }
    };
    IF.ACH_LIST = ACH;
    IF.B = { Big, isBig, lg, fromL, add: bAdd, sub: bSub, mul: bMul, cmp: bCmp, revive: bRevive, fmt }; // 🔢 大きな数（テスト・debug 用）
    IF.LEAF_TIER = LEAF_TIER;
    IF.DATA = { EXT_NODES, ROAD_LEN, SKY, STARS, PLANETS, RESO, UQ, PRODUCERS, STREE, ROADS, LAYERS, INF: LAYERS, ORDER, PRES, RESEARCH, RUPS, LEAF_ALL, ROOT_COST, ROAD_COST, ROAD_MAX, CHALLENGES, EVENTS, KIND }; // 🛠 テスト・バランス調べ用
    IF.achUnlocked = function () { if (!this.s) this.load(); return this.s.ach || {}; };
    window.IdleFarm = IF;
})();
