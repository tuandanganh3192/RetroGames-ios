// FILE: src/jsGames/ManorMysteries/MNController.js
/**
 * Scene của Manor Mysteries (portal gọi `new ManorMysteriesGameScene()` trong GUIs._runJSScene, xoay dọc vì GameList khai
 * portrait). Sảnh (MNLobby: 5 tab mức, 30 vụ / mức) -> bàn (MNBoard) -> CASE SOLVED / NOT QUITE trong bàn; lần đầu vào game
 * mở hướng dẫn (MNPopups.tutorial) ngay trên sảnh.
 * Khung chép ASController (đã chạy máy): đổi màn bằng cách thay đúng MỘT lớp con (_swap) - không removeAllChildren() lên
 * scene (mất camera, màn đen); back bắt ở onKeyReleased; dựng lớp bọc try/catch, lỗi gửi PostHog (mn_error) + chữ báo + tự về.
 */
var MNDiag = (function () {
    var KEY = 'mn_stage', _sent = {};

    function store() {
        try { return cc.sys.localStorage; } catch (e) { return null; }
    }

    function send(ev, msg) {
        msg = String(msg);
        cc.log('ManorMysteries ' + ev + ': ' + msg);
        try {
            if (typeof Analytics !== 'undefined' && Analytics.logEvent) Analytics.logEvent(ev, msg.substring(0, 200));
        } catch (e) { /* analytics không được làm hỏng game */ }
    }

    function stack(e) {
        var s = e && e.stack ? String(e.stack).split('\n') : [];
        var out = [];
        for (var i = 0; i < s.length && out.length < 3; i++) if (s[i]) out.push(s[i].replace(/^\s+/, '').substring(0, 60));
        return out.join(' < ');
    }

    return {
        /** Ghi mốc đang làm (chết giữa chừng thì lần vào sau báo mn_prev_stuck). */
        stage: function (s) {
            var l = store();
            try { if (l) l.setItem(KEY, s); } catch (e) { /* bỏ qua */ }
        },
        /** Dựng xong, đã vẽ: xoá mốc. */
        clear: function () {
            var l = store();
            try { if (l) l.removeItem(KEY); } catch (e) { /* bỏ qua */ }
        },
        /** Lần vào trước kẹt / chết ở mốc nào. */
        reportPrev: function () {
            var l = store(), v = null;
            try { v = l ? l.getItem(KEY) : null; } catch (e) { v = null; }
            if (v) send('mn_prev_stuck', v);
        },
        error: function (where, e) { send('mn_error', where + ': ' + e + ' | ' + stack(e)); },
        /** Gửi một lần cho mỗi khoá (vd ảnh thiếu). */
        once: function (ev, msg) {
            if (_sent[ev + msg]) return;
            _sent[ev + msg] = 1;
            send(ev, msg);
        },
        send: send,
        /** Hẹn giờ trên node bằng action (bẫy studio: schedule hàm ẩn danh không chạy trên JSB); không có thì setTimeout. */
        later: function (node, sec, fn) {
            if (node && node.runAction && cc.sequence && cc.delayTime && cc.callFunc) node.runAction(cc.sequence(cc.delayTime(sec), cc.callFunc(fn)));
            else if (typeof setTimeout === 'function') setTimeout(fn, sec * 1000);
        }
    };
})();

/**
 * Màn LOADING (B): nền dinh thự đêm ld_bg phủ màn (cover), logo ld_logo, Hale ngồi soi kính (3 khung: thường / chớp mắt /
 * kính nhích), thanh 3 lớp (rãnh ld_groove < ruột ld_fill qua cc.ProgressTimer < viền ld_rim), 6 dấu chân ld_foot hiện dần trên
 * ruột, chữ "Loading... n%" (Merriweather Black) + dải giấy ld_tip với mẹo xoay vòng (Merriweather Bold). Toạ độ = px mockup
 * ld_B 1024 x 1536 (đo: tools/mn/cut_loading.py + quét điểm ảnh thanh), đổi sang stage theo nền (cover); khối dưới (Hale, chữ,
 * thanh, dải) neo theo nền, co cho thanh vừa bề ngang; logo dưới tai thỏ. Không banner.
 */
