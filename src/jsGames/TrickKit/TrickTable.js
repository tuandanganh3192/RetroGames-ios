/**
 * TrickKit - TrickTable.js - BAN CHOI dung chung cho hai game AN VONG (Hearts,
 * Spades), vo Tongits Go (14/09, anh chot: Hearts/Spades giong Tongits; sua
 * mot game la game kia doi theo).
 *
 * Tron vao lop ban SAU TgKit.mix:  CardTable.extend(TgKit.mix(TrickTable.mix({...})))
 * TgKit lo phan chung cua CA TAM game (ghe, dong ho, menu, ghep tran, chia bai,
 * emoji, cham tay bai); file nay lo phan chung cua RIENG hai game an vong: bo
 * cuc bon ghe + vong chu thap giua ban, tay bai + la mo (khong danh duoc), la
 * bay vao vong, gom vong ve nguoi an, nhip luot, het gio.
 *
 * Bo cuc (khung ngang, W x 500, giong PusoyDos): minh goc duoi trai (avatar +
 * dong ho + nut emoji), tay bai chom nhau o day, hang nut tren tay bai, bot
 * TRAI / TREN / PHAI (game khai `spots` vi Hearts ghe 1 ben TRAI con Spades
 * ghe 1 ben PHAI), moi ghe MOT la up + so la; bon la cua vong nam chu thap
 * giua ban; dong "X IS THINKING..." duoi vong; PEEK cot phai.
 *
 * Game phai khai (hook):
 *   _ttButtons()          dung hang nut, tra { key: node } (TgKit.button)
 *   _syncButtons()        bat/tat nut theo trang thai
 *   _onTapCard(card)      cham mot la (mac dinh: PLAY -> chon / cham lai = danh)
 *   _legalNow()           danh sach la danh duoc luc nay hoac null (mo la con lai)
 *   _whyIllegal(card)     cau bao khi cham la khong danh duoc
 *   _seatInfo(s)          dong chu duoi ten ghe (diem / cuoc)
 *   _infoLines()          [dong 1, dong 2] cot trai
 *   _turnText()           { name, rest, col } cho dong giua ban
 *   _afterTrick(res)      sau khi gom vong (mac dinh: het van -> _handEnd, khong -> _stepTurn)
 *   _handEnd() / _matchEnd()   bang tong ket
 *   _onTimeUp()           het gio ghe 0 (mac dinh: PLAY -> danh la bot goi y)
 *   _save()               luu (mac dinh khong)
 *   _trickDecor(sp, card) trang tri la vua ra ban (Hearts: quang do Q bich)
 *   _dealerSeat()         ghe chia (Spades) hoac -1
 *   hintBot               bot ghe 0 de goi y / tu danh khi het gio
 */

