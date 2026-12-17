// FILE: src/jsGames/ManorMysteries/MNUi.js
/**
 * Nút, popup, hiệu ứng của Manor Mysteries (mẫu ASUi đã chạy máy). Mỗi màn (MNLobby / MNBoard) có MỘT listener chạm duy nhất,
 * đổi toạ độ chạm sang toạ độ stage rồi chuyển cho popup trên cùng trước (popup giữ chạm, cảnh dưới không nhận) - tránh bẫy
 * "gỡ listener 2 lần = popup kẹt". Popup luôn nằm TRÊN cùng (z MNUi.Z).
 *
 *   var b = MNUi.btn(owner, parent, 'b_back', 95, 0, x, y, function () {...});  // b = {node, x, y, w, h, cb, on}; x, y stage
 *   var p = new MNUi.Pop(owner, 860, 900);  p.button('btn_green', 600, 0, -300, 'NEXT', cb);  p.open();  p.closeFx(after)
 *   MNUi.route(owner, phase, x, y) -> true nếu popup đã nhận;  MNUi.hitList(owner.btns, x, y)
 *   MNUi.Fx.popIn / breathe / squash / bob / countUp / sparkle / shake
 * Chạm: owner.st (stage), owner.W, owner.H, owner.pops [], owner.btns [].
 */
