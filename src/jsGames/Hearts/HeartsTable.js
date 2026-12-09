/**
 * Hearts - HeartsTable.js - BAN CHOI, vo Tongits Go (14/09, anh chot: Hearts /
 * Spades giong Tongits, phan chung nam o TgKit + TrickKit/TrickTable).
 *
 * File nay chi con phan RIENG cua Hearts: pha CHUYEN BAI (chon 3 la, PASS, la
 * bay sang nguoi nhan, 3 la vua nhan chop vien), luat "la nao danh duoc" doc
 * tu HeartsState, quang do Q bich, "danh lai vong vua roi" (video, 1 lan /
 * tran), PEEK chon xem tay ai, bang tong ket van 4 cot, tong ket tran, luu /
 * nap giua tran, thuong coin.
 *
 * Tang nay KHONG BIET LUAT: hoi HeartsState (legalMoves / play / lastHand).
 */

/**
 * 04/11 (reskin GRAND OCEAN LINER): `HeartsLiner.table` (HeartsLinerTable.js + HeartsLinerShow.js) GHI DE ham cung ten
 * o day VA ham cung ten cua TrickTable / TgKit (hai lop do chi tron vao cho con trong); ban goc cua file nay giu lai
 * duoi ten `_pt<ten>` (vd `_pt_turnText`), ban goc TrickTable / TgKit goi qua `TrickTable.table.<ten>.call(this)` /
 * `TgKit.table.<ten>.call(this)`.
 */
