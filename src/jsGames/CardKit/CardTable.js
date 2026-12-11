/**
 * CardKit — CardTable.js — lớp nền dùng chung cho mọi màn chơi bài.
 *
 * Tám game kế thừa lớp này để có sẵn: nền dạ, thanh HUD trên cùng, nút thoát có
 * hỏi lại, popup tạm dừng, và chỗ đặt banner đã trừ sẵn khoảng cao.
 *
 * ── KHÔNG dựng nền bằng ảnh ──────────────────────────────────────────────
 *
 * Nền bàn ở đây là hai DrawNode: một khối xanh dạ phủ kín, một quầng sáng elip
 * ở giữa. Vẽ MỘT LẦN lúc dựng màn rồi không đụng nữa. Lý do không dùng ảnh: một
 * tấm nền 500x800 là thêm ~180 KB vào phần CDN của MỖI game bài — tám game là
 * 1,4 MB cho một thứ hai hình chữ nhật vẽ được. Còn lý do không vẽ lại mỗi khung
 * thì đã ghi ở CardSprite.js (memory drawnode-ve-lai-moi-khung-lam-crash).
 *
 * ── THỨ TỰ Z, CHỐT MỘT LẦN CHO CẢ NHÓM ──────────────────────────────────
 *
 *      0      nền dạ
 *      1..99  bàn chơi (game tự chia)
 *      9000   chồng bài đang được kéo   (CardSprite.Z_DRAG)
 *      10000  HUD — luôn nằm trên lá bài đang bay
 *      20000  popup
 *
 * Lá bài kéo qua thanh điểm mà che mất điểm trông như lỗi vẽ; ngược lại popup bị
 * lá bài đè lên thì bấm không trúng nút.
 */

