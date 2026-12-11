/**
 * Màn splash. Tách khỏi src/UI/GUIs.js ngày 2026-08-24 vì nó thuộc tầng
 * bootstrap.
 *
 * Màn này KHÔNG còn đợi CDN nữa. Từ hôm dời việc cập nhật xuống C++
 * (Classes/BootCdn.cpp), cả gói app đã tải và đã kết chuyển xong trước khi
 * `main.js` chạy dòng đầu tiên — nghĩa là trước khi file này tồn tại. Thanh
 * tiến trình lúc tải cũng là màn splash C++ (Classes/BootSplash.cpp) vẽ. Tới
 * đây thì chỉ còn một việc: chạy hiệu ứng cho hết 3.5 giây rồi dựng menu.
 *
 * Nó vẫn giữ việc init năm dịch vụ nền (định vị, remote config, analytics,
 * quảng cáo, IAP). Trước chúng init trong main.js, nhưng cả năm file đã xuống
 * tầng CDN nên ở main.js chúng chưa tồn tại. Xem bootServices().
 */

var GuiSplash = BaseGui.extend({
    ctor: function () {
        this.splashIcon = null;
        this.version = null;

        this.animDone = false;
        this.entered = false;

        this._super("res/GuiSplash.json");

        this.initGui();
    },

    initGui: function () {
        this.showVersion();

        // Init ngay t=0, không đợi gì cả — đây là điểm sớm nhất trong đời app mà
        // năm dịch vụ này tồn tại. JsonRemoteConfig cần trọn 3.5 giây hiệu ứng
        // để đi hết một vòng mạng trước khi enterApp() hỏi GameUtils.isReview().
        this.bootServices();

        // 06/10 ban doc (anh: "sua splash JS cho hop theme menu moi"): man kieu the dung o
        // GUIsPortrait.js (RP.initSplash), khop nhanh khung dung cua BootSplash.cpp.
        if (GameUtils.PORTRAIT_PORTAL && typeof RP !== 'undefined' && RP.initSplash) {
            RP.initSplash(this);
            return;
        }

        // 30/09 (anh: "splash don dieu, icon chi mot kieu"): moi lan mo mot bo
        // mau + mot kieu icon vao + mot kieu chu vao + mot cau tagline ngau
        // nhien, them nen gradient, hoa tiet, vong sang sau icon, sao lap lanh
        // va thanh nap o day man. Dong ho 3,5 s (TOTAL_TIME) tach han khoi hoat
        // canh: `scheduleOnce` goi `gotoNextGui`, hoat canh nao cung phai GON
        // trong 3,5 s chu khong duoc keo dai no (xem chu thich TOTAL_TIME).
        this.W = cc.winSize.width;
        this.H = cc.winSize.height;
        this.theme = GuiSplash.pickTheme();
        var title = this.detachTitle();
        this.buildScene();
        var landAt = this.runIconIntro();
        this.runTitleIntro(title, landAt);
        this.scheduleOnce(this.gotoNextGui.bind(this), GuiSplash.TOTAL_TIME);
    },

    /* == canh nen ========================================================= */

    /** Nen gradient toi cung ho mau, hoa tiet mo, vong sang sau icon, sao lap lanh, thanh nap. */
    buildScene: function () {
        var t = this.theme, W = this.W, H = this.H, i;
        // Nen: gradient doc tu mau dam (tren) xuong gan den (duoi) - toi de icon noi.
        var bg = new cc.LayerGradient(t.top, t.bottom, cc.p(0, -1));
        bg.setContentSize(cc.size(W, H));
        this.addChild(bg, -10);

        // Hoa tiet mo (cham / soc cheo / khong), ve MOT lan bang DrawNode.
        if (t.pattern) {
            var pn = new cc.DrawNode(), pc = t.patCol;
            if (t.pattern === 'dots') {
                for (var x = 20; x < W; x += 40) for (var y = 20; y < H; y += 40) pn.drawDot(cc.p(x, y), 2, pc);
            } else {
                for (i = -H; i < W; i += 64) pn.drawPoly([cc.p(i, 0), cc.p(i + 14, 0), cc.p(i + 14 + H, H), cc.p(i + H, H)], pc, 0, pc);
            }
            this.addChild(pn, -9);
        }

        // Vong sang mem sau icon: 7 dia dong tam, alpha thap, nhun cham.
        var icon = this.splashIcon;
        var ix = icon.getPositionX(), iy = icon.getPositionY();
        var glow = new cc.DrawNode();
        var R = Math.min(W, H) * 0.30;
        for (i = 0; i < 7; i++) {
            glow.drawDot(cc.p(0, 0), R * (1 - i * 0.12), cc.color(t.glow.r, t.glow.g, t.glow.b, 10 + i * 2));
        }
        glow.setPosition(ix, iy);
        this.addChild(glow, -5);
        // 30/09: theme den tu man C++ (BootSplash) thi vong sang da no san o do,
        // bat dau ngay o 1 va chi nhun; tu chon thi no ra tu 0,6 nhu truoc.
        // RepeatForever o NGOAI CUNG (memory cc-repeatforever-ngoai-cung).
        var growWait = t.fromCpp ? 0 : GuiSplash.DROP_DELAY + 0.6;
        if (t.fromCpp) {
            glow.setScale(1);
        } else {
            glow.setScale(0.6);
            glow.runAction(cc.sequence(cc.delayTime(GuiSplash.DROP_DELAY),
                                       cc.scaleTo(0.6, 1).easing(cc.easeSineOut())));
        }
        glow.runAction(cc.repeatForever(cc.sequence(
            cc.delayTime(growWait),
            cc.scaleTo(0.9, 1.08).easing(cc.easeSineInOut()),
            cc.scaleTo(0.9, 1.0).easing(cc.easeSineInOut()))));
        this._glow = glow;

        // Sao lap lanh: 16 ngoi sao nho, moi ngoi mot nhip hien / tat rieng.
        // 30/09: vi tri / co / nhip lay tu LCG voi `t.seed` - CUNG THU TU GOI voi
        // BootSplash.cpp (x, y, co, cho, giu, xoay) nen khi seed den tu C++ thi sao
        // trung tung pixel voi man C++ dang hien. Vung ne tinh theo (W/2, H*0.55)
        // chu khong theo vi tri icon that, cung ly do.
        var rnd = GuiSplash.lcg(t.seed), ax = W / 2, ay = H * 0.55;
        for (i = 0; i < 16; i++) {
            var st = new cc.Sprite('res/start/star.png');
            var sx = rnd() * W, sy = H * 0.12 + rnd() * H * 0.82;
            var sc = 0.05 + rnd() * 0.09;
            var wait = rnd() * 1.4, hold = 0.5 + rnd() * 1.2, rot = rnd() * 90;
            if (Math.abs(sx - ax) < W * 0.22 && Math.abs(sy - ay) < H * 0.34) { sx = (sx < ax) ? sx - W * 0.22 : sx + W * 0.22; }
            if (sx < 10 || sx > W - 10) sx = Math.max(10, Math.min(W - 10, sx));
            st.setPosition(sx, sy);
            st.setScale(0.01);
            st.setOpacity(0);
            st.setColor(t.star);
            st.setRotation(rot);
            this.addChild(st, 4);
            st.runAction(cc.repeatForever(cc.sequence(
                cc.delayTime(wait),
                cc.spawn(cc.fadeTo(0.35, 230), cc.scaleTo(0.35, sc).easing(cc.easeSineOut()), cc.rotateBy(0.35, 45)),
                cc.delayTime(hold * 0.4),
                cc.spawn(cc.fadeTo(0.45, 0), cc.scaleTo(0.45, 0.01).easing(cc.easeSineIn()), cc.rotateBy(0.45, 45)),
                cc.delayTime(hold))));
        }

        // Thanh nap o day man: ray mo + phan day chay tu 0 -> 100% trong 3,5 s.
        var bw = Math.round(W * 0.34), bh = 6, bx = Math.round((W - bw) / 2), by = 30;
        var track = new cc.DrawNode();
        track.drawRect(cc.p(bx, by), cc.p(bx + bw, by + bh), cc.color(255, 255, 255, 40), 0, cc.color(255, 255, 255, 40));
        this.addChild(track, 5);
        var fill = new cc.DrawNode();
        fill.drawRect(cc.p(0, 0), cc.p(bw, bh), t.accent, 0, t.accent);
        fill.setPosition(bx, by);
        fill.setScaleX(0.001);
        this.addChild(fill, 6);
        fill.runAction(cc.scaleTo(GuiSplash.TOTAL_TIME - 0.15, 1, 1));
        // 01/10 (ban Card Games bo font 8-bit): Paytone One 34 - PHAI KHOP kNoteSize
        // trong BootSplash.cpp. Chu hoa cao 23 (bang 42 cu cua 8-bit). Khe 31
        // (kNoteGap) giu chan chu cach mep tren thanh nap ~17 nhu ban 8-bit.
        var ld = new cc.LabelTTF('LOADING', res.FONT_UI, 34);
        ld.setColor(t.accent);
        ld.setOpacity(170);
        ld.setPosition(W / 2, by + bh + 31);
        this.addChild(ld, 6);
        this._lbLoad = ld;
        var n = 0;
        ld.runAction(cc.repeatForever(cc.sequence(
            cc.callFunc(function () { n = (n + 1) % 4; ld.setString('LOADING' + ['', '.', '..', '...'][n]); }),
            cc.delayTime(0.3))));
    },

    /* == icon vao ========================================================= */

    /**
     * Mot trong nam kieu vao, chon ngau nhien. Tra ve thoi diem (giay ke tu bay
     * gio) icon "cham dat" de chu vao dung nhip. Sau khi vao, icon troi len
     * xuong nhe (idle) cho toi khi het 3,5 s.
     */
    runIconIntro: function () {
        var icon = this.splashIcon, self = this;
        var kind = Math.floor(Math.random() * 7);
        var x = icon.getPositionX(), y = icon.getPositionY();
        var D = GuiSplash.DROP_DELAY, land, seq;
        var idle = cc.callFunc(function () {
            self.burstRing();
            icon.runAction(cc.repeatForever(cc.sequence(
                cc.moveBy(1.1, 0, 9).easing(cc.easeSineInOut()),
                cc.moveBy(1.1, 0, -9).easing(cc.easeSineInOut()))));
        });
        if (kind === 0) {
            // Roi tu tren xuong roi nhun nhu pudding (kieu goc).
            this.runDropAndJiggle();
            land = D + GuiSplash.DROP_TIME;
            icon.runAction(cc.sequence(cc.delayTime(land + GuiSplash.JIGGLE_TIME), idle));
            this._introKind = kind;
            return land;
        }
        if (kind === 1) {
            // Bung ra tu tam.
            icon.setScale(0.01);
            seq = [cc.delayTime(D), cc.scaleTo(0.42, 1.16).easing(cc.easeBackOut()),
                   cc.scaleTo(0.10, 0.94), cc.scaleTo(0.10, 1.0)];
            land = D + 0.42;
        } else if (kind === 2) {
            // Xoay vao: quay 1,5 vong tu nho toi to.
            icon.setScale(0.01);
            icon.setRotation(-540);
            seq = [cc.delayTime(D),
                   cc.spawn(cc.rotateTo(0.7, 0).easing(cc.easeOut(2.6)), cc.scaleTo(0.7, 1).easing(cc.easeOut(2))),
                   cc.scaleTo(0.08, 1.1, 0.92), cc.scaleTo(0.10, 1.0, 1.0)];
            land = D + 0.7;
        } else if (kind === 3) {
            // Truot tu trai vao, nghieng roi dung thang, vuot nhe qua tam.
            icon.setPosition(-icon.width, y);
            icon.setRotation(-24);
            seq = [cc.delayTime(D),
                   cc.spawn(cc.moveTo(0.55, x, y).easing(cc.easeBackOut()), cc.rotateTo(0.55, 0).easing(cc.easeOut(2))),
                   cc.scaleTo(0.08, 0.94, 1.06), cc.scaleTo(0.10, 1.0, 1.0)];
            land = D + 0.55;
        } else if (kind === 4) {
            // Lat nhu la bai: mong -> day -> mong -> day.
            icon.setScale(0.01, 1);
            seq = [cc.delayTime(D), cc.scaleTo(0.22, 1, 1).easing(cc.easeSineOut()),
                   cc.scaleTo(0.14, 0.12, 1.04), cc.scaleTo(0.18, 1, 1).easing(cc.easeSineOut()),
                   cc.scaleTo(0.08, 1.06, 0.95), cc.scaleTo(0.10, 1, 1)];
            land = D + 0.22 + 0.14 + 0.18;
        } else if (kind === 5) {
            // Nay tu DUOI len: vot qua tam mot nhip roi roi ve, keo dai luc bay.
            icon.setPosition(x, -icon.height);
            icon.setScale(0.9, 1.12);
            seq = [cc.delayTime(D),
                   cc.moveTo(0.42, x, y + 70).easing(cc.easeOut(2.2)),
                   cc.spawn(cc.moveTo(0.22, x, y).easing(cc.easeIn(1.6)), cc.scaleTo(0.22, 1.0, 1.0)),
                   cc.scaleTo(0.07, 1.14, 0.88), cc.scaleTo(0.12, 1.0, 1.0)];
            land = D + 0.42 + 0.22;
        } else {
            // Lao tu xa toi: rat to va mo -> co ve dung co, nhu may quay dolly.
            icon.setScale(3.2);
            icon.setOpacity(0);
            seq = [cc.delayTime(D),
                   cc.spawn(cc.scaleTo(0.55, 1).easing(cc.easeOut(3)), cc.fadeIn(0.3)),
                   cc.scaleTo(0.08, 0.93), cc.scaleTo(0.10, 1.0)];
            land = D + 0.55;
        }
        seq.push(idle);
        icon.runAction(cc.sequence(seq));
        this._introKind = kind;
        return land;
    },

    /** Vong tron no ra tu icon luc cham dat, roi bien mat. */
    burstRing: function () {
        var icon = this.splashIcon, t = this.theme;
        var ring = new cc.DrawNode();
        // drawCircle co BAY tham so (memory drawcircle-bay-tham-so).
        ring.drawCircle(cc.p(0, 0), 70, 0, 48, false, 3, cc.color(t.accent.r, t.accent.g, t.accent.b, 170));
        var ax = icon.getAnchorPoint();
        ring.setPosition(icon.getPositionX(), icon.getPositionY() + (0.5 - ax.y) * icon.height * icon.getScaleY());
        ring.setScale(0.5);
        this.addChild(ring, 3);
        ring.runAction(cc.sequence(cc.scaleTo(0.5, 3.2).easing(cc.easeSineOut()), cc.removeSelf()));
        var ring2 = new cc.DrawNode();
        ring2.drawCircle(cc.p(0, 0), 70, 0, 48, false, 2, cc.color(255, 255, 255, 110));
        ring2.setPosition(ring.getPositionX(), ring.getPositionY());
        ring2.setScale(0.5);
        this.addChild(ring2, 3);
        ring2.runAction(cc.sequence(cc.delayTime(0.12), cc.scaleTo(0.5, 2.6).easing(cc.easeSineOut()), cc.removeSelf()));
    },

    /* == chu vao ========================================================== */

    /** Chu "Retro Games" + tagline vao sau khi icon cham dat, mot trong ba kieu. */
    runTitleIntro: function (title, landAt) {
        var t = this.theme, W = this.W;
        var kind = Math.floor(Math.random() * 3);
        // 01/10: Paytone One 32 (chu hoa 22, bang 39 cu cua font 8-bit).
        var tag = new cc.LabelTTF(t.tagline, res.FONT_UI, 32);
        tag.setColor(t.accent);
        tag.setOpacity(0);
        var ty = title ? title.getPositionY() : this.H * 0.36;
        // 01/10: tieu de Paytone 88 tam hop o ty, chan chu o ty - 36,5. Tagline vao
        // xong troi len 8 (moveBy ben duoi) nen dat ty - 77: dung yen o ty - 69,
        // dinh chu hoa cach chan tieu de ~24.
        tag.setPosition(W / 2, ty - 77);
        this.addChild(tag, 4);
        tag.runAction(cc.sequence(cc.delayTime(landAt + 0.45), cc.spawn(cc.fadeTo(0.4, 220), cc.moveBy(0.4, 0, 8).easing(cc.easeSineOut()))));
        if (!title) return;
        title.setOpacity(0);
        var tx = title.getPositionX();
        if (kind === 0) {
            // Hien dan + troi len.
            title.setPositionY(ty - 26);
            title.runAction(cc.sequence(cc.delayTime(landAt), cc.spawn(cc.fadeIn(0.4), cc.moveTo(0.4, tx, ty).easing(cc.easeSineOut()))));
        } else if (kind === 1) {
            // Bung ra.
            title.setScale(0.2);
            title.runAction(cc.sequence(cc.delayTime(landAt), cc.spawn(cc.fadeIn(0.25), cc.scaleTo(0.45, 1).easing(cc.easeBackOut()))));
        } else {
            // Truot tu phai vao.
            title.setPositionX(tx + W * 0.25);
            title.runAction(cc.sequence(cc.delayTime(landAt), cc.spawn(cc.fadeIn(0.3), cc.moveTo(0.45, tx, ty).easing(cc.easeBackOut()))));
        }
    },

    /**
     * "Version 1.4.2 - CDN 7" — số sau là `version` của gói CDN đang chạy, tăng
     * một nấc mỗi lần đẩy. Cần nó vì hai máy cùng cài một APK vẫn có thể đang
     * chạy hai bản code khác nhau; không hiện ra thì nhìn màn hình không đoán
     * nổi máy đã ăn bản vá chưa.
     *
     * Chưa đẩy lần nào, hoặc bộ gác vừa vứt một bản hỏng, thì cdnVersion() trả 0
     * và phần đuôi biến mất — nhãn về đúng dạng cũ.
     *
     * Độ mờ của nhãn KHÔNG nằm ở đây mà ở trường `Alpha` của node `version` trong
     * res/GuiSplash.json (và bản nguồn UI/cocosstudio/GuiSplash.csd — sửa một cái
     * phải sửa cả cái kia, xem tài liệu vận hành mục 9.3). Bản đầu để 63/255, mờ
     * tới mức trên máy thật gần như không đọc ra số hiệu — mà đó lại đúng là thứ
     * cần đọc để biết máy đã ăn bản vá CDN chưa. Nay 200/255.
     */
    showVersion: function () {
        var s = "Version " + NativeUtils.getVersionName();
        var cdn = CdnUpdater.cdnVersion();
        // Nối liền "-v8" thay vì " - CDN 8": bản cũ có dấu cách hai bên nên nhãn dài
        // ra, rớt xuống hai dòng. Bỏ chữ "CDN" và khoảng trắng, chỉ giữ chữ "v" +
        // số bản CDN đang chạy — vẫn đủ để nhìn máy đã ăn bản vá nào.
        if (cdn) s += "-v" + cdn;
        this.version.setString(s);
        // Khung nhãn trong GuiSplash.json rộng 400px, vừa đủ "Version 1.0"; thêm
        // "-v10" là tràn nên ccui.Text tự bọc xuống hai dòng. File .json nướng trong
        // APK (không đi qua portal) nên không nới khung động được — thay vào đó tắt
        // bọc dòng để nhãn tự co theo chữ, luôn một dòng. Neo phải (1,0.5) giữ mép
        // phải dính góc màn như cũ.
        this.version.ignoreContentAdaptWithSize(true);
    },

    // Dong chu "Retro Games" trong GuiSplash.json la CON cua splashIcon. De
    // nguyen thi moi lan bop/keo tay cam se bop/keo luon dong chu - chu rong
    // 1750px nen bien dang thay ro. Tach ra lam anh em cua splashIcon, giu
    // nguyen vi tri cu tren man hinh.
    detachTitle: function () {
        var title = this.splashIcon.getChildByName("lbClassicGame");
        if (!title)
            return null;

        var world = this.splashIcon.convertToWorldSpace(title.getPosition());
        title.retain();
        title.removeFromParent(false);
        this._rootNode.addChild(title);
        title.setPosition(this._rootNode.convertToNodeSpace(world));
        title.release();
        return title;
    },

    // Tay cam roi tu tren xuong roi nhun tat dan nhu mieng puding (kieu 0 cua
    // runIconIntro). 30/09: chu vao do runTitleIntro lo, het gio do scheduleOnce
    // trong initGui lo - ham nay chi con hoat canh icon.
    runDropAndJiggle: function () {
        var icon = this.splashIcon;

        // Doi diem tua xuong day anh: voi neo (0.5, 0.5) thi luc bop anh co lai
        // ca hai dau, trong nhu bi hut vao giua chu khong phai dap xuong san.
        // Bu lai toa do Y dung nua chieu cao de cho dung yen khong doi.
        var restY = icon.getPositionY() - icon.height * icon.getAnchorPoint().y;
        icon.setAnchorPoint(0.5, 0);
        icon.setPositionY(restY);

        var x = icon.getPositionX();
        icon.setPositionY(restY + GuiSplash.DROP_HEIGHT);

        icon.runAction(cc.sequence(
            cc.delayTime(GuiSplash.DROP_DELAY),
            cc.moveTo(GuiSplash.DROP_TIME, x, restY).easing(cc.easeIn(2.5)),
            // Cham san lan 1: bep det roi bat nguoc len.
            cc.scaleTo(0.08, 1.28, 0.72),
            cc.spawn(
                cc.moveBy(0.16, 0, GuiSplash.HOP_HEIGHT).easing(cc.easeOut(2)),
                cc.scaleTo(0.16, 0.88, 1.14)
            ),
            cc.spawn(
                cc.moveBy(0.14, 0, -GuiSplash.HOP_HEIGHT).easing(cc.easeIn(2)),
                cc.scaleTo(0.14, 1.0, 1.0)
            ),
            // Cham san lan 2 nhe hon, roi rung tat dan cho ra do dan hoi.
            cc.scaleTo(0.07, 1.15, 0.85),
            cc.scaleTo(0.10, 0.94, 1.07),
            cc.scaleTo(0.09, 1.05, 0.96),
            cc.scaleTo(0.08, 0.98, 1.02),
            cc.scaleTo(0.08, 1.0, 1.0)
        ));
    },

    /** Hiệu ứng chạy xong. */
    gotoNextGui: function () {
        this.animDone = true;
        this.enterApp();
    },

    /**
     * Init năm dịch vụ nền. Từng nằm ở cuối main.js; dời lên đây vì cả năm đã
     * xuống tầng CDN, ở main.js chúng chưa tồn tại.
     *
     * Bọc try/catch từng cái: một dịch vụ ném lỗi thì bốn cái kia vẫn phải
     * chạy, và tuyệt đối không được kéo theo cả màn splash.
     *
     * THỨ TỰ có ràng buộc: Analytics phải đứng sau JsonRemoteConfig, vì nó đọc
     * khoá và host từ đó — chạy trước là nó tự tắt và mất luôn `app_open`.
     */
    bootServices: function () {
        var boot = [
            function () { Geolocation.getInstance().init(); },
            function () { JsonRemoteConfig.getInstance().init(); },
            function () { Analytics.init(); },
            function () { MyGameAds.getInstance().init(); },
            function () { InAppPurchase.getInstance().init(); }
        ];
        for (var i = 0; i < boot.length; i++) {
            try {
                boot[i]();
            } catch (e) {
                cc.error("GuiSplash.bootServices: dich vu thu " + i + " loi: " + e);
            }
        }
    },

    /**
     * Hiệu ứng đã chạy xong. Giữ cờ `entered` dù giờ chỉ còn một đường gọi vào:
     * gotoNextGui đứng trong một cc.sequence, và một action chạy lại (scene bị
     * dựng lại, hàm bị gọi tay) là dựng menu chồng lên menu.
     */
    enterApp: function () {
        if (this.entered || !this.animDone) return;
        this.entered = true;

        // Nhánh review: người dùng cũ đi thẳng menu thường, không hỏi isReview().
        var oldUser = GameUtils.isUserPlayedOldVersion();
        var inReview = !oldUser && GameUtils.isReview();
        // Phiên một game quyết TRƯỚC khi dựng màn (anh 11/12): iPhone review không có reviewTabs vốn mở Thư viện game iOS
        // (IOSLibraryUI.js) thay lưới pixel, mà màn đó không có đường mở game chủ -> phiên một game dựng menu review
        // (splash vẫn đè lên, không ai thấy). Ngoài phiên một game: y như cũ.
        var single = GameUtils.shouldOpenMainGameOnly(inReview, oldUser);
        if (inReview && !single && typeof IOSLibraryUI !== "undefined" && IOSLibraryUI.shouldUse())
            IOSLibraryUI.open();
        else if (inReview)
            gv.guiMgr.addGui(GameUtils.PORTRAIT_PORTAL ? new GuiCasualGamesPortrait() : new GuiCasualGames(),
                             GuiId.CASUAL_GAMES, LayerId.LAYER_GUI);
        else
            gv.guiMgr.addGui(new GuiStart(), GuiId.START, LayerId.LAYER_GUI);

        // Menu dựng xong không ném exception = gói CDN chạy được. Hạ cờ chống
        // sập. Tới được dòng này nghĩa là main.js/project.json/jsList của gói
        // tải về đều lành. Quên gọi thì BootCdn.cpp vứt gói sau hai lần mở app.
        CdnUpdater.cdnBooted();

        // Tới được đây nghĩa là boot đã xong thật: menu dựng được, cấu hình từ xa đã
        // về, code CDN đã nạp. Từ giờ Java mới được phép mở game.
        NativeUtils.onBootComplete();
        // Người dùng bấm notification lúc app đang tắt hẳn thì lệnh mở game đã bị hoãn
        // lại từ onResume (chạy trước đây 3.5 giây). Giờ chạy nó.
        NativeUtils.openPendingGameIfAny();

        // 11/12 (anh): phiên một game (iOS review offline, hoặc nhánh review + KV alwaysOpenMainGame) - vào thẳng game chủ, không thấy menu; thoát game là thoát app
        // (GameUtils.backToMainScene). Menu vẫn dựng ở trên vì đường mở game (tải CDN, quay máy) nằm ở đó,
        // nhưng splash đứng đè lên và nuốt chạm tới lúc scene game chạy.
        if (single) {
            this.enterMainGameOnly();
            return;
        }

        // Game chủ của bản app (GameUtils.MAIN_GAME_SCENE): lần mở đầu vào thẳng game, thoát ra
        // là menu vừa dựng ở trên. Hoãn một nhịp cho menu vào việc xong và splash gỡ hẳn.
        if (GameUtils.MAIN_GAME_SCENE) {
            setTimeout(function () {
                var menu = gv.guiMgr.getGuiById(GuiId.CASUAL_GAMES);
                if (!menu) {
                    var start = gv.guiMgr.getGuiById(GuiId.START);
                    menu = start && start.guiRetroGames;
                }
                if (menu && menu.openMainGameOnce) menu.openMainGameOnce();
                else cc.log("GuiSplash: chua dung menu, bo luot mo game chu");
            }, 0);
        }

        this.destroy();
    },

    /**
     * Phiên một game (GameUtils.shouldOpenMainGameOnly). Splash giữ nguyên, đứng trên menu vừa dựng; game chủ mở
     * ở nhịp sau. reveal: gỡ splash (lúc scene game sắp chạy, hoặc game phải tải nên cần thấy tiến độ ở ô).
     * fail: không mở nổi game chủ -> gỡ splash, hạ cờ một game, app chạy như thường (menu + popup thử lại).
     */
    enterMainGameOnly: function () {
        GameUtils.SINGLE_MAIN_GAME = true;
        this.setLocalZOrder(100000);
        var self = this, gone = false;
        var reveal = function () {
            if (gone) return;
            gone = true;
            self.destroy();
        };
        var auto = {
            reveal: reveal,
            fail: function () {
                cc.log("GuiSplash: khong mo duoc game chu, ve menu nhu app thuong");
                GameUtils.SINGLE_MAIN_GAME = false;
                reveal();
            }
        };
        setTimeout(function () {
            var menu = gv.guiMgr.getGuiById(GuiId.CASUAL_GAMES);
            if (!menu) {
                var start = gv.guiMgr.getGuiById(GuiId.START);
                menu = start && start.guiRetroGames;
            }
            if (menu && menu.openMainGame) menu.openMainGame(auto);
            else auto.fail();
        }, 0);
    }
});

