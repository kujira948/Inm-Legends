// =====================================================================
// 🎨 スキン（2026-11-29・11-30 作り直し）: 🌟スターで買って、駒・石・牌・ミノ・ノーツの見た目を変える（見た目だけ・強さは変わらない）
//   ゲームごとに4つずつ。値段は 🌟1,000・2,500・5,000・10,000（COST）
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
    const COST = [1000, 2500, 5000, 10000];
    // sw: 見本の色（見本を描けないとき）・d: ゲームにわたす中身
    const CAT = {
        // 🏠 ホームの奥の背景（body の背景。上に黒をうすく重ねる）
        home: { icon: '🏠', name: 'ホーム', what: '奥の背景', items: [
            { id: 'sakura', name: '夜桜', sw: ['#2a0f1f', '#ff9ecf'], d: { img: 'skins/rh_sakura.jpg' } },
            { id: 'jelly', name: '深海のクラゲ', sw: ['#021a3a', '#78c8ff'], d: { img: 'skins/rh_jelly.jpg' } },
            { id: 'fireworks', name: '花火大会', sw: ['#04041a', '#ffd25a'], d: { img: 'skins/rh_fireworks.jpg' } },
            { id: 'aurora', name: 'オーロラ', sw: ['#020614', '#3cffa0'], d: { img: 'skins/rh_aurora.jpg' } }] },
        shogi: { icon: '☗', name: '将棋', what: '駒', items: [
            { id: 'kaya', name: '榧（かや）の駒', sw: ['#f7c873', '#c98a34', '#3a210c'] },
            { id: 'sakura', name: '桜の駒', sw: ['#fff5f9', '#f5b0c9', '#6a1f3a'] },
            { id: 'ice', name: '氷の駒', sw: ['#ffffff', '#a9d8f5', '#12405f'] },
            { id: 'urushi', name: '漆と金の駒', sw: ['#3a2222', '#0d0707', '#e8c45a'] }] },
        chess: { icon: '♟', name: 'チェス', what: '駒', items: [
            { id: 'wood', name: '木彫りの駒', sw: ['#f3d9ae', '#4a2610'], d: { img: 1 } },
            { id: 'ocean', name: 'ガラスの駒', sw: ['#d8f6ff', '#123a9e'], d: { img: 1 } },
            { id: 'marble', name: '大理石の駒', sw: ['#f4f4f6', '#1a2420'], d: { img: 1 } },
            { id: 'purple', name: 'ダイヤとアメジストの駒', sw: ['#ffffff', '#8a40d8'], d: { img: 1 } }] },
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
            { id: 'mono', name: 'オーロラ', sw: ['#020614', '#3cffa0', '#50dcff', '#c864ff'], d: { st: 'crystal', img: 'skins/rh_aurora.jpg', lanes: ['#3cffa0', '#50dcff', '#c864ff', '#8cffd0'], bg: ['#020614', '#0c1a32'] } }] },
        king: { icon: '🏰', name: 'キングディフェンス', what: 'マップ', items: [
            { id: 'candy', name: 'おかしの国', sw: ['#ffd1e8', '#fff5d6', '#ff8fc8'], d: { gimg: 'skins/king_candy_g.png', pimg: 'skins/king_candy_p.png', g1: '#ffd1e8', g2: '#ffc4e1', p1: '#fff5d6', p2: '#ffeec2', edge: '#ff8fc8', deco: ['#ff6fa8', '#8fd3ff', '#ffffff'] } },
            { id: 'ice', name: '氷の国', sw: ['#cdeffd', '#7fb8e6', '#ffffff'], d: { gimg: 'skins/king_ice_g.png', pimg: 'skins/king_ice_p.png', g1: '#cdeffd', g2: '#bfe7fa', p1: '#7fb8e6', p2: '#74aedd', edge: '#ffffff', deco: ['#ffffff', '#9fe8ff', '#b3e5fc'] } },
            { id: 'lava', name: '溶岩の国', sw: ['#3a1a12', '#ff7a2f', '#ffd36a'], d: { gimg: 'skins/king_lava_g.png', pimg: 'skins/king_lava_p.png', g1: '#3a1a12', g2: '#33160f', p1: '#ff7a2f', p2: '#f06a22', edge: '#ffd36a', deco: ['#ff3d00', '#ffab00', '#ffe082'], dark: true } },
            { id: 'neon', name: 'ネオンの国', sw: ['#0d0b24', '#2a1f5e', '#00e5ff', '#ff00ff'], d: { gimg: 'skins/king_neon_g.png', pimg: 'skins/king_neon_p.png', g1: '#0d0b24', g2: '#120f30', p1: '#2a1f5e', p2: '#33266e', edge: '#00e5ff', deco: ['#ff00ff', '#00e5ff', '#39ff14'], dark: true } }] }
    };
    Object.values(CAT).forEach(G => G.items.forEach((it, i) => { it.cost = COST[i]; }));
    const ORDER = ['home', 'shogi', 'chess', 'reversi', 'mahjong', 'block', 'rhythm', 'king'];
    const ONLINE = ['shogi', 'chess', 'reversi', 'mahjong', 'block']; // 相手の画面にも出るゲーム
    // 前にあって、なくなったスキン（いなむーの盤・農園の景色）。買っていたらスターで返す
    const OLD_COST = { 'inamu:sakura': 1000, 'inamu:ocean': 2500, 'inamu:gold': 5000, 'inamu:neon': 10000, 'farm:sakura': 1000, 'farm:sunset': 2500, 'farm:night': 5000, 'farm:gold': 10000 };
    const load = () => { let v = null; try { v = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {} v = v || {}; return { own: v.own || {}, on: v.on || {} }; };
    const save = v => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) {} };
    const itemOf = (game, id) => (CAT[game] && typeof id === 'string' && CAT[game].items.find(i => i.id === id)) || null;
    const snd = k => { try { if (window.SoundManager) SoundManager.sfx('ui', k, { gap: 0 }); } catch (e) {} };
    const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };

    // 見本（本物の駒・石・牌・ミノ・ノーツの見た目で）。id が null なら標準
    const PREVIEW = {
        shogi(id) { const w = mk('div', 'sk-pv sk-pv-shogi'); ['王', '飛'].forEach(t => { const c = mk('div', 'sk-pv-cell'); c.appendChild(mk('div', 'bg-piece bg-piece-shogi' + (id ? ' sk-' + id : ''), t)); w.appendChild(c); }); return w; },
        chess(id) { const w = mk('div', 'sk-pv sk-pv-chess'); [['K', 0, 'bg-cw', 'bg-light', '\u2654'], ['Q', 1, 'bg-cb', 'bg-dark', '\u265B']].forEach(([t, o, c, sq, g]) => { const cell = mk('div', 'sk-pv-cell ' + sq), pe = mk('div', `bg-piece bg-piece-chess ${c}`, g + '\uFE0E'); if (id) Skins.chessPiece(pe, id, o, t); cell.appendChild(pe); w.appendChild(cell); }); return w; },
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

    const Skins = {
        CAT, COST, ORDER, ONLINE, PREVIEW, image,
        // つけているスキンの id（買っていないもの・ないものは null）
        on(game) { const v = load(), id = v.on[game]; return id && v.own[game + ':' + id] && itemOf(game, id) ? id : null; },
        data(game) { return this.dataOf(game, this.on(game)); },
        // id のスキンの中身（相手のスキンにも使う）。ないものは null
        dataOf(game, id) { const it = itemOf(game, id); return it ? (it.d || it.id) : null; },
        // 駒・石に付ける class（ないスキンなら ''）
        cls(game, id) { return itemOf(game, id) ? ' sk-' + id : ''; },
        // ♟ チェスの駒を絵にする（o: 0 白・1 黒・t: K Q R B N P）。絵は skins/chess/（tools/gen_skins.py）
        chessPiece(pe, id, o, t) { if (!itemOf('chess', id) || !/^[KQRBNP]$/.test(t)) return false; pe.classList.add('sk-img', 'sk-' + id); pe.style.backgroundImage = `url(skins/chess/${id}_${o ? 'b' : 'w'}_${t}.webp)`; return true; },
        valid(game, id) { return !!itemOf(game, id); },
        owned(game, id) { return !!load().own[game + ':' + id]; },
        // サーバーに送る、つけているスキン（相手の画面に出すもの）
        mine() { const o = {}; ONLINE.forEach(g => { const id = this.on(g); if (id) o[g] = id; }); return o; },
        sendMine() { try { if (typeof socket !== 'undefined' && socket && socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: 'skins', skins: this.mine() })); } catch (e) {} },
        // 買う（もう持っていたら、つけるだけ）。買えたら true
        buy(game, id) {
            const it = itemOf(game, id); if (!it) return false;
            const v = load(), k = game + ':' + id;
            if (!v.own[k]) {
                if (!window.Meta || !Meta.spend(it.cost)) { snd('error'); return false; }
                v.own[k] = Date.now();
                try { if (window.Meta) Meta.toast(`🎨 スキン「${it.name}」を手に入れた！（${CAT[game].name}）`); } catch (e) {}
                snd('achieve');
            }
            v.on[game] = id; save(v); this.apply(game); this.sendMine();
            return true;
        },
        // つける（id が null なら標準にもどす）
        equip(game, id) {
            const v = load();
            if (id && !v.own[game + ':' + id]) return false;
            v.on[game] = id || null; save(v); this.apply(game); this.sendMine(); snd('click');
            return true;
        },
        // 自分の画面だけで決まるもの（ブロックの自分の盤・リズム）。駒・石・牌は、ゲームが席ごとに Skins.on / 相手のスキンを見る
        apply(game) {
            const d = this.data(game);
            try {
                if (game === 'home') { const b = document.body.style; if (d && d.img) { b.background = `linear-gradient(rgba(0, 0, 0, 0.35), rgba(0, 0, 0, 0.35)), url(${d.img}) center / cover no-repeat fixed, #000`; } else b.background = ''; document.body.classList.toggle('sk-home', !!(d && d.img)); } // ホームの画面（#menu）を、すけるように（styles.css）
                else if (game === 'block' && window.BlockGame && BlockGame.skin) BlockGame.skin(d);
                else if (game === 'rhythm' && window.RhythmGame && RhythmGame.skin) RhythmGame.skin(d);
            } catch (e) {}
        },
        applyAll() { ORDER.forEach(g => this.apply(g)); },
        // なくなったスキン（いなむー・農園）を買っていたら、スターで返す
        refundOld() {
            const v = load(); let n = 0;
            Object.keys(v.own).forEach(k => { if (OLD_COST[k]) { n += OLD_COST[k]; delete v.own[k]; } });
            delete v.on.inamu; delete v.on.farm;
            if (!n) return 0;
            save(v);
            try { if (window.Meta && Meta.refund) Meta.refund(n, 'いなむー・農園のスキンがなくなったので、返しました'); } catch (e) {}
            return n;
        },
        // ---------------- 🎨 スキンの画面 ----------------
        open(game) {
            this.refundOld();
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
            box.appendChild(mk('div', 'sk-head', `🌟 ${stars.toLocaleString()}　見た目だけ変わります。対戦の相手にも見えます`));
            const tabs = mk('div', 'sk-tabs');
            ORDER.forEach(g => { const b = mk('button', 'sk-tab' + (g === this.tab ? ' on' : ''), CAT[g].icon); b.title = CAT[g].name; const n = CAT[g].items.filter(i => this.owned(g, i.id)).length; if (n) b.appendChild(mk('i', '', String(n))); b.onclick = () => { this.tab = g; this.confirm = null; snd('click'); this.render(box); }; tabs.appendChild(b); });
            box.appendChild(tabs);
            const G = CAT[this.tab], cur = this.on(this.tab);
            G.items.forEach(it => { if (it.d) { image(it.d.img); image(it.d.sheet); image(it.d.gimg); } }); // 見本の画像を先に読みこむ
            box.appendChild(mk('div', 'sk-title', `${G.icon} ${G.name}の${G.what}`));
            const grid = mk('div', 'sk-grid');
            // 標準
            const def = mk('div', 'sk-card' + (!cur ? ' on' : ''));
            def.appendChild(this.swatch(this.tab, null));
            def.appendChild(mk('b', '', '標準'));
            const db = mk('button', 'sk-btn' + (!cur ? ' on' : ''), !cur ? '✅ 使用中' : 'もどす'); db.disabled = !cur; db.onclick = () => { this.equip(this.tab, null); this.render(box); }; def.appendChild(db);
            grid.appendChild(def);
            G.items.forEach(it => {
                const own = this.owned(this.tab, it.id), on = cur === it.id;
                const c = mk('div', 'sk-card' + (on ? ' on' : '') + (own ? ' own' : ''));
                c.appendChild(this.swatch(this.tab, it));
                c.appendChild(mk('b', '', it.name));
                let b;
                if (on) { b = mk('button', 'sk-btn on', '✅ 使用中'); b.disabled = true; }
                else if (own) { b = mk('button', 'sk-btn', 'つける'); b.onclick = () => { this.equip(this.tab, it.id); this.render(box); }; }
                else if (this.confirm === it.id) { b = mk('button', 'sk-btn buy sure', `本当に買う？ 🌟${it.cost.toLocaleString()}`); b.onclick = () => { this.confirm = null; this.buy(this.tab, it.id); this.render(box); }; }
                else { b = mk('button', 'sk-btn buy', `🌟${it.cost.toLocaleString()}`); b.disabled = stars < it.cost; b.onclick = () => { this.confirm = it.id; snd('click'); this.render(box); }; }
                c.appendChild(b);
                grid.appendChild(c);
            });
            box.appendChild(grid);
        }
    };
    window.Skins = Skins;
    try { Skins.applyAll(); } catch (e) {}
    // Meta（スター）が使えるようになってから、なくなったスキンの分を返す
    setTimeout(() => { try { Skins.refundOld(); } catch (e) {} }, 1500);
})();
