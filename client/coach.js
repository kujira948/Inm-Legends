// =====================================================================
// 🎓 遊びながら学ぶチュートリアル（いなむーレジェンズ・キングディフェンス・いなむー農園）
//   Coach.run(手順): 上に吹き出しを出し、ボタンや場所を光らせる。できたら（check() が true）次へ
//   手順: { text, target: 光らせる場所（CSSセレクタ）, check(): できたか, enter(): 始めにすること, next: '次へ' ボタンで進む }
//   終わったら inamu_tut_<名前> に記録（ホームの「🎓」は何度でもできる）
// =====================================================================
(function () {
    'use strict';
    const snd = (g, k) => { try { if (window.SoundManager) SoundManager.sfx(g, k, { gap: 0 }); } catch (e) {} };
    const Coach = {
        steps: null, i: 0, timer: null, el: null, key: null, onEnd: null,
        done(key) { try { return localStorage.getItem('inamu_tut_' + key) === '1'; } catch (e) { return false; } },
        init() {
            const b = document.createElement('div'); b.id = 'coach'; b.className = 'hidden';
            b.innerHTML = '<div class="coach-head"><span class="coach-title"></span><span class="coach-dots"></span><button class="coach-skip" title="チュートリアルをやめる">✕</button></div><div class="coach-text"></div><div class="coach-foot"><button class="coach-next hidden">次へ ▶</button></div>';
            document.body.appendChild(b);
            this.el = { box: b, title: b.querySelector('.coach-title'), dots: b.querySelector('.coach-dots'), text: b.querySelector('.coach-text'), next: b.querySelector('.coach-next') };
            b.querySelector('.coach-skip').onclick = () => this.stop(false);
            this.el.next.onclick = () => this.advance();
        },
        run(key, title, steps, onEnd, icon) {
            if (!this.el) this.init();
            this.stop(null);
            this.key = key; this.steps = steps; this.i = -1; this.onEnd = onEnd;
            this.el.title.textContent = (icon || '🎓') + ' ' + title;
            this.el.box.classList.remove('hidden');
            this.advance();
            this.timer = setInterval(() => this.tick(), 250);
        },
        isActive() { return !!this.steps; },
        advance() {
            if (this.i >= 0) { snd('ui', 'achieve'); }
            this.clearHL();
            this.i++;
            if (this.i >= this.steps.length) { this.stop(true); return; }
            const s = this.steps[this.i];
            try { if (s.enter) s.enter(); } catch (e) { console.error(e); }
            this.el.text.textContent = s.text;
            this.el.dots.textContent = this.steps.length > 9 ? `${this.i + 1} / ${this.steps.length}` : this.steps.map((_, k) => k < this.i ? '●' : k === this.i ? '◉' : '○').join(''); // 長いときは数で
            this.el.next.classList.toggle('hidden', !s.next);
            this.el.box.classList.remove('pop'); void this.el.box.offsetWidth; this.el.box.classList.add('pop');
            // 光らせる場所が画面の外なら、見えるところまでスクロール（スマホで下のほうにあるとき）
            if (s.target) setTimeout(() => { try { const e = [...document.querySelectorAll(s.target)].find(x => { const r = x.getBoundingClientRect(); return r.width && r.height; }); if (!e) return; const r = e.getBoundingClientRect(); if (r.bottom > innerHeight - 20 || r.top < 0) e.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (er) {} }, 80);
        },
        tick() {
            const s = this.steps && this.steps[this.i];
            if (!s) return;
            // 光らせる場所（画面が作り直されても付け直す）
            if (s.target) document.querySelectorAll(s.target).forEach(e => e.classList.add('coach-hl'));
            // 光らせる場所に吹き出しが重なるときは、吹き出しを下へ（2026-12-02）
            if (s.target) {
                const bx = this.el.box, br = bx.getBoundingClientRect(), low = bx.classList.contains('low');
                const hit = [...document.querySelectorAll(s.target)].some(e => { const r = e.getBoundingClientRect(); if (!r.width || !r.height) return false; const top = low ? 58 : br.top, bot = low ? 58 + br.height : br.bottom; return r.top < bot + 6 && r.bottom > top - 6 && r.left < br.right && r.right > br.left; });
                if (hit !== low) bx.classList.toggle('low', hit);
            } else this.el.box.classList.remove('low');
            let ok = false;
            try { ok = s.check ? !!s.check() : false; } catch (e) { ok = false; }
            if (ok) this.advance();
        },
        clearHL() { document.querySelectorAll('.coach-hl').forEach(e => e.classList.remove('coach-hl')); },
        stop(finished) {
            clearInterval(this.timer); this.timer = null;
            this.clearHL();
            if (this.el) this.el.box.classList.add('hidden');
            const key = this.key, onEnd = this.onEnd;
            this.steps = null; this.key = null; this.onEnd = null;
            if (finished === null) return;
            if (finished && key) { try { localStorage.setItem('inamu_tut_' + key, '1'); } catch (e) {} snd('ui', 'win'); if (typeof Progress !== 'undefined' && Progress.toast) Progress.toast('🎓 チュートリアルクリア！', true); }
            if (onEnd) try { onEnd(!!finished); } catch (e) { console.error(e); }
        }
    };
    window.Coach = Coach;

    // ---------------- 🥤 いなむーレジェンズ: よわいCPUと練習試合 ----------------
    Coach.legends = function () {
        if (typeof startBotMatch !== 'function') return;
        const modal = document.getElementById('mode-modal'); if (modal) modal.classList.add('hidden');
        const savedDeck = gameState.deck;
        gameState.deck = [...DEFAULT_DECK];
        startBotMatch({ level: 1 });
        gameState.deck = [...DEFAULT_DECK];
        if (typeof updateUnitUI === 'function') updateUnitUI();
        const mine = () => gameState.units.filter(u => u.side === gameState.playerSide && u.hp > 0);
        // 練習中は負けない（自分の本陣のHPが減りすぎないように）
        const guard = setInterval(() => { if (!gameState.isPlaying) return; const me = gameState.players[gameState.playerSide]; if (me && me.hp < 600 && Coach.isActive()) me.hp = 600; }, 300);
        Coach.run('legends', 'いなむーレジェンズ', [
            { text: '① 下の欄でユニットを選んで、自分の陣地（青いほう）のマスをタップすると置ける。まず1体置いてみよう！', target: '#unit-selector', check: () => mine().length >= 1 },
            { text: '② 稲は自動で弾を撃つ。置くとマナ（下のバー）を使う。あと2体置こう！', target: '#unit-selector', check: () => mine().length >= 3 },
            { text: '③ 合成: 「合成(E)」を押してから、自分のユニットを2体タップすると合体して強くなる！', target: '#btn-toggle-fusion-mode', check: () => (gameState.stats && gameState.stats.merges) >= 1, enter: () => { gameState.players[gameState.playerSide].mana = Math.max(gameState.players[gameState.playerSide].mana, 60); } },
            { text: '④ コーラを置いて、投げてみよう！ コーラのマスを押してから撃ちたい方向を押す（スペースキー・「コーラ発射」でもOK）', target: '#btn-fire-cola-mobile', check: () => (gameState.stats && gameState.stats.throws) >= 1, enter: () => { gameState.players[gameState.playerSide].mana = Math.max(gameState.players[gameState.playerSide].mana, 60); } },
            { text: '⑤ 相手の本陣（右はしの人）のHPを0にすれば勝ち！ ユニットを増やして、たおそう！', check: () => !gameState.isPlaying, enter: () => { const foe = gameState.playerSide === 'left' ? 'right' : 'left'; gameState.players[foe].hp = Math.min(gameState.players[foe].hp, 260); } }
        ], () => { clearInterval(guard); gameState.deck = DeckManager.currentDeck || savedDeck; if (typeof updateUnitUI === 'function') updateUnitUI(); });
    };

    // ---------------- 🏰 キングディフェンス ----------------
    Coach.king = function () {
        const T = window.TowerDefense; if (!T) return;
        T.open(); T.mapIdx = 0; T.start();
        const st = () => T.st || {};
        Coach.run('king', 'キングディフェンス', [
            { text: '① 下の一覧からユニットを1つ選ぼう', target: '#td-bar', check: () => !!st().pick, enter: () => { if (T.st) T.st.mana = Math.max(T.st.mana, 200); } },
            { text: '② 草の上をタップして置こう（かべは道の上）。敵は道を通って城へ来る', target: '#td-canvas', check: () => (st().towers || []).length >= 1 },
            { text: '③ もう1つ置こう！ 敵の色（属性）に強いユニットをえらぼう', target: '#td-bar', check: () => (st().towers || []).length >= 2 },
            { text: '④ 「▶ 次のウェーブ」で敵をよぼう', target: '#td-btn-wave', check: () => st().wave >= 1 },
            { text: '⑤ 置いた塔をタップして「⬆ 合成」で強くしよう（同じユニットを重ねて置いても合成）', target: '#td-panel', check: () => (st().towers || []).some(t => t.lv >= 2), enter: () => { if (T.st) T.st.mana = Math.max(T.st.mana, 150); } },
            { text: '⑥ 王様のスキル ⚡雷: 押してから、敵のいる場所をタップ！', target: '#td-skills', check: () => st().skillCd && st().skillCd.thunder > 0 },
            { text: '⑦ ウェーブ3まで城を守りきろう！（城のHPが0になると負け）', check: () => st().wave >= 3 && !st().waveActive }
        ]);
    };

    // ---------------- 🌾 いなむー農園 ----------------
    Coach.farm = function () {
        const F = window.IdleFarm; if (!F) return;
        F.open(); F.tab = 'workers'; F.renderPanel(true);
        let start = F.s.clicks;
        Coach.run('farm', 'いなむー農園', [
            { text: '① 田んぼ（上の景色）を15回タップして、お米をとろう！', target: '#if-scene-wrap', check: () => F.s.clicks - start >= 15, enter: () => { start = F.s.clicks; } },
            { text: '② お米で「田植えの稲」を雇おう。雇った働き手は、自動でお米をとってくれる', target: '.if-item', check: () => F.s.owned[0] >= 1, enter: () => { if (F.s.rice < 15) F.s.rice = 15; } },
            { text: '③ 「⬆ 強化」のタブを開こう', target: '#if-tabs button[data-t="ups"]', check: () => F.tab === 'ups' },
            { text: '④ 「タップの力アップ」を買おう（ごほうびのお米をあげたよ）', target: '.if-up', check: () => F.s.clickUps >= 1, enter: () => { if (F.s.rice < 60) F.s.rice = 60; } },
            { text: '⑤ ときどき飛んでくるシークレットキメラをタップするとボーナス！ 季節（右上）でもボーナスが変わる。「🌱 種もみ」では、たくさんとったあと転生できる。', target: '#if-tabs button[data-t="seeds"]', next: true }
        ]);
    };
})();
