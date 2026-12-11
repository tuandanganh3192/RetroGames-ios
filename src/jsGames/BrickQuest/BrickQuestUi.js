/**
 * BrickQuestUi.js — bộ chrome UI của Brick Quest.
 *
 * BỘ ẢNH SPACE (reskin 01/11/2026, anh duyệt 4 mockup). Mọi khung kính, nút,
 * chữ tiêu đề, khung sân và nền sảnh do Codex vẽ đúng theo mockup, tools/bq_art.py
 * cắt + đóng atlas bq_ui.webp/.plist (frame bq_u_<tên>). File này là chỗ DUY
 * NHẤT biết tên mảnh và cách kéo giãn chúng; mã màn chơi chỉ nói "cho tôi một
 * cái popup 440x300".
 *
 * MẢNH (bq_u_*):
 *   logo, back, lobby, gemchip, price        chữ / nút cố định — co ĐỀU (spW / spH)
 *   play, btn_again, btn_watch, btn_nothanks,
 *   btn_quit, btn_keep                       nút có chữ in sẵn — co ĐỀU
 *   btn_green, btn_gold                      nút trơn (gold có icon video bên trái)
 *   panel, popup, row, banner, day, day_on   khung kính đặc — Scale9 (nine)
 *   viewport, frame                          khung RỖNG lòng — Scale9 với cap = đúng bề
 *                                            dày viền (BQ_ART trong Defs), lòng trong suốt
 *   bar_bg, bar                              thanh tiến độ — Scale9 giữ hai đầu tròn
 *   ic_ammo, ic_power, ic_shield, check      icon tròn
 *   t_newbest, t_runover, t_continue,
 *   t_quit, t_daily                          chữ tiêu đề phát sáng in sẵn
 *   divider, emitter                         nét chia, đầu phát laser của hàng rào
 *
 * 9-SLICE VÀ KHUNG RỖNG: khung có lòng trong suốt kéo giãn KHÔNG rách khi cap
 * phủ hết viền và phần giữa toàn trong suốt — nên viewport / frame dùng cap đo
 * bằng tool (window()), không dùng cap 30% mặc định.
 *
 * Viên kim cương là bq_gem của atlas game (BQAssets): "thứ nhặt trong bàn" và
 * "tiền trong ví" cùng một hình là chủ ý. Icon video (bq_ui_ad.png) và chấm đỏ
 * (bq_ui_dot.png) giữ ảnh rời cũ, dùng chung cả bộ game casual.
 */