var CardTable = cc.Layer.extend({

    /**
     * @param opts {
     *   portrait:  true nếu game chạy khung dọc 500x800 (mặc định true)
     *   title:     chữ giữa thanh HUD
     *   font:      đường dẫn ttf, mặc định font_helve
     *   showCoins: có hiện ví coin trên HUD không (mặc định true)
     *   onExitGame:hàm gọi khi người chơi xác nhận rời ván
     * }
     */
    ctor: function (opts) {
        this._super();

        opts = opts || {};
        this._opts = opts;
        this.portrait = (opts.portrait === undefined) ? true : !!opts.portrait;

        // Popups.js dùng chung đọc đúng trường này để lấy font. Đặt trước khi
        // dựng bất cứ popup nào, không thì popup rơi về font mặc định và một
        // game bỗng có hai kiểu chữ.
        this._uiFont = opts.font || CardTable.FONT;

        this.W = cc.winSize.width;
        this.H = cc.winSize.height;
        // Vung an toan tren (chi iOS doc > 0, xem CardTable.safeTop) - doc truoc _buildFelt / _buildHud.
        this.ST = CardTable.safeTop();

        // Khoảng cao banner đã chiếm. Game đọc số này để đặt bàn chơi, KHÔNG
        // được vẽ đè lên (#473 — banner đè UI King Match).
        this.bannerPad = 0;

        CardAssets.preload();

        this._buildFelt();
        this._buildHud();
        this.initKeyBackListener();
    },

    /* ── nền ──────────────────────────────────────────────────────────── */

    _buildFelt: function () {
        // 19/09 (anh: "update 2 background nay cho Solitaire va TriPeaks, ca
        // lobby lan in game... o ingame thi cho them nen den toi de chim hon").
        //
        // Chi hai game bai DOC co anh nen (xem bang BG trong CardAssets); tam
        // game ngang tra ve null o day va di duong cu, khong doi mot diem nao.
        //
        // Man den 150/255 dat DE LEN anh: canh song bai nhieu mau va nhieu chi
        // tiet, de tran thi la bai trang nam tren no doc rat met - ma trong van
        // thi la bai moi la thu phai nhin. Ngoai sanh de nhat hon (xem
        // CardLobby._paintFelt) vi ngoai do khong co gi phai doc ky.
        var bg = CardAssets.bgSprite(this.W, this.H);
        if (bg) {
            this.addChild(bg, -2);
            // 19/09 (anh chot): "trong game de nen den mo thay vi nen xanh,
            // ko co hoa van tron".
            //
            // Ban truoc em phu bang MAU NI de cua hang ni con co tac dung. Soi
            // tren may thi ra mot man xanh la phu len mot canh vang cam - hai
            // sac danh nhau, ca hai cung nhat di. Den thi khong tranh voi mau
            // nao: anh giu nguyen sac cua no, chi toi di.
            //
            // Cai gia: hai game nay mua ni xong khong thay doi TRONG VAN nua
            // (ngoai sanh van doi, va cua hang van xem truoc duoc).
            //
            // 180 chu khong phai 150: soi tren may o 150 thi nua duoi man con
            // doc ro ban ghe va may danh bac, mat bi keo xuong do trong khi thu
            // phai nhin la bay cot bai o nua tren.
            var veil = new cc.LayerColor(cc.color(0, 0, 0, 180),
                                         this.W, this.H);
            this.addChild(veil, -1);
            this._bgImg = bg;
            this._bgVeil = veil;
        }

        var d = new cc.DrawNode();
        // Co anh nen thi KHONG to nen ni dac nua - to len la anh bien mat.
        if (!bg) {
            d.drawRect(cc.p(0, 0), cc.p(this.W, this.H),
                       CardTable.FELT, 0, CardTable.FELT);
        }

        // Quầng sáng giữa bàn: mười vòng elip lồng nhau, mỗi vòng nhạt dần một
        // chút. drawSolidPoly KHÔNG có trong JSB (memory jsb-khong-co-drawsolidpoly)
        // nên tô bằng drawPoly với màu nền, không phải bằng hàm "solid".
        //
        // 19/09 (anh: "ko co hoa van tron"): quang sang sinh ra de mot mat
        // phang MOT MAU do khong chet. Tren anh nen thi mat phang do khong con,
        // va mot vong elip xanh nhat noi len giua canh song bai doc ra cai vet
        // o kinh chu khong ra quang den.
        if (bg) {
            this.addChild(d, 0);
            this._felt = d;
            return;
        }

        var cx = this.W / 2, cy = this.H * 0.52;
        var rx = this.W * 0.62, ry = this.H * 0.40;
        for (var i = CardTable.GLOW_RINGS; i >= 1; i--) {
            var t = i / CardTable.GLOW_RINGS;
            var pts = [];
            for (var a = 0; a < 40; a++) {
                var th = a * Math.PI * 2 / 40;
                pts.push(cc.p(cx + Math.cos(th) * rx * t, cy + Math.sin(th) * ry * t));
            }
            var c = cc.color(CardTable.FELT_LIT.r, CardTable.FELT_LIT.g,
                             CardTable.FELT_LIT.b, Math.round(16 * (1 - t) + 4));
            d.drawPoly(pts, c, 0, c);
        }

        this.addChild(d, 0);
        this._felt = d;
    },

    /* ── HUD ──────────────────────────────────────────────────────────── */

    _buildHud: function () {
        var hud = new cc.Node();
        hud.setPosition(0, 0);
        this.addChild(hud, CardTable.Z_HUD);
        this._hud = hud;

        var barH = CardTable.HUD_H;
        var top = this.H;

        var bg = new cc.DrawNode();
        bg.drawRect(cc.p(0, top - barH), cc.p(this.W, top),
                    CardTable.HUD_BG, 0, CardTable.HUD_BG);
        // Co anh nen thi dai HUD dan them mot lop den: `HUD_BG` an theo mau ni
        // dang dung, ma ban da bo ni - de nguyen thi mot dai xanh la nam tren
        // cung trong khi ca man con lai la den xam (xem _buildFelt).
        if (this._bgImg) {
            var dk = cc.color(0, 0, 0, 150);
            bg.drawRect(cc.p(0, top - barH), cc.p(this.W, top), dk, 0, dk);
        }
        hud.addChild(bg);
        this._hudBg = bg;

        var midY = top - barH / 2;

        // Nút thoát bên trái. Ô chạm 56x56 chứ không phải bằng cỡ icon: nút này
        // nằm sát mép trên, đúng vùng ngón cái với tới kém nhất.
        //
        // Nhãn là chữ 'X' ASCII, KHÔNG phải '✕' (U+2715). font_helve.ttf của dự
        // án chỉ có 246 codepoint và không có ký tự đó; thiếu glyph thì font này
        // không vẽ ô tofu mà vẽ nguyên một đoạn thông báo "Font chữ UTM sử
        // dụng / Bảng mã UNICODE / …" nướng sẵn trong file — nút thoát thành một
        // khối chữ Việt bốn dòng. Cả nhóm bài chỉ dùng ASCII cho nhãn.
        this._btnExit = this._iconButton('X', 30, midY, function () {
            this.askLeave();
        }.bind(this));
        hud.addChild(this._btnExit);

        if (this._opts.title) {
            var t = new ccui.Text(this._opts.title, this._uiFont, CardTable.TITLE_SIZE);
            t.setAnchorPoint(0.5, 0.5);
            t.setPosition(this.W / 2, midY);
            t.setColor(cc.color(236, 240, 236));
            hud.addChild(t);
            this._lbTitle = t;
        }

        if (this._opts.showCoins !== false) {
            this._coinTag = CardAssets.coinTag(hud, this.W - 16, midY,
                                               CardTable.COIN_SIZE, 0, this._uiFont);
        }
    },

    /** Đồng bộ số coin trên HUD với ví. Gọi sau mọi lần cộng/trừ coin. */
    refreshCoins: function () {
        if (this._coinTag) this._coinTag.set(CardProfile.coins());
    },

    /**
     * Nút vuông tự vẽ, nhãn là một ký tự.
     *
     * Tách hai tầng như Popups.addButton: node ngoài đo cú chạm và KHÔNG bao giờ
     * bị scale, node trong mới co lại lúc nhấn. Gộp một tầng thì lúc thả tay phải
     * quy đổi toạ độ trên node đang scale 0.9, mép nút lúc thả không trùng mép
     * lúc bấm, bấm sát mép sẽ trượt.
     */
    _iconButton: function (glyph, x, y, cb) {
        var S = CardTable.BTN_HIT;
        var node = new cc.Node();
        node.setContentSize(S, S);
        node.setAnchorPoint(0.5, 0.5);
        node.setPosition(x, y);

        var visual = new cc.Node();
        visual.setPosition(S / 2, S / 2);
        node.addChild(visual);

        var t = new ccui.Text(glyph, this._uiFont, CardTable.BTN_SIZE);
        t.setAnchorPoint(0.5, 0.5);
        t.setPosition(0, 0);
        t.setColor(cc.color(236, 240, 236));
        visual.addChild(t);

        var rect = cc.rect(0, 0, S, S);
        cc.eventManager.addListener(cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (touch, event) {
                var tg = event.getCurrentTarget();
                if (!tg.isVisible()) return false;
                if (!cc.rectContainsPoint(rect, tg.convertToNodeSpace(touch.getLocation())))
                    return false;
                visual.setScale(0.88);
                return true;
            },
            onTouchEnded: function (touch, event) {
                var tg = event.getCurrentTarget();
                var inside = cc.rectContainsPoint(
                    rect, tg.convertToNodeSpace(touch.getLocation()));
                visual.setScale(1);
                if (inside && cb) cb();
            },
            onTouchCancelled: function () { visual.setScale(1); }
        }), node);

        return node;
    },

    /* ── thoát ván ────────────────────────────────────────────────────── */

    /**
     * Phím back cứng.
     *
     * onKeyRELEASED, không phải onKeyPressed. Bắt ở pressed là bắt hụt, bấm back
     * không có gì xảy ra (memory back-cung-chi-onkeyreleased, task #450).
     */
    initKeyBackListener: function () {
        var self = this;
        cc.eventManager.addListener(cc.EventListener.create({
            event: cc.EventListener.KEYBOARD,
            onKeyReleased: function (key, event) {
                if (key !== cc.KEY.back) return;
                // Nuốt phím, không cho listener của portal bật thêm hộp thứ hai.
                if (event && event.stopPropagation) event.stopPropagation();
                self.onBackKey();
            }
        }, this), this);
    },

    /**
     * Phím back cứng: đóng LỚP PHỦ TRÊN CÙNG trước (cửa hàng, menu, bảng luật,
     * hộp xác nhận = NO...), không còn lớp nào mới hỏi rời ván.
     *
     * 02/10 (anh chốt #3/#4, play test 01/10): trước đây back đi THẲNG vào
     * askLeave — menu đang mở thì hộp LEAVE bật đè lên menu, hộp LEAVE đang mở
     * thì bật thêm một hộp nữa (bấm back ba lần là ba hộp chồng nhau).
     */
    onBackKey: function () {
        // 02/10 (#F): back() - hop hoi "BUY X?" dang mo thi chi dong hop do.
        if (typeof CardShop !== 'undefined' && CardShop.isOpen()) { CardShop.back(); return; }
        if (CardTable.backTop(this)) return;
        // 02/10 (play test vong 2 #C): lop tam NAM TRONG ban, khong phai lop phu
        // z >= Z_POPUP nen backTop khong thay - vd cot RAISE cua Poker. Ban nao
        // co thi khai `_backLocal()`, tra true khi da dong duoc mot thu.
        if (this._backLocal && this._backLocal()) return;
        this.askLeave();
    },

    /**
     * Hỏi trước khi rời ván đang chơi dở.
     *
     * Ván bài đang dở là công sức vài phút, back nhầm một cái mất sạch. Ba game
     * casual đã phải vá đúng chỗ này (#233, #353, #417) — làm sẵn ở lớp nền để
     * năm game bài sau không phải vá lại.
     */
    askLeave: function () {
        if (this._leaving) return;

        // Cửa hàng skin đang mở thì back là ĐÓNG CỬA HÀNG, không phải rời ván.
        // CardShop vẽ đè lên bàn và nuốt mọi cú chạm, nhưng phím back cứng đi
        // thẳng vào listener của bàn — không chặn ở đây thì người chơi mở tủ đồ
        // rồi bấm back sẽ ăn ngay hộp "LEAVE GAME?" chẳng hiểu từ đâu ra.
        //
        // Kiểm tra bằng typeof: CardShop.js chỉ nằm trong danh sách file của
        // nhóm bài, còn CardTable có thể được nạp ở nơi khác.
        if (typeof CardShop !== 'undefined' && CardShop.isOpen()) {
            CardShop.back();   // 02/10 (#F): hop hoi "BUY X?" dang mo thi chi dong hop do
            return;
        }

        if (!this.canLeaveFreely()) {
            var self = this;
            this.confirmBox('LEAVE GAME?', this.leaveWarning(),
                            function () { self.doLeave(); }, null, this.leaveWarnCol());
            return;
        }
        this.doLeave();
    },

    /**
     * Hộp xác nhận hai nút, tự vẽ.
     *
     * KHÔNG dùng PopupConfirm của src/UI/Popups.js: nó được canh cho MENU app —
     * khung 1920 điểm, hộp 1000x520, chữ cỡ 60. Bàn bài chạy khung 500x800 hoặc
     * 800x500, nhét cái hộp ấy vào là nó phủ gần trọn màn và chữ to bằng nửa
     * chiều cao nút. Cỡ ở đây lấy đúng theo _showExitPopup (hộp 360x210, nút
     * 132x54, khe giữa hai nút 44) — bộ số đã qua tay ở #221, nới ra chính vì
     * bản đầu bấm nhầm YES.
     *
     * Vẽ một DrawNode duy nhất rồi thôi, không vẽ lại mỗi khung
     * (drawnode-ve-lai-moi-khung-lam-crash).
     */
    confirmBox: function (title, sub, onYes, onNo, subCol) {
        var W = this.W, H = this.H;
        var box = new cc.Node();
        this.addChild(box, CardTable.Z_POPUP);

        var scrim = new cc.DrawNode();
        scrim.drawRect(cc.p(0, 0), cc.p(W, H), cc.color(0, 0, 0, 170), 0,
                       cc.color(0, 0, 0, 170));
        box.addChild(scrim);

        var dw = Math.min(360, W - 40), dh = 210;
        var dx = (W - dw) / 2, dy = (H - dh) / 2;
        var btnW = Math.min(132, (dw - 88) / 2), btnH = 54, btnY = dy + 30;
        var yesX = W / 2 - btnW - 22, noX = W / 2 + 22;

        var dn = new cc.DrawNode();
        // 18/09: mau ruot hop lay tu theme (CardTable.PANEL da la getter theo
        // ni dang dung). Ghim cung xanh la thi tren ban tim NIGHTFALL ra mot
        // cai hop xanh la vien tim - doc nhu cua so cua app khac dan de len.
        var pc = CardTable.PANEL;
        CardTable.roundRect(dn, dx, dy, dw, dh, 12,
                            cc.color(pc.r, pc.g, pc.b, 255), CardTable.FELT_LIT);
        // Cặp màu hai nút lấy ĐÚNG bộ của Popups._showExitPopup (khoá `danger` /
        // `neutral`): đỏ 170,40,40 + xanh dương 40,90,170, mỗi nút một vòng viền
        // sáng 1.5. Bản đầu ở đây tự chọn đỏ nâu 176,58,46 và xanh xám 58,92,72
        // không viền — cùng một câu hỏi "LEAVE GAME?" mà bấm back ở sảnh ra hộp
        // đỏ-xanh viền sáng, bấm back trong ván ra hộp nâu-xám phẳng, đọc như hai
        // game khác nhau (#563). Sửa ở lớp nền nên cả sáu game bài đồng bộ.
        // 18/09 (anh chot): do + xanh DUONG la bo mau cua mot hop canh bao he
        // dieu hanh, khong phai cua bo game nay - ca bo giao dien bai chay tren
        // xanh la va cam. Doi sang xanh la (di tiep) + cam (dung lai): van la
        // hai mau doi nhau nen khong the bam nham, ma khong loi ra khoi bang
        // mau cua game.
        // 20/09 (anh, TriPeaks: "popup leave, btn yes doi sang theme tim cho
        // hop theme"). Xanh la van la mau mac dinh cua chin ban kia; ban nao
        // chay bang mau khac thi khai `_yesCol` / `_yesEdge`. Nut NO giu nguyen
        // cam - hai nut van la hai mau doi nhau nen khong the bam nham.
        var yc = this._yesCol || cc.color(38, 132, 74, 240);
        var ye = this._yesEdge || cc.color(120, 226, 160, 220);
        CardTable.roundRect(dn, yesX, btnY, btnW, btnH, 8, yc, ye);
        CardTable.roundRect(dn, noX, btnY, btnW, btnH, 8,
                            cc.color(198, 110, 28, 240), cc.color(255, 190, 110, 220));
        box.addChild(dn);

        var mk = function (s, size, x, y, col) {
            var t = new ccui.Text(s, this._uiFont, size);
            t.setAnchorPoint(0.5, 0.5);
            t.setPosition(x, y);
            t.setColor(col);
            box.addChild(t);
            return t;
        }.bind(this);

        mk(title, 27, W / 2, dy + dh - 52, cc.color(255, 214, 0));
        // 20/09 (anh: "nen dung text do mang tinh canh bao"). Dong phu mac
        // dinh la xam nhat - no chi giai thich. Khi no bao MAT TIEN thi no la
        // mot loi canh bao, va loi canh bao phai doc ra ngay truoc khi ngon
        // tay cham vao YES: do 255,120,120 - dung mau da dung cho
        // "OUT OF COINS" (TgKit._tgBroke), nen ca bo van noi mot giong.
        if (sub) mk(sub, 13, W / 2, dy + dh - 92, subCol || cc.color(190, 210, 196));
        mk('YES', 24, yesX + btnW / 2, btnY + btnH / 2, cc.color(255, 255, 255));
        mk('NO', 24, noX + btnW / 2, btnY + btnH / 2, cc.color(255, 255, 255));

        var hit = function (p, x) {
            return p.x >= x && p.x <= x + btnW && p.y >= btnY && p.y <= btnY + btnH;
        };
        // swallowTouches: hộp phải nuốt sạch chạm, nếu không ngón tay lỡ chạm
        // xuyên qua nền mờ là đi luôn một nước bài dưới hộp.
        cc.eventManager.addListener(cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (touch) {
                var p = touch.getLocation();
                if (hit(p, yesX)) { box.removeFromParent(true); if (onYes) onYes(); }
                else if (hit(p, noX)) { box.removeFromParent(true); if (onNo) onNo(); }
                return true;
            }
        }), box);

        // 02/10: phím back cứng = bấm NO (CardTable.backTop). Thiếu dòng này
        // thì back lúc hộp đang mở đi thẳng vào askLeave và bật thêm một hộp.
        box._onBack = function () { box.removeFromParent(true); if (onNo) onNo(); };
        return box;
    },

    /** Game ghi đè: true khi chưa đi nước nào, thoát không mất gì. */
    canLeaveFreely: function () { return false; },

    /**
     * Dong chu trong hop "LEAVE GAME?".
     *
     * 20/09 (anh soi): "user thoat ban giua chung ko bi phat: toi vao choi, thay
     * bai xau, thoat luon va vao lai, k he mat tien, cu lam vay den khi co bai
     * dep". Tu nhip nay roi ban giua van la BO CUOC va phai tra gia - nen loi
     * canh bao phai noi ro cai gia do, bang con so that, khong phai mot cau
     * chung chung. Nguoi choi phai biet minh dang bam vao cai gi.
     *
     * Game bai ngang khai bao gia qua `_tgHandRisk` (TgKit); game khong co no
     * (Klondike, TriPeaks - khong cuoc coin) giu nguyen cau cu.
     */
    leaveWarning: function () {
        var risk = this._tgHandRisk ? (this._tgHandRisk() | 0) : 0;
        if (risk > 0) {
            var pay = Math.min(risk, CardProfile.coins());
            // 20/09 (anh chot): "LOST" chu khong phai "FORFEIT" - cung mot dong tu
            // voi cau cu ('YOUR PROGRESS WILL BE LOST') nen hai truong hop doc nhu
            // mot cau chuyen, va LOST la tu ai cung hieu.
            if (pay > 0) return pay + ' COINS WILL BE LOST';
        }
        return 'YOUR PROGRESS WILL BE LOST';
    },

    /**
     * Mau cua dong canh bao - hoac `null` de hop tu chon mau mac dinh cua no.
     *
     * 20/09 (anh: "text 'your progress will be lost' gio mau nhin mo qua, doi
     * lai mau xanh nhu cu"). Em tung tra ve xam 190,210,196 cho truong hop
     * thuong - do la mau cua hop CardTable nen ni TOI, dem sang than TRANG cua
     * vo Tongits Go thi doc nhu chu bi mo.
     *
     * Nen: khong canh bao thi tra `null`, va MOI hop tu dung mau mac dinh cua
     * chinh no (TonkUi.confirm: xanh 70,90,125; CardTable.confirmBox: xam
     * 190,210,196). Chi khi that su mat tien moi ep mau - luc do do la thong
     * tin, khong phai trang tri.
     */
    leaveWarnCol: function () {
        var risk = this._tgHandRisk ? (this._tgHandRisk() | 0) : 0;
        // `WARN_COL` = mau do cua tung vo hop. Vo Tongits Go co than TRANG nen
        // no khai do dam (TgKit.table.WARN_COL); hop tu ve cua CardTable nen ni
        // toi nen dung do nhat.
        if (risk > 0 && CardProfile.coins() > 0) return this.WARN_COL || cc.color(255, 120, 120);
        return null;
    },

    doLeave: function () {
        if (this._leaving) return;
        this._leaving = true;
        // Tru tien BO CUOC truoc khi flush: doi ban tay dang danh do la thua
        // ban tay do. Khong co `_tgForfeit` (game khong cuoc coin) thi khong
        // co gi xay ra.
        if (this._tgForfeit) this._tgForfeit();
        CardProfile.flush();
        if (this._opts.onExitGame) this._opts.onExitGame();
    },

    /* ── banner ───────────────────────────────────────────────────────── */

    /**
     * Bật banner cho màn chơi. Gọi trong onEnter, KHÔNG gọi ở sảnh (#333, #334).
     *
     * onHeight trả về chiều cao thật của banner sau khi SDK trả hàng — chiều cao
     * đó không biết trước, nên bàn chơi phải bố trí lại chứ không thể tính sẵn.
     */
    attachBanner: function (placement) {
        var self = this;
        CardAds.attachBanner(this, placement, function (h) {
            self.bannerPad = h || 0;
            self.onBannerHeight(self.bannerPad);
        }, this.portrait);
    },

    /** Game ghi đè để dời bàn chơi tránh banner. Mặc định không làm gì. */
    onBannerHeight: function (h) { },

    detachBanner: function () { CardAds.detachBanner(this); },

    /* ── vòng đời ─────────────────────────────────────────────────────── */

    onExit: function () {
        // Ghi ví cưỡng bức. Thiếu dòng này là thoát app đúng lúc mất coin vừa
        // kiếm — xem đầu CardProfile.js.
        CardProfile.flush();
        this._super();
    }
});

