/**
 * BlockBlastLobby.js — SẢNH của Block Rush, chia THẺ (tab) như sảnh 7x7.
 *
 * VÌ SAO BỎ SẢNH MỘT TRANG. Bản trước nhét cả ba khối nội dung (PLAY, nhiệm vụ,
 * skin) vào cùng một trang rồi co giãn mọi khoảng cách theo chiều cao màn. Nó
 * chạy được, nhưng mỗi khối thêm vào là một lần cả trang phải bóp lại, và trên
 * máy 4:3 thì nút PLAY — thứ 90% lượt mở sảnh cần tới — bị đẩy lên giữa màn,
 * nằm lẫn giữa hai danh sách. Chia thẻ thì mỗi trang chỉ lo đúng việc của nó và
 * nút PLAY luôn ở một chỗ.
 *
 * BA THẺ, không phải bốn. MISSIONS / HOME / SKINS, HOME ở giữa vì nó là trang
 * mặc định và là trang được bấm lại nhiều nhất. Điểm danh KHÔNG có thẻ riêng:
 * nó là việc làm một lần mỗi ngày rồi thôi, popup tự bật lúc mở sảnh đã lo xong
 * — cho nó một thẻ là hai mươi ba tiếng còn lại trong ngày thẻ đó rỗng. Đường
 * mở lại popup nằm ở dòng đầu trang MISSIONS, cho người lỡ đóng nó.
 *
 * ĐÂY LÀ TAB THẬT, không phải popup: bấm thẻ là đổi hẳn nội dung của trang, thẻ
 * đang mở nằm lại trên thanh và sáng lên. Không có lớp phủ nào chồng lên sảnh,
 * nên không có cái bẫy "bấm ra ngoài để đóng" mà người chơi phải đoán.
 *
 * Popup điểm danh (BlockBlastDaily) vẫn nằm cuối file này.
 */

