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
    /*
     * Tải theo chương (anh 12/12 "nên tải mỗi chương, không nên tải tất đầu game, chương đầu có sẵn trong game"): chương 1 + mọi ảnh
     * dùng chung (sảnh, bàn, popup, truyện mở đầu, bản đồ mảnh 1 + dải lá + toà + hạt thời tiết) nằm trong gói chính; chương n >= 2 =
     * nhóm lazy 'c<n>' (cdn-parts.json): tranh ch_pic<n> + mảnh nền bản đồ có toà thấp nhất là chương n (+ ảnh truyện của chương sau
     * này). Sảnh tải NGẦM 2 chương kế chương đang chơi; mảnh nền chưa tải -> bản xem trước g_jml<i> (1/4 cỡ, gói chính) nhuộm tối +
     * sương dày (vùng xa còn khoá vốn tối, mù), tải xong mà bản đồ còn mở thì thay ảnh nét ngay.
     */
    var TILE_CH = [0, 1, 3, 5, 8, 10, 13, 15];          // mảnh nền i (1..7) thuộc nhóm chương TILE_CH[i] (1 = gói chính)
    function part(c) { return 'c' + c; }
    function hasCh(c) { return c <= 1 || MNEvent.hasPart(part(c)); }
    /** Tải ngầm nhóm chương c (> 1, <= 15) rồi c + 1...: chuỗi n nhóm, mỗi nhóm xong mới sang nhóm sau. */
    function prefetchFrom(c, n, cb) {
        if (n <= 0 || c > MNProgress.chapters()) return;
        if (c <= 1 || hasCh(c)) { prefetchFrom(c + 1, n - 1, cb); return; }
        MNEvent.prefetch(part(c), function (ok) { if (cb) cb(c, ok); if (ok) prefetchFrom(c + 1, n - 1, cb); });
    }
    /** Sảnh / bản đồ: tải ngầm nhóm của chương đang chơi + 2 chương kế (đã có thì bỏ qua). */
    function prefetchNext(cb) { prefetchFrom(Math.max(2, MNProgress.curChapter()), 3, cb); }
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
        // tâm đường lát THẬT mỗi 50 đv từ đáy bản đồ (tools/mn/jmap4.py measure -> path_real.json): Hale đi bộ bám đường (anh 14/12)
        ROAD: [589,590,595,608,625,651,699,758,799,829,857,873,869,853,818,752,679,614,529,438,364,304,258,235,230,241,277,327,388,449,493,524,538,540,540,540,540,540,540,530,471,380,305,256,234,227,235,250,276,344,439,551,666,753,806,849,878,879,868,848,813,769,700,607,552,541,540,540,540,540,540,540,549,571,609,663,753,818,838,840,810,759,687,587,505,422,336,287,257,241,239,254,282,327,396,458,498,524,536,540,540,540,540,540,540,531,502,444,372,302,240,212,220,249,289,367,470,563,632,707,775,810,830,835,818,779,729,673,625,582,553,542,540,540,540,540,540,540,549,575,627,706,765,817,851,851,827,776,693,618,558,480,395,317,263,246,240,254,284,320,380,455,499,523,537,540,540,540,540,540,540,533,502,437,353,292,257,240,252,286,326,411,520,588,657,748,803,834,852,854,835,795,750,695,631,584,555,542,540,540,540,540,540,540,547,557,605,683,728,757,792,818,794,729,679,613,511,438,411,345,262,236,230,247,288,344,404,451,493,526,539,540,540,540,540,540,540,533,513,473,419,349,271,226,209,212,230,264,309,357,405,451,494,526,540,545,540,540,540,540,540,540,540,540,540],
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
        var tiles = [];
        var tile = function (i) {          // i 0..NP-1: ảnh nét (nhóm chương đã có) | bản xem trước nhuộm tối + 2 lớp sương
            var t = tiles[i];
            if (t) { if (t.real) return; if (t.sp.getParent()) t.sp.removeFromParent(true); for (var f = 0; f < t.fog.length; f++) t.fog[f].removeFromParent(true); }
            var real = hasCh(TILE_CH[i + 1]) || !MNArt.has('g_jml' + (i + 1));
            var pc = MNArt.sprite(real ? 'g_jm' + (i + 1) : 'g_jml' + (i + 1)), pcs = pc.getContentSize(), fog = [];
            pc.setAnchorPoint(0.5, 0);
            pc.setScale(1080 * s / pcs.width, (JM.PH * s + (i < JM.NP - 1 ? 2 : 0)) / pcs.height);     // lấn 2 đv lên mảnh trên: không hở vệt
            pc.setPosition(cx, i * JM.PH * s);
            mapN.addChild(pc, 0);
            if (!real) {
                pc.setColor(cc.color(118, 122, 146));
                for (var g = 0; g < 2 && MNArt.has('g_fog'); g++) {
                    var fg = MNArt.sprite('g_fog', 1500 * s);
                    fg.setPosition(cx + (g ? 120 : -120) * s, (i + 0.3 + 0.45 * g) * JM.PH * s);
                    fg.setOpacity(200);
                    mapN.addChild(fg, 2);      // trên biển SẮP RA MẮT (z 1): biển gắn cổng nằm dưới mây như lâu đài
                    fog.push(fg);
                }
            }
            tiles[i] = { sp: pc, fog: fog, real: real };
        };
        for (var i = 0; i < JM.NP; i++) tile(i);
        // tải ngầm chương đang chơi + 2 chương kế; nhóm về lúc bản đồ còn mở -> thay mảnh nền + bản soi gương mép trên
        prefetchNext(function (c, ok) {
            if (!ok || p.closed || !mapN.getParent()) return;
            for (var q = 1; q < TILE_CH.length; q++) if (TILE_CH[q] === c) { tile(q - 1); if (q === JM.NP && tiles[q - 1].real && mirrorTop) mirrorTop(); }
        });
        var mirrorTop = null;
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
                return sp;
            };
            mirror('g_jm1', false);
            // mép trên: soi gương mảnh trên cùng (chưa tải: bản xem trước, tối như mảnh đó)
            var topM = null;
            mirrorTop = function () {
                if (topM && topM.getParent()) topM.removeFromParent(true);
                var real = tiles[JM.NP - 1].real;
                topM = mirror(real ? 'g_jm' + JM.NP : 'g_jml' + JM.NP, true);
                if (!real && topM) topM.setColor(cc.color(118, 122, 146));
            };
            mirrorTop();
        }
        // ---- 15 toà
        // reveal: chương mới chưa xem trên bản đồ -> cuộn từ toà trước sang + Hale đi bộ sang (anh 12/12) rồi bật popup chương
        var seen = MNSave.get().mapSeen | 0, reveal = cur > 1 && cur > seen ? cur : 0, hit = [], hale = null;
        // rương nhỏ của toà đã nhận (chạm rương / nhận trong bảng chương) -> gỡ rương + tia
        var chestSync = function () {
            for (var q = 0; q < hit.length; q++) { var hq = hit[q];
                if (hq.chest && !MNProgress.chapChest(hq.c).ready) { hq.chest.node.removeFromParent(true); hq.chest.ray.removeFromParent(true); hq.chest = null; } }
        };
        owner._mapChestSync = chestSync;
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
            var p = jpill('g_jp_prog', x - dx, y, str, JM.JP[4] + 14, done ? JM.JP[5] - 84 : JM.JP[5] - 14);
            if (done) {
                var ck = MNArt.sprite('g_jcheck', 50 * s);
                ck.setPosition(p.x + p.w / 2 - 50 * s, y + 2 * s);      // anh 14/12: dịch trái, vừa che mép phải mặt viên mapN.addChild(ck, 22); gN.push(ck);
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
                // anh 15/12: rương chương chưa mở (đóng app / bỏ qua lúc xong chương) -> rương nhỏ lắc ngay SAU viên CÁC VỤ (lấn 10 đv vào
                // đầu bo phải của viên, ngoài vùng chữ), chạm = mở rương; mở xong thì gỡ
                if (MNProgress.chapChest(c).ready) {
                    var rcw = 84 * s, rc = MNArt.sprite('g_chest', rcw), rch = MNArt.h(rc);
                    var rcx = Math.min(W - rcw / 2 - 6, cb.x + cb.w / 2 + rcw / 2 - 10 * s), rcy = py + 4 * s;
                    rc.setPosition(rcx, rcy); mapN.addChild(rc, 22);
                    rc.runAction(cc.repeatForever(cc.sequence(cc.delayTime(1.0), cc.rotateTo(0.1, 9), cc.rotateTo(0.2, -9), cc.rotateTo(0.1, 0))));
                    // anh 15/12 "rương cạnh nút các vụ khi rung cũng có ánh sáng xoay vòng đằng sau" (như rương cạnh thanh tiến độ)
                    var rr = MNArt.sprite('c_rays', rcw * 1.9);
                    rr.setPosition(rcx, rcy - rch * 0.04); rr._op = 210; rr.setOpacity(210); mapN.addChild(rr, 21);
                    rr.runAction(cc.repeatForever(cc.rotateBy(6, 360)));
                    h.chest = { x: rcx, y: rcy, w: Math.max(rcw + 16 * s, 96), h: Math.max(rch + 16 * s, 96), node: rc, ray: rr };
                    gN.push(rr); gN.push(rc);
                }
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
                    // anh 15/12 "thám tử đi trên đường vẫn bị đè dưới các nút của toà": Hale (+ bóng) trên MỌI lớp bản đồ - bảng tên / viên
                    // d/10 / CASES / tick (z 20..22); khung trên dưới bản đồ nằm ở p.box (z 30) nên vẫn che Hale khi cuộn ra mép
                    mapN.addChild(hale, 24);
                    // bóng đất dưới chân (anh 09/12 "thám tử không có bóng nên trông hơi giả"): bóng mềm Codex g_hshadow, tâm theo hai bàn
                    // chân (ảnh hale_full 349 x 503: chân x 101..291, đáy y 499), lệch phải 16 px ảnh (nắng trên trái), rộng 300 px ảnh, dày x 1,5 (dẹt ~3 : 1), tâm cao hơn đáy chân 12 px ảnh
                    if (MNArt.has('g_hshadow')) {
                        var hk = d[5] * s / 503, fsx = (196 - 174.5) * hk * (d[2] === 'L' ? -1 : 1);
                        var hsd = MNArt.sprite('g_hshadow', 300 * hk);
                        hsd.setScaleY(hsd.getScaleY() * 1.5);                    // bóng mềm (không viền): dày lên cho rõ trên đường lát sáng
                        hsd.setPosition(X(d[3]) + fsx + 16 * hk, d[4] * s + 12 * hk);
                        mapN.addChild(hsd, 23);
                        h.shadow = hsd;
                    }
                    if (c === reveal) {
                        // anh 12/12: Hale đứng ở toà chương trước, chờ cuộn tới rồi đi bộ sang toà mới (nhấp nhô theo bước)
                        hale._fy = hale.getPositionY();
                        // anh 14/12 "đi thẳng, không bám đường": đi bộ theo TÂM ĐƯỜNG (JM.ROAD) từ chỗ đứng chương trước tới chỗ mới, nhấp nhô
                        // theo bước, quay mặt theo hướng đi; bóng đất đi cùng
                        var dp = JM.S[c - 2], rx = function (y) { var R = JM.ROAD, f = Math.max(0, Math.min(R.length - 1.001, y / 50)), i0 = Math.floor(f); return R[i0] + (R[i0 + 1] - R[i0]) * (f - i0); };
                        var wp = [[dp[3], dp[4]]];
                        for (var ry = Math.ceil(dp[4] / 50) * 50; ry < d[4]; ry += 50) wp.push([rx(ry), ry]);
                        wp.push([d[3], d[4]]);
                        var cum = [0];
                        for (var wq = 1; wq < wp.length; wq++) cum.push(cum[wq - 1] + Math.sqrt(Math.pow(wp[wq][0] - wp[wq - 1][0], 2) + Math.pow(wp[wq][1] - wp[wq - 1][1], 2)));
                        var WL = cum[cum.length - 1], WD = Math.max(1.6, Math.min(3.2, WL / 650)), wsh = h.shadow, hso = wsh ? [wsh.getPositionX() - hale.getPositionX(), wsh.getPositionY() - hale.getPositionY()] : null;      // h là biến vòng lặp: giữ bóng riêng
                        var at = function (u) {      // u 0..1 theo quãng đường -> [x, y, hướng ngang]
                            var L0 = u * WL, k = 1;
                            while (k < cum.length - 1 && cum[k] < L0) k++;
                            var g = (L0 - cum[k - 1]) / Math.max(1e-6, cum[k] - cum[k - 1]);
                            return [wp[k - 1][0] + (wp[k][0] - wp[k - 1][0]) * g, wp[k - 1][1] + (wp[k][1] - wp[k - 1][1]) * g, wp[k][0] - wp[k - 1][0]];
                        };
                        var place = function (u, bob) {
                            var q = at(u), hx = X(q[0]), hy = q[1] * s;
                            hale.setPosition(hx, hy + bob);
                            if (Math.abs(q[2]) > 4) hale.setScaleX(Math.abs(hsx) * (q[2] < 0 ? -1 : 1));
                            if (hso) wsh.setPosition(hx + hso[0], hy + hso[1]);
                        };
                        hale.stopAllActions();
                        place(0, 0);
                        var hw = hale, sx0 = hsx, sy0 = hsy;
                        mapN.runAction(cc.sequence(cc.delayTime(1.3), cc.callFunc(function () {
                            var t0 = Date.now(), Wk = cc.Node.extend({ update: function () {
                                var e = Math.min(1, (Date.now() - t0) / 1000 / WD), u = e < 0.5 ? 2 * e * e : 1 - Math.pow(-2 * e + 2, 2) / 2;      // êm 2 đầu
                                place(u, Math.abs(Math.sin(e * WD * Math.PI * 2.5)) * 10 * s * (e < 1 ? 1 : 0));
                                if (e >= 1) {
                                    this.unscheduleUpdate();
                                    hw.setScaleX(sx0); MNSound.play('place');
                                    hw.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(1.3, sx0, sy0 * 1.018).easing(cc.easeSineInOut()), cc.scaleTo(1.3, sx0, sy0).easing(cc.easeSineInOut()))));
                                }
                            } });
                            var wk = new Wk(); mapN.addChild(wk); wk.scheduleUpdate();
                        })));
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
        // anh 15/12 "đến chap cuối là 15 nhưng phía sau lại thấy lâu đài bí ẩn, khó hiểu": biển gỗ SẮP RA MẮT chắn cổng lâu đài (g_jm7: cổng
        // tâm x 547). Anh 15/12 lần 2 "chữ cao, chưa bám bảng; 2 dây xích nối từ hư vô": k_sign vẽ lại (Codex) - bỏ xích, 2 bản lề sắt
        // bắt vít ngang ra 2 bên, bắt lên 2 cột cổng (đầu bản lề ở 547 +/- 150 đv = giữa thân 2 cột). Mặt ván đo trên ảnh 761 x 383:
        // x 111..650, y 73..280 -> tâm ván cao hơn tâm ảnh 0,039 cao; chữ giữa mặt ván. Biển đứng yên (bắt vít, không lắc)
        if (MNArt.has('k_sign')) {
            var sgN = new cc.Node(), sgn = MNArt.sprite('k_sign', 300 * s), sgw = MNArt.w(sgn), sgh = MNArt.h(sgn);
            sgN.setCascadeOpacityEnabled(true);
            sgN.addChild(sgn, 0);
            var sgl = MNArt.label(T.soon, 60 * s, IVORY, { font: 'black', outline: C.shadow });
            MNArt.fit(sgl, sgw * 0.708 * 0.84, sgh * (207 / 383) * 0.5);
            sgl.setPosition(0, sgh * 0.039 - MNPopups.capDy('black', sgl._fs * sgl.getScaleY()));
            sgN.addChild(sgl, 1);
            // anh 15/12 "biển gắn ở tượng (cổng) thì cùng ở bên dưới mây": z 1 = ngay trên mảnh nền (z 0), dưới sương mảnh xem trước (z 2)
            sgN.setPosition(X(547), 12836 * s); mapN.addChild(sgN, 1);
        }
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
                if (a !== G.a) { G.a = a; for (var gj = 0; gj < G.ns.length; gj++) G.ns[gj].setOpacity(G.ns[gj]._op ? Math.round(a * G.ns[gj]._op / 255) : a); }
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
            var hy0 = hale && hale._fy !== undefined ? hale._fy : hale && hale.getPositionY();      // chỗ Hale đứng sau khi đi bộ sang
            if (c === cur && hale) { lo = Math.min(lo, hy0); hi = Math.max(hi, hy0 + JM.S[c - 1][5] * s); }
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
            for (var kr = 0; kr < hit.length; kr++) {
                var hr = hit[kr].chest;
                if (hr && hr.node.getParent() && Math.abs(x - hr.x) < hr.w / 2 && Math.abs(my - hr.y) < hr.h / 2) {
                    MNSound.play('button');
                    MNMeta.chest(owner, chestSync, hit[kr].c);
                    return true;
                }
            }
            for (var kb = 0; kb < hit.length; kb++) {
                var hb = hit[kb].cb;
                if (hb && Math.abs(x - hb.x) < hb.w / 2 && Math.abs(my - hb.y) < hb.h / 2) {
                    MNSound.play('button'); MNUi.Fx.squash(hb.node);
                    // danh sách vụ = BẢNG CHƯƠNG mới ở chế độ xem (anh 12/12, popup thẻ vụ cũ đã bỏ); cần tranh chương -> tải nhóm chương
                    // anh 15/12 "nhận rương bên trong GUI các vụ thì rương bên ngoài không biến mất": đóng bảng chương -> soát lại rương nhỏ
                    (function (cc0) { MNEvent.ensurePart(owner, part(cc0), function () { var tp = MNStoryUI.tracker(owner, cc0, null, { browse: true }); if (tp) tp.onClose = chestSync; }, cc0 <= 1); })(hit[kb].c);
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
                    else MNEvent.ensurePart(owner, part(h.c), function () { story(owner, h.c); }, h.c <= 1);
                    return true;
                }
            }
            return true;
        };
        p.onBack = function () { p.closeFx(); };
        // tắt bản đồ (BACK / phím Back). Anh 09/12 "bay về icon nhà của button" -> anh 15/12 "không phải cả GUI bay về, GUI biến mất,
        // chỉ toà nhà bay từ vị trí trên map về button": bản đồ + HUD mờ tại chỗ (0,2 s), nền tối nhạt dần lộ sảnh; một bản sao toà
        // chương đang chơi bay từ đúng chỗ + cỡ trên bản đồ về icon nhà trên nút CÁC CHƯƠNG (0,5 s, co về cỡ icon), tới nơi mờ đi và
        // icon nảy nhận. Đóng để vào vụ (CONTINUE: closeFx(after)) / không thấy nút (sảnh chưa dựng) thì mờ như cũ.
        var fade = p.closeFx;
        p.closeFx = function (after) {
            var ic = owner.chapIco;
            if (after || !ic || !ic.getParent() || owner.mode !== 'hub') { fade(after); return; }
            if (p.closed || p._closing) return;
            p._closing = true;
            var ip = ic.getParent(), t = MNUi.toStage(owner, ip.convertToWorldSpace(ic.getPosition())), D = 0.5;
            p._flyTo = t;
            p.box.stopAllActions();
            p.box.runAction(cc.fadeOut(0.2));
            p.dim.runAction(cc.fadeOut(0.35));
            var hc = null;
            for (var hk = 0; hk < hit.length; hk++) if (hit[hk].c === cur) hc = hit[hk];
            if (hc && hc.node && hc.node.getParent()) {
                var bn = hc.node, bp = bn.getParent();
                var a0 = MNUi.toStage(owner, bp.convertToWorldSpace(cc.p(bn.getPositionX(), bn.getPositionY())));
                var a1 = MNUi.toStage(owner, bp.convertToWorldSpace(cc.p(bn.getPositionX(), bn.getPositionY() + hc.bh)));
                var fly = MNArt.sprite(art(cur)), fcs = fly.getContentSize(), hS = Math.abs(a1.y - a0.y);
                fly.setScale(hS / fcs.height);
                fly.setPosition((a0.x + a1.x) / 2, (a0.y + a1.y) / 2);
                fly.setColor(bn.getColor());
                p.layer.addChild(fly, 50);
                var ih = MNArt.h(ic), i0 = MNUi.toStage(owner, ip.convertToWorldSpace(cc.p(ic.getPositionX(), ic.getPositionY() - ih / 2)));
                var i1 = MNUi.toStage(owner, ip.convertToWorldSpace(cc.p(ic.getPositionX(), ic.getPositionY() + ih / 2)));
                var k1 = Math.abs(i1.y - i0.y) / fcs.height;
                fly.runAction(cc.sequence(cc.spawn(cc.moveTo(D, cc.p(t.x, t.y)), cc.scaleTo(D, k1)).easing(cc.easeSineInOut()), cc.fadeOut(0.08)));
                p._fly = fly; p._flyK = k1;
            }
            p.layer.runAction(cc.sequence(cc.delayTime(D + 0.1), cc.callFunc(function () {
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
        // chương mới chưa xem lời dẫn: Hale đi tới nơi thì bật popup chương ngay trên bản đồ (BẮT ĐẦU vào vụ / ĐÓNG ở lại bản đồ)
        if (reveal && !MNProgress.chapter(cur).seen) p.layer.runAction(cc.sequence(cc.delayTime(3.2), cc.callFunc(function () {
            if (!p.closed && owner.pops[owner.pops.length - 1] === p) chapterIntro(owner, cur);
        })));
        p._reveal = reveal;
        p._jm = function () { return { s: s, sc: sc, mapN: mapN, mapH: mapH, hit: hit, hale: hale, cur: cur, target: target, setS: setS, n: n, pqY: pqY, plY: plY, byB: byB, cont: gb,
            topSolid: topSolid, topClear: topClear, botSolid: botSolid, botClear: botClear, cuts: cuts, labs: labs }; };
        return p;
    }

    // ================================================================ DANH SÁCH VỤ CỦA CHƯƠNG (anh 09/12)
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
        // chữ có từ khoá *...* tô màu (anh 12/12 "nhấn nhá highlight chỗ cần, ví dụ tên"): rich Merriweather Black, nhấn đỏ rượu;
        // \n = xuống dòng sẵn (rich không tự hiểu \n) -> mỗi dòng một khối, canh trái
        var RLb = function (str, capTo, col, maxW) {
            var sz = capTo * KM * f / KS * KS / 0.74, ro = { font: 'black', bfont: 'black', bcol: C.burgundy, keep: true };
            var ls = String(str).split('\n'), nd = new cc.Node(), parts = [], w = 0, h = 0;
            nd.setCascadeOpacityEnabled(true);
            for (var i = 0; i < ls.length; i++) { var r = MNArt.rich(ls[i], sz, col, maxW || 1e5, 1.2, ro); parts.push(r); w = Math.max(w, r.getContentSize().width); h += r.getContentSize().height; }
            var y = h;
            for (i = 0; i < parts.length; i++) {
                var cs = parts[i].getContentSize();
                parts[i].setAnchorPoint(0, 1); parts[i].setPosition(0, y); y -= cs.height;
                nd.addChild(parts[i]);
            }
            nd.setContentSize(cc.size(w, h));
            nd.setAnchorPoint(0.5, 0.5);
            return nd;
        };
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
        // anh 14/12 (feeling): tranh chương lùi chậm như máy quay (phóng 7 % -> vừa lỗ trong 6 s); khung ch_frame che mép
        (function (k1x, k1y) { sky.setScale(k1x * 1.07, k1y * 1.07); sky.runAction(cc.scaleTo(6, k1x, k1y).easing(cc.easeSineOut())); })(sky.getScaleX(), sky.getScaleY());
        var fr = add(MNArt.sprite('ch_frame', FW), cx, fy, 4);
        // mục tiêu: kính lúp | vạch | 2 dòng chữ
        add(MNArt.sprite('ld_glass', 104 * f), X(964.5), Y(721.5));
        add(MNArt.sprite('g_h4_vdiv', 0, 92 * f), X(1021), Y(721.5));
        var ST = MNStory.T(), goal = MNText.fmt(T.chGoal, chD.n, c);
        var gt = RLb(goal, 16, NAVY);          // 2 dòng ngắt sẵn như tờ (chGoal có xuống dòng); số vụ + nơi tô màu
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
        // lời dẫn theo cốt truyện (MNStory: người giữ chìa của nơi này), tên người + nơi tô màu
        var t3 = RLb(ST.story[(c - 1) % ST.story.length], 17, NAVY, (BB.x1 - BB.x0 - 2 * 26) * KM * f);
        MNArt.fit(t3, (BB.x1 - BB.x0 - 2 * 26) * KM * f, (BB.y1 - BB.y0 - 2 * 10) * KM * f);     // 4-5 dòng (bước 28,7), lề ngang >= 26, dọc >= 10 px tờ
        t3.setAnchorPoint(0.5, 0.5);                       // khối chữ (canh trái trong khối) nằm GIỮA thân bóng
        t3.setPosition(bw2, bh2);
        bb.addChild(t3, 3);
        bb._t = t3; bb._spr = bspr;
        root.addChild(bb, 7);
        // ---- LET'S GO
        // anh 12/12 "popup này nên có 2 button Bắt đầu và đóng": ĐÓNG đỏ trái + BẮT ĐẦU xanh phải (trước: 1 nút xanh rộng 707)
        var nc = nextCase(c), gb = MNPopups._slice3('c_btn_green', 420 * f, 150 * f, 150), cb2 = MNPopups._slice3('c_btn_red', 340 * f, 150 * f, 150);
        var gl2 = MNArt.label(T.letsGo, Math.round(60 * f), C.cream, { font: 'black', outline: C.shadow });      // anh 15/12: nút giữ nguyên, CHỮ nhỏ lại (80 -> 60)
        MNArt.fit(gl2, 330 * f, 90 * f);
        var cl2 = MNArt.label(MNStory.T().close, Math.round(60 * f), C.cream, { font: 'black', outline: C.shadow });
        MNArt.fit(cl2, 260 * f, 90 * f);
        cl2.setPosition(cb2.getContentSize().width / 2, cb2.getContentSize().height / 2 + 3 * f);
        cb2.addChild(cl2, 3);
        gl2.setPosition(gb.getContentSize().width / 2, gb.getContentSize().height / 2 + 3 * f);
        gb.addChild(gl2, 3);
        var close = null;
        var go = MNPopups._nodeBtn(p, gb, cx + 200 * f, Y(910.5), function () {
            if (!p._ready || p._closing) return;
            // anh 15/12 "click nhà cũ, ấn bắt đầu thì không chơi được": chương đã xong hết vụ (nextCase null) -> mở danh sách vụ của chương
            // (bảng chương chế độ xem, như nút CÁC VỤ) để chọn vụ chơi lại
            close(function () {
                if (nc && owner.scene && owner.scene.startCase) owner.scene.startCase(nc.lv, nc.idx);
                else if (!nc && !owner._dead) MNStoryUI.tracker(owner, c, onDone || null, { browse: true });
                else if (onDone) onDone();
            });
        }, 9);
        go.on = false; gb.setScale(0.01);
        var cgo = MNPopups._nodeBtn(p, cb2, cx - 215 * f, Y(910.5), function () {
            if (!p._ready || p._closing) return;
            // như chạm ngoài / Back: cuộn ngược; có onDone (người mới vừa xem truyện mở đầu -> vụ 1) thì đi tiếp. Anh 15/12: trước gọi
            // close() trơn -> người mới bấm CLOSE kẹt ở màn truyện (popup nằm trên MNIntro, không có sảnh bên dưới)
            close(onDone);
        }, 9);
        cgo.on = false; cb2.setScale(0.01);
        p._closeBtn = cgo;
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
            MNUi.Fx.tell(t3, 0.5, 40);      // anh 14/12 (feeling): lời Hale kể dần
            gb.runAction(cc.sequence(cc.delayTime(0.6), cc.scaleTo(0.28, 1).easing(cc.easeBackOut()), cc.callFunc(function () {
                go.on = true; cgo.on = true; p._ready = true;
                MNUi.Fx.breathe(gb, 0.035, 1.4, 0, [1, 1]);
            })));
            cb2.runAction(cc.sequence(cc.delayTime(0.6), cc.scaleTo(0.28, 1).easing(cc.easeBackOut())));
        };
        root.runAction(cc.sequence(cc.delayTime(0.12), cc.callFunc(function () {
            rT.runAction(cc.scaleTo(0.15, 1)); rB.runAction(cc.scaleTo(0.15, 1));
        }), cc.delayTime(0.15), cc.callFunc(function () { MNSound.play('scroll'); run(0.6, 0, 1, reveal); })));
        close = function (after) {
            if (p._closing) return;
            p._closing = true; go.on = false; cgo.on = false;
            hl.runAction(cc.fadeOut(0.15)); bb.runAction(cc.scaleTo(0.15, 0.01)); gb.stopAllActions(); gb.runAction(cc.scaleTo(0.15, 0.01));
            cb2.stopAllActions(); cb2.runAction(cc.scaleTo(0.15, 0.01));
            MNSound.play('scroll', 1.2);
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
            var R = [{ x0: cx - PW / 2 - 12, x1: cx + PW / 2 + 12, y0: yBot - RH, y1: yTop + RH }, boxOf(hl), boxOf(bb), boxOf(gb), boxOf(cb2), boxOf(rT), boxOf(rB)];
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
    /** Popup lời dẫn chương c (tải gói chương nếu thiếu). */
    function chapterIntro(owner, c) {
        if (c > 1 && !hasCh(c)) { MNEvent.prefetch(part(c), function (ok) { if (ok && !owner._dead) chapterIntro(owner, c); }); return; }
        ready(owner, function () { story(owner, c); }, true);
    }
    /** Lần đầu sang chương mới (anh 12/12): ở sảnh tay chỉ nút CHƯƠNG + Hale nói nơi tiếp theo; chạm nút -> bản đồ -> Hale đi sang -> popup. */
    function guideChap(owner, c) {
        // anh 12/12 ("tự ghép xấu"): sảnh tối đi trừ nút CHƯƠNG (nổi lên trên lớp tối); Hale (hale_hb) nấp SAU nút - vết cắt thân khuất sau
        // nút; bóng thoại phải Hale (đuôi trái-dưới trỏ Hale), tay chỉ xuống nút. Mọi món cùng cha với nút để xếp lớp đúng.
        if (owner._chGuide) return;
        // nút CHƯƠNG nằm trong hubLow (z 50 của hubN), nút cạnh / HUD ở hubN z 60-61: lớp tối ở hubN z 70, nút CHƯƠNG tạm chuyển sang hubN z 71
        var b = owner.chapBtn, n = b.node, lo = n.getParent(), par = owner.hubN || lo, ST = MNStory.T(), z0 = n.getLocalZOrder(), out = [];
        var o0 = par.convertToNodeSpace(owner.st.convertToWorldSpace(cc.p(0, 0)));
        var dim = new cc.LayerColor(cc.color(0, 0, 0, 255), owner.W + 4, owner.H + 4);
        dim.setPosition(o0.x - 2, o0.y - 2); dim.setOpacity(0); dim.runAction(cc.fadeTo(0.3, 165));
        par.addChild(dim, 70); out.push(dim);
        if (par !== lo) { n.retain(); n.removeFromParent(false); par.addChild(n, 72); n.release(); } else n.setLocalZOrder(72);
        var top = b.y + b.h / 2, hh = 330;
        var hl = MNArt.sprite('hale_hb', 0, hh);
        hl.setPosition(b.x - b.w * 0.27, top + hh / 2 - 46);      // đáy thân lấn 46 đv xuống sau nút
        par.addChild(hl, 71); out.push(hl);
        var bw = Math.min(600, owner.W - 60 - (b.x - b.w * 0.27 + 120)), bh = bw * 491 / 1126;
        var bx = b.x - b.w * 0.27 + 120 + bw / 2, by = top + hh * 0.62;
        var bub = MNArt.sprite('tt_bubble', bw); bub.setPosition(bx, by); par.addChild(bub, 73); out.push(bub);
        var tx = MNArt.rich(MNText.fmt(ST.chGuide, ST.place[(c - 1) % 15]), 38, NAVY, bw * 0.8, 1.2, { font: 'black', bfont: 'black', bcol: C.burgundy, keep: true });
        tx.setAnchorPoint(0.5, 0.5);
        MNArt.fit(tx, bw * 0.82, bh * 0.6);
        tx.setPosition(bx + bw * 0.015, by + bh * 0.038);      // tâm THÂN bóng tt_bubble (đo: cao hơn tâm ảnh 3,8 %)
        par.addChild(tx, 74); out.push(tx);
        var hand = null;      // anh 14/12: bỏ tay chỉ (che chữ CÁC CHƯƠNG; nút sáng giữa lớp tối là đủ rõ)
        n.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.5, n._bs[0] * 1.04, n._bs[1] * 1.04), cc.scaleTo(0.5, n._bs[0], n._bs[1]))));
        for (var i = 1; i < out.length; i++) MNUi.Fx.popIn(out[i], 0.15 + 0.08 * i);
        owner._chGuide = { c: c, hand: hand, node: { removeFromParent: function () {
            for (var k = 0; k < out.length; k++) if (out[k].getParent()) out[k].removeFromParent(true);
            n.stopAllActions(); n.setScale(n._bs[0], n._bs[1]);
            if (par !== lo && n.getParent() === par) { n.retain(); n.removeFromParent(false); lo.addChild(n, z0); n.release(); } else n.setLocalZOrder(z0);
        } } };
    }
    function autoStory(owner) {
        if (owner.pops && owner.pops.length) return false;
        // chương đã xong mà chưa xem cảnh chốt (thoát app giữa chừng / cheat giải cả chương): mở cảnh chốt trước, xong mới tới lời dẫn
        var pc = typeof MNStoryUI !== 'undefined' ? MNStory.pending() : 0;
        if (pc) { MNStoryUI.finale(owner, pc, function () { if (!owner._dead) autoStory(owner); }); return true; }
        var c = MNProgress.curChapter();
        if (MNProgress.chapter(c).seen) return false;
        // anh 14/12: lần ĐẦU về sảnh sau chương 1 (chương 2) là lúc phải chỉ nút CHƯƠNG - không chờ tải gói chương (bấm nút thì open() tự tải)
        if (c > 1 && owner.chapBtn && !MNStory.flag('chTut')) { guideChap(owner, c); return true; }
        if (c > 1 && !hasCh(c)) {
            MNEvent.prefetch(part(c), function (ok) {
                if (ok && !owner._dead && owner.getParent && owner.getParent() && (!owner.pops || !owner.pops.length)) autoStory(owner);
            });
            return false;
        }
        // chương 2+ (anh 12/12): đi qua BẢN ĐỒ - lần đầu tay chỉ nút CHƯƠNG, các lần sau tự mở bản đồ; Hale đi sang toà mới rồi bật popup
        if (c > 1 && owner.chapBtn) {
            if (!MNStory.flag('chTut')) guideChap(owner, c); else open(owner);
            return true;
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
    /** Nút CHAPTERS: bản đồ mở ngay (gói chính có mảnh 1 + bản xem trước các mảnh sau); nhóm chương tải ngầm trong lúc xem. */
    function open(owner) {
        if (owner._chGuide) { owner._chGuide.node.removeFromParent(true); owner._chGuide = null; }
        if (MNProgress.curChapter() > 1) MNStory.flag('chTut', 1);      // đã tự bấm CHƯƠNG từ chương 2 -> không hiện hướng dẫn muộn ở chương sau
        ready(owner, function () { ready(owner, function () { map(owner); }, false, 'map'); });
    }

    return { pic: function (c) { return PICS[(c - 1) % 15]; }, chName: chName, map: map, open: open, story: story, autoStory: autoStory, ready: ready, nextCase: nextCase, KS: KS,
             TILE_CH: TILE_CH, part: part, hasCh: hasCh, prefetchNext: prefetchNext };
})();
