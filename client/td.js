// =====================================================================
// 🏰 キングディフェンス（タワーディフェンス）: いなむーのユニットで、王様の城をかかし軍団から守る
//   稲 = 撃つ塔（8方向・広がる・追いかける・連射・レーザー・毒・氷・狙撃）／コーラ = 放物線で飛んで爆発
//   ソーダ = まわりの塔を強くする／盾 = 道の上に置いて敵を足止め（空を飛ぶカラスは止まらない）
//   同じユニットを重ねると合成（Lv5まで）、Lv5は「覚醒」してシークレットキメラの塔になる
//   王様のスキル: ⚡ 雷（タップした場所）・💚 城の修理・⏸ 時間停止
//   マップ5つ × 難しさ5つ。30ウェーブ守るとクリア（残りの城のHPで★1〜3）。実績12個
//   👑 コイン（ウェーブ・クリアでもらう。難しさとステージで増える）→ 🎰 ガチャでユニットをアンロック（持っていたら 🧩かけら）
//   📖 図鑑・🃏 デッキ（6体まで）・⬆ 強化（全体とユニットごと）。保存は inamu_td_save
//   🌐 部屋（2026-11-28）: 🤝 協力（部屋を作った人＝host の画面でゲームを動かし、ほかの人は操作を送ってようすを受け取る。
//      マナとスキルは1人ずつ・敵は人数で強くなる）／⚔ 対戦（それぞれのマップで守り、ウェーブを守ると相手に敵を送る。最後に残った人の勝ち）
//      サーバーは server/extra-games-server.js（game: 'king'）。this.net に部屋の情報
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
        snow: { g1: '#e8f1f8', g2: '#dce8f2', p1: '#a9b8c8', p2: '#9eadbd', edge: '#7d8b99', deco: ['#9fd3ff', '#ffffff', '#c8e6ff'] }
    };
    const MAPS = [
        { name: '草原の道', theme: 'grass', path: [[-1, 1], [3, 1], [3, 6], [7, 6], [7, 2], [11, 2], [11, 7], [16, 7]] },
        { name: '川ぞいの村', theme: 'river', path: [[-1, 4], [2, 4], [2, 1], [6, 1], [6, 7], [10, 7], [10, 1], [13, 1], [13, 5], [16, 5]] },
        { name: '月夜のうずまき', theme: 'night', path: [[-1, 0], [14, 0], [14, 8], [1, 8], [1, 2], [12, 2], [12, 6], [4, 6], [4, 4], [9, 4]] },
        { name: '砂漠のジグザグ', theme: 'desert', path: [[-1, 7], [2, 7], [2, 1], [5, 1], [5, 7], [8, 7], [8, 1], [11, 1], [11, 7], [14, 7], [14, 3], [16, 3]] },
        { name: '雪山の近道', theme: 'snow', path: [[-1, 2], [9, 2], [9, 5], [4, 5], [4, 8], [16, 8]] }
    ];
    const DIFFS = [
        { name: 'かんたん', hp: 0.72, mana: 110, lives: 25, reward: 1.15 },
        { name: 'ふつう', hp: 1, mana: 85, lives: 20, reward: 1 },
        { name: 'むずかしい', hp: 1.45, mana: 75, lives: 15, reward: 0.95 },
        { name: '鬼', hp: 2.0, mana: 70, lives: 10, reward: 0.9 },
        { name: 'とてもかんたん', hp: 0.55, mana: 130, lives: 30, reward: 1.25 }
    ];
    const DIFF_ORDER = [4, 0, 1, 2, 3]; // 画面に並べる順
    const ENEMY = {
        normal: { name: 'かかし兵', hp: 1, speed: 1.0, armor: 0, reward: 2, size: 0.66 },
        fast: { name: '走りかかし', hp: 0.55, speed: 1.9, armor: 0, reward: 2, size: 0.58 },
        tank: { name: '鉄かかし', hp: 2.8, speed: 0.58, armor: 3, reward: 5, size: 0.78 },
        swarm: { name: 'ミニかかし', hp: 0.3, speed: 1.35, armor: 0, reward: 1, size: 0.44 },
        crow: { name: 'カラス', hp: 0.7, speed: 1.55, armor: 0, reward: 3, size: 0.6, fly: true },
        healer: { name: '癒しかかし', hp: 1.3, speed: 0.85, armor: 1, reward: 4, size: 0.66, heal: true },
        boss: { name: 'かかし大王', hp: 18, speed: 0.46, armor: 6, reward: 70, size: 1.15, lives: 5 }
    };
    const SKILLS = [
        { id: 'thunder', icon: '⚡', name: '雷', cd: 25, desc: 'タップした場所に雷。まわりの敵に大ダメージ、少し止める' },
        { id: 'repair', icon: '💚', name: '城の修理', cd: 50, desc: '城のHPを5回復' },
        { id: 'stop', icon: '⏸', name: '時間停止', cd: 45, desc: '4秒間、敵が全部止まる' }
    ];
    const ACH = [
        { id: 'first_wave', name: 'はじめての防衛', desc: 'ウェーブ1を守る' },
        { id: 'wave10', name: '城の守り手', desc: 'ウェーブ10まで守る' },
        { id: 'boss1', name: '大王たおし', desc: 'かかし大王をたおす' },
        { id: 'clear', name: 'キングの盾', desc: 'どこかのマップをクリア（30ウェーブ）' },
        { id: 'star3', name: '完ぺきな守り', desc: '★3でクリア' },
        { id: 'hard', name: '鉄壁の王国', desc: 'むずかしいでクリア' },
        { id: 'all_maps', name: '全土平定', desc: '5つのマップを全部クリア' },
        { id: 'awaken', name: '目覚めの時', desc: '塔を覚醒させる' },
        { id: 'max5', name: '最強の布陣', desc: 'Lv5の塔を5つ同時に置く' },
        { id: 'thunder10', name: '天の怒り', desc: '1回の雷で8体以上たおす' },
        { id: 'wave50', name: '終わらない防衛', desc: 'ウェーブ50まで守る' },
        { id: 'rich', name: '王国の金庫', desc: '💧マナを1000ためる' },
        // 🏅 2026-11-29 に20こ追加。test(記録, Meta の記録) が true になったら取れる（checkAch）。tier は★の数
        { id: 'waves100', name: '百の防衛', desc: '合わせて100ウェーブ守る', tier: 1, test: (s, G) => (G.waves || 0) >= 100 },
        { id: 'waves1000', name: '千の防衛', desc: '合わせて1000ウェーブ守る', tier: 3, test: (s, G) => (G.waves || 0) >= 1000 },
        { id: 'waves5000', name: '永遠の守り', desc: '合わせて5000ウェーブ守る', tier: 4, test: (s, G) => (G.waves || 0) >= 5000 },
        { id: 'clears5', name: '五つの勝利', desc: 'ステージを合わせて5回クリア', tier: 2, test: (s, G) => (G.clears || 0) >= 5 },
        { id: 'clears30', name: '歴戦の王', desc: 'ステージを合わせて30回クリア', tier: 3, test: (s, G) => (G.clears || 0) >= 30 },
        { id: 'bosses10', name: '大王の天敵', desc: 'かかし大王を10回たおす', tier: 2, test: s => (s.bosses || 0) >= 10 },
        { id: 'bosses50', name: '大王狩り', desc: 'かかし大王を50回たおす', tier: 3, test: s => (s.bosses || 0) >= 50 },
        { id: 'best75', name: '果てしない防衛', desc: 'ウェーブ75まで守る', tier: 3, test: s => Object.values(s.maps || {}).some(r => (r.best || 0) >= 75) },
        { id: 'best100', name: '百のウェーブ', desc: 'ウェーブ100まで守る', tier: 4, test: s => Object.values(s.maps || {}).some(r => (r.best || 0) >= 100) },
        { id: 'star3x5', name: '完ぺきな王国', desc: '★3のステージを5つ', tier: 3, test: s => Object.values(s.maps || {}).filter(r => r.stars >= 3).length >= 5 },
        { id: 'star3all', name: '全ステージ★3', desc: '25ステージ全部を★3', tier: 4, test: s => MAPS.every((m, i) => DIFFS.every((d, j) => ((s.maps || {})[i + ':' + j] || {}).stars >= 3)) },
        { id: 'oni', name: '鬼の王', desc: '「鬼」でクリア', tier: 3, test: s => MAPS.some((m, i) => ((s.maps || {})[i + ':3'] || {}).stars) },
        { id: 'oniall', name: '鬼の国の王', desc: '5つのマップを全部「鬼」でクリア', tier: 4, test: s => MAPS.every((m, i) => ((s.maps || {})[i + ':3'] || {}).stars) },
        { id: 'pulls50', name: 'ガチャ好き', desc: 'ガチャを合わせて50回', tier: 2, test: s => (s.pulls || 0) >= 50 },
        { id: 'pulls300', name: 'ガチャの王', desc: 'ガチャを合わせて300回', tier: 3, test: s => (s.pulls || 0) >= 300 },
        { id: 'allunits', name: '全員集合', desc: 'ユニットを全部仲間にする（シークレット以外）', tier: 3, test: s => unitKeys().length > 0 && unitKeys().every(k => (s.units || {})[k]) },
        { id: 'secret1', name: 'ひみつの仲間', desc: 'シークレットのユニットを仲間にする', tier: 2, test: s => secretKeys().some(k => (s.units || {})[k]) },
        { id: 'secret5', name: 'ひみつの軍団', desc: 'シークレットのユニットを5体仲間にする', tier: 4, test: s => secretKeys().filter(k => (s.units || {})[k]).length >= 5 },
        { id: 'coins10k', name: '王国の宝物庫', desc: '👑コインを10000ためる', tier: 2, test: s => (s.coins || 0) >= 10000 },
        { id: 'unitmax', name: '最強のしもべ', desc: 'ユニットを1体 Lv10 にする', tier: 3, test: s => Object.values(s.units || {}).some(u => (u.lv || 0) >= 10) }
    ];

    // ---------------- ドット絵（キャンバスで描いて覚える） ----------------
    const SPR = {};
    function px(x, c, X, Y, w, h) { x.fillStyle = c; x.fillRect(X, Y, w || 1, h || 1); }
    function enemySprite(type, frame) {
        const key = type + frame;
        if (SPR[key]) return SPR[key];
        const c = document.createElement('canvas'); c.width = 16; c.height = 16;
        const x = c.getContext('2d');
        const leg = frame ? 1 : -1;
        if (type === 'crow') {
            px(x, '#1b1b24', 5, 6, 6, 4); px(x, '#1b1b24', 10, 5, 3, 3); px(x, '#f2c94c', 13, 6, 2, 1); px(x, '#ffffff', 11, 6); px(x, '#000', 12, 6);
            if (frame) { px(x, '#2a2a38', 1, 3, 5, 2); px(x, '#2a2a38', 3, 5, 3, 1); } else { px(x, '#2a2a38', 1, 9, 5, 2); px(x, '#2a2a38', 3, 8, 3, 1); }
            px(x, '#f2c94c', 7, 10, 1, 2); px(x, '#f2c94c', 9, 10, 1, 2);
        } else {
            const shirt = { normal: '#3d7bd9', fast: '#2fb5a0', tank: '#7f8a99', swarm: '#c47a2c', healer: '#4caf50', boss: '#b0303a' }[type];
            const hat = { normal: '#a8742c', fast: '#2b6cb0', tank: '#5b6470', swarm: '#8b5a2b', healer: '#e8e8e8', boss: '#f2c94c' }[type];
            px(x, '#6b4a2a', 7, 11, 1, 4); px(x, '#6b4a2a', 7 + leg, 13, 1, 2);
            px(x, '#7a5530', 2, 7, 12, 1);
            px(x, '#e8d39a', 1, 6, 1, 3); px(x, '#e8d39a', 14, 6, 1, 3);
            px(x, shirt, 5, 7, 6, 5); px(x, 'rgba(0,0,0,0.25)', 5, 11, 6, 1);
            if (type === 'tank') { px(x, '#c4ccd6', 5, 8, 6, 1); px(x, '#c4ccd6', 7, 7, 2, 5); }
            if (type === 'healer') { px(x, '#ffffff', 7, 8, 2, 3); px(x, '#ffffff', 6, 9, 4, 1); }
            if (type === 'fast') { px(x, '#e74c3c', 4, 6, 8, 1); px(x, '#e74c3c', 11, 6 + (frame ? 0 : 1), 3, 1); }
            px(x, '#e8d39a', 5, 2, 6, 5); px(x, '#c9b075', 5, 6, 6, 1);
            px(x, '#2b2b2b', 6, 4); px(x, '#2b2b2b', 9, 4); px(x, '#8a5a3a', 7, 5, 2, 1);
            if (type === 'boss') { px(x, hat, 5, 0, 6, 2); px(x, hat, 5, 0, 1, 1); px(x, '#e74c3c', 7, 0); px(x, '#3498db', 9, 0); px(x, '#8e1b25', 3, 7, 2, 6); px(x, '#8e1b25', 11, 7, 2, 6); }
            else { px(x, hat, 4, 1, 8, 1); px(x, hat, 6, 0, 4, 1); }
        }
        SPR[key] = c;
        return c;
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

    // ---------------- ユニット → 塔 ----------------
    // ---------------- ✨ シークレット（🌟スターのガチャで仲間になる。キーは 'S_' + SECRET_CHIMERAS のキー） ----------------
    const isSecret = k => typeof k === 'string' && k.startsWith('S_');
    const secretOf = k => (typeof SECRET_CHIMERAS !== 'undefined' && SECRET_CHIMERAS[k.slice(2)]) || null;
    const secretKeys = () => typeof SECRET_CHIMERAS !== 'undefined' ? Object.keys(SECRET_CHIMERAS).map(k => 'S_' + k) : [];
    function assetOf(k) { if (typeof ASSETS === 'undefined') return null; if (isSecret(k)) { const c = secretOf(k); return c ? ASSETS[c.id] : null; } return ASSETS[k] || null; }
    function secretSpec(key) {
        const c = secretOf(key) || {};
        const p = c.power || 16, f = (c.fireTypes || []).concat(c.actions || []).join(',');
        const base = { key, name: c.displayName || key, cost: Math.round(45 + p * 1.5), kind: 'shoot', range: 3.6, dmg: p * 2.4, cd: Math.max(0.35, (c.cooldown || 1) * 0.8), splash: 0, sound: 'laser', secret: true, desc: 'シークレット: ' + String(c.desc || '').replace(/^【[^】]*】/, '').slice(0, 60) };
        if (/laser|pierce|beam/.test(f)) return { ...base, kind: 'laser', range: 5, dmg: p * 2.8, cd: Math.max(0.8, base.cd * 1.6) };
        if (/megaton|blackhole|charge|meteor|bomb/.test(f)) return { ...base, kind: 'shell', range: 4.2, dmg: p * 3, cd: Math.max(1.2, base.cd * 2), splash: 1.5, sound: 'launch', slow: /blackhole/.test(f) ? 0.6 : 0 };
        if (/frost|ice/.test(f)) return { ...base, kind: 'pulse', range: 2.6, dmg: p * 2, slow: 0.5, sound: 'frost' };
        if (/8dir|circle|spread/.test(f)) return { ...base, kind: 'pulse', range: 2.4, dmg: p * 2.2 };
        if (/poison/.test(f)) return { ...base, splash: 1.2, poison: p * 2 };
        if (/burst|rapid|bounce/.test(f)) return { ...base, burst: 3, dmg: p * 1.6, chain: /bounce/.test(f) ? 2 : 0 };
        if (/homing|snipe/.test(f)) return { ...base, range: 6, strong: true, dmg: p * 3.2, cd: Math.max(0.8, base.cd * 1.5) };
        return base;
    }
    function towerSpec(key) {
        if (isSecret(key)) return secretSpec(key);
        const U = (typeof UNIT_TYPES !== 'undefined' && UNIT_TYPES[key]) || {};
        const p = U.power || 10, cost = Math.round((U.cost || 8) * 3);
        const base = { key, name: U.name || key, cost, kind: 'shoot', range: 3, dmg: p, cd: 1.2, splash: 0, sound: 'rice' };
        if (U.type === 'rice' && U.fireType === 'none') return { ...base, kind: 'block', hp: Math.round((U.hp || 100) * 1.6), regen: U.special === 'wood_regen' ? 4 : 0, reflect: U.special === 'iron_reflect' ? 0.3 : 0, absorb: U.special === 'aura_absorb' ? 1 : 0, range: 0, desc: '道の上に置く。敵が止まって攻撃してくる（カラスは止まらない）' };
        if (U.type === 'rice') {
            const a = U.action, f = U.fireType;
            if (a === 'sniper') return { ...base, range: 7, dmg: p * 3, cd: 2.4, strong: true, desc: '遠くの一番強い敵を撃ちぬく' };
            if (a === 'laser') return { ...base, kind: 'laser', range: 4.5, dmg: p * 1.5, cd: 2.0, sound: 'laser', desc: '一直線にまとめて貫くレーザー' };
            if (a === 'homing') return { ...base, range: 3.6, dmg: p * 1.3, cd: 0.9, desc: '追いかける米粒' };
            if (a === 'poison') return { ...base, range: 3, dmg: p * 0.6, cd: 1.8, splash: 1.0, poison: p * 1.4, desc: '当たったまわりに毒の霧（3秒）' };
            if (a === 'frost') return { ...base, kind: 'pulse', range: 2.1, dmg: p, cd: 1.6, slow: 0.45, sound: 'frost', desc: 'まわり全部に冷気。敵がおそくなる' };
            if (f === '8dir') return { ...base, kind: 'pulse', range: 2.0, dmg: p * 1.6, cd: 1.4, desc: 'まわり8方向に米粒' };
            if (f === 'circle6') return { ...base, range: 3, dmg: p * 1.5, cd: 1.6, splash: 1.0, desc: '当たったまわりにも当たる' };
            if (f === 'burst') return { ...base, range: 3, dmg: p * 1.5, cd: 1.1, burst: 3, desc: '3連射' };
            return { ...base, desc: '米粒を撃つ' };
        }
        if (U.type === 'cola') {
            const a = U.action;
            const c = { ...base, kind: 'shell', range: 3.8, dmg: p * 1.2, cd: 2.2, splash: 0.9, sound: 'launch', desc: '放物線で飛んで爆発（空の敵には当たらない）' };
            if (a === 'megaton') return { ...c, dmg: p * 1.7, cd: 3.6, splash: 1.6, desc: '大爆発（空の敵には当たらない）' };
            if (a === 'blackhole') return { ...c, dmg: p * 0.8, slow: 0.7, splash: 1.3, desc: '吸いこんでおそくする' };
            if (a === 'geyser') return { ...c, push: 0.8, desc: '敵を道の後ろへ押しもどす' };
            if (a === 'charge') return { ...c, dmg: p * 2.2, cd: 3.2, desc: 'ためて強い一発' };
            if (a === 'zero') return { ...c, dmg: p * 1.0, cd: 1.1, splash: 0.6, desc: '軽くて速い' };
            if (a === 'bounce') return { ...c, kind: 'shoot', chain: 3, desc: '3体にはねる（空の敵にも当たる）' };
            if (a === 'split' || a === 'spread') return { ...c, burst: 3, dmg: p * 0.8, desc: '3つに分かれて飛ぶ' };
            if (a === 'pierce') return { ...c, kind: 'laser', dmg: p * 1.3, sound: 'laser', desc: '一直線に貫く' };
            return c;
        }
        if (U.type === 'soda') {
            const s = U.special;
            return { ...base, kind: 'aura', range: 1.6, dmg: 0, cd: 999, haste: s === 'breeze_haste' ? 0.3 : s === 'ocean_heal' ? 0.2 : 0, power: s === 'quelle_bubble' ? 0.3 : s === 'ocean_heal' ? 0.2 : 0, mana: s === 'ocean_heal' ? 1 : 0, desc: 'まわりの塔を強くする' + (s === 'ocean_heal' ? '・マナが増える' : '') };
        }
        return base;
    }
    // 覚醒したときの見た目（ユニットごとに決まったシークレットキメラ）
    function awakenSprite(key) {
        const list = typeof SECRET_CHIMERAS !== 'undefined' ? Object.values(SECRET_CHIMERAS) : [];
        if (!list.length) return null;
        let h = 0; for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
        const c = list[h % list.length];
        return { sprite: typeof ASSETS !== 'undefined' ? ASSETS[c.id] : null, name: c.name };
    }
    function pathCellsOf(map) {
        const cells = new Set();
        for (let i = 0; i < map.path.length - 1; i++) {
            const [x0, y0] = map.path[i], [x1, y1] = map.path[i + 1];
            const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
            for (let k = 0; k <= n; k++) { const xx = x0 + Math.sign(x1 - x0) * k, yy = y0 + Math.sign(y1 - y0) * k; if (xx >= 0 && xx < GW && yy >= 0 && yy < GH) cells.add(xx + ',' + yy); }
        }
        return cells;
    }
    function bar(x, px0, py0, w, f, col) { x.fillStyle = 'rgba(0,0,0,0.65)'; x.fillRect(px0, py0, w, 5); x.fillStyle = col; x.fillRect(px0 + 1, py0 + 1, Math.max(0, Math.min(1, f)) * (w - 2), 3); }
    const err = () => { if (remote) return; try { SoundManager.sfx('ui', 'error'); } catch (e) {} };

    // ---------------- 👑 コイン・ガチャ・図鑑・デッキ・強化（この端末に保存） ----------------
    const STARTERS = ['RICE_BASIC', 'RICE_SPREAD', 'RICE_SHIELD_WOOD', 'COLA_STRAIGHT', 'SODA_SMALL'];
    const DECK_MAX = 6, UNIT_MAX = 10;
    const GACHA_COST = 100, GACHA10_COST = 900;
    const RARITY = [null,
        { name: 'ノーマル', star: '★', col: '#b8c4dc', rate: 0.7, shards: 1 },
        { name: 'レア', star: '★★', col: '#5fd8ff', rate: 0.25, shards: 2 },
        { name: '激レア', star: '★★★', col: '#ffd700', rate: 0.05, shards: 3 },
        { name: 'シークレット', star: '✦', col: '#ff9ff3', rate: 0, shards: 3 }];
    const SECRET_COST = 50, SECRET10_COST = 450;
    const DIFF_MULT = { 4: 0.6, 0: 1, 1: 1.5, 2: 2.2, 3: 3 };
    const DIFF_COL = { 4: '#7bed9f', 0: '#2ecc71', 1: '#f6e05e', 2: '#ff9f43', 3: '#ff4d6d' };
    const STAGE_MULT = [1, 1.25, 1.5, 1.75, 2];
    const GUPS = [
        { id: 'atk', icon: '⚔', name: '攻撃', desc: '全部の塔の攻撃（盾はHP）', max: 20, base: 120, fmt: l => `+${l * 5}%` },
        { id: 'spd', icon: '⚡', name: '攻撃の速さ', desc: '全部の塔の攻撃の速さ', max: 15, base: 150, fmt: l => `+${l * 4}%` },
        { id: 'range', icon: '🎯', name: '射程', desc: '全部の塔のとどく広さ', max: 10, base: 180, fmt: l => `+${(l * 0.05).toFixed(2)}マス` },
        { id: 'mana', icon: '💧', name: 'はじめのマナ', desc: 'ステージの最初にあるマナ', max: 10, base: 100, fmt: l => `+${l * 15}` },
        { id: 'regen', icon: '🌊', name: 'マナの増え方', desc: '1秒ごとに増えるマナ', max: 10, base: 160, fmt: l => `+${(l * 0.15).toFixed(2)}/秒` },
        { id: 'castle', icon: '🏰', name: '城のHP', desc: '城のHP（最大）', max: 10, base: 140, fmt: l => `+${l * 2}` },
        { id: 'skill', icon: '👑', name: 'スキルの回復', desc: '王様のスキルが使えるまでの時間', max: 10, base: 200, fmt: l => `-${l * 4}%` }
    ];
    const unitKeys = () => typeof UNIT_TYPES !== 'undefined' ? Object.keys(UNIT_TYPES) : [];
    const unitDef = key => { if (isSecret(key)) { const c = secretOf(key); return c ? { name: c.displayName, type: 'secret', desc: c.desc } : {}; } return (typeof UNIT_TYPES !== 'undefined' && UNIT_TYPES[key]) || {}; };
    function rarityOf(key) { if (isSecret(key)) return 4; const c = unitDef(key).cost || 8; return c <= 9 ? 1 : c <= 12 ? 2 : 3; }
    function roleOf(key) {
        const U = unitDef(key);
        if (U.type === 'secret') return '✨ シークレット';
        if (U.type === 'rice' && U.fireType === 'none') return '🛡 盾';
        return { rice: '🌾 稲', cola: '🥤 コーラ', soda: '🫧 ソーダ' }[U.type] || '？';
    }
    const gupCost = (g, lv) => Math.round(g.base * Math.pow(1.35, lv));
    const unitCost = lv => ({ coins: Math.round(60 * Math.pow(1.45, lv)), shards: lv + 1 });
    const rewardMult = (mapIdx, diff) => (DIFF_MULT[diff] || 1) * (STAGE_MULT[mapIdx] || 1);
    // ステージの報酬（👑）: ウェーブを守るごと・クリア・はじめてのクリア・はじめての★3
    const waveCoins = (w, mult) => Math.round((3 + w * 0.6) * mult);
    const clearCoins = mult => ({ clear: Math.round(150 * mult), first: Math.round(250 * mult), star3: Math.round(150 * mult) });
    const IMG = {};
    function unitImg(key) {
        if (IMG[key]) return IMG[key];
        const s = assetOf(key);
        if (!s || !s.toDataURL) return '';
        try { return (IMG[key] = s.toDataURL()); } catch (e) { return ''; }
    }
    // ユニットの強化（Lv）と全体の強化を入れた塔の強さ
    function upgradedSpec(key, ulv, g) {
        const s = towerSpec(key), L = ulv || 0; g = g || {};
        const atk = 1 + 0.05 * (g.atk || 0), spd = 1 + 0.04 * (g.spd || 0), rng = 0.05 * (g.range || 0);
        s.ulv = L;
        if (s.kind === 'block') { s.hp = Math.round(s.hp * (1 + 0.15 * L) * atk); return s; }
        if (s.kind === 'aura') { const m = 1 + 0.08 * L; s.haste *= m; s.power *= m; s.range += rng; return s; }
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

    const TD = {
        el: {}, raf: 0, mapIdx: 0, diff: 1,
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
            const s = this.save(), G = window.Meta ? Meta.G('king') : {}, got = s.ach || {};
            for (const a of ACH) if (a.test && !got[a.id]) { let ok = false; try { ok = !!a.test(s, G); } catch (e) {} if (ok) this.unlock(a.id); }
        },
        homeRecords() {
            const s = this.save(), m = s.maps || {};
            let cleared = 0, stars = 0, best = 0;
            for (const k in m) { const r = m[k]; if (r.stars) { cleared++; stars += r.stars; } best = Math.max(best, r.best || 0); }
            return [['クリアしたステージ', `${cleared} / ${MAPS.length * DIFFS.length}`], ['★の合計', `${stars} / ${MAPS.length * DIFFS.length * 3}`], ['最高ウェーブ', best ? `${best}` : '－'], ['かかし大王', `${s.bosses || 0}体たおした`], ['実績', `${Object.keys(s.ach || {}).length} / ${ACH.length}`], ['👑 コイン', `${(this.meta().coins || 0).toLocaleString()}`], ['📖 ユニット', `${unitKeys().filter(k => (this.meta().units || {})[k]).length} / ${unitKeys().length}`]];
        },
        init() {
            const root = document.createElement('div');
            root.id = 'td-root'; root.className = 'mg-root'; root.hidden = true;
            root.innerHTML = `
                <div id="td-setup" class="bg-panel td-setup">
                    <div class="td-hero"><canvas id="td-hero-cv" width="24" height="24"></canvas><div><h2>🏰 キングディフェンス</h2><div class="td-tag">いなむーのユニットで、王様の城をかかし軍団から守れ！</div></div></div>
                    <div class="td-wallet"><span id="td-coins" title="コイン">👑 0</span><span id="td-stars" title="★の合計">★ 0</span><span id="td-owned" title="持っているユニット">📖 0</span></div>
                    <div class="td-tabs" id="td-tabs"><button data-tab="stage">⚔<span> ステージ</span></button><button data-tab="gacha">🎰<span> ガチャ</span></button><button data-tab="book">📖<span> 図鑑・デッキ</span></button><button data-tab="up">⬆<span> 強化</span></button><button data-tab="ach" id="td-btn-ach">🏅<span> 実績</span></button></div>
                    <div id="td-tab-stage">
                        <div id="td-maps" class="td-maps"></div>
                        <div class="bg-choice td-diffs" id="td-diffs"></div>
                        <div id="td-reward" class="td-reward"></div>
                        <div id="td-deck-mini" class="td-deck-mini"></div>
                        <button id="td-btn-start" class="bg-big td-start">▶ 出陣！</button>
                        <button id="td-btn-room" class="td-room">🌐 部屋でみんなと遊ぶ（🤝 協力・⚔ 対戦）</button>
                    </div>
                    <div id="td-tab-other" class="td-tab-body" hidden></div>
                    <div class="bg-choice td-sub"><button id="td-btn-help">ℹ 遊び方</button><button id="td-btn-close">🏠 ホーム</button></div>
                </div>
                <div id="td-game" hidden>
                    <div class="mg-top"><div class="mg-title" id="td-hud"></div>
                        <div class="bg-top-btns"><button id="td-btn-wave" title="次のウェーブ">▶ 次</button><button id="td-btn-speed" title="速さ">×1</button><button id="td-btn-pause" title="一時停止">⏸</button><button id="td-btn-exit" title="やめる">🚪</button></div></div>
                    <div id="td-next"></div>
                    <div id="td-net" hidden></div>
                    <div id="td-wrap"><canvas id="td-canvas"></canvas><div id="td-banner"></div></div>
                    <div id="td-skills"></div>
                    <div id="td-panel"></div>
                    <div id="td-bar"></div>
                    <div id="td-msg" class="mg-msg"></div>
                </div>
                <div id="td-dialog" class="mg-dialog" hidden><div class="bg-panel" id="td-dialog-body"></div></div>`;
            document.body.appendChild(root);
            const $ = id => root.querySelector('#' + id);
            this.el = { root, setup: $('td-setup'), game: $('td-game'), canvas: $('td-canvas'), hud: $('td-hud'), next: $('td-next'), bar: $('td-bar'), panel: $('td-panel'), skills: $('td-skills'), msg: $('td-msg'), dialog: $('td-dialog'), dialogBody: $('td-dialog-body'), maps: $('td-maps'), diffs: $('td-diffs'), net: $('td-net'), banner: $('td-banner'), coins: $('td-coins'), stars: $('td-stars'), owned: $('td-owned'), tabs: $('td-tabs'), tabStage: $('td-tab-stage'), tabOther: $('td-tab-other'), reward: $('td-reward'), deckMini: $('td-deck-mini') };
            DIFF_ORDER.forEach(i => { const d = DIFFS[i]; const b = document.createElement('button'); b.textContent = d.name; const m = document.createElement('small'); m.textContent = ` 👑×${DIFF_MULT[i]}`; b.appendChild(m); b.dataset.i = i; this.el.diffs.appendChild(b); });
            this.el.tabs.onclick = e => { const b = e.target.closest('button'); if (b) { this.tab = b.dataset.tab; snd('place', { gap: 0 }); this.renderSetup(); } };
            this.el.diffs.onclick = e => { const b = e.target.closest('button'); if (b) { this.diff = +b.dataset.i; this.renderSetup(); } };
            this.el.maps.onclick = e => { const b = e.target.closest('.td-map'); if (b) { this.mapIdx = +b.dataset.i; this.renderSetup(); } };
            $('td-btn-start').onclick = () => this.start();
            $('td-btn-room').onclick = () => { this.close(); if (window.RoomsUI) RoomsUI.openFor('king'); };
            $('td-btn-close').onclick = () => this.close();
            $('td-btn-help').onclick = () => this.dialog('📖 遊び方', '敵（かかし軍団）は道を通って城をねらってくる。城にたどり着かれると城のHPが減り、0になると負け。\n\n下の一覧からユニットを選び、草の上をタップして置く（盾は道の上）。置いた塔をタップすると、合成（強化）・覚醒・売却ができる。同じユニットを重ねて置いても合成。\n\n稲は撃つ、コーラは放物線で飛んで爆発（空のカラスには当たらない）、ソーダはまわりの塔を強くする、盾は敵を足止め。\n\n王様のスキル: ⚡ 雷（ボタンを押してから場所をタップ）、💚 城の修理、⏸ 時間停止。\n\nウェーブの終わりに、ためたマナの5%が利子でもらえる。30ウェーブ守ればクリア！\n\n👑 コイン: ウェーブを守るたびと、クリアでもらえる（難しいほど・後ろのステージほど多い。はじめてのクリアと★3はボーナス）。\n🎰 ガチャでユニットが仲間に。持っているユニットが出たら 🧩かけら。\n📖 図鑑でユニットを強化・デッキ（6体まで）を決める。⬆ 強化で全部の塔や城を強くできる。', [['OK', () => {}]]);
            $('td-btn-exit').onclick = () => this.net ? this.dialog('部屋の対戦をぬけますか？', this.net.mode === 'vs' ? 'ぬけると負けになります。' : (this.net.host ? 'あなたは部屋を作った人なので、ぬけるとみんなのゲームが終わります。' : ''), [['ぬける', () => { this.leaveNet(); this.toSetup(); }], ['続ける', () => {}]])
                : this.dialog('ステージをやめますか？', this.st ? `👑 ここまでのコイン +${this.st.earned}（もうもらっています）` : '', [['やめる', () => this.toSetup()], ['続ける', () => {}]]);
            $('td-btn-wave').onclick = () => this.nextWave(true);
            $('td-btn-speed').onclick = () => { this.speed = this.speed === 1 ? 2 : this.speed === 2 ? 3 : 1; $('td-btn-speed').textContent = '×' + this.speed; };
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
            x.imageSmoothingEnabled = false;
            const e = m.path[m.path.length - 1]; x.drawImage(castleSprite(), Math.min(GW - 1, e[0]) * cs - 4, e[1] * cs - 8, 18, 18);
        },
        // ---------------- 👑 コイン・ユニット・デッキ・強化 ----------------
        meta() {
            const s = this.save();
            if (!s.units) {
                // はじめて（または前の版から）: はじめのユニットと、今までの★に合わせたコイン
                let stars = 0; for (const k in (s.maps || {})) stars += (s.maps[k].stars || 0);
                s.coins = (s.coins || 0) + 300 + stars * 50;
                s.units = {}; STARTERS.forEach(k => { s.units[k] = { lv: 0, shards: 0 }; });
                s.deck = STARTERS.slice(0, DECK_MAX); s.pulls = 0;
                this.writeSave(s);
            }
            s.gups = s.gups || {}; s.coins = s.coins || 0;
            const valid = k => s.units[k] && (isSecret(k) ? !!secretOf(k) : (typeof UNIT_TYPES === 'undefined' || UNIT_TYPES[k]));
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
        pullSecret(n) {
            const cost = n >= 10 ? SECRET10_COST : SECRET_COST;
            if (!window.Meta || !Meta.spend(cost)) return null;
            const s = this.meta(), keys = secretKeys(), out = [];
            for (let i = 0; i < n; i++) {
                const k = keys[Math.floor(Math.random() * keys.length)];
                const isNew = !s.units[k];
                if (isNew) { s.units[k] = { lv: 0, shards: 0 }; if (s.deck.length < DECK_MAX) s.deck.push(k); }
                else s.units[k].shards += RARITY[4].shards;
                out.push({ k, rar: 4, isNew, shards: isNew ? 0 : RARITY[4].shards });
            }
            this.writeSave(s);
            return out;
        },
        doPullSecret(n) {
            const out = this.pullSecret(n);
            if (!out) { err(); this.toast('🌟 スターが足りません（実績・デイリーミッションでもらえる）'); return; }
            this.lastPull = out; this.lastPullFresh = true;
            snd('awaken', { gap: 0 });
            this.renderSetup();
            out.forEach((o, i) => setTimeout(() => { if (this.isOpen()) snd(o.isNew ? 'awaken' : 'coin', { gap: 0 }); }, 140 * i + 260));
            if (out.some(o => o.isNew)) setTimeout(() => { if (this.isOpen()) this.toast('✨ 新しいシークレットが仲間になった！'); }, 140 * out.length + 300);
        },
        buyGup(g) {
            const s = this.meta(), lv = s.gups[g.id] || 0;
            if (lv >= g.max) return;
            const c = gupCost(g, lv);
            if (s.coins < c) { err(); return; }
            s.coins -= c; s.gups[g.id] = lv + 1; this.writeSave(s);
            snd('upgrade', { gap: 0 }); this.renderSetup();
        },
        upUnit(k) {
            const s = this.meta(), u = s.units[k];
            if (!u || u.lv >= UNIT_MAX) return;
            const c = unitCost(u.lv);
            if (s.coins < c.coins || u.shards < c.shards) { err(); return; }
            s.coins -= c.coins; u.shards -= c.shards; u.lv++; this.writeSave(s);
            snd('upgrade', { gap: 0 }); this.renderSetup();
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
        totalStars() { const m = this.save().maps || {}; let n = 0; for (const k in m) n += m[k].stars || 0; return n; },

        // ---------------- 準備の画面（タブ） ----------------
        renderSetup() {
            this.checkAch();
            const s = this.meta(), keys = unitKeys();
            this.tab = this.tab || 'stage';
            this.el.coins.textContent = `👑 ${s.coins.toLocaleString()}`;
            this.el.stars.textContent = `★ ${this.totalStars()} / ${MAPS.length * DIFFS.length * 3}`;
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
                const b = mk('button', 'td-map' + (i === this.mapIdx ? ' on' : '')); b.dataset.i = i;
                const cv = document.createElement('canvas'); cv.width = 160; cv.height = 90; this.drawPreview(cv, m);
                const r = maps[i + ':' + this.diff] || {}, n = r.stars || 0;
                const big = mk('div', 'td-map-big');
                for (let k = 0; k < 3; k++) big.appendChild(mk('span', k < n ? 'on' : '', '★'));
                const row = mk('div', 'td-map-diffs');
                DIFF_ORDER.forEach(d => { const rr = maps[i + ':' + d] || {}; const c = mk('i', d === this.diff ? 'cur' : '', rr.stars ? '★' + rr.stars : '－'); c.style.borderColor = DIFF_COL[d]; c.title = DIFFS[d].name; row.appendChild(c); });
                const best = mk('div', 'td-map-best', r.best ? `最高 W${r.best}` : 'まだ');
                b.append(cv, mk('div', 'td-map-name', `${i + 1}. ${m.name}`), big, row, best);
                M.appendChild(b);
            });
            this.el.diffs.querySelectorAll('button').forEach(b => { b.classList.toggle('on', +b.dataset.i === this.diff); b.style.borderColor = DIFF_COL[b.dataset.i]; });
            // 報酬
            const mult = rewardMult(this.mapIdx, this.diff), cc = clearCoins(mult), r = maps[this.mapIdx + ':' + this.diff] || {};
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
                if (k) { const im = new Image(); im.src = unitImg(k); c.appendChild(im); const u = s.units[k]; if (u.lv) c.appendChild(mk('b', '', 'Lv' + u.lv)); c.title = unitDef(k).name || k; }
                D.appendChild(c);
            }
            const ed = mk('button', 'td-dm-edit', '📖 デッキ'); ed.onclick = () => { this.tab = 'book'; this.renderSetup(); }; D.appendChild(ed);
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
            // ✨ シークレットガチャ（🌟スター）
            const sec = mk('div', 'td-gacha td-gacha-secret');
            const have = secretKeys().filter(k => s.units[k]).length, stars = window.Meta ? Meta.stars() : 0;
            sec.appendChild(mk('div', 'td-gacha-mc', '✨'));
            sec.appendChild(mk('div', 'td-gacha-title', `シークレットガチャ（${have}/${secretKeys().length}）`));
            sec.appendChild(mk('div', 'td-note', `シークレットキメラが塔になる。🌟スターで引く（今 🌟${stars.toLocaleString()}）。持っているものは🧩+3`));
            const sb = mk('div', 'td-gacha-btns');
            const s1 = mk('button', 'td-gs1', `1回 🌟${SECRET_COST}`), s10 = mk('button', 'td-gs10', `10回 🌟${SECRET10_COST}`);
            s1.disabled = stars < SECRET_COST; s10.disabled = stars < SECRET10_COST;
            s1.onclick = () => this.doPullSecret(1); s10.onclick = () => this.doPullSecret(10);
            sb.append(s1, s10); sec.appendChild(sb);
            box.appendChild(sec);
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
            const nm = document.createElement('div'); nm.className = 'td-gname'; nm.textContent = unitDef(o.k).name || o.k; c.appendChild(nm);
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
            out.forEach((o, i) => setTimeout(() => { if (!this.isOpen()) return; snd(o.rar === 3 ? 'awaken' : o.isNew ? 'upgrade' : 'coin', { gap: 0 }); }, 140 * i + 260));
            const best = Math.max(...out.map(o => o.rar));
            if (best === 3) setTimeout(() => { if (this.isOpen()) this.toast('🌟 激レアが出た！'); }, 140 * out.length + 300);
        },
        renderBook(s) {
            const O = this.el.tabOther; O.innerHTML = '';
            const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
            const keys = unitKeys().concat(secretKeys());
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
            // くわしく
            if (!this.bookSel || !unitDef(this.bookSel).name) this.bookSel = s.deck[0] || keys[0];
            const k = this.bookSel, U = unitDef(k), u = s.units[k], rar = rarityOf(k);
            const det = mk('div', 'td-detail' + (u ? '' : ' locked'));
            const im = new Image(); im.className = 'td-detail-img'; im.src = unitImg(k); det.appendChild(im);
            const info = mk('div', 'td-detail-info');
            const nm = mk('div', 'td-detail-name', U.name || k);
            const rs = mk('span', 'td-rar', ` ${RARITY[rar].star}`); rs.style.color = RARITY[rar].col; nm.appendChild(rs);
            info.appendChild(nm);
            const sp0 = upgradedSpec(k, u ? u.lv : 0, s.gups);
            info.appendChild(mk('div', 'td-detail-tags', `${roleOf(k)}・${RARITY[rar].name}・💧${sp0.cost}・${sp0.kind === 'block' ? '道に置く' : '草に置く'}`));
            info.appendChild(mk('div', 'td-detail-desc', sp0.desc + (U.desc ? `\n${U.desc}` : '')));
            if (u) {
                const lv = u.lv, nxt = lv < UNIT_MAX ? upgradedSpec(k, lv + 1, s.gups) : null;
                const tb = mk('div', 'td-stats');
                tb.appendChild(mk('div', 'td-stats-h', `Lv ${lv} / ${UNIT_MAX}　🧩 ${u.shards}`));
                const a = specLines(sp0), b = nxt ? specLines(nxt) : null;
                a.forEach((row, i) => { const r = mk('div', 'td-stat'); r.appendChild(mk('span', '', row[0])); r.appendChild(mk('b', '', String(row[1]))); if (b && String(b[i][1]) !== String(row[1])) r.appendChild(mk('em', '', '→ ' + b[i][1])); tb.appendChild(r); });
                info.appendChild(tb);
                const row = mk('div', 'td-detail-btns');
                if (lv < UNIT_MAX) {
                    const c = unitCost(lv), ok = s.coins >= c.coins && u.shards >= c.shards;
                    const up = mk('button', 'td-uup', `⬆ Lv${lv + 1}（👑${c.coins}・🧩${c.shards}）`); up.disabled = !ok; up.onclick = () => this.upUnit(k); row.appendChild(up);
                } else row.appendChild(mk('span', 'td-max', '👑 MAX'));
                const inDeck = s.deck.includes(k);
                const dbtn = mk('button', inDeck ? 'td-dout' : 'td-din', inDeck ? '🃏 デッキから外す' : '🃏 デッキに入れる'); dbtn.onclick = () => this.toggleDeck(k); row.appendChild(dbtn);
                info.appendChild(row);
            } else {
                info.appendChild(mk('div', 'td-lock', isSecret(k) ? '🔒 ✨ シークレットガチャ（🌟スター）で出るとアンロック' : `🔒 🎰 ガチャで出るとアンロック（${RARITY[rar].name}）`));
            }
            det.appendChild(info); O.appendChild(det);
            // 一覧
            const grid = mk('div', 'td-book');
            const order = { rice: 0, cola: 1, soda: 2 };
            keys.slice().sort((a, b) => (isSecret(a) - isSecret(b)) || ((roleOf(a) === '🛡 盾') - (roleOf(b) === '🛡 盾')) || ((order[unitDef(a).type] || 0) - (order[unitDef(b).type] || 0)) || rarityOf(a) - rarityOf(b)).forEach(kk => {
                const uu = s.units[kk], r = rarityOf(kk);
                const c = mk('button', 'td-card' + (uu ? '' : ' locked') + (kk === k ? ' sel' : '')); c.style.borderColor = RARITY[r].col;
                const im2 = new Image(); im2.src = unitImg(kk); c.appendChild(im2);
                c.appendChild(mk('span', 'td-card-st', RARITY[r].star)).style.color = RARITY[r].col;
                if (uu && uu.lv) c.appendChild(mk('b', 'td-card-lv', 'Lv' + uu.lv));
                if (uu && s.deck.includes(kk)) c.appendChild(mk('i', 'td-card-deck', '🃏'));
                if (uu && uu.lv < UNIT_MAX && uu.shards >= unitCost(uu.lv).shards && s.coins >= unitCost(uu.lv).coins) c.appendChild(mk('i', 'td-card-up', '⬆'));
                c.title = (uu ? '' : '🔒 ') + (unitDef(kk).name || kk);
                c.onclick = () => { this.bookSel = kk; this.renderSetup(); };
                grid.appendChild(c);
            });
            O.appendChild(grid);
        },
        renderUps(s) {
            const O = this.el.tabOther; O.innerHTML = '';
            const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
            O.appendChild(mk('div', 'td-note', '👑 コインで、全部の塔・城・王様を強くする（ずっと続く）。ユニットごとの強化は 📖 図鑑 で'));
            const list = mk('div', 'td-gups');
            GUPS.forEach(g => {
                const lv = s.gups[g.id] || 0, max = lv >= g.max, c = gupCost(g, lv);
                const r = mk('div', 'td-gup');
                r.appendChild(mk('span', 'td-gup-icon', g.icon));
                const t = mk('div', 'td-gup-t');
                t.appendChild(mk('b', '', `${g.name}　Lv ${lv}/${g.max}`));
                t.appendChild(mk('span', '', `${g.desc}: ${lv ? g.fmt(lv) : '±0'}${max ? '' : ` → ${g.fmt(lv + 1)}`}`));
                const bar = mk('i', 'td-gup-bar'); const fill = mk('i'); fill.style.width = (lv / g.max * 100) + '%'; bar.appendChild(fill); t.appendChild(bar);
                r.appendChild(t);
                const b = mk('button', 'td-gup-buy', max ? 'MAX' : `👑${c.toLocaleString()}`); b.disabled = max || s.coins < c; b.onclick = () => this.buyGup(g);
                r.appendChild(b);
                list.appendChild(r);
            });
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
            const map = MAPS[this.mapIdx], D = DIFFS[this.diff], M = this.meta(), g = M.gups;
            const pathCells = pathCellsOf(map), pts = map.path.map(p => ({ x: p[0] + 0.5, y: p[1] + 0.5 }));
            const segLen = []; let total = 0;
            for (let i = 0; i < pts.length - 1; i++) { const l = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y); segLen.push(l); total += l; }
            const deco = [];
            for (let i = 0; i < 26; i++) { const gx = Math.floor(Math.random() * GW), gy = Math.floor(Math.random() * GH); if (!pathCells.has(gx + ',' + gy)) deco.push({ x: gx + 0.15 + Math.random() * 0.7, y: gy + 0.15 + Math.random() * 0.7, c: Math.floor(Math.random() * 3) }); }
            this.st = { map, D, theme: THEMES[map.theme], pathCells, pts, segLen, total, deco, wave: 0, lives: D.lives + 2 * (g.castle || 0), maxLives: D.lives + 2 * (g.castle || 0), mana: D.mana + 15 * (g.mana || 0), regen: 1 + 0.15 * (g.regen || 0), cdMul: 1 - 0.04 * (g.skill || 0), mult: rewardMult(this.mapIdx, this.diff), earned: 0, deck: M.deck.slice(), ulv: Object.fromEntries(M.deck.map(k => [k, (M.units[k] || {}).lv || 0])), gups: { ...g }, towers: [], enemies: [], shots: [], fx: [], parts: [], nums: [], spawnQ: [], spawnT: 0, sel: null, pick: null, over: false, time: 0, waveActive: false, auto: 8, cleared: false, paused: false, skillCd: { thunder: 0, repair: 0, stop: 0 }, aiming: null, stopT: 0, shake: 0, castleFlash: 0, kills: 0 };
            this.speed = 1; this.el.root.querySelector('#td-btn-speed').textContent = '×1';
            this.el.root.querySelector('#td-btn-pause').textContent = '⏸';
            this.el.root.querySelector('#td-btn-speed').hidden = !!this.net; this.el.root.querySelector('#td-btn-pause').hidden = !!this.net;
            this.el.net.hidden = !this.net;
            this.el.setup.hidden = true; this.el.game.hidden = false; this.el.dialog.hidden = true;
            this.buildBar(); this.buildSkills(); this.layout(); this.renderNext(); this.renderPanel();
            this.say('ユニットを選んで、草の上に置こう。準備ができたら「▶ 次のウェーブ」');
            this.banner(`${map.name}（${D.name}）`);
            if (this.net) this.netSetup();
            snd('wave', { gap: 0 });
            this.last = performance.now();
            cancelAnimationFrame(this.raf);
            const loop = now => { this.raf = requestAnimationFrame(loop); const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now; if (!this.st) return; if (this.isMirror()) this.mirrorTick(dt); else if (!this.st.paused) for (let i = 0; i < this.speed; i++) this.update(dt); this.draw(dt); if (this.net) this.netLoop(now); };
            this.raf = requestAnimationFrame(loop);
        },
        togglePause() { if (!this.st) return; this.st.paused = !this.st.paused; this.el.root.querySelector('#td-btn-pause').textContent = this.st.paused ? '▶' : '⏸'; this.say(this.st.paused ? '⏸ 一時停止中（もう一度押すと再開）' : ''); },
        buildBar() {
            const st = this.st, keys = st.deck.filter(k => unitDef(k).name);
            this.specs = {};
            keys.forEach(k => { this.specs[k] = upgradedSpec(k, st.ulv[k], st.gups); });
            const bar = this.el.bar; bar.innerHTML = '';
            keys.forEach(k => {
                const s = this.specs[k];
                const b = document.createElement('button'); b.className = 'td-unit'; b.dataset.k = k;
                const spr = assetOf(k);
                if (spr) { const im = document.createElement('img'); im.src = spr.toDataURL(); b.appendChild(im); }
                const c = document.createElement('span'); c.textContent = '💧' + s.cost; b.appendChild(c);
                if (s.ulv) { const l = document.createElement('b'); l.className = 'td-unit-lv'; l.textContent = 'Lv' + s.ulv; b.appendChild(l); }
                b.title = `${s.name}: ${s.desc}`;
                b.onclick = () => { const st = this.st; st.aiming = null; st.pick = st.pick === k ? null : k; st.sel = null; this.renderBar(); this.renderPanel(); if (st.pick) this.say(`${s.name}（💧${s.cost}）: ${s.desc}。${s.kind === 'block' ? '道の上' : '草の上'}をタップ。同じユニットの上なら合成`); };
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
                b.querySelector('.td-skill-cd').style.height = (left > 0 ? left / (sk.cd * st.cdMul) * 100 : 0) + '%';
                b.querySelector('.td-skill-name').textContent = left > 0 ? `${Math.ceil(left)}秒` : sk.name;
            });
        },
        useSkill(sk) {
            const st = this.st; if (!st || st.over || st.skillCd[sk.id] > 0) return;
            if (this.isMirror() && sk.id !== 'thunder') { this.cmd({ a: 'skill', id: sk.id }); return; }
            if (sk.id === 'thunder') { st.aiming = st.aiming === 'thunder' ? null : 'thunder'; st.pick = null; this.renderBar(); this.say(st.aiming ? '⚡ 雷を落とす場所をタップ' : ''); this.renderSkills(); return; }
            const end = st.pts[st.pts.length - 1];
            if (sk.id === 'repair') { if (st.lives >= st.maxLives) { this.say('城のHPはまんたんです。'); return; } st.lives = Math.min(st.maxLives, st.lives + 5); snd('heal', { gap: 0 }); this.burst(Math.min(GW - 0.5, end.x), end.y, '#7bed9f', 24); this.float(Math.min(GW - 0.5, end.x), end.y - 0.8, '+5 ❤', '#7bed9f'); }
            if (sk.id === 'stop') { st.stopT = 4; snd('stop', { gap: 0 }); this.banner('⏸ 時間停止！'); }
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
        waveList(w) {
            const list = [];
            if (w % 10 === 0) { list.push('boss'); for (let i = 0; i < w / 2; i++) list.push(i % 3 ? 'normal' : 'fast'); return list; }
            const n = 6 + Math.floor(w * 0.9);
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
        renderNext() {
            const st = this.st, N = this.el.next; N.innerHTML = '';
            const w = st.wave + 1, list = this.waveList(w), cnt = {};
            list.forEach(t => { cnt[t] = (cnt[t] || 0) + 1; });
            const lab = document.createElement('span'); lab.className = 'td-next-lab'; lab.textContent = `次のウェーブ ${w}${w % 10 === 0 ? '（⚠ ボス）' : ''}:`; N.appendChild(lab);
            for (const t in cnt) {
                const s = document.createElement('span'); s.className = 'td-next-e' + (t === 'boss' ? ' boss' : '');
                const cv = document.createElement('canvas'); cv.width = 16; cv.height = 16; cv.getContext('2d').drawImage(enemySprite(t, 0), 0, 0);
                const n = document.createElement('b'); n.textContent = `×${cnt[t]}`;
                s.title = ENEMY[t].name + (ENEMY[t].fly ? '（空を飛ぶ）' : ''); s.append(cv, n); N.appendChild(s);
            }
        },
        nextWave(early) {
            const st = this.st;
            if (!st || st.over || st.spawnQ.length) return;
            if (this.isMirror()) { this.cmd({ a: 'wave' }); return; }
            if (early && st.waveActive) { st.mana += 5; this.float(2, 0.6, '早出し +💧5', '#9fe8ff'); }
            st.wave++;
            const w = st.wave;
            const hp = (18 * Math.pow(1.17, w - 1) + w * 5) * st.D.hp * (this.net && this.net.mode === 'coop' ? 1 + 0.6 * (this.net.names.length - 1) : 1); // 協力は人数で強く
            st.spawnQ = this.waveList(w).map(t => ({ t, hp }));
            st.spawnT = 0; st.waveActive = true; st.auto = 10;
            if (w % 10 === 0) { snd('boss', { gap: 0 }); this.banner(`⚠ ウェーブ ${w}: かかし大王 が来る！`); st.shake = 0.6; }
            else { snd('wave', { gap: 0 }); this.banner(`ウェーブ ${w}`); }
            this.renderNext();
        },
        posAt(d) {
            const st = this.st;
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
            if (st.pm) st.pm.forEach((m, s) => { st.pm[s] += dt * (st.regen + st.towers.reduce((a, t) => a + (t.o === s ? (t.spec.mana || 0) * (t.awake ? 2 : 1) : 0), 0)); });
            else st.mana += dt * (st.regen + st.towers.reduce((s, t) => s + (t.spec.mana || 0) * (t.awake ? 2 : 1), 0));
            // ⚔ 対戦: 送られてきた敵
            if (st.sendQ && st.sendQ.length) { st.sendT = (st.sendT || 0) - dt; if (st.sendT <= 0) { const q = st.sendQ.shift(); this.spawn(q.t, q.hp, 0); st.sendT = 0.45; } }
            if (st.spawnQ.length) {
                st.spawnT -= dt;
                if (st.spawnT <= 0) {
                    const q = st.spawnQ.shift();
                    this.spawn(q.t, q.hp * ENEMY[q.t].hp, 0);
                    st.spawnT = q.t === 'swarm' ? 0.35 : q.t === 'boss' ? 2 : 0.8;
                }
            } else if (st.waveActive && !st.enemies.length) {
                st.waveActive = false;
                const interest = Math.min(30, Math.floor(st.mana * 0.05));
                const bonus = Math.round((10 + st.wave * 2) * st.D.reward);
                if (st.pm) st.pm.forEach((m, i) => { st.pm[i] += bonus + Math.min(30, Math.floor(m * 0.05)); }); else st.mana += bonus + interest;
                if (this.net && this.net.mode === 'vs') { const n = 2 + Math.floor(st.wave / 3); send({ type: 'xg_attack', n, wave: st.wave }); this.say(`⚔ ウェーブを守った！ 相手に敵を ${n}体 送った`); }
                const cw = waveCoins(st.wave, st.mult); this.addCoins(cw);
                this.float(GW / 2, 1, `ウェーブ ${st.wave} 防衛！ +💧${bonus}（利子 +${interest}） +👑${cw}`, '#ffe08a');
                snd('coin', { gap: 0 });
                this.unlock('first_wave');
                if (window.Meta) Meta.emit('king', 'wave', { wave: st.wave });
                if (st.wave >= 10) this.unlock('wave10');
                if (st.wave >= 50) this.unlock('wave50');
                this.checkAch();
                if (st.wave === 30 && !st.cleared && !this.net) this.clearStage();
                this.saveBest();
            } else if (!st.waveActive && st.wave > 0 && this.el.dialog.hidden) {
                st.auto -= dt;
                if (st.auto <= 0) this.nextWave(false);
            }
            if (st.mana >= 1000) this.unlock('rich');
            for (const t of st.towers) { t.haste = 0; t.power = 0; }
            for (const a of st.towers) if (a.spec.kind === 'aura') { const m = (1 + (a.lv - 1) * 0.3) * (a.awake ? 1.6 : 1); for (const t of st.towers) if (t !== a && Math.hypot(t.x - a.x, t.y - a.y) <= a.spec.range + 0.01) { t.haste += a.spec.haste * m; t.power += a.spec.power * m; } }
            const frozen = st.stopT > 0;
            for (const e of st.enemies) {
                const E = ENEMY[e.t];
                if (!frozen) e.anim += dt * 6;
                if (e.hitT > 0) e.hitT -= dt;
                if (e.slowT > 0) e.slowT -= dt; else e.slow = 0;
                if (e.stunT > 0) e.stunT -= dt;
                if (e.poisonT > 0) { e.poisonT -= dt; e.hp -= e.poison * dt; if (Math.random() < dt * 6) this.parts(e.x, e.y, '#a35bd6', 1, 0.4); }
                if (e.burnT > 0) { e.burnT -= dt; e.hp -= e.burn * dt; if (Math.random() < dt * 8) this.parts(e.x, e.y, '#ff8c3a', 1, 0.5); }
                if (E.heal && !frozen) for (const o of st.enemies) if (o !== e && o.hp > 0 && o.hp < o.max && Math.hypot(o.x - e.x, o.y - e.y) < 1.5) { o.hp = Math.min(o.max, o.hp + o.max * 0.03 * dt); if (Math.random() < dt * 3) this.parts(o.x, o.y, '#7bed9f', 1, 0.5); }
                if (e.t === 'boss' && !frozen) { e.summon = (e.summon === undefined ? 6 : e.summon) - dt; if (e.summon <= 0) { e.summon = 6; for (let k = 0; k < 3; k++) this.spawn('swarm', e.max * 0.04, Math.max(0, e.d - 0.3 - k * 0.2)); this.float(e.x, e.y - 0.8, '手下をよんだ！', '#ff9f9f'); } }
                if (frozen || e.stunT > 0) { const q = this.posAt(e.d); e.x = q.x; e.y = q.y + (E.fly ? -0.25 : 0); continue; }
                const p = this.posAt(e.d);
                const blk = !E.fly && st.towers.find(t => t.spec.kind === 'block' && t.hp > 0 && Math.hypot(t.x + 0.5 - p.x, t.y + 0.5 - p.y) < 0.6);
                if (blk) {
                    const dmgToShield = (E.size * 12 + st.wave) * dt * (e.t === 'boss' ? 4 : 1);
                    blk.hp -= dmgToShield; blk.hitT = 0.1;
                    if (blk.spec.reflect) this.damage(e, dmgToShield * blk.spec.reflect * 3, true);
                    if (blk.spec.absorb) { if (st.pm) st.pm[blk.o || 0] += dt * 0.5; else st.mana += dt * 0.5; }
                    if (blk.hp <= 0) { st.towers.splice(st.towers.indexOf(blk), 1); this.burst(blk.x + 0.5, blk.y + 0.5, '#c8a36b', 18); snd('blast'); if (st.sel === blk) { st.sel = null; this.renderPanel(); } }
                } else e.d += e.speed * (1 - e.slow) * dt;
                const q = this.posAt(e.d); e.x = q.x; e.y = q.y + (E.fly ? -0.25 : 0); e.dir = q.dir;
                if (e.d >= st.total) {
                    e.hp = -1; e.escaped = true;
                    const dmg = E.lives || 1;
                    st.lives -= dmg; st.castleFlash = 0.35; st.shake = Math.max(st.shake, 0.25 + dmg * 0.1);
                    snd('castle', { gap: 80 });
                    const end = st.pts[st.pts.length - 1];
                    this.float(Math.min(GW - 0.5, end.x), end.y - 0.8, `-${dmg} ❤`, '#ff6b81');
                }
            }
            for (const t of st.towers) if (t.spec.kind === 'block' && t.spec.regen) t.hp = Math.min(t.maxHp, t.hp + t.spec.regen * t.lv * (t.awake ? 2 : 1) * dt);
            // 撃つ
            for (const t of st.towers) {
                const sp = t.spec;
                if (t.recoil > 0) t.recoil -= dt * 4;
                if (t.hitT > 0) t.hitT -= dt;
                if (sp.kind === 'block' || sp.kind === 'aura') continue;
                t.cd -= dt * (1 + t.haste);
                if (t.cd > 0) continue;
                const cx = t.x + 0.5, cy = t.y + 0.5, range = sp.range + (t.lv - 1) * 0.2 + (t.awake ? 0.5 : 0);
                const canHit = e => e.hp > 0 && !(sp.kind === 'shell' && ENEMY[e.t].fly);
                const inR = st.enemies.filter(e => canHit(e) && Math.hypot(e.x - cx, e.y - cy) <= range);
                if (!inR.length) continue;
                const dmg = sp.dmg * Math.pow(1.5, t.lv - 1) * (1 + t.power) * (t.awake ? 2.2 : 1);
                t.cd = sp.cd; t.recoil = 1;
                snd(sp.sound, { gap: 70 });
                if (sp.kind === 'pulse') {
                    inR.forEach(e => this.hit(e, dmg, sp, t));
                    st.fx.push({ x: cx, y: cy, r: range, t: 0.3, max: 0.3, c: sp.slow ? '#9fe8ff' : '#fff3b0' });
                    continue;
                }
                const target = sp.strong ? inR.reduce((a, b) => b.hp > a.hp ? b : a) : inR.reduce((a, b) => b.d > a.d ? b : a);
                const n = (sp.burst || 1) + (t.awake && sp.kind === 'shoot' ? 2 : 0);
                for (let i = 0; i < n; i++) {
                    if (sp.kind === 'laser') {
                        const ang = Math.atan2(target.y - cy, target.x - cx);
                        st.enemies.forEach(e => { if (e.hp <= 0) return; const dx = e.x - cx, dy = e.y - cy; const along = dx * Math.cos(ang) + dy * Math.sin(ang); const off = Math.abs(-dx * Math.sin(ang) + dy * Math.cos(ang)); if (along > 0 && along < range + 1 && off < 0.45) this.hit(e, dmg, sp, t); });
                        st.fx.push({ line: true, x: cx, y: cy, x2: cx + Math.cos(ang) * (range + 1), y2: cy + Math.sin(ang) * (range + 1), t: 0.25, max: 0.25, c: t.awake ? '#ff9ff3' : '#fff6a0' });
                        break;
                    } else if (sp.kind === 'shell') {
                        const tg = i === 0 ? target : inR[Math.floor(Math.random() * inR.length)];
                        const land = this.posAt(Math.min(st.total, tg.d + tg.speed * (1 - tg.slow) * 0.7));
                        st.shots.push({ shell: true, x0: cx, y0: cy, x1: land.x + (i ? (Math.random() - 0.5) * 0.8 : 0), y1: land.y, t: 0, dur: 0.7, delay: i * 0.12, dmg, sp, tw: t, spin: Math.random() * 6 });
                    } else {
                        const tg = sp.burst ? target : (i === 0 ? target : inR[Math.floor(Math.random() * inR.length)]);
                        st.shots.push({ x: cx, y: cy, tg, dmg, sp, tw: t, spd: 11, delay: i * 0.1, chain: sp.chain || 0, pierce: t.awake ? 2 : 0, ang: 0 });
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
                        const r = s.sp.splash * (s.tw && s.tw.awake ? 1.3 : 1);
                        st.enemies.forEach(e => { if (e.hp > 0 && !ENEMY[e.t].fly && Math.hypot(e.x - s.x1, e.y - s.y1) <= r) this.hit(e, s.dmg, s.sp, s.tw); });
                        st.fx.push({ x: s.x1, y: s.y1, r, t: 0.35, max: 0.35, c: s.sp.slow ? '#6c5ce7' : '#ff9f43', boom: true });
                        this.burst(s.x1, s.y1, s.sp.slow ? '#a29bfe' : '#ffb347', 14);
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
                    if (s.sp.splash) { st.enemies.forEach(e => { if (e.hp > 0 && Math.hypot(e.x - tg.x, e.y - tg.y) <= s.sp.splash) this.hit(e, s.dmg, s.sp, s.tw); }); st.fx.push({ x: tg.x, y: tg.y, r: s.sp.splash, t: 0.3, max: 0.3, c: s.sp.poison ? '#9b59b6' : '#fff3b0' }); }
                    else this.hit(tg, s.dmg, s.sp, s.tw);
                    if (s.chain > 0) { const nx = st.enemies.find(e => e.hp > 0 && e !== tg && Math.hypot(e.x - tg.x, e.y - tg.y) < 2.2); if (nx) { s.tg = nx; s.chain--; continue; } }
                    if (s.pierce > 0) { const nx = st.enemies.find(e => e.hp > 0 && e !== tg && Math.hypot(e.x - tg.x, e.y - tg.y) < 1.8); if (nx) { s.tg = nx; s.pierce--; continue; } }
                    s.dead = true;
                } else { const m = Math.min(d, s.spd * dt); s.x += dx / d * m; s.y += dy / d * m; }
            }
            st.shots = st.shots.filter(s => !s.dead);
            // たおした
            for (const e of st.enemies) if (e.hp <= 0 && !e.escaped && !e.counted) {
                e.counted = true; st.kills++;
                const rw = Math.round((ENEMY[e.t].reward + Math.floor(st.wave / 5)) * st.D.reward);
                if (st.pm) st.pm.forEach((m, i) => { st.pm[i] += rw; }); else st.mana += rw;
                this.float(e.x, e.y - 0.3, `+💧${rw}`, '#9fe8ff');
                this.burst(e.x, e.y, e.t === 'boss' ? '#ff5f6d' : '#e8d39a', e.t === 'boss' ? 40 : 10);
                snd('die', { gap: 50 });
                if (e.t === 'boss') { snd('blast', { gap: 0 }); st.shake = 0.6; const s = this.save(); s.bosses = (s.bosses || 0) + 1; this.writeSave(s); this.unlock('boss1'); this.banner('🎉 かかし大王をたおした！'); }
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
                st.over = true; this.saveBest(); snd('castle', { gap: 0 }); try { if (window.SoundManager) SoundManager.sfx('ui', 'lose', { gap: 0 }); } catch (e) {}
                if (this.net) { this.netOver(); return; }
                this.dialog('🏰 城が落とされた…', `${st.map.name}（${st.D.name}）\nウェーブ ${st.wave} まで守りました。たおした敵: ${st.kills}体\n👑 もらったコイン: ${st.earned}`, [['もう一度', () => this.start()], ['ステージをえらぶ', () => this.toSetup()], ['🎰 ガチャ', () => { this.tab = 'gacha'; this.toSetup(); }]]);
            }
            if (st.towers.filter(t => t.lv >= 5).length >= 5) this.unlock('max5');
        },
        spawn(type, hp, d) {
            const E = ENEMY[type];
            this.st.enemies.push({ id: (this._eid = (this._eid || 0) + 1), t: type, hp, max: hp, d, speed: E.speed * (0.95 + Math.random() * 0.1), armor: E.armor + Math.floor(this.st.wave / 8), slowT: 0, slow: 0, poisonT: 0, poison: 0, burnT: 0, burn: 0, stunT: 0, hitT: 0, anim: Math.random() * 6, x: -1, y: 0, dir: 1 });
        },
        hit(e, dmg, sp, t) {
            this.damage(e, dmg);
            if (sp.slow) { e.slow = Math.max(e.slow, sp.slow); e.slowT = 2; }
            if (sp.poison) { e.poison = sp.poison * (t && t.awake ? 2 : 1); e.poisonT = 3; }
            if (sp.push && e.t !== 'boss') e.d = Math.max(0, e.d - sp.push);
            if (t && t.awake && sp.kind === 'shell') { e.burn = sp.dmg * 0.5; e.burnT = 2; }
        },
        damage(e, dmg, quiet) {
            const real = Math.max(1, dmg - e.armor);
            e.hp -= real; e.hitT = 0.08;
            if (!quiet) this.st.nums.push({ x: e.x + (Math.random() - 0.5) * 0.3, y: e.y - 0.35, text: String(Math.round(real)), life: 0.6, c: real >= 100 ? '#ffd166' : '#ffffff', big: real >= 100 });
        },
        parts(x, y, c, n, sp) { for (let i = 0; i < n; i++) this.st.parts.push({ x, y, vx: (Math.random() - 0.5) * (sp || 2), vy: -Math.random() * (sp || 2), life: 0.4 + Math.random() * 0.4, c, s: 0.06 + Math.random() * 0.05 }); },
        burst(x, y, c, n) { this.parts(x, y, c, n, 3.2); },
        float(x, y, text, c) { if (this.netEv && this.net && this.net.host && this.net.mode === 'coop' && this.netEv.length < 40) this.netEv.push(['F', Math.round(x * 100) / 100, Math.round(y * 100) / 100, text, c]); this.st.nums.push({ x, y, text, life: 1.4, c, big: true }); },
        clearStage() {
            const st = this.st; st.cleared = true;
            const ratio = st.lives / st.maxLives, stars = ratio >= 0.75 ? 3 : ratio >= 0.4 ? 2 : 1;
            const s = this.save(); s.maps = s.maps || {};
            const k = this.mapIdx + ':' + this.diff, r = s.maps[k] || {};
            const prev = r.stars || 0, cc = clearCoins(st.mult);
            const got = [['🏆 クリア', cc.clear]];
            if (!prev) got.push(['🎉 はじめてのクリア', cc.first]);
            if (stars === 3 && prev < 3) got.push(['★★★ はじめて', cc.star3]);
            r.stars = Math.max(r.stars || 0, stars); r.best = Math.max(r.best || 0, st.wave); s.maps[k] = r; this.writeSave(s);
            if (window.Meta) Meta.emit('king', 'clear', { stars, diff: this.diff, map: this.mapIdx });
            this.unlock('clear'); if (stars === 3) this.unlock('star3'); if (this.diff === 2 || this.diff === 3) this.unlock('hard');
            const all = MAPS.every((m, i) => DIFFS.some((d, j) => (s.maps[i + ':' + j] || {}).stars));
            if (all) this.unlock('all_maps');
            this.checkAch();
            const total = got.reduce((a, x) => a + x[1], 0);
            this.addCoins(total);
            snd('clear', { gap: 0 });
            this.burst(GW / 2, GH / 2, '#ffd700', 60);
            this.dialog(`🏆 ステージクリア！ ${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`, `${st.map.name}（${st.D.name}）を30ウェーブ守りきった！\n城のHP ${st.lives}/${st.maxLives}・たおした敵 ${st.kills}体\n\n${got.map(x => `${x[0]} 👑+${x[1]}`).join('\n')}\n👑 このステージで合計 +${st.earned}\n\nこのまま続けると、どこまで守れるか挑戦できます。`, [['続ける', () => {}], ['ステージをえらぶ', () => this.toSetup()], ['🎰 ガチャ', () => { this.tab = 'gacha'; this.toSetup(); }]]);
        },
        saveBest() { const s = this.save(); s.maps = s.maps || {}; const k = this.mapIdx + ':' + this.diff, r = s.maps[k] || {}; if (!r.best || this.st.wave > r.best) { r.best = this.st.wave; s.maps[k] = r; this.writeSave(s); } },

        // ---------------- 置く・強化・覚醒・売る ----------------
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
                const dmg = 150 + st.wave * 28; let killed = 0;
                st.enemies.forEach(e => { if (e.hp > 0 && Math.hypot(e.x - fx, e.y - fy) <= 2.2) { this.damage(e, dmg); e.stunT = 1; if (e.hp <= 0) killed++; } });
                st.fx.push({ bolt: true, x: fx, y: fy, t: 0.45, max: 0.45 }); st.fx.push({ x: fx, y: fy, r: 2.2, t: 0.45, max: 0.45, c: '#fff7a8' });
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
                    this.say('ここにはもう置いてあります。'); err(); return;
                }
                if ((sp.kind === 'block') !== onPath) { this.say(sp.kind === 'block' ? '盾は道の上に置きます。' : '道の上には置けません（盾だけ置けます）。'); err(); return; }
                if (st.mana < sp.cost) { this.say('💧マナが足りません。'); err(); return; }
                st.mana -= sp.cost;
                st.towers.push({ o: st.me || 0, key: st.pick, spec: sp, x: gx, y: gy, lv: 1, cd: 0, hp: sp.hp || 0, maxHp: sp.hp || 0, spent: sp.cost, haste: 0, power: 0, recoil: 0, hitT: 0, placed: st.time });
                snd('place', { gap: 0 }); this.parts(gx + 0.5, gy + 0.8, '#cfe8b0', 8, 1.5);
                this.renderBar();
                return;
            }
            st.sel = here || null;
            this.renderPanel();
        },
        upgradeCost(t) { return Math.round(t.spec.cost * (0.8 + t.lv * 0.6)); },
        awakenCost(t) { return Math.round(t.spec.cost * 6); },
        upgrade(t) {
            const st = this.st;
            if (this.isMirror()) { this.cmd({ a: 'up', x: t.x, y: t.y }); return; }
            if (t.lv >= 5) { this.say(t.awake ? 'もう最強です（覚醒ずみ）。' : 'Lv5です。「覚醒」でさらに強くなれます。'); return; }
            const c = this.upgradeCost(t);
            if (st.mana < c) { this.say(`💧マナが足りません（合成に ${c}）。`); err(); return; }
            st.mana -= c; t.spent += c; t.lv++;
            if (t.spec.kind === 'block') { t.maxHp = Math.round(t.spec.hp * (1 + (t.lv - 1) * 0.6)); t.hp = t.maxHp; }
            snd('upgrade', { gap: 0 });
            st.fx.push({ x: t.x + 0.5, y: t.y + 0.5, r: 0.9, t: 0.4, max: 0.4, c: '#ffd700' }); this.parts(t.x + 0.5, t.y + 0.5, '#ffd700', 12, 2);
            this.renderPanel(); this.renderBar();
        },
        awaken(t) {
            const st = this.st, c = this.awakenCost(t);
            if (this.isMirror()) { this.cmd({ a: 'awake', x: t.x, y: t.y }); return; }
            if (t.lv < 5 || t.awake) return;
            if (st.mana < c) { this.say(`💧マナが足りません（覚醒に ${c}）。`); err(); return; }
            st.mana -= c; t.spent += c; t.awake = true;
            const a = awakenSprite(t.key); t.awakeSprite = a && a.sprite; t.awakeName = a && a.name;
            if (t.spec.kind === 'block') { t.maxHp *= 2; t.hp = t.maxHp; }
            snd('awaken', { gap: 0 }); this.banner(`✨ 覚醒！ ${t.awakeName || t.spec.name}`);
            this.burst(t.x + 0.5, t.y + 0.5, '#ff9ff3', 40); st.fx.push({ x: t.x + 0.5, y: t.y + 0.5, r: 1.6, t: 0.6, max: 0.6, c: '#ff9ff3' }); st.shake = 0.3;
            this.unlock('awaken');
            this.renderPanel(); this.renderBar();
        },
        renderPanel() {
            const st = this.st, P = this.el.panel;
            P.innerHTML = '';
            const t = st && st.sel;
            if (!t) { const h = document.createElement('span'); h.className = 'td-hint'; h.textContent = '塔をタップすると、ここに強さと「合成・覚醒・売る」が出ます'; P.appendChild(h); return; }
            const sp = t.spec;
            const info = document.createElement('div'); info.className = 'td-info';
            const name = document.createElement('b'); name.textContent = `${t.awake ? '✨' + (t.awakeName || '') + '（' + sp.name + '）' : sp.name} ${'★'.repeat(t.lv)}${sp.ulv ? `（ユニットLv${sp.ulv}）` : ''}`;
            const dmg = sp.dmg * Math.pow(1.5, t.lv - 1) * (t.awake ? 2.2 : 1);
            const stat = document.createElement('span');
            stat.textContent = sp.kind === 'block' ? `HP ${Math.ceil(t.hp)}/${t.maxHp}` : sp.kind === 'aura' ? `まわりの塔を強化（範囲 ${sp.range}マス）` : `攻撃 ${Math.round(dmg)}・範囲 ${(sp.range + (t.lv - 1) * 0.2 + (t.awake ? 0.5 : 0)).toFixed(1)}・${(1 / sp.cd).toFixed(1)}回/秒`;
            const desc = document.createElement('span'); desc.className = 'td-desc'; desc.textContent = sp.desc;
            info.append(name, stat, desc);
            const btns = document.createElement('div'); btns.className = 'td-actions';
            if (t.lv < 5) { const up = document.createElement('button'); up.className = 'td-up'; up.textContent = `⬆ 合成（💧${this.upgradeCost(t)}）`; up.onclick = () => this.upgrade(t); btns.appendChild(up); }
            else if (!t.awake) { const aw = document.createElement('button'); aw.className = 'td-awake'; aw.textContent = `✨ 覚醒（💧${this.awakenCost(t)}）`; aw.onclick = () => this.awaken(t); btns.appendChild(aw); }
            const sell = document.createElement('button'); sell.className = 'td-sell'; sell.textContent = `売る（💧${Math.floor(t.spent * 0.6)}）`;
            sell.onclick = () => this.sell(t);
            if (st.pm && (t.o || 0) !== st.me) { sell.disabled = true; sell.textContent = `${(this.net.names[t.o || 0] || '').slice(0, 8)} の塔`; }
            btns.appendChild(sell);
            P.append(info, btns);
        },
        sell(t) {
            const st = this.st;
            if (st.pm && (t.o || 0) !== st.me) { this.say('ほかの人の塔は売れません。'); err(); return; }
            if (this.isMirror()) { this.cmd({ a: 'sell', x: t.x, y: t.y }); return; }
            st.mana += Math.floor(t.spent * 0.6); st.towers.splice(st.towers.indexOf(t), 1); if (st.sel === t) st.sel = null; snd('coin', { gap: 0 }); this.renderPanel(); this.renderBar();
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
            for (let gy = 0; gy < GH; gy++) for (let gx = 0; gx < GW; gx++) {
                const path = st.pathCells.has(gx + ',' + gy);
                x.fillStyle = path ? ((gx + gy) % 2 ? th.p1 : th.p2) : ((gx + gy) % 2 ? th.g1 : th.g2);
                x.fillRect(X(gx, gy), Y(gx, gy), cs + 1, cs + 1);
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
            for (const d of st.deco) { x.fillStyle = th.deco[d.c]; const s = Math.max(2, cs * 0.08); x.fillRect(X(d.x, d.y), Y(d.x, d.y), s, s); x.fillRect(X(d.x, d.y) + s, Y(d.x, d.y) + s, s * 0.8, s * 0.8); }
            if (th.dark) { x.fillStyle = 'rgba(10,20,50,0.25)'; x.fillRect(0, 0, c.width, c.height); }
            // 城
            const end = st.pts[st.pts.length - 1];
            const ex = X(Math.min(GW - 0.5, end.x), end.y), ey = Y(Math.min(GW - 0.5, end.x), end.y), cz = cs * 1.5;
            x.drawImage(castleSprite(), ex - cz / 2, ey - cz * 0.75, cz, cz);
            if (st.castleFlash > 0) { x.fillStyle = `rgba(255,60,60,${Math.min(0.7, st.castleFlash * 2)})`; x.fillRect(ex - cz / 2, ey - cz * 0.75, cz, cz); }
            bar(x, ex - cz / 2, ey - cz * 0.88, cz, st.lives / st.maxLives, '#ff6b81');
            const spr = k => assetOf(k);
            const sel = st.sel;
            if (sel && sel.spec.range) { x.strokeStyle = 'rgba(255,255,255,0.7)'; x.setLineDash([6, 4]); x.beginPath(); x.arc(X(sel.x + 0.5, sel.y + 0.5), Y(sel.x + 0.5, sel.y + 0.5), (sel.spec.range + (sel.lv - 1) * 0.2 + (sel.awake ? 0.5 : 0)) * cs, 0, Math.PI * 2); x.stroke(); x.setLineDash([]); }
            // 塔
            for (const t of st.towers) {
                const s = t.awake && t.awakeSprite ? t.awakeSprite : spr(t.key), tx = X(t.x, t.y), ty = Y(t.x, t.y);
                const pop = Math.min(1, (st.time - (t.placed || 0)) * 5 + 0.2);
                if (t.spec.kind === 'aura') { x.fillStyle = `rgba(120,200,255,${0.08 + 0.04 * Math.sin(st.time * 3)})`; x.beginPath(); x.arc(tx + cs / 2, ty + cs / 2, t.spec.range * cs, 0, Math.PI * 2); x.fill(); }
                if (t.awake) { x.fillStyle = `rgba(255,159,243,${0.25 + 0.15 * Math.sin(st.time * 4)})`; x.beginPath(); x.arc(tx + cs / 2, ty + cs / 2, cs * 0.55, 0, Math.PI * 2); x.fill(); }
                x.fillStyle = 'rgba(0,0,0,0.25)'; x.beginPath(); x.ellipse(tx + cs / 2, ty + cs * 0.88, cs * 0.32, cs * 0.1, 0, 0, Math.PI * 2); x.fill();
                const sc = (0.9 - (t.recoil > 0 ? t.recoil * 0.08 : 0)) * pop, off = (cs - cs * sc) / 2;
                if (s) x.drawImage(s, tx + off, ty + off - cs * 0.03, cs * sc, cs * sc);
                if (t.hitT > 0) { x.fillStyle = 'rgba(255,255,255,0.45)'; x.fillRect(tx + 2, ty + 2, cs - 4, cs - 4); }
                if (t.lv > 1 || t.awake) { x.fillStyle = t.awake ? '#ff9ff3' : '#ffd700'; x.font = `bold ${Math.round(cs * 0.26)}px sans-serif`; x.textAlign = 'right'; x.fillText(t.awake ? '✨' : '★' + t.lv, tx + cs - 2, ty + cs - 3); }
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
                x.drawImage(enemySprite(e.t, frame), -sz / 2, -sz / 2, sz, sz);
                x.restore();
                if (e.hitT > 0) { x.globalAlpha = 0.55; x.fillStyle = '#fff'; x.beginPath(); x.arc(cx, cy, sz * 0.4, 0, Math.PI * 2); x.fill(); x.globalAlpha = 1; }
                if (e.slowT > 0) { x.fillStyle = 'rgba(150,220,255,0.3)'; x.beginPath(); x.arc(cx, cy, sz * 0.5, 0, Math.PI * 2); x.fill(); }
                if (st.stopT > 0 || e.stunT > 0) { x.strokeStyle = 'rgba(200,220,255,0.8)'; x.lineWidth = 2; x.strokeRect(cx - sz / 2, cy - sz / 2, sz, sz); }
                if (e.hp < e.max || e.t === 'boss') bar(x, cx - sz / 2, cy - sz / 2 - 6, sz, e.hp / e.max, e.t === 'boss' ? '#ff5f6d' : '#ffd166');
            }
            // 弾
            for (const s of st.shots) {
                if (s.delay > 0) continue;
                if (s.shell) {
                    const f = s.t / s.dur, gx = s.x0 + (s.x1 - s.x0) * f, gy = s.y0 + (s.y1 - s.y0) * f, h = Math.sin(f * Math.PI) * 1.4;
                    x.fillStyle = 'rgba(0,0,0,0.25)'; x.beginPath(); x.ellipse(X(gx, gy), Y(gx, gy), cs * 0.1, cs * 0.05, 0, 0, Math.PI * 2); x.fill();
                    x.save(); x.translate(X(gx, gy), Y(gx, gy) - h * cs); x.rotate(s.spin + f * 8);
                    x.fillStyle = s.sp.slow ? '#2d1b4e' : '#5b2d0e'; x.fillRect(-cs * 0.07, -cs * 0.15, cs * 0.14, cs * 0.3);
                    x.fillStyle = '#d93a3a'; x.fillRect(-cs * 0.07, -cs * 0.04, cs * 0.14, cs * 0.08);
                    x.fillStyle = '#ddd'; x.fillRect(-cs * 0.035, -cs * 0.2, cs * 0.07, cs * 0.06);
                    x.restore();
                    continue;
                }
                x.save(); x.translate(X(s.x, s.y), Y(s.x, s.y)); x.rotate(P ? Math.PI / 2 - s.ang : s.ang);
                x.fillStyle = s.sp.poison ? '#c59bff' : s.tw && s.tw.awake ? '#ffd1f5' : '#fffbe6';
                x.beginPath(); x.ellipse(0, 0, cs * 0.12, cs * 0.06, 0, 0, Math.PI * 2); x.fill();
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
                    for (let i = 1; i <= 6; i++) { const fx2 = sx0 + (bx - sx0) * i / 6, fy2 = sy0 + (tyy - sy0) * i / 6; x.lineTo(fx2 + (Math.random() - 0.5) * cs * 0.6, fy2 + (P ? 0 : 0)); }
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
            for (const n of st.nums) { x.globalAlpha = Math.min(1, n.life * 2); x.font = `bold ${Math.round(cs * (n.big ? 0.34 : 0.26))}px sans-serif`; x.lineWidth = 3; x.strokeStyle = 'rgba(0,0,0,0.7)'; x.strokeText(n.text, X(n.x, n.y), Y(n.x, n.y)); x.fillStyle = n.c; x.fillText(n.text, X(n.x, n.y), Y(n.x, n.y)); }
            x.globalAlpha = 1;
            if (st.stopT > 0) { x.fillStyle = 'rgba(120,150,255,0.15)'; x.fillRect(0, 0, c.width, c.height); }
            if (st.paused) { x.fillStyle = 'rgba(0,0,0,0.45)'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#fff'; x.font = `bold ${cs * 0.8}px sans-serif`; x.fillText('⏸ 一時停止', c.width / 2, c.height / 2); }
            x.restore();
            const next = !st.waveActive && st.wave > 0 ? `（次まで ${Math.ceil(st.auto)}秒）` : '';
            this.el.hud.textContent = `🏰 ウェーブ ${st.wave}${next}　❤ ${Math.max(0, st.lives)}/${st.maxLives}　💧 ${Math.floor(st.mana)}`;
            if (this.net && this._t % 15 === 0) this.renderNet();
            if ((this._t = (this._t || 0) + 1) % 10 === 0) { this.renderBar(); this.renderSkills(); if (st.sel && st.sel.spec.kind === 'block') this.renderPanel(); }
        }
    };
    // =====================================================================
    // 🌐 部屋（協力・対戦）
    // =====================================================================
    Object.assign(TD, {
        isMirror() { return !!(this.net && this.net.mode === 'coop' && !this.net.host); },
        cmd(c) { send({ type: 'xg_cmd', cmd: c }); snd('place', { gap: 60 }); },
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
            send({ type: 'xg_hello', prof: { deck: st.deck, ulv: st.ulv, gups: st.gups } });
            this.say(N.mode === 'coop' ? `🤝 ${N.names.length}人で協力！ みんなで城を守ろう（マナは1人ずつ・敵は人数で強い）` : `⚔ ${N.names.length}人で対戦！ ウェーブを守ると相手に敵を送る。最後まで城が残った人の勝ち`);
            this.renderNet();
        },
        netLoop(now) {
            const N = this.net, st = this.st;
            if (!N || !st || N.ended) return;
            if (N.mode === 'coop' && N.host && now - this._snapT >= 100) { this._snapT = now; this.netSnap(); }
            if (N.mode === 'vs' && now - this._stateT >= 1000) { this._stateT = now; send({ type: 'xg_state', wave: st.wave, lives: Math.max(0, st.lives), max: st.maxLives, kills: st.kills }); }
        },
        // host: 画面のようすを、ほかの人へ（1秒に10回）
        netSnap() {
            const st = this.st, r2 = v => Math.round(v * 100) / 100;
            const s = {
                w: st.wave, l: st.lives, ml: st.maxLives, wa: st.waveActive ? 1 : 0, au: r2(st.auto), so: r2(st.stopT), k: st.kills, q: st.spawnQ.length,
                pm: st.pm.map(m => Math.floor(m)), cd: st.pcd.map(c => [r2(c.thunder), r2(c.repair), r2(c.stop)]),
                tw: st.towers.map(t => [t.key, t.x, t.y, t.lv, t.awake ? 1 : 0, Math.round(t.hp), Math.round(t.maxHp), t.o || 0, t.spent, t.hitT > 0 ? 1 : 0]),
                en: st.enemies.map(e => [e.id, e.t, r2(e.x), r2(e.y), Math.round(e.hp), Math.round(e.max), e.dir, (e.slowT > 0 ? 1 : 0) | (e.stunT > 0 ? 2 : 0) | (e.hitT > 0 ? 4 : 0)]),
                sh: st.shots.filter(x => !(x.delay > 0)).slice(0, 80).map(x => x.shell ? [1, r2(x.x0), r2(x.y0), r2(x.x1), r2(x.y1), r2(x.t), x.dur, x.sp.slow ? 1 : 0] : [0, r2(x.x), r2(x.y), r2(x.ang), x.sp.poison ? 1 : 0]),
                fx: st.fx.slice(-30).map(f => f.bolt ? ['b', r2(f.x), r2(f.y), r2(f.t), f.max] : [f.line ? 'l' : f.boom ? 'o' : 'c', r2(f.x), r2(f.y), r2(f.r || 0), r2(f.t), f.max, f.c, r2(f.x2 || 0), r2(f.y2 || 0)]),
                ev: this.netEv.splice(0)
            };
            send({ type: 'xg_snap', s: JSON.stringify(s) });
        },
        // ほかの人の画面: host から来たようすを入れる（敵は前の場所から次の場所へなめらかに動かす）
        applySnap(s) {
            const st = this.st; if (!st) return;
            const prevW = st.wave, prevWa = st.waveActive;
            if (s.l < st.lives) { st.castleFlash = 0.35; st.shake = Math.max(st.shake, 0.25); }
            st.wave = s.w; st.lives = s.l; st.maxLives = s.ml; st.waveActive = !!s.wa; st.auto = s.au; st.stopT = s.so; st.kills = s.k;
            st.pm = s.pm; st.pcd = s.cd.map(c => ({ thunder: c[0], repair: c[1], stop: c[2] })); st.spawnQ = new Array(s.q).fill(null);
            const old = new Map(st.towers.map(t => [t.x + ',' + t.y, t]));
            st.towers = s.tw.map(([key, x, y, lv, aw, hp, mh, o, spent, hit]) => {
                let t = old.get(x + ',' + y);
                if (!t || t.key !== key) t = { key, x, y, placed: st.time, cd: 0, recoil: 0, haste: 0, power: 0, hitT: 0 };
                Object.assign(t, { spec: this.specFor(o, key), lv, hp, maxHp: mh, o, spent });
                if (hit) t.hitT = 0.1;
                if (aw && !t.awake) { t.awake = true; const a = awakenSprite(key); t.awakeSprite = a && a.sprite; t.awakeName = a && a.name; }
                return t;
            });
            if (st.sel) st.sel = st.towers.find(t => t.x === st.sel.x && t.y === st.sel.y) || null;
            const now = performance.now(), em = new Map(st.enemies.map(e => [e.id, e])), seen = new Set();
            st.enemies = s.en.map(([id, t, x, y, hp, max, dir, fl]) => {
                seen.add(id);
                let e = em.get(id);
                if (!e) e = { id, t, x, y, px: x, py: y, anim: Math.random() * 6 }; else { e.px = e.x; e.py = e.y; }
                Object.assign(e, { tx: x, ty: y, lt: now, hp, max, dir, slowT: fl & 1 ? 1 : 0, stunT: fl & 2 ? 1 : 0 });
                if (fl & 4) e.hitT = 0.08;
                return e;
            });
            for (const [id, e] of em) if (!seen.has(id)) this.burst(e.x, e.y, e.t === 'boss' ? '#ff5f6d' : '#e8d39a', e.t === 'boss' ? 30 : 8);
            st.shots = s.sh.map(a => a[0] ? { shell: true, x0: a[1], y0: a[2], x1: a[3], y1: a[4], t: a[5], dur: a[6], sp: { slow: !!a[7] }, spin: 0 } : { x: a[1], y: a[2], ang: a[3], sp: { poison: !!a[4] } });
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
                else if (c.a === 'awake' && t) this.awaken(t);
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
            const base = (18 * Math.pow(1.17, w - 1) + w * 5) * st.D.hp * 0.9;
            for (let i = 0; i < n; i++) { const t = types[i % kinds]; st.sendQ.push({ t, hp: base * ENEMY[t].hp }); }
            this.banner(`⚔ ${this.net.names[from] || '相手'} から敵が ${n}体 来る！`); snd('boss', { gap: 0 }); st.shake = 0.3;
        },
        netOver() {
            const st = this.st, N = this.net;
            if (N.mode === 'coop') { if (N.host) send({ type: 'xg_over', wave: st.wave, kills: st.kills }); }
            else { send({ type: 'xg_dead' }); this.dialog('🏰 城が落とされた…', `ウェーブ ${st.wave} まで守りました。
ほかの人の結果を待っています…`, [['ぬける', () => { this.leaveNet(); this.toSetup(); }]]); }
        },
        leaveNet() {
            if (!this.net) return;
            if (!this.net.ended) send({ type: 'xg_leave' });
            this.net = null; sndHook = null; remote = false;
            if (this.el.net) this.el.net.hidden = true;
        },
        renderNet() {
            const N = this.net, st = this.st, box = this.el.net; if (!N || !st || !box) return;
            box.innerHTML = '';
            N.names.forEach((nm, i) => {
                const d = document.createElement('span'); d.className = 'td-net-p' + (i === N.seat ? ' me' : '');
                if (N.mode === 'coop') d.textContent = `${i === N.seat ? '👤' : '👥'} ${nm}${i === N.seat ? '（あなた）' : ''}　💧${Math.floor((st.pm || [])[i] || 0)}${N.left && N.left[i] ? '（ぬけた）' : ''}`;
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
                    this.mapIdx = Math.max(0, Math.min(MAPS.length - 1, d.map | 0)); this.diff = DIFFS[d.diff] ? d.diff : 1;
                    this.specsBy = {};
                    this.net = { mode: d.mode === 'vs' ? 'vs' : 'coop', seat: d.seat, host: d.seat === d.host, names: d.names, opp: {}, alive: d.names.map(() => true), left: {}, ended: false };
                    this.start();
                    break;
                case 'xg_hello': if (N && d.prof && Array.isArray(d.prof.deck)) { const p = d.prof; this.specsBy[d.seat] = Object.fromEntries(p.deck.filter(k => typeof k === 'string' && unitDef(k).name).slice(0, DECK_MAX).map(k => [k, upgradedSpec(k, (p.ulv || {})[k] || 0, p.gups || {})])); if (d.seat === N.seat) this.specsBy[d.seat] = this.specs; } break;
                case 'xg_cmd': if (N && N.mode === 'coop' && N.host) this.remoteCmd(d.seat, d.cmd); break;
                case 'xg_snap': if (this.isMirror() && this.st) { try { this.applySnap(JSON.parse(d.s)); } catch (e) {} } break;
                case 'xg_state': if (N) { N.opp[d.seat] = { wave: d.wave, lives: d.lives, max: d.max, kills: d.kills }; } break;
                case 'xg_garbage': if (N && N.mode === 'vs') this.receive(d.n, d.wave, d.from); break;
                case 'xg_sent': if (N && d.to !== N.seat) this.say(`⚔ ${N.names[d.from]} → ${N.names[d.to]} に敵 ${d.n}体`); break;
                case 'xg_ko': if (N) { N.alive[d.seat] = false; if (d.seat !== N.seat) this.banner(`💥 ${N.names[d.seat]} の城が落ちた！`); this.renderNet(); } break;
                case 'xg_left': if (N) { N.left[d.seat] = true; this.say(`🚪 ${N.names[d.seat]} がぬけました（塔はそのまま）`); this.renderNet(); } break;
                case 'xg_end': {
                    if (!N || !this.st) return;
                    N.ended = true; this.st.over = true;
                    const st = this.st, back = [['部屋の一覧へ', () => { this.leaveNet(); this.close(); if (window.RoomsUI) RoomsUI.openFor('king'); }], ['キングへ', () => { this.leaveNet(); this.toSetup(); }]];
                    if (d.coop) {
                        try { if (window.SoundManager) SoundManager.sfx('ui', d.hostLeft ? 'error' : 'lose', { gap: 0 }); } catch (e) {}
                        this.dialog(d.hostLeft ? '部屋を作った人がぬけました' : '🏰 城が落とされた…', d.hostLeft ? 'ゲームはここで終わりです。' : `みんなで ウェーブ ${d.wave} まで守りました！
たおした敵: ${d.kills}体
👑 もらったコイン: ${st.earned}`, back);
                    } else {
                        const win = d.winner === N.seat;
                        try { if (window.SoundManager) SoundManager.sfx('ui', win ? 'win' : 'lose', { gap: 0 }); } catch (e) {}
                        if (win) this.addCoins(Math.round(50 * st.mult));
                        this.dialog(win ? '🏆 あなたの勝ち！' : d.winner >= 0 ? `🏆 ${N.names[d.winner]} の勝ち` : '引き分け', `ウェーブ ${st.wave}・たおした敵 ${st.kills}体${win ? `
👑 勝ったボーナス +${Math.round(50 * st.mult)}` : ''}`, back);
                    }
                    break;
                }
            }
        }
    });
    TD.ACH_LIST = ACH;
    TD.allUnitKeys = () => unitKeys().concat(secretKeys()); // 🛠 デバッグ用
    window.TowerDefense = TD;
})();