var BlockBlastLobby = cc.Layer.extend({

    ctor: function (scene) {
        this._super();
        var size = cc.winSize;
        this._W = size.width;
        this._H = size.height;
        this._scene = scene;
        this._uiFont = BB_FONT;   // popup thoát dùng chung (Popups.js) đọc font này
        this._hit = [];
        this._page = 'menu';      // 'menu' | 'mission' | 'skins'

        // Banner neo TRÊN nên mọi thứ ghim theo đỉnh phải hạ xuống đúng chừng
        // này. Giữ thành một biến riêng (_top) thay vì trừ tay ở từng chỗ: sảnh
        // có gần hai chục toạ độ tính từ đỉnh, quên một chỗ là một nút chui vào
        // dưới quảng cáo.
        this._bannerH = 0;
        this._top = this._H;

        // Ví: số ĐANG hiện tách khỏi số THẬT trong profile. Lúc nhận thưởng,
        // profile cộng ngay còn nhãn phải đợi xu bay tới nơi mới nhảy — xem
        // _flyCoins. Không có hai biến này thì _buildUI đọc phải undefined.
        this._coinShown = BBProfile.coins();
        this._coinPending = false;
        this._coinRoll = null;
        this.scheduleUpdate();      // chỉ để chạy cú bò số trên ví

        // Nền sáng theo đúng bản gốc (xem BBTheme). Sảnh và ván chơi PHẢI cùng
        // tông: bản trước sảnh đen còn bàn cờ xanh, mỗi lần bấm PLAY là màn hình
        // nhảy tông một cái, đọc ra như hai game khác nhau dán vào nhau.
        // Nền vẽ lại mỗi lần _buildUI vì đổi skin là đổi luôn tông phòng —
        // người chơi phải THẤY ngay trong sảnh thứ mình vừa mua.
        this._bgDn = new cc.DrawNode();
        this.addChild(this._bgDn, -10);
        var th0 = bbSkinTheme();
        bbApplyTheme(th0);
        bbDrawPageBg(this._bgDn, this._W, this._H, th0);

        this._dn = new cc.DrawNode();
        this.addChild(this._dn, 1);
        this._txt = new cc.Node();
        this.addChild(this._txt, 2);
        this._icons = new cc.Node();
        this.addChild(this._icons, 3);

        BlockBlastSoundEngine.init();
        BBProfile.ensureMissions();

        // Xem trước skin bằng CHÍNH sprite khối của ván chơi, nên phải đợi ảnh
        // xong mới vẽ được — giống GalaxyWingLobby.
        var self = this;
        BBAssets.preload(function () {
            self._ready = true;
            self._buildUI();
            if (BBProfile.dailyStatus().canClaim) {
                self.addChild(new BlockBlastDaily(function () { self._buildUI(); }), 200);
            }
        });

        this._initTouch();
        return true;
    },

    /**
     * Banner neo TRÊN, cùng một lý do như trong ván chơi (xem CasualAds): mép
     * dưới màn dọc là chỗ ngón tay nằm, và ở sảnh này mép dưới còn là thanh thẻ.
     *
     * Sảnh CŨNG phải gắn banner chứ không chỉ ván chơi, và đây là chỗ dễ bỏ sót:
     * CasualAds.detachBanner chỉ gỡ cái listener chiều cao, nó KHÔNG ẩn banner.
     * Nên khi người chơi bấm BACK từ ván về sảnh, banner vẫn còn nguyên trên
     * màn. Sảnh mà không biết chuyện đó thì nút BACK và ví coin của nó nằm lọt
     * dưới quảng cáo, không bấm được. (Ra hẳn cổng game thì GUIs.js gọi
     * hideBanner trong onEnter của nó, nên đường đó đã sạch.)
     */
    onEnter: function () {
        this._super();
        CasualAds.attachBanner(this, 'BlockBlast', this._onBannerHeight.bind(this));
    },

    onExit: function () {
        CasualAds.detachBanner(this);
        this._super();
    },

    _onBannerHeight: function () {
        // Hỏi lại chiều cao thay vì dùng tham số — xem chú thích dài ở
        // BlockBlastGameLayer._onBannerHeight: lần gọi đầu và những lần sau
        // truyền vào HAI ĐƠN VỊ khác nhau.
        var h = CasualAds.bannerHeight() || 0;
        if (h === this._bannerH) return;
        this._bannerH = h;
        this._top = this._H - h;
        // Dựng lại cả sảnh. Ở đây rẻ hẳn so với trong ván chơi: sảnh vốn đã dựng
        // lại toàn bộ sau MỖI cú bấm (mua skin, nhận thưởng, đổi thẻ), nên
        // đường này đã được đi qua hàng chục lần mỗi phiên.
        if (this._ready) this._buildUI();
    },

    _buildUI: function () {
        var W = this._W;
        this._dn.clear();
        this._txt.removeAllChildren();
        this._icons.removeAllChildren();
        this._hit = [];
        // Vẽ lại nền theo skin đang chọn: bấm SELECT xong phải thấy cả sảnh đổi
        // tông ngay, không phải vào ván mới biết mình mua được gì.
        //
        // Nền vẽ theo chiều cao THẬT (_H) chứ không theo _top: dải màu phải phủ
        // kín màn, phần bị banner che là việc của banner.
        this._bgDn.clear();
        var thNow = bbSkinTheme();
        bbApplyTheme(thNow);
        bbDrawPageBg(this._bgDn, W, this._H, thNow);

        var navH = this._navBar();
        this._topBar();

        if (this._page === 'mission')    this._pageMissions(navH);
        else if (this._page === 'skins') this._pageSkins(navH);
        else                             this._pageMenu(navH);
    },

    /**
     * Thanh thẻ dưới đáy. Trả về chiều cao để trang biết đáy vùng nội dung ở đâu.
     *
     * Ở ĐÁY chứ không ở đỉnh: ngón cái với tới đáy dễ nhất, và đỉnh đã có thanh
     * BACK + ví, chồng thêm thẻ nữa là ba tầng thanh trên một màn dọc.
     *
     * Thẻ đang mở được đánh dấu bằng BA thứ cùng lúc (nền sáng hơn, chữ vàng,
     * vạch 4 px trên mép). Một dấu hiệu là không đủ: nền sáng thì trên máy ngoài
     * nắng gần như không phân biệt được, còn màu chữ thì người mù màu đỏ-lục đọc
     * ra hai chữ giống nhau. Vạch thì ai cũng thấy.
     */
    _navBar: function () {
        var W = this._W, h = 66;
        var tabs = [{ id: 'mission', label: 'MISSIONS' },
                    { id: 'menu',    label: 'HOME' },
                    { id: 'skins',   label: 'SKINS' }];
        var tw = Math.floor(W / tabs.length);

        this._dn.drawSolidRect(cc.p(0, 0), cc.p(W, h), BBCol.navBar);
        this._dn.drawSolidRect(cc.p(0, h - 1), cc.p(W, h), BBCol.navEdge);

        // Icon trên, chữ dưới — thanh cao thêm 8 px so với bản chỉ có chữ. Xếp
        // icon CẠNH chữ thì mỗi thẻ chỉ còn chưa tới 60 px bề ngang cho cả cụm,
        // mà 'MISSIONS' cỡ 15 đã ăn gần hết chỗ đó rồi.
        var iconCY = 42, labelCY = 15;

        for (var i = 0; i < tabs.length; i++) {
            var x = i * tw, w = (i === tabs.length - 1) ? (W - x) : tw;
            var cx = x + w / 2;
            var sel = (this._page === tabs[i].id);
            var col = sel ? BBTheme.goldSoft : BBTheme.textDim;
            if (sel) {
                this._dn.drawSolidRect(cc.p(x, 0), cc.p(x + w, h), BBTheme.panelLit);
                this._dn.drawSolidRect(cc.p(x, h - 4), cc.p(x + w, h), BBTheme.gold);
            }
            this._tabIcon(tabs[i].id, cx, iconCY, sel ? 23 : 21, col);
            this._label(tabs[i].label, cx, labelCY, sel ? 14 : 13, col);

            // Chấm vàng khi có nhiệm vụ nhận được: thẻ nào cũng GIẤU nội dung
            // của nó đi, nên phải có đường báo "trong này có tiền đang chờ",
            // không thì người chơi chẳng có lý do gì mở thẻ MISSIONS ra xem.
            // Ghim vào GÓC ICON như huy hiệu thông báo trên điện thoại, chứ
            // không thả lửng giữa thẻ như bản trước.
            if (tabs[i].id === 'mission' && this._missionReady()) {
                this._dn.drawDot(cc.p(cx + 14, iconCY + 11), 5.5, BBTheme.gold);
            }
            this._hit.push({ x: x, y: 0, w: w, h: h, act: 'page:' + tabs[i].id });
        }
        return h;
    },

    /**
     * Icon của một thẻ, vẽ thẳng bằng DrawNode.
     *
     * Vẽ tay chứ không dùng ảnh: res/BlockBlast là bộ khối + bàn cờ của bản gốc,
     * trong đó không có icon giao diện nào, mà thêm ba file PNG vào gói CDN chỉ
     * để lấy ba hình 20 px thì không đáng.
     *
     * Cả ba đều là nét mảnh cùng MỘT màu với chữ ngay dưới — icon nhiều màu thì
     * ba thẻ đánh nhau về độ chú ý, mà thẻ đang mở đã có ba dấu hiệu riêng rồi
     * (nền sáng, chữ vàng, vạch trên mép).
     *
     * Mọi mảng tô đều là đa giác LỒI: drawPoly tô bằng quạt tam giác nên đa giác
     * lõm ra hình rách, và drawSolidPoly thì bản JSB này không có.
     */
    _tabIcon: function (id, cx, cy, s, col) {
        var dn = this._dn, hollow = BBCol.hollow;
        var frame = function (x0, y0, x1, y1, lw) {
            dn.drawPoly([cc.p(x0, y0), cc.p(x1, y0), cc.p(x1, y1), cc.p(x0, y1)],
                        hollow, lw, col);
        };

        if (id === 'menu') {
            // Ngôi nhà: mái đặc, thân rỗng, cửa đặc.
            var r = s * 0.5, eave = cy + s * 0.06;
            dn.drawPoly([cc.p(cx - r, eave), cc.p(cx, cy + r), cc.p(cx + r, eave)],
                        col, 0, col);
            frame(cx - r * 0.76, cy - r, cx + r * 0.76, eave, 2);
            dn.drawSolidRect(cc.p(cx - s * 0.12, cy - r),
                             cc.p(cx + s * 0.12, cy - r * 0.12), col);
        } else if (id === 'mission') {
            // Tờ nhiệm vụ: khung rỗng, ba dòng, mỗi dòng một dấu đầu dòng.
            var hw = s * 0.40, hh = s * 0.50;
            frame(cx - hw, cy - hh, cx + hw, cy + hh, 2);
            for (var k = 0; k < 3; k++) {
                var ly = cy + hh - s * 0.26 - k * s * 0.24;
                dn.drawSolidRect(cc.p(cx - hw + s * 0.10, ly - 1.2),
                                 cc.p(cx - hw + s * 0.22, ly + 1.2), col);
                dn.drawSolidRect(cc.p(cx - hw + s * 0.30, ly - 1.2),
                                 cc.p(cx + hw - s * 0.10, ly + 1.2), col);
            }
        } else {
            // Bảng skin: bốn ô 2x2, hai đặc hai rỗng xen kẽ — đọc ra "đổi hoạ
            // tiết cho khối", đúng thứ thẻ này bán.
            var q = s * 0.22, g = s * 0.06;
            for (var rr = 0; rr < 2; rr++) {
                for (var cc2 = 0; cc2 < 2; cc2++) {
                    var ox = cx + (cc2 ? 1 : -1) * (q + g);
                    var oy = cy + (rr ? 1 : -1) * (q + g);
                    if ((rr + cc2) % 2 === 0)
                        dn.drawSolidRect(cc.p(ox - q, oy - q), cc.p(ox + q, oy + q), col);
                    else
                        frame(ox - q, oy - q, ox + q, oy + q, 1.6);
                }
            }
        }
    },

    /** Có ít nhất một nhiệm vụ đã xong mà chưa bấm nhận. */
    _missionReady: function () {
        var ms = BBProfile.missions();
        for (var i = 0; i < ms.length; i++) {
            if (!ms[i].claimed && ms[i].prog >= ms[i].target) return true;
        }
        return false;
    },

    /** Thanh trên: BACK, ví coin, tên trang. Giống nhau ở cả ba thẻ. */
    _topBar: function () {
        var W = this._W, top = this._top;

        this._button(8, top - 44, 90, 36, BBTheme.panel, '< BACK',
                     BBTheme.text, 'back', 16);
        this._pill(W - 150, top - 44, 140, 36);
        var coin = BBAssets.makeCoin(20);
        coin.setPosition(W - 130, top - 26);
        coin.stopAllActions();
        this._icons.addChild(coin);
        // Nhãn coin giữ tham chiếu: lúc nhận thưởng, con số phải ĐỢI xu bay tới
        // nơi mới nhảy (xem _flyCoins/_coinLand), nên không được vẽ rồi quên.
        this._coinLbl = this._label(
            '' + (this._coinPending ? this._coinShown : BBProfile.coins()),
            W - 114, top - 26, 18, BBTheme.goldSoft, 0);
        this._wallet = [{ n: coin, x: coin.x, y: coin.y },
                        { n: this._coinLbl, x: this._coinLbl.x, y: this._coinLbl.y }];

        // TÊN GAME to hẳn ở trang chủ (30 -> 44). Trang chủ là bìa sách của
        // game: mở sảnh ra phải đọc được ngay mình đang ở đâu, mà ở cỡ 30 nó
        // nhỏ hơn cả nút PLAY nằm dưới. Hai trang phụ giữ cỡ nhỏ vì tên trang
        // chỉ là nhãn, thanh thẻ dưới đáy mới là thứ chỉ chỗ.
        //
        // Tâm chữ ở top-96. Chữ cỡ 44 nên mép TRÊN của nó ở top-74, tức hở 30 px
        // dưới hàng BACK/ví (kết thúc ở top-44). Mốc cũ top-82 chỉ hở 16 px và
        // anh đọc ra là "tên game hơi sát nút back".
        //
        // Cả cụm tên game + BEST cùng tụt 14 px một lượt (BEST_Y đi từ -132 xuống
        // -146), giữ nguyên khoảng cách giữa hai dòng — thứ nhường chỗ là TRANH ở
        // dưới, vốn đã là phần co giãn của trang này.
        //
        // Trang SKINS KHÔNG vẽ tiêu đề ở đây nữa: anh muốn chữ 'BLOCK SKINS'
        // nằm sát bảng skin, mà bảng skin căn giữa vùng nội dung nên chỗ của nó
        // chỉ _pageSkins mới tính được. Xem tiêu đề trong hàm đó.
        if (this._page === 'skins') return;
        var menu = (this._page === 'menu');
        // Tiêu đề HOA HẾT, đồng bộ với mọi tiêu đề khác trong app (TWO CARS,
        // DAILY MISSIONS, BLOCK SKINS, ANIMAL CONNECT...). Đã thử bản viết
        // thường 'Block Blast' theo đúng chữ chủ dự án gõ, xem trên máy rồi chốt
        // quay lại hoa hết — đừng đổi lần nữa.
        this._label(menu ? 'BLOCK BLAST' : 'DAILY MISSIONS', W * 0.5,
                    top - (menu ? 96 : 78), menu ? 44 : 24,
                    menu ? BBTheme.text : BBTheme.gold);
    },

    // ── trang HOME ──────────────────────────────────────────────────

    /**
     * Trang chủ, xếp TỪ ĐỈNH XUỐNG theo đúng thứ tự anh chốt:
     *     tên game (ở _topBar)  →  BEST SCORE  →  tranh  →  PLAY  →  RESUME
     *
     * VÌ SAO BỎ CÁCH XẾP TỪ ĐÁY LÊN. Bản trước ghim PLAY sát thanh thẻ với lý do
     * "đó là chỗ ngón cái đã đặt sẵn". Lý do đó đúng cho một nút bấm liên tục,
     * nhưng PLAY ở sảnh được bấm ĐÚNG MỘT LẦN mỗi phiên — đổi lại, cả trang chủ
     * bị dồn hết xuống nửa dưới màn, để trống một mảng lớn ở trên và đọc ra như
     * trang chưa tải xong. Anh nói thẳng: "nút play hiện đang thấp quá".
     *
     * PLAY giờ ở khoảng 1/3 chiều cao tính từ đáy: vẫn thừa trong tầm ngón cái
     * trên màn dọc, nhưng nằm ở giao điểm của bố cục chứ không dính đáy, và
     * quan trọng hơn là nó KÉO ba khối trên (tên, kỷ lục, tranh) giãn ra kín
     * phần còn lại.
     *
     * Thứ co giãn theo màn vẫn là TRANH — tranh to nhỏ thế nào cũng không ai
     * bấm nhầm, còn nút thì phải giữ nguyên tầm vóc trên mọi tỉ lệ.
     */
    _pageMenu: function (navH) {
        var W = this._W, cx = W * 0.5;
        // -146: tên game cỡ 44 tâm ở top-96 nên mép dưới chữ xuống tới top-118,
        // còn vương miện cỡ 26 của dòng này ngoi lên 13 px trên tâm. Mốc này để
        // lại 15 px hở, đủ đọc ra "kỷ lục là một dòng riêng" chứ không phải phụ
        // đề của tên game — đúng bằng khoảng hở của mốc cũ (-132 so với top-82),
        // vì cả cụm vừa tụt xuống 14 px một lượt cho rời nút BACK ra.
        var top = this._top - 146;
        var bot = navH;
        var run = BBProfile.loadRun();

        // ── 1. KỶ LỤC, ngay dưới tên game ────────────────────────────
        // Cỡ 22 (cũ 15) và màu vàng: đây là con số người chơi quay lại để phá,
        // ở cỡ 15 màu xám nó lẫn vào dòng chú thích.
        var best = this._loadInt(BB_BEST_KEY);
        var runs = this._loadInt(BB_CAREER_KEY);
        // Vương miện gốc cạnh dòng kỷ lục. stopAllActions() vì helper make() có
        // thể tự gắn repeatForever cho ảnh nhiều khung — icon sảnh phải đứng im.
        var crown = BBAssets.makeCrown(26);
        crown.setPosition(cx - 66, top);
        crown.stopAllActions();
        this._icons.addChild(crown);
        this._label('BEST ' + best, cx - 48, top, 22, BBTheme.goldSoft, 0);
        var bestBot = top - 16;
        if (runs > 0) {
            this._label(runs + ' RUNS', cx, top - 28, 13, BBTheme.textDim);
            bestBot = top - 40;
        }

        // ── 2. PLAY ở khoảng 1/3 chiều cao ───────────────────────────
        // Có ván dở thì nút này đổi chữ thành NEW GAME và nhạt tông đi: bấm nó
        // là VỨT ván đang dở (ván mới ghi đè bản lưu ngay khi đặt mảnh đầu).
        // Nút vẫn ghi "PLAY" thì người chơi mất ván mà không hề được báo — đổi
        // chữ là lời cảnh báo rẻ nhất và đủ rõ.
        var playH = 76, playW = Math.min(300, W - 80);
        var playCY = bot + (this._top - bot) * 0.30;
        this._button(cx - playW / 2, playCY - playH / 2, playW, playH,
                     run ? BBCol.playAlt : BBCol.play,
                     run ? 'NEW GAME' : 'PLAY', BBTheme.text, 'play', run ? 26 : 34);

        // ── 3. TRANH lấp khoảng giữa kỷ lục và PLAY ──────────────────
        // Có trần W*0.72: trên màn 20:9 mà cho nó ăn hết khoảng trống thì bàn cờ
        // minh hoạ to hơn cả bàn cờ thật trong ván.
        var artTop = bestBot - 8, artBot = playCY + playH / 2 + 16;
        var artH = Math.min(artTop - artBot, W * 0.72);
        if (artH > 90) this._homeArt(cx, (artTop + artBot) / 2, artH);

        // ── 4. RESUME dưới PLAY ──────────────────────────────────────
        // Dưới chứ không phải trên: PLAY/NEW GAME là hành động mặc định nên nó
        // phải nằm ở mốc bố cục, còn RESUME là nhánh phụ chỉ thỉnh thoảng mới
        // có. Đặt RESUME lên trên thì mỗi lần có ván dở là nút chính lại tụt
        // xuống một chỗ khác — sảnh không đứng yên giữa hai lần mở.
        // Rộng ĐÚNG BẰNG nút PLAY, không kéo hết bề ngang màn nữa: hai nút xếp
        // chồng mà một cái tràn rộng hơn cái kia thì đọc ra là hai loại thành phần
        // khác nhau, trong khi chúng là hai lựa chọn ngang hàng của cùng một câu
        // hỏi ("chơi ván mới hay chơi tiếp"). Cùng bề ngang, cùng trục giữa.
        if (run) {
            var rh = 92;
            var sTop = playCY - playH / 2 - 14, sBot = bot + 14;
            var ry = sBot + Math.max(0, (sTop - sBot - rh) / 2);
            if (sTop - sBot >= 60)
                this._resumeRow(cx - playW / 2, ry, playW,
                                Math.min(rh, sTop - sBot), run);
        }
    },

    /**
     * Tranh minh hoạ trang chủ.
     *
     * Không có file logo nào trong res/BlockBlast, và vẽ chữ to lên thay tranh
     * thì trang chủ trông như một cái menu chứ không như một game. Nên tranh
     * được GHÉP TỪ CHÍNH khối và tấm bàn của ván chơi — cùng texture, cùng bộ
     * màu, nên nó vừa là hình minh hoạ vừa là ảnh chụp thật của trò chơi.
     *
     * Cảnh được chọn là đúng khoảnh khắc của trò này: hàng đáy còn thiếu một ô,
     * một mảnh hai ô đang lơ lửng ngay trên khe đó, và dải sắp nổ đã sáng viền
     * lên. Ai chưa từng chơi nhìn vào cũng đoán ra luật.
     */
    _homeArt: function (cx, cy, box) {
        var self = this;
        var cell = Math.floor(box / 5.4);
        if (cell < 12) cell = 12;
        var n = 4;                       // bàn minh hoạ 4x4 cho gọn
        var board = cell * n;

        var plate = BBAssets.makePlate(board + Math.round(cell * 0.5));
        plate.setPosition(cx, cy - cell * 0.4);
        plate.setColor(bbSkinTheme().plate);
        this._icons.addChild(plate);

        var gx = cx - board / 2, gy = cy - cell * 0.4 - board / 2;
        var px = function (c) { return gx + (c + 0.5) * cell; };
        var py = function (r) { return gy + board - (r + 0.5) * cell; };

        var put = function (r, c, color) {
            try {
                var sp = BBAssets.makeBlockAt(color, cell - 2);
                sp.setPosition(px(c), py(r));
                sp.stopAllActions();
                self._icons.addChild(sp);
            } catch (ex) {
                self._dn.drawSolidRect(cc.p(px(c) - cell / 2 + 2, py(r) - cell / 2 + 2),
                                       cc.p(px(c) + cell / 2 - 2, py(r) + cell / 2 - 2),
                                       bbBlockRGB(color));
            }
        };

        // Hàng đáy thiếu đúng ô cuối, cộng vài khối rải phía trên cho bàn cờ có
        // vẻ đang chơi dở chứ không phải vừa dựng.
        put(3, 0, 1); put(3, 1, 4); put(3, 2, 6);
        put(2, 0, 2); put(2, 1, 7);

        // Mảnh đang cầm: hai ô dựng đứng, treo cao hơn bàn nửa ô và chếch sang
        // phải, đúng tư thế tay đang đưa tới.
        var hold = 5, lift = cell * 1.35;
        var hx = px(3) + cell * 0.15;
        for (var k = 0; k < 2; k++) {
            try {
                var sp = BBAssets.makeBlockAt(hold, cell - 2);
                sp.setPosition(hx, py(3) + lift + k * cell);
                sp.setScale(sp.getScale() * 1.06);   // to hơn một chút = đang ở gần mắt
                sp.stopAllActions();
                this._icons.addChild(sp);
            } catch (ex) {}
        }

        // Viền sáng quanh hàng sắp nổ, đúng công thức trong ván chơi: màu của
        // mảnh đang cầm kéo về trắng, nét mảnh, không loang. Đây là chi tiết
        // khiến bức tranh đọc ra "sắp nổ tới nơi" chứ không phải "vài khối nằm
        // trên bàn".
        var rgb = bbBlockRGB(hold);
        var x0 = gx, x1 = gx + board, yb = py(3);
        var passes = [[3.0, 0.10, 70], [1.6, 0.45, 150], [0.7, 0.90, 240]];
        for (var j = 0; j < passes.length; j++) {
            var t = passes[j][1];
            var col = cc.color(Math.round(rgb.r + (255 - rgb.r) * t),
                               Math.round(rgb.g + (255 - rgb.g) * t),
                               Math.round(rgb.b + (255 - rgb.b) * t),
                               passes[j][2]);
            var w = passes[j][0];
            var lo = yb - cell / 2, hi2 = yb + cell / 2;
            this._dn.drawSegment(cc.p(x0, lo), cc.p(x1, lo), w, col);
            this._dn.drawSegment(cc.p(x0, hi2), cc.p(x1, hi2), w, col);
            this._dn.drawSegment(cc.p(x0, lo), cc.p(x0, hi2), w, col);
            this._dn.drawSegment(cc.p(x1, lo), cc.p(x1, hi2), w, col);
        }
    },

    /**
     * Dòng CHƠI TIẾP. Chỉ vẽ khi thật sự có ván dở (_pageMenu đã kiểm).
     *
     * Có ảnh bàn cờ thu nhỏ của chính ván đó chứ không chỉ một chữ RESUME: bản
     * lưu không nhìn thấy được, mà "chơi tiếp" thì người chơi cần biết mình sắp
     * quay lại một thế bàn thoáng hay một thế bàn sắp chết. Nhìn ảnh là biết.
     */
    _resumeRow: function (x, y, w, h, run) {
        this._pill2(x, y, w, h, BBCol.play);
        this._miniBoard(x + 12 + (h - 20) / 2, y + h / 2, h - 20, run.grid);

        var tx = x + h + 6;
        this._label('RESUME', tx, y + h - 26, 22, BBTheme.text, 0);
        this._label('SCORE ' + (run.score || 0) + '   LINES ' + (run.lines || 0),
                    tx, y + h - 52, 14, BBCol.onGreen, 0);
        this._label('TAP TO CONTINUE', tx, y + 18, 12, BBCol.onGreenDim, 0);

        // Cả dòng là nút, không chỉ mỗi chữ RESUME: đây là thao tác một-lựa-chọn
        // (chơi tiếp hay không), không có gì khác trong dòng để bấm nhầm sang.
        this._hit.push({ x: x, y: y, w: w, h: h, act: 'resume' });
    },

    /** Bàn cờ 8x8 thu nhỏ, vẽ thẳng từ mảng lưới đã lưu. */
    _miniBoard: function (cx, cy, size, grid) {
        var cell = Math.max(3, Math.floor(size / BB_COLS));
        var bw = cell * BB_COLS;
        var x0 = Math.round(cx - bw / 2), y0 = Math.round(cy - bw / 2);

        this._dn.drawSolidRect(cc.p(x0 - 3, y0 - 3), cc.p(x0 + bw + 3, y0 + bw + 3),
                               BBCol.mini);
        for (var r = 0; r < BB_ROWS; r++) {
            for (var c = 0; c < BB_COLS; c++) {
                var v = grid[r * BB_COLS + c];
                if (!v) continue;
                var bx = x0 + c * cell, by = y0 + bw - (r + 1) * cell;
                this._dn.drawSolidRect(cc.p(bx + 0.5, by + 0.5),
                                       cc.p(bx + cell - 0.5, by + cell - 0.5),
                                       bbBlockRGB(v));
            }
        }
        this._dn.drawPoly([cc.p(x0 - 3, y0 - 3), cc.p(x0 + bw + 3, y0 - 3),
                           cc.p(x0 + bw + 3, y0 + bw + 3), cc.p(x0 - 3, y0 + bw + 3)],
                          BBCol.hollow, 1.5, BBCol.miniEdge);
    },

    // ── trang MISSIONS ──────────────────────────────────────────────

    _pageMissions: function (navH) {
        var W = this._W;
        var top = this._top - 104, bot = navH + 16;
        var ms = BBProfile.missions();

        // Dòng điểm danh ăn phần trên, ba dòng nhiệm vụ chia đều phần còn lại.
        var dailyH = 66;
        var y = top - dailyH;
        this._dailyRow(16, y, W - 32, dailyH);

        var space = y - bot - 14;
        var gap = 10;
        var rowH = Math.floor((space - gap * (ms.length - 1)) / ms.length);
        if (rowH > 78) rowH = 78;            // trần: cao hơn nữa là băng-rôn
        if (rowH < 46) rowH = 46;            // sàn: thấp hơn nữa là chữ đè thanh

        // Xếp từ trên xuống và CĂN GIỮA phần dư, không dồn xuống đáy: dồn xuống
        // thì trên màn dài ba dòng dính vào thanh thẻ.
        var block = rowH * ms.length + gap * (ms.length - 1);
        var yy = bot + (space - block) / 2 + block;
        for (var i = 0; i < ms.length; i++) {
            yy -= rowH;
            this._missionRow(ms[i], i, 16, yy, W - 32, rowH);
            yy -= gap;
        }
    },

    /**
     * Dòng điểm danh trên trang MISSIONS.
     *
     * Popup điểm danh tự bật lúc mở sảnh, nên dòng này KHÔNG phải đường chính —
     * nó là đường quay lại cho người lỡ đóng popup, và là chỗ khoe chuỗi ngày.
     * Hôm nay đã điểm danh rồi thì nó chỉ còn là chữ, không bấm được: một cái
     * nút bấm vào không xảy ra gì là thứ tệ hơn không có nút.
     */
    _dailyRow: function (x, y, w, h) {
        var st = BBProfile.dailyStatus();
        this._pill2(x, y, w, h, st.canClaim ? BBCol.okDeep : BBTheme.panel);

        var coin = BBAssets.makeCoin(24);
        coin.setPosition(x + 30, y + h / 2);
        coin.stopAllActions();
        if (!st.canClaim) coin.setOpacity(120);
        this._icons.addChild(coin);

        this._label('DAILY CHECK-IN', x + 56, y + h - 24, 16,
                    st.canClaim ? BBTheme.text : BBTheme.textDim, 0);
        this._label('DAY ' + st.day + '   STREAK ' + st.streak, x + 56, y + 20, 13,
                    BBTheme.textDim, 0);

        var bw = 116, bh = Math.min(40, h - 14), bx = x + w - bw - 10, by = y + (h - bh) / 2;
        if (st.canClaim) {
            this._button(bx, by, bw, bh, BBCol.ok, '+' + st.reward,
                         BBTheme.text, 'daily', 17);
        } else {
            this._pill2(bx, by, bw, bh, BBCol.okDim);
            this._label('DONE', bx + bw / 2, by + bh / 2, 14, BBTheme.green);
        }
    },

    // ── trang SKINS ─────────────────────────────────────────────────

    /**
     * TIÊU ĐỀ ĐI THEO BẢNG, không ghim lên đỉnh.
     *
     * Bản trước vẽ 'BLOCK SKINS' ở _topBar (top-78) rồi căn giữa bảng skin trong
     * cả vùng nội dung. Bốn dòng skin chỉ cao 384 px trên vùng 750 px, nên bảng
     * dừng lại ở lưng chừng màn còn cái tiêu đề nằm tít trên — hai thứ thuộc về
     * nhau mà cách nhau gần 200 px trống. Đúng cái anh chỉ ra: "text block skin
     * to hơn và gần bảng skin hơn".
     *
     * Nên tiêu đề vẽ Ở ĐÂY, sau khi đã biết mép trên của bảng, và chỉ cách bảng
     * 26 px. Cỡ 24 -> 30 cho cân với chiều cao mới của các dòng.
     */
    _pageSkins: function (navH) {
        var W = this._W;
        var top = this._top - 56, bot = navH + 16;
        var skins = BBProfile.SKINS;

        // 44 px chừa sẵn cho tiêu đề trước khi chia chỗ cho các dòng — chừa
        // sau thì dòng trên cùng đã ăn hết chỗ, tiêu đề chui lên hàng BACK/ví.
        var titleH = 44;
        var gap = 10, space = top - bot - titleH;
        var rowH = Math.floor((space - gap * (skins.length - 1)) / skins.length);
        if (rowH > 96) rowH = 96;
        if (rowH < 44) rowH = 44;

        var block = rowH * skins.length + gap * (skins.length - 1);
        var y = bot + Math.max(0, (space - block) / 2) + block;
        this._label('BLOCK SKINS', W * 0.5, y + 26, 30, BBTheme.gold);
        for (var i = 0; i < skins.length; i++) {
            y -= rowH;
            this._skinRow(skins[i], 16, y, W - 32, rowH);
            y -= gap;
        }
    },

    /**
     * Một dòng nhiệm vụ: chữ, thanh tiến độ, và nút nhận khi đủ.
     *
     * Thanh tiến độ vẽ bằng DrawNode chứ không phải Scale9Sprite kéo giãn — vừa
     * đỡ một file ảnh trong gói CDN, vừa né hẳn cái bẫy setOpacity trên
     * Scale9Sprite.
     */
    /**
     * BỐ CỤC BA BĂNG, và đây là chỗ đã sai và anh chỉ ra ("text daily mission
     * bé, đè nhau").
     *
     * Bản cũ đặt chữ nhiệm vụ ở y+h-14 còn thanh tiến độ ở y+9..16. Với hàng
     * cao 34 px (mức min ở máy 4:3) thì chữ cỡ 13 trải từ y+13,5 tới y+26,5 —
     * cắt thẳng qua thanh tiến độ. Không phải lỗi ngẫu nhiên: hai con số đó
     * được chọn độc lập với nhau, không ai trừ chiều cao chữ ra khỏi khe.
     *
     * Bản này chia hàng thành ba băng ĐO ĐƯỢC từ trên xuống — chữ, khe, thanh —
     * và nâng mức min của misRowH lên 46 để ba băng luôn vừa. Chữ cũng to lên
     * (13 -> 15) vì ở 13 px trên màn điện thoại thật nó nhỏ hơn mọi chữ khác
     * trong sảnh.
     */
    _missionRow: function (m, index, x, y, w, h) {
        var done = m.prog >= m.target;
        this._pill2(x, y, w, h, done && !m.claimed ? BBCol.okDeep
                                                   : BBTheme.panel);

        var bw = 104, bh = Math.min(34, h - 12);
        var bx = x + w - bw - 8, by = y + (h - bh) / 2;

        // Băng trên: tên nhiệm vụ.
        this._label(m.label, x + 12, y + h - 15, 15,
                    m.claimed ? BBTheme.textOff : BBTheme.text, 0);

        // Băng dưới: thanh tiến độ + số. 60 px chừa cho chuỗi "130/130" nằm
        // giữa đuôi thanh và mép nút — thiếu chỗ này là số đè lên nút CLAIM.
        var barX = x + 12, barW = w - bw - 84, barY = y + 10, barH = 8;
        this._dn.drawSolidRect(cc.p(barX, barY), cc.p(barX + barW, barY + barH),
                               BBCol.barBg);
        var f = m.target > 0 ? Math.min(1, m.prog / m.target) : 0;
        if (f > 0) {
            this._dn.drawSolidRect(cc.p(barX, barY), cc.p(barX + barW * f, barY + barH),
                                   done ? BBTheme.green : BBCol.barFill);
        }
        this._label(m.prog + '/' + m.target, barX + barW + 8, barY + barH / 2, 13,
                    BBTheme.textDim, 0);

        if (m.claimed) {
            this._pill2(bx, by, bw, bh, BBCol.okDim);
            this._label('DONE', bx + bw / 2, by + bh / 2, 14, BBTheme.green);
        } else if (done) {
            this._button(bx, by, bw, bh, BBCol.ok, 'CLAIM',
                         BBTheme.text, 'claim:' + index, 15);
        } else {
            this._pill2(bx, by, bw, bh, BBTheme.panelOff);
            this._label('+' + BBProfile.missionReward(m.type), bx + bw / 2, by + bh / 2,
                        14, BBTheme.textDim);
        }
    },

    _skinRow: function (sk, x, y, w, h) {
        var owned = BBProfile.owns(sk.id);
        var sel = (BBProfile.selected() === sk.id);
        this._pill(x, y, w, h);

        this._skinPreview(sk, x + 34, y + h / 2, Math.min(30, h - 14));

        this._label(sk.name, x + 66, y + h / 2, 17,
                    sel ? BBTheme.goldSoft : BBTheme.text, 0);

        // Nút giữ nguyên tầm vóc dù hàng có cao lên: hàng giãn ra để lấp màn
        // hình, chứ không phải để nút SELECT phình theo.
        var bw = 120, bh = Math.min(44, h - 12);
        var bx = x + w - bw - 10, by = y + (h - bh) / 2;
        if (sel) {
            this._pill2(bx, by, bw, bh, BBCol.okSel);
            this._label('SELECTED', bx + bw / 2, by + bh / 2, 14, BBTheme.green);
        } else if (owned) {
            this._button(bx, by, bw, bh, BBTheme.panelLit, 'SELECT',
                         BBTheme.text, 'sel:' + sk.id, 15);
        } else {
            var afford = BBProfile.coins() >= sk.cost;
            this._button(bx, by, bw, bh, afford ? BBCol.ok : BBTheme.panelOff,
                         '' + sk.cost, afford ? BBTheme.text : BBTheme.textOff,
                         'buy:' + sk.id, 16);
            this._dn.drawDot(cc.p(bx + 22, by + bh / 2), 6,
                             afford ? BBTheme.gold : BBCol.goldOff);
        }
    },

    /**
     * Xem trước skin bằng CHÍNH khối của ván chơi.
     *
     * Vẽ lại bằng DrawNode thì cái người chơi trả 240 coin để mua sẽ khác cái
     * họ thấy lúc mua. Skin GEMS đổi đá theo màu khối nên phải cho thấy nhiều
     * hơn một viên, không thì nó trông y hệt skin ghim một viên.
     */
    _skinPreview: function (sk, cx, cy, px) {
        var self = this;
        // Ô nền nhỏ mang đúng tông phòng của skin, vẽ TRƯỚC khối.
        //
        // Đây là chỗ duy nhất trong sảnh cho thấy skin đổi cả không khí chứ
        // không chỉ đổi viên đá: bộ skin cũ bốn dòng nhìn gần như y hệt nhau,
        // người chơi không có lý do gì để tiêu 480 coin. Có ô nền này thì đứng
        // trong danh sách đã so được bốn căn phòng với nhau.
        var th = bbSkinTheme(sk);
        var sw = px + 22, sh = px + 16;
        var sx = cx - sw / 2, sy = cy - sh / 2;
        this._dn.drawSolidRect(cc.p(sx, sy + sh / 2), cc.p(sx + sw, sy + sh), th.bg);
        this._dn.drawSolidRect(cc.p(sx, sy), cc.p(sx + sw, sy + sh / 2), th.deep);
        this._dn.drawPoly([cc.p(sx, sy), cc.p(sx + sw, sy),
                           cc.p(sx + sw, sy + sh), cc.p(sx, sy + sh)],
                          BBCol.hollow, 1.5, BBTheme.edge);
        var one = function (color, ox) {
            try {
                var sp = BBAssets.makeBlockAt(color, px);
                sp.setPosition(cx + ox, cy);
                sp.stopAllActions();
                self._icons.addChild(sp);
                var gem = BBAssets.makeSkinGem(sk.gem, color, px * 0.5);
                if (gem) {
                    gem.setPosition(cx + ox, cy);
                    gem.stopAllActions();
                    self._icons.addChild(gem);
                }
            } catch (ex) {
                self._dn.drawDot(cc.p(cx + ox, cy), px * 0.4, BBCol.silver);
            }
        };
        if (sk.gem < 0) {
            // "theo màu khối": ba màu cạnh nhau, thu nhỏ để vẫn vừa ô xem trước.
            px = Math.floor(px * 0.62);
            one(1, -px); one(4, 0); one(7, px);
        } else {
            one(3, 0);
        }
    },

    // ── helper vẽ ───────────────────────────────────────────────────

    _pill: function (x, y, w, h) { this._pill2(x, y, w, h, BBTheme.panel); },

    /**
     * Khối NỔI: bóng đổ + thân + vệt sáng mép trên + viền — giống hệt _panel
     * bên ván chơi, và cùng một lý do. Trên nền xanh sáng, hộp phẳng cùng tông
     * thì chìm; ba nét phụ kia là thứ tách nó ra khỏi nền.
     */
    _pill2: function (x, y, w, h, color) {
        this._dn.drawSolidRect(cc.p(x + 2, y - 3), cc.p(x + w + 2, y + h - 3),
                               BBCol.shadowSoft);
        this._dn.drawSolidRect(cc.p(x, y), cc.p(x + w, y + h), color);
        this._dn.drawSolidRect(cc.p(x + 2, y + h - 4), cc.p(x + w - 2, y + h - 1),
                               BBCol.shineSoft);
        this._dn.drawPoly([cc.p(x, y), cc.p(x + w, y),
                           cc.p(x + w, y + h), cc.p(x, y + h)],
                          BBCol.hollow, 1.5, BBTheme.edge);
    },
    _button: function (x, y, w, h, color, label, labelColor, act, size) {
        this._pill2(x, y, w, h, color);
        // Nút mua có chấm coin nằm bên trái, nên chữ giá phải đẩy sang phải cho
        // cân — nếu không nó lệch hẳn vào chấm.
        var lx = (act && act.indexOf('buy:') === 0) ? (x + w / 2 + 10) : (x + w / 2);
        this._label(label, lx, y + h / 2, size || 16, labelColor);
        this._hit.push({ x: x, y: y, w: w, h: h, act: act });
    },
    _label: function (str, x, y, size, color, anchorX) {
        var t = new ccui.Text(str, BB_FONT, size);
        t.setAnchorPoint(cc.p(anchorX === undefined ? 0.5 : anchorX, 0.5));
        t.setPosition(x, y);
        if (color) t.setColor(color);
        this._txt.addChild(t);
        return t;
    },
    _loadInt: function (key) {
        try { var raw = cc.sys.localStorage.getItem(key); return raw ? (parseInt(raw, 10) || 0) : 0; }
        catch (ex) { return 0; }
    },

    // ── xu bay về ví ────────────────────────────────────────────────
    //
    // Chuyển nguyên nhịp từ GalaxyWingLobby, vì anh bảo "tham khảo galaxya" và
    // vì hai sảnh phải nhận thưởng GIỐNG NHAU — người chơi đi qua lại giữa các
    // game trong cùng cổng, mỗi sảnh một kiểu nhận thưởng thì mỗi lần lại phải
    // học lại.
    //
    // Ba nhịp, và nhịp giữa mới là nhịp quan trọng:
    //   bung ra quanh chỗ vừa bấm  →  ĐỨNG YÊN nửa giây  →  bay vòng cung về ví
    // Bỏ nhịp đứng yên thì xu vọt đi ngay từ khung hình đầu, mà lúc đó mắt còn
    // ở chỗ ngón tay; nhìn lên thì vệt sáng đã ở góc màn. Đúng cái anh phản ánh
    // "ấn claim ko thấy nhận đc gì".

    _flyCoins: function (fromX, fromY, count) {
        var self = this;
        // Khớp chỗ xu trong _topBar — kể cả khi banner đã đẩy thanh trên xuống.
        var toX = this._W - 130, toY = this._top - 26;
        count = Math.max(1, Math.min(10, count || 6));
        var dur = 0.55, hold = 0.55, pop = 0.18;
        this._coinPending = true;
        this.scheduleOnce(function () { self._coinLand(); },
            (count - 1) * 0.05 + hold + dur * 0.72);
        for (var i = 0; i < count; i++) {
            (function (i) {
                var delay = i * 0.05;
                // Toả theo hình TRÒN chứ không rắc ngẫu nhiên trong một ô chữ
                // nhật: toả tròn đọc ra "nổ tung ra từ chỗ vừa bấm", rắc trong ô
                // đọc ra "một vốc xu bị đổ".
                var ang = (i / count) * Math.PI * 2 + Math.random() * 0.5;
                var rad = 26 + Math.random() * 16;
                var sx = fromX + Math.cos(ang) * rad;
                var sy = fromY + Math.sin(ang) * rad * 0.6;
                // Xu chính rõ + hai bản mờ trễ pha = cái đuôi mờ phía sau.
                var ghosts = [{ op: 255, lag: 0 }, { op: 120, lag: 0.06 }, { op: 55, lag: 0.12 }];
                for (var g = 0; g < ghosts.length; g++) {
                    (function (gh, isMain) {
                        var c;
                        try { c = BBAssets.makeCoin(16); } catch (e) { return; }
                        c.stopAllActions();
                        c.setPosition(sx, sy);
                        self.addChild(c, 300);

                        // Chỉ xu CHÍNH hiện trong lúc đứng chờ. Hai bản mờ mà
                        // cũng hiện thì suốt nửa giây đứng yên chúng nằm chồng
                        // đúng lên xu chính, thành một cục dày sáng hơn hẳn —
                        // đuôi mờ chỉ có nghĩa khi đang di chuyển.
                        var pre;
                        if (isMain) {
                            // makeCoin co ảnh 102px về 16px BẰNG setScale, nên tỉ
                            // lệ gốc khác 1 — phải NHÂN vào, không gán thẳng
                            // scaleTo(…, 1.25) như node thường.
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
                                // Đường thẳng nhìn ra như bị hút, đường cong đọc
                                // ra như được ném — nhẹ hơn, đỡ máy móc.
                                cc.bezierTo(dur, [
                                    cc.p(sx + (toX - sx) * 0.25, sy + 90),
                                    cc.p(sx + (toX - sx) * 0.75, toY + 60),
                                    cc.p(toX, toY)
                                ]),
                                cc.sequence(cc.delayTime(dur * 0.6), cc.fadeOut(dur * 0.4))
                            ),
                            cc.removeSelf()
                        ));
                    })(ghosts[g], g === 0);
                }
            })(i);
        }
    },

    /** Xu đã tới ví: giật ô ví một cái rồi cho con số BÒ lên số mới. */
    _coinLand: function () {
        this._coinPending = false;
        this._shakeWallet();
        this._rollCoinTo(BBProfile.coins());
    },

    /**
     * Giật ô ví. Hai mảnh (xu, số) giật CÙNG một đường nên đọc ra là cả ô bị
     * nện chứ không phải hai thứ rung rời rạc. Tổng các bước bằng không nên kết
     * thúc là về đúng chỗ cũ; _wallet còn giữ chỗ đứng gốc để kéo về khi cú giật
     * này chen ngang một cú giật trước còn dở.
     */
    _shakeWallet: function () {
        var parts = this._wallet;
        if (!parts || !parts.length) return;
        var steps = [[0, 6], [-5, -9], [6, 7], [-4, -5], [3, 1]];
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
     * Cho con số trên ví BÒ từ chỗ đang hiện tới `target`.
     *
     * Nhảy thẳng sang số mới thì báo được "có gì đó vừa đổi" nhưng không báo
     * được ĐỔI BAO NHIÊU — mắt đọc số cũ ở khung này, số mới ở khung sau, phần
     * thưởng phải tự trừ trong đầu. Bò thì chính quãng bò là phần thưởng.
     *
     * Thời lượng bám lượng chênh nhưng chặn trong 0.35..0.9 giây: nhận 20 xu mà
     * bò lâu bằng nhận 2000 xu thì món nhỏ lê thê; bò đúng tỉ lệ thì món to mất
     * mấy giây, người chơi đã bấm sang chỗ khác, số chạy cho ghế trống.
     *
     * Bò bằng update chứ không bằng cc.ActionInterval: nhãn là ccui.Text, thứ
     * cần đổi là CHUỖI, không action nào nội suy chuỗi được.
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
            from: this._coinShown, to: target, t: 0,
            dur: Math.max(0.35, Math.min(0.9, 0.30 + diff * 0.004))
        };
    },

    update: function (dt) {
        var r = this._coinRoll;
        if (!r) return;
        // Nhãn bị dựng lại (mua đồ, đóng popup) thì bỏ cú bò: _buildUI đã in số
        // thật lên rồi, bò tiếp là kéo ngược con số về chỗ cũ.
        if (!this._coinLbl || !this._coinLbl.getParent()) { this._coinRoll = null; return; }
        r.t += dt;
        var k = Math.min(1, r.t / r.dur);
        k = 1 - (1 - k) * (1 - k);      // easeOut bậc hai: vọt lúc đầu, thắng dần về đích
        this._coinShown = Math.round(r.from + (r.to - r.from) * k);
        this._coinLbl.setString('' + this._coinShown);
        if (r.t >= r.dur) {
            this._coinShown = r.to;
            this._coinLbl.setString('' + r.to);
            this._coinRoll = null;
            // Cái nảy chốt hạ đặt Ở CUỐI cú bò: nó là dấu chấm câu "xong, đây là
            // số của anh". Để ở đầu thì nó nảy trong lúc số còn chạy, hai chuyển
            // động chồng nhau thành nhiễu.
            this._coinLbl.stopAllActions();
            this._coinLbl.setScale(1);
            this._coinLbl.runAction(cc.sequence(
                cc.scaleTo(0.09, 1.30),
                cc.scaleTo(0.15, 1.0).easing(cc.easeBackOut())
            ));
        }
    },

    _initTouch: function () {
        var self = this;
        this._listener = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (touch) {
                var loc = touch.getLocation();
                for (var i = 0; i < self._hit.length; i++) {
                    var b = self._hit[i];
                    if (loc.x >= b.x && loc.x <= b.x + b.w &&
                        loc.y >= b.y && loc.y <= b.y + b.h) { self._onButton(b.act); return true; }
                }
                return false;
            }
        });
        cc.eventManager.addListener(this._listener, this);

        // Phím BACK của máy: ở thẻ phụ thì lùi về HOME, ở HOME mới hỏi thoát.
        // Đây là điều người dùng Android chờ đợi ở mọi app có tab — bấm BACK
        // trong một thẻ phụ mà văng thẳng ra khỏi game là mất phương hướng.
        this._keyListener = cc.EventListener.create({
            event: cc.EventListener.KEYBOARD,
            onKeyReleased: function (code) {
                if (code !== cc.KEY.back && code !== cc.KEY.backspace &&
                    code !== cc.KEY.escape) return;
                if (self._page !== 'menu') { self._page = 'menu'; self._buildUI(); return; }
                _showExitPopup(self);
            }
        });
        cc.eventManager.addListener(this._keyListener, this);
    },

    _onButton: function (act) {
        if (act.indexOf('page:') === 0) {
            var pg = act.slice(5);
            if (pg === this._page) return;      // bấm lại đúng thẻ đang mở
            this._page = pg;
            BlockBlastSoundEngine.playPlace();  // tiếng "tách" nhẹ, xác nhận đã đổi thẻ
            this._buildUI();
            return;
        }
        if (act === 'play') {
            // Ván MỚI: bỏ bản lưu ngay tại đây. Không bỏ thì người chơi bấm NEW
            // GAME rồi thoát ra trước khi đặt mảnh nào, và sảnh vẫn mời chơi
            // tiếp cái ván mà chính họ vừa quyết định vứt.
            BBProfile.clearRun();
            this._scene.startGame(null);
            return;
        }
        if (act === 'resume') {
            var run = BBProfile.loadRun();
            // Đọc lại ngay lúc bấm chứ không tin bản đã đọc lúc vẽ: giữa hai
            // thời điểm đó có thể đã có cú bấm nào khác xoá bản lưu. Không còn
            // thì lặng lẽ dựng lại sảnh, dòng RESUME tự biến mất.
            if (!run) { this._buildUI(); return; }
            Analytics.logEvent('bb_resume_run', 'count');
            this._scene.startGame(run);
            return;
        }
        if (act === 'daily') {
            var self2 = this;
            this.addChild(new BlockBlastDaily(function () { self2._buildUI(); }), 200);
            return;
        }
        if (act === 'back') { _showExitPopup(this); return; }
        if (act.indexOf('sel:') === 0) { BBProfile.selectSkin(act.slice(4)); this._buildUI(); return; }
        if (act.indexOf('claim:') === 0) {
            var idx = parseInt(act.slice(6), 10);
            // Chỗ bấm phải chụp TRƯỚC khi claim: _buildUI dựng lại cả sảnh nên
            // sau đó bảng _hit là bảng mới, tìm lại nút cũ không còn nghĩa gì.
            var from = null;
            for (var h = 0; h < this._hit.length; h++) {
                if (this._hit[h].act === act) {
                    from = cc.p(this._hit[h].x + this._hit[h].w / 2,
                                this._hit[h].y + this._hit[h].h / 2);
                    break;
                }
            }
            var before = BBProfile.coins();
            var got = BBProfile.claimMission(idx);
            if (got > 0) {
                Analytics.logEvent('bb_mission_claim', 'count');
                BlockBlastSoundEngine.playCoin();
                // Số trên ví ĐỢI xu bay tới mới nhảy. Cộng ngay thì bầy xu bay
                // về một ô đã hiện sẵn con số mới — mắt không nối được hai việc,
                // đúng cái anh nói "ấn claim ko thấy nhận đc gì".
                this._coinShown = before;
                this._coinPending = true;
            }
            this._buildUI();
            if (got > 0 && from) {
                this._flyCoins(from.x, from.y, Math.min(10, 4 + Math.round(got / 15)));
            }
            return;
        }
        if (act.indexOf('buy:') === 0) {
            var id = act.slice(4);
            if (BBProfile.buySkin(id)) {
                BBProfile.selectSkin(id);
                Analytics.logEvent('bb_buy_skin', 'count');
                BlockBlastSoundEngine.playBest();
            }
            this._buildUI();
            return;
        }
    }
});


