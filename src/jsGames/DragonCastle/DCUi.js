// FILE: src/jsGames/DragonCastle/DCUi.js
/**
 * DCUi — nut va lop phu dung chung (tam dung, GAME OVER, tieu de, phim): nut = nut tron vien vang (ui_btn_*) + chu,
 * lop phu nuot cham. Moi lop phu MOT listener cham, thu nut theo khung chu nhat; nut bam co hieu ung lun + tieng.
 */
var DCUi = (function () {
    /**
     * Nut tron vien vang (ui_btn_*: play / home / retry / settings / close ...) duong kinh d + chu ben duoi (o.side =
     * 'left': chu ben trai, cho nut nho goc man). Ruy bang chi dung lam bang ten (the STAGE, ban do), khong lam nut.
     * o = { size, color, side, pulse }. Nut co .setText(s) va .setDim(on) (lam mo bieu tuong, vd tat tieng).
     */
    function roundButton(frame, d, text, cb, o) {
        o = o || {};
        var n = new cc.Node();
        n.setCascadeOpacityEnabled(true);
        var ic = DCArt.sprite(frame);
        var fs = ic.getContentSize();
        ic._k = d / Math.max(fs.width, fs.height);
        ic.setScale(ic._k);
        n.addChild(ic, 0);
        var lb = null;
        if (text) {
            lb = DCArt.label(text, o.size || 17, { color: o.color || [255, 240, 200], ax: o.side === 'left' ? 1 : 0.5 });
            if (o.side === 'left') lb.setPosition(-d / 2 - 8, 0);
            else lb.setPosition(0, -d / 2 - (o.size || 17) * 0.75 - 2);
            n.addChild(lb, 1);
        }
        // vung cham: ca bieu tuong + chu (chu ben trai thi rong sang trai)
        var lw = lb ? lb.textWidth() + 12 : 0;
        n._w = o.side === 'left' ? (d + lw) * 2 : Math.max(d + 16, lw);
        n._h = o.side === 'left' ? d + 16 : d + 16 + (lb ? (o.size || 17) * 2 : 0);
        n._cb = cb; n._icon = ic; n._label = lb;
        n.setEnabled = function (on) { this._off = !on; this.setOpacity(on ? 255 : 120); };
        n.setText = function (s2) { if (this._label) this._label.setString(s2); };
        n.setDim = function (on) { this._icon.setOpacity(on ? 120 : 255); };
        return n;
    }

    /**
     * Nut xem video (kieu A anh chon 30/10): vien thuoc xanh vien vang, ben trai bieu tuong phim + the AD, ben phai o tron
     * dat icon thuong `badge` (frame atlas, mang frame = nhieu icon, null = o trong). Ghep 3 manh dc_vbtn (DCUi.VBTN): than giua keo ngang cho vua
     * chu `lines` (mang dong, moi dong mot nhan) - chu khong de len bieu tuong / o tron (anh che 30/10 "text de"). o = {
     * h (cao, mac dinh VBTN.H), size (co chu, mac dinh VBTN.FONT) }. ._w / ._h = vung cham = ca nut; ._label = dong dau.
     */
    function videoButton(lines, badge, cb, o) {
        o = o || {};
        var V = DCUi.VBTN, h = o.h || V.H, size = o.size || V.FONT, k = h / V.PX;
        var n = new cc.Node();
        n.setCascadeOpacityEnabled(true);
        var labs = [], tw = 0, i;
        for (i = 0; i < lines.length; i++) {
            var lb = DCArt.label(lines[i], size, { color: [255, 255, 255], stroke: [20, 16, 28] });
            labs.push(lb);
            tw = Math.max(tw, lb.textWidth());
        }
        // vung chu (px atlas): tu V.TEXT_L trong manh trai toi V.TEXT_R trong manh phai, than giua bu phan thieu
        var need = tw / k + 2 * V.TEXT_PAD;
        var mid = Math.max(V.M_MIN, need - (V.L - V.TEXT_L) - V.TEXT_R);
        var wpx = V.L + mid + V.R, w = wpx * k;
        var parts = [['ui_vbtn_l', 0, V.L], ['ui_vbtn_m', V.L, mid], ['ui_vbtn_r', V.L + mid, V.R]];
        for (i = 0; i < parts.length; i++) {
            var sp = DCArt.sprite(parts[i][0]), fs = sp.getContentSize();
            sp.setAnchorPoint(0, 0.5);
            // chong 0,5 px cho khoi ho chi giua hai manh khi scale le
            sp.setScaleX((parts[i][2] + 0.5) * k / fs.width);
            sp.setScaleY(k);
            sp.setPosition(-w / 2 + parts[i][1] * k, 0);
            n.addChild(sp, 0);
        }
        var cx = -w / 2 + (V.TEXT_L + (V.L + mid + V.TEXT_R - V.TEXT_L) / 2) * k, lh = size * V.LINE;
        for (i = 0; i < labs.length; i++) {
            labs[i].setPosition(cx, (V.TEXT_CY + ((labs.length - 1) / 2 - i) * lh / k) * k);
            n.addChild(labs[i], 2);
        }
        // nhieu icon (KEEP mat nhieu mon): xep chung trong o tron theo DCUi.VBTN_BADGES (co + vi tri x cao nut), mon dau tren cung
        var bl = badge ? [].concat(badge) : [], lay = DCUi.VBTN_BADGES[Math.min(bl.length, DCUi.VBTN_BADGES.length - 1)];
        for (i = 0; i < bl.length && lay && i < lay.at.length; i++) {
            var bd = DCArt.sprite(bl[i]), bs = bd.getContentSize();
            bd.setScale(lay.size * h / Math.max(bs.width, bs.height));
            bd.setPosition(-w / 2 + (V.L + mid + V.SLOT_X) * k + lay.at[i][0] * h, V.SLOT_Y * k + lay.at[i][1] * h);
            n.addChild(bd, 1 + bl.length - i);
        }
        n._w = w; n._h = h; n._cb = cb; n._label = labs[0]; n._lines = labs;
        n.setEnabled = function (on) { this._off = !on; this.setOpacity(on ? 255 : 120); };
        return n;
    }

    /** Chu dai qua `maxW` thi thu nho cho vua (giu co goc o _k0 de doi chu sau con tinh lai). */
    function fit(lb, maxW) {
        if (lb._k0 === undefined) lb._k0 = lb.getScale();
        var tw = lb.textWidth();
        if (tw > maxW) lb.setScale(lb.getScale() * maxW / tw);
    }

    /** Manh anh rieng `file` cat theo vung (x, y tu tren-trai, w, h px anh), neo duoi-trai. */
    function piece(file, x, y, w, h) {
        var sp = DCArt.image(file);
        sp.setTextureRect(cc.rect(x, y, w, h));
        sp.setAnchorPoint(0, 0);
        return sp;
    }

    /**
     * Khung ghep tu tam sat cua bo UI ZPS (DCUi.PLATE: khung ui_panel_hud trong atlas dc_ui.webp, cung to voi nut tron / ruy
     * bang nen cung net pixel 16-bit). Moi chieu chia doan [tu, toi, keo]: doan giu (goc, dinh tan giua canh) hien x k
     * don vi, doan keo chia phan con lai theo do dai anh. Sprite cat setTextureRect, KHONG dung Scale9Sprite (setColor /
     * setOpacity cua no khong tin duoc tren JSB, run.js cung khong gia lap). Neo giua; hop nho thi tu thu k.
     */
    function nine(w, h, k, P) {
        P = P || DCUi.PLATE;
        var n = new cc.Node();
        n.setCascadeOpacityEnabled(true);
        function fixed(segs) {
            var t = 0;
            for (var i = 0; i < segs.length; i++) if (!segs[i][2]) t += segs[i][1] - segs[i][0];
            return t;
        }
        k = Math.min(k || P.k, (w - 2) / fixed(P.cols), (h - 2) / fixed(P.rows));
        function lay(segs, total) {
            var st = 0, i, out = [], d = 0;
            for (i = 0; i < segs.length; i++) if (segs[i][2]) st += segs[i][1] - segs[i][0];
            var rest = total - fixed(segs) * k;
            for (i = 0; i < segs.length; i++) {
                var len = segs[i][1] - segs[i][0], dl = segs[i][2] ? rest * len / st : len * k;
                out.push([d, dl]);
                d += dl;
            }
            return out;
        }
        var dc = lay(P.cols, w), dr = lay(P.rows, h);
        for (var i = 0; i < P.cols.length; i++) {
            for (var j = 0; j < P.rows.length; j++) {
                var sw = P.cols[i][1] - P.cols[i][0], sh = P.rows[j][1] - P.rows[j][0];
                var sp = piece(P.file, P.ox + P.cols[i][0], P.oy + P.rows[j][0], sw, sh);
                // chong 0,5 don vi cho khoi ho chi giua hai manh khi scale le
                sp.setScaleX((dc[i][1] + 0.5) / sw);
                sp.setScaleY((dr[j][1] + 0.5) / sh);
                sp.setPosition(-w / 2 + dc[i][0], h / 2 - dr[j][0] - dr[j][1]);
                n.addChild(sp);
            }
        }
        return n;
    }

    /** Ruy bang do (ui_panel_ribbon) rong rw, giu ti le, chu `text` nam giua dai do mat truoc (+0,17 cao). Tra ve node, ._h = cao. */
    function ribbon(text, rw, size) {
        var n = new cc.Node();
        n.setCascadeOpacityEnabled(true);
        var rib = DCArt.sprite('ui_panel_ribbon'), rs = rib.getContentSize(), k = rw / rs.width;
        rib.setScale(k);
        n.addChild(rib, 0);
        var t = DCArt.label(text, size, { color: [255, 240, 200], stroke: [90, 10, 20] });
        t.setPosition(0, rs.height * k * 0.17);
        fit(t, rw * 0.6);
        n.addChild(t, 1);
        n._h = rs.height * k;
        n._label = t;
        return n;
    }

    /** Nut tron (anh ui_btn_*) cao d. */
    function iconButton(frame, d, cb) {
        var s = DCArt.sprite(frame);
        var fs = s.getContentSize();
        s.setScale(d / Math.max(fs.width, fs.height));
        // vung cham rong hon hinh 18 px (nut nho o goc man)
        s._w = d + 18; s._h = d + 18; s._cb = cb;
        return s;
    }

    /**
     * Popup chung (PAUSED / SETTINGS / GAME OVER): man toi + tieu de + dong phu (tuy chon) + MOT hang nut CUNG co
     * (POP.BTN), chu duoi nut cung co (POP.FONT), tam nut cach deu nhau, ca khoi can giua man theo chieu doc. Anh che 30/10
     * "popup nam choi voi, kich thuoc ko deu": truoc moi bang tu dat (nut 58..84, chu 16..24, BACK le mot hang duoi).
     * Ca khoi nam tren tam sat ZPS (DCUi.nine) voi ruy bang do mang tieu de vat qua mep tren (30/10: truoc chu + nut noi
     * tren man toi, "choi voi"; khung codex kieu A thu cung ngay bi che lech style, da bo).
     * o = { title, sub, alpha, z, buttons: [{ frame, text, cb, color, hint, dim, video, badge }] }. Tra ve lop phu: .close(),
     * .btns[i] (nut theo thu tu), .setTitle(s).
     */
    function popup(parent, W, H, o) {
        var P = DCUi.POP;
        var ov = new Overlay(W, H, o.alpha === undefined ? P.ALPHA : o.alpha);
        parent.addChild(ov, o.z || 0);
        ov.close = function () { if (ov.getParent()) ov.removeFromParent(true); if (o.onClose) o.onClose(); };
        var bs = o.buttons || [], n = bs.length, i;
        var labs = [], wmax = P.BTN, ws = [], row = 0, vid = false;
        for (i = 0; i < n; i++) {
            // video: [dong chu] -> nut xem video (videoButton, icon thuong bs[i].badge) thay nut tron + chu duoi
            var b = bs[i].video ? videoButton(bs[i].video, bs[i].badge, bs[i].cb, { h: P.VBTN_H })
                : roundButton(bs[i].frame, P.BTN, bs[i].text, bs[i].cb, { size: P.FONT, color: bs[i].color });
            labs.push(b);
            if (bs[i].video) vid = true;
            else if (b._label) wmax = Math.max(wmax, b._label.textWidth());
            ws.push(bs[i].video ? b._w : Math.max(P.BTN, b._label ? b._label.textWidth() : 0));
            row += ws[i] + (i ? P.VGAP : 0);
        }
        // khoang tam nut: du cho chu dai nhat + le, khong hep hon POP.STEP; man hep thi ep lai vua bang toi da 0,94 W.
        // Hang co nut video (rong hon han nut tron): xep sat theo be rong tung nut, cach nhau VGAP.
        // iOS ngang: bang khong lan vao le tai tho / goc bo (DCUi.safeX, Android = 0 -> Wi = W)
        var Wi = W - 2 * DCUi.safeX();
        var step = Math.max(P.STEP, wmax + 26);
        if (n > 1 && step * (n - 1) + wmax + 2 * P.PAD_X > Wi * 0.94) step = (Wi * 0.94 - 2 * P.PAD_X - wmax) / (n - 1);
        var hasHint = false;
        for (i = 0; i < n; i++) if (bs[i].hint) hasHint = true;
        // bang: rong du hang nut + le hai ben, khong hep hon ruy bang; cao = phan ruy bang trong bang + dong phu + hang nut
        var bw = Math.min(Wi * 0.94, Math.max(P.BOARD_MIN, (vid ? row : (n - 1) * step + wmax) + 2 * P.PAD_X));
        var rib = ribbon(o.title, Math.min(bw * 0.8, P.RIB_W), P.TITLE), rh = rib._h;
        var sH = o.sub ? P.SUB * 1.3 + P.SUB_GAP : 0, bH = P.BTN + P.FONT * 1.6 + (hasHint ? P.HINT * 1.6 : 0);
        var inTop = rh * (1 - P.RIB_OUT);
        var bh = inTop + P.TITLE_GAP + sH + bH + P.PAD_BOT;
        var top = H * P.CY + bh / 2;
        var board = nine(bw, bh);
        board.setPosition(W / 2, H * P.CY);
        ov.addChild(board, 0);
        // ruy bang lo P.RIB_OUT chieu cao cua no ra tren mep bang
        rib.setPosition(W / 2, top + rh * P.RIB_OUT - rh / 2);
        ov.addChild(rib, 2);
        ov._title = rib._label;
        ov.setTitle = function (s) { rib._label.setString(s); };
        var y = top - inTop - P.TITLE_GAP;
        if (o.sub) {
            var s = DCArt.label(o.sub, P.SUB, { color: [255, 255, 255] });
            s.setPosition(W / 2, y - P.SUB * 0.65);
            ov.addChild(s, 1);
            y -= sH;
        }
        var by = y - P.BTN / 2, vx = W / 2 - row / 2;
        ov.btns = [];
        for (i = 0; i < n; i++) {
            var bx = vid ? vx + ws[i] / 2 : W / 2 + (i - (n - 1) / 2) * step;
            vx += ws[i] + P.VGAP;
            if (bs[i].dim) labs[i].setDim(true);
            // nut video khong co chu duoi: tam nut dat giua khoi (nut tron + chu) cua nut ben canh
            ov.btns.push(ov.add(labs[i], bx, bs[i].video ? by - P.FONT * P.VBTN_DY : by));
            if (bs[i].hint) {
                var h = DCArt.label(bs[i].hint, P.HINT, { color: [215, 215, 228] });
                h.setPosition(bx, by - P.BTN / 2 - P.FONT * 1.55 - P.HINT * 0.6);
                ov.addChild(h, 1);
            }
        }
        return ov;
    }

    /**
     * Bang SETTINGS (banh rang o man tieu de + nut SETTINGS trong tam dung): MUSIC / SOUND bat tat rieng (ghi ON / OFF,
     * icon mo khi tat), CHEAT chi goi test (DCCheat.on), BACK dong bang - ca 4 cung mot hang, cung co (popup). o = {
     * onCheat(), onClose() }. Tra ve lop phu (co .close()). Anh che banh rang cu "khong hoat dong" (29/10).
     */
    function settings(parent, W, H, o) {
        o = o || {};
        var p = DCSave.get(), cheat = o.onCheat && DCCheat.on(), ov = null;
        var toggle = function (key, frame, name) {
            var idx = key === 'music' ? 0 : 1;
            return { frame: frame, text: name + (p[key] ? ' ON' : ' OFF'), dim: !p[key], cb: function () {
                var q = DCSave.get(), b = ov.btns[idx];
                q[key] = !q[key];
                DCSave.flush();
                b.setText(name + (q[key] ? ' ON' : ' OFF'));
                b.setDim(!q[key]);
                DCSound.applySettings();
            } };
        };
        var bs = [toggle('music', 'ui_btn_music', 'MUSIC'), toggle('sfx', 'ui_btn_sound', 'SOUND')];
        if (cheat) bs.push({ frame: 'ui_btn_cheat', text: 'CHEAT', color: [255, 200, 120], cb: function () { o.onCheat(ov); } });
        bs.push({ frame: 'ui_btn_back', text: 'BACK', cb: function () { ov.close(); } });
        // man toi cung do voi PAUSED (POP.ALPHA): bang tam dung an di khi SETTINGS mo nen truoc 238 thanh gan den (anh che 30/10)
        ov = popup(parent, W, H, { title: 'SETTINGS', z: 45, buttons: bs, onClose: o.onClose });
        return ov;
    }

    /** Lop phu: man toi alpha + cac nut; tra ve node co .add(btn, x, y). */
    var Overlay = cc.Node.extend({
        ctor: function (W, H, alpha) {
            this._super();
            this._btns = [];
            if (alpha > 0) {
                var veil = new cc.LayerColor(cc.color(8, 6, 16, alpha), W, H);
                this.addChild(veil, -1);
            }
            var self = this;
            this._tl = cc.EventListener.create({
                event: cc.EventListener.TOUCH_ONE_BY_ONE,
                swallowTouches: true,
                onTouchBegan: function (t) { DCTouchPin.hold(t); return self._down(t.getLocation()); },
                onTouchEnded: function (t) { self._up(t.getLocation()); }
            });
            cc.eventManager.addListener(this._tl, this);
        },

        add: function (btn, x, y) {
            btn.setPosition(x, y);
            this.addChild(btn, 5);
            this._btns.push(btn);
            return btn;
        },

        _hit: function (p) {
            for (var i = this._btns.length - 1; i >= 0; i--) {
                var b = this._btns[i];
                if (!b.isVisible() || b._off) continue;
                var bp = b.getParent().convertToWorldSpace(b.getPosition());
                if (Math.abs(p.x - bp.x) <= b._w / 2 && Math.abs(p.y - bp.y) <= b._h / 2) return b;
            }
            return null;
        },

        _down: function (p) {
            if (!this.isVisible()) return false;
            var b = this._hit(p);
            this._pressed = b;
            if (b) b.setScale((b._s0 = b._s0 || b.getScale()) * 0.94);
            else if (this.onTap) this.onTap(p);
            return true;
        },

        _up: function (p) {
            var b = this._pressed;
            this._pressed = null;
            if (!b) return;
            b.setScale(b._s0);
            if (this._hit(p) === b && b._cb) {
                if (typeof DCSound !== 'undefined') DCSound.sfx('menu-confirm');
                b._cb();
            }
        },

        onExit: function () {
            if (this._tl) cc.eventManager.removeListener(this._tl);
            this._tl = null;
            this._super();
        }
    });

    return { roundButton: roundButton, videoButton: videoButton, iconButton: iconButton, fit: fit, Overlay: Overlay,
        settings: settings, popup: popup, nine: nine, ribbon: ribbon, piece: piece };
})();
/**
 * Le an toan hai ben (don vi design, cung mot so cho ca trai lan phai vi xoay 180 do dao ben): iPhone NGANG co tai tho /
 * Dynamic Island + goc bo tron che mat nut sat mep (anh 08/12 "cac UI o goc bi bo tron che"). Chi iOS man ngang moi > 0;
 * Android / portal cu chua co ham -> 0, moi vi tri y nguyen nhu cu. Nen van phu kin man, chi doi nut / HUD / pad vao trong.
 */
