// =====================================================================
// 🪢 わすれ野 表（2026-12-10・2段め）: マス・持ち物・作り方・わすれもの・大わすれ・住人・お守り・相棒の札と画面の文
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
        how: '霧の夜は地上に出られない。昼に掘って集め、夕方にはほら穴か家へ入る。\nA D で歩く・スペースで跳ぶ・左クリックで掘る・右クリックで置く・Eで持ち物と作る・Qで相棒・Mで地図。\n相棒はあなたのくせを覚えて、手伝い方が変わる。覚えたことは手帳に書いてある。\n水の中ではスペースで泳ぐ。息がなくなる前に上がる。',
        wake: 'もやの先に、丸まった生き物がいる。\n名前と色を選ぶと、目をさます。',
        fogSoon: '霧が来る',
        fogIn: '霧の中',
        learned: 'しっぽを結んだ',
        forgot: '土地が少し忘れた'
    };
    const api = { T, TILES, ITEMS, HAND, RECIPES, FOES, BOSSES, RESIDENTS, CHARMS, STATION_JP, MARKS, PAL_COLORS, TIME, GOALS, TEXT };
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    else root.WasureData = api;
})(typeof window !== 'undefined' ? window : globalThis);