var MNLoading = (function () {
    var LD = {
        logo: [526, 238, 816], hale: [381, 911, 510], text: [520, 1189, 400], rim: [518, 1289, 956], groove: [518, 1289, 783],
        tip: [506, 1428, 806], tipText: [506, 1423, 700], foot: 62, feet: [0.083, 0.246, 0.408, 0.571, 0.733, 0.896]
    };
    var BROWN = cc.color(58, 30, 14);

    function setStr(lb, s) {
        var k = lb.getChildren();
        for (var i = 0; i < k.length; i++) if (k[i].setString) k[i].setString(s);
    }

    function make(scene) {
        var S = MNArt.stage(1800), st = S.node, W = S.W, H = S.H;
        var root = new cc.Node();
        root.addChild(st);
        var bg = MNArt.sprite('ld_bg'), cs = bg.getContentSize();
        var sb = Math.max(W / cs.width, H / cs.height);
        bg.setScale(sb);
        bg.setPosition(W / 2, H / 2);
        st.addChild(bg, 0);
        var X = function (mx) { return W / 2 + (mx - 512) * sb; }, Y = function (my) { return H / 2 - (my - 768) * sb; };
        var su = Math.min(sb, (W - 40) / LD.rim[2]);          // mảnh giao diện: không tràn ngang (thanh rộng nhất)
        // khối dưới (Hale, chữ, thanh, dải mẹo) neo theo nền; màn thấp hơn 2:3 (tablet) cắt đáy nền -> đẩy cả khối lên cho dải
        // mẹo cách đáy >= 24 đv
        var tcs = MNArt.sprite('ld_tip').getContentSize(), tipB = Y(LD.tip[1]) - LD.tip[2] * su * tcs.height / tcs.width / 2;
        var dyB = Math.max(0, 24 - tipB);
        var all = [];
        var put = function (name, a, z, k) {
            var sp = MNArt.sprite(name, a[2] * (k || su));
            sp.setPosition(X(a[0]), Y(a[1]) + (a === LD.logo ? 0 : dyB));
            st.addChild(sp, z);
            all.push(sp);
            return sp;
        };
        // khối dưới (chữ, thanh, dải): neo theo nền nhưng không lọt khỏi đáy màn
        var logo = put('ld_logo', LD.logo, 5);
        var lTop = logo.getPositionY() + MNArt.h(logo) / 2, maxTop = S.TY - 24;
        if (lTop > maxTop) logo.setPositionY(logo.getPositionY() - (lTop - maxTop));
        var lcs = logo.getContentSize(), flash = new cc.Sprite(MNArt.path('ld_logo'));
        flash.setPosition(lcs.width / 2, lcs.height / 2);
        if (flash.setBlendFunc) {
            var tx = flash.getTexture && flash.getTexture(), pm = !(tx && tx.hasPremultipliedAlpha && !tx.hasPremultipliedAlpha());
            flash.setBlendFunc(pm ? cc.ONE : cc.SRC_ALPHA, cc.ONE);
        }
        flash.setOpacity(0);
        logo.addChild(flash, 1);
        // Hale: cùng tỉ lệ nền (đứng trên lối đi), 3 khung chồng đúng gốc
        var hk = Math.min(sb, su * 1.2), hale = [];
        for (var f = 1; f <= 3; f++) { var h = put('ld_hale' + f, LD.hale, 4, hk); h.setVisible(f === 1); hale.push(h); }
        var k0 = LD.text[2] * su / Math.max(1, MNArt.label('Loading... 60%', 52, MNArt.C.cream, { font: 'black' }).getContentSize().width);
        var lbT = MNArt.label(MNText.T.loading + '... 0%', Math.round(52 * Math.min(1.6, k0)), MNArt.C.cream, { font: 'black', outline: BROWN });
        lbT.setPosition(X(LD.text[0]), Y(LD.text[1]) + dyB);
        st.addChild(lbT, 7);
        all.push(lbT);
        var groove = put('ld_groove', LD.groove, 8);
        var fillSp = MNArt.sprite('ld_fill');
        var bar = new cc.ProgressTimer(fillSp);
        bar.setType(cc.ProgressTimer.TYPE_BAR);
        bar.setMidpoint(cc.p(0, 0.5));
        bar.setBarChangeRate(cc.p(1, 0));
        bar.setPercentage(0);
        bar.setScale(MNArt.w(groove) / fillSp.getContentSize().width);
        bar.setPosition(groove.getPosition());
        st.addChild(bar, 9);
        all.push(bar);
        var gw = MNArt.w(groove), gx0 = groove.getPositionX() - gw / 2, feet = [];
        for (var i = 0; i < LD.feet.length; i++) {
            var ft = MNArt.sprite('ld_foot', LD.foot * su);
            ft.setPosition(gx0 + gw * LD.feet[i], groove.getPositionY());
            ft.setRotation(i % 2 ? 8 : -12);
            ft.setOpacity(0);
            st.addChild(ft, 10);
            feet.push(ft);
            all.push(ft);
        }
        put('ld_rim', LD.rim, 11);
        put('ld_tip', LD.tip, 12);
        // mẹo xoay vòng
        // cỡ chữ mẹo: câu mẫu của mockup rộng đúng 665 px mockup; câu dài hơn thì thu cho vừa mặt dải
        var o_tip = null, tips = MNText.T.ldTips, ti = Math.floor(Math.random() * tips.length), tipLb = null;
        var tipFs = Math.round(38 * Math.min(1.6, 665 * su / Math.max(1, MNArt.label('Tip: Nobody lies - every clue is true!', 38, MNArt.C.navy, { font: 'bold' }).getContentSize().width)));
        var showTip = function () {
            if (tipLb && tipLb.getParent()) tipLb.removeFromParent(true);
            tipLb = MNArt.label(tips[ti % tips.length], tipFs, MNArt.C.navy, { font: 'bold' });
            MNArt.fit(tipLb, LD.tipText[2] * su);
            tipLb.setPosition(X(LD.tipText[0]), Y(LD.tipText[1]) + dyB);
            tipLb.setOpacity(0);
            st.addChild(tipLb, 13);
            tipLb.runAction(cc.fadeIn(0.25));
            ti++;
        };
        showTip();
        var tipNode = new cc.Node();
        o_tip = function (i) { ti = i; showTip(); };
        st.addChild(tipNode);
        tipNode.runAction(cc.repeatForever(cc.sequence(cc.delayTime(2.6), cc.callFunc(function () { if (!o.ending) showTip(); }))));
        // Hale động: kính nhích qua lại, chớp mắt
        var hn = new cc.Node();
        st.addChild(hn);
        var hf = 0;
        var showH = function (k) { for (var q = 0; q < 3; q++) hale[q].setVisible(q === k); };
        hn.runAction(cc.repeatForever(cc.sequence(cc.delayTime(0.7), cc.callFunc(function () { hf = hf ? 0 : 2; showH(hf); }))));
        hn.runAction(cc.repeatForever(cc.sequence(cc.delayTime(2.3), cc.callFunc(function () { showH(1); }),
            cc.delayTime(0.12), cc.callFunc(function () { showH(hf); }))));
        var shown = -1, pct = -1;
        // đo mượt cả đoạn loading + chuyển sảnh: số khung > 50 ms, khung dài nhất (log mn_perf lúc gỡ)
        var pf = { t0: Date.now(), last: Date.now(), n: 0, jank: 0, mx: 0 };
        var PT = cc.Node.extend({ update: function () {
            var now = Date.now(), dt = now - pf.last;
            pf.last = now; pf.n++;
            if (pf.skip) { pf.skip--; if (!pf.skip) pf.hitch = now - pf.tb; return; }      // từ lúc bắt đầu dựng sảnh tới hết khung vẽ đầu
            if (pf.n > 1) { if (dt > 50) { pf.jank++; pf.jl = (pf.jl || '') + ' ' + (now - pf.t0) + (o.stepN ? 'B' + o.stepN + ':' : 'P') + dt; } if (dt > pf.mx) pf.mx = dt; }
        } });
        var ptk = new PT();
        root.addChild(ptk);
        ptk.scheduleUpdate();
        var o = {
            tip: function (i) { o_tip(i); },
            node: root, st: st, logo: logo, bg: bg, dead: false, ending: false, stepN: 0, stepMx: 0,
            set: function (p) {
                p = Math.max(0, Math.min(1, p));
                if (p === shown) return;
                shown = p;
                bar.setPercentage(p * 100);
                var n = Math.floor(p * 100);
                if (n !== pct) { pct = n; setStr(lbT, MNText.T.loading + '... ' + n + '%'); }
                for (var k = 0; k < feet.length; k++) {
                    if (feet[k]._on || p < LD.feet[k]) continue;
                    feet[k]._on = true;
                    var s0 = feet[k].getScale();
                    feet[k].setScale(s0 * 1.4);
                    feet[k].runAction(cc.spawn(cc.fadeIn(0.15), cc.scaleTo(0.18, s0).easing(cc.easeBackOut())));
                }
            },
            /** fn mỗi khung (scheduleUpdate trên node extend có update - chạy cả JSB lẫn harness). */
            tick: function (fn) {
                var T = cc.Node.extend({ update: function () { if (!o.dead && !o.hold) fn(); } });
                o._tk = new T();
                root.addChild(o._tk);
                o._tk.scheduleUpdate();
            },
            /**
             * Đầy (anh 01/12 bản 3): sảnh L đã dựng xong (rải trong lúc thanh chạy) ở trạng thái đầu hiệu ứng, đầu sảnh ẩn.
             * 0 s     Hale / thanh / chữ / dải mẹo rút xuống + mờ 0,3 s; kính lúp (con của logo) lướt chữ, logo loé trong hình.
             * 0,1 s   CẢNH DINH THỰ (ld_bg) trượt lên + co (+ xoay 0,55 độ) về đúng khung dinh thự của đầu sảnh t_head (SIFT
             *         ld_bg -> t_head: tỉ lệ 1,2254, lệch ~1 px), cắt dần phần trời / lối đi thừa (setTextureRect mỗi khung);
             *         logo bay + co về logo sảnh cùng nhịp; MNUi.Fx.release -> tab bung, hồ sơ bay lên lần lượt trên nền nỉ lộ ra.
             * 0,65 s  tới nơi: đầu sảnh hiện 0,25 s, tranh loading mờ 0,25 s (cùng khung, cùng chỗ) -> logo loading mờ -> gone().
             */
            finish: function (L, gone) {
                o.ending = true;
                if (o._tk) o._tk.unscheduleUpdate();
                hn.stopAllActions(); tipNode.stopAllActions();
                pf.pre = [pf.n, pf.jank, pf.mx]; pf.n = 0; pf.jank = 0; pf.mx = 0;
                var G = MNLobby.logoGeo(), FLY = 0.55, D0 = 0.1, q;
                o.target = G;
                var tS = logo.getScale() * G.w / MNArt.w(logo), gl = new cc.Sprite(MNArt.path('ld_glass')), gcs = gl.getContentSize();
                gl.setScale(lcs.height * 0.95 / gcs.height);
                gl.setPosition(lcs.width * 0.08, lcs.height / 2);
                gl.setOpacity(0);
                logo.addChild(gl, 2);
                gl.runAction(cc.sequence(cc.spawn(cc.fadeIn(0.1),
                    cc.moveTo(0.42, cc.p(lcs.width * 0.92, lcs.height / 2)).easing(cc.easeSineInOut())), cc.fadeOut(0.1)));
                flash.runAction(cc.sequence(cc.delayTime(0.12), cc.fadeTo(0.16, 150), cc.fadeTo(0.3, 0)));
                logo.runAction(cc.sequence(cc.delayTime(D0), cc.spawn(cc.moveTo(FLY, cc.p(G.x, G.y)), cc.scaleTo(FLY, tS)).easing(cc.easeSineInOut())));
                // rút xuống + mờ từng mảnh (bẫy cascade)
                var down = function (n) { n.runAction(cc.spawn(cc.moveBy(0.3, cc.p(0, -140)).easing(cc.easeSineIn()), cc.fadeOut(0.3))); };
                for (q = 0; q < all.length; q++) if (all[q] !== logo && all[q] !== bar && all[q].isVisible()) down(all[q]);
                // thanh ProgressTimer: opacity không chắc ăn qua action (sprite trong không nằm trên cây) -> tự mờ trong update
                for (q = 0; q < hale.length; q++) down(hale[q]);
                if (tipLb) down(tipLb);
                // cảnh dinh thự: biến đổi đồng dạng nội suy giữa "phủ màn" và "khớp t_head" (điểm mốc = tâm ld_bg 512, 768)
                var hd = L.head, kh = hd.getScale(), hx = hd.getPositionX(), hy = hd.getPositionY(), HW = hd.getContentSize().width;
                var MA = 1.22538, MB = 0.011753, MTX = 228.07, MTY = -406.71;               // SIFT ld_bg -> t_head (px ảnh, y xuống)
                var toHead = function (u, v) { return { x: hx + (MA * u + MB * v + MTX - HW / 2) * kh, y: hy - (-MB * u + MA * v + MTY) * kh }; };
                var P0 = { x: W / 2, y: H / 2 }, P1 = toHead(512, 768), S0 = sb, S1 = Math.sqrt(MA * MA + MB * MB) * kh;
                var PHI1 = Math.atan2(-MB, MA);            // y xuống: góc ảnh = góc quay theo chiều kim đồng hồ của cocos
                var TOP1 = -MTY / MA, BOT1 = (hd.getContentSize().height - MTY) / MA;     // vùng ld_bg nằm trong khung t_head
                var bcs = bg.getContentSize(), BW = bcs.width, BH = bcs.height;
                hd.setOpacity(0);
                if (L.logoS) L.logoS.setOpacity(0);        // logo sảnh hiện đúng lúc logo loading nằm khít trên nó (không 2 logo)
                var tStart = -1;
                var place = function (e) {
                    var Pc = { x: P0.x + (P1.x - P0.x) * e, y: P0.y + (P1.y - P0.y) * e }, Sc = S0 + (S1 - S0) * e, ph = PHI1 * e;
                    var top = TOP1 * e, bot = BH + (BOT1 - BH) * e, dy = (top + bot) / 2 - BH / 2;
                    bg.setTextureRect(cc.rect(0, top, BW, bot - top));
                    bg.setScale(Sc);
                    bg.setRotation(ph * 180 / Math.PI);
                    bg.setPosition(Pc.x - Sc * Math.sin(ph) * dy, Pc.y - Sc * Math.cos(ph) * dy);
                };
                var bar0 = bar.getPositionY(), tFin = Date.now();
                var MV = cc.Node.extend({ update: function () {
                    var now = Date.now();
                    if (tStart < 0) tStart = now + D0 * 1000;
                    var fb = Math.min(1, (now - tFin) / 300), ab = Math.round(255 * (1 - fb));
                    if (bar.isVisible()) {
                        bar.setOpacity(ab);
                        if (bar.getSprite && bar.getSprite()) bar.getSprite().setOpacity(ab);
                        bar.setPositionY(bar0 - 140 * fb * fb);
                        if (fb >= 1) bar.setVisible(false);
                    }
                    var t = Math.max(0, Math.min(1, (now - tStart) / 1000 / FLY));
                    place(t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);      // ease in-out
                    if (t < 1) return;
                    this.unscheduleUpdate();
                    o.arrived = true;
                    logo.stopAllActions(); logo.setPosition(G.x, G.y); logo.setScale(tS);
                    gl.setVisible(false); flash.setVisible(false);
                    o.cross();
                } });
                var mv = new MV();
                root.addChild(mv);
                mv.scheduleUpdate();
                o.cross = function () {
                    pf.fly = [pf.n, pf.jank, pf.mx]; pf.n = 0; pf.jank = 0; pf.mx = 0;
                    // dinh thự tới nơi -> Hale trồi lên sau logo, rồi tab / tấm / hồ sơ bung (anh 01/12)
                    o.revealN = MNUi.Fx.release();
                    if (L.logoS) L.logoS.setOpacity(255);
                    hd.runAction(cc.fadeIn(0.25));
                    bg.runAction(cc.fadeOut(0.25));
                    root.runAction(cc.sequence(cc.delayTime(0.25), cc.callFunc(function () { logo.runAction(cc.fadeOut(0.15)); }),
                        cc.delayTime(0.17), cc.callFunc(function () {
                            MNDiag.send('mn_perf', 'loading ' + (Date.now() - pf.t0) + 'ms | dung sanh rai ' + (o.stepN || 0) + ' buoc, buoc dai nhat ' + (o.stepMx || 0) + 'ms, cham' + (o.slow || ' 0') + ' (ctor ' + (o.ctorMs || 0) + ')' +
                                'ms | truoc day: khung ' + pf.pre[0] + ' jank50 ' + pf.pre[1] + ' [' + (pf.jl || '') + ' ] max ' + pf.pre[2] + 'ms | dinh thu bay: khung ' + pf.fly[0] + ' jank50 ' + pf.fly[1] +
                                ' max ' + pf.fly[2] + 'ms | hoa vao sanh: khung ' + pf.n + ' jank50 ' + pf.jank + ' max ' + pf.mx + 'ms');
                            if (!o.dead) gone();
                        })));
                };
            },
            /** fn sau n khung vẽ thật (đếm update, không theo đồng hồ). */
            afterFrames: function (n, fn) {
                var Wt = cc.Node.extend({ update: function () {
                    if (--n > 0) return;
                    this.unscheduleUpdate();
                    if (!o.dead) fn();
                } });
                var w = new Wt();
                root.addChild(w);
                w.scheduleUpdate();
            }
        };
        return o;
    }

    return { make: make, LD: LD };
})();

