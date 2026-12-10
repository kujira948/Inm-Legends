// =====================================================================
// 💬 チャット（2026-11-28 個人チャット → 2026-12-02 チャットに）
//   右下の 💬 ボタン（いつも出ている・角の丸い四角）を押すと、一覧が開く:
//     🌐 全体チャット・🏠 部屋のチャット（部屋に入っているとき）・オンラインの人・これまでの個人チャット → 押すと、そこで話せる
//   個人チャット: 相手は pid（つなぎ直しても変わらない番号）。サーバーが24時間とっておき、つないだときに dm_history で届く。
//     オフラインの人にも送れる（次に来たときに届く）。読んだところは inamu_dm_read
//   全体チャット: ホームの全体チャットと同じ（main.js から addGlobal / setGlobal）。部屋のチャット: lobby_rchat → room_chat（保存しない）
//   🔔 部屋ができたとき（room_new）・個人チャット・部屋のチャットが届いたときは、右上に小さく（押すと開く）
// =====================================================================
(function () {
    'use strict';
    const mk0 = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
    const hm = t => { const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
    // 🕘 メッセージの下に出す時刻（今日なら 時:分、ちがう日なら 月/日 時:分）
    const when = t => { const d = new Date(t), n = new Date(), hhmm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; return d.toDateString() === n.toDateString() ? hhmm : `${d.getMonth() + 1}/${d.getDate()} ${hhmm}`; };
    const GAME_JP = { inamu: 'いなむー', shogi: '将棋', chess: 'チェス', mahjong: '麻雀', reversi: 'リバーシ', block: 'ブロック', king: 'キング', deep: '灯の底', study: '勉強' };
    const DM = {
        convs: new Map(),   // pid -> { name, msgs: [{ me, text, time }], unread }
        idMap: {},          // オンラインの人の playerId -> pid（main.js の一覧から）
        online: [],         // オンラインの人 [{ id, pid, name, role }]
        global: [],         // 全体チャット [{ name, text, time }]
        room: [], roomUnread: 0, roomId: null,
        key(id) { return (id && this.idMap[id]) || id; },
        setOnline(list) { this.online = list || []; this.online.forEach(p => { if (p.id && p.pid) this.idMap[p.id] = p.pid; }); if (this.isOpen() && !this.cur) this.render(); },
        readAt() { try { return JSON.parse(localStorage.getItem('inamu_dm_read') || '{}'); } catch (e) { return {}; } },
        markRead(id) { try { const r = this.readAt(); r[id] = Date.now(); localStorage.setItem('inamu_dm_read', JSON.stringify(r)); } catch (e) {} },
        cur: null,          // null: 一覧・'global'・'room'・pid
        el: null,
        init() {
            const box = mk0('div'); box.id = 'dm-box'; box.className = 'hidden';
            box.innerHTML = `
                <div class="dm-head"><button class="dm-back" title="一覧">≡</button><b class="dm-title">💬 チャット</b><button class="dm-close" aria-label="閉じる">✕</button></div>
                <div class="dm-note"></div>
                <div class="dm-list"></div>
                <div class="dm-msgs"></div>
                <div class="dm-row"><input type="text" class="dm-input" maxlength="500" placeholder="メッセージ"><button class="dm-send">送信</button></div>`;
            document.body.appendChild(box);
            const fab = mk0('button'); fab.id = 'dm-fab'; fab.title = '💬 チャット（全体・部屋・個人）';
            document.body.appendChild(fab);
            this.el = { box, fab, title: box.querySelector('.dm-title'), note: box.querySelector('.dm-note'), list: box.querySelector('.dm-list'), msgs: box.querySelector('.dm-msgs'), row: box.querySelector('.dm-row'), input: box.querySelector('.dm-input') };
            box.querySelector('.dm-close').onclick = () => this.close();
            box.querySelector('.dm-back').onclick = () => { this.cur = null; this.render(); };
            box.querySelector('.dm-send').onclick = () => this.send();
            this.el.input.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) this.send(); });
            fab.onclick = () => { if (this.isOpen()) { this.close(); return; } const unread = [...this.convs].find(([k, c]) => c.unread); this.open(unread ? unread[0] : this.roomUnread ? 'room' : null); };
            this.renderFab();
        },
        conv(id, name) {
            let c = this.convs.get(id);
            if (!c) { c = { name: name || '???', msgs: [], unread: 0 }; this.convs.set(id, c); }
            if (name) c.name = name;
            return c;
        },
        // id なし: 一覧を開く
        open(id, name) {
            if (!this.el) this.init();
            if (id && id !== 'global' && id !== 'room') { id = this.key(id); this.conv(id, name).unread = 0; this.markRead(id); }
            if (id === 'room') this.roomUnread = 0;
            this.cur = id || null;
            this.el.box.classList.remove('hidden');
            this.render();
            this.sendRead(); this.seenGlobal();
            if (this.cur) setTimeout(() => this.el.input.focus(), 30);
        },
        close() { if (this.el) this.el.box.classList.add('hidden'); this.cur = null; this.renderFab(); },
        isOpen() { return !!(this.el && !this.el.box.classList.contains('hidden')); },
        sock() { return typeof socket !== 'undefined' && socket && socket.readyState === WebSocket.OPEN ? socket : null; },
        send() {
            const text = (this.el.input.value || '').trim(), s = this.sock();
            if (!text || !this.cur) return;
            if (!s) { this.note('サーバーにつながっていません。'); return; }
            if (this.cur === 'global') s.send(JSON.stringify({ type: 'lobby_chat', text }));
            else if (this.cur === 'room') s.send(JSON.stringify({ type: 'lobby_rchat', text }));
            else s.send(JSON.stringify({ type: 'dm', to: this.cur, text }));
            this.el.input.value = '';
        },
        note(text) { const L = this.cur === 'global' ? this.global : this.cur === 'room' ? this.room : (this.convs.get(this.cur) || {}).msgs; if (L) { L.push({ sys: true, text, time: Date.now() }); this.render(); } },
        // 全体チャット（main.js から）
        myName() { try { return (localStorage.getItem('inamu_player_name') || '').trim(); } catch (e) { return ''; } },
        setGlobal(list) { const me = this.myName(); this.global = (list || []).map(m => ({ name: m.name, text: m.text, time: m.time, id: m.id, rd: m.rd || 0, me: !!me && m.name === me })); if (this.cur === 'global') this.render(); this.seenGlobal(); },
        addGlobal(m) { if (!m) return; const me = this.myName(); this.global.push({ name: m.name, text: m.text, time: m.time, id: m.id, rd: m.rd || 0, me: !!me && m.name === me }); setTimeout(() => this.seenGlobal(), 50); if (this.global.length > 200) this.global.shift(); if (this.cur === 'global' && this.isOpen()) this.render(); },
        delGlobal(ids) { this.global = this.global.filter(m => !ids.includes(m.id)); if (this.cur === 'global') this.render(); },
        inRoom() { return !!(window.Lobby && Lobby.room); },
        // 👀 本当に見ているか（2026-12-05: 通知を見ただけ・ほかのタブにいる・💤 おやすみ中 は見ていない）
        looking() { return !document.hidden && !(window.Afk && Afk.on); },
        // 👀 既読（2026-12-04）: 個人チャットを開いて見ている → 相手に「既読」を送る（届いた中でいちばん新しい時刻まで）
        sendRead() {
            const id = this.cur, s = this.sock(); if (!s || !this.isOpen() || !this.looking() || !id || !/^[0-9a-f]{16}$/.test(id)) return;
            const c = this.convs.get(id); if (!c) return;
            const last = c.msgs.reduce((a, m) => !m.me && !m.sys && m.time > a ? m.time : a, 0);
            if (!last || last <= (c.sentRd || 0)) return;
            c.sentRd = last; s.send(JSON.stringify({ type: 'dm_read', with: id, upTo: last }));
        },
        // 👀 タブ・おやすみからもどって、開いたままの個人チャットを見た → そこで既読
        catchUp() {
            if (!this.isOpen() || !this.looking() || !this.cur || this.cur === 'global' || this.cur === 'room') return;
            const c = this.convs.get(this.cur); if (!c) return;
            if (c.unread) { c.unread = 0; this.markRead(this.cur); this.render(); }
            this.sendRead();
        },
        // 全体チャットを見ている（ここの全体チャットか、ホームのチャット欄が見えている）→ どこまで見たかを送る
        //   2026-12-05: ホームのチャット欄は、ほかの世界の画面がかぶっているとき（通知だけ見えている）は見ていない（lobbyChatVisible）。
        //     ここで個人チャット・部屋のチャットを開いているときも、ホームのチャット欄は見ていないことにする
        seenGlobal() {
            const s = this.sock(); if (!s || !this.looking()) return;
            const other = this.isOpen() && this.cur !== 'global';
            const home = !other && (typeof lobbyChatVisible === 'function' ? lobbyChatVisible() : false);
            if (!home && !(this.isOpen() && this.cur === 'global')) return;
            const last = [...this.global].reverse().find(m => m.id && !m.me && !m.sys);
            if (!last || last.id === this._seenId) return;
            this._seenId = last.id; s.send(JSON.stringify({ type: 'chat_seen', id: last.id }));
        },
        onServer(d) {
            if (!this.el) this.init();
            if (d.type === 'dm') {
                const c = this.conv(d.from, d.name);
                if (c.msgs.some(m => !m.me && m.time === d.time && m.text === d.text)) return; // 同じものが2回（タブが2つ）
                c.msgs.push({ me: false, text: d.text, time: d.time });
                if (this.isOpen() && this.cur === d.from && this.looking()) { this.markRead(d.from); this.render(); this.sendRead(); }
                else if (this.isOpen() && this.cur === d.from) { c.unread++; this.render(); this.renderFab(); } // 開いたまま、ほかのタブにいる → もどって見たら既読
                else { c.unread++; this.toast('💌 ' + d.name, d.text, () => this.open(d.from)); this.renderFab(); if (this.isOpen() && !this.cur) this.render(); }
                try { if (window.SoundManager) SoundManager.sfx('ui', 'open', { gap: 0 }); } catch (e) {}
            } else if (d.type === 'dm_sent') {
                const c = this.conv(this.key(d.to), d.name);
                if (this.cur && this.cur !== d.to && this.key(this.cur) === d.to) this.cur = d.to;
                c.msgs.push({ me: true, text: d.text, time: d.time });
                this.render();
            } else if (d.type === 'dm_offline') {
                const c = this.conv(this.key(d.to)); c.msgs.push({ sys: true, text: 'オフラインの人です。次に来たときに届きます。', time: Date.now() }); this.render();
            } else if (d.type === 'dm_error') {
                const c = this.conv(this.key(d.to));
                c.msgs.push({ sys: true, text: d.reason, time: Date.now() });
                this.render();
            } else if (d.type === 'dm_history') {
                // 1日分を、サーバーの記録で入れかえる（つなぎ直したとき）
                const rd = this.readAt(), old = this.convs;
                this.convs = new Map();
                (d.list || []).forEach(m => { const c = this.conv(m.with, m.name); c.msgs.push({ me: !!m.me, text: m.text, time: m.time, rd: !!m.rd }); if (!m.me && m.time > (rd[m.with] || 0)) c.unread++; });
                for (const [k, c] of old) if (!this.convs.has(k) && c.msgs.some(m => !m.sys)) this.convs.set(k, c); // 意見箱のお知らせなど
                if (this.cur && this.cur !== 'global' && this.cur !== 'room' && !this.convs.has(this.cur)) this.cur = null;
                if (this.isOpen()) { const c = this.convs.get(this.cur); if (c) c.unread = 0; this.render(); this.sendRead(); } else this.renderFab();
            } else if (d.type === 'dm_read') { // 👀 相手が読んだ
                const c = this.convs.get(d.with); if (!c) return;
                c.msgs.forEach(m => { if (m.me && m.time <= d.upTo) m.rd = true; });
                if (this.isOpen() && this.cur === d.with) this.render();
            } else if (d.type === 'chat_seen') { // 👀 全体チャットの既読の人数
                const C = d.counts || {}; let ch = false;
                this.global.forEach(m => { if (m.id && C[m.id] !== undefined) { m.rd = C[m.id]; ch = true; } });
                if (ch && this.isOpen() && this.cur === 'global') this.render();
            } else if (d.type === 'room_chat') {
                if (this.roomId !== d.room) { this.roomId = d.room; this.room = []; }
                this.room.push({ name: d.name, text: d.text, time: d.time, me: !!d.mine });
                if (this.isOpen() && this.cur === 'room') this.render();
                else if (!d.mine) { this.roomUnread++; this.toast('🏠 ' + d.name + '（部屋）', d.text, () => this.open('room')); this.renderFab(); }
            } else if (d.type === 'room_chat_error') { if (this.cur === 'room') this.note(d.reason); }
            else if (d.type === 'room_new') {
                // 🔔 だれかが部屋を作った（押すと部屋の一覧）
                this.toast('🏠 部屋ができました', `${d.host} さん・${GAME_JP[d.game] || d.game}${d.desc ? '（' + String(d.desc).slice(0, 40) + '）' : ''}`, () => { if (window.RoomsUI) RoomsUI.open(); });
                try { if (window.SoundManager) SoundManager.sfx('ui', 'open', { gap: 200 }); } catch (e) {}
            }
        },
        // 右上に小さく出すお知らせ（押すと開く）
        toast(title, text, onclick) {
            let box = document.getElementById('achieve-toasts');
            if (!box) { box = mk0('div'); box.id = 'achieve-toasts'; document.body.appendChild(box); }
            const t = mk0('div', 'achieve-toast dm-toast');
            t.append(mk0('b', '', title), mk0('span', '', text)); t.title = '押すと開く';
            t.onclick = () => { t.remove(); onclick && onclick(); };
            box.appendChild(t);
            while (box.children.length > 5) box.firstChild.remove();
            setTimeout(() => t.classList.add('out'), 5200); setTimeout(() => t.remove(), 5800);
        },
        // つなぎ直したとき: 記録はサーバーから dm_history で届くので、ここでは消さない
        reset() { this.renderFab(); },
        unread() { return [...this.convs.values()].reduce((s, c) => s + c.unread, 0) + this.roomUnread; },
        renderFab() {
            if (!this.el) return;
            const n = this.unread(), f = this.el.fab;
            f.classList.remove('hidden');
            f.innerHTML = ''; f.append(mk0('span', 'dm-fab-ic', '💬'));
            if (n) f.appendChild(mk0('span', 'dm-fab-n', n > 99 ? '99+' : String(n)));
            f.classList.toggle('has', n > 0);
            f.classList.toggle('open', this.isOpen());
        },
        render() {
            if (!this.el) return;
            const E = this.el, cur = this.cur;
            if (cur === 'room' && !this.inRoom()) this.cur = null;
            const listMode = !this.cur;
            E.list.hidden = !listMode; E.msgs.hidden = listMode; E.row.hidden = listMode;
            E.box.querySelector('.dm-back').hidden = listMode;
            if (listMode) {
                E.title.textContent = '💬 チャット'; E.note.textContent = 'だれと話す？（個人チャットは1日たつと消えます）';
                E.list.innerHTML = '';
                const row = (ic, name, sub, n, fn, cls) => { const b = mk0('button', 'dm-li' + (cls ? ' ' + cls : '') + (sub ? '' : ' one')); b.append(mk0('span', 'dm-li-ic', ic), mk0('b', '', name)); if (sub) b.appendChild(mk0('span', 'dm-li-sub', sub)); if (n) b.appendChild(mk0('i', 'dm-li-n', String(n))); b.onclick = fn; E.list.appendChild(b); };
                const last = L => L.length ? `${L[L.length - 1].name ? L[L.length - 1].name + ': ' : ''}${L[L.length - 1].text}` : '';
                row('🌐', '全体チャット', last(this.global), 0, () => this.open('global'), 'dm-li-global');
                if (this.inRoom()) row('🏠', '部屋のチャット', last(this.room) || '部屋に入っている人だけ', this.roomUnread, () => this.open('room'), 'dm-li-room');
                const me = typeof myPlayerId !== 'undefined' ? myPlayerId : null, seen = new Set();
                const others = this.online.filter(p => p.id !== me && p.pid);
                E.list.appendChild(mk0('div', 'dm-sec', `🟢 オンライン（${others.length}人）`));
                if (!others.length) E.list.appendChild(mk0('div', 'dm-empty', 'ほかにオンラインの人はいません'));
                const lastP = c => { const m = c && c.msgs.length ? c.msgs[c.msgs.length - 1] : null; return m ? (m.time ? `🕘${when(m.time)} ` : '') + m.text : ''; };
                others.forEach(p => { seen.add(p.pid); const c = this.convs.get(p.pid); row('👤', p.name, lastP(c), c ? c.unread : 0, () => this.open(p.pid, p.name), p.role ? 'role-' + p.role : ''); });
                const past = [...this.convs].filter(([k]) => !seen.has(k));
                if (past.length) { E.list.appendChild(mk0('div', 'dm-sec', '🕘 これまでの個人チャット')); past.forEach(([k, c]) => row('💌', c.name, lastP(c), c.unread, () => this.open(k), 'dm-li-off')); }
            } else {
                const L = this.cur === 'global' ? this.global : this.cur === 'room' ? this.room : (this.convs.get(this.cur) || { msgs: [] }).msgs;
                E.title.textContent = this.cur === 'global' ? '🌐 全体チャット' : this.cur === 'room' ? '🏠 部屋のチャット' : '💌 ' + ((this.convs.get(this.cur) || {}).name || '');
                E.note.textContent = this.cur === 'global' ? 'みんなに見えます' : this.cur === 'room' ? '同じ部屋の人だけに見えます（保存されません）' : '個人チャット（1日たつと消えます。オフラインの人にも送れます）';
                const group = this.cur === 'global' || this.cur === 'room';
                E.msgs.innerHTML = '';
                for (const m of L) {
                    const r = mk0('div', 'dm-msg' + (m.sys ? ' sys' : m.me ? ' me' : '') + (group && !m.sys && !m.me && window.chatMention && chatMention(m) ? ' mention' : ''));
                    if (group && !m.sys && !m.me && m.name) r.appendChild(mk0('b', 'dm-msg-name', m.name));
                    r.appendChild(document.createTextNode(m.text));
                    if (!m.sys && m.time) { r.title = hm(m.time); r.appendChild(mk0('span', 'dm-msg-time', when(m.time))); } // 🕘 送った時刻（2026-12-03）
                    if (m.me && !m.sys && (this.cur === 'global' ? m.rd > 0 : this.cur !== 'room' && m.rd)) { const k = mk0('span', 'dm-msg-read', this.cur === 'global' ? `既読 ${m.rd}` : '既読'); k.title = this.cur === 'global' ? `${m.rd}人が見た` : '相手が見た'; r.appendChild(k); } // 👀 既読（2026-12-04）
                    E.msgs.appendChild(r);
                }
                E.msgs.scrollTop = E.msgs.scrollHeight;
            }
            this.renderFab();
        }
    };
    window.DM = DM;
    setInterval(() => { if (document.hidden || (window.Afk && Afk.on)) return; try { DM.seenGlobal(); DM.catchUp(); } catch (e) {} }, 3000); // ホームに戻ったときなども、見た分を送る
    document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(() => { try { DM.catchUp(); DM.seenGlobal(); } catch (e) {} }, 300); });
    // 💬 ボタンはいつも出す
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => DM.el || DM.init()); else setTimeout(() => DM.el || DM.init(), 0);

    // =====================================================================
    // 📮 意見箱（2026-11-30）: 不具合・要望・その他を、権限のある人（管理者・副管理者・モデレーター）に直接送る
    //   送る: { type: 'feedback', cat, text }（5000文字まで・30秒に1回・1日10回まで）→ サーバー（admin-tools.js）
    //   権限のある人には fb_new が届き、💌 個人チャットに「📮 名前」として出る（そのまま返事もできる。相手がオンラインなら届く）
    //   🛠 開発者のツールの「📮 意見箱」タブに一覧がある
    // =====================================================================
    const FB_CATS = [['bug', '🐞 不具合'], ['idea', '💡 要望'], ['review', '⭐ レビュー'], ['other', '💬 その他']];
    const mkE = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
    const Feedback = {
        cat: 'idea', draft: '', box: null, sending: false,
        open() {
            const box = mkE('div', 'fb-box'); this.box = box;
            const m = window.Hub && Hub.popup('📮 意見箱', '', box); if (m) m.dataset.kind = 'feedback';
            this.render();
        },
        render() {
            const B = this.box; if (!B) return;
            B.innerHTML = '';
            B.appendChild(mkE('div', 'fb-lead', '管理する人に、直接とどきます（ほかの人には見えません）'));
            const cats = mkE('div', 'fb-cats');
            FB_CATS.forEach(([k, l]) => { const b = mkE('button', 'fb-cat' + (k === this.cat ? ' on' : ''), l); b.onclick = () => { this.cat = k; this.render(); }; cats.appendChild(b); });
            const ta = mkE('textarea', 'fb-text'); ta.maxLength = 5000; ta.rows = 7; ta.value = this.draft;
            ta.placeholder = this.cat === 'bug' ? 'どの世界で、何をしたら、どうなったか' : this.cat === 'idea' ? 'こうしてほしい・こんなものがほしい' : this.cat === 'review' ? '遊んでみての感想（よかったところ・もっとこうなるとうれしいところ）' : '感想など';
            const cnt = mkE('div', 'fb-count', `${ta.value.length} / 5000`);
            ta.oninput = () => { this.draft = ta.value; cnt.textContent = `${ta.value.length} / 5000`; };
            const send = mkE('button', 'fb-send', this.sending ? '送っています…' : '📮 送る'); send.disabled = this.sending;
            send.onclick = () => this.send();
            this.msgEl = mkE('div', 'fb-msg', this.msg || '');
            B.append(cats, ta, cnt, send, this.msgEl);
        },
        send() {
            const text = (this.draft || '').trim();
            if (text.length < 2) { this.show('意見を書いてください。', true); return; }
            if (typeof socket === 'undefined' || !socket || socket.readyState !== WebSocket.OPEN) { this.show('サーバーにつながっていません。', true); return; }
            socket.send(JSON.stringify({ type: 'feedback', cat: this.cat, text }));
            this.sending = true; this.render();
            clearTimeout(this._t); this._t = setTimeout(() => { if (this.sending) { this.sending = false; this.show('返事がありません。もう一度送ってください。', true); } }, 8000);
        },
        show(t, bad) { this.msg = (bad ? '⚠ ' : '') + t; this.render(); if (this.msgEl) this.msgEl.classList.toggle('bad', !!bad); },
        onServer(d) {
            if (d.type === 'fb_res') {
                this.sending = false; clearTimeout(this._t);
                if (d.ok) this.draft = '';
                this.show(d.text || '', !d.ok);
                try { if (window.SoundManager) SoundManager.sfx('ui', d.ok ? 'achieve' : 'error', { gap: 0 }); } catch (e) {}
            } else if (d.type === 'fb_new' && d.item) {
                // 権限のある人へ: 💌 個人チャットに出す（その人がオンラインなら、そのまま返事ができる）
                const it = d.item;
                DM.onServer({ type: 'dm', from: it.pid || it.from || ('fb_' + it.id), name: it.name, text: `📮 意見箱 ${it.catJp}${d.late ? '（' + new Date(it.at).toLocaleString('ja-JP', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) + '）' : ''}\n${it.text}`, time: it.at });
                if (window.Debug && Debug.onFeedback) Debug.onFeedback(it);
            } else if (d.type === 'star_gift') {
                for (const g of Array.isArray(d.list) ? d.list : []) if (g && g.id && !this.gifts.some(x => x.id === g.id)) this.gifts.push(g);
                this.showGift();
            }
        },
        // 🌟 良かった意見へのスター: ホームを見ているときに1つずつ出す（ほかのことをしている間は出さない）。「受け取る」で財布へ
        gifts: [],
        showGift() {
            if (!this.gifts.length || document.getElementById('gift-pop')) return;
            if (!(window.Home && Home.visible()) || (window.Account && !['active', 'none', '', undefined, null].includes(Account.state))) return;
            const hp = document.getElementById('hub-popup'); if (hp && !hp.classList.contains('hidden')) return; // デイリーボーナスなどのあと
            const g = this.gifts[0], got = () => { try { socket.send(JSON.stringify({ type: 'gift_ok', id: g.id })); } catch (e) {} this.gifts.shift(); };
            if ((Meta.wallet().gifts || []).includes(g.id)) { got(); this.showGift(); return; } // もう受け取っている
            const m = mkE('div', ''), box = mkE('div', 'gift-box'); m.id = 'gift-pop'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-label', 'スターが送られました');
            const b = mkE('button', 'gift-ok', '受け取る');
            b.onclick = () => { m.remove(); Meta.gift(g.id, g.n); got(); try { if (window.Account && Account.upload) Account.upload(); } catch (e) {} try { SoundManager.sfx('ui', 'win', { gap: 0 }); } catch (e) {} setTimeout(() => this.showGift(), 300); };
            box.append(mkE('p', '', 'あなたのこの意見が良かったので、スターが送られました。'), mkE('blockquote', '', g.text), mkE('b', '', `🌟 +${Number(g.n).toLocaleString()}`), mkE('p', '', 'これからも意見を書いてほしいです。'), b);
            m.appendChild(box); document.body.appendChild(m); b.focus(); try { SoundManager.sfx('ui', 'achieve', { gap: 0, important: true }); } catch (e) {}
        }
    };
    window.Feedback = Feedback;
    setInterval(() => { try { Feedback.showGift(); } catch (e) {} }, 1500);

    // =====================================================================
    // ✍ レビューのおねがい（2026-12-01）: ときどき、右下に「この世界のレビューを書いてください！！」を出す
    //   条件: このページを開いて15分たった・ホームを見ている・前に出してから3日たった（「あとで」は1日・「もう出さない」なら出さない）
    //   「書く」で意見箱（⭐ レビュー）を開く。保存: inamu_review = { next, never }
    // =====================================================================
    const REVIEW_KEY = 'inamu_review', OPENED = Date.now();
    const rv = () => { try { return JSON.parse(localStorage.getItem(REVIEW_KEY) || '{}'); } catch (e) { return {}; } };
    const rvSave = o => { try { localStorage.setItem(REVIEW_KEY, JSON.stringify(Object.assign(rv(), o))); } catch (e) {} };
    const ReviewAsk = {
        check(force) {
            const s = rv();
            if (document.getElementById('review-ask')) return;
            if (!force) {
                if (s.never || Date.now() < (s.next || 0) || Date.now() - OPENED < 15 * 60 * 1000) return;
                if (!document.body.classList.contains('hub-open')) return; // ホームを見ているときだけ（ゲームのじゃまをしない）
                if (!(window.Account && Account.info())) return;
            }
            rvSave({ next: Date.now() + 3 * 86400000 });
            const box = mkE('div', ''); box.id = 'review-ask';
            box.append(mkE('b', '', '✍ この世界のレビューを書いてください！！'), mkE('p', '', '遊んでみてどうでしたか？ よかったところ・こうしてほしいところを、📮意見箱で教えてください。いただいた声で、もっとおもしろくします！'));
            const row = mkE('div', 'ra-btns');
            const go = mkE('button', 'ra-go', '✍ 書く'); go.onclick = () => { box.remove(); Feedback.cat = 'review'; Feedback.open(); };
            const later = mkE('button', '', 'あとで'); later.onclick = () => { box.remove(); rvSave({ next: Date.now() + 86400000 }); };
            const never = mkE('button', '', 'もう出さない'); never.onclick = () => { box.remove(); rvSave({ never: true }); };
            const x = mkE('button', 'ra-x', '✕'); x.onclick = () => box.remove();
            row.append(go, later, never); box.append(row, x);
            document.body.appendChild(box);
        }
    };
    window.ReviewAsk = ReviewAsk;
    setInterval(() => { try { ReviewAsk.check(); } catch (e) {} }, 60 * 1000);
})();
