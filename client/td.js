// =====================================================================
// 🏰 キングディフェンス（タワーディフェンス）: 図形のユニットで、王様の城を図形の軍団から守る
//   2026-11-29 作り直し: ユニット・敵はぜんぶ図形。敵は全員に属性があり、ユニットごとに「強い属性・弱い属性」がある
//     属性: 🔥火 💧水 🌿草 ✨光 🌑闇（⚪無はどれにもふつう）。強い相手には ×2、弱い相手には ×0.4（ELEM_X）
//     ユニット（UNITS）: 撃つ・まわり全部・放物線で爆発・レーザー・はねる・毒・冷気・まわりを強くする（オーラ）・道のかべ
//       同じユニットを重ねて置くと合成（Lv5まで）
//   マップ5つ。マップごとに難しさ（★1〜★5）が決まっていて、前のマップをクリアすると次が開く。30ウェーブ守るとクリア（残りの城のHPで★1〜3）
//   王様のスキル: ⚡ 雷（タップした場所）・💚 城の修理・⏸ 時間停止
//   👑 中ボス（親衛隊長）・ボス（図形の大王）の特殊能力（2026-12-04・BOSS_SK）: 👻 透明化（少しの間、攻撃を受けない・ねらわれない）・🎲 属性チェンジ（ランダム）
//      💥 ユニット破壊（近くのユニットを ためてから こわす。★2以上なら★が1つへる）・🏃 ダッシュ・💚 回復。ウェーブが進むほど多く持つ（bossSkills）
//   👑 コイン（ウェーブ・クリアでもらう。難しいマップほど多い）→ 🎰 ガチャでユニットをアンロック（持っていたら 🧩かけら）
//   📖 図鑑・🃏 デッキ（6体まで）・⬆ 強化（全体とユニットごと）。保存は inamu_td_save（v: 2 = 図形のユニットになってから）
//   🌟 コインが余ったら（2026-12-07）: ユニットの覚醒（Lv10 の次・AWAKE・units の lv は 11）と、全体の強化が全部 MAX になると開く 👑 王の力（XUPS・上限なし・gups に入る）
//   🌐 部屋（2026-11-28）: 🤝 協力（部屋を作った人＝host の画面でゲームを動かし、ほかの人は操作を送ってようすを受け取る。
//      マナとスキルは1人ずつ・敵は人数で強くなる）／⚔ 対戦（それぞれのマップで守り、ウェーブを守ると相手に敵を送る。最後に残った人の勝ち）
//      サーバーは server/extra-games-server.js（game: 'king'）。this.net に部屋の情報。部屋ではどのマップも選べる
// =====================================================================
(function () {
    'use strict';
    const GW = 16, GH = 9;
    let sndHook = null, remote = false; // sndHook: 協力の host が、鳴らした音をほかの人に送る / remote: ほかの人の操作をしている間（メッセージ・エラー音を出さない）
    const snd = (k, o) => { try { if (window.SoundManager) SoundManager.sfx('td', k, o || { gap: 50 }); } catch (e) {} if (sndHook) sndHook(k); };
    const send = o => { if (typeof socket !== 'undefined' && socket && socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(o)); };
    const THEMES = {
        grass: { g1: '#4f9d4b', g2: '#489446', p1: '#cda56b', p2: '#c39a5e', edge: '#9c7a46', deco: ['#f6e05e', '#ff8fb1', '#ffffff'] },
        river: { g1: '#4a9a6a', g2: '#43905f', p1: '#c9b98a', p2: '#bfae7d', edge: '#8a7a52', deco: ['#7fd3ff', '#ffffff', '#b2f5ea'] },
        night: { g1: '#2f5a4a', g2: '#2a5243', p1: '#8f7f62', p2: '#857558', edge: '#5d5240', deco: ['#ffe066', '#c3a6ff', '#9be7ff'], dark: true },
        desert: { g1: '#e0c27a', g2: '#d8b86e', p1: '#b98a52', p2: '#ae7f48', edge: '#8a6235', deco: ['#6fbf73', '#f08c5a', '#fff3c4'] },
        snow: { g1: '#e8f1f8', g2: '#dce8f2', p1: '#a9b8c8', p2: '#9eadbd', edge: '#7d8b99', deco: ['#9fd3ff', '#ffffff', '#c8e6ff'] },
        // 2026-12-07 の5つ。rock: 置けないマスの絵（drawRock）
        sakura: { g1: '#8fae6e', g2: '#86a566', p1: '#c9b49a', p2: '#bfa98e', edge: '#94806a', deco: ['#e7b3c0', '#f2d3da', '#d796a8'], rock: 'tree' },
        swamp: { g1: '#5d6b4a', g2: '#566444', p1: '#8d8064', p2: '#83775c', edge: '#5f563f', deco: ['#8fa05a', '#a9b07a', '#3f4a36'], rock: 'pool' },
        ruin: { g1: '#8f8c74', g2: '#87846c', p1: '#b9b19a', p2: '#aea68f', edge: '#77705c', deco: ['#6f7a56', '#a49c84', '#5f5a4a'], rock: 'pillar' },
        volcano: { g1: '#4c4346', g2: '#453c3f', p1: '#7d6a62', p2: '#73615a', edge: '#33292b', deco: ['#b0553a', '#6a5a5c', '#8a4a38'], rock: 'lava' },
        sky: { g1: '#b9c6d6', g2: '#b0bdce', p1: '#d9cfb6', p2: '#cfc4aa', edge: '#95896c', deco: ['#ffffff', '#e6d7a0', '#8fa6c4'], rock: 'cloud' }
    };
    // ---------------- 🔥💧🌿✨🌑 属性 ----------------
    const ELEM = {
        fire: { icon: '🔥', name: '火', col: '#ff6a3d', deep: '#a8301a' },
        water: { icon: '💧', name: '水', col: '#3fa4ff', deep: '#1a56a3' },
        grass: { icon: '🌿', name: '草', col: '#45d16e', deep: '#1d7f39' },
        light: { icon: '✨', name: '光', col: '#ffd84a', deep: '#b58a10' },
        dark: { icon: '🌑', name: '闇', col: '#a46bff', deep: '#5426a3' },
        none: { icon: '⚪', name: '無', col: '#d6dbe6', deep: '#6f788a' }
    };
    const EL_KEYS = ['fire', 'water', 'grass', 'light', 'dark'];
    const ELEM_X = { good: 2, bad: 0.4 };
    // 💧 マナ（2026-11-29: きびしく）: 敵をたおしたときのマナの倍率・合成1回の攻撃の倍率
    //   TUNE: kill たおしたとき（敵の reward × これ）・regen 1秒に・bonus ウェーブを守ったとき（a + b × ウェーブ）・interest 利子（最大 imax）・lvx 合成1回の攻撃の倍率
    const TUNE = { kill: 1.6, regen: 0, // 💧 2026-12-03: 時間でマナはたまらない。かわりに たおしたときのマナを 0.8 → 1.6 に
         bonus: [8, 1.4], interest: 0.03, imax: 15, lvx: 1.8 };
    // そのユニット（spec）が、その属性の敵に与えるダメージの倍率
    const elMul = (sp, el) => (sp.good || []).includes(el) ? ELEM_X.good : (sp.bad || []).includes(el) ? ELEM_X.bad : 1;
    // かべ（block）が、その属性の敵から受けるダメージの倍率（強い相手からは半分・弱い相手からは2倍）
    const blockMul = (sp, el) => (sp.good || []).includes(el) ? 0.5 : (sp.bad || []).includes(el) ? 2 : 1;
    const elText = els => (els || []).map(e => ELEM[e].icon + ELEM[e].name).join('・') || 'なし';

    // ---------------- 🗺 マップ（lv: 難しさ ★1〜★5・els: 出てくる敵の属性・hp: 敵の強さ） ----------------
    //   順番にクリアすると次が開く（unlocked）。mana: はじめのマナ・lives: 城のHP
    const MAPS = [
        { name: '草原の道', theme: 'grass', lv: 1, els: ['grass', 'fire'], hp: 1.0, mana: 80, lives: 15, path: [[-1, 1], [3, 1], [3, 6], [7, 6], [7, 2], [11, 2], [11, 7], [16, 7]] },
        { name: '月夜のうずまき', theme: 'night', lv: 2, els: ['dark', 'light'], hp: 1.25, mana: 80, lives: 15, path: [[-1, 0], [14, 0], [14, 8], [1, 8], [1, 2], [12, 2], [12, 6], [4, 6], [4, 4], [9, 4]] },
        { name: '川ぞいの村', theme: 'river', lv: 3, els: ['water', 'grass', 'fire'], hp: 1.3, mana: 80, lives: 12, path: [[-1, 4], [2, 4], [2, 1], [6, 1], [6, 7], [10, 7], [10, 1], [13, 1], [13, 5], [16, 5]] },
        { name: '砂漠のジグザグ', theme: 'desert', lv: 4, els: ['fire', 'light', 'dark'], hp: 1.85, mana: 80, lives: 12, path: [[-1, 7], [2, 7], [2, 1], [5, 1], [5, 7], [8, 7], [8, 1], [11, 1], [11, 7], [14, 7], [14, 3], [16, 3]] },
        { name: '雪山の近道', theme: 'snow', lv: 5, els: ['water', 'light', 'fire', 'dark', 'grass'], hp: 2.6, mana: 80, lives: 10, path: [[-1, 2], [9, 2], [9, 5], [4, 5], [4, 8], [16, 8]] },
        // 2026-12-07 仕掛けのあるステージ。番号は記録に使うので、並べ替えない（増やすときは最後に）。after: これをクリアすると開く（ないときは1つ前）
        //   path2: もう1本の道（終わりは同じ城）・rocks: 置けないマス・pow: 力の石（上の塔の攻撃 ×1.5）・mud: 敵がおそくなる道・hot: 敵が速くなる道・gim: 仕掛けの説明
        { name: '桜の分かれ道', theme: 'sakura', lv: 2, after: 0, els: ['grass', 'light'], hp: 1.15, mana: 90, lives: 15, gim: '敵は2つの道から来る', path: [[-1, 1], [6, 1], [6, 4], [10, 4], [10, 1], [13, 1], [13, 6], [16, 6]], path2: [[-1, 7], [6, 7], [6, 4], [10, 4], [10, 1], [13, 1], [13, 6], [16, 6]], rocks: [[2, 4], [8, 2], [8, 6], [11, 3], [15, 2]] },
        { name: '泥の沼地', theme: 'swamp', lv: 3, after: 1, els: ['water', 'dark', 'grass'], hp: 1.35, mana: 80, lives: 12, gim: '泥の道では敵がおそくなる。水の上には置けない', path: [[-1, 6], [4, 6], [4, 2], [8, 2], [8, 6], [12, 6], [12, 1], [16, 1]], mud: [[4, 5], [4, 4], [4, 3], [8, 3], [8, 4], [8, 5], [12, 5], [12, 4], [12, 3]], rocks: [[3, 4], [5, 4], [5, 5], [7, 4], [7, 3], [9, 4], [9, 5], [11, 4], [11, 3], [13, 4]] },
        { name: '古い遺跡', theme: 'ruin', lv: 4, after: 2, els: ['light', 'dark', 'fire'], hp: 2.3, mana: 80, lives: 12, gim: '力の石に置くと攻撃が1.5倍になる', path: [[-1, 4], [3, 4], [3, 1], [12, 1], [12, 4], [6, 4], [6, 7], [16, 7]], pow: [[5, 3], [10, 2], [8, 5], [13, 6]], rocks: [[1, 1], [1, 2], [4, 6], [2, 7], [7, 2], [7, 3], [9, 3], [11, 5], [14, 2], [14, 3], [10, 8]] },
        { name: '火山のふもと', theme: 'volcano', lv: 5, after: 3, els: ['fire', 'dark', 'water'], hp: 2.4, mana: 90, lives: 10, gim: '赤い道では敵が速くなる。溶岩の上には置けない', path: [[-1, 1], [8, 1], [8, 4], [2, 4], [2, 7], [13, 7], [13, 3], [16, 3]], hot: [[3, 1], [4, 1], [5, 1], [6, 4], [5, 4], [4, 4], [6, 7], [7, 7], [8, 7], [9, 7], [13, 6], [13, 5], [13, 4]], rocks: [[4, 2], [5, 2], [4, 0], [5, 5], [5, 3], [7, 6], [8, 6], [8, 8], [14, 5], [12, 5]] },
        { name: '空の城', theme: 'sky', lv: 5, after: 4, els: ['light', 'water', 'dark', 'fire', 'grass'], hp: 3.0, mana: 100, lives: 10, gim: '両側から敵が来る。力の石もある', path: [[-1, 1], [14, 1], [14, 4], [8, 4]], path2: [[16, 7], [1, 7], [1, 4], [8, 4]], pow: [[4, 2], [11, 6]], rocks: [[0, 3], [0, 4], [0, 5], [15, 3], [15, 4], [15, 5], [7, 0], [8, 0], [7, 8], [8, 8], [5, 5], [10, 3]] }
    ];
    const POW_X = 0.5, MUD_X = 0.6, HOT_X = 1.5; // 力の石（攻撃 +50%）・泥・赤い道
    const afterOf = i => MAPS[i].after == null ? i - 1 : MAPS[i].after;
    const LV_NAME = [null, 'やさしい', 'ふつう', 'むずかしい', 'とてもむずかしい', '鬼'];
    const LV_COL = [null, '#7bed9f', '#f6e05e', '#ff9f43', '#ff6b6b', '#ff4dc4'];
    const lvStars = lv => '★'.repeat(lv) + '☆'.repeat(5 - lv);
    // 敵（図形）。どの敵にも、出てくるときに属性がつく（waveEl）
    const ENEMY = {
        normal: { name: 'まる', shape: 'circle', hp: 1, speed: 1.0, armor: 0, reward: 2, size: 0.62 },
        fast: { name: 'とがり', shape: 'tri', hp: 0.55, speed: 1.9, armor: 0, reward: 2, size: 0.56 },
        tank: { name: 'かくかく', shape: 'square', hp: 2.8, speed: 0.58, armor: 3, reward: 4, size: 0.76 },
        swarm: { name: 'つぶ', shape: 'dot', hp: 0.3, speed: 1.35, armor: 0, reward: 1, size: 0.42 },
        crow: { name: 'ひらひら', shape: 'kite', hp: 0.7, speed: 1.55, armor: 0, reward: 3, size: 0.6, fly: true },
        healer: { name: 'たすけ十字', shape: 'plus', hp: 1.3, speed: 0.85, armor: 1, reward: 3, size: 0.64, heal: true },
        boss: { name: '図形の大王', shape: 'star8', hp: 18, speed: 0.46, armor: 6, reward: 40, size: 1.15, lives: 5 },
        split: { name: 'ぶんれつ', shape: 'hex', hp: 1.3, speed: 0.95, armor: 0, reward: 2, size: 0.66, split: true }, // たおすと「つぶ」2つにわかれる
        mini: { name: '親衛隊長', shape: 'star', hp: 7, speed: 0.6, armor: 4, reward: 12, size: 0.95, lives: 2 }
    };
    // 👑 中ボス・ボスの特殊能力（2026-12-04）。cd: 何秒ごと（少しばらつく）
    const BOSS_SK = {
        ghost: { icon: '👻', name: '透明化', cd: 9, dur: 2.5, desc: '少しの間すけて、攻撃を受けない（ねらわれない）' },
        shift: { icon: '🎲', name: '属性チェンジ', cd: 7, desc: 'ランダムな属性に変わる' },
        smash: { icon: '💥', name: 'ユニット破壊', cd: 10, wind: 1.4, range: 2.6, desc: '近くのユニットを、ためてから こわす（★2以上なら★が1つへる）' },
        dash: { icon: '🏃', name: 'ダッシュ', cd: 8, dur: 2, desc: '少しの間、速く走る' },
        heal: { icon: '💚', name: '回復', cd: 12, desc: 'HPを15%回復する' }
    };
    // そのウェーブの中ボス・ボスが持つ能力（決まっているので、次のウェーブの見本にも出せる）
    const bossSkills = (t, w) => t === 'boss' ? (w >= 30 ? ['ghost', 'shift', 'smash', 'dash', 'heal'] : w >= 20 ? ['ghost', 'shift', 'smash'] : ['ghost', 'shift'])
        : t === 'mini' ? [['ghost', 'shift', 'smash'][w % 3]].concat(w >= 20 ? [['smash', 'ghost', 'shift'][w % 3]] : []) : [];
    const skText = ks => ks.map(k => BOSS_SK[k].icon + BOSS_SK[k].name).join('・');
    const SKILLS = [
        { id: 'thunder', icon: '⚡', name: '雷', cd: 30, desc: 'タップした場所に雷。まわりの敵に大ダメージ、少し止める（属性なし）' },
        { id: 'repair', icon: '💚', name: '城の修理', cd: 60, desc: '城のHPを3回復' },
        { id: 'stop', icon: '⏸', name: '時間停止', cd: 55, desc: '3秒間、敵が全部止まる' }
    ];
    const ACH = [
        { id: 'first_wave', name: 'はじめての防衛', desc: 'ウェーブ1を守る' },
        { id: 'wave10', name: '城の守り手', desc: 'ウェーブ10まで守る' },
        { id: 'boss1', name: '大王たおし', desc: '図形の大王をたおす' },
        { id: 'clear', name: 'キングの盾', desc: 'どこかのマップをクリア（30ウェーブ）' },
        { id: 'star3', name: '完ぺきな守り', desc: '★3でクリア' },
        { id: 'hard', name: '鉄壁の王国', desc: '難しさ★3のマップをクリア', tier: 3, test: s => clearedLv(s) >= 3 },
        { id: 'all_maps', name: '全土平定', desc: '1〜5のマップを全部クリア' },
        { id: 'all_maps10', name: '仕掛けを越えて', desc: '6〜10のマップを全部クリア', tier: 4, test: s => MAPS.every((m, i) => i < 5 || ((s.maps || {})[i] || {}).stars) },
        { id: 'weak100', name: '弱点を見ぬく', desc: '弱点をついて敵を合わせて100体たおす', tier: 2, test: s => (s.weakKills || 0) >= 100 },
        { id: 'max5', name: '最強の布陣', desc: 'Lv5の塔を5つ同時に置く' },
        { id: 'thunder10', name: '天の怒り', desc: '1回の雷で8体以上たおす' },
        { id: 'wave50', name: '終わらない防衛', desc: 'ウェーブ50まで守る' },
        { id: 'rich', name: '王国の金庫', desc: '💧マナを600ためる' },
        // 🏅 test(記録, Meta の記録) が true になったら取れる（checkAch）。tier は★の数
        { id: 'waves100', name: '百の防衛', desc: '合わせて100ウェーブ守る', tier: 1, test: (s, G) => (G.waves || 0) >= 100 },
        { id: 'waves1000', name: '千の防衛', desc: '合わせて1000ウェーブ守る', tier: 3, test: (s, G) => (G.waves || 0) >= 1000 },
        { id: 'waves5000', name: '永遠の守り', desc: '合わせて5000ウェーブ守る', tier: 4, test: (s, G) => (G.waves || 0) >= 5000 },
        { id: 'clears5', name: '五つの勝利', desc: 'ステージを合わせて5回クリア', tier: 2, test: (s, G) => (G.clears || 0) >= 5 },
        { id: 'clears30', name: '歴戦の王', desc: 'ステージを合わせて30回クリア', tier: 3, test: (s, G) => (G.clears || 0) >= 30 },
        { id: 'bosses10', name: '大王の天敵', desc: '図形の大王を10回たおす', tier: 2, test: s => (s.bosses || 0) >= 10 },
        { id: 'bosses50', name: '大王狩り', desc: '図形の大王を50回たおす', tier: 3, test: s => (s.bosses || 0) >= 50 },
        { id: 'best75', name: '果てしない防衛', desc: 'ウェーブ75まで守る', tier: 3, test: s => Object.values(s.maps || {}).some(r => (r.best || 0) >= 75) },
        { id: 'best100', name: '百のウェーブ', desc: 'ウェーブ100まで守る', tier: 4, test: s => Object.values(s.maps || {}).some(r => (r.best || 0) >= 100) },
        { id: 'star3x5', name: '完ぺきな王国', desc: '1〜5のマップを全部★3', tier: 4, test: s => MAPS.slice(0, 5).every((m, i) => ((s.maps || {})[i] || {}).stars >= 3) },
        { id: 'star3x3', name: '三つの完ぺき', desc: '★3のマップを3つ', tier: 3, test: s => MAPS.filter((m, i) => ((s.maps || {})[i] || {}).stars >= 3).length >= 3 },
        { id: 'oni', name: '鬼の王', desc: '難しさ★5のマップをクリア', tier: 4, test: s => clearedLv(s) >= 5 },
        { id: 'lv4', name: '砂漠の覇者', desc: '難しさ★4のマップをクリア', tier: 3, test: s => clearedLv(s) >= 4 },
        { id: 'pulls50', name: 'ガチャ好き', desc: 'ガチャを合わせて50回', tier: 2, test: s => (s.pulls || 0) >= 50 },
        { id: 'pulls300', name: 'ガチャの王', desc: 'ガチャを合わせて300回', tier: 3, test: s => (s.pulls || 0) >= 300 },
        { id: 'allunits', name: '全員集合', desc: 'ユニットを全部仲間にする', tier: 3, test: s => unitKeys().every(k => (s.units || {})[k]) },
        { id: 'elem5', name: '五つの属性', desc: '5つの属性すべてのユニットを仲間にする', tier: 2, test: s => EL_KEYS.every(e => unitKeys().some(k => UNITS[k].el === e && (s.units || {})[k])) },
        { id: 'weak1000', name: '相性の達人', desc: '弱点をついて敵を合わせて1000体たおす', tier: 4, test: s => (s.weakKills || 0) >= 1000 },
        { id: 'coins10k', name: '王国の宝物庫', desc: '👑コインを10000ためる', tier: 2, test: s => (s.coins || 0) >= 10000 },
        { id: 'unitmax', name: '最強のしもべ', desc: 'ユニットを1体 Lv10 にする', tier: 3, test: s => Object.values(s.units || {}).some(u => (u.lv || 0) >= 10) },
        { id: 'awake1', name: '目覚めた図形', desc: 'ユニットを1体覚醒させる', tier: 3, test: s => Object.values(s.units || {}).some(u => (u.lv || 0) > UNIT_MAX) },
        { id: 'awakeall', name: '図形の頂点', desc: 'ユニットを全部覚醒させる', tier: 4, test: s => unitKeys().every(k => ((s.units || {})[k] || {}).lv > UNIT_MAX) }
    ];
    // クリアしたマップの、一番高い難しさ
    const clearedLv = s => MAPS.reduce((a, m, i) => ((s.maps || {})[i] || {}).stars ? Math.max(a, m.lv) : a, 0);

    // ---------------- 🔷 図形の絵（キャンバスで描いて覚える） ----------------
    const SPR = {};
    function px(x, c, X, Y, w, h) { x.fillStyle = c; x.fillRect(X, Y, w || 1, h || 1); }
    // 図形の線を作る（cx, cy: まん中・r: 大きさ）
    function shapePath(x, shape, cx, cy, r) {
        const poly = (n, rot, rr) => { x.beginPath(); for (let i = 0; i < n; i++) { const a = rot + i * Math.PI * 2 / n; const px0 = cx + Math.cos(a) * (rr || r), py0 = cy + Math.sin(a) * (rr || r); if (i) x.lineTo(px0, py0); else x.moveTo(px0, py0); } x.closePath(); };
        const star = (n, inner) => { x.beginPath(); for (let i = 0; i < n * 2; i++) { const a = -Math.PI / 2 + i * Math.PI / n, rr = i % 2 ? r * inner : r; const px0 = cx + Math.cos(a) * rr, py0 = cy + Math.sin(a) * rr; if (i) x.lineTo(px0, py0); else x.moveTo(px0, py0); } x.closePath(); };
        switch (shape) {
            case 'circle': case 'dot': x.beginPath(); x.arc(cx, cy, r * (shape === 'dot' ? 0.8 : 0.92), 0, Math.PI * 2); break;
            case 'ring': x.beginPath(); x.arc(cx, cy, r * 0.92, 0, Math.PI * 2); x.arc(cx, cy, r * 0.45, 0, Math.PI * 2, true); break;
            case 'tri': poly(3, -Math.PI / 2, r * 1.05); break;
            case 'prism': poly(3, -Math.PI / 2, r * 1.08); break;
            case 'diamond': x.beginPath(); x.moveTo(cx, cy - r); x.lineTo(cx + r * 0.72, cy); x.lineTo(cx, cy + r); x.lineTo(cx - r * 0.72, cy); x.closePath(); break;
            case 'kite': x.beginPath(); x.moveTo(cx + r, cy); x.lineTo(cx - r * 0.2, cy - r * 0.75); x.lineTo(cx - r * 0.55, cy); x.lineTo(cx - r * 0.2, cy + r * 0.75); x.closePath(); break;
            case 'square': x.beginPath(); x.rect(cx - r * 0.78, cy - r * 0.78, r * 1.56, r * 1.56); break;
            case 'rect': x.beginPath(); x.rect(cx - r * 0.95, cy - r * 0.55, r * 1.9, r * 1.1); break;
            case 'pillar': x.beginPath(); x.rect(cx - r * 0.42, cy - r, r * 0.84, r * 2); break;
            case 'pent': poly(5, -Math.PI / 2); break;
            case 'hex': poly(6, 0); break;
            case 'hept': poly(7, -Math.PI / 2); break;
            case 'oct': poly(8, Math.PI / 8); break;
            case 'star': star(5, 0.45); break;
            case 'star8': star(8, 0.62); break;
            case 'cross': case 'plus': { const w = r * (shape === 'plus' ? 0.36 : 0.32), L = r * 0.95; x.beginPath(); [[-w, -L], [w, -L], [w, -w], [L, -w], [L, w], [w, w], [w, L], [-w, L], [-w, w], [-L, w], [-L, -w], [-w, -w]].forEach(([a, b], i) => i ? x.lineTo(cx + a, cy + b) : x.moveTo(cx + a, cy + b)); x.closePath(); break; }
            default: x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2);
        }
    }
    // 図形をぬる（属性の色のグラデーション・白いふち）
    function paintShape(x, shape, el, cx, cy, r, line) {
        const E = ELEM[el] || ELEM.none;
        const g = x.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r * 1.2);
        g.addColorStop(0, '#ffffff'); g.addColorStop(0.25, E.col); g.addColorStop(1, E.deep);
        shapePath(x, shape, cx, cy, r);
        x.fillStyle = g; x.fill(shape === 'ring' ? 'evenodd' : 'nonzero');
        x.lineWidth = line || Math.max(1.5, r * 0.12); x.strokeStyle = 'rgba(255,255,255,0.9)'; x.lineJoin = 'round'; x.stroke();
        if (shape === 'prism') { // にじの線
            ['#ff6a3d', '#3fa4ff', '#45d16e'].forEach((c, i) => { x.strokeStyle = c; x.lineWidth = r * 0.12; x.beginPath(); x.moveTo(cx - r * 0.55 + i * r * 0.1, cy + r * 0.35 - i * r * 0.22); x.lineTo(cx + r * 0.55 - i * r * 0.1, cy + r * 0.35 - i * r * 0.22); x.stroke(); });
        }
    }
    // ユニットの絵（48×48）: 輪郭だけ（属性の色の線が光る・中はぬらない。2026-11-30）
    function unitSprite(key) {
        const k = 'u' + key; if (SPR[k]) return SPR[k];
        const U = UNITS[key] || {}, E = ELEM[U.el] || ELEM.none, shape = U.shape || 'circle';
        const c = document.createElement('canvas'); c.width = 48; c.height = 48;
        const x = c.getContext('2d');
        x.lineJoin = 'round';
        shapePath(x, shape, 24, 23, 17);
        x.strokeStyle = 'rgba(0,0,0,0.55)'; x.lineWidth = 6; x.stroke();            // どの地面の上でも見えるように、うしろに暗い線
        x.shadowColor = E.col; x.shadowBlur = 8; x.strokeStyle = E.col; x.lineWidth = 3.2; x.stroke(); // 属性の色の線（光る）
        x.shadowBlur = 0; x.strokeStyle = 'rgba(255,255,255,0.7)'; x.lineWidth = 1; x.stroke();       // まん中に白い細い線
        if (shape === 'prism') ['#ff6a3d', '#3fa4ff', '#45d16e'].forEach((col, i) => { x.strokeStyle = col; x.lineWidth = 2; x.beginPath(); x.moveTo(24 - 9 + i * 1.7, 29 - i * 3.6); x.lineTo(24 + 9 - i * 1.7, 29 - i * 3.6); x.stroke(); });
        SPR[k] = c; return c;
    }
    // 🎨 ユニットのスキン（2026-12-02・skins.js の king）: 輪郭はそのままの形で、ユニットごとの飾りが動く（12コマをくり返す）
    //   st: flame 炎 / ripple 波紋 / leaf 葉 / halo 光の輪 / gear 歯車 / volcano 火山 / frost 雪 / spore 胞子 / comet 流れ星 / orbit 土星の輪 / falls 滝 / beam 光の柱 / void 闇の渦 / rainbow にじ
    const SKIN_NF = 12;
    function unitSkinSprite(key, f, dd) {
        const d = dd || (window.Skins && Skins.kingSkin && Skins.kingSkin(key)); if (!d) return unitSprite(key);
        f = ((f % SKIN_NF) + SKIN_NF) % SKIN_NF;
        const k = 'us' + key + d.st + f; if (SPR[k]) return SPR[k];
        const U = UNITS[key] || {}, shape = U.shape || 'circle', ph = f / SKIN_NF, A = ph * Math.PI * 2, [c1, c2, c3] = d.c;
        const c = document.createElement('canvas'); c.width = 48; c.height = 48;
        const x = c.getContext('2d'); x.lineJoin = 'round'; x.lineCap = 'round';
        const cx = 24, cy = 23, r = 17, TAU = Math.PI * 2;
        const dot = (px0, py0, rr, col, a) => { x.globalAlpha = a === undefined ? 1 : a; x.fillStyle = col; x.beginPath(); x.arc(px0, py0, rr, 0, TAU); x.fill(); x.globalAlpha = 1; };
        const glint = (px0, py0, s, col, a) => { x.globalAlpha = a; x.strokeStyle = col; x.lineWidth = 1.2; x.beginPath(); x.moveTo(px0 - s, py0); x.lineTo(px0 + s, py0); x.moveTo(px0, py0 - s); x.lineTo(px0, py0 + s); x.stroke(); x.globalAlpha = 1; };
        const st = d.st;
        // ---- うしろの飾り
        if (st === 'ripple') for (const o of [0, 0.5]) { const q = (ph + o) % 1; x.globalAlpha = (1 - q) * 0.75; shapePath(x, shape, cx, cy, r * (1 + q * 0.3)); x.strokeStyle = c1; x.lineWidth = 1.6; x.stroke(); x.globalAlpha = 1; }
        if (st === 'halo') { x.save(); x.setLineDash([3.5, 3.5]); x.lineDashOffset = -ph * 14; x.strokeStyle = c2; x.lineWidth = 1.6; x.shadowColor = c1; x.shadowBlur = 6; x.beginPath(); x.arc(cx, cy, 21, 0, TAU); x.stroke(); x.restore(); }
        if (st === 'gear') { x.fillStyle = c2; for (let i = 0; i < 12; i++) { const a = i * TAU / 12 + ph * TAU / 12; x.save(); x.translate(cx + Math.cos(a) * 20.5, cy + Math.sin(a) * 20.5); x.rotate(a); x.fillRect(-2, -2.2, 4, 4.4); x.restore(); } x.strokeStyle = c2; x.lineWidth = 1.2; x.beginPath(); x.arc(cx, cy, 19, 0, TAU); x.stroke(); }
        if (st === 'orbit') { x.save(); x.translate(cx, cy); x.rotate(-0.35); x.strokeStyle = c2; x.lineWidth = 2.2; x.globalAlpha = 0.85; x.beginPath(); x.ellipse(0, 0, 22, 7, 0, Math.PI, TAU); x.stroke(); x.restore(); }
        if (st === 'void') { const g = x.createRadialGradient(cx, cy, 1, cx, cy, 16); g.addColorStop(0, '#000'); g.addColorStop(0.6, c2 + '88'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.globalAlpha = 0.7 + 0.3 * Math.sin(A); x.beginPath(); x.arc(cx, cy, 16, 0, TAU); x.fill(); x.globalAlpha = 1; }
        if (st === 'beam') { for (let i = 0; i < 3; i++) { const a = 0.25 + 0.2 * Math.sin(A + i * 2.1), w = 3 + i; const g = x.createLinearGradient(0, 0, 0, 24); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, c1); x.globalAlpha = a; x.fillStyle = g; x.fillRect(cx - w / 2 + (i - 1) * 5, 0, w, 24); } x.globalAlpha = 1; }
        if (st === 'volcano') { const g = x.createRadialGradient(cx, cy + 4, 2, cx, cy, 18); g.addColorStop(0, c2); g.addColorStop(1, 'rgba(0,0,0,0)'); x.globalAlpha = 0.35 + 0.25 * Math.sin(A * 2); x.fillStyle = g; x.beginPath(); x.arc(cx, cy, 18, 0, TAU); x.fill(); x.globalAlpha = 1; }
        // ---- 輪郭（形はユニットのまま）
        shapePath(x, shape, cx, cy, r);
        x.strokeStyle = 'rgba(0,0,0,0.6)'; x.lineWidth = 6.5; x.stroke();
        let gr;
        if (st === 'rainbow' && x.createConicGradient) { gr = x.createConicGradient(A, cx, cy); ['#ff6a8a', '#ffd84a', '#7fffd4', '#7ab8ff', '#d58cff', '#ff6a8a'].forEach((col, i) => gr.addColorStop(i / 5, col)); }
        else { gr = x.createLinearGradient(0, cy - r, 0, cy + r); gr.addColorStop(0, c1); gr.addColorStop(1, c2); }
        x.shadowColor = st === 'void' ? c1 : c2; x.shadowBlur = 8 + 3 * Math.sin(A); x.strokeStyle = gr; x.lineWidth = 3.4; x.stroke();
        x.shadowBlur = 0; x.strokeStyle = c3 || 'rgba(255,255,255,0.8)'; x.globalAlpha = 0.85; x.lineWidth = 1; x.stroke(); x.globalAlpha = 1;
        if (shape === 'prism') ['#ff6a3d', '#3fa4ff', '#45d16e'].forEach((col, i) => { x.strokeStyle = col; x.lineWidth = 2; x.beginPath(); x.moveTo(24 - 9 + i * 1.7, 29 - i * 3.6); x.lineTo(24 + 9 - i * 1.7, 29 - i * 3.6); x.stroke(); });
        // ---- 前の飾り
        if (st === 'flame') {
            for (let i = 0; i < 3; i++) { const fx = cx + (i - 1) * 6, h = 7 + 3 * Math.sin(A * 2 + i * 2.2), by = cy - r * 0.62 + Math.abs(i - 1) * 3; const g = x.createLinearGradient(0, by - h, 0, by); g.addColorStop(0, c3); g.addColorStop(1, c2); x.fillStyle = g; x.globalAlpha = 0.9; x.beginPath(); x.moveTo(fx - 3, by); x.quadraticCurveTo(fx - 3.5, by - h * 0.5, fx + Math.sin(A + i) * 1.5, by - h); x.quadraticCurveTo(fx + 3.5, by - h * 0.5, fx + 3, by); x.closePath(); x.fill(); x.globalAlpha = 1; }
            for (let i = 0; i < 2; i++) { const q = (ph + i / 2) % 1; dot(cx - 6 + i * 12 + Math.sin(A * 2 + i) * 2, cy - r - q * 6 + 2, 1.3, c1, 1 - q); }
        }
        if (st === 'ripple') dot(cx, cy - 4 + Math.sin(A) * 2, 2.6, c3, 0.9);
        if (st === 'leaf') for (let i = 0; i < 3; i++) { const a = A + i * TAU / 3; x.save(); x.translate(cx + Math.cos(a) * 19, cy + Math.sin(a) * 19); x.rotate(a + Math.PI / 2); x.fillStyle = i % 2 ? c1 : c2; x.beginPath(); x.ellipse(0, 0, 4.2, 2.2, 0, 0, TAU); x.fill(); x.strokeStyle = c3; x.lineWidth = 0.7; x.beginPath(); x.moveTo(-3.5, 0); x.lineTo(3.5, 0); x.stroke(); x.restore(); }
        if (st === 'halo') for (let i = 0; i < 4; i++) { const a = A * 0.5 + i * TAU / 4; glint(cx + Math.cos(a) * 21, cy + Math.sin(a) * 21, 2.6, c3, 0.6 + 0.4 * Math.sin(A * 2 + i)); }
        if (st === 'gear') { x.strokeStyle = c1; x.lineWidth = 1.4; x.beginPath(); x.arc(cx, cy, 4, 0, TAU); x.stroke(); for (let i = 0; i < 3; i++) { const a = -A / 3 + i * TAU / 3; x.beginPath(); x.moveTo(cx + Math.cos(a) * 4, cy + Math.sin(a) * 4); x.lineTo(cx + Math.cos(a) * 9, cy + Math.sin(a) * 9); x.stroke(); } }
        if (st === 'volcano') for (let i = 0; i < 4; i++) { const q = (ph + i / 4) % 1, dir = (i % 2 ? 1 : -1) * (0.4 + (i >> 1) * 0.35); dot(cx + dir * q * 16, cy - r * 0.7 - q * 10 + q * q * 14, 1.6 - q * 0.6, q < 0.5 ? c3 : c1, 1 - q); }
        if (st === 'frost') { for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + A / 6; glint(cx + Math.cos(a) * 20, cy + Math.sin(a) * 20, 2.4, c1, 0.5 + 0.5 * Math.sin(A * 2 + i * 1.7)); } x.save(); x.setLineDash([2, 3]); x.globalAlpha = 0.55; shapePath(x, shape, cx, cy, r * 0.6); x.strokeStyle = c3; x.lineWidth = 1; x.stroke(); x.restore(); }
        if (st === 'spore') for (let i = 0; i < 5; i++) { const q = (ph + i / 5) % 1; dot(cx - 10 + i * 5 + Math.sin(A + i * 1.3) * 2, cy + 8 - q * 26, 1.2 + (i % 2) * 0.8, i % 2 ? c1 : c2, Math.sin(q * Math.PI)); }
        if (st === 'comet') { for (let j = 0; j < 8; j++) { const a = A - j * 0.13; dot(cx + Math.cos(a) * 20, cy + Math.sin(a) * 20, 2.4 - j * 0.25, j ? c1 : c3, 1 - j / 8); } }
        if (st === 'orbit') { x.save(); x.translate(cx, cy); x.rotate(-0.35); x.strokeStyle = c1; x.lineWidth = 2.2; x.beginPath(); x.ellipse(0, 0, 22, 7, 0, 0, Math.PI); x.stroke(); const mx = Math.cos(A) * 22, my = Math.sin(A) * 7; x.restore(); const rx = cx + mx * Math.cos(-0.35) - my * Math.sin(-0.35), ry = cy + mx * Math.sin(-0.35) + my * Math.cos(-0.35); dot(rx, ry, 2.2, c3, 1); }
        if (st === 'falls') for (let i = 0; i < 5; i++) { const q = (ph + i / 5) % 1, fx = cx - 12 + i * 6; x.globalAlpha = 0.8; x.strokeStyle = i % 2 ? c1 : c3; x.lineWidth = 1.4; x.beginPath(); x.moveTo(fx, cy - 9 + q * 18); x.lineTo(fx, cy - 9 + q * 18 + 5); x.stroke(); x.globalAlpha = 1; if (q > 0.8) dot(fx, cy + 10, 1.4, c3, (1 - q) * 4); }
        if (st === 'beam') for (let i = 0; i < 3; i++) { const q = (ph + i / 3) % 1; dot(cx - 6 + i * 6, cy + 12 - q * 30, 1.2, c3, Math.sin(q * Math.PI)); }
        if (st === 'void') for (let i = 0; i < 5; i++) { const q = (ph + i / 5) % 1, a = i * TAU / 5 + q * 3; dot(cx + Math.cos(a) * (21 * (1 - q) + 2), cy + Math.sin(a) * (21 * (1 - q) + 2), 1.5, c1, Math.min(1, q * 3) * (1 - q * 0.6)); }
        if (st === 'rainbow') for (let i = 0; i < 5; i++) { const a = i * TAU / 5 - A; glint(cx + Math.cos(a) * 21, cy + Math.sin(a) * 21, 2.2, ['#ff6a8a', '#ffd84a', '#7fffd4', '#7ab8ff', '#d58cff'][i], 0.5 + 0.5 * Math.sin(A * 3 + i)); }
        SPR[k] = c; return c;
    }
    // 敵の絵（48×48・目がある）
    function enemySprite(type, el, frame) {
        const k = 'e' + type + el + frame; if (SPR[k]) return SPR[k];
        const E = ENEMY[type];
        const c = document.createElement('canvas'); c.width = 48; c.height = 48;
        const x = c.getContext('2d');
        const bob = frame ? 1.5 : -1.5;
        if (E.fly) { x.fillStyle = 'rgba(255,255,255,0.55)'; x.beginPath(); x.ellipse(18, 14 + bob, 10, 4, -0.5, 0, Math.PI * 2); x.ellipse(18, 34 - bob, 10, 4, 0.5, 0, Math.PI * 2); x.fill(); }
        paintShape(x, E.shape, el, 24, 24, type === 'boss' ? 21 : 17, 2.4);
        x.strokeStyle = 'rgba(0,0,0,0.55)'; x.lineWidth = 1.2; shapePath(x, E.shape, 24, 24, type === 'boss' ? 21 : 17); x.stroke();
        // 目
        const ey = type === 'kite' ? 24 : 22, ex = E.fly ? 30 : 24;
        x.fillStyle = '#fff'; x.beginPath(); x.arc(ex - 5, ey, 3.6, 0, Math.PI * 2); x.arc(ex + 5, ey, 3.6, 0, Math.PI * 2); x.fill();
        x.fillStyle = '#1b1b24'; x.beginPath(); x.arc(ex - 4.2, ey + 0.6, 1.8, 0, Math.PI * 2); x.arc(ex + 5.8, ey + 0.6, 1.8, 0, Math.PI * 2); x.fill();
        if (type === 'boss') { x.fillStyle = '#ffd700'; x.beginPath(); x.moveTo(14, 8); x.lineTo(17, 1); x.lineTo(21, 6); x.lineTo(24, 0); x.lineTo(27, 6); x.lineTo(31, 1); x.lineTo(34, 8); x.closePath(); x.fill(); }
        if (type === 'tank') { x.strokeStyle = 'rgba(255,255,255,0.7)'; x.lineWidth = 2; x.strokeRect(13, 31, 22, 4); }
        if (E.heal) { x.fillStyle = '#ffffff'; x.fillRect(22, 29, 4, 9); x.fillRect(19.5, 31.5, 9, 4); }
        SPR[k] = c; return c;
    }
    function castleSprite() {
        if (SPR.castle) return SPR.castle;
        const c = document.createElement('canvas'); c.width = 24; c.height = 24;
        const x = c.getContext('2d');
        px(x, '#7d8695', 3, 9, 18, 13); px(x, '#9aa3b2', 3, 9, 18, 2);
        for (let i = 3; i < 21; i += 3) px(x, '#7d8695', i, 7, 2, 2);
        px(x, '#6a7382', 1, 4, 5, 18); px(x, '#6a7382', 18, 4, 5, 18);
        px(x, '#c0392b', 1, 2, 5, 2); px(x, '#c0392b', 18, 2, 5, 2); px(x, '#c0392b', 2, 0, 3, 2); px(x, '#c0392b', 19, 0, 3, 2);
        px(x, '#4a2c17', 9, 14, 6, 8); px(x, '#2b1a0e', 11, 14, 2, 8);
        px(x, '#ffd700', 11, 3, 2, 5); px(x, '#ffd700', 10, 4, 4, 1); px(x, '#e74c3c', 13, 3, 4, 2);
        px(x, '#2b3a55', 6, 12, 2, 3); px(x, '#2b3a55', 16, 12, 2, 3);
        SPR.castle = c;
        return c;
    }

    // ---------------- 🔷 ユニット（図形）→ 塔 ----------------
    //   kind: shoot 撃つ / pulse まわり全部 / shell 放物線で爆発（空には当たらない）/ laser 一直線 / aura まわりを強く / block 道のかべ
    //   good: 強い属性（×2）・bad: 弱い属性（×0.4）。かべは good の敵からのダメージが半分・bad の敵からは2倍
    //   cost: マナ・rar: レア度（ガチャ）。snipe: 一番強い敵をねらう・burst: 連射・chain: はねる・splash: まわりにも・poison: 毒・slow: おそく
    // 🎲 形のあるウェーブ（2026-12-03・途中から単調にならないように）
    const WAVE_THEMES = [
        { id: 'swarm', name: '🐝 大群', make: (w, n) => Array.from({ length: Math.round(n * 2.2) }, () => 'swarm') },
        { id: 'sky', name: '🪶 空の群れ', make: (w, n) => Array.from({ length: n }, (_, i) => i % 4 === 3 ? 'fast' : 'crow') },
        { id: 'iron', name: '🛡 鉄の行進', make: (w, n) => Array.from({ length: Math.ceil(n * 0.6) }, (_, i) => i % 3 === 2 ? 'healer' : 'tank') },
        { id: 'rush', name: '⚡ 突撃', make: (w, n) => Array.from({ length: Math.round(n * 1.2) }, (_, i) => i % 5 === 4 ? 'normal' : 'fast') },
        { id: 'split', name: '🧩 ぶんれつ', make: (w, n) => Array.from({ length: Math.ceil(n * 0.7) }, (_, i) => i % 3 === 2 ? 'normal' : 'split') },
        { id: 'guard', name: '👑 親衛隊', make: (w, n) => ['mini'].concat(Array.from({ length: Math.ceil(n * 0.6) }, (_, i) => i % 2 ? 'tank' : 'normal'), w >= 20 ? ['mini'] : []) }
    ];
    const UNITS = {
        TRI_FIRE: { name: 'ほのおの三角', shape: 'tri', el: 'fire', rar: 1, kind: 'shoot', cost: 45, dmg: 13, cd: 1.0, range: 3, good: ['grass'], bad: ['water'], sound: 'rice', desc: '火の玉を撃つ' },
        DIA_WATER: { name: 'みずのひし形', shape: 'diamond', el: 'water', rar: 1, kind: 'shoot', cost: 45, dmg: 13, cd: 1.0, range: 3, good: ['fire'], bad: ['grass'], sound: 'rice', desc: '水の弾を撃つ' },
        SQ_GRASS: { name: 'くさの四角', shape: 'square', el: 'grass', rar: 1, kind: 'block', cost: 40, hp: 150, good: ['water'], bad: ['fire'], desc: '道をふさぐかべ' },
        CIR_LIGHT: { name: 'ひかりの円', shape: 'circle', el: 'light', rar: 1, kind: 'pulse', cost: 60, dmg: 11, cd: 1.5, range: 2, good: ['dark'], bad: ['light'], sound: 'frost', desc: 'まわりに光の波' },
        HEX_NONE: { name: 'むの六角', shape: 'hex', el: 'none', rar: 1, kind: 'aura', cost: 70, range: 1.6, haste: 0.2, power: 0.15, desc: 'まわりの塔を強くする' },
        PEN_FIRE: { name: 'ほのおの五角', shape: 'pent', el: 'fire', rar: 2, kind: 'shell', cost: 75, dmg: 24, cd: 2.4, range: 3.8, splash: 1.1, good: ['grass'], bad: ['water'], sound: 'launch', desc: '落ちて爆発（空には×）' },
        OCT_WATER: { name: 'こおりの八角', shape: 'oct', el: 'water', rar: 2, kind: 'pulse', cost: 70, dmg: 7, cd: 1.6, range: 2.1, slow: 0.45, good: ['fire'], bad: ['grass'], sound: 'frost', desc: '冷気でおそくする' },
        CROSS_GRASS: { name: 'くさの十字', shape: 'cross', el: 'grass', rar: 2, kind: 'shoot', cost: 65, dmg: 7, cd: 1.6, range: 3, splash: 1.0, poison: 12, good: ['water'], bad: ['fire'], sound: 'rice', desc: '毒の霧' },
        STAR_DARK: { name: 'やみの星', shape: 'star', el: 'dark', rar: 2, kind: 'shoot', cost: 85, dmg: 42, cd: 2.4, range: 6, snipe: true, good: ['light'], bad: ['dark'], sound: 'laser', desc: '遠くの強い敵をねらう' },
        RING_NONE: { name: 'むの輪', shape: 'ring', el: 'none', rar: 2, kind: 'shoot', cost: 60, dmg: 7, cd: 1.1, range: 3, burst: 3, sound: 'rice', desc: '3連射' },
        WALL_WATER: { name: 'みずの壁', shape: 'rect', el: 'water', rar: 2, kind: 'block', cost: 55, hp: 190, regen: 3, good: ['fire'], bad: ['grass'], desc: '回復するかべ' },
        PILLAR_LIGHT: { name: 'ひかりの柱', shape: 'pillar', el: 'light', rar: 3, kind: 'laser', cost: 105, dmg: 28, cd: 2.0, range: 4.5, good: ['dark'], bad: ['light'], sound: 'laser', desc: 'つらぬくレーザー' },
        HEPT_DARK: { name: 'やみの七角', shape: 'hept', el: 'dark', rar: 3, kind: 'shoot', cost: 100, dmg: 18, cd: 1.3, range: 3.4, chain: 3, good: ['light'], bad: ['dark'], sound: 'laser', desc: '4体にはねる' },
        PRISM: { name: 'にじのプリズム', shape: 'prism', el: 'none', rar: 3, kind: 'pulse', cost: 115, dmg: 15, cd: 1.8, range: 2.4, good: ['fire', 'water', 'grass'], bad: ['light', 'dark'], sound: 'frost', desc: 'にじの波' }
    };
    function towerSpec(key) {
        const U = UNITS[key] || {};
        const s = { key, name: U.name || key, cost: U.cost || 50, kind: U.kind || 'shoot', range: U.range || 0, dmg: U.dmg || 0, cd: U.cd || 999, splash: U.splash || 0, sound: U.sound || 'rice', el: U.el || 'none', good: U.good || [], bad: U.bad || [], desc: U.desc || '' };
        ['hp', 'regen', 'haste', 'power', 'slow', 'poison', 'burst', 'chain', 'snipe'].forEach(f => { if (U[f] !== undefined) s[f] = U[f]; });
        if (s.kind === 'block') s.range = 0;
        if (s.kind === 'aura') { s.dmg = 0; s.cd = 999; }
        return s;
    }
    function pathCellsOf(map) {
        const cells = new Set();
        for (const path of [map.path].concat(map.path2 ? [map.path2] : [])) for (let i = 0; i < path.length - 1; i++) {
            const [x0, y0] = path[i], [x1, y1] = path[i + 1];
            const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
            for (let k = 0; k <= n; k++) { const xx = x0 + Math.sign(x1 - x0) * k, yy = y0 + Math.sign(y1 - y0) * k; if (xx >= 0 && xx < GW && yy >= 0 && yy < GH) cells.add(xx + ',' + yy); }
        }
        return cells;
    }
    const cellSet = L => new Set((L || []).map(c => c[0] + ',' + c[1]));
    // 置けないマスの絵（s: マスの大きさ）。場所ごとに少し形を変える
    function drawRock(x, kind, px, py, s, seed) {
        const r = k => { const v = Math.sin(seed * 12.99 + k * 78.23) * 43758.5; return v - Math.floor(v); }, E = (cx, cy, rx, ry, c) => { x.fillStyle = c; x.beginPath(); x.ellipse(px + cx * s, py + cy * s, rx * s, ry * s, 0, 0, Math.PI * 2); x.fill(); };
        if (kind === 'tree') { E(0.5, 0.86, 0.3, 0.08, 'rgba(0,0,0,0.22)'); x.fillStyle = '#6b4f41'; x.fillRect(px + s * 0.45, py + s * 0.5, s * 0.1, s * 0.36); [[0.5, 0.34, 0.3], [0.3, 0.46, 0.2], [0.7, 0.46, 0.21], [0.5, 0.5, 0.22]].forEach(([a, b, q], i) => E(a, b, q, q * 0.86, i ? '#cf97a6' : '#dba9b5')); for (let k = 0; k < 5; k++) E(0.26 + r(k) * 0.5, 0.2 + r(k + 9) * 0.36, 0.035, 0.03, '#efd0d7'); }
        else if (kind === 'pool') { E(0.5, 0.53, 0.5, 0.46, '#3c4a3a'); E(0.5, 0.52, 0.44, 0.39, '#41605c'); E(0.42, 0.42, 0.2, 0.07, 'rgba(190,215,200,0.22)'); if (r(1) > 0.4) { E(0.3 + r(2) * 0.4, 0.62, 0.11, 0.07, '#6f8a4c'); E(0.34 + r(2) * 0.4, 0.6, 0.025, 0.02, '#cdbfae'); } }
        else if (kind === 'pillar') { const h = 0.3 + r(1) * 0.4; E(0.5, 0.86, 0.36, 0.1, 'rgba(0,0,0,0.25)'); x.fillStyle = '#7b7664'; x.fillRect(px + s * 0.2, py + s * 0.76, s * 0.6, s * 0.12); x.fillStyle = '#a19b86'; x.fillRect(px + s * 0.28, py + s * (0.78 - h), s * 0.44, s * h); x.fillStyle = 'rgba(0,0,0,0.16)'; for (const k of [0.4, 0.52, 0.64]) x.fillRect(px + s * k, py + s * (0.78 - h), s * 0.035, s * h); E(0.5, 0.78 - h, 0.22, 0.07, '#b8b29c'); if (r(2) > 0.5) E(0.3, 0.8, 0.12, 0.06, '#66724e'); }
        else if (kind === 'lava') { E(0.5, 0.52, 0.5, 0.47, '#2b2123'); E(0.5, 0.52, 0.42, 0.38, '#9c3f26'); E(0.5, 0.52, 0.32, 0.27, '#c8663a'); E(0.36 + r(1) * 0.28, 0.46, 0.13, 0.07, '#e0a060'); E(0.4 + r(2) * 0.2, 0.64, 0.1, 0.05, '#3a2a2a'); }
        else { x.fillStyle = '#7f9abb'; x.fillRect(px, py, s + 1, s + 1); E(0.32, 0.6, 0.26, 0.2, '#dfe7f0'); E(0.64, 0.56, 0.3, 0.24, '#eaf0f6'); E(0.5, 0.7, 0.36, 0.14, '#cfdae6'); }
    }
    function drawPow(x, px, py, s, t) { // 力の石
        x.fillStyle = 'rgba(60,54,44,0.55)'; x.beginPath(); x.ellipse(px + s / 2, py + s / 2, s * 0.42, s * 0.42, 0, 0, Math.PI * 2); x.fill();
        x.strokeStyle = `rgba(232,200,120,${0.65 + 0.25 * Math.sin(t * 2)})`; x.lineWidth = Math.max(1, s * 0.05); x.beginPath(); x.arc(px + s / 2, py + s / 2, s * 0.36, 0, Math.PI * 2); x.stroke();
        x.beginPath(); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 - Math.PI / 2; x[i ? 'lineTo' : 'moveTo'](px + s / 2 + Math.cos(a) * s * 0.26, py + s / 2 + Math.sin(a) * s * 0.26); } x.closePath(); x.stroke();
    }
    function bar(x, px0, py0, w, f, col) { x.fillStyle = 'rgba(0,0,0,0.65)'; x.fillRect(px0, py0, w, 5); x.fillStyle = col; x.fillRect(px0 + 1, py0 + 1, Math.max(0, Math.min(1, f)) * (w - 2), 3); }
    const err = () => { if (remote) return; try { SoundManager.sfx('ui', 'error'); } catch (e) {} };

    // ---------------- 👑 コイン・ガチャ・図鑑・デッキ・強化（この端末に保存） ----------------
    const STARTERS = ['TRI_FIRE', 'DIA_WATER', 'SQ_GRASS', 'CIR_LIGHT', 'HEX_NONE'];
    const DECK_MAX = 6, UNIT_MAX = 10;
    const GACHA_COST = 100, GACHA10_COST = 900;
    const RARITY = [null,
        { name: 'ノーマル', star: '★', col: '#b8c4dc', rate: 0.62, shards: 1 },
        { name: 'レア', star: '★★', col: '#5fd8ff', rate: 0.3, shards: 2 },
        { name: '激レア', star: '★★★', col: '#ffd700', rate: 0.08, shards: 3 }];
    const STAGE_MULT = [1, 1, 1.5, 2.2, 3, 4]; // 難しさ（★）ごとのコインの倍率
    const GUPS = [
        { id: 'atk', icon: '⚔', name: '攻撃', desc: '全部の塔の攻撃（かべはHP）', max: 20, base: 120, fmt: l => `+${l * 5}%` },
        { id: 'spd', icon: '⚡', name: '攻撃の速さ', desc: '全部の塔の攻撃の速さ', max: 15, base: 150, fmt: l => `+${l * 4}%` },
        { id: 'range', icon: '🎯', name: '射程', desc: '全部の塔のとどく広さ', max: 10, base: 180, fmt: l => `+${(l * 0.05).toFixed(2)}マス` },
        { id: 'mana', icon: '💧', name: 'はじめのマナ', desc: 'ステージの最初にあるマナ', max: 10, base: 100, fmt: l => `+${l * 8}` },
        { id: 'regen', icon: '🌊', name: 'マナのしずく', desc: '敵をたおしたときのマナ', max: 10, base: 160, fmt: l => `+${l * 8}%` }, // 2026-12-03: 時間でたまるマナはなくしたので、たおしたときのマナに
        { id: 'castle', icon: '🏰', name: '城のHP', desc: '城のHP（最大）', max: 10, base: 140, fmt: l => `+${l}` },
        { id: 'skill', icon: '👑', name: 'スキルの回復', desc: '王様のスキルが使えるまでの時間', max: 10, base: 200, fmt: l => `-${l * 4}%` }
    ];
    // 👑 王の力: 上の強化が全部 MAX になると開く。上限なし・値段は1回ごとに同じだけ上がる
    const XUPS = [
        { id: 'xatk', icon: '🗡', name: '王の剣', desc: '全部の塔の攻撃', max: Infinity, base: 4000, step: 1000, fmt: l => `+${l * 2}%` },
        { id: 'xlife', icon: '🛡', name: '王の盾', desc: '城のHP', max: Infinity, base: 3000, step: 1000, fmt: l => `+${l}` },
        { id: 'xthunder', icon: '🌩', name: '王の雷', desc: '雷のダメージ', max: Infinity, base: 3000, step: 1000, fmt: l => `+${l * 10}%` }
    ];
    const xOpen = s => GUPS.every(g => ((s.gups || {})[g.id] || 0) >= g.max);
    // 🌟 覚醒: Lv10 の次。どのユニットも攻撃（かべはHP・まわりを強くする力）が 1.2倍になり、1つずつ違う力がつく。set: その値にする・mul: 倍にする・add: 足す
    const AWAKE_X = 1.2, AWAKE_COST = [0, 8000, 12000, 16000], AWAKE_SHARDS = 10;
    const AWAKE = {
        TRI_FIRE: { desc: '火の玉が爆発して、まわりの敵にも当たる', set: { splash: 0.8 } },
        DIA_WATER: { desc: '当たった敵がおそくなる', set: { slow: 0.3 } },
        SQ_GRASS: { desc: 'HPが少しずつ回復する', set: { regen: 4 } },
        CIR_LIGHT: { desc: '光の波が広くとどく', add: { range: 0.7 } },
        HEX_NONE: { desc: '強くする範囲が広がる', add: { range: 0.8 } },
        PEN_FIRE: { desc: '1回に2発撃つ', set: { burst: 2 } },
        OCT_WATER: { desc: '敵をもっとおそくする', set: { slow: 0.62 } },
        CROSS_GRASS: { desc: '毒のダメージが2倍になる', mul: { poison: 2 } },
        STAR_DARK: { desc: '撃つ速さが1.5倍になる', mul: { cd: 1 / 1.5 } },
        RING_NONE: { desc: '3連射が5連射になる', set: { burst: 5 } },
        WALL_WATER: { desc: '回復の速さが4倍になる', mul: { regen: 4 } },
        PILLAR_LIGHT: { desc: '撃つ速さが1.5倍になる', mul: { cd: 1 / 1.5 } },
        HEPT_DARK: { desc: '7体にはねる', set: { chain: 6 } },
        PRISM: { desc: '苦手な属性がなくなる', set: { bad: [] } }
    };
    const lvText = lv => lv > UNIT_MAX ? '覚醒' : 'Lv' + lv;
    const unitKeys = () => Object.keys(UNITS);
    const unitDef = key => UNITS[key] || {};
    const rarityOf = key => (UNITS[key] || {}).rar || 1;
    const KIND_JP = { shoot: '🎯 撃つ', pulse: '🌊 まわり全部', shell: '💥 爆発', laser: '🔦 レーザー', aura: '🔆 まわりを強く', block: '🧱 かべ' };
    const roleOf = key => KIND_JP[(UNITS[key] || {}).kind] || '？';
    const gupCost = (g, lv) => g.step ? g.base + g.step * lv : Math.round(g.base * Math.pow(1.35, lv));
    const unitCost = (lv, key) => lv >= UNIT_MAX ? { coins: AWAKE_COST[rarityOf(key)], shards: AWAKE_SHARDS } : { coins: Math.round(60 * Math.pow(1.45, lv)), shards: lv + 1 };
    const rewardMult = mapIdx => STAGE_MULT[(MAPS[mapIdx] || MAPS[0]).lv] || 1;
    // ステージの報酬（👑）: ウェーブを守るごと・クリア・はじめてのクリア・はじめての★3
    const waveCoins = (w, mult) => Math.round((3 + w * 0.6) * mult * 1.2); // 👑 2026-12-03: コイン 1.2倍
    const clearCoins = mult => ({ clear: Math.round(150 * mult * 1.2), first: Math.round(250 * mult * 1.2), star3: Math.round(150 * mult * 1.2) }); // 👑 1.2倍
    const IMG = {};
    function unitImg(key) {
        const d = window.Skins && Skins.kingSkin && Skins.kingSkin(key), ik = key + (d ? ':' + d.st : '');
        if (IMG[ik]) return IMG[ik];
        try { return (IMG[ik] = (d ? unitSkinSprite(key, 2, d) : unitSprite(key)).toDataURL()); } catch (e) { return ''; }
    }
    // ユニットの強化（Lv）と全体の強化を入れた塔の強さ
    function upgradedSpec(key, ulv, g) {
        const s = towerSpec(key), aw = ulv > UNIT_MAX && AWAKE[key], L = Math.min(UNIT_MAX, ulv || 0), ax = aw ? AWAKE_X : 1; g = g || {};
        if (aw) { s.awake = true; Object.assign(s, aw.set); for (const k in aw.mul) s[k] *= aw.mul[k]; for (const k in aw.add) s[k] += aw.add[k]; }
        const atk = (1 + 0.05 * (g.atk || 0)) * (1 + 0.02 * (g.xatk || 0)) * ax, spd = 1 + 0.04 * (g.spd || 0), rng = 0.05 * (g.range || 0);
        s.ulv = aw ? UNIT_MAX + 1 : L;
        if (s.kind === 'block') { s.hp = Math.round(s.hp * (1 + 0.15 * L) * atk); return s; }
        if (s.kind === 'aura') { const m = (1 + 0.08 * L) * ax; s.haste *= m; s.power *= m; s.range += rng; return s; }
        s.dmg = s.dmg * (1 + 0.12 * L) * atk;
        if (s.poison) s.poison = s.poison * (1 + 0.12 * L) * atk;
        s.cd = s.cd / ((1 + 0.04 * L) * spd);
        s.range = s.range + 0.05 * L + rng;
        return s;
    }
    // 図鑑に出す強さの文
    function specLines(s) {
        if (s.kind === 'block') return [['❤ HP', Math.round(s.hp)]];
        if (s.kind === 'aura') return [['⚡ 速さアップ', Math.round(s.haste * 100) + '%'], ['⚔ 攻撃アップ', Math.round(s.power * 100) + '%'], ['🎯 範囲', s.range.toFixed(2)]];
        return [['⚔ 攻撃', Math.round(s.dmg)], ['⚡ 回/秒', (1 / s.cd).toFixed(2)], ['🎯 射程', s.range.toFixed(2)]];
    }
    // 強い・弱い（短く。アイコンだけ）
    const elIcons = els => (els || []).map(e => ELEM[e].icon).join('') || '－';
    function matchText(s) {
        if (s.kind === 'aura') return '属性なし';
        return `${ELEM[s.el].icon}${ELEM[s.el].name}　強い ${elIcons(s.good)}　弱い ${elIcons(s.bad)}`;
    }

    const TD = {
        el: {}, raf: 0, mapIdx: 0,
        isOpen() { return !!(this.el.root && !this.el.root.hidden); },
        activityKey() { return 'td'; },
        save() { try { return JSON.parse(localStorage.getItem('inamu_td_save') || '{}'); } catch (e) { return {}; } },
        writeSave(s) { try { localStorage.setItem('inamu_td_save', JSON.stringify(s)); } catch (e) {} },
        ach() { return this.save().ach || {}; },
        unlock(id) {
            const s = this.save(); s.ach = s.ach || {};
            if (s.ach[id]) return;
            s.ach[id] = Date.now(); this.writeSave(s);
            const a = ACH.find(x => x.id === id);
            if (a) this.toast(`🏅 実績解除！「${a.name}」`);
            snd('clear', { gap: 0 });
        },
        // 記録から取れる実績（test のあるもの）をまとめて確かめる
        checkAch() {
            const s = this.meta(), G = window.Meta ? Meta.G('king') : {}, got = s.ach || {};
            for (const a of ACH) if (a.test && !got[a.id]) { let ok = false; try { ok = !!a.test(s, G); } catch (e) {} if (ok) this.unlock(a.id); }
        },
        // マップが遊べるか（前のマップをクリアすると次が開く）
        unlocked(i) { if (i <= 0) return true; const m = this.meta().maps || {}; return !!(m[afterOf(i)] || {}).stars; },
        homeRecords() {
            const s = this.meta(), m = s.maps || {};
            let cleared = 0, stars = 0, best = 0;
            MAPS.forEach((mp, i) => { const r = m[i] || {}; if (r.stars) { cleared++; stars += r.stars; } best = Math.max(best, r.best || 0); });
            return [['クリアしたマップ', `${cleared} / ${MAPS.length}`], ['★の合計', `${stars} / ${MAPS.length * 3}`], ['最高ウェーブ', best ? `${best}` : '－'], ['図形の大王', `${s.bosses || 0}体たおした`], ['実績', `${Object.keys(s.ach || {}).length} / ${ACH.length}`], ['コイン', `${(s.coins || 0).toLocaleString()}`], ['ユニット', `${unitKeys().filter(k => (s.units || {})[k]).length} / ${unitKeys().length}`]];
        },
        init() {
            const root = document.createElement('div');
            root.id = 'td-root'; root.className = 'mg-root'; root.hidden = true;
            root.innerHTML = `
                <div id="td-setup" class="bg-panel td-setup">
                    <div class="ws-head td-head"><canvas id="td-hero-cv" width="24" height="24"></canvas><h2>キングディフェンス</h2><div class="bg-choice td-sub"><button id="td-btn-help">ℹ 遊び方</button><button id="td-btn-close">🏠 ホーム</button></div></div>
                    <div class="td-wallet"><span id="td-coins" title="コイン">👑 0</span><span id="td-stars" title="★の合計">★ 0</span><span id="td-owned" title="持っているユニット">📖 0</span></div>
                    <div class="td-tabs" id="td-tabs"><button data-tab="stage">⚔<span> ステージ</span></button><button data-tab="gacha">🎰<span> ガチャ</span></button><button data-tab="book">📖<span> 図鑑・デッキ</span></button><button data-tab="up">⬆<span> 強化</span></button><button data-tab="ach" id="td-btn-ach">🏅<span> 実績</span></button></div>
                    <div id="td-tab-stage">
                        <div id="td-maps" class="td-maps"></div>
                        <div class="td-lvbox" id="td-diffs"></div>
                        <div id="td-reward" class="td-reward"></div>
                        <div id="td-deck-mini" class="td-deck-mini"></div>
                        <button id="td-btn-start" class="bg-big td-start">▶ 出陣！</button>
                        <button id="td-btn-room" class="td-room">🌐 部屋で協力・対戦</button>
                    </div>
                    <div id="td-tab-other" class="td-tab-body" hidden></div>
                </div>
                <div id="td-game" hidden>
                    <div class="mg-top"><div class="mg-title" id="td-hud"></div>
                        <div class="bg-top-btns"><button id="td-btn-wave" title="次のウェーブ">▶ 次</button><button id="td-btn-speed" title="速さ">×1</button><button id="td-btn-pause" title="一時停止">⏸</button><button id="td-btn-exit" title="やめる">🚪</button></div></div>
                    <div id="td-next"></div>
                    <div id="td-net" hidden></div>
                    <div id="td-wrap"><canvas id="td-canvas"></canvas><div id="td-banner"></div></div><div id="td-wait" hidden></div>
                    <div id="td-skills"></div>
                    <div id="td-panel"></div>
                    <div id="td-bar"></div>
                    <div id="td-msg" class="mg-msg"></div>
                </div>
                <div id="td-dialog" class="mg-dialog" hidden><div class="bg-panel" id="td-dialog-body"></div></div>`;
            document.body.appendChild(root);
            const $ = id => root.querySelector('#' + id);
            this.el = { root, setup: $('td-setup'), game: $('td-game'), canvas: $('td-canvas'), hud: $('td-hud'), next: $('td-next'), bar: $('td-bar'), panel: $('td-panel'), skills: $('td-skills'), msg: $('td-msg'), dialog: $('td-dialog'), dialogBody: $('td-dialog-body'), maps: $('td-maps'), diffs: $('td-diffs'), net: $('td-net'), wait: $('td-wait'), banner: $('td-banner'), coins: $('td-coins'), stars: $('td-stars'), owned: $('td-owned'), tabs: $('td-tabs'), tabStage: $('td-tab-stage'), tabOther: $('td-tab-other'), reward: $('td-reward'), deckMini: $('td-deck-mini') };
            if (window.wideSetup) { this.el.setup.classList.add('ws-panel'); wideSetup(this.el.tabStage, '#td-diffs, #td-reward, #td-deck-mini, #td-btn-start, #td-btn-room', { inner: true }); }
            this.el.tabs.onclick = e => { const b = e.target.closest('button'); if (b) { this.tab = b.dataset.tab; snd('place', { gap: 0 }); this.renderSetup(); } };
            this.el.maps.onclick = e => { const b = e.target.closest('.td-map'); if (!b) return; const i = +b.dataset.i; if (!this.unlocked(i)) { err(); this.toast(`🔒 「${MAPS[afterOf(i)].name}」をクリアすると開きます`); return; } this.mapIdx = i; this.renderSetup(); };
            $('td-btn-start').onclick = () => { if (!this.unlocked(this.mapIdx)) { err(); return; } this.start(); };
            $('td-btn-room').onclick = () => { this.close(); if (window.RoomsUI) RoomsUI.openFor('king'); };
            $('td-btn-close').onclick = () => this.close();
            $('td-btn-help').onclick = () => this.dialog('📖 遊び方', '敵（図形の軍団）は道を通って城をねらってくる。城にたどり着かれると城のHPが減り、0になると負け。\n💧 マナは、敵をたおしたとき・ウェーブを守ったときにもらえる（時間ではたまらない）。\n\n下の一覧からユニットを選び、草の上をタップして置く（かべは道の上）。置いた塔をタップすると、合成（強化）・売却ができる。同じユニットを重ねて置いても合成。\n\n🔥💧🌿✨🌑 属性: 強い相手に×2、弱い相手に×0.4。\n🔥→🌿→💧→🔥　✨⇄🌑\n「次のウェーブ」で敵の属性を見て選ぼう。\n\n王様のスキル: ⚡ 雷（ボタンを押してから場所をタップ）、💚 城の修理、⏸ 時間停止。\n\n👑 中ボス・ボスは特殊能力を使う: 👻 透明化（少しの間、攻撃を受けない）・🎲 属性チェンジ（ランダムな属性に変わる）・💥 ユニット破壊（赤い線でねらったユニットをこわす。★2以上なら★が1つへる）・🏃 ダッシュ・💚 回復。頭の上のマークで、どの能力を持っているかわかる。\n\nマナ: 時間・敵をたおす・ウェーブを守ると増える。ウェーブの終わりに、ためたマナの3%が利子でもらえる。30ウェーブ守ればクリア！\n\n🗺 マップには難しさ（★1〜★5）がある。前のマップをクリアすると、次のマップが開く。\n👑 コイン: ウェーブを守るたびと、クリアでもらえる（難しいマップほど多い）。\n🎰 ガチャでユニットが仲間に。持っているユニットが出たら 🧩かけら。\n📖 図鑑でユニットを強化・デッキ（6体まで）を決める。⬆ 強化で全部の塔や城を強くできる。', [['OK', () => {}]]);
            $('td-btn-exit').onclick = () => this.net ? this.dialog('部屋の対戦をぬけますか？', this.net.mode === 'vs' ? 'ぬけると負けになります。' : (this.net.host ? 'あなたは部屋を作った人なので、ぬけるとみんなの遊びが終わります。' : ''), [['ぬける', () => { this.leaveNet(); this.toSetup(); }], ['続ける', () => {}]])
                : this.dialog('ステージをやめますか？', this.st ? `👑 ここまでのコイン +${this.st.earned}（もうもらっています）` : '', [['やめる', () => this.toSetup()], ['続ける', () => {}]]);
            $('td-btn-wave').onclick = () => this.nextWave(true);
            $('td-btn-speed').onclick = () => { this.speed = { 1: 2, 2: 4, 4: 8 }[this.speed] || 1; $('td-btn-speed').textContent = '×' + this.speed; }; // ⏩ ×1・×2・×4・×8
            $('td-btn-pause').onclick = () => this.togglePause();
            this.el.canvas.addEventListener('click', e => this.clickCanvas(e));
            window.addEventListener('keydown', e => { if (this.isOpen() && this.st && !this.net && !this.el.game.hidden && (e.key === 'p' || e.key === 'P')) this.togglePause(); });
            window.addEventListener('resize', () => { if (this.isOpen() && this.st) this.layout(); });
            const hero = $('td-hero-cv').getContext('2d'); hero.imageSmoothingEnabled = false; hero.drawImage(castleSprite(), 0, 0);
        },
        open() {
            if (!this.el.root) this.init();
            if (window.closeOtherGames) closeOtherGames(this);
            this.el.root.hidden = false;
            this.toSetup();
        },
        close() { if (this.net) this.leaveNet(); cancelAnimationFrame(this.raf); this.raf = 0; this.st = null; if (this.el.root) this.el.root.hidden = true; if (window.Hub && Hub.current === 'king') Hub.renderRecords(); },
        toSetup() { if (this.net) this.leaveNet(); cancelAnimationFrame(this.raf); this.raf = 0; this.st = null; this.el.game.hidden = true; this.el.setup.hidden = false; this.el.dialog.hidden = true; this.renderSetup(); },
        drawPreview(cv, m) {
            const x = cv.getContext('2d'), th = THEMES[m.theme], cs = 10;
            const cells = pathCellsOf(m);
            for (let gy = 0; gy < GH; gy++) for (let gx = 0; gx < GW; gx++) { x.fillStyle = cells.has(gx + ',' + gy) ? th.p1 : (gx + gy) % 2 ? th.g1 : th.g2; x.fillRect(gx * cs, gy * cs, cs, cs); }
            for (const [k, c] of [['mud', 'rgba(60,44,24,0.45)'], ['hot', 'rgba(200,70,30,0.5)']]) for (const [a, b] of m[k] || []) { x.fillStyle = c; x.fillRect(a * cs, b * cs, cs, cs); }
            for (const [a, b] of m.rocks || []) drawRock(x, th.rock, a * cs, b * cs, cs, a * 7 + b); for (const [a, b] of m.pow || []) drawPow(x, a * cs, b * cs, cs, 0);
            x.imageSmoothingEnabled = false;
            const e = m.path[m.path.length - 1]; x.drawImage(castleSprite(), Math.min(GW - 1, e[0]) * cs - 4, e[1] * cs - 8, 18, 18);
        },
        // ---------------- 👑 コイン・ユニット・デッキ・強化 ----------------
        meta() {
            const s = this.save();
            if (s.v !== 2) {
                // 2026-11-29: 図形のユニットに作り直し。前のユニット・マップの記録はなくして、持っていたユニットの分はコインで返す
                let back = 0; for (const k in (s.units || {})) if (!STARTERS.includes(k)) back += 150 + 60 * ((s.units[k] || {}).lv || 0);
                const had = !!s.units;
                s.coins = (s.coins || 0) + back + (had ? 0 : 300);
                s.units = {}; STARTERS.forEach(k => { s.units[k] = { lv: 0, shards: 0 }; });
                s.deck = STARTERS.slice(0, DECK_MAX); s.pulls = s.pulls || 0;
                s.maps = {}; s.v = 2;
                this.writeSave(s);
            }
            s.gups = s.gups || {}; s.coins = s.coins || 0; s.maps = s.maps || {};
            const valid = k => s.units[k] && UNITS[k];
            s.deck = (s.deck || []).filter(valid).slice(0, DECK_MAX);
            if (!s.deck.length) s.deck = STARTERS.filter(valid);
            return s;
        },
        addCoins(n) {
            if (!n) return;
            const s = this.meta(); s.coins += n; this.writeSave(s);
            if (this.st) this.st.earned = (this.st.earned || 0) + n;
        },
        pull(n) {
            const s = this.meta(), cost = n >= 10 ? GACHA10_COST : GACHA_COST;
            if (s.coins < cost) return null;
            s.coins -= cost;
            const keys = unitKeys(), out = [];
            for (let i = 0; i < n; i++) {
                const r = Math.random();
                let rar = r < RARITY[3].rate ? 3 : r < RARITY[3].rate + RARITY[2].rate ? 2 : 1;
                if (n >= 10 && i === n - 1 && !out.some(o => o.rar >= 2)) rar = 2; // 10回: レア以上1体は必ず
                const pool = keys.filter(k => rarityOf(k) === rar);
                if (!pool.length) continue;
                const k = pool[Math.floor(Math.random() * pool.length)];
                const isNew = !s.units[k];
                if (isNew) { s.units[k] = { lv: 0, shards: 0 }; if (s.deck.length < DECK_MAX) s.deck.push(k); }
                else s.units[k].shards += RARITY[rar].shards;
                out.push({ k, rar, isNew, shards: isNew ? 0 : RARITY[rar].shards });
            }
            s.pulls = (s.pulls || 0) + n;
            this.writeSave(s);
            return out;
        },
        buyGup(g) {
            const s = this.meta(), lv = s.gups[g.id] || 0;
            if (lv >= g.max) return;
            const c = gupCost(g, lv);
            if (s.coins < c || (g.step && !xOpen(s))) { err(); return; }
            s.coins -= c; s.gups[g.id] = lv + 1; this.writeSave(s);
            snd('upgrade', { gap: 0 }); this.renderSetup();
        },
        upUnit(k) {
            const s = this.meta(), u = s.units[k];
            if (!u || u.lv > UNIT_MAX) return;
            const c = unitCost(u.lv, k);
            if (s.coins < c.coins || u.shards < c.shards) { err(); return; }
            s.coins -= c.coins; u.shards -= c.shards; u.lv++; this.writeSave(s);
            snd(u.lv > UNIT_MAX ? 'clear' : 'upgrade', { gap: 0 }); if (u.lv > UNIT_MAX) this.toast(`🌟 ${unitDef(k).name}が覚醒した！`); this.renderSetup();
            const big = this.el.setup.querySelector('.td-detail-img'); if (big) { big.classList.remove('pop'); void big.offsetWidth; big.classList.add('pop'); }
        },
        toggleDeck(k) {
            const s = this.meta();
            if (!s.units[k]) return;
            const i = s.deck.indexOf(k);
            if (i >= 0) {
                if (s.deck.length <= 1) { err(); this.toast('デッキには1体以上いります'); return; }
                s.deck.splice(i, 1);
            } else {
                if (s.deck.length >= DECK_MAX) { err(); this.toast(`デッキは${DECK_MAX}体までです（どれかを外してね）`); return; }
                s.deck.push(k);
            }
            this.writeSave(s); snd('place', { gap: 0 }); this.renderSetup();
        },
        totalStars() { const m = this.meta().maps || {}; let n = 0; MAPS.forEach((mp, i) => { n += (m[i] || {}).stars || 0; }); return n; },

        // ---------------- 準備の画面（タブ） ----------------
        renderSetup() {
            this.checkAch();
            const s = this.meta(), keys = unitKeys();
            this.tab = this.tab || 'stage';
            if (!this.unlocked(this.mapIdx)) this.mapIdx = 0;
            this.el.coins.textContent = `👑 ${s.coins.toLocaleString()}`;
            this.el.stars.textContent = `★ ${this.totalStars()} / ${MAPS.length * 3}`;
            this.el.owned.textContent = `📖 ${keys.filter(k => s.units[k]).length} / ${keys.length}`;
            this.el.tabs.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.tab === this.tab));
            this.el.tabStage.hidden = this.tab !== 'stage';
            this.el.tabOther.hidden = this.tab === 'stage';
            if (this.tab === 'stage') this.renderStages(s);
            else if (this.tab === 'gacha') this.renderGacha(s);
            else if (this.tab === 'book') this.renderBook(s);
            else if (this.tab === 'up') this.renderUps(s);
            else this.renderAch();
        },
        renderStages(s) {
            const M = this.el.maps, maps = s.maps || {};
            M.innerHTML = '';
            const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
            MAPS.forEach((m, i) => {
                const open = this.unlocked(i);
                const b = mk('button', 'td-map' + (i === this.mapIdx ? ' on' : '') + (open ? '' : ' locked')); b.dataset.i = i;
                const cv = document.createElement('canvas'); cv.width = 160; cv.height = 90; this.drawPreview(cv, m);
                const r = maps[i] || {}, n = r.stars || 0;
                const big = mk('div', 'td-map-big');
                for (let k = 0; k < 3; k++) big.appendChild(mk('span', k < n ? 'on' : '', '★'));
                // 難しさ（★1〜★5）
                const lv = mk('div', 'td-map-lv', `難しさ ${lvStars(m.lv)}`); lv.style.color = LV_COL[m.lv]; lv.title = LV_NAME[m.lv];
                const best = mk('div', 'td-map-best', !open ? `🔒 ${afterOf(i) + 1}. をクリアで開く` : r.best ? `最高 W${r.best}` : 'まだ');
                b.append(cv, mk('div', 'td-map-name', `${i + 1}. ${m.name}`), lv, big, best);
                if (!open) b.appendChild(mk('div', 'td-map-lock', '🔒'));
                M.appendChild(b);
            });
            // えらんだマップの難しさ・出てくる敵の属性（前の「難しさをえらぶ」の場所）
            const m = MAPS[this.mapIdx], L = this.el.diffs; L.innerHTML = '';
            const st = mk('div', 'td-lv-stars', lvStars(m.lv)); st.style.color = LV_COL[m.lv];
            L.append(mk('b', '', `🗺 ${m.name}　難しさ`), st, mk('span', 'td-lv-name', LV_NAME[m.lv]));
            const els = mk('div', 'td-lv-els', '出てくる敵の属性: ');
            m.els.forEach(e => { const c = mk('i', 'td-el', ELEM[e].icon + ELEM[e].name); c.style.borderColor = ELEM[e].col; els.appendChild(c); });
            L.appendChild(els); if (m.gim) L.appendChild(mk('div', 'td-lv-gim', m.gim));
            // 報酬
            const mult = rewardMult(this.mapIdx), cc = clearCoins(mult), r = maps[this.mapIdx] || {};
            const R = this.el.reward; R.innerHTML = '';
            R.appendChild(mk('b', '', `👑 報酬 ×${mult.toFixed(2).replace(/\.?0+$/, '')}`));
            R.appendChild(mk('span', '', `🌊 1ウェーブ +${waveCoins(1, mult)}〜`));
            R.appendChild(mk('span', '', `🏆 クリア +${cc.clear}`));
            R.appendChild(mk('span', r.stars ? 'done' : '', `🎉 はじめて +${cc.first}`));
            R.appendChild(mk('span', r.stars >= 3 ? 'done' : '', `★★★ はじめて +${cc.star3}`));
            // デッキ
            const D = this.el.deckMini; D.innerHTML = '';
            for (let i = 0; i < DECK_MAX; i++) {
                const k = s.deck[i], c = mk('span', 'td-dm' + (k ? '' : ' empty'));
                if (k) { const im = new Image(); im.src = unitImg(k); c.appendChild(im); const u = s.units[k]; if (u.lv) c.appendChild(mk('b', '', lvText(u.lv))); c.appendChild(mk('i', 'td-dm-el', ELEM[UNITS[k].el].icon)); c.title = `${unitDef(k).name}: ${matchText(towerSpec(k))}`; }
                D.appendChild(c);
            }
            const ed = mk('button', 'td-dm-edit', '📖 デッキ'); ed.onclick = () => { this.tab = 'book'; this.renderSetup(); }; D.appendChild(ed);
            const sb = this.el.root.querySelector('#td-btn-start'); sb.disabled = !this.unlocked(this.mapIdx);
        },
        renderGacha(s) {
            const O = this.el.tabOther; O.innerHTML = '';
            const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
            const box = mk('div', 'td-gacha');
            box.appendChild(mk('div', 'td-gacha-mc', '🎰'));
            const rates = mk('div', 'td-gacha-rates');
            [1, 2, 3].forEach(r => { const x = mk('span', '', `${RARITY[r].star} ${Math.round(RARITY[r].rate * 100)}%`); x.style.color = RARITY[r].col; rates.appendChild(x); });
            box.appendChild(rates);
            const btns = mk('div', 'td-gacha-btns');
            const one = mk('button', 'td-g1', `1回 👑${GACHA_COST}`), ten = mk('button', 'td-g10', `10回 👑${GACHA10_COST}`);
            ten.appendChild(mk('small', '', '★★以上 1体かならず'));
            one.disabled = s.coins < GACHA_COST; ten.disabled = s.coins < GACHA10_COST;
            one.onclick = () => this.doPull(1); ten.onclick = () => this.doPull(10);
            btns.append(one, ten); box.appendChild(btns);
            box.appendChild(mk('div', 'td-note', '持っているユニットが出たら 🧩かけら（★1・★★2・★★★3）。かけらとコインでユニットを強化できる'));
            const res = mk('div', 'td-gacha-res'); res.id = 'td-gacha-res';
            (this.lastPull || []).forEach((o, i) => res.appendChild(this.gachaCard(o, i, this.lastPullFresh)));
            this.lastPullFresh = false;
            box.appendChild(res);
            O.appendChild(box);
        },
        gachaCard(o, i, anim) {
            const c = document.createElement('div'); c.className = `td-gcard r${o.rar}` + (anim ? ' flip' : '');
            if (anim) c.style.animationDelay = (i * 0.14) + 's';
            const im = new Image(); im.src = unitImg(o.k); c.appendChild(im);
            const st = document.createElement('div'); st.className = 'td-gstar'; st.textContent = RARITY[o.rar].star; st.style.color = RARITY[o.rar].col; c.appendChild(st);
            const nm = document.createElement('div'); nm.className = 'td-gname'; nm.textContent = `${ELEM[UNITS[o.k].el].icon}${unitDef(o.k).name || o.k}`; c.appendChild(nm);
            const tag = document.createElement('div'); tag.className = o.isNew ? 'td-gnew' : 'td-gshard'; tag.textContent = o.isNew ? 'NEW!' : `🧩+${o.shards}`; c.appendChild(tag);
            c.onclick = () => { this.bookSel = o.k; this.tab = 'book'; this.renderSetup(); };
            return c;
        },
        doPull(n) {
            const out = this.pull(n);
            if (!out) { err(); this.toast('👑 コインが足りません'); return; }
            this.lastPull = out; this.lastPullFresh = true;
            snd('launch', { gap: 0 });
            this.renderSetup();
            out.forEach((o, i) => setTimeout(() => { if (!this.isOpen()) return; snd(o.rar === 3 ? 'clear' : o.isNew ? 'upgrade' : 'coin', { gap: 0 }); }, 140 * i + 260));
            const best = Math.max(...out.map(o => o.rar));
            if (best === 3) setTimeout(() => { if (this.isOpen()) this.toast('🌟 激レアが出た！'); }, 140 * out.length + 300);
            return out;
        },
        renderBook(s) {
            const O = this.el.tabOther; O.innerHTML = '';
            const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
            const keys = unitKeys();
            // デッキ（6枠）
            const dk = mk('div', 'td-deck');
            dk.appendChild(mk('div', 'td-deck-lab', `🃏 デッキ ${s.deck.length}/${DECK_MAX}`));
            const slots = mk('div', 'td-deck-slots');
            for (let i = 0; i < DECK_MAX; i++) {
                const k = s.deck[i], c = mk('button', 'td-slot' + (k ? '' : ' empty'));
                if (k) { const im = new Image(); im.src = unitImg(k); c.appendChild(im); c.appendChild(mk('i', '', '✕')); c.title = '外す: ' + (unitDef(k).name || k); c.onclick = () => this.toggleDeck(k); }
                else c.textContent = '＋';
                slots.appendChild(c);
            }
            dk.appendChild(slots); O.appendChild(dk);
            // 属性の相性
            const ch = mk('div', 'td-chart');
            ch.appendChild(mk('b', '', '🔥💧🌿✨🌑 属性の相性'));
            ch.appendChild(mk('span', '', '🔥→🌿→💧→🔥　✨⇄🌑　強い×2・弱い×0.4'));
            O.appendChild(ch);
            // くわしく
            if (!this.bookSel || !UNITS[this.bookSel]) this.bookSel = s.deck[0] || keys[0];
            const k = this.bookSel, U = unitDef(k), u = s.units[k], rar = rarityOf(k);
            const det = mk('div', 'td-detail' + (u ? u.lv > UNIT_MAX ? ' awake' : '' : ' locked'));
            const im = new Image(); im.className = 'td-detail-img'; im.src = unitImg(k); det.appendChild(im);
            const info = mk('div', 'td-detail-info');
            const nm = mk('div', 'td-detail-name', U.name || k);
            const rs = mk('span', 'td-rar', ` ${RARITY[rar].star}`); rs.style.color = RARITY[rar].col; nm.appendChild(rs);
            info.appendChild(nm);
            const sp0 = upgradedSpec(k, u ? u.lv : 0, s.gups);
            info.appendChild(mk('div', 'td-detail-tags', `${roleOf(k)}・💧${sp0.cost}`));
            info.appendChild(mk('div', 'td-detail-desc', sp0.desc));
            info.appendChild(mk('div', 'td-detail-match', matchText(sp0)));
            if (u) {
                const lv = u.lv, nxt = lv <= UNIT_MAX ? upgradedSpec(k, lv + 1, s.gups) : null;
                const tb = mk('div', 'td-stats');
                tb.appendChild(mk('div', 'td-stats-h', `${lv > UNIT_MAX ? '🌟 覚醒' : `Lv ${lv} / ${UNIT_MAX}`}　🧩 ${u.shards}`));
                const a = specLines(sp0), b = nxt ? specLines(nxt) : null;
                a.forEach((row, i) => { const r = mk('div', 'td-stat'); r.appendChild(mk('span', '', row[0])); r.appendChild(mk('b', '', String(row[1]))); if (b && String(b[i][1]) !== String(row[1])) r.appendChild(mk('em', '', '→ ' + b[i][1])); tb.appendChild(r); });
                if (lv >= UNIT_MAX) tb.appendChild(mk('div', 'td-awake', `🌟 ${lv > UNIT_MAX ? '' : '覚醒すると、'}${AWAKE[k].desc}`));
                info.appendChild(tb);
                const row = mk('div', 'td-detail-btns');
                if (lv <= UNIT_MAX) {
                    const c = unitCost(lv, k), ok = s.coins >= c.coins && u.shards >= c.shards;
                    const up = mk('button', 'td-uup' + (lv === UNIT_MAX ? ' aw' : ''), `${lv === UNIT_MAX ? '🌟 覚醒' : `⬆ Lv${lv + 1}`}　👑${c.coins.toLocaleString()}・🧩${c.shards}`); up.disabled = !ok; up.onclick = () => this.upUnit(k); row.appendChild(up);
                } else row.appendChild(mk('span', 'td-max', '👑 MAX'));
                const inDeck = s.deck.includes(k);
                const dbtn = mk('button', inDeck ? 'td-dout' : 'td-din', inDeck ? '🃏 デッキから外す' : '🃏 デッキに入れる'); dbtn.onclick = () => this.toggleDeck(k); row.appendChild(dbtn);
                info.appendChild(row);
            } else {
                info.appendChild(mk('div', 'td-lock', `🔒 🎰 ガチャで出るとアンロック（${RARITY[rar].name}）`));
            }
            det.appendChild(info); O.appendChild(det);
            // 一覧（属性ごと）
            const grid = mk('div', 'td-book');
            const elOrder = { fire: 0, water: 1, grass: 2, light: 3, dark: 4, none: 5 };
            keys.slice().sort((a, b) => elOrder[UNITS[a].el] - elOrder[UNITS[b].el] || rarityOf(a) - rarityOf(b)).forEach(kk => {
                const uu = s.units[kk], r = rarityOf(kk);
                const c = mk('button', 'td-card' + (uu ? uu.lv > UNIT_MAX ? ' awake' : '' : ' locked') + (kk === k ? ' sel' : '')); c.style.borderColor = RARITY[r].col;
                const im2 = new Image(); im2.src = unitImg(kk); c.appendChild(im2);
                c.appendChild(mk('span', 'td-card-st', RARITY[r].star)).style.color = RARITY[r].col;
                c.appendChild(mk('i', 'td-card-el', ELEM[UNITS[kk].el].icon));
                if (uu && uu.lv) c.appendChild(mk('b', 'td-card-lv', lvText(uu.lv)));
                if (uu && s.deck.includes(kk)) c.appendChild(mk('i', 'td-card-deck', '🃏'));
                if (uu && uu.lv <= UNIT_MAX && uu.shards >= unitCost(uu.lv, kk).shards && s.coins >= unitCost(uu.lv, kk).coins) c.appendChild(mk('i', 'td-card-up', '⬆'));
                c.title = (uu ? '' : '🔒 ') + (unitDef(kk).name || kk);
                c.onclick = () => { this.bookSel = kk; this.renderSetup(); };
                grid.appendChild(c);
            });
            O.appendChild(grid);
        },
        renderUps(s) {
            const O = this.el.tabOther; O.innerHTML = '';
            const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
            O.appendChild(mk('div', 'td-note', '👑 コインで、全部の塔・城・王様を強くする。ユニットごとの強化と覚醒は 📖 図鑑 で'));
            const list = mk('div', 'td-gups');
            const open = xOpen(s); GUPS.concat(open ? XUPS : []).forEach(g => {
                if (g === XUPS[0]) list.appendChild(mk('b', 'td-xup-h', '👑 王の力　何回でも強くできる'));
                const lv = s.gups[g.id] || 0, max = lv >= g.max, c = gupCost(g, lv);
                const r = mk('div', 'td-gup');
                r.appendChild(mk('span', 'td-gup-icon', g.icon));
                const t = mk('div', 'td-gup-t');
                t.appendChild(mk('b', '', `${g.name}　Lv ${lv}${g.step ? '' : `/${g.max}`}`));
                t.appendChild(mk('span', '', `${g.desc}: ${lv ? g.fmt(lv) : '±0'}${max ? '' : ` → ${g.fmt(lv + 1)}`}`));
                if (!g.step) { const bar = mk('i', 'td-gup-bar'); const fill = mk('i'); fill.style.width = (lv / g.max * 100) + '%'; bar.appendChild(fill); t.appendChild(bar); }
                r.appendChild(t);
                const b = mk('button', 'td-gup-buy', max ? 'MAX' : `👑${c.toLocaleString()}`); b.disabled = max || s.coins < c; b.onclick = () => this.buyGup(g);
                r.appendChild(b);
                list.appendChild(r);
            });
            if (!open) list.appendChild(mk('div', 'td-xup-lock', '🔒 全部MAXにすると「王の力」が開く'));
            O.appendChild(list);
        },
        renderAch() {
            const O = this.el.tabOther, a = this.ach(); O.innerHTML = '';
            const h = document.createElement('div'); h.className = 'td-note'; h.textContent = `🏅 実績 ${Object.keys(a).length} / ${ACH.length}`; O.appendChild(h);
            const list = document.createElement('div'); list.className = 'td-ach-list';
            ACH.forEach(x => { const r = document.createElement('div'); r.className = 'td-ach' + (a[x.id] ? ' got' : ''); const n = document.createElement('b'); n.textContent = (a[x.id] ? '🏅 ' : '🔒 ') + x.name; const d = document.createElement('span'); d.textContent = x.desc; r.append(n, d); list.appendChild(r); });
            O.appendChild(list);
        },
        showAch() { this.tab = 'ach'; this.renderSetup(); },

        // ---------------- はじめる ----------------
        start() {
            const map = MAPS[this.mapIdx], M = this.meta(), g = M.gups;
            const D = { name: `難しさ${lvStars(map.lv)}`, hp: map.hp, mana: map.mana, lives: map.lives, reward: 1 };
            const pathCells = pathCellsOf(map), rocks = cellSet(map.rocks), pow = cellSet(map.pow), mud = cellSet(map.mud), hot = cellSet(map.hot);
            const routes = [map.path].concat(map.path2 ? [map.path2] : []).map(P => { // 道（1本か2本）
                const pts = P.map(p => ({ x: p[0] + 0.5, y: p[1] + 0.5 })), segLen = []; let total = 0;
                for (let i = 0; i < pts.length - 1; i++) { const l = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y); segLen.push(l); total += l; }
                return { pts, segLen, total };
            }), { pts, segLen, total } = routes[0], far = Math.max(...routes.map(r => r.total));
            const deco = [];
            for (let i = 0; i < 26; i++) { const gx = Math.floor(Math.random() * GW), gy = Math.floor(Math.random() * GH); if (!pathCells.has(gx + ',' + gy) && !rocks.has(gx + ',' + gy)) deco.push({ x: gx + 0.15 + Math.random() * 0.7, y: gy + 0.15 + Math.random() * 0.7, c: Math.floor(Math.random() * 3) }); }
            // ✨ スキンのつぶ: マップの上を、ずっと少しずつ（雪・火の粉・おかし・ネオン）
            this.st = { map, D, theme: THEMES[map.theme], pathCells, rocks, pow, mud, hot, routes, far, rn: 0, pts, segLen, total, deco, wave: 0, lives: D.lives + (g.castle || 0) + (g.xlife || 0), maxLives: D.lives + (g.castle || 0) + (g.xlife || 0), mana: D.mana + 8 * (g.mana || 0), regen: 0, cdMul: 1 - 0.04 * (g.skill || 0), mult: rewardMult(this.mapIdx), earned: 0, deck: M.deck.slice(), ulv: Object.fromEntries(M.deck.map(k => [k, (M.units[k] || {}).lv || 0])), gups: { ...g }, towers: [], enemies: [], shots: [], fx: [], parts: [], nums: [], spawnQ: [], spawnT: 0, sel: null, pick: null, over: false, time: 0, waveActive: false, auto: 8, cleared: false, paused: false, skillCd: { thunder: 0, repair: 0, stop: 0 }, aiming: null, stopT: 0, shake: 0, castleFlash: 0, kills: 0, weakKills: 0 };
            this.speed = 1; this.el.root.querySelector('#td-btn-speed').textContent = '×1';
            this.el.root.querySelector('#td-btn-pause').textContent = '⏸';
            this.el.root.querySelector('#td-btn-speed').hidden = !!this.net; this.el.root.querySelector('#td-btn-pause').hidden = !!this.net;
            this.el.net.hidden = !this.net;
            this.el.setup.hidden = true; this.el.game.hidden = false; this.el.dialog.hidden = true;
            this.buildBar(); this.buildSkills(); this.layout(); this.renderNext(); this.renderPanel();
            this.say(map.gim || 'ユニットを選んで、草の上に置こう');
            this.banner(`${map.name}（${D.name}）`);
            if (this.net) this.netSetup();
            snd('wave', { gap: 0 });
            this.last = performance.now();
            cancelAnimationFrame(this.raf);
            const loop = now => {
                this.raf = requestAnimationFrame(loop); const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now; if (!this.st) return;
                try {
                    if (this.isMirror()) this.mirrorTick(dt); else if (!this.st.paused && !(this.net && this.net.lost)) for (let i = 0; i < this.speed; i++) this.update(dt); // 🔌 切れている間は止める
                    if (this.st && (!window.Gfx || Gfx.drawNow(this))) this.draw(dt); // ⚡ 画質 低は 絵を 1秒に 30回
                } finally { if (this.net) this.netLoop(now); } // 絵でつまずいても、ほかの人への知らせは止めない
            };
            this.raf = requestAnimationFrame(loop);
        },
        togglePause() { if (!this.st) return; this.st.paused = !this.st.paused; this.el.root.querySelector('#td-btn-pause').textContent = this.st.paused ? '▶' : '⏸'; this.say(this.st.paused ? '⏸ 一時停止中（もう一度押すと再開）' : ''); },
        buildBar() {
            const st = this.st, keys = st.deck.filter(k => UNITS[k]);
            this.specs = {};
            keys.forEach(k => { this.specs[k] = upgradedSpec(k, st.ulv[k], st.gups); });
            const bar = this.el.bar; bar.innerHTML = '';
            keys.forEach(k => {
                const s = this.specs[k];
                const b = document.createElement('button'); b.className = 'td-unit'; b.dataset.k = k; b.style.borderColor = ELEM[s.el].col;
                const im = document.createElement('img'); im.src = unitImg(k); b.appendChild(im);
                const c = document.createElement('span'); c.textContent = '💧' + s.cost; b.appendChild(c);
                const e = document.createElement('i'); e.className = 'td-unit-el'; e.textContent = ELEM[s.el].icon; b.appendChild(e);
                if (s.ulv) { const l = document.createElement('b'); l.className = 'td-unit-lv'; l.textContent = lvText(s.ulv); b.appendChild(l); }
                b.title = `${s.name}: ${s.desc}\n${matchText(s)}`;
                b.onclick = () => { const st = this.st; st.aiming = null; st.pick = st.pick === k ? null : k; st.sel = null; this.renderBar(); this.renderPanel(); if (st.pick) this.say(`${s.name}　${s.kind === 'block' ? '道' : '草'}をタップ`); };
                bar.appendChild(b);
            });
            this.renderBar();
        },
        renderBar() {
            const st = this.st;
            this.el.bar.querySelectorAll('.td-unit').forEach(b => { const s = this.specs[b.dataset.k]; b.classList.toggle('on', st.pick === b.dataset.k); b.classList.toggle('poor', st.mana < s.cost); });
        },
        buildSkills() {
            const S = this.el.skills; S.innerHTML = '';
            SKILLS.forEach(sk => {
                const b = document.createElement('button'); b.className = 'td-skill'; b.dataset.id = sk.id; b.title = sk.desc;
                const i = document.createElement('span'); i.className = 'td-skill-icon'; i.textContent = sk.icon;
                const n = document.createElement('span'); n.className = 'td-skill-name'; n.textContent = sk.name;
                const cd = document.createElement('i'); cd.className = 'td-skill-cd';
                b.append(cd, i, n);
                b.onclick = () => this.useSkill(sk);
                S.appendChild(b);
            });
        },
        renderSkills() {
            const st = this.st;
            this.el.skills.querySelectorAll('.td-skill').forEach(b => {
                const sk = SKILLS.find(s => s.id === b.dataset.id), left = st.skillCd[sk.id];
                b.classList.toggle('cool', left > 0); b.classList.toggle('aim', st.aiming === sk.id);
                const hh = (left > 0 ? Math.round(left / (sk.cd * st.cdMul) * 200) / 2 : 0) + '%', cd = b.querySelector('.td-skill-cd'); if (cd.style.height !== hh) cd.style.height = hh;
                const nm = b.querySelector('.td-skill-name'), tx = left > 0 ? `${Math.ceil(left)}秒` : sk.name; if (nm.textContent !== tx) nm.textContent = tx;
            });
        },
        useSkill(sk) {
            const st = this.st; if (!st || st.over || st.skillCd[sk.id] > 0) return;
            if (this.isMirror() && sk.id !== 'thunder') { this.cmd({ a: 'skill', id: sk.id }); return; }
            if (sk.id === 'thunder') { st.aiming = st.aiming === 'thunder' ? null : 'thunder'; st.pick = null; this.renderBar(); this.say(st.aiming ? '⚡ 雷を落とす場所をタップ' : ''); this.renderSkills(); return; }
            const end = st.pts[st.pts.length - 1];
            if (sk.id === 'repair') { if (st.lives >= st.maxLives) { this.say('城のHPはまんたんです。'); return; } st.lives = Math.min(st.maxLives, st.lives + 3); snd('heal', { gap: 0 }); this.burst(Math.min(GW - 0.5, end.x), end.y, '#7bed9f', 24); this.float(Math.min(GW - 0.5, end.x), end.y - 0.8, '+3 ❤', '#7bed9f'); }
            if (sk.id === 'stop') { st.stopT = 3; snd('stop', { gap: 0 }); this.banner('⏸ 時間停止！'); }
            st.skillCd[sk.id] = sk.cd * st.cdMul;
            this.renderSkills();
        },
        layout() {
            const vw = Math.min(window.innerWidth - 16, 1100), vh = window.innerHeight - (window.innerHeight < 520 ? 170 : 310);
            this.portrait = window.innerHeight > window.innerWidth * 1.15;
            const cols = this.portrait ? GH : GW, rows = this.portrait ? GW : GH;
            this.cell = Math.max(18, Math.floor(Math.min(vw / cols, vh / rows)));
            this.el.canvas.width = cols * this.cell; this.el.canvas.height = rows * this.cell;
        },
        say(t) { if (remote) return; this.el.msg.textContent = t || ''; },
        banner(t) { if (this.netEv && this.net && this.net.host && this.net.mode === 'coop') this.netEv.push(['B', t]); const b = this.el.banner; b.textContent = t; b.classList.remove('show'); void b.offsetWidth; b.classList.add('show'); },
        toast(t) { if (typeof Progress !== 'undefined' && Progress.toast) Progress.toast(t, true); else this.banner(t); },

        // ---------------- ウェーブ ----------------
        // ウェーブ7からは、3回に2回くらい「形のあるウェーブ」（決まった順番なので、次のウェーブの見本と同じ）
        waveTheme(w) { if (w < 7 || w % 10 === 0 || w % 3 === 1) return null; return WAVE_THEMES[(w * 5 + Math.floor(w / 10)) % WAVE_THEMES.length]; },
        waveList(w) {
            const list = [];
            if (w % 10 === 0) { list.push('boss'); for (let i = 0; i < w / 2; i++) list.push(i % 3 ? 'normal' : 'fast'); return list; }
            const n = 6 + Math.floor(w * 0.9);
            const th = this.waveTheme(w); if (th) return th.make(w, n);
            for (let i = 0; i < n; i++) {
                let t = 'normal';
                if (w >= 3 && i % 4 === 1) t = 'fast';
                if (w >= 6 && i % 5 === 2) t = 'tank';
                if (w >= 8 && i % 6 === 3) t = 'crow';
                if (w >= 12 && i % 9 === 4) t = 'healer';
                if (w >= 4 && w % 3 === 0 && i % 2 === 0) t = 'swarm';
                list.push(t);
                if (t === 'swarm') list.push('swarm');
            }
            return list;
        },
        // そのウェーブの i 番目の敵の属性: マップの属性を順番に。ウェーブ5からは2つの属性がまざる（大王は1つ）
        waveEl(w, i, t) {
            const P = (this.st && this.st.map.els) || EL_KEYS, a = P[(w - 1) % P.length], b = P[w % P.length];
            if (t === 'boss') return P[(Math.floor(w / 10) - 1) % P.length];
            if (P.length < 2 || w < 5) return a;
            return (i % 3 === 2 || (w >= 15 && i % 2)) ? b : a;
        },
        renderNext() {
            const st = this.st, N = this.el.next; N.innerHTML = '';
            const w = st.wave + 1, list = this.waveList(w), cnt = {};
            list.forEach((t, i) => { const k = t + ':' + this.waveEl(w, i, t); cnt[k] = (cnt[k] || 0) + 1; });
            const th = this.waveTheme(w);
            const lab = document.createElement('span'); lab.className = 'td-next-lab'; lab.textContent = `次のウェーブ ${w}${w % 10 === 0 ? '（⚠ ボス）' : th ? `（${th.name}）` : ''}:`; N.appendChild(lab);
            for (const key in cnt) {
                const [t, el] = key.split(':');
                const s = document.createElement('span'); s.className = 'td-next-e' + (t === 'boss' ? ' boss' : ''); s.style.borderColor = ELEM[el].col;
                const cv = document.createElement('canvas'); cv.width = 24; cv.height = 24; cv.getContext('2d').drawImage(enemySprite(t, el, 0), 0, 0, 24, 24);
                const n = document.createElement('b'); n.textContent = `${ELEM[el].icon}×${cnt[key]}`;
                s.title = `${ELEM[el].name}の${ENEMY[t].name}` + (ENEMY[t].fly ? '（空を飛ぶ）' : '') + (bossSkills(t, w).length ? `（${skText(bossSkills(t, w))}）` : ''); s.append(cv, n); N.appendChild(s);
            }
        },
        // 敵のHP（ウェーブ w）。マップの強さと、協力のときは人数で強く
        waveHp(w) { return (20 * Math.pow(1.16, w - 1) + w * 6) * this.st.D.hp * (this.net && this.net.mode === 'coop' ? 1 + 0.6 * (this.net.names.length - 1) : 1); },
        nextWave(early) {
            const st = this.st;
            if (!st || st.over || st.spawnQ.length) return;
            if (this.isMirror()) { this.cmd({ a: 'wave' }); return; }
            if (early && st.waveActive) { st.mana += 3; this.float(2, 0.6, '早出し +💧3', '#9fe8ff'); }
            st.wave++;
            const w = st.wave, hp = this.waveHp(w);
            st.spawnQ = this.waveList(w).map((t, i) => ({ t, hp, el: this.waveEl(w, i, t) }));
            st.spawnT = 0; st.waveActive = true; st.auto = 4; // 次のウェーブまで4秒（前は10秒）
            if (w % 10 === 0) { const bel = st.spawnQ[0].el; snd('boss', { gap: 0 }); this.banner(`⚠ ウェーブ ${w}: ${ELEM[bel].icon}${ELEM[bel].name}の 図形の大王 が来る！（${skText(bossSkills('boss', w))}）`); st.shake = 0.6; }
            else { const th = this.waveTheme(w); snd('wave', { gap: 0 }); this.banner(`ウェーブ ${w}${th ? '：' + th.name : ''}${st.spawnQ.some(q => q.t === 'mini') ? `（👑 親衛隊長: ${skText(bossSkills('mini', w))}）` : ''}`); }
            this.renderNext();
        },
        posAt(d, r) { // r: 何本目の道
            const st = this.st.routes[r || 0] || this.st.routes[0];
            let i = 0;
            while (i < st.segLen.length && d > st.segLen[i]) { d -= st.segLen[i]; i++; }
            if (i >= st.segLen.length) { const p = st.pts[st.pts.length - 1]; return { x: p.x, y: p.y, dir: 1 }; }
            const a = st.pts[i], b = st.pts[i + 1], f = d / st.segLen[i];
            return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, dir: Math.sign(b.x - a.x) || 1 };
        },

        // ---------------- 進める ----------------
        update(dt) {
            const st = this.st;
            if (!st || st.over) return;
            st.time += dt;
            for (const cd of (st.pcd || [st.skillCd])) for (const k in cd) cd[k] = Math.max(0, cd[k] - dt);
            if (st.stopT > 0) st.stopT -= dt;
            if (st.pm) st.pm.forEach((m, s) => { st.pm[s] += dt * st.regen; });
            else st.mana += dt * st.regen;
            // ⚔ 対戦: 送られてきた敵
            if (st.sendQ && st.sendQ.length) { st.sendT = (st.sendT || 0) - dt; if (st.sendT <= 0) { const q = st.sendQ.shift(); this.spawn(q.t, q.hp, 0, q.el); st.sendT = 0.45; } }
            if (st.spawnQ.length) {
                st.spawnT -= dt;
                if (st.spawnT <= 0) {
                    const q = st.spawnQ.shift();
                    this.spawn(q.t, q.hp * ENEMY[q.t].hp, 0, q.el);
                    st.spawnT = q.t === 'swarm' ? 0.35 : q.t === 'boss' ? 2 : 0.8;
                }
            } else if (st.waveActive && !st.enemies.length) {
                st.waveActive = false;
                const interest = Math.min(TUNE.imax, Math.floor(st.mana * TUNE.interest));
                const bonus = Math.round(TUNE.bonus[0] + st.wave * TUNE.bonus[1]);
                if (st.pm) st.pm.forEach((m, i) => { st.pm[i] += bonus + Math.min(TUNE.imax, Math.floor(m * TUNE.interest)); }); else st.mana += bonus + interest;
                if (this.net && this.net.mode === 'vs') { const n = 2 + Math.floor(st.wave / 3); send({ type: 'xg_attack', n, wave: st.wave }); this.say(`⚔ ウェーブを守った！ 相手に敵を ${n}体 送った`); }
                const cw = waveCoins(st.wave, st.mult); this.addCoins(cw);
                this.float(GW / 2, 1, `ウェーブ ${st.wave} 防衛！ +💧${bonus}（利子 +${interest}） +👑${cw}`, '#ffe08a');
                snd('coin', { gap: 0 });
                this.unlock('first_wave');
                if (window.Meta) Meta.emit('king', 'wave', { wave: st.wave });
                if (st.wave >= 10) this.unlock('wave10');
                if (st.wave >= 50) this.unlock('wave50');
                this.saveWeak();
                this.checkAch();
                if (st.wave === 30 && !st.cleared && !this.net) this.clearStage();
                this.saveBest();
            } else if (!st.waveActive && st.wave > 0 && this.el.dialog.hidden) {
                st.auto -= dt;
                if (st.auto <= 0) this.nextWave(false);
            }
            if (st.mana >= 600) this.unlock('rich');
            for (const t of st.towers) { t.haste = 0; t.power = st.pow.has(t.x + ',' + t.y) ? POW_X : 0; }
            for (const a of st.towers) if (a.spec.kind === 'aura') { const m = 1 + (a.lv - 1) * 0.3; for (const t of st.towers) if (t !== a && Math.hypot(t.x - a.x, t.y - a.y) <= a.spec.range + 0.01) { t.haste += a.spec.haste * m; t.power += a.spec.power * m; } }
            const frozen = st.stopT > 0;
            for (const e of st.enemies) {
                const E = ENEMY[e.t];
                if (!frozen) e.anim += dt * 6;
                if (e.hitT > 0) e.hitT -= dt;
                if (e.slowT > 0) e.slowT -= dt; else e.slow = 0;
                if (e.stunT > 0) e.stunT -= dt;
                if (e.ghostT > 0) e.ghostT -= dt;
                if (e.dashT > 0) e.dashT -= dt;
                if (e.poisonT > 0 && !(e.ghostT > 0)) { e.poisonT -= dt; e.hp -= e.poison * dt; if (e.hp <= 0) e.lastMul = e.poisonMul || 1; if (Math.random() < dt * 6) this.parts(e.x, e.y, '#a35bd6', 1, 0.4); }
                if (E.heal && !frozen) for (const o of st.enemies) if (o !== e && o.hp > 0 && o.hp < o.max && Math.hypot(o.x - e.x, o.y - e.y) < 1.5) { o.hp = Math.min(o.max, o.hp + o.max * 0.03 * dt); if (Math.random() < dt * 3) this.parts(o.x, o.y, '#7bed9f', 1, 0.5); }
                if (e.t === 'boss' && !frozen) { e.summon = (e.summon === undefined ? 6 : e.summon) - dt; if (e.summon <= 0) { e.summon = 6; for (let k = 0; k < 3; k++) this.spawn('swarm', e.max * 0.04, Math.max(0, e.d - 0.3 - k * 0.2), e.el, e.r); this.float(e.x, e.y - 0.8, '手下をよんだ！', '#ff9f9f'); } }
                if (e.sk && !frozen && !(e.stunT > 0)) this.bossAct(e, dt); // 👑 特殊能力
                if (frozen || e.stunT > 0) { const q = this.posAt(e.d, e.r); e.x = q.x; e.y = q.y + (E.fly ? -0.25 : 0); continue; }
                const p = this.posAt(e.d, e.r), pc = st.mud.size || st.hot.size ? Math.floor(p.x) + ',' + Math.floor(p.y) : '', gx0 = E.fly || !pc ? 1 : st.mud.has(pc) ? MUD_X : st.hot.has(pc) ? HOT_X : 1; // 泥・赤い道（空の敵には効かない）
                const blk = !E.fly && st.towers.find(t => t.spec.kind === 'block' && t.hp > 0 && Math.hypot(t.x + 0.5 - p.x, t.y + 0.5 - p.y) < 0.6);
                if (blk) {
                    const dmgToShield = (E.size * 12 + st.wave * 1.2) * dt * (e.t === 'boss' ? 4 : 1) * blockMul(blk.spec, e.el);
                    blk.hp -= dmgToShield; blk.hitT = 0.1;
                    if (blk.hp <= 0) { st.towers.splice(st.towers.indexOf(blk), 1); this.burst(blk.x + 0.5, blk.y + 0.5, ELEM[blk.spec.el].col, 18); snd('blast'); if (st.sel === blk) { st.sel = null; this.renderPanel(); } }
                } else e.d += e.speed * (1 - e.slow) * (e.dashT > 0 ? 2.2 : 1) * gx0 * dt;
                const q = this.posAt(e.d, e.r); e.x = q.x; e.y = q.y + (E.fly ? -0.25 : 0); e.dir = q.dir;
                if (e.d >= st.routes[e.r].total) {
                    e.hp = -1; e.escaped = true;
                    const dmg = E.lives || 1;
                    st.lives -= dmg; st.castleFlash = 0.35; st.shake = Math.max(st.shake, 0.25 + dmg * 0.1);
                    snd('castle', { gap: 80 });
                    const end = st.pts[st.pts.length - 1];
                    this.float(Math.min(GW - 0.5, end.x), end.y - 0.8, `-${dmg} ❤`, '#ff6b81');
                }
            }
            for (const t of st.towers) if (t.spec.kind === 'block' && t.spec.regen) t.hp = Math.min(t.maxHp, t.hp + t.spec.regen * t.lv * dt);
            // 撃つ
            for (const t of st.towers) {
                const sp = t.spec;
                if (t.recoil > 0) t.recoil -= dt * 4;
                if (t.hitT > 0) t.hitT -= dt;
                if (sp.kind === 'block' || sp.kind === 'aura') continue;
                t.cd -= dt * (1 + t.haste);
                if (t.cd > 0) continue;
                const cx = t.x + 0.5, cy = t.y + 0.5, range = sp.range + (t.lv - 1) * 0.2;
                const canHit = e => e.hp > 0 && !(e.ghostT > 0) && !(sp.kind === 'shell' && ENEMY[e.t].fly);
                const inR = st.enemies.filter(e => canHit(e) && Math.hypot(e.x - cx, e.y - cy) <= range);
                if (!inR.length) continue;
                const dmg = sp.dmg * Math.pow(TUNE.lvx, t.lv - 1) * (1 + t.power);
                t.cd = sp.cd; t.recoil = 1;
                snd(sp.sound, { gap: 70 });
                if (sp.kind === 'pulse') {
                    inR.forEach(e => this.hit(e, dmg, sp, t));
                    st.fx.push({ x: cx, y: cy, r: range, t: 0.3, max: 0.3, c: ELEM[sp.el].col });
                    continue;
                }
                // ねらう敵: 一番強い敵（snipe）か、一番進んでいる敵。同じくらいなら弱点をつける敵を先に
                const score = e => (sp.snipe ? e.hp : e.d + st.far - st.routes[e.r].total) * (elMul(sp, e.el) > 1 ? 1.25 : elMul(sp, e.el) < 1 ? 0.8 : 1);
                const target = inR.reduce((a, b) => score(b) > score(a) ? b : a);
                const n = sp.burst || 1;
                for (let i = 0; i < n; i++) {
                    if (sp.kind === 'laser') {
                        const ang = Math.atan2(target.y - cy, target.x - cx);
                        st.enemies.forEach(e => { if (e.hp <= 0) return; const dx = e.x - cx, dy = e.y - cy; const along = dx * Math.cos(ang) + dy * Math.sin(ang); const off = Math.abs(-dx * Math.sin(ang) + dy * Math.cos(ang)); if (along > 0 && along < range + 1 && off < 0.45) this.hit(e, dmg, sp, t); });
                        st.fx.push({ line: true, x: cx, y: cy, x2: cx + Math.cos(ang) * (range + 1), y2: cy + Math.sin(ang) * (range + 1), t: 0.25, max: 0.25, c: ELEM[sp.el].col });
                        break;
                    } else if (sp.kind === 'shell') {
                        const tg = i === 0 ? target : inR[Math.floor(Math.random() * inR.length)];
                        const land = this.posAt(Math.min(st.routes[tg.r].total, tg.d + tg.speed * (1 - tg.slow) * 0.7), tg.r);
                        st.shots.push({ shell: true, x0: cx, y0: cy, x1: land.x + (i ? (Math.random() - 0.5) * 0.8 : 0), y1: land.y, t: 0, dur: 0.7, delay: i * 0.12, dmg, sp, tw: t, spin: Math.random() * 6 });
                    } else {
                        st.shots.push({ x: cx, y: cy, tg: target, dmg, sp, tw: t, spd: 11, delay: i * 0.1, chain: sp.chain || 0, ang: 0 });
                    }
                }
            }
            // 弾
            for (const s of st.shots) {
                if (s.delay > 0) { s.delay -= dt; continue; }
                if (s.shell) {
                    s.t += dt;
                    if (s.t >= s.dur) {
                        s.dead = true;
                        const r = s.sp.splash;
                        st.enemies.forEach(e => { if (e.hp > 0 && !ENEMY[e.t].fly && Math.hypot(e.x - s.x1, e.y - s.y1) <= r) this.hit(e, s.dmg, s.sp, s.tw); });
                        st.fx.push({ x: s.x1, y: s.y1, r, t: 0.35, max: 0.35, c: ELEM[s.sp.el].col, boom: true });
                        this.burst(s.x1, s.y1, ELEM[s.sp.el].col, 14);
                        snd('blast', { gap: 60 });
                        if (r >= 1.5) st.shake = Math.max(st.shake, 0.15);
                    }
                    continue;
                }
                const tg = s.tg;
                if (!tg || tg.hp <= 0) { s.dead = true; continue; }
                const dx = tg.x - s.x, dy = tg.y - s.y, d = Math.hypot(dx, dy);
                s.ang = Math.atan2(dy, dx);
                if (d < 0.22) {
                    if (s.sp.splash) { st.enemies.forEach(e => { if (e.hp > 0 && Math.hypot(e.x - tg.x, e.y - tg.y) <= s.sp.splash) this.hit(e, s.dmg, s.sp, s.tw); }); st.fx.push({ x: tg.x, y: tg.y, r: s.sp.splash, t: 0.3, max: 0.3, c: ELEM[s.sp.el].col }); }
                    else this.hit(tg, s.dmg, s.sp, s.tw);
                    if (s.chain > 0) { const nx = st.enemies.find(e => e.hp > 0 && e !== tg && Math.hypot(e.x - tg.x, e.y - tg.y) < 2.2); if (nx) { s.tg = nx; s.chain--; continue; } }
                    s.dead = true;
                } else { const m = Math.min(d, s.spd * dt); s.x += dx / d * m; s.y += dy / d * m; }
            }
            st.shots = st.shots.filter(s => !s.dead);
            // たおした
            for (const e of st.enemies) if (e.hp <= 0 && !e.escaped && !e.counted) {
                e.counted = true; st.kills++;
                if ((e.lastMul || 1) > 1) st.weakKills++;
                const rw = Math.max(1, Math.round((ENEMY[e.t].reward + Math.floor(st.wave / 10)) * TUNE.kill * st.D.reward * (1 + 0.08 * ((st.gups && st.gups.regen) || 0))));
                if (ENEMY[e.t].split) for (let k = 0; k < 2; k++) this.spawn('swarm', e.max * 0.3, Math.max(0, e.d - k * 0.25), e.el, e.r); // 🧩 ぶんれつ: 2つにわかれる
                if (st.pm) st.pm.forEach((m, i) => { st.pm[i] += rw; }); else st.mana += rw;
                this.float(e.x, e.y - 0.3, `+💧${rw}`, '#9fe8ff');
                this.burst(e.x, e.y, e.t === 'boss' ? '#ff5f6d' : ELEM[e.el].col, e.t === 'boss' ? 40 : 10);
                snd('die', { gap: 50 });
                if (e.t === 'boss') { snd('blast', { gap: 0 }); st.shake = 0.6; const s = this.save(); s.bosses = (s.bosses || 0) + 1; this.writeSave(s); this.unlock('boss1'); this.banner('🎉 図形の大王をたおした！'); }
            }
            st.enemies = st.enemies.filter(e => e.hp > 0);
            for (const f of st.fx) f.t -= dt; st.fx = st.fx.filter(f => f.t > 0);
            for (const p of st.parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 3 * dt; p.life -= dt; } st.parts = st.parts.filter(p => p.life > 0);
            for (const n of st.nums) { n.y -= dt * 0.8; n.life -= dt; } st.nums = st.nums.filter(n => n.life > 0);
            if (st.parts.length > 400) st.parts.splice(0, st.parts.length - 400);
            if (st.nums.length > 80) st.nums.splice(0, st.nums.length - 80);
            if (st.shake > 0) st.shake -= dt;
            if (st.castleFlash > 0) st.castleFlash -= dt;
            if (st.lives <= 0 && !st.over) {
                st.over = true; this.saveBest(); this.saveWeak(); snd('castle', { gap: 0 }); try { if (window.SoundManager) SoundManager.sfx('ui', 'lose', { gap: 0 }); } catch (e) {}
                if (this.net) { this.netOver(); return; }
                this.dialog('🏰 城が落とされた…', `${st.map.name}（${st.D.name}）\nウェーブ ${st.wave} まで守りました。たおした敵: ${st.kills}体（弱点で ${st.weakKills}体）\n👑 もらったコイン: ${st.earned}\n\nヒント: 「次のウェーブ」の敵の属性を見て、強いユニットを置こう。図鑑で強化も！`, [['もう一度', () => this.start()], ['ステージをえらぶ', () => this.toSetup()], ['🎰 ガチャ', () => { this.tab = 'gacha'; this.toSetup(); }]]);
            }
            if (st.towers.filter(t => t.lv >= 5).length >= 5) this.unlock('max5');
        },
        // 弱点でたおした数を記録に足す
        saveWeak() { const st = this.st; if (!st || !st.weakKills) return; const n = st.weakKills - (st.weakSaved || 0); if (n <= 0) return; st.weakSaved = st.weakKills; const s = this.save(); s.weakKills = (s.weakKills || 0) + n; this.writeSave(s); },
        spawn(type, hp, d, el, r) {
            const E = ENEMY[type], st0 = this.st; if (r == null) r = st0.routes.length > 1 ? st0.rn++ % st0.routes.length : 0; // 道が2本: かわりばんこ
            const e = ({ id: (this._eid = (this._eid || 0) + 1), t: type, el: ELEM[el] && el !== 'none' ? el : 'fire', hp, max: hp, d, r, speed: E.speed * (0.95 + Math.random() * 0.1), armor: E.armor + Math.floor(this.st.wave / 8), slowT: 0, slow: 0, poisonT: 0, poison: 0, stunT: 0, hitT: 0, anim: Math.random() * 6, x: -1, y: 0, dir: 1 });
            const sk = bossSkills(type, this.st.wave); if (sk.length) { e.sk = sk; e.skT = {}; sk.forEach((k, i) => { e.skT[k] = 3 + i * 1.7 + Math.random() * 2; }); }
            this.st.enemies.push(e); return e;
        },
        // 👑 中ボス・ボスの特殊能力（1回に1つ。💥 はためている間ほかを使わない）
        bossAct(e, dt) {
            const st = this.st;
            if (e.smash) {
                const tw = st.towers.includes(e.smash.tw) ? e.smash.tw : null;
                if (!tw) { e.smash = null; return; }
                if ((e.smash.t -= dt) <= 0) { e.smash = null; this.smashUnit(e, tw); }
                return;
            }
            for (const k of e.sk) {
                if ((e.skT[k] -= dt) > 0) continue;
                const S = BOSS_SK[k]; e.skT[k] = S.cd * (0.85 + Math.random() * 0.3);
                if (k === 'ghost') { e.ghostT = S.dur; this.float(e.x, e.y - 0.8, '👻 透明化！', '#e2e8ff'); this.parts(e.x, e.y, '#ffffff', 12, 2); }
                else if (k === 'shift') { const o = EL_KEYS.filter(x => x !== e.el), ne = o[Math.floor(Math.random() * o.length)]; this.float(e.x, e.y - 0.8, `🎲 ${ELEM[e.el].icon}→${ELEM[ne].icon}`, ELEM[ne].col); e.el = ne; this.burst(e.x, e.y, ELEM[ne].col, 14); }
                else if (k === 'smash') {
                    const tw = st.towers.filter(t => Math.hypot(t.x + 0.5 - e.x, t.y + 0.5 - e.y) <= S.range).sort((a, b) => Math.hypot(a.x + 0.5 - e.x, a.y + 0.5 - e.y) - Math.hypot(b.x + 0.5 - e.x, b.y + 0.5 - e.y))[0];
                    if (!tw) { e.skT[k] = 1.2; continue; } // 近くにユニットがない → 少しあとでもう一度
                    e.smash = { tw, t: S.wind }; this.float(e.x, e.y - 0.8, '💥 ユニットをねらっている！', '#ff8a8a'); snd('boss', { gap: 400 });
                }
                else if (k === 'dash') { e.dashT = S.dur; this.float(e.x, e.y - 0.8, '🏃 ダッシュ！', '#ffd166'); }
                else if (k === 'heal') { e.hp = Math.min(e.max, e.hp + e.max * 0.15); this.float(e.x, e.y - 0.8, '💚 回復', '#7bed9f'); this.parts(e.x, e.y, '#7bed9f', 12, 1.5); }
                return;
            }
        },
        // 💥 ユニット破壊: ★2以上なら★が1つへる・★1ならこわれる
        smashUnit(e, tw) {
            const st = this.st, cx = tw.x + 0.5, cy = tw.y + 0.5;
            this.burst(cx, cy, '#ff5f6d', 22); st.shake = Math.max(st.shake, 0.35); snd('blast', { gap: 0 });
            if (tw.lv > 1) {
                tw.spent = Math.round(tw.spent * (tw.lv - 1) / tw.lv); tw.lv--;
                if (tw.spec.kind === 'block') { tw.maxHp = Math.round(tw.spec.hp * (1 + (tw.lv - 1) * 0.6)); tw.hp = Math.min(tw.hp, tw.maxHp); }
                this.float(cx, cy - 0.5, `💥 ★${tw.lv + 1}→★${tw.lv}`, '#ff8a8a');
            } else {
                st.towers.splice(st.towers.indexOf(tw), 1); this.float(cx, cy - 0.5, '💥 こわされた！', '#ff6b81');
                if (st.sel === tw) st.sel = null;
            }
            tw.hitT = 0.3; if (this.el && this.el.panel && this.st.sel === tw) this.renderPanel();
        },
        hit(e, dmg, sp, t) {
            if (e.ghostT > 0) return; // 👻 透明の間は攻撃を受けない
            const m = elMul(sp, e.el);
            this.damage(e, dmg * m, false, m);
            if (sp.slow) { e.slow = Math.max(e.slow, sp.slow * (m < 1 ? 0.5 : 1)); e.slowT = 2; }
            if (sp.poison) { e.poison = sp.poison * m; e.poisonMul = m; e.poisonT = 3; }
        },
        damage(e, dmg, quiet, mul) {
            if (e.ghostT > 0) return;
            const real = Math.max(1, dmg - e.armor);
            e.hp -= real; e.hitT = 0.08; e.lastMul = mul || 1;
            if (!quiet) this.st.nums.push({ x: e.x + (Math.random() - 0.5) * 0.3, y: e.y - 0.35, text: String(Math.round(real)) + (mul > 1 ? '!' : ''), life: 0.6, c: mul > 1 ? '#ffd166' : mul < 1 ? '#9aa4b8' : '#ffffff', big: mul > 1 });
        },
        parts(x, y, c, n, sp) { for (let i = 0; i < n; i++) this.st.parts.push({ x, y, vx: (Math.random() - 0.5) * (sp || 2), vy: -Math.random() * (sp || 2), life: 0.4 + Math.random() * 0.4, c, s: 0.06 + Math.random() * 0.05 }); },
        burst(x, y, c, n) { this.parts(x, y, c, n, 3.2); },
        float(x, y, text, c) { if (this.netEv && this.net && this.net.host && this.net.mode === 'coop' && this.netEv.length < 40) this.netEv.push(['F', Math.round(x * 100) / 100, Math.round(y * 100) / 100, text, c]); this.st.nums.push({ x, y, text, life: 1.4, c, big: true }); },
        clearStage() {
            const st = this.st; st.cleared = true;
            const ratio = st.lives / st.maxLives, stars = ratio >= 0.75 ? 3 : ratio >= 0.4 ? 2 : 1;
            const s = this.meta();
            const k = this.mapIdx, r = s.maps[k] || {};
            const prev = r.stars || 0, cc = clearCoins(st.mult);
            const got = [['🏆 クリア', cc.clear]];
            if (!prev) got.push(['🎉 はじめてのクリア', cc.first]);
            if (stars === 3 && prev < 3) got.push(['★★★ はじめて', cc.star3]);
            r.stars = Math.max(r.stars || 0, stars); r.best = Math.max(r.best || 0, st.wave); s.maps[k] = r; this.writeSave(s);
            if (window.Meta) Meta.emit('king', 'clear', { stars, lv: st.map.lv, map: this.mapIdx });
            this.unlock('clear'); if (stars === 3) this.unlock('star3');
            if (MAPS.slice(0, 5).every((m, i) => (s.maps[i] || {}).stars)) this.unlock('all_maps');
            this.checkAch();
            const total = got.reduce((a, x) => a + x[1], 0);
            this.addCoins(total);
            snd('clear', { gap: 0 });
            this.burst(GW / 2, GH / 2, '#ffd700', 60);
            const nextOpen = prev ? '' : MAPS.map((m, i) => i && afterOf(i) === k && !(s.maps[i] || {}).stars ? `\n🔓 「${m.name}」${lvStars(m.lv)}が開いた！` : '').join('');
            this.dialog(`🏆 ステージクリア！ ${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`, `${st.map.name}（${st.D.name}）を30ウェーブ守りきった！\n城のHP ${st.lives}/${st.maxLives}・たおした敵 ${st.kills}体（弱点で ${st.weakKills}体）\n\n${got.map(x => `${x[0]} 👑+${x[1]}`).join('\n')}\n👑 このステージで合計 +${st.earned}${nextOpen}\n\nこのまま続けると、どこまで守れるか挑戦できます。`, [['続ける', () => {}], ['ステージをえらぶ', () => this.toSetup()], ['🎰 ガチャ', () => { this.tab = 'gacha'; this.toSetup(); }]]);
        },
        saveBest() { if (this.net) return; const s = this.meta(); const k = this.mapIdx, r = s.maps[k] || {}; if (!r.best || this.st.wave > r.best) { r.best = this.st.wave; s.maps[k] = r; this.writeSave(s); } },

        // ---------------- 置く・強化・売る ----------------
        clickCanvas(ev) {
            const st = this.st; if (!st || st.over) return;
            const r = this.el.canvas.getBoundingClientRect();
            let fx = (ev.clientX - r.left) / r.width * (this.portrait ? GH : GW), fy = (ev.clientY - r.top) / r.height * (this.portrait ? GW : GH);
            if (this.portrait) [fx, fy] = [fy, fx];
            this.clickCell(fx, fy);
        },
        clickCell(fx, fy) {
            const st = this.st; if (!st || st.over) return;
            const gx = Math.floor(fx), gy = Math.floor(fy);
            if (gx < 0 || gy < 0 || gx >= GW || gy >= GH) return;
            if (st.aiming === 'thunder' && this.isMirror()) { st.aiming = null; this.cmd({ a: 'skill', id: 'thunder', x: Math.round(fx * 100) / 100, y: Math.round(fy * 100) / 100 }); this.say(''); this.renderSkills(); return; }
            if (st.pick && this.isMirror()) { this.cmd({ a: 'place', k: st.pick, x: gx, y: gy }); return; }
            if (st.aiming === 'thunder') {
                st.aiming = null; st.skillCd.thunder = SKILLS[0].cd * st.cdMul;
                const dmg = (120 + st.wave * 22) * (1 + 0.1 * (((st.pm && (this.gupsBy || {})[st.me]) || st.gups).xthunder || 0)); let killed = 0; // 👑 王の雷: 協力では使った人の強さ
                st.enemies.forEach(e => { if (e.hp > 0 && Math.hypot(e.x - fx, e.y - fy) <= 2.0) { this.damage(e, dmg); e.stunT = 1; if (e.hp <= 0) killed++; } });
                st.fx.push({ bolt: true, x: fx, y: fy, t: 0.45, max: 0.45 }); st.fx.push({ x: fx, y: fy, r: 2.0, t: 0.45, max: 0.45, c: '#fff7a8' });
                this.burst(fx, fy, '#fff7a8', 30); st.shake = 0.4; snd('thunder', { gap: 0 });
                if (killed >= 8) this.unlock('thunder10');
                this.say(''); this.renderSkills(); return;
            }
            const onPath = st.pathCells.has(gx + ',' + gy);
            const here = st.towers.find(t => t.x === gx && t.y === gy);
            if (st.pick) {
                const sp = this.specs[st.pick];
                if (here) {
                    if (here.key === st.pick) { this.upgrade(here); return; }
                    st.pick = null; st.sel = here; this.renderBar(); this.renderPanel(); this.say(`${unitDef(here.key).name}（Lv${here.lv}）を選びました`); return;
                }
                if ((sp.kind === 'block') !== onPath) { this.say(sp.kind === 'block' ? 'かべは道の上に置きます。' : '道の上には置けません（かべだけ置けます）。'); err(); return; }
                if (st.rocks.has(gx + ',' + gy)) { this.say('ここには置けません。'); err(); return; }
                if (st.mana < sp.cost) { this.say('💧マナが足りません。'); err(); return; }
                st.mana -= sp.cost;
                st.towers.push({ o: st.me || 0, key: st.pick, spec: sp, x: gx, y: gy, lv: 1, cd: 0, hp: sp.hp || 0, maxHp: sp.hp || 0, spent: sp.cost, haste: 0, power: 0, recoil: 0, hitT: 0, placed: st.time });
                snd('place', { gap: 0 }); this.parts(gx + 0.5, gy + 0.8, ELEM[sp.el].col, 8, 1.5);
                try { const skId = window.Skins && Skins.kingOn && Skins.kingOn(st.pick) ? st.pick : null; if (skId) { const cv = this.el.canvas, r = cv.getBoundingClientRect(), P = this.portrait, cs = this.cell, k = r.width / cv.width; Skins.fx('king', skId, { x: r.left + ((P ? gy : gx) + 0.5) * cs * k, y: r.top + ((P ? gx : gy) + 0.5) * cs * k }, 0.8); } } catch (e) {} // ✨ スキンのつぶ
                this.renderBar();
                return;
            }
            st.sel = here || null;
            this.renderPanel();
        },
        upgradeCost(t) { return Math.round(t.spec.cost * (0.6 + t.lv * 0.4)); }, // 合成: 1回ごとに攻撃 ×TUNE.lvx（並べるより、合成するほうがマナの割に強い）
        upgrade(t) {
            const st = this.st;
            if (this.isMirror()) { this.cmd({ a: 'up', x: t.x, y: t.y }); return; }
            if (t.lv >= 5) { this.say('もう最強です（Lv5）。'); return; }
            const c = this.upgradeCost(t);
            if (st.mana < c) { this.say(`💧マナが足りません（合成に ${c}）。`); err(); return; }
            st.mana -= c; t.spent += c; t.lv++;
            if (t.spec.kind === 'block') { t.maxHp = Math.round(t.spec.hp * (1 + (t.lv - 1) * 0.6)); t.hp = t.maxHp; }
            snd('upgrade', { gap: 0 });
            st.fx.push({ x: t.x + 0.5, y: t.y + 0.5, r: 0.9, t: 0.4, max: 0.4, c: '#ffd700' }); this.parts(t.x + 0.5, t.y + 0.5, '#ffd700', 12, 2);
            this.renderPanel(); this.renderBar();
        },
        renderPanel() {
            const st = this.st, P = this.el.panel;
            const t = st && st.sel;
            // ⚡ 2026-12-06 軽く: 中身が 前と 同じなら 作りなおさない（当たるたび・3フレームごとに 全部 作りなおしていた）
            const key = t ? [t.x, t.y, t.lv, t.spec.name, t.spec.ulv, Math.ceil(t.hp || 0), t.maxHp, t.spent, t.o || 0, !!st.pm, st.me].join() : '-';
            if (key === this._panelKey && P.childNodes.length) return; this._panelKey = key;
            P.innerHTML = '';
            if (!t) { const h = document.createElement('span'); h.className = 'td-hint'; h.textContent = '塔をタップで、合成・売る'; P.appendChild(h); return; }
            const sp = t.spec;
            const info = document.createElement('div'); info.className = 'td-info';
            const name = document.createElement('b'); name.textContent = `${ELEM[sp.el].icon} ${sp.name} ${'★'.repeat(t.lv)}${sp.ulv ? `　${lvText(sp.ulv)}` : ''}`;
            const onPow = st.pow.has(t.x + ',' + t.y), dmg = sp.dmg * Math.pow(TUNE.lvx, t.lv - 1) * (onPow ? 1 + POW_X : 1);
            const stat = document.createElement('span');
            stat.textContent = sp.kind === 'block' ? `HP ${Math.ceil(t.hp)}/${t.maxHp}` : sp.kind === 'aura' ? `まわりの塔を強化（範囲 ${sp.range.toFixed(1)}マス）` : `攻撃 ${Math.round(dmg)}・範囲 ${(sp.range + (t.lv - 1) * 0.2).toFixed(1)}・${(1 / sp.cd).toFixed(1)}回/秒${onPow ? '・力の石' : ''}`;
            const desc = document.createElement('span'); desc.className = 'td-desc'; desc.textContent = matchText(sp);
            info.append(name, stat, desc);
            const btns = document.createElement('div'); btns.className = 'td-actions';
            if (t.lv < 5) { const up = document.createElement('button'); up.className = 'td-up'; up.textContent = `⬆ 合成（💧${this.upgradeCost(t)}）`; up.onclick = () => this.upgrade(t); btns.appendChild(up); }
            const sell = document.createElement('button'); sell.className = 'td-sell'; sell.textContent = `売る（💧${Math.floor(t.spent * 0.5)}）`;
            sell.onclick = () => this.sell(t);
            if (st.pm && (t.o || 0) !== st.me) { sell.disabled = true; sell.textContent = `${(this.net.names[t.o || 0] || '').slice(0, 8)} の塔`; }
            btns.appendChild(sell);
            P.append(info, btns);
        },
        sell(t) {
            const st = this.st;
            if (st.pm && (t.o || 0) !== st.me) { this.say('ほかの人の塔は売れません。'); err(); return; }
            if (this.isMirror()) { this.cmd({ a: 'sell', x: t.x, y: t.y }); return; }
            st.mana += Math.floor(t.spent * 0.5); st.towers.splice(st.towers.indexOf(t), 1); if (st.sel === t) st.sel = null; snd('coin', { gap: 0 }); this.renderPanel(); this.renderBar();
        },
        dialog(title, text, buttons) {
            const body = this.el.dialogBody; body.innerHTML = '';
            const h = document.createElement('h3'); h.textContent = title; body.appendChild(h);
            if (text) { const p = document.createElement('p'); p.style.whiteSpace = 'pre-line'; p.textContent = text; body.appendChild(p); }
            const row = document.createElement('div'); row.className = 'bg-choice';
            buttons.forEach(([t, fn]) => { const b = document.createElement('button'); b.textContent = t; b.onclick = () => { this.el.dialog.hidden = true; fn(); }; row.appendChild(b); });
            body.appendChild(row); this.el.dialog.hidden = false;
        },

        // ---------------- 描く ----------------
        draw() {
            const st = this.st; if (!st) return;
            const c = this.el.canvas, x = c.getContext('2d'), cs = this.cell, P = this.portrait, th = st.theme;
            const X = (gx, gy) => (P ? gy : gx) * cs, Y = (gx, gy) => (P ? gx : gy) * cs;
            x.save();
            x.clearRect(0, 0, c.width, c.height);
            if (st.shake > 0) x.translate((Math.random() - 0.5) * st.shake * 14, (Math.random() - 0.5) * st.shake * 14);
            x.imageSmoothingEnabled = false;
            // 🖼 スキンの地面・道の画像（128px で2マス分・くり返す）。読みこむまでは色
            const pat = src => { const im = src && window.Skins && Skins.image(src); if (!im) return null; const k = src + '@' + cs; this._pats = this._pats || {}; if (!this._pats[k]) { const p = x.createPattern(im, 'repeat'); try { p.setTransform(new DOMMatrix([cs * 2 / im.naturalWidth, 0, 0, cs * 2 / im.naturalWidth, 0, 0])); } catch (e) {} this._pats[k] = p; } return this._pats[k]; };
            const gPat = pat(th.gimg), pPat = pat(th.pimg);
            for (let gy = 0; gy < GH; gy++) for (let gx = 0; gx < GW; gx++) {
                const path = st.pathCells.has(gx + ',' + gy);
                x.fillStyle = (path ? pPat : gPat) || (path ? ((gx + gy) % 2 ? th.p1 : th.p2) : ((gx + gy) % 2 ? th.g1 : th.g2));
                x.fillRect(X(gx, gy), Y(gx, gy), cs + 1, cs + 1);
                if (!path && gPat && (gx + gy) % 2) { x.fillStyle = 'rgba(0,0,0,0.07)'; x.fillRect(X(gx, gy), Y(gx, gy), cs, cs); } // マス目がわかるように
                if (path) {
                    x.fillStyle = th.edge;
                    const t = Math.max(2, cs * 0.06);
                    const has = (dx, dy) => st.pathCells.has((gx + dx) + ',' + (gy + dy)) || gx + dx < 0 || gx + dx >= GW;
                    if (!has(0, -1)) { if (P) x.fillRect(X(gx, gy), Y(gx, gy), t, cs); else x.fillRect(X(gx, gy), Y(gx, gy), cs, t); }
                    if (!has(0, 1)) { if (P) x.fillRect(X(gx, gy) + cs - t, Y(gx, gy), t, cs); else x.fillRect(X(gx, gy), Y(gx, gy) + cs - t, cs, t); }
                    if (!has(-1, 0)) { if (P) x.fillRect(X(gx, gy), Y(gx, gy), cs, t); else x.fillRect(X(gx, gy), Y(gx, gy), t, cs); }
                    if (!has(1, 0)) { if (P) x.fillRect(X(gx, gy), Y(gx, gy) + cs - t, cs, t); else x.fillRect(X(gx, gy) + cs - t, Y(gx, gy), t, cs); }
                }
            }
            for (const [a, b] of st.map.mud || []) { const u = X(a, b), v = Y(a, b); x.fillStyle = 'rgba(58,42,24,0.45)'; x.fillRect(u, v, cs + 1, cs + 1); x.fillStyle = 'rgba(30,22,12,0.35)'; for (let k = 0; k < 3; k++) { x.beginPath(); x.ellipse(u + cs * (0.25 + k * 0.25), v + cs * (0.3 + ((a * 3 + b + k * 2) % 4) * 0.14), cs * 0.12, cs * 0.06, 0, 0, Math.PI * 2); x.fill(); } }
            for (const [a, b] of st.map.hot || []) { const u = X(a, b), v = Y(a, b); x.fillStyle = `rgba(190,66,32,${0.4 + 0.08 * Math.sin(st.time * 2 + a + b)})`; x.fillRect(u, v, cs + 1, cs + 1); x.strokeStyle = 'rgba(240,170,90,0.6)'; x.lineWidth = Math.max(1, cs * 0.04); x.beginPath(); x.moveTo(u + cs * 0.15, v + cs * 0.3); x.lineTo(u + cs * 0.45, v + cs * 0.5); x.lineTo(u + cs * 0.4, v + cs * 0.8); x.moveTo(u + cs * 0.45, v + cs * 0.5); x.lineTo(u + cs * 0.85, v + cs * 0.42); x.stroke(); }
            for (const d of st.deco) { x.fillStyle = th.deco[d.c]; const s = Math.max(2, cs * 0.08); x.fillRect(X(d.x, d.y), Y(d.x, d.y), s, s); x.fillRect(X(d.x, d.y) + s, Y(d.x, d.y) + s, s * 0.8, s * 0.8); }
            x.imageSmoothingEnabled = true; for (const [a, b] of st.map.rocks || []) drawRock(x, th.rock, X(a, b), Y(a, b), cs, a * 7 + b); for (const [a, b] of st.map.pow || []) drawPow(x, X(a, b), Y(a, b), cs, st.time); x.imageSmoothingEnabled = false;
            if (th.dark) { x.fillStyle = 'rgba(10,20,50,0.25)'; x.fillRect(0, 0, c.width, c.height); }
            // 城
            const end = st.pts[st.pts.length - 1];
            const ex = X(Math.min(GW - 0.5, end.x), end.y), ey = Y(Math.min(GW - 0.5, end.x), end.y), cz = cs * 1.5;
            x.drawImage(castleSprite(), ex - cz / 2, ey - cz * 0.75, cz, cz);
            if (st.castleFlash > 0) { x.fillStyle = `rgba(255,60,60,${Math.min(0.7, st.castleFlash * 2)})`; x.fillRect(ex - cz / 2, ey - cz * 0.75, cz, cz); }
            bar(x, ex - cz / 2, ey - cz * 0.88, cz, st.lives / st.maxLives, '#ff6b81');
            x.imageSmoothingEnabled = true;
            const sel = st.sel;
            if (sel && sel.spec.range) { x.strokeStyle = 'rgba(255,255,255,0.7)'; x.setLineDash([6, 4]); x.beginPath(); x.arc(X(sel.x + 0.5, sel.y + 0.5), Y(sel.x + 0.5, sel.y + 0.5), (sel.spec.range + (sel.lv - 1) * 0.2) * cs, 0, Math.PI * 2); x.stroke(); x.setLineDash([]); }
            // 🟩 ユニットを選んでいるとき: 置ける場所をうすく光らせる
            if (st.pick && this.specs[st.pick]) {
                const blk = this.specs[st.pick].kind === 'block', pul = 0.2 + 0.1 * Math.sin(performance.now() / 200);
                x.fillStyle = blk ? `rgba(255,210,90,${pul})` : `rgba(255,255,255,${pul})`;
                for (let gy = 0; gy < GH; gy++) for (let gx = 0; gx < GW; gx++) { if (st.pathCells.has(gx + ',' + gy) !== blk || st.rocks.has(gx + ',' + gy)) continue; if (st.towers.some(t => t.x === gx && t.y === gy)) continue; x.fillRect(X(gx, gy) + 1, Y(gx, gy) + 1, cs - 2, cs - 2); }
            }
            // 塔
            for (const t of st.towers) {
                const s = unitSkinSprite(t.key, Math.floor(st.time * 9 + t.x * 3 + t.y * 5)), tx = X(t.x, t.y), ty = Y(t.x, t.y); // 🎨 スキンがあれば動く絵
                const pop = Math.min(1, (st.time - (t.placed || 0)) * 5 + 0.2);
                if (t.spec.kind === 'aura') { x.fillStyle = `rgba(220,230,255,${0.08 + 0.04 * Math.sin(st.time * 3)})`; x.beginPath(); x.arc(tx + cs / 2, ty + cs / 2, t.spec.range * cs, 0, Math.PI * 2); x.fill(); }
                if (t.spec.awake) { x.save(); x.translate(tx + cs / 2, ty + cs * 0.47); x.rotate(st.time * 0.5); x.strokeStyle = 'rgba(232,200,110,0.75)'; x.lineWidth = Math.max(1.5, cs * 0.04); x.setLineDash([cs * 0.2, cs * 0.1]); x.beginPath(); x.arc(0, 0, cs * 0.46 * Math.max(0, pop), 0, Math.PI * 2); x.stroke(); x.restore(); } // 🌟 覚醒: 回る金の輪
                const sc = (0.92 - (t.recoil > 0 ? t.recoil * 0.08 : 0)) * pop, off = (cs - cs * sc) / 2;
                x.drawImage(s, tx + off, ty + off - cs * 0.03, cs * sc, cs * sc);
                if (t.hitT > 0) { x.fillStyle = 'rgba(255,255,255,0.45)'; x.fillRect(tx + 2, ty + 2, cs - 4, cs - 4); }
                if (t.lv > 1) { x.fillStyle = '#ffd700'; x.font = `bold ${Math.round(cs * 0.26)}px "DotGothic16", sans-serif`; x.textAlign = 'right'; x.lineWidth = 3; x.strokeStyle = 'rgba(0,0,0,0.6)'; x.fillText('★' + t.lv, tx + cs - 2, ty + cs - 3); }
                if (t.spec.kind === 'block') bar(x, tx + 3, ty + 2, cs - 6, t.hp / t.maxHp, '#7bed9f');
                if (t === sel) { x.strokeStyle = '#ffd700'; x.lineWidth = 2; x.strokeRect(tx + 1, ty + 1, cs - 2, cs - 2); }
            }
            // 敵（空を飛ぶものは上に）
            const ordered = st.enemies.slice().sort((a, b) => (ENEMY[a.t].fly ? 1 : 0) - (ENEMY[b.t].fly ? 1 : 0) || a.y - b.y);
            for (const e of ordered) {
                const E = ENEMY[e.t], sz = cs * E.size, cx = X(e.x, e.y), cy = Y(e.x, e.y);
                const frame = Math.floor(e.anim) % 2, bob = Math.sin(e.anim * 1.6) * cs * 0.03;
                x.fillStyle = 'rgba(0,0,0,0.3)'; x.beginPath(); x.ellipse(cx, cy + sz * (E.fly ? 0.75 : 0.42), sz * 0.36, sz * 0.12, 0, 0, Math.PI * 2); x.fill();
                x.save(); x.translate(cx, cy + bob); if (e.dir < 0) x.scale(-1, 1);
                if (e.ghostT > 0) x.globalAlpha = 0.28 + 0.1 * Math.sin(st.time * 12); // 👻 すけている
                x.drawImage(enemySprite(e.t, e.el, frame), -sz / 2, -sz / 2, sz, sz);
                x.restore();
                if (e.dashT > 0) { x.strokeStyle = 'rgba(255,209,102,0.7)'; x.lineWidth = 2; for (let k = 1; k <= 3; k++) { x.beginPath(); x.moveTo(cx - e.dir * sz * (0.3 + k * 0.15), cy - sz * 0.2 + k * sz * 0.12); x.lineTo(cx - e.dir * sz * (0.55 + k * 0.15), cy - sz * 0.2 + k * sz * 0.12); x.stroke(); } }
                if (e.smash && e.smash.tw) { const w0 = e.smash.tw, ux = X(w0.x, w0.y) + cs / 2, uy = Y(w0.x, w0.y) + cs / 2, pu = 0.5 + 0.5 * Math.sin(st.time * 16); x.strokeStyle = `rgba(255,70,90,${0.5 + 0.5 * pu})`; x.lineWidth = 3; x.setLineDash([6, 4]); x.beginPath(); x.moveTo(cx, cy); x.lineTo(ux, uy); x.stroke(); x.setLineDash([]); x.beginPath(); x.arc(ux, uy, cs * (0.45 + 0.1 * pu), 0, Math.PI * 2); x.stroke(); x.font = `${Math.round(cs * 0.4)}px "DotGothic16", sans-serif`; x.textAlign = 'center'; x.fillText('💥', ux, uy - cs * 0.45); }
                if (e.sk) { x.font = `${Math.max(9, Math.round(cs * 0.22))}px "DotGothic16", sans-serif`; x.textAlign = 'center'; x.fillText(e.sk.map(k => BOSS_SK[k].icon).join(''), cx, cy - sz / 2 - 9); }
                if (e.hitT > 0) { x.globalAlpha = 0.55; x.fillStyle = '#fff'; x.beginPath(); x.arc(cx, cy, sz * 0.4, 0, Math.PI * 2); x.fill(); x.globalAlpha = 1; }
                if (e.slowT > 0) { x.fillStyle = 'rgba(150,220,255,0.3)'; x.beginPath(); x.arc(cx, cy, sz * 0.5, 0, Math.PI * 2); x.fill(); }
                if (st.stopT > 0 || e.stunT > 0) { x.strokeStyle = 'rgba(200,220,255,0.8)'; x.lineWidth = 2; x.strokeRect(cx - sz / 2, cy - sz / 2, sz, sz); }
                if (e.hp < e.max || e.t === 'boss') bar(x, cx - sz / 2, cy - sz / 2 - 6, sz, e.hp / e.max, e.t === 'boss' ? '#ff5f6d' : ELEM[e.el].col);
            }
            // 弾
            for (const s of st.shots) {
                if (s.delay > 0) continue;
                const col = ELEM[(s.sp && s.sp.el) || 'none'].col;
                if (s.shell) {
                    const f = s.t / s.dur, gx = s.x0 + (s.x1 - s.x0) * f, gy = s.y0 + (s.y1 - s.y0) * f, h = Math.sin(f * Math.PI) * 1.4;
                    x.fillStyle = 'rgba(0,0,0,0.25)'; x.beginPath(); x.ellipse(X(gx, gy), Y(gx, gy), cs * 0.1, cs * 0.05, 0, 0, Math.PI * 2); x.fill();
                    x.save(); x.translate(X(gx, gy), Y(gx, gy) - h * cs); x.rotate(s.spin + f * 8);
                    paintShape(x, 'pent', (s.sp && s.sp.el) || 'fire', 0, 0, cs * 0.13, 1.5);
                    x.restore();
                    continue;
                }
                x.save(); x.translate(X(s.x, s.y), Y(s.x, s.y)); x.rotate(P ? Math.PI / 2 - s.ang : s.ang);
                x.fillStyle = col; x.shadowColor = col; x.shadowBlur = 6;
                x.beginPath(); x.ellipse(0, 0, cs * 0.13, cs * 0.07, 0, 0, Math.PI * 2); x.fill(); x.shadowBlur = 0;
                x.fillStyle = 'rgba(255,255,255,0.8)'; x.beginPath(); x.ellipse(cs * 0.03, 0, cs * 0.05, cs * 0.03, 0, 0, Math.PI * 2); x.fill();
                x.restore();
            }
            // 光・爆発・雷
            for (const f of st.fx) {
                const k = Math.max(0, f.t / f.max);
                if (f.bolt) {
                    x.strokeStyle = `rgba(255,250,200,${k})`; x.lineWidth = 4 * k + 1; x.beginPath();
                    const bx = X(f.x, f.y), tyy = Y(f.x, f.y);
                    const sx0 = P ? 0 : bx, sy0 = P ? tyy : 0;
                    x.moveTo(sx0, sy0);
                    for (let i = 1; i <= 6; i++) { const fx2 = sx0 + (bx - sx0) * i / 6, fy2 = sy0 + (tyy - sy0) * i / 6; x.lineTo(fx2 + (Math.random() - 0.5) * cs * 0.6, fy2); }
                    x.stroke();
                    x.fillStyle = `rgba(255,255,220,${k * 0.25})`; x.fillRect(0, 0, c.width, c.height);
                    continue;
                }
                x.globalAlpha = k;
                if (f.line) { x.strokeStyle = f.c; x.lineWidth = cs * 0.18 * k + 1; x.shadowColor = f.c; x.shadowBlur = 12; x.beginPath(); x.moveTo(X(f.x, f.y), Y(f.x, f.y)); x.lineTo(X(f.x2, f.y2), Y(f.x2, f.y2)); x.stroke(); x.shadowBlur = 0; }
                else if (f.boom) { const rr = f.r * cs * (1.2 - k * 0.4); const g = x.createRadialGradient(X(f.x, f.y), Y(f.x, f.y), 0, X(f.x, f.y), Y(f.x, f.y), rr); g.addColorStop(0, '#fff6d0'); g.addColorStop(0.4, f.c); g.addColorStop(1, 'rgba(255,120,40,0)'); x.fillStyle = g; x.beginPath(); x.arc(X(f.x, f.y), Y(f.x, f.y), rr, 0, Math.PI * 2); x.fill(); }
                else { x.strokeStyle = f.c; x.lineWidth = 3; x.beginPath(); x.arc(X(f.x, f.y), Y(f.x, f.y), f.r * cs * (1.1 - k * 0.3), 0, Math.PI * 2); x.stroke(); }
                x.globalAlpha = 1;
            }
            for (const p of st.parts) { x.globalAlpha = Math.min(1, p.life * 2); x.fillStyle = p.c; const s = Math.max(2, p.s * cs); x.fillRect(X(p.x, p.y) - s / 2, Y(p.x, p.y) - s / 2, s, s); }
            x.globalAlpha = 1;
            x.textAlign = 'center';
            for (const n of st.nums) { x.globalAlpha = Math.min(1, n.life * 2); x.font = `bold ${Math.round(cs * (n.big ? 0.34 : 0.26))}px "DotGothic16", sans-serif`; x.lineWidth = 3; x.strokeStyle = 'rgba(0,0,0,0.7)'; x.fillStyle = n.c; x.fillText(n.text, X(n.x, n.y), Y(n.x, n.y)); }
            x.globalAlpha = 1;
            if (st.stopT > 0) { x.fillStyle = 'rgba(120,150,255,0.15)'; x.fillRect(0, 0, c.width, c.height); }
            if (st.paused) { x.fillStyle = 'rgba(0,0,0,0.45)'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#fff'; x.font = `bold ${cs * 0.8}px "DotGothic16", sans-serif`; x.fillText('⏸ 一時停止', c.width / 2, c.height / 2); }
            x.restore();
            const next = !st.waveActive && st.wave > 0 ? `（次まで ${Math.ceil(st.auto)}秒）` : '';
            const hudT = `🏰 ウェーブ ${st.wave}${next}　❤ ${Math.max(0, st.lives)}/${st.maxLives}　💧 ${Math.floor(st.mana)}`;
            if (this._hudT !== hudT || !this.el.hud.childNodes.length) { this._hudT = hudT; this.el.hud.textContent = hudT; } // ⚡ 2026-12-06: 変わったときだけ（毎フレーム 書きなおすと 絵文字の 絵を 作りなおして 重い）
            if (this.net && this._t % 15 === 0) this.renderNet();
            if ((this._t = (this._t || 0) + 1) % 10 === 0) { this.renderBar(); this.renderSkills(); if (st.sel && st.sel.spec.kind === 'block') this.renderPanel(); }
        }
    };
    // =====================================================================
    // 🌐 部屋（協力・対戦）
    // =====================================================================
    Object.assign(TD, {
        isMirror() { return !!(this.net && this.net.mode === 'coop' && !this.net.host); },
        inNet() { return !!(this.net && !this.net.ended && this.st); },
        cmd(c) { if (this.net.lost) { err(); return; } send({ type: 'xg_cmd', cmd: c }); snd('place', { gap: 60 }); },
        specFor(seat, key) { const s = this.specsBy && this.specsBy[seat]; return (s && s[key]) || upgradedSpec(key, 0, {}); },
        netSetup() {
            const st = this.st, N = this.net;
            st.me = N.seat; this.netEv = []; this._snapT = 0; this._stateT = 0;
            this.specsBy = this.specsBy || {}; this.specsBy[N.seat] = this.specs;
            if (N.mode === 'coop') {
                // マナとスキルは1人ずつ。st.mana・st.skillCd は「自分の分」
                st.pm = N.names.map(() => st.mana); st.pcd = N.names.map(() => ({ thunder: 0, repair: 0, stop: 0 }));
                Object.defineProperty(st, 'mana', { get() { return this.pm[this.me]; }, set(v) { this.pm[this.me] = v; }, configurable: true });
                Object.defineProperty(st, 'skillCd', { get() { return this.pcd[this.me]; }, set(v) { this.pcd[this.me] = v; }, configurable: true });
                sndHook = N.host ? (k => { if (this.netEv.length < 60 && !this.netEv.some(e => e[0] === 'S' && e[1] === k)) this.netEv.push(['S', k]); }) : null;
            } else { st.sendQ = []; sndHook = null; }
            this.hello();
            this.say(N.mode === 'coop' ? `🤝 ${N.names.length}人で協力！ みんなで城を守ろう（マナは1人ずつ・敵は人数で強い）` : `⚔ ${N.names.length}人で対戦！ ウェーブを守ると相手に敵を送る。最後まで城が残った人の勝ち`);
            this.renderNet();
            this.lastSnap = performance.now(); this.netWatch();
        },
        // 🔌 通信の見はり（2026-12-07「何もできなくなった」）: 切れたら知らせて止める → main.js がつなぎ直す → tryRejoin で同じ席へ
        //   画面がかくれている間は requestAnimationFrame が止まるので、動かす人（host・対戦）は ここで進める（Worker のタイマーは かくれていても おそくならない）
        netWatch() {
            if (this._nw) return;
            const tick = () => this.netTick();
            try { const u = URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),250)'], { type: 'text/javascript' })), w = new Worker(u); w.onmessage = tick; w.onerror = () => { if (this._nw && !this._nw.t) this._nw.t = setInterval(tick, 500); }; this._nw = { w, u }; } catch (e) { this._nw = { t: setInterval(tick, 500) }; }
        },
        netWatchStop() { const q = this._nw; this._nw = null; if (q) { if (q.w) { q.w.terminate(); URL.revokeObjectURL(q.u); } clearInterval(q.t); } if (this.el.wait) this.el.wait.hidden = true; },
        netTick() {
            const N = this.net, st = this.st, now = performance.now();
            if (!N || !st || N.ended) { this.netWatchStop(); return; }
            const open = typeof socket !== 'undefined' && socket && socket.readyState === WebSocket.OPEN;
            if (!open && !N.lost) { N.lost = now; st.aiming = null; }
            if (open && !N.lost && typeof Reconnect !== 'undefined' && now - Reconnect.lastMsgAt > 15000) { N.lost = now; try { socket.close(); } catch (e) {} } // つながって見えるのに 何も来ない
            let m = '';
            if (N.lost) m = `📡 通信が切れました。つなぎ直しています… ${Math.floor((now - N.lost) / 1000)}秒`;
            else if (this.isMirror() && !st.over && (N.away[N.hostSeat] || now - this.lastSnap > 3000)) m = `⏳ ${N.names[N.hostSeat]} の画面を待っています…`;
            const W = this.el.wait; if (W.textContent !== m) W.textContent = m; W.hidden = !m;
            if (document.hidden && !this.isMirror() && !N.lost && !st.over && !st.paused) {
                let left = Math.min(3, (now - this.last) / 1000); this.last = now;
                while (left > 0 && !st.over) { const d = Math.min(0.05, left); this.update(d); left -= d; }
                this.netLoop(now);
            }
        },
        // サーバーにつながった（main.js の welcome）→ 切れる前の席へもどる。読みこみ直したあとは sessionStorage から（協力の ほかの人だけ つづきができる）
        tryRejoin() {
            const N = this.net;
            if (N) { if (!N.ended && N.room) send({ type: 'xg_rejoin', room: N.room, seat: N.seat, key: N.key }); return; }
            let r = null; try { r = JSON.parse(sessionStorage.getItem('inamu_td_rejoin') || 'null'); sessionStorage.removeItem('inamu_td_rejoin'); } catch (e) {}
            if (r && r.room && Date.now() - (r.at || 0) < 3600000) send({ type: 'xg_rejoin', room: r.room, seat: r.seat, key: r.key, fresh: 1 });
        },
        hello() { const st = this.st; send({ type: 'xg_hello', prof: { deck: st.deck, ulv: st.ulv, gups: st.gups } }); },
        netLoop(now) {
            const N = this.net, st = this.st;
            if (!N || !st || N.ended || N.lost) return;
            if (N.mode === 'coop' && N.host && now - this._snapT >= 100) { this._snapT = now; this.netSnap(); }
            if (N.mode === 'vs' && now - this._stateT >= 1000) { this._stateT = now; send({ type: 'xg_state', wave: st.wave, lives: Math.max(0, st.lives), max: st.maxLives, kills: st.kills }); }
        },
        // host: 画面のようすを、ほかの人へ（1秒に10回）
        netSnap() {
            const st = this.st, r2 = v => Math.round(v * 100) / 100;
            const s = {
                w: st.wave, l: st.lives, ml: st.maxLives, wa: st.waveActive ? 1 : 0, au: r2(st.auto), so: r2(st.stopT), k: st.kills, q: st.spawnQ.length,
                pm: st.pm.map(m => Math.floor(m)), cd: st.pcd.map(c => [r2(c.thunder), r2(c.repair), r2(c.stop)]),
                tw: st.towers.map(t => [t.key, t.x, t.y, t.lv, 0, Math.round(t.hp), Math.round(t.maxHp), t.o || 0, t.spent, t.hitT > 0 ? 1 : 0]),
                en: st.enemies.map(e => [e.id, e.t, r2(e.x), r2(e.y), Math.round(e.hp), Math.round(e.max), e.dir, (e.slowT > 0 ? 1 : 0) | (e.stunT > 0 ? 2 : 0) | (e.hitT > 0 ? 4 : 0) | (e.ghostT > 0 ? 8 : 0) | (e.dashT > 0 ? 16 : 0), e.el, e.sk ? e.sk.join(',') : 0, e.smash ? [e.smash.tw.x, e.smash.tw.y] : 0]),
                sh: st.shots.filter(x => !(x.delay > 0)).slice(0, 80).map(x => x.shell ? [1, r2(x.x0), r2(x.y0), r2(x.x1), r2(x.y1), r2(x.t), x.dur, x.sp.el] : [0, r2(x.x), r2(x.y), r2(x.ang), x.sp.el]),
                fx: st.fx.slice(-30).map(f => f.bolt ? ['b', r2(f.x), r2(f.y), r2(f.t), f.max] : [f.line ? 'l' : f.boom ? 'o' : 'c', r2(f.x), r2(f.y), r2(f.r || 0), r2(f.t), f.max, f.c, r2(f.x2 || 0), r2(f.y2 || 0)]),
                ev: this.netEv.splice(0)
            };
            send({ type: 'xg_snap', s: JSON.stringify(s) });
        },
        // ほかの人の画面: host から来たようすを入れる（敵は前の場所から次の場所へなめらかに動かす）
        applySnap(s) {
            const st = this.st; if (!st) return;
            this.lastSnap = performance.now();
            const prevW = st.wave, prevWa = st.waveActive;
            if (s.l < st.lives) { st.castleFlash = 0.35; st.shake = Math.max(st.shake, 0.25); }
            st.wave = s.w; st.lives = s.l; st.maxLives = s.ml; st.waveActive = !!s.wa; st.auto = s.au; st.stopT = s.so; st.kills = s.k;
            st.pm = s.pm; st.pcd = s.cd.map(c => ({ thunder: c[0], repair: c[1], stop: c[2] })); st.spawnQ = new Array(s.q).fill(null);
            const old = new Map(st.towers.map(t => [t.x + ',' + t.y, t]));
            st.towers = s.tw.map(([key, x, y, lv, , hp, mh, o, spent, hit]) => {
                let t = old.get(x + ',' + y);
                if (!t || t.key !== key) t = { key, x, y, placed: st.time, cd: 0, recoil: 0, haste: 0, power: 0, hitT: 0 };
                Object.assign(t, { spec: this.specFor(o, key), lv, hp, maxHp: mh, o, spent });
                if (hit) t.hitT = 0.1;
                return t;
            });
            if (st.sel) st.sel = st.towers.find(t => t.x === st.sel.x && t.y === st.sel.y) || null;
            const now = performance.now(), em = new Map(st.enemies.map(e => [e.id, e])), seen = new Set();
            st.enemies = s.en.map(([id, t, x, y, hp, max, dir, fl, el, sk, sm]) => {
                seen.add(id);
                let e = em.get(id);
                if (!e) e = { id, t, x, y, px: x, py: y, anim: Math.random() * 6 }; else { e.px = e.x; e.py = e.y; }
                Object.assign(e, { tx: x, ty: y, lt: now, hp, max, dir, el: ELEM[el] ? el : 'fire', slowT: fl & 1 ? 1 : 0, stunT: fl & 2 ? 1 : 0, ghostT: fl & 8 ? 1 : 0, dashT: fl & 16 ? 1 : 0, sk: sk ? String(sk).split(',') : null });
                e.smash = Array.isArray(sm) ? { tw: st.towers.find(q => q.x === sm[0] && q.y === sm[1]) || null } : null;
                if (fl & 4) e.hitT = 0.08;
                return e;
            });
            for (const [id, e] of em) if (!seen.has(id)) this.burst(e.x, e.y, e.t === 'boss' ? '#ff5f6d' : ELEM[e.el || 'fire'].col, e.t === 'boss' ? 30 : 8);
            st.shots = s.sh.map(a => a[0] ? { shell: true, x0: a[1], y0: a[2], x1: a[3], y1: a[4], t: a[5], dur: a[6], sp: { el: ELEM[a[7]] ? a[7] : 'none' }, spin: 0 } : { x: a[1], y: a[2], ang: a[3], sp: { el: ELEM[a[4]] ? a[4] : 'none' } });
            st.fx = s.fx.map(a => a[0] === 'b' ? { bolt: true, x: a[1], y: a[2], t: a[3], max: a[4] } : { line: a[0] === 'l', boom: a[0] === 'o', x: a[1], y: a[2], r: a[3], t: a[4], max: a[5], c: a[6], x2: a[7], y2: a[8] });
            for (const ev of s.ev || []) { if (ev[0] === 'B') this.banner(ev[1]); else if (ev[0] === 'F') this.float(ev[1], ev[2], ev[3], ev[4]); else if (ev[0] === 'S') snd(ev[1], { gap: 40 }); }
            if (prevWa && !st.waveActive && st.wave > 0) { this.addCoins(waveCoins(st.wave, st.mult)); if (window.Meta) Meta.emit('king', 'wave', { wave: st.wave }); }
            if (s.w !== prevW) this.renderNext();
            if (st.sel && (this._selT = (this._selT || 0) + 1) % 3 === 0) this.renderPanel();
        },
        mirrorTick(dt) {
            const st = this.st, now = performance.now();
            st.time += dt;
            for (const e of st.enemies) { const f = Math.min(1, (now - e.lt) / 110); e.x = e.px + (e.tx - e.px) * f; e.y = e.py + (e.ty - e.py) * f; if (!(st.stopT > 0)) e.anim += dt * 6; if (e.hitT > 0) e.hitT -= dt; }
            for (const s of st.shots) if (s.shell) s.t = Math.min(s.dur, s.t + dt);
            for (const f of st.fx) f.t -= dt; st.fx = st.fx.filter(f => f.t > 0);
            for (const t of st.towers) if (t.hitT > 0) t.hitT -= dt;
            for (const c of st.pcd || []) for (const k in c) c[k] = Math.max(0, c[k] - dt);
            for (const p of st.parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 3 * dt; p.life -= dt; } st.parts = st.parts.filter(p => p.life > 0);
            for (const n of st.nums) { n.y -= dt * 0.8; n.life -= dt; } st.nums = st.nums.filter(n => n.life > 0);
            if (st.shake > 0) st.shake -= dt; if (st.castleFlash > 0) st.castleFlash -= dt;
        },
        // host: ほかの人の操作を、その人のマナ・ユニットで行う
        remoteCmd(seat, c) {
            const st = this.st;
            if (!st || st.over || !this.specsBy[seat] || seat === this.net.seat || typeof c !== 'object' || !c) return;
            const keep = { me: st.me, specs: this.specs, pick: st.pick, aiming: st.aiming, sel: st.sel };
            remote = true; st.me = seat; this.specs = this.specsBy[seat];
            try {
                const ix = Number.isInteger(c.x) && Number.isInteger(c.y), t = ix ? st.towers.find(q => q.x === c.x && q.y === c.y) : null;
                if (c.a === 'place' && ix && this.specs[c.k]) { st.pick = c.k; st.aiming = null; this.clickCell(c.x + 0.5, c.y + 0.5); }
                else if (c.a === 'up' && t) this.upgrade(t);
                else if (c.a === 'sell' && t) this.sell(t);
                else if (c.a === 'wave') this.nextWave(true);
                else if (c.a === 'skill') {
                    const sk = SKILLS.find(s => s.id === c.id);
                    if (sk && sk.id === 'thunder') { if (!(st.skillCd.thunder > 0) && isFinite(c.x) && isFinite(c.y)) { st.aiming = 'thunder'; st.pick = null; this.clickCell(+c.x, +c.y); } }
                    else if (sk) this.useSkill(sk);
                }
            } catch (e) {}
            remote = false; st.me = keep.me; this.specs = keep.specs; st.pick = keep.pick; st.aiming = keep.aiming;
            st.sel = keep.sel && st.towers.includes(keep.sel) ? keep.sel : null;
            this.renderPanel(); this.renderBar(); this.renderSkills();
        },
        // ⚔ 対戦: 送られてきた敵（送った人のウェーブの強さ）
        receive(n, w, from) {
            const st = this.st; if (!st || st.over || !st.sendQ) return;
            const types = ['normal', 'fast', 'swarm', 'tank', 'crow', 'healer'], kinds = Math.min(types.length, 2 + Math.floor(w / 5));
            const base = (20 * Math.pow(1.16, w - 1) + w * 6) * st.D.hp * 0.9, P = st.map.els;
            for (let i = 0; i < n; i++) { const t = types[i % kinds]; st.sendQ.push({ t, hp: base * ENEMY[t].hp, el: P[Math.floor(Math.random() * P.length)] }); }
            this.banner(`⚔ ${this.net.names[from] || '相手'} から敵が ${n}体 来る！`); snd('boss', { gap: 0 }); st.shake = 0.3;
        },
        netOver() {
            const st = this.st, N = this.net;
            if (N.mode === 'coop') { if (N.host) { send({ type: 'xg_over', wave: st.wave, kills: st.kills }); this.coopOver({ wave: st.wave, kills: st.kills }); } } // サーバーの返事を待たずに結果を出す（切れていても固まらない）
            else { send({ type: 'xg_dead' }); this.dialog('🏰 城が落とされた…', `ウェーブ ${st.wave} まで守りました。
ほかの人の結果を待っています…`, [['ぬける', () => { this.leaveNet(); this.toSetup(); }]]); }
        },
        netBack() { return [['部屋の一覧へ', () => { this.leaveNet(); this.close(); if (window.RoomsUI) RoomsUI.openFor('king'); }], ['キングへ', () => { this.leaveNet(); this.toSetup(); }]]; },
        coopOver(d) {
            const N = this.net, st = this.st; if (!N || !st || N.shown) return; N.shown = true;
            try { if (window.SoundManager) SoundManager.sfx('ui', d.hostLeft ? 'error' : 'lose', { gap: 0 }); } catch (e) {}
            this.dialog(d.hostLeft ? '部屋を作った人がぬけました' : '🏰 城が落とされた…', d.hostLeft ? 'ここで終わりです。' : `みんなで ウェーブ ${d.wave} まで守りました！
たおした敵: ${d.kills}体
👑 もらったコイン: ${st.earned}`, this.netBack());
        },
        leaveNet() {
            if (!this.net) return;
            this.netWatchStop(); try { sessionStorage.removeItem('inamu_td_rejoin'); } catch (e) {}
            if (!this.net.ended) send({ type: 'xg_leave' });
            this.net = null; sndHook = null; remote = false;
            if (this.el.net) this.el.net.hidden = true;
        },
        renderNet() {
            const N = this.net, st = this.st, box = this.el.net; if (!N || !st || !box) return;
            box.innerHTML = '';
            N.names.forEach((nm, i) => {
                const d = document.createElement('span'); d.className = 'td-net-p' + (i === N.seat ? ' me' : '') + (N.away[i] ? ' away' : '');
                if (N.mode === 'coop') d.textContent = `${i === N.seat ? '👤' : '👥'} ${nm}${i === N.seat ? '（あなた）' : ''}　💧${Math.floor((st.pm || [])[i] || 0)}${N.left && N.left[i] ? '（ぬけた）' : N.away[i] ? '　📡' : ''}`;
                else { const o = i === N.seat ? { wave: st.wave, lives: Math.max(0, st.lives), max: st.maxLives } : (N.opp[i] || {}); const ko = N.alive[i] === false; d.classList.toggle('ko', ko); d.textContent = `${i === N.seat ? '👤' : '⚔'} ${nm}${i === N.seat ? '（あなた）' : ''}　${ko ? '💀 KO' : `❤ ${o.lives ?? '-'}/${o.max ?? '-'}・ウェーブ ${o.wave ?? 0}`}`; }
                box.appendChild(d);
            });
        },
        onServer(d) {
            if (d.game !== 'king') return;
            const N = this.net;
            switch (d.type) {
                case 'xg_start':
                    if (!this.el.root) this.init();
                    if (window.Lobby) { Lobby.started(); }
                    if (window.closeOtherGames) closeOtherGames(this);
                    if (this.net) this.leaveNet();
                    this.el.root.hidden = false;
                    this.mapIdx = Math.max(0, Math.min(MAPS.length - 1, d.map | 0)); // 部屋では、どのマップも遊べる
                    this.specsBy = {}; this.gupsBy = {};
                    this.net = { mode: d.mode === 'vs' ? 'vs' : 'coop', seat: d.seat, host: d.seat === d.host, names: d.names, opp: {}, alive: d.names.map(() => true), left: {}, away: {}, hostSeat: d.host, room: d.room, key: d.key, lost: 0, ended: false };
                    try { sessionStorage.setItem('inamu_td_rejoin', JSON.stringify({ room: d.room, key: d.key, seat: d.seat, at: Date.now() })); } catch (e) {}
                    this.start();
                    break;
                case 'xg_hello': if (N && d.prof && Array.isArray(d.prof.deck)) { const p = d.prof; (this.gupsBy = this.gupsBy || {})[d.seat] = p.gups || {}; this.specsBy[d.seat] = Object.fromEntries(p.deck.filter(k => typeof k === 'string' && UNITS[k]).slice(0, DECK_MAX).map(k => [k, upgradedSpec(k, (p.ulv || {})[k] || 0, p.gups || {})])); if (d.seat === N.seat) this.specsBy[d.seat] = this.specs; } break;
                case 'xg_cmd': if (N && N.mode === 'coop' && N.host) this.remoteCmd(d.seat, d.cmd); break;
                case 'xg_snap': if (this.isMirror() && this.st) { try { this.applySnap(JSON.parse(d.s)); } catch (e) {} } break;
                case 'xg_state': if (N) { N.opp[d.seat] = { wave: d.wave, lives: d.lives, max: d.max, kills: d.kills }; } break;
                case 'xg_garbage': if (N && N.mode === 'vs') this.receive(d.n, d.wave, d.from); break;
                case 'xg_sent': if (N && d.to !== N.seat) this.say(`⚔ ${N.names[d.from]} → ${N.names[d.to]} に敵 ${d.n}体`); break;
                case 'xg_ko': if (N) { N.alive[d.seat] = false; if (d.seat !== N.seat) this.banner(`💥 ${N.names[d.seat]} の城が落ちた！`); this.renderNet(); } break;
                case 'xg_away': if (N && d.seat !== N.seat) { N.away[d.seat] = true; this.say(`📡 ${N.names[d.seat]} の通信が切れました。もどるのを待っています`); this.renderNet(); } break;
                case 'xg_back': if (N && this.st) {
                    delete N.away[d.seat]; delete N.left[d.seat]; this.hello();
                    if (d.seat !== N.seat) { this.say(`📡 ${N.names[d.seat]} がもどりました`); this.renderNet(); break; }
                    N.lost = 0; this.lastSnap = performance.now(); this.say('📡 もどりました');
                    if (this.st.over && !this.isMirror()) send(N.mode === 'coop' ? { type: 'xg_over', wave: this.st.wave, kills: this.st.kills } : { type: 'xg_dead' }); // 切れている間に終わっていた
                    this.renderNet();
                } break;
                case 'xg_nojoin': if (N && this.st && !N.ended) {
                    N.ended = true; N.lost = 0; this.netWatchStop(); if (N.shown) break;
                    if (N.mode === 'coop' && N.host && !this.st.over) this.dialog('📡 部屋にもどれませんでした', '1人で続けることもできます。', [['1人で続ける', () => {}]].concat(this.netBack()));
                    else { this.st.over = true; this.dialog('📡 部屋にもどれませんでした', `ウェーブ ${this.st.wave} まで守りました。\n👑 もらったコイン: ${this.st.earned}`, this.netBack()); }
                } break;
                case 'xg_left': if (N) { delete N.away[d.seat]; N.left[d.seat] = true; this.say(`🚪 ${N.names[d.seat]} がぬけました（塔はそのまま）`); this.renderNet(); } break;
                case 'xg_end': {
                    if (!N || !this.st) return;
                    N.ended = true; this.st.over = true;
                    N.lost = 0; this.netWatchStop(); const st = this.st, back = this.netBack();
                    if (d.coop) this.coopOver(d);
                    else {
                        const win = d.winner === N.seat;
                        try { if (window.SoundManager) SoundManager.sfx('ui', win ? 'win' : 'lose', { gap: 0 }); } catch (e) {}
                        if (win) this.addCoins(Math.round(50 * st.mult * 1.2));
                        this.dialog(win ? '🏆 あなたの勝ち！' : d.winner >= 0 ? `🏆 ${N.names[d.winner]} の勝ち` : '引き分け', `ウェーブ ${st.wave}・たおした敵 ${st.kills}体${win ? `
👑 勝ったボーナス +${Math.round(50 * st.mult)}` : ''}`, back);
                    }
                    break;
                }
            }
        }
    });
    TD.ACH_LIST = ACH;
    TD.allUnitKeys = () => unitKeys(); // 🛠 デバッグ用
    TD.DATA = { GUPS, XUPS, AWAKE, AWAKE_X, UNIT_MAX, unitCost, gupCost, MAPS, UNITS, ELEM, ENEMY, TUNE, elMul, towerSpec, upgradedSpec, BOSS_SK, bossSkills }; // 🛠 テスト・バランス調べ用
    // 🎨 スキンの見本（skins.js）: 左に標準・右にスキン（f: コマ）
    TD.skinPreview = (c, key, f) => {
        const x = c.getContext('2d'), it = window.Skins && Skins.CAT.king.items.find(i => i.id === key); if (!it) return;
        x.clearRect(0, 0, c.width, c.height);
        x.globalAlpha = 0.55; x.drawImage(unitSprite(key), 8, 10, 40, 40); x.globalAlpha = 1;
        x.fillStyle = '#8a93a8'; x.font = 'bold 16px "DotGothic16", sans-serif'; x.textAlign = 'center'; x.fillText('→', 60, 36);
        x.drawImage(unitSkinSprite(key, f || 0, it.d), 74, 2, 56, 56);
    };
    TD.skinChanged = () => { for (const k in IMG) if (k.includes(':')) delete IMG[k]; }; // 図鑑の絵を作り直す
    window.TowerDefense = TD;
})();