CardTable.FONT = 'res/fonts/font_helve.ttf';

// Xanh dạ. Tối hơn nỉ bàn bạc thật một chút vì màn điện thoại ngoài nắng làm
// mọi thứ sáng lên, và lá bài trắng phải bật hẳn khỏi nền.
CardTable.FELT     = cc.color(21, 68, 48, 255);
CardTable.FELT_LIT = cc.color(74, 156, 112, 255);
CardTable.GLOW_RINGS = 10;

CardTable.HUD_BG = cc.color(12, 38, 27, 235);
CardTable.HUD_H  = 52;

CardTable.TITLE_SIZE = 22;
CardTable.COIN_SIZE  = 22;
CardTable.BTN_SIZE   = 26;
CardTable.BTN_HIT    = 56;

CardTable.Z_HUD   = 10000;
CardTable.Z_POPUP = 20000;

/**
 * 08/12/2026 (iOS, anh: "nen van full, chi day UI xuong"): vung an toan TREN (Dynamic Island / tai tho) theo diem
 * thiet ke cc.winSize. Chi iOS DOC tra > 0 (GameUtils.safeTopDesign cua portal moi); Android, portal cu chua co ham,
 * va khung NGANG (8 game ban ngang - tai tho nam canh trai / phai) deu tra 0 -> bo cuc y nguyen tung diem.
 * Ban / sanh / ban do luu vao `this.ST`; giao dien bam DINH do tu `H - ST`, nen phu kin man van do tu `H`.
 */