/** Popup điểm danh Block Rush — cùng khuôn với BrickQuestDaily. */
var BlockBlastDaily = cc.Layer.extend({

    ctor: function (onDone) {
        this._super();
        var size = cc.winSize;
        this._W = size.width;
        this._H = size.height;
        this._onDone = onDone || function () {};
        this._hit = [];
        this._claimed = false;
        this._dn = new cc.DrawNode();
        this.addChild(this._dn, 1);
        this._txt = new cc.Node();
        this.addChild(this._txt, 2);
        this._icons = new cc.Node();
        this.addChild(this._icons, 3);
        this._build();
        this._initTouch();
        return true;
    },

    /**
     * Bố cục 4 + 3 chứ không phải 7 ô một hàng.
     *
     * Bảy ô trên bề ngang 440 ra ô rộng 52 px, mà mỗi ô phải chứa ba thứ chồng
     * nhau: nhãn ngày, đồng xu, con số thưởng. Ở 52 px thì xu phải teo còn chấm
     * tròn và con số ba chữ số chạm hai mép — đúng lỗi anh phản ánh bên Brick
     * ("các slot bé quá"). Bẻ xuống hai hàng thì ô rộng gần gấp đôi, xu là ảnh
     * thật, con số đọc được, và cái ô CỦA HÔM NAY đủ chỗ để nổi hẳn lên.
     */
    _build: function () {
        var W = this._W, H = this._H, i;
        this._dn.clear();
        this._txt.removeAllChildren();
        this._icons.removeAllChildren();
        this._hit = [];
        this._dn.drawSolidRect(cc.p(0, 0), cc.p(W, H), BBCol.dimSoft);

        var pw = Math.min(W - 30, 460), ph = 352;
        var px = (W - pw) / 2, py = (H - ph) / 2;
        this._panel(px, py, pw, ph, BBTheme.panel, BBTheme.edge);

        var st = BBProfile.dailyStatus();
        var rewards = BBProfile.dailyRewards();
        this._label('DAILY CHECK-IN', W / 2, py + ph - 30, 24, BBTheme.gold);
        this._label('DAY ' + st.day + '   STREAK ' + st.streak, W / 2, py + ph - 58, 14,
                    BBTheme.textDim);

        // Hàng 1 bốn ô, hàng 2 ba ô căn giữa.
        var gap = 9, perRow = 4;
        var cellW = Math.floor((pw - 24 - gap * (perRow - 1)) / perRow), cellH = 80;
        var rowTop = py + ph - 84;
        for (i = 0; i < rewards.length; i++) {
            var row = Math.floor(i / perRow), col = i % perRow;
            var inRow = Math.min(perRow, rewards.length - row * perRow);
            var rowW = inRow * cellW + (inRow - 1) * gap;
            var cxp = (W - rowW) / 2 + col * (cellW + gap);
            var cy  = rowTop - (row + 1) * cellH - row * gap;
            var isToday = (i + 1 === st.day), passed = (i + 1 < st.day);
            this._panel(cxp, cy, cellW, cellH,
                isToday ? BBCol.okToday
                        : passed ? BBCol.okPassed : BBTheme.panelLit,
                isToday ? BBTheme.edgeHot : BBTheme.edge);
            this._label('DAY ' + (i + 1), cxp + cellW / 2, cy + cellH - 15, 13,
                        passed ? BBTheme.textOff : BBTheme.text);
            var c = BBAssets.makeCoin(26);
            c.setPosition(cxp + cellW / 2, cy + cellH - 44);
            c.stopAllActions();
            if (passed) c.setOpacity(110);
            this._icons.addChild(c);
            this._label('' + rewards[i], cxp + cellW / 2, cy + 14, 15,
                        passed ? BBTheme.textOff : BBTheme.goldSoft);
            // Dấu tick của ngày đã nhận: hai nét chéo, vẽ đè lên xu mờ.
            if (passed) {
                var tx = cxp + cellW / 2, ty = cy + cellH - 44;
                this._dn.drawSegment(cc.p(tx - 9, ty + 1), cc.p(tx - 3, ty - 6), 2.5, BBTheme.green);
                this._dn.drawSegment(cc.p(tx - 3, ty - 6), cc.p(tx + 10, ty + 8), 2.5, BBTheme.green);
            }
        }

        var reward = st.reward, bw = Math.min(200, (pw - 34) / 2), bh = 52, by = py + 22;
        var canAd = MyGameAds.getInstance().isRewardedForRewardReady();
        if (canAd) {
            this._btn(W / 2 - bw - 7, by, bw, bh, BBCol.ok,
                      'CLAIM  +' + reward, 'claim1');
            this._btn(W / 2 + 7, by, bw, bh, BBCol.adGold,
                      'AD x2  +' + (reward * 2), 'claim2', true);
        } else {
            this._btn(W / 2 - bw / 2, by, bw, bh, BBCol.ok,
                      'CLAIM  +' + reward, 'claim1');
        }
    },

    /** Khối nổi — cùng công thức với _pill2 của sảnh, để popup và sảnh cùng chất liệu. */
    _panel: function (x, y, w, h, fill, edge) {
        this._dn.drawSolidRect(cc.p(x + 2, y - 3), cc.p(x + w + 2, y + h - 3),
                               BBCol.shadowDeep);
        this._dn.drawSolidRect(cc.p(x, y), cc.p(x + w, y + h), fill);
        this._dn.drawSolidRect(cc.p(x + 2, y + h - 4), cc.p(x + w - 2, y + h - 1),
                               BBCol.shine);
        this._dn.drawPoly([cc.p(x, y), cc.p(x + w, y),
                           cc.p(x + w, y + h), cc.p(x, y + h)],
                          BBCol.hollow, 2, edge);
    },

    /**
     * Máy quay phim: thân chữ nhật + ống kính hình nêm chìa sang phải.
     *
     * Vẽ tay chứ không dùng ảnh vì cả res/BlockBlast lẫn bản gốc đều không có
     * icon video (bản gốc không có nút xem quảng cáo nào ở popup). Anh muốn nút
     * WATCH AD ở đâu cũng phải có icon này, nên nó phải tự dựng được từ hình
     * học. Hai nét đều là đa giác LỒI — drawPoly tô bằng quạt tam giác, đa giác
     * lõm sẽ ra hình rách.
     */
    _videoIcon: function (cx, cy, s) {
        var w = s * 0.62, h = s * 0.46, col = BBCol.white;
        var x0 = cx - s * 0.5, y0 = cy - h / 2;
        this._dn.drawPoly([cc.p(x0, y0), cc.p(x0 + w, y0),
                           cc.p(x0 + w, y0 + h), cc.p(x0, y0 + h)],
                          col, 0, col);
        this._dn.drawPoly([cc.p(x0 + w + 1, cy), cc.p(x0 + s, y0 - s * 0.06),
                           cc.p(x0 + s, y0 + h + s * 0.06)], col, 0, col);
    },

    _label: function (str, x, y, size, color) {
        var t = new ccui.Text(str, BB_FONT, size);
        t.setAnchorPoint(cc.p(0.5, 0.5));
        t.setPosition(x, y);
        if (color) t.setColor(color);
        this._txt.addChild(t);
    },
    _btn: function (x, y, w, h, color, label, act, video) {
        this._panel(x, y, w, h, color, BBTheme.edge);
        // Có icon thì chữ dịch phải cho cả cụm icon+chữ nằm giữa nút.
        this._label(label, x + w / 2 + (video ? 11 : 0), y + h / 2, 17, BBTheme.text);
        if (video) this._videoIcon(x + 18, y + h / 2, 20);
        this._hit.push({ x: x, y: y, w: w, h: h, act: act, cx: x + w / 2, cy: y + h / 2 });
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
                var loc = touch.getLocation();
                for (var i = 0; i < self._hit.length; i++) {
                    var b = self._hit[i];
                    if (loc.x >= b.x && loc.x <= b.x + b.w &&
                        loc.y >= b.y && loc.y <= b.y + b.h) { self._onButton(b.act); return true; }
                }
                return true;
            }
        });
        cc.eventManager.addListener(this._listener, this);
    },

    _onButton: function (act) {
        var self = this;
        // Chỗ bấm phải chụp NGAY: _finish gỡ popup, sau đó bảng _hit đi theo.
        var from = null;
        for (var i = 0; i < this._hit.length; i++) {
            if (this._hit[i].act === act) { from = cc.p(this._hit[i].cx, this._hit[i].cy); break; }
        }
        var reward = BBProfile.dailyStatus().reward;
        if (act === 'claim1') {
            BBProfile.claimDaily(false);
            Analytics.logEvent('bb_daily_claim', 'count');
            this._finish(reward, from);
            return;
        }
        this._claimed = true;
        var settled = false, rewarded = false;
        // Thân hàm đi qua CasualAds.afterAd: _finish dựng lại cả sảnh, mà chạy
        // ngay trong callback đóng quảng cáo thì ngữ cảnh GL có thể chưa về
        // (xem chú thích dài ở CasualAds.afterAd, #535).
        var settle = function () {
            if (settled) return; settled = true;
            CasualAds.afterAd(function () {
                if (rewarded) {
                    BBProfile.claimDaily(true);
                    Analytics.logEvent('bb_daily_claim_x2', 'count');
                    self._finish(reward * 2, from);
                } else { self._claimed = false; }
            });
        };
        var shown = MyGameAds.getInstance().showRewardedForReward(
            function () { rewarded = true; }, settle);
        if (!shown) this._claimed = false;
    },

    /**
     * Đóng popup rồi thả xu về ví của SẢNH.
     *
     * Thứ tự ba việc dưới đây không đổi chỗ được:
     *   1. hạ _coinShown về số CŨ và bật _coinPending — phải trước _onDone,
     *      vì _onDone chính là _buildUI và nó đọc hai biến này để in nhãn ví;
     *   2. _onDone dựng lại sảnh — nhãn ví mới ra đời ở đây;
     *   3. _flyCoins — phải sau, để cú giật ví lúc hạ cánh nện đúng nhãn MỚI
     *      chứ không nện cái nhãn vừa bị removeAllChildren.
     */
    _finish: function (got, from) {
        this._claimed = true;
        if (this._listener) { cc.eventManager.removeListener(this._listener); this._listener = null; }
        var lobby = this.getParent();
        var fly = (got > 0 && from && lobby && lobby._flyCoins);
        this.removeFromParent();
        if (fly) {
            lobby._coinShown = Math.max(0, BBProfile.coins() - got);
            lobby._coinPending = true;
        }
        this._onDone();
        if (fly) lobby._flyCoins(from.x, from.y, Math.min(10, 4 + Math.round(got / 15)));
    }
});