var HeartsTable = CardTable.extend(TgKit.mix(TrickTable.mix((function (o) {
    var mix = (typeof HeartsLiner !== 'undefined' && HeartsLiner.table) ? HeartsLiner.table : {};
    for (var k in mix) {
        if (o[k] !== undefined) o['_pt' + k] = o[k];
        o[k] = mix[k];
    }
    return o;
})({

    ctor: function (scene, levelIdx, resume) {
        this._super({
            portrait: false,
            title: 'HEARTS',
            font: HeartsDefs.FONT,
            showCoins: true,
            onExitGame: function () { scene.backToLobby(); }
        });
        this._tgSkin();
        this.rulesText = HeartsTable.RULES;
        this.rulesPages = HeartsTable.RULES_PAGES;
        // Ghe 1 ben TRAI: "nguoi ke tiep" trong bai = ben trai minh, va Hearts
        // noi chu PASS LEFT ngay van dau (xem docs/GAMES/Hearts.md).
        this._ttSetup({ spots: ['L', 'T', 'R'] });
        this.unit = TgKit.pref('hearts', 'unit', HeartsDefs.UNIT_CHOICES, HeartsDefs.UNIT_DEFAULT);   // coin / diem

        this.scene = scene;
        this.levelIdx = (levelIdx === undefined) ? CardProfile.autoLevel('hearts') : levelIdx;
        this.state = null;
        this.bots = [null, null, null, null];
        this.hintBot = null;
        this.peekLeft = 1;
        this.replayLeft = HeartsDefs.REPLAY_PER_MATCH;
        this.coinRound = 0;
        this._snapTrick = null;
        this._arrow = null;

        this._build();
        this._tgInit(HeartsDefs, 'hearts');
        this._newMatch(!!resume);
    },

    /* ===================================================================== *
     * 1. NUT + THONG TIN (hook cua TrickTable)
     * ===================================================================== */

    _ttButtons: function () {
        var self = this;
        this._btnOrder = ['pass', 'play', 'hint'];
        return {
            pass: TgKit.button(this, 'PASS', 124, 42, function () { self._onPass(); }, null, { skin: 'purple' }),
            play: TgKit.button(this, 'PLAY', 124, 42, function () { self._onPlay(); }, null, { skin: 'green' }),
            hint: TgKit.button(this, 'HINT', 124, 42, function () { self._onHint(); }, null, { skin: 'yellow' })
        };
    },

    _syncButtons: function () {
        var st = this.state, b = this._btns;
        if (!st) return;
        var live = !this.busy && (st.phase === 'PASS' || st.phase === 'PLAY');
        b.pass.setEnabled(this.mode === 'PASS' && !this.busy && this.sel.length === 3);
        b.play.setEnabled(this.mode === 'PLAY' && !this.busy && st.turn === 0 && this.sel.length === 1 &&
                          st.isLegal(0, this.sel[0]));
        b.hint.setEnabled(live && (this.mode === 'PASS' || (this.mode === 'PLAY' && st.turn === 0)));
        b.peek.setEnabled(this.peekLeft > 0 && live && (this.mode === 'PASS' || this.mode === 'PLAY'));
        b.peek.setAd(CardProfile.booster('hint') <= 0);
    },

    _legalNow: function () {
        var st = this.state;
        if (this.mode === 'PLAY' && st && st.phase === 'PLAY' && st.turn === 0) return st.legalMoves(0);
        return null;
    },

    _whyIllegal: function (card) {
        var st = this.state;
        var suit = (card / 13) | 0;
        if (st.trick.length === 0) {
            if (st.trickNo === 0) return 'FIRST TRICK MUST START WITH 2 OF CLUBS';
            if (suit === HeartsState.SUIT_HEART) return 'HEARTS NOT BROKEN YET';
            return 'CANNOT LEAD THAT CARD';
        }
        var led = (st.trick[0].card / 13) | 0;
        if (suit !== led && TrickKit.hasSuit(st.hands[0], led)) return 'MUST FOLLOW SUIT';
        if (st.trickNo === 0 && HeartsState.pointsOf(card) > 0) return 'NO POINTS ON THE FIRST TRICK';
        return 'CANNOT PLAY THAT CARD';
    },

    // 18/09 (anh chot): ghe MINH cung deo huy hieu diem van nhu ba bot.
    _meCount: true,

    /**
     * Duoi ten ghe: TONG diem = diem tran da chot + diem dang an trong van nay.
     *
     * 18/09 (anh chot): "MATCH n" khong noi duoc n la gi, va no dung yen ca van
     * trong khi huy hieu canh avatar cu tang - hai so canh nhau ma khong cong
     * duoc vao dau. Doi thanh `TOTAL` va cong luon diem van vao: an them la
     * thay so nay nhich len ngay.
     */
    _seatInfo: function (s) {
        // 01/10 (play test may that): `scoreHand()` da cong diem van vao
        // `score` (HAND_END / MATCH_END) ma `pointsTaken` van con nguyen toi
        // van sau - cong them lan nua la bang ket van ghi MATCH 12 con avatar
        // ghi TOTAL: 24. Chi cong diem DANG AN khi van con dang danh.
        // 09/11 (anh soi ban trang): la thu 13 roi xuong la `scoreHand()` cong luon - TOTAL nhay khi vong cuoi con nam tren
        // ban (ban trang: nguoi ban 24 -> 0, ba nguoi kia +26), lo ket qua truoc man SHOOT THE MOON. Chua toi `_handEnd`
        // (`_shownDet`) thi van la diem dau van + diem dang hien.
        var st = this.state, live = (st.phase === 'PASS' || st.phase === 'PLAY'), det = st.lastHand;
        if (!live && det && det !== this._shownDet) return 'TOTAL: ' + (st.score[s] - det.delta[s] + this._ptsShownOf(s));
        return 'TOTAL: ' + (st.score[s] + (live ? this._ptsShownOf(s) : 0));
    },
    /** Huy hieu nho canh avatar bot: diem dang an trong VAN nay. */
    _seatCount: function (s) { return this._ptsShownOf(s); },

    /**
     * 28/09 (anh soi "diem o khu avatar update som"): diem DANG HIEN o avatar,
     * nhu `_wonShown` cua Spades. State cong diem ngay luc la thu tu roi xuong
     * ban, con `_syncSeats` chay sau moi la - nen huy hieu va TOTAL nhay len
     * truoc khi bon la (va so +x) kip bay ve avatar. Chi `_ptsShownSet` (goi luc
     * chong bai CHAM avatar: `_ptsFx` va `_afterTrick`) moi chep diem that sang.
     * Dau van / nap lai / choi lai vong thi chep ngay (`_resumePhase`, `_doRedo`).
     */
    _ptsShownOf: function (s) {
        var st = this.state, p = this._ptsShown;
        if (!p || p.hand !== st.handNo) return st.pointsTaken(s);
        return p.v[s] | 0;
    },
    _ptsShownSet: function () {
        var st = this.state, v = [];
        if (!st) { this._ptsShown = null; return; }
        for (var s = 0; s < 4; s++) v.push(st.pointsTaken(s));
        this._ptsShown = { hand: st.handNo, v: v };
    },

    /**
      * 16/09 (anh che ba dong chu tran "khong giong game"): bang thong tin goc
      * trai. Bon hang so + mot hang trang thai bich.
      */
    _infoRows: function () {
        var st = this.state;
        // 18/09 (anh chot): bo 'YOUR POINTS' (da chuyen ve huy hieu canh avatar)
        // va bo 'TRICK' (dem so la con lai tren tay la biet, thong tin thua).
        return [
            { k: 'HAND',    v: st.handNo },
            { k: 'PLAY TO', v: st.target },
            { full: st.heartsBroken ? 'HEARTS BROKEN' : 'HEARTS SAFE',
              col: st.heartsBroken ? cc.color(255, 120, 120) : TgKit.c(TgKit.INK2) }
        ];
    },

    _infoLines: function () {
        var st = this.state;
        // 18/09: rut theo `_infoRows` - diem van da nam canh avatar.
        return ['HAND ' + st.handNo + '  -  TO ' + st.target,
                st.heartsBroken ? 'HEARTS BROKEN' : 'HEARTS SAFE'];
    },

    _turnText: function () {
        var st = this.state;
        // 18/09 (anh soi): dang chia thi chua duoc bao viec phai lam - nguoi choi
        // doc "TAP 3 CARDS FOR..." trong khi tay con trong.
        if (this._dealing) return { name: '', rest: this._dealShow ? 'DEALING...' : '' };
        // 17/09 (anh chot): noi ro VIEC PHAI LAM, khong chi noi chuyen cho ai.
        if (st.phase === 'PASS') {
            // 18/09 (anh chot): CUNG MOT DONG TU voi nhan canh mui ten (CHOOSE),
            // va ten nguoi nhan mang dung mau ghe cua ho.
            var pt = st.passTo(0);
            return { pre: 'CHOOSE 3 CARDS FOR', name: this.names[pt],
                     rest: '- THEN PRESS PASS', col: TgKit.seatColor(pt) };
        }
        if (st.phase !== 'PLAY') return { name: '', rest: '' };
        if (st.turn !== 0) return { name: this.names[st.turn], rest: ' IS THINKING...', col: TgKit.seatColor(st.turn) };
        if (st.trick.length === 0) return { name: '', rest: st.trickNo === 0 ? 'YOUR LEAD - PLAY THE 2 OF CLUBS' : 'YOUR LEAD' };
        return { name: '', rest: 'YOUR TURN - FOLLOW ' + HeartsTable.SUIT_NAME[(st.trick[0].card / 13) | 0] };
    },

    _syncInfo: function () {
        this.refreshCoins();
        var card = this._tgInfoCard(this._infoX, this._infoTop, this._infoW, this._infoRows(), this._infoBot);
        this._lb.hand.setVisible(false);
        this._lb.a.setVisible(false);
        this._lb.b.setVisible(false);
        this._tgHandLbl = card.v[0];
        // 16/09 (anh chot): lan DAU TIEN co bich vo trong van thi bao giua man
        // roi cat chu ve dung cai nhan nay - khong thi nhan doi mau o goc trai
        // ma khong ai thay.
        if (this.state.heartsBroken && !this._hbShown) {
            this._hbShown = true;
            this._hbStage();
        }
        var t = this._turnText();
        // 18/09: ban nay co `_syncInfo` RIENG nen phai tu chuyen `pre` xuong -
        // quen mot cho la doan chu dung truoc ten bien mat.
        this._setTurnLine(t.name || '', t.rest || '', t.col, t.pre || '');
    },

    /**
     * 17/09 (anh chot): chu do 'HEARTS BROKEN' dap ra giua ban roi bay ve LAP
     * KHIT len dong chu trang cung noi dung o bang trai, cham dat thi NAY nhe
     * mot cai. Khac `TgKit._tgPopNote` o cho ham do co nho ve 0,12 va mo di -
     * nhin nhu chu "bien mat", khong phai "lap vao".
     */
    /**
     * 18/09 (anh chot): dien BA NHIP cho ro dau duoi, dung bat chu ra giua ban
     * trong khi nguoi choi con dang nhin la bai:
     *   1. la co (hoac Q bich) VUA danh xuong rung lac + sang len,
     *   2. chu HEARTS BROKEN moi bat ra giua ban, tren mot bang nen toi,
     *   3. bang nen tat, chu bay ve nhan o bang trai.
     */
    _hbStage: function () {
        var self = this;
        var n = this.trickSp ? this.trickSp.length : 0;
        var sp = n ? this.trickSp[n - 1].sp : null;
        // Moc de cum "+diem" cua vong nay biet ma xep hang doi: hai hoat canh
        // deu la chu DO giua ban, dien chong len nhau thi khong doc duoc gi.
        this._hbT = Date.now();
        var wait = 0;
        if (sp) {
            // 18/09 (anh soi "la co do khong danh xuong ban, van nam tren tay"):
            // `_syncInfo` chay NGAY trong `_playCard`, luc la bai moi vua duoc
            // giao `moveTo` ra giua ban. Ban cu goi `stopAllActions()` o day nen
            // no GIET LUON cu bay do - la dung im tai cho cu. Phai doi la ha
            // canh (`TrickTable.FLY`) roi moi duoc dung vao no.
            var SHAKE = 0.46, lead = TrickTable.FLY + 0.05;
            this.scheduleOnce(function () {
                if (!sp.getParent()) return;
                var k = sp.getScale() || 1;
                sp.stopAllActions();
                if (sp.setHint) sp.setHint(true);
                sp.setLocalZOrder(TrickTable.Z_TRICK + 9);
                sp.runAction(cc.sequence(
                    cc.scaleTo(0.10, k * 1.20).easing(cc.easeBackOut()),
                    cc.rotateTo(0.06, -10), cc.rotateTo(0.08, 10),
                    cc.rotateTo(0.08, -8), cc.rotateTo(0.08, 8),
                    cc.rotateTo(0.06, 0),
                    cc.scaleTo(0.12, k),
                    cc.callFunc(function () { if (sp.setHint) sp.setHint(false); })));
            }, lead);
            wait = lead + SHAKE;
        }
        this.scheduleOnce(function () {
            self._hbFx(self._infoCard ? self._infoCard.v[2] : null);
        }, wait);
    },

    _hbFx: function (tgt) {
        var p = tgt ? this._tgPosIn(tgt) : null;
        var node = new cc.Node();
        node.setCascadeOpacityEnabled(true);
        var lb = TonkUi.text('HEARTS BROKEN', 26, { color: cc.color(255, 90, 90) });
        // 18/09 (anh chot): dung giua ban thi chu phai co BANG NEN toi cho noi
        // (nen ban xanh + chu do la mau chim). Bang chi song luc chu dung yen,
        // toi nhip bay ve goc thi mo di - luc do chu phai lap khit len dong chu
        // trang o bang trai, con bang nen se lam lo cai lop do.
        var bgW = Math.round(lb.getContentSize().width) + 44;
        var plate = TonkUi.slice('plate', bgW, 44);
        plate.setPosition(0, 1);
        node.addChild(plate, 0);
        node.addChild(lb, 1);
        this.addChild(node, CardTable.Z_HUD - 1);
        // 18/09: cao han mep tren cum bai giua ban - de o +24 thi bang nen dap
        // ngay len bon la vua danh, ma nhip TRUOC do lai la rung chinh mot la
        // trong do. Chu phai bat ra BEN TREN cum bai moi noi duoc hai nhip.
        node.setPosition(this.W / 2, this.midY + 78);
        node.setScale(0.1);
        if (!p) {
            node.runAction(cc.sequence(
                cc.scaleTo(0.28, 1.15).easing(cc.easeBackOut()),
                cc.scaleTo(0.12, 1), cc.delayTime(0.8),
                cc.spawn(cc.fadeOut(0.3), cc.scaleTo(0.3, 0.5)), cc.removeSelf()));
            return node;
        }
        plate.runAction(cc.sequence(cc.delayTime(1.08), cc.fadeOut(0.2)));
        // Ty le dich = be ngang chu TRANG / be ngang chu do o co 1. Do tren
        // node dich chu khong doan theo co chu: bang thong tin co the bi ep
        // nho lai khi co banner.
        var wSrc = Math.max(1, lb.getContentSize().width);
        var wDst = Math.max(1, tgt.getContentSize().width * tgt.getScale());
        var k = wDst / wSrc;
        node.runAction(cc.sequence(
            cc.scaleTo(0.26, 1.15).easing(cc.easeBackOut()),
            cc.scaleTo(0.12, 1),
            cc.delayTime(0.7),
            cc.spawn(cc.moveTo(0.44, p.x, p.y).easing(cc.easeSineInOut()),
                     cc.scaleTo(0.44, k)),
            // Cham dat thi nay nhe roi tat - chu trang o duoi lo ra, dung cho.
            cc.scaleTo(0.09, k * 1.3).easing(cc.easeSineOut()),
            cc.scaleTo(0.11, k).easing(cc.easeSineIn()),
            cc.delayTime(0.12),
            cc.fadeOut(0.18),
            cc.removeSelf()));
        return node;
    },

    /** Quang do duoi Q bich khi no ra ban - ve MOT lan, la con cua la bai. */
    _trickDecor: function (sp, card) {
        if (card !== HeartsState.QUEEN_SPADES) return;
        var w = CardSprite.W, h = CardSprite.H, m = 9;
        var dn = new cc.DrawNode();
        CardTable.roundRect(dn, -m, -m, w + m * 2, h + m * 2, 12, cc.color(220, 40, 40, 190), cc.color(220, 40, 40, 190));
        sp.addChild(dn, -1);
    },

    /* ===================================================================== *
     * 2. TRAN / VAN
     * ===================================================================== */

    _newMatch: function (resume) {
        // 16/09 (anh chot): khong con CONTINUE - `resume` luon la false, van moi
        // la con duong DUY NHAT vao ban. Giu tham so de chu ky ham khong doi
        // (CardLobby van goi play(resume)), nhung khong nap ban luu nua.
        var self = this, st = null, s;
        if (false) {
            var d = HeartsTable.loadSave();
            if (d) {
                st = new HeartsState({});
                if (!st.restore(d)) st = null;
                else {
                    this.lastAdMs = d.adMs || 0;
                    this.replayLeft = (d.rp === undefined) ? HeartsDefs.REPLAY_PER_MATCH : (d.rp | 0);
                }
            }
        }
        var fresh = !st;
        if (!st) {
            this._tgRigHook(this._tgDealMap());
            st = new HeartsState({
                seed: (Date.now() & 0x7fffffff) | 1,
                target: HeartsTable.getTarget(),
                oldMoon: HeartsDefs.OLD_MOON,
                shootSun: HeartsDefs.SHOOT_SUN,
                eraseHundred: HeartsDefs.ERASE_100
            });
            this.replayLeft = HeartsDefs.REPLAY_PER_MATCH;
        }
        this.state = st;
        this._hbShown = !!st.heartsBroken;
        for (s = 1; s < 4; s++) this.bots[s] = new HeartsBot(s, this.levelIdx, { seed: st.seed });
        this.hintBot = new HeartsBot(0, 1, { seed: st.seed ^ 0x5eed });
        this.peekLeft = 1;
        this.coinRound = 0;
        this._snapTrick = null;
        // 20/09: `_clearSprites` khong con goi o day - `TgKit._tgMatchmake` tu
        // goi `_tgWipeBoard` truoc man "dang tim nguoi" cho CA NHOM (xem do).
        this._syncSeats();
        this._tgJoinSeats(4, st.seed, function () {
            // Nap lai giua van (da danh vai la / dang tong ket) thi khong chia lai.
            var dealt = fresh || st.phase === 'PASS' ||
                        (st.phase === 'PLAY' && st.trickNo === 0 && st.trick.length === 0);
            self._openHand(dealt, function () { self._resumePhase(); });
        });
    },

    _resumePhase: function () {
        var ph = this.state.phase;
        this._ptsShownSet();   // 28/09: van moi / nap lai - diem hien = diem that
        if (ph === 'PASS') { this._startPass(); return; }
        if (ph === 'PLAY') { this._stepTurn(); return; }
        if (ph === 'HAND_END') {
            // Ban luu khong giu chi tiet cham diem: khong co thi qua van moi.
            if (this.state.lastHand) this._handEnd(); else this._newHand();
            return;
        }
        this._matchEnd();
    },

    _newHand: function () {
        var self = this;
        this._hbShown = false;   // 16/09: van moi, bich lai "chua vo"
        this._tgRigHook(this._tgDealMap());
        this.state.newHand();
        this.peekLeft = 1;
        this.coinRound = 0;
        this._snapTrick = null;
        this._save();
        this._openHand(true, function () { self._resumePhase(); });
    },

    /* ===================================================================== *
     * 3. CHUYEN BAI
     * ===================================================================== */

    _startPass: function () {
        var st = this.state, s;
        for (s = 1; s < 4; s++) st.setPass(s, this.bots[s].pass(st));
        this.mode = 'PASS';
        this.busy = false;
        this.sel = [];
        this.glow = [];
        this._syncAll(0);
        // 16/09 (anh chot): mui ten tro THANG VAO AVATAR nguoi se nhan bai. Truoc
        // day no nhun ben duoi bang tien, doc ra thanh "tro vao cai ten". Dat no
        // ben canh avatar phia TRONG ban roi xoay cho dau mui ten huong vao
        // avatar; nhun ngang (ra-vao) thay vi len-xuong.
        var to = st.passTo(0), sv = this._seat[to];
        if (!this._arrow) {
            this._arrow = TonkUi.icon('arrow_down', 34, 34);
            this.addChild(this._arrow, 46);
        }
        this._arrow.setVisible(true);
        var adir = (sv.dir === undefined || sv.dir >= 0) ? 1 : -1;
        this._arrow.setRotation(adir > 0 ? 90 : 270);
        this._bobX(this._arrow, sv.ax + adir * 54, sv.ay, adir);
        this._passTip(to, sv, adir);
        this._clkKey = 'PASS' + st.handNo;
        // Chon 3 la can doc ca tay: cho lau hon luot danh.
        this._clockStart(0, (this.tgDefs.USER_SEC || 15) + 10);
    },

    _hideArrow: function () {
        if (this._arrow) { this._arrow.stopAllActions(); this._arrow.setVisible(false); }
        if (this._passTipNode) {
            this._passTipNode.removeFromParent(true);
            this._passTipNode = null;
        }
    },

    /**
     * 18/09 (anh chot): mui ten tro vao avatar da noi "gui cho AI", nhung chua
     * noi "gui MAY la". Dan mot nhan nho ngay sau DUOI mui ten: 'CHOOSE 3 CARDS
     * FOR <ten>', trong do TEN mang dung mau cua ghe do (bang mau ten canh avatar
     * nguoi ay) de mat noi duoc hai cho voi nhau ngay.
     */
    _passTip: function (seat, sv, adir) {
        if (this._passTipNode) { this._passTipNode.removeFromParent(true); this._passTipNode = null; }
        var GAP = 5;   // LabelTTF cat khoang trang o hai dau khi do be ngang
        var t1 = TonkUi.text('CHOOSE 3 CARDS FOR', 12,
                             { color: cc.color(232, 236, 242), ax: 0, font: TonkUi.FONT });
        var t2 = TonkUi.text(this.names[seat], 12,
                             { color: TgKit.seatColor(seat), ax: 0, font: TonkUi.FONT });
        var w1 = Math.round(t1.getContentSize().width);
        var w2 = Math.round(t2.getContentSize().width);
        var pad = 11, w = w1 + GAP + w2 + pad * 2;
        var node = new cc.Node();
        var plate = TonkUi.slice('plate', w, 24);
        plate.setPosition(0, 0);
        node.addChild(plate, 0);
        t1.setPosition(-w / 2 + pad, 1);
        t2.setPosition(-w / 2 + pad + w1 + GAP, 1);
        node.addChild(t1, 1);
        node.addChild(t2, 1);
        this.addChild(node, 46);
        this._passTipNode = node;
        // Ngay sau DUOI mui ten (mui ten rong 34, nhun +-9), day tiep ve phia
        // trong ban; kep lai neu cham mep man.
        var x = sv.ax + adir * (54 + 17 + 9 + 8 + w / 2);
        x = Math.max(w / 2 + 8, Math.min(this.W - w / 2 - 8, x));
        // 18/09 (anh chot): nhan nhun THEO mui ten - dung `_bobX` voi cung huong
        // va cung luc khoi dong nen hai cai di y het nhau, doc ra thanh MOT cum.
        this._bobX(this._passTipNode, x, sv.ay, adir);
    },

    /** Ba la vua nhan duoc: phu XANH LA (khong dung vien vang cua `glow`). */
    _handTint: function (sp, card) {
        if (!this._gotGreen || !this._gotGreen.length) return;
        if (this._gotGreen.indexOf(card) < 0) return;
        this._tint(sp, true, 0, HeartsTable.GOT_COL);
    },

    /**
     * 18/09 (anh chot): bao MINH VUA NHAN BAI CUA AI, giua man, ten mang mau ghe
     * cua nguoi dua. Bang nen toi + chu, no ra roi tu tat.
     */
    _gotNote: function (fromSeat) {
        var GAP = 5;
        var t1 = TonkUi.text('YOU RECEIVED 3 CARDS FROM', 20,
                             { color: cc.color(255, 255, 255), ax: 0 });
        var t2 = TonkUi.text(this.names[fromSeat], 20,
                             { color: TgKit.seatColor(fromSeat), ax: 0 });
        var w1 = Math.round(t1.getContentSize().width);
        var w2 = Math.round(t2.getContentSize().width);
        var pad = 22, w = w1 + GAP + w2 + pad * 2;
        var node = new cc.Node();
        node.setCascadeOpacityEnabled(true);
        var plate = TonkUi.slice('plate', w, 42);
        plate.setPosition(0, 0);
        node.addChild(plate, 0);
        t1.setPosition(-w / 2 + pad, 1);
        t2.setPosition(-w / 2 + pad + w1 + GAP, 1);
        node.addChild(t1, 1);
        node.addChild(t2, 1);
        this.addChild(node, CardTable.Z_HUD - 1);
        // 28/09 (anh soi): o `midY + 78` bang de len cum bot phia tren - ha ve
        // DUNG GIUA BAN (pha chuyen bai chua co la nao o do).
        node.setPosition(this.W / 2, this.midY);
        node.setScale(0.2);
        node.runAction(cc.sequence(
            cc.scaleTo(0.24, 1.12).easing(cc.easeBackOut()),
            cc.scaleTo(0.10, 1),
            cc.delayTime(HeartsTable.GOT_HOLD),
            cc.spawn(cc.fadeOut(0.26), cc.scaleTo(0.26, 0.8)),
            cc.removeSelf()));
        return node;
    },

    /*
     * 17/09 (anh chot): BO han song gon tay bai o pha chuyen bai (`_passWave`).
     * No lam ca hang bai rung len moi 2,4 s, nhin roi mat; viec can lam da noi
     * bang chu o dong giua ban roi.
     */

    _onTapCard: function (card) {
        if (this.busy) return;
        if (this.mode === 'PASS') {
            var k = this.sel.indexOf(card);
            if (k >= 0) this.sel.splice(k, 1);
            else if (this.sel.length < 3) this.sel.push(card);
            else { this._toast('TAP A LIFTED CARD TO SWAP IT'); return; }
            this._syncHand(TgKit.SNAP);
            this._syncButtons();
            return;
        }
        this._tapPlay(card);
    },

    _onPass: function () {
        if (this.mode !== 'PASS' || this.busy) return;
        if (this.sel.length !== 3) { this._toast('PICK 3 CARDS TO PASS'); return; }
        this._finishPass(this.sel.slice());
    },

    _finishPass: function (cards) {
        var self = this, st = this.state;
        if (!st.setPass(0, cards)) return;
        this.mode = 'WAIT';
        this.busy = true;
        this._clockStop();
        this._hideArrow();
        this.sel = [];
        this._syncButtons();
        var to = st.passTo(0), s2, from = -1;
        for (s2 = 0; s2 < 4; s2++) if (st.passTo(s2) === 0) { from = s2; break; }
        this._flyToSeat(cards, to, HeartsDefs.PASS_FLY, function () {
            if (!self.getParent()) return;
            var got = st.received(0).slice();
            if (!st.doPass()) {
                cc.log('HEARTS: doPass that bai - mo lai pha chuyen bai');
                self._startPass();
                return;
            }
            self._save();
            // 18/09 (anh chot): ba la KHONG hien ra tu hu vo nua. Nghi mot nhip,
            // roi chinh nguoi dua "vut" ba la vao tay minh; ha canh xong chung
            // phu XANH LA mot lat (khong phai vien vang) va giua man bao ro la
            // nhan cua ai.
            self.glow = [];
            self._gotGreen = (from >= 0) ? got.slice() : [];
            self._syncAll(0);
            // 28/09 (anh chot trinh tu): ba la moi KHONG duoc lo ra truoc - giau
            // ngay sau `_syncAll` (truoc day chung dung san trong tay 0,45 s roi
            // moi thay la bay tu bot toi). Chu "YOU RECEIVED 3 CARDS FROM" bat
            // len TRUOC, nghi GOT_WAIT, ba la bay ve tay, cham tay roi nghi them
            // GOT_AFTER moi vao pha tiep theo.
            var gi;
            if (from >= 0) for (gi = 0; gi < got.length; gi++) if (self.sp[got[gi]]) self.sp[got[gi]].setVisible(false);
            if (from >= 0) self._gotNote(from);
            self.scheduleOnce(function () {
                if (!self.getParent() || !self.state) return;
                self._passIn(got, from, function () {
                    if (!self.getParent() || !self.state) return;
                    self.scheduleOnce(function () {
                        if (!self.getParent() || !self.state) return;
                        self._gotGreen = [];
                        self._syncHand(0);
                    }, HeartsTable.GOT_HOLD);
                    self.scheduleOnce(function () {
                        if (!self.getParent() || !self.state) return;
                        self._stepTurn();
                    }, HeartsTable.GOT_AFTER);
                });
            }, HeartsTable.GOT_WAIT);
        });
    },

    /**
     * Ba la tu ghe `from` BAY VAO tay minh. Ba la that da nam dung cho cua no
     * trong tay (sau `_syncAll`) nhung bi giau di; ba la UP bay tu LA BAI cua
     * nguoi dua (la up dai dien tay bot, `_oppCardPos`) ve dung cho do, cham noi
     * thi la that hien ra.
     *
     * 03/10 (anh chot): truoc bay tu AVATAR - nhin nhu bai moc tu mat nguoi ra.
     * Nay rut tu chinh tay bai cua bot, cung co la (`oppS`) va cung cho voi la
     * bot danh ra giua ban (`_playCard`), roi lon dan toi co la trong tay minh.
     */
    _passIn: function (cards, from, cb) {
        var self = this, i, list = [];
        var sv = (from >= 0) ? this._seat[from] : null;
        for (i = 0; i < cards.length; i++) {
            var sp = this.sp[cards[i]];
            if (!sp) continue;
            sp.setVisible(false);
            list.push({ sp: sp, x: sp.getPositionX(), y: sp.getPositionY(), s: sp.getScale() || 1 });
        }
        if (!sv || !list.length) {
            for (i = 0; i < list.length; i++) list[i].sp.setVisible(true);
            if (cb) cb();
            return;
        }
        // 28/09: chu "YOU RECEIVED..." da bat o `_finishPass`, TRUOC khi la bay.
        // 28/09 (anh che nhanh qua): 0,40 / 0,11 -> 0,55 / 0,16 - ba la vut sang
        // tay minh cham rai hon, moi la cach nhau ro hon.
        var FLY = 0.55, STEP = 0.16;
        var src = this._oppCardPos(from);
        for (i = 0; i < list.length; i++) {
            (function (e, n) {
                var t = new CardSprite(-1, false);
                t.setScale(self.oppS);
                t.setRotation((n - 1) * 16);
                t.setPosition(src.x, src.y);
                self.addChild(t, TrickTable.Z_CARD + 60 + n);
                t.runAction(cc.sequence(
                    cc.delayTime(STEP * n),
                    cc.spawn(cc.moveTo(FLY, e.x, e.y).easing(cc.easeSineInOut()),
                             cc.scaleTo(FLY, e.s), cc.rotateTo(FLY, 0)),
                    cc.callFunc(function () { e.sp.setVisible(true); }),
                    cc.removeSelf()));
            })(list[i], i);
        }
        this.scheduleOnce(function () { if (cb) cb(); },
                          STEP * (list.length - 1) + FLY + 0.12);
    },

    _onHint: function () {
        if (this.busy || !this.state) return;
        if (this.mode === 'PASS') {
            this.sel = this.hintBot.pass(this.state).slice();
            this._syncHand(TgKit.SNAP);
            this._syncButtons();
            return;
        }
        if (this.mode === 'PLAY' && this.state.turn === 0) {
            this.sel = [this.hintBot.pick(this.state)];
            this._syncHand(TgKit.SNAP);
            this._syncButtons();
        }
    },

    /** Het gio: dang chuyen bai thi bot chon ho; dang danh thi danh la goi y. */
    _onTimeUp: function () {
        if (!this.state) return;
        if (this.mode === 'PASS') {
            this._toast('TIME UP');
            this._finishPass(this.hintBot.pass(this.state).slice());
            return;
        }
        if (this.mode === 'PLAY' && this.state.turn === 0) {
            this._toast('TIME UP');
            this._tryPlay(this.hintBot.pick(this.state));
        }
    },

    /* ===================================================================== *
     * 4. VONG - danh lai vong vua roi
     * ===================================================================== */

    _stepTurn: function () {
        var st = this.state;
        // Anh chup o DAU moi vong - nguyen lieu cho "danh lai vong vua roi".
        if (st && st.phase === 'PLAY' && st.trick.length === 0) this._snapTrick = st.serialize();
        TrickTable.table._stepTurn.call(this);
    },

    /**
     * 18/09 (anh chot): TRUOC khi bon la bay ve nguoi an, dien ro so diem.
     *
     *   1. moi la co / Q bich bat ra mot so DO ngay giua la: +1, +13,
     *   2. bon so don ve giua ban va gop thanh MOT so +x (tong),
     *   3. so tong bay ve avatar nguoi an, huy hieu diem o do zoom nhe mot cai.
     *
     * Tra ve so giay `TrickTable._collectTrick` phai cho truoc khi gom bai; vong
     * nao khong co diem thi tra 0 va gom ngay nhu cu.
     */
    _trickPreFx: function (old, res) {
        var self = this, i;
        // Vong vua lam vo bich: doi ca hoat canh HEARTS BROKEN (rung la -> bat
        // chu -> bay ve goc, khoang 2.4s ke tu luc rung) roi moi dien tiep.
        var lead = 0;
        if (this._hbT) {
            lead = Math.max(0, HeartsTable.HB_ALL - (Date.now() - this._hbT) / 1000);
            this._hbT = 0;
        }
        var tot = 0, items = [];
        for (i = 0; i < old.length; i++) {
            var sp = old[i].sp;
            var pts = HeartsState.pointsOf(sp.cardId);
            if (pts <= 0) continue;
            tot += pts;
            items.push({ sp: sp, pts: pts });
        }
        if (!tot) {
            this._trickPause = 0;
            // Khong co diem nhung vua vo bich thi van phai cho chu bay ve goc
            // xong moi duoc gom bai (anh chot: danh xuong -> hien chu -> bay ve
            // goc -> moi gom).
            return lead;
        }
        // Vong CO diem thi keo dai khoang lang giua nhip don va nhip bay, de so
        // tong vua gop kip hien ro truoc khi ca cum bay ve avatar.
        this._trickPause = HeartsTable.TRICK_PAUSE;

        if (lead > 0) {
            this.scheduleOnce(function () { self._ptsFx(items, tot, res); }, lead);
        } else {
            this._ptsFx(items, tot, res);
        }
        return lead + HeartsTable.PTS_ALL;
    },

    /** Phan dien that su cua `_trickPreFx` (tach ra de con cho HEARTS BROKEN). */
    _ptsFx: function (items, tot, res) {
        var self = this, i;
        var COL = cc.color(255, 74, 74);
        var cx = this.W / 2, cy = this.midY;
        // Moc thoi gian, tinh tu luc ham nay chay (`_trickPreFx` tra ve PTS_ALL
        // nen `_collectRun` bat dau dung o moc do):
        //   0                     so +diem bat ra tren tung la,
        //   PTS_ALL               bon la bat dau nhip SANG LEN cua nguoi an,
        //   PTS_ALL + WIN_HILITE  bon la DON VE GIUA (0,20 s) - so diem phai don
        //                         ve theo, dung nhip, roi gop thanh mot so,
        //   ... + 0,20 + PAUSE    ca chong bai VA so tong cung bay ve avatar.
        var GA = HeartsTable.PTS_ALL + TrickTable.WIN_HILITE;   // luc don ve giua
        var GD = 0.20;                                          // do dai nhip don
        var PAUSE = HeartsTable.TRICK_PAUSE;
        var FLY = 0.30;                                         // dung do dai la bay
        var POP = 0.26;
        for (i = 0; i < items.length; i++) {
            (function (it) {
                var lb = TonkUi.text('+' + it.pts, 30, { color: COL });
                lb.setCascadeOpacityEnabled(true);
                lb.setPosition(it.sp.getPositionX(), it.sp.getPositionY());
                self.addChild(lb, CardTable.Z_HUD - 1);
                lb.setScale(0.1);
                lb.runAction(cc.sequence(
                    cc.scaleTo(POP, 1.25).easing(cc.easeBackOut()),
                    cc.scaleTo(0.10, 1),
                    cc.delayTime(Math.max(0, GA - POP - 0.10)),
                    // Don ve giua ban DUNG NHIP voi bon la, roi tat - so TONG
                    // hien len ngay tai cho do.
                    cc.spawn(cc.moveTo(GD, cx, cy).easing(cc.easeSineInOut()),
                             cc.scaleTo(GD, 0.55), cc.fadeOut(GD)),
                    cc.removeSelf()));
            })(items[i]);
        }

        var sv = this._seat[res.winner];
        this.scheduleOnce(function () {
            var big = TonkUi.text('+' + tot, 44, { color: COL });
            big.setCascadeOpacityEnabled(true);
            big.setPosition(cx, cy);
            big.setScale(0.3);
            self.addChild(big, CardTable.Z_HUD - 1);
            big.runAction(cc.sequence(
                cc.scaleTo(PAUSE * 0.45, 1.35).easing(cc.easeBackOut()),
                cc.scaleTo(PAUSE * 0.25, 1.1),
                cc.delayTime(PAUSE * 0.30),
                // Bay CUNG LUC va cung quang duong voi chong bai.
                cc.spawn(cc.moveTo(FLY, sv.ax, sv.ay).easing(cc.easeSineIn()),
                         cc.scaleTo(FLY, 0.45), cc.fadeOut(FLY)),
                cc.callFunc(function () {
                    // Chong bai va so tong cung ha canh: huy hieu nhay len so moi
                    // ngay, khong doi `_syncSeats` cuoi hoat canh.
                    // 28/09: chinh luc nay moi chep diem that sang diem hien.
                    self._ptsShownSet();
                    self._syncSeats();
                    self._zoomCount(res.winner);
                }),
                cc.removeSelf()));
        }, GA + GD);
    },

    /** Huy hieu diem van canh avatar `seat` phong to mot cai roi ve cho. */
    _zoomCount: function (seat) {
        var sv = this._seat[seat];
        if (!sv) return;
        var q = [sv.cntBg, sv.cnt], i;
        for (i = 0; i < q.length; i++) {
            if (!q[i] || !q[i].isVisible()) continue;
            q[i].stopAllActions();
            q[i].runAction(cc.sequence(
                cc.scaleTo(0.14, 1.55).easing(cc.easeBackOut()),
                cc.scaleTo(0.18, 1).easing(cc.easeSineIn())));
        }
    },

    _trickTaken: function (res) {
        // 09/11: vong cuoi chot BAN TRANG - bo cam xuc theo vong (minh om diem -> bot 'win' (cool) dung luc bi +26), de
        // `_handEnd` bat cam xuc theo ket qua van.
        var det = res.handDone && this.state && this.state.lastHand;
        if (det && det.moon >= 0) return;
        if (res.points > 0) this._emoBot(res.winner, res.points >= HeartsDefs.REPLAY_MIN_PTS ? 'lose' : 'think', 0.5);
        if (res.winner === 0 && res.points > 0) {
            for (var s = 1; s < 4; s++) this._emoBot(s, 'win', 0.25);
        }
    },

    _afterTrick: function (res) {
        // 28/09: bon la vua cham avatar (vong khong diem thi `_ptsFx` khong
        // chay) - chep diem that sang diem hien roi ve lai ghe.
        this._ptsShownSet();
        this._syncSeats();
        if (res.handDone) { this._handEnd(); return; }
        if (this._offerRedo(res)) return;
        this._stepTurn();
    },

    /** Mot luot moi TRAN, doi video; chi moi khi vong vua roi nang. */
    _offerRedo: function (res) {
        var self = this;
        if (this.replayLeft <= 0 || res.winner !== 0) return false;
        if (res.points < HeartsDefs.REPLAY_MIN_PTS || !this._snapTrick) return false;
        this.mode = 'WAIT';
        this.busy = true;
        var panel = TgKit.panel(this, 500, 232);
        var tt = TonkUi.text('THAT TRICK COST YOU ' + res.points, 24, { color: cc.color(255, 122, 122) });
        tt.setPosition(panel.x + panel.w / 2, panel.y + panel.h - 42);
        panel.node.addChild(tt, 2);
        TgKit.panelText(panel, 'WATCH A VIDEO TO PLAY IT AGAIN', 16, panel.h - 80, TgKit.c(TgKit.INK));
        TgKit.panelText(panel, 'ONCE PER MATCH  -  BOTS WILL REPLY DIFFERENTLY', 12, panel.h - 106, TgKit.c(TgKit.INK2));
        var close = function () { panel.node.removeFromParent(true); };
        var b1 = TgKit.button(this, 'REDO TRICK', 200, 46, function () {
            close();
            CardAds.reward('hearts_redo', function (ok) {
                if (ok) self._doRedo();
                else { self._toast('NO VIDEO RIGHT NOW'); self._stepTurn(); }
            });
        }, panel.node, { skin: 'orange', ad: true, size: 17 });
        b1.setPosition(panel.x + panel.w / 2 - 108, panel.y + 42);
        var keep = function () { close(); self._stepTurn(); };
        var b2 = TgKit.button(this, 'KEEP IT', 160, 46, keep, panel.node, { skin: 'blue', size: 17 });
        b2.setPosition(panel.x + panel.w / 2 + 96, panel.y + 42);
        // 02/10 (play test vong 3 #E): day la hop HOI nen phim back = KEEP IT (luat
        // "hop hoi dang mo thi back la NO"). TgKit.panel khong tu khai `_onBack`
        // nen truoc day back bat LEAVE MATCH? de len, dong LEAVE thi hop van mo.
        panel.node._onBack = keep;
        return true;
    },

    _doRedo: function () {
        var self = this;
        var st = new HeartsState({});
        if (!st.restore(this._snapTrick)) { this._toast('CANNOT REDO'); this._stepTurn(); return; }
        this.replayLeft--;
        this.state = st;
        this._ptsShownSet();   // 28/09: state lui ve dau vong, diem hien lui theo
        this._save();
        this._toast('TRICK REPLAYED');
        this._openHand(false, function () { self._stepTurn(); });
    },

    /* ===================================================================== *
     * 5. PEEK - chon xem tay ai
     * ===================================================================== */

    _onPeek: function () {
        var self = this;
        if (this.peekLeft <= 0 || this.busy) return;
        if (this.mode !== 'PASS' && this.mode !== 'PLAY') return;
        if (CardProfile.useBooster('hint')) { this._choosePeek(); return; }
        CardAds.reward('hearts_peek', function (ok) {
            if (ok) self._choosePeek();
            else self._toast('NO VIDEO RIGHT NOW');
        });
    },

    _choosePeek: function () {
        var self = this;
        var panel = TgKit.panel(this, 520, 200);
        var tt = TonkUi.text('WHOSE HAND?', 26, { color: TgKit.c(TgKit.GOLD) });
        tt.setPosition(panel.x + panel.w / 2, panel.y + panel.h - 40);
        panel.node.addChild(tt, 2);
        TgKit.panelText(panel, 'YOU GET ' + HeartsDefs.PEEK_SEC + ' SECONDS', 14, panel.h - 72, TgKit.c(TgKit.INK2));
        for (var i = 1; i <= 3; i++) {
            (function (seat) {
                var b = TgKit.button(self, self.names[seat], 150, 46, function () {
                    panel.node.removeFromParent(true);
                    self._doPeek(seat);
                }, panel.node, { skin: 'blue', size: 16 });
                b.setPosition(panel.x + panel.w / 2 + (seat - 2) * 162, panel.y + 48);
            })(i);
        }
    },

    _doPeek: function (seat) {
        var self = this;
        this.peekLeft = 0;
        this._syncButtons();
        this._peekPanel(this.names[seat] + ' HOLDS', this.state.hands[seat], HeartsDefs.PEEK_SEC,
                        function () { if (self.state) self._syncButtons(); });
    },

    /* ===================================================================== *
     * 6. TONG KET VAN / TRAN
     * ===================================================================== */

    /**
     * 15/09: moi van (trung binh diem phat cua ban - diem phat cua minh) x don
     * vi, cong thang vao vi. `det.delta` da tinh xong ban trang. Tra delta coin.
     */
    _awardCoins: function () {
        var det = this.state.lastHand;
        if (!det) return 0;
        var avg = (det.delta[0] + det.delta[1] + det.delta[2] + det.delta[3]) / 4;
        var delta = Math.round((avg - det.delta[0]) * this.unit);
        this._tgCoinDelta(delta);
        this.coinRound = delta;
        return delta;
    },

    _handEnd: function () {
        var self = this, st = this.state, det = st.lastHand, s;
        if (this._resultOpen) return;
        if (!det) { if (st.phase === 'MATCH_END') this._matchEnd(); else this._newHand(); return; }
        this._resultOpen = true;
        this._shownDet = det;   // 09/11: tu day TOTAL moi hien diem sau van (_seatInfo)
        this.mode = 'WAIT';
        this.busy = true;
        this._clockStop();
        this._syncAll(0);
        var coins = this._awardCoins();
        this._save();
        var lo = Math.min(det.delta[0], det.delta[1], det.delta[2], det.delta[3]);
        var won = (det.delta[0] === lo);
        for (s = 1; s < 4; s++) this._emoBot(s, det.delta[s] === lo ? 'win' : 'lose');
        for (s = 0; s < 4; s++) {
            var d = det.delta[s];
            this._seat[s].showPts((d > 0 ? '+' : '') + d, d === lo ? cc.color(255, 225, 80) : cc.color(255, 140, 140));
            this._seat[s].pts.setScale(0.7);
        }
        this.scheduleOnce(function () {
            self._endFx(won, function () {
                for (var k = 0; k < 4; k++) self._seat[k].hidePts();
                self._resultPanel(det, coins);
            });
        }, 0.8);
    },

    _resultPanel: function (det, coins) {
        var self = this, st = this.state, i;
        var moon = det.moon >= 0;
        var ph = 46 + (moon ? 52 : 0) + 24 + 22 + 40 * 4 + 26 + (coins > 0 ? 80 : (coins < 0 ? 30 : 0)) + 84;
        var panel = TgKit.panel(this, 600, Math.min(this.H - 12, ph));
        var y = panel.h - 40;
        var tt = TonkUi.text('HAND ' + det.handNo + (st.phase === 'MATCH_END' ? '  -  MATCH OVER' : ''), 26,
                             { color: TgKit.c(TgKit.GOLD) });
        tt.setPosition(panel.x + panel.w / 2, panel.y + y);
        panel.node.addChild(tt, 2);
        y -= 38;
        if (moon) {
            TgKit.panelText(panel, (det.moon === 0 ? 'YOU SHOT THE MOON!' : this.names[det.moon] + ' SHOT THE MOON!'),
                            22, y, cc.color(212, 168, 255), TonkUi.FONT_TITLE);
            TgKit.panelText(panel, det.sun >= 0 ? 'ALL 13 TRICKS  -  EVERYONE ELSE +52' : 'EVERYONE ELSE +26',
                            13, y - 24, TgKit.c(TgKit.INK2));
            y -= 52;
        }
        var cName = panel.x + 40, cTook = panel.x + 250, cDelta = panel.x + 420, cTot = panel.x + panel.w - 40;
        var hdr = function (x, s, ax) {
            var t = TonkUi.text(s, 12, { color: TgKit.c(TgKit.INK2), ax: ax, font: TonkUi.FONT });
            t.setPosition(x, panel.y + y);
            panel.node.addChild(t, 2);
        };
        hdr(cName, 'PLAYER', 0); hdr(cTook, 'CARDS TAKEN', 1); hdr(cDelta, 'THIS HAND', 1); hdr(cTot, 'MATCH', 1);
        y -= 26;
        var tookLabel = function (k) {
            var hn = det.hearts ? det.hearts[k] : 0;
            var q = det.queen ? !!det.queen[k] : false;
            if (!hn && !q) return 'CLEAN';
            if (!hn) return 'QUEEN';
            return hn + (hn === 1 ? ' HEART' : ' HEARTS') + (q ? ' +Q' : '');
        };
        var lo = Math.min(det.delta[0], det.delta[1], det.delta[2], det.delta[3]);
        for (i = 0; i < 4; i++) {
            var d = det.delta[i];
            var col = (d === lo) ? TgKit.c(TgKit.GOLD) : TgKit.c(TgKit.INK);
            var cell = function (x, s, ax, c) {
                var t = TonkUi.text(s, 16, { color: c, ax: ax, font: TonkUi.FONT });
                t.setPosition(x, panel.y + y);
                panel.node.addChild(t, 2);
            };
            cell(cName, this.names[i], 0, col);
            cell(cTook, tookLabel(i), 1, TgKit.c(TgKit.INK2));
            cell(cDelta, (d > 0 ? '+' : '') + d, 1, d === 0 ? cc.color(120, 240, 160) :
                 (d >= HeartsDefs.PTS_BAD ? cc.color(244, 132, 132) : col));
            cell(cTot, '' + st.score[i], 1, col);
            y -= 40;
        }
        TgKit.panelText(panel, 'LOWEST SCORE WINS AT ' + st.target, 12, y, TgKit.c(TgKit.INK2));
        y -= 26;
        var goNext = function () {
            panel.node.removeFromParent(true);
            self._resultOpen = false;
            if (st.phase === 'MATCH_END') { self._matchEnd(); return; }
            self._tgNextHand(function () { self._newHand(); });
        };
        var label = (st.phase === 'MATCH_END') ? 'RESULTS' : 'NEXT HAND';
        var btn = TgKit.button(this, label, 190, 48, goNext, panel.node, { skin: 'orange' });
        btn.setPosition(panel.x + panel.w / 2, panel.y + 54);
        this._countdownButton(panel.node, btn, label, goNext);
        if (coins > 0) {
            TgKit.panelText(panel, '+' + coins + ' COINS', 16, y, TgKit.c(TgKit.GOLD), TonkUi.FONT_TITLE);
            self._tgDoubleUp(panel.node, {
                x: panel.x + panel.w / 2, y: panel.y + 108, w: 200, h: 42, z: 2,
                font: TonkUi.FONT, amount: coins, kind: 'hearts_x2',
                onDone: function () { self.refreshCoins(); }
            });
        } else if (coins < 0) {
            TgKit.panelText(panel, coins + ' COINS', 16, y, cc.color(244, 132, 132), TonkUi.FONT_TITLE);
        }
    },

    _matchEnd: function () {
        var self = this, st = this.state;
        this.mode = 'WAIT';
        this.busy = true;
        this._clockStop();
        var won = st.playerWon();
        HeartsTable.clearSave();
        var stats = CardProfile.stats('hearts');
        var first = !(stats.played | 0);
        stats.played = (stats.played | 0) + 1;
        if (won) stats.won = (stats.won | 0) + 1;
        // Diem THAP la tot: tran dau ghi de vo dieu kien (ban ghi trang la 0 = hoan hao gia).
        if (first || st.score[0] < (stats.bestScore | 0)) stats.bestScore = st.score[0];
        CardProfile.touch();
        var bonus = 0;
        if (won) { bonus = TgKit.MATCH_REWARD.win; CardProfile.addCoins(bonus); this.refreshCoins(); }
        // Doi thu manh nhat o Hearts la nguoi diem THAP nhat trong ba may.
        var lo = st.score[1];
        for (var q = 2; q < st.score.length; q++) if (st.score[q] < lo) lo = st.score[q];
        var ask = CardProfile.noteResult('hearts', won,
                      CardProfile.margin(st.score[0], lo));
        CardProfile.flush();
        var buttons = [];
        buttons.push({ label: 'NEW MATCH', skin: 'orange', cb: function () {
            CardAds.onReplayTap(function () { if (ask) self._askEasier(); else self._newMatch(false); });
        } });
        buttons.push({ label: 'LOBBY', skin: 'blue', cb: function () { self.scene.backToLobby(); } });
        this._matchOverPanel({
            names: this.names, chips: st.score.slice(), won: won, gain: bonus,
            lowWins: true, noCoin: true, fmt: function (v) { return v + ' PTS'; },
            sub: st.handNo + ' HANDS  -  ' + CardBot.levelName(this.levelIdx) + '  -  LOWEST SCORE WINS',
            buttons: buttons
        });
    },

    _askEasier: function () {
        var self = this;
        if (this.levelIdx <= 0) { this._newMatch(false); return; }
        var go = function (down) {
            if (down) {
                CardProfile.setBotLevel('hearts', self.levelIdx - 1);
                self.levelIdx--;
            }
            self._newMatch(false);
        };
        this.confirmBox('TRY AN EASIER TABLE?', 'Bots will play softer (now ' + CardBot.levelName(this.levelIdx) + ')',
                        function () { go(true); }, function () { go(false); });
    },

    /* ===================================================================== *
     * 7. LUU / ROI BAN
     * ===================================================================== */

    canLeaveFreely: function () { return !this.state || this.state.phase === 'MATCH_END'; },

    /** Tran duoc luu sau moi nuoc: roi ban khong mat gi. */
    askLeave: function () {
        if (this._leaving) return;
        var self = this;
        if (typeof CardShop !== 'undefined' && CardShop.isOpen()) { CardShop.back(); return; }   // 02/10 (#F)
        if (this.canLeaveFreely()) { this.doLeave(); return; }
        this.confirmBox('LEAVE MATCH?', this.leaveWarning(), function () { HeartsTable.clearSave(); self.doLeave(); }, null, this.leaveWarnCol());
    },

    /**
     * Bo TRAN giua chung (khong phai mot van): Hearts tinh tien theo TRAN
     * nen gia cung phai theo tran - nang hon mot van, nhe hon ca tran.
     */
    _tgHandRisk: function () { return (this.unit | 0) * HeartsDefs.FORFEIT_PTS; },

    /**
     * 16/09: khong con ban luu. Giu ham (nhieu cho trong ban goi no sau moi nuoc)
     * nhung chi don rac cua ban cu, khong ghi gi them.
     */
    _save: function () {
        HeartsTable.clearSave();
        if (true) return;
        if (!this.state) return;
        if (this.state.phase === 'MATCH_END') { HeartsTable.clearSave(); return; }
        var d = this.state.serialize();
        d.lv = this.levelIdx;
        d.adMs = this.lastAdMs;
        d.rp = this.replayLeft;
        try { cc.sys.localStorage.setItem(HeartsTable.SAVE_KEY, JSON.stringify(d)); }
        catch (e) { cc.log('HEARTS: ghi ban luu that bai: ' + e); }
    }

}))));

