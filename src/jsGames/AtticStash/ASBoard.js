// FILE: src/jsGames/AtticStash/ASBoard.js
/**
 * Màn chơi Attic Stash BẢN 2 (PHA 2, 23/11 — "đồ thật trên kệ thật"): luật ở ASCore + hình học ASGeom (sự kiện pick / fall
 * / box / win / lose / undo / slots / revive), lớp này chỉ VẼ + CHẠM.
 * Bố cục THÍCH ỨNG mọi cỡ màn (ASLayout): stage rộng 1080 = bề ngang vùng nhìn thấy, cao HH. HUD (back, LEVEL n, ví xu,
 * thanh tiến độ gọn "x / T" kèm hộp) neo MÉP TRÊN; khay + 3 booster neo MÉP DƯỚI trên chỗ chừa banner; CẢNH (tường kho
 * shelf_01 + món) phóng ĐỀU sigma theo bề ngang, phần dư quanh cảnh là dải nền nối dài (_bgFill) — không viền, không kéo giãn.
 *
 * Vẽ cảnh y như tools/as/render2.py (ảnh duyệt): nền -> theo z tăng dần: [bóng mềm, lõi bóng, (viền gợi ý), món] mỗi món,
 * xen lớp phủ trước của nền (gờ kệ / khung hộc 4000, vách rương / giỏ / thùng 6900) -> nắng cộng sáng trên cùng. Thứ tự =
 * localZOrder trong this.world: _ord(z) = round(z * 1000) * 4 (+0 bóng mềm, +1 lõi bóng, +2 viền gợi ý, +3 món / lớp phủ).
 * Món tô sáng lit x ấm [1, .975, .93] (hàng sau / trong hộc tối hơn tự nhiên). KHÔNG làm tối món bị che (bỏ hẳn _refreshDim).
 *
 * Chạm: MỘT listener (popup nhận trước qua ASUi.route). Điểm chạm -> toạ độ cảnh -> ASGeom.hit (món z cao nhất có mặt nạ
 * tại đó, không bị lớp phủ che). Món lộ < 50 % (không nhặt được): món rung, các món đang che nhún nhẹ, tiếng "khục", không
 * phạt. Hụt mọi món: món nhặt được gần nhất trong 30 px. Nhặt: món nhấc lên (x1,12 trong 0,08 s) rồi bay cung vào ô khay
 * (sprite mới trên stage, món trên cảnh chỉ ẩn — tránh bẫy JSB đổi cha); món tựa trên nó RƠI theo sự kiện fall (rơi nhanh
 * dần, nảy một lần ~8 % cao, bụi fx_land chỗ chạm). Hoàn tác: món trên nâng lại, sprite khay bay cung ngược về chỗ cũ.
 * Gợi ý: viền sáng (shader bóng phẳng ASArt.flat) quanh tối đa 3 món cùng loại nhặt được + tay chỉ món đầu.
 */
