// =====================================================================
// 🏕 いなむ～（2026-12-02 その2: 作り直し）: 広いマップで、人を守るサンドボックス（2026-12-07 まで コアを守る）
//   - 2026-12-07「マップを 広く・コアを なくして 夜は 人を おそう（人を 守る）」: マップ 144×144・💎コア → 🚩旗（司令官が いる・100こ しまえる・こわされない）。
//     👾は 外に いる 人を ねらう（家の中で 寝ている 人は 安全・家は こわしに 来る）。夜は 家の 寝床が ある人は 家へ 走って 帰り、ない人は 旗の まわりに 集まる。みんな たおれたら 終わり
//   - マップ 96×96マス（1マス 16px）。木・しげみ・岩・石炭・鉄・金・魔石の岩・水。とりきると 切り株・がれき が残り、何日かでもどる
//   - 🚩旗（1マス・中の 名前は core）にはアイテムを100こまで、🧰収納箱は50こ、もっと大きい入れものもある。となりのマスに立てないと出し入れできない
//   - 人はアイテムを持って運ぶ: 建てる・作る・研究するときも、しまってあるところから取り出して、その場所へ運んで使う
//   - 採取・採掘: 1回たたくと「力」ぶんアイテムがとれる（木は10・岩は10…。木の道具は力1）。道具が強いほど早い・かたい岩は強いつるはしがいる
//   - 人を押すと: 役わり・指示（📍移動・⛏これをとる・📦運ぶ・🛏休憩）・装備（武器・斧・つるはし・鞄・防具・靴）・持ちもの
//   - 2026-12-04: 人を選んだまま マップを押すだけで指示できる（🌲木・🪨岩 → とる／地面 → 行く）。選んだ人の行き先は線で出る
//   - 🛏 休憩（2026-12-04 に「寝る」から変更）: いつでもできる。寝床があれば寝床で早く、なければその場でゆっくり回復。満タンになると仕事にもどる
//     （2026-12-05: 夜でも満タンになったら出てくる。前は夜に家の中で「休憩」の指示だと朝まで出てこなかった）。🩹 自動で休憩: 体力が ○% 以下になった人は、満タンまで休む（st.restPct・はじめは30%）
//   - 💰 アイテムを売ったお金で人を雇う（雇うほど高い）。夜は👾が人をおそいに来る。みんな たおれたら終わり
//   座標: マス（x, y）。人・モンスターは小数のマス座標。保存は inamu_colony（ver 2。前の形のデータは使わない・マスは base64・15秒ごとと、ページを離れるときに自動で保存）
// =====================================================================
(function () {
    'use strict';
    const N = 144, TS = 16, VER = 3; // 2026-12-07 96 → 144・VER 3（前の 保存は つかわない）
    const RS = 1.25; // 🎨 マップの絵のこまかさ（1マス 20px で描いて、ちぢめて出す・2026-12-07 広く したので 1.5 → 1.25）
    const DAY = 165, NIGHT = 105; // 2026-12-03: 昼と夜を1.5倍に（前は 110・70）
    const SAVE_KEY = 'inamu_colony', BEST_KEY = 'inamu_colony_best';
    const MIND_KEY = 'inamu_colony_mind'; // 🧠 みんなの 頭の良さと しつけ（2026-12-06）: コアが こわされても 次の 回へ ひきつぐ { iq, brain }
    const FORE = 30; // 🌙 夜の何秒前に 知らせるか
    const BELT_MAX = 30; // 🏭 運び道の数
    const AUTOSAVE = 15; // 💾 何秒ごとに自動で保存するか
    // 💾 マス（Uint8Array）を短い文字にする（保存が小さくなり、アカウントにも入る）
    const b64 = a => { a = a instanceof Uint8Array ? a : Uint8Array.from(a); let s = ''; for (let i = 0; i < a.length; i += 8192) s += String.fromCharCode.apply(null, a.subarray(i, i + 8192)); return btoa(s); };
    const unb64 = v => { if (typeof v !== 'string') return Uint8Array.from(v || []); try { const s = atob(v), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a; } catch (e) { return new Uint8Array(0); } };
    const T_GRASS = 0, T_DIRT = 1, T_WATER = 2, T_SAND = 3, T_ROAD = 4; // 🛤 道（2026-12-07: 人が よく 通る マスが 道に なる・歩くのが はやい）
    const ROAD_AT = 28; // 🛤 何回 通ったら 道に なるか（朝ごとに 6わりに へる）
    // マスの上のもの（5〜7 は残骸＝歩ける）
    const O_TREE = 1, O_BUSH = 2, O_ROCK = 3, O_IRON = 4, O_BUSH0 = 5, O_STUMP = 6, O_RUBBLE = 7, O_COAL = 8, O_GOLD = 9, O_CRYS = 10;
    // ⛰ 鉱脈（2026-12-03）: 中心から遠いところに、まれに 2×2 マス。たくさんとれて、とりきっても日がたつと もどる
    const O_VSTONE = 11, O_VCOAL = 12, O_VIRON = 13, O_VGOLD = 14, O_VCRYS = 15, O_VEIN0 = 16;
    const O_SPROUT = 17; // 🌱 植えた苗（2026-12-06）: 歩ける・日が たつと 木に なる（st.regrow）
    const NODE = {
        [O_TREE]: { name: '木', ic: '🌲', res: 'wood', hp: 10, tool: 'axe', tier: 0, rem: O_STUMP, days: 2 },
        [O_BUSH]: { name: 'しげみ', ic: '🌿', res: 'fiber', hp: 5, tool: 'axe', tier: 0, rem: O_BUSH0, days: 1 },
        // 岩・鉱石は、とりきるとなくなる（もどらない・2026-12-03）
        [O_ROCK]: { name: '岩', ic: '🪨', res: 'stone', hp: 10, tool: 'pick', tier: 0, rem: 0, days: 0 },
        [O_COAL]: { name: '石炭の岩', ic: '⚫', res: 'coal', hp: 10, tool: 'pick', tier: 0, rem: 0, days: 0 },
        [O_IRON]: { name: '鉄の岩', ic: '🟤', res: 'ironore', hp: 12, tool: 'pick', tier: 2, rem: 0, days: 0 },
        [O_GOLD]: { name: '金の岩', ic: '🔶', res: 'goldore', hp: 14, tool: 'pick', tier: 3, rem: 0, days: 0 },
        [O_CRYS]: { name: '魔石の岩', ic: '💎', res: 'crystal', hp: 16, tool: 'pick', tier: 4, rem: 0, days: 0 },
        // ⛰ 鉱脈: 1マス 60〜40こ（4マスで 240〜160こ）。とりきると「かれた鉱脈」になり、何日かでもどる
        [O_VSTONE]: { name: '石の鉱脈', ic: '⛰', res: 'stone', hp: 60, tool: 'pick', tier: 0, rem: O_VEIN0, days: 2, vein: true },
        [O_VCOAL]: { name: '石炭の鉱脈', ic: '⛰', res: 'coal', hp: 60, tool: 'pick', tier: 0, rem: O_VEIN0, days: 2, vein: true },
        [O_VIRON]: { name: '鉄の鉱脈', ic: '⛰', res: 'ironore', hp: 55, tool: 'pick', tier: 2, rem: O_VEIN0, days: 3, vein: true },
        [O_VGOLD]: { name: '金の鉱脈', ic: '⛰', res: 'goldore', hp: 50, tool: 'pick', tier: 3, rem: O_VEIN0, days: 4, vein: true },
        [O_VCRYS]: { name: '魔石の鉱脈', ic: '⛰', res: 'crystal', hp: 40, tool: 'pick', tier: 4, rem: O_VEIN0, days: 5, vein: true }
    };
    // 🔧 製造の材料が たりないとき、どこで とれるか（2026-12-05）。木・しげみ・岩・鉱脈
    const RAW = {}; for (const o in NODE) (RAW[NODE[o].res] = RAW[NODE[o].res] || []).push(+o);
    // 🧠 頭の良さ（2026-12-05）: 経験 → Lv0〜10。指示を見て学ぶ・夜をこえる・考えて動くと ふえる
    // 💡 光の広さ（2026-12-05 広げた）: 建物の light × LIGHT_K・起きている人は PPL_LIGHT マス
    const LIGHT_K = 1.5, PPL_LIGHT = 2.2;
    const SELF_BUILD = false; // 🧠 人が 自分で 考えて 建てる（おぼえた形・設計図）。2026-12-06「人に 建築を できないように」→ やめた（autoBuild は よばない・しつけの 画面にも 出さない）。もどすときは true
    const IQ_LV = [0, 8, 25, 50, 90, 140, 210, 300, 420, 570, 760, 1000, 1300, 1700, 2200, 2800]; // 2026-12-06: みんなで 1つ・ひきつぐので Lv15 まで
    const DIRJ = ['東', '南東', '南', '南西', '西', '北西', '北', '北東']; // 🧠 コアから 見た 向き（octOf の じゅん）
    const LEARN_K = new Set(['gather', 'repair', 'attack', 'haul', 'clear']);
    const REMNANT = { [O_STUMP]: '切り株', [O_RUBBLE]: 'がれき', [O_BUSH0]: 'かれたしげみ', [O_VEIN0]: 'かれた鉱脈' };
    const CLEARABLE = new Set([O_STUMP, O_RUBBLE, O_BUSH0]); // 🧹 押すと人がかたづける（かたづけると、もうもどらない）。かれた鉱脈はもどるので、かたづけない
    // 通れないのは 岩・鉱石・鉱脈と 水（木・しげみは通りぬけられる・水は 2026-12-05 から わたれない）
    const solidObj = o => o === O_ROCK || o === O_IRON || o === O_COAL || o === O_GOLD || o === O_CRYS || (o >= O_VSTONE && o <= O_VCRYS);
    const ROCKY = new Set([O_ROCK, O_IRON, O_COAL, O_GOLD, O_CRYS]);
    // ---------------- アイテム（p: 売る値段・slot: 装備の場所・t: 強さの順） ----------------
    const I = {
        wood: { n: '木材', ic: '🪵', p: 2 }, stone: { n: '石', ic: '🪨', p: 2 }, fiber: { n: '繊維', ic: '🧵', p: 2 }, coal: { n: '石炭', ic: '⚫', p: 3 },
        ironore: { n: '鉄鉱石', ic: '🟤', p: 4 }, goldore: { n: '金鉱石', ic: '🔶', p: 8 }, crystal: { n: '魔石', ic: '💎', p: 20 },
        plank: { n: '板', ic: '🟧', p: 5 }, brick: { n: 'レンガ', ic: '🧱', p: 5 }, cloth: { n: '布', ic: '🧶', p: 7 }, iron: { n: '鉄', ic: '🔩', p: 12 }, gold: { n: '金', ic: '🪙', p: 25 }, steel: { n: '鋼', ic: '🔷', p: 30 },
        gel: { n: 'スライムゼリー', ic: '🫧', p: 4 }, fang: { n: '牙', ic: '🦷', p: 6 }, sapling: { n: '苗', ic: '🌱', p: 3 }, veg: { n: '野菜', ic: '🥕', p: 3 }, egg: { n: '卵', ic: '🥚', p: 4 }, fish: { n: '魚', ic: '🐟', p: 5 }, meal: { n: 'ごはん', ic: '🍲', p: 8 }, feast: { n: 'ごちそう', ic: '🍱', p: 40 }, // 🌱 木を 切ると ときどき 落ちる・🔨 で 植える
        // 武器（atk: 攻撃・rng: とどく）
        wsword: { n: '木の剣', ic: '🗡', slot: 'weapon', atk: 3, p: 3, t: 1 }, ssword: { n: '石の剣', ic: '🗡', slot: 'weapon', atk: 5, p: 8, t: 2 }, isword: { n: '鉄の剣', ic: '🗡', slot: 'weapon', atk: 9, p: 30, t: 3 }, stsword: { n: '鋼の剣', ic: '🗡', slot: 'weapon', atk: 14, p: 80, t: 4 }, csword: { n: '魔石の剣', ic: '🗡', slot: 'weapon', atk: 22, p: 200, t: 5 },
        bow: { n: '弓', ic: '🏹', slot: 'weapon', atk: 4, rng: 4, p: 10, t: 2 }, ibow: { n: '鉄の弓', ic: '🏹', slot: 'weapon', atk: 8, rng: 4.5, p: 40, t: 3 }, cbow: { n: '魔石の弓', ic: '🏹', slot: 'weapon', atk: 15, rng: 5.5, p: 200, t: 5 },
        // 道具（pow: 1回でとれる数・tier: ほれる岩のかたさ）
        waxe: { n: '木の斧', ic: '🪓', slot: 'axe', pow: 1, p: 3, t: 1 }, saxe: { n: '石の斧', ic: '🪓', slot: 'axe', pow: 2, p: 8, t: 2 }, iaxe: { n: '鉄の斧', ic: '🪓', slot: 'axe', pow: 3, p: 30, t: 3 }, staxe: { n: '鋼の斧', ic: '🪓', slot: 'axe', pow: 5, p: 80, t: 4 }, caxe: { n: '魔石の斧', ic: '🪓', slot: 'axe', pow: 8, p: 200, t: 5 },
        wpick: { n: '木のつるはし', ic: '⛏', slot: 'pick', pow: 1, tier: 1, p: 3, t: 1 }, spick: { n: '石のつるはし', ic: '⛏', slot: 'pick', pow: 2, tier: 2, p: 8, t: 2 }, ipick: { n: '鉄のつるはし', ic: '⛏', slot: 'pick', pow: 3, tier: 3, p: 30, t: 3 }, stpick: { n: '鋼のつるはし', ic: '⛏', slot: 'pick', pow: 5, tier: 4, p: 80, t: 4 }, cpick: { n: '魔石のつるはし', ic: '⛏', slot: 'pick', pow: 8, tier: 5, p: 200, t: 5 },
        // 鞄（持てる数がふえる）・防具（HP）・靴（速さ）
        bagS: { n: '小さい鞄', ic: '🎒', slot: 'bag', bag: 5, p: 10, t: 1 }, bagM: { n: '普通の鞄', ic: '🎒', slot: 'bag', bag: 12, p: 30, t: 2 }, bagL: { n: '大きい鞄', ic: '🎒', slot: 'bag', bag: 25, p: 80, t: 3 },
        shirt: { n: '布の服', ic: '👕', slot: 'armor', hp: 20, p: 20, t: 1 }, iarmor: { n: '鉄のよろい', ic: '🛡', slot: 'armor', hp: 50, p: 60, t: 3 }, starmor: { n: '鋼のよろい', ic: '🛡', slot: 'armor', hp: 90, p: 150, t: 4 }, carmor: { n: '魔石のよろい', ic: '🛡', slot: 'armor', hp: 150, p: 300, t: 5 },
        boots: { n: '靴', ic: '👢', slot: 'boots', spd: 0.2, p: 15, t: 1 }, wboots: { n: '風の靴', ic: '👢', slot: 'boots', spd: 0.45, p: 150, t: 5 }
    };
    const SLOTS = [['weapon', '武器'], ['axe', '斧'], ['pick', 'つるはし'], ['bag', '鞄'], ['armor', '防具'], ['boots', '靴']];
    const BASE_CAP = 6, BASE_HP = 50;
    // ---------------- 建物（cat: 分類・floor: だれでも上を歩ける・door: 人だけ通れる・ほかは通れない） ----------------
    //   up: グレードアップ先・need: 研究・cap: しまえる数・beds: 寝床の数・prod: 作る場所
    const B = {
        core: { name: '旗', ic: '🚩', cost: {}, hp: 9999, work: 1, cap: 100, light: 7, desc: '司令官が いる 所・アイテムを 100こ しまえる・こわされない' }, // 2026-12-07 コア → 旗（中の 名前は core の まま）
        sapling: { cat: 'life', name: '苗を 植える', ic: '🌱', cost: { sapling: 1 }, hp: 5, work: 1, paint: true, floor: true, plant: true, desc: '1日で 木に なる' },
        wall: { cat: 'def', name: '木の壁', ic: '🧱', cost: { wood: 2 }, hp: 80, work: 2, paint: true, up: 'swall', desc: '敵を止める' },
        swall: { cat: 'def', name: '石の壁', ic: '🧱', cost: { stone: 3 }, hp: 220, work: 3, paint: true, up: 'bwall', desc: 'かたい壁' },
        bwall: { cat: 'def', name: 'レンガの壁', ic: '🧱', cost: { brick: 3 }, hp: 420, work: 3, paint: true, up: 'iwall', need: 'brick', desc: 'とてもかたい壁' },
        iwall: { cat: 'def', name: '鉄の壁', ic: '🧱', cost: { iron: 2, brick: 1 }, hp: 750, work: 4, paint: true, up: 'stwall', need: 'ironb', desc: '鉄でできた壁' },
        stwall: { cat: 'def', name: '鋼の壁', ic: '🧱', cost: { steel: 2 }, hp: 1300, work: 5, paint: true, need: 'steel', desc: 'いちばんかたい壁' },
        door: { cat: 'def', name: '木の扉', ic: '🚪', cost: { wood: 4 }, hp: 90, work: 3, door: true, up: 'idoor', desc: '人だけ通れる' },
        idoor: { cat: 'def', name: '鉄の扉', ic: '🚪', cost: { iron: 3, plank: 2 }, hp: 550, work: 4, door: true, need: 'ironb', desc: 'かたい扉' },
        trap: { cat: 'def', name: 'トゲの罠', ic: '💥', cost: { wood: 2, stone: 2 }, hp: 60, work: 3, floor: true, trap: 15, paint: true, up: 'itrap', desc: 'ふんだ敵にダメージ' },
        itrap: { cat: 'def', name: '鉄のトゲの罠', ic: '💥', cost: { iron: 2, stone: 2 }, hp: 160, work: 3, floor: true, trap: 35, paint: true, need: 'ironb', desc: '強い罠' },
        tower: { cat: 'def', name: '弓の塔', ic: '🏹', cost: { wood: 10, stone: 6 }, hp: 150, work: 8, range: 5, dmg: 8, cd: 0.9, light: 1.6, up: 'itower', need: 'tower', desc: '近くの敵を自動でうつ' },
        itower: { cat: 'def', name: '鉄の弓の塔', ic: '🏹', cost: { iron: 6, plank: 4 }, hp: 320, work: 10, range: 5.5, dmg: 16, cd: 0.8, light: 1.8, up: 'ctower', need: 'itower', desc: 'もっと強くうつ' },
        ctower: { cat: 'def', name: '魔石の塔', ic: '💎', cost: { crystal: 4, steel: 3 }, hp: 600, work: 12, range: 6.5, dmg: 32, cd: 0.7, light: 2.5, need: 'magic', desc: '光の矢でうつ' },
        cannon: { cat: 'def', name: '大砲', ic: '💥', cost: { iron: 8, brick: 8 }, hp: 380, work: 12, range: 6.5, dmg: 30, cd: 2.4, splash: 1.4, light: 1.6, need: 'cannon', desc: 'まとめてふきとばす' },
        bed: { cat: 'life', name: '寝床', ic: '🛏', cost: { wood: 4, fiber: 2 }, hp: 40, work: 3, floor: true, beds: 1, up: 'bunk', desc: '1人が夜ねむれる' },
        bunk: { cat: 'life', name: '2段ベッド', ic: '🛏', cost: { plank: 4, cloth: 2 }, hp: 80, work: 4, floor: true, beds: 2, need: 'bunk', desc: '2人がねむれる' },
        house: { cat: 'life', name: '家', ic: '🏠', cost: { wood: 20, stone: 10 }, hp: 260, work: 12, w: 2, h: 2, door: true, beds: 4, light: 2, up: 'shouse', desc: '4人がねむれる・中は安全' },
        shouse: { cat: 'life', name: '石の家', ic: '🏠', cost: { brick: 20, plank: 10 }, hp: 700, work: 16, w: 2, h: 2, door: true, beds: 6, light: 2.4, need: 'brick', desc: '6人・とてもかたい' },
        torch: { cat: 'life', name: 'かがり火', ic: '🔥', cost: { wood: 2, coal: 1 }, hp: 30, work: 2, floor: true, light: 4, up: 'lamp', desc: '夜をてらす' },
        lamp: { cat: 'life', name: '街灯', ic: '💡', cost: { iron: 2, crystal: 1 }, hp: 120, work: 3, floor: true, light: 7.5, need: 'magic', desc: '広くてらす' },
        spring: { cat: 'life', name: '癒しの泉', ic: '⛲', cost: { crystal: 3, stone: 10 }, hp: 200, work: 8, floor: true, heal: 3, light: 2, need: 'magic', desc: 'まわり3マスの人のHPが回復' },
        box: { cat: 'store', name: '収納箱', ic: '🧰', cost: { wood: 6 }, hp: 80, work: 3, cap: 50, up: 'ibox', desc: 'アイテムを50こ' },
        ibox: { cat: 'store', name: '鉄の収納箱', ic: '🧰', cost: { iron: 3, plank: 4 }, hp: 260, work: 4, cap: 110, need: 'ironb', desc: 'アイテムを110こ' },
        ware: { cat: 'store', name: '倉庫', ic: '📦', cost: { plank: 20, brick: 10 }, hp: 500, work: 14, w: 2, h: 2, cap: 320, need: 'ware', desc: 'アイテムを320こ' },
        market: { cat: 'store', name: '市場', ic: '🏪', cost: { plank: 10, brick: 6 }, hp: 300, work: 12, w: 2, h: 2, sell: 1.5, need: 'ware', desc: '売る値段が1.5倍' },
        bench: { cat: 'prod', name: '作業台', ic: '🔨', cost: { wood: 8 }, hp: 100, work: 4, prod: true, desc: '石の道具・弓・小さい鞄' },
        saw: { cat: 'prod', name: '製材所', ic: '🪚', cost: { wood: 12, stone: 4 }, hp: 140, work: 6, prod: true, need: 'saw', desc: '木材 → 板' },
        kiln: { cat: 'prod', name: 'かまど', ic: '🏺', cost: { stone: 14 }, hp: 160, work: 6, prod: true, light: 1.5, need: 'kiln', desc: 'レンガ・木炭' },
        loom: { cat: 'prod', name: '機織り機', ic: '🧶', cost: { wood: 10, fiber: 6 }, hp: 100, work: 6, prod: true, need: 'loom', desc: '布・服・鞄・靴' },
        furn: { cat: 'prod', name: '溶鉱炉', ic: '🔥', cost: { stone: 20, brick: 8 }, hp: 300, work: 12, w: 2, h: 2, prod: true, light: 2, need: 'furnace', desc: '鉄・金・鋼' },
        anvil: { cat: 'prod', name: '鍛冶場', ic: '⚒', cost: { stone: 10, iron: 6 }, hp: 300, work: 12, w: 2, h: 2, prod: true, need: 'anvil', desc: '鉄と鋼の道具・武器・よろい' },
        magic: { cat: 'prod', name: '魔法の工房', ic: '💎', cost: { gold: 4, crystal: 4, brick: 10 }, hp: 400, work: 16, w: 2, h: 2, prod: true, light: 2.5, need: 'magic', desc: '魔石の道具・武器・よろい・靴' },
        // 🍲 食べもの（2026-12-08）: 畑・釣り場・鶏小屋 → 台所で料理 → 夕方に食べると、次の日まで元気（workMul）。やぐらとごちそうでお祭り
        field: { cat: 'food', name: '畑', ic: '🥕', cost: { wood: 1, fiber: 1 }, hp: 30, work: 2, paint: true, floor: true, crop: true, need: 'farm', desc: '1日で野菜が育つ。雨の日は早い' },
        coop: { cat: 'food', name: '鶏小屋', ic: '🐔', cost: { wood: 14, fiber: 8 }, hp: 160, work: 8, w: 2, h: 2, eggs: 3, need: 'farm', desc: '毎朝、卵が3こ' },
        dock: { cat: 'food', name: '釣り場', ic: '🎣', cost: { wood: 8 }, hp: 120, work: 5, floor: true, shore: true, need: 'fish', desc: '水のとなりに置く。1人ずつ釣る' },
        kitchen: { cat: 'food', name: '台所', ic: '🍲', cost: { wood: 8, stone: 10 }, hp: 160, work: 8, prod: true, light: 1.5, need: 'cook', desc: '人数分のごはんを自分で作る' },
        stage: { cat: 'food', name: 'やぐら', ic: '🎪', cost: { plank: 12, cloth: 4 }, hp: 300, work: 12, w: 2, h: 2, light: 3, need: 'fest', desc: 'ごちそうがあると、3日に1回、夕方にお祭り' },
        // 👑 記念の建物（2026-12-08）: 材料はいらない。置くときに💰を払う。人が30人の都で開く。ch: にぎわい・chN: にぎわいに数える数
        flower: { cat: 'city', name: '花壇', ic: '🌷', cost: {}, coin: 150, hp: 200, work: 4, floor: true, ch: 1, chN: 10, desc: '町を花でかざる' },
        statue: { cat: 'city', name: '石像', ic: '🗿', cost: {}, coin: 600, hp: 1500, work: 12, ch: 3, chN: 5, desc: '司令官の石像' },
        fount: { cat: 'city', name: '噴水', ic: '⛲', cost: {}, coin: 1500, hp: 2500, work: 20, w: 2, h: 2, light: 3, ch: 5, chN: 3, desc: '水がふき上がる広場' },
        bell: { cat: 'city', name: '鐘の塔', ic: '🔔', cost: {}, coin: 5000, hp: 4000, work: 40, w: 2, h: 2, light: 4, ch: 20, chN: 1, desc: '朝と夕方に鐘が鳴る' },
        palace: { cat: 'city', name: '黄金の城', ic: '🏰', cost: {}, coin: 20000, hp: 9000, work: 90, w: 3, h: 3, light: 6, ch: 40, chN: 1, desc: '都のしるし' },
        lab: { cat: 'prod', name: '研究所', ic: '🧪', cost: { wood: 16, stone: 8 }, hp: 200, work: 12, w: 2, h: 2, light: 2, desc: '研究・おまかせの人が研究する' }
    };
    const CATS = [['def', '🛡 守り'], ['life', '🛏 くらし'], ['store', '🧰 しまう'], ['prod', '🔨 作る'], ['food', '🍲 食べもの'], ['city', '👑 記念']];
    // ---------------- レシピ（at: 作る場所・in: 材料・out: できるもの・work: かかる仕事） ----------------
    const RC = [
        { id: 'saxe', at: 'bench', in: { wood: 2, stone: 3 }, out: { saxe: 1 }, work: 5 },
        { id: 'spick', at: 'bench', in: { wood: 2, stone: 3 }, out: { spick: 1 }, work: 5 },
        { id: 'ssword', at: 'bench', in: { wood: 2, stone: 4 }, out: { ssword: 1 }, work: 5 },
        { id: 'bow', at: 'bench', in: { wood: 4, fiber: 4 }, out: { bow: 1 }, work: 6 },
        { id: 'bagS', at: 'bench', in: { fiber: 8 }, out: { bagS: 1 }, work: 5 },
        { id: 'wsword', at: 'bench', in: { wood: 3 }, out: { wsword: 1 }, work: 3 },
        { id: 'waxe', at: 'bench', in: { wood: 3 }, out: { waxe: 1 }, work: 3 },
        { id: 'wpick', at: 'bench', in: { wood: 3 }, out: { wpick: 1 }, work: 3 },
        { id: 'plank', at: 'saw', in: { wood: 2 }, out: { plank: 1 }, work: 2 },
        { id: 'brick', at: 'kiln', in: { stone: 2, coal: 1 }, out: { brick: 2 }, work: 4 },
        { id: 'charcoal', at: 'kiln', in: { wood: 3 }, out: { coal: 1 }, work: 3 },
        { id: 'cloth', at: 'loom', in: { fiber: 3 }, out: { cloth: 1 }, work: 3 },
        { id: 'shirt', at: 'loom', in: { cloth: 4 }, out: { shirt: 1 }, work: 5 },
        { id: 'boots', at: 'loom', in: { cloth: 3, fiber: 2 }, out: { boots: 1 }, work: 5 },
        { id: 'bagM', at: 'loom', in: { cloth: 4, fiber: 2 }, out: { bagM: 1 }, work: 6 },
        { id: 'bagL', at: 'loom', in: { cloth: 8, gold: 1 }, out: { bagL: 1 }, work: 8, need: 'bagL' },
        { id: 'iron', at: 'furn', in: { ironore: 2, coal: 1 }, out: { iron: 1 }, work: 4 },
        { id: 'gold', at: 'furn', in: { goldore: 2, coal: 1 }, out: { gold: 1 }, work: 5 },
        { id: 'steel', at: 'furn', in: { iron: 2, coal: 2 }, out: { steel: 1 }, work: 7, need: 'steel' },
        { id: 'iaxe', at: 'anvil', in: { plank: 2, iron: 3 }, out: { iaxe: 1 }, work: 7 },
        { id: 'ipick', at: 'anvil', in: { plank: 2, iron: 3 }, out: { ipick: 1 }, work: 7 },
        { id: 'isword', at: 'anvil', in: { plank: 1, iron: 4 }, out: { isword: 1 }, work: 7 },
        { id: 'ibow', at: 'anvil', in: { plank: 3, iron: 2, fiber: 3 }, out: { ibow: 1 }, work: 7 },
        { id: 'iarmor', at: 'anvil', in: { iron: 8, cloth: 2 }, out: { iarmor: 1 }, work: 9 },
        { id: 'staxe', at: 'anvil', in: { plank: 2, steel: 3 }, out: { staxe: 1 }, work: 9, need: 'steel' },
        { id: 'stpick', at: 'anvil', in: { plank: 2, steel: 3 }, out: { stpick: 1 }, work: 9, need: 'steel' },
        { id: 'stsword', at: 'anvil', in: { plank: 1, steel: 4 }, out: { stsword: 1 }, work: 9, need: 'steel' },
        { id: 'starmor', at: 'anvil', in: { steel: 8, cloth: 2 }, out: { starmor: 1 }, work: 11, need: 'steel' },
        { id: 'cpick', at: 'magic', in: { crystal: 3, steel: 2 }, out: { cpick: 1 }, work: 10 },
        { id: 'caxe', at: 'magic', in: { crystal: 3, steel: 2 }, out: { caxe: 1 }, work: 10 },
        { id: 'csword', at: 'magic', in: { crystal: 3, gold: 2, steel: 2 }, out: { csword: 1 }, work: 12 },
        { id: 'cbow', at: 'magic', in: { crystal: 3, gold: 2, plank: 2 }, out: { cbow: 1 }, work: 12 },
        { id: 'carmor', at: 'magic', in: { crystal: 5, gold: 3, steel: 4 }, out: { carmor: 1 }, work: 14 },
        { id: 'wboots', at: 'magic', in: { crystal: 2, cloth: 3 }, out: { wboots: 1 }, work: 10 },
        { id: 'soup', at: 'kitchen', in: { veg: 2 }, out: { meal: 2 }, work: 3 },
        { id: 'grill', at: 'kitchen', in: { fish: 2 }, out: { meal: 3 }, work: 3 },
        { id: 'omelet', at: 'kitchen', in: { egg: 2, veg: 1 }, out: { meal: 4 }, work: 4 },
        { id: 'feast', at: 'kitchen', in: { veg: 4, fish: 2, egg: 3 }, out: { feast: 1 }, work: 10, need: 'fest' }
    ];
    // ---------------- 研究（cost を研究所に運んでから、研究の人が pts ぶん研究） ----------------
    const R = [
        { id: 'saw', name: '製材', ic: '🪚', pts: 25, cost: { wood: 10 }, desc: '製材所（板）' },
        { id: 'kiln', name: 'かまど', ic: '🏺', pts: 25, cost: { stone: 12 }, desc: 'かまど（レンガ・木炭）' },
        { id: 'loom', name: '機織り', ic: '🧶', pts: 30, cost: { fiber: 10 }, desc: '機織り機（布・服・鞄・靴）' },
        { id: 'farm', name: '農業', ic: '🥕', pts: 25, cost: { wood: 8, fiber: 8 }, desc: '畑・鶏小屋' },
        { id: 'fish', name: '釣り', ic: '🎣', pts: 25, cost: { wood: 10, fiber: 6 }, desc: '釣り場' },
        { id: 'cook', name: '料理', ic: '🍲', pts: 30, cost: { stone: 10, veg: 4 }, need: 'farm', desc: '台所。夕方にごはんを食べた人は、次の日まで仕事が1.15倍の速さ' },
        { id: 'fest', name: 'お祭り', ic: '🎪', pts: 60, cost: { cloth: 4, meal: 6 }, need: 'cook', desc: 'やぐら・ごちそう' },
        { id: 'tools', name: '作業のコツ', ic: '🪓', pts: 35, cost: { wood: 8, stone: 8 }, desc: '採取・採掘・建てる・作るのが 1.3倍の速さ' },
        { id: 'tower', name: '弓の塔', ic: '🏹', pts: 40, cost: { plank: 6, stone: 6 }, need: 'saw', desc: '弓の塔' },
        { id: 'furnace', name: '製鉄', ic: '🔥', pts: 45, cost: { stone: 15, coal: 6 }, need: 'kiln', desc: '溶鉱炉（鉄・金）' },
        { id: 'brick', name: 'レンガの建物', ic: '🧱', pts: 40, cost: { brick: 8 }, need: 'kiln', desc: 'レンガの壁・石の家' },
        { id: 'bunk', name: '2段ベッド', ic: '🛏', pts: 35, cost: { plank: 6, cloth: 3 }, need: 'loom', desc: '2段ベッド' },
        { id: 'march', name: '早足', ic: '👢', pts: 40, cost: { cloth: 6 }, need: 'loom', desc: '人が歩くのが 1.15倍の速さ' },
        { id: 'anvil', name: '鍛冶', ic: '⚒', pts: 50, cost: { iron: 6 }, need: 'furnace', desc: '鍛冶場（鉄の道具・武器・よろい）' },
        { id: 'ironb', name: '鉄の建物', ic: '🔩', pts: 60, cost: { iron: 8 }, need: 'furnace', desc: '鉄の壁・扉・罠・収納箱' },
        { id: 'ware', name: '倉庫と市場', ic: '📦', pts: 50, cost: { plank: 12, brick: 8 }, need: 'brick', desc: '倉庫（320こ）・市場（売値1.5倍）' },
        { id: 'bagL', name: '大きい鞄', ic: '🎒', pts: 45, cost: { cloth: 8 }, need: 'loom', desc: '大きい鞄' },
        { id: 'itower', name: '鉄の弓の塔', ic: '🏹', pts: 70, cost: { iron: 8, plank: 6 }, need: 'anvil', desc: '鉄の弓の塔' },
        { id: 'cannon', name: '大砲', ic: '💥', pts: 80, cost: { iron: 10, brick: 10 }, need: 'ironb', desc: '大砲' },
        { id: 'core', name: '旗の守り', ic: '🚩', pts: 70, cost: { brick: 10, iron: 6 }, need: 'ironb', desc: '旗が 近くの 敵を うつ' },
        { id: 'steel', name: '鋼', ic: '🔷', pts: 100, cost: { iron: 12, coal: 12 }, need: 'anvil', desc: '鋼・鋼の道具と壁' },
        { id: 'magic', name: '魔法', ic: '💎', pts: 120, cost: { crystal: 4, gold: 4 }, need: 'steel', desc: '魔法の工房・魔石の塔・街灯・癒しの泉' }
    ];
    const USED = new Set(); RC.forEach(r => Object.keys(r.in).forEach(k => USED.add(k))); Object.values(B).forEach(D => Object.keys(D.cost || {}).forEach(k => USED.add(k))); R.forEach(r => Object.keys(r.cost || {}).forEach(k => USED.add(k))); USED.add('feast'); // 💰 なにかに つかう アイテム（ほかは 売ってよい）
    const ROLES = [['auto', 'おまかせ', '🔁'], ['gather', '採取', '🌲'], ['mine', '採掘', '⛏'], ['build', '建築', '🔨'], ['haul', '運搬', '📦'], ['craft', '製造', '🔧'], ['research', '研究', '🧪'], ['guard', '防衛', '⚔']];
    const ROLE_COL = { auto: '#d6dbe6', gather: '#6abe45', mine: '#9aa3b2', build: '#e0a100', haul: '#c8893c', craft: '#ff8a3d', research: '#5fd8ff', guard: '#ff5a6e' };
    const MON = {
        slime: { hint: 'ゆっくり来る', name: 'スライム', hp: 30, spd: 1.3, dmg: 3, col: '#6fd36f', r: 0.34, from: 1, coin: 1, drop: { gel: 1 } },
        wolf: { hint: '速い。壁と罠で止める', name: 'オオカミ', hp: 26, spd: 2.6, dmg: 3, col: '#b8c0cc', r: 0.32, from: 2, coin: 1, drop: { fang: 1 } },
        golem: { hint: '壁をこわす。かたい壁で止める', name: 'ゴーレム', hp: 160, spd: 0.9, dmg: 12, col: '#a07850', r: 0.46, from: 4, breaker: 2.5, coin: 4, drop: { stone: 4 } },
        bat: { hint: '空をとぶ。塔でうつ', name: 'コウモリ', hp: 18, spd: 2.8, dmg: 2, col: '#8e5bd6', r: 0.28, from: 5, fly: true, coin: 1 },
        troll: { hint: '壁をこわす。とても強い', name: 'トロル', hp: 420, spd: 0.8, dmg: 20, col: '#5f8a5a', r: 0.55, from: 9, breaker: 3, coin: 10, drop: { fang: 3 } },
        crow: { name: 'カラス', hp: 16, spd: 2.8, dmg: 2, col: '#3a3a44', r: 0.27, from: 2, fly: true, crop: true, coin: 1, hint: '畑の野菜を食べる。かがり火などの光をきらう' }, // 2026-12-11 夜の敵を 守り方で 分ける
        digger: { name: 'あなほり', hp: 70, spd: 1.5, dmg: 4, col: '#8a6a4a', r: 0.34, from: 3, dig: true, coin: 3, hint: '壁の下をくぐって箱から盗む。罠をふむと出てくる' },
        turtle: { name: 'よろいガメ', hp: 150, spd: 0.7, dmg: 8, col: '#6a7a5a', r: 0.44, from: 6, armor: 0.2, coin: 5, hint: '矢がほとんど効かない。剣か大砲で' },
        boss: { hint: '5日ごとに来る', name: 'まおう', hp: 800, spd: 0.9, dmg: 26, col: '#d63a5a', r: 0.7, boss: true, breaker: 3, coin: 60, drop: { crystal: 2, gold: 2 } }
    };
    { const IC = { slime: '🟢', wolf: '🐺', golem: '🗿', bat: '🦇', troll: '👹', crow: '🐦', digger: '🦡', turtle: '🐢', boss: '👑' }; for (const k in MON) MON[k].ic = IC[k] || '👾'; }
    const NAMES = ['コメ太', 'イネ子', 'もみじ', 'あわ吉', 'ソーダ', 'ラムネ', 'こむぎ', 'ぬか助', 'はるか', 'ひえ丸', 'きびこ', 'たけし', 'みのり', 'あおば', 'つくし', 'わら太', 'すずな', 'なずな', 'ごろう', 'さくら', 'かえで', 'ゆず', 'まめ', 'くるみ', 'しじみ', 'たまき', 'ふうか', 'りく'];
    const KIND = 'colony';
    // 役わりごとの仕事の順番（need: 足りない材料をとる）
    // 🤝 自分の役わりにやることがないとき（しまう場所がいっぱい など）に手伝う仕事（2026-12-05）
    // 🧢 班（2026-12-07）: 5人ずつ。帽子の 色で わかる。いちばん はじめの 人が 班長（帽子に 金の 玉）
    const SQ_N = 5, SQC = [['赤', '#c8504a'], ['青', '#4a78c8'], ['緑', '#4f9a52'], ['黄', '#d2aa3a'], ['紫', '#8a5ab8'], ['白', '#e2ddd0'], ['橙', '#d27a3a'], ['桃', '#d0789a'], ['水', '#5ab0c0'], ['黒', '#4a4a52']];
    const sqName = i => SQC[i % SQC.length][0] + (i >= SQC.length ? Math.floor(i / SQC.length) + 1 : '') + '班', sqCol = i => i < 0 ? '#e8c050' : SQC[i % SQC.length][1];
    // 📣 指図の 種類（アイコン・ことば・色）。朝の 報告の 色分けにも つかう
    const JOBN = { gather: ['🌲', 'とる', '#6abe45'], mine: ['⛏', 'ほる', '#9aa3b2'], haul: ['📦', '運ぶ', '#c8893c'], build: ['🔨', '建てる', '#e0a100'], repair: ['🔧', 'なおす', '#d4b060'], craft: ['⚒', '作る', '#ff8a3d'], research: ['🧪', '研究', '#5fd8ff'], sell: ['💰', '売る', '#f1c40f'], tidy: ['🧹', 'かたづけ', '#b0a080'], equip: ['🗡', '装備', '#c0c8d8'], guard: ['⚔', '守る', '#ff5a6e'], rest: ['🛏', '休む', '#8a9bd0'], home: ['🏠', '家へ', '#7a7fa8'], meet: ['🙌', '集まり', '#e8c050'], relay: ['🔗', 'リレー', '#c8893c'], move: ['📍', 'たのまれた', '#e8e8f0'], tour: ['🚩', '見回り', '#b8a06a'], line: ['💤', '並んで待つ', '#6a7080'], idle: ['💤', 'ひま', '#555a66'], farm: ['🥕', '畑', '#e08a3c'], fish: ['🎣', '釣り', '#4aa0c8'], dance: ['🎪', 'お祭り', '#e06a9a'] };
    // 🏘 人が ふえると 名前と 旗が 変わる（2026-12-07）: [人数, よび名, 旗の 色]
    const TOWN = [[0, '村', '#b8453c'], [10, '町', '#3c6ab8'], [20, '大きな町', '#3c9a5a'], [30, '都', '#d4a020']], MAXP = 30; // 👥 雇えるのは30人まで（2026-12-08「30人までに減らしてその分だけ新要素を」。前は60人。30人より多い前の町は、そのまま残す）
    // 💪 腕前（2026-12-08）: 仕事をした秒数で上がる。人ごとに得意が1つあって、得意は2倍早い。[種類, 絵, 名前, よび名]
    const SK = [['gather', '🪓', '採る', '木こり'], ['mine', '⛏', '掘る', '石工'], ['build', '🔨', '建てる', '大工'], ['craft', '⚒', '作る', '職人'], ['farm', '🥕', '育てる', '農家'], ['fight', '⚔', '戦う', '戦士']], SK_LV = [0, 12, 40, 100, 220, 450];
    // 📜 朝の報告の評価（2026-12-08）: 6つの項目に★1〜5。★1・2の項目には司令官が力を入れる（cmdr().f・0〜3・合わせて FOC_MAX まで）。★4・5はほめられて腕が上がる
    const RATE = [['gather', '🌲', '集める'], ['build', '🔨', '建てる'], ['craft', '⚒', '作る・研究'], ['sell', '💰', '売る'], ['guard', '⚔', '夜の守り'], ['life', '🍲', '食事と休み']], FOC_MAX = 8;
    const FOC_SK = { gather: 'gather', mine: 'gather', farm: 'gather', build: 'build', craft: 'craft', fight: 'guard' };
    // 👑 都づくり（2026-12-08「人を増やし終わった後の金の使い道」）: [種類, 絵, 名前, 上がるもの, 1段の%]。10段まで・値段は 300 × 1.3^段
    const CITY = [['work', '🔨', '道具の手入れ', '仕事の速さ', 4], ['walk', '👢', '歩く練習', '歩く速さ', 3], ['hp', '❤', '体づくり', '体力', 8], ['atk', '⚔', '武器の手入れ', '人と塔の攻撃', 8], ['wall', '🧱', '建物の補強', '建物が受けるダメージ', -5], ['cap', '📦', '荷物の整理', 'しまえる数', 8]], CITY_MAX = 10;
    const TOWN_N = ['こもれび', 'ひだまり', 'そよかぜ', 'みずべ', 'ほしの', 'つきみ', 'あかね', 'わかば'];
    const HELP = ['deliver', 'build', 'repair', 'craft', 'research', 'take', 'pickup', 'lack', 'farm', 'fish'];
    const ORDER = { auto: ['equip', 'deliver', 'site', 'build', 'repair', 'craft', 'research', 'lack', 'farm', 'fish', 'pickup', 'take', 'sell', 'tidy', 'need'], gather: ['equip', 'lackA', 'farm', 'fish', 'gather'], mine: ['equip', 'lackP', 'mine'], build: ['equip', 'deliverB', 'site', 'build', 'repair', 'tidy', 'need'], haul: ['equip', 'deliver', 'take', 'pickup', 'sell', 'need'], craft: ['equip', 'deliverC', 'craft', 'take', 'lack', 'need'], research: ['equip', 'deliverR', 'research', 'need'], guard: ['equip', 'repair', 'build', 'need'] };
    const FIGHT = [['hunt', '🎯 一番近い敵をねらう'], ['near', '🛡 近くに来た敵だけ'], ['none', '🏃 戦わない']];
    const snd = (k, o) => { try { if (window.SoundManager) SoundManager.sfx('ui', k, Object.assign({ gap: 60 }, o || {})); } catch (e) {} };
    const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
    const fmtCost = c => Object.keys(c).map(k => `${I[k].ic}${c[k]}`).join(' ') || '－';
    const idx = (x, y) => y * N + x;
    const inb = (x, y) => x >= 0 && y >= 0 && x < N && y < N;
    const sum = o => { let n = 0; for (const k in o) n += o[k]; return n; };
    const addTo = (o, k, n) => { o[k] = (o[k] || 0) + n; if (o[k] <= 0) delete o[k]; };
    function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
    function noiseMap(seed, scale) {
        const r = rng(seed), G = Math.ceil(N / scale) + 2, g = [];
        for (let i = 0; i < G * G; i++) g.push(r());
        const sm = t => t * t * (3 - 2 * t);
        return (x, y) => { const fx = x / scale, fy = y / scale, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = sm(fx - x0), ty = sm(fy - y0); const v = (a, b) => g[b * G + a]; return (v(x0, y0) * (1 - tx) + v(x0 + 1, y0) * tx) * (1 - ty) + (v(x0, y0 + 1) * (1 - tx) + v(x0 + 1, y0 + 1) * tx) * ty; };
    }
    class Heap { constructor() { this.a = []; } push(k, v) { const a = this.a; a.push([k, v]); let i = a.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (a[p][0] <= a[i][0]) break; [a[p], a[i]] = [a[i], a[p]]; i = p; } } pop() { const a = this.a, top = a[0], last = a.pop(); if (a.length) { a[0] = last; let i = 0; for (;;) { const l = i * 2 + 1, r = l + 1; let m = i; if (l < a.length && a[l][0] < a[m][0]) m = l; if (r < a.length && a[r][0] < a[m][0]) m = r; if (m === i) break; [a[m], a[i]] = [a[i], a[m]]; i = m; } } return top; } get size() { return this.a.length; } }
    const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
    const STARTER = { weapon: 'wsword', axe: 'waxe', pick: 'wpick', bag: null, armor: null, boots: null };

    // =====================================================================
    // =====================================================================
    // 🎨 建物の絵（2026-12-05 描きなおし）: ななめ上から見た形（上の面は明るく・前の面は暗く・ふちどり・板目や石組み）
    //   1マス 64px で1回だけ描いて、とっておく（CL.bSpr）。動くもの（火・光・水・ゲージ・コアの石）は drawB で毎回かく
    //   座標は 1マス = 24（2×2 の建物は 48×48）
    // 色を明るく（f > 0）・暗く（f < 0）する（'#rrggbb' だけ）
    const shadeC = (hex, f) => { if (!/^#[0-9a-f]{6}$/i.test(hex)) return hex; const n = parseInt(hex.slice(1), 16), m = v => Math.round(f >= 0 ? v + (255 - v) * f : v * (1 + f)); return `rgb(${m(n >> 16)},${m((n >> 8) & 255)},${m(n & 255)})`; };
    const SP = 64;
    const ART = new Set(['core', 'wall', 'swall', 'bwall', 'iwall', 'stwall', 'door', 'idoor', 'bed', 'bunk', 'house', 'shouse', 'torch', 'lamp', 'spring', 'trap', 'itrap', 'tower', 'itower', 'ctower', 'cannon', 'box', 'ibox', 'ware', 'market', 'bench', 'saw', 'kiln', 'loom', 'furn', 'anvil', 'magic', 'lab', 'field', 'coop', 'dock', 'kitchen', 'stage', 'flower', 'statue', 'fount', 'bell', 'palace']);
    function paintB(c, t) {
        const u = SP / 24, OL = 'rgba(26,18,14,0.92)';
        c.lineJoin = 'round'; c.lineCap = 'round';
        const fs = (fill, line, lw) => { if (fill) { c.fillStyle = fill; c.fill(); } if (line) { c.strokeStyle = line; c.lineWidth = (lw || 1) * u; c.stroke(); } };
        const poly = (pts, fill, line, lw) => { c.beginPath(); pts.forEach(([a, b], i) => i ? c.lineTo(a * u, b * u) : c.moveTo(a * u, b * u)); c.closePath(); fs(fill, line, lw); };
        const rect = (x, y, w, h, fill, line, lw) => poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], fill, line, lw);
        const rrect = (x, y, w, h, r, fill, line, lw) => { c.beginPath(); c.roundRect(x * u, y * u, w * u, h * u, Array.isArray(r) ? r.map(v => v * u) : r * u); fs(fill, line, lw); };
        const circ = (x, y, r, fill, line, lw) => { c.beginPath(); c.arc(x * u, y * u, r * u, 0, Math.PI * 2); fs(fill, line, lw); };
        const ell = (x, y, rx, ry, fill, line, lw) => { c.beginPath(); c.ellipse(x * u, y * u, rx * u, ry * u, 0, 0, Math.PI * 2); fs(fill, line, lw); };
        const lines = (segs, col, lw) => { c.strokeStyle = col; c.lineWidth = (lw || 0.8) * u; c.beginPath(); segs.forEach(([a, b, d, e]) => { c.moveTo(a * u, b * u); c.lineTo(d * u, e * u); }); c.stroke(); };
        const grad = (y1, y2, c1, c2) => { const g = c.createLinearGradient(0, y1 * u, 0, y2 * u); g.addColorStop(0, c1); g.addColorStop(1, c2); return g; };
        const shadow = (x, y, w, h) => rrect(x, y, w, h, 2, 'rgba(0,0,0,0.26)');
        const rivets = (pts) => pts.forEach(([a, b]) => { circ(a, b, 0.75, '#4a5260'); circ(a - 0.25, b - 0.25, 0.32, 'rgba(255,255,255,0.75)'); });
        // 立っているかたまり: 上の面（y から top の高さ）と 前の面（そこから下）
        const block = (x, y, w, h, top, topC, frontC) => {
            shadow(x + 1.2, y + h - 2, w, 3.6);
            rect(x, y + top, w, h - top, frontC); rect(x, y, w, top, topC);
            lines([[x, y + top, x + w, y + top]], 'rgba(0,0,0,0.4)', 0.9); lines([[x + 0.9, y + 0.9, x + w - 0.9, y + 0.9]], 'rgba(255,255,255,0.35)', 0.8);
            rect(x, y, w, h, null, OL, 1.1);
        };
        // 家の形（壁・窓・とびら・屋根の瓦・えんとつ）
        const house = (wallC, frame, roof1, roof2, win, opt) => {
            shadow(3, 42, 44, 5);
            rect(4, 22, 40, 23, wallC, OL, 1.1);
            if (frame) lines([[4.5, 33.5, 43.5, 33.5], [14, 22, 14, 45], [34, 22, 34, 45]], frame, 1.3);
            else { lines([[4, 28, 44, 28], [4, 34, 44, 34], [4, 40, 44, 40]], 'rgba(0,0,0,0.18)', 0.7); lines([[10, 22, 10, 28], [22, 28, 22, 34], [16, 34, 16, 40], [36, 22, 36, 28], [40, 34, 40, 40], [28, 40, 28, 45]], 'rgba(0,0,0,0.18)', 0.7); }
            rrect(19.5, 31, 9, 14, [3, 3, 0, 0], '#7a4a22', OL); lines([[22.5, 32, 22.5, 45], [25.5, 32, 25.5, 45]], 'rgba(0,0,0,0.3)', 0.6); circ(26.5, 38.5, 0.8, '#ffd94a');
            for (const wx of [7.5, 33]) { rect(wx, 26.5, 7.5, 6.5, win, OL); lines([[wx + 3.75, 26.5, wx + 3.75, 33], [wx, 29.75, wx + 7.5, 29.75]], OL, 0.8); rect(wx - 0.6, 33, 8.7, 1.3, 'rgba(0,0,0,0.35)'); }
            if (opt === 'lab') { rrect(17, 23.2, 14, 6.2, 1, '#f4f1ea', OL, 0.8); poly([[22.5, 24.2], [25.5, 24.2], [25.5, 25.6], [27.5, 28.6], [20.5, 28.6], [22.5, 25.6]], '#6fe08a', OL, 0.6); }
            poly([[1, 25.5], [5.5, 3], [42.5, 3], [47, 25.5]], grad(3, 25, roof1, roof2), OL, 1.1);
            for (let y = 7.5; y < 25; y += 4.2) { const k = (y - 3) / 22.5, x1 = 5.5 - 4.5 * k, x2 = 42.5 + 4.5 * k; lines([[x1, y, x2, y]], 'rgba(0,0,0,0.25)', 0.8); const segs = []; for (let x = x1 + ((y * 7) % 4) + 2; x < x2 - 1; x += 4) segs.push([x, y - 4.2 + 0.6, x, y]); lines(segs, 'rgba(0,0,0,0.16)', 0.6); }
            lines([[6, 4.4, 42, 4.4]], 'rgba(255,255,255,0.4)', 1); rect(4, 25.5, 40, 1.8, 'rgba(0,0,0,0.3)');
            if (opt !== 'lab') { rect(33, 0.6, 5.5, 9, '#8a8f99', OL); rect(32.4, 0.6, 6.7, 2.2, '#5d626b', OL, 0.8); lines([[33, 5, 38.5, 5]], 'rgba(0,0,0,0.25)', 0.6); }
        };
        const W1 = { wall: ['#b88044', '#7a4a22'], swall: ['#b8bfca', '#727b89'], bwall: ['#d98b62', '#a24e2e'], iwall: ['#c6d0dc', '#6f7a8a'], stwall: ['#a2b6ff', '#3e54b0'] };
        if (W1[t]) {
            const [tc, fc] = W1[t]; block(1, 1.5, 22, 21.5, 11, tc, fc);
            if (t === 'wall') { lines([[1.5, 5, 22.5, 5], [1.5, 8.6, 22.5, 8.6]], 'rgba(60,30,10,0.4)', 0.7); lines([[6.5, 12.5, 6.5, 23], [12, 12.5, 12, 23], [17.5, 12.5, 17.5, 23]], 'rgba(30,15,5,0.55)', 0.8); lines([[3, 15, 4.5, 19], [9, 16, 9.8, 21], [14.5, 14.5, 15, 18], [20, 16.5, 20.5, 20]], 'rgba(255,220,170,0.15)', 0.6); [[3.7, 14.5], [9.2, 14.5], [14.7, 14.5], [20.2, 14.5]].forEach(([a, b]) => circ(a, b, 0.5, '#3a2a1a')); }
            else if (t === 'swall') { lines([[1, 7, 23, 7], [8, 1.5, 8, 7], [16, 1.5, 16, 7], [4, 7, 4, 12.5], [12, 7, 12, 12.5], [20, 7, 20, 12.5]], 'rgba(0,0,0,0.22)', 0.7); lines([[1, 17.8, 23, 17.8], [8, 12.5, 8, 17.8], [16, 12.5, 16, 17.8], [4, 17.8, 4, 23], [12, 17.8, 12, 23], [20, 17.8, 20, 23]], 'rgba(0,0,0,0.38)', 0.8); lines([[1.5, 13.4, 7.4, 13.4], [8.6, 13.4, 15.4, 13.4], [4.6, 18.7, 11.4, 18.7], [12.6, 18.7, 19.4, 18.7]], 'rgba(255,255,255,0.22)', 0.6); }
            else if (t === 'bwall') { const m = '#ecc9a6'; lines([[1, 6.2, 23, 6.2], [1, 9.4, 23, 9.4]], 'rgba(90,40,20,0.35)', 0.6); lines([[1, 15.9, 23, 15.9], [1, 19.4, 23, 19.4]], m, 0.8); lines([[6, 12.5, 6, 15.9], [14, 12.5, 14, 15.9], [22, 12.5, 22, 15.9], [2, 15.9, 2, 19.4], [10, 15.9, 10, 19.4], [18, 15.9, 18, 19.4], [6, 19.4, 6, 23], [14, 19.4, 14, 23]], m, 0.8); }
            else { lines([[12, 12.5, 12, 23], [1, 17.8, 23, 17.8]], 'rgba(0,0,0,0.35)', 0.8); rivets([[3, 14.5], [10, 14.5], [14, 14.5], [21, 14.5], [3, 21], [10, 21], [14, 21], [21, 21]]); if (t === 'stwall') lines([[4, 22, 9, 13], [6.5, 22, 11, 14.5]], 'rgba(220,235,255,0.35)', 0.9); lines([[2, 6.5, 22, 6.5]], 'rgba(0,0,0,0.18)', 0.7); }
        } else if (t === 'door' || t === 'idoor') {
            const iron = t === 'idoor'; block(1, 1.5, 22, 21.5, 8, iron ? '#b7c0cc' : '#9a6a38', iron ? '#6f7a8a' : '#6a4020');
            rrect(5, 10.5, 14, 12.5, [4, 4, 0, 0], iron ? '#a9b2bf' : '#b8834a', OL);
            if (iron) rivets([[7, 13.5], [17, 13.5], [7, 20.5], [17, 20.5], [12, 13]]); else { lines([[9.7, 11.5, 9.7, 23], [14.3, 11.5, 14.3, 23]], 'rgba(60,30,10,0.5)', 0.7); lines([[6, 21.5, 18, 13.5]], 'rgba(60,30,10,0.55)', 1.1); }
            circ(16.3, 17.5, 0.95, '#ffd94a', OL, 0.5);
        } else if (t === 'bed' || t === 'bunk') {
            const bk = t === 'bunk'; shadow(4.5, 19.5, 17, 3.5);
            rrect(3.5, 2, 17, 20.5, 2, '#8a5a2b', OL); rect(3.5, 2, 17, 3.6, '#6a4020', OL, 0.8);
            rrect(5.5, 5.2, 13, 4.4, 1.8, '#f4f1ea', OL, 0.7); lines([[7, 6.6, 9, 6.4]], 'rgba(0,0,0,0.15)', 0.6);
            rrect(4.6, 9.8, 14.8, 11.8, 1.6, bk ? '#7a5ad6' : '#4a7fd6', OL, 0.8); rect(4.6, 9.8, 14.8, 2.6, bk ? '#a990f2' : '#7fabf0'); lines([[4.6, 12.4, 19.4, 12.4]], 'rgba(0,0,0,0.25)', 0.6);
            lines([[5.5, 15.5, 18.5, 15.5], [5.5, 18.3, 18.5, 18.3]], 'rgba(255,255,255,0.3)', 0.8);
            if (bk) { lines([[21.2, 4, 21.2, 21], [22.8, 4, 22.8, 21]], '#6a4020', 1); lines([[21.2, 8, 22.8, 8], [21.2, 12, 22.8, 12], [21.2, 16, 22.8, 16]], '#6a4020', 0.8); }
        } else if (t === 'house') house('#ecd8b0', '#8a5a2b', '#dc5c46', '#8f2a1e', '#ffe9a0');
        else if (t === 'shouse') house('#bdb7ae', null, '#7d8797', '#3f4654', '#ffe9a0');
        else if (t === 'lab') house('#eef2f6', '#6f8fb0', '#5a8fc4', '#2a4f7a', '#bff2ff', 'lab');
        else if (t === 'torch') {
            ell(12, 21.5, 7, 2, 'rgba(0,0,0,0.25)');
            lines([[12, 12, 6.5, 21], [12, 12, 17.5, 21], [12, 12, 12, 22]], '#5a3a1e', 1.5);
            ell(12, 12, 5.6, 2.5, '#40404a', OL); ell(12, 11.6, 4.3, 1.6, '#1b1b20');
            lines([[9, 11.4, 14.5, 12], [10, 12.2, 15, 11]], '#7a4a22', 1.1);
        } else if (t === 'lamp') {
            ell(12, 21.5, 5, 1.6, 'rgba(0,0,0,0.25)');
            rrect(8.8, 19.5, 6.4, 2.8, 0.8, '#3d4552', OL, 0.8); rect(11.2, 9, 1.6, 10.8, '#4a5260', OL, 0.7);
            poly([[8, 3.5], [12, 1], [16, 3.5]], '#2f3540', OL, 0.8); rrect(8.6, 3.4, 6.8, 6.2, 0.8, '#2f3540', OL, 0.8); rect(9.7, 4.4, 4.6, 4.2, '#fff3a0');
        } else if (t === 'trap' || t === 'itrap') {
            const ir = t === 'itrap'; rrect(2.5, 2.5, 19, 19, 2.4, '#5b4a3a', OL); rrect(4, 4, 16, 16, 1.6, '#4a3a2c');
            for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const cx = 7 + i * 5, cy = 8.5 + j * 5; ell(cx, cy + 1.6, 2, 0.7, 'rgba(0,0,0,0.35)'); poly([[cx - 1.8, cy + 1.6], [cx, cy - 2.4], [cx, cy + 1.6]], ir ? '#d8f6ff' : '#eef1f5'); poly([[cx, cy - 2.4], [cx + 1.8, cy + 1.6], [cx, cy + 1.6]], ir ? '#5fb0d0' : '#98a1ae'); }
        } else if (t === 'tower' || t === 'itower' || t === 'ctower' || t === 'cannon') {
            const col = { tower: ['#8d95a3', '#b07a42', '#d9473a'], itower: ['#9aa6b8', '#c9d2de', '#4a7fd6'], ctower: ['#4e436f', '#6a5a9a', null], cannon: ['#5b6372', '#7d8696', null] }[t];
            ell(12, 21, 10, 2.6, 'rgba(0,0,0,0.28)');
            circ(12, 13, 10.3, col[0], OL, 1.1); c.save(); c.beginPath(); c.arc(12 * u, 13 * u, 10.3 * u, 0, Math.PI * 2); c.clip(); lines([[1.7, 16, 22.3, 16], [1.7, 19.5, 22.3, 19.5], [6, 16, 6, 19.5], [12, 19.5, 12, 23.3], [18, 16, 18, 19.5]], 'rgba(0,0,0,0.3)', 0.7); c.restore();
            for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + 0.2; rect(12 + Math.cos(a) * 8.6 - 1.4, 11 + Math.sin(a) * 8.6 * 0.9 - 1.4, 2.8, 2.8, col[0], OL, 0.7); }
            circ(12, 11, 7, col[1], OL, 0.9);
            if (t === 'tower') lines([[5.5, 9, 18.5, 9], [5.2, 12, 18.8, 12], [6.2, 15, 17.8, 15]], 'rgba(60,30,10,0.45)', 0.7);
            if (t === 'itower') rivets([[8, 8], [16, 8], [8, 14], [16, 14]]);
            if (col[2]) { lines([[16.5, 2.5, 16.5, 11]], '#3a2a1a', 0.9); poly([[16.5, 2.5], [21, 4.2], [16.5, 6]], col[2], OL, 0.6); }
            if (t === 'ctower') { const g = c.createLinearGradient(8 * u, 2 * u, 16 * u, 14 * u); g.addColorStop(0, '#f2e6ff'); g.addColorStop(1, '#8a6ad8'); poly([[12, 1.5], [16, 8], [12, 15], [8, 8]], g, OL, 0.9); poly([[12, 1.5], [8, 8], [12, 8.6]], 'rgba(255,255,255,0.4)'); }
            if (t === 'cannon') { c.save(); c.translate(12 * u, 11 * u); c.rotate(-0.75); rrect(-1, -3, 13, 6, 2, '#2a2f3c', OL, 1); rect(1, -2.2, 9, 1.2, 'rgba(255,255,255,0.25)'); ell(12, 0, 1.2, 3, '#1a1d24', OL, 0.7); c.restore(); circ(12, 11, 3.2, '#3d4350', OL, 0.9); rivets([[6.5, 15.5], [17.5, 15.5], [12, 18]]); }
        } else if (t === 'box' || t === 'ibox') {
            const ir = t === 'ibox', body = ir ? '#7d8796' : '#b5742f', lid = ir ? '#a7b1bf' : '#d48c42', band = ir ? '#3d4552' : '#5a4636';
            shadow(3.5, 18.5, 18, 4);
            rect(3, 10, 18, 11.5, body, OL); lines([[3, 14.5, 21, 14.5], [3, 18, 21, 18]], 'rgba(0,0,0,0.22)', 0.7);
            rrect(2.5, 4, 19, 7, [3, 3, 0.5, 0.5], lid, OL); rect(2.5, 9.6, 19, 1.6, 'rgba(0,0,0,0.25)'); lines([[3.5, 5.3, 20.5, 5.3]], 'rgba(255,255,255,0.35)', 0.8);
            rect(6, 4.2, 2.2, 17.3, band); rect(15.8, 4.2, 2.2, 17.3, band); if (ir) rivets([[7.1, 7], [16.9, 7], [7.1, 17], [16.9, 17]]);
            rrect(10.4, 8.6, 3.2, 4.2, 0.6, '#ffd94a', OL, 0.7); rect(11.6, 10.2, 0.8, 1.6, '#3a2a1a');
        } else if (t === 'ware') {
            block(2, 4, 44, 41, 16, '#a8743e', '#7a4a22');
            lines([[2.5, 8, 45.5, 8], [2.5, 12, 45.5, 12], [2.5, 16, 45.5, 16]], 'rgba(60,30,10,0.35)', 0.7); lines([[24, 4.5, 24, 19.5]], 'rgba(255,230,190,0.3)', 1);
            const vs = []; for (let x = 7; x < 46; x += 5) vs.push([x, 20, x, 45]); lines(vs, 'rgba(40,20,5,0.45)', 0.7);
            rect(15, 26, 18, 19, '#5e3818', OL); lines([[24, 26, 24, 45], [15, 26, 24, 45], [24, 26, 15, 45], [24, 26, 33, 45], [33, 26, 24, 45]], '#8a5a2b', 1);
            for (const [bx, by, s] of [[3.5, 36, 8], [5.5, 30, 6], [36, 37.5, 7]]) { rect(bx, by, s, s, '#c8893c', OL, 0.8); lines([[bx, by, bx + s, by + s], [bx + s, by, bx, by + s]], 'rgba(90,50,20,0.6)', 0.6); }
        } else if (t === 'market') {
            shadow(4, 42, 42, 5);
            rect(4.5, 8, 2.6, 20, '#6a4020', OL, 0.8); rect(40.9, 8, 2.6, 20, '#6a4020', OL, 0.8);
            block(3, 25, 42, 19.5, 6, '#c8975c', '#8a5a2b');
            const vs = []; for (let x = 8; x < 45; x += 5) vs.push([x, 31, x, 44.5]); lines(vs, 'rgba(40,20,5,0.4)', 0.7);
            [[8, 27.6, '#d8402f'], [10.6, 28.4, '#d8402f'], [9.2, 26.4, '#e8503f'], [16, 27.8, '#f29a2e'], [18.4, 28.2, '#f29a2e'], [33, 27.6, '#7fbf4a'], [37, 28, '#ffd94a']].forEach(([a, b, col]) => circ(a, b, 1.5, col, OL, 0.5));
            rrect(23, 26.2, 7, 3.2, 1.4, '#d9a35a', OL, 0.6);
            for (let i = 0; i < 8; i++) { const x = 1 + i * 5.75; rect(x, 4, 5.75, 10, i % 2 ? '#f4ede0' : '#d9473a'); c.beginPath(); c.arc((x + 2.875) * u, 14 * u, 2.875 * u, 0, Math.PI); fs(i % 2 ? '#f4ede0' : '#d9473a', OL, 0.8); }
            rect(1, 4, 46, 10, null, OL, 1.1); lines([[1.5, 5, 46.5, 5]], 'rgba(255,255,255,0.4)', 0.8);
        } else if (t === 'bench') {
            shadow(3, 18.5, 19, 4);
            rect(4, 14, 2.2, 8, '#5a3a1e', OL, 0.7); rect(17.8, 14, 2.2, 8, '#5a3a1e', OL, 0.7);
            rect(2, 5, 20, 8, '#c8955c', OL); rect(2, 13, 20, 3, '#8a5a2b', OL); lines([[3, 7.5, 21, 7.5], [3, 10.5, 21, 10.5]], 'rgba(90,50,20,0.3)', 0.6);
            lines([[5.5, 11.5, 10.5, 7]], '#7a4a22', 1.4); rrect(8.6, 5.4, 4.5, 2.4, 0.4, '#9aa3b2', OL, 0.6);
            poly([[13, 7.2], [20.5, 7.8], [20.5, 10.6], [13, 10]], '#d0d7e0', OL, 0.6); rect(11, 7, 2.4, 3.4, '#a0703a', OL, 0.6); lines([[14, 10.2, 20, 10.7]], 'rgba(0,0,0,0.3)', 0.5);
        } else if (t === 'field') {
            rrect(0.6, 0.6, 22.8, 22.8, 1.5, '#7a5230', 'rgba(50,30,14,0.7)', 0.8); for (let y = 3; y < 22; y += 5) { rrect(1.6, y, 20.8, 3, 1.4, '#936640'); lines([[2.4, y + 3.2, 21.6, y + 3.2]], 'rgba(40,22,8,0.45)', 0.9); }
        } else if (t === 'dock') {
            for (const [a, b] of [[3, 3], [19, 3], [3, 19], [19, 19]]) rect(a, b, 2.4, 4, '#4a3018', OL, 0.6);
            for (let y = 2, i = 0; y < 21; y += 4.8, i++) rect(1.5, y, 21, 4.2, i % 2 ? '#b08656' : '#a0764a', OL, 0.7); lines([[6, 2, 6, 21], [18, 2, 18, 21]], 'rgba(60,34,14,0.4)', 0.6);
            ell(17, 17, 3, 2, '#8a5a2b', OL, 0.6); ell(17, 16.4, 2.2, 1.2, '#4a86a8');
        } else if (t === 'coop') {
            shadow(3, 42, 42, 4); for (let x = 2; x < 46; x += 5) rect(x, 30, 1.6, 14, '#c79a5e', OL, 0.5); lines([[2, 34, 46, 34], [2, 40, 46, 40]], '#a87a44', 1.4);
            rect(9, 18, 30, 20, '#c2824a', OL, 1); lines([[9, 23, 39, 23], [9, 28, 39, 28], [9, 33, 39, 33]], 'rgba(70,36,12,0.4)', 0.7);
            poly([[5, 20], [13, 4], [35, 4], [43, 20]], grad(4, 20, '#c8584a', '#8e3630'), OL, 1.1); lines([[10, 10, 38, 10], [7, 15, 41, 15]], 'rgba(60,10,8,0.35)', 0.8);
            rrect(19, 25, 10, 13, [5, 5, 0, 0], '#3a2110', OL, 0.8); poly([[19, 38], [29, 38], [31, 45], [17, 45]], '#a8743e', OL, 0.7); ell(34, 40, 4, 1.8, '#e0c070'); circ(33, 39.2, 1.1, '#fff4e0', OL, 0.3); circ(35.6, 39.4, 1.1, '#f0d8b8', OL, 0.3);
        } else if (t === 'kitchen') {
            block(1.5, 8, 21, 14.5, 6, '#b5aa98', '#837a6c'); lines([[1.5, 18, 22.5, 18], [8, 14, 8, 18], [15, 18, 15, 22.5]], 'rgba(0,0,0,0.25)', 0.6);
            c.beginPath(); c.moveTo(6 * u, 22.5 * u); c.lineTo(6 * u, 19 * u); c.arc(9 * u, 19 * u, 3 * u, Math.PI, 0); c.lineTo(12 * u, 22.5 * u); c.closePath(); fs('#2a1208', OL, 0.6); ell(9, 21.6, 2.2, 0.9, '#ff9a3a');
            ell(9, 10.5, 5.2, 2.2, '#3d4350', OL, 0.8); rect(3.8, 7.4, 10.4, 3.4, '#4a5260'); ell(9, 7.4, 5.2, 2, '#e0a860', OL, 0.8); circ(7.5, 7.2, 0.8, '#d86a3a'); circ(10.6, 7.6, 0.8, '#6a9a4a');
            rect(16, 8.6, 5, 3, '#c79a5e', OL, 0.5); lines([[16.8, 9.6, 20, 9.6]], '#e88a3a', 1);
        } else if (t === 'stage') {
            shadow(3, 42, 42, 5); for (const a of [6, 39]) rect(a, 8, 3, 36, '#8a4a30', OL, 0.8); rect(4, 26, 40, 5, '#c79a5e', OL, 0.9); rect(4, 31, 40, 12, '#a03a3a', OL, 0.9);
            for (let x = 4; x < 44; x += 8) rect(x, 31, 4, 12, '#efe6d4'); lines([[4, 31, 44, 31], [4, 43, 44, 43]], OL, 0.9);
            poly([[1, 11], [8, 2], [40, 2], [47, 11]], grad(2, 11, '#4a6aa8', '#2e4478'), OL, 1.1); lines([[2, 10.6, 46, 10.6]], '#e8c050', 1);
            ell(24, 22, 6, 4.4, '#c8503a', OL, 0.9); ell(24, 22, 3.6, 3, '#f4e8cc', OL, 0.6); for (const x of [12, 17.5, 30.5, 36]) { ell(x, 15, 2.1, 2.7, '#e8684a', OL, 0.6); lines([[x - 1.8, 15, x + 1.8, 15]], '#ffd98a', 0.5); }
        } else if (t === 'flower') {
            rrect(1.5, 5, 21, 17, 4, '#8f8a80', OL, 1); rrect(3.4, 6.6, 17.2, 12.6, 3, '#5a3f2a', 'rgba(40,24,12,0.6)', 0.6); lines([[7, 19.6, 7, 22], [12, 19.6, 12, 22], [17, 19.6, 17, 22]], 'rgba(0,0,0,0.3)', 0.7);
            [[6.5, 9.5, '#c86a7a'], [11.8, 8.6, '#d8b45a'], [17.2, 9.8, '#8f7ab8'], [9, 13.6, '#e0d6c4'], [14.6, 13.8, '#c86a7a'], [6.2, 16.6, '#8f7ab8'], [12, 17, '#d8b45a'], [17.8, 16.6, '#e0d6c4']].forEach(([a, b, q]) => { ell(a, b + 1.4, 2, 1.2, '#4f7a44'); for (let i = 0; i < 5; i++) { const n = i * 1.2566; circ(a + Math.cos(n) * 1.15, b - 0.6 + Math.sin(n) * 1.15, 0.9, q, 'rgba(40,20,20,0.35)', 0.25); } circ(a, b - 0.6, 0.6, '#6a4a2a'); });
        } else if (t === 'statue') {
            ell(12, 21.6, 9.5, 2, 'rgba(0,0,0,0.28)'); block(3.5, 14, 17, 8.4, 3, '#b4b0a8', '#7f7b74'); rect(8, 18.4, 8, 2.2, '#c8a858', OL, 0.5);
            const q = grad(0, 15, '#c9c6be', '#8e8a82'); poly([[7.4, 15.4], [8.4, 7.4], [15.6, 7.4], [16.6, 15.4]], q, OL, 0.9); circ(12, 4.7, 3, q, OL, 0.9); poly([[8.6, 3.9], [9.2, 0.9], [14.8, 0.9], [15.4, 3.9]], '#a5a29a', OL, 0.8);
            lines([[16, 9, 19.6, 3.2]], OL, 2.8); lines([[16, 9, 19.6, 3.2]], '#b4b1a9', 1.5); lines([[10, 9, 9.4, 14.6], [13.6, 10, 14, 14.6]], 'rgba(0,0,0,0.22)', 0.6);
        } else if (t === 'fount') {
            ell(24, 38, 22, 8, 'rgba(0,0,0,0.25)'); ell(24, 31, 21.5, 13.5, '#8b8f98', OL, 1.1); ell(24, 28.6, 21.5, 13, '#bcc0c8', OL, 1.1); ell(24, 28.8, 17.8, 10, '#4a86a8', OL, 0.8); ell(24, 30.4, 14, 6.6, '#6aa8c4');
            rect(21.6, 12, 4.8, 18, '#a8acb6', OL, 0.8); ell(24, 14, 9.5, 4, '#9aa0aa', OL, 0.9); ell(24, 12.8, 9.5, 3.8, '#c6cad2', OL, 0.8); ell(24, 12.9, 7.2, 2.5, '#6aa8c4'); circ(24, 8.8, 2.4, '#d8bc68', OL, 0.7);
        } else if (t === 'bell') {
            shadow(7, 42, 35, 5); rect(10, 18, 28, 28, '#b89a78', OL, 1.1); for (let y = 22; y < 45; y += 4.6) lines([[10, y, 38, y]], 'rgba(70,44,24,0.35)', 0.7); rect(10, 18, 5, 28, 'rgba(0,0,0,0.12)'); rect(33, 18, 5, 28, 'rgba(0,0,0,0.12)');
            rrect(19.5, 33, 9, 13, [4.5, 4.5, 0, 0], '#4a3020', OL, 0.9); circ(24, 26, 4.6, '#efe8d6', OL, 0.9); lines([[24, 26, 24, 22.8], [24, 26, 26.4, 27]], '#3a2c22', 0.8);
            rect(8, 15.6, 32, 3.4, '#cfb492', OL, 0.9); for (const a of [10.5, 34.5]) rect(a, 7, 3, 9, '#cfb492', OL, 0.8); poly([[5.5, 8], [24, -0.4], [42.5, 8]], grad(0, 8, '#5f7f8e', '#395664'), OL, 1.1);
        } else if (t === 'palace') {
            shadow(4, 64, 65, 6); const g = grad(20, 68, '#d6b868', '#9c7a38');
            rect(9, 32, 54, 35, g, OL, 1.2); for (let x = 9; x < 62; x += 9) rect(x, 28, 5, 5, '#dcc078', OL, 0.9); lines([[9, 44, 63, 44], [9, 55, 63, 55]], 'rgba(80,50,10,0.3)', 0.8);
            for (const a of [3, 54]) { rect(a, 22, 15, 46, g, OL, 1.2); poly([[a - 1.5, 23], [a + 7.5, 7], [a + 16.5, 23]], grad(7, 23, '#9a4a4a', '#662c30'), OL, 1.1); rrect(a + 5, 31, 5, 8, [2.5, 2.5, 0, 0], '#40301c', OL, 0.7); rrect(a + 5, 48, 5, 8, [2.5, 2.5, 0, 0], '#40301c', OL, 0.7); }
            rect(26, 14, 20, 30, grad(14, 44, '#e2c77e', '#b08e48'), OL, 1.2); poly([[23, 15], [36, 1], [49, 15]], grad(1, 15, '#a85252', '#6c3034'), OL, 1.2); circ(36, 24, 4.4, '#e9dfc4', OL, 0.8); poly([[33, 25.6], [33, 22], [34.6, 23.6], [36, 21.4], [37.4, 23.6], [39, 22], [39, 25.6]], '#a8843c', OL, 0.4);
            rrect(28, 49, 16, 18.5, [8, 8, 0, 0], '#4a3020', OL, 1.1); lines([[36, 49, 36, 67]], 'rgba(0,0,0,0.5)', 0.8); for (const a of [20, 48]) rrect(a, 47, 4.4, 7, [2, 2, 0, 0], '#f0d890', OL, 0.7);
        } else if (t === 'saw') {
            block(1.5, 6, 21, 16, 7, '#b08a5a', '#6e4a28');
            rrect(3, 2.5, 17, 6, 3, '#8a5a2b', OL); lines([[5, 4.5, 18, 4.5]], 'rgba(255,220,170,0.25)', 0.7); ell(19.5, 5.5, 1.8, 3, '#d6a468', OL, 0.8); ell(19.5, 5.5, 0.8, 1.4, null, 'rgba(120,70,30,0.7)', 0.5);
            for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; poly([[12 + Math.cos(a) * 4.1, 14 + Math.sin(a) * 4.1], [12 + Math.cos(a + 0.18) * 5.3, 14 + Math.sin(a + 0.18) * 5.3], [12 + Math.cos(a + 0.4) * 4.1, 14 + Math.sin(a + 0.4) * 4.1]], '#c9d0da'); }
            circ(12, 14, 4.3, '#d4dae3', OL, 0.8); circ(12, 14, 1.2, '#5d6470'); lines([[9.5, 12, 11, 11.3]], 'rgba(255,255,255,0.7)', 0.7);
        } else if (t === 'kiln') {
            ell(12, 21.5, 10.5, 2.4, 'rgba(0,0,0,0.28)');
            rect(15, 0.8, 3.6, 6, '#7a4a32', OL, 0.8);
            c.beginPath(); c.moveTo(2 * u, 21.5 * u); c.lineTo(2 * u, 13 * u); c.arc(12 * u, 13 * u, 10 * u, Math.PI, 0); c.lineTo(22 * u, 21.5 * u); c.closePath(); fs(grad(3, 21, '#c8744a', '#8a4428'), OL, 1.1);
            lines([[2.5, 13, 21.5, 13], [2, 17, 22, 17], [7, 9.5, 7, 13], [17, 9.5, 17, 13], [12, 4, 12, 9], [4.5, 13, 4.5, 17], [19.5, 13, 19.5, 17], [12, 13, 12, 17]], 'rgba(60,20,8,0.4)', 0.7);
            c.beginPath(); c.moveTo(8 * u, 21.5 * u); c.lineTo(8 * u, 17.5 * u); c.arc(12 * u, 17.5 * u, 4 * u, Math.PI, 0); c.lineTo(16 * u, 21.5 * u); c.closePath(); fs('#2a1208', OL, 0.8);
            ell(12, 20, 3, 1.2, '#ff8a2a');
        } else if (t === 'loom') {
            shadow(3, 19.5, 19, 3.5);
            rect(3, 2.5, 2.4, 19.5, '#8a5a2b', OL, 0.8); rect(18.6, 2.5, 2.4, 19.5, '#8a5a2b', OL, 0.8);
            rect(3, 2.5, 18, 2.6, '#a8743e', OL, 0.8); rect(3, 12, 18, 2.2, '#a8743e', OL, 0.8);
            const th = []; for (let x = 6.2; x < 18.5; x += 1.5) th.push([x, 5.1, x, 12]); lines(th, '#efe2f4', 0.5);
            rect(5.4, 14.2, 13.2, 6.4, '#c08ac0', OL, 0.7); lines([[5.4, 16.3, 18.6, 16.3], [5.4, 18.5, 18.6, 18.5]], '#e8bce8', 0.7); rect(3, 20.2, 18, 2, '#6a4020', OL, 0.7);
        } else if (t === 'furn') {
            block(3, 8, 42, 37, 12, '#a3aab4', '#6f7682');
            lines([[3, 27, 45, 27], [3, 34, 45, 34], [3, 41, 45, 41], [10, 20, 10, 27], [24, 20, 24, 27], [38, 20, 38, 27], [6, 34, 6, 41], [42, 34, 42, 41]], 'rgba(0,0,0,0.3)', 0.8);
            circ(15, 14, 4, '#5d6470', OL, 0.8); rivets([[12.5, 12], [17.5, 12], [12.5, 16], [17.5, 16]]);
            rect(31, 0.6, 8, 14, '#7d838d', OL); rect(30, 0.6, 10, 2.6, '#4d525b', OL, 0.8); ell(35, 1.9, 3, 0.8, '#1d1f24');
            c.beginPath(); c.moveTo(15 * u, 45 * u); c.lineTo(15 * u, 33 * u); c.arc(24 * u, 33 * u, 9 * u, Math.PI, 0); c.lineTo(33 * u, 45 * u); c.closePath(); fs('#1a0d06', OL, 1);
            const g = c.createRadialGradient(24 * u, 42 * u, 0, 24 * u, 42 * u, 9 * u); g.addColorStop(0, 'rgba(255,200,80,0.95)'); g.addColorStop(0.5, 'rgba(255,110,30,0.6)'); g.addColorStop(1, 'rgba(255,80,20,0)'); c.fillStyle = g; c.fillRect(15 * u, 33 * u, 18 * u, 12 * u);
        } else if (t === 'anvil') {
            rrect(2, 5, 44, 40, 3, '#8f9196', OL); lines([[2, 16, 46, 16], [2, 27, 46, 27], [2, 38, 46, 38], [13, 5, 13, 45], [24, 5, 24, 45], [35, 5, 35, 45]], 'rgba(0,0,0,0.18)', 0.7);
            block(4, 7, 18, 22, 8, '#b06a42', '#7a4428'); rect(6, 9, 14, 4.5, '#2a1a12'); [[8, 11], [11.5, 10.5], [14, 12], [17, 10.8]].forEach(([a, b]) => circ(a, b, 0.9, '#ff7a2a'));
            ell(41, 13, 3.6, 2.7, '#6a4020', OL, 0.8); ell(41, 12.6, 2.6, 1.8, '#5fa8d8');
            ell(33, 37, 7.5, 3.6, '#6a4020', OL); ell(33, 36, 6.5, 2.8, '#8a5a2b');
            poly([[23.5, 27.5], [41.5, 27.5], [41.5, 30.5], [37, 31.2], [36.2, 35], [29.8, 35], [29, 31.2], [26, 31], [22, 28.6]], '#3d4350', OL, 1); lines([[24.5, 28.4, 41, 28.4]], 'rgba(255,255,255,0.4)', 0.8);
            lines([[10, 40, 20, 42.5]], '#7a4a22', 1.3); rrect(19, 40, 3.2, 4.4, 0.5, '#5d6470', OL, 0.6);
        } else if (t === 'magic') {
            rrect(2, 4, 44, 41, 4, '#3d3366', OL, 1.1); lines([[2, 15, 46, 15], [2, 26, 46, 26], [2, 37, 46, 37], [13, 4, 13, 45], [24, 4, 24, 45], [35, 4, 35, 45]], 'rgba(120,100,200,0.35)', 0.7);
            circ(24, 24.5, 15.5, 'rgba(160,120,255,0.12)', '#c9a4ff', 1.2); circ(24, 24.5, 11.5, null, '#a07ae8', 0.9);
            const star = off => poly([0, 1, 2].map(i => [24 + Math.cos(off + i * 2.094) * 11.5, 24.5 + Math.sin(off + i * 2.094) * 11.5]), null, '#dcc8ff', 0.8); star(-Math.PI / 2); star(Math.PI / 2);
            for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; circ(24 + Math.cos(a) * 13.5, 24.5 + Math.sin(a) * 13.5, 0.6, '#e8dcff'); }
            for (const [a, b] of [[6.5, 8.5], [41.5, 8.5], [6.5, 40], [41.5, 40]]) { ell(a, b + 3, 2.8, 1, 'rgba(0,0,0,0.35)'); poly([[a, b - 4], [a + 2.4, b], [a, b + 3], [a - 2.4, b]], '#cfaeff', OL, 0.8); poly([[a, b - 4], [a - 2.4, b], [a, b + 0.4]], 'rgba(255,255,255,0.45)'); }
        } else if (t === 'spring') {
            ell(12, 21.5, 10, 2.2, 'rgba(0,0,0,0.25)');
            circ(12, 13, 10.2, '#9aa3b2', OL, 1.1); const sg = []; for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5; sg.push([12 + Math.cos(a) * 7.2, 13 + Math.sin(a) * 7.2, 12 + Math.cos(a) * 10, 13 + Math.sin(a) * 10]); } lines(sg, 'rgba(0,0,0,0.3)', 0.7);
            circ(12, 13, 7.2, '#2a78c8', OL, 0.8); lines([[4.5, 8, 9, 4]], 'rgba(255,255,255,0.4)', 0.9);
        } else if (t === 'core') { // 🚩 旗の 台（石を 円く つんだ 土台。旗は drawB で 毎回・2026-12-07）
            ell(12, 20.5, 10, 3, 'rgba(0,0,0,0.3)');
            const oct = (r, ry, cy) => [0, 1, 2, 3, 4, 5, 6, 7].map(i => [12 + Math.cos(i * Math.PI / 4 + Math.PI / 8) * r, cy + Math.sin(i * Math.PI / 4 + Math.PI / 8) * ry]);
            poly(oct(9.5, 5.4, 17), '#5d6676', OL, 1.1); poly(oct(9.5, 5.4, 15.4), grad(10, 20, '#a9a294', '#6f6a5e'), OL, 1); poly(oct(4.2, 2.4, 15.4), '#4a4438', OL, 0.8);
        }
    }
    const CL = {
        el: {}, st: null, raf: 0, cam: { x: N / 2, y: N / 2, z: 2.2 }, tool: null, toolArg: null, tab: null, sel: null, speed: 1, bcat: 'def',
        isOpen() { return !!(this.el.root && !this.el.root.hidden); },
        activityKey() { return 'colony'; },
        best() { try { return JSON.parse(localStorage.getItem(BEST_KEY) || '{}'); } catch (e) { return {}; } },
        hasSave() { try { const o = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); return !!(o && o.v === VER); } catch (e) { return false; } },
        done(id) { return !!(this.st && this.st.research.done[id]); },

        // ---------------- 🗺 新しいマップ ----------------
        newGame(seed) {
            seed = seed || Math.floor(Math.random() * 2 ** 31);
            const r = rng(seed), nW = noiseMap(seed + 1, 13), nF = noiseMap(seed + 7, 8), nR = noiseMap(seed + 13, 7), nD = noiseMap(seed + 21, 5), nO = noiseMap(seed + 31, 6);
            const ter = new Uint8Array(N * N), obj = new Uint8Array(N * N), amt = new Uint8Array(N * N);
            const c = Math.floor(N / 2);
            const put = (i, o) => { obj[i] = o; amt[i] = NODE[o].hp; };
            for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
                const i = idx(x, y), d = Math.hypot(x - c, y - c), w = nW(x, y);
                if (w > 0.73 && d > 12) ter[i] = T_WATER; else if (w > 0.67 && d > 10) ter[i] = T_SAND; else ter[i] = nD(x, y) > 0.72 ? T_DIRT : T_GRASS;
                if (ter[i] === T_WATER || d < 6) continue;
                const f = nF(x, y), m = nR(x, y), o = nO(x, y), q = r();
                if (f > 0.58 && q < 0.5 + (f - 0.58) * 2) put(i, O_TREE);
                else if (m > 0.64 && q < 0.55) {
                    const far = d / (N / 2); // 遠いほど、めずらしい岩
                    put(i, o > 0.8 && far > 0.6 && q < 0.08 ? O_CRYS : o > 0.74 && far > 0.45 && q < 0.15 ? O_GOLD : o > 0.6 && q < 0.25 ? O_IRON : o < 0.3 && q < 0.25 ? O_COAL : O_ROCK);
                }
                else if (q < 0.04) put(i, O_BUSH);
                else if (q < 0.055 && d > 9) put(i, O_TREE);
            }
            // コアのまわりに、かならず少しずつある
            const near = (o, n, d0, d1) => { let k = 0; for (let t = 0; t < 600 && k < n; t++) { const a = r() * Math.PI * 2, dd = d0 + r() * (d1 - d0), x = Math.round(c + Math.cos(a) * dd), y = Math.round(c + Math.sin(a) * dd), i = idx(x, y); if (inb(x, y) && ter[i] !== T_WATER && !obj[i]) { put(i, o); k++; } } };
            near(O_TREE, 14, 6, 11); near(O_BUSH, 8, 6, 11); near(O_ROCK, 7, 7, 13); near(O_COAL, 3, 8, 14); near(O_IRON, 3, 10, 16);
            const st = {
                v: VER, seed, ter, obj, amt, trf: new Uint8Array(N * N), regrow: {}, day: 1, t: 0, coin: 60, blds: [], nextId: 1, ppl: [], mons: [], piles: [], shots: [], fx: [], hires: 0,
                research: { done: {}, cur: null, got: {}, prog: 0 },
                stats: { kills: 0, built: 0, gathered: 0, sold: 0, hired: 0, crafted: 0, bossKills: 0 }, over: false, spawnQ: []
            };
            { const M = this.mind(); st.iq = M.iq || 0; st.brain = M.brain ? JSON.parse(JSON.stringify(M.brain)) : { acts: {}, tpl: [] }; (st.brain.tpl || []).forEach(q => { delete q.bad; }); } // 🧠 前の 回の 頭の良さ・しつけを ひきつぐ（場所の ❌ は わすれる）
            this.st = st;
            this.addVeins(st, r);
            st.blds.push({ id: st.nextId++, type: 'core', x: c, y: c, hp: 400, maxHp: 400, done: true, prog: 1, got: {}, inv: { wood: 30, stone: 20, fiber: 10 }, cd: 0 });
            this.afterLoad();
            this.addPerson(c - 1.5, c + 1.5); this.addPerson(c + 2.5, c + 1.5);
            this.cam = { x: c + 0.5, y: c + 0.5, z: 2.2 };
            this.logs = [];
            this.save();
        },
        // ⛰ 鉱脈を置く（中心から遠いところに、まれに 2×2）。前の保存にもつける
        addVeins(st, r) {
            const c = Math.floor(N / 2), list = st.veins = [];
            for (let t = 0; t < 6000 && list.length < 9; t++) {
                const x = 1 + Math.floor(r() * (N - 3)), y = 1 + Math.floor(r() * (N - 3)), d = Math.hypot(x + 1 - c, y + 1 - c);
                if (d < 30) continue;
                const cells = [idx(x, y), idx(x + 1, y), idx(x, y + 1), idx(x + 1, y + 1)];
                if (cells.some(i => st.ter[i] === T_WATER || ROCKY.has(st.obj[i]) || (st.obj[i] >= O_VSTONE && st.obj[i] <= O_VEIN0))) continue;
                if (list.some(v => Math.hypot(v.x - x, v.y - y) < 12)) continue;
                const q = r(), far = d > 38;
                const o = far && q < 0.1 ? O_VCRYS : far && q < 0.25 ? O_VGOLD : q < 0.5 ? O_VIRON : q < 0.72 ? O_VCOAL : O_VSTONE;
                cells.forEach(i => { st.obj[i] = o; st.amt[i] = NODE[o].hp; delete st.regrow[i]; });
                list.push({ x, y, o });
            }
        },
        core() { return this.st.blds.find(b => b.type === 'core'); }, // 🚩 旗（2026-12-07 まで コア）
        // 🧢 班（人の id じゅんに 5人ずつ）。人数が 変わったときだけ 作りなおす
        squads() {
            const st = this.st; const last = st.ppl.length ? st.ppl[st.ppl.length - 1].id : 0; if (this._sqv && this._sqv.n === st.ppl.length && this._sqv.last === last && this._sqv.st === st) return this._sqv.v;
            const v = []; st.ppl.slice().sort((a, b) => a.id - b.id).forEach((p, i) => { const k = Math.floor(i / SQ_N); p.sq = k; (v[k] || (v[k] = [])).push(p); });
            this._sqv = { n: st.ppl.length, last, st, v }; return v;
        },
        leaderOf(p) { const v = this.squads()[p.sq]; return (v && ((!this.isNight() && v.find(q => !q.down && !q.sleeping)) || v.find(q => !q.down))) || null; }, // 昼に班長が休んでいる間は、次の人が引っぱる
        // 🚩 仕事がない班も、司令官がまとめる（2026-12-07「20人ぐらい雇うと統率能力がなくなる」）: 材料がたまると8割の人が仕事なしで、ばらばらに立っていた
        //   班ごとに かわりばんこ（24秒）: 見回り（班長のうしろに1列で町のまわりを歩く）か、旗の前に班ごとに並んで待つ。数秒ごとに考え直すので、仕事ができたらすぐ行く
        drillJob(p) {
            const st = this.st; if (st.ppl.length < 6 || this.isNight() || st.meet > 0 || !this.core()) return null;
            const L = this.leaderOf(p); if (!L) return null;
            const m = L !== p ? (L.job && L.job.k === 'drill' ? L.job.m : 'line') : (Math.floor(st.t / 24) + p.sq) % 2 ? 'tour' : 'line';
            if (m === 'tour' && L === p) { for (let i = 0; i < 12; i++) { const P = this.tourAt(p, (p.tp = p.tp == null ? p.sq * 5 : p.tp) % 12); if (P && Math.hypot(P[0] + 0.5 - p.x, P[1] + 0.5 - p.y) > 2) return { k: 'drill', m, x: P[0], y: P[1] }; p.tp++; } return { k: 'drill', m: 'line' }; }
            return { k: 'drill', m };
        },
        openNear(p, x, y, R) { const r = this.regAt(p.x, p.y); let best = null; for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) { const X = x + dx, Y = y + dy, d = dx * dx + dy * dy; if ((best && d >= best[2]) || !inb(X, Y) || !this.walk(X, Y) || this.occ[idx(X, Y)] || this.st.ter[idx(X, Y)] === T_WATER || (r && this.regAt(X, Y) !== r)) continue; best = [X, Y, d]; } return best; },
        tourAt(p, i) { const st = this.st, c = this.core(); let R = 8; for (const b of st.blds) if (b.done) R = Math.max(R, Math.hypot(b.x - c.x, b.y - c.y) + 3); R = Math.min(26, R); const a = i / 12 * Math.PI * 2; return this.openNear(p, Math.round(c.x + Math.cos(a) * R), Math.round(c.y + Math.sin(a) * R), 4); },
        lineAt(p) { const c = this.core(), k = p.sq || 0, i = Math.max(0, (this.squads()[k] || []).indexOf(p)); return this.openNear(p, c.x - 9 + (k % 4) * 6 + i - 2, c.y + 4 + Math.floor(k / 4) * 2, 4); },
        pById(id) { return this.st.ppl.find(q => q.id === id); },
        // 📣 司令官（2026-12-07）: 旗に 立って、班長に 仕事を 言う。班の 人は 班長と 同じ 仕事を 近くで する（ひとりずつ 全部を 考えない）
        //   st.cmdr = { f: { gather, build, craft, sell, guard, life: 力の入れぐあい 0〜3 }, hist: [{ d, s: { 項目: ★ } }] }（朝の報告の評価で変わる）
        cmdr() { const st = this.st, C0 = st.cmdr || (st.cmdr = {}); if (!C0.f) { const t = C0.tr || {}; C0.f = { gather: Math.max(0, t.gc || 0), craft: Math.max(0, -(t.gc || 0)), guard: Math.max(0, t.gw || 0), sell: Math.max(0, t.sk || 0) }; delete C0.tr; delete C0.stars; } return C0; }, // 前の「くせ」（tr）は1回だけ直す
        foc(k) { return this.cmdr().f[k] || 0; },
        cmdLv() { return 1 + this.iqLv(); },
        jobCat(j) {
            if (!j) return 'idle'; const k = j.k;
            if (j.src === 'sell' || (k === 'fetch' && j.sell)) return 'sell';
            if (k === 'node') { const D = NODE[this.st.obj[j.i]]; return D && D.tool === 'pick' ? 'mine' : 'gather'; }
            if (k === 'fetch' || k === 'deliver' || k === 'take' || k === 'pickup' || k === 'store') return 'haul';
            if (k === 'build' || k === 'repair' || k === 'craft' || k === 'research' || k === 'equip' || k === 'move') return k;
            if (k === 'clear') return 'tidy';
            if (k === 'farm' || k === 'fish' || k === 'dance') return k;
            if (k === 'meet' || k === 'chain') return k === 'meet' ? 'meet' : 'relay';
            if (k === 'fight' || k === 'patrol' || (k === 'camp' && j.arm)) return 'guard';
            if (k === 'camp' || (k === 'sleep' && j.night)) return 'home';
            if (k === 'sleep') return 'rest';
            if (k === 'drill') return j.m;
            return 'haul';
        },
        jobXY(j) {
            if (!j) return null; const st = this.st;
            if (j.i != null && j.i >= 0) return [j.i % N + 0.5, Math.floor(j.i / N) + 0.5];
            const id = j.b || j.to || j.from || j.s; const b = id && this.bmap.get(id); if (b) { const [w, h] = this.dims(b); return [b.x + w / 2, b.y + h / 2]; }
            if (j.m) { const m = st.mons.find(q => q.id === j.m); if (m) return [m.x, m.y]; }
            if (j.x != null && j.y != null) return [j.x + 0.5, j.y + 0.5];
            return null;
        },
        // 📒 きょうの 記録（朝の 報告に 出す）: st.rep = { day, n: 指図の数, sq: { 班: { ord, got, walk, idle, built, crafted, sold, down } }, tl: [{ t, s: [班ごとの 多かった 仕事] }], ev: [[t, 文]] }
        snapTl() {
            const R = this.rep(), v = this.squads(), s = [];
            v.forEach((g, i) => { const cnt = {}; g.forEach(p => { const S = this.repSq(i); S.walk += p.wd || 0; S.idle += p.idl || 0; p.wd = 0; p.idl = 0; const c = p.down ? 'idle' : p.sleeping ? (p.shelter ? 'home' : 'rest') : this.jobCat(p.job); cnt[c] = (cnt[c] || 0) + 1; }); s.push(Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0] || 'idle'); });
            if (R.tl.length < 24) R.tl.push({ t: Math.round(this.st.t), s });
        },
        rep() { const st = this.st; if (!st.rep || st.rep.day !== st.day) st.rep = { day: st.day, n: 0, sq: {}, tl: [], ev: [] }; return st.rep; },
        repSq(i) { const R = this.rep(); return R.sq[i] || (R.sq[i] = { ord: {}, got: {}, walk: 0, idle: 0, built: 0, crafted: 0, sold: 0, down: 0 }); },
        ev(text) { const R = this.rep(); if (R.ev.length < 40) R.ev.push([Math.round(this.st.t), text]); },
        // 📣 仕事を きめる（司令官が 言う）: 班長の 指図は 吹き出しと 線で 見せる
        command(p) {
            const j = this.findJob(p); if (!j) return null;
            const cat = this.jobCat(j), R = this.rep(), S = this.repSq(p.sq || 0), again = (j.k === 'camp' || j.k === 'sleep' || j.k === 'drill') && p.lastCat === cat; if (j.src) { p.ordSrc = j.src; p.ordN = j.k === 'node' ? [j.i, this.st.obj[j.i]] : null; } p.lastCat = cat; if (!again) { R.n++; S.ord[cat] = (S.ord[cat] || 0) + 1; } // 旗で 待つ・寝るの くりかえしは 1回
            if (!p.cmd && j.k === 'fetch' && j.src && j.src.startsWith('deliver') && !j.store && !j.sell && this.leaderOf(p) === p) { p.job = j; if (this.startRelay(p)) return j; } // 🔗
            if (!j.fol && !p.cmd && j.k !== 'camp' && this.leaderOf(p) === p && !['home', 'rest', 'idle', 'meet', 'line'].includes(cat)) {
                const N0 = JOBN[cat], c = this.core(), xy = this.jobXY(j), now = this.st.day * (DAY + NIGHT) + this.st.t, sd = p.said; if (sd && sd.c === cat && now - sd.at < 20) return j; // 同じ ことは 20秒 くりかえさない
                p.said = { c: cat, at: now };
                this.say = { text: `${sqName(p.sq)} ${N0[0]} ${N0[1]}`, col: sqCol(p.sq), t: 2.4 };
                if (c && xy) { this.cmdLines = (this.cmdLines || []).filter(l => l.t > 0).slice(-8); this.cmdLines.push({ x: xy[0], y: xy[1], col: sqCol(p.sq), t: 1.6 }); }
            }
            return j;
        },
        // 🔗 リレーで 運ぶ（2026-12-07）: 班長が 遠く（12マス〜）の 建てる 所へ 材料を 運ぶ とき、班の 人（2〜4人）が 道に ならんで 自分の 区間を 行き来して 手わたす
        //   st.relays = [{ id, from, to, item, pts: 区間の はし（k+1こ）, ppl: [区間ごとの 人], buf: 区間の はじめに 置いた 数, fly: とちゅうの 数 }]
        startRelay(L) {
            const st = this.st, j = L.job, from = this.bmap.get(j.from), to = this.bmap.get(j.to); if (!from || !to || j.out || this.isNight()) return null;
            if (Math.hypot(from.x - to.x, from.y - to.y) < 12) return null;
            const site = this.sites().find(q => q.b === to); if (!site || this.missing(site, j.item) < 4) return null; // 班長が 1回で 運べる ときは しない
            st.relays = st.relays || []; let Rl = st.relays.find(r => r.to === j.to && r.item === j.item); if (Rl) return Rl;
            const mates = this.squads()[L.sq].filter(q => q !== L && !q.down && !q.cmd && !q.sleeping && !this.carried(q) && !(q.job && ['fight', 'chain', 'sleep'].includes(q.job.k)));
            if (mates.length < 2) return null;
            const A = this.access(from), B = this.access(to); if (!A.size || !B.size) return null;
            const a0 = [...A][0], ax = a0 % N, ay = (a0 - ax) / N, pa = this.path(ax + 0.5, ay + 0.5, (x, y) => B.has(idx(x, y)), to.x, to.y); if (!pa || pa.length < 8) return null;
            const full = [[ax, ay], ...pa], k = Math.min(4, mates.length), pts = []; for (let i = 0; i <= k; i++) pts.push(full[Math.round(i * (full.length - 1) / k)]);
            Rl = { id: st.nextId++, from: j.from, to: j.to, item: j.item, sq: L.sq, pts, ppl: [], buf: new Array(k + 1).fill(0), fly: 0 }; st.relays.push(Rl);
            mates.sort((a, b) => Math.hypot(a.x - ax, a.y - ay) - Math.hypot(b.x - ax, b.y - ay)).slice(0, k).forEach((q, i) => { Rl.ppl[i] = q.id; q.job = { k: 'chain', rid: Rl.id, seg: i }; q.path = null; q.mar = 0; q.working = false; });
            this.say = { text: `${sqName(L.sq)} 🔗 リレーで 運べ！`, col: sqCol(L.sq), t: 2.5 }; this.ev(`🔗 ${sqName(L.sq)}が リレーで ${I[j.item].n}を 運んだ`);
            return Rl;
        },
        endRelay(Rl) { const st = this.st; st.relays = (st.relays || []).filter(r => r !== Rl); st.ppl.forEach(q => { if (q.job && q.job.k === 'chain' && q.job.rid === Rl.id) { q.job = null; q.path = null; q.working = false; } }); },
        // 🛤 道（2026-12-07）: 人が 通るたびに 数える → ROAD_AT 回で 道に なる（水・建物・木や岩の マスは ならない）。朝ごとに 数は 6わりに
        tread(i) {
            const st = this.st, tf = st.trf || (st.trf = new Uint8Array(N * N)); if (tf[i] < 255) tf[i]++;
            if (tf[i] >= ROAD_AT && st.ter[i] !== T_ROAD && st.ter[i] !== T_WATER && !this.occ[i] && !st.obj[i]) { st.ter[i] = T_ROAD; this.tileDirty(i); if (this._roadDay !== st.day) { this._roadDay = st.day; this.ev('🛤 道が できた'); } }
        },
        onRoad(p) { const x = Math.floor(p.x), y = Math.floor(p.y); return inb(x, y) && this.st.ter[idx(x, y)] === T_ROAD; },
        // 🚶 班長の 後ろを 1列で 歩く（班長が 遠くへ 行くとき・近くに いる 人だけ）
        march(p, dt) {
            const L = this.pById(p.mar), tr = L && L.trail;
            if (!L || L.down || L.sleeping || !L.path || L.path.length < 2 || !tr || !tr.length || !p.job) { p.mar = 0; p.marW = false; return false; }
            const k = Math.min(tr.length - 1, (p.mrank || 1) * 2), [tx, ty] = tr[tr.length - 1 - k], gx = tx + 0.5, gy = ty + 0.5, dx = gx - p.x, dy = gy - p.y, d = Math.hypot(dx, dy), sp = this.speedOf(p) * dt * 1.08;
            if (d > 0.05) { const m = Math.min(sp, d); p.x += dx / d * m; p.y += dy / d * m; { const ct = Math.floor(p.y) * N + Math.floor(p.x); if (p.trI !== ct) { p.trI = ct; this.tread(ct); } } if (Math.abs(dx) > d * 0.35) p.face = dx < 0 ? -1 : 1; p.walkT = (p.walkT || 0) + dt; p.wd = (p.wd || 0) + m; p.marW = true; } else p.marW = false;
            p.working = false; return true;
        },
        flagCol() { return TOWN[(this.st && this.st.tlv) || 0][2]; }, // 🚩 旗の 色（人が ふえると 変わる）
        townName() { const st = this.st; return TOWN_N[(st.seed >>> 0) % TOWN_N.length] + TOWN[st.tlv || 0][1]; },
        checkTown() {
            const st = this.st, n = st.ppl.length; let lv = 0; TOWN.forEach((t, i) => { if (n >= t[0]) lv = i; });
            if (lv <= (st.tlv || 0)) return false;
            st.tlv = lv; const nm = this.townName(); this.ev(`🎉 ${nm}に なった`); this.log(`🎉 ${nm}に なった！ 旗が 新しく なった`); this.say = { text: `🎉 ${nm}！`, col: TOWN[lv][2], t: 4 };
            st.ppl.forEach(q => { if (!q.down && !q.sleeping) q.jumpT = 0.7; }); snd('win', { gap: 0 });
            if (this.el && this.el.dialog && this.el.dialog.hidden && !st.over && !this.visit) this.dialog(`🎉 ${nm}に なった！`, `人が ${n}人に なった。
旗が 新しく なった。${lv === TOWN.length - 1 ? '\nお金で都を育てられるようになった。' : ''}`, [...(lv === TOWN.length - 1 ? [['👑 都づくり', () => this.openCity()]] : []), ['▶ つづける', () => {}]], 'cl-stop', '🚩');
            return true;
        },
        addPerson(x, y) {
            const st = this.st, used = new Set(st.ppl.map(p => p.name));
            const name = NAMES.find(n => !used.has(n)) || ('ひと' + (st.ppl.length + 1));
            const p = { id: st.nextId++, name, x, y, role: 'auto', hp: BASE_HP, inv: {}, eq: Object.assign({}, STARTER), cmd: null, job: null, path: null, cd: 0, down: false, sleeping: false, col: ['#ffd6a8', '#f2c08a', '#e6a874', '#ffe0c4'][st.ppl.length % 4] };
            st.ppl.push(p); this.assignBeds();
            return p;
        },
        maxHp(p) { return Math.round((BASE_HP + ((I[p.eq.armor] || {}).hp || 0)) * this.city('hp')); },
        capP(p) { return BASE_CAP + ((I[p.eq.bag] || {}).bag || 0); },
        // ---------------- 💾 保存 ----------------
        save() {
            const st = this.st; if (!st || st.over || this.visit) return false; // 🏘 見ている 町は 保存しない
            const o = Object.assign({}, st, { ter: b64(st.ter), obj: b64(st.obj), amt: b64(st.amt), trf: b64(st.trf || new Uint8Array(N * N)), ppl: st.ppl.map(p => Object.assign({}, p, { job: null, path: null })), shots: [], fx: [] });
            try { localStorage.setItem(SAVE_KEY, JSON.stringify(o)); } catch (e) { return false; }
            this.saveMind();
            try { if (window.Meta && Meta.flushPlay) Meta.flushPlay(); } catch (e) {} // ⏱ オートセーブといっしょに、遊んだ時間も計算して保存
            this._saveT = 0; this.savedAt = Date.now(); this.showSaved(); return true;
        },
        // 🧠 ひきつぐ 頭の良さ・しつけ
        mind() { try { const m = JSON.parse(localStorage.getItem(MIND_KEY) || 'null'); return m && typeof m === 'object' ? m : {}; } catch (e) { return {}; } },
        saveMind() { const st = this.st; if (!st || this.visit) return; try { localStorage.setItem(MIND_KEY, JSON.stringify({ iq: Math.round((st.iq || 0) * 10) / 10, brain: st.brain || null, at: Date.now() })); } catch (e) {} },
        load() {
            let o = null; try { o = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch (e) { o = null; }
            o = this.fromSave(o, true); if (!o) return false;
            this.st = o; this.afterLoad(); this.logs = [];
            const c = this.core(); this.cam = { x: c.x + 0.5, y: c.y + 0.5, z: 2.2 };
            return true;
        },
        // 保存の 形 → 動かせる 形（mine: 自分の 町なら ひきつぐ 頭の良さも まぜる）。読めなければ null
        fromSave(o, mine) {
            if (!o || o.v !== VER || !o.ter) return null;
            o.ter = unb64(o.ter); o.obj = unb64(o.obj); o.amt = unb64(o.amt); // 前の保存（数のならび）も読める
            o.trf = o.trf ? unb64(o.trf) : new Uint8Array(N * N); if (o.trf.length !== N * N) o.trf = new Uint8Array(N * N); // 🛤 通った 回数
            if (o.ter.length !== N * N || o.obj.length !== N * N || o.amt.length !== N * N || !Array.isArray(o.ppl) || !Array.isArray(o.blds) || !o.blds.some(b => b.type === 'core')) return null;
            if (mine) { const M = this.mind(); if (o.iq === undefined) o.iq = Math.max(M.iq || 0, ...(o.ppl || []).map(p => p.iq || 0)); else o.iq = Math.max(o.iq, M.iq || 0); if (!o.brain && M.brain) o.brain = JSON.parse(JSON.stringify(M.brain)); } // 🧠 前は 人ごと → みんなで 1つ
            o.shots = []; o.fx = []; o.relays = []; o.brain = o.brain || { acts: {}, tpl: [] }; o.spawnQ = o.spawnQ || []; o.regrow = o.regrow || {}; o.piles = o.piles || [];
            // 2026-12-03: 岩・鉱石はもどらなくなったので、前の「もどる予定」とがれきを消す。鉱脈がなければつける
            for (const k of Object.keys(o.regrow)) { const g = o.regrow[k]; if (ROCKY.has(g.o)) { if (o.obj[+k] === O_RUBBLE) o.obj[+k] = 0; delete o.regrow[k]; } }
            if (!o.veins) this.addVeins(o, rng(o.seed + 99));
            o.mons = o.mons || []; o.research = o.research || { done: {}, cur: null, got: {}, prog: 0 }; o.stats = o.stats || { kills: 0, built: 0, gathered: 0, sold: 0, hired: 0, crafted: 0, bossKills: 0 };
            return o;
        },
        // 🏘 ほかの人の 町を 見る（2026-12-07）: サーバー（towns.js）に 一覧を もらう → えらぶと 保存を もらって、見る 画面（👀）で 動かす
        //   見ている あいだは 自分の 町は 止めて とっておく（this._own）。見ている 町は 保存しない・記録や お知らせも 出さない（this.visit）
        sendWs(o) { try { if (typeof socket !== 'undefined' && socket && socket.readyState === WebSocket.OPEN) { socket.send(JSON.stringify(o)); return true; } } catch (e) {} return false; },
        askTowns() { if (!this.sendWs({ type: 'town_list' })) this.flash('⚠ サーバーに つながっていません'); },
        onServer(d) {
            if (!this.isOpen()) return;
            if (d.type === 'town_list') { if (d.ok === false) { this.flash(d.text || ''); return; } this.townList(d.list || []); }
            else if (d.type === 'town_data') { if (!d.ok) { this.flash(d.text || 'この 町は 見られない'); return; } this.visitTown(d.raw, d.name); }
        },
        townList(list) {
            const body = this.el.dbody; body.innerHTML = ''; body.className = 'bg-panel cl-towns';
            body.appendChild(mk('h3', '', '🏘 ほかの 町'));
            if (!list.length) body.appendChild(mk('p', '', 'まだ 見られる 町が ない'));
            const box = mk('div', 'cl-twl');
            list.forEach(t => {
                const b = mk('button', 'cl-tw'), lv = Math.max(0, Math.min(TOWN.length - 1, t.tlv | 0)), fl = mk('i', 'cl-twf'); fl.style.background = TOWN[lv][2];
                b.append(fl, mk('b', '', TOWN_N[(t.seed >>> 0) % TOWN_N.length] + TOWN[lv][1]), mk('small', '', `${t.name}さん・👥${t.ppl}人・${t.day}日目`));
                b.onclick = () => { if (!this.sendWs({ type: 'town_get', pid: t.pid })) this.flash('⚠ サーバーに つながっていません'); else b.disabled = true; };
                box.appendChild(b);
            });
            const row = mk('div', 'bg-choice'), cl = mk('button', '', 'とじる'); cl.onclick = () => { this.el.dialog.hidden = true; }; row.appendChild(cl);
            body.append(box, row); this.el.dialog.hidden = false;
        },
        visitTown(raw, name) {
            let o = null; try { o = JSON.parse(raw); } catch (e) { o = null; }
            o = this.fromSave(o, false); if (!o) { this.flash('この 町は 見られない'); return false; }
            if (!this.visit) this._own = { st: this.st, cam: this.cam, logs: this.logs, speed: this.speed };
            this.visit = { name: String(name || '').slice(0, 20) }; this.st = o; this.resetCaches(); this.afterLoad(); this.logs = [];
            const c = this.core(); this.cam = { x: c.x + 0.5, y: c.y + 0.5, z: 2.4 };
            this.el.dialog.hidden = true; this.speed = 1; this.toggleWatch(true); return true;
        },
        endVisit() {
            if (!this.visit) return; const o = this._own; this.visit = null; this._own = null;
            if (o) { this.st = o.st; this.cam = o.cam; this.logs = o.logs; this.speed = o.speed; }
            this.resetCaches(); this.afterLoad();
        },
        resetCaches() { this._fire = null; this._mtg = null; this.fdist = null; this.say = null; this.cmdLines = []; this._sqv = null; this._unc = null; this._idleT = 0; this._fullStop = false; this.sel = null; this.tool = null; },
        afterLoad() { this.mapDirty = true; this.rebuildOcc(); },

        // ---------------- 🧱 マスの中身 ----------------
        rebuildOcc() {
            const st = this.st, occ = this.occ = new Int32Array(N * N);
            for (const b of st.blds) { const D = B[b.type]; for (let dy = 0; dy < (D.h || 1); dy++) for (let dx = 0; dx < (D.w || 1); dx++) occ[idx(b.x + dx, b.y + dy)] = b.id; }
            this.bmap = new Map(st.blds.map(b => [b.id, b]));
            this.flowDirty = true; this.accCache = new Map();
        },
        bAt(x, y) { if (!inb(x, y)) return null; const id = this.occ[idx(x, y)]; return id ? this.bmap.get(id) : null; },
        dims(b) { const D = B[b.type]; return [D.w || 1, D.h || 1]; },
        // 人が歩けるか（できている「床でも扉でもない」建物は通れない）
        walk(x, y) {
            if (!inb(x, y)) return false;
            const i = idx(x, y), st = this.st;
            if (solidObj(st.obj[i]) || st.ter[i] === T_WATER) return false; // 🌊 水は わたれない（2026-12-05）・🌲 木は通りぬけられる
            const id = this.occ[i]; if (id) { const b = this.bmap.get(id), D = B[b.type]; if (b.done && !D.floor && !D.door) return false; }
            return true;
        },
        // 敵が通れない（こわして進む）
        blockM(b) { return b.done && !B[b.type].floor; },
        // となりの歩けるマス（ここに立って、出し入れ・建てる・作る）
        access(b) {
            if (this.accCache.has(b.id)) return this.accCache.get(b.id);
            const [w, h] = this.dims(b), out = new Set();
            for (let y = b.y - 1; y <= b.y + h; y++) for (let x = b.x - 1; x <= b.x + w; x++) { if (x >= b.x && x < b.x + w && y >= b.y && y < b.y + h) continue; if (this.walk(x, y)) out.add(idx(x, y)); }
            this.accCache.set(b.id, out); return out;
        },
        // 🗺 つながっている 所の 地図（2026-12-07「同じ 行動を くりかえす」）: 歩いて 行ける マスに 同じ 番号。行けない 相手を 仕事に えらぶと、失敗 → また 同じ 指図 に なる
        //   ななめは 両どなりが 通れる ときだけ なので 上下左右だけで 正しい。通れる 所が 変わると accCache が 新しく なる → そのとき 作りなおす
        regs() {
            if (this._rg && this._rg.k === this.accCache) return this._rg;
            const a = new Int32Array(N * N), size = [0], q = new Int32Array(N * N);
            for (let s0 = 0; s0 < N * N; s0++) {
                if (a[s0] || !this.walk(s0 % N, (s0 / N) | 0)) continue;
                const id = size.length; let h = 0, t = 0; q[t++] = s0; a[s0] = id;
                while (h < t) { const i = q[h++], x = i % N, y = (i - x) / N; for (const [X, Y] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) { if (!inb(X, Y)) continue; const j = idx(X, Y); if (!a[j] && this.walk(X, Y)) { a[j] = id; q[t++] = j; } } }
                size.push(t);
            }
            return this._rg = { k: this.accCache, a, size };
        },
        regAt(x, y) { x = Math.floor(x); y = Math.floor(y); return inb(x, y) ? this.regs().a[idx(x, y)] : 0; },
        reachSet(p, set) { const r = this.regAt(p.x, p.y); if (!r) return set.size > 0; const a = this.regs().a; for (const i of set) if (a[i] === r) return true; return false; },
        reach(p, b) { return this.reachSet(p, this.access(b)); },
        reachXY(p, x, y) { const r = this.regAt(p.x, p.y); if (!r) return true; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (this.regAt(x + dx, y + dy) === r) return true; return false; },
        // みんなが いる 所（いちばん 人が 多い 番号）
        mainReg() {
            const st = this.st, G = this.regs(); if (this._mr && this._mr.G === G && this._mr.st === st && this._mr.t === st.t) return this._mr.v;
            const n = {}; let v = 0; for (const p of st.ppl) { if (p.down) continue; const r = this.regAt(p.x, p.y); if (r) { n[r] = (n[r] || 0) + 1; if (!v || n[r] > n[v]) v = r; } }
            this._mr = { G, st, t: st.t, v }; return v;
        },
        noWay(b) { const r = this.mainReg(); if (!r) return !this.access(b).size; const a = this.regs().a; for (const i of this.access(b)) if (a[i] === r) return false; return true; },
        // 🚪 小さな 所に とじこめられた 人（3秒）→ みんなが いる 所の いちばん 近い マスへ
        freeTrap(p, dt) {
            const r = this.regAt(p.x, p.y), m = this.mainReg(); if (!r || !m || r === m || p.cmd || this.regs().size[r] >= 60) { p.trapT = 0; return; }
            if ((p.trapT = (p.trapT || 0) + dt) < 3) return; p.trapT = 0;
            let best = null; const a = this.regs().a, px = Math.floor(p.x), py = Math.floor(p.y);
            for (let y = Math.max(0, py - 12); y <= Math.min(N - 1, py + 12); y++) for (let x = Math.max(0, px - 12); x <= Math.min(N - 1, px + 12); x++) if (a[idx(x, y)] === m) { const d = Math.hypot(x - px, y - py); if (!best || d < best[2]) best = [x, y, d]; }
            if (best) { p.x = best[0] + 0.5; p.y = best[1] + 0.5; p.path = null; p.job = null; p.mar = 0; p.working = false; }
        },
        nodeAccess(i) { const x = i % N, y = (i - x) / N, out = new Set(); for (const [dx, dy] of DIRS) if (this.walk(x + dx, y + dy)) out.add(idx(x + dx, y + dy)); return out; },
        // ---------------- 🚶 A*（人の道）: goal(x, y) のどれかに着く ----------------
        path(sx, sy, goal, hx, hy, maxN) {
            sx = Math.floor(sx); sy = Math.floor(sy);
            if (!inb(sx, sy)) return null;
            if (goal(sx, sy)) return [];
            const g = (this._pg || (this._pg = new Float32Array(N * N))).fill(1e9), from = (this._pf || (this._pf = new Int32Array(N * N))).fill(-1), cl = (this._pc || (this._pc = new Uint8Array(N * N))).fill(0), h = new Heap(); // 毎回作らない（60人でも軽く）
            const s0 = idx(sx, sy); g[s0] = 0; h.push(Math.hypot(sx - hx, sy - hy), s0);
            let n = 0; maxN = maxN || N * N; // 2026-12-07: 7000マスで打ち切ると、マップの端から町へ帰れない（「そこへは行けない」）
            while (h.size && n < maxN) {
                const [, i] = h.pop(), x = i % N, y = (i - x) / N; if (cl[i]) continue; cl[i] = 1; n++; // 1マスは1回だけ（前は同じマスを何度も数えて、上限に早く着いていた）
                if (i !== s0 && goal(x, y)) { const out = []; let k = i; while (k !== s0) { out.push([k % N, Math.floor(k / N)]); k = from[k]; } return out.reverse(); }
                for (const [dx, dy] of DIRS) {
                    const nx = x + dx, ny = y + dy; if (!this.walk(nx, ny)) continue;
                    if (dx && dy && (!this.walk(x + dx, y) || !this.walk(x, y + dy))) continue;
                    const j = idx(nx, ny), ng = g[i] + (dx && dy ? 1.414 : 1);
                    if (!cl[j] && ng < g[j]) { g[j] = ng; from[j] = i; h.push(ng + Math.hypot(nx - hx, ny - hy) * 1.05, j); }
                }
            }
            return null;
        },
        // ---------------- 👾 モンスターの道（ねらう 人までの きょり。壁は通れるけれど遠い） ----------------
        //   2026-12-07: コアでは なく 人へ。外に いる 人の マスと、人が 寝ている 家の マスから（いくつも）。家は こわしに 来る
        monTargets() {
            const st = this.st, out = new Set();
            for (const p of st.ppl) { if (p.down) continue; if (this.safe(p)) { const b = this.bmap.get(p.restBed); if (b) out.add(idx(b.x, b.y)); } else out.add(idx(Math.min(N - 1, Math.max(0, Math.floor(p.x))), Math.min(N - 1, Math.max(0, Math.floor(p.y))))); }
            return [...out];
        },
        flow() {
            const st = this.st, d = this.fdist = new Float32Array(N * N).fill(1e9), h = new Heap(), c = this.core();
            const src = this.monTargets(); if (!src.length && c) src.push(idx(c.x, c.y)); if (!src.length) return;
            const S0 = new Set(src); for (const s of src) { d[s] = 0; h.push(0, s); }
            const hard = j => { if (solidObj(st.obj[j]) || st.ter[j] === T_WATER) return true; const id = this.occ[j]; if (id) return this.blockM(this.bmap.get(id)); return false; };
            while (h.size) {
                const [k, i] = h.pop(); if (k > d[i]) continue;
                const x = i % N, y = (i - x) / N;
                for (const [dx, dy] of DIRS) {
                    const nx = x + dx, ny = y + dy; if (!inb(nx, ny)) continue;
                    const j = idx(nx, ny); if (solidObj(st.obj[j]) || st.ter[j] === T_WATER) continue; // 🌊 とばないモンスターは 水を わたれない（2026-12-05）
                    if (dx && dy && (hard(idx(x + dx, y)) || hard(idx(x, y + dy)))) continue;
                    let cost = dx && dy ? 1.414 : 1;
                    const id = this.occ[j]; if (id && !S0.has(j) && (!c || id !== c.id)) { const b = this.bmap.get(id); if (this.blockM(b)) cost += 4 + b.hp / 40; }
                    if (d[i] + cost < d[j]) { d[j] = d[i] + cost; h.push(d[j], j); }
                }
            }
            this.flowDirty = false;
        },

        // ---------------- 📦 しまう場所 ----------------
        stores() { return this.st.blds.filter(b => b.done && B[b.type].cap); },
        used(b) { return sum(b.inv || {}); },
        capB(b) { return Math.round(B[b.type].cap * this.city('cap')); },
        free(b) { return this.capB(b) - this.used(b); },
        total() { const o = {}; for (const b of this.stores()) for (const k in b.inv) addTo(o, k, b.inv[k]); return o; },
        totalCap() { let a = 0, u = 0; for (const b of this.stores()) { a += this.capB(b); u += this.used(b); } return [u, a]; },
        // 運ぶ途中の数（建てる場所へ「入ってくる」・しまう場所から「出ていく」）
        inbound(to, item) { let n = 0; for (const p of this.st.ppl) { const j = p.job; if (j && j.to === to && j.item === item && !j.sell && (j.k === 'fetch' || j.k === 'deliver')) n += j.n; } return n; },
        outbound(from, item) { let n = 0; for (const p of this.st.ppl) { const j = p.job; if (j && j.k === 'fetch' && j.from === from && j.item === item) n += j.n; else if (j && j.k === 'equip' && j.from === from && j.item === item) n += 1; } return n; },
        avail(b, item) { return ((b.inv || {})[item] || 0) - this.outbound(b.id, item); },
        availOut(b, item) { return ((b.out || {})[item] || 0) - this.outbound(b.id, item); },
        outFrom(p, item, not) { let best = null; for (const b of this.st.blds) { if (b === not || !b.out || this.availOut(b, item) <= 0 || !this.reach(p, b)) continue; const d = Math.hypot(b.x - p.x, b.y - p.y); if (!best || d < best.d) best = { b, d }; } return best && best.b; },
        // 材料のいる場所（建てる・グレードアップ・作る・研究）
        sites() {
            const st = this.st, out = [];
            for (const b of st.blds) {
                if (!b.done) { if (!this.needRes(b)) out.push({ b, need: B[b.type].cost, got: b.got }); continue; } // 🧪 研究が まだの 予定地には 運ばない
                if (b.up) { out.push({ b, need: B[b.up.to].cost, got: b.up.got }); continue; }
                if (b.batch) out.push({ b, need: RC.find(r => r.id === b.batch.r).in, got: b.batch.got, craft: true });
            }
            const lab = this.lab(); if (lab && st.research.cur && !lab.up) out.push({ b: lab, need: R.find(r => r.id === st.research.cur).cost, got: st.research.got, research: true });
            return out;
        },
        missing(s, item) { return (s.need[item] || 0) - ((s.got || {})[item] || 0) - this.inbound(s.b.id, item); },
        ready(s) { for (const k in s.need) if (((s.got || {})[k] || 0) < s.need[k]) return false; return true; },
        lab() { return this.st.blds.find(b => b.type === 'lab' && b.done); },
        // いちばん近くて、となりに立てるしまう場所
        nearStore(p, test) {
            let best = null;
            for (const b of this.stores()) { if (!test(b)) continue; if (!this.reach(p, b)) continue; const d = Math.hypot(b.x - p.x, b.y - p.y); if (!best || d < best.d) best = { b, d }; }
            return best && best.b;
        },

        // ---------------- 🔨 建てる ----------------
        canPlace(type, x, y) {
            const D = B[type], st = this.st; // 2026-12-06: 研究が まだでも 予定地は おける・木や 岩の 上も おける（人が どけてから 建てる）
            for (let dy = 0; dy < (D.h || 1); dy++) for (let dx = 0; dx < (D.w || 1); dx++) {
                const X = x + dx, Y = y + dy; if (!inb(X, Y)) return 'ここには置けない';
                const i = idx(X, Y);
                if (st.ter[i] === T_WATER || this.occ[i]) return 'ここには置けない';
                if (D.plant && (NODE[st.obj[i]] || st.obj[i] === O_SPROUT)) return 'ここには 植えられない';
                if (st.mons.some(m => Math.floor(m.x) === X && Math.floor(m.y) === Y)) return 'モンスターがいる';
            }
            if (D.shore && !this.shoreDir(x, y)) return '水のとなりに置いてね';
            return '';
        },
        shoreDir(x, y) { return [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([dx, dy]) => inb(x + dx, y + dy) && this.st.ter[idx(x + dx, y + dy)] === T_WATER) || null; },
        place(type, x, y) {
            const why = this.canPlace(type, x, y) || this.coinWhy(type); if (why) return why;
            const D = B[type], st = this.st; if (D.coin) st.coin -= D.coin; // 👑 記念の建物は、置くときに払う
            for (let dy = 0; dy < (D.h || 1); dy++) for (let dx = 0; dx < (D.w || 1); dx++) { const i = idx(x + dx, y + dy); if (st.obj[i] && !NODE[st.obj[i]]) { st.obj[i] = 0; delete st.regrow[i]; this.tileDirty(i); } } // 残骸・苗は どける（木や 岩は 人が とってから）
            const b = { id: st.nextId++, type, x, y, hp: Math.round(D.hp * 0.3), maxHp: D.hp, prog: 0, done: false, cd: 0, got: {} };
            if (D.cap) b.inv = {}; if (D.prod) { b.q = []; b.out = {}; } if (D.crop) b.grow = 0; if (D.shore) b.wd = this.shoreDir(x, y);
            st.blds.push(b); this.rebuildOcc(); this.clSnd('place', { gap: 30 });
            return '';
        },
        // 🪓 予定地の 下に 木や 岩が ある（とってから 建てる）・🧪 研究が まだ
        nodesUnder(b) { const D = B[b.type], st = this.st, out = []; for (let dy = 0; dy < (D.h || 1); dy++) for (let dx = 0; dx < (D.w || 1); dx++) { const X = b.x + dx, Y = b.y + dy; if (!inb(X, Y)) continue; const i = idx(X, Y); if (NODE[st.obj[i]]) out.push(i); } return out; },
        needRes(b) { const D = B[b.type]; return !b.done && !!D.need && !this.done(D.need); },
        startUpgrade(b) {
            const D = B[b.type]; if (!b.done || !D.up || b.up) return '';
            const T = B[D.up]; if (T.need && !this.done(T.need)) return `🧪 研究「${(R.find(r => r.id === T.need) || {}).name}」がいる`;
            b.up = { to: D.up, got: {}, prog: 0 }; snd('click', { gap: 30 }); return '';
        },
        // こわす: 入っていたもの・運んであった材料・半分の材料を、その場におく
        remove(b) {
            if (b.type === 'core') return;
            if (b.tq && !b.aiOk && !b.pen) { this.st.blds.forEach(q => { if (q.grp === b.grp) q.pen = true; }); this.tplScore(b.tq, -1, '🗑 すぐ こわされた'); } // 🧠 考えて 建てたのを すぐ こわされた → 👎
            const st = this.st, D = B[b.type], drop = {};
            for (const k in b.got || {}) addTo(drop, k, b.got[k]);
            if (b.done) for (const k in D.cost) addTo(drop, k, Math.floor(D.cost[k] / 2));
            for (const k in b.inv || {}) addTo(drop, k, b.inv[k]);
            for (const k in b.out || {}) addTo(drop, k, b.out[k]);
            if (b.up) for (const k in b.up.got) addTo(drop, k, b.up.got[k]);
            if (b.batch) for (const k in b.batch.got) addTo(drop, k, b.batch.got[k]);
            if (b.type === 'lab' && st.research.cur && this.lab() === b) { for (const k in st.research.got) addTo(drop, k, st.research.got[k]); st.research.got = {}; }
            if (D.coin) { const c = b.paid || b.done ? Math.floor(D.coin / 2) : D.coin; st.coin += c; if (c) this.flash(`💰${c}が戻った`); } // 👑 建てる前なら全部・建てたあとなら半分
            st.blds = st.blds.filter(x => x !== b);
            if (sum(drop)) this.pile(b.x + 0.5, b.y + 0.5, drop);
            st.ppl.forEach(p => { if (p.bed === b.id) { p.bed = 0; p.sleeping = false; } if (p.job && (p.job.to === b.id || p.job.from === b.id || p.job.b === b.id)) { p.job = null; p.path = null; } });
            this.rebuildOcc(); this.assignBeds();
        },
        pile(x, y, items) {
            const st = this.st, near = st.piles.find(q => Math.hypot(q.x - x, q.y - y) < 0.8);
            if (near) { for (const k in items) addTo(near.inv, k, items[k]); return; }
            st.piles.push({ id: st.nextId++, x: Math.floor(x) + 0.5, y: Math.floor(y) + 0.5, inv: Object.assign({}, items) });
        },
        bedSlots() { const out = []; for (const b of this.st.blds) { const n = b.done ? (B[b.type].beds || 0) : 0; for (let i = 0; i < n; i++) out.push(b.id); } return out; },
        assignBeds() {
            const st = this.st, cnt = {}; this.bedSlots().forEach(s => { cnt[s] = (cnt[s] || 0) + 1; });
            const used = {};
            st.ppl.forEach(p => { if (p.bed && cnt[p.bed] && (used[p.bed] || 0) < cnt[p.bed]) used[p.bed] = (used[p.bed] || 0) + 1; else p.bed = 0; });
            st.ppl.forEach(p => { if (p.bed) return; const id = Object.keys(cnt).map(Number).find(s => (used[s] || 0) < cnt[s]); if (id) { p.bed = id; used[id] = (used[id] || 0) + 1; } });
        },
        hireCost(h) { return Math.round(40 * Math.pow(1.08, h == null ? this.st.hires : h)); }, // 2026-12-06「人の動きを 見るのが すき → 多く やとえるように」1.4倍 → 1.08倍（10人目 1157 → 86・20人目 → 186・40人目 → 869）
        hire() {
            const st = this.st, c = this.hireCost(); if (st.ppl.length >= MAXP) { snd('error'); this.flash(`雇えるのは${MAXP}人まで`); return false; } if (st.coin < c) { snd('error'); return false; }
            st.coin -= c; st.hires++; st.stats.hired++;
            const k = this.core(), p = this.addPerson(k.x + 0.5 + (Math.random() - 0.5) * 2, k.y + 1.5);
            this.log(`👤 ${p.name} を雇った！`); this.clSnd('hire', { gap: 0 });
            this.emitStat(); return true;
        },
        // 💰 売る（しまってあるところから。コアから先に）・市場があると1.5倍
        sellPrice(k) { return Math.round(I[k].p * (this.st.blds.some(b => b.type === 'market' && b.done) ? 1.5 : 1)); },
        sell(k, n) {
            const st = this.st; let left = n, got = 0;
            for (const b of this.stores().sort((a, c) => (c.type === 'core') - (a.type === 'core'))) { const t = Math.min(left, Math.max(0, this.avail(b, k))); if (t <= 0) continue; addTo(b.inv, k, -t); left -= t; got += t; if (!left) break; }
            if (!got) return 0;
            const c = got * this.sellPrice(k); st.coin += c; st.stats.sold += c; this.clSnd('coin', { gap: 20 }); return c;
        },
        startResearch(id) {
            const st = this.st, r = R.find(x => x.id === id); if (!r || st.research.done[id] || st.research.cur) return false;
            if (r.need && !this.done(r.need)) return false;
            st.research.cur = id; st.research.got = {}; st.research.prog = 0; snd('click'); return true;
        },
        // 🔧 たりない材料（しまう場所にもない数）。{ アイテム: 数 }（2026-12-05）
        //   2026-12-06「ぜんぜん製造をしてくれません」: 製造だけでなく 建てる・グレードアップ・研究に いる分も 数える（板・レンガ などが 作る順番に 入る）。夜の 新しい 建物は のぞく
        //   build = true: 建てる・グレードアップ・研究の 分だけ（採取の人が 先に とる もの）
        lacks(build) {
            const st = this.st, ck = build ? '_lkB' : '_lk'; if (this[ck] && this[ck].t === st.t && this[ck].st === st) return this[ck].v;
            const T = Object.assign({}, this.total()), out = {};
            for (const b of st.blds) for (const k in b.out || {}) addTo(T, k, b.out[k]); // 作って まだ とり出していない 分
            const night = this.isNight();
            for (const b of this.stores()) if (this.noWay(b)) for (const k in b.inv) addTo(T, k, -b.inv[k]); // 行けない 箱の 中身は ないのと 同じ
            for (const s of this.sites()) { if ((night && !s.b.done) || (build && s.craft) || this.noWay(s.b)) continue; for (const k in s.need) { const m = this.missing(s, k); if (m > 0) addTo(out, k, m); } }
            for (const k in out) { out[k] -= T[k] || 0; if (out[k] <= 0) delete out[k]; }
            this[ck] = { t: st.t, st, v: out }; return out;
        },
        // 🧠 材料が たりないとき 製造と 採取の どちらを 先にするか、みんなで 決める（2026-12-06「判断できるようにして」・1秒に1回）
        //   craft: 採取の人も 先に とりに行く ／ half: 採取の人の 半分だけ ／ gather: 採取の人は ふだんの 採取（製造の人は いつも とりに行く）
        //   建てる・研究に いる → 製造 ／ ふだんの 材料（木・石・繊維・石炭）が 2つ以上 すくない → 採取 ／ 1つ → 半分ずつ ／ ほかは たりている → 製造
        craftFirst() {
            const st = this.st; if (this._cf && this._cf.t === st.t && this._cf.st === st) return this._cf.v;
            const L = this.lacks(), raw = Object.keys(L).filter(k => RAW[k]); let v = null;
            if (raw.length) {
                const T = this.total(), item = raw[0];
                const forBuild = st.blds.some(b => b.batch && b.q && b.q[0] && b.q[0].auto && b.q[0].r === b.batch.r && raw.some(k => this.missing({ b, need: RC.find(r => r.id === b.batch.r).in, got: b.batch.got }, k) > 0));
                const low = ['wood', 'stone', 'fiber', 'coal'].filter(k => !raw.includes(k) && (T[k] || 0) < 15);
                v = forBuild ? { first: 'craft', item, why: '建てるのに いる' }
                    : low.length >= 2 ? { first: 'gather', item, why: `${I[low[0]].n}なども すくない` }
                    : low.length === 1 ? { first: 'half', item, why: `${I[low[0]].n}も すくない` }
                    : { first: 'craft', item, why: 'ほかの材料は ある' };
            }
            const key = v ? v.first + v.item : '';
            if (key !== (this._cfKey || '')) { this._cfKey = key; if (v) this.log(`🧠 ${I[v.item].n}が たりない → ${v.first === 'gather' ? '採取を 先に' : v.first === 'half' ? '製造と 採取を 半分ずつ' : '製造を 先に'}・${v.why}`); }
            this._cf = { t: st.t, st, v }; return v;
        },
        // 🔧 たりないものが 作るもの（板・鉄・布 など）なら、作る場所の順番に 自分で入れる。同じ場所なら そちらを先に
        autoCraft() {
            const st = this.st, L = this.lacks();
            for (const k in L) {
                if (RAW[k]) continue;
                const r = RC.find(x => x.out[k] && (!x.need || this.done(x.need))); if (!r) continue;
                const bs = st.blds.filter(b => b.type === r.at && b.done && !b.up); if (!bs.length) continue;
                if (bs.some(b => (b.batch && b.batch.r === r.id) || (b.q || []).some(q => q.r === r.id))) continue;
                const b = bs.find(b => b.batch && RC.find(x => x.id === b.batch.r).in[k]) || bs[0], n = Math.ceil(L[k] / r.out[k]);
                b.q = b.q || [];
                if (b.batch && RC.find(x => x.id === b.batch.r).in[k]) { const got = b.batch.got; b.batch = null; if (sum(got)) this.pile(b.x + 0.5, b.y + 0.5, got); b.q.unshift({ r: r.id, n, auto: true }); }
                else b.q.push({ r: r.id, n, auto: true });
                this.log(`🔧 ${I[k].n}が たりないので、${B[b.type].name}で つくる`);
            }
        },
        // 🗡 人が 自分で 武器・防具・道具を 作る（2026-12-06「武器や防具も自分で作るように」）
        //   いちばん よわい 人より 強くて、作る場所・研究が あり、材料が しまう場所に そろっている（ほかに たりない分を のこして）ものを 1つずつ。しまってある よいものが あれば 作らない（equip で つける）
        autoGear() {
            const st = this.st, live = st.ppl.filter(p => !p.down); if (!live.length) return null;
            if (st.blds.some(b => (b.q || []).some(q => q.gear))) return null;
            const T = this.total(), L = this.lacks(), val = k => k ? (I[k].t || 0) + (I[k].rng ? 0.5 : 0) : 0;
            for (const [slot] of SLOTS) {
                const worst = Math.min(...live.map(p => val(p.eq[slot])));
                if (Object.keys(T).some(k => I[k] && I[k].slot === slot && val(k) > worst && T[k] > 0)) continue;
                const r = RC.filter(r => { const k = Object.keys(r.out)[0]; return I[k] && I[k].slot === slot && val(k) > worst && (!r.need || this.done(r.need)) && st.blds.some(b => b.type === r.at && b.done && !b.up) && Object.keys(r.in).every(m => (T[m] || 0) >= r.in[m] + (L[m] || 0)); })
                    .sort((a, b) => val(Object.keys(b.out)[0]) - val(Object.keys(a.out)[0]))[0];
                if (!r) continue;
                const it = I[Object.keys(r.out)[0]], me = live.find(p => val(p.eq[slot]) === worst), a = this.allow('gear', 'gear:' + r.id, `自分の ${it.ic}${it.n}を 作って いい？`, { r: r.id }, 'craft', me);
                if (a === 'ask') return null; if (!a) continue; // 🙋 聞いている・だめ → ほかの 場所
                return this.doGear(r.id) ? r.id : null;
            }
            return null;
        },
        doGear(rid) {
            const r = RC.find(x => x.id === rid), b = r && this.st.blds.find(x => x.type === r.at && x.done && !x.up); if (!b) return false;
            b.q = b.q || []; b.q.push({ r: r.id, n: 1, auto: true, gear: true });
            this.log(`🗡 ${I[Object.keys(r.out)[0]].n}を 自分で 作る`); return true;
        },
        // 💰 人が 自分で 売る（2026-12-06「人が物を売れるように」）: つかわないもの・みんなが もっと よい 装備を 持っている 装備・しまう場所が いっぱいの ときの あまり
        //   売るものは st.sellQ に 入れて、運ぶ人が しまう場所から 市場（なければ コア）へ 持っていって 売る（fetch の sell）
        sellAt() { const m = this.st.blds.find(b => b.type === 'market' && b.done); return m || this.core(); },
        sellCand() {
            const st = this.st, T = this.total(), L = this.lacks(), live = st.ppl.filter(p => !p.down); if (!live.length) return null;
            const Q = st.sellQ || [], qd = k => Q.filter(q => q.item === k).reduce((a, q) => a + q.n, 0), val = k => (I[k].t || 0) + (I[k].rng ? 0.5 : 0);
            const [u, a] = this.totalCap(), full = a > 0 && u >= a * 0.85, cap = this.stockCap(), Bn = this.brain(), cd = st.askCD || {}, keep = full && st.ppl.filter(p => p.job && p.job.k === 'drill').length >= 5 ? Math.round(cap * 0.6) : cap; // 手があいた班が多いときは、多めに売って また集める
            let best = null;
            for (const k in T) {
                const D = I[k]; if (!D || !(T[k] > 0) || L[k] || (Bn.trust || {})['sell:' + k] === 'no' || cd['sell:' + k] > 0) continue;
                const left = T[k] - qd(k); if (left <= 0) continue;
                let n = 0, why = '';
                if (D.slot) { const worst = Math.min(...live.map(p => p.eq[D.slot] ? val(p.eq[D.slot]) : 0)); if (val(k) <= worst) { n = left; why = 'みんな もっと よいものを 持っている'; } }
                else if (!USED.has(k)) { n = left; why = 'つかわない'; }
                else if ((full && left > keep) || left > cap * (1.5 - 0.17 * this.foc('sell'))) { n = left - keep; if (n >= 10) n = Math.floor(n / 10) * 10; why = 'たくさん ある'; } // 🪵 木 ×30 など // 📣 売る くせ（+）で 早めに 売る
                if (n > 0 && (!best || n * D.p > best.n * I[best.item].p)) best = { item: k, n, why };
            }
            return best;
        },
        autoSell() {
            const st = this.st; if (!st || st.over) return null; // 🌙 夜でも 聞く（2026-12-06）
            const c = this.sellCand(); if (!c) return null;
            const D = I[c.item], a = this.allow('sell', 'sell:' + c.item, `${D.ic}${D.n} ×${c.n}を 売って いい？ 💰+${c.n * this.sellPrice(c.item)}`, { item: c.item, n: c.n }, 'haul');
            if (a === true) { this.doSell(c.item, c.n); return c.item; }
            return null;
        },
        doSell(item, n) { const st = this.st; st.sellQ = st.sellQ || []; const q = st.sellQ.find(q => q.item === item); if (q) q.n += n; else st.sellQ.push({ item, n }); this.log(`💰 ${I[item].n}を 売りに 行く`); return true; },
        // 🙋 してもいい？（2026-12-06「人が勝手に何かをするときは確認を取って」）: ✅ いい・❌ だめ・♾ これからは 聞かずに いい・🚫 もう しない
        //   st.brain.trust = { 'gear:ssword': 'ok' | 'no', 'sell:gel': … }・st.ask = { k, key, text, by, age, data }（1つずつ）・❌ は しばらく 聞かない（st.askCD）
        //   返り: true する / false しない / 'ask' 聞いている
        //   2026-12-06「して いい？は 消して」: ASK = false のときは 聞かずに する（売る・やとう・装備を 作る・休む・かたづける）。聞く しくみは のこす（テストは ASK = true）
        ASK: false,
        allow(k, key, text, data, role, whoP) {
            if (!this.ASK) return true;
            const st = this.st, Bn = this.brain(), tr = (Bn.trust || (Bn.trust = {}))[key];
            if (tr === 'no' || ((st.askCD || {})[key] > 0)) return false;
            if (tr === 'ok' || Bn.ask === false) return true;
            if (st.ask) return st.ask.key === key ? 'ask' : false;
            const live = st.ppl.filter(p => !p.down), who = whoP || live.find(p => this.hasRole(p, role)) || live.find(p => this.hasRole(p, 'auto')) || live[0];
            st.ask = { k, key, text, by: who ? who.id : 0, age: 0, data }; this._hk = null; this._pk = ''; this.renderHint();
            this.log(`🙋 ${who ? who.name : ''}「${text}」`); snd('click', { gap: 0 }); return 'ask';
        },
        askAns(a) { // 'yes' | 'no' | 'always' | 'never'
            const st = this.st, Q = st && st.ask; if (!Q) return false;
            st.ask = null; this._hk = null; this._pk = '';
            const Bn = this.brain(); Bn.trust = Bn.trust || {};
            if (a === 'always') Bn.trust[Q.key] = 'ok'; else if (a === 'never') Bn.trust[Q.key] = 'no';
            if (a === 'yes' || a === 'always') { if (Q.k === 'gear') this.doGear(Q.data.r); else if (Q.k === 'sell') this.doSell(Q.data.item, Q.data.n); else if (Q.k === 'hire') this.doHire(Q.data.n); else if (Q.k === 'tidy') this.doTidy(Q.data.o); else if (Q.k === 'rest') { const rp = st.ppl.find(p => p.id === Q.data.pid); if (rp) rp.restOK = true; } this.flash(a === 'always' ? '♾ これからは 聞かずに する' : '✅ する'); }
            else { if (a === 'no') { st.askCD = st.askCD || {}; st.askCD[Q.key] = 120; } this.flash(a === 'never' ? '🚫 もう しない' : '❌ やめる'); }
            this.renderAll(); this.renderHint(); return true;
        },
        // 👥 人を やとう（ねどこが あいていて お金が あるとき・2人まで）
        autoHire() {
            const st = this.st; if (!st || st.over) return null; // 🌙 夜でも 聞く（2026-12-06）
            const free = Math.min(this.bedSlots().length, MAXP) - st.ppl.length; if (free <= 0) return null;
            let n = 0, cost = 0, h = st.hires; while (n < Math.min(2, free)) { const c = this.hireCost(h); if (st.coin < cost + c) break; cost += c; h++; n++; }
            if (!n) return null;
            const a = this.allow('hire', 'hire', `人を ${n}人 やとって いい？ 💰${cost}`, { n }, 'auto');
            if (a === true) { this.doHire(n); return n; } return null;
        },
        doHire(n) { let k = 0; for (let i = 0; i < n; i++) if (this.hire()) k++; return k; },
        // 🧹 コアの まわりの 切り株・かれたしげみ・がれきを かたづけて いい？（種類ごと）
        autoTidy() {
            const st = this.st; if (!st || st.over) return null; // 🌙 夜でも 聞く（2026-12-06）
            const c = this.core(); if (!c) return null;
            const cnt = {}; for (let y = Math.max(0, c.y - 12); y <= Math.min(N - 1, c.y + 12); y++) for (let x = Math.max(0, c.x - 12); x <= Math.min(N - 1, c.x + 12); x++) { const i = idx(x, y), o = st.obj[i]; if (CLEARABLE.has(o) && !(st.tidy || []).includes(i)) cnt[o] = (cnt[o] || 0) + 1; }
            const o = +Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0]; if (!o) return null;
            const a = this.allow('tidy', 'tidy:' + o, `${REMNANT[o]}を ${cnt[o]}こ かたづけて いい？`, { o }, 'build');
            if (a === true) { this.doTidy(o); return o; } return null;
        },
        doTidy(o) { const st = this.st, c = this.core(); if (!c) return 0; st.tidy = st.tidy || []; let n = 0; for (let y = Math.max(0, c.y - 12); y <= Math.min(N - 1, c.y + 12); y++) for (let x = Math.max(0, c.x - 12); x <= Math.min(N - 1, c.x + 12); x++) { const i = idx(x, y); if (st.obj[i] === o && !st.tidy.includes(i)) { st.tidy.push(i); n++; } } if (n) this.log(`🧹 ${REMNANT[o]}を かたづける`); return n; },
        // 🛏 休んで いい？（体力が へったとき。✅ で その人だけ・♾ で みんな 聞かずに）
        restOk(p) { if (p.restOK) return true; return this.allow('rest', 'rest', '休んで いい？', { pid: p.id }, null, p) === true; },
        trustName(key) { const [k, id] = key.split(':'); if (k === 'hire') return '👥 人を やとう'; if (k === 'rest') return '🛏 休む'; if (k === 'tidy') return `🧹 ${REMNANT[+id] || ''}を かたづける`; if (k === 'gear') { const r = RC.find(x => x.id === id), it = r && I[Object.keys(r.out)[0]]; return it ? `${it.ic}${it.n}を 作る` : key; } if (k === 'sell') return I[id] ? `${I[id].ic}${I[id].n}を 売る` : key; return key; },
        queueCraft(b, rid, n) {
            const r = RC.find(x => x.id === rid); if (!r || !b || r.at !== b.type || (r.need && !this.done(r.need))) return false;
            const q = b.q.find(x => x.r === rid); if (q) q.n += n; else b.q.push({ r: rid, n });
            snd('click', { gap: 20 }); return true;
        },

        // ---------------- ⏱ 進める ----------------
        isNight() { return this.st.t >= DAY; },
        update(dt) {
            const st = this.st; if (!st || st.over) return;
            if (st.ppl.length && st.ppl.every(p => p.down)) { this.gameOver(); return; } // 🛡 みんな たおれたら 終わり（2026-12-07）
            if (st.meet > 0) { st.meet -= dt; if (st.meet <= 0) { st.ppl.forEach(q => { if (q.job && q.job.k === 'meet') { if (q.job.at) q.jumpT = 0.7; q.job = null; q.path = null; } }); this.say = { text: '🙌 きょうも たのむ！', col: '#e8c050', t: 2.5 }; } }
            this._twT = (this._twT || 0) - dt; if (this._twT <= 0) { this._twT = 1; this.checkTown(); } // 🏘
            this._wvT = (this._wvT || 0) - dt; if (this._wvT <= 0) { this._wvT = 0.5; this.waves(); } // 👋
            if (this.isRain() && !this._rainEv) { this._rainEv = st.day; this.ev('🌧 雨が ふった'); } else if (!this.isRain()) this._rainEv = 0;
            this._tlT = (this._tlT || 0) - dt; if (this._tlT <= 0) { this._tlT = (DAY + NIGHT) / 18; this.snapTl(); } // 📒 いま 何を しているか（朝の 報告の 表）
            if (this.say && (this.say.t -= dt) <= 0) this.say = null; if (this.cmdLines) this.cmdLines.forEach(l => { l.t -= dt; });
            this._fT = (this._fT || 0) - dt; if (st.mons.length && (!this.fdist || this._fT <= 0)) { this.flow(); this._fT = 0.5; } // 👾 人へ 向かう 道（人が 動くので 0.5秒ごと）
            const before = st.t; st.t += dt;
            if (before < DAY - FORE && st.t >= DAY - FORE) this.foretell(); // 🌙 夜の知らせ
            if (before < DAY && st.t >= DAY) this.dusk();
            if (st.t >= DAY + NIGHT) { st.t -= DAY + NIGHT; this.dawn(); }
            if (st.spawnQ.length && this.isNight()) { while (st.spawnQ.length && st.spawnQ[0].at <= st.t) this.spawn(st.spawnQ.shift()); }
            // 製造: 次に作るものを決める（できたものが8こたまったら止まる）
            for (const b of st.blds) if (B[b.type].prod && b.done && !b.up && !b.batch && ((b.q && b.q.length) || b.loop) && sum(b.out) < 8) { const q = b.q && b.q[0], r = RC.find(x => x.id === (q ? q.r : b.loop)); if (r && (!r.need || this.done(r.need))) b.batch = { r: r.id, got: {}, prog: 0 }; else if (q) b.q.shift(); else b.loop = null; } // 🔁 順番がなければ「ずっと作る」
            this._btT = (this._btT || 0) - dt; if (this._btT <= 0) { this._btT = 1; this.beltTick(); } // 🏭 運び道
            this._lfT = (this._lfT || 0) + dt; if (this._lfT >= 1) { this.lifeTick(this._lfT); this._lfT = 0; } if (st.fest) this.festStep(dt); // 🍲🎪
            this._acT = (this._acT || 0) - dt; if (this._acT <= 0) { this._acT = 1; this.autoCraft(); }
            this._agT = (this._agT || 0) - dt; if (this._agT <= 0) { this._agT = 5; this.autoGear(); } // 🗡 武器・防具・道具を 自分で
            if (SELF_BUILD) { this._abT = (this._abT || 0) - dt; if (this._abT <= 0) { this._abT = 12; this.autoBuild(); } } else if (st.prop) st.prop = null; // 🧠 考えて建てる（12秒に1回だけ）
            this._asT = (this._asT || 0) - dt; if (this._asT <= 0) { this._asT = 10; this.autoSell(); } // 💰 自分で 売る
            this._ahT = (this._ahT || 0) - dt; if (this._ahT <= 0) { this._ahT = 20; this.autoHire(); this.autoTidy(); } // 👥 やとう・🧹 かたづける
            if (st.askCD) for (const k in st.askCD) if ((st.askCD[k] -= dt) <= 0) delete st.askCD[k];
            if (st.sellQ && st.sellQ.length) { const T = this.total(); st.sellQ = st.sellQ.filter(q => q.n > 0 && ((T[q.item] || 0) > 0 || st.ppl.some(o => (o.inv[q.item] || 0) > 0))); }
            if (st.ask && (st.ask.age += dt) > 120) { st.ask = null; this._hk = null; this._pk = ''; this.renderHint(); } // 🙋 返事が ないまま → やめる
            if (st.prop && (st.prop.age += dt) > 120) { st.prop = null; this._hk = null; this._pk = ''; this.renderHint(); } // 返事が ないまま → 聞くのを やめる
            for (const p of st.ppl) this.person(p, dt);
            this._nwT = (this._nwT || 0) - dt; if (this._nwT <= 0) { this._nwT = 3; for (const b of st.blds) { if (b.done || !this.noWay(b)) { if (b.nw) b.nw = false; } else if (!b.nw) { b.nw = true; this.log(`⚠ ${B[b.type].name}へ 行く 道が ない`); } } }
            this.idleCheck(dt);
            this.separate(dt);
            for (const m of st.mons) this.monster(m, dt);
            if (st.under && st.under.length) this.updUnder(dt); // 🕳
            st.mons = st.mons.filter(m => !m.gone && (m.hp > 0 || (this.kill(m), false)));
            this.defense(dt);
            for (const s of st.shots) s.t += dt; st.shots = st.shots.filter(s => s.t < s.dur);
            for (const f of st.fx) f.t += dt; st.fx = st.fx.filter(f => f.t < f.dur);
            if (st.ppl.length && st.ppl.every(p => p.down)) this.gameOver();
        },
        // 👥 人どうしが重ならないように、少しずつはなす（止まっている人は、今のマスの中で動く）
        //   歩いている人は、うしろへは押さない（正面からぶつかっても止まらない）。横へだけよけて（それぞれ自分の右へ）すれちがう
        //   横へよける速さは、歩く速さより遅く（よけるのが強いと、まわりをぐるぐる回ってしまう）
        separate(dt) {
            const L = this.st.ppl.filter(p => !p.down && !this.safe(p)), R0 = 0.46, cap = 1.4 * (dt || 1 / 60);
            const head = p => { if (!p.path || !p.path.length) return null; const [tx, ty] = p.path[0], hx = tx + 0.5 - p.x, hy = ty + 0.5 - p.y, h = Math.hypot(hx, hy); return h > 1e-3 ? [hx / h, hy / h] : null; };
            // ⚡ 2026-12-06 人が 多くても 軽く: マスごとに 分けて、となりの マスの 人とだけ くらべる（前は 全員どうし）
            const G = new Map(), key = (X, Y) => X * 4096 + Y;
            L.forEach((p, i) => { const k = key(Math.floor(p.x), Math.floor(p.y)); let a = G.get(k); if (!a) G.set(k, a = []); a.push(i); });
            for (let a = 0; a < L.length; a++) { const X = Math.floor(L[a].x), Y = Math.floor(L[a].y); for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) { const cell = G.get(key(X + ox, Y + oy)); if (cell) for (const b of cell) if (b > a) this.sepPair(L[a], L[b], R0, cap, head); } }
        },
        sepPair(p, q, R0, cap, head) {
            {
                let dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy);
                if (d >= R0) return;
                const hp = head(p), hq = head(q);
                if (hp || hq) {
                    const push = Math.min((R0 - d) * 0.15, cap), ux = d > 1e-4 ? dx / d : 0, uy = d > 1e-4 ? dy / d : 0;
                    [[p, hp, -1], [q, hq, 1]].forEach(([w, h, sg]) => {
                        if (!h) { if (d > 1e-4) this.nudge(w, sg * ux * push, sg * uy * push); return; } // 止まっている人は、はなれる
                        const rx = -h[1], ry = h[0]; let s = sg * (ux * rx + uy * ry); s = Math.abs(s) < 0.25 ? 1 : Math.sign(s);
                        this.nudge(w, rx * s * push, ry * s * push);
                    });
                    return;
                }
                const push = (R0 - d) / 2 * 0.5;
                if (d < 1e-4) { const ang = (p.id * 2.39996 + q.id) % (Math.PI * 2); dx = Math.cos(ang); dy = Math.sin(ang); d = 1; } // ぴったり同じ場所: 人ごとに決まった向きへ
                this.nudge(p, -dx / d * push, -dy / d * push); this.nudge(q, dx / d * push, dy / d * push);
            }
        },
        nudge(p, ax, ay) {
            let nx = p.x + ax, ny = p.y + ay;
            if (!p.path || !p.path.length) { const tx = Math.floor(p.x), ty = Math.floor(p.y); nx = Math.max(tx + 0.12, Math.min(tx + 0.88, nx)); ny = Math.max(ty + 0.12, Math.min(ty + 0.88, ny)); }
            if (this.walk(Math.floor(nx), Math.floor(ny))) { p.x = nx; p.y = ny; }
        },
        // 🌙 夜の知らせ（2026-12-11「夕方に予告して選ばせる」）: 夜の FORE 秒前に 今夜くる敵と 方角を決めて 見せる。dusk はそれを使う
        planNight() {
            const st = this.st, day = st.day, list = [], r = rng(st.seed + day * 977);
            let left = 2 + day * 2 + Math.floor(Math.pow(day, 1.5));
            if (day % 5 === 0) { list.push('boss'); left -= 12; }
            const kinds = Object.keys(MON).filter(k => !MON[k].boss && MON[k].from <= day), COST = { troll: 8, golem: 4, turtle: 3, digger: 2, slime: 1, crow: 1 };
            while (left > 0) { const k = kinds[Math.floor(r() * kinds.length)], c = COST[k] || 1.5; list.push(k); left -= c; }
            const dirs = 1 + Math.min(3, Math.floor(day / 3)), base = r() * Math.PI * 2;
            st.plan = { day, dirs: Array.from({ length: dirs }, (_, i) => ({ a: base + i * Math.PI * 2 / dirs, n: {} })), q: list.map((k, i) => ({ k, at: DAY + 2 + (i / list.length) * NIGHT * 0.55, a: base + (i % dirs) * Math.PI * 2 / dirs + (r() - 0.5) * 0.7, r: r(), d: i % dirs })) };
            st.plan.q.forEach(q => { const n = st.plan.dirs[q.d].n; n[q.k] = (n[q.k] || 0) + 1; });
            return st.plan;
        },
        dirName(a) { const N8 = ['東', '南東', '南', '南西', '西', '北西', '北', '北東']; return N8[((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8]; },
        nightText(P) { return P.dirs.map(d => `${this.dirName(d.a)}から ${Object.keys(d.n).map(k => MON[k].ic + d.n[k]).join(' ')}`); },
        foretell() {
            const st = this.st, P = this.planNight(); if (this.visit) return;
            this.log(`🌙 もうすぐ夜。${this.nightText(P).join('・')}`); this.ev(`🌙 今夜: ${this.nightText(P).join('・')}`); this.clSnd('night', { gap: 0 }); this._nk = '';
        },
        dusk() {
            this.eat(); this.st.fest = null; this.st.trader = null;
            const st = this.st, day = st.day, P = st.plan && st.plan.day === day ? st.plan : this.planNight(), list = P.q.map(q => q.k);
            st.spawnQ = P.q.map(q => ({ k: q.k, at: q.at, a: q.a, r: q.r }));
            this.log(`🌙 ${day}日目の夜。👾 ${list.length}体 来る！${day % 5 === 0 ? ' 👑 まおうも いる！' : ''} 🏠 みんな 家へ 帰る`);
            st.ppl.forEach(p => { if (!p.down && !p.cmd && p.job && !['fight', 'sleep'].includes(p.job.k)) { p.job = null; p.path = null; p.working = false; p.think = 0; } }); // 🏃 仕事を やめて 帰る
            this.say = { text: '🌙 みんな 家へ！', col: '#7a7fa8', t: 3 }; st.meet = 0;
            this.clSnd('night', { gap: 0 });
        },
        dawn() {
            const st = this.st;
            this.snapTl(); const rep = this.rep(); st.lastRep = rep; // 📜 きのうの 記録
            { const tf = st.trf; if (tf) for (let i = 0; i < tf.length; i++) if (tf[i]) tf[i] = (tf[i] * 0.6) | 0; } // 🛤 通った 数は 少しずつ わすれる
            st.meet = 7; this.say = { text: '☀ 朝の 集まり！', col: '#e8c050', t: 4 }; // 🙌 朝は 旗の まわりに 集まってから 仕事へ（2026-12-07）
            st.day++;
            { const r = rng((st.seed ^ Math.imul(st.day, 2654435761)) >>> 0); r(); r(); if (r() < 0.35) { const a = 15 + r() * 70; st.rain = { d: st.day, a, b: Math.min(DAY - 5, a + 30 + r() * 40) }; } else st.rain = null; } // 🌧 雨の 日（日を すすめた あとに きめる。前だと きのうの 雨に なって ふらない）
            st.mons.forEach(m => st.fx.push({ k: 'puff', x: m.x, y: m.y, t: 0, dur: 0.6 })); st.mons = []; st.spawnQ = []; st.under = []; st.plan = null; this._nk = '';
            this.gainIq(null, 1 + st.ppl.filter(p => !p.down).length * 0.5); // 🧠 夜を こえると 少し かしこく（みんなで 1つ）
            { const g = new Map(); st.blds.forEach(b => { if (b.tq && !b.aiOk && b.done) { b.aiOk = true; g.set(b.grp, b.tq); } }); g.forEach(id => this.tplScore(id, 1)); } // 🧠 考えて 建てたのが 夜を こえた → 👍
            st.ppl.forEach(p => { if (p.down) { p.down = false; p.hp = Math.round(this.maxHp(p) * 0.3); } if (p.shelter) { p.shelter = false; p.sleeping = false; p.restBed = 0; p.job = null; } if (p.job && (p.job.k === 'fight' || p.job.k === 'patrol' || p.job.k === 'camp')) p.job = null; });
            // 残骸がもとにもどる
            for (const k of Object.keys(st.regrow)) { const g = st.regrow[k]; if (--g.d <= 0) { const i = +k; if (!this.occ[i] && (st.obj[i] === NODE[g.o].rem || st.obj[i] === O_SPROUT)) { st.obj[i] = g.o; st.amt[i] = NODE[g.o].hp; this.tileDirty(i); this.accCache = new Map(); this.flowDirty = true; } delete st.regrow[k]; } }
            this.morningLife();
            this.log(`☀ ${st.day}日目の朝。${st.day - 1}日目の夜を守りきった！`);
            this.clSnd('dawn', { gap: 0 });
            if (this.visit) return; // 🏘 見ている 町は 記録しない
            const b = this.best(); if (st.day - 1 > (b.days || 0)) try { localStorage.setItem(BEST_KEY, JSON.stringify({ days: st.day - 1, ppl: st.ppl.length, at: Date.now() })); } catch (e) {}
            try { if (window.Meta) Meta.emit(KIND, 'result', { night: true, days: st.day - 1, ppl: st.ppl.length }); } catch (e) {}
            this.emitStat(); this.save();
            if (this.REPORT && rep.n > 0) this.morningReport(rep); // 📜 朝の 報告（時間が 止まる）
        },
        // ---------------- 🍲 くらし（2026-12-08）: 畑・鶏・料理・行商人・お祭り。どれも1秒に1回か、朝と夕方だけ計算する（重くしない） ----------------
        lifeTick(dt) {
            const st = this.st; if (!this.isNight()) { const v = dt / (DAY * 0.75) * (this.isRain() ? 2 : 1); for (const b of st.blds) if (b.done && B[b.type].crop && !(b.grow >= 1)) b.grow = Math.min(1, (b.grow || 0) + v); }
            { const r = st.t < 3 ? 1 : st.t > DAY - 34 && st.t < DAY - 31 ? 2 : 0, k = r && st.day * 2 + r; if (k && st.rung !== k && st.blds.some(b => b.type === 'bell' && b.done)) { st.rung = k; snd('bell', { gap: 0 }); } } // 🔔 朝と夕方
            this.autoCook(); if (!st.fest && this.festOk() && st.t > DAY - 36 && st.t < DAY - 30) this.festStart();
        },
        // 台所があれば、人数分のごはんを自分で作る。やぐらがあれば、ごちそうも1つ
        autoCook() {
            const st = this.st, ks = st.blds.filter(b => b.type === 'kitchen' && b.done && !b.up); if (!ks.length || ks.some(b => b.q.length || b.batch)) return null;
            const T = this.total(), have = k => ks.reduce((n, b) => n + ((b.out || {})[k] || 0), T[k] || 0), can = r => Object.keys(r.in).every(k => (T[k] || 0) >= r.in[k]) && (!r.need || this.done(r.need));
            const F0 = RC.find(r => r.id === 'feast'), want = st.blds.some(b => b.type === 'stage' && b.done) && have('feast') < 1; let r = null;
            if (want && can(F0)) r = F0;
            else if (have('meal') < st.ppl.length) { const keep = want && have('meal') * 2 >= st.ppl.length ? F0.in : {}; r = ['omelet', 'grill', 'soup'].map(id => RC.find(q => q.id === id)).find(q => can(q) && Object.keys(q.in).every(k => T[k] - q.in[k] >= (keep[k] || 0))); } // 半分そろったら、ごちそうの材料を残す
            if (!r) return null; ks[0].q.push({ r: r.id, n: 1, auto: true }); return r.id;
        },
        takeOut(k, n) { let left = n; for (const b of this.stores()) { const t = Math.min(left, Math.max(0, this.avail(b, k))); if (t > 0) { addTo(b.inv, k, -t); left -= t; } if (left <= 0) break; } return n - left; },
        eat() {
            const st = this.st, L = st.ppl.filter(p => !p.down).sort((a, b) => a.hp - b.hp), n = this.takeOut('meal', L.length); if (!n) return 0;
            L.slice(0, n).forEach(p => { p.fed = st.day + 1; st.fx.push({ k: 'txt', x: p.x, y: p.y - 0.7, text: '🍲', t: 0, dur: 1.6 }); }); this.rep().ate = n; this.ev(`🍲 ${n}人が晩ごはんを食べた`); this.log(`🍲 ${n}人が晩ごはんを食べた`); return n;
        },
        morningLife() {
            const st = this.st; for (const b of st.blds) { const D = B[b.type]; if (D.eggs && b.done) { b.out = b.out || {}; if (sum(b.out) < 12) addTo(b.out, 'egg', D.eggs); } }
            st.trader = null; if (st.day >= 3 && st.day % 3 === 0) { st.trader = this.newTrader(); this.ev('🛒 行商人が来た'); this.log('🛒 行商人が来た。押すと取り引きできる'); }
        },
        // 🛒 行商人: 3日に1回、夕方まで旗のそばにいる。売り物2つ・買い取り1つ・教本1つ
        newTrader() {
            const st = this.st, r = rng((st.seed ^ Math.imul(st.day, 2246822519)) >>> 0), deals = []; r(); r(); const pick = a => a.splice(Math.floor(r() * a.length), 1)[0];
            const sells = [['plank', 10], ['brick', 10], ['cloth', 6], ['sapling', 8], ['coal', 12], ['meal', 8]].concat(st.day >= 6 ? [['iron', 6], ['gold', 3], ['ironore', 14]] : [], st.day >= 9 ? [['steel', 4], ['crystal', 3]] : []);
            for (let i = 0; i < 2; i++) { const [k, n] = pick(sells); deals.push({ k: 'buy', item: k, n, coin: Math.round(I[k].p * n * 1.6), left: 3 }); }
            { const [k, n] = pick([['wood', 20], ['stone', 20], ['fiber', 20], ['veg', 12], ['fish', 8], ['gel', 6]]); deals.push({ k: 'sell', item: k, n, coin: Math.round(I[k].p * n * 2.5), left: 4 }); }
            deals.push({ k: 'book', sk: SK[Math.floor(r() * SK.length)][0], coin: 80 + Math.min(40, st.day) * 10, left: 1 });
            return { d: st.day, deals };
        },
        traderXY() { // 朝に歩いてきて、夕方に帰る（k: 0 遠く → 1 着いた）
            const st = this.st, c = this.core(); if (!st.trader || !c || this.isNight()) return null;
            const k = Math.min(1, st.t / 9, Math.max(0, (DAY - 1 - st.t) / 9)); let P = this._trP;
            if (!P || P.n !== st.blds.length || P.d !== st.day || P.st !== st) { const o = [[-4, 2], [4, 2], [-4, 0], [4, 0], [-5, 3], [5, 3], [0, 5]].find(([dx, dy]) => this.walk(c.x + dx, c.y + dy) && !this.occ[idx(c.x + dx, c.y + dy)]) || [-4, 2]; P = this._trP = { st, n: st.blds.length, d: st.day, x: c.x + o[0] + 0.5, y: c.y + o[1] + 0.5 }; }
            return { x: P.x - (1 - k) * 9, y: P.y, a: k, mv: k < 1 };
        },
        dealWhy(d) {
            if (d.left <= 0) return '売り切れ'; const st = this.st; if (d.k === 'sell') return this.stores().reduce((n, b) => n + Math.max(0, this.avail(b, d.item)), 0) >= d.n ? '' : `${I[d.item].n}が足りない`;
            if (st.coin < d.coin) return 'お金が足りない'; if (d.k === 'buy') { const [u, a] = this.totalCap(); if (a - u < d.n) return 'しまう場所がいっぱい'; } return '';
        },
        trade(i) {
            const st = this.st, d = st.trader && st.trader.deals[i]; if (!d || this.dealWhy(d)) { snd('error'); return false; }
            if (d.k === 'sell') { this.takeOut(d.item, d.n); st.coin += d.coin; st.stats.sold += d.coin; }
            else { st.coin -= d.coin; if (d.k === 'book') st.ppl.forEach(p => this.addSk(p, d.sk, 25)); else { let left = d.n; for (const b of this.stores()) { const t = Math.min(left, Math.max(0, this.free(b))); if (t > 0) { addTo(b.inv, d.item, t); left -= t; } if (left <= 0) break; } } }
            d.left--; snd('win', { gap: 0 }); this.emitStat(); this.renderTop(); return true;
        },
        openTrader() {
            const st = this.st; if (!st.trader) return false; const body = this.el.dbody; body.innerHTML = ''; body.className = 'bg-panel cl-trade';
            body.append(mk('h3', '', '🛒 行商人'), mk('p', '', `夕方までいる　💰${st.coin}`)); const box = mk('div', 'cl-deals');
            st.trader.deals.forEach((d, i) => {
                const s = SK.find(q => q[0] === d.sk), why = this.dealWhy(d), b = mk('button', 'cl-deal' + (why ? ' no' : '')); b.dataset.deal = i; b.disabled = !!why;
                b.append(mk('b', '', d.k === 'book' ? `📘 ${s[3]}の教本` : `${I[d.item].ic}${I[d.item].n} ×${d.n}を${d.k === 'buy' ? '買う' : '売る'}`), mk('i', '', `${d.k === 'sell' ? '+' : '-'}💰${d.coin}`), mk('small', '', why || (d.k === 'book' ? `みんなの「${s[2]}」の腕が上がる` : `あと${d.left}回`)));
                b.onclick = () => { if (this.trade(i)) this.openTrader(); }; box.appendChild(b);
            });
            const row = mk('div', 'bg-choice'), cl = mk('button', '', '閉じる'); cl.onclick = () => { this.el.dialog.hidden = true; this._pk = ''; this.renderAll(); }; row.appendChild(cl); body.append(box, row); this.el.dialog.hidden = false; return true;
        },
        // 👑 都づくり: 人が30人になると開く。町の強化（st.city）・記念の建物のにぎわい・1日1回のごほうび
        cityOpen() { return ((this.st && this.st.tlv) || 0) >= TOWN.length - 1; },
        cityLv(k) { return (this.st.city && this.st.city[k]) || 0; },
        city(k) { const l = this.cityLv(k); return l ? 1 + l * CITY.find(c => c[0] === k)[4] / 100 : 1; },
        cityCost(k) { return Math.round(300 * Math.pow(1.3, this.cityLv(k)) / 10) * 10; },
        cityUp(k) {
            const st = this.st, D = CITY.find(c => c[0] === k), c = this.cityCost(k); if (!D || this.visit || !this.cityOpen() || this.cityLv(k) >= CITY_MAX || st.coin < c) { snd('error'); return false; }
            st.coin -= c; (st.city || (st.city = {}))[k] = this.cityLv(k) + 1; const l = this.cityLv(k); this.ev(`👑 ${D[2]}が${l}段になった`); this.log(`👑 ${D[2]}が${l}段になった`); snd('win', { gap: 0 }); this.save(); return true;
        },
        // 🌷 にぎわい: 記念の建物の合計（100まで）。1つにつき仕事が0.2%早い
        charm() {
            const st = this.st; if (this._chm && this._chm.st === st && this._chm.t === st.t) return this._chm.v;
            const n = {}; let v = 0; for (const b of st.blds) { const D = B[b.type]; if (D.ch && b.done && (n[b.type] = (n[b.type] || 0) + 1) <= D.chN) v += D.ch; }
            this._chm = { st, t: st.t, v }; return v;
        },
        coinWhy(type) { const D = B[type]; return !D.coin ? '' : this.visit ? '見ている町には置けない' : !this.cityOpen() ? `人が${MAXP}人になると建てられる` : this.st.coin < D.coin ? 'お金が足りない' : ''; },
        treatCost() { return this.st.ppl.length * 20; },
        treat() {
            const st = this.st, c = this.treatCost(); if (this.visit || !this.cityOpen() || st.treatD === st.day || st.coin < c) { snd('error'); return false; }
            st.coin -= c; st.treatD = st.day; st.ppl.forEach(p => { p.joy = st.day + 1; p.jumpT = 0.7; this.addSk(p, this.gift(p), 5); }); this.ev('🎁 みんなにごほうびを配った'); this.log('🎁 みんなにごほうびを配った'); this.say = { text: '🎁 みんな、ありがとう！', col: '#e8c050', t: 4 }; snd('win', { gap: 0 }); return true;
        },
        openCity() {
            const st = this.st; if (!this.cityOpen() || this.visit) return false; const body = this.el.dbody, top = body.scrollTop; body.innerHTML = ''; body.className = 'bg-panel cl-city';
            body.append(mk('h3', '', '👑 都づくり'), mk('p', '', `💰${st.coin.toLocaleString()}　🌷 にぎわい ${this.charm()}/100　仕事+${(this.charm() * 0.2).toFixed(0)}%`));
            const box = mk('div', 'cl-deals'), again = ok => { if (ok) this.openCity(); };
            CITY.forEach(([k, ic, n, what, pct]) => {
                const l = this.cityLv(k), mx = l >= CITY_MAX, c = this.cityCost(k), b = mk('button', 'cl-deal' + (mx || st.coin < c ? ' no' : '')), v = q => `${pct > 0 ? '+' : '-'}${Math.abs(pct) * q}%`; b.dataset.city = k; b.disabled = mx || st.coin < c;
                const g = mk('span', 'cl-cbar'); for (let i = 0; i < CITY_MAX; i++) g.appendChild(mk('u', i < l ? 'on' : ''));
                b.append(mk('b', '', `${ic} ${n}`), mk('i', '', mx ? '完成' : `💰${c.toLocaleString()}`), mk('small', '', `${what} ${l ? v(l) : '±0%'}${mx ? '' : ` → ${v(l + 1)}`}`), g); b.onclick = () => again(this.cityUp(k)); box.appendChild(b);
            });
            const tc = this.treatCost(), td = st.treatD === st.day, t = mk('button', 'cl-deal' + (td || st.coin < tc ? ' no' : '')); t.dataset.treat = '1'; t.disabled = td || st.coin < tc;
            t.append(mk('b', '', '🎁 みんなにごほうび'), mk('i', '', `💰${tc.toLocaleString()}`), mk('small', '', td ? '今日はもう配った' : '明日まで仕事が1.1倍の速さ・得意な腕が上がる')); t.onclick = () => again(this.treat()); box.appendChild(t);
            const row = mk('div', 'bg-choice'), go = mk('button', '', '🌷 記念の建物を建てる'), cl = mk('button', '', '閉じる'), off = () => { this.el.dialog.hidden = true; this._pk = ''; };
            go.dataset.mon = '1'; go.onclick = () => { off(); this.bcat = 'city'; this.tab = 'build'; this.sel = null; this.renderAll(); }; cl.onclick = () => { off(); this.renderAll(); }; row.append(go, cl);
            body.append(box, row); this.el.dialog.hidden = false; body.scrollTop = top; return true;
        },
        // 🎪 お祭り: やぐらとごちそうがあると、夕方に22秒。みんながやぐらを囲んでおどる → 次の日まで仕事が1.1倍
        festOk() { const st = this.st; return !st.festD || st.day - st.festD >= 3; }, // 3日に1回まで
        festStart() {
            const st = this.st, b = st.blds.find(q => q.type === 'stage' && q.done); if (!b || st.ppl.length < 2 || st.mons.length || !this.takeOut('feast', 1)) return false;
            st.festD = st.day; st.fest = { b: b.id, t: 22, T: 22, ids: st.ppl.filter(p => !p.down).map(p => p.id) }; this.ev('🎪 お祭りをした'); this.log('🎪 お祭りが始まった'); this.say = { text: '🎪 お祭りだ！', col: '#e06a9a', t: 4 }; snd('win', { gap: 0 });
            (st.relays || []).slice().forEach(r => this.endRelay(r)); st.ppl.forEach(p => { if (!p.down && !p.cmd && !p.sleeping) { p.job = null; p.path = null; p.working = false; p.think = 0; p.mar = 0; } }); return true;
        },
        festStep(dt) {
            const st = this.st, E = st.fest, b = this.bmap.get(E.b), k0 = Math.floor(E.t / 1.6); E.t -= dt;
            if (b && Math.floor(E.t / 1.6) !== k0) st.fx.push({ k: 'fw', x: b.x + 1 + (Math.random() - 0.5) * 9, y: b.y - 1.5 - Math.random() * 3, t: 0, dur: 1.1, h: Math.floor(Math.random() * 360) });
            if (E.t > 0 && b) return; st.ppl.forEach(p => { if (!p.down) { p.joy = st.day + 1; p.jumpT = 0.7; if (p.job && p.job.k === 'dance') { p.job = null; p.path = null; } } }); st.fest = null; this.rep().fest = 1;
        },
        spawn(q) {
            const st = this.st, D = MON[q.k], mult = 1 + 0.12 * (st.day - 1), c = this.core();
            if (!D.fly && (this.flowDirty || !this.fdist)) this.flow();
            const ok = (x, y) => { const i = idx(Math.floor(x), Math.floor(y)); return st.ter[i] !== T_WATER && !solidObj(st.obj[i]) && !this.occ[i] && (D.fly || !this.fdist || this.fdist[i] < 1e9); }; // 🌊 水の むこうの島には 出ない
            let x = 0, y = 0, hit = false;
            for (let t = 0; t < 40 && !hit; t++) { const rr = 30 + q.r * 10 - t * 0.5, a = q.a + t * 0.13; x = Math.min(N - 1, Math.max(0, c.x + 0.5 + Math.cos(a) * rr)); y = Math.min(N - 1, Math.max(0, c.y + 0.5 + Math.sin(a) * rr)); hit = ok(x, y); }
            for (let t = 0; t < 600 && !hit; t++) { const rr = 18 + Math.random() * 26, a = q.a + (Math.random() - 0.5) * (1 + t / 100); x = Math.min(N - 1, Math.max(0, c.x + 0.5 + Math.cos(a) * rr)); y = Math.min(N - 1, Math.max(0, c.y + 0.5 + Math.sin(a) * rr)); hit = ok(x, y); }
            const m = { id: st.nextId++, k: q.k, x, y, hp: Math.round(D.hp * mult), maxHp: Math.round(D.hp * mult), cd: 0, anim: Math.random() * 6 };
            if (D.dig) { m.under = true; m.ox = x; m.oy = y; (st.under = st.under || []).push(m); } else st.mons.push(m);
        },
        kill(m) {
            const st = this.st, D = MON[m.k]; st.stats.kills++; st.coin += D.coin; this.sfxAt('kill', m.x, m.y, { gap: 60 }); if (D.boss) { st.stats.bossKills++; this.log('👑 まおうをたおした！ 💰+' + D.coin); this.ev('👑 まおうを たおした'); }
            { const R = this.rep(); R.kills = (R.kills || 0) + 1; }
            if (D.drop) this.pile(m.x, m.y, D.drop);
            if (m.loot && sum(m.loot)) { this.pile(m.x, m.y, m.loot); this.log('🕳 あなほりを たおして、盗まれた物を とりかえした'); }
            st.fx.push({ k: 'puff', x: m.x, y: m.y, t: 0, dur: 0.5 }, { k: 'txt', x: m.x, y: m.y - 0.3, text: '💰+' + D.coin, t: 0, dur: 0.9 });
        },
        gameOver() {
            const st = this.st; if (st.over) return;
            if (this.visit) { st.over = true; return; } // 🏘 見ている 町は 止まるだけ
            st.over = true; snd('lose', { gap: 0 });
            const days = st.day - 1, b = this.best(), nb = days > (b.days || 0);
            if (nb) try { localStorage.setItem(BEST_KEY, JSON.stringify({ days, ppl: st.ppl.length, at: Date.now() })); } catch (e) {}
            this.saveMind(); // 🧠 次の 回へ
            try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
            try { if (window.Meta) Meta.emit(KIND, 'result', { over: true, days, ppl: st.ppl.length, kills: st.stats.kills }); } catch (e) {}
            this.dialog('💥 みんな たおれた…', `${st.day}日目の${this.isNight() ? '夜' : '昼'}に、みんなが たおれた。\n守りきった夜: ${days}回${nb ? '（🏆 自己ベスト！）' : `（🏆 ベスト ${b.days || 0}回）`}\n👥 ${st.ppl.length}人・👾 たおした ${st.stats.kills}体`, [['🆕 はじめから', () => { this.newGame(); this.renderAll(); }], ['🏠 ホームへ', () => this.close()]]);
        },
        emitStat() { if (this.visit) return; try { const st = this.st; if (window.Meta) Meta.emit(KIND, 'stat', { ppl: st.ppl.length, built: st.stats.built, kills: st.stats.kills, research: Object.keys(st.research.done).length, crafted: st.stats.crafted, sold: st.stats.sold, boss: st.stats.bossKills }); } catch (e) {} },

        // ---------------- 👤 人の仕事 ----------------
        speedOf(p) { return 3.2 * this.city('walk') * (1 + ((I[p.eq.boots] || {}).spd || 0)) * (this.done('march') ? 1.15 : 1) * (this.running(p) ? 1.4 : 1) * (this.onRoad(p) ? 1.3 : 1) * (this.isRain() && !this.isNight() ? 1.15 : 1); }, // 🛤 道は 1.3倍・🌧 雨は 走る
        // 🏃 夜に 家へ 帰る・旗へ 集まる ときは 走る（2026-12-07）
        running(p) { const j = p.job; return !!j && this.isNight() && ((j.k === 'sleep' && j.night) || (j.k === 'camp' && !j.arm)); },
        workMul(p, sk) { return (this.done('tools') ? 1.3 : 1) * this.city('work') * (1 + 0.002 * this.charm()) * (p ? (1 + 0.03 * this.iqLv(p)) * (sk ? (1 + 0.06 * this.skLv(p, sk)) * (1 + 0.06 * this.foc(FOC_SK[sk])) : 1) * (p.fed >= this.st.day ? 1.15 : 1) * (p.joy >= this.st.day ? 1.1 : 1) : 1); }, // 💪 腕前1つで6%・🍲 食べた人は1.15倍・🎪 お祭りの次の日まで1.1倍
        // 💪 腕前
        gift(p) { return SK[(p.id * 7 + (this.st.seed >>> 3)) % SK.length][0]; },
        skLv(p, k) { const x = (p.sk && p.sk[k]) || 0; let l = 0; while (l < SK_LV.length - 1 && x >= SK_LV[l + 1]) l++; return l; },
        addSk(p, k, n) {
            const a = this.skLv(p, k); (p.sk || (p.sk = {}))[k] = Math.min(SK_LV[SK_LV.length - 1], (p.sk[k] || 0) + n * (this.gift(p) === k ? 2 : 1)); const b = this.skLv(p, k); if (b <= a) return;
            const D = SK.find(s => s[0] === k); p.jumpT = 0.7; this.st.fx.push({ k: 'txt', x: p.x, y: p.y - 0.8, text: `${D[1]}Lv${b}`, t: 0, dur: 1.4 }); if (b >= 3) { this.ev(`💪 ${p.name}が${D[3]}Lv${b}になった`); this.log(`💪 ${p.name}が${D[3]}Lv${b}になった`); }
        },
        train(p, k, dt) { if ((p.skT = (p.skT || 0) + dt) < 1) return; const n = Math.floor(p.skT); p.skT -= n; this.addSk(p, k, n); },
        title(p) { let b = null; for (const s of SK) { const l = this.skLv(p, s[0]); if (l >= 1 && (!b || l > b.l)) b = { l, s }; } return b ? `${b.s[1]}${b.s[3]}${b.l >= SK_LV.length - 1 ? 'の名人' : `Lv${b.l}`}` : ''; }, // 🧠 1Lv ごとに 3% はやい
        carried(p) { return sum(p.inv); },
        room(p) { return this.capP(p) - this.carried(p); },
        reserved(key, p) { return this.st.ppl.some(q => q !== p && q.job && q.job.key === key); },
        // 仕事をさがす（指示 → 夜の防衛 → 持ちものをしまう → 役わりの仕事）
        // 役わりの優先度: p.pri = { 役わり: 順位(1がいちばん) }。p.role は いちばん上の役わり（色・前の保存）
        rolesOf(p) {
            const P = p.pri;
            if (P && Object.keys(P).length && P[p.role] !== undefined) { const lv = [...new Set(Object.values(P))].sort((a, b) => a - b); return lv.map(l => Object.keys(P).filter(k => P[k] === l)); }
            return [[p.role || 'auto']];
        },
        // same: Shift（または 🔗）で押すと、今のいちばん下の順位と同じ順位にする
        setRole(p, k, same) {
            if (k === 'auto') { p.pri = {}; p.role = 'auto'; }
            else {
                const P = {}; const cur = this.rolesOf(p); cur.forEach((lv, i) => lv.forEach(r => { if (r !== 'auto') P[r] = i + 1; }));
                if (P[k] !== undefined) delete P[k];
                else { const mx = Math.max(0, ...Object.values(P)); P[k] = same && mx > 0 ? mx : mx + 1; }
                const lv = [...new Set(Object.values(P))].sort((a, b) => a - b), Q = {}; for (const r in P) Q[r] = lv.indexOf(P[r]) + 1; // 1, 2, 3… につめる
                p.pri = Q; const top = Object.keys(Q).sort((a, b) => Q[a] - Q[b])[0]; p.role = top || 'auto';
            }
            if (!p.cmd) { p.job = null; p.path = null; } p.working = false;
        },
        hasRole(p, k) { return this.rolesOf(p).some(lv => lv.includes(k)); },
        // 🧰 だれの 役わりにも ない 仕事（2026-12-06「人が一応すべてできるように」）: その仕事は みんなが 自分の 役わりより 先に する
        uncovered() {
            const st = this.st; if (this._unc && this._unc.t === st.t && this._unc.st === st) return this._unc.v;
            const live = st.ppl.filter(q => !q.down), has = k => live.some(q => this.rolesOf(q).some(lv => lv.some(r => (ORDER[r] || []).some(x => x === k || (k.startsWith('deliver') && x === 'deliver')))));
            const v = ['deliverB', 'site', 'build', 'deliverC', 'craft', 'deliverR', 'research', 'sell', 'tidy'].filter(k => !has(k)); // 💰 売るのも（運ぶ人・おまかせの人が いないとき）
            this._unc = { t: st.t, st, v }; return v;
        },
        // 🌲 ふだんの 材料を どこまで ためるか: しまう場所の 30%（20より 少なくしない）。いっぱいに 近い（85%）ときは たりないもの だけ
        stockCap() { const [, a] = this.totalCap(); return Math.max(20, Math.round(a * 0.3 * (1 + 0.17 * this.foc('gather')))); }, // 📣 集める くせ（+）で 多く ためる
        wantRes(r) {
            if (!r) return false; const L = this.lacks(); if (L[r] > 0) return true;
            const [u, a] = this.totalCap(); if (a > 0 && u / a > 0.85) return false;
            return (this.total()[r] || 0) < this.stockCap();
        },
        findJob(p) {
            const st = this.st, c = p.cmd;
            if (c) {
                if (c.k === 'move' || c.k === 'hold') return { k: 'move', x: c.x, y: c.y };
                if (c.k === 'sleep') return this.restJob(p);
                if (c.k === 'repair') { const b = this.bmap.get(c.b); if (!b || !b.done || b.hp >= b.maxHp || !this.access(b).size) { p.cmd = null; return null; } return { k: 'repair', b: b.id, key: 'b' + b.id }; }
                if (c.k === 'clear') { if (!CLEARABLE.has(st.obj[c.i])) { p.cmd = null; return null; } return { k: 'clear', i: c.i, key: 'c' + c.i }; }
                if (c.k === 'gather') { if (!NODE[st.obj[c.i]]) { p.cmd = null; return this.carried(p) ? { k: 'store' } : null; } if (this.room(p) <= 0) return { k: 'store' }; return { k: 'node', i: c.i, key: 'n' + c.i }; }
                if (c.k === 'attack') { const m = st.mons.find(q => q.id === c.m && q.hp > 0); if (!m) { p.cmd = null; return null; } return { k: 'fight', m: m.id, back: true, cmdAtk: true }; } // ⚔ 押した敵へ
                if (c.k === 'haul') {
                    if (c.n <= 0) { p.cmd = null; return null; }
                    const to = this.bmap.get(c.to); if (!to || !to.done) { p.cmd = null; return null; }
                    if ((p.inv[c.item] || 0) > 0) return { k: 'deliver', item: c.item, n: Math.min(p.inv[c.item], c.n), to: to.id, store: true };
                    const from = this.nearStore(p, b => b !== to && this.avail(b, c.item) > 0);
                    if (!from) { this.flash(`${p.name}: ${I[c.item].n}は、もう運べるところにない`); p.cmd = null; return null; }
                    const n = Math.min(c.n, this.avail(from, c.item), this.room(p), this.free(to)); if (n <= 0) { p.cmd = null; return null; }
                    return { k: 'fetch', item: c.item, n, from: from.id, to: to.id, store: true };
                }
            }
            // 🩹 自動で休憩: 体力が ○% 以下なら、満タンまで休む（モンスターに起こされたら、しばらくはしない）
            if (this.needRest(p) && this.restOk(p)) return Object.assign(this.restJob(p), { auto: true }); // 🙋 休んで いい？
            if (!this.needRest(p)) p.restOK = false;
            if (st.meet > 0 && !this.isNight()) { const c0 = this.core(); if (c0 && Math.hypot(p.x - c0.x, p.y - c0.y) < 22) return { k: 'meet' }; } // 🙌 朝の 集まり
            if (st.fest && !this.isNight()) { const b = this.bmap.get(st.fest.b); if (b && this.reach(p, b)) return { k: 'dance' }; } // 🎪
            const levels = this.rolesOf(p);
            if (this.isNight() && levels[0].includes('guard')) return this.guardJob(p);
            // 🌙 守る人（寝ている人・旗の まわりの 人）の 近く（8マス）に 敵が 来たら、仕事より先に 守る（「戦わない」の人はのぞく）
            if (this.isNight() && st.mons.length && p.eq.weapon && (p.fight || 'near') !== 'none') { const m = this.coreThreat(p); if (m) return { k: 'fight', m: m.id, def: true }; }
            if (this.isNight()) return this.shelterJob(p); // 🏠 夜は 家へ 帰る（2026-12-07）
            if (p.belt) { if (Object.keys(p.inv).some(k => p.inv[k] > 0 && !this.belts().some(L => L.id === p.belt && L.item === k)) && this.nearStore(p, s => this.free(s) > 0)) return { k: 'store' }; const j = this.beltJob(p); if (j) return j; } // 🏭 運び道の人は 運び道だけ
            if (this.carried(p) > 0 && this.nearStore(p, s => this.free(s) > 0)) return { k: 'store' }; // 持っているものは、まずしまう（しまう場所がいっぱいなら、持ったままほかの仕事）
            { // 🧢 班の 人は 班長と 同じ 仕事を 近くで（できる 役わりの とき・2026-12-07）。班長が 遠くへ 行くなら 後ろに ならんで 歩く
                const L = this.leaderOf(p);
                const src = L && L.job && (L.job.src || (L.job.k === 'store' && L.ordSrc)); // しまいに行く間も、前の指図のまま
                if (L && L !== p && src && !L.job.help && !L.cmd && this.rolesOf(p).some(lv => lv.some(r => (ORDER[r] || []).includes(src)))) {
                    if (!L.job.src) for (const lv of this.rolesOf(p)) for (const r of lv) { const O = ORDER[r] || []; for (const k of O) { if (k === src) break; if (k === 'need') continue; const j = this.jobOf(k, p); if (j) return j; } } // 班長がしまいに行く間: もっと先にする仕事（建てる・片づけなど）があれば、そちらへ
                    const oN = src !== 'site' && L.ordN, near = oN && this.room(p) > 0 && this.nearStore(p, s => this.free(s) > 0) && this.wantRes((NODE[oN[1]] || {}).res) ? this.nearestNode(p, oN[1], oN[0]) : null; // 班長が とっている所の近く（12マス）で同じものを（予定地の下の木は、決まったものだけなので のぞく）
                    const j = near ? Object.assign(near, { src }) : this.jobOf(src, p);
                    if (j) { j.fol = L.id; if (L.path && L.path.length > 6 && Math.hypot(L.x - p.x, L.y - p.y) < 5) { p.mar = L.id; p.mrank = this.squads()[p.sq].indexOf(p); p.path = null; } return j; }
                }
            }
            const iq = this.iqLv(p);
            if (iq >= 4) { const j = this.habitJob(p, 4); if (j) return j; } // 🧠 Lv4〜: よく言われる ことを 先に
            if (!(this.isNight() && st.mons.length)) for (const k of this.uncovered()) { const j = this.jobOf(k, p); if (j) return Object.assign(j, { help: true }); } // 🧰 だれの 役わりにも ない 仕事
            // 順位の高い役わりから。同じ順位の役わりは、かわりばんこ（20秒ごとに始めを変える）
            for (const lv of levels) {
                if (this.isNight() && lv.includes('guard')) return this.guardJob(p);
                const s = lv.length > 1 ? (p.id + Math.floor(st.t / 20)) % lv.length : 0, rs = lv.slice(s).concat(lv.slice(0, s));
                for (const role of rs) for (const k of (ORDER[role] || [])) { if (k === 'need') continue; const j = this.jobOf(k, p); if (j) return j; }
            }
            if (iq >= 1) { const j = this.habitJob(p, 2); if (j) return j; } // 🧠 Lv1〜: 指示が なくても 学んだことを する
            if (levels.some(lv => lv.some(r => ORDER[r] && ORDER[r].includes('need')))) { const j = this.jobOf('need', p); if (j) return j; }
            // 🌙 夜にひまな人は、守る人に 近づいた敵と戦う（「戦わない」の人はのぞく）
            if (this.isNight() && st.mons.length && p.eq.weapon && (p.fight || 'near') !== 'none') { const g = this.guardJob(p); if (g.k === 'fight') return Object.assign(g, { def: true }); }
            // 🤝 自分の役わりにやることがない（しまう場所がいっぱいで とれない など）→ 止まらずに、ほかの仕事を手伝う（2026-12-05）
            //   持っているものを建てる場所へ運ぶ・建てる・なおす・作る・研究する・できたものや落ちているものを拾う（しまえるときだけ）
            if (!(this.isNight() && st.mons.length)) for (const k of HELP) { const j = this.jobOf(k, p); if (j) return Object.assign(j, { help: true }); }
            return this.drillJob(p);
        },
        // ⏸ しまう場所がいっぱいで、だれもやることがない（3秒）→ 時間を止めて、大きく知らせる（2026-12-05）
        //   1回止めたら、しまう場所があくまで もう止めない（this._fullStop）。夜に敵がいるあいだは見ない
        storeFull() { return !this.stores().some(b => this.free(b) > 0 && this.access(b).size); },
        idleCheck(dt) {
            if (this.visit) return;
            const st = this.st;
            if (!this.storeFull()) { this._fullStop = false; this._idleT = 0; return; }
            if (this._fullStop || (this.isNight() && st.mons.length)) { this._idleT = 0; return; }
            const live = st.ppl.filter(p => !p.down);
            const idle = live.length > 0 && live.every(p => (!p.cmd || p.cmd.k === 'hold') && !p.sleeping && ((p.job && p.job.k === 'drill') || (!p.job && !(p.path && p.path.length))));
            this._idleT = idle ? (this._idleT || 0) + dt : 0;
            if (this._idleT >= 3) { this._fullStop = true; this._idleT = 0; this.fullStop(); }
        },
        fullStop() {
            const sp = this.speed || 1, go = () => this.setSpeed(sp);
            this.setSpeed(0); snd('error', { gap: 0 });
            this.log('⏸ しまう場所がいっぱいで、みんな やることがないので、時間を止めた');
            this.dialog('⏸ 時間を止めました', '📦 しまう場所（旗・収納箱）がいっぱいで、みんな やることがなくなりました。\n\n・📦「倉庫・売る」で アイテムを売る\n・🔨「建てる」→「🧰 しまう」で 収納箱を建てる\n・🔧 製造・🧪 研究で アイテムを使う', [
                ['📦 売りに行く', () => { this.tab = 'store'; this.sel = null; this.setTool(null); go(); this.renderAll(); }],
                ['🔨 収納箱を建てる', () => { this.tab = 'build'; this.bcat = 'store'; this.sel = null; go(); this.renderAll(); }],
                ['▶ つづける', go]], 'cl-stop', '📦');
        },
        // 🛏 休憩: 寝床があれば寝床へ（早く回復）、なければその場で（ゆっくり）
        // 🏠 夜の 行き先（2026-12-07）: 戦える人は 旗の まわりで 守る。家の 寝床が ある人は 家で 朝まで 寝る。ない人は 旗の まわりに 集まる
        shelterJob(p) {
            const b = p.bed && this.bmap.get(p.bed);
            if (p.eq.weapon && (p.fight || 'near') !== 'none') return { k: 'camp', arm: true };
            if (b && b.done && B[b.type].door && this.reachXY(p, b.x, b.y)) return { k: 'sleep', b: b.id, night: true };
            return { k: 'camp' };
        },
        restJob(p) { const b = p.bed && this.bmap.get(p.bed); return { k: 'sleep', b: b && b.done && this.reachXY(p, b.x, b.y) ? b.id : 0 }; },
        restPct() { const v = this.st.restPct; return v === undefined ? 30 : v; },
        needRest(p) { const pc = this.restPct(); return pc > 0 && !p.down && p.hp <= this.maxHp(p) * pc / 100 && !((p.restCD || 0) > 0); },
        // 休憩でふえるHP（1秒あたり）: 寝床 18秒で満タン・その場 40秒で満タン
        restRate(p) { return this.maxHp(p) / (p.restBed ? 18 : 40) * (1 + 0.25 * this.foc('life')); },
        jobOf(k, p) { const j = this.jobOf0(k, p); if (j && !j.src) j.src = k; return j; }, // 📣 どの 仕事か おぼえる（班の 人が まねする）
        jobOf0(k, p) {
            const st = this.st;
            if (k === 'equip') { // しまってある、もっと強い装備をつける
                for (const [slot] of SLOTS) {
                    const val = D => D ? D.t + (D.rng ? 0.5 : 0) : 0, curT = val(I[p.eq[slot]]); // 🏹 弓は 同じ段の剣より 少し上（2026-12-05 弓も つける）
                    let best = null;
                    for (const b of this.stores()) if (this.reach(p, b)) for (const it in b.inv) { const D = I[it]; if (!D || D.slot !== slot || val(D) <= curT || this.avail(b, it) <= 0) continue; if (!best || val(D) > val(I[best.it])) best = { b, it }; }
                    if (best && this.access(best.b).size) return { k: 'equip', item: best.it, from: best.b.id };
                }
                return null;
            }
            if (k.startsWith('deliver')) {
                const want = k === 'deliverB' ? s => !s.craft && !s.research : k === 'deliverC' ? s => s.craft : k === 'deliverR' ? s => s.research : () => true;
                let best = null;
                for (const s of this.sites()) {
                    if (!want(s) || !this.reach(p, s.b)) continue;
                    if (this.isNight() && !s.b.done) continue; // 夜は新しく建てない
                    for (const item in s.need) {
                        if (this.missing(s, item) <= 0) continue;
                        if ((p.inv[item] || 0) > 0) return { k: 'deliver', item, n: Math.min(p.inv[item], this.missing(s, item)), to: s.b.id }; // 持っているなら、そのまま運ぶ
                        let from = this.nearStore(p, b => b !== s.b && this.avail(b, item) > 0), out = false;
                        if (!from) { from = this.outFrom(p, item, s.b); out = !!from; } // 🔧 しまう前の 作ったものも そのまま 運ぶ（しまう場所が いっぱいでも 止まらない）
                        if (!from) continue;
                        if (this.room(p) <= 0 && !this.nearStore(p, b => this.free(b) > 0)) { this.pile(p.x, p.y, p.inv); p.inv = {}; } // ✋ 手が いっぱいで しまえない → その場に おいて 建てる 材料を 運ぶ（2026-12-06「建築を してくれない」）
                        const n = Math.min(this.missing(s, item), out ? this.availOut(from, item) : this.avail(from, item), this.room(p)); if (n <= 0) continue;
                        const d = Math.hypot(from.x - p.x, from.y - p.y) + Math.hypot(s.b.x - from.x, s.b.y - from.y) - (k === 'deliverB' ? 1000 * this.bPri(s.b) : 0); // 🔺 いる 建物から
                        if (!best || d < best.d) best = { d, j: Object.assign({ k: 'fetch', item, n, from: from.id, to: s.b.id }, out ? { out: true } : {}) };
                    }
                }
                return best ? best.j : null;
            }
            if (k === 'build' || k === 'repair') {
                let best = null;
                for (const b of st.blds) {
                    const s = !b.done ? { need: B[b.type].cost, got: b.got } : b.up ? { need: B[b.up.to].cost, got: b.up.got } : null;
                    // 🔧 自動でなおす（2026-12-05: おまかせの人も・少しでもきずついていたら。夜に敵がすぐ近くにいる建物は、あぶないのであとで）
                    if (k === 'build' ? !(s && this.ready(s)) : (!b.done || b.up || b.hp >= b.maxHp || (this.isNight() && st.mons.some(m => m.hp > 0 && Math.hypot(m.x - b.x - 0.5, m.y - b.y - 0.5) < 4)))) continue;
                    if (k === 'build' && this.isNight() && !b.done) continue;
                    if (k === 'build' && !b.done && (this.needRes(b) || this.nodesUnder(b).length)) continue; // 🧪 研究が まだ・🪓 下の 木や 岩を とってから
                    const key = 'b' + b.id; if (st.ppl.filter(q => q !== p && q.job && q.job.key === key).length >= 2) continue;
                    if (!this.reach(p, b)) continue;
                    const d = Math.hypot(b.x - p.x, b.y - p.y) - (k === 'build' ? 1000 * this.bPri(b) : 0); if (!best || d < best.d) best = { b, d, key }; // 🔺 いる 建物から
                }
                return best ? { k, b: best.b.id, key: best.key } : null;
            }
            if (k === 'craft') {
                for (const b of st.blds) { if (!b.batch || !this.ready({ need: RC.find(r => r.id === b.batch.r).in, got: b.batch.got })) continue; const key = 'c' + b.id; if (this.reserved(key, p) || !this.reach(p, b)) continue; return { k: 'craft', b: b.id, key }; }
                return null;
            }
            if (k === 'research') { const lab = this.lab(), cur = st.research.cur && R.find(r => r.id === st.research.cur); if (!lab || !cur || !this.ready({ need: cur.cost, got: st.research.got }) || !this.reach(p, lab)) return null; return { k: 'research', b: lab.id }; }
            if (k === 'lack' || k === 'lackA' || k === 'lackP') { // 🔧 製造で たりない材料を とりに行く（lackA = 木・しげみだけ・lackP = 岩だけ）
                const L = this.lacks(); if (!Object.keys(L).some(it => RAW[it])) return null;
                if (!this.nearStore(p, s => this.free(s) > 0)) return null;
                const cf = this.craftFirst(); // 🧠 採取の人・おまかせの人は 決めた ほうを 先に（製造の人は いつも とりに行く）
                if (cf && (k !== 'lack' || !this.hasRole(p, 'craft')) && (cf.first === 'gather' || (cf.first === 'half' && p.id % 2))) return null;
                for (const it in L) for (const o of RAW[it] || []) {
                    if ((k === 'lackA' && NODE[o].tool !== 'axe') || (k === 'lackP' && NODE[o].tool !== 'pick')) continue;
                    const j = this.nearestNode(p, o); if (j) return Object.assign(j, { lack: it });
                }
                return null;
            }
            if (k === 'site') { // 🪓 予定地の 下の 木や 岩を とる（とれたものは しまう）
                if (this.isNight() && st.mons.length) return null;
                let best = null;
                for (const b of st.blds) { if (b.done || this.needRes(b)) continue; const pr = 1000 * this.bPri(b); for (const i of this.nodesUnder(b)) { const key = 'n' + i; if (this.reserved(key, p) || !this.canHit(p, st.obj[i]) || (this.bad && this.bad[key] > Date.now())) continue; const x = i % N, y = (i - x) / N, d = Math.hypot(x - p.x, y - p.y) - pr; if ((!best || d < best.d) && this.reachSet(p, this.nodeAccess(i))) best = { i, d, key }; } }
                if (!best) return null; if (this.room(p) <= 0) return this.nearStore(p, s => this.free(s) > 0) ? { k: 'store' } : null;
                return { k: 'node', i: best.i, key: best.key, site: true };
            }
            if (k === 'farm' || k === 'fish') { // 🥕 育った畑・🎣 あいている釣り場
                if (this.isNight() || this.room(p) <= 0) return null; let best = null, ok = null;
                for (const b of st.blds) {
                    const D = B[b.type]; if (!b.done || !(k === 'farm' ? D.crop && b.grow >= 1 : D.shore)) continue;
                    if (ok === null) ok = this.wantRes(k === 'farm' ? 'veg' : 'fish') && !!this.nearStore(p, s => this.free(s) > 0); if (!ok) return null;
                    const key = 'f' + b.id; if (this.reserved(key, p) || !this.reachXY(p, b.x, b.y)) continue;
                    const d = Math.hypot(b.x - p.x, b.y - p.y); if (!best || d < best.d) best = { b, d, key };
                }
                return best ? { k, b: best.b.id, key: best.key } : null;
            }
            if (k === 'tidy') { // 🧹 ✅ された 切り株・かれたしげみ・がれきを かたづける（st.tidy）
                if (!st.tidy || !st.tidy.length || (this.isNight() && st.mons.length)) return null;
                st.tidy = st.tidy.filter(i => CLEARABLE.has(st.obj[i]) && !this.occ[i]);
                let best = null; for (const i of st.tidy) { const key = 'c' + i; if (this.reserved(key, p) || !this.reachXY(p, i % N, Math.floor(i / N))) continue; const x = i % N, y = (i - x) / N, d = Math.hypot(x - p.x, y - p.y); if (!best || d < best.d) best = { i, d, key }; }
                return best ? { k: 'clear', i: best.i, key: best.key } : null;
            }
            if (k === 'sell') { // 💰 売りに 行く（しまう場所 → 市場 か コア）
                const Q = st.sellQ; if (!Q || !Q.length || this.isNight()) return null;
                const to = this.sellAt(); if (!to || !this.reach(p, to) || this.room(p) <= 0) return null;
                for (const q of Q) {
                    const pend = st.ppl.reduce((n, o) => n + (o !== p && o.job && o.job.sell && o.job.item === q.item ? o.job.n : 0), 0), left = q.n - pend; if (left <= 0) continue;
                    if ((p.inv[q.item] || 0) > 0) return { k: 'deliver', item: q.item, n: Math.min(left, p.inv[q.item]), to: to.id, sell: true };
                    const from = this.nearStore(p, b => this.avail(b, q.item) > 0); if (!from) continue;
                    const n = Math.min(left, this.avail(from, q.item), this.room(p)); if (n > 0) return { k: 'fetch', item: q.item, n, from: from.id, to: to.id, sell: true };
                }
                return null;
            }
            if (k === 'take') { // 作ったものを取り出してしまう
                for (const b of st.blds) { if (!b.out || !Object.keys(b.out).some(k => b.out[k] > 0 && !this.beltOut(b, k))) continue; const key = 'o' + b.id; if (this.reserved(key, p) || !this.reach(p, b)) continue; if (!this.nearStore(p, s => this.free(s) > 0)) continue; return { k: 'take', b: b.id, key }; }
                return null;
            }
            if (k === 'pickup') {
                if (this.isNight() && st.mons.length) return null;
                let best = null; for (const q of st.piles) { const key = 'p' + q.id; if (this.reserved(key, p) || !this.reachXY(p, q.x, q.y)) continue; const d = Math.hypot(q.x - p.x, q.y - p.y); if (!best || d < best.d) best = { q, d, key }; }
                if (best && this.nearStore(p, s => this.free(s) > 0)) return { k: 'pickup', id: best.q.id, key: best.key };
                return null;
            }
            // 採取・採掘（しまう場所がいっぱいなら、しない）
            if (!this.nearStore(p, s => this.free(s) > 0)) { this.fullWarn(); return null; }
            { // 🧠 建てる・研究に たりない 材料を 先に とる（2026-12-06「必要なものを判断してくれない」）。製造の 材料は lack と craftFirst で 決める
                const L = this.lacks(true), need = Object.keys(L).filter(it => RAW[it]).sort((a, b) => L[b] - L[a]);
                for (const it of need) for (const o of RAW[it]) {
                    if ((k === 'gather' && NODE[o].tool === 'pick') || (k === 'mine' && NODE[o].tool !== 'pick')) continue;
                    const j = this.nearestNode(p, o); if (j) return Object.assign(j, { lack: it });
                }
            }
            const T = this.total(), lo = (it, n) => (T[it] || 0) < n;
            let want;
            if (k === 'gather') want = lo('fiber', 10) && p.id % 2 ? [O_BUSH, O_TREE] : [O_TREE, O_BUSH];
            else if (k === 'mine') { const tier = (I[p.eq.pick] || {}).tier || 0; want = [lo('coal', 8) ? O_COAL : null, tier >= 4 ? O_CRYS : null, tier >= 3 && lo('goldore', 10) ? O_GOLD : null, tier >= 2 && lo('ironore', 16) ? O_IRON : null, O_ROCK, O_COAL, tier >= 2 ? O_IRON : null].filter(Boolean); }
            else want = lo('wood', 30) ? [O_TREE, O_ROCK] : lo('stone', 25) ? [O_ROCK, O_TREE] : lo('fiber', 12) ? [O_BUSH, O_TREE] : (p.id % 3 === 0 ? [O_ROCK, O_COAL, O_TREE] : p.id % 3 === 1 ? [O_TREE, O_BUSH] : [O_COAL, O_ROCK, O_TREE]);
            const VEIN_OF = { [O_ROCK]: O_VSTONE, [O_COAL]: O_VCOAL, [O_IRON]: O_VIRON, [O_GOLD]: O_VGOLD, [O_CRYS]: O_VCRYS };
            want = want.filter(o => this.wantRes((NODE[o] || {}).res)); // 🌲 いらないものは とらない（2026-12-06「木は要らないのにずっと木を取って」）→ ほかの 仕事を 手伝う
            for (const o of want.flatMap(o => VEIN_OF[o] ? [o, VEIN_OF[o]] : [o])) { const j = this.nearestNode(p, o); if (j) return j; } // 岩がなくなったら ⛰ 鉱脈へ
            return null;
        },
        fullWarn() { if (!this._fullT || Date.now() - this._fullT > 15000) { this._fullT = Date.now(); this.log('⚠ しまう場所がいっぱい！ 🧰収納箱を建てるか、📦で売ろう'); } },
        canHit(p, o) { const D = NODE[o]; if (!D) return false; if (D.tool === 'pick') return ((I[p.eq.pick] || {}).tier || 0) >= D.tier; return true; },
        nearestNode(p, o, at) { // at: そのマスの近く（12マス）だけ
            if (!this.canHit(p, o)) return null;
            const st = this.st, px = at == null ? Math.floor(p.x) : at % N, py = at == null ? Math.floor(p.y) : Math.floor(at / N), rx = at == null ? 46 : 13; let best = null;
            if (NODE[o].vein) { // ⛰ 鉱脈は、遠くにあるので一覧からさがす
                for (const v of st.veins || []) for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
                    const x = v.x + dx, y = v.y + dy, i = idx(x, y); if (st.obj[i] !== o) continue;
                    const key = 'n' + i; if (this.reserved(key, p) || (this.bad && this.bad[key] > Date.now()) || (at != null && Math.hypot(x - px, y - py) > 12)) continue;
                    const d = Math.hypot(x - p.x, y - p.y); if ((!best || d < best.d) && this.reachSet(p, this.nodeAccess(i))) best = { i, d, key };
                }
                return best ? { k: 'node', i: best.i, key: best.key } : null;
            }
            for (let r = 1; r < rx && !best; r++) {
                for (let y = py - r; y <= py + r; y++) for (let x = px - r; x <= px + r; x++) {
                    if (Math.max(Math.abs(x - px), Math.abs(y - py)) !== r || !inb(x, y)) continue;
                    const i = idx(x, y); if (st.obj[i] !== o) continue;
                    const key = 'n' + i; if (this.reserved(key, p) || (this.bad && this.bad[key] > Date.now())) continue;
                    const d = Math.hypot(x - p.x, y - p.y); if ((!best || d < best.d) && this.reachSet(p, this.nodeAccess(i))) best = { i, d, key };
                }
            }
            return best ? { k: 'node', i: best.i, key: best.key } : null;
        },
        nearMon(p, r) { let best = null; for (const m of this.st.mons) { if (m.hp <= 0) continue; const d = Math.hypot(m.x - p.x, m.y - p.y); if (d <= r && (!best || d < best.d)) best = { m, d }; } return best && best.m; },
        // 🛡 守る 人（寝ている人・家・旗の まわりの 人）の 近くに 来た 敵（2026-12-07 コアの かわりに 人）
        nearGuarded(m, r) { const st = this.st; for (const q of st.ppl) { if (q.down || !(q.sleeping || (q.job && q.job.k === 'camp'))) continue; if (Math.hypot(m.x - q.x, m.y - q.y) <= r) return true; } const c = this.core(); return !!c && Math.hypot(m.x - c.x - 0.5, m.y - c.y - 0.5) <= r; },
        coreThreat(p) { let best = null; const R0 = 8 + 1.5 * this.foc('guard'); for (const m of this.st.mons) { if (m.hp <= 0 || !this.nearGuarded(m, R0)) continue; const d = Math.hypot(m.x - p.x, m.y - p.y); if (d <= 24 && (!best || d < best.d)) best = { m, d }; } return best && best.m; }, // 📣 守る くせ（+）で 広く 守る
        guardJob(p) {
            const st = this.st, c = this.core(); let best = null;
            for (const m of st.mons) { const d = Math.hypot(m.x - p.x, m.y - p.y); if (d > 24 || !this.nearGuarded(m, 14)) continue; if (!best || d < best.d) best = { m, d }; }
            return best ? { k: 'fight', m: best.m.id } : { k: 'patrol' };
        },
        // 道を作る（着いたら true）
        goTo(p, set, hx, hy) {
            if (p.path && p.path.length) return false;
            const g = typeof set === 'function' ? set : (x, y) => set.has(idx(x, y));
            if (g(Math.floor(p.x), Math.floor(p.y))) return true;
            const pa = this.path(p.x, p.y, g, hx, hy); // 最後までさがす（広いマップで遠いとき）
            if (!pa) { if (p.job && p.job.key) { this.bad = this.bad || {}; this.bad[p.job.key] = Date.now() + 8000; } if (p.cmd && p.cmd.k !== 'hold') { this.flash(`${p.name}: そこへは行けない`); p.cmd = null; } p.think = p.job && ['meet', 'camp'].includes(p.job.k) ? 4 : 1; p.job = null; return false; }
            p.path = pa; return pa.length === 0;
        },
        // 🚩 夜に 集まる マス（2026-12-10「家に帰るのに みんな その場で 止まる」）: 旗の まわりが 畑・罠・寝床で うまると、行ける マスが なく、
        //   考えなおしを くりかえして 動かなかった。この人が 行ける マスが あるまで 広げる。どこにも なければ null（その場で 待つ）
        campGoal(p, cx, cy, lo, hi) {
            const r = this.regAt(p.x, p.y), a = this.regs().a, ok = (x, y) => inb(x, y) && this.walk(x, y) && !this.occ[idx(x, y)];
            const d = (x, y) => Math.max(Math.abs(x - cx), Math.abs(y - cy)), mk = R => (x, y) => { const k = d(x, y); return k >= lo && k <= R && ok(x, y); };
            for (const add of [0, 2, 5, 9, 16, 30]) {
                const R = hi + add; let hit = false;
                for (let y = cy - R; y <= cy + R && !hit; y++) for (let x = cx - R; x <= cx + R; x++) if (d(x, y) >= lo && ok(x, y) && (!r || a[idx(x, y)] === r)) { hit = true; break; }
                if (hit) return mk(R);
            }
            return null;
        },
        freeNear(x, y) { for (let r = 1; r <= 6; r++) { let best = null; for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue; const nx = x + dx, ny = y + dy; if (inb(nx, ny) && this.walk(nx, ny)) { const d = dx * dx + dy * dy; if (!best || d < best[2]) best = [nx, ny, d]; } } if (best) return best; } return null; },
        at(p, set) { return set.has(idx(Math.floor(p.x), Math.floor(p.y))); },
        swim(p) { const x = Math.floor(p.x), y = Math.floor(p.y); return inb(x, y) && this.st.ter[idx(x, y)] === T_WATER && !this.occ[idx(x, y)]; }, // 🌊 泳いでいる
        person(p, dt) {
            const st = this.st;
            if (p.down) return;
            p.cd = Math.max(0, p.cd - dt); if (p.jumpT > 0) p.jumpT -= dt; if (p.waveT > 0) p.waveT -= dt;
            const mh = this.maxHp(p); if (p.hp > mh) p.hp = mh;
            // 癒しの泉
            if (p.hp < mh) for (const b of st.blds) { const H = B[b.type].heal; if (H && b.done && Math.hypot(b.x + 0.5 - p.x, b.y + 0.5 - p.y) <= 3) { p.hp = Math.min(mh, p.hp + H * dt); break; } }
            p.restCD = Math.max(0, (p.restCD || 0) - dt);
            // 🛏 休憩中: HPが回復。満タンになったら仕事にもどる（夜でも）。外で休んでいて敵が近づいたら起きる
            if (p.sleeping) {
                p.hp = Math.min(mh, p.hp + this.restRate(p) * dt);
                const foe = !this.safe(p) && st.mons.some(m => m.hp > 0 && Math.hypot(m.x - p.x, m.y - p.y) < 2.2);
                if ((p.hp >= mh && !(p.shelter && this.isNight())) || foe) { p.sleeping = false; p.restBed = 0; p.shelter = false; if (p.cmd && p.cmd.k === 'sleep') p.cmd = null; p.job = null; p.think = 0; if (foe) p.restCD = 8; }
                return;
            }
            // 🩹 自動で休憩: 体力がへったら、今の仕事をやめて休む（指示があるとき・戦っているときはのぞく）
            if (!p.cmd && !(p.job && (p.job.k === 'sleep' || p.job.k === 'fight')) && (p.job || (p.path && p.path.length)) && this.needRest(p) && (p.restOK || this.brain().ask === false || (this.brain().trust || {}).rest === 'ok')) { p.job = null; p.path = null; p.working = false; p.think = 0; }
            // 🧱 通れないマスにいる（足もとに建物ができた など）→ 近くの通れるマスへ出る
            { const tx = Math.floor(p.x), ty = Math.floor(p.y); if (!this.walk(tx, ty)) { const e = this.freeNear(tx, ty); if (e) { p.x = e[0] + 0.5; p.y = e[1] + 0.5; p.path = null; } } }
            this.freeTrap(p, dt);
            // 近くにモンスター: 武器があれば戦う
            const fm = p.fight || 'near';
            if (fm !== 'none' && st.mons.length && (!p.job || p.job.k !== 'fight') && p.eq.weapon && !(p.cmd && p.cmd.k === 'sleep') && !(p.job && p.job.k === 'sleep')) {
                const reach = Math.max(1.3, ((I[p.eq.weapon] || {}).rng || 0) + 0.3);
                const m = st.mons.find(q => Math.hypot(q.x - p.x, q.y - p.y) < reach);
                if (m) { p.job = { k: 'fight', m: m.id, back: true }; p.path = null; }
                else if (fm === 'hunt' && !p.cmd) { const n = this.nearMon(p, 26); if (n) { p.job = { k: 'fight', m: n.id, hunt: true }; p.path = null; } }
            }
            if (p.mar && this.march(p, dt)) return; // 🚶 班長の 後ろを 歩く
            // 歩く
            if (p.path && p.path.length) {
                const [tx, ty] = p.path[0], gx = tx + 0.5, gy = ty + 0.5, dx = gx - p.x, dy = gy - p.y, d = Math.hypot(dx, dy), sp = this.speedOf(p) * dt * (this.swim(p) ? 0.45 : 1);
                if (!this.walk(tx, ty)) { p.path = null; return; }
                // とちゅうのマスは、まん中の近く（0.3）まで来たら次へ（すれちがう人とまん中を取り合わない）
                // 最後のマスも、ほかの人がいて混んでいたら、まん中の近く（0.35）で着いたことにする（まん中に入れず、まわりを回りつづけないように）
                if (d <= sp) { p.x = gx; p.y = gy; p.path.shift(); } else if (d < 0.3 && p.path.length > 1) p.path.shift(); else if (d < 0.35 && p.path.length === 1 && this.st.ppl.some(q => q !== p && !q.down && Math.hypot(q.x - p.x, q.y - p.y) < 0.6)) p.path.shift(); else { p.x += dx / d * sp; p.y += dy / d * sp; }
                if (Math.abs(dx) > d * 0.35) p.face = dx < 0 ? -1 : 1; p.walkT = (p.walkT || 0) + dt * (this.running(p) || this.isRain() ? 1.6 : 1); p.working = false; p.wd = (p.wd || 0) + sp;
                { const tx2 = Math.floor(p.x), ty2 = Math.floor(p.y), ct = ty2 * N + tx2; if (p.trI !== ct) { p.trI = ct; (p.trail || (p.trail = [])).push([tx2, ty2]); if (p.trail.length > 14) p.trail.shift(); this.tread(ct); } } // 🚶 歩いた あと（班の 人が ついて 歩く）
                return;
            }
            if (!p.job) { p.idl = (p.idl || 0) + dt; p.think = (p.think || 0) - dt; if (p.think > 0) return; p.think = 0.35 + Math.random() * 0.3; p.job = this.command(p); p.workT = 0; p.working = false; if (!p.job) return; }
            const j = p.job;
            const done = () => { p.job = null; p.working = false; };
            switch (j.k) {
                case 'move': {
                    const g = (x, y) => x === j.x && y === j.y;
                    if (!g(Math.floor(p.x), Math.floor(p.y))) { if (!this.goTo(p, g, j.x, j.y)) return; }
                    // 📍 着いたら、役わりの仕事にもどる（2026-12-04）。「📍 そこで待つ」（stay）のときだけ待つ
                    if (p.cmd && p.cmd.k === 'move') { if (p.cmd.stay) p.cmd = { k: 'hold', x: j.x, y: j.y }; else { p.cmd = null; p.think = 0.3; return done(); } }
                    return;
                }
                case 'store': {
                    if (!this.carried(p)) return done();
                    const b = this.nearStore(p, s => this.free(s) > 0);
                    if (!b) { this.fullWarn(); p.think = 3; return done(); }
                    const set = this.access(b); if (!this.at(p, set)) { if (!this.goTo(p, set, b.x, b.y)) return; }
                    let moved = 0; for (const k of Object.keys(p.inv)) { const n = Math.min(p.inv[k], this.free(b)); if (n <= 0) break; addTo(b.inv, k, n); addTo(p.inv, k, -n); moved += n; }
                    if (moved) st.fx.push({ k: 'txt', x: p.x, y: p.y - 0.6, text: `📦+${moved}`, t: 0, dur: 0.8 });
                    if (!this.carried(p)) return done();
                    return; // まだ残っている → 次の箱へ
                }
                case 'farm': case 'fish': {
                    const b = this.bmap.get(j.b), farm = j.k === 'farm'; if (!b || !b.done || this.isNight() || (farm && !(b.grow >= 1))) return done();
                    const on = (x, y) => x === b.x && y === b.y; if (!on(Math.floor(p.x), Math.floor(p.y))) { if (!this.goTo(p, on, b.x, b.y)) return; }
                    p.working = true; p.workT += dt; this.train(p, 'farm', dt); if (!farm && b.wd && b.wd[0]) p.face = b.wd[0];
                    if (p.workT < (farm ? 1.4 : 5) / this.workMul(p, 'farm')) return;
                    p.workT = 0; const it = farm ? 'veg' : 'fish', n = Math.min(this.room(p), (farm ? 2 : 1) + (this.skLv(p, 'farm') >= 3 ? 1 : 0));
                    if (n > 0) { addTo(p.inv, it, n); st.stats.gathered += n; addTo(this.repSq(p.sq || 0).got, it, n); st.fx.push({ k: 'txt', x: p.x, y: p.y - 0.6, text: `${I[it].ic}+${n}`, t: 0, dur: 0.8 }); }
                    if (farm) { b.grow = 0; p.working = false; p.job = (this.room(p) > 0 && this.jobOf('farm', p)) || { k: 'store' }; return; } // となりの畑へ続けて行く
                    j.n = (j.n || 0) + 1; if (this.room(p) <= 0 || j.n >= 5) { p.working = false; p.job = { k: 'store' }; }
                    return;
                }
                case 'dance': { // 🎪 やぐらのまわりを、みんなで回っておどる（内側と外側は逆回り）
                    const E = st.fest, b = E && this.bmap.get(E.b); if (!b || this.isNight()) return done();
                    const i = Math.max(0, E.ids.indexOf(p.id)), n = Math.max(1, E.ids.length), ring = i % 2, beat = Math.floor((E.T - E.t) / 2.4), a = ((i >> 1) / Math.ceil(n / 2) + (ring ? -1 : 1) * beat / 14) * Math.PI * 2, rr = ring ? 4 : 2.7, gx = Math.floor(b.x + 1 + Math.cos(a) * rr), gy = Math.floor(b.y + 1 + Math.sin(a) * rr);
                    if (j.bt !== beat) { j.bt = beat; j.ok = false; }
                    if (!j.ok) { const g = (x, y) => Math.max(Math.abs(x - gx), Math.abs(y - gy)) <= 1 && this.walk(x, y) && !this.occ[idx(x, y)]; if (!g(Math.floor(p.x), Math.floor(p.y)) && !this.goTo(p, g, gx, gy)) return; j.ok = true; }
                    p.face = b.x + 1 < p.x ? -1 : 1; if (!(p.jumpT > 0) && Math.floor(E.t * 2 + i) % 4 === 0) p.jumpT = 0.5; if (!(p.waveT > 0)) p.waveT = 1;
                    return;
                }
                case 'clear': { // 🧹 切り株などをかたづける
                    const i = j.i, x = i % N, y = (i - x) / N;
                    if (!CLEARABLE.has(st.obj[i])) { if (p.cmd && p.cmd.k === 'clear') p.cmd = null; return done(); }
                    const near = (ax, ay) => Math.abs(ax - x) <= 1 && Math.abs(ay - y) <= 1 && this.walk(ax, ay);
                    if (!near(Math.floor(p.x), Math.floor(p.y))) { if (!this.goTo(p, near, x, y)) return; }
                    p.working = true; p.face = x + 0.5 < p.x ? -1 : 1; p.workT += dt;
                    if (p.workT >= 1.2 / this.workMul(p)) {
                        st.obj[i] = 0; st.amt[i] = 0; delete st.regrow[i]; this.tileDirty(i); this.accCache = new Map(); this.flowDirty = true;
                        st.fx.push({ k: 'puff', x: x + 0.5, y: y + 0.5, t: 0, dur: 0.5 }); p.working = false;
                        if (p.cmd && p.cmd.k === 'clear') p.cmd = null; return done();
                    }
                    return;
                }
                case 'node': {
                    const i = j.i, x = i % N, y = (i - x) / N, o = st.obj[i], D = NODE[o];
                    if (!D || !this.canHit(p, o)) return done();
                    const set = this.nodeAccess(i); if (!this.at(p, set)) { if (!this.goTo(p, set, x, y)) return; }
                    if (this.room(p) <= 0) { p.job = { k: 'store' }; return; }
                    p.working = true; p.face = x + 0.5 < p.x ? -1 : 1;
                    const tool = I[p.eq[D.tool]], pow = (tool && tool.pow) || 1, sk = D.tool === 'pick' ? 'mine' : 'gather', iv = (tool ? 0.9 : 1.6) / this.workMul(p, sk);
                    p.workT += dt; this.train(p, sk, dt);
                    if (p.workT >= iv) {
                        p.workT -= iv;
                        const n = Math.min(pow, st.amt[i], this.room(p));
                        st.amt[i] -= n; addTo(p.inv, D.res, n); this.sfxAt(D.tool === 'pick' ? 'mine' : 'chop', x + 0.5, y + 0.5, { gap: 90, pitch: 0.9 + Math.random() * 0.2 }); st.stats.gathered += n; addTo(this.repSq(p.sq || 0).got, D.res, n);
                        st.fx.push({ k: 'txt', x: x + 0.5, y: y, text: `${I[D.res].ic}+${n}`, t: 0, dur: 0.7 });
                        if (st.amt[i] <= 0) {
                            if (o === O_TREE) this.sfxAt('fell', x + 0.5, y + 0.5, { gap: 120 });
                            if (o === O_TREE && Math.random() < 0.5) { if (this.room(p) > 0) addTo(p.inv, 'sapling', 1); else this.pile(x + 0.5, y + 0.5, { sapling: 1 }); st.fx.push({ k: 'txt', x: x + 0.5, y: y - 0.4, text: '🌱+1', t: 0, dur: 0.9 }); } // 🌱 苗が 落ちる
                            st.obj[i] = D.rem || 0; if (D.rem) st.regrow[i] = { o, d: D.days }; else delete st.regrow[i];
                            if (this.occ[i]) { st.obj[i] = 0; delete st.regrow[i]; } // 🪓 予定地の 下 → なにも のこさない
                            this.tileDirty(i); this.accCache = new Map(); this.flowDirty = true; p.working = false; // 岩・鉱石は消える（鉱脈・木・しげみはもどる）（2026-12-07 なおし: この 行が 上の コメントの 中に 入っていて 動いていなかった）
                            const cmdG = p.cmd && p.cmd.k === 'gather'; if (cmdG) p.cmd = null;
                            p.job = cmdG || this.carried(p) >= this.capP(p) * 0.5 ? { k: 'store' } : null;
                        }
                        else if (this.room(p) <= 0) p.job = { k: 'store' };
                    }
                    return;
                }
                case 'fetch': case 'equip': {
                    const from = this.bmap.get(j.from), box = from && (j.out ? from.out : from.inv); if (!box) return done();
                    const set = this.access(from); if (!this.at(p, set)) { if (!this.goTo(p, set, from.x, from.y)) return; }
                    if (j.k === 'equip') {
                        if (!(from.inv[j.item] > 0)) return done();
                        const slot = I[j.item].slot, old = p.eq[slot];
                        addTo(from.inv, j.item, -1); p.eq[slot] = j.item;
                        if (old) { if (this.free(from) > 0) addTo(from.inv, old, 1); else addTo(p.inv, old, 1); }
                        st.fx.push({ k: 'txt', x: p.x, y: p.y - 0.6, text: `${I[j.item].ic} ${I[j.item].n}`, t: 0, dur: 1.1 });
                        return done();
                    }
                    const n = Math.min(j.n, box[j.item] || 0, this.room(p));
                    if (n <= 0) return done();
                    addTo(box, j.item, -n); if (j.out && box[j.item] <= 0) delete box[j.item]; addTo(p.inv, j.item, n);
                    p.job = { k: 'deliver', item: j.item, n, to: j.to, store: j.store, sell: j.sell, belt: j.belt };
                    return;
                }
                case 'deliver': {
                    const to = this.bmap.get(j.to); if (!to) return done();
                    const set = this.access(to); if (!this.at(p, set)) { if (!this.goTo(p, set, to.x, to.y)) return; }
                    const have = Math.min(p.inv[j.item] || 0, j.n);
                    if (j.sell) { // 💰 売る
                        if (have > 0) { const c = have * this.sellPrice(j.item); addTo(p.inv, j.item, -have); st.coin += c; st.stats.sold += c; this.repSq(p.sq || 0).sold += c; st.fx.push({ k: 'txt', x: p.x, y: p.y - 0.6, text: '💰+' + c, t: 0, dur: 1.1 }); snd('click', { gap: 40 });
                            const q = (st.sellQ || []).find(q => q.item === j.item); if (q) { q.n -= have; if (q.n <= 0) st.sellQ = st.sellQ.filter(x => x !== q); } }
                        return done();
                    }
                    if (j.store) { const n = Math.min(have, this.free(to)); if (n > 0) { addTo(to.inv, j.item, n); addTo(p.inv, j.item, -n); if (p.cmd && p.cmd.k === 'haul') p.cmd.n -= n; if (j.belt) this.beltGot(j.belt, n); } return done(); }
                    const s = this.sites().find(q => q.b === to); if (!s) return done();
                    const want = Math.min(have, (s.need[j.item] || 0) - (s.got[j.item] || 0));
                    if (want > 0) { addTo(s.got, j.item, want); addTo(p.inv, j.item, -want); if (j.belt) this.beltGot(j.belt, want); }
                    return done();
                }
                case 'build': case 'repair': {
                    const b = this.bmap.get(j.b); if (!b) return done();
                    const set = this.access(b); if (!this.at(p, set)) { if (!this.goTo(p, set, b.x, b.y)) return; }
                    p.working = true; p.face = b.x + 0.5 < p.x ? -1 : 1;
                    const w = dt * this.workMul(p, 'build'); this.train(p, 'build', dt);
                    if (j.k === 'repair') { b.hp = Math.min(b.maxHp, b.hp + w * 14); if (b.hp >= b.maxHp) { if (p.cmd && p.cmd.k === 'repair') p.cmd = null; done(); } return; }
                    if (!b.done) {
                        const D = B[b.type]; if (!this.ready({ need: D.cost, got: b.got })) return done();
                        b.prog += w; b.hp = Math.min(b.maxHp, Math.round(D.hp * (0.3 + 0.7 * b.prog / D.work)));
                        if (b.prog >= D.work && D.plant) { const ii = idx(b.x, b.y); st.blds = st.blds.filter(q => q !== b); st.obj[ii] = O_SPROUT; st.regrow[ii] = { o: O_TREE, d: 1 }; this.tileDirty(ii); this.rebuildOcc(); st.fx.push({ k: 'txt', x: b.x + 0.5, y: b.y, text: '🌱', t: 0, dur: 0.9 }); snd('click', { gap: 40 }); done(); } // 🌱 植えた → 1日で 木
                        else if (b.prog >= D.work) { b.done = true; b.hp = b.maxHp; b.got = {}; this.sfxAt('built', b.x + 0.5, b.y + 0.5, { gap: 150 }); st.stats.built++; this.repSq(p.sq || 0).built++; this.ev(`🔨 ${D.name}が できた・${sqName(p.sq || 0)}`); st.ppl.forEach(q => { if (!q.down && !q.sleeping && Math.hypot(q.x - b.x, q.y - b.y) < 7) q.jumpT = 0.7; }); this.rebuildOcc(); this.assignBeds(); snd('click', { gap: 40 }); this.emitStat(); done(); } // 🎉 できたら まわりの 人が ジャンプ
                    } else if (b.up) {
                        const T = B[b.up.to]; if (!this.ready({ need: T.cost, got: b.up.got })) return done();
                        b.up.prog += w;
                        if (b.up.prog >= T.work) { b.type = b.up.to; b.maxHp = T.hp; b.hp = T.hp; delete b.up; if (T.cap && !b.inv) b.inv = {}; st.stats.built++; this.rebuildOcc(); this.assignBeds(); this.log(`⬆ ${T.name}にグレードアップ！`); snd('click', { gap: 40 }); this.emitStat(); done(); }
                    } else done();
                    return;
                }
                case 'craft': {
                    const b = this.bmap.get(j.b); if (!b || !b.batch) return done();
                    const r = RC.find(x => x.id === b.batch.r); if (!this.ready({ need: r.in, got: b.batch.got })) return done();
                    const set = this.access(b); if (!this.at(p, set)) { if (!this.goTo(p, set, b.x, b.y)) return; }
                    p.working = true; this.train(p, 'craft', dt); b.batch.prog += dt * this.workMul(p, 'craft');
                    if (b.batch.prog >= r.work) {
                        for (const k in r.out) addTo(b.out, k, r.out[k]);
                        st.stats.crafted++; this.repSq(p.sq || 0).crafted++; b.batch = null; const q = b.q[0]; if (q && q.r === r.id && --q.n <= 0) b.q.shift();
                        this.emitStat(); done();
                    }
                    return;
                }
                case 'research': {
                    const b = this.bmap.get(j.b), cur = st.research.cur && R.find(r => r.id === st.research.cur); if (!b || !cur) return done();
                    const set = this.access(b); if (!this.at(p, set)) { if (!this.goTo(p, set, b.x, b.y)) return; }
                    p.working = true; this.train(p, 'craft', dt); st.research.prog += dt * this.workMul(p, 'craft');
                    if (st.research.prog >= cur.pts) {
                        st.research.done[cur.id] = true; this.ev(`🧪 ${cur.name}を 研究した`); st.research.cur = null; st.research.prog = 0; st.research.got = {};
                        this.log(`🧪 研究「${cur.name}」ができた！ ${cur.desc}`); this.clSnd('research', { gap: 0 });
                        this.emitStat(); done();
                    }
                    return;
                }
                case 'bwait': { // 🏭 運び道: 材料ができるのを・先があくのを 待つ（1秒ごとに また 見る）
                    const b = this.bmap.get(j.b); if (!b || this.isNight()) return done();
                    const set = this.access(b); if (!this.at(p, set)) { if (!this.goTo(p, set, b.x, b.y)) return; }
                    j.t = (j.t || 0) + dt; if (j.t > 1) done(); return;
                }
                case 'take': {
                    const b = this.bmap.get(j.b); if (!b || !b.out || !sum(b.out)) return done();
                    const set = this.access(b); if (!this.at(p, set)) { if (!this.goTo(p, set, b.x, b.y)) return; }
                    for (const k of Object.keys(b.out)) { if (this.beltOut(b, k)) continue; const n = Math.min(b.out[k], this.room(p)); if (n <= 0) break; addTo(b.out, k, -n); addTo(p.inv, k, n); }
                    p.job = { k: 'store' }; return;
                }
                case 'pickup': {
                    const q = st.piles.find(x => x.id === j.id); if (!q) return done();
                    const g = (x, y) => Math.abs(x + 0.5 - q.x) <= 1 && Math.abs(y + 0.5 - q.y) <= 1 && this.walk(x, y);
                    if (!g(Math.floor(p.x), Math.floor(p.y))) { if (!this.goTo(p, g, Math.floor(q.x), Math.floor(q.y))) return; }
                    for (const k of Object.keys(q.inv)) { const n = Math.min(q.inv[k], this.room(p)); if (n <= 0) break; addTo(q.inv, k, -n); addTo(p.inv, k, n); }
                    if (!sum(q.inv)) st.piles = st.piles.filter(x => x !== q);
                    p.job = { k: 'store' }; return;
                }
                case 'sleep': {
                    if (j.night && !this.isNight()) return done();
                    if (p.hp >= this.maxHp(p) && !j.night) { if (p.cmd && p.cmd.k === 'sleep') { p.cmd = null; this.flash(`${p.name}: 体力は満タン`); } return done(); }
                    const b = j.b && this.bmap.get(j.b);
                    if (j.b && !b) { j.b = 0; return; } // 寝床がなくなった → その場で休む
                    if (b) { const [w, h] = this.dims(b), on = (x, y) => x >= b.x && x < b.x + w && y >= b.y && y < b.y + h; if (!on(Math.floor(p.x), Math.floor(p.y))) { if (!this.goTo(p, on, b.x, b.y)) { if (j.night && !p.job && !p.cmd) { p.job = { k: 'camp' }; p.think = 0; } return; } } } // 寝床へ 行けない 夜は 旗へ
                    p.sleeping = true; p.restBed = b ? b.id : 0; p.working = false; p.path = null; p.shelter = !!j.night;
                    return;
                }
                case 'chain': { // 🔗 リレー: 自分の 区間（pts[seg] → pts[seg+1]）を 行き来して、次の 人に 手わたす
                    const Rl = (st.relays || []).find(r => r.id === j.rid), seg = j.seg; if (!Rl || this.isNight()) { if (Rl) this.endRelay(Rl); return done(); }
                    const to = this.bmap.get(Rl.to), from = this.bmap.get(Rl.from), site = to && this.sites().find(q => q.b === to); if (!from || !site) { this.endRelay(Rl); return done(); }
                    const A = Rl.pts[seg], B = Rl.pts[seg + 1], last = seg === Rl.pts.length - 2, item = Rl.item, have = p.inv[item] || 0;
                    const goP = P => { const g = (x, y) => Math.max(Math.abs(x - P[0]), Math.abs(y - P[1])) <= 1 && this.walk(x, y); if (g(Math.floor(p.x), Math.floor(p.y))) return true; this.goTo(p, g, P[0], P[1]); return false; };
                    if (!have) {
                        if (!goP(A)) return;
                        if (seg === 0) {
                            const left = (site.need[item] || 0) - (site.got[item] || 0) - this.inbound(to.id, item) - Rl.fly;
                            if (left <= 0 || this.avail(from, item) <= 0) { if (Rl.fly <= 0) { this.endRelay(Rl); return; } return; }
                            const n = Math.min(left, this.avail(from, item), this.room(p)); if (n <= 0) return; addTo(from.inv, item, -n); addTo(p.inv, item, n); Rl.fly += n; j.w = 0;
                        } else if (Rl.buf[seg] > 0) { const n = Math.min(Rl.buf[seg], this.room(p)); Rl.buf[seg] -= n; addTo(p.inv, item, n); j.w = 0; }
                        else { j.w = (j.w || 0) + dt; if (j.w > 25) { this.endRelay(Rl); return; } const P0 = Rl.pts[seg - 1]; p.face = P0[0] + 0.5 < p.x ? -1 : 1; }
                        return;
                    }
                    if (!goP(B)) return;
                    if (last) { const want = Math.max(0, Math.min(have, (site.need[item] || 0) - (site.got[item] || 0))); if (want > 0) { addTo(site.got, item, want); addTo(p.inv, item, -want); } Rl.fly = Math.max(0, Rl.fly - have); if ((site.need[item] || 0) - (site.got[item] || 0) <= 0) this.endRelay(Rl); }
                    else { const nx = this.pById(Rl.ppl[seg + 1]); Rl.buf[seg + 1] += have; addTo(p.inv, item, -have); st.fx.push({ k: 'pass', x: p.x, y: p.y - 0.3, x1: nx ? nx.x : B[0] + 0.5, y1: (nx ? nx.y : B[1] + 0.5) - 0.3, ic: I[item].ic, t: 0, dur: 0.45 }); }
                    return;
                }
                case 'meet': { // 🙌 朝: 旗の まわりに 輪に なる → おわったら みんなで ジャンプして 仕事へ
                    const c = this.core(); if (!c || !(st.meet > 0)) return done();
                    const a = p.id * 2.39996, rr = 2.2 + (p.id % 3) * 0.9, gx = Math.floor(c.x + 0.5 + Math.cos(a) * rr), gy = Math.floor(c.y + 0.5 + Math.sin(a) * rr);
                    const g = (x, y) => Math.max(Math.abs(x - gx), Math.abs(y - gy)) <= 1 && this.walk(x, y) && !this.occ[idx(x, y)];
                    if (!g(Math.floor(p.x), Math.floor(p.y))) { if (!this.goTo(p, g, gx, gy)) return; }
                    p.face = c.x + 0.5 < p.x ? -1 : 1; j.at = true;
                    return;
                }
                case 'drill': { // 🚩 仕事がない班: 見回り・並んで待つ
                    if (this.isNight() || st.meet > 0) return done();
                    const L = this.leaderOf(p); j.t = (j.t || 0) + dt;
                    if (j.m === 'tour' && L === p) { const g = (x, y) => x === j.x && y === j.y; if (!g(Math.floor(p.x), Math.floor(p.y))) { if (!this.goTo(p, g, j.x, j.y)) return; } p.tp++; p.think = 0; return done(); }
                    if (j.m === 'tour') {
                        if (!L || !L.job || L.job.k !== 'drill' || L.job.m !== 'tour') { if (j.t > 0.8) done(); return; }
                        const d = Math.hypot(L.x - p.x, L.y - p.y);
                        if (d < 5 && L.path && L.path.length > 2) { p.mar = L.id; p.mrank = this.squads()[p.sq].indexOf(p); p.path = null; return; }
                        if (d >= 5) { const lx = Math.floor(L.x), ly = Math.floor(L.y), g = (x, y) => Math.max(Math.abs(x - lx), Math.abs(y - ly)) <= 2 && this.walk(x, y); if (!this.goTo(p, g, lx, ly)) return; }
                        if (j.t > 3) done(); return;
                    }
                    if (!j.P) { j.P = this.lineAt(p); if (!j.P) { p.think = 3; return done(); } }
                    const g = (x, y) => x === j.P[0] && y === j.P[1]; if (!g(Math.floor(p.x), Math.floor(p.y))) { if (!this.goTo(p, g, j.P[0], j.P[1])) return; j.t = 0; }
                    p.idl = (p.idl || 0) + dt; p.face = this.core().x + 0.5 < p.x ? -1 : 1; if (j.t > 2) { p.think = 0; done(); }
                    return;
                }
                case 'camp': { // 🚩 夜: 旗の まわり（2マス）に 集まって 少し 待つ（2秒ごとに また 考える）
                    const c0 = this.core(), c = j.arm && st.guardAt ? st.guardAt : c0; if (!c0 || !this.isNight()) return done(); // 🛡 戦える人は「守る場所」へ（2026-12-11）
                    let g = this.campGoal(p, c.x, c.y, 0, j.arm ? 3 : 2), face = c.x + 0.5;
                    if (!j.arm) { const F = this.fireAt(); if (F) { const R2 = st.ppl.filter(q => q.job && q.job.k === 'camp' && !q.job.arm).length > 7 ? 2 : 1; g = this.campGoal(p, F.x, F.y, 1, R2); face = F.x + 0.5; } } // 🔥 たき火を かこむ
                    if (j.arm && st.mons.length) { // ⚔ 敵が 来たら 敵の 方を 向いて 横 1列に ならぶ（弓の 人が 前で うてる）
                        let m0 = null; for (const m of st.mons) { const d = Math.hypot(m.x - c.x, m.y - c.y); if (m.hp > 0 && (!m0 || d < m0.d)) m0 = { m, d }; }
                        if (m0 && m0.d < 24) {
                            // 考えなおしている 一瞬の 人も 数える（ぬくと 番号が ずれて 同じ マスに 2人 立つ）
                            const Ls = st.ppl.filter(q => !q.down && (q.job ? q.job.k === 'camp' && q.job.arm : !q.cmd && !q.sleeping && q.eq.weapon && (q.fight || 'near') !== 'none')).sort((a, b) => a.id - b.id), k = Ls.indexOf(p), n = Ls.length, a = Math.round(Math.atan2(m0.m.y - c.y - 0.5, m0.m.x - c.x - 0.5) / (Math.PI / 8)) * (Math.PI / 8); // 向きは16方向にそろえる（敵が少し動くたびに四捨五入が変わって、2人が同じマスに立つのを防ぐ）
                            const lx = Math.round(c.x + 0.5 + Math.cos(a) * 2.6 - Math.sin(a) * (k - (n - 1) / 2) - 0.499), ly = Math.round(c.y + 0.5 + Math.sin(a) * 2.6 + Math.cos(a) * (k - (n - 1) / 2) - 0.499);
                            g = this.walk(lx, ly) && !this.occ[idx(lx, ly)] ? this.campGoal(p, lx, ly, 0, 0) : this.campGoal(p, lx, ly, 0, 1); face = m0.m.x; j.line = true;
                            if (n >= 2 && this._rally !== st.day) { this._rally = st.day; this.say = { text: '⚔ 横に ならべ！', col: '#ff5a6e', t: 2.5 }; }
                        }
                    }
                    if (g && !g(Math.floor(p.x), Math.floor(p.y))) { if (!this.goTo(p, g, c.x, c.y)) return; }
                    p.face = face < p.x ? -1 : 1; j.t = (j.t || 0) + dt; if (j.t >= (j.arm ? 2 : 6)) done(); // 戦える人は 2秒ごと・たき火の 人は 6秒ごとに 考えなおす
                    return;
                }
                case 'fight': case 'patrol': {
                    if (!j.back && !this.isNight()) return done();
                    const m = j.m && st.mons.find(q => q.id === j.m);
                    if (!m || m.hp <= 0) {
                        if (j.hunt) { const n = this.nearMon(p, 26); if (n) { p.job = { k: 'fight', m: n.id, hunt: true }; return; } return done(); } // 🎯 次に近い敵へ
                        if (j.back || !this.hasRole(p, 'guard')) return done();
                        const nj = this.guardJob(p); p.job = nj;
                        if (nj.k === 'patrol') { const c = this.core(), ring = (x, y) => Math.max(Math.abs(x - c.x), Math.abs(y - c.y)) <= 3 && this.walk(x, y); if (!ring(Math.floor(p.x), Math.floor(p.y)) && (!p.path || !p.path.length)) p.path = this.path(p.x, p.y, ring, c.x, c.y) || null; }
                        return;
                    }
                    const W = I[p.eq.weapon] || {}, reach = W.rng || 1, d = Math.hypot(m.x - p.x, m.y - p.y);
                    if (d > reach) {
                        if (j.back && d > 3 && !j.cmdAtk) return done();
                        p.re = (p.re || 0) - dt;
                        if (!p.path || !p.path.length || p.re <= 0) { p.re = 0.6; const pa = this.path(p.x, p.y, (x, y) => Math.hypot(x + 0.5 - m.x, y + 0.5 - m.y) <= Math.max(1, reach), Math.floor(m.x), Math.floor(m.y), 1500); p.path = pa; if (!pa) done(); }
                        return;
                    }
                    p.path = null; p.face = m.x < p.x ? -1 : 1;
                    this.train(p, 'fight', dt); if (p.cd <= 0) { m.hp -= (W.atk || 2) * (1 + 0.1 * this.skLv(p, 'fight')) * (1 + 0.05 * this.foc('guard')) * this.city('atk') * (W.rng ? MON[m.k].armor || 1 : 1); m.hitT = 0.2; p.cd = W.rng ? 1 : 0.8; this.sfxAt(W.rng ? 'shoot' : 'hit', m.x, m.y, { gap: 60, pitch: 0.9 + Math.random() * 0.2 }); if (W.rng) st.shots.push({ x0: p.x, y0: p.y, x1: m.x, y1: m.y, t: 0, dur: 0.18, col: '#ffe08a' }); }
                    return;
                }
            }
            done();
        },
        // ---------------- 🧠 頭の良さ（2026-12-05） ----------------
        //   軽くするために: 学ぶのは 指示や 建てたとき だけ・考えるのは 仕事を さがすとき だけ・建てるのは 12秒に1回・おぼえる数に 上限
        //   st.brain.acts = { ようす: { 動き: 回数 } }（ようす = 昼か夜 | たりないもの）・st.brain.tpl = [{ items: [[建物, dx, dy]], n: 建てた回数 }]
        // 2026-12-06「人それぞれではなく 全体で同じ知能・次の回にも引き継ぐ」: st.iq（みんなで 1つ）・MIND_KEY に 保存
        iqLv() { const x = (this.st && this.st.iq) || 0; let l = 0; while (l < IQ_LV.length - 1 && x >= IQ_LV[l + 1]) l++; return l; },
        gainIq(p, n) {
            const st = this.st; if (!st) return; const l0 = this.iqLv(); st.iq = Math.min(IQ_LV[IQ_LV.length - 1], (st.iq || 0) + n); const l1 = this.iqLv();
            if (l1 > l0) { this.log(`🧠 みんなの 頭の良さが Lv${l1}${{ 1: '。指示が なくても 動く', 3: '。自分で 考えて 建てる', 4: '。学んだことを 先に する' }[l1] || ''}`); this.saveMind(); }
        },
        // 🧠 いま できること（2026-12-06「今できることを簡単に見れる部分」）: Lv ごとの できること（✅ できる・🔒 まだ）と、Lv で ふえるもの
        IQ_CAN: [[1, '指示が なくても 教わった 仕事を する'], [3, 'おぼえた 形を 自分で 建てる', 1], [4, 'よく 言われる 仕事を 先に する'], [6, '1回 建てた 形でも 自分で 建てる', 1]].filter(r => SELF_BUILD || !r[2]), // [Lv, 文, 自分で 建てる]
        iqCan() {
            const lv = this.iqLv(), box = mk('div', 'cl-iqcan');
            this.IQ_CAN.forEach(([l, t]) => { const r = mk('div', 'cl-iqrow' + (lv >= l ? ' on' : '')); r.dataset.lv = l; r.append(mk('b', '', lv >= l ? '✅' : '🔒'), mk('span', '', `Lv${l}`), mk('i', '', t)); box.appendChild(r); });
            const r = mk('div', 'cl-iqrow on cl-iqnum'); r.append(mk('b', '', '⚡'), mk('span', '', `Lv${lv}`), mk('i', '', `仕事が +${lv * 3}% はやい・夜は ${6 + 2 * lv}マス先の 敵に 気づく`)); box.appendChild(r);
            return box;
        },
        brain() {
            const st = this.st; if (!st.brain) st.brain = { acts: {}, tpl: [] }; const Bn = st.brain;
            if (!Bn.nid) { Bn.nid = 1; Bn.tpl.forEach(q => { q.id = Bn.nid++; if (q.s === undefined) q.s = q.n || 0; }); } // 前の 保存にも 番号と 👍 を つける
            return Bn;
        },
        // 🧠 しつけ（2026-12-06「人が変な建築を勝手にしてしまう」）: 形ごとに 👍（q.s）。✅・夜を こえた で ふえる、❌・すぐ こわした で へる。0より 下は わすれる
        //   q = { id, items, n: 自分で 建てた回数, s: 👍, ok: false なら 建てない, bp: 設計図, dir: コアから どちら向きに 建てたか（8方向の 回数）, bad: ❌の 場所 }
        tplOf(id) { return this.brain().tpl.find(q => q.id === id) || null; },
        tplName(q) { const c = {}; q.items.forEach(([t]) => { c[t] = (c[t] || 0) + 1; }); return Object.keys(c).slice(0, 3).map(t => `${B[t].ic}${B[t].name}${c[t] > 1 ? '×' + c[t] : ''}`).join(' ') + (Object.keys(c).length > 3 ? ' …' : ''); },
        tplSize(q) { return [Math.max(...q.items.map(([t, dx]) => dx + (B[t].w || 1))), Math.max(...q.items.map(([t, , dy]) => dy + (B[t].h || 1)))]; },
        tplScore(id, d, why) {
            const T = this.brain().tpl, q = T.find(q => q.id === id); if (!q) return;
            q.s = Math.max(-9, Math.min(20, (q.s || 0) + d));
            if (q.s >= 0) return;
            if (q.bp) { q.s = 0; q.ok = false; this.log(`🧠 設計図 ${this.tplName(q)}は「だめ」に した（${why}）`); return; }
            T.splice(T.indexOf(q), 1); this.log(`🧠 ${this.tplName(q)}の 形を わすれた（${why}）`);
        },
        octOf(x, y) { const c = this.core(); if (!c) return -1; const [w, h] = this.dims(c); return (Math.round(Math.atan2(y - c.y - h / 2, x - c.x - w / 2) / (Math.PI / 4)) + 8) % 8; },
        addDir(q, x, y) { const o = this.octOf(x, y); if (o < 0) return; q.dir = q.dir || [0, 0, 0, 0, 0, 0, 0, 0]; q.dir[o] = Math.min(99, q.dir[o] + 1); },
        favDir(q) { let m = -1, v = 0; (q.dir || []).forEach((n, i) => { if (n > v) { v = n; m = i; } }); return m; },
        // 🕐 時と まわりを 軽く おぼえる（2026-12-06「時と周りのものを軽く覚えておくように」）
        //   q.tod = 昼の どのころ（0〜1）・q.last = 何日目・q.env = { tree, rock, water, dist: コアから, b: { 建物の なかま: 数 } }。
        //   新しいほど 強く（4回目からは 1/4 ずつ 近づく）・数は 小数1けた・建物の なかまは 4つ（CATS）だけ
        around(x, y, w, h, skip) {
            const st = this.st, c = this.core(), R0 = 3, x0 = x - R0, y0 = y - R0, x1 = x + w + R0, y1 = y + h + R0;
            const o = { b: {}, tree: 0, rock: 0, water: 0, dist: c ? Math.round(Math.hypot(x + w / 2 - c.x - 0.5, y + h / 2 - c.y - 0.5) * 10) / 10 : 0 };
            for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) {
                if (!inb(xx, yy)) continue; const i = idx(xx, yy), ob = st.obj[i];
                if (st.ter[i] === T_WATER) o.water++;
                if (ob === O_TREE || ob === O_BUSH) o.tree++; else if (NODE[ob] && NODE[ob].tool === 'pick') o.rock++;
            }
            for (const b of st.blds) {
                if (b.type === 'core' || (skip && skip.has(b.x + ',' + b.y))) continue; const [bw, bh] = this.dims(b);
                if (b.x + bw > x0 && b.x < x1 && b.y + bh > y0 && b.y < y1) { const k = B[b.type].cat; if (k) o.b[k] = (o.b[k] || 0) + 1; }
            }
            return o;
        },
        learnCtx(q, x, y) {
            const st = this.st; if (!st || !this.core()) return;
            const [w, h] = this.tplSize(q), skip = new Set(q.items.map(([, dx, dy]) => (x + dx) + ',' + (y + dy))), a = this.around(x, y, w, h, skip);
            const k = q.cn ? Math.max(0.25, 1 / (q.cn + 1)) : 1; q.cn = Math.min(20, (q.cn || 0) + 1);
            const L = (v0, v) => Math.round((v0 === undefined ? v : v0 + (v - v0) * k) * 10) / 10;
            const E = q.env || (q.env = {}); E.tree = L(E.tree, Math.min(a.tree, 30)); E.rock = L(E.rock, a.rock); E.water = L(E.water, a.water); E.dist = L(E.dist, a.dist);
            const nb = E.b || (E.b = {}); for (const c of new Set(Object.keys(nb).concat(Object.keys(a.b)))) { const v = L(nb[c] || 0, a.b[c] || 0); if (v >= 0.1) nb[c] = v; else delete nb[c]; }
            q.tod = L(q.tod, Math.min(1, st.t / DAY)); q.last = st.day;
        },
        // おぼえた まわりと どれだけ にているか（大きいほど にている）
        ctxScore(q, x, y) {
            const E = q.env; if (!E) return 0;
            const [w, h] = this.tplSize(q), a = this.around(x, y, w, h);
            let v = -Math.abs(a.dist - E.dist) * 0.6 - Math.abs(Math.min(a.tree, 30) - E.tree) * 0.15 - Math.abs(a.rock - E.rock) * 0.2 - Math.abs(a.water - E.water) * 0.3;
            for (const c in E.b || {}) v -= Math.abs((a.b[c] || 0) - E.b[c]) * 0.8;
            for (const c in a.b) if (!(E.b || {})[c]) v -= a.b[c] * 0.3;
            return v;
        },
        // 一覧に 出す ことば
        ctxLabel(q) {
            const out = [], E = q.env;
            if (q.tod !== undefined) out.push('☀ 昼の ' + (q.tod < 0.34 ? 'はじめ' : q.tod < 0.67 ? 'まんなか' : 'おわり'));
            if (E) {
                const c = Object.keys(E.b || {}).sort((a, b) => E.b[b] - E.b[a])[0];
                if (c && E.b[c] >= 1) out.push(((CATS.find(x => x[0] === c) || [])[1] || c) + 'の 近く');
                else if (E.water >= 3) out.push('💧 水の 近く'); else if (E.tree >= 8) out.push('🌲 木の 近く'); else if (E.rock >= 4) out.push('🪨 岩の 近く');
                out.push(E.dist < 7 ? '旗の 近く' : E.dist > 14 ? '旗から 遠く' : '旗から 少し はなれて');
            }
            return out.join('・');
        },
        sit() {
            const T = this.total(), L = this.lacks(), low = Object.keys(L).find(k => RAW[k]) || ['wood', 'stone', 'fiber', 'coal'].find(k => (T[k] || 0) < 15) || 'ok';
            return (this.isNight() ? 'n' : 'd') + '|' + low;
        },
        actOf(c) {
            if (c.k === 'gather') { const D = NODE[this.st.obj[c.i]]; return D ? 'g:' + D.res : null; }
            return { repair: 'r', attack: 'a', haul: 'h', clear: 'c' }[c.k] || null;
        },
        // 指示を見て 学ぶ: 今の ようすで 何を させたか。言われた人は 3・見ている人も 1 かしこく
        learn(p, cmd) {
            const a = this.actOf(cmd); if (!a) return;
            const A = this.brain().acts, k = this.sit(), row = A[k] || (A[k] = {}); row[a] = Math.min(99, (row[a] || 0) + 1);
            const ks = Object.keys(A).filter(t => t !== k); if (ks.length >= 40) { const sm = t => Object.values(A[t]).reduce((x, y) => x + y, 0); delete A[ks.sort((x, y) => sm(x) - sm(y))[0]]; } // おぼえる ようすは 40まで
            this.gainIq(p, 3);
        },
        // 学んだことから 仕事を えらぶ（min 回数 以上 言われたものだけ）
        habitJob(p, min) {
            const row = this.brain().acts[this.sit()]; if (!row) return null;
            const list = Object.keys(row).filter(a => row[a] >= min).sort((a, b) => row[b] - row[a]).slice(0, 3);
            for (const a of list) {
                let j = null;
                if (a.startsWith('g:')) { if (!this.nearStore(p, s => this.free(s) > 0) || !this.wantRes(a.slice(2))) continue; for (const o of RAW[a.slice(2)] || []) { j = this.nearestNode(p, o); if (j) break; } }
                else if (a === 'r') j = this.jobOf('repair', p);
                else if (a === 'h') j = this.jobOf('take', p) || this.jobOf('pickup', p);
                else if (a === 'a') { if (this.isNight() && (p.fight || 'near') !== 'none') { const m = this.nearMon(p, 6 + 2 * this.iqLv(p)); if (m && this.seenMon(m)) j = { k: 'fight', m: m.id }; } }
                if (j) { this.gainIq(p, 0.2); return Object.assign(j, { smart: true }); }
            }
            return null;
        },
        // 建てた形を おぼえる: 8秒いないに 近くへ 2こ以上 建てたら 1つの形
        learnPlace(type, x, y) {
            const now = Date.now(), R0 = this._rec;
            if (R0 && now - R0.t < 8000 && Math.abs(x - R0.x0) <= 8 && Math.abs(y - R0.y0) <= 8 && R0.list.length < 24) { R0.list.push([type, x, y]); R0.t = now; return; }
            this.flushRec(); this._rec = { t: now, x0: x, y0: y, list: [[type, x, y]] };
        },
        //   2026-12-06「塊の建築と個の建築 両方を覚える」: 2こ以上は かたまりの 形。それと べつに、壁など なぞって 置くもの いがいは 1つずつの 形も おぼえる（同じ 種類は 1回に 1つ）
        flushRec() {
            const R0 = this._rec; this._rec = null; if (!R0 || !R0.list.length) return;
            const Bn = this.brain(), T = Bn.tpl;
            const learn = list => {
                const mx = Math.min(...list.map(a => a[1])), my = Math.min(...list.map(a => a[2]));
                const items = list.map(([t, x, y]) => [t, x - mx, y - my]).sort((a, b) => a[2] - b[2] || a[1] - b[1] || (a[0] < b[0] ? -1 : 1)), sig = JSON.stringify(items);
                const f = T.find(q => JSON.stringify(q.items) === sig);
                const cx = (mx + Math.max(...list.map(([t, x]) => x + (B[t].w || 1)))) / 2, cy = (my + Math.max(...list.map(([t, , y]) => y + (B[t].h || 1)))) / 2;
                if (f) { f.n = (f.n || 0) + 1; f.s = Math.min(20, (f.s || 0) + 1); this.addDir(f, cx, cy); this.learnCtx(f, mx, my); }
                else { const q = { id: Bn.nid++, items, n: 1, s: 1 }; this.addDir(q, cx, cy); this.learnCtx(q, mx, my); T.push(q); this.trimTpl(); }
            };
            if (R0.list.length >= 2) learn(R0.list);
            const one = new Set(); for (const a of R0.list) { if (B[a[0]].paint || one.has(a[0])) continue; one.add(a[0]); learn([a]); }
            if (R0.list.length >= 2 || one.size) this.gainIq(null, 2);
        },
        // 🔺 建てる じゅんばん（2026-12-06「建築も 必要なものを 優先的に」）: 大きいほど 先（近さより 先に 見る）
        //   寝床が たりない 5・しまう場所が いっぱいに 近い 4・たりないものを 作る 場所が まだ ない 4・研究所が まだ ない 3・夕方〜夜・敵が いる ときの 守り 3・そのときの 明かり 2・ほか 1・グレードアップ 0.5・苗 0
        bNeed() {
            const st = this.st; if (this._bn && this._bn.t === st.t && this._bn.st === st) return this._bn;
            const [u, a] = this.totalCap(), L = this.lacks(), mk = new Set();
            for (const k in L) if (!RAW[k]) for (const r of RC) if (r.out[k] && (!r.need || this.done(r.need)) && !st.blds.some(b => b.done && b.type === r.at)) mk.add(r.at);
            return (this._bn = { t: st.t, st, bed: this.bedSlots().length < st.ppl.length, store: a <= 0 || u / a > 0.8, mk, lab: !this.lab(), late: st.t > DAY * 0.6 || st.mons.some(m => m.hp > 0) });
        },
        bPri(b) {
            if (b.done) return b.up ? 0.5 : 0;
            const D = B[b.type], n = this.bNeed();
            if (D.plant) return 0;
            if (D.beds && n.bed) return 5;
            if (D.cap && n.store) return 4;
            if (n.mk.has(b.type)) return 4;
            if (b.type === 'lab' && n.lab) return 3;
            if (D.cat === 'def' && n.late) return 3;
            if (D.light && !D.prod && n.late) return 2;
            return 1;
        },
        // 1つずつの 形は、いるときだけ 建てる: 寝床が たりない・しまう場所が いっぱいに 近い・作る場所が ない（たりないものを 作るのに いる）・ほかは 前より 少ないとき（こわれた など）
        wantOne(t) {
            const st = this.st, D = B[t], have = st.blds.filter(b => b.type === t || (b.up && b.up.to === t)).length;
            if (D.beds && this.bedSlots().length + st.blds.filter(b => !b.done && B[b.type].beds).reduce((n, b) => n + B[b.type].beds, 0) < st.ppl.length) return 'need';
            if (D.cap) { const [u, a] = this.totalCap(); if (a <= 0 || u / a > 0.8) return st.blds.some(b => !b.done && B[b.type].cap) ? false : 'need'; }
            if (D.prod && !have) { const L = this.lacks(); if (Object.keys(L).some(k => !RAW[k] && RC.some(r => r.at === t && r.out[k] && (!r.need || this.done(r.need))))) return 'need'; }
            const q = this.brain().tpl.find(x => x.items.length === 1 && x.items[0][0] === t);
            return !!q && have < (q.n || 0) + (q.yes || 0) + (q.bp ? 1 : 0);
        },
        // 🧠 Lv3〜 の人が いれば、おぼえた形を 自分で 建てる（材料が 少し あまるときだけ・1つずつ）
        autoBuild() {
            const st = this.st; if (!st || st.over) return false;
            if (this._rec && Date.now() - this._rec.t > 8000) this.flushRec();
            if (st.prop || st.blds.some(b => b.ai && !b.done)) return false; // 🌙 夜でも 聞く（建てるのは 朝から）
            const smart = st.ppl.filter(p => !p.down && this.iqLv(p) >= 3).sort((a, b) => this.iqLv(b) - this.iqLv(a))[0]; if (!smart) return false;
            const lv = this.iqLv(smart), T0 = this.total(), Bn = this.brain();
            const tod = Math.min(1, st.t / DAY), rec = q => (q.s || 0) + (q.last ? Math.max(0, 3 - (st.day - q.last)) * 0.5 : 0); // 🕐 さいきん 建てた 形を 少し 先に
            for (const q of Bn.tpl.filter(q => q.ok !== false && (q.bp || q.s >= (lv >= 6 ? 1 : 2))).sort((a, b) => !!b.bp - !!a.bp || rec(b) - rec(a))) {
                if (q.items.some(([t]) => !B[t] || (B[t].need && !this.done(B[t].need)))) continue;
                const want = q.items.length === 1 ? this.wantOne(q.items[0][0]) : true; if (!want) continue; // 1つずつの 形は いるときだけ
                if (want !== 'need' && q.tod !== undefined && (q.cn || 0) >= 2 && Math.abs(tod - q.tod) > 0.35) continue; // 🕐 いつも 建てる ころ だけ（どうしても いる ときは いつでも）
                const cost = {}; q.items.forEach(([t]) => { for (const k in B[t].cost) addTo(cost, k, B[t].cost[k]); });
                if (Object.keys(cost).some(k => (T0[k] || 0) < cost[k] * 1.2)) continue;
                const at = this.fitSpot(q.items, q); if (!at) continue;
                if (Bn.ask !== false && !q.trust) { // ✋ 建てる前に 聞く（うすい 形を 出す）・♾ の 形は 聞かない
                    st.prop = { q: q.id, x: at[0], y: at[1], by: smart.id, age: 0 }; this._hk = null; this.renderHint(); this._pk = '';
                    this.log(`🧠 ${smart.name}「${this.tplName(q)}を ここに 建てて いい？」`); snd('click', { gap: 0 }); return true;
                }
                this.buildTpl(q, at); this.gainIq(smart, 2); this.log(`🧠 ${smart.name}が 考えて ${q.items.length}こ 建てる`); return true;
            }
            return false;
        },
        // 形が 入る 場所を コアの まわりから さがす（さがす数に 上限）
        //   q が あれば: よく 建てる 向き（q.dir）を 先に さがす・❌された 場所の 近くは さける
        fitSpot(items, q) {
            const c = this.core(); if (!c) return null;
            const fav = q ? this.favDir(q) : -1, bad = (q && q.bad) || [], [w, h] = q ? this.tplSize(q) : [1, 1];
            const ok = (x, y) => !bad.some(([bx, by]) => Math.abs(bx - x) <= 2 && Math.abs(by - y) <= 2) && items.every(([t, dx, dy]) => !this.canPlace(t, x + dx, y + dy));
            //   まわりを おぼえていれば（q.env）入る 場所を いくつも 見つけて、いちばん にている 所（160こまで くらべる）
            const ctx = !!(q && q.env), MAXK = ctx ? 1500 : 600;
            const look = strict => { let k = 0; const fits = [];
                const pick = () => { if (!fits.length) return null; if (!ctx) return fits[0]; const step = Math.max(1, Math.ceil(fits.length / 160)); let best = null; for (let i = 0; i < fits.length; i += step) { const v = this.ctxScore(q, fits[i][0], fits[i][1]); if (!best || v > best.v) best = { v, at: fits[i] }; } return best.at; };
                for (let r = 3; r <= 22; r++) for (let i = -r; i <= r; i++) for (const [x, y] of [[c.x + i, c.y - r], [c.x + i, c.y + r], [c.x - r, c.y + i], [c.x + r, c.y + i]]) {
                    if (strict) { const d = Math.abs(this.octOf(x + w / 2, y + h / 2) - fav); if (Math.min(d, 8 - d) > 1) continue; }
                    if (++k > MAXK) return pick(); if (ok(x, y)) { fits.push([x, y]); if (!ctx || fits.length >= 160) return pick(); }
                }
                return pick(); };
            return (fav >= 0 && look(true)) || look(false);
        },
        buildTpl(q, at) {
            const st = this.st, grp = st.nextId++; let n = 0;
            for (const [t, dx, dy] of q.items) if (this.place(t, at[0] + dx, at[1] + dy) === '') { Object.assign(st.blds[st.blds.length - 1], { ai: true, tq: q.id, grp }); n++; }
            return n;
        },
        // ✅ / ❌ の 返事
        propAns(yes) { // true / false / 'always'（♾ これからは 聞かずに いい）/ 'never'（🚫 もう しない）
            const st = this.st, P = st && st.prop; if (!P) return false;
            const q0 = this.tplOf(P.q);
            if (yes === 'always') { if (q0) q0.trust = true; yes = true; }
            if (yes === 'never') { st.prop = null; this._hk = null; this._pk = ''; if (q0) q0.ok = false; this.flash('🚫 この形は もう 建てない'); this.renderAll(); this.renderHint(); return true; }
            st.prop = null; this._hk = null; this._pk = '';
            const q = q0, who = st.ppl.find(p => p.id === P.by);
            if (q && yes) {
                if (q.items.some(([t, dx, dy]) => this.canPlace(t, P.x + dx, P.y + dy))) this.flash('もう ここには 建てられない');
                else { const [w, h] = this.tplSize(q); this.buildTpl(q, [P.x, P.y]); q.yes = (q.yes || 0) + 1; this.learnCtx(q, P.x, P.y); this.tplScore(q.id, 1); this.addDir(q, P.x + w / 2, P.y + h / 2); if (who) this.gainIq(who, 2); this.flash(`✅ ${who ? who.name + 'が ' : ''}建てる`); }
            } else if (q) {
                q.bad = (q.bad || []).concat([[P.x, P.y]]).slice(-6); this.tplScore(q.id, -2, '❌ だめ'); this.flash('❌ やめる。おぼえておく');
                this._abT = Math.max(this._abT || 0, 30); // すぐ また 聞かない
            }
            this.renderAll(); this.renderHint(); return true;
        },
        // 📐 えらんだ 建物の 形を 設計図に
        makeBp(list) {
            const L = list.filter(b => b.type !== 'core').slice(0, 24); if (!L.length) return null;
            const mx = Math.min(...L.map(b => b.x)), my = Math.min(...L.map(b => b.y));
            const items = L.map(b => [b.type, b.x - mx, b.y - my]).sort((a, b) => a[2] - b[2] || a[1] - b[1] || (a[0] < b[0] ? -1 : 1)), sig = JSON.stringify(items);
            const Bn = this.brain(); let q = Bn.tpl.find(t => JSON.stringify(t.items) === sig);
            if (q) { q.bp = true; q.ok = true; q.s = Math.max(q.s || 0, 3); }
            else { q = { id: Bn.nid++, items, n: 0, s: 3, bp: true }; Bn.tpl.unshift(q); this.trimTpl(); }
            const [w, h] = this.tplSize(q); this.addDir(q, mx + w / 2, my + h / 2); this.learnCtx(q, mx, my);
            this.setTool(null); this.tab = 'brain'; this._pk = ''; this.flash(`📐 ${L.length}この 形を 設計図に した`); this.renderAll();
            return q;
        },
        trimTpl() { const T = this.brain().tpl; if (T.length <= 16) return; const out = T.filter(q => !q.bp).sort((a, b) => a.s - b.s).slice(0, T.length - 16); this.brain().tpl = T.filter(q => !out.includes(q)); },
        // 🧠 地図の うすい 形（建てて いい？）
        drawProp(x, S, now) {
            const P = this.st.prop, q = P && this.tplOf(P.q); if (!q) return;
            const a = 0.45 + 0.15 * Math.sin(now * 4);
            for (const [t, dx, dy] of q.items) {
                const D = B[t], [sx, sy] = this.toScreen(P.x + dx, P.y + dy), w = (D.w || 1) * S, h = (D.h || 1) * S;
                x.globalAlpha = a; if (ART.has(t)) x.drawImage(this.bSpr(t), sx, sy, w, h); else { x.fillStyle = '#7fdcff'; x.fillRect(sx, sy, w, h); } x.globalAlpha = 1;
                x.strokeStyle = '#7fdcff'; x.lineWidth = 2; x.setLineDash([4, 3]); x.strokeRect(sx + 1, sy + 1, w - 2, h - 2); x.setLineDash([]);
            }
            const [w] = this.tplSize(q), [sx, sy] = this.toScreen(P.x, P.y);
            x.font = `bold ${Math.max(12, S * 0.7)}px "DotGothic16", sans-serif`; x.textAlign = 'center'; x.fillStyle = 'rgba(0,0,0,0.55)'; x.fillText('?', sx + w * S / 2 + 1, sy - S * 0.15 + 1); x.fillStyle = '#7fdcff'; x.fillText('?', sx + w * S / 2, sy - S * 0.15);
        },
        // 🧠 小さな 形の 絵（設計図の 一覧）
        tplPic(q) {
            const [W, H] = this.tplSize(q), c = Math.max(4, Math.min(12, Math.floor(60 / Math.max(W, H)))), cv = document.createElement('canvas');
            cv.className = 'cl-tplpic'; cv.width = W * c; cv.height = H * c; const x = cv.getContext('2d');
            for (const [t, dx, dy] of q.items) { const w = (B[t].w || 1) * c, h = (B[t].h || 1) * c; if (ART.has(t)) x.drawImage(this.bSpr(t), dx * c, dy * c, w, h); else { x.fillStyle = '#8a9cc8'; x.fillRect(dx * c, dy * c, w - 1, h - 1); } }
            return cv;
        },
        tplRow(q) {
            const st = this.st, r = mk('div', 'cl-tpl' + (q.ok === false ? ' off' : '')), fav = this.favDir(q); r.dataset.tq = q.id;
            const info = mk('div', 'cl-tpli'); info.append(mk('b', '', (q.bp ? '📐 ' : '') + this.tplName(q)), mk('small', '', `${q.items.length === 1 ? 'ひとつ' : 'かたまり'}・👍 ${Math.round(q.s * 10) / 10}${fav >= 0 ? '・旗の ' + DIRJ[fav] : ''}${q.n ? `・${q.n}回 建てた` : ''}`)); { const cl = this.ctxLabel(q); if (cl) info.appendChild(mk('small', 'cl-ctx', '🕐 ' + cl)); }
            const bt = mk('div', 'cl-tplb');
            [[true, '建ててよい'], [false, 'だめ']].forEach(([v, n]) => { const b = mk('button', (q.ok !== false) === v ? 'on' : '', n); b.dataset.ok = v ? '1' : '0'; b.onclick = () => { q.ok = v; if (!v && st.prop && st.prop.q === q.id) { st.prop = null; this._hk = null; this.renderHint(); } this._pk = ''; this.renderPanel(); }; bt.appendChild(b); });
            const del = mk('button', 'cl-forget', '🗑'); del.title = 'わすれる'; del.onclick = () => { this.brain().tpl = this.brain().tpl.filter(t => t !== q); if (st.prop && st.prop.q === q.id) { st.prop = null; this._hk = null; this.renderHint(); } this._pk = ''; this.renderPanel(); }; bt.appendChild(del);
            r.append(this.tplPic(q), info, bt); return r;
        },
        // ⚔ 押したところの 見えている敵（2026-12-05）
        monAt(wx, wy) { const hitR = Math.max(0.6, 22 / (this.cam.z * TS)); let best = null; for (const m of this.st.mons) { if (m.hp <= 0 || !this.seenMon(m)) continue; const d = Math.hypot(m.x - wx, m.y - wy); if (d < Math.max(hitR, (MON[m.k].r || 0.3) + 0.35) && (!best || d < best.d)) best = { m, d }; } return best; },
        // ⚔ 敵へ 人を向かわせる。1回 押すごとに 1人（えらんでいる人 → 武器のある人 → 近い人）・all で 全員
        sendTo(m, all) {
            const st = this.st, sel = new Set(this.selList().map(q => q.id)), on = q => q.cmd && q.cmd.k === 'attack' && q.cmd.m === m.id;
            const free = st.ppl.filter(q => !q.down && !on(q)).sort((a, b) => (sel.has(b.id) - sel.has(a.id)) || (!!b.eq.weapon - !!a.eq.weapon) || Math.hypot(a.x - m.x, a.y - m.y) - Math.hypot(b.x - m.x, b.y - m.y));
            const go = all ? free : free.slice(0, 1);
            for (const q of go) this.order(q, { k: 'attack', m: m.id });
            const n = st.ppl.filter(on).length;
            if (!go.length) this.flash('⚔ もう みんな 向かっている'); else this.flash(`⚔ ${MON[m.k].name}へ ${n}人`);
            st.fx.push({ k: 'txt', x: m.x, y: m.y - 0.8, text: '⚔' + n, t: 0, dur: 0.9 });
            this._pk = ''; this.renderPanel(); return go.length;
        },
        // 指示を出す（null で役わりの仕事にもどる）
        order(p, cmd) { if (cmd && LEARN_K.has(cmd.k)) this.learn(p, cmd); p.cmd = cmd; p.job = null; p.path = null; p.sleeping = false; p.restBed = 0; p.working = false; p.think = 0; if (!cmd || cmd.k !== 'sleep') p.restCD = 6; },

        // ---------------- 👾 モンスター ----------------
        monster(m, dt) {
            const st = this.st, D = MON[m.k];
            m.cd = Math.max(0, m.cd - dt); m.anim += dt * 4; m.hitT = Math.max(0, (m.hitT || 0) - dt);
            if (D.dig) { if ((m.upT -= dt) <= 0) { m.gone = true; m.under = true; (st.under = st.under || []).push(m); } return; } // 🕳 地上に出ている間は 動けない（目を回している・盗んでいる）
            if (D.crop && this.crowAct(m, dt)) return; // 🐦
            // 🎯 いちばん 近い ねらい（外の 人・人が 寝ている 家）。0.5秒ごとに 見なおす（2026-12-07）
            if ((m.tgT = (m.tgT || 0) - dt) <= 0 || !m.tg) { m.tgT = 0.5; let best = null; for (const i of (this._mtg && this._mtg.t === st.t ? this._mtg.v : (this._mtg = { t: st.t, v: this.monTargets() }).v)) { const x = i % N + 0.5, y = (i - i % N) / N + 0.5, d = Math.hypot(x - m.x, y - m.y); if (!best || d < best.d) best = { x, y, d, i }; } if (!best) { const c = this.core(); best = c ? { x: c.x + 0.5, y: c.y + 0.5, i: -1 } : { x: m.x, y: m.y, i: -1 }; } m.tg = best; }
            const cx = m.tg.x, cy = m.tg.y;
            // 近くの人をなぐる（家の中で寝ている人は安全・外で寝ている人は無防備で 1.5倍）
            const near = st.ppl.find(p => !p.down && !this.safe(p) && Math.hypot(p.x - m.x, p.y - m.y) < 0.75);
            if (near && m.cd <= 0) {
                near.hp -= D.dmg * (near.sleeping ? 1.5 : 1); m.cd = 1; near.hurt = 0.2; this.sfxAt('hurt', near.x, near.y, { gap: 90 });
                if (near.hp <= 0) { near.down = true; near.sleeping = false; near.job = null; near.path = null; this.repSq(near.sq || 0).down++; this.ev(`💫 ${near.name}が たおれた`); if (sum(near.inv)) { this.pile(near.x, near.y, near.inv); near.inv = {}; } this.log(`💫 ${near.name} がたおれた（朝になると起きる）`); }
                return;
            }
            if (D.fly && Math.hypot(m.x - cx, m.y - cy) < 1.2) { const b = m.tg.i >= 0 && this.bAt(m.tg.i % N, (m.tg.i - m.tg.i % N) / N); if (b && b.type !== 'core' && this.blockM(b)) { if (m.cd <= 0) { b.hp -= D.dmg * (D.breaker || 1) * this.city('wall'); m.cd = 1; b.hitT = 0.2; if (b.hp <= 0) this.destroy(b); } return; } } // 🦇 とぶものも 家を こわす
            let tx, ty;
            if (D.fly || !this.fdist) { tx = cx; ty = cy; }
            else {
                const x = Math.floor(m.x), y = Math.floor(m.y), here = inb(x, y) ? this.fdist[idx(x, y)] : 1e9;
                let bi = -1, bd = here;
                for (const [dx, dy] of DIRS) { const nx = x + dx, ny = y + dy; if (!inb(nx, ny)) continue; const v = this.fdist[idx(nx, ny)]; if (v < bd) { bd = v; bi = idx(nx, ny); } }
                if (bi < 0) { tx = cx; ty = cy; }
                else {
                    const bx = bi % N, by = (bi - bx) / N, b = this.bAt(bx, by);
                    if (b && b.type !== 'core' && this.blockM(b)) { if (m.cd <= 0) { b.hp -= D.dmg * (D.breaker || 1) * this.city('wall'); m.cd = 1; b.hitT = 0.2; if (b.hp <= 0) this.destroy(b); } return; }
                    tx = bx + 0.5; ty = by + 0.5;
                }
            }
            const dx = tx - m.x, dy = ty - m.y, d = Math.hypot(dx, dy) || 1, sw = !D.fly && inb(Math.floor(m.x), Math.floor(m.y)) && st.ter[idx(Math.floor(m.x), Math.floor(m.y))] === T_WATER, sp = D.spd * dt * (sw ? 0.5 : 1);
            const nx = m.x + dx / d * Math.min(sp, d), ny = m.y + dy / d * Math.min(sp, d);
            if (D.fly || this.wet(m.x, m.y) || !this.wet(nx, ny)) { m.x = nx; m.y = ny; } // 🌊 とばないものは 陸から 水へ 入らない（水ぎわを すべる）
            else if (!this.wet(nx, m.y)) m.x = nx; else if (!this.wet(m.x, ny)) m.y = ny;
            m.face = dx < 0 ? -1 : 1;
            const b = this.bAt(Math.floor(m.x), Math.floor(m.y));
            if (b && B[b.type].trap && b.done && !D.fly && (b.cd || 0) <= 0) { m.hp -= B[b.type].trap; m.hitT = 0.2; b.cd = 0.8; b.hp -= 5; this.sfxAt('trap', m.x, m.y, { gap: 80 }); st.fx.push({ k: 'spark', x: m.x, y: m.y, t: 0, dur: 0.3 }); if (b.hp <= 0) this.destroy(b); }
        },
        // 🕳 あなほり（2026-12-11）: 地中を まっすぐ 箱へ。罠の上を通ると 地上に出て 目を回す（5秒・罠の2倍）。箱に着くと 盗んで 地上に出て（2.5秒）、また もぐって 帰る
        updUnder(dt) {
            const st = this.st, L = st.under; st.under = [];
            for (const m of L) {
                if (m.hp <= 0) continue; m.anim += dt * 4; const D = MON[m.k];
                let tx = m.ox, ty = m.oy, tb = null;
                if (!m.loot) { let best = null; for (const b of this.stores()) { if (!this.used(b)) continue; const [w, h] = this.dims(b), d = Math.hypot(b.x + w / 2 - m.x, b.y + h / 2 - m.y); if (!best || d < best.d) best = { b, d, x: b.x + w / 2, y: b.y + h / 2 }; } if (best) { tx = best.x; ty = best.y; tb = best.b; } else m.loot = {}; }
                const dx = tx - m.x, dy = ty - m.y, d = Math.hypot(dx, dy) || 1, sp = D.spd * dt;
                if (d < (tb ? 1.1 : 0.6)) {
                    if (tb) { m.loot = {}; let n = 8; for (const k of Object.keys(tb.inv)) { const t = Math.min(n, tb.inv[k]); if (t <= 0) continue; addTo(tb.inv, k, -t); addTo(m.loot, k, t); n -= t; if (n <= 0) break; } this.surface(m, 2.5); this.ev(`🕳 あなほりが ${B[tb.type].name}から盗んだ`); this.log(`🕳 あなほりが ${B[tb.type].name}から ${Object.keys(m.loot).map(k => I[k].ic + m.loot[k]).join(' ')} を盗んだ`); continue; }
                    if (m.loot && sum(m.loot)) this.log(`🕳 あなほりが 盗んだ物を 持っていった`); continue; // 帰った
                }
                m.x += dx / d * Math.min(sp, d); m.y += dy / d * Math.min(sp, d); m.face = dx < 0 ? -1 : 1;
                const b = this.bAt(Math.floor(m.x), Math.floor(m.y));
                if (b && B[b.type].trap && b.done && (b.cd || 0) <= 0) { m.hp -= B[b.type].trap * 2; b.cd = 0.8; b.hp -= 5; m.hitT = 0.2; this.sfxAt('trap', m.x, m.y, { gap: 80 }); st.fx.push({ k: 'spark', x: m.x, y: m.y, t: 0, dur: 0.3 }); if (b.hp <= 0) this.destroy(b); if (m.hp > 0) { this.surface(m, 5); st.fx.push({ k: 'txt', x: m.x, y: m.y - 0.5, text: '💫', t: 0, dur: 1 }); } continue; }
                st.under.push(m);
            }
        },
        surface(m, t) { const st = this.st; m.under = false; m.gone = false; m.upT = t; st.mons.push(m); st.fx.push({ k: 'puff', x: m.x, y: m.y, t: 0, dur: 0.5 }); },
        // 🐦 カラス（2026-12-11）: 育った畑へ とんで 食べる。光る建物の光に入ると にげる（4回で 帰る）。畑がなければ ふつうの とぶ敵
        litBy(x, y) { for (const b of this.st.blds) { const D = B[b.type]; if (!D.light || !b.done || b.type === 'core') continue; const [w, h] = this.dims(b); if (Math.hypot(x - b.x - w / 2, y - b.y - h / 2) <= D.light * LIGHT_K * 0.8) return b; } return null; },
        crowAct(m, dt) {
            const st = this.st, D = MON[m.k];
            if (m.scare > 0) { m.scare -= dt; const dx = m.x - m.sx, dy = m.y - m.sy, d = Math.hypot(dx, dy) || 1; m.x = Math.max(0, Math.min(N - 1, m.x + dx / d * D.spd * 1.3 * dt)); m.y = Math.max(0, Math.min(N - 1, m.y + dy / d * D.spd * 1.3 * dt)); m.face = dx < 0 ? -1 : 1; return true; }
            const lb = this.litBy(m.x, m.y);
            if (lb) { const [w, h] = this.dims(lb); m.sx = lb.x + w / 2; m.sy = lb.y + h / 2; m.scare = 1.4; m.fear = (m.fear || 0) + 1; st.fx.push({ k: 'txt', x: m.x, y: m.y - 0.6, text: '💦', t: 0, dur: 0.8 }); if (m.fear >= 4) { m.gone = true; st.fx.push({ k: 'puff', x: m.x, y: m.y, t: 0, dur: 0.5 }); } return true; }
            let f = m.fd && this.bmap.get(m.fd); if (!f || !f.done || !(f.grow > 0.05)) { f = null; let best = null; for (const b of st.blds) { if (!B[b.type].crop || !b.done || !(b.grow > 0.15)) continue; const d = Math.hypot(b.x + 0.5 - m.x, b.y + 0.5 - m.y); if (!best || d < best.d) best = { b, d }; } f = best && best.b; m.fd = f ? f.id : 0; }
            if (!f) return false;
            const dx = f.x + 0.5 - m.x, dy = f.y + 0.5 - m.y, d = Math.hypot(dx, dy);
            if (d > 0.3) { const sp = D.spd * dt; m.x += dx / d * Math.min(sp, d); m.y += dy / d * Math.min(sp, d); m.face = dx < 0 ? -1 : 1; return true; }
            const was = f.grow; f.grow = Math.max(0, f.grow - dt * 0.35); if (was >= 0.15 && f.grow < 0.15 && !m.ate) { m.ate = 1; this.ev('🐦 カラスが 畑を あらした'); } if (f.grow <= 0) { m.ate = 0; m.fd = 0; }
            return true;
        },
        wet(x, y) { x = Math.floor(x); y = Math.floor(y); return inb(x, y) && this.st.ter[idx(x, y)] === T_WATER; },
        safe(p) { if (!p.sleeping || !p.restBed) return false; const b = this.bmap.get(p.restBed); return !!(b && B[b.type].door && b.done); },
        destroy(b) {
            const st = this.st, D = B[b.type]; this.sfxAt('breakB', b.x + 0.5, b.y + 0.5, { gap: 100 });
            if (D.coin) { b.done = false; b.prog = 0; b.hp = Math.round(D.hp * 0.3); b.paid = 1; st.fx.push({ k: 'puff', x: b.x + 0.5, y: b.y + 0.5, t: 0, dur: 0.6 }); st.ppl.forEach(p => { if (p.job && p.job.b === b.id) { p.job = null; p.path = null; } }); this.rebuildOcc(); this.log(`💥 ${D.name}がこわされた。また建て直す`); return; } // 👑 払ったお金はむだにならない
            const drop = {}; for (const k in b.inv || {}) addTo(drop, k, b.inv[k]); for (const k in b.out || {}) addTo(drop, k, b.out[k]);
            st.blds = st.blds.filter(x => x !== b);
            if (sum(drop)) this.pile(b.x + 0.5, b.y + 0.5, drop);
            st.fx.push({ k: 'puff', x: b.x + 0.5, y: b.y + 0.5, t: 0, dur: 0.6 });
            st.ppl.forEach(p => { if (p.bed === b.id) { p.bed = 0; p.sleeping = false; } if (p.job && (p.job.to === b.id || p.job.from === b.id || p.job.b === b.id)) { p.job = null; p.path = null; } });
            this.rebuildOcc(); this.assignBeds();
            this.log(`💥 ${D.name}がこわされた！`);
        },
        defense(dt) {
            const st = this.st;
            for (const b of st.blds) {
                if (b.cd > 0) b.cd -= dt;
                b.hitT = Math.max(0, (b.hitT || 0) - dt);
                const D = B[b.type]; if (!D.range || !b.done || b.cd > 0) continue;
                const [w, h] = this.dims(b), cx = b.x + w / 2, cy = b.y + h / 2; let best = null;
                for (const m of st.mons) { const d = Math.hypot(m.x - cx, m.y - cy); if (d <= D.range && (!best || d < best.d)) best = { m, d }; }
                if (!best) continue;
                b.cd = D.cd; const m = best.m; this.sfxAt('shoot', cx, cy, { gap: 80, pitch: D.splash ? 0.7 : 1.1 });
                if (D.splash) { for (const q of st.mons) if (Math.hypot(q.x - m.x, q.y - m.y) <= D.splash) { q.hp -= D.dmg * this.city('atk'); q.hitT = 0.2; } st.fx.push({ k: 'boom', x: m.x, y: m.y, t: 0, dur: 0.4 }); }
                else { m.hp -= D.dmg * this.city('atk') * (MON[m.k].armor || 1); m.hitT = 0.2; } // 🐢 矢は よろいに 効きにくい
                st.shots.push({ x0: cx, y0: cy - 0.3, x1: m.x, y1: m.y, t: 0, dur: D.splash ? 0.3 : 0.15, col: D.splash ? '#ffb347' : b.type === 'ctower' ? '#c49bff' : '#fff3c4' });
            }
            // 🚩 旗は 研究「旗の守り」で 近くの 敵を うつ（2026-12-07 コアの かわり）
            const c = this.core(); if (!c || !this.done('core')) return;
            c.cd = Math.max(0, (c.cd || 0) - dt);
            if (c.cd <= 0) { let best = null; for (const m of st.mons) { const d = Math.hypot(m.x - c.x - 0.5, m.y - c.y - 0.5); if (d <= 5 && (!best || d < best.d)) best = { m, d }; } if (best) { best.m.hp -= 12 * this.city('atk') * (MON[best.m.k].armor || 1); best.m.hitT = 0.2; c.cd = 0.7; st.shots.push({ x0: c.x + 0.5, y0: c.y + 0.5, x1: best.m.x, y1: best.m.y, t: 0, dur: 0.15, col: '#ffe08a' }); } }
        },

        // ---------------- 🎨 描く ----------------
        tileDirty(i) { const D = this.dirtyTiles = this.dirtyTiles || [], x = i % N, y = (i - x) / N; D.push(i); for (const [dx, dy] of DIRS.slice(0, 4)) if (inb(x + dx, y + dy)) D.push(idx(x + dx, y + dy)); }, // となりも（鉱脈のつながり）
        // 🎨 マス（2026-12-03 作り直し: 1.5倍のこまかさ・草の葉・水ぎわの波・木と岩に光と影・鉱脈）
        drawTile(x0, i) {
            const st = this.st, x = i % N, y = (i - x) / N, Z = TS * RS, px = x * Z, py = y * Z, t = st.ter[i], h = ((x * 73856093) ^ (y * 19349663)) >>> 0, k = Z / 24;
            const v = (h % 13) / 13, rnd = n => ((h >>> (n * 3)) % 97) / 97;
            const ter = (X, Y) => inb(X, Y) ? st.ter[idx(X, Y)] : t;
            // 地面
            if (t === T_WATER) {
                const g = x0.createLinearGradient(px, py, px, py + Z); g.addColorStop(0, '#2a78c8'); g.addColorStop(1, '#2468b4'); x0.fillStyle = g; x0.fillRect(px, py, Z, Z);
                if (h % 3 === 0) { x0.strokeStyle = 'rgba(255,255,255,0.28)'; x0.lineWidth = 1.2 * k; x0.beginPath(); x0.moveTo(px + 4 * k, py + (9 + v * 6) * k); x0.quadraticCurveTo(px + 10 * k, py + (5 + v * 6) * k, px + 17 * k, py + (9 + v * 6) * k); x0.stroke(); }
                // 水ぎわの白い波
                x0.fillStyle = 'rgba(190,235,255,0.55)';
                if (ter(x, y - 1) !== T_WATER) x0.fillRect(px, py, Z, 2.5 * k); if (ter(x, y + 1) !== T_WATER) x0.fillRect(px, py + Z - 2.5 * k, Z, 2.5 * k);
                if (ter(x - 1, y) !== T_WATER) x0.fillRect(px, py, 2.5 * k, Z); if (ter(x + 1, y) !== T_WATER) x0.fillRect(px + Z - 2.5 * k, py, 2.5 * k, Z);
            } else {
                // 🎨 2026-12-05 描きこみ: 色のむら・3色の草のふさ・小石とひび・砂つぶ・となりが草ならふちに草がはみ出す（四角いさかい目にしない）
                // 色は となりのマスとなめらかにつながるように（マスごとにばらばらだと、ます目が見えてしまう）
                const sm = (X, Y) => (Math.sin(X * 0.31 + Y * 0.17) + Math.sin(X * 0.11 - Y * 0.29 + 1.7) + 2) / 4, w0 = sm(x, y) * 0.85 + v * 0.15;
                const gcol = w => `hsl(${98 + w * 14}, 44%, ${39 + w * 5}%)`;
                x0.fillStyle = t === T_SAND ? `hsl(45, 52%, ${70 + w0 * 4}%)` : t === T_DIRT ? `hsl(30, 33%, ${41 + w0 * 5}%)` : t === T_ROAD ? `hsl(36, 30%, ${53 + w0 * 4}%)` : gcol(w0);
                x0.fillRect(px, py, Z, Z);
                for (let m2 = 0; m2 < 2; m2++) { x0.fillStyle = m2 ? `rgba(255,255,225,${t === T_GRASS ? 0.07 : 0.1})` : `rgba(0,0,0,${t === T_GRASS ? 0.08 : 0.1})`; x0.beginPath(); for (let n = m2; n < 12; n += 2) { const s2 = (1.5 + (n % 3) * 0.5) * k; x0.rect(px + rnd(n + 11) * 22 * k, py + rnd(n + 3) * 22 * k, s2, s2); } x0.fill(); }
                if (t === T_GRASS) {
                    x0.lineWidth = 1.05 * k; // 3つの色ごとにまとめて描く（速くするため）
                    for (let c2 = 0; c2 < 3; c2++) {
                        x0.strokeStyle = c2 === 0 ? 'rgba(18,64,18,0.42)' : c2 === 1 ? 'rgba(196,242,150,0.3)' : 'rgba(52,112,36,0.5)'; x0.beginPath();
                        for (let n = c2; n < 7; n += 3) { const gx = px + (2.5 + rnd(n) * 19) * k, gy = py + (5 + rnd(n + 5) * 16) * k; x0.moveTo(gx - 1.1 * k, gy + 3 * k); x0.lineTo(gx - 1.7 * k, gy + 0.4 * k); x0.moveTo(gx, gy + 3 * k); x0.lineTo(gx + (rnd(n + 2) - 0.5) * 2 * k, gy - 0.8 * k); x0.moveTo(gx + 1.1 * k, gy + 3 * k); x0.lineTo(gx + 1.8 * k, gy + 0.6 * k); }
                        x0.stroke();
                    }
                    if (h % 23 === 0) { // 小さい花（くき・まん中）
                        const fc = ['#fff6a8', '#ffc4e1', '#ffffff', '#b9d8ff'][h % 4];
                        for (let n = 0; n < 3; n++) { const fx = px + (5 + n * 6 + rnd(n) * 2) * k, fy = py + (8 + rnd(n + 1) * 9) * k; x0.strokeStyle = '#2d6a2a'; x0.lineWidth = 0.8 * k; x0.beginPath(); x0.moveTo(fx, fy); x0.lineTo(fx, fy + 3 * k); x0.stroke(); x0.fillStyle = fc; for (let m = 0; m < 4; m++) { x0.beginPath(); x0.arc(fx + Math.cos(m * 1.57) * 1.1 * k, fy + Math.sin(m * 1.57) * 1.1 * k, 0.95 * k, 0, Math.PI * 2); x0.fill(); } x0.fillStyle = '#f2b233'; x0.beginPath(); x0.arc(fx, fy, 0.65 * k, 0, Math.PI * 2); x0.fill(); }
                    } else if (h % 29 === 7) { // クローバー
                        const cx2 = px + (8 + v * 8) * k, cy2 = py + (9 + rnd(4) * 8) * k; x0.fillStyle = '#4f9c3c'; for (let m = 0; m < 3; m++) { x0.beginPath(); x0.arc(cx2 + Math.cos(m * 2.09 - 1.57) * 1.3 * k, cy2 + Math.sin(m * 2.09 - 1.57) * 1.3 * k, 1.3 * k, 0, Math.PI * 2); x0.fill(); } x0.fillStyle = 'rgba(220,255,200,0.35)'; x0.beginPath(); x0.arc(cx2 - 0.4 * k, cy2 - 1.6 * k, 0.6 * k, 0, Math.PI * 2); x0.fill();
                    }
                } else if (t === T_ROAD) { // 🛤 ふみかためた 道（小石・ふみあと）
                    for (let n = 0; n < 6; n++) { x0.fillStyle = n % 2 ? 'rgba(120,96,64,0.45)' : 'rgba(255,248,225,0.35)'; x0.beginPath(); x0.ellipse(px + (3 + rnd(n) * 18) * k, py + (3 + rnd(n + 3) * 18) * k, 1.1 * k, 0.8 * k, 0, 0, Math.PI * 2); x0.fill(); }
                    x0.strokeStyle = 'rgba(90,68,40,0.18)'; x0.lineWidth = 1.2 * k; x0.beginPath(); x0.moveTo(px + 4 * k, py + (8 + v * 3) * k); x0.lineTo(px + Z - 4 * k, py + (9 + v * 3) * k); x0.moveTo(px + 6 * k, py + (15 + v * 2) * k); x0.lineTo(px + Z - 5 * k, py + (14 + v * 3) * k); x0.stroke();
                } else if (t === T_DIRT) {
                    for (let n = 0; n < 4; n++) {
                        const ax = px + (3 + rnd(n) * 17) * k, ay = py + (3 + rnd(n + 4) * 17) * k, r2 = (0.8 + rnd(n + 8) * 1.1) * k;
                        x0.fillStyle = 'rgba(40,24,12,0.35)'; x0.beginPath(); x0.ellipse(ax + 0.4 * k, ay + 0.6 * k, r2 * 1.2, r2 * 0.8, 0, 0, Math.PI * 2); x0.fill();
                        x0.fillStyle = n % 2 ? '#9a8470' : '#7b6856'; x0.beginPath(); x0.ellipse(ax, ay, r2 * 1.1, r2 * 0.75, 0, 0, Math.PI * 2); x0.fill();
                        x0.fillStyle = 'rgba(255,255,255,0.3)'; x0.fillRect(ax - r2 * 0.6, ay - r2 * 0.5, r2 * 0.6, r2 * 0.35);
                    }
                    if (h % 4 === 0) { x0.strokeStyle = 'rgba(50,28,12,0.4)'; x0.lineWidth = 0.9 * k; x0.beginPath(); x0.moveTo(px + (4 + v * 6) * k, py + 6 * k); x0.lineTo(px + (9 + v * 4) * k, py + 11 * k); x0.lineTo(px + (7 + v * 6) * k, py + 16 * k); x0.moveTo(px + (9 + v * 4) * k, py + 11 * k); x0.lineTo(px + (13 + v * 3) * k, py + 12 * k); x0.stroke(); }
                } else {
                    for (let n = 0; n < 8; n++) { x0.fillStyle = n % 3 ? 'rgba(150,118,60,0.35)' : 'rgba(255,255,235,0.45)'; x0.fillRect(px + rnd(n) * 22 * k, py + rnd(n + 6) * 22 * k, 1.1 * k, 1.1 * k); }
                    if (h % 5 === 0) { x0.strokeStyle = 'rgba(170,135,70,0.35)'; x0.lineWidth = 0.9 * k; x0.beginPath(); x0.moveTo(px + 3 * k, py + (10 + v * 5) * k); x0.quadraticCurveTo(px + 12 * k, py + (7 + v * 5) * k, px + 21 * k, py + (10 + v * 5) * k); x0.stroke(); }
                }
                // 水のとなりは、少し しめった色
                if (ter(x, y - 1) === T_WATER || ter(x, y + 1) === T_WATER || ter(x - 1, y) === T_WATER || ter(x + 1, y) === T_WATER) { x0.fillStyle = 'rgba(40,60,40,0.12)'; x0.fillRect(px, py, Z, Z); }
                if (t !== T_GRASS) {
                    const sides = [[0, -1], [0, 1], [-1, 0], [1, 0]].filter(([dx, dy]) => ter(x + dx, y + dy) === T_GRASS);
                    if (sides.length) {
                        x0.save(); x0.beginPath(); x0.rect(px, py, Z, Z); x0.clip();
                        for (const [dx, dy] of sides) {
                            const at = a => dy ? [px + a * k, dy < 0 ? py + 0.6 * k : py + Z - 0.6 * k] : [dx < 0 ? px + 0.6 * k : px + Z - 0.6 * k, py + a * k];
                            for (const pass of [0, 1]) {
                                x0.fillStyle = pass ? gcol(sm(x + dx, y + dy) * 0.85 + 0.07) : 'rgba(30,20,10,0.22)'; x0.beginPath();
                                for (let s = 0; s < 7; s++) { const [cx2, cy2] = at(s * 4), rr = (1.9 + ((h >>> (s + 2)) % 3) * 0.55) * k, off = pass ? 0 : 0.9 * k; x0.moveTo(cx2 - dx * off + rr, cy2 - dy * off); x0.arc(cx2 - dx * off, cy2 - dy * off, rr, 0, Math.PI * 2); }
                                x0.fill();
                            }
                            x0.strokeStyle = 'rgba(30,90,30,0.55)'; x0.lineWidth = 0.9 * k; x0.beginPath();
                            for (let s = 0; s < 5; s++) { const [cx2, cy2] = at(2 + s * 5 + (h >>> s) % 2); x0.moveTo(cx2 - dx * 1.2 * k, cy2 - dy * 1.2 * k); x0.lineTo(cx2 - dx * 3 * k + (dy ? 0.6 * k : 0), cy2 - dy * 3 * k + (dx ? 0.6 * k : 0)); }
                            x0.stroke();
                        }
                        x0.restore();
                    }
                }
            }
            const o = st.obj[i], P = (a, b) => [px + a * k, py + b * k];
            const shadow = (a, b, rx, ry) => { x0.fillStyle = 'rgba(0,0,0,0.24)'; x0.beginPath(); x0.ellipse(...P(a, b), rx * k, ry * k, 0, 0, Math.PI * 2); x0.fill(); };
            const OL = 'rgba(22,26,20,0.75)';
            const blob = (list, col, grow, dx, dy, sc) => { x0.fillStyle = col; x0.beginPath(); for (const [a, b, r] of list) { const R0 = (r * (sc || 1) + grow) * k, [cx2, cy2] = P(a + (dx || 0), b + (dy || 0)); x0.moveTo(cx2 + R0, cy2); x0.arc(cx2, cy2, R0, 0, Math.PI * 2); } x0.fill(); };
            const rock = (base, hi, lo, moss) => { // 光が左上から当たる岩（形は3つ・上の面は明るく、右の面は暗く・ふちどり・こけ）
                const pts = [[[3, 19.5], [4.5, 10], [10, 4.5], [17, 5.5], [21, 11], [20.5, 19.5]], [[2.5, 19.5], [3.5, 12], [8, 6], [14, 3.5], [20, 7], [21.5, 14], [19.5, 20]], [[4, 19.5], [3, 13], [7, 7.5], [13, 5], [19.5, 8], [21, 15], [17, 20.5]]][h % 3];
                shadow(12.5, 20.3, 10, 3);
                const path = q => { x0.beginPath(); q.forEach(([a, b], n) => n ? x0.lineTo(...P(a, b)) : x0.moveTo(...P(a, b))); x0.closePath(); };
                const g = x0.createLinearGradient(...P(4, 4), ...P(20, 20)); g.addColorStop(0, hi); g.addColorStop(0.5, base); g.addColorStop(1, lo);
                path(pts); x0.fillStyle = g; x0.fill();
                const n = pts.length, c = [12.5, 12.5], top = pts.slice(1, n - 2).concat([[pts[n - 3][0] - 2, c[1] - 0.5], [pts[1][0] + 3, c[1] + 0.5]]);
                path(top); x0.fillStyle = 'rgba(255,255,255,0.16)'; x0.fill();
                path([pts[n - 3], pts[n - 2], pts[n - 1], [c[0] + 1, pts[n - 1][1]], [pts[n - 3][0] - 2, c[1] - 0.5]]); x0.fillStyle = 'rgba(0,0,0,0.18)'; x0.fill();
                path(pts); x0.strokeStyle = OL; x0.lineWidth = 1.2 * k; x0.stroke();
                x0.strokeStyle = 'rgba(255,255,255,0.45)'; x0.lineWidth = 1 * k; x0.beginPath(); x0.moveTo(...P(pts[1][0] + 1, pts[1][1])); x0.lineTo(...P(pts[2][0], pts[2][1] + 1)); x0.lineTo(...P(pts[3][0], pts[3][1] + 1)); x0.stroke();
                x0.strokeStyle = 'rgba(0,0,0,0.3)'; x0.lineWidth = 0.9 * k; x0.beginPath(); x0.moveTo(...P(10 + (h % 3), 8)); x0.lineTo(...P(12 + (h % 2), 13)); x0.lineTo(...P(10.5, 17)); x0.moveTo(...P(12 + (h % 2), 13)); x0.lineTo(...P(15, 14.5)); x0.stroke();
                if (moss) { blob([[pts[2][0] + 1.5, pts[2][1] + 1.5, 1.8], [pts[2][0] + 3.5, pts[2][1] + 0.8, 1.4], [pts[1][0] + 1.5, pts[1][1] + 1, 1.3]], '#4f8f3a', 0); blob([[pts[2][0] + 1, pts[2][1] + 1, 0.8]], '#7fc35e', 0); }
                if (h % 3 === 1) { x0.fillStyle = lo; x0.beginPath(); x0.ellipse(...P(21.5, 21), 2 * k, 1.4 * k, 0, 0, Math.PI * 2); x0.fill(); x0.strokeStyle = OL; x0.lineWidth = 0.8 * k; x0.stroke(); x0.fillStyle = 'rgba(255,255,255,0.3)'; x0.fillRect(...P(20.6, 20.2), 1 * k, 0.6 * k); }
            };
            const gems = (col, n, big) => { for (let m = 0; m < n; m++) { const gx = 7 + ((m * 5 + (h % 5)) % 11), gy = 9 + ((m * 7 + (h % 3)) % 8), r = (big ? 2.6 : 1.9) * k; x0.fillStyle = 'rgba(0,0,0,0.35)'; x0.beginPath(); x0.moveTo(...P(gx + 0.4, gy - r / k + 0.5)); x0.lineTo(...P(gx + r / k + 0.4, gy + 0.5)); x0.lineTo(...P(gx + 0.4, gy + r / k + 0.5)); x0.lineTo(...P(gx - r / k + 0.4, gy + 0.5)); x0.closePath(); x0.fill(); x0.fillStyle = col; x0.beginPath(); x0.moveTo(...P(gx, gy - r / k)); x0.lineTo(...P(gx + r / k, gy)); x0.lineTo(...P(gx, gy + r / k)); x0.lineTo(...P(gx - r / k, gy)); x0.closePath(); x0.fill(); x0.fillStyle = 'rgba(255,255,255,0.75)'; x0.fillRect(...P(gx - 0.6, gy - 1), 1 * k, 1 * k); } };
            if (o === O_TREE) {
                if (h % 7 < 2) { // 🌲 とがった木
                    shadow(12.5, 21, 8.5, 2.6);
                    x0.fillStyle = '#5a361b'; x0.fillRect(...P(10.8, 16), 2.4 * k, 6 * k); x0.fillStyle = 'rgba(255,255,255,0.15)'; x0.fillRect(...P(10.8, 16), 0.8 * k, 6 * k);
                    [[12, 1.5, 6.5, 9.5], [12, 5, 8, 14], [12, 9, 9.2, 19]].forEach(([a, b, wd, bt]) => {
                        x0.beginPath(); x0.moveTo(...P(a, b)); x0.lineTo(...P(a + wd, bt)); x0.lineTo(...P(a - wd, bt)); x0.closePath(); x0.fillStyle = '#1d5530'; x0.fill(); x0.strokeStyle = OL; x0.lineWidth = 1.1 * k; x0.stroke();
                        x0.beginPath(); x0.moveTo(...P(a, b + 0.8)); x0.lineTo(...P(a, bt - 0.6)); x0.lineTo(...P(a - wd + 1, bt - 0.6)); x0.closePath(); x0.fillStyle = '#2f7a42'; x0.fill();
                        x0.strokeStyle = 'rgba(150,220,140,0.4)'; x0.lineWidth = 0.9 * k; x0.beginPath(); x0.moveTo(...P(a - 0.6, b + 2)); x0.lineTo(...P(a - wd * 0.55, bt - 2)); x0.stroke();
                        x0.strokeStyle = 'rgba(10,40,20,0.45)'; x0.beginPath(); x0.moveTo(...P(a - wd * 0.6, bt - 0.8)); x0.lineTo(...P(a - wd * 0.3, bt - 2.2)); x0.lineTo(...P(a, bt - 0.8)); x0.lineTo(...P(a + wd * 0.3, bt - 2.2)); x0.lineTo(...P(a + wd * 0.6, bt - 0.8)); x0.stroke();
                    });
                } else { // 🌳 まるい木: 根もとの広がった幹・葉のかたまり（ふち・かげ・光）
                    const sc = 0.9 + rnd(9) * 0.14, L0 = [[12, 11, 8.2], [7.3, 12.6, 4.8], [16.7, 12.6, 4.8], [9.4, 7.2, 5], [14.6, 7.4, 4.8], [12, 5, 4.4]].map(([a, b, r]) => [12 + (a - 12) * sc, 11 + (b - 11) * sc, r * sc]);
                    shadow(12.5, 21.2, 9, 2.7);
                    x0.beginPath(); x0.moveTo(...P(8.8, 21.6)); x0.quadraticCurveTo(...P(10.6, 19.5), ...P(10.7, 15)); x0.lineTo(...P(13.3, 15)); x0.quadraticCurveTo(...P(13.4, 19.5), ...P(15.2, 21.6)); x0.closePath();
                    const tg = x0.createLinearGradient(...P(9, 0), ...P(15, 0)); tg.addColorStop(0, '#83563a'); tg.addColorStop(1, '#4a2c16'); x0.fillStyle = tg; x0.fill(); x0.strokeStyle = OL; x0.lineWidth = 1 * k; x0.stroke();
                    x0.strokeStyle = 'rgba(40,20,8,0.5)'; x0.lineWidth = 0.7 * k; x0.beginPath(); x0.moveTo(...P(11.6, 16)); x0.lineTo(...P(11.4, 20)); x0.moveTo(...P(12.6, 17)); x0.lineTo(...P(12.9, 20.6)); x0.stroke();
                    blob(L0, '#10361a', 1);
                    blob(L0, '#1f6a2e', 0);
                    blob(L0, '#2f8a3c', 0, -0.6, -0.9, 0.8);
                    blob(L0.slice(3), '#4ea956', 0, -1.2, -1.6, 0.5); blob([L0[1]], '#3f9a48', 0, -0.8, -1.2, 0.45);
                    x0.strokeStyle = 'rgba(10,50,20,0.45)'; x0.lineWidth = 0.8 * k; x0.beginPath(); for (let n = 0; n < 6; n++) { const a = 6 + rnd(n + 12) * 12, b = 6 + rnd(n + 20) * 10; x0.moveTo(...P(a - 1, b)); x0.quadraticCurveTo(...P(a, b + 0.9), ...P(a + 1, b)); } x0.stroke();
                    x0.fillStyle = 'rgba(200,255,180,0.5)'; for (let n = 0; n < 3; n++) { x0.beginPath(); x0.arc(...P(8 + rnd(n + 30) * 5, 4.5 + rnd(n + 33) * 4), 0.7 * k, 0, Math.PI * 2); x0.fill(); }
                    if (h % 9 === 0) { for (const [a, b] of [[9, 12], [15, 10], [13, 15]]) { x0.fillStyle = '#d8402f'; x0.beginPath(); x0.arc(...P(a, b), 1.2 * k, 0, Math.PI * 2); x0.fill(); x0.fillStyle = 'rgba(255,255,255,0.6)'; x0.fillRect(...P(a - 0.6, b - 0.7), 0.6 * k, 0.6 * k); } }
                }
            } else if (o === O_STUMP) {
                shadow(12, 18, 7, 2.2);
                x0.fillStyle = '#5e3a1e'; x0.beginPath(); x0.moveTo(...P(6.5, 17.5)); x0.lineTo(...P(7.3, 13.5)); x0.lineTo(...P(16.7, 13.5)); x0.lineTo(...P(17.5, 17.5)); x0.quadraticCurveTo(...P(12, 19.5), ...P(6.5, 17.5)); x0.fill(); x0.strokeStyle = OL; x0.lineWidth = 1 * k; x0.stroke();
                x0.strokeStyle = 'rgba(30,15,5,0.5)'; x0.lineWidth = 0.7 * k; x0.beginPath(); x0.moveTo(...P(9, 15)); x0.lineTo(...P(9, 18)); x0.moveTo(...P(12, 15.5)); x0.lineTo(...P(12, 18.6)); x0.moveTo(...P(15, 15)); x0.lineTo(...P(15, 18)); x0.stroke();
                x0.fillStyle = '#d6a468'; x0.beginPath(); x0.ellipse(...P(12, 13.5), 4.8 * k, 2.6 * k, 0, 0, Math.PI * 2); x0.fill(); x0.strokeStyle = OL; x0.lineWidth = 0.9 * k; x0.stroke();
                x0.strokeStyle = 'rgba(130,80,35,0.65)'; x0.lineWidth = 0.6 * k; x0.beginPath(); x0.ellipse(...P(12, 13.5), 3 * k, 1.6 * k, 0, 0, Math.PI * 2); x0.moveTo(...P(13.2, 13.5)); x0.ellipse(...P(12, 13.5), 1.2 * k, 0.6 * k, 0, 0, Math.PI * 2); x0.stroke();
                x0.fillStyle = '#e8c08a'; x0.fillRect(...P(18.5, 18), 1.6 * k, 0.8 * k); x0.fillRect(...P(5, 19), 1.3 * k, 0.7 * k);
            } else if (o === O_BUSH || o === O_BUSH0) {
                const L0 = [[7.8, 14.6, 5.4], [16.2, 14.6, 5.4], [12, 10.5, 5.8], [12, 15.6, 5]], c1 = o === O_BUSH ? '#256e30' : '#6e6a3a', c2 = o === O_BUSH ? '#3a9444' : '#8c8850', c3 = o === O_BUSH ? '#5cb860' : '#aaa66a';
                shadow(12, 19.6, 9, 2.4);
                blob(L0, o === O_BUSH ? '#0f3a18' : '#3a3820', 0.9); blob(L0, c1, 0); blob(L0, c2, 0, -0.5, -0.8, 0.75); blob([L0[2], L0[0]], c3, 0, -1, -1.4, 0.42);
                x0.strokeStyle = 'rgba(10,40,15,0.45)'; x0.lineWidth = 0.7 * k; x0.beginPath(); for (let n = 0; n < 5; n++) { const a = 5 + rnd(n + 12) * 14, b = 10 + rnd(n + 20) * 7; x0.moveTo(...P(a - 0.9, b)); x0.quadraticCurveTo(...P(a, b + 0.8), ...P(a + 0.9, b)); } x0.stroke();
                if (o === O_BUSH) { [[9, 15], [14, 11.5], [16.5, 16], [11, 18]].forEach(([a, b]) => { x0.fillStyle = '#f4ffd8'; for (let m = 0; m < 4; m++) { x0.beginPath(); x0.arc(...P(a + Math.cos(m * 1.57) * 0.75, b + Math.sin(m * 1.57) * 0.75), 0.7 * k, 0, Math.PI * 2); x0.fill(); } x0.fillStyle = '#f0c040'; x0.beginPath(); x0.arc(...P(a, b), 0.45 * k, 0, Math.PI * 2); x0.fill(); }); }
            } else if (o === O_SPROUT) { // 🌱 植えた苗
                shadow(12, 18.5, 4, 1.2);
                x0.strokeStyle = '#5e4a2a'; x0.lineWidth = 1.4 * k; x0.beginPath(); x0.moveTo(...P(12, 18.5)); x0.lineTo(...P(12, 12)); x0.stroke();
                blob([[9.4, 12.2, 2.6], [14.6, 11.4, 2.8], [12, 9.4, 2.4]], '#3f9a48', 0); blob([[12, 9.4, 1.4]], '#6cc46a', 0);
            } else if (o === O_RUBBLE) {
                [[7, 15, 3], [13, 13, 2.5], [16, 17, 2.2], [10, 18, 2]].forEach(([a, b, r]) => { x0.fillStyle = '#7d8593'; x0.beginPath(); x0.arc(...P(a, b), r * k, 0, Math.PI * 2); x0.fill(); x0.fillStyle = 'rgba(255,255,255,0.3)'; x0.beginPath(); x0.arc(...P(a - r * 0.3, b - r * 0.3), r * 0.4 * k, 0, Math.PI * 2); x0.fill(); });
            } else if (o === O_VEIN0) { // かれた鉱脈（日がたつと もどる）
                x0.fillStyle = 'rgba(40,30,30,0.45)'; x0.fillRect(px, py, Z, Z);
                [[6, 8, 2], [15, 7, 1.6], [9, 16, 2.2], [17, 17, 1.8]].forEach(([a, b, r]) => { x0.fillStyle = '#6a6470'; x0.beginPath(); x0.arc(...P(a, b), r * k, 0, Math.PI * 2); x0.fill(); });
            } else if (o >= O_VSTONE && o <= O_VCRYS) { // ⛰ 鉱脈: 2×2 でひとつの大きな岩山に見えるように
                const same = (X, Y) => inb(X, Y) && st.obj[idx(X, Y)] === o;
                const col = { [O_VSTONE]: ['#a3abb8', '#dfe4ea', '#5d6470', null], [O_VCOAL]: ['#4b4f59', '#8a8f9a', '#22252b', '#111'], [O_VIRON]: ['#8c7a6a', '#d1bba4', '#4d3d30', '#f0a050'], [O_VGOLD]: ['#8f8a70', '#e2d9a6', '#4f4a30', '#ffd94a'], [O_VCRYS]: ['#5e5288', '#b9a8ee', '#2d2550', '#d9b8ff'] }[o];
                x0.fillStyle = 'rgba(30,24,20,0.35)'; x0.fillRect(px, py, Z, Z);
                const L = same(x - 1, y) ? 0 : 2, R2 = same(x + 1, y) ? 24 : 22, T2 = same(x, y - 1) ? 0 : 3, B2 = same(x, y + 1) ? 24 : 21;
                const g = x0.createLinearGradient(...P(L, T2), ...P(R2, B2)); g.addColorStop(0, col[1]); g.addColorStop(0.5, col[0]); g.addColorStop(1, col[2]);
                x0.fillStyle = g; x0.beginPath(); x0.moveTo(...P(L, B2)); x0.lineTo(...P(L, T2 + 4)); x0.lineTo(...P(L + 4, T2)); x0.lineTo(...P(R2 - 4, T2)); x0.lineTo(...P(R2, T2 + 4)); x0.lineTo(...P(R2, B2)); x0.closePath(); x0.fill();
                x0.strokeStyle = 'rgba(0,0,0,0.25)'; x0.lineWidth = 1 * k; x0.beginPath(); x0.moveTo(...P(4 + (h % 6), 6)); x0.lineTo(...P(10 + (h % 5), 13)); x0.lineTo(...P(8 + (h % 7), 20)); x0.stroke();
                if (col[3]) { // 鉱石のすじと結晶
                    x0.strokeStyle = col[3]; x0.lineWidth = 1.6 * k; x0.beginPath(); x0.moveTo(...P(3, 14 + (h % 5))); x0.quadraticCurveTo(...P(12, 8 + (h % 6)), ...P(21, 13 + (h % 4))); x0.stroke();
                    gems(col[3], 3, o === O_VCRYS || o === O_VGOLD);
                } else gems('#eef2f6', 2, false);
                if (o === O_VCRYS || o === O_VGOLD) { const rg = x0.createRadialGradient(...P(12, 12), 0, ...P(12, 12), 12 * k); rg.addColorStop(0, o === O_VCRYS ? 'rgba(210,180,255,0.28)' : 'rgba(255,230,120,0.25)'); rg.addColorStop(1, 'rgba(0,0,0,0)'); x0.fillStyle = rg; x0.fillRect(px, py, Z, Z); }
            } else if (NODE[o]) { // 岩・鉱石
                if (o === O_COAL) rock('#5a5e68', '#8d929c', '#2a2d33'); else if (o === O_CRYS) rock('#6a5a9a', '#a796d8', '#3a2f60'); else rock('#959dab', '#d6dbe3', '#5d6470', o === O_ROCK && h % 4 === 0);
                const sp = { [O_IRON]: '#f0a050', [O_GOLD]: '#ffd94a', [O_COAL]: '#121418', [O_CRYS]: '#e2c8ff' }[o];
                if (sp) gems(sp, 4, o === O_CRYS);
            }
        },
        renderMap() {
            if (!this.mapCv) { this.mapCv = document.createElement('canvas'); this.mapCv.width = N * TS * RS; this.mapCv.height = N * TS * RS; }
            const x0 = this.mapCv.getContext('2d');
            if (this.mapDirty) { for (let i = 0; i < N * N; i++) this.drawTile(x0, i); this.mapDirty = false; this.dirtyTiles = []; }
            else if (this.dirtyTiles && this.dirtyTiles.length) { this.dirtyTiles.forEach(i => this.drawTile(x0, i)); this.dirtyTiles = []; }
        },
        layout() {
            const c = this.el.cv, r = this.el.view.getBoundingClientRect(), dpr = window.Gfx ? Gfx.dpr(2) : Math.min(2, window.devicePixelRatio || 1);
            const w = Math.max(200, Math.floor(r.width)), h = Math.max(150, Math.floor(r.height));
            if (this.W === w && this.H === h && this.dpr === dpr) return;
            c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); c.style.width = w + 'px'; c.style.height = h + 'px';
            this.W = w; this.H = h; this.dpr = dpr;
        },
        toScreen(x, y) { const z = this.cam.z * TS; return [(x - this.cam.x) * z + this.W / 2, (y - this.cam.y) * z + this.H / 2]; },
        // 🔊 その場所の音: 画面の外は鳴らさない・左右にふる・遠く(引いた画面)は小さく（2026-12-10）
        sfxAt(k, x, y, o) {
            try {
                if (!window.SoundManager || !this.isOpen() || !this.W) return false;
                const [sx, sy] = this.toScreen(x, y), m = 40; if (sx < -m || sy < -m || sx > this.W + m || sy > this.H + m) return false;
                const pan = Math.max(-0.8, Math.min(0.8, (sx / this.W - 0.5) * 1.6)), far = Math.max(0.35, Math.min(1, this.cam.z / 2.2));
                SoundManager.sfx('cl', k, Object.assign({ gap: 70, pan, vol: far }, o || {})); return true;
            } catch (e) { return false; }
        },
        clSnd(k, o) { try { if (window.SoundManager && this.isOpen()) SoundManager.sfx('cl', k, Object.assign({ gap: 60 }, o || {})); } catch (e) {} },
        toWorld(sx, sy) { const z = this.cam.z * TS; return [(sx - this.W / 2) / z + this.cam.x, (sy - this.H / 2) / z + this.cam.y]; },
        draw() {
            const st = this.st, c = this.el.cv, x = c.getContext('2d'); if (!st || !this.W) return;
            this.renderMap();
            const z = this.cam.z, S = TS * z, now = performance.now() / 1000;
            x.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
            x.fillStyle = '#123'; x.fillRect(0, 0, this.W, this.H);
            const [ox, oy] = this.toScreen(0, 0);
            x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(this.mapCv, ox, oy, N * S, N * S);
            const vis = (wx, wy, r) => { const [sx, sy] = this.toScreen(wx, wy); return sx > -r * S && sy > -r * S && sx < this.W + r * S && sy < this.H + r * S; };
            // 掘っている途中の木・岩ののこり
            for (const p of st.ppl) if (p.job && p.job.k === 'node' && p.working) { const i = p.job.i, D = NODE[st.obj[i]]; if (D) { const tx = i % N, ty = (i - tx) / N, [sx, sy] = this.toScreen(tx, ty); this.bar(x, sx + 1, sy - 4, S - 2, st.amt[i] / D.hp, '#ffd94a'); } }
            for (const q of st.piles) { if (!vis(q.x, q.y, 1)) continue; const [sx, sy] = this.toScreen(q.x, q.y); x.fillStyle = '#c8a46a'; x.beginPath(); x.ellipse(sx, sy + S * 0.1, S * 0.3, S * 0.22, 0, 0, Math.PI * 2); x.fill(); x.strokeStyle = 'rgba(0,0,0,0.5)'; x.lineWidth = 1; x.stroke(); x.fillStyle = '#8a6a3a'; x.fillRect(sx - S * 0.06, sy - S * 0.2, S * 0.12, S * 0.14); }
            for (const b of st.blds) { if (!vis(b.x, b.y, 3)) continue; this.drawB(x, b, S, now); }
            if (st.belts && st.belts.length || st.blds.some(b => b.loop)) this.drawBelts(x, S, now); // 🏭
            if (st.plan || st.guardAt || (st.under && st.under.length)) this.drawNightPlan(x, S, now); // 🌙
            { let nv = 0; for (const p of st.ppl) if (vis(p.x, p.y, 2)) nv++; this._lite = nv > 30 || (window.Gfx && Gfx.lv === 'low' && nv > 12); } // ⚡ 人が 多く 見えるときは かんたんな 絵
            for (const p of st.ppl) { if (!vis(p.x, p.y, 2)) continue; this.drawP(x, p, S, now); }
            { const c = this.core(); if (c && vis(c.x, c.y, 4)) this.drawCmdr(x, S, now); if (st.trader) this.drawTrader(x, S, now); }
            if (this.watch) this.drawWatch(x, S, now);
            for (const Rl of st.relays || []) { const ps = Rl.ppl.map(id => this.pById(id)).filter(Boolean); if (ps.length < 2) continue; x.strokeStyle = sqCol(Rl.sq); x.globalAlpha = 0.35; x.lineWidth = Math.max(1, S * 0.05); x.setLineDash([S * 0.12, S * 0.12]); x.beginPath(); ps.forEach((q, i) => { const [a, b] = this.toScreen(q.x, q.y); if (i) x.lineTo(a, b); else x.moveTo(a, b); }); x.stroke(); x.setLineDash([]); x.globalAlpha = 1; } // 🔗 リレーの 列
            for (const s of st.shots) { const k = s.t / s.dur, [ax, ay] = this.toScreen(s.x0, s.y0), [bx, by] = this.toScreen(s.x1, s.y1); x.strokeStyle = s.col; x.lineWidth = Math.max(1.5, S * 0.08); x.globalAlpha = 1 - k * 0.5; x.beginPath(); x.moveTo(ax + (bx - ax) * Math.max(0, k - 0.35), ay + (by - ay) * Math.max(0, k - 0.35)); x.lineTo(ax + (bx - ax) * k, ay + (by - ay) * k); x.stroke(); x.globalAlpha = 1; }
            for (const f of st.fx) {
                const k = f.t / f.dur, [sx, sy] = this.toScreen(f.x, f.y);
                if (f.k === 'txt') { x.globalAlpha = 1 - k; x.font = `bold ${Math.max(10, S * 0.45)}px "DotGothic16", sans-serif`; x.textAlign = 'center'; x.lineWidth = 3; x.strokeStyle = 'rgba(0,0,0,0.6)'; x.fillStyle = '#fff3b0'; x.fillText(f.text, sx, sy - k * S * 0.6); x.globalAlpha = 1; }
                else if (f.k === 'pass') { const [bx, by] = this.toScreen(f.x1, f.y1), xx = sx + (bx - sx) * k, yy = sy + (by - sy) * k - Math.sin(k * Math.PI) * S * 0.7; x.globalAlpha = 1; x.font = `${Math.max(10, S * 0.45)}px "DotGothic16", sans-serif`; x.textAlign = 'center'; x.fillText(f.ic, xx, yy); } // 🔗 手わたし
                else if (f.k === 'puff') { x.globalAlpha = 1 - k; x.fillStyle = '#e8e2f0'; for (let i = 0; i < 5; i++) { const a = i * 1.26; x.beginPath(); x.arc(sx + Math.cos(a) * S * 0.4 * k, sy + Math.sin(a) * S * 0.4 * k, S * 0.16 * (1 - k * 0.5), 0, Math.PI * 2); x.fill(); } x.globalAlpha = 1; }
                else if (f.k === 'fw') { const r0 = S * 1.5 * Math.sqrt(k); x.globalAlpha = 1 - k; for (let i = 0; i < 14; i++) { const a = i * Math.PI / 7; x.fillStyle = `hsl(${f.h + (i % 2) * 40},70%,${70 - k * 20}%)`; x.beginPath(); x.arc(sx + Math.cos(a) * r0, sy + Math.sin(a) * r0 + k * k * S * 0.5, Math.max(1, S * 0.07 * (1 - k * 0.5)), 0, Math.PI * 2); x.fill(); } x.globalAlpha = 1; } // 🎆
                else if (f.k === 'boom') { x.globalAlpha = 1 - k; x.fillStyle = '#ffb347'; x.beginPath(); x.arc(sx, sy, S * 1.4 * (0.3 + k), 0, Math.PI * 2); x.fill(); x.globalAlpha = 1; }
                else if (f.k === 'spark') { x.strokeStyle = `rgba(255,240,180,${1 - k})`; x.lineWidth = 2; for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.4; x.beginPath(); x.moveTo(sx, sy); x.lineTo(sx + Math.cos(a) * S * 0.5 * (0.4 + k), sy + Math.sin(a) * S * 0.5 * (0.4 + k)); x.stroke(); } }
            }
            // 置く場所の見本・指示の場所
            if (this.tool && this.hover && B[this.tool]) {
                const D = B[this.tool], [hx, hy] = this.hover, ok = !this.canPlace(this.tool, hx, hy), [sx, sy] = this.toScreen(hx, hy);
                x.fillStyle = ok ? 'rgba(120,255,140,0.35)' : 'rgba(255,80,80,0.35)'; x.fillRect(sx, sy, S * (D.w || 1), S * (D.h || 1));
                x.strokeStyle = ok ? '#7bed9f' : '#ff6b81'; x.lineWidth = 2; x.strokeRect(sx, sy, S * (D.w || 1), S * (D.h || 1));
                if (D.range) { x.strokeStyle = 'rgba(255,255,255,0.4)'; x.setLineDash([5, 4]); x.beginPath(); x.arc(sx + S / 2, sy + S / 2, D.range * S, 0, Math.PI * 2); x.stroke(); x.setLineDash([]); }
            } else if (this.tool && this.hover) { const [hx, hy] = this.hover, [sx, sy] = this.toScreen(hx, hy); x.strokeStyle = '#ffd94a'; x.lineWidth = 2; x.setLineDash([4, 3]); x.strokeRect(sx + 1, sy + 1, S - 2, S - 2); x.setLineDash([]); }
            if (this.st.prop) this.drawProp(x, S, now);
            // 選んだ人の行き先・選んだ建物
            this.drawOrders(x, S, now);
            if (this.sel && this.sel.b) { const b = this.bmap.get(this.sel.b); if (b) { const [w, h] = this.dims(b), [sx, sy] = this.toScreen(b.x, b.y); x.strokeStyle = '#ffd700'; x.lineWidth = 2; x.strokeRect(sx - 1, sy - 1, S * w + 2, S * h + 2); const D = B[b.type]; if (D.range) { x.strokeStyle = 'rgba(255,215,0,0.5)'; x.setLineDash([5, 4]); x.beginPath(); x.arc(sx + S * w / 2, sy + S * h / 2, D.range * S, 0, Math.PI * 2); x.stroke(); x.setLineDash([]); } } }
            if (this.fireOn()) this.drawFire(x, S, now); // 🔥
            this.drawNight(x, S);
            if (this.isRain()) this.drawRain(x, now); // 🌧
            const night = this.isNight();
            { const t1 = performance.now(), fdt = Math.min(0.1, (t1 - (this._visT || t1)) / 1000); this._visT = t1; for (const m of st.mons) this.fadeMon(m, fdt); } // 🌑 暗やみへ 入ると 少しずつ 消える
            for (const m of st.mons) { if (!vis(m.x, m.y, 2) || !(m.vis > 0.02)) continue; x.globalAlpha = m.vis; if (night || S < 18) { const [sx, sy] = this.toScreen(m.x, m.y), R0 = Math.max(6, S * MON[m.k].r * 1.9), g = x.createRadialGradient(sx, sy, 0, sx, sy, R0); g.addColorStop(0, 'rgba(255,70,90,0.45)'); g.addColorStop(1, 'rgba(255,70,90,0)'); x.fillStyle = g; x.beginPath(); x.arc(sx, sy, R0, 0, Math.PI * 2); x.fill(); } if (S >= 12) this.drawM(x, m, S); x.globalAlpha = 1; }
            // 🔭 遠くから見ているとき: 人と敵を点で出す
            if (S < 18) {
                for (const p of st.ppl) { if (this.safe(p) || !vis(p.x, p.y, 1)) continue; const [sx, sy] = this.toScreen(p.x, p.y); x.fillStyle = p.down ? '#777' : ROLE_COL[p.role] || '#fff'; x.strokeStyle = '#fff'; x.lineWidth = 1.5; x.beginPath(); x.arc(sx, sy, 4, 0, Math.PI * 2); x.fill(); x.stroke(); }
                for (const m of st.mons) { if (!vis(m.x, m.y, 1) || !(m.vis > 0.02)) continue; x.globalAlpha = m.vis; const [sx, sy] = this.toScreen(m.x, m.y); x.fillStyle = '#ff4d5e'; x.strokeStyle = '#1a0008'; x.lineWidth = 1.5; x.beginPath(); x.arc(sx, sy, MON[m.k].boss ? 7 : 4.5, 0, Math.PI * 2); x.fill(); x.stroke(); }
            }
            this.edgeArrows(x, S, now);
            if (this.boxRect) { const [a, b, c2, d] = this.boxRect; x.fillStyle = 'rgba(255,217,74,0.12)'; x.fillRect(Math.min(a, c2), Math.min(b, d), Math.abs(c2 - a), Math.abs(d - b)); x.strokeStyle = '#ffd94a'; x.lineWidth = 1.5; x.setLineDash([6, 4]); x.strokeRect(Math.min(a, c2), Math.min(b, d), Math.abs(c2 - a), Math.abs(d - b)); x.setLineDash([]); }
        },
        // 👆 選んでいる人: 指示の行き先へ点線・マウスの下に「押すと何をするか」・押したところのしるし
        drawOrders(x, S, now) {
            const st = this.st, list = this.selList();
            for (const p of list) {
                const c = p.cmd; if (!c) continue;
                const gx = c.x !== undefined ? c.x + 0.5 : c.i !== undefined ? c.i % N + 0.5 : null, gy = c.x !== undefined ? c.y + 0.5 : c.i !== undefined ? Math.floor(c.i / N) + 0.5 : null;
                if (gx === null || Math.hypot(gx - p.x, gy - p.y) < 0.8) continue;
                const [ax, ay] = this.toScreen(p.x, p.y), [bx, by] = this.toScreen(gx, gy);
                x.strokeStyle = c.k === 'gather' || c.k === 'clear' || c.k === 'repair' ? 'rgba(255,200,90,0.85)' : 'rgba(120,220,255,0.85)'; x.lineWidth = 2; x.setLineDash([6, 5]); x.lineDashOffset = -now * 18; x.beginPath(); x.moveTo(ax, ay); x.lineTo(bx, by); x.stroke(); x.setLineDash([]); x.lineDashOffset = 0;
                x.font = `${Math.max(12, S * 0.7)}px "DotGothic16", sans-serif`; x.textAlign = 'center'; x.fillText(c.k === 'gather' ? '⛏' : c.k === 'clear' ? '🧹' : c.k === 'repair' ? '🔧' : '📍', bx, by - S * 0.1);
            }
            if (list.length && !this.tool && this.hover) {
                const [hx, hy] = this.hover; if (inb(hx, hy) && !this.bAt(hx, hy)) {
                    const o = st.obj[idx(hx, hy)], D = NODE[o], cl = CLEARABLE.has(o), can = D || cl || this.walk(hx, hy), [sx, sy] = this.toScreen(hx, hy);
                    if (can) { x.strokeStyle = D || cl ? '#ffc85a' : '#7fdcff'; x.lineWidth = 2; x.setLineDash([4, 3]); x.strokeRect(sx + 1, sy + 1, S - 2, S - 2); x.setLineDash([]); x.font = `${Math.max(10, S * 0.45)}px "DotGothic16", sans-serif`; x.textAlign = 'left'; x.fillText(D ? '⛏' : cl ? '🧹' : '📍', sx + S * 0.75, sy + S * 0.1); }
                }
            }
            const m = this._mark; if (m) {
                const k = (performance.now() - m.at) / 700; if (k >= 1) { this._mark = null; return; }
                const [sx, sy] = this.toScreen(m.x, m.y); x.globalAlpha = 1 - k; x.strokeStyle = m.ic === '📍' ? '#7fdcff' : '#ffc85a'; x.lineWidth = 3; x.beginPath(); x.arc(sx, sy, S * (0.25 + 0.6 * k), 0, Math.PI * 2); x.stroke(); x.globalAlpha = 1;
            }
        },
        // 👾 画面の外にいる敵の方向を、画面のはしに矢印で出す（近い敵ほどこく）
        edgeArrows(x, S, now) {
            const st = this.st; if (!st.mons.length) return;
            const M = 22, cx = this.W / 2, cy = this.H / 2, hw = cx - M, hh = cy - M; let n = 0;
            x.globalAlpha = 1; const list = st.mons.filter(m => m.vis > 0.3).map(m => { const [sx, sy] = this.toScreen(m.x, m.y); return { m, sx, sy }; }).filter(o => o.sx < -4 || o.sy < -4 || o.sx > this.W + 4 || o.sy > this.H + 4);
            list.sort((a, b) => Math.hypot(a.sx - cx, a.sy - cy) - Math.hypot(b.sx - cx, b.sy - cy));
            for (const o of list) {
                if (++n > 24) break;
                const dx = o.sx - cx, dy = o.sy - cy, k = Math.min(hw / Math.abs(dx || 1e-6), hh / Math.abs(dy || 1e-6)), ax = cx + dx * k, ay = cy + dy * k, ang = Math.atan2(dy, dx);
                const far = Math.hypot(o.m.x - this.cam.x, o.m.y - this.cam.y), a = Math.max(0.35, Math.min(1, 1.4 - far / 40)), pul = 1 + Math.sin(now * 6) * 0.08, sz = (MON[o.m.k].boss ? 13 : 9) * pul;
                x.save(); x.translate(ax, ay); x.rotate(ang); x.globalAlpha = a;
                x.fillStyle = MON[o.m.k].boss ? '#ffd700' : '#ff4d5e'; x.strokeStyle = 'rgba(20,0,8,0.85)'; x.lineWidth = 2;
                x.beginPath(); x.moveTo(sz, 0); x.lineTo(-sz * 0.7, -sz * 0.75); x.lineTo(-sz * 0.35, 0); x.lineTo(-sz * 0.7, sz * 0.75); x.closePath(); x.stroke(); x.fill();
                x.restore();
            }
            x.globalAlpha = 1;
        },
        bar(x, sx, sy, w, f, col) { const h = Math.max(3, Math.min(6, w * 0.1)); x.fillStyle = 'rgba(0,0,0,0.6)'; x.fillRect(sx, sy, w, h); x.fillStyle = col; x.fillRect(sx + 1, sy + 1, Math.max(0, (w - 2) * Math.max(0, Math.min(1, f))), h - 2); },
        bSpr(t) { const C = this._spr || (this._spr = {}); if (C[t]) return C[t]; const D = B[t], cv = document.createElement('canvas'); cv.width = (D.w || 1) * SP; cv.height = (D.h || 1) * SP; paintB(cv.getContext('2d'), t); return (C[t] = cv); },
        drawB(x, b, S, now) {
            const D = B[b.type], [sx, sy] = this.toScreen(b.x, b.y), [W1, H1] = this.dims(b), w = W1 * S, h = H1 * S, t = b.type, lw = Math.max(1, S * 0.07);
            x.globalAlpha = b.done ? 1 : 0.45;
            const box = (fill, line) => { x.fillStyle = fill; x.fillRect(sx + 1, sy + 1, w - 2, h - 2); x.strokeStyle = line; x.lineWidth = lw; x.strokeRect(sx + 1, sy + 1, w - 2, h - 2); };
            const icon = (s) => { x.font = `${Math.round(Math.min(w, h) * 0.6)}px "DotGothic16", sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(s, sx + w / 2, sy + h / 2 + 1); x.textBaseline = 'alphabetic'; };
            if (ART.has(t)) x.drawImage(this.bSpr(t), sx, sy, w, h); // 🎨 1回だけ描いておいた絵（paintB）
            if (t === 'core') { // 🚩 旗（風で ゆれる・色は 町の 旗の 色）
                const px = sx + S * 0.5, top = sy - S * 0.75, base = sy + S * 0.62, fw = S * 0.62, fh = S * 0.38, col = this.flagCol();
                x.strokeStyle = '#3b2f22'; x.lineWidth = Math.max(1.5, S * 0.09); x.beginPath(); x.moveTo(px, base); x.lineTo(px, top); x.stroke();
                x.fillStyle = '#d8c79a'; x.beginPath(); x.arc(px, top, Math.max(1.2, S * 0.07), 0, Math.PI * 2); x.fill();
                x.beginPath(); x.moveTo(px, top + S * 0.04);
                for (let k = 1; k <= 6; k++) { const u = k / 6; x.lineTo(px + fw * u, top + S * 0.04 + Math.sin(now * 4 - u * 4) * S * 0.05 * u); }
                for (let k = 6; k >= 0; k--) { const u = k / 6; x.lineTo(px + fw * u, top + S * 0.04 + fh + Math.sin(now * 4 - u * 4) * S * 0.05 * u); }
                x.closePath(); x.fillStyle = col; x.fill(); x.strokeStyle = 'rgba(0,0,0,0.45)'; x.lineWidth = Math.max(0.8, S * 0.03); x.stroke();
                { const lv = this.st.tlv || 0; x.fillStyle = '#fff6d8'; for (let k = 0; k < lv; k++) { const u = (k + 1) / (lv + 1), cx2 = px + fw * u, cy2 = top + S * 0.04 + fh / 2 + Math.sin(now * 4 - u * 4) * S * 0.05 * u, rr = S * 0.07; x.beginPath(); for (let q = 0; q < 10; q++) { const a = -Math.PI / 2 + q * Math.PI / 5, rq = q % 2 ? rr * 0.45 : rr; x.lineTo(cx2 + Math.cos(a) * rq, cy2 + Math.sin(a) * rq); } x.closePath(); x.fill(); } } // 🏘 町に なるたびに 星
                const f = this.used(b) / this.capB(b); x.fillStyle = 'rgba(0,0,0,0.5)'; x.fillRect(sx - S * 0.2, sy + S * 1.05, S * 1.4, 3); x.fillStyle = f >= 1 ? '#ff6b81' : '#ffd94a'; x.fillRect(sx - S * 0.2, sy + S * 1.05, S * 1.4 * Math.min(1, f), 3);
                if (this.noWay(b)) { x.font = `${Math.round(S * 0.6)}px "DotGothic16", sans-serif`; x.textAlign = 'center'; x.fillText('⚠', sx + S / 2, sy - S * 0.5); }
            }
            else if (t === 'torch' && b.done) { const fl = 0.85 + 0.15 * Math.sin(now * 12 + b.id), fx = sx + S / 2, fy = sy + S * 0.3; x.fillStyle = '#ff8a2a'; x.beginPath(); x.ellipse(fx, fy, S * 0.17 * fl, S * 0.22 * fl, 0, 0, Math.PI * 2); x.fill(); x.fillStyle = '#ffe27a'; x.beginPath(); x.ellipse(fx, fy + S * 0.05, S * 0.09 * fl, S * 0.13 * fl, 0, 0, Math.PI * 2); x.fill(); }
            else if (t === 'lamp' && b.done) { const g = x.createRadialGradient(sx + S / 2, sy + S * 0.26, 0, sx + S / 2, sy + S * 0.26, S * 0.5); g.addColorStop(0, `rgba(255,243,160,${0.5 + 0.1 * Math.sin(now * 3 + b.id)})`); g.addColorStop(1, 'rgba(255,243,160,0)'); x.fillStyle = g; x.fillRect(sx, sy - S * 0.25, S, S); }
            else if (t === 'spring' && b.done) { x.fillStyle = `rgba(150,230,255,${0.25 + 0.2 * Math.sin(now * 3)})`; x.beginPath(); x.ellipse(sx + S / 2 + Math.sin(now * 1.3) * S * 0.06, sy + S * 0.5, S * 0.16, S * 0.07, 0, 0, Math.PI * 2); x.fill(); }
            else if ((t === 'kiln' || t === 'furn') && b.done) { const ox = sx + w / 2, oy = sy + h * (t === 'kiln' ? 0.82 : 0.86), g = x.createRadialGradient(ox, oy, 0, ox, oy, S * 0.45); g.addColorStop(0, `rgba(255,150,50,${0.35 + 0.15 * Math.sin(now * 8 + b.id)})`); g.addColorStop(1, 'rgba(255,120,40,0)'); x.fillStyle = g; x.fillRect(ox - S / 2, oy - S / 2, S, S); }
            else if (t === 'box' || t === 'ibox' || t === 'ware') { if (b.done) { const f = this.used(b) / this.capB(b); x.fillStyle = 'rgba(0,0,0,0.5)'; x.fillRect(sx + 2, sy + h - 4, w - 4, 3); x.fillStyle = f >= 1 ? '#ff6b81' : '#7bed9f'; x.fillRect(sx + 2, sy + h - 4, (w - 4) * Math.min(1, f), 3); if (!this.access(b).size) { x.font = `${Math.round(S * 0.6)}px "DotGothic16", sans-serif`; x.textAlign = 'center'; x.fillText('⚠', sx + w / 2, sy - 2); } } }
            if (t === 'field' && b.done) { const g = b.grow || 0; for (let r = 0; r < 2; r++) for (let q = 0; q < 3; q++) { const px = sx + S * (0.2 + q * 0.3), py = sy + S * (0.4 + r * 0.42), hh = S * (0.06 + 0.2 * g), sw = Math.sin(now * 1.6 + b.id + q) * S * 0.015 * g; x.strokeStyle = g >= 1 ? '#4f9a3c' : '#7fb552'; x.lineWidth = Math.max(1, S * 0.05); x.beginPath(); for (const d of [-1, 0, 1]) { x.moveTo(px, py); x.lineTo(px + d * hh * 0.55 + sw, py - hh * (d ? 0.75 : 1)); } x.stroke(); if (g >= 1) { x.fillStyle = '#e8863a'; x.beginPath(); x.ellipse(px, py + S * 0.02, S * 0.055, S * 0.045, 0, 0, Math.PI * 2); x.fill(); } } }
            else if (t === 'coop' && b.done && S > 10) this.drawHens(x, b, S, now);
            else if (t === 'fount' && b.done) { x.fillStyle = 'rgba(206,232,242,0.75)'; for (let i = 0; i < 14; i++) { const k = (now * 0.75 + i / 14) % 1, a = i * 2.4; x.beginPath(); x.arc(sx + S * (1 + Math.cos(a) * 0.5 * k), sy + S * (0.36 + Math.sin(a) * 0.14 * k - Math.sin(k * 2.6) * 0.42 + k * 0.78), Math.max(0.7, S * 0.035 * (1.2 - k * 0.5)), 0, Math.PI * 2); x.fill(); } }
            else if (t === 'bell' && b.done) { const T = this.st.t, r = T < 5 ? 1 - T / 5 : T > DAY - 34 && T < DAY - 29 ? 1 - (T - DAY + 34) / 5 : 0; x.save(); x.translate(sx + S, sy + S * 0.32); x.rotate(Math.sin(now * 7) * 0.5 * r); x.fillStyle = '#c8a24a'; x.strokeStyle = 'rgba(26,18,14,0.9)'; x.lineWidth = Math.max(0.7, S * 0.035); x.beginPath(); x.moveTo(-S * 0.17, S * 0.3); x.quadraticCurveTo(-S * 0.12, S * 0.02, 0, 0); x.quadraticCurveTo(S * 0.12, S * 0.02, S * 0.17, S * 0.3); x.closePath(); x.fill(); x.stroke(); x.beginPath(); x.arc(0, S * 0.32, S * 0.04, 0, Math.PI * 2); x.fillStyle = '#7a5a24'; x.fill(); x.restore(); }
            else if (t === 'palace' && b.done) for (const a of [0.4375, 2.5625]) { const px = sx + S * a, py = sy + S * 0.3; x.strokeStyle = '#3b2f22'; x.lineWidth = Math.max(1, S * 0.05); x.beginPath(); x.moveTo(px, py); x.lineTo(px, py - S * 0.36); x.stroke(); x.fillStyle = this.flagCol(); x.beginPath(); x.moveTo(px, py - S * 0.36); x.lineTo(px + S * 0.3, py - S * (0.27 + 0.03 * Math.sin(now * 4 + a))); x.lineTo(px, py - S * 0.16); x.closePath(); x.fill(); }
            else if (t === 'kitchen' && b.done && b.batch) { x.fillStyle = '#f0f0f5'; for (let i = 0; i < 3; i++) { const k = (now * 0.5 + i / 3) % 1; x.globalAlpha = (1 - k) * 0.35; x.beginPath(); x.arc(sx + S * (0.38 + Math.sin(now + i) * 0.05), sy + S * (0.2 - k * 0.6), S * (0.06 + k * 0.08), 0, Math.PI * 2); x.fill(); } x.globalAlpha = 1; }
            if (!ART.has(t)) { box('#777', 'rgba(0,0,0,0.5)'); icon(D.ic); }
            if (D.prod || D.eggs || t === 'lab' || t === 'market') { const busy = this.st.ppl.some(p => p.working && p.job && p.job.b === b.id && (p.job.k === 'craft' || p.job.k === 'research')); if (busy) { x.fillStyle = 'rgba(255,255,255,0.8)'; x.beginPath(); x.arc(sx + w * 0.85, sy + h * 0.15, S * 0.08 + Math.sin(now * 6) * S * 0.03, 0, Math.PI * 2); x.fill(); } if (b.out && sum(b.out)) { x.font = `bold ${Math.max(9, S * 0.4)}px "DotGothic16", sans-serif`; x.textAlign = 'right'; x.lineWidth = 3; x.strokeStyle = 'rgba(0,0,0,0.6)'; x.fillStyle = '#fff3b0'; x.fillText('📦' + sum(b.out), sx + w - 1, sy + h - 2); } }
            x.globalAlpha = 1;
            const prog = !b.done ? b.prog / D.work : b.up ? b.up.prog / B[b.up.to].work : null;
            if (prog !== null) { const s = !b.done ? { need: D.cost, got: b.got } : { need: B[b.up.to].cost, got: b.up.got }, rd = this.ready(s); this.bar(x, sx + 1, sy + h - Math.max(3, Math.min(6, w * 0.1)) - 1, w - 2, rd ? prog : 0, '#ffd94a'); x.strokeStyle = b.up ? 'rgba(120,200,255,0.9)' : 'rgba(255,217,74,0.85)'; x.setLineDash([4, 3]); x.lineWidth = 1.5; x.strokeRect(sx + 1, sy + 1, w - 2, h - 2); x.setLineDash([]); if (!rd && S > 18) { x.font = `${Math.round(S * 0.45)}px "DotGothic16", sans-serif`; x.textAlign = 'center'; x.fillText(b.up ? '⬆' : '📦', sx + w / 2, sy + h / 2 + S * 0.15); } }
            if (!b.done && S > 12) { const mk2 = this.needRes(b) ? '🧪' : this.nodesUnder(b).length ? '🪓' : ''; if (mk2) { x.font = `${Math.round(Math.min(w, h) * 0.42)}px "DotGothic16", sans-serif`; x.textAlign = 'center'; x.fillText(mk2, sx + w / 2, sy + h * 0.62); } } // 🧪 研究まち・🪓 どけてから
            if (prog === null && b.hp < b.maxHp && t !== 'core') this.bar(x, sx + 1, sy - 4, w - 2, b.hp / b.maxHp, '#7bed9f');
            if (b.hitT > 0) { x.fillStyle = 'rgba(255,80,80,0.4)'; x.fillRect(sx, sy, w, h); }
        },
        drawP(x, p, S, now) {
            const [sx, sy0] = this.toScreen(p.x, p.y), r = S * 0.3, sy = sy0 - (p.jumpT > 0 ? Math.sin(Math.max(0, 1 - p.jumpT / 0.7) * Math.PI) * r * 1.2 : 0); // 🎉 ジャンプ
            if (this.safe(p)) return; // 家の中
            const swim = this.swim(p), selp0 = this.sel && (this.sel.p === p.id || (this.sel.ps && this.sel.ps.includes(p.id)));
            if (selp0) { x.fillStyle = 'rgba(255,215,0,0.22)'; x.strokeStyle = '#ffd700'; x.lineWidth = 2; x.beginPath(); x.ellipse(sx, sy + r * 1.1, r * 1.35, r * 0.55, 0, 0, Math.PI * 2); x.fill(); x.stroke(); } // 選んでいる人: 足もとが光る
            if (!swim) { x.fillStyle = 'rgba(0,0,0,0.25)'; x.beginPath(); x.ellipse(sx, sy0 + r * 1.1, r * 0.9, r * 0.35, 0, 0, Math.PI * 2); x.fill(); }
            if (this._lite && !selp0 && !p.down && !p.sleeping) return this.drawPLite(x, p, S, now, sx, sy, r, swim);
            if (p.down || p.sleeping) { x.fillStyle = ROLE_COL[p.role]; x.beginPath(); x.ellipse(sx, sy + r * 0.4, r * 1.2, r * 0.55, 0, 0, Math.PI * 2); x.fill(); x.fillStyle = p.col; x.beginPath(); x.arc(sx - r * 0.9, sy + r * 0.2, r * 0.55, 0, Math.PI * 2); x.fill(); x.font = `bold ${Math.max(9, r * 1.2)}px "DotGothic16", sans-serif`; x.textAlign = 'center'; x.fillText(p.down ? '💫' : '💤', sx + r * 0.9, sy - r * 0.6 - Math.sin(now * 2) * r * 0.3); if (p.sleeping && p.hp < this.maxHp(p)) this.bar(x, sx - r, sy - r * 1.6, r * 2, p.hp / this.maxHp(p), '#7bed9f'); return; }
            const walking = (p.path && p.path.length) || p.marW, ph = (p.walkT || 0) * 10, bob = walking && !swim ? Math.abs(Math.sin(ph)) * r * 0.22 : swim ? Math.sin(now * 3 + p.id) * r * 0.08 : 0, wk = p.working ? Math.sin(now * 10) * r * 0.35 : 0;
            const ol = 'rgba(20,16,30,0.7)', lw = Math.max(1, S * 0.045), fc = p.face || 1;
            // 🌊 泳いでいるときは、上半身だけ・まわりに波
            if (swim) { x.save(); x.beginPath(); x.rect(sx - r * 3, sy - r * 4, r * 6, r * 4.55); x.clip(); }
            // 🎨 2026-12-05 描きこみ: ズボンとくつ・うで（歩くとふる）・服のかげとえり・ベルトの金具・耳・かみのつや・目の光・せなかの袋・道具の形
            // 足（ズボンとくつ・歩くと交互に）
            const sit = !walking && !swim && p.job && p.job.k === 'camp' && !p.job.arm && this.isNight(), so = sit ? r * 0.3 : 0; // 🔥 すわる
            if (sit) { x.fillStyle = '#4a4058'; x.beginPath(); x.ellipse(sx, sy + r * 0.86, r * 0.62, r * 0.2, 0, 0, Math.PI * 2); x.fill(); }
            if (!swim && !sit) { const lg = walking ? Math.sin(ph) * r * 0.28 : 0; for (const [lx, o] of [[-0.28, lg], [0.28, -lg]]) { x.fillStyle = '#4a4058'; x.fillRect(sx + r * lx - r * 0.14 + o * 0.5, sy + r * 0.6, r * 0.28, r * 0.36); x.fillStyle = '#2b2333'; x.beginPath(); x.ellipse(sx + r * lx + o, sy + r * 1.0, r * 0.23, r * 0.15, 0, 0, Math.PI * 2); x.fill(); x.strokeStyle = ol; x.lineWidth = lw * 0.8; x.stroke(); } }
            const by = sy + r * 0.4 - bob + so, rc = ROLE_COL[p.role] || '#ccc', skin = p.hurt > 0 ? '#ff8080' : p.col, sw = walking && !swim ? Math.sin(ph) * r * 0.2 : 0;
            const arm = (side, o) => { const ax = sx + side * r * 0.64, ay = by - r * 0.08 + o; x.fillStyle = shadeC(rc, side === fc ? 0 : -0.2); x.beginPath(); x.ellipse(ax, ay, r * 0.17, r * 0.3, side * 0.25, 0, Math.PI * 2); x.fill(); x.strokeStyle = ol; x.lineWidth = lw * 0.8; x.stroke(); x.fillStyle = skin; x.beginPath(); x.arc(ax + side * r * 0.04, ay + r * 0.3, r * 0.13, 0, Math.PI * 2); x.fill(); x.stroke(); };
            arm(-fc, -sw);
            // せなかの袋（持っている数で大きく）
            const n = this.carried(p); if (n) { const kx = sx - fc * r * 0.62, ky = by - r * 0.25, rs = r * (0.32 + 0.28 * n / this.capP(p)); x.fillStyle = '#c8a46a'; x.beginPath(); x.ellipse(kx, ky + rs * 0.15, rs, rs * 0.9, 0, 0, Math.PI * 2); x.fill(); x.strokeStyle = ol; x.lineWidth = lw * 0.8; x.stroke(); x.fillStyle = '#9c7a44'; x.beginPath(); x.ellipse(kx, ky - rs * 0.68, rs * 0.38, rs * 0.2, 0, 0, Math.PI * 2); x.fill(); x.stroke(); x.fillStyle = 'rgba(255,255,255,0.25)'; x.beginPath(); x.ellipse(kx - rs * 0.35, ky, rs * 0.22, rs * 0.32, 0, 0, Math.PI * 2); x.fill(); }
            // からだ（役わりの色の服: 光の当たる側が明るい・えり・ベルト）
            x.beginPath(); x.moveTo(sx - r * 0.48, by - r * 0.56); x.quadraticCurveTo(sx, by - r * 0.74, sx + r * 0.48, by - r * 0.56); x.lineTo(sx + r * 0.66, by + r * 0.48); x.quadraticCurveTo(sx, by + r * 0.7, sx - r * 0.66, by + r * 0.48); x.closePath();
            const bg = x.createLinearGradient(sx - r * 0.6, by - r * 0.6, sx + r * 0.6, by + r * 0.6); bg.addColorStop(0, shadeC(rc, 0.28)); bg.addColorStop(0.5, rc); bg.addColorStop(1, shadeC(rc, -0.38));
            x.fillStyle = bg; x.fill(); x.strokeStyle = ol; x.lineWidth = lw; x.stroke();
            x.fillStyle = 'rgba(255,255,255,0.6)'; x.beginPath(); x.moveTo(sx - r * 0.24, by - r * 0.64); x.lineTo(sx, by - r * 0.32); x.lineTo(sx + r * 0.24, by - r * 0.64); x.closePath(); x.fill();
            x.fillStyle = 'rgba(60,40,20,0.75)'; x.fillRect(sx - r * 0.62, by + r * 0.12, r * 1.24, r * 0.15); x.fillStyle = '#e8c860'; x.fillRect(sx - r * 0.09, by + r * 0.1, r * 0.18, r * 0.19);
            if (p.eq.armor) { x.strokeStyle = '#d6e0ee'; x.lineWidth = Math.max(1, S * 0.06); x.beginPath(); x.ellipse(sx, by, r * 0.52, r * 0.5, 0, Math.PI * 1.1, Math.PI * 1.9); x.stroke(); }
            arm(fc, sw);
            if (p.waveT > 0) { const ax = sx + fc * r * 0.5, ay = by - r * 0.4, a = -Math.PI / 2 + fc * 0.45 + Math.sin(now * 16) * 0.4, ex = ax + Math.cos(a) * r * 0.75, ey = ay + Math.sin(a) * r * 0.75; x.strokeStyle = rc; x.lineWidth = r * 0.3; x.lineCap = 'round'; x.beginPath(); x.moveTo(ax, ay); x.lineTo(ex, ey); x.stroke(); x.lineCap = 'butt'; x.fillStyle = skin; x.beginPath(); x.arc(ex, ey, r * 0.16, 0, Math.PI * 2); x.fill(); } // 👋
            // 頭（はだ・耳・かみの毛とつや・目と光・ほっぺ）
            const hy = sy - r * 0.5 - bob + so, hr = r * 0.6;
            x.fillStyle = skin; x.beginPath(); x.arc(sx, hy, hr, 0, Math.PI * 2); x.fill(); x.strokeStyle = ol; x.lineWidth = lw; x.stroke();
            x.beginPath(); x.arc(sx - fc * hr * 0.82, hy + hr * 0.12, hr * 0.2, 0, Math.PI * 2); x.fill(); x.stroke();
            const hair = ['#3b2a1e', '#6b3f1f', '#1f1f2a', '#a8642a', '#d9a441', '#5a3a6a'][p.id % 6];
            x.fillStyle = hair; x.beginPath(); x.arc(sx, hy - hr * 0.08, hr * 1.02, Math.PI * 1.02, Math.PI * 1.98); x.quadraticCurveTo(sx + fc * hr * 0.2, hy - hr * 0.25, sx - hr, hy - hr * 0.05); x.fill(); x.strokeStyle = ol; x.lineWidth = lw * 0.8; x.stroke();
            x.strokeStyle = 'rgba(255,255,255,0.35)'; x.lineWidth = Math.max(1, lw * 0.9); x.beginPath(); x.arc(sx - fc * hr * 0.15, hy - hr * 0.35, hr * 0.5, Math.PI * 1.25, Math.PI * 1.6); x.stroke();
            this.hat(x, p, sx, hy, hr, fc, lw);
            x.fillStyle = '#1b1b24'; x.beginPath(); x.arc(sx + fc * hr * 0.18, hy + hr * 0.08, Math.max(1, hr * 0.14), 0, Math.PI * 2); x.arc(sx + fc * hr * 0.56, hy + hr * 0.08, Math.max(1, hr * 0.13), 0, Math.PI * 2); x.fill();
            if (S >= 26) { x.fillStyle = '#fff'; x.fillRect(sx + fc * hr * 0.18 - hr * 0.06, hy + hr * 0.0, hr * 0.07, hr * 0.07); x.fillRect(sx + fc * hr * 0.56 - hr * 0.06, hy + hr * 0.0, hr * 0.07, hr * 0.07); }
            x.fillStyle = 'rgba(255,120,120,0.38)'; x.beginPath(); x.arc(sx + fc * hr * 0.42, hy + hr * 0.42, hr * 0.18, 0, Math.PI * 2); x.fill();
            if (swim) { x.restore(); const wv = Math.sin(now * 4 + p.id) * r * 0.06; x.strokeStyle = 'rgba(220,245,255,0.85)'; x.lineWidth = Math.max(1, S * 0.05); x.beginPath(); x.ellipse(sx, sy + r * 0.55 + wv, r * 1.05, r * 0.32, 0, 0, Math.PI * 2); x.stroke(); x.strokeStyle = 'rgba(220,245,255,0.4)'; x.beginPath(); x.ellipse(sx, sy + r * 0.6 + wv, r * 1.5, r * 0.45, 0, 0, Math.PI * 2); x.stroke(); }
            // 手に持っているもの（仕事で変わる: 斧・つるはし・金づち・剣）
            const job = p.job && p.job.k, tool = job === 'node' ? (NODE[this.st.obj[p.job.i]] || {}).tool : job === 'fight' ? 'weapon' : (job === 'build' || job === 'repair' || job === 'craft') ? 'hammer' : null;
            if (tool) {
                const hx = sx + fc * r * 0.8, hy2 = by + r * 0.15 + sw, ex = hx + fc * r * 0.5, ey = hy2 - r * 0.75 + wk, dl = Math.hypot(ex - hx, ey - hy2) || 1, dx = (ex - hx) / dl, dy = (ey - hy2) / dl, nx = -dy * fc, ny = dx * fc;
                x.strokeStyle = tool === 'weapon' ? '#e6ecf3' : '#8a5a2b'; x.lineWidth = Math.max(1.5, S * 0.07); x.beginPath(); x.moveTo(hx, hy2); x.lineTo(ex, ey); x.stroke();
                if (tool === 'weapon') { x.strokeStyle = '#8a5a2b'; x.lineWidth = Math.max(1.5, S * 0.06); x.beginPath(); x.moveTo(hx + dx * r * 0.12 - nx * r * 0.18, hy2 + dy * r * 0.12 - ny * r * 0.18); x.lineTo(hx + dx * r * 0.12 + nx * r * 0.18, hy2 + dy * r * 0.12 + ny * r * 0.18); x.stroke(); }
                else if (tool === 'axe') { x.fillStyle = '#c9d0da'; x.beginPath(); x.moveTo(ex - dx * r * 0.05, ey - dy * r * 0.05); x.lineTo(ex + nx * r * 0.32 - dx * r * 0.18, ey + ny * r * 0.32 - dy * r * 0.18); x.lineTo(ex + nx * r * 0.32 + dx * r * 0.14, ey + ny * r * 0.32 + dy * r * 0.14); x.closePath(); x.fill(); x.strokeStyle = ol; x.lineWidth = lw * 0.7; x.stroke(); }
                else { x.strokeStyle = tool === 'pick' ? '#aab3c0' : '#6f7682'; x.lineWidth = Math.max(2, S * (tool === 'pick' ? 0.07 : 0.12)); const L2 = tool === 'pick' ? 0.36 : 0.2; x.beginPath(); x.moveTo(ex - nx * r * L2, ey - ny * r * L2); if (tool === 'pick') x.quadraticCurveTo(ex + dx * r * 0.14, ey + dy * r * 0.14, ex + nx * r * L2, ey + ny * r * L2); else x.lineTo(ex + nx * r * L2, ey + ny * r * L2); x.stroke(); }
            }
            const mh = this.maxHp(p); if (p.hp < mh) this.bar(x, sx - r, sy - r * 1.9, r * 2, p.hp / mh, '#7bed9f');
            if (p.cmd && p.cmd.k !== 'sleep') { x.font = `${Math.max(9, r * 1.1)}px "DotGothic16", sans-serif`; x.textAlign = 'center'; x.fillText(p.cmd.k === 'gather' ? '⛏' : p.cmd.k === 'haul' ? '📦' : p.cmd.k === 'clear' ? '🧹' : p.cmd.k === 'repair' ? '🔧' : '📍', sx + r * 1.2, sy - r * 1.3); }
            const selp = this.sel && (this.sel.p === p.id || (this.sel.ps && this.sel.ps.includes(p.id)));
            if (S >= 30 || selp) { x.font = `bold ${Math.max(10, Math.min(15, S * 0.3))}px "DotGothic16", sans-serif`; x.textAlign = 'center'; x.lineWidth = 3; x.strokeStyle = 'rgba(0,0,0,0.6)'; x.fillStyle = '#fff'; x.fillText(p.name, sx, sy + r * 2.3); }
        },
        // 👀 見る（2026-12-07）: 下の 欄・上の 帯を かくして、カメラが いちばん にぎやかな 所へ 動く。人を 押すと その人に ついて いく（吹き出しに 今 していること）
        toggleWatch(on) {
            if (!this.el) return; if (!on && this.visit) this.endVisit(); this.watch = on ? { f: 0, t: 0, manual: 0, hint: 4 } : null;
            this.el.root.classList.toggle('cl-watching', !!on); this.el.root.querySelector('#cl-wexit').hidden = !on; this.el.root.querySelector('#cl-wtown').hidden = !on;
            if (on) { this.setTool(null); this.sel = null; this.tab = null; this.renderPanel(); }
            this.el.root.querySelector('#cl-wexit').textContent = this.visit ? '✕ 自分の 町へ' : '✕ もどる';
            this.layout(); this.renderAll();
        },
        hotSpot() {
            const st = this.st, G = 12, cnt = new Map();
            for (const p of st.ppl) { if (p.down || this.safe(p)) continue; const k = Math.floor(p.x / G) + ',' + Math.floor(p.y / G), w = (p.job && p.job.k === 'fight' ? 3 : 0) + (p.working ? 1.5 : 0) + ((p.path && p.path.length) || p.marW ? 1 : 0) + 0.5, e = cnt.get(k) || { w: 0, x: 0, y: 0, n: 0 }; e.w += w; e.x += p.x; e.y += p.y; e.n++; cnt.set(k, e); }
            for (const m of st.mons) { const k = Math.floor(m.x / G) + ',' + Math.floor(m.y / G), e = cnt.get(k); if (e) e.w += 2; }
            let best = null; for (const e of cnt.values()) if (!best || e.w > best.w) best = e;
            return best ? [best.x / best.n, best.y / best.n] : null;
        },
        watchCam(dt) {
            const W0 = this.watch; if (W0.hint > 0) W0.hint -= dt; if (W0.manual > 0) { W0.manual -= dt; return; }
            let tx, ty, tz;
            const f = W0.f && this.pById(W0.f);
            if (f && !f.down) { tx = f.x; ty = f.y; tz = 3.2; }
            else { W0.f = 0; W0.t -= dt; if (W0.t <= 0 || !W0.spot) { W0.t = 7; W0.spot = this.hotSpot() || [this.cam.x, this.cam.y]; } [tx, ty] = W0.spot; tz = 2.4; }
            const k = Math.min(1, dt * 2.2); this.cam.x += (tx - this.cam.x) * k; this.cam.y += (ty - this.cam.y) * k; this.cam.z += (tz - this.cam.z) * Math.min(1, dt * 1.2); this.clampCam();
        },
        drawWatch(x, S, now) {
            const W0 = this.watch, st = this.st, f = W0.f && this.pById(W0.f);
            x.font = `bold 15px "DotGothic16", sans-serif`; x.textAlign = 'left';
            const lab = (t, y) => { const w = x.measureText(t).width; x.fillStyle = 'rgba(10,14,30,0.7)'; x.fillRect(8, y - 17, w + 10, 23); x.fillStyle = '#fff'; x.fillText(t, 13, y); };
            lab(`${this.visit ? `🏘 ${this.visit.name}さんの ${this.townName()}　` : ''}${this.isNight() ? '🌙' : '☀'} ${st.day}日目　👥 ${st.ppl.filter(q => !q.down).length}`, 26);
            if (W0.hint > 0) { x.globalAlpha = Math.min(1, W0.hint); lab('人を 押すと ついて いく', 52); x.globalAlpha = 1; }
            if (!f || f.down) return;
            const [sx, sy] = this.toScreen(f.x, f.y), r = S * 0.3, cat = this.jobCat(f.job), N0 = JOBN[f.sleeping ? (f.shelter ? 'home' : 'rest') : cat] || JOBN.idle;
            x.strokeStyle = '#ffe07a'; x.lineWidth = 2; x.beginPath(); x.ellipse(sx, sy + r * 1.1, r * 1.5, r * 0.6, 0, 0, Math.PI * 2); x.stroke();
            const l1 = `${f.name}・${sqName(f.sq || 0)}`, l2 = `${N0[0]} ${N0[1]}`, fs = 14; x.font = `bold ${fs}px "DotGothic16", sans-serif`;
            const w = Math.max(x.measureText(l1).width, x.measureText(l2).width) + 18, h = fs * 2 + 22, bx = sx - w / 2, by = sy - r * 2.6 - h;
            x.fillStyle = 'rgba(250,246,236,0.95)'; x.strokeStyle = sqCol(f.sq || 0); x.lineWidth = 2.5; x.beginPath(); x.roundRect ? x.roundRect(bx, by, w, h, 8) : x.rect(bx, by, w, h); x.fill(); x.stroke();
            x.beginPath(); x.moveTo(sx - 5, by + h); x.lineTo(sx, by + h + 7); x.lineTo(sx + 5, by + h); x.fill();
            x.fillStyle = '#2a2418'; x.textAlign = 'center'; x.fillText(l1, sx, by + fs + 3); x.fillText(l2, sx, by + fs * 2 + 7);
            const mh = this.maxHp(f); x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(bx + 8, by + h - 8, w - 16, 4); x.fillStyle = '#5fbf6a'; x.fillRect(bx + 8, by + h - 8, (w - 16) * Math.max(0, f.hp / mh), 4);
        },
        // 👋 すれちがう ときに 手を ふる・🔥 夜は 旗の 横の たき火を かこんで すわる・🌧 雨の 日は 走る（2026-12-07）
        waves() {
            const st = this.st, g = new Map(), key = (x, y) => (x >> 1) + ',' + (y >> 1), mv = p => !p.down && !p.sleeping && ((p.path && p.path.length) || p.marW);
            for (const p of st.ppl) if (mv(p)) { const k = key(Math.floor(p.x), Math.floor(p.y)); (g.get(k) || g.set(k, []).get(k)).push(p); }
            for (const p of st.ppl) {
                if (!mv(p) || (p.wvCD || 0) > st.t + (st.day * 1000)) continue; const cx = Math.floor(p.x) >> 1, cy = Math.floor(p.y) >> 1;
                for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) for (const q of g.get((cx + dx) + ',' + (cy + dy)) || []) {
                    if (q === p || q.sq === p.sq || (q.wvCD || 0) > st.t + st.day * 1000 || Math.hypot(q.x - p.x, q.y - p.y) > 1.6) continue;
                    p.waveT = q.waveT = 1.2; p.wvCD = q.wvCD = st.t + st.day * 1000 + 15; return; // 1回に 1組
                }
            }
        },
        fireAt() {
            const st = this.st, c = this.core(); if (!c) return null; if (this._fire && this._fire.d === st.day && this._fire.n === st.blds.length) return this._fire;
            for (const [dx, dy] of [[0, 3], [1, 3], [-1, 3], [0, -3], [3, 0], [-3, 0], [2, 3], [-2, 3]]) { const x = c.x + dx, y = c.y + dy; if (inb(x, y) && this.walk(x, y) && !this.occ[idx(x, y)] && !st.obj[idx(x, y)]) return (this._fire = { d: st.day, n: st.blds.length, x, y }); }
            return (this._fire = { d: st.day, n: st.blds.length, x: c.x, y: c.y + 2 });
        },
        fireOn() { return this.isNight() && this.st.ppl.some(p => !p.down && p.job && p.job.k === 'camp' && !p.job.arm); },
        isRain() { const R0 = this.st.rain; return !!R0 && R0.d === this.st.day && this.st.t >= R0.a && this.st.t < R0.b; },
        drawFire(x, S, now) {
            const F = this.fireAt(); if (!F) return; const [sx, sy] = this.toScreen(F.x + 0.5, F.y + 0.6);
            x.strokeStyle = '#5a3a20'; x.lineWidth = Math.max(2, S * 0.12); x.lineCap = 'round'; x.beginPath(); x.moveTo(sx - S * 0.28, sy + S * 0.1); x.lineTo(sx + S * 0.28, sy - S * 0.04); x.moveTo(sx - S * 0.26, sy - S * 0.04); x.lineTo(sx + S * 0.3, sy + S * 0.1); x.stroke(); x.lineCap = 'butt';
            for (let i = 0; i < 3; i++) { const fl = 0.8 + 0.2 * Math.sin(now * 11 + i * 2), ox = (i - 1) * S * 0.1; x.fillStyle = i === 1 ? '#ffd36a' : '#ff8a2a'; x.beginPath(); x.ellipse(sx + ox, sy - S * 0.16 * fl, S * 0.1 * fl, S * 0.2 * fl, 0, 0, Math.PI * 2); x.fill(); }
        },
        drawRain(x, now) {
            x.fillStyle = 'rgba(40,60,90,0.16)'; x.fillRect(0, 0, this.W, this.H);
            const n = window.Gfx && Gfx.lv === 'low' ? 50 : 130; x.strokeStyle = 'rgba(200,220,255,0.45)'; x.lineWidth = 1.2; x.beginPath();
            for (let i = 0; i < n; i++) { const sx = ((i * 197.3 + now * 90) % (this.W + 40)) - 20, sy = ((i * 131.7 + now * 620) % (this.H + 40)) - 20; x.moveTo(sx, sy); x.lineTo(sx - 4, sy + 14); }
            x.stroke();
        },
        // 🐔 にわとり（絵だけ。昼は小屋の前を歩いてつつく・夜は小屋の中）
        drawHens(x, b, S, now) {
            if (this.isNight()) return;
            for (let i = 0; i < 3; i++) {
                const p = now * 0.22 + i * 2.1 + b.id, wx = b.x + 1 + Math.sin(p) * (1.1 + i * 0.25), wy = b.y + 2.1 + Math.sin(p * 1.7 + i) * 0.35, fc = Math.cos(p) < 0 ? -1 : 1, [hx, hy] = this.toScreen(wx, wy), r = S * 0.13, pk = Math.sin(now * 1.3 + i * 2) > 0.6, kx = hx + fc * r * 1.05, ky = hy - r * (pk ? -0.1 : 0.85);
                x.fillStyle = 'rgba(0,0,0,0.2)'; x.beginPath(); x.ellipse(hx, hy + r, r * 1.1, r * 0.4, 0, 0, Math.PI * 2); x.fill();
                x.fillStyle = i === 1 ? '#b87a4a' : '#f4efe6'; x.beginPath(); x.ellipse(hx, hy, r * 1.15, r * 0.85, 0, 0, Math.PI * 2); x.fill(); x.beginPath(); x.arc(kx, ky, r * 0.5, 0, Math.PI * 2); x.fill();
                x.fillStyle = '#d8483a'; x.beginPath(); x.arc(kx, ky - r * 0.5, r * 0.22, 0, Math.PI * 2); x.fill(); x.fillStyle = '#e8a03a'; x.beginPath(); x.moveTo(kx + fc * r * 0.4, ky - r * 0.1); x.lineTo(kx + fc * r * 0.85, ky + r * 0.08); x.lineTo(kx + fc * r * 0.4, ky + r * 0.2); x.fill();
            }
        },
        drawTrader(x, S, now) {
            const T = this.traderXY(); if (!T) return; const K = this._trK || (this._trK = { id: 1e9 + 7, name: '行商人', col: '#d8a878', role: 'auto', eq: {}, inv: {}, hp: 1e9, sq: 4 });
            K.x = T.x; K.y = T.y; K.face = T.mv && this.st.t > DAY / 2 ? -1 : 1; K.walkT = now; K.path = T.mv ? [[0, 0]] : null; K.working = false; K.job = null;
            const [sx, sy] = this.toScreen(T.x, T.y), bx = sx - K.face * S * 0.55; x.globalAlpha = Math.max(0.1, T.a); x.fillStyle = '#7a5a34'; x.strokeStyle = 'rgba(30,18,8,0.8)'; x.lineWidth = Math.max(1, S * 0.04);
            x.beginPath(); x.rect(bx - S * 0.28, sy - S * 0.35, S * 0.56, S * 0.6); x.fill(); x.stroke(); x.fillStyle = '#c8a050'; x.fillRect(bx - S * 0.28, sy - S * 0.14, S * 0.56, S * 0.07); x.fillStyle = '#a84a5a'; x.fillRect(bx - S * 0.32, sy - S * 0.46, S * 0.64, S * 0.14);
            this.drawP(x, K, S, now); x.globalAlpha = 1; if (!T.mv && S > 12) { x.font = `${Math.round(S * 0.5)}px "DotGothic16", sans-serif`; x.textAlign = 'center'; x.fillStyle = '#fff'; x.fillText('🛒', sx, sy - S * 0.95 + Math.sin(now * 2.5) * S * 0.06); }
        },
        // 🧢 班の 帽子（班長は てっぺんに 金の 玉・司令官は 金の 帽子）
        hat(x, p, sx, hy, hr, fc, lw) {
            const col = sqCol(p.sq == null ? 0 : p.sq), cy = hy - hr * 0.38;
            x.fillStyle = col; x.beginPath(); x.arc(sx, cy, hr * 0.84, Math.PI, 0); x.closePath(); x.fill(); if (lw) { x.strokeStyle = 'rgba(20,16,30,0.7)'; x.lineWidth = lw * 0.8; x.stroke(); }
            x.fillStyle = shadeC(col, -0.3); x.beginPath(); x.ellipse(sx + fc * hr * 0.5, cy, hr * 0.62, hr * 0.15, 0, 0, Math.PI * 2); x.fill();
            if (p.sq < 0 || (p.sq != null && this.leaderOf(p) === p)) { x.fillStyle = p.sq < 0 ? '#fff4c0' : '#f0d060'; x.beginPath(); x.arc(sx, cy - hr * 0.84, Math.max(1.2, hr * 0.2), 0, Math.PI * 2); x.fill(); }
        },
        // 📣 司令官（旗の 横）と 吹き出し・指図の 線
        drawCmdr(x, S, now) {
            const c = this.core(); if (!c) return;
            const K = this._cmdP || (this._cmdP = { id: 1e9 + 3, name: '司令官', col: '#e8c8a0', role: 'auto', eq: {}, inv: {}, hp: 1e9, face: 1, sq: -1 });
            K.x = c.x + 0.05; K.y = c.y + 0.85; K.working = !!this.say; K.job = null; K.path = null;
            const [fx, fy] = this.toScreen(c.x + 0.5, c.y + 0.2);
            if (this.cmdLines) for (const l of this.cmdLines) { if (l.t <= 0) continue; const [tx, ty] = this.toScreen(l.x, l.y); x.globalAlpha = Math.min(1, l.t / 0.6) * 0.8; x.strokeStyle = l.col; x.lineWidth = Math.max(1.5, S * 0.06); x.setLineDash([S * 0.25, S * 0.18]); x.lineDashOffset = -now * S; x.beginPath(); x.moveTo(fx, fy); x.lineTo(tx, ty); x.stroke(); x.setLineDash([]); x.beginPath(); x.arc(tx, ty, S * 0.3, 0, Math.PI * 2); x.stroke(); }
            x.globalAlpha = 1; this.drawP(x, K, S, now);
            if (this.say) {
                const [sx, sy] = this.toScreen(K.x, K.y), fs = Math.max(11, Math.min(18, S * 0.42)); x.font = `bold ${fs}px "DotGothic16", sans-serif`;
                const w = x.measureText(this.say.text).width + fs, h = fs * 1.6, bx = sx - w / 2, by = sy - S * 1.35 - h;
                x.globalAlpha = Math.min(1, this.say.t / 0.4); x.fillStyle = 'rgba(250,246,236,0.95)'; x.strokeStyle = this.say.col; x.lineWidth = 2.5;
                x.beginPath(); x.roundRect ? x.roundRect(bx, by, w, h, h / 3) : x.rect(bx, by, w, h); x.fill(); x.stroke();
                x.beginPath(); x.moveTo(sx - 5, by + h); x.lineTo(sx, by + h + 7); x.lineTo(sx + 5, by + h); x.fill();
                x.fillStyle = '#2a2418'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(this.say.text, sx, by + h / 2 + 1); x.textBaseline = 'alphabetic'; x.globalAlpha = 1;
            }
        },
        // ⚡ 人が たくさん 見えているときの かんたんな 絵（2026-12-06）: からだ・頭・かみ・目・道具の 線だけ（グラデーション・うで・足・袋を はぶく）
        drawPLite(x, p, S, now, sx, sy, r, swim) {
            const walking = (p.path && p.path.length) || p.marW, ph = (p.walkT || 0) * 10, bob = walking && !swim ? Math.abs(Math.sin(ph)) * r * 0.22 : 0, fc = p.face || 1, by = sy + r * 0.4 - bob, rc = ROLE_COL[p.role] || '#ccc';
            if (!swim) { x.fillStyle = 'rgba(0,0,0,0.25)'; x.beginPath(); x.ellipse(sx, sy + r * 1.1, r * 0.9, r * 0.35, 0, 0, Math.PI * 2); x.fill(); x.fillStyle = '#3a3246'; const lg = walking ? Math.sin(ph) * r * 0.2 : 0; x.fillRect(sx - r * 0.42 + lg, sy + r * 0.6, r * 0.3, r * 0.42); x.fillRect(sx + r * 0.12 - lg, sy + r * 0.6, r * 0.3, r * 0.42); }
            x.fillStyle = rc; x.strokeStyle = 'rgba(20,16,30,0.7)'; x.lineWidth = Math.max(1, S * 0.045);
            x.beginPath(); x.ellipse(sx, by, r * 0.62, r * 0.6, 0, 0, Math.PI * 2); x.fill(); x.stroke();
            const hy = sy - r * 0.5 - bob, hr = r * 0.6;
            x.fillStyle = p.hurt > 0 ? '#ff8080' : p.col; x.beginPath(); x.arc(sx, hy, hr, 0, Math.PI * 2); x.fill(); x.stroke();
            x.fillStyle = ['#3b2a1e', '#6b3f1f', '#1f1f2a', '#a8642a', '#d9a441', '#5a3a6a'][p.id % 6]; x.beginPath(); x.arc(sx, hy - hr * 0.08, hr * 1.02, Math.PI * 1.02, Math.PI * 1.98); x.fill();
            this.hat(x, p, sx, hy, hr, fc, 0);
            x.fillStyle = '#1b1b24'; x.fillRect(sx + fc * hr * 0.18 - hr * 0.1, hy, hr * 0.2, hr * 0.22); x.fillRect(sx + fc * hr * 0.56 - hr * 0.1, hy, hr * 0.2, hr * 0.22);
            if (p.working) { const a = Math.sin(now * 10) * 0.6, hx = sx + fc * r * 0.7, hy2 = by; x.strokeStyle = '#8a5a2b'; x.lineWidth = Math.max(1.5, S * 0.07); x.beginPath(); x.moveTo(hx, hy2); x.lineTo(hx + fc * r * 0.5 * Math.cos(a), hy2 - r * 0.7 + r * 0.3 * Math.sin(a)); x.stroke(); }
            const mh = this.maxHp(p); if (p.hp < mh) this.bar(x, sx - r, sy - r * 1.9, r * 2, p.hp / mh, '#7bed9f');
        },
        drawM(x, m, S) {
            const D = MON[m.k], [sx, sy] = this.toScreen(m.x, m.y), r = S * D.r, sq = 1 + Math.sin(m.anim) * 0.08;
            if (!D.fly) { x.fillStyle = 'rgba(0,0,0,0.3)'; x.beginPath(); x.ellipse(sx, sy + r * 0.8, r * 0.9, r * 0.3, 0, 0, Math.PI * 2); x.fill(); }
            const yy = D.fly ? sy - r * 0.8 + Math.sin(m.anim * 2) * r * 0.2 : sy;
            if (D.fly) { x.fillStyle = D.col; const wv = 0.25 + Math.abs(Math.sin(m.anim * 3)) * 0.3; x.beginPath(); x.ellipse(sx - r * 1.1, yy - r * 0.2, r * 0.9, r * wv, -0.4, 0, Math.PI * 2); x.ellipse(sx + r * 1.1, yy - r * 0.2, r * 0.9, r * wv, 0.4, 0, Math.PI * 2); x.fill(); }
            x.fillStyle = m.hitT > 0 ? '#ffffff' : D.col; x.beginPath(); x.ellipse(sx, yy, r * sq, r / sq, 0, 0, Math.PI * 2); x.fill(); x.strokeStyle = 'rgba(0,0,0,0.6)'; x.lineWidth = Math.max(1, S * 0.05); x.stroke();
            if (m.k === 'wolf') { x.fillStyle = D.col; x.beginPath(); x.moveTo(sx - r * 0.6, yy - r * 0.6); x.lineTo(sx - r * 0.35, yy - r * 1.25); x.lineTo(sx - r * 0.05, yy - r * 0.75); x.moveTo(sx + r * 0.6, yy - r * 0.6); x.lineTo(sx + r * 0.35, yy - r * 1.25); x.lineTo(sx + r * 0.05, yy - r * 0.75); x.fill(); }
            if (m.k === 'crow') { const f = m.face || 1; x.fillStyle = '#b8964a'; x.beginPath(); x.moveTo(sx + f * r * 0.7, yy - r * 0.1); x.lineTo(sx + f * r * 1.35, yy + r * 0.05); x.lineTo(sx + f * r * 0.7, yy + r * 0.25); x.closePath(); x.fill(); }
            if (m.k === 'digger') { x.strokeStyle = '#d8c8a8'; x.lineWidth = Math.max(1, S * 0.05); for (const s of [-1, 1]) { x.beginPath(); x.moveTo(sx + s * r * 0.5, yy + r * 0.5); x.lineTo(sx + s * r * 0.85, yy + r * 0.95); x.moveTo(sx + s * r * 0.35, yy + r * 0.6); x.lineTo(sx + s * r * 0.55, yy + r * 1.05); x.stroke(); } }
            if (m.k === 'turtle') { x.fillStyle = '#4a5a3e'; x.beginPath(); x.ellipse(sx, yy - r * 0.25, r * 0.95, r * 0.6, 0, Math.PI, Math.PI * 2); x.fill(); x.strokeStyle = 'rgba(200, 210, 170, 0.5)'; x.lineWidth = Math.max(1, S * 0.04); x.beginPath(); x.moveTo(sx - r * 0.5, yy - r * 0.3); x.lineTo(sx, yy - r * 0.75); x.lineTo(sx + r * 0.5, yy - r * 0.3); x.stroke(); }
            if (D.boss || m.k === 'troll') { x.fillStyle = D.boss ? '#ffd700' : '#c8c0a8'; x.beginPath(); x.moveTo(sx - r * 0.6, yy - r * 0.8); x.lineTo(sx - r * 0.4, yy - r * 1.4); x.lineTo(sx - r * 0.1, yy - r * 0.95); x.lineTo(sx + r * 0.1, yy - r * 1.5); x.lineTo(sx + r * 0.3, yy - r * 0.95); x.lineTo(sx + r * 0.6, yy - r * 1.4); x.lineTo(sx + r * 0.6, yy - r * 0.8); x.closePath(); x.fill(); }
            x.fillStyle = D.boss || m.k === 'golem' ? '#ffdd55' : '#fff'; const ex = (m.face || 1) * r * 0.15;
            x.beginPath(); x.arc(sx - r * 0.32 + ex, yy - r * 0.12, r * 0.2, 0, Math.PI * 2); x.arc(sx + r * 0.32 + ex, yy - r * 0.12, r * 0.2, 0, Math.PI * 2); x.fill();
            x.fillStyle = '#1b1b24'; x.beginPath(); x.arc(sx - r * 0.3 + ex * 1.5, yy - r * 0.1, r * 0.09, 0, Math.PI * 2); x.arc(sx + r * 0.34 + ex * 1.5, yy - r * 0.1, r * 0.09, 0, Math.PI * 2); x.fill();
            if (m.hp < m.maxHp) this.bar(x, sx - r, yy - r * 1.6, r * 2, m.hp / m.maxHp, '#ff6b81');
        },
        darkness() { const t = this.st.t, DK = 0.62; let dark = 0; if (t > DAY - 12 && t < DAY) dark = (t - (DAY - 12)) / 12 * DK; else if (t >= DAY) dark = DK; if (t > DAY + NIGHT - 6) dark = DK * (DAY + NIGHT - t) / 6; return dark; },
        // 🌑 暗やみの敵は 見えない（2026-12-05）。光る建物・起きている人の 光の中だけ
        seenMon(m) {
            if (this.darkness() < 0.3) return true;
            const st = this.st, r = (MON[m.k] || {}).r || 0.3;
            for (const b of st.blds) { const D = B[b.type]; if (!D.light || !b.done) continue; const [w, h] = this.dims(b); if (Math.hypot(m.x - b.x - w / 2, m.y - b.y - h / 2) <= D.light * LIGHT_K * 0.85 + r) return true; }
            for (const p of st.ppl) if (!p.down && !p.sleeping && Math.hypot(m.x - p.x, m.y - p.y) <= PPL_LIGHT * 0.85 + r) return true;
            return false;
        },
        // 見える度 m.vis: 光の中は すぐ 1 へ・暗やみでは 1.2秒くらいで 0 へ
        fadeMon(m, dt) { const on = this.seenMon(m); if (m.vis === undefined) m.vis = on ? 1 : 0; m.vis = on ? Math.min(1, m.vis + dt * 5) : Math.max(0, m.vis - dt / 1.2); },
        drawNight(x, S) {
            const st = this.st, dark = this.darkness();
            if (dark <= 0.01) return;
            if (!this.lightCv) this.lightCv = document.createElement('canvas');
            const q = 4, L = this.lightCv, lw = Math.ceil(this.W / q), lh = Math.ceil(this.H / q); if (L.width !== lw || L.height !== lh) { L.width = lw; L.height = lh; }
            const lx = L.getContext('2d'); lx.globalCompositeOperation = 'source-over'; lx.clearRect(0, 0, lw, lh); lx.fillStyle = `rgba(8,12,40,${dark})`; lx.fillRect(0, 0, lw, lh);
            lx.globalCompositeOperation = 'destination-out';
            const light = (wx, wy, rr) => { const [sx, sy] = this.toScreen(wx, wy), R0 = rr * S / q; if (sx / q < -R0 || sy / q < -R0 || sx / q > lw + R0 || sy / q > lh + R0) return; const g = lx.createRadialGradient(sx / q, sy / q, 0, sx / q, sy / q, R0); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.6, 'rgba(0,0,0,0.7)'); g.addColorStop(1, 'rgba(0,0,0,0)'); lx.fillStyle = g; lx.beginPath(); lx.arc(sx / q, sy / q, R0, 0, Math.PI * 2); lx.fill(); };
            for (const b of st.blds) { const D = B[b.type]; if (D.light && b.done) { const [w, h] = this.dims(b); light(b.x + w / 2, b.y + h / 2, D.light * LIGHT_K); } }
            for (const p of st.ppl) if (!p.down && !p.sleeping) light(p.x, p.y, PPL_LIGHT);
            if (this.fireOn()) { const F = this.fireAt(); if (F) light(F.x + 0.5, F.y + 0.5, 4 * LIGHT_K); } // 🔥 たき火の 明かり
            lx.globalCompositeOperation = 'source-over';
            x.drawImage(L, 0, 0, this.W, this.H);
        },

        // ---------------- 🖐 さわる ----------------
        bindInput() {
            const cv = this.el.cv, P = new Map();
            let down = null, pinch = null;
            const pos = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
            const tileAt = (sx, sy) => { const [wx, wy] = this.toWorld(sx, sy); return [Math.floor(wx), Math.floor(wy)]; };
            const paint = () => !!(this.tool && B[this.tool]); // 2026-12-06: どの 建物も ドラッグで 一気に おける
            const area = () => this.tool === 'up' || this.tool === 'del' || this.tool === 'bp'; // ⬆🗑 ドラッグで囲むと、まとめて（2026-12-04）
            cv.addEventListener('pointerdown', e => {
                try { cv.setPointerCapture(e.pointerId); } catch (er) {} const [sx, sy] = pos(e); P.set(e.pointerId, [sx, sy]);
                if (P.size === 2) { const [a, b] = [...P.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), cx: (a[0] + b[0]) / 2, cy: (a[1] + b[1]) / 2 }; down = null; return; }
                down = { sx, sy, cam: { ...this.cam }, moved: false, btn: e.button, painted: new Set(), box: e.button === 0 && ((!this.tool && (this.boxMode || e.shiftKey)) || area()) };
                if (!this.tool && e.button === 0 && !down.box) { const d0 = down; d0.lp = setTimeout(() => { if (down !== d0 || d0.moved) return; const [wx, wy] = this.toWorld(sx, sy), mh = this.monAt(wx, wy); if (mh) { d0.lpDone = true; this.sendTo(mh.m, true); } }, 450); } // ⚔ 敵を長押し → 全員
                this._addKey = e.shiftKey || e.ctrlKey || e.metaKey;
                if (paint() && e.button === 0) { const [tx, ty] = tileAt(sx, sy); this.tryPlace(tx, ty, down.painted); }
            });
            cv.addEventListener('pointermove', e => {
                const [sx, sy] = pos(e); if (P.has(e.pointerId)) P.set(e.pointerId, [sx, sy]);
                this.hover = tileAt(sx, sy);
                if (pinch && P.size >= 2) { const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; this.zoomAt(pinch.cx, pinch.cy, this.cam.z * d / pinch.d); this.cam.x -= (mx - pinch.cx) / (this.cam.z * TS); this.cam.y -= (my - pinch.cy) / (this.cam.z * TS); pinch.cx = mx; pinch.cy = my; pinch.d = d; this.clampCam(); return; }
                if (!down) return;
                if (Math.hypot(sx - down.sx, sy - down.sy) > 6) down.moved = true;
                if (down.box) { this.boxRect = [down.sx, down.sy, sx, sy]; return; }
                if (paint() && down.btn === 0) { const [tx, ty] = tileAt(sx, sy); this.tryPlace(tx, ty, down.painted); return; }
                if (down.moved && this.watch) { this.watch.manual = 5; this.watch.f = 0; } // 👀 自分で 動かしたら しばらく そのまま
                if (down.moved) { this.cam.x = down.cam.x - (sx - down.sx) / (this.cam.z * TS); this.cam.y = down.cam.y - (sy - down.sy) / (this.cam.z * TS); this.clampCam(); }
            });
            const up = e => { P.delete(e.pointerId); if (P.size < 2) pinch = null; if (!down) return; const d = down; down = null; this.boxRect = null; const [sx, sy] = pos(e); clearTimeout(d.lp); if (d.lpDone) return;
                if (d.box && d.moved && area()) { this.areaTool([d.sx, d.sy], [sx, sy]); return; }
                if (d.box && d.moved) { this.boxSelect([d.sx, d.sy], [sx, sy], e.shiftKey && !this.boxMode); if (this.boxMode) this.setBoxMode(false); return; }
                if (d.moved || d.painted.size) return; this.tap(sx, sy); };
            cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', e => { P.delete(e.pointerId); if (down) clearTimeout(down.lp); down = null; pinch = null; });
            cv.addEventListener('pointerleave', () => { this.hover = null; });
            cv.addEventListener('wheel', e => { e.preventDefault(); const [sx, sy] = pos(e); this.zoomAt(sx, sy, this.cam.z * (e.deltaY < 0 ? 1.12 : 1 / 1.12)); }, { passive: false });
            cv.addEventListener('contextmenu', e => e.preventDefault());
            window.addEventListener('keydown', e => {
                if (!this.isOpen() || !this.el.dialog.hidden) return;
                if (document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
                const k = e.key, step = 4 / this.cam.z;
                if (k === 'ArrowLeft' || k === 'a' || k === 'A') this.cam.x -= step; else if (k === 'ArrowRight' || k === 'd' || k === 'D') this.cam.x += step;
                else if (k === 'ArrowUp' || k === 'w' || k === 'W') this.cam.y -= step; else if (k === 'ArrowDown' || k === 's' || k === 'S') this.cam.y += step;
                else if (k === '+' || k === '=') this.zoomAt(this.W / 2, this.H / 2, this.cam.z * 1.15); else if (k === '-') this.zoomAt(this.W / 2, this.H / 2, this.cam.z / 1.15);
                else if (k === ' ') this.setSpeed(this.speed ? 0 : 1); else if (k === 'Escape' && this.watch) this.toggleWatch(false); else if (k === 'Escape') { this.setTool(null); this.sel = null; this.tab = null; this.renderPanel(); }
                else return;
                e.preventDefault(); this.clampCam();
            });
        },
        zoomAt(sx, sy, nz) { const [wx, wy] = this.toWorld(sx, sy); nz = Math.max(0.5, Math.min(4, nz)); this.cam.z = nz; this.cam.x = wx - (sx - this.W / 2) / (nz * TS); this.cam.y = wy - (sy - this.H / 2) / (nz * TS); this.clampCam(); },
        clampCam() { this.cam.x = Math.max(0, Math.min(N, this.cam.x)); this.cam.y = Math.max(0, Math.min(N, this.cam.y)); },
        tryPlace(tx, ty, painted) {
            const k = tx + ',' + ty; if (painted && painted.has(k)) return; if (painted) painted.add(k);
            const many = painted && painted.size > 1;
            if (B[this.tool] && !many) { const sb = this.bAt(tx, ty); if (sb && !sb.done) { this.askCancel(sb); return; } } // 🔨 建てるものを持ったまま、建築予定地を押した
            if (this.tool === 'del') { const b = this.bAt(tx, ty); if (b && b.type !== 'core') this.remove(b); return; }
            if (this.tool === 'bp') { if (!many) this.flash('📐 ドラッグで 建物を 囲む'); return; }
            if (this.tool === 'up') { const b = this.bAt(tx, ty); if (b) { const why = this.startUpgrade(b); if (why && !many) this.flash(why); else if (!why && !B[b.type].up && !many) this.flash('これ以上グレードアップできない'); } return; }
            const why = this.place(this.tool, tx, ty); if (!why && !B[this.tool].coin) this.learnPlace(this.tool, tx, ty); // 🧠 建てた形を おぼえる
            if (why && !many) this.flash(why);
        },
        tap(sx, sy) {
            const st = this.st, [wx, wy] = this.toWorld(sx, sy), tx = Math.floor(wx), ty = Math.floor(wy);
            if (this.watch) { let best = null; for (const q of st.ppl) { if (q.down || this.safe(q)) continue; const d = Math.hypot(q.x - wx, q.y - 0.25 - wy); if (d < 0.9 && (!best || d < best.d)) best = { q, d }; } this.watch.f = best ? best.q.id : 0; this.watch.manual = 0; this.watch.t = 0; return; } // 👀 人を 押すと ついて いく
            const T = this.tool;
            if (T && T.startsWith('cmd-') && this.toolArg.pids) { this.mark(tx, ty, T === 'cmd-gather' ? '⛏' : '📍'); this.orderMany(T, tx, ty); return; }
            if (T && T.startsWith('cmd-')) {
                const p = st.ppl.find(q => q.id === this.toolArg.pid); if (!p) { this.setTool(null); return; }
                if (T !== 'cmd-haul') this.mark(tx, ty, T === 'cmd-gather' ? '⛏' : '📍');
                if (T === 'cmd-move') { if (!this.walk(tx, ty)) { this.flash('そこには立てない'); return; } this.order(p, this.toolArg.stay ? { k: 'move', x: tx, y: ty, stay: true } : { k: 'move', x: tx, y: ty }); this.flash(this.toolArg.stay ? `📍 ${p.name}: そこで待つ（「🔁 自動」で仕事にもどる）` : `📍 ${p.name}: そこへ行く（着いたら仕事にもどる）`); }
                else if (T === 'cmd-gather') { const o = inb(tx, ty) && st.obj[idx(tx, ty)], D = NODE[o]; if (!D) { this.flash('木・しげみ・岩を押してね'); return; } if (!this.canHit(p, o)) { this.flash(`${D.name}は、もっと強いつるはしがいる`); return; } this.order(p, { k: 'gather', i: idx(tx, ty) }); this.flash(`⛏ ${p.name}: ${D.name}をとる`); }
                else if (T === 'cmd-haul') { const b = this.bAt(tx, ty); if (!b || !b.inv || !b.done) { this.flash('しまう場所（旗・収納箱）を押してね'); return; } this.order(p, { k: 'haul', item: this.toolArg.item, n: this.toolArg.n, to: b.id }); this.flash(`📦 ${p.name}: ${I[this.toolArg.item].n}を${B[b.type].name}へ運ぶ`); }
                this.setTool(null); this._pk = ''; this.renderPanel(); return;
            }
            if (T === 'guardat') { if (!this.walk(tx, ty)) { this.flash('そこには立てない'); return; } st.guardAt = { x: tx, y: ty }; this.mark(tx, ty, '🛡'); this.flash('🛡 夜は 戦える人が ここで守る'); snd('click', { gap: 0 }); this.setTool(null); this._nk = ''; this.renderNight(); return; }
            if (T === 'belt') { const a = this.bmap.get(this.toolArg.from), b = this.bAt(tx, ty); if (!b) { this.flash('運ぶ先の建物を押してね'); return; } const why = this.makeBelt(a, b); if (why) { this.flash(why); snd('error'); return; } const L = this.belts()[this.belts().length - 1]; this.flash(`🏭 ${this.beltName(L)}　${I[L.item].ic}${I[L.item].n}を運ぶ`); snd('click', { gap: 0 }); this.setTool(null); this.sel = { b: b.id }; this.tab = 'sel'; this._pk = ''; this.renderPanel(); return; }
            if (T) { this.tryPlace(tx, ty); this.renderPanel(); return; }
            { const Q = this.traderXY(); if (Q && !Q.mv && Math.hypot(Q.x - wx, Q.y - wy) < 0.9) { this.openTrader(); return; } } // 🛒
            const hitR = Math.max(0.6, 22 / (this.cam.z * TS)), mh = this.monAt(wx, wy);
            if (mh) { const pn = st.ppl.filter(q => !this.safe(q)).map(q => Math.hypot(q.x - wx, q.y + 0.1 - wy)).filter(d => d < hitR).sort((a, b) => a - b)[0]; if (!(pn < mh.d)) { this.sendTo(mh.m, false); return; } } // ⚔ 敵を押す → 1人ずつ 向かう
            const p = st.ppl.filter(q => Math.hypot(q.x - wx, q.y + 0.1 - wy) < hitR && !this.safe(q)).sort((a, b) => Math.hypot(a.x - wx, a.y - wy) - Math.hypot(b.x - wx, b.y - wy))[0];
            if (p && this._addKey && this.selList().length) { const ids = this.selList().map(q => q.id), has = ids.includes(p.id), next = has ? ids.filter(id => id !== p.id) : ids.concat(p.id); this.sel = next.length > 1 ? { ps: next } : next.length ? { p: next[0] } : null; this.tab = this.sel ? 'sel' : null; this._pk = ''; this.renderPanel(); return; } // Shift/Ctrl で足す・はずす
            if (p && this.sel && this.sel.p === p.id && this.tab === 'sel') { this.sel = null; this.tab = null; this.renderPanel(); return; } // 選んでいる人をもう一度押すと、選ぶのをやめる
            if (p) { this.sel = { p: p.id }; this.tab = 'sel'; this._haulPick = null; this._eqSlot = null; this.renderPanel(); return; }
            // 👆 人を選んでいるときは、押したところで指示（🌲木・🪨岩 → とる／地面 → 行く）
            if (this.selList().length && !this.bAt(tx, ty) && this.quickOrder(tx, ty)) return;
            const b = this.bAt(tx, ty);
            if (b && !b.done) { this.askCancel(b); return; } // 🔨 建築予定地 → やめる？
            if (b && this.selList().length && b.hp < b.maxHp) { if (this.callRepair(b, this.selList())) { this._pk = ''; this.renderPanel(); } return; } // 🔧 人を選んで、きずついた建物を押す → なおす
            if (b) { this.sel = { b: b.id }; this.tab = 'sel'; this.renderPanel(); return; }
            const q = st.piles.find(x => Math.hypot(x.x - wx, x.y - wy) < 0.6);
            if (q) { this.flash(`👜 おちているもの: ${Object.keys(q.inv).map(k => I[k].ic + q.inv[k]).join(' ')}（運搬・おまかせの人がひろう）`); return; }
            if (inb(tx, ty)) { const o = st.obj[idx(tx, ty)]; if (NODE[o] || CLEARABLE.has(o)) { this.callHelper(tx, ty); return; } if (REMNANT[o]) { this.flash(`${REMNANT[o]}（何日かでもとにもどる）`); return; } }
            this.sel = null; if (this.tab === 'sel') this.tab = null; this.renderPanel();
        },
        // 👆 選んでいる人に、押したところで指示（道具のボタンを押さなくてよい）。指示できたら true
        quickOrder(tx, ty) {
            const st = this.st, list = this.selList().filter(p => !p.down); if (!list.length || !inb(tx, ty)) return false;
            const o = st.obj[idx(tx, ty)], D = NODE[o];
            if (CLEARABLE.has(o)) { const p = this.callHelper(tx, ty, list); if (p) { this._pk = ''; this.renderPanel(); } return true; } // 🧹 選んでいる人のうち、いちばん近い人がかたづける
            let T = D ? 'cmd-gather' : this.walk(tx, ty) ? 'cmd-move' : null;
            if (!T) { this.flash('そこには立てない'); return true; }
            this.mark(tx, ty, T === 'cmd-gather' ? '⛏' : '📍');
            if (list.length > 1) { this.toolArg = { pids: list.map(p => p.id) }; const keep = this.sel; this.orderMany(T, tx, ty); this.sel = keep; this.tab = 'sel'; this._pk = ''; this.renderPanel(); return true; }
            const p = list[0];
            if (T === 'cmd-gather') { if (!this.canHit(p, o)) { this.flash(`${D.name}は、もっと強いつるはしがいる`); return true; } this.order(p, { k: 'gather', i: idx(tx, ty) }); this.flash(`⛏ ${p.name}: ${D.name}をとる`); }
            else { this.order(p, { k: 'move', x: tx, y: ty }); this.flash(`📍 ${p.name}: そこへ行く（着いたら仕事にもどる）`); }
            snd('click', { gap: 0 }); this._pk = ''; this.renderPanel(); return true;
        },
        // 👆 木・岩などを押した → 近くの、とれる人が来る／切り株などを押した → 近くの人がかたづけに来る（list: この中からえらぶ）
        callHelper(tx, ty, list) {
            const st = this.st, i = idx(tx, ty), o = st.obj[i], D = NODE[o], clear = CLEARABLE.has(o);
            if (!D && !clear) return null;
            const busy = q => q.job && (q.job.k === 'fight' || q.job.k === 'sleep');
            const cand = (list || st.ppl).filter(q => !q.down && !q.sleeping && !busy(q) && (clear || this.canHit(q, o)));
            const info = D ? `のこり ${st.amt[i]} / ${D.hp}・${D.tool === 'pick' ? '⛏ つるはし' + (D.tier ? `（${['', '', '石', '鉄', '鋼'][D.tier]}以上）` : '') : '🪓 斧'}でとる` : '';
            if (!cand.length) { this.flash(D ? `${D.ic} ${D.name}（${info}）: とれる人がいない${D.tier ? '（もっと強いつるはしがいる）' : ''}` : '🧹 かたづけられる人がいない'); return null; }
            // 近い人（指示を受けていない人をさきに）
            const score = q => Math.hypot(q.x - tx - 0.5, q.y - ty - 0.5) + (q.cmd ? 30 : 0);
            const p = cand.sort((a, b) => score(a) - score(b))[0];
            this.mark(tx, ty, clear ? '🧹' : '⛏');
            if (clear) { this.order(p, { k: 'clear', i }); this.flash(`🧹 ${p.name}が ${REMNANT[o]}を かたづけに来る（かたづけると、もうもどらない）`); }
            else { this.order(p, { k: 'gather', i }); this.flash(`⛏ ${p.name}が ${D.ic}${D.name}を とりに来る（${info}）`); }
            snd('click', { gap: 0 }); return p;
        },
        // 🔧 きずついた建物をなおす人を呼ぶ（list: この中からえらぶ。いないときは近くの人）
        callRepair(b, list) {
            const D = B[b.type];
            if (!b.done || b.hp >= b.maxHp) { this.flash(`${D.ic} ${D.name}は きずついていない`); return null; }
            if (!this.access(b).size) { this.flash('⚠ となりに立てるマスがないので、なおせない'); return null; }
            const busy = q => q.job && (q.job.k === 'fight' || q.job.k === 'sleep');
            const cand = (list || this.st.ppl).filter(q => !q.down && !q.sleeping && !busy(q));
            if (!cand.length) { this.flash('🔧 なおせる人がいない'); return null; }
            const cx = b.x + this.dims(b)[0] / 2, cy = b.y + this.dims(b)[1] / 2, score = q => Math.hypot(q.x - cx, q.y - cy) + (q.cmd ? 30 : 0);
            const p = cand.sort((a, c) => score(a) - score(c))[0];
            this.order(p, { k: 'repair', b: b.id, x: b.x, y: b.y }); this.mark(b.x, b.y, '🔧');
            this.flash(`🔧 ${p.name}が ${D.ic}${D.name}を なおしに来る（HP ${Math.ceil(b.hp)} / ${b.maxHp}）`); snd('click', { gap: 0 }); return p;
        },
        // 押したところに、少しの間しるしを出す
        mark(tx, ty, ic) { this._mark = { x: tx + 0.5, y: ty + 0.5, ic, at: performance.now() }; },
        // 👥 みんなへの指示: 📍 移動は近くのマスにちらばる・⛏ とるのは、押したものと同じ種類の近いものを分ける
        orderMany(T, tx, ty) {
            const st = this.st, list = this.toolArg.pids.map(id => st.ppl.find(q => q.id === id)).filter(Boolean);
            if (T === 'cmd-move') {
                if (!this.walk(tx, ty)) { this.flash('そこには立てない'); return; }
                const spots = [], seen = new Set([idx(tx, ty)]), qu = [[tx, ty]];
                while (qu.length && spots.length < list.length) { const [x, y] = qu.shift(); spots.push([x, y]); for (const [dx, dy] of DIRS.slice(0, 4)) { const nx = x + dx, ny = y + dy, i = idx(nx, ny); if (inb(nx, ny) && !seen.has(i) && this.walk(nx, ny)) { seen.add(i); qu.push([nx, ny]); } } }
                list.forEach((p, k) => { const [x, y] = spots[k % spots.length]; this.order(p, { k: 'move', x, y }); });
                this.flash(`📍 ${list.length}人がそこへ行く`);
            } else if (T === 'cmd-gather') {
                const o = inb(tx, ty) && st.obj[idx(tx, ty)], D = NODE[o]; if (!D) { this.flash('木・しげみ・岩・鉱脈を押してね'); return; }
                const cand = []; for (let y = ty - 7; y <= ty + 7; y++) for (let x = tx - 7; x <= tx + 7; x++) if (inb(x, y) && st.obj[idx(x, y)] === o) cand.push([idx(x, y), Math.hypot(x - tx, y - ty)]);
                cand.sort((a, b) => a[1] - b[1]);
                let n = 0; list.forEach((p, k) => { if (!this.canHit(p, o)) return; this.order(p, { k: 'gather', i: cand[k % cand.length][0] }); n++; });
                this.flash(n ? `⛏ ${n}人で${D.name}をとる` : `${D.name}は、もっと強いつるはしがいる`);
            }
            this.setTool(null); this._pk = ''; this.renderPanel();
        },
        // ⬆🗑 囲んだ中の建物を、まとめてグレードアップ・こわす（こわすときは たしかめる）
        areaTool(a, b) {
            const [x0, y0] = this.toWorld(Math.min(a[0], b[0]), Math.min(a[1], b[1])), [x1, y1] = this.toWorld(Math.max(a[0], b[0]), Math.max(a[1], b[1]));
            const list = this.st.blds.filter(q => { if (q.type === 'core') return false; const [w, h] = this.dims(q); return q.x + w > x0 && q.x < x1 && q.y + h > y0 && q.y < y1; });
            if (!list.length) { this.flash('囲んだ中に建物がない'); return; }
            if (this.tool === 'bp') { this.makeBp(list); return; }
            if (this.tool === 'up') {
                let n = 0, why = ''; list.forEach(q => { if (q.up) return; const w = this.startUpgrade(q); if (q.up) n++; else if (w) why = w; });
                this.flash(n ? `⬆ ${n}こ グレードアップを始めた${list.length - n ? `（できないもの ${list.length - n}こ）` : ''}` : why || 'グレードアップできる建物がない'); this.renderPanel(); return;
            }
            const cnt = {}; list.forEach(q => { cnt[q.type] = (cnt[q.type] || 0) + 1; });
            this.dialog(`🗑 ${list.length}こ の建物をこわす？`, Object.keys(cnt).map(k => `${B[k].ic}${B[k].name} ×${cnt[k]}`).join('　') + '\n（できている建物は材料の半分、建てているとちゅうの建物は運んだ材料が、その場に出る）', [
                ['🗑 まとめてこわす', () => { list.forEach(q => { if (this.st.blds.includes(q)) this.remove(q); }); this.flash(`🗑 ${list.length}こ こわした`); this.renderAll(); }],
                ['やめる', () => {}]
            ]);
        },
        // ⬚ 範囲の中の人を選ぶ
        boxSelect(a, b, add) {
            const [x0, y0] = this.toWorld(Math.min(a[0], b[0]), Math.min(a[1], b[1])), [x1, y1] = this.toWorld(Math.max(a[0], b[0]), Math.max(a[1], b[1]));
            const ids = this.st.ppl.filter(p => !this.safe(p) && p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1).map(p => p.id);
            const all = add ? [...new Set(this.selList().map(p => p.id).concat(ids))] : ids;
            if (!all.length) { this.flash('⬚ 範囲の中に人がいない'); return; }
            this.sel = all.length === 1 ? { p: all[0] } : { ps: all }; this.tab = 'sel'; this._haulPick = null; this._eqSlot = null; this._pk = ''; this.renderPanel();
            this.flash(`👥 ${all.length}人を選んだ`);
        },
        // 🔨 建築予定地を押した: やめる？（運んであった材料は、その場に出る）
        askCancel(b) {
            const D = B[b.type], got = Object.keys(b.got || {}).filter(k => b.got[k] > 0);
            this.dialog(`🔨 ${D.ic} ${D.name}の建築をやめる？`, got.length ? `運んであった材料（${got.map(k => I[k].ic + b.got[k]).join(' ')}）は、その場に出る（人がひろってしまう）。` : D.coin ? `💰${b.paid ? Math.floor(D.coin / 2) : D.coin}が戻る。` : 'まだ材料は運ばれていない。', [
                ['✕ 建てるのをやめる', () => { this.remove(b); if (this.sel && this.sel.b === b.id) { this.sel = null; if (this.tab === 'sel') this.tab = null; } this.flash(`🔨 ${D.name}の建築をやめた`); this.renderAll(); }],
                ['そのまま建てる', () => { if (!this.tool) { this.sel = { b: b.id }; this.tab = 'sel'; this.renderPanel(); } }]
            ]);
        },
        // 💾 保存したしるし（少しの間だけ）
        showSaved() { const e = this.el && this.el.root && this.el.root.querySelector('#cl-saved'); if (!e) return; e.textContent = '💾 保存した'; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); },
        flash(t) { const e = this.el.msg; if (!e) return; e.textContent = t; e.classList.remove('show'); void e.offsetWidth; e.classList.add('show'); },
        log(t) { this.flash(t); (this.logs = this.logs || []).unshift(t); this.logs.length = Math.min(this.logs.length, 30); },

        // ---------------- 🖥 画面 ----------------
        init() {
            const root = mk('div', 'mg-root cl-root'); root.id = 'cl-root'; root.hidden = true;
            root.innerHTML = `
                <div id="cl-top"><div class="cl-clock"><b id="cl-day"></b><i id="cl-tbar"><i></i></i></div><div id="cl-res"></div>
                    <div class="cl-topbtns"><button id="cl-perfb" title="重さ" hidden>📊</button><button id="cl-watch" title="見る">👀</button><button id="cl-spd" title="速さ（スペースで止める）"></button><button id="cl-tut" title="チュートリアル">🎓</button><button id="cl-help" title="遊び方">❓</button><button id="cl-exit" title="ホームへ">🚪</button></div></div>
                <div id="cl-view"><canvas id="cl-cv"></canvas><button id="cl-boxbtn" title="範囲選択（PCは Shift を押しながらドラッグでも）">⬚ 範囲選択</button><div id="cl-msg"></div><small id="cl-saved"></small><pre id="cl-perf" hidden></pre><div id="cl-night" hidden></div><div id="cl-toolbar" hidden></div><button id="cl-wexit" hidden>✕ もどる</button><button id="cl-wtown" hidden>🏘 ほかの 町</button></div>
                <div id="cl-panel" hidden></div>
                <div id="cl-bar"><button data-t="build">🔨<span>建てる</span></button><button data-t="ppl">👥<span>人</span></button><button data-t="store">📦<span>倉庫・売る</span></button><button data-t="prod">🔧<span>製造</span></button><button data-t="lab">🧪<span>研究</span></button><button data-t="brain">🧠<span>しつけ</span></button><button data-t="info">📊<span>記録</span></button></div>
                <div id="cl-dialog" class="mg-dialog" hidden><div class="bg-panel" id="cl-dialog-body"></div></div>`;
            document.body.appendChild(root);
            const $ = id => root.querySelector('#' + id);
            this.el = { night: $('cl-night'), perf: $('cl-perf'), perfb: $('cl-perfb'), root, cv: $('cl-cv'), view: $('cl-view'), day: $('cl-day'), tbar: root.querySelector('#cl-tbar i'), res: $('cl-res'), spd: $('cl-spd'), msg: $('cl-msg'), panel: $('cl-panel'), bar: $('cl-bar'), tb: $('cl-toolbar'), dialog: $('cl-dialog'), dbody: $('cl-dialog-body') };
            $('cl-exit').onclick = () => this.close();
            // 💾 ほかのタブ・アプリに行ったとき、ページを閉じる・読みこみ直すときも保存（アカウントに送る前に保存したいので capture で先に）
            const bye = () => { if (this.raf && this.st) this.save(); };
            window.addEventListener('visibilitychange', () => { if (document.hidden) bye(); }, true);
            window.addEventListener('pagehide', bye, true); window.addEventListener('beforeunload', bye, true);
            $('cl-boxbtn').onclick = () => this.setBoxMode(!this.boxMode);
            $('cl-help').onclick = () => this.help();
            $('cl-perfb').onclick = () => this.perfTog();
            $('cl-tut').onclick = () => this.tutorial();
            $('cl-spd').onclick = () => this.setSpeed(this.speed >= 3 ? 0 : this.speed + 1);
            $('cl-watch').onclick = () => this.toggleWatch(true); $('cl-wexit').onclick = () => this.toggleWatch(false); $('cl-wtown').onclick = () => this.askTowns();
            this.el.bar.onclick = e => { const b = e.target.closest('button'); if (!b) return; this.tab = this.tab === b.dataset.t ? null : b.dataset.t; this.sel = null; if (this.tab !== 'build') this.setTool(null); this.renderPanel(); this.renderTop(); snd('click', { gap: 0 }); };
            this.bindInput();
            window.addEventListener('resize', () => { if (this.isOpen()) this.layout(); });
            try { new ResizeObserver(() => { if (this.isOpen()) this.layout(); }).observe(this.el.view); } catch (e) {}
        },
        open(fresh) {
            if (!this.el.root) this.init();
            if (window.closeOtherGames) closeOtherGames(this);
            this.el.root.hidden = false;
            if (fresh || !this.load()) {
                let old = false; try { const o = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); old = !!(o && o.v !== VER); } catch (e) {}
                this.newGame(); if (!fresh) this.intro(old);
            }
            this.speed = 1; this.tool = null; this.tab = null; this.sel = null; this.W = 0;
            this.layout(); this.renderAll();
            cancelAnimationFrame(this.raf); this.last = performance.now(); this._saveT = 0;
            const loop = now => {
                this.raf = requestAnimationFrame(loop); const rdt = Math.max(0, Math.min(0.1, (now - this.last) / 1000)); this.last = now; // 🐛 2026-12-05: 最初の1回は時間がマイナスになることがあり、建物が赤く光ったままになっていた（止めているとき）
                const pt0 = performance.now(); if (this.st && !this.st.over && this.speed > 0 && this.el.dialog.hidden) { for (let i = 0; i < this.speed; i++) this.update(rdt); } if (this.perfOn) this.perfAdd('u', performance.now() - pt0);
                if (this.watch && this.st) this.watchCam(rdt); // 👀
                this.coreHit = Math.max(0, (this.coreHit || 0) - rdt);
                if (this.st) this.st.ppl.forEach(p => { p.hurt = Math.max(0, (p.hurt || 0) - rdt); });
                if (!window.Gfx || Gfx.drawNow(this)) { const pt1 = performance.now(); this.draw(); if (this.perfOn) { this.perfAdd('d', performance.now() - pt1); this._perf.fd++; } } // ⚡ 画質 低は 1秒に 30回
                if (this.perfOn) this.perfTick();
                if ((this._uiT = (this._uiT || 0) + rdt) > 0.3) { this._uiT = 0; this.renderTop(); if (this.tab && this.tab !== 'build') this.renderPanel(true); }
                if ((this._saveT = (this._saveT || 0) + rdt) > AUTOSAVE) this.save(); // 💾 オートセーブ
            };
            this.raf = requestAnimationFrame(loop);
        },
        close() { if (this.visit) this.toggleWatch(false); this.save(); cancelAnimationFrame(this.raf); this.raf = 0; if (this.el.root) this.el.root.hidden = true; this.setTool(null); if (window.Coach && Coach.isActive() && Coach.key === 'colony') Coach.stop(false); if (window.Hub && Hub.current === 'colony') Hub.renderRecords(); },
        setSpeed(s) { this.speed = s; this.renderTop(); },
        setBoxMode(on) { this.boxMode = !!on; if (on) this.setTool(null); const b = this.el.root && this.el.root.querySelector('#cl-boxbtn'); if (b) { b.classList.toggle('on', this.boxMode); b.textContent = this.boxMode ? '⬚ なぞって囲む（✕ やめる）' : '⬚ 範囲選択'; } },
        setTool(t, arg) {
            this.tool = t; this.toolArg = arg || null; const tb = this.el.tb; if (!tb) return;
            if (!t) { this._hk = null; this.renderHint(); return; } // null: かならず作り直す（'' だと「だれも選んでいない」と同じで、帯が消えなかった）
            this._hk = 'tool'; tb.hidden = false; tb.classList.remove('cl-hint'); tb.innerHTML = '';
            const txt = arg && arg.pids ? (t === 'cmd-move' ? `📍 ${arg.pids.length}人で行く場所を押してね` : `⛏ ${arg.pids.length}人でとるものを押してね（近くの同じものを分ける）`) : t === 'del' ? '🗑 こわす（押す・ドラッグで囲むと まとめて。材料の半分がその場に出る）' : t === 'up' ? '⬆ グレードアップ（押す・ドラッグで囲むと まとめて）' : t === 'cmd-move' ? (arg && arg.stay ? '📍 待つ場所を押してね（「🔁 自動」までそこにいる）' : '📍 行く場所を押してね（着いたら仕事にもどる）') : t === 'cmd-gather' ? '⛏ とる木・しげみ・岩を押してね' : t === 'cmd-haul' ? `📦 ${I[arg.item].ic}${I[arg.item].n}を運ぶ先（旗・収納箱）を押してね` : t === 'belt' ? '➡ 運ぶ先の建物を押してね' : t === 'guardat' ? '🛡 戦える人が夜に守る場所を押してね' : t === 'bp' ? '📐 設計図に する 建物を ドラッグで 囲む' : `${B[t].ic} ${B[t].name}（${fmtCost(B[t].cost)}）${B[t].paint ? '・なぞると続けて置ける' : ''}`;
            tb.append(mk('b', '', txt));
            const x = mk('button', '', '✋ やめる'); x.onclick = () => { this.setTool(null); this._pk = ''; this.renderPanel(); }; tb.appendChild(x);
        },
        // 👆 人を選んでいるときの帯: 押すとどうなるか・休憩・自動・選ぶのをやめる
        renderHint() {
            const tb = this.el.tb; if (!tb || this.tool) return;
            const list = this.st ? this.selList() : [], P0 = this.st && this.st.prop;
            const A0 = this.st && this.st.ask;
            const key = list.length ? list.map(p => p.id + ':' + (p.cmd ? p.cmd.k : '') + (p.sleeping ? 'z' : '')).join() : P0 ? `prop:${P0.q}:${P0.x}:${P0.y}` : A0 ? 'ask:' + A0.key : '';
            if (key === this._hk) return; this._hk = key;
            if (!list.length && !P0 && A0) { // 🙋 して いい？
                const who = this.st.ppl.find(p => p.id === A0.by);
                tb.hidden = false; tb.innerHTML = ''; tb.classList.add('cl-hint'); tb.dataset.prop = '1';
                tb.append(mk('b', '', `🙋 ${who ? who.name : ''}「${A0.text}」`));
                this.askBtns(tb, 'cl-hb ');
                return;
            }
            if (!list.length && P0) { // 🧠 建てて いい？
                const who = this.st.ppl.find(p => p.id === P0.by), q = this.tplOf(P0.q);
                tb.hidden = false; tb.innerHTML = ''; tb.classList.add('cl-hint'); tb.dataset.prop = '1';
                tb.append(mk('b', '', `🧠 ${who ? who.name : ''}「${q ? this.tplName(q) : ''}を ここに 建てて いい？」`));
                const pb = (txt, fn, cls) => { const b = mk('button', cls, txt); b.onclick = () => { fn(); snd('click', { gap: 0 }); }; tb.appendChild(b); return b; };
                pb('✅ いい', () => this.propAns(true), 'cl-hb cl-yes').dataset.ans = 'yes';
                pb('❌ だめ', () => this.propAns(false), 'cl-hb cl-no').dataset.ans = 'no';
                pb('♾ 聞かずに いい', () => this.propAns('always'), 'cl-hb cl-yes').dataset.ans = 'always';
                pb('🚫 もう しない', () => this.propAns('never'), 'cl-hb cl-no').dataset.ans = 'never';
                pb('📍 見る', () => { const [w, h] = q ? this.tplSize(q) : [1, 1]; this.cam.x = P0.x + w / 2; this.cam.y = P0.y + h / 2; this.clampCam(); }, 'cl-hb');
                return;
            }
            delete tb.dataset.prop;
            if (!list.length) { tb.hidden = true; tb.innerHTML = ''; return; }
            tb.hidden = false; tb.innerHTML = ''; tb.classList.add('cl-hint');
            tb.append(mk('b', '', `${list.length > 1 ? `👥 ${list.length}人` : `👤 ${list[0].name}`}：🌲🪨を押す → とる・地面を押す → 行く`));
            const btn = (txt, fn, cls, dis) => { const b = mk('button', cls || '', txt); b.disabled = !!dis; b.onclick = () => { fn(); snd('click', { gap: 0 }); this._hk = null; this._pk = ''; this.renderPanel(); }; tb.appendChild(b); return b; };
            btn('🛏 休憩', () => this.restMany(list), 'cl-hb', list.every(p => p.sleeping || p.down)).dataset.hint = 'rest';
            btn('🔁 自動', () => { list.forEach(p => this.order(p, null)); this.flash(`${list.length > 1 ? `👥 ${list.length}人` : list[0].name}: 役わりの仕事にもどる`); }, 'cl-hb', !list.some(p => p.cmd)).dataset.hint = 'auto';
            btn('✕', () => { this.sel = null; if (this.tab === 'sel') this.tab = null; }, '').title = '選ぶのをやめる';
        },
        askBtns(el, cls) {
            [['✅ いい', 'yes', 'cl-yes'], ['❌ だめ', 'no', 'cl-no'], ['♾ 聞かずに いい', 'always', 'cl-yes'], ['🚫 もう しない', 'never', 'cl-no']].forEach(([t, a, c]) => { const b = mk('button', cls + c, t); b.dataset.ans = a; b.onclick = () => { this.askAns(a); snd('click', { gap: 0 }); }; el.appendChild(b); });
        },
        // 🛏 休憩させる（いつでも）
        restMany(list) { let n = 0; list.forEach(p => { if (!p.down) { this.order(p, { k: 'sleep' }); n++; } }); this.flash(n === 1 ? `🛏 ${list.find(p => !p.down).name}: 休憩する（体力が満タンになったら仕事にもどる）` : `🛏 ${n}人が休憩する`); },
        renderAll() { this.renderTop(); this.renderPanel(); },
        renderTop() {
            const st = this.st; if (!st) return;
            const night = this.isNight(), left = night ? DAY + NIGHT - st.t : DAY - st.t;
            const t = `${night ? '🌙' : '☀'} ${st.day}日目 ${night ? '夜' : '昼'}（${night ? '朝' : '夜'}まで ${Math.ceil(left)}秒）`;
            if (this.el.day._t !== t) { this.el.day._t = t; this.el.day.textContent = t; }
            this.el.tbar.style.width = (night ? (st.t - DAY) / NIGHT : st.t / DAY) * 100 + '%'; this.el.tbar.parentElement.classList.toggle('night', night);
            const T = this.total(), [u, a] = this.totalCap();
            const r = `🚩${this.townName()} 💰${st.coin} 👥${st.ppl.filter(p => !p.down).length}/${st.ppl.length}${st.mons.length ? ` 👾${st.mons.length}` : ''} 📦${u}/${a}　${['wood', 'stone', 'fiber', 'coal', 'iron'].map(k => `${I[k].ic}${T[k] || 0}`).join(' ')}`;
            if (this.el.res._t !== r) { this.el.res._t = r; this.el.res.textContent = r; }
            const sp = this.speed ? `⏩ ×${this.speed}` : '⏸ 止まっている'; if (this.el.spd._t !== sp) { this.el.spd._t = sp; this.el.spd.textContent = sp; }
            this.el.bar.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.t === this.tab));
            this.renderNight();
            { const ad = !!(window.Debug && Debug.isAdmin && Debug.isAdmin()); if (this.el.perfb.hidden === ad) this.el.perfb.hidden = !ad; if (!ad && this.perfOn) this.perfTog(false); }
        },
        // ---------------- 🏭 運び道（2026-12-11「工場ゲーっぽく・人をベルトコンベヤーの代わりに」） ----------------
        //   建物 A → 建物 B に、決めた1人が 1つの物を 運びつづける。A は作る場所（できたもの）か しまう場所、B は作る場所（材料）か しまう場所
        //   B がいっぱい・材料がいらない間は 待つ → A のできたものが 8こ たまって A も止まる（流れが つまるのが 見える）。夜は休む
        belts() { return this.st.belts || (this.st.belts = []); },
        simNow() { const st = this.st; return st.day * (DAY + NIGHT) + st.t; },
        recOf(b) { return [b.loop, b.batch && b.batch.r].concat((b.q || []).map(q => q.r)).map(id => id && RC.find(x => x.id === id)).filter(Boolean); },
        gives(b) { const D = B[b.type], s = new Set(); if (D.prod) { this.recOf(b).forEach(r => Object.keys(r.out).forEach(k => s.add(k))); Object.keys(b.out || {}).forEach(k => { if (b.out[k] > 0) s.add(k); }); } else if (D.cap) Object.keys(b.inv || {}).forEach(k => { if (b.inv[k] > 0) s.add(k); }); return [...s]; },
        takes(b) { const D = B[b.type]; if (D.cap) return null; if (!D.prod) return []; const s = new Set(); this.recOf(b).forEach(r => Object.keys(r.in).forEach(k => s.add(k))); return [...s]; },
        beltItems(a, b) { const g = this.gives(a), t = this.takes(b); return t === null ? g : g.filter(k => t.includes(k)); },
        beltOut(b, k) { return (this.st.belts || []).some(L => L.a === b.id && L.item === k && L.p); },
        pickBeltMan(L, not) { const st = this.st, A = this.bmap.get(L.a); if (!A) return null; const c = st.ppl.filter(p => !p.down && !p.belt && p !== not && this.reach(p, A)); c.sort((p, q) => (this.hasRole(q, 'haul') - this.hasRole(p, 'haul')) || (Math.hypot(p.x - A.x, p.y - A.y) - Math.hypot(q.x - A.x, q.y - A.y))); return c[0] || null; },
        setBeltMan(L, p) { const st = this.st, old = st.ppl.find(q => q.id === L.p); if (old) { old.belt = 0; if (old.job && old.job.belt) { old.job = null; old.path = null; old.working = false; } } L.p = p ? p.id : 0; if (p) { p.belt = L.id; if (!p.cmd) { p.job = null; p.path = null; p.working = false; } } },
        makeBelt(a, b, item) {
            const st = this.st; if (!a || !b) return '建物を押してね'; if (a === b) return '同じ建物には つなげない';
            if (!a.done || !b.done) return 'できあがった建物どうしを つなげてね';
            if (!B[a.type].prod && !B[a.type].cap) return `${B[a.type].name}からは 運べない`;
            if (!B[b.type].prod && !B[b.type].cap) return `${B[b.type].name}には 運べない`;
            const it = item || this.beltItems(a, b)[0];
            if (!it) return B[b.type].prod && !this.takes(b).length ? `${B[b.type].name}で作る物を 先に決めてね` : B[a.type].prod && !this.gives(a).length ? `${B[a.type].name}で作る物を 先に決めてね` : `${B[a.type].name}から${B[b.type].name}へ 運べる物が ない`;
            if (this.belts().some(q => q.a === a.id && q.b === b.id && q.item === it)) return 'もう つながっている';
            if (this.belts().length >= BELT_MAX) return `運び道は ${BELT_MAX}本まで`;
            const L = { id: st.nextId++, a: a.id, b: b.id, item: it, p: 0, n: 0, h: [], st: 'none' }; this.belts().push(L); this.setBeltMan(L, this.pickBeltMan(L));
            this.ev(`🏭 ${B[a.type].name}から${B[b.type].name}へ 運び道`); return '';
        },
        delBelt(L) { this.setBeltMan(L, null); this.st.belts = this.belts().filter(q => q !== L); },
        beltGot(id, n) { const L = this.belts().find(q => q.id === id); if (!L) return; L.n += n; L.h.push([Math.round(this.simNow()), n]); this.st.stats.belt = (this.st.stats.belt || 0) + n; },
        beltRate(L) { const t = this.simNow() - 60; if (L.h.length && L.h[0][0] < t) L.h = L.h.filter(q => q[0] >= t); let n = 0; for (const q of L.h) n += q[1]; return n; },
        beltTick() { // 1秒ごと: こわれた建物の運び道を消す・運ぶ人がいなければ さがす
            const st = this.st; if (!st.belts || !st.belts.length) return;
            for (const L of st.belts.slice()) { if (!this.bmap.get(L.a) || !this.bmap.get(L.b)) { this.delBelt(L); continue; } const p = st.ppl.find(q => q.id === L.p); if (!p || p.belt !== L.id) { L.p = 0; this.setBeltMan(L, this.pickBeltMan(L)); } if (!L.p) L.st = 'none'; else if (this.isNight()) L.st = 'night'; }
            for (const p of st.ppl) if (p.belt && !st.belts.some(L => L.id === p.belt && L.p === p.id)) p.belt = 0;
        },
        beltJob(p) {
            const L = this.belts().find(q => q.id === p.belt); if (!L || L.p !== p.id) { p.belt = 0; return null; }
            const A = this.bmap.get(L.a), Bb = this.bmap.get(L.b); if (!A || !Bb || !A.done || !Bb.done) return null;
            const toStore = !!B[Bb.type].cap, fromOut = !!B[A.type].prod;
            let want; if (toStore) want = this.free(Bb); else { const s = this.sites().find(q => q.b === Bb && q.craft); want = s ? this.missing(s, L.item) : 0; }
            const have = p.inv[L.item] || 0;
            if (have > 0) { L.st = want > 0 ? 'run' : 'full'; return want > 0 ? { k: 'deliver', item: L.item, n: toStore ? have : Math.min(have, want), to: Bb.id, store: toStore, belt: L.id } : { k: 'bwait', b: Bb.id, belt: L.id }; }
            const av = fromOut ? this.availOut(A, L.item) : this.avail(A, L.item), n = Math.min(want, av, this.room(p));
            if (n > 0) { L.st = 'run'; return Object.assign({ k: 'fetch', item: L.item, n, from: A.id, to: Bb.id, belt: L.id }, fromOut ? { out: true } : {}, toStore ? { store: true } : {}); }
            L.st = want > 0 ? 'wait' : 'full';
            for (const b of [A, Bb]) if (B[b.type].prod && b.batch && this.ready({ need: RC.find(r => r.id === b.batch.r).in, got: b.batch.got }) && !this.reserved('c' + b.id, p) && this.reach(p, b)) return { k: 'craft', b: b.id, key: 'c' + b.id, belt: L.id }; // 🔨 待つ間に、そろった材料で作る
            return { k: 'bwait', b: want > 0 ? A.id : Bb.id, belt: L.id };
        },
        beltName(L) { const A = this.bmap.get(L.a), Bb = this.bmap.get(L.b); return `${A ? B[A.type].ic + B[A.type].name : '？'} → ${Bb ? B[Bb.type].ic + B[Bb.type].name : '？'}`; },
        BELT_ST: { run: '', wait: '⏳ 材料待ち', full: '📦 先がいっぱい', none: '👤 運ぶ人がいない', night: '🌙 夜は休み' },
        // 🔁 ずっと作る: 作る場所ごとに1つ。押すと つける・もう一度押すと やめる
        loopRow(bs) {
            const t = bs[0].type, lr = mk('div', 'cl-loop'); lr.appendChild(mk('b', '', '🔁 ずっと作る'));
            RC.filter(r => r.at === t && !(r.need && !this.done(r.need))).forEach(r => { const k = Object.keys(r.out)[0], on = bs.every(x => x.loop === r.id), c = mk('button', 'cl-chip' + (on ? ' on' : ''), `${I[k].ic}${I[k].n}`); c.dataset.loop = r.id; c.onclick = () => { bs.forEach(x => { x.loop = on ? null : r.id; }); this._pk = ''; this.renderPanel(); snd('click', { gap: 0 }); }; lr.appendChild(c); });
            return lr;
        },
        beltList(P, only) {
            const L0 = this.belts().filter(L => !only || L.a === only.id || L.b === only.id); if (!L0.length) return;
            const box = mk('div', 'cl-belts');
            L0.forEach(L => { const p = this.st.ppl.find(q => q.id === L.p), r = mk('div', 'cl-belt'); r.dataset.belt = L.id;
                r.appendChild(mk('b', '', `${this.beltName(L)}　${I[L.item].ic}${I[L.item].n}`)); r.appendChild(mk('small', '', `1分に ${this.beltRate(L)}こ・👤${p ? p.name : 'いない'}${this.BELT_ST[L.st] ? '・' + this.BELT_ST[L.st] : ''}`));
                const btns = mk('div', 'cl-qbtns'), A = this.bmap.get(L.a), Bb = this.bmap.get(L.b);
                const sw = mk('button', '', '👤 人をかえる'); sw.onclick = () => { const old = this.st.ppl.find(q => q.id === L.p), n = this.pickBeltMan(L, old); if (!n) { this.flash('ほかに 運べる人が いない'); return; } this.setBeltMan(L, n); this._pk = ''; this.renderPanel(); }; btns.appendChild(sw);
                const its = A && Bb ? this.beltItems(A, Bb).filter(k => k !== L.item && !this.belts().some(q => q !== L && q.a === L.a && q.b === L.b && q.item === k)) : [];
                if (its.length) { const ib = mk('button', '', `${I[its[0]].ic}${I[its[0]].n}にかえる`); ib.onclick = () => { L.item = its[0]; L.h = []; const w = this.st.ppl.find(q => q.id === L.p); if (w && w.job && w.job.belt) { w.job = null; w.path = null; } this._pk = ''; this.renderPanel(); }; btns.appendChild(ib); }
                const del = mk('button', 'bad', '✕ やめる'); del.dataset.del = '1'; del.onclick = () => { this.delBelt(L); this._pk = ''; this.renderPanel(); }; btns.appendChild(del);
                r.appendChild(btns); box.appendChild(r); });
            P.appendChild(box);
        },
        drawBelts(x, S, now) {
            const st = this.st, L0 = st.belts || [], pair = {}, pk = q => Math.min(q.a, q.b) + '-' + Math.max(q.a, q.b); L0.forEach(q => { (pair[pk(q)] = pair[pk(q)] || []).push(q); }); x.save();
            for (const q of L0) { const A = this.bmap.get(q.a), Bb = this.bmap.get(q.b); if (!A || !Bb) continue;
                const [aw, ah] = this.dims(A), [bw, bh] = this.dims(Bb); let [x0, y0] = this.toScreen(A.x + aw / 2, A.y + ah / 2), [x1, y1] = this.toScreen(Bb.x + bw / 2, Bb.y + bh / 2); const d0 = Math.hypot(x1 - x0, y1 - y0); if (d0 < 4) continue;
                { const G = pair[pk(q)], i = G.indexOf(q), o = (i - (G.length - 1) / 2) * S * 0.34 * (q.a < q.b ? 1 : -1), nx = -(y1 - y0) / d0, ny = (x1 - x0) / d0, ux0 = (x1 - x0) / d0, uy0 = (y1 - y0) / d0, ra = S * Math.min(aw, ah) * 0.42, rb = S * Math.min(bw, bh) * 0.42; x0 += nx * o + ux0 * ra; y0 += ny * o + uy0 * ra; x1 += nx * o - ux0 * rb; y1 += ny * o - uy0 * rb; }
                const d = Math.hypot(x1 - x0, y1 - y0); if (d < 4) continue;
                if (Math.max(x0, x1) < -40 || Math.min(x0, x1) > this.W + 40 || Math.max(y0, y1) < -40 || Math.min(y0, y1) > this.H + 40) continue;
                const ux = (x1 - x0) / d, uy = (y1 - y0) / d, run = q.st === 'run', col = run ? '#c8a46a' : '#7d7466';
                x.globalAlpha = 0.8; x.setLineDash([]); x.strokeStyle = '#2a2018'; x.lineWidth = Math.max(4, S * 0.26); x.lineCap = 'round'; x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y1); x.stroke();
                x.strokeStyle = col; x.lineWidth = Math.max(1.5, S * 0.1); x.setLineDash([S * 0.32, S * 0.3]); x.lineDashOffset = run ? -((now * S * 1.4) % (S * 0.62)) : 0; x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y1); x.stroke();
                x.setLineDash([]); const hx = x1 - ux * S * 0.2, hy = y1 - uy * S * 0.2, k = Math.max(5, S * 0.3); x.fillStyle = col; x.beginPath(); x.moveTo(hx + ux * k, hy + uy * k); x.lineTo(hx - ux * k * 0.4 - uy * k * 0.7, hy - uy * k * 0.4 + ux * k * 0.7); x.lineTo(hx - ux * k * 0.4 + uy * k * 0.7, hy - uy * k * 0.4 - ux * k * 0.7); x.closePath(); x.fill();
                if (S >= 14) { const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, fs = Math.max(10, Math.min(15, S * 0.42)) | 0, t = `${I[q.item].ic}${this.beltRate(q)}`; x.globalAlpha = 0.92; x.font = `${fs}px "DotGothic16", sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; const w = x.measureText(t).width + 8; x.fillStyle = 'rgba(20, 16, 12, 0.85)'; x.fillRect(mx - w / 2, my - fs * 0.7, w, fs * 1.4); x.fillStyle = q.st === 'run' ? '#f0e2c0' : '#a8a090'; x.fillText(t, mx, my + 1); }
            }
            // 🔁 ずっと作る場所の 止まっているわけ: ⏳ 材料待ち・📦 できたものが いっぱい
            if (S >= 12) for (const b of st.blds) { if (!b.loop || !b.done || !B[b.type].prod) continue; const r = b.batch && RC.find(z => z.id === b.batch.r), m = sum(b.out) >= 8 ? '📦' : r && !this.ready({ need: r.in, got: b.batch.got }) ? '⏳' : ''; if (!m) continue; const [w] = this.dims(b), [sx, sy] = this.toScreen(b.x + w - 0.1, b.y + 0.15); x.globalAlpha = 0.95; x.font = `${Math.max(10, S * 0.42) | 0}px "DotGothic16", sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(m, sx, sy); }
            x.restore();
        },
        // 🌙 今夜の知らせの欄（夜の FORE 秒前 〜 朝）: 方角ごとの敵・それぞれの弱いところ・戦える人の守る場所
        renderNight() {
            const st = this.st, el = this.el.night; if (!el || !st) return; const P = st.plan && st.plan.day === st.day ? st.plan : null, show = !!P && !this.visit && !this.watch;
            const key = show ? [P.day, st.guardAt ? st.guardAt.x + ',' + st.guardAt.y : '', this._nmin ? 1 : 0].join('|') : '-'; if (this._nk === key) return; this._nk = key; el.hidden = !show; if (!show) return; el.innerHTML = '';
            const hd = mk('button', 'cl-nhead', `🌙 今夜の知らせ・${P.q.length}体 ${this._nmin ? '▸' : '▾'}`); hd.onclick = () => { this._nmin = !this._nmin; this._nk = ''; this.renderNight(); }; el.appendChild(hd); if (this._nmin) return;
            this.nightText(P).forEach(t => el.appendChild(mk('div', 'cl-nrow', t)));
            [...new Set(P.q.map(q => q.k))].filter(k => ['bat', 'golem', 'crow', 'digger', 'turtle'].includes(k)).forEach(k => { const h = mk('small', 'cl-nhint', `${MON[k].ic}${MON[k].name}　${MON[k].hint || ''}`); h.dataset.mon = k; el.appendChild(h); });
            const g = mk('button', 'cl-nbtn', st.guardAt ? '🛡 守る場所をかえる' : '🛡 戦える人の守る場所を決める'); g.dataset.guard = '1'; g.onclick = () => { this.setTool('guardat'); snd('click', { gap: 0 }); }; el.appendChild(g);
            if (st.guardAt) { const r = mk('button', 'cl-nbtn', '🚩 旗のまわりで守る'); r.dataset.guard = 'core'; r.onclick = () => { st.guardAt = null; this._nk = ''; this.renderNight(); }; el.appendChild(r); }
        },
        // 地図: 来る方角の矢印と敵・守る場所・地中の あなほり
        drawNightPlan(x, S, now) {
            const st = this.st, c = this.core(), P = st.plan && st.plan.day === st.day ? st.plan : null; x.save(); x.textAlign = 'center'; x.textBaseline = 'middle';
            if (P && c && (!this.isNight() || st.spawnQ.length)) for (const d of P.dirs) {
                const R0 = 16, wx = Math.max(1, Math.min(N - 2, c.x + 0.5 + Math.cos(d.a) * R0)), wy = Math.max(1, Math.min(N - 2, c.y + 0.5 + Math.sin(d.a) * R0)); let [sx, sy] = this.toScreen(wx, wy); sx = Math.max(40, Math.min(this.W - 40, sx)); sy = Math.max(60, Math.min(this.H - 40, sy));
                const ux = -Math.cos(d.a), uy = -Math.sin(d.a), k = 16 + Math.sin(now * 4) * 3; x.globalAlpha = 0.85; x.fillStyle = '#b8505a'; x.beginPath(); x.moveTo(sx + ux * k, sy + uy * k); x.lineTo(sx - uy * 9, sy + ux * 9); x.lineTo(sx + uy * 9, sy - ux * 9); x.closePath(); x.fill();
                const t = Object.keys(d.n).map(k2 => MON[k2].ic + d.n[k2]).join(' '); x.font = '13px "DotGothic16", sans-serif'; const w = x.measureText(t).width + 10; x.fillStyle = 'rgba(30, 14, 18, 0.85)'; x.fillRect(sx - ux * 26 - w / 2, sy - uy * 26 - 10, w, 20); x.fillStyle = '#f0d8d8'; x.fillText(t, sx - ux * 26, sy - uy * 26 + 1);
            }
            if (st.guardAt) { const [sx, sy] = this.toScreen(st.guardAt.x + 0.5, st.guardAt.y + 0.5); x.globalAlpha = 0.9; x.strokeStyle = '#8fb0d8'; x.lineWidth = 2; x.setLineDash([4, 3]); x.beginPath(); x.arc(sx, sy, S * 1.6, 0, Math.PI * 2); x.stroke(); x.setLineDash([]); x.font = `${Math.max(12, S * 0.6) | 0}px "DotGothic16", sans-serif`; x.fillText('🛡', sx, sy); }
            for (const m of st.under || []) { const [sx, sy] = this.toScreen(m.x, m.y); if (sx < -20 || sy < -20 || sx > this.W + 20 || sy > this.H + 20) continue; const r = S * 0.34; x.globalAlpha = 0.85; x.fillStyle = '#5a4430'; x.beginPath(); x.ellipse(sx, sy + r * 0.3, r * 1.1, r * 0.5, 0, 0, Math.PI * 2); x.fill(); x.fillStyle = '#8a6a4a'; for (let i = 0; i < 3; i++) { const a = m.anim * 2 + i * 2.1; x.beginPath(); x.arc(sx + Math.cos(a) * r * 0.7, sy + Math.sin(a) * r * 0.25, Math.max(1.5, r * 0.18), 0, Math.PI * 2); x.fill(); } }
            x.restore();
        },
        // 📊 重さの表示（2026-12-11・管理者だけ）: 1秒ごとに、計算・絵・道さがし・敵の道・下の欄・保存に かかった時間
        perfTog(on) {
            this.perfOn = on === undefined ? !this.perfOn : !!on; this.el.perf.hidden = !this.perfOn; this.el.perf.textContent = '📊 はかっている…';
            if (this.perfOn && !this._pw) { this._pw = true; const me = this; for (const k of ['path', 'flow', 'save', 'renderPanel', 'findJob']) { const f0 = this[k]; this[k] = function (...a) { if (!me.perfOn) return f0.apply(this, a); const t = performance.now(); try { return f0.apply(this, a); } finally { const P = me._perf; P[k] = (P[k] || 0) + performance.now() - t; P[k + 'N'] = (P[k + 'N'] || 0) + 1; } }; } }
            this._perf = { f: 0, fd: 0, u: 0, d: 0, um: 0, dm: 0, t0: performance.now() };
        },
        perfAdd(k, v) { const P = this._perf; P[k] += v; if (v > P[k + 'm']) P[k + 'm'] = v; },
        perfTick() {
            const P = this._perf, now = performance.now(); P.f++; const sec = (now - P.t0) / 1000; if (sec < 1) return;
            const st = this.st || { ppl: [], mons: [], blds: [], piles: [] }, ms = v => (v || 0).toFixed(1), per = k => ms((P[k] || 0) / sec);
            const L = [`📊 1秒に${Math.round(P.f / sec)}回・速さ×${this.speed}`, `計算 ${ms(P.u / Math.max(1, P.f))}ms・最長 ${ms(P.um)}ms`, `絵 ${ms(P.d / Math.max(1, P.fd))}ms・最長 ${ms(P.dm)}ms`,
                `1秒あたり`, `　人の考え ${per('findJob')}ms・${P.findJobN || 0}回`, `　道さがし ${per('path')}ms・${P.pathN || 0}回`, `　敵の道 ${per('flow')}ms・${P.flowN || 0}回`, `　下の欄 ${per('renderPanel')}ms`, `　保存 ${per('save')}ms`,
                `人${st.ppl.length} 敵${st.mons.length} 建物${st.blds.length} 物の山${(st.piles || []).length}`];
            this.el.perf.textContent = L.join('\n'); this._perf = { f: 0, fd: 0, u: 0, d: 0, um: 0, dm: 0, t0: now };
        },
        // 下の欄（中身が変わったときだけ作り直す）
        renderPanel(soft) {
            const P = this.el.panel, st = this.st, tab = this.tab;
            this.renderHint();
            if (!tab || !st) { P.hidden = true; P.innerHTML = ''; this._pk = ''; return; }
            const pp = this.sel && this.sel.p && st.ppl.find(q => q.id === this.sel.p), sb = this.sel && this.sel.b && this.bmap.get(this.sel.b);
            const key = tab + this.bcat + JSON.stringify([this.sel, this.tool, this._haulPick, this._eqSlot]) + (this.sel && this.sel.ps ? JSON.stringify(this.selList().map(p => [p.pri, p.role, p.fight, p.cmd && p.cmd.k, p.job && p.job.k])) + this.isNight() + this._samePri : '') + (tab === 'ppl' ? st.ppl.map(p => p.id + p.role + JSON.stringify(p.pri || {}) + Math.round(p.hp / this.maxHp(p) * 40) + JSON.stringify(p.inv) + p.bed + (p.cmd ? p.cmd.k : '') + (p.down ? 1 : 0) + (p.sleeping ? 'z' : '') + this.carried(p) + (p.job ? p.job.k : '')).join() + st.coin + this.isNight() + this.restPct() : '')
                + (pp ? JSON.stringify([pp.role, pp.pri, pp.fight, this._samePri, pp.eq, pp.inv, pp.cmd && pp.cmd.k, Math.ceil(pp.hp), pp.sleeping, pp.down, pp.job && pp.job.k, pp.bed]) + JSON.stringify(this.total()) + this.isNight() : '')
                + (sb ? JSON.stringify([sb.type, sb.done, Math.ceil(sb.hp / 5), sb.got, sb.up && [sb.up.to, sb.up.got, Math.floor(sb.up.prog)], sb.inv, sb.q, sb.out, sb.batch && [sb.batch.r, sb.batch.got], Math.floor(sb.prog), this.access(sb).size]) : '')
                + (tab === 'store' ? !!st.trader + JSON.stringify(this.total()) + st.coin + this.stores().map(b => this.used(b) + ':' + this.access(b).size).join() : '') + (tab === 'prod' ? JSON.stringify(this._qty || {}) + st.ppl.map(p => Object.values(p.eq).join('.')).join() + JSON.stringify(st.blds.filter(b => b.q).map(b => [b.q, b.batch && [b.batch.r, b.batch.got, Math.floor(b.batch.prog)], b.out, b.done])) + JSON.stringify(st.research.done) + JSON.stringify(this.total()) : '')
                + (tab === 'lab' ? JSON.stringify([st.research.cur, st.research.got, Math.floor(st.research.prog), !!this.lab(), st.research.done]) + JSON.stringify(this.total()) : '') + (tab === 'build' ? (this.bcat === 'city' ? st.coin + ':' + st.tlv : '') + Object.keys(st.research.done).join() + JSON.stringify(this.total()) : '') + (tab === 'info' ? st.day + ':' + (this.logs || []).length : '') + (tab === 'brain' ? JSON.stringify(this.brain().tpl.map(q => [q.id, q.s, q.ok, q.bp, q.n])) + (st.prop ? st.prop.q + ':' + st.prop.x + ':' + st.prop.y : '') + this.brain().ask + this.tool + st.ppl.map(p => this.iqLv(p)).join() + JSON.stringify(this.brain().trust || {}) + (st.ask ? st.ask.key : '') : '');
            if (soft && (key === this._pk || (window.UIPress && UIPress.down))) return; this._pk = key; // 押している間は作り直さない（押したことが消えないように）
            const scroll = P.scrollTop;
            P.hidden = false; P.innerHTML = '';
            const head = (t) => { const h = mk('div', 'cl-ph'); h.append(mk('b', '', t)); const x = mk('button', 'cl-px', '✕'); x.onclick = () => { this.tab = null; this.sel = null; this.setTool(null); this._haulPick = null; this._eqSlot = null; this.renderPanel(); this.renderTop(); }; h.appendChild(x); P.appendChild(h); };
            const T = this.total(), has = c => Object.keys(c).every(k => (T[k] || 0) >= c[k]);
            if (tab === 'build') {
                head('🔨 建てる（えらんで、マップを押す。材料は人が運ぶ）');
                const cats = mk('div', 'cl-cats'); CATS.forEach(([k, n]) => { const b = mk('button', this.bcat === k ? 'on' : '', n); b.onclick = () => { this.bcat = k; this.renderPanel(); }; cats.appendChild(b); });
                const up = mk('button', 'cl-tool' + (this.tool === 'up' ? ' on' : ''), '⬆ グレードアップ'); up.onclick = () => { this.setTool(this.tool === 'up' ? null : 'up'); this.renderPanel(); };
                const del = mk('button', 'cl-tool' + (this.tool === 'del' ? ' on' : ''), '🗑 こわす'); del.onclick = () => { this.setTool(this.tool === 'del' ? null : 'del'); this.renderPanel(); };
                cats.append(up, del); P.appendChild(cats);
                const g = mk('div', 'cl-grid');
                Object.keys(B).filter(t => B[t].cat === this.bcat).forEach(t => {
                    const D = B[t], lock = (D.need && !this.done(D.need)) || (D.coin && !this.cityOpen());
                    const b = mk('button', 'cl-card' + (this.tool === t ? ' on' : '') + (lock ? ' lock' : !has(D.cost) || (D.coin && st.coin < D.coin) ? ' poor' : ''));
                    b.dataset.b = t;
                    b.append(mk('span', 'cl-ic', D.ic), mk('b', '', D.name), mk('small', '', D.coin ? (lock ? `🔒 人が${MAXP}人になると開く` : `${D.desc}・にぎわい+${D.ch}・${D.chN}つまで数える`) : lock ? `🔒 研究「${(R.find(r => r.id === D.need) || {}).name}」` : D.desc + (D.up ? ` → ⬆${B[D.up].name}` : '')), mk('i', '', D.coin ? `💰${D.coin.toLocaleString()}` : fmtCost(D.cost)));
                    b.onclick = () => { if (D.coin && lock) { this.flash(this.coinWhy(t)); return; } if (lock && this.tool !== t) this.flash('🧪 予定地だけ おける。研究が おわると 建てる'); this.setTool(this.tool === t ? null : t); this.renderPanel(); };
                    g.appendChild(b);
                });
                P.appendChild(g);
                P.appendChild(mk('div', 'cl-note', '材料が足りなくても置ける（材料がそろうと、人が運んで建てる）。'));
            } else if (tab === 'ppl') {
                head(`👥 人 ${st.ppl.length}/${MAXP}・🛏 寝床 ${this.bedSlots().length}`);
                const c = this.hireCost(), mxd = st.ppl.length >= MAXP, hb = mk('button', 'cl-hire' + (mxd || st.coin < c ? ' poor' : ''), mxd ? `👤 雇えるのは${MAXP}人まで` : `👤 人を雇う 💰${c}`); hb.dataset.hire = '1'; hb.disabled = mxd; hb.onclick = () => { this.hire(); this.renderAll(); }; P.appendChild(hb);
                if (this.cityOpen()) { const cb = mk('button', 'cl-hire cl-citybtn', '👑 都づくり'); cb.dataset.citybtn = '1'; cb.onclick = () => this.openCity(); P.appendChild(cb); }
                { const hurt = st.ppl.filter(p => !p.down && !p.sleeping && p.hp < this.maxHp(p) && !this.hasRole(p, 'guard')); const sl = mk('button', 'cl-hire' + (hurt.length ? '' : ' poor'), `🛏 体力がへっている人を、みんな休憩させる（${hurt.length}人・防衛の人はのぞく）`); sl.dataset.restall = '1'; sl.onclick = () => { if (!hurt.length) { this.flash('体力がへっている人はいない'); return; } hurt.forEach(p => this.order(p, { k: 'sleep' })); this.flash(`🛏 ${hurt.length}人が休憩する`); this._pk = ''; this.renderPanel(); }; P.appendChild(sl); }
                { const row = mk('div', 'cl-roles cl-restpct'), cur = this.restPct(); row.appendChild(mk('span', 'cl-note', '🩹 自動で休憩: 体力が')); [[0, 'しない'], [30, '30%'], [50, '50%'], [70, '70%']].forEach(([v, n]) => { const b = mk('button', cur === v ? 'on' : '', n); b.dataset.rest = v; b.onclick = () => { st.restPct = v; this._pk = ''; this.renderPanel(); this.flash(v ? `🩹 体力が ${v}% 以下になった人は、満タンまで休憩する` : '🩹 自動で休憩しない'); }; row.appendChild(b); }); row.appendChild(mk('span', 'cl-note', cur ? '以下になったら、満タンまで休む' : '')); P.appendChild(row); }
                P.appendChild(mk('div', 'cl-note', '雇うほど高くなる。名前を押すと、指示・装備・持ちものが見られる。🛏 休憩は、寝床があると早く回復する（なければその場でゆっくり）'));
                st.ppl.forEach(p => P.appendChild(this.personRow(p)));
            } else if (tab === 'store') {
                const [u, a] = this.totalCap(), mkt = st.blds.some(b => b.type === 'market' && b.done);
                head(`📦 倉庫・売る（${u} / ${a}こ・💰${st.coin}${mkt ? '・🏪 市場で1.5倍' : ''}）`);
                if (st.trader) { const tb = mk('button', 'cl-hire', '🛒 行商人と取り引きする'); tb.dataset.trader = '1'; tb.onclick = () => this.openTrader(); P.appendChild(tb); }
                const sl = mk('div', 'cl-stores'); this.stores().forEach(b => { const ok = this.access(b).size; const e = mk('button', 'cl-chip' + (ok ? '' : ' bad'), `${B[b.type].ic}${B[b.type].name} ${this.used(b)}/${this.capB(b)}${ok ? '' : ' ⚠となりに立てない'}`); e.onclick = () => { this.sel = { b: b.id }; this.tab = 'sel'; this.cam.x = b.x + 0.5; this.cam.y = b.y + 0.5; this.renderPanel(); }; sl.appendChild(e); }); P.appendChild(sl);
                Object.keys(T).sort((a, b) => Object.keys(I).indexOf(a) - Object.keys(I).indexOf(b)).forEach(k => {
                    const r = mk('div', 'cl-row'); r.append(mk('b', '', `${I[k].ic} ${I[k].n} ${T[k]}`), mk('small', '', `1こ 💰${this.sellPrice(k)}`));
                    [[1, '1こ'], [10, '10こ'], [T[k], '全部']].forEach(([n, l]) => { const b = mk('button', '', l); b.disabled = n <= 0 || (l === '10こ' && T[k] < 10); b.onclick = () => { const c = this.sell(k, n); if (c) this.flash(`💰 +${c}`); this.renderAll(); }; r.appendChild(b); });
                    P.appendChild(r);
                });
                if (!Object.keys(T).length) P.appendChild(mk('div', 'cl-note', 'まだ何もない'));
            } else if (tab === 'prod') {
                head('🔧 製造（作る場所ごと。材料は人が運び、製造・おまかせの人が作る）');
                if (!st.ppl.some(p => this.hasRole(p, 'craft') || this.hasRole(p, 'auto'))) P.appendChild(mk('div', 'cl-note', '⚠ 「🔧 製造」か「おまかせ」の人がいないと進まない（👥 人 で変える）'));
                { const cf = this.craftFirst(); if (cf) { const n = mk('div', 'cl-note cl-cf', `🧠 ${I[cf.item].ic}${I[cf.item].n}が たりない → ${cf.first === 'gather' ? '採取を 先に' : cf.first === 'half' ? '半分ずつ' : '製造を 先に'}・${cf.why}`); n.dataset.first = cf.first; P.appendChild(n); } }
                { const bh = mk('div', 'cl-sub', `🏭 運び道 ${this.belts().length}本`); P.appendChild(bh); if (!this.belts().length) P.appendChild(mk('div', 'cl-note', '作る場所を押して「➡ 運び道をつなぐ」で、決めた1人が 次の作る場所へ 運びつづける。「🔁 ずっと作る」と組み合わせると、材料から道具まで 人の流れで できあがる')); else this.beltList(P); }
                // 🎒 みんなの装備（2026-12-04）: 部位ごとに、つけている人の数・しまってある数
                { const wear = this.eqCount(), box = mk('div', 'cl-eqsum'); box.appendChild(mk('div', 'cl-sub', `🎒 みんなの装備（👥${st.ppl.length}人・👤つけている／📦しまってある）`));
                  SLOTS.forEach(([slot, nm]) => { const ks = Object.keys(I).filter(k => I[k].slot === slot && ((wear[k] || 0) + (T[k] || 0)) > 0); const row = mk('div', 'cl-eqrow'); row.dataset.slot = slot; row.appendChild(mk('b', '', nm)); const none = st.ppl.filter(p => !p.eq[slot]).length;
                    ks.forEach(k => { const c = mk('span', 'cl-eqc', `${I[k].ic}${I[k].n} 👤${wear[k] || 0}${T[k] ? `・📦${T[k]}` : ''}`); c.dataset.item = k; row.appendChild(c); });
                    if (none) row.appendChild(mk('span', 'cl-eqc none', `なし 👤${none}`)); box.appendChild(row); });
                  P.appendChild(box); }
                let any = false;
                Object.keys(B).filter(t => B[t].prod).forEach(t => {
                    const bs = st.blds.filter(b => b.type === t && b.done); if (!bs.length) return; any = true;
                    const b = bs[0], box = mk('div', 'cl-prodbox');
                    const q = b.q.map(x => `${I[Object.keys(RC.find(r => r.id === x.r).out)[0]].ic}×${x.n}`).join(' ');
                    box.appendChild(mk('div', 'cl-sub', `${B[t].ic} ${B[t].name}${q ? `　つくる順番: ${q}` : ''}${sum(b.out) ? `　できたもの 📦${sum(b.out)}` : ''}`));
                    if (b.batch) { const r = RC.find(x => x.id === b.batch.r), ok = this.ready({ need: r.in, got: b.batch.got }); box.appendChild(mk('div', 'cl-note', ok ? `🔨 つくっている（${Math.floor(b.batch.prog / r.work * 100)}%）` : `📦 材料を運んでいる: ${Object.keys(r.in).map(k => `${I[k].ic}${b.batch.got[k] || 0}/${r.in[k]}`).join(' ')}`)); }
                    box.appendChild(this.loopRow(bs));
                    if (b.q.length) { const cl = mk('button', 'cl-chip bad', '✕ 順番を全部消す'); cl.onclick = () => { b.q = []; if (b.batch) { const drop = Object.assign({}, b.batch.got); b.batch = null; if (sum(drop)) this.pile(b.x + 0.5, b.y + 0.5, drop); } this.renderPanel(); }; box.appendChild(cl); }
                    const g = mk('div', 'cl-grid');
                    RC.filter(r => r.at === t).forEach(r => {
                        const outK = Object.keys(r.out)[0], D = I[outK], lock = r.need && !this.done(r.need);
                        const c = mk('div', 'cl-card cl-rc' + (lock ? ' lock' : !has(r.in) ? ' poor' : '')); c.dataset.rc = r.id;
                        c.append(mk('span', 'cl-ic', D.ic), mk('b', '', `${D.n}${r.out[outK] > 1 ? ' ×' + r.out[outK] : ''}`), mk('small', '', lock ? `🔒 研究「${(R.find(x => x.id === r.need) || {}).name}」` : this.itemDesc(outK)), mk('i', '', fmtCost(r.in)));
                        if (I[outK].slot) { const w = this.eqCount()[outK] || 0; c.appendChild(mk('i', 'cl-have', `👤つけている ${w}・📦${T[outK] || 0}`)); }
                        if (!lock) { // 🔢 つくる数を決めて、つくる
                            const Q = this._qty = this._qty || {}, n = Q[r.id] || 1, per = r.out[outK], bb = mk('div', 'cl-qbtns cl-qty');
                            const set = v => { Q[r.id] = Math.max(1, Math.min(99, v)); this._pk = ''; this.renderPanel(); };
                            const btn = (txt, fn, cls) => { const x = mk('button', cls || '', txt); x.onclick = e => { e.stopPropagation(); fn(); }; bb.appendChild(x); return x; };
                            btn('−', () => set(n - 1), 'cl-qm').dataset.q = '-'; bb.appendChild(mk('b', 'cl-qn', String(n * per))); btn('+', () => set(n + 1), 'cl-qm').dataset.q = '+'; btn('+10', () => set(n + 10), 'cl-qm').dataset.q = '+10';
                            const go = btn(`🔨 ${n * per}こ つくる`, () => { this.queueCraft(b, r.id, n); this.flash(`🔨 ${D.n}を ${n * per}こ つくる順番に入れた`); Q[r.id] = 1; this._pk = ''; this.renderPanel(); }, 'cl-qgo'); go.dataset.q = 'go';
                            c.appendChild(bb);
                        }
                        g.appendChild(c);
                    });
                    box.appendChild(g); P.appendChild(box);
                });
                if (!any) P.appendChild(mk('div', 'cl-note', 'まず 🔨建てる → 🔨作る から「作業台」を建てよう。研究すると、ほかの作る場所も建てられる'));
            } else if (tab === 'lab') {
                const lab = this.lab();
                head('🧪 研究' + (lab ? '' : '（まず 🔨建てる → 🔨作る から 研究所 を建てよう）'));
                const cur = st.research.cur && R.find(r => r.id === st.research.cur);
                if (cur) { const ok = this.ready({ need: cur.cost, got: st.research.got }), w = mk('div', 'cl-prog'); w.append(mk('b', '', ok ? `${cur.ic} ${cur.name} を研究中（${Math.floor(st.research.prog)} / ${cur.pts}）` : `${cur.ic} ${cur.name}: 材料を研究所へ運んでいる ${Object.keys(cur.cost).map(k => `${I[k].ic}${st.research.got[k] || 0}/${cur.cost[k]}`).join(' ')}`)); const bar = mk('i'); bar.appendChild(mk('i')); bar.firstChild.style.width = (ok ? st.research.prog / cur.pts * 100 : 0) + '%'; w.appendChild(bar); P.appendChild(w); if (!st.ppl.some(p => this.hasRole(p, 'research') || this.hasRole(p, 'auto'))) P.appendChild(mk('div', 'cl-note', '⚠ 「🧪 研究」か「おまかせ」の人がいないと進まない（👥 人 で変える）')); }
                const g = mk('div', 'cl-grid');
                R.forEach(r => {
                    const dn = st.research.done[r.id], lock = r.need && !this.done(r.need);
                    const b = mk('button', 'cl-card' + (dn ? ' got' : lock || !lab || cur ? ' lock' : !has(r.cost) ? ' poor' : ''));
                    b.append(mk('span', 'cl-ic', r.ic), mk('b', '', r.name), mk('small', '', lock ? `🔒 先に「${R.find(x => x.id === r.need).name}」` : r.desc), mk('i', '', dn ? '✅ できた' : `${fmtCost(r.cost)}・🧪${r.pts}`));
                    b.onclick = () => { if (dn || lock || !lab || cur) return; if (this.startResearch(r.id)) this.renderAll(); };
                    g.appendChild(b);
                });
                P.appendChild(g);
            } else if (tab === 'info') {
                const b = this.best();
                head('📊 記録');
                [['☀ いま', `${st.day}日目`], ['🏆 ベスト', `${b.days || 0}回の夜を守った`], ['👾 たおした', `${st.stats.kills}体`], ['🔨 建てた', `${st.stats.built}こ`], ['🔧 作った', `${st.stats.crafted}こ`], ['💰 売った', `${st.stats.sold}`]].forEach(([a, v]) => { const r = mk('div', 'cl-row'); r.append(mk('b', '', a), mk('span', '', v)); P.appendChild(r); });
                const tw = mk('button', 'cl-hire', '🏘 ほかの 町を 見る'); tw.onclick = () => this.askTowns(); P.appendChild(tw);
                const nb = mk('button', 'cl-hire', '🆕 はじめからやり直す'); nb.onclick = () => this.dialog('はじめからやり直す？', '今のマップは消えます。', [['🆕 やり直す', () => { this.newGame(); this.renderAll(); }], ['やめる', () => {}]]); P.appendChild(nb);
                P.appendChild(mk('div', 'cl-sub', '📜 できごと'));
                (this.logs || []).slice(0, 14).forEach(t => P.appendChild(mk('div', 'cl-log', t)));
            } else if (tab === 'brain') {
                const Bn = this.brain(), smart = st.ppl.filter(p => !p.down && this.iqLv(p) >= 3);
                head(SELF_BUILD ? `🧠 しつけ・設計図（${Bn.tpl.length}）` : '🧠 しつけ');
                { const lv = this.iqLv(), nx = IQ_LV[lv + 1]; const iqN = mk('div', 'cl-note cl-iqall', `🧠 みんなの 頭の良さ Lv${lv}${nx ? `・つぎまで ${Math.ceil(nx - (st.iq || 0))}` : ''}・しつけと いっしょに 次の 回へ ひきつぐ`); P.appendChild(iqN); P.appendChild(this.iqCan()); }
                if (SELF_BUILD && st.prop) { const q = this.tplOf(st.prop.q), who = st.ppl.find(p => p.id === st.prop.by); if (q) {
                    const box = mk('div', 'cl-prop'); box.append(mk('b', '', `🧠 ${who ? who.name : ''}「${this.tplName(q)}を ここに 建てて いい？」`));
                    const y = mk('button', 'cl-yes', '✅ いい'), n = mk('button', 'cl-no', '❌ だめ'), al = mk('button', 'cl-yes', '♾ 聞かずに いい'), nv = mk('button', 'cl-no', '🚫 もう しない'); y.onclick = () => this.propAns(true); n.onclick = () => this.propAns(false); al.onclick = () => this.propAns('always'); nv.onclick = () => this.propAns('never'); box.append(y, n, al, nv); P.appendChild(box); } }
                if (this.ASK && st.ask) { const who = st.ppl.find(p => p.id === st.ask.by), box = mk('div', 'cl-prop'); box.dataset.ask = st.ask.key; box.append(mk('b', '', `🙋 ${who ? who.name : ''}「${st.ask.text}」`)); this.askBtns(box, ''); P.appendChild(box); }
                if (this.ASK) { const row = mk('div', 'cl-tplb cl-ask'); row.appendChild(mk('span', 'cl-note', 'する前に')); [[true, '聞く'], [false, '聞かない']].forEach(([v, n]) => { const b = mk('button', (Bn.ask !== false) === v ? 'on' : '', n); b.dataset.ask = v ? '1' : '0'; b.onclick = () => { Bn.ask = v; this._pk = ''; this.renderPanel(); }; row.appendChild(b); }); P.appendChild(row); }
                if (SELF_BUILD) { const bp = mk('button', 'cl-hire cl-bpbtn' + (this.tool === 'bp' ? ' on' : ''), this.tool === 'bp' ? '📐 地図で 建物を ドラッグで 囲む・押すと やめる' : '📐 この形を設計図に'); bp.dataset.bp = '1'; bp.onclick = () => { this.setTool(this.tool === 'bp' ? null : 'bp'); this._pk = ''; this.renderPanel(); }; P.appendChild(bp); }
                if (SELF_BUILD) P.appendChild(mk('div', 'cl-note', smart.length ? `🧠 ${smart.map(p => p.name).slice(0, 3).join('・')}が 形を 見て 自分で 建てる` : '🧠 頭の良さ Lv3 の人が いると、ここの 形を 自分で 建てる'));
                if (SELF_BUILD) P.appendChild(mk('div', 'cl-note', 'ひとつずつ 建てても、近くに まとめて 建てても 形を おぼえる。ひとつの 形は いるときだけ 建てる。✅ や 夜を こえると 👍、❌ や すぐ こわすと 👎。0より 下は わすれる'));
                { const keys = this.ASK ? Object.keys(Bn.trust || {}) : []; if (keys.length) { P.appendChild(mk('div', 'cl-sub', '🙋 きめたこと'));
                    keys.forEach(key => { const row = mk('div', 'cl-tplb cl-trust'); row.dataset.trust = key; row.appendChild(mk('span', 'cl-note', this.trustName(key)));
                        [['ok', '♾ 聞かずに する'], ['no', '🚫 しない']].forEach(([v, n]) => { const b = mk('button', Bn.trust[key] === v ? 'on' : '', n); b.onclick = () => { Bn.trust[key] = v; this._pk = ''; this.renderPanel(); }; row.appendChild(b); });
                        const del = mk('button', 'cl-forget', '🗑'); del.title = 'また 聞く'; del.onclick = () => { delete Bn.trust[key]; this._pk = ''; this.renderPanel(); }; row.appendChild(del); P.appendChild(row); }); } }
                if (SELF_BUILD && !Bn.tpl.length) P.appendChild(mk('div', 'cl-note', 'まだ おぼえた形は ない'));
                if (SELF_BUILD) Bn.tpl.slice().sort((a, b) => !!b.bp - !!a.bp || b.s - a.s).forEach(q => P.appendChild(this.tplRow(q)));
            } else if (tab === 'sel') {
                if (this.sel.ps) { const L = this.selList(); if (L.length > 1) this.multiPanel(P, L, head); else if (L.length === 1) { this.sel = { p: L[0].id }; return this.renderPanel(); } else { this.tab = null; this.sel = null; return this.renderPanel(); } }
                else if (pp) this.personPanel(P, pp, head);
                else if (sb) this.buildingPanel(P, sb, head);
                else { this.tab = null; this.sel = null; return this.renderPanel(); }
            }
            if (soft) P.scrollTop = scroll;
        },
        // 🎒 つけている装備の数（アイテムごと）
        eqCount() { const o = {}; for (const p of this.st.ppl) for (const [slot] of SLOTS) { const k = p.eq[slot]; if (k) o[k] = (o[k] || 0) + 1; } return o; },
        itemDesc(k) { const D = I[k]; if (!D.slot) return `売ると💰${D.p}`; return D.atk ? `攻撃 ${D.atk}${D.rng ? '・とおくから' : ''}` : D.pow ? `力 ${D.pow}${D.tier ? `・かたさ${D.tier}まで` : ''}` : D.bag ? `持てる数 +${D.bag}` : D.hp ? `HP +${D.hp}` : D.spd ? `速さ +${Math.round(D.spd * 100)}%` : ''; },
        statusOf(p) {
            const jobJP = { node: '⛏ とっている', store: '📦 しまいに行く', fetch: '📦 材料を取りに行く', deliver: '🚚 運んでいる', build: '🔨 建てている', repair: '🔧 なおしている', craft: '🔧 作っている', research: '🧪 研究している', take: '📦 作ったものを取り出す', pickup: '👜 ひろっている', equip: '🎒 装備を取りに行く', sleep: '🛏 休憩しに行く', clear: '🧹 かたづけている', farm: '🥕 畑で収穫', fish: '🎣 釣りをしている', dance: '🎪 お祭り', fight: '⚔ 戦っている', patrol: '👀 見回り', move: '📍 移動' };
            return p.down ? '💫 たおれている' : p.sleeping ? '💤 休憩中' : p.cmd && p.cmd.k === 'hold' ? '📍 待っている' : p.job ? (p.job.sell ? '💰 売りに 行く' : p.job.belt ? (p.job.k === 'bwait' ? '🏭 運び道で待っている' : p.job.k === 'craft' ? '🏭 運び道で待つ間に作っている' : '🏭 運び道で運んでいる') : jobJP[p.job.k] || '') : 'ひま';
        },
        personRow(p) {
            const r = mk('div', 'cl-person');
            const top = mk('div', 'cl-pt'); const nm = mk('b', '', p.name); const go = () => { this.sel = { p: p.id }; this.cam.x = p.x; this.cam.y = p.y; this.tab = 'sel'; this._haulPick = null; this._eqSlot = null; this.renderPanel(); }; nm.onclick = go;
            top.append(nm, this.hpBar(p), mk('small', '', `${p.bed ? '🛏' : '⚠寝床なし'}・${this.statusOf(p)}`)); { const tt = this.title(p); if (tt) top.appendChild(mk('span', 'cl-title', tt)); }
            const more = mk('button', 'cl-more', '指示・装備 ▶'); more.onclick = go; top.appendChild(more);
            // 👜 持ちもの（何を持っているか）
            const inv = mk('div', 'cl-pinv'); inv.appendChild(mk('span', 'cl-pinv-n', `👜 ${this.carried(p)}/${this.capP(p)}`));
            const ks = Object.keys(p.inv).filter(k => p.inv[k] > 0);
            if (ks.length) ks.forEach(k => { const c = mk('span', 'cl-pinv-i', `${I[k].ic}${I[k].n}×${p.inv[k]}`); c.dataset.item = k; inv.appendChild(c); }); else inv.appendChild(mk('span', 'cl-pinv-none', 'なにも持っていない'));
            r.append(top, inv, this.roleChips(p)); return r;
        },
        // ❤ HPバー（2026-12-04）: 緑 → 黄 → 赤
        hpBar(p) {
            const mh = this.maxHp(p), f = Math.max(0, Math.min(1, p.hp / mh)), w = mk('span', 'cl-hpbar' + (f <= 0.3 ? ' low' : f <= 0.6 ? ' mid' : ''));
            const fill = mk('i'); fill.style.width = (f * 100).toFixed(1) + '%'; w.append(fill, mk('b', '', `❤ ${Math.ceil(p.hp)}/${mh}`)); w.title = `体力 ${Math.ceil(p.hp)} / ${mh}`;
            return w;
        },
        // 🔁 役わり: 押した順に優先度 1・2・3…（もう一度押すとはずす）。Shift を押しながら（スマホは 🔗）だと、今のいちばん下と同じ優先度
        roleChips(p, list) {
            list = list || [p];
            const roles = mk('div', 'cl-roles'), lv = this.rolesOf(p), rank = {}; lv.forEach((l, i) => l.forEach(r => { rank[r] = i + 1; }));
            ROLES.forEach(([k, n, ic]) => {
                const on = k === 'auto' ? lv.length === 1 && lv[0][0] === 'auto' : rank[k] !== undefined;
                const b = mk('button', on ? 'on' : '', `${ic}${n}`); b.style.setProperty('--rc', ROLE_COL[k]); b.dataset.role = k;
                if (on && k !== 'auto' && (lv.length > 1 || lv[0].length > 1)) b.appendChild(mk('i', 'cl-rank', String(rank[k])));
                b.onclick = e => { const same = !!(e.shiftKey || this._samePri); list.forEach(q => { if (q !== p && k !== 'auto') { const has = this.hasRole(q, k), want = !(rank[k] !== undefined); if (has === want) return; } this.setRole(q, k, same); }); this._pk = ''; this.renderPanel(); };
                roles.appendChild(b);
            });
            const lk = mk('button', 'cl-same' + (this._samePri ? ' on' : ''), '🔗 同じ優先度'); lk.title = 'Shift を押しながら押すのと同じ（同じ優先度の役わりを作る）';
            lk.onclick = () => { this._samePri = !this._samePri; this._pk = ''; this.renderPanel(); }; roles.appendChild(lk);
            return roles;
        },
        // ⚔ 戦い方
        fightChips(list) {
            const row = mk('div', 'cl-roles cl-fight'), cur = list[0].fight || 'near';
            FIGHT.forEach(([k, n]) => { const b = mk('button', cur === k ? 'on' : '', n); b.dataset.fight = k; b.onclick = () => { list.forEach(q => { q.fight = k; if (q.job && q.job.k === 'fight' && k === 'none') q.job = null; }); this._pk = ''; this.renderPanel(); }; row.appendChild(b); });
            return row;
        },
        // 👥 いっしょに選んでいる人（2人以上）
        selList() { const st = this.st, s = this.sel; if (!s || !st) return []; const ids = s.ps || (s.p ? [s.p] : []); return ids.map(id => st.ppl.find(q => q.id === id)).filter(Boolean); },
        multiPanel(P, list, head) {
            head(`👥 ${list.length}人を選んでいる`);
            const nm = mk('div', 'cl-stores'); list.forEach(p => { const b = mk('button', 'cl-chip', `${p.name}・${this.statusOf(p)}`); b.onclick = () => { this.sel = { p: p.id }; this._pk = ''; this.renderPanel(); }; nm.appendChild(b); }); P.appendChild(nm);
            P.appendChild(mk('div', 'cl-sub', '🔁 役わり（みんなに。押した順に優先度・Shift か 🔗 で同じ優先度）')); P.appendChild(this.roleChips(list[0], list));
            P.appendChild(mk('div', 'cl-sub', '⚔ 戦い方（みんなに）')); P.appendChild(this.fightChips(list));
            P.appendChild(mk('div', 'cl-sub', '📣 指示（みんなに）… マップの 🌲木・🪨岩 を押すと とる・地面を押すと 行く（ボタンからでもよい）'));
            const cm = mk('div', 'cl-cmds'), ids = list.map(p => p.id);
            const cbtn = (t, fn, dis, id) => { const b = mk('button', '', t); b.disabled = !!dis; b.onclick = fn; if (id) b.dataset.cmd = id; cm.appendChild(b); };
            cbtn('📍 みんなで移動', () => { this.setTool('cmd-move', { pids: ids }); this._pk = ''; this.renderPanel(); }, false, 'move');
            cbtn('⛏ みんなでとる', () => { this.setTool('cmd-gather', { pids: ids }); this._pk = ''; this.renderPanel(); }, false, 'gather');
            cbtn('🛏 休憩', () => { this.restMany(list); this._pk = ''; this.renderPanel(); }, list.every(p => p.sleeping || p.down), 'sleep');
            cbtn('🔁 自動にもどす', () => { list.forEach(p => this.order(p, null)); this.flash('👥 役わりの仕事にもどる'); this._pk = ''; this.renderPanel(); }, !list.some(p => p.cmd), 'auto');
            P.appendChild(cm);
        },
        personPanel(P, p, head) {
            const T = this.total();
            head(`👤 ${p.name}`);
            P.appendChild(mk('div', 'cl-note', `❤ ${Math.ceil(p.hp)} / ${this.maxHp(p)}・${p.bed ? '🛏 寝床あり' : '⚠ 寝床なし'}・${this.statusOf(p)}${p.cmd ? `（指示: ${{ move: '📍移動', hold: '📍待つ', gather: '⛏とる', haul: '📦運ぶ', sleep: '🛏休憩', clear: '🧹かたづける', repair: '🔧なおす' }[p.cmd.k]}）` : ''}`));
            { const lv = this.iqLv(p), nx = IQ_LV[lv + 1], el = mk('div', 'cl-note cl-iq', `🧠 みんなの 頭の良さ Lv${lv}${nx ? `・つぎまで ${Math.ceil(nx - (this.st.iq || 0))}` : ''}・${lv >= 4 ? '学んだことを 先に する' : lv >= 3 ? '自分で 考えて 建てる' : lv >= 1 ? '指示が なくても 動く' : '指示を 見て 学ぶ'}`); P.appendChild(el); }
            { // 💪 腕前
                const g = this.gift(p), box = mk('div', 'cl-sks');
                SK.forEach(([k, ic, n]) => { const l = this.skLv(p, k), a = SK_LV[l], b = SK_LV[l + 1], e = mk('div', 'cl-sk' + (g === k ? ' gift' : '')), bar = mk('span', 'cl-skb'), fl = mk('i', ''); e.dataset.sk = k; fl.style.width = (b ? (((p.sk || {})[k] || 0) - a) / (b - a) * 100 : 100) + '%'; bar.appendChild(fl); e.append(mk('span', '', `${ic}${n}${g === k ? '★' : ''}`), bar, mk('b', '', `Lv${l}`)); box.appendChild(e); });
                P.append(mk('div', 'cl-sub', `💪 腕前　★は得意で、2倍早く上がる${p.fed >= this.st.day ? '　🍲 ごはんを食べて元気' : ''}${p.joy >= this.st.day ? '　🎪 お祭りで元気' : ''}`), box);
            }
            P.appendChild(mk('div', 'cl-sub', '🔁 役わり（指示がないときの仕事。押した順に優先度・Shift か 🔗 で同じ優先度）')); P.appendChild(this.roleChips(p));
            P.appendChild(mk('div', 'cl-sub', '⚔ 戦い方')); P.appendChild(this.fightChips([p]));
            P.appendChild(mk('div', 'cl-sub', '📣 指示 … マップの 🌲木・🪨岩 を押すと とる・地面を押すと 行く（ボタンからでもよい）'));
            const cm = mk('div', 'cl-cmds');
            const cbtn = (t, fn, dis, id) => { const b = mk('button', '', t); b.disabled = !!dis; b.onclick = fn; if (id) b.dataset.cmd = id; cm.appendChild(b); };
            cbtn('📍 移動', () => { this.setTool('cmd-move', { pid: p.id }); this._pk = ''; this.renderPanel(); }, false, 'move');
            cbtn('📍 そこで待つ', () => { this.setTool('cmd-move', { pid: p.id, stay: true }); this._pk = ''; this.renderPanel(); }, false, 'stay');
            cbtn('⛏ これをとる', () => { this.setTool('cmd-gather', { pid: p.id }); this._pk = ''; this.renderPanel(); }, false, 'gather');
            cbtn('📦 運ぶ', () => { this._haulPick = this._haulPick ? null : p.id; this._eqSlot = null; this._pk = ''; this.renderPanel(); }, false, 'haul');
            cbtn(p.bed ? '🛏 休憩（寝床で）' : '🛏 休憩（その場で）', () => { this.restMany([p]); this._pk = ''; this.renderPanel(); }, p.sleeping || p.down, 'sleep');
            cbtn('🔁 自動にもどす', () => { this.order(p, null); this.flash(`${p.name}: 役わりの仕事にもどる`); this._pk = ''; this.renderPanel(); }, !p.cmd, 'auto');
            P.appendChild(cm);
            if (this._haulPick === p.id) {
                const hp = mk('div', 'cl-haul'); hp.appendChild(mk('div', 'cl-note', '運ぶものをえらんで、運ぶ先（旗・収納箱）をマップで押す'));
                Object.keys(T).forEach(k => { const b = mk('button', 'cl-chip', `${I[k].ic}${I[k].n} ${T[k]}`); b.onclick = () => { this._haulPick = null; this.setTool('cmd-haul', { pid: p.id, item: k, n: Math.min(T[k], this.capP(p) * 3) }); this._pk = ''; this.renderPanel(); }; hp.appendChild(b); });
                if (!Object.keys(T).length) hp.appendChild(mk('span', 'cl-note', 'しまってあるものがない'));
                P.appendChild(hp);
            }
            P.appendChild(mk('div', 'cl-sub', '🎒 装備（押すと、しまってある装備から選べる・強いものは自分でもつけに行く）'));
            const eq = mk('div', 'cl-eq');
            SLOTS.forEach(([slot, nm]) => {
                const it = p.eq[slot], b = mk('button', 'cl-slot' + (this._eqSlot === slot ? ' on' : ''));
                b.append(mk('small', '', nm), mk('b', '', it ? `${I[it].ic} ${I[it].n}` : 'なし'), mk('i', '', it ? this.itemDesc(it) : ''));
                b.onclick = () => { this._eqSlot = this._eqSlot === slot ? null : slot; this._haulPick = null; this._pk = ''; this.renderPanel(); };
                eq.appendChild(b);
            });
            P.appendChild(eq);
            if (this._eqSlot) {
                const slot = this._eqSlot, box = mk('div', 'cl-haul'), opts = Object.keys(T).filter(k => I[k].slot === slot);
                if (!opts.length) box.appendChild(mk('div', 'cl-note', `しまってある${SLOTS.find(s => s[0] === slot)[1]}はない（🔧製造で作れる）`));
                opts.forEach(k => { const b = mk('button', 'cl-chip', `${I[k].ic}${I[k].n}（${this.itemDesc(k)}）×${T[k]}`); b.onclick = () => { const from = this.nearStore(p, s => this.avail(s, k) > 0); if (!from) { this.flash('取り出せる場所がない'); return; } this.order(p, null); p.job = { k: 'equip', item: k, from: from.id }; this._eqSlot = null; this.flash(`🎒 ${p.name}: ${I[k].n}を取りに行く`); this._pk = ''; this.renderPanel(); }; box.appendChild(b); });
                if (p.eq[slot]) { const u = mk('button', 'cl-chip bad', 'はずす（持ちものへ）'); u.onclick = () => { if (this.room(p) <= 0) { this.flash('持ちものがいっぱい'); return; } addTo(p.inv, p.eq[slot], 1); p.eq[slot] = null; this._eqSlot = null; this._pk = ''; this.renderPanel(); }; box.appendChild(u); }
                P.appendChild(box);
            }
            P.appendChild(mk('div', 'cl-sub', `👜 持ちもの（${this.carried(p)} / ${this.capP(p)}）`));
            const inv = mk('div', 'cl-stores'); Object.keys(p.inv).forEach(k => inv.appendChild(mk('span', 'cl-chip', `${I[k].ic}${I[k].n} ×${p.inv[k]}`)));
            if (!Object.keys(p.inv).length) inv.appendChild(mk('span', 'cl-note', 'なにも持っていない'));
            else { const s = mk('button', 'cl-chip', '📦 しまいに行かせる'); s.onclick = () => { this.order(p, null); p.job = { k: 'store' }; this._pk = ''; this.renderPanel(); }; inv.appendChild(s); }
            P.appendChild(inv);
        },
        buildingPanel(P, b, head) {
            const st = this.st, D = B[b.type];
            head(`${D.ic} ${D.name}`);
            const lines = [];
            if (D.desc) lines.push(D.desc);
            lines.push(`HP ${Math.ceil(b.hp)} / ${b.maxHp}`);
            if (D.cap) lines.push(`📦 ${this.used(b)} / ${this.capB(b)}こ${this.access(b).size ? '' : '・⚠ となりに立てるマスがないので、出し入れできない'}`);
            if (D.beds) lines.push(`🛏 ${st.ppl.filter(p => p.bed === b.id).map(p => p.name).join('・') || 'だれもいない'}`);
            if (D.range) lines.push(`🎯 とどく ${D.range}マス・攻撃 ${D.dmg}`);
            P.appendChild(mk('div', 'cl-note', lines.join('・')));
            if (b.done) { const f = Math.max(0, Math.min(1, b.hp / b.maxHp)), hb = mk('span', 'cl-hpbar cl-bhp' + (f <= 0.3 ? ' low' : f <= 0.6 ? ' mid' : '')), fi = mk('i'); fi.style.width = (f * 100).toFixed(1) + '%'; hb.append(fi, mk('b', '', `HP ${Math.ceil(b.hp)}/${b.maxHp}`)); P.appendChild(hb); }
            const site = !b.done ? { need: D.cost, got: b.got } : b.up ? { need: B[b.up.to].cost, got: b.up.got } : null;
            if (site) { const ok = this.ready(site); P.appendChild(mk('div', 'cl-note', `${b.up ? `⬆ ${B[b.up.to].name}へ` : '🔨 建てている'}: ${ok ? `建築中 ${Math.floor((b.up ? b.up.prog / B[b.up.to].work : b.prog / D.work) * 100)}%` : '材料を運んでいる ' + Object.keys(site.need).map(k => `${I[k].ic}${site.got[k] || 0}/${site.need[k]}`).join(' ')}`)); }
            if (b.inv && this.used(b)) { const inv = mk('div', 'cl-stores'); Object.keys(b.inv).forEach(k => inv.appendChild(mk('span', 'cl-chip', `${I[k].ic}${I[k].n} ×${b.inv[k]}`))); P.appendChild(inv); }
            if (b.done && D.prod) P.appendChild(this.loopRow([b]));
            this.beltList(P, b);
            const row = mk('div', 'cl-cmds');
            if (b.done && b.hp < b.maxHp) { const fix = st.ppl.filter(q => q.job && q.job.k === 'repair' && q.job.b === b.id), r = mk('button', '', fix.length ? `🔧 なおしている（${fix.map(q => q.name).join('・')}）・もう1人呼ぶ` : '🔧 なおす（近くの人を呼ぶ）'); r.dataset.cmd = 'repair'; r.onclick = () => { const busy = new Set(fix.map(q => q.id)); this.callRepair(b, st.ppl.filter(q => !busy.has(q.id) && !(q.cmd && q.cmd.k === 'repair' && q.cmd.b === b.id))); this._pk = ''; this.renderPanel(); }; row.appendChild(r); }
            if (b.done && D.up && !b.up) { const T = B[D.up], lock = T.need && !this.done(T.need); const u = mk('button', '', `⬆ ${T.name}へ（${fmtCost(T.cost)}）${lock ? '🔒' : ''}`); u.dataset.cmd = 'up'; u.onclick = () => { const why = this.startUpgrade(b); if (why) this.flash(why); this._pk = ''; this.renderPanel(); }; row.appendChild(u); }
            if (b.up) { const u = mk('button', '', '✕ グレードアップをやめる'); u.onclick = () => { const drop = Object.assign({}, b.up.got); delete b.up; if (sum(drop)) this.pile(b.x + 0.5, b.y + 0.5, drop); this._pk = ''; this.renderPanel(); }; row.appendChild(u); }
            if (b.type !== 'core') { const del = mk('button', 'bad', b.done ? '🗑 こわす' : '✕ やめる'); del.onclick = () => { this.remove(b); this.sel = null; this.tab = null; this.renderAll(); }; row.appendChild(del); }
            if (b.done && (D.prod || D.cap)) { const x = mk('button', '', '➡ 運び道をつなぐ'); x.dataset.cmd = 'belt'; x.onclick = () => { this.setTool('belt', { from: b.id }); this._pk = ''; this.renderPanel(); }; row.appendChild(x); }
            if (D.prod) { const x = mk('button', '', '🔧 製造を見る'); x.onclick = () => { this.tab = 'prod'; this.sel = null; this.renderAll(); }; row.appendChild(x); }
            if (b.type === 'lab') { const x = mk('button', '', '🧪 研究を見る'); x.onclick = () => { this.tab = 'lab'; this.sel = null; this.renderAll(); }; row.appendChild(x); }
            P.appendChild(row);
        },
        // 📜 朝の 報告（2026-12-07）: 時間を 止めて、きのうの 指図を 大きく 見せる。⭐で 司令官を 評価 → 司令官の くせが 変わる
        //   上から: 大きな 数字 → 班ごとの 時間の 表（色 = 仕事） → 班ごとの カード（指図の 数の 棒・とったもの・歩いた・ひま） → できごと → ⭐
        REPORT: true,
        // 評価（S = { 項目: ★1〜5 }・付けない項目はそのまま）: ★1は力を+2・★2は+1。合わせて FOC_MAX をこえたら、評価の高い項目から力をぬく。★4・5は、その仕事をしたことがある人の腕が上がる
        rate(R, S) {
            const st = this.st, C0 = this.cmdr(), f = C0.f, ks = RATE.map(r => r[0]), low = new Set(), one = k => Math.max(1, Math.min(5, Math.round(S[k]))); let n = 0, sum0 = 0;
            for (const k of ks) { if (!S[k]) continue; const v = one(k); n++; sum0 += v; if (v <= 2) { f[k] = Math.min(3, (f[k] || 0) + 3 - v); low.add(k); } else if (v >= 4) for (const s in FOC_SK) if (FOC_SK[s] === k) st.ppl.forEach(p => { if (p.sk && p.sk[s] > 0) this.addSk(p, s, v === 5 ? 4 : 2); }); }
            if (!n) return false; const star = k => S[k] ? one(k) : 3;
            while (ks.reduce((q, k) => q + (f[k] || 0), 0) > FOC_MAX) { const c = ks.filter(k => f[k] > 0).sort((x, y) => low.has(x) - low.has(y) || star(y) - star(x) || f[y] - f[x])[0]; f[c]--; }
            if (sum0 / n > 3) this.gainIq(null, (sum0 / n - 3) * 2);
            R.stars = Object.assign({}, S); C0.hist = (C0.hist || []).concat({ d: R.day, s: R.stars }).slice(-30);
            if (low.size) { const k = [...low].sort((x, y) => f[y] - f[x])[0], r = RATE.find(q => q[0] === k); this.say = { text: `${r[1]} 今日は「${r[2]}」に力を入れる！`, col: '#e8c050', t: 4 }; } else this.say = { text: '🙌 この調子でいく！', col: '#e8c050', t: 4 };
            return true;
        },
        morningReport(R) {
            if (!R || !this.el || !this.el.dbody) return;
            const st = this.st, body = this.el.dbody, v = this.squads(), tot = { got: 0, built: 0, crafted: 0, sold: 0, down: 0 };
            for (const S of Object.values(R.sq)) { tot.got += sum(S.got); tot.built += S.built; tot.crafted += S.crafted; tot.sold += S.sold; tot.down += S.down; }
            body.innerHTML = ''; body.className = 'bg-panel cl-rep';
            const hd = mk('div', 'cl-rp-hd'); hd.append(mk('h2', '', `📜 ${R.day}日目の報告`), mk('span', 'cl-rp-lv', `📣 司令官 Lv${this.cmdLv()}`)); body.appendChild(hd);
            const sm = mk('div', 'cl-rp-sum');
            [['📣', R.n, '指図'], ['🌲', tot.got, '集めた'], ['🔨', tot.built, '建てた'], ['⚒', tot.crafted, '作った'], ['💰', tot.sold, '売った'], ['👾', R.kills || 0, '倒した'], ['💫', tot.down, '倒れた']].forEach(([ic, n, t]) => { const d = mk('div', 'cl-rp-num' + (t === '倒れた' && n ? ' bad' : '')); d.append(mk('b', '', `${ic} ${n}`), mk('small', '', t)); sm.appendChild(d); });
            body.appendChild(sm);
            // ⭐ 評価: 6つの項目に★1〜5（何度でも付け直せる。「決定」で決まる）
            const S = {}, last = ((this.cmdr().hist || []).slice(-1)[0] || {}).s || {}, live = st.ppl.length, go = mk('button', 'cl-rp-go', '▶ 続ける'), rt = mk('div', 'cl-rp-rate'), seen = { gather: `${tot.got}こ`, build: `${tot.built}こ`, craft: `${tot.crafted}こ`, sell: `💰${tot.sold}`, guard: `倒した${R.kills || 0}・倒れた${tot.down}`, life: `食べた${R.ate || 0}/${live}人` };
            rt.append(mk('b', '', '昨日はどうだった？'), mk('small', 'cl-rp-why', '★1・2の仕事は今日から力を入れる。★4・5の仕事は腕が上がる'));
            RATE.forEach(([k, ic, n]) => {
                const row = mk('div', 'cl-rp-it'), stars = mk('span', 'cl-rp-stars'), fo = mk('span', 'cl-rp-fo', '●'.repeat(this.foc(k)) + '○'.repeat(3 - this.foc(k))), nt = mk('small', 'cl-rp-nt', last[k] ? `前は★${last[k]}` : ''); row.dataset.rate = k; fo.title = '力の入れぐあい';
                for (let v = 1; v <= 5; v++) { const b = mk('button', '', '★'); b.dataset.star = v; b.title = `★${v}`; b.setAttribute('aria-label', `${n} ★${v}`); b.onclick = () => { S[k] = v; [...stars.children].forEach(q => q.classList.toggle('on', +q.dataset.star <= v)); nt.textContent = v <= 2 ? 'もっと力を入れる' : v === 3 ? '今のまま' : k === 'sell' || k === 'life' ? 'この調子で' : '腕が上がる'; go.textContent = '▶ 決定'; snd('click', { gap: 0 }); }; stars.appendChild(b); }
                row.append(mk('b', '', `${ic} ${n}`), mk('span', 'cl-rp-seen', seen[k]), stars, nt, fo); rt.appendChild(row);
            });
            body.appendChild(rt);
            go.onclick = () => { this.el.dialog.hidden = true; if (Object.keys(S).length && !R.stars) { this.rate(R, S); this.save(); } };
            // 🕐 時間の 表（よこ = 時間・たて = 班）
            const used = new Set(), tl = mk('div', 'cl-rp-tl'), cols = Math.max(1, R.tl.length);
            tl.style.gridTemplateColumns = `5.5em repeat(${cols}, 1fr)`;
            tl.appendChild(mk('span', 'cl-rp-th', ''));
            R.tl.forEach(e => tl.appendChild(mk('span', 'cl-rp-th', e.t < DAY ? (e.t < DAY / 2 ? '☀' : '🌤') : '🌙')));
            v.forEach((g, i) => {
                const nm = mk('span', 'cl-rp-sq', sqName(i)); nm.style.borderColor = sqCol(i); tl.appendChild(nm);
                R.tl.forEach(e => { const c = e.s[i] || 'idle', N0 = JOBN[c] || JOBN.idle; used.add(c); const cell = mk('span', 'cl-rp-cell', N0[0]); cell.style.background = N0[2]; cell.title = N0[1]; tl.appendChild(cell); });
            });
            body.append(mk('h3', '', '🕐 一日の流れ'), tl);
            const lg = mk('div', 'cl-rp-lg'); [...used].forEach(c => { const N0 = JOBN[c]; const e = mk('span', '', `${N0[0]} ${N0[1]}`); e.style.borderColor = N0[2]; lg.appendChild(e); }); body.appendChild(lg);
            // 🧢 班ごと
            const cards = mk('div', 'cl-rp-cards');
            v.forEach((g, i) => {
                const S = R.sq[i] || { ord: {}, got: {}, walk: 0, idle: 0, built: 0, crafted: 0, sold: 0, down: 0 }, L = g.find(q => !q.down) || g[0];
                const cd = mk('div', 'cl-rp-card'); cd.style.borderColor = sqCol(i);
                const t = mk('div', 'cl-rp-ct'); const hat = mk('i', 'cl-rp-hat'); hat.style.background = sqCol(i); t.append(hat, mk('b', '', sqName(i)), mk('small', '', g.map(q => (q === L ? '👑' : '') + q.name).join('・'))); cd.appendChild(t);
                const ks = Object.keys(S.ord).sort((a, b) => S.ord[b] - S.ord[a]), mx = Math.max(1, ...ks.map(k => S.ord[k]));
                const ol = mk('div', 'cl-rp-ord');
                if (!ks.length) ol.appendChild(mk('div', 'cl-rp-none', '指図なし'));
                ks.slice(0, 6).forEach(k => { const N0 = JOBN[k] || JOBN.idle, row = mk('div', 'cl-rp-row'), bar = mk('i', ''); bar.style.width = (S.ord[k] / mx * 100) + '%'; bar.style.background = N0[2]; const bw = mk('span', 'cl-rp-bar'); bw.appendChild(bar); row.append(mk('span', 'cl-rp-k', `${N0[0]} ${N0[1]}`), bw, mk('b', '', String(S.ord[k]))); ol.appendChild(row); });
                cd.appendChild(ol);
                const out = [];
                for (const k of Object.keys(S.got).sort((a, b) => S.got[b] - S.got[a]).slice(0, 5)) out.push(`${I[k] ? I[k].ic : '•'}${S.got[k]}`);
                if (S.built) out.push(`🔨${S.built}`); if (S.crafted) out.push(`⚒${S.crafted}`); if (S.sold) out.push(`💰${S.sold}`);
                cd.appendChild(mk('div', 'cl-rp-out', out.length ? out.join('  ') : '－'));
                cd.appendChild(mk('div', 'cl-rp-ft', `🚶 ${Math.round(S.walk)}マス　💤 ${Math.round(S.idle)}秒${S.down ? `　💫 ${S.down}人` : ''}`));
                cards.appendChild(cd);
            });
            body.append(mk('h3', '', '🧢 班ごとの指図'), cards);
            if (R.ev.length) { const ev = mk('div', 'cl-rp-ev'); R.ev.slice(-12).forEach(([t, s]) => ev.appendChild(mk('div', '', `${t < DAY ? '☀' : '🌙'} ${s}`))); body.append(mk('h3', '', '📌 出来事'), ev); }
            body.appendChild(go);
            this.el.dialog.hidden = false; snd('count', { gap: 0 });
        },
        dialog(title, text, buttons, cls, icon) {
            const body = this.el.dbody; body.innerHTML = ''; body.className = 'bg-panel' + (cls ? ' ' + cls : '');
            if (icon) body.append(mk('div', 'cl-dic', icon));
            body.append(mk('h3', '', title)); if (text) { const p = mk('p', '', text); p.style.whiteSpace = 'pre-line'; p.style.textAlign = 'left'; body.appendChild(p); }
            const row = mk('div', 'bg-choice'); buttons.forEach(([t, fn]) => { const b = mk('button', '', t); b.onclick = () => { this.el.dialog.hidden = true; fn(); }; row.appendChild(b); }); body.appendChild(row);
            this.el.dialog.hidden = false;
        },
        // 🏕 始めの説明（2026-12-10）: 短く・1回だけ。くわしくは ❓（help）
        intro(old) {
            let seen = false; try { seen = localStorage.getItem('inamu_cl_intro') === '1'; localStorage.setItem('inamu_cl_intro', '1'); } catch (e) {}
            if (seen && !old) return;
            const warn = old ? '⚠ いなむ～が新しくなったので、新しいマップから始めます。' : '';
            if (seen) { this.dialog('🏕 いなむ～', warn, [['はじめる！', () => {}]]); return; }
            this.dialog('🏕 いなむ～へようこそ！', (warn ? warn + '\n\n' : '') + [
                '👥 人を雇って、木や石を集めて、運んで、建てる。人は自動で働く。',
                '🌙 夜はモンスターが来る。家を建てて、人を守ろう。',
                '❓ くわしくは右上の ❓ から。'
            ].join('\n'), [['はじめる！', () => {}], ['🎓 チュートリアル', () => this.tutorial(true)]]);
        },
        help(first, old) {
            this.dialog(first ? '🏕 いなむ～へようこそ！' : '❓ 遊び方', (old ? '⚠ いなむ～が新しくなったので、新しいマップから始めます。\n\n' : '') + [
                '💾 15秒ごと・とじたとき・ほかのタブに行ったときに、自動で保存される（アカウントがあれば、アカウントにも）。',
                '🛡 夜に やってくる 👾 は 外に いる 人を おそう。夜は みんな 家へ 帰る（家の 寝床が ない人は 🚩旗の まわりに 集まる）。家を 建てて 人を 守ろう。みんな たおれたら 終わり。',
                '📣 司令官が旗から班に指図する。毎朝、昨日の報告が出る。6つの項目を★1〜5で評価できる。★1・2の仕事には力を入れ、★4・5の仕事は腕が上がる。',
                '💪 人は、した仕事の腕が上がって早くなる。人ごとに得意な仕事が1つある。雇えるのは30人まで。',
                '👑 人が30人になると「都づくり」が開く。「👥 人」から、お金で町を強くしたり、記念の建物を建てたりできる。',
                '🍲 研究で、畑・鶏小屋・釣り場・台所が作れる。夕方にごはんを食べた人は、次の日まで仕事が早い。やぐらとごちそうがあると、夕方にお祭りをする。',
                '🛒 3日に1回、行商人が来る。押すと取り引きできる。夕方に帰る。',
                '👀 で 見るだけの 画面に なる。人を 押すと ついて いく。',
                '👥 人は自動で働く。人を押して選んだら、🌲木・🪨岩を押すと とりに行き、地面を押すと そこへ行く（もう一度その人を押すか ✕ で選ぶのをやめる）。',
                '🔧 きずついた建物は、おまかせ・建築・防衛の人が自動でなおす（夜に敵がすぐ近くにいるときは、あとで）。いそぐときは、押して「🔧 なおす」で近くの人がなおしに来る（人を選んでから建物を押してもよい）。',
                '👆 だれも選んでいないときに 🌲木・🪨岩を押すと、近くの とれる人が とりに来る。切り株・かれたしげみを押すと、近くの人が かたづけに来る（かたづけると、もうもどらない）。',
                '📣 下の欄には 指示（📍移動・⛏これをとる・📦運ぶ・🛏休憩）・装備・持ちもの が出る。「🔁 自動」で役わりの仕事にもどる。',
                '🔁 役わりはいくつでも選べる。押した順に優先度 1・2・3…（Shift を押しながら・または 🔗 で同じ優先度）。⚔ 戦い方も人ごとに選べる。',
                '⬚ 範囲選択（PCは Shift を押しながらドラッグ）で何人も選んで、まとめて指示できる。',
                '📦 アイテムは🚩旗（100こ）と 🧰収納箱（50こ）にしまう。となりのマスに立てないと出し入れできない。',
                '🔨 建てる・🔧 作る・🧪 研究するときは、人がしまってある材料を運んで使う。',
                '⛏ 木や岩は、たたくたびに「力」ぶんアイテムがとれる。強い斧・つるはしほど早い。木・しげみは何日かでもどるけれど、岩・鉱石はとるとなくなる。',
                '⛰ 中心から遠いところに、まれに「鉱脈」（4マス）がある。たくさんとれて、とりきっても日がたつと もどる。',
                '🌊 水は わたれない。🦇 コウモリだけ とんで こえる。🌲 木は通りぬけられる。🪨 岩や鉱石は通れない。',
                '⚔ 敵を押すと 1人ずつ 向かう。長押しで 全員。🌑 暗いところの敵は 見えない。',
                '🔧 製造の材料が たりないと、人が 自分で とりに行く。板や布は 自分で 作る順番に入れる。ふだんの材料も すくないときは 採取を 先にする。',
                '🧠 人は 指示や 建てた形を 見て 学ぶ。かしこくなると 指示が なくても 動いて、自分で 建てる。',
                '🧠「しつけ」: みんなの 頭の良さ。上がると できることが ふえて 仕事も はやく なる。売る・やとう・装備を 作る・休む・かたづけるは 人が 自分で 決めて する。',
                '🛏「休憩」はいつでもできる。寝床があれば早く、なければその場でゆっくりHPが回復し、満タンで仕事にもどる（休んでいる間は無防備・家の中の寝床なら安全）。',
                '🩹 「👥 人」で「自動で休憩」をえらぶと、体力が へった人が自分で満タンまで休む。',
                '💰「倉庫・売る」でアイテムを売って、人を雇おう（雇うほど高い）。',
                '🖐 ドラッグでマップを動かす・ホイール／2本指で拡大。🎓 でチュートリアル。'
            ].join('\n'), [['はじめる！', () => {}], ['🎓 チュートリアル', () => this.tutorial(true)]]);
        },
        // ---------------- 🎓 チュートリアル（coach.js の吹き出し） ----------------
        tutorial(skipAsk) {
            if (!window.Coach) return;
            const go = () => {
                if (!this.isOpen()) this.open(true);
                this.newGame(); this.el.dialog.hidden = true; this.tab = null; this.sel = null; this.setTool(null); this.speed = 1; this.renderAll();
                const st = () => this.st, has = t => st().blds.some(b => b.type === t), built = t => st().blds.some(b => b.type === t && b.done);
                Coach.run('colony', 'いなむ～', [
                    { text: 'ようこそ！ まん中の 🚩 が旗。夜に来る 👾 は 人を おそう。家を 建てて みんなを 守ろう。人は自動で働くよ。', next: true },
                    { text: '人を押してみよう！（マップの上の人を押す）', target: '#cl-cv', check: () => !!(this.sel && this.sel.p) },
                    { text: '下に 役わり・指示・装備・持ちもの が出た。みんな 🗡木の剣・🪓木の斧・⛏木のつるはし を持っているよ。', target: '#cl-panel', next: true },
                    { text: '選んだまま、近くの 🌲木 を押そう。その木をとりに行くよ（地面を押すと、そこへ行く）', target: '#cl-cv', check: () => st().ppl.some(p => p.cmd && p.cmd.k === 'gather') },
                    { text: '「🔁 自動」を押すと、役わりの仕事にもどる。もう一度その人を押すか「✕」で、選ぶのをやめられるよ', target: '#cl-toolbar', next: true },
                    { text: '木は「力」ぶんずつとれる（木は10・木の斧は1回で1こ）。とりきると切り株が残り、2日でもどる。とったものは旗にしまう（100こまで）', next: true },
                    { text: 'しまう場所をふやそう。「🔨 建てる」→「🧰 しまう」→「収納箱」をえらんで、旗の近くを押そう', target: '#cl-bar [data-t="build"]', check: () => has('box') },
                    { text: '材料（🪵6）は、人が旗から取り出して運んで建てる。できるまで待とう（右上の ⏩ で速くできる）', check: () => built('box'), enter: () => { this.setTool(null); } },
                    { text: '「🔨 建てる」→「🛏 くらし」→「寝床」も置こう（🪵4 🧵2）', target: '#cl-bar [data-t="build"]', check: () => has('bed') },
                    { text: '「📦 倉庫・売る」でアイテムを売ってお金にしよう（なにか売ってみて）', target: '#cl-bar [data-t="store"]', check: () => st().stats.sold > 0, enter: () => { this.setTool(null); } },
                    { text: '「👥 人」で人を雇おう。雇うほど高くなるよ', target: '#cl-bar [data-t="ppl"]', check: () => st().ppl.length >= 3, enter: () => { if (st().coin < this.hireCost()) st().coin = this.hireCost(); } },
                    { text: '夜はモンスターが来る。「🛏 休憩」でHPが回復する（いつでもできる・寝床があると早い）。体力がへると自分で休む（👥 人 で変えられる）。「⚔ 防衛」の人は夜に戦うよ', next: true },
                    { text: '「🔨 作る」の 作業台 で、石の道具・弓・鞄が作れる。研究所 で研究すると、もっと強いものや建物が作れる。これで準備OK！', next: true }
                ], () => {});
            };
            if (!skipAsk && this.hasSave()) { if (!this.isOpen()) this.open(); this.dialog('🎓 チュートリアル', '新しいマップで始めます（今のマップは消えます）。', [['はじめる', go], ['やめる', () => {}]]); return; }
            go();
        },
        homeRecords() {
            const b = this.best(); let cur = null; try { cur = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch (e) {}
            if (cur && cur.v !== VER) cur = null;
            return [['守りきった夜の最高', `${b.days || 0}回`], ['いまのマップ', cur ? `${cur.day}日目・👥${(cur.ppl || []).length}人` : 'なし'], ['たおしたモンスター', cur ? `${cur.stats.kills}体` : '－']];
        },
        // テスト用: まとめて時間を進める（描かない）
        step(sec, dt) { dt = dt || 0.1; for (let t = 0; t < sec; t += dt) this.update(dt); }
    };
    CL.DATA = { FORE, BELT_MAX, CITY, CITY_MAX, MAXP, SK, SK_LV, RATE, FOC_MAX, TOWN, N, B, R, RC, I, MON, NODE, DAY, NIGHT };
    window.Colony = CL;
})();
