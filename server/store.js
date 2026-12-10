// ===============================================================
// 📂 データの保存場所
//   - 環境変数 MONGODB_URI があれば MongoDB Atlas（無料）に保存する
//     → Render の無料プランでサーバーが眠っても・更新しても消えない
//   - なければ今までどおり server/ のファイルに保存する（手元で動かすとき用）
//   どちらの場合も、データは起動時にぜんぶ読み込んでメモリに置き、
//   変わった分だけを少しまとめてから保存する（1回ごとに書かないので軽い）
// ===============================================================
const fs = require('fs');
const path = require('path');

// ファイルに保存するときの場所（テストでは DATA_DIR で使い捨てのフォルダにする）
const DATA_DIR = process.env.DATA_DIR || __dirname;
const USER_FILE = path.join(DATA_DIR, 'userdata.json');
const CHAT_FILE = path.join(DATA_DIR, 'chat_history.json');
const NEWS_FILE = path.join(DATA_DIR, 'news.json');
const FB_FILE = path.join(DATA_DIR, 'feedback.json');
const DM_FILE = path.join(DATA_DIR, 'dms.json');
const STUDY_FILE = path.join(DATA_DIR, 'study.json');
const WORLDS_FILE = path.join(DATA_DIR, 'worlds.json');
const FLUSH_MS = 1000;

const users = new Map();      // token -> データ
const dirtyUsers = new Set(); // 保存が必要な token
let chat = [];
let chatDirty = false;
let news = [];          // 📢 お知らせ（開発者が出したもの）
let newsDirty = false;
let feedback = [];      // 📮 意見箱（送られた意見。権限のある人だけが見る）
let fbDirty = false;
let dms = [];           // 💌 個人チャット（1日だけ残す・server.js の handleDM）
let dmDirty = false;
let study = [];         // 💬 勉強「みんなの問題」（study-board.js）
let studyDirty = false;
let worlds = null;       // 🌍 世界の公開・非公開（admin-tools.js の worldvis）: { hidden: [id...], shown: [はじめ非公開で、公開にしたもの] }。null なら決まったもの
let worldsDirty = false;
const deletedUsers = new Set();
let mode = 'file';
let db = null;
let flushTimer = null;
let flushing = false;

async function init() {
    const uri = process.env.MONGODB_URI;
    if (uri) {
        try {
            const { MongoClient } = require('mongodb');
            const client = new MongoClient(uri, { serverSelectionTimeoutMS: 10000 });
            await client.connect();
            db = client.db(process.env.MONGODB_DB || 'inamu');
            const docs = await db.collection('users').find({}).toArray();
            for (const d of docs) { const t = d._id; delete d._id; users.set(t, d); }
            const c = await db.collection('meta').findOne({ _id: 'lobby_chat' });
            if (c && Array.isArray(c.messages)) chat = c.messages;
            const n = await db.collection('meta').findOne({ _id: 'news' });
            if (n && Array.isArray(n.list)) news = n.list;
            const f = await db.collection('meta').findOne({ _id: 'feedback' });
            if (f && Array.isArray(f.list)) feedback = f.list;
            const dm = await db.collection('meta').findOne({ _id: 'dms' });
            if (dm && Array.isArray(dm.list)) dms = dm.list;
            const st = await db.collection('meta').findOne({ _id: 'study' });
            if (st && Array.isArray(st.list)) study = st.list;
            const wv = await db.collection('meta').findOne({ _id: 'worlds' });
            if (wv && Array.isArray(wv.hidden)) worlds = { hidden: wv.hidden, shown: Array.isArray(wv.shown) ? wv.shown : null };
            mode = 'mongo';
            console.log(`[データ] MongoDB から ${users.size} 人分のデータを読み込みました`);
            return;
        } catch (err) {
            console.error('[データ] MongoDB につながりませんでした。ファイルに保存します:', err.message);
            db = null;
        }
    }
    try {
        if (fs.existsSync(USER_FILE)) {
            const parsed = JSON.parse(fs.readFileSync(USER_FILE, 'utf8'));
            for (const [t, d] of Object.entries(parsed)) users.set(t, d);
        }
        if (fs.existsSync(CHAT_FILE)) {
            const parsed = JSON.parse(fs.readFileSync(CHAT_FILE, 'utf8'));
            if (Array.isArray(parsed)) chat = parsed;
        }
        if (fs.existsSync(NEWS_FILE)) { const n = JSON.parse(fs.readFileSync(NEWS_FILE, 'utf8')); if (Array.isArray(n)) news = n; }
        if (fs.existsSync(FB_FILE)) { const f = JSON.parse(fs.readFileSync(FB_FILE, 'utf8')); if (Array.isArray(f)) feedback = f; }
        if (fs.existsSync(DM_FILE)) { const m = JSON.parse(fs.readFileSync(DM_FILE, 'utf8')); if (Array.isArray(m)) dms = m; }
        if (fs.existsSync(STUDY_FILE)) { const s = JSON.parse(fs.readFileSync(STUDY_FILE, 'utf8')); if (Array.isArray(s)) study = s; }
        if (fs.existsSync(WORLDS_FILE)) { const w = JSON.parse(fs.readFileSync(WORLDS_FILE, 'utf8')); if (w && Array.isArray(w.hidden)) worlds = { hidden: w.hidden, shown: Array.isArray(w.shown) ? w.shown : null }; }
        console.log(`[データ] ファイルから ${users.size} 人分のデータを読み込みました`);
    } catch (err) {
        console.error('[データ] ファイルの読み込みに失敗しました:', err.message);
    }
}