// Man splash phai song DU 3.5 giay: GameUtils.isReview() doc cau hinh tai ve tu
// Cloudflare, ban cu de fadeIn(1.5) + delayTime(2) vua tron 3.5 giay do. Rut
// ngan lai la co nguy co cau hinh chua ve kip -> nguoi duyet cua Google thay
// game that. Hieu ung roi + nhun phai nam GON trong 3.5 giay, khong duoc lam
// tong thoi luong ngan di. Xem tai lieu van hanh muc 4.1.
GuiSplash.TOTAL_TIME = 3.5;   // 30/09: APK seed v103 - splash C++ + JS cung bo mau
// Hoãn đủ lâu để khung hình đầu tiên trôi qua rồi mới thả tay cầm xuống.
//
// Vài nhịp đầu sau khi mở app là nặng nhất cả phiên: dựng scene, đọc
// GuiSplash.json, nạp texture lên GPU, cộng thêm bootServices() vừa dựng năm
// dịch vụ nền ngay dòng trên. Cocos tính action theo delta time, nên một nhịp
// kéo dài 200ms khiến moveTo nhảy cóc một quãng lớn — nhìn ra đúng cái giật lúc rơi. Chờ hết
// đoạn nặng đó thì phần rơi chạy trên delta time đều, hết giật.
//
// 0.15 -> 0.6 giây. Tổng vẫn ghim 3.5 giây vì restTime() tự trừ phần dôi ra;
// còn dư 1.68 giây nên chưa chạm trần (xem chú thích TOTAL_TIME ở trên).
GuiSplash.DROP_DELAY = 0.6;
GuiSplash.DROP_TIME = 0.42;
GuiSplash.DROP_HEIGHT = 760;    // du de tay cam nam han ngoai man hinh luc bat dau
GuiSplash.HOP_HEIGHT = 90;
// Tong thoi luong cac buoc bop/keo trong runDropAndJiggle (khong ke delay cuoi).
GuiSplash.JIGGLE_TIME = 0.08 + 0.16 + 0.14 + 0.07 + 0.10 + 0.09 + 0.08 + 0.08;
GuiSplash.restTime = function () {
    return Math.max(0, GuiSplash.TOTAL_TIME - GuiSplash.DROP_DELAY
        - GuiSplash.DROP_TIME - GuiSplash.JIGGLE_TIME);
};

