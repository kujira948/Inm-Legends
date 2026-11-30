// =====================================================================
// 💌 個人チャット（2026-11-28）: オンラインの人を押すと、その人とだけ話せる
//   2026-12-01: 1日残る。相手は pid（つなぎ直しても変わらない番号）でさす。サーバーが24時間とっておき、
//   つないだときに dm_history で送ってくる。オフラインの人にも送れる（次に来たときに届く）
//   届いたときのお知らせは、右上に小さく（押すと開く）。読んだところは inamu_dm_read に覚える
// =====================================================================
(function () {
    'use strict';
    const DM = {
        convs: new Map(),   // pid -> { name, msgs: [{ me, text, time }], unread }
        idMap: {},          // オンラインの人の playerId -> pid（main.js の一覧から）
        key(id) { return (id && this.idMap[id]) || id; },
        setOnline(list) { (list || []).forEach(p => { if (p.id && p.pid) this.idMap[p.id] = p.pid; }); },
        readAt() { try { return JSON.parse(localStorage.getItem('inamu_dm_read') || '{}'); } catch (e) { return {}; } },
        markRead(id) { try { const r = this.readAt(); r[id] = Date.now(); localStorage.setItem('inamu_dm_read', JSON.stringify(r)); } catch (e) {} },
        cur: null,
        el: null,
        init() {
            const box = document.createElement('div');
            box.id = 'dm-box'; box.className = 'hidden';
            box.innerHTML = `
                <div class="dm-head"><div class="dm-tabs"></div><button class="dm-close" aria-label="閉じる">✕</button></div>
                <div class="dm-note">💌 個人チャット（1日たつと消えます。オフラインの人にも送れます）</div>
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
            fab.onclick = () => { const unread = [...this.convs].find(([k, c]) => c.unread); const first = (unread && unread[0]) || this.cur || [...this.convs.keys()][0]; if (first) this.open(first); };
        },
        conv(id, name) {
            let c = this.convs.get(id);
            if (!c) { c = { name: name || '???', msgs: [], unread: 0 }; this.convs.set(id, c); }
            if (name) c.name = name;
            return c;
        },
        open(id, name) {
            if (!this.el) this.init();
            id = this.key(id);
            this.conv(id, name).unread = 0; this.markRead(id);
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
                if (c.msgs.some(m => !m.me && m.time === d.time && m.text === d.text)) return; // 同じものが2回（タブが2つ）
                c.msgs.push({ me: false, text: d.text, time: d.time });
                if (this.isOpen() && this.cur === d.from) { this.markRead(d.from); this.render(); }
                else { c.unread++; this.toast(d.name, d.text, d.from); this.renderFab(); }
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
                (d.list || []).forEach(m => { const c = this.conv(m.with, m.name); c.msgs.push({ me: !!m.me, text: m.text, time: m.time }); if (!m.me && m.time > (rd[m.with] || 0)) c.unread++; });
                for (const [k, c] of old) if (!this.convs.has(k) && c.msgs.some(m => !m.sys)) this.convs.set(k, c); // 意見箱のお知らせなど
                if (this.cur && !this.convs.has(this.cur)) this.cur = null;
                if (this.isOpen() && this.cur) { this.convs.get(this.cur).unread = 0; this.render(); } else this.renderFab();
            }
        },
        // 右上に小さく出すお知らせ（押すと、その人との個人チャットを開く）
        toast(name, text, id) {
            let box = document.getElementById('achieve-toasts');
            if (!box) { box = document.createElement('div'); box.id = 'achieve-toasts'; document.body.appendChild(box); }
            const t = document.createElement('div'); t.className = 'achieve-toast dm-toast';
            const b = document.createElement('b'); b.textContent = '💌 ' + name; const s = document.createElement('span'); s.textContent = text;
            t.append(b, s); t.title = '押すと開く';
            t.onclick = () => { t.remove(); this.open(id); };
            box.appendChild(t);
            while (box.children.length > 5) box.firstChild.remove();
            setTimeout(() => t.classList.add('out'), 5200); setTimeout(() => t.remove(), 5800);
        },
        // つなぎ直したとき: 記録はサーバーから dm_history で届くので、ここでは消さない
        reset() { this.renderFab(); },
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
                if (!m.sys && m.time) { const tm = new Date(m.time); r.title = `${tm.getMonth() + 1}/${tm.getDate()} ${String(tm.getHours()).padStart(2, '0')}:${String(tm.getMinutes()).padStart(2, '0')}`; }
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
            const ta = mkE('textarea', 'fb-text'); ta.maxLength = 500; ta.rows = 5; ta.value = this.draft;
            ta.placeholder = this.cat === 'bug' ? 'どのゲームで、何をしたら、どうなったか' : this.cat === 'idea' ? 'こうしてほしい・こんなものがほしい' : this.cat === 'review' ? '遊んでみての感想（よかったところ・もっとこうなるとうれしいところ）' : '感想など';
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
                DM.onServer({ type: 'dm', from: it.pid || it.from || ('fb_' + it.id), name: it.name, text: `📮 意見箱 ${it.catJp}${d.late ? '（' + new Date(it.at).toLocaleString('ja-JP', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) + '）' : ''}\n${it.text}`, time: it.at });
                if (window.Debug && Debug.onFeedback) Debug.onFeedback(it);
            }
        }
    };
    window.Feedback = Feedback;

    // =====================================================================
    // ✍ レビューのおねがい（2026-12-01）: ときどき、右下に「ゲームのレビューを書いてください！！」を出す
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
            box.append(mkE('b', '', '✍ ゲームのレビューを書いてください！！'), mkE('p', '', '遊んでみてどうでしたか？ よかったところ・こうしてほしいところを、📮意見箱で教えてください。いただいた声で、もっとおもしろくします！'));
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
