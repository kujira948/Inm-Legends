// =====================================================================
// 🀄 麻雀の画面（2人・3人・4人）
//   対戦方法: オンライン（部屋。空いた席はCPU。手牌はサーバーだけが知っている）／CPUと対戦／同じ画面で交代（目かくしつき）
//   ルールは mahjong-engine.js（MahjongEngine）。牌の絵はこのファイルで描く
// =====================================================================
(function () {
    'use strict';
    const M = window.MahjongEngine;
    const CPU_JP = ['', 'とてもよわい', 'よわい', 'ふつう', 'つよい', 'さいきょう'];
    const WIND = ['東', '南', '西', '北'];
    const snd = (g, k, o) => { try { if (window.SoundManager) SoundManager.sfx(g, k, o || {}); } catch (e) {} };

    // 🔤 牌の右上に英数字（1m・5p・9s・E・中 など）を出す（はじめての人向け・2026-12-03）
    const LBL_KEY = 'inamu_mj_label', MJ_SAVE = 'inamu_mj_save'; // 💾 終わっていない 対局（2026-12-06）
    const labelOn = () => { try { return localStorage.getItem(LBL_KEY) === '1'; } catch (e) { return false; } };
    const labelOf = k => k < 27 ? (k % 9 + 1) + 'mps'[Math.floor(k / 9)] : ['E', 'S', 'W', 'N', 'Wh', 'G', 'R'][k - 27];
    // ---------------- 牌の絵（キャンバスで描いて画像にする） ----------------
    const Art = {
        cache: {},
        W: 120, H: 160,
        // sk: 🎨 その牌の持ち主のスキン（裏・面・ふちの色）。null なら標準
        url(t, side, sk) {
            const key = t === 'back' ? 'back' : (t >> 2) + (M.isRedTile(t, { red: true }) ? 'r' : '');
            const k2 = key + (side ? 's' : '') + (sk ? '@' + sk : '') + (labelOn() && key !== 'back' ? '#L' : '');
            if (this.cache[k2]) return this.cache[k2];
            this.miss = false;
            const face = this.draw(key, sk);
            if (this.miss) return face.toDataURL(); // 🖼 模様の画像がまだ読みこめていないときは覚えない（次に描くとき、模様つきに）
            if (!side) return (this.cache[k2] = face.toDataURL());
            const c = document.createElement('canvas');
            c.width = this.H; c.height = this.W;
            const x = c.getContext('2d');
            x.translate(this.H, 0); x.rotate(Math.PI / 2);
            x.drawImage(face, 0, 0);
            return (this.cache[k2] = c.toDataURL());
        },
        draw(key, sk) {
            const S = Object.assign({ back: '#1f7a4d', rim: '#e9e2cf', face: '#fbf8ef', side: '#cfc6ad', frame: '#a99f86' }, (sk && window.Skins && Skins.dataOf('mahjong', sk)) || {});
            const c = document.createElement('canvas');
            c.width = this.W; c.height = this.H;
            const x = c.getContext('2d');
            const W = this.W, H = this.H;
            const rr = (px, py, w, h, r) => { x.beginPath(); x.moveTo(px + r, py); x.arcTo(px + w, py, px + w, py + h, r); x.arcTo(px + w, py + h, px, py + h, r); x.arcTo(px, py + h, px, py, r); x.arcTo(px, py, px + w, py, r); x.closePath(); };
            if (key === 'back') {
                rr(3, 3, W - 6, H - 6, 12); x.fillStyle = S.rim; x.fill();
                rr(9, 9, W - 18, H - 18, 9); x.fillStyle = S.back; x.fill();
                // 🖼 スキンの模様（麻の葉・青海波・亀甲・七宝）
                const pat = S.img && window.Skins && Skins.image(S.img);
                if (S.img && !pat) this.miss = true;
                if (pat) { x.save(); rr(9, 9, W - 18, H - 18, 9); x.clip(); x.drawImage(pat, 0, 0, W, H); x.restore(); x.strokeStyle = 'rgba(0,0,0,0.25)'; x.lineWidth = 2; rr(9, 9, W - 18, H - 18, 9); x.stroke(); return c; }
                x.strokeStyle = 'rgba(255,255,255,0.25)'; x.lineWidth = 3; rr(18, 18, W - 36, H - 36, 6); x.stroke();
                return c;
            }
            // 面
            rr(3, 3, W - 6, H - 6, 12); x.fillStyle = S.side; x.fill();
            rr(3, 3, W - 6, H - 12, 12); x.fillStyle = S.face; x.fill();
            x.strokeStyle = S.frame; x.lineWidth = 2; rr(3, 3, W - 6, H - 6, 12); x.stroke();
            if (sk) { x.fillStyle = S.back; rr(3, H - 14, W - 6, 11, 6); x.fill(); } // 🎨 下のふちに、裏の色をのぞかせる（だれの牌かわかる）
            const red = key.endsWith('r');
            const k = parseInt(key, 10);
            const BLUE = '#1f5fa8', RED = '#c62828', GREEN = '#1e8449', BLACK = '#1d1d1d';
            const IX = 16, IY = 16, IW = W - 32, IH = H - 40;
            const px = u => IX + u * IW, py = v => IY + v * IH;
            const text = (s, cx, cy, size, color, weight) => { x.fillStyle = color; x.font = `${weight || 'bold'} ${size}px "Hiragino Mincho ProN","Yu Mincho","MS Mincho",serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(s, cx, cy); };
            if (k < 9) {
                const nums = ['一', '二', '三', '四', '五', '六', '七', '八', '九'];
                text(nums[k], W / 2, py(0.25), 50, red ? RED : BLACK);
                text('萬', W / 2, py(0.74), 54, RED);
            } else if (k < 18) {
                const n = k - 9 + 1;
                const circ = (u, v, r, col) => {
                    const cx = px(u), cy = py(v);
                    x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fillStyle = col; x.fill();
                    x.beginPath(); x.arc(cx, cy, r * 0.72, 0, Math.PI * 2); x.fillStyle = S.face; x.fill();
                    x.beginPath(); x.arc(cx, cy, r * 0.5, 0, Math.PI * 2); x.fillStyle = col; x.fill();
                    x.beginPath(); x.arc(cx, cy, r * 0.2, 0, Math.PI * 2); x.fillStyle = S.face; x.fill();
                };
                const R = red ? RED : null;
                const L = {
                    1: [[0.5, 0.5, 40, R || RED]],
                    2: [[0.5, 0.26, 21, R || GREEN], [0.5, 0.74, 21, R || BLUE]],
                    3: [[0.2, 0.17, 16, R || BLUE], [0.5, 0.5, 16, R || RED], [0.8, 0.83, 16, R || GREEN]],
                    4: [[0.27, 0.25, 18, R || BLUE], [0.73, 0.25, 18, R || GREEN], [0.27, 0.75, 18, R || GREEN], [0.73, 0.75, 18, R || BLUE]],
                    5: [[0.25, 0.2, 15, R || BLUE], [0.75, 0.2, 15, R || GREEN], [0.5, 0.5, 15, RED], [0.25, 0.8, 15, R || GREEN], [0.75, 0.8, 15, R || BLUE]],
                    6: [[0.27, 0.16, 14, R || GREEN], [0.73, 0.16, 14, R || GREEN], [0.27, 0.55, 14, RED], [0.73, 0.55, 14, RED], [0.27, 0.86, 14, RED], [0.73, 0.86, 14, RED]],
                    7: [[0.2, 0.1, 12, R || GREEN], [0.5, 0.23, 12, R || GREEN], [0.8, 0.36, 12, R || GREEN], [0.27, 0.62, 13, RED], [0.73, 0.62, 13, RED], [0.27, 0.88, 13, RED], [0.73, 0.88, 13, RED]],
                    8: [0.12, 0.37, 0.63, 0.88].flatMap(v => [[0.27, v, 13, R || BLUE], [0.73, v, 13, R || BLUE]]),
                    9: [[0.17, BLUE], [0.5, RED], [0.83, GREEN]].flatMap(([v, col]) => [0.18, 0.5, 0.82].map(u => [u, v, 12.5, R || col]))
                }[n];
                L.forEach(([u, v, r, col]) => circ(u, v, r, col));
            } else if (k < 27) {
                const n = k - 18 + 1;
                const stick = (u, v, h, col) => {
                    const w = 13, cx = px(u), cy = py(v), hh = h * IH;
                    rr(cx - w / 2, cy - hh / 2, w, hh, 5); x.fillStyle = col; x.fill();
                    x.strokeStyle = 'rgba(0,0,0,0.35)'; x.lineWidth = 2;
                    x.beginPath(); x.moveTo(cx - w / 2, cy); x.lineTo(cx + w / 2, cy); x.stroke();
                    x.beginPath(); x.moveTo(cx - w / 2, cy - hh / 3.2); x.lineTo(cx + w / 2, cy - hh / 3.2); x.moveTo(cx - w / 2, cy + hh / 3.2); x.lineTo(cx + w / 2, cy + hh / 3.2); x.stroke();
                    x.strokeStyle = 'rgba(255,255,255,0.45)'; x.beginPath(); x.moveTo(cx - 2, cy - hh / 2 + 4); x.lineTo(cx - 2, cy + hh / 2 - 4); x.stroke();
                };
                const G = red ? RED : GREEN;
                if (n === 1) {
                    // 1索: 大きな竹と赤い実
                    rr(px(0.5) - 11, py(0.12), 22, IH * 0.78, 8); x.fillStyle = GREEN; x.fill();
                    x.strokeStyle = 'rgba(0,0,0,0.3)'; x.lineWidth = 2;
                    [0.35, 0.58].forEach(v => { x.beginPath(); x.moveTo(px(0.5) - 11, py(v)); x.lineTo(px(0.5) + 11, py(v)); x.stroke(); });
                    x.beginPath(); x.arc(px(0.5), py(0.1), 12, 0, Math.PI * 2); x.fillStyle = RED; x.fill();
                } else {
                    const L = {
                        2: [[0.5, 0.26], [0.5, 0.74]],
                        3: [[0.5, 0.26], [0.3, 0.74], [0.7, 0.74]],
                        4: [[0.3, 0.26], [0.7, 0.26], [0.3, 0.74], [0.7, 0.74]],
                        5: [[0.22, 0.26], [0.78, 0.26], [0.5, 0.5, RED], [0.22, 0.74], [0.78, 0.74]],
                        6: [0.2, 0.5, 0.8].flatMap(u => [[u, 0.26], [u, 0.74]]),
                        7: [[0.5, 0.15, RED]].concat([0.2, 0.5, 0.8].flatMap(u => [[u, 0.5], [u, 0.84]])),
                        8: [0.14, 0.38, 0.62, 0.86].flatMap(u => [[u, 0.26], [u, 0.74]]),
                        9: [0.2, 0.5, 0.8].flatMap(u => [0.17, 0.5, 0.83].map(v => [u, v, u === 0.5 ? RED : null]))
                    }[n];
                    const h = n >= 7 ? 0.27 : n === 5 ? 0.33 : 0.4;
                    L.forEach(([u, v, col]) => stick(u, v, n === 7 && v === 0.15 ? 0.22 : h, col || G));
                }
            } else {
                const ch = ['東', '南', '西', '北', '', '發', '中'][k - 27];
                if (k === 31) { x.strokeStyle = BLUE; x.lineWidth = 5; rr(px(0.12), py(0.1), IW * 0.76, IH * 0.8, 6); x.stroke(); x.lineWidth = 2; rr(px(0.2), py(0.18), IW * 0.6, IH * 0.64, 4); x.stroke(); }
                else text(ch, W / 2, py(0.5), 72, k === 32 ? GREEN : k === 33 ? RED : BLACK);
            }
            if (red) { x.fillStyle = RED; x.beginPath(); x.arc(W - 20, 20, 6, 0, Math.PI * 2); x.fill(); }
            if (labelOn()) { // 🔤 右上に英数字（白い札に黒い字）
                const s = labelOf(k), fs = 30; x.font = `bold ${fs}px "DotGothic16", sans-serif`; const tw = x.measureText(s).width + 12;
                x.fillStyle = 'rgba(255,255,255,0.92)'; rr(W - tw - 5, 5, tw, fs + 6, 8); x.fill(); x.strokeStyle = 'rgba(0,0,0,0.55)'; x.lineWidth = 2; rr(W - tw - 5, 5, tw, fs + 6, 8); x.stroke();
                x.fillStyle = red ? RED : '#111'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(s, W - 5 - tw / 2, 5 + (fs + 6) / 2 + 1);
            }
            return c;
        },
        img(t, cls, side, sk) {
            const im = document.createElement('img');
            im.className = 'mj-t' + (side ? ' mj-side' : '') + (cls ? ' ' + cls : '');
            im.src = this.url(t, side, sk);
            im.alt = t === 'back' ? '' : M.tileName(t, { red: true });
            im.draggable = false;
            return im;
        }
    };

    // ---------------- 画面 ----------------
    const MJ = {
        n: 4, length: 'south', level: 3,
        mode: null,          // 'online' | 'cpu' | 'local'
        G: null,             // CPU戦・交代: 対局（全部の情報）
        sv: null,            // オンライン: サーバーから届いた見える情報
        seats: [],           // [{ kind: 'me'|'human'|'cpu'|'online', name, level, bot }]
        viewer: 0,           // いま手牌を見せている席
        riichiMode: false,
        lastSeq: 0,
        cpuTimer: null,
        coverFor: -1,        // 交代: 目かくしを外した席
        shownResult: null,
        el: {},
        localKinds: ['human', 'cpu', 'cpu', 'cpu'],

        isOpen() { return !!(this.el.root && !this.el.root.hidden); },

        init() {
            const root = document.createElement('div');
            root.id = 'mj-root';
            root.hidden = true;
            root.innerHTML = `
                <div id="mj-setup" class="bg-panel">
                    <h2>🀄 麻雀</h2>
                    <div id="mj-resume" class="bg-resume" hidden></div>
                    <div class="bg-row"><span class="bg-label">人数</span>
                        <div class="bg-choice" id="mj-n"><button data-n="2">2人</button><button data-n="3">3人</button><button data-n="4">4人</button></div></div>
                    <div class="bg-row"><span class="bg-label">長さ</span>
                        <div class="bg-choice" id="mj-len"><button data-v="east">東風戦（短い）</button><button data-v="south">半荘戦</button></div></div>
                    <div class="bg-row"><span class="bg-label">CPUの強さ</span>
                        <div class="bg-choice" id="mj-level"><button data-lv="1">とてもよわい</button><button data-lv="2">よわい</button><button data-lv="3">ふつう</button><button data-lv="4">つよい</button><button data-lv="5">さいきょう</button></div></div>
                    <div class="bg-row"><span class="bg-label">牌の文字</span>
                        <div class="bg-choice" id="mj-lbl"><button data-v="1">🔤 右上に英数字も出す（1m・5p・E など）</button><button data-v="0">出さない</button></div></div>
                    <div class="bg-rule" id="mj-rule"></div>
                    <div class="bg-modes">
                        <div class="bg-mode">
                            <div class="bg-mode-title">🌐 オンライン（部屋）</div>
                            <div class="bg-note">部屋を作るか、一覧から入ります。作った人が「開始」を押すと始まり、空いている席にはCPUが入ります。</div>
                            <div id="mj-lobby"></div>
                        </div>
                        <div class="bg-mode">
                            <button id="mj-btn-cpu" class="bg-big">🤖 CPUと対戦</button>
                            <div class="bg-note">自分1人と、ほかの席はすべてCPU。</div>
                        </div>
                        <div class="bg-mode">
                            <button id="mj-btn-local" class="bg-big">👥 交代で遊ぶ</button>
                            <div class="bg-note">1台を回して打ちます。番が来た人だけが手牌を見られるように、目かくしの画面が出ます。席ごとにCPUにもできます。</div>
                            <div id="mj-local-seats"></div>
                        </div>
                    </div>
                    <button id="mj-btn-close" class="bg-back">🏠 ホーム</button>
                </div>
                <div id="mj-game" hidden>
                    <div id="mj-top">
                        <div id="mj-title"></div>
                        <div id="mj-round"></div>
                        <div class="bg-top-btns"><button id="mj-btn-lbl" title="牌の右上に英数字を出す・出さない">🔤</button><button id="mj-btn-exit" title="やめる">🚪</button></div>
                    </div>
                    <div id="mj-stage">
                        <div id="mj-board">
                            <div class="mj-edge" data-pos="bottom"></div><div class="mj-edge" data-pos="right"></div>
                            <div class="mj-edge" data-pos="top"></div><div class="mj-edge" data-pos="left"></div>
                            <div id="mj-panel"></div>
                        </div>
                        <div id="mj-infobox"></div>
                        <div class="mj-tag" data-pos="top"></div><div class="mj-tag" data-pos="left"></div><div class="mj-tag" data-pos="right"></div><div class="mj-tag" data-pos="bottom"></div>
                        <div id="mj-pops"></div>
                    </div>
                    <div id="mj-me">
                        <div id="mj-hand"></div>
                        <div id="mj-mymelds"></div>
                    </div>
                    <div id="mj-actions"></div>
                    <div id="mj-msg"></div>
                    <div id="mj-yaku"></div>
                </div>
                <div id="mj-cover" hidden><div class="bg-panel"><h3 id="mj-cover-text"></h3><p id="mj-cover-sub"></p><button id="mj-cover-btn" class="bg-big">タップして手牌を見る</button></div></div>
                <div id="mj-dialog" hidden><div class="bg-panel" id="mj-dialog-body"></div></div>`;
            document.body.appendChild(root);
            const $ = id => root.querySelector('#' + id);
            this.el = { root, setup: $('mj-setup'), game: $('mj-game'), title: $('mj-title'), round: $('mj-round'), stage: $('mj-stage'), board: $('mj-board'), panel: $('mj-panel'), infobox: $('mj-infobox'), pops: $('mj-pops'),
                hand: $('mj-hand'), mymelds: $('mj-mymelds'), actions: $('mj-actions'), msg: $('mj-msg'), yaku: $('mj-yaku'), cover: $('mj-cover'), coverText: $('mj-cover-text'),
                coverSub: $('mj-cover-sub'), dialog: $('mj-dialog'), dialogBody: $('mj-dialog-body'), lobby: $('mj-lobby'), localSeats: $('mj-local-seats'), rule: $('mj-rule') };
            if (window.wideSetup) wideSetup(this.el.setup, '.bg-modes');
            $('mj-n').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { this.n = +b.dataset.n; this.renderSetup(); } });
            $('mj-len').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { this.length = b.dataset.v; this.renderSetup(); } });
            $('mj-level').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { this.level = +b.dataset.lv; this.renderSetup(); } });
            $('mj-lbl').addEventListener('click', e => { const b = e.target.closest('button'); if (b) this.setLabel(b.dataset.v === '1'); });
            $('mj-btn-lbl').onclick = () => this.setLabel(!labelOn());
            $('mj-btn-cpu').onclick = () => this.startLocal('cpu');
            $('mj-btn-local').onclick = () => this.startLocal('local');
            $('mj-btn-close').onclick = () => this.close();
            $('mj-btn-exit').onclick = () => this.askExit();
            $('mj-cover-btn').onclick = () => { this.el.cover.hidden = true; this.coverFor = this.viewer; this.render(); };
            this.el.hand.addEventListener('click', e => { const t = e.target.closest('.mj-t'); if (t && t.dataset.t !== undefined) this.clickTile(+t.dataset.t); });
            window.addEventListener('resize', () => { if (this.isOpen() && this.curView()) this.render(); });
            setInterval(() => this.tickDeadline(), 500);
        },
        open() {
            if (!this.el.root) this.init();
            if (typeof cancelMatch === 'function' && typeof gameState !== 'undefined' && gameState.isMatching) cancelMatch();
            if (window.BoardGames && BoardGames.isOpen()) BoardGames.close();
            if (window.closeOtherGames) closeOtherGames(this);
            this.el.root.hidden = false;
            this.el.setup.hidden = false;
            this.el.game.hidden = true;
            this.renderSetup();
            this.mountLobby();
        },
        close() {
            this.unmountLobby();
            this.stopCpu();
            if (this.mode === 'online') this.sendServer({ type: 'mj_leave' });
            this.G = null; this.sv = null; this.mode = null;
            if (this.el.root) this.el.root.hidden = true;
        },
        mountLobby() { if (window.Lobby) Lobby.mount(this.el.lobby, 'mahjong', { settings: () => ({ n: this.n, length: this.length, level: this.level }) }); },
        unmountLobby() { if (window.Lobby && Lobby.box === this.el.lobby) Lobby.unmount(); },
        // 🔤 牌の英数字を出す・出さない（覚えておく）
        setLabel(on) { try { localStorage.setItem(LBL_KEY, on ? '1' : '0'); } catch (e) {} snd('ui', 'click'); this.renderSetup(); if (this.isOpen() && this.curView()) try { this.render(); } catch (e) {} },
        // 💾 終わっていない CPU・交代の 対局を おぼえておく（2026-12-06）。局が おわるたびと 打つたびに
        loadSave() { try { const d = JSON.parse(localStorage.getItem(MJ_SAVE) || 'null'); return d && d.G && !d.G.over ? d : null; } catch (e) { return null; } },
        saveLocal() {
            if ((this.mode !== 'cpu' && this.mode !== 'local') || !this.G) return;
            try { if (this.G.over) { localStorage.removeItem(MJ_SAVE); return; } const G = Object.assign({}, this.G, { rng: null, events: this.G.events.slice(-20) }); localStorage.setItem(MJ_SAVE, JSON.stringify({ v: 1, at: Date.now(), mode: this.mode, n: this.n, length: this.length, level: this.level, seats: this.seats, viewer: this.viewer, privacy: this.privacy, G })); } catch (e) {}
        },
        resumeLocal() {
            const d = this.loadSave(); if (!d) return false;
            this.unmountLobby(); this.mode = d.mode; this.n = d.n; this.length = d.length; this.level = d.level; this.seats = d.seats; this.viewer = d.viewer;
            this.G = d.G; this.G.rng = Math.random; this.sv = null; this.privacy = !!d.privacy; this.coverFor = this.privacy ? -1 : this.viewer;
            this.lastSeq = this.G.seq || 0; this.shownResult = null; this.riichiMode = false;
            this.begin(); this.step(); this.say('💾 前回の つづきから'); return true;
        },
        renderResume() {
            const box = this.el.root.querySelector('#mj-resume'), d = this.loadSave(); box.hidden = !d; box.innerHTML = ''; if (!d) return;
            const info = document.createElement('div'); info.className = 'bg-resume-info'; info.textContent = `💾 終わっていない 対局（${d.mode === 'cpu' ? 'CPU' : '交代'}・${d.n}人）`;
            const go = document.createElement('button'); go.className = 'bg-big bg-resume-go'; go.textContent = '▶ つづきから'; go.onclick = () => this.resumeLocal();
            const del = document.createElement('button'); del.className = 'bg-resume-del'; del.textContent = '🗑 すてる'; del.onclick = () => { try { localStorage.removeItem(MJ_SAVE); } catch (e) {} this.renderResume(); };
            box.append(info, go, del);
        },
        renderSetup() {
            const r = this.el.root; this.renderResume();
            r.querySelectorAll('#mj-lbl button').forEach(b => b.classList.toggle('on', (b.dataset.v === '1') === labelOn()));
            { const lb = r.querySelector('#mj-btn-lbl'); if (lb) lb.classList.toggle('on', labelOn()); }
            r.querySelectorAll('#mj-n button').forEach(b => b.classList.toggle('on', +b.dataset.n === this.n));
            r.querySelectorAll('#mj-len button').forEach(b => b.classList.toggle('on', b.dataset.v === this.length));
            r.querySelectorAll('#mj-level button').forEach(b => b.classList.toggle('on', +b.dataset.lv === this.level));
            this.el.rule.textContent = {
                4: '4人のリーチ麻雀（136枚・25000点持ち）。赤ドラ3枚。喰いタンあり。',
                3: '3人麻雀（萬子の2〜8をぬいた108枚・35000点持ち）。チーなし。北は「抜き」でドラになる。ツモは2人から点をもらう（ツモ損）。赤ドラ2枚。',
                2: '2人麻雀（136枚・25000点持ち）。チーあり。ツモで和了ると、相手がロンと同じ点をはらう。赤ドラ3枚。'
            }[this.n] + (this.length === 'east' ? '東場だけ（短い）。' : '東場と南場（半荘）。') + 'だれかの点数がマイナスになったら終わり。';
            const ls = this.el.localSeats;
            ls.innerHTML = '';
            for (let i = 0; i < this.n; i++) {
                const row = document.createElement('div'); row.className = 'bg-seat-row';
                const lab = document.createElement('span'); lab.textContent = `席${i + 1}`;
                const sel = document.createElement('select');
                ['human', 'cpu'].forEach(k => { const o = document.createElement('option'); o.value = k; o.textContent = k === 'human' ? '人' : 'CPU'; sel.appendChild(o); });
                sel.value = this.localKinds[i];
                sel.onchange = () => { this.localKinds[i] = sel.value; };
                row.append(lab, sel); ls.appendChild(row);
            }
        },

        // ---------------- 対局の開始 ----------------
        startLocal(mode) {
            this.unmountLobby();
            this.mode = mode;
            const name = (document.getElementById('player-name') || {}).value || 'あなた';
            this.seats = [];
            if (mode === 'cpu') {
                const me = Math.floor(Math.random() * this.n); // 自分の席はくじ引き（親になる順番が変わる）
                let c = 0;
                for (let i = 0; i < this.n; i++) this.seats.push(i === me ? { kind: 'me', name } : { kind: 'cpu', name: `CPU${++c}（${CPU_JP[this.level]}）`, level: this.level });
                this.viewer = me;
            } else {
                let h = 0, c = 0;
                for (let i = 0; i < this.n; i++) this.seats.push(this.localKinds[i] === 'cpu' ? { kind: 'cpu', name: `CPU${++c}（${CPU_JP[this.level]}）`, level: this.level } : { kind: 'human', name: `プレイヤー${++h}` });
                if (!this.seats.some(s => s.kind === 'human')) { this.seats[0] = { kind: 'human', name: 'プレイヤー1' }; }
                this.viewer = this.seats.findIndex(s => s.kind === 'human');
            }
            // 🎨 自分（交代で遊ぶときは最初の人）の牌は、つけているスキン
            if (this.seats[this.viewer]) this.seats[this.viewer].skin = window.Skins ? Skins.on('mahjong') : null;
            this.G = M.newGame({ n: this.n, length: this.length, red: true });
            this.sv = null;
            this.privacy = this.mode === 'local' && this.seats.filter(s => s.kind === 'human').length >= 2; // 人が2人以上で交代するときだけ目かくし
            this.coverFor = this.privacy ? -1 : this.viewer;
            this.lastSeq = 0; this.shownResult = null; this.riichiMode = false;
            this.begin();
            this.step();
        },
        begin() {
            this.el.setup.hidden = true;
            this.el.game.hidden = false;
            this.el.dialog.hidden = true;
            const v = this.curView();
            this.el.title.textContent = `🀄 麻雀 ${v.n}人` + (this.mode === 'online' ? '（オンライン）' : this.mode === 'cpu' ? '（CPU）' : '（交代）');
            snd('ui', 'start');
        },
        curView() {
            if (this.mode === 'online') return this.sv;
            return this.G ? M.view(this.G, this.viewer) : null;
        },

        // CPU戦・交代: CPUの番を進め、人の番なら待つ（交代は目かくし）
        step() {
            if (this.mode === 'online' || !this.G) return;
            this.saveLocal(); // 💾
            const G = this.G, H = G.H;
            this.render();
            if (G.over || H.result) return;
            const need = M.pendingSeats(G);
            const cpus = need.filter(s => this.seats[s].kind === 'cpu');
            const humans = need.filter(s => this.seats[s].kind !== 'cpu');
            if (cpus.length) {
                this.stopCpu();
                const reacting = !!H.react;
                this.cpuTimer = setTimeout(() => {
                    this.cpuTimer = null;
                    if (this.G !== G) return;
                    for (const s of cpus) {
                        if (!G.H.need[s] || G.H.result) continue;
                        const a = M.ai(G, s, this.seats[s].level || 2);
                        if (!a || !M.act(G, s, a)) M.act(G, s, H.react ? { type: 'pass' } : { type: 'discard', tile: G.H.need[s].discard[0] });
                    }
                    this.step();
                }, reacting ? 250 : 550);
                if (!humans.length) return;
            }
            if (humans.length && this.privacy) {
                const s = humans[0];
                if (s !== this.viewer || this.coverFor !== s) { this.viewer = s; this.showCover(s); }
            }
            this.render();
        },
        showCover(s) {
            const H = this.G.H;
            this.el.coverText.textContent = `次は ${this.seats[s].name} さんの番です`;
            this.el.coverSub.textContent = H.react ? `${M.tileName(H.react.t, this.G.rules)} を鳴いたり和了ったりできます。ほかの人は見ないでください。` : 'ほかの人は画面を見ないでください。';
            this.el.cover.hidden = false;
            this.coverFor = -1;
        },
        stopCpu() { if (this.cpuTimer) { clearTimeout(this.cpuTimer); this.cpuTimer = null; } },

        // ---------------- 操作 ----------------
        send(a) {
            this.riichiMode = false;
            if (this.mode === 'online') { this.sendServer({ type: 'mj_act', action: a }); this.el.actions.innerHTML = ''; return; }
            if (!M.act(this.G, this.viewer, a)) { this.say('それはできません。'); snd('ui', 'error'); return; }
            this.step();
        },
        sendServer(o) { if (typeof socket !== 'undefined' && socket && socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(o)); },
        clickTile(t) {
            const v = this.curView();
            if (!v || !v.options || v.react || (this.privacy && this.coverFor !== this.viewer)) return;
            const o = v.options;
            const ok = this.riichiMode ? o.riichi.includes(t) : o.discard.includes(t);
            if (!ok) return;
            // スマホ（指）: 1回目で持ち上げ、同じ牌をもう1回タップで捨てる（押しまちがい防止）
            if (matchMedia('(pointer: coarse)').matches && this.picked !== t) { this.picked = t; this.render(); return; }
            this.picked = null;
            this.send({ type: this.riichiMode ? 'riichi' : 'discard', tile: t });
        },
        choose(title, items, pick) {
            const body = this.el.dialogBody;
            body.innerHTML = '';
            const h = document.createElement('h3'); h.textContent = title; body.appendChild(h);
            const row = document.createElement('div'); row.className = 'mj-choices';
            items.forEach(it => {
                const b = document.createElement('button'); b.className = 'mj-choice';
                it.tiles.forEach(t => b.appendChild(Art.img(t, 'mj-s', false, this.mySk)));
                b.onclick = () => { this.el.dialog.hidden = true; pick(it); };
                row.appendChild(b);
            });
            body.appendChild(row);
            const c = document.createElement('button'); c.className = 'bg-back'; c.textContent = 'やめる'; c.onclick = () => { this.el.dialog.hidden = true; };
            body.appendChild(c);
            this.el.dialog.hidden = false;
        },
        askExit() {
            const v = this.curView();
            const playing = v && !v.over;
            const go = () => {
                if (this.mode === 'online') this.sendServer({ type: 'mj_leave' });
                this.stopCpu();
                this.G = null; this.sv = null; this.mode = null;
                this.el.game.hidden = true; this.el.dialog.hidden = true; this.el.cover.hidden = true;
                this.el.setup.hidden = false;
                this.renderSetup();
                this.mountLobby();
            };
            if (!playing) { go(); return; }
            const body = this.el.dialogBody;
            body.innerHTML = '';
            const p = document.createElement('p'); p.textContent = this.mode === 'online' ? '対局を抜けますか？（あなたの席はCPUが代わりに打ちます）' : '対局をやめますか？';
            const row = document.createElement('div'); row.className = 'bg-choice';
            const y = document.createElement('button'); y.textContent = 'はい'; y.onclick = () => { this.el.dialog.hidden = true; go(); };
            const n = document.createElement('button'); n.textContent = 'いいえ'; n.onclick = () => { this.el.dialog.hidden = true; };
            row.append(y, n); body.append(p, row);
            this.el.dialog.hidden = false;
        },
        say(t) { this.el.msg.textContent = t || ''; },

        // ---------------- 描く ----------------
        posOf(s, v) {
            const rel = (s - v.seat + v.n) % v.n;
            if (v.n === 2) return rel === 0 ? 'bottom' : 'top';
            if (v.n === 3) return ['bottom', 'right', 'left'][rel];
            return ['bottom', 'right', 'top', 'left'][rel];
        },
        // 大きさ: 卓（正方形 S）・自分の手牌（big）
        sizes() {
            const vw = Math.min(window.innerWidth, 1100), vh = window.innerHeight;
            const narrow = window.innerWidth < 600;
            const big = narrow ? Math.max(22, Math.min(54, (vw - 8) / 14.5)) : Math.max(24, Math.min(54, (vw - 28) / 15.2));
            const S = Math.max(260, Math.min(vw - 12, 860, (vh - big * 1.45 - 120) / 0.9));
            const st = this.el.root.style;
            st.setProperty('--mj-big', big + 'px');
            st.setProperty('--mj-small', Math.max(16, S * 0.043) + 'px');
            st.setProperty('--S', S + 'px');
        },
        render() {
            const v = this.curView();
            if (!v || !this.el.root) return;
            this.sizes();
            this.playEvents(v);
            // 交代（目かくし）: 番の人が目かくしを外すまで、また自分の番でないあいだは手牌を見せない
            const n = v.n, hidden = this.privacy && this.mode === 'local' && !v.result && (this.coverFor !== v.seat || !v.waitingFor.includes(v.seat));
            const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
            this.el.round.textContent = '';
            // 左上: ドラ表示・本場・供託
            const IB = this.el.infobox;
            IB.innerHTML = '';
            const dr = el('div', 'mj-ib-dora');
            dr.appendChild(el('span', 'mj-ib-label', 'ドラ'));
            v.doraInd.forEach(t => dr.appendChild(Art.img(t, 'mj-ib-t')));
            IB.appendChild(dr);
            IB.appendChild(el('div', 'mj-ib-row', `本場 ${String(v.honba).padStart(2, '0')}　供託 ${String(v.kyoutaku).padStart(2, '0')}`));
            // 真ん中のパネル: 局・残り枚数・それぞれの風と点数
            const P = this.el.panel;
            P.innerHTML = '';
            P.appendChild(el('div', 'mj-p-round', `${WIND[v.wind]}${'一二三四'[v.handIdx]}局`));
            P.appendChild(el('div', 'mj-p-left', String(v.wallLeft)));
            // 卓のそれぞれの辺
            this.el.board.querySelectorAll('.mj-edge').forEach(e => { e.innerHTML = ''; e.hidden = true; });
            this.el.stage.querySelectorAll('.mj-tag').forEach(e => { e.innerHTML = ''; e.hidden = true; e.classList.remove('on'); });
            const totalStacks = Math.ceil(v.wallLeft / 2);
            const pos = [];
            for (let s = 0; s < n; s++) pos.push(this.posOf(s, v));
            for (let s = 0; s < n; s++) {
                const p = pos[s];
                const side = this.el.board.querySelector(`.mj-edge[data-pos="${p}"]`);
                side.hidden = false;
                const wind = (s - v.dealer + n) % n;
                const turn = v.waitingFor.includes(s) && !v.result;
                // 点数（パネルの辺）
                const ps = el('div', 'mj-ps' + (turn ? ' on' : '') + (wind === 0 ? ' dealer' : ''));
                ps.dataset.pos = p;
                ps.appendChild(el('b', 'mj-ps-wind', WIND[wind]));
                ps.appendChild(el('span', 'mj-ps-score', String(v.scores[s])));
                if (v.riichi[s]) ps.appendChild(el('i', 'mj-stick'));
                P.appendChild(ps);
                // 捨て牌（その人の前、その人の向き）
                const pond = el('div', 'mj-pond');
                v.discards[s].forEach(d => pond.appendChild(Art.img(d.t, 'mj-pt' + (d.taken ? ' mj-taken' : '') + (d.tsumogiri ? ' mj-tg' : ''), d.riichi, this.sk(s))));
                if (v.react && v.react.from === s && !v.react.chankan && pond.lastChild) pond.lastChild.classList.add('mj-last');
                if (this._fxSeat === s && pond.lastChild) { const el = pond.lastChild, sk = this.sk(s); el.classList.add('sk-mv', 'sk-' + sk); this._fxSeat = null; requestAnimationFrame(() => { try { Skins.fx('mahjong', sk, el); } catch (er) {} }); } // ✨ スキンの動きとつぶ
                side.appendChild(pond);
                // 山（残りの枚数に合わせて、辺ごとに少しずつ減る）
                const per = n === 2 ? 34 : n === 3 ? 27 : 17;
                const wall = el('div', 'mj-wall');
                const mine = Math.max(0, Math.min(per, totalStacks - ((s - v.dealer + n) % n) * per));
                for (let i = 0; i < mine; i++) wall.appendChild(el('i', 'mj-stack'));
                side.appendChild(wall);
                if (s !== v.seat) {
                    // ほかの人の手（立てた牌。局が終わったら表）と鳴き
                    const hd = el('div', 'mj-ohand');
                    const h = v.hands[s];
                    if (Array.isArray(h)) h.slice().sort((a, b) => a - b).forEach(t => hd.appendChild(Art.img(t, 'mj-ot', false, this.sk(s))));
                    else for (let i = 0; i < h; i++) hd.appendChild(el('i', 'mj-stand' + (this.sk(s) ? ' sk-' + this.sk(s) : '')));
                    side.appendChild(hd);
                    const ml = el('div', 'mj-smelds');
                    this.drawMelds(ml, v, s, 'mj-mt');
                    side.appendChild(ml);
                    // 名前の札（卓の外、まっすぐ）
                    const tag = this.el.stage.querySelector(`.mj-tag[data-pos="${p}"]`);
                    tag.hidden = false;
                    if (turn) tag.classList.add('on');
                    const seat = this.seats[s] || {};
                    tag.textContent = (seat.bot ? '🤖' : '') + (seat.name || `席${s + 1}`);
                }
            }
            // 「ポン！」などの吹き出し
            this.el.pops.innerHTML = '';
            if (this.popFor && Date.now() - this.popFor.at < 1300 && this.popFor.seat < n) {
                const pp = el('div', 'mj-pop', this.popFor.text);
                pp.dataset.pos = pos[this.popFor.seat];
                this.el.pops.appendChild(pp);
            }
            // 自分の手
            const H = this.el.hand;
            H.innerHTML = '';
            const mine = Array.isArray(v.hands[v.seat]) ? v.hands[v.seat] : [];
            const o = v.options && !v.react && !hidden ? v.options : null;
            if (!o || !mine.includes(this.picked)) this.picked = null; // 番が変わったら持ち上げた牌をもどす
            const mySk = this.sk(v.seat); this.mySk = mySk;
            if (hidden) { mine.forEach(() => H.appendChild(Art.img('back', 'mj-b', false, mySk))); }
            else {
                const drawn = v.drawn !== null && mine.includes(v.drawn) ? v.drawn : null;
                const sorted = mine.filter(t => t !== drawn).sort((a, b) => a - b);
                const put = (t, extra) => {
                    let cls = 'mj-b' + (extra || '');
                    if (o) {
                        const okList = this.riichiMode ? o.riichi : o.discard;
                        cls += okList.includes(t) ? ' mj-can' : ' mj-cannot';
                    }
                    if (t === this.picked && o) cls += ' mj-picked';
                    const im = Art.img(t, cls, false, mySk);
                    im.dataset.t = t;
                    H.appendChild(im);
                };
                sorted.forEach(t => put(t));
                if (drawn !== null) put(drawn, ' mj-drawn');
            }
            const MM = this.el.mymelds;
            MM.innerHTML = '';
            this.drawMelds(MM, v, v.seat, 'mj-m');
            this.renderActions(v, hidden);
            // 結果
            if (v.result && this.shownResult !== this.resultKey(v)) { this.shownResult = this.resultKey(v); setTimeout(() => this.showResult(), 700); }
        },
        sk(s) { const k = (this.seats[s] || {}).skin; return k && window.Skins && Skins.valid('mahjong', k) ? k : null; }, // 🎨 その席の牌のスキン
        resultKey(v) { return `${v.wind}-${v.handIdx}-${v.honba}-${v.scores.join(',')}`; },
        drawMelds(el, v, s, cls) {
            const sk = this.sk(s);
            for (const t of v.kita[s]) el.appendChild(Art.img(t, cls, false, sk));
            for (const m of v.melds[s]) {
                const g = document.createElement('span'); g.className = 'mj-meld';
                if (m.type === 'ankan') m.tiles.forEach((t, i) => g.appendChild(Art.img(i === 0 || i === 3 ? 'back' : t, cls, false, sk)));
                else m.tiles.forEach(t => g.appendChild(Art.img(t, cls, t === m.called, sk)));
                el.appendChild(g);
            }
        },
        renderActions(v, hidden) {
            const A = this.el.actions;
            A.innerHTML = '';
            const o = v.options;
            const btn = (text, cls, fn) => { const b = document.createElement('button'); b.className = 'mj-act ' + (cls || ''); b.textContent = text; b.onclick = fn; A.appendChild(b); return b; };
            let msg = '';
            if (v.result || v.over) { this.say(''); this.renderYaku(v, true); return; }
            if (!o || hidden) {
                const t = v.waitingFor.filter(s => s !== v.seat);
                msg = t.length ? `${t.map(s => (this.seats[s] || {}).name || `席${s + 1}`).join('・')} が考えています…` : '';
            } else if (v.react) {
                msg = `${M.tileName(v.react.t, v.rules)} が${v.react.chankan ? '加槓されました' : '捨てられました'}`;
                if (o.ron) btn('ロン', 'mj-win', () => this.send({ type: 'ron' }));
                if (o.pon) btn('ポン', '', () => this.send({ type: 'pon' }));
                if (o.chi && o.chi.length) btn('チー', '', () => o.chi.length === 1 ? this.send({ type: 'chi', tiles: o.chi[0] }) : this.choose('どれでチーしますか？', o.chi.map(p => ({ tiles: p.concat([v.react.t]).sort((a, b) => a - b), p })), it => this.send({ type: 'chi', tiles: it.p })));
                if (o.kan) btn('カン', '', () => this.send({ type: 'kan' }));
                btn('スキップ', 'mj-pass', () => this.send({ type: 'pass' }));
            } else {
                const touch = matchMedia('(pointer: coarse)').matches;
            msg = (this.riichiMode ? '立直: 捨てる牌を選んでください' : 'あなたの番です。捨てる牌を選んでください') + (touch ? '（もう1回タップで捨てる）' : '');
                if (o.tsumo) btn('ツモ', 'mj-win', () => this.send({ type: 'tsumo' }));
                if (o.riichi.length) btn(this.riichiMode ? '立直やめる' : 'リーチ', 'mj-riichi-btn', () => { this.riichiMode = !this.riichiMode; this.render(); });
                const kans = o.ankan.map(k => ({ tiles: (v.hands[v.seat] || []).filter(t => t >> 2 === k), a: { type: 'ankan', kind: k } }))
                    .concat(o.kakan.map(t => ({ tiles: [t], a: { type: 'kakan', tile: t } })));
                if (kans.length) btn('カン', '', () => kans.length === 1 ? this.send(kans[0].a) : this.choose('どれをカンしますか？', kans, it => this.send(it.a)));
                if (o.kita) btn('抜き', '', () => this.send({ type: 'kita' }));
                if (o.kyuushu) btn('九種九牌（流す）', 'mj-pass', () => this.send({ type: 'kyuushu' }));
            }
            // 待ち: 役がない待ちは「役なし」、ツモでしか役がつかない待ちは「ツモだけ」。フリテンはロンだけできない（ツモはできる）
            if (!hidden && v.myWaits && v.myWaits.length) {
                const info = v.waitInfo && v.waitInfo.length ? v.waitInfo : v.myWaits.map(k => ({ k, ron: true, tsumo: true }));
                msg += `　待ち: ${info.map(w => M.KIND_NAME[w.k] + (!w.ron && !w.tsumo ? '（役なし）' : !w.ron && !v.furiten ? '（ツモだけ）' : '')).join('・')}`
                    + (v.furiten ? '（フリテン: ロンはできない・ツモはできる）' : '') + (info.every(w => !w.ron && !w.tsumo) ? '　⚠ 役がないので、そろっても上がれない' : '');
            }
            if (!hidden && v.noYaku) msg += '　⚠ 形はそろったけど、役がないので上がれない';
            this.renderYaku(v, hidden);
            if (this.deadline) msg += `　⏱${Math.max(0, Math.ceil((this.deadline - Date.now()) / 1000))}`;
            this.say(msg);
        },
        // 🀄 役の候補（2026-12-05）: テンパイなら待ちごとの役、まだなら ねらえそうな役と「あと何枚」
        renderYaku(v, hidden) {
            const el = this.el.yaku; if (!el) return;
            let s = '';
            if (!hidden && !v.result && v.seat >= 0) {
                const info = (v.waitInfo || []).filter(w => w.yaku);
                if (info.length) s = '🀄 上がったときの役: ' + info.map(w => `${M.KIND_NAME[w.k]} ${w.yaku.length ? w.yaku.join('・') : '役なし'}`).join(' ／ ');
                else if (v.yakuHints) {
                    const h = v.yakuHints.map(y => y.need < 0 ? `${y.name}（${y.note}）` : y.need === 0 ? `${y.name} ✅${y.note ? '（' + y.note + '）' : ''}` : `${y.name} あと${y.need}枚`);
                    s = h.length ? '🀄 役の候補: ' + h.join('・') : '🀄 役の候補: なし（⚠ 鳴いた手は、役がないと上がれない）';
                }
            }
            if (el._t !== s) { el._t = s; el.textContent = s; }
        },
        tickDeadline() {
            if (!this.isOpen() || this.mode !== 'online' || !this.deadline || !this.sv || !this.sv.options) return;
            const m = this.el.msg.textContent.replace(/　⏱\d+$/, '');
            this.el.msg.textContent = m + `　⏱${Math.max(0, Math.ceil((this.deadline - Date.now()) / 1000))}`;
        },
        // 新しい出来事（音・「ポン！」の吹き出し）
        playEvents(v) {
            const evs = this.mode === 'online' ? (this.pendingEvents || []) : this.G.events.filter(e => e.q > this.lastSeq);
            this.pendingEvents = [];
            for (const e of evs) {
                if (e.q <= this.lastSeq) continue;
                this.lastSeq = e.q;
                if (e.e === 'discard') { snd('mj', 'tile'); if (this.sk(e.seat)) this._fxSeat = e.seat; }
                else if (e.e === 'draw' && e.seat === v.seat) snd('mj', 'draw');
                else if (e.e === 'call') { snd('mj', 'call'); this.popFor = { seat: e.seat, text: { pon: 'ポン！', chi: 'チー！', minkan: 'カン！', ankan: 'カン！', kakan: 'カン！', kita: '抜き！' }[e.call], at: Date.now() }; }
                else if (e.e === 'riichi') { snd('mj', 'riichi'); this.popFor = { seat: e.seat, text: 'リーチ！', at: Date.now() }; }
                else if (e.e === 'dora') snd('mj', 'dora');
                else if (e.e === 'start') { this.shownResult = null; this.el.dialog.hidden = true; }
            }
            if (this.popFor && Date.now() - this.popFor.at < 1300) { clearTimeout(this.popTimer); this.popTimer = setTimeout(() => { if (this.isOpen()) this.render(); }, 1350); }
        },

        // ---------------- 局の結果 ----------------
        name(s) { return (this.seats[s] || {}).name || `席${s + 1}`; },
        showResult() {
            const v = this.curView();
            if (!v || !v.result) return;
            const R = v.result, body = this.el.dialogBody;
            body.innerHTML = '';
            const h = document.createElement('h3');
            const add = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; body.appendChild(e); return e; };
            if (R.type === 'agari') {
                const myWin = R.wins.some(w => w.seat === v.seat);
                if (this.mode !== 'local' && this._emittedHand !== this.resultKey(v)) { this._emittedHand = this.resultKey(v); const w = R.wins.find(x => x.seat === v.seat); if (window.Meta) Meta.emit('mahjong', 'hand', w ? { win: true, tsumo: !!w.tsumo, yaku: (w.yaku || []).map(y => y[0]), han: w.han, yakuman: w.yakuman } : { win: false, dealtIn: R.wins.some(x => x.from === v.seat) }); }
                const iDealtIn = R.wins.some(w => w.from === v.seat);
                h.textContent = R.wins.map(w => `${this.name(w.seat)} ${w.tsumo ? 'ツモ' : 'ロン'}！`).join(' / ');
                body.appendChild(h);
                snd('ui', myWin && this.mode !== 'local' ? 'win' : iDealtIn && this.mode !== 'local' ? 'lose' : 'achieve');
                for (const w of R.wins) {
                    const box = add('div', 'mj-win-box');
                    if (!w.tsumo) box.appendChild(Object.assign(document.createElement('div'), { className: 'mj-from', textContent: `${this.name(w.from)} から` }));
                    const tl = document.createElement('div'); tl.className = 'mj-win-tiles';
                    const hand = (R.hands[w.seat] || []).slice();
                    if (w.tsumo) hand.splice(hand.indexOf(w.winTile), 1);
                    hand.sort((a, b) => a - b).forEach(t => tl.appendChild(Art.img(t, 'mj-m', false, this.sk(w.seat))));
                    tl.appendChild(Art.img(w.winTile, 'mj-m mj-wintile', false, this.sk(w.seat)));
                    const ml = document.createElement('span'); ml.className = 'mj-win-melds';
                    this.drawMelds(ml, v, w.seat, 'mj-m');
                    tl.appendChild(ml);
                    box.appendChild(tl);
                    const yl = document.createElement('div'); yl.className = 'mj-yaku';
                    w.yaku.forEach(([nm, hn]) => { const r = document.createElement('div'); r.innerHTML = ''; const a = document.createElement('span'); a.textContent = nm; const b = document.createElement('b'); b.textContent = typeof hn === 'number' ? `${hn}翻` : hn; r.append(a, b); yl.appendChild(r); });
                    box.appendChild(yl);
                    const total = document.createElement('div'); total.className = 'mj-total';
                    total.textContent = w.yakuman ? `役満${w.yakuman > 1 ? '×' + w.yakuman : ''}　${w.points.toLocaleString()}点` : `${w.han}翻${w.han < 5 ? w.fu + '符' : ''}${limitName(w.base)}　${w.points.toLocaleString()}点`;
                    box.appendChild(total);
                }
                const di = add('div', 'mj-dora');
                di.appendChild(Object.assign(document.createElement('span'), { textContent: 'ドラ表示 ' }));
                (R.doraInd || []).forEach(t => di.appendChild(Art.img(t, 'mj-s')));
                if (R.ura && R.ura.length) { di.appendChild(Object.assign(document.createElement('span'), { textContent: '　裏ドラ表示 ' })); R.ura.forEach(t => di.appendChild(Art.img(t, 'mj-s'))); }
            } else {
                h.textContent = R.reason === '流局' ? '流局' : `途中流局（${R.reason}）`;
                body.appendChild(h);
                snd('ui', 'close');
                if (R.nagashi && R.nagashi.length) add('p', '', `流し満貫: ${R.nagashi.map(s => this.name(s)).join('・')}`);
                if (R.reason === '流局') add('p', '', R.tenpai.length ? `テンパイ: ${R.tenpai.map(s => this.name(s)).join('・')}` : '全員ノーテン');
                for (const s of R.tenpai || []) {
                    const tl = add('div', 'mj-win-tiles');
                    tl.appendChild(Object.assign(document.createElement('span'), { className: 'mj-from', textContent: this.name(s) + ' ' }));
                    (R.hands[s] || []).forEach(t => tl.appendChild(Art.img(t, 'mj-s', false, this.sk(s))));
                }
            }
            // 点数の動き
            const tb = add('div', 'mj-deltas');
            for (let s = 0; s < v.n; s++) {
                const d = R.deltas[s];
                const r = document.createElement('div');
                const a = document.createElement('span'); a.textContent = this.name(s) + (s === v.seat && this.mode !== 'local' ? '（あなた）' : '');
                const b = document.createElement('b'); b.textContent = `${R.scores[s].toLocaleString()}点`;
                const c = document.createElement('span'); c.className = d > 0 ? 'mj-plus' : d < 0 ? 'mj-minus' : ''; c.textContent = d ? `（${d > 0 ? '+' : ''}${d.toLocaleString()}）` : '';
                r.append(a, b, c); tb.appendChild(r);
            }
            const row = add('div', 'bg-choice');
            if (v.over) {
                const fin = document.createElement('button'); fin.textContent = '最終結果へ'; fin.onclick = () => this.showFinal(); row.appendChild(fin);
            } else {
                const nx = document.createElement('button'); nx.textContent = '次の局へ';
                nx.onclick = () => {
                    if (this.mode === 'online') { this.sendServer({ type: 'mj_next' }); nx.disabled = true; nx.textContent = 'ほかの人を待っています…'; return; }
                    this.el.dialog.hidden = true;
                    M.nextHand(this.G);
                    this.coverFor = this.privacy ? -1 : this.viewer;
                    this.step();
                };
                row.appendChild(nx);
                const lk = document.createElement('button'); lk.textContent = '盤を見る';
                lk.onclick = () => { this.el.dialog.hidden = true; const again = document.createElement('button'); again.textContent = '結果をもう一度'; again.className = 'mj-act'; again.onclick = () => this.showResult(); this.el.actions.innerHTML = ''; this.el.actions.appendChild(again); };
                row.appendChild(lk);
            }
            this.el.dialog.hidden = false;
        },
        showFinal() {
            const v = this.curView();
            const F = v.final, body = this.el.dialogBody;
            body.innerHTML = '';
            const h = document.createElement('h3');
            const meFirst = this.mode !== 'local' && F.rank[0] === v.seat;
            if (this.mode !== 'local' && window.Records && this._recordedFinal !== F) { this._recordedFinal = F; Records.add('mahjong', { rank: F.rank.indexOf(v.seat) + 1, win: meFirst, mode: this.mode }); if (window.Meta) Meta.emit('mahjong', 'result', { rank: F.rank.indexOf(v.seat) + 1, n: this.n, mode: this.mode, level: this.level }); }
            h.textContent = meFirst ? '🏆 あなたが1位！' : '対局終了';
            body.appendChild(h);
            if (meFirst) snd('ui', 'win');
            const tb = document.createElement('div'); tb.className = 'mj-deltas';
            F.rank.forEach((s, i) => {
                const r = document.createElement('div');
                const a = document.createElement('span'); a.textContent = `${i + 1}位 ${this.name(s)}${s === v.seat && this.mode !== 'local' ? '（あなた）' : ''}`;
                const b = document.createElement('b'); b.textContent = `${F.scores[s].toLocaleString()}点`;
                r.append(a, b); tb.appendChild(r);
            });
            body.appendChild(tb);
            const row = document.createElement('div'); row.className = 'bg-choice';
            const again = document.createElement('button'); again.textContent = '🔁 もう一度';
            again.onclick = () => { this.el.dialog.hidden = true; if (this.mode === 'online') this.askExit(); else this.startLocal(this.mode); };
            const home = document.createElement('button'); home.textContent = '⚙ 設定にもどる';
            home.onclick = () => { this.el.dialog.hidden = true; this.askExit(); };
            const quit = document.createElement('button'); quit.textContent = '🚪 やめる';
            quit.onclick = () => { this.el.dialog.hidden = true; this.close(); };
            row.append(again, home, quit); body.appendChild(row);
            this.el.dialog.hidden = false;
        },

        // ---------------- オンライン（サーバーからのメッセージ） ----------------
        onServer(d) {
            switch (d.type) {
                case 'mj_start':
                    if (!this.el.root) this.init();
                    if (window.Lobby) { Lobby.started(); this.unmountLobby(); }
                    this.el.root.hidden = false;
                    this.mode = 'online';
                    this.G = null;
                    this.seats = d.names.map((nm, i) => ({ kind: 'online', name: nm, bot: !!(d.cpu && d.cpu[i]), skin: (d.skins && d.skins[i]) || null })); // skin: その人の牌のスキン
                    this.sv = null; this.lastSeq = 0; this.shownResult = null; this.riichiMode = false; this.deadline = 0;
                    break;
                case 'mj_view':
                    if (this.mode !== 'online') return;
                    {
                        const first = !this.sv;
                        this.sv = d.view;
                        if (d.cpu) this.seats.forEach((s, i) => { s.bot = !!d.cpu[i]; });
                        this.pendingEvents = (this.pendingEvents || []).concat(d.events || []);
                        this.deadline = d.deadline ? Date.now() + d.deadline : 0;
                        if (first) this.begin();
                        if (this.sv.options === null) this.riichiMode = false;
                        this.render();
                        if (this.sv.over && !this.sv.result) this.showFinal();
                    }
                    break;
                case 'mj_error':
                    this.say(d.reason || 'できませんでした。');
                    snd('ui', 'error');
                    if (this.sv) this.render();
                    break;
            }
        }
    };
    function limitName(base) { return base >= 8000 ? '・数え役満' : base >= 6000 ? '・三倍満' : base >= 4000 ? '・倍満' : base >= 3000 ? '・跳満' : base >= 2000 ? '・満貫' : ''; }

    window.Mahjong = MJ;
    window.MahjongArt = Art;
    // 🎲 アイコン: 🀄 は、この卓で使っている牌の絵（中）をそのまま使う
    try { if (window.Icons && Icons.setPicture) Icons.setPicture('mahjong', Art.url(33 * 4)); } catch (e) {}
})();
