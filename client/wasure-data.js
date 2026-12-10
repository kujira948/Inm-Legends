// =====================================================================
// 🪢 わすれ野 表（2026-12-10・1段め）: マス・持ち物・作り方・わすれもの・相棒の札と画面の文
//   設計は docs/WASURENO.md・WASURENO-DATA.md・WASURENO-DESIGN.md。画面を使わない（node のテストでも読む）
// =====================================================================
(function (root) {
    'use strict';
    // 🧱 マス。solid: ふつうのかべ・plat: 上からだけ乗れる・hard: 掘る秒数のもと・tier: いる道具の段・drop: 出る物
    const T = { AIR: 0, DIRT: 1, GRASS: 2, STONE: 3, ROOT: 4, COAL: 5, COPPER: 6, TRUNK: 7, LEAF: 8, BEDROCK: 9, PLANK: 10, TORCH: 11, BENCH: 12, FURNACE: 13, CHEST: 14, BED: 15, DOOR: 16, DOOR_OPEN: 17, LID: 18, LID_OPEN: 19, PLAT: 20, MUSH: 21, SBRICK: 22 };
    const TILES = {
        [T.AIR]: { name: '' },
        [T.DIRT]: { name: '土', solid: 1, hard: 0.8, tier: 0, drop: 'dirt' },
        [T.GRASS]: { name: '草の土', solid: 1, hard: 0.8, tier: 0, drop: 'dirt' },
        [T.STONE]: { name: '石', solid: 1, hard: 3, tier: 1, drop: 'stone' },
        [T.ROOT]: { name: '根', solid: 1, hard: 2.5, tier: 0, drop: 'wood' },
        [T.COAL]: { name: '石炭', solid: 1, hard: 3, tier: 1, drop: 'coal', ore: 1 },
        [T.COPPER]: { name: '銅鉱', solid: 1, hard: 4, tier: 2, drop: 'cuore', ore: 1 },
        [T.TRUNK]: { name: '木', hard: 2.4, tier: 0, drop: 'wood', tree: 1 },
        [T.LEAF]: { name: '葉', hard: 0.3, tier: 0, drop: null, tree: 1 },
        [T.BEDROCK]: { name: '', solid: 1, hard: 1e9, tier: 99 },
        [T.PLANK]: { name: '木の板', solid: 1, hard: 1.2, tier: 0, drop: 'wood' },
        [T.TORCH]: { name: '明かり', hard: 0.2, tier: 0, drop: 'torch', light: 9 },
        [T.BENCH]: { name: '作業台', hard: 0.8, tier: 0, drop: 'bench', station: 'bench' },
        [T.FURNACE]: { name: 'かまど', hard: 1.5, tier: 0, drop: 'furnace', station: 'furnace', light: 4 },
        [T.CHEST]: { name: '箱', hard: 0.8, tier: 0, drop: 'chest' },
        [T.BED]: { name: '寝床', hard: 0.8, tier: 0, drop: 'bed' },
        [T.DOOR]: { name: '扉', solid: 1, hard: 0.8, tier: 0, drop: 'door', toggle: T.DOOR_OPEN },
        [T.DOOR_OPEN]: { name: '扉', hard: 0.8, tier: 0, drop: 'door', toggle: T.DOOR },
        [T.LID]: { name: 'ふた', solid: 1, hard: 0.8, tier: 0, drop: 'lid', toggle: T.LID_OPEN },
        [T.LID_OPEN]: { name: 'ふた', hard: 0.8, tier: 0, drop: 'lid', toggle: T.LID },
        [T.PLAT]: { name: '足場', plat: 1, hard: 0.3, tier: 0, drop: 'plat' },
        [T.MUSH]: { name: 'きのこ', hard: 0.1, tier: 0, drop: 'mush' },
        [T.SBRICK]: { name: '石のかべ', solid: 1, hard: 2, tier: 1, drop: 'stone' }
    };
    // 🎒 持ち物。place: 置くとなるマス・tool: つるはし（段と力）・weapon: 剣（攻撃）・heal: 食べると回復・mask: 霧にたえる秒
    const ITEMS = {
        dirt: { name: '土', place: T.DIRT },
        stone: { name: '石', place: T.SBRICK },
        wood: { name: '木', place: T.PLANK },
        coal: { name: '石炭' },
        cuore: { name: '銅鉱' },
        copper: { name: '銅' },
        fogball: { name: '霧玉' },
        cloth: { name: '古布' },
        shard: { name: '陶片' },
        bamboo: { name: '竹骨' },
        thread: { name: '糸' },
        mush: { name: 'きのこ', heal: 15 },
        torch: { name: '明かり', place: T.TORCH },
        bench: { name: '作業台', place: T.BENCH },
        furnace: { name: 'かまど', place: T.FURNACE },
        chest: { name: '箱', place: T.CHEST },
        bed: { name: '寝床', place: T.BED },
        door: { name: '扉', place: T.DOOR },
        lid: { name: 'ふた', place: T.LID },
        plat: { name: '足場', place: T.PLAT },
        pick1: { name: '木のつるはし', tool: { tier: 1, power: 1.5 } },
        pick2: { name: '石のつるはし', tool: { tier: 2, power: 2.2 } },
        pick3: { name: '銅のつるはし', tool: { tier: 3, power: 3 } },
        sword1: { name: '木の剣', weapon: 8 },
        sword2: { name: '石の剣', weapon: 11 },
        sword3: { name: '銅の剣', weapon: 15 },
        mask: { name: '布の口おおい', mask: 8 },
        glove: { name: '片方の手袋', keep: 1 },
        cup: { name: '湯のみ', keep: 1 },
        kitetail: { name: '凧の尾', keep: 1 },
        spool: { name: '糸巻き', keep: 1 }
    };
    const HAND = { tier: 0, power: 1, dmg: 3 };
    // 🔨 作り方。at: 作る所（なしは手）・n: できる数
    const RECIPES = [
        { out: 'bench', at: null, need: { wood: 10 } },
        { out: 'torch', at: null, n: 3, need: { wood: 1, coal: 1 } },
        { out: 'pick1', at: 'bench', need: { wood: 16 } },
        { out: 'sword1', at: 'bench', need: { wood: 16 } },
        { out: 'plat', at: 'bench', n: 4, need: { wood: 1 } },
        { out: 'door', at: 'bench', need: { wood: 6 } },
        { out: 'lid', at: 'bench', need: { wood: 4 } },
        { out: 'chest', at: 'bench', need: { wood: 8 } },
        { out: 'bed', at: 'bench', need: { wood: 12 } },
        { out: 'furnace', at: 'bench', need: { stone: 20, wood: 5 } },
        { out: 'pick2', at: 'bench', need: { stone: 12, wood: 4 } },
        { out: 'sword2', at: 'bench', need: { stone: 14, wood: 2 } },
        { out: 'copper', at: 'furnace', need: { cuore: 2 } },
        { out: 'pick3', at: 'bench', need: { copper: 12, wood: 4 } },
        { out: 'sword3', at: 'bench', need: { copper: 14, wood: 2 } },
        { out: 'mask', at: 'bench', need: { cloth: 2, fogball: 1 } }
    ];
    // 👾 わすれもの（1段め: 草地の3つと根の層の1つ）。where: 'day'（地上の昼）・'dusk'（地上の夕方）・'deep'（地下）
    const FOES = {
        glove: { name: 'かた手袋', hp: 18, atk: 8, where: 'day', w: 0.9, h: 0.8, speed: 2.2, drop: { cloth: 1 }, item: 'glove' },
        cup: { name: 'ころがり湯のみ', hp: 24, atk: 10, where: 'day', w: 0.8, h: 0.7, speed: 3, drop: { shard: 2 }, item: 'cup' },
        kite: { name: 'やぶれ凧', hp: 22, atk: 12, where: 'dusk', w: 1, h: 1, speed: 3.4, fly: 1, drop: { bamboo: 1 }, item: 'kitetail' },
        lint: { name: '糸くず', hp: 40, atk: 14, where: 'deep', w: 0.8, h: 0.8, speed: 1.8, drop: { thread: 2 }, item: 'spool' }
    };
    // 🏷 相棒の札（1段め: 10まい）。順が小さいほど先に出す（霧だけ一番先）
    const MARKS = { fog: 0, red: 1, surprise: 2, sweat: 3, idea: 4, point: 5, question: 6, thanks: 7, note: 8, sad: 9 };
    const PAL_COLORS = [
        { name: 'うすい苔色', body: '#b7c4a3', shade: '#8a9a7c', ear: '#d8e2c8' },
        { name: '灰青', body: '#a9b8c4', shade: '#7d8d9b', ear: '#d2dce4' },
        { name: '枯れ草', body: '#d6c690', shade: '#a99868', ear: '#ece2bf' },
        { name: 'くすんだ桃', body: '#d3aaa4', shade: '#a8817b', ear: '#ecd2cc' },
        { name: '墨', body: '#6b665e', shade: '#48443e', ear: '#8e887e' }
    ];
    // ⏱ 時間（秒）。1日目だけ昼が長く、霧がゆっくり
    const TIME = { DAY: 420, DAY1: 600, DUSK: 60, NIGHT: 240, MORN: 30, FOG_SPEED: 5, ENDURE: 3, FOG_HURT: 0.08, CLEAR: 3 };
    // 🎯 右上の目当て（1行）
    const GOALS = [
        { id: 'wood', text: '木を切って、木を10こ集める', done: s => (s.got.wood || 0) >= 10 },
        { id: 'bench', text: 'Eを開いて、作業台を作って置く', done: s => s.made.bench },
        { id: 'pick', text: '木のつるはしを作る', done: s => s.made.pick1 },
        { id: 'stone', text: '石を掘る', done: s => (s.got.stone || 0) >= 1 },
        { id: 'torch', text: '石炭を見つけて、明かりを作る', done: s => s.made.torch },
        { id: 'night', text: '霧が来たら、ほら穴か家に入る', done: s => s.day >= 2 },
        { id: 'copper', text: '根の層で銅鉱を探す', done: s => (s.got.cuore || 0) >= 1 },
        { id: 'bed', text: '寝床を作って、部屋に置く', done: s => s.made.bed }
    ];
    // 📖 画面の文（12行まで）
    const TEXT = {
        how: '霧の夜は地上に出られない。昼に掘って集め、夕方にはほら穴か家へ入る。\nA D で歩く・スペースで跳ぶ・左クリックで掘る・右クリックで置く・Eで持ち物と作る・Qで相棒。\n相棒はあなたのくせを覚えて、手伝い方が変わる。覚えたことは手帳に書いてある。',
        wake: 'もやの先に、丸まった生き物がいる。\n名前と色を選ぶと、目をさます。',
        fogSoon: '霧が来る',
        fogIn: '霧の中',
        learned: 'しっぽを結んだ',
        forgot: '土地が少し忘れた'
    };
    const api = { T, TILES, ITEMS, HAND, RECIPES, FOES, MARKS, PAL_COLORS, TIME, GOALS, TEXT };
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    else root.WasureData = api;
})(typeof window !== 'undefined' ? window : globalThis);
