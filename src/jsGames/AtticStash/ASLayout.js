// FILE: src/jsGames/AtticStash/ASLayout.js
/**
 * Bố cục màn chơi Attic Stash THÍCH ỨNG MỌI CỠ MÀN (logic thuần, không cc — `node tools/as/scene-test.js layout` kiểm từng
 * cỡ: 16:9, 19.5:9, 20:9, tablet 3:4 / 16:10, máy gập, vuông 1:1).
 * Hệ stage: rộng 1080 = bề ngang vùng NHÌN THẤY (K = rộng thấy / 1080), cao HH = cao thấy / K, y LÊN, gốc dưới-trái vùng thấy.
 * Toạ độ thiết kế (y XUỐNG, khung 1080 x 1920 của tools/as/gen_scene2.py) chia ba khối:
 *   - HUD (back, LEVEL, ví, thanh tiến độ): y 0..TOP (300) — neo MÉP TRÊN, thu đều u (back neo trái, ví neo phải);
 *   - khay + booster: y 1390..ANCHOR (1772) — neo MÉP DƯỚI ngay trên chỗ chừa banner R (0 khi không có banner), thu u;
 *   - CẢNH (bản 2, PHA 2): tường kho cố định SCENE (kệ 3 tầng + 2 hộc + rương / giỏ / thùng; gộp thêm hộp bao món nếu
 *     món nhô ra) phóng ĐỀU sigma (<= 1, theo bề ngang) vừa dải giữa hai khối, căn giữa dải; ngang giữ tâm 540. Phần dư
 *     trên / dưới / hai bên là NỀN NỐI DÀI (bg/shelf_01_t|b|l|r.webp, ASBoard._bgFill) — không viền màu, không kéo giãn.
 * Tiêu chí giữ CỠ THẬT (anh 20/11): biết DPI (dpu = dp mỗi px stage) thì món nhỏ nhất cần ITEM_DP (44 dp); HUD + khay giữ
 * u = 1 bất cứ khi nào cảnh còn đạt mức đó, CHỈ thu khi cảnh không đạt nổi (sàn: booster còn BTN_DP 48 dp). Tablet / máy gập
 * / vuông vì thế cảnh nhỏ hơn bề ngang (nền nối hai bên) nhưng nút + chữ đúng cỡ. Không biết DPI: món >= MIN_FRAC (11 %)
 * bề ngang thấy, u >= 0,45.
 *   var Lo = ASLayout.compute(HH, R, minSide, ext, dpu);   // ext {x0, x1, y0, y1} thiết kế; Lo.u, Lo.sigma, Lo.ox, Lo.oy ...
 */
