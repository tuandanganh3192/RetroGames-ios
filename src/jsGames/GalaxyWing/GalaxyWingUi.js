/**
 * GalaxyWingUi.js — chrome UI dùng chung của Galaxy Wing.
 *
 *   GWUi     ảnh lẻ của sảnh (còn mỗi đồng xu ui_coin bay về ví; 04/11 vẽ lại xu lục giác như ví sảnh).
 *   GWPop    khung + nút + chữ của 7 popup reskin 03/11 (mảnh gp_*.webp, mockup pop_1).
 *   GW_POP   bố cục 7 popup, px mockup.
 *
 * Bộ khung/nút 9-slice cũ (ui_panel, ui_btn_*, ui_pill, ui_reward_cell, ui_ad, ui_btn_back)
 * đã gỡ cùng file khi 7 popup chuyển sang GWPop: không còn chỗ nào dùng.
 */

var GWUi = (function () {

    var DIR = 'res/GalaxyWing/';

    // file -> { w,h: cỡ thật }
    var UI = {
        coin: { file: 'ui_coin.webp', w: 102, h: 102 }
    };

    var _ready = false;

    function _paths() {
        var out = [];
        for (var k in UI) if (UI.hasOwnProperty(k)) out.push(DIR + UI[k].file);
        return out;
    }

    /** Icon nguyên ảnh, co về bề ngang `size` (giữ tỉ lệ). */
    function _icon(key, size) {
        var a = UI[key];
        var sp = new cc.Sprite(DIR + a.file);
        var s = a.w > 0 ? size / a.w : 1;
        sp.setScale(s);
        return sp;
    }

    return {
        preload: function (cb) {
            if (_ready) { if (cb) cb(); return; }
            cc.loader.load(_paths(), function () { _ready = true; if (cb) cb(); });
        },
        isReady: function () { return _ready; },

        coin: function (size) { return _icon('coin', size); }
    };
})();


/**
 * GWPop — khung POPUP reskin 03/11 (mockup pop_1, 7 popup: điểm danh, qua màn, kết ván,
 * hồi sinh, rời game, tạm dừng, power-up). Mảnh ảnh res/GalaxyWing/gp_*.webp do Codex vẽ,
 * cắt bằng gw-reskin-art/pop/cut.py; mọi số đo dưới đây là PX MOCKUP 1024x1536.
 *
 * Khung dựng 3 khúc: nắp trên + nắp dưới đặt đúng cỡ, THÂN giữa là một dải 4 hàng kéo dọc
 * (lòng khung đã lấy trung bình nên kéo không ra vệt), đèn cam hai hông đặt đè lên thân.
 * Nhờ vậy cùng một bộ ảnh ra được cả khung cao (qua màn / kết ván) lẫn khung thấp (rời
 * game / tạm dừng), và đáy khung bám theo số nút thật (nút x2 chỉ có khi có quảng cáo).
 *
 * Toạ độ: 'card' đứng giữa màn và là node duy nhất bị co giãn lúc bật; con của nó viết
 * bằng toạ độ cục bộ (lx/ly). Hộp dò chạm ghi theo toạ độ MÀN (sx/sy) ở cỡ cuối — chạm
 * đọc toạ độ thô, và lúc bật popup đang co thì chạm bị chặn bằng cờ của bên gọi.
 */
