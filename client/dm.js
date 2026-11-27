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
})();