function schedule() {
    if (flushTimer) return;
    flushTimer = setTimeout(() => { flushTimer = null; flush(); }, FLUSH_MS);
}

async function flush() {
    if (flushing) { schedule(); return; }
    flushing = true;
    const tokens = [...dirtyUsers]; dirtyUsers.clear();
    const removed = [...deletedUsers]; deletedUsers.clear();
    const hadChat = chatDirty, hadNews = newsDirty, hadFb = fbDirty, hadDm = dmDirty, hadStudy = studyDirty, hadWorlds = worldsDirty;
    try {
        if (mode === 'mongo') {
            if (removed.length) await db.collection('users').deleteMany({ _id: { $in: removed } });
            if (tokens.length) {
                await db.collection('users').bulkWrite(tokens.filter(t => users.has(t)).map(t => ({
                    replaceOne: { filter: { _id: t }, replacement: users.get(t), upsert: true }
                })), { ordered: false });
            }
            if (chatDirty) {
                chatDirty = false;
                await db.collection('meta').replaceOne({ _id: 'lobby_chat' }, { messages: chat }, { upsert: true });
            }
            if (newsDirty) {
                newsDirty = false;
                await db.collection('meta').replaceOne({ _id: 'news' }, { list: news }, { upsert: true });
            }
            if (fbDirty) {
                fbDirty = false;
                await db.collection('meta').replaceOne({ _id: 'feedback' }, { list: feedback }, { upsert: true });
            }
            if (dmDirty) {
                dmDirty = false;
                await db.collection('meta').replaceOne({ _id: 'dms' }, { list: dms }, { upsert: true });
            }
            if (studyDirty) {
                studyDirty = false;
                await db.collection('meta').replaceOne({ _id: 'study' }, { list: study }, { upsert: true });
            }
            if (worldsDirty) {
                worldsDirty = false;
                await db.collection('meta').replaceOne({ _id: 'worlds' }, { hidden: worlds ? worlds.hidden : [], shown: worlds ? worlds.shown || [] : [] }, { upsert: true });
            }
        } else {
            if (tokens.length || removed.length) {
                await fs.promises.writeFile(USER_FILE, JSON.stringify(Object.fromEntries(users), null, 2), 'utf8');
            }
            if (chatDirty) {
                chatDirty = false;
                await fs.promises.writeFile(CHAT_FILE, JSON.stringify(chat), 'utf8');
            }
            if (newsDirty) {
                newsDirty = false;
                await fs.promises.writeFile(NEWS_FILE, JSON.stringify(news), 'utf8');
            }
            if (fbDirty) {
                fbDirty = false;
                await fs.promises.writeFile(FB_FILE, JSON.stringify(feedback), 'utf8');
            }
            if (dmDirty) {
                dmDirty = false;
                await fs.promises.writeFile(DM_FILE, JSON.stringify(dms), 'utf8');
            }
            if (studyDirty) {
                studyDirty = false;
                await fs.promises.writeFile(STUDY_FILE, JSON.stringify(study), 'utf8');
            }
            if (worldsDirty) {
                worldsDirty = false;
                await fs.promises.writeFile(WORLDS_FILE, JSON.stringify(worlds || { hidden: [] }), 'utf8');
            }
        }
    } catch (err) {
        console.error('[データ] 保存エラー（あとでもう一度保存します）:', err.message);
        // 失敗した分はもう一度
        tokens.forEach(t => dirtyUsers.add(t));
        removed.forEach(t => deletedUsers.add(t));
        if (hadChat) chatDirty = true;
        if (hadNews) newsDirty = true;
        if (hadFb) fbDirty = true;
        if (hadDm) dmDirty = true;
        if (hadStudy) studyDirty = true;
        if (hadWorlds) worldsDirty = true;
        schedule();
    } finally {
        flushing = false;
    }
}

module.exports = {
    init,
    flush,
    mode: () => mode,
    users,
    getUser: t => users.get(t),
    setUser(t, d) { users.set(t, d); dirtyUsers.add(t); schedule(); },
    markUser(t) { if (users.has(t)) { dirtyUsers.add(t); schedule(); } },
    // アカウントを消す（開発者用コマンド）
    deleteUser(t) { if (!users.has(t)) return false; users.delete(t); dirtyUsers.delete(t); deletedUsers.add(t); schedule(); return true; },
    getChat: () => chat,
    setChat(list) { chat = list; chatDirty = true; schedule(); },
    getNews: () => news,
    setNews(list) { news = list; newsDirty = true; schedule(); },
    getFeedback: () => feedback,
    setFeedback(list) { feedback = list; fbDirty = true; schedule(); },
    getDMs: () => dms,
    setDMs(list) { dms = list; dmDirty = true; schedule(); },
    getStudy: () => study,
    setStudy(list) { study = list; studyDirty = true; schedule(); },
    getWorlds: () => worlds,
    setWorlds(w) { worlds = w; worldsDirty = true; schedule(); }
};