/** HSL -> cc.color (h 0..360, s/l 0..1). */
GuiSplash.hsl = function (h, s, l) {
    h = ((h % 360) + 360) % 360;
    var c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = l - c / 2;
    var r = 0, g = 0, b = 0;
    if (h < 60) { r = c; g = x; } else if (h < 120) { r = x; g = c; } else if (h < 180) { g = c; b = x; }
    else if (h < 240) { g = x; b = c; } else if (h < 300) { r = x; b = c; } else { r = c; b = x; }
    return cc.color(Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255), 255);
};

// Tagline: giu ASCII (chu hoa, dau cham, gach ngang) cho chac moi font.
GuiSplash.TAGLINES = [
    'CARDS - PUZZLES - RETRO CONSOLES',
    'TAP. PLAY. RELIVE.',
    'OLD SCHOOL FUN IN YOUR POCKET',
    'SHUFFLE UP AND DEAL',
    'PRESS START TO REMEMBER',
    'CLASSICS NEVER GET OLD',
    'YOUR POCKET ARCADE',
    'DEAL ME IN',
    'NO QUARTERS NEEDED',
    'PIXELS. CARDS. GOOD TIMES.',
    'INSERT COIN? NOT ANYMORE.',
    'GAME ON, ANYWHERE'
];

/**
 * Bo mau ngau nhien moi lan mo: mot hue chinh cho nen (toi, tram), mau nhan
 * lech 40 do sang hon cho thanh nap / tagline / vong no, mau sao trang am.
 */
