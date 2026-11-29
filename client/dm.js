// =====================================================================
// 💌 個人チャット（2026-11-28）: オンラインの人を押すと、その人とだけ話せる
//   サーバーは中継するだけで保存しない。画面を閉じる・つなぎ直すと消える（その場だけのチャット）
// =====================================================================
(function () {
    'use strict';
    const DM = {
        convs: new Map(),   // playerId -> { name, msgs: [{ me, text, time }], unread }
        cur: null,
        el: null,
        init() {
            const box = document.createElement('div');
            box.id = 'dm-box'; box.className = 'hidden';
            box.innerHTML = `
                <div class="dm-head"><div class="dm-tabs"></div><button class="dm-close" aria-label="閉じる">✕</button></div>
                <div class="dm-note">💌 個人チャット（保存されません。閉じたり接続が切れたりすると消えます）</div>
                <div class="dm-msgs"></div>
                <div class="dm-row"><input type="text" class="dm-input" maxlength="100" placeholder="メッセージ（100文字まで）"><button class="dm-send">送信</button></div>`;
            document.body.appendChild(box);
            const fab = document.createElement('button');
            fab.id = 'dm-fab'; fab.className = 'hidden'; fab.textContent = '💌';
            document.body.appendChild(fab);
            this.el = { box, fab, tabs: box.querySelector('.dm-tabs'), msgs: box.querySelector('.dm-msgs'), input: box.querySelector('.dm-input') };
            box.querySelector('.dm-close').onclick = () => this.close();
            box.querySelector('.dm-send').onclick = () => this.send();
            this.el.input.addEventListener('keydown', e => { if (e.key === 'Enter') this.send(); });
            fab.onclick = () => { const first = this.cur || [...this.convs.keys()][0]; if (first) this.open(first); };
        },
        conv(id, name) {
            let c = this.convs.get(id);
            if (!c) { c = { name: name || '???', msgs: [], unread: 0 }; this.convs.set(id, c); }
            if (name) c.name = name;
            return c;
        },
        open(id, name) {
            if (!this.el) this.init();
            this.conv(id, name).unread = 0;
            this.cur = id;
            this.el.box.classList.remove('hidden');
            this.render();
            setTimeout(() => this.el.input.focus(), 30);
        },
        close() { if (this.el) this.el.box.classList.add('hidden'); this.cur = null; this.renderFab(); },
        isOpen() { return !!(this.el && !this.el.box.classList.contains('hidden')); },
        send() {
            const text = (this.el.input.value || '').trim();
            if (!text || !this.cur) return;
            if (typeof socket === 'undefined' || !socket || socket.readyState !== WebSocket.OPEN) { this.note('サーバーにつながっていません。'); return; }
            socket.send(JSON.stringify({ type: 'dm', to: this.cur, text }));
            this.el.input.value = '';
        },
        note(text) { const c = this.convs.get(this.cur); if (c) { c.msgs.push({ sys: true, text, time: Date.now() }); this.render(); } },
        onServer(d) {
            if (!this.el) this.init();
            if (d.type === 'dm') {
                const c = this.conv(d.from, d.name);
                c.msgs.push({ me: false, text: d.text, time: d.time });
                if (this.isOpen() && this.cur === d.from) this.render();
                else {
                    c.unread++;
                    if (typeof bigNotice === 'function') bigNotice(`💌 ${d.name}: ${d.text}`, '', 6000);
                    this.renderFab();
                }
                try { if (window.SoundManager) SoundManager.sfx('ui', 'open', { gap: 0 }); } catch (e) {}
            } else if (d.type === 'dm_sent') {
                const c = this.conv(d.to);
                c.msgs.push({ me: true, text: d.text, time: d.time });
                this.render();
            } else if (d.type === 'dm_error') {
                const c = this.conv(d.to);
                c.msgs.push({ sys: true, text: d.reason, time: Date.now() });
                this.render();
            }
        },
        // つなぎ直したら、前の相手の番号は使えなくなる（その場だけのチャット）
        reset() { this.convs.clear(); this.close(); this.renderFab(); },
        renderFab() {
            if (!this.el) return;
            const unread = [...this.convs.values()].reduce((s, c) => s + c.unread, 0);
            this.el.fab.classList.toggle('hidden', this.isOpen() || !this.convs.size);
            this.el.fab.textContent = unread ? `💌 ${unread}` : '💌';
            this.el.fab.classList.toggle('has', unread > 0);
        },
        render() {
            if (!this.el) return;
            const T = this.el.tabs; T.innerHTML = '';
            for (const [id, c] of this.convs) {
                const b = document.createElement('button');
                b.className = 'dm-tab' + (id === this.cur ? ' on' : '');
                b.textContent = c.name + (c.unread ? ` (${c.unread})` : '');
                b.onclick = () => this.open(id);
                T.appendChild(b);
            }
            const M = this.el.msgs; M.innerHTML = '';
            const c = this.convs.get(this.cur);
            if (c) for (const m of c.msgs) {
                const r = document.createElement('div');
                r.className = 'dm-msg' + (m.sys ? ' sys' : m.me ? ' me' : '');
                r.textContent = m.text;
                M.appendChild(r);
            }
            M.scrollTop = M.scrollHeight;
            this.renderFab();
        }
    };
    window.DM = DM;

    // =====================================================================
    // 📮 意見箱（2026-11-30）: 不具合・要望・その他を、権限のある人（管理者・副管理者・モデレーター）に直接送る
    //   送る: { type: 'feedback', cat, text }（500文字まで・30秒に1回・1日10回まで）→ サーバー（admin-tools.js）
    //   権限のある人には fb_new が届き、💌 個人チャットに「📮 名前」として出る（そのまま返事もできる。相手がオンラインなら届く）
    //   🛠 開発者のツールの「📮 意見箱」タブに一覧がある
    // =====================================================================
    const FB_CATS = [['bug', '🐞 不具合'], ['idea', '💡 要望'], ['other', '💬 その他']];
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
            const ta = mkE('textarea', 'fb-text'); ta.maxLength = 500; ta.rows = 5; ta.value = this.draft;
            ta.placeholder = this.cat === 'bug' ? 'どのゲームで、何をしたら、どうなったか' : this.cat === 'idea' ? 'こうしてほしい・こんなものがほしい' : '感想など';
            const cnt = mkE('div', 'fb-count', `${ta.value.length} / 500`);
            ta.oninput = () => { this.draft = ta.value; cnt.textContent = `${ta.value.length} / 500`; };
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
                DM.onServer({ type: 'dm', from: it.from || ('fb_' + it.id), name: '📮 ' + it.name, text: `📮 意見箱 ${it.catJp}${d.late ? '（' + new Date(it.at).toLocaleString('ja-JP', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) + '）' : ''}\n${it.text}`, time: it.at });
                if (window.Debug && Debug.onFeedback) Debug.onFeedback(it);
            }
        }
    };
    window.Feedback = Feedback;
})();