DCUi.safeX = function () {
    var S = (typeof GameUtils !== 'undefined' && GameUtils.safeSideDesign) ? GameUtils.safeSideDesign() : 0;
    return S > 0 ? S : 0;
};
/**
 * Nut xem video (DCUi.videoButton), so px atlas dc_vbtn (tools/dc/art.py build_vbtn: nut goc cao PX, cat trai L | than |
 * phai R). Bieu tuong phim het o x 166 manh trai -> chu bat dau TEXT_L; vien vang o tron bat dau x 15 manh phai -> chu
 * dung truoc TEXT_R; TEXT_PAD le moi ben. O tron: tam (SLOT_X manh phai, SLOT_Y tren tam nut), long toi rong 91 px ->
 * icon theo VBTN_BADGES. Cao nut H / co chu FONT / gian dong LINE: anh duyet 30/10 ("chu nho qua kho doc" -> 22).
 * Doi to concept / VBTN_CUT trong art.py thi do lai.
 */
DCUi.VBTN = { PX: 180, L: 182, R: 172, M_MIN: 4, TEXT_L: 170, TEXT_R: 6, TEXT_PAD: 8, TEXT_CY: 1,
    SLOT_X: 85, SLOT_Y: -5, H: 100, FONT: 22, LINE: 1.12 };