/**
 * LCG dung chung voi BootSplash.cpp: x = (x*1103515245 + 12345) & 0x7fffffff,
 * tra x / 0x7fffffff. Math.imul cho dung phep nhan 32 bit nhu C++.
 */
GuiSplash.lcg = function (seed) {
    var x = seed >>> 0;
    return function () {
        x = (Math.imul(x, 1103515245) + 12345) & 0x7fffffff;
        return x / 0x7fffffff;
    };
};

GuiSplash.pickTheme = function () {
    // 30/09: man C++ (BootSplash.cpp) da chon hue / hoa tiet / seed sao va dua
    // sang qua `__boot.splash` - dung lai y nguyen de nen + sao trung tung pixel
    // voi cai dang hien tren man, mối nối C++ -> JS khong nhay. APK cu khong co
    // thi tu chon nhu truoc.
    var bs = (typeof __boot !== 'undefined' && __boot && __boot.splash) ? __boot.splash : null;
    var fromCpp = !!(bs && typeof bs.hue === 'number' && bs.seed);
    var hue = fromCpp ? bs.hue : Math.random() * 360;
    var pats = [null, 'dots', 'diag'];
    var pattern = fromCpp ? (bs.pattern === 'dots' || bs.pattern === 'diag' ? bs.pattern : null)
                          : pats[Math.floor(Math.random() * pats.length)];
    var seed = fromCpp ? (bs.seed >>> 0) : ((Math.random() * 2147483647) | 1);
    var accent = GuiSplash.hsl(hue + 40, 0.75, 0.62);
    return {
        hue: hue,
        seed: seed,
        fromCpp: fromCpp,
        top: GuiSplash.hsl(hue, 0.45, 0.17),
        bottom: GuiSplash.hsl(hue + 15, 0.55, 0.05),
        patCol: cc.color(255, 255, 255, 14),
        pattern: pattern,
        glow: GuiSplash.hsl(hue + 20, 0.7, 0.55),
        accent: accent,
        star: cc.color(255, 244, 200),
        tagline: GuiSplash.TAGLINES[Math.floor(Math.random() * GuiSplash.TAGLINES.length)]
    };
};
