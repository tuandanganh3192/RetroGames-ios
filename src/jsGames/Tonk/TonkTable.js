/**
 * Tonk - TonkTable.js - BAN CHOI. Khung ngang 800x500.
 *
 * File nay chi lam hai viec: VE trang thai do TonkState giu, va DUA nuoc di cua
 * nguoi choi vao TonkState. No khong tu cong diem tay, khong tu biet drop duoc
 * hay chua, khong tu xet bo nao ha duoc - moi cau hoi ay hoi `state.legalMoves()`
 * va `state.handPoints()`. Nhan doi luat len tang giao dien la cach chac chan
 * nhat de bang tong ket hien mot con so ma ban lai the hien mot con so khac.
 *
 * -- VI SAO KHONG DUNG GinTable ---------------------------------------------
 *
 * GinTable co san `c`, `roundRect`, `button`, `panel`, `panelText` va o Gin
 * Rummy chung dung chung cho ca sanh. Nhung phan CDN cua Tonk KHONG khai
 * GinTable.js (xem cdn-parts.json): keo no sang la keo theo ca GinDefs, GinState,
 * GinAI - ba file nua chi de lay nam ham ve. Nen nam ham do duoc chep lai o cuoi
 * file nay duoi ten TonkTable.*, va do la CO Y: chung la tien ich ve hinh thuan
 * tuy, khong chua mot dong luat nao, nen hai ban chep lech nhau cung khong the
 * lam sai ket qua mot van bai. Thu DUY NHAT khong duoc chep la thuat toan xep bo
 * - no o GinMeld.js va Tonk dung nguyen, khong co ban thu hai.
 *
 * -- BANNER: TONK KHONG CO BANNER (#601) -------------------------------------
 *
 * Ban Tonk phai chua NAM dai chong len nhau trong 500 don vi doc: ba ghe bot,
 * mat ban giua, hang bon nut, khu ha bo, tay nguoi choi - roi con phai chua
 * them thanh dem nguoc o sat mep duoi. Do la khung chat nhat trong ca sau game
 * bai. Mot banner 50-90px an them 10-18% chieu cao ay, va cho no an vao thi
 * khong dai nao con du cho: bai hoc #584 la noc + bai thai bi day de len hang
 * nut. Nen o day CHU DU AN doi banner lay dien tich, khong phai quen goi.
 *
 * `onBannerHeight` / `_layout(topPad)` GIU LAI nguyen ven va van chay dung voi
 * topPad = 0. Giu chu khong xoa vi neu sau nay bat lai banner thi phep bop van
 * con day - xoa di la lan sau phai nghi lai tu dau.
 *
 * -- NAM CAI BAY DA TRA GIA, CHEP SAN ----------------------------------------
 *
 *  o KHONG `removeAllChildren()` tren scene (camera mac dinh la con cua scene).
 *  o `cc.RepeatForever` phai NGOAI CUNG, khong nhet trong `cc.Sequence`.
 *  o KHONG `cc.easeBounceOut` cho la bay - no nay nguoc 25% sau khi cham dich.
 *  o DrawNode chi ve lai khi TRANG THAI DOI (vai lan moi luot), khong moi khung.
 *    Vien xanh cua la ha duoc va o sang cua bo dang nhan la HAI node dung san
 *    roi chi bat/tat visible - keo la ma ve lai khung moi frame la SIGSEGV.
 *  o `drawSolidPoly` khong co trong JSB - to da giac bang `drawPoly`.
 */

/**
 * 03/11 (reskin HARLEM NIGHTS): `TonkHarlem.table` (TonkHarlemTable.js / TonkHarlemShow.js) GHI DE ham cung ten o
 * day; ban goc giu lai duoi ten `_pt<ten>` (vd `_pt_build`) cho ban Harlem goi ve khi chi them mot buoc.
 */
