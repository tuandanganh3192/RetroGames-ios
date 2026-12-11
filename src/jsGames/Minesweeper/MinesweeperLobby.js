/**
 * MinesweeperLobby.js — sảnh chọn cấp độ.
 *
 * ══ VÌ SAO TÁCH RA MỘT MÀN RIÊNG ════════════════════════════════════════════
 *
 * Bản cũ nhét menu vào chính màn chơi: trạng thái MS_STATE.MENU vẽ đè bốn nút lên
 * trên bàn cờ, cùng một layer, cùng một hàm vẽ, cùng một listener chạm. Ba hậu quả:
 *
 *   - Toạ độ bốn nút gõ cứng [210,125] theo khung 800x500, mà khung ngang của repo
 *     này là FIXED_HEIGHT — bề ngang dôi theo tỉ lệ máy. Trên máy 20:9 (W≈1111) bốn
 *     nút dồn hết về nửa trái màn.
 *   - Mọi nhánh trong _onTouch, update, _draw đều phải hỏi "đang ở MENU hay đang
 *     chơi?" trước khi làm gì.
 *   - Muốn hiện kỷ lục, số ván, hay hình bàn cờ thu nhỏ thì phải dựng thêm node
 *     trong màn chơi rồi nhớ ẩn chúng đi khi vào ván.
 *
 * Tách hẳn ra thì mỗi layer chỉ còn một việc, và bộ chuyển ở
 * MinesweeperGameController lo phần thay màn.
 *
 * ══ SẢNH KHÔNG CÓ BANNER ════════════════════════════════════════════════════
 *
 * onEnter gọi hideBanner. Phải gọi TAY, vì CasualAds.detachBanner chỉ gỡ cái listener
 * báo chiều cao chứ KHÔNG ẩn View banner bên Android — rời màn chơi mà không gọi thì
 * banner còn nguyên trên màn sảnh, và nó nằm đúng chỗ nút PLAY.
 *
 * ══ MỞ KHOÁ DẦN ════════════════════════════════════════════════════════════
 *
 * Chỉ EASY mở sẵn; thắng cấp nào mở cấp kế tiếp (MSProfile.unlockNext). Thẻ chưa mở
 * dùng tấm gỗ tối, bàn mini tối một bậc và đeo ổ khoá to giữa bàn — không phải thẻ
 * thường giảm độ trong suốt, vì thẻ mờ vẫn đọc ra là "bấm được nhưng chưa chọn".
 *
 * Mọi hoạt cảnh của sảnh (vào sảnh, vòng lặp nhẹ, mở khoá, nhắn nhanh — xem _playIntro, nhịp ở MS_FX) chạy bằng
 * cc.Action trên chính node của nó, không phải scheduleOnce: mỗi scheduleOnce là một JSScheduleWrapper, và bốn cái
 * sinh ra rồi bỏ đó mỗi lần vào sảnh là đường thẳng tới SIGSEGV giữa phiên chơi.
 */