/**
 * Icon trong o tron nut video theo so icon (chi so = so icon, 4 la toi da): co size va vi tri at [x, y] tinh theo cao nut,
 * tinh tu tam o. Long toi o tron rong ~0,5 cao nut nen 4 icon (luoi 2 x 2) van nam gon trong vien vang.
 */
DCUi.VBTN_BADGES = [null,
    { size: 0.42, at: [[0, 0]] },
    { size: 0.3, at: [[-0.085, 0], [0.085, 0]] },
    { size: 0.26, at: [[0, 0.085], [-0.09, -0.07], [0.09, -0.07]] },
    { size: 0.23, at: [[-0.085, 0.085], [0.085, 0.085], [-0.085, -0.085], [0.085, -0.085]] }];
/**
 * Tam sat ZPS ui_panel_hud: goc (ox, oy) cua khung trong dc_ui.webp (dc_ui.plist, khong xoay), cot / hang [tu, toi, keo] px
 * anh: goc 32 co dinh tan, dinh tan giua canh tren / duoi 116..138 giu nguyen, doan keo lay vung canh tron (hang 34..44
 * bo cham nho giua canh ben). Vien thep day ~19 px anh. Doi atlas thi do lai.
 */
DCUi.PLATE = { file: 'dc_ui.webp', ox: 557, oy: 286, k: 1,
    cols: [[0, 32, 0], [34, 114, 1], [116, 138, 0], [140, 220, 1], [222, 254, 0]],
    rows: [[0, 32, 0], [34, 44, 1], [68, 100, 0]] };
/**
 * Co chung cua popup (DCUi.popup): nut BTN, chu duoi nut FONT, khoang tam nut toi thieu STEP, tieu de TITLE cach hang
 * duoi TITLE_GAP, dong phu SUB, dong goi y duoi nut HINT; khoi can giua quanh CY x cao man; man toi ALPHA. Nut xem video
 * (buttons[i].video) cao VBTN_H, cach nut ben canh VGAP, tam thap hon tam nut tron VBTN_DY x FONT.
 */
DCUi.POP = { BTN: 80, FONT: 18, STEP: 150, TITLE: 34, TITLE_GAP: 14, SUB: 22, SUB_GAP: 12, HINT: 13, CY: 0.47, ALPHA: 190,
    PAD_X: 40, PAD_BOT: 26, BOARD_MIN: 380, RIB_W: 330, RIB_OUT: 0.38, VBTN_H: 88, VGAP: 44, VBTN_DY: 0.6 };
