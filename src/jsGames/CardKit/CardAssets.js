/**
 * CardKit — CardAssets.js — nạp atlas bộ bài, dựng frame theo mã lá.
 *
 * res/CardKit chỉ có hai file: cards.png (2048x1024) và cards.plist. 53 khung,
 * mỗi khung 144x202 = kích thước @2x của một lá bài 72x101 trong khung dọc
 * 500x800. Tên khung là mã hai ký tự của CardDefs.code(): "AS", "TD", "QH"...
 * cộng đúng một khung tên "back" cho mặt lưng.
 *
 * ── VÌ SAO LỌC TUYẾN TÍNH, KHÁC HẲN FlappyBirdHD ────────────────────────
 *
 * FBHAssets ép NEAREST vì art của nó là pixel-art 8-bit, làm mượt là mất nét.
 * Bộ bài thì ngược lại: nó là vector rasterize, và mỗi lá gần như luôn được vẽ
 * ở tỉ lệ KHÔNG nguyên (144 -> 72, rồi các game còn co thêm cho vừa 7 cột bài
 * trên khung 500 đơn vị). NEAREST ở tỉ lệ lẻ làm chữ "10" và hình J/Q/K rỗ hạt.
 * Nên ở đây để nguyên bộ lọc mặc định (LINEAR) — không đụng setTexParameters.
 *
 * Cái giá của LINEAR là đường chỉ màu ở mép khung; packer đã trả trước bằng
 * cách nới rộng mỗi khung 1 pixel ra bốn phía (extrude), xem
 * tools/pack_cardkit_atlas.py.
 */