var BQUi = (function () {

    var DIR   = 'res/BrickQuest/';
    var ATLAS = DIR + 'bq_ui.webp';
    var PLIST = DIR + 'bq_ui.plist';
    var BGL   = DIR + 'bq_bg_lobby.webp';
    var AD    = DIR + 'bq_ui_ad.png';
    var DOT   = DIR + 'bq_ui_dot.png';
    var PRE   = 'bq_u_';

    var _ready = false;
    var _fresh = false;

    // Lớp 9-slice bind ở native nên không tra được bằng grep; dò lúc chạy. Thiếu
    // nó thì rơi về cc.Sprite kéo giãn — viền hơi méo nhưng vẫn HIỆN.
    var _S9 = (typeof ccui !== 'undefined' && ccui.Scale9Sprite) ? ccui.Scale9Sprite
            : (typeof cc !== 'undefined' && cc.Scale9Sprite) ? cc.Scale9Sprite
            : null;

    /** Như BQAssets._load: lần đầu mỗi lần nạp JS gỡ plist / texture cũ (atlas mới tải trong phiên). */
    function _load() {
        try {
            if (!_fresh) {
                cc.spriteFrameCache.removeSpriteFramesFromFile(PLIST);
                cc.textureCache.removeTextureForKey(ATLAS);
                cc.textureCache.removeTextureForKey(BGL);
                _fresh = true;
            }
            if (!cc.spriteFrameCache.getSpriteFrame(PRE + 'popup')) {
                cc.textureCache.addImage(ATLAS);
                cc.spriteFrameCache.addSpriteFrames(PLIST, ATLAS);
            }
            cc.textureCache.addImage(BGL);
            cc.textureCache.addImage(AD);
            cc.textureCache.addImage(DOT);
        } catch (e) {
            cc.log('BQUi: nap atlas loi - ' + e);
        }
    }

    function _frame(name) {
        var f = cc.spriteFrameCache.getSpriteFrame(PRE + name);
        if (!f) cc.log('BQUi: thieu frame ' + PRE + name);
        return f;
    }

    function _sp(name) {
        var f = _frame(name);
        return f ? new cc.Sprite(f) : new cc.Sprite();
    }

    /**
     * Khung Scale9 cỡ ngoài w x h (đv). `k` = đv trên mỗi px atlas: viền và bo
     * góc hiện ra dày bằng cap * k — cùng một mảnh mà k nhỏ là viền mảnh đi, hình
     * dạng không đổi (dựng tấm to 1/k lần rồi setScale(k)). `cap` = [trái, trên,
     * phải, dưới] px atlas; bỏ trống là 30% mỗi cạnh. Khung nhỏ hơn hai góc cộng
     * lại thì k tự co theo cho góc không chồng nhau.
     */
    function _nine(name, w, h, k, cap) {
        var f = _frame(name);
        if (!f) return new cc.Node();
        var r = f.getOriginalSize();
        var c = cap || [Math.floor(r.width * 0.3), Math.floor(r.height * 0.3),
                        Math.floor(r.width * 0.3), Math.floor(r.height * 0.3)];
        k = k || 0.5;
        var need = Math.min(w / ((c[0] + c[2] + 2) * k), h / ((c[1] + c[3] + 2) * k));
        if (need < 1) k *= need;
        if (!_S9) {
            var sp = new cc.Sprite(f);
            sp.setScale(w / r.width, h / r.height);
            return sp;
        }
        var n = new _S9(f);
        n.setCapInsets(cc.rect(c[0], c[1], Math.max(1, r.width - c[0] - c[2]),
                               Math.max(1, r.height - c[1] - c[3])));
        n.setContentSize(cc.size(w / k, h / k));
        n.setScale(k);
        n.__bqK = k;
        return n;
    }

    /** Đổi cỡ ngoài (đv) của khung _nine đã dựng — nhớ hệ số k của chính nó. */
    function _resize(n, w, h) {
        if (!n) return;
        var k = n.__bqK;
        if (k > 0) n.setContentSize(cc.size(w / k, h / k));
        else n.setContentSize(cc.size(w, h));
    }

    function _plain(file, size) {
        var sp = new cc.Sprite(file);
        var w = sp.getContentSize().width;
        if (size > 0 && w > 0) sp.setScale(size / w);
        return sp;
    }

    /**
     * Cụm "icon + chữ" căn giữa quanh (cx, cy). Bề ngang icon theo CỠ CHỮ (kw lần)
     * để icon cao xấp xỉ chữ dù nút mang chữ 12 hay 20.
     */
    function _iconLabel(ic, kw, text, font, fontSize, cx, cy, color) {
        var holder = new cc.Node();
        holder.setPosition(cx, cy);

        var t = new ccui.Text(text, font, fontSize);
        t.setAnchorPoint(cc.p(0, 0.5));
        if (color) t.setColor(color);

        var iw  = Math.round(fontSize * kw);
        var gap = Math.round(fontSize * 0.38);
        var w0 = ic.getContentSize().width;
        if (w0 > 0) ic.setScale(iw / w0);
        ic.setAnchorPoint(cc.p(0.5, 0.5));

        var total = iw + gap + t.getContentSize().width;
        ic.setPosition(-total / 2 + iw / 2, 0);
        t.setPosition(-total / 2 + iw + gap, 0);

        holder.addChild(ic, 1);
        holder.addChild(t, 1);
        holder.bqText = t;
        holder.bqIcon = ic;
        return holder;
    }

    function _gem(size) {
        var sp = BQAssets.makeItem('gem');
        var w = sp.getContentSize().width;
        if (size > 0 && w > 0) sp.setScale(size / w);
        return sp;
    }

    return {
        BGL: BGL,

        preload: function (cb) {
            _load();
            _ready = true;
            if (cb) cb();
        },
        isReady: function () { return _ready; },

        unload: function () {
            try {
                cc.spriteFrameCache.removeSpriteFramesFromFile(PLIST);
                cc.textureCache.removeTextureForKey(ATLAS);
                cc.textureCache.removeTextureForKey(BGL);
            } catch (e) { cc.log('BQUi.unload: ' + e); }
            _ready = false;
        },

        /** Cỡ px atlas của mảnh. */
        size: function (name) {
            var f = _frame(name);
            return f ? f.getOriginalSize() : cc.size(0, 0);
        },

        /** Sprite mảnh, cỡ px atlas. */
        sp: _sp,

        /** Sprite co ĐỀU cho rộng đúng w (đv). */
        spW: function (name, w) {
            var sp = _sp(name), cs = sp.getContentSize();
            if (cs.width > 0) sp.setScale(w / cs.width);
            return sp;
        },

        /** Sprite co ĐỀU cho cao đúng h (đv). */
        spH: function (name, h) {
            var sp = _sp(name), cs = sp.getContentSize();
            if (cs.height > 0) sp.setScale(h / cs.height);
            return sp;
        },

        nine: _nine,
        resize: _resize,

        // ── khung ──────────────────────────────────────────────────────
        popup:    function (w, h) { return _nine('popup', w, h, 0.62); },
        panel:    function (w, h) { return _nine('panel', w, h, 0.5); },
        window:   function (w, h) { return _nine('popup', w, h, 0.62); },
        banner:   function (w, h) { return _nine('banner', w, h, 0.5); },
        row:      function (w, h) { return _nine('row', w, h, h / 132); },
        button:   function (w, h) { return _nine('panel', w, h, 0.4); },
        panelThin: function (w, h, k) { return _nine('panel', w, h, 0.5 * (k > 0 ? k : 1)); },

        /** Thanh tiến độ: hai đầu tròn = cap nửa chiều cao mảnh. */
        gauge:   function (w, h) { return _nine('bar', w, h, h / 48, [24, 2, 24, 2]); },
        gaugeBg: function (w, h) { return _nine('bar_bg', w, h, h / 44, [22, 2, 22, 2]); },

        // ── icon ───────────────────────────────────────────────────────
        gem:    function (size) { return _gem(size); },
        dot:    function (size) { return _plain(DOT, size); },
        check:  function (size) {
            var sp = _sp('check'), w = sp.getContentSize().width;
            if (size > 0 && w > 0) sp.setScale(size / w);
            return sp;
        },

        /** Icon "xem video" dùng chung bộ game casual (ảnh rời 88x60). */
        adIcon: function (size) { return _plain(AD, size); },

        adLabel: function (text, font, fontSize, cx, cy, color) {
            return _iconLabel(new cc.Sprite(AD), 1.5, text, font, fontSize, cx, cy, color);
        },

        /** Cụm "kim cương + chữ" căn giữa quanh (cx, cy). */
        gemLabel: function (text, font, fontSize, cx, cy, color) {
            return _iconLabel(BQAssets.makeItem('gem'), 1.15, text, font, fontSize, cx, cy, color);
        }
    };
})();