var TonkTable = CardTable.extend(TgKit.mix((function (o) {
    var mix = (typeof TonkHarlem !== 'undefined' && TonkHarlem.table) ? TonkHarlem.table : {};
    for (var k in mix) {
        if (o[k] !== undefined) o['_pt' + k] = o[k];
        o[k] = mix[k];
    }
    return o;
})({

    ctor: function (scene, opts) {
        opts = opts || {};
        this._super({
            portrait: false,
            // KHONG co title (#607). Ban Tonk chat theo chieu doc hon moi ban bai
            // khac - ba ghe bot deu nam tren mat ban - nen 52 diem thanh HUD la
            // 10,4% chieu cao doi lay mot chu 'TONK' ma nguoi choi vua bam vao
            // tu sanh Tonk, khong ai can doc lai.
            title: '',
            font: TonkDefs.FONT,
            showCoins: true,
            // Back / nut X o ban choi quay ve SANH, khong ve menu app.
            onExitGame: function () { scene.backToLobby(); }
        });

        // Bo luon DAI NEN cua HUD: nut X va vi coin o lai (van phai bam / van phai
        // thay tien) nhung noi tren mat ni thay vi tren mot cai thanh den.
        if (this._hudBg) this._hudBg.setVisible(false);

        // Vo Tongits Go: nut X va vi cua CardTable AN di (khong go - lop nen
        // van cap nhat chung o refreshCoins), thay bang sprite cua TonkUi.
        // Nut MENU (rules / leave) goc tren trai; vi coin nam canh avatar (xem
        // _layout) - anh gop y 11/09.
        this._tgSkin();
        this.rulesText = TonkTable.RULES;
        this.rulesPages = TonkTable.RULES_PAGES;

        this.scene = scene;
        this.levelIdx = (opts.level === undefined) ? CardProfile.botLevel('tonk') : opts.level;
        this.level = CardBot.levelName(this.levelIdx);
        this.nPlayers = opts.nPlayers || TonkDefs.PLAYERS_DEFAULT;
        this.stake = opts.stake || TonkDefs.STAKE_DEFAULT;
        this.rules = opts.rules || null;

        // Hat giong lay theo dong ho: moi tran mot bo bai khac. Cho DUY NHAT trong
        // ca game duoc phep lay ngau nhien tu ngoai - tu day tro xuong moi thu di
        // qua CardRng, nen chep lai con so nay la tai hien duoc nguyen tran.
        this.seed = (Date.now() & 0x7fffffff) | 1;

        this.state = null;
        this.bots = [];             // bots[i] cho ghe i, ghe 0 de null
        this.names = [];

        this.map = {};              // cardId -> CardSprite (tay nguoi choi)
        this.order = [];            // thu tu hien thi tay nguoi choi
        this.oppSp = [];            // oppSp[seat] = [CardSprite] (tay bot)
        this.spNodes = [];          // mot node cho moi bo tren ban

        this.sel = -1;              // la dang chon (mot la le)
        this.selSet = null;         // 15/09: CA BO dang chon (cham vao bo, nhu Tongits)
        this._grpOf = {};           // cardId -> mang la cua bo lien nhau chua no
        this.busy = true;           // khoa cham khi dang chay hoat canh / bot dang nghi
        this.peekLeft = 1;          // "xem bai mot bot": 1 lan moi TRAN (§5)
        this.undoLeft = 1;          // "huy nuoc drop": 1 lan moi TRAN (§5)
        this.handsSinceAd = 0;
        this.lastAdMs = 0;
        this.snap = null;           // anh chup truoc nuoc DROP, cho nut HUY

        this._build();
        // Dot 12: SAU _build (banner goi _layout ngay khi gan).
        this._tgInit(TonkDefs, 'tonk');
        this._newMatch();
    },

    /**
     * Ten + avatar ngau nhien cho tung bot, DUNG GIOI TINH (anh gop y 11/09):
     * chon gioi tinh truoc, roi rut mot ten va mot avatar trong bo cua gioi do.
     * Rut khong lap trong mot ban. Nhan cach (traits) van lay tu CardBot, chi
     * cai ten la thay - 6 ten cu qua it, choi vai tran la thay ban van "nhung
     * nguoi ay".
     */
    /** Dot 12: doi thu o lai / nguoi moi vao (rejoinIdentities). Tra ghe can "tim nguoi". */
    _pickIdentities: function () {
        var first = !this._tgIds;
        var id = TgKit.rejoinIdentities(this._tgIds, this.seed, this.nPlayers);
        this._tgIds = id;
        this.avKeys = id.avKeys;
        for (var i = 1; i < this.nPlayers; i++) this.names[i] = id.names[i];
        TonkUi.setAvatars(this.avKeys);
        this._applyAvatars();
        return first ? TgKit.pickJoiners(this.nPlayers) : id.changed;
    },

    /** Vi tri trong bo bai ma moi ghe nhan khi chia (TonkState.newHand: cat lien). */
    _tgDealMap: function () {
        var d = (this.rules && this.rules.deal) || TonkDefs.RULES.deal, out = [], s, k;
        for (s = 0; s < this.nPlayers; s++) { var a = []; for (k = 0; k < d; k++) a.push(s * d + k); out.push(a); }
        return out;
    },

    /** Thay sprite avatar cua tung ghe theo `avKeys` (giu vi tri, z, mau). */
    _applyAvatars: function () {
        if (!this._seat) return;
        for (var i = 1; i < TonkDefs.PLAYERS_MAX; i++) {
            var sv = this._seat[i];
            var k = (this.avKeys && this.avKeys[i]) || null;
            if (!k || sv.avKey === k) continue;
            sv.setAvatar(k);
        }
    },

    // 17/09 (anh chot): BO ban _buildFelt rieng cua Tonk. No ve thang `table_bg`
    // nen doi ni trong cua hang thi bay game kia doi con Tonk van bai bien. Dung
    // ban dung chung `TgKit.table._buildFelt` (doc `CardSkins.feltSkin()`, va dat
    // `this._tgBg` cho `_refreshSkin` thay ma go ra khi doi ni giua tran).

    /* == dung khung tinh ==================================================== */

    _build: function () {
        var self = this, i;

        // MAT BAN GIUA: vung noc/bai thai (pile_zone), hai o dat la (slot_card)
        // va hai khung sang bao "cham duoc" (pile_glow). Dat vi tri o _layout.
        // 14/09 (anh chot): hien NHU TONGITS - o nen mo (pile_zone) om ca hai
        // chong, KHONG hai o bac (slot_card), vien vang = DrawNode khop la.
        this._pileZone = TonkUi.slice('pile_zone', 10, 10);
        this.addChild(this._pileZone, 1);
        this._slotStock = TonkUi.sprite('slot_card');
        this._slotDisc = TonkUi.sprite('slot_card');
        this._slotStock.setVisible(false);
        this._slotDisc.setVisible(false);
        this.addChild(this._slotStock, 1);
        this.addChild(this._slotDisc, 1);
        this._glowStock = new cc.DrawNode();
        this._glowDisc = new cc.DrawNode();
        this._glowStock.setVisible(false);
        this._glowDisc.setVisible(false);
        this.addChild(this._glowStock, 3);
        this.addChild(this._glowDisc, 3);
        // Mui ten vang (desk_arrow) nhun len xuong tren noc / bai thai khi den
        // luot rut (anh gop y 11/09): chi thang vao hai cho cham duoc.
        this._arrStock = TonkUi.icon('arrow_down', 30, 35);
        this._arrDisc = TonkUi.icon('arrow_down', 30, 35);
        this._arrStock.setVisible(false);
        this._arrDisc.setVisible(false);
        this.addChild(this._arrStock, 7);
        this.addChild(this._arrDisc, 7);

        // 14/09: KHONG con khung "BO TREN BAN" chung - bo nam canh chu cua no
        // (nhu Tongits). Giu node an de cho khac khoi doi.
        this._spBoxSp = TonkUi.slice('box_dark', 10, 10);
        this._spBoxSp.setVisible(false);
        this.addChild(this._spBoxSp, 1);
        // Vung noc/bai (u da xam) cung bo (anh chot 14/09).
        this._pileZone.setVisible(false);

        // Ba cham tren nut DROP (14/09 anh chot lai): chi hien khi DA HA BO va dang
        // dem khoa drop; luot qua roi thi cham DO -> XANH. Ve san hai cham, chi bat tat.
        // 15/09 (anh chot): khoa drop la hinh phat CUA RIENG NGUOI HA BO, nen MOI
        // ghe co bo cham cua no - cham cua bot nam duoi bang chip vang cua bot.
        this._lockDots = [];
        this._dotAt = [];   // 17/09: tam cum ba cham moi ghe (chu bay ve day)
        for (i = 0; i < TonkDefs.PLAYERS_MAX; i++) this._lockDots.push(this._mkDots());
        this._dropDots = this._lockDots[0];

        // GHE BOT: avatar tron + vong "den luot" + vong dem gio ba mau + bang
        // ten + bang chip + huy hieu so la + nut D (nha cai). Ghe 0 la nguoi
        // choi, khong co ghe. Tat ca dung SAN, _syncSeats chi bat tat.
        // 14/09 (anh chot): ghe dung CHUNG TgKit.seat nhu 7 game kia (avatar quay
        // slot + FINDING PLAYERS luc ghep tran, bang ten vua chu, ten tren / tien
        // duoi thang tam avatar). Bon mang nhan cu tro thang vao nhan cua ghe.
        this._seat = [];
        this.seatFanX = [];
        this._lbSeat = [];
        this._lbChip = [];
        this._lbPts = [];
        this._lbCnt = [];
        for (i = 0; i < TonkDefs.PLAYERS_MAX; i++) {
            var sv = TgKit.seat(this, { me: (i === 0), font: TonkUi.FONT, count: false, align: 'avatar' });
            this._seat.push(sv);
            this.seatFanX.push(0);
            this._lbSeat.push(sv.name);
            this._lbChip.push(sv.chip);
            this._lbPts.push(sv.pts);
            this._lbCnt.push(sv.cnt);
        }
        this._seatShow(0, false);

        // Neo PHAI chu khong phai giua (#589): dong nay nam cung hang voi cot
        // DIEM TAY / CHIP CUA BAN o mep phai, nen canh nguy hiem la canh phai.
        // Neo giua thi canh phai chay theo do dai chuoi, va chuoi dai nhat dam
        // thang vao DIEM TAY. Neo phai thi canh do ghim cung, moi do dai chuoi.
        // 15/09 (anh chot): BO tam nen toi sau dong nay - chu trang co bong cua
        // TonkUi.text da noi du tren khan xanh, con tam plate thi cham mep duoi o
        // nen noc/bai. Khong con `_lineBg`.
        // 29/09 (anh soi): vien den deu (`_tgOutlineText`) nhu 7 game ngang kia,
        // khong con do bong; `_setTurnLine` dung ban chung cua TgKit.
        this._lbTurn = this._tgOutlineText('', 14, 0.5);
        // Phan TEN cua dong luot, to mau ghe ('NORA IS THINKING...': NORA mau cua Nora).
        this._lbTurnName = this._tgOutlineText('', 14, 0);
        // 18/09 (anh soi): BO nhan 'SPREADS ON TABLE'. No chi duoc TAT
        // (`_syncSpreads` -> setVisible(false)) chu khong bao gio duoc bat lai,
        // nen tu luc vao ban den lan sync dau tien no nam chinh giua khung ha bo
        // nhu mot dong chu thua.

        // DIEM TAY hien thuong truc (§4). Tonk la game ve con so; giau no di la
        // bat nguoi choi cong nham moi luot.
        //
        // #608: 'HAND 24' doc ra HAI nghia - diem tay 24, hay dang o van thu 24?
        // Doi han sang 'YOUR PTS' va ha co 22 -> 20 cho vua le trai: co 20 thi
        // 11 ky tu rong ~158, het o x 174 - con 6 diem truoc mep khung ha bo 180.
        this._lbHandPts = this._text('YOUR PTS 0', 20, 1, TonkDefs.C.ptsHigh);

        // #608 "ko biet khi nao ket thuc": hai dong TRA LOI THANG cau do, hien
        // suot van chu khong doi den bang tong ket.
        //   - van thu may tren tong so van cua tran
        //   - dieu kien thang tran, viet bang chu chu khong bat nguoi choi suy ra
        this._lbMatch = this._text('', 14, 1, TonkDefs.C.ink2);
        this._lbGoal = this._text('MOST COINS WON', 12, 1, TonkDefs.C.ink2);

        // NAM NUT CUNG MOT BE NGANG 140 (#604). Chung khong con nam mot HANG
        // ngang duoi ban nua ma xep thanh mot COT o le phai - hang ngang la thu
        // an mat ca dai duoi, ma dai duoi bay gio de danh cho tay bai to (#605).
        // Cot thi be ngang phai deu nhau, lech mot nut la doc ra rang cua.
        //
        // 140 cung la be ngang toi thieu de nut PEEK deo duoc huy hieu video:
        // nhan can lot vao dai 34..w, ma 'DISCARD' o chu 16 rong 80,6 - vua.
        this._btnDrop = TonkTable.button(this, 'DROP', 124, 42, function () {
            self._onDrop();
        }, null, { skin: 'orange' });
        this._btnSpread = TonkTable.button(this, 'SPREAD', 124, 42, function () {
            self._onSpread();
        }, null, { skin: 'green' });
        this._btnHit = TonkTable.button(this, 'HIT', 124, 42, function () {
            self._onHit();
        }, null, { skin: 'purple' });
        this._btnDisc = TonkTable.button(this, 'DISCARD', 124, 42, function () {
            self._onDiscardBtn();
        }, null, { skin: 'yellow' });
        this._btnPeek = TonkTable.button(this, 'PEEK', 112, 40, function () {
            self._onPeek();
        }, null, { skin: 'blue', icon: 'icon_eye', size: 16 });

        // SORT (anh gop y 11/09): xep tay theo BO (set/run) len dau, bam lan nua
        // ve xep theo chat. Nut tron cua Tongits Go, chu 'Sort' nuong san.
        // SORT dung chung TgKit._tgSort (giu bo dang xep, bo sang trai, le theo
        // chat/bac luan phien - anh chot 11/09).
        this._btnSort = TonkUi.iconButton(this, 'btn_sort', 60, function () {
            self._tgSort();
        }, CardTable.Z_HUD);

        // Huy hieu DIEM TAY o cuoi hang nut (thay dong 'YOUR PTS' cot trai).
        this._ptsBadge = TonkUi.icon('pts_badge', 62, 52);
        this.addChild(this._ptsBadge, 8);
        this._lbPtsCap = TonkUi.text('PTS', 9, { color: cc.color(255, 255, 255) });
        this.addChild(this._lbPtsCap, 9);
        this._lbPtsFull = TonkUi.text('POINTS', 9, { color: cc.color(255, 255, 255) });
        this.addChild(this._lbPtsFull, 9);
        this._lbBadge = TonkUi.text('0', 21, { color: TonkTable.c(TonkDefs.C.gold) });
        this.addChild(this._lbBadge, 9);
        this._lbHandPts.setVisible(false);
        (function (lb, badge) {
            var orig = lb.setString;
            lb.setString = function (v) { orig.call(lb, v); badge.setString(String(v).replace(/\D+/g, '')); };
        })(this._lbHandPts, this._lbBadge);

        this._clockBuild();

        this._layout(0);
        this._initTouch();
    },

    /**
     * Dong ho dem nguoc (#600). TAT CA bang cc.LayerColor, KHONG mot DrawNode nao.
     *
     * Day la thu chay MOI KHUNG, ma ve lai mot DrawNode moi khung thi bo nho
     * SpiderMonkey hong roi SIGSEGV giua van (memory drawnode-ve-lai-moi-khung-
     * lam-crash). cc.LayerColor doi duoc ca ba thu can doi ma khong cap phat gi:
     * `setContentSize` (dai ngan), `setColor` (xanh -> do), `setOpacity` (nhap
     * nhay). Do la ly do ca ba game truoc (GalaxyWing, Onet, Contra) deu dung no.
     *
     * cc.LayerColor BO QUA anchor point: toa do dat vao la GOC DUOI TRAI, khong
     * phai tam. Moi phep tinh trong `_clockDraw` deu viet theo goc duoi trai.
     */
    _clockBuild: function () {
        var i, j;
        var Z = CardTable.Z_HUD - 3;

        function bar(col, w, h) {
            var n = new cc.LayerColor(TonkTable.c(col), w, h);
            n.setVisible(false);
            return n;
        }

        // Thanh ngang duoi man da bo (11/09): moi ghe - ke ca nguoi choi - deu
        // co vong dem quanh avatar (this._seat[i].clkBase/clkProg/clkNum).

        this._clk = null;
        // Khoa "dong ho hien tai dang dem cho luot nao" - xem `_step`.
        this._clkKey = '';
    },

    /**
     * Bat dong ho cho mot ghe. `dur` tinh bang GIAY.
     *
     * Goi `_clockStop` truoc: dong ho cu con dang chay tren ghe khac thi vanh
     * cua ghe do phai tat, khong thi ban co hai vanh sang cung luc va nguoi choi
     * khong doc ra dang den luot ai.
     */
    _clockStart: function (seat, dur) {
        this._clockStop();
        this._clk = { seat: seat, dur: dur, left: dur, t: 0 };
        var sv = this._seat[seat];
        sv.clkBase.setVisible(true);
        sv.clkProg.setVisible(true);
        sv.clkNum.setVisible(true);
        this._clockDraw(1, dur);
    },

    _clockStop: function () {
        var i, j;
        this._clk = null;
        // Guard: `onExit` co the chay truoc khi `_clockBuild` kip chay neu scene
        // bi dong ngay trong ctor (duong hiem, nhung no la mot dong `if`).
        if (!this._seat) return;
        for (i = 0; i < this._seat.length; i++) {
            this._seat[i].clkBase.setVisible(false);
            this._seat[i].clkProg.setVisible(false);
            this._seat[i].clkNum.setVisible(false);
        }
    },

    /**
     * MOI KHUNG. Khong cap phat gi ngoai mot cc.color - xem ghi chu `_clockBuild`.
     */
    update: function (dt) {
        var c = this._clk;
        if (!c) return;
        // 02/10 (anh chot #9): co bang / hop dang mo thi DUNG dong ho - nhu
        // TgKit.table._clockTick (Tonk giu dong ho rieng).
        c.chk = (c.chk || 0) - dt;
        if (c.chk <= 0) { c.chk = 0.25; c.held = this._tgPopupOpen(); }
        if (c.held) return;
        c.t += dt;
        c.left -= dt;
        if (c.left <= 0) {
            var seat = c.seat;
            this._clockStop();
            // Bot het gio thi KHONG lam gi: nuoc di cua no da nam trong mot
            // scheduleOnce dat tu `_botTurn`, va thoi luong do tinh tu chinh
            // dong ho nay nen no dang no ngay bay gio.
            if (seat === 0) this._autoPlay();
            return;
        }
        this._clockDraw(c.left / c.dur, c.left);
    },

    /**
     * `f` la phan thoi gian CON LAI (1 -> 0), `rem` la so giay con lai.
     *
     * Nguoi choi: mot thanh thang duoi cung man hinh, ngan dan tu phai sang trai.
     * Bot: bon thanh chay quanh vien khung ghe, di theo chieu kim dong ho tu goc
     * tren trai. Vanh khep kin doc duoc "sap het gio" bang HINH DANG chu khong
     * chi bang mau - quan trong vi khung ghe bot chi cao 84 diem, mot thanh
     * thang o do se mong den muc khong thay.
     */
    _clockDraw: function (f, rem) {
        var c = this._clk;
        if (!c) return;
        if (f < 0) f = 0; else if (f > 1) f = 1;

        var lo = TonkDefs.C.CLOCK_LOW, ok = TonkDefs.C.CLOCK_OK;
        var col = cc.color(Math.round(lo[0] + (ok[0] - lo[0]) * f),
                           Math.round(lo[1] + (ok[1] - lo[1]) * f),
                           Math.round(lo[2] + (ok[2] - lo[2]) * f));
        // Nhap nhay bang setOpacity chu khong bang cc.blink: cc.blink la mot
        // action tren node, ma node nay doi kich thuoc moi khung - hai thu chong
        // nhau thi thanh dem giat.
        var op = 255;
        if (rem <= TonkDefs.CLOCK_WARN_SEC) {
            op = (Math.sin(c.t * 2 * Math.PI * TonkDefs.CLOCK_BLINK_HZ) > 0) ? 255 : 70;
        }

        // Vong quanh avatar: phan CON LAI cua vong tron, mau chay xanh -> do
        // (vong goc mau trang nen nhuom duoc). So giay o giua, nhap nhay khi sap
        // het bang mau chu chu khong bang opacity (ccui.Text opacity khong tin).
        var sv = this._seat[c.seat];
        sv.clkProg.setPercentage(f * 100);
        sv.clkProg.getSprite().setColor(col);
        var secs = Math.max(0, Math.ceil(rem));
        if (sv._clkSecs !== secs) { sv._clkSecs = secs; sv.clkNum.setString('' + secs); }
        sv.clkNum.setColor((op === 255) ? cc.color(255, 255, 255) : col);
    },

    /**
     * Het gio ma nguoi choi chua di: di HO mot nuoc AN TOAN NHAT, khong phai
     * nuoc hay nhat.
     *
     * Rut noc chu khong nhat la ngua (nhat la ngua la mot quyet dinh, va no khoa
     * luon la do lai o luat "khong bo lai la vua lay"). Bo la NANG NHAT chu khong
     * ha bo / ghep ho: ha bo la doi han the tran, lam ho mot nuoc nguoi choi
     * khong dinh lam thi te hon la mat luot.
     */
    _autoPlay: function () {
        if (!this.state || this.busy) return;
        var st = this.state;
        if (st.turn !== 0 || st.isHandOver()) return;

        var mv = st.legalMoves(0), i, pick = null;
        if (st.flags.phase === 'PRE_DRAW') {
            for (i = 0; i < mv.length && !pick; i++) {
                if (mv[i].t === 'DRAW_STOCK') pick = mv[i];
            }
            for (i = 0; i < mv.length && !pick; i++) {
                if (mv[i].t === 'DRAW_DISCARD') pick = mv[i];
            }
        } else {
            var bestV = -1;
            for (i = 0; i < mv.length; i++) {
                if (mv[i].t !== 'DISCARD') continue;
                var v = CardDefs.deadwoodValue(mv[i].c);
                if (v > bestV) { bestV = v; pick = mv[i]; }
            }
        }
        if (!pick) return;

        this._apply(pick, 0);   // 14/09: khong toast TIME UP (nhu Tongits)
    },

    /** 15/09: nut roi le cua Tonk (khong nam trong `_btns`) cho `_tgHandLive`. */
    _tgBtnList: function () {
        return [this._btnDrop, this._btnHit, this._btnSpread, this._btnDisc, this._btnPeek];
    },

    /** Nhan chu dung chung. `ax` la anchor ngang (0 trai, 0.5 giua, 1 phai). */
    _text: function (s, size, ax, col) {
        // Chu co bong (TonkUi.text): nhan tren khan xanh khong bong la chim,
        // du mau sang den dau (anh gop y 11/09).
        var t = TonkUi.text(s, size, { font: this._uiFont, color: TonkTable.c(col), ax: ax });
        this.addChild(t, 5);
        return t;
    },

    /**
     * Bo tri lai toan bo ban voi `topPad` pixel bi banner chiem o MEP TREN.
     *
     * Moi toa do doc cua BA DAI TREN (bot, bo tren ban, noc/bai) tinh tu `top`
     * chu khong tu `this.H`. Hai dai duoi (tay bai, hang nut) GHIM theo mep day:
     * banner an o mep tren nen chung khong viec gi phai nhuc nhich theo no.
     */
    _layout: function (topPad) {
        var i;
        this.topPad = topPad || 0;

        // Day ca thanh HUD xuong. CardTable dung HUD bam mep tren tuyet doi, nen
        // khong doi no la banner phu thang len nut X va vi coin.
        if (this._hud) this._hud.setPositionY(-this.topPad);

        // `top` la mep tren cua ban KHI KHONG CO BANNER. Ngan sach doc duoi day
        // do theo con so nay; banner khong tru vao no ma bop ca cot lai (xem
        // khoi #584 ngay sau ngan sach).
        //
        // #607: het thanh HUD nen `top` la DUNG mep man hinh. Ca 52 diem doi duoc
        // do vao dai giua - xem ngan sach ben duoi.
        var top = this.H;

        var cx = this.W / 2;

        /*
         * BO CUC #604 - lam theo anh chup ZingPlay anh gui. Khung 800x500 ngang,
         * top 500: #607 da bo thanh HUD nen ban an het chieu cao man hinh.
         *
         * Y CHINH cua anh mau: mot CAI BAN to bo goc nam giua man, doi thu ngoi
         * NGOAI ban - khong phai ngoi de len ni - con noc/bai thai va cac bo da
         * ha thi nam TREN ni. Tay nguoi choi to, bam mep duoi, gac len vanh ban.
         *
         *   MAT BAN   ngoai 162..638 (rong 476), 100..396 (cao 296), vanh 10
         *             long ni 172..628 (rong 456), 110..386 (cao 276)
         *
         *   GHE BOT   bang 150 x 84, NGOAI long ni
         *               trai  tam (78, 322)    -> 3..153 x, 280..364 y
         *               tren  tam (400, 448)   -> 325..475 x, 406..490 y
         *               phai  tam (722, 322)   -> 647..797 x, 280..364 y
         *             ban 3 nguoi bo ghe tren, ban 2 nguoi chi giu ghe tren.
         *
         *   TREN NI   noc + bai thai   tam y 316  (la 68,4 x 95,9 -> 268..364)
         *             dong nhac luot   tam y 252
         *             khu HA BO        tam y 190, cao 88, rong 440 -> 180..620
         *
         *   NGOAI NI  cot nhan trai   x 16, y 232 / 202 / 174 / 148 / 128  (#608)
         *             cot nut phai    x 722, y 203 / 160 / 117 / 74 / 31
         *
         *   DUOI      tay nguoi choi  tam y 62, co GOC 72x101   (#605)
         *             thanh dem nguoc  y 2..9, x 24..776         (#600)
         *
         * Ba khe ho chat nhat, do lai neu doi bat ky con so nao:
         *   - dinh la tay khi nhac len 125,5  <-> day khung ha bo 146   (20,5)
         *   - mep phai tay bai 630            <-> mep trai cot nut 652  (22)
         *   - mep tren ghe bot 490            <-> mep tren man 500      (10)
         *
         * 52 diem #607 doi duoc chia lam ba: 12 diem cho khe ho tay/khung ha bo
         * (khe chat nhat cu, chi 12,5), 8 diem cho khung ha bo cao len (S_SPREAD
         * 0,60 -> 0,70) va phan con lai day ca dai giua len de noc/bai thai to
         * ra (S_MID 0,84 -> 0,95) - dung tinh than #605.
         */
        /*
         * #584. Cot tren tung CHAT den muc dai thap nhat cua no (noc + bai thai)
         * chi cach hang nut vai diem, ma cham vao noc khi la bai da truot ra
         * khoi ngon tay thi khong an nua. Nen neu tru banner vao `top` nhu truoc
         * thi BAT KY banner nao cung day noc/bai thai de len bon nut.
         *
         * Cach xu: KHONG dich, ma BOP. Lay moc `B` la mep tren hang nut roi thu
         * nho moi khoang cach tinh tu moc do theo he so `s` - dung phep toan cua
         * `SpadesTable._layoutUpper`. Moi khe ho trong ngan sach tren co lai dung
         * `s` lan, khong khe nao am di.
         *
         * Khac Spades o cho Spades boc noi dung vao mot node roi `setScale`. O
         * day KHONG lam vay duoc: tang cham cua Tonk so sanh `t.getLocation()`
         * voi toa do THIET KE THO (`_inSlot`, `_spreadUnder`, `_hitHand`), boc
         * vao node co scale la pha im lang moi phep hit-test. Nen nhan tay tung
         * offset va tung ty le la, roi cat ket qua vao bien instance
         * (`this.midW`, `this.midH`, `this.sMid`...) de tang cham va cac ham
         * `_sync*` doc DUNG mot con so.
         */
        var B = TonkTable.SQUEEZE_Y;
        var avail = top - B;
        var s = (avail - this.topPad) / avail;
        if (s > 1) s = 1;
        if (s < 0.72) s = 0.72;      // san 0,72: co mediation tra banner 90px
        this.us = s;

        function Y(y0) { return B + (y0 - B) * s; }

        this.topY = Y(top);

        this.sOpp      = TonkTable.S_OPP * s;
        this.sMid      = TonkTable.S_MID * s;
        this.sSpread   = TonkTable.S_SPREAD * s;
        this.midW      = TonkTable.MID_W * s;
        this.midH      = TonkTable.MID_H * s;
        this.spreadH   = TonkTable.SPREAD_H * s;
        this.oppStep   = TonkTable.OPP_STEP * s;
        this.seatHalfW = 75;
        this.seatHalfH = 42 * s;

        /*
         * GHE BOT NGOI NGOAI BAN (#604). Thu tu ghe di NGUOC CHIEU KIM DONG HO
         * bat dau tu ben trai nguoi choi - dung chieu di cua luot Tonk, nen
         * nguoi choi doc duoc "ai la nguoi ke tiep" ma khong phai nho.
         *
         * Ban thieu nguoi thi bo bot ghe chu KHONG don lai: ban 3 nguoi giu hai
         * ghe hai ben (mat nguoi choi quet ngang mot nhip), ban 2 nguoi giu ghe
         * doi dien. Cac o thua van co toa do hop le vi vong lap nhan chay het
         * PLAYERS_MAX.
         */
        // 14/09: bo cuc theo Tongits - hai ghe bot nua tren (Y 404), bo cua bot
        // canh la up cua no, bo cua minh mot hang tren hang nut.
        // 29/09 (anh soi "2 avatar bot trai/phai qua sat canh"): 78 -> 100, dung
        // so cua Tongits (`_seat[1].place(100, ...)`), avatar ghe bien nam o 53.
        var LEFT = { x: 100, y: Y(384) };   // 16/09: 404 -> 384, ten bot trai khong con de len nut MENU
        // 19/09 (anh: "bot tren cung slot ten hoi cham tran"): 448 -> 434,
        // cung mot khoang ha nhu Poker / Pusoy Dos / Pusoy / Hearts / Spades.
        var TOPS = { x: cx, y: Y(434) };
        var RIGHT = { x: this.W - 100, y: Y(384) };
        if (this.nPlayers <= 2)      this.seatPos = [{ x: cx, y: 0 }, TOPS, LEFT, RIGHT];
        else if (this.nPlayers === 3) this.seatPos = [{ x: cx, y: 0 }, LEFT, RIGHT, TOPS];
        else                          this.seatPos = [{ x: cx, y: 0 }, LEFT, TOPS, RIGHT];

        // 11/09: hang nut chuyen xuong nam NGANG giua khung ha bo va tay bai,
        // nen ca dai giua nhich len 10-14 diem va tay bai ha 8 diem.
        // 11/09 (anh gop y): noc/bai ra GIUA BAN - ban 4 nguoi ghe tren (TOPS,
        // Y(448)) de thang len vung noc cu o Y(326). Gio tu tren xuong: ghe tren
        // 448 / dong luot 392 / hai ghe bien 322 / noc-bai 296 (vung noc cao ~110) / khung ha bo 194 /
        // hang nut 132 / tay bai 54.
        this.spreadY = Y(214);                       // tam hang bo cua MINH (14/09: bang Tongits)
        this.midY    = Y(320);                       // 14/09: bang Tongits
        this.toastY  = this.midY - 8;   // 29/09: toast dung ban chung TgKit (co logic bang popup)
        // 17/09 (anh soi "text huong dan de len nen 2 bo bai"): o nen `pile_zone`
        // cao `midH + 32`, tuc mep duoi cua no o `midY - midH/2 - 16`. Dong chu co
        // 16 neo giua thi dinh chu o -20 + 8 = -12, tuc NAM TRONG o nen. Ha xuong
        // -26 va rut co ve 14 nhu Tongits (`lineY = midY - mh/2 - 24`, co 14).
        this.lineY   = this.midY - this.midH / 2 - 26; // dong huong dan DUOI noc/bai
        this.handY   = 56;
        // Chi con `_toast` doc bien nay; giu ten cu de khoi sua cho khac.
        this.infoY   = 117;

        // MAT BAN (#602/#604): vanh ngoai toi hon ni nen, long ni sang hon - hai
        // buoc sang NGUOC CHIEU nhau thi mat ban noi han ra, mot buoc thoi thi no
        // chim vao nen va doc nhu mot vet ban.
        this.tableX = 162;
        this.tableW = 476;
        this.tableY = Y(100);
        this.tableH = Y(396) - Y(100);

        this.stockX = cx - this.midW / 2 - 26;
        this.discX  = cx + this.midW / 2 + 26;

        // Thanh dem nguoc cua nguoi choi: DUOI CUNG man hinh, chay het be ngang.

        /*
         * GHE BOT = avatar tron + quat bai canh nhau trong cung o 150x84.
         * Avatar nam phia NGOAI (xa tam ban), quat bai phia trong: ghe trai va
         * ghe tren avatar ben trai quat, ghe phai avatar ben PHAI - khong thi
         * quat cua ghe phai (rong toi 152 luc ngua bai) thoc ra ngoai mep man.
         * `seatFanX` la tam quat; `_syncOpp`/`_dealAnim`/`_reveal` doc no thay
         * cho `p.x`.
         */
        this.seatCardX = [cx];
        this.zone = [];
        var zS = TonkTable.S_ZONE * s, zch = CardSprite.H * zS;
        var cwo = CardSprite.W * this.sOpp;
        // 28/09 (anh soi "bang thong tin ben trai che bo ha xuong ban"): mep
        // trai khu bo cua minh 150 -> 180, ho 10 diem sau mep phai bang (170)
        // - dung y dinh 21/09 ("con ho 10 diem truoc khung ha bo, mep trai 180").
        // Tay Tonk 5 la nen bo cua minh rong nhat ~180 diem, khu 180..676 thua.
        this.zone[0] = { x0: 180, x1: this.W - 124, yTop: this.spreadY,
                         rowH: CardSprite.H * this.sSpread + 10, rows: 1, S: this.sSpread };
        for (i = 1; i < TonkDefs.PLAYERS_MAX; i++) {
            var p = this.seatPos[i];
            var sv = this._seat[i];
            var dir = (p.x > cx + 1) ? -1 : 1;
            // 47/40 chu khong 50/36: tren may avatar ghe bien bi cat ~3 diem o mep
            // man, con quat bai cham vao vien avatar (soi BlueStacks 11/09).
            var ax = p.x - dir * 47, fx = p.x + dir * 40;
            this.seatFanX[i] = fx;
            // MOT la up tuong trung sat avatar (phia trong), huy hieu so la de len.
            this.seatCardX[i] = ax + dir * (41 + cwo / 2);
            // Khu bo cua ghe nay: ghe bien = hai hang giua la up va noc/bai;
            // ghe tren (ban 4) = mot hang ben phai la up cua no.
            if (Math.abs(p.x - cx) < 1) {
                this.zone[i] = { x0: cx + 60, x1: cx + 320, yTop: p.y - 10,
                                 rowH: zch + 10, rows: 1, S: zS };
            } else if (dir > 0) {
                this.zone[i] = { x0: fx + 52 * s + 6, x1: this.stockX - this.midW / 2 - 14,
                                 yTop: p.y + 6, rowH: zch + 10, rows: 2, S: zS };
            } else {
                this.zone[i] = { x0: this.discX + this.midW / 2 + 14, x1: fx - 52 * s - 6,
                                 yTop: p.y + 6, rowH: zch + 10, rows: 2, S: zS, rtl: true };
            }
            sv.place(p.x, p.y, dir, s);   // 14/09: TgKit.seat dat ca cum (ax/fx nhu tren)
            sv.show(i < this.nPlayers);   // ghe thua (ban 2-3 nguoi) an ngay tu luc ghep tran
            // Ba cham khoa drop cua bot: NGAY DUOI bang chip vang (sv.chipPlate o
            // `fx, p.y - 34 * s`, cao 26) - 15/09, anh chot.
            // align 'avatar' => bang chip can thang TAM AVATAR (`ax`), khong phai `fx`.
            // 17/09 (anh soi: "3 cham cua bot trai de vao coin"): bang chip nam o
            // `p.y - 46 * s` cao 22 (nua bang 11), ma cham dat o `p.y - 34 * s - 20`
            // = p.y - 54 - tuc NAM TRONG long bang. Ha han xuong duoi mep bang.
            var dy = p.y - 46 * s - 11 * s - 9;
            for (var q = 0; q < 3; q++) this._lockDots[i][q].setPosition(ax - 16 + q * 16, dy);
            this._dotAt[i] = { x: ax, y: dy };
        }
        this._lbCnt[0].setVisible(false);
        this.seatFanX[0] = cx;

        // Ghe NGUOI CHOI: avatar goc duoi-trai (to hon ghe bot), dong ho quanh
        // no, bang ten 'YOU' ngay tren (anh gop y 11/09).
        var me = this._seat[0];
        // 17/09: 82 -> 94 - ba cham khoa drop chuyen xuong DUOI bang coin
        // (nhu ghe bot), o cu chi con 14 diem den mep man, cham bi cat.
        me.placeMe(50, 94);   // 16/09: 58 -> 50, chua cho nut emoji khong de vao tay bai
        me.show(true);
        me.setName('YOU', TonkTable.c(TonkDefs.C.gold));

        /*
         * COT NHAN cua RIENG nguoi choi, o le TRAI ngoai mat ban (x < 162).
         *
         * Nam dong xep theo do quan trong tu tren xuong, va do dai toi da da do
         * san de khong dong nao thoc vao khung ha bo (mep trai 180):
         *   'YOUR PTS 50'     chu 20 -> 158 diem => het o 174   (diem tay toi da
         *                     la 2 chu so: 5 la x 10 = 50)
         *   'STOCK EMPTY'     chu 15 -> 119 diem => het o 135
         *   'HAND 10 OF 10'   chu 14 -> 131 diem => het o 147   (#608)
         *   'MOST COINS WON'  chu 12 -> 122 diem => het o 138   (#608)
         *
         * Dong duoi cung o 128: tru nua chieu cao chu con 122, ma dinh la tay khi
         * NHAC LEN moi toi 125,5 - hai thu khong dam nhau vi tay bai chi rong
         * 170..630, con cot nay het o 147.
         */
        // 'YOUR PTS' da doi sang huy hieu cuoi hang nut; bon dong con lai don len.
        this._lbHandPts.setAnchorPoint(0, 0.5);
        this._lbHandPts.setPosition(16, Y(232));
        // So la noc gio in ngay tren o noc (_stockBadge), cot trai con ba dong.
        // 21/09 (anh chot): hai dong STAKE / HAND x OF y trong BANG THONG TIN
        // nen den (TgKit._tgInfoLeft), nhu Tongits. Ba nhan cu an di - bang rong
        // 160 (khong phai 190 nhu Spades) de mep phai dung o 170, con ho 10 diem
        // truoc khung ha bo (mep trai 180, cao 146..234).
        this._lbMatch.setVisible(false);
        this._lbGoal.setVisible(false);
        this._infoX = 10;
        // 28/09 (anh soi, "day len vi tri nhu Tongits"): bang cu 190..250 de len
        // hang bo cua minh (la 0,80 cao 81, tam 214 -> 174..254). Tongits dat
        // day bang tren mep bo + 4 (dinh ~318); Tonk khong lam y het duoc vi
        // ghe trai con BA CHAM khoa drop (tam `LEFT.y - 57s - 9` = 318, ban kinh
        // 6,5) - dat dinh bang sat duoi cham, cach 3 diem: dinh 308,5, day
        // 248,5 (s = 1). Day bang thap hon mep la 6 diem nhung khu bo cua minh
        // da lui sang x 180 (xem `zone[0]`) nen hai thu khong con chom nhau.
        this._infoTop = LEFT.y - 46 * s - 11 * s - 9 - 6.5 - 3;
        this._infoW = 160;
        this._tgInfoLeft(this._infoRows(), 1);
        // 21/09 (anh chot): vi coin o goc tren phai (TgKit._tgCoinTopRight).
        this._tgCoinTopRight();
        this._lbPts[0].setPosition(80, Y(266));

        // Dong nhac luot: GIUA ni, ngay duoi noc/bai thai. Neo giua duoc vi hai
        // ben no bay gio la ni trong - #589 (dam vao DIEM TAY) khong tai phat
        // duoc nua khi DIEM TAY da doi han sang le trai.
        this._lbTurn.setAnchorPoint(0.5, 0.5);
        this._lbTurn.setPosition(cx, this.lineY);

        /*
         * COT NUT o le PHAI (x 652..792), xep tu duoi len theo tan suat dung:
         * DISCARD la nuoc di moi luot nen nam thap nhat (gan ngon cai nhat), DROP
         * la nuoc ket van nen day len tren cung - CANG XA DISCARD CANG TOT, bam
         * nham DROP la mat van.
         */
        // 11/09: HANG NGANG (anh gop y theo Tongits Go) o y 132, giua khung ha
        // bo (day 160) va tay bai (dinh 104,5; nhac len 117,5 - chom 5 diem vao
        // nut, chap nhan vi nut nam tren la). DROP van o dau xa DISCARD nhat.
        // Bon nut (art button-drop/group/dump/fight cua ban Tongits, pill tron
        // 172x92 cat 9 mieng theo be ngang). PEEK khong phai nuoc di nen ra
        // khoi hang, thanh nut nho ben phai khung ha bo (anh gop y 11/09).
        var bw = 124, gap = 10;
        var rowW = 4 * bw + 3 * gap;
        var x0 = cx - rowW / 2 + bw / 2, by = 150;   // 14/09: bang Tongits (anh chot)
        this._btnDrop.setPosition(x0, by);
        this._btnHit.setPosition(x0 + (bw + gap), by);
        this._btnSpread.setPosition(x0 + 2 * (bw + gap), by);
        this._btnDisc.setPosition(x0 + 3 * (bw + gap), by);
        this._btnPeek.setPosition(this.W - 62, Y(252));   // 15/09: can giua truc doc
        // Ba cham khoa drop: NGAY TREN nut DROP, khong de len no (15/09, anh chot).
        // Nut cao 42 nen nap nut o `by + 21`; cham ban kinh 6,5 dat o `by + 30`
        // thi mep duoi cham con ho 2,5 diem voi nap nut. Cu dat `by + 15` la nam
        // GON trong long nut, de len chu DROP.
        //
        // Tren nua la hang bo CUA MINH (tam `spreadY` 214, mep duoi 173,6) - khong
        // con khe nao trong hon. Cham o z 9 con bo o z 2 nen cham nam TREN mep
        // duoi la, doc duoc; doi cho khac thi phai keo ca hang bo len.
        // 17/09 (anh chot): ba cham cua MINH chuyen xuong duoi bang coin o avatar,
        // giong het ghe bot - tren nut DROP thi no nam giua ban tay va hang nut,
        // moi lan liec xuong lai phai tim.
        var mdx = Math.max(52, 50), mdy = 94 - 57 - 11 - 9;
        for (i = 0; i < 3; i++) this._dropDots[i].setPosition(mdx - 16 + i * 16, mdy);
        this._dotAt[0] = { x: mdx, y: mdy };
        // 14/09 (anh chot): nhu Tongits - SORT ngang tam la bai, huy hieu POINTS
        // len tren (thap hon Tongits cu mot chut, chu POINTS sat icon).
        var bxg = this.W - 44, byg = this.handY + 78;
        this._ptsBadge.setPosition(bxg, byg);
        this._lbPtsCap.setPosition(bxg, byg + 20);
        this._lbBadge.setPosition(bxg, byg - 5);
        this._lbPtsFull.setPosition(bxg, byg - 31);
        this._btnSort.setPosition(this.W - 46, this.handY - 4);

        // MAT BAN + hai o nen noc/bai. Ve mot lan cho moi lan bo tri lai.
        //
        // Ban ve bang HAI hinh bo goc long nhau chu khong mot: vanh ngoai toi
        // (rail) rong hon long ban 9 diem moi ben. Mot hinh thoi thi tren nen ni
        // xanh no doc ra "mot o chu nhat sang", hai hinh moi doc ra "cai ban".
        // Ban kinh bo goc lay nua chieu cao => hai dau ban tron han, dang mat ban
        // poker chu khong phai cai khay.
        // Mat ban la tam khan xanh trong anh nen (table_bg.jpg), khong ve nua.
        // O day chi dat: vung noc/bai thai, hai o dat la, hai khung sang, va
        // khung BO TREN BAN. Slice dung lai (co the doi co khi co banner).
        var w = this.midW, h = this.midH;
        // (14/09) vung noc/bai xam khong con - chi hai o dat la.
        // 14/09 (anh chot): o nen mo om ca hai chong (nhu Tongits) + vien vang DrawNode.
        var self = this;
        if (this._pileZone) this._pileZone.removeFromParent(true);
        this._pileZone = TonkUi.slice('pile_zone', (this.discX - this.stockX) + w + 40, h + 32);
        this._pileZone.setPosition(cx, this.midY);
        this.addChild(this._pileZone, 1);
        // 20/09: node moi mac dinh la HIEN - phai khoi phuc trang thai that,
        // khong thi o nen tu nhien hien lai moi lan bo cuc doi (banner len
        // xuong, xoay man) ngay giua man dang tim nguoi.
        this._pileZone.setVisible(!!this._pileShown);
        var glowAt = function (dn, x) {
            dn.clear();
            CardTable.roundRect(dn, x - w / 2 - 3, self.midY - h / 2 - 3, w + 6, h + 6, 6,
                                cc.color(0, 0, 0, 0), cc.color(255, 226, 92, 255));
            dn.stopAllActions();
            dn.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.5, 110), cc.fadeTo(0.5, 255))));
        };
        glowAt(this._glowStock, this.stockX);
        glowAt(this._glowDisc, this.discX);
        this._bob(this._arrStock, this.stockX, this.midY + h / 2 + 26);
        this._bob(this._arrDisc, this.discX, this.midY + h / 2 + 26);


        // Duong ray cua thanh dem nguoc: dat MOT LAN o day, `update` chi dong
        // thanh mau chay tren no.

        // La tren bai thai phai duoc GHIM LAI o day, khong nho duoc `_syncPiles`:
        // ham do co y KHONG setPosition khi la khong doi (de cc.moveTo kip lay
        // diem xuat phat), nen luc banner ve va `midY` tut xuong thi la bai dung
        // nguyen cho cu, loi len khoi o nen dung bang chieu cao banner.
        //
        // Va phai setScale o day nua, khong chi setPosition. `_syncPiles` chi dat
        // ty le DUNG MOT LAN luc tao sprite; banner ve thi `cardId` khong doi nen
        // no di thang qua nhanh do. Do lai anh chup lan truoc: tam la dung y het
        // du doan sau khi bop, ma la van cao 80,8 don vi thay vi 68,9 - tuc la
        // toa do da bop con kich thuoc thi chua, mep duoi la thua ra ~9 px that
        // va chi con 3 px la cham hang nut.
        if (this._discSp) {
            this._discSp.stopActionByTag(CardSprite.TAG_MOVE);
            this._discSp.setScale(this.sMid);
            this._discSp.setPosition(this.discX, this.midY);
        }

        if (this.state) {
            this._syncSeats();
            this._syncOpp();
            this._syncHand();
            this._syncSpreads();
            this._syncPiles();
        }
    },

    onBannerHeight: function (h) { this._layout(h || 0); },

    onEnter: function () {
        this._super();
        // KHONG attachBanner (#601) - xem khoi BANNER o dau file. Tonk la ban
        // ngang chat nhat trong sau game bai, banner an mat dai ha bo.
        //
        // scheduleUpdate CHI o day chu khong trong ctor: scheduler bam theo vong
        // doi node, dang ky truoc khi node vao cay la mot lich mo coi.
        this.scheduleUpdate();
    },

    onExit: function () {
        // Van goi detach: neu mot man truoc do treo banner ma quen ha thi no con
        // dinh tren cua so, va tu day tro di khong con ai ha ho nua.
        this.detachBanner();
        this._clockStop();
        this._super();
    },

    /* == vong doi tran / van =============================================== */

    _newMatch: function () {
        var i;
        // Coin THAT di theo state chi de CAT khoan phai tra (TonkState._settle).
        var opts = { nPlayers: this.nPlayers, stake: this.stake,
                     coins0: CardProfile.coins() };
        if (this.rules) opts.rules = this.rules;

        this._tgRigHook(this._tgDealMap());
        this.state = new TonkState(this.seed, opts);
        this.edgeLeft = 1;

        // Memo cua GinMeld song theo tay bai; sang tran moi thi bang cu chi con la
        // rac chiem cho.
        GinMeld.resetMemo();

        var pers = CardBot.pickPersonas(this.nPlayers - 1, this.seed);
        this.bots = [null];
        this.names = ['YOU'];
        for (i = 1; i < this.nPlayers; i++) {
            this.bots.push(new TonkBot(this.level, this.seed ^ (0x5eed * i), pers[i - 1]));
            this.names.push((pers[i - 1] && pers[i - 1].name) ?
                            pers[i - 1].name.toUpperCase() : ('BOT ' + i));
        }
        var joiners = this._pickIdentities();

        this.peekLeft = 1;
        this.undoLeft = 1;
        this.handsSinceAd = 0;

        // TonkState() da chia van dau trong ctor; goi newHand() them lan nua la
        // van dau mang so 2 va tran ket som mot van (loi soi thay 11/09).
        var self = this;
        // 17/09 (anh soi "bot co san ko hien ten va gold"): `_pickIdentities` chi
        // dat AVATAR, ten/tien thi doi toi `_syncSeats` trong `_startHand` - tuc
        // mai sau khi ghep tran xong. Ghe nao dang "FINDING..." thi `_tgMatchmake`
        // tu an bang ten/tien cua no lai, nen dien san o day la an toan.
        this._syncSeats();
        this._tgMatchmake(joiners, function () { self._startHand(); });
    },

    /**
     * 20/09 (anh soi): **don SACH ban bai**. Truoc day ca khoi nay nam trong
     * `_startHand`, ma `_newMatch` chay `_tgMatchmake` ("dang tim nguoi") TRUOC
     * do - nen suot man FINDING PLAYERS ban van con nguyen tay bai, bo da ha,
     * noc va bai thai cua tran cu, chu FINDING de chong len bai.
     *
     * `TgKit._tgMatchmake` tu goi ham nay o dau, nen `_newMatch` khong can goi.
     * Ham la IDEMPOTENT: goi hai lan lien khong sao.
     */
    _tgWipeBoard: function () {
        var id, i, j;
        for (id in this.map) if (this.map[id]) this.map[id].removeFromParent(true);
        for (i = 0; i < this.oppSp.length; i++) {
            for (j = 0; j < this.oppSp[i].length; j++) this.oppSp[i][j].removeFromParent(true);
        }
        this._clearSpreadNodes();
        if (this._discSp) { this._discSp.removeFromParent(true); this._discSp = null; }
        if (this._stockSp) { this._stockSp.removeFromParent(true); this._stockSp = null; }

        this.map = {};
        this.order = [];
        this._handOrder = null;     // thu tu do nguoi choi tu keo; null = tu xep
        this.oppSp = [];
        for (i = 0; i < this.nPlayers; i++) this.oppSp.push([]);
        this._clearSel();
        this.snap = null;
        this._hidePts();
    },

    _startHand: function () {
        var id, i, j;

        // Dong ho phai TAT truoc khi don hinh: `update` con giu `_clk.seat` cua
        // van truoc la no ve vong dem quanh mot cai ghe khong den luot.
        this._clockStop();
        this._clkKey = '';
        // 17/09 (anh soi "sang van moi text goi y chua an tam di"): dong giua ban
        // con giu nguyen cau cua van TRUOC (thuong la ly do ket van) suot ca bang
        // "HAND x OF y" lan luc chia bai. Bat co `_dealing` - `_syncInfo` doc no -
        // roi xoa dong ngay tai day.
        this._dealing = true;
        this._setTurnLine('', '');

        this._tgWipeBoard();
        for (i = 1; i < this.nPlayers; i++) if (this.bots[i]) this.bots[i].reset();

        // Noc ve bang DUNG MOT la up, khong phai 30 sprite chong len nhau.
        this._stockSp = new CardSprite(-1, false);
        this._stockSp.setScale(this.sMid);
        // 18/09 (anh soi "start ban thay bo bai o goc duoi phai"): sprite moi tao
        // nam o goc (0,0) cua layer cho toi khi `_dealAnim` dat lai - ma giua hai
        // moc do con ca bang "HAND x OF y" nen nguoi choi kip thay mot u bai nam
        // lech han duoi goc. Dat dung cho ngay tu luc tao.
        this._stockSp.setPosition(this.stockX, this.midY);
        this.addChild(this._stockSp, 2);

        this._syncSeats();
        this._syncSpreads();
        this.oppShown = [];
        // 28/09 (anh soi "chua chia bai bot da hien bai va so luong 5"): KHONG
        // `_syncOpp()` o day nua - la up + huy hieu cua bot chi dung SAU khi la
        // tam bay toi noi (`_dealAnim` goi `_syncOpp(undefined, true)`). Trong
        // luc `_dealing`, `_syncOpp` tu bo qua (ke ca khi banner ve giua chung).

        // 14/09 (anh chot): bao "HAND x OF y" giua ban, xong nhan ben trai noi
        // len, roi moi chia bai.
        var self = this, st = this.state;
        this.busy = true;
        this._tgHandLive(false);   // 15/09: day nut chi hien sau khi chia xong
        // 20/09 (anh soi lan 2): "u bai bi suat hien som, khi hien hand x of y da
        // thay roi". `_dealAnim` chay SAU man "HAND x OF y", ma u bai thi da
        // nam san tren ban tu van truoc - phai an ngay o DAY.
        this._tgHideCenter();   // o nen + u bai + la bai thai doi bo bai chay
        var txt = (st.handNo >= st.matchHands) ? ('LAST HAND OF ' + st.matchHands)
                                               : ('HAND ' + st.handNo + ' OF ' + st.matchHands);
        this._tgHandLbl.setVisible(false);
        this._tgHandIntro(txt, function () {
            if (!self.getParent()) return;
            self._tgHandLbl.setVisible(true);
            self._tgPopIn(self._tgHandLbl);
            self._dealAnim();
        });
    },

    /**
     * HOAT CANH CHIA BAI (#606).
     *
     * U bai nam GIUA ban, chia tung la mot theo dung vong that - nguoi ben trai
     * nha cai an la dau - roi noc truot sang cho cua no va la dau tien lat len
     * lam bai thai. Ba chuc la up cua ba bot bay den dung O CUOI CUNG cua chung
     * (tinh sang bang `_oppFan`) nen luc doi sang sprite that khong he giat.
     *
     * Toan bo doan nay chi la sprite TAM. Trang thai `st` da chia xong tu truoc
     * khi ham chay - day thuan tuy la ke lai cho mat nguoi choi kip theo.
     */
    _dealAnim: function () {
        var self = this, st = this.state, i, k;

        this.busy = true;

        // 17/09 (anh chot, tham khao Tongits): u bai nam SAN o o NOC, bai van ra
        // tu do - khong con dat giua ban roi truot sang sau khi chia xong.
        var cx = this.stockX, cy = this.midY;
        this._stockSp.setPosition(cx, cy);
        this._stockSp.setVisible(false);   // 20/09: chong tam dong vai u bai
        this._stockBadge(this._stockSp, 0);
        this._syncInfo();
        // 20/09 (anh chot): o nen giua ban chi hien TU DAY, luc bo bai chay.
        this._tgPileShow(true);

        var n = this.nPlayers;
        var counts = [], maxN = 0;
        for (i = 0; i < n; i++) {
            counts.push(st.hands[i].length);
            if (counts[i] > maxN) maxN = counts[i];
        }

        // Dung DUNG cong thuc o cua `_syncHand` (ke ca cai tran 460) de la up
        // dap xuong chinh cho la ngua se nam.
        var hg = this._handGeom(Math.max(1, counts[0]));
        var hstep = hg.step;

        var seq = [];
        for (k = 0; k < maxN; k++) {
            for (i = 0; i < n; i++) {
                var seat = (st.dealer + 1 + i) % n;
                if (k >= counts[seat]) continue;
                if (seat === 0) {
                    seq.push({ x: hg.x0 + hg.cw / 2 + k * hstep, y: this.handY,
                               s: TonkTable.S_HAND });
                } else {
                    // Moi la cua bot deu dap vao MOT o (la up tuong trung).
                    var p = this.seatPos[seat];
                    seq.push({ x: this.seatCardX[seat], y: p.y, s: this.sOpp });
                }
            }
        }

        // 20/09 (anh chot, tham khao Hearts): u bai la mot CHONG cao roi voi dan
        // theo nhip chia, dung lai o do day noc con lai - khong con la mot la
        // don phong to. `_tgDeckStack` dung chung voi Tongits / Gin.
        // `1` chu khong phai `st.stock.length`: chong voi toi khi con DUNG MOT la,
        // va la do la `_stockSp` se thay cho (anh chot 20/09 lan 2).
        // HAI la: la duoi la cho cua `_stockSp`, la tren se LAT thanh bai thai.
        var deck = this._tgDeckStack(seq.length, 2, TonkTable.DEAL_GAP, 0);

        var temps = [];
        for (i = 0; i < seq.length; i++) {
            (function (d, idx) {
                var t = new CardSprite(-1, false);
                // Xuat phat nho hon va nghieng ve phia dich, bay ra thi xoay
                // thang + phong to dan - la "van ra" khoi u bai chu khong nhay.
                t.setScale(self.sMid * 0.8);
                t.setRotation((d.x < cx - 1) ? -28 : (d.x > cx + 1 ? 28 : 0));
                t.setPosition(cx, cy);
                // An san: `cc.show()` trong sequence bat len dung luc toi luot no,
                // khong thi ca hai chuc la cung nam de nhau giua ban ngay tu dau.
                t.setVisible(false);
                self.addChild(t, TonkTable.Z_FLY);
                temps.push(t);
                t.runAction(cc.sequence(
                    cc.delayTime(TonkTable.DEAL_GAP * idx),
                    cc.show(),
                    cc.spawn(cc.moveTo(TonkTable.DEAL_FLY, d.x, d.y).easing(cc.easeSineOut()),
                             cc.scaleTo(TonkTable.DEAL_FLY, d.s).easing(cc.easeSineOut()),
                             cc.rotateTo(TonkTable.DEAL_FLY * 0.8, 0).easing(cc.easeSineOut()))
                ));
            })(seq[i], i);
        }

        var wait = TonkTable.DEAL_GAP * seq.length + TonkTable.DEAL_FLY +
                   TonkTable.DEAL_TAIL;

        this.scheduleOnce(function () {
            for (var q = 0; q < temps.length; q++) temps[q].removeFromParent(true);
            // Chong tam O LAI: man lat la bai thai con can la tren cung cua no.
            // Sprite that thay cho sprite tam: bot dung y cho, tay nguoi choi dung
            // cho nhung con UP - `_syncHand(undefined, undefined, true)` lat lan
            // luot tu trai sang phai.
            self._syncOpp(undefined, true);   // 28/09: `force` - `_dealing` van dang bat
            self._syncHand(undefined, undefined, true);
            self._syncPiles();

            // 20/09 (anh chot trinh tu): `_syncPiles` vua dung u bai + la bai thai
            // o cho cua chung - an ca hai di, vi la bai thai phai DEN TU dinh u
            // bang man lat, chu khong "co san" o cho.
            if (self._stockSp) {
                self._stockSp.setPosition(self.stockX, self.midY);
                self._stockSp.setVisible(false);
            }
            if (self._discSp) self._discSp.setVisible(false);

            self._tgFlipFirstDiscard(deck, function () {
                if (deck && deck.getParent()) deck.removeFromParent(true);
                if (self._stockSp) self._stockSp.setVisible(true);
                if (self._discSp) {
                    self._discSp.setPosition(self.discX, self.midY);
                    self._discSp.setVisible(true);
                }
                self.busy = false;
                self._dealing = false;
                self._syncInfo();
                self._tgShowCenter();
                self._tgHandLive(true);   // 15/09: chia xong moi hien day nut
                // Van tonk luc chia bai ket thuc NGAY khi newHand() chay xong:
                // khong co luot nao de di, phai nhay thang sang ngua bai.
                self._step();
            });
        }, wait);
    },

    /* == dong bo hinh voi trang thai ======================================= */

    /** Vi tri X cua la thu `i` trong mot hang `n` la, buoc `step`, tam `cx`. */
    _rowX: function (i, n, step, cx) {
        return cx - (n - 1) * step / 2 + i * step;
    },

    /** Khung ghe + ten + chip cua ba bot. */
    _syncSeats: function () {
        var st = this.state, i, sv;
        for (i = 1; i < this.nPlayers; i++) {
            sv = this._seat[i];
            var mine = (st.turn === i && !st.isHandOver());
            sv.show(true);
            sv.turn.setVisible(mine);
            sv.dealer.setVisible(st.dealer === i);
            // Moi ghe mot mau ten co dinh theo vi tri; bang ten vua chu (TgKit.seat).
            sv.setName(this.names[i], TonkTable.seatColor(i));
            sv.setChips(TonkTable.gold(st.gold[i]));
        }
        for (i = this.nPlayers; i < TonkDefs.PLAYERS_MAX; i++) this._seat[i].show(false);
        // 14/09: so cua minh o bang duoi avatar (format chung), khong con dong
        // CHIPS cot trai. So coin trong vi da co o thanh tren cung.
        this._seat[0].setChips(TonkTable.gold(st.gold[0]));
    },

    /** Bat/tat ca cum ghe. Vong dem gio tu quan o _clock*. */
    _seatShow: function (i, on) {
        this._seat[i].show(on);
    },

    /**
     * Buoc va TY LE cho quat bai cua bot. Tra ve ca hai vi hai so nay rang buoc
     * nhau.
     *
     * `OPP_STEP` = be ngang la bai + 3, tuc tac gia da co y de moi la ho 3 diem.
     * Nhung khung ghe chi rong 148 nen quat 5 la bi tran, va cai tran `130 / n`
     * bop buoc xuong 26 - BE HON ca be ngang la bai (72 * 0,46 = 33,1 truoc khi
     * bop theo banner). Khe ho am di, nam la up dinh lien thanh MOT khoi do
     * phang: dem ra 3 la chu khong phai 5 (#586).
     *
     * Cach xu: khi buoc bi tran, bop luon LA BAI de khe ho 3 diem con nguyen.
     * Cong thuc tu triet tieu - luc chua bi tran thi `step - 3s` dung bang
     * `CardSprite.W * sOpp`, tra ve dung ty le cu, nen tay <= 4 la khong doi gi.
     */
    _oppFan: function (n, wide) {
        n = Math.max(1, n);
        // 15/09 (anh chot): bai NGUA cuoi van phai CHOM len nhau nhu tay minh,
        // khong tach roi tung la. Cu `OPP_STEP = W * S_OPP + 3` la buoc RONG hon
        // ca be ngang la, nen nam la ngua doc ra "nam mieng roi rac".
        //
        // Gio: la giu co doc duoc (0,92 co la up), buoc = be ngang la tru 9 - dung
        // cach tay nguoi choi lam (`HAND_STEP = W * S_HAND - 10`). Nam la o 0,46
        // chiem 129 diem, van gon trong ngan sach 136 nen khong dam vien avatar.
        if (wide) {
            var sc = this.sOpp * 0.92;
            var cw = CardSprite.W * sc;
            var stp = cw - 9 * this.us;
            var tot = (n - 1) * stp + cw;
            if (tot > 136) stp = (136 - cw) / Math.max(1, n - 1);
            return { step: stp, scale: sc };
        }
        // 118: tam quat da doi ra ngoai 4 diem va avatar co vong sang rong 84 nen
        // quat cu dam vao vien avatar (#586).
        var step = Math.min(this.oppStep, 118 / n);
        var scale = (step - 3 * this.us) / CardSprite.W;
        if (scale > this.sOpp) scale = this.sOpp;
        return { step: step, scale: scale };
    },

    /**
     * Tay bot (14/09, nhu Tongits): binh thuong MOT la up tuong trung canh avatar
     * + huy hieu so la de len; ghe dang LO BAI (`oppShown[i]`: PEEK / ngua cuoi
     * van) thi quat ca tay ngua ra o `seatFanX`.
     */
    _syncOpp: function (skipSeat, force) {
        var st = this.state, i, k;
        // 28/09: dang chia (`_dealing`) thi chua dung la up cua bot - chi
        // `_dealAnim` duoc dung, qua `force`, dung nhip la tam cham o.
        if (this._dealing && !force) return;
        if (!this.oppShown) this.oppShown = [];
        for (i = 1; i < this.nPlayers; i++) {
            if (i === skipSeat) continue;
            var hand = st.hands[i], n = hand.length;
            var show = !!this.oppShown[i];
            var want = show ? n : Math.min(1, n);
            var arr = this.oppSp[i];
            while (arr.length < want) {
                var sp = new CardSprite(-1, false);
                sp.setScale(this.sOpp);
                // 17/09 (anh soi: "bai bot lat ra phai move dan tu vi tri la up"):
                // truoc day sprite moi khong duoc dat cho, tuc nam o (0,0) goc man
                // roi bay cheo len ghe. Sinh ra DUNG CHO la up cua ghe do.
                sp.setPosition(this.seatCardX[i], this.seatPos[i].y);
                this.addChild(sp, 2);
                arr.push(sp);
            }
            while (arr.length > want) arr.pop().removeFromParent(true);
            var p = this.seatPos[i];
            if (show) {
                var fan = this._oppFan(n, true);
                // 17/09 (anh chot): quat MO RA TU LA UP ve phia trong ban, khong lay
                // `seatFanX` lam tam nua - tam quat rong 136 nen mep ngoai cua no lan
                // vao vanh avatar. Moc o la up thi quat chi di ve huong giua ban.
                var fdir = (p.x > this.W / 2 + 1) ? -1 : 1;
                var fx0 = this.seatCardX[i];
                for (k = 0; k < n; k++) {
                    arr[k].setScale(fan.scale);
                    // 17/09 (anh soi): ghe PHAI quat ve ben trai (`fdir` = -1) nen
                    // la sau cung nam trai nhat - de z tang dan thi la trai cung
                    // lai de len tat ca, nguoc han tay bai ben ngoai. Lat z cho
                    // ghe quat trai: la trai cung nam DUOI CUNG.
                    arr[k].setLocalZOrder(2 + ((fdir < 0) ? (n - 1 - k) : k));
                    arr[k].moveTo(fx0 + fdir * k * fan.step, p.y, 0.18);
                    this._stockBadge(arr[k], 0);
                    if (arr[k].cardId !== hand[k]) { arr[k].setCard(hand[k], false); arr[k].flip(true); }
                    else if (!arr[k].faceUp) arr[k].flip(true);
                }
            } else if (arr.length) {
                arr[0].setScale(this.sOpp);
                arr[0].setLocalZOrder(2);
                arr[0].setPosition(this.seatCardX[i], p.y);
                if (arr[0].faceUp || arr[0].cardId >= 0) arr[0].setCard(-1, false);
                this._stockBadge(arr[0], n);
            }
        }
    },

    /**
     * La `sp` (dang o noc / bai thai) bay vao la up tuong trung cua ghe `seat`
     * roi bien mat; huy hieu so la cap nhat khi no toi noi.
     */
    _oppInsert: function (seat, sp) {
        var self = this, p = this.seatPos[seat];
        var dur = 0.30;
        sp._shown = false;
        sp.setCard(-1, false);
        sp.setLocalZOrder(TonkTable.Z_FLY);
        sp.moveTo(this.seatCardX[seat], p.y, dur);
        sp.runAction(cc.scaleTo(dur, this.sOpp).easing(cc.easeSineOut()));
        this.scheduleOnce(function () {
            if (sp.getParent()) sp.removeFromParent(true);
            self._syncOpp();
        }, dur + 0.02);
    },

    /**
     * Tay nguoi choi. Xep theo chat roi theo bac - tay Tonk chi 5-7 la nen khong
     * can tach nhom bo nhu Gin Rummy; thay vao do la ha duoc thi co VIEN XANH (§4).
     */
    _syncHand: function (fromX, fromY, faceDown) {
        var hand = this.state.hands[0].slice();
        var self = this, i, c;

        hand = this._orderHand(hand);
        this.order = hand;

        // Bo LIEN NHAU trong tay: cham MOT la cua bo = chon CA BO (nhu Tongits).
        // Do o day chu khong o `_syncTags` vi vong ve duoi can biet ngay la nao
        // phai nhac len.
        this._grpOf = {};
        var gls = this._adjacentMelds(hand), gq, gj;
        for (gq = 0; gq < gls.length; gq++) {
            for (gj = 0; gj < gls[gq].cards.length; gj++) this._grpOf[gls[gq].cards[gj]] = gls[gq].cards;
        }
        // Bo dang chon vua bi pha (vua ha / vua doi thu tu) thi bo chon di.
        if (this.selSet && (!this._grpOf[this.selSet[0]] ||
                            this._grpOf[this.selSet[0]].length !== this.selSet.length)) {
            this.selSet = null;
        }

        var n = hand.length;
        var g = this._handGeom(n);
        var step = g.step, total = g.total;

        // Duoc ha / duoc ghep thi vien xanh. Tinh MOT LAN o day chu khong moi khung.
        var hint = this._hintSet();

        var x = (this.W - total) / 2;
        for (i = 0; i < n; i++) {
            c = hand[i];
            var sp = this.map[c];
            if (!sp) {
                // `faceDown`: la moi rut tu NOC phai bay len UP roi moi lat, vi
                // tren mat noc no dang up - de ngua san la nguoi choi thay mat bai
                // nhay ra tu giua chong bai up.
                //
                // `atSlot` (khong truyen fromX): la duoc dung NGAY TAI o cua no.
                // Duong nay danh cho cuoi hoat canh chia bai - luc do bay la up
                // da nam dung cho roi, chi con viec LAT LAN LUOT tu trai sang.
                var atSlot = (fromX === undefined);
                sp = new CardSprite(c, !faceDown);
                sp.setScale(TonkTable.S_HAND);
                sp.setPosition(atSlot ? (g.x0 + g.cw / 2 + i * step) : fromX,
                               (fromY === undefined) ? this.handY : fromY);
                this.addChild(sp, TonkTable.Z_HAND);
                this.map[c] = sp;
                if (faceDown) {
                    // IIFE BAT BUOC: `sp` la bien cua ca ham, khong phai cua vong
                    // lap. Dong mot phat nhu cu thi ca nam callback cung lat DUNG
                    // MOT la - la cuoi cung - va bon la kia up mai.
                    (function (s, dly) {
                        self.scheduleOnce(function () { s.flip(true); }, dly);
                    })(sp, atSlot ? (TonkTable.DEAL_GAP * i) : 0.17);
                }
            }
            // 17/09 (anh chot): BO vien xanh quanh la - chi con nhuom mau bo
            // (`_tint` trong `_syncTags`), giong het Tongits.
            this._ring(sp, false);
            // La dang nam duoi ngon tay thi de yen: no di theo ngon tay, va phai
            // o tren cung (Z_DRAG) chu khong xep lai theo hang.
            if (this._drag && this._drag.moved && this._drag.card === c) continue;
            sp.setLocalZOrder(TonkTable.Z_HAND + i);
            var ty = this.handY + (this._isSel(c) ? TonkTable.SEL_LIFT : 0);
            sp.moveTo(g.x0 + g.cw / 2 + i * step, ty, 0.16);
        }
        this._syncTags(hand, step, g.x0);

        this._syncInfo();
    },

    /** La `c` dang duoc chon khong - la le (`sel`) hay nam trong bo dang chon. */
    _isSel: function (c) {
        if (c === this.sel) return true;
        return !!(this.selSet && this.selSet.indexOf(c) >= 0);
    },

    /** Bo moi lua chon (la le lan ca bo). */
    _clearSel: function () {
        this.sel = -1;
        this.selSet = null;
    },

    // 29/09: `_setTurnLine` dung ban chung TgKit (vien den, co `pre`).

    /** Dat `node` o (x, y) roi cho nhun len xuong mai (mui ten chi cho). */
    _bob: function (node, x, y) {
        node.stopAllActions();
        node.setPosition(x, y);
        // RepeatForever phai o NGOAI CUNG (memory cc-repeatforever-ngoai-cung).
        node.runAction(cc.repeatForever(cc.sequence(
            cc.moveBy(0.42, 0, -9).easing(cc.easeSineInOut()),
            cc.moveBy(0.42, 0, 9).easing(cc.easeSineInOut()))));
    },

    /**
     * Nhan ten bo (SET / RUN) duoi cac la dang xep LIEN NHAU thanh bo tren tay,
     * va phu mau nhe len chinh cac la do (anh gop y 11/09). Chi la do tham cho
     * mat: bo tinh tren THU TU DANG BAY (sau SORT hoac sau khi keo), luat ha bo
     * van o `legalMoves`.
     */
    _syncTags: function (hand, step, x0) {
        var n = hand.length, i, k, q;
        var groups = this._adjacentMelds(hand);
        this._tags = this._tags || [];
        for (k = 0; k < this._tags.length; k++) this._tags[k].node.setVisible(false);
        var inGroup = {};   // cardId -> chi so bo + 1 (0 = la le)
        var cardW = CardSprite.W * TonkTable.S_HAND;
        // 17/09 (anh chot): BO HAN nhan SET / RUN duoi tay minh - phu mau la da
        // du doc ra bo, dung nhu Tongits. Vong nay chi con danh dau la nao thuoc
        // bo nao de `_tint` o duoi; cac nhan cu da bi tat o vong tren.
        for (k = 0; k < groups.length; k++) {
            var g = groups[k];
            for (q = 0; q < g.len; q++) inGroup[hand[g.i + q]] = k + 1;
        }
        for (i = 0; i < n; i++) this._tint(this.map[hand[i]], !!inGroup[hand[i]], (inGroup[hand[i]] | 0) - 1);
    },

    /** Mot nhan: dai toi (tag_plate) + chu vang. `set(str, w)` doi chu va be ngang. */
    _makeTag: function () {
        var node = new cc.Node();
        this.addChild(node, TonkTable.Z_TAG);
        var bg = null;
        var lb = TonkUi.text('', 11, { color: cc.color(255, 222, 90) });
        node.addChild(lb, 1);
        return {
            node: node,
            set: function (str, w) {
                lb.setString(str);
                w = Math.max(Math.round(w), 44);
                // `_syncHand` chay moi lan keo la: chi dung lai dai khi be ngang doi.
                if (bg && bg._w === w) return;
                if (bg) bg.removeFromParent(true);
                bg = TonkUi.slice('tag_plate', w, 20);
                bg._w = w;
                node.addChild(bg, 0);
            }
        };
    },

    /** Phu mau bo thu `k` (TgKit.MELD_COL) len la. Lop phu dung mot lan, doi mau/bat tat. */
    _tint: function (sp, on, k) {
        // 14/09 (anh chot): nhuom mat la (setShade) nhu Tongits, khong dan LayerColor.
        if (!sp || !sp.setShade) return;
        if (on) sp.setShade(TgKit.shadeOf(TgKit.meldColor(k || 0)));
        else if (sp._shade) sp.setShade(null);
    },

    /** Buoc va be ngang cua hang tay `n` la - mot cho tinh cho ca ve lan keo. */
    _handGeom: function (n) {
        var cw = CardSprite.W * TonkTable.S_HAND;
        var step = TonkTable.HAND_STEP;
        // 560 (11/09): tay chi phai tranh huy hieu diem o goc phai (W-75 tro di)
        // va cot nhan trai (het o 147). 14/09: la chom nhau, be ngang = (n-1)*step + cw.
        var maxW = 560;
        var total = (n - 1) * step + cw;
        if (total > maxW) { step = (maxW - cw) / Math.max(1, n - 1); total = maxW; }
        return { step: step, total: total, x0: (this.W - total) / 2, cw: cw };
    },

    /**
     * Thu tu bay la tren tay. Mac dinh theo chat roi bac. Bat SORT thi cac BO
     * (set 3+ cung bac, run 3+ lien tiep cung chat) dung dau, moi bo lien nhau,
     * la le xep sau - nguoi choi nhin ra ngay minh dang giu gi (anh gop y 11/09).
     * Do bo o day la do tham cho MAT, khong phai luat: luat ha bo van o
     * `legalMoves`, va vien xanh van do `_hintSet`.
     */
    _orderHand: function (hand) {
        var bySuit = function (x, y) {
            var xs = (x / 13) | 0, ys = (y / 13) | 0;
            return (xs !== ys) ? xs - ys : (x % 13) - (y % 13);
        };
        hand = hand.slice().sort(bySuit);
        // Nguoi choi da tu keo xep: giu dung thu tu do, la moi rut noi vao cuoi
        // (TgKit._keepHandOrder dung chung voi Tongits).
        if (this._handOrder) return this._keepHandOrder(hand);
        return hand;
    },

    /**
     * Tap ma la co the HA BO hoac GHEP ngay bay gio.
     *
     * Hoi thang `legalMoves` chu khong tu do bo: luat "phai ha duoc mot bo moi
     * duoc ghep" va luat "khong bo lai la vua lay" deu nam trong do, do lai o day
     * la mo duong cho vien xanh sang len o mot la khong danh duoc.
     */
    _hintSet: function () {
        var out = {};
        var st = this.state;
        if (st.turn !== 0 || st.flags.phase !== 'POST_DRAW') return out;
        var mv = st.legalMoves(0), i, j;
        for (i = 0; i < mv.length; i++) {
            if (mv[i].t === 'SPREAD') {
                for (j = 0; j < mv[i].cards.length; j++) out[mv[i].cards[j]] = 1;
            } else if (mv[i].t === 'HIT') {
                out[mv[i].c] = 1;
            }
        }
        return out;
    },

    /**
     * Vien xanh quanh mot la. Node vien dung DUNG MOT LAN cho moi sprite roi chi
     * bat/tat - dung lai la ve mot DrawNode moi cho moi lan doi tay bai, tuc la
     * vai chuc DrawNode mot van (memory drawnode-ve-lai-moi-khung-lam-crash).
     */
    _ring: function (sp, on) {
        if (on && !sp._ring) {
            var d = new cc.DrawNode();
            d.drawRect(cc.p(1, 1), cc.p(CardSprite.W - 1, CardSprite.H - 1),
                       cc.color(0, 0, 0, 0), 3, TonkTable.c(TonkDefs.C.cardHint));
            sp.addChild(d, 10);
            sp._ring = d;
        }
        if (sp._ring) sp._ring.setVisible(!!on);
    },

    _clearSpreadNodes: function () {
        for (var i = 0; i < this.spNodes.length; i++) {
            this.spNodes[i].removeFromParent(true);
        }
        this.spNodes = [];
    },

    /**
     * Cac bo da ha, tat ca trong MOT khu chung (§4: "bo cua doi thu van hien chung
     * mot khu - nhan manh rang ghep vao bo cua ho la hop le").
     *
     * Dung lai toan bo khu nay moi lan co bo moi hoac co la ghep them - cuoc do
     * xay ra vai lan mot van, khong phai moi khung. Moi bo co SAN hai khung ve
     * (thuong / dang nhan la keo) roi chi bat tat visible, vi lam sang mot bo luc
     * keo la la viec xay ra trong `onTouchMoved`.
     *
     * HOAT CANH DANH BO XUONG BAN (#603/#606). Ba tham so cuoi deu tuy chon:
     *   flyIds - cac la VUA roi tay xuong ban trong nuoc nay
     *   srcMap - cardId -> cc.p noi la do dang nam TRUOC khi bi xoa khoi tay
     *   defX/defY - diem xuat phat du phong (ghe bot ha bo thi lay tam ghe)
     * Khong truyen gi thi ham chay y nhu cu: dung san bo o dung cho.
     *
     * Chieu chay: la DICH ve san nhung bi giau di, mot sprite TAM bay tu tay len
     * roi bien mat khi toi noi. Lam nguoc lai - bay chinh sprite dich - la phai
     * dong bo vi tri giua node cha `spNodes` va layer, va `_clearSpreadNodes` o
     * lan sync ke tiep se giet no giua duong bay.
     */
    _syncSpreads: function (flyIds, srcMap, defX, defY) {
        var st = this.state, i, j;
        this._clearSpreadNodes();

        var fly = null;
        if (flyIds && flyIds.length) {
            fly = {};
            for (i = 0; i < flyIds.length; i++) fly[flyIds[i]] = 1;
        }
        var placed = [];
        var mark = (!st.isHandOver() && st.hitMark) ? st.hitMark : null;
        var m = st.spreads.length;
        if (!m) return;

        // 14/09: moi bo nam trong KHU cua chu no (this.zone[owner], dat o
        // _layout): minh = mot hang tren hang nut, bot = canh la up cua no. Con
        // tro `cur` chay tung khu; khu phai (rtl) xep tu mep phai vao trong.
        var cur = [];
        for (i = 0; i < this.zone.length; i++) cur.push({ x: this.zone[i].x0, row: 0 });
        // Hang bo cua minh chi co MOT hang: chat thi ep buoc cho vua.
        var myW = 0, cw0 = CardSprite.W * this.zone[0].S, st0 = cw0 * 0.56;
        for (i = 0; i < m; i++) {
            if (st.spreads[i].owner === 0) myW += cw0 + st0 * (st.spreads[i].cards.length - 1) + 12;
        }
        var myK = (myW > this.zone[0].x1 - this.zone[0].x0) ? (this.zone[0].x1 - this.zone[0].x0) / myW : 1;

        for (i = 0; i < m; i++) {
            var sp = st.spreads[i];
            var z = this.zone[sp.owner] || this.zone[0];
            var c = cur[sp.owner] || cur[0];
            var S = z.S, cw = CardSprite.W * S, ch = CardSprite.H * S;
            var step = cw * 0.56, pad = 12;
            if (sp.owner === 0 && myK < 1) { step = Math.max(9, step * myK); pad = Math.max(4, pad * myK); }
            var w = cw + step * (sp.cards.length - 1);
            var x, y;
            if (z.rtl) {
                if (c.x === z.x0) c.x = z.x1;
                if (c.x - w < z.x0 && c.row < z.rows - 1) { c.row++; c.x = z.x1; }
                x = c.x - w;
                y = z.yTop - c.row * z.rowH;
                c.x = x - pad;
            } else {
                if (c.x + w > z.x1 && c.row < z.rows - 1) { c.row++; c.x = z.x0; }
                x = c.x;
                y = z.yTop - c.row * z.rowH;
                c.x = x + w + pad;
            }

            var node = new cc.Node();
            node.setPosition(0, 0);
            this.addChild(node, 2);
            this.spNodes.push(node);
            var box = { x: x - 8, y: y - ch / 2 - 6, w: w + 16, h: ch + 12 };
            node._box = box;
            node._owner = sp.owner;
            var hot = TonkUi.slice('box_glow', box.w + 10, box.h + 10);
            hot.setPosition(box.x + box.w / 2, box.y + box.h / 2);
            hot.setVisible(false);
            node.addChild(hot, 1);
            node._hot = hot;

            for (j = 0; j < sp.cards.length; j++) {
                var cid = sp.cards[j];
                var cs = new CardSprite(cid, true);
                cs.setScale(S);
                cs.setPosition(x + cw / 2 + j * step, y);
                node.addChild(cs, 2 + j);
                // 20/09 (anh chot, sua lan 2): la VUA GHEP nam DO cho het MOT
                // LUOT CUA CHU BO, khong phai nhay do nua giay roi tra lai
                // ngay. Nen mau doc tu `state.hitMark` - state go danh dau dung
                // luc khoa cua chu bo tut mot nac - chu khong phai tu mot cai
                // hen gio: ham nay dung lai toan bo sprite sau moi nuoc di, cai
                // gi khong tua vao state la mat o nuoc ke tiep.
                if (mark && mark.indexOf(cid) >= 0 && cs.setShade) {
                    cs.setShade(cc.color(255, 120, 120));
                }
                if (fly && fly[cid]) placed.push({ sp: cs, id: cid, S: S });
            }
        }

        if (!placed.length) return;
        var self = this;
        for (i = 0; i < placed.length; i++) {
            (function (it, idx) {
                var dx = it.sp.getPositionX(), dy = it.sp.getPositionY();
                var src = (srcMap && srcMap[it.id]) ? srcMap[it.id] : null;
                var sx = src ? src.x : defX, sy = src ? src.y : defY;
                if (sx === undefined || sy === undefined) return;
                it.sp.setVisible(false);
                var tmp = new CardSprite(it.id, true);
                // La dang bay cung mang mau do neu no la la vua ghep - khong thi
                // no doi mau dung luc ha canh, doc ra nhu mot cai giat hinh.
                if (mark && mark.indexOf(it.id) >= 0 && tmp.setShade) {
                    tmp.setShade(cc.color(255, 120, 120));
                }
                tmp.setScale(src && src.s ? src.s : TonkTable.S_HAND);
                tmp.setPosition(sx, sy);
                self.addChild(tmp, TonkTable.Z_FLY);
                tmp.runAction(cc.sequence(
                    cc.delayTime(TonkTable.SPREAD_GAP * idx),
                    cc.spawn(cc.moveTo(TonkTable.SPREAD_FLY, dx, dy).easing(cc.easeSineOut()),
                             cc.scaleTo(TonkTable.SPREAD_FLY, it.S)),
                    cc.callFunc(function () {
                        if (it.sp.getParent()) it.sp.setVisible(true);
                        tmp.removeFromParent(true);
                    })
                ));
            })(placed[i], i);
        }
    },

    /** Noc, bai thai, va so la con lai. */
    _syncPiles: function () {
        var st = this.state;

        if (this._stockSp) {
            // setScale moi lan, khong chi luc `_deal`: `_layout` goi vao day sau
            // khi banner doi chieu cao, va luc do `this.sMid` da khac.
            this._stockSp.setScale(this.sMid);
            this._stockSp.setPosition(this.stockX, this.midY);
            this._stockSp.setVisible(st.stock.length > 0);
        }
        this._stockBadge(this._stockSp, st.stock.length);

        var top = st.upcard();
        if (top < 0) {
            if (this._discSp) { this._discSp.removeFromParent(true); this._discSp = null; }
        } else if (!this._discSp) {
            this._discSp = new CardSprite(top, true);
            this._discSp.setScale(this.sMid);
            this._discSp.setPosition(this.discX, this.midY);
            this.addChild(this._discSp, 2);
        } else if (this._discSp.cardId !== top) {
            // CHI dat lai khi la tren bai that su khac. `_apply` goi `_syncPiles`
            // ngay sau khi phong la bay xuong bai; setPosition vo dieu kien o day
            // la ghim la vao dich truoc khi cc.moveTo kip lay diem xuat phat o
            // khung sau - hoat canh bo la bien mat ma khong co loi nao.
            this._discSp.setCard(top, true);
            this._discSp.setPosition(this.discX, this.midY);
        }
        // 2 la duoi la tren cung: lay la tren di thi bai khong trong (11/09).
        this._discardUnder(st.discard, this.discX, this.midY, this.sMid, 2);

        this._syncInfo();
    },

    /** DIEM TAY, dong nhac luot, trang thai cac nut. */
    _syncInfo: function () {
        var st = this.state;
        var mine = (st.turn === 0 && !st.isHandOver());
        var phase = st.flags.phase;

        var pts = st.handPoints(0);
        this._lbHandPts.setString('YOUR PTS ' + pts);

        // #608. Van thu may / tong so van. Van CUOI thi noi thang chu "LAST",
        // khong bat nguoi choi tu doi chieu hai con so.
        //
        // Do dai co TRAN. Dong nay o y 148, tuc nam trong khoang chieu cao cua
        // khung ha bo (146..234) nen mep phai khong duoc cham 180:
        //   'HAND 10 OF 10'  13 ky tu chu 14 -> 131 => het o 147
        //   'LAST HAND OF 10' 15 ky tu       -> 151 => het o 167
        // Dong 'MOST COINS WON' ben duoi ghim cung 14 ky tu chu 12 -> het o
        // 138, va no o y 128 tuc ngang tam la bai tay khi NHAC LEN (dinh 125,5)
        // - tay bai bat dau tu x 170 nen 146 la con ho 24 diem. DUNG noi dong
        // do ra, no se dam vao la bai.
        this._tgInfoLeft(this._infoRows(), 1);
        // Ba muc mau §4: thuong -> xanh khi <= tonkLow -> cam khi <= 5. Day la
        // tin hieu DUY NHAT bao "drop duoc rui ro thap", nen ba mau phai khac han
        // nhau chu khong phai ba sac do cua mot mau.
        this._lbHandPts.setColor(TonkTable.c(
            pts <= TonkDefs.DROP_TIGHT_MAX ? TonkDefs.C.ptsTonk :
            pts <= st.rules.tonkLow ? TonkDefs.C.ptsLow : TonkDefs.C.ptsHigh));

        // Do dai co TRAN. Dong nay neo GIUA tai cx = 400, nam trong long ni
        // 172..628 -> rong toi da 456, tuc 42 ky tu o chu 15 (10,8/ky tu).
        // Ban cu 'HA BO, GHEP, ROI BO MOT LA' dai 26 ky tu; ban nay goi ten DUNG
        // ba cai nut ben duoi cho de doi chieu.
        //   'SPREAD, HIT, DISCARD'  20 ky tu
        //   'TAP STOCK OR DISCARD'  20 ky tu
        //   'MILES IS THINKING...'  20 ky tu
        // 'Miles' la ten dai nhat trong CardBot.PERSONAS; them ten dai hon thi
        // phai do lai o day - va do lai ca bang ly do trong `_handOverLine`.
        //
        // #608. HET van thi dong nay KHONG duoc de trong nua. Truoc day no tat
        // han, ma bang tong ket phai 1,6 giay sau moi bat ra, nen nguoi choi
        // ngoi nhin bai lat len ma khong biet vi sao van dung. Gio no doc thang
        // ly do ngay tai giay ma la bai lat.
        if (this._dealing) this._setTurnLine('', 'DEALING...');
        else if (st.isHandOver()) this._setTurnLine('', this._handOverLine(st.result));
        else if (mine) this._setTurnLine('', phase === 'PRE_DRAW' ? 'TAP STOCK OR DISCARD'
                                                                  : 'SPREAD, HIT, DISCARD');
        else this._setTurnLine(this.names[st.turn], ' IS THINKING...', TonkTable.seatColor(st.turn));

        this._btnDrop.setEnabled(mine && phase === 'PRE_DRAW' && !!this._moveOf('DROP'));
        this._btnSpread.setEnabled(mine && phase === 'POST_DRAW' && !!this._spreadMove());
        // Dang chon ca mot BO: chi con nuoc SPREAD (DISCARD tu tat vi `sel` = -1).
        var grpSel = !!(this.selSet && this.selSet.length);
        this._btnHit.setEnabled(mine && phase === 'POST_DRAW' && !grpSel && !!this._hitMove());
        this._btnDisc.setEnabled(mine && phase === 'POST_DRAW' && this.sel >= 0);
        this._btnPeek.setEnabled(this.peekLeft > 0 && !st.isHandOver());
        // Con vat pham hint thi day la nut thuong; het roi thi no la nut quang cao,
        // va nguoi choi phai thay dieu do TRUOC khi bam (#585).
        this._btnPeek.setAd(CardProfile.booster('hint') <= 0);

        // Khung sang quanh noc / bai thai khi DEN LUOT RUT: chi ra hai cho cham
        // duoc, ben canh dong chu 'TAP STOCK OR DISCARD'.
        // 14/09: dang chia bai (busy) thi chua chi - mui ten chi hien khi hai
        // coc da ve cho.
        var pre = mine && phase === 'PRE_DRAW' && !this.busy;
        this._syncDropDots();
        this._glowStock.setVisible(pre && st.stock.length > 0);
        this._glowDisc.setVisible(pre && st.upcard() >= 0);
        this._arrStock.setVisible(pre && st.stock.length > 0);
        this._arrDisc.setVisible(pre && st.upcard() >= 0);
        this._syncHitArrows(mine && phase === 'POST_DRAW' && !grpSel && !this.busy);

        this._syncSeats();
    },

    /**
     * 29/09 (anh chot): dang chon MOT la ma la do ghep duoc vao bo nao thi mot
     * mui ten vang nhun tren bo do - MOI bo ghep duoc mot mui ten (la 7 co the
     * ghep ca run 4-5-6 cua bot A lan set 7-7-7 cua bot B). Nut HIT chon bo dau
     * tien trong `legalMoves` (thu tu ha bo); muon chon bo khac thi keo la tha
     * vao bo do (`_spreadUnder` -> `_hitInto`). Mui ten dung lai cung mot
     * cho thi khong `_bob` lai (`_syncInfo` chay rat nhieu lan).
     */
    _syncHitArrows: function (on) {
        var want = [], i, a;
        if (on && this.sel >= 0) {
            var mv = this.state.legalMoves(0);
            for (i = 0; i < mv.length; i++) {
                if (mv[i].t === 'HIT' && mv[i].c === this.sel) want.push(mv[i].sp);
            }
        }
        if (!this._arrHit) this._arrHit = [];
        while (this._arrHit.length < want.length) {
            a = TonkUi.icon('arrow_down', 30, 35);
            a.setVisible(false);
            this.addChild(a, 7);
            this._arrHit.push(a);
        }
        for (i = 0; i < this._arrHit.length; i++) {
            a = this._arrHit[i];
            var node = (i < want.length && this.spNodes) ? this.spNodes[want[i]] : null;
            if (!node || !node._box) {
                if (a.isVisible()) { a.stopAllActions(); a.setVisible(false); }
                a._tx = a._ty = undefined;
                continue;
            }
            var tx = node._box.x + node._box.w / 2, ty = node._box.y + node._box.h + 22;
            if (a.isVisible() && a._tx === tx && a._ty === ty) continue;
            a._tx = tx; a._ty = ty;
            a.setVisible(true);
            this._bob(a, tx, ty);
        }
    },

    /**
     * Ba cham vang tren nut DROP = so luot nua moi duoc drop (vong dau / khoa
     * sau ha bo). Cham tat thi mo di, het thi an ca ba (14/09).
     */
    /** Bo ba cham khoa drop cua MOT ghe. Ve san hai mau, chi bat tat. */
    _mkDots: function () {
        var out = [];
        for (var i = 0; i < 3; i++) {
            var dd = new cc.Node();
            dd.red = new cc.DrawNode();
            dd.red.drawDot(cc.p(0, 0), 6.5, cc.color(30, 20, 20, 255));
            dd.red.drawDot(cc.p(0, 0), 5, cc.color(255, 70, 60, 255));
            dd.green = new cc.DrawNode();
            dd.green.drawDot(cc.p(0, 0), 6.5, cc.color(30, 20, 20, 255));
            dd.green.drawDot(cc.p(0, 0), 5, cc.color(90, 230, 110, 255));
            dd.addChild(dd.red); dd.addChild(dd.green);
            // 20/09: bat cascade opacity ca ba cap - het khoa thi ba cham xanh
            // phong to MO DAN, ma `fadeOut` tren node cha chi keo duoc con khi
            // co co nay.
            dd.setCascadeOpacityEnabled(true);
            dd.red.setCascadeOpacityEnabled(true);
            dd.green.setCascadeOpacityEnabled(true);
            dd.setVisible(false);
            this.addChild(dd, 9);
            out.push(dd);
        }
        return out;
    },

    _syncDropDots: function () {
        var st = this.state, i, k;
        if (!this._lockDots) return;
        // 14/09 (anh chot lai): CHI khi da ha bo va dang dem khoa (DROP_LOCK_TURNS
        // luot). Luot qua roi: cham do -> xanh. Het khoa: an ca ba.
        // 15/09: MOI GHE mot bo cham, doc khoa cua CHINH ghe do - bot ha bo thi
        // cham hien duoi bang chip cua bot, khong hien tren nut DROP cua minh.
        var tot = Math.min(3, TonkDefs.DROP_LOCK_TURNS);
        var over = st.isHandOver();
        if (!this._dotWas) this._dotWas = [];
        for (k = 0; k < TonkDefs.PLAYERS_MAX; k++) {
            var on = (k < this.nPlayers) && !over;
            var left = on ? Math.min(tot, st.dropLockLeft(k)) : 0;
            // Cho dong chu 'DROP LOCKED' bay ve toi noi roi cham moi hien.
            // 20/09: `_dotsHold` thanh mang theo GHE - chu nay gio bay ca o ghe
            // bot nen khong con la chuyen rieng cua ghe minh.
            var hide = !!(this._dotsHold && this._dotsHold[k]);
            var was = this._dotWas[k];
            // Man chao cuoi dang chay thi de yen - `setVisible(false)` o vong
            // duoi se cat ngang no.
            if (this._dotBye && this._dotBye[k]) { this._dotWas[k] = left; continue; }
            // 20/09 (anh: "o luot block cuoi, dau xanh cuoi de len not do roi 3
            // not xanh zoom to mo dan (hien thay mat luon)"). Luot khoa cuoi
            // cung truoc day chi lam ba cham BIEN MAT trong mot khung - nguoi
            // choi khong kip doc "xong roi", va cai cham vua lap do cung khong
            // kip hien mau xanh. Nay: lap not cham cuoi -> nay mot cai -> ca ba
            // phong to va mo dan.
            var bye = (was > 0 && left === 0 && on && !hide);
            if (bye) this._dotFarewell(k, was);
            for (i = 0; !bye && i < 3; i++) {
                var d = this._lockDots[k][i];
                d.setVisible(!hide && left > 0 && i < tot);
                // 17/09 (anh chot): xanh lap do tu PHAI qua TRAI.
                var passed = (i >= left);
                d.red.setVisible(!passed);
                d.green.setVisible(passed);
                // Cham vua doi sang xanh: nay mot cai de nguoi choi bat duoc nhip.
                if (passed && was !== undefined && i < was && left > 0 && !hide) {
                    d.stopAllActions();
                    d.setScale(1);
                    d.runAction(cc.sequence(cc.scaleTo(0.12, 1.6).easing(cc.easeBackOut()),
                                            cc.scaleTo(0.12, 1)));
                }
                // 20/09 (anh chot): khoa TANG (co nguoi ghep la vao bo cua ghe
                // nay) thi mot cham XANH lat nguoc ve DO. Dung cham thu
                // `left - 1`: `passed = (i >= left)` nen do la cai vua roi khoi
                // vung xanh. Nay to hon cai nay xanh (1,8 so voi 1,6) - lat
                // nguoc la tin xau, phai bat mat hon.
                if (!passed && was !== undefined && left > was && i === left - 1 && !hide) {
                    d.stopAllActions();
                    d.setScale(1);
                    d.runAction(cc.sequence(cc.scaleTo(0.14, 1.8).easing(cc.easeBackOut()),
                                            cc.scaleTo(0.14, 1)));
                }
            }
            this._dotWas[k] = left;
        }
    },

    /**
     * Het khoa drop: lap not cham cuoi sang xanh, nay mot cai, roi ca ba cham
     * xanh phong to + mo dan. `was` = so cham do con lai o lan dong bo TRUOC,
     * tuc cham thu `was - 1` chinh la cai vua lap.
     */
    _dotFarewell: function (k, was) {
        var self = this, i;
        if (!this._dotBye) this._dotBye = [];
        this._dotBye[k] = true;
        var left = 3;
        var done = function () {
            left--;
            if (left > 0) return;
            self._dotBye[k] = false;
            for (var q = 0; q < 3; q++) {
                var n = self._lockDots[k][q];
                n.setVisible(false);
                n.setScale(1);
                n.setOpacity(255);
            }
        };
        for (i = 0; i < 3; i++) {
            var d = this._lockDots[k][i];
            d.stopAllActions();
            d.setVisible(true);
            d.setScale(1);
            d.setOpacity(255);
            d.red.setVisible(false);
            d.green.setVisible(true);
            // Cham vua lap thi nay len truoc; hai cham kia dung im dung bang ay
            // thoi gian, de ca ba cung vao doan phong to mo dan MOT LUC.
            var head = (i === was - 1)
                ? cc.sequence(cc.scaleTo(0.12, 1.6).easing(cc.easeBackOut()),
                              cc.scaleTo(0.12, 1))
                : cc.delayTime(0.24);
            d.runAction(cc.sequence(
                head,
                cc.delayTime(0.12),
                cc.spawn(cc.scaleTo(0.36, 2.1).easing(cc.easeSineOut()),
                         cc.fadeOut(0.36)),
                cc.callFunc(done)));
        }
    },

    /**
     * 17/09 (anh chot): minh vua dat bai xuong ban => dong chu 'DROP LOCKED N
     * TURNS' dap ra giua ban, giu mot nhip roi BAY VE cum ba cham; toi noi thi ba
     * cham moi hien ra (tung cai mot). Nho vay nguoi choi biet ba cham do o goc
     * man tu dau ma ra va no dem cai gi.
     *
     * 20/09 (anh: "hien ca voi doi thu va bay ve 3 cham nhu minh"). Nhan `seat`:
     * bot ha bo thi chu cung dap ra giua ban roi bay ve cum ba cham CUA BOT -
     * nguoi choi can biet doi thu vua bi khoa drop y nhu minh, ma truoc day ba
     * cham cua bot chi lang le hien ra duoi bang chip.
     */
    _lockFly: function (seat) {
        var self = this;
        seat = seat | 0;
        var at = this._dotAt && this._dotAt[seat];
        if (!at) return;
        // MOT chu mot luc. Tu 20/09 chu nay bay ca o ghe bot, ma ba bot deu co
        // the ha bo trong ba luot lien nhau - khong don thi ba dong chu chong
        // len nhau giua ban.
        var old = this._lockFlyNode;
        if (old) {
            // Go som thi callback cuoi chuoi KHONG chay, ma chinh no la cho mo
            // khoa `_dotsHold` - bo qua buoc nay la cum ba cham cua ghe do an
            // vinh vien. Mo khoa bang tay truoc khi go.
            if (this._dotsHold) this._dotsHold[old.__seat | 0] = false;
            if (old.getParent()) old.removeFromParent(true);
        }
        var w = new cc.Node();
        w.__seat = seat;
        this._lockFlyNode = w;
        w.setCascadeOpacityEnabled(true);
        this.addChild(w, 9000);
        // Ten ghe di kem: ghe minh la "DROP LOCKED...", ghe bot phai noi ro
        // khoa cua AI, khong thi nguoi choi tuong minh bi khoa.
        var who = (seat === 0) ? '' : ((this.names[seat] || '') + ': ');
        // 20/09: doc so luot THAT con lai chu khong in cung `DROP_LOCK_TURNS`.
        // Tu hom nay GHEP LA chi +1 (xem TonkState case 'HIT'), nen con so co
        // the la 1 hoac 2 - in cung 3 la noi doi voi nguoi choi.
        var nT = this.state ? this.state.dropLockLeft(seat) : TonkDefs.DROP_LOCK_TURNS;
        var lb = TonkUi.text(who + 'DROP LOCKED ' + nT + (nT === 1 ? ' TURN' : ' TURNS'), 22,
                             { color: cc.color(255, 120, 110) });
        lb.setCascadeOpacityEnabled(true);
        // 20/09 (anh: "co slot den ben duoi"). Cung kieu bang cua `_tgSlam` -
        // chu do tren ni xanh la cap mau chim nhat co the, phai co bang.
        var lw = Math.round(lb.getContentSize().width) + 44, lh = 42;
        var plate = new cc.DrawNode();
        CardTable.roundRect(plate, -lw / 2, -lh / 2 + 1, lw, lh, 10,
                            cc.color(0, 0, 0, 175), cc.color(255, 255, 255, 46));
        w.addChild(plate, -1);
        w.addChild(lb, 0);
        w.setPosition(this.W / 2, this.midY);
        w.setScale(0.2);
        if (!this._dotsHold) this._dotsHold = [];
        this._dotsHold[seat] = true;
        this._syncDropDots();
        w.runAction(cc.sequence(
            cc.scaleTo(0.20, 1.1).easing(cc.easeBackOut()),
            cc.scaleTo(0.08, 1),
            // 20/09 (anh: "can hien lau them 0.5s"). 0,55 -> 1,05.
            cc.delayTime(1.05),
            cc.spawn(cc.moveTo(0.42, at.x, at.y).easing(cc.easeSineIn()),
                     cc.scaleTo(0.42, 0.18),
                     cc.fadeOut(0.42)),
            cc.callFunc(function () {
                if (w.getParent()) w.removeFromParent(true);
                if (self._lockFlyNode === w) self._lockFlyNode = null;
                self._dotsHold[seat] = false;
                self._syncDropDots();
                for (var q = 0; q < 3; q++) {
                    var d = self._lockDots[seat][q];
                    if (!d.isVisible()) continue;
                    d.stopAllActions();
                    d.setScale(0.2);
                    d.runAction(cc.sequence(cc.delayTime(q * 0.06),
                                            cc.scaleTo(0.18, 1.35).easing(cc.easeBackOut()),
                                            cc.scaleTo(0.10, 1)));
                }
            })
        ));
    },

    /**
     * #608 - MOT dong tra loi "vi sao van dung lai?".
     *
     * Nam kieu ket van cua `TonkState._finishHand`, moi kieu mot cau ke, khong
     * dung tu luat (tonk, caught, deck out) ma khong giai thich. Tran dai nhat
     * 34 ky tu ('MILES DROPPED WITH THE LOWEST HAND') o chu 15 la 367 don vi,
     * neo giua cx 400 -> 216..584, con nam gon trong long ni 172..628.
     *
     * `r` co the null neu goi truoc khi van ket - tra chuoi rong cho an toan.
     */
    _handOverLine: function (r) {
        if (!r) return '';
        var w = this.names[r.winners && r.winners.length ? r.winners[0] : 0];
        var d = (r.dropper >= 0) ? this.names[r.dropper] : '';
        // Bi bat drop thi `winners` la TAT CA nguoi con lai; ten nguoi bat o `catcher`.
        if (r.type === 'CAUGHT' && r.catcher >= 0) w = this.names[r.catcher];
        switch (r.type) {
        case 'TONK':     return w + ' HIT TONK ON THE DEAL';
        case 'GO_OUT':   return w + ' PLAYED THE LAST CARD';
        case 'DROP_WIN': return d + ' DROPPED WITH THE LOWEST HAND';
        case 'CAUGHT':   return d + ' DROPPED BUT ' + w + ' WAS LOWER';
        default:         return 'STOCK RAN OUT - LOWEST HAND WINS';
        }
    },

    /* == tim nuoc di ======================================================= */

    _moveOf: function (type) {
        if (this.state.turn !== 0) return null;
        var mv = this.state.legalMoves(0);
        for (var i = 0; i < mv.length; i++) if (mv[i].t === type) return mv[i];
        return null;
    },

    /**
     * Bo tot nhat de ha.
     *
     * Uu tien bo CHUA la dang chon - nguoi choi vua chi vao la nao thi ha bo cua
     * la do. Chua chon thi lay bo NANG DIEM NHAT: ha bo la de bot diem tay, ma bo
     * nang la bo giup nhieu nhat. Bat nguoi choi tu mo xem bo nao ha duoc la mot
     * cau do khong ai muon giai.
     */
    _spreadMove: function () {
        if (this.state.turn !== 0 || this.state.flags.phase !== 'POST_DRAW') return null;
        var mv = this.state.legalMoves(0), i, j, best = null, bestV = -1;
        // Dang chon CA MOT BO thi chi ha DUNG bo do - lay bo khac la ha mot thu
        // nguoi choi khong tro vao (15/09).
        if (this.selSet && this.selSet.length) {
            var key = this.selSet.slice().sort(function (a, b) { return a - b; }).join(',');
            for (i = 0; i < mv.length; i++) {
                if (mv[i].t !== 'SPREAD') continue;
                if (mv[i].cards.slice().sort(function (a, b) { return a - b; }).join(',') === key) return mv[i];
            }
            return null;
        }
        for (i = 0; i < mv.length; i++) {
            if (mv[i].t !== 'SPREAD') continue;
            if (this.sel >= 0 && mv[i].cards.indexOf(this.sel) >= 0) return mv[i];
            var v = 0;
            for (j = 0; j < mv[i].cards.length; j++) v += CardDefs.deadwoodValue(mv[i].cards[j]);
            if (v > bestV) { bestV = v; best = mv[i]; }
        }
        return best;
    },

    /** Nuoc ghep tot nhat: uu tien la dang chon, khong thi la nang diem nhat. */
    _hitMove: function () {
        if (this.state.turn !== 0 || this.state.flags.phase !== 'POST_DRAW') return null;
        var mv = this.state.legalMoves(0), i, best = null, bestV = -1;
        for (i = 0; i < mv.length; i++) {
            if (mv[i].t !== 'HIT') continue;
            if (this.sel >= 0 && mv[i].c === this.sel) return mv[i];
            var v = CardDefs.deadwoodValue(mv[i].c);
            if (v > bestV) { bestV = v; best = mv[i]; }
        }
        return best;
    },

    /* == dieu phoi luot ==================================================== */

    _step: function () {
        var st = this.state;

        if (st.isHandOver()) {
            this._clockStop();
            this._clkKey = '';
            this.busy = true;
            this._syncInfo();
            this._reveal();
            return;
        }

        /*
         * KHOA dong ho = ghe dang di, cong them PHA neu do la nguoi choi.
         *
         * Bot chay MOT dong ho cho ca luot (rut + ha/ghep + bo la) nen khoa cua
         * no khong mang pha - `_step` chay lai giua luot thi khoa khong doi va
         * vanh dem tiep tu cho dang do. Nguoi choi thi doi pha la doi khoa, tuc
         * moi pha duoc cap mot ngan gio moi.
         */
        // 11/09: bot cung dong ho 12/20 s nhu nguoi choi (anh gop y), con luc
        // no DI thi `_botTurn` tu chon trong 2-5 s - vanh khong bao gio chay het.
        var key = st.turn + ':' + st.flags.phase;
        if (key !== this._clkKey) {
            this._clkKey = key;
            this._clockStart(st.turn, (st.flags.phase === 'PRE_DRAW')
                                      ? TonkDefs.USER_PRE_SEC : TonkDefs.USER_POST_SEC);
            if (st.turn !== 0) {
                // Tong thoi gian mot luot bot: BOT_TURN_MIN..MAX, chia cho cac nuoc.
                this._botT = TonkDefs.BOT_TURN_MIN + Math.random() *
                             (TonkDefs.BOT_TURN_MAX - TonkDefs.BOT_TURN_MIN);
            }
        }

        if (st.turn !== 0) {
            this.busy = true;
            this._syncInfo();
            this._botTurn();
            return;
        }

        this.busy = false;
        this._syncInfo();
    },

    _botTurn: function () {
        this._emoThink();
        var self = this;
        var seat = this.state.turn;
        var view = TonkAI.viewFor(this.state, seat);
        var moves = this.state.legalMoves(seat);
        if (!moves.length) { cc.log('TONK: ghe ' + seat + ' khong con nuoc di'); return; }

        var d = this.bots[seat].decide(view, moves);

        /*
         * Nhip nghi lay tu DONG HO chu khong tu `d.delayMs`.
         *
         * Vanh dem quanh ghe bot la mot loi hua: no chay het thi bot phai di.
         * Neu `delayMs` cua CardBot dai hon ngan gio con lai thi vanh tat truoc
         * ma ban van dung im - doc ra nhu game treo. Nen chia nguoc lai: nuoc
         * KET LUOT (bo la / drop) roi dung luc vanh khep, cac nuoc trong luot
         * (rut, ha, ghep) an vao cac moc som hon cua chinh ngan do.
         */
        // 11/09: khong an theo dong ho nua (dong ho bot gio dai bang nguoi choi);
        // luot bot keo dai `_botT` (2-5 s): rut o 40%, ha/ghep 25%, ket luot 45%.
        var rem = this._botT || 3.0;
        var f;
        if (d.move.t === 'DRAW_STOCK' || d.move.t === 'DRAW_DISCARD') f = 0.40;
        else if (d.move.t === 'SPREAD' || d.move.t === 'HIT')         f = 0.25;
        else                                                          f = 0.45;

        // scheduleOnce chu khong cc.delayTime tren mot node: neu nguoi choi thoat
        // giua luc bot dang nghi thi scheduler cua layer bi huy theo layer, con
        // action tren node da removeFromParent thi van co duong chay not callback.
        this.scheduleOnce(function () {
            self._apply(d.move, seat);
        }, Math.max(0.05, rem * f));
    },

    /**
     * Ap mot nuoc va chay hoat canh tuong ung, roi di tiep.
     *
     * Moi nuoc cua MOI ghe deu chui qua day, ke ca nuoc cua nguoi choi - nho vay
     * `bot.observe` chac chan duoc goi du cho TUNG bot (08-BOT-CHUNG §3: bo sot
     * mot su kien la bot dem bai lech, loi im lang, chi thay bot dot di).
     */
    _apply: function (move, seat) {
        var self = this, i;
        var st = this.state;
        var fromX = this.stockX, fromY = this.midY;

        this.busy = true;
        this._clearSel();

        // La bi lay khoi bai thai phai roi khoi hinh TRUOC khi state cap nhat, vi
        // sau do `upcard()` da la la khac.
        var takenSp = null;
        if (move.t === 'DRAW_DISCARD') {
            takenSp = this._discSp;
            this._discSp = null;
            fromX = this.discX;
        }

        // 20/09: chup khoa drop cua CA BON ghe truoc khi danh - chu
        // 'DROP LOCKED' gio bay o ghe nao vua bi khoa, khong rieng ghe minh.
        var lockB = [];
        for (i = 0; i < TonkDefs.PLAYERS_MAX; i++) lockB.push(st.dropLockLeft(i));
        // So la dang mang danh dau "vua ghep" TRUOC nuoc nay - xem cho dung
        // `_syncSpreads` o cuoi ham.
        var markN = st.hitMark ? st.hitMark.length : 0;
        var ev = st.apply(move);
        // 16/09: dong ho tat ngay khi khoa luot/pha da doi (xem TgKit._clockSync).
        this._clockSync(st.turn + ':' + st.flags.phase);
        // 17/09 (anh chot): ai DROP thi ten nguoi do dap ra giua ban truoc khi lat
        // bai, y nhu KNOCK ben Gin Rummy.
        if (ev && ev.type === 'drop') {
            this._tgSlam(seat, seat === 0 ? ' DROP' : ' DROPS');
            this._slamHold = true;
        }
        // 20/09 (anh chot): chu dap giua man CHI con o nuoc HA BO. Ghep mot
        // la la mot nuoc nho, xay ra lien tuc trong van - dap mot dong chu to
        // giua ban moi lan ghep thi no thanh ra cai man che chu khong phai cai
        // bao. Ghep la bao bang hai thu nho hon, ngay tai cho:
        //   - la vua ghep nam DO het mot luot cua chu bo (`state.hitMark`),
        //   - mot cham xanh cua CHU BO lat nguoc ve DO (`_syncDropDots`).
        if (ev && ev.type === 'spread' && st.dropLockLeft(seat) > lockB[seat]) {
            this._lockFly(seat);
        }
        // La vua ghep tu nhuom do qua `state.hitMark` (xem `_syncSpreads`) -
        // khong con cai hen gio nao o day nua.
        for (i = 1; i < this.nPlayers; i++) {
            if (this.bots[i]) this.bots[i].observe(TonkAI.viewFor(st, i), ev);
        }

        // Cac la VUA roi tay xuong ban + noi tung la dang nam, de `_syncSpreads`
        // cho chung BAY xuong khu bo chung thay vi hien ra san (#603/#606).
        var flyIds = null, srcMap = null;

        if (seat === 0) {
            if (takenSp) {
                // Tai dung chinh sprite tren bai lam la moi trong tay: tao sprite
                // moi roi xoa cai cu la nguoi choi thay la nhap nhay mot khung.
                this.map[ev.card] = takenSp;
                takenSp.setScale(TonkTable.S_HAND);
            }
            if (ev.type === 'discard') {
                var mine = this.map[ev.card];
                delete this.map[ev.card];
                if (this._discSp) this._discSp.removeFromParent(true);
                if (mine) {
                    this._ring(mine, false);
                    // 17/09 (anh soi: "la vut ra to hon cac la trong cot discard"):
                    // `_touchEnded` goi `sp.drop()` = mot `scaleTo` 0,08s ve co TAY
                    // (S_HAND 1,08) mang tag TAG_LIFT. Dat `sMid` xong ma khong giet
                    // hanh dong do thi 0,08s sau no keo la phong to lai.
                    mine.stopActionByTag(CardSprite.TAG_LIFT);
                    mine._lifted = false;
                    mine.setScale(this.sMid);
                    // 29/09 (anh soi "la bay ra bai bi duoi day nut"): bay o Z_FLY,
                    // cham bai moi ha ve z 2 (duoi la dang rut / dang ghep).
                    mine.setLocalZOrder(TonkTable.Z_FLY);
                    mine.moveTo(this.discX, this.midY, 0.20, function () { mine.setLocalZOrder(2); });
                    this._discSp = mine;
                }
            } else if (ev.type === 'spread' || ev.type === 'hit') {
                // La roi tay len ban: DO VI TRI TRUOC roi moi xoa sprite tay -
                // xoa xong la khong con biet la do vua nam o dau tren quat bai.
                var gone = (ev.type === 'hit') ? [ev.card] : ev.cards;
                flyIds = gone.slice();
                srcMap = {};
                for (i = 0; i < gone.length; i++) {
                    var g = this.map[gone[i]];
                    if (g) {
                        srcMap[gone[i]] = { x: g.getPositionX(), y: g.getPositionY(),
                                            s: g.getScale() };
                        g.removeFromParent(true);
                    }
                    delete this.map[gone[i]];
                }
            }
            this._syncHand(fromX, fromY);
        } else {
            if (ev.type === 'spread' || ev.type === 'hit') {
                // Bot ha bo: khong co sprite nao de do, lay tam ghe cua no lam
                // diem xuat phat va co la up (sOpp) lam co bat dau.
                var bp = this.seatPos[seat];
                flyIds = (ev.type === 'hit') ? [ev.card] : ev.cards.slice();
                srcMap = {};
                for (i = 0; i < flyIds.length; i++) {
                    srcMap[flyIds[i]] = { x: this.seatCardX[seat], y: bp.y, s: this.sOpp };
                }
            }
            var skipSeat = -1;
            if (move.t === 'DRAW_STOCK' && this._stockSp) {
                // Bot rut noc: mot la UP bay tu noc vao MOT CHO NGAU NHIEN trong
                // quat cua no, cac la ben canh dat ra (anh gop y 11/09). Khong
                // lat - nguoi choi khong duoc thay bot rut duoc gi.
                var rs = new CardSprite(-1, false);
                rs.setScale(this.sMid);
                rs.setPosition(this.stockX, this.midY);
                this.addChild(rs, TonkTable.Z_FLY);
                this._oppInsert(seat, rs);
                skipSeat = seat;
            }
            if (takenSp) {
                // Bot nhat la ngua: up lai ngay tren bai roi bay vao quat.
                takenSp.setLocalZOrder(TonkTable.Z_FLY);
                takenSp.flip(false);
                this._oppInsert(seat, takenSp);
                skipSeat = seat;
            }
            if (ev.type === 'discard') {
                // Bot bo la: dung mot la NGUA o ghe no roi tha xuong bai. Khong tai
                // dung sprite up vi phai LAT no giua duong moi ra duoc cam giac
                // "no vua ngua la gi cho minh".
                if (this._discSp) this._discSp.removeFromParent(true);
                var q = this.seatPos[seat];
                var ds = new CardSprite(ev.card, false);
                ds.setScale(this.sMid);
                ds.setPosition(this.seatCardX[seat], q.y);
                this.addChild(ds, 2);
                this._discSp = ds;
                ds.flip(true);
                ds.moveTo(this.discX, this.midY, 0.24);
            }
            this._syncOpp(skipSeat);
        }

        if (ev.type === 'spread' || ev.type === 'hit') {
            this._syncSpreads(flyIds, srcMap, this.W / 2, this.midY);
        } else if (st.hitMark && st.hitMark.length !== markN) {
            // 20/09 (anh: "la bai do mai ko chuyen trang"). DAY la cho hong -
            // khong phai o `hitMark`. `_syncSpreads` la ham DUY NHAT dung lai
            // khu bo, ma no chi duoc goi khi nuoc vua roi la ha bo / ghep la.
            // Danh dau do thi het han o cuoi luot cua CHU BO, ma luot do hau
            // het la mot nuoc BOC + BO LA thuong - khong roi vao hai loai tren,
            // nen khu bo khong duoc ve lai va cai sprite do cu nam nguyen do
            // den luot nao co nguoi ha bo. Nhin ra la "do mai".
            //
            // Khong the goi `_syncSpreads` vo dieu kien moi nuoc: no
            // `_clearSpreadNodes` roi dung lai tu dau, lam dut duong bay cua
            // dan la dang ha xuong. Nen chi ve lai dung luc mang danh dau DOI -
            // tuc dung cai luot ma la can tra ve mau that.
            this._syncSpreads();
        }
        this._syncPiles();

        // Nhip nghi giua hai nuoc: du de mat bam kip la vua bay, khong du de sot ruot.
        // Rieng nuoc ha bo phai cho het dan la bay xuong, khong thi nuoc ke tiep
        // goi `_syncSpreads` va `_clearSpreadNodes` cat ngang giua chung.
        var beat = TonkTable.BEAT;
        // Doi chu DROP dap xong roi moi lat bai (TgKit._tgSlam giu 0,75s + 0,57s vao ra).
        if (this._slamHold) { this._slamHold = false; beat = Math.max(beat, 1.35); }
        if (flyIds && flyIds.length) {
            beat = Math.max(beat, TonkTable.SPREAD_GAP * (flyIds.length - 1) +
                                  TonkTable.SPREAD_FLY + 0.06);
        }
        this.scheduleOnce(function () { self._step(); }, beat);
    },

    /* == cham ============================================================== */

    _initTouch: function () {
        var self = this;
        cc.eventManager.addListener(cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: false,
            onTouchBegan: function (t) { return self._touchBegan(t.getLocation()); },
            onTouchMoved: function (t) { self._touchMoved(t.getLocation()); },
            onTouchEnded: function (t) { self._touchEnded(t.getLocation()); },
            onTouchCancelled: function () { self._touchEnded(null); }
        }), this);
    },

    /** La bai trong tay nam duoi diem p, uu tien la ve SAU (nam tren). */
    _hitHand: function (p) {
        var w = CardSprite.W * TonkTable.S_HAND, h = TonkTable.HAND_H;
        for (var i = this.order.length - 1; i >= 0; i--) {
            var sp = this.map[this.order[i]];
            if (!sp) continue;
            var q = sp.getPosition();
            if (Math.abs(p.x - q.x) <= w / 2 && Math.abs(p.y - q.y) <= h / 2 + 10) {
                return this.order[i];
            }
        }
        return -1;
    },

    _inSlot: function (p, x) {
        return Math.abs(p.x - x) <= this.midW / 2 + 8 &&
               Math.abs(p.y - this.midY) <= this.midH / 2 + 8;
    },

    /** Chi so bo tren ban nhan duoc la `card` va dang o duoi diem p. -1 neu khong. */
    _spreadUnder: function (p, card) {
        var st = this.state;
        for (var i = 0; i < this.spNodes.length; i++) {
            var b = this.spNodes[i]._box;
            if (p.x < b.x || p.x > b.x + b.w || p.y < b.y || p.y > b.y + b.h) continue;
            if (card >= 0 && !TonkState.canHitSpread(st.spreads[i], card)) return -1;
            return i;
        }
        return -1;
    },

    /** Bat/tat o sang cua tung bo. Chi doi visible, KHONG ve lai DrawNode. */
    _hotSpread: function (idx) {
        for (var i = 0; i < this.spNodes.length; i++) {
            this.spNodes[i]._hot.setVisible(i === idx);
        }
    },

    _touchBegan: function (p) {
        if (this.state.isHandOver()) return false;
        var st = this.state;
        // Keo la tren tay duoc BAT KY LUC NAO (doi cho - anh gop y 11/09); rut,
        // bo, ghep thi van phai dung luot minh (`mine`) va dung pha.
        var mine = (st.turn === 0 && !this.busy);
        var phase = st.flags.phase;

        if (mine && phase === 'PRE_DRAW') {
            if (this._inSlot(p, this.discX) && st.upcard() >= 0) {
                this._play('DRAW_DISCARD');
                return true;
            }
            if (this._inSlot(p, this.stockX) && st.stock.length) {
                this._play('DRAW_STOCK');
                return true;
            }
        }

        // Dang chon mot la ma cham BAI THAI = bo la do. Day la cu chi tu nhien
        // nhat (chon la roi chi vao cho dat).
        if (mine && phase === 'POST_DRAW' && this.sel >= 0 && this._inSlot(p, this.discX)) {
            this._discard(this.sel);
            return true;
        }

        var c = this._hitHand(p);
        if (c < 0) return false;

        this._drag = { card: c, moved: false, p0: p };
        this.map[c].setLocalZOrder(CardSprite.Z_DRAG);
        this.map[c].lift();
        return true;
    },

    _touchMoved: function (p) {
        if (!this._drag) return;
        var d = this._drag;
        if (Math.abs(p.x - d.p0.x) > 6 || Math.abs(p.y - d.p0.y) > 6) d.moved = true;
        if (!d.moved) return;
        this.map[d.card].setPosition(p.x, p.y);
        // Bo nao nhan duoc la dang keo thi sang len (§4).
        this._hotSpread(this._spreadUnder(p, d.card));

        // Keo NGANG trong hang tay = doi cho (anh gop y 11/09): ngon tay sang o
        // cua la khac thi cac la con lai don ngay sang o trong, khong cho tha.
        if (Math.abs(p.y - this.handY) < TonkTable.HAND_H * 0.8) {
            var n = this.order.length, g = this._handGeom(n);
            if (!this._handOrder) this._handOrder = this.order.slice();
            var centers = [], q;
            for (q = 0; q < n; q++) centers.push(g.x0 + g.cw / 2 + q * g.step);
            if (this._reorderHand(d.card, p.x, centers)) this._syncHand();
        }
    },

    _touchEnded: function (p) {
        var d = this._drag;
        if (!d) return;
        this._drag = null;
        this._hotSpread(-1);

        var sp = this.map[d.card];
        if (!sp) return;
        sp.drop();

        var st = this.state;
        var canAct = (st.turn === 0 && !this.busy && st.flags.phase === 'POST_DRAW');

        if (d.moved) this._lastTap = null;
        if (d.moved && p && canAct) {
            var idx = this._spreadUnder(p, d.card);
            if (idx >= 0) { this._hitInto(d.card, idx); return; }
            // 02/10 (anh chot, kem cham dup): tha len MOT BO tren ban ma la khong
            // ghep vao duoc thi TRA LA VE TAY + bao ly do. Truoc day vung bo cua
            // bot nam tren `spreadY + 48` nen bi tinh la "tha len cao = bo la":
            // keo nham vao bo doi thu la mat luot. Khong qua `_hitInto`: cau
            // 'YOU MUST SPREAD FIRST' cua no sai o day (luat mac dinh HIT khong can
            // ha bo truoc - la nay chi la khong vua bo do).
            if (this._spreadUnder(p, -1) >= 0) {
                this._toast('THAT CARD DOES NOT HIT');
                this._clearSel();
                this._syncHand();
                return;
            }
            // Tha vao O NOC / BAI THAI, hoac cao hon khung ha bo = bo la. Duoi do
            // (hang nut, hang tay) la keo doi cho - tra la ve o cua no.
            if (this._inSlot(p, this.discX) || this._inSlot(p, this.stockX) ||
                p.y > this.spreadY + 48) { this._discard(d.card); return; }
        }

        if (!d.moved && canAct) {
            // 02/10 (anh chot): CHAM DUP - lan cham thu hai vao DUNG la nay trong
            // TgKit.DBL_TAP_MS thi lam luon (xem `_dblMove`), khong xoay vong chon.
            var now = Date.now(), last = this._lastTap;
            if (last && last.c === d.card && now - last.t <= TgKit.DBL_TAP_MS) {
                this._lastTap = null;
                if (this._dblTap(d.card)) return;
            } else {
                this._lastTap = { c: d.card, t: now };
            }
            // 15/09 (anh chot, nhu Tongits): la nam trong mot BO lien nhau thi
            // cham vao no la chon CA BO - ca bo dang len va chi con nuoc SPREAD.
            // Cham TIEP vao mot la cua bo dang chon: cac la kia ha xuong, la do
            // thanh la le (bo / ghep duoc). Cham lan nua dung la le do: HA XUONG.
            // 02/10 (anh chot, kem cham dup): xet "la le dang nhac" TRUOC "la cua
            // bo" - truoc day la cua bo xoay vong ca bo -> mot la -> ca bo, cham
            // mai khong ha duoc. Gio nhu Tongits: ca bo -> mot la -> ha xuong.
            var grp = this._grpOf ? this._grpOf[d.card] : null;
            if (this.selSet && this.selSet.indexOf(d.card) >= 0) {
                this.selSet = null;
                this.sel = d.card;
            } else if (this.sel === d.card) {
                // 17/09 (anh chot): cham lan hai thi HA XUONG, khong bo la nua.
                this.selSet = null;
                this.sel = -1;
            } else if (grp && grp.length >= 3) {
                this.selSet = grp.slice();
                this.sel = -1;
            } else {
                this.selSet = null;
                this.sel = d.card;
            }
        }
        this._syncHand();
    },

    /**
     * 02/10 (anh chot): nuoc CHAM DUP cua la `card` (khong lam gi, chi chon).
     * Tra nuoc trong legalMoves, { why } khi khong lam duoc, null khi khong phai
     * luc (ngoai luot / chua boc). Thu tu:
     *   - la nam trong mot BO lien nhau (cham dau nhac ca bo): SPREAD ca bo;
     *   - la le: HIT vao bo DOI THU - nguoi di ngay sau minh truoc (bi +1 luot
     *     khoa DROP) > HIT vao bo CUA MINH (minh +1 luot khoa) > DISCARD.
     */
    _dblMove: function (card) {
        var st = this.state;
        if (!st || st.turn !== 0 || this.busy || st.flags.phase !== 'POST_DRAW') return null;
        var mv = st.legalMoves(0), n = st.nPlayers, i, m;
        var num = function (a, b) { return a - b; };
        var grp = this._grpOf ? this._grpOf[card] : null;
        if (grp && grp.length >= 3) {
            var key = grp.slice().sort(num).join(',');
            for (i = 0; i < mv.length; i++) {
                if (mv[i].t === 'SPREAD' && mv[i].cards.slice().sort(num).join(',') === key) return mv[i];
            }
        }
        var best = null, bestK = 99;
        for (i = 0; i < mv.length; i++) {
            m = mv[i];
            if (m.t !== 'HIT' || m.c !== card) continue;
            var own = st.spreads[m.sp] ? st.spreads[m.sp].owner : 0;
            var k = (own === 0) ? n : own;       // ghe 1 di ngay sau minh (turn + 1)
            if (k < bestK) { bestK = k; best = m; }
        }
        if (best) return best;
        for (i = 0; i < mv.length; i++) if (mv[i].t === 'DISCARD' && mv[i].c === card) return mv[i];
        return { why: 'CANNOT DISCARD THE CARD YOU JUST DREW' };
    },

    _dblTap: function (card) {
        var m = this._dblMove(card);
        if (!m) return false;
        if (m.why) {
            this._toast(m.why);
            this._clearSel();
            this._syncHand();
            return true;
        }
        this._apply(m, 0);   // `_apply` tu bo chon
        return true;
    },

    _discard: function (card) {
        var mv = this.state.legalMoves(0), i;
        for (i = 0; i < mv.length; i++) {
            if (mv[i].t === 'DISCARD' && mv[i].c === card) { this._apply(mv[i], 0); return; }
        }
        // La vua nhat tu bai khong duoc bo lai ngay. Noi ra ly do, dung chi tra la
        // ve cho cu - nguoi choi se tuong game ket.
        this._toast('CANNOT DISCARD THE CARD YOU JUST DREW');
        this._clearSel();
        this._syncHand();
    },

    _hitInto: function (card, idx) {
        var mv = this.state.legalMoves(0), i;
        for (i = 0; i < mv.length; i++) {
            if (mv[i].t === 'HIT' && mv[i].c === card && mv[i].sp === idx) {
                this._apply(mv[i], 0);
                return;
            }
        }
        this._toast(this.state.hasSpread(0) ? 'THAT CARD DOES NOT HIT'
                                            : 'YOU MUST SPREAD FIRST');
        this._clearSel();
        this._syncHand();
    },

    _play: function (type) {
        var m = this._moveOf(type);
        if (m) { this._apply(m, 0); return true; }
        return false;
    },

    /* == bon nut =========================================================== */

    /**
     * DROP - co popup xac nhan ghi ro "Bi bat la mat gap doi" (§4).
     *
     * Nut toi van NUOT cham va van goi callback (xem TonkTable.button), nen cho
     * chan that phai nam o day.
     */
    _onDrop: function () {
        var self = this;
        if (this.busy) return;
        var m = this._moveOf('DROP');
        if (!m) {
            var st0 = this.state, blk = (st0.turn === 0) ? st0.dropBlock(0) : '';
            if (blk === 'FIRST') this._toast('NO DROP ON THE FIRST ROUND');
            else if (blk === 'LOCK') this._toast('DROP LOCKED ' + st0.dropLockLeft() + ' MORE TURNS');
            else this._toast(st0.rules.dropAnytime ? 'NOT YOUR TURN'
                             : ('NEED HAND <= ' + TonkDefs.DROP_TIGHT_MAX));
            return;
        }
        // 'PTS' chu khong 'POINTS': hop confirmBox chi rong 360 va tieu de co 27,
        // 'DROP WITH 25 POINTS?' 20 ky tu do ~356 - het sach le hai ben.
        this.confirmBox('DROP WITH ' + this.state.handPoints(0) + ' PTS?',
                        'IF CAUGHT YOU PAY DOUBLE', function () {
            // Anh chup TRUOC khi ap nuoc: nut HUY NUOC DROP o bang ket qua khoi
            // phuc chinh no. Xem ghi chu day du o `_snapshot`.
            self.snap = self._snapshot();
            self._apply(m, 0);
        });
    },

    _onSpread: function () {
        if (this.busy) return;
        var m = this._spreadMove();
        if (!m) { this._toast('NO SPREAD AVAILABLE'); return; }
        this._apply(m, 0);
    },

    _onHit: function () {
        if (this.busy) return;
        var m = this._hitMove();
        if (!m) {
            this._toast(this.state.hasSpread(0) ? 'NO CARD CAN HIT'
                                                : 'YOU MUST SPREAD FIRST');
            return;
        }
        this._apply(m, 0);
    },

    _onDiscardBtn: function () {
        if (this.busy) return;
        if (this.sel < 0) { this._toast('SELECT A CARD FIRST'); return; }
        this._discard(this.sel);
    },

    /**
     * "Xem bai mot bot 1 luot" - 1 lan moi TRAN (§5).
     *
     * Tieu vat pham truoc, het moi moi xem quang cao. Nguoc lai la ban mot thu
     * nguoi choi vua mua bang coin roi bat ho xem quang cao de dung no.
     */
    _onPeek: function () {
        var self = this;
        if (this.busy || this.peekLeft <= 0) return;
        if (CardProfile.useBooster('hint')) { this._doPeek(); return; }
        this._tgEdge('tonk_peek', function (ok) { if (ok) self._doPeek(); });
    },

    _doPeek: function () {
        var self = this;
        // Bot NANG DIEM NHAT thi khong xem duoc gi thu vi, bot NHE NHAT thi lo het
        // - chon bot dang co nhieu bo nhat, tuc la nguoi dang de doa nhat, va do
        // la thu nguoi choi that su muon biet.
        var st = this.state;
        var seat = 1, bestN = -1, i;
        for (i = 1; i < this.nPlayers; i++) {
            var n = st.spreadCount(i) * 10 + st.takes[i];
            if (n > bestN) { bestN = n; seat = i; }
        }

        this.peekLeft = 0;
        this._syncInfo();

        // 14/09: `_syncOpp` tu quat ca tay ngua ra khi oppShown[seat] bat.
        this.oppShown[seat] = true;
        this._syncOpp();
        this._toast('HAND OF ' + this.names[seat]);
        cc.log('TONK: xem bai ghe ' + seat);

        this.scheduleOnce(function () {
            self.oppShown[seat] = false;
            self._syncOpp();
        }, TonkTable.PEEK_SEC);
    },

    /* == huy nuoc drop ===================================================== */

    /**
     * Anh chup toan bo phan DOI DUOC cua TonkState.
     *
     * Cach duy nhat de lam duoc "huy nuoc drop vua roi" (§5) ma khong phai viet
     * ham undo trong tang luat: tang luat co undo la moi nuoc di deu phai nho
     * cach di nguoc, tuc la nhan doi so duong ma mot loi co the chui vao, cho mot
     * tinh nang chi dung mot lan moi tran.
     *
     * Chup TRUOC khi ap nuoc DROP, va chi khoi phuc duoc NGAY sau do (van vua ket
     * thuc, chua chia lai) nen khong co gi chay tiep tren trang thai cu.
     *
     * `spreads` va `history` phai chep SAU: chung la mang cua doi tuong, chep nong
     * la anh chup tro vao chinh doi tuong ma van dang sua.
     */
    _snapshot: function () {
        var st = this.state, i;
        var hands = [];
        for (i = 0; i < st.hands.length; i++) hands.push(st.hands[i].slice());
        return {
            hands: hands,
            spreads: JSON.parse(JSON.stringify(st.spreads)),
            stock: st.stock.slice(),
            discard: st.discard.slice(),
            gold: st.gold.slice(),
            coins0: st.coins0,
            wins: st.wins.slice(),
            played: st.played.slice(),
            takes: st.takes.slice(),
            takenFromDiscard: st.takenFromDiscard.slice(),
            history: JSON.parse(JSON.stringify(st.history)),
            phase: st.phase,
            turn: st.turn,
            turns: st.turns,
            dropLock: st.dropLock.slice(),
            spreadTurn: st._spreadTurn,
            dealer: st.dealer,
            handNo: st.handNo,
            drewFrom: st.drewFrom,
            drewCard: st.drewCard
        };
    },

    _restore: function (s) {
        var st = this.state, i;
        st.hands = [];
        for (i = 0; i < s.hands.length; i++) st.hands.push(s.hands[i].slice());
        st.spreads = JSON.parse(JSON.stringify(s.spreads));
        st.stock = s.stock.slice();
        st.discard = s.discard.slice();
        st.gold = s.gold.slice();
        st.coins0 = s.coins0 | 0;
        st.wins = s.wins.slice();
        st.played = s.played.slice();
        st.takes = s.takes.slice();
        st.takenFromDiscard = s.takenFromDiscard.slice();
        st.history = JSON.parse(JSON.stringify(s.history));
        st.phase = s.phase;
        st.turn = s.turn;
        st.turns = s.turns;
        st.dropLock = (s.dropLock || []).slice();
        st._spreadTurn = !!s.spreadTurn;
        st.dealer = s.dealer;
        st.handNo = s.handNo;
        st.drewFrom = s.drewFrom;
        st.drewCard = s.drewCard;
        st.result = null;
        st._syncFlags();
    },

    /* == ngua bai, tong ket ================================================ */

    /**
     * Ngua toan bo tay cua ca ban CUNG LUC roi chay so cong diem tung tay (§4).
     *
     * "Nguoi choi phai THAY minh thua vi sao" - mot bang diem nhay thang ra chi de
     * lai cam giac bi xu ep.
     */
    _reveal: function () {
        var self = this;
        var r = this.state.result;
        if (!r) return;

        cc.log('TONK: ket van ' + r.type + ' thang=' + r.winners.join(',') +
               ' drop=' + r.dropper + ' diem=' + r.points.join('/'));
        // 15/09 (anh soi): quet den `nPlayers` chu KHONG den `_seat.length`.
        // `_seat` luon co du 4 o; ban 2-3 nguoi thi o thua van nam o vi tri TOPS
        // (cx, Y(448)) va chi bi `show(false)` - ma bong bong emoji la node RIENG,
        // khong theo co do. Quet thua mot o la mot emoji bat ra giua mep tren man.
        for (var ei = 1; ei < this.nPlayers; ei++) this._emoBot(ei, r.winners.indexOf(ei) >= 0 ? 'win' : 'lose');

        var i;
        // 14/09: ngua ca tay bot qua oppShown + _syncOpp (quat rong, lat tung la).
        for (i = 1; i < this.nPlayers; i++) this.oppShown[i] = true;
        this._syncOpp();

        // Chay so: moi nhan bo dan tu 0 len diem that. Day la doi CHUOI cua mot
        // ccui.Text theo nhip, khong phai ve lai DrawNode - khong dinh luat cam.
        // Avatar toi di, con so SANG de ngay tren avatar (anh gop y 11/09):
        // thang vang, thua trang - ca hai deu noi tren nen toi.
        for (i = 0; i < this.nPlayers; i++) {
            var av = this._seat[i].avatar;
            av.setColor(cc.color(58, 60, 70));
            this._lbPts[i].setPosition(av.getPositionX(), av.getPositionY());
            this._lbPts[i].setVisible(true);
            this._lbPts[i].setString('0');
            this._lbPts[i].setColor(r.winners.indexOf(i) >= 0
                                    ? cc.color(255, 225, 80) : cc.color(255, 255, 255));
        }
        this._countUp(r.points, 0);

        this.scheduleOnce(function () { self._showResult(r); },
                          TonkTable.COUNT_SEC + 0.8);
    },

    /** An diem cuoi van va tra lai mau avatar. */
    _hidePts: function () {
        for (var i = 0; i < this._lbPts.length; i++) {
            this._lbPts[i].setVisible(false);
            this._seat[i].avatar.setColor(cc.color(255, 255, 255));
        }
    },

    /** Mot buoc cua hoat canh chay so. Tu goi lai minh cho toi khi day so. */
    _countUp: function (pts, k) {
        var self = this, i;
        var steps = TonkTable.COUNT_STEPS;
        var t = k / steps;
        for (i = 0; i < this.nPlayers; i++) {
            this._lbPts[i].setString('' + Math.round(pts[i] * t));
        }
        if (k >= steps) return;
        this.scheduleOnce(function () { self._countUp(pts, k + 1); },
                          TonkTable.COUNT_SEC / steps);
    },

    /**
     * Tra coin + ghi thanh tich, ROI moi dung bang.
     *
     * Tach hai viec ra vi bang co the phai dung LAI mot lan nua: nguoi choi bam
     * HUY NUOC DROP roi quang cao khong co hang thi phai tra bang ve. Goi lai ca
     * ham nay o duong do la cong coin lan hai va dem tran lan hai.
     */
    /**
     * Bai cua nguoi TONK cho bang chuc mung: xep DUNG nhu tren ban (`_orderHand`),
     * tach thanh tung nhom de bang to mau y het tay bai ngoai kia, va mot cau noi
     * ro VI SAO do la tonk.
     *
     * 17/09 (anh soi): ban cu nem ca tay vao mot nhom, khong xep, khong to mau, va
     * chi ghi "HIT TONK ON THE DEAL" - nhin khong hieu tai sao no thang.
     */
    _tonkShow: function (seat) {
        var st = this.state;
        var hand = this._orderHand((st.hands[seat] || []).slice());
        var gls = this._adjacentMelds(hand), gi = 0, i = 0;
        var groups = [], flags = [], mi = 0;
        while (i < hand.length) {
            if (gi < gls.length && gls[gi].i === i) {
                groups.push(hand.slice(i, i + gls[gi].len));
                flags.push(mi++);
                i += gls[gi].len;
                gi++;
                continue;
            }
            // Cac la LE lien nhau gom mot nhom, khong to mau.
            var j = i;
            while (j < hand.length && !(gi < gls.length && gls[gi].i === j)) j++;
            groups.push(hand.slice(i, j));
            flags.push(-1);
            i = j;
        }
        var pts = st.handPoints(seat);
        var why = (pts >= 49) ? ('DEALT ' + pts + ' POINTS - THE HIGHEST HAND!')
                              : ('DEALT ' + pts + ' POINTS - ' + st.rules.tonkLow + ' OR LESS WINS!');
        return { groups: groups, flags: flags, line: ' HIT TONK - ' + why };
    },

    /** Hai hang cua bang thong tin cot trai: STAKE, HAND x OF y (xem TgKit._tgInfoLeft). */
    _infoRows: function () {
        // 21/09 (anh chot): thu da biet hien NGAY khi vao ban, khong doi state -
        // muc cuoc la cua ban, so van la cua luat; chua co state thi la van 1.
        var st = this.state;
        var stake = st ? st.stake : this.stake;
        var hands = st ? st.matchHands : TonkDefs.MATCH_HANDS;
        var no = st ? st.handNo : 1;
        return [
            { k: 'STAKE', v: stake },
            { k: (no >= hands) ? 'LAST HAND' : 'HAND', v: no + ' OF ' + hands }
        ];
    },

    _showResult: function (r) {
        var st = this.state;

        // 16/09 (anh chot): TONK ngay luc chia bai la cu thang co ten rieng -
        // phô han mot bang 3 giay (xem `TgKit._tgSpecialWin`) roi moi chay tiep.
        // `_specHand` chan lam hai lan: `_showResult` co the bi goi lai (huy nuoc
        // DROP ma quang cao khong co hang).
        if (r.type === 'TONK' && this._specHand !== st.handNo) {
            this._specHand = st.handNo;
            var self0 = this, sw = r.winners[0];
            var tk = this._tonkShow(sw);
            this._tgSpecialWin({
                key: 'title_tonk', fallback: 'TONK',
                seat: sw, name: this.names[sw],
                line: tk.line,
                groups: tk.groups, meldFlags: tk.flags
            }, function () { self0._showResult(r); });
            return;
        }

        // Coin ra vao vi DUNG BANG cong tru cua van - khong qua mot kho chip
        // trung gian nao (mo hinh Tongits, anh chot 20/09).
        if (r.delta && r.delta[0]) { this._tgCoinDelta(r.delta[0]); this._tgGoldSync(); }

        var over = st.isMatchOver();
        var iWon = (r.winners.indexOf(0) >= 0);

        // Ngoai cong tru theo cuoc, coin chi thuong o hai moc: thang ca tran, va
        // thang bang tonk luc chia bai.
        var gain = 0;
        if (over) {
            // Thuong theo HANG gold cua tran (TgKit.MATCH_REWARD: nhat 120,
            // nhi 40 - 21/09 sua ghi chu cu "300 / 100" cho khop so that).
            var rank = this._matchRank(0);
            if (rank === 0) gain += TgKit.MATCH_REWARD.win;
            else if (rank === 1) gain += TgKit.MATCH_REWARD.second;
        }
        if (r.type === 'TONK' && iWon) gain += TonkDefs.COIN_TONK_BONUS;
        if (gain) { CardProfile.addCoins(gain); this.refreshCoins(); }

        if (over) {
            var s = CardProfile.stats('tonk');
            s.played = (s.played | 0) + 1;
            if (this._matchWinner() === 0) s.won = (s.won | 0) + 1;
            // 'Most coins' trong ho so = tran an dam nhat tu truoc den nay.
            if (st.gold[0] > (s.bestScore | 0)) s.bestScore = st.gold[0];
            CardProfile.touch();
            CardProfile.flush();
        }

        // Hieu ung VICTORY / DEFEAT (art atlas ket qua Tongits Go) roi moi bat bang.
        var self = this;
        var foe = 1, q;
        for (q = 2; q < this.nPlayers; q++) {
            if (st.gold[q] > st.gold[foe]) foe = q;
        }
        var askEasier = over && CardProfile.noteResult('tonk', this._matchWinner() === 0,
                            CardProfile.margin(st.gold[0], st.gold[foe]));
        this._endFx(iWon, function () {
            self._resultPanel(r, gain);
            // Hoi ha do kho sau 5 tran thua lien tiep - HOI, khong tu ha (08 §1).
            if (askEasier) self.scheduleOnce(function () { self._askEasier(); }, 0.6);
        });
    },


    /**
     * Bao cho van bai biet ghe 0 con bao nhieu coin THAT.
     *
     * Chi dung de CAT khoan phai tra. `gold` khong dinh gi den cho nay: tien den
     * tu ngoai ban (x2 qua video, thuong tran) lam day vi chu khong phai thu
     * kiem duoc tren chieu bai.
     */
    _tgGoldSync: function () {
        if (this.state) this.state.coins0 = CardProfile.coins();
    },

    // 20/09: hai ham nap chip qua video (`_canRebuy` / `_rebuyPanel`) da xoa.
    // Chung chet tu dot 12 (`_canRebuy` tra false ngay dong dau), va gio thi vo
    // nghia han: khong con "kho chip" de nap day lai, het coin la chan ngay o
    // cua vao van sau.

    _resultPanel: function (r, gain) {
        var self = this;
        var st = this.state;
        var over = st.isMatchOver();
        if (over) { this._matchOverBig(r, gain); return; }
        var lines = this._resultLines(r, over, gain);
        var n = this.nPlayers, i;

        // Chieu cao TINH THEO SO DONG, khong chot cung: so dong dao dong 3-6 tuy
        // van (dong "+n coin" chi co khi thang, dong tong ket chi co khi het tran).
        // Chot cung la van nao du dong la hai dong cuoi lot xuong duoi nut va bi
        // nut phu kin - dung loi da phai va o Gin Rummy.
        var canUndo = (r.type === 'CAUGHT' && r.dropper === 0 &&
                       this.undoLeft > 0 && this.snap && !over);
        // Hai so cuoi la KHOANG DUOI dong chu cuoi cung, khong phai chieu cao nut.
        // Ban cu de 130/80: dong cuoi roi vao tam 130, day chu xuong ~122, ma mep
        // tren nut duoi cung o dung 121 — cach nhau MOT don vi. Noi ra 148/96 de
        // con ~19-22 don vi tho, dung do sat nua (#559).
        //
        // 148 van du sau khi dao thu tu nut o #585: nut cao nhat gio la 'NEXT HAND'
        // (tam 100, cao 48 -> mep tren 124), dong chu cuoi o tam 148 nen day chu
        // xuong ~140 — con 16 don vi ho.
        // Van co coin thi noi them mot hang nut nua cho nut x2 COIN (16 khe + 42
        // nut). Noi bang chu nhet vao khe san co: khe hep nhat o day dung 16 don
        // vi, nhet nut cao 42 vao la de len dong chu cuoi — dung loi #559.
        var x2h = (gain | 0) > 0 ? 58 : 0;
        // Cao = tieu de 46 + ly do 24 + dau bang 20 + n hang x 34 + 2 dong tin
        // + (khoang duoi cho nut). Bang rong 480 cho bon cot doc thoang.
        var ph = 46 + 24 + 22 + 44 * n + 30 * lines.rows.length + (canUndo ? 176 : 116) + x2h;
        var panel = TonkTable.panel(this, 560, ph);

        var y = panel.h - 44;
        if (over) {
            // Het tran: bang chu VICTORY / DEFEAT cua Tongits Go de len mep tren
            // hop, thay cho dong tieu de chu.
            var banner = TonkUi.icon(lines.win ? 'win_text' : 'lose_text', 250, 70);
            banner.setPosition(panel.x + panel.w / 2, panel.y + panel.h + 8);
            panel.node.addChild(banner, 3);
        } else {
            var tt = TonkUi.text(lines.title, 28, {
                color: TonkTable.c(lines.win ? TonkDefs.C.win : TonkDefs.C.lose) });
            tt.setPosition(panel.x + panel.w / 2, panel.y + y);
            panel.node.addChild(tt, 2);
        }
        y -= 36;
        TonkTable.panelText(panel, lines.reason, 14, y, TonkDefs.C.ink2);
        y -= 26;

        // BANG: avatar + ten | PTS | +/- | GOLD ca tran. Hang ghe THANG nen vang.
        var px = panel.x, pw = panel.w;
        var cName = px + 70, cPts = px + pw - 230, cDelta = px + pw - 130, cChips = px + pw - 30;
        var hdr = function (sx, sy, ax, str) {
            var h = TonkUi.text(str, 12, { color: TonkTable.c(TonkDefs.C.ink2), ax: ax, font: TonkDefs.FONT });
            h.setPosition(sx, sy); panel.node.addChild(h, 2);
        };
        hdr(cName, panel.y + y, 0, 'PLAYER'); hdr(cPts, panel.y + y, 1, 'PTS');
        hdr(cDelta, panel.y + y, 1, 'WIN/LOSE'); hdr(cChips, panel.y + y, 1, 'COINS');
        y -= 28;
        for (i = 0; i < n; i++) {
            var won = r.winners.indexOf(i) >= 0;
            var ry = panel.y + y;
            var row = TonkUi.slice('plate', pw - 32, 40);
            row.setPosition(px + pw / 2, ry);
            panel.node.addChild(row, 1);
            if (won) {
                // Vien vang CHU NHAT (anh gop y 11/09: box_glow bo goc o cuoi, xau).
                // DrawNode ve MOT lan luc dung bang - khong ve lai moi khung.
                var fr = new cc.DrawNode();
                var hw = (pw - 32) / 2, hh = 20;
                fr.drawRect(cc.p(-hw, -hh), cc.p(hw, hh), cc.color(255, 214, 0, 40), 2, cc.color(255, 214, 0, 255));
                fr.setPosition(px + pw / 2, ry);
                panel.node.addChild(fr, 2);
            }
            var av = (i === 0) ? TonkUi.icon('avatar_me', 34, 34) : TonkUi.avatar(i, 34);
            av.setPosition(px + 40, ry);
            panel.node.addChild(av, 2);
            var col = won ? TonkDefs.C.gold : TonkDefs.C.ink;
            var cell = function (sx, ax, str, c, size) {
                var tx = TonkUi.text(str, size || 20, { color: TonkTable.c(c), ax: ax, font: TonkDefs.FONT });
                tx.setPosition(sx, ry); panel.node.addChild(tx, 2);
            };
            cell(cName, 0, this.names[i] + (r.dropper === i ? '  (drop)' : ''), col);
            cell(cPts, 1, '' + r.points[i], col);
            cell(cDelta, 1, (r.delta[i] >= 0 ? '+' : '') + r.delta[i],
                 r.delta[i] > 0 ? TonkDefs.C.win : (r.delta[i] < 0 ? TonkDefs.C.lose : col));
            cell(cChips, 1, TonkTable.gold(st.gold[i]), col);
            y -= 44;
        }
        y -= 12;
        for (i = 0; i < lines.rows.length; i++) {
            TonkTable.panelText(panel, lines.rows[i], 15, y, TonkDefs.C.ink2);
            y -= 30;
        }

        // Nut choi tiep nam TREN nut quang cao khi co ca hai. Ban cu nguoc lai:
        // 'HUY NUOC DROP' o 100, 'NEXT HAND' o 42 - nghia la thu nguoi choi doc
        // duoc dau tien, va thu nam ngay duoi ngon tay dang di tim "choi tiep",
        // lai la mot rewarded video khong nhan khong icon. Dung luc vua bi bat la
        // luc de bam nham nhat. Dao lai + gan huy hieu video + doi tong mau (#585).
        var label = over ? 'PLAY AGAIN' : 'NEXT HAND';
        var goNext = function () {
            panel.node.removeFromParent(true);
            self._afterResult(over);
        };
        var btn = TonkTable.button(this, label, 190, 48, goNext, panel.node);
        btn.setPosition(panel.x + panel.w / 2, panel.y + (canUndo ? 116 : 54));
        if (!over) {
            // Dem nguoc tren chinh nut (anh gop y 11/09): khong bam thi 5 s sau
            // tu sang van. Action treo tren node bang - bam nut nao dong bang la
            // dem nguoc chet theo, khong con goi `_afterResult` lan hai.
            var left = TonkDefs.RESULT_AUTO_SEC;
            var tick = function () {
                btn.setLabel(label + ' (' + left + ')');
                if (left <= 0) { goNext(); return; }
                left--;
                panel.node.runAction(cc.sequence(cc.delayTime(1.0), cc.callFunc(tick)));
            };
            tick();
        }

        if (canUndo) {
            // 290 chu khong phai 260: nhan nay 21 chu, dai nhat trong game.
            // Huy hieu ▶ het o x 34, chu rong ~236 diem, nen 260 se AM 10 diem —
            // chu dam thang vao huy hieu. O 290 con 256 diem cho nhan, du 10
            // diem le moi ben. Bang rong 440 nen 290 van con 75 diem le hai ben.
            var un = TonkTable.button(this, 'WATCH AD: CANCEL DROP', 290, 40, function () {
                panel.node.removeFromParent(true);
                self._onUndoDrop();
            }, panel.node, { ad: true, fill: TonkDefs.C.btnAd, edge: TonkDefs.C.btnAdEdge });
            un.setPosition(panel.x + panel.w / 2, panel.y + 48);
        }

        // x2 COIN nam TREN CUNG cua cum nut, khong xen giua. Ly do giong #585:
        // thu nam duoi ngon tay dang di tim "choi tiep" phai la nut choi tiep,
        // khong duoc la mot nut mo video. Tinh tu tam nut choi tiep: nua nut
        // (24) + khe (16) + nua nut x2 (21) = 61.
        //
        // Tonk la game an tien nhat trong sau game bai vi mot tran 10 van la 10
        // lan bang nay bat ra, trong khi Klondike ca van moi mot lan.
        if ((gain | 0) > 0) {
            self._tgDoubleUp(panel.node, {
                x: panel.x + panel.w / 2,
                y: panel.y + (canUndo ? 116 : 54) + 61,
                w: 200, h: 42, z: 3, font: this._uiFont,
                amount: gain, kind: 'tonk_x2',
                onDone: function () { self.refreshCoins(); }
            });
        }
    },

    /**
     * Hang cua ghe theo chip KIEM DUOC trong tran: 0 = nhat.
     * Hoa thi ghe nho hon dung tren - tru ghe 0, luon xep DUOI khi hoa: von cua
     * ghe 0 la vi that nen moi uu tien danh cho no deu la thien vi (xem
     * `_matchWinner`).
     */
    _matchRank: function (seat) {
        var g = this.state.gold, rank = 0, me = g[seat];
        for (var i = 0; i < this.nPlayers; i++) {
            if (i === seat) continue;
            if (g[i] > me || (g[i] === me && (seat === 0 || i < seat))) rank++;
        }
        return rank;
    },

    /**
     * Het tran: bang ket tran hoanh trang dung chung (TgKit._matchOverPanel),
     * x2 coin qua video neu co thuong.
     *
     * 01/10 (anh chot): khong co video thi nut x2 doi thanh NO VIDEO va bang O
     * LAI - bam lai duoc, PLAY AGAIN / LOBBY van con - y nhu nut x2 cua Pusoy.
     * Truoc do bang tu dong roi sang tran moi luon, mat co hoi x2.
     */
    _matchOverBig: function (r, gain) {
        var self = this, st = this.state;
        var won = this._matchWinner() === 0;
        var buttons = [];
        if ((gain | 0) > 0) {
            var busy = false;
            buttons.push({ label: 'x2 COINS', ad: true, stay: true, cb: function (btn, shut, alive) {
                if (busy) return;
                busy = true;
                btn.setLabel('LOADING');
                CardAds.reward('tonk_x2', function (ok) {
                    busy = false;
                    // Da bam PLAY AGAIN / LOBBY truoc khi video kip mo (hay ca ban
                    // da dong): xem xong thi tien van vao vi, nhung khong dung bang.
                    if (!alive()) {
                        if (!ok) return;
                        CardProfile.addCoins(gain);
                        CardProfile.flush();
                        var up = false;
                        try { up = !!self.getParent(); } catch (e) { up = false; }
                        if (up) { self.refreshCoins(); self._toast('+' + gain + ' COINS'); }
                        return;
                    }
                    if (!ok) { btn.setLabel('NO VIDEO'); return; }
                    shut();
                    CardProfile.addCoins(gain);
                    self.refreshCoins();
                    self._toast('+' + gain + ' COINS');
                    self._afterResult(true);
                });
            } });
        }
        buttons.push({ label: 'PLAY AGAIN', skin: 'orange', cb: function () { self._afterResult(true); } });
        buttons.push({ label: 'LOBBY', skin: 'blue', cb: function () { self.scene.backToLobby(); } });
        this._matchOverPanel({
            names: this.names, chips: st.gold.slice(0, this.nPlayers),
            won: won, gain: gain, fmt: TonkTable.gold,
            seat0LastOnTie: true,   // 02/10 #H: hoa thi ghe 0 xep duoi, khop `_matchRank` / `_matchWinner`
            sub: 'MOST COINS WON AFTER ' + st.matchHands + ' HANDS WINS', buttons: buttons
        });
    },

    /**
     * Ai THANG TRAN: ghe cong duoc nhieu GOLD nhat trong tran.
     *
     * 20/09 (anh soi): *"viec tinh ket qua theo nhieu chips win co la cong bang
     * ko khi start van toi mang 5k coin, trong khi bot chi mang 1k coin?"* -
     * Khong. Ban cu phat cho moi ghe mot "von chip": bot 1000, con ghe 0 thi lay
     * thang so coin trong vi. Hai ben khong cung mot thu, nen ai cam hon 1000
     * coin la thang tran NGAY TU LUC CHIA BAI DAU (mot tran 10 van cuoc 50, thua
     * sach cung chi mat ~1000). Keo theo ba chuyen sai:
     *   - `TgKit.MATCH_REWARD.win` thanh tien tang khong moi tran;
     *   - ti le thang trong ho so luon 100%;
     *   - `CardProfile.noteResult` nuoi `autoLevel`, nen may day len bot HARD
     *     du nguoi choi khong he thang van nao.
     * Va nguoc chieu: nguoi moi co 300-500 coin thi gan nhu khong bao gio thang
     * tran du choi gioi.
     *
     * Nen bo han "von chip" (anh chot: *"cong tru gold trong van theo muc
     * cuoc"*). `state.gold[i]` bat dau tu 0 va chi dich theo bang chi tra
     * `TonkDefs.PAY`, nen thu duoc so o day dung la thanh tich TRONG TRAN.
     *
     * HOA thi nguoi choi KHONG duoc tinh la thang: tra ve mot ghe khac 0. Uu
     * tien ghe 0 khi hoa chinh la mot bien the nho cua dung cai bat cong vua bo.
     */
    _matchWinner: function () {
        var g = this.state.gold, i, best = 0;
        for (i = 1; i < this.nPlayers; i++) if (g[i] > g[best]) best = i;
        if (best === 0) {
            for (i = 1; i < this.nPlayers; i++) if (g[i] === g[0]) return i;
        }
        return best;
    },

    _resultLines: function (r, over, gain) {
        var st = this.state;
        var out = { rows: [] };
        var iWon = (r.winners.indexOf(0) >= 0);
        var who = [], i;
        for (i = 0; i < r.winners.length; i++) who.push(this.names[r.winners[i]]);

        out.win = iWon;
        out.title =
            r.type === 'TONK'     ? (iWon ? 'TONK!' : 'TONKED') :
            r.type === 'GO_OUT'   ? (iWon ? 'WENT OUT!' : 'LOST - THEY WENT OUT') :
            r.type === 'DROP_WIN' ? (iWon ? 'DROP WINS!' : 'LOST - THEY DROPPED') :
            r.type === 'CAUGHT'   ? (r.dropper === 0 ? 'YOU ARE CAUGHT!' : 'CAUGHT!') :
                                    (iWon ? 'STOCK EMPTY - WIN' : 'STOCK EMPTY - LOSE');

        // Dong LY DO. #608: truoc day chi ba kieu co dong nay, con GO_OUT va
        // DROP_WIN thi bang nhay thang vao bang diem - nguoi choi thay minh thua
        // ma khong doc duoc o dau ra ly do. Nam kieu ket van deu phai co mot cau.
        // Bang rong 440, chu 16 -> 11,52 diem/ky tu -> TRAN 36 ky tu.
        // Ly do ket van (mot dong rieng, 14 diem); diem/chip tung nguoi da len BANG.
        out.reason =
            r.type === 'TONK'     ? (who.join(', ') + ' tonk on the deal - wins double') :
            r.type === 'CAUGHT'   ? (this.names[r.dropper] + ' dropped ' + r.points[r.dropper] + ' - caught, pays ' +
                                     TonkDefs.PAY.DROP + ' x stake to everyone') :
            r.type === 'DECK_OUT' ? 'Stock empty - lowest hand wins' :
            r.type === 'GO_OUT'   ? (who.join(', ') + ' went out - no cards left') :
            r.type === 'DROP_WIN' ? (this.names[r.dropper] + ' dropped ' + r.points[r.dropper] + ' - lowest hand') : '';
        out.rows.push('HAND ' + r.handNo + ' / ' + st.matchHands);

        if (over) {
            var w = this._matchWinner();
            out.title = (w === 0) ? 'YOU WIN!' : 'YOU LOSE';
            out.win = (w === 0);
            out.rows.push('Most won: ' + this.names[w] +
                          ' (' + TonkTable.gold(st.gold[w]) + ')');
        } else {
            // #608 "ko biet khi nao ket thuc": dem nguoc so van con lai, ngay tren
            // bang tong ket - cho ma nguoi choi chac chan dang nhin.
            var left = st.matchHands - r.handNo;
            out.rows.push(left === 1 ? '1 more hand - most coins won wins'
                                     : (left + ' hands left - most coins won wins'));
        }
        if (gain) out.rows.push('+' + gain + ' coins');
        return out;
    },

    /**
     * Huy nuoc drop vua roi (§5, rewarded, 1 lan/tran).
     *
     * Chi mo khi CHINH nguoi choi drop va BI BAT - do la khoanh khac dau nhat cua
     * Tonk va cung la luc mot phan thuong co gia tri that. Huy mot nuoc drop AN
     * thi vo nghia, huy nuoc cua nguoi khac thi la sua bai cua ho.
     */
    _onUndoDrop: function () {
        var self = this;
        this._tgEdge('tonk_undo', function (ok) {
            if (!ok) {
                // Bang ket qua da bi dong roi nen phai dung lai, khong thi man hinh
                // dung im khong co duong di tiep. Dung `_resultPanel` chu KHONG
                // `_showResult`: cai sau tra coin va dem tran mot lan nua.
                self._resultPanel(self.state.result, 0);
                return;
            }
            self.undoLeft = 0;
            // 03/10 (vong 7, table-run --rare bat duoc): HOAN khoan vua tra khi bi
            // bat. `_showResult` da tru vi bang `_tgCoinDelta(r.delta[0])` (coin
            // chay theo tung van tu 20/09), con `_restore` chi tra BAN (gold, tay
            // bai) ve truoc nuoc drop - truoc day huy drop xong vi van mat khoan bi
            // bat, choi het van lai tra them lan nua. Hoan im (khong toast) de dong
            // DROP CANCELLED khong bi de; bang vi goc tren phai tu cap nhat.
            var paid = (self.state.result && self.state.result.delta) ? (self.state.result.delta[0] | 0) : 0;
            self._restore(self.snap);
            self.snap = null;
            if (paid) { CardProfile.addCoins(-paid); self.refreshCoins(); }
            self._tgGoldSync();
            cc.log('TONK: huy nuoc drop, ve lai luot ' + self.state.turns + ', hoan ' + (-paid) + ' coin');
            self._toast('DROP CANCELLED');
            self._syncSeats();
            // Up lai bai bot: `_reveal` da bat `_shown` khi ngua bai cuoi van, ma
            // `_syncOpp` giu nguyen la nao co co do -> huy drop xong ca ba tay bot
            // van ngua suot phan con lai cua van, PEEK thanh vo nghia (soi
            // BlueStacks 11/09). Nuoc drop coi nhu chua xay ra thi bai cung vay.
            // 29/09 (anh soi "cancel drop van thay het bai bot"): `_reveal` bat
            // `oppShown[i]` (14/09) chu khong chi `_shown`; khong tat thi `_syncOpp`
            // ngay duoi day quat NGUA lai ca tay. Tat co truoc, roi moi up la.
            for (var q = 1; q < self.oppSp.length; q++) {
                self.oppShown[q] = false;
                for (var w = 0; w < self.oppSp[q].length; w++) {
                    self.oppSp[q][w]._shown = false;
                    self.oppSp[q][w].flip(false);
                }
            }
            self._syncOpp();
            self._syncHand();
            self._syncSpreads();
            self._syncPiles();
            self._hidePts();
            self._step();
        });
    },

    /**
     * Sau khi dong bang tong ket.
     *
     * Interstitial chieu o CU TAP, khong o luc van ket thuc (#441, #445, #446) -
     * luc vua thua ma quang cao nhay ra thi no bi doc la "game phat minh vi thua".
     * Va van tiep chi chieu SAU MOI 3 VAN va co san 90 giay (§5).
     */
    _afterResult: function (over) {
        var self = this;
        var now = Date.now();
        // Dot 12: khong du coin cho muc cuoc -> pha san, ve sanh.
        if (this._tgBroke(this.stake)) return;

        if (over) {
            this.lastAdMs = now;
            CardAds.onReplayTap(function () {
                self.seed = (Date.now() & 0x7fffffff) | 1;
                self._newMatch();
            });
            return;
        }

        var go = function () {
            self.snap = null;
            self._tgRigHook(self._tgDealMap());
            self.state.nextHand();
            self._startHand();
        };
        this._tgNextHand(go);
    },

    _askEasier: function () {
        var self = this;
        if (this.levelIdx <= 0) return;
        this.confirmBox('TRY EASIER LEVEL?', '5 LOSSES IN A ROW', function () {
            self.levelIdx--;
            CardProfile.setBotLevel('tonk', self.levelIdx);
            self.level = CardBot.levelName(self.levelIdx);
            self._toast('DIFFICULTY: ' + self.level);
        });
    },

    /**
     * Hop xac nhan hai nut (LEAVE GAME? / DROP?), vo Tongits Go. Cung cach
     * dung voi CardTable.confirmBox: hop nuot sach cham, YES do-cam ben trai,
     * NO xanh ben phai, cach nhau 44 (bo so #221 - ban dau bam nham YES).
     */
    confirmBox: function (title, sub, onYes, onNo, subCol) {
        // Popup chuan Tongits Go + nut Confirm/Cancel goc (anh gop y 11/09).
        // Chu ky trung `CardTable.confirmBox` / `TgKit.table.confirmBox` - ban
        // nay truoc day nuot ca `onNo` lan `subCol` (xem ghi chu o TgKit).
        return TonkUi.confirm(this, title, sub, onYes, onNo, subCol);
    },

    /* == vat =============================================================== */

    /**
     * Thoat tu do khi KHONG co van nao dang do.
     *
     * 20/09 (anh soi): truoc day `turns === 0` cung duoc tinh la tu do - tuc la
     * chia bai xong, nhin thay tay minh, chua cham gi thi thoat khong mat dong
     * nao. Do dung la cua cua meo "thay bai xau thi thoat, vao lai": chia xong
     * la da BIET, biet roi ma bo thi phai tra tien.
     */
    canLeaveFreely: function () {
        return !this.state || this.state.isHandOver() ||
               this.state.phase === 'MATCH_OVER';
    },

    /** Bo cuoc giua van Tonk = thua mot van thuong = dung muc cuoc. */
    _tgHandRisk: function () { return this.stake | 0; }
    // 29/09: `_toast` dung ban chung TgKit (co logic noi len tren bang popup); vi tri qua `toastY`.
})));