CardTable.safeTop = function () {
    if (typeof GameUtils === 'undefined' || !GameUtils.safeTopDesign) return 0;
    if (cc.winSize.width >= cc.winSize.height) return 0;
    var v = 0;
    try { v = +GameUtils.safeTopDesign(); } catch (e) { v = 0; }
    return (v > 0) ? Math.round(v) : 0;
};

/**
 * Phím back cứng: đóng lớp phủ TRÊN CÙNG có `_onBack` (con trực tiếp của
 * `layer`, z >= Z_POPUP, đang hiện). Trả true nếu đã đóng một lớp — người gọi
 * dừng lại, không hỏi rời ván / rời game nữa.
 *
 * Lớp phủ tự khai `_onBack` lúc dựng: hộp xác nhận (= NO / Cancel), menu bàn,
 * bảng luật, emoji, popup sảnh, bảng phủ CardTable.sheet... Bảng KẾT VÁN và
 * bảng bắt buộc chọn (NO MOVES LEFT, bảng cược Spades, FIGHT) KHÔNG khai: back
 * rơi xuống askLeave / hộp rời game như cũ — và hộp đó có `_onBack`, nên back
 * thêm lần nữa là đóng nó chứ không chồng hộp thứ hai (02/10, anh chốt #3/#4).
 */
