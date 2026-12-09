// FILE: src/jsGames/HopBox/HBUi.js
/**
 * Khung popup + nút của Chick Carton (mẫu ASUi / SHUi). Popup KHÔNG tự gắn listener chạm: màn đang mở (HBBoard / HBLobby)
 * có MỘT listener và chuyển chạm cho popup trên cùng trước (popup giữ chạm, cảnh dưới không nhận) — tránh bẫy "gỡ listener
 * 2 lần = popup kẹt" và thứ tự ưu tiên listener JSB. Popup luôn nằm TRÊN cùng (z HBUi.Z + thứ tự mở).
 *
 *   var p = new HBUi.Pop(owner, 860, 900, {dim: 170});    // owner: {stage, HH, pops: []}
 *   p.title('LEVEL COMPLETE!'); p.button('green', 560, 0, -300, 'CONTINUE', cb); p.open(); ... p.closeFx(after);
 * Nút: 'green' (viên xanh, chữ trắng viền xanh đậm) / 'orange' / 'grey' / 'blue' (viền chữ theo màu nút) / 'cream' (viên kem,
 * chữ teal) = 9-slice cao o.h (mặc định 150);
 * 'close' = nút X tròn; tên khác = hình ui/<tên> rộng w. o.video: icon máy quay trái chữ (nút xem QC); o.vicon [nhóm, tên]
 * đổi ảnh icon (mặc định badge/badge_video), o.iw = rộng hộp ALPHA icon, o.gap = khe icon - chữ, o.cap = cao chữ hoa (đo mockup),
 * o.fillW = phần bề ngang mặt nút cho cả cụm (mặc định 0,86; quá thì chữ co); o.coin = {w, gap, dy}: xu sau chữ.
 * p.relabel(b, str, o): đổi chữ / icon nút tại chỗ.
 * owner.touch -> HBUi.route(owner, phase, x, y) (toạ độ stage) trả true nếu popup đã nhận.
 */