/* == hang so hinh hoc ===================================================== */

// Ba co la. Tay nguoi choi phai doc duoc mat bai nen to nhat; tay bot chi can
// dem duoc so la nen nho nhat.
//
// #605 "uu tien hien thi la bai to, nhat la cua user". S_HAND len 1,0 - tay
// nguoi choi ve DUNG CO GOC 72x101, khong thu nho ti nao. Cho nam duoc la vi
// bo cuc moi (#604) day ba ghe bot len dinh mat ban, tra lai ca dai duoi cho
// tay bai; nam la o buoc 78 chi chiem 390 diem tren khung rong 800.
TonkTable.S_HAND   = 1.08;     // 14/09: tay to hon, la chom len nhau
// 0,95 chu khong 0,84 (#607): bo thanh HUD tra lai 52 diem chieu cao, phan lon
// do vao dai giua. Noc/bai thai la thu nguoi choi cham vao moi luot nen no duoc
// uu tien - la 68,4 x 95,9 gan bang co goc.
TonkTable.S_MID    = 0.74;     // 14/09: bang Tongits (noc/bai giua ban)
TonkTable.S_OPP    = 0.50;     // 14/09: MOT la up tuong trung canh avatar (nhu Tongits)
// 0,70 chu khong 0,60 (#607). Khung bo tren ban cao len 88 (SPREAD_H) nen tran
// moi la (88-16)/101 = 0,713 - xem rang buoc o TonkTable.SPREAD_H.
TonkTable.S_SPREAD = 0.80;     // 14/09: bo cua minh mot hang to ngay tren hang nut (nhu Tongits)
TonkTable.S_ZONE   = 0.66;     // bo cua bot, canh la up cua no

