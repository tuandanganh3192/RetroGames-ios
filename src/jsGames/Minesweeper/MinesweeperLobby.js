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
 * vẽ HẲN sang bộ màu xám và đeo ổ khoá — không phải cùng bộ màu cũ giảm độ trong
 * suốt, vì thẻ mờ vẫn đọc ra là "bấm được nhưng chưa chọn".
 *
 * Ba hoạt cảnh của sảnh đều chạy bằng cc.Action trên NODE THẺ, không phải
 * scheduleOnce: mỗi scheduleOnce là một JSScheduleWrapper, và bốn cái sinh ra rồi bỏ
 * đó mỗi lần vào sảnh là đường thẳng tới SIGSEGV giữa phiên chơi.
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
        this._uiFont     = MS_FONT;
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
     * Toạ độ mọi thứ trong sảnh, tính lại từ W/H.
     *
     * Bốn thẻ chia đều bề ngang chứ không đặt cách nhau một khoảng cố định: trên máy
     * 20:9 khoảng cố định để lại hai dải trống to ở hai mép, còn trên tablet 4:3 thì
     * bốn thẻ tràn ra ngoài màn.
     */
    _geo: function () {
        var W = this._W, H = this._H;
        var pad = 24, gap = 14;
        var cw = Math.floor((W - pad * 2 - gap * 3) / 4);
        // Thẻ cao 276 chứ không phải 250 như trước: mỗi thẻ nay đeo thêm một dòng
        // PLAYED/WON của riêng cấp đó (xem _card). Chỗ cho dòng ấy lấy từ đáy màn —
        // dòng thống kê TỔNG vốn nằm ngay trên hàng thẻ đã bị bỏ, vì nó chính là thứ
        // vừa được tách ra theo cấp; giữ cả hai là in cùng một con số hai lần.
        var ch = 276;
        var cy = 138;
        var bw = Math.min(300, W * 0.36), bh = 64;
        return {
            pad: pad, gap: gap, cw: cw, ch: ch, cy: cy,
            x0: Math.round((W - (cw * 4 + gap * 3)) / 2),
            play: { x: (W - bw) / 2, y: 42, w: bw, h: bh },
            back: { x: pad, y: H - 58, w: 46, h: 46 }
        };
    },

    _cardRect: function (g, i) {
        return { x: g.x0 + i * (g.cw + g.gap), y: g.cy, w: g.cw, h: g.ch };
    },

    /**
     * Ô chứa hình bàn cờ thu nhỏ, theo TOẠ ĐỘ CỤC BỘ của node thẻ (gốc ở tâm thẻ).
     *
     * Tách ra một hàm vì có HAI chỗ cần đúng con số này: _card vẽ hình bàn, và
     * _playUnlock đặt huy hiệu ổ khoá vào giữa hình bàn ấy. Bản trước gõ lại phép
     * tính ở cả hai nơi, nên chỉ cần đổi bố cục thẻ một lần là ổ khoá bay lệch khỏi
     * chỗ nó vừa biến mất — mà lỗi đó chỉ lộ ra đúng một lần cho mỗi cấp mở khoá.
     */
    _cardMini: function (h) {
        return { y: -h / 2 + 118, h: h - 180 };
    },

    // ── Dựng giao diện ──────────────────────────────────────────────

    /**
     * Dựng LẠI toàn bộ sảnh mỗi lần đổi lựa chọn.
     *
     * Nghe phí, nhưng thẻ được chọn khác thẻ không được chọn ở gần như mọi thứ: màu
     * nền, viền, độ nổi, màu chữ, và cả cỡ chữ tên cấp. Vá từng phần thì phải nhớ
     * hoàn tác đúng ngần ấy thay đổi trên thẻ CŨ — chỉ cần quên một cái là còn lại một
     * cái viền xanh trên thẻ không được chọn. Sảnh chỉ dựng lại khi người chơi bấm,
     * không phải mỗi khung hình, nên giá phải trả bằng không.
     *
     * removeAllChildren gọi trên this._ui, KHÔNG gọi trên layer và tuyệt đối không
     * trên scene: camera mặc định là con của scene, quét sạch con của scene là cây
     * node còn nguyên nhưng không gì được vẽ ra nữa (đúng cái đã làm 2048 đen màn).
     */
    _build: function () {
        this._ui.removeAllChildren(true);
        this._cards = [];

        var W = this._W, H = this._H, g = this._geo();
        var dn = new cc.DrawNode();
        this._ui.addChild(dn, 0);

        msFillRect(dn, 0, 0, W, H, MS_C.bgLobby);

        // ── Đầu trang ──
        msFillRound(dn, g.back.x, g.back.y, g.back.w, g.back.h, 13,
                    this._down === 'back' ? MS_C.accentDim : MS_C.panel);
        msStrokeRound(dn, g.back.x, g.back.y, g.back.w, g.back.h, 13, MS_C.panelEdge, 2);
        msDrawChevron(dn, g.back.x + g.back.w / 2, g.back.y + g.back.h / 2, 10, MS_C.ink);

        this._text('MINESWEEPER', W / 2, H - 35, 30, MS_C.ink);
        this._text('PICK A LEVEL', W / 2, H - 66, 14, MS_C.inkSoft);

        // ── Bốn thẻ cấp độ ──
        for (var i = 0; i < MS_DIFF.length; i++) this._cards.push(this._card(g, i));

        // ── Nút PLAY ──
        var pb = g.play, on = (this._down === 'play');
        msFillRound(dn, pb.x, pb.y, pb.w, pb.h, 16, on ? MS_C.accentDim : MS_C.accent);
        this._text('PLAY', pb.x + pb.w / 2, pb.y + pb.h / 2 + 1, 26,
                   on ? MS_C.accent : MS_C.white);

        // Dòng thống kê TỔNG từng nằm ở đây đã bỏ: nó cộng gộp cả bốn cấp nên con số
        // không nói được gì (thắng 40/50 là giỏi ở EXPERT mà tệ ở EASY, hai cấp chênh
        // nhau gấp đôi mật độ mìn). Nay mỗi thẻ tự in số của riêng cấp đó — xem _card.

        // Giấu bốn thẻ đi cho tới lúc onEnter bắn hoạt cảnh. Không có dòng này thì
        // giữa lúc dựng và lúc vào cây node có một khung hình bốn thẻ hiện đủ cỡ, rồi
        // chúng thụt về 0 để bung ra — một cú nháy thấy rõ.
        if (this._intro) {
            for (var k = 0; k < this._cards.length; k++) this._cards[k].setScale(0.001);
        }
    },

    /**
     * Một thẻ cấp độ. Trả về NODE của thẻ.
     *
     * Mỗi thẻ là một cc.Node riêng đặt tại TÂM thẻ, và mọi nét bên trong vẽ theo toạ
     * độ cục bộ quanh gốc. Bản trước vẽ cả bốn thẻ lên chung một DrawNode theo toạ độ
     * màn hình — gọn hơn, nhưng thế thì không có node nào để chạy hoạt cảnh lên, và
     * scale quanh gốc màn hình thì thẻ bay khỏi chỗ của nó chứ không phồng tại chỗ.
     */
    _card: function (g, i) {
        var d = MS_DIFF[i], r = this._cardRect(g, i);
        var sel     = (this._sel === i);
        var pressed = (this._down === i);
        var open    = MSProfile.isUnlocked(i);

        var node = new cc.Node();
        // Thẻ được chọn nhô cao thêm 6 đơn vị. Chênh lệch vị trí đọc nhanh hơn chênh
        // lệch màu — mắt bắt được nó ngay cả khi nhìn lướt cả hàng. Thẻ khoá không bao
        // giờ nhô, vì nó không bao giờ là thẻ đang chọn.
        node.setPosition(r.x + r.w / 2, r.y + r.h / 2 + (sel && open ? 6 : 0));
        this._ui.addChild(node, 1);

        var dn = new cc.DrawNode();
        node.addChild(dn, 0);

        var w = r.w, h = r.h, x = -w / 2, y = -h / 2;

        if (open) {
            msFillRound(dn, x, y, w, h, 18, pressed ? MS_C.accentDim : MS_C.panel);
            msStrokeRound(dn, x, y, w, h, 18,
                          sel ? MS_C.accent : MS_C.panelEdge, sel ? 3 : 2);
        } else {
            msFillRound(dn, x, y, w, h, 18, MS_C.lockBg);
            msStrokeRound(dn, x, y, w, h, 18, MS_C.lockEdge, 2);
        }

        // Dải màu đầu thẻ: bốn cấp bốn màu, để phân biệt được ngay cả khi chưa đọc chữ.
        // Thẻ khoá thì dải cũng xám — còn giữ màu là thẻ khoá vẫn có một vệt rực rỡ ở
        // đúng chỗ mắt nhìn vào đầu tiên.
        var band = open ? [MS_C.safe, MS_C.accent, MS_C.gold, MS_C.flag][i] : MS_C.lockEdge;
        msFillRound(dn, x + 14, y + h - 8, w - 28, 5, 2.5, band);

        this._textIn(node, d.name, 0, y + h - 34, sel && open ? 21 : 19,
                     open ? (sel ? MS_C.ink : MS_C.inkSoft) : MS_C.lockInk);

        // Hình bàn cờ thu nhỏ. Xem msDrawMiniBoard: bốn hình cạnh nhau nói ra chênh
        // lệch cỡ bàn và mật độ mìn nhanh hơn bất kỳ dòng số nào.
        var mini = this._cardMini(h), miny = mini.y, minh = mini.h;
        msDrawMiniBoard(dn, x + 16, miny, w - 32, minh,
                        d.rows, d.cols, d.mines, open ? (sel ? 255 : 170) : 55, i);

        // Ổ khoá đè GIỮA hình bàn cờ: chỗ đó là thứ to nhất trên thẻ, nên ổ khoá đặt
        // vào đấy là thông tin đầu tiên mắt nhận, trước cả tên cấp.
        if (!open) {
            msDrawLock(dn, 0, miny + minh / 2, Math.min(72, minh * 0.66),
                       MS_C.lockInk, MS_C.lockBg);
        }

        this._textIn(node, d.cols + ' x ' + d.rows, 0, y + 100, 14,
                     open ? MS_C.inkSoft : MS_C.lockInk);
        this._textIn(node, d.mines + ' MINES', 0, y + 80, 14,
                     open ? MS_C.flag : MS_C.lockInk);

        /*
         * Số ván đã chơi / đã thắng CỦA RIÊNG CẤP NÀY.
         *
         * Nằm trên thẻ chứ không phải một dòng chung dưới màn: một con số tổng gộp cả
         * bốn cấp thì không so được với cái gì: 40/50 là thành tích rất khác nhau ở
         * EASY và ở EXPERT. Đặt ngay dưới "N MINES" thì mắt đọc liền một mạch "bàn
         * ngần này, ngần này mìn, tôi đã chơi ngần này và thắng ngần này".
         *
         * Thẻ CHƯA MỞ không in dòng này: số luôn là 0/0, mà một dòng số 0 chỉ làm loãng
         * đúng thứ thẻ khoá cần nói ra (bấm gì để mở).
         */
        if (open) {
            var pl = MSProfile.gamesAt(i), wn = MSProfile.winsAt(i);
            if (pl > 0) {
                this._textIn(node, 'PLAYED ' + pl + '   WON ' + wn, 0, y + 56, 12,
                             MS_C.inkSoft);
            } else {
                this._textIn(node, 'NOT PLAYED YET', 0, y + 56, 12, MS_C.inkSoft);
            }
        }

        // Ô đáy: kỷ lục nếu đã mở, còn không thì nói thẳng cần làm gì để mở.
        msFillRound(dn, x + 20, y + 18, w - 40, 26, 13, open ? MS_C.bg : MS_C.lockEdge);
        if (!open) {
            this._textIn(node, 'CLEAR ' + MS_DIFF[i - 1].name, 0, y + 31, 12, MS_C.lockInk);
        } else {
            // Kỷ lục. 0 nghĩa là CHƯA có, không phải "0 giây" — xem MSProfile.best.
            var best = MSProfile.best(i);
            if (best > 0) {
                msDrawClock(dn, x + 38, y + 31, 8, MS_C.inkSoft);
                this._textIn(node, msTimeStr(best), 8, y + 31, 15, MS_C.ink);
            } else {
                this._textIn(node, 'NO RECORD', 0, y + 31, 13, MS_C.inkSoft);
            }
        }
        return node;
    },

    _text: function (str, x, y, size, col) {
        return this._textIn(this._ui, str, x, y, size, col);
    },

    _textIn: function (parent, str, x, y, size, col) {
        var l = new ccui.Text(str, MS_FONT, size);
        l.setAnchorPoint(cc.p(0.5, 0.5));
        l.setPosition(x, y);
        l.setColor(msc(col));
        parent.addChild(l, 1);
        return l;
    },

    // ── Hoạt cảnh ───────────────────────────────────────────────────

    /**
     * Bốn thẻ bung ra SO LE, mỗi thẻ trễ hơn thẻ trước 0.10s.
     *
     * Phóng to từ 0 chứ không hiện dần từ trong suốt: setOpacity trên ccui.Text ở JSB
     * không đáng tin (BrickQuestLevelSelect đã ghi lại chuyện này), mà mỗi thẻ có ba
     * bốn nhãn chữ — hiện dần cái nền rồi chữ đứng im ở độ mờ nào đó là hỏng hẳn. Scale
     * thì tác động lên cả cây node con, không đi qua đường màu sắc nào cả.
     *
     * cc.Action trên node, KHÔNG scheduleOnce cho từng thẻ: scheduleOnce dựng một
     * JSScheduleWrapper mỗi lần gọi và nó rò ra nếu layer chết trước khi hẹn tới.
     */
    _playIntro: function () {
        var cel = this._celebrate;
        this._celebrate = -1;   // chỉ ăn mừng đúng một lần cho mỗi lần vào sảnh

        for (var i = 0; i < this._cards.length; i++) {
            var n = this._cards[i];
            // 0.001 chứ không phải 0: scale đúng 0 làm ma trận biến đổi suy biến, vài
            // bản dựng cocos bỏ luôn node khỏi lượt vẽ và nó không hiện lại nữa.
            n.setScale(0.001);
            var pop = cc.sequence(cc.delayTime(0.06 + i * 0.10),
                                  cc.scaleTo(0.20, 1.0).easing(cc.easeBackOut()));
            if (i === cel) {
                // Thẻ vừa mở khoá nảy thêm một nhịp sau khi bung ra.
                n.runAction(cc.sequence(pop,
                                        cc.delayTime(0.10),
                                        cc.scaleTo(0.12, 1.12),
                                        cc.scaleTo(0.16, 1.0).easing(cc.easeBackOut())));
            } else {
                n.runAction(pop);
            }
        }

        if (cel >= 0) this._playUnlock(cel, 0.06 + cel * 0.10 + 0.26);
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
        var g = this._geo(), r = this._cardRect(g, i);
        var mini = this._cardMini(r.h);
        var cy = mini.y + mini.h / 2;

        // Huy hiệu: nền trắng tròn + ổ khoá, vẽ quanh gốc của chính nó để scale/xoay
        // đều lấy tâm huy hiệu làm gốc.
        var badge = new cc.DrawNode();
        badge.setPosition(0, cy);
        node.addChild(badge, 5);
        msFillRound(badge, -34, -34, 68, 68, 20, MS_C.panel);
        msStrokeRound(badge, -34, -34, 68, 68, 20, MS_C.lockEdge, 2);
        msDrawLock(badge, 0, 0, 46, MS_C.lockInk, MS_C.panel);
        badge.runAction(cc.sequence(
            cc.delayTime(at),
            cc.scaleTo(0.12, 1.30).easing(cc.easeOut(2)),
            // Bật ra: vọt lên, ngả sang một bên và teo lại. Teo về 0.05 thay cho mờ
            // dần, cùng lý do với _playIntro.
            cc.spawn(cc.moveBy(0.34, 0, 60),
                     cc.rotateBy(0.34, 28),
                     cc.scaleTo(0.34, 0.05)),
            cc.removeSelf()
        ));

        // Chữ UNLOCKED! nằm trên một SLOT NỀN chứ không thả trần lên thẻ: chữ vàng
        // rơi đúng vào giữa hình bàn thu nhỏ của thẻ — chỗ dày đặc ô sáng tối xen
        // kẽ — nên nét chữ bị cắt vụn, mà đây lại là câu duy nhất báo vừa mở được
        // cấp mới. Slot cắt hẳn nó ra khỏi cái bàn ở dưới.
        //
        // Cả cụm (nền + chữ) nằm trong MỘT node để chỉ chạy một action nảy: hai
        // action song song trên hai node là hai lần nội suy riêng, lệch một khung
        // hình là chữ trượt khỏi nền. Đặt ở z 6 để nằm trên cả huy hiệu ổ khoá
        // (z 5) đang bay lên trong cùng nhịp.
        var pill = new cc.Node();
        pill.setPosition(0, cy);
        node.addChild(pill, 6);

        var lbl = this._textIn(pill, 'UNLOCKED!', 0, 0, 20, MS_C.gold);
        // Bề ngang đo theo chữ thật, có đường lui khi font chưa nạp xong (JSB trả
        // 0) — cùng cái bẫy đã xử ở ô BEST bên màn chơi.
        var tw = lbl.getContentSize().width;
        if (!(tw > 0)) tw = Math.round(9 * 20 * 0.62);
        // Kẹp trong lòng thẻ: thẻ hẹp lại theo bề ngang màn (cw chia bốn), mà slot
        // thò ra hai bên thì nó đè sang thẻ hàng xóm.
        var pw = Math.min(Math.round(tw + 34), r.w - 12), ph = 34;

        var pdn = new cc.DrawNode();
        pill.addChild(pdn, 0);          // z 0: dưới chữ (nhãn vào ở z 1)
        msFillRound(pdn, -pw / 2, -ph / 2, pw, ph, ph / 2, MS_C.ink, 236);
        msStrokeRound(pdn, -pw / 2, -ph / 2, pw, ph, ph / 2, MS_C.gold, 2);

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
        var w = Math.min(W - 60, 380), h = 44;
        var box = new cc.Node();
        box.setPosition(W / 2, g.cy + g.ch / 2);
        this._toastNode.addChild(box);

        var dn = new cc.DrawNode();
        box.addChild(dn, 0);
        msFillRound(dn, -w / 2, -h / 2, w, h, h / 2, MS_C.ink, 232);

        var t = new ccui.Text(str, MS_FONT, 15);
        t.setAnchorPoint(cc.p(0.5, 0.5));
        t.setPosition(0, 0);
        t.setColor(msc(MS_C.white));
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
                self._build();
                return true;
            },
            onTouchMoved: function (t) {
                // Trượt ra khỏi thứ đang đè thì bỏ nó — đường huỷ một cú bấm lỡ tay.
                if (self._down === null) return;
                if (self._hit(t.getLocation()) !== self._down) {
                    self._down = null;
                    self._build();
                }
            },
            onTouchEnded: function (t) {
                var d = self._down;
                self._down = null;
                if (d === null) { self._build(); return; }
                // Chốt lúc NHẢ, và chỉ khi ngón tay còn ở trên đúng thứ đã đè.
                if (self._hit(t.getLocation()) === d) self._fire(d);
                else self._build();
            },
            onTouchCancelled: function () {
                if (self._down === null) return;
                self._down = null;
                self._build();
            }
        }, this);
    },

    _hit: function (p) {
        var g = this._geo(), i, r;
        if (this._in(p, g.back)) return 'back';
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
        if (d === 'back') { _showExitPopup(this); return; }
        if (d === 'play') { this._start(); return; }

        if (!MSProfile.isUnlocked(d)) {
            // Nói ra CẤP NÀO phải thắng, không nói chung chung "chưa mở": cấp phải
            // thắng luôn là cấp ngay trước nó, mà người chơi thì không có lý do gì để
            // biết luật ấy.
            this._toast('CLEAR ' + MS_DIFF[d - 1].name + ' FIRST TO UNLOCK');
            this._build();
            return;
        }

        // Bấm vào thẻ ĐANG chọn thì vào chơi luôn. Người chơi quen sẽ mở game lên và
        // bấm đúng một lần vào cấp mình hay chơi (sảnh đã nhớ sẵn lựa chọn cũ) — bắt
        // họ bấm thêm nút PLAY là một cú bấm thừa mỗi lần vào game.
        if (this._sel === d) { this._start(); return; }

        this._sel = d;
        MSProfile.setDiff(d);
        this._build();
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
                // Ở sảnh, back cứng nghĩa là rời hẳn game -> hỏi xác nhận. Trong màn
                // chơi thì nó chỉ về sảnh nên không hỏi.
                if (key === cc.KEY.escape) _showExitPopup(self);
            }
        }, this);
    }
});