HeartsTable.TAG_WAVE  = 771;   // 16/09: tag cua song tay bai trong pha chuyen bai
HeartsTable.SUIT_NAME = ['CLUBS', 'DIAMONDS', 'HEARTS', 'SPADES'];

// 18/09: do dai hai hoat canh giua ban, de chung xep hang chu khong de len nhau.
// 0,33 doi la ha canh + 0,46 rung la + 2,0 ca doi chu (no ra, giu, bay ve goc).
HeartsTable.HB_ALL  = 2.75;   // rung la -> bat chu HEARTS BROKEN -> bay ve goc
// 18/09 (anh soi "diem va bai dang lech nhau"): cum +diem khong con chay het
// roi moi gom bai. `PTS_ALL` gio CHI la nhip bat so +diem tren tung la; tu do
// tro di `TrickTable._collectRun` chay, va so diem don ve giua / bay ve avatar
// DUNG NHIP voi bon la.
HeartsTable.PTS_ALL     = 1.26;   // POP 0,26 + 0,10 + giu 0,90
HeartsTable.TRICK_PAUSE = 0.50;   // khoang lang giua nhip don va nhip bay

// 18/09: pha chuyen bai - nghi bao lau truoc khi nguoi kia vut bai sang, ba la
// vua nhan phu mau gi va giu bao lau.
HeartsTable.GOT_WAIT  = 1.00;   // 28/09 (anh chot, lan 2: 0,5 -> 1,0): chu "YOU RECEIVED" hien -> nghi ngan nay -> ba la bay ve
HeartsTable.GOT_AFTER = 0.50;   // 28/09 (anh chot): ba la cham tay -> nghi ngan nay -> vao pha tiep
HeartsTable.GOT_HOLD  = 1.60;
HeartsTable.GOT_COL  = cc.color(110, 230, 140, 96);