TonkTable.HAND_H    = CardSprite.H * TonkTable.S_HAND;
TonkTable.HAND_STEP = CardSprite.W * TonkTable.S_HAND - 10;   // 14/09: chom 10
TonkTable.OPP_STEP  = CardSprite.W * TonkTable.S_OPP + 3;

TonkTable.MID_W = CardSprite.W * TonkTable.S_MID;
TonkTable.MID_H = CardSprite.H * TonkTable.S_MID;

// Khung BO TREN BAN. Cao vua mot hang la o co S_SPREAD cong le hai ben.
//
// 440 (#604): ba ghe bot khong con ngoi hai ben nua ma len dinh mat ban, nen
// dai giua khong con bi khung ghe kep hai dau. Long ni rong 456 (172..628),
// tru 8 diem le moi ben con 440 (180..620).
TonkTable.SPREAD_W = 440;

// 88 GHIM CUNG, khong tinh theo S_SPREAD.
//
// Truoc day day la `CardSprite.H * S_SPREAD + 26`, nen nang co la hạ len la keo
// ca hang nay cao theo, day len hang noc/bai thai va hang bang ten. Tach ra de
// nang S_SPREAD (#588) ma bo cuc cac hang khac dung y nguyen.
//
// RANG BUOC khi doi S_SPREAD: la phai nam trong khung con `box` cao
// SPREAD_H - 16, tuc `CardSprite.H * S_SPREAD <= 72` => S_SPREAD <= 0,713.
TonkTable.SPREAD_H = 80;       // 11/09: nhuong 8 diem cho dong goi y

