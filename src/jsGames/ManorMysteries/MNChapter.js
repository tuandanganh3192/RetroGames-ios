// FILE: src/jsGames/ManorMysteries/MNChapter.js
/**
 * Giữ chân S5: [7] màn CÁC CHƯƠNG = bản đồ journey cuộn dọc liền mạch (mockup A, anh chọn 03/12: vườn dinh thự, đường S xu vàng,
 * 15 toà chương dọc đường, Hale cạnh toà đang chơi, nút TIẾP TỤC) + lời dẫn Hale đầu chương (trang sổ PA2).
 *
 *   MNChapter.map(owner);  MNChapter.story(owner, c, onDone);  MNChapter.autoStory(owner)
 */
var MNChapter = (function () {
    var C = MNArt.C, KS = 1080 / 565;
    var NAVY = cc.color(22, 30, 56), IVORY = cc.color(253, 249, 238);
    var DARK = cc.color(26, 28, 40);      // toà chưa mở = bóng tối (nhân màu, giữ alpha)

    function lab(str, capPx, col, o) {
        o = o || {};
        return MNArt.label(str, capPx * KS / (o.font === 'round' ? 0.71 : 0.74), col, { font: o.font || 'black', outline: o.outline, w: o.w, align: o.align });
    }
    /** Popup toàn màn: hộp ở gốc màn, không phóng / thu khi mở - đóng (mờ dần). */
    function fullPop(owner, dim) {
        var p = new MNUi.Pop(owner, owner.W, owner.H, { panel: false, dim: dim });
        p.box.setPosition(0, 0);
        p.fit = 1;
        p.box.setScale(1);
        p.box.setCascadeOpacityEnabled(true);
        // không khung vàng quanh màn (anh 02/12, như sảnh)
        p.open = function () {
            owner.pops.push(p);
            p.dim.runAction(cc.fadeTo(0.2, p.dimTo));
            p.box.setOpacity(0);
            p.box.runAction(cc.fadeIn(0.22));
            MNSound.play('popup');
            return p;
        };
        p.closeFx = function (after) {
            if (p.closed || p._closing) return;
            p._closing = true;
            p.box.runAction(cc.fadeOut(0.18));
            p.dim.runAction(cc.fadeOut(0.2));
            p.layer.runAction(cc.sequence(cc.delayTime(0.21), cc.callFunc(function () { p.close(); if (after) after(); })));
        };
        return p;
    }
    function chName(c) { return MNText.T.chName[(c - 1) % MNText.T.chName.length]; }
    function art(c) { return 'g_b' + (((c - 1) % 15) + 1); }
    /**
     * Thời tiết theo khu (anh 09/12 "mấy chương đầu gió thổi nhẹ, lá bay, chương sau mưa nhẹ, nặng hạt... tự suy nghĩ"): lớp màn hình
     * (z 25: trên bản đồ, dưới dải lá / hoa cố định 30) - hạt Codex g_fx_* (manor-art/jmap4/fx). Cường độ mỗi loại theo khu đang ở
     * GIỮA MÀN (zc liên tục: khu z = zc trong [z, z+1)), đổi êm khi cuộn:
     *   khu 1-2 cánh hồng + lá xanh bay theo gió (lật mặt) | 3-4 lá phong đỏ | 4-5 lá khô | 4-7 sương trôi | 5-6 ma trơi | mưa: lất phất
     *   từ khu 5, vừa ở 6, nặng hạt 7-8 | chớp lóe kép từ khu 7 (lớp trắng z 35, dưới HUD).
     * Hạt dùng lại (pool), mỗi loại có trần số lượng; hạt ra khỏi màn thì thu về.
     */
    var WX = {
        // [ảnh, trần số hạt, cỡ min, cỡ max (đv)], trap = [a, b, c, d] (0 ngoài a..d, 1 trong b..c)
        petal: { img: 'g_fx_petal', max: 9, s0: 34, s1: 50, trap: [-9, -9, 2.2, 3.0] },
        leaf: { img: 'g_fx_leaf', max: 7, s0: 40, s1: 58, trap: [-9, -9, 2.6, 3.4] },
        maple: { img: 'g_fx_maple', max: 10, s0: 44, s1: 64, trap: [2.4, 3.0, 4.4, 5.0] },
        dry: { img: 'g_fx_dry', max: 7, s0: 40, s1: 58, trap: [3.6, 4.2, 5.4, 6.0] },
        wisp: { img: 'g_fx_wisp', max: 8, s0: 46, s1: 80, trap: [4.8, 5.2, 6.8, 7.4] },
        FOG: [4.0, 4.6, 7.4, 8.0],
        RAIN: [[5.2, 0], [6.0, 0.25], [7.0, 0.55], [8.0, 1.0]],      // (zc, cường độ) nội suy
        RAIN_MAX: 140,
        BOLT: [[6.6, 0], [8.0, 1.0]]
    };
    function wxTrap(x, t) {
        if (x <= t[0] || x >= t[3]) return 0;
        if (x < t[1]) return (x - t[0]) / (t[1] - t[0]);
        if (x > t[2]) return (t[3] - x) / (t[3] - t[2]);
        return 1;
    }
    function wxLerp(x, tb) {
        if (x <= tb[0][0]) return tb[0][1];
        for (var i = 1; i < tb.length; i++) if (x <= tb[i][0]) return tb[i - 1][1] + (tb[i][1] - tb[i - 1][1]) * (x - tb[i - 1][0]) / (tb[i][0] - tb[i - 1][0]);
        return tb[tb.length - 1][1];
    }
    function weatherFx(box, W, H, s, zcOf) {
        var root = new cc.Node();
        box.addChild(root, 25);
        var R = Math.random, t = 0, kinds = ['petal', 'leaf', 'maple', 'dry', 'wisp'], pools = {}, rain = [], fogs = [], flash = null, nextBolt = 4;
        if (!MNArt.has('g_fx_leaf')) return root;                        // gói cũ chưa có hạt
        kinds.forEach(function (k) { pools[k] = []; });
        var glow = typeof cc.ONE !== 'undefined' && typeof cc.SRC_ALPHA !== 'undefined';
        function make(name) {
            var sp = MNArt.sprite(name);
            root.addChild(sp);
            sp.setVisible(false);
            return sp;
        }
        function spawnFlake(k, q) {
            var c = WX[k], sz = (c.s0 + (c.s1 - c.s0) * R()) * s, cs = q.sp.getContentSize();
            q.k0 = sz / Math.max(cs.width, cs.height);
            q.sp.setScale(q.k0);
            if (k === 'wisp') {
                q.x = W * (0.05 + 0.9 * R()); q.y = H * (0.18 + 0.64 * R());
                q.vx = (R() - 0.5) * 40 * s; q.vy = (R() - 0.3) * 30 * s; q.life = 4 + 4 * R(); q.age = 0;
                q.ph = R() * 6.28;
            } else {
                if (R() < 0.6) { q.x = W * (-0.1 + R()); q.y = H + 40 * s; } else { q.x = -40 * s; q.y = H * (0.3 + 0.7 * R()); }
                q.vx = (55 + 75 * R()) * s; q.vy = -(55 + 70 * R()) * s;
                q.sw = (18 + 30 * R()) * s; q.sf = 1.2 + 1.6 * R(); q.ph = R() * 6.28;
                q.rs = (R() < 0.5 ? -1 : 1) * (40 + 110 * R()); q.rot = R() * 360; q.ff = 1.5 + 2.5 * R();
            }
            q.on = true; q.sp.setVisible(true);
        }
        function stepFlakes(k, w, dt) {
            var c = WX[k], P = pools[k], want = Math.round(c.max * w), act = 0, i, q;
            for (i = 0; i < P.length; i++) if (P[i].on) act++;
            if (act < want && (!P.cool || P.cool <= 0)) {                // mỗi 0,25 s thêm 1 hạt cho đều, không ồ ạt
                for (i = 0; i < P.length && P[i].on; i++);
                if (i === P.length) P.push({ sp: make(c.img), on: false });
                spawnFlake(k, P[i]);
                if (k === 'wisp' && glow && P[i].sp.setBlendFunc) P[i].sp.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
                P.cool = 0.25;
            }
            P.cool = (P.cool || 0) - dt;
            for (i = 0; i < P.length; i++) {
                q = P[i];
                if (!q.on) continue;
                if (k === 'wisp') {
                    q.age += dt; q.x += q.vx * dt + Math.sin(t * 0.9 + q.ph) * 14 * s * dt; q.y += q.vy * dt + Math.cos(t * 0.7 + q.ph) * 10 * s * dt;
                    var fa = Math.min(1, q.age / 1.2, (q.life - q.age) / 1.2) * (0.6 + 0.4 * Math.sin(t * 3 + q.ph));
                    q.sp.setOpacity(Math.max(0, Math.round(230 * fa * Math.min(1, w * 1.4))));
                    q.sp.setPosition(q.x, q.y);
                    if (q.age >= q.life || act > want + 1 || q.y < -80 * s || q.y > H + 80 * s) { q.on = false; q.sp.setVisible(false); act--; }
                    continue;
                }
                q.x += (q.vx + Math.cos(t * q.sf + q.ph) * q.sw) * dt; q.y += q.vy * dt; q.rot += q.rs * dt;
                q.sp.setPosition(q.x, q.y); q.sp.setRotation(q.rot);
                q.sp.setScaleX(q.k0 * Math.max(0.25, Math.abs(Math.cos(t * q.ff + q.ph))));   // lật mặt khi bay
                q.sp.setOpacity(Math.round(255 * Math.min(1, w * 1.5)));
                if (q.y < -60 * s || q.y > H + 260 * s || q.x > W + 60 * s) { q.on = false; q.sp.setVisible(false); act--; }
            }
        }
        function stepRain(w, dt) {
            var want = Math.round(WX.RAIN_MAX * w), act = 0, i, q, add = 0;
            for (i = 0; i < rain.length; i++) if (rain[i].on) act++;
            for (i = 0; i < rain.length && act < want && add < 8; i++) {
                if (rain[i].on) continue;
                newDrop(rain[i]); act++; add++;
            }
            while (act < want && add < 8) { q = { sp: make('g_fx_rain'), on: false }; rain.push(q); newDrop(q); act++; add++; }
            for (i = 0; i < rain.length; i++) {
                q = rain[i];
                if (!q.on) continue;
                q.x += q.vx * dt; q.y += q.vy * dt;
                q.sp.setPosition(q.x, q.y);
                if (q.y < -80 * s || q.y > H + 400 * s) { if (act > want) { q.on = false; q.sp.setVisible(false); act--; } else newDrop(q, q.y < 0); }
            }
            function newDrop(d, top) {
                var sp = d.sp, L = (95 + 70 * R()) * s * (0.8 + 0.4 * w);
                d.x = -200 * s + R() * (W + 300 * s); d.y = top ? H + R() * 120 * s : R() * (H + 120 * s);
                d.vy = -(1400 + 600 * R()) * s * (0.85 + 0.3 * w); d.vx = 0.16 * -d.vy;
                sp.setScaleY(L / sp.getContentSize().height); sp.setScaleX((1.1 + 0.7 * R()) * s);
                sp.setRotation(-Math.atan(d.vx / -d.vy) * 180 / Math.PI);
                sp.setOpacity(Math.round((120 + 100 * R()) * (0.6 + 0.4 * w)));
                d.on = true; sp.setVisible(true);
            }
        }
        if (MNArt.has('g_fog')) {
            for (var fi = 0; fi < 3; fi++) {
                var fg = MNArt.sprite('g_fog', W * 1.7);
                fg.setPosition(W * (0.2 + 0.4 * fi), H * (0.25 + 0.25 * fi)); fg.setOpacity(0);
                root.addChild(fg); fogs.push({ sp: fg, vx: (10 + 8 * fi) * s * (fi % 2 ? -1 : 1) });
            }
        }
        if (typeof cc.LayerColor === 'function') {
            flash = new cc.LayerColor(cc.color(235, 240, 255, 255), W, H);
            flash.setOpacity(0); box.addChild(flash, 35);
        }
        var bolt = 0;
        var U = cc.Node.extend({ update: function (dt) {
            dt = Math.min(dt, 0.05); t += dt;
            var zc = zcOf();
            for (var i = 0; i < kinds.length; i++) stepFlakes(kinds[i], wxTrap(zc, WX[kinds[i]].trap), dt);
            stepRain(wxLerp(zc, WX.RAIN), dt);
            var fw = wxTrap(zc, WX.FOG);
            for (i = 0; i < fogs.length; i++) {
                var f = fogs[i], x = f.sp.getPositionX() + f.vx * dt, hw = W * 0.85;
                if (x > W + hw) x = -hw; else if (x < -hw) x = W + hw;
                f.sp.setPositionX(x); f.sp.setOpacity(Math.round(80 * fw));
            }
            // chớp: lóe kép (sáng - tắt - sáng - tắt dần) mỗi 4..11 s (khu cao chớp dày hơn)
            var bw = wxLerp(zc, WX.BOLT);
            if (flash) {
                if (bolt > 0) {
                    bolt += dt;
                    var o = bolt < 0.06 ? 150 : bolt < 0.14 ? 15 : bolt < 0.2 ? 115 : Math.max(0, 115 * (1 - (bolt - 0.2) / 0.45));
                    flash.setOpacity(Math.round(o * Math.min(1, bw * 1.3)));
                    if (bolt > 0.65) { bolt = 0; flash.setOpacity(0); }
                } else if (bw > 0.05) {
                    nextBolt -= dt;
                    if (nextBolt <= 0) { bolt = 0.0001; nextBolt = (4 + 7 * R()) / (0.5 + bw); }
                }
            }
        } });
        var u = new U(); root.addChild(u); u.scheduleUpdate();
        // anh 10/12 "lá, hạt mưa phải gắn vào map, kéo map là đi theo": hạt sống trong KHÔNG GIAN bản đồ - setS gọi shift(d) ngay
        // khi bản đồ dời d (đv màn, cùng dấu mapN: v tăng -> bản đồ xuống), hạt dời theo đúng khung đó; vẫn giữ bay / rơi riêng.
        // Hạt trôi ra khỏi màn thì thu / sinh lại ở phía còn trống; sương quay vòng dọc.
        root._shift = function (d) {
            var i, j, q;
            for (i = 0; i < kinds.length; i++) for (j = 0, q = pools[kinds[i]]; j < q.length; j++) if (q[j].on) { q[j].y -= d; q[j].sp.setPositionY(q[j].y); }
            for (j = 0; j < rain.length; j++) if (rain[j].on) { rain[j].y -= d; rain[j].sp.setPositionY(rain[j].y); }
            for (j = 0; j < fogs.length; j++) {
                var fy = fogs[j].sp.getPositionY() - d, span = H * 1.5;
                while (fy < -H * 0.25) fy += span; while (fy > H * 1.25) fy -= span;
                fogs[j].sp.setPositionY(fy);
            }
        };
        root._wx = { pools: pools, rain: rain, fogs: fogs, flash: flash };
        return root;
    }
    // tranh chương vẽ liền (Codex, đúng tỉ lệ lỗ khung): chương 1 = mockup PA2, 2..15 = tờ Codex 2x3 (03/12, tools/mn/cut_chapter_pics.py)
    var PICS = ['ch_pic1', 'ch_pic2', 'ch_pic3', 'ch_pic4', 'ch_pic5', 'ch_pic6', 'ch_pic7', 'ch_pic8', 'ch_pic9', 'ch_pic10', 'ch_pic11', 'ch_pic12',
                'ch_pic13', 'ch_pic14', 'ch_pic15'];
    /** Vụ đầu chưa giải của chương c (null = xong hết). */
    function nextCase(c) {
        var ch = MNProgress.chapter(c);
        for (var i = 0; i < ch.cases.length; i++) if (!MNSave.isSolved(ch.cases[i].lv, ch.cases[i].idx)) return ch.cases[i];
        return null;
    }

    // ================================================================ [7] BẢN ĐỒ CÁC CHƯƠNG = JOURNEY CUỘN DỌC (mockup A, anh chọn 03/12)
    /**
     * Mockup: manor-art/xem/so/map_journey/gen1/map_A.png (941 x 1672 px, K = 1080 / 941). Một khu vườn liền mạch (v3 09/12: 7 mảnh Codex
     * g_jm1..7 dưới -> trên, ghép 8 lát chồng mép bằng tools/mn/jmap3_build.py; mỗi mảnh 948 x 1659 px = 1080 x 1890 đv, ghép + vá mối nối bằng tools/mn/jmap_build.py), đường lát đá
     * uốn chữ S có xu vàng, 15 toà chương đứng ở 15 khúc lồi của đường (đo trên ảnh thật: tools/mn/jmap_place.py -> JM.S). Toà mở
     * đủ màu + bảng tên + viên tiến độ DƯỚI toà; toà khoá = bóng tối + sương + khoá + "???". Hale đứng cạnh toà chương đang chơi,
     * cách toà / bảng tên / viên của mọi chương >= 30 đv (jmap_place dò chỗ + cao cho từng chương). Cuộn như journey Chick Carton
     * (HBJUi): kéo dọc 1:1, thả = trôi quán tính (hãm 0,04^dt), quá mép dãn 0,35 rồi bật về êm, chạm nhẹ (<= 18 đv) = chọn toà, vào
     * màn tự đặt toà đang chơi ở 46,15 % chiều cao (như mockup), vừa mở chương mới thì cuộn từ toà cũ lên toà mới. HUD, tiêu đề,
     * TIẾP TỤC, khóm hoa 2 góc đứng yên.
     */
    var JM = {
        PH: 1890, NP: 7,                          // mảnh nền: 1080 x 1890 đv, 7 mảnh (v4 09/12, tools/mn/jmap4.py)
        // v4 (anh 09/12 chọn ý tưởng A "Màn đêm buông": càng lên cao càng bí ẩn / nguy hiểm, có chất trinh thám): 8 KHU nền Codex
        // (nắng chiều -> hoàng hôn -> chạng vạng -> nghĩa trang đêm -> đầm sương -> rừng gai đêm bão -> dinh thự trên vách), khu z giữ
        // chương 2z-1 + 2z; 7 VẬT CHẮN ngang hết màn (rào hoa, suối + cầu đá, tường + cổng gỗ, rào nghĩa trang, lạch + cầu ván, tường
        // gai + dây cảnh báo, vực + cầu treo) đè đúng 7 chỗ ghép lát nên không lộ khớp; đường qua mọi chỗ ghép thẳng đứng x 540, lát nào
        // Codex lệch thì nghiêng đều cả lát (< 2,2 độ), không uốn cục bộ. tools/mn/jmap4.py: plan (đường kế hoạch, mỗi cặp toà trong khu
        // xếp cho toà nhỏ hơn to nhất), build, measure (đường THẬT), REAL=1 plan, cut. Toà + bảng tên + cặp viên cách mép đường >= 26 đv
        // (đường rộng 120), cách vật khác / vật chắn >= 18, Hale cách toà / nhãn >= 34.
        // [x tâm toà, y đáy toà (từ đáy bản đồ), phía toà (L / R), Hale x, Hale chân y, Hale cao, -, RỘNG toà (đv)]
        S: [[343.7, 340.0, 'L', 871.8, 530.0, 370, 0, 667.4], [794.0, 1100.0, 'R', 238.8, 1120.0, 370, 0, 544.1], [811.3, 2090.0, 'R', 234.3, 2180.0, 370, 0, 514.6],
            [255.9, 2730.0, 'L', 873.1, 2770.0, 370, 0, 491.8], [282.6, 3780.0, 'L', 816.5, 3830.0, 370, 0, 545.2], [817.4, 4380.0, 'R', 242.7, 4420.0, 370, 0, 494.8],
            [803.7, 5410.0, 'R', 241.6, 5480.0, 370, 0, 531.3], [283.4, 6050.0, 'L', 827.2, 6070.0, 370, 0, 546.9], [192.9, 7040.0, 'L', 816.9, 7130.0, 370, 0, 365.8],
            [806.7, 7700.0, 'R', 248.7, 7720.0, 370, 0, 521.4], [812.5, 8690.0, 'R', 257.7, 8780.0, 370, 0, 517.0], [287.3, 9310.0, 'L', 849.4, 9370.0, 370, 0, 554.6],
            [233.7, 10340.0, 'L', 758.1, 10430.0, 370, 0, 447.5], [796.8, 11000.0, 'R', 240.2, 11020.0, 370, 0, 533.6], [784.4, 12070.0, 'R', 272.2, 12080.0, 370, 0, 572.7]],
        BW: 470, BH: 420,                         // hộp toà (mockup: Greenhouse rộng 462)
        // v4 (anh 09/12 chọn A "Màn đêm buông"): ánh sáng 8 khu (khu z = chương 2z-1, 2z) - toà + Hale nhuộm theo khu cho khỏi trơ
        // sáng trưng giữa nền chạng vạng / đêm trăng / đêm bão
        TINT: [[255, 255, 255], [255, 249, 238], [255, 236, 206], [238, 214, 222], [206, 206, 240], [192, 198, 236], [180, 184, 224], [172, 174, 216]],
        PLQ: [380, 62, -40], PILL: [382, 62, -104],     // bảng tên: rộng, cao, tâm so đáy toà | CẶP viên (tiến độ + CASES): rộng cả cặp, cao, tâm
        YT: 886 / 1920,                           // đáy toà đang chơi ở 46,15 % chiều cao vùng an toàn (mockup)
        TAP: 18, BAND: 0.35, OVER: 140,           // chạm nhẹ (đv), dãn quá mép, quá mép tối đa khi trôi
        // dải tán lá trên / hàng rào hồng dưới (Codex, đo alpha - jmap_build.py cut): [px phủ kín tính từ mép màn, px mép lá (ngoài đây lá
        // phủ < 50 %: nhãn coi như lộ; nhãn nằm hẳn trong phần lá dày = chìm mềm), rộng ảnh px]
        BT: [714, 791, 1024, 921], BB: [382, 451, 1024, 566],     // [3] = px hết lá hẳn (ngọn tử đằng / hoa): nhãn bắt đầu mờ
        BT_PAD: 10, BB_PAD: 0,                   // phủ kín tới dưới bảng CHAPTERS / trên nút TIẾP TỤC thêm ngần này đv
        TOL: 12,                                  // nhãn lấn qua mép lá <= ngần này đv: chưa tính là bị cắt
        NUDGE: 260,                               // tự cuộn: lệch tối đa khỏi vị trí chuẩn để không nhãn nào nằm vắt mép dải lá
        JP: [186, 10, 400, 133, 18, 381, 18, 111, 130]    // mỗi viên rộng 186 đv, khe 10 | ảnh g_jp_* 400 x 133: mặt x 18..381, y 18..111, chữ CASES từ x 130 (sau kẹp hồ sơ)
    };
    function map(owner) {
        var T = MNText.T, W = owner.W, TY = owner.TY, H = owner.H, Bo = owner.B || 0, cx = W / 2;
        var p = fullPop(owner, 255), n = Math.min(MNProgress.chapters(), JM.S.length), cur = Math.min(MNProgress.curChapter(), n);
        var s = W / 1080, mapH = JM.NP * JM.PH * s;
        var X = function (x) { return cx + (x - 540) * s; };
        // khuôn cắt đúng màn bọc hộp (lúc hộp còn rỗng): tắt bản đồ thì thu cả khuôn về toà - phần bản đồ / dải lá ngoài màn không lộ ra
        var flyN = null;
        if (typeof cc.ClippingNode === 'function' && typeof cc.DrawNode === 'function') {
            var stn = new cc.DrawNode();
            stn.drawPoly([cc.p(0, 0), cc.p(W, 0), cc.p(W, H), cc.p(0, H)], cc.color(255, 255, 255, 255), 0, cc.color(255, 255, 255, 255));
            flyN = new cc.ClippingNode(stn);
            flyN._clipRect = [0, 0, W, H]; flyN._clipOwn = true;      // (harness vẽ khuôn theo node cắt)
            p.box.retain(); p.box.removeFromParent(false); flyN.addChild(p.box); p.box.release();
            p.layer.addChild(flyN, 1);
        }
        // ---- nền: nỉ lót (gói cũ thiếu g_jm) + 4 mảnh vườn
        if (!MNArt.has('g_jm1')) {
            var felt = MNArt.sprite('bg_felt'), fs = felt.getContentSize();
            felt.setScale(Math.max(W / fs.width, H / fs.height)); felt.setPosition(cx, H / 2);
            p.box.addChild(felt, 0);
        }
        var mapN = new cc.Node();
        mapN.setCascadeOpacityEnabled(true);          // hộp mờ dần khi mở / đóng: JSB chỉ truyền độ mờ qua node bật cascade
        p.box.addChild(mapN, 1);
        for (var i = 0; i < JM.NP; i++) {
            var pc = MNArt.sprite('g_jm' + (i + 1)), pcs = pc.getContentSize();
            pc.setAnchorPoint(0.5, 0);
            pc.setScale(1080 * s / pcs.width, (JM.PH * s + (i < JM.NP - 1 ? 2 : 0)) / pcs.height);     // lấn 2 đv lên mảnh trên: không hở vệt
            pc.setPosition(cx, i * JM.PH * s);
            mapN.addChild(pc, 0);
        }
        // (anh 09/12 "scroll kéo tận cùng mép trên / dưới thì rõ khoảng đen"): kéo quá mép tối đa OVER đv (dãn mềm, tiệm cận) và
        // nối thêm dải soi gương của mép ảnh nền ngoài 2 đầu bản đồ (dài hơn OVER) - quá mép chỉ lộ tiếp cỏ / tán lá, không lộ nền đen
        if (MNArt.has('g_jm1')) {
            var mirror = function (name, top) {
                var sp = MNArt.sprite(name), ss = sp.getContentSize(), ky = JM.PH * s / ss.height, hp = Math.min(ss.height, Math.ceil((JM.OVER * s + 40) / ky));
                sp.setTextureRect(cc.rect(0, top ? 0 : ss.height - hp, ss.width, hp));
                sp.setScale(1080 * s / ss.width, -ky);          // lật dọc: mép ảnh nối liền với chính nó
                sp.setAnchorPoint(0.5, top ? 1 : 0);
                sp.setPosition(cx, top ? mapH : 0);
                mapN.addChild(sp, 0);
            };
            mirror('g_jm1', false); mirror('g_jm' + JM.NP, true);
        }
        // ---- 15 toà
        var seen = MNSave.get().mapSeen | 0, reveal = cur > seen && seen > 0 ? cur : 0, hit = [], hale = null;
        function plate(x, y, str, w) {
            var t = MNArt.label(str, 34 * s, NAVY, { font: 'black' });
            var pw = w || JM.PLQ[0] * s;          // mockup: bảng tên cùng cỡ (~380 đv), chữ co cho vừa
            MNArt.fit(t, pw - 44 * s);
            x = Math.max(pw / 2 + 12, Math.min(W - pw / 2 - 12, x));
            var ph = JM.PLQ[1] * s, PP = MNPopups, tw = MNArt.w(t), tfs = 34 * s * t.getScaleY();
            var pl = PP._slice3('c_nq_plate', pw, ph, 50);
            pl.setPosition(x, y); mapN.addChild(pl, 20);
            // chữ giữa MẶT giấy (SLOT.c_nq_plate, không theo tâm khung ảnh): tâm chữ hoa = tâm mặt; '???' theo tâm mực (anh 07/12)
            t.setPosition(x, y + PP.slotMid('c_nq_plate', pw, ph, 50, -tw / 2, tw / 2) - PP.capDy('black', tfs) - PP.inkDy(str, 'black', tfs));
            mapN.addChild(t, 21);
            pl._titlePlaque = { name: 'c_nq_plate', w: pw, h: ph, cap: 50 }; t._title = true; t._fs = 34 * s; t._font = 'black'; t._str = str;
            gN.push(pl, t); gY.push(y - JM.PLQ[1] * s / 2, y + JM.PLQ[1] * s / 2);
            return { x: x, w: pw, plate: pl, label: t };
        }
        // CẶP VIÊN dưới bảng tên (anh 09/12 chọn PA A "vẽ đẹp hơn, vẽ lại slot 1/10 để 2 bên bằng nhau, tránh nhìn lệch"): 2 ảnh Codex
        // cùng cỡ, cùng viền (manor-art/lob0912/cbA jp_pair) co ĐỀU, không slice3 - trái g_jp_prog (mặt hổ phách) = "d/10" (+ tick khi
        // xong), phải g_jp_cases (mặt lục bảo + kẹp hồ sơ vẽ liền) = nút "CASES" mở danh sách vụ. Chữ code vẽ (EN / VI), tâm chữ hoa
        // = tâm mặt viên (ảnh: mặt y 18..111 / 133 -> tâm cao hơn tâm ảnh 2 px ảnh).
        function jpill(name, x, y, str, x0, x1) {
            var k = JM.JP[0] * s / JM.JP[2], pw = JM.JP[0] * s, ph = JM.JP[3] * k;
            var pl = MNArt.sprite(name, pw); pl.setPosition(x, y); mapN.addChild(pl, 20);
            var fy = y + (JM.JP[3] / 2 - (JM.JP[6] + JM.JP[7]) / 2) * k, cx0 = x - pw / 2 + x0 * k, cx1 = x - pw / 2 + x1 * k;
            var t = MNArt.label(str, 34 * s, IVORY, { font: 'black', outline: C.shadow });      // chữ hoa ~25 đv = 58 % cao mặt viên
            MNArt.fit(t, cx1 - cx0, 0);
            t.setPosition((cx0 + cx1) / 2, fy - MNPopups.capDy('black', 34 * s * t.getScaleY()));
            mapN.addChild(t, 21);
            t._str = str; t._fs = 34 * s; t._font = 'black';
            gN.push(pl, t); gY.push(y - ph / 2, y + ph / 2);
            return { node: pl, label: t, x: x, y: y, w: pw, h: ph };
        }
        function pill(x, y, str, done) {
            var dx = (JM.JP[0] + JM.JP[1]) / 2 * s;
            var p = jpill('g_jp_prog', x - dx, y, str, JM.JP[4] + 14, done ? JM.JP[5] - 70 : JM.JP[5] - 14);
            if (done) {
                var ck = MNArt.sprite('g_jcheck', 50 * s);
                ck.setPosition(p.x + p.w / 2 - 40 * s, y + 2 * s); mapN.addChild(ck, 22); gN.push(ck);
            }
            return p;
        }
        var groups = [], gN, gY;          // nhãn từng chương: mờ dần khi lấn vào dải lá (không thấy nhãn bị cắt dở)
        for (var c = 1; c <= n; c++) {
            gN = []; gY = [];
            // chương đang chơi luôn có Hale (kể cả khi đã xong hết / cheat mở hết); chương trước = mở; sau = khoá
            var d = JM.S[c - 1], ch = MNProgress.chapter(c), state = c === cur ? 1 : ch.complete || c < cur ? 0 : 2;
            var b = MNArt.sprite(art(c)), bs = b.getContentSize(), bk = (d[7] ? d[7] / bs.width : Math.min(JM.BW / bs.width, (d[6] || JM.BH) / bs.height)) * s;     // v3: rộng riêng từng toà
            var bx = X(d[0]), by = d[1] * s, bw = bs.width * bk, bh = bs.height * bk;
            b.setScale(bk); b.setAnchorPoint(0.5, 0); b.setPosition(bx, by);
            var tc = JM.TINT[Math.min(JM.TINT.length - 1, (c - 1) >> 1)], tcol = cc.color(tc[0], tc[1], tc[2]);
            if (state !== 2) b.setColor(tcol);
            mapN.addChild(b, 5);
            var ly = by + JM.PLQ[2] * s, py = by + JM.PILL[2] * s;
            var h = { c: c, x: bx, y: by + (bh + JM.PILL[2] * s - JM.PILL[1] * s / 2) / 2, w: bw, h: bh - JM.PILL[2] * s + JM.PILL[1] * s / 2,
                      state: state, node: b, base: by, bw: bw, bh: bh };
            if (state === 2) {
                // chưa mở (anh 03/12 "nhà nên tối đen để user tò mò"): BÓNG TỐI giữ dáng mái + sương tím + khoá vàng; tên "???"
                b.setColor(DARK);
                var fg = MNArt.sprite('g_fog', bw * 1.25);
                fg.setPosition(bx, by + bh * 0.12); fg.setOpacity(150);
                fg.runAction(cc.repeatForever(cc.sequence(cc.moveBy(3.2, cc.p(16 * s, 0)), cc.moveBy(3.2, cc.p(-16 * s, 0)))));
                mapN.addChild(fg, 6);
                var lk = MNArt.sprite('t_lock', 74 * s);
                lk.setPosition(bx, by + bh * 0.42); mapN.addChild(lk, 7);
                h.pl = plate(bx, ly, '???', 300 * s);
                h.h = bh - JM.PLQ[2] * s + JM.PLQ[1] * s / 2; h.y = by + (bh + JM.PLQ[2] * s - JM.PLQ[1] * s / 2) / 2;
            } else {
                h.pl = plate(bx, ly, chName(c));
                var hp = pill(h.pl.x, py, ch.done + '/' + ch.n, ch.complete);
                h.pill = hp.node; h.pillLb = hp.label;
                // nút CASES = danh sách vụ của chương (anh 09/12): viên phải của cặp; vùng chạm cao >= 96 đv
                var cb = jpill('g_jp_cases', h.pl.x + (JM.JP[0] + JM.JP[1]) / 2 * s, py, T.casesBtn, JM.JP[8], JM.JP[5] - 12);
                h.cb = { x: cb.x, y: cb.y, w: cb.w + 8 * s, h: Math.max(cb.h + 20 * s, 96), node: cb.node, label: cb.label };
                if (state === 1) {
                    // tia vàng sau toà đang chơi (mockup: toà sáng rực), thở + xoay chậm
                    var gl = MNArt.sprite('c_rays', Math.max(bw, bh) * 1.6);
                    gl.setPosition(bx, by + bh * 0.5); gl.setOpacity(190);
                    gl.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(1.4, 110), cc.fadeTo(1.4, 190))));
                    gl.runAction(cc.repeatForever(cc.rotateBy(30, 360)));
                    mapN.addChild(gl, 4);
                    // Hale cạnh toà (chỗ + cao do jmap_place.py dò: cách mọi toà / nhãn >= 30 đv); kính lúp quay về phía toà
                    hale = MNArt.sprite('hale_full', 0, d[5] * s);
                    hale.setAnchorPoint(0.5, 0); hale.setPosition(X(d[3]), d[4] * s);
                    var hsx = hale.getScaleX(), hsy = hale.getScaleY();
                    if (d[2] === 'L') { hsx = -hsx; hale.setScaleX(hsx); }
                    hale.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(1.3, hsx, hsy * 1.018).easing(cc.easeSineInOut()),
                        cc.scaleTo(1.3, hsx, hsy).easing(cc.easeSineInOut()))));
                    hale.setColor(tcol);
                    mapN.addChild(hale, 9);
                    // bóng đất dưới chân (anh 09/12 "thám tử không có bóng nên trông hơi giả"): bóng mềm Codex g_hshadow, tâm theo hai bàn
                    // chân (ảnh hale_full 349 x 503: chân x 101..291, đáy y 499), lệch phải 16 px ảnh (nắng trên trái), rộng 300 px ảnh, dày x 1,5 (dẹt ~3 : 1), tâm cao hơn đáy chân 12 px ảnh
                    if (MNArt.has('g_hshadow')) {
                        var hk = d[5] * s / 503, fsx = (196 - 174.5) * hk * (d[2] === 'L' ? -1 : 1);
                        var hsd = MNArt.sprite('g_hshadow', 300 * hk);
                        hsd.setScaleY(hsd.getScaleY() * 1.5);                    // bóng mềm (không viền): dày lên cho rõ trên đường lát sáng
                        hsd.setPosition(X(d[3]) + fsx + 16 * hk, d[4] * s + 12 * hk);
                        mapN.addChild(hsd, 8);
                        h.shadow = hsd;
                    }
                    if (c === reveal) {
                        b.setColor(DARK);
                        b.runAction(cc.sequence(cc.delayTime(1.0), cc.tintTo(0.6, tc[0], tc[1], tc[2])));
                        mapN.runAction(cc.sequence(cc.delayTime(1.0), cc.callFunc(function () { MNSound.play('coin'); })));
                        MNUi.Fx.sparkle(mapN, bx, by + bh * 0.5, bw * 0.55, 9, 9, 1.0);
                    }
                }
            }
            hit.push(h);
            groups.push({ ns: gN, y0: Math.min.apply(null, gY), y1: Math.max.apply(null, gY), a: 255 });
        }
        if (cur > seen) { MNSave.get().mapSeen = cur; MNSave.flush(); }
        // ---- lớp cố định: HUD, bảng tên, TIẾP TỤC trên 2 dải lá (soát 04/12: nhà + nhãn cuộn qua phải chìm mềm, không trơ cạnh tiêu đề /
        // bị nút cắt ngang). Dải trên: tán lá tối phủ kín sau HUD + THE MANOR + CHAPTERS, mép lá rủ xuống; dải dưới: hàng rào hồng phủ
        // kín sau TIẾP TỤC (và dải quảng cáo), mép trên lá + hoa. Toạ độ màn: phủ kín / hết lá -> topSolid / topClear, botSolid / botClear.
        var L = MNLobby.prototype.LO, ox = (W - 1080) / 2;
        var pqY = TY - L.hud[1] - 118, plY = pqY - 104, byB = Bo + 142;
        var topSolid = plY - 71 / 2 - JM.BT_PAD, botSolid = byB + 166 / 2 + JM.BB_PAD, topClear = topSolid, botClear = botSolid;
        var topFade = topSolid, botFade = botSolid;
        if (MNArt.has('g_jtop') && MNArt.has('g_jbot')) {
            var bt = MNArt.sprite('g_jtop'), kt = W / JM.BT[2];          // đv màn / px ảnh gốc
            bt.setScale(W / bt.getContentSize().width); bt.setAnchorPoint(0.5, 1);
            var tTop = Math.max(H, topSolid + JM.BT[0] * kt);                // mảng kín đủ dài thì đẩy lên (phần trên ra ngoài màn)
            bt.setPosition(cx, tTop); p.box.addChild(bt, 30);
            topSolid = tTop - JM.BT[0] * kt; topClear = tTop - JM.BT[1] * kt; topFade = tTop - JM.BT[3] * kt;
            var bb = MNArt.sprite('g_jbot'), kb = W / JM.BB[2];
            bb.setScale(W / bb.getContentSize().width); bb.setAnchorPoint(0.5, 0);
            var bBot = Math.min(0, botSolid - JM.BB[0] * kb);
            bb.setPosition(cx, bBot); p.box.addChild(bb, 30);
            botSolid = bBot + JM.BB[0] * kb; botClear = bBot + JM.BB[1] * kb; botFade = bBot + JM.BB[3] * kb;
        } else if (typeof cc.LayerGradient === 'function') {             // gói cũ thiếu ảnh dải: bóng tối đầu màn
            var topH = H - TY + 470;
            var sh = new cc.LayerGradient(cc.color(10, 22, 14, 215), cc.color(10, 22, 14, 0));
            sh.setContentSize(cc.size(W, topH)); sh.setPosition(0, H - topH);
            p.box.addChild(sh, 30);
            topClear = topFade = H - topH;
        }
        p.button('b_back', L.back[2], ox + L.back[0], TY - L.back[1], '', function () { p.closeFx(); }, { sound: 'button', z: 40 });
        p._hud = MNLobby.hudRow(p.box, ox, TY - L.hud[1], 40);      // BACK | [LV] [khiên] | bánh răng như sảnh (03/12)
        p.button('t_gear', L.gear[2], ox + L.gear[0], TY - L.gear[1], '', function () { MNPopups.settings(owner, false); }, { sound: 'button', z: 40 });
        // mockup: THE MANOR tâm 118 đv dưới tâm hàng HUD (849 x 109), CHAPTERS 104 đv dưới nữa (429 x 71) - pqY / plY ở trên
        p.add(MNPopups._slice3('g_plaque', 849, 109, 110), cx, pqY, 42);
        var tt = MNArt.label(T.manor, 52 / 0.74, IVORY, { font: 'black', outline: C.shadow });
        MNArt.fit(tt, 520);
        p.add(tt, cx, pqY + 2, 43);
        p.add(MNPopups._slice3('c_nq_plate', 429, 71, 50), cx, plY, 42);
        var st = MNArt.label(T.chaptersSub, 34 / 0.74, NAVY, { font: 'black' });
        MNArt.fit(st, 330);
        p.add(st, cx, plY, 43);
        var gb = MNPopups._slice3('c_btn_green', 709, 166, 150);
        MNPopups._nodeBtn(p, gb, cx, byB, function () {
            var nc = nextCase(cur);
            p.closeFx(function () { if (nc && owner.scene && owner.scene.startCase) owner.scene.startCase(nc.lv, nc.idx); });
        }, 45);
        var tc = MNArt.sprite('g_tx_cont');
        tc.setScale(Math.min(480 / tc.getContentSize().width, 72 / tc.getContentSize().height));
        tc.setPosition(gb.getContentSize().width / 2, gb.getContentSize().height / 2 + 2); gb.addChild(tc, 3);

        // ---- cuộn kiểu journey Chick Carton
        // mép cuộn: đáy / đỉnh bản đồ được lùi vào sau phần lá phủ kín (không lộ mép ảnh, toà đầu / cuối tới được giữa màn)
        // đỉnh: v4 cuộn tới tận đỉnh bản đồ (dinh thự cuối trên vách đá là đích đến - phải thấy trọn dưới tán lá)
        var topMax = mapH - topSolid;
        var bandCol = null;
        var sc = { s: 0, v: 0, min: -botSolid, max: Math.max(-botSolid, topMax), auto: null, delay: 0 }, down = null;
        function setS(v) {
            if (p._wx && p._wx._shift && v !== sc.s) p._wx._shift(v - sc.s);     // hạt thời tiết dời cùng bản đồ
            sc.s = v; mapN.setPositionY(-v);
            // dải lá trên / hàng hoa dưới (cố định) nhuộm theo khu đang ở giữa màn: lên vùng đêm thì tối + lạnh dần, khỏi trơ nắng
            if (bt) {
                var zf = Math.max(0, Math.min(JM.TINT.length - 1, ((H / 2 + v) / s - 120) / 1650 - 0.5)), z0 = Math.floor(zf), zt = zf - z0;
                var A = JM.TINT[z0], B = JM.TINT[Math.min(JM.TINT.length - 1, z0 + 1)];
                var bc = cc.color(Math.round(A[0] + (B[0] - A[0]) * zt), Math.round(A[1] + (B[1] - A[1]) * zt), Math.round(A[2] + (B[2] - A[2]) * zt));
                if (!bandCol || bandCol.r !== bc.r || bandCol.g !== bc.g || bandCol.b !== bc.b) { bandCol = bc; bt.setColor(bc); bb.setColor(bc); }
            }
            for (var gi = 0; gi < groups.length; gi++) {
                var G = groups[gi], y0 = G.y0 - v, y1 = G.y1 - v, hh = y1 - y0;
                // phần nhãn còn ngoài ngọn lá (dưới ngọn lá trên / trên ngọn lá dưới): lộ cả = rõ, lấn nửa = mờ hẳn (bình phương)
                var f = Math.max(0, Math.min(1, (topFade - y0) / hh)) * Math.max(0, Math.min(1, (y1 - botFade) / hh));
                var a = Math.round(255 * f * f);
                if (a !== G.a) { G.a = a; for (var gj = 0; gj < G.ns.length; gj++) G.ns[gj].setOpacity(a); }
            }
        }
        // nhãn (bảng tên / viên) theo toạ độ bản đồ: [y dưới, y trên]
        var labs = [];
        for (var q = 0; q < hit.length; q++) {
            var hq = hit[q], ph2 = JM.PLQ[1] * s / 2;
            labs.push([hq.base + JM.PLQ[2] * s - ph2, hq.base + JM.PLQ[2] * s + ph2]);
            if (hq.pill) labs.push([hq.base + JM.PILL[2] * s - JM.PILL[1] * s / 2, hq.base + JM.PILL[2] * s + JM.PILL[1] * s / 2]);
        }
        /** Ở vị trí cuộn v: số nhãn nằm vắt mép dải lá (lộ một nửa) + khối chương c (toà + nhãn + Hale) có lọt vùng sáng không. */
        function cuts(v, c) {
            var bad = 0, i, y0, y1, tol = JM.TOL * s;
            for (i = 0; i < labs.length; i++) {
                y0 = labs[i][0] - v; y1 = labs[i][1] - v;
                if (y1 > topClear + tol && y0 < topClear - tol) bad++;     // vắt mép lá trên: nửa lộ nửa chìm
                if (y0 < botClear - tol && y1 > botClear + tol) bad++;
            }
            var hc = hit[c - 1], lo = hc.base + JM.PILL[2] * s - JM.PILL[1] * s / 2, hi = hc.base + hc.bh;
            if (c === cur && hale) { lo = Math.min(lo, hale.getPositionY()); hi = Math.max(hi, hale.getPositionY() + JM.S[c - 1][5] * s); }
            if (lo - v < botClear || hi - v > topClear) bad += 100;
            return bad;
        }
        function target(c) {
            var t0 = Math.max(sc.min, Math.min(sc.max, JM.S[c - 1][1] * s - (Bo + (TY - Bo) * JM.YT))), best = null;
            for (var dd = 0; dd <= JM.NUDGE * s; dd += 4) {
                for (var sg = -1; sg <= 1; sg += 2) {
                    var v = Math.max(sc.min, Math.min(sc.max, t0 + sg * dd)), k = cuts(v, c);
                    if (best === null || k < best[1]) best = [v, k];
                    if (k === 0) return v;
                }
            }
            return best[0];
        }
        if (reveal > 1) { setS(target(reveal - 1)); sc.auto = target(reveal); sc.delay = 0.35; }
        else setS(target(cur));
        var U = cc.Node.extend({ update: function (dt) {
            dt = Math.min(dt, 0.05);
            if (sc.auto !== null) {
                if (sc.delay > 0) { sc.delay -= dt; return; }
                var ns = sc.s + (sc.auto - sc.s) * Math.min(1, dt * 3.5);
                if (Math.abs(sc.auto - ns) < 1) { ns = sc.auto; sc.auto = null; }
                setS(ns);
                return;
            }
            if (down && down.drag) return;
            var o = sc.s, e = o < sc.min ? sc.min : o > sc.max ? sc.max : o;
            if (Math.abs(sc.v) > 5) {
                o += sc.v * dt;
                sc.v *= Math.pow(0.04, dt);
                if (o < sc.min || o > sc.max) {                         // trôi quá mép: hãm gắt, tối đa OVER đv
                    sc.v *= Math.pow(0.0002, dt);
                    var ov = o < sc.min ? sc.min - o : o - sc.max;
                    if (ov > JM.OVER * s) { o = o < sc.min ? sc.min - JM.OVER * s : sc.max + JM.OVER * s; sc.v = 0; }
                }
            } else sc.v = 0;
            e = o < sc.min ? sc.min : o > sc.max ? sc.max : o;
            if (o !== e && Math.abs(sc.v) < 300) {                       // dừng mềm: bật về mép
                sc.v = 0;
                o += (e - o) * Math.min(1, dt * 10);
                if (Math.abs(e - o) < 0.5) o = e;
            }
            if (o !== sc.s) setS(o);
        } });
        var upd = new U();
        p.box.addChild(upd);
        upd.scheduleUpdate();
        p._wx = weatherFx(p.box, W, H, s, function () { return ((H / 2 + sc.s) / s - 120) / 1650 + 1; });
        // dãn quá mép kiểu iOS nhưng CÓ TRẦN: lệch thô d -> m (1 - e^(-d BAND / m)), m = OVER đv (đầu kéo ~ BAND, không bao giờ quá m)
        var soft = function (d) { var m = JM.OVER * s; return m * (1 - Math.exp(-d * JM.BAND / m)); };
        var hard = function (x) { var m = JM.OVER * s; return -m / JM.BAND * Math.log(1 - Math.min(x, m * 0.999) / m); };
        var band = function (o) { return o < sc.min ? sc.min - soft(sc.min - o) : o > sc.max ? sc.max + soft(o - sc.max) : o; };
        var unband = function (o) { return o < sc.min ? sc.min - hard(sc.min - o) : o > sc.max ? sc.max + hard(o - sc.max) : o; };
        var bdown = null;
        p.onTouch = function (phase, x, y) {
            for (var i = 0; i < p.buttons.length; i++) {
                var bb = p.buttons[i];
                if (phase === 'began' && Math.abs(x - bb.x) < bb.w / 2 && Math.abs(y - bb.y) < bb.h / 2) { bdown = true; return false; }
            }
            if (bdown) { if (phase === 'ended' || phase === 'cancelled') bdown = null; return false; }
            if (phase === 'began') {
                sc.auto = null; sc.v = 0;
                down = { x0: x, y0: y, s0: sc.s, drag: false, ly: y, lt: Date.now() };
                return true;
            }
            if (!down) return true;
            if (phase === 'moved') {
                if (!down.drag && (Math.abs(y - down.y0) > JM.TAP || Math.abs(x - down.x0) > JM.TAP)) {
                    // từ đây theo ngón 1:1 (không giật); đang dãn quá mép thì quy về vị trí "thô" để dãn tiếp liền mạch
                    down.drag = true; down.y0 = y; down.s0 = unband(sc.s); down.ly = y; down.lt = Date.now();
                }
                if (down.drag) {
                    var now = Date.now(), dtm = Math.max(1, now - down.lt);
                    sc.v = 0.4 * sc.v + 0.6 * (-(y - down.ly) / dtm * 1000);
                    down.ly = y; down.lt = now;
                    setS(band(down.s0 - (y - down.y0)));
                }
                return true;
            }
            if (phase !== 'ended' && phase !== 'cancelled') return true;
            var dd = down; down = null;
            if (dd.drag) { if (Date.now() - dd.lt > 120) sc.v = 0; return true; }
            sc.v = 0;
            if (phase === 'cancelled') return true;
            var my = y + sc.s;
            for (var kb = 0; kb < hit.length; kb++) {
                var hb = hit[kb].cb;
                if (hb && Math.abs(x - hb.x) < hb.w / 2 && Math.abs(my - hb.y) < hb.h / 2) {
                    MNSound.play('button'); MNUi.Fx.squash(hb.node);
                    cases(owner, hit[kb].c);
                    return true;
                }
            }
            for (var k = 0; k < hit.length; k++) {
                var h = hit[k];
                if (Math.abs(x - h.x) < h.w / 2 && Math.abs(my - h.y) < h.h / 2) {
                    if (h.state === 2) {
                        // anh 09/12 "tên chapter đang ẩn nhưng bấm chapter sau lại hiện tên chapter trước": chỉ nêu tên khi chương trước đã mở
                        // (đang chơi / xong - tên đã hiện trên bản đồ); chương trước còn khoá -> câu chung, không lộ tên
                        MNSound.play('wrong');
                        MNPopups.toast(owner, h.c - 1 <= cur ? MNText.fmt(T.chLocked, chName(h.c - 1)) : T.chLockedFar);
                    }
                    else story(owner, h.c);
                    return true;
                }
            }
            return true;
        };
        p.onBack = function () { p.closeFx(); };
        // tắt bản đồ (BACK / phím Back, anh 09/12 "popup chapter khi tắt bay về icon nhà của button"): cả màn thu về toà dinh thự trên nút
        // CHAPTERS của sảnh (tâm màn -> tâm toà, 0,42 s nhanh dần), nền tối nhạt đi lộ sảnh, cuối đường mờ hẳn rồi toà nảy nhận.
        // Đóng để vào vụ (CONTINUE: closeFx(after)) / không thấy nút (sảnh chưa dựng) thì mờ như cũ.
        var fade = p.closeFx;
        p.closeFx = function (after) {
            var ic = owner.chapIco;
            if (after || !ic || !ic.getParent() || owner.mode !== 'hub') { fade(after); return; }
            if (p.closed || p._closing) return;
            p._closing = true;
            var t = MNUi.toStage(owner, ic.getParent().convertToWorldSpace(ic.getPosition())), k = 0.03, D = 0.42;
            p._flyTo = t; p._flyEnd = { x: t.x - cx * k, y: t.y - H / 2 * k, k: k };
            var fn = flyN || p.box;
            p.box.stopAllActions();
            fn.runAction(cc.spawn(cc.scaleTo(D, k).easing(cc.easeSineIn()), cc.moveTo(D, cc.p(t.x - cx * k, t.y - H / 2 * k)).easing(cc.easeSineIn())));
            p.box.runAction(cc.sequence(cc.delayTime(D * 0.6), cc.fadeOut(D * 0.4)));
            p.dim.runAction(cc.fadeOut(D * 0.8));
            p.layer.runAction(cc.sequence(cc.delayTime(D + 0.01), cc.callFunc(function () {
                p.close();
                if (!ic.getParent()) return;
                var s0 = ic._s0 || (ic._s0 = [ic.getScaleX(), ic.getScaleY()]);
                ic.stopActionByTag(77);
                var a = cc.sequence(cc.scaleTo(0.1, s0[0] * 1.22, s0[1] * 0.86), cc.scaleTo(0.12, s0[0] * 0.94, s0[1] * 1.1), cc.scaleTo(0.14, s0[0], s0[1]).easing(cc.easeSineOut()));
                a.setTag(77); ic.runAction(a);
                MNSound.play('place');
            })));
        };
        p.open();
        p._jm = function () { return { s: s, sc: sc, mapN: mapN, mapH: mapH, hit: hit, hale: hale, cur: cur, target: target, setS: setS, n: n, pqY: pqY, plY: plY, byB: byB, cont: gb,
            topSolid: topSolid, topClear: topClear, botSolid: botSolid, botClear: botClear, cuts: cuts, labs: labs }; };
        return p;
    }

    // ================================================================ DANH SÁCH VỤ CỦA CHƯƠNG (anh 09/12)
    /**
     * Anh 09/12: "bỏ hẳn case file ... khi vào gui chương, user có lựa chọn chơi luôn (như bây giờ), hoặc xem danh sách case của chương
     * đó. Gui danh sách case có thể làm dạng popup thu gọn của case files". Popup: khung g_frame2, bảng tên g_plaque = CHƯƠNG n: Tên,
     * dòng rương sao (sao + n / 15 + thanh 3 lớp + rương, như đầu màn HỒ SƠ cũ - rương sao không mất lối vào), lưới 2 cột 10 thẻ vụ
     * (khung t_card, tranh sơ đồ, tên, cỡ, 3 sao + SOLVED / NEW! / khoá - cùng luật thẻ HỒ SƠ cũ) cuộn dọc trong khuôn. Chạm thẻ mở = vào
     * vụ (bản đồ ở lại dưới, về thì MNLobby.wake dựng lại số); thẻ khoá = toast như bản đồ. X / Back / chạm ngoài khung = đóng.
     */
    var CS = { FW: 960, FH: 1480, CW: 400, COLX: 206, PITCH: 362, TOP: 178, GTOP: 268, GBOT: 46 };
    function caseCard(lv, idx, CW, isNext) {
        var LP = MNLobby.prototype, CL = LP.CL, info = MNLevels.info(lv, idx), kc = CW / 503;
        var node = new cc.Node(); node.setCascadeOpacityEnabled(true);
        var fr = MNArt.sprite('t_card', CW), CH = MNArt.h(fr);
        node.addChild(fr, 5);
        var px = function (x) { return x * kc - CW / 2; }, py = function (y) { return CH / 2 - y * kc; };
        var add = function (n, x, y, z) { n.setPosition(x, y); node.addChild(n, z); return n; };
        var solved = MNSave.isSolved(lv, idx), open = MNSave.isOpen(lv, idx), lockCh = open ? 0 : MNProgress.chapterOf(lv, idx);
        var img = LP._plan.call(LP, info), th = add(MNArt.sprite(open ? img : img.replace('t_plan_', 't_plang_'), CL.pic[2] * kc), px(CL.pic[0]), py(CL.pic[1]), 1);
        var nm = MNArt.label(info ? MNText.title(info.title) : '?', CL.name[2] * kc, cc.color(14, 26, 70), { font: 'black' });
        MNArt.fit(nm, CL.name[3] * kc, 0);
        add(nm, px(CL.name[0]), py(CL.name[1]), 6);
        fr.setColor(solved ? LP.DIM_SOLVED : lockCh ? LP.DIM_LOCK_FR : cc.color(255, 255, 255));
        if (solved) th.setColor(LP.DIM_SOLVED); else if (lockCh) th.setColor(LP.DIM_LOCK);
        var tagW = (lockCh ? CL.pill[2] * 1.45 : CL.pill[2]) * kc;
        add(lockCh ? MNPopups._slice3('t_size_pill', tagW, CL.pill[2] * kc * 76 / 214, 36) : MNArt.sprite('t_size_pill', CL.pill[2] * kc), px(CL.pill[0]), py(CL.pill[1]), 6);
        var n = info ? info.n : 0;
        var tl = MNArt.label(lockCh ? MNText.fmt(MNText.T.chapterNo, lockCh) : info ? n + 'x' + n : '', CL.pillTx * kc * (lockCh ? 0.82 : 1), C.white, { font: 'round', outline: C.shadow });
        if (lockCh) MNArt.fit(tl, tagW - 44 * kc, 0);
        add(tl, px(CL.pill[0]), py(CL.pill[1]) + 1 - (lockCh ? MNPopups.capDy('round', CL.pillTx * kc * 0.82 * tl.getScaleY()) : 0), 7);
        if (solved) {
            var ns = MNProgress.stars(lv, idx);
            add(MNPopups._slice3('c_pill_time', 190 * kc, 52 * kc, 90), px(251.5), py(268), 7);
            for (var si = 0; si < 3; si++) add(MNArt.sprite(si < ns ? 'c_star' : 'c_star_e', 46 * kc), px(251.5 + (si - 1) * 54), py(268), 8);
        }
        if (solved || isNext) {
            var rc = solved ? CL.solved : CL.neu, rb = add(MNArt.sprite(solved ? 't_solved' : 't_new', rc[2] * kc), px(rc[0]), py(rc[1]), 8);
            if (isNext) MNUi.Fx.breathe(rb, 0.06, 1.2, 1.2);
        } else if (!open) add(MNArt.sprite('t_lock', CL.lock[2] * kc), px(CL.pic[0]), py(CL.pic[1]), 8);
        return { node: node, w: CW, h: CH, lv: lv, idx: idx, open: open, solved: solved };
    }
    function cases(owner, c) {
        var T = MNText.T, chD = MNProgress.chapter(c), FH = CS.FH, FW = CS.FW;
        var p = new MNUi.Pop(owner, FW, FH + 120, { panel: false });
        p.art('g_frame2', FW, 0, 0, 1, FH);
        // bảng tên: CHƯƠNG n: Tên (chữ giữa lòng xanh bảng, MNPopups.slotMid như THE MANOR)
        var pqW = 820, pqH = 136, pqY = FH / 2 + 6;
        var pq = p.add(MNPopups._slice3('g_plaque', pqW, pqH, 110), 0, pqY, 9);
        var tstr = MNText.fmt(T.chapterN, c, chName(c)).toUpperCase(), tt = MNArt.label(tstr, 40 / 0.74, IVORY, { font: 'black', outline: C.shadow });
        MNArt.fit(tt, 560, 0);
        var tw = MNArt.w(tt);
        p.add(tt, 0, pqY + MNPopups.slotMid('g_plaque', pqW, pqH, 110, -tw / 2, tw / 2) - MNPopups.capDy('black', tt._fs * tt.getScaleY()), 10);
        pq._titlePlaque = { name: 'g_plaque', w: pqW, h: pqH, cap: 110 }; tt._title = true; tt._font = 'black'; tt._str = tstr;
        p._title = tt;
        // nút X đỏ góc trên phải khung (như NHIỆM VỤ / CÀI ĐẶT), vùng chạm >= 48 dp
        var bx = p.button('c_cross', 104, FW / 2 - 28, FH / 2 - 22, '', function () { p.closeFx(); }, { sound: 'button', z: 12 });
        bx.w = Math.max(bx.w, 150); bx.h = Math.max(bx.h, 150);
        p.xBtn = bx;
        // dòng rương sao (đầu màn HỒ SƠ cũ, anh 09/12 bỏ HỒ SƠ -> rương sao theo vào đây): nền viên tối, sao, n / 15, thanh 3 lớp, rương
        var ry = FH / 2 - CS.TOP, rbW = 800;
        p.add(MNPopups._slice3('c_pill_time', rbW, 92, 90), -20, ry, 4);
        p.art('c_star', 60, -rbW / 2 + 46, ry, 6);
        var gr = p.add(MNPopups.pill('g_bar_gr', 470, 50), 70, ry, 5);
        var fl = MNPopups.bar3('ld_fill', 462, 40);
        p.add(fl, 70, ry + MNPopups.barFillY(50), 6);
        var chestLb = null;
        var chestBtn = p.button('g_chest', 136, rbW / 2 - 56, ry + 4, '', function () { MNMeta.chest(owner, refresh); }, { sound: 'button', z: 8 });
        function refresh() {
            var ck = MNProgress.chest();
            if (chestLb) chestLb.removeFromParent(true);
            chestLb = MNArt.label(ck.ready ? ck.need + ' / ' + ck.need : ck.have + ' / ' + ck.need, 40 / 0.71, C.white, { font: 'round', outline: C.shadow });
            MNArt.fit(chestLb, 124, 0);
            p.add(chestLb, -rbW / 2 + 152, ry + MNPopups.pillFaceY(92) - MNPopups.capDy('round', chestLb._fs * chestLb.getScaleY()), 7);
            if (fl.setPercentage) fl.setPercentage(ck.ready ? 100 : 100 * ck.have / ck.need);
            chestBtn.node.stopActionByTag(9);
            if (ck.ready) { var a = cc.repeatForever(cc.sequence(cc.rotateTo(0.12, 8), cc.rotateTo(0.24, -8), cc.rotateTo(0.12, 0), cc.delayTime(1.2))); a.setTag(9); chestBtn.node.runAction(a); }
        }
        refresh();
        p._chest = { btn: chestBtn, bar: fl, groove: gr, label: function () { return chestLb; } };
        // lưới thẻ trong khuôn (vùng gTop..gBot): ClippingNode stencil vẽ 1 lần
        var gTop = FH / 2 - CS.GTOP, gBot = -FH / 2 + CS.GBOT, gH = gTop - gBot, gW = FW - 90;
        var holder = new cc.Node(), clip = null;
        if (typeof cc.ClippingNode === 'function' && typeof cc.DrawNode === 'function') {
            var stn = new cc.DrawNode();
            stn.drawPoly([cc.p(-gW / 2, gBot), cc.p(gW / 2, gBot), cc.p(gW / 2, gTop), cc.p(-gW / 2, gTop)],
                cc.color(255, 255, 255, 255), 0, cc.color(255, 255, 255, 255));
            clip = new cc.ClippingNode(stn);
            clip.setCascadeOpacityEnabled(true);
            clip._clipRect = [-gW / 2, gBot, gW / 2, gTop];          // harness vẽ cắt (render.py)
            p.box.addChild(clip, 3);
            clip.addChild(holder);
        } else p.box.addChild(holder, 3);
        var list = chD.cases, cards = [], next = -1, i;
        for (i = 0; i < list.length; i++) if (next < 0 && MNSave.isOpen(list[i].lv, list[i].idx) && !MNSave.isSolved(list[i].lv, list[i].idx)) next = i;
        var CH0 = 0;
        for (i = 0; i < list.length; i++) {
            var cd = caseCard(list[i].lv, list[i].idx, CS.CW, i === next);
            CH0 = cd.h;
            cd.row = Math.floor(i / 2); cd.col = i % 2;
            cd.x = (cd.col ? 1 : -1) * CS.COLX; cd.y = gTop - 16 - CH0 / 2 - cd.row * CS.PITCH;
            cd.node.setPosition(cd.x, cd.y);
            holder.addChild(cd.node, 1);
            MNUi.Fx.popIn(cd.node, 0.12 + cd.row * 0.07 + cd.col * 0.03, 1, 0.6);
            cards.push(cd);
        }
        var rows = Math.ceil(list.length / 2), lastBot = gTop - 16 - (rows - 1) * CS.PITCH - CH0;
        var sc = { y: 0, min: 0, max: Math.max(0, gBot + 16 - lastBot), v: 0 };
        // mở popup: cuộn tới hàng có vụ kế (chơi tiếp)
        if (next >= 0) sc.y = Math.max(sc.min, Math.min(sc.max, (Math.floor(next / 2) - 1) * CS.PITCH));
        holder.setPositionY(sc.y);
        var U = cc.Node.extend({ update: function (dt) {
            if (down || !sc.v) return;
            sc.y += sc.v * dt; sc.v *= Math.pow(0.04, dt);
            if (sc.y < sc.min) { sc.y = sc.min; sc.v = 0; } else if (sc.y > sc.max) { sc.y = sc.max; sc.v = 0; }
            if (Math.abs(sc.v) < 8) sc.v = 0;
            holder.setPositionY(sc.y);
        } });
        var upd = new U(); p.box.addChild(upd); upd.scheduleUpdate();
        var down = null;
        p.onTouch = function (phase, x, y) {
            if (phase === 'began') {
                if (Math.abs(x) > FW / 2 + 10 || y > FH / 2 + 70 || y < -FH / 2 - 10) { down = { out: true }; return true; }     // chạm ngoài khung
                if (Math.abs(x) > gW / 2 || y > gTop || y < gBot) { down = null; return false; }      // nút X / rương: để press xử lý
                sc.v = 0;
                down = { x0: x, y0: y, s0: sc.y, drag: false, ly: y, lt: Date.now() };
                return true;
            }
            if (!down) return false;
            if (down.out) { if (phase === 'ended') { down = null; p.closeFx(); } else if (phase === 'cancelled') down = null; return true; }
            if (phase === 'moved') {
                if (!down.drag && Math.abs(y - down.y0) > 14) { down.drag = true; down.y0 = y; down.s0 = sc.y; }
                if (down.drag) {
                    var now = Date.now(), dtm = Math.max(1, now - down.lt);
                    sc.v = 0.4 * sc.v + 0.6 * ((y - down.ly) / dtm * 1000);
                    down.ly = y; down.lt = now;
                    sc.y = Math.max(sc.min, Math.min(sc.max, down.s0 + (y - down.y0)));
                    holder.setPositionY(sc.y);
                }
                return true;
            }
            var dd = down; down = null;
            if (phase !== 'ended' || dd.drag) { if (dd.drag && Date.now() - dd.lt > 120) sc.v = 0; return true; }
            sc.v = 0;
            for (var k = 0; k < cards.length; k++) {
                var q = cards[k];
                if (Math.abs(x - q.x) < q.w / 2 && Math.abs(y - (q.y + sc.y)) < q.h / 2) {
                    if (!q.open) {
                        MNSound.play('wrong'); MNUi.Fx.shake(q.node);
                        MNPopups.toast(owner, MNText.fmt(T.chLocked, chName(MNProgress.curChapter())));
                        return true;
                    }
                    MNSound.play('button'); MNUi.Fx.squash(q.node);
                    p.closeFx(function () { if (owner.scene && owner.scene.startCase) owner.scene.startCase(q.lv, q.idx); });
                    return true;
                }
            }
            return true;
        };
        p._cases = { cards: cards, sc: sc, holder: holder, gTop: gTop, gBot: gBot, gW: gW, c: c, setY: function (v) { sc.y = Math.max(sc.min, Math.min(sc.max, v)); holder.setPositionY(sc.y); } };
        p.place(pqY + pqH / 2, -FH / 2);
        p.open();
        return p;
    }

    // ================================================================ GIỚI THIỆU CHƯƠNG (PA2 trang sổ - anh chọn 02/12)
    /**
     * Mockup: manor-art/mk0212/mk_ch.png cột phải (màn 570 x 1000 px tờ, x 825..1395 -> KM = 1080 / 570). Toạ độ khối đo trên tờ, quy
     * về đv quanh TÂM TRANG (tờ x 1109,5, y 594,5): Hale ló sau trục trên (hale_peek), bóng thoại g_bubble câu ngắn, trang giấy ch_page
     * giữa 2 trục gỗ ch_rod (Codex theo tờ), CHAPTER n + tên chương, hoa văn, tranh = nền ch_sky + toà nhà g_bN trong khung ch_frame,
     * mục tiêu (kính lúp | "Solve 10 cases to unlock the Ballroom."), thanh n / 10, nút LET'S GO. Nền = sảnh thật phủ tối.
     * Hoạt cảnh (anh 02/12): cuộn kín (2 trục sát nhau giữa trang) -> 2 trục lăn ra trên / dưới 0,6 s, lòng giấy cắt theo khe giữa 2 trục
     * (ClippingNode, stencil chữ nhật vẽ 1 lần, chỉ đổi scaleY) -> Hale trồi + nảy ở mép trên -> bóng thoại bung -> LET'S GO.
     * LET'S GO: cuộn ngược nhanh 0,35 s rồi vào vụ đầu chưa giải của chương. Back = đóng, ở lại sảnh.
     */
    function story(owner, c, onDone) {
        var T = MNText.T, W = owner.W, TY = owner.TY, Bo = owner.B || 0, cx = W / 2, KM = 1080 / 570;
        var p = fullPop(owner, 175), chD = MNProgress.chapter(c);
        p.open = function () {
            owner.pops.push(p);
            p.dim.runAction(cc.fadeTo(0.25, p.dimTo));
            MNSound.play('popup');
            return p;
        };
        // khối tờ: đỉnh Hale (tờ y 171) .. đáy nút (950) = 1476 đv, tâm khối cao hơn tâm trang 64 đv; co đều khi màn thấp / hẹp
        var f = Math.min(1, (TY - Bo - 40) / 1476, (W - 20) / 1080);
        // tâm khối ở 54,85 % chiều cao màn tính từ trên như tờ (khối tờ lệch dưới); màn dài / thấp giữ cùng tỉ lệ vùng an toàn
        var pcY = Bo + (TY - Bo) * 0.4515 - 64 * f;
        var X = function (sx) { return cx + (sx - 1109.5) * KM * f; }, Y = function (sy) { return pcY + (594.5 - sy) * KM * f; };
        var Lb = function (str, capTo, col, o) { return lab(str, capTo * KM * f / KS, col, o); };     // cỡ = chữ hoa px tờ PA2
        var root = new cc.Node();
        root.setCascadeOpacityEnabled(true);
        p.box.addChild(root, 5);
        // ---- trang giấy + nội dung trong khe cắt (ClippingNode)
        var PW = 972 * f, yTop = Y(377), yBot = Y(822), RH = 59 * f, gap = yTop - yBot, mid = (yTop + yBot) / 2;
        var clip = null, cont = new cc.Node(), st0 = null;
        cont.setCascadeOpacityEnabled(true);
        if (typeof cc.ClippingNode === 'function' && typeof cc.DrawNode === 'function') {
            st0 = new cc.DrawNode();
            st0.drawPoly([cc.p(-PW / 2 - 12, -gap / 2), cc.p(PW / 2 + 12, -gap / 2), cc.p(PW / 2 + 12, gap / 2), cc.p(-PW / 2 - 12, gap / 2)],
                cc.color(255, 255, 255, 255), 0, cc.color(255, 255, 255, 255));
            st0.setPosition(cx, mid);
            st0.setScaleY(0.001);
            clip = new cc.ClippingNode(st0);
            clip.setCascadeOpacityEnabled(true);
            clip.addChild(cont);
            root.addChild(clip, 2);
        } else root.addChild(cont, 2);
        var add = function (n, x, y, z) { n.setPosition(x, y); cont.addChild(n, z === undefined ? 3 : z); return n; };
        // trang ch_page 928 x 1336: rộng = trang tờ (viền chỉ 2 bên giữ), cắt GIỮA ảnh đúng cao khe (mép trên / dưới nằm dưới trục)
        var pg = MNArt.sprite('ch_page'), pgs = pg.getContentSize(), pk = PW / pgs.width, ph = Math.min(pgs.height, (gap + RH) / pk);
        pg.setTextureRect(cc.rect(0, (pgs.height - ph) / 2, pgs.width, ph));
        pg.setScale(pk);
        add(pg, cx, mid, 1);
        // CHAPTER n (chữ hoa 17 px tờ) + tên chương (27 px tờ, 1 dòng, co theo bề ngang trong trang)
        var t1 = add(Lb(MNText.fmt(T.chapterNo, c), 17, NAVY), cx, Y(404));
        var t2 = Lb(chName(c).toUpperCase(), 28, NAVY);
        MNArt.fit(t2, PW * 0.84);
        add(t2, cx, Y(441));
        add(MNArt.sprite('c_sv_divider', 330 * f), cx, Y(476));
        // tranh chương vẽ liền (Codex, anh 03/12): ch_picN phủ đúng lỗ khung (lỗ 503 x 226 / 566 x 287 của ch_frame). Đủ 15 tranh trong
        // gói -> bỏ nhánh ghép cũ ch_sky + toà nhà (kiểm toán dung lượng 07/12: ch_sky không bao giờ nạp, đã xoá)
        var FW = 707 * f, fk = FW / 566, HW = 503 * fk + 4, HH = 226 * fk + 4, fy = Y(591.5), bd = null;
        var sky = MNArt.sprite(PICS[(c - 1) % 15]);
        sky.setScale(HW / sky.getContentSize().width, HH / sky.getContentSize().height);
        add(sky, cx, fy, 2);
        var fr = add(MNArt.sprite('ch_frame', FW), cx, fy, 4);
        // mục tiêu: kính lúp | vạch | 2 dòng chữ
        add(MNArt.sprite('ld_glass', 104 * f), X(964.5), Y(721.5));
        add(MNArt.sprite('g_h4_vdiv', 0, 92 * f), X(1021), Y(721.5));
        var goal = c < MNProgress.chapters() ? MNText.fmt(T.chGoal, chD.n, T.chPlace[c % T.chPlace.length]) : MNText.fmt(T.chGoalLast, chD.n);
        var gt = Lb(goal, 16, NAVY, { align: 'left' });          // 2 dòng ngắt sẵn như tờ (chGoal có xuống dòng)
        gt.setAnchorPoint(0, 0.5);
        MNArt.fit(gt, 560 * f, 118 * f);
        add(gt, X(1039), Y(721.5));
        // thanh 3 lớp (rãnh < ruột ProgressTimer) + viên "n / N" cuối thanh như tờ
        // (07/12 "thanh progress có méo đầu không, đã thẳng slot 0/10 chưa"): rãnh kéo tới TÂM viên số (đầu phải rãnh nằm hẳn dưới viên,
        // không lộ trên / dưới viên); ruột 3 đoạn từ đầu trái rãnh tới mép trái viên + 8 đv (100 % = chạm vào dưới viên)
        var pw = 206 * f, ph = 61 * f, pX = X(1254.5), gx0 = X(910), bh = 40 * f, by = Y(780), bw = pX - gx0, bx = gx0 + bw / 2;
        add(MNPopups.pill('g_bar_gr', bw, bh), bx, by, 3);       // rãnh slice3: 2 đầu không méo
        var fw = pX - pw / 2 + 8 * f - (gx0 + 2 * f), fl = MNPopups.bar3('g_bar_fill', fw, bh - 6 * f);          // ruột 3 đoạn: đầu bo không méo
        fl.setPercentage(100 * chD.done / Math.max(1, chD.n));
        add(fl, gx0 + 2 * f + fw / 2, by + MNPopups.barFillY(bh), 4);
        var pl = add(MNPopups._slice3('c_pill_time', pw, ph, 90), pX, by + MNPopups.barFillY(bh), 5);      // tâm viên = tâm phần thấy của rãnh
        var pt = Lb(chD.done + ' / ' + chD.n, 15, C.white, { font: 'round', outline: C.shadow });
        MNArt.fit(pt, 170 * f);
        add(pt, pX, pl.getPositionY() + MNPopups.pillFaceY(ph) - MNPopups.capDy('round', pt._fs * pt.getScaleY()), 6);     // giữa MẶT viên (chữ hoa)
        // ---- 2 trục (slice3: giữ 2 đầu vàng 81 px ảnh, giãn thân gỗ) đè mép trên / dưới trang
        var RW = 1014 * f, rT = MNPopups._slice3('ch_rod', RW, RH, 81), rB = MNPopups._slice3('ch_rod', RW, RH, 81);
        root.addChild(rT, 6); root.addChild(rB, 6);
        // ---- Hale ló sau trục trên + bóng thoại (ẩn tới khi mở xong)
        // Hale ĐÚNG tờ (anh 03/12 "ghép chưa chuẩn, lộ vết cắt, đè chữ"): khớp điểm đặc trưng SIFT hale_peek -> tờ (58 điểm khớp,
        // tools/mn/ch_measure.py) = rộng 285,8 px tờ, tâm (920,1, 298,0), NGHIÊNG 10,3 độ thuận chiều kim đồng hồ như tờ; đáy dưới
        // trục, khuất SAU trang giấy (z 1 < khe giấy z 2 < trục z 6): tay + kính tì lên trục, không đè CHAPTER / tên chương / tranh
        // (anh 09/12 "nhìn rõ người bị cắt ở góc popup, nên đẩy vào sau popup"): bản tờ để Hale thò ra NGOÀI đầu trục trái (mép trái
        // ở dòng trục x 775 < đầu trục 842) -> vết cắt thẳng lộ ở góc. Dời vào + co 0,9: mép trái Hale x 857 (> mép trang 853), ở dòng
        // trục x 873 - cả vết cắt khuất sau trục / trang (đo xoay 10,3 độ trên ảnh, manor-art/lob0912/bub)
        var hl = MNArt.sprite('hale_peek', 257.2 * KM * f), hx = X(1000.1), hy = Y(311);
        hl.setRotation(10.3);
        hl.setPosition(hx, hy - 140 * f); hl.setOpacity(0);
        root.addChild(hl, 1);
        // bóng thoại ĐÚNG tờ (anh 03/12 "box chat ko giống mockup, chữ bị đè ra ngoài"): ch_bubble (Codex theo tờ, đuôi trái-dưới trỏ
        // Hale). Thân bóng (không đuôi) khớp hộp thân trên tờ x 1066..1379, y 191..329 (tools/mn/cut_chapter_kit2.py đo cả 2);
        // ảnh: thân x 28..1074 / y 4..462 trong 1079 x 474. Chữ như tờ: chữ hoa 17 px tờ, canh TRÁI, khối bắt đầu x 1110, rộng
        // <= 245 px tờ, tâm khối giữa thân; dài quá thì co cả khối trong thân (lề >= 12 px tờ).
        // 09/12: Hale dời vào -> bóng hẹp lại, cao hơn: Codex vẽ lại ch_bubble cùng kiểu, thân 1,66 : 1 (ảnh 720 x 473: thân x 1..717,
        // y 2..433, đuôi trái-dưới chóp (7, 470) trỏ kính lúp Hale). Thân trên tờ x 1116..1388, y 162..328 (co đều, không méo; góc
        // trái-dưới bo tròn chạm vừa kính lúp - đầu Hale chỉ tới x 1070).
        var BB = { x0: 1116, x1: 1388, y0: 162, y1: 328 }, bsx = (BB.x1 - BB.x0) * KM * f / 716, bsy = (BB.y1 - BB.y0) * KM * f / 431;
        var bb = new cc.Node(), bspr = MNArt.sprite('ch_bubble'), bw2 = (BB.x1 - BB.x0) * KM * f / 2, bh2 = (BB.y1 - BB.y0) * KM * f / 2;
        bb.setCascadeOpacityEnabled(true);
        bb.setContentSize(cc.size(2 * bw2, 2 * bh2));     // hộp bb = thân bóng; neo giữa (bung / thu quanh tâm thân)
        bb.setAnchorPoint(0.5, 0.5);
        bspr.setScale(bsx, bsy);
        bspr.setPosition(bw2 + 1 * bsx, bh2 - 19 * bsy);     // tâm ảnh so tâm thân: +1 phải, 19 xuống (đuôi dưới)
        bb.addChild(bspr, 0);
        bb.setPosition(X((BB.x0 + BB.x1) / 2), Y((BB.y0 + BB.y1) / 2)); bb.setScale(0.01);
        var t3 = Lb(T.chStory[(c - 1) % T.chStory.length], 17, NAVY, { w: (BB.x1 - BB.x0 - 2 * 26) * KM * f, align: 'left' });
        MNArt.fit(t3, (BB.x1 - BB.x0 - 2 * 26) * KM * f, (BB.y1 - BB.y0 - 2 * 10) * KM * f);     // 4-5 dòng (bước 28,7), lề ngang >= 26, dọc >= 10 px tờ
        t3.setAnchorPoint(0.5, 0.5);                       // khối chữ (canh trái trong khối) nằm GIỮA thân bóng
        t3.setPosition(bw2, bh2);
        bb.addChild(t3, 3);
        bb._t = t3; bb._spr = bspr;
        root.addChild(bb, 7);
        // ---- LET'S GO
        var nc = nextCase(c), gb = MNPopups._slice3('c_btn_green', 707 * f, 150 * f, 150);
        var gl2 = MNArt.label(T.letsGo, Math.round(92 * f), C.cream, { font: 'black', outline: C.shadow });
        MNArt.fit(gl2, 600 * f, 140 * f);
        gl2.setPosition(gb.getContentSize().width / 2, gb.getContentSize().height / 2 + 3 * f);
        gb.addChild(gl2, 3);
        var close = null;
        var go = MNPopups._nodeBtn(p, gb, cx, Y(910.5), function () {
            if (!p._ready || p._closing) return;
            close(function () { if (nc && owner.scene && owner.scene.startCase) owner.scene.startCase(nc.lv, nc.idx); else if (onDone) onDone(); });
        }, 9);
        go.on = false; gb.setScale(0.01);
        // ---- hoạt cảnh mở / đóng: 1 nút update đặt trục + khe theo cùng một e -> mép giấy luôn khớp trục
        var openTo = function (e) {
            rT.setPosition(cx, mid + RH * 0.42 + (yTop - mid - RH * 0.42) * e);
            rB.setPosition(cx, mid - RH * 0.42 + (yBot - mid + RH * 0.42) * e);
            if (st0) st0.setScaleY(Math.max(0.001, e));
            if (clip) clip._clipRect = [cx - PW / 2 - 12, mid - gap * Math.max(0.001, e) / 2, cx + PW / 2 + 12, mid + gap * Math.max(0.001, e) / 2];   // harness vẽ khe
            p._open = e;
        };
        var ease = function (t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; };
        var run = function (dur, from, to, done) {
            var t0 = Date.now(), U = cc.Node.extend({ update: function () {
                var t = Math.min(1, (Date.now() - t0) / 1000 / dur);
                openTo(from + (to - from) * ease(t));
                if (t >= 1) { this.unscheduleUpdate(); if (done) done(); }
            } });
            var u = new U(); p.box.addChild(u); u.scheduleUpdate();
        };
        openTo(0);
        rT.setScale(0.9); rB.setScale(0.9);
        var reveal = function () {
            hl.runAction(cc.spawn(cc.fadeIn(0.2), cc.moveTo(0.45, cc.p(hx, hy)).easing(cc.easeBackOut())));
            bb.runAction(cc.sequence(cc.delayTime(0.3), cc.scaleTo(0.3, 1).easing(cc.easeBackOut())));
            gb.runAction(cc.sequence(cc.delayTime(0.6), cc.scaleTo(0.28, 1).easing(cc.easeBackOut()), cc.callFunc(function () {
                go.on = true; p._ready = true;
                MNUi.Fx.breathe(gb, 0.035, 1.4, 0, [1, 1]);
            })));
        };
        root.runAction(cc.sequence(cc.delayTime(0.12), cc.callFunc(function () {
            rT.runAction(cc.scaleTo(0.15, 1)); rB.runAction(cc.scaleTo(0.15, 1));
        }), cc.delayTime(0.15), cc.callFunc(function () { run(0.6, 0, 1, reveal); })));
        close = function (after) {
            if (p._closing) return;
            p._closing = true; go.on = false;
            hl.runAction(cc.fadeOut(0.15)); bb.runAction(cc.scaleTo(0.15, 0.01)); gb.stopAllActions(); gb.runAction(cc.scaleTo(0.15, 0.01));
            run(0.35, p._open === undefined ? 1 : p._open, 0, function () {
                rT.runAction(cc.fadeOut(0.15)); rB.runAction(cc.fadeOut(0.15));
                p.dim.runAction(cc.fadeOut(0.18));
                p.layer.runAction(cc.sequence(cc.delayTime(0.2), cc.callFunc(function () { p.close(); if (after) after(); })));
            });
        };
        MNProgress.seeChapter(c);
        // chạm (anh 07/12 "popup này cho bấm ra ngoài để tắt"): ngoài trang + 2 trục + Hale + bóng thoại + nút LET'S GO = đóng như Back
        // (cuộn ngược, không vào vụ); trong khối thì để nút xử lý. Đang mở / đóng: nuốt mọi chạm (không chạm kép).
        var boxOf = function (n) {
            if (!n || !n.getParent()) return null;
            var cs = n.getContentSize(), ap = n.getAnchorPoint ? n.getAnchorPoint() : { x: 0.5, y: 0.5 }, w = cs.width * Math.abs(n.getScaleX()), h = cs.height * Math.abs(n.getScaleY());
            var o = n.getParent().convertToWorldSpace(cc.p(0, 0)), q = p.box.convertToWorldSpace(cc.p(0, 0));
            var x = o.x - q.x + n.getPositionX(), y = o.y - q.y + n.getPositionY();
            return { x0: x - ap.x * w, x1: x - ap.x * w + w, y0: y - ap.y * h, y1: y - ap.y * h + h };
        };
        var inside = function (x, y) {
            var R = [{ x0: cx - PW / 2 - 12, x1: cx + PW / 2 + 12, y0: yBot - RH, y1: yTop + RH }, boxOf(hl), boxOf(bb), boxOf(gb), boxOf(rT), boxOf(rB)];
            for (var i = 0; i < R.length; i++) if (R[i] && x >= R[i].x0 && x <= R[i].x1 && y >= R[i].y0 && y <= R[i].y1) return true;
            return false;
        };
        var down = null;
        p.onTouch = function (phase, x, y) {
            if (!p._ready || p._closing) return true;
            if (phase === 'began') { down = !inside(x, y); return down; }
            if (down && phase === 'ended') { down = null; if (!inside(x, y)) close(onDone); return true; }
            return !!down;
        };
        p._inside = inside;
        p.onBack = function () { close(onDone); };
        p.closeFx = function (after) { close(after); };
        p.open();
        p._t3 = t3;
        p._parts = { _pcY: pcY, rT: rT, rB: rB, clip: clip, page: pg, hale: hl, bubble: bb, title: t2, chap: t1, goal: gt, pill: pl, frame: fr, sky: sky, bld: bd,
                     go: go, gap: [yBot, yTop], f: f, RH: RH, PW: PW };
        return p;
    }

    /**
     * Sảnh: chương đang chơi chưa xem lời dẫn -> nạp ảnh nền rồi mở (không chồng popup khác). Chương >= 2 cần tranh ch_picN của nhóm
     * lazy 'map' (07/12): chưa có thì tải NGẦM (không popup), xong mà sảnh còn đứng không popup thì mở; lỗi / mất mạng thì để lần sau.
     */
    function autoStory(owner) {
        if (owner.pops && owner.pops.length) return false;
        var c = MNProgress.curChapter();
        if (MNProgress.chapter(c).seen) return false;
        if (c > 1 && !MNEvent.hasPart('map')) {
            MNEvent.prefetch('map', function (ok) {
                if (ok && !owner._dead && owner.getParent && owner.getParent() && (!owner.pops || !owner.pops.length)) autoStory(owner);
            });
            return false;
        }
        ready(owner, function () { if (!owner.pops || !owner.pops.length) story(owner, c); }, true);
        return true;
    }
    /** Ảnh nhóm 'chapter' (preload.json) đã trong cache -> cb ngay; chưa -> nạp nền, quá 0,3 s thì hiện viên "Đang tải" giữa màn. */
    /** Nạp trước nhóm ảnh (mặc định 'chapter'; sự kiện thêm 'xmas' SAU khi đã tải nhóm lazy - MNEvent.ensure); chậm > 0,3 s thì hiện viên "Đang tải". */
    function ready(owner, cb, quiet, group) {
        group = group || 'chapter';
        if (MNArt.preloadCached(group)) { cb(); return; }
        var pill = null, done = false;
        if (!quiet) owner.st.runAction(cc.sequence(cc.delayTime(0.3), cc.callFunc(function () {
            if (done) return;
            pill = new cc.Node();
            var bg = MNPopups._slice3('c_pill_time', 340, 76, 90), t = MNArt.label(MNText.T.loading + '...', 34, C.white, { font: 'round', outline: C.shadow });
            pill.addChild(bg); pill.addChild(t);
            pill.setPosition(owner.W / 2, ((owner.TY || owner.H) + (owner.B || 0)) / 2);
            owner.st.addChild(pill, 900);
            t.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.5, 120), cc.fadeTo(0.5, 255))));
        })));
        MNArt.preload(group, { par: 2, host: owner.st, done: function () {
            done = true;
            if (pill) pill.removeFromParent(true);
            cb();
        } });
    }
    /** Nút CHAPTERS: bản đồ + nhà + tranh chương 2..15 = nhóm lazy 'map' (07/12) - chưa có thì popup tải (như Noel), xong mới vào. */
    function open(owner) {
        MNEvent.ensurePart(owner, 'map', function () {
            ready(owner, function () { ready(owner, function () { map(owner); }, false, 'map'); });
        });
    }

    return { chName: chName, map: map, open: open, story: story, autoStory: autoStory, ready: ready, nextCase: nextCase, cases: cases, KS: KS };
})();