/* == luu / nap - dung ca o sanh de biet co hien nut CONTINUE ================ */

HeartsTable.SAVE_KEY = 'hearts_match';

HeartsTable.loadSave = function () {
    var raw = null;
    try { raw = cc.sys.localStorage.getItem(HeartsTable.SAVE_KEY); } catch (e) { raw = null; }
    if (!raw) return null;
    try { return JSON.parse(raw); } catch (e) { return null; }
};

HeartsTable.clearSave = function () {
    try { cc.sys.localStorage.removeItem(HeartsTable.SAVE_KEY); } catch (e) { }
};

/** 16/09: KHONG con ai goi (sanh da bo CONTINUE). Giu de doc lich su. */
HeartsTable.hasSave = function () {
    var d = HeartsTable.loadSave();
    if (!d) return false;
    var st = new HeartsState({});
    return st.restore(d);
};

HeartsTable.getTarget = function () {
    // 02/10 (anh chot moc 50): sanh khong con bang SETUP de chon moc, nen KHONG
    // doc so cu 'hearts_target' trong localStorage nua - may cai ban cu tung chon
    // 75 / 100 se ket o moc do mai ma khong co cach doi. `setTarget` va
    // `TARGET_CHOICES` (chi bang SETUP dung) cung da go.
    return HeartsDefs.MATCH_TARGET;
};

