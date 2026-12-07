// FILE: src/jsGames/BrewPop/BPUi.js
/**
 * Khung popup + nút + chữ viền dùng chung cho sảnh và màn chơi Brew Pop!.
 *
 * host = lớp đang treo (BPLobby / BPBoard) có host.stage (node khung 1080 ngang, scale K), host.HH (cao màn theo px
 * stage) và host._popups (ngăn xếp: phím back đóng popup trên cùng trước). Toạ độ trong popup tính theo KHUNG MOCKUP
 * 1080 x 1620 (gốc dưới-trái, BPUiLayout đo trên ảnh duyệt) — khung đặt giữa màn theo chiều dọc.
 *
 * Chạm: mỗi popup MỘT listener (nuốt chạm) gắn vào gốc popup, tự dò nút đã đăng ký; gỡ popup = removeFromParent (cocos tự
 * nhả listener theo node — không gỡ tay lần hai, xem bẫy JSB "gỡ listener 2 lần = popup kẹt").
 * Chữ viền = 8 bản chữ lệch + 1 bản ruột (enableOutline không chắc trên JSB).
 */
var BPUi = (function () {
    var EDGE8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.71, 0.71], [-0.71, 0.71], [0.71, -0.71], [-0.71, -0.71]];
    var WHITE = [255, 255, 255], INK = [58, 18, 74];

    /**
     * Chữ Baloo 2 ExtraBold có viền: o.color ruột, o.edge màu viền, o.ew độ dày viền (px stage, mặc định 8 % cỡ chữ),
     * o.drop bóng đậm lệch xuống dưới (px, mặc định 6 % cỡ). Trả node có setString / setTextColor / _w().
     */
    function olabel(str, size, o) {
        o = o || {};
        var Q = BPArt.Q(), c = o.color || WHITE, e = o.edge || INK;
        var ew = o.ew === undefined ? Math.max(1.5, size * 0.08) : o.ew;
        var drop = o.drop === undefined ? Math.max(1.5, size * 0.06) : o.drop;
        var node = new cc.Node(), labs = [];
        node.setCascadeOpacityEnabled(true);                  // xem casDeep
        function make(col, x, y) {
            var l = new cc.LabelTTF(String(str), BPArt.FONT, Math.round(size * Q));
            l.setScale(1 / Q);
            l.setColor(cc.color(col[0], col[1], col[2]));
            l.setPosition(x, y);
            labs.push(l);
            return l;
        }
        var i;
        if (ew > 0) {
            if (drop > 0) for (i = 0; i < EDGE8.length; i++) node.addChild(make(e, EDGE8[i][0] * ew, EDGE8[i][1] * ew - drop), 0);
            for (i = 0; i < EDGE8.length; i++) node.addChild(make(e, EDGE8[i][0] * ew, EDGE8[i][1] * ew), 1);
        }
        var main = make(c, 0, 0);
        node.addChild(main, 2);
        node._main = main;
        node._fs = size;
        node.setString = function (s) { for (var k = 0; k < labs.length; k++) labs[k].setString(String(s)); };
        node.setTextColor = function (col) { main.setColor(cc.color(col[0], col[1], col[2])); };
        node._w = function () { return main.getContentSize().width / Q; };
        return node;
    }

    /**
     * Nhãn theo bảng chữ đo trên mockup (BPUiLayout.text[key] = { size, x, y, dx, dy, color, edge, plain, left }), toạ
     * độ khung 1620 trừ (ox, oy); extra: { dy: dời thêm theo hàng lặp, color, maxW }. Chữ canh trái (left) giữ mép trái.
     */
    function mtext(key, str, ox, oy, extra) {
        extra = extra || {};
        var T = BPUiLayout.text[key];
        if (!T) { cc.log('BPUi: thieu text ' + key); T = { size: 40, x: 540, y: 810, dx: 0, dy: 0 }; }
        var col = extra.color || T.color, l, mw;
        if (T.arc) {
            // tiêu đề trên ruy băng cong: uốn theo cung đo trên khung (bp_ui7.ribbon_titles), dài tối đa = T.maxW (x extra.grow:
            // popup cho chữ dài hơn số đo khi ruy băng còn chỗ — ký tự nướng 120 px nên vẫn là thu nhỏ, không mờ)
            mw = Math.min(extra.maxW || 1e9, (T.maxW || 1e9) * (extra.grow || 1));
            l = arcLabel(str, T.size, T.arc, { color: col, edge: extra.edge || T.edge, ew: extra.ew, drop: extra.drop, maxW: mw });
            l.setPosition(T.x - (ox || 0) + (extra.dx || 0), T.y - (oy || 0) + (extra.dy || 0));
            return l;
        }
        if (T.plain) l = BPArt.label(str, T.size, { color: col, shadow: false });
        else l = olabel(str, T.size, { color: col, edge: extra.edge || T.edge, ew: extra.ew, drop: extra.drop });
        mw = extra.maxW || T.maxW;
        if (mw) fitW(l, mw);
        l._maxW = mw;
        var x = T.left !== undefined ? T.left + l._w() * l.getScale() / 2 : T.x;
        l.setPosition(x - (ox || 0) + T.dx + (extra.dx || 0), T.y - (oy || 0) + T.dy + (extra.dy || 0));
        return l;
    }

    /**
     * Chữ UỐN CUNG (tiêu đề trên ruy băng cong; anh 14/11: "DAY 4 COMPLETE ... ko uốn cong theo ruy băng"): mỗi ký tự
     * = 2 SPRITE từ atlas ký tự nướng sẵn (tools/bp_ui7.arc_glyphs, BPUiLayout.glyph): tge_<hex> viền + bóng tint màu
     * viền, tg_<hex> ruột tint màu chữ — không LabelTTF nào (bản LabelTTF 17 nhãn / ký tự quá nặng cho JSB), cùng texture
     * nên gộp lượt vẽ. Ký tự đặt trên cung bán kính R px stage (tâm cung ở DƯỚI chữ), xoay theo tiếp tuyến; neo frame =
     * (giữa advance, tâm chữ hoa) nên gốc node = tâm chữ hoa ở đỉnh cung. Viền mọi ký tự nằm node z 0, ruột z 1 -> viền
     * ký tự sau không đè ruột ký tự trước. Khoảng cách = advance + kern của font; dài hơn o.maxW thì thu đều cả cụm
     * (chỉ thu). Viền / bóng cố định 0,08 / 0,06 cỡ chữ (= olabel mặc định). Chuỗi có ký tự ngoài bộ (hoặc thiếu atlas,
     * hoặc o.ew / o.drop riêng) -> chữ thẳng olabel như cũ, cùng gốc tâm chữ hoa. setString dựng lại.
     */
    function arcLabel(str, size, R, o) {
        o = o || {};
        var node = new cc.Node(), c = o.color || WHITE, e = o.edge || INK, fills = [], flat = null;
        node.setCascadeOpacityEnabled(true);
        function gname(ch, edge) { return (edge ? 'tge_' : 'tg_') + ch.charCodeAt(0).toString(16); }
        function arcOk(s, G) {
            if (!G || !G.g || !R || o.ew !== undefined || o.drop !== undefined) return false;
            for (var i = 0; i < s.length; i++) {
                var ch = s.charAt(i);
                if (!G.g[ch] || (ch !== ' ' && !BPArt.has(gname(ch)))) return false;
            }
            return true;
        }
        function build(s) {
            var G = BPUiLayout.glyph, i, j, ch;
            node.removeAllChildren(true);
            fills = [];
            flat = null;
            if (!arcOk(s, G)) {
                flat = olabel(s, size, o);
                if (o.maxW) fitW(flat, o.maxW);
                flat.setPositionY(-ARC_CAP * size * flat.getScale());
                node.addChild(flat);
                node._tw = flat._w() * flat.getScale();
                return;
            }
            var u = size / G.gs, mid = [], pen = 0, kp;
            for (i = 0; i < s.length; i++) {
                ch = s.charAt(i);
                mid.push(pen + G.g[ch][0] / 2);
                pen += G.g[ch][0];
                if (i + 1 < s.length && G.kern) { kp = G.kern[ch + s.charAt(i + 1)]; if (kp) pen += kp * G.gs; }
            }
            var tot = pen * u, k = (o.maxW && tot > o.maxW) ? o.maxW / tot : 1;
            node._tw = tot * k;
            var lay = [new cc.Node(), new cc.Node()];
            for (j = 0; j < 2; j++) { lay[j].setCascadeOpacityEnabled(true); node.addChild(lay[j], j); }
            for (i = 0; i < s.length; i++) {
                ch = s.charAt(i);
                if (ch === ' ') continue;
                var gg = G.g[ch], a = (mid[i] * u - tot / 2) * k / R, deg = a * 180 / Math.PI;
                var px = R * Math.sin(a), py = -R * (1 - Math.cos(a));
                for (j = 0; j < 2; j++) {
                    var sp = BPArt.sprite(gname(ch, j === 0)), col = j ? c : e;
                    sp.setAnchorPoint(gg[1], gg[2]);
                    sp.setPosition(px, py);
                    sp.setRotation(deg);
                    sp.setScale(u * k);
                    sp.setColor(cc.color(col[0], col[1], col[2]));
                    lay[j].addChild(sp);
                    if (j) fills.push(sp);
                }
            }
        }
        node.setString = function (s) { build(String(s)); };
        node.setTextColor = function (col) {
            c = col;
            if (flat) flat.setTextColor(col);
            for (var q = 0; q < fills.length; q++) fills[q].setColor(cc.color(col[0], col[1], col[2]));
        };
        node._w = function () { return node._tw; };
        node._arc = R;
        build(String(str));
        return node;
    }
    // chữ thẳng dự phòng: tâm hộp LabelTTF thấp hơn tâm chữ hoa 0,033 cỡ (Baloo: ascent 1,078 / descent 0,524, hoa 0,62)
    var ARC_CAP = 0.033;

    /** Đổi chữ nhãn mtext / olabel rồi thu lại cho lọt bề ngang đã đặt lúc dựng (_maxW). */
    function retext(l, s) {
        l.setString(s);
        if (l._maxW) { l.setScale(1); fitW(l, l._maxW); }
        if (l._onText) l._onText();                    // hàng icon + chữ (BPPopups.iconRow) xếp lại theo bề ngang mới
    }

    /** Thu nhãn cho lọt bề ngang w (chỉ thu, không phóng). */
    function fitW(l, w) {
        var lw = l._w ? l._w() : 0;
        if (lw > w) l.setScale(l.getScale() * w / lw);
    }

    /** Sprite của chỗ đặt `key` (BPUiLayout.at[key] = [x, y, sx, sy, frame], khung 1620) dời về gốc (ox, oy). */
    function piece(key, ox, oy) {
        var a = BPUiLayout.at[key];
        if (!a) { cc.log('BPUi: thieu cho dat ' + key); return new cc.Sprite(); }
        var s = BPArt.sprite(a[4]);
        s.setPosition(a[0] - (ox || 0), a[1] - (oy || 0));
        if (a[2] !== 1 || a[3] !== 1) s.setScale(a[2], a[3]);
        return s;
    }

    function at(key) { var a = BPUiLayout.at[key]; return a ? [a[0], a[1]] : [540, 810]; }

    /**
     * Lật khung animation cho sprite đã dựng từ mảnh `base` (khung <base>, <base>_1, <base>_2 ... cùng khung ảnh):
     * steps = [[chỉ số khung, giây, nhảy px (tuỳ chọn)], ...] lặp mãi. Thiếu khung nào thì bỏ bước đó.
     */
    function flip(sp, base, steps) {
        var seq = [], i;
        for (i = 0; i < steps.length; i++) {
            (function (st) {
                var fr = BPArt.frame(st[0] ? base + '_' + st[0] : base);
                if (!fr) return;
                seq.push(cc.callFunc(function () {
                    sp.setSpriteFrame(fr);
                    if (st[2]) {
                        var y = sp._y0 === undefined ? (sp._y0 = sp.getPositionY()) : sp._y0;
                        sp.stopActionByTag(9);
                        var j = cc.sequence(cc.moveTo(st[1] * 0.45, sp.getPositionX(), y + st[2]).easing(cc.easeSineOut()),
                                            cc.moveTo(st[1] * 0.45, sp.getPositionX(), y).easing(cc.easeSineIn()));
                        j.setTag(9);
                        sp.runAction(j);
                    }
                }));
                seq.push(cc.delayTime(st[1]));
            })(steps[i]);
        }
        if (seq.length < 4) return;
        sp.runAction(cc.repeatForever(cc.sequence(seq)));
    }

    /** Nút dựng từ chỗ đặt `key`: node ở tâm chỗ đặt, sprite con ở gốc; trả node (chưa đăng ký vào vùng chạm). */
    function pieceButton(key, ox, oy) {
        var a = BPUiLayout.at[key] || [540, 810, 1, 1, ''];
        var n = new cc.Node(), s = BPArt.sprite(a[4]);
        if (a[2] !== 1 || a[3] !== 1) s.setScale(a[2], a[3]);
        n.addChild(s, 0);
        var cs = s.getContentSize();
        n._size = cc.size(cs.width * a[2], cs.height * a[3]);
        n._sp = s;
        n._frame = a[4];
        n.setPosition(a[0] - (ox || 0), a[1] - (oy || 0));
        return n;
    }

    /* ── nút ───────────────────────────────────────────────────────────────────────────────────────────────── */

    /**
     * Nút đăng ký vào vùng chạm `zone` (popup hoặc lớp sảnh): node có ._hit(p) theo cỡ sprite chính. o.label = nhãn đặt
     * sẵn (thêm vào nút), o.pad = nới vùng chạm (px).
     */
    function button(zone, node, cb, o) {
        o = o || {};
        node._cb = cb;
        node._pad = o.pad || 8;
        node._enabled = true;
        node.setEnabled = function (on) { node._enabled = on; };
        zone._btns.push(node);
        return node;
    }

    function hitOf(node, wp) {
        if (!node.isVisible() || !node.getParent()) return false;
        var p = node.convertToNodeSpace(wp), s = node._size || node.getContentSize(), pad = node._pad || 0;
        var w = s.width, h = s.height;
        var cx = node._cx || 0, cy = node._cy || 0;
        return Math.abs(p.x - cx) <= w / 2 + pad && Math.abs(p.y - cy) <= h / 2 + pad;
    }

    /** Nút = sprite frame (tâm ở gốc node) + nhãn tuỳ chọn; trả node (gọi button() để đăng ký). */
    function frameButton(frame) {
        var n = new cc.Node(), s = BPArt.sprite(frame);
        n.addChild(s, 0);
        var cs = s.getContentSize();
        n._size = cc.size(cs.width, cs.height);
        n._sp = s;
        n._frame = frame;
        return n;
    }

    /** Vùng chạm: một listener nuốt chạm trên `owner`, chạm vào nút thì nhún + gọi cb khi nhả trong nút. */
    function zone(owner, o) {
        o = o || {};
        var z = { _btns: [], owner: owner, down: null, onMiss: o.onMiss || null, swallow: o.swallow !== false };
        var ls = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: z.swallow,
            onTouchBegan: function (t) {
                if (z.off) return z.swallow;
                var wp = t.getLocation();
                for (var i = z._btns.length - 1; i >= 0; i--) {
                    var b = z._btns[i];
                    if (b._enabled !== false && hitOf(b, wp)) {
                        z.down = b;
                        b._s0 = b._s0 || b.getScale();
                        b.stopActionByTag(77);
                        var a = cc.scaleTo(0.06, b._s0 * 0.92);
                        a.setTag(77);
                        b.runAction(a);
                        return true;
                    }
                }
                if (z.onMiss) z.onMiss(wp);
                return z.swallow;
            },
            onTouchEnded: function (t) {
                var b = z.down;
                z.down = null;
                if (!b) return;
                b.stopActionByTag(77);
                var a = cc.sequence(cc.scaleTo(0.07, b._s0 * 1.05), cc.scaleTo(0.07, b._s0));
                a.setTag(77);
                b.runAction(a);
                if (!z.off && hitOf(b, t.getLocation()) && b._cb) {
                    BPSound.play('click');
                    b._cb(b);
                }
            },
            onTouchCancelled: function () {
                var b = z.down;
                z.down = null;
                if (b) { b.stopActionByTag(77); b.setScale(b._s0); }
            }
        });
        cc.eventManager.addListener(ls, owner);
        return z;
    }

    /* ── popup ─────────────────────────────────────────────────────────────────────────────────────────────── */

    /**
     * Popup mới trên host: lớp tối + khối nội dung `body` (node gốc toạ độ = khung mockup 1080 x 1620 dời về tâm khung).
     * o.dim độ tối (mặc định 170), o.onClose khi đóng (cả phím back nếu o.back !== false), o.noAnim.
     * Trả p = { root, body, zone, close(cb), add(node, z) } ; p.ox / p.oy = tâm khung (trừ vào toạ độ khung).
     */
    /**
     * Vùng đặt popup / toast của host: trên phần đáy host.popBB() (banner neo đáy + khe, đơn vị stage; anh 14/11 "thêm
     * banner ... nhớ điều chỉnh linh hoạt UI"). cy = tâm vùng, k = thu popup (khung popup thiết kế trong 1620 + lề) khi
     * vùng thấp hơn.
     */
    function popArea(host) {
        var bb = host.popBB ? host.popBB() : 0;
        return { cy: (host.HH + bb) / 2, k: Math.min(1, (host.HH - bb) / POP_H) };
    }
    var POP_H = 1640;

    /** Banner đổi cao: dời / thu mọi popup đang mở của host theo popArea (gọi mỗi khung lúc banner đang trượt). */
    function fitPopups(host) {
        var A = popArea(host), ps = host._popups || [];
        for (var i = 0; i < ps.length; i++) {
            var p = ps[i];
            if (p.closed) continue;
            p.body.setPositionY(A.cy);
            if (Math.abs(p.k - A.k) > 0.001) {
                p.body.stopAllActions();
                p.body.setScale(A.k);
                p.k = A.k;
            }
            if (p.onFit) p.onFit(A);
        }
    }

    /**
     * Bật cascade độ mờ cho CẢ cây con của n. JSB chỉ truyền độ mờ qua node bật cascade (anh 24/11 "text hiện trước GUI / số, chữ sound music còn đọng lại khi popup đóng"): sprite / Node mặc định KHÔNG cascade -> nút, thẻ, huy
     * hiệu, chữ con của chúng giữ nguyên độ đậm khi khối cha fadeIn / fadeOut (sảnh vào: chữ hiện trước khung; popup đóng:
     * khung tắt, chữ còn đứng tới khi màn sau dựng xong). Gọi ngay trước khi làm mờ cả khối. Lúc đứng yên không đổi gì
     * (cha 255 -> con giữ độ đậm riêng).
     */
    function casDeep(n) {
        n.setCascadeOpacityEnabled(true);
        var c = n.getChildren();
        for (var i = 0; i < c.length; i++) casDeep(c[i]);
    }

    function popup(host, o) {
        o = o || {};
        var HH = host.HH, root = new cc.Node(), PA = popArea(host);
        host.stage.addChild(root, 500 + host._popups.length);
        var dim = new cc.LayerColor(cc.color(14, 4, 26, 255), 1080 + 400, HH + 400);
        dim.setPosition(-200 - (host.WW ? (host.WW - 1080) / 2 : 0), -200);
        dim.setOpacity(0);
        dim.runAction(cc.fadeTo(0.15, o.dim === undefined ? 170 : o.dim));
        root.addChild(dim, 0);
        var body = new cc.Node();
        body.setCascadeOpacityEnabled(true);
        body.setPosition(540, PA.cy);
        root.addChild(body, 1);
        var p = { root: root, body: body, host: host, ox: 540, oy: 810, closed: false, k: PA.k };
        p.zone = zone(root, { onMiss: o.onMiss });
        p.add = function (n, zz) { body.addChild(n, zz || 0); return n; };
        p.close = function (cb) {
            if (p.closed) return;
            p.closed = true;
            p.zone.off = true;
            var i = host._popups.indexOf(p);
            if (i >= 0) host._popups.splice(i, 1);
            BPSound.play('popup_close');
            body.stopAllActions();
            // thu lại rồi TẮT HẲN cả khối (setVisible: không phụ thuộc cascade của từng node con)
            casDeep(body);
            body.runAction(cc.sequence(cc.scaleTo(0.12, 0.85 * p.k).easing(cc.easeIn(2)),
                                       cc.callFunc(function () { body.setVisible(false); })));
            dim.runAction(cc.sequence(cc.fadeOut(0.14), cc.callFunc(function () {
                root.removeFromParent(true);
                if (cb) cb();
            })));
        };
        p.onBack = function () { if (o.back !== false) { if (o.onClose) o.onClose(); else p.close(); } };
        host._popups.push(p);
        BPSound.play('popup');
        body.setScale(PA.k);
        if (!o.noAnim) {
            body.setScale(0.6 * PA.k);
            body.runAction(cc.scaleTo(0.3, PA.k).easing(cc.easeBackOut()));
        }
        return p;
    }

    /** Hiện lần lượt các node (bung nhẹ từ 0,6), cách nhau `gap` giây, bắt đầu sau `t0`. */
    function reveal(nodes, t0, gap) {
        for (var i = 0; i < nodes.length; i++) {
            var n = nodes[i];
            if (!n) continue;
            var s = n.getScale();
            n.setScale(s * 0.6);
            casDeep(n);
            n.setOpacity(0);
            n.setVisible(false);
            (function (nn, ss, d) {
                nn.runAction(cc.sequence(cc.delayTime(d), cc.callFunc(function () { nn.setVisible(true); }),
                    cc.spawn(cc.scaleTo(0.22, ss).easing(cc.easeBackOut()), cc.fadeIn(0.12))));
            })(n, s, t0 + i * gap);
        }
    }

    /** Lấp lánh quanh một điểm của parent: n tia fx_spark nảy ra rồi tắt (lặp nếu o.loop). */
    function sparkle(parent, x, y, r, n, o) {
        o = o || {};
        for (var i = 0; i < n; i++) {
            var s = BPArt.sprite('fx_spark');
            var a = Math.random() * Math.PI * 2, d = r * (0.4 + Math.random() * 0.6);
            s.setPosition(x + Math.cos(a) * d, y + Math.sin(a) * d);
            s.setScale(0);
            parent.addChild(s, o.z || 20);
            var k = (o.size || 0.6) * (0.6 + Math.random() * 0.6), d0 = (o.t0 || 0) + Math.random() * (o.spread || 0.6);
            var seq = cc.sequence(cc.delayTime(d0), cc.spawn(cc.scaleTo(0.25, k), cc.rotateBy(0.5, 90)),
                                  cc.spawn(cc.scaleTo(0.35, 0), cc.rotateBy(0.35, 60)));
            if (o.loop) s.runAction(cc.repeatForever(cc.sequence(seq, cc.delayTime(0.8 + Math.random() * 1.2))));
            else s.runAction(cc.sequence(seq, cc.removeSelf()));
        }
    }

    /**
     * Quà bay (anh 16/11 "lúc nhận quà có hiệu ứng, quà bay để đẩy cảm xúc"): chỗ nhận loé + vòng + sao (quà to thêm
     * hoa giấy), n hình bung vòng cung rồi bay cong về đích to; mỗi hình tới: o.each(q, n) (đếm số / nảy ô), hình cuối:
     * o.done(). Không có đích: hình bật to tại chỗ, nổi lên rồi tan. parent: lớp bay; p0 / to: toạ độ trong parent.
     * o: t0 (giây chờ), k0 / k1 (cỡ lúc bung / lúc tới), big, burst (false = không loé chỗ nhận).
     */
    function rewardFly(parent, frame, p0, to, n, o) {
        o = o || {};
        var t0 = o.t0 || 0, k0 = o.k0 || 0.8, k1 = o.k1 || 0.45, i;
        if (o.burst !== false) {
            parent.runAction(cc.sequence(cc.delayTime(t0), cc.callFunc(function () {
                BPFx.flash(parent, p0.x, p0.y, o.big ? 1.4 : 1.0, 0.45, 0, cc.color(255, 236, 170));
                BPFx.ring(parent, p0.x, p0.y, 0.15, o.big ? 1.2 : 0.85, 0.42, 0, cc.color(255, 230, 150));
                BPFx.burst(parent, p0.x, p0.y, 'fx_star4', o.big ? 9 : 6, { r: o.big ? 150 : 110, t: 0.5, k0: 0.38, k1: 0.08,
                                                                            glow: true, fade: 0.35, z: 1 });
                if (o.big) BPFx.confetti(parent, p0.x, p0.y + 10, 14, 1, 0.8);
            })));
        }
        if (!BPArt.frame(frame)) { if (o.done) o.done(); return; }
        for (i = 0; i < n; i++) {
            (function (q) {
                var s = BPArt.sprite(frame);
                s.setPosition(p0);
                s.setScale(k0 * 0.3);
                s.setOpacity(0);
                parent.addChild(s, 5 + q);
                if (!to) {                                      // không đích: bật to, nổi lên, tan
                    s.runAction(cc.sequence(cc.delayTime(t0 + 0.06 * q),
                        cc.spawn(cc.fadeIn(0.1), cc.scaleTo(0.3, k0 * 1.25).easing(cc.easeBackOut()),
                                 cc.moveBy(0.3, (q - (n - 1) / 2) * 46, 70).easing(cc.easeSineOut())),
                        cc.delayTime(0.35),
                        cc.spawn(cc.moveBy(0.35, 0, 40), cc.fadeOut(0.35)),
                        cc.callFunc(function () { if (o.each) o.each(q, n); if (q === n - 1 && o.done) o.done(); }),
                        cc.removeSelf(true)));
                    return;
                }
                var a = n > 1 ? Math.PI * (0.12 + 0.76 * q / (n - 1)) : Math.PI / 2, r = n > 1 ? 80 + Math.random() * 50 : 50;
                var mid = cc.p(p0.x + Math.cos(a) * r, p0.y + Math.sin(a) * r * 0.8 + 20);
                var lift = Math.max(mid.y, to.y) + 160 + Math.random() * 80;
                s.runAction(cc.sequence(cc.delayTime(t0),
                    cc.spawn(cc.fadeIn(0.08), cc.moveTo(0.24, mid).easing(cc.easeSineOut()), cc.scaleTo(0.24, k0).easing(cc.easeBackOut()),
                             cc.rotateBy(0.24, (q % 2 ? 1 : -1) * 25)),
                    cc.delayTime(0.06 + 0.07 * q),
                    cc.spawn(cc.bezierTo(0.55, [mid, cc.p((mid.x + to.x) / 2 + (q % 2 ? 60 : -60), lift), to]).easing(cc.easeSineIn()),
                             cc.scaleTo(0.55, k1), cc.rotateTo(0.55, 0)),
                    cc.callFunc(function () {
                        sparkle(parent, to.x, to.y, 34, 2, { z: 30, size: 0.45, spread: 0.1 });
                        if (o.each) o.each(q, n);
                        if (q === n - 1 && o.done) o.done();
                    }),
                    cc.removeSelf(true)));
            })(i);
        }
    }

    /** Chữ "+N" bật lên ở (x, y), nổi lên rồi tan (vàng viền tím). */
    function floatText(parent, x, y, str, o) {
        o = o || {};
        var l = olabel(str, o.size || 52, { color: o.color || [255, 226, 92], edge: o.edge || [74, 16, 112] });
        l.setPosition(x, y);
        l.setScale(0.3);
        l.setCascadeOpacityEnabled(true);
        parent.addChild(l, 40);
        l.runAction(cc.sequence(cc.delayTime(o.t0 || 0), cc.scaleTo(0.22, 1).easing(cc.easeBackOut()), cc.delayTime(0.5),
                                cc.spawn(cc.moveBy(0.45, 0, o.rise || 46), cc.fadeOut(0.45)), cc.removeSelf(true)));
        return l;
    }

    /** Đếm số từ a lên b trong t giây trên nhãn (prefix / suffix tuỳ chọn). */
    function countUp(lab, a, b, t, prefix, suffix) {
        prefix = prefix || ''; suffix = suffix || '';
        var steps = Math.max(1, Math.round(t * 30)), i = 0;
        lab.setString(prefix + fmt(a) + suffix);
        lab.runAction(cc.repeat(cc.sequence(cc.delayTime(t / steps), cc.callFunc(function () {
            i++;
            lab.setString(prefix + fmt(Math.round(a + (b - a) * i / steps)) + suffix);
        })), steps));
    }

    /** 1250 -> "1,250" (mockup dùng dấu phẩy nghìn). */
    function fmt(n) {
        var s = String(Math.floor(Math.abs(n))), out = '';
        while (s.length > 3) { out = ',' + s.substr(s.length - 3) + out; s = s.substr(0, s.length - 3); }
        return (n < 0 ? '-' : '') + s + out;
    }

    /** mm:ss hoặc hh:mm:ss. */
    function clock(sec) {
        sec = Math.max(0, Math.floor(sec));
        var h = Math.floor(sec / 3600), m = Math.floor(sec / 60) % 60, s = sec % 60;
        function z(v) { return v < 10 ? '0' + v : '' + v; }
        return h > 0 ? z(h) + ':' + z(m) + ':' + z(s) : z(m) + ':' + z(s);
    }

    /** Thông báo ngắn giữa màn (chữ viền trên dải tối), tự tắt. */
    function toast(host, text) {
        var n = new cc.Node();
        var bg = new cc.LayerColor(cc.color(20, 6, 34, 210), 760, 92);
        bg.setPosition(-380, -46);
        n.addChild(bg, 0);
        var l = olabel(text, 40);
        n.addChild(l, 1);
        fitW(l, 720);
        n.setPosition(540, popArea(host).cy);
        host.stage.addChild(n, 900);
        n.setScale(0.7);
        n.runAction(cc.sequence(cc.scaleTo(0.18, 1).easing(cc.easeBackOut()), cc.delayTime(1.3), cc.fadeOut(0.25),
                                cc.removeSelf()));
    }

    /**
     * Xem quảng cáo thưởng: có hàng thì chiếu, được thưởng thì onGot(); không có hàng thì toast. Mọi đường gọi done()
     * đúng một lần (luật CasualAds). Harness node / máy không có MyGameAds thì cho luôn (bản test).
     */
    /** Video thưởng đã sẵn chưa (không có SDK = bộ test / máy dev: coi như có; harness NOAD=1 -> BP_NO_AD = chưa có). */
    function adReady() {
        if (typeof MyGameAds === 'undefined') return !(typeof BP_NO_AD !== 'undefined' && BP_NO_AD);
        try { return !!MyGameAds.getInstance().isRewardedForRewardReady(); } catch (e) { return false; }
    }

    function watchAd(host, tag, onGot, done) {
        done = done || function () {};
        if (typeof MyGameAds === 'undefined') { onGot(); done(true); return; }
        var ads = MyGameAds.getInstance();
        if (!ads.isRewardedForRewardReady()) { toast(host, BPText.ui.adNotReady); done(false); return; }
        var got = false, settled = false;
        var settle = function () {
            if (settled) return;
            settled = true;
            var fin = function () {
                if (got) {
                    onGot();
                    if (typeof Analytics !== 'undefined' && Analytics.logEvent) Analytics.logEvent('bp_ad', tag);
                }
                done(got);
            };
            if (typeof CasualAds !== 'undefined') CasualAds.afterAd(fin); else fin();
        };
        var shown = ads.showRewardedForReward(function () { got = true; }, settle);
        if (!shown) settle();
    }

    return {
        popArea: popArea, fitPopups: fitPopups,
        adReady: adReady, olabel: olabel, mtext: mtext, fitW: fitW, retext: retext, piece: piece, at: at, flip: flip, pieceButton: pieceButton, button: button,
        frameButton: frameButton,
        zone: zone, hitOf: hitOf, casDeep: casDeep, popup: popup, reveal: reveal, sparkle: sparkle, countUp: countUp, fmt: fmt, clock: clock,
        rewardFly: rewardFly, floatText: floatText,
        toast: toast, watchAd: watchAd, WHITE: WHITE, INK: INK, CAP_DY: ARC_CAP
    };
})();