CardTable.backTop = function (layer) {
    var ch = layer.getChildren(), top = null, tz = 0, i;
    for (i = 0; i < ch.length; i++) {
        var c = ch[i], z = c.getLocalZOrder();
        if (typeof c._onBack !== 'function' || z < CardTable.Z_POPUP || !c.isVisible()) continue;
        // Cùng z thì con thêm SAU nằm trên (thứ tự mảng = thứ tự thêm).
        if (!top || z >= tz) { top = c; tz = z; }
    }
    if (!top) return false;
    top._onBack();
    return true;
};

/**
 * Huy hiệu "xem video": khung màn hình sáng + tam giác play màu nền nút.
 *
 * Luật #183: mọi nút gọi `CardAds.reward` phải mang huy hiệu này. Người chơi có
 * quyền biết ngón tay mình đang hạ xuống một quảng cáo, chứ không phải bấm một
 * nút bình thường rồi bị video đập vào mặt.
 *
 * Ở đây chứ không phải trong từng game: Tonk làm bản đầu (TonkTable.playBadge),
 * rồi Gin/Spades/TriPeaks mỗi con một nút rewarded không huy hiệu vì mỗi con có
 * hàm dựng nút riêng. Đưa lên lớp nền để cả sáu game bài dùng đúng một hình.
 *
 * Vẽ VÀO DrawNode của chính nút, trong hàm `redraw` của nút, để nút tắt thì huy
 * hiệu cũng xám theo cùng một lượt — để riêng một DrawNode thì nút mờ mà huy
 * hiệu vẫn sáng. Dùng `drawPoly` chứ KHÔNG `drawSolidPoly`: JSB không có hàm ấy,
 * bản release ném lỗi câm (memory jsb-khong-co-drawsolidpoly).
 *
 * `bw` là bề ngang huy hiệu (mặc định 26). Nút dẹt như pill HINT/AUTO của
 * TriPeaks chỉ rộng 62 điểm nên phải truyền cỡ nhỏ hơn.
 */
CardTable.playBadge = function (dn, cx, cy, faceCol, backCol, bw) {
    bw = bw || 26;
    var bh = Math.round(bw * 0.69), r = Math.max(2, Math.round(bw * 0.15));
    CardTable.roundRect(dn, cx - bw / 2, cy - bh / 2, bw, bh, r, faceCol);
    var tw = bw * 0.42, th = bh * 0.67;
    dn.drawPoly([cc.p(cx - tw / 2, cy + th / 2), cc.p(cx - tw / 2, cy - th / 2),
                 cc.p(cx + tw / 2, cy)], backCol, 0, backCol);
};