// Moc bop cua #584 - GIU LAI NHUNG DA THANH VO NGHIA tu #601 (Tonk khong bat
// banner nua) nen topPad luon 0, he so bop luon 1 va Y(y) === y. De nguyen bien
// nay thay vi xoa vi ca `_layout` van goi Y(); xoa la phai sua chuc cho.
TonkTable.SQUEEZE_Y  = 120;

// 10 chu khong phai 12 (#605): la tay da to len co goc (H = 101) nen nua chieu
// cao la 50,5; tam tay o 62, nhac len 10 roi lift() phong 1,06 la dinh la cham
// 62 + 10 + 53,5 = 125,5 - con ho 20,5 diem duoi day khung bo o 146 (#607).
TonkTable.SEL_LIFT   = 10;
TonkTable.DROP_ABOVE = 62;      // tha cao hon tam tay bai ngan nay = bo la
TonkTable.BEAT       = 0.22;    // nghi giua hai nuoc
TonkTable.PEEK_SEC   = 3.0;
TonkTable.COUNT_SEC  = 0.8;     // thoi gian chay so cong diem cuoi van
TonkTable.COUNT_STEPS = 16;

/* -- hoat canh chia bai dau van (#606) ------------------------------------ */
// Chia tung la mot, ghe nay mot la roi sang ghe kia - dung "nhanh" nhu yeu cau:
// 20 la (4 nguoi x 5 la) x 0,055 = 1,1 giay la xong ca vong, cong 0,16 giay
// cho la cuoi bay not.
TonkTable.DEAL_GAP    = 0.07;   // cach nhau giua hai la lien tiep (11/09: cham hon cho muot)
TonkTable.DEAL_FLY    = 0.32;   // thoi gian mot la bay tu u bai toi tay (11/09)
TonkTable.DEAL_TAIL   = 0.20;   // nghi sau khi chia xong, truoc khi lat bai thai
TonkTable.FLY_DUR     = 0.20;   // bay mot la trong luc choi (rut/ha/danh)
// Ha bo xuong ban: cham hon FLY_DUR mot chut vi day la nuoc di DANG XEM - ca ba
// bot deu can kip doc bo vua ha; 0,05 giua hai la du de thay "tung la mot".
TonkTable.SPREAD_FLY  = 0.26;
TonkTable.SPREAD_GAP  = 0.05;