var MinesweeperLobby = cc.Layer.extend({

    /** @param onPlay  hàm nhận chỉ số cấp độ, do controller truyền vào. */
    ctor: function (onPlay) {
        this._super();
        this._onPlay = onPlay;

        var s = cc.director.getWinSize();
        this._W = s.width;
        this._H = s.height;

        // Popups.js đọc hai thứ này để khoác đúng tông của game. Đặt trước mọi đường
        // có thể bật popup (nút back của sảnh bật popup rời game ngay).
        this._uiFont     = MS_SKIN_FONT;
        this._popupTheme = msPopupTheme();

        this._sel  = MSProfile.diff();
        this._down = null;   // thứ đang bị ngón tay đè: 'play' | 'back' | số hiệu thẻ

        /*
         * Cấp vừa được mở mà người chơi CHƯA xem hiệu ứng.
         *
         * Đọc-VÀ-XOÁ ngay tại ctor, không đợi onEnter: hàm này đã ghi cờ xuống đĩa nên
         * dù app có chết ngay sau đó thì hiệu ứng cũng đã coi như đã chiếu. Đọc ở ctor
         * vì _build() chạy ngay dưới đây và nó cần biết có phải ăn mừng thẻ nào không.
         */
        this._celebrate = -1;
        try { this._celebrate = MSProfile.takePendingUnlock(); } catch (ex) {}
        if (this._celebrate >= 0) {
            // Chọn sẵn luôn cấp vừa mở: đó là thứ người chơi vừa được thưởng, bắt họ
            // bấm thêm một cú vào đúng cái thẻ đang nhấp nháy là thừa.
            this._sel = this._celebrate;
            MSProfile.setDiff(this._sel);
        }

        // Hoạt cảnh vào sảnh chỉ chạy ở lượt dựng ĐẦU TIÊN. _build() còn chạy lại mỗi
        // lần ngón tay chạm (thẻ được chọn khác thẻ thường ở gần như mọi thứ), mà cho
        // bốn cái thẻ nảy lại mỗi cú bấm thì sảnh thành cái đèn nháy.
        this._intro = true;
        this._cards = [];

        // Mọi thứ vẽ được cắm vào node này chứ không cắm thẳng vào layer, để _build()
        // quét sạch mà không đụng tới listener (listener gắn vào layer).
        msArtLoad();
        this._ui = new cc.Node();
        this.addChild(this._ui, 0);

        // Nhắn nhanh nằm NGOÀI _ui: _build() quét sạch _ui, mà lời nhắn "cấp này chưa
        // mở" sinh ra đúng lúc người chơi vừa chạm — tức là đúng lúc _build() chạy.
        this._toastNode = new cc.Node();
        this.addChild(this._toastNode, 20);

        this._build();
        this._initTouch();
        this._initKeys();
        return true;
    },

    onEnter: function () {
        this._super();
        // Xem chú thích đầu file: detachBanner không ẩn banner, phải tự ẩn.
        try { MyGameAds.getInstance().hideBanner(); } catch (ex) {}

        // Hoạt cảnh chạy ở ĐÂY chứ không ở ctor. Lúc ctor chạy, layer chưa được gắn
        // vào scene: cc.Action lên một node chưa "running" thì nằm chờ ở
        // ActionManager, và nó chỉ chạy lại nếu đường onEnter gọi đúng resume. Bắt đầu
        // sau khi đã vào cây node thì không phải đặt cược vào chuyện đó.
        if (this._intro) {
            this._intro = false;
            this._playIntro();
        }
    },

    // ── Hình học ────────────────────────────────────────────────────

    /**
     * Toạ độ mọi thứ trong sảnh, tính lại từ W/H. Số đo lấy từ mockup Hầm mỏ (MS_SK.L).
     *
     * Hàng thẻ giữ đúng khoảng cách mockup và canh giữa; máy hẹp (tablet 4:3, W ≈ 667) thì
     * cả hàng co đều theo `k` chứ không bóp khe — thẻ là tranh vẽ, kéo méo là lộ ngay.
     */
    _geo: function () {
        var W = this._W, H = this._H, L = MS_SK.L;
        var rowW = L.pitch * 3 + L.selW;
        var k = Math.min(1, (W - 2 * L.side) / rowW);
        return {
            k: k,
            cy: H - L.cardCy,
            x0: W / 2 - L.pitch * 1.5 * k,
            pitch: L.pitch * k,
            cw: L.cardW * k, ch: L.cardH * k,
            play: { x: W / 2 + L.play.dx - L.play.w / 2, y: H - L.play.cy - L.play.h / 2, w: L.play.w, h: L.play.h },
            back: { x: L.back[0], y: H - L.back[1] - L.back[2], w: L.back[2], h: L.back[2] }
        };
    },

    _cardRect: function (g, i) {
        return { x: g.x0 + i * g.pitch - g.cw / 2, y: g.cy - g.ch / 2, w: g.cw, h: g.ch };
    },

    // ── Dựng giao diện ──────────────────────────────────────────────

    /**
     * Dựng sảnh MỘT lần. Đổi lựa chọn / đè ngón chỉ đi qua _refresh (bật nền thẻ sáng, đổi
     * màu tên, lún nhẹ) — bản vẽ DrawNode cũ dựng lại cả sảnh mỗi cú chạm, còn bản sprite
     * này có ~500 sprite ô bàn mini, dựng lại mỗi chạm là phí và dễ khựng.
     *
     * removeAllChildren gọi trên this._ui, KHÔNG gọi trên layer và tuyệt đối không
     * trên scene: camera mặc định là con của scene, quét sạch con của scene là cây
     * node còn nguyên nhưng không gì được vẽ ra nữa (đúng cái đã làm 2048 đen màn).
     */
    _build: function () {
        this._ui.removeAllChildren(true);
        this._cards = [];

        var W = this._W, H = this._H, g = this._geo(), L = MS_SK.L;

        this._bg = msBgSprite(MS_BG_LOBBY, W, H);
        this._ui.addChild(this._bg, 0);
        // Lớp không khí hầm mỏ (sao lấp lánh trên quặng vàng + bụi sáng trôi, 05/11): ngay trên nền, dưới biển / thẻ.
        this._amb = new cc.Node();
        this._ui.addChild(this._amb, 0);

        // Biển tên treo xích (chữ MINESWEEPER / PICK A LEVEL vẽ sẵn trong tranh). Treo dưới một node TRỤC đặt ở đỉnh
        // ảnh (đầu xích, ngoài mép trên màn) để rơi xuống rồi lắc lư quanh đó; đáy biển vẫn đúng H - L.signBottom.
        var sign = msSp('sign');
        sign.setScale(L.signK / MS_ART_S);
        sign.setAnchorPoint(cc.p(0.5, 0));
        this._signK = sign.getScale();
        this._signCs = sign.getContentSize();
        var signH = this._signCs.height * this._signK;
        this._signY = H - L.signBottom + signH;          // chỗ CUỐI của trục
        this._signPiv = new cc.Node();
        this._signPiv.setPosition(W / 2, this._signY);
        sign.setPosition(0, -signH);
        this._signPiv.addChild(sign, 0);
        this._ui.addChild(this._signPiv, 1);

        // Nút: node ngoài lún khi bị đè (_refresh), node trong nảy hiện / thở — tách để cú đè không cắt hoạt cảnh.
        this._backNode = new cc.Node();
        this._backNode.setPosition(g.back.x + g.back.w / 2, g.back.y + g.back.h / 2);
        this._backIn = new cc.Node();
        this._backIn.addChild(msSpH('btn_back', g.back.h));
        this._backNode.addChild(this._backIn);
        this._ui.addChild(this._backNode, 2);
        // App "một game" trên iOS: không được rời game -> ẩn nút back (về danh sách game) và _hit bỏ vùng chạm của nó (anh 11/12).
        this._canLeave = !(typeof GameUtils !== 'undefined' && typeof GameUtils.canLeaveGame === 'function' && !GameUtils.canLeaveGame());
        if (!this._canLeave) this._backNode.setVisible(false);

        for (var i = 0; i < MS_DIFF.length; i++) this._cards.push(this._card(g, i));

        // Sao lấp lánh ở góc thẻ đang chọn: một cụm, _refresh dời theo lựa chọn.
        this._selFx = new cc.Node();
        this._ui.addChild(this._selFx, 3);

        var pb = g.play;
        this._playNode = new cc.Node();
        this._playNode.setPosition(pb.x + pb.w / 2, pb.y + pb.h / 2);
        this._playIn = new cc.Node();
        this._playNode.addChild(this._playIn, 0);
        this._playIn.addChild(msSpFit('btn_play', pb.w, pb.h), 0);
        var pl = msText('PLAY', L.play.sz, MS_SK.playInk, 0);
        pl.setPosition(0, 2);
        this._playIn.addChild(pl, 1);
        this._ui.addChild(this._playNode, 2);

        // Giấu mọi cụm đi cho tới lúc onEnter bắn hoạt cảnh. Không có đoạn này thì
        // giữa lúc dựng và lúc vào cây node có một khung hình cả sảnh hiện đủ cỡ, rồi
        // chúng thụt về 0 để bung ra — một cú nháy thấy rõ.
        if (this._intro) {
            for (var k = 0; k < this._cards.length; k++) this._cards[k].setScale(0.001);
            this._backIn.setScale(0.001);
            this._playIn.setScale(0.001);
            this._signPiv.setPosition(W / 2, this._signY + MS_FX.signFrom);
        }
        this._refresh();
    },

    /**
     * Một thẻ cấp độ. Trả về NODE ngoài của thẻ (đặt tại TÂM thẻ, hoạt cảnh bung chạy trên
     * node này); nội dung nằm trong node `inn` co theo g.k và lún khi bị đè.
     */
    _card: function (g, i) {
        var d = MS_DIFF[i], L = MS_SK.L;
        var open = MSProfile.isUnlocked(i);

        var node = new cc.Node();
        node.setPosition(g.x0 + i * g.pitch, g.cy);
        this._ui.addChild(node, 1);
        var inn = new cc.Node();
        inn.setScale(g.k);
        node.addChild(inn);

        var bgN = msSp(open ? 'card_n' : 'card_l');
        inn.addChild(bgN, 0);
        var bgS = msSp('card_s');
        bgS.setVisible(false);
        inn.addChild(bgS, 0);

        var name = msText(d.name, L.nameSz, open ? MS_SK.cardName : MS_SK.cardLock, 2);
        name._msSz = L.nameSz;
        name.setPosition(0, L.nameDy);
        inn.addChild(name, 2);

        // Bàn mini: cùng thuật toán chấm mìn với bản cũ (msMiniMines) — bốn hình cạnh nhau
        // nói ra chênh lệch cỡ bàn và mật độ mìn nhanh hơn bất kỳ dòng số nào.
        this._mini(inn, d, i, open);

        if (!open) {
            var lock = msSpH('lock', L.lockH);
            lock.setPosition(0, L.lockDy);
            inn.addChild(lock, 3);
        }

        var l1 = msText(d.cols + ' x ' + d.rows, L.statSz, MS_SK.stat, 1);
        l1.setPosition(0, L.line1);
        inn.addChild(l1, 2);
        var l2 = msText(d.mines + ' MINES', L.minesSz, open ? MS_SK.mines : MS_SK.stat, 1);
        l2.setPosition(0, L.line2);
        inn.addChild(l2, 2);

        /*
         * Số ván đã chơi / đã thắng CỦA RIÊNG CẤP NÀY (thẻ chưa mở không in: luôn 0/0, chỉ
         * làm loãng đúng thứ thẻ khoá cần nói — bấm gì để mở).
         */
        var l3 = null, pl = 0, wn = 0;
        if (open) {
            pl = MSProfile.gamesAt(i);
            wn = MSProfile.winsAt(i);
            var s3 = pl > 0 ? msPlayedStr(pl, wn)(1) : 'NOT PLAYED YET';
            l3 = msText(s3, s3.length > 15 ? L.line3Sz - 1 : L.line3Sz, MS_SK.cream, 1);
            l3.setPosition(0, L.line3);
            inn.addChild(l3, 2);
        }

        // Viên đáy: kỷ lục nếu đã mở, còn không thì nói thẳng cần làm gì để mở.
        var pill = msSp(open ? 'pill_l' : 'pill_d');
        pill.setPosition(0, L.pill.dy);
        inn.addChild(pill, 1);
        var ps;
        if (!open) ps = 'CLEAR ' + MS_DIFF[i - 1].name;
        else {
            // Kỷ lục. 0 nghĩa là CHƯA có, không phải "0 giây" — xem MSProfile.best.
            var best = MSProfile.best(i);
            ps = best > 0 ? ('BEST ' + msTimeStr(best)) : 'NO RECORD';
        }
        var pt = msText(ps, L.pill.sz, open ? MS_SK.pillInk : MS_SK.pillLock, 0);
        pt.setPosition(0, L.pill.dy);
        inn.addChild(pt, 2);

        // l3 / pl / wn: _playIntro cho số ván đếm lên khi thẻ bung.
        node._ms = { inn: inn, bgN: bgN, bgS: bgS, name: name, open: open, l3: l3, pl: pl, wn: wn };
        return node;
    },

    /** Bàn mini dựng bằng sprite ô + chấm đỏ, dựng một lần cùng thẻ (thẻ khoá cũng sáng như mockup, ổ khoá đè giữa). */
    _mini: function (parent, d, i, open) {
        var M = MS_SK.L.mini;
        var box = new cc.LayerColor(msc(MS_SK.miniPanel), M.w, M.h);
        box.setPosition(-M.w / 2, M.dy - M.h / 2);
        parent.addChild(box, 1);

        var cw = (M.w - 2 * M.pad - (d.cols - 1) * M.gap) / d.cols;
        var chh = (M.h - 2 * M.pad - (d.rows - 1) * M.gap) / d.rows;
        var x0 = -M.w / 2 + M.pad, ytop = M.dy + M.h / 2 - M.pad;
        var mines = msMiniMines(d.rows, d.cols, d.mines, i), hasMine = {}, k;
        for (k = 0; k < mines.length; k++) hasMine[mines[k]] = true;
        var r, c;
        for (r = 0; r < d.rows; r++) {
            for (c = 0; c < d.cols; c++) {
                var x = x0 + c * (cw + M.gap) + cw / 2, y = ytop - r * (chh + M.gap) - chh / 2;
                var sp = msSp('mini_cell'), cs = sp.getContentSize();
                sp.setScale(cw / cs.width, chh / cs.height);
                sp.setPosition(x, y);
                parent.addChild(sp, 1);
                if (hasMine[r * d.cols + c]) {
                    var dot = msSpH('mini_dot', Math.min(cw, chh) * M.dot);
                    dot.setPosition(x, y);
                    parent.addChild(dot, 1);
                }
            }
        }
    },

    /** Trạng thái chọn / đè: chỉ đổi thuộc tính node có sẵn. */
    _refresh: function () {
        var g = this._geo();
        for (var i = 0; i < this._cards.length; i++) {
            var st = this._cards[i]._ms, sel = (this._sel === i) && st.open;
            st.bgN.setVisible(!sel);
            st.bgS.setVisible(sel);
            st.name.setColor(msc(st.open ? MS_SK.cardName : MS_SK.cardLock));
            // Cỡ tên chỉ đổi khi lựa chọn đổi (setFontSize nạp lại mặt chữ — không bao giờ mỗi khung hình).
            var nsz = sel ? MS_SK.L.nameSelSz : MS_SK.L.nameSz;
            if (st.name._msSz !== nsz) { st.name._msSz = nsz; st.name.setFontSize(nsz); }
            st.inn.setScale(g.k * (this._down === i ? 0.97 : 1));
        }
        if (this._playNode) this._playNode.setScale(this._down === 'play' ? 0.95 : 1);
        if (this._backNode) this._backNode.setScale(this._down === 'back' ? 0.9 : 1);
        // Cụm sao góc thẻ theo thẻ đang chọn (chỉ thẻ đã mở mới có viền vàng để lấp lánh).
        if (this._selFx) {
            var so = !!(this._cards[this._sel] && this._cards[this._sel]._ms.open);
            this._selFx.setVisible(so);
            if (so) this._selFx.setPosition(g.x0 + this._sel * g.pitch, g.cy);
            this._selFx.setScale(g.k);
        }
    },

    // ── Hoạt cảnh ───────────────────────────────────────────────────

    /**
     * Vào sảnh (anh 05/11 "vào sảnh chưa có hiệu ứng ... wow", nhịp ở MS_FX), các cụm hiện LẦN LƯỢT trong ~0,8 s:
     *   biển tên rơi từ trên xuống, nảy nhẹ + tia sao lúc chạm chỗ -> nút back bung -> bốn thẻ trồi lên + bung SO LE
     *   (số ván PLAYED / WON đếm lên) -> nút PLAY bung.
     * Rồi vòng lặp nhẹ: biển tên lắc lư quanh đầu xích, vệt loé chạy ngang chữ MINESWEEPER từng nhịp, PLAY thở + sao loé ở
     * góc, góc thẻ đang chọn lấp lánh, quặng vàng trong tranh nền lấp lánh, hạt bụi sáng trôi chậm.
     *
     * Không chặn chạm: _hit tính theo hình học CUỐI (_geo), cú đè chỉ đổi cỡ node NGOÀI (_refresh), hoạt cảnh chạy trên
     * node TRONG — bấm PLAY / thẻ được ngay từ khung đầu.
     *
     * Phóng to từ ~0 chứ không hiện dần từ trong suốt: setOpacity trên ccui.Text ở JSB
     * không đáng tin (BrickQuestLevelSelect đã ghi lại chuyện này), mà mỗi thẻ có ba
     * bốn nhãn chữ — hiện dần cái nền rồi chữ đứng im ở độ mờ nào đó là hỏng hẳn. Scale
     * thì tác động lên cả cây node con, không đi qua đường màu sắc nào cả.
     *
     * cc.Action trên node, KHÔNG scheduleOnce: scheduleOnce dựng một JSScheduleWrapper
     * mỗi lần gọi và nó rò ra nếu layer chết trước khi hẹn tới.
     */
    _playIntro: function () {
        var FX = MS_FX, L = MS_SK.L, g = this._geo(), W = this._W, i;
        var cel = this._celebrate;
        this._celebrate = -1;   // chỉ ăn mừng đúng một lần cho mỗi lần vào sảnh

        // ── 1. Biển tên rơi xuống (trục đang treo cao hơn chỗ cuối FX.signFrom, xem _build) ──
        var piv = this._signPiv, sy = this._signY;
        piv.setPosition(W / 2, sy + FX.signFrom);
        piv.runAction(cc.sequence(
            cc.moveTo(FX.signDrop, cc.p(W / 2, sy)).easing(cc.easeBackOut()),
            cc.callFunc(function () {
                // moveTo của engine là stackable: chốt lại đúng chỗ cuối rồi mới lắc lư quanh đầu xích.
                piv.setPosition(W / 2, sy);
                piv.runAction(cc.repeatForever(cc.sequence(
                    cc.rotateTo(FX.signSwingT / 2, FX.signSwing).easing(cc.easeSineInOut()),
                    cc.rotateTo(FX.signSwingT / 2, -FX.signSwing).easing(cc.easeSineInOut()))));
            })));
        // Khung chữ MINESWEEPER quy về toạ độ trục (ảnh neo đáy-giữa ngay dưới trục: x lệch nửa bề ngang, y = -px).
        var sk = this._signK, T = FX.signTxtPx, hw = this._signCs.width / 2;
        var tx0 = (T[0] - hw) * sk, tx1 = (T[1] - hw) * sk, tyMid = -(T[2] + T[3]) / 2 * sk, tyTop = -(T[2] + 12) * sk;
        msSparkBurst(piv, 0, tyMid, 9, 170, 26, FX.signDrop * 0.75, 3);
        this._signGlint(piv, tx0 + 12, tx1 - 12, tyTop);

        // ── 2. Nút back, bốn thẻ, PLAY ──
        msPopIn(this._backIn, FX.backAt, undefined, 1);
        for (i = 0; i < this._cards.length; i++) {
            var at = FX.cardAt + i * FX.cardGap;
            this._cardIn(this._cards[i], g.x0 + i * g.pitch, g.cy, at, i === cel);
            var st = this._cards[i]._ms;
            if (st.l3 && st.pl > 0) msCountUp(st.l3, msPlayedStr(st.pl, st.wn), at + FX.cardPop * 0.5, FX.countT);
        }
        var pDone = msPopIn(this._playIn, FX.playAt, undefined, 1);
        msBreathe(this._playIn, pDone + 0.1, 1);
        var pb = g.play;
        msTwinkle(this._playIn, -pb.w / 2 + 30, pb.h / 2 - 14, 26, pDone + 0.4, FX.playGlintGap, 3);
        msTwinkle(this._playIn, pb.w / 2 - 34, -pb.h / 2 + 16, 22, pDone + 0.4 + FX.playGlintGap / 2, FX.playGlintGap, 3);

        // ── 3. Lấp lánh góc thẻ đang chọn (card_s: tâm đinh cách góc ~15 x 12,2) — sau khi hàng thẻ bung xong ──
        var ex = L.selW / 2 - 15, ey = L.selH / 2 - 12.2, sAt = FX.cardAt + 3 * FX.cardGap + FX.cardPop + 0.2;
        msTwinkle(this._selFx, -ex, ey, 22, sAt, FX.selTwinkleT, 0);
        msTwinkle(this._selFx, ex, ey, 16, sAt + FX.selTwinkleT * 0.27, FX.selTwinkleT, 0);
        msTwinkle(this._selFx, ex, -ey, 20, sAt + FX.selTwinkleT * 0.5, FX.selTwinkleT, 0);

        // ── 4. Không khí hầm mỏ ──
        this._ambient();

        if (cel >= 0) this._playUnlock(cel, FX.cardAt + cel * FX.cardGap + FX.cardPop + 0.04);
    },

    /**
     * Một thẻ: ẩn tới lượt `at`, rồi từ popFrom + thấp hơn cardRise trồi lên đúng chỗ (x, y) và bung 1 (easeBackOut).
     * `bump`: thẻ vừa mở khoá nảy thêm một nhịp sau khi bung ra.
     * 0.001 chứ không phải 0: scale đúng 0 làm ma trận biến đổi suy biến, vài bản dựng
     * cocos bỏ luôn node khỏi lượt vẽ và nó không hiện lại nữa.
     */
    _cardIn: function (n, x, y, at, bump) {
        var FX = MS_FX;
        n.setScale(0.001);
        n.setPosition(x, y - FX.cardRise);
        var acts = [
            cc.delayTime(at),
            cc.callFunc(function () { n.setScale(FX.popFrom); }),
            cc.spawn(cc.scaleTo(FX.cardPop, 1).easing(cc.easeBackOut()),
                     cc.moveTo(FX.cardPop, cc.p(x, y)).easing(cc.easeOut(2))),
            cc.callFunc(function () { n.setPosition(x, y); })    // moveTo stackable: chốt đúng chỗ cuối
        ];
        if (bump) {
            acts.push(cc.delayTime(0.10), cc.scaleTo(0.12, 1.12), cc.scaleTo(0.16, 1.0).easing(cc.easeBackOut()));
        }
        n.runAction(cc.sequence(acts));
    },

    /** Vệt loé: một sao chạy ngang mép trên chữ MINESWEEPER (x0 -> x1 ở cao y, toạ độ trục biển) mỗi FX.glintGap giây. */
    _signGlint: function (piv, x0, x1, y) {
        var FX = MS_FX, T = FX.glintT;
        var gl = msSpark(34), k = gl.getScale();
        gl.setScale(k * 0.001);
        gl.setPosition(x0, y);
        piv.addChild(gl, 2);
        gl.runAction(cc.sequence(cc.delayTime(FX.glintAt), cc.callFunc(function () {
            gl.runAction(cc.repeatForever(cc.sequence(
                cc.callFunc(function () { gl.setPosition(x0, y); }),
                cc.spawn(cc.moveTo(T, cc.p(x1, y - 4)).easing(cc.easeSineInOut()),
                         cc.rotateBy(T, 180),
                         cc.sequence(cc.scaleTo(T * 0.3, k).easing(cc.easeOut(2)),
                                     cc.delayTime(T * 0.4),
                                     cc.scaleTo(T * 0.3, k * 0.001).easing(cc.easeIn(2)))),
                cc.delayTime(FX.glintGap - T))));
        })));
    },

    /**
     * Không khí hầm mỏ, dựng một lần mỗi lần vào sảnh: sao lấp lánh lệch nhịp trên các cục quặng vàng của tranh nền
     * (MS_FX.goldPx quy ra màn đúng như msBgSprite phủ ảnh) + vài hạt bụi sáng trôi chậm. Toàn sprite i_spark có sẵn,
     * mọi vòng lặp là repeatForever ngoài cùng — không update, không DrawNode.
     */
    _ambient: function () {
        var FX = MS_FX, W = this._W, H = this._H, i;
        var cs = this._bg.getContentSize(), s = this._bg.getScale();
        if (cs.width > 0) {
            for (i = 0; i < FX.goldPx.length; i++) {
                var q = FX.goldPx[i];
                var x = W / 2 + (q[0] - cs.width / 2) * s, y = H / 2 - (q[1] - cs.height / 2) * s;
                if (x < -10 || x > W + 10 || y < -10 || y > H + 10) continue;   // máy hẹp: cục quặng nằm ngoài màn
                msTwinkle(this._amb, x, y, 20 + (i % 3) * 6, 0.5 + Math.random() * FX.goldTwinkleT,
                          FX.goldTwinkleT * (0.8 + Math.random() * 0.5), 0);
            }
        }
        for (i = 0; i < FX.dustN; i++) this._dust();
    },

    /** Một hạt bụi sáng: hiện mờ ở chỗ ngẫu nhiên, trôi chéo lên chậm rồi tắt; lặp mãi, mỗi lượt một chỗ mới. */
    _dust: function () {
        var FX = MS_FX, W = this._W, H = this._H;
        var sp = msSpark(6 + Math.random() * 5);
        sp.setColor(msc(FX.dustCol));
        sp.setOpacity(0);
        sp.setPosition(Math.random() * W, Math.random() * H * 0.8);
        this._amb.addChild(sp, 1);
        var T = FX.dustT[0] + Math.random() * (FX.dustT[1] - FX.dustT[0]);
        var op = Math.round(FX.dustOp[0] + Math.random() * (FX.dustOp[1] - FX.dustOp[0]));
        var dx = (Math.random() < 0.5 ? -1 : 1) * (20 + Math.random() * 40), dy = 40 + Math.random() * 50;
        sp.runAction(cc.sequence(cc.delayTime(Math.random() * T * 0.6), cc.callFunc(function () {
            sp.runAction(cc.repeatForever(cc.sequence(
                cc.callFunc(function () { sp.setPosition(Math.random() * W, Math.random() * H * 0.8); }),
                cc.spawn(cc.moveBy(T, dx, dy),
                         cc.rotateBy(T, 90),
                         cc.sequence(cc.fadeTo(T * 0.25, op), cc.delayTime(T * 0.45), cc.fadeTo(T * 0.3, 0))))));
        })));
    },

    /**
     * Hiệu ứng MỞ KHOÁ, chạy đúng một lần cho mỗi cấp.
     *
     * "Đúng một lần" không do hàm này giữ mà do MSProfile.takePendingUnlock: nó xoá cờ
     * xuống đĩa ngay lúc đọc. Ở đây chỉ còn phần nhìn: ổ khoá phóng to một nhịp rồi
     * bật lên trên và teo đi, kèm chữ UNLOCKED nảy ra.
     *
     * @param at  giây chờ trước khi bắt đầu — phải đúng lúc thẻ đã bung ra xong, không
     *            thì ổ khoá bay giữa không trung trong khi thẻ còn chưa hiện.
     */
    _playUnlock: function (i, at) {
        var node = this._cards[i];
        if (!node) return;
        var L = MS_SK.L, inn = node._ms.inn;

        // Ổ khoá (đúng mảnh ổ khoá của thẻ khoá) đặt đè chỗ cũ rồi bật ra.
        var badge = msSpH('lock', L.lockH);
        var bs = badge.getScale();
        badge.setPosition(0, L.lockDy);
        inn.addChild(badge, 5);
        badge.runAction(cc.sequence(
            cc.delayTime(at),
            cc.scaleTo(0.12, bs * 1.30).easing(cc.easeOut(2)),
            // Bật ra: vọt lên, ngả sang một bên và teo lại. Teo về 0.05 thay cho mờ
            // dần, cùng lý do với _playIntro.
            cc.spawn(cc.moveBy(0.34, 0, 60),
                     cc.rotateBy(0.34, 28),
                     cc.scaleTo(0.34, bs * 0.05)),
            cc.removeSelf()
        ));
        // Tia sao vàng bung ra đúng nhịp ổ khoá bật (05/11).
        msSparkBurst(inn, 0, L.lockDy, 10, 95, 20, at + 0.12, 7);

        // Chữ UNLOCKED! nằm trên một tấm gỗ chứ không thả trần lên thẻ: chữ vàng rơi
        // đúng vào giữa hình bàn thu nhỏ — chỗ dày đặc ô sáng tối xen kẽ — nên nét chữ
        // bị cắt vụn. Cả cụm (nền + chữ) nằm trong MỘT node để chỉ chạy một action nảy.
        var pill = new cc.Node();
        pill.setPosition(0, L.lockDy);
        inn.addChild(pill, 6);

        var lbl = msText('UNLOCKED!', 22, MS_SK.gold, 2);
        // Bề ngang đo theo chữ thật, có đường lui khi font chưa nạp xong (JSB trả 0).
        var tw = lbl.getContentSize().width;
        if (!(tw > 0)) tw = Math.round(9 * 22 * 0.62);
        var pw = Math.min(Math.round(tw + 34), L.cardW - 12), ph = 38;
        pill.addChild(msNine('chip', pw, ph, 30), 0);
        pill.addChild(lbl, 1);

        pill.setScale(0.001);
        pill.runAction(cc.sequence(
            cc.delayTime(at + 0.30),
            cc.scaleTo(0.16, 1.0).easing(cc.easeBackOut()),
            cc.delayTime(1.10),
            cc.scaleTo(0.20, 0.001),
            cc.removeSelf()
        ));

        // Tiếng: mượn fanfare kỷ lục. cc.callFunc để nó rơi đúng nhịp ổ khoá bật ra —
        // gọi thẳng ở đây thì tiếng kêu trước hình gần nửa giây.
        node.runAction(cc.sequence(cc.delayTime(at), cc.callFunc(function () {
            try { MinesweeperSound.init(); MinesweeperSound.newbest(); } catch (ex) {}
        })));
    },

    /**
     * Nhắn nhanh: một dải chữ nổi lên giữa hàng thẻ rồi biến mất.
     *
     * Không dựng popup: đây là câu trả lời cho một cú chạm nhầm, không phải một quyết
     * định cần xác nhận. Popup thì phải bấm thêm một nút để đóng — tức là phạt người
     * chơi hai cú bấm cho một cú bấm lỡ.
     *
     * Không fadeOut, xem _playIntro. Nổi lên + teo lại là hai thứ chắc chắn chạy ở JSB.
     */
    _toast: function (str) {
        this._toastNode.removeAllChildren(true);

        var W = this._W, g = this._geo();
        var w = Math.min(W - 60, 400), h = 46;
        var box = new cc.Node();
        // Giữa hàng thẻ (ngang bàn mini), không ở mép trên thẻ: mép trên nay sát biển tên treo, nhắn đè mất PICK A LEVEL.
        box.setPosition(W / 2, g.cy + 30 * g.k);
        this._toastNode.addChild(box);

        box.addChild(msNine('chip', w, h, 30), 0);
        var t = msText(str, 17, MS_SK.cream, 2);
        box.addChild(t, 1);

        box.setScale(0.86);
        box.runAction(cc.sequence(
            cc.spawn(cc.scaleTo(0.14, 1.0).easing(cc.easeBackOut()),
                     cc.moveBy(0.14, 0, 12)),
            cc.delayTime(1.15),
            cc.spawn(cc.moveBy(0.24, 0, 18), cc.scaleTo(0.24, 0.6)),
            cc.removeSelf()
        ));
    },

    // ── Chạm ────────────────────────────────────────────────────────

    _initTouch: function () {
        var self = this;
        cc.eventManager.addListener({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (t) {
                var h = self._hit(t.getLocation());
                if (h === null) return true;
                self._down = h;
                self._refresh();
                return true;
            },
            onTouchMoved: function (t) {
                // Trượt ra khỏi thứ đang đè thì bỏ nó — đường huỷ một cú bấm lỡ tay.
                if (self._down === null) return;
                if (self._hit(t.getLocation()) !== self._down) {
                    self._down = null;
                    self._refresh();
                }
            },
            onTouchEnded: function (t) {
                var d = self._down;
                self._down = null;
                if (d === null) { self._refresh(); return; }
                // Chốt lúc NHẢ, và chỉ khi ngón tay còn ở trên đúng thứ đã đè.
                if (self._hit(t.getLocation()) === d) self._fire(d);
                else self._refresh();
            },
            onTouchCancelled: function () {
                if (self._down === null) return;
                self._down = null;
                self._refresh();
            }
        }, this);
    },

    _hit: function (p) {
        var g = this._geo(), i, r;
        if (this._canLeave && this._in(p, g.back)) return 'back';
        if (this._in(p, g.play)) return 'play';
        for (i = 0; i < MS_DIFF.length; i++) {
            r = this._cardRect(g, i);
            // Ô chạm lấy nguyên chiều cao thẻ, không cộng thêm 6 đơn vị nhô lên của
            // thẻ đang chọn: thẻ đang chọn bấm vào cũng chỉ để chơi, mà thẻ chưa chọn
            // mới cần ô chạm chuẩn.
            //
            // Thẻ KHOÁ vẫn bắt chạm — phải bắt, để còn nói cho người chơi biết vì sao
            // nó khoá. Thẻ chết câm là thẻ trông như app bị treo.
            if (this._in(p, r)) return i;
        }
        return null;
    },

    _in: function (p, r) {
        return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
    },

    _fire: function (d) {
        MinesweeperSound.click();
        if (d === 'back') { msLeavePopup(this); return; }
        if (d === 'play') { this._start(); return; }

        if (!MSProfile.isUnlocked(d)) {
            // Nói ra CẤP NÀO phải thắng, không nói chung chung "chưa mở": cấp phải
            // thắng luôn là cấp ngay trước nó, mà người chơi thì không có lý do gì để
            // biết luật ấy.
            this._toast('CLEAR ' + MS_DIFF[d - 1].name + ' FIRST TO UNLOCK');
            this._refresh();
            return;
        }

        // Bấm vào thẻ ĐANG chọn thì vào chơi luôn. Người chơi quen sẽ mở game lên và
        // bấm đúng một lần vào cấp mình hay chơi (sảnh đã nhớ sẵn lựa chọn cũ) — bắt
        // họ bấm thêm nút PLAY là một cú bấm thừa mỗi lần vào game.
        if (this._sel === d) { this._start(); return; }

        this._sel = d;
        MSProfile.setDiff(d);
        this._refresh();
    },

    _start: function () {
        // Chốt lại một lần nữa ở đây: _sel về lý thuyết không bao giờ trỏ vào cấp
        // khoá, nhưng nó tới từ hồ sơ trên đĩa và hồ sơ thì có thể là của một bản khác.
        if (!MSProfile.isUnlocked(this._sel)) {
            this._toast('CLEAR ' + MS_DIFF[this._sel - 1].name + ' FIRST TO UNLOCK');
            return;
        }
        MSProfile.setDiff(this._sel);
        if (this._onPlay) this._onPlay(this._sel);
    },

    _initKeys: function () {
        var self = this;
        cc.eventManager.addListener({
            event: cc.EventListener.KEYBOARD,
            onKeyReleased: function (key) {
                // Ở sảnh, back cứng nghĩa là rời hẳn game -> hỏi xác nhận (popup gỗ của
                // skin). Bấm back lần nữa khi hộp đang mở thì đóng hộp. Trong màn chơi thì
                // nó chỉ về sảnh nên không hỏi.
                if (key === cc.KEY.escape) msLeavePopup(self);
            }
        }, this);
    }
});
