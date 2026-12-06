// ===============================================================
// 🖥 画質（2026-12-06）: サイト全体で 高 / 中 / 低 の3段。はじめは「高」（前までの画質）
//   保存は inamu_gfx。どの世界も Gfx.dpr() で絵のこまかさ、Gfx.fx() で光や粒の量を決める
//   高: いままでどおり / 中: こまかさ 3/4・粒 6わり / 低: こまかさ 1/2・粒 3わり・ぼかしや影を出さない
//   body に gfx-mid / gfx-low をつける（styles.css で重い見た目をへらす）
// ===============================================================
(function () {
    const LV = ['high', 'mid', 'low'];
    const Gfx = {
        lv: 'high',
        load() {
            let v = null; try { v = localStorage.getItem('inamu_gfx'); } catch (e) {}
            this.lv = LV.includes(v) ? v : 'high';
            this.apply();
        },
        set(v) {
            if (!LV.includes(v) || v === this.lv) return;
            this.lv = v;
            try { localStorage.setItem('inamu_gfx', v); } catch (e) {}
            this.apply();
            // 各世界は resize で描きなおす（こまかさが変わる）
            try { window.dispatchEvent(new Event('resize')); } catch (e) {}
            try { window.dispatchEvent(new CustomEvent('gfx', { detail: v })); } catch (e) {}
        },
        apply() {
            const b = document.body;
            if (b) { b.classList.toggle('gfx-mid', this.lv === 'mid'); b.classList.toggle('gfx-low', this.lv === 'low'); }
            const sel = document.getElementById('quality-select');
            if (sel && sel.value !== this.lv) sel.value = this.lv;
        },
        // 絵のこまかさ（1px に何点描くか）。max: その世界の上限（高のとき）
        dpr(max) {
            const d = Math.min(max || 2, window.devicePixelRatio || 1);
            return this.lv === 'high' ? d : this.lv === 'mid' ? Math.max(0.75, d * 0.75) : Math.max(0.5, d * 0.5);
        },
        // 光・粒・飾りの量（1 / 0.6 / 0.3）
        fx() { return this.lv === 'high' ? 1 : this.lv === 'mid' ? 0.6 : 0.3; },
        low() { return this.lv === 'low'; },
        // 粒を出すか（量を fx() の割合にへらす）
        keep() { return this.lv === 'high' || Math.random() < this.fx(); },
        // ⚡ 低: 絵は 2回に 1回だけ 描く（1秒に 30回）。動きは いつもどおり。o: 世界ごとの 数える 所
        drawNow(o) { if (this.lv !== 'low') return true; o._gfxF = !o._gfxF; return o._gfxF; }
    };
    window.Gfx = Gfx;
    Gfx.load();
    const ui = () => {
        Gfx.apply();
        const sel = document.getElementById('quality-select');
        if (sel && !sel._gfx) { sel._gfx = 1; sel.value = Gfx.lv; sel.addEventListener('change', () => Gfx.set(sel.value)); }
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ui); else ui();
})();
