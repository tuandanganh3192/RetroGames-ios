/**
 * CardKit — CardSprite.js — một lá bài trên màn hình.
 *
 * Node gốc là một cc.Node RỖNG cỡ đúng W x H, mang đúng MỘT sprite con ở giữa.
 * Không kế thừa thẳng cc.Sprite, và đó là cố ý: lật bài phải đổi sprite frame,
 * mà frame mặt và frame lưng có thể lệch nhau vài pixel sau khi extrude; đổi
 * frame trên chính node gốc là kích thước node nhảy theo, kéo theo mọi phép
 * tính vị trí của chồng bài. Node bọc giữ contentSize cố định, con bên trong
 * muốn đổi gì thì đổi.
 *
 * ── LUẬT HOẠT CẢNH CỦA CẢ NHÓM, CHÉP SẴN ĐỂ KHỎI DÍNH LẠI ───────────────
 *
 *  • KHÔNG cc.easeBounceOut cho lá bay tới đích. Nó nảy NGƯỢC 25% quãng đường
 *    sau khi chạm đích (memory ease-bounceout-nay-nguoc-25), lá bài sẽ lòi hẳn
 *    ra ngoài mép bàn ở hàng trên cùng. Dùng cc.easeSineOut.
 *  • cc.RepeatForever PHẢI nằm NGOÀI CÙNG (memory cc-repeatforever-ngoai-cung).
 *    Nhét nó vào trong một cc.Sequence là action chết im ở khung đầu, không log,
 *    không lỗi. Đã dính hai lần.
 *  • Dựng action MỘT LẦN rồi chỉ setPosition/setScale. Vẽ lại DrawNode mỗi khung
 *    là SIGSEGV giữa ván (memory drawnode-ve-lai-moi-khung-lam-crash).
 */

