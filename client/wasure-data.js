// =====================================================================
// 🪢 わすれ野 表（2026-12-11・3段め）: マス・持ち物・作り方・わすれもの・大わすれ・住人・お守り・相棒の札と画面の文
//   設計は docs/WASURENO.md・WASURENO-DATA.md・WASURENO-DESIGN.md。画面を使わない（node のテストでも読む）
// =====================================================================
(function (root) {
    'use strict';
    // 🧱 マス。solid: ふつうのかべ・plat: 上からだけ乗れる・hard: 掘る秒数のもと・tier: いる道具の段・drop: 出る物
    const T = { AIR: 0, DIRT: 1, GRASS: 2, STONE: 3, ROOT: 4, COAL: 5, COPPER: 6, TRUNK: 7, LEAF: 8, BEDROCK: 9, PLANK: 10, TORCH: 11, BENCH: 12, FURNACE: 13, CHEST: 14, BED: 15, DOOR: 16, DOOR_OPEN: 17, LID: 18, LID_OPEN: 19, PLAT: 20, MUSH: 21, SBRICK: 22,
        // 2段め
        WATER: 23, SAND: 24, CLAY: 25, IRON: 26, AMBER: 27, QUARTZ: 28, SNOW: 29, REED: 30, TALL: 31, THICK: 32, TDOOR: 33, GATE: 34, OLDWALL: 35, BARRIER: 36, RAIL: 37, ALTAR: 38, ANVIL: 39, LOOM: 40, DESK: 41, BRICK: 42, GLASSW: 43, PINE: 44, SNOWLEAF: 45 };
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
        [T.SBRICK]: { name: '石のかべ', solid: 1, hard: 2, tier: 1, drop: 'stone' },
        [T.WATER]: { name: '水', water: 1, hard: 1e9, tier: 99 },
        [T.SAND]: { name: '砂', solid: 1, hard: 0.6, tier: 0, drop: 'sand' },
        [T.CLAY]: { name: '粘土', solid: 1, hard: 1, tier: 0, drop: 'clay' },
        [T.IRON]: { name: '鉄鉱', solid: 1, hard: 6, tier: 3, drop: 'ironore', ore: 1 },
        [T.AMBER]: { name: '琥珀', solid: 1, hard: 9, tier: 4, drop: 'amber', ore: 1 },
        [T.QUARTZ]: { name: '石英', solid: 1, hard: 4, tier: 2, drop: 'quartz', ore: 1 },
        [T.SNOW]: { name: '雪', solid: 1, hard: 0.5, tier: 0, drop: 'snow' },
        [T.REED]: { name: 'あし', hard: 0.1, tier: 0, drop: 'reed' },
        [T.TALL]: { name: '草', hard: 0.1, tier: 0, drop: 'grass' },
        // 道をふさぐ物: 太い根は糸切りばさみで切れる・糸の扉は雨の骨で開く・改札は泡の面で通れる
        [T.THICK]: { name: '太い根', solid: 1, hard: 1e9, tier: 99, gate: 'scissors' },
        [T.TDOOR]: { name: '糸の扉', solid: 1, hard: 1e9, tier: 99, gate: 'rainbone' },
        [T.GATE]: { name: '改札', solid: 1, hard: 1e9, tier: 99, gate: 'bubblemask' },
        [T.OLDWALL]: { name: '古いかべ', solid: 1, hard: 1e9, tier: 99 },
        [T.BARRIER]: { name: '糸のかべ', solid: 1, hard: 1e9, tier: 99 },
        [T.RAIL]: { name: '線路', plat: 1, hard: 1.5, tier: 1, drop: null },
        [T.ALTAR]: { name: '台', hard: 1e9, tier: 99 },
        [T.ANVIL]: { name: 'かなとこ', hard: 2, tier: 0, drop: 'anvil', station: 'anvil' },
        [T.LOOM]: { name: '機織り', hard: 1, tier: 0, drop: 'loom', station: 'loom' },
        [T.DESK]: { name: '思い出の机', hard: 1, tier: 0, drop: 'desk', station: 'desk' },
        [T.BRICK]: { name: 'レンガ', solid: 1, hard: 2.5, tier: 1, drop: 'brick' },
        [T.GLASSW]: { name: '窓', solid: 1, hard: 0.5, tier: 0, drop: 'glass' },
        [T.PINE]: { name: '松', hard: 2.4, tier: 0, drop: 'wood', tree: 1 },
        [T.SNOWLEAF]: { name: '雪の葉', hard: 0.3, tier: 0, drop: null, tree: 1 }
    };
    const STATION_JP = { bench: '作業台', furnace: 'かまど', anvil: 'かなとこ', loom: '機織り', desk: '思い出の机' };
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
        spool: { name: '糸巻き', keep: 1 },
        // ---- 2段め: 材料 ----
        sand: { name: '砂', place: T.SAND }, clay: { name: '粘土', place: T.CLAY }, snow: { name: '雪', place: T.SNOW },
        ironore: { name: '鉄鉱' }, iron: { name: '鉄' }, amber: { name: '琥珀' }, amberplate: { name: '琥珀の板' }, quartz: { name: '石英' },
        glass: { name: '硝子', place: T.GLASSW }, brick: { name: 'レンガ', place: T.BRICK },
        reed: { name: 'あし' }, grass: { name: '草' }, sap: { name: '樹液' }, fabric: { name: '布' },
        leather: { name: '硬革' }, glassbit: { name: '硝子片' }, gear: { name: '歯車' }, spring: { name: 'ばね' }, rust: { name: '錆粉' },
        ticket: { name: '切符', keep: 1 },
        // 食べ物
        salve: { name: '傷薬', heal: 40 }, cmush: { name: '焼ききのこ', heal: 30 }, sapcandy: { name: '樹液あめ', heal: 20 }, reedbake: { name: 'あしの包み焼き', heal: 35 },
        // 置く物
        anvil: { name: 'かなとこ', place: T.ANVIL }, loom: { name: '機織り', place: T.LOOM }, desk: { name: '思い出の机', place: T.DESK },
        // 道具・武器。wk: 武器の形（剣・槍・槌・弓・投げ糸）
        pick4: { name: '鉄のつるはし', tool: { tier: 4, power: 4.2 } },
        pick5: { name: '琥珀のつるはし', tool: { tier: 5, power: 5.5 } },
        sword4: { name: '鉄の剣', weapon: 21 }, sword5: { name: '琥珀の剣', weapon: 29 },
        spear1: { name: '木の槍', weapon: 9, wk: 'spear' }, spear2: { name: '石の槍', weapon: 12, wk: 'spear' }, spear3: { name: '銅の槍', weapon: 17, wk: 'spear' }, spear4: { name: '鉄の槍', weapon: 23, wk: 'spear' }, spear5: { name: '琥珀の槍', weapon: 32, wk: 'spear' },
        bow1: { name: '木の弓', weapon: 6, wk: 'bow' }, bow3: { name: '銅の弓', weapon: 12, wk: 'bow' }, bow4: { name: '鉄の弓', weapon: 17, wk: 'bow' }, bow5: { name: '琥珀の弓', weapon: 23, wk: 'bow' },
        arrow: { name: '竹の矢', arrow: 0 }, arrowI: { name: '鉄の矢', arrow: 6 },
        // 防具。slot: 頭・胴・足
        suit: { name: '布の服', armor: 3, slot: 'body' },
        cuH: { name: '銅の頭', armor: 2, slot: 'head' }, cuB: { name: '銅の胴', armor: 4, slot: 'body' }, cuL: { name: '銅の足', armor: 2, slot: 'legs' },
        feH: { name: '鉄の頭', armor: 4, slot: 'head' }, feB: { name: '鉄の胴', armor: 8, slot: 'body' }, feL: { name: '鉄の足', armor: 4, slot: 'legs' },
        amH: { name: '琥珀の頭', armor: 6, slot: 'head' }, amB: { name: '琥珀の胴', armor: 12, slot: 'body' }, amL: { name: '琥珀の足', armor: 6, slot: 'legs' },
        returnthread: { name: '帰り糸', ret: 1 },
        // 大わすれを呼ぶ品
        wetticket: { name: 'ぬれた切符' }, emptyspool: { name: 'からの糸巻き' }, shiplamp: { name: '船の灯' }, lastcoal: { name: '最後の石炭' }, coldmeal: { name: '冷めたごはん' },
        // 大わすれがくれる物（key: なくならない・材料にしても減らない）
        spearU: { name: '待ち傘', weapon: 19, wk: 'spear', keep: 1 }, scissors: { name: '糸切りばさみ', weapon: 24, cd: 0.3, keep: 1 }, anchor: { name: 'いかりの綱', weapon: 22, wk: 'line', keep: 1 }, whistle: { name: '汽笛', weapon: 60, wk: 'hammer', keep: 1 },
        rainbone: { name: '雨の骨', key: 1, keep: 1 }, windthread: { name: '巻き糸', key: 1, keep: 1 }, bubblemask: { name: '泡の面', key: 1, keep: 1 }, steamheart: { name: '蒸気の心', key: 1, keep: 1 }, tablecloth: { name: '食卓の布', key: 1, keep: 1 },
        // 住人の品
        wallet: { name: '古い財布', keep: 1 }, burntglove: { name: '焼けた手ぶくろ', keep: 1 }, thimble: { name: '指ぬき', keep: 1 }, smearmap: { name: 'にじんだ地図', keep: 1 }, punch: { name: '切符ばさみ', keep: 1 },
        // わすれものの品（2段め）
        broom: { name: 'ほうきの柄', keep: 1 }, uhandle: { name: '傘の持ち手', keep: 1 }, bell: { name: '鈴', keep: 1 }, sandal: { name: 'わらじ', keep: 1 }, boot: { name: '長靴', keep: 1 }, hook: { name: '釣り針', keep: 1 }, bcap: { name: 'びんのふた', keep: 1 },
        oldkey: { name: '古い鍵', keep: 1 }, pin: { name: '待ち針', keep: 1 }, watch: { name: '懐中時計', keep: 1 }, screw: { name: '人形のねじ', keep: 1 }, hoop: { name: '桶のたが', keep: 1 }, wheel: { name: '車輪', keep: 1 }
    };
    // 🧿 お守り（思い出の机で、わすれものの品から作る。つけられるのは3つ）
    const CHARMS = {
        warmc: { name: '片手のぬくもり', from: 'glove', need: { fabric: 2 }, text: '攻撃が5%強い' },
        cupc: { name: '割れない湯のみ', from: 'cup', need: { copper: 4 }, text: '食べ物の回復が25%多い' },
        kitec: { name: 'たこ糸', from: 'kitetail', need: { thread: 10 }, text: '空中でもう1回跳べる' },
        sweepc: { name: '庭そうじ', from: 'broom', need: { wood: 10 }, text: '落ちた物を10マスから集める' },
        rainc: { name: '雨やどり', from: 'uhandle', need: { fabric: 4 }, text: 'ゆっくり落ちる。落ちても痛くない' },
        bellc: { name: '迷わない鈴', from: 'bell', need: { copper: 6 }, text: '地図に宝が出る' },
        warajic: { name: 'ふたりのわらじ', from: 'sandal', need: { reed: 8 }, text: '相棒が近いと歩くのが12%速い' },
        bootc: { name: '片方の長靴', from: 'boot', need: { leather: 4 }, text: '水の中が速い・息が20秒長い' },
        keyc: { name: '鍵束', from: 'oldkey', need: { iron: 6 }, text: '古い箱の中身が多い' },
        pinc: { name: '針山', from: 'pin', need: { fabric: 4 }, text: 'さわった相手に12の痛み' },
        watchc: { name: '5分前', from: 'watch', need: { gear: 8 }, text: '倒れる攻撃を1日に1回だけ止める' },
        screwc: { name: '油さし', from: 'screw', need: { rust: 6 }, text: '掘るのと攻撃が12%速い' }
    };
    for (const k in CHARMS) ITEMS[k] = { name: CHARMS[k].name, charm: k, keep: 1 };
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
        { out: 'mask', at: 'bench', need: { cloth: 2, fogball: 1 } },
        // ---- 2段め ----
        { out: 'salve', at: null, need: { grass: 3, shard: 1 } },
        { out: 'spear1', at: 'bench', need: { wood: 18 } },
        { out: 'bow1', at: 'bench', need: { wood: 12 } },
        { out: 'arrow', at: 'bench', n: 20, need: { wood: 2, bamboo: 1 } },
        { out: 'spear2', at: 'bench', need: { stone: 10, wood: 8 } },
        { out: 'spear3', at: 'bench', need: { copper: 10, wood: 8 } },
        { out: 'bow3', at: 'bench', need: { copper: 8, bamboo: 4, thread: 6 } },
        { out: 'loom', at: 'bench', need: { wood: 12, thread: 4 } },
        { out: 'desk', at: 'bench', need: { wood: 20, copper: 4 } },
        { out: 'anvil', at: 'bench', need: { iron: 8, stone: 10 } },
        { out: 'cuH', at: 'bench', need: { copper: 10, fabric: 2 } }, { out: 'cuB', at: 'bench', need: { copper: 16, fabric: 4 } }, { out: 'cuL', at: 'bench', need: { copper: 10, fabric: 2 } },
        { out: 'wetticket', at: 'bench', need: { bamboo: 6, cloth: 6, copper: 5 } },
        { out: 'iron', at: 'furnace', need: { ironore: 2, coal: 1 } },
        { out: 'glass', at: 'furnace', need: { quartz: 1, sand: 2 } },
        { out: 'brick', at: 'furnace', n: 2, need: { clay: 2 } },
        { out: 'amberplate', at: 'furnace', need: { amber: 2, sap: 1 } },
        { out: 'cmush', at: 'furnace', need: { mush: 2 } },
        { out: 'sapcandy', at: 'furnace', need: { sap: 2 } },
        { out: 'reedbake', at: 'furnace', need: { reed: 2, mush: 1 } },
        { out: 'fabric', at: 'loom', need: { thread: 3 } },
        { out: 'fabric', at: 'loom', need: { cloth: 2 } },
        { out: 'suit', at: 'loom', need: { fabric: 8 } },
        { out: 'returnthread', at: 'loom', need: { thread: 5, fogball: 1 } },
        { out: 'emptyspool', at: 'loom', need: { thread: 20, rainbone: 1 } },
        { out: 'pick4', at: 'anvil', need: { iron: 12, wood: 4 } }, { out: 'sword4', at: 'anvil', need: { iron: 14, wood: 2 } }, { out: 'spear4', at: 'anvil', need: { iron: 10, wood: 8 } }, { out: 'bow4', at: 'anvil', need: { iron: 8, bamboo: 4, thread: 6 } },
        { out: 'arrowI', at: 'anvil', n: 20, need: { iron: 1, bamboo: 1 } },
        { out: 'feH', at: 'anvil', need: { iron: 10, fabric: 2 } }, { out: 'feB', at: 'anvil', need: { iron: 16, fabric: 4 } }, { out: 'feL', at: 'anvil', need: { iron: 10, fabric: 2 } },
        { out: 'pick5', at: 'anvil', need: { amberplate: 12, wood: 4 } }, { out: 'sword5', at: 'anvil', need: { amberplate: 14, wood: 2 } }, { out: 'spear5', at: 'anvil', need: { amberplate: 10, wood: 8 } }, { out: 'bow5', at: 'anvil', need: { amberplate: 8, bamboo: 4, thread: 6 } },
        { out: 'amH', at: 'anvil', need: { amberplate: 10, fabric: 2 } }, { out: 'amB', at: 'anvil', need: { amberplate: 16, fabric: 4 } }, { out: 'amL', at: 'anvil', need: { amberplate: 10, fabric: 2 } },
        { out: 'shiplamp', at: 'anvil', need: { glass: 6, iron: 8, windthread: 1 } },
        { out: 'lastcoal', at: 'anvil', need: { coal: 30, iron: 15, bubblemask: 1 } },
        { out: 'coldmeal', at: 'desk', need: { cmush: 1, sapcandy: 1, reedbake: 1 } }
    ];
    for (const k in CHARMS) RECIPES.push({ out: k, at: 'desk', need: Object.assign({ [CHARMS[k].from]: 1 }, CHARMS[k].need) });
    // 👾 わすれもの（1段め: 草地の3つと根の層の1つ）。where: 'day'（地上の昼）・'dusk'（地上の夕方）・'deep'（地下）
    const FOES = {
        glove: { name: 'かた手袋', hp: 18, atk: 8, where: 'day', w: 0.9, h: 0.8, speed: 2.2, drop: { cloth: 1 }, item: 'glove' },
        cup: { name: 'ころがり湯のみ', hp: 24, atk: 10, where: 'day', w: 0.8, h: 0.7, speed: 3, drop: { shard: 2 }, item: 'cup' },
        kite: { name: 'やぶれ凧', hp: 22, atk: 12, where: 'dusk', w: 1, h: 1, speed: 3.4, fly: 1, drop: { bamboo: 1 }, item: 'kitetail' },
        lint: { name: '糸くず', hp: 40, atk: 14, where: 'deep', w: 0.8, h: 0.8, speed: 1.8, drop: { thread: 2 }, item: 'spool' },
        // ---- 2段め ----
        broom: { name: 'はき残しのほうき', hp: 30, atk: 11, w: 0.7, h: 1.5, speed: 2, drop: { grass: 3 }, item: 'broom' },
        umbrella: { name: 'ひとり傘', hp: 34, atk: 14, w: 1, h: 1.6, speed: 2.2, drop: { bamboo: 2 }, item: 'uhandle' },
        bell: { name: '迷い鈴', hp: 26, atk: 6, w: 0.8, h: 0.9, speed: 2, drop: { cuore: 2 }, item: 'bell' },
        sandal: { name: '片われわらじ', hp: 30, atk: 13, w: 0.9, h: 0.5, speed: 2.4, drop: { reed: 2 }, item: 'sandal' },
        boot: { name: 'しずみ長靴', hp: 46, atk: 15, w: 0.8, h: 1.1, speed: 1, drop: { leather: 1 }, item: 'boot' },
        rod: { name: 'から釣り竿', hp: 40, atk: 14, w: 0.6, h: 1.8, speed: 2, drop: { thread: 2 }, item: 'hook' },
        bottle: { name: '空びん', hp: 36, atk: 12, w: 0.6, h: 1, speed: 1.6, drop: { glassbit: 1 }, item: 'bcap' },
        keys: { name: '鍵束', hp: 48, atk: 17, w: 0.9, h: 0.9, speed: 2.2, drop: { gear: 1 }, item: 'oldkey' },
        pin: { name: '針山', hp: 56, atk: 18, w: 1, h: 0.9, speed: 0.8, drop: { spring: 1 }, item: 'pin' },
        clock: { name: '止まり時計', hp: 80, atk: 22, w: 1.1, h: 1.4, speed: 0, drop: { gear: 2 }, item: 'watch' },
        doll: { name: '錆び人形', hp: 110, atk: 26, w: 0.9, h: 1.8, speed: 0.9, drop: { rust: 2 }, item: 'screw' },
        well: { name: 'つるべ', hp: 90, atk: 24, w: 1, h: 1.2, speed: 3, drop: { thread: 3 }, item: 'hoop' },
        cart: { name: '迷いトロッコ', hp: 130, atk: 30, w: 1.8, h: 1.3, speed: 9, drop: { ironore: 3 }, item: 'wheel' },
        shade: { name: '影の客', hp: 15, atk: 12, w: 0.8, h: 1.7, speed: 2.2, drop: {}, item: null },
        boss: { name: '', hp: 1, atk: 0, w: 1, h: 1, speed: 0, drop: {}, item: null }
    };
    // 👑 大わすれ（2段め: 本道の1〜4と、寄り道の食べ残しの食卓）。main: 本道（倒すと相棒が同時に使えることが1つ増える）
    const BOSSES = {
        umbrella: { name: '待ちぼうけの傘', hp: 1500, atk: [18, 24], w: 3, h: 4.5, summon: 'wetticket', main: 1, reward: { spearU: 1, rainbone: 1 }, place: '霧の林の古い停留所', end: '傘の下の雨がやんだ。小さな赤い傘が1本残った' },
        wheel: { name: '止まらない糸車', hp: 2600, atk: [26, 32], w: 3.6, h: 3.6, summon: 'emptyspool', main: 1, reward: { scissors: 1, windthread: 1, thimble: 1 }, place: '根の層の糸の部屋', end: '糸車が止まった。小さな子どもの服が1枚残った' },
        ship: { name: '沈んだままの船', hp: 3600, atk: [32, 40], w: 8, h: 3.5, summon: 'shiplamp', main: 1, reward: { anchor: 1, bubblemask: 1 }, place: '湖の底', end: '船の灯が消えた。だれかの帽子が浮かんできた' },
        train: { name: '迎えの来ない汽車', hp: 4800, atk: [38, 48], w: 12, h: 3, summon: 'lastcoal', main: 1, reward: { whistle: 1, steamheart: 1, punch: 1 }, place: '石の層の終着駅', end: '汽車が止まった。ホームに切符が1枚落ちていた' },
        table: { name: '食べ残しの食卓', hp: 1800, atk: [20, 28], w: 5, h: 2.4, summon: 'coldmeal', main: 0, bond: 1, reward: { tablecloth: 1 }, place: '根の層のかくれた家', end: '食卓に、いすが2つ並んだ' }
    };
    // 🏠 住人（1部屋に1人。初めは名前も仕事も忘れている。品をわたすと思い出す）
    const RESIDENTS = {
        seller: { name: '物売り', item: 'wallet', when: '部屋が1つできる', job: '売り買い' },
        smith: { name: 'かじ屋', item: 'burntglove', when: '鉄を20こ集める', job: '武器を強くする' },
        sewer: { name: 'ぬい手', item: 'thimble', when: '止まらない糸車のあと', job: '服と相棒のかざり' },
        mapper: { name: '地図かき', item: 'smearmap', when: '3つの場所を見る', job: '地図' },
        conductor: { name: '車しょう', item: 'punch', when: '迎えの来ない汽車のあと', job: '線路で早く行ける' }
    };
    // 🏷 相棒の札（1段め: 10まい）。順が小さいほど先に出す（霧だけ一番先）
    const MARKS = { fog: 0, red: 1, surprise: 2, sweat: 3, idea: 4, point: 5, question: 6, thanks: 7, note: 8, sad: 9, angry: 10, food: 11, home: 12, hand: 13, sleepy: 14, oldknot: 15 };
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
        { id: 'bed', text: '寝床を作って、部屋に置く', done: s => s.made.bed },
        { id: 'iron', text: '枯れ砂か石の層で鉄鉱を探して、かまどで鉄にする', done: s => s.made.iron },
        { id: 'anvil', text: 'かなとこを作る', done: s => s.made.anvil },
        { id: 'boss1', text: 'ぬれた切符を作って、霧の林の古い停留所の台に置く', done: s => s.beaten.umbrella },
        { id: 'room', text: '扉・明かり・寝床のある部屋を作る', done: s => s.roomN >= 1 },
        { id: 'boss2', text: '雨の骨で糸の扉を開けて、からの糸巻きを置く', done: s => s.beaten.wheel },
        { id: 'stone', text: '糸切りばさみで太い根を切って、石の層へ', done: s => (s.got.amber || 0) >= 1 },
        { id: 'boss3', text: '船の灯を作って、湖の底の台に置く', done: s => s.beaten.ship },
        { id: 'boss4', text: '泡の面で地下の湖をこえて、終着駅に最後の石炭を置く', done: s => s.beaten.train }
    ];
    // 📖 画面の文（12行まで）
    const TEXT = {
        how: '霧の夜は地上に出られない。昼に掘って集め、夕方にはほら穴か家へ入る。\nA D で歩く・スペースで跳ぶ・左クリックで掘る・右クリックで置く・Eで持ち物と作る・Qで相棒・Mで地図。\n相棒はあなたのくせを覚えて、手伝い方が変わる。覚えたことは手帳に書いてある。\n水の中ではスペースで泳ぐ。\n釣り竿は水に向けて右クリック。浮きがしずんだら、もう一度押す。鍬で畑を作り、種をまく。料理は鍋で作る。息がなくなる前に上がる。',
        wake: 'もやの先に、丸まった生き物がいる。\n名前と色を選ぶと、目をさます。',
        fogSoon: '霧が来る',
        fogIn: '霧の中',
        learned: 'しっぽを結んだ',
        forgot: '土地が少し忘れた'
    };
    // =================== 3段め（2026-12-11）: 浮かぶ庭・沈んだ町・白い底・大わすれ5〜8と寄り道3体・釣り・畑・料理・家具 ===================
    Object.assign(T, { STEAM: 46, SKYSTONE: 47, BLUEORE: 48, PFLOWER: 49, FEATHERG: 50, SHINGLE: 51, MUD: 52, COBBLE: 53, TOWNWALL: 54, SHELF: 55, LAMP: 56, SILVERORE: 57, RUBY: 58, WHITELINE: 59, WHITE: 60, WHITESTONE: 61, LINE: 62, WHITEWALL: 63, SOIL: 64, CROP: 65, POT: 66, STEAMF: 67, OLDF: 68,
        CHAIRF: 69, TABLEF: 70, SHELFF: 71, LAMPF: 72, CLOCKF: 73, POTF: 74, RUGF: 75, FRAMEF: 76 });
    Object.assign(TILES, {
        [T.STEAM]: { name: '湯気', steam: 1, hard: 1e9, tier: 99 },
        [T.SKYSTONE]: { name: '浮き石', solid: 1, hard: 3, tier: 1, drop: 'stone' },
        [T.BLUEORE]: { name: '蒼鉄鉱', solid: 1, hard: 11, tier: 5, drop: 'blueore', ore: 1 },
        [T.PFLOWER]: { name: '紙の花', hard: 0.1, tier: 0, drop: 'pflower' },
        [T.FEATHERG]: { name: '羽の草', hard: 0.1, tier: 0, drop: 'feather' },
        [T.SHINGLE]: { name: '瓦の屋根', solid: 1, hard: 1e9, tier: 99, gate: 'citykey' },
        [T.MUD]: { name: '泥', solid: 1, hard: 1.2, tier: 0, drop: 'dirt' },
        [T.COBBLE]: { name: '石だたみ', solid: 1, hard: 3, tier: 1, drop: 'stone' },
        [T.TOWNWALL]: { name: '古れんが', solid: 1, hard: 6, tier: 2, drop: 'brick' },
        [T.SHELF]: { name: '本棚', hard: 1.5, tier: 0, drop: 'book' },
        [T.LAMP]: { name: '街灯', hard: 2, tier: 1, drop: 'glassbit', light: 10 },
        [T.SILVERORE]: { name: '古銀鉱', solid: 1, hard: 13, tier: 6, drop: 'silverore', ore: 1 },
        [T.RUBY]: { name: '紅玉', solid: 1, hard: 12, tier: 5, drop: 'ruby', ore: 1 },
        [T.WHITELINE]: { name: '白い線', solid: 1, hard: 1e9, tier: 99, gate: 'whiteway' },
        [T.WHITE]: { name: '白い地面', solid: 1, hard: 10, tier: 6, drop: null },
        [T.WHITESTONE]: { name: '白石', solid: 1, hard: 18, tier: 7, drop: 'whitestone', ore: 1 },
        [T.LINE]: { name: '線', plat: 1, hard: 1e9, tier: 99 },
        [T.WHITEWALL]: { name: '白いかべ', solid: 1, hard: 1e9, tier: 99 },
        [T.SOIL]: { name: '畑', solid: 1, hard: 0.8, tier: 0, drop: 'dirt' },
        [T.CROP]: { name: '作物', hard: 0.1, tier: 0, drop: null, crop: 1 },
        [T.POT]: { name: '鍋', hard: 1, tier: 0, drop: 'pot', station: 'pot', light: 3 },
        [T.STEAMF]: { name: '蒸気の炉', hard: 2, tier: 0, drop: 'steamf', station: 'steamf', light: 5 },
        [T.OLDF]: { name: '古い炉', hard: 2, tier: 0, drop: 'oldf', station: 'oldf', light: 5 },
        [T.CHAIRF]: { name: 'いす', hard: 0.6, tier: 0, drop: 'chairF', furn: 1 },
        [T.TABLEF]: { name: '机', plat: 1, hard: 0.6, tier: 0, drop: 'tableF', furn: 1 },
        [T.SHELFF]: { name: '棚', hard: 0.6, tier: 0, drop: 'shelfF', furn: 1 },
        [T.LAMPF]: { name: 'つり灯', hard: 0.4, tier: 0, drop: 'lampF', light: 9, furn: 1 },
        [T.CLOCKF]: { name: '時計', hard: 0.6, tier: 0, drop: 'clockF', furn: 1 },
        [T.POTF]: { name: '花台', hard: 0.6, tier: 0, drop: 'potF', furn: 1 },
        [T.RUGF]: { name: '敷物', hard: 0.3, tier: 0, drop: 'rugF', furn: 1 },
        [T.FRAMEF]: { name: 'かべ掛け', hard: 0.3, tier: 0, drop: 'frameF', furn: 1 }
    });
    Object.assign(STATION_JP, { pot: '鍋', steamf: '蒸気の炉', oldf: '古い炉' });
    Object.assign(ITEMS, {
        // 材料
        blueore: { name: '蒼鉄鉱' }, blueiron: { name: '蒼鉄' }, silverore: { name: '古銀鉱' }, silver: { name: '古銀' }, ruby: { name: '紅玉' }, whitestone: { name: '白石' }, whiteplate: { name: '白石の板' }, whitepow: { name: '白粉' },
        feather: { name: '羽' }, pflower: { name: '紙の花' }, oldpaper: { name: '古紙' }, book: { name: '本' }, ink: { name: '墨' },
        // 釣りと畑
        fish: { name: '魚', heal: 10 }, bait: { name: 'えさ' },
        wheat: { name: '麦' }, turnip: { name: 'かぶ', heal: 8 }, bean: { name: '豆' }, redpot: { name: '赤芋', heal: 8 }, wgreen: { name: '冬菜' }, gentian: { name: '霧りんどう' }, nagori: { name: '名残草' },
        seed_wheat: { name: '麦の種', seed: 'wheat' }, seed_turnip: { name: 'かぶの種', seed: 'turnip' }, seed_bean: { name: '豆の種', seed: 'bean' }, seed_redpot: { name: '赤芋の種', seed: 'redpot' }, seed_wgreen: { name: '冬菜の種', seed: 'wgreen' },
        seed_cotton: { name: '綿草の種', seed: 'cotton' }, seed_gentian: { name: '霧りんどうの種', seed: 'gentian' }, seed_nagori: { name: '名残草の種', seed: 'nagori' },
        fishrod: { name: '釣り竿', fish: 1, keep: 1 }, hoe: { name: '鍬', hoe: 1, keep: 1 },
        // 道具・武器・防具（蒼鉄・古銀・白石）
        pick6: { name: '蒼鉄のつるはし', tool: { tier: 6, power: 6.5 } }, pick7: { name: '古銀のつるはし', tool: { tier: 7, power: 8 } }, pick8: { name: '白石のつるはし', tool: { tier: 8, power: 10 } },
        sword6: { name: '蒼鉄の剣', weapon: 36 }, sword7: { name: '古銀の剣', weapon: 45 }, sword8: { name: '白石の剣', weapon: 56 },
        spear6: { name: '蒼鉄の槍', weapon: 40, wk: 'spear' }, spear7: { name: '古銀の槍', weapon: 50, wk: 'spear' }, spear8: { name: '白石の槍', weapon: 62, wk: 'spear' },
        bow6: { name: '蒼鉄の弓', weapon: 29, wk: 'bow' }, bow7: { name: '古銀の弓', weapon: 36, wk: 'bow' }, bow8: { name: '白石の弓', weapon: 45, wk: 'bow' },
        arrowW: { name: '白い矢', arrow: 16 },
        blH: { name: '蒼鉄の頭', armor: 8, slot: 'head' }, blB: { name: '蒼鉄の胴', armor: 16, slot: 'body' }, blL: { name: '蒼鉄の足', armor: 8, slot: 'legs' },
        svH: { name: '古銀の頭', armor: 10, slot: 'head' }, svB: { name: '古銀の胴', armor: 22, slot: 'body' }, svL: { name: '古銀の足', armor: 10, slot: 'legs' },
        whH: { name: '白石の頭', armor: 14, slot: 'head' }, whB: { name: '白石の胴', armor: 26, slot: 'body' }, whL: { name: '白石の足', armor: 14, slot: 'legs' },
        ambermask: { name: '琥珀の面', mask: 15 }, bluemask: { name: '蒼い面', mask: 25 },
        // 置く物
        pot: { name: '鍋', place: T.POT }, steamf: { name: '蒸気の炉', place: T.STEAMF }, oldf: { name: '古い炉', place: T.OLDF },
        chairF: { name: 'いす', place: T.CHAIRF }, tableF: { name: '机', place: T.TABLEF }, shelfF: { name: '棚', place: T.SHELFF }, lampF: { name: 'つり灯', place: T.LAMPF },
        clockF: { name: '時計', place: T.CLOCKF }, potF: { name: '花台', place: T.POTF }, rugF: { name: '敷物', place: T.RUGF }, frameF: { name: 'かべ掛け', place: T.FRAMEF },
        // 料理（buff: 1つだけきく。k: 力・v: 強さ・sec: 長さ）
        grillfish: { name: '焼き魚', heal: 35 },
        turnipsoup: { name: 'かぶの汁', heal: 40, buff: { k: 'regen', v: 1, sec: 240 } },
        pickles: { name: 'かぶの浅づけ', heal: 25, buff: { k: 'spd', v: 0.1, sec: 240 } },
        beanrice: { name: '豆ごはん', heal: 45, buff: { k: 'dig', v: 0.15, sec: 300 } },
        mochi: { name: '草もち', heal: 40, buff: { k: 'jump', v: 0.8, sec: 240 } },
        redstew: { name: '赤芋の煮物', heal: 50, buff: { k: 'armor', v: 4, sec: 300 } },
        fishwrap: { name: '魚の包み焼き', heal: 60, buff: { k: 'air', v: 20, sec: 360 } },
        sweetpot: { name: '蜜芋', heal: 60, buff: { k: 'atk', v: 0.1, sec: 300 } },
        wpot: { name: '冬菜なべ', heal: 80, buff: { k: 'armor', v: 8, sec: 360 } },
        bread: { name: '硬いパン', heal: 50, buff: { k: 'paldig', v: 0.2, sec: 480 } },
        gentea: { name: '霧花の茶', heal: 30, buff: { k: 'fog', v: 5, sec: 480 } },
        lunch: { name: '学び舎の給食', heal: 120, buff: { k: 'all', v: 0.05, sec: 480 } },
        // 大わすれを呼ぶ品
        whiteenv: { name: '白い封筒' }, songbook: { name: '歌の本' }, dryvane: { name: '乾いた羽根' }, oldscarf: { name: '古いえり巻き' }, overdue: { name: '返し忘れの本' },
        // 大わすれがくれる物
        bowL: { name: '宛名の弓', weapon: 34, wk: 'bow', keep: 1, home: 1 }, fork: { name: '音叉', weapon: 46, keep: 1 }, bar: { name: 'かんぬき', weapon: 104, wk: 'hammer', keep: 1 },
        citykey: { name: '町の鍵', key: 1, keep: 1 }, oldsong: { name: '古い歌', key: 1, keep: 1 }, whiteway: { name: '白い底への道', key: 1, keep: 1 },
        windshoes: { name: '風の靴', key: 1, keep: 1 }, snowball: { name: '雪の玉', key: 1, keep: 1 }, pagebind: { name: '綴じ糸', key: 1, keep: 1 },
        // 5つの思い出（最後の台に置く）
        redumb: { name: '小さな赤い傘', keep: 1, mem: '雨の日、だれかを待つ子ども' },
        kidcloth: { name: '子どもの服', keep: 1, mem: 'そでに、丸い生き物のししゅう' },
        oneway: { name: '片道の切符', keep: 1, mem: '子どもだけが汽車に乗る' },
        letterU: { name: '読めない手紙', keep: 1, mem: '毎年1通ずつ書かれていた' },
        slate: { name: '落書きの石板', keep: 1, mem: '2つの名前がならんでいる' },
        // 住人の品
        seedbag: { name: '半分の種袋', keep: 1 }, float: { name: '折れた浮き', keep: 1 }, brokenslate: { name: '割れた石板', keep: 1 },
        // わすれものの品（3段め）
        origami: { name: '折り紙', keep: 1 }, pwcore: { name: '風車の芯', keep: 1 }, cagedoor: { name: '鳥かごの戸', keep: 1 }, lampshade: { name: '街灯の笠', keep: 1 }, chalkbit: { name: '短い白墨', keep: 1 },
        nametag: { name: '名札', keep: 1 }, signchar: { name: '看板の字', keep: 1 }, whitegrain: { name: '白い粒', keep: 1 }, linecollar: { name: '線の首輪', keep: 1 }, dot: { name: '点', keep: 1 }, namechar: { name: '名前の一字', keep: 1 }
    });
    const MEMS = ['redumb', 'kidcloth', 'oneway', 'letterU', 'slate'];
    Object.assign(CHARMS, {
        lampc: { name: '消えない街灯', from: 'lampshade', need: { glassbit: 10 }, text: 'まわりが明るい・沈んだ町で防具+8' },
        rollc: { name: '出席簿', from: 'nametag', need: { ink: 6, ruby: 1 }, text: '覚えたことを同時に1つ多く使える' },
        cagec: { name: '開いた鳥かご', from: 'cagedoor', need: { spring: 6 }, text: 'つかまらない' }
    });
    for (const k of ['lampc', 'rollc', 'cagec']) { ITEMS[k] = { name: CHARMS[k].name, charm: k, keep: 1 }; RECIPES.push({ out: k, at: 'desk', need: Object.assign({ [CHARMS[k].from]: 1 }, CHARMS[k].need) }); }
    const tierR = (m, pl, at) => { const o = { pick: [12, 4], sword: [14, 2], spear: [10, 8] }; for (const k in o) RECIPES.push({ out: k + pl, at, need: { [m]: o[k][0], wood: o[k][1] } }); RECIPES.push({ out: 'bow' + pl, at, need: { [m]: 8, bamboo: 4, thread: 6 } }); };
    RECIPES.push(
        { out: 'fishrod', at: 'bench', need: { wood: 4, thread: 6 } },
        { out: 'bait', at: 'bench', n: 4, need: { mush: 1, grass: 1 } },
        { out: 'hoe', at: 'anvil', need: { iron: 3, wood: 4 } },
        { out: 'pot', at: 'anvil', need: { iron: 4, stone: 6 } },
        { out: 'steamf', at: 'anvil', need: { iron: 10, amberplate: 4, steamheart: 1 } },
        { out: 'blueiron', at: 'steamf', need: { blueore: 2, coal: 2 } },
        { out: 'silver', at: 'steamf', need: { silverore: 2, quartz: 1 } },
        { out: 'oldf', at: 'anvil', need: { silver: 8, stone: 20 } },
        { out: 'whiteplate', at: 'oldf', need: { whitestone: 2, fogball: 1 } }
    );
    tierR('blueiron', 6, 'anvil'); tierR('silver', 7, 'anvil'); tierR('whiteplate', 8, 'oldf');
    for (const [m, p, at] of [['blueiron', 'bl', 'anvil'], ['silver', 'sv', 'anvil'], ['whiteplate', 'wh', 'oldf']]) RECIPES.push({ out: p + 'H', at, need: { [m]: 10, fabric: 2 } }, { out: p + 'B', at, need: { [m]: 16, fabric: 4 } }, { out: p + 'L', at, need: { [m]: 10, fabric: 2 } });
    RECIPES.push(
        { out: 'arrowW', at: 'oldf', n: 20, need: { whitestone: 1, feather: 2 } },
        { out: 'ambermask', at: 'desk', need: { amberplate: 4, glass: 2, fogball: 3 } },
        { out: 'bluemask', at: 'desk', need: { blueiron: 6, fogball: 8, feather: 4 } },
        { out: 'whiteenv', at: 'desk', need: { oldpaper: 20, feather: 10, steamheart: 1 } },
        { out: 'songbook', at: 'desk', need: { book: 5, ink: 10, blueiron: 6 } },
        { out: 'dryvane', at: 'bench', need: { bamboo: 15, iron: 6 } },
        { out: 'oldscarf', at: 'loom', need: { fabric: 6, snow: 10 } },
        { out: 'overdue', at: 'desk', need: { book: 8, ruby: 3 } },
        // 料理（鍋）
        { out: 'grillfish', at: 'pot', need: { fish: 1 } },
        { out: 'turnipsoup', at: 'pot', need: { turnip: 2 } },
        { out: 'pickles', at: 'pot', need: { turnip: 1, grass: 1 } },
        { out: 'beanrice', at: 'pot', need: { wheat: 2, bean: 2 } },
        { out: 'mochi', at: 'pot', need: { wheat: 2, grass: 2, sap: 1 } },
        { out: 'redstew', at: 'pot', need: { redpot: 3 } },
        { out: 'fishwrap', at: 'pot', need: { fish: 2, reed: 2 } },
        { out: 'sweetpot', at: 'pot', need: { redpot: 2, sap: 2 } },
        { out: 'wpot', at: 'pot', need: { wgreen: 3, fish: 1, bean: 1 } },
        { out: 'bread', at: 'pot', need: { wheat: 4 } },
        { out: 'gentea', at: 'pot', need: { gentian: 1, sap: 1 } },
        { out: 'lunch', at: 'pot', need: { wheat: 2, fish: 1, wgreen: 1, bean: 1 } },
        // 家具
        { out: 'chairF', at: 'bench', need: { wood: 4 } }, { out: 'tableF', at: 'bench', need: { wood: 6 } }, { out: 'shelfF', at: 'bench', need: { wood: 8 } },
        { out: 'lampF', at: 'anvil', need: { iron: 1, glass: 1, coal: 1 } }, { out: 'clockF', at: 'bench', need: { gear: 2, wood: 4 } }, { out: 'potF', at: 'furnace', need: { clay: 3 } },
        { out: 'rugF', at: 'loom', need: { fabric: 3 } }, { out: 'frameF', at: 'bench', need: { wood: 2, fabric: 1 } }
    );
    // 🌱 作物: 育つ日数・取れる物と数
    const CROPS = { wheat: { name: '麦', days: 2, out: 'wheat', n: 3 }, turnip: { name: 'かぶ', days: 1, out: 'turnip', n: 2 }, bean: { name: '豆', days: 2, out: 'bean', n: 4 }, redpot: { name: '赤芋', days: 2, out: 'redpot', n: 3 },
        wgreen: { name: '冬菜', days: 2, out: 'wgreen', n: 3 }, cotton: { name: '綿草', days: 2, out: 'thread', n: 4 }, gentian: { name: '霧りんどう', days: 3, out: 'gentian', n: 2 }, nagori: { name: '名残草', days: 3, out: 'nagori', n: 1 } };
    // 🐟 魚の図鑑（場所ごと）。night: 終わったあとの夜だけ
    const FISH = {
        lake: ['うすば', '葉はぜ', '白ひげ', '長ぶな', '鏡うろこ'], lakeRain: ['雨ます', '夕やけうお', '大ひげ'], deep: ['盲どじょう', '石がれい', '灯なまず', '硝子えび', '古代はぜ'],
        town: ['墨うなぎ', '銭うお', '文字うお', '鉄ふぐ'], garden: ['雲めだか', '羽ごい', '空なまず'], white: ['線うお', '名なし'], night: ['星うお', '夜ひかり']
    };
    Object.assign(FOES, {
        paperbird: { name: '紙の鳥', hp: 90, atk: 28, w: 1.2, h: 0.9, speed: 4, fly: 1, drop: { oldpaper: 3 }, item: 'origami' },
        pinwheel: { name: '風ぐるま', hp: 100, atk: 30, w: 1, h: 2, speed: 1.2, drop: { bamboo: 3 }, item: 'pwcore' },
        birdcage: { name: 'からの鳥かご', hp: 130, atk: 32, w: 1.2, h: 1.5, speed: 2, drop: { spring: 2 }, item: 'cagedoor' },
        lampman: { name: '街灯の人', hp: 140, atk: 32, w: 0.9, h: 2.2, speed: 1.8, drop: { glassbit: 3 }, item: 'lampshade' },
        chalk: { name: '白墨', hp: 120, atk: 30, w: 0.5, h: 1.3, speed: 2.2, drop: { whitepow: 1, ink: 1 }, item: 'chalkbit' },
        chair: { name: '学び舎のいす', hp: 170, atk: 36, w: 1, h: 1.4, speed: 2.4, drop: { spring: 2, book: 1 }, item: 'nametag' },
        sign: { name: '消し忘れの看板', hp: 190, atk: 38, w: 1.2, h: 2.2, speed: 0, drop: { ink: 2 }, item: 'signchar' },
        shapeless: { name: 'かたちなし', hp: 200, atk: 44, w: 1.2, h: 1.2, speed: 3, drop: { whitepow: 2 }, item: 'whitegrain' },
        linedog: { name: '線だけの犬', hp: 180, atk: 48, w: 1.3, h: 0.9, speed: 5, drop: { whitepow: 2 }, item: 'linecollar' },
        blank: { name: '空白', hp: 260, atk: 52, w: 1.4, h: 1.4, speed: 1.2, fly: 1, drop: { whitepow: 3 }, item: 'dot' },
        nameshell: { name: '名前の殻', hp: 320, atk: 50, w: 1.4, h: 1.8, speed: 1, drop: { whitepow: 4 }, item: 'namechar' },
        mote: { name: '白い粒', hp: 30, atk: 30, w: 0.8, h: 0.8, speed: 3, drop: {}, item: null }
    });
    Object.assign(BOSSES, {
        letter: { name: 'とどかなかった手紙', hp: 6000, atk: [46, 56], w: 3, h: 3, summon: 'whiteenv', main: 1, reward: { bowL: 1, citykey: 1, letterU: 1 }, place: '浮かぶ庭の郵便受け', end: '紙が1枚ずつ落ちてきた。手紙の初めの1行だけ読めた。\n「元気にしていますか。こちらの相棒は」' },
        organ: { name: 'ひき手のいないオルガン', hp: 8500, atk: [56, 70], w: 6, h: 5, summon: 'songbook', main: 1, reward: { fork: 1, oldsong: 1, slate: 1 }, place: '沈んだ町の学び舎', end: 'オルガンが最後の音をのばして、止まった。黒板の下に、落書きの石板が残っていた' },
        gate: { name: '閉じたままの門', hp: 11000, atk: [66, 82], w: 5, h: 9, summon: 'oldsong', keepSummon: 1, main: 1, reward: { bar: 1, whiteway: 1 }, place: '沈んだ町の一番下', end: '門が少しだけ開いた。足もとの白い線が、ほどけそうになっている' },
        nameless: { name: '名前のないもの', hp: 15000, atk: [72, 90], w: 4, h: 4, summons: MEMS, main: 1, reward: {}, place: '白い底', end: '' },
        windmill: { name: 'まわらない風車', hp: 3800, atk: [30, 40], w: 4, h: 7, summon: 'dryvane', main: 0, reward: { windshoes: 1 }, place: '枯れ砂の丘の上', end: '風車が1回だけまわった。羽根の間に、古い靴がはさまっていた' },
        snowman: { name: 'とけない雪だるま', hp: 5000, atk: [40, 50], w: 3, h: 4, summon: 'oldscarf', main: 0, reward: { snowball: 1 }, place: '白い峰のてっぺん', end: 'えり巻きをまくと、雪だるまが少しだけ笑った' },
        bookshelf: { name: '読まれない本棚', hp: 10500, atk: [60, 76], w: 5, h: 6, summon: 'overdue', main: 0, reward: { pagebind: 1 }, place: '沈んだ町の図書館', end: '本が1冊ずつ棚にもどった。貸し出しの紙に、同じ名前が何度も書いてあった' }
    });
    // 前の大わすれがくれる思い出（3段めで足した）
    BOSSES.umbrella.reward.redumb = 1; BOSSES.wheel.reward.kidcloth = 1; BOSSES.train.reward.oneway = 1;
    Object.assign(RESIDENTS, {
        gardener: { name: '庭師', item: 'seedbag', when: '畑で3回とる', job: '種' },
        fisher: { name: '釣り人', item: 'float', when: '魚を15ぴき釣る', job: 'えさと魚' },
        teacher: { name: '先生', item: 'brokenslate', when: '沈んだ町に着く', job: '古い文字を読む' }
    });
    GOALS.push(
        { id: 'garden', text: '蒸気の心を持って、枯れ砂の湯気に乗る', done: s => !!s.areas.garden },
        { id: 'boss5', text: '白い封筒を作って、浮かぶ庭の郵便受けに置く', done: s => s.beaten.letter },
        { id: 'town', text: '町の鍵で、石の層の下の屋根を開ける', done: s => !!s.areas.town },
        { id: 'boss6', text: '歌の本を作って、学び舎の台に置く', done: s => s.beaten.organ },
        { id: 'boss7', text: '古い歌を持って、町の一番下の門へ', done: s => s.beaten.gate },
        { id: 'white', text: '白い底への道で、門の下の白い線を開ける', done: s => !!s.areas.white },
        { id: 'boss8', text: '5つの思い出を持って、白い底の台へ', done: s => s.beaten.nameless }
    );
    const api = { T, TILES, ITEMS, HAND, RECIPES, FOES, BOSSES, RESIDENTS, CHARMS, STATION_JP, MARKS, PAL_COLORS, TIME, GOALS, TEXT, MEMS, CROPS, FISH };
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    else root.WasureData = api;
})(typeof window !== 'undefined' ? window : globalThis);