/** Chữ nhật bo góc bằng drawPoly (drawSolidPoly không có trong JSB). */
CardTable.roundRect = function (dn, x, y, w, h, r, fill, edge, ew) {
    var pts = [], i, a, seg = 5;
    var cor = [[x + w - r, y + h - r, 0], [x + r, y + h - r, Math.PI / 2],
               [x + r, y + r, Math.PI], [x + w - r, y + r, Math.PI * 1.5]];
    for (i = 0; i < 4; i++) {
        for (a = 0; a <= seg; a++) {
            var th = cor[i][2] + (a / seg) * (Math.PI / 2);
            pts.push(cc.p(cor[i][0] + Math.cos(th) * r, cor[i][1] + Math.sin(th) * r));
        }
    }
    // `ew` (18/09): be day net vien. Mac dinh 2 nhu cu. Bang SETUP goi voi 1
    // - o do net 2 quanh MOI nut doc thanh mot cai luoi, con net 1 chi quanh
    // dung nut dang chon thi doc ra "cai nay dang bat".
    dn.drawPoly(pts, fill, edge ? ((ew === undefined) ? 2 : ew) : 0, edge || fill);
};

/**
 * Chấm tròn đặc. KHÔNG dùng cc.DrawNode.drawDot: `drawCircle` chỉ vẽ viền và
 * nhận BẢY tham số (memory drawcircle-bay-tham-so), còn drawDot thì cùng họ với
 * drawSolidPoly — thứ JSB không có và ném lỗi câm trong bản release. Một
 * roundRect bo tròn hết cỡ là hình tròn, đi qua đúng drawPoly đã dùng khắp nơi.
 */
CardTable.dot = function (dn, cx, cy, r, col) {
    CardTable.roundRect(dn, cx - r, cy - r, r * 2, r * 2, r, col);
};

/* ── bảng màu nút dùng chung ──────────────────────────────────────────────
 *
 * Sáu game bài từng có sáu bộ màu nút riêng, vì mỗi con tự viết hàm dựng nút
 * (KlondikeBoard.button, GinTable.button, SpadesTable.button, HeartsTable.button,
 * TonkTable.button — năm bản của cùng một thứ). Cùng một nút PLAY mà Klondike
 * xanh lá, Tonk xanh đậm hơn, Gin viền dày hơn: đọc như năm app khác nhau. Bộ
 * dưới đây lấy đúng KlondikeDefs.C — bộ đã qua tay nhiều lần nhất.
 *
 * FELT/FELT_LIT/HUD_BG ở trên bị CardSkins.js thay bằng getter, nên đọc chúng
 * lúc VẼ (trong redraw) chứ đừng chép ra biến lúc nạp file: chép sớm là mua nỉ
 * mới xong màn hình vẫn màu cũ.
 */
CardTable.BTN          = cc.color( 40, 120,  78, 240);
CardTable.BTN_EDGE     = cc.color(120, 226, 160, 220);
CardTable.BTN_OFF      = cc.color( 44,  58,  50, 220);
CardTable.BTN_OFF_EDGE = cc.color( 92, 108,  98, 160);
CardTable.BTN_HOT      = cc.color(190, 132,  36, 245);
CardTable.BTN_HOT_EDGE = cc.color(255, 208, 110, 220);

CardTable.INK     = cc.color(236, 240, 236, 255);
CardTable.INK_DIM = cc.color(150, 176, 158, 255);
CardTable.GOLD    = cc.color(255, 214,   0, 255);
CardTable.PANEL   = cc.color( 16,  30,  24, 246);
CardTable.RED_DOT = cc.color(226,  64,  64, 255);

// Nút mang huy hiệu quảng cáo dời nhãn sang phải đúng chừng này để chừa chỗ cho
// huy hiệu bên trái (#183/#593). Nhãn vừa nút khi labelW <= w - 34.
CardTable.AD_SHIFT = 17;

/**
 * Nút vẽ tay dùng chung.
 *
 * Nút KHÔNG tự bắt chạm. Nó trả về hình chữ nhật và người gọi tự dò — cả sảnh
 * lẫn mọi bảng phủ trong nhóm bài chỉ có ĐÚNG MỘT listener, vì mười listener
 * chồng nhau thì thứ tự nuốt chạm phụ thuộc thứ tự đăng ký, thứ không nhìn thấy
 * được lúc đọc code và đã đẻ ra cả một lớp lỗi "bấm nút này ăn nút kia".
 *
 * Ba node con nằm trong `holder` đặt tại TÂM nút, `inner` bù ngược lại: cc.Node
 * phóng quanh vị trí của chính nó, nên muốn nút nảy khi bấm mà vẫn vẽ bằng toạ
 * độ màn hình thì phải tách hai tầng (cùng thủ thuật ở CardTable.sheet).
 *
 * @param o {
 *   x, y, w, h : hình chữ nhật, (x,y) là góc DƯỚI-TRÁI
 *   label, size, sub, subSize, textCol, font, z, r
 *   enabled    : mặc định true
 *   hot        : true = vàng (việc chính / có thưởng đang chờ)
 *   badge      : true = huy hiệu "xem video" (BẮT BUỘC nếu gọi CardAds.reward)
 *   dot        : true = chấm đỏ góc trên phải
 *   cb         : hàm chạy khi bấm — người gọi tự nối vào listener của mình
 * }
 */