/**
 * Màn chuyển hồ sơ sảnh <-> bàn (anh 01/12 "chạm hồ sơ treo / back treo"): hồ sơ đóng (dos_closed, Codex) bay từ thẻ vụ ra giữa
 * màn + nền nỉ phủ kín -> lật mở (dos_open) + chữ "Đang vào hiện trường..." + kính lúp xoay; dưới đó bàn dựng RẢI mỗi khung;
 * xong -> trang hồ sơ phóng nhẹ + mờ, nền mờ -> bàn. Về sảnh: nền phủ + hồ sơ mở lật đóng -> sảnh hiện lại (giữ sống) ->
 * hồ sơ đóng bay về thẻ vụ. Đo: số khung > 50 ms trong cả đoạn (log mn_perf).
 */
var MNTrans = (function () {
    /**
     * Màn hồ sơ chuyển sảnh <-> bàn (anh 01/12 bản 2: "về sảnh hồ sơ không có chữ nên nhìn như treo", "dừng ở hồ sơ rất lâu"):
     * dựng MỘT lần, giữ sống (ẩn) - lúc chạm không tạo ảnh / chữ TTF; chữ "Đang vào hiện trường" (+ dòng nhỏ tên vụ · cỡ · mức) /
     * "Trở về dinh thự" + 3 chấm chạy + kính lúp lắc + trang hồ sơ thở - không lúc nào đứng im. Anh 01/12 bản 3 ("nhanh quá, nên có
     * chút delay để đọc"): chữ giữ ĐỌC ĐƯỢC tối thiểu HOLD = 0,9 s kể từ lúc hiện rõ (whenRead); việc dựng chạy ngầm trong lúc giữ,
     * HOLD chỉ là sàn. Nhịp: vào = bay 0,22 s + lật 0,14 s (chữ rõ ~0,46 s) -> giữ -> đóng 0,27 s (~1,6 s); về = nền + trang có chữ
     * (rõ ~0,1 s) -> giữ -> lật đóng + bay về thẻ 0,31 s (~1,3 s).
     */
    function make(scene) {
        var S = MNArt.stage(1800), st = S.node, W = S.W, H = S.H;
        var root = new cc.Node();
        root.addChild(st);
        scene.addChild(root, 60);
        var bg = MNArt.sprite('bg_felt'), bcs = bg.getContentSize();
        bg.setScale(Math.max(W / bcs.width, H / bcs.height) * 1.02);
        bg.setPosition(W / 2, H / 2);
        st.addChild(bg, 0);
        var dc = MNArt.sprite('dos_closed'), dO = MNArt.sprite('dos_open'), dcs = dc.getContentSize(), dos = dO.getContentSize();
        var kD = Math.min(H * 0.56 / dcs.height, (W - 120) / dcs.width), kO = kD * dcs.height / dos.height;
        var cx = W / 2, cy = H * 0.52;
        st.addChild(dc, 2); st.addChild(dO, 2);
        // chữ: không dấu chấm cuối (3 chấm riêng chạy), co vừa trang; chấm đặt ngay sau chữ, cùng dòng
        var mkTx = function (str) {
            var g = new cc.Node();
            var lb = MNArt.label(String(str).replace(/(\.\.\.|…)\s*$/, ''), 46, MNArt.C.navy, { font: 'black' });
            MNArt.fit(lb, dos.width * kO * 0.7, 0);
            var w = MNArt.w(lb), k = lb.getScaleY(), dots = [];
            lb.setPosition(-w * 0.06, 0);
            g.addChild(lb);
            for (var i = 0; i < 3; i++) {
                var d = MNArt.label('.', 46, MNArt.C.navy, { font: 'black' });
                d.setScale(k);
                d.setPosition(-w * 0.06 + w / 2 + 6 + i * 15 * k * 1.1, 0);
                g.addChild(d);
                dots.push(d);
            }
            g.setPosition(cx + dos.width * kO * 0.02, cy - dos.height * kO * 0.05);
            st.addChild(g, 3);
            return { g: g, lb: lb, dots: dots };
        };
        var txIn = mkTx(MNText.T.entering), txOut = mkTx(MNText.T.returning), sub = null;
        var HOLD = 900, tClear = 0, waiters = [];
        var gl = MNArt.sprite('ld_glass', 120);
        gl.setPosition(cx, cy + dos.height * kO * 0.12);
        st.addChild(gl, 3);
        var pf = {};
        var PT = cc.Node.extend({ update: function () {
            if (!root.isVisible()) return;
            var now = Date.now(), dt = now - pf.last;
            pf.last = now; pf.n++;
            if (pf.n > 1) { if (dt > 50) { pf.jank++; pf.jl += ' ' + (now - pf.t0) + ':' + dt; } if (dt > pf.mx) pf.mx = dt; }
            if (waiters.length && tClear && now - tClear >= HOLD) { var w = waiters; waiters = []; for (var i = 0; i < w.length; i++) w[i](); }
        } });
        var ptk = new PT();
        root.addChild(ptk);
        ptk.scheduleUpdate();
        var toSt = function (r) {
            if (!r) return null;
            var k = st.getScaleX();
            return { x: (r.x - st.getPositionX()) / k, y: (r.y - st.getPositionY()) / k, w: r.w / k, h: r.h / k };
        };
        var parts = [bg, dc, dO, txIn.g, txOut.g, gl];
        var stopAll = function () {
            root.stopAllActions();
            for (var i = 0; i < parts.length; i++) parts[i].stopAllActions();
            [txIn, txOut].forEach(function (t) { t.lb.stopAllActions(); t.dots.forEach(function (d) { d.stopAllActions(); }); });
        };
        // chữ + chấm chạy + kính lắc: bật / tắt (fade từng lá - bẫy cascade)
        var talk = function (t, on) {
            var all = [t.lb].concat(t.dots);
            t.g.setVisible(true);
            if (on && sub) all.push(sub);
            all.forEach(function (n) { n.stopAllActions(); n.runAction(on ? cc.fadeIn(0.1) : cc.fadeOut(0.1)); });
            if (on) {
                root.runAction(cc.sequence(cc.delayTime(0.1), cc.callFunc(function () { tClear = Date.now(); pf.clear = tClear - pf.t0; })));
                // trang hồ sơ thở nhẹ trong lúc giữ
                dO.runAction(cc.repeatForever(cc.sequence(cc.delayTime(0.1), cc.scaleTo(0.55, kO * 1.014).easing(cc.easeSineInOut()),
                    cc.scaleTo(0.55, kO).easing(cc.easeSineInOut()))));
                t.g.runAction(cc.repeatForever(cc.sequence(
                    cc.callFunc(function () { t.dots[0].setVisible(true); t.dots[1].setVisible(false); t.dots[2].setVisible(false); }), cc.delayTime(0.18),
                    cc.callFunc(function () { t.dots[1].setVisible(true); }), cc.delayTime(0.18),
                    cc.callFunc(function () { t.dots[2].setVisible(true); }), cc.delayTime(0.28))));
                gl.stopAllActions();
                gl.setVisible(true);
                gl.runAction(cc.fadeIn(0.12));
                gl.runAction(cc.repeatForever(cc.sequence(cc.rotateTo(0.32, 16).easing(cc.easeSineInOut()), cc.rotateTo(0.32, -16).easing(cc.easeSineInOut()))));
            } else {
                gl.runAction(cc.fadeOut(0.1));
            }
        };
        var o = {
            pf: pf, lang: MNSave.get().lang,
            /** Trạng thái đầu mỗi lần dùng: mọi mảnh ẩn, nền trong. */
            reset: function () {
                stopAll();
                root.setVisible(true);
                bg.setOpacity(0); bg.setVisible(true);
                dc.setVisible(false); dO.setVisible(false); dc.setOpacity(255); dO.setOpacity(255);
                gl.setOpacity(0); gl.setRotation(0); gl.setVisible(false);
                [txIn, txOut].forEach(function (t) { t.g.setVisible(false); [t.lb].concat(t.dots).forEach(function (n) { n.setOpacity(0); }); });
                if (sub) { sub.removeFromParent(true); sub = null; }
                tClear = 0; waiters = [];
                pf.t0 = Date.now(); pf.clear = 0; pf.last = pf.t0; pf.n = 0; pf.jank = 0; pf.mx = 0; pf.jl = '';
            },
            /** fn() khi chữ đã hiện rõ đủ HOLD ms (sàn đọc được); đã đủ thì chạy ở khung kế. */
            whenRead: function (fn) { waiters.push(fn); },
            readLeft: function () { return tClear ? Math.max(0, HOLD - (Date.now() - tClear)) : HOLD; },
            /** Dòng nhỏ dưới chữ chính (vào bàn: tên vụ · cỡ · mức). Gọi trước open. */
            subtitle: function (str) {
                if (sub) { sub.removeFromParent(true); sub = null; }
                if (!str) return;
                sub = MNArt.label(str, 30, cc.color(70, 84, 110), { font: 'bold' });
                MNArt.fit(sub, dos.width * kO * 0.72, 0);
                sub.setPosition(cx + dos.width * kO * 0.02, cy - dos.height * kO * 0.05 - 62);
                sub.setOpacity(0);
                st.addChild(sub, 3);
            },
            end: function (done) {
                stopAll();
                gl.stopAllActions();
                root.setVisible(false);
                if (done) done();
            },
            /** Sảnh -> bàn: hồ sơ từ thẻ ra giữa (0,26 s), lật mở có chữ; opaque() khi nền phủ kín, covered() khi trang mở xong. */
            open: function (from, opaque, covered) {
                var fr = toSt(from) || { x: cx, y: cy, w: W * 0.3, h: W * 0.3 };
                dc.setVisible(true);
                dc.setPosition(fr.x, fr.y);
                dc.setScale(Math.max(0.05, fr.h / dcs.height));
                bg.runAction(cc.sequence(cc.fadeTo(0.2, 255), cc.callFunc(function () { if (opaque) opaque(); })));
                dc.runAction(cc.sequence(cc.spawn(cc.moveTo(0.22, cc.p(cx, cy)), cc.scaleTo(0.22, kD)).easing(cc.easeSineOut()),
                    cc.scaleTo(0.07, 0.02, kD).easing(cc.easeSineIn()), cc.callFunc(function () {
                        dc.setVisible(false);
                        dO.setVisible(true); dO.setPosition(cx, cy); dO.setScale(0.02, kO);
                        dO.runAction(cc.scaleTo(0.07, kO, kO).easing(cc.easeSineOut()));
                        talk(txIn, true);
                    })));
                root.runAction(cc.sequence(cc.delayTime(0.38), cc.callFunc(function () { covered(); })));
            },
            /** Bàn đã dựng: trang hồ sơ phóng nhẹ + mờ, nền mờ -> lộ bàn (0,3 s). */
            close: function (done) {
                talk(txIn, false);
                dO.stopAllActions();
                dO.runAction(cc.spawn(cc.scaleTo(0.24, kO * 1.2).easing(cc.easeSineIn()), cc.fadeOut(0.24)));
                bg.runAction(cc.sequence(cc.delayTime(0.03), cc.fadeOut(0.22)));
                root.runAction(cc.sequence(cc.delayTime(0.27), cc.callFunc(function () { o.end(done); })));
            },
            /** Bàn -> sảnh: nền phủ + trang mở có chữ "Trở về dinh thự" rồi lật đóng; covered() khi nền kín (0,2 s). */
            cover: function (covered) {
                bg.runAction(cc.fadeTo(0.14, 255));
                dO.setVisible(true); dO.setPosition(cx, cy); dO.setScale(kO * 0.9); dO.setOpacity(0);
                dO.runAction(cc.spawn(cc.fadeIn(0.12), cc.scaleTo(0.12, kO).easing(cc.easeSineOut())));
                talk(txOut, true);
                root.runAction(cc.sequence(cc.delayTime(0.2), cc.callFunc(function () { covered(); })));
            },
            /** Sảnh đã hiện dưới nền: chữ tắt, trang lật đóng rồi bay về thẻ vụ, nền mờ (0,36 s). */
            uncover: function (to, done) {
                talk(txOut, false);
                dO.stopAllActions();
                dO.runAction(cc.sequence(cc.scaleTo(0.06, 0.02, kO).easing(cc.easeSineIn()), cc.callFunc(function () {
                    dO.setVisible(false);
                    dc.setVisible(true); dc.setPosition(cx, cy); dc.setScale(0.02, kD); dc.setOpacity(255);
                    var tr = toSt(to) || { x: cx, y: cy - H * 0.1, w: 0, h: dcs.height * kD * 0.2 };
                    dc.runAction(cc.sequence(cc.scaleTo(0.04, kD, kD).easing(cc.easeSineOut()),
                        cc.spawn(cc.moveTo(0.16, cc.p(tr.x, tr.y)), cc.scaleTo(0.16, Math.max(0.05, tr.h / dcs.height))).easing(cc.easeSineInOut()),
                        cc.fadeOut(0.04)));
                })));
                bg.runAction(cc.sequence(cc.delayTime(0.06), cc.fadeOut(0.2)));
                root.runAction(cc.sequence(cc.delayTime(0.31), cc.callFunc(function () { o.end(done); })));
            },
            kill: function () { o.end(null); }
        };
        o.reset();
        root.setVisible(false);
        return o;
    }
    /** Lấy màn hồ sơ giữ sống của scene (dựng lần đầu / đổi ngôn ngữ thì dựng lại). */
    function get(scene) {
        var T = scene._trK;
        if (T && T.lang === MNSave.get().lang && T.alive && T.alive()) return T;
        if (T) T.kill();
        T = make(scene);
        var r = scene._trK = T;
        r.alive = function () { return !scene._trDead; };
        return T;
    }
    return { make: make, get: get };
})();

