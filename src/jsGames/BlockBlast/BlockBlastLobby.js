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

/**
 * Xu bay về ví (anh 05/11 "gold bay cho to hơn"; cùng ý anh chê ở game bài 03/11 "xu nhỏ, bay không đã"): đồng xu 46 đv
 * (cũ 30), bung vòng rộng hơn, số đồng ~1,8 lần (7..18, cũ 4..10), mỗi đồng chạm ví kêu tiếng xu cách nhau >= gap giây.
 */
var BB_COIN_FLY = { size: 46, rad: 40, radJ: 24, max: 18, gap: 0.07 };
function bbCoinCount(got) { return Math.min(BB_COIN_FLY.max, 7 + Math.round(got / 8)); }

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
        // Tai thỏ / Dynamic Island (đv winSize, chỉ iOS dọc > 0): đỉnh dùng được = H - max(banner, _st). 0 -> như cũ.
        this._st = bbSafeTop();
        this._top = this._H - this._st;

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

        this._dn = new cc.DrawNode();
        this.addChild(this._dn, 1);
        this._txt = new cc.Node();
        this.addChild(this._txt, 4);        // chữ trên khung / nút (khung Scale9 nằm ở _icons)
        this._icons = new cc.Node();
        this.addChild(this._icons, 3);
        // Nội dung TRANG (dưới thanh trên, trên thanh thẻ) dựng vào cặp node riêng để trượt cả khối khi đổi thẻ —
        // xem _buildUI / _pageEnter. Cùng tầng với cặp trên (chữ 4 > khung 3).
        this._pIcons = new cc.Node();
        this.addChild(this._pIcons, 3);
        this._pTxt = new cc.Node();
        this.addChild(this._pTxt, 4);
        this._enterFx = 'rise';     // lần dựng đầu: trang nhô lên; đổi thẻ: -1 / 1 = trượt từ trái / phải

        BlockBlastSoundEngine.init();
        BBProfile.ensureMissions();

        // Xem trước skin bằng CHÍNH sprite khối của ván chơi, nên phải đợi ảnh
        // xong mới vẽ được — giống GalaxyWingLobby.
        var self = this;
        BBAssets.preload(function () {
            self._ready = true;
            self._buildUI();
            // Điểm danh tự bật SAU khi sảnh hiện xong (BB_FX_UI.dailyAt): bật cùng lúc thì lớp phủ tối che mất cả cú vào
            // sảnh. Trong lúc chờ người chơi bấm PLAY thì lớp sảnh bị gỡ, hẹn giờ chết theo; đang mở LEAVE GAME? thì
            // thôi không bật (vẫn mở lại được từ thẻ MISSIONS).
            if (BBProfile.dailyStatus().canClaim) {
                self.scheduleOnce(function () {
                    if (self._bbLeave || !BBProfile.dailyStatus().canClaim) return;
                    self._openDaily();
                }, BB_FX_UI.dailyAt);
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
        BlockBlastSoundEngine.playMusic('lobby');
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
        this._top = this._H - Math.max(h, this._st);
        // Dựng lại cả sảnh. Ở đây rẻ hẳn so với trong ván chơi: sảnh vốn đã dựng
        // lại toàn bộ sau MỖI cú bấm (mua skin, nhận thưởng, đổi thẻ), nên
        // đường này đã được đi qua hàng chục lần mỗi phiên.
        if (this._ready) this._buildUI();
    },

    _buildUI: function () {
        this._dn.clear();
        this._txt.removeAllChildren();
        this._icons.removeAllChildren();
        this._pTxt.removeAllChildren();
        this._pIcons.removeAllChildren();
        this._hit = [];

        // Skin vừa đổi (mua / SELECT): nạp atlas khối skin mới. Nền dựng lại mỗi lần: mỗi trang mockup đặt nền một
        // kiểu (HOME: cầu ngang giữa màn, navy từ bệ đá xuống; SKINS / MISSIONS: zoom hơn, navy từ hàng thẻ đầu).
        BBAssets.preload();
        this._lay = this._lobbyLayout();
        if (this._bg) this._bg.removeFromParent();
        var home = (this._page === 'menu');
        var fillY = home ? this._lay.zoneBot + (BB_LM.stack.bot - 880) * this._lay.g
                         : this._lay.top(BB_LM.title.cy + BB_LM.title.h / 2 + 120);
        // Tai thỏ (iOS, _st > 0): nền đặt như màn đủ cao (mép trên = H) để vẫn phủ kín vùng tai thỏ; chỉ nội dung hạ.
        this._bg = bbBgPlate(this._W, this._H, this._st > 0 ? this._H : this._top, BBAssets.skin(), home ? 'lobby' : 'skins', fillY,
                             home ? 70 : 90);
        this.addChild(this._bg, -10);

        // Cụm khung màn (thanh thẻ, BACK, ví) cũng là cụm _grpBegin, đánh dấu `lead`: chỉ chạy lúc MỞ sảnh (_pageEnter).
        this._grps = [];
        this._curGrp = null;
        this._spark = [];           // ô lấp lánh của trang ([x, y, w, h] màn) — các helper dựng trang đẩy vào
        var navH = this._navBar();
        this._topBar();

        // Mọi helper vẽ (_label, _btnAt, _plateText...) ghi vào this._icons / this._txt: tráo tạm sang cặp node
        // trang trong lúc dựng trang, thanh trên + thanh thẻ ở lại cặp đứng yên.
        var keepI = this._icons, keepT = this._txt;
        this._icons = this._pIcons;
        this._txt = this._pTxt;
        try {
            if (this._page === 'mission')    this._pageMissions(navH);
            else if (this._page === 'skins') this._pageSkins(navH);
            else                             this._pageMenu(navH);
        } finally {
            this._icons = keepI;
            this._txt = keepT;
        }
        // hạt lấp lánh nằm trên cả chữ của trang; bắt đầu sau khi các cụm đã vào chỗ (twkAt)
        if (this._spark.length) bbSparkleZone(this._pTxt, this._spark, 9, BB_FX_UI.twkAt);
        this._pageEnter();
    },

    /**
     * Hoạt cảnh vào trang (BB_FX_UI.grp*): lần đầu mở sảnh / đổi thẻ thì từng cụm của trang hiện lần lượt (_grpIn).
     * Các lần dựng lại khác (mua skin, nhận thưởng, banner đổi cỡ) đứng yên — nhận thưởng mà cả trang nhảy là mất
     * dấu nút vừa bấm.
     */
    _pageEnter: function () {
        var F = BB_FX_UI, fx = this._enterFx, gs = this._grps || [], dir = fx === 'rise' ? 1 : fx, slot = 0, i;
        this._enterFx = null;
        if (!fx) return;
        // MỞ sảnh: khung màn (cụm `lead`: thanh thẻ trồi lên, BACK bật, ví trượt vào) cùng nhịp đầu, cụm trang nối sau.
        // Đổi thẻ: khung màn đứng yên, chỉ trang mới hiện.
        if (fx === 'rise') {
            for (i = 0; i < gs.length; i++) {
                if (gs[i].lead) { this._grpIn(gs[i], 0, dir); slot = 1; }
            }
        }
        for (i = 0; i < gs.length; i++) {
            if (gs[i].lead) continue;
            this._grpIn(gs[i], slot * F.grpGap, dir);
            slot++;
        }
    },

    /**
     * Mở một CỤM (logo, hàng nhiệm vụ, thẻ skin...): mọi helper vẽ sau đó ghi vào cặp node trục riêng (một trong
     * this._icons, một trong this._txt) neo ở (cx, cy) — con giữ nguyên toạ độ màn, cả cụm phóng / dịch quanh (cx, cy).
     * `kind` = khoá BB_FX_UI.grp. Đóng bằng _grpEnd.
     */
    _grpBegin: function (cx, cy, kind) {
        var W = this._W, H = this._H, gr = { kind: kind, keepI: this._icons, keepT: this._txt, nodes: [], fill: null };
        for (var i = 0; i < 2; i++) {
            var n = new cc.Node();
            n.setContentSize(cc.size(W, H));
            n.setAnchorPoint(cc.p(cx / W, cy / H));
            n.setPosition(cx, cy);
            (i ? this._txt : this._icons).addChild(n);
            gr.nodes.push(n);
        }
        this._icons = gr.nodes[0];
        this._txt = gr.nodes[1];
        this._grps.push(gr);
        this._curGrp = gr;
        return gr;
    },

    _grpEnd: function (gr) {
        this._icons = gr.keepI;
        this._txt = gr.keepT;
        this._curGrp = null;
    },

    /**
     * Cụm `gr` ẩn tới lượt (sau `delay` giây) rồi bật về chỗ; `dir` = phía thẻ vừa bấm (-1 / 1) cho hàng trượt.
     * gr.land() (nếu có) chạy lúc cụm vừa chạm chỗ (logo: nhún + loé + chùm lấp lánh); gr.fill = thanh tiến độ chạy từ 0;
     * gr.count = { lbl, to, fmt, maxW } con số đếm lên cùng thanh.
     */
    _grpIn: function (gr, delay, dir) {
        var F = BB_FX_UI, g = this._lay.g, K = F.grp[gr.kind] || F.grp.pop;
        for (var j = 0; j < gr.nodes.length; j++) {
            var n = gr.nodes[j], x = n.getPositionX(), y = n.getPositionY();
            n.setVisible(false);
            n.setScale(K[0]);
            n.setPosition(x + K[1] * dir * g, y + K[2] * g);
            var seq = [cc.delayTime(delay), cc.show(),
                       cc.spawn(cc.moveTo(F.grpT, cc.p(x, y)), cc.scaleTo(F.grpT, 1)).easing(cc.easeBackOut())];
            if (j === 0 && gr.land) seq.push(cc.callFunc(gr.land));
            n.runAction(cc.sequence(seq));
        }
        if (gr.fill) {
            // thanh tiến độ chạy từ 0 khi hàng vừa vào chỗ (neo trái, xem _missionRow)
            var f = gr.fill, fs = f.getScaleX(), fy = f.getScaleY();
            f.setScaleX(fs * 0.02);
            f.runAction(cc.sequence(cc.delayTime(delay + F.grpT * 0.6),
                                    cc.scaleTo(F.barT, fs, fy).easing(cc.easeSineOut())));
        }
        if (gr.count) {
            var c = gr.count;
            bbCountUp(c.lbl, 0, c.to, F.barT, delay + F.grpT * 0.6, c.fmt, c.maxW);
        }
    },

    /** Mở thẻ `pg`, trượt trang mới vào từ phía thẻ đó (thứ tự trên thanh: MISSIONS | HOME | SKINS). */
    _goPage: function (pg) {
        var order = ['mission', 'menu', 'skins'];
        this._enterFx = order.indexOf(pg) > order.indexOf(this._page) ? 1 : -1;
        this._page = pg;
        this._buildUI();
    },

    /**
     * Bố cục sảnh theo mockup (BB_LM, y từ đỉnh, màn 1369 đv). Màn thấp hơn: dải TRANH (chồng khối) nhường chỗ trước,
     * còn 220 đv thì mới thu đều nhóm trên (logo, BEST) và nhóm dưới (PLAY, RESUME, thanh thẻ) theo g.
     * Trả { g, H (= chiều cao còn lại dưới banner), top(y mockup) -> y cocos, bot(y mockup tính từ đáy) -> y cocos }.
     */
    _lobbyLayout: function () {
        var H = this._top, M = BB_LM;
        var D = Math.max(0, BB_MOCK_H - H);
        var zone = M.stack.bot - M.stack.top;
        // dải chồng khối co theo đúng phần của nó trong mockup (466 / 1369) -> cả màn co đều như mockup thu nhỏ; chồng
        // khối 3D là hình chính của sảnh, co nó trước thì máy 20:9 (1111 đv) chỉ còn chồng khối bằng nửa bề ngang
        var shrink = Math.min(D * zone / BB_MOCK_H, zone - 220);
        var R = D - shrink;
        var scal = M.stack.top + BB_LM_BOT;
        var g = R > 0 ? Math.max(0.6, (scal - R) / scal) : 1;
        var top = this._top;
        return {
            g: g, H: H,
            top: function (y) { return top - y * g; },
            bot: function (y) { return (BB_MOCK_H - y) * g; },
            zoneTop: top - M.stack.top * g,
            zoneBot: (BB_MOCK_H - M.stack.bot) * g
        };
    },

    /**
     * Thanh ba thẻ dưới đáy đúng mockup: ô navy viền xanh, ô đang mở viền vàng; icon + nhãn xanh nhạt, thẻ đang mở
     * vàng. Trả về mép trên của thanh (đáy vùng nội dung).
     */
    _navBar: function () {
        var T = BB_LM.tabs, Y = this._lay, g = Y.g;
        var tabs = [{ id: 'mission', label: 'MISSIONS', ico: 'ic_missions' },
                    { id: 'menu',    label: 'HOME',     ico: 'ic_home' },
                    { id: 'skins',   label: 'SKINS',    ico: 'ic_skins' }];
        var h = T.h * g, cy = T.bot * g + h / 2, sx = this._W / 500;
        var gr = this._grpBegin(this._W / 2, cy, 'navUp');
        gr.lead = true;             // mở sảnh: cả thanh trồi từ đáy lên; đổi thẻ: đứng yên (_pageEnter)

        for (var i = 0; i < tabs.length; i++) {
            var cx = T.cx[i] * sx, w = T.w * sx;
            var sel = (this._page === tabs[i].id);
            var col = sel ? BBCol.pGold : BBCol.pBlue;
            var cell = bbNine(sel ? 'tab_on' : 'tab', w, h);
            cell.setPosition(cx, cy);
            this._icons.addChild(cell, 0);
            var ic = bbSpH(tabs[i].ico, T.ico * g);
            ic.setPosition(cx, cy + T.icoDy * g);
            ic.setColor(sel ? col : BBCol.icoBlue);
            this._icons.addChild(ic, 1);
            if (sel && typeof this._enterFx === 'number') {
                var is = ic.getScale();
                ic.setScale(is * 1.4);
                ic.runAction(cc.scaleTo(0.3, is).easing(cc.easeBackOut()));
            }
            var lb = this._label(tabs[i].label, cx, cy + T.lblDy * g, T.txt * g, col);
            // chữ mockup hẹp hơn Jersey: MISSIONS dài quá T.lblW thì nén NGANG (giữ cao chữ như mockup)
            var lw = lb.getContentSize().width;
            if (lw > T.lblW * sx) lb.setScaleX(T.lblW * sx / lw);

            if (tabs[i].id === 'mission' && this._missionReady()) {
                var dot = BBAssets.makeCoin(20 * g);
                dot.setPosition(cx + w * 0.28, cy + h * 0.3);
                this._icons.addChild(dot, 2);
                dot.runAction(cc.repeatForever(cc.sequence(
                    cc.moveBy(0.22, cc.p(0, 9 * g)).easing(cc.easeSineOut()),
                    cc.moveBy(0.22, cc.p(0, -9 * g)).easing(cc.easeSineIn()),
                    cc.delayTime(0.9))));
            }
            this._hit.push({ x: cx - w / 2, y: cy - h / 2, w: w, h: h, act: 'page:' + tabs[i].id });
        }
        this._grpEnd(gr);
        return cy + h / 2;
    },


    /** Có ít nhất một nhiệm vụ đã xong mà chưa bấm nhận. */
    _missionReady: function () {
        var ms = BBProfile.missions();
        for (var i = 0; i < ms.length; i++) {
            if (!ms[i].claimed && ms[i].prog >= ms[i].target) return true;
        }
        return false;
    },

    /** Hàng trên cùng (cả ba thẻ): nút BACK đỏ + biển xu, cùng chỗ với HUD ván chơi (BB_M). */
    _topBar: function () {
        var top = this._top, M = BB_M, g = this._lay.g, sx = this._W / 500;
        // Cú đếm ví lúc mở sảnh (dưới) mà sảnh dựng lại giữa chừng (nhận điểm danh, đổi thẻ) thì bỏ, in số thật — trừ khi
        // đang chờ xu bay về (_coinPending: số đang hiện do đường nhận thưởng đặt, giữ nguyên).
        if (this._coinRoll && this._coinRoll.intro) {
            this._coinRoll = null;
            if (!this._coinPending) this._coinShown = BBProfile.coins();
        }

        var bh = M.back.h * g, bx = M.back.cx * sx, by = top - M.back.cy * g;
        var gr = this._grpBegin(bx, by, 'pop');
        gr.lead = true;
        // bản một game trên iOS không được rời game: không vẽ nút BACK sảnh, không vùng chạm (phím back cứng giữ nguyên) (anh 11/12)
        var canLeave = !(typeof GameUtils !== 'undefined' && typeof GameUtils.canLeaveGame === 'function' && !GameUtils.canLeaveGame());
        if (canLeave) {
            var back = bbSpH('back', bh);
            back.setPosition(bx, by);
            this._icons.addChild(back);
            this._hit.push({ x: bx - bh / 2 - 8, y: by - bh / 2 - 8, w: bh + 16, h: bh + 16, act: 'back' });
        }
        if (bbCheatOn()) {
            var CH = BB_LM.cheat, chw = CH.w * g;
            this._btnAt('btn_red', bx + bh / 2 + CH.gap * g + chw / 2, by, chw, CH.h * g, 'CHEAT', CH.txt * g, 'cheat');
        }
        this._grpEnd(gr);

        var cw = M.coin.w * g, ch = M.coin.h * g, cx = (M.coin.r - M.coin.w / 2) * sx, cy = top - M.coin.cy * g;
        gr = this._grpBegin(cx, cy, 'wallet');
        gr.lead = true;             // mở sảnh: ví trượt vào từ mép phải
        var plate = bbNine('plate', cw, ch);
        plate.setPosition(cx, cy);
        this._icons.addChild(plate);
        var coin = BBAssets.makeCoin(M.coin.ico * g);
        coin.setPosition(cx - cw / 2 + 12 * g + M.coin.ico * g / 2, cy);
        this._icons.addChild(coin);
        var txL = cx - cw / 2 + 12 * g + M.coin.ico * g + 6 * g, txR = cx + cw / 2 - 10 * g;
        this._coinLbl = this._label('' + (this._coinPending ? this._coinShown : BBProfile.coins()),
                                    (txL + txR) / 2, cy, M.coin.txt * g, BBCol.cream);
        this._coinMaxW = txR - txL;
        bbSetFit(this._coinLbl, this._coinLbl.getString(), this._coinMaxW);
        bbCoinSpin(coin);
        this._grpEnd(gr);
        // toạ độ trong cụm ví = toạ độ màn (cụm neo tâm ví, con giữ toạ độ màn — xem _grpBegin), cụm đứng yên sau cú vào
        this._wallet = [{ n: coin, x: coin.getPositionX(), y: coin.getPositionY(), s: coin.getScale() },
                        { n: this._coinLbl, x: this._coinLbl.getPositionX(), y: this._coinLbl.getPositionY() }];
        this._coinTo = cc.p(coin.getPositionX(), coin.getPositionY());
        // MỞ sảnh: ví đếm từ 0 lên số thật khi vừa trượt vào (anh 05/11 "chưa wow"); số dừng đúng ví, nảy chốt như nhận xu
        if (this._enterFx === 'rise' && !this._coinPending && BBProfile.coins() > 0) {
            this._coinShown = 0;
            bbSetFit(this._coinLbl, '0', this._coinMaxW);
            this._rollCoinTo(BBProfile.coins(), BB_FX_UI.walletAt);
            if (this._coinRoll) this._coinRoll.intro = true;
        }
    },

    // ── trang HOME ──────────────────────────────────────────────────

    /**
     * Trang HOME đúng mockup màn 1: logo BLOCK BLAST, vương miện + biển BEST, chồng khối trên bệ đá, nút PLAY xanh lá
     * to, nút RESUME xanh dương (chỉ hiện khi có ván dở — không có ván dở mà có nút RESUME thì bấm vào không ra gì).
     */
    _pageMenu: function (navH) {
        var M = BB_LM, Y = this._lay, g = Y.g, cx = this._W / 2;

        var F = BB_FX_UI, ly = Y.top(M.logo.cy), self = this;
        var gr = this._grpBegin(cx, ly, 'drop');
        var logo = bbSpW('logo', M.logo.w * g);
        logo.setPosition(cx, ly);
        this._icons.addChild(logo);
        bbBob(logo, F.logoBob * g, F.bobT);
        // loé = bản cộng màu của chính logo (con của logo nên trôi theo); cứ logoFlashGap giây loé một lần
        var flash = bbFlashOf(logo, 'logo');
        bbFlashLoop(flash, F.logoFlashGap);
        var lw = M.logo.w * g, lh = lw * logo.getContentSize().height / Math.max(1, logo.getContentSize().width);
        // logo chạm chỗ (chỉ khi có cú vào trang): nhún giật nấc + loé + chùm lấp lánh toả ra
        gr.land = function () {
            var s = logo.getScale(), sq = [], L = F.landSq;
            for (var q = 0; q < L.length; q++) {
                sq.push(cc.scaleTo(0, s * L[q][0], s * L[q][1]));
                if (q < L.length - 1) sq.push(cc.delayTime(F.landHold));
            }
            logo.runAction(cc.sequence(sq));
            bbFlash(flash, 0);
            bbSparkleBurst(self._pTxt, cx, ly, F.burstR * g * 1.6, F.burstR * g, F.burstN, 9, F.twkSize * g);
        };
        this._grpEnd(gr);
        this._spark.push([cx - lw * 0.45, ly - lh * 0.4, lw * 0.9, lh * 0.8]);

        gr = this._grpBegin(cx, Y.top(M.best.cy), 'pop');
        var crown = BBAssets.makeCrown(M.crown.h * 1.22 * g);
        crown.setPosition(cx, Y.top(M.crown.cy));
        this._icons.addChild(crown);
        var cr = BB_FX_UI.crownRot, ct = BB_FX_UI.bobT * 0.75;
        crown.setRotation(-cr);
        crown.runAction(cc.repeatForever(cc.sequence(
            cc.rotateTo(ct, cr).easing(cc.easeSineInOut()),
            cc.rotateTo(ct, -cr).easing(cc.easeSineInOut()))));
        var bp = bbNine('plate', M.best.w * g, M.best.h * g);
        bp.setPosition(cx, Y.top(M.best.cy));
        this._icons.addChild(bp);
        var bt = this._label('BEST ' + this._loadInt(BB_BEST_KEY), cx, Y.top(M.best.cy), M.best.txt * g, BBCol.pGold);
        bbSetFit(bt, bt.getString(), (M.best.w - 30) * g);
        this._grpEnd(gr);

        gr = this._grpBegin(cx, Y.zoneBot, 'rise');
        this._homeArt(cx, Y.zoneTop, Y.zoneBot);
        this._grpEnd(gr);
        this._floatBlocks(Y.zoneTop, Y.zoneBot);

        var run = BBProfile.loadRun();
        gr = this._grpBegin(cx, Y.bot(M.play.cy), 'pop');
        var play = this._btnAt('btn_play', cx, Y.bot(M.play.cy), M.play.w * g, M.play.h * g, 'PLAY',
                               M.play.txt * g, 'play');
        bbBreathe(play);
        bbShine(play, M.play.w * g, M.play.h * g, 1.1);       // vệt sáng quét qua nút PLAY (lần đầu khi sảnh đã vào xong)
        this._grpEnd(gr);
        if (run) {
            gr = this._grpBegin(cx, Y.bot(M.resume.cy), 'pop');
            this._btnAt('btn_resume', cx, Y.bot(M.resume.cy), M.resume.w * g, M.resume.h * g, 'RESUME',
                        M.resume.txt * g, 'resume');
            this._grpEnd(gr);
        }
    },

    /**
     * Tranh trang HOME (mockup màn 1): chồng khối hình tháp 1-3-4-5 trên bệ đá tròn, ghép từ CHÍNH khối của skin đang
     * chọn — đổi skin là tranh sảnh đổi theo. Màu từng ô chép theo mockup. Dải tranh từ zoneTop xuống zoneBot (cocos);
     * cỡ khối theo chiều cao dải (mockup: dải 466, tháp + bệ 350, khối ~80).
     */
    /**
     * Chồng khối 3D trên bệ đá của skin đang chọn (tờ bb_extra, mockup màn 1): ảnh rời bb_stack_<skin>.webp, đáy bệ
     * cách đáy dải (BB_LM.stack.bot - stackImg.bot) đv; dải thấp (màn ngắn) thì co cả ảnh theo dải.
     */
    _homeArt: function (cx, zoneTop, zoneBot) {
        var zh = zoneTop - zoneBot, S = BB_LM.stackImg, k = zh / (BB_LM.stack.bot - BB_LM.stack.top);
        if (zh < 120) return;
        var sp = new cc.Sprite(BB_DIR + 'bb_stack_' + BBAssets.skin() + '.webp');
        var cs = sp.getContentSize();
        if (!(cs.width > 0)) return;
        var w = S.w * k;                         // bệ rộng hơn màn chút ít: mockup cũng tràn mép
        sp.setScale(w / cs.width);
        sp.setAnchorPoint(cc.p(0.5, 0));
        sp.setPosition(cx, zoneBot + (BB_LM.stack.bot - S.bot) * k);
        this._icons.addChild(sp, 0);
        bbBob(sp, BB_FX_UI.stackBob * k, BB_FX_UI.bobT * 1.25);
        bbSquash(sp, BB_FX_UI.squash, BB_FX_UI.squashGap);      // neo đáy bệ (anchor 0.5, 0): nén xuống rồi vươn lên
    },



    /**
     * Khối nhỏ của CHÍNH skin đang chọn trôi chậm lên từ sau chồng khối HOME (BB_FX_UI.float*) — vật chủ đề trôi, nằm
     * SAU mọi cụm trang (z -1) nên chỉ lộ ra ở khoảng trời hai bên tháp. Node chủ ở tầng trang: dựng lại trang là gỡ hết.
     */
    _floatBlocks: function (zoneTop, zoneBot) {
        var F = BB_FX_UI, g = this._lay.g, W = this._W, zh = zoneTop - zoneBot, skin = BBAssets.skin();
        if (zh < 120) return;
        var host = new cc.Node();
        this._icons.addChild(host, -1);
        var one = function () {
            var col = 1 + Math.floor(Math.random() * BB_COLORS);
            var sp = BBAssets.makeBlockAt(col, F.floatSize * g * (0.7 + Math.random() * 0.6), skin);
            // hai dải hai bên tháp (giữa là thân tháp che mất), từ lưng chừng tháp trở lên
            var side = Math.random() < 0.5 ? 0 : 1;
            sp.setPosition(W * (side ? 0.72 + Math.random() * 0.22 : 0.06 + Math.random() * 0.22),
                           zoneBot + zh * (0.35 + Math.random() * 0.3));
            sp.setOpacity(0);
            host.addChild(sp);
            var t = F.floatT * (0.8 + Math.random() * 0.4);
            sp.runAction(cc.sequence(
                cc.spawn(cc.moveBy(t, cc.p((Math.random() - 0.5) * 30 * g, F.floatDy * g)),
                         cc.sequence(cc.fadeTo(t * 0.25, F.floatOp), cc.delayTime(t * 0.45), cc.fadeTo(t * 0.3, 0))),
                cc.removeSelf()));
        };
        host.runAction(cc.repeatForever(cc.sequence(cc.delayTime(F.floatGap), cc.callFunc(one))));
    },

    // ── trang MISSIONS ──────────────────────────────────────────────

    /**
     * Trang MISSIONS (mockup không vẽ trang này — dựng bằng đúng bộ mảnh của trang SKINS): biển tiêu đề như BLOCK
     * SKINS, rồi bốn thẻ viền vàng: điểm danh + ba nhiệm vụ ngày.
     */
    _pageMissions: function (navH) {
        var M = BB_LM, Y = this._lay, g = Y.g, W = this._W;
        this._titlePlate('DAILY MISSIONS');
        var ms = BBProfile.missions();
        var top = Y.top(M.title.cy + M.title.h / 2) - 26 * g, bot = navH + 24 * g;
        var n = ms.length + 1, gap = 16 * g;
        var rowH = Math.min(150 * g, (top - bot - gap * (n - 1)) / n);
        var block = rowH * n + gap * (n - 1);
        var y = top - Math.max(0, (top - bot - block) / 2);
        var x = 12, w = W - 24;
        y -= rowH;
        var gr = this._grpBegin(x + w / 2, y + rowH / 2, 'row');
        this._dailyRow(x, y, w, rowH);
        this._grpEnd(gr);
        for (var i = 0; i < ms.length; i++) {
            y -= gap + rowH;
            gr = this._grpBegin(x + w / 2, y + rowH / 2, 'row');
            this._missionRow(ms[i], i, x, y, w, rowH);
            this._grpEnd(gr);
        }
    },

    /** Biển tiêu đề trang (mockup "BLOCK SKINS"): biển navy, chữ vàng viền mực. */
    _titlePlate: function (str) {
        var M = BB_LM, Y = this._lay, g = Y.g, cx = this._W / 2, cy = Y.top(M.title.cy);
        var gr = this._grpBegin(cx, cy, 'pop');
        var tp = bbNine('plate', M.title.w * g, M.title.h * g);
        tp.setPosition(cx, cy);
        this._icons.addChild(tp);
        var t = this._label(str, cx, cy, M.title.txt * g, BBCol.pGold, 4);
        bbSetFit(t, str, (M.title.w - 40) * g);
        this._grpEnd(gr);
        this._spark.push([cx - M.title.w * g / 2, cy - M.title.h * g / 2, M.title.w * g, M.title.h * g]);
    },

    /**
     * Nút mời bấm của thẻ (CLAIM nhiệm vụ / điểm danh): thở + vệt sáng quét + lấp lánh quanh nút. `b` = node nút từ
     * _btnAt, tâm (bx, by) cỡ bw x bh.
     */
    _callBtn: function (b, bx, by, bw, bh) {
        bbBreathe(b);
        bbShine(b, bw, bh, 0.9);
        this._spark.push([bx - bw / 2, by - bh / 2, bw, bh]);
    },

    /**
     * Thẻ điểm danh: xu to bên trái, tên + ngày / chuỗi, nút CLAIM (xanh lá) hoặc biển DONE. Popup điểm danh tự bật lúc
     * mở sảnh, nên thẻ này là đường quay lại cho người lỡ đóng popup; đã nhận hôm nay thì chỉ còn chữ, không bấm được.
     */
    _dailyRow: function (x, y, w, h) {
        var st = BBProfile.dailyStatus(), g = this._lay.g;
        // như thẻ nhiệm vụ: khung vàng chỉ khi còn nhận được, nhận rồi thì khung xanh + biển DONE tối (_doneChip).
        // Khung vàng = tray_gold, chính khung xanh đổi màu (anh 01/11: "giống hệt border xanh, chỉ khác màu")
        var card = bbNine(st.canClaim ? 'tray_gold' : 'tray', w, h);
        card.setPosition(x + w / 2, y + h / 2);
        this._icons.addChild(card);

        var cs = Math.min(h * 0.5, 62 * g);
        var coin = BBAssets.makeCoin(cs);
        coin.setPosition(x + 22 * g + cs / 2, y + h / 2);
        if (!st.canClaim) coin.setOpacity(130);
        this._icons.addChild(coin);

        var bw = 150 * g, bh = Math.min(h * 0.56, 70 * g), bx = x + w - 18 * g - bw / 2, by = y + h / 2;
        var tx = x + 22 * g + cs + 16 * g, tw = bx - bw / 2 - 12 * g - tx;
        var t1 = this._label('DAILY CHECK-IN', tx, y + h * 0.64, 30 * g, BBCol.cream);
        t1.setAnchorPoint(cc.p(0, 0.525));
        bbSetFit(t1, 'DAILY CHECK-IN', tw);
        var t2 = this._label('DAY ' + st.day + '  STREAK ' + st.streak, tx, y + h * 0.32, 24 * g, BBCol.pBlue);
        t2.setAnchorPoint(cc.p(0, 0.525));
        bbSetFit(t2, t2.getString(), tw);

        if (st.canClaim) {
            this._callBtn(this._btnAt('btn_green', bx, by, bw, bh, '+' + st.reward, 32 * g, 'daily'), bx, by, bw, bh);
        } else {
            this._doneChip(bx, by, bw, bh, 28 * g);
        }
    },

    // ── trang SKINS ─────────────────────────────────────────────────

    /**
     * Trang SKINS đúng mockup màn 3: biển "BLOCK SKINS", lưới 2x2 thẻ viền vàng — xem trước khối của skin, tên, biển
     * SELECTED (xanh lá) / SELECT (xanh dương, đã mua) / giá có xu (navy).
     * Thẻ co theo dải giữa biển tiêu đề và thanh thẻ, giữ tỉ lệ lề trên / dưới của mockup (127 : 90).
     */
    _pageSkins: function (navH) {
        var M = BB_LM, C = M.cards, Y = this._lay, g = Y.g, sx = this._W / 500;
        bbArtUse(BB_SKIN_IDS);
        this._titlePlate('BLOCK SKINS');
        var top = Y.top(M.title.cy + M.title.h / 2), bot = navH;
        var need = 2 * C.h + (C.cy[1] - C.cy[0] - C.h);
        var cs = Math.min(1, (top - bot - 40 * g) / need);
        var spare = (top - bot) - need * cs;
        var y0 = top - spare * (127 / 217) - C.h * cs / 2;
        var skins = BBProfile.SKINS;
        for (var i = 0; i < skins.length && i < 4; i++) {
            var cx = C.cx[i % 2] * sx, cy = y0 - Math.floor(i / 2) * (C.cy[1] - C.cy[0]) * cs;
            var gr = this._grpBegin(cx, cy, 'pop');
            this._skinCard(skins[i], cx, cy, cs, i);
            this._grpEnd(gr);
        }
    },

    /**
     * Thẻ một nhiệm vụ: tên ở băng trên, thanh tiến độ pixel + số ở băng dưới, bên phải nút CLAIM (xanh lá) khi đủ /
     * biển DONE khi đã nhận / biển thưởng (xu + số) khi chưa đủ.
     */
    _missionRow: function (m, index, x, y, w, h) {
        var done = m.prog >= m.target, g = this._lay.g;
        var card = bbNine(done && !m.claimed ? 'tray_gold' : 'tray', w, h);
        card.setPosition(x + w / 2, y + h / 2);
        this._icons.addChild(card);

        var bw = 150 * g, bh = Math.min(h * 0.56, 70 * g), bx = x + w - 18 * g - bw / 2, by = y + h / 2;
        var tx = x + 22 * g, tw = bx - bw / 2 - 14 * g - tx;
        var t = this._label(m.label, tx, y + h * 0.66, 26 * g, m.claimed ? BBCol.textOff : BBCol.cream);
        t.setAnchorPoint(cc.p(0, 0.525));
        bbSetFit(t, m.label, tw);

        var numW = 96 * g, barW = tw - numW, barH = 30 * g, barY = y + h * 0.30;
        var bar = bbNine('bar', barW, barH);
        bar.setPosition(tx + barW / 2, barY);
        this._icons.addChild(bar);
        var f = m.target > 0 ? Math.min(1, m.prog / m.target) : 0;
        if (f > 0) {
            var fw = Math.max(barH * 0.9, (barW - 8 * g) * f), fh = barH - 10 * g;
            var fill = bbNine('bar_fill', fw, fh);
            fill.setAnchorPoint(cc.p(0, 0.5));           // neo trái: hoạt cảnh vào trang cho thanh chạy từ 0 (_grpIn)
            fill.setPosition(tx + 4 * g, barY);
            this._icons.addChild(fill, 1);
            if (this._curGrp) this._curGrp.fill = fill;
        }
        var num = this._label(Math.min(m.prog, m.target) + '/' + m.target, tx + barW + numW / 2, barY, 22 * g,
                              BBCol.pBlue);
        bbSetFit(num, num.getString(), numW - 8 * g);
        if (this._curGrp && f > 0) {
            // số tiến độ đếm lên cùng lúc thanh chạy (_grpIn); bậc cuối = đúng chuỗi vừa dựng
            var tgt = m.target;
            this._curGrp.count = { lbl: num, to: Math.min(m.prog, m.target), maxW: numW - 8 * g,
                                   fmt: function (v) { return v + '/' + tgt; } };
        }

        if (m.claimed) {
            this._doneChip(bx, by, bw, bh, 28 * g);
        } else if (done) {
            this._callBtn(this._btnAt('btn_green', bx, by, bw, bh, 'CLAIM', 30 * g, 'claim:' + index), bx, by, bw, bh);
        } else {
            this._pricePlate(bx, by, bw, bh, '+' + BBProfile.missionReward(m.type), 28 * g, true);
        }
    },

    /**
     * Một thẻ skin (mockup màn 3), tâm (cx, cy), co cs: khối xem trước, tên, biển trạng thái.
     */
    _skinCard: function (sk, cx, cy, cs, idx) {
        var C = BB_LM.cards, owned = BBProfile.owns(sk.id), sel = (BBProfile.selected() === sk.id);
        var w = C.w * cs, h = C.h * cs, top = cy + h / 2;
        var card = bbNine('card', w, h);
        card.setPosition(cx, cy);
        this._icons.addChild(card);

        this._skinScene(sk, cx, top, w, cs);
        // viền thẻ (card_rim = chính khung card bỏ ruột navy) vẽ lại ĐÈ lên ảnh cảnh: anh 01/11 "ảnh nền đè lên border
        // khung" — khối góc vàng lấn vào trong ~33 đv, thụt ảnh cảnh cách nào cũng che mất nó
        var rim = bbNine('card_rim', w, h);
        rim.setPosition(cx, cy);
        this._icons.addChild(rim, 0);
        this._skinPreview(sk, cx, top, cs, idx);
        var nm = this._label(sk.name, cx, top - C.nameDy * cs, C.nameTxt * cs, BBCol.cream);
        bbSetFit(nm, sk.name, w - 20 * cs);

        var py = top - C.plateDy * cs, ph = C.plateH * cs;
        // anh 01/11 "selected để màu khác với use": skin đang dùng = biển tối viền vàng chữ vàng (trạng thái, không bấm),
        // skin đã mua = nút xanh lá USE (hành động) -> hai thứ không còn cùng dáng nút
        if (sel) {
            this._plateText('plate_gold', cx, py, C.plateW * cs, ph, 'SELECTED', C.plateTxt * cs, BBCol.pGold);
            // thẻ đang dùng lấp lánh: quanh biển SELECTED + cụm khối xem trước
            this._spark.push([cx - C.plateW * cs / 2, py - ph / 2, C.plateW * cs, ph],
                             [cx - w * 0.35, top - C.nameDy * cs + 30 * cs, w * 0.7, (C.nameDy - 70) * cs]);
        } else if (owned) {
            this._btnAt('btn_green', cx, py, C.plateW * cs, ph, 'USE', C.plateTxt * cs, 'sel:' + sk.id);
        } else {
            // mockup màn 3: giá luôn sáng (400 vẫn vàng dù ví 350); thiếu xu thì bấm vào kêu "deny"
            this._pricePlate(cx, py, C.priceW * cs, ph, '' + sk.cost, C.plateTxt * cs, true, 'buy:' + sk.id);
        }
    },

    /**
     * Ô cảnh của thẻ skin: cắt từ CHÍNH ảnh nền của skin đó (bb_bg_<skin>.webp — không thêm file tải), lót sau cụm khối
     * xem trước, mép dưới tan dần vào lòng thẻ navy (8 dải LayerColor như bbBgPlate).
     */
    _skinScene: function (sk, cx, top, w, cs) {
        var T = BB_LM.cardScene, r = T.crop[sk.id] || T.crop.pixel;
        // viền Scale9 không co theo cs (bbNine giữ bề dày viền = px atlas / BB_ART_S) -> lề ảnh cảnh tính theo px viền
        var e = T.edge / BB_ART_S, ww = w - 2 * e, wh = T.bot * cs - e, rh = Math.round(r[2] * wh / ww);
        var tex = cc.textureCache.addImage(BB_DIR + 'bb_bg_' + sk.id + '.webp');
        if (!tex) return;
        var sp = new cc.Sprite(tex, cc.rect(r[0], r[1], r[2], rh));
        sp.setScale(ww / r[2]);
        sp.setAnchorPoint(cc.p(0.5, 1));
        sp.setPosition(cx, top - e);
        this._icons.addChild(sp, 0);
        var c = T.col, n = 8, bh = T.fade * cs / n, y0 = top - T.bot * cs;
        for (var i = 0; i < n; i++) {
            var l = new cc.LayerColor(cc.color(c[0], c[1], c[2], Math.round(255 * (n - i - 0.5) / n)), ww, bh);
            l.setPosition(cx - ww / 2, y0 + i * bh);
            this._icons.addChild(l, 0);
        }
    },

    /** Cụm khối xem trước của thẻ skin (frame prev_<skin> trong bb_ui, tờ bb_extra), cỡ + chỗ đo trên mockup màn 3. */
    _skinPreview: function (sk, cx, top, cs, idx) {
        var P = BB_LM.prevs, p = P[sk.id] || P.pixel;
        var sp = bbSpW('prev_' + sk.id, p[0] * cs);
        sp.setPosition(cx + P.dx * cs, top - p[1] * cs);
        this._icons.addChild(sp, 1);
        // chu kỳ lệch nhau theo thẻ: bốn cụm không bao giờ nhấp nhô / nhún cùng nhịp
        bbBob(sp, 4 * cs, BB_FX_UI.bobT * 0.8 + 0.17 * (idx || 0));
        bbSquash(sp, BB_FX_UI.prevSquash, BB_FX_UI.squashGap * 1.2 + 0.55 * (idx || 0));
    },

    // ── helper vẽ ───────────────────────────────────────────────────

    /** Nút mặt Scale9 `face` tâm (cx, cy) cỡ w x h + chữ, đăng ký vùng chạm `act`. */
    _btnAt: function (face, cx, cy, w, h, text, size, act, icon) {
        var b = bbButton(face, w, h, text, size, icon);
        b.setPosition(cx, cy);
        this._icons.addChild(b, 2);
        if (act) this._hit.push({ x: cx - w / 2, y: cy - h / 2, w: w, h: h, act: act });
        return b;
    },

    /** Biển trơn `face` + chữ giữa (SELECTED / DONE), không bấm được. */
    _plateText: function (face, cx, cy, w, h, text, size, col) {
        var pl = bbNine(face, w, h);
        pl.setPosition(cx, cy);
        this._icons.addChild(pl, 2);
        var t = this._label(text, cx, cy, size, col, Math.max(2, Math.round(size * 0.09)),
                            BBCol[BB_BTN_OUT[face] || 'ink']);
        bbSetFit(t, text, w - 16);
    },

    /** Bảng CHEAT xu (chỉ gói test, bbCheatOn): mỗi nút cộng / trừ ngay vào ví (không âm); CLOSE dựng lại sảnh. */
    _openCheat: function () {
        if (this._bbCheat) return;
        var self = this, G = BB_CHEAT_GOLD, rows = [[], []], i;
        var add = function (n) {
            return function () {
                BBProfile.setCoins(BBProfile.coins() + n);
                BlockBlastSoundEngine.playCoin();
                self._coinRoll = null;          // cú đếm ví lúc mở sảnh còn chạy thì bỏ, in thẳng số mới
                self._coinShown = BBProfile.coins();
                if (self._coinLbl) {
                    self._coinLbl.setString('' + BBProfile.coins());
                    bbSetFit(self._coinLbl, self._coinLbl.getString(), self._coinMaxW);
                }
            };
        };
        for (i = 0; i < G.length; i++) {
            rows[G[i] > 0 ? 0 : 1].push({ text: (G[i] > 0 ? '+' : '') + G[i], face: G[i] > 0 ? 'btn_green' : 'btn_red',
                                          cb: add(G[i]) });
        }
        // hoàn thành hết nhiệm vụ hôm nay (chưa nhận): tiến độ = mục tiêu, nhận thưởng vẫn bấm CLAIM như thường
        rows.push([{ text: 'ALL MISSIONS', face: 'btn_gold', cb: function () {
            var ms = BBProfile.missions();
            for (var k = 0; k < ms.length; k++) BBProfile.missionProgress(ms[k].type, ms[k].target, 'max');
            BlockBlastSoundEngine.playCoin();
        } }]);
        rows.push([{ text: 'CLOSE', face: 'btn_blue', cb: function () { self._closeCheat(); } }]);
        this._bbCheat = bbDialog(this, { title: 'CHEAT', body: [{ text: 'GOLD', size: 40 }], buttons: rows });
    },
    _closeCheat: function () {
        if (!this._bbCheat) return;
        this._bbCheat.close();
        this._bbCheat = null;
        this._buildUI();
    },

    /** Biển giá navy: xu + số, căn thành một cụm giữa biển. `act` có thì bấm được (mua skin). */
    _pricePlate: function (cx, cy, w, h, text, size, afford, act) {
        var pl = bbNine('plate_price', w, h);
        pl.setPosition(cx, cy);
        this._icons.addChild(pl, 2);
        var cs = h * 0.66, coin = BBAssets.makeCoin(cs);
        var t = this._label(text, 0, cy, size, afford ? BBCol.cream : BBCol.textOff);
        var tw = t.getContentSize().width, gap = 8;
        var x0 = cx - (cs + gap + tw) / 2;
        coin.setPosition(x0 + cs / 2, cy);
        if (!afford) coin.setColor(BBCol.textOff);
        this._icons.addChild(coin, 3);
        t.setPositionX(x0 + cs + gap + tw / 2);
        if (act) this._hit.push({ x: cx - w / 2, y: cy - h / 2, w: w, h: h, act: act });
    },

    /**
     * Nhiệm vụ đã nhận: biển TỐI (cùng dáng biển thưởng, không phải nút) + dấu tích + DONE xanh nhạt. Anh 01/11: biển
     * DONE xanh lá trông như nút CLAIM, người chơi cứ bấm vào.
     */
    _doneChip: function (cx, cy, w, h, size) {
        var pl = bbNine('plate_price', w, h);
        pl.setPosition(cx, cy);
        this._icons.addChild(pl, 2);
        var cs = h * 0.6, tick = bbSpH('ic_check', cs);
        tick.setColor(BBCol.green);
        var t = this._label('DONE', 0, cy, size, BBCol.green);
        var tw = t.getContentSize().width, gap = 8, x0 = cx - (cs + gap + tw) / 2;
        tick.setPosition(x0 + cs / 2, cy);
        this._icons.addChild(tick, 3);
        t.setPositionX(x0 + cs + gap + tw / 2);
    },

    /** Nhãn chữ pixel, tâm (x, y), viền `out` px (mặc định 2) màu `outCol` (mặc định mực). */
    _label: function (str, x, y, size, color, out, outCol) {
        var t = bbTxt(str, size, color, out === undefined ? 2 : out, outCol || BBCol.ink);
        t.setPosition(x, y);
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
        var to = this._coinTo || cc.p(this._W - 90, this._top - 80);
        var toX = to.x, toY = to.y;
        count = Math.max(1, Math.min(BB_COIN_FLY.max, count || 8));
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
                var rad = BB_COIN_FLY.rad + Math.random() * BB_COIN_FLY.radJ;
                var sx = fromX + Math.cos(ang) * rad;
                var sy = fromY + Math.sin(ang) * rad * 0.6;
                // Xu chính rõ + hai bản mờ trễ pha = cái đuôi mờ phía sau.
                var ghosts = [{ op: 255, lag: 0 }, { op: 120, lag: 0.06 }, { op: 55, lag: 0.12 }];
                for (var g = 0; g < ghosts.length; g++) {
                    (function (gh, isMain) {
                        var c;
                        try { c = BBAssets.makeCoin(BB_COIN_FLY.size); } catch (e) { return; }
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
                            cc.callFunc(function () { if (isMain) self._coinHit(); }),
                            cc.removeSelf()
                        ));
                    })(ghosts[g], g === 0);
                }
            })(i);
        }
    },

    /**
     * Một đồng xu chính chạm ví: tiếng xu (anh 05/11 "thiếu sound nhận gold" — trước chỉ kêu một tiếng lúc BẤM nhận
     * nhiệm vụ, điểm danh thì im). Nhiều đồng chạm sát nhau thì nhịp tiếng giãn tối thiểu BB_COIN_FLY.gap giây cho khỏi
     * thành một tiếng rè.
     */
    _coinHit: function () {
        var t = Date.now();
        if (this._coinSndAt && t - this._coinSndAt < BB_COIN_FLY.gap * 1000) return;
        this._coinSndAt = t;
        BlockBlastSoundEngine.playCoin();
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
            if (p.s) p.n.setScale(p.s);     // xu đang lật dở thì trả về cỡ đủ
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
    _rollCoinTo: function (target, delay) {
        this._coinShown = Math.round(this._coinShown);
        if (!this._coinLbl || target === this._coinShown) {
            this._coinShown = target;
            this._coinRoll = null;
            if (this._coinLbl) bbSetFit(this._coinLbl, '' + target, this._coinMaxW || 999);
            return;
        }
        var diff = Math.abs(target - this._coinShown);
        this._coinRoll = {
            from: this._coinShown, to: target, t: -(delay || 0),     // t âm = còn chờ (ví đang trượt vào)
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
        var k = Math.max(0, Math.min(1, r.t / r.dur));
        k = 1 - (1 - k) * (1 - k);      // easeOut bậc hai: vọt lúc đầu, thắng dần về đích
        this._coinShown = Math.round(r.from + (r.to - r.from) * k);
        bbSetFit(this._coinLbl, '' + this._coinShown, this._coinMaxW || 999);
        if (r.t >= r.dur) {
            this._coinShown = r.to;
            bbSetFit(this._coinLbl, '' + r.to, this._coinMaxW || 999);
            this._coinRoll = null;
            var s0 = this._coinLbl.getScale();
            // Cái nảy chốt hạ đặt Ở CUỐI cú bò: nó là dấu chấm câu "xong, đây là
            // số của anh". Để ở đầu thì nó nảy trong lúc số còn chạy, hai chuyển
            // động chồng nhau thành nhiễu.
            this._coinLbl.stopAllActions();
            this._coinLbl.runAction(cc.sequence(
                cc.scaleTo(0.09, s0 * 1.30),
                cc.scaleTo(0.15, s0).easing(cc.easeBackOut())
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
                if (self._bbLeave) { bbLeavePopup(self); return; }
                if (self._bbCheat) { self._closeCheat(); return; }
                if (self._page !== 'menu') { self._goPage('menu'); return; }
                bbLeavePopup(self);
            }
        });
        cc.eventManager.addListener(this._keyListener, this);
    },

    /**
     * Mở popup điểm danh — một cửa cho cả lần tự bật lúc mở sảnh lẫn thẻ DAILY CHECK-IN ở MISSIONS. Cờ _dailyOn (không
     * giữ tham chiếu layer: layer đã gỡ mà gọi hàm của nó là "Invalid Native Object") chặn hai popup chồng nhau; popup
     * chỉ đóng qua _finish -> onDone nên cờ luôn được hạ.
     */
    _openDaily: function () {
        if (this._dailyOn) return;
        var self = this;
        this._dailyOn = true;
        this.addChild(new BlockBlastDaily(function () { self._dailyOn = false; self._buildUI(); }), 200);
    },

    _onButton: function (act) {
        if (act.indexOf('page:') === 0) {
            var pg = act.slice(5);
            if (pg === this._page) return;      // bấm lại đúng thẻ đang mở
            BlockBlastSoundEngine.playPlace();  // tiếng "tách" nhẹ, xác nhận đã đổi thẻ
            this._goPage(pg);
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
        if (act === 'daily') { this._openDaily(); return; }
        if (act === 'back') { bbLeavePopup(this); return; }
        if (act === 'cheat') { this._openCheat(); return; }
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
                if (!from) BlockBlastSoundEngine.playCoin();   // có xu bay thì kêu lúc từng đồng chạm ví (_coinHit)
                // Số trên ví ĐỢI xu bay tới mới nhảy. Cộng ngay thì bầy xu bay
                // về một ô đã hiện sẵn con số mới — mắt không nối được hai việc,
                // đúng cái anh nói "ấn claim ko thấy nhận đc gì".
                this._coinShown = before;
                this._coinPending = true;
            }
            this._buildUI();
            if (got > 0 && from) {
                this._flyCoins(from.x, from.y, bbCoinCount(got));
            }
            return;
        }
        if (act.indexOf('buy:') === 0) {
            var id = act.slice(4);
            if (BBProfile.buySkin(id)) {
                BBProfile.selectSkin(id);
                Analytics.logEvent('bb_buy_skin', 'count');
                BlockBlastSoundEngine.playBest();
            } else {
                BlockBlastSoundEngine.playDeny();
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
        // Phủ tối đứng riêng; mọi thứ còn lại nằm trong _box (trục ở giữa màn, con vẫn đặt theo toạ độ màn) để bung
        // cả khối (BB_FX_UI). Vùng chạm _hit tính theo chỗ đứng cuối, không theo lúc đang bung.
        var F = BB_FX_UI;
        this._scrim = new cc.LayerColor(BBCol.scrim, this._W, this._H);
        this.addChild(this._scrim, 0);
        this._box = new cc.Node();
        this._box.setContentSize(this._W, this._H);
        this._box.setAnchorPoint(cc.p(0.5, 0.5));
        this._box.setPosition(this._W / 2, this._H / 2);
        this.addChild(this._box, 1);
        this._dn = new cc.Node();
        this._box.addChild(this._dn, 1);
        this._txt = new cc.Node();
        this._box.addChild(this._txt, 4);   // chữ trên khung / nút (khung Scale9 nằm ở _icons)
        this._icons = new cc.Node();
        this._box.addChild(this._icons, 3);
        this._build();
        this._initTouch();
        this._scrim.setOpacity(0);
        this._scrim.runAction(cc.fadeTo(F.scrimT, BBCol.scrim.a));
        this._box.setScale(F.popK0);
        this._box.runAction(cc.scaleTo(F.popT, 1).easing(cc.easeBackOut()));
        return true;
    },

    /**
     * Popup điểm danh kiểu mockup GAME OVER: khung navy viền vàng, biển đỏ "DAILY CHECK-IN", dòng ngày / chuỗi, lưới 7
     * ô (4 + 3; hôm nay viền vàng, ngày đã nhận mờ + dấu tick), nút CLAIM (xanh lá) và AD x2 (vàng, icon video).
     */
    _build: function () {
        var W = this._W, H = this._H, P = BB_PM, F = BB_FX_UI, i;
        this._dn.removeAllChildren();
        this._txt.removeAllChildren();
        this._icons.removeAllChildren();
        this._hit = [];

        var k = Math.min(1, (W - 16) / P.w), pw = P.w * k, ph = 640 * k;
        var cx = W / 2, cy = H / 2, top = cy + ph / 2;
        var panel = bbNine('panel', pw, ph);
        panel.setPosition(cx, cy);
        this._dn.addChild(panel, 1);
        // Mở (anh 05/11 "popup chưa wow"): khung bung (ctor) -> biển tiêu đề đóng dấu giật nấc -> dòng ngày -> 7 ô bung
        // lần lượt -> hai nút; ô HÔM NAY sáng nhịp + vệt sáng quét + lấp lánh, số thưởng của nó đếm lên; nút chính thở.
        // Mọi món giữ đúng toạ độ / cỡ cũ (chỉ thêm khối con để bung từng món), vùng chạm theo chỗ cuối.
        var ty = top - P.title.dy * k, tn = new cc.Node();
        tn.setPosition(cx, ty);
        this._dn.addChild(tn, 2);
        tn.addChild(bbNine('title', P.title.w * k, P.title.h * k), 0);
        var tt = bbTxt('DAILY CHECK-IN', P.title.txt * 0.9 * k, BBCol.cream, 5, BBCol.outRed);
        bbSetFit(tt, 'DAILY CHECK-IN', (P.title.w - 50) * k);
        tn.addChild(tt, 1);
        bbStampIn(tn, F.itemAt * 0.6, F.stampSteps, F.stampHold);

        var st = BBProfile.dailyStatus();
        var rewards = BBProfile.dailyRewards();
        var at = F.itemAt;
        bbPopIn(this._label('DAY ' + st.day + '   STREAK ' + st.streak, cx, top - 168 * k, 30 * k, BBCol.pBlue), at);
        at += F.itemGap;

        var gap = 12 * k, perRow = 4, cw = (pw - 56 * k - gap * (perRow - 1)) / perRow, ch = 118 * k;
        var rowTop = top - 200 * k;
        for (i = 0; i < rewards.length; i++) {
            var row = Math.floor(i / perRow), col = i % perRow;
            var inRow = Math.min(perRow, rewards.length - row * perRow);
            var rowW = inRow * cw + (inRow - 1) * gap;
            var x = cx - rowW / 2 + col * (cw + gap) + cw / 2;
            var y = rowTop - row * (ch + gap) - ch / 2;
            var isToday = (i + 1 === st.day), passed = (i + 1 < st.day);
            // một ô = một khối con tâm (x, y): khung < lớp sáng < xu < dấu tích < chữ (chữ luôn trên khung Scale9)
            var cn = new cc.Node();
            cn.setPosition(x, y);
            this._dn.addChild(cn, 2);
            cn.addChild(bbNine(isToday ? 'plate_gold' : 'plate_price', cw, ch), 0);
            var dt = bbTxt('DAY ' + (i + 1), 22 * k, passed ? BBCol.textOff : BBCol.cream, 2, BBCol.ink);
            dt.setPosition(0, ch * 0.30);
            cn.addChild(dt, 4);
            var c = BBAssets.makeCoin(34 * k);
            if (passed) c.setOpacity(110);
            cn.addChild(c, 2);
            if (isToday) bbBob(c, 5 * k, 0.45);     // xu của ô hôm nay nhún nhẹ
            var rl = bbTxt('' + rewards[i], 24 * k, passed ? BBCol.textOff : BBCol.pGold, 2, BBCol.ink);
            rl.setPosition(0, -ch * 0.30);
            cn.addChild(rl, 4);
            if (passed) {
                var tick = bbSpH('ic_check', 34 * k);
                tick.setColor(BBCol.green);
                cn.addChild(tick, 3);
            }
            var done = bbPopIn(cn, at + i * F.itemGap * 0.7);
            if (isToday) this._todayFx(cn, x, y, cw, ch, c, rl, rewards[i], done);
        }
        at += rewards.length * F.itemGap * 0.7;

        var reward = st.reward, bh = 96 * k, by = cy - ph / 2 + 44 * k + bh / 2, main, mw;
        var canAd = MyGameAds.getInstance().isRewardedForRewardReady();
        if (canAd) {
            var bw = (pw - 56 * k - 15 * k) / 2;
            bbPopIn(this._btn(cx - bw / 2 - 7.5 * k, by, bw, bh, 'btn_green', 'CLAIM +' + reward, 'claim1', null,
                              34 * k), at);
            at += F.itemGap;
            // thở nút x2 (giá trị gấp đôi), không thở cả hai: hai nút cùng phồng là nhiễu
            main = this._btn(cx + bw / 2 + 7.5 * k, by, bw, bh, 'btn_gold', 'x2 +' + (reward * 2), 'claim2',
                             'ic_video', 34 * k);
            mw = bw;
        } else {
            mw = P.btn.w * 1.4 * k;
            main = this._btn(cx, by, mw, bh, 'btn_green', 'CLAIM +' + reward, 'claim1', null, 34 * k);
        }
        var md = bbPopIn(main, at);
        bbBreatheLater(main, md, 1);
        bbShine(main, mw, bh, md + 0.25);
    },

    /**
     * Ô HÔM NAY (khối con `cn`, tâm màn (x, y), cỡ cw x ch, xu `coin`): sau khi bung xong (`at`) thì cả ô thở, xu sáng
     * nhịp (bản cộng màu của chính xu, đục todayOp, mỗi nhịp todayT giây), vệt sáng quét, lấp lánh quanh ô; số thưởng
     * `rl` đếm 0 -> `reward`.
     * Đã thử và bỏ: lớp sáng phủ lòng ô (lòng navy cộng sáng ra xám, đọc thành ô bị khoá) và quầng ô trắng sau ô (ra
     * một tấm khung vàng nhạt cứng cạnh). Không làm sáng bằng chính khung plate_gold: Scale9Sprite trên JSB nuốt
     * setOpacity / setColor, khung không mờ dần được.
     */
    _todayFx: function (cn, x, y, cw, ch, coin, rl, reward, at) {
        var F = BB_FX_UI;
        var glow = bbFlashOf(coin, 'coin');
        glow.setOpacity(F.todayOp[0]);
        glow.runAction(cc.sequence(cc.delayTime(at), cc.callFunc(function () {
            glow.runAction(cc.repeatForever(cc.sequence(
                cc.fadeTo(F.todayT, F.todayOp[1]).easing(cc.easeSineInOut()),
                cc.fadeTo(F.todayT, F.todayOp[0]).easing(cc.easeSineInOut()))));
        })));
        bbBreatheLater(cn, at, 1);
        bbShine(cn, cw, ch, at + 0.15, 1.8);
        bbCountUp(rl, 0, reward, F.countT, at - 0.1);
        bbSparkleZone(this._box, [[x - cw / 2, y - ch / 2, cw, ch]], 6, at, F.twkGap * 0.8, F.twkSize * 0.8);
    },

    _label: function (str, x, y, size, color, out, outCol) {
        var t = bbTxt(str, size, color, out === undefined ? 2 : out, outCol || BBCol.ink);
        t.setPosition(x, y);
        this._txt.addChild(t);
        return t;
    },
    /** Nút tâm (cx, cy) cỡ w x h, mặt `face`, icon tuỳ chọn trước chữ. */
    _btn: function (cx, cy, w, h, face, label, act, icon, size) {
        var b = bbButton(face, w, h, label, size, icon);
        b.setPosition(cx, cy);
        this._icons.addChild(b, 2);
        this._hit.push({ x: cx - w / 2, y: cy - h / 2, w: w, h: h, act: act, cx: cx, cy: cy });
        return b;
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
        var lobby = this.getParent();
        var fly = (got > 0 && from && lobby && lobby._flyCoins);
        this._out();
        if (fly) {
            lobby._coinShown = Math.max(0, BBProfile.coins() - got);
            lobby._coinPending = true;
        }
        this._onDone();
        if (fly) lobby._flyCoins(from.x, from.y, bbCoinCount(got));
        else if (got > 0) BlockBlastSoundEngine.playCoin();
    },

    /**
     * Rút popup (BB_FX_UI.outT: khung co về outK, phủ nhạt dần) rồi mới gỡ. Trong lúc rút listener vẫn đăng ký và nuốt
     * mọi chạm (_claimed = true -> onTouchBegan trả true + stopPropagation), nên cú bấm CLAIM không lọt xuống nút của
     * sảnh vừa dựng lại bên dưới; gỡ listener ngay trước khi gỡ layer. Xu bay (z 300 của sảnh) nằm trên popup (z 200).
     */
    _out: function () {
        var F = BB_FX_UI, self = this;
        this._box.stopAllActions();
        this._scrim.stopAllActions();
        this._scrim.runAction(cc.fadeTo(F.outT, 0));
        // chỉ co khung + nhạt PHỦ: khung / nút là Scale9Sprite, trên JSB nó nuốt setOpacity (PocketSort / Stack / RoyalMatch
        // đã ghi) — làm mờ cả khối thì chữ mờ còn khung đặc, lộ khung trống một nhịp
        this._box.runAction(cc.scaleTo(F.outT, F.outK).easing(cc.easeSineIn()));
        this.runAction(cc.sequence(cc.delayTime(F.outT), cc.callFunc(function () {
            if (self._listener) { cc.eventManager.removeListener(self._listener); self._listener = null; }
        }), cc.removeSelf()));
    }
});