CardTable.button = function (parent, o) {
    var x = o.x, y = o.y, w = o.w, h = o.h;
    var cx = x + w / 2, cy = y + h / 2;
    var font = o.font || CardTable.FONT;
    var z = o.z || 0;

    var holder = new cc.Node();
    holder.setPosition(cx, cy);
    parent.addChild(holder, z);
    var inner = new cc.Node();
    inner.setPosition(-cx, -cy);
    holder.addChild(inner);

    var dn = new cc.DrawNode();
    inner.addChild(dn, 0);

    var hasSub = (o.sub !== undefined && o.sub !== null && o.sub !== '');
    var lb = new ccui.Text(o.label || '', font, o.size || 22);
    lb.setAnchorPoint(0.5, 0.5);
    // 19/09 (anh: "text play trong btn play to hon, co border"). Vien chu la
    // net ve QUANH tung net chu, khong phai khung quanh nhan - chu to tren nen
    // sang cua nut vang can no de khong nhoe vao nen. Boc typeof vi
    // `enableOutline` la ham cua Label ben duoi ccui.Text; ban JSB nao thieu no
    // thi nut van dung, chi khong co vien.
    if (o.outline && typeof lb.enableOutline === 'function') {
        lb.enableOutline(o.outline, o.outlineW || 2);
    }
    inner.addChild(lb, 1);

    var sub = null;
    if (hasSub) {
        sub = new ccui.Text(o.sub, font, o.subSize || 11);
        sub.setAnchorPoint(0.5, 0.5);
        sub.setPosition(cx, y + h * 0.27);
        inner.addChild(sub, 1);
    }

    var st = {
        on: (o.enabled !== false),
        hot: !!o.hot,
        badge: !!o.badge,
        dot: !!o.dot
    };

    var redraw = function () {
        dn.clear();
        var fill = !st.on ? CardTable.BTN_OFF
                          : (st.hot ? CardTable.BTN_HOT : CardTable.BTN);
        var edge = !st.on ? CardTable.BTN_OFF_EDGE
                          : (st.hot ? CardTable.BTN_HOT_EDGE : CardTable.BTN_EDGE);
        // 18/09 (anh chot, hai game doc): `flat` = nut KHONG VIEN. Vien sang
        // quanh moi nut hop voi ban choi (nut nam tren ni, can tach khoi ni),
        // nhung o sanh thi ca man la mot khoi mau phang - luc do moi cai vien
        // thanh mot duong ke thua, va no danh nhau voi tam nen den cua thanh
        // duoi von khong co vien. roundRect bo qua net khi `edge` rong.
        if (o.flat) edge = null;
        // `bare` = khong ve gi ca: nut chi con la o cham + hieu ung nhun, con
        // hinh thi do icon va chu ben ngoai lo. Dung cho cac cua o thanh duoi:
        // chung da nam tren mot tam nen den chung, ve them nen rieng cho tung
        // cua la hai lop nen chong nhau.
        if (o.bare) { fill = cc.color(0, 0, 0, 0); edge = null; }
        // 18/09 (anh chot, bang SETUP): `edgeHot` = CHI cai dang chon moi co
        // vien. Ba nut EASY/NORMAL/HARD deu deo vien sang thi ca ba doc nhu
        // dang bat, va cai dang bat phai dua mau nen ra tranh - mot tin hieu
        // phai doc bang cach so sanh ba o voi nhau. Vien chi o mot cho thi
        // khong phai so sanh.
        if (o.edgeHot && !st.hot) edge = null;
        CardTable.roundRect(dn, x, y, w, h, (o.r === undefined) ? 8 : o.r, fill, edge,
                            o.edgeW);

        var ly = hasSub ? y + h * 0.63 : cy;
        lb.setColor(st.on ? (o.textCol || CardTable.INK) : CardTable.INK_DIM);
        if (st.badge) {
            // Huy hiệu vẽ VÀO DrawNode của chính nút, trong cùng hàm redraw này,
            // để nút tắt thì huy hiệu xám theo cùng một lượt (#183).
            var lw = lb.getContentSize().width;
            lb.setPosition(cx + CardTable.AD_SHIFT, ly);
            CardTable.playBadge(dn, cx + CardTable.AD_SHIFT - lw / 2 - 15, ly,
                                edge, fill, 22);
        } else {
            lb.setPosition(cx, ly);
        }
        if (sub) sub.setColor(st.on ? CardTable.INK_DIM : CardTable.BTN_OFF_EDGE);
        if (st.dot) CardTable.dot(dn, x + w - 9, y + h - 9, 5, CardTable.RED_DOT);
    };
    redraw();

    return {
        node: holder,
        rect: cc.rect(x, y, w, h),
        x: x, y: y, w: w, h: h, cx: cx, cy: cy,
        cb: o.cb,
        enabled: function () { return st.on; },
        setEnabled: function (v) { if (st.on !== !!v) { st.on = !!v; redraw(); } },
        setHot:     function (v) { if (st.hot !== !!v) { st.hot = !!v; redraw(); } },
        setBadge:   function (v) { if (st.badge !== !!v) { st.badge = !!v; redraw(); } },
        setDot:     function (v) { if (st.dot !== !!v) { st.dot = !!v; redraw(); } },
        setLabel:   function (s) { lb.setString(s); redraw(); },
        setSub:     function (s) { if (sub) sub.setString(s); },
        setVisible: function (v) { holder.setVisible(!!v); },
        /** Nảy một cái khi bấm. Người chơi phải thấy cú chạm ĐƯỢC ghi nhận. */
        bump: function () {
            holder.stopAllActions();
            holder.setScale(1);
            holder.runAction(cc.sequence(cc.scaleTo(0.05, 0.94), cc.scaleTo(0.07, 1)));
        }
    };
};

/**
 * Khung bảng phủ dùng chung: nền mờ kín màn + một bảng bo góc ở giữa.
 *
 * Cửa hàng skin, bảng SETUP, bảng STATS và hộp điểm danh đều là CÙNG một hình.
 * Viết sáu bản của cái khung này là sáu lần chỉnh lệch nhau — bản đầu của
 * CardShop đã tự dựng nền mờ, tự tách hai tầng panel/inner, tự đăng ký listener;
 * hàm này là chính đoạn ấy kéo lên để chỗ khác khỏi chép lại.
 *
 * Toạ độ bên trong bảng là toạ độ MÀN HÌNH — cùng hệ với hình chữ nhật dò chạm,
 * nên không phải đổi hệ quy chiếu ở đâu cả.
 *
 * @param o {
 *   w, h       : cỡ mong muốn, tự kẹp trong màn hình
 *   z          : mặc định CardTable.Z_POPUP
 *   font       : mặc định CardTable.FONT
 *   fill, edge : màu bảng
 *   dim        : độ mờ nền, mặc định 180
 *   tapOutside : false = chạm ra ngoài KHÔNG đóng (mặc định là đóng)
 *   onClose    : gọi đúng một lần khi bảng đóng
 * }
 */
