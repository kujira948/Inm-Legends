// =====================================================================
// 🎨 スキン（2026-11-29）: 全部のゲームの見た目を、🌟スターで買って変えられる（見た目だけ・強さは変わらない）
//   ゲームごとに4つずつ。値段は 🌟1,000・2,500・5,000・10,000（COST）
//   保存: inamu_skins = { own: { 'block:neon': 買った時 }, on: { block: 'neon' } }（アカウントにも保存される）
//   それぞれのゲームへのつなぎ方（apply）:
//     いなむー: main.js の BoardTheme（対戦の盤）が Skins.on('inamu') の盤を使う
//     キング: td.js の start() が Skins.data('king') のマップの色を使う
//     農園: idle.js の draw() が Skins.data('farm') の空・地面の色を使う
//     ブロック: BlockGame.skin(ミノの色)・リズム: RhythmGame.skin(レーンの色・背景)
//     将棋・チェス・リバーシ・麻雀: <body data-sk-shogi="…"> などを付けて、styles.css の色に切りかえる
//   画面: Skins.open(ゲーム) … ゲームのページの「🎨 スキン」・右上の 🎨 から
// =====================================================================
(function () {
    'use strict';
    const KEY = 'inamu_skins';
    const COST = [1000, 2500, 5000, 10000];
    // sw: 見本の色（画面に出す）・d: ゲームにわたす中身
    const CAT = {
        inamu: { icon: '🥤', name: 'いなむーレジェンズ', what: '対戦の盤', items: [
            { id: 'sakura', name: '桜の盤', sw: ['#2a1424', '#5a2a44', '#ffb7d5'] },
            { id: 'ocean', name: '深海の盤', sw: ['#03223a', '#0a4a6e', '#7fe3ff'] },
            { id: 'gold', name: '黄金の盤', sw: ['#2a1f05', '#5a4210', '#ffd700'] },
            { id: 'neon', name: 'ネオンの盤', sw: ['#05010f', '#12052b', '#00f0ff', '#ff00ff'] }] },
        king: { icon: '🏰', name: 'キングディフェンス', what: 'マップの色', items: [
            { id: 'candy', name: 'おかしの国', sw: ['#ffd1e8', '#fff5d6', '#ff8fc8'], d: { g1: '#ffd1e8', g2: '#ffc4e1', p1: '#fff5d6', p2: '#ffeec2', edge: '#ff8fc8', deco: ['#ff6fa8', '#8fd3ff', '#ffffff'] } },
            { id: 'ice', name: '氷の国', sw: ['#cdeffd', '#7fb8e6', '#ffffff'], d: { g1: '#cdeffd', g2: '#bfe7fa', p1: '#7fb8e6', p2: '#74aedd', edge: '#ffffff', deco: ['#ffffff', '#9fe8ff', '#b3e5fc'] } },
            { id: 'lava', name: '溶岩の国', sw: ['#3a1a12', '#ff7a2f', '#ffd36a'], d: { g1: '#3a1a12', g2: '#33160f', p1: '#ff7a2f', p2: '#f06a22', edge: '#ffd36a', deco: ['#ff3d00', '#ffab00', '#ffe082'], dark: true } },
            { id: 'neon', name: 'ネオンの国', sw: ['#0d0b24', '#2a1f5e', '#00e5ff', '#ff00ff'], d: { g1: '#0d0b24', g2: '#120f30', p1: '#2a1f5e', p2: '#33266e', edge: '#00e5ff', deco: ['#ff00ff', '#00e5ff', '#39ff14'], dark: true } }] },
        farm: { icon: '🌾', name: 'いなむー農園', what: '空と地面の色', items: [
            { id: 'sakura', name: '桜の農園', sw: ['#ffc4dd', '#ffeef5', '#8fc96b'], d: { sky: ['#ffc4dd', '#ffeef5'], ground: '#8fc96b', leaf: '#ff9ec7' } },
            { id: 'sunset', name: '夕焼けの農園', sw: ['#ff7a4d', '#ffd29a', '#9a6b3c'], d: { sky: ['#ff7a4d', '#ffd29a'], ground: '#9a6b3c', leaf: '#e0a23a' } },
            { id: 'night', name: '星空の農園', sw: ['#0b1640', '#2a3a7a', '#2f5a3a'], d: { sky: ['#0b1640', '#2a3a7a'], ground: '#2f5a3a', leaf: '#5fbf6a' } },
            { id: 'gold', name: '黄金の農園', sw: ['#ffd84a', '#fff3c4', '#d4a72c'], d: { sky: ['#ffd84a', '#fff3c4'], ground: '#d4a72c', leaf: '#ffe066' } }] },
        shogi: { icon: '☗', name: '将棋', what: '盤と駒', items: [
            { id: 'kaya', name: '榧（かや）の盤', sw: ['#e8b25a', '#c98a34', '#5c3d2e'] },
            { id: 'sakura', name: '桜の盤', sw: ['#ffd9e6', '#f5b3c9', '#8a3a55'] },
            { id: 'ice', name: '氷の盤', sw: ['#dff4ff', '#a9d8f5', '#2a5d80'] },
            { id: 'urushi', name: '漆と金の盤', sw: ['#1a1414', '#3a2020', '#d4af37'] }] },
        chess: { icon: '♟', name: 'チェス', what: '盤', items: [
            { id: 'wood', name: '木の盤', sw: ['#f0d9b5', '#b58863'] },
            { id: 'ocean', name: '海の盤', sw: ['#dbe9f5', '#4a7fb5'] },
            { id: 'marble', name: '大理石の盤', sw: ['#f4f4f4', '#9e9e9e'] },
            { id: 'purple', name: '紫水晶の盤', sw: ['#ece0ff', '#8a63d2'] }] },
        mahjong: { icon: '🀄', name: '麻雀', what: '卓の色', items: [
            { id: 'blue', name: '青い卓', sw: ['#3d7ccf', '#1f4f94'] },
            { id: 'red', name: '赤い卓', sw: ['#c94a4a', '#7a1f1f'] },
            { id: 'purple', name: '紫の卓', sw: ['#8a5cd6', '#4b2a8a'] },
            { id: 'black', name: '黒い卓', sw: ['#3a3a3a', '#111111', '#d4af37'] }] },
        reversi: { icon: '⚫', name: 'リバーシ', what: '盤', items: [
            { id: 'blue', name: '青い盤', sw: ['#1e5aa8', '#0d2c55'] },
            { id: 'wood', name: '木の盤', sw: ['#b07a3c', '#5a3a1a'] },
            { id: 'night', name: '夜の盤', sw: ['#1b1f3a', '#000000', '#7f8cff'] },
            { id: 'gold', name: '金の盤', sw: ['#c9a227', '#6b4e00'] }] },
        block: { icon: '🟦', name: 'ブロック', what: 'ミノの色', items: [
            { id: 'pastel', name: 'パステル', sw: ['#a8e6ff', '#fff1a8', '#e0c3ff', '#ffb8c4'], d: { I: '#a8e6ff', O: '#fff1a8', T: '#e0c3ff', S: '#b8f5c4', Z: '#ffb8c4', J: '#b8c8ff', L: '#ffd2a8' } },
            { id: 'mono', name: 'モノクロ', sw: ['#e0e0e0', '#a8a8a8', '#6b6b6b'], d: { I: '#e8e8e8', O: '#d4d4d4', T: '#bdbdbd', S: '#a8a8a8', Z: '#949494', J: '#7f7f7f', L: '#6b6b6b' } },
            { id: 'neon', name: 'ネオン', sw: ['#00f0ff', '#fff200', '#ff00ff', '#39ff14'], d: { I: '#00f0ff', O: '#fff200', T: '#ff00ff', S: '#39ff14', Z: '#ff073a', J: '#3d5afe', L: '#ff9100' } },
            { id: 'jewel', name: '宝石', sw: ['#00bcd4', '#ffc400', '#9c27b0', '#d50000'], d: { I: '#00bcd4', O: '#ffc400', T: '#9c27b0', S: '#00c853', Z: '#d50000', J: '#2962ff', L: '#ff6d00' } }] },
        rhythm: { icon: '🎵', name: 'リズム', what: 'レーンと背景の色', items: [
            { id: 'sakura', name: '桜', sw: ['#2a0f1f', '#ff9ecf', '#ffd6ea'], d: { lanes: ['#ff9ecf', '#ffc1e3', '#ffd6ea', '#ff7eb6'], bg: ['#2a0f1f', '#4a1b36'] } },
            { id: 'ocean', name: '海', sw: ['#021a2e', '#4dd0e1', '#81d4fa'], d: { lanes: ['#4dd0e1', '#4fc3f7', '#81d4fa', '#80deea'], bg: ['#021a2e', '#06395a'] } },
            { id: 'fire', name: 'ほのお', sw: ['#1f0505', '#ff5252', '#ffd740'], d: { lanes: ['#ff5252', '#ff9100', '#ffd740', '#ff6e40'], bg: ['#1f0505', '#4a120a'] } },
            { id: 'mono', name: 'モノクロ', sw: ['#0a0a0a', '#ffffff', '#9e9e9e'], d: { lanes: ['#ffffff', '#cfcfcf', '#ffffff', '#cfcfcf'], bg: ['#0a0a0a', '#2a2a2a'] } }] }
    };
    Object.values(CAT).forEach(G => G.items.forEach((it, i) => { it.cost = COST[i]; }));
    const ORDER = ['inamu', 'king', 'farm', 'shogi', 'chess', 'mahjong', 'reversi', 'block', 'rhythm'];
    const load = () => { let v = null; try { v = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {} v = v || {}; return { own: v.own || {}, on: v.on || {} }; };
    const save = v => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) {} };
    const itemOf = (game, id) => (CAT[game] && CAT[game].items.find(i => i.id === id)) || null;
    const snd = k => { try { if (window.SoundManager) SoundManager.sfx('ui', k, { gap: 0 }); } catch (e) {} };

    const Skins = {
        CAT, COST, ORDER,
        // つけているスキンの id（買っていないもの・ないものは null）
        on(game) { const v = load(), id = v.on[game]; return id && v.own[game + ':' + id] && itemOf(game, id) ? id : null; },
        data(game) { const id = this.on(game), it = id && itemOf(game, id); return it ? (it.d || it.id) : null; },
        owned(game, id) { return !!load().own[game + ':' + id]; },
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
            v.on[game] = id; save(v); this.apply(game);
            return true;
        },
        // つける（id が null なら標準にもどす）
        equip(game, id) {
            const v = load();
            if (id && !v.own[game + ':' + id]) return false;
            v.on[game] = id || null; save(v); this.apply(game); snd('click');
            return true;
        },
        apply(game) {
            const id = this.on(game), d = this.data(game);
            try {
                if (game === 'inamu' && typeof BoardTheme !== 'undefined') BoardTheme._key = '';
                else if (game === 'block' && window.BlockGame && BlockGame.skin) BlockGame.skin(d);
                else if (game === 'rhythm' && window.RhythmGame && RhythmGame.skin) RhythmGame.skin(d);
                else if (['shogi', 'chess', 'reversi', 'mahjong'].includes(game)) { const a = 'sk' + game[0].toUpperCase() + game.slice(1); if (id) document.body.dataset[a] = id; else delete document.body.dataset[a]; }
            } catch (e) {}
        },
        applyAll() { ORDER.forEach(g => this.apply(g)); },
        // ---------------- 🎨 スキンの画面 ----------------
        open(game) {
            this.tab = CAT[game] ? game : (this.tab || 'inamu');
            const box = document.createElement('div'); box.className = 'sk-box';
            const m = window.Hub && Hub.popup('🎨 スキン', '', box);
            if (m) m.dataset.kind = 'skins';
            this.render(box);
        },
        render(box) {
            const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
            box.innerHTML = '';
            const stars = window.Meta ? Meta.stars() : 0;
            box.appendChild(mk('div', 'sk-head', `🌟 ${stars.toLocaleString()}　スキンは見た目だけが変わります（強さは同じ）。🌟スターは実績・ミッションでもらえる`));
            const tabs = mk('div', 'sk-tabs');
            ORDER.forEach(g => { const b = mk('button', 'sk-tab' + (g === this.tab ? ' on' : ''), CAT[g].icon); b.title = CAT[g].name; const n = CAT[g].items.filter(i => this.owned(g, i.id)).length; if (n) b.appendChild(mk('i', '', String(n))); b.onclick = () => { this.tab = g; this.confirm = null; snd('click'); this.render(box); }; tabs.appendChild(b); });
            box.appendChild(tabs);
            const G = CAT[this.tab], cur = this.on(this.tab);
            box.appendChild(mk('div', 'sk-title', `${G.icon} ${G.name}の${G.what}`));
            const grid = mk('div', 'sk-grid');
            // 標準
            const def = mk('div', 'sk-card' + (!cur ? ' on' : ''));
            const dsw = mk('div', 'sk-sw sk-sw-def', '標準'); def.appendChild(dsw);
            def.appendChild(mk('b', '', '標準'));
            const db = mk('button', 'sk-btn' + (!cur ? ' on' : ''), !cur ? '✅ 使用中' : 'もどす'); db.disabled = !cur; db.onclick = () => { this.equip(this.tab, null); this.render(box); }; def.appendChild(db);
            grid.appendChild(def);
            G.items.forEach(it => {
                const own = this.owned(this.tab, it.id), on = cur === it.id;
                const c = mk('div', 'sk-card' + (on ? ' on' : '') + (own ? ' own' : ''));
                const sw = mk('div', 'sk-sw'); sw.style.background = `linear-gradient(135deg, ${it.sw.join(', ')})`; c.appendChild(sw);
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
})();
