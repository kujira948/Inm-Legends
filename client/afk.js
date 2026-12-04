// =====================================================================
// 💤 AFK（2026-12-05）: 5分なにもしないと「💤 おやすみ中」の画面にして、サーバーとの通信を切る（使う量を節約）
//   入る前に: いなむ～・農園を保存 → 遊んだ時間を計算 → アカウントの記録を送る（返事を最大3秒待つ）→ 通信を切る
//   おやすみ中: つなぎ直さない（connectToServer は Afk.on のあいだ何もしない）。画面の動き（requestAnimationFrame）も止める
//     🌾 農園だけは、絵を出さずに 1秒ごとに計算して、開いているときと同じように増える
//   もどる: 画面を押す・キーを押す → すぐに元の画面（止めていた動きを再開）。通信はうしろでつなぎ直す
//   オンライン対戦・相手さがし・部屋の中・つなぎ直し中は、おやすみにしない
//   main.js・account.js・meta.js・colony.js・idle.js より後に読む
// =====================================================================
(function () {
    'use strict';
    const AFK_MS = 5 * 60 * 1000;   // 何もしない時間がこれをこえたら、おやすみ中にする
    const CHECK_MS = 5000;
    const nativeRaf = window.requestAnimationFrame.bind(window);

    const Afk = {
        on: false, since: 0, lastInput: Date.now(), held: [], el: null, farmT: 0,
        // 🔌 通信が必要なことをしている → おやすみにしない
        busy() {
            try {
                if (typeof Reconnect !== 'undefined' && (Reconnect.inOnlineMatch() || Reconnect.mode)) return true;
                if (typeof gameState !== 'undefined' && gameState.isMatching) return true;
                if (window.Lobby && Lobby.room) return true;
                if (window.BoardGames && BoardGames.isOpen() && BoardGames.mode === 'online') return true;
                if (window.Mahjong && Mahjong.isOpen() && Mahjong.mode === 'online') return true;
                if (window.Reversi && Reversi.isOpen() && Reversi.mode === 'online') return true;
                if (window.BlockGame && BlockGame.netTimer) return true;
                if (window.TowerDefense && TowerDefense.net) return true;
                if (window.Account && ['switching', 'waiting'].includes(Account.state)) return true; // ほかの端末との入れかわり中
            } catch (e) {}
            return false;
        },
        touch() { this.lastInput = Date.now(); },
        check() {
            if (this.on) { this.farmTick(); return; }
            if (Date.now() - this.lastInput < AFK_MS) return;
            if (this.busy()) { this.lastInput = Date.now() - AFK_MS + 30000; return; } // 30秒後にもう一度見る
            this.enter();
        },
        // 💾 保存して、アカウントの記録を送ってから（返事を最大3秒待つ）、通信を切る
        async enter() {
            if (this.on) return;
            this.on = true; this.since = Date.now();
            this.show();
            try { if (window.Colony && Colony.isOpen && Colony.isOpen() && Colony.st) Colony.save(); } catch (e) {}
            try { if (window.IdleFarm && IdleFarm.isOpen() && IdleFarm.s) { IdleFarm.save(); this.farmT = Date.now(); } } catch (e) {}
            try { if (window.Meta && Meta.flushPlay) Meta.flushPlay(); } catch (e) {}
            try { if (window.Meta && Meta.reportScore) Meta.reportScore(); } catch (e) {}
            try { if (window.Account && Account.flush) await Account.flush(3000); } catch (e) {}
            if (!this.on) return; // 待っている間にもどってきた
            try { if (typeof socket !== 'undefined' && socket) { clearTimeout(connectToServer.retryTimer); socket.close(); } } catch (e) {}
        },
        // ▶ すぐに元の画面へ。止めていた動きを再開して、うしろでつなぎ直す
        leave() {
            if (!this.on) return;
            this.farmTick();
            this.on = false; this.touch();
            if (this.el) this.el.hidden = true;
            document.body.classList.remove('afk');
            const list = this.held; this.held = [];
            list.forEach(cb => nativeRaf(cb));
            try { if (window.IdleFarm && IdleFarm.isOpen()) IdleFarm.last = performance.now(); } catch (e) {}
            try { if (typeof connectToServer === 'function') connectToServer(); } catch (e) {}
        },
        // 🌾 おやすみ中の農園: 絵は出さずに、たった時間ぶん計算する（1回に1秒ずつ・かくれたタブでタイマーがおそくなっても同じ）
        farmTick() {
            try {
                if (!window.IdleFarm || !IdleFarm.isOpen() || !IdleFarm.s || !this.farmT) return;
                let sec = Math.min(3600, (Date.now() - this.farmT) / 1000); this.farmT = Date.now();
                while (sec > 0) { const d = Math.min(1, sec); IdleFarm.update(d); sec -= d; }
                if ((this._farmSave = (this._farmSave || 0) + 1) % 6 === 0) IdleFarm.save();
            } catch (e) {}
        },
        show() {
            if (!this.el) {
                const e = document.createElement('div'); e.id = 'afk-screen'; e.hidden = true;
                e.innerHTML = '<div class="afk-box"><div class="afk-ic">💤</div><h2>おやすみ中</h2><p>5分 なにもしなかったので、通信を止めています。<br>記録は保存してあります。</p><button id="afk-back">▶ もどる</button><small id="afk-time"></small></div>';
                document.body.appendChild(e); this.el = e;
            }
            this.el.hidden = false; document.body.classList.add('afk');
            const t = this.el.querySelector('#afk-time'); if (t) t.textContent = '';
        },
        renderTime() {
            if (!this.on || !this.el) return;
            const m = Math.floor((Date.now() - this.since) / 60000), t = this.el.querySelector('#afk-time');
            const s = m >= 60 ? `${Math.floor(m / 60)}時間${m % 60}分` : `${m}分`;
            if (t && t._t !== s) { t._t = s; t.textContent = `おやすみして ${s}`; }
        },
        init() {
            // 何かしたら、おやすみまでの時間をもどす（おやすみ中は、もどる）
            // もどるときの1回の操作は、元の画面には伝えない（下のボタンを押してしまわないように）
            const wake = e => { this.touch(); if (!this.on) return; e.stopPropagation(); if (e.cancelable) e.preventDefault(); this.leave(); this.eatUntil = Date.now() + 600; };
            ['pointerdown', 'keydown', 'mousedown'].forEach(ev => window.addEventListener(ev, wake, { capture: true }));
            ['pointerup', 'mouseup', 'click', 'keyup'].forEach(ev => window.addEventListener(ev, e => { if (Date.now() < (this.eatUntil || 0)) { e.stopPropagation(); if (e.cancelable) e.preventDefault(); } }, { capture: true }));
            ['wheel', 'touchstart'].forEach(ev => window.addEventListener(ev, () => this.touch(), { passive: true, capture: true })); // スクロールを重くしない
            let mv = 0; window.addEventListener('pointermove', () => { const n = Date.now(); if (n - mv > 1000) { mv = n; this.touch(); } }, { passive: true, capture: true });
            // 🎞 おやすみ中は画面の動きを止める（元の画面のループは、もどったときに再開）
            window.requestAnimationFrame = cb => nativeRaf(t => { if (Afk.on) Afk.held.push(cb); else cb(t); });
            setInterval(() => { this.check(); this.renderTime(); }, CHECK_MS);
        }
    };
    window.Afk = Afk;
    Afk.init();
})();