/* == luat co hinh ============================================================= */

(function () {
    var C = TgKit.card;   // C(suit 0=club 1=diamond 2=heart 3=spade, rank 0=A..12=K)
HeartsTable.RULES_PAGES = [
        { title: 'POINTS & PASSING',
          head: [
            { h: '1. POINTS' },
            { t: '4 players, 13 cards each, 13 tricks. Every point card you take counts AGAINST you - the LOWEST score wins the match. There are ' +
                 HeartsState.HAND_POINTS + ' points in every hand: 13 hearts at ' + HeartsState.HEART_PTS + ' each, plus ' +
                 HeartsState.QUEEN_PTS + ' for the queen of spades.' }
          ],
          blocks: [
            [ { lab: HeartsState.HEART_PTS + (HeartsState.HEART_PTS === 1 ? ' POINT EACH' : ' POINTS EACH'), cards: [C(2, 0), C(2, 5), C(2, 12)],
                note: 'every heart you take' } ],
            [ { lab: HeartsState.QUEEN_PTS + ' POINTS', cards: [C(3, 11)], note: 'the queen of spades' } ]
          ],
          tail: [
            { h: '2. PASSING' },
            // 20/09 (anh: "phan pass 3 toi doc ko hieu"). Nhan cu la 'PASS 3' -
            // doc ra nhu mot cai LENH ("hay chuyen 3 la"), trong khi ba la ben
            // canh no la mot VI DU ve nhung la NEN chuyen. Con ghi chu thi noi
            // "get rid of" ma khong noi VI SAO, ma cai vi sao moi la thu nguoi
            // moi choi can.
            { lab: 'GOOD TO PASS', cards: [C(3, 0), C(3, 12), C(2, 12)],
              note: 'high spades can get stuck taking the queen; high hearts take points' },
            { t: 'Most hands open with a pass: you pick 3 cards out of your hand to give away, and you get 3 back from another player at the same time.' },
            { gap: 4 },
            { t: 'Who you give them to changes every hand - hand 1 to the LEFT, hand 2 to the RIGHT, hand 3 ACROSS, hand 4 no pass at all - then it starts over.' }
          ] },

        { title: 'PLAYING',
          head: [
            { h: '3. PLAYING A TRICK' },
            { t: 'You must follow the led suit if you can. The highest card of THAT suit takes the trick and leads the next one.' },
            { lab: 'LEADS', cards: [C(0, 1)], note: 'the 2 of clubs opens every hand' },
            // 20/09 (anh: "take it noi tong quat, noi at do nghe kho hieu").
            // Cung cai loi da sua ben Spades cung ngay: ghi chu ke ten DUNG MOT
            // LA trong DUNG MOT vi du ('ace of diamonds') nen no doc ra nhu mot
            // cai luat, ma la luat sai - luat that la "la cao nhat CUA CHAT DAN
            // DAU", khong dinh gi den at hay den ro. Ghi chu la LUAT, bon la
            // chi la vi du; va bon la xep MANH DAN, xen dau '>' de doc ra mot
            // phep so sanh.
            { lab: 'TAKES IT', cards: [C(1, 0), C(1, 9), C(1, 4), C(1, 2)],
              sep: '>', note: 'highest card of the led suit takes the trick' },
            { t: 'No points on the first trick. Hearts cannot be led until a heart has been played on another suit.' }
          ],
          tail: [
            { h: '4. SHOOT THE MOON' },
            { t: 'Take ALL 13 hearts AND the queen of spades and the score flips: everyone else takes ' + HeartsState.HAND_POINTS + ' instead of you.' }
          ] },

        /* 21/09: COINS + CONTROLS tach ra trang rieng - nam chung trang 2 thi
         * bang phai co chu 4 lan van tran san 21 px. */
        { title: 'COINS & CONTROLS',
          head: [
            { h: '5. COINS' },
            { t: 'After every hand you win or lose (the table average - your points) x your stake per point: take fewer points than the others and you collect. Lowest score at the target wins the match and ' +
                 TgKit.MATCH_REWARD.win + ' coins.' },
            { gap: 6 },
            { h: '6. CONTROLS' },
            { t: 'Tap a card to lift it, then tap PLAY, drag it to the middle or double-tap it to play. SORT tidies your hand, HINT picks a safe card, PEEK (video) shows the hand of an opponent - each one once per hand.' }
          ] }
    ];
})();

HeartsTable.RULES = [
    'Avoid taking hearts (' + HeartsState.HEART_PTS + ' point each) and the queen of spades (' + HeartsState.QUEEN_PTS + '). Follow',
    'suit when you can; highest card of the led suit takes the trick. Pass',
    '3 cards before most hands. Lowest score wins at the match target.',
    'COINS: each hand (table average - your points) x stake; match winner +' + TgKit.MATCH_REWARD.win + '.'
];
