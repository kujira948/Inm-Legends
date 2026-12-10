// =====================================================================
// 👤 アカウント連携: アカウント名とパスワードで、ほかの端末でも同じデータを使う
//   アカウントは「その端末の token のデータ」にくっつける（d.account）。ログインすると、その token をもらう
//   → レート・デッキ・図鑑（サーバーのデータ）は token ごと、遊びの記録（ブラウザのデータ）は d.cloud に入れて受け継ぐ
//   同じアカウントで2台オンライン: 先にいた端末が「遊んでいる端末」（active）。あとの端末はどちらで遊ぶか選ぶ
//     この端末で遊ぶ → 前の端末に最新の記録を送ってもらってから（最大3秒）入れかわる
//   ログインされたら、前からの端末に知らせる（オフラインなら、次につないだときに知らせる）
//   パスワードは scrypt（塩つき）で保存。まちがいが続くとしばらくログインできない
//   📱 1つの端末で作れるアカウントは1つ（2026-11-30）: ブラウザの端末の番号（inamu_device_id・ログアウトしても消えない）を
//      acct_create の devId で受け取り、account.dev に残す。同じ番号のアカウントがあれば作らない（管理者は別）。
//      前からのアカウントは、はじめて dev 付きでつないだ端末の番号を残す（onRegister）
//
//   ブラウザ → サーバー
//     acct_create { name, pass }   この端末のデータにアカウントを作る
//     acct_login  { name, pass }   ほかの端末で作ったアカウントに入る
//     acct_take   {}               この端末で遊ぶ（ほかの端末から入れかわる）
//     cloud_save  { data, final, seq }  遊びの記録を保存（遊んでいる端末からだけ）
//                 { patch, del, base, seq } 変わったキーだけ（サーバーの記録の時刻が base のときだけ。ちがえば cloud_saved { need: 'full' }）
//     cloud_get   {}               保存してある記録をもらう
//   サーバー → ブラウザ
//     acct_ok     { mode: 'create'|'login', name, token?, cloud? }
//     acct_error  { reason }
//     acct_state  { name, active, other?, cloudAt }   つないだとき
//     acct_yield  {}                ほかの端末で遊ぶことになった（最新の記録を final で送ってほしい）
//     acct_active { cloud }         この端末で遊べるようになった
//     acct_free   {}                遊んでいた端末が閉じた
//     acct_notice { text }          お知らせ（ほかの端末がログインした など）
//     cloud_data  { cloud }・cloud_saved { at, seq }（seq: 受け取った送信の番号）
// =====================================================================
const crypto = require('crypto');
const WebSocket = require('ws');

const MAX_CLOUD = 512 * 1024;             // 遊びの記録の大きさの上限（文字数）
const KEY_RE = /^inamu_[\w]{1,60}$/;
const send = (ws, o) => { if (ws && ws.readyState === WebSocket.OPEN) { try { ws.send(JSON.stringify(o)); } catch (e) {} } };

