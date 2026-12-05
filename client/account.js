// =====================================================================
// 👤 アカウント連携（右上の「👤」）。サーバーは server/accounts.js
//   アカウント名とパスワード（名前とは別）で、ほかの端末でも同じ記録で遊べる
//   受け継ぐもの: レート・デッキ・図鑑（サーバー）＋ 遊びの記録（この下の SYNC で始まるブラウザのデータ）
//   画質・音量・BGM・ゆれなど端末ごとの設定は受け継がない
//   遊んでいる端末だけが、30秒ごと・画面をはなれたときに記録を保存する
//   2026-12-05: サーバーの「受け取った」（cloud_saved の seq）が来たときだけ「送れた」とする（前は送っただけで送れたことにしていて、
//     切れかけ・つなぎ直しのときに送れなかった分が、二度と送られないことがあった）。2回目からは変わったキーだけ送る（patch・base）
//   同じアカウントで2台オンライン: あとの端末で「どちらで遊ぶか」を選ぶ
//   main.js より先に読み込む（受け取った記録を、ほかのファイルが読む前に入れるため）
//   🔒 2026-11-29: アカウントがないと遊べない（アカウントの画面を閉じられないように出す。gateCheck）。
//      ログアウトすると、この端末の記録（SYNC）も消す（前は残っていて、次のゲストや次に作ったアカウントに受け継がれていた）
// =====================================================================
(function () {
    'use strict';
    const SYNC = ['inamu_deep', 'inamu_td_', 'inamu_idle', 'inamu_rhythm_', 'inamu_block_', 'inamu_records', 'inamu_stats', 'inamu_achievements', 'inamu_missions', 'inamu_tut', 'inamu_deck', 'inamu_discovered_chimeras', 'inamu_home_game', 'inamu_board_theme', 'inamu_player_name', 'inamu_sandbox', 'inamu_stars', 'inamu_gstats', 'inamu_daily', 'inamu_weekly', 'inamu_playtime', 'inamu_skins', 'inamu_colony'];  // inamu_colony: いなむ～の保存と、いちばんの記録（inamu_colony_best）  // inamu_daily_bonus・inamu_daily_reward は inamu_daily で始まるので、いっしょに保存される
    const isSync = k => SYNC.some(p => k.startsWith(p));
    const UPLOAD_MS = 30 * 1000;               // ☁ 記録をサーバーに送る間かく
    const RESEND_MS = 10 * 1000;               // ☁ 返事が来ないときに送り直すまで
    const ACC_KEY = 'inamu_account';          // { name, syncAt }（この端末だけ）
    const PENDING = 'inamu_pending_cloud';    // 読みこみ直す前に入れておく（sessionStorage）

    function applyData(data) {
        for (let i = localStorage.length - 1; i >= 0; i--) { const k = localStorage.key(i); if (k && isSync(k)) localStorage.removeItem(k); }
        for (const k in data || {}) if (isSync(k) && typeof data[k] === 'string') localStorage.setItem(k, data[k]);
    }
    // 起動したとき: 受け取った記録・token を入れる
    let startMsg = null;
    try {
        const p = sessionStorage.getItem(PENDING);
        if (p) {
            sessionStorage.removeItem(PENDING);
            const o = JSON.parse(p);
            if (o.logout) { applyData({}); localStorage.removeItem(ACC_KEY); localStorage.setItem('inamu_user_token', o.token); }
            else {
                if (o.token) localStorage.setItem('inamu_user_token', o.token);
                if (o.cloud && o.cloud.data) applyData(o.cloud.data);
                localStorage.setItem(ACC_KEY, JSON.stringify({ name: o.name, syncAt: o.cloud ? o.cloud.at : 0 }));
            }
            startMsg = o.msg || null;
        }
    } catch (e) {}

    // この端末の番号（受け継がない）。自分で保存した記録を「ほかの端末の記録」とまちがえて読みこみ直さないため
    let DEV = '';
    try { DEV = localStorage.getItem('inamu_device_id') || ''; if (!DEV) { DEV = 'd' + Math.random().toString(36).slice(2, 12) + Date.now().toString(36); localStorage.setItem('inamu_device_id', DEV); } } catch (e) {}
    const sameData = (a, b) => { const ka = Object.keys(a || {}).sort(), kb = Object.keys(b || {}).sort(); return ka.length === kb.length && ka.every((k, i) => k === kb[i] && a[k] === b[k]); };

    const A = {
        state: 'none',      // none: 連携していない / active: この端末で遊んでいる / choose・waiting・yielded・switching: ほかの端末で遊んでいる
        other: '', note: '', busy: false,
        acked: null, ackAt: 0, inflight: null, seq: 0, // ☁ サーバーが受け取ったと言った記録・その時刻／返事を待っている送信
        isAdmin() { const i = this.info(); return !!(i && i.admin); }, // サーバーが「管理者」のアカウントと言ったときだけ
        info() { try { return JSON.parse(localStorage.getItem(ACC_KEY) || 'null'); } catch (e) { return null; } },
        setInfo(o) { try { if (o) localStorage.setItem(ACC_KEY, JSON.stringify(o)); else localStorage.removeItem(ACC_KEY); } catch (e) {} },
        devId() { return DEV; }, // 📱 この端末の番号（ログアウトしても消えない。アカウントは1つの端末で1つまで）
        device() {
            const u = navigator.userAgent || '';
            const kind = /iPad|Tablet/i.test(u) || (/Macintosh/.test(u) && navigator.maxTouchPoints > 1) ? 'タブレット' : /Mobi|Android|iPhone/i.test(u) ? 'スマホ' : 'パソコン';
            const br = /Edg\//.test(u) ? 'Edge' : /Chrome\//.test(u) ? 'Chrome' : /Firefox\//.test(u) ? 'Firefox' : /Safari\//.test(u) ? 'Safari' : '';
            return kind + (br ? `（${br}）` : '');
        },
        snapshot() { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && isSync(k)) o[k] = localStorage.getItem(k); } return o; },
        send(o) { if (typeof socket !== 'undefined' && socket && socket.readyState === WebSocket.OPEN) { socket.send(JSON.stringify(o)); return true; } if (typeof connectToServer === 'function') connectToServer(); return false; },
        // 遊んでいる端末だけ、変わっていたら保存する
        //   final: 入れかわり・ログアウトの前（全部送る）／force: 変わっていなくても送る（保存ボタン・おやすみの前）
        upload(final, force) {
            if (!this.info() || (this.state !== 'active' && !final)) return false;
            try { if (window.Meta && Meta.flushPlay) Meta.flushPlay(); } catch (e) {} // ⏱ 遊んだ時間を計算してから
            const snap = this.snapshot();
            if (!final && !force && this.acked && sameData(snap, this.acked)) return false;
            if (!final && !force && this.inflight && Date.now() - this.inflight.t < RESEND_MS) return false; // 返事を待っている
            const msg = { type: 'cloud_save', seq: ++this.seq, final: !!final, dev: DEV };
            if (!final && this.acked && this.ackAt) { // 変わったキーだけ（サーバーの記録が ackAt のときだけ使われる。ちがえば全部を送り直す）
                const patch = {}, del = [];
                for (const k in snap) if (snap[k] !== this.acked[k]) patch[k] = snap[k];
                for (const k in this.acked) if (!(k in snap)) del.push(k);
                msg.patch = patch; msg.del = del; msg.base = this.ackAt;
            } else msg.data = snap;
            if (!this.send(msg)) return false;
            this.inflight = { seq: msg.seq, snap, t: Date.now() };
            return true;
        },
        // 💤 おやすみの前など: 送って、受け取ったと言われるまで待つ（ms まで）
        flush(ms) {
            return new Promise(res => {
                if (!this.upload(false, true)) { res(false); return; }
                const seq = this.inflight.seq, end = Date.now() + (ms || 3000);
                const t = setInterval(() => { const done = !this.inflight || this.inflight.seq !== seq; if (done || Date.now() > end) { clearInterval(t); res(done); } }, 100);
            });
        },
        // ☁ サーバーが持っている記録がわかったとき（それとのちがいだけ送ればよい）
        setAcked(cloud) { if (cloud && cloud.data && cloud.at) { this.acked = cloud.data; this.ackAt = cloud.at; } else { this.acked = null; this.ackAt = 0; } },
        // 受け取った記録が、この端末で保存したもの・今と同じものなら、読みこみ直さずに使う
        mine(cloud) { return !!cloud && ((DEV && cloud.dev === DEV) || sameData(cloud.data, this.snapshot())); },
        markSynced(at) { const info = this.info(); if (info && at) { info.syncAt = at; this.setInfo(info); } },
        reloadWith(o) {
            try { sessionStorage.setItem(PENDING, JSON.stringify(o)); } catch (e) {}
            this.reloading = true;
            location.reload();
        },
        toast(t) { try { if (window.Progress && Progress.toast) Progress.toast(t, true); } catch (e) {} },

        onServer(d) {
            const info = this.info();
            switch (d.type) {
                case 'acct_state':
                    this.inflight = null; if (d.cloudAt !== this.ackAt) this.setAcked(null); // つなぎ直したとき: 前の送信の返事は来ない
                    this.setInfo({ name: d.name, syncAt: (info && info.syncAt) || 0, admin: !!d.admin });
                    if (d.active) {
                        this.state = 'active'; this.hideOverlay();
                        if (d.cloudAt > ((info && info.syncAt) || 0) && !(DEV && d.cloudDev === DEV)) this.send({ type: 'cloud_get' });
                        else { this.markSynced(d.cloudAt); this.upload(); }
                    } else { this.state = 'choose'; this.other = d.other || 'ほかの端末'; this.showOverlay(); }
                    break;
                case 'cloud_data':
                    if (d.cloud && d.cloud.at > ((info && info.syncAt) || 0) && !this.mine(d.cloud)) this.reloadWith({ cloud: d.cloud, name: info && info.name, msg: '☁ ほかの端末で遊んだ記録を読みこみました' });
                    else { if (d.cloud) { this.markSynced(d.cloud.at); this.setAcked(d.cloud); } this.upload(); }
                    break;
                case 'cloud_saved':
                    if (d.need === 'full') { this.setAcked(null); this.inflight = null; this.upload(false, true); break; } // サーバーの記録がちがった → 全部送る
                    if (this.inflight && (d.seq === undefined || d.seq === this.inflight.seq)) { this.acked = this.inflight.snap; this.ackAt = d.at; this.inflight = null; }
                    if (info) { info.syncAt = d.at; this.setInfo(info); }
                    break;
                case 'acct_ok':
                    this.busy = false;
                    if (d.mode === 'create') { this.setInfo({ name: d.name, syncAt: 0, admin: !!d.admin }); this.state = 'active'; this.setAcked(null); this.inflight = null; this.upload(); this.note = ''; this.toast(`✅ アカウント「${d.name}」を作りました`); this.renderPanel();
                        // ✏ 新しく作った人だけ、名前を聞く（アカウント名を入れておく）
                        try { if (typeof NameGate !== 'undefined' && NameGate.needed()) { const inp = document.getElementById('name-modal-input'); if (inp && !inp.value) inp.value = String(d.name).slice(0, 10); NameGate.open(); } } catch (e) {}
                        try { if (window.Guide) Guide.auto(); } catch (e) {} } // 📖 はじめての人にはガイド
                    else this.reloadWith({ token: d.token, cloud: d.cloud, name: d.name, msg: `✅ アカウント「${d.name}」に連携しました` });
                    break;
                case 'acct_error':
                    this.busy = false;
                    if (d.quiet) { if (this.state === 'active') { this.state = 'choose'; this.showOverlay(); } break; }
                    this.note = d.reason; this.renderPanel();
                    break;
                case 'acct_yield':
                    this.upload(true);
                    this.state = 'yielded'; this.other = d.device || 'ほかの端末'; this.showOverlay();
                    break;
                case 'acct_active':
                    if (d.cloud && d.cloud.at > ((info && info.syncAt) || 0) && !this.mine(d.cloud)) this.reloadWith({ cloud: d.cloud, name: info && info.name, msg: '📱 この端末で遊びます（最新の記録を読みこみました）' });
                    else { if (d.cloud) { this.markSynced(d.cloud.at); this.setAcked(d.cloud); } this.state = 'active'; this.hideOverlay(); this.toast('📱 この端末で遊びます'); }
                    break;
                case 'acct_free':
                    if (this.state !== 'active') { this.state = 'switching'; this.showOverlay(); this.send({ type: 'acct_take' }); }
                    break;
                case 'acct_notice':
                    this.notice(d.text);
                    break;
            }
            this.renderButton();
        },

        // ---------------- 右上のボタン ----------------
        init() {
            const b = document.createElement('button'); b.id = 'btn-account'; b.title = 'アカウント連携';
            b.onclick = () => this.openPanel();
            document.body.appendChild(b);
            this.btn = b;
            this.renderButton();
            setInterval(() => { if (!(window.Afk && Afk.on)) this.upload(); }, UPLOAD_MS); // ☁ 30秒ごとにサーバーへ送る（変わっていなければ送らない・返事がなければ送り直す）
            setInterval(() => { if (!document.hidden && !(window.Afk && Afk.on)) this.renderButton(); }, 600); // 軽量化: 見えていないときはしない
            document.addEventListener('visibilitychange', () => { if (document.hidden) this.upload(); });
            window.addEventListener('pagehide', () => { if (!this.reloading) this.upload(); });
            if (startMsg) setTimeout(() => this.toast(startMsg), 1200);
        },
        renderButton() {
            if (!this.btn) return;
            const info = this.info();
            const label = info ? `👤 ${info.name}` : '👤 ログイン';
            if (this.btn.textContent !== label) this.btn.textContent = label;
            this.btn.classList.toggle('linked', !!info);
            // ホームのときだけ出す（ゲームの右上のボタンとかさならないように）
            const menu = document.getElementById('menu');
            const home = menu && !menu.classList.contains('hidden') && getComputedStyle(menu).display !== 'none' && !document.querySelector('.mg-root:not([hidden])') && !(typeof gameState !== 'undefined' && gameState.isPlaying);
            this.btn.hidden = !home;
            this.gateCheck();
            try { if (window.Meta && Meta.topRight) Meta.topRight(); } catch (e) {} // 🌟 スター・🏅 実績も、となりに出す・かくす
        },

        // ---------------- 連携の画面 ----------------
        openPanel() {
            if (!this.panel) {
                const m = document.createElement('div'); m.id = 'acct-modal'; m.className = 'acct-modal';
                m.innerHTML = '<div class="acct-box"><button class="acct-x" title="とじる">✕</button><div class="acct-body"></div></div>';
                m.addEventListener('click', e => { if (e.target === m || e.target.closest('.acct-x')) this.closePanel(); });
                document.body.appendChild(m);
                this.panel = m;
            }
            this.note = ''; this.confirmLogin = false; this.confirmOut = false;
            this.panel.hidden = false;
            this.renderPanel();
        },
        closePanel() { if (this.panel && !(this.gating && !this.info())) this.panel.hidden = true; }, // アカウントがないときは閉じられない
        // 🔒 アカウントがないときは、閉じられないアカウントの画面を出す（作るかログインするまで遊べない）
        gateCheck() {
            if (this.reloading) return;
            const need = !this.info();
            if (need && !(this.panel && !this.panel.hidden)) { this.gating = true; this.openPanel(); }
            if (this.panel) this.panel.classList.toggle('gate', need);
            if (!need && this.gating) { this.gating = false; this.panel.classList.remove('gate'); this.closePanel(); }
        },
        renderPanel() {
            if (!this.panel || this.panel.hidden) return;
            const body = this.panel.querySelector('.acct-body'); body.innerHTML = '';
            const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
            const info = this.info();
            body.appendChild(mk('h3', '', this.gating && !info ? '👤 アカウントを作って遊ぼう' : '👤 アカウント連携'));
            if (!info) {
                body.appendChild(mk('p', 'acct-lead', this.gating ? '遊ぶには、アカウントが必要です。はじめての人は「＋ 新しく作る」、前に作った人は「🔑 ログイン」を押してください。アカウント名は、世界で出る名前とは別です。' : 'アカウントを作ると、ほかの端末（スマホ・パソコン）でも同じ記録で遊べます。アカウント名は、世界で出る名前とは別です。'));
                const n = mk('input'); n.type = 'text'; n.placeholder = 'アカウント名（2〜16文字）'; n.maxLength = 16; n.autocomplete = 'username'; n.id = 'acct-name';
                const p = mk('input'); p.type = 'password'; p.placeholder = 'パスワード（4文字以上）'; p.maxLength = 64; p.autocomplete = 'current-password'; p.id = 'acct-pass';
                if (this._typed) { n.value = this._typed.n; p.value = this._typed.p; }
                // パスワードを見る・かくす（ブラウザの目のマークは背景と同じ色で見えにくいので、自分のボタンにする）
                const pw = mk('div', 'acct-pw'), eye = mk('button', 'acct-eye', this._showPw ? '🙈' : '👁');
                eye.type = 'button'; eye.title = this._showPw ? 'パスワードをかくす' : 'パスワードを見る';
                if (this._showPw) p.type = 'text';
                eye.onclick = () => { this._showPw = !this._showPw; p.type = this._showPw ? 'text' : 'password'; eye.textContent = this._showPw ? '🙈' : '👁'; eye.title = this._showPw ? 'パスワードをかくす' : 'パスワードを見る'; p.focus(); };
                pw.append(p, eye);
                body.append(n, pw);
                const keep = () => { this._typed = { n: n.value, p: p.value }; };
                n.oninput = keep; p.oninput = keep;
                const row = mk('div', 'acct-btns');
                if (!this.confirmLogin) {
                    const mkb = mk('button', 'acct-create', '＋ 新しく作る'); mkb.onclick = () => { keep(); this.busy = true; this.note = '作っています…'; this.renderPanel(); if (!this.send({ type: 'acct_create', name: n.value, pass: p.value, devId: DEV })) { this.busy = false; this.note = 'サーバーにつないでいます。少し待ってから、もう一度押してください。'; this.renderPanel(); } };
                    const lg = mk('button', 'acct-login', '🔑 ログイン'); lg.onclick = () => { keep(); if (!n.value || !p.value) { this.note = 'アカウント名とパスワードを入れてください。'; this.renderPanel(); return; } this.confirmLogin = true; this.note = ''; this.renderPanel(); };
                    row.append(mkb, lg);
                    body.appendChild(row);
                    body.appendChild(mk('p', 'acct-small', '🔑 ログイン: ほかの端末で作ったアカウントに入ると、その記録がこの端末に来ます。前から使っている端末に、お知らせが届きます。'));
                } else {
                    body.appendChild(mk('p', 'acct-warn', `⚠ この端末の今の記録は、アカウント「${n.value}」の記録に置きかわります。よいですか？`));
                    const ok = mk('button', 'acct-login', '🔑 ログインする'); ok.onclick = () => { this.busy = true; this.note = 'ログインしています…'; this.confirmLogin = false; this.renderPanel(); if (!this.send({ type: 'acct_login', name: n.value, pass: p.value })) { this.busy = false; this.note = 'サーバーにつないでいます。少し待ってから、もう一度押してください。'; this.renderPanel(); } };
                    const no = mk('button', 'acct-cancel', 'やめる'); no.onclick = () => { this.confirmLogin = false; this.renderPanel(); };
                    row.append(ok, no); body.appendChild(row);
                }
            } else {
                const card = mk('div', 'acct-card');
                card.append(mk('div', 'acct-name', `👤 ${info.name}`), mk('div', 'acct-small', `この端末: ${this.device()}`));
                card.appendChild(mk('div', 'acct-small', this.state === 'active' ? '🟢 この端末で遊んでいます' : this.state === 'none' ? '⚪ サーバーにつないでいます…' : `🟡 ${this.other} で遊んでいます`));
                card.appendChild(mk('div', 'acct-small', info.syncAt ? `☁ 最後に保存: ${new Date(info.syncAt).toLocaleString('ja-JP')}` : '☁ まだ保存していません'));
                body.appendChild(card);
                const row = mk('div', 'acct-btns');
                if (!this.confirmOut) {
                    const sv = mk('button', 'acct-create', '☁ 今すぐ保存'); sv.disabled = this.state !== 'active';
                    sv.onclick = () => { this.note = this.upload(false, true) ? '☁ 保存しました' : '保存できませんでした（つながっていない・ほかの端末で遊んでいる）'; setTimeout(() => this.renderPanel(), 600); this.renderPanel(); };
                    const out = mk('button', 'acct-cancel', '🚪 ログアウト'); out.onclick = () => { this.confirmOut = true; this.renderPanel(); };
                    row.append(sv, out);
                } else {
                    body.appendChild(mk('p', 'acct-warn', '⚠ この端末をアカウントから外します。この端末の記録は消えます（アカウントの記録はサーバーに残るので、ログインすればもどります）。'));
                    const ok = mk('button', 'acct-cancel', '🚪 ログアウトする');
                    ok.onclick = () => { if (this.state === 'active') this.upload(true); const t = 'u_' + Math.random().toString(36).slice(2, 14) + Date.now().toString(36); setTimeout(() => this.reloadWith({ logout: true, token: t, msg: '🚪 ログアウトしました' }), 400); };
                    const no = mk('button', 'acct-create', 'やめる'); no.onclick = () => { this.confirmOut = false; this.renderPanel(); };
                    row.append(ok, no);
                }
                body.appendChild(row);
            }
            if (this.note) body.appendChild(mk('div', 'acct-note', this.note));
            body.querySelectorAll('button').forEach(b => { if (this.busy && !b.classList.contains('acct-x')) b.disabled = true; });
        },

        // ---------------- ほかの端末で遊んでいるとき（画面をおおう） ----------------
        showOverlay() {
            let o = document.getElementById('acct-overlay');
            if (!o) { o = document.createElement('div'); o.id = 'acct-overlay'; document.body.appendChild(o); }
            o.hidden = false; o.innerHTML = '';
            const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
            const box = mk('div', 'acct-box');
            const info = this.info() || {};
            box.appendChild(mk('div', 'acct-big', '📱'));
            const here = mk('button', 'acct-create', '📱 この端末で遊ぶ');
            here.onclick = () => { this.state = 'switching'; this.showOverlay(); this.send({ type: 'acct_take' }); };
            if (this.state === 'choose') {
                box.appendChild(mk('h3', '', `アカウント「${info.name || ''}」は、${this.other} で遊んでいます`));
                box.appendChild(mk('p', '', 'どちらの端末で遊びますか？（記録は、遊ぶほうの端末に引きつぎます）'));
                const there = mk('button', 'acct-cancel', `💻 ${this.other} で遊ぶ`);
                there.onclick = () => { this.state = 'waiting'; this.showOverlay(); };
                const row = mk('div', 'acct-btns'); row.append(here, there); box.appendChild(row);
            } else if (this.state === 'waiting' || this.state === 'yielded') {
                box.appendChild(mk('h3', '', this.state === 'yielded' ? `${this.other} で遊ぶことになりました` : `${this.other} で遊んでいます`));
                box.appendChild(mk('p', '', this.state === 'yielded' ? '記録は、あっちの端末に引きつぎました。この端末で遊ぶときは、下のボタンを押してください。' : 'あっちの端末を閉じると、自動でこの端末で遊べるようになります。'));
                const row = mk('div', 'acct-btns'); row.append(here); box.appendChild(row);
            } else {
                box.appendChild(mk('h3', '', '入れかわっています…'));
                box.appendChild(mk('p', '', 'あっちの端末から最新の記録をもらっています。'));
            }
            o.appendChild(box);
        },
        hideOverlay() { const o = document.getElementById('acct-overlay'); if (o) o.hidden = true; },
        notice(text) {
            const n = document.createElement('div'); n.className = 'acct-notice';
            const t = document.createElement('div'); t.textContent = text;
            const b = document.createElement('button'); b.textContent = 'OK'; b.onclick = () => n.remove();
            n.append(t, b); document.body.appendChild(n);
            try { if (window.SoundManager) SoundManager.sfx('ui', 'achieve', { gap: 0 }); } catch (e) {}
            setTimeout(() => n.remove(), 15000);
        }
    };
    window.Account = A;
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => A.init()); else A.init();
})();