var ASLayout = (function () {
    var TOP = 300, Y_TRAY = 1390, ANCHOR = 1772, BOT = ANCHOR - Y_TRAY;
    var MIN_FRAC = 0.11, ITEM_DP = 44, U_MIN = 0.45, BTN_DP = 48, BOOST_W = 160, PAD = 4;
    // vùng cảnh cố định của nền shelf_01 (thiết kế): mép ngoài kệ 30..1050, đỉnh món cao nhất tầng 1 ~330, đáy vách thùng 1398
    var SCENE = { x0: 28, x1: 1052, y0: 330, y1: 1400 };
    // sigma tối thiểu để nền phủ kín bề ngang: dải nối trái / phải mỗi bên 512 px ảnh = 540 thiết kế (tools/as/as2_bgext.py)
    // -> nhìn thấy tối đa 1080 + 2 x 540 = 2160 thiết kế -> sigma >= 0,5 (+ lề)
    var SIG_BG = 0.51;

    /** Hộp cảnh của màn (thiết kế) = SCENE gộp hộp bao các món (khung món đã gồm phần xoay). */
    function extent(items) {
        var e = { x0: SCENE.x0, x1: SCENE.x1, y0: SCENE.y0, y1: SCENE.y1 };
        for (var i = 0; items && i < items.length; i++) {
            var it = items[i];
            e.x0 = Math.min(e.x0, it.x - it.w * 0.5); e.x1 = Math.max(e.x1, it.x + it.w * 0.5);
            e.y0 = Math.min(e.y0, it.y - it.h * 0.5); e.y1 = Math.max(e.y1, it.y + it.h * 0.5);
        }
        return e;
    }

    /**
     * Vùng an toàn mép trên (tai thỏ / Dynamic Island) theo px STAGE: K = px cc.winSize mỗi px stage. Chỉ iOS dọc > 0
     * (GameUtils.safeTopDesign của portal, đơn vị cc.winSize); portal Android cũ chưa có hàm / Android / node harness = 0.
     */
    function safeTop(K) {
        var st = (typeof GameUtils !== 'undefined' && GameUtils.safeTopDesign) ? GameUtils.safeTopDesign() : 0;
        return st > 0 && K > 0 ? st / K : 0;
    }

    /** T = vùng an toàn mép trên (px stage, safeTop): HUD hạ xuống T, cảnh + khay xếp trong HH - T; T = 0 -> y như cũ. */
    function compute(HH, R, minSide, ext, dpu, T) {
        R = Math.max(0, R || 0);
        T = Math.max(0, T || 0);
        var uMin = dpu > 0 ? Math.max(0.3, Math.min(U_MIN, BTN_DP / (BOOST_W * dpu))) : U_MIN;
        ext = ext || SCENE;
        var y0 = ext.y0 - PAD, y1 = ext.y1 + PAD, H = Math.max(200, y1 - y0);
        var sigCap = Math.min(1, 1080 / Math.max(1, ext.x1 - ext.x0 + 2 * PAD));
        var ms = Math.max(60, minSide || 122);
        var sigT = Math.min(sigCap, Math.max(SIG_BG, dpu > 0 ? ITEM_DP / (ms * dpu) : MIN_FRAC * 1080 / ms));
        var u = Math.max(uMin, Math.min(1, (HH - T - R - H * sigT) / (TOP + BOT)));
        var band = HH - T - R - (TOP + BOT) * u;
        var sigma = Math.max(0.3, Math.min(sigCap, band / H));
        var spare = Math.max(0, band - H * sigma);
        var blockTop = T + TOP * u + spare * 0.5;                    // y XUỐNG (từ mép trên vùng thấy) của y0 thiết kế
        var ox = 540 * (1 - sigma), l = ox + (ext.x0 - PAD) * sigma, r = ox + (ext.x1 + PAD) * sigma;
        if (l < 0) ox -= l; else if (r > 1080) ox -= r - 1080;
        return {
            HH: HH, R: R, T: T, u: u, sigma: sigma, spare: spare, ext: ext,
            ox: ox, oy: HH - blockTop - (1920 - y0) * sigma,       // stage = (ox + x sigma, oy + (1920 - yd) sigma)
            hudBot: HH - T - TOP * u,                                   // y stage đáy khối HUD
            trayTop: R + BOT * u,                                   // y stage đỉnh khối khay
            sceneTop: HH - blockTop, sceneBot: HH - blockTop - H * sigma
        };
    }

    /** y stage của toạ độ thiết kế y XUỐNG trong khối HUD (neo đỉnh). */
    function yTop(L, yd) { return L.HH - (L.T || 0) - yd * L.u; }
    /** x stage trong khối HUD / khay (thu u quanh giữa). */
    function xMid(L, x) { return 540 + (x - 540) * L.u; }
    /** y stage của toạ độ thiết kế y XUỐNG trong khối khay + booster (neo đáy, trên banner). */
    function yBot(L, yd) { return L.R + (ANCHOR - yd) * L.u; }
    /** Điểm cảnh (x, yd thiết kế) -> stage. */
    function scene(L, x, yd) { return { x: L.ox + x * L.sigma, y: L.oy + (1920 - yd) * L.sigma }; }
    /** Stage -> điểm cảnh (x, yd thiết kế). */
    function unscene(L, sx, sy) { return { x: (sx - L.ox) / L.sigma, yd: 1920 - (sy - L.oy) / L.sigma }; }

    return { TOP: TOP, BOT: BOT, ANCHOR: ANCHOR, SCENE: SCENE, SIG_BG: SIG_BG, MIN_FRAC: MIN_FRAC, ITEM_DP: ITEM_DP, BTN_DP: BTN_DP,
             U_MIN: U_MIN, safeTop: safeTop, extent: extent, compute: compute, yTop: yTop, xMid: xMid, yBot: yBot, scene: scene,
             unscene: unscene };
})();