var CardSprite = cc.Node.extend({

    /**
     * @param card    0..51, hoặc -1 nếu chưa biết là lá gì (luôn úp).
     * @param faceUp  ngửa hay úp.
     */
    ctor: function (card, faceUp) {
        this._super();

        this.cardId = (card === undefined || card === null) ? -1 : card;
        this.faceUp = !!faceUp;

        // Chồng đang chứa lá này. Tầng luật không dùng; tầng kéo thả cần để biết
        // nhấc cả dãy con từ đâu. Game tự gán, CardKit không tự đặt.
        this.pile = null;

        this.setContentSize(CardSprite.W, CardSprite.H);
        this.setAnchorPoint(0.5, 0.5);

        this._img = new cc.Sprite();
        this._img.setPosition(CardSprite.W / 2, CardSprite.H / 2);
        this._img.setScale(CardSprite.W / CardAssets.SRC_W);
        this.addChild(this._img);

        // Viền xám của lá úp, dán ĐÈ lên _img và không bao giờ bị nhuộm.
        //
        // Phải là node riêng vì nhuộm skin là phép NHÂN, mà nhân chỉ làm tối
        // đi: một cái viền sáng hơn màu nhuộm là thứ không pixel nào trong
        // khung "back" biểu diễn nổi. Bỏ viền thì cột lá úp của Klondike dính
        // thành một khối, đúng cái lỗ mà viền sinh ra để bịt.
        //
        // Làm CON của _img chứ không phải con của this: hoạt cảnh lật co _img
        // về bề ngang 0, viền phải co theo. Treo ngoài là lật xong còn trơ lại
        // một cái khung rỗng đứng giữa màn.
        this._edge = new cc.Sprite(CardAssets.edgeFrame());
        this._edge.setPosition(CardAssets.SRC_W / 2, CardAssets.SRC_H / 2);
        this._img.addChild(this._edge);
        if (this._img.setCascadeColorEnabled) this._img.setCascadeColorEnabled(false);

        this._applyFrame();
    },

    _applyFrame: function () {
        var up = (this.faceUp && this.cardId >= 0);
        // Lung bai la ANH (skin Tongits Go, 12/09) thi dan thang, khong nhuom, khong vien.
        var bf = up ? null : CardSkins.backImgFrame();
        var f = up ? CardAssets.faceFrame(this.cardId) : (bf || CardAssets.backFrame());
        if (f) this._img.setSpriteFrame(f);

        // Nhuộm mặt lưng theo skin đang chọn. Khung "back" trong atlas là ảnh
        // trắng-xám nên nhân với màu nào ra đúng màu đó; mặt NGỬA phải trả lại
        // TRẮNG chứ không được bỏ qua, vì cùng một CardSprite dùng lại khi lật
        // — không trả lại trắng thì mặt ngửa đeo màu lưng cũ.
        //
        // Nhuộm vào this._img, KHÔNG vào this: node bọc tắt cascade color nên
        // đặt màu lên nó chỉ là ghi vào một ô nhớ không ai đọc (cùng cái bẫy
        // đã làm setOpacity bị cấm ở #597).
        // 14/09: `_shade` (setShade) nhuom mat NGUA - la bi gui sapaw do len,
        // khop tung pixel voi la thay vi dan mot tam mau len tren.
        var col = up ? (this._shade || cc.color(255, 255, 255, 255))
                     : (bf ? cc.color(255, 255, 255, 255) : CardSkins.backColor());
        // 29/09 (anh soi Poker "2 la chua mo"): 0,42 tren lung bai tim dam van con
        // ro mau - ha xuong DIM_K (0,28) cho la toi han di nhu cum avatar mo.
        // Chi Poker dung setDim.
        if (this._dim) col = cc.color(col.r * CardSprite.DIM_K | 0, col.g * CardSprite.DIM_K | 0, col.b * CardSprite.DIM_K | 0, 255);
        this._img.setColor(col);
        this._edge.setVisible(!up && !bf);
    },

    /**
     * 15/09 (anh chot, Poker): nguoi bo bai thi la tren tay MO DI chu khong
     * bien mat. setOpacity tren node boc khong an (#597 - node tat cascade),
     * nen lam mo bang cach nhan mau vao `_img` - an ca mat ngua lan mat up.
     */
    setDim: function (on) {
        on = !!on;
        if (this._dim === on) return;
        this._dim = on;
        this._applyFrame();
    },

    /** Nhuom mat ngua (null = tra ve trang). Giu qua cac lan lat. */
    setShade: function (col) {
        this._shade = col || null;
        this._applyFrame();
    },

    /** Đổi lá mà KHÔNG có hoạt cảnh. Dùng lúc dựng bàn. */
    setCard: function (card, faceUp) {
        this.cardId = card;
        if (faceUp !== undefined) this.faceUp = !!faceUp;
        this._applyFrame();
    },

    /**
     * Lật bài. Co bề ngang về 0, ĐỔI FRAME Ở GIỮA, rồi giãn lại.
     *
     * Đổi frame ở giữa Sequence chứ không phải sau khi Sequence xong: đổi sau là
     * người chơi thấy mặt bài mới hiện ra ở bề ngang 0 rồi mới nở — tức thấy nó
     * "nhấp nháy" trước khi lật xong.
     */
    flip: function (faceUp, cb) {
        var self = this;
        var want = !!faceUp;
        if (want === this.faceUp) { if (cb) cb(); return; }

        this._img.stopAllActions();
        this._img.runAction(cc.sequence(
            cc.scaleTo(CardSprite.FLIP_HALF, 0, this._img.getScaleY()),
            cc.callFunc(function () {
                self.faceUp = want;
                self._applyFrame();
            }),
            cc.scaleTo(CardSprite.FLIP_HALF, CardSprite.W / CardAssets.SRC_W, this._img.getScaleY()),
            cc.callFunc(function () { if (cb) cb(); })
        ));
    },

    /** Bay tới (x, y). Không bounce — xem ghi chú đầu file. */
    moveTo: function (x, y, dur, cb) {
        if (dur === undefined) dur = CardSprite.MOVE_DUR;
        this.stopActionByTag(CardSprite.TAG_MOVE);
        var a = cc.sequence(
            cc.moveTo(dur, x, y).easing(cc.easeSineOut()),
            cc.callFunc(function () { if (cb) cb(); })
        );
        a.setTag(CardSprite.TAG_MOVE);
        this.runAction(a);
    },

    /**
     * Bật/tắt viền chớp gợi ý.
     *
     * Node viền dựng MỘT LẦN rồi giấu đi, không dựng lại mỗi lần gợi ý: một ván
     * Klondike bấm HINT vài chục lần, mỗi lần đẻ một DrawNode là đúng con đường
     * dồn rác đã ghi ở đầu file.
     */
    /**
     * Vien goi y.
     *
     * 19/09 (anh: "item hint: khi su dung thi border vang can bo chuan la bai
     * va cong (tham khao solitaire)"). Ban cu la `drawRect` - goc VUONG, va ve
     * theo o vuong 72x101 cua sprite chu khong theo THAN la bai. Than bai nam
     * o (2, 3) rong W-4 cao H-4 trong o do (do alpha res/CardKit/cards.png:
     * phan dac x 4..139 / y 2..195 cua khung nguon 144x202, day thua 3 diem vi
     * co bong do) - nen vien cu vua vuong goc vua ho mot khe ni chay quanh la.
     *
     * Nay dung DUNG hinh cua Solitaire: hai vong bo goc R=6 om sat than bai,
     * mot vang nhat mot vang dam, doi mo cho nhau - net "dang chay" doc ra
     * ngay ma khong lam la bai nhap nhay.
     */
    setHint: function (on) {
        if (on && !this._hint) {
            var W = CardSprite.W, H = CardSprite.H, R = 6;
            var mk = function (col) {
                var d = new cc.DrawNode();
                CardTable.roundRect(d, 2, 3, W - 4, H - 4, R,
                                    cc.color(0, 0, 0, 0), col, 3);
                return d;
            };
            this._hint = mk(cc.color(255, 240, 150, 255));
            this._hint2 = mk(cc.color(255, 196, 0, 255));
            this.addChild(this._hint, 10);
            this.addChild(this._hint2, 10);
        }
        if (!this._hint) return;

        var a = this._hint, b = this._hint2;
        a.stopAllActions(); b.stopAllActions();
        a.setVisible(!!on); b.setVisible(!!on);
        if (!on) return;

        a.setOpacity(255); b.setOpacity(0);
        // RepeatForever ngoài cùng. Xem ghi chú đầu file.
        a.runAction(cc.repeatForever(cc.sequence(
            cc.fadeTo(0.38, 40), cc.fadeTo(0.38, 255))));
        b.runAction(cc.repeatForever(cc.sequence(
            cc.fadeTo(0.38, 255), cc.fadeTo(0.38, 40))));
    },

    /** Nhấc lá lên tay: phóng nhẹ + đổ bóng bằng cách đẩy z. */
    lift: function () {
        this.stopActionByTag(CardSprite.TAG_LIFT);
        // 14/09: nhac THEO ty le dang co (tay Tonk 1,08). Truoc day scaleTo 1,06
        // tuyet doi roi drop() ve 1 nen la keo xong bi BE di (anh soi Tonk).
        if (!this._lifted) { this._baseS = this.getScale(); this._lifted = true; }
        var a = cc.scaleTo(0.08, (this._baseS || 1) * CardSprite.LIFT_SCALE);
        a.setTag(CardSprite.TAG_LIFT);
        this.runAction(a);
    },

    drop: function () {
        this.stopActionByTag(CardSprite.TAG_LIFT);
        var a = cc.scaleTo(0.08, this._lifted ? (this._baseS || 1) : this.getScale());
        this._lifted = false;
        a.setTag(CardSprite.TAG_LIFT);
        this.runAction(a);
    }
});

// Kích thước chuẩn trong khung dọc 500x800. Tỉ lệ 1.403 là tỉ lệ lá bài poker
// thật (2.5" x 3.5"), và ĐÚNG bằng tỉ lệ khung trong atlas (144x202). Đổi một
// trong hai con số mà không đổi con kia là ảnh bị kéo méo.
CardSprite.W = 72;
CardSprite.H = 101;

CardSprite.FLIP_HALF  = 0.08;
CardSprite.DIM_K      = 0.28;   // 29/09: do sang cua la bi setDim (Poker: ghe fold)
CardSprite.MOVE_DUR   = 0.22;
CardSprite.LIFT_SCALE = 1.06;

// z của cả chồng đang được kéo. Cao hơn mọi thứ trên bàn nhưng vẫn dưới HUD
// (CardTable đặt HUD ở 10000) — kéo một lá qua thanh điểm mà nó che mất điểm
// là thứ trông như lỗi vẽ.
CardSprite.Z_DRAG = 9000;

CardSprite.TAG_MOVE = 71;
CardSprite.TAG_LIFT = 72;
