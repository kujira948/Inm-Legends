// =====================================================================
// 🛠 デバッグの画面（2026-11-28）: アカウント「管理者」でログインしているときだけ、左下に「🛠」ボタンが出る
//   管理者かどうかはサーバーが決める（Account.isAdmin()）。ここでできるのは、この端末の記録を変えることだけ
//   （サーバーの開発者コマンドは、全体チャットに「/admin コマンド」。管理者はパスワードなし）
// =====================================================================
(function () {
    'use strict';
    const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
    const D = {
        fab: null, box: null, note: '',
        isAdmin() { return !!(window.Account && Account.isAdmin && Account.isAdmin()); },
        init() {
            const f = mk('button', 'dbg-fab', '🛠'); f.id = 'dbg-fab'; f.title = 'デバッグ（管理者だけ）'; f.hidden = true;
            f.onclick = () => this.open();
            document.body.appendChild(f); this.fab = f;
            setInterval(() => { f.hidden = !this.isAdmin(); }, 1000);
        },
        say(t) { this.note = t; const n = this.box && this.box.querySelector('.dbg-note'); if (n) n.textContent = t; },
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
            if (this._rh) { clearInterval(this._rh); this._rh = 0; this.say('🎵 オートプレイ OFF'); return; }
            this._rh = setInterval(() => {
                const R = window.RhythmGame, P = R && R.play; if (!P || P.ended) return;
                const t = R.now();
                for (const n of P.notes) if (!n.done && !n.holding && Math.abs(n.t - t) < 0.012) R.hit(n.lane, n.type === 'flick');
            }, 4);
            this.say('🎵 オートプレイ ON（曲を始めると自動で押す）');
        },
        open() {
            if (!this.isAdmin()) return;
            if (!this.box) {
                const m = mk('div', 'hub-popup'); m.id = 'dbg-popup';
                m.innerHTML = '<div class="hub-popup-box dbg-box"><div class="hub-popup-title"><span>🛠 デバッグ（管理者）</span><button aria-label="閉じる">✕</button></div><div class="hub-popup-body"></div></div>';
                m.querySelector('.hub-popup-title button').onclick = () => this.close();
                m.addEventListener('click', e => { if (e.target === m) this.close(); });
                document.body.appendChild(m); this.box = m;
            }
            this.box.classList.remove('hidden');
            this.render();
        },
        close() { if (this.box) this.box.classList.add('hidden'); },
        render() {
            const B = this.box.querySelector('.hub-popup-body'); B.innerHTML = '';
            const sec = (title, btns) => {
                B.appendChild(mk('div', 'dbg-sec', title));
                const row = mk('div', 'dbg-row');
                btns.forEach(([label, fn, danger]) => { const b = mk('button', 'dbg-btn' + (danger ? ' danger' : ''), label); b.onclick = () => { try { fn(); } catch (e) { this.say('⚠ ' + e.message); } }; row.appendChild(b); });
                B.appendChild(row);
            };
            const ask = (text, fn) => () => { if (confirm(text)) fn(); };
            sec('共通', [
                ['🌟 スター +1000', () => { Meta.addStars(1000, '🛠 デバッグ'); this.say('🌟 +1000'); }],
                ['📅 デイリーを全部達成', () => { const S = Meta.dailyState(); S.list.forEach(m => { m.done = true; m.prog = 9999; }); localStorage.setItem('inamu_daily', JSON.stringify(S)); Meta.renderBar(); this.say('📅 全部達成にしました（受け取りはデイリーの画面で）'); }],
                ['🔄 読みこみ直す', () => location.reload()]
            ]);
            sec('🌾 農園', [
                ['🌾 お米 ×1000', () => this.farm((F, s) => F.earn(Math.max(1e6, s.rice * 999)), 'お米 ×1000')],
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
                ['★ 全ステージ ★3', () => this.king(T => { const s = T.meta(); s.maps = s.maps || {}; for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) s.maps[i + ':' + j] = { stars: 3, best: Math.max(30, (s.maps[i + ':' + j] || {}).best || 0) }; T.writeSave(s); }, '全ステージ ★3')],
                ['💧 マナ +1000（遊んでいる間）', () => this.king(T => { if (!T.st) return 'ステージを始めてから押してください'; T.st.mana += 1000; T.renderBar(); }, 'マナ +1000')],
                ['❤ 城を満タン', () => this.king(T => { if (!T.st) return 'ステージを始めてから押してください'; T.st.lives = T.st.maxLives; }, '城を満タンにしました')],
                ['⏩ ウェーブ +5', () => this.king(T => { if (!T.st) return 'ステージを始めてから押してください'; if (T.st.waveActive || T.st.spawnQ.length) return 'ウェーブの合間に押してください'; T.st.wave += 5; T.renderNext(); }, 'ウェーブ +5')],
                ['🗑 キングの記録を消す', ask('キングの記録（コイン・ユニット・ステージ）を全部消しますか？', () => { if (window.TowerDefense && TowerDefense.isOpen()) TowerDefense.close(); localStorage.removeItem('inamu_td_save'); this.say('🗑 キングの記録を消しました'); }), true]
            ]);
            sec('🎵 リズム・🥤 いなむー', [
                ['🎵 オートプレイ ON/OFF', () => this.rhythmAuto()],
                ['🔓 図鑑のシークレットを全部開放', () => { const disc = JSON.parse(localStorage.getItem('inamu_discovered_chimeras') || '[]'); const all = [...new Set(disc.concat(Object.values(SECRET_CHIMERAS).map(c => c.id)))]; if (typeof CloudSyncManager !== 'undefined') CloudSyncManager.saveDiscoveredChimeras(all); else localStorage.setItem('inamu_discovered_chimeras', JSON.stringify(all)); this.say('🔓 図鑑を全部開放しました'); }]
            ]);
            const info = mk('div', 'dbg-info');
            const ver = (document.querySelector('meta[name="app-version"]') || {}).content || '?';
            let size = 0; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); size += k.length + (localStorage.getItem(k) || '').length; } } catch (e) {}
            info.textContent = `版 ${ver}・この端末の記録 ${(size / 1024).toFixed(1)}KB・サーバーのコマンドは全体チャットに「/admin ヘルプ」（パスワードなし）`;
            B.append(mk('div', 'dbg-note', this.note || 'ボタンを押すと、この端末の記録が変わります'), info);
        }
    };
    window.Debug = D;
    if (document.body) D.init(); else document.addEventListener('DOMContentLoaded', () => D.init());
})();