var GWPop = (function () {
    var DIR = 'res/GalaxyWing/';
    var K = 500 / 1024;
    // nắp trên/dưới: cắt từ hàng 137..410 và 1205..1443 của tờ khung (mép alpha 140 / 1440)
    var CAP_T = 273, CAP_B = 238, CAP_W = 974, OFF_T = 3, OFF_B = 3;
    var LAMP_W = 75, LAMP_XL = 62.5, LAMP_XR = 961.5;
    var WFIT = 0.92;
    // Lòng tấm nút (bỏ hai đầu sọc / vát) ~ BTN_FACE bề ngang tấm: chữ nhãn luôn có trần này (trừ icon + khe).
    // Chữ trên máy (font thật, viền, nghiêng) rộng hơn harness: anh 04/11 "Text resume trong gui paused đang
    // bị hơi tràn ra ngoài nút" — co theo bề ngang ĐO TRÊN MÁY nên không còn tràn ở mọi popup.
    var BTN_FACE = 0.6;

    function file(name) { return DIR + 'gp_' + name + '.webp'; }

    function Pop(parent, z, o) {
        var W = cc.winSize.width, H = cc.winSize.height;
        this.W = W; this.H = H;
        this.k = K * Math.min(1, H / 750);
        this.top = o.top; this.bot = o.bot;
        this.mc = (o.top + o.bot) / 2;
        this.hits = [];
        this.root = new cc.Node();
        parent.addChild(this.root, z);
        if (o.scrim !== 0) {
            this.scrim = new cc.LayerColor(cc.color(0, 0, 0, o.scrim || 175), W, H);
            this.root.addChild(this.scrim, 0);
        }
        this.card = new cc.Node();
        this.card.setPosition(W / 2, H / 2);
        this.root.addChild(this.card, 1);
        this.frame(o.cap || 'fr_top', o.lamps || []);
    }

    Pop.prototype = {
        // ── quy đổi px mockup -> cục bộ card / màn ──
        lx: function (xm) { return (xm - 512) * this.k; },
        ly: function (ym) { return -(ym - this.mc) * this.k; },
        sx: function (xm) { return this.W / 2 + this.lx(xm); },
        sy: function (ym) { return this.H / 2 + this.ly(ym); },

        /**
         * Mảnh gp_<name>, bề ngang w (và cao h nếu kéo riêng) px mockup, tâm (xm, ym).
         * Có par thì (xm, ym) là độ lệch px mockup so với node cha (y hướng xuống như mockup).
         */
        put: function (name, xm, ym, w, h, z, par) {
            var sp = new cc.Sprite(file(name));
            var cs = sp.getContentSize();
            if (cs.width > 0) {
                var s = w * this.k / cs.width;
                sp.setScaleX(s);
                sp.setScaleY(h ? h * this.k / cs.height : s);
            }
            if (par) sp.setPosition(xm * this.k, -ym * this.k);
            else sp.setPosition(this.lx(xm), this.ly(ym));
            (par || this.card).addChild(sp, z || 1);
            return sp;
        },

        /** Khung 3 khúc + đèn hông. lamps = tâm dọc các cặp đèn (px mockup). */
        frame: function (capName, lamps) {
            var k = this.k, t = this.top - OFF_T, b = this.bot + OFF_B;
            var midTop = t + CAP_T, midBot = b - CAP_B;
            var top = new cc.Sprite(file(capName));
            var cs = top.getContentSize(), s = cs.width > 0 ? CAP_W * k / cs.width : 1;
            top.setScale(s);
            top.setAnchorPoint(cc.p(0.5, 1));
            top.setPosition(0, this.ly(t));
            this.card.addChild(top, 0);
            var bot = new cc.Sprite(file('fr_bot'));
            bot.setScale(s);
            bot.setAnchorPoint(cc.p(0.5, 0));
            bot.setPosition(0, this.ly(b));
            this.card.addChild(bot, 0);
            if (midBot > midTop) {
                // Thân phủ lấn 2 px vào mỗi nắp: hai khúc gặp nhau đúng một hàng thì làm
                // tròn toạ độ trên máy có lúc hở ra một chỉ sáng.
                var mid = new cc.Sprite(file('fr_mid'));
                var ms = mid.getContentSize();
                mid.setAnchorPoint(cc.p(0.5, 1));
                mid.setScaleX(s);
                if (ms.height > 0) mid.setScaleY((midBot - midTop + 4) * k / ms.height);
                mid.setPosition(0, this.ly(midTop - 2));
                this.card.addChild(mid, -1);
            }
            for (var i = 0; i < lamps.length; i++) {
                this.put('fr_lamp_l', LAMP_XL, lamps[i], LAMP_W, 0, 0);
                this.put('fr_lamp_r', LAMP_XR, lamps[i], LAMP_W, 0, 0);
            }
        },

        /**
         * Chữ: cỡ theo cao chữ HOA đo trên mockup (cap px), co cho lọt maxW px mockup (co
         * đều, không ép ngang). o: font, color, ax, maxW, outline (cc.color), skew, z, par.
         */
        text: function (str, xm, ym, cap, o) {
            o = o || {};
            var font = o.font || GL_FONT_NUM;
            // Chữ mockup đậm như Russo nhưng hẹp hơn ~8%: hạ cỡ đều cho BỀ NGANG khớp
            // mockup (bố cục giữ đúng chỗ), không ép ngang.
            var size = Math.max(6, Math.round(cap * this.k / GL_CAP[font] * WFIT * 10) / 10);
            var t = new ccui.Text(str, font, size);
            t.setAnchorPoint(cc.p(o.ax === undefined ? 0.5 : o.ax, 0.5));
            if (o.par) t.setPosition(xm * this.k, -ym * this.k);
            else t.setPosition(this.lx(xm), this.ly(ym));
            t.setColor(o.color || cc.color(255, 255, 255));
            if (o.outline && t.enableOutline) t.enableOutline(o.outline, 2);
            if (t.enableShadow) t.enableShadow(cc.color(0, 0, 0, 170), cc.size(0, -2));
            if (o.skew) t.setSkewX(o.skew);
            var w = t.getContentSize().width, mw = (o.maxW || 0) * this.k;
            if (mw > 0 && w > mw) t.setScale(mw / w);
            (o.par || this.card).addChild(t, o.z || 4);
            return t;
        },

        /**
         * Nút: tấm gp_b_<plate> (bề ngang w px mockup, cao h nếu kéo riêng) tâm (x, y);
         * nhãn + icon tuỳ chọn xếp thành MỘT KHỐI canh giữa nút (lệch shift px). Trả về
         * hộp dò chạm toạ độ màn {x, y, w, h, act, node, text}; node đặt đúng tâm nút để
         * co/giãn quanh chính nó. hitW/hitH = thân nút, không tính quầng sáng của tấm.
         */
        button: function (b) {
            var k = this.k;
            var hold = new cc.Node();
            hold.setPosition(this.lx(b.x), this.ly(b.y));
            this.card.addChild(hold, b.z || 3);
            this.put('b_' + b.plate, 0, 0, b.w, b.h || 0, 0, hold);
            var t = null;
            if (b.label) {
                var mw = b.maxW || (b.w * BTN_FACE - (b.icon ? b.iw + (b.gap || 0) : 0));
                t = this.text(b.label, 0, b.ty || 0, b.cap, {
                    color: b.color, outline: b.outline, skew: b.skew === undefined ? 10 : b.skew,
                    maxW: mw, par: hold, z: 2
                });
            }
            if (b.icon) {
                var ic = this.put(b.icon, 0, b.iy || 0, b.iw, 0, 1, hold);
                var iw = b.iw * k, gap = (b.gap || 0) * k;
                var tw = t ? t.getContentSize().width * t.getScaleX() : 0;
                var left = -(iw + gap + tw) / 2 + (b.shift || 0) * k;
                ic.setPositionX(left + iw / 2);
                if (t) { t.setAnchorPoint(cc.p(0, 0.5)); t.setPositionX(left + iw + gap); }
            } else if (t && b.shift) {
                t.setPositionX(b.shift * k);
            }
            var hw = (b.hitW || b.w * 0.92) * k, hh = (b.hitH || (b.h || b.w * 0.25)) * k;
            var r = { x: this.sx(b.x) - hw / 2, y: this.sy(b.y) - hh / 2, w: hw, h: hh,
                      act: b.act, node: hold, text: t };
            this.hits.push(r);
            return r;
        },

        /** Nút trúng điểm chạm (toạ độ màn), không trúng thì null. */
        hit: function (p) {
            for (var i = 0; i < this.hits.length; i++) {
                var r = this.hits[i];
                if (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) return r;
            }
            return null;
        },

        /** Bỏ một nút khỏi danh sách dò chạm (nút x2 sau khi đã nhận). */
        drop: function (r) {
            var i = this.hits.indexOf(r);
            if (i >= 0) this.hits.splice(i, 1);
        },

        /** Điểm chạm có nằm trong khung không (rời game: chạm ra ngoài = đóng). */
        inside: function (p) {
            return p.x >= this.sx(28) && p.x <= this.sx(996) &&
                   p.y <= this.sy(this.top) && p.y >= this.sy(this.bot);
        },

        /** Nảy vào từ s0. Director đang pause (rời game / tạm dừng) thì đừng gọi: action đứng. */
        popIn: function (s0, dur) {
            var c = this.card;
            c.setScale(s0 || 0.6);
            c.runAction(cc.sequence(
                cc.scaleTo(dur || 0.26, 1).easing(cc.easeBackOut()),
                cc.callFunc(function () { c.setScale(1); })));
        },

        close: function () {
            if (this.root) { this.root.removeFromParent(); this.root = null; }
            this.hits = [];
        }
    };

    return {
        open: function (parent, z, o) { return new Pop(parent, z, o); },
        file: file,
        // màu chữ đo trên mockup
        GOLD:      function () { return cc.color(255, 226, 92); },
        GOLD_DEEP: function () { return cc.color(253, 214, 72); },
        WHITE:     function () { return cc.color(250, 250, 250); },
        RED:       function () { return cc.color(255, 112, 108); },
        INK_RED:   function () { return cc.color(70, 14, 4); },     // viền chữ trên nút đỏ/cam
        INK_BLUE:  function () { return cc.color(6, 22, 48); },     // viền chữ trên nút xanh / nền tối
        INK_GREEN: function () { return cc.color(6, 44, 12); }
    };
})();