var ASBoard = cc.Layer.extend({
    ctor: function (scene, level, dev) {
        this._super();
        this.scene = scene;
        this.level = level;
        this.devPick = !!dev;            // màn mở từ CHỌN MÀN (chỉ app test): không đổi P.level, không thưởng xu
        var self = this;
        var vs = cc.director && cc.director.getVisibleSize ? cc.director.getVisibleSize() : cc.winSize;
        var vo = cc.director && cc.director.getVisibleOrigin ? cc.director.getVisibleOrigin() : cc.p(0, 0);
        this.K = vs.width / 1080;
        this.HH = vs.height / this.K;
        // tai thỏ / Dynamic Island (px stage): chỉ iOS dọc > 0 -> HUD hạ xuống. Tên ST, KHÔNG phải T: this.T là số hộp mục tiêu
        // (_setup gán lại) — bản 0147c97a dùng chung this.T nên tai thỏ bị ghi đè, HUD không hạ (anh 08/12 "attic chưa chỉnh").
        this.ST = ASLayout.safeTop(this.K);
        this.SX = 0;
        // dp mỗi px stage (sàn thu HUD theo cỡ thật của nút); không biết DPI thì 0
        var dpi = 0, vsx = cc.view && cc.view.getScaleX ? cc.view.getScaleX() : 1;
        try { dpi = cc.Device && cc.Device.getDPI ? cc.Device.getDPI() : 0; } catch (e) { dpi = 0; }
        this.dpu = dpi > 0 ? this.K * vsx * 160 / dpi : 0;
        ASArt.setStageScale(this.K);
        // nền lót: màu gỗ tối (mép hở khi chuyển cảnh); dải nền nối chỉ tạo khi lộ (_bgFill)
        this.addChild(new cc.LayerColor(cc.color(74, 40, 18, 255), cc.winSize.width + 4, cc.winSize.height + 4), -1);
        this.stage = new cc.Node();
        this.stage.setScale(this.K);
        this.stage.setPosition(vo.x, vo.y);
        this.addChild(this.stage);
        this.pops = [];
        this._toast = null;
        this.lv = ASLevels.get(level) || ASLevels.get(1);
        if (!this.lv) throw new Error('ASBoard: khong nap duoc man ' + level + ' (levels2 / geom / nen)');
        this.bg = ASLevels.scene(this.lv.scene);
        this.g = ASCore.create(this.lv);
        this.geo = this.g.geo;
        this.tut = level === 1;
        this.T = Math.max(1, Math.round(this.lv.items.length / 3));
        // KHÔNG đặt tên this.tag: tag là thuộc tính native của cc.Node (setTag, chỉ nhận số) — JSB ném lỗi khi gán chuỗi,
        // dựng màn hỏng ngay (máy anh 20/11: game không lên; node + harness giả không bắt được).
        this.lvTag = this.lv.tag || 'normal';
        this.reward = this.devPick ? 0 : (this.lvTag === 'super' ? 60 : (this.lvTag === 'hard' ? 40 : 20));
        this.trayS = {};                 // chỉ số món -> sprite trong khay
        this.boxNo = 0;                  // số hộp đã gộp (đang bay / đã đóng)
        this.boxDone = 0;                // số hộp đã đóng trên thanh tiến độ
        this.barShown = 0;
        this.barTarget = 0;
        this.slotsAdded = 0;             // booster +1 ô đã dùng trong màn (tối đa 2)
        this.revived = false;
        this.blockedToasts = 0;
        this.autoHints = 0;
        this.idle = 0;
        this.bubbleShown = false;
        this.hintI = -1;
        this.hintSet = [];
        this.warnOn = false;
        this.ended = false;
        this.saveT = 0;
        this.uiBtns = [];
        this._build();
        cc.eventManager.addListener(cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (t) { return self._touch('began', t.getLocation()); },
            onTouchMoved: function (t) { self._touch('moved', t.getLocation()); },
            onTouchEnded: function (t) { self._touch('ended', t.getLocation()); }
        }), this);
        this.scheduleUpdate();
    },

    onEnter: function () {
        this._super();
        var self = this;
        // banner CHỈ trong màn chơi, không ở màn 1 (hướng dẫn) — luật studio
        if (!this.tut) this._banner = ASAds.attachBanner(this, function (h) { self._onBanner(h); });
        else ASAds.hideBanner();
        ASAds.runStarted();
    },

    onExit: function () {
        if (this._banner) { ASAds.detachBanner(this); this._banner = false; }
        ASSave.flush();
        this._super();
    },

    // ------------------------------------------------------------------ toạ độ (ASLayout)
    /** Tính bố cục theo chỗ chừa banner R (px stage) + món nhỏ nhất của màn (cạnh dài). */
    _geom: function () {
        var m = 1e9, its = this.lv.items;
        for (var i = 0; i < its.length; i++) m = Math.min(m, Math.max(its[i].w, its[i].h));
        this.Lo = ASLayout.compute(this.HH, this.R, m < 1e9 ? m : 122, this.ext || (this.ext = ASLayout.extent(its)), this.dpu, this.ST);
        this.u = this.Lo.u;
        this.sig = this.Lo.sigma;
    },
    /** y stage, khối HUD neo đỉnh (yd = toạ độ thiết kế y xuống). */
    _yTop: function (yd) { return ASLayout.yTop(this.Lo, yd); },
    /** y stage, khối khay + booster neo đáy (trên chỗ chừa banner). */
    _yBot: function (yd) { return ASLayout.yBot(this.Lo, yd); },
    /** x stage trong khối HUD / khay (thu u quanh giữa). */
    _xMid: function (x) { return ASLayout.xMid(this.Lo, x); },
    /** Điểm cảnh (x, yd thiết kế) -> cc.p stage. */
    _sp: function (x, yd) { var p = ASLayout.scene(this.Lo, x, yd); return cc.p(p.x, p.y); },
    /** Thứ tự vẽ trong this.world theo z cảnh (4 chỗ mỗi z: bóng mềm, lõi bóng, viền gợi ý, món / lớp phủ). */
    _ord: function (z) { return Math.round(z * 1000) * 4; },

    /** Tâm ô s của khay cap ô (5..12: khay theo màn 5-8 + ô booster / hồi sinh). */
    _slotPos: function (s, cap) { var sw = 950 / cap; return cc.p(this._xMid(540 - 475 + sw * (s + 0.5)), this._yBot(ASArt.L.tray_y)); },
    /** Bề ngang hình ô khay (khay ít ô thì ô không to quá lòng khung). */
    _slotW: function (cap) { return Math.min(950 / cap * 0.9, 140) * this.u; },
    /** Cạnh dài món nằm trong khay. */
    _traySide: function (cap) { return Math.min(950 / cap * 0.74, 118) * this.u; },
    /** Đích hộp bay (icon hộp cạnh thanh tiến độ): {x, y stage, w}. */
    _boxTarget: function () { return { x: this.boxIcon.getPositionX(), y: this.boxIcon.getPositionY(), w: 92 * this.u }; },

    coinTarget: function () { return { x: 1080 - (1080 - 805) * this.u, y: this._yTop(ASArt.L.top_y) }; },

    /** Phóng sprite (đã dựng) cho bề ngang w px stage, giữ tỉ lệ. */
    _wid: function (n, w) {
        var cs = n.getContentSize(), s = w / Math.max(1, cs.width);
        n._sx = n._sy = s;
        n.setScale(s);
    },
    /** Kéo dải nền (đã dựng) đúng w x h px stage. */
    _span: function (n, w, h) {
        var cs = n.getContentSize();
        n._sx = w / Math.max(1, cs.width);
        n._sy = Math.max(1, h) / Math.max(1, cs.height);
        n.setScale(n._sx, n._sy);
    },
    /** Nhãn: thu vừa bề ngang w (cỡ chuẩn) rồi nhân u. */
    _fitU: function (lb, w) {
        lb.setScale(1);
        ASArt.fit(lb, w);
        lb.setScale(lb.getScale() * this.u);
    },

    // ------------------------------------------------------------------ dựng màn
    _build: function () {
        var st = this.stage, i, q, geo = this.geo;
        // chỗ chừa banner (màn 1 hướng dẫn không banner): banner đang hiện / dự kiến 50 dp theo DPI, đổi ra px stage
        this.R = this.tut ? 0 : ASAds.bannerReserve() / this.K;
        this._geom();
        // cảnh (hệ toạ độ cảnh: gốc dưới, cao 1920, y = 1920 - y thiết kế), phóng đều sigma: nền + this.world (món, bóng,
        // lớp phủ, nắng — xếp theo z như render2)
        this.sceneNode = new cc.Node();
        st.addChild(this.sceneNode, 0);
        this.bgParts = {};
        this._addBg('c');
        this.world = new cc.Node();
        this.sceneNode.addChild(this.world, 1);
        var ovs = this.bg.overlays || [];
        for (i = 0; i < ovs.length; i++) this.world.addChild(ASArt.overlay(ovs[i]), this._ord(ovs[i].z) + 3);
        if (this.bg.sun) this.world.addChild(ASArt.sun(this.bg), 40000000);
        this.spr = [];
        this.shS = [];
        this.shT = [];
        this.shd = [];
        var order = [];
        for (i = 0; i < this.lv.items.length; i++) order.push(i);
        order.sort(function (a, b) { return geo.it[a].z - geo.it[b].z || a - b; });
        for (i = 0; i < order.length; i++) { this.spr.push(null); this.shS.push(null); this.shT.push(null); this.shd.push(null); }
        for (q = 0; q < order.length; q++) this._makeItem(order[q], 0.15 + q * 0.012);
        // HUD đỉnh
        this.bandTop = ASArt.band('band_top', 1084, 150);
        st.addChild(this.bandTop, 10);
        this.btnBack = ASArt.ui('btn_back');
        st.addChild(this.btnBack, 11);
        var self = this;
        this.backBtn = { node: this.btnBack, x: 0, y: 0, w: 150, h: 150, on: true, cb: function () { self.onBack(); } };
        this.uiBtns.push(this.backBtn);
        this.pillLv = ASArt.ui('pill_level');
        st.addChild(this.pillLv, 11);
        this.lvLabel = ASArt.label(ASText.fmt(ASText.T.level, this.level), 50);
        st.addChild(this.lvLabel, 12);
        this.pillCoin = ASArt.ui('pill_coin');
        st.addChild(this.pillCoin, 11);
        this.coinShown = ASSave.get().coins;
        this.coinLabel = ASArt.label(ASText.num(this.coinShown), 44, { edge: ASArt.BROWN });
        st.addChild(this.coinLabel, 12);
        // thanh tiến độ gọn (PHA 2, thay kệ 16-17 hộp): ray gỗ + ruột xanh 3 mảnh (đầu tròn trái / thân / đầu tròn phải, cắt
        // bằng setTextureRect — không Scale9) + hộp đóng + "x/T"
        this.barTrack = ASArt.ui('bar_track');
        st.addChild(this.barTrack, 12);
        var fl = ASArt.ui('bar_fill'), fm = ASArt.ui('bar_fill'), fr = ASArt.ui('bar_fill'), fcs = fl.getContentSize();
        // ruột (đo theo PHẦN của ảnh, không theo px — import_art thu ảnh): alpha x 0,003..0,997, đầu tròn hết ở 0,04 bề ngang
        // -> mỗi đầu lấy 0,047; thân lấy 0,03 bề ngang ở giữa (đều theo bề ngang) giãn ngang
        var FW = fcs.width, FH = fcs.height, pad = Math.round(FW * 0.003), cap = Math.round(FW * 0.047);
        var midX = Math.round(FW * 0.48), midW = Math.max(2, Math.round(FW * 0.03));
        fl.setTextureRect(cc.rect(pad, 0, cap, FH));
        fm.setTextureRect(cc.rect(midX, 0, midW, FH));
        fr.setTextureRect(cc.rect(FW - pad - cap, 0, cap, FH));
        fl.setAnchorPoint(0, 0.5);
        fm.setAnchorPoint(0, 0.5);
        fr.setAnchorPoint(1, 0.5);
        st.addChild(fl, 13);
        st.addChild(fm, 13);
        st.addChild(fr, 13);
        this.bar = { l: fl, m: fm, r: fr, fillH: FH * 0.941, cap: cap, mid: midW, x0: 0, y: 0, gw: 0, fs: 1 };
        this.boxIcon = ASArt.ui('box_closed');
        st.addChild(this.boxIcon, 13);
        this.boxLabel = ASArt.label('0/' + this.T, 46, { edge: ASArt.BROWN });
        st.addChild(this.boxLabel, 14);
        // dải khay + dải đáy (dải đáy kéo tới mép dưới màn, nằm sau banner)
        this.bandTray = ASArt.band('band_tray', 1084, 215);
        st.addChild(this.bandTray, 20);
        this.bandBot = ASArt.band('band_bottom', 1084, 100);
        this.bandBot.setAnchorPoint(0.5, 0);
        st.addChild(this.bandBot, 19);
        this.trayFrame = ASArt.ui('tray_frame');
        st.addChild(this.trayFrame, 21);
        this.slots = [];
        // khay còn 1 ô: viền đỏ phủ cả vùng nhìn thấy (warn_frame, nhấp nháy alpha) + biển cảnh báo trên ô cuối (fx_warn)
        this.warnFrame = ASArt.ui('warn_frame');
        this.warnFrame.setVisible(false);
        st.addChild(this.warnFrame, 900);
        this.warnIcon = ASArt.fx('fx_warn');
        this.warnIcon.setVisible(false);
        st.addChild(this.warnIcon, 45);
        // booster
        this.boost = {};
        var kinds = ['hint', 'undo', 'slots'];
        for (i = 0; i < 3; i++) this._makeBooster(kinds[i], i);
        // nhãn hướng dẫn màn 1
        if (this.tut) {
            this.tutLabel = ASArt.label(ASText.T.tut1, 58, { edge: ASArt.BROWN });
            st.addChild(this.tutLabel, 15);
        }
        this._place();
        this._buildSlots(false);
        // hiệu ứng vào màn (sau khi đã đặt chỗ: popIn bung về đúng _sx)
        ASFx.popIn(this.boxIcon, 0.1, 0.4, this.boxIcon._sx);
        for (i = 0; i < kinds.length; i++) ASFx.popIn(this.boost[kinds[i]].node, 0.3 + i * 0.08, 0.5, this.boost[kinds[i]].node._sx);
        if (this.tutLabel) { ASFx.dropIn(this.tutLabel, 0.6, 120); ASFx.bob(this.tutLabel, 10, 1.6, 0); }
        // mở booster mới (màn 2 / 3 / 4) rồi mới chơi; màn khó báo trước
        var news = ASSave.unlockUpTo(this.level);
        this._refreshBoost();
        this.runAction(cc.sequence(cc.delayTime(0.7), cc.callFunc(function () { self._intro(news, 0); })));
        ASAds.log('level_start');
    },

    /** Dựng món i (sprite + 2 bóng) vào this.world theo z; bung vào sau `delay`. */
    _makeItem: function (i, delay) {
        var it = this.lv.items[i], t = this.geo.it[i], sh = t.sh, name = this.lv.kinds[it.k];
        var sp = ASArt.item(name), cs = sp.getContentSize();
        // khung món (it.w x it.h) = ảnh ĐÃ XOAY nếu sh.rot (spin_top): ảnh gốc w0 px <-> khung W px; xoay PIL ngược kim -> cc âm
        var k = (it.w / Math.max(1, sh.W)) * ((sh.w0 || sh.W) / Math.max(1, cs.width));
        sp._sx = sp._sy = k;
        sp._rot = sh.rot ? -sh.rot : 0;
        sp.setScale(k);
        sp.setRotation(sp._rot);
        sp.setPosition(it.x, 1920 - t.y);
        var lit = it.lit || 1;
        sp._col = cc.color(Math.round(255 * lit), Math.round(248.6 * lit), Math.round(237.2 * lit));
        sp.setColor(sp._col);
        sp._ord = this._ord(t.z) + 3;
        this.world.addChild(sp, sp._ord);
        this.spr[i] = sp;
        // bóng tiếp xúc (render2.shadow_for): mềm rộng + lõi sát chân, nâu đậm hoà thường
        this.shd[i] = this._shadowGeom(i);
        var d = this.shd[i], s1 = ASArt.fx('shadow_soft'), s2 = ASArt.fx('shadow_tight');
        var c1 = s1.getContentSize(), c2 = s2.getContentSize();
        s1.setScale(d.w / Math.max(1, c1.width), d.h / Math.max(1, c1.height));
        s2.setScale(d.tw / Math.max(1, c2.width), d.th / Math.max(1, c2.height));
        s1._op = Math.round(255 * (lit >= 0.95 ? 0.8 : 0.7));
        s2._op = Math.round(255 * 0.55);
        this.world.addChild(s1, sp._ord - 3);
        this.world.addChild(s2, sp._ord - 2);
        this.shS[i] = s1;
        this.shT[i] = s2;
        this._placeShadow(i, t.y);
        ASFx.popIn(sp, delay, 0.55, k);                // vào màn: món bung lần lượt theo thứ tự vẽ
        s1.setOpacity(0);
        s2.setOpacity(0);
        s1.runAction(cc.sequence(cc.delayTime(delay + 0.1), cc.fadeTo(0.2, s1._op)));
        s2.runAction(cc.sequence(cc.delayTime(delay + 0.1), cc.fadeTo(0.2, s2._op)));
    },

    /** Hình bóng của món i so với TÂM khung (thiết kế, y xuống) — đúng render2.shadow_for + lõi shadow_tight. */
    _shadowGeom: function (i) {
        var it = this.lv.items[i], sh = this.geo.it[i].sh, w = it.w, h = it.h, bot = sh.bot, n = bot.length, c;
        var c0 = -1, c1 = -1, a0 = -1, a1 = -1;
        for (c = 0; c < n; c++) {
            if (bot[c] < 0) continue;
            if (a0 < 0) a0 = c;
            a1 = c;
            if (bot[c] >= sh.bmax - 0.06) { if (c0 < 0) c0 = c; c1 = c; }
        }
        if (c0 < 0) { c0 = 0; c1 = n - 1; a0 = 0; a1 = n - 1; }
        var cw = (c1 + 1 - c0) / n * w, aw = (a1 + 1 - a0) / n * w, sw = Math.max(cw * 1.5, aw * 0.95);
        var cx = -w / 2 + (c0 + c1 + 1) / 2 / n * w, yb = -h / 2 + sh.bmax * h, shh = Math.max(10, sw * 0.26);
        var tw = sw * 0.62, th = Math.max(6, tw * 0.16);
        return { x: cx + sw * 0.04, ys: yb - shh * 0.05, w: sw, h: shh, tw: tw, th: th, yt: yb - th * 0.1 };
    },

    /** Đặt 2 bóng của món i khi tâm món ở y (thiết kế). */
    _placeShadow: function (i, y) {
        var d = this.shd[i], x = this.lv.items[i].x;
        this.shS[i].setPosition(x + d.x, 1920 - (y + d.ys));
        this.shT[i].setPosition(x + d.x, 1920 - (y + d.yt));
    },

    /** Bóng món i dời tới chỗ món ở y rồi hiện dần (sau delay, trong t giây) — món rơi / nâng / hiện lại. */
    _shadowTo: function (i, y, delay, t) {
        var s1 = this.shS[i], s2 = this.shT[i];
        s1.stopAllActions();
        s2.stopAllActions();
        this._placeShadow(i, y);
        s1.setOpacity(0);
        s2.setOpacity(0);
        s1.runAction(cc.sequence(cc.delayTime(delay), cc.fadeTo(Math.max(0.05, t), s1._op)));
        s2.runAction(cc.sequence(cc.delayTime(delay), cc.fadeTo(Math.max(0.05, t), s2._op)));
    },

    /** Bóng món i tắt dần (món nhấc khỏi cảnh). */
    _shadowOut: function (i, t) {
        var s1 = this.shS[i], s2 = this.shT[i];
        s1.stopAllActions();
        s2.stopAllActions();
        s1.runAction(cc.fadeTo(t, 0));
        s2.runAction(cc.fadeTo(t, 0));
    },

    /** Thêm mảnh nền p ('c' giữa / 't' 'b' 'l' 'r' dải nối) sau this.world (một lần). */
    _addBg: function (p) {
        if (this.bgParts[p]) return;
        var n = ASArt.bgPart(this.bg, p);
        this.sceneNode.addChild(n, p === 'c' ? -5 : -6);
        this.bgParts[p] = n;
    },

    /**
     * Nền theo vùng nhìn thấy: tranh giữa không phủ hết (máy dài lộ trần / sàn; tablet / máy gập / vuông lộ hai bên) -> thêm
     * dải nối tương ứng (cùng hệ toạ độ cảnh, cùng phép phóng đều). Chỉ thêm, không gỡ (banner cao hơn chỉ làm cảnh nhỏ đi).
     */
    _bgFill: function () {
        var bg = this.bg;
        if (!bg.ext) return;
        var a = ASLayout.unscene(this.Lo, 0, this.HH), b = ASLayout.unscene(this.Lo, 1080, 0);
        var K = bg.k, x0 = bg.ox || 0, top = bg.oy, W = bg.src[0] * K, H = bg.src[1] * K;
        if (a.x < x0 - 0.5) this._addBg('l');
        if (b.x > x0 + W + 0.5) this._addBg('r');
        if (a.yd < top - 0.5) this._addBg('t');
        if (b.yd > top + H + 0.5) this._addBg('b');
    },

    /** Đặt mọi khối tĩnh theo bố cục this.Lo (lúc dựng + khi banner thật cao hơn chỗ chừa). */
    _place: function () {
        var Lo = this.Lo, u = this.u, L = ASArt.L, HH = this.HH;
        this.sceneNode.setScale(Lo.sigma);
        this.sceneNode.setPosition(Lo.ox, Lo.oy);
        this._bgFill();
        // HUD: back neo trái, ví neo phải, LEVEL giữa (thu u)
        this._span(this.bandTop, 1084, 150 * u + this.ST);         // dải HUD kéo lên phủ cả vùng tai thỏ (ST = 0: như cũ)
        this.bandTop.setPosition(540, HH - (150 * u + this.ST) * 0.5);
        var yH = this._yTop(L.top_y);
        this._wid(this.btnBack, 124 * u);
        this.btnBack.setPosition(84 * u, yH);
        this.backBtn.x = 84 * u; this.backBtn.y = yH; this.backBtn.w = this.backBtn.h = 150 * u;
        this._wid(this.pillLv, 330 * u);
        this.pillLv.setPosition(540, yH);
        this.lvLabel.setScale(u);
        this.lvLabel.setPosition(540, yH + 3 * u);
        this._wid(this.pillCoin, 290 * u);
        this.pillCoin.setPosition(1080 - 180 * u, yH);
        this._fitU(this.coinLabel, 170);
        this.coinLabel.setPosition(1080 - 145 * u, yH + 2 * u);
        // thanh tiến độ: ray 640 tâm x 440, hộp 92 tâm 836, "x/T" tâm 950
        var yB = this._yTop(L.bar_y), tw = 640 * u, tcs = this.barTrack.getContentSize(), ts = tw / Math.max(1, tcs.width);
        this._wid(this.barTrack, tw);
        this.barTrack.setPosition(this._xMid(440), yB);
        // lòng ray (PHẦN ảnh ray: x 0,0542..0,9458, y 0,3187..0,6875) -> ruột cao 0,86 lòng, chừa 1,2 % hai đầu
        var b = this.bar, gx0 = this._xMid(440) + (0.0542 - 0.5) * tcs.width * ts, gw = (0.9458 - 0.0542) * tcs.width * ts;
        b.fs = 0.86 * (0.6875 - 0.3187) * tcs.height * ts / b.fillH;
        b.x0 = gx0 + gw * 0.012;
        b.gw = gw * 0.976;
        b.y = yB - (0.5031 - 0.5) * tcs.height * ts;
        b.l.setScale(b.fs);
        b.r.setScale(b.fs);
        this._setBar(this.barShown);
        this._wid(this.boxIcon, 92 * u);
        this.boxIcon.setPosition(this._xMid(836), yB + 4 * u);
        this._fitU(this.boxLabel, 150);
        this.boxLabel.setPosition(this._xMid(950), yB + 2 * u);
        // khay + booster neo đáy (trên chỗ chừa banner R)
        this._span(this.bandTray, 1084, 215 * u);
        this.bandTray.setPosition(540, this._yBot(L.scene_bot - 5 + 107.5));
        this._span(this.bandBot, 1084, this._yBot(L.scene_bot + 205) + 2);
        this.bandBot.setPosition(540, -1);
        this._wid(this.trayFrame, 1040 * u);
        this.trayFrame.setPosition(540, this._yBot(L.tray_y));
        this._span(this.warnFrame, 1084, HH + 4);
        this.warnFrame.setPosition(540, HH * 0.5);
        this._wid(this.warnIcon, 84 * u);
        for (var k in this.boost) {
            if (!this.boost.hasOwnProperty(k)) continue;
            var bo = this.boost[k], x = this._xMid(220 + bo.i * 320), y = this._yBot(L.boost_y), bw = L.boost_w * u;
            bo.x = x; bo.y = y; bo.w = bo.h = bw + 16 * u;
            this._wid(bo.node, bw);
            bo.node.setPosition(x, y);
            this._wid(bo.red, 62 * u);
            this._wid(bo.plus, 62 * u);
            bo.red.setPosition(x + bw * 0.35, y + bw * 0.34);
            bo.plus.setPosition(x + bw * 0.35, y + bw * 0.34);
            bo.label.setPosition(x + bw * 0.35, y + bw * 0.34 + 2 * u);
            this._wid(bo.lock, 58 * u);
            bo.lock.setPosition(x + bw * 0.33, y + bw * 0.3);
        }
        this._refreshBoost();
        if (this.tutLabel) {              // giữa đáy HUD và đỉnh cảnh nếu đủ chỗ, không thì đè mép trên cảnh
            this.tutLabel.setScale(u);
            this.tutLabel.setPosition(540, Lo.hudBot - Lo.sceneTop > 90 * u ? (Lo.hudBot + Lo.sceneTop) * 0.5 : Lo.sceneTop - 60 * u);
        }
        if (this.slots.length) this._buildSlots(false);
    },

    /** Ruột thanh tiến độ theo phần f (0..1): đầu tròn trái + thân giãn ngang + đầu tròn phải. */
    _setBar: function (f) {
        var b = this.bar;
        if (!b || !(b.gw > 0)) return;
        f = Math.max(0, Math.min(1, f));
        var cap = b.cap * b.fs, w = Math.max(2 * cap, b.gw * f), on = f > 0.001;
        b.l.setVisible(on);
        b.r.setVisible(on);
        b.m.setVisible(on && w > 2 * cap + 0.5);
        if (!on) return;
        b.l.setPosition(b.x0, b.y);
        b.r.setPosition(b.x0 + w, b.y);
        b.m.setPosition(b.x0 + cap - 0.5, b.y);
        b.m.setScale(Math.max(0.01, (w - 2 * cap + 1) / b.mid), b.fs);
    },

    _intro: function (news, k) {
        var self = this;
        if (k < news.length) {
            ASPopups.booster(this, news[k], ASSave.GIFT[news[k]], function () { self._refreshBoost(); self._intro(news, k + 1); });
            return;
        }
        if (this.lvTag === 'hard' || this.lvTag === 'super') {
            this._say(this.lvTag === 'super' ? ASText.T.levelSuper : ASText.T.levelHard, this.HH * 0.5);
        }
        if (this.tut) this._doHint(true);
    },

    /** Ô khay theo số ô hiện tại g.cap (khay của màn 5-8, + ô booster / hồi sinh): dựng lại cả hàng. */
    _buildSlots: function (anim) {
        var cap = this.g.cap, i, w = this._slotW(cap);
        for (i = 0; i < this.slots.length; i++) if (this.slots[i].getParent()) this.slots[i].removeFromParent(true);
        this.slots = [];
        for (i = 0; i < cap; i++) {
            var s = ASArt.ui('tray_slot', w);
            s.setPosition(this._slotPos(i, cap));
            this.stage.addChild(s, 22);
            if (anim) ASFx.popIn(s, i * 0.02, 0.6, s._sx);
            this.slots.push(s);
        }
        this.warnOn = false;
    },

    _makeBooster: function (kind, i) {
        var self = this, n = ASArt.ui(ASPopups.BOOST_IMG[kind]);
        this.stage.addChild(n, 25);
        var red = ASArt.ui('badge_red'), plus = ASArt.ui('badge_plus');
        this.stage.addChild(red, 26);
        this.stage.addChild(plus, 26);
        var lb = ASArt.label('0', 34);
        this.stage.addChild(lb, 27);
        var lock = ASArt.ui('icon_lock');                // booster chưa mở: ổ khoá thay số lượt (chạm -> "mở ở màn n")
        this.stage.addChild(lock, 28);
        var b = { kind: kind, i: i, node: n, red: red, plus: plus, label: lb, lock: lock, x: 0, y: 0, w: 190, h: 190, on: true,
                  cb: function () { self._useBooster(kind); } };
        this.boost[kind] = b;
        this.uiBtns.push(b);
        return b;
    },

    _refreshBoost: function () {
        var P = ASSave.get(), self = this;
        ['hint', 'undo', 'slots'].forEach(function (k) {
            var b = self.boost[k];
            if (!b) return;
            var un = P.unlocked[k], c = P.boost[k] | 0;
            b.node.setColor(un ? cc.color(255, 255, 255) : cc.color(120, 120, 120));
            b.red.setVisible(un && c > 0);
            b.plus.setVisible(un && c <= 0);
            b.label.setVisible(un && c > 0);
            b.lock.setVisible(!un);
            b.label.setText(String(c));
            self._fitU(b.label, 60);
        });
    },

    // ------------------------------------------------------------------ banner
    /** Banner thật (h đơn vị cc.winSize) cao hơn chỗ đã chừa -> chừa thêm, đặt lại bố cục (banner tắt thì giữ nguyên chỗ). */
    _onBanner: function (h) {
        var bh = (h || 0) / this.K;
        if (bh <= this.R + 0.5) return;
        this.R = bh;
        this._geom();
        this._place();
        this._layoutTray(0);
    },

    // ------------------------------------------------------------------ chạm
    _touch: function (phase, loc) {
        var p = this.stage.convertToNodeSpace(loc), x = p.x, y = p.y;
        if (ASUi.route(this, phase, x, y)) return true;
        if (phase === 'began') {
            this.idle = 0;
            var b = ASUi.hitList(this.uiBtns, x, y);
            this._down = b;
            if (b) {
                b.node.runAction(cc.scaleTo(0.06, (b.node._sx || 1) * 0.9, (b.node._sy || 1) * 0.9));
                return true;
            }
            if (this.bubble && this.bubbleBtn && ASUi.hitList([this.bubbleBtn], x, y)) { this._bubbleTap(); return true; }
            this._tapScene(x, y);
            return true;
        }
        if (phase === 'ended' && this._down) {
            var d = this._down;
            this._down = null;
            ASFx.squash(d.node);
            if (ASUi.hitList([d], x, y) === d) { ASSound.play('button'); d.cb(); }
        }
        return true;
    },

    /** Món nhìn thấy tại (x, yd thiết kế): z cao nhất có mặt nạ tại đó, không bị lớp phủ che (ASGeom.hit); -1 nếu không. */
    _itemAt: function (x, yd) { return this.geo.hit(x, yd); },

    _tapScene: function (x, y) {
        var g = this.g;
        if (g.state !== 'play' || this.ended) return;
        if (y > this._yTop(150)) return;                        // dải HUD
        var q = ASLayout.unscene(this.Lo, x, y);                // chạm -> toạ độ cảnh (ngược phép phóng sigma)
        var i = this._itemAt(q.x, q.yd);
        if (i >= 0 && !g.canPick(i)) { this._blocked(i, q.x, q.yd); return; }
        if (i < 0) i = this._assist(q.x, q.yd);
        if (i >= 0) this._pick(i);
    },

    /** Chạm hụt: món nhặt được gần nhất trong 30 px (vòng 10 / 20 / 30 px, 12 hướng); hoà thì món z cao hơn. */
    _assist: function (x, yd) {
        var best = -1, bz = -1e9;
        for (var r = 10; r <= 30 && best < 0; r += 10) {
            for (var a = 0; a < 12; a++) {
                var t = a * Math.PI / 6, i = this._itemAt(x + Math.cos(t) * r, yd + Math.sin(t) * r);
                if (i >= 0 && this.g.canPick(i) && this.geo.it[i].z > bz) { best = i; bz = this.geo.it[i].z; }
            }
        }
        return best;
    },

    /** Chạm món lộ < 50 %: món rung, các món đang che nhún nhẹ, tiếng "khục" — không phạt. */
    _blocked: function (i, x, yd) {
        var sp = this.spr[i];
        ASFx.shake(sp, sp._rot);
        var cov = this.geo.coverers(i).items;
        for (var c = 0; c < cov.length; c++) this._nudge(cov[c], c * 0.03);
        ASSound.play('blocked');
        if (this.blockedToasts < 2) { this.blockedToasts++; this._say(ASText.T.blocked, this._sp(x, yd).y + 120 * this.u); }
    },

    /** Nhún nhẹ món j (lên 7 px rồi về chỗ của nó) — món đang rơi thì để yên. */
    _nudge: function (j, delay) {
        var sp = this.spr[j];
        if (!this.g.on[j] || sp._falling) return;
        var p = cc.p(this.lv.items[j].x, 1920 - this.geo.it[j].y);
        sp.stopActionByTag(82);
        sp.setPosition(p);
        var a = cc.sequence(cc.delayTime(delay), cc.moveTo(0.07, cc.p(p.x, p.y + 7)).easing(cc.easeSineOut()),
            cc.moveTo(0.1, p).easing(cc.easeSineIn()));
        a.setTag(82);
        sp.runAction(a);
    },

    // ------------------------------------------------------------------ luật -> hình
    _pick: function (i) {
        if (!this.g.pick(i)) return;
        this._clearHint();
        ASSound.play('tap');
        this._apply(this.g.drainEvents());
    },

    _apply: function (evs) {
        var boxDelay = 0, win = false, lose = false, self = this;
        for (var e = 0; e < evs.length; e++) {
            var ev = evs[e];
            if (ev.type === 'pick') { this._flyToTray(ev.i); this._lastSlot = ev.slot; }
            else if (ev.type === 'fall') this._fallFx(ev.moves, 0.08);
            else if (ev.type === 'box') { this._boxFx(ev.k, ev.items, this._lastSlot); boxDelay = 0.4; }
            else if (ev.type === 'undo') this._undoFx(ev.i, ev.moves || []);
            else if (ev.type === 'slots' || ev.type === 'revive') {
                this._buildSlots(true);
                if (ev.type === 'revive') {
                    var tp = this._slotPos(0, 1);
                    ASFx.burst(this.stage, tp.x, tp.y + 40 * this.u, 5, (function (u) { return function () { return ASArt.fx('fx_hearts', 110 * u); }; })(this.u), 46, 170 * this.u);
                }
            }
            else if (ev.type === 'win') win = true;
            else if (ev.type === 'lose') lose = true;
        }
        this._layoutTray(boxDelay);
        this._warn();
        if (win) {
            this.ended = true;
            this.runAction(cc.sequence(cc.delayTime(1.0), cc.callFunc(function () { self._onWin(); })));
        } else if (lose) {
            this.runAction(cc.sequence(cc.delayTime(0.5), cc.callFunc(function () { self._onLose(); })));
        } else if (this.tut) {
            this.runAction(cc.sequence(cc.delayTime(boxDelay ? 0.8 : 0.3), cc.callFunc(function () { self._doHint(true); })));
        }
    },

    /** Món i rời cảnh: món trên cảnh ẩn (bóng tắt dần), sprite mới trên stage (trên mọi thứ) nhấc lên rồi bay (_layoutTray). */
    _flyToTray: function (i) {
        var sp = this.spr[i], it = this.lv.items[i], yd = 1920 - sp.getPositionY();   // chỗ đang thấy (có thể đang rơi dở)
        sp.stopAllActions();
        sp._falling = false;
        sp.setVisible(false);
        this._shadowOut(i, 0.1);
        var t = ASArt.item(this.lv.kinds[it.k]);
        t._sx = t._sy = sp._sx * this.sig;
        t._k0 = t._sx;
        t.setScale(t._sx);
        t.setRotation(sp._rot);
        t.setColor(sp._col);
        t.setPosition(this._sp(it.x, yd));
        this.stage.addChild(t, 30);
        t._fresh = true;
        this.trayS[i] = t;
    },

    /**
     * Mọi món trong khay về đúng ô (cùng tag 77); delay = chờ bộ 3 gộp xong mới dồn. Món MỚI: nhấc x1,12 trong 0,08 s rồi
     * bay theo CUNG (bezier) vào ô, thu cỡ + xoay về 0 + bỏ sắc sáng cảnh, đáp thì nén nhẹ.
     */
    _layoutTray: function (delay) {
        var tray = this.g.tray, cap = this.g.cap, side = this._traySide(cap);
        for (var s = 0; s < tray.length; s++) {
            var t = this.trayS[tray[s]];
            if (!t) continue;
            var cs = t.getContentSize(), k = side / Math.max(1, Math.max(cs.width, cs.height)), p = this._slotPos(s, cap);
            var fresh = t._fresh, a;
            t._fresh = false;
            t._sx = t._sy = k;
            t.stopActionByTag(77);
            if (fresh) {
                var lift = 14 * this.u, S = cc.p(t.getPositionX(), t.getPositionY() + lift), h = 110 * this.u;
                var c1 = cc.p(S.x + (p.x - S.x) * 0.15, S.y + h);
                var c2 = cc.p(p.x - (p.x - S.x) * 0.05, p.y + Math.max(h, (S.y - p.y) * 0.35));
                a = cc.sequence(
                    cc.spawn(cc.scaleTo(0.08, t._k0 * 1.12), cc.moveTo(0.08, S).easing(cc.easeSineOut())),
                    cc.spawn(cc.bezierTo(0.32, [c1, c2, p]).easing(cc.easeSineInOut()), cc.scaleTo(0.32, k), cc.rotateTo(0.32, 0),
                             cc.tintTo(0.32, 255, 255, 255)),
                    cc.scaleTo(0.06, k * 1.12, k * 0.88), cc.scaleTo(0.08, k));
            } else {
                var mv = cc.spawn(cc.moveTo(0.18, p).easing(cc.easeSineOut()), cc.scaleTo(0.18, k), cc.rotateTo(0.18, 0),
                                  cc.tintTo(0.18, 255, 255, 255));
                a = delay > 0 ? cc.sequence(cc.delayTime(delay), mv) : mv;
            }
            a.setTag(77);
            t.runAction(a);
            // tiếng đáp ô: hành động riêng (không tag 77) để chạm dồn dựng lại khay giữa đường bay không nuốt mất tiếng
            if (fresh) t.runAction(cc.sequence(cc.delayTime(0.4), cc.callFunc(this._slotSfx.bind(this, tray[s], t))));
        }
    },

    /** Món `i` (sprite t) đáp xuống ô: còn nằm trong khay (chưa bị gộp hộp giữa đường) thì kêu. */
    _slotSfx: function (i, t) { if (this.trayS[i] === t) ASSound.play('slot'); },

    /**
     * Món mất chỗ tựa RƠI (sự kiện fall {moves: [{i, y0, y1}]}): sau `delay` (món dưới đã nhấc lên) rơi nhanh dần (easeIn) tới
     * y1, nảy một lần ~8 % chiều cao món, bụi fx_land ở chỗ chạm; bóng dời ngay tới mặt đỡ mới, hiện dần khi món tới gần.
     */
    _fallFx: function (moves, delay) {
        for (var q = 0; q < moves.length; q++) {
            var m = moves[q], i = m.i, sp = this.spr[i], it = this.lv.items[i];
            if (!this.g.on[i]) continue;
            var p1 = cc.p(it.x, 1920 - m.y1), d = Math.abs((1920 - sp.getPositionY()) - m.y1);
            var tf = Math.max(0.12, Math.min(0.38, Math.sqrt(2 * Math.max(1, d) / 3600)));
            var bounce = it.h * 0.08;
            sp.stopActionByTag(81);
            sp.stopActionByTag(82);
            sp._falling = true;
            var a = cc.sequence(cc.delayTime(delay), cc.moveTo(tf, p1).easing(cc.easeIn(2.2)),
                cc.callFunc(this._landFx.bind(this, i)),
                cc.moveTo(0.07, cc.p(p1.x, p1.y + bounce)).easing(cc.easeSineOut()), cc.moveTo(0.08, p1).easing(cc.easeSineIn()),
                cc.callFunc(this._fallDone.bind(this, i)));
            a.setTag(81);
            sp.runAction(a);
            this._shadowTo(i, m.y1, delay + tf * 0.4, tf * 0.6 + 0.05);
        }
    },

    _fallDone: function (i) { this.spr[i]._falling = false; },

    /** Món i chạm mặt đỡ: bụi tung hai bên chân (trước món, trong lớp cảnh) + nén nhẹ. */
    _landFx: function (i) {
        if (!this.g.on[i]) return;
        var it = this.lv.items[i], t = this.geo.it[i], sp = this.spr[i];
        var yb = t.y - it.h / 2 + t.sh.bmax * it.h;
        var d = ASArt.fx('fx_land', Math.max(110, it.w * 1.4)), dh = d.getContentSize().height * d._sy;
        d.setPosition(it.x, 1920 - yb + dh * 0.3);
        d.setOpacity(0);
        this.world.addChild(d, sp._ord);
        d.runAction(cc.sequence(cc.spawn(cc.fadeTo(0.06, 230), cc.scaleTo(0.3, d._sx * 1.25, d._sy * 1.1).easing(cc.easeSineOut())),
            cc.fadeOut(0.22), cc.removeSelf()));
        ASFx.squash(sp, sp._sx, sp._sy);
    },

    /** Hoàn tác nâng các món phía trên về chỗ cũ (trước khi món hoàn tác đáp vào). */
    _liftFx: function (moves) {
        for (var q = 0; q < moves.length; q++) {
            var m = moves[q], i = m.i, sp = this.spr[i];
            if (!this.g.on[i]) continue;
            sp.stopActionByTag(81);
            sp.stopActionByTag(82);
            sp._falling = false;
            var a = cc.moveTo(0.16, cc.p(this.lv.items[i].x, 1920 - m.y1)).easing(cc.easeSineOut());
            a.setTag(81);
            sp.runAction(a);
            this._shadowTo(i, m.y1, 0.04, 0.14);
        }
    },

    /** 3 món cùng loại: về ô (trước khi khay dồn) -> gộp vào giữa -> bay lên hộp cạnh thanh tiến độ -> hộp nảy, thanh dài ra. */
    _boxFx: function (k, items, at) {
        var cap = this.g.cap, side = this._traySide(cap), self = this;
        var b = this.boxNo++, B = this._boxTarget(), first = at - 2, j;
        var mid = this._slotPos(Math.max(0, first + 1), cap);
        var kindName = this.lv.kinds[k];
        for (j = 0; j < items.length; j++) {
            var t = this.trayS[items[j]];
            delete this.trayS[items[j]];
            if (!t) continue;
            var cs = t.getContentSize(), ks = side / Math.max(1, Math.max(cs.width, cs.height));
            var p = this._slotPos(Math.max(0, first + j), cap);
            t.stopActionByTag(77);
            t.setLocalZOrder(31);
            var last = j === items.length - 1;
            t.runAction(cc.sequence(
                cc.spawn(cc.moveTo(0.22, p).easing(cc.easeSineOut()), cc.scaleTo(0.22, ks), cc.rotateTo(0.22, 0), cc.tintTo(0.22, 255, 255, 255)),
                cc.delayTime(0.04),
                cc.spawn(cc.moveTo(0.12, mid).easing(cc.easeSineIn()), cc.scaleTo(0.12, ks * 1.15)),
                cc.callFunc(last ? function () { self._mergeFx(mid, B, b, kindName); } : function () {}),
                cc.spawn(cc.scaleTo(0.08, ks * 0.2), cc.fadeOut(0.08)),
                cc.removeSelf()));
        }
        ASSound.play('box');
    },

    /** Ba món gộp ở `mid`: loé (fx_burst) + lấp lánh (fx_sparkle) rồi hộp bay (fx_box_fly) lên hộp cạnh thanh tiến độ. */
    _mergeFx: function (mid, B, b, kindName) {
        var u = this.u, self = this;
        ASFx.flash(this.stage, ASArt.fx('fx_burst', 220 * u), mid.x, mid.y, 33, 0.3, 1.15, 0.38);
        ASFx.burst(this.stage, mid.x, mid.y, 6, function () { return ASArt.fx('fx_sparkle', 60 * u); }, 34, 120 * u);
        var f = ASArt.fx('fx_box_fly', 150 * u), k = f._sx;
        if (B.x < mid.x) { f.setScaleX(-k); }                  // vệt gió vẽ bên trái: bay sang trái thì lật
        f.setPosition(mid.x, mid.y);
        this.stage.addChild(f, 35);
        f.runAction(cc.sequence(
            cc.spawn(cc.moveTo(0.4, cc.p(B.x, B.y)).easing(cc.easeSineIn()), cc.scaleTo(0.4, (B.x < mid.x ? -1 : 1) * B.w / 150 * k * 1.1, B.w / 150 * k * 1.1)),
            cc.callFunc(function () { self._closeBox(b, kindName); }),
            cc.removeSelf()));
    },

    /** Hộp thứ b đóng: số "x/T" tăng, thanh tiến độ dài ra (update), hộp nảy + vòng loé + lấp lánh + icon món rơi vào hộp. */
    _closeBox: function (b, kindName) {
        if (b < this.boxDone) return;
        this.boxDone = b + 1;
        this.barTarget = this.boxDone / this.T;
        this.boxLabel.setText(this.boxDone + '/' + this.T);
        this._fitU(this.boxLabel, 150);
        var B = this._boxTarget(), u = this.u, ic = this.boxIcon;
        ic.stopAllActions();
        ic.setScale(ic._sx);
        ic.setOpacity(255);
        ASFx.squash(ic, ic._sx, ic._sy);
        ASFx.flash(this.stage, ASArt.fx('fx_ring', B.w * 1.6), B.x, B.y, 39, 0.4, 1.2, 0.4);
        ASFx.burst(this.stage, B.x, B.y, 5, function () { return ASArt.fx('fx_sparkle', 34 * u); }, 40, 80 * u);
        var it = ASArt.item(kindName, B.w * 0.7);
        it.setPosition(B.x, B.y + B.w * 0.55);
        this.stage.addChild(it, 38);
        it.runAction(cc.sequence(cc.spawn(cc.moveTo(0.22, cc.p(B.x, B.y)).easing(cc.easeSineIn()), cc.scaleTo(0.22, it._sx * 0.35)),
            cc.fadeOut(0.06), cc.removeSelf()));
        var ck = ASArt.fx('fx_check', B.w * 0.5);
        ck.setPosition(B.x + B.w * 0.32, B.y + B.w * 0.3);
        this.stage.addChild(ck, 41);
        ASFx.popIn(ck, 0.05, 0.3, ck._sx);
        ck.runAction(cc.sequence(cc.delayTime(0.7), cc.fadeOut(0.25), cc.removeSelf()));
        ASSound.play('shelf');
        if (this.tut && b === 0 && this.tutLabel) {
            var tl = this.tutLabel;
            this.tutLabel = null;
            tl.stopAllActions();
            tl.runAction(cc.sequence(cc.fadeOut(0.3), cc.removeSelf()));
        }
    },

    /** Hoàn tác món i: món phía trên nâng lại (moves), sprite khay bay cung ngược về chỗ cũ rồi món hiện lại trên cảnh. */
    _undoFx: function (i, moves) {
        var t = this.trayS[i], sp = this.spr[i], it = this.lv.items[i];
        delete this.trayS[i];
        if (moves.length) this._liftFx(moves);
        var y = this.geo.it[i].y, p = this._sp(it.x, y);
        sp.setPosition(it.x, 1920 - y);
        ASSound.play('undo');
        if (!t) { this._showItem(i); return; }
        t.stopActionByTag(77);
        var S = cc.p(t.getPositionX(), t.getPositionY()), h = 120 * this.u;
        var c1 = cc.p(S.x + (p.x - S.x) * 0.05, S.y + Math.max(h, (p.y - S.y) * 0.35)), c2 = cc.p(p.x - (p.x - S.x) * 0.15, p.y + h);
        t.setLocalZOrder(32);
        t.runAction(cc.sequence(cc.delayTime(moves.length ? 0.1 : 0),
            cc.spawn(cc.bezierTo(0.3, [c1, c2, p]).easing(cc.easeSineInOut()), cc.scaleTo(0.3, sp._sx * this.sig), cc.rotateTo(0.3, sp._rot),
                     cc.tintTo(0.3, sp._col.r, sp._col.g, sp._col.b)),
            cc.callFunc(this._undoLand.bind(this, i)),
            cc.removeSelf()));
    },

    _undoLand: function (i) { if (this.g.on[i] && !this.trayS[i]) this._showItem(i); },

    /** Món i hiện lại đúng chỗ của nó trên cảnh (nén nhẹ) + bóng. */
    _showItem: function (i) {
        var sp = this.spr[i];
        sp.stopAllActions();
        sp._falling = false;
        sp.setScale(sp._sx, sp._sy);
        sp.setRotation(sp._rot);
        sp.setOpacity(255);
        sp.setPosition(this.lv.items[i].x, 1920 - this.geo.it[i].y);
        sp.setVisible(true);
        ASFx.squash(sp, sp._sx, sp._sy);
        this._shadowTo(i, this.geo.it[i].y, 0, 0.12);
    },

    /** Khay còn 1 ô: viền khay đỏ nhấp nháy + ô cuối nhấp nháy + booster nhún (+ bong bóng gợi ý rewarded từ màn 8). */
    _warn: function () {
        var g = this.g, on = g.state === 'play' && g.cap - g.tray.length === 1, i;
        if (on === this.warnOn) return;
        this.warnOn = on;
        this.trayFrame.stopActionByTag(78);
        this.trayFrame.setColor(cc.color(255, 255, 255));
        this.warnFrame.stopActionByTag(78);
        this.warnFrame.setVisible(false);
        ASFx.stopLoop(this.warnIcon);
        this.warnIcon.setVisible(false);
        for (i = 0; i < this.slots.length; i++) { this.slots[i].stopActionByTag(78); this.slots[i].setOpacity(255); this.slots[i].setColor(cc.color(255, 255, 255)); }
        for (var k in this.boost) if (this.boost.hasOwnProperty(k)) ASFx.stopLoop(this.boost[k].node);
        if (!on) return;
        var a = cc.repeatForever(cc.sequence(cc.tintTo(0.35, 255, 90, 80), cc.tintTo(0.35, 255, 255, 255)));
        a.setTag(78);
        this.trayFrame.runAction(a);
        this.warnFrame.setVisible(true);
        this.warnFrame.setOpacity(0);
        var wf = cc.repeatForever(cc.sequence(cc.fadeTo(0.35, 255), cc.fadeTo(0.45, 70)));
        wf.setTag(78);
        this.warnFrame.runAction(wf);
        var last = this.slots[g.tray.length], lp = this._slotPos(Math.min(g.tray.length, g.cap - 1), g.cap);
        this.warnIcon.setVisible(true);
        this.warnIcon.setOpacity(255);
        this.warnIcon.setPosition(lp.x, lp.y + 120 * this.u);
        ASFx.popIn(this.warnIcon, 0, 0.3, this.warnIcon._sx);
        ASFx.bob(this.warnIcon, 8 * this.u, 0.9, 0);
        if (last) {
            last.setColor(cc.color(255, 170, 160));
            var b = cc.repeatForever(cc.sequence(cc.fadeTo(0.3, 90), cc.fadeTo(0.3, 255)));
            b.setTag(78);
            last.runAction(b);
        }
        var P = ASSave.get();
        for (k in this.boost) if (this.boost.hasOwnProperty(k) && P.unlocked[k]) ASFx.breathe(this.boost[k].node, 0.08, 0.7);
        this._say(ASText.T.oneLeft, this._yBot(ASArt.L.tray_y) + 150 * this.u);
        ASSound.play('warn');
        if (this.level >= 8 && !this.bubbleShown && P.unlocked.hint && (P.boost.hint | 0) <= 0) this._showBubble();
    },

    _say: function (str, y) { ASFx.toast(this, this.stage, str, 540, y, ASUi.Z - 10); },

    // ------------------------------------------------------------------ booster
    _useBooster: function (k) {
        var P = ASSave.get(), g = this.g, self = this;
        if (g.state !== 'play' || this.ended) return;
        if (!P.unlocked[k]) { this._say(ASText.fmt(ASText.T.locked, ASSave.UNLOCK[k]), this._yBot(ASArt.L.boost_y) + 170 * this.u); return; }
        if (k === 'undo' && !g.hist.length) { this._say(ASText.T.noUndo, this._yBot(ASArt.L.boost_y) + 170 * this.u); return; }
        if (k === 'slots' && this.slotsAdded >= 2) { this._say(ASText.T.maxSlots, this._yBot(ASArt.L.boost_y) + 170 * this.u); return; }
        if (ASSave.useBoost(k)) { this._applyBooster(k); this._refreshBoost(); return; }
        ASAds.rewarded('boost_' + k, function (got) {
            if (!got) { self._say(ASText.T.noVideo, self._yBot(ASArt.L.boost_y) + 170 * self.u); return; }
            if (self.g.state === 'play' && !self.ended) self._applyBooster(k);
        });
    },

    _applyBooster: function (k) {
        var g = this.g;
        ASAds.log('boost_' + k);
        ASSound.play('booster');
        ASFx.squash(this.boost[k].node);
        if (k === 'hint') { this._doHint(false); return; }
        if (k === 'undo') { this._clearHint(); g.undo(); this._apply(g.drainEvents()); return; }
        if (k === 'slots') { this.slotsAdded++; g.addSlots(1); this._apply(g.drainEvents()); }
    },

    /**
     * Gợi ý: món nên nhặt (ASBot.hint) + các món CÙNG LOẠI nhặt được, tổng tối đa 3 - số đã trong khay (ít nhất 1): mỗi món
     * có viền sáng (bản sao bóng phẳng vàng, phóng thêm ~9 px mỗi phía, ngay dưới món — món phía trước vẫn che đúng) nhấp
     * nháy + món nhún nhẹ; tay chỉ món đầu. Không có shader (harness) -> quầng fx_spot sau món.
     */
    _doHint: function (soft) {
        var g = this.g, i = ASBot.hint(g);
        if (i < 0) return;
        this._clearHint();
        var k = g.kind[i], need = Math.max(1, 3 - g.inTray(k)), set = [i], q, fx = [];
        for (q = 0; q < g.n && set.length < need; q++) if (q !== i && g.kind[q] === k && g.canPick(q)) set.push(q);
        this.hintI = i;
        this.hintSet = set;
        for (q = 0; q < set.length; q++) fx.push(this._glow(set[q]));
        var it = this.lv.items[i], side = Math.max(it.w, it.h);
        var hand = ASArt.fx('fx_hand', Math.max(90, 130 * this.sig));
        hand.setAnchorPoint(0.1, 0.27);
        var hp = this._sp(it.x + side * 0.12, this.geo.it[i].y + side * 0.1);
        hand.setPosition(hp.x, hp.y);
        this.stage.addChild(hand, 40);
        ASFx.popIn(hand, 0.05, 0.5, hand._sx);
        ASFx.bob(hand, 14 * this.sig, 0.7, 0);
        fx.push(hand);
        this._hintFx = fx;
        if (!soft) ASSound.play('hint');
    },

    /** Viền sáng gợi ý quanh món j (trong this.world, chỗ +2 của z món) + món nhún nhẹ (tag 79). */
    _glow: function (j) {
        var sp = this.spr[j], it = this.lv.items[j], gl = ASArt.item(this.lv.kinds[it.k]), r = 9;
        if (ASArt.flat(gl)) {
            gl.setColor(cc.color(255, 226, 92));
            gl._sx = sp._sx * (it.w + 2 * r) / it.w;
            gl._sy = sp._sy * (it.h + 2 * r) / it.h;
            gl.setScale(gl._sx, gl._sy);
            gl.setRotation(sp._rot);
            gl.setPosition(sp.getPositionX(), sp.getPositionY());
            this.world.addChild(gl, sp._ord - 1);
            gl.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.45, 120), cc.fadeTo(0.45, 255))));
        } else {
            gl = ASArt.fx('fx_spot', Math.max(it.w, it.h) * 1.5);
            gl.setPosition(sp.getPositionX(), sp.getPositionY());
            this.world.addChild(gl, sp._ord - 1);
            ASFx.breathe(gl, 0.08, 0.64);
        }
        var b = cc.repeatForever(cc.sequence(cc.scaleTo(0.4, sp._sx * 1.05, sp._sy * 1.05), cc.scaleTo(0.4, sp._sx, sp._sy)));
        b.setTag(79);
        sp.runAction(b);
        return gl;
    },

    _clearHint: function () {
        if (this.hintI < 0) return;
        var set = this.hintSet || [];
        for (var q = 0; q < set.length; q++) {
            var sp = this.spr[set[q]];
            sp.stopActionByTag(79);
            sp.setScale(sp._sx, sp._sy);
        }
        this.hintI = -1;
        this.hintSet = [];
        var fx = this._hintFx || [];
        this._hintFx = null;
        for (var k = 0; k < fx.length; k++) if (fx[k].getParent()) fx[k].removeFromParent(true);
    },

    _showBubble: function () {
        if (this.bubble) return;
        this.bubbleShown = true;
        var B = this.boost.hint, n = new cc.Node(), pill = ASArt.ui('pill_level', 280);
        n.addChild(pill, 0);
        var lb = ASArt.label(ASText.T.freeHint, 38);
        ASArt.fit(lb, 210);
        lb.setPosition(0, 3);
        n.addChild(lb, 1);
        var bd = ASArt.ui('icon_ad', 66);
        bd.setPosition(126, 34);
        n.addChild(bd, 2);
        var u = this.u;
        n.setPosition(B.x + 40 * u, B.y + 150 * u);
        this.stage.addChild(n, 60);
        n._sx = n._sy = u;
        n.setScale(u);
        ASFx.popIn(n, 0, 0.4, u);
        ASFx.bob(n, 8, 1.2, 0);
        this.bubble = n;
        this.bubbleBtn = { node: pill, x: B.x + 40 * u, y: B.y + 150 * u, w: 300 * u, h: 110 * u, on: true };
        this.bubbleT = 15;
    },

    _hideBubble: function () {
        var n = this.bubble;
        this.bubble = null;
        this.bubbleBtn = null;
        if (n && n.getParent()) n.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.15, 0.5), cc.fadeOut(0.15)), cc.removeSelf()));
    },

    _bubbleTap: function () {
        var self = this;
        this._hideBubble();
        ASAds.rewarded('bubble_hint', function (got) {
            if (!got) { self._say(ASText.T.noVideo, self._yBot(ASArt.L.boost_y) + 170 * self.u); return; }
            if (self.g.state === 'play' && !self.ended) self._doHint(false);
        });
    },

    // ------------------------------------------------------------------ thắng / thua
    _onWin: function () {
        var P = ASSave.get(), self = this;
        if (!this.devPick) {
            P.level = Math.max(P.level, this.level + 1);
            P.wins++;
        }
        ASSave.flush();
        ASAds.log('level_win');
        ASSound.play('win');
        if (this._banner) { ASAds.detachBanner(this); this._banner = false; }
        var u = this.u, ic = this.boxIcon;
        ASFx.rain(this.stage, function () { return ASArt.fx('fx_confetti', 150 * u); }, 10, 80, 1000, this.HH + 60, this.HH * 0.25, 860);
        ic.runAction(cc.sequence(cc.scaleTo(0.08, ic._sx * 1.22, ic._sy * 0.86), cc.scaleTo(0.12, ic._sx, ic._sy)));
        this.runAction(cc.sequence(cc.delayTime(0.4), cc.callFunc(function () {
            ASPopups.win(self, self.level, self.reward, self.lv.kinds, function () {
                ASAds.interAfter(self.level, 'win', function () { self.scene.startLevel(self.level + 1, self.devPick); });
            });
        })));
    },

    _onLose: function () {
        var self = this;
        ASAds.log('level_fail');
        ASSound.play('lose');
        ASPopups.lose(this, !this.revived, function () {
            self.revived = true;
            ASAds.log('revive');
            ASSound.play('revive');
            self.g.revive(2);
            self._apply(self.g.drainEvents());
        }, function () {
            ASAds.interAfter(self.level, 'retry', function () { self.scene.startLevel(self.level, self.devPick); });
        }, function () {
            ASAds.interAfter(self.level, 'home', function () { self.scene.toLobby(); });
        });
    },

    /** Nút BACK góc trên trái / phím back. */
    onBack: function () {
        if (ASUi.back(this)) return;
        var self = this;
        if (this.ended) return;
        ASPopups.leave(this, function () {
            ASAds.interAfter(self.level, 'leave', function () { self.scene.toLobby(); });
        });
    },

    addCoinsFx: function (n, delay) {
        var from = this.coinShown, to = ASSave.addCoins(n);
        this.coinShown = to;
        ASFx.countUp(this.coinLabel, from, to, 0.5, null, delay || 0);
    },

    update: function (dt) {
        // thanh tiến độ dài ra mượt (cả lúc thắng / có popup)
        if (this.barShown !== this.barTarget) {
            var dv = this.barTarget - this.barShown;
            this.barShown = Math.abs(dv) < 0.002 ? this.barTarget : this.barShown + dv * Math.min(1, dt * 7);
            this._setBar(this.barShown);
        }
        var g = this.g;
        if (g.state !== 'play' || this.ended || this.pops.length) return;
        var P = ASSave.get();
        P.playSec += dt;
        this.saveT += dt;
        if (this.saveT > 20) { this.saveT = 0; ASSave.flush(); }
        if (this.bubble) { this.bubbleT -= dt; if (this.bubbleT <= 0) this._hideBubble(); }
        if (this.hintI >= 0 || this.tut) { this.idle = 0; return; }
        this.idle += dt;
        if (this.idle >= 12) {
            this.idle = 0;
            if (this.autoHints < 3) { this.autoHints++; this._doHint(true); }
            else if (this.level >= 8 && !this.bubbleShown && (P.boost.hint | 0) <= 0 && P.unlocked.hint) this._showBubble();
        }
    }
});