CardTable.sheet = function (parent, o) {
    o = o || {};
    var W = cc.winSize.width, H = cc.winSize.height;
    var w = Math.min(o.w || 460, W - 24);
    var h = Math.min(o.h || 408, H - 24);
    var x = Math.round((W - w) / 2), y = Math.round((H - h) / 2);
    var font = o.font || CardTable.FONT;
    var rect = cc.rect(x, y, w, h);

    var node = new cc.Node();
    parent.addChild(node, (o.z === undefined) ? CardTable.Z_POPUP : o.z);

    var dim = (o.dim === undefined) ? 180 : o.dim;
    var scrim = new cc.DrawNode();
    scrim.drawRect(cc.p(0, 0), cc.p(W, H), cc.color(0, 0, 0, dim), 0,
                   cc.color(0, 0, 0, dim));
    node.addChild(scrim, 0);

    // Bảng nằm trong node RIÊNG, tách khỏi nền mờ: hoạt cảnh bật ra và cú lắc
    // "không đủ tiền" chạy trên nó, chứ chạy trên node gốc thì nền mờ co/dịch
    // theo, mà nền mờ dịch 10 điểm là hở một dải màn hình không phủ.
    var panel = new cc.Node();
    panel.setPosition(x + w / 2, y + h / 2);
    node.addChild(panel, 1);
    var inner = new cc.Node();
    inner.setPosition(-(x + w / 2), -(y + h / 2));
    panel.addChild(inner);

    // MỘT DrawNode cho cả bảng: clear() rồi vẽ lại toàn bộ khi trạng thái đổi,
    // không bao giờ dựng DrawNode mới mỗi lần cập nhật (memory
    // drawnode-ve-lai-moi-khung-lam-crash).
    var dn = new cc.DrawNode();
    inner.addChild(dn, 0);
    var face = new cc.Node();
    inner.addChild(face, 1);

    var hits = [], closed = false;

    var sh = {
        node: node, panel: panel, inner: inner, dn: dn, face: face,
        x: x, y: y, w: w, h: h, cx: x + w / 2, top: y + h, font: font,
        W: W, H: H,

        alive: function () { return !closed && !!node.getParent(); },

        close: function () {
            if (closed) return;
            closed = true;
            if (node.getParent()) node.removeFromParent(true);
            if (o.onClose) o.onClose();
        },

        /** Khung nền bảng. Gọi ĐẦU TIÊN trong mỗi lượt vẽ lại. */
        frame: function () {
            CardTable.roundRect(dn, x, y, w, h, 14,
                                o.fill || CardTable.PANEL,
                                o.edge || CardTable.FELT_LIT);
        },

        text: function (s, size, tx, ty, col, anchorX) {
            var t = new ccui.Text(s, font, size);
            t.setAnchorPoint((anchorX === undefined) ? 0.5 : anchorX, 0.5);
            t.setPosition(tx, ty);
            t.setColor(col || CardTable.INK);
            face.addChild(t);
            return t;
        },

        /** Đăng ký một ô chạm. Dò theo THỨ TỰ ĐĂNG KÝ, cái đầu tiên trúng thì ăn. */
        hit: function (r, cb) { hits.push({ rect: r, cb: cb }); },

        /** Nút + ô chạm của nó, gộp một nhịp. */
        btn: function (b) {
            b.font = b.font || font;
            var bt = CardTable.button(face, b);
            sh.hit(bt.rect, function () {
                if (!bt.enabled()) return;
                bt.bump();
                if (b.cb) b.cb(bt);
            });
            return bt;
        },

        /**
         * Xoá sạch nội dung để vẽ TRANG KHÁC trên cùng cái bảng.
         * Dùng cho Tonk: SETUP -> RULES -> quay lại, mà không nháy một lớp phủ
         * thứ hai chồng lên lớp phủ thứ nhất.
         */
        reset: function () {
            hits.length = 0;
            dn.clear();
            face.removeAllChildren(true);
        },

        /** Lắc: cú chạm CÓ được ghi nhận, chỉ là không làm gì được. */
        shake: function () {
            panel.stopAllActions();
            panel.setPosition(x + w / 2, y + h / 2);
            panel.setScale(1);
            panel.runAction(cc.sequence(
                cc.moveBy(0.05, 5, 0), cc.moveBy(0.05, -10, 0),
                cc.moveBy(0.05, 10, 0), cc.moveBy(0.05, -5, 0)));
        }
    };

    cc.eventManager.addListener(cc.EventListener.create({
        event: cc.EventListener.TOUCH_ONE_BY_ONE,
        swallowTouches: true,
        // Luôn trả true: nền mờ phải nuốt SẠCH chạm. Lọt một cú xuống dưới là
        // đi mất một nước bài hoặc một cú bấm PLAY ngoài ý muốn.
        onTouchBegan: function () { return true; },
        onTouchEnded: function (touch) {
            if (closed) return;
            var p = touch.getLocation();
            for (var i = 0; i < hits.length; i++) {
                if (cc.rectContainsPoint(hits[i].rect, p)) { hits[i].cb(p); return; }
            }
            // Chạm ra ngoài là đóng — cử chỉ ai cũng quen, và không mất gì vì
            // mọi thay đổi đã ghi xuống đĩa ngay lúc bấm.
            if (o.tapOutside !== false && !cc.rectContainsPoint(rect, p)) sh.close();
        }
    }), node);

    // 02/10: phím back cứng đóng bảng như chạm ra ngoài (CardTable.backTop).
    // Bảng `tapOutside: false` là bảng bắt buộc chọn — back không đóng.
    if (o.tapOutside !== false) node._onBack = function () { sh.close(); };

    panel.setScale(0.92);
    panel.runAction(cc.sequence(cc.scaleTo(0.10, 1.02), cc.scaleTo(0.06, 1)));

    return sh;
};