/* -- dong ho dem nguoc (#600) --------------------------------------------- */
TonkTable.CLOCK_BAR_H = 7;      // day thanh dem thang cua nguoi choi
TonkTable.CLOCK_RING  = 4;      // day thanh dem chay quanh khung ghe bot

/* == tien ich ve, dung chung voi TonkLobby ================================ */
/*
 * Nam ham duoi day trung y het GinTable.c/roundRect/button/panel/panelText.
 * Do la CO Y - xem ghi chu "VI SAO KHONG DUNG GinTable" o dau file: phan CDN cua
 * Tonk khong khai GinTable.js, va chung khong chua mot dong luat choi nao.
 */

/** GOLD cua mot ghe trong tran -> chuoi co dau. 21/09: dung chung `TgKit.gold`. */
TonkTable.gold = function (v) { return TgKit.gold(v); };

/** Mang [r,g,b] hoac [r,g,b,a] -> cc.color. Xem ghi chu dau TonkDefs.js. */
TonkTable.c = function (a) {
    return cc.color(a[0], a[1], a[2], (a[3] === undefined) ? 255 : a[3]);
};

/**
 * Chu nhat bo goc TO DAC, ve bang `drawPoly`.
 *
 * `drawSolidPoly` KHONG ton tai trong JSB: goi no nem loi cam trong ban release
 * va ca node bien mat (memory jsb-khong-co-drawsolidpoly, Two Cars mat xe).
 */
