/**
 * GalaxyWingLobby.js
 * SẢNH của Galaxy Wing: cửa vào trước khi chơi.
 *
 * Vì sao có sảnh (khác 13 game casual còn lại vào thẳng màn chơi): Galaxy Wing là
 * game duy nhất có KINH TẾ BỀN (coin + nâng cấp vĩnh viễn) và bộ GIỮ CHÂN (điểm
 * danh, nhiệm vụ). Sảnh là nơi những thứ đó sống — tiêu coin, điểm danh, xem
 * nhiệm vụ — rồi mới bấm PLAY.
 *
 * Tích hợp KHÔNG đụng GUIs.js/xoay màn: GalaxyWingGameScene.onEnter dựng sảnh này
 * thay vì GameLayer. PLAY gọi scene.startGame() để hoán sang GameLayer. Nút LOBBY
 * ở màn kết ván chạy lại scene nên quay về đúng đây.
 *
 * CHROME dựng bằng ẢNH THẬT trích từ game gốc (GWUi: khung, nút, coin) — KHÔNG vẽ
 * tay bằng DrawNode nữa. Nền + tàu tiêu đề dùng lại GWBackground + sprite tàu thật.
 *
 * File này chứa cả popup điểm danh (GalaxyWingDaily) để cả cụm giữ-chân nằm một chỗ.
 */

/**
 * Màu chữ đặt TRÊN nút xám (ui_btn_gray.png).
 *
 * Tấm nút xám là màu (131,139,164) — xám ngả xanh, khá SÁNG. Nhãn cũ để
 * (155,165,195) tức là cùng tông, chỉ nhạt hơn một chút: tỉ lệ tương phản khoảng
 * 1.3:1, chữ chìm nghỉm vào nền nút ("IN PROGRESS" bên nhiệm vụ ngày là chỗ lộ
 * nhất vì chữ dài mà cỡ nhỏ). Chữ TỐI trên nền sáng cho ~4.4:1, đọc được ngay,
 * và nhìn cũng đúng nghĩa "khắc chìm, chưa bấm được" — khỏi bị nhầm với nút
 * CLAIM chữ trắng trên nền xanh lá bên cạnh.
 */
// (cc.color gọi được ngay ở tầng file: ngay dưới đây cũng đã gọi cc.Layer.extend)
var GW_LBL_ON_GRAY = cc.color(38, 44, 68);

/**
 * Bề ngang THÂN TÀU của cụm tàu tiêu đề trên sảnh, tính bằng điểm thiết kế.
 *
 * 100 chứ không phải 78 (+28%). Trần này do CHIỀU CAO quyết định chứ không phải
 * chiều ngang: tấm tàu bậc cao nhất (gw_ship_sss) là 76x87, cao hơn rộng, nên
 * cụm cao xấp xỉ tw * 1.145 — tw 100 ra cụm cao 115 điểm. Khe chứa cụm giờ có
 * 149 điểm (từ đáy dòng BEST/WINS tới mép trên dải trang bị ở y=579 trên máy
 * 889 điểm), tức còn hở 17 điểm mỗi đầu.
 *
 * Không lên nữa dù khe còn chỗ: 100 điểm thiết kế = 180 pixel máy, tức phóng
 * 2.37 lần tấm gốc 76 pixel. Qua mức đó thì mấy đường viền mảnh của tàu bậc
 * cao nhoè ra thành vệt xám, to mà xấu thì thà nhỏ mà nét.
 *
 * Muốn to hơn nữa thì phải đổi ART sang tấm độ phân giải cao hơn, không phải
 * chỉnh mỗi số này.
 */
var GW_TITLE_SHIP_TW = 100;

