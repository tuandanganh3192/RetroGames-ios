// FILE: src/jsGames/SweetDash/SDUi.js
/**
 * Nút, popup, thanh tiến độ, viên 3 mảnh, số đếm của Gummy Rush (mã SweetDash) — mọi hình từ kit Codex (bảng SDKit).
 *  - Nút KHÔNG tự gắn listener: màn (SDLobby / SDPlay / SDLoading) có MỘT listener chạm và gọi SDUi.route(owner, ...) — popup trên
 *    cùng giữ chạm trước (modal), rồi tới nút của màn. Tránh bẫy gỡ listener 2 lần / thứ tự listener JSB.
 *      var b = SDUi.btn(owner, parent, 'ui.play', x, y, { w: 200, text: 'PLAY' }, function () {...});   // nút 1 hình kit
 *  - Popup (mockup mock2/g8): var p = new SDUi.Pop(owner, 218, { title: 'PAUSED', h: 309, close: fn });
 *      p.kbtn('green', 0, p.my(182), { w: 176, h: 50, text: 'CONTINUE', icon: 'ic.play' }, fn); p.open();
 *    Khung kem viền sọc GHÉP MẢNH (panel) + tấm tiêu đề đỏ có sao (titlePlate) + nút X (k2.btn.close). p.mx / p.my đổi px mockup g8.
 *  - Thành phần pha B (bộ mảnh SDKit.S, khoá k2.*): panel / frame9 (khung 9 mảnh lặp), hslice (viên / nút / tấm / tab / hàng
 *    s3 · s5 · t3), titlePlate (tấm tiêu đề màn 'screen' vương miện / popup 'pop' lấp lánh), kbtn (nút chữ nhiều màu, icon
 *    trái), closeBtn, plusBtn, tab, row, pillLabel, card (thẻ theo độ hiếm + khoá + tích), rarPill, pricePill (xu / ngọc / video),
 *    kbar (thanh 3 lớp xanh / hồng sọc / lam), fan (chùm 3 tia vàng kit4). Màn đầy đủ (thanh trên như sảnh + BACK + tiêu đề): SDScreen.
 *  - Thanh: SDUi.bar3(parent, track, fill, frame, x, y, w) -> { setPct(0..100) } — 3 lớp rãnh < ruột < khung; ruột là
 *    cc.ProgressTimer TYPE_BAR (mặt cắt thẳng, CẤM scale ruột — luật studio 24/11), rãnh + ruột nằm đúng lỗ khung (GEN.hole).
 *  - Viên 3 mảnh: SDUi.pill3(parent, 'ui.lives', w) — đầu trái / thân kéo ngang / đầu phải (thanh trên sảnh, dài theo mockup).
 *  - Số: SDUi.num(parent, size, slots, align, { pad, comma }) -> { set(n) } — mỗi chữ số một nhãn, chỉ setString chữ số ĐỔI
 *    bằng chuỗi hằng (không ghép chuỗi mỗi khung: rác JS dồn dập làm SIGSEGV trên SpiderMonkey arm — bẫy studio).
 */