/**
 * BQFx — hiệu ứng hạt gốc (plist cocos2d nguyên bản của game gốc).
 *
 * Bộ SPACE chỉ còn dùng chùm sao bung STAR lúc lên chương; vỡ gạch / nổ laser
 * giờ là mảnh pha lê + sóng xung kích + tia điện bằng sprite (GameLayer).
 * Bọc try/catch vì đây là trang trí thuần: plist tải thiếu không được làm sập
 * lượt chơi.
 */
var BQFx = {

    STAR:  'res/BrickQuest/bq_fx_starbust.plist',

    burst: function (parent, file, x, y, z, scale) {
        if (!parent) return null;
        try {
            var ps = new cc.ParticleSystem(file);
            if (!ps) return null;
            ps.setPosition(x, y);
            if (scale && scale !== 1 && ps.setScale) ps.setScale(scale);
            ps.setAutoRemoveOnFinish(true);
            if (ps.getDuration && ps.getDuration() < 0) ps.setDuration(0.4);
            parent.addChild(ps, z || 0);
            return ps;
        } catch (e) {
            cc.log('BQFx: khong dung duoc ' + file + ' - ' + e);
            return null;
        }
    }
};


/**
 * BQWow — chuyển động cho sảnh + popup (anh 05/11/2026: "vào sảnh, hoặc mở popup đều chưa có hiệu ứng, action khiến
 * user wow"). Thời gian / cỡ: BQ_FX_UI (Defs). Chỉ thêm CHUYỂN ĐỘNG — mọi cú vào kết thúc đúng toạ độ / cỡ cũ.
 *
 * Mảnh sáng đều lấy sẵn trong atlas game (BQAssets.makeFx, cộng màu): spark = sao bốn cánh (lấp lánh, chùm sao),
 * glow = đốm sáng mềm (quầng, ép dọc thành vệt sáng), ring = vòng sóng. Không DrawNode, không ảnh mới.
 *
 * Bẫy JSB đã tránh, giữ nguyên khi sửa:
 *  - repeatForever luôn là action NGOÀI CÙNG; trễ rồi lặp = sequence(delay, callFunc(runAction(repeatForever))).
 *  - cc.scaleTo nhận số TUYỆT ĐỐI: cỡ cuối của node ghi vào node.__bqS ở lần đầu (base) rồi mọi cú bung / thở nhân
 *    theo đó, không đọc cỡ đang dở giữa một cú khác.
 *  - Action tạo ngay lúc runAction; node mới addChild ngay trong cùng khung.
 *  - Độ mờ cha không lan xuống con nếu chưa setCascadeOpacityEnabled (vệt sáng, rút popup bật lan cho cây con).
 *  - ccui.Text / Scale9 có thể nuốt setOpacity trên máy -> cú vào / ra của chữ và khung dựa vào CỠ + ẩn / hiện, độ mờ
 *    chỉ là phần thêm.
 */