var MNUi = (function () {
    var Z = 1000;

    // ---------------------------------------------------------------- hiệu ứng (cỡ TUYỆT ĐỐI: bẫy scaleBy + reveal)
    // Hoãn hiệu ứng vào màn: Fx.hold() -> các Fx dưới đây đặt NGAY trạng thái đầu (ẩn / thu / lệch) nhưng chưa chạy action,
    // Fx.release() mới chạy (màn loading: dựng sảnh dưới nền rồi đợi khung đứng yên qua mới bung - người chơi thấy trọn).
    // Hàng đợi giữ HÀM tạo action, không giữ action (bẫy JSB: action tạo mà chưa runAction bị nhả qua khung).
    var _q = null;
    function go(n, fn) {
        if (!_q) { fn(); return; }
        _q.push(function () { if (n && n.getParent && n.getParent()) fn(); });
    }
    var Fx = {
        hold: function () { if (!_q) _q = []; },
        release: function () {
            var q = _q || [];
            _q = null;
            for (var i = 0; i < q.length; i++) { try { q[i](); } catch (e) { cc.log('Fx.release: ' + e); } }
            return q.length;
        },
        /** Bung từ 0,5 x cỡ đích (cỡ đích = to, mặc định cỡ hiện tại) sau delay giây. */
        popIn: function (n, delay, to, from) {
            var sx = to !== undefined ? to : n.getScaleX(), sy = to !== undefined ? to : n.getScaleY();
            var k = from === undefined ? 0.5 : from;
            n.setScale(sx * k, sy * k);
            n.setVisible(delay <= 0 && !_q);
            go(n, function () {
                n.runAction(cc.sequence(cc.delayTime(Math.max(0, delay)), cc.callFunc(function () { n.setVisible(true); }),
                    cc.scaleTo(0.25, sx, sy).easing(cc.easeBackOut())));
            });
            n._bs = [sx, sy];
        },
        /** Trồi lên từ dưới dy đv (thu 0,8 -> 1, mờ -> rõ) rồi nảy nhẹ - Hale bước ra đầu sảnh; done() lúc tới nơi. */
        stepIn: function (n, delay, dy, done) {
            var x = n.getPositionX(), y = n.getPositionY(), s0 = n.getScale();
            n.setPositionY(y - dy);
            n.setScale(s0 * 0.8);
            n.setVisible(false);
            go(n, function () {
                n.setOpacity(0);
                n.runAction(cc.sequence(cc.delayTime(delay), cc.callFunc(function () { n.setVisible(true); }),
                    cc.spawn(cc.fadeIn(0.16), cc.moveTo(0.45, cc.p(x, y)).easing(cc.easeBackOut()), cc.scaleTo(0.45, s0).easing(cc.easeBackOut())),
                    cc.callFunc(function () { if (done) done(); })));
            });
        },
        /** Bay lên từ dưới dy đv (mờ -> rõ) rồi nảy nhẹ - hồ sơ vào sảnh. */
        riseIn: function (n, delay, dy) {
            var x = n.getPositionX(), y = n.getPositionY();
            n.setPositionY(y - dy);
            n.setVisible(false);
            go(n, function () {
                n.setOpacity(0);
                n.runAction(cc.sequence(cc.delayTime(delay), cc.callFunc(function () { n.setVisible(true); }),
                    cc.spawn(cc.fadeIn(0.18), cc.moveTo(0.42, cc.p(x, y)).easing(cc.easeBackOut()))));
            });
        },
        /** Rơi từ trên xuống dy đv rồi nảy. */
        dropIn: function (n, delay, dy) {
            var x = n.getPositionX(), y = n.getPositionY();
            n.setPositionY(y + dy);
            n.setVisible(false);
            go(n, function () {
                n.runAction(cc.sequence(cc.delayTime(delay), cc.callFunc(function () { n.setVisible(true); }),
                    cc.moveTo(0.45, cc.p(x, y)).easing(cc.easeBounceOut())));
            });
        },
        /** Trượt vào từ lệch (dx, dy). */
        slideIn: function (n, delay, dx, dy) {
            var x = n.getPositionX(), y = n.getPositionY();
            n.setPosition(x + dx, y + dy);
            n.setVisible(false);
            go(n, function () {
                n.runAction(cc.sequence(cc.delayTime(delay), cc.callFunc(function () { n.setVisible(true); }),
                    cc.moveTo(0.35, cc.p(x, y)).easing(cc.easeBackOut())));
            });
        },
        /** Thở quanh cỡ base (setScale tuyệt đối), bắt đầu sau delay (để popIn xong). */
        breathe: function (n, amp, period, delay, base) {
            go(n, function () { n.runAction(cc.sequence(cc.delayTime(delay || 0), cc.callFunc(function () {
                var b = base || n._bs || [n.getScaleX(), n.getScaleY()];
                n.setScale(b[0], b[1]);
                n.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(period / 2, b[0] * (1 + amp), b[1] * (1 + amp)).easing(cc.easeSineInOut()),
                    cc.scaleTo(period / 2, b[0], b[1]).easing(cc.easeSineInOut()))));
            }))); });
        },
        /** Nhấp nhô dọc biên độ a đv. */
        bob: function (n, a, period, delay) {
            go(n, function () { n.runAction(cc.sequence(cc.delayTime(delay || 0), cc.callFunc(function () {
                var y = n.getPositionY(), x = n.getPositionX();
                n.runAction(cc.repeatForever(cc.sequence(cc.moveTo(period / 2, cc.p(x, y + a)).easing(cc.easeSineInOut()),
                    cc.moveTo(period / 2, cc.p(x, y)).easing(cc.easeSineInOut()))));
            }))); });
        },
        /** Nhún khi bấm (về cỡ gốc _bs). */
        squash: function (n) {
            var b = n._bs || [n.getScaleX(), n.getScaleY()];
            n._bs = b;
            n.stopActionByTag(77);
            var a = cc.sequence(cc.scaleTo(0.06, b[0] * 0.9, b[1] * 0.9), cc.scaleTo(0.16, b[0], b[1]).easing(cc.easeBackOut()));
            a.setTag(77);
            n.runAction(a);
        },
        /** Lắc ngang (ô cản, SUBMIT khi chưa đủ người). */
        shake: function (n) {
            var x = n.getPositionX(), y = n.getPositionY();
            n.stopActionByTag(78);
            var a = cc.sequence(cc.moveTo(0.05, cc.p(x - 10, y)), cc.moveTo(0.05, cc.p(x + 10, y)), cc.moveTo(0.05, cc.p(x - 6, y)),
                cc.moveTo(0.05, cc.p(x, y)));
            a.setTag(78);
            n.runAction(a);
        },
        /** Đếm số trên nhãn MNArt.label (fmt(v) -> chuỗi) từ a tới b trong dur giây (callFunc theo bước, không schedule). */
        countUp: function (host, lb, a, b, dur, fmt, delay) {
            go(host, function () {
                var steps = 16, acts = [cc.delayTime(delay || 0)];
                for (var i = 1; i <= steps; i++) {
                    (function (v) {
                        // nhãn viền (MNArt.label outline/shadow) = nhiều bản LabelTTF con: đổi CHỮ MỌI bản (chỉ _lb thì viền giữ số cũ)
                        acts.push(cc.callFunc(function () {
                            var str = fmt(v), ks = lb.getChildren ? lb.getChildren() : [];
                            if (!ks.length && lb._lb) ks = [lb._lb];
                            for (var j = 0; j < ks.length; j++) if (ks[j].setString) ks[j].setString(str);
                        }));
                        acts.push(cc.delayTime(dur / steps));
                    })(Math.round(a + (b - a) * i / steps));
                }
                host.runAction(cc.sequence(acts));
            });
        },
        /**
         * Kể chữ (anh 14/12 "tuning feeling khi chạy truyện"): các nhãn (MNArt.label, nhận ra qua _lb) trong n hiện dần theo thứ tự
         * đọc (trên xuống, trái sang), mỗi đoạn mờ -> rõ + trồi 8 đv; đoạn sau chờ theo độ dài đoạn trước (cps ký tự / giây). Trả
         * về tổng thời gian. Fx.tellDone(n) = hiện hết ngay (chạm khi đang kể).
         */
        tell: function (n, delay, cps) {
            // vị trí đọc: cộng dồn toạ độ trong n (bỏ qua xoay - chỉ để xếp thứ tự)
            var segs = [], pos = [], walk = function (m, ox, oy, k) {
                var ks = m.getChildren ? m.getChildren() : [];
                for (var i = 0; i < ks.length; i++) {
                    var c = ks[i], ax = c.getAnchorPoint ? c.getAnchorPoint() : cc.p(0.5, 0.5), cs = c.getContentSize ? c.getContentSize() : cc.size(0, 0);
                    var x = ox + c.getPositionX() * k, y = oy + c.getPositionY() * k;
                    if (c._lb) { segs.push(c); pos.push(cc.p(x - ax.x * cs.width * k, y + (0.5 - ax.y) * cs.height * k)); }
                    else walk(c, x - ax.x * cs.width * k * c.getScaleX(), y - ax.y * cs.height * k * c.getScaleY(), k * c.getScaleX());
                }
            };
            if (n._lb) { segs.push(n); pos.push(cc.p(0, 0)); } else walk(n, 0, 0, 1);
            var ord = segs.map(function (m, i) { return i; }).sort(function (a, b) {
                var dy = pos[b].y - pos[a].y;
                return Math.abs(dy) > 6 ? dy : pos[a].x - pos[b].x;
            });
            var t = Math.max(0, delay || 0), per = 1 / (cps || 38);
            n._tell = [];
            for (var k = 0; k < ord.length; k++) {
                var s = segs[ord[k]], len = 1;
                try { len = String(s._lb.getString ? s._lb.getString() : '').length || 1; } catch (e) { len = 1; }
                var x0 = s.getPositionX(), y0 = s.getPositionY();
                s.stopAllActions();
                s.setOpacity(0);
                s.setPositionY(y0 - 8);
                n._tell.push([s, x0, y0]);
                (function (s, x0, y0, t) {
                    go(s, function () {
                        s.runAction(cc.sequence(cc.delayTime(t), cc.spawn(cc.fadeIn(0.22), cc.moveTo(0.28, cc.p(x0, y0)).easing(cc.easeSineOut()))));
                    });
                })(s, x0, y0, t);
                t += Math.max(0.07, len * per);
            }
            n._tellEnd = Date.now() + t * 1000;
            return t;
        },
        /** Đang kể dở? */
        telling: function (n) { return !!(n && n._tell && n._tellEnd && Date.now() < n._tellEnd); },
        /** Hiện hết chữ đang kể. */
        tellDone: function (n) {
            if (!n || !n._tell) return;
            for (var i = 0; i < n._tell.length; i++) {
                var q = n._tell[i];
                q[0].stopAllActions(); q[0].setOpacity(255); q[0].setPosition(q[1], q[2]);
            }
            n._tellEnd = 0;
        },
        /** Lấp lánh: n sao nhỏ bung quanh (x, y) bán kính r trong parent rồi tự gỡ. */
        sparkle: function (parent, x, y, r, n, z, delay) {
            for (var i = 0; i < n; i++) {
                var s = MNArt.sprite('sparkle', 34 + (i % 3) * 12), a = i / n * Math.PI * 2 + 0.4;
                s.setPosition(x + Math.cos(a) * r * (0.6 + 0.4 * ((i * 7) % 5) / 4), y + Math.sin(a) * r * (0.6 + 0.4 * ((i * 3) % 5) / 4));
                var k = s.getScaleX();
                s.setScale(0.01);
                parent.addChild(s, z || 50);
                s.runAction(cc.sequence(cc.delayTime((delay || 0) + i * 0.06), cc.scaleTo(0.18, k * 1.2).easing(cc.easeBackOut()),
                    cc.delayTime(0.25 + (i % 4) * 0.08), cc.spawn(cc.scaleTo(0.3, 0.01), cc.rotateBy(0.3, 90)), cc.removeSelf()));
            }
        },
        /** Lấp lánh lặp mãi trong hộp w x h quanh (x, y) - sảnh / nút lớn. */
        twinkle: function (parent, x, y, w, h, n, z) {
            for (var i = 0; i < n; i++) {
                (function (i) {
                    var s = MNArt.sprite('sparkle', 30 + (i % 3) * 10), k = s.getScaleX();
                    s.setPosition(x - w / 2 + w * ((i * 37) % 100) / 100, y - h / 2 + h * ((i * 61) % 100) / 100);
                    s.setScale(0.01);
                    parent.addChild(s, z || 50);
                    go(s, function () { s.runAction(cc.repeatForever(cc.sequence(cc.delayTime(0.6 + i * 0.47), cc.scaleTo(0.25, k).easing(cc.easeSineOut()),
                        cc.scaleTo(0.35, 0.01).easing(cc.easeSineIn()), cc.delayTime(1.2 + (i % 3) * 0.5)))); });
                })(i);
            }
        }
    };

    // ---------------------------------------------------------------- nút
    /**
     * Nút hình kit `img` rộng w (h = 0 -> giữ tỉ lệ) tại (x, y) TOẠ ĐỘ CỦA parent; parent phải nằm thẳng trên owner.st (không
     * scale) để x, y cũng là toạ độ stage - trừ khi o.box (popup) thì toạ độ tương đối box. o: text, size, font, col, outline,
     * icon (tên kit + iconW), sound ('button' mặc định), list (mảng nhận nút, mặc định owner.btns), z, tx (lệch chữ).
     */
    function btn(owner, parent, img, w, h, x, y, cb, o) {
        o = o || {};
        // w x h khác tỉ lệ ảnh viên / nút: slice3 giữ 2 đầu (MNPopups.pill), không kéo méo cả ảnh (anh 07/12)
        var n = h && typeof MNPopups !== 'undefined' && MNPopups.pill ? MNPopups.pill(img, w, h) : MNArt.sprite(img, w, h || 0);
        n.setPosition(x, y);
        parent.addChild(n, o.z === undefined ? 20 : o.z);
        var bw = MNArt.w(n), bh = MNArt.h(n);
        n._bs = [n.getScaleX(), n.getScaleY()];
        var b = { node: n, x: x, y: y, w: bw, h: bh, cb: cb, on: true, sound: o.sound === undefined ? 'button' : o.sound };
        if (o.text) b.label = deco(n, o.text, o);
        if (o.icon) {
            var ic = MNArt.sprite(o.icon, (o.iconW || 60) / n.getScaleX());
            var cs = n.getContentSize();
            ic.setPosition(cs.width * 0.5 + (o.iconX || 0) / n.getScaleX(), cs.height * 0.52 + (o.iconY || 0) / n.getScaleY());
            ic.setScale(ic.getScaleX(), ic.getScaleX() * n.getScaleX() / n.getScaleY());
            n.addChild(ic, 2);
            b.icon = ic;
        }
        (o.list || owner.btns).push(b);
        return b;
    }

    /** Chữ làm CON của hình nút n (con đo theo px ảnh gốc của n nên mọi cỡ chia scale của n). */
    function deco(n, str, o) {
        // cỡ GỐC của nút (_bs): nút đang bung / thở thì getScale() lệch -> chữ to / nhỏ sai mãi
        var cs = n.getContentSize(), sx = n._bs ? n._bs[0] : n.getScaleX(), sy = n._bs ? n._bs[1] : n.getScaleY();
        var mk = function (t) { return MNArt.label(t, o.size || 44, o.col || MNArt.C.cream, { font: o.font || 'black', outline: o.outline === undefined ? MNArt.C.shadow : o.outline, ow: o.ow }); };
        var ls = String(str).split('\n'), lb;
        if (ls.length > 1) {      // nhiều dòng: xếp sát (bước 1,22 cao nét) như mockup, không dùng giãn dòng của font
            var qs = ls.map(mk), W0 = 0, H1 = qs[0].getContentSize().height, step = qs[0]._fs * 0.74 * 1.22, nL = qs.length;
            qs.forEach(function (q) { W0 = Math.max(W0, q.getContentSize().width); });
            lb = new cc.Node(); lb.setAnchorPoint(0.5, 0.5); lb.setCascadeOpacityEnabled(true);
            lb.setContentSize(cc.size(W0, H1 + step * (nL - 1)));
            qs.forEach(function (q, i) { q.setPosition(W0 / 2, lb.getContentSize().height / 2 + ((nL - 1) / 2 - i) * step); lb.addChild(q); });
            lb._fs = qs[0]._fs;
        } else lb = mk(str);
        var maxW = (o.textW || (cs.width * sx * 0.78));
        var k = Math.min(1, maxW / Math.max(1, lb.getContentSize().width));
        if (ls.length > 1) k = Math.min(k, cs.height * sy * 0.54 / Math.max(1, lb.getContentSize().height - (lb.getContentSize().height - ls.length * lb._fs * 0.74 * 1.1)));      // nhiều dòng: vừa cao nút
        lb.setScale(k / sx, k / sy);
        lb.setPosition(cs.width * 0.5 + (o.tx || 0) / sx, cs.height * 0.5 + (o.ty || 2) / sy);
        n.addChild(lb, 3);
        return lb;
    }

    /** Đổi chữ nút (dựng lại nhãn cùng kiểu). */
    function relabel(b, str, o) {
        if (b.label && b.label.getParent()) b.label.removeFromParent(true);
        b.label = deco(b.node, str, o || {});
    }

    function hitList(list, x, y) {
        for (var i = list.length - 1; i >= 0; i--) {
            var b = list[i];
            if (!b.on || !b.node.isVisible()) continue;
            if (b.clip && (y < b.clip[0] || y > b.clip[1])) continue;
            if (Math.abs(x - b.x) <= b.w * 0.5 + 6 && Math.abs(y - b.y) <= b.h * 0.5 + 6) return b;
        }
        return null;
    }

    /** Xử lý chạm cho danh sách nút: began nhún vào, ended trong nút thì gọi cb. Trả nút đang giữ / vừa bấm. */
    function press(state, list, phase, x, y) {
        if (phase === 'began') {
            state.down = hitList(list, x, y);
            if (state.down) {
                var n = state.down.node, b = n._bs || [n.getScaleX(), n.getScaleY()];
                n._bs = b;
                n.stopActionByTag(77);
                n.setScale(b[0] * 0.93, b[1] * 0.93);
            }
            return state.down;
        }
        if (phase === 'ended' || phase === 'cancelled') {
            var d = state.down;
            state.down = null;
            if (!d) return null;
            Fx.squash(d.node);
            if (phase === 'ended' && hitList(list, x, y) === d && d.on) {
                if (d.sound) MNSound.play(d.sound);
                if (d.cb) d.cb(d);
            }
            return d;
        }
        return state.down;
    }

    // ---------------------------------------------------------------- popup
    function Pop(owner, w, h, o) {
        o = o || {};
        this.owner = owner;
        this.w = w; this.h = h;
        this.closable = o.closable !== false;
        this.onClose = o.onClose || null;
        this.onBack = o.onBack || null;
        this.layer = new cc.Node();
        owner.st.addChild(this.layer, Z + owner.pops.length * 10);
        var W = owner.W, H = owner.H;
        this.dim = new cc.LayerColor(cc.color(8, 18, 12, 255), W + 400, H + 400);
        this.dim.setPosition(-200, -200);
        this.dim.setOpacity(0);
        this.layer.addChild(this.dim, 0);
        this.box = new cc.Node();
        // mặc định: giữa VÙNG AN TOÀN (dưới tai thỏ, trên banner) chứ không giữa màn (anh 01/12)
        this.box.setPosition(W / 2, (o.cy !== undefined ? o.cy : ((owner.TY || H) + (owner.B || 0)) / 2));
        this.fit = Math.min(1, (owner.TY - 40) / (h + (o.extraTop || 120)), (W - 20) / (w + 20));
        this.box.setScale(this.fit);
        this.layer.addChild(this.box, 1);
        if (o.panel !== false) {
            this.card = MNArt.sprite(o.panel || 'panel', w, h);
            this.box.addChild(this.card, 0);
        }
        this.buttons = [];
        this._st = {};
        this.closed = false;
        this.dimTo = o.dim === undefined ? 175 : o.dim;
    }

    /**
     * Căn khối popup (mép trên top, mép dưới bot - đv hộp, chưa co). Anh 03/12 (soát v134 "CASE SOLVED to ra, tụt xuống"): VÙNG ĐẶT =
     * từ đáy hàng HUD - 12 đv (owner.hudBot; không có HUD / popup phủ kín dim 255 thì tai thỏ TY - 12) xuống đáy vùng an toàn + 12
     * (owner.B: trên banner); tâm khối = TÂM VÙNG ĐẶT; khối cao hơn vùng thì CO ĐỀU cho vừa - không bao giờ phóng quá cỡ gốc 1,0, không
     * hạ lệch tâm. fmax (<= 1): co tối đa riêng (CASE SOLVED giữ <= cỡ v133). zTop / zBot: vùng riêng (cũ). Trả fit.
     */
    var HUD_GAP = 12;
    Pop.prototype.lims = function () {
        var o = this.owner, TY = o.TY || o.H, Bo = o.B || 0;
        var hi = (o.hudBot !== undefined && this.dimTo < 255) ? Math.min(TY - HUD_GAP, o.hudBot - HUD_GAP) : TY - HUD_GAP;
        return { hi: hi, lo: Bo + HUD_GAP, ctr: (hi + Bo + HUD_GAP) / 2 };
    };
    Pop.prototype.place = function (top, bot, zTop, zBot, fmax) {
        var o = this.owner, L = this.lims(), hh = (top - bot) / 2, mid = (top + bot) / 2, hi = L.hi, lo = L.lo;
        if (zTop !== undefined) hi = Math.min(hi, zTop);
        if (zBot !== undefined) lo = Math.max(lo, zBot);
        var f = Math.min(1, fmax || 1, (hi - lo) / (2 * hh), (o.W - 20) / (this.w + 20));
        // anh 09/12 "popup rời game và 1 số popup hơi thấp, chưa ở giữa màn hình": tâm khối = GIỮA MÀN (dưới tai thỏ .. trên banner);
        // khối cao chạm hàng HUD thì chỉ hạ vừa đủ (đỉnh = vùng đặt trên), không bao giờ lọt dưới đáy vùng. Vùng riêng zTop: giữa vùng.
        // this.lift (đv): nâng tâm khối lên trên giữa vùng (CASE SOLVED, anh 12/12 "đẩy cao lên 1 chút lên giữa màn hình"); vẫn không đè HUD
        var ctr = zTop !== undefined ? (hi + lo) / 2 : Math.max(lo + hh * f, Math.min(((o.TY || o.H) + (o.B || 0)) / 2 + (this.lift || 0), hi - hh * f));
        this.fit = f;
        this.box.setScale(f);
        this.box.setPosition(o.W / 2, ctr - mid * f);
        this.blk = { top: top, bot: bot };
        this.zone = zTop !== undefined ? [lo, hi] : null;
        return f;
    };

    /**
     * Hộp bao THẬT của khối popup (đv hộp, chưa nhân fit): mọi con đang hiện của box trừ hiệu ứng toả (quầng, tia, pháo hoa, lấp
     * lánh, pháo giấy, lớp tối) và node rỗng. Anh 03/12 "cho giữa màn hình": khối khai báo cho place() hay lệch hình thật (khung
     * g_frame2 + 40 đv, Hale ló trên tấm, tiêu đề trồi trên khung...) -> đo hình rồi canh.
     */
    var FXN = /c_confetti|c_rays|c_sv_glow|c_sv_halo|^fx_|sparkle|g_spark|b_xdim|g_dl_glow|g_dl_rays|g_dl_halo|g_dl_star/;
    Pop.prototype.visBounds = function () {
        var ks = this.box.getChildren(), top = -1e9, bot = 1e9, i, j;
        for (i = 0; i < ks.length; i++) {
            var n = ks[i];
            if (!n.isVisible() || n.getOpacity() <= 10 || n._ghost) continue;
            if (n._mn) { if (FXN.test(n._mn)) continue; }
            else {
                var kk = n.getChildren(), fx = kk.length > 0;
                for (j = 0; j < kk.length && fx; j++) if (!(kk[j]._mn && FXN.test(kk[j]._mn))) fx = false;
                if (fx) continue;
            }
            var cs = n.getContentSize(), h = cs.height * Math.abs(n.getScaleY()), y0;
            if (!(h > 0)) {         // node gộp không cỡ (viên ghép từ mảnh...): lấy hộp các mảnh con
                var kc = n.getChildren(), sy = Math.abs(n.getScaleY()), t2 = -1e9, b2 = 1e9;
                for (j = 0; j < kc.length; j++) {
                    var q = kc[j];
                    if (!q.isVisible() || (q._mn && FXN.test(q._mn))) continue;
                    var qh = q.getContentSize().height * Math.abs(q.getScaleY());
                    if (!(qh > 0)) continue;
                    var qy = q.getPositionY() - qh * q.getAnchorPoint().y;
                    t2 = Math.max(t2, qy + qh); b2 = Math.min(b2, qy);
                }
                if (t2 <= b2) continue;
                top = Math.max(top, n.getPositionY() + t2 * sy); bot = Math.min(bot, n.getPositionY() + b2 * sy);
                continue;
            }
            if (h > 4000) continue;
            y0 = n.getPositionY() - h * n.getAnchorPoint().y;
            top = Math.max(top, y0 + h); bot = Math.min(bot, y0);
        }
        return top > bot ? { top: top, bot: bot } : null;
    };
    /** Đặt popup theo hộp bao thật: tâm khối = tâm vùng an toàn (dưới tai thỏ, trên banner), co đều nếu thiếu chỗ. */
    Pop.prototype.centerVis = function () {
        var b = this.visBounds();
        if (b) this.place(b.top, b.bot);
        return this.fit;
    };

    Pop.prototype.add = function (n, x, y, z) { n.setPosition(x, y); this.box.addChild(n, z === undefined ? 5 : z); return n; };

    Pop.prototype.text = function (str, size, x, y, col, o) {
        var lb = MNArt.label(str, size, col || MNArt.C.navy, o);
        return this.add(lb, x, y, 6);
    };

    Pop.prototype.art = function (name, w, x, y, z, h) { return this.add(MNArt.sprite(name, w, h), x, y, z === undefined ? 4 : z); };

    Pop.prototype.button = function (img, w, x, y, str, cb, o) {
        o = o || {};
        o.list = this.buttons;
        if (str) o.text = str;
        o.z = o.z === undefined ? 8 : o.z;
        return btn(this.owner, this.box, img, w, o.h || 0, x, y, cb, o);
    };

    Pop.prototype.open = function () {
        this.owner.pops.push(this);
        this.dim.runAction(cc.fadeTo(0.2, this.dimTo));
        var f = this.fit;
        this.box.setScale(f * 0.6);
        this.box.runAction(cc.scaleTo(0.25, f).easing(cc.easeBackOut()));
        MNSound.play('popup');
        return this;
    };

    Pop.prototype.close = function () {
        if (this.closed) return;
        this.closed = true;
        var k = this.owner.pops.indexOf(this);
        if (k >= 0) this.owner.pops.splice(k, 1);
        if (this.onDispose) { var d = this.onDispose; this.onDispose = null; d(); }
        if (this.layer.getParent()) this.layer.removeFromParent(true);
        if (this.onClose) { var f = this.onClose; this.onClose = null; f(); }
    };

    /** Đóng: khung thu (không fadeOut - bẫy cascade opacity), nền tối nhạt dần, rồi close() + after(). */
    Pop.prototype.closeFx = function (after) {
        if (this.closed || this._closing) return;
        this._closing = true;
        var self = this;
        this.box.stopAllActions();
        this.box.runAction(cc.scaleTo(0.16, 0.05 * this.fit).easing(cc.easeBackIn()));
        this.dim.runAction(cc.fadeOut(0.18));
        this.layer.runAction(cc.sequence(cc.delayTime(0.19), cc.callFunc(function () { self.close(); if (after) after(); })));
    };

    Pop.prototype.toBox = function (x, y) {
        return { x: (x - this.box.getPositionX()) / this.fit, y: (y - this.box.getPositionY()) / this.fit };
    };

    Pop.prototype.btnPos = function (b) {
        return { x: this.box.getPositionX() + b.x * this.fit, y: this.box.getPositionY() + b.y * this.fit };
    };

    Pop.prototype.touch = function (phase, x, y) {
        if (this.closed || this._closing) return true;
        var p = this.toBox(x, y);
        if (this.onTouch && this.onTouch(phase, p.x, p.y)) return true;
        press(this._st, this.buttons, phase, p.x, p.y);
        return true;
    };

    function route(owner, phase, x, y) {
        var ps = owner.pops;
        if (!ps.length) return false;
        ps[ps.length - 1].touch(phase, x, y);
        return true;
    }

    function back(owner) {
        var ps = owner.pops;
        if (!ps.length) return false;
        var p = ps[ps.length - 1];
        if (p._closing || p.closed) return true;
        if (p.onBack) p.onBack();
        else if (p.closable) p.closeFx();
        return true;
    }

    /** Một listener chạm cho màn owner: đổi toạ độ sang stage rồi gọi owner._touch(phase, x, y). */
    function listen(owner) {
        cc.eventManager.addListener(cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (t) { return owner._touchW('began', t.getLocation()); },
            onTouchMoved: function (t) { owner._touchW('moved', t.getLocation()); },
            onTouchEnded: function (t) { owner._touchW('ended', t.getLocation()); },
            onTouchCancelled: function (t) { owner._touchW('cancelled', t.getLocation()); }
        }), owner);
    }

    /** Toạ độ màn (GL) -> toạ độ stage của owner. */
    function toStage(owner, p) {
        var s = owner.st.getScaleX();
        return { x: (p.x - owner.st.getPositionX()) / s, y: (p.y - owner.st.getPositionY()) / s };
    }

    return { Z: Z, Fx: Fx, btn: btn, deco: deco, relabel: relabel, hitList: hitList, press: press, Pop: Pop, route: route,
             back: back, listen: listen, toStage: toStage };
})();