var GalaxyWingLobby = cc.Layer.extend({

    ctor: function (scene) {
        this._super();
        var size = cc.winSize;
        this._W = size.width;
        // _H0 là chiều cao THẬT của màn, _H là chiều cao CÒN DÙNG ĐƯỢC.
        //
        // Banner là một View của Android nằm đè lên mặt GL, cocos không hề biết
        // nó tồn tại. Sảnh này dựng mọi thứ từ mốc `H` đi xuống (ví coin, nút
        // back, tên game đều ở H-34..H-98), nên banner neo TRÊN là nó nằm đúng
        // lên đầu cả cụm ấy. Cách chừa chỗ rẻ nhất — và không phải sửa một dòng
        // toạ độ nào trong _buildUI — là hạ chính `_H` xuống: cả sảnh tự tụt.
        // Xem onEnter.
        this._H0 = size.height;
        this._H = size.height;
        this._bannerH = 0;
        this._scene = scene;
        this._hit = [];          // {x,y,w,h,act,arg}
        this._uiFont = GW_FONT;  // popup thoát dùng chung (Popups.js) đọc font này

        GWProfile.ensureMissions();

        // nền tối phòng khi ảnh chưa nạp xong
        var base = new cc.DrawNode();
        // Nền phủ CẢ màn (_H0), không co theo _H: dải bị banner chiếm vẫn phải có
        // nền, vì banner nạp chậm vài giây và trước lúc nó hiện thì chỗ đó là một
        // vệt trống nhìn thấy rõ.
        base.drawSolidRect(cc.p(0, 0), cc.p(this._W, this._H0), cc.color(6, 10, 26));
        this.addChild(base, -60);

        // chrome (khung/nút = sprite), text, và icon nằm trên các lớp riêng để
        // _buildUI dọn sạch rồi dựng lại được.
        this._uiChrome = new cc.Node(); this.addChild(this._uiChrome, 5);
        this._uiTxt    = new cc.Node(); this.addChild(this._uiTxt, 6);

        // Số coin ĐANG HIỆN trên ví. Tách khỏi GWProfile.coins() vì lúc nhận
        // thưởng, con số phải đứng yên cho tới khi bầy xu bay tới nơi rồi mới
        // nhảy — nhận xong số đổi ngay thì cú bay hoá ra thừa, mắt đã đọc số
        // mới trước khi xu kịp rời nút.
        this._coinShown = GWProfile.coins();
        this._bands = [];

        var self = this;
        // Cần cả art game (tàu tiêu đề, nền) lẫn art UI (khung/nút) nạp xong.
        GWAssets.preload(function () {
            GWUi.preload(function () {
                self._bg = new GWBackground(self._W, self._H0, 1);
                self.addChild(self._bg, -50);
                self._buildUI();
                if (GWProfile.dailyStatus().canClaim) {
                    // Đợi sảnh trượt vào xong mới bật popup. Bật cùng lúc thì hai
                    // hiệu ứng chồng lên nhau: popup nảy ra che mất cụm đang bay,
                    // và người chơi chưa kịp nhìn thấy sảnh đã bị hộp thoại đè.
                    self.scheduleOnce(function () {
                        self.addChild(new GalaxyWingDaily(function () { self._buildUI(); }), 200);
                    }, 0.62);
                }
            });
        });

        GalaxyWingSoundEngine.init();
        this._initTouch();
        this.scheduleUpdate();
        return true;
    },

    update: function (dt) {
        if (this._bg) this._bg.update(dt);
        if (this._coinRoll) this._tickCoinRoll(dt);
    },

    /**
     * SẢNH KHÔNG CÓ BANNER — chủ dự án chỉ yêu cầu banner "khi ở trong in game",
     * nên chỗ bật nó là GalaxyWingGameLayer.onEnter, không phải đây.
     *
     * Phải GỌI HẲN hideBanner chứ không phải chỉ "không gọi attachBanner": banner
     * là một View của Android sống ngoài cocos, ván vừa thoát (hay game trước)
     * bật lên thì nó còn nguyên trên màn khi sang đây. detachBanner chỉ gỡ
     * listener chiều cao, nó KHÔNG ẩn View.
     *
     * _bannerH giữ nguyên 0 nên _H == _H0, cả sảnh dùng trọn chiều cao màn.
     */
    onEnter: function () {
        this._super();
        MyGameAds.getInstance().hideBanner();
    },

    // ── dựng lại chrome (gọi lúc mở và sau khi coin/nhiệm vụ đổi) ────────
    _buildUI: function () {
        var W = this._W, H = this._H;
        this._uiChrome.removeAllChildren();
        this._uiTxt.removeAllChildren();
        this._hit = [];
        this._bands = [];
        // Con tàu "vừa lên đời" của _upgradeTitleShip nằm THẲNG trên layer chứ
        // không trong chrome, nên hai dòng dọn ở trên không với tới. Không gỡ ở
        // đây thì nó chồng lên con tàu vừa dựng lại — hai cái tàu đè nhau.
        if (this._shipSwap) { this._shipSwap.removeFromParent(); this._shipSwap = null; }
        this._shipSwapped = false;

        // Ví bám số thật, TRỪ khi đang có bầy xu trên đường bay: lúc đó số phải
        // đứng yên chờ xu tới (xem _coinLand). Không có nhánh này thì mọi lần
        // dựng lại khác — đóng màn UPGRADES sau khi tiêu coin chẳng hạn — sẽ để
        // lại con số cũ trên ví cho tới lần nhận thưởng kế tiếp.
        // Cú bò số đang chạy dở thì bỏ: nhãn cũ sắp bị gỡ, mà cú bò ghim theo
        // đích tính từ trước — để nó chạy tiếp trên nhãn mới là kéo ngược con
        // số về giá trị cũ ngay sau khi _buildUI vừa in số thật lên.
        this._coinRoll = null;
        if (!this._coinPending) this._coinShown = GWProfile.coins();

        // ── băng 1: ví + nút back, trượt xuống từ mép trên ──
        this._band(0, -70);
        // ví coin, góc trên phải: pill viền + xu thật + số
        var wPill = this._pill(W - 150, H - 52, 140, 38);
        var wCoin = this._coin(W - 130, H - 33, 26);
        this._coinLbl = this._text('' + this._coinShown, W - 112, H - 33, 18,
            cc.color(255, 230, 150), 0);
        // Ba mảnh của ví + chỗ đứng gốc của từng mảnh, để _shakeWallet giật rồi
        // trả về đúng chỗ. Phải ghi lại toạ độ chứ không đọc lúc giật: giật bằng
        // moveBy, mà bấm nhận thưởng hai lần liên tiếp thì cú giật sau bắt đầu
        // lúc cú trước còn dở dang, đọc chỗ đứng lúc đó là ghim luôn cái lệch.
        this._wallet = [
            { n: wPill,         x: W - 150, y: H - 52 },
            { n: wCoin,         x: W - 130, y: H - 33 },
            { n: this._coinLbl, x: W - 112, y: H - 33 }
        ];
        // nút back (icon vuông)
        this._backButton(30, H - 34, 44);

        // ── băng 2: tên game + tàu, trượt xuống từ trên, chậm hơn một nhịp ──
        this._band(0, -110);

        // TÊN GAME TRÊN, TÀU DƯỚI. Bản cũ ngược lại: con tàu treo sát mép trên
        // rồi tên game nằm dưới nó. Đọc theo lối tự nhiên trên xuống thì thứ
        // đầu tiên đập vào mắt phải là tên game — nó nói mình đang ở đâu; con
        // tàu là nội dung, đứng dưới cái tên và được nhìn kỹ hơn.
        //
        // Cỡ 26 chứ không phải 30: "GALAXY SHOOTER" dài hơn "GALAXY WING" ba chữ,
        // mà Orbitron là font chữ vuông rất rộng - để 30 là hai đầu chạm mép màn
        // trên máy 500 điểm thiết kế.
        this._text('GALAXY SHOOTER', W * 0.5, H - 70, 26, cc.color(255, 220, 120), 0.5, GW_FONT_TITLE);
        this._text('BEST  ' + GWProfile.best() + '     WINS  ' + GWProfile.wins(),
            W * 0.5, H - 98, 14, cc.color(170, 200, 255), 0.5);

        // ── ĐO NGƯỢC TỪ ĐÁY MÀN LÊN ────────────────────────────────────────
        // Bố cục cũ đo XUÔI từ đỉnh xuống rồi lấy phần thừa nhét vào bảng nhiệm
        // vụ, nên bảng đó phình tới 373 điểm (gần nửa màn) trong khi con tàu —
        // thứ đáng nhìn nhất sảnh — bị ép vào khe 99 điểm. Đo ngược thì bảng
        // nhiệm vụ nhận đúng phần nó cần, mọi khe hở là con số cố tình, và chỗ
        // dôi ra dồn hết lên cụm tàu.
        //
        // Chuỗi khe từ dưới lên (máy 500x889): bảng 12..300, hở 20, cụm BOOST
        // (nút + dòng chú thích) 320..385, hở 22, UPGRADES 407..455, hở 22,
        // PLAY 477..555, hở 24, dải trang bị 579..635, hở 17, cụm tàu, hở 17,
        // đáy dòng BEST ở 784. Đổi một khe là phải chạy lại cả chuỗi.
        var missY = 12, missH = 288;
        var boostY = missY + missH + 20 + 41 + 24;   // 41 = chỗ dòng chú thích dưới nút
        var eqY    = boostY + 24 + 22 + 24;
        var midY   = eqY + 24 + 22 + 39;
        var loadY  = midY + 39 + 24;

        // Cụm tàu ngồi GIỮA khe còn lại giữa dòng BEST và dải trang bị. Tính chứ
        // không ghim số: khe này là phần dôi ra của cả chuỗi trên, màn cao thấp
        // khác nhau thì nó co giãn theo, mà tàu vẫn luôn cân giữa khe.
        var shipLo = loadY + 56, shipHi = H - 98 - 7;
        this._shipPos = cc.p(W * 0.5, (shipLo + shipHi) / 2);
        this._shipGroup = this._buildTitleShip(this._shipPos.x, this._shipPos.y,
            GW_TITLE_SHIP_TW, false);
        this._chromeAdd(this._shipGroup);

        // ── băng 3: dải trang bị, trượt vào từ mép trái ──
        this._band(-W, 0);

        // Dải TRANG BỊ ĐANG CÓ, ngay dưới tiêu đề. Trước đây sảnh không nói gì về
        // đồ của người chơi — muốn biết mình đang có súng cấp mấy, mấy drone, mấy
        // mạng thì phải mở màn UPGRADES ra xem. Giờ nhìn thẳng ở sảnh.
        this._buildLoadout(14, loadY, W - 28, 56);

        // ── băng 4: cụm nút chính, trượt vào từ mép phải ──
        this._band(W, 0);

        // PLAY (tấm nút lớn) + UPGRADES + BOOST giữa màn. Ba chỗ đứng đã tính ở
        // trên theo chuỗi khe đo ngược từ đáy.
        var cx = W * 0.5;
        this._pulsePlay(
            this._button('play', cx, midY, 280, 78, 'PLAY', cc.color(255, 255, 255), 'play', 30));
        this._button('blue', cx, eqY, 260, 48, 'UPGRADES', cc.color(235, 245, 255), 'equip', 20);

        // Nút BOOST: xem quảng cáo để vào ván với súng cao hơn + 1 drone + khiên.
        // Chừa thêm chỗ phía dưới cho dòng chú thích nói rõ đổi được cái gì.
        this._boostPos = cc.p(cx, boostY);   // đích cho bầy item bay về sau khi xem ads
        this._buildBoostButton(cx, boostY, 260, 48);

        // ── băng 5: bảng nhiệm vụ, đẩy lên từ mép dưới ──
        this._band(0, -260);

        // bảng nhiệm vụ hàng ngày, phần dưới màn
        this._buildMissions(14, missY, W - 28, missH);

        this._band(0, 0);   // đóng băng cuối: từ đây addChild lại về thẳng lớp gốc
        this._playIntro();
    },

    /**
     * Mở một BĂNG mới: mọi thứ dựng sau lời gọi này rơi vào một cặp node con
     * (một trên lớp chrome, một trên lớp chữ) để cả cụm cùng trượt vào màn.
     *
     * Cặp chứ không phải một node: chrome và chữ nằm ở hai độ sâu khác nhau
     * (5 và 6) để chữ luôn đè lên khung. Gom hết vào một node là mất thứ tự đó,
     * nhãn nút sẽ chui xuống dưới tấm nút.
     *
     * (dx,dy) là chỗ băng ĐỨNG LÚC ĐẦU, tính tương đối so với chỗ đứng thật.
     * Toạ độ bên trong băng vẫn là toạ độ màn hình như cũ, nên các hàm dựng
     * không phải đổi một con số nào.
     */
    _band: function (dx, dy) {
        this._bandChrome = new cc.Node();
        this._bandTxt    = new cc.Node();
        this._uiChrome.addChild(this._bandChrome);
        this._uiTxt.addChild(this._bandTxt);
        this._bands.push({ chrome: this._bandChrome, txt: this._bandTxt, dx: dx, dy: dy });
    },

    _chromeAdd: function (n) { (this._bandChrome || this._uiChrome).addChild(n); },
    _txtAdd:    function (n) { (this._bandTxt    || this._uiTxt).addChild(n); },

    /**
     * Thả các băng vào màn, lệch nhau một nhịp ngắn cho ra hiệu ứng xếp lớp.
     *
     * CHỈ chạy lần đầu vào sảnh. `_buildUI` còn được gọi lại sau mỗi lần nhận
     * thưởng hay đổi tab — cho nó chạy lại là mỗi lần bấm CLAIM cả sảnh lại bay
     * một vòng, vừa chóng mặt vừa che mất chỗ vừa bấm.
     *
     * Chỉ dời chỗ, không mờ dần: mấy băng này có DrawNode (dãy chấm cấp, thanh
     * tiến độ) mà opacity của DrawNode không truyền xuống được ổn định trên JSB —
     * fade sẽ thành ra khung mờ dần còn thanh bar thì hiện nguyên.
     */
    _playIntro: function () {
        if (this._introDone) return;
        this._introDone = true;

        var self = this;
        var last = 0;
        for (var i = 0; i < this._bands.length; i++) {
            var b = this._bands[i];
            if (!b.dx && !b.dy) continue;
            var delay = i * 0.07;
            last = Math.max(last, delay + 0.34);
            b.chrome.setPosition(b.dx, b.dy);
            b.txt.setPosition(b.dx, b.dy);
            var move = function (node) {
                node.runAction(cc.sequence(
                    cc.delayTime(delay),
                    cc.moveTo(0.34, 0, 0).easing(cc.easeBackOut())
                ));
            };
            move(b.chrome);
            move(b.txt);
        }

        // Khoá chạm trong lúc bay: ô bấm (`_hit`) ghi theo toạ độ CHỖ ĐỨNG THẬT
        // chứ không chạy theo băng, nên giữa chừng nút còn ở lưng chừng màn mà ô
        // bấm đã nằm sẵn chỗ cuối - bấm vào khoảng không cũng ăn.
        this._introBusy = true;
        this.scheduleOnce(function () { self._introBusy = false; }, last);
    },

    /**
     * Dải "đang có gì": mỗi nhánh nâng cấp một ô — tên nhánh + dãy chấm cấp +
     * Lv n/max.
     *
     * Cùng nguồn số với màn UPGRADES (GWProfile.upLevel/upMax) chứ không chép
     * sang bảng riêng — hai bảng rời nhau thì có ngày sảnh khoe cấp 3 trong khi
     * ván chơi thật sự chạy cấp 2.
     *
     * Số ô và số chấm mỗi ô đều đọc từ bảng nâng cấp, nên hàm này KHÔNG được
     * chốt cứng con số nào: thêm một nhánh (hay nới trần một nhánh) là ô hẹp
     * lại, mà dãy chấm rộng 11 điểm một chấm thì chỉ riêng HULL 8 cấp đã ăn
     * lấn sang ô bên cạnh. Cỡ chấm co theo ô, chỉ co chứ không phình - ô rộng
     * thì giữ nguyên nét cũ.
     */
    _buildLoadout: function (x, y, w, h) {
        this._panelDark(x, y, w, h);

        var order = GWProfile.UP_ORDER;
        var n = order.length;
        var cw = w / n;
        var dots = new cc.DrawNode();

        var widest = 1;
        for (var m = 0; m < n; m++) {
            widest = Math.max(widest, GWProfile.upMax(order[m]));
        }
        var gap = Math.min(11, (cw - 12) / Math.max(1, widest - 1));
        var dotR = Math.max(2, Math.min(4, gap * 0.38));

        for (var i = 0; i < n; i++) {
            var key = order[i];
            var lv = GWProfile.upLevel(key);
            var max = GWProfile.upMax(key);
            var cx = x + cw * (i + 0.5);

            this._text(GWProfile.UP[key].label, cx, y + h - 15, 11,
                lv > 0 ? cc.color(255, 220, 140) : cc.color(145, 158, 190), 0.5);

            // dãy chấm cấp, căn giữa ô (chỉ báo phẳng — cùng kiểu thanh nhiệm vụ)
            var dx = cx - (max - 1) * gap / 2;
            for (var d = 0; d < max; d++) {
                dots.drawDot(cc.p(dx + d * gap, y + h - 33), dotR,
                    d < lv ? cc.color(255, 210, 90) : cc.color(58, 68, 98));
            }

            this._text(lv + '/' + max, cx, y + 11, 11,
                lv >= max ? cc.color(150, 230, 150) : cc.color(170, 190, 225), 0.5);
        }
        this._chromeAdd(dots);
    },

    /**
     * Nút đổi quảng cáo lấy quà vào ván. Ba trạng thái, và MỖI trạng thái đều có
     * một dòng chú thích ngay dưới nói rõ đổi được cái gì.
     *
     * Chữ "BOOST" trần không nói lên điều gì: người chơi bấm, ngồi xem hết quảng
     * cáo, rồi quay lại một cái nút đổi màu mà không biết mình vừa nhận được gì.
     * Nay nhãn gọi thẳng tên món hàng và dòng dưới liệt kê đúng ba thứ GameLayer
     * thật sự phát trong `_applyLaunchBoost`.
     */
    _buildBoostButton: function (cx, cy, w, h) {
        var capY = cy - h / 2 - 11;
        if (GWProfile.hasLaunchBoost()) {
            // XÁM chứ không xanh lá. Nhận xong thì nút này hết việc, mà cả sảnh
            // đang theo đúng một quy ước: xám = không bấm được nữa (tab AWARDS
            // lúc đang đóng, nút mua lúc thiếu xu). Để xanh lá thì nó thành thứ
            // nổi nhất màn hình trong khi nó là thứ DUY NHẤT không bấm được —
            // người chơi bấm đi bấm lại chờ một cái gì đó xảy ra.
            //
            // Chữ vẫn xanh nhạt trên nền xám: xám tuyền đọc ra "chưa tới lượt",
            // mà đây là trạng thái ĐÃ CÓ HÀNG, phải đọc ra tin tốt.
            this._button('gray', cx, cy, w, h, 'POWER-UP READY', cc.color(150, 222, 168), null, 17);
            this._text('NEXT RUN:  +1 GUN   +1 DRONE   +1 SHIELD', cx, capY, 11,
                cc.color(150, 225, 165), 0.5);
            return;
        }
        if (MyGameAds.getInstance().isRewardedForRewardReady()) {
            // Nhãn để trống rồi vẽ đè bằng _adText: nhãn của _button là chữ
            // trần, muốn có icon đứng trước thì phải là một cụm hai món.
            // Có icon rồi nên dòng dưới bỏ luôn tiền tố "WATCH AD:" —
            // nói hai lần cùng một việc chỉ tổ dài dòng.
            this._button('gold', cx, cy, w, h, '', cc.color(255, 255, 255), 'boost', 18);
            this._adText('FREE POWER-UP', cx, cy, 18, cc.color(255, 255, 255));
            this._text('+1 GUN   +1 DRONE   +1 SHIELD', cx, capY, 11,
                cc.color(255, 215, 130), 0.5);
        } else {
            this._button('gray', cx, cy, w, h, 'FREE POWER-UP', cc.color(170, 176, 195), null, 18);
            this._text('AD NOT READY YET - COME BACK IN A MOMENT', cx, capY, 11,
                cc.color(135, 145, 175), 0.5);
        }
    },

    /**
     * Cụm dưới sảnh, HAI TAB dùng chung một tấm panel: nhiệm vụ hàng ngày và
     * thành tựu vĩnh viễn.
     *
     * Tab chứ không phải panel thứ hai vì sảnh đã kín: tàu + tên + trang bị +
     * PLAY + UPGRADES + BOOST đã ăn hết nửa trên, chỗ trống duy nhất còn lại là
     * đúng ô này. Nhét thêm một bảng nữa là bóp cả hai xuống còn vài dòng chữ
     * không đọc nổi trên máy nhỏ.
     */
    _buildMissions: function (x, y, w, h) {
        // Dựng lại bảng là mất khung cắt cũ (_buildUI đã removeAllChildren), nên
        // trạng thái cuộn phải chết theo. Giữ lại là _setMissionScroll sờ vào
        // node đã bị gỡ -> "Invalid Native Object".
        this._msScroll = null;

        // panel nền cho cả cụm
        this._panel(x, y, w, h);

        if (this._tab !== 'awards') this._tab = 'daily';
        var awards = this._tab === 'awards';

        // Hai tab thế chỗ dòng tiêu đề cũ. Tab đang mở dùng art xanh, tab kia xám —
        // cùng quy ước "xám = chưa/không dùng được" mà cả sảnh đang dùng.
        // th phải LỚN HƠN 2*14: viền 9-slice của ui_btn_*.png là 14 px mỗi bên
        // (xem bảng UI trong GalaxyWingUi.js), thấp hơn thế là hai viền chồng nhau.
        var tw = (w - 36) / 2, th = 32, ty = y + h - 21;
        this._button(awards ? 'gray' : 'blue', x + 12 + tw / 2, ty, tw, th, 'DAILY',
            awards ? cc.color(165, 175, 200) : cc.color(255, 235, 170), awards ? 'tabDaily' : null, 15);

        var nClaim = GWProfile.achiClaimable();
        this._button(awards ? 'blue' : 'gray', x + w - 12 - tw / 2, ty, tw, th,
            'AWARDS' + (nClaim > 0 ? '  (' + nClaim + ')' : ''),
            awards ? cc.color(255, 235, 170) : (nClaim > 0 ? cc.color(255, 215, 130)
                                                           : cc.color(165, 175, 200)),
            awards ? null : 'tabAwards', 15);

        var items = awards ? GWProfile.achievements() : GWProfile.missions();
        var n = items.length;
        if (!n) return;

        // HÀNG CAO CỐ ĐỊNH, thừa thì cuộn — không giãn cho đầy panel như bản cũ.
        // Bản cũ chia đều chiều cao panel cho số dòng, nên tab DAILY (3 dòng) có
        // dòng cao 72 còn tab AWARDS (4 dòng) chỉ còn 52: đổi tab một cái là cả
        // bảng nhảy cỡ, đọc ra như hai bảng khác nhau. Cố định 62 thì hai tab
        // giống hệt nhau, và dòng thứ tư ló nửa người ra ở mép dưới — đúng cái
        // tín hiệu "còn nữa, kéo đi" mà thanh cuộn nào cũng cần.
        var top  = y + h - 44;
        var winLo = y + 10, winH = top - winLo;
        var rowH = 62, gap = 12, pitch = rowH + gap;
        var contentH = n * pitch - gap;
        var maxOff = Math.max(0, contentH - winH);

        // Chỉ dựng khung cắt khi THẬT SỰ tràn. Layout cắt bằng scissor là một lần
        // đổi trạng thái GL cho mỗi lần vẽ; tab DAILY không tràn thì không đáng.
        var host = null;
        if (maxOff > 0) {
            var clip = new ccui.Layout();
            clip.setContentSize(w, winH);
            clip.setPosition(x, winLo);
            clip.setClippingEnabled(true);
            clip.setClippingType(ccui.Layout.CLIPPING_SCISSOR);

            // Hai node con giữ nguyên hai tầng sâu chrome/chữ của _band, và cả hai
            // lùi về (-x,-winLo) để BÊN TRONG khung vẫn là toạ độ màn hình. Nhờ
            // vậy _missionRow/_awardRow không phải biết mình đang bị cắt, và ô bấm
            // (_hit, ghi theo toạ độ màn hình) khớp luôn ở vị trí cuộn 0.
            var inChrome = new cc.Node(), inTxt = new cc.Node();
            inChrome.setPosition(-x, -winLo);
            inTxt.setPosition(-x, -winLo);
            clip.addChild(inChrome, 0);
            clip.addChild(inTxt, 1);
            this._chromeAdd(clip);

            host = { clip: clip, chrome: inChrome, txt: inTxt };
        }

        var oldChrome = this._bandChrome, oldTxt = this._bandTxt;
        if (host) { this._bandChrome = host.chrome; this._bandTxt = host.txt; }
        var h0 = this._hit.length;

        for (var i = 0; i < n; i++) {
            var ry = top - i * pitch - rowH;
            if (awards) this._awardRow(items[i], x + 12, ry, w - 24, rowH);
            else        this._missionRow(items[i], i, x + 12, ry, w - 24, rowH);
        }

        this._bandChrome = oldChrome;
        this._bandTxt = oldTxt;

        if (!host) return;

        // Ghi chỗ đứng GỐC của từng ô bấm trong khung: cuộn chỉ cộng thêm độ lệch
        // vào con số này chứ không dịch dồn, nếu không thì mỗi cú kéo lại làm tròn
        // một lần và ô bấm trôi dần khỏi nút sau vài chục lần cuộn.
        for (var k = h0; k < this._hit.length; k++) {
            this._hit[k].msc = true;
            this._hit[k].sy = this._hit[k].y;
        }
        this._msScroll = {
            nodes: [host.chrome, host.txt], baseY: -winLo,
            off: 0, maxOff: maxOff, lo: winLo, hi: top,
            i0: h0, i1: this._hit.length
        };
    },

    /**
     * Đưa bảng nhiệm vụ tới độ lệch cuộn `off` (0 = đầu bảng, maxOff = cuối).
     *
     * Kéo cả hai node trong khung cắt CHỨ KHÔNG kéo khung: khung là thứ định
     * vùng được nhìn thấy, kéo nó là kéo luôn cái lỗ nhìn.
     */
    _setMissionScroll: function (off) {
        var s = this._msScroll;
        if (!s) return;
        s.off = Math.max(0, Math.min(s.maxOff, off));
        for (var i = 0; i < s.nodes.length; i++) {
            s.nodes[i].setPositionY(s.baseY + s.off);
        }
        for (var k = s.i0; k < s.i1 && k < this._hit.length; k++) {
            var b = this._hit[k];
            if (b.msc) b.y = b.sy + s.off;
        }
    },

    /**
     * Một nhánh thành tựu. Cùng bố cục hàng với nhiệm vụ (nhãn trái, số phải,
     * thanh dưới, nút bên phải) để mắt không phải học lại cách đọc khi đổi tab.
     *
     * Khác một chỗ: sau tên có dãy chấm đếm mốc — nhánh này còn mấy mốc nữa.
     * Thiếu nó thì người chơi nhận xong mốc 1 thấy con số nhảy về 0 và tưởng
     * mình vừa mất tiến độ, thay vì hiểu là đã sang mốc kế.
     *
     * Chấm chứ KHÔNG phải số La Mã "II/IV": Orbitron vẽ dấu gạch chéo thành nét
     * xiên gần như dính liền với I và V, nên "I/IV" trên máy đọc ra thành một cục
     * chữ vô nghĩa (đã thấy tận mắt trên BlueStacks). Chấm thì đọc được ngay, lại
     * đúng cách thanh trang bị ngay phía trên đang đếm cấp — cùng một sảnh thì
     * cùng một cách đếm.
     */
    _awardRow: function (it, x, y, w, h) {
        this._panelDark(x, y, w, h);

        var barX = x + 14, barW = w - 150;

        // Cụm chữ + thanh bám TÂM hàng, không ghim vào hai mép nữa: hàng giờ tự
        // giãn cho đầy panel, mà ghim mép thì hàng cao lên là giữa hở một băng đen
        // còn chữ với thanh dạt về hai đầu. Hai số 12/16 giữ nguyên khoảng cách cũ
        // ở hàng 52px, nên nhìn không khác gì trước khi giãn.
        var txtY = y + h / 2 + 12;

        var title = this._text(it.title, barX, txtY, 13,
            it.done ? cc.color(255, 225, 150) : cc.color(230, 238, 255), 0);
        this._text(it.maxed ? 'MAX' : (it.value + ' / ' + it.target), barX + barW, txtY, 12,
            (it.done || it.maxed) ? cc.color(150, 230, 150) : cc.color(180, 200, 235), 1);

        var barY = y + h / 2 - 16, barH = 6;
        var bar = new cc.DrawNode();

        // Dãy chấm bám ngay sau tên, nên phải đo tên đã dựng chứ không ước lượng:
        // tên dài ngắn khác nhau (EXTERMINATOR và VETERAN lệch nhau cả trăm pixel).
        var px = barX + title.getContentSize().width + 12;
        for (var t = 0; t < it.total; t++) {
            bar.drawDot(cc.p(px + t * 10, txtY), 3.5,
                t < it.tier ? cc.color(255, 210, 90) : cc.color(58, 68, 98));
        }
        bar.drawSolidRect(cc.p(barX, barY), cc.p(barX + barW, barY + barH), cc.color(34, 42, 64));
        var r = it.maxed ? 1 : Math.max(0, Math.min(1, it.value / it.target));
        bar.drawSolidRect(cc.p(barX, barY), cc.p(barX + barW * r, barY + barH),
            (it.done || it.maxed) ? cc.color(120, 220, 130) : cc.color(90, 160, 235));
        this._chromeAdd(bar);

        var bw = 108, bh = Math.min(44, h - 14), bx = x + w - bw - 8, by = y + (h - bh) / 2;
        if (it.maxed) {
            this._button('gray', bx + bw / 2, by + bh / 2, bw, bh, 'COMPLETE',
                GW_LBL_ON_GRAY, null, 12);
        } else if (it.done) {
            this._button('green', bx + bw / 2, by + bh / 2, bw, bh, '+' + it.reward,
                cc.color(255, 255, 255), 'claimAchi', 15, it.id);
        } else {
            this._button('gray', bx + bw / 2, by + bh / 2, bw, bh, '+' + it.reward,
                GW_LBL_ON_GRAY, null, 13);
        }
    },

    _missionRow: function (it, index, x, y, w, h) {
        var done = it.prog >= it.target;

        // khung hàng (xám)
        this._panelDark(x, y, w, h);

        // Nhãn TRÁI + số tiến độ PHẢI trên CÙNG một hàng trên; thanh bar nằm hẳn
        // DƯỚI cả hai. Bản cũ đặt số ngay chồng lên thanh -> chữ đè bar, khó đọc.
        // Cụm chữ + thanh bám TÂM hàng (xem chú thích ở _awardRow): hàng tự giãn
        // theo panel nên ghim vào hai mép là giữa hàng hở ra một băng đen.
        var barX = x + 14, barW = w - 150, txtY = y + h / 2 + 12;
        this._text(it.label, barX, txtY, 13, cc.color(230, 238, 255), 0);
        this._text(it.prog + ' / ' + it.target, barX + barW, txtY, 12,
            done ? cc.color(150, 230, 150) : cc.color(180, 200, 235), 1);

        // thanh tiến độ (chỉ thanh này vẽ DrawNode — bản gốc cũng là thanh phẳng)
        var barY = y + h / 2 - 16, barH = 6;
        var bar = new cc.DrawNode();
        bar.drawSolidRect(cc.p(barX, barY), cc.p(barX + barW, barY + barH), cc.color(34, 42, 64));
        var r = Math.max(0, Math.min(1, it.prog / it.target));
        bar.drawSolidRect(cc.p(barX, barY), cc.p(barX + barW * r, barY + barH),
            done ? cc.color(120, 220, 130) : cc.color(90, 160, 235));
        this._chromeAdd(bar);

        // nút nhận / trạng thái, bên phải
        var bw = 108, bh = Math.min(44, h - 14), bx = x + w - bw - 8, by = y + (h - bh) / 2;
        if (it.claimed) {
            this._button('gray', bx + bw / 2, by + bh / 2, bw, bh, 'CLAIMED',
                GW_LBL_ON_GRAY, null, 13);
        } else if (done) {
            this._button('green', bx + bw / 2, by + bh / 2, bw, bh, 'CLAIM',
                cc.color(255, 255, 255), 'claim', 15, index);
        } else {
            this._button('gray', bx + bw / 2, by + bh / 2, bw, bh, 'IN PROGRESS',
                GW_LBL_ON_GRAY, null, 11);
        }
    },

    // ── tiện ích dựng chrome bằng sprite thật ───────────────────────────

    /** panel xanh, mỏ neo góc dưới-trái tại (x,y). */
    _panel: function (x, y, w, h) {
        var s = GWUi.panel(w, h);
        s.setAnchorPoint(cc.p(0, 0));
        s.setPosition(x, y);
        this._chromeAdd(s);
    },
    _panelDark: function (x, y, w, h) {
        var s = GWUi.panelDark(w, h);
        s.setAnchorPoint(cc.p(0, 0));
        s.setPosition(x, y);
        this._chromeAdd(s);
    },
    _pill: function (x, y, w, h) {
        var s = GWUi.pill(w, h);
        s.setAnchorPoint(cc.p(0, 0));
        s.setPosition(x, y);
        this._chromeAdd(s);
        return s;
    },

    _coin: function (cx, cy, size) {
        var s = GWUi.coin(size);
        s.setPosition(cx, cy);
        this._chromeAdd(s);
        return s;
    },

    _backButton: function (cx, cy, size) {
        var s = GWUi.back(size);
        s.setPosition(cx, cy);
        this._chromeAdd(s);
        this._hit.push({ x: cx - size / 2, y: cy - size / 2, w: size, h: size, act: 'back' });
    },

    /**
     * Nút = tấm sprite 9-slice + nhãn giữa + hit-rect. `kind` chọn bộ art:
     * 'play' cam lớn, 'green' xác nhận, 'blue' phụ, 'gold' quảng cáo, 'gray' khoá.
     * Tâm nút tại (cx,cy). act=null nghĩa là nút trạng thái, không bắt chạm.
     */
    _button: function (kind, cx, cy, w, h, label, labelColor, act, size, arg) {
        var s;
        if      (kind === 'play')  s = GWUi.btnPlay(w, h);
        else if (kind === 'green') s = GWUi.btnGreen(w, h);
        else if (kind === 'blue')  s = GWUi.btnBlue(w, h);
        else if (kind === 'gold')  s = GWUi.btnGold(w, h);
        else                       s = GWUi.btnGray(w, h);
        s.setAnchorPoint(cc.p(0.5, 0.5));
        s.setPosition(0, 0);

        // Tấm nút nằm trong một node BỌC đặt đúng tâm nút, chứ không thả thẳng
        // vào băng. Muốn cho nút thở hay nảy thì phóng cái bọc: nhánh dự phòng
        // của GWUi._slice (máy không có lớp 9-slice) co tấm nút bằng
        // setScaleX/Y, mà cc.scaleTo đặt tỉ lệ TUYỆT ĐỐI — phóng thẳng lên tấm
        // nút là xoá mất cỡ nút, nút bung về cỡ ảnh gốc 408×156.
        var holder = new cc.Node();
        holder.setPosition(cx, cy);
        holder.addChild(s);
        this._chromeAdd(holder);

        var lbl = this._text(label, cx, cy, size || 16, labelColor, 0.5);
        if (act) this._hit.push({ x: cx - w / 2, y: cy - h / 2, w: w, h: h, act: act, arg: arg });
        return { sp: s, holder: holder, lbl: lbl };
    },

    /**
     * Cho nút PLAY thở, thỉnh thoảng nảy một cái — để mắt biết bấm vào đâu.
     *
     * Sảnh có bốn nút xếp dọc cùng một cột, cùng cỡ chữ, khác mỗi màu tấm nền.
     * Đứng im cả bốn thì người mở game lần đầu phải ĐỌC hết mới biết cái nào là
     * cái vào chơi. Cái nào động đậy thì mắt bám vào cái đó trước khi kịp đọc.
     *
     * Thở không thôi thì chưa đủ: nền sảnh vốn đã trôi sao lấp lánh, một nhịp
     * phồng xẹp đều đều bị lọc mất cùng với nền. Nảy không thôi cũng hỏng — nút
     * đứng chết ba giây rồi giật một cái trông như lỗi vẽ. Nên trộn: hai nhịp
     * thở, nghỉ, một cú nảy, nghỉ dài.
     *
     * Chữ chạy action RIÊNG chứ không làm con của tấm nút, vì nhãn sống ở lớp
     * _uiTxt còn tấm nút ở lớp _uiChrome (hai lớp tách nhau để _buildUI dọn
     * được). Hai action cùng nội dung, cùng khởi động một khung hình, và cả hai
     * node đều lấy tâm tại (cx,cy) nên nhìn ra vẫn là một khối liền.
     */
    _pulsePlay: function (btn) {
        if (!btn) return;
        var mk = function () {
            return cc.repeatForever(cc.sequence(
                cc.scaleTo(0.80, 1.05).easing(cc.easeSineInOut()),
                cc.scaleTo(0.80, 1.00).easing(cc.easeSineInOut()),
                cc.scaleTo(0.80, 1.05).easing(cc.easeSineInOut()),
                cc.scaleTo(0.80, 1.00).easing(cc.easeSineInOut()),
                cc.delayTime(0.45),
                cc.scaleTo(0.09, 1.13).easing(cc.easeOut(2)),
                cc.scaleTo(0.26, 1.00).easing(cc.easeBackOut()),
                cc.delayTime(1.10)
            ));
        };
        // Mỗi node một thực thể action riêng: dùng chung một object action cho
        // hai node thì cocos chỉ chạy cho node chạy sau, node kia đứng im.
        if (btn.holder) btn.holder.runAction(mk());
        if (btn.lbl)    btn.lbl.runAction(mk());
    },

    _text: function (str, x, y, size, color, anchorX, font) {
        var t = new ccui.Text(str, font || GW_FONT, size);
        t.setAnchorPoint(cc.p(anchorX === undefined ? 0.5 : anchorX, 0.5));
        t.setPosition(x, y);
        if (color) t.setColor(color);
        this._txtAdd(t);
        return t;
    },

    /**
     * Như _text nhưng có ICON CUỘN PHIM đứng trước: dùng ở mọi chỗ bấm vào là
     * phải ngồi xem hết một đoạn video.
     *
     * Chữ "WATCH AD" không đủ: người chơi lướt sảnh đọc nhãn nút chứ ít khi đọc
     * dòng chú thích bé bên dưới, nên có chỗ bấm vào mới ngã ngửa ra là quảng
     * cáo. Cái icon cuộn phim + tam giác play thì nhận ra được từ xa, và nó là
     * ký hiệu chung của cả làng game casual nên không phải học.
     *
     * Rơi về _text thường nếu thiếu ảnh — thà mất icon còn hơn mất cả cái nhãn.
     */
    _adText: function (str, x, y, size, color) {
        try {
            var g = GWUi.adLabel(str, GW_FONT, size, x, y, color);
            this._txtAdd(g);
            return g;
        } catch (ex) {
            return this._text(str, x, y, size, color, 0.5);
        }
    },

    // ── chạm ────────────────────────────────────────────────────────────

    /**
     * Trả về chỉ số ô bấm trúng, hoặc -1.
     *
     * Ô nằm trong bảng nhiệm vụ cuộn được (`msc`) còn phải NẰM TRONG Ô CỬA mới
     * tính: hàng bị cuộn khuất đã bị scissor cắt mất phần hình, nhưng ô bấm của
     * nó thì vẫn nằm đó — không chặn thì bấm vào khoảng trống ngay dưới bảng lại
     * nhận thưởng của một nhiệm vụ đang không nhìn thấy.
     */
    _pickHit: function (loc) {
        var s = this._msScroll;
        for (var i = 0; i < this._hit.length; i++) {
            var b = this._hit[i];
            if (loc.x < b.x || loc.x > b.x + b.w) continue;
            if (loc.y < b.y || loc.y > b.y + b.h) continue;
            if (b.msc && s && (loc.y < s.lo || loc.y > s.hi)) continue;
            return i;
        }
        return -1;
    },

    _initTouch: function () {
        var self = this;
        this._listener = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (touch) {
                if (self._introBusy) return false;
                var loc = touch.getLocation();
                var idx = self._pickHit(loc);

                // Chạm vào ô cửa bảng nhiệm vụ đang cuộn được: HOÃN lại, chưa bắn
                // hành động vội. Chưa biết đây là cú bấm hay cú kéo — bắn ngay thì
                // mỗi lần kéo bảng là nhận nhầm một phần thưởng.
                var s = self._msScroll;
                if (s && s.maxOff > 0 && loc.y >= s.lo && loc.y <= s.hi) {
                    self._msDrag = { y0: loc.y, off0: s.off, moved: false, idx: idx };
                    return true;
                }

                if (idx >= 0) {
                    var b = self._hit[idx];
                    self._onButton(b.act, b.arg, b);
                    return true;
                }
                return false;
            },
            onTouchMoved: function (touch) {
                var d = self._msDrag;
                if (!d) return;
                var dy = touch.getLocation().y - d.y0;
                // 8 điểm: dưới ngưỡng này thì coi là ngón tay rung lúc bấm, không
                // phải ý định kéo. Không có ngưỡng thì gần như không bấm nổi nút
                // nào trong bảng.
                if (Math.abs(dy) > 8) d.moved = true;
                if (d.moved) self._setMissionScroll(d.off0 + dy);
            },
            onTouchEnded: function (touch) {
                var d = self._msDrag;
                if (!d) return;
                self._msDrag = null;
                if (d.moved || d.idx < 0) return;
                var b = self._hit[d.idx];
                if (b) self._onButton(b.act, b.arg, b);
            },
            onTouchCancelled: function () { self._msDrag = null; }
        });
        cc.eventManager.addListener(this._listener, this);

        // Back cứng ở sảnh: bật đúng popup "EXIT GAME?" một lần. stopPropagation
        // chặn listener menu cố-định còn sót (fixed priority 1) khỏi bật popup thứ hai.
        this._keyListener = cc.EventListener.create({
            event: cc.EventListener.KEYBOARD,
            onKeyReleased: function (code, ev) {
                if (code !== cc.KEY.back && code !== cc.KEY.backspace && code !== cc.KEY.escape) return;
                if (ev && ev.stopPropagation) ev.stopPropagation();
                // Đang có lớp phủ (UPGRADES / điểm danh) mở đè lên sảnh: back
                // nghĩa là LÙI MỘT BƯỚC về sảnh, không phải thoát game. Lớp phủ
                // có listener riêng và bình thường nó nuốt phím trước; đây là
                // lưới hứng cho trường hợp nó không nhận được (thứ tự listener
                // scene-graph khác nhau giữa các bản engine). Không có lưới này
                // thì back trong màn UPGRADES bật popup thoát, bấm YES là văng
                // hẳn ra menu game — đúng lỗi đã gặp.
                if (self._closeOverlay()) return;
                _showExitPopup(self);
            }
        });
        cc.eventManager.addListener(this._keyListener, this);
    },

    /**
     * Đóng lớp phủ trên cùng nếu có. Trả về true nếu đã đóng được một lớp.
     *
     * Nhận diện bằng z-order (>=200, mốc dùng lúc addChild) — không dùng
     * instanceof để khỏi phải liệt kê từng lớp mỗi lần thêm màn phủ mới. Lớp nào
     * khai `_close` thì đóng (UPGRADES); lớp không khai thì chỉ NUỐT phím
     * (điểm danh — cố ý bắt người chơi bấm CLAIM mới cho đi). Cả hai đường đều
     * trả true: hễ còn lớp phủ thì back không bao giờ được bật popup thoát.
     */
    _closeOverlay: function () {
        var kids = this.getChildren();
        for (var i = kids.length - 1; i >= 0; i--) {
            var k = kids[i];
            if (!k || k.getLocalZOrder() < 200) continue;
            if (typeof k._close === 'function') k._close();
            return true;
        }
        return false;
    },

    _onButton: function (act, arg, hit) {
        switch (act) {
            case 'play':
                // PLAY không vào thẳng màn 1 nữa mà mở BẢN ĐỒ để chọn màn. Cùng
                // lối phủ như màn trang bị: một cc.Layer chồng lên sảnh ở z 210,
                // đóng lại thì sảnh tự vẽ lại (số sao có thể vừa đổi).
                var lo = this;
                this.addChild(new GalaxyWingMap(
                    function (stage) { lo._scene.startGame(stage); },
                    function () { lo._buildUI(); }), 210);
                break;
            case 'equip':
                var self = this;
                this.addChild(new GalaxyWingEquip(function () { self._buildUI(); }), 210);
                break;
            case 'claim':
                var reward = GWProfile.claimMission(arg);
                if (reward > 0) {
                    GalaxyWingSoundEngine.playCoin();
                    Analytics.logEvent('gw_mission_claim', 'count');
                    // Gold bay từ nút CLAIM về ô ví góc trên phải, có đuôi mờ.
                    var fx = hit ? hit.x + hit.w / 2 : this._W / 2;
                    var fy = hit ? hit.y + hit.h / 2 : this._H / 2;
                    this._flyCoins(fx, fy, Math.min(8, 3 + Math.round(reward / 40)));
                }
                this._buildUI();
                break;
            case 'claimAchi':
                var got = GWProfile.claimAchievement(arg);
                if (got > 0) {
                    GalaxyWingSoundEngine.playCoin();
                    Analytics.logEvent('gw_achi_claim', 'count');
                    var ax = hit ? hit.x + hit.w / 2 : this._W / 2;
                    var ay = hit ? hit.y + hit.h / 2 : this._H / 2;
                    this._flyCoins(ax, ay, Math.min(10, 4 + Math.round(got / 60)));
                }
                this._buildUI();
                break;
            case 'tabDaily':
                this._tab = 'daily';
                this._buildUI();
                break;
            case 'tabAwards':
                this._tab = 'awards';
                this._buildUI();
                break;
            case 'boost':
                this._buyBoost();
                break;
            case 'back':
                _showExitPopup(this);
                break;
        }
    },

    /**
     * Xem rewarded ad để nạp quà vào ván. Nhận thưởng -> bật cờ boost bền
     * (GWProfile); đóng ads -> vẽ lại sảnh và BÁO cho biết vừa được gì.
     *
     * Dựng lại ở khung hình SAU chứ không ngay trong callback của SDK quảng cáo.
     * Lúc callback chạy, activity quảng cáo còn đang tháo và context GL chưa
     * chắc đã trả về; ccui.Text dựng đúng lúc đó có lần ra một nhãn trống — đúng
     * hiện tượng "xem quảng cáo xong thỉnh thoảng mất text". Lùi một nhịp là
     * dựng trên context đã ổn định.
     */
    _buyBoost: function () {
        var self = this;
        MyGameAds.getInstance().showRewardedForReward(
            function () {
                GWProfile.grantLaunchBoost();
                GalaxyWingSoundEngine.playCoin();
                Analytics.logEvent('gw_boost_armed', 'count');
                self._boostToast = true;
            },
            function () {
                self.scheduleOnce(function () {
                    // Lần dựng này vẽ tàu ở bậc CHƯA boost: món quà còn phải bay
                    // lên tới nơi rồi tàu mới đổi (_upgradeTitleShip). Dựng sẵn
                    // tàu mới rồi mới cho quà bay tới là kể chuyện ngược — người
                    // chơi thấy kết quả trước cả nguyên nhân.
                    self._holdShipTier = !!self._boostToast;
                    self._buildUI();
                    self._holdShipTier = false;
                    if (self._boostToast) {
                        self._boostToast = false;
                        self._showBoostGrant();
                    }
                }, 0);
            });
    },

    /**
     * Khoe ba món vừa đổi được bằng quảng cáo: ba VẬT PHẨM THẬT nảy ra giữa
     * sảnh, đứng lại cho đọc, rồi bay về nút BOOST.
     *
     * Trước đây chỗ này chỉ có một dòng chữ trôi qua. Người chơi ngồi hết ba
     * mươi giây quảng cáo, quay lại thấy đúng một dòng chữ mờ dần ở giữa màn —
     * phản hồi mỏng hơn phần thưởng, và anh cũng báo là "xem xong không thấy
     * gì". Ba món hiện đúng hình vật phẩm rơi trong ván, nên lát vào ván nhìn
     * thấy chúng là nhận ra ngay.
     *
     * Bay LÊN TÀU TIÊU ĐỀ, và tàu đổi hình ngay lúc món đầu tiên chạm tới. Bản
     * trước bay về nút BOOST — đúng chỗ vừa đổi chữ sang POWER-UP READY, nhưng
     * hoá ra là chọn sai: quà bay vào một cái NÚT thì không nói được nó biến
     * thành cái gì, người chơi vẫn phải tự suy. Bay lên tàu rồi tàu lột xác
     * ngay tại chỗ thì câu chuyện tự khép: đây là đồ, đây là chỗ nó đi vào,
     * đây là kết quả.
     */
    _showBoostGrant: function () {
        var self = this;
        var toX = this._shipPos ? this._shipPos.x : this._W / 2;
        var toY = this._shipPos ? this._shipPos.y : this._H - 96;

        // Để NGUYÊN cỡ mặc định trong bảng GWAssets, không ghi đè tw cho to hơn:
        // ảnh gốc chỉ 59-86px bề ngang, phóng quá cỡ đó là vỡ nét ngay trên máy
        // (đúng cái anh đã bắt được hồi vật phẩm rơi trong ván). Muốn nhìn rõ thì
        // dùng cú nảy 1.25 lần trong chớp mắt chứ không nới cỡ đứng yên.
        //
        // Món +1 GUN dùng đúng sprite vật phẩm trong ván — nay là CON TÀU bậc kế
        // chứ không còn ngôi sao trắng, nên nó với con tàu tiêu đề nó bay tới là
        // cùng một hình: nhìn phát biết nâng cái gì.
        var nextTier = Math.min(GW_MAX_TIER, GWProfile.startTier() + 1);
        var items = [
            { make: function () { return GWAssets.makeTierPickup(nextTier); }, label: '+1 GUN' },
            { make: function () { return GWAssets.makeDronePickup();     }, label: '+1 DRONE' },
            { make: function () { return GWAssets.make('pickup_shield'); }, label: '+1 SHIELD' }
        ];

        var cx = this._W / 2, cy = this._H * 0.52, gap = 96;
        var hold = 0.9;
        var cardW = 320, cardH = 150;

        // Màn lọc tối phủ cả sảnh trong lúc khoe đồ. Sảnh đầy nút màu và bảng
        // nhiệm vụ, ba món nhỏ đặt lên đó bị chìm nghỉm; hạ sáng nền xuống là
        // mắt bám ngay vào cụm item mà không phải phóng to chúng lên cho vỡ nét.
        var veil = new cc.LayerColor(cc.color(4, 8, 22, 0), this._W, this._H);
        this.addChild(veil, 305);
        veil.runAction(cc.sequence(
            cc.fadeTo(0.18, 170),
            cc.delayTime(hold + 0.9),
            cc.fadeTo(0.30, 0),
            cc.removeSelf()
        ));

        // Tấm thẻ đặc phía sau cụm. Chỉ hạ sáng nền thôi chưa đủ: nút UPGRADES và
        // POWER-UP READY nằm đúng dải giữa sảnh, ba món với dòng chữ rơi chồng lên
        // chữ của hai nút đó, đọc ra hai tầng chữ đè nhau. Thẻ đặc cắt hẳn nền ra
        // khỏi vùng khoe quà, và biến ba món lơ lửng thành một bảng thưởng.
        // Thẻ vào/ra bằng PHÓNG TO chứ không bằng mờ dần: 9-slice ở bản JSB này là
        // lớp native, setOpacity trên nó không chắc thấm xuống ba mảnh viền (đã
        // dính đúng kiểu này với DrawNode). Phóng thì chắc chắn chạy. Đặt thẳng
        // trên thẻ được vì Scale9Sprite co bằng setContentSize, tỉ lệ vẫn là 1 —
        // không giẫm phải bẫy scaleTo ghi đè tỉ lệ như bên sprite vật phẩm.
        var card = GWUi.panelDark(cardW, cardH);
        card.setAnchorPoint(cc.p(0.5, 0.5));
        card.setPosition(cx, cy);
        card.setScale(0.6);
        this.addChild(card, 306);
        card.runAction(cc.sequence(
            cc.scaleTo(0.18, 1.0).easing(cc.easeBackOut()),
            cc.delayTime(hold + 0.9),
            cc.scaleTo(0.22, 0.6).easing(cc.easeBackIn()),
            cc.removeSelf()
        ));

        for (var i = 0; i < items.length; i++) {
            (function (it, i) {
                var sp;
                try { sp = it.make(); } catch (e) { return; }
                var sx = cx + (i - 1) * gap;

                // Sprite nằm trong một node BỌC, và hiệu ứng phóng chạy trên node
                // bọc chứ không chạy trên sprite. cc.scaleTo đặt tỉ lệ TUYỆT ĐỐI:
                // gọi thẳng lên sprite là nó ghi đè mất tỉ lệ co GWAssets đã tính
                // (pickup_tier ảnh gốc 232px, co còn 36) — món quà nở bung ra cỡ
                // gốc, che kín nửa sảnh.
                var holder = new cc.Node();
                holder.setPosition(sx, cy - 6);
                holder.setScale(0);
                sp.setPosition(0, 0);
                holder.addChild(sp);
                self.addChild(holder, 310);

                var lbl = new ccui.Text(it.label, GW_FONT, 13);
                lbl.setAnchorPoint(cc.p(0.5, 0.5));
                lbl.setPosition(sx, cy - 46);
                lbl.setColor(cc.color(255, 228, 150));
                lbl.setOpacity(0);
                self.addChild(lbl, 311);

                var appear = i * 0.13;
                holder.runAction(cc.sequence(
                    cc.delayTime(appear),
                    cc.scaleTo(0.22, 1.25).easing(cc.easeBackOut()),
                    cc.scaleTo(0.10, 1.0),
                    cc.delayTime(hold),
                    cc.spawn(cc.moveTo(0.45, cc.p(toX, toY)).easing(cc.easeIn(2)),
                             cc.scaleTo(0.45, 0.35)),
                    // Tàu lột xác đúng lúc món đầu tiên CHẠM TỚI, không phải lúc
                    // bấm nút: cùng lối với con số trên ví chỉ nhảy khi xu hạ cánh.
                    // Ba món cùng bay nên hàm tự chặn gọi lại lần hai.
                    cc.callFunc(function () { self._upgradeTitleShip(); }),
                    cc.removeSelf()
                ));
                lbl.runAction(cc.sequence(
                    cc.delayTime(appear + 0.22),
                    cc.fadeIn(0.15),
                    cc.delayTime(hold),
                    cc.fadeOut(0.25),
                    cc.removeSelf()
                ));
            })(items[i], i);
        }

        // Dòng chữ vẫn giữ, làm tiêu đề TRONG thẻ: nó nói được cái mà ba hình
        // không nói - rằng quà này dùng cho VÁN SAU chứ không phải ngay bây giờ.
        // Cỡ 14 chứ không 15 vì dòng này dài, phải nằm lọt bề ngang thẻ 320.
        var t = new ccui.Text('POWER-UP ARMED FOR NEXT RUN', GW_FONT, 14);
        t.setAnchorPoint(cc.p(0.5, 0.5));
        t.setPosition(cx, cy + cardH * 0.5 - 24);
        t.setColor(cc.color(255, 228, 150));
        t.setCascadeOpacityEnabled(true);
        t.setOpacity(0);
        this.addChild(t, 320);
        t.runAction(cc.sequence(
            cc.fadeIn(0.2), cc.delayTime(hold + 0.7), cc.fadeOut(0.35), cc.removeSelf()
        ));
    },

    /**
     * Đội hình tàu mà người chơi sẽ CẤT CÁNH với, tính đúng như GameLayer tính.
     *
     * Sảnh trước đây chỉ khoe mỗi thân tàu, mà thân tàu là một nửa sức mạnh: hai
     * con drone kèm hai bên bắn thêm hai làn đạn. Ai mua drone ở màn UPGRADES
     * xong quay ra sảnh thấy y hệt lúc chưa mua thì không tin là đã mua được.
     *
     * Luật nhân quà boost phải TRÙNG _applyLaunchBoost + _gainDrone bên
     * GameLayer, nếu không thì cái sảnh khoe một đằng vào trận ra một nẻo:
     *   - thân tàu lên một bậc (chặn ở GW_MAX_TIER),
     *   - còn chỗ trống thì THÊM một drone cấp 1,
     *   - hết chỗ thì NÂNG CẤP con yếu nhất (chặn ở GW_MAX_DRONE_LV).
     *
     * `changed` là chỉ số con drone vừa đổi (thêm mới hoặc lên cấp), để chỗ gọi
     * biết phải nhấn nháy con nào — đây chính là thứ người chơi kêu không thấy.
     * Không có gì đổi thì -1.
     */
    _titleShipState: function (forceBoost) {
        var tier = GWProfile.startTier();
        var lv = [];
        var n = Math.min(GW_MAX_DRONES, GWProfile.startDrones());
        for (var i = 0; i < n; i++) lv.push(1);   // drone mua sẵn luôn là cấp 1

        var changed = -1;
        if (forceBoost || (GWProfile.hasLaunchBoost() && !this._holdShipTier)) {
            tier = Math.min(GW_MAX_TIER, tier + 1);
            if (lv.length < GW_MAX_DRONES) {
                lv.push(1);
                changed = lv.length - 1;
            } else if (lv.length > 0) {
                var weak = 0;
                for (var j = 1; j < lv.length; j++) if (lv[j] < lv[weak]) weak = j;
                if (lv[weak] < GW_MAX_DRONE_LV) { lv[weak]++; changed = weak; }
            }
        }
        return { tier: tier, drones: lv, changed: changed };
    },

    /**
     * Dựng CỤM tàu tiêu đề (thân + drone) làm một node, tâm cụm ở (cx, cy).
     *
     * Gói cả cụm vào một node để mọi hiệu ứng — trượt băng lúc vào sảnh, cú nảy
     * lúc lên đời — tác động lên toàn đội hình một lượt, và để đổi đội hình chỉ
     * là dựng cụm mới rồi bỏ cụm cũ, khỏi phải gỡ từng mảnh.
     *
     * Mỗi sprite bọc trong một node riêng: cc.scaleTo đặt tỉ lệ TUYỆT ĐỐI, mà
     * sprite do GWAssets.make trả về đã mang sẵn tỉ lệ co từ tw — nhấn nháy
     * thẳng lên nó là ảnh bung về cỡ gốc (drone gốc 200+ điểm).
     *
     * try/catch từng món: thiếu một tấm ảnh thì mất đúng món đó, sảnh vẫn dựng
     * xong. Cụm này nằm ngay dưới tên game nên hỏng cả cụm là sảnh trông như lỗi.
     */
    _buildTitleShip: function (cx, cy, tw, forceBoost) {
        var g = new cc.Node();
        g.setPosition(cx, cy);

        var st = this._titleShipState(forceBoost);
        try {
            var ship = GWAssets.make(GWAssets.shipRole(st.tier), { tw: tw });
            ship.setPosition(0, 0);
            g.addChild(ship, 2);
        } catch (ex) { /* thiếu ảnh thân tàu thì tên game vẫn còn */ }

        // Drone kèm hai bên, hơi lùi về sau — đúng thế đứng trong trận
        // (GW_DRONE_OFFSET/GW_DRONE_HALF), và con đầu tiên ở BÊN TRÁI như
        // _addDroneSprite (side = idx % 2 === 0 ? -1 : 1).
        var dx = tw * 0.70, dw = Math.round(tw * 0.55);
        g.gwDrones = [];
        for (var i = 0; i < st.drones.length; i++) {
            try {
                var holder = new cc.Node();
                holder.setPosition((i % 2 === 0 ? -1 : 1) * dx, -tw * 0.06);
                var d = GWAssets.make(GWAssets.droneRole(st.drones[i]), { tw: dw });
                d.setPosition(0, 0);
                holder.addChild(d);
                g.addChild(holder, 1);
                g.gwDrones.push(holder);
            } catch (ex2) { g.gwDrones.push(null); }
        }
        g.gwChanged = st.changed;
        return g;
    },

    /**
     * Đổi cụm tàu tiêu đề sang đội hình vừa đổi được bằng quảng cáo, kèm cú nảy.
     *
     * Dựng lại CẢ CỤM chứ không chỉ thay mỗi thân tàu như bản cũ: quà boost gồm
     * một bậc thân tàu VÀ một con drone, mà bản cũ chỉ đổi thân — người chơi
     * thấy máy bay đổi hình còn drone thì không, tưởng mất quà. Con drone vừa
     * được thêm/lên cấp còn ăn thêm một cú nhấn nháy riêng sau khi cụm hạ cánh,
     * vì nó nhỏ và nằm ngoài rìa, lẫn vào cú nảy chung thì mắt không bắt kịp.
     *
     * Cụm mới thả THẲNG lên layer chứ không vào băng chrome: nó chỉ sống tới lần
     * _buildUI kế tiếp — lần đó cờ boost đã bật nên cụm dựng lại đúng đội hình
     * này — và _buildUI có một dòng gỡ riêng cho nó.
     */
    _upgradeTitleShip: function () {
        // Ba món cùng bay tới nên hàm này bị gọi ba lần; chỉ đổi một lần.
        if (this._shipSwapped || !this._shipPos) return;
        this._shipSwapped = true;

        var g = this._buildTitleShip(this._shipPos.x, this._shipPos.y,
                                     GW_TITLE_SHIP_TW, true);
        this.addChild(g, 312);
        this._shipSwap = g;

        // Cụm cũ ẩn đi chứ không gỡ: nó là con của chrome, _buildUI sẽ dọn.
        if (this._shipGroup) this._shipGroup.setVisible(false);

        g.setScale(0.55);
        g.runAction(cc.sequence(
            cc.scaleTo(0.16, 1.30).easing(cc.easeBackOut()),
            cc.scaleTo(0.14, 1.0)));

        // HẠ ĐỘ SÂU sau khi khoe xong. z 312 ở trên là để cụm tàu nổi lên trên
        // màn lọc tối (z 305) và tấm thẻ khoe quà (306) - nếu không thì cú lột
        // xác diễn ra sau tấm màn, người chơi không thấy gì.
        //
        // Nhưng cụm này SỐNG TỚI TẬN lần _buildUI kế tiếp, mà mở màn UPGRADES
        // không gọi _buildUI (nó chỉ chồng một lớp phủ z 210 lên sảnh). Để
        // nguyên 312 thì con tàu ngồi đè lên chính màn UPGRADES - đúng lỗi anh
        // thấy: vừa xem xong quảng cáo, vào nâng cấp là thấy tàu nằm trên bảng.
        //
        // 1.0 giây là mốc an toàn: màn lọc tối tan hết ở khoảng 0.61 giây sau
        // lúc này, cú nảy của drone xong ở 0.68. Hạ xuống 7 - trên hai lớp sảnh
        // (chrome 5, chữ 6) nên tàu vẫn hiện đủ, mà dưới xa mọi lớp phủ.
        g.runAction(cc.sequence(cc.delayTime(1.0), cc.callFunc(function () {
            g.setLocalZOrder(7);
        })));

        var dn = (g.gwChanged >= 0 && g.gwDrones) ? g.gwDrones[g.gwChanged] : null;
        if (dn) {
            var self = this;
            dn.setScale(0);
            dn.runAction(cc.sequence(
                // chờ hết cú nảy của cả cụm (0.30) rồi mới bung, để hai chuyển
                // động không chồng lên nhau thành một mớ rung
                cc.delayTime(0.34),
                cc.scaleTo(0.20, 1.45).easing(cc.easeBackOut()),
                cc.scaleTo(0.14, 1.0),
                cc.callFunc(function () {
                    try {
                        // toạ độ tia sáng tính trong hệ của LAYER, mà dn nằm
                        // trong cụm — cộng tâm cụm vào chỗ đứng của nó
                        GWAssets.burst('flash', self,
                            self._shipPos.x + dn.getPositionX(),
                            self._shipPos.y + dn.getPositionY(),
                            { scale: 0.9, z: 313 });
                    } catch (e) { /* không có ảnh flash thì thôi */ }
                })
            ));
        }

        try { GWAssets.burst('flash', this, this._shipPos.x, this._shipPos.y,
                             { scale: 1.6, z: 311 }); } catch (ex2) { /* không có ảnh flash thì thôi */ }
        GalaxyWingSoundEngine.playTierUp();
    },

    /**
     * Bầy xu BUNG RA tại (fromX,fromY), đứng lại một nhịp rồi mới bay về ô ví
     * (góc trên phải), mỗi xu kéo theo hai bản mờ chậm pha -> thành vệt đuôi mờ.
     * Vẽ thẳng lên layer sảnh ở z cao nên _buildUI (chỉ dọn _uiChrome/_uiTxt)
     * không xoá mất giữa chừng.
     *
     * Nhịp ĐỨNG LẠI (GW_COIN_HOLD) là phần thêm sau: bản cũ xu vọt đi ngay từ
     * khung hình đầu, mà lúc đó mắt còn đang ở chỗ ngón tay vừa bấm và popup
     * vừa đóng — nhìn lên chỉ kịp thấy vệt sáng đã ở góc màn. Cho chúng bung ra,
     * nảy một cái, đứng nửa giây thì mắt bắt kịp "mình vừa nhặt được cái này"
     * trước khi đường bay bắt đầu. Đúng nhịp mà game gacha nào cũng dùng.
     */
    _flyCoins: function (fromX, fromY, count) {
        var self = this;
        var toX = this._W - 130, toY = this._H - 33;     // vị trí xu trong ví (khớp _buildUI)
        count = Math.max(1, Math.min(10, count || 6));
        var dur = 0.55;
        var hold = 0.55;      // đứng lại bao lâu trước khi bay
        var pop  = 0.18;      // bung ra + nảy
        // Con số trên ví đợi xu HẠ CÁNH mới nhảy. Trước đây _buildUI đọc thẳng
        // GWProfile.coins() nên số đã cộng xong ngay lúc bấm CLAIM: bầy xu bay
        // về một ô đã hiện sẵn con số mới, mắt không nối được hai việc với nhau.
        this._coinPending = true;
        this.scheduleOnce(function () { self._coinLand(); },
            (count - 1) * 0.05 + hold + dur * 0.72);
        for (var i = 0; i < count; i++) {
            (function (i) {
                var delay = i * 0.05;
                // Chỗ bung ra toả theo hình tròn chứ không rắc ngẫu nhiên trong
                // một ô chữ nhật: toả tròn thì nhìn ra "nổ tung ra từ chỗ vừa
                // bấm", rắc trong ô thì ra "một vốc xu bị đổ".
                var ang = (i / count) * Math.PI * 2 + Math.random() * 0.5;
                var rad = 26 + Math.random() * 16;
                var sx = fromX + Math.cos(ang) * rad;
                var sy = fromY + Math.sin(ang) * rad * 0.6;
                // xu chính rõ + hai bản mờ trễ pha = đuôi mờ phía sau
                var ghosts = [
                    { op: 255, lag: 0.0 },
                    { op: 120, lag: 0.06 },
                    { op: 55,  lag: 0.12 }
                ];
                for (var g = 0; g < ghosts.length; g++) {
                    (function (gh, isMain) {
                        var c;
                        try { c = GWUi.coin(16); } catch (e) { return; }
                        c.setPosition(sx, sy);
                        self.addChild(c, 300);

                        // Chỉ xu CHÍNH hiện trong lúc đứng chờ. Hai bản mờ mà
                        // cũng hiện thì suốt nửa giây đứng yên chúng nằm chồng
                        // đúng lên xu chính, thành ra một cục xu dày cộm sáng
                        // hơn hẳn — đuôi mờ chỉ có nghĩa khi đang di chuyển.
                        var pre;
                        if (isMain) {
                            // GWUi.coin dùng setScale để co ảnh về 16px, nên tỉ
                            // lệ gốc KHÁC 1 — phải nhân vào, không được gán
                            // thẳng cc.scaleTo(…, 1.15) như node thường.
                            var s0 = c.getScale();
                            c.setScale(s0 * 0.2);
                            c.setOpacity(gh.op);
                            pre = cc.sequence(
                                cc.delayTime(delay),
                                cc.scaleTo(pop * 0.6, s0 * 1.25).easing(cc.easeOut(2)),
                                cc.scaleTo(pop * 0.4, s0).easing(cc.easeBackOut()),
                                cc.delayTime(hold - pop)
                            );
                        } else {
                            c.setOpacity(0);
                            pre = cc.sequence(
                                cc.delayTime(delay + hold + gh.lag),
                                cc.callFunc(function () { c.setOpacity(gh.op); })
                            );
                        }

                        c.runAction(cc.sequence(
                            pre,
                            cc.spawn(
                                // Vòng cung: xu vọt lên rồi mới quặt vào ví.
                                // Đường thẳng nhìn ra như bị hút, đường cong
                                // nhìn ra như được ném — nhẹ hơn, đỡ máy móc.
                                cc.bezierTo(dur, [
                                    cc.p(sx + (toX - sx) * 0.25, sy + 90),
                                    cc.p(sx + (toX - sx) * 0.75, toY + 60),
                                    cc.p(toX, toY)
                                ]),
                                cc.sequence(cc.delayTime(dur * 0.6),
                                    cc.fadeOut(dur * 0.4))
                            ),
                            cc.removeSelf()
                        ));
                    })(ghosts[g], g === 0);
                }
            })(i);
        }
    },

    /**
     * Xu đã tới ví: giật ô ví một cái rồi cho con số BÒ lên số mới.
     *
     * Trước đây chỗ này chỉ gán thẳng chuỗi số rồi nảy nhãn. Nảy nhãn báo được
     * "có gì đó vừa đổi" nhưng không báo được ĐỔI BAO NHIÊU — mắt đọc số cũ ở
     * khung hình này, số mới ở khung hình sau, còn phần thưởng thì phải tự trừ
     * trong đầu. Số bò lên thì chính quãng bò là phần thưởng, đọc ra ngay.
     */
    _coinLand: function () {
        this._coinPending = false;
        this._shakeWallet();
        this._rollCoinTo(GWProfile.coins());
    },

    /**
     * Giật ô ví. Ba mảnh (pill, xu, số) giật CÙNG một đường nên nhìn ra là cả ô
     * bị nện chứ không phải ba thứ rung rời rạc.
     *
     * Dịch bằng moveBy chứ không moveTo, và tổng các bước đúng bằng không nên
     * kết thúc là về đúng chỗ cũ; _wallet còn giữ chỗ đứng gốc để kéo về khi
     * cú giật này chen ngang một cú giật trước còn dở.
     */
    _shakeWallet: function () {
        var parts = this._wallet;
        if (!parts || !parts.length) return;
        var steps = [
            [0, 6], [-5, -9], [6, 7], [-4, -5], [3, 1]
        ];
        for (var i = 0; i < parts.length; i++) {
            var p = parts[i];
            if (!p.n || !p.n.getParent()) continue;
            p.n.stopAllActions();
            p.n.setPosition(p.x, p.y);
            var seq = [];
            for (var s = 0; s < steps.length; s++) {
                seq.push(cc.moveBy(s === 0 ? 0.04 : 0.05, cc.p(steps[s][0], steps[s][1])));
            }
            p.n.runAction(cc.sequence(seq));
        }
    },

    /**
     * Cho con số trên ví bò từ chỗ đang hiện tới `target`.
     *
     * Thời lượng bám theo lượng chênh nhưng chặn trong 0.35..0.9 giây: nhận 20
     * xu mà bò đúng bằng thời gian nhận 2000 xu thì món nhỏ lê thê, còn bò theo
     * đúng tỉ lệ thì món to mất mấy giây — người chơi đã bấm sang màn khác, chỗ
     * chạy số diễn cho ghế trống.
     *
     * Bò bằng `update` của sảnh (đã scheduleUpdate sẵn cho nền) chứ không bằng
     * cc.ActionInterval: nhãn là ccui.Text, giá trị cần đổi là CHUỖI, không có
     * action nào nội suy chuỗi được.
     */
    _rollCoinTo: function (target) {
        this._coinShown = Math.round(this._coinShown);
        if (!this._coinLbl || target === this._coinShown) {
            this._coinShown = target;
            this._coinRoll = null;
            if (this._coinLbl) this._coinLbl.setString('' + target);
            return;
        }
        var diff = Math.abs(target - this._coinShown);
        this._coinRoll = {
            from: this._coinShown,
            to: target,
            t: 0,
            dur: Math.max(0.35, Math.min(0.9, 0.30 + diff * 0.004))
        };
    },

    /** Một nhịp của cú bò số; gọi từ update. */
    _tickCoinRoll: function (dt) {
        var r = this._coinRoll;
        if (!r) return;
        // Nhãn bị dựng lại (đổi tab, mua đồ) thì bỏ cú bò: _buildUI đã in số
        // thật lên rồi, bò tiếp là kéo ngược con số về chỗ cũ.
        if (!this._coinLbl || !this._coinLbl.getParent()) { this._coinRoll = null; return; }
        r.t += dt;
        var k = Math.min(1, r.t / r.dur);
        // easeOut bậc hai: chạy vọt lúc đầu rồi thắng dần về đích. Chạy đều thì
        // đoạn cuối trông như treo máy, mắt chờ mãi mới thấy nó dừng.
        k = 1 - (1 - k) * (1 - k);
        this._coinShown = Math.round(r.from + (r.to - r.from) * k);
        this._coinLbl.setString('' + this._coinShown);
        if (r.t >= r.dur) {
            this._coinShown = r.to;
            this._coinLbl.setString('' + r.to);
            this._coinRoll = null;
            // Cái nảy chốt hạ, đặt Ở CUỐI cú bò chứ không ở đầu: nó là dấu chấm
            // câu "xong, đây là số của anh", để ở đầu thì nó nảy trong lúc số
            // còn đang chạy, hai chuyển động chồng nhau thành nhiễu.
            this._coinLbl.stopAllActions();
            this._coinLbl.setScale(1);
            this._coinLbl.runAction(cc.sequence(
                cc.scaleTo(0.09, 1.30),
                cc.scaleTo(0.15, 1.0).easing(cc.easeBackOut())
            ));
        }
    }
});