TonkTable.roundRect = function (dn, x, y, w, h, r, fill, edge) {
    var pts = [], i, a;
    var seg = 5;
    var cor = [[x + w - r, y + h - r, 0], [x + r, y + h - r, Math.PI / 2],
               [x + r, y + r, Math.PI], [x + w - r, y + r, Math.PI * 1.5]];
    for (i = 0; i < 4; i++) {
        for (a = 0; a <= seg; a++) {
            var th = cor[i][2] + (a / seg) * (Math.PI / 2);
            pts.push(cc.p(cor[i][0] + Math.cos(th) * r, cor[i][1] + Math.sin(th) * r));
        }
    }
    dn.drawPoly(pts, TonkTable.c(fill), edge ? 2 : 0, TonkTable.c(edge || fill));
};

/**
 * Huy hieu "xem video": man hinh sang + tam giac play mau nen nut.
 *
 * Ve bang `drawPoly` chu KHONG `drawSolidPoly` (memory jsb-khong-co-drawsolidpoly).
 * Ve VAO DrawNode cua nut, trong `redraw`, nen no doi mau theo trang thai bat/tat
 * cung mot luot - de rieng mot DrawNode thi nut tat ma huy hieu van sang.
 */
TonkTable.playBadge = function (dn, cx, cy, on) {
    var face = on ? TonkDefs.C.ink : TonkDefs.C.ink2;
    var back = on ? TonkDefs.C.btn : TonkDefs.C.btnOff;
    TonkTable.roundRect(dn, cx - 13, cy - 9, 26, 18, 4, face);
    dn.drawPoly([cc.p(cx - 4, cy + 6), cc.p(cx - 4, cy - 6), cc.p(cx + 7, cy)],
                TonkTable.c(back), 0, TonkTable.c(back));
};

