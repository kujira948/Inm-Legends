// =====================================================================
// 🎨 アイコン（2026-11-28）: 絵文字のかわりに、このサイト用にデザインしたアイコンを使う
//   - どれも 24×24 の SVG。細いふちどり＋おちついた色でそろえる（2026-12-05 までは こいふちどりの ステッカー風）
//   - 画面の文字の中の絵文字は、自動でアイコンに置きかえる（あとから出た文字も MutationObserver で）
//     置きかえたところは <x-ic class="ic"> の中に、もとの絵文字をかくして残す（textContent は変わらない）
//     （span にしないのは「.なにか span { 背景… }」のような CSS がかからないようにするため）
//   - キャンバス（ゲーム画面）に fillText で書いた絵文字も、同じアイコンの絵で描く
//   - <option>・title など絵を入れられないところは、絵文字を消す
//   - チェス盤の駒（.bg-piece）は駒の字のまま
//   - 🎲 テーブルゲーム（将棋 ☗・チェス ♟・麻雀 🀄・リバーシ ⚫⚪）のアイコンは、そのゲームで使っている駒の絵をそのまま使う（2026-11-29）
//     それぞれのゲームのファイルが Icons.setPicture(名前, 画像) で渡す（渡すまでは下の SVG）
//   いちばん先に読み込む（ほかのファイルがキャンバスに描く前に）
// =====================================================================
(function () {
    'use strict';
    const OL = '#141b30'; // ふちどりの色

    // ---------- 形のパーツ ----------
    const STAR = '12,2.5 14.5,9 21.5,9.4 16.1,13.8 17.9,20.6 12,16.8 6.1,20.6 7.9,13.8 2.5,9.4 9.5,9';
    const star = (c, c2) => `<polygon points="${STAR}" fill="${c}"/><polygon points="${STAR}" transform="translate(6 6.3) scale(.5)" fill="${c2}" stroke="none"/>`;
    const HEART = 'M12 21s-8.5-5.2-8.5-11A4.8 4.8 0 0 1 12 7.2 4.8 4.8 0 0 1 20.5 10c0 5.8-8.5 11-8.5 11z';
    const heart = c => `<path d="${HEART}" fill="${c}"/><path d="M7 9.5a2.2 2.2 0 0 1 2-1.6" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="1.4"/>`;
    const sq = c => `<rect x="2.5" y="2.5" width="19" height="19" rx="4.5" fill="${c}"/>`;
    const W = 'fill="none" stroke="#fff" stroke-width="2.2"';
    const dot = c => `<circle cx="12" cy="12" r="8.5" fill="${c}"/><ellipse cx="9.3" cy="8.8" rx="3" ry="2" fill="#fff" fill-opacity=".45" stroke="none" transform="rotate(-30 9.3 8.8)"/>`;
    const medal = (c, t) => `<path d="M6.5 2h4.5l2 7H8.5z" fill="#e8554e"/><path d="M17.5 2H13l-2 7h4.5z" fill="#3a7bd5"/><circle cx="12" cy="15" r="6.3" fill="${c}"/>` +
        (t ? `<text x="12" y="18.3" text-anchor="middle" font-size="9" font-weight="900" font-family="Arial,sans-serif" fill="#3a2a00" stroke="none">${t}</text>` : `<polygon points="${STAR}" transform="translate(7.6 10.4) scale(.37)" fill="#fff3b0" stroke="none"/>`);
    const phone = (dx = 0) => `<g transform="translate(${dx} 0)"><rect x="6.5" y="2" width="11" height="20" rx="2.5" fill="#3d4b7a"/><rect x="8" y="4.5" width="8" height="13" rx=".6" fill="#7fd0ff" stroke="none"/><circle cx="12" cy="19.6" r=".9" fill="#fff" stroke="none"/></g>`;
    const note = c => `${thick('M9 18.5V6M19 16V3.2', c, 1.6)}<path d="M9 6l10-2.8V6.5L9 9.3z" fill="${c}"/><ellipse cx="6.8" cy="18.5" rx="2.8" ry="2.2" fill="${c}"/><ellipse cx="16.8" cy="16" rx="2.8" ry="2.2" fill="${c}"/>`;
    const petals = (n, rx, ry, cy, c) => Array.from({ length: n }, (_, i) => `<ellipse cx="12" cy="${cy}" rx="${rx}" ry="${ry}" fill="${c}" transform="rotate(${i * 360 / n} 12 12)"/>`).join('');
    const sword = `<path d="M3 3l3.6.4 10 10-3.2 3.2-10-10z" fill="#e6ecf3"/><path d="M12.2 18.6l6.4-6.4" stroke="#b07d3a" stroke-width="2.6"/><path d="M17 17l3.6 3.6" stroke="#6b4a2a" stroke-width="2.6"/>`;
    const thick = (d, c, w = 2.2) => `<path d="${d}" fill="none" stroke="${OL}" stroke-width="${w + 2}"/><path d="${d}" fill="none" stroke="${c}" stroke-width="${w}"/>`;

    // ---------- アイコン ----------
    const D = {
        star: star('#ffcc33', '#ffe680'),
        // 🌟 スター: 星をまん中に（2026-12-02: 前は左下にずれていて、右のきらきらが字のよごれに見えた）。きらきらは右上に小さく1つ
        stars: `<g transform="translate(1.2 1.6) scale(.9)">${star('#ffb21e', '#ffe680')}</g><path d="M20.3 1.2l.6 1.5 1.5.6-1.5.6-.6 1.5-.6-1.5-1.5-.6 1.5-.6z" fill="#fff6bf" stroke-width=".8"/>`,
        sparkle: `<path d="M10 2l2.1 6 5.9 2.1-5.9 2.1L10 18.2l-2.1-6L2 10.1 7.9 8z" fill="#ffd94a"/><path d="M18.2 13l1 2.8 2.8 1-2.8 1-1 2.9-1-2.9-2.8-1 2.8-1z" fill="#fff2a8"/><path d="M19 2.5l.7 1.6 1.6.7-1.6.7L19 7.1l-.7-1.6-1.6-.7 1.6-.7z" fill="#fff2a8" stroke-width="1"/>`,
        trophy: `${thick('M7.2 5H4.4v1.6A3.6 3.6 0 0 0 8 10.2M16.8 5h2.8v1.6A3.6 3.6 0 0 1 16 10.2', '#ffc531', 1.5)}<path d="M7 3h10v5.2a5 5 0 0 1-10 0z" fill="#ffc531"/><path d="M9.6 5v3.4" stroke="#fff3b0" stroke-width="1.4"/><rect x="10.8" y="13" width="2.4" height="4" fill="#e0a100"/><rect x="6.5" y="17" width="11" height="4.3" rx="1" fill="#8a5a2b"/><rect x="9.5" y="18.4" width="5" height="1.5" rx=".5" fill="#ffc531" stroke="none"/>`,
        medal: medal('#ffc531'),
        medal1: medal('#ffc531', '1'),
        medal2: medal('#d5dbe3', '2'),
        medal3: medal('#d9894a', '3'),
        crown: `<path d="M3 8.5l4.6 4.2L12 5.5l4.4 7.2L21 8.5 19 18H5z" fill="#ffc531"/><path d="M5 17.6h14v3H5z" fill="#e0a100"/><circle cx="3" cy="8" r="1.5" fill="#ff5a6e"/><circle cx="12" cy="5" r="1.5" fill="#39d0ff"/><circle cx="21" cy="8" r="1.5" fill="#ff5a6e"/><circle cx="12" cy="14" r="1.5" fill="#ff5a6e" stroke-width="1"/>`,
        robot: `${thick('M12 7V4', '#9fb3c8', 1.4)}<circle cx="12" cy="3.2" r="1.5" fill="#ff5a6e"/><rect x="1.8" y="11" width="2.6" height="4.5" rx="1" fill="#7a8aa0"/><rect x="19.6" y="11" width="2.6" height="4.5" rx="1" fill="#7a8aa0"/><rect x="4" y="7" width="16" height="13" rx="3.5" fill="#b9c7d8"/><rect x="6.2" y="9.3" width="11.6" height="5.6" rx="2.2" fill="#2a3552" stroke="none"/><circle cx="9.2" cy="12.1" r="1.6" fill="#39d0ff" stroke="none"/><circle cx="14.8" cy="12.1" r="1.6" fill="#39d0ff" stroke="none"/><rect x="9" y="16.6" width="6" height="1.6" rx=".8" fill="#2a3552" stroke="none"/>`,
        rice: `${thick('M6.5 21.5C8.5 15.5 11.5 10 18 3.5', '#c9a227', 1.5)}<path d="M8.5 18c-3.2-.6-4.6-3.6-4.6-6.4 3 .9 4.7 3.3 4.6 6.4z" fill="#6abe45"/>` +
            [[17, 5.5, 40], [14.6, 7.2, 70], [16.1, 9.2, 10], [12.4, 9.6, 75], [13.6, 12, 15], [10.5, 12.4, 80], [11.6, 14.8, 20]].map(([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="1.75" ry="2.9" fill="#f4c542" transform="rotate(${r} ${x} ${y})"/>`).join(''),
        timer: `<rect x="9.8" y="1.6" width="4.4" height="2.6" rx="1" fill="#ff6b6b"/>${thick('M18.4 6.4l1.6-1.6', '#c6d2e3', 1.6)}<circle cx="12" cy="13.5" r="8.2" fill="#eef3fb"/><circle cx="12" cy="13.5" r="6" fill="none" stroke="#c6d2e3" stroke-width="1"/><path d="M12 13.5l3.2-3.6" stroke="#e8554e" stroke-width="2"/><circle cx="12" cy="13.5" r="1.3" fill="${OL}" stroke="none"/>`,
        hourglass: `<path d="M7 4.5h10c0 4-4 5.5-4 7.5s4 3.5 4 7.5H7c0-4 4-5.5 4-7.5S7 8.5 7 4.5z" fill="#e3f5ff"/><path d="M9 7.2h6c-.6 1.5-2 2.5-3 3.4-1-.9-2.4-1.9-3-3.4z" fill="#ffcc55" stroke="none"/><path d="M8.4 18.6c.6-1.8 2-2.7 3.6-3.4 1.6.7 3 1.6 3.6 3.4z" fill="#ffcc55" stroke="none"/><rect x="4.8" y="2" width="14.4" height="2.8" rx="1" fill="#b07d3a"/><rect x="4.8" y="19.2" width="14.4" height="2.8" rx="1" fill="#b07d3a"/>`,
        alarm: `<circle cx="5.2" cy="5.2" r="2.8" fill="#ffc531"/><circle cx="18.8" cy="5.2" r="2.8" fill="#ffc531"/>${thick('M6.5 21l1.8-2.4M17.5 21l-1.8-2.4', '#c6d2e3', 1.6)}<circle cx="12" cy="13" r="8" fill="#ff6b6b"/><circle cx="12" cy="13" r="5.8" fill="#fff"/><path d="M12 9.5V13l2.6 1.6" fill="none" stroke-width="1.8"/>`,
        clock: `<circle cx="12" cy="12" r="9" fill="#eef3fb"/><path d="M12 6.8V12h4" fill="none" stroke-width="2"/><circle cx="12" cy="12" r="1.2" fill="${OL}" stroke="none"/>`,
        home: `<path d="M5 10.5V21h14V10.5L12 4.5z" fill="#ffe1a8"/><path d="M1.8 11.6L12 2.7l10.2 8.9-1.9 2L12 6.4l-8.3 7.2z" fill="#e8554e"/><path d="M9.8 21v-6h4.4v6" fill="#8a5a2b"/><rect x="15.3" y="11.8" width="2.4" height="2.4" fill="#7fd0ff" stroke-width="1"/>`,
        user: `<circle cx="12" cy="7.8" r="4.3" fill="#8bbcff"/><path d="M3.8 21.3c0-4.6 3.7-7.8 8.2-7.8s8.2 3.2 8.2 7.8z" fill="#4a7fd6"/>`,
        users: `<circle cx="16.3" cy="7.2" r="3.4" fill="#b3d3ff"/><path d="M11 19c0-3.7 2.4-6.2 5.6-6.2S22.2 15.3 22.2 19z" fill="#7fa8ea"/><circle cx="8.8" cy="9" r="3.9" fill="#8bbcff"/><path d="M1.8 21.3c0-4.1 3.1-7.2 7-7.2s7 3.1 7 7.2z" fill="#4a7fd6"/>`,
        door: `<rect x="4.8" y="2.4" width="14.4" height="19.4" rx="1.2" fill="#8a5a2b"/><path d="M7 4.6h10v17.2H7z" fill="#d08b45"/><rect x="9" y="6.6" width="6" height="5" rx=".6" fill="none" stroke="#9c6331" stroke-width="1"/><rect x="9" y="13.6" width="6" height="5" rx=".6" fill="none" stroke="#9c6331" stroke-width="1"/><circle cx="15.2" cy="12.6" r="1.1" fill="#ffc531"/>`,
        drop: `<path d="M12 2.5C9 7 5.5 10.6 5.5 14.6a6.5 6.5 0 0 0 13 0C18.5 10.6 15 7 12 2.5z" fill="#3fa9ff"/><path d="M8.8 14.5a3.2 3.2 0 0 0 2.2 3.2" fill="none" stroke="#d6efff" stroke-width="1.6"/>`,
        globe: `<circle cx="12" cy="12" r="9.2" fill="#4aa3ff"/><g fill="none" stroke="#e6f4ff" stroke-width="1.1"><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18M4.4 7.5h15.2M4.4 16.5h15.2M12 3v18"/></g>`,
        earth: `<circle cx="12" cy="12" r="9.2" fill="#3fa9ff"/><path d="M5.5 7.2c2-1.3 4.2-.4 4.3 1.6.1 2-2 2.2-1.9 4.1.1 1.6-1.7 2.4-2.8 1.1C3.8 12.4 4 8.4 5.5 7.2zM13.2 4.4c2.3-.2 4.6 1 5.6 3.2.9 2-.9 2.8-2.3 2.6-1.3-.1-1.4 1.6-.4 2.6s1.3 3.4-.9 4.3c-1.7.7-3-.8-2.8-2.9.2-1.8-.6-2.9-1.7-3.5-1.6-.9-.6-3.6.8-4.6.9-.6.5-1.6 1.7-1.7z" fill="#5cc85c" stroke-width="1"/>`,
        bolt: `<path d="M13.6 1.8L4.6 13.6h6.2l-1.6 8.6 10-12.8h-6.4z" fill="#ffd93b"/><path d="M11.8 6.2l-3 4" stroke="#fff6bf" stroke-width="1.3"/>`,
        swords: `${sword}<g transform="matrix(-1 0 0 1 24 0)">${sword}</g>`,
        sprout: `${thick('M5.5 21.2h13', '#a8703a', 2)}${thick('M12 21v-8.5', '#3e9e2e', 1.8)}<path d="M12 13.2C12 8.4 8.6 6 3.8 6c0 4.6 3.2 7.2 8.2 7.2z" fill="#6fd14f"/><path d="M12 11.2c0-4.2 3.1-6.8 8.2-6.8 0 4.2-3.1 6.8-8.2 6.8z" fill="#9ae86f"/>`,
        up: `<path d="M12 2.6l8.4 8.8h-5.2v9.8H8.8v-9.8H3.6z" fill="#4cd07d"/><path d="M12 5.6L7.8 10" stroke="#c8f5d8" stroke-width="1.3"/>`,
        flask: `<path d="M9.2 2.6h5.6M10.2 2.6v6L4.6 18.4A2.1 2.1 0 0 0 6.4 21.6h11.2a2.1 2.1 0 0 0 1.8-3.2L13.8 8.6v-6" fill="#e8f4ff"/><path d="M7.4 13.8h9.2l2.8 4.6a2.1 2.1 0 0 1-1.8 3.2H6.4a2.1 2.1 0 0 1-1.8-3.2z" fill="#b06bff"/><circle cx="10.5" cy="17.5" r="1.1" fill="#fff" stroke="none"/><circle cx="13.8" cy="16" r=".8" fill="#fff" stroke="none"/>`,
        microscope: `${thick('M15.4 9.6c3.2 1.4 4 5 2.4 9.6', '#9fb3c8', 2)}<rect x="4.5" y="19" width="15" height="2.8" rx="1" fill="#6c7a92"/><rect x="7.2" y="14.2" width="9" height="2.2" rx=".8" fill="#c5d3e3"/><g transform="rotate(-30 12 8)"><rect x="10.6" y="11" width="2.8" height="2.6" fill="#9fb3c8"/><rect x="9.8" y="2" width="4.4" height="9.4" rx="1.2" fill="#dfe6ee"/><rect x="9.4" y="1.4" width="5.2" height="2" rx=".6" fill="#3a8dff"/></g>`,
        discB: dot('#2b2f3a'),
        discW: dot('#f2f4f8'),
        dotG: dot('#3ddc84'),
        dotY: dot('#ffd23f'),
        book: `<path d="M2 6.2v14c4-.6 7 0 10 1.6 3-1.6 6-2.2 10-1.6v-14" fill="#3a7bd5"/><path d="M12 6C9.5 4.5 6.5 4 3.2 4.4v14c3.3-.4 6.3 0 8.8 1.6z" fill="#fff"/><path d="M12 6c2.5-1.5 5.5-2 8.8-1.6v14c-3.3-.4-6.3 0-8.8 1.6z" fill="#e8eef8"/><g stroke="#9fb3c8" stroke-width="1"><path d="M5.2 8.2c1.6-.1 3 .2 4.6.8M5.2 11.2c1.6-.1 3 .2 4.6.8M14.2 9c1.6-.6 3-.9 4.6-.8M14.2 12c1.6-.6 3-.9 4.6-.8"/></g>`,
        check: `${sq('#2fbf71')}<path d="M7.2 12.4l3.2 3.2 6.4-7.4" ${W} stroke-width="2.8"/>`,
        warn: `<path d="M12 2.8l10.2 17.8H1.8z" fill="#ffc531"/><path d="M12 9.2v5.2" stroke="#3a2a00" stroke-width="2.4"/><circle cx="12" cy="17.6" r="1.3" fill="#3a2a00" stroke="none"/>`,
        castle: `<path d="M7.5 11V8.4h2.2v1.6h1.2V8.4h2.2v1.6h1.2V8.4h2.2V11" fill="#d9e0ec"/><rect x="7.5" y="10.8" width="9" height="10.4" fill="#d9e0ec"/><rect x="2.5" y="9.4" width="5.2" height="11.8" fill="#c3cbe0"/><rect x="16.3" y="9.4" width="5.2" height="11.8" fill="#c3cbe0"/><path d="M1.8 9.8L5.1 3.6l3.3 6.2zM15.6 9.8l3.3-6.2 3.3 6.2z" fill="#e8554e"/><path d="M10 21.2v-3.8a2 2 0 0 1 4 0v3.8z" fill="#5a3b20"/><path d="M12 8.4V2.6l3.2 1.3L12 5.2" fill="#ffc531" stroke-width="1"/><rect x="4.2" y="12.6" width="1.8" height="2.6" rx=".9" fill="#2a3552" stroke="none"/><rect x="18" y="12.6" width="1.8" height="2.6" rx=".9" fill="#2a3552" stroke="none"/>`,
        gear: [0, 45, 90, 135, 180, 225, 270, 315].map(a => `<rect x="10.4" y="1.4" width="3.2" height="5" rx=".8" fill="#a9bad0" transform="rotate(${a} 12 12)"/>`).join('') + `<circle cx="12" cy="12" r="7" fill="#a9bad0"/><circle cx="12" cy="12" r="2.8" fill="#2a3552"/>`,
        calendar: `<rect x="3" y="4.4" width="18" height="17" rx="2.2" fill="#fff"/><path d="M3 6.6a2.2 2.2 0 0 1 2.2-2.2h13.6A2.2 2.2 0 0 1 21 6.6V9.6H3z" fill="#e8554e"/>${thick('M8 2.4v4M16 2.4v4', '#9fb3c8', 1.8)}<g fill="#9fb3c8" stroke="none"><rect x="6" y="12" width="2.6" height="2.2" rx=".4"/><rect x="10.7" y="12" width="2.6" height="2.2" rx=".4"/><rect x="15.4" y="12" width="2.6" height="2.2" rx=".4"/><rect x="6" y="16.2" width="2.6" height="2.2" rx=".4"/><rect x="10.7" y="16.2" width="2.6" height="2.2" rx=".4" fill="#3a8dff"/></g>`,
        mahjong: `<rect x="4.6" y="2.4" width="14.8" height="19.4" rx="2.6" fill="#2fa36b"/><rect x="4.6" y="2.4" width="14.8" height="16.6" rx="2.6" fill="#fbf7ea"/><g stroke="#d22" stroke-width="1.8" fill="none"><rect x="8" y="7.8" width="8" height="5" rx=".5"/><path d="M12 5v11.4"/></g>`,
        party: `<path d="M2.8 21.2l5.2-13.4 8.2 8.2z" fill="#ffc531"/><path d="M5 15.5l3.5 3.5M6.6 11.2l6.2 6.2" stroke="#e8554e" stroke-width="1.6"/><path d="M13.6 3.6c1.2 2 .2 3.4-1 4.4M20.4 10.4c-2-1.2-3.4-.2-4.4 1" fill="none" stroke="#ff5a9e" stroke-width="1.8"/><g stroke="none"><rect x="16" y="3" width="2" height="2" fill="#39d0ff" transform="rotate(20 17 4)"/><circle cx="20.5" cy="6" r="1.1" fill="#ffd23f"/><rect x="18" y="14" width="2" height="2" fill="#4cd07d" transform="rotate(-20 19 15)"/><circle cx="10" cy="4" r="1" fill="#4cd07d"/></g>`,
        galaxy: `<rect x="2.4" y="3.6" width="19.2" height="16.8" rx="3" fill="#2b1d5c"/><ellipse cx="12" cy="12" rx="7.4" ry="3" fill="#7b5cff" stroke="none" transform="rotate(-20 12 12)"/><ellipse cx="12" cy="12" rx="4.2" ry="1.6" fill="#c8b8ff" stroke="none" transform="rotate(-20 12 12)"/><circle cx="12" cy="12" r="1.6" fill="#fff" stroke="none"/><g fill="#fff" stroke="none"><circle cx="6" cy="7" r=".7"/><circle cx="18" cy="16.5" r=".7"/><circle cx="17.5" cy="6.5" r=".5"/><circle cx="6.5" cy="17" r=".5"/></g>`,
        pause: `${sq('#5a8dee')}<rect x="8" y="7.2" width="2.8" height="9.6" rx=".6" fill="#fff" stroke="none"/><rect x="13.2" y="7.2" width="2.8" height="9.6" rx=".6" fill="#fff" stroke="none"/>`,
        fire: `<path d="M12 2.2c1 3.6 5.8 5.6 5.8 11.2a5.8 5.8 0 0 1-11.6 0c0-2.6 1.5-4.2 2.6-5.2 0 2 1 3.2 2 3.2 0-3.2-1-5.2 1.2-9.2z" fill="#ff7a2e"/><path d="M12 12.2c.5 2 3 3 3 5.2a3 3 0 0 1-6 0c0-1.5 1-2.5 1.5-3 .2 1 .8 1.5 1.3 1.5-.2-1.5 0-2.5.2-3.7z" fill="#ffd23f" stroke="none"/>`,
        block: `<rect x="3" y="3" width="18" height="18" rx="3" fill="#3a8dff"/><rect x="6.2" y="6.2" width="11.6" height="11.6" rx="1.6" fill="#76b6ff" stroke="none"/><path d="M6.8 9V6.8H9" fill="none" stroke="#e1f0ff" stroke-width="1.3"/>`,
        soil: `<rect x="3" y="3" width="18" height="18" rx="3" fill="#8a5a2b"/><rect x="6.2" y="6.2" width="11.6" height="11.6" rx="1.6" fill="#ad7740" stroke="none"/><g fill="#6b4220" stroke="none"><circle cx="9" cy="10" r="1"/><circle cx="14.5" cy="13.5" r="1.1"/><circle cx="10.5" cy="15" r=".8"/></g>`,
        info: `<circle cx="12" cy="12" r="9.2" fill="#3a8dff"/><circle cx="12" cy="7.4" r="1.4" fill="#fff" stroke="none"/><rect x="10.8" y="10" width="2.4" height="7.6" rx="1" fill="#fff" stroke="none"/>`,
        question: `<circle cx="12" cy="12" r="9.2" fill="#8e9bb5"/><path d="M9.2 9.3a2.9 2.9 0 1 1 3.7 2.8c-.6.2-.9.8-.9 1.4v.9" fill="none" stroke="#fff" stroke-width="2.2"/><circle cx="12" cy="17.4" r="1.3" fill="#fff" stroke="none"/>`,
        lock: `${thick('M7.6 11V8a4.4 4.4 0 0 1 8.8 0v3', '#c5cfdd', 1.8)}<rect x="4.8" y="10.6" width="14.4" height="11" rx="2.2" fill="#ffc531"/><circle cx="12" cy="15.2" r="1.6" fill="#5a3b00" stroke="none"/><rect x="11.2" y="15.6" width="1.6" height="3.2" rx=".6" fill="#5a3b00" stroke="none"/>`,
        unlock: `${thick('M7.6 11V8a4.4 4.4 0 0 1 8.6-1.4', '#c5cfdd', 1.8)}<rect x="4.8" y="10.6" width="14.4" height="11" rx="2.2" fill="#4cd07d"/><circle cx="12" cy="15.2" r="1.6" fill="#145c32" stroke="none"/><rect x="11.2" y="15.6" width="1.6" height="3.2" rx=".6" fill="#145c32" stroke="none"/>`,
        infinity: thick('M12 12c-2-3-3.5-4.6-5.6-4.6a4.6 4.6 0 0 0 0 9.2c2.1 0 3.6-1.6 5.6-4.6s3.5-4.6 5.6-4.6a4.6 4.6 0 0 1 0 9.2c-2.1 0-3.6-1.6-5.6-4.6z', '#b06bff', 2.4),
        gamepad: `<path d="M7 7h10a5 5 0 0 1 4.9 6l-.9 4.5a2.5 2.5 0 0 1-4.3 1.2L14.5 16h-5l-2.2 2.7A2.5 2.5 0 0 1 3 17.5L2.1 13A5 5 0 0 1 7 7z" fill="#6c7cff"/><g fill="#fff" stroke="none"><rect x="6.2" y="9.6" width="1.9" height="5.4" rx=".4"/><rect x="4.45" y="11.35" width="5.4" height="1.9" rx=".4"/></g><circle cx="16" cy="10.8" r="1.2" fill="#ff5a6e" stroke="none"/><circle cx="18.2" cy="13.2" r="1.2" fill="#ffd23f" stroke="none"/>`,
        cola: `${thick('M14 6.2l2-4.2h3', '#fff', 1.4)}<path d="M6 7.8h12l-1.5 13.6h-9z" fill="#e8554e"/><path d="M7.1 12h9.8l-.35 3.2H7.45z" fill="#fff" stroke="none"/><rect x="5" y="5.6" width="14" height="2.6" rx="1" fill="#f2f4f8"/>`,
        slot: `<path d="M5.2 4.4a5.3 3 0 0 1 10.6 0z" fill="#ffc531"/><rect x="3" y="4.2" width="15" height="17" rx="2" fill="#e8554e"/><rect x="5.2" y="8" width="10.6" height="7" rx="1" fill="#fff"/><path d="M8.7 8v7M12.3 8v7" stroke-width="1"/><g stroke="none"><circle cx="7" cy="11.5" r="1.1" fill="#ff5a6e"/><circle cx="10.5" cy="11.5" r="1.1" fill="#ffc531"/><circle cx="14" cy="11.5" r="1.1" fill="#3a8dff"/></g>${thick('M18 11h2.6V5.6', '#c5cfdd', 1.4)}<circle cx="20.6" cy="4.6" r="1.6" fill="#ffc531"/><rect x="6" y="17" width="9" height="2" rx=".8" fill="#9c2a20" stroke="none"/>`,
        note: note('#b06bff'),
        notes: note('#39d0ff'),
        eyes: `<ellipse cx="7.4" cy="12" rx="4.6" ry="6.4" fill="#fff"/><ellipse cx="16.6" cy="12" rx="4.6" ry="6.4" fill="#fff"/><circle cx="9" cy="13.2" r="2.2" fill="#222" stroke="none"/><circle cx="18.2" cy="13.2" r="2.2" fill="#222" stroke="none"/>`,
        eye: `<path d="M1.8 12c2.6-4.6 6.1-7 10.2-7s7.6 2.4 10.2 7c-2.6 4.6-6.1 7-10.2 7s-7.6-2.4-10.2-7z" fill="#fff"/><circle cx="12" cy="12" r="3.9" fill="#3a8dff"/><circle cx="12" cy="12" r="1.8" fill="#111" stroke="none"/><circle cx="13.3" cy="10.7" r=".8" fill="#fff" stroke="none"/>`,
        eyeoff: `<path d="M1.8 12c2.6-4.6 6.1-7 10.2-7s7.6 2.4 10.2 7c-2.6 4.6-6.1 7-10.2 7s-7.6-2.4-10.2-7z" fill="#d9e0ec"/><circle cx="12" cy="12" r="3.9" fill="#8e9bb5"/>${thick('M4 20.5L20 3.5', '#ff5a6e', 2)}`,
        boom: `<path d="M12 1.5l2.1 5.6 5-3-1.6 5.6 5 1.5-4.5 3 3.5 4.6-5.6-.6-.6 5.6-3.3-4.2-3.4 4.2-.6-5.6L2 19l3.5-4.6L1 11.2l5-1.5-1.6-5.6 5 3z" fill="#ff7a2e"/><path d="M12 6.8l1.1 3 2.7-1.6-.9 3 2.7.8-2.4 1.6 1.9 2.5-3-.3-.3 3-1.8-2.3-1.8 2.3-.3-3-3 .3 1.9-2.5-2.4-1.6 2.7-.8-.9-3 2.7 1.6z" fill="#ffd23f" stroke="none"/>`,
        cap: `<path d="M6 11.5v4.6c0 1.6 3 3 6 3s6-1.4 6-3v-4.6L12 14.2z" fill="#2a3552"/><path d="M12 4L1.4 9 12 14l10.6-5z" fill="#4a5a8a"/><path d="M21 9.4v6" stroke="#ffc531" stroke-width="1.6"/><circle cx="21" cy="16.2" r="1.2" fill="#ffc531"/>`,
        puzzle: `<path d="M4 6h4.2a2.3 2.3 0 1 1 4.6 0H17v4.2a2.3 2.3 0 1 1 0 4.6V19h-4.2a2.3 2.3 0 1 0-4.6 0H4v-4.2a2.3 2.3 0 1 0 0-4.6z" fill="#4cd07d"/><path d="M6 8.2h2" stroke="#c8f5d8" stroke-width="1.3"/>`,
        cloud: `<path d="M7 19a4.6 4.6 0 0 1-.6-9.1 6 6 0 0 1 11.4-1.6A5.1 5.1 0 0 1 17.6 19z" fill="#eef3fb"/><path d="M8.6 12.4a3.6 3.6 0 0 1 2.4-2.8" fill="none" stroke="#c6d2e3" stroke-width="1.3"/>`,
        // 💌 個人チャット: 封筒から便せんがのぞく手紙（2026-11-29）
        letter: `<path d="M2.4 9.4L12 3.4l9.6 6V19a1.6 1.6 0 0 1-1.6 1.6H4A1.6 1.6 0 0 1 2.4 19z" fill="#d99a45"/><rect x="5.2" y="2.4" width="13.6" height="12.6" rx="1" fill="#fffdf4"/><path d="M7.6 5.6h8.8M7.6 8.1h8.8M7.6 10.6h5.6" fill="none" stroke="#8fa6c4" stroke-width="1.1"/><path d="M2.4 10.2l9.6 6.2 9.6-6.2V19a1.6 1.6 0 0 1-1.6 1.6H4A1.6 1.6 0 0 1 2.4 19z" fill="#ffc96b"/><path d="M3 20l7.2-5.2M21 20l-7.2-5.2" fill="none" stroke="#c98d2e" stroke-width="1.1"/>`,
        cards: `<rect x="8.4" y="2.8" width="11" height="15.4" rx="1.6" fill="#3a7bd5" transform="rotate(12 13.9 10.5)"/><rect x="4.4" y="5" width="11" height="15.4" rx="1.6" fill="#fff" transform="rotate(-8 9.9 12.7)"/><polygon points="${STAR}" transform="translate(6.3 8) scale(.42) rotate(-8 12 12)" fill="#e8554e" stroke="none"/>`,
        phone: phone(),
        install: `${phone(3)}${thick('M1.6 12h6.4M5.4 8.8L8.6 12l-3.2 3.2', '#4cd07d', 2)}`,
        vibrate: `${phone()}<path d="M3.4 8v8M20.6 8v8M1.2 10v4M22.8 10v4" stroke="#ff7a2e" stroke-width="1.8"/>`,
        key: `<circle cx="7.6" cy="9.4" r="5" fill="#ffc531"/><circle cx="6.6" cy="8.4" r="1.6" fill="#7a5a1a"/><path d="M10.6 11.8l1.7-1.7 9.4 9.4-1.7 1.7z" fill="#ffc531"/><path d="M15.6 16.8l2-2 1.8 1.8-2 2zM18.2 19.4l2-2" fill="#ffc531" stroke-width="1.1"/>`,
        tap: `<path d="M5.4 5.6a6 6 0 0 1 2.2-2.8M17.6 2.8a6 6 0 0 1 1.8 2.8" fill="none" stroke="#39d0ff" stroke-width="1.6"/><path d="M10 3.8a1.6 1.6 0 0 1 3.2 0V11l4.6.9a2.5 2.5 0 0 1 2 2.8l-.7 4.8A3 3 0 0 1 16.2 22h-5a3 3 0 0 1-2.3-1.1L5 16.3a1.6 1.6 0 0 1 2.3-2.2L10 16z" fill="#ffd2a8"/>`,
        heart: heart('#ff4d6d'),
        heartG: heart('#4cd07d'),
        heartX: `${heart('#ff4d6d')}<path d="M12 7.4l-1.6 4 2.6 2-1.6 4.4" fill="none" stroke="#fff" stroke-width="1.6"/>`,
        ruler: `<g transform="rotate(-35 12 12)"><rect x="1" y="8" width="22" height="8" rx="1.2" fill="#ffc531"/><path d="M5 8v3.2M8 8v2M11 8v3.2M14 8v2M17 8v3.2M20 8v2" stroke-width="1.1"/></g>`,
        dice: `<rect x="3.4" y="3.4" width="17.2" height="17.2" rx="4" fill="#fff"/><g fill="#e8554e" stroke="none"><circle cx="8" cy="8" r="1.7"/><circle cx="16" cy="8" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="8" cy="16" r="1.7"/><circle cx="16" cy="16" r="1.7"/></g>`,
        chart: `<rect x="3" y="3" width="18" height="18" rx="2.4" fill="#f2f4f8"/><rect x="6" y="12" width="3" height="6" fill="#3a8dff" stroke-width="1"/><rect x="10.5" y="7" width="3" height="11" fill="#4cd07d" stroke-width="1"/><rect x="15" y="10" width="3" height="8" fill="#ff7a2e" stroke-width="1"/>`,
        chat: `<path d="M4.2 3.8h15.6a2.2 2.2 0 0 1 2.2 2.2v10a2.2 2.2 0 0 1-2.2 2.2h-8.6L6 22.2v-4H4.2A2.2 2.2 0 0 1 2 16V6a2.2 2.2 0 0 1 2.2-2.2z" fill="#39d0ff"/><g fill="#fff" stroke="none"><circle cx="7.6" cy="11" r="1.4"/><circle cx="12" cy="11" r="1.4"/><circle cx="16.4" cy="11" r="1.4"/></g>`,
        target: `<circle cx="12" cy="12" r="9.2" fill="#fff"/><circle cx="12" cy="12" r="6.6" fill="#e8554e" stroke="none"/><circle cx="12" cy="12" r="4" fill="#fff" stroke="none"/><circle cx="12" cy="12" r="1.8" fill="#e8554e" stroke="none"/>${thick('M12 12l8.4-8.4', '#a8703a', 1.5)}${thick('M17.6 3.2l2.8.4.4 2.8', '#ff5a6e', 1.4)}`,
        shield: `<path d="M12 2.4l8.2 3v6.2c0 5-3.6 8.8-8.2 10.6-4.6-1.8-8.2-5.6-8.2-10.6V5.4z" fill="#5a8dee"/><path d="M12 5.2l5.6 2v4.4c0 3.6-2.4 6.4-5.6 7.8z" fill="#9ec0ff" stroke="none"/>`,
        skull: `<path d="M12 2.5a8 8 0 0 0-8 8c0 2.8 1.4 4.6 3 5.6V19a1.6 1.6 0 0 0 1.6 1.6h6.8A1.6 1.6 0 0 0 17 19v-2.9c1.6-1 3-2.8 3-5.6a8 8 0 0 0-8-8z" fill="#eef0f4"/><g fill="#2a3552" stroke="none"><circle cx="8.8" cy="11" r="2.3"/><circle cx="15.2" cy="11" r="2.3"/><path d="M12 13.6l-1.1 2.1h2.2z"/></g><path d="M10 20.4v-2M12 20.4v-2M14 20.4v-2" stroke-width="1.1"/>`,
        box: `<path d="M3 8l9 4v10l-9-4z" fill="#c98a45"/><path d="M21 8l-9 4v10l9-4z" fill="#a8703a"/><path d="M3 8l9-4 9 4-9 4z" fill="#e7b06f"/><path d="M7.5 6l9 4v3.5" fill="none" stroke="#fbe3b8" stroke-width="1.5"/>`,
        flagW: `<path d="M5 4c3-1.6 5 1 8 0s4.2-1.6 6.2-.6v9.2c-2-1-3.6-.4-6.2.6s-5-1.6-8 0z" fill="#fff"/>${thick('M5 22V3', '#c5cfdd', 1.8)}`,
        flagC: `<path d="M5 4c3-1.6 5 1 8 0s4.2-1.6 6.2-.6v9.2c-2-1-3.6-.4-6.2.6s-5-1.6-8 0z" fill="#fff"/><g fill="#222" stroke="none"><path d="M5 4c1.2-.6 2.3-.7 3.4-.5v3.2C7.3 6.5 6.2 6.6 5 7.2zM11.8 4.2c1.1.1 2.2.1 3.4-.3v3.2c-1.2.4-2.3.4-3.4.3zM8.4 6.7c1.1.2 2.2.5 3.4.6v3.2c-1.2-.1-2.3-.4-3.4-.6zM15.2 7.1c1.4-.5 2.7-.7 4-.4v3.2c-1.3-.3-2.6-.1-4 .4zM5 10.4c1.2-.6 2.3-.7 3.4-.5v3.2c-1.1-.2-2.2-.1-3.4.5zM11.8 10.5c1.1.1 2.2.1 3.4-.3v3.2c-1.2.4-2.3.4-3.4.3z"/></g>${thick('M5 22V3', '#c5cfdd', 1.8)}`,
        megaphone: `<path d="M7 14l1.6 5.4h2.6L9.6 14" fill="#e8554e"/><path d="M2.8 9.6h3.6v4.8H2.8z" fill="#e8554e"/><path d="M6.4 9.6l9-4.8v14.4l-9-4.8z" fill="#ffc531"/><path d="M18 9a4 4 0 0 1 0 6M20.2 6.6a7.4 7.4 0 0 1 0 10.8" fill="none" stroke="#39d0ff" stroke-width="1.7"/>`,
        tag: `<path d="M3 4.6v6.6l9.6 9.6a1.6 1.6 0 0 0 2.2 0l6.4-6.4a1.6 1.6 0 0 0 0-2.2L11.6 2.6H5A2 2 0 0 0 3 4.6z" fill="#ffc531"/><circle cx="7.6" cy="7.2" r="1.7" fill="#2a3552"/>`,
        moon: `<path d="M20 14.6A8.6 8.6 0 1 1 9.4 4a7 7 0 0 0 10.6 10.6z" fill="#ffd23f"/><circle cx="9" cy="14" r="1.2" fill="#e8b51a" stroke="none"/><circle cx="12.5" cy="17.4" r=".8" fill="#e8b51a" stroke="none"/>`,
        plug: `${thick('M9.4 8V2.8M14.6 8V2.8', '#c5cfdd', 1.8)}<path d="M6.8 7.6h10.4v4.2a5.2 5.2 0 0 1-10.4 0z" fill="#dfe6ee"/>${thick('M12 17v5', '#556', 1.6)}`,
        shuffle: `${sq('#5a8dee')}<path d="M5.6 8.2h2.6c3.4 0 4.8 7.6 8.2 7.6h1.6M5.6 15.8h2.6c3.4 0 4.8-7.6 8.2-7.6h1.6M16.6 6l2.2 2.2-2.2 2.2M16.6 13.6l2.2 2.2-2.2 2.2" ${W} stroke-width="1.9"/>`,
        rotate: `${sq('#5a8dee')}<path d="M17 9.2a5.6 5.6 0 1 0 .6 4.6M17.6 5.4v4h-4" ${W}/>`,
        repeat: `${sq('#5a8dee')}<path d="M6 11V9.8a2 2 0 0 1 2-2h9.4M15 5.2l2.6 2.6L15 10.4M18 13v1.2a2 2 0 0 1-2 2H6.6M9 18.8l-2.6-2.6L9 13.6" ${W} stroke-width="2"/>`,
        ffwd: `${sq('#5a8dee')}<path d="M5.6 7.4l6.2 4.6-6.2 4.6zM12 7.4l6.2 4.6-6.2 4.6z" fill="#fff" stroke="none"/>`,
        wave: `<path d="M2 14.6c2.5 0 3-3 5.5-3s3 3 5.5 3 3-3 5.5-3c1.4 0 2.4 1.2 3.5 1.8v8.2H2z" fill="#3fa9ff"/><path d="M2.6 10.6C5.2 10 6 4.8 10.4 4.8c3 0 4.4 2 4.2 4.2-2-1.2-4.2-.2-4.4 2" fill="#a3dcff"/>`,
        laptop: `<rect x="4" y="4.4" width="16" height="11.4" rx="1.6" fill="#3d4b7a"/><rect x="6" y="6.4" width="12" height="7.4" fill="#7fd0ff" stroke="none"/><path d="M1.8 17.6h20.4l-1.6 2.6H3.4z" fill="#a9bad0"/>`,
        monitor: `<path d="M10 16.4l-1.2 4.2h6.4L14 16.4" fill="#a9bad0"/><rect x="2.4" y="3.4" width="19.2" height="13.2" rx="1.6" fill="#3d4b7a"/><rect x="4.4" y="5.4" width="15.2" height="9.2" fill="#7fd0ff" stroke="none"/>${thick('M7 21h10', '#a9bad0', 1.6)}`,
        ghost: `<path d="M5 11a7 7 0 0 1 14 0v10.2l-2.3-1.8-2.4 1.8-2.3-1.8-2.3 1.8-2.4-1.8L5 21.2z" fill="#f2f4f8"/><ellipse cx="9.6" cy="11" rx="1.4" ry="1.9" fill="#2a3552" stroke="none"/><ellipse cx="14.4" cy="11" rx="1.4" ry="1.9" fill="#2a3552" stroke="none"/>`,
        keyboard: `<rect x="1.8" y="6" width="20.4" height="12.4" rx="2.2" fill="#dfe6ee"/><g fill="#6c7a92" stroke="none">${[4.2, 7.6, 11, 14.4, 17.8].map(x => `<rect x="${x}" y="8.6" width="2.2" height="2"/><rect x="${x}" y="11.6" width="2.2" height="2"/>`).join('')}<rect x="7" y="14.8" width="10" height="1.8" rx=".5"/></g>`,
        signal: `<rect x="3.6" y="15" width="3.2" height="5.6" rx=".6" fill="#4cd07d"/><rect x="8.4" y="11" width="3.2" height="9.6" rx=".6" fill="#4cd07d"/><rect x="13.2" y="7" width="3.2" height="13.6" rx=".6" fill="#4cd07d"/><rect x="18" y="3" width="3.2" height="17.6" rx=".6" fill="#4cd07d"/>`,
        sakura: `${petals(5, 3.2, 4.4, 6.6, '#ffb3d1')}<circle cx="12" cy="12" r="2.2" fill="#ff5a8a"/>`,
        sunflower: `${petals(12, 1.8, 3.6, 5.2, '#ffd23f')}<circle cx="12" cy="12" r="4.4" fill="#8a5a2b"/><g fill="#5c3a19" stroke="none"><circle cx="10.6" cy="11" r=".7"/><circle cx="13.2" cy="11.6" r=".7"/><circle cx="11.6" cy="13.4" r=".7"/></g>`,
        maple: `<path d="M12 2l1.8 4 3-1.2-.6 3.6 4.3-.4-2.3 3.4L21 13l-4 1 .8 3.5-4-1.8V22h-1.6v-6.3l-4 1.8.8-3.5-4-1 2.8-1.6L3.5 8l4.3.4-.6-3.6 3 1.2z" fill="#ff6a2e"/><path d="M12 7.5v8M12 12l3-2.5M12 12l-3-2.5" fill="none" stroke="#ffc38a" stroke-width="1"/>`,
        snowman: `<circle cx="12" cy="16.4" r="5.6" fill="#fff"/><circle cx="12" cy="8.4" r="3.8" fill="#fff"/><path d="M9.4 5.6V2h5.2v3.6z" fill="#3d4b7a"/>${thick('M7.8 5.6h8.4', '#3d4b7a', 1.6)}<g fill="#2a3552" stroke="none"><circle cx="10.7" cy="8" r=".7"/><circle cx="13.3" cy="8" r=".7"/><circle cx="12" cy="15" r=".8"/><circle cx="12" cy="17.8" r=".8"/></g><path d="M12 9.2l2.6.9-2.6.6z" fill="#ff7a2e" stroke="none"/><path d="M8.6 11.8h6.8" stroke="#e8554e" stroke-width="1.8"/>`,
        muscle: `<path d="M3.6 20.4c-.4-4.4 1-8 3.4-10.4L9 5.2c.6-1.6 3.4-1.6 3.8.2l.4 1.8-2.2 1.2.6 2.4c3-2.2 7.4-1.6 8.8 1.6 1.4 3.4-.6 8-5.4 8z" fill="#ffc89a"/><path d="M12 15.6c1.4-1.6 3.6-1.8 5-.6" fill="none" stroke-width="1.2"/>`,
        handshake: `<path d="M1.8 8.4h5.4l5 4-3 3.2H5.6l-3.8-3.6z" fill="#ffc89a"/><path d="M22.2 8.4h-5.4l-5.4 4.2 3.6 3.8a1.6 1.6 0 0 0 2.2 0l5-4.4z" fill="#f0a96a"/><path d="M9.4 13.6l2.2 2.2M11 12l2.4 2.4" fill="none" stroke-width="1.1"/>`,
        unicorn: `<path d="M8 21.4v-5c-2-1-3.6-3-3-5.6L7 6l3-1.6 2 1.6 5 1 3 3-1 2-3-.6-2 2.6v7.4z" fill="#fff"/><path d="M10.4 4.6L14 1l-1.6 4.6z" fill="#ffc531"/><path d="M7 6.2c-1.6 2-2 5-1 7.4M9 5.4c-.8 2-.6 4 .4 5.6" fill="none" stroke="#ff5ab4" stroke-width="2"/><circle cx="14" cy="8.6" r=".9" fill="#2a3552" stroke="none"/>`,
        acorn: `${thick('M12 5.6V2.8', '#8a5a2b', 1.6)}<path d="M6 10h12c0 6-3 10.5-6 11.6C9 20.5 6 16 6 10z" fill="#c98a45"/><path d="M4.8 10.4a7.2 5.2 0 0 1 14.4 0z" fill="#8a5a2b"/>`,
        trident: `${thick('M12 22V9', '#ffc531', 1.8)}<path d="M4.8 4c0 4.2 2 6.2 7.2 6.2s7.2-2 7.2-6.2l-2.2 1.6c0 2-2 3-5 3s-5-1-5-3z" fill="#ffc531"/><path d="M12 1.8l1.6 3.4h-3.2zM4.8 4l-.8-2.2 2.6.9zM19.2 4l.8-2.2-2.6.9z" fill="#ffc531" stroke-width="1"/>`,
        crane: `<rect x="2.6" y="19.8" width="9" height="2.4" rx=".6" fill="#6c7a92"/><rect x="5.6" y="4" width="3.4" height="16" fill="#ffc531"/><path d="M5.6 7l3.4 3M9 10l-3.4 3M5.6 13l3.4 3" stroke-width="1"/><rect x="2.6" y="3.4" width="19" height="2.8" fill="#ffc531"/>${thick('M18.6 6.2v5M18.6 11.2a1.6 1.6 0 1 1-1.6 1.6', '#c5cfdd', 1.3)}`,
        tree: `<rect x="10.5" y="14.4" width="3" height="7.4" fill="#8a5a2b"/><path d="M12 2.6a6 6 0 0 1 5.8 4.6A4.4 4.4 0 0 1 17 16H7a4.4 4.4 0 0 1-.8-8.8A6 6 0 0 1 12 2.6z" fill="#4cb84a"/><path d="M8.6 8.6a3.6 3.6 0 0 1 2.6-2.8" fill="none" stroke="#a5e89a" stroke-width="1.3"/>`,
        sun: `<g stroke="#ffb02e" stroke-width="2.2">${[0, 45, 90, 135, 180, 225, 270, 315].map(a => `<path d="M12 1.6v3" transform="rotate(${a} 12 12)"/>`).join('')}</g><circle cx="12" cy="12" r="5" fill="#ffd23f"/>`,
        antenna: `<path d="M4.4 8.8a8 8 0 0 0 10.8 10.8z" fill="#dfe6ee"/>${thick('M9.8 14.2l5-5', '#c5cfdd', 1.4)}<circle cx="15.2" cy="8.8" r="1.4" fill="#ff5a6e"/><path d="M15.6 3.6a5 5 0 0 1 4.8 4.8M15.6 6.2a2.4 2.4 0 0 1 2.2 2.2" fill="none" stroke="#39d0ff" stroke-width="1.6"/>${thick('M6.4 21.4h7.2', '#c5cfdd', 1.6)}`,
        coffee: `<path d="M8.4 2.8c-1 1.6 1 2.2 0 4.2M12.4 2.8c-1 1.6 1 2.2 0 4.2" fill="none" stroke="#9fb3c8" stroke-width="1.5"/>${thick('M17 10.4h1.6a2.6 2.6 0 0 1 0 5.2H16.4', '#fff', 1.5)}<path d="M4 9h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z" fill="#fff"/><rect x="4.6" y="9.6" width="11.8" height="1.8" fill="#8a5a2b" stroke="none"/>${thick('M2.8 21.2h16.4', '#c6d2e3', 1.6)}`,
        gift: `<path d="M12 7c-2-4-6.2-4-5.6-1.5S10 7 12 7zM12 7c2-4 6.2-4 5.6-1.5S14 7 12 7z" fill="#ffd23f"/><rect x="4" y="10.4" width="16" height="11" rx="1" fill="#e8554e"/><rect x="3" y="7" width="18" height="4" rx="1" fill="#ff7b7b"/><rect x="10.5" y="7" width="3" height="14.4" fill="#ffd23f"/>`,
        lantern: `${thick('M12 1.2v2.4M12 21.2v1.8', '#ffc531', 1.4)}<ellipse cx="12" cy="12.4" rx="7.2" ry="7.6" fill="#e8554e"/><path d="M12 5v14.8M8 5.8c-2 4-2 9.2 0 13.2M16 5.8c2 4 2 9.2 0 13.2" fill="none" stroke="#ffb3a6" stroke-width="1"/><rect x="8.4" y="3.4" width="7.2" height="2.4" rx=".6" fill="#2a3552"/><rect x="8.4" y="19" width="7.2" height="2.4" rx=".6" fill="#2a3552"/>`,
        bubbles: `<circle cx="9" cy="13.6" r="5.8" fill="#bfe9ff"/><circle cx="16.8" cy="7" r="3.8" fill="#d8f2ff"/><circle cx="17.6" cy="17.4" r="2.6" fill="#d8f2ff"/><path d="M6 12.4a3.2 3.2 0 0 1 2.4-2.6M15.2 5.6a1.8 1.8 0 0 1 1.4-1" fill="none" stroke="#fff" stroke-width="1.3"/>`,
        speaker: `<path d="M3 9.4h4l5.2-4.6v14.4L7 14.6H3z" fill="#dfe6ee"/><path d="M15 9a4 4 0 0 1 0 6M17.6 6.4a7.6 7.6 0 0 1 0 11.2" fill="none" stroke="#39d0ff" stroke-width="1.8"/>`,
        camera: `<path d="M8 7l1.5-2.6h5L16 7" fill="#3d4b7a"/><rect x="2.4" y="7" width="19.2" height="13.4" rx="2.6" fill="#3d4b7a"/><circle cx="12" cy="13.6" r="4.4" fill="#7fd0ff"/><circle cx="12" cy="13.6" r="2" fill="#2a3552" stroke="none"/><rect x="16.8" y="8.8" width="2.6" height="1.6" rx=".4" fill="#ffd23f" stroke="none"/>`,
        palette: `<path d="M12 3a9 9 0 0 0 0 18c1.5 0 2-1 2-2s-1-1.5-1-2.5 1-1.5 2-1.5h2.5A4.5 4.5 0 0 0 21 10.5C21 6.4 17 3 12 3z" fill="#ffe1a8"/><g stroke="none"><circle cx="7.4" cy="11" r="1.7" fill="#e8554e"/><circle cx="9.6" cy="7" r="1.7" fill="#ffc531"/><circle cx="14.4" cy="6.6" r="1.7" fill="#4cd07d"/><circle cx="17.6" cy="10" r="1.7" fill="#3a8dff"/></g>`,
        picture: `<rect x="2.4" y="4" width="19.2" height="16" rx="1.6" fill="#c98a45"/><rect x="5" y="6.6" width="14" height="10.8" fill="#8fd3ff" stroke="none"/><path d="M5 17.4l4.5-6 3 4 2-2.5 4.5 4.5z" fill="#4cb84a" stroke="none"/><circle cx="15.6" cy="9.6" r="1.5" fill="#ffd23f" stroke="none"/>`,
        burger: `<path d="M3.4 11a8.6 6 0 0 1 17.2 0z" fill="#f0a84a"/><path d="M3 12.4h18l-1.5 1.6-1.5-1-1.5 1-1.5-1-1.5 1-1.5-1-1.5 1-1.5-1-1.5 1-1.5-1-1.5 1z" fill="#6fd14f" stroke-width="1"/><rect x="3.4" y="14.2" width="17.2" height="3" rx="1.5" fill="#7a3e1a"/><path d="M3.4 18.2h17.2v1.4a1.6 1.6 0 0 1-1.6 1.6H5a1.6 1.6 0 0 1-1.6-1.6z" fill="#f0a84a"/><g fill="#fff3d6" stroke="none"><circle cx="9" cy="8" r=".6"/><circle cx="12.5" cy="7" r=".6"/><circle cx="15.5" cy="8.4" r=".6"/></g>`,
        volcano: `<path d="M10 8.8L8 4.6M12 8.4V2.8M14 8.8l2-4.2" stroke="#ff7a2e" stroke-width="2"/><path d="M1.8 21.4l6.6-11.4h7.2l6.6 11.4z" fill="#8a5a2b"/><path d="M8.4 10h7.2l-1.4 3-2.2-1.2-2.2 1.2z" fill="#ff7a2e"/>`,
        snow: thick('M12 2v20M3.4 7l17.2 10M3.4 17L20.6 7M9.6 3.6L12 6l2.4-2.4M9.6 20.4L12 18l2.4 2.4', '#8fd3ff', 1.8),
        pencil: `<path d="M4 20l1-4.6L16.4 4a2 2 0 0 1 2.8 0l.8.8a2 2 0 0 1 0 2.8L8.6 19z" fill="#ffc531"/><path d="M4 20l1-4.6 3.6 3.6z" fill="#ffe1a8"/><path d="M15 5.4l3.6 3.6 1.4-1.4a2 2 0 0 0 0-2.8l-.8-.8a2 2 0 0 0-2.8 0z" fill="#ff8fa8"/>`,
        pawn: `<circle cx="12" cy="6.4" r="3.3" fill="#f2f4f8"/><path d="M9.4 10h5.2l-1 2.6c1 2 2.2 4 3.2 6H7.2c1-2 2.2-4 3.2-6z" fill="#f2f4f8"/><rect x="5.4" y="18.4" width="13.2" height="3.2" rx="1" fill="#f2f4f8"/>`,
        shogi: `<path d="M12 2.4l6.6 3 2 15.8H3.4l2-15.8z" fill="#f2d39a"/><path d="M12 6.4v11M8.6 9.6h6.8M9 13.4h6M8 17h8" fill="none" stroke="#7a4a1a" stroke-width="1.4"/>`,
        grid: `${sq('#6c7a92')}<path d="M9 5v14M15 5v14M5 9h14M5 15h14" ${W} stroke-width="1.6"/>`,
        truck: `<rect x="1.8" y="6" width="12" height="10" rx="1" fill="#3a8dff"/><path d="M13.8 9h4.4l3.6 3.8V16h-8z" fill="#ffc531"/><circle cx="6.4" cy="17.6" r="2.2" fill="#2a3552"/><circle cx="17.2" cy="17.6" r="2.2" fill="#2a3552"/>`,
        comet: `<path d="M3 21L13 11" stroke="#8fd3ff" stroke-width="2.4"/><path d="M5.5 21.5L14 13M2.5 18.5L11 10" stroke="#c8b8ff" stroke-width="1.4"/><g transform="translate(5.6 -2.4) scale(.78)"><polygon points="${STAR}" fill="#ffd94a"/></g>`,
        gem: `<path d="M7 3.5h10l4.5 5.5L12 21 2.5 9z" fill="#5ad2ff"/><path d="M2.5 9h19M7 3.5L9.5 9 12 21M17 3.5L14.5 9 12 21M9.5 9L12 3.5 14.5 9" fill="none" stroke="#1d6fa3" stroke-width="1"/><path d="M5.2 8.4L7.6 5.2" stroke="#e8fbff" stroke-width="1.3"/>`,
        no: `<circle cx="12" cy="12" r="9.2" fill="#e8554e"/><rect x="6" y="10.4" width="12" height="3.2" rx="1" fill="#fff" stroke="none"/>`,
        tools: `<path d="M14.5 3.5a4 4 0 0 0-4.8 5.3L3.6 14.9a1.8 1.8 0 0 0 2.5 2.5l6.1-6.1a4 4 0 0 0 5.3-4.8l-2.4 2.4-2.3-.6-.6-2.3z" fill="#c5cfdd"/><path d="M13.6 14.2l2-2 5.6 5.6a1.4 1.4 0 0 1-2 2z" fill="#e8554e"/><path d="M9.2 15.5l-3.8-3.8 1.6-1.6 3.8 3.8z" fill="#ffc531" stroke-width="1"/>`,
        trash: `<path d="M5.5 7h13l-1.2 13.2a1.6 1.6 0 0 1-1.6 1.4H8.3a1.6 1.6 0 0 1-1.6-1.4z" fill="#9fb3c8"/><rect x="3.5" y="4.4" width="17" height="2.8" rx="1" fill="#c5cfdd"/><path d="M9.5 4.4V2.6h5v1.8" fill="none" stroke-width="1.4"/><path d="M9.8 10v8M14.2 10v8" stroke="#5f6f88" stroke-width="1.3"/>`,
        clover: `<path d="M12 12.5c1.2 3.2 1.4 6.2.6 9.2" stroke="#2f7a3a" stroke-width="1.6" fill="none" stroke-linecap="round"/><g fill="#3fb85a"><path d="M12 11.6C9.6 11 7.4 9.6 7.6 7.2c.2-1.8 2.4-2.6 3.6-1.2.4-1.8 3-2 3.8-.2.8 2-1 4.4-3 5.8z"/><path d="M12.4 12c.6-2.4 2-4.6 4.4-4.4 1.8.2 2.6 2.4 1.2 3.6 1.8.4 2 3 .2 3.8-2 .8-4.4-1-5.8-3z"/><path d="M12 12.4c2.4.6 4.6 2 4.4 4.4-.2 1.8-2.4 2.6-3.6 1.2-.4 1.8-3 2-3.8.2-.8-2 1-4.4 3-5.8z" transform="rotate(0)"/><path d="M11.6 12c-.6 2.4-2 4.6-4.4 4.4-1.8-.2-2.6-2.4-1.2-3.6-1.8-.4-2-3-.2-3.8 2-.8 4.4 1 5.8 3z"/></g><circle cx="12" cy="12" r="1.3" fill="#8ee66a"/>`,
        pine: `<rect x="10.6" y="17.6" width="2.8" height="4.2" fill="#8a5a2b"/><path d="M12 2l4.4 5.4h-2.2l4.6 5.4h-2.4l4.6 5.4H3l4.6-5.4H5.2l4.6-5.4H7.6z" fill="#2f9e57"/><path d="M9.6 9.6l1.4-1.6M8.2 14.6l1.6-1.8" stroke="#8ee66a" stroke-width="1.2"/>`,
        disk: `<rect x="3" y="3" width="18" height="18" rx="2.4" fill="#3a7bd5"/><rect x="7" y="3" width="9.6" height="6" fill="#dfe6ee"/><rect x="6" y="12.6" width="12" height="8.4" rx="1" fill="#fff"/>`,
        // 🏕 いなむ～（2026-12-02）: 木・石・鉄・食べもの・お金・道具・寝床・武器・壁
        log: `<rect x="2.5" y="8" width="17" height="8.5" rx="2" fill="#a86b32"/><ellipse cx="19.5" cy="12.25" rx="2.6" ry="4.25" fill="#e8c07a"/><ellipse cx="19.5" cy="12.25" rx="1.2" ry="2.1" fill="none" stroke="#a86b32" stroke-width="1"/><path d="M5 11h8M7 13.8h7" stroke="#7a4a1e" stroke-width="1"/>`,
        rock: `<path d="M3 18.5l2.2-7.5L10 6.5l6 1.2 4.5 5.5-1 5.3z" fill="#9aa3b2"/><path d="M10 6.5l1.4 5-6.2-.5M11.4 11.5l8.1 1.2M11.4 11.5L9 18.5" fill="none" stroke="#6d7686" stroke-width="1"/>`,
        ingot: `<path d="M2.5 17l3-7.5h13l3 7.5z" fill="#c6d2e3"/><path d="M5.5 9.5h13l-1.8-3.2H7.3z" fill="#eef3fb"/><path d="M7 14.5h10" stroke="#8a96a8" stroke-width="1"/>`,
        apple: `<path d="M12 7.5c-2.2-1.6-7-1.2-7 4.4 0 4.5 3 8.6 5 8.6 1 0 1.3-.5 2-.5s1 .5 2 .5c2 0 5-4.1 5-8.6 0-5.6-4.8-6-7-4.4z" fill="#ff5a5a"/><path d="M12 7.5c.2-2 1-3.4 2.6-4.6" fill="none" stroke="#8a5a2b" stroke-width="1.5"/><path d="M13 5.3c1.6-1.6 4-1.4 4.6-.6-1 1.4-3 1.6-4.6.6z" fill="#6abe45"/><ellipse cx="8.6" cy="11" rx="1.3" ry="2" fill="#fff" fill-opacity=".5" stroke="none"/>`,
        coins: `<ellipse cx="12" cy="17.2" rx="7.6" ry="3.2" fill="#e0a100"/><ellipse cx="12" cy="14.2" rx="7.6" ry="3.2" fill="#ffc531"/><ellipse cx="12" cy="10.6" rx="7.6" ry="3.2" fill="#ffd94a"/><ellipse cx="12" cy="10.6" rx="3.4" ry="1.3" fill="none" stroke="#c98a00" stroke-width="1"/>`,
        hammer: `<path d="M13.2 10.8l7.4 7.4-2.4 2.4-7.4-7.4z" fill="#b07d3a"/><path d="M4 7.4l5.2-5.2 2.6 1.4 3.6 3.6-2.8 2.8-1.6-1.6-3 3z" fill="#9aa3b2"/>`,
        bed: `<rect x="2.5" y="12" width="19" height="5.5" rx="1" fill="#4a7fd6"/><rect x="2.5" y="8" width="5.5" height="4.5" rx="1.4" fill="#ffffff"/><path d="M2.5 6v14M21.5 12.5V20" stroke="${OL}" stroke-width="2.2"/><path d="M8.5 12h13" stroke="#8bbcff" stroke-width="1"/>`,
        pick: `<path d="M11 9.8l2 2-8.6 8.6-2-2z" fill="#b07d3a"/><path d="M3.5 6.5C7 3 14 2 21 6.2c-3-1-7.2-.4-9.6 1.6l-2.2-2.2C7.6 5.2 5 5.6 3.5 6.5z" fill="#c6d2e3"/><path d="M12.6 8.2l3.6 3.6c2-2.4 2.6-6.6 1.6-9.6" fill="#c6d2e3"/>`,
        bow: `<path d="M5 3c8 2 13 7 16 16" fill="none" stroke="#b07d3a" stroke-width="2.6"/><path d="M5.6 3.8L20.2 18.4" stroke="#eef3fb" stroke-width="1"/><path d="M3 21L15 9" stroke="#8a5a2b" stroke-width="1.6"/><path d="M15 9l1-3.4 1.2 1.2 1.2 1.2z" fill="#c6d2e3"/><path d="M3 21l-.6-2.6 1.6 1.6 1.6 1.6z" fill="#ff6b6b"/>`,
        dagger: `<path d="M15 3.5l5.5.1-.1 5.5-8.6 8.6-5.4-5.4z" fill="#e6ecf3"/><path d="M5 11l8 8" stroke="#ffc531" stroke-width="2.4"/><path d="M6.6 17.4l-3.4 3.4" stroke="#8a5a2b" stroke-width="2.6"/>`,
        brick: `<rect x="2.5" y="4.5" width="19" height="15" rx="1.2" fill="#c8643c"/><path d="M2.5 9.5h19M2.5 14.5h19M9 4.5v5M16 4.5v5M5.5 9.5v5M12.5 9.5v5M19 9.5v5M9 14.5v5M16 14.5v5" stroke="#8a3a1e" stroke-width="1"/>`,
        // 🏕 いなむ～ その2（2026-12-02）
        leaf: `<path d="M5 20C4 11 9 4 20 3.5 20 13 14 19 5 20z" fill="#6abe45"/><path d="M5 20L15 9" fill="none" stroke="#2f7a2a" stroke-width="1.3"/>`,
        chest: `<rect x="3" y="9" width="18" height="11" rx="1.5" fill="#b07d3a"/><path d="M3 9c0-3.5 3-5 9-5s9 1.5 9 5z" fill="#c8893c"/><rect x="10" y="9.5" width="4" height="4" rx=".8" fill="#ffd94a"/><path d="M3 13.5h18" stroke="#6b4423" stroke-width="1"/>`,
        saw: `<path d="M3 15.5L16 5l3 3.5L6 19z" fill="#c6d2e3"/><path d="M6 19l1.2-2 1.2 1 1-2 1.3 1 1-2 1.3 1" fill="none" stroke="#8a96a8" stroke-width="1"/><rect x="15.5" y="2.5" width="6" height="4" rx="1.5" transform="rotate(40 18.5 4.5)" fill="#b07d3a"/>`,
        anvil: `<path d="M4 7h14c0 2.5 2 3.5 3.5 3.5v1.5H15l-1 3h2.5V18h-11v-2.5H8l-1-3H4z" fill="#5b6372"/><rect x="5" y="18" width="14" height="3" rx=".8" fill="#3a404d"/><path d="M5 8.2h12" stroke="#9aa3b2" stroke-width="1"/>`,
        pot: `<path d="M8 4h8l-1 3c3 1.5 4.5 4 4.5 7 0 4-3 6.5-7.5 6.5S4.5 18 4.5 14c0-3 1.5-5.5 4.5-7z" fill="#c8643c"/><path d="M7 11h10" stroke="#8a3a1e" stroke-width="1"/><path d="M10 15c0-1.5 1-2.5 2-3.5 1 1 2 2 2 3.5a2 2 0 0 1-4 0z" fill="#ffb347"/>`,
        fountain: `<ellipse cx="12" cy="18.5" rx="9" ry="3" fill="#9aa3b2"/><ellipse cx="12" cy="17.6" rx="7" ry="1.8" fill="#5fd8ff" stroke="none"/><path d="M12 17V8" stroke="#9aa3b2" stroke-width="2"/><path d="M12 8c-3 0-5 2-6 5M12 8c3 0 5 2 6 5M12 8V3" fill="none" stroke="#7fe3ff" stroke-width="1.6"/>`,
        bulb: `<path d="M12 2.5a6.5 6.5 0 0 0-3.8 11.8c.8.6 1.3 1.5 1.3 2.4h5c0-.9.5-1.8 1.3-2.4A6.5 6.5 0 0 0 12 2.5z" fill="#ffe066"/><rect x="9.5" y="17" width="5" height="4" rx="1" fill="#9aa3b2"/><path d="M10 9.5c.5-1.6 1.5-2.4 3-2.6" fill="none" stroke="#fff" stroke-width="1.2"/>`,
        shop: `<path d="M3 9.5L5 4h14l2 5.5z" fill="#ff6b6b"/><path d="M3 9.5h18v1.6a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0z" fill="#fff"/><rect x="4.5" y="12" width="15" height="8.5" fill="#ffe1a8"/><rect x="10" y="14.5" width="4" height="6" fill="#8a5a2b"/>`,
        backpack: `<path d="M7 7a5 5 0 0 1 10 0v12a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2z" fill="#c8893c"/><path d="M9.5 7a2.5 2.5 0 0 1 5 0" fill="none" stroke="#6b4423" stroke-width="1.3"/><rect x="9" y="12" width="6" height="5" rx="1" fill="#e0a85a"/><path d="M9 14h6" stroke="#6b4423" stroke-width="1"/>`,
        boot: `<path d="M7 3h6v9l6 3.5c1.5.9 2 2 2 3.5H5.5L7 15z" fill="#8a5a2b"/><path d="M5 19h16v2H5z" fill="#4a2c17"/><path d="M7 7h6" stroke="#c8893c" stroke-width="1.2"/>`,
        shirt: `<path d="M8 3L3 6.5l2.5 4L7 9.5V21h10V9.5l1.5 1 2.5-4L16 3c-.5 2-2 3-4 3S8.5 5 8 3z" fill="#5fa8ff"/>`,
        thread: `<rect x="6" y="3" width="12" height="3" rx="1" fill="#b07d3a"/><rect x="6" y="18" width="12" height="3" rx="1" fill="#b07d3a"/><rect x="7.5" y="6" width="9" height="12" fill="#e8e2d0"/><path d="M7.5 8.5l9 1.5M7.5 11.5l9 1.5M7.5 14.5l9 1.5" stroke="#b8b09a" stroke-width="1"/>`,
        yarn: `<circle cx="11" cy="12" r="8" fill="#ff7ab8"/><path d="M5 9c4 1 9 6 11 10M4.5 13c4 0 8 3 9 7M8 4.5c4 2 8 7 10 12M13 4c2 2 5 5 6 8" fill="none" stroke="#c74a8a" stroke-width="1"/><path d="M18 18c2 0 3 1 3.5 2.5" fill="none" stroke="#ff7ab8" stroke-width="1.4"/>`,
        goldbar: `<path d="M2.5 17l3-7.5h13l3 7.5z" fill="#ffc531"/><path d="M5.5 9.5h13l-1.8-3.2H7.3z" fill="#ffe680"/><path d="M8 13.5h8" stroke="#c98a00" stroke-width="1"/>`,
        fang: `<path d="M6 3h12c0 7-3 13-6 18C9 16 6 10 6 3z" fill="#f6f1e4"/><path d="M9 5c0 4 1 8 3 12" fill="none" stroke="#c8c0a8" stroke-width="1"/>`,
        oreIron: `<path d="M3 18.5l2.2-7.5L10 6.5l6 1.2 4.5 5.5-1 5.3z" fill="#8d95a3"/><rect x="8" y="10" width="3" height="3" fill="#d9894a" stroke="none"/><rect x="13" y="12" width="3" height="3" fill="#d9894a" stroke="none"/><rect x="10" y="15" width="2.6" height="2.6" fill="#d9894a" stroke="none"/>`,
        oreGold: `<path d="M3 18.5l2.2-7.5L10 6.5l6 1.2 4.5 5.5-1 5.3z" fill="#8d95a3"/><rect x="8" y="10" width="3" height="3" fill="#ffd94a" stroke="none"/><rect x="13" y="12" width="3" height="3" fill="#ffd94a" stroke="none"/><rect x="10" y="15" width="2.6" height="2.6" fill="#ffd94a" stroke="none"/>`,
        plank: `<rect x="2.5" y="5" width="19" height="5.5" rx="1" fill="#e0a85a"/><rect x="2.5" y="13" width="19" height="5.5" rx="1" fill="#d08b45"/><path d="M5 7.8h6M12 15.8h7" stroke="#a86b32" stroke-width="1"/>`,
        steelbar: `<path d="M2.5 17l3-7.5h13l3 7.5z" fill="#6c8cff"/><path d="M5.5 9.5h13l-1.8-3.2H7.3z" fill="#b3c4ff"/><path d="M7 14.5h10" stroke="#3a5ad0" stroke-width="1"/>`,
        axe: `<path d="M12 7l2 2-9 12-2-2z" fill="#b07d3a"/><path d="M10.5 5.5c2-3 6.5-3.5 10-.5-1.6 4-4.6 6-8.6 5.4z" fill="#c6d2e3"/>`,
        pin: `<path d="M12 22s-7-7-7-12a7 7 0 0 1 14 0c0 5-7 12-7 12z" fill="#ff5a6e"/><circle cx="12" cy="10" r="2.6" fill="#fff"/>`,
        hand: `<path d="M7 12V5.5a1.5 1.5 0 0 1 3 0V11V3.5a1.5 1.5 0 0 1 3 0V11V4.5a1.5 1.5 0 0 1 3 0V12V7.5a1.5 1.5 0 0 1 3 0V15c0 4-3 7-7 7-3 0-5-1.5-6.5-4L3.5 13a1.5 1.5 0 0 1 2.6-1.5z" fill="#ffd6a8"/>`,
        zzz: `<path d="M4 9h6l-6 8h6M13 4h5l-5 6h5" fill="none" stroke="#8fc0ff" stroke-width="2.4"/>`,
        camp: `<path d="M12 3.5L2.5 20h19z" fill="#ffb347"/><path d="M12 3.5L8 20h8z" fill="#e07a1f"/><path d="M12 12.5L10 20h4z" fill="#3a2a1a"/><path d="M1.5 20.5h21" stroke="${OL}" stroke-width="1.6"/><path d="M12 3.5L13.6 1.4" stroke="#8a5a2b" stroke-width="1.4"/><path d="M13.6 1.4l3 1-3 1z" fill="#ff5a6e" stroke-width=".8"/>`,
        monster: `<path d="M4 19c-1-6 2-13 8-13s9 7 8 13c-1.2 1.4-2.4-.4-3.6.6-1.2 1-2.2-.8-4.4-.8s-3.2 1.8-4.4.8C6.4 18.6 5.2 20.4 4 19z" fill="#8e5bd6"/><circle cx="9.2" cy="12" r="2" fill="#fff"/><circle cx="14.8" cy="12" r="2" fill="#fff"/><circle cx="9.6" cy="12.4" r=".9" fill="${OL}" stroke="none"/><circle cx="15.2" cy="12.4" r=".9" fill="${OL}" stroke="none"/>`,
    };

    // ---------- 絵文字 → アイコン ----------
    const E = {
        '🏕': 'camp', '🌿': 'leaf', '🧰': 'chest', '🪚': 'saw', '⚒': 'anvil', '🏺': 'pot', '⛲': 'fountain', '💡': 'bulb', '🏪': 'shop', '🎒': 'backpack', '👢': 'boot', '👕': 'shirt', '🧵': 'thread', '🧶': 'yarn', '🪙': 'goldbar', '🦷': 'fang', '🟤': 'oreIron', '🔶': 'oreGold', '🟧': 'plank', '🔷': 'steelbar', '🪓': 'axe', '📍': 'pin', '✋': 'hand', '💤': 'zzz', '🪵': 'log', '🪨': 'rock', '🔩': 'ingot', '🍎': 'apple', '💰': 'coins', '🔨': 'hammer', '🛏': 'bed', '⛏': 'pick', '🏹': 'bow', '🗡': 'dagger', '🧱': 'brick', '👾': 'monster',
        '⭐': 'star', '🌟': 'stars', '✨': 'sparkle', '🏆': 'trophy', '🏅': 'medal', '🎖': 'medal', '🥇': 'medal1', '🥈': 'medal2', '🥉': 'medal3',
        '👑': 'crown', '🤖': 'robot', '🌾': 'rice', '⏱': 'timer', '⏳': 'hourglass', '⌛': 'hourglass', '⏰': 'alarm', '🕒': 'clock', '🕐': 'clock',
        '🏠': 'home', '🏡': 'home', '👤': 'user', '👥': 'users', '🚪': 'door', '💧': 'drop', '🌐': 'globe', '🌍': 'earth', '🌏': 'earth', '⚡': 'bolt',
        '⚔': 'swords', '🌱': 'sprout', '⬆': 'up', '🧪': 'flask', '🔬': 'microscope', '⚫': 'discB', '⚪': 'discW', '🟢': 'dotG', '🟡': 'dotY',
        '📖': 'book', '📚': 'book', '✅': 'check', '⚠': 'warn', '🏰': 'castle', '⚙': 'gear', '📅': 'calendar', '📆': 'calendar', '🀄': 'mahjong',
        '🎉': 'party', '🎊': 'party', '🌌': 'galaxy', '⏸': 'pause', '🔥': 'fire', '🟦': 'block', '🟫': 'soil', 'ℹ': 'info', '❔': 'question', '❓': 'question',
        '🔒': 'lock', '🔓': 'unlock', '♾': 'infinity', '🎮': 'gamepad', '🥤': 'cola', '🎰': 'slot', '🎵': 'note', '🎶': 'notes', '👀': 'eyes', '👁': 'eye',
        '🙈': 'eyeoff', '💥': 'boom', '🎓': 'cap', '🧩': 'puzzle', '☁': 'cloud', '💌': 'letter', '🃏': 'cards', '🎴': 'cards', '📱': 'phone', '📲': 'install',
        '📳': 'vibrate', '🔑': 'key', '👆': 'tap', '❤': 'heart', '💖': 'heart', '💚': 'heartG', '💔': 'heartX', '📏': 'ruler', '📐': 'ruler', '🎲': 'dice',
        '📊': 'chart', '📈': 'chart', '💬': 'chat', '🎯': 'target', '🛡': 'shield', '💀': 'skull', '☠': 'skull', '📦': 'box', '🏳': 'flagW', '🏁': 'flagC',
        '📢': 'megaphone', '📣': 'megaphone', '🏷': 'tag', '🌙': 'moon', '🔌': 'plug', '🔀': 'shuffle', '🔄': 'rotate', '🔁': 'repeat', '⏩': 'ffwd',
        '🌊': 'wave', '💻': 'laptop', '🖥': 'monitor', '👻': 'ghost', '⌨': 'keyboard', '📶': 'signal', '🌸': 'sakura', '🌻': 'sunflower', '🍁': 'maple',
        '⛄': 'snowman', '☃': 'snowman', '💪': 'muscle', '🤝': 'handshake', '🦄': 'unicorn', '🌰': 'acorn', '🔱': 'trident', '🏗': 'crane', '🌳': 'tree',
        '☀': 'sun', '📡': 'antenna', '☕': 'coffee', '🎁': 'gift', '🏮': 'lantern', '🫧': 'bubbles', '🔊': 'speaker', '📷': 'camera', '🎨': 'palette',
        '🖼': 'picture', '🍔': 'burger', '🌋': 'volcano', '❄': 'snow', '✏': 'pencil', '♟': 'pawn', '☗': 'shogi', '#️⃣': 'grid', '🚚': 'truck', '💾': 'disk', '🌠': 'comet', '💎': 'gem', '⛔': 'no', '🚫': 'no', '🛠': 'tools', '🔧': 'tools', '🗑': 'trash', '🌲': 'pine', '🍀': 'clover',
    };
    const keys = Object.keys(E).sort((a, b) => b.length - a.length).map(k => k.replace(/[*]/g, '\\$&'));
    const RE = new RegExp('(?:' + keys.join('|') + ')\\uFE0F?', 'gu');
    // アイコンのない絵文字（🕯 🗡 🧬 など）も、色を おちつかせて出す（x-ic.ic-raw・字はそのまま見える）
    const RAW_SRC = '[BSu{1F000}-BSu{1FAFF}]BSuFE0F?(?:BSu200D[BSu{1F000}-BSu{1FAFF}BSu2600-BSu27BF]BSuFE0F?)*'.replace(/BS/g, String.fromCharCode(92));
    const ALL = new RegExp(RE.source + '|' + RAW_SRC, 'gu');
    const TEST = new RegExp(ALL.source, 'u');
    const KNOWN = new RegExp('^(?:' + RE.source + ')$', 'u');
    const nameOf = s => E[s.replace(/️/g, '')] || E[s];

    // 🎨 2026-12-05: 「絵文字っぽすぎる（色とデフォルメ）」と言われたので、色をおちつかせて（あざやかさ −45%・明るさのはばをせまく・少しあたたかく）、
    //   ふちどりを細く・うすくした。絵（D）は そのままで、出すときに色だけ変える（muted）。白い光（つや）も弱く
    const HX = h => { h = h.slice(1); if (h.length === 3) h = h.replace(/./g, c => c + c); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255); };
    function tone(hex) {
        const [r, g, b] = HX(hex), mx = Math.max(r, g, b), mn = Math.min(r, g, b); let h = 0, s = 0, l = (mx + mn) / 2;
        if (mx !== mn) { const d = mx - mn; s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h /= 6; }
        s *= 0.55; l = 0.13 + l * 0.74;
        const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p2 = 2 * l - q, f = t => { t = (t + 1) % 1; return t < 1 / 6 ? p2 + (q - p2) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p2 + (q - p2) * (2 / 3 - t) * 6 : p2; };
        const out = [f(h + 1 / 3), f(h), f(h - 1 / 3)].map((v, i) => Math.round(Math.min(1, v * [1.03, 1, 0.94][i]) * 255)); // 少しあたたかく
        return '#' + out.map(v => v.toString(16).padStart(2, '0')).join('');
    }
    const MUTED = {};
    const muted = name => MUTED[name] || (MUTED[name] = (D[name] || '').replace(/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/g, c => c.toLowerCase() === OL ? c : tone(c)).replace(/fill-opacity="\.[4-9]\d*"/g, 'fill-opacity=".28"'));
    const svgOf = (name, attrs = '') => `<svg viewBox="0 0 24 24" ${attrs} stroke="${OL}" stroke-opacity=".55" stroke-width=".9" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${muted(name)}</svg>`;

    // ---------- 画面の文字 ----------
    const tpl = {};
    const PICS = {}; // 駒の絵（名前 → 画像のURL）
    const picHTML = name => `<img class="ic-pic" src="${PICS[name]}" alt="" draggable="false">`;
    function rawEl(emoji) { const s = document.createElement('x-ic'); s.className = 'ic-raw'; s.textContent = emoji; return s; }
    function iconEl(emoji) {
        if (!KNOWN.test(emoji)) return rawEl(emoji);
        const name = nameOf(emoji);
        if (!tpl[name]) {
            const s = document.createElement('x-ic');
            s.className = 'ic ic-' + name;
            s.innerHTML = (PICS[name] ? picHTML(name) : svgOf(name)) + '<x-ict></x-ict>';
            tpl[name] = s;
        }
        const el = tpl[name].cloneNode(true);
        el.lastChild.textContent = emoji; // もとの絵文字（見えない）。textContent は変わらない
        return el;
    }
    const SKIP = 'script,style,textarea,input,svg,canvas,.ic,.ic-raw,.bg-piece,.no-ic';
    const NOPIC = 'option,select,title'; // 絵を入れられない → 消す
    const STRIP = new RegExp(RE.source + ' ?', 'gu'), TEST_KNOWN = new RegExp(RE.source, 'u');
    const strip = s => s.replace(STRIP, '').replace(/^ +/, '');
    function doText(t) {
        const v = t.nodeValue;
        if (!v || !TEST.test(v)) return;
        const p = t.parentElement;
        if (!p || p.closest(SKIP)) return;
        if (p.closest(NOPIC)) { if (TEST_KNOWN.test(v)) t.nodeValue = strip(v); return; }
        const RE = ALL; RE.lastIndex = 0;
        const frag = document.createDocumentFragment();
        let last = 0, m;
        while ((m = RE.exec(v))) {
            if (m.index > last) frag.appendChild(document.createTextNode(v.slice(last, m.index)));
            frag.appendChild(iconEl(m[0]));
            last = m.index + m[0].length;
        }
        if (last < v.length) frag.appendChild(document.createTextNode(v.slice(last)));
        t.parentNode.replaceChild(frag, t);
    }
    const ATTRS = ['title', 'placeholder', 'aria-label'];
    function doAttrs(el) {
        for (const a of ATTRS) { const v = el.getAttribute && el.getAttribute(a); if (v && TEST_KNOWN.test(v)) el.setAttribute(a, strip(v).trim()); }
    }
    function scan(root) {
        if (!root) return;
        if (root.nodeType === 3) return doText(root);
        if (root.nodeType !== 1) return;
        if (root.closest && root.closest(SKIP) && !root.matches('input,textarea')) return;
        doAttrs(root);
        const texts = [];
        const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
            acceptNode: n => n.nodeType === 1 ? (n.matches(SKIP) && !n.matches('input,textarea') ? NodeFilter.FILTER_REJECT : (doAttrs(n), NodeFilter.FILTER_SKIP)) : NodeFilter.FILTER_ACCEPT,
        });
        let n; while ((n = w.nextNode())) texts.push(n);
        texts.forEach(doText);
    }
    function start() {
        // CSS の ::after などで使う
        ['letter'].forEach(n => document.documentElement.style.setProperty('--ic-' + n, `url("${img(n).src}")`));
        scan(document.body);
        if (document.title && TEST_KNOWN.test(document.title)) document.title = strip(document.title);
        new MutationObserver(list => {
            for (const r of list) {
                if (r.type === 'characterData') doText(r.target);
                else if (r.type === 'attributes') doAttrs(r.target);
                else r.addedNodes.forEach(scan);
            }
        }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
    }
    // alert / confirm / prompt も絵文字を消す
    ['alert', 'confirm', 'prompt'].forEach(f => {
        const o = window[f];
        if (typeof o === 'function') window[f] = function (msg, ...a) { return o.call(window, typeof msg === 'string' ? strip(msg) : msg, ...a); };
    });

    // ---------- キャンバス ----------
    const imgs = {};
    function img(name) {
        if (!imgs[name]) {
            const im = new Image();
            im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" ${svgOf(name).slice(5)}`);
            imgs[name] = im;
        }
        return imgs[name];
    }
    Object.keys(D).forEach(img); // 先に読みこんでおく
    const C2D = window.CanvasRenderingContext2D && CanvasRenderingContext2D.prototype;
    let rawFill = null, rawStroke = null; // アイコンにしない、もとの fillText・strokeText
    if (C2D) {
        const fill = C2D.fillText, stroke = C2D.strokeText, measure = C2D.measureText;
        rawFill = fill; rawStroke = stroke;
        // ⚡ 2026-12-06 軽く: 字の大きさ・文字と絵の 分け方・絵文字の 絵を おぼえておく（毎フレーム 同じ 字を 調べなおさない）
        const FS = new Map(), SPLIT = new Map(), RAWC = new Map();
        const sizeOf = ctx => { const f = ctx.font || ''; let v = FS.get(f); if (v === undefined) { const m = /(\d+(?:\.\d+)?)px/.exec(f); v = m ? +m[1] : 10; if (FS.size > 200) FS.clear(); FS.set(f, v); } return v; };
        const split = s => { let v = SPLIT.get(s); if (v !== undefined) return v; if (!TEST.test(s)) v = null; else { v = []; let last = 0, m; const RE = ALL; RE.lastIndex = 0; while ((m = RE.exec(s))) { if (m.index > last) v.push({ t: s.slice(last, m.index) }); v.push(KNOWN.test(m[0]) ? { e: nameOf(m[0]) } : { t: m[0], raw: true }); last = m.index + m[0].length; } if (last < s.length) v.push({ t: s.slice(last) }); } if (SPLIT.size > 2000) SPLIT.clear(); SPLIT.set(s, v); return v; };
        // アイコンのない 絵文字: 色を おちつかせた 絵を 1回だけ 作って 貼る（canvas の filter は 重い）
        const rawPic = (ctx, t, fs) => { const font = ctx.font, key = font + '|' + t; let v = RAWC.get(key); if (v) return v; const k = 2, cv = document.createElement('canvas'), x = cv.getContext('2d'); x.font = font; const w = Math.ceil(measure.call(x, t).width) + 4; cv.width = w * k; cv.height = Math.ceil(fs * 1.5) * k; x.scale(k, k); x.font = font; x.textBaseline = 'alphabetic'; x.filter = 'saturate(0.5) brightness(0.95)'; fill.call(x, t, 2, fs * 1.15); v = { cv, w, h: cv.height / k, base: fs * 1.15 }; if (RAWC.size > 300) RAWC.clear(); RAWC.set(key, v); return v; };
        // 文字と絵に分けて、並べて描く
        function draw(ctx, text, x, y, maxW, isStroke) {
            const s = String(text), sp = split(s);
            if (!sp) return isStroke ? (maxW === undefined ? stroke.call(ctx, s, x, y) : stroke.call(ctx, s, x, y, maxW)) : (maxW === undefined ? fill.call(ctx, s, x, y) : fill.call(ctx, s, x, y, maxW));
            const fs = sizeOf(ctx), isz = fs * 1.05, gap = fs * 0.06;
            const parts = sp.map(p => Object.assign({}, p));
            let total = 0;
            for (const p of parts) { p.w = p.t !== undefined ? measure.call(ctx, p.t).width : isz + gap; total += p.w; }
            const sc = maxW !== undefined && total > maxW && maxW > 0 ? maxW / total : 1;
            const al = ctx.textAlign, bl = ctx.textBaseline;
            const dir = ctx.direction === 'rtl';
            let x0 = x;
            if (al === 'center') x0 = x - total * sc / 2; else if (al === 'right' || (al === 'end' && !dir) || (al === 'start' && dir)) x0 = x - total * sc;
            const top = bl === 'top' || bl === 'hanging' ? y + fs * 0.02 : bl === 'middle' ? y - isz / 2 : bl === 'bottom' || bl === 'ideographic' ? y - isz : y - isz * 0.84;
            ctx.save();
            ctx.textAlign = 'left';
            if (sc !== 1) { ctx.translate(x0, 0); ctx.scale(sc, 1); ctx.translate(-x0, 0); }
            let cx = x0;
            for (const p of parts) {
                if (p.raw) { if (!isStroke) { const rp = rawPic(ctx, p.t, fs), by = bl === 'top' || bl === 'hanging' ? y + fs * 0.85 : bl === 'middle' ? y + fs * 0.35 : bl === 'bottom' || bl === 'ideographic' ? y - fs * 0.2 : y; ctx.drawImage(rp.cv, cx - 2, by - rp.base, rp.w, rp.h); } }
                else if (p.t !== undefined) (isStroke ? stroke : fill).call(ctx, p.t, cx, y);
                else if (!isStroke) {
                    const im = img(p.e);
                    if (im.complete && im.naturalWidth) { const r = im.naturalWidth / im.naturalHeight, w = r < 1 ? isz * r : isz, h = r > 1 ? isz / r : isz; ctx.drawImage(im, cx + gap / 2 + (isz - w) / 2, top + (isz - h) / 2, w, h); } // 麻雀の牌のような縦長の絵も、形をかえずに
                }
                cx += p.w;
            }
            ctx.restore();
        }
        C2D.fillText = function (t, x, y, w) { return draw(this, t, x, y, w, false); };
        C2D.strokeText = function (t, x, y, w) { return draw(this, t, x, y, w, true); };
    }

    if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);

    window.Icons = {
        svg: (name, cls) => svgOf(name, cls ? `class="${cls}"` : ''),
        // 🎲 アイコンを駒の絵にする（画面に出ているものも、キャンバスに描くものも）
        setPicture(name, url) {
            if (!D[name] || !url) return;
            PICS[name] = url; delete tpl[name];
            const im = new Image(); im.src = url; imgs[name] = im;
            document.querySelectorAll('x-ic.ic-' + name).forEach(el => { const f = el.firstElementChild; if (f && f.tagName !== 'X-ICT') f.outerHTML = picHTML(name); });
        },
        picture: name => PICS[name] || null,
        // 絵文字をアイコンにしないで、そのまま字で書く（チェスの駒の字を絵にするとき）
        rawText(ctx, t, x, y, isStroke) { const f = isStroke ? (rawStroke || ctx.strokeText) : (rawFill || ctx.fillText); return f.call(ctx, t, x, y); },
        of: e => nameOf(e) || null,
        has: name => !!D[name],
        names: () => Object.keys(D),
        map: () => Object.assign({}, E),
        scan,
        strip,
    };
})();