/**
 * Bố cục 7 popup, PX MOCKUP đo trên xem/mockup_popup/day_du/*.png (gw-reskin-art/pop/full_*.png).
 * Mảnh ảnh: [tâm x, tâm y, bề ngang cả ảnh]; nút thêm [.., hitW, hitH] = thân nút (không quầng);
 * chữ: cao chữ HOA (cap). Khung: [mép trên, mép dưới] + tâm dọc các cặp đèn hông.
 */
var GW_POP = {
    end: {      // GAME OVER / VICTORY
        frame: [140, 1440], lamps: [469, 1133], title: [236.6, 960],
        rowY: [470, 597.5, 727], row: [512.5, 805],
        icon: [[203, 90], [203, 100], [208, 100]], lbl: [283, 37], val: [867, 45],
        ad: [511.5, 894.5, 749, 719, 117], adTxt: [37, 120, 26, 11, 454],     // cap, icon, khe, lệch, rộng chữ
        again: [513, 1095.5, 838, 817, 183], againTxt: [67, 7, -7.5],         // cap, lệch x, lệch y
        lobby: [513, 1280, 468, 441, 116], lobbyTxt: 37,
        adGap: 164                    // không có nút x2: hai nút dưới + đáy khung kéo lên chừng này
    },
    stage: {    // STAGE n CLEAR
        frame: [140, 1440], lamps: [469, 1133], plate: [201.9, 475], plateTxt: [202, 36],
        title: [313.8, 841], stars: [[322, 473], [512, 473], [697, 471]], star: 170,
        rowY: [606.5, 715.5, 824.5], row: [512, 803, 120],
        icon: [[191, 88], [191, 88], [205, 92]], lbl: [269, 33], val: [858, 40],
        ad: [509, 971, 749, 720, 118], adTxt: [36, 118, 30, 11, 449],
        next: [509, 1134.5, 817, 800, 155], nextTxt: [55, 3],
        lobby: [513.5, 1296.5, 468, 108, 445, 97], lobbyTxt: 33,
        adGap: 145
    },
    revive: {   // CONTINUE?
        frame: [140, 1440], lamps: [469, 1133], title: [249.8, 890],
        ship: [480, 638, 525], smoke: [622, 452, 160], spark: [588, 598, 130],
        ring: [813.5, 461, 223], ringTxt: 85,
        sub: [517, 963, 36], lines: [[140, 963], [888, 963], 62],
        watch: [512, 1112, 802, 783, 170], watchTxt: [62, 132, 42, 11.5],
        no: [510.5, 1282, 493, 477, 113], noTxt: 37,
        secs: 5                       // đếm ngược trong vòng tròn; về 0 = NO THANKS
    },
    leave: {    // LEAVE GAME? (back ở sảnh)
        frame: [517, 1037], lamps: [786], title: [615.8, 910], sub: [513, 745, 25],
        yes: [319.5, 876, 443, 383, 137], no: [735.5, 875.5, 389, 363, 133], btnTxt: 55
    },
    pause: {    // GAME PAUSED (back / < LOBBY giữa ván) — mockup pop/full_pause_snd.png (04/11: + dòng SOUND)
        frame: [422, 1348], lamps: [734, 923, 1117], title: [515.6, 993],
        ask: [517, 697, 47], warn: [[517, 772], [517, 822], 28],
        // dòng SOUND: tấm rãnh [x, y, w, h], loa / loa câm / công tắc bật / tắt [x, y, w], chữ [x trái, y, cap].
        // Loa + công tắc cùng tâm dọc với chữ (anh 04/11: "icon sound đặt thẳng text hơn"; mockup lệch xuống 4,5 px)
        snd: { panel: [512, 947, 807, 146.6], spk: [242, 947, 112.3], mute: [246.1, 947, 120.5],
               on: [707, 947, 259.7], off: [707, 947, 260.7], txt: [319, 947, 40] },
        resume: [303.5, 1151.5, 423, 400, 140], resumeTxt: [42, 42, 17, 19],
        quit: [721.5, 1151.5, 421, 393, 140], quitTxt: [42, 75, 21, 5]
    },
    armed: {    // POWER-UP ARMED (sau quảng cáo boost ở sảnh)
        frame: [412, 1120], lamps: [702, 901], title: [510.7, 980], sub: [513, 645, 30],
        lines: [[238, 650], [785, 649], 168],
        slots: [[237.5, 850], [512, 850.5], [787, 850]], slot: 273,
        icons: [['gun', 242, 820, 205], ['drone', 508, 807, 205], ['shield', 787, 812, 218]],
        lblY: 945, lblCap: 33
    },
    daily: {    // DAILY CHECK-IN
        frame: [140, 1440], lamps: [469, 1133], title: [235, 941],
        head: [373, 41, 60], lines: [[186.5, 374], [841.5, 374], 161],
        colX: [242.5, 518, 793], rowY: [555, 816.5], card: 267, cardOn: 286,
        dayDy: -86, dayCap: 34, pileDy: 5, pile: 144, amtDy: 79, amtCap: 46, check: [80, -38, 95],
        card7: [515, 1083, 820], day7: [726, 1021, 37], pile7: [732, 1094.5, 148], amt7: [729, 1158, 48],
        claim: [304, 1302.5, 430, 403, 121], x2: [726.5, 1302.5, 427, 412, 121],
        btnTxt: [45, 105, 30, 8]       // cap, icon phim, khe, lệch (nút x2)
    }
};