var TrickTable = {

    mix: function (proto) {
        for (var k in TrickTable.table) {
            if (proto[k] === undefined) proto[k] = TrickTable.table[k];
        }
        return proto;
    },

    table: {

        /** Goi trong ctor ngay sau _tgSkin(). o = { spots: ['L','T','R'] theo ghe 1..3 }. */
        _ttSetup: function (o) {
            o = o || {};
            this.n = 4;
            this.spots = o.spots || ['L', 'T', 'R'];
            this.sp = {};                  // id -> CardSprite (tay minh)
            this.oppSp = [[], [], [], []]; // oppSp[ghe] = [la up]
            this.trickSp = [];             // [{ seat, sp }] la dang nam giua ban
            this.sel = [];
            this.glow = [];                // la vua nhan (Hearts) - vien chop
            this.hideHand = false;         // tay up (Spades hoi Blind Nil)
            this.busy = true;
            this.drag = null;
            this.mode = 'WAIT';
            this.names = ['YOU', '', '', ''];
            this.avKeys = ['avatar_me'];
        },

        /* ================================================================= *
         * 1. KHUNG TINH
         * ================================================================= */

        _build: function () {
            var self = this;
            this._dnHot = new cc.DrawNode();
            this.addChild(this._dnHot, 3);
            // 16/09 (anh soi): bang ten va bang tien can thang TAM AVATAR nhu
            // Tongits/Tonk/Pusoy Dos (truoc day chung lech vao trong ban theo `fx`).
            // 18/09: `_meCount` (Hearts) = ghe minh cung deo huy hieu diem van.
            // 19/09: `_noSeatCount` (Spades) = KHONG deo huy hieu dem o goc
            // avatar. Spades da ghi "BID x WON y" ngay duoi avatar, nen cai huy
            // hieu kia lap lai dung con so y o cach do 30 diem.
            this._tgSeats(4, { count: !this._noSeatCount, align: 'avatar',
                               meCount: !!this._meCount });
            this._lb = {};
            this._lb.hand = this._text('', 14, 0, TgKit.INK2);
            this._lb.a = this._text('', 14, 0, TgKit.INK2);
            this._lb.b = this._text('', 14, 0, TgKit.INK2);
            this._btns = this._ttButtons ? this._ttButtons() : {};
            // 03/10: huy hieu video theo hang NGAY tu luc dung nut - `_syncButtons`
            // chua chay khi chua co `state` (ghep tran, chia bai) nen `ad: true` cu
            // de nut deo video suot doan do du con luot PEEK tang.
            this._btns.peek = TgKit.button(this, 'PEEK', 112, 40, function () { self._onPeek(); }, null,
                                           { skin: 'blue', icon: 'icon_eye', ad: CardProfile.booster('hint') <= 0, size: 16 });
            // 28/09 (anh chot "Hearts va Spades van cho nut sort bai"): cung hinh
            // va cung cho voi sau game kia (`btn_sort`, canh phai hang bai, khong
            // nam trong `_btns` nen khong bi `_tgHandLive` an - no khong phai nuoc di).
            this._btnSort = TonkUi.iconButton(this, 'btn_sort', 60, function () { self._ttSort(); },
                                              TrickTable.Z_TRICK + 30);
            this._clockBuild();
            this._layout(0);
            this._initTouch();
        },

        _layout: function (topPad) {
            this.topPad = topPad || 0;
            if (this._hud) this._hud.setPositionY(-this.topPad);
            if (this._tgClose) this._tgClose.setPosition(28, this.H - 26);   // 14/09: nut menu o goc, khong tut theo banner

            var W = cc.winSize.width, H = cc.winSize.height;
            this.W = W; this.H = H;
            var cx = W / 2;
            var B = TrickTable.SQUEEZE_Y;
            var avail = H - B;
            var s = (avail - this.topPad) / avail;
            if (s > 1) s = 1;
            if (s < 0.70) s = 0.70;
            this.us = s;
            function Y(y0) { return B + (y0 - B) * s; }

            this.handY = 56;
            this.handS = 0.98;
            this.handL = 120;
            this.handR = W - 92;
            // 16/09 (anh soi lan hai): 132 -> 150 nhu Tongits/Tonk/Gin/Poker/
            // Pusoy Dos. O 132 thi la dang chon nhac len cham vao day nut.
            this.btnY = 150;

            this.midY = Y(300);
            this.trickS = 0.64 * s;
            // 29/09 (anh chot): chong bai chia dau van TO va THAP nhu Pusoy Dos
            // (do tam DE chong bai tren BlueStacks: PD day chong cach chu DEALING
            // 32 diem, Hearts cu 100; lech -36 cho 28, -60 thi de len chu) - ty le
            // 0,72 nhu midS cua PD, tam ha 32 diem: day chong cach chu 32 nhu PD.
            this._tgDealS = 0.72 * s;
            this._tgDealDY = -32;
            var mh = CardSprite.H * this.trickS;
            this.trickDY = Math.round(mh * 0.62);
            this.trickDX = Math.round(CardSprite.W * this.trickS * 1.55);
            this.lineY = this.midY - this.trickDY - mh / 2 - 18;
            this.toastY = this.lineY + 4;

            this.oppS = 0.50;
            this.seatY = Y(384);   // 16/09: 404 -> 384, ten bot trai khong con de len nut MENU
            // 19/09 (anh: "voi game ngang co 4 user, bot tren cung slot ten
            // hoi cham tran, keo khu avatar xuong thap them 1 ti"). Bang ten
            // ghe bot nam o `y + 46*s` va cao 18, tuc dinh bang o `y + 55`: voi
            // y = 446 thi dinh o 501, ma khung chi cao 500. 446 -> 432.
            this.topY = Y(432);
            this._tgPlaceSeats(this._tgBotSpots(4, this.seatY, this.topY, this.spots), s);
            // 16/09 (anh chot): ghe minh dich sang TRAI mot chut (58 -> 50) de
            // nut emoji (dat o ax + 46) khong con nam duoi la trai cung cua tay
            // bai - voi 13 la, mep trai la dau nam o x ~ 120.
            this._seat[0].placeMe(50, 82);
            if (this._emoBtn) this._emoBtn.setPosition(this._seat[0].ax + 46, this._seat[0].ay);
            // 16/09 (anh chot): ba dong chu tran o cot trai doi thanh BANG THONG
            // TIN (TgKit._tgInfoCard) - ban nao khai `_infoRows()` thi dung bang,
            // ban nao khong thi van ba dong cu. Ba nhan cu giu lai (an di) cho cac
            // cho khac con tro toi khong vo.
            this._infoX = 10;
            this._infoTop = Y(300);
            this._infoW = 190;
            // Day bang phai o TREN bang ten ghe minh (tam 82 + 58, nua bang 12).
            this._infoBot = 82 + 58 + 12 + 6;
            this._lb.hand.setPosition(16, Y(268));
            this._tgDeckN = 52;                // chong bai chia dung 52 la (TgKit._tgDealFx)
            this._lb.a.setPosition(16, Y(244));
            this._lb.b.setPosition(16, Y(220));
            // 16/09: Hearts/Spades KHONG dung bang duoi avatar lam vi tien - cho
            // do ghi diem TRAN (`_seatInfo` = 'MATCH n'). Em co thu tra vi coin ve
            // cot trai, nhung anh chot: TRONG BAN hai game nay khong can doc so
            // coin -> AN han di. `_tgCoinUseSeat` vua giau bang o cot trai vua tro
            // dich cho xu bay ve bang cua ghe minh (xu van bay va nay bang do).
            // 21/09 (anh chot): vi coin o goc tren phai (TgKit._tgCoinTopRight).
            this._tgCoinTopRight();

            var keys = this._btnOrder || ['a', 'b', 'c'];
            var bw = 124, gap = 12;
            var rowW = keys.length * bw + (keys.length - 1) * gap;
            var x0 = cx - rowW / 2 + bw / 2;
            for (var i = 0; i < keys.length; i++) {
                if (this._btns[keys[i]]) this._btns[keys[i]].setPosition(x0 + i * (bw + gap), this.btnY);
            }
            this._btns.peek.setPosition(W - 62, Y(252));   // 15/09: can giua truc doc
            this._btnSort.setPosition(W - 46, this.handY - 4);   // 28/09: nhu Tongits / Gin / Pusoy Dos

            if (this.state) this._syncAll(0);
        },

        onBannerHeight: function (h) { this._layout(h || 0); },
        onEnter: function () { this._super(); this.scheduleUpdate(); },
        onExit: function () { this.detachBanner(); this._clockStop(); this._super(); },
        update: function (dt) { this._clockTick(dt); },

        /** Vi tri la trong vong chu thap cua ghe `seat`. */
        _trickXY: function (seat) {
            var cx = this.W / 2, y = this.midY;
            var spot = (seat === 0) ? 'S' : this.spots[seat - 1];
            if (spot === 'S') return { x: cx, y: y - this.trickDY };
            if (spot === 'T') return { x: cx, y: y + this.trickDY };
            if (spot === 'L') return { x: cx - this.trickDX, y: y };
            return { x: cx + this.trickDX, y: y };
        },

        _oppCardPos: function (seat) {
            var sv = this._seat[seat];
            return { x: sv.ax + sv.dir * (31 + 10 + CardSprite.W * this.oppS / 2), y: sv.ay };
        },

        /** Bo bai xep truoc (cheat): TrickKit.deal chia la i cho ghe i & 3. */
        _tgDealMap: function () {
            var out = [[], [], [], []];
            for (var i = 0; i < 52; i++) out[i & 3].push(i);
            return out;
        },

        /* ================================================================= *
         * 2. DONG BO HINH
         * ================================================================= */

        _syncAll: function (dur) {
            if (!this.state) return;
            this._want = {};
            this._syncHand(dur);
            this._reap();
            this._syncOpp();
            this._syncSeats();
            this._syncInfo();
            if (this._syncButtons) this._syncButtons();
        },

        _put: function (card, x, y, scale, faceUp, z, dur) {
            var sp = this.sp[card];
            if (!sp) {
                sp = new CardSprite(card, !!faceUp);
                sp.setScale(scale);
                sp.setPosition(x, y);
                this.addChild(sp, z);
                this.sp[card] = sp;
            }
            this._want[card] = 1;
            this._tint(sp, false);
            sp.setLocalZOrder(z);
            if (sp.faceUp !== !!faceUp) sp.flip(!!faceUp);
            sp.setScale(scale);
            if (dur > 0) sp.moveTo(x, y, dur);
            else sp.setPosition(x, y);
            return sp;
        },

        _reap: function () {
            for (var k in this.sp) {
                if (this._want[k]) continue;
                var sp = this.sp[k];
                delete this.sp[k];
                if (!sp || !sp.getParent()) continue;
                sp.stopAllActions();
                sp.runAction(cc.sequence(cc.spawn(cc.fadeOut(0.25), cc.scaleTo(0.25, sp.getScale() * 0.85)),
                                         cc.removeSelf()));
            }
        },

        /** Tay minh: giu thu tu keo xep, la chon nhac len, la khong danh duoc thi mo. */
        _syncHand: function (dur) {
            var st = this.state, i;
            var hand = st.hands[0];
            var initial = TrickKit.sortHand(hand.slice());
            var order = this._keepHandOrder(hand, initial);
            var n = order.length;
            var row = this._tgHandRow(n);
            var legal = this._legalNow ? this._legalNow() : null;
            var x = row.x0;
            this.handHit = [];
            this._handCenters = [];
            for (i = 0; i < n; i++) {
                var c = order[i];
                var lift = (this.sel.indexOf(c) >= 0) ? TrickTable.SEL_LIFT : 0;
                var sp = this._put(c, x, this.handY + lift, this.handS, !this.hideHand,
                                   TrickTable.Z_CARD + 40 + i, dur);
                if (!sp._ttOp) { sp.setCascadeOpacityEnabled(true); sp._ttOp = true; }
                if (legal && legal.indexOf(c) < 0) this._tint(sp, true, 0, cc.color(0, 0, 0, 115));
                sp.setHint(this.glow.indexOf(c) >= 0);
                // 18/09: ban game co the phu them mau rieng len tung la tren tay
                // (Hearts: ba la vua nhan duoc phu XANH LA vai giay).
                if (this._handTint) this._handTint(sp, c);
                this._tgHandSlot(i, n, c, x, row);
                x += row.step;
            }
            this.order = order;
            if (this.drag && this.sp[this.drag.c]) {
                this.sp[this.drag.c].stopAllActions();
                this.sp[this.drag.c].setPosition(this.drag.x, this.drag.y);
                this.sp[this.drag.c].setLocalZOrder(CardSprite.Z_DRAG);
            }
        },

        /**
         * 28/09 (anh chot): nut SORT cho Hearts / Spades - "de user xep bai nhanh
         * voi de nhin hon". Hai kieu: THEO CHAT (mac dinh, `TrickKit.sortHand`:
         * bich - co - ro - chuon, trong chat la manh truoc) <-> THEO BAC (la manh
         * truoc, cung bac thi theo thu tu chat). Tay dang dung kieu chat (hoac
         * vua chia) thi bam la sang bac; tay dang lech (da keo tay, dang kieu bac)
         * thi bam la ve chat - cung y "don lai truoc, doi kieu sau" cua `_tgSort`.
         * Khong dung `_tgSort` chung vi no gom BO set / run cua nhom rummy.
         */
        _ttSort: function () {
            var st = this.state;
            // 29/09 (anh soi Hearts/Spades: spam SORT dau van truoc khi chia thi hien
            // mot la): state da chia xong (tay du 13 la) tu truoc khi `_dealing`
            // duoc bat o `_dealAll`, nen chan theo `_handLive` - chi bat o callback
            // chia xong (`_tgHandLive(true)`), tat tu luc ghep tran (TgKit).
            if (!st || !st.hands || !st.hands[0] || !st.hands[0].length || this._dealing || !this._handLive) return;
            var hand = st.hands[0].slice();
            var bySuit = TrickKit.sortHand(hand.slice());
            var cur = this._handOrder || this.order || bySuit;
            var mode = (cur.join(',') === bySuit.join(',')) ? 'rank' : 'suit';
            var order = bySuit;
            if (mode === 'rank') {
                order = hand.slice().sort(function (a, b) {
                    var d = TrickKit.power(a) - TrickKit.power(b);   // 29/09 (anh chot): tang dan
                    if (d) return d;
                    return TrickKit.SUIT_ORDER[(a / 13) | 0] - TrickKit.SUIT_ORDER[(b / 13) | 0];
                });
            }
            this._sortMode = mode;
            this._handOrder = order;
            // Xep lai la doi cho het: la dang nhac (chon) ha xuong, nhu `_tgSort`.
            this.sel = [];
            this._syncHand(TgKit.SORT_DUR);
            if (this._syncButtons) this._syncButtons();
        },

        /** Bot: MOT la up + so la con lai. */
        _syncOpp: function () {
            var st = this.state, s;
            for (s = 1; s < 4; s++) {
                var total = st.hands[s].length;
                var want = Math.min(1, total);
                var arr = this.oppSp[s];
                while (arr.length > want) { var g = arr.pop(); if (g.getParent()) g.removeFromParent(true); }
                var p = this._oppCardPos(s);
                while (arr.length < want) {
                    var ns = new CardSprite(-1, false);
                    ns.setScale(this.oppS);
                    ns.setPosition(p.x, p.y);
                    this.addChild(ns, TrickTable.Z_CARD);
                    arr.push(ns);
                }
                if (arr.length) this._stockBadge(arr[0], total, 'plate', 46, 28);
            }
        },

        _syncSeats: function () {
            var st = this.state, s;
            var dealer = this._dealerSeat ? this._dealerSeat() : -1;
            for (s = 0; s < 4; s++) {
                var sv = this._seat[s];
                var live = !!st && (st.phase === 'PLAY' || st.phase === 'BID');
                sv.turn.setVisible(live && st.turn === s);
                sv.dealer.setVisible(s === dealer);
                if (this._seatInfo) sv.setInfo(this._seatInfo(s));
                // 18/09: ghe 0 cung dat chu - huy hieu chi hien khi ban game bat
                // `_meCount`, con khong thi `setCount` chi ghi vao mot node an.
                if (this._seatCount) sv.setCount(this._seatCount(s));
            }
        },

        _syncInfo: function () {
            this.refreshCoins();
            if (this._infoRows) {
                this._lb.hand.setVisible(false);
                this._lb.a.setVisible(false);
                this._lb.b.setVisible(false);
                var card = this._tgInfoCard(this._infoX, this._infoTop, this._infoW, this._infoRows(), this._infoBot);
                // Bang "HAND n" bay ve chinh hang dau cua bang thong tin.
                this._tgHandLbl = card.v[0];
                var t0 = this._turnText ? this._turnText() : null;
                if (t0) this._setTurnLine(t0.name || '', t0.rest || '', t0.col, t0.pre || '');
                return;
            }
            var lines = this._infoLines ? this._infoLines() : ['', ''];
            this._lb.hand.setString(lines[0] || '');
            this._lb.a.setString(lines[1] || '');
            this._lb.b.setString(lines[2] || '');
            var t = this._turnText ? this._turnText() : null;
            if (t) this._setTurnLine(t.name || '', t.rest || '', t.col, t.pre || '');
        },

        /* ================================================================= *
         * 3. NHIP LUOT
         * ================================================================= */

        _stepTurn: function () {
            var self = this, st = this.state;
            if (!st) return;
            if (st.phase === 'HAND_END') { this._clockStop(); this._handEnd(); return; }
            if (st.phase === 'MATCH_END') { this._clockStop(); this._matchEnd(); return; }
            if (st.phase !== 'PLAY') return;

            var key = 'P' + st.turn + ':' + st.trickNo + ':' + st.trick.length;
            if (key !== this._clkKey) {
                this._clkKey = key;
                this._clockStart(st.turn, this.tgDefs.USER_SEC || 15);
            }
            if (st.turn === 0) {
                this.mode = 'PLAY';
                this.busy = false;
                this.sel = [];
                this._syncAll(TgKit.SNAP);
                return;
            }
            this.mode = 'WAIT';
            this.busy = true;
            this._syncAll(TgKit.SNAP);
            this._emoThink();
            var sec = TrickTable.BOT_MIN + Math.random() * (TrickTable.BOT_MAX - TrickTable.BOT_MIN);
            this.scheduleOnce(function () {
                if (!self.state || self.state.phase !== 'PLAY' || self.state.turn === 0) return;
                var card;
                try { card = self.bots[st.turn].pick(st); }
                catch (e) { cc.log((self.game || 'TT').toUpperCase() + ': bot loi: ' + e); card = st.legalMoves(st.turn)[0]; }
                self._playCard(st.turn, card);
            }, sec);
        },

        /** Danh mot la cho `seat`: la bay vao vong, xong moi buoc tiep. */
        _playCard: function (seat, card) {
            var self = this, st = this.state;
            var res = st.play(seat, card);
            if (!res.ok) { cc.log((this.game || 'TT').toUpperCase() + ': nuoc bi tu choi ghe ' + seat + ' la ' + card); this._stepTurn(); return; }
            this._clockStop();
            this._clkKey = '';
            this.busy = true;
            this._tgHotClear();
            var dst = this._trickXY(seat), sp;
            if (seat === 0) {
                sp = this.sp[card];
                delete this.sp[card];
                if (!sp) { sp = new CardSprite(card, true); sp.setPosition(this.W / 2, this.handY); this.addChild(sp); }
                sp.stopAllActions();
                this._tint(sp, false);
                sp.setHint(false);
                this.sel = [];
            } else {
                var from = this._oppCardPos(seat);
                sp = new CardSprite(card, false);
                sp.setScale(this.oppS);
                sp.setPosition(from.x, from.y);
                this.addChild(sp);
                sp.flip(true);
            }
            sp.setLocalZOrder(TrickTable.Z_TRICK + this.trickSp.length);
            sp.runAction(cc.scaleTo(TrickTable.FLY, this.trickS));
            sp.moveTo(dst.x, dst.y, TrickTable.FLY);
            if (this._trickDecor) this._trickDecor(sp, card);
            this.trickSp.push({ seat: seat, sp: sp });
            cc.log((this.game || 'TT').toUpperCase() + ': ghe ' + seat + ' danh ' + card);

            this._syncHand(TgKit.SNAP);
            this._syncOpp();
            this._syncSeats();
            this._syncInfo();
            if (this._syncButtons) this._syncButtons();
            if (this._save) this._save();

            if (!res.trickDone) {
                this.scheduleOnce(function () { self._stepTurn(); }, TrickTable.FLY);
                return;
            }
            this.mode = 'WAIT';
            this.scheduleOnce(function () { self._collectTrick(res); }, TrickTable.FLY + TrickTable.HOLD);
        },

        /**
         * SO BAI cuoi vong roi gom bon la ve avatar nguoi an (anh chot 16/09).
         * Ba nhip:
         *   1. la cao nhat sang len (vien vang `setHint`), phong to mot ti roi
         *      rung lac nhu dang mung - ba la kia dung im,
         *   2. bon la don ve GIUA ban thanh mot chong,
         *   3. chong do bay ve avatar nguoi thang va tat.
         */
        _collectTrick: function (res) {
            var self = this;
            var old = this.trickSp;
            this.trickSp = [];
            // 18/09 (anh chot Hearts): ban game co the dien mot hoat canh TRUOC
            // khi bon la bay di (Hearts: +1 / +13 do giua tung la roi gop lai).
            // Hook tra ve so giay can cho; 0 / khong co thi gom ngay nhu cu.
            var d = this._trickPreFx ? (this._trickPreFx(old, res) || 0) : 0;
            if (d > 0) {
                this.scheduleOnce(function () { self._collectRun(old, res); }, d);
                return;
            }
            this._collectRun(old, res);
        },

        _collectRun: function (old, res) {
            var self = this, i;
            var sv = this._seat[res.winner];
            var HI = TrickTable.WIN_HILITE, cx = this.W / 2, cy = this.midY;
            // 18/09: khoang lang giua nhip DON VE GIUA va nhip BAY VE AVATAR.
            // Hearts keo dai no ra de con tho cho so diem vua gop hien ro.
            var PS = this._trickPause || 0.12;
            for (i = 0; i < old.length; i++) {
                (function (sp, isWin) {
                    var k = sp.getScale() || 1;
                    sp.stopAllActions();
                    var head;
                    if (isWin) {
                        sp.setLocalZOrder(TrickTable.Z_TRICK + 9);
                        if (sp.setHint) sp.setHint(true);
                        head = cc.sequence(
                            cc.scaleTo(0.12, k * 1.22).easing(cc.easeBackOut()),
                            cc.rotateTo(0.06, -8), cc.rotateTo(0.09, 8),
                            cc.rotateTo(0.09, -7), cc.rotateTo(0.09, 7),
                            cc.rotateTo(0.06, 0),
                            cc.delayTime(Math.max(0, HI - 0.51)));
                    } else {
                        head = cc.delayTime(HI);
                    }
                    sp.runAction(cc.sequence(
                        head,
                        cc.spawn(cc.moveTo(0.20, cx, cy).easing(cc.easeSineInOut()),
                                 cc.scaleTo(0.20, k * 0.92), cc.rotateTo(0.20, 0)),
                        cc.delayTime(PS),
                        cc.spawn(cc.moveTo(0.30, sv.ax, sv.ay).easing(cc.easeSineIn()),
                                 cc.scaleTo(0.30, 0.3), cc.fadeOut(0.30)),
                        cc.removeSelf()));
                })(old[i].sp, old[i].seat === res.winner);
            }
            if (this._trickTaken) this._trickTaken(res);
            this.scheduleOnce(function () {
                self._syncSeats();
                self._syncInfo();
                if (self._save) self._save();
                if (self._afterTrick) { self._afterTrick(res); return; }
                if (res.handDone) self._handEnd(); else self._stepTurn();
            }, HI + 0.20 + PS + 0.32);
        },

        /** Het gio ghe 0 (TgKit._clockTick goi). */
        _autoPlay: function () {
            if (this._onTimeUp) { this._onTimeUp(); return; }
            if (this.mode !== 'PLAY' || !this.state || this.state.turn !== 0) return;
            var c = this.hintBot ? this.hintBot.pick(this.state) : this.state.legalMoves(0)[0];
            this._toast('TIME UP');
            this._tryPlay(c);
        },

        /** Danh la cua minh neu hop le; tra true khi da danh. */
        _tryPlay: function (card) {
            var st = this.state;
            if (this.mode !== 'PLAY' || this.busy || !st || st.turn !== 0 || st.phase !== 'PLAY') return false;
            if (!st.isLegal(0, card)) {
                this._toast(this._whyIllegal ? this._whyIllegal(card) : 'CANNOT PLAY THAT CARD');
                return false;
            }
            this._playCard(0, card);
            return true;
        },

        /* ================================================================= *
         * 4. CHAM (TgKit._tgTouchInit)
         * ================================================================= */

        _initTouch: function () {
            var self = this;
            this._tgTouchInit({
                ok: function () {
                    var st = self.state;
                    return !!(st && st.phase !== 'HAND_END' && st.phase !== 'MATCH_END' && !self.hideHand);
                },
                hot: function (p) {
                    if (self.mode === 'PLAY' && !self.busy && p.y > self.handY + TrickTable.DROP_ABOVE) {
                        self._tgHotBox(self.W / 2, self.midY, self.trickDX * 2 + CardSprite.W * self.trickS + 30,
                                       self.trickDY * 2 + CardSprite.H * self.trickS + 16);
                    } else self._tgHotClear();
                },
                hotClear: function () { self._tgHotClear(); },
                drop: function (card, p) {
                    if (self.mode === 'PLAY' && !self.busy && p.y > self.handY + TrickTable.DROP_ABOVE) {
                        return self._tryPlay(card);
                    }
                    return false;
                },
                // 02/10 (anh chot): cham dup = danh la do (nhu keo vao giua ban). Chi
                // pha PLAY luot minh; PASS (Hearts) / GIVE / BID (Spades) va ngoai
                // luot thi tra false -> nhu cham thuong.
                dbl: function (card) {
                    if (self.mode !== 'PLAY' || self.busy) return false;
                    self._tryPlay(card);   // khong hop le thi toast ly do
                    return true;
                },
                tap: function (card) {
                    if (self._onTapCard) { self._onTapCard(card); return; }
                    self._tapPlay(card);
                }
            });
        },

        /** Mac dinh: cham lan MOT nhac la, cham lai thi ha xuong (17/09). Danh la
         *  bang nut PLAY, keo vao giua ban hoac CHAM DUP (02/10, `dbl` o tren). */
        _tapPlay: function (card) {
            if (this.mode !== 'PLAY' || this.busy) return;
            // 17/09 (anh chot, ap dung CA 8 GAME): cham LAN HAI vao la dang dang thi
            // HA XUONG, khong danh ra nua. Muon danh thi bam nut PLAY hoac keo la
            // vao giua ban - hai duong do deu co chu, kho bam nham.
            if (this.sel.length === 1 && this.sel[0] === card) {
                this.sel = [];
                this._syncHand(TgKit.SNAP);
                if (this._syncButtons) this._syncButtons();
                return;
            }
            if (!this.state.isLegal(0, card)) {
                this._toast(this._whyIllegal ? this._whyIllegal(card) : 'CANNOT PLAY THAT CARD');
                return;
            }
            this.sel = [card];
            this._syncHand(TgKit.SNAP);
            if (this._syncButtons) this._syncButtons();
        },

        /** Nut PLAY: danh la dang chon. */
        _onPlay: function () {
            if (this.mode !== 'PLAY' || this.busy) return;
            if (this.sel.length !== 1) { this._toast('SELECT A CARD FIRST'); return; }
            this._tryPlay(this.sel[0]);
        },

        /* ================================================================= *
         * 5. VAN MOI / NAP LAI
         * ================================================================= */

        /**
         * Hop dong chung voi `TgKit._tgMatchmake` (20/09): ban phai TRONG truoc
         * khi chu "FINDING PLAYERS" hien ra. Hearts/Spades von goi
         * `_clearSprites` bang tay ngay truoc `_tgJoinSeats` - gio di qua day
         * cho giong bay game con lai.
         */
        _tgWipeBoard: function () { this._clearSprites(); },

        /** Don sprite cua van truoc. */
        _clearSprites: function () {
            var k, i;
            for (k in this.sp) if (this.sp[k] && this.sp[k].getParent()) this.sp[k].removeFromParent(true);
            this.sp = {};
            for (i = 0; i < this.oppSp.length; i++) {
                for (k = 0; k < this.oppSp[i].length; k++) if (this.oppSp[i][k].getParent()) this.oppSp[i][k].removeFromParent(true);
            }
            this.oppSp = [[], [], [], []];
            for (i = 0; i < this.trickSp.length; i++) if (this.trickSp[i].sp.getParent()) this.trickSp[i].sp.removeFromParent(true);
            this.trickSp = [];
            this.sel = [];
            this.glow = [];
            this.drag = null;
            this._handOrder = null;
            this._clockStop();
            this._clkKey = '';
            this._tgHotClear();
        },

        /**
         * Mo van: HAND n -> chia bai -> vao pha (cb). `fresh` = van moi (day du
         * 13 la, chua danh) - nap lai giua van thi chi dung hinh roi vao thang.
         */
        _openHand: function (fresh, cb) {
            var self = this;
            // Dung bang thong tin truoc: `_tgHandIntro` doc `_tgHandLbl` de biet
            // bay ve dau, ma nhan do nam trong bang.
            // 18/09 (anh soi Hearts): `_dealing` bat tu day den khi chia XONG.
            // Dong huong dan giua ban doc co nay de khong bao "TAP 3 CARDS FOR..."
            // trong khi bai con chua ve den tay.
            this._dealing = !!fresh;
            // 18/09 (anh soi): `_dealShow` chi bat khi CHONG BAI da hien ra, tuc
            // luc `_tgDealFx` chay. Bang "HAND n" chay truoc do khong duoc mang
            // chu DEALING - luc ay chua co gi de chia ca.
            this._dealShow = false;
            if (this.state) this._syncInfo();
            this._clearSprites();
            this.busy = true;
            this.mode = 'WAIT';
            for (var i = 0; i < 4; i++) this._seat[i].hidePts();
            // 15/09 (anh chot): day nut chi hien SAU khi chia xong. Nap lai giua
            // van (fresh = false) thi khong chia, hien ngay.
            if (!fresh) { this._dealing = false; this._tgHandLive(true); this._syncAll(0); if (cb) cb(); return; }
            this._tgHandLive(false);
            this._tgHandIntro('HAND ' + this.state.handNo, function () {
                if (!self.getParent()) return;
                self._syncAll(0);
                self._dealShow = true;
                self._syncInfo();
                self._tgDealFx(function () {
                    self._dealing = false;
                    self._tgHandLive(true);
                    self._syncInfo();
                    if (cb) cb();
                });
            });
        },

        /** Bay `cards` tu tay minh ve avatar ghe `to` (chuyen bai / dua dong doi). */
        _flyToSeat: function (cards, to, dur, cb) {
            var sv = this._seat[to], i;
            for (i = 0; i < cards.length; i++) {
                var sp = this.sp[cards[i]];
                if (!sp) continue;
                delete this.sp[cards[i]];
                sp.stopAllActions();
                sp.setHint(false);
                this._tint(sp, false);
                sp.setLocalZOrder(TrickTable.Z_TRICK + 10 + i);
                sp.runAction(cc.sequence(
                    cc.spawn(cc.moveTo(dur, sv.ax, sv.ay).easing(cc.easeSineInOut()), cc.scaleTo(dur, 0.3)),
                    cc.fadeOut(0.1), cc.removeSelf()));
            }
            this.scheduleOnce(function () { if (cb) cb(); }, dur + 0.12);
        },

        /** Bang xem bai ghe `seat` (PEEK): hang la ngua + thanh dem nguoc, tu dong. */
        _peekPanel: function (title, hand, sec, cb) {
            var self = this;
            var cards = hand.slice();
            TrickKit.sortHand(cards);
            var sc = 0.72, step = 44;
            var H_CARDS = Math.round(CardSprite.H * sc);
            var ph = 20 + 6 + 14 + H_CARDS + 14 + 30 + 22;
            var panel = TgKit.panel(this, 720, ph);
            var tt = TonkUi.text(title, 22, { color: TgKit.c(TgKit.GOLD) });
            tt.setPosition(panel.x + panel.w / 2, panel.y + ph - 22 - 15);
            panel.node.addChild(tt, 2);
            var cardY = panel.y + 20 + 6 + 14 + H_CARDS / 2;
            var x0 = panel.x + panel.w / 2 - (cards.length - 1) * step / 2;
            for (var i = 0; i < cards.length; i++) {
                var sp = new CardSprite(cards[i], true);
                sp.setScale(sc);
                sp.setPosition(x0 + i * step, cardY);
                panel.node.addChild(sp, 3 + i);
            }
            var barW = 560;
            var bar = new cc.DrawNode();
            CardTable.roundRect(bar, 0, 0, barW, 6, 3, TgKit.c(TgKit.GOLD), TgKit.c(TgKit.GOLD));
            bar.setPosition(panel.x + (panel.w - barW) / 2, panel.y + 20);
            panel.node.addChild(bar, 3);
            bar.runAction(cc.scaleTo(sec, 0, 1));
            panel.node.runAction(cc.sequence(cc.delayTime(sec), cc.callFunc(function () {
                panel.node.removeFromParent(true);
                if (cb) cb();
            })));
            return panel;
        }
    }
};

TrickTable.SQUEEZE_Y  = 132;
TrickTable.SEL_LIFT   = 12;     // 16/09: bang Tongits
TrickTable.DROP_ABOVE = 70;
TrickTable.FLY        = 0.28;     // la bay vao vong
TrickTable.HOLD       = 0.62;     // du 4 la, dung ngan nay roi moi gom
TrickTable.WIN_HILITE = 0.85;     // 16/09: la cao nhat sang + rung bao lau truoc khi gom
TrickTable.BOT_MIN    = 0.45;     // bot nghi
TrickTable.BOT_MAX    = 1.1;
TrickTable.Z_CARD     = 20;
TrickTable.Z_TRICK    = 60;
TrickTable.Z_LABEL    = 60;
