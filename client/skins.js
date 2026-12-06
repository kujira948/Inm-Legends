// =====================================================================
// 🎨 スキン（2026-11-29・11-30 作り直し）: 🌟スターで買って、駒・石・牌・ミノ・ノーツの見た目を変える（見た目だけ・強さは変わらない）
//   世界ごとに4つずつ。値段は 🌟1,000・2,500・5,000・10,000（COST）
//   いなむー・農園では使わない（11-30。前に買った分はスターで返す: OLD_COST）
//   保存: inamu_skins = { own: { 'block:neon': 買った時 }, on: { block: 'neon' } }（アカウントにも保存される）
//   👀 相手からも見える: つけているスキンは register_player / skins でサーバーへ送る（Skins.mine()）。
//      部屋の対戦が始まると、サーバーが bg_start / xg_start / mj_start の skins: [席ごとのスキン] で全員に配る。
//      それぞれのゲームは、駒・石・牌・盤を「その持ち主の席のスキン」で描く（CPU は標準）
//   それぞれのゲームへのつなぎ方:
//     将棋・チェス（boardgames.js）・リバーシ（reversi.js）: 駒・石に class "sk-<id>"（色は styles.css）
//     麻雀（mahjong.js）: 牌の絵を Skins.dataOf('mahjong', id) の色で描く（裏・面・ふち）
//     ブロック（block.js）: ミノの色と形（pal・st）。相手の盤は相手のスキン
//     リズム（rhythm.js）: ノーツの形と、レーン・背景の色（オンラインはない）
//     キング（td.js）: マップの地面と道（画像）
//     ホーム: body の背景（奥の背景）
//   画面: Skins.open(ゲーム) … ゲームのページの「🎨 スキン」・右上の 🎨 から。見本は本物の駒・牌・ミノで描く（PREVIEW）
//   🖼 画像（11-30）: 木目・氷・漆・宝石・金属・星空・牌の裏の模様・リズムの背景は client/skins/ の画像（tools/gen_skins.py で作る）。
//      駒・石は styles.css、牌の裏は d.img、リズムの背景は d.img、ブロックの盤の模様は d.bg。キャンバスで使う画像は Skins.image(場所)
// =====================================================================
(function () {
    'use strict';
    const KEY = 'inamu_skins';
    // 2026-12-01: 全部半分に（前は 1000・2500・5000・10000）。前に買った人には、差額のスターを1回だけ返す（refundHalf）
    const COST = [500, 1250, 2500, 5000], COST_BEFORE = [1000, 2500, 5000, 10000];
    const KING_COST = [0, 250, 500, 1000]; // 🏰 キングのユニットのスキン: ★1・★2・★3 のユニット
    // sw: 見本の色（見本を描けないとき）・d: ゲームにわたす中身
    const CAT = {
        // 🏠 ホームの奥の背景（body の背景。上に黒をうすく重ねる）
        home: { icon: '🏠', name: 'ホーム', what: '奥の背景', items: [
            { id: 'sakura', name: '夜桜', sw: ['#2a0f1f', '#ff9ecf'], d: { img: 'skins/rh_sakura.jpg' } },
            { id: 'jelly', name: '深海のクラゲ', sw: ['#021a3a', '#78c8ff'], d: { img: 'skins/rh_jelly.jpg' } },
            { id: 'fireworks', name: '花火大会', sw: ['#04041a', '#ffd25a'], d: { img: 'skins/rh_fireworks.jpg' } },
            { id: 'aurora', name: '月の静寂', sw: ['#03040e', '#cfd8ff'], d: { img: 'skins/rh_moon.jpg' } }] },
        shogi: { icon: '☗', name: '将棋', what: '駒', items: [
            { id: 'kaya', name: '榧（かや）の駒', sw: ['#f7c873', '#c98a34', '#3a210c'] },
            { id: 'sakura', name: '桜の駒', sw: ['#fff5f9', '#f5b0c9', '#6a1f3a'] },
            { id: 'ice', name: '氷の駒', sw: ['#ffffff', '#a9d8f5', '#12405f'] },
            { id: 'urushi', name: '漆と金の駒', sw: ['#3a2222', '#0d0707', '#e8c45a'] }] },
        // ♟ チェスは盤のスキン（2026-12-02 から。前は駒）: 明るいマスと暗いマスの絵（skins/cb_*.webp・tools/gen_skins.py の chess_boards）。自分の画面の盤だけ変わる
        chess: { icon: '♟', name: 'チェス', what: '盤', items: [
            { id: 'wood', name: '木の盤', sw: ['#f4ddb2', '#5a3418'], d: { board: 1 } },
            { id: 'ocean', name: '海のガラスの盤', sw: ['#dff8ff', '#062a55'], d: { board: 1 } },
            { id: 'marble', name: '大理石の盤', sw: ['#ffffff', '#0b3328'], d: { board: 1 } },
            { id: 'purple', name: '星空とアメジストの盤', sw: ['#c9b2f5', '#0c0a2a'], d: { board: 1 } }] },
        reversi: { icon: '⚫', name: 'リバーシ', what: '石', items: [
            { id: 'wood', name: '木の石', sw: ['#f0d2a0', '#4a2a12'] },
            { id: 'blue', name: 'サファイアの石', sw: ['#dff3ff', '#0b2a6e'] },
            { id: 'night', name: '月と夜空の石', sw: ['#fff8d0', '#141a3a'] },
            { id: 'gold', name: '金と銀の石', sw: ['#f0f0f5', '#111', '#d4af37'] }] },
        mahjong: { icon: '🀄', name: '麻雀', what: '牌', items: [
            { id: 'blue', name: '麻の葉の牌', sw: ['#fbf8ef', '#1f5fa8'], d: { back: '#1f5fa8', img: 'skins/mj_blue.png' } },
            { id: 'red', name: '青海波の牌', sw: ['#fbf8ef', '#b02a2a'], d: { back: '#b02a2a', img: 'skins/mj_red.png' } },
            { id: 'purple', name: '亀甲の牌', sw: ['#fbf8ef', '#6b3fb5'], d: { back: '#6b3fb5', img: 'skins/mj_purple.png' } },
            { id: 'black', name: '七宝と金の牌', sw: ['#fff8e0', '#111', '#d4af37'], d: { back: '#151515', rim: '#d4af37', face: '#fff8e0', side: '#d9b860', frame: '#b08a20', img: 'skins/mj_black.png' } }] },
        block: { icon: '🟦', name: 'ブロック', what: 'ミノ', items: [
            { id: 'pastel', name: 'キャンディ', sw: ['#7fd8ff', '#ffe066', '#d4a0ff', '#ff9eb4'], d: { st: 'img', sheet: 'skins/bk_candy.webp', pal: { I: '#7fd8ff', O: '#ffe066', T: '#d4a0ff', S: '#8ef0a6', Z: '#ff9eb4', J: '#8fa8ff', L: '#ffbd7a', G: '#8a8f99' } } },
            { id: 'mono', name: 'おもちゃブロック', sw: ['#2f9bff', '#ffd21f', '#ff3b3b', '#3ccf5a'], d: { st: 'img', sheet: 'skins/bk_toy.webp', pal: { I: '#2f9bff', O: '#ffd21f', T: '#a64dff', S: '#3ccf5a', Z: '#ff3b3b', J: '#2f5bff', L: '#ff8a1f', G: '#9aa0a8' } } },
            { id: 'neon', name: 'ネオン管', sw: ['#00f0ff', '#fff200', '#ff00ff', '#39ff14'], d: { st: 'img', sheet: 'skins/bk_tube.webp', pal: { I: '#00f0ff', O: '#fff200', T: '#ff00ff', S: '#39ff14', Z: '#ff073a', J: '#3d7bff', L: '#ff9100', G: '#a0a0c0' } } },
            { id: 'jewel', name: '宝石', sw: ['#00bcd4', '#ffc400', '#9c27b0', '#e0002a'], d: { st: 'img', sheet: 'skins/bk_gem.webp', pal: { I: '#00bcd4', O: '#ffc400', T: '#9c27b0', S: '#00c853', Z: '#e0002a', J: '#2962ff', L: '#ff6d00', G: '#7d8491' } } }] },
        rhythm: { icon: '🎵', name: 'リズム', what: 'ノーツ', items: [
            { id: 'sakura', name: '夜桜', sw: ['#2a0f1f', '#ff9ecf', '#ffd6ea'], d: { st: 'petal', img: 'skins/rh_sakura.jpg', lanes: ['#ff9ecf', '#ffc1e3', '#ffd6ea', '#ff7eb6'], bg: ['#2a0f1f', '#4a1b36'] } },
            { id: 'ocean', name: '深海のクラゲ', sw: ['#021a3a', '#ff78dc', '#78c8ff'], d: { st: 'jelly', img: 'skins/rh_jelly.jpg', lanes: ['#ff78dc', '#78c8ff', '#be8cff', '#78ffdc'], bg: ['#021a2e', '#010612'] } },
            { id: 'fire', name: '花火大会', sw: ['#04041a', '#ff5a78', '#ffd25a', '#78dcff'], d: { st: 'spark', img: 'skins/rh_fireworks.jpg', lanes: ['#ff5a78', '#ffd25a', '#78dcff', '#be78ff'], bg: ['#04041a', '#1e1432'] } },
            { id: 'mono', name: '月の静寂', sw: ['#03040e', '#cfd8ff', '#6f7fb8'], d: { st: 'veil', img: 'skins/rh_moon.jpg', lanes: ['#cfd8ff', '#a9c4ff', '#d9c8ff', '#bfe9ff'], bg: ['#03040e', '#0c1030'] } }] },
        // 🏰 キングはユニットごとのスキン（2026-12-02 から。前はマップ）: id はユニットのキー。いくつでも同時につけられる（v.ku）。絵は td.js の unitSkinSprite
        king: { icon: '🏰', name: 'キングディフェンス', what: 'ユニット', multi: true, items: [
            { id: 'TRI_FIRE', name: '不死鳥の三角', rar: 1, sw: ['#ffd27a', '#ff4d1a'], d: { st: 'flame', c: ['#ffd27a', '#ff4d1a', '#fff3c4'] } },
            { id: 'DIA_WATER', name: 'しずくのひし形', rar: 1, sw: ['#bff0ff', '#2f8bff'], d: { st: 'ripple', c: ['#bff0ff', '#2f8bff', '#ffffff'] } },
            { id: 'SQ_GRASS', name: '森の四角', rar: 1, sw: ['#c8ff9a', '#2fae4a'], d: { st: 'leaf', c: ['#c8ff9a', '#2fae4a', '#f4ffe8'] } },
            { id: 'CIR_LIGHT', name: '天使の輪の円', rar: 1, sw: ['#fff6c2', '#ffc93a'], d: { st: 'halo', c: ['#fff6c2', '#ffc93a', '#ffffff'] } },
            { id: 'HEX_NONE', name: '歯車の六角', rar: 1, sw: ['#f2f4f8', '#8a93a6'], d: { st: 'gear', c: ['#f2f4f8', '#8a93a6', '#ffffff'] } },
            { id: 'PEN_FIRE', name: '火山の五角', rar: 2, sw: ['#ffb347', '#c0200a'], d: { st: 'volcano', c: ['#ffb347', '#c0200a', '#ffe9b0'] } },
            { id: 'OCT_WATER', name: '雪の結晶の八角', rar: 2, sw: ['#ffffff', '#7fd0ff'], d: { st: 'frost', c: ['#ffffff', '#7fd0ff', '#e8f8ff'] } },
            { id: 'CROSS_GRASS', name: '毒きのこの十字', rar: 2, sw: ['#d58cff', '#5fd35a'], d: { st: 'spore', c: ['#d58cff', '#5fd35a', '#f6e6ff'] } },
            { id: 'STAR_DARK', name: '流れ星の星', rar: 2, sw: ['#e2d0ff', '#7a4dff'], d: { st: 'comet', c: ['#e2d0ff', '#7a4dff', '#ffffff'] } },
            { id: 'RING_NONE', name: '土星の輪', rar: 2, sw: ['#ffe2b0', '#c79a5a'], d: { st: 'orbit', c: ['#ffe2b0', '#c79a5a', '#fffaf0'] } },
            { id: 'WALL_WATER', name: '滝の壁', rar: 2, sw: ['#d6f6ff', '#1e7fd6'], d: { st: 'falls', c: ['#d6f6ff', '#1e7fd6', '#ffffff'] } },
            { id: 'PILLAR_LIGHT', name: '神殿の柱', rar: 3, sw: ['#fffbe6', '#e8b020'], d: { st: 'beam', c: ['#fffbe6', '#e8b020', '#ffffff'] } },
            { id: 'HEPT_DARK', name: 'ブラックホールの七角', rar: 3, sw: ['#c49bff', '#2a0b5e'], d: { st: 'void', c: ['#c49bff', '#5a1fc0', '#f0e6ff'] } },
            { id: 'PRISM', name: 'オーロラのプリズム', rar: 3, sw: ['#7fffd4', '#ff7ad9', '#7ab8ff'], d: { st: 'rainbow', c: ['#7fffd4', '#ff7ad9', '#ffffff'] } }] },
        kingOld: { items: [{ id: 'candy' }, { id: 'ice' }, { id: 'lava' }, { id: 'neon' }] } // 前のマップのスキン（返すためだけ。下で消す）
    };
    // 前のキングのマップのスキン（買っていたらスターで返す・refundOld）
    const KING_OLD = CAT.kingOld.items.map(i => i.id); delete CAT.kingOld;
    Object.values(CAT).forEach(G => G.items.forEach((it, i) => { it.cost = G.multi ? KING_COST[it.rar || 1] : COST[i]; }));
    const ORDER = ['home', 'shogi', 'chess', 'reversi', 'mahjong', 'block', 'rhythm', 'king'];
    const ONLINE = ['shogi', 'chess', 'reversi', 'mahjong', 'block']; // 相手の画面にも出るゲーム
    // 前にあって、なくなったスキン（いなむーの盤・農園の景色）。買っていたらスターで返す
    const OLD_COST = { 'inamu:sakura': 1000, 'inamu:ocean': 2500, 'inamu:gold': 5000, 'inamu:neon': 10000, 'farm:sakura': 1000, 'farm:sunset': 2500, 'farm:night': 5000, 'farm:gold': 10000 };

    const load = () => { let v = null; try { v = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {} v = v || {}; return { own: v.own || {}, on: v.on || {}, ku: v.ku || {}, half: !!v.half }; };
    const save = v => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) {} };
    const itemOf = (game, id) => (CAT[game] && typeof id === 'string' && CAT[game].items.find(i => i.id === id)) || null;
    const snd = k => { try { if (window.SoundManager) SoundManager.sfx('ui', k, { gap: 0 }); } catch (e) {} };
    const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };

    // 見本（本物の駒・石・牌・ミノ・ノーツの見た目で）。id が null なら標準
    const PREVIEW = {
        shogi(id) { const w = mk('div', 'sk-pv sk-pv-shogi'); ['王', '飛'].forEach(t => { const c = mk('div', 'sk-pv-cell'); c.appendChild(mk('div', 'bg-piece bg-piece-shogi' + (id ? ' sk-' + id : ''), t)); w.appendChild(c); }); return w; },
        chess(id) { // 4×2 マスの小さな盤（駒は2つ）
            const w = mk('div', 'sk-pv sk-pv-chess bg-board-chess' + (id ? ' skb-' + id : ''));
            for (let y = 0; y < 2; y++) for (let x = 0; x < 4; x++) { const cell = mk('div', 'sk-pv-cell ' + ((x + y) % 2 ? 'bg-dark' : 'bg-light')); cell.style.backgroundPosition = `${-x * 22}px ${-y * 22}px`; if (y === 1 && x === 1) cell.appendChild(mk('div', 'bg-piece bg-piece-chess bg-cw', '\u2654\uFE0E')); if (y === 0 && x === 2) cell.appendChild(mk('div', 'bg-piece bg-piece-chess bg-cb', '\u265B\uFE0E')); w.appendChild(cell); }
            return w;
        },
        king(id) { // ユニットの絵（動く）。左が標準・右がスキン
            const c = mk('canvas', 'sk-pv sk-pv-canvas'); c.width = 132; c.height = 60;
            let f = 0; const t0 = Date.now(), tick = () => { if (!c.isConnected && Date.now() - t0 > 2000) return; try { if (window.TowerDefense && TowerDefense.skinPreview) TowerDefense.skinPreview(c, id, f++); } catch (e) {} setTimeout(tick, 90); };
            tick(); return c;
        },
        reversi(id) { const w = mk('div', 'sk-pv sk-pv-reversi'); ['rv-black', 'rv-white'].forEach(c => { const cell = mk('div', 'sk-pv-cell'); cell.appendChild(mk('div', `rv-disc ${c}${id ? ' sk-' + id : ''}`)); w.appendChild(cell); }); return w; },
        mahjong(id) { const w = mk('div', 'sk-pv sk-pv-mahjong'); if (window.MahjongArt) ['back', 33 * 4, 4 * 4].forEach(t => w.appendChild(MahjongArt.img(t, 'sk-pv-tile', false, id))); return w; },
        block(id) { const c = mk('canvas', 'sk-pv sk-pv-canvas'); c.width = 132; c.height = 60; if (window.BlockGame && BlockGame.preview) BlockGame.preview(c, Skins.dataOf('block', id)); return c; },
        home(id) { const it = itemOf('home', id), w = mk('div', 'sk-pv sk-pv-home'); w.style.background = it ? `url(${it.d.img}) center / cover` : '#000'; if (!it) w.textContent = '標準'; return w; },
        rhythm(id) { const c = mk('canvas', 'sk-pv sk-pv-canvas'); c.width = 132; c.height = 60; if (window.RhythmGame && RhythmGame.preview) RhythmGame.preview(c, Skins.dataOf('rhythm', id)); return c; }
    };

    // 🖼 キャンバスで使う画像（読みこみ終わったら、スキンの画面を描き直す）
    const IMGS = {};
    function image(src) {
        if (!src) return null;
        let im = IMGS[src];
        if (!im) { im = IMGS[src] = new Image(); im.onload = () => { try { if (Skins.box && document.body.contains(Skins.box)) Skins.render(Skins.box); } catch (e) {} }; im.src = src; }
        return im.complete && im.naturalWidth ? im : null;
    }

    // =====================================================================
    // ✨ スキンのパーティクル（2026-12-01）: スキンごとに、専用のつぶ（花びら・氷・金・木くず・あわ・火花・雪・火の粉・…）
    //   画面いっぱいの透明なキャンバス（#skin-fx・ゲームの上・ダイアログの下）にまとめて描く。ホームの背景は奥のキャンバス（#skin-amb）
    //   Skins.fxAt(ゲーム, スキン, 要素か {x, y}, 大きさ) … その場所でパッ・Skins.ambient(…) … ずっと少しずつ（ホーム・キングのマップ）
    // =====================================================================
    const THEME = {
        'shogi:kaya': { s: 'chip', c: ['#ffd98a', '#e9a94a', '#fff3c4'], n: 14 },
        'shogi:sakura': { s: 'petal', c: ['#ffb7d5', '#ffd6e8', '#ff8fbf'], n: 16 },
        'shogi:ice': { s: 'shard', c: ['#ffffff', '#cdeffd', '#7fd0ff'], n: 16 },
        'shogi:urushi': { s: 'glint', c: ['#ffd700', '#fff3a0', '#e8c45a'], n: 18 },
        'chess:wood': { s: 'chip', c: ['#f3d9ae', '#8a5530', '#d2a468'], n: 14 },
        'chess:ocean': { s: 'bubble', c: ['#bff4ff', '#7fd8f0', '#ffffff'], n: 12 },
        'chess:marble': { s: 'dust', c: ['#ffffff', '#c8ccd4', '#8a8f99'], n: 18 },
        'chess:purple': { s: 'glint', c: ['#ffffff', '#d8b0ff', '#8a40d8'], n: 18 },
        'reversi:wood': { s: 'chip', c: ['#f0d2a0', '#6a4020', '#c99a5e'], n: 12 },
        'reversi:blue': { s: 'glint', c: ['#9fd0ff', '#ffffff', '#3d7bff'], n: 14 },
        'reversi:night': { s: 'star', c: ['#fff8d0', '#c8d0ff', '#ffffff'], n: 14 },
        'reversi:gold': { s: 'coin', c: ['#ffd700', '#e0e0ea', '#fff3a0'], n: 10 },
        'mahjong:blue': { s: 'confetti', c: ['#3d7ccf', '#7fb6ef', '#ffffff'], n: 12 },
        'mahjong:red': { s: 'confetti', c: ['#c94a4a', '#f08a7a', '#ffffff'], n: 12 },
        'mahjong:purple': { s: 'confetti', c: ['#8a5cd6', '#b99af0', '#ffffff'], n: 12 },
        'mahjong:black': { s: 'glint', c: ['#d4af37', '#fff3a0', '#ffffff'], n: 14 },
        'block:pastel': { s: 'confetti', c: ['#7fd8ff', '#ffe066', '#d4a0ff', '#ff9eb4', '#8ef0a6'], n: 16 },
        'block:mono': { s: 'brick', c: ['#2f9bff', '#ffd21f', '#ff3b3b', '#3ccf5a'], n: 12 },
        'block:neon': { s: 'spark', c: ['#00f0ff', '#ff00ff', '#39ff14', '#fff200'], n: 16 },
        'block:jewel': { s: 'glint', c: ['#ffffff', '#00bcd4', '#ffc400', '#9c27b0'], n: 16 },
        'rhythm:sakura': { s: 'petal', c: ['#ffb7d5', '#ffd6e8', '#ffffff'], n: 7 },
        'rhythm:ocean': { s: 'bubble', c: ['#9fe8ff', '#ff9ee0', '#ffffff'], n: 6 },
        'rhythm:fire': { s: 'spark', c: ['#ff5a78', '#ffd25a', '#78dcff', '#ffffff'], n: 9 },
        'rhythm:mono': { s: 'mote', c: ['#ffffff', '#cfd8ff', '#a9c4ff'], n: 6 },
        'king:TRI_FIRE': { s: 'ember', c: ['#ffd27a', '#ff4d1a', '#ff8a00'], n: 12 },
        'king:DIA_WATER': { s: 'bubble', c: ['#bff0ff', '#2f8bff', '#ffffff'], n: 10 },
        'king:SQ_GRASS': { s: 'petal', c: ['#c8ff9a', '#2fae4a', '#7fe08e'], n: 10 },
        'king:CIR_LIGHT': { s: 'glint', c: ['#fff6c2', '#ffc93a', '#ffffff'], n: 12 },
        'king:HEX_NONE': { s: 'chip', c: ['#f2f4f8', '#8a93a6', '#c0c6d2'], n: 12 },
        'king:PEN_FIRE': { s: 'ember', c: ['#ffb347', '#c0200a', '#ff6a00'], n: 16 },
        'king:OCT_WATER': { s: 'snow', c: ['#ffffff', '#cdeffd', '#7fd0ff'], n: 14 },
        'king:CROSS_GRASS': { s: 'bubble', c: ['#d58cff', '#5fd35a', '#f6e6ff'], n: 12 },
        'king:STAR_DARK': { s: 'glint', c: ['#e2d0ff', '#7a4dff', '#ffffff'], n: 14 },
        'king:RING_NONE': { s: 'dust', c: ['#ffe2b0', '#c79a5a', '#fffaf0'], n: 14 },
        'king:WALL_WATER': { s: 'bubble', c: ['#d6f6ff', '#1e7fd6', '#ffffff'], n: 14 },
        'king:PILLAR_LIGHT': { s: 'glint', c: ['#fffbe6', '#e8b020', '#ffffff'], n: 18 },
        'king:HEPT_DARK': { s: 'spark', c: ['#c49bff', '#5a1fc0', '#f0e6ff'], n: 16 },
        'king:PRISM': { s: 'confetti', c: ['#7fffd4', '#ff7ad9', '#7ab8ff', '#fff078'], n: 18 },
        'home:sakura': { s: 'petal', c: ['#ffb7d5', '#ffd6e8', '#ff8fbf'], n: 10 },
        'home:jelly': { s: 'bubble', c: ['#9fe8ff', '#ff9ee0', '#be8cff'], n: 10 },
        'home:fireworks': { s: 'spark', c: ['#ff5a78', '#ffd25a', '#78dcff', '#be78ff'], n: 24 },
        'home:aurora': { s: 'mote', c: ['#ffffff', '#cfd8ff', '#a9c4ff'], n: 6 }
    };

    // 🏠 ホームの背景の動き（2026-12-02）: 絵の上に重ねて、場面ごとに動かす（奥のキャンバス #skin-amb）
    //   夜桜: 月の光がゆっくり明るくなったり暗くなったり・深海: 光の筋がゆらぐ・花火: 下から打ち上がって開く・月の静寂: 星がまたたき、湖の光の道がきらめく
    const STARS = Array.from({ length: 70 }, (_, i) => { const r = (n => () => (n = (n * 16807) % 2147483647) / 2147483647)(i * 7919 + 13); return { x: r(), y: r() * 0.6, s: 0.6 + r() * 1.4, p: r() * 6.28, sp: 0.6 + r() * 1.6 }; });
    const SCENES = {
        sakura(x, W, H, t) {
            const a = 0.07 + 0.05 * Math.sin(t * 0.5), g = x.createRadialGradient(W * 0.76, H * 0.22, 10, W * 0.76, H * 0.22, H * 0.7);
            g.addColorStop(0, `rgba(255,225,240,${a})`); g.addColorStop(1, 'rgba(255,225,240,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
        },
        jelly(x, W, H, t) {
            for (let k = 0; k < 5; k++) {
                const cx = W * (0.1 + 0.2 * k) + Math.sin(t * 0.18 + k * 1.7) * W * 0.06, top = 26 + 20 * Math.sin(t * 0.3 + k), bot = 120 + 60 * Math.sin(t * 0.22 + k * 2.1);
                const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, `rgba(150,220,255,${0.07 + 0.03 * Math.sin(t * 0.7 + k)})`); g.addColorStop(1, 'rgba(150,220,255,0)');
                x.fillStyle = g; x.beginPath(); x.moveTo(cx - top, 0); x.lineTo(cx + top, 0); x.lineTo(cx + bot + H * 0.25, H); x.lineTo(cx - bot + H * 0.25, H); x.closePath(); x.fill();
            }
        },
        fireworks(x, W, H, t, sc) {
            sc.rk = sc.rk || []; sc.next = sc.next === undefined ? t + 0.5 : sc.next;
            if (t > sc.next) { sc.next = t + 0.9 + Math.random() * 1.6; sc.rk.push({ x: W * (0.12 + Math.random() * 0.76), y: H, ty: H * (0.12 + Math.random() * 0.3), v: H * (0.75 + Math.random() * 0.3) }); }
            sc.rk = sc.rk.filter(r => {
                r.y -= r.v * (sc.dt || 0.016); r.v *= 0.985;
                x.strokeStyle = 'rgba(255,230,180,0.8)'; x.lineWidth = 2; x.beginPath(); x.moveTo(r.x, r.y); x.lineTo(r.x + Math.sin(r.y * 0.05) * 2, r.y + 26); x.stroke();
                if (r.y <= r.ty) { const th = THEME['home:fireworks']; for (let i = 0; i < th.n + 8; i++) FX.parts.push(FX.make(th, r.x, r.y, 1.3, true, false)); return false; }
                return true;
            });
        },
        aurora(x, W, H, t) { // 月の静寂
            for (const s of STARS) { const a = 0.25 + 0.6 * (0.5 + 0.5 * Math.sin(t * s.sp + s.p)); x.fillStyle = `rgba(220,228,255,${a})`; x.beginPath(); x.arc(s.x * W, s.y * H, s.s, 0, Math.PI * 2); x.fill(); }
            const cx = W * 0.5, y0 = H * 0.68;
            for (let i = 0; i < 26; i++) { const yy = y0 + Math.pow(i / 26, 1.3) * H * 0.32, w = 6 + i * 2.2, fl = 0.5 + 0.5 * Math.sin(t * 3 + i * 1.9); x.fillStyle = `rgba(210,220,255,${0.05 + 0.12 * fl})`; x.fillRect(cx - w / 2 + Math.sin(t * 1.3 + i) * (4 + i * 0.6), yy, w * (0.3 + 0.7 * fl), 1.5); }
        }
    };
    const FX = {
        layers: {}, parts: [], amb: [], raf: 0, last: 0, scene: null, // scene: { id, on() } ホームの背景の動き
        layer(back) {
            const id = back ? 'skin-amb' : 'skin-fx';
            if (this.layers[id] && document.body.contains(this.layers[id].cv)) return this.layers[id];
            const cv = document.createElement('canvas'); cv.id = id; cv.setAttribute('aria-hidden', 'true');
            document.body.appendChild(cv);
            const L = this.layers[id] = { cv, x: cv.getContext('2d'), back };
            const fit = () => { const d = window.Gfx ? Gfx.dpr(2) : Math.min(2, window.devicePixelRatio || 1); cv.width = innerWidth * d; cv.height = innerHeight * d; cv.style.width = innerWidth + 'px'; cv.style.height = innerHeight + 'px'; L.d = d; };
            fit(); window.addEventListener('resize', fit);
            return L;
        },
        // つぶを1つ（形ごとに動き方がちがう）
        make(th, x, y, sc, back, ambient) {
            const R = Math.random, col = th.c[Math.floor(R() * th.c.length)], a = R() * Math.PI * 2;
            const p = { x, y, s: th.s, col, rot: R() * 6.28, vr: (R() - 0.5) * 8, life: 1, max: 1, size: (3 + R() * 3) * sc, ax: 0, ay: 0, vx: 0, vy: 0, ph: R() * 6.28, back };
            const sp = (lo, hi) => (lo + R() * (hi - lo)) * sc;
            switch (th.s) {
                case 'petal': p.vx = ambient ? sp(-30, 30) : Math.cos(a) * sp(40, 120); p.vy = ambient ? sp(25, 60) : Math.sin(a) * sp(40, 120) - 40; p.ay = 50; p.life = p.max = ambient ? 9 : 1.8; p.size = sp(4, 7); break;
                case 'bubble': p.vx = ambient ? sp(-10, 10) : Math.cos(a) * sp(20, 70); p.vy = ambient ? -sp(20, 50) : -sp(40, 110); p.life = p.max = ambient ? 10 : 1.4; p.size = sp(3, 8); break;
                case 'spark': { const v = sp(140, 340); p.vx = Math.cos(a) * v; p.vy = Math.sin(a) * v; p.ay = 160; p.life = p.max = 0.75; p.size = sp(1.5, 2.5); break; }
                case 'star': case 'glint': { const v = sp(30, 140); p.vx = Math.cos(a) * v; p.vy = Math.sin(a) * v; p.ay = th.s === 'star' ? 30 : 0; p.life = p.max = th.s === 'star' ? 1.1 : 0.8; p.size = sp(4, 8); break; }
                case 'snow': p.vx = ambient ? sp(-12, 12) : Math.cos(a) * sp(20, 80); p.vy = ambient ? sp(15, 40) : Math.sin(a) * sp(20, 80); p.ay = ambient ? 0 : 40; p.life = p.max = ambient ? 12 : 1.5; p.size = sp(1.5, 3.2); break;
                case 'mote': { const v = sp(10, 45); p.vx = ambient ? sp(-6, 6) : Math.cos(a) * v; p.vy = ambient ? -sp(6, 18) : Math.sin(a) * v - 15; p.life = p.max = ambient ? 9 : 1.6; p.size = sp(1.2, 2.6); break; } // 光の粒（月の静寂）: ゆっくり浮かぶ
                case 'ember': p.vx = sp(-25, 25); p.vy = -sp(30, 90); p.life = p.max = ambient ? 4 : 1.3; p.size = sp(1.5, 3); break;
                case 'dust': { const v = sp(20, 90); p.vx = Math.cos(a) * v; p.vy = Math.sin(a) * v - 20; p.ay = 20; p.life = p.max = 1.0; p.size = sp(1.5, 3); break; }
                case 'coin': p.vx = sp(-90, 90); p.vy = -sp(160, 300); p.ay = 600; p.life = p.max = 1.1; p.size = sp(4, 6); break;
                case 'brick': case 'chip': case 'shard': case 'confetti': default: p.vx = Math.cos(a) * sp(60, 200); p.vy = Math.sin(a) * sp(60, 200) - sp(60, 160); p.ay = th.s === 'confetti' ? 260 : 520; p.life = p.max = th.s === 'confetti' ? 1.4 : 0.9; p.size = th.s === 'brick' ? sp(4, 6) : sp(3, 6);
            }
            return p;
        },
        burst(th, x, y, sc) {
            if (!th || this.reduce()) return;
            sc = sc || 1;
            for (let i = 0; i < Math.round(th.n * Math.min(1.5, sc) * (window.Gfx ? Gfx.fx() : 1)); i++) this.parts.push(this.make(th, x, y, sc, false, false));
            if (th.s === 'spark' && sc >= 1) for (let i = 0; i < 6; i++) this.parts.push(Object.assign(this.make(th, x, y, sc * 0.6, false, false), { col: '#ffffff' }));
            if (this.parts.length > 900) this.parts.splice(0, this.parts.length - 900);
            this.go();
        },
        // ずっと出す（ホームの背景・キングのマップ）。rect() が null を返したら止まる
        ambient(key, th, rect, rate, back) { this.amb = this.amb.filter(a => a.key !== key); if (th && !this.reduce()) { this.amb.push({ key, th, rect, rate, back, acc: 0, fw: 0 }); this.go(); } },
        reduce() { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } },
        go() { if (!this.raf) { this.last = performance.now(); this.raf = requestAnimationFrame(t => this.tick(t)); } },
        tick(now) {
            const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now;
            // ずっと出すもの
            this.amb = this.amb.filter(a => {
                const r = a.rect(); if (r === null) return false; a.live = !!r; if (!r) return true; // null: やめる・false: いまは休む
                a.acc += dt * a.rate * (window.Gfx ? Gfx.fx() : 1); // 🖥 画質 中・低は へらす
                if (a.th.s === 'spark' && a.back) { a.fw -= dt; if (a.fw <= 0) { a.fw = 1.2 + Math.random() * 2.2; const x = r.left + r.width * (0.1 + Math.random() * 0.8), y = r.top + r.height * (0.1 + Math.random() * 0.4); for (let i = 0; i < a.th.n; i++) this.parts.push(this.make(a.th, x, y, 1.2, true, false)); } return true; }
                while (a.acc >= 1) {
                    a.acc -= 1;
                    const up = a.th.s === 'bubble' || a.th.s === 'ember' || a.th.s === 'mote';
                    const x = r.left + Math.random() * r.width, y = up ? r.bottom + 6 : r.top - 6;
                    const p = this.make(a.th, x, y, 1, a.back, true); p.clip = a.back ? null : r; this.parts.push(p);
                }
                return true;
            });
            for (const p of this.parts) { p.vx += p.ax * dt; p.vy += p.ay * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; p.life -= dt; if (p.s === 'petal' || p.s === 'snow' || p.s === 'bubble') p.x += Math.sin(now / 500 + p.ph) * 18 * dt; }
            this.parts = this.parts.filter(p => p.life > 0 && p.y < innerHeight + 40 && p.y > -60);
            for (const back of [false, true]) {
                // 軽量化（2026-12-02）: 何も描かないとき（ゲームの画面で休んでいるとき）は、全画面を毎回消さない
                const has = this.parts.some(p => !!p.back === back) || this.amb.some(a => !!a.back === back && a.live);
                const id = back ? 'skin-amb' : 'skin-fx'; if (!has && (!this.layers[id] || !this.layers[id].dirty)) continue;
                const L = this.layer(back), x = L.x;
                x.setTransform(L.d, 0, 0, L.d, 0, 0); x.clearRect(0, 0, innerWidth, innerHeight); L.dirty = has;
                if (back && this.scene && SCENES[this.scene.id] && this.scene.on()) { this.scene.dt = dt; try { SCENES[this.scene.id](x, innerWidth, innerHeight, now / 1000, this.scene); } catch (e) {} }
                for (const p of this.parts) if (!!p.back === back) this.draw(x, p, now);
            }
            if (this.parts.length || this.amb.length) this.raf = requestAnimationFrame(t => this.tick(t));
            else { this.raf = 0; for (const id in this.layers) { const L = this.layers[id]; L.x.setTransform(1, 0, 0, 1, 0, 0); L.x.clearRect(0, 0, L.cv.width, L.cv.height); } }
        },
        draw(x, p, now) {
            if (p.clip && (p.x < p.clip.left || p.x > p.clip.right || p.y < p.clip.top || p.y > p.clip.bottom)) return;
            const k = p.life / p.max, al = Math.min(1, k * 2.2, (p.max - p.life) * 8 + 0.2);
            x.save(); x.globalAlpha = al; x.translate(p.x, p.y); x.fillStyle = p.col; x.strokeStyle = p.col;
            const s = p.size;
            switch (p.s) {
                case 'petal': x.rotate(p.rot); x.beginPath(); x.ellipse(0, 0, s, s * 0.55, 0, 0, Math.PI * 2); x.fill(); break;
                case 'bubble': x.lineWidth = 1.2; x.beginPath(); x.arc(0, 0, s, 0, Math.PI * 2); x.stroke(); x.globalAlpha = al * 0.7; x.fillStyle = '#fff'; x.beginPath(); x.arc(-s * 0.35, -s * 0.35, s * 0.25, 0, Math.PI * 2); x.fill(); break;
                case 'spark': { const v = Math.hypot(p.vx, p.vy) || 1, L = Math.min(18, v * 0.05); x.rotate(Math.atan2(p.vy, p.vx)); x.shadowColor = p.col; x.shadowBlur = 8; x.lineWidth = s; x.lineCap = 'round'; x.beginPath(); x.moveTo(-L, 0); x.lineTo(0, 0); x.stroke(); break; }
                case 'star': case 'glint': { const tw = p.s === 'glint' ? 0.6 + 0.4 * Math.sin(now / 60 + p.ph) : 1, r = s * tw; x.shadowColor = p.col; x.shadowBlur = 6; x.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, rr = i % 2 ? r * 0.28 : r; x.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } x.closePath(); x.fill(); break; }
                case 'mote': { const tw = 0.55 + 0.45 * Math.sin(now / 700 + p.ph); x.globalAlpha = al * tw; x.shadowColor = p.col; x.shadowBlur = 12; x.beginPath(); x.arc(0, 0, s, 0, Math.PI * 2); x.fill(); break; }
                case 'snow': case 'dust': x.shadowColor = p.col; x.shadowBlur = 4; x.beginPath(); x.arc(0, 0, s, 0, Math.PI * 2); x.fill(); break;
                case 'ember': { const fl = 0.6 + 0.4 * Math.sin(now / 40 + p.ph); x.globalAlpha = al * fl; x.shadowColor = p.col; x.shadowBlur = 10; x.beginPath(); x.arc(0, 0, s, 0, Math.PI * 2); x.fill(); break; }
                case 'coin': x.scale(Math.abs(Math.cos(now / 90 + p.ph)) + 0.15, 1); x.beginPath(); x.arc(0, 0, s, 0, Math.PI * 2); x.fill(); x.strokeStyle = 'rgba(120,80,0,0.6)'; x.lineWidth = 1; x.stroke(); break;
                case 'brick': x.rotate(p.rot); x.fillRect(-s / 2, -s / 2, s, s); x.strokeStyle = 'rgba(0,0,0,0.4)'; x.lineWidth = 1; x.strokeRect(-s / 2, -s / 2, s, s); x.fillStyle = 'rgba(255,255,255,0.5)'; x.beginPath(); x.arc(0, 0, s * 0.22, 0, Math.PI * 2); x.fill(); break;
                case 'shard': x.rotate(p.rot); x.beginPath(); x.moveTo(0, -s); x.lineTo(s * 0.45, s * 0.6); x.lineTo(-s * 0.45, s * 0.6); x.closePath(); x.fill(); x.globalAlpha = al * 0.8; x.strokeStyle = '#ffffff'; x.lineWidth = 0.8; x.stroke(); break;
                case 'confetti': x.rotate(p.rot); x.scale(1, Math.cos(now / 120 + p.ph)); x.fillRect(-s / 2, -s * 0.3, s, s * 0.6); break;
                default: x.rotate(p.rot); x.fillRect(-s / 2, -s * 0.3, s, s * 0.6); // chip
            }
            x.restore();
        }
    };
    // 要素（か {x, y}）のまん中でパッ
    function fxAt(game, id, el, sc) {
        const th = THEME[game + ':' + id]; if (!th || !el) return;
        let x, y; if (el.getBoundingClientRect) { const r = el.getBoundingClientRect(); if (!r.width) return; x = r.left + r.width / 2; y = r.top + r.height / 2; } else { x = el.x; y = el.y; }
        FX.burst(th, x, y, sc || 1);
    }

    const Skins = {
        CAT, COST, ORDER, ONLINE, PREVIEW, image, FX, THEME, fxAt,
        // ✨ その席の人のスキンのつぶ（相手のスキンも出る）。ないときは何もしない
        fx(game, id, el, sc) { if (id && itemOf(game, id)) fxAt(game, id, el, sc); },
        // つけているスキンの id（買っていないもの・ないものは null）
        on(game) { if (this.trying && this.trying.game === game) return this.trying.id; if (CAT[game] && CAT[game].multi) return null; const v = load(), id = v.on[game]; return id && v.own[game + ':' + id] && itemOf(game, id) ? id : null; },
        // 👀 試着（2026-12-02・リズム）: 買う前に、そのスキンで1曲遊べる（保存しない・曲が終わったら、もとにもどる）
        tryOn(game, id) {
            if (game !== 'rhythm' || !itemOf(game, id) || !window.RhythmGame) return;
            this.trying = { game, id, at: Date.now() }; this.apply(game);
            const m = document.getElementById('hub-popup'); if (m) m.classList.add('hidden');
            RhythmGame.open(); RhythmGame.songIdx = 0; RhythmGame.diff = Math.min(RhythmGame.diff || 0, 2); RhythmGame.start();
            try { if (window.Meta) Meta.toast(`👀 「${itemOf(game, id).name}」を試着中（この曲が終わるまで）`); } catch (e) {}
        },
        endTry(game) { if (!this.trying || this.trying.game !== game || Date.now() - (this.trying.at || 0) < 300) return; this.trying = null; this.apply(game); },
        data(game) { return this.dataOf(game, this.on(game)); },
        // id のスキンの中身（相手のスキンにも使う）。ないものは null
        dataOf(game, id) { const it = itemOf(game, id); return it ? (it.d || it.id) : null; },
        // 駒・石に付ける class（ないスキンなら ''）
        cls(game, id) { return itemOf(game, id) ? ' sk-' + id : ''; },
        // 🏰 キングのユニットのスキン（つけているものだけ。毎フレーム呼ばれるので、覚えておいたものを返す）
        kingSkin(key) { if (!this._king) this.apply('king'); return this._king[key] || null; },
        kingOn(key) { return !!this.kingSkin(key); },
        valid(game, id) { return !!itemOf(game, id); },
        owned(game, id) { return !!load().own[game + ':' + id]; },
        // サーバーに送る、つけているスキン（相手の画面に出すもの）
        mine() { const o = {}; ONLINE.forEach(g => { const id = this.on(g); if (id) o[g] = id; }); return o; },
        sendMine() { try { if (typeof socket !== 'undefined' && socket && socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: 'skins', skins: this.mine() })); } catch (e) {} },
        // 買う（もう持っていたら、つけるだけ）。買えたら true
        buy(game, id) {
            const it = itemOf(game, id); if (!it) return false;
            this.refundHalf(); // 値下げの前に買った分を先に返す（このあと新しい値段で買ったものは、返さない）
            const v = load(), k = game + ':' + id;
            if (!v.own[k]) {
                if (!window.Meta || !Meta.spend(it.cost)) { snd('error'); return false; }
                v.own[k] = Date.now();
                try { if (window.Meta) Meta.toast(`🎨 スキン「${it.name}」を手に入れた！（${CAT[game].name}）`); } catch (e) {}
                snd('achieve');
            }
            if (CAT[game].multi) v.ku[id] = true; else v.on[game] = id;
            save(v); this.apply(game); this.sendMine();
            try { const el = this.box && this.box.querySelector('.sk-card.on .sk-sw, .sk-card.on .sk-pv'); setTimeout(() => { const e2 = this.box && this.box.querySelector('.sk-card.on .sk-demo'); fxAt(game, id, e2 || el || { x: innerWidth / 2, y: innerHeight / 2 }, 1.3); }, 30); } catch (e) {}
            return true;
        },
        // つける（id が null なら標準にもどす）
        equip(game, id) {
            const v = load();
            if (id && !v.own[game + ':' + id]) return false;
            if (CAT[game] && CAT[game].multi) { if (id) { if (v.ku[id]) delete v.ku[id]; else v.ku[id] = true; } else v.ku = {}; } // 🏰 つける・はずす（押すたびに）
            else v.on[game] = id || null;
            save(v); this.apply(game); this.sendMine(); snd('click');
            return true;
        },
        // 自分の画面だけで決まるもの（ブロックの自分の盤・リズム）。駒・石・牌は、ゲームが席ごとに Skins.on / 相手のスキンを見る
        apply(game) {
            const id = this.on(game), d = this.data(game); // id: ホームの背景の場面（2026-12-03: これがなくて途中で止まり、すけない・動かなかった）
            try {
                if (game === 'home') {
                    // 🏠 奥の背景: ゆっくり動く絵（#skin-bg）＋ 専用のつぶ（奥のキャンバス）。ホームの画面（#menu）は、すけるように（styles.css）
                    let bg = document.getElementById('skin-bg');
                    if (d && d.img) { if (!bg) { bg = document.createElement('div'); bg.id = 'skin-bg'; document.body.prepend(bg); } bg.style.backgroundImage = `linear-gradient(rgba(0, 0, 0, 0.35), rgba(0, 0, 0, 0.35)), url(${d.img})`; bg.dataset.sk = id; }
                    else if (bg) bg.remove();
                    document.body.classList.toggle('sk-home', !!(d && d.img));
                    this.homeSee();
                    const home = () => document.querySelector('.mg-root:not([hidden])') ? false : { left: 0, top: 0, right: innerWidth, bottom: innerHeight, width: innerWidth, height: innerHeight };
                    FX.ambient('home', d && d.img && id !== 'fireworks' ? THEME['home:' + id] : null, home, 2.2, true);
                    FX.scene = d && d.img ? { id, on: () => !!home() } : null; // 場面ごとの動き（花火は打ち上げも、ここで）
                    if (FX.scene && id === 'fireworks') FX.ambient('home', { s: 'none', c: ['#fff'], n: 0 }, home, 0, true); // 動かしつづけるため
                }
                else if (game === 'king') { const v = load(), m = {}; CAT.king.items.forEach(it => { if (v.ku[it.id] && v.own['king:' + it.id]) m[it.id] = it.d; }); this._king = m; if (window.TowerDefense && TowerDefense.skinChanged) TowerDefense.skinChanged(); }
                else if (game === 'block' && window.BlockGame && BlockGame.skin) BlockGame.skin(d);
                else if (game === 'rhythm' && window.RhythmGame && RhythmGame.skin) RhythmGame.skin(d);
            } catch (e) {}
        },
        applyAll() { ORDER.forEach(g => this.apply(g)); },
        // 🏠 ホームの透明度（背景のスキンをつけているとき、うしろがどれくらい見えるか）。0〜90%・はじめは80%（2026-12-06 20 → 80）
        homeSeeVal() { try { const v = localStorage.getItem('inamu_home_see'); return v === null ? 80 : Math.max(0, Math.min(90, +v || 0)); } catch (e) { return 80; } },
        homeSee(v) {
            if (v !== undefined) try { localStorage.setItem('inamu_home_see', String(v)); } catch (e) {}
            const t = this.homeSeeVal() / 100; document.documentElement.style.setProperty('--home-see', t);
            document.querySelectorAll('.home-see-val').forEach(e => { e.textContent = Math.round(t * 100) + '%'; });
            document.querySelectorAll('.home-see-range').forEach(e => { if (+e.value !== Math.round(t * 100)) e.value = Math.round(t * 100); });
        },
        homeSeeRow() {
            const row = mk('div', 'home-see-row'); row.append(mk('span', '', '🏠 ホームの透明度'));
            const r = mk('input', 'home-see-range'); r.type = 'range'; r.min = 0; r.max = 90; r.step = 5; r.value = this.homeSeeVal(); r.oninput = () => this.homeSee(+r.value);
            row.append(r, mk('b', 'home-see-val', this.homeSeeVal() + '%')); return row;
        },
        // 💸 値下げの前に買ったスキン: 差額を1回だけ返す
        refundHalf() {
            const v = load(); if (v.half) return 0;
            let n = 0;
            Object.keys(v.own).forEach(k => { const [g, id] = k.split(':'); const G = CAT[g]; if (!G) return; const i = G.items.findIndex(it => it.id === id); if (i >= 0) n += COST_BEFORE[i] - COST[i]; });
            v.half = true; save(v);
            if (n) try { if (window.Meta && Meta.refund) Meta.refund(n, 'スキンが半額になったので、差額を返しました'); } catch (e) {}
            return n;
        },
        // なくなったスキン（いなむー・農園）を買っていたら、スターで返す
        refundOld() {
            const v = load(); let n = 0;
            Object.keys(v.own).forEach(k => { if (OLD_COST[k]) { n += OLD_COST[k]; delete v.own[k]; } });
            KING_OLD.forEach((id, i) => { const k = 'king:' + id; if (v.own[k]) { n += v.half ? COST[i] : COST_BEFORE[i]; delete v.own[k]; } }); // 🏰 前のキングのマップ（買った値段で返す）
            delete v.on.inamu; delete v.on.farm; if (KING_OLD.includes(v.on.king)) delete v.on.king;
            if (!n) return 0;
            save(v);
            try { if (window.Meta && Meta.refund) Meta.refund(n, 'なくなったスキン（キングのマップなど）の分を返しました'); } catch (e) {}
            return n;
        },
        // ---------------- 🎨 スキンの画面 ----------------
        open(game) {
            this.refundOld(); this.refundHalf();
            this.tab = CAT[game] ? game : (CAT[this.tab] ? this.tab : ORDER[0]);
            const box = document.createElement('div'); box.className = 'sk-box'; this.box = box;
            const m = window.Hub && Hub.popup('🎨 スキン', '', box);
            if (m) m.dataset.kind = 'skins';
            this.render(box);
        },
        swatch(game, it) {
            let pv = null;
            try { if (PREVIEW[game]) pv = PREVIEW[game](it ? it.id : null); } catch (e) { pv = null; }
            if (pv) return pv;
            if (!it) return mk('div', 'sk-sw sk-sw-def', '標準');
            const sw = mk('div', 'sk-sw'); sw.style.background = `linear-gradient(135deg, ${it.sw.join(', ')})`; return sw;
        },
        render(box) {
            box.innerHTML = '';
            const stars = window.Meta ? Meta.stars() : 0;
            box.appendChild(mk('div', 'sk-head', `🌟 ${stars.toLocaleString()}　見た目・動き・つぶが変わります（強さは同じ）。駒・石・牌・ミノは対戦の相手にも見えます。見本を押すと、つぶが出ます`));
            const tabs = mk('div', 'sk-tabs');
            ORDER.forEach(g => { const b = mk('button', 'sk-tab' + (g === this.tab ? ' on' : ''), CAT[g].icon); b.title = CAT[g].name; const n = CAT[g].items.filter(i => this.owned(g, i.id)).length; if (n) b.appendChild(mk('i', '', String(n))); b.onclick = () => { this.tab = g; this.confirm = null; snd('click'); this.render(box); }; tabs.appendChild(b); });
            box.appendChild(tabs);
            const G = CAT[this.tab], cur = this.on(this.tab), multi = !!G.multi;
            G.items.forEach(it => { if (it.d) { image(it.d.img); image(it.d.sheet); image(it.d.gimg); } }); // 見本の画像を先に読みこむ
            if (this.tab === 'home') { box.appendChild(this.homeSeeRow()); box.appendChild(mk('div', 'sk-note', 'ホームの透明度: 背景のスキンが、ホームのうしろにどれくらい見えるか（0%で見えない）')); }
            box.appendChild(mk('div', 'sk-title', `${G.icon} ${G.name}の${G.what}` + (multi ? '（ユニットごとに、いくつでもつけられる）' : '')));
            const grid = mk('div', 'sk-grid');
            if (!multi) {
            // 標準
            const def = mk('div', 'sk-card' + (!cur ? ' on' : ''));
            def.appendChild(this.swatch(this.tab, null));
            def.appendChild(mk('b', '', '標準'));
            const db = mk('button', 'sk-btn' + (!cur ? ' on' : ''), !cur ? '✅ 使用中' : 'もどす'); db.disabled = !cur; db.onclick = () => { this.equip(this.tab, null); this.render(box); }; def.appendChild(db);
            grid.appendChild(def);
            }
            G.items.forEach(it => {
                const own = this.owned(this.tab, it.id), on = multi ? this.kingOn(it.id) : cur === it.id;
                const c = mk('div', 'sk-card' + (on ? ' on' : '') + (own ? ' own' : ''));
                const sw = this.swatch(this.tab, it); sw.title = '押すと、このスキンのつぶが出ます'; sw.classList.add('sk-demo'); sw.onclick = () => fxAt(this.tab, it.id, sw, 1.2);
                c.appendChild(sw);
                c.appendChild(mk('b', '', it.name));
                let b;
                if (on && multi) { b = mk('button', 'sk-btn on', '✅ 使用中（はずす）'); b.onclick = () => { this.equip(this.tab, it.id); this.render(box); }; }
                else if (on) { b = mk('button', 'sk-btn on', '✅ 使用中'); b.disabled = true; }
                else if (own) { b = mk('button', 'sk-btn', 'つける'); b.onclick = () => { this.equip(this.tab, it.id); this.render(box); }; }
                else if (this.confirm === it.id) { b = mk('button', 'sk-btn buy sure', `本当に買う？ 🌟${it.cost.toLocaleString()}`); b.onclick = () => { this.confirm = null; this.buy(this.tab, it.id); this.render(box); }; }
                else { b = mk('button', 'sk-btn buy', `🌟${it.cost.toLocaleString()}`); b.disabled = stars < it.cost; b.onclick = () => { this.confirm = it.id; snd('click'); this.render(box); }; }
                c.appendChild(b);
                if (this.tab === 'rhythm' && !own) { const tr = mk('button', 'sk-btn sk-try', '👀 試着（1曲遊ぶ）'); tr.onclick = () => this.tryOn('rhythm', it.id); c.appendChild(tr); }
                grid.appendChild(c);
            });
            box.appendChild(grid);
        }
    };
    window.Skins = Skins;
    try { Skins.applyAll(); } catch (e) {}
    // ≡ メニューの「ホームの透明度」
    const seeSide = () => { const box = document.getElementById('home-see-side'); if (box && !box.firstChild) box.appendChild(Skins.homeSeeRow()); Skins.homeSee(); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', seeSide); else seeSide();
    // Meta（スター）が使えるようになってから、なくなったスキンの分を返す
    setTimeout(() => { try { Skins.refundOld(); Skins.refundHalf(); } catch (e) {} }, 1500);
})();