var BQWow = (function () {

    function F() { return BQ_FX_UI; }

    /** Cỡ cuối [sx, sy] của node: ghi lần đầu được hỏi (lúc node còn ở đúng cỡ cuối), các lần sau đọc lại. */
    function base(node) {
        if (!node.__bqS) node.__bqS = [node.getScaleX(), node.getScaleY()];
        return node.__bqS;
    }

    /**
     * Node "cụm" phủ khổ w x h, mỏ neo đặt đúng (cx, cy) trong toạ độ cha: con đặt toạ độ y như khi gắn thẳng vào
     * cha (ở cỡ 1 hai cách cho cùng một hình), còn cả cụm co / dời quanh (cx, cy).
     */
    function group(parent, cx, cy, w, h, z) {
        var n = new cc.Node();
        n.setContentSize(cc.size(w, h));
        n.setAnchorPoint(cc.p(w > 0 ? cx / w : 0, h > 0 ? cy / h : 0));
        n.setPosition(cx, cy);
        parent.addChild(n, z || 0);
        return n;
    }

    /** Sprite mảnh sáng `name` kéo về đúng w x h (cùng đơn vị toạ độ của cha), tô `col`. */
    function fx(name, w, h, col) {
        var sp = BQAssets.makeFx(name), cs = sp.getContentSize();
        if (cs.width > 0 && cs.height > 0) sp.setScale(w / cs.width, h / cs.height);
        if (col) sp.setColor(col);
        return sp;
    }

    /** Ẩn tới `delay` rồi bung từ k0 x cỡ cuối về đúng cỡ cuối (easeBackOut, quá đà ~6%). Trả lúc bung xong. */
    function popIn(node, delay, t, k0) {
        var f = F(), s = base(node);
        t = t || f.itemT;
        k0 = k0 || f.itemK0;
        delay = delay || 0;
        node.setVisible(false);
        node.setScale(s[0] * k0, s[1] * k0);
        node.runAction(cc.sequence(cc.delayTime(delay), cc.show(),
            cc.scaleTo(t, s[0], s[1]).easing(cc.easeBackOut())));
        return delay + t;
    }

    /** Đóng dấu: ẩn tới `delay` rồi hiện TO, giật về cỡ cuối theo bậc `steps` (mỗi bậc `hold` giây). Trả lúc xong. */
    function stampIn(node, delay, steps, hold) {
        var f = F(), s = base(node), a = [cc.delayTime(delay || 0), cc.show()];
        steps = steps || f.stampSteps;
        hold = hold || f.stampHold;
        node.setVisible(false);
        node.setScale(s[0] * steps[0], s[1] * steps[0]);
        for (var i = 1; i < steps.length; i++) a.push(cc.scaleTo(hold, s[0] * steps[i], s[1] * steps[i]));
        node.runAction(cc.sequence(a));
        return (delay || 0) + (steps.length - 1) * hold;
    }

    /**
     * Cụm sảnh vào chỗ: các node cụm (cỡ 1) ẩn tới `delay`, hiện ở cỡ / chỗ lệch theo BQ_FX_UI.grp[kind] rồi về đúng
     * chỗ cũ (easeBackOut). `land` chạy lúc node đầu vừa chạm chỗ. Trả lúc xong.
     */
    function grpIn(nodes, kind, delay, land) {
        var f = F(), K = f.grp[kind] || f.grp.pop;
        for (var j = 0; j < nodes.length; j++) {
            var n = nodes[j], x = n.getPositionX(), y = n.getPositionY();
            n.setVisible(false);
            n.setScale(K[0]);
            n.setPosition(x + K[1], y + K[2]);
            var seq = [cc.delayTime(delay), cc.show(),
                       cc.spawn(cc.moveTo(f.grpT, cc.p(x, y)), cc.scaleTo(f.grpT, 1)).easing(cc.easeBackOut())];
            if (j === 0 && land) seq.push(cc.callFunc(land));
            n.runAction(cc.sequence(seq));
        }
        return delay + f.grpT;
    }

    /** "Thở": phồng breathK quanh cỡ cuối rồi về, mãi mãi, bắt đầu sau `delay` (đợi cú bung xong). */
    function breathe(node, delay) {
        var f = F(), s = base(node);
        var go = function () {
            node.runAction(cc.repeatForever(cc.sequence(
                cc.scaleTo(f.breathT, s[0] * f.breathK, s[1] * f.breathK).easing(cc.easeSineInOut()),
                cc.scaleTo(f.breathT, s[0], s[1]).easing(cc.easeSineInOut()))));
        };
        if (delay > 0) node.runAction(cc.sequence(cc.delayTime(delay), cc.callFunc(go)));
        else go();
    }

    /**
     * Vệt sáng quét ngang qua nút / ô có tâm (cx, cy), cỡ w x h (toạ độ của `host`): hai vạch đốm sáng ép dọc,
     * nghiêng shineRot, cộng màu, mờ lên rồi tắt trong lúc chạy. Không có mặt nạ cắt nên vạch cao 0,78 cạnh ngắn và
     * đường chạy chừa `inset` x cạnh ngắn mỗi bên — vệt không bao giờ lấn ra viền. Lần đầu sau `delay`, rồi mỗi shineGap.
     */
    function shine(host, cx, cy, w, h, delay, z, inset) {
        var f = F(), s = Math.min(w, h), ins = (inset === undefined) ? 0.4 : inset;
        var x0 = cx - w / 2 + s * ins, x1 = cx + w / 2 - s * ins;
        if (x1 <= x0) return null;
        var bar = new cc.Node();
        bar.setCascadeOpacityEnabled(true);
        var col = cc.color(225, 245, 255);
        bar.addChild(fx('glow', s * 0.26, s * 0.78, col));
        var b = fx('glow', s * 0.1, s * 0.6, col);
        b.setPosition(s * 0.2, 0);
        bar.addChild(b);
        bar.setRotation(f.shineRot);
        bar.setOpacity(0);
        bar.setPosition(x0, cy);
        host.addChild(bar, (z === undefined) ? 5 : z);
        bar.runAction(cc.sequence(cc.delayTime(delay || 0), cc.callFunc(function () {
            bar.runAction(cc.repeatForever(cc.sequence(
                cc.moveTo(0, cc.p(x0, cy)),
                cc.spawn(cc.moveTo(f.shineT, cc.p(x1, cy)).easing(cc.easeSineInOut()),
                         cc.sequence(cc.fadeTo(f.shineT * 0.3, f.shineOp), cc.delayTime(f.shineT * 0.35),
                                     cc.fadeTo(f.shineT * 0.35, 0))),
                cc.delayTime(f.shineGap))));
        })));
        return bar;
    }

    /** Một hạt sao lấp lánh (mảnh spark) ở (x, y), cỡ `size`: hiện sau `delay`, nở + xoay, tan rồi tự gỡ. */
    function twinkle(parent, x, y, size, delay, col, z) {
        var f = F(), T = f.twkT, sp = BQAssets.makeFx('spark'), cw = sp.getContentSize().width;
        var k = cw > 0 ? size / cw : 1;
        sp.setPosition(x, y);
        sp.setScale(k * 0.2);
        sp.setOpacity(0);
        sp.setRotation(Math.random() * 40 - 20);
        if (col) sp.setColor(col);
        parent.addChild(sp, z || 0);
        sp.runAction(cc.sequence(cc.delayTime(delay || 0),
            cc.spawn(cc.rotateBy(T, 50),
                     cc.sequence(cc.spawn(cc.fadeTo(T * 0.35, f.twkOp), cc.scaleTo(T * 0.35, k).easing(cc.easeOut(2))),
                                 cc.spawn(cc.fadeTo(T * 0.65, 0), cc.scaleTo(T * 0.65, k * 0.25)))),
            cc.removeSelf()));
        return sp;
    }

    /**
     * Vùng lấp lánh: sau `delay`, cứ `gap` giây nảy một hạt sao ở chỗ ngẫu nhiên trong một ô của `rects`
     * ([x, y, rộng, cao] theo toạ độ `parent`), màu bốc ngẫu nhiên trong `cols`. Mọi hạt là con của node chủ trả về —
     * gỡ cha là hết, không hẹn giờ nào sống sót.
     */
    function sparkleZone(parent, rects, delay, gap, size, cols, z) {
        var f = F(), host = new cc.Node();
        parent.addChild(host, z || 0);
        if (!rects || !rects.length) return host;
        gap = gap || f.twkGap;
        size = size || f.twkSize;
        var one = function () {
            var r = rects[Math.floor(Math.random() * rects.length)];
            var col = cols ? cols[Math.floor(Math.random() * cols.length)] : null;
            twinkle(host, r[0] + Math.random() * r[2], r[1] + Math.random() * r[3], size * (0.6 + Math.random() * 0.6),
                    0, col, 0);
        };
        host.runAction(cc.sequence(cc.delayTime(delay || 0), cc.callFunc(function () {
            one();
            host.runAction(cc.repeatForever(cc.sequence(cc.delayTime(gap), cc.callFunc(one))));
        })));
        return host;
    }

    /** Chùm sao toả ra từ (x, y): `n` hạt bay tới vòng bán kính rx (dọc ry), nảy lệch nhau 0,02 s, sống 0,5 s. */
    function sparkBurst(parent, x, y, n, rx, ry, size, delay, col, z) {
        for (var i = 0; i < n; i++) {
            var a = (i / n) * Math.PI * 2 + Math.random() * 0.5, q = 0.75 + Math.random() * 0.4;
            var sp = BQAssets.makeFx('spark'), cw = sp.getContentSize().width;
            var k = (cw > 0 ? size / cw : 1) * (0.7 + Math.random() * 0.5);
            sp.setPosition(x + Math.cos(a) * rx * 0.2, y + Math.sin(a) * ry * 0.2);
            sp.setScale(k * 0.3);
            sp.setOpacity(0);
            if (col) sp.setColor(col);
            parent.addChild(sp, z || 0);
            sp.runAction(cc.sequence(cc.delayTime((delay || 0) + i * 0.02),
                cc.spawn(cc.moveTo(0.5, cc.p(x + Math.cos(a) * rx * q, y + Math.sin(a) * ry * q)).easing(cc.easeOut(2.5)),
                         cc.rotateBy(0.5, 90),
                         cc.sequence(cc.spawn(cc.fadeTo(0.1, 255), cc.scaleTo(0.1, k)), cc.delayTime(0.15),
                                     cc.spawn(cc.fadeTo(0.25, 0), cc.scaleTo(0.25, k * 0.3)))),
                cc.removeSelf()));
        }
    }

    /** Vòng sóng (mảnh ring) quanh (x, y): nở ringFrom -> ringTo lần khổ w x h, sáng lên rồi tan, tự gỡ. */
    function ringFlash(parent, x, y, w, h, delay, col, z) {
        var f = F(), r = BQAssets.makeFx('ring'), cs = r.getContentSize();
        var kx = w / Math.max(1, cs.width), ky = (h || w) / Math.max(1, cs.height);
        r.setPosition(x, y);
        r.setScale(kx * f.ringFrom, ky * f.ringFrom);
        r.setOpacity(0);
        if (col) r.setColor(col);
        parent.addChild(r, z || 0);
        r.runAction(cc.sequence(cc.delayTime(delay || 0),
            cc.spawn(cc.scaleTo(f.ringT, kx * f.ringTo, ky * f.ringTo).easing(cc.easeOut(2.5)),
                     cc.sequence(cc.fadeTo(f.ringT * 0.15, f.ringOp), cc.fadeTo(f.ringT * 0.85, 0))),
            cc.removeSelf()));
    }

    /**
     * Quầng sáng (mảnh glow) khổ w x h ở (x, y): mờ vào từ 0 lên op1 rồi sáng nhịp op1 <-> op0, mỗi nửa nhịp `t`.
     * t <= 0: chỉ mờ vào rồi đứng (popup có director.pause — vòng lặp sẽ đứng im giữa chừng). Trả sprite.
     */
    function glowPulse(parent, x, y, w, h, op0, op1, t, col, z) {
        var g = fx('glow', w, h, col);
        g.setPosition(x, y);
        g.setOpacity(0);
        parent.addChild(g, z || 0);
        if (t > 0) {
            g.runAction(cc.repeatForever(cc.sequence(
                cc.fadeTo(t, op1).easing(cc.easeSineInOut()),
                cc.fadeTo(t, op0).easing(cc.easeSineInOut()))));
        } else {
            g.runAction(cc.fadeTo(0.3, op1));
        }
        return g;
    }

    /** Lớp loé của sprite `sp` (frame bq_u_`name`): bản cộng màu của CHÍNH mảnh làm con của nó, trong suốt chờ flash. */
    function flashOf(sp, name) {
        var fl = BQUi.sp(name), cs = sp.getContentSize();
        var tx = fl.getTexture && fl.getTexture();
        var pm = tx && tx.hasPremultipliedAlpha && tx.hasPremultipliedAlpha();
        fl.setBlendFunc(pm ? cc.ONE : cc.SRC_ALPHA, cc.ONE);
        fl.setPosition(cs.width / 2, cs.height / 2);
        fl.setOpacity(0);
        sp.addChild(fl, 1);
        return fl;
    }

    function flash(fl, delay) {
        var f = F();
        fl.runAction(cc.sequence(cc.delayTime(delay || 0), cc.fadeTo(f.flashIn, f.flashOp), cc.fadeTo(f.flashOut, 0)));
    }

    /** Loé lặp: lần đầu sau delay + gap, rồi cứ `gap` giây một lần. */
    function flashLoop(fl, gap, delay) {
        var f = F();
        fl.runAction(cc.sequence(cc.delayTime(delay || 0), cc.callFunc(function () {
            fl.runAction(cc.repeatForever(cc.sequence(cc.delayTime(gap), cc.fadeTo(f.flashIn, f.flashOp),
                                                      cc.fadeTo(f.flashOut, 0))));
        })));
    }

    /**
     * Số đếm lên: nhãn hiện `from` ngay, sau `delay` đi tới `to` qua tối đa countSteps bậc trong `t` giây (nhanh đầu
     * chậm cuối). `fmt(v)` ra chuỗi (bỏ trống = số trơn); bậc cuối luôn đúng chuỗi của `to`. Trả lúc xong.
     */
    function countUp(lbl, from, to, t, delay, fmt) {
        var f = F(), n = Math.max(1, Math.min(f.countSteps, Math.abs(to - from))), a = [cc.delayTime(delay || 0)];
        t = t || f.countT;
        var put = function (v) { lbl.setString(fmt ? fmt(v) : ('' + v)); };
        put(from);
        for (var i = 1; i <= n; i++) {
            var q = i / n;
            var v = (i === n) ? to : Math.round(from + (to - from) * (1 - (1 - q) * (1 - q)));
            a.push(cc.callFunc((function (v) { return function () { put(v); }; })(v)));
            if (i < n) a.push(cc.delayTime(t / n));
        }
        lbl.runAction(cc.sequence(a));
        return (delay || 0) + t;
    }

    /** Popup mở: nền mờ dần vào (scrimT), khối bung popK0 -> popK1 -> 1 quanh mỏ neo của nó, `s` = cỡ cuối. */
    function boxIn(box, dim, s) {
        var f = F();
        if (dim) {
            dim.stopAllActions();
            dim.setOpacity(0);
            dim.runAction(cc.fadeTo(f.scrimT, 255));
        }
        box.stopAllActions();
        box.setScale(s * f.popK0);
        box.runAction(cc.sequence(
            cc.scaleTo(f.popT1, s * f.popK1).easing(cc.easeOut(2)),
            cc.scaleTo(f.popT2, s).easing(cc.easeSineOut())));
        return f.popT1 + f.popT2;
    }

    function cascade(n) {
        if (!n) return;
        try { n.setCascadeOpacityEnabled(true); } catch (e) {}
        var k = n.getChildren() || [];
        for (var i = 0; i < k.length; i++) cascade(k[i]);
    }

    /**
     * Popup đóng: khối co về outK + mờ (bật lan độ mờ cho cả cây con ngay lúc này), nền nhạt, xong mới `done` (gỡ).
     * Nơi gọi giữ listener chạm tới lúc `done`: đang rút vẫn nuốt chạm.
     */
    function boxOut(box, dim, s, done) {
        var f = F();
        cascade(box);
        box.stopAllActions();
        if (dim) { dim.stopAllActions(); dim.runAction(cc.fadeTo(f.outT, 0)); }
        box.runAction(cc.sequence(
            cc.spawn(cc.scaleTo(f.outT, s * f.outK).easing(cc.easeIn(2)), cc.fadeTo(f.outT, 0)),
            cc.callFunc(done)));
    }

    return {
        base: base, group: group, fx: fx, popIn: popIn, stampIn: stampIn, grpIn: grpIn, breathe: breathe,
        shine: shine, twinkle: twinkle, sparkleZone: sparkleZone, sparkBurst: sparkBurst, ringFlash: ringFlash,
        glowPulse: glowPulse, flashOf: flashOf, flash: flash, flashLoop: flashLoop, countUp: countUp,
        boxIn: boxIn, boxOut: boxOut, cascade: cascade
    };
})();