var HBUi = (function () {
    var Z = 1000;

    /**
     * Đáy vùng dùng được của owner (đơn vị stage): bàn có banner (owner._banner) -> owner.R (dải chừa banner = max(dải kem
     * mockup 141, banner thật, 50 dp theo DPI)); không banner (sảnh, bản đồ) -> 0. Popup / trang co + đặt TRÊN dải này: không phần
     * tử bấm nào nằm trong dải banner (TEST_MAY_V4 #2: nút TRY IT EARLY trang thắng màn 20 bị banner che nửa dưới).
     */
    function bannerBot(owner) { return owner && owner._banner && owner.R > 0 ? owner.R : 0; }

    function Pop(owner, w, h, o) {
        o = o || {};
        this.owner = owner;
        this.w = w; this.h = h;
        this.closable = o.closable !== false;
        this.onClose = o.onClose || null;
        this.onBack = o.onBack || null;
        this.tapAny = null;
        var st = owner.stage, HH = owner.HH;
        this.layer = new cc.Node();
        st.addChild(this.layer, Z + owner.pops.length * 10 + (o.z || 0));
        this.dimA = o.dim === undefined ? 170 : o.dim;
        var dc = o.dimColor || [26, 18, 8];
        this.dim = new cc.LayerColor(cc.color(dc[0], dc[1], dc[2], this.dimA), 1084, HH + 4);
        this.dim.setPosition(-2, -2);
        this.layer.addChild(this.dim, 0);
        this.box = new cc.Node();
        if (this.box.setCascadeOpacityEnabled) this.box.setCascadeOpacityEnabled(true);
        this._dy = o.dy || 0;
        this.fitTo(h + 140, 60);
        if (w > 0 && h > 0) this._span = h + 200;          // khung + ruy băng tiêu đề nhô trên
        this.layer.addChild(this.box, 1);
        if (o.panel !== false && w > 0 && h > 0) {
            this.card = HBArt.nine('ui', 'panel', w, h, 110);
            this.box.addChild(this.card, 0);
        }
        this.buttons = [];
        this._down = null;
        this.closed = false;
    }

    /**
     * Ruy băng xanh đè mép trên khung + chữ tiêu đề: ảnh chữ CONG Codex theo mặt ruy băng (o.tt / o.img title_X -> ttext/X,
     * HBArt.ribbonText; thiếu ảnh thì để trống). Không o.tt / o.img: chữ TTF giữa thân ruy băng - CHỈ còn popup CHEAT (bản cheat,
     * anh cho giữ TTF 23/11).
     */
    Pop.prototype.title = function (str, o) {
        o = o || {};
        var rw = o.w || Math.min(900, this.w * 1.06), rib = HBArt.ui('ribbon', rw), it = HBArt.info('ui', 'ribbon');
        var rh = it ? it.h * rib._sy : 180, y = this.h * 0.5 + (o.dy === undefined ? 10 : o.dy);
        rib.setPosition(0, y);
        this.box.addChild(rib, 5);
        var lb, fc = HBArt.faceOff('ui', 'ribbon', rib);  // chữ giữa MẶT ruy băng (dải xanh giữa, không tính đuôi / lá)
        rib._mk = 'pop.ribbon';
        // chữ CONG Codex vẽ theo mặt ruy băng (ttext/<o.tt>, hoặc theo o.img title_X -> X; luật tiêu đề trên nền cong 23/11)
        var tk = o.tt || (o.img ? String(o.img).replace(/^title_/, '') : null), tt = tk ? HBArt.ribbonText(tk, rib, 'ui', 'ribbon') : null;
        if (tt !== null && tk) {
            this.rib = rib; this.ribLabel = tt || null;
            if (tt) { tt._mk = 'pop.ribbon/t'; this.box.addChild(tt, 6); }
            return tt || rib;
        }
        if (o.img && HBArt.has('ui', o.img)) {          // chữ tiêu đề Codex vẽ (kit popup/title_*), vừa thân ruy băng
            var ti = HBArt.info('ui', o.img), fw = fc.w > 0 ? fc.w : rw * 0.7, fh = fc.h > 0 ? fc.h : rh * 0.5;
            var k = Math.min(fw * (o.iw || 0.86) / ti.w, fh * 0.9 / ti.h);
            lb = HBArt.spriteW('ui', o.img, ti.w * k);
            // ảnh chữ: tâm phần CHỮ (hộp face đo trên ảnh chữ ~ mực) vào tâm mặt ruy băng
            var tf = HBArt.faceOff('ui', o.img, lb);
            lb.setPosition(fc.x - tf.x, y + fc.y - tf.y);
        } else {
            // chữ cao 34 % mặt ruy băng (mockup m_win: chữ hoa 76 / mặt ~ 220), co theo bề ngang mặt
            lb = HBArt.label(str, HBArt.capSize(Math.max(30, (fc.h || rh * 0.5) * 0.34)), { edge: HBArt.GREEN_D, w: (fc.w || rw * 0.62) * 0.9 });
            lb.setPosition(fc.x, y + fc.y);
        }
        lb._mk = 'pop.ribbon/t';
        this.box.addChild(lb, 6);
        this.rib = rib; this.ribLabel = lb;
        return lb;
    };
    Pop.prototype.text = function (str, size, x, y, o) {
        var lb = HBArt.label(str, size, o);
        lb.setPosition(x, y);
        this.box.addChild(lb, 6);
        return lb;
    };
    Pop.prototype.add = function (n, x, y, z) {
        if (x !== undefined) n.setPosition(x, y);
        this.box.addChild(n, z === undefined ? 4 : z);
        return n;
    };
    // dáng gà mẹ CŨ (kit/hen 483 x 501 px nguồn): hộp alpha từng dáng -> giữ đúng chỗ / cỡ đợt 1 khi kit xuất lại lên canvas anim
    var HEN_OLD = { W: 483, H: 501, bb: { idle: [61, 31, 421, 493], hug_tray: [8, 8, 475, 493], wave: [48, 32, 435, 493],
                    worried: [63, 10, 419, 493], cheer: [24, 29, 460, 493], point: [21, 35, 462, 493] } };
    /**
     * Gà mẹ khung anim `name` (neo chân, đổi khung được): w = bề ngang khung CŨ (483 px nguồn) hiển thị, (x, y) = tâm khung cũ ->
     * hộp alpha đặt đúng chỗ đợt 1 (dáng mới không có trong bảng cũ thì lấy hộp dáng idle).
     */
    Pop.prototype.hen = function (name, w, x, y, z) {
        var ks = w / HEN_OLD.W, s = HBArt.actor('hen', name, ks), ob = HEN_OLD.bb[name] || HEN_OLD.bb.idle;
        HBArt.atBBox(s, x + ((ob[0] + ob[2]) / 2 - HEN_OLD.W / 2) * ks, y + (HEN_OLD.H / 2 - (ob[1] + ob[3]) / 2) * ks);
        this.box.addChild(s, z === undefined ? 4 : z);
        return s;
    };
    Pop.prototype.art = function (g, name, w, x, y, z) {
        var n = HBArt.spriteW(g, name, w);
        n.setPosition(x, y);
        this.box.addChild(n, z === undefined ? 4 : z);
        return n;
    };

    // viền chữ trắng + viền máy quay QC theo màu nút (popup/ad_cam_<màu>); nút xanh dương 'blue' (Codex 26/11 từ btn_pill_green,
    // nút GET heo đất - anh 26/11 "nút get nên là màu khác"): viền navy = màu viền máy quay ad_cam_blue đo trên ảnh (1, 38, 102)
    var BTN_EDGE = { green: null, orange: [150, 62, 8], grey: [70, 70, 74], blue: [1, 38, 102] };
    /** Nút: xem đầu file. Trả b {node, x, y, w, h, cb, on}. */
    Pop.prototype.button = function (kind, w, x, y, str, cb, o) {
        o = o || {};
        if (kind === 'blue' && !HBArt.has('ui', 'btn_blue')) kind = 'green';      // ảnh chưa có (gói art cũ) -> nút xanh lá
        var n, h, pill = kind === 'green' || kind === 'cream' || kind === 'blue', art = kind;
        if (kind === 'orange' || kind === 'grey') pill = true;
        if (pill) {
            h = o.h || 150; art = kind === 'cream' ? 'btn_cream' : 'btn_' + kind;
            if (o.fit) {                // khớp hộp alpha + cỡ góc đo trên mockup
                n = HBArt.atBox(HBArt.nineBox('ui', art, o.fit[0], o.fit[1], o.fit[2], h * 0.45), 0, 0);
                w = n._cw; h = n._ch;
            } else n = HBArt.nine('ui', art, w, h, h * 0.45);
        }
        else if (kind === 'close') { art = 'btn_close'; n = HBArt.ui('btn_close', w); h = w; }
        else { n = HBArt.ui(kind, w); var it = HBArt.info('ui', kind); h = it ? it.h * n._sy : w; }
        var holder = new cc.Node();
        holder.setPosition(x, y);
        holder.addChild(n, 0);
        holder._sx = holder._sy = 1;
        this.box.addChild(holder, 7);
        var mk = o.mk || ('btn' + this.buttons.length + '.' + (str || kind));
        n._mk = mk;
        var b = { node: holder, x: x, y: y, w: w, h: h, cb: cb, on: true, sound: o.sound === undefined ? 'button' : o.sound };
        b._f = { kind: kind, art: art, bg: n, mk: mk, o: o };
        if (str) btnFace(b, str, o);
        this.buttons.push(b);
        return b;
    };
    /**
     * Mặt chữ nút b: chữ (+ icon video trái, + xu phải nếu o.coin) thành MỘT khối, tâm khối = tâm MẶT nút (bỏ gờ dưới); cỡ theo
     * mockup m_win: chữ hoa trắng = 33,6 % cao ảnh nút (CLAIM 73 / 217), chữ teal nút kem = 30,2 % (CONTINUE 49 / 162); dài quá
     * thì co theo mặt. o.coin = {w: rộng hộp alpha xu, gap: khe chữ - xu} (nút "GET +200 [xu]" heo đất, anh 26/11).
     */
    function btnFace(b, str, o) {
        var F = b._f, kind = F.kind, art = F.art, n = F.bg, holder = b.node, w = b.w, h = b.h, mk = F.mk, j;
        if (F.parts) for (j = 0; j < F.parts.length; j++) F.parts[j].removeFromParent(true);
        F.parts = [];
        var cream = kind === 'cream', fc = HBArt.faceOff('ui', art, n), fw = fc.w > 0 ? fc.w : w - 60;
        fc.x += n.getPositionX(); fc.y += n.getPositionY();
        var lo = cream ? { plain: true, color: HBArt.TEAL } : { edge: BTN_EDGE[kind] || HBArt.GREEN_D };
        // icon QC: máy quay TRẮNG ĐẶC viền theo màu viền chữ nút (popup/ad_cam_<màu>, Codex 23/11 theo m_win / m_gift - CAN_THEM
        // Y; xanh dương 26/11), dùng chung mọi nút QC; thiếu ảnh thì máy quay xanh lá / o.vicon / huy hiệu cũ
        var cam = 'ad_cam_' + kind;
        if (!HBArt.has('popup', cam)) cam = 'ad_cam_green';
        var vg = HBArt.has('popup', cam) ? ['popup', cam] : (o.vicon && HBArt.has(o.vicon[0], o.vicon[1]) ? o.vicon : ['badge', 'badge_video']);
        var vi = o.video ? HBArt.info(vg[0], vg[1]) : null, vb = vi && vi.bbox ? vi.bbox : [0, 0, 1, 1];
        var capPx = o.cap || h * (cream ? 0.302 : 0.336);
        // o.iw = rộng hộp alpha icon (mockup) -> rộng ảnh (gồm lề trong suốt); mặc định: máy quay rộng alpha 1,45 x chữ hoa
        // (m_gift Claim), huy hiệu cũ 0,42 cao nút
        var iaw = o.iw || (vg[0] === 'popup' ? capPx * 1.45 : 0);
        var iw = o.video ? (iaw && vi ? iaw * vi.w / Math.max(1, vb[2] - vb[0]) : h * 0.42) : 0;
        var gap = o.video ? (o.gap !== undefined ? o.gap : h * 0.08) : 0;
        // xu sau số: rộng hộp alpha o.coin.w (ảnh ui/coin = popup/coin_big, lề trong suốt theo bbox)
        var ci = o.coin && HBArt.has('ui', 'coin') ? HBArt.info('ui', 'coin') : null, cbb = ci && ci.bbox ? ci.bbox : [0, 0, 1, 1];
        var cw = ci ? o.coin.w * ci.w / Math.max(1, cbb[2] - cbb[0]) : 0, cgap = ci ? (o.coin.gap || 0) : 0, caw = ci ? o.coin.w : 0;
        lo.w = fw * (o.fillW || 0.86) - iw - gap - caw - cgap;   // o.fillW: phần mặt nút cho cả cụm icon + chữ + xu
        lo.mk = mk + '/t';
        var size = o.fixed ? o.size : HBArt.capSize(capPx, cream);   // cỡ theo mockup
        var lb = HBArt.label(str, size, lo), tw = Math.min(lb.inkW() * lb._sx, lo.w);   // bề ngang MỰC chữ
        // icon góp bề ngang bằng phần MỰC (hộp alpha), không theo khung ảnh có lề trong suốt
        var vw = vi ? iw * (vb[2] - vb[0]) / vi.w : iw, ox = vi ? iw * ((vb[0] + vb[2]) / 2 / vi.w - 0.5) : 0;
        var oy = vi && vg[0] === 'popup' ? iw * vi.h / vi.w * (0.5 - (vb[1] + vb[3]) / 2 / vi.h) : 0;   // tâm alpha icon lệch tâm ảnh
        var x0 = fc.x - (vw + gap + tw + cgap + caw) * 0.5;
        lb.setPosition(x0 + vw + gap + tw * 0.5, fc.y + (o.ty || 0));
        holder.addChild(lb, 2);
        holder.label = lb;
        F.parts.push(lb);
        if (o.video) {
            var ic = HBArt.spriteW(vg[0], vg[1], iw);
            ic.setPosition(x0 + vw * 0.5 - ox, fc.y - oy);
            ic._mk = mk + '/t';
            holder.addChild(ic, 2);
            F.parts.push(ic);
        }
        if (ci) {
            var co = HBArt.spriteW('ui', 'coin', cw);
            HBArt.atBBox(co, x0 + vw + gap + tw + cgap + caw * 0.5, fc.y + (o.coin.dy || 0), 'ui', 'coin');
            co._mk = mk + '/t';
            holder.addChild(co, 2);
            holder.coin = co;
            F.parts.push(co);
        }
    }
    /** Đổi mặt chữ nút (chữ / icon QC / xu) tại chỗ - giữ nền nút, vùng chạm. o mặc định = o lúc dựng. */
    Pop.prototype.relabel = function (b, str, o) {
        if (!b || !b._f) return;
        btnFace(b, str, o || b._f.o);
    };
    /** Nút X góc phải trên khung. */
    Pop.prototype.closeBtn = function (cb) {
        var self = this;
        return this.button('close', 110, this.w * 0.5 - 30, this.h * 0.5 - 20, '', cb || function () { self.closeFx(); });
    };
    /** Chạm bất kỳ đâu (popup kiểu "Tap to Continue"). */
    Pop.prototype.tapAnywhere = function (cb) { this.tapAny = cb; };

    Pop.prototype.open = function (noFx) {
        this.clearBanner();
        this.owner.pops.push(this);
        this.dim.setOpacity(0);
        this.dim.runAction(cc.fadeTo(0.2, this.dimA));
        if (!noFx) {
            this.box.setScale(this.fit * 0.6);
            this.box.setOpacity(0);
            this.box.runAction(cc.spawn(cc.fadeIn(0.14), cc.scaleTo(0.34, this.fit).easing(cc.easeBackOut())));
            // nội dung hiện so le (luật "popup phải wow"): con của box (trừ khung) nảy lần lượt.
            // anh 24/11 (bảng streak): "1 số UI để bé sẵn, chờ 1 lúc mới thấy scale ra rất xấu" -> món chờ lượt ẨN tới lượt mình (không
            // đứng nhỏ sẵn); món đã có hoạt cảnh riêng (thở / nảy / punch) thì không so le (2 scaleTo chồng nhau giật)
            var ch = this.box.getChildren(), i, k = 0, step = Math.min(0.05, 0.5 / Math.max(1, ch.length));   // cả khối <= 0,5 s
            for (i = 0; i < ch.length; i++) {
                if (ch[i] === this.card || ch[i] === this.rib) continue;
                if (ch[i]._noStagger) continue;
                if (ch[i].getNumberOfRunningActions && ch[i].getNumberOfRunningActions() > 0) continue;
                var c = ch[i], sx = c.getScaleX(), sy = c.getScaleY(), vis = c.isVisible();
                c.setScale(sx * 0.5, sy * 0.5);
                if (vis) c.setVisible(false);
                c.runAction(cc.sequence(cc.delayTime(0.12 + step * (k++)), cc.callFunc(function (n) { return function () {
                    if (n._revShow) n.setVisible(true); }; }(c)), cc.scaleTo(0.22, sx, sy).easing(cc.easeBackOut())));
                c._revShow = vis;
            }
        }
        HBSound.play('popup');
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
    /**
     * Đóng có hoạt cảnh rồi close() + after(). Đang rút thì popup không nhận chạm; màn chủ có owner.earlyTouch (bàn chơi) thì
     * chạm MỚI lúc đang rút cho rút xong ngay (finish) và chạm đó về màn chủ - kéo khay liền sau khi chạm đóng (lỗi đợt 3).
     */
    Pop.prototype.closeFx = function (after) {
        if (this.closed || this._closing) return;
        this._closing = true;
        this._after = after || null;
        var self = this;
        this.box.stopAllActions();
        this.box.runAction(cc.spawn(cc.scaleTo(0.18, 0.6 * this.fit).easing(cc.easeBackIn()), cc.fadeOut(0.18)));
        this.dim.runAction(cc.fadeOut(0.2));
        this.layer.runAction(cc.sequence(cc.delayTime(0.21), cc.callFunc(function () { self.finish(false); })));
    };
    /** Rút xong: close() + after (một lần). early = gọi ngoài hoạt cảnh (chạm mới lúc đang rút) -> dừng hoạt cảnh trước. */
    Pop.prototype.finish = function (early) {
        if (this.closed) return;
        var a = this._after;
        this._after = null;
        if (early) this.layer.stopAllActions();
        this.close();
        if (a) a();
    };
    Pop.prototype._hit = function (x, y) {
        var lx = (x - this.box.getPositionX()) / this.fit, ly = (y - this.box.getPositionY()) / this.fit;
        for (var i = this.buttons.length - 1; i >= 0; i--) {
            var b = this.buttons[i];
            if (!b.on || (b.node.isVisible && !b.node.isVisible())) continue;
            if (Math.abs(lx - b.x) <= b.w * 0.5 + 10 && Math.abs(ly - b.y) <= b.h * 0.5 + 10) return b;
        }
        return null;
    };
    /** Co box cao `span` (đơn vị box) cho vừa màn chừa `pad`, tâm HH / 2 (+ o.dy) - bố cục mockup. */
    Pop.prototype.fitTo = function (span, pad) {
        var HH = this.owner.HH;
        this._span = span;
        this.fit = Math.min(1, (HH - (pad || 0)) / Math.max(1, span));
        this.box.setScale(this.fit);
        this.box.setPosition(540, HH * 0.5 + (this._dy || 0));
        return this.fit;
    };
    /**
     * Bàn có banner (bannerBot > 0): đáy phần tử BẤM thấp nhất (nút đang hiện + this._lo = đáy đơn vị box của nút dựng SAU open,
     * vd TRY IT EARLY / LEVEL N+1) phải cao hơn dải banner 8 px -> dời box lên vừa đủ; đỉnh box (this._span / 2) mà tràn màn thì
     * co lại cho vừa [dải banner, HH - 6]. Không đụng thì giữ nguyên bố cục mockup (TEST_MAY_V4 #2).
     */
    Pop.prototype.clearBanner = function () {
        var bot = bannerBot(this.owner), i, b, lo = this._lo === undefined ? 1e9 : this._lo;
        if (!bot) return;
        for (i = 0; i < this.buttons.length; i++) {
            b = this.buttons[i];
            if (!b || !b.node || (b.node.isVisible && !b.node.isVisible())) continue;
            lo = Math.min(lo, b.y - (b.h || 0) / 2);
        }
        if (lo > 1e8) return;
        var HH = this.owner.HH, y0 = this.box.getPositionY(), f = this.fit, want = bot + 8;
        if (y0 + lo * f >= want) return;
        var top = (this._span || 0) / 2;
        if (top > 0 && want - lo * f + top * f > HH - 6) f = Math.min(f, (HH - 6 - want) / (top - lo));
        this._shift = [y0, this.fit, want - lo * f, f];    // [tâm cũ, tỉ lệ cũ, tâm mới, tỉ lệ mới] - harness / do_lech đối chiếu mockup
        this.fit = f;
        this.box.setScale(f);
        this.box.setPosition(540, want - lo * f);
    };
    /** Toạ độ stage của điểm (x, y) trong box. */
    Pop.prototype.toStage = function (x, y) {
        return { x: this.box.getPositionX() + x * this.fit, y: this.box.getPositionY() + y * this.fit };
    };
    Pop.prototype.btnPos = function (b) { return this.toStage(b.x, b.y); };
    Pop.prototype.touch = function (phase, x, y) {
        if (this.closed || this._closing) return true;
        if (phase === 'began') {
            this._got = true;
            this._down = this._hit(x, y);
            if (this._down) this._down.node.runAction(cc.scaleTo(0.06, 0.93));
            return true;
        }
        if (phase === 'ended') {
            // chạm bắt đầu TRƯỚC khi popup mở (đang kéo khay thì popup bật lên): nhả tay không bấm / không đóng popup chưa kịp thấy
            if (!this._got) return true;
            this._got = false;
            var d = this._down;
            this._down = null;
            if (!d) {
                if (this.tapAny) { var f = this.tapAny; this.tapAny = null; HBSound.play('button'); f(); }
                return true;
            }
            d.node.runAction(cc.scaleTo(0.1, 1).easing(cc.easeBackOut()));
            if (this._hit(x, y) === d && d.on) {
                if (d.sound) HBSound.play(d.sound);
                if (d.cb) d.cb(d);
            }
        }
        return true;
    };

    function route(owner, phase, x, y) {
        var ps = owner.pops;
        if (!ps.length) return false;
        var p = ps[ps.length - 1];
        if (phase === 'began' && owner.earlyTouch && p._closing && !p.closed) {
            p.finish(true);
            if (!ps.length) { owner._early = true; return false; }     // hết popup: chạm này về màn chủ (owner._early: không bấm nút)
            return true;                                              // popup kế trong luồng vừa mở: nuốt, không bấm nhầm nút của nó
        }
        p.touch(phase, x, y);
        return true;
    }
    function back(owner) {
        var ps = owner.pops;
        if (!ps.length) return false;
        var p = ps[ps.length - 1];
        if (p._closing || p.closed) return true;
        if (p.onBack) p.onBack();
        else if (p.tapAny) { var f = p.tapAny; p.tapAny = null; f(); }
        else if (p.closable) p.closeFx();
        return true;
    }
    function hitList(list, x, y) {
        for (var i = list.length - 1; i >= 0; i--) {
            var b = list[i];
            if (!b.on || (b.node && b.node.isVisible && !b.node.isVisible())) continue;
            if (Math.abs(x - b.x) <= b.w * 0.5 && Math.abs(y - b.y) <= b.h * 0.5) return b;
        }
        return null;
    }
    /** Dòng chữ nổi giữa màn (toast) trên khung kem (ui/toast), tự tắt sau dur (0 = giữ, trả node để tự gỡ). */
    function toast(owner, str, y, dur, z) {
        // TEST_MAY_V6 ⚪7: câu dài ("This one looks simple... until it doesn't.") lấp 671 / 710 px mặt dải -> chữ tối đa 740, lề >= 80
        var n = new cc.Node(), lb = HBArt.label(str, 58, { plain: true, color: HBArt.TEAL, w: 740 });
        var bw = Math.min(900, lb.textW() * lb._sx + 160), bg = HBArt.nine('ui', 'toast', bw, 130, 50);
        n.addChild(bg, 0);
        n.addChild(lb, 1);
        n.setPosition(540, y);
        n._sx = n._sy = 1;
        owner.stage.addChild(n, z || 900);
        HBFx.popIn(n, 0, 0.5, 1);
        if (dur) n.runAction(cc.sequence(cc.delayTime(dur), cc.fadeOut(0.25), cc.removeSelf(true)));
        return n;
    }

    return { Z: Z, Pop: Pop, bannerBot: bannerBot, HEN_OLD: HEN_OLD, route: route, back: back, hitList: hitList, toast: toast };
})();