/**
 * Nut chu nhat bo goc, tu ve.
 *
 * Hai tang node nhu CardTable._iconButton: tang ngoai do cu cham va KHONG bao gio
 * bi scale, tang trong moi co lai luc nhan. Gop mot tang thi luc tha tay phai quy
 * doi toa do tren node dang scale 0,93 va bam sat mep se truot.
 *
 * NUT TOI VAN GOI CALLBACK - co y, de game noi duoc ly do ("PHAI HA MOT BO TRUOC
 * DA") thay vi im lang. Nghia la MOI callback phai co `if (this.busy) return;`
 * cua rieng no.
 *
 * `parent` la chO treo nut, mac dinh la `layer`. Nut nam trong popup PHAI truyen
 * `panel.node` vao day chu khong duoc treo vao layer roi addChild lan hai: trong
 * ban debug `Node::addChild` co CCASSERT chan node da co cha, con trong ban
 * RELEASE assert bi cat - node se nam trong mang con cua CA HAI cha, ve hai lan
 * va giai phong mot lan. Doi mot cai co tham so re hon nhieu so voi mot cu
 * SIGSEGV luc dong popup.
 *
 * `style` (khong bat buoc): { fill, edge, ad }. `ad: true` ve them huy hieu
 * "xem video" ben trai va day chu sang phai 11 diem de chua no - moi nut goi
 * `CardAds.reward` PHAI bat co nay (luat #183), nguoi choi co quyen biet minh
 * dang bam vao mot quang cao truoc khi ngon tay ha xuong.
 */
TonkTable.button = function (layer, label, w, h, cb, parent, style) {
    style = style || {};
    // Nut quang cao mac dinh xanh duong + huy hieu; nut thuong vang. Nam nut
    // cua ban truyen skin rieng (cam/luc/tim/vang/xanh) o _build.
    if (!style.skin) style.skin = style.ad ? 'blue' : 'yellow';
    return TonkUi.tableButton(layer, label, w, h, cb, parent, style);
};

/** Hop giua man co nen mo nuot cham. Tra { node, x, y, w, h }. */
TonkTable.panel = function (layer, w, h) { return TonkUi.panel(layer, w, h); };

/** Mau ten co dinh theo GHE (1 trai, 2 tren, 3 phai); ghe 0 vang. */
TonkTable.SEAT_COL = [[255, 222, 60], [255, 150, 200], [120, 225, 255], [160, 255, 140]];
TonkTable.seatColor = function (i) {
    var c = TonkTable.SEAT_COL[i] || TonkTable.SEAT_COL[0];
    return cc.color(c[0], c[1], c[2]);
};

TonkTable.panelText = function (panel, s, size, dy, col) {
    var t = new ccui.Text(s, TonkDefs.FONT, size);
    t.setAnchorPoint(0.5, 0.5);
    t.setPosition(panel.x + panel.w / 2, panel.y + dy);
    t.setColor(TonkTable.c(col));
    panel.node.addChild(t, 2);
    return t;
};

/* Tang z cua la bai (anh gop y 11/09: la bay khong duoc bi nut de). Nut hang
 * ngang o 8, khung ha bo/bai thai o 2. */
TonkTable.Z_HAND = 30;   // tay bai: 30 + i
TonkTable.Z_FLY  = 40;   // la dang bay (rut, bo, ghep)
TonkTable.Z_TAG  = 60;   // nhan SET/RUN tren tay bai

/** Luat tom tat cho bang RULES trong menu. */
/** Luat co hinh (dot 12). */
(function () {
    var C = TgKit.card;   // C(suit 0=club 1=diamond 2=heart 3=spade, rank 0=A..12=K)
TonkTable.RULES_PAGES = [
        { title: 'SPREADS & TURN',
          head: [
            { h: '1. SPREADS' },
            { t: 'A spread is 3 or more cards laid face up on the table. Card points: A = 1, 2-10 face value, J Q K = 10.' }
          ],
          blocks: [
            [ { lab: 'SET', cards: [C(0, 8), C(1, 8), C(3, 8)], note: 'three or four of a rank' },
              { lab: 'RUN', cards: [C(2, 9), C(2, 10), C(2, 11)], note: 'three or more in a row, one suit' } ],
            [ { lab: 'HIT', cards: [C(3, 3), C(3, 4), C(3, 5), C(3, 6)],
                note: 'add a card onto any spread on the table - yours or theirs' },
              { t: 'Cards you spread stop counting against you.' } ]
          ],
          tail: [
            { h: '2. YOUR TURN' },
            { t: 'DRAW from the stock or take the discard, then SPREAD or HIT if you want, then DISCARD one card. Empty your hand and you win the hand at once.' }
          ] },

        { title: 'DROP & TONK',
          head: [
            { h: '3. DROP' },
            { t: 'Before drawing you may DROP - everyone reveals. The lowest total wins the stake from all. If anyone ties or beats you, you pay DOUBLE.' },
            { lab: 'DROP?', cards: [C(0, 0), C(1, 1), C(2, 2), C(3, 0), C(0, 3)],
              note: '1 + 2 + 3 + 1 + 4 = 11' },
            { t: 'No drop on the first round. Spreading a new set locks YOUR drop for 3 of your own turns. Hitting a card onto a spread adds 1 turn to the lock of whoever OWNS that spread - not yours. The 3 dots by your coins count your lock down.' }
          ],
          tail: [
            { h: '4. TONK' },
            { lab: 'TONK!', cards: [C(0, 12), C(1, 12), C(2, 11), C(3, 10), C(0, 8)],
              note: '10 + 10 + 10 + 10 + 9 = 49' },
            { t: '49 or 50 points right after the deal is an instant win - everyone pays double.' }
          ] },

        { title: 'COINS',
          head: [
            { t: 'You play with your own coins. Every hand pays in stakes - each loser pays, the winner takes the lot.' },
            { gap: 6 },
            { head: true, r: [ { x: 0, t: 'HAND ENDS WITH' }, { x: 300, t: 'EACH LOSER PAYS' } ] },
            { ind: 14, r: [ { x: 0, t: 'Tonk on the deal' },
                            { x: 300, t: TonkDefs.PAY.TONK + ' x stake' } ] },
            { ind: 14, r: [ { x: 0, t: 'Going out' },
                            { x: 300, t: TonkDefs.PAY.GO_OUT + ' x stake' } ] },
            { ind: 14, r: [ { x: 0, t: 'A good drop' },
                            { x: 300, t: TonkDefs.PAY.DROP + ' x stake from each player' } ] },
            { ind: 14, r: [ { x: 0, t: 'A caught drop' },
                            { x: 300, t: 'the dropper pays ' + TonkDefs.PAY.DROP + ' x stake to each player' } ] },
            { ind: 14, r: [ { x: 0, t: 'Stock runs out' },
                            { x: 300, t: TonkDefs.PAY.DECK_OUT + ' x stake' } ] },
            { gap: 10 },
            { t: 'A match is ' + TonkDefs.MATCH_HANDS + ' hands. Most coins won over the match takes ' +
                 TgKit.MATCH_REWARD.win + ' coins, second place ' + TgKit.MATCH_REWARD.second +
                 '. Out of coins? Daily support waits in the lobby.' }
          ] }
    ];
})();

TonkTable.RULES = [
    'GOAL: have the fewest points in hand when a hand ends.',
    '',
    'TURN: draw one card from the stock or the discard pile, then discard one.',
    'SPREAD: lay down 3+ of a kind or 3+ in a run of one suit.',
    'HIT: add a card from your hand to any spread on the table.',
    'DROP: before drawing, knock if you think you hold the lowest hand.',
    '  If someone has equal or fewer points, you pay double.',
    'TONK: 5 cards summing to 49 or 50 right after the deal wins at once.',
    '',
    'SCORING: every hand pays in stakes. Stock runs out - each loser pays',
    '  ' + TonkDefs.PAY.DECK_OUT + ' x stake; going out or tonk pays ' + TonkDefs.PAY.GO_OUT + ' x.',
    '  DROP is you against each other player: win and each pays you ' +
        TonkDefs.PAY.DROP + ' x stake,',
    '  get caught and you pay each of them ' + TonkDefs.PAY.DROP + ' x stake.',
    'MATCH: ' + TonkDefs.MATCH_HANDS + ' hands. Most coins won over the match takes ' +
        TgKit.MATCH_REWARD.win + ' coins, second place ' + TgKit.MATCH_REWARD.second + '.'
];
