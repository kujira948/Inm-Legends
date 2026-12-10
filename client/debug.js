// =====================================================================
// 🛠 開発者のツール（2026-11-28 / 2026-11-29 に作り直し）
//   ホームの 左の「🛠 開発者のツール」（2026-12-06 左下の 🛠 から うつした・home.js の renderBtns）。出るのは、アカウント「管理者」と、管理者に権限をもらった人（副管理者・モデレーター）だけ
//   👥 プレイヤー: さがす・タイムアウト（チャットだけ止める）・キック・名前を変える・データ消去・アカウント消去・権限
//   💬 チャット: 1つずつ消す・全部消す・お知らせ　📜 記録: だれが何をしたか　📊 アンケート: 答えの 数（survey.js）
//   🧪 この端末: この端末の記録を変える（スター・農園・キングなど。管理者だけ）
//   どれができるかはサーバー（server/admin-tools.js）が決める。ここはボタンを出すだけ
// =====================================================================
(function () {
    'use strict';
    const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
    const send = o => { try { if (typeof socket !== 'undefined' && socket && socket.readyState === WebSocket.OPEN) { socket.send(JSON.stringify(o)); return true; } } catch (e) {} return false; };
    const LV = { owner: 3, sub: 2, mod: 1 };
    // 📋 文をコピー（使えないブラウザでは、かくした入れ物から）
    async function copyText(t) {
        try { await navigator.clipboard.writeText(t); return true; } catch (e) {}
        try { const ta = document.createElement('textarea'); ta.value = t; ta.style.cssText = 'position:fixed;left:-9999px;top:0'; document.body.appendChild(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove(); return ok; } catch (e) { return false; }
    }
    const ROLE_JP = { owner: '管理者', sub: '副管理者', mod: 'モデレーター' };
    const ago = ms => { if (!ms) return '不明'; const m = Math.floor((Date.now() - ms) / 60000); return m < 1 ? 'さっき' : m < 60 ? `${m}分前` : m < 1440 ? `${Math.floor(m / 60)}時間前` : `${Math.floor(m / 1440)}日前`; };
    const left = until => { const ms = until - Date.now(); return ms <= 0 ? '' : ms >= 86400000 ? `${Math.ceil(ms / 86400000)}日` : ms >= 3600000 ? `${Math.ceil(ms / 3600000)}時間` : `${Math.ceil(ms / 60000)}分`; };
    const D = {
        fab: null, box: null, note: '', role: null, tab: 'players', q: '', filter: 'all', open1: null, data: null,
        lv() { return Math.max(LV[this.role] || 0, window.Account && Account.isAdmin && Account.isAdmin() ? 3 : 0); },
        isAdmin() { return this.lv() >= 3; },   // 管理者（この端末の記録も変えられる）
        canUse() { return this.lv() > 0; },
        init() { // 権限が 変わったら ホームの 左の ボタンを 出す・けす
            setInterval(() => { const c = this.canUse(); if (c !== this._can) { this._can = c; this.homeBtns(); } if (!c && this.isShown()) this.close(); }, 1000);
        },
        homeBtns() { try { if (window.Home && Home.renderBtns) Home.renderBtns(); } catch (e) {} this.sideBtn(); },
        // 🛠 は 左上の ☰（SYSTEM MENU）の中（2026-12-10）。まだ見ていない意見の数は ☰ とボタンに出す
        sideBtn() {
            const b = document.getElementById('btn-sidebar-dbg'); if (!b) return;
            const can = this.canUse(), n = can ? (this.fbUnread || 0) : 0, txt = n > 99 ? '99+' : String(n);
            if (!b._on) { b._on = 1; b.onclick = () => { const x = document.getElementById('btn-close-sidebar'); if (x) x.click(); this.open(); }; }
            b.classList.toggle('hidden', !can);
            const c = b.querySelector('.sb-count'); if (c) { c.textContent = txt; c.hidden = !n; }
            const h = document.getElementById('btn-hamburger'); let dot = h && h.querySelector('em.sb-dot');
            if (h && !dot) { dot = document.createElement('em'); dot.className = 'sb-dot'; dot.hidden = true; h.appendChild(dot); }
            if (dot) { dot.textContent = txt; dot.hidden = !n; }
        },
        say(t, bad) { this.note = t; const n = this.box && this.box.querySelector('.dbg-note'); if (n) { n.textContent = t; n.classList.toggle('bad', !!bad); } },
        req(action, o) { if (!send(Object.assign({ type: 'adm', action }, o || {}))) this.say('⚠ サーバーにつながっていません', true); },
        refresh() { this.req('list', { q: this.q }); },

        // ---------------- サーバーから ----------------
        onServer(d) {
            switch (d.type) {
                case 'adm_role': this.role = d.role || null; if (window.Hub && Hub.drawer) Hub.render(); break;
                case 'adm_res':
                    if (d.star && this.fb) { const x = this.fb.find(y => y.id === d.star.id); if (x) x.star = d.star.n; if (this.isShown() && this.tab === 'fb') this.render(); this.say(d.text, !d.ok); break; } // 🌟 送った
                    if (d.fb) { this.fb = d.fb; if (this.isShown()) this.render(); break; }
                    if (d.survey) { this.survey = d.survey; if (this.isShown()) this.render(); break; }
                    if (d.rankSelf && !d.players) { if (this.data) this.data.rankSelf = d.rankSelf; this.say('✅ ' + d.text); if (this.isShown()) this.render(); break; }
                    if (d.pass) { this.say('✅ ' + d.text); try { prompt('🔑 新しいパスワード。本人に伝えてください', `ログイン名: ${d.pass.name}　パスワード: ${d.pass.pass}`); } catch (e) {} break; }
                    if (d.test) { this.lastTest = d.test; this.say('✅ ' + d.text); try { prompt('🧪 テストアカウント（コピーして、べつのブラウザやシークレットウィンドウでログイン）', `ログイン名: ${d.test.name}　パスワード: ${d.test.pass}`); } catch (e) {} this.refresh(); break; }
                    if (d.players) { this.data = d; if (d.role) this.role = d.role; if (this.isShown()) this.render(); }
                    else { if (d.text) this.say((d.ok ? '✅ ' : '⚠ ') + d.text, !d.ok); if (d.ok) this.refresh(); }
                    break;
                case 'adm_notice': this.notice(d.text || ''); break;
                case 'adm_timeout': this.timeoutCover(+d.until || Date.now() + 60000); break;
                case 'adm_kicked':
                    if (typeof connectToServer !== 'undefined') connectToServer.kickedUntil = Date.now() + 60000; // 1分はつなぎ直さない
                    this.notice(d.text || ''); break;
                case 'adm_rename':
                    try { localStorage.setItem('inamu_player_name', d.name); const i = document.getElementById('player-name'); if (i) i.value = d.name; } catch (e) {}
                    this.notice(`✏ 開発者が、あなたの名前を「${d.name}」に変えました。`); break;
                case 'adm_wipe': {
                    // この端末の記録を消す（端末の番号・アカウント・名前は残す）
                    const keep = ['inamu_user_token', 'inamu_account', 'inamu_player_name'];
                    try { Object.keys(localStorage).filter(k => k.startsWith('inamu_') && !keep.includes(k)).forEach(k => localStorage.removeItem(k)); } catch (e) {}
                    this.notice('🗑 開発者が、あなたの記録を消しました。読みこみ直します。');
                    if (!window.__noWipeReload) setTimeout(() => location.reload(), 2500);
                    break;
                }
                case 'adm_acct_removed':
                    try { if (window.Account) { Account.setInfo(null); Account.state = null; if (Account.renderPanel) Account.renderPanel(); } } catch (e) {}
                    this.notice('👤 開発者が、あなたのアカウントを消しました。この端末の記録はそのまま残っています。'); break;
            }
        },
        // ⏳ タイムアウト（2026-12-10）: あけるまで画面をおおって、つなぎ直さない
        timeoutCover(until) {
            if (typeof connectToServer !== 'undefined') connectToServer.kickedUntil = until;
            let el = document.getElementById('timeout-cover');
            if (!el) { el = document.createElement('div'); el.id = 'timeout-cover'; el.innerHTML = '<b>⏳ タイムアウト中です</b><p></p>'; document.body.appendChild(el); }
            const tick = () => {
                const ms = until - Date.now();
                if (ms <= 0) { clearInterval(this._toT); el.remove(); if (typeof connectToServer !== 'undefined') { clearTimeout(connectToServer.retryTimer); connectToServer(); } return; }
                const m = Math.ceil(ms / 60000);
                el.querySelector('p').textContent = `開発者に接続を切られました。あと${m >= 1440 ? Math.ceil(m / 1440) + '日' : m >= 60 ? Math.ceil(m / 60) + '時間' : m + '分'}で、またつながります`;
            };
            clearInterval(this._toT); this._toT = setInterval(tick, 15000); tick();
        },
        notice(t) { try { if (typeof bigNotice === 'function') bigNotice(t, 'announce', 8000); } catch (e) {} },

        // ---------------- 画面 ----------------
        isShown() { return !!(this.box && !this.box.classList.contains('hidden')); },
        open() {
            if (!this.canUse()) return;
            if (!this.box) {
                const m = mk('div', 'hub-popup'); m.id = 'dbg-popup';
                m.innerHTML = '<div class="hub-popup-box dbg-box"><div class="hub-popup-title"><span>🛠 開発者のツール</span><button aria-label="閉じる">✕</button></div><div class="hub-popup-body"></div></div>';
                m.querySelector('.hub-popup-title button').onclick = () => this.close();
                m.addEventListener('click', e => { if (e.target === m) this.close(); });
                document.body.appendChild(m); this.box = m;
            }
            this.box.classList.remove('hidden');
            if ((this.tab === 'local' || this.tab === 'worlds') && !this.isAdmin()) this.tab = 'players';
            this.render(); this.refresh();
        },
        close() { if (this.box) this.box.classList.add('hidden'); },
        render() {
            const B = this.box.querySelector('.hub-popup-body'), same = this._rtab === this.tab, sc = same ? [B.scrollTop].concat([...B.querySelectorAll('.dbg-list')].map(x => x.scrollTop)) : null; B.innerHTML = ''; this._rtab = this.tab; // 2026-12-10「意見を消すと一番上に飛ぶ」: 同じタブなら、スクロールの位置を残す
            const who = mk('div', 'dbg-who', `あなたは「${ROLE_JP[this.isAdmin() ? 'owner' : this.role] || '？'}」`);
            // 🏆 自分をランキングに出すか（2026-12-02: 権限のある人は、ふつうは出ない）
            const rs = this.data && this.data.rankSelf === 'show';
            const rb = this.btn(rs ? '🏆 自分をランキングに出す: ON' : '🙈 自分をランキングに出さない', () => this.req('rankself', { mode: rs ? 'hide' : 'show' }), rs ? 'ok small' : 'small');
            rb.title = '押すと切りかわります'; who.appendChild(rb);
            const tabs = mk('div', 'dbg-tabs');
            [['players', '👥 プレイヤー'], ['chat', '💬 チャット'], ['fb', '📮 意見箱'], ['survey', '📊 アンケート'], ['log', '📜 記録']].concat(this.isAdmin() ? [['worlds', '🌍 世界'], ['local', '🧪 この端末']] : []).forEach(([k, l]) => { const b = mk('button', k === this.tab ? 'on' : '', l + (k === 'fb' && this.fbUnread ? ` (${this.fbUnread})` : '')); b.onclick = () => { this.tab = k; if (k === 'fb') { this.req('fb'); this.fbUnread = 0; this.renderBadge(); } if (k === 'survey') this.req('survey'); this.render(); }; tabs.appendChild(b); });
            B.append(who, tabs);
            const body = mk('div', 'dbg-body'); B.appendChild(body);
            if (this.tab === 'players') this.renderPlayers(body);
            else if (this.tab === 'chat') this.renderChat(body);
            else if (this.tab === 'log') this.renderLog(body);
            else if (this.tab === 'fb') this.renderFb(body);
            else if (this.tab === 'survey') this.renderSurvey(body);
            else if (this.tab === 'worlds') this.renderWorlds(body);
            else this.renderLocal(body);
            B.appendChild(mk('div', 'dbg-note' + (/^⚠/.test(this.note) ? ' bad' : ''), this.note || 'ボタンを押すと、サーバーに頼みます'));
            if (sc) { B.scrollTop = sc[0]; B.querySelectorAll('.dbg-list').forEach((x, i) => { x.scrollTop = sc[i + 1] || 0; }); }
        },
        btn(label, fn, cls) { const b = mk('button', 'dbg-btn' + (cls ? ' ' + cls : ''), label); b.onclick = e => { e.stopPropagation(); try { fn(); } catch (er) { this.say('⚠ ' + er.message, true); } }; return b; },
        // 🌍 世界の公開・非公開（管理者だけ）: 非公開の世界は、管理者にだけ一覧に出る
        renderWorlds(P) {
            const L = mk('div', 'dbg-list dbg-worlds');
            (window.Hub && Hub.worlds ? Hub.worlds() : []).forEach(w => {
                const r = mk('div', 'dbg-arow'); r.dataset.id = w.id;
                r.append(mk('span', 'dbg-alabel', `${w.icon} ${w.name}`),
                    this.btn('公開', () => this.req('worldvis', { id: w.id, name: w.name, hide: false }), w.hidden ? '' : 'on'),
                    this.btn('非公開', () => this.req('worldvis', { id: w.id, name: w.name, hide: true }), w.hidden ? 'on' : ''));
                L.appendChild(r);
            });
            P.append(mk('div', 'dbg-dim', '非公開の世界は、管理者にだけ出ます'), L);
        },
        renderPlayers(P) {
            const bar = mk('div', 'dbg-search');
            const inp = mk('input'); inp.type = 'search'; inp.placeholder = '名前・アカウント名でさがす'; inp.value = this.q; inp.maxLength = 20;
            inp.onkeydown = e => { if (e.key === 'Enter') { this.q = inp.value; this.refresh(); } };
            bar.append(inp, this.btn('🔍 さがす', () => { this.q = inp.value; this.refresh(); }), this.btn('🔄', () => this.refresh()));
            if (this.isAdmin()) { const tb = this.btn('🧪 テストアカウントを作る', () => this.req('mktest')); tb.title = '使い捨てのアカウント（だれも使わなくなって10分か、24時間で消える）'; bar.appendChild(tb); }
            const fl = mk('div', 'dbg-filter');
            [['all', 'すべて'], ['online', 'オンライン'], ['mute', 'タイムアウト中'], ['role', '権限あり']].forEach(([k, l]) => { const b = mk('button', k === this.filter ? 'on' : '', l); b.onclick = () => { this.filter = k; this.render(); }; fl.appendChild(b); });
            P.append(bar, fl);
            const d = this.data;
            if (!d) { P.appendChild(mk('div', 'dbg-empty', '読みこみ中…')); return; }
            let list = d.players.list;
            if (this.filter === 'online') list = list.filter(p => p.online);
            if (this.filter === 'mute') list = list.filter(p => p.mute > Date.now());
            if (this.filter === 'role') list = list.filter(p => p.role);
            P.appendChild(mk('div', 'dbg-count', `${list.length}人（全部で ${d.players.total}人${d.players.total > 200 ? '・新しい200人だけ' : ''}）`));
            const L = mk('div', 'dbg-list');
            if (!list.length) L.appendChild(mk('div', 'dbg-empty', 'いません'));
            list.forEach(p => {
                const row = mk('div', 'dbg-prow' + (p.online ? ' on' : '') + (this.open1 === p.pid ? ' open' : ''));
                row.dataset.pid = p.pid;
                const head = mk('div', 'dbg-phead');
                const nm = mk('div', 'dbg-pname'); nm.append(mk('span', 'dbg-dot'), mk('b', '', p.name));
                if (p.acct) nm.appendChild(mk('span', 'dbg-acct', '👤 ' + p.acct));
                if (p.role) nm.appendChild(mk('span', 'dbg-badge r-' + p.role, ROLE_JP[p.role]));
                if (p.test) nm.appendChild(mk('span', 'dbg-badge r-test', '🧪 テスト'));
                if (p.rankShow && p.rankShow !== 'auto') nm.appendChild(mk('span', 'dbg-badge', p.rankShow === 'show' ? '🏆 出す' : '🙈 ランキングに出さない'));
                if (p.mute > Date.now()) nm.appendChild(mk('span', 'dbg-badge mute', '⏳ あと' + left(p.mute)));
                head.append(nm, mk('span', 'dbg-pmeta', `${p.online ? 'オンライン' : ago(p.lastSeen)}・🏆${p.score.toLocaleString()}`));
                head.onclick = () => { this.open1 = this.open1 === p.pid ? null : p.pid; this.render(); };
                row.appendChild(head);
                if (this.open1 === p.pid) row.appendChild(this.actions(p));
                L.appendChild(row);
            });
            P.appendChild(L);
        },
        // 1人にできること（えらさに合わせて出す。自分と同じかえらい人にはできない）
        actions(p) {
            const A = mk('div', 'dbg-pact'), lv = this.lv(), pid = p.pid;
            if ((LV[p.role] || 0) >= lv) { A.appendChild(mk('div', 'dbg-empty', `「${ROLE_JP[p.role]}」には何もできません`)); return A; }
            const row = (label, btns) => { const r = mk('div', 'dbg-arow'); r.appendChild(mk('span', 'dbg-alabel', label)); btns.forEach(b => r.appendChild(b)); A.appendChild(r); };
            row('⏳ タイムアウト', [[5, '5分'], [60, '1時間'], [1440, '1日'], [10080, '7日']].map(([m, l]) => this.btn(l, () => this.req('timeout', { pid, min: m })))
                .concat(p.mute > Date.now() ? [this.btn('✅ 解除', () => this.req('untimeout', { pid }), 'ok')] : []));
            row('🔧 そのほか', [
                this.btn('🚪 キック', () => { if (!p.online) return this.say('⚠ オンラインではありません', true); if (confirm(`「${p.name}」の接続を切りますか？（1分ほどつなぎ直せません）`)) this.req('kick', { pid }); }),
                this.btn('✏ 名前を変える', () => { const n = prompt(`「${p.name}」の新しい名前（20文字まで）`, p.name); if (n && n.trim()) this.req('rename', { pid, name: n.trim() }); })
            ]);
            if (lv >= 2) row('🗑 消す', [
                this.btn('🗑 データ消去', () => { if (confirm(`「${p.name}」の記録（点・レート・保存した記録・その人の端末の記録）を全部消しますか？\n元にもどせません。`)) this.req('wipe', { pid }); }, 'danger'),
                p.acct ? this.btn('👤 アカウント消去', () => { if (confirm(`アカウント「${p.acct}」を消しますか？\nこの名前とパスワードでログインできなくなります。元にもどせません。`)) this.req('acctdel', { pid }); }, 'danger') : mk('span', 'dbg-dim', 'アカウントなし')
            ]);
            if (lv >= 3 && p.acct) row('🔑 パスワード', [this.btn('新しくする', () => { if (confirm(`アカウント「${p.acct}」のパスワードを新しくしますか？\n今のパスワードは使えなくなります。`)) this.req('passreset', { pid }); }, 'danger')]);
            if (lv >= 3) row('🏆 ランキング', [['auto', 'ふつう'], ['show', '出す'], ['hide', '出さない']].map(([m, l]) => this.btn(l, () => this.req('rankset', { pid, mode: m }), (p.rankShow || 'auto') === m ? 'on' : '')));
            if (lv >= 3) row('🛠 権限', [['', 'なし'], ['mod', 'モデレーター'], ['sub', '副管理者']].map(([r, l]) => this.btn(l, () => { if (r && !confirm(`「${p.name}」を「${l}」にしますか？`)) return; this.req('role', { pid, role: r }); }, (p.role || '') === r ? 'on' : '')));
            return A;
        },
        renderChat(P) {
            const lv = this.lv(), d = this.data;
            if (lv >= 2) {
                const an = mk('div', 'dbg-search');
                const inp = mk('input'); inp.placeholder = '全員に出すお知らせ'; inp.maxLength = 1000;
                an.append(inp, this.btn('📢 出す', () => { if (inp.value.trim() && confirm('全員にお知らせを出しますか？')) { this.req('announce', { text: inp.value.trim() }); inp.value = ''; } }));
                P.appendChild(an);
            }
            const head = mk('div', 'dbg-count', '全体チャット（新しい60件）');
            if (lv >= 2) head.appendChild(this.btn('🗑 全部消す', () => { if (confirm('全体チャットを全部消しますか？')) this.req('chatclear'); }, 'danger'));
            P.appendChild(head);
            const L = mk('div', 'dbg-list');
            const msgs = d ? d.chat.slice().reverse() : [];
            if (!msgs.length) L.appendChild(mk('div', 'dbg-empty', d ? 'ありません' : '読みこみ中…'));
            msgs.forEach(m => {
                const r = mk('div', 'dbg-chatrow');
                const t = new Date(m.time || 0);
                r.append(mk('span', 'dbg-ctime', `${t.getMonth() + 1}/${t.getDate()} ${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`), mk('b', '', m.name), mk('span', 'dbg-ctext', m.text), this.btn('🗑', () => this.req('chatdel', { id: m.id }), 'danger small'));
                L.appendChild(r);
            });
            P.appendChild(L);
        },
        // 📮 意見箱: 送られた意見（新しい順・100件）。届いたときは 💌 にも出る
        onFeedback(it) {
            if (this.fb && !this.fb.some(x => x.id === it.id)) this.fb.unshift(it);
            if (this.isShown() && this.tab === 'fb') this.render(); else { this.fbUnread = (this.fbUnread || 0) + 1; this.renderBadge(); }
        },
        renderBadge() { this.homeBtns(); }, // 📮 まだ見ていない意見の数は ☰ と 🛠 のボタンに
        // 📊 アンケート: えらばれた 数（多い順・棒）と さいきんの 答え
        renderSurvey(P) {
            const all = this.survey;
            if (!all) { P.appendChild(mk('div', 'dbg-empty', '読みこみ中…')); return; }
            const gm = id => window.Survey ? Survey.game(id) : { ic: '', n: id };
            all.forEach(S => {
                P.appendChild(mk('div', 'dbg-count', `${S.q}（${S.max}つまで）・${S.n}人`));
                const L = mk('div', 'dbg-list dbg-sv'), top = Math.max(1, ...Object.values(S.count));
                Object.keys(S.count).sort((a, b) => S.count[b] - S.count[a]).forEach(k => {
                    const g = gm(k), r = mk('div', 'dbg-svrow'), bar = mk('span', 'dbg-svbar'), fill = mk('i');
                    fill.style.width = (S.count[k] / top * 100) + '%'; bar.appendChild(fill);
                    r.append(mk('span', 'dbg-svname', `${g.ic} ${g.n}`), bar, mk('b', '', `${S.count[k]}`), mk('span', 'dbg-svpct', S.n ? Math.round(S.count[k] / S.n * 100) + '%' : '－'));
                    L.appendChild(r);
                });
                if (S.recent.length) { L.appendChild(mk('div', 'dbg-count', 'さいきんの 答え')); S.recent.forEach(x => { const r = mk('div', 'dbg-chatrow'); r.append(mk('span', 'dbg-ctime', ago(x.at)), mk('b', '', x.name), mk('span', 'dbg-ctext', x.picks.map(k => gm(k).ic + gm(k).n).join('・'))); L.appendChild(r); }); }
                P.appendChild(L);
            });
            P.appendChild(this.btn('🔄', () => this.req('survey'), 'small'));
        },
        renderFb(P) {
            const L = mk('div', 'dbg-list'), list = this.fb || [];
            P.appendChild(mk('div', 'dbg-count', `意見 ${list.length}件（新しい順）`));
            if (!this.fb) L.appendChild(mk('div', 'dbg-empty', '読みこみ中…'));
            else if (!list.length) L.appendChild(mk('div', 'dbg-empty', 'まだありません'));
            list.forEach(x => {
                const r = mk('div', 'dbg-chatrow dbg-fbrow');
                const reply = this.btn('💌', () => { if (window.DM) DM.open(x.pid || x.from, x.name); }, 'small');
                reply.title = '個人チャットで返事（オフラインの人にも、次に来たときに届く）';
                const cp = this.btn('📋', () => copyText(x.text).then(ok => this.say(ok ? '📋 コピーしました' : '⚠ コピーできませんでした', !ok)), 'small');
                cp.title = '文をコピー';
                r.append(mk('span', 'dbg-ctime', ago(x.at)), mk('b', '', `${x.name} ${x.catJp}`), mk('span', 'dbg-ctext', x.text), reply, cp);
                if (x.star) r.appendChild(mk('span', 'dbg-star', `🌟${x.star.toLocaleString()} 送った`));
                if (this.lv() >= 2) { // 🌟 良かった意見にスターを送る
                    const w = mk('span', 'dbg-starbox'), n = mk('input'); n.type = 'number'; n.min = 1; n.max = 100000; n.step = 1; n.placeholder = 'スター'; n.setAttribute('aria-label', '送るスターの数');
                    const go = () => { const v = Math.floor(+n.value); if (!(v >= 1 && v <= 100000)) { this.say('⚠ スターの数は1〜100,000で入れてください', true); return; } if (!confirm(`「${x.name}」に🌟${v.toLocaleString()}を送りますか？`)) return; n.value = ''; this.req('fbstar', { id: x.id, n: v }); };
                    n.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) go(); }; w.append(n, this.btn('🌟 送る', go, 'ok small')); r.appendChild(w);
                }
                if (this.lv() >= 2) r.appendChild(this.btn('🗑', () => { this.req('fbdel', { id: x.id }); this.fb = this.fb.filter(y => y.id !== x.id); this.render(); }, 'danger small'));
                L.appendChild(r);
            });
            P.appendChild(L);
        },
        renderLog(P) {
            const L = mk('div', 'dbg-list'), log = this.data ? this.data.log : [];
            P.appendChild(mk('div', 'dbg-count', 'だれが何をしたか（新しい順・サーバーを起動しなおすと消えます）'));
            if (!log.length) L.appendChild(mk('div', 'dbg-empty', 'まだありません'));
            log.forEach(x => { const r = mk('div', 'dbg-chatrow'); r.append(mk('span', 'dbg-ctime', ago(x.at)), mk('b', '', x.by), mk('span', 'dbg-ctext', x.what)); L.appendChild(r); });
            P.appendChild(L);
        },

        // ---------------- 🧪 この端末（管理者だけ） ----------------
        // 農園: 記録を読みこんで、変えて、保存して、画面を新しくする
        farm(fn, msg) {
            const F = window.IdleFarm; if (!F) return;
            if (!F.s) F.load();
            fn(F, F.s); F.save();
            if (F.isOpen()) F.renderPanel(true);
            this.say('🌾 ' + msg);
        },
        king(fn, msg) { const T = window.TowerDefense; if (!T) return; const r = fn(T); if (T.isOpen() && !T.st && T.el.setup && !T.el.setup.hidden) T.renderSetup(); this.say('🏰 ' + (r || msg)); },
        rhythmAuto() {
            if (this._rh) { clearInterval(this._rh); this._rh = 0; this.say('🎵 自動で演奏 OFF'); return; }
            this._rh = setInterval(() => {
                const R = window.RhythmGame, P = R && R.play; if (!P || P.ended) return;
                const t = R.now();
                for (const n of P.notes) if (!n.done && !n.holding && Math.abs(n.t - t) < 0.012) R.hit(n.lane, n.type === 'flick');
            }, 4);
            this.say('🎵 自動で演奏 ON（曲を始めると自動で押す）');
        },
        renderLocal(B) {
            const sec = (title, btns) => {
                B.appendChild(mk('div', 'dbg-sec', title));
                const row = mk('div', 'dbg-row');
                btns.forEach(([label, fn, danger]) => row.appendChild(this.btn(label, fn, danger ? 'danger' : '')));
                B.appendChild(row);
            };
            const ask = (text, fn) => () => { if (confirm(text)) fn(); };
            sec('共通', [
                ['🌟 スター +1000', () => { Meta.addStars(1000, '🛠 デバッグ'); this.say('🌟 +1000'); }],
                ['📅 デイリーを全部達成', () => { const S = Meta.dailyState(); S.list.forEach(m => { m.done = true; m.prog = 9999; }); localStorage.setItem('inamu_daily', JSON.stringify(S)); Meta.renderBar(); this.say('📅 全部達成にしました（受け取りはデイリーの画面で）'); }],
                ['🔄 読みこみ直す', () => location.reload()]
            ]);
            sec('🌾 農園', [
                ['🌾 お米 ×1000', () => this.farm((F, s) => F.earn(F.B.isBig(s.rice) ? F.B.mul(s.rice, 999) : Math.max(1e6, s.rice * 999)), 'お米 ×1000')],
                ['🌱 種もみ +100', () => this.farm((F, s) => { s.seeds += 100; s.seedsAll = (s.seedsAll || 0) + 100; }, '種もみ +100')],
                ['🌾 黄金の稲穂 +10', () => this.farm((F, s) => { s.ears = (s.ears || 0) + 10; s.earsAll = (s.earsAll || 0) + 10; }, '黄金の稲穂 +10')],
                ['🍀 実りの葉 +500', () => { const F = window.IdleFarm; if (!F) return; const w = JSON.parse(localStorage.getItem('inamu_idle_leaf') || '{}'); w.n = (w.n || 0) + 500; w.earned = (w.earned || 0) + 500; w.got = w.got || {}; localStorage.setItem('inamu_idle_leaf', JSON.stringify(w)); if (F.isOpen()) F.renderPanel(true); this.say('🍀 実りの葉 +500'); }],
                ['💎 星の宝石 +5', () => this.farm((F, s) => { s.gems = (s.gems || 0) + 5; s.gemsAll = (s.gemsAll || 0) + 5; }, '星の宝石 +5')],
                ['🔓 転生+10・天地返し+3', () => this.farm((F, s) => { s.rebirths += 10; s.tenchis = (s.tenchis || 0) + 3; }, '転生+10・天地返し+3（タブが開く）')],
                ['🧪 研究を今すぐ終える', () => this.farm((F, s) => { if (s.resCur) s.resCur.end = Date.now() - 1; F.tick(); }, '研究を終えました')],
                ['✨ キメラを呼ぶ', () => this.farm((F, s) => { if (F.isOpen()) { if (s.chal) throw new Error('チャレンジ中はキメラが来ません'); F.spawnGolden(); } else throw new Error('農園を開いてから押してください'); }, 'キメラを呼びました')],
                ['⏩ 1時間すすめる', () => { const F = window.IdleFarm; if (!F) return; if (!F.s) F.load(); const open = F.isOpen(); if (open) F.close(); F.s.last = Date.now() - 3600 * 1000; try { localStorage.setItem('inamu_idle', JSON.stringify(F.s)); } catch (e) {} if (open) { F.open(); } this.say(open ? '🌾 1時間すすめました' : '🌾 次に農園を開くと、1時間たったことになります'); }],
                ['🏆 チャレンジを今すぐクリア', () => this.farm((F, s) => { if (!s.chal) throw new Error('チャレンジ中ではありません'); F.endChallenge(true); }, 'チャレンジをクリアにしました')],
                ['🗑 農園の記録を消す', ask('農園の記録（スキルの木・実りの葉もふくむ）を全部消しますか？', () => { if (window.IdleFarm && IdleFarm.isOpen()) IdleFarm.close(); localStorage.removeItem('inamu_idle'); localStorage.removeItem('inamu_idle_tree'); localStorage.removeItem('inamu_idle_leaf'); if (window.IdleFarm) IdleFarm.s = null; this.say('🗑 農園の記録を消しました'); }), true]
            ]);
            sec('🏰 キング', [
                ['👑 コイン +10000', () => this.king(T => { T.addCoins(10000); }, 'コイン +10000')],
                ['📖 ユニットを全部仲間に', () => this.king(T => { const s = T.meta(); T.allUnitKeys().forEach(k => { s.units[k] = s.units[k] || { lv: 0, shards: 0 }; s.units[k].shards += 50; }); T.writeSave(s); }, 'ユニットを全部仲間に（かけら+50）')],
                ['★ 全マップ ★3（全部開く）', () => this.king(T => { const s = T.meta(); for (let i = 0; i < 5; i++) s.maps[i] = { stars: 3, best: Math.max(30, (s.maps[i] || {}).best || 0) }; T.writeSave(s); }, '全マップ ★3')],
                ['💧 マナ +1000（遊んでいる間）', () => this.king(T => { if (!T.st) return 'ステージを始めてから押してください'; T.st.mana += 1000; T.renderBar(); }, 'マナ +1000')],
                ['❤ 城を満タン', () => this.king(T => { if (!T.st) return 'ステージを始めてから押してください'; T.st.lives = T.st.maxLives; }, '城を満タンにしました')],
                ['⏩ ウェーブ +5', () => this.king(T => { if (!T.st) return 'ステージを始めてから押してください'; if (T.st.waveActive || T.st.spawnQ.length) return 'ウェーブの合間に押してください'; T.st.wave += 5; T.renderNext(); }, 'ウェーブ +5')],
                ['🗑 キングの記録を消す', ask('キングの記録（コイン・ユニット・ステージ）を全部消しますか？', () => { if (window.TowerDefense && TowerDefense.isOpen()) TowerDefense.close(); localStorage.removeItem('inamu_td_save'); this.say('🗑 キングの記録を消しました'); }), true]
            ]);
            sec('🎵 リズム・🥤 いなむー', [
                ['🎵 自動で演奏 ON/OFF', () => this.rhythmAuto()],
                ['🔓 図鑑のシークレットを全部開放', () => { const disc = JSON.parse(localStorage.getItem('inamu_discovered_chimeras') || '[]'); const all = [...new Set(disc.concat(Object.values(SECRET_CHIMERAS).map(c => c.id)))]; if (typeof CloudSyncManager !== 'undefined') CloudSyncManager.saveDiscoveredChimeras(all); else localStorage.setItem('inamu_discovered_chimeras', JSON.stringify(all)); this.say('🔓 図鑑を全部開放しました'); }]
            ]);
            const ver = (document.querySelector('meta[name="app-version"]') || {}).content || '?';
            let size = 0; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); size += k.length + (localStorage.getItem(k) || '').length; } } catch (e) {}
            B.appendChild(mk('div', 'dbg-info', `版 ${ver}・この端末の記録 ${(size / 1024).toFixed(1)}KB・全体チャットの「/admin ヘルプ」も使えます`));
        }
    };
    window.Debug = D;
    if (document.body) D.init(); else document.addEventListener('DOMContentLoaded', () => D.init());
})();