var ManorMysteriesGameScene = cc.Scene.extend({
    onEnter: function () {
        this._super();
        var self = this;
        MNDiag.reportPrev();
        MNDiag.stage('enter');
        MNDiag.send('mn_boot', 'enter');
        this._t0 = Date.now();
        cc.eventManager.addListener(cc.EventListener.create({
            event: cc.EventListener.KEYBOARD,
            onKeyReleased: function (code, ev) {
                if (code !== cc.KEY.back && code !== cc.KEY.escape && code !== cc.KEY.backspace) return;
                if (self._tr || self._ld) return;          // đang chuyển hồ sơ / loading: bỏ qua
                if (ev && ev.stopPropagation) ev.stopPropagation();
                var c = self._content;
                if (c && c.onBack) c.onBack();
                else if (self._failed) self.exitGame();
            }
        }), this);
        try {
            var cc0 = MNArt.cacheCheck();
            MNDiag.send('mn_perf', 'soat cache anh: ' + cc0.files + ' file, ' + (cc0.changed ? 'DOI -> go ' + cc0.n + ' texture' : 'khong doi') + ', ' + cc0.ms + ' ms');
        } catch (e) { MNDiag.error('cache', e); }
        try {
            MNSave.load();
            if (!MNSave.get().tut) { this.startTutorial(); this._preloadGame(); }    // lần đầu: vụ hướng dẫn tương tác
            else this._loadThenLobby();
        } catch (e) {
            this._fail('enter', e);
        }
    },

    /**
     * Vào game: màn LOADING (phương án B anh chọn 01/12, mockup manor-art/t6/ld_B.png) trong lúc nạp trước ảnh sảnh
     * (MNArt.preload, tiến trình thật, tối thiểu MIN_LOAD giây), đầy thanh -> kính lúp lướt qua logo (logo loé trong hình) ->
     * dựng sảnh dưới màn loading -> logo thu nhẹ, mọi thứ mờ dần 0,45 s (sảnh bung lần lượt như cũ). Ảnh sảnh đã có trong cache
     * (mở lại game trong phiên) -> vào thẳng sảnh: không bắt chờ giả, hiệu ứng bung của sảnh là chuyển cảnh.
     */
    _loadThenLobby: function () {
        var self = this, t0 = Date.now(), MIN_LOAD = 0.8;
        if (MNArt.preloadCached('lobby')) { this.toLobby(true); this._preloadGame(); return; }
        var ld = MNLoading.make(this);
        this.addChild(ld.node, 50);
        this._ld = ld;
        MNDiag.stage('preload lobby');
        var real = 0, finished = false, L = null, nAll = 0;
        this._pl = MNArt.preload('lobby', {
            par: 3,
            progress: function (d, n) { real = d / n; },
            done: function (n, ms) { real = 1; self._plMs = ms; self._plN = n; }
        });
        // thanh = min(thời gian / MIN_LOAD, 75 % nạp ảnh + 25 % dựng sảnh). Dựng sảnh RẢI sau khi ảnh nạp xong (sprite không nạp
        // đồng bộ), mỗi khung <= ~6 ms dưới màn loading, hiệu ứng vào sảnh giữ (Fx.hold) tới lúc chuyển cảnh
        ld.tick(function () {
            if (real >= 1 && !L && !self._failed) {
                MNUi.Fx.hold();
                MNDiag.stage('build lobby (rai)');
                var tc = Date.now();
                try { L = new MNLobby(self, true, true); } catch (e) { MNUi.Fx.release(); self._fail('build lobby', e); return; }
                nAll = L._steps.length || 1;
                ld.ctorMs = Date.now() - tc;
                self.addChild(L, 1);
                self._content = L;
            }
            if (L && L._steps.length) {
                var tb = Date.now();
                var yi = null;
                do {
                    var t1 = Date.now();
                    try { yi = L._steps.shift()(); } catch (e2) { self._fail('build lobby step', e2); return; }
                    ld.stepN++; ld.stepMx = Math.max(ld.stepMx, Date.now() - t1);
                    if (Date.now() - t1 > 25) ld.slow = (ld.slow || '') + ' #' + ld.stepN + ':' + (Date.now() - t1);
                } while (L._steps.length && Date.now() - tb < 6 && yi !== 'frame');     // 'frame' = để khung sau (ảnh to vẽ lần đầu)
            }
            var built = L ? 1 - L._steps.length / nAll : 0;
            var shown = Math.min((Date.now() - t0) / 1000 / MIN_LOAD, 0.75 * real + 0.25 * built);
            ld.set(shown);
            if (shown >= 1 && !finished && L && !L._steps.length) {
                finished = true;
                MNDiag.send('mn_boot', 'ok lobby (loading) win ' + Math.round(cc.winSize.width) + 'x' + Math.round(cc.winSize.height));
                self._bootOk = true;
                ld.finish(L, function () {
                    MNUi.Fx.release();
                    if (ld.node.getParent()) ld.node.removeFromParent(true);
                    self._ld = null;
                    MNDiag.clear();
                    self._preloadGame();
                });
            }
        });
    },

    /** Nạp nền ảnh bàn + popup sau khi sảnh hiện (sảnh bung xong ~0,8 s): 2 luồng, nghỉ 0,02 s giữa 2 ảnh; ảnh bàn (b_*) trước, popup sau. */
    _preloadGame: function () {
        var self = this;
        MNDiag.later(this, 0.8, function () {
            self._pl2 = MNArt.preload('game', { par: 2, gap: 0.02, host: self, done: function (n, ms) {
                MNDiag.send('mn_perf', 'preload game ' + n + ' anh ' + ms + 'ms');
                // dựng sẵn màn hồ sơ (giữ sống, ẩn) lúc sảnh rảnh: lúc chạm thẻ không còn tạo ảnh / chữ
                if (self.TRANS && !self._tr && !self._trDead) { var t = Date.now(); MNTrans.get(self); MNDiag.send('mn_perf', 'dung san ho so ' + (Date.now() - t) + 'ms'); }
            } });
        });
    },

    onExit: function () {
        try {
            if (this._pl) this._pl.cancel();
            if (this._ld) this._ld.dead = true;
            this._trDead = true;
            if (this._pl2) this._pl2.cancel();
            MNSave.flush();
            MNSound.stopAll();
            MNArt.unload();
        } catch (e) {
            MNDiag.error('exit', e);
        }
        this._super();
    },

    _swap: function (make, what) {
        var node = null, t0 = Date.now();
        MNDiag.stage('build ' + what);
        try { node = make(); } catch (e) { this._fail('build ' + what, e); return; }
        this._perf(what, Date.now() - t0);
        if (!node) { this._fail('build ' + what, 'null'); return; }
        var old = this._content;
        this._content = node;
        this.addChild(node);
        if (old && old.getParent()) old.removeFromParent(true);
        // dựng xong màn nào cũng xoá mốc (trước chỉ xoá lần đầu -> lần vào sau báo nhầm mn_prev_stuck 'build lobby', máy 30/11)
        if (this._bootOk) MNDiag.later(this, 0.5, function () { MNDiag.clear(); });
        if (!this._bootOk) {
            this._bootOk = true;
            var self = this;
            MNDiag.later(this, 0.5, function () {
                MNDiag.clear();
                var vs = cc.director.getVisibleSize ? cc.director.getVisibleSize() : cc.winSize;
                MNDiag.send('mn_boot', 'ok ' + what + ' win ' + Math.round(cc.winSize.width) + 'x' + Math.round(cc.winSize.height) +
                    ' vis ' + Math.round(vs.width) + 'x' + Math.round(vs.height) + ' kids ' + (self._content && self._content.getChildren ? self._content.getChildren().length : -1));
            });
        }
    },

    /**
     * Đo mượt (log mn_perf): thời gian dựng màn, khung đầu sau khi dựng, số khung > 50 ms trong 2,5 s đầu, khung dài nhất;
     * màn đầu kèm tổng từ lúc vào game (enter).
     */
    _perf: function (what, buildMs) {
        var self = this, last = Date.now(), t1 = last, f1 = -1, n = 0, jank = 0, mx = 0, enter = this._t0;
        if (this._perfN) this._perfN.stopAllActions(); else { this._perfN = new cc.Node(); this.addChild(this._perfN, -1); }
        var nd = this._perfN;
        nd.runAction(cc.repeatForever(cc.sequence(cc.delayTime(0.001), cc.callFunc(function () {
            var now = Date.now(), dt = now - last;
            last = now;
            if (f1 < 0) { f1 = now - t1; return; }
            n++;
            if (dt > 50) jank++;
            if (dt > mx) mx = dt;
            if (now - t1 > 2500) {
                nd.stopAllActions();
                var msg = what + ' build ' + buildMs + 'ms f1 ' + f1 + 'ms jank50 ' + jank + ' max ' + mx + 'ms frames ' + n;
                if (enter) { msg += ' tu_enter ' + (t1 + f1 - enter) + 'ms' + (self._plN !== undefined ? ' preload ' + self._plN + ' anh ' + self._plMs + 'ms' : ''); self._t0 = 0; }
                MNDiag.send('mn_perf', msg);
            }
        }))));
    },

    /** Dựng hỏng: gửi lỗi, hiện chữ báo (để anh chụp), 4 s sau tự về portal — không để màn trống không lối ra. */
    _fail: function (where, e) {
        MNDiag.error(where, e);
        if (this._failed) return;
        this._failed = true;
        try {
            var ws = cc.winSize;
            this.addChild(new cc.LayerColor(cc.color(40, 22, 10, 255), ws.width, ws.height), 100);
            var t = new cc.LabelTTF('MANOR MYSTERIES ERROR\n' + where + '\n' + String(e).substring(0, 160), 'Arial', 22,
                cc.size(ws.width * 0.9, 0), cc.TEXT_ALIGNMENT_CENTER);
            t.setPosition(ws.width / 2, ws.height / 2);
            this.addChild(t, 101);
        } catch (e2) { /* tới đây thì chỉ còn đường về */ }
        var self = this;
        MNDiag.later(this, 4, function () { self.exitGame(); });
    },

    /** Sảnh; first = vừa vào game (chưa xem hướng dẫn thì mở hướng dẫn ngay trên sảnh). */
    toLobby: function (first) {
        var self = this, L = this._lobby, old = this._content;
        if (this.TRANS && L && L.getParent() && old && old !== L && !this._tr) {
            // sảnh giữ sống: chỉ cập nhật thẻ đổi trạng thái (vụ vừa giải / mở khoá), không dựng lại lưới (anh 01/12)
            var tTap = Date.now(), tM = Date.now(), T = this._tr = MNTrans.get(this), ph = {}, lvidx = old.lv ? [old.lv, old.idx] : null;
            ph.make = Date.now() - tM;
            T.reset();
            T.cover(function () {
                ph.cover = Date.now() - tTap;
                if (old.getParent()) old.removeFromParent(true);
                self._content = L;
                var tw = Date.now();
                var nCh = L.wake();
                ph.wake = Date.now() - tw;
                T.whenRead(function () {
                ph.read = Date.now() - tTap; ph.clear = T.pf.clear;
                T.uncover(lvidx ? L.cardRect(lvidx[0], lvidx[1]) : null, function () {
                    self._tr = null;
                    MNDiag.send('mn_perf', 've sanh ' + MNSave.get().lang + ': tao ho so ' + ph.make + 'ms | phu ' + ph.cover + 'ms | chu ro ' + ph.clear + 'ms, du doc ' + ph.read + 'ms | wake ' + ph.wake + 'ms (the doi ' + nCh +
                        ') | tong ' + (Date.now() - tTap) + 'ms | khung ' + T.pf.n + ' >50ms ' + T.pf.jank + ' [' + T.pf.jl + ' ] max ' + T.pf.mx + 'ms');
                });
                });
            });
            return;
        }
        this._dropLobby();
        this._swap(function () { return new MNLobby(self, !!first); }, 'lobby');
    },

    /** Vào vụ idx (1..30) của mức lv. */
    /** Vào vụ: from = hộp thẻ vụ trên màn (toạ độ thế giới, sảnh) cho hồ sơ bay ra. TRANS: màn chuyển hồ sơ + dựng rải. */
    TRANS: true,
    startCase: function (lv, idx, from) {
        var self = this;
        lv = MNData.LEVELS[lv] || /^daily\/\d{6}$/.test(lv) || /^event\/\w+$/.test(lv) ? lv : 'veryeasy';      // daily/YYYYMM = vụ hôm nay, event/<id> = sự kiện
        idx = Math.max(1, Math.min(MNLevels.count(lv) || 1, idx | 0));
        if (this.TRANS && this._content && !this._tr) { this._goBoard(lv, idx, from); return; }
        this._dropLobby();
        this._swap(function () { return new MNBoard(self, lv, idx); }, 'case ' + lv + ' ' + idx);
        try { MNSound.music(true, 'game'); } catch (e) { MNDiag.error('music', e); }
    },

    /** Sảnh giữ sống (ẩn) -> gỡ hẳn khi đi đường dựng lại sảnh mới. */
    _dropLobby: function () {
        if (this._lobby && this._lobby.getParent() && this._lobby !== this._content) this._lobby.removeFromParent(true);
        this._lobby = null;
    },

    _goBoard: function (lv, idx, from) {
        // Đo từng pha (anh 01/12 "dừng ở hồ sơ rất lâu"): bàn dựng SONG SONG với hồ sơ bay (từ khung sau chạm, ẩn tới khi nền kín),
        // mở khi CẢ hồ sơ đã phủ (0,44 s) VÀ bàn dựng xong. Log mn_perf: tao ho so / phu / ctor / dung (buoc nang) / mo / tong / khung > 50.
        var self = this, old = this._content, what = 'case ' + lv + ' ' + idx, tTap = Date.now(), ph = {};
        var tM = Date.now(), T = this._tr = MNTrans.get(this);
        ph.make = Date.now() - tM;
        T.reset();
        var inf = MNLevels.info(lv, idx), lvN = (MNText.T.lvName || {})[lv];
        T.subtitle(inf ? MNText.title(inf.title) + ' · ' + inf.n + 'x' + inf.n + (lvN ? ' · ' + lvN : '') : '');
        var node = null, built = false, main = false, covered = false, opaque = false, read = false, nDone = 0;
        var log = function () {
            if (++nDone < 2) return;
            MNDiag.send('mn_perf', 'vao ' + what + ' ' + MNSave.get().lang + ' n' + node.P.n + ': tao ho so ' + ph.make + 'ms | phu ' + ph.cover + 'ms | chu ro ' + ph.clear +
                    'ms, du doc ' + ph.read + 'ms | ctor ' + ph.ctor + 'ms | phan chinh xong ' + ph.main + 'ms | mo luc ' + ph.closing + 'ms, ban hien du ' + ph.shown + 'ms | dung ' + ph.steps + ' buoc xong luc ' + ph.built + 'ms (nang:' + (ph.heavy || ' 0') + ') | tong ' + (Date.now() - tTap) +
                    'ms | khung ' + T.pf.n + ' >50ms ' + T.pf.jank + ' [' + T.pf.jl + ' ] max ' + T.pf.mx + 'ms');
        };
        var go = function () {
            if (!covered || !read || ph.closing || !(built || (main && Date.now() - tTap - ph.read > 500))) return;
            ph.closing = Date.now() - tTap;
            T.close(function () {
                ph.shown = Date.now() - tTap;
                self._tr = null;
                MNDiag.clear();
                log();
            });
        };
        var show = function () {
            // nền hồ sơ đã kín: bàn hiện (vẽ / nạp texture dưới nền), sảnh ngủ
            if (!node || node.isVisible()) return;
            node.setVisible(true);
            if (old && old.getParent()) {
                if (old instanceof MNLobby) { self._lobby = old; old.sleep(true); }
                else old.removeFromParent(true);
            }
            self._content = node;
        };
        T.open(from, function () { opaque = true; show(); }, function () {
            ph.cover = Date.now() - tTap; covered = true;
            try { MNSound.music(true, 'game'); } catch (e) { MNDiag.error('music', e); }
            T.whenRead(function () {
                ph.read = Date.now() - tTap; ph.clear = T.pf.clear; read = true;
                go();
                // dựng chưa xong: kiểm lại mỗi khung (mở khi xong, hoặc phần chính xong + quá 0,5 s)
                if (!ph.closing) { var K = cc.Node.extend({ update: function () { go(); if (ph.closing) { this.unscheduleUpdate(); this.removeFromParent(true); } } }); var k = new K(); self.addChild(k); k.scheduleUpdate(); }
            });
        });
        // khung đầu chỉ hồ sơ bay (phản hồi chạm ngay); dựng từ khung sau
        this._nextFrame(function () {
            var t0 = Date.now();
            MNDiag.stage('build ' + what);
            try { node = new MNBoard(self, lv, idx, true); } catch (e) { self._tr = null; T.kill(); self._fail('build ' + what, e); return; }
            ph.ctor = Date.now() - t0;
            node.setVisible(false);
            self.addChild(node, 1);
            if (opaque) show();
            // (a) anh 01/12: không đợi dựng hết - sàn / tường / đồ / biển xong là mở; thẻ nghi phạm dựng tiếp, bung từng thẻ
            node._onOpen = function () { main = true; ph.main = Date.now() - tTap; go(); };
            self._runSteps(node, function (stepMax, nSteps, heavy) {
                ph.steps = nSteps; ph.heavy = heavy; ph.built = Date.now() - tTap;
                show();
                built = true;
                go();
                log();
            });
        });
    },
    /** fn ở khung vẽ kế tiếp (đếm update). */
    _nextFrame: function (fn) {
        var R = cc.Node.extend({ update: function () { this.unscheduleUpdate(); if (this.getParent()) this.removeFromParent(true); fn(); } });
        var r = new R();
        this.addChild(r);
        r.scheduleUpdate();
    },

    /** Chạy các phần dựng của node (node._steps) dồn mỗi khung tới ~8 ms; xong -> 2 khung vẽ rồi done(bước dài nhất, số bước). */
    _runSteps: function (node, done) {
        var self = this, mx = 0, cnt = 0, wait = 2, heavy = '';
        var R = cc.Node.extend({ update: function () {
            var q = node._steps;
            if (q && q.length) {
                var t = Date.now();
                do {
                    var t1 = Date.now();
                    var yi = null, f = q.shift();
                    // bước đánh dấu _open (thẻ đầu của bàn): phần chính đã dựng -> mở hồ sơ, phần sau dựng tiếp dưới mắt (bung)
                    if (f._open && node._onOpen) { var oc = node._onOpen; node._onOpen = null; node._opened = true; oc(); }
                    try { yi = f(); } catch (e) { this.unscheduleUpdate(); self._fail('build steps', e); return; }
                    cnt++;
                    var dt = Date.now() - t1;
                    mx = Math.max(mx, dt);
                    if (dt > 8) heavy += ' ' + (f._n || '#' + cnt) + ':' + dt;
                } while (q.length && Date.now() - t < 8 && yi !== 'frame');
                return;
            }
            if (--wait > 0) return;
            this.unscheduleUpdate();
            if (this.getParent()) this.removeFromParent(true);
            done(mx, cnt, heavy);
        } });
        var r = new R();
        this.addChild(r);
        r.scheduleUpdate();
    },

    /** Vụ hướng dẫn tương tác (levels/tutorial.json). */
    startTutorial: function () {
        var self = this;
        this._swap(function () { return new MNBoard(self, 'tutorial', 1); }, 'tutorial');
        try { MNSound.music(true, 'game'); } catch (e) { MNDiag.error('music', e); }
    },

    exitGame: function () {
        try {
            MNDiag.clear();
            MNSave.flush();
            MNSound.stopAll();
        } catch (e) { /* vẫn phải về */ }
        if (typeof GameUtils !== 'undefined' && GameUtils.backToMainScene) GameUtils.backToMainScene();
    }
});