var CardAssets = (function () {

    var DIR   = 'res/CardKit/';
    var PNG   = DIR + 'cards.png';
    var PLIST = DIR + 'cards.plist';

    // Đồng tiền vàng của ví coin. File rời chứ không nhét vào cards.png: atlas
    // đang chật đúng 53 khung 146x204 xếp kín 2048x1024, thêm một khung nữa là
    // phải đóng lại toàn bộ sheet — mà sheet đó là thứ SÁU game bài cùng đọc.
    // 3 KB một texture rời rẻ hơn nhiều so với rủi ro xô lệch cả bộ bài.
    //
    // Ảnh gốc là gw_coin_0.png của Galaxiga (48x48, khung 0 của vòng quay 8
    // khung). Chọn khung 0 vì đó là khung NHÌN THẲNG; các khung sau là coin
    // xoay nghiêng, thu về 22 điểm thì đọc ra một vệt bầu dục chứ không ra
    // đồng xu. Cùng lý do mà bỏ bb_coin.png của Block Blast — nó vẽ sẵn ở
    // góc 3/4.
    var COIN   = DIR + 'coin.png';
    var COIN_S = 48;                  // cạnh thật của coin.png
    var _coinReady = false;

    // ── ảnh nền của hai game bài DỌC ──────────────────────────────────────
    //
    // 19/09 (anh gui hai tam art): Solitaire va TriPeaks doi nen ni tron lay
    // mot canh song bai, dung chung cho ca sanh lan trong van.
    //
    // Chi HAI game co ten o day. Tam game ngang khong co muc nao nen chung di
    // duong cu (ni tron + quang sang), khong doi mot diem nao - do la ly do
    // lam bang tra cuu thay vi sua thang `_buildFelt`.
    //
    // Anh da lam MO va lam TOI san o `tools/make_cardbg.py`. Lam mo luc chay
    // tren JSB la them mot lop render target cho mot thu KHONG BAO GIO doi;
    // lam san thi file con ~100 KB va may cu cung chay duoc.
    // De trong thu muc RIENG cua tung game chu khong nhet vao res/CardKit: ca
    // 10 phan bai deu khai res/CardKit trong cdn-parts.json, de o do la tam
    // game ngang cung phai tai ve hai tam anh chung khong bao gio dung.
    var BG = {
        klondike: 'res/Klondike/bg.jpg',
        tripeaks: 'res/TriPeaks/bg.jpg'
    };
    var _bgReady = {};

    // Nhân vật đứng bên trái sảnh. Chép nguyên từ res/RoyalMatch — art gốc, và
    // res/CardKit là thư mục DUY NHẤT sáu phần bài khai trong cdn-parts.json.
    var _npcReady = {};

    // Kích thước khung trong atlas. Mọi phép co giãn của CardSprite tính từ đây.
    var SRC_W = 144, SRC_H = 202;

    var BACK = 'back';
    var EDGE = 'back_edge';

    var _ready = false;

    return {

        SRC_W: SRC_W,
        SRC_H: SRC_H,
        BACK_NAME: BACK,

        /**
         * Nạp sheet. Gọi được nhiều lần, lần sau không làm gì.
         *
         * Gọi addSpriteFrames với ĐỦ HAI đối số: một đối số thì native tự đi tìm
         * texture theo tên ghi trong plist, mà tên đó là đường tương đối "cards.png"
         * — trên máy thật file nằm dưới thư mục CDN chứ không nằm cạnh chỗ nó
         * tưởng. Truyền thẳng đường đầy đủ là hết cả lớp lỗi "atlas nạp xong mà
         * mọi lá bài đều trắng".
         */
        preload: function () {
            if (_ready) return;
            cc.textureCache.addImage(PNG);
            cc.spriteFrameCache.addSpriteFrames(PLIST, PNG);
            _ready = true;
        },

        ready: function () { return _ready; },

        /** cc.SpriteFrame theo TÊN KHUNG thô. null nếu không có. */
        frameNamed: function (name) {
            this.preload();
            var f = cc.spriteFrameCache.getSpriteFrame(name);
            if (!f) cc.log('CardAssets: khong co khung ' + name);
            return f;
        },

        /**
         * Khung mặt của một lá. `card` là số nguyên 0..51.
         * Truyền số ngoài khoảng đó thì trả khung lưng — thà úp bài còn hơn ô trống.
         */
        faceFrame: function (card) {
            if (card < 0 || card > 51) return this.frameNamed(BACK);
            return this.frameNamed(CardDefs.code(card));
        },

        backFrame: function () { return this.frameNamed(BACK); },

        /**
         * Khung viền của lá úp — thẻ trong suốt chỉ có mỗi cái viền xám.
         *
         * Tách khỏi khung "back" vì "back" bị nhuộm theo skin, mà nhuộm là phép
         * NHÂN nên không thể giữ một cái viền sáng hơn màu nhuộm. Xem đầu
         * tools/pack_cardkit_atlas.py.
         */
        edgeFrame: function () { return this.frameNamed(EDGE); },

        /** cc.Sprite mặt ngửa của một lá, chưa co giãn (144x202). */
        makeFace: function (card) {
            var f = this.faceFrame(card);
            return f ? new cc.Sprite(f) : new cc.Sprite();
        },

        /**
         * cc.Sprite mặt úp — ĐÃ nhuộm theo skin và ĐÃ có viền.
         *
         * Dùng cho quạt bài trang trí ngoài sảnh. Viền là sprite CON: sprite cha
         * không bật cascade color nên con không dính màu nhuộm, đúng thứ ta cần.
         * Trả về vẫn là cc.Sprite nên mọi chỗ gọi cũ setPosition/setScale/
         * setRotation như thường.
         */
        makeBack: function () {
            var f = this.backFrame();
            var s = f ? new cc.Sprite(f) : new cc.Sprite();
            s.setColor(CardSkins.backColor());
            var e = this.edgeFrame();
            if (e) {
                var edge = new cc.Sprite(e);
                edge.setPosition(SRC_W / 2, SRC_H / 2);
                s.addChild(edge);
            }
            return s;
        },

        /* ── NPC sảnh ─────────────────────────────────────────────────── */

        /**
         * Nhân vật đứng bên trái sảnh (bố cục ZingPlay), co vừa khung `maxW x
         * maxH` mà KHÔNG méo — lấy tỉ lệ nhỏ hơn của hai chiều.
         *
         * Ảnh là art gốc chép nguyên từ res/RoyalMatch (ông vua và bộ ba
         * vua/quản gia/chó), không phải hình vẽ tay. Chép hẳn một bản vào
         * res/CardKit chứ không trỏ sang thư mục game khác: cdn-parts.json khai
         * "res/CardKit" cho cả sáu phần bài, phần nào cũng phải tự chứa đủ đồ
         * của nó (xem _comment_cards trong cdn-parts.json).
         *
         * Trả null nếu thiếu file — cùng lý do với makeCoin: chỗ gọi còn biết
         * đường bỏ trống ô NPC thay vì setScale(Infinity).
         */
        makeNpc: function (name, maxW, maxH) {
            // Nhan DUONG DAN day du. Hai game bai doc de nhan vat trong thu
            // muc rieng cua game (res/Klondike/npc.png) chu khong phai
            // res/CardKit - ca 10 phan bai deu khai res/CardKit, de o do la
            // tam game ngang cung phai tai ve hai tam anh chung khong dung.
            //
            // 19/09: hai file cu res/CardKit/npc_king.png (164 KB) va
            // npc_team.png (400 KB) da XOA. Chung khong con ai goi: duong duy
            // nhat toi day la CardLobby._buildNpc, ma trong ba lop ke thua
            // CardLobby thi TgLobby (8 game ngang) DE HAN `_buildNpc` de ve
            // bang art Tongits Go o res/Lobby/<Game>/, con Klondike/TriPeaks
            // thi tro sang thu muc rieng. Nhanh 'npc_<ten>.png' giu lai cho
            // game sau, va thieu file thi ham nay tra null - o nhan vat bo
            // trong, khong vo.
            var path = (name && name.indexOf('/') >= 0)
                ? name
                : DIR + 'npc_' + (name || 'king') + '.png';
            if (!_npcReady[path]) { cc.textureCache.addImage(path); _npcReady[path] = true; }
            var s = new cc.Sprite(path);
            if (!s) return null;
            var sz = s.getContentSize();
            if (!sz.width || !sz.height) return null;
            s.setScale(Math.min(maxW / sz.width, maxH / sz.height));
            return s;
        },

        /* ── ví coin ──────────────────────────────────────────────────── */

        /**
         * cc.Sprite đồng tiền vàng, co về CẠNH `size` điểm. null nếu thiếu file.
         *
         * Trả null chứ không trả sprite rỗng: chỗ gọi cần phân biệt được để còn
         * quay về nhãn chữ. Sprite rỗng thì contentSize = 0, phép chia tỉ lệ ngay
         * dưới ra Infinity, và setScale(Infinity) là một cách làm hỏng ma trận vẽ
         * rất im lặng.
         */
        makeCoin: function (size) {
            if (!_coinReady) { cc.textureCache.addImage(COIN); _coinReady = true; }
            var s = new cc.Sprite(COIN);
            if (!s || !s.getContentSize().width) return null;
            s.setScale((size || COIN_S) / COIN_S);
            return s;
        },

        /** Duong dan anh nen cua game dang mo, null neu game do khong co. */
        bgPath: function (game) {
            return BG[game || CardProfile.cur()] || null;
        },

        /**
         * cc.Sprite anh nen phu KIN `w x h`, neo giua, hay null.
         *
         * Phu kin theo kieu COVER: lay ti le LON hon cua hai chieu roi de phan
         * thua tran ra ngoai man. Lay ti le nho hon thi vua khung nhung ho hai
         * dai den o tren duoi - tren may thi doc ra "anh bi loi" chu khong ai
         * doc ra "anh giu dung ti le".
         */
        bgSprite: function (w, h, game) {
            var path = this.bgPath(game);
            if (!path) return null;
            if (!_bgReady[path]) { cc.textureCache.addImage(path); _bgReady[path] = true; }
            var s = new cc.Sprite(path);
            var sz = s ? s.getContentSize() : null;
            // Sprite rong thi contentSize = 0 va phep chia duoi ra Infinity -
            // setScale(Infinity) la mot cach lam hong ma tran ve rat im lang.
            if (!sz || !sz.width || !sz.height) return null;
            s.setAnchorPoint(0.5, 0.5);
            s.setPosition(w / 2, h / 2);
            s.setScale(Math.max(w / sz.width, h / sz.height));
            return s;
        },

        /**
         * Cụm ví "[xu] 1240" CĂN PHẢI, mép phải chạm đúng `x`.
         *
         * Vì sao là hàm dùng chung đặt ở CardAssets chứ không phải static của
         * CardTable: statics KHÔNG đi theo cc.Class.extend, nên sáu game bài mỗi
         * game phải tự khai lại (xem TonkTable.button, GinTable.button... đều là
         * bản sao). CardAssets là singleton, sáu game cùng thấy một bản.
         *
         * Vì sao phải tính lại vị trí icon mỗi lần đổi số: nhãn căn phải ở `x`,
         * icon phải nằm sát trái nhãn, mà bề ngang nhãn đổi theo số chữ số —
         * 90 coin và 12400 coin lệch nhau gần ba ký tự. Ghim icon một chỗ cố định
         * thì lúc thì dính số, lúc thì hở một khoảng trắng to.
         *
         * getContentSize().width đọc được bề ngang chữ THẬT vì ở đây không hề gọi
         * setDimensions — gọi rồi thì hàm này trả lại đúng con số đã đặt chứ
         * không phải bề ngang chữ (memory labelttf-setdimensions-khoa-be-ngang).
         *
         * Trả về { icon, label, node, set(n) }. `node` là cụm để ai muốn làm hiệu
         * ứng (nháy sáng, đập nhẹ khi cộng coin) thì chạy trên đó.
         */
        coinTag: function (parent, x, y, size, z, font) {
            size = size || 22;
            var node = new cc.Node();
            node.setPosition(0, 0);
            parent.addChild(node, z || 0);

            var lb = new ccui.Text('0', font || CardTable.FONT, size);
            lb.setAnchorPoint(1, 0.5);
            lb.setPosition(x, y);
            lb.setColor(cc.color(255, 214, 0));
            node.addChild(lb);

            // Icon cao hơn cỡ chữ 20%: chữ số cỡ 22 chỉ cao khoảng 16 điểm phần
            // thân, coin 22 điểm đặt cạnh sẽ trông bé hơn chữ.
            var ic = this.makeCoin(Math.round(size * 1.2));
            if (ic) { ic.setAnchorPoint(0.5, 0.5); node.addChild(ic); }

            var gap = Math.round(size * 0.30);
            var iw  = ic ? Math.round(size * 1.2) : 0;

            // 19/09 (anh: "icon gold tren top bar sanh va trong game cho thap
            // xuong ngang bang text"). `ccui.Text` can giua theo O VUONG CHU,
            // ma o vuong chua ca phan duoi dong (g, y) - chu so thi khong dung
            // den, nen tam chu SO nam thap hon tam o vuong. Dong xu can giua
            // that thi no doi len cao hon day chu so. Ha xuong 12% co chu.
            var dy = Math.round(size * 0.12);

            var out = {
                node: node, label: lb, icon: ic,
                set: function (n) {
                    lb.setString('' + n);
                    if (!ic) return;
                    ic.setPosition(x - lb.getContentSize().width - gap - iw / 2,
                                   y - dy);
                },
                setVisible: function (v) { node.setVisible(v); }
            };
            out.set(CardProfile.coins());
            return out;
        },

        /**
         * Nút "x2 COIN" cho bảng tổng kết: xem hết video thì cộng THÊM đúng
         * `amount` coin nữa, tức gấp đôi tiền vừa ăn được của ván.
         *
         * ── VÌ SAO GẤP ĐÔI CHỨ KHÔNG PHẢI MỘT SỐ CỐ ĐỊNH ─────────────────
         * Thưởng cố định (kiểu +40 của nút ngoài sảnh) thì ván thắng đậm và
         * ván thua sạch trả như nhau, nên người chơi giỏi lên là nút mất giá
         * dần rồi thành nút vô nghĩa. Gấp đôi thì phần thưởng tự lớn theo tay
         * chơi, và nó buộc người chơi phải nhìn lại điểm ván vừa rồi — đúng
         * chỗ mà bảng tổng kết muốn họ nhìn.
         *
         * ── VÌ SAO NẰM Ở CardAssets ──────────────────────────────────────
         * Statics KHÔNG đi theo `cc.Class.extend`, nên sáu game bài mỗi game
         * phải tự khai lại `button`/`roundRect`/`panel` (TonkTable.button,
         * GinTable.button... đều là bản sao của nhau). Đặt nút này lên
         * CardTable như một static thì năm game còn lại gọi ra `undefined`.
         * CardAssets là singleton: sáu game cùng thấy một bản, và sửa một
         * lần là sửa cả sáu bảng tổng kết.
         *
         * ── VÌ SAO NÚT TỰ MANG MÀU VÀNG, KHÔNG THEO PALETTE TỪNG GAME ────
         * Sáu game sáu bảng màu (Gin xanh dạ, TriPeaks tím, Klondike lục...).
         * Nếu nút mượn màu nút thường của game thì nó lẫn vào hàng nút bên
         * cạnh. Vàng đồng là màu của chính đồng coin, dùng chung cả sáu chỗ:
         * người chơi học một lần, nhận ra ở cả sáu game.
         *
         * `opts`: { x, y (TÂM nút), w, h, z, font, amount, kind, onDone }.
         * Trả về cc.Node, hoặc **null** nếu `amount <= 0` — ván không ra coin
         * thì không có gì để gấp đôi, và một nút quảng cáo trả về số 0 là
         * cách nhanh nhất để mất niềm tin. Chỗ gọi PHẢI chịu được null.
         */
        doubleUp: function (parent, opts) {
            var amount = Math.round((opts.amount || 0));
            if (amount <= 0) return null;

            var w = opts.w || 200, h = opts.h || 42;
            var font = opts.font || CardTable.FONT;
            var fs = Math.round(h * 0.42);

            // Huy hiệu ▶ chiếm dải x 8..34 của toạ độ NÚT (playBadge vẽ từ
            // cx-13 tới cx+13 với cx=21), nên phần chữ phải căn giữa dải còn
            // lại 34..w — lệch đúng 17 so với tâm nút, không phụ thuộc bề
            // ngang (luật #183/#593). Xem hết video rồi thì huy hiệu biến
            // mất và cụm chữ trả về giữa.
            var AD_SHIFT = 17;

            var node = new cc.Node();
            node.setPosition(opts.x, opts.y);
            node.setContentSize(w, h);
            node.setAnchorPoint(0.5, 0.5);
            // `fadeOut` chi an neu do duc chay xuong cac node con (nen ve, chu,
            // dong xu). Khong bat thi bam xong nut co lai ma van dung do.
            node.setCascadeOpacityEnabled(true);
            parent.addChild(node, opts.z || 0);

            // (w/2, h/2) chứ không phải (0, 0): toạ độ con của cc.Node tính từ
            // góc dưới-trái của contentSize, còn `rect` bắt chạm bên dưới cũng
            // đo từ góc đó. Đặt (0,0) thì hình vẽ lệch sang trái nửa nút so với
            // vùng bấm và so với tâm bảng (thấy rõ ở bảng kết ván Gin 14/09).
            var visual = new cc.Node();
            visual.setPosition(w / 2, h / 2);
            node.addChild(visual);

            var dn = new cc.DrawNode();
            dn.setPosition(-w / 2, -h / 2);
            visual.addChild(dn);

            // Cụm "xu + chữ" nằm trong một node riêng để dời cả cụm một lần
            // khi huy hiệu tắt, thay vì phải dời hai node rời cho khớp nhau.
            var grp = new cc.Node();
            grp.setPosition(AD_SHIFT, 0);
            visual.addChild(grp);

            var ic = this.makeCoin(Math.round(h * 0.62));
            var iw = ic ? Math.round(h * 0.62) : 0;
            if (ic) grp.addChild(ic);

            var lb = new ccui.Text('x2 COIN', font, fs);
            lb.setAnchorPoint(0, 0.5);
            grp.addChild(lb);

            // Xếp lại cụm mỗi lần đổi chữ: 'x2 COIN' và '+240' lệch nhau ba
            // ký tự, ghim cứng một chỗ thì sau khi nhận thưởng cụm lệch hẳn.
            var gap = 6;
            var _layout = function () {
                var lw = lb.getContentSize().width;
                var cw = iw + (iw ? gap : 0) + lw;
                if (ic) ic.setPosition(-cw / 2 + iw / 2, 0);
                lb.setPositionX(-cw / 2 + iw + (iw ? gap : 0));
            };

            var C_FACE  = cc.color(206, 150, 26, 255);
            var C_EDGE  = cc.color(255, 214, 0, 255);
            var C_INK   = cc.color(38, 26, 4, 255);
            var C_DONE  = cc.color(46, 104, 74, 255);
            var C_DEDGE = cc.color(96, 170, 130, 255);
            var C_DINK  = cc.color(214, 245, 226, 255);

            var claimed = false, busy = false;
            // Node con song? JSB: hoi isObjectValid truoc (node da giai phong
            // ma goi method la nem); bo cocos gia khong co ham do -> try.
            var gone = function () {
                if (cc.sys && cc.sys.isObjectValid && !cc.sys.isObjectValid(node)) return true;
                try { return !node.getParent(); } catch (e) { return true; }
            };
            var redraw = function () {
                dn.clear();
                CardTable.roundRect(dn, 0, 0, w, h, 8,
                                    claimed ? C_DONE : C_FACE,
                                    claimed ? C_DEDGE : C_EDGE);
                lb.setColor(claimed ? C_DINK : C_INK);
                if (!claimed) CardTable.playBadge(dn, 21, h / 2, C_INK, C_FACE);
            };
            redraw();
            _layout();

            var finish = function (ok) {
                busy = false;
                // Nhánh THẤT BẠI (hết hàng / bỏ giữa chừng) phải có đường ra
                // thấy được. Bản đầu mấy game casual coi rewarded như luôn
                // thành công, nên hết hàng là người chơi bấm rồi ngồi nhìn
                // một nút không nhúc nhích.
                if (!ok) {
                    lb.setString('NO VIDEO');
                    _layout();
                    if (opts.onFail) opts.onFail();
                    return;
                }
                claimed = true;
                CardProfile.addCoins(amount);

                // 19/09 (anh chot): `vanish` - xem xong thi nut BIEN MAT, con
                // viec bao "duoc bao nhieu" thi de bang tong ket tu lo (no co
                // con so to hon nhieu). Khong bat `vanish` thi giu nguyen nep
                // cu: nut doi sang xanh va in '+so' - tam game ngang dang dung
                // duong do va khong co cho nao khac de bao.
                if (opts.onClaim) opts.onClaim(amount);
                if (opts.vanish) {
                    node.runAction(cc.sequence(
                        cc.spawn(cc.scaleTo(0.18, 1.25), cc.fadeOut(0.18)),
                        cc.removeSelf()));
                    if (opts.onDone) opts.onDone(CardProfile.coins());
                    return;
                }

                lb.setString('+' + amount);
                grp.setPositionX(0);
                redraw();
                _layout();
                visual.runAction(cc.sequence(cc.scaleTo(0.09, 1.12),
                                             cc.scaleTo(0.09, 1)));
                if (opts.onDone) opts.onDone(CardProfile.coins());
            };

            var rect = cc.rect(0, 0, w, h);
            cc.eventManager.addListener(cc.EventListener.create({
                event: cc.EventListener.TOUCH_ONE_BY_ONE,
                swallowTouches: true,
                onTouchBegan: function (touch, event) {
                    var tg = event.getCurrentTarget();
                    if (!tg.isVisible()) return false;
                    if (!cc.rectContainsPoint(rect,
                            tg.convertToNodeSpace(touch.getLocation()))) return false;
                    // Vẫn NUỐT cú chạm khi đã nhận thưởng: nút nằm giữa bảng
                    // tổng kết, để lọt xuống là chạm trúng nút PLAY AGAIN ngay
                    // dưới nó.
                    if (claimed || busy) return true;
                    visual.setScale(0.93);
                    return true;
                },
                onTouchEnded: function (touch, event) {
                    var tg = event.getCurrentTarget();
                    var inside = cc.rectContainsPoint(
                        rect, tg.convertToNodeSpace(touch.getLocation()));
                    visual.setScale(1);
                    if (claimed || busy || !inside) return;
                    busy = true;
                    lb.setString('LOADING');
                    _layout();
                    // 16/09: bang ket van cua Pusoy co dong ho dem nguoc sang van
                    // moi ngay canh nut nay. Bao cho no biet video bat dau de
                    // TAM DUNG dem - khong thi xem video xong quay lai da sang
                    // van khac mat roi.
                    if (opts.onStart) opts.onStart();
                    CardAds.reward(opts.kind || 'card_x2', function (ok) {
                        // Bảng tổng kết có thể đã đóng trong lúc video chạy
                        // (người chơi bấm back cứng). Node chết rồi mà còn
                        // setString là ném lỗi câm giữa callback quảng cáo.
                        //
                        // 02/10 (play test vong 2 #A): bang da GIAI PHONG
                        // (removeFromParent(true) - vd bang ket van tu sang van
                        // theo dem nguoc NEXT HAND) thi chinh `node.getParent()`
                        // cung NEM "Invalid Native Object": callback chet truoc
                        // dong cong xu, nguoi choi xem het video ma mat phan x2.
                        // Hoi isObjectValid TRUOC roi moi dung toi node.
                        if (gone()) {
                            if (ok) {
                                CardProfile.addCoins(amount);
                                CardProfile.flush();
                                // Vi tren dinh ban (neu ban con) phai doi so.
                                // Chi onDone - onClaim cham vao chinh bang da dong.
                                if (opts.onDone) {
                                    try { opts.onDone(CardProfile.coins()); }
                                    catch (e) { cc.log('x2: bang da dong, bo qua onDone: ' + e); }
                                }
                            }
                            return;
                        }
                        finish(ok);
                    });
                },
                onTouchCancelled: function () { visual.setScale(1); }
            }), node);

            return node;
        },

        /**
         * Gỡ atlas khỏi bộ nhớ. Gọi ở onExit của scene game bài CUỐI CÙNG đang mở.
         *
         * 8 MB VRAM không phải con số bỏ qua được trên máy tầm trung 1 GB RAM —
         * đúng tệp máy đang chơi app này. Nhưng CHỈ gỡ khi thật sự rời nhóm bài:
         * gỡ rồi nạp lại giữa hai màn của cùng một game là một cú khựng thấy rõ.
         */
        unload: function () {
            if (!_ready) return;
            cc.spriteFrameCache.removeSpriteFramesFromFile(PLIST);
            cc.textureCache.removeTextureForKey(PNG);
            _ready = false;
            if (_coinReady) { cc.textureCache.removeTextureForKey(COIN); _coinReady = false; }
            for (var k in _npcReady) {
                if (_npcReady[k]) cc.textureCache.removeTextureForKey(k);
            }
            _npcReady = {};
        }
    };
})();