/**
 * GalaxyWingDaily — popup điểm danh hàng ngày.
 *
 * Hiện dãy 7 ô thưởng, ô hôm nay sáng lên. Hai nút: CLAIM nhận thường, hoặc
 * CLAIM x2 xem quảng cáo nhân đôi (chỉ hiện khi có rewarded sẵn). onDone gọi lại
 * để Lobby vẽ lại ví coin. Chrome dùng ẢNH THẬT (GWUi), không vẽ tay.
 */
var GalaxyWingDaily = cc.Layer.extend({

    ctor: function (onDone) {
        this._super();
        var size = cc.winSize;
        this._W = size.width;
        this._H = size.height;
        this._onDone = onDone || function () {};
        this._hit = [];
        this._claimed = false;

        this._dim = new cc.DrawNode();   // chỉ nền mờ là DrawNode
        this.addChild(this._dim, 0);
        this._chrome = new cc.Node(); this.addChild(this._chrome, 1);
        this._txt = new cc.Node();    this.addChild(this._txt, 2);

        var self = this;
        GWUi.preload(function () { self._build(); });
        this._initTouch();
        return true;
    },

    _build: function () {
        var W = this._W, H = this._H;
        this._dim.clear();
        this._chrome.removeAllChildren();
        this._txt.removeAllChildren();
        this._hit = [];

        // nền mờ
        this._dim.drawSolidRect(cc.p(0, 0), cc.p(W, H), cc.color(0, 0, 0, 225));

        // khung giữa (panel xanh thật)
        var pw = Math.min(W - 30, 460), ph = 300;
        var px = (W - pw) / 2, py = (H - ph) / 2;
        this._panel(px, py, pw, ph);

        var st = GWProfile.dailyStatus();
        var rewards = GWProfile.dailyRewards();

        this._label('DAILY CHECK-IN', W / 2, py + ph - 30, 22, cc.color(255, 220, 120), GW_FONT_TITLE);
        this._label('DAY ' + st.day + '   STREAK ' + st.streak, W / 2, py + ph - 58, 14,
            cc.color(170, 200, 255));

        // dãy 7 ô thưởng — ô thật, ô hôm nay đóng khung vàng, xu thật
        var cols = rewards.length;
        var cellGap = 6;
        var cellW = Math.floor((pw - 28 - cellGap * (cols - 1)) / cols);
        var cellH = 74;
        var cy = py + ph - 168;
        var startX = px + 14;
        for (var i = 0; i < cols; i++) {
            var cxp = startX + i * (cellW + cellGap);
            var isToday = (i + 1 === st.day);
            this._reward(cxp, cy, cellW, cellH, isToday);
            this._label('D' + (i + 1), cxp + cellW / 2, cy + cellH - 12, 11,
                isToday ? cc.color(255, 235, 150) : cc.color(190, 200, 220));
            this._coin(cxp + cellW / 2, cy + cellH * 0.46, cellW * 0.55);
            this._label('' + rewards[i], cxp + cellW / 2, cy + 12, 12, cc.color(255, 230, 150));
            // Nhớ chỗ xu của ĐÚNG ô hôm nay: nhận xong bầy xu xuất phát từ đây
            // bay lên ví. Bay từ nút CLAIM thì không nói được là nhận của ngày nào.
            if (isToday) this._todayCoin = cc.p(cxp + cellW / 2, cy + cellH * 0.46);
        }

        // nút nhận — hai nút căn ĐỐI XỨNG quanh tâm panel. Bản cũ tính tâm nút
        // bằng W/2 ± bw/2 ∓ hằng số lẻ (96/84) nên nút xanh tràn hẳn ra mép trái
        // panel. Nay hai nút rộng bw, cách nhau gap, khối gộp căn giữa W/2.
        var reward = st.reward;
        var bh = 50, by = py + 30;
        var canAd = MyGameAds.getInstance().isRewardedForRewardReady();
        if (canAd) {
            var bw = 158, gap = 14, half = (bw + gap) / 2;
            this._btn('green', W / 2 - half, by, bw, bh, 'CLAIM +' + reward, 'claim1');
            // Bỏ chữ "AD" khỏi nhãn: icon cuộn phim đã nói đúng chuyện đó rồi,
            // giữ lại thì nút rộng 158px không đủ chỗ cho cả ba món.
            this._btn('gold',  W / 2 + half, by, bw, bh, 'x2 +' + (reward * 2), 'claim2', true);
        } else {
            this._btn('green', W / 2, by, 190, bh, 'CLAIM  +' + reward, 'claim1');
        }

        this._popIn();
    },

    /**
     * Popup nảy vào màn thay vì hiện đứng sẵn.
     *
     * Phóng từ tâm màn: node chrome/txt không có contentSize nên mỏ neo vô
     * nghĩa, phải tự dời gốc — con ở (x,y) với tỉ lệ s rơi vào (node.x + s·x).
     * Muốn tâm C đứng yên thì node.pos phải là C·(1−s). Cho vị trí và tỉ lệ
     * chạy cùng một hàm easing thì hệ thức đó đúng ở MỌI khung hình chứ không
     * riêng lúc đầu và lúc cuối, nên khung không bị trượt khỏi tâm giữa chừng.
     *
     * Nền mờ không tham gia: nó là DrawNode phủ kín màn, phóng nó là hở bốn mép.
     */
    _popIn: function () {
        if (this._poppedIn) return;
        this._poppedIn = true;

        var self = this;
        this._popBusy = true;
        this.scheduleOnce(function () { self._popBusy = false; }, 0.32);

        var s0 = 0.62;
        var c = cc.p(this._W / 2 * (1 - s0), this._H / 2 * (1 - s0));
        var pair = [this._chrome, this._txt];
        for (var i = 0; i < pair.length; i++) {
            pair[i].setScale(s0);
            pair[i].setPosition(c.x, c.y);
            pair[i].runAction(cc.spawn(
                cc.scaleTo(0.30, 1).easing(cc.easeBackOut()),
                cc.moveTo(0.30, 0, 0).easing(cc.easeBackOut())
            ));
        }
    },

    // ── tiện ích dựng chrome ────────────────────────────────────────────
    _panel: function (x, y, w, h) {
        var s = GWUi.panel(w, h);
        s.setAnchorPoint(cc.p(0, 0));
        s.setPosition(x, y);
        this._chrome.addChild(s);
    },
    _reward: function (x, y, w, h, today) {
        // Cùng một ô thưởng cho mọi ngày; ô HÔM NAY tô sáng vàng để nổi bật
        // (khung vàng composite cũ bị loại vì rách viền khi co nhỏ).
        var s = GWUi.reward(w, h);
        if (today) s.setColor(cc.color(255, 225, 140));
        s.setAnchorPoint(cc.p(0, 0));
        s.setPosition(x, y);
        this._chrome.addChild(s);
    },
    _coin: function (cx, cy, size) {
        var s = GWUi.coin(size);
        s.setPosition(cx, cy);
        this._chrome.addChild(s);
    },

    _label: function (str, x, y, size, color, font) {
        var t = new ccui.Text(str, font || GW_FONT, size);
        t.setAnchorPoint(cc.p(0.5, 0.5));
        t.setPosition(x, y);
        if (color) t.setColor(color);
        this._txt.addChild(t);
    },

    /**
     * nút popup: tâm ngang tại `cx`... thực ra nhận x-trái để khớp layout cũ.
     *
     * `ad` bật thì nhãn có icon cuộn phim đứng trước — cùng ký hiệu với nút
     * FREE POWER-UP ngoài sảnh, để hai chỗ đổi quảng cáo lấy quà nhìn ra là
     * cùng một loại giao dịch.
     */
    _btn: function (kind, cx, y, w, h, label, act, ad) {
        var s = (kind === 'gold') ? GWUi.btnGold(w, h) : GWUi.btnGreen(w, h);
        s.setAnchorPoint(cc.p(0.5, 0));
        s.setPosition(cx, y);
        this._chrome.addChild(s);
        var lblY = y + h / 2;
        var done = false;
        if (ad) {
            try {
                this._txt.addChild(GWUi.adLabel(label, GW_FONT, 16, cx, lblY,
                    cc.color(255, 255, 255)));
                done = true;
            } catch (ex) { done = false; }
        }
        if (!done) this._label(label, cx, lblY, 16, cc.color(255, 255, 255));
        this._hit.push({ x: cx - w / 2, y: y, w: w, h: h, act: act });
    },

    _initTouch: function () {
        var self = this;
        this._listener = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (touch, event) {
                // Chặn cứng thay vì trông vào swallowTouches: _finish() gỡ chính
                // listener này ngay giữa lúc nó đang chạy, mà cocos chỉ nuốt chạm
                // khi listener còn _isRegistered. Thiếu dòng này thì cú bấm CLAIM
                // đóng popup xong còn bấm xuyên trúng nút của Sảnh nằm ngay dưới.
                if (event && event.stopPropagation) event.stopPropagation();
                if (self._claimed) return true;
                // Khoá chạm trong lúc popup còn đang nảy vào: ô bấm ghi theo chỗ
                // đứng CUỐI, mà khung thì còn đang phóng dở - bấm lúc này là trúng
                // nút ở chỗ mắt chưa thấy nó.
                if (self._popBusy) return true;
                var loc = touch.getLocation();
                for (var i = 0; i < self._hit.length; i++) {
                    var b = self._hit[i];
                    if (loc.x >= b.x && loc.x <= b.x + b.w &&
                        loc.y >= b.y && loc.y <= b.y + b.h) {
                        self._onButton(b.act);
                        return true;
                    }
                }
                return true;   // nuốt chạm ngoài nút: bắt buộc bấm một trong hai
            }
        });
        cc.eventManager.addListener(this._listener, this);

        // Back cứng khi popup điểm danh đang mở: NUỐT, không cho lọt xuống bật
        // popup "EXIT GAME?". Người chơi buộc bấm CLAIM để đóng.
        this._keyListener = cc.EventListener.create({
            event: cc.EventListener.KEYBOARD,
            onKeyReleased: function (code, ev) {
                if (code === cc.KEY.back || code === cc.KEY.backspace || code === cc.KEY.escape) {
                    if (ev && ev.stopPropagation) ev.stopPropagation();
                }
            }
        });
        cc.eventManager.addListener(this._keyListener, this);
    },

    _onButton: function (act) {
        var self = this;
        if (act === 'claim1') {
            var got = GWProfile.claimDaily(false);
            GalaxyWingSoundEngine.playCoin();
            Analytics.logEvent('gw_daily_claim', 'count');
            this._finish(got);
            return;
        }
        // claim2: xem ads nhân đôi. Chốt tiêu điểm danh chỉ khi có thưởng thật.
        this._claimed = true;
        var settled = false;
        var rewarded = false;
        // Thân hàm đi qua CasualAds.afterAd: _finish gỡ popup rồi cho xu bay về
        // ví, mà chạy ngay trong callback đóng quảng cáo thì ngữ cảnh GL có thể
        // chưa về. Xem chú thích dài ở CasualAds.afterAd (#535) — cùng một bệnh
        // với chỗ _buyBoost đã vá bằng scheduleOnce ở trên.
        var settle = function () {
            if (settled) return;
            settled = true;
            CasualAds.afterAd(function () {
                if (rewarded) {
                    var got = GWProfile.claimDaily(true);
                    GalaxyWingSoundEngine.playCoin();
                    Analytics.logEvent('gw_daily_claim_x2', 'count');
                    self._finish(got);
                } else {
                    self._claimed = false;
                }
            });
        };
        var shown = MyGameAds.getInstance().showRewardedForReward(
            function () { rewarded = true; }, settle);
        if (!shown) { this._claimed = false; }
    },

    _finish: function (got) {
        this._claimed = true;
        if (this._listener) { cc.eventManager.removeListener(this._listener); this._listener = null; }
        if (this._keyListener) { cc.eventManager.removeListener(this._keyListener); this._keyListener = null; }

        // Lấy sảnh TRƯỚC khi tự gỡ mình ra: sau removeFromParent thì getParent()
        // trả null, không còn chỗ nào thả bầy xu.
        var lobby = this.getParent();
        var from = this._todayCoin;
        this.removeFromParent();

        // Thả xu TRƯỚC _onDone: _onDone dựng lại sảnh, mà _flyCoins mới là chỗ
        // hạ cờ giữ số coin đứng yên. Gọi ngược lại là ví nhảy số ngay lúc bầy
        // xu còn chưa rời ô ngày hôm nay.
        if (lobby && from && got > 0 && lobby._flyCoins) {
            lobby._flyCoins(from.x, from.y, Math.min(10, 4 + Math.round(got / 40)));
        }
        this._onDone();
    }
});