var SDUi = (function () {
    var Z_POP = 1000;
    var DIG = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', ',', 'K', 'M'];

    /** Bề ngang / cao NỘI DUNG của khung (đv, ở tỉ lệ 1) — hộp GEN.piece, không có thì cả khung. */
    function contentPx(key) {
        var d = SDKit.A[key], g = d ? SDKit.piece(d.f) : null;
        if (g && g.bx1 > g.bx0 && g.by1 > g.by0) return { w: g.bx1 - g.bx0, h: g.by1 - g.by0 };
        var fs = SDArt.frameSize(SDArt.frame(d ? d.f : ''));
        return { w: fs.w, h: fs.h };
    }

    /** Nút: khung = node bọc (không xoay) tâm (x, y), hộp chạm w x h; o.w = rộng hiển thị (thu đều theo rộng nội dung). */
    function btn(owner, parent, key, x, y, o, cb) {
        o = o || {};
        var box = new cc.Node();
        if (box.setCascadeOpacityEnabled) box.setCascadeOpacityEnabled(true);
        box.setPosition(x, y);
        var sp = key ? SDArt.sprite(key) : null, w = o.w || 0, h = o.h || 0;
        if (sp) {
            if (o.w) {
                var c = contentPx(key), k = o.w / c.w;
                sp.setScale(k); sp.sdK = k;
            }
            var cp = contentPx(key);
            if (!w) w = cp.w * sp.sdK;
            if (!h) h = cp.h * sp.sdK;
            box.addChild(sp, 0);
        }
        var lb = null, ic = null;
        if (o.icon) {
            ic = SDArt.sprite(o.icon);
            box.addChild(ic, 2);
        }
        if (o.text) {
            lb = SDArt.label(o.text, o.size || 22, { edge: o.edge, color: o.color });
            box.addChild(lb, 3);
        }
        // icon trái + chữ phải, cả cụm canh giữa nút (mặt viên: lệch lên 2 đv vì gờ đáy)
        var ty = o.ty === undefined ? 3 : o.ty;
        if (ic && lb) {
            var iw = contentPx(o.icon).w * ic.sdK, gap = 8, tw = Math.min(lb.textW(), w - iw - 40);
            SDArt.fit(lb, w - iw - 40);
            var x0 = -(iw + gap + tw) * 0.5;
            ic.setPosition(x0 + iw * 0.5, ty);
            lb.setPosition(x0 + iw + gap + tw * 0.5, ty);
        } else if (lb) {
            SDArt.fit(lb, w - 34);
            lb.setPosition(0, ty);
        } else if (ic) ic.setPosition(0, o.iy || 0);
        parent.addChild(box, o.z || 10);
        var b = { n: box, sp: sp, lb: lb, ic: ic, w: (o.hitW || w), h: (o.hitH || h), cb: cb, on: true, down: false, snd: o.sound === undefined ? 'button' : o.sound };
        owner.btns = owner.btns || [];
        owner.btns.push(b);
        return b;
    }

    function hit(b, pt) {
        if (!b.on || !b.n.isVisible()) return false;
        for (var p = b.n.getParent(); p; p = p.getParent()) if (p.isVisible && !p.isVisible()) return false;
        if (b.clip && !b.clip(pt)) return false;          // nút trong khung cuộn: phần bị cắt (ngoài khung nhìn) không nhận chạm
        var q = b.n.convertToNodeSpace(pt), s = b.n.getScale();
        return Math.abs(q.x) * s <= b.w * 0.5 && Math.abs(q.y) * s <= b.h * 0.5;
    }

    /** Chạm vào danh sách nút: phase 'b' | 'e' | 'c'. Trả true nếu một nút nhận. */
    function routeBtns(list, phase, pt) {
        var i, b;
        if (phase === 'b') {
            for (i = list.length - 1; i >= 0; i--) {
                b = list[i];
                if (hit(b, pt)) { b.down = true; b.sdS = b.n.getScale(); b.n.setScale(b.sdS * 0.93); return true; }
            }
            return false;
        }
        var got = false;
        for (i = list.length - 1; i >= 0; i--) {
            b = list[i];
            if (!b.down) continue;
            b.down = false;
            b.n.setScale(b.sdS || 1);
            got = true;
            if (phase === 'e' && hit(b, pt)) {
                if (b.snd && typeof SDSound !== 'undefined') SDSound.play(b.snd);
                if (b.cb) b.cb();
                return true;
            }
        }
        return got;
    }

    /**
     * owner.pops (popup mở, trên cùng cuối mảng) giữ chạm trước; rồi owner.btns. Popup có p.tapOut (anh 07/12: "popup bình thường nên
     * có option click ra ngoài thì tắt"): chạm XUỐNG và NHẢ đều ngoài khối popup (khung + tấm tiêu đề + X), không trúng nút -> p.tapOut().
     */
    function route(owner, phase, pt) {
        var pops = owner.pops || [];
        if (pops.length) {
            var tp = pops[pops.length - 1], got = routeBtns(tp.btns, phase, pt);
            if (tp.tapOut) {
                if (phase === 'b') tp._outDown = !got && tp.isOut(pt);
                else {
                    var go = phase === 'e' && tp._outDown && !got && tp.isOut(pt);
                    tp._outDown = false;
                    if (go) tp.tapOut();
                }
            }
            return true;                       // popup modal: cảnh dưới không nhận
        }
        return routeBtns(owner.btns || [], phase, pt);
    }

    // ------------------------------------------------------------------ popup (pha B: mockup mock2/g8_popups)
    var POP_GAP = 12;          // đv: đỉnh khối popup cách đáy khối HUD còn hiện / banner (>= 8 dp ở máy 1080 cao 420 dpi = 9,7 đv)
    // số đo mockup g8 (px mockup, 1 px = 500 / 873 đv): tấm tiêu đề tâm cách mép trên khung 48 px, cao 66 px, hẹp hơn khung 33 px;
    // chữ tiêu đề cao hơn tâm tấm 7 px; nút X tâm (khung rộng - 26, 22) px, rộng 63 px
    var G8K = 500 / 873;
    // nút X mặc định (07/12, anh: "bị btn close đè" title): tâm GẦN GÓC trên phải khung (đúng mép phải, nhô 6 đv lên) — số g8 cũ
    // (26 / 22 px trong góc) đè lấp lánh + chữ tiêu đề dài; ở góc thì hộp X không chạm lấp lánh tấm mặc định (harness plateText)
    var CLOSE_AT = [0, -6, 44];
    var MAROON = [100, 1, 11];              // chữ nâu đỏ trên nền kem (mockup g8, đo)
    /**
     * Popup giữa màn (mockup g8): lớp tối phủ kín (trên cả HUD) + khung kem viền sọc GHÉP MẢNH (SDUi.panel, t9 'pnl') rộng w,
     * cao o.h (mặc định w x 1,42 như mockup) + TẤM TIÊU ĐỀ đỏ bo tròn gắn mép trên khung (sao vàng hai đầu — KHÔNG ruy băng) +
     * nút X (o.close). Nội dung đặt quanh tâm box (0, 0); toạ độ mockup -> đv: SDUi.g8(px) / p.mx(x) / p.my(y).
     * o: { title, h, dy, dx, onBack, close (hàm), titleSize, grow, topX, plate: { w, h, top, kind }, closeAt: [dx, dy, w] }.
     * Màn chủ có thể khai owner.onPop(open) (ẩn / hiện khối HUD giữa khi popup mở) và owner.popAvoid() -> [{x0, x1, y0, y1}] (hộp
     * khối HUD còn hiện + banner, toạ độ màn): khối popup (tấm tiêu đề + khung + nút X) đặt sao cho đỉnh cách đáy mọi hộp chồng
     * ngang >= POP_GAP; không đủ chỗ thì thu cả khối (fit).
     * o.grow (> 1, popup trong ván — anh 02/12 "popup game over bé tí, khó bấm"): mockup g8 xếp 4 popup cạnh nhau trên MỘT màn nên
     * mỗi khung chỉ 62 % cao màn, nút 27-31 dp; popup đứng một mình thì phóng ĐỀU cả khối (bố cục / tỉ lệ trong khung giữ đúng
     * mockup) tới grow lần nhưng vẫn theo luật trên (dưới banner / HUD còn hiện, trong màn). Chữ dựng trong lúc phóng vẽ ở cỡ x fit
     * (SDArt.over) -> không mờ; nội dung thêm SAU p.open() phải tự SDArt.over(p.fit).
     */
    function Pop(owner, w, o) {
        o = o || {};
        need('ui2'); need('items');
        this.owner = owner;
        this.btns = [];
        this.onBack = o.onBack || null;
        var W = owner.W, HH = owner.HH;
        if (owner.onPop && !(owner.pops && owner.pops.length)) owner.onPop(true);
        this.layer = new cc.Node();
        owner.addChild(this.layer, Z_POP + (owner.pops ? owner.pops.length : 0) * 10);
        this.dim = new cc.LayerColor(cc.color(36, 8, 20, 175), W + 4, HH + 4);
        this.dim.setPosition(-2, -2);
        this.layer.addChild(this.dim, 0);
        this.box = new cc.Node();
        if (this.box.setCascadeOpacityEnabled) this.box.setCascadeOpacityEnabled(true);
        this.layer.addChild(this.box, 1);
        var h = o.h || Math.round(w * 1.42);
        this.card = panel(this.box, w, h, { z: 0 });
        this.w = w; this.h = h;
        // khối quanh tâm box (đv, chưa thu): đỉnh = nút X nhô (hoặc mép khung), đáy = khung + bóng, nửa ngang = khung + nút X nhô
        // (+6 = bóng / mép ngoài viền sọc như harness đo; trước 4 -> phóng > 1 thì khe dưới banner hụt 2 x fit đv)
        // o.topX: phần nhô trên mép khung (đv, chưa thu) khi nội dung riêng nhô cao hơn nút X (tấm tiêu đề DAILY nhô qua mép)
        var CA0 = o.closeAt || CLOSE_AT;
        var top = h * 0.5 + (o.topX !== undefined ? o.topX : (o.close ? Math.max(6, CA0[2] * 0.5 - CA0[1] + 2) : 6)), bot = h * 0.5 + 4,
            half = w * 0.5 + (o.close ? Math.max(4, CA0[2] * 0.5 - CA0[0] + 2) : 4);
        // o.gap / o.botM (G3 08/12): popup to như mockup (Cài đặt) — khe dưới thanh trên tối thiểu (>= 8 dp) + lề đáy nhỏ thay mặc định
        var GAP = o.gap !== undefined ? o.gap : POP_GAP, BM = o.botM !== undefined ? o.botM : 8;
        var fit0 = Math.min(o.grow > 1 ? o.grow : 1, (HH - 20) / (top + bot), (W - 24) / (half * 2)), fit = fit0, lim = HH - 6, it, j;
        var avoid = owner.popAvoid ? owner.popAvoid() : [];
        for (it = 0; it < 4; it++) {
            lim = HH - 6;
            for (j = 0; j < avoid.length; j++) {
                var a = avoid[j];
                if (a && a.x0 < W * 0.5 + half * fit && a.x1 > W * 0.5 - half * fit) lim = Math.min(lim, a.y0 - GAP);
            }
            fit = Math.min(fit0, (lim - BM) / (top + bot));
        }
        var cy = HH * 0.5 + (o.dy || 0) - 10;
        cy = Math.max(BM + bot * fit, Math.min(cy, lim - top * fit));
        this.fit = fit;
        SDArt.over(fit);                        // chữ trong khối phóng > 1 vẽ ở cỡ x fit (đặt lại 1 ở open / close)
        this.box.setPosition(W * 0.5 + (o.dx || 0) * fit, cy);
        this.box.setScale(fit);
        this.top = cy + top * fit;              // đỉnh khối (màn) — harness đo khoảng cách tới HUD
        this.half = half * fit;
        this._tl = top; this._bl = bot; this._hl = half;      // khối (đv trong box, chưa thu) cho isOut
        // chạm ra ngoài = đóng (popup có nút X; popup khác tự khai o.tapOut = hàm, false = tắt)
        var me = this;
        this.tapOut = o.tapOut === false ? null : (typeof o.tapOut === 'function' ? o.tapOut : (o.close ? function () { o.close(me); } : null));
        if (o.title) {
            // o.plate = { w, h, top } (đv): tấm theo mockup riêng của popup (top = tâm tấm dưới mép trên khung); mặc định số đo g8
            var PL = o.plate || {};
            this.plate = titlePlate(this.box, o.title, PL.w || w - 33 * G8K, { kind: 'pop', h: PL.h || 66 * G8K, size: o.titleSize || 26, z: 3 });
            this.plate.setPosition(0, h * 0.5 - (PL.top !== undefined ? PL.top : 48 * G8K));
            this.title = this.plate.lb;
            this.plateKind = PL.kind || null;
        }
        owner.pops = owner.pops || [];
        owner.pops.push(this);
        if (o.close) {
            // o.closeAt = [cách mép phải, cách mép trên, rộng] (đv, tâm nút X) theo mockup riêng; mặc định CLOSE_AT (góc khung)
            var self = this, CA = o.closeAt || CLOSE_AT;
            this.closeBtn = this.btn('k2.btn.close', w * 0.5 - CA[0], h * 0.5 - CA[1], { w: CA[2], z: 6, hitW: 60, hitH: 60, sound: 'button' },
                function () { o.close(self); });
        }
    }
    /** Điểm chạm pt (màn) nằm NGOÀI khối popup (khung + bóng 6 đv + phần nhô trên: tấm tiêu đề / X)? */
    Pop.prototype.isOut = function (pt) {
        if (this._closed) return false;
        var q = this.box.convertToNodeSpace(pt);
        return Math.abs(q.x) > this._hl || q.y > this._tl || q.y < -this._bl;
    };
    /** px mockup g8 (tương đối góc trên trái khung) -> đv quanh tâm khung. */
    Pop.prototype.mx = function (px) { return px * G8K - this.w * 0.5; };
    Pop.prototype.my = function (py) { return this.h * 0.5 - py * G8K; };
    Pop.prototype.btn = function (key, x, y, o, cb) {
        var tmp = { btns: this.btns };
        return btn(tmp, this.box, key, x, y, o, cb);
    };
    /** Nút kit2 (SDUi.kbtn) trong popup. */
    Pop.prototype.kbtn = function (color, x, y, o, cb) {
        var tmp = { btns: this.btns };
        return kbtn(tmp, this.box, color, x, y, o, cb);
    };
    /** Vùng chạm cho node tự dựng trong popup (vd công tắc trượt): bản ghi nút như kbtn (b.n = node), chạm cao >= 54 đv. */
    Pop.prototype.hitBtn = function (node, w, h, cb, o) {
        o = o || {};
        return reg({ btns: this.btns }, node, w, h, cb, { hitW: o.hitW, hitH: o.hitH || Math.max(h, 54), sound: o.sound });
    };
    Pop.prototype.add = function (node, x, y, z) {
        node.setPosition(x, y);
        this.box.addChild(node, z || 4);
        return node;
    };
    /** Chữ nâu đỏ trên nền kem (mockup g8); o.maxW thu cho vừa. */
    Pop.prototype.text = function (str, size, x, y, o) {
        o = o || {};
        var l = SDArt.label(str, size, { color: o.color || MAROON, plain: o.plain === undefined ? true : o.plain, edge: o.edge });
        if (o.maxW) SDArt.fit(l, o.maxW);
        return this.add(l, x, y, o.z || 5);
    };
    /** Nút CHỮ trơn (vd "NO THANKS" nâu đỏ dưới nút chính): nhãn p.text + hộp chạm o.w x o.h (mặc định chữ + 30 x 40). */
    Pop.prototype.tbtn = function (str, size, x, y, o, cb) {
        o = o || {};
        var l = this.text(str, size, x, y, o);
        var b = reg({ btns: this.btns }, l, o.w || l.textW() + 30, o.h || 40, cb, o);
        b.lb = l;
        return b;
    };
    /** Bung: lớp tối mờ dần, cả khối bung (easeBackOut), rồi từng nút bung lần lượt (luật popup casual phải wow). */
    Pop.prototype.open = function () {
        SDArt.over(1);
        if (typeof SDSound !== 'undefined') SDSound.play('popup');
        this.dim.setOpacity(0);
        this.dim.runAction(cc.fadeTo(0.18, 175));
        this.box.setScale(this.fit * 0.7);
        this.box.runAction(cc.scaleTo(0.28, this.fit).easing(cc.easeBackOut()));
        for (var i = 0; i < this.btns.length; i++) {
            var n = this.btns[i].n, k = n.getScale();
            n.setScale(k * 0.6);
            n.runAction(cc.sequence(cc.delayTime(0.1 + i * 0.05), cc.scaleTo(0.22, k).easing(cc.easeBackOut())));
        }
        return this;
    };
    /** Đóng: gỡ khỏi danh sách trước, ẩn ngay, gỡ cả lớp (một lần, từ ngoài listener của chính nó). */
    Pop.prototype.close = function () {
        SDArt.over(1);
        var P = this.owner.pops, i = P ? P.indexOf(this) : -1;
        if (i >= 0) P.splice(i, 1);
        if (this._closed) return;
        this._closed = true;
        this.layer.setVisible(false);
        this.layer.removeFromParent(true);
        if (this.owner.onPop && !(P && P.length)) this.owner.onPop(false);
    };

    // ================================================================== PHA B: thành phần dùng chung (kit2 / kit3)
    // Mọi hình là bộ mảnh ghép SDKit.S (pack_art cắt, GEN.slice số đo, khung lưu pixel thật -> hiện ở tỉ lệ 1 / PXU) hoặc khoá
    // SDKit.A 'k2.*'. Không vẽ hình bằng code; khung hoạ tiết (sọc, bánh quế) GHÉP mảnh lặp, không 9-slice kéo.
    // Node trả về: gốc (0, 0) = TÂM hộp nội dung (hình thật, không kể lề trong suốt), node.sdW / sdH = cỡ nội dung (đv).
    var RAR = {         // độ hiếm -> bộ mảnh (khung thẻ / đầu thẻ / viên nhãn / ngọc) + chữ; MÀU phân biệt độ hiếm
        starter: { card: 'cardStarter', head: 'rhStarter', pill: 'rpStarter', gem: 'k2.rar.gem.starter', name: 'STARTER' },
        common: { card: 'cardCommon', head: 'rhCommon', pill: 'rpCommon', gem: 'k2.rar.gem.common', name: 'COMMON' },
        rare: { card: 'cardRare', head: 'rhRare', pill: 'rpRare', gem: 'k2.rar.gem.rare', name: 'RARE' },
        epic: { card: 'cardEpic', head: 'rhEpic', pill: 'rpEpic', gem: 'k2.rar.gem.epic', name: 'EPIC' },
        legendary: { card: 'cardLegendary', head: 'rhLegendary', pill: 'rpLegendary', gem: 'k2.rar.gem.legendary', name: 'LEGENDARY' }
    };
    // KHUNG thẻ TEAL (khởi đầu) chưa có trong kit -> tạm khung xám (đầu thẻ + viên nhãn vẫn TEAL); có hình thì thêm bộ cardStarter
    // vào SDKit.S rồi đổi RAR.starter.card.
    // nút kit2: màu -> bộ mảnh + màu chữ / viền chữ (đo mockup g8: chữ trắng viền xanh đậm trên nút xanh, nâu đỏ trên nút vàng ...)
    var KBTN = {
        green: { s: 'btnGreen1', c: [255, 255, 255], e: [1, 76, 1], face: [7, 7, 6, 17] },   // G3 08/12: art một viền (trang g3k)
        yellow: { s: 'btnYellow', c: MAROON, plain: true, face: [5, 5, 7, 20.3] },     // G4: mặt sl_btnYellow 18..126 (hộp 10,9..147,6; đáy 21,6 -> 20,3: cùng đường chân với green cạnh nhau, lệch mặt 0,28 đv)
        orange: { s: 'btnOrange', c: [255, 255, 255], e: [133, 10, 1] },
        gold: { s: 'btnGold', c: [255, 255, 255], e: [140, 58, 0], face: [5, 5, 6, 16] },     // vàng -> cam (x2 COINS popup GAME OVER, art Codex trang g2k, 07/12)
        pink: { s: 'btnPink1', c: [255, 255, 255], e: [103, 0, 11] },
        grey: { s: 'btnGrey', c: [255, 255, 255], e: [74, 74, 80] },
        greenBig: { s: 'btnGreenBig', c: [255, 255, 255], e: [1, 76, 1], face: [18.2, 18.7, 17.6, 29.3] },
        yellowBig: { s: 'btnYellowBig', c: MAROON, plain: true, face: [18.1, 19.6, 17.5, 29.6] }
    };
    // face: MẶT nút trong hộp nội dung viên (px art sd_ui2, đo 03/12 trên sl_btn*Big): lề [trái, phải, trên, dưới] từ mép ngoài viền
    // sọc tới mép mặt (trong vòng viền nâu đậm); dưới = tới hết mặt sáng, KHÔNG kể gờ đáy đậm (thân nút 3D). kbtn o.face = chữ giữa
    // mặt này (đo điểm ảnh), không theo tâm hộp. G4 08/12: thêm face nút MỘT viền green (sl_btnGreen1: viền 10..16 trên, mặt tới 108,
    // gờ đáy + viền 108..125; trái 10..17) / gold (sl_btnGold: mặt 16..110, trái 15) — đo cột giữa / hàng giữa art (runner-work/rl-g/g4).

    /** Hộp MẶT nút kbtn b (đv, quanh tâm nút) — màu có bảng face; không có thì cả hộp viên. */
    function kface(b) {
        var C = KBTN[b.color] || {}, bg = b.bg, w = bg.sdW, h = bg.sdH, k = bg.sdK || 0, F = C.face;
        if (!F || !k) return { x0: -w * 0.5, x1: w * 0.5, y0: -h * 0.5, y1: h * 0.5 };
        return { x0: -w * 0.5 + F[0] * k, x1: w * 0.5 - F[1] * k, y0: -h * 0.5 + F[3] * k, y1: h * 0.5 - F[2] * k };
    }

    /** Nạp trang atlas nếu chưa (thành phần pha B gọi trước khi dựng: sảnh / bàn chơi không phải tự nạp ui2 / items). */
    function need(pg) { if (!SDArt.loaded(pg)) SDArt.loadPage(pg); }

    var OV = 1;          // px khung: mảnh kéo / lặp chồng OV px mỗi mép (mép trong suốt / làm tròn không lộ khe)

    function slPart(name, part) {
        var g = SDKit.slice(name), d = g && g.parts[part];
        return d ? SDArt.spriteF(d[0]) : new cc.Sprite();
    }

    function slNode(parent, o) {
        var node = new cc.Node();
        if (node.setCascadeOpacityEnabled) node.setCascadeOpacityEnabled(true);
        if (parent) parent.addChild(node, o.z || 1);
        return node;
    }

    /** Tỉ lệ px khung -> đv của bộ `name` để cao nội dung = h đv (mặc định cỡ gốc SDKit.S). */
    function slK(g, h) {
        var ch = g.by1 - g.by0;
        return h ? h / ch : 1 / SDKit.PXU;
    }

    /**
     * Bộ mảnh dàn NGANG (viên / nút / tấm tiêu đề / tab / hàng / đầu thẻ): s3 = trái | KÉO | phải; s5 = trái | KÉO | giữa (bướu) |
     * KÉO | phải; t3 = trái | LẶP n đoạn (thu / giãn đều <= nửa đoạn) | phải. w = rộng nội dung (đv), o.h = cao nội dung (đv;
     * mặc định cỡ gốc). Hẹp hơn hai đầu cộng lại thì thu đều cả bộ (cao giảm theo). Trả node (tâm nội dung) .sdW .sdH .sdK.
     */
    function hslice(parent, name, w, o) {
        o = o || {};
        need(SDKit.S[name] ? SDKit.S[name].p : 'ui2');
        var g = SDKit.slice(name), node = slNode(parent, o);
        if (!g) { node.sdW = w; node.sdH = 0; return node; }
        var k = slK(g, o.h), c = g.cut, P = g.parts, m = g.m === 'bar' ? 's3' : g.m;
        var ay = 1 - (g.by0 + g.by1) * 0.5 / g.h;
        var fixed, segs = [], i;
        if (m === 's5') fixed = (c[0] - g.bx0) + (c[2] - c[1]) + (g.bx1 - c[3]);
        else if (m === 't3') fixed = (c[0] - g.bx0) + (g.bx1 - c[2]);
        else fixed = (c[0] - g.bx0) + (g.bx1 - c[1]);
        if (w / k < fixed + 0.01) k = w / fixed;                        // quá hẹp: thu đều
        var rem = w / k - fixed;                                         // px khung phần kéo / lặp
        var x = -w * 0.5 - g.bx0 * k;                                    // mép trái khung (đv)
        var put = function (part, px, sx, z) {
            var sp = slPart(name, part);
            sp.setAnchorPoint(0, ay);
            sp.setScale(sx, k);
            sp.setPosition(px, 0);
            node.addChild(sp, z);
            segs.push(sp);
            return sp;
        };
        if (m === 's3') {
            put('L', x, k, 1);
            put('M', x + (c[0] - OV) * k, (rem + 2 * OV) / P.M[1] * k, 0);
            put('R', x + (c[1] + rem - (c[1] - c[0]) - 0) * k + 0, k, 1);
        } else if (m === 's5') {
            var hr = rem * 0.5, xc = x + c[1] * k + (hr - (c[1] - c[0])) * k;
            put('L', x, k, 1);
            put('M1', x + (c[0] - OV) * k, (hr + 2 * OV) / P.M1[1] * k, 0);
            put('C', xc, k, 1);
            put('M2', xc + (c[2] - c[1] - OV) * k, (hr + 2 * OV) / P.M2[1] * k, 0);
            put('R', xc + (c[2] - c[1] + hr) * k, k, 1);
        } else {                                                         // t3
            var L = P.T[1], n = Math.max(1, Math.round(rem / L)), sx = rem / (n * L);
            put('L', x, k, 1);
            for (i = 0; i < n; i++) put('T', x + (c[0] + i * L * sx - OV) * k, (L * sx + 2 * OV) / L * k, 0);
            put('R', x + (c[0] + rem) * k, k, 1);
        }
        node.sdW = w; node.sdH = (g.by1 - g.by0) * k; node.sdK = k; node.sdSegs = segs;
        return node;
    }

    /**
     * Khung ghép 9 mảnh LẶP (t9): 4 góc giữ nguyên, cạnh + lòng lặp n đoạn (thu / giãn đều) — viền sọc / ống màu + lòng bánh quế
     * liền mạch (pack_art chọn chu kỳ chung, góc phải / dưới bắt đúng pha). w x h = cỡ nội dung (đv, mép ngoài viền); o.k = hệ số
     * thu cả khung (viền mỏng hơn, vd thẻ nhỏ 0,6). Trả node tâm khung .sdW .sdH.
     */
    function frame9(parent, name, w, h, o) {
        o = o || {};
        need(SDKit.S[name] ? SDKit.S[name].p : 'ui2');
        var g = SDKit.slice(name), node = slNode(parent, o);
        node.sdW = w; node.sdH = h;
        if (!g) return node;
        var k = (o.k || 1) / SDKit.PXU, c = g.cut, P = g.parts;
        var Lx = P.T[1], Ly = P.L[2];
        var fx = (c[0] - g.bx0) + (g.bx1 - c[2]), fy = (c[3] - g.by0) + (g.by1 - c[5]);
        k = Math.min(k, w / (fx + Lx * 0.5), h / (fy + Ly * 0.5));          // quá nhỏ: thu cả khung
        var rx = w / k - fx, ry = h / k - fy;
        var nx = Math.max(1, Math.round(rx / Lx)), ny = Math.max(1, Math.round(ry / Ly));
        var sx = rx / (nx * Lx), sy = ry / (ny * Ly);
        var X0 = -w * 0.5 - g.bx0 * k, Y0 = h * 0.5 + g.by0 * k;         // góc trên trái khung (đv)
        var xs = function (i) { return X0 + (c[0] + i * Lx * sx) * k; };     // mép trái đoạn lặp i
        var ys = function (j) { return Y0 - (c[3] + j * Ly * sy) * k; };     // mép trên đoạn lặp j
        var xR = X0 + (c[0] + rx) * k, yB = Y0 - (c[3] + ry) * k;
        var put = function (part, x, y, scx, scy, z) {
            var sp = slPart(name, part);
            sp.setAnchorPoint(0, 1);
            sp.setScale(scx, scy);
            sp.setPosition(x, y);
            node.addChild(sp, z);
            return sp;
        };
        var ox = (Lx * sx + 2 * OV) / Lx, oy = (Ly * sy + 2 * OV) / Ly, i, j;     // chồng OV px mỗi mép đoạn lặp (không lộ khe)
        for (i = 0; i < nx; i++) {
            put('T', xs(i) - OV * k, Y0, k * ox, k, 1);
            put('B', xs(i) - OV * k, yB, k * ox, k, 1);
            for (j = 0; j < ny; j++) put('C', xs(i) - OV * k, ys(j) + OV * k, k * ox, k * oy, 0);
        }
        for (j = 0; j < ny; j++) {
            put('L', X0, ys(j) + OV * k, k, k * oy, 1);
            put('R', xR, ys(j) + OV * k, k, k * oy, 1);
        }
        put('TL', X0, Y0, k, k, 2); put('TR', xR, Y0, k, k, 2);
        put('BL', X0, yB, k, k, 2); put('BR', xR, yB, k, k, 2);
        node.sdK = k;
        return node;
    }

    /** Khung kem viền sọc kẹo + lòng bánh quế (popup / bảng màn): o.small = cỡ viền nhỏ (bộ pnlS), o.k thu viền. */
    function panel(parent, w, h, o) {
        o = o || {};
        return frame9(parent, o.small ? 'pnlS' : 'pnl', w, h, o);
    }

    /**
     * TẤM TIÊU ĐỀ đỏ bo tròn (gắn mép trên khung, như "WEEKLY RANKING" sảnh — KHÔNG ruy băng): tấm đỏ trơn (s3 'plate') rộng w
     * (đv), cao o.h + 2 hình trang trí hai đầu (o.kind 'pop' = lấp lánh 4 cánh kit4 như mockup g8, 'screen' = vương miện) + chữ
     * trắng viền nâu đỏ cỡ o.size
     * (thu cho vừa giữa hai hình trang trí; nằm giữa MẶT tấm — mặt cao hơn tâm hộp 7 / 66 cao tấm như mockup g8).
     * Trả node (tâm tấm) .lb (nhãn) .sdW .sdH.
     */
    function titlePlate(parent, text, w, o) {
        o = o || {};
        need('items');
        var h = o.h || 38, node = slNode(parent, o);
        var pl = hslice(node, 'plate', w, { h: h, z: 0 });
        var fy = faceDy('plate', pl.sdH), i;
        // 07/12 (anh: "title lệch / bị cao so với slot", "vương miện xấu"): CHỮ GIỮA MẶT ĐỎ tấm (đo điểm ảnh art, PLATE_FACE) — số cũ
        // "chữ cao hơn tâm 7 / 66 cao tấm" là của tấm mockup g8 có gờ dày dưới, tấm art 'plate' viền vàng đối xứng nên chữ bị cao ~10 %.
        // Màn ('screen'): vương miện vàng trơn k5 (như mockup g3 / g4 / g5) NẰM TRONG tấm, toạ độ đo mockup o.crown = { x: [tâm trái,
        // tâm phải] (đv quanh tâm tấm), y (đv), h (cao nội dung đv) }; mặc định ~ mockup g5. Popup ('pop'): lấp lánh 4 cánh g8 (tâm
        // cách đầu tấm 0,5 cao tấm, cao 0,48).
        var C = o.crown, deco = o.kind === 'screen' ? 'k5.ic.crown' : 'k4.ic.sparkle', xs, dy, dh;
        if (o.kind === 'screen') {
            dh = C ? C.h : h * 0.48;
            xs = C ? C.x : [-(w * 0.5 - h * 0.78), w * 0.5 - h * 0.78];
            dy = C ? C.y : fy;
        } else {
            dh = h * 0.48;
            xs = [-(w * 0.5 - h * 0.5), w * 0.5 - h * 0.5];
            dy = fy;
        }
        node.deco = [];
        for (i = 0; i < 2; i++) {
            var d = SDArt.sprite(deco), dk = dh / contentPx(deco).h;
            d.setScale(dk); d.sdK = dk;
            d.setPosition(xs[i], dy);
            node.addChild(d, 2);
            node.deco.push(d);
        }
        // chữ rộng tới sát mép trong hình trang trí (chừa 0,12 cao chữ mỗi bên)
        var dw = dh * contentPx(deco).w / contentPx(deco).h, inner = Math.min(-xs[0], xs[1]) - dw * 0.5;
        var lb = SDArt.label(text, o.size || 26, { edge: [105, 1, 10] });
        SDArt.fit(lb, 2 * inner - (o.size || 26) * 0.24);
        inkAt(lb, text, o.size || 26, 0, fy);
        node.addChild(lb, 3);
        node.lb = lb; node.plate = pl; node.sdW = w; node.sdH = pl.sdH; node.faceY = fy;
        return node;
    }

    /**
     * MẶT tấm tiêu đề trong art (hàng px khung atlas, đo điểm ảnh 07/12 runner-work/rl-g/g1/fr.py: dải đỏ giữa hai viền tối, cột
     * giữa mảnh M): chữ tiêu đề đặt giữa dải này. faceDy(name, h) = tâm mặt cách tâm hộp nội dung (đv, + = lên) khi tấm cao h đv.
     */
    var PLATE_FACE = { plate: [23, 96], plate2: [22, 94] };
    /** Đặt nhãn SDArt.label (cỡ size, đã fit) sao cho TÂM MỰC chữ hoa (ngang: hộp glyf; dọc: đường chân .. cao hoa) ở (x, y). */
    function inkAt(lb, text, size, x, y) {
        var s = lb.getScale();
        lb.setPosition(x + SDArt.inkDx(text, size) * s, y + SDArt.CAP_DY * size * s);
        return lb;
    }
    function faceDy(name, h) {
        var g = SDKit.slice(name), F = PLATE_FACE[name];
        if (!g || !F) return 0;
        return ((g.by0 + g.by1) * 0.5 - (F[0] + F[1]) * 0.5) * h / (g.by1 - g.by0);
    }

    /**
     * CHÙM 3 TIA vàng kit4 (mockup g8: hai bên tim đồng hồ / số đếm; g4: hai bên tấm SHOP): side 'L' | 'R' (tia chĩa ra ngoài trái
     * / phải), cao h (đv, cả mảnh có viền cam; phần vàng = 0,964 h). Trả sprite chưa gắn (người gọi đặt chỗ + z).
     */
    /** Máy quay trắng kit4: cao phần TRẮNG / cao cả mảnh khi hiện (đo trên tờ so g4 / g8: phần trắng sáng > 215 của mảnh thu nhỏ
     *  còn 0,80 — mép thân đổ bóng kem). iconH = cao trắng mockup / CAM_W. */
    var CAM_W = 0.80;

    function fan(side, h) {
        var key = side === 'L' ? 'k4.fx.fanL' : 'k4.fx.fanR', sp = SDArt.sprite(key), k = h / contentPx(key).h;
        sp.setScale(k); sp.sdK = k;
        return sp;
    }

    /** Đăng ký node làm nút của owner (hộp chạm w x h quanh tâm node) — như SDUi.btn. */
    function reg(owner, node, w, h, cb, o) {
        var b = { n: node, sp: null, lb: null, ic: null, w: o.hitW || w, h: o.hitH || h, cb: cb, on: true, down: false,
                  snd: o.sound === undefined ? 'button' : o.sound };
        owner.btns = owner.btns || [];
        owner.btns.push(b);
        return b;
    }

    /**
     * NÚT CHỮ kit2: màu 'green' | 'yellow' | 'orange' | 'pink' | 'grey' | 'greenBig' | 'yellowBig' (to = viền sọc), tâm (x, y),
     * o.w x o.h = cỡ nội dung (đv; mặc định 168 x 45 = nút popup mockup g8), o.text (chữ Asap giữa MẶT nút, '\n' = 2 dòng), o.size
     * (cỡ chữ đv, tự thu cho vừa), o.icon = khoá SDKit.A (icon trái, cao o.iconH), o.z, o.hitW / hitH. Có icon: icon cách mép trái
     * max(0,62 h, 0,17 w), chữ giữa phần còn lại (đo mockup g8); o.ix / o.tx / o.ty ép tâm icon / chữ (đv quanh tâm nút) theo số đo
     * mockup; o.face = chữ giữa MẶT nút đo điểm ảnh (KBTN.face: tâm dọc mặt; có icon thì giữa phần mặt sau icon); o.tc / o.te = ép màu
     * chữ / viền chữ (vd nút vàng chữ trắng viền nâu cam như mockup GAME OVER). Trả bản ghi nút
     * (b.n node, b.lb nhãn, b.ic icon, b.bg viên, b.tx / b.ty tâm chữ).
     */
    function kbtn(owner, parent, color, x, y, o, cb) {
        o = o || {};
        var C = KBTN[color] || KBTN.green, w = o.w || 168, h = o.h || 45;
        var node = slNode(parent, { z: o.z || 10 });
        node.setPosition(x, y);
        var bg = hslice(node, C.s, w, { h: h, z: 0 });
        var ic = null, lb = null, ty = o.ty === undefined ? h * 0.02 : o.ty, tx = 0, room = w - h * 0.7;
        // o.face: chữ (và icon) giữa MẶT nút đo điểm ảnh (KBTN.face) — tâm dọc mặt, ngang giữa mặt / giữa phần sau icon
        var F = o.face && C.face ? kface({ color: color, bg: bg }) : null;
        if (F) { if (o.ty === undefined) ty = (F.y0 + F.y1) * 0.5; tx = (F.x0 + F.x1) * 0.5; room = F.x1 - F.x0 - h * 0.3; }
        if (o.icon) {
            ic = SDArt.sprite(o.icon);
            var ih = o.iconH || h * 0.62, ik = ih / contentPx(o.icon).h;
            ic.setScale(ik); ic.sdK = ik;
            var icx = o.ix === undefined ? -w * 0.5 + Math.max(h * 0.62, w * 0.17) : o.ix, iw = contentPx(o.icon).w * ik;
            ic.setPosition(icx, ty);
            node.addChild(ic, 2);
            var l0 = icx + iw * 0.5 + h * 0.12, r0 = w * 0.5 - h * 0.25;
            if (F) { l0 = icx + iw * 0.5; r0 = F.x1; }                  // phần mặt sau icon (từ mép phải icon tới mép phải mặt)
            tx = (l0 + r0) * 0.5; room = r0 - l0 - (F ? h * 0.16 : 0);
        }
        if (o.tx !== undefined) { room = Math.min(room, 2 * Math.min(o.tx - (ic ? icx + iw * 0.5 + 2 : -w * 0.5 + h * 0.35), w * 0.5 - h * 0.25 - o.tx)); tx = o.tx; }
        if (o.text) {
            // nhiều dòng ('\n'): mỗi dòng một nhãn, cách dòng o.lh (mặc định 0,88 cỡ — mockup g8 "PLAY / AGAIN" sát hơn dòng TTF)
            var lines = String(o.text).split('\n'), sz = o.size || 22, lh = o.lh || sz * 0.88, li;
            for (li = 0; li < lines.length; li++) {
                // G3 08/12: viền chữ nút mảnh hơn (0,07 em, mockup COLLECT / NO THANKS / PLAY) — viền 0,09 + nút cũ 2 viền nhìn nặng nề
                var l = SDArt.label(lines[li], sz, { color: o.tc || C.c, edge: o.te || C.e, plain: o.te ? false : !!C.plain, owK: o.owK || 0.07 });
                SDArt.fit(l, room);
                l.setPosition(tx, ty + ((lines.length - 1) * 0.5 - li) * lh);
                node.addChild(l, 3);
                if (!lb) lb = l;
            }
        }
        // vùng chạm cao >= 54 đv (= 44 dp ở máy 1080 cao 420 dpi) dù nút vẽ thấp hơn (mockup g8 nút 40-50 đv)
        var b = reg(owner, node, w, h, cb, { hitW: o.hitW, hitH: o.hitH || Math.max(h, 54), sound: o.sound });
        b.lb = lb; b.ic = ic; b.bg = bg; b.color = color; b.tx = tx; b.ty = ty;
        return b;
    }

    /** Nút X đỏ tròn (đóng) tâm (x, y), rộng w (mặc định 36 đv = mockup g8), vùng chạm >= 60 đv. */
    function closeBtn(owner, parent, x, y, cb, w) {
        return btn(owner, parent, 'k2.btn.close', x, y, { w: w || 36, z: 6, hitW: 60, hitH: 60 }, cb);
    }

    /** Nút tròn xanh "+" (cạnh xu / ngọc) tâm (x, y), rộng w (mặc định 28 đv), vùng chạm >= 48 đv. */
    function plusBtn(owner, parent, x, y, cb, w) {
        return btn(owner, parent, 'k2.btn.plus', x, y, { w: w || 28, z: 6, hitW: 48, hitH: 48 }, cb);
    }

    /**
     * TAB vàng (đang chọn) / kem (thường): rộng w, cao o.h (mặc định 30), chữ nâu đỏ o.size (mặc định 17). Trả { b (nút), set(on),
     * on }. Đổi chọn = bật / tắt hai viên dựng sẵn (không dựng lại).
     */
    function tab(owner, parent, x, y, w, text, on, cb, o) {
        o = o || {};
        var h = o.h || 30, node = slNode(parent, { z: o.z || 4 });
        node.setPosition(x, y);
        var a = hslice(node, 'tabOn', w, { h: h, z: 0 }), b0 = hslice(node, 'tabOff', w, { h: h, z: 0 });
        var lb = SDArt.label(text, o.size || 17, { color: MAROON, plain: true });
        SDArt.fit(lb, w - h * 0.8);
        lb.setPosition(0, h * 0.04);
        node.addChild(lb, 2);
        var t = { on: !!on, set: function (v) { t.on = !!v; a.setVisible(t.on); b0.setVisible(!t.on); } };
        t.set(on);
        t.b = reg(owner, node, w, Math.max(h, 54), cb, o);
        t.b.lb = lb;
        return t;
    }

    /** Hàng kem (o.yellow = hàng vàng nổi bật) rộng w, cao o.h (mặc định 25 = hàng kết quả mockup g8). */
    function row(parent, w, o) {
        o = o || {};
        return hslice(parent, o.yellow ? 'rowYellow' : 'rowCream', w, { h: o.h || 25, z: o.z });
    }

    /** Viên kem chữ nâu đỏ (nhãn mục: "NEW RECORD!", "EQUIPPED"...): rộng w, cao o.h (mặc định 17), chữ o.size. */
    function pillLabel(parent, text, w, o) {
        o = o || {};
        var node = hslice(parent, o.dark ? 'pillDark' : (o.red ? 'pillRed' : 'pillCream'), w, { h: o.h || 17, z: o.z });
        var lb = SDArt.label(text, o.size || 16, o.dark || o.red ? {} : { color: MAROON, plain: true });
        SDArt.fit(lb, w - node.sdH * 0.9);
        lb.setPosition(0, node.sdH * 0.03);
        node.addChild(lb, 4);
        node.lb = lb;
        return node;
    }

    /** Độ hiếm của dòng SDData (hero / thú / kho báu): không giá mở (có sẵn từ đầu) = 'starter'. */
    function rarOf(row) {
        return row && row.price === null ? 'starter' : (row && row.rar) || 'common';
    }

    /**
     * THẺ theo ĐỘ HIẾM (hero / thú / vật phẩm): khung ống màu + lòng bánh quế (bộ RAR[rar].card) + ĐẦU THẺ cùng màu (RAR[rar].head)
     * gắn mép trên, chữ o.title trắng trên đầu thẻ; o.lock = phủ khoá (thẻ chưa mở), o.check = dấu tích góc trên phải (đang dùng),
     * o.k = thu viền (thẻ nhỏ). w x h cỡ nội dung (đv). Trả node (tâm thẻ) .frame .head .lb .lock .check.
     */
    function card(parent, rar, w, h, o) {
        o = o || {};
        var R = RAR[rar] || RAR.common, node = slNode(parent, o);
        node.frame = frame9(node, R.card, w, h, { k: o.k || 0.8, z: 0 });
        if (o.title !== undefined) {
            var hh = o.headH || Math.max(18, h * 0.15);
            node.head = hslice(node, R.head, w * 0.84, { h: hh, z: 3 });
            node.head.setPosition(0, h * 0.5 - hh * 0.32);
            var lb = SDArt.label(o.title, o.size || 15, {});
            SDArt.fit(lb, w * 0.84 - hh);
            lb.setPosition(0, h * 0.5 - hh * 0.32 - hh * 0.06);
            node.addChild(lb, 4);
            node.lb = lb;
        }
        if (o.lock) {
            var lk = SDArt.sprite('k2.card.lock'), lc = contentPx('k2.card.lock');
            lk.setScale(w / lc.w, h / lc.h);
            node.addChild(lk, 6);
            node.lock = lk;
        }
        if (o.check) {
            var ck = SDArt.sprite('k2.ic.check'), cc0 = contentPx('k2.ic.check'), ckk = Math.min(26, w * 0.24) / cc0.h;
            ck.setScale(ckk);
            ck.setPosition(w * 0.5 - 8, h * 0.5 - 8);
            node.addChild(ck, 7);
            node.check = ck;
        }
        node.sdW = w; node.sdH = h; node.rar = rar;
        return node;
    }

    /** Viên nhãn độ hiếm (màu theo độ hiếm + chữ STARTER / COMMON / RARE / EPIC / LEGENDARY) rộng w, cao o.h (mặc định 18). */
    function rarPill(parent, rar, w, o) {
        o = o || {};
        var R = RAR[rar] || RAR.common, node = hslice(parent, R.pill, w, { h: o.h || 18, z: o.z });
        var lb = SDArt.label(o.text || R.name, o.size || 14, {});
        SDArt.fit(lb, w - node.sdH * 0.8);
        lb.setPosition(0, node.sdH * 0.04);
        node.addChild(lb, 4);
        node.lb = lb;
        return node;
    }

    /**
     * VIÊN GIÁ: kind 'coin' | 'gem' | 'video' + số / chữ (value: số -> 1,250; chuỗi giữ nguyên, vd 'FREE'), viên kem rộng w cao
     * o.h (mặc định 22), icon trái, chữ nâu đỏ. Trả node .lb .ic.
     */
    function pricePill(parent, kind, value, w, o) {
        o = o || {};
        var node = hslice(parent, 'pillCream', w, { h: o.h || 22, z: o.z }), h = node.sdH;
        var key = kind === 'gem' ? 'ui.gem' : (kind === 'video' ? 'k2.ic.video' : 'ui.coin');
        var ic = SDArt.sprite(key), ik = h * 0.92 / contentPx(key).h, icx = -w * 0.5 + h * 0.62;
        ic.setScale(ik); ic.setPosition(icx, 0);
        node.addChild(ic, 4);
        var lb = SDArt.label(typeof value === 'number' ? SDText.num(value) : String(value), o.size || 16, { color: MAROON, plain: true });
        var l0 = icx + contentPx(key).w * ik * 0.5 + 3, r0 = w * 0.5 - h * 0.35;
        SDArt.fit(lb, r0 - l0);
        lb.setPosition((l0 + r0) * 0.5, h * 0.03);
        node.addChild(lb, 4);
        node.lb = lb; node.ic = ic;
        return node;
    }

    /**
     * THANH TIẾN ĐỘ 3 LỚP kit2 (luật studio): rãnh (barTrk) < ruột cc.ProgressTimer TYPE_BAR (fillGreen | fillPink sọc | fillCyan)
     * < viền (barRing — rãnh bỏ lòng, viền kem nằm TRÊN ruột). CẤM scale ruột để chạy %: chỉ đặt cỡ ruột = lỗ rãnh một lần.
     * Tâm (x, y), rộng nội dung w, cao o.h (mặc định 16). Trả { node, setPct(0..100), fill }.
     */
    function kbar(parent, x, y, w, fill, o) {
        o = o || {};
        var h = o.h || 16, node = slNode(parent, o);
        node.setPosition(x, y);
        var tr = hslice(node, 'barTrk', w, { h: h, z: 0 }), rg = hslice(node, 'barRing', w, { h: h, z: 2 });
        var g = SDKit.slice('barTrk'), k = tr.sdK, H = g.hole, c = g.cut;
        var rem = w / k - ((c[0] - g.bx0) + (g.bx1 - c[1]));
        var hx0 = -w * 0.5 + (H[0] - g.bx0) * k, hx1 = -w * 0.5 + (H[2] - g.bx0 + rem - (c[1] - c[0])) * k;
        var hy = ((g.by0 + g.by1) * 0.5 - (H[1] + H[3]) * 0.5) * k, hh = (H[3] - H[1]) * k;
        // o.light (07/12, mockup g5 MISSIONS: rãnh KEM sáng, chữ số đỏ sẫm đọc được — anh: "chữ nâu bị chìm trên nền nâu"): rãnh sáng kit5
        // (trkLight) phủ đúng lòng rãnh nâu, dưới ruột
        var lt = null;
        if (o.light) {
            lt = hslice(node, 'trkLight', hx1 - hx0, { h: hh, z: 0 });
            lt.setPosition((hx0 + hx1) * 0.5, hy);
        }
        var fname = fill === 'pink' ? 'fillPink' : (fill === 'cyan' ? 'fillCyan' : (fill === 'stripe' ? 'fillStripe' : 'fillGreen'));
        var fg = SDKit.slice(fname), fs = SDArt.spriteF(fg.parts.F[0]);
        var pt = new cc.ProgressTimer(fs);
        pt.setType(cc.ProgressTimer.TYPE_BAR);
        pt.setMidpoint(cc.p(0, 0.5));
        pt.setBarChangeRate(cc.p(1, 0));
        var fw = fg.bx1 - fg.bx0, fh = fg.by1 - fg.by0, tuck = 1.5 * k;          // ruột chui dưới viền 1,5 px mỗi mép
        var kx = (hx1 - hx0 + 2 * tuck) / fw, ky = (hh + 2 * tuck) / fh;
        pt.setAnchorPoint((fg.bx0 + fg.bx1) * 0.5 / fg.w, 1 - (fg.by0 + fg.by1) * 0.5 / fg.h);
        pt.setScale(kx, ky);
        pt.setPosition((hx0 + hx1) * 0.5, hy);
        node.addChild(pt, 1);
        var last = -1;
        var setPct = function (p) {
            p = Math.max(0, Math.min(100, p));
            if (Math.abs(p - last) < 0.25) return;
            last = p;
            pt.setPercentage((fg.bx0 + fw * p / 100) / fg.w * 100);           // % nội dung -> % khung (lề trong suốt hai đầu)
        };
        setPct(o.pct || 0);
        node.sdW = w; node.sdH = tr.sdH;
        return { node: node, fill: pt, track: tr, ring: rg, light: lt, setPct: setPct };
    }

    // ------------------------------------------------------------------ thanh 3 lớp (rãnh < ruột ProgressTimer < khung)
    /**
     * Khung `frameKey` rộng w đặt tâm (x, y); rãnh + ruột phủ đúng lỗ khung (GEN.piece[khung].hole, px khung) và chui dưới
     * vành khung 1,5 px mỗi bên. Trả { frame, track, fill, setPct, node }.
     */
    function bar3(parent, trackKey, fillKey, frameKey, x, y, w, z) {
        z = z || 1;
        var node = new cc.Node();
        if (node.setCascadeOpacityEnabled) node.setCascadeOpacityEnabled(true);
        node.setPosition(x, y);
        parent.addChild(node, z);
        var fr = SDArt.sprite(frameKey), fc = contentPx(frameKey), fk = w / fc.w;
        fr.setScale(fk);
        node.addChild(fr, 3);
        var g = SDKit.piece(SDKit.A[frameKey].f), hole = g && g.hole ? g.hole : [g.bx0, g.by0, g.bx1, g.by1];
        var hx = ((hole[0] + hole[2]) * 0.5 - g.w * 0.5) * fk, hy = (g.h * 0.5 - (hole[1] + hole[3]) * 0.5) * fk;
        var hw = (hole[2] - hole[0] + 3) * fk, hh = (hole[3] - hole[1] + 3) * fk;
        var tr = SDArt.sprite(trackKey), tc = contentPx(trackKey);
        tr.setScale(hw / tc.w, hh / tc.h);
        tr.setPosition(hx, hy);
        node.addChild(tr, 1);
        var fd = SDKit.A[fillKey], fsp = SDArt.spriteF(fd.f), fcp = contentPx(fillKey);
        var pt = new cc.ProgressTimer(fsp);
        pt.setType(cc.ProgressTimer.TYPE_BAR);
        pt.setMidpoint(cc.p(0, 0.5));
        pt.setBarChangeRate(cc.p(1, 0));
        pt.setPercentage(100);
        pt.setScale(hw / fcp.w, hh / fcp.h);
        pt.setPosition(hx, hy);
        node.addChild(pt, 2);
        var last = -1;
        return {
            node: node, frame: fr, track: tr, fill: pt, hx: hx, hy: hy, hw: hw, hh: hh,
            setPct: function (p) {
                p = Math.max(0, Math.min(100, p));
                if (Math.abs(p - last) < 0.25) return;
                last = p;
                pt.setPercentage(p);
            }
        };
    }

    // ------------------------------------------------------------------ viên 3 mảnh
    /**
     * Viên `base` ('ui.lives' | 'ui.cur') rộng w (đv), tâm gốc node trả về; thân giữa kéo ngang, hai đầu giữ tỉ lệ.
     * Khoá đầu có `cap` (px khung, SDKit.A): chỉ lấy `cap` cột NGOÀI CÙNG của mảnh đầu (setTextureRect; phần còn lại của mảnh là
     * thân đồng đều) — mảnh L / R cắt đôi viên dài (rãnh XP) rộng hơn cả viên COINS / GEMS: không cắt thì hai đầu tràn ra ngoài
     * bề ngang w, các viên chồng nhau thành một tấm nền chung (anh 03/12).
     */
    function pill3(parent, base, w, z) {
        var node = new cc.Node();
        if (node.setCascadeOpacityEnabled) node.setCascadeOpacityEnabled(true);
        parent.addChild(node, z || 1);
        var L = SDArt.sprite(base + 'L'), M = SDArt.sprite(base + 'M'), R = SDArt.sprite(base + 'R');
        var dl = SDKit.A[base + 'L'], dr = SDKit.A[base + 'R'];
        var gl = SDKit.piece(dl.f), gr = SDKit.piece(dr.f), gm = SDKit.piece(SDKit.A[base + 'M'].f);
        var lW = gl.w, rB = gr.bx1, fl = SDArt.frame(dl.f), fr = SDArt.frame(dr.f);
        if (dl.cap && fl && dl.cap < gl.w) {
            var rl = fl.getRect();
            L.setTextureRect(cc.rect(rl.x, rl.y, dl.cap, rl.height));
            lW = dl.cap;
        }
        if (dr.cap && fr && dr.cap < gr.w) {
            var rr = fr.getRect();
            R.setTextureRect(cc.rect(rr.x + rr.width - dr.cap, rr.y, dr.cap, rr.height));
            rB = gr.bx1 - (gr.w - dr.cap);
        }
        var k = L.sdK, lw = (lW - gl.bx0) * k, rw = rB * k;
        L.setAnchorPoint(gl.bx0 / lW, 0.5);
        M.setAnchorPoint(0, 0.5);
        R.setAnchorPoint(0, 0.5);
        node.addChild(M, 0); node.addChild(L, 1); node.addChild(R, 1);
        // node.sdSetW(w): đổi bề ngang tại chỗ (tâm node giữ nguyên) — viên COINS / GEMS giãn theo độ dài số (anh 07/12)
        node.sdSetW = function (w2) {
            var mw = Math.max(0, w2 - lw - rw), x0 = -w2 * 0.5;
            L.setPosition(x0, 0);
            M.setScale(mw / Math.max(1, gm.w), k); M.setPosition(x0 + lw - 0.3, 0);
            R.setPosition(x0 + lw + mw - 0.6, 0);
            node.sdW = w2;
        };
        node.sdSetW(w);
        node.sdMinW = lw + rw;
        node.sdH = (gl.by1 - gl.by0) * k;
        node.sdParts = [L, M, R]; node.sdBase = base;   // harness: hộp hình thật từng mảnh (viên không tràn / không chồng viên khác)
        return node;
    }

    // ------------------------------------------------------------------ số đếm theo ô chữ số
    /**
     * slots chữ số (+ dấu phẩy nghìn nếu o.comma; o.pad = số chữ số tối thiểu, đệm 0 bên trái), cỡ size, căn align 'l' | 'c' |
     * 'r' quanh (0, 0) của node trả về. Mỗi ô là 1 nhãn; set(n) chỉ đổi ô có chữ số đổi; đổi số chữ số thì xếp lại vị trí.
     * o.cells = số ô tối đa được hiện (khung hẹp): số dài hơn thì rút gọn K (nghìn) / M (triệu), vd 123456 -> 123K.
     * o.maxW = bề ngang tối đa (đv của parent): số dài hơn thì thu cả dãy cho vừa (chỉ thu, quanh gốc node).
     */
    function num(parent, size, slots, align, o) {
        o = o || {};
        var node = new cc.Node(), labs = [], cur = [], adv = size * (o.adv || 0.56), commaAdv = size * 0.3, nShown = -1, i;
        if (node.setCascadeOpacityEnabled) node.setCascadeOpacityEnabled(true);
        var total = slots + (o.comma ? Math.floor((slots - 1) / 3) : 0), pad = o.pad || 1;
        for (i = 0; i < total; i++) {
            var l = SDArt.label('0', size, { edge: o.edge, color: o.color, plain: o.plain, halo: o.halo, owK: o.owK });
            l.setVisible(false);
            node.addChild(l, 1);
            labs.push(l);
            cur.push(-1);
        }
        var digs = [];
        for (i = 0; i < total; i++) digs.push(0);
        parent.addChild(node, o.z || 5);
        var last = -1;
        function set(n) {
            n = Math.max(0, Math.floor(n || 0));
            if (n === last) return;
            last = n;
            // chữ số từ phải sang trái (+ dấu phẩy) vào digs; m = số ô dùng
            var m = 0, d = 0, v = n, suf = -1;
            if (o.cells) {
                var len = String(n).length;
                if (len > o.cells) { suf = len - 3 > o.cells - 1 ? 12 : 11; v = Math.floor(n / (suf === 12 ? 1000000 : 1000)); }
                if (suf >= 0) digs[m++] = suf;
            }
            do {
                if (o.comma && d > 0 && d % 3 === 0) digs[m++] = 10;
                digs[m++] = v % 10;
                v = Math.floor(v / 10);
                d++;
            } while ((v > 0 || d < pad) && m < total);
            if (m !== nShown) {
                nShown = m;
                var wTot = 0, j;
                for (j = 0; j < m; j++) wTot += digs[j] === 10 ? commaAdv : adv;
                var x0 = align === 'l' ? 0 : (align === 'r' ? -wTot : -wTot * 0.5), x = x0;
                for (j = m - 1; j >= 0; j--) {
                    var a = digs[j] === 10 ? commaAdv : adv;
                    labs[j].setPosition(x + a * 0.5, 0);
                    labs[j].setVisible(true);
                    x += a;
                }
                for (j = m; j < total; j++) { labs[j].setVisible(false); cur[j] = -1; }
                node.sdW = wTot;
                if (o.maxW) node.setScale(Math.min(1, o.maxW / Math.max(1, wTot + size * 0.2)));
            }
            for (var k = 0; k < m; k++) {
                if (cur[k] !== digs[k]) { cur[k] = digs[k]; labs[k].setText(DIG[digs[k]]); }
            }
        }
        node.sdSet = set;
        return { n: node, set: set, get: function () { return last; }, width: function () { return node.sdW || 0; } };
    }

    return { Z_POP: Z_POP, btn: btn, hit: hit, route: route, routeBtns: routeBtns, Pop: Pop, bar3: bar3, pill3: pill3, num: num,
             contentPx: contentPx, kface: kface, G8K: G8K, MAROON: MAROON, RAR: RAR, KBTN: KBTN, need: need, hslice: hslice, frame9: frame9,
             panel: panel, titlePlate: titlePlate, faceDy: faceDy, inkAt: inkAt, PLATE_FACE: PLATE_FACE, kbtn: kbtn, closeBtn: closeBtn, plusBtn: plusBtn, tab: tab, row: row,
             pillLabel: pillLabel, rarOf: rarOf, card: card, rarPill: rarPill, pricePill: pricePill, kbar: kbar, fan: fan, CAM_W: CAM_W };
})();