module.exports = function createAccounts({ Store, getOrCreateUser, sockets, retireGuest }) {
    const active = new Map();     // token -> 遊んでいる端末の ws
    const fails = new Map();      // アカウント -> { n, until }
    const wsTries = new WeakMap();// ws -> [時刻...]
    const keyOf = name => String(name || '').normalize('NFKC').trim().toLowerCase();
    // 🛠 アカウント「管理者」は開発者のもの（デバッグの画面・開発者コマンドがパスワードなしで使える）。
    //   ほかの人が先に作らないように、この名前で新しく作るときは開発者パスワード（環境変数 ADMIN_KEY）がいる
    const ADMIN_NAME = keyOf('管理者');
    function isAdminToken(t) { const d = t ? accountOf(t) : null; return !!(d && d.account && d.account.key === ADMIN_NAME); }
    function isAdmin(ws) { return !!ws && isAdminToken(ws.userToken); }
    // アカウント名 → token（必要なときに作り直す）
    function findToken(key) {
        for (const [t, d] of Store.users) if (d && d.account && d.account.key === key) return t;
        return null;
    }
    const hash = (pass, salt) => crypto.scryptSync(String(pass), salt, 32).toString('hex');
    const now = () => Date.now();
    const deviceOf = ws => ws.device || 'ほかの端末';
    const sameToken = (token, except) => [...sockets()].filter(w => w !== except && w.userToken === token && w.readyState === WebSocket.OPEN);
    const accountOf = token => { const d = token && Store.getUser(token); return d && d.account ? d : null; };

    function notify(token, text, except) {
        const others = sameToken(token, except);
        if (others.length) others.forEach(w => send(w, { type: 'acct_notice', text }));
        else { const d = Store.getUser(token); if (d) { d.notices = (d.notices || []).concat([{ text, at: now() }]).slice(-10); Store.setUser(token, d); } }
    }

    // つないだとき（register_player のあと）。同じ token ではじめてのときだけ
    function onRegister(ws) {
        const token = ws.userToken;
        if (!token || ws.acctToken === token) return;
        ws.acctToken = token;
        const d = accountOf(token);
        if (!d) return;
        if (!d.account.dev && ws.devId && !d.test) { d.account.dev = ws.devId; Store.setUser(token, d); } // 前からのアカウント: 作った端末の番号がわからないので、はじめての端末を残す
        const cur = active.get(token);
        const isActive = !cur || cur === ws || cur.readyState !== WebSocket.OPEN;
        if (isActive) active.set(token, ws);
        send(ws, { type: 'acct_state', name: d.account.name, admin: d.account.key === ADMIN_NAME, active: isActive, other: isActive ? null : deviceOf(cur), cloudAt: (d.cloud && d.cloud.at) || 0, cloudDev: (d.cloud && d.cloud.dev) || '' });
        if (d.notices && d.notices.length) { d.notices.forEach(n => send(ws, { type: 'acct_notice', text: n.text, at: n.at })); d.notices = []; Store.setUser(token, d); }
    }

    function onClose(ws) {
        const token = ws.userToken;
        if (!token || active.get(token) !== ws) return;
        active.delete(token);
        // 待っている端末に知らせる（先につないだ順）。読みこみ直し（入れかわったあと・更新ボタン）ですぐつなぎ直すときは知らせない
        setTimeout(() => {
            const cur = active.get(token);
            if (cur && cur.readyState === WebSocket.OPEN) return;
            const next = sameToken(token, ws).sort((a, b) => (a.connectedAt || 0) - (b.connectedAt || 0))[0];
            if (next && accountOf(token)) send(next, { type: 'acct_free' });
        }, 4000);
    }

    function tooMany(ws) {
        const list = (wsTries.get(ws) || []).filter(t => now() - t < 60000);
        list.push(now()); wsTries.set(ws, list);
        return list.length > 8;
    }
    function validName(name) { const n = String(name || '').normalize('NFKC').trim(); return n.length >= 2 && n.length <= 16 && !/[\u0000-\u001f<>]/.test(n) ? n : null; }
    function validDev(v) { return typeof v === 'string' && /^[\w-]{6,40}$/.test(v) ? v : null; }
    function validPass(p) { return typeof p === 'string' && p.length >= 4 && p.length <= 64; }

    function create(ws, data) {
        const token = ws.userToken;
        if (!token) return send(ws, { type: 'acct_error', reason: 'サーバーにつながってから、もう一度ためしてください。' });
        if (tooMany(ws)) return send(ws, { type: 'acct_error', reason: '少し待ってから、もう一度ためしてください。' });
        const name = validName(data.name);
        if (!name) return send(ws, { type: 'acct_error', reason: 'アカウント名は2〜16文字にしてください。' });
        if (!validPass(data.pass)) return send(ws, { type: 'acct_error', reason: 'パスワードは4〜64文字にしてください。' });
        const d = getOrCreateUser(token);
        if (d.account) return send(ws, { type: 'acct_error', reason: 'この端末は、もうアカウント「' + d.account.name + '」に連携しています。' });
        const key = keyOf(name);
        if (findToken(key)) return send(ws, { type: 'acct_error', reason: 'そのアカウント名は、もう使われています。' });
        const dev = validDev(data.devId) || ws.devId || null;
        if (dev && key !== ADMIN_NAME) {
            for (const [t, u] of Store.users) if (u && u.account && u.account.dev === dev && u.account.key !== ADMIN_NAME) return send(ws, { type: 'acct_error', reason: `この端末では、もうアカウント「${u.account.name}」を作っています。アカウントは1つの端末で1つまでです（ログインはできます）。` });
        }
        if (key === ADMIN_NAME && !(process.env.ADMIN_KEY && data.pass === process.env.ADMIN_KEY)) return send(ws, { type: 'acct_error', reason: 'その名前は使えません。' });
        const salt = crypto.randomBytes(16).toString('hex');
        d.account = { name, key, salt, hash: hash(data.pass, salt), created: now(), dev };
        Store.setUser(token, d);
        active.set(token, ws); ws.acctToken = token;
        send(ws, { type: 'acct_ok', mode: 'create', name, admin: key === ADMIN_NAME });
    }

    function login(ws, data) {
        if (tooMany(ws)) return send(ws, { type: 'acct_error', reason: '少し待ってから、もう一度ためしてください。' });
        const key = keyOf(data.name);
        const f = fails.get(key);
        if (f && f.until > now()) return send(ws, { type: 'acct_error', reason: `パスワードのまちがいが続いたので、${Math.ceil((f.until - now()) / 60000)}分ほど待ってください。` });
        const token = key && findToken(key);
        const d = token && accountOf(token);
        let ok = false;
        if (d && typeof data.pass === 'string' && data.pass.length <= 64) {
            const a = Buffer.from(hash(data.pass, d.account.salt), 'hex'), b = Buffer.from(d.account.hash, 'hex');
            ok = a.length === b.length && crypto.timingSafeEqual(a, b);
        } else hash('x', 'dummy-salt'); // 時間で、あるなしが分からないように
        if (!ok) {
            if (key) { const r = fails.get(key) || { n: 0, until: 0 }; r.n++; if (r.n >= 5) { r.until = now() + 5 * 60000; r.n = 0; } fails.set(key, r); }
            return send(ws, { type: 'acct_error', reason: 'アカウント名かパスワードがちがいます。' });
        }
        fails.delete(key);
        if (token === ws.userToken) return send(ws, { type: 'acct_error', reason: 'この端末は、もうそのアカウントです。' });
        notify(token, `📱 ${deviceOf(ws)}が、アカウント「${d.account.name}」に連携しました（${new Date().toLocaleString('ja-JP', { timeZone: 'Asia/Tokyo' })}）`, ws);
        send(ws, { type: 'acct_ok', mode: 'login', name: d.account.name, token, cloud: d.cloud || null });
        // この端末がそれまで使っていたゲストの記録は消す（オフラインの一覧やランキングに、同じ人が2人いるように見えないように）
        if (retireGuest) retireGuest(ws.userToken, token);
    }

    // この端末で遊ぶ: 前の端末に最新の記録を送ってもらってから入れかわる
    function take(ws) {
        const token = ws.userToken, d = accountOf(token);
        if (!d) return;
        const cur = active.get(token);
        const finish = () => {
            if (ws.readyState !== WebSocket.OPEN) return;
            const old = active.get(token);
            active.set(token, ws);
            if (old && old !== ws) old.acctWaitTake = null;
            send(ws, { type: 'acct_active', cloud: (Store.getUser(token) || {}).cloud || null });
        };
        if (!cur || cur === ws || cur.readyState !== WebSocket.OPEN) return finish();
        cur.acctWaitTake = finish;
        send(cur, { type: 'acct_yield', device: deviceOf(ws) });
        setTimeout(() => { if (cur.acctWaitTake === finish) { cur.acctWaitTake = null; finish(); } }, 3000);
    }

    function cloudSave(ws, data) {
        const token = ws.userToken, d = accountOf(token);
        const isActive = d && active.get(token) === ws;
        const waiting = d && ws.acctWaitTake; // 入れかわり中の最後の保存
        if (!isActive && !waiting) return send(ws, { type: 'acct_error', reason: 'ほかの端末で遊んでいるので、この端末の記録は保存されません。', quiet: true });
        const seq = Number.isSafeInteger(data.seq) ? data.seq : undefined;
        const isObj = o => !!o && typeof o === 'object' && !Array.isArray(o);
        let src;
        if (isObj(data.patch)) { // ☁ 変わったキーだけ: サーバーの記録が、ブラウザが知っているもの（base）と同じときだけ
            if (!d.cloud || d.cloud.at !== data.base) return send(ws, { type: 'cloud_saved', need: 'full', seq });
            src = Object.assign({}, d.cloud.data || {});
            if (Array.isArray(data.del)) data.del.forEach(k => { if (typeof k === 'string') delete src[k]; });
            for (const k of Object.keys(data.patch)) src[k] = data.patch[k];
        } else src = data.data;
        if (!isObj(src)) return;
        const out = {}; let size = 0;
        for (const k of Object.keys(src)) {
            if (!KEY_RE.test(k) || typeof src[k] !== 'string') continue;
            size += k.length + src[k].length;
            if (size > MAX_CLOUD) return send(ws, { type: 'acct_error', reason: '記録が大きすぎて保存できませんでした。' });
            out[k] = src[k];
        }
        const at = Math.max(now(), ((d.cloud && d.cloud.at) || 0) + 1); // 同じ時刻にならないように（base で見分ける）
        d.cloud = { data: out, at, by: deviceOf(ws), dev: typeof data.dev === 'string' ? data.dev.slice(0, 40) : '' };
        Store.setUser(token, d);
        send(ws, { type: 'cloud_saved', at: d.cloud.at, seq });
        if (data.final && ws.acctWaitTake) { const f = ws.acctWaitTake; ws.acctWaitTake = null; f(); }
    }

    function handle(ws, data) {
        switch (data.type) {
            case 'acct_create': create(ws, data); return true;
            case 'acct_login': login(ws, data); return true;
            case 'acct_take': take(ws); return true;
            case 'cloud_save': cloudSave(ws, data); return true;
            case 'cloud_get': { const d = accountOf(ws.userToken); send(ws, { type: 'cloud_data', cloud: d ? d.cloud || null : null }); return true; }
        }
        return false;
    }
    // 🛠 アカウントを消したとき（admin-tools.js）: 遊んでいる端末の記録を忘れる
    function forget(token) { active.delete(token); }
    // 🧪 テストアカウント（管理者が作る・使い捨て）: test-xxxxx と、ランダムのパスワード。admin-tools.js が、使い終わったら消す
    function createTest() {
        let name; do { name = 'test-' + crypto.randomBytes(3).toString('hex').slice(0, 5); } while (findToken(keyOf(name)));
        const pass = crypto.randomBytes(6).toString('base64').replace(/[^A-Za-z0-9]/g, 'x').slice(0, 8);
        const token = 'test_' + crypto.randomBytes(9).toString('hex');
        const d = getOrCreateUser(token);
        const salt = crypto.randomBytes(16).toString('hex');
        d.name = 'テスト' + name.slice(5);
        d.account = { name, key: keyOf(name), salt, hash: hash(pass, salt), created: now(), test: true };
        d.test = { at: now() };
        Store.setUser(token, d);
        return { token, name, pass, display: d.name };
    }
    // 🔑 パスワードを新しくする（admin-tools.js の passreset）: 保存しているのは scrypt なので、今のパスワードは見られない。新しいものを作って返す
    function resetPass(token) {
        const d = token && accountOf(token);
        if (!d || d.account.key === ADMIN_NAME) return null;
        const pass = crypto.randomBytes(6).toString('base64').replace(/[^A-Za-z0-9]/g, 'x').slice(0, 8);
        const salt = crypto.randomBytes(16).toString('hex');
        d.account.salt = salt; d.account.hash = hash(pass, salt);
        fails.delete(d.account.key);
        Store.setUser(token, d);
        return pass;
    }
    return { handle, onRegister, onClose, isAdmin, isAdminToken, forget, createTest, resetPass, _active: active };
};
