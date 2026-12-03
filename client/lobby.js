// =====================================================================
// 🏠 部屋の一覧（いなむー・チェス・将棋・麻雀で共通。サーバーは server/lobby.js）
//   Lobby.mount(箱, 遊び, { settings: () => 今の設定, onLeave? }) で、その箱に
//   「部屋を作る」ボタン・部屋の一覧・入っている部屋（メンバー・開始・出る）を出す。
//   部屋の対戦ではレートは変わらない。開始すると、それぞれの遊びの開始メッセージ（created/joined・bg_start・mj_start）が届く。
// =====================================================================
(function () {
    'use strict';
    const L = {
        box: null, game: null, opts: null,
        list: [], room: null, note: '',

        sendMsg(o) {
            if (typeof socket !== 'undefined' && socket && socket.readyState === WebSocket.OPEN) { socket.send(JSON.stringify(o)); return true; }
            if (typeof connectToServer === 'function') connectToServer();
            this.note = 'サーバーにつないでいます…少し待ってから、もう一度押してください。';
            this.render();
            return false;
        },
        // 箱に一覧を出す（その遊びの部屋の一覧を受け取り始める）
        mount(box, game, opts) {
            if (this.box && this.box !== box) this.unmount();
            this.box = box; this.game = game; this.opts = opts || {};
            this.note = '';
            if (typeof savePlayerName === 'function') { try { savePlayerName(); sendRegisterPlayerName(); } catch (e) {} }
            this.sendMsg({ type: 'lobby_watch', game });
            this.render();
        },
        // 画面を閉じるとき: 一覧の受け取りをやめ、入っている部屋（まだ始まっていない）からも出る
        unmount() {
            if (this.room) this.leave();
            if (this.box) this.box.innerHTML = '';
            this.box = null; this.game = null;
            this.sendMsg({ type: 'lobby_watch', game: null });
        },
        inRoom() { return !!this.room; },
        create(game, settings) {
            settings = settings || (this.opts.settings ? this.opts.settings() : {});
            this.note = '';
            this.sendMsg({ type: 'lobby_create', game: game || this.game, settings });
        },
        join(id) { this.note = ''; this.sendMsg({ type: 'lobby_join', id }); },
        leave() { this.sendMsg({ type: 'lobby_leave' }); this.room = null; this.render(); },
        start() { this.sendMsg({ type: 'lobby_start' }); },
        setResume(on) { this.sendMsg({ type: 'lobby_resume', on: !!on }); }, // 💾 前回のつづきから・新しく

        // サーバーからのメッセージ（main.js の handleServerMessage から）
        onServer(d) {
            switch (d.type) {
                case 'lobby_list':
                    if (d.game !== this.game) return;
                    this.list = d.rooms || [];
                    break;
                case 'lobby_room':
                    this.room = d.room && (d.room.game === this.game || this.game === '*') ? d.room : null;
                    if (d.reason) this.note = d.reason;
                    break;
                case 'lobby_error':
                    this.note = d.reason || 'うまくいきませんでした。';
                    break;
            }
            this.render();
        },
        // 試合が始まった（部屋はなくなる）
        started() { this.room = null; this.note = ''; this.render(); if (this.game === '*' && window.RoomsUI) RoomsUI.close(); },

        render() {
            const box = this.box;
            if (!box) return;
            box.innerHTML = '';
            const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
            const r = this.room;
            if (r) {
                const panel = el('div', 'lb-room');
                panel.appendChild(el('div', 'lb-room-title', `🏠 ${r.members[0] || ''} の部屋`));
                panel.appendChild(el('div', 'lb-desc', r.desc));
                const ul = el('div', 'lb-members');
                for (let i = 0; i < r.max; i++) {
                    const nm = r.members[i];
                    ul.appendChild(el('div', 'lb-member' + (nm ? '' : ' lb-empty'), nm ? `👤 ${nm}${i === 0 ? '（部屋を作った人）' : ''}` : (r.min >= r.max ? '（空き）' : '🤖 空き → 開始するとCPU')));
                }
                panel.appendChild(ul);
                // 💾 前回のつづき（同じ遊び方で、前に途中で切れたものがあるとき・2026-12-03）
                if (r.resume) {
                    const rs = el('div', 'lb-resume' + (r.resume.on ? ' on' : ''));
                    const d = new Date(r.resume.at || Date.now());
                    rs.appendChild(el('div', 'lb-resume-t', `💾 前回のつづきがあります（${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}・${r.resume.info || ''}）`));
                    if ((r.resume.names || []).length) rs.appendChild(el('div', 'lb-resume-n', '前回: ' + r.resume.names.join('・')));
                    if (r.isHost) {
                        const ch = el('div', 'bg-choice lb-resume-ch');
                        const a = el('button', r.resume.on ? 'on' : '', '▶ つづきから'); a.onclick = () => this.setResume(true);
                        const b = el('button', r.resume.on ? '' : 'on', '🆕 新しく始める'); b.onclick = () => this.setResume(false);
                        ch.append(a, b); rs.appendChild(ch);
                    } else rs.appendChild(el('div', 'lb-resume-n', r.resume.on ? '開始すると、前回のつづきから始まります' : '新しく始めます'));
                    panel.appendChild(rs);
                }
                const row = el('div', 'lb-btns');
                if (r.isHost) {
                    const st = el('button', 'lb-start', r.members.length >= r.min ? '▶ 開始' : `あと${r.min - r.members.length}人で開始できます`);
                    st.disabled = r.members.length < r.min;
                    st.onclick = () => this.start();
                    row.appendChild(st);
                    const cl = el('button', 'lb-leave', '✖ 閉じる'); cl.onclick = () => this.leave(); row.appendChild(cl);
                } else {
                    row.appendChild(el('div', 'lb-wait', '⏳ 開始を待っています…'));
                    const lv = el('button', 'lb-leave', '🚪 出る'); lv.onclick = () => this.leave(); row.appendChild(lv);
                }
                panel.appendChild(row);
                box.appendChild(panel);
            } else {
                if (this.opts.onCreate) { const mk = el('button', 'lb-create', '＋ 部屋を作る'); mk.onclick = () => this.opts.onCreate(); box.appendChild(mk); }
                else { const mk = el('button', 'lb-create', '＋ 部屋を作る'); mk.onclick = () => this.create(); box.appendChild(mk); }
                const head = el('div', 'lb-head', `🏠 ${this.list.length}`);
                box.appendChild(head);
                const ul = el('div', 'lb-list');
                if (!this.list.length) ul.appendChild(el('div', 'lb-none', 'まだ部屋はありません'));
                this.list.forEach(x => {
                    const it = el('div', 'lb-item');
                    const info = el('div', 'lb-info');
                    info.appendChild(el('div', 'lb-item-title', `${(window.GAME_ICONS && GAME_ICONS[x.game]) || '🏠'} ${x.host} の部屋　👥 ${x.count}/${x.max}`));
                    info.appendChild(el('div', 'lb-desc', x.desc));
                    it.appendChild(info);
                    const jb = el('button', 'lb-join', x.count >= x.max ? '満員' : '▶ 入る');
                    jb.disabled = x.count >= x.max;
                    jb.onclick = () => this.join(x.id);
                    it.appendChild(jb);
                    ul.appendChild(it);
                });
                box.appendChild(ul);
            }
            if (this.note) box.appendChild(el('div', 'lb-note', this.note));
        }
    };
    window.Lobby = L;
})();
