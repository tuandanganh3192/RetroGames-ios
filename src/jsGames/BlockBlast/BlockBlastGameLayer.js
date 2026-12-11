/**
 * BlockBlastGameLayer.js — vòng chơi của Block Rush.
 *
 * Luật: lưới 8x8, mỗi đợt ba mảnh polyomino, kéo thả vào chỗ trống, hàng/cột
 * đầy thì nổ. Hết cả ba mảnh mới có đợt mới. Không còn mảnh nào đặt được là
 * thua. Chi tiết luật + mọi con số cân bằng nằm trong BlockBlastDefs.js, ở đây
 * chỉ có cách hiển thị và cách nhận thao tác.
 *
 * BỐN chỗ trong file này là kết quả của việc đọc kỹ bẫy JSB, không phải tuỳ ý:
 *
 *  1. Bóng mờ báo trước chỗ đặt làm bằng cc.Sprite (bb_cell) chứ không phải
 *     cc.DrawNode. setOpacity trên DrawNode/ccui.Text/Scale9Sprite KHÔNG tin
 *     được trên JSB — nó im lặng không làm gì. Sprite thường thì chạy thật.
 *
 *  2. Chữ điểm bay lên KHÔNG mờ dần: nó là ccui.Text, mà ccui.Text cũng dính
 *     đúng cái bẫy trên. Nó bay lên rồi biến mất gọn — kém đẹp hơn một chút,
 *     nhưng đẹp-mà-không-chạy thì tệ hơn nhiều.
 *
 *  3. Mảnh trong khay và mảnh đang kéo là CÙNG MỘT node, chỉ đổi setScale.
 *     Dựng lại node mỗi lần nhấc là ba lần cấp phát + addChild cho mỗi cú
 *     chạm. Node được dựng sao cho GỐC của nó nằm ở tâm mảnh, vì cc.Node scale
 *     quanh gốc của chính nó — gốc ở góc thì phóng to là mảnh trượt đi chỗ khác.
 *
 *  4. update() chỉ có đúng try/catch gọi _updateFrame. Một ngoại lệ lọt giữa
 *     update trên JSB là mất TRẮNG mọi khung hình sau đó, và trên máy nó hiện
 *     ra y hệt "game đứng hình" chứ không có dòng báo lỗi nào.
 */

var BlockBlastGameLayer = cc.Layer.extend({

    /**
     * `resume` là bản lưu do BBProfile.loadRun() trả về, hoặc null cho ván mới.
     * Sảnh là chỗ duy nhất quyết định chơi tiếp hay chơi mới — GameLayer không
     * tự đi đọc bản lưu, vì nó cũng được dựng lại khi người chơi bấm "chơi lại"
     * ngay sau khi thua, và lúc đó nạp lại ván cũ là sai hẳn.
     */
    ctor: function (resume) {
        this._super();

        var size  = cc.winSize;
        this._W   = size.width;
        this._H   = size.height;
        this._uiFont = BB_FONT;             // popup thoát dùng chung đọc font này
        this._resume = resume || null;
        // Chiều cao banner, đơn vị thiết kế. 0 cho tới khi quảng cáo về thật —
        // xem _onBannerHeight.
        this._bannerH = 0;
        // Tai thỏ / Dynamic Island (đv winSize, chỉ iOS dọc > 0): mép trên dùng được = H - max(banner, _st). 0 -> như cũ.
        this._st  = bbSafeTop();
        this._L   = bbLayout(this._W, this._H - this._st);

        // Cỡ ô chỉ biết sau khi bbLayout chạy. Khai báo cho bộ ảnh TRƯỚC mọi
        // makeBlock, nếu không cả bàn cờ vẽ theo cỡ mặc định 48 và lệch lưới.
        BBAssets.setCell(this._L.cell);

        this._ready = false;
        this._state = 'play';
        this._errCount = 0;
        // Ngân sách mảnh vụn còn lại của lần nổ đang diễn ra. Đặt lại ở mỗi
        // điểm bắt đầu một cú nổ (_doClears / búa / hồi sinh), xem _shards.
        this._shardLeft = 0;

        var self = this;
        BBAssets.preload(function () {
            BlockBlastSoundEngine.init();
            self._build();
            self._reset(self._resume);
            self._resume = null;    // chỉ nạp một lần, "chơi lại" phải ra ván mới
            self._ready = true;
        });

        this.scheduleUpdate();
        return true;
    },

    /**
     * Banner neo TRÊN — luật của CasualAds, và ở game này nó còn gắt hơn chỗ
     * khác: cả vòng chơi là KÉO mảnh từ khay dưới cùng lên bàn cờ. Banner ở đáy
     * thì nó nằm chồng lên chính cái khay, ngón tay bắt đầu mọi cú kéo bằng cách
     * chạm vào quảng cáo. Trên đỉnh thì thứ duy nhất phải nhường chỗ là dải HUD
     * điểm/coin, và dải đó chỉ để đọc chứ không ai chạm vào.
     */
    onEnter: function () {
        this._super();
        CasualAds.attachBanner(this, 'BlockBlast', this._onBannerHeight.bind(this));
        BlockBlastSoundEngine.playMusic('game');
    },

    onExit: function () {
        CasualAds.detachBanner(this);
        this._saveRunIfAny();
        BlockBlastSoundEngine.stopAll();
        this._super();
    },

    /**
     * Chiều cao banner đổi (gọi ngay một lần lúc gắn, rồi gọi lại khi quảng cáo
     * thật về sau 1-3 giây).
     *
     * Cú gọi muộn mới là cú quan trọng: lúc đó màn đã dựng xong và người chơi có
     * thể đang cầm mảnh giữa chừng. Nên phải huỷ cú kéo đang dở TRƯỚC khi dựng
     * lại — mảnh đang kéo giữ chỉ số ô tính theo lưới CŨ, giữ nó lại là thả một
     * mảnh xuống ô mà mắt người chơi không nhắm tới. Mảnh được trả về khay
     * nguyên vẹn (chưa tiêu lượt nào), thiệt hại đúng bằng một lần phải kéo lại.
     *
     * Trước khi _ready thì chỉ ghi lại con số: bộ ảnh còn đang tải, _build chưa
     * chạy, nên chưa có gì để dựng lại — ctor sẽ tính bố cục lần đầu với chiều
     * cao đã trừ banner ở ngay dưới đây.
     */
    _onBannerHeight: function () {
        // KHÔNG dùng tham số truyền vào, và đây không phải chuyện sạch sẽ vặt:
        // CasualAds.attachBanner gọi lần đầu với getBannerHeight() (ĐƠN VỊ THIẾT
        // KẾ), còn những lần sau MyGameAds._setBannerHeightPx gọi listener với
        // heightPx (PIXEL MÀN HÌNH). Hai đơn vị khác nhau vào cùng một hàm; tin
        // vào tham số là chừa chỗ sai gấp mấy lần trên máy có mật độ điểm ảnh
        // cao. Hỏi lại CasualAds.bannerHeight() thì luôn ra đơn vị thiết kế, và
        // số trong bộ đệm đã được cập nhật TRƯỚC khi listener chạy nên không trễ
        // một nhịp. (Sửa tận gốc phải sửa src/Ads/ — ngoài phạm vi việc này.)
        var h = CasualAds.bannerHeight() || 0;
        if (h === this._bannerH) return;
        this._bannerH = h;

        if (!this._ready) {
            this._L = bbLayout(this._W, this._H - Math.max(h, this._st));
            BBAssets.setCell(this._L.cell);
            return;
        }

        if (this._drag) {
            this._drag.node.removeFromParent();
            this._drag = null;
        }
        this._hideGhost();
        this._relayout();
    },

    // ── toạ độ lưới ─────────────────────────────────────────────────
    //
    // Hàng 0 nằm TRÊN CÙNG (đọc như đọc chữ), nhưng trục y của cocos đi lên.
    // Hai hàm này là chỗ duy nhất dịch giữa hai quy ước; mọi chỗ khác dùng
    // (row, col) và không được tự tính lại.

    _cellX: function (col) { return this._L.gridX + (col + 0.5) * this._L.cell; },
    _cellY: function (row) { return this._L.gridY + this._L.grid - (row + 0.5) * this._L.cell; },

    _colAt: function (x) { return Math.floor((x - this._L.gridX) / this._L.cell); },
    _rowAt: function (y) { return Math.floor((this._L.gridY + this._L.grid - y) / this._L.cell); },

    // ── dựng phần tĩnh ──────────────────────────────────────────────

    _build: function () {
        this._layoutStatic();

        // Bốn tầng node, thứ tự z cố định. Đặt sẵn ở đây để không chỗ nào phải
        // đoán z lúc chạy: khối đã đặt < bóng mờ < hiệu ứng < mảnh đang kéo.
        // Mảnh đang kéo (z 20) nằm trên cả HUD / biển chữ / hàng nút trợ giúp (7..10) — anh 01/11: kéo hình qua
        // item thì hình phải nổi lên trên; vẫn dưới bảng GAME OVER (50) và popup.
        this._blocks = new cc.Node(); this.addChild(this._blocks, 1);
        this._prev   = new cc.Node(); this.addChild(this._prev, 2);
        this._ghost  = new cc.Node(); this.addChild(this._ghost, 3);
        this._fx     = new cc.Node(); this.addChild(this._fx, 4);
        this._tray   = new cc.Node(); this.addChild(this._tray, 5);
        this._dragL  = new cc.Node(); this.addChild(this._dragL, 20);

        this._ui = new cc.DrawNode();  this.addChild(this._ui, 7);
        this._uiTxt = new cc.Node();   this.addChild(this._uiTxt, 10);   // chữ TRÊN biển (biển nằm ở _uiIco)
        this._uiIco = new cc.Node();   this.addChild(this._uiIco, 9);

        this._buildGhostPool();
        this._buildPreviewPool();
        this._buildHUD();
        this._initInput();
    },

    /**
     * Nền trang + khung bàn + 64 ô trống, theo skin đang chọn (mockup Pixel arcade 01/11/2026).
     *
     * Tách khỏi _build vì phải dựng lại được: banner về muộn thì cả bố cục tụt xuống và cỡ ô đổi theo.
     *
     * Nền phủ kín CẢ màn thật (không trừ banner): banner đè lên phần trên của nền là chuyện của banner, để hở một
     * khoảng đen ở đó thì hỏng cả trang. Khung bàn là Scale9 của mảnh board; viền mockup mỏng (14,7 đv trên bàn 481)
     * trong khi mảnh gen có viền ~38 đv ở cỡ gốc, nên viền vẽ ở BB_BOARD_EDGE lần cỡ gốc.
     */
    _layoutStatic: function () {
        var W = this._W, H = this._H, L = this._L;
        // Nền đặt như mockup màn 2 (dãy nhà ngay sau HUD), navy trơn từ giữa bàn xuống (khe dưới bàn, nút trợ giúp,
        // khay). Mép trên vùng nội dung = H - banner: HUD tụt theo banner thì nền tụt theo.
        if (this._bg) this._bg.removeFromParent();
        this._bg = bbBgPlate(W, H, H - Math.max(this._bannerH, this._st), BBAssets.skin(), 'game', L.plateY + L.plate * 0.55, 60,
                             L.plateY + L.plate);
        this.addChild(this._bg, -20);
        if (this._plate) this._plate.removeFromParent();
        this._plate = new cc.Node();
        this.addChild(this._plate, -10);
        var fr = BBAssets.makeBoard(L.plate, L.plate, (BB_BOARD_EDGE[BBAssets.skin()] || 0.4) * L.plate / BB_M.board);
        fr.setPosition(L.plateX + L.plate / 2, L.plateY + L.plate / 2);
        this._plate.addChild(fr, 0);
        for (var r = 0; r < BB_ROWS; r++) {
            for (var c = 0; c < BB_COLS; c++) {
                var sl = BBAssets.makeSlot(L.cell);
                sl.setPosition(this._cellX(c), this._cellY(r));
                this._plate.addChild(sl, 1);
            }
        }
    },

    /**
     * Dựng lại toàn bộ bố cục theo chiều cao còn lại sau banner.
     *
     * Vì sao trừ banner vào H rồi tính lại từ đầu, thay vì đẩy cả layer xuống
     * bằng setPositionY: bbLayout tự chọn cỡ ô theo chỗ CÒN LẠI. Đẩy cả layer
     * xuống thì trên màn 4:3 (vốn đã chật) khay ba mảnh bị đẩy tụt khỏi mép dưới
     * — đúng cái khay mà cả game dựa vào. Tính lại thì ô nhỏ đi vài pixel và mọi
     * thứ vẫn nằm trong màn.
     *
     * Đắt (dựng lại HUD, hai bể sprite, 64 khối) nhưng chạy nhiều lắm là một hai
     * lần mỗi ván: lúc banner về, và lúc nhà quảng cáo đổi cỡ.
     */
    _relayout: function () {
        this._L = bbLayout(this._W, this._H - Math.max(this._bannerH, this._st));
        // Cỡ ô đổi thì mọi ảnh tạo SAU đây phải theo cỡ mới. Đặt trước mọi lần
        // dựng lại, y như trong ctor.
        BBAssets.setCell(this._L.cell);

        this._layoutStatic();

        // Hai bể sprite được tạo theo cỡ ô cũ nên phải bỏ hẳn, không chỉ dời.
        this._prev.removeAllChildren();
        this._ghost.removeAllChildren();
        this._buildGhostPool();
        this._buildPreviewPool();

        // _buildHUD dựng lại luôn hàng booster và ba ô khay, nhưng nó cũng dựng
        // lại NHÃN — nhãn mới ra đời với chuỗi rỗng, nên phải nạp lại số đang
        // hiện, không thì điểm biến mất đúng lúc banner về.
        this._buildHUD();
        this._setScore(this._shownInt || 0);
        this._streakLbl.setString(this._streak >= 2 ? ('STREAK x' + this._streak) : '');
        this._refreshHUD();

        this._layoutTray();
        this._redrawBoard();
    },

    /**
     * Bể bóng mờ dùng lại.
     *
     * 9 cái vì mảnh to nhất là 3x3. Dựng sẵn một lần rồi bật/tắt visible: cú
     * kéo phát sinh sự kiện touchMoved mỗi khung hình, tạo/xoá sprite trong đó
     * là hàng chục lần cấp phát mỗi giây suốt cả cú kéo.
     */
    _buildGhostPool: function () {
        this._ghostSp = [];
        for (var i = 0; i < 9; i++) {
            var sp = BBAssets.makeBlock(1);
            sp.setVisible(false);
            // 110/255: đủ để đọc ra hình mảnh, đủ mờ để không nhầm với khối
            // đã đặt thật. cc.Sprite nên setOpacity chạy thật.
            sp.setOpacity(110);
            this._ghost.addChild(sp);
            this._ghostSp.push(sp);
        }
    },

    /**
     * Bể ô "báo trước hàng sắp nổ" + viền sáng quanh dải.
     *
     * Đây là chi tiết anh chỉ vào trong ảnh IMG_0146: mảnh cam mới KÉ ĐẾN chỗ,
     * chưa thả tay, mà cả 5 cột và 1 hàng sắp đầy ĐÃ đổi sang màu cam của mảnh
     * và có viền sáng bao quanh. Nó là thứ biến trò này từ "xếp hình" thành
     * "ngắm nghía": người chơi thấy được nước đi ĐÁNG GIÁ trước khi cam kết.
     *
     * 64 ô vì trường hợp xấu nhất là nổ sạch bàn. Dựng sẵn rồi bật/tắt visible:
     * touchMoved bắn mỗi khung hình suốt cú kéo, tạo/xoá sprite trong đó là hàng
     * trăm lần cấp phát mỗi giây.
     *
     * Ô làm bằng bb_cell (texture TRẮNG) chứ không tái dùng texture khối: khối
     * đã có màu sẵn, setColor lên đó là nhân hai màu — khối đỏ tô xanh ra bùn.
     */
    _buildPreviewPool: function () {
        this._prevSp = [];
        for (var i = 0; i < BB_CELLS; i++) {
            var sp = BBAssets.makeBlock(1);
            sp.setVisible(false);
            this._prev.addChild(sp, 1);
            this._prevSp.push(sp);
        }
        // Viền vẽ TRÊN các ô (z cao hơn), không phải dưới như bản quầng cầu vồng
        // cũ. Ô preview để opacity 215 nên hơi trong; viền nằm dưới thì bị lớp ô
        // đó làm nhoà đúng nửa bề rộng nét, mà nét chỉ dày 7px nên mất nửa là
        // mất hẳn cái gờ sắc. Nằm trên thì đường bao vẫn gọn, và vì nó ôm sát
        // đúng mép dải nên không che mất khối nào.
        this._prevGlow = new cc.DrawNode();
        this._prev.addChild(this._prevGlow, 2);
    },

    /**
     * HUD đầu trang đúng mockup: nút BACK đỏ (trái), biển xu (phải), biển kỷ lục có vương miện + biển điểm to ở giữa.
     * Mọi số đo ở BB_M (Defs), co theo L.f trên màn thấp.
     */
    _buildHUD: function () {
        var W = this._W, L = this._L, M = BB_M, f = L.f;

        this._ui.clear();
        this._uiTxt.removeAllChildren();
        this._uiIco.removeAllChildren();
        this._hit = [];

        var back = bbSpH('back', L.back.h);
        back.setPosition(L.back.x, L.back.y);
        this._uiIco.addChild(back);
        this._hit.push({ x: L.back.x - L.back.h / 2 - 8, y: L.back.y - L.back.h / 2 - 8,
                         w: L.back.h + 16, h: L.back.h + 16, act: 'back' });

        // Biển xu: xu bên trái, số bên phải (mockup "350").
        var cp = bbNine('plate', L.coin.w, L.coin.h);
        cp.setPosition(L.coin.x, L.coin.y);
        this._uiIco.addChild(cp);
        var ci = BBAssets.makeCoin(M.coin.ico * f);
        ci.setPosition(L.coin.x - L.coin.w / 2 + 12 * f + M.coin.ico * f / 2, L.coin.y);
        this._uiIco.addChild(ci);
        var txL = L.coin.x - L.coin.w / 2 + 12 * f + M.coin.ico * f + 6 * f, txR = L.coin.x + L.coin.w / 2 - 10 * f;
        this._coinLbl = this._label('0', (txL + txR) / 2, L.coin.y, M.coin.txt * f, BBCol.cream);
        this._coinMaxW = txR - txL;

        // Biển kỷ lục: vương miện + số vàng.
        var bp = bbNine('plate', L.best.w, L.best.h);
        bp.setPosition(L.best.x, L.best.y);
        this._uiIco.addChild(bp);
        this._bestCrown = BBAssets.makeCrown(M.best.crown * 1.25 * f);
        this._uiIco.addChild(this._bestCrown);
        this._bestLbl = this._label('0', L.best.x, L.best.y, M.best.txt * f, BBCol.pGold);

        // Biển điểm to.
        var sp = bbNine('plate', L.score.w, L.score.h);
        sp.setPosition(L.score.x, L.score.y);
        this._uiIco.addChild(sp);
        this._scoreLbl = this._label('0', L.score.x, L.score.y, M.score.txt * f, BBCol.cream,
                                     Math.max(3, Math.round(5 * f)));
        this._scoreMaxW = L.score.w - 24 * f;

        // Chuỗi: chỉ hiện khi đang có chuỗi (mockup lúc yên không có dòng này), nằm trong khe bàn -> nút trợ giúp.
        var gapMid = (L.plateY + L.boost.y + L.boost.d / 2) / 2;
        this._streakLbl = this._label('', W / 2, gapMid, 30 * f, BBCol.pGold);

        this._buildBoosterRow();
        this._buildTraySlots();
    },

    /** Điểm to: đổi chữ rồi co cho lọt biển (setScale, không setFontSize). */
    _setScore: function (v) {
        bbSetFit(this._scoreLbl, '' + v, this._scoreMaxW);
    },


    /**
     * Hàng ba nút trợ giúp đúng mockup: nút tròn pixel (xanh đổi mảnh / đỏ búa / xanh lá lùi) + biển giá có xu bên dưới.
     * Đang có sẵn thì biển ghi "x2" xanh lá thay cho giá; không đủ xu thì nút xám đi; búa đã lên nòng thì nút phồng.
     *
     * Dựng lại cả hàng mỗi khi số lượng / ví đổi (mua, dùng, vào ván mới) — vài lần một ván, không phải mỗi khung hình.
     */
    _buildBoosterRow: function () {
        var L = this._L, M = BB_M, f = L.f;
        var n = BB_BOOSTERS.length;
        var faces = { swap: 'bst_swap', hammer: 'bst_hammer', undo: 'bst_undo' };

        if (this._boostNode) this._boostNode.removeFromParent();
        this._hitBoost = [];
        this._boostNode = new cc.Node();
        this.addChild(this._boostNode, 10);

        for (var i = 0; i < n; i++) {
            var b = BB_BOOSTERS[i];
            var x = L.boost.xs[i];
            var have = BBProfile.propCount(b.id);
            var armed = (this._state === 'hammer' && b.id === 'hammer');
            var afford = have > 0 || BBProfile.coins() >= b.cost;

            var btn = bbSpH(faces[b.id] || 'bst_swap', L.boost.d * (armed ? BB_FX_UI.armK : 1));
            btn.setPosition(x, L.boost.y);
            if (!afford) btn.setColor(BBCol.textOff);
            this._boostNode.addChild(btn, 1);
            if (armed) this._armedFx(btn, faces[b.id], x);

            var pl = bbNine('plate', L.boost.pw, L.boost.ph);
            pl.setPosition(x, L.boost.py);
            this._boostNode.addChild(pl, 1);
            var t;
            if (have > 0) {
                t = bbTxt('x' + have, M.boost.txt * f, BBCol.green, 2, BBCol.ink);
                t.setPosition(x, L.boost.py);
            } else {
                var coin = BBAssets.makeCoin(M.boost.coin * f);
                var tx = bbTxt('' + b.cost, M.boost.txt * f, afford ? BBCol.cream : BBCol.textOff, 2, BBCol.ink);
                var tw = tx.getContentSize().width, cw = M.boost.coin * f, gap = 6 * f;
                var x0 = x - (cw + gap + tw) / 2;
                coin.setPosition(x0 + cw / 2, L.boost.py);
                if (!afford) coin.setColor(BBCol.textOff);
                this._boostNode.addChild(coin, 2);
                tx.setPosition(x0 + cw + gap + tw / 2, L.boost.py);
                t = tx;
            }
            this._boostNode.addChild(t, 2);

            var r = L.boost.d / 2;
            this._hitBoost.push({ x: x - r - 6, y: L.boost.py - L.boost.ph / 2, w: 2 * r + 12,
                                  h: L.boost.y + r - (L.boost.py - L.boost.ph / 2), act: 'boost:' + b.id });
        }
    },

    /**
     * Búa đang lên nòng phải nhìn ra ngay (xem BB_FX_UI.arm*): quầng cộng màu sau nút + nút phập phồng + dòng nhắc
     * nhấp nháy giữa bàn. Tất cả nằm trong _boostNode nên hạ búa (dựng lại hàng) là tự gỡ.
     */
    _armedFx: function (btn, face, x) {
        var F = BB_FX_UI, L = this._L, k = btn.getScale();
        var halo = bbSpH(face, L.boost.d * F.armK * F.armHalo);
        halo.setPosition(x, L.boost.y);
        halo.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
        halo.setOpacity(F.armHaloOp[0]);
        this._boostNode.addChild(halo, 0);
        halo.runAction(cc.repeatForever(cc.sequence(
            cc.fadeTo(F.armT, F.armHaloOp[1]), cc.fadeTo(F.armT, F.armHaloOp[0]))));
        btn.runAction(cc.repeatForever(cc.sequence(
            cc.scaleTo(F.armT, k * F.armBeat).easing(cc.easeSineInOut()),
            cc.scaleTo(F.armT, k).easing(cc.easeSineInOut()))));
        var hint = bbTxt('TAP A BLOCK', 30 * L.f, BBCol.warm, 3, BBCol.ink);
        hint.setPosition(this._W / 2, L.plateY + L.plate * 0.5);
        this._boostNode.addChild(hint, 3);
        hint.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(F.armT, F.armHintOp), cc.fadeTo(F.armT, 255))));
    },

    /** Khay mảnh (Scale9 tray) — chỉ là khung, mảnh được gắn vào sau ở _layoutTray. */
    _buildTraySlots: function () {
        var L = this._L;
        if (this._slotNode) this._slotNode.removeFromParent();
        this._slotNode = bbNine('tray', L.trayW, L.trayH);
        this._slotNode.setPosition(L.trayX + L.trayW / 2, L.trayY + L.trayH / 2);
        this.addChild(this._slotNode, 0);
    },

    /** Nhãn chữ pixel viền mực (`out` px, mặc định 2), tâm ở (x, y) — xem bbTxt về neo dọc. */
    _label: function (str, x, y, size, color, out) {
        var t = bbTxt(str, size, color, out === undefined ? 2 : out, BBCol.ink);
        t.setPosition(x, y);
        this._uiTxt.addChild(t);
        return t;
    },


    // ── một ván ─────────────────────────────────────────────────────

    /** `resume` = bản lưu ván dở, hoặc bỏ trống để bắt đầu ván mới. */
    _reset: function (resume) {
        CasualAds.runStarted();      // trả lại suất hồi sinh: mỗi ván một lần

        this._grid   = bbNewGrid();
        this._cellSp = new Array(BB_CELLS);
        this._blocks.removeAllChildren();
        this._fx.removeAllChildren();
        this._dragL.removeAllChildren();
        this._tray.removeAllChildren();
        this._hideGhost();

        this._rnd = bbRng(Date.now() & 0x7fffffff);

        this._score = 0;
        this._shown = 0;             // điểm đang hiện, chạy đuổi theo _score
        this._streak = 0;
        this._runLines = 0;
        this._runPlaced = 0;
        this._runBestMulti = 0;    // nổ nhiều hàng nhất trong MỘT lượt
        this._runBestStreak = 0;   // chuỗi lượt-liên-tiếp dài nhất
        this._runCoin = 0;         // coin đã trả TRƯỚC trong ván (xem bbLiveCoins)
        this._best = this._loadInt(BB_BEST_KEY);
        this._undo = null;
        this._drag = null;
        this._state = 'play';
        this._leaving = false;

        // Đặt lại NHÃN chứ không chỉ đặt lại biến: _updateFrame bỏ qua khi
        // _shown === _score, nên ván mới (cả hai đều 0) sẽ không ai vẽ lại nhãn
        // và nó giữ nguyên điểm của ván trước.
        this._shownInt = 0;
        this._setScore(0);
        this._streakLbl.setString('');

        this._setOverlay(false);

        if (resume) {
            this._restoreRun(resume);
        } else {
            // Cheat test: dựng sẵn hai hàng đáy CHỪA ĐÚNG CỘT CUỐI, kèm cờ ép đợt
            // mảnh đầu (xem _newWave). Chỉ chừa chỗ thôi là không đủ: bộ mảnh bốc
            // ngẫu nhiên, có ván cả ba mảnh đều to hơn cái khe nên không cách nào
            // bấm ra được quầng preview để soi.
            if (typeof BB_CHEAT_SETUP !== 'undefined' && BB_CHEAT_SETUP) {
                this._cheatWave0 = true;
                for (var cr = BB_ROWS - 2; cr < BB_ROWS; cr++) {
                    for (var cc2 = 0; cc2 < BB_COLS - 1; cc2++) {
                        var col2 = 1 + ((cr + cc2) % BB_COLORS);
                        this._grid[cr * BB_COLS + cc2] = col2;
                        this._spawnBlock(cr, cc2, col2);
                    }
                }
            }
            this._newWave();

            // Cheat test: vào ván là hết ván luôn, để soi BẢNG KẾT THÚC.
            // Xem BB_CHEAT_JAM bên BlockBlastDefs.js.
            //
            // Đặt sẵn ba con số của ván rồi gọi _endGame chứ KHÔNG dựng một thế
            // bàn tắc: mảnh nhỏ nhất trong BB_PIECES là 'dot' 1x1, nên chừng nào
            // còn một ô trống thì bàn vẫn đi được, mà lấp kín 64 ô thì hàng nào
            // cũng đủ tám ô và bị ăn sạch — không có thế bàn nào vừa kín vừa
            // không ăn. Số để lệch nhau và nhiều chữ số để soi cả phần canh giữa.
            if (typeof BB_CHEAT_JAM !== 'undefined' && BB_CHEAT_JAM) {
                this._score        = 12480;
                this._runLines     = 37;
                this._runBestMulti = 6;
                this._endGame();
            }
        }

        this._refreshHUD();
        this._buildBoosterRow();
        BlockBlastSoundEngine.playStart();
    },

    /**
     * Nạp lại ván dở (người chơi bấm RESUME ở sảnh).
     *
     * Chạy SAU khi _reset đã đặt mọi thứ về mặc định, nên chỉ việc ghi đè —
     * trường nào bản lưu không có thì tự khắc giữ giá trị ván mới. BBProfile.
     * loadRun đã kiểm độ dài lưới/đợt mảnh, ở đây khỏi kiểm lại.
     *
     * KHÔNG khôi phục nước hoàn tác (booster undo): bản chụp undo là cả một thế
     * bàn thứ hai, cất kèm thì bản lưu to gấp đôi để phục vụ đúng một cú bấm
     * ngay sau khi mở lại app. Người chơi vào ván tiếp thì undo trống, chứ không
     * phải hỏng.
     *
     * Điểm nạp thẳng vào cả _shown lẫn _shownInt: để nguyên 0 thì _updateFrame
     * thấy lệch và cho con số chạy vù từ 0 lên 800 ngay khi vào màn, trông như
     * người chơi vừa ăn được 800 điểm.
     */
    _restoreRun: function (st) {
        this._grid = st.grid.slice(0);
        this._wave = st.wave.slice(0);
        this._used = st.used.slice(0);
        this._waveColor = st.color.slice(0);

        this._score = st.score || 0;
        this._shown = this._score;
        this._shownInt = Math.round(this._score);
        this._streak = st.streak || 0;
        this._runLines = st.lines || 0;
        this._runPlaced = st.placed || 0;
        this._runBestMulti = st.multi || 0;
        this._runBestStreak = st.bestStreak || 0;
        // Phải nạp lại, không thì ván dở mở lên là quên mất đã trả trước bao
        // nhiêu và _endGame trả thêm lần nữa đúng chỗ đã trả rồi.
        this._runCoin = st.coin || 0;

        this._setScore(this._shownInt);
        this._streakLbl.setString(this._streak >= 2 ? ('STREAK x' + this._streak) : '');

        this._redrawBoard();
        this._layoutTray();

        // Ba mảnh đã dùng hết mà vẫn lưu được: thoát app đúng khe giữa cú đặt
        // cuối và đợt mới. Bốc đợt ngay, không thì người chơi mở lại thấy khay
        // rỗng và không làm gì được.
        if (this._used[0] && this._used[1] && this._used[2]) this._newWave();
        // Bàn có thể đã bí ngay từ lúc lưu (lưu lúc đang chờ quảng cáo hồi sinh
        // chẳng hạn). Hỏi lại cho chắc, để không rơi vào ván không đặt được gì
        // mà cũng không hiện bảng thua.
        this._checkStuck();
    },

    /**
     * Cất ván đang dở lúc rời màn.
     *
     * Ghi ở ĐÂY chứ không ghi sau mỗi nước đi: localStorage trên JSB ghi đồng bộ
     * xuống ổ, mà ván này mỗi phút có vài chục nước — cùng lý do khiến tiến độ
     * nhiệm vụ cũng chỉ ghi một lần lúc hết ván.
     *
     * HẠN CHẾ ĐÃ BIẾT, nói thẳng ra đây: onExit chỉ chạy khi người chơi rời màn
     * TRONG app (bấm BACK về sảnh, hoặc thoát ra portal). Android giết app đang
     * nằm ở nền thì không có onExit nào chạy và ván đó mất. Bịt nốt lỗ này cần
     * bắt sự kiện app xuống nền (cc.game.EVENT_HIDE) — cả repo chưa chỗ nào dùng
     * sự kiện đó, nên không tự ý mở màn ở đây; ghi lại để lần sau có người cần
     * thì biết chỗ.
     */
    _saveRunIfAny: function () {
        // Chưa dựng xong (thoát ngay khi đang tải) thì không có gì để cất.
        if (!this._ready || !this._grid) return;

        // 'waitad' = đang chờ quảng cáo hồi sinh, 'over' = đã chốt ván. Cả hai
        // đều là ván ĐÃ XONG: cất lại thì lần sau RESUME đưa người chơi vào đúng
        // một thế bí không đặt được nước nào.
        if (this._state === 'waitad' || this._state === 'over') {
            BBProfile.clearRun();
            return;
        }
        if (this._runPlaced <= 0) { BBProfile.clearRun(); return; }

        BBProfile.saveRun({
            grid: this._grid.slice(0),
            wave: this._wave.slice(0),
            used: this._used.slice(0),
            color: this._waveColor.slice(0),
            score: this._score,
            streak: this._streak,
            lines: this._runLines,
            placed: this._runPlaced,
            multi: this._runBestMulti,
            bestStreak: this._runBestStreak,
            coin: this._runCoin
        });
    },

    _loadInt: function (key) {
        try { var r = cc.sys.localStorage.getItem(key); return r ? (parseInt(r, 10) || 0) : 0; }
        catch (ex) { return 0; }
    },
    _saveInt: function (key, v) {
        try { cc.sys.localStorage.setItem(key, '' + v); } catch (ex) {}
    },

    // ── đợt mảnh ────────────────────────────────────────────────────

    _newWave: function () {
        this._wave = bbMakeWave(this._grid, this._rnd);
        // Cheat test: đợt đầu ép ba mảnh bé nhất (1 ô, 1x2 đứng, 1x2 nằm) để
        // chắc chắn lọt cái khe một cột mà _reset chừa sẵn — mảnh đứng nổ liền
        // hai hàng, đủ soi cả preview lẫn combo.
        if (this._cheatWave0) {
            this._cheatWave0 = false;
            this._wave = [0, 1, 2];
        }
        this._used = [false, false, false];
        // Màu bốc riêng cho từng mảnh chứ không theo loại mảnh: màu ở đây thuần
        // trang trí (luật không quan tâm màu), và cho mỗi mảnh một màu thì bàn
        // cờ đầy lên nhìn ra được "khối này đặt cùng lượt với khối kia".
        this._waveColor = [];
        for (var i = 0; i < BB_WAVE; i++) {
            this._waveColor.push(1 + Math.floor(this._rnd() * BB_COLORS));
        }
        this._layoutTray();
    },

    /**
     * Ba mảnh trong khay: mỗi mảnh nằm giữa một phần ba khay, ô khay theo mockup (bbTrayCell — mảnh dài tự co).
     */
    _layoutTray: function () {
        var L = this._L;
        this._tray.removeAllChildren();
        this._trayNode = [null, null, null];

        for (var i = 0; i < BB_WAVE; i++) {
            if (this._used[i]) continue;
            var p = BB_PIECES[this._wave[i]];
            var node = this._makePieceNode(this._wave[i], this._waveColor[i], bbTrayCell(L, p));
            node.setPosition(this._slotCX(i), L.trayY + L.trayH / 2);
            this._tray.addChild(node);
            this._trayNode[i] = node;
        }
    },

    /** Tâm ngang ô khay thứ i. */
    _slotCX: function (i) {
        var L = this._L;
        return L.trayX + BB_M.tray.pad * L.sx + (i + 0.5) * L.slotW;
    },

    /**
     * Dựng một mảnh thành cc.Node.
     *
     * GỐC node nằm ở TÂM khung bao của mảnh. Đây không phải chuyện thẩm mỹ:
     * lúc nhấc lên kéo, mảnh được phóng từ cỡ khay lên cỡ ô bàn cờ bằng
     * setScale, mà cc.Node scale quanh gốc CỦA CHÍNH NÓ. Gốc ở góc trên-trái
     * thì phóng to là mảnh trượt chéo ra khỏi ngón tay.
     */
    _makePieceNode: function (pieceId, color, cell) {
        var p = BB_PIECES[pieceId];
        var node = new cc.Node();
        var ox = (p.w - 1) / 2, oy = (p.h - 1) / 2;
        for (var i = 0; i < p.c.length; i++) {
            var r = p.c[i][0], c = p.c[i][1];
            var sp = BBAssets.makeBlockAt(color, cell);
            sp.setPosition((c - ox) * cell, (oy - r) * cell);
            node.addChild(sp);
        }
        node.__bbW = p.w;
        node.__bbH = p.h;
        node.__bbCell = cell;
        return node;
    },

    // ── nhập liệu ───────────────────────────────────────────────────

    /**
     * swallowTouches = true và mọi thứ đi qua ĐÚNG MỘT listener.
     *
     * Brick Quest tách nút BACK ra listener riêng và phải chừa một vùng chết ở
     * góc màn. Ở đây bàn cờ chiếm gần hết màn và có tới ba nút booster nằm giữa
     * đường ngón tay đi, nên tách listener là mở đường cho chạm lọt hai chỗ
     * cùng lúc. Một listener, một bảng vùng chạm, thứ tự ưu tiên rõ ràng.
     */
    _initInput: function () {
        var self = this;
        this._touchLsn = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (t) { return self._onDown(t.getLocation()); },
            onTouchMoved: function (t) { self._onMove(t.getLocation()); },
            onTouchEnded: function (t) { self._onUp(t.getLocation()); },
            onTouchCancelled: function (t) { self._onUp(t.getLocation()); }
        });
        cc.eventManager.addListener(this._touchLsn, this);

        this._keyLsn = cc.EventListener.create({
            event: cc.EventListener.KEYBOARD,
            onKeyReleased: function (code, ev) {
                if (code === cc.KEY.back || code === cc.KEY.backspace || code === cc.KEY.escape) {
                    self._quitToLobby();
                    if (ev && ev.stopPropagation) ev.stopPropagation();
                }
            }
        });
        cc.eventManager.addListener(this._keyLsn, this);
    },

    /**
     * Vùng chạm chia HAI bảng, không phải một.
     *
     * _hit là bảng cố định (nút BACK), dựng một lần lúc dựng HUD. _hitBoost là
     * bảng của hàng booster, mà hàng đó vẽ lại mỗi khi số lượng/ví đổi — vài
     * lần một ván. Nếu cả hai chung một mảng thì mỗi lần vẽ lại là một lần
     * PUSH THÊM ba ô chạm chồng lên đúng chỗ cũ: sau mười cú bấm booster, mảng
     * có 31 phần tử mô tả đúng 4 cái nút. Không sai kết quả, nhưng nó lớn lên
     * không giới hạn và mỗi cú chạm phải quét dài thêm mãi.
     */
    _hitTest: function (loc) {
        var t = this._scanHit(this._hitBoost, loc);
        return t !== null ? t : this._scanHit(this._hit, loc);
    },

    _scanHit: function (list, loc) {
        if (!list) return null;
        for (var i = 0; i < list.length; i++) {
            var b = list[i];
            if (loc.x >= b.x && loc.x <= b.x + b.w &&
                loc.y >= b.y && loc.y <= b.y + b.h) return b.act;
        }
        return null;
    },

    _onDown: function (loc) {
        if (!this._ready) return false;

        /*
         * MỘT LÚC CHỈ ĐƯỢC MỘT MẢNH RỜI KHAY.
         *
         * Đây là gốc của lỗi "đôi khi kéo bị lệch hình ra ngoài" (#213). Mảnh
         * đang kéo sống trong _dragL, mà _dragL chỉ được dọn ở _reset — tức là
         * MỘT VÁN MỘT LẦN. Nên bất cứ lượt kéo nào không kết thúc bằng _onUp đều
         * bỏ lại một node mồ côi nằm im ở chỗ cuối cùng ngón tay đi qua, thường
         * là ngoài bàn cờ, và nó ở đó tới hết ván. _layoutTray không dọn được vì
         * nó chỉ removeAllChildren trên _tray, còn mảnh mồ côi thì ở _dragL.
         *
         * Hai đường sinh ra mồ côi, cả hai đều "đôi khi":
         *   - ngón thứ hai chạm vào giữa lúc đang kéo. TOUCH_ONE_BY_ONE vẫn gọi
         *     onTouchBegan cho từng ngón, nên _beginDrag chạy lần nữa và ghi đè
         *     this._drag — mảnh của ngón thứ nhất mất luôn đường về;
         *   - quảng cáo chèn (hoặc bất cứ view Android nào) cướp focus giữa cú
         *     kéo: touchEnded không bao giờ tới, _drag treo lại mãi.
         *
         * Nên ở đây HUỶ hẳn lượt kéo cũ chứ không chỉ bỏ qua cú chạm mới: bỏ qua
         * thì trường hợp thứ hai khoá cứng bàn phím, không bấm được gì nữa. Huỷ
         * thì mảnh về khay nguyên vẹn (chưa tiêu lượt nào) và cú chạm này coi
         * như đã dùng để dọn dẹp.
         */
        if (this._drag) { this._cancelDrag(); return true; }

        // Chạm vào bảng kết thúc = "TAP TO PLAY AGAIN". KHÔNG gọi _reset() thẳng
        // ở đây: cú chạm này phải đi qua cửa quảng cáo chèn, xem _replayFromOverlay.
        if (this._state === 'over') { this._tapOverlay(loc); return true; }
        if (this._state === 'waitad') return true;   // popup quảng cáo đang giữ màn

        var act = this._hitTest(loc);
        if (act) { this._onButton(act); return true; }

        // Búa đã lên nòng: cú chạm tiếp theo vào một ô CÓ khối là đập ô đó. Chạm xuống KHAY thì người chơi muốn kéo
        // mảnh (anh 01/11: bấm nhầm búa rồi kéo không được, tưởng treo) -> hạ búa rồi nhấc mảnh luôn ở dưới.
        var L = this._L;
        if (this._state === 'hammer') {
            if (loc.y > L.trayY + L.trayH + 12) { this._swingHammer(loc); return true; }
            this._state = 'play';
            this._buildBoosterRow();
        }

        // Nhấc mảnh khỏi khay.
        if (loc.y <= L.trayY + L.trayH + 12) {
            var slot = Math.floor((loc.x - L.trayX - BB_M.tray.pad * L.sx) / L.slotW);
            if (slot < 0 && loc.x >= L.trayX - 12) slot = 0;
            if (slot >= BB_WAVE && loc.x <= L.trayX + L.trayW + 12) slot = BB_WAVE - 1;
            if (slot >= 0 && slot < BB_WAVE && !this._used[slot] && this._trayNode[slot]) {
                this._beginDrag(slot, loc);
                return true;
            }
        }
        return true;
    },

    _beginDrag: function (slot, loc) {
        var L = this._L, node = this._trayNode[slot];
        node.retain();
        node.removeFromParent(false);
        this._dragL.addChild(node);
        node.release();
        // Cùng một node, chỉ phóng từ cỡ khay lên cỡ ô bàn cờ.
        node.setScale(L.cell / node.__bbCell);

        this._drag = { slot: slot, node: node, row: -99, col: -99, ok: false };
        this._moveDrag(loc);
        BlockBlastSoundEngine.playPick();
    },

    _onMove: function (loc) {
        if (this._drag) this._moveDrag(loc);
    },

    /**
     * Bỏ lượt kéo đang dở, trả mảnh về khay.
     *
     * removeAllChildren trên _dragL chứ không chỉ gỡ d.node: mục đích của hàm
     * này là dọn cả những mảnh mồ côi từ trước (xem khối chú thích ở _onDown),
     * mà chúng thì không còn ai cầm tham chiếu để gỡ riêng.
     *
     * Dọn xong PHẢI _layoutTray: removeAllChildren huỷ luôn node, trong khi
     * _trayNode vẫn đang trỏ vào chúng — chạm vào khay lúc đó là _beginDrag trên
     * một node đã chết. _layoutTray dựng lại cả ba mảnh và gán lại _trayNode nên
     * cắt sạch mọi tham chiếu treo.
     */
    _cancelDrag: function () {
        this._drag = null;
        this._hideGhost();
        this._dragL.removeAllChildren();
        this._layoutTray();
    },

    /*
     * QUẦNG SÁNG QUANH MẢNH ĐANG CẦM ĐÃ BỎ HẲN (_attachHalo cũ nằm ở đây).
     *
     * Nó là ba khung lồng nhau vẽ theo từng ô của mảnh, màu của mảnh, mờ dần ra
     * ngoài. Ý định thì đúng — làm mảnh đang cầm nổi lên khỏi bàn cờ — nhưng
     * trên máy thật nó ra một viền nhoè bám quanh mảnh, và vì mảnh được nhấc lên
     * khỏi ngón tay 1,4 ô nên quầng đó chạy đè lên chính những ô lưới mà người
     * chơi đang ngắm để canh chỗ đặt. Mảnh vốn đã to hơn hẳn cỡ khay (phóng từ
     * trayCell lên cell) và đã có bóng mờ ở đích đến, nên không cần thêm dấu
     * hiệu nào nữa để biết mình đang cầm gì.
     */

    /**
     * Nhấc mảnh LÊN KHỎI ngón tay.
     *
     * Ngón cái che mất khoảng 40-50 px quanh điểm chạm. Không nhấc thì hàng dưới
     * cùng của mảnh và cả hàng lưới ngay dưới nó đều nằm dưới ngón — người chơi
     * không nhìn thấy chính cái mình đang ngắm. Nhấc 1,4 ô (xem BB_DRAG_LIFT_R)
     * đưa toàn bộ mảnh ra khỏi vùng bị che mà vẫn đủ gần để mắt không phải nhảy
     * qua nhảy lại.
     */
    _moveDrag: function (loc) {
        var L = this._L, d = this._drag, node = d.node;
        var lift = L.cell * BB_DRAG_LIFT_R;
        node.setPosition(loc.x, loc.y + lift);

        // Tâm ô (0,0) của khung mảnh, suy từ tâm khung bao.
        var tlx = node.x - (node.__bbW - 1) / 2 * L.cell;
        var tly = node.y + (node.__bbH - 1) / 2 * L.cell;
        var col = Math.round((tlx - L.gridX - L.cell / 2) / L.cell);
        var row = Math.round((L.gridY + L.grid - L.cell / 2 - tly) / L.cell);

        if (row === d.row && col === d.col) return;   // chưa đổi ô thì khỏi vẽ lại
        d.row = row; d.col = col;

        var p = BB_PIECES[this._wave[d.slot]];
        d.ok = bbCanPlace(this._grid, p, row, col);
        this._showGhost(d.ok ? p : null, row, col, this._waveColor[d.slot]);
    },

    /**
     * Bóng mờ chỗ sẽ đặt: CHÍNH khối màu của mảnh (frame của skin đang chọn), mờ 110/255.
     *
     * Dải sắp nổ tính TRƯỚC, vì nó quyết định ô nào được có bóng mờ: ô nằm trong dải đã hiện khối đậm ở tầng preview,
     * chồng thêm bóng mờ cùng màu là ra một mảng lồi khác sắc giữa dải (bản gốc IMG_0146 cả dải là MỘT khối màu liền).
     */
    _showGhost: function (p, row, col, color) {
        var i, L = this._L;
        for (i = 0; i < this._ghostSp.length; i++) this._ghostSp[i].setVisible(false);
        if (!p) { this._hidePreview(); return; }

        var band = this._showClearPreview(p, row, col, color);
        var fr = BBAssets.blockFrame(color), k = L.cell / BBAssets.blockPx();

        for (i = 0; i < p.c.length && i < this._ghostSp.length; i++) {
            var gr = row + p.c[i][0], gc = col + p.c[i][1];
            if (band && band[gr * BB_COLS + gc]) continue;
            var sp = this._ghostSp[i];
            sp.setPosition(this._cellX(gc), this._cellY(gr));
            if (fr) sp.setSpriteFrame(fr);
            sp.setScale(k);
            sp.setVisible(true);
        }
    },

    /**
     * Báo trước dải sắp nổ (ảnh IMG_0146 + mockup: cả hàng sáng lên một màu): mọi ô của dải đổi sang khối màu của mảnh
     * đang cầm, viền sáng bao quanh dải. Trả bảng {idx: 1} các ô thuộc dải, hoặc null khi không có dải nào.
     */
    _showClearPreview: function (p, row, col, color) {
        var L = this._L, i, used = 0;

        var pc = bbPreviewClears(this._grid, p, row, col);
        if (!pc || pc.cells.length === 0) { this._hidePreview(); return null; }

        var rgb = bbBlockRGB(color);
        var fr = BBAssets.blockFrame(color), k = L.cell / BBAssets.blockPx();
        var band = {};
        for (i = 0; i < pc.cells.length && used < this._prevSp.length; i++) {
            var idx = pc.cells[i];
            band[idx] = 1;
            var sp = this._prevSp[used++];
            sp.setPosition(this._cellX(idx % BB_COLS), this._cellY(Math.floor(idx / BB_COLS)));
            if (fr) sp.setSpriteFrame(fr);
            sp.setScale(k);
            sp.setVisible(true);
        }
        for (; used < this._prevSp.length; used++) this._prevSp[used].setVisible(false);

        this._drawBandGlow(pc, rgb, pc.rows.length + pc.cols.length);
        return band;
    },

    /**
     * Viền sáng quanh dải sắp nổ.
     *
     * BẢN CŨ SAI Ở ĐÂU (giữ lại đây để không ai dựng lại nó). Nó vẽ cho mỗi
     * hàng/cột một khung chữ nhật, mỗi khung 7 vòng cầu vồng lồng nhau nới rộng
     * dần tới ~15px. Ba hậu quả:
     *   1. Nổ đồng thời hàng và cột thì hai khung CẮT NHAU, bốn cạnh của chúng
     *      chạy xuyên qua lòng hình chữ thập — mắt đọc ra mấy cái hộp chồng lên
     *      nhau chứ không ra một khối sắp nổ.
     *   2. 15px loang ra ngoài phủ lên hai hàng kề bên, đúng cái lỗi nhoè đã
     *      khiến quầng sáng quanh mảnh đang cầm bị bỏ hẳn (xem chú thích ở
     *      _startDrag). Cùng một sai lầm, chỉ đổi chỗ.
     *   3. Cầu vồng chọi lại luật "dải phải mang đúng màu mảnh đang cầm": dải
     *      cam mà viền tím-lục thì màu mảnh không còn là tín hiệu nữa.
     *
     * BẢN NÀY: một đường bao DUY NHẤT quanh hợp các ô (bbBandOutline lo phần
     * toán, đã có kiểm thử), tô bằng chính màu mảnh kéo dần về trắng. Ba lượt vẽ
     * chồng lên nhau — lượt ngoài dày và mờ, lượt trong mảnh và gắt — dựng ra
     * cảm giác "phát sáng" mà tổng bề rộng chỉ 7px (loang ra ngoài 3.5px, chưa
     * tới nửa ô), nên không đụng sang hàng bên cạnh.
     *
     * Vẽ bằng drawSegment chứ không drawPoly: drawPoly khép kín và tô theo quạt
     * tam giác, chỉ đúng với đa giác LỒI — đường bao hình chữ thập thì lõm.
     *
     * Sáng dần theo số hàng/cột nổ: nổ 1 hàng viền dịu, nổ 4 hàng viền gắt. Đó
     * là cách báo "nước này to" mà không cần thêm chữ.
     */
    _drawBandGlow: function (pc, rgb, n) {
        var L = this._L, i, j;
        var dn = this._prevGlow;
        dn.clear();

        var segs = bbBandOutline(pc.cells);
        if (!segs.length) return;

        var strength = Math.min(1, 0.55 + 0.15 * (n - 1));

        // Kéo màu mảnh về phía trắng thay vì tăng độ sáng từng kênh: khối đỏ
        // (231,76,60) đẩy sáng thuần thì kênh đỏ chạm trần trước, ra màu cam.
        // Trộn với trắng thì giữ nguyên sắc, chỉ nhạt đi — đúng cái mắt đọc là
        // "chỗ này đang phát sáng".
        var lift = function (t, a) {
            return cc.color(Math.round(rgb.r + (255 - rgb.r) * t),
                            Math.round(rgb.g + (255 - rgb.g) * t),
                            Math.round(rgb.b + (255 - rgb.b) * t),
                            Math.round(a * strength));
        };

        // [nửa bề rộng nét, độ pha trắng, độ đục]. drawSegment nhận BÁN KÍNH nét
        // chứ không phải bề dày, nên 3.5 ở đây là nét dày 7px.
        var passes = [[3.5, 0.10, 70], [1.8, 0.45, 150], [0.8, 0.90, 245]];

        for (j = 0; j < passes.length; j++) {
            var w = passes[j][0], col = lift(passes[j][1], passes[j][2]);
            for (i = 0; i < segs.length; i++) {
                var s = segs[i];
                dn.drawSegment(cc.p(L.gridX + s.x0 * L.cell,
                                    L.gridY + L.grid - s.y0 * L.cell),
                               cc.p(L.gridX + s.x1 * L.cell,
                                    L.gridY + L.grid - s.y1 * L.cell),
                               w, col);
            }
        }
    },

    _hidePreview: function () {
        if (!this._prevSp) return;
        for (var i = 0; i < this._prevSp.length; i++) this._prevSp[i].setVisible(false);
        if (this._prevGlow) this._prevGlow.clear();
    },

    _hideGhost: function () {
        if (this._ghostSp) {
            for (var i = 0; i < this._ghostSp.length; i++) this._ghostSp[i].setVisible(false);
        }
        this._hidePreview();
    },

    _onUp: function () {
        var d = this._drag;
        if (!d) return;
        this._drag = null;
        this._hideGhost();

        if (d.ok) {
            this._commitPlace(d.slot, d.row, d.col);
            d.node.removeFromParent();
        } else {
            // Thả trượt: trả mảnh về khay. Không phạt gì cả — kéo hụt là chuyện
            // của ngón tay, không phải một nước đi.
            BlockBlastSoundEngine.playDeny();
            d.node.removeFromParent();
            this._layoutTray();
        }
    },

    // ── đặt mảnh ────────────────────────────────────────────────────

    _commitPlace: function (slot, row, col) {
        var p = BB_PIECES[this._wave[slot]];
        var color = this._waveColor[slot];

        this._snapshot();       // chụp trạng thái TRƯỚC khi đổi, cho booster undo

        bbPlace(this._grid, p, row, col, color);
        for (var i = 0; i < p.c.length; i++) {
            this._spawnBlock(row + p.c[i][0], col + p.c[i][1], color);
        }
        this._placeGlow(p, row, col, color);
        this._used[slot] = true;
        this._trayNode[slot] = null;
        this._score += p.n * BB_PT_PER_CELL;
        this._runPlaced++;
        BlockBlastSoundEngine.playPlace();

        this._resolveClears();

        if (this._used[0] && this._used[1] && this._used[2]) this._newWave();

        this._refreshHUD();
        this._checkStuck();
    },

    /**
     * VIỀN SÁNG QUANH KHỐI VỪA ĐẶT — anh xin ở #231.
     *
     * Việc nó làm: mắt người chơi đang ở chỗ ngón tay vừa nhấc lên, mà khối rơi
     * xuống thì chỉ có cú nảy 0,14 giây của _spawnBlock. Trên bàn đã có ba chục
     * khối cùng bộ màu, "cái nào vừa đặt" là câu không trả lời được — nhất là khi
     * mảnh vừa đặt lại nằm lẫn giữa mảnh cùng màu của lượt trước.
     *
     * Cách làm, và vì sao KHÔNG dùng DrawNode: một ô bb_cell (texture TRẮNG, ảnh
     * gốc) đặt NGAY DƯỚI mỗi khối vừa đặt, tô màu mảnh kéo về phía trắng, rồi nở
     * ra 1,3 lần đồng thời mờ hẳn. Khối thì đặc, nên phần duy nhất nhìn thấy được
     * của mấy ô sáng này là mép loe ra NGOÀI đường bao của mảnh — tức là đúng một
     * cái viền sáng ôm quanh hình mảnh, kể cả mảnh lõm như chữ T hay chữ S, mà
     * không phải tính đường bao gì cả.
     *
     * Ba cái bẫy JSB tránh được nhờ làm bằng sprite:
     *  - cc.fadeOut chạy THẬT trên cc.Sprite (trên DrawNode/ccui.Text thì không);
     *  - không có clear()+vẽ lại DrawNode nào, tức không có đường nào dẫn tới cú
     *    SIGSEGV vì rác cc.p đã dính trước đây;
     *  - trần cứng 9 node một lượt (mảnh to nhất là 3x3), mỗi cú đặt mảnh mới sinh
     *    một lượt, và cả lượt tự xoá sau 0,26 giây.
     *
     * Đặt vào _blocks với z = -1 (chứ không vào _fx) có hai cái lợi: nó nằm dưới
     * khối nên không che mất viên đá skin, và nó RUNG THEO bàn khi _shakeBoard
     * chạy — viền đứng im giữa lúc bàn giật thì đọc ra là một lớp dán vào màn.
     */
    _placeGlow: function (p, row, col, color) {
        var L = this._L, i;
        var rgb = bbBlockRGB(color);
        // Kéo về phía trắng thay vì đẩy sáng từng kênh: khối đỏ đẩy sáng thuần
        // thì kênh đỏ chạm trần trước và ra màu cam — cùng lý do đã ghi ở
        // _drawBandGlow. Pha 0,55 là vừa đủ tách khỏi màu khối mà vẫn nhận ra
        // "cùng màu với mảnh mình vừa thả".
        var lit = cc.color(Math.round(rgb.r + (255 - rgb.r) * 0.55),
                           Math.round(rgb.g + (255 - rgb.g) * 0.55),
                           Math.round(rgb.b + (255 - rgb.b) * 0.55));
        for (i = 0; i < p.c.length; i++) {
            var sp = BBAssets.makeCell(L.cell);
            sp.setPosition(this._cellX(col + p.c[i][1]), this._cellY(row + p.c[i][0]));
            sp.setColor(lit);
            sp.setOpacity(225);
            var base = sp.getScale();
            this._blocks.addChild(sp, -1);
            sp.runAction(cc.sequence(
                cc.spawn(cc.scaleTo(0.26, base * 1.3), cc.fadeOut(0.26)),
                cc.removeSelf()
            ));
        }
    },

    /**
     * Đặt một khối lên ô (row, col) và cho nó nảy vào chỗ (0,14 s; không fade — khối mờ dần vào trông như đang tải
     * ảnh). Mã màu nhớ trên sprite: lúc nổ ô trong lưới đã về 0 rồi mà mảnh vụn cần màu thật.
     */
    _spawnBlock: function (row, col, color) {
        var idx = row * BB_COLS + col;
        var sp = BBAssets.makeBlock(color);
        sp.setPosition(this._cellX(col), this._cellY(row));
        sp.__bbColor = color;
        this._blocks.addChild(sp);
        this._cellSp[idx] = sp;

        var base = sp.getScale();
        sp.setScale(base * 0.62);
        sp.runAction(cc.sequence(cc.scaleTo(0.08, base * 1.1), cc.scaleTo(0.06, base)));
    },

    /** Nổ hàng/cột đầy, cộng điểm, chạy hiệu ứng. */
    _resolveClears: function () {
        var cl = bbFindClears(this._grid);
        var k = cl.rows.length + cl.cols.length;
        if (k === 0) {
            this._streak = 0;
            this._streakLbl.setString('');
            return;
        }

        var cells = bbApplyClears(this._grid, cl);
        this._streak++;
        var gained = bbClearScore(k, this._streak);
        this._score += gained;
        this._runLines += k;
        if (k > this._runBestMulti) this._runBestMulti = k;
        if (this._streak > this._runBestStreak) this._runBestStreak = this._streak;

        this._shardLeft = BB_FX_SHARD_CAP;
        for (var i = 0; i < cells.length; i++) this._burst(cells[i]);

        BlockBlastSoundEngine.playClear(this._streak);
        if (k >= 2) {
            BlockBlastSoundEngine.playMulti();
            this._showCombo(k);
        }

        // Dọn sạch bàn: hiếm tới mức là một cột mốc chứ không phải nguồn điểm.
        var boardClear = (bbFilled(this._grid) === 0);
        if (boardClear) {
            this._score += BB_CLEAR_BOARD_PT;
            BlockBlastSoundEngine.playBoardClear();
            this._floatText('CLEAR BOARD +' + BB_CLEAR_BOARD_PT,
                            this._W / 2, this._L.plateY + this._L.plate * BB_FX_ROW_BOARD,
                            BBCol.warmSoft);
        }

        this._streakLbl.setString(this._streak >= 2 ? ('STREAK x' + this._streak) : '');
        this._floatText('+' + gained, this._W / 2,
                        this._L.plateY + this._L.plate * BB_FX_ROW_GAIN,
                        BBCol.white);

        this._payLiveCoins(bbLiveCoins(k, boardClear));
    },

    /**
     * Trả coin ngay giữa ván. Luật tiền nằm ở bbLiveCoins bên Defs; ở đây chỉ
     * còn phần trả và phần cho người chơi THẤY là mình vừa được trả.
     *
     * Ghi thẳng vào ví (addCoins có _save) chứ không cộng dồn rồi trả cuối ván:
     * cả mục đích của việc này là mua được booster NGAY trong ván đang bí, mà
     * _tapBooster thì đọc BBProfile.coins(). Cộng dồn là mất luôn ý nghĩa.
     *
     * Việc này có đụng localStorage mỗi lần, tức là đi ngược ghi chú "không ghi
     * mỗi nước" ở _saveRunIfAny — nhưng khác tần suất một trời một vực: chỗ kia
     * là mỗi cú đặt (vài chục lần một phút), chỗ này chỉ nổ >= 2 hàng, cả ván
     * đếm trên đầu ngón tay.
     *
     * Vẽ lại hàng booster vì ví vừa đổi: ba cái nút đổi màu theo afford (xem
     * _buildBoosterRow), không vẽ lại thì người chơi vừa đủ tiền mà nút vẫn xám
     * — nhìn ra thành hỏng. Gọi lại an toàn: hàm đó tự dựng lại _hitBoost từ
     * mảng rỗng nên vùng chạm không chồng lên nhau.
     *
     * Chữ bay lên nằm CAO HƠN chữ '+điểm' một dòng để hai cái không đè nhau —
     * chúng luôn nổ cùng một lúc.
     */
    _payLiveCoins: function (c) {
        if (!(c > 0)) return;
        this._runCoin += c;
        BBProfile.addCoins(c);
        this._refreshHUD();
        this._buildBoosterRow();
        this._floatText('+' + c + ' COIN', this._W / 2,
                        this._L.plateY + this._L.plate * BB_FX_ROW_GAIN + 30,
                        BBTheme.goldSoft);
    },

    /**
     * Một ô nổ: khối phồng + tan, chớp trắng (ô trắng của skin), bốn mảnh vụn đúng màu khối.
     * Khối được chuyển sang tầng _fx trước khi chạy hiệu ứng: tầng _blocks bị dựng lại ở _redrawBoard (undo) giữa lúc
     * hiệu ứng còn chạy thì khối không biến mất giữa chừng.
     */
    _burst: function (idx) {
        var sp = this._cellSp[idx];
        this._cellSp[idx] = null;
        if (!sp) return;

        var base = sp.getScale();
        sp.retain();
        sp.removeFromParent(false);
        this._fx.addChild(sp);
        sp.release();
        sp.runAction(cc.sequence(
            cc.spawn(cc.scaleTo(0.22, base * 1.5), cc.fadeOut(0.22)),
            cc.removeSelf()
        ));

        var flash = BBAssets.makeCell(this._L.cell);
        var px = sp.getPositionX(), py = sp.getPositionY();
        flash.setPosition(px, py);
        flash.setColor(BBCol.white);
        flash.setOpacity(200);
        this._fx.addChild(flash);
        flash.runAction(cc.sequence(
            cc.spawn(cc.scaleTo(0.14, flash.getScale() * 1.25), cc.fadeOut(0.14)),
            cc.removeSelf()
        ));

        this._shards(px, py, bbBlockRGB(sp.__bbColor || 1));
    },

    /**
     * Bốn mảnh vụn văng ra từ một ô vừa nổ.
     *
     * BỐN, không phải tám hay mười hai: nổ một hàng là 8 ô, nổ chữ thập 4 hàng
     * là 29 ô — nhân lên thành 116 sprite trong cùng một khung hình, và trên
     * BlueStacks đó là một cú khựng thấy rõ. Bốn mảnh mỗi ô đã đủ ra cảm giác
     * "vỡ ra" mà trần vẫn nằm dưới 120 node.
     *
     * Vụn dùng lại bb_cell thu nhỏ và tô đúng màu khối vừa nổ, nên nó vẫn là
     * art gốc chứ không phải hình tự vẽ.
     *
     * Trần cứng BB_FX_SHARD_CAP: bốn-mảnh-mỗi-ô là trần MỀM (nó vẫn nhân lên
     * theo số ô nổ). _shardLeft là trần thật, đặt lại ở đầu mỗi lần nổ.
     */
    _shards: function (x, y, color) {
        if (this._shardLeft <= 0) return;
        this._shardLeft -= 4;
        var L = this._L;
        var dirs = [[-1, 1], [1, 1], [-1, -1], [1, -1]];
        for (var i = 0; i < dirs.length; i++) {
            var sh = BBAssets.makeCell(L.cell * 0.34);
            sh.setPosition(x, y);
            sh.setColor(color);
            sh.setOpacity(230);
            this._fx.addChild(sh);
            var d = L.cell * (0.7 + Math.random() * 0.5);
            sh.runAction(cc.sequence(
                cc.spawn(cc.moveBy(0.3, dirs[i][0] * d, dirs[i][1] * d),
                         cc.rotateBy(0.3, 180 * dirs[i][0]),
                         cc.scaleTo(0.3, sh.getScale() * 0.3),
                         cc.fadeOut(0.3)),
                cc.removeSelf()
            ));
        }
    },

    /** Chữ "Combo" gốc, bật lên giữa bàn khi nổ >= 2 hàng một lúc. */
    _showCombo: function (k) {
        var sp = bbTxt('COMBO!', 64 * this._L.f, BBCol.pGold, 5, BBCol.outRed);
        sp.setPosition(this._W / 2, this._L.plateY + this._L.plate * BB_FX_ROW_COMBO);
        var base = sp.getScale();
        this._fx.addChild(sp);
        sp.setScale(base * 0.5);
        sp.runAction(cc.sequence(
            cc.scaleTo(0.12, base * 1.12),
            cc.scaleTo(0.08, base),
            cc.delayTime(0.25),
            cc.spawn(cc.scaleTo(0.2, base * 1.3), cc.fadeOut(0.2)),
            cc.removeSelf()
        ));
        this._floatText('x' + k + ' LINES', this._W / 2,
                        this._L.plateY + this._L.plate * BB_FX_ROW_LINES,
                        BBCol.warm);
        this._comboShock(k);
        // Từ ba hàng trở lên mới rung bàn. Rung ở mức hai hàng thì bàn giật gần
        // như mọi lượt, thành nhiễu chứ không còn là dấu nhấn.
        if (k >= 3) this._shakeBoard(k);
    },

    /**
     * Sóng xung kích cầu vồng toả từ giữa bàn — dấu chấm than cho cú nổ nhiều
     * hàng, thứ mà bản trước hoàn toàn không có (nổ 5 hàng và nổ 2 hàng nhìn
     * y hệt nhau, mà 5 hàng mới là khoảnh khắc đáng nhớ của game này).
     *
     * Ba vòng lệch pha, bán kính và độ đậm đều bám theo k nên cú to đọc ra to.
     *
     * Chạy bằng dn.schedule chứ không bằng action: độ mờ phải giảm dần, mà
     * setOpacity trên cc.DrawNode KHÔNG chạy trên JSB. Alpha ở đây nằm trong
     * màu từng đỉnh của drawPoly — đó là đường duy nhất làm một DrawNode nhạt
     * dần. Đổi lại phải tự dọn: unschedule TRƯỚC removeFromParent, gọi ngược
     * lại là chạm vào node đã giải phóng ("Invalid Native Object").
     */
    _comboShock: function (k) {
        var L = this._L;
        var dn = new cc.DrawNode();
        dn.setPosition(this._W / 2, L.plateY + L.plate / 2);
        this._fx.addChild(dn, 5);
        var life = 0.40 + 0.06 * Math.min(k, 5);
        var maxR = L.plate * (0.52 + 0.08 * Math.min(k, 5));
        var seg = 28, t = 0, i, s;

        // MỌI object dùng trong vòng lặp khung hình đều đúc sẵn ở đây rồi chỉ
        // ghi đè .x/.y/.a bên trong. Cấp phát cc.p/cc.color mỗi khung là cách
        // đã từng làm hỏng bộ nhớ SpiderMonkey và văng SIGSEGV giữa ván: một
        // sóng xung kích thôi cũng là ~2.500 object rác trong nửa giây.
        var unit = [];                       // vòng tròn đơn vị, tính một lần
        for (s = 0; s < seg; s++) {
            var ang = s / seg * Math.PI * 2;
            unit.push({ x: Math.cos(ang), y: Math.sin(ang) });
        }
        var ring = [];                       // 3 mảng đỉnh, mỗi vòng một mảng
        var line = [];                       // 3 màu viền, chỉ đổi trường .a
        for (i = 0; i < 3; i++) {
            var pts = [];
            for (s = 0; s < seg; s++) pts.push(cc.p(0, 0));
            ring.push(pts);
            var c = BB_RAINBOW[(i * 2 + k) % BB_RAINBOW.length];
            line.push(cc.color(c.r, c.g, c.b, 255));
        }

        dn.schedule(function (dt) {
            t += dt;
            var p = Math.min(1, t / life);
            dn.clear();
            for (var i2 = 0; i2 < 3; i2++) {
                var pp = p - i2 * 0.13;
                if (pp <= 0) continue;
                var r = maxR * (1 - (1 - pp) * (1 - pp));   // easeOut: bung nhanh rồi hãm
                var a = Math.round(210 * (1 - pp) * (1 - i2 * 0.25));
                if (a <= 2 || r <= 1) continue;
                var pts2 = ring[i2];
                for (var s2 = 0; s2 < seg; s2++) {
                    pts2[s2].x = unit[s2].x * r;
                    pts2[s2].y = unit[s2].y * r;
                }
                line[i2].a = a;
                dn.drawPoly(pts2, BBCol.hollow, 3.5 - i2, line[i2]);
            }
            if (p >= 1) { dn.unscheduleAllCallbacks(); dn.removeFromParent(); }
        }, 0);
    },

    /**
     * Rung bàn cờ. Chỉ rung tầng _blocks chứ KHÔNG rung cả layer: toạ độ chạm
     * quy về ô lưới bằng phép tính tuyệt đối trên màn, dời cả layer đi là suốt
     * 0,2 giây đó mọi cú kéo tiếp theo rơi lệch một ô.
     */
    _shakeBoard: function (k) {
        var n = this._blocks;
        if (!n) return;
        var d = Math.min(7, 3 + k);
        n.stopAllActions();
        n.setPosition(0, 0);
        n.runAction(cc.sequence(
            cc.moveBy(0.04, d, -d * 0.6), cc.moveBy(0.05, -d * 1.6, d * 1.2),
            cc.moveBy(0.05, d * 1.2, -d * 0.8), cc.moveBy(0.05, -d * 0.6, d * 0.2),
            cc.moveTo(0.04, 0, 0)
        ));
    },

    /** Chữ nổi bay lên rồi tự gỡ (điểm cộng, CLEAR BOARD, TAP A BLOCK…). */
    _floatText: function (str, x, y, color) {
        var t = bbTxt(str, 30 * this._L.f, color || BBCol.white, 3, BBCol.ink);
        t.setPosition(x, y);
        this._fx.addChild(t);
        t.runAction(cc.sequence(cc.moveBy(0.55, 0, 46), cc.removeSelf()));
    },

    // ── booster ─────────────────────────────────────────────────────

    /** Chụp trạng thái đủ để lùi lại đúng MỘT nước. */
    _snapshot: function () {
        this._undo = {
            grid: this._grid.slice(0),
            wave: this._wave.slice(0),
            used: this._used.slice(0),
            color: this._waveColor.slice(0),
            score: this._score,
            streak: this._streak,
            lines: this._runLines,
            placed: this._runPlaced
        };
    },

    _onButton: function (act) {
        if (act === 'back') { this._quitToLobby(); return; }
        if (act.indexOf('boost:') === 0) { this._tapBooster(act.slice(6)); return; }
    },

    /**
     * Bấm một booster: có hàng thì dùng, không có thì mua rồi dùng luôn.
     *
     * Gộp mua và dùng làm MỘT cú bấm là có chủ ý. Tách ra thành "mua" ở sảnh và
     * "dùng" trong ván thì đúng lúc bí người chơi phải thoát ván ra sảnh — mà
     * thoát ván là mất ván. Ở đây giá hiện ngay trên nút, bấm là trừ coin và
     * dùng, không có bước xác nhận nào để bấm nhầm.
     */
    _tapBooster: function (id) {
        if (this._state !== 'play' && this._state !== 'hammer') return;

        // Đang lên nòng búa mà bấm lại búa = hạ búa xuống.
        if (id === 'hammer' && this._state === 'hammer') {
            this._state = 'play';
            this._buildBoosterRow();
            return;
        }

        // Bàn chưa có khối nào (đầu ván) thì búa không có gì để đập: không mua, không lên nòng — bấm nhầm không mất
        // xu, không kẹt ở chế độ búa.
        if (id === 'hammer' && !this._anyBlock()) {
            BlockBlastSoundEngine.playDeny();
            this._floatText('NO BLOCKS YET', this._W / 2, this._L.plateY + this._L.plate * 0.5, BBCol.warm);
            return;
        }

        if (BBProfile.propCount(id) <= 0) {
            var def = bbBoosterDef(id);
            if (!def || !BBProfile.buyProp(id)) {
                BlockBlastSoundEngine.playDeny();
                return;
            }
            Analytics.logEvent('bb_buy_' + id, 'count');
        }

        if (id === 'swap')   { this._useSwap();   return; }
        if (id === 'undo')   { this._useUndo();   return; }
        if (id === 'hammer') { this._armHammer(); return; }
    },

    /** Đổi toàn bộ mảnh CHƯA dùng của đợt hiện tại lấy mảnh mới. */
    _useSwap: function () {
        if (!BBProfile.useProp('swap')) return;
        this._snapshot();
        for (var i = 0; i < BB_WAVE; i++) {
            if (this._used[i]) continue;
            this._wave[i] = bbPickPiece(this._rnd);
            this._waveColor[i] = 1 + Math.floor(this._rnd() * BB_COLORS);
        }
        this._layoutTray();
        BlockBlastSoundEngine.playSwap();
        Analytics.logEvent('bb_use_swap', 'count');
        this._buildBoosterRow();
        this._checkStuck();
    },

    _armHammer: function () {
        this._state = 'hammer';
        this._buildBoosterRow();        // nút búa sáng + dòng TAP A BLOCK, xem _armedFx
    },

    _anyBlock: function () {
        for (var i = 0; i < BB_CELLS; i++) if (this._grid[i]) return true;
        return false;
    },

    /**
     * Đập một ô. Chỉ tiêu lượt dùng khi ĐÃ đập trúng một ô có khối — chạm hụt
     * ra ngoài bàn cờ mà mất búa thì người chơi mất niềm tin vào cả hệ booster.
     */
    _swingHammer: function (loc) {
        var row = this._rowAt(loc.y), col = this._colAt(loc.x);
        if (row < 0 || row >= BB_ROWS || col < 0 || col >= BB_COLS) return;
        var idx = row * BB_COLS + col;
        if (this._grid[idx] === 0) return;
        if (!BBProfile.useProp('hammer')) { this._state = 'play'; this._buildBoosterRow(); return; }

        this._snapshot();
        this._grid[idx] = 0;
        this._shardLeft = BB_FX_SHARD_CAP;
        this._burst(idx);
        this._state = 'play';
        BlockBlastSoundEngine.playHammer();
        Analytics.logEvent('bb_use_hammer', 'count');

        // Đập xong có thể vừa vặn làm đầy... không, đập chỉ BỎ khối đi nên
        // không bao giờ tạo ra hàng đầy. Nhưng nó có thể mở lại nước đi, nên
        // vẫn phải soát lại thế bí.
        this._buildBoosterRow();
        this._refreshHUD();
        this._checkStuck();
    },

    /** Lùi đúng một nước. Trả lại cả thế bàn, cả mảnh, cả điểm. */
    _useUndo: function () {
        if (!this._undo) { BlockBlastSoundEngine.playDeny(); return; }
        if (!BBProfile.useProp('undo')) return;

        var u = this._undo;
        this._undo = null;              // chỉ lùi được một nước, không lùi tiếp
        this._grid = u.grid.slice(0);
        this._wave = u.wave.slice(0);
        this._used = u.used.slice(0);
        this._waveColor = u.color.slice(0);
        this._score = u.score;
        this._streak = u.streak;
        this._runLines = u.lines;
        this._runPlaced = u.placed;

        this._redrawBoard();
        this._layoutTray();
        this._state = 'play';
        BlockBlastSoundEngine.playUndo();
        Analytics.logEvent('bb_use_undo', 'count');
        this._buildBoosterRow();
        this._refreshHUD();
    },

    /** Dựng lại toàn bộ khối trên bàn từ lưới (undo, nạp ván dở, đổi bố cục). */
    _redrawBoard: function () {
        this._blocks.removeAllChildren();
        this._cellSp = new Array(BB_CELLS);
        for (var r = 0; r < BB_ROWS; r++) {
            for (var c = 0; c < BB_COLS; c++) {
                var v = this._grid[r * BB_COLS + c];
                if (v) this._spawnBlock(r, c, v);
            }
        }
    },

    // ── thua ────────────────────────────────────────────────────────

    _checkStuck: function () {
        var live = [];
        for (var i = 0; i < BB_WAVE; i++) if (!this._used[i]) live.push(this._wave[i]);
        if (live.length === 0) return;         // đợt mới sẽ tới ngay
        if (bbAnyFits(this._grid, live)) return;
        this._gameOver();
    },

    /**
     * Hết cửa đặt. Mời xem quảng cáo hồi sinh, rồi chốt ván NGAY.
     *
     * KHÔNG còn quảng cáo chèn ở đây. Trước đây chỗ này gọi CasualAds.gameOver, mà
     * nhánh "không hồi sinh" của nó đi qua roundEnded: cứ hai ván một lần là một
     * quảng cáo bật lên ngay giây người chơi vừa thua, TRƯỚC cả khi bảng kết thúc
     * kịp hiện — vì onEnd chỉ chạy sau khi quảng cáo đóng. Hai cái giá phải trả:
     *
     *   - cắt ngang đúng lúc người chơi đang nhìn xem mình chết thế nào và được bao
     *     nhiêu điểm; đó là chỗ chèn đắt nhất trong cả ván (lập luận này đã ghi ở
     *     _replay của Flappy Bird HD);
     *   - và tệ hơn: cú chiếu đó đóng dấu mốc thời gian của van giãn cách bên Java
     *     (minAdIntervalSeconds, mặc định 60 giây — MyGameAds.canShowAdInGame gọi
     *     grant() ngay lúc cho phép). Nên ĐÚNG những ván có quảng cáo thì cú tap
     *     "chơi lại" liền sau đó luôn bị van chặn im. Chủ dự án báo "tap to play
     *     không thấy mở interstitial" chính là cái này: quảng cáo có chiếu, nhưng
     *     nó chiếu ở chỗ khác và còn khoá luôn chỗ đáng chiếu.
     *
     * Nên cả ván giờ chỉ còn MỘT cú chiếu, và nó nằm ở _replayFromOverlay — chỗ
     * người chơi chủ động bấm để rời một màn hình đứng yên, tức là đang chờ sẵn một
     * cú chuyển cảnh.
     *
     * Tự gọi bbRevivePopup (bản pixel của _showRevivePopup) thay vì đi qua CasualAds.gameOver, theo đúng khuôn
     * Stack (_askRevive): gameOver() ghép cứng hai việc "mời hồi sinh" và "chiếu
     * quảng cáo hết ván" vào một cửa, bỏ việc sau mà giữ nguyên việc trước thì chỉ
     * còn đường gọi thẳng vào nhánh phía sau của nó. KHÔNG chép lại phần đếm suất
     * hồi sinh + canh giờ chờ quảng cáo sang đây: hai bản logic tính tiền quảng cáo
     * chạy song song còn tệ hơn nhiều.
     *
     * canRevive() phải hỏi TRƯỚC: hết suất (đã hồi sinh trong ván này) hoặc kho
     * rewarded trống thì không được bày popup ra, bấm WATCH sẽ không có gì chiếu.
     *
     * 'waitad' không khớp nhánh nào trong _onDown, nên màn hình tự đứng yên
     * trong lúc popup còn đó — cùng cách với Brick Quest.
     */
    _gameOver: function () {
        var self = this;
        this._state = 'waitad';
        this._drag = null;
        this._hideGhost();
        BlockBlastSoundEngine.playGameOver();

        var onRevive = function () { self._revive(); };
        var onEnd    = function () { self._endGame(); };

        if (CasualAds.canRevive()) {
            bbRevivePopup(this,
                function () { CasualAds._playRevive(onRevive, onEnd); },
                onEnd);
            return;
        }
        onEnd();
    },

    /**
     * Hồi sinh: xoá sạch BA HÀNG DƯỚI CÙNG rồi bốc đợt mới.
     *
     * Ba hàng LIỀN NHAU chứ không phải "ba hàng nhiều khối nhất": ba hàng rời
     * rạc vẫn có thể không chứa nổi một mảnh 3x3, và lúc đó suất hồi sinh đã
     * tiêu mà người chơi thua ngay nước sau — đúng cảm giác bị lừa. Một dải
     * 3x8 sạch thì mọi mảnh trong bảng trừ que dọc 5 ô đều đặt được, và bốc đợt
     * mới có bbMakeWave bảo đảm ít nhất một mảnh vừa.
     *
     * Xoá từ ĐÁY vì mắt người chơi quen coi đáy là chỗ an toàn, và các thế bí
     * gần như luôn nằm ở phần bàn đã dồn lên trên.
     */
    _revive: function () {
        this._shardLeft = BB_FX_SHARD_CAP;
        for (var r = BB_ROWS - 3; r < BB_ROWS; r++) {
            for (var c = 0; c < BB_COLS; c++) {
                var idx = r * BB_COLS + c;
                if (this._grid[idx]) { this._grid[idx] = 0; this._burst(idx); }
            }
        }
        this._streak = 0;
        this._streakLbl.setString('');
        this._newWave();
        this._state = 'play';
        this._refreshHUD();
    },

    _endGame: function () {
        this._state = 'over';
        // Ván đã chốt: bỏ bản lưu ngay tại đây chứ không đợi lúc thoát màn. Máy
        // tắt nguồn giữa bảng kết thúc mà bản lưu còn đó thì lần sau sảnh mời
        // "chơi tiếp" một ván đã thua và đã trả coin.
        BBProfile.clearRun();

        var isBest = this._score > this._best;
        if (isBest) {
            this._best = this._score;
            this._saveInt(BB_BEST_KEY, this._best);
            BlockBlastSoundEngine.playBest();
        }

        var career = this._loadInt(BB_CAREER_KEY) + 1;
        this._saveInt(BB_CAREER_KEY, career);

        /*
         * TRỪ phần đã trả trước trong ván (xem bbLiveCoins).
         *
         * Không trừ thì mỗi cú nổ kép được trả HAI lần: một lần lúc nổ, một lần
         * nữa qua điểm ở đây — thu nhập một ván phồng lên và cả thang giá skin
         * 90/220/400/700 lệch theo.
         *
         * Kẹp sàn 0 vì hai con số này không cùng công thức: chết sớm ngay sau
         * một cú dọn sạch bàn thì tiền đã trả có thể lớn hơn tiền của cả ván.
         * Lúc đó cuối ván trả 0, KHÔNG đòi lại — đòi lại thì người chơi thấy ví
         * tụt xuống ở bảng kết thúc, mà cảm giác bị lấy lại tiền còn tệ hơn
         * nhiều so với việc thi thoảng lố vài coin.
         *
         * Bảng kết thúc vẫn hiện TỔNG của cả ván (đã trả + trả nốt), vì đó mới
         * là con số trả lời đúng câu "ván này được bao nhiêu".
         */
        var paidLive = this._runCoin || 0;
        var total = BBProfile.runCoins(this._score, isBest);
        var earned = Math.max(0, total - paidLive);
        BBProfile.addCoins(earned);
        earned = paidLive + earned;

        // Nhiệm vụ ngày. Ghi ở ĐÂY chứ không ghi dần trong lúc chơi: ghi dần là
        // mỗi lượt một lần đụng localStorage, mà localStorage trên JSB ghi
        // đồng bộ xuống ổ.
        //
        // Kiểu ghi ('max' hay 'add') HỎI Profile chứ không viết cứng ở đây. Bảng
        // nhiệm vụ nằm trong Profile; chép kiểu ghi sang file này là dựng sẵn
        // một chỗ để hai bên lệch nhau về sau mà không ai thấy.
        var run = {
            score:  this._score,
            lines:  this._runLines,
            multi:  this._runBestMulti,
            streak: this._runBestStreak,
            place:  this._runPlaced,
            play:   1
        };
        for (var type in run) {
            if (!run.hasOwnProperty(type)) continue;
            BBProfile.missionProgress(type, run[type], BBProfile.missionMode(type));
        }
        Analytics.logEvent('bb_game_over', 'count');

        this._setOverlay(true, isBest, earned);
        this._refreshHUD();
    },

    /**
     * Chạm "TAP TO PLAY AGAIN" ở bảng kết thúc: xin một quảng cáo chèn TRƯỚC,
     * dựng ván mới sau.
     *
     * Bản trước _onDown gọi thẳng _reset(), tức cú chạm này không hề đi qua một
     * đường quảng cáo nào — đúng triệu chứng đã báo.
     *
     * Đi qua CasualAds.roundEnded chứ không phải showThen, và đây là điểm phải giữ:
     * từ khi _gameOver thôi chiếu quảng cáo, chỗ này là cú chiếu DUY NHẤT của cả
     * ván, nên nó phải là chỗ giữ nhịp — nhịp đặt ở CasualAds.ROUNDS_PER_AD, một
     * chỗ duy nhất cho cả chín game casual. Gọi thẳng showThen thì game này tự tách
     * khỏi cái nhịp chung đó, chỉnh lại phải đi sửa từng game.
     *
     * ROUNDS_PER_AD hiện là 1 (chủ dự án chốt 04/09/2026: ván nào cũng bật), nên
     * thực tế roundEnded và showThen ra cùng một kết quả. Điều đó KHÔNG làm câu trên
     * hết đúng: hôm nào muốn giãn ra thì chỉ cần đổi một con số bên CasualAds.
     *
     * Đếm ĐÚNG MỘT LẦN mỗi ván: cả game chỉ còn chỗ này gọi roundEnded, _gameOver
     * không gọi nữa. (Ngoại lệ duy nhất nằm trong CasualAds._playRevive: bấm WATCH
     * mà quảng cáo thưởng không trả thưởng thì nó tự gọi roundEnded — hiếm, và cú
     * rewarded vừa chiếu đã đóng dấu van 60 giây nên cũng không đẻ ra quảng cáo ở
     * lúc thua, chỉ làm bộ đếm nhích thêm một nấc.)
     *
     * roundEnded đi tiếp vào showThen, nơi giữ luật "gọi next đúng MỘT lần" kể cả
     * khi kho quảng cáo trống, chiếu hỏng, hay callback đóng không bao giờ tới (có
     * đồng hồ canh 15 giây) — nên không cần nhánh dự phòng ở đây và màn hình không
     * thể treo vì no-fill.
     *
     * Đổi state NGAY dòng đầu: quảng cáo chèn mất một nhịp mới bật lên, mà trong
     * nhịp đó bảng kết thúc vẫn đứng đó nhận chạm — không khoá là chạm thêm hai
     * cái nữa thành ba lần xin quảng cáo chồng nhau. 'waitad' rơi vào nhánh nuốt
     * chạm ngay dưới nó trong _onDown.
     *
     * Bảng kết thúc CỐ Ý để nguyên trên màn trong lúc chờ: _reset() tự tắt nó
     * (_setOverlay(false)), còn ẩn trước thì lúc không có quảng cáo sẽ có một
     * khoảnh khắc màn hình trống trơn.
     */
    _replayFromOverlay: function () {
        if (this._state !== 'over') return;
        this._state = 'waitad';

        var self = this;
        CasualAds.roundEnded(function () {
            // Quảng cáo chèn chạy vài chục giây; trong lúc đó người chơi có thể
            // đã bấm BACK về sảnh. _reset() dựng lại cả bàn (DrawNode + hàng
            // chục sprite) nên tuyệt đối không được chạy trên xác layer — cùng
            // cái gác mà Onet và Flappy Bird HD đặt ở callback quảng cáo.
            if (self._leaving) return;
            if (self.isRunning && !self.isRunning()) return;
            self._reset();
        });
    },

    /**
     * Bảng kết thúc. Dựng một lần rồi bật/tắt visible — không dựng lại mỗi ván,
     * và nhất là không dựng trong update.
     *
     * `reason` là lý do hết ván, bỏ trống thì lấy mặc định.
     */
    _setOverlay: function (on, isBest, earned, reason) {
        // Tắt thì KHÔNG dựng: _reset gọi _setOverlay(false) ở mỗi ván mới, mà
        // ván đầu tiên chưa ai thua nên dựng lúc đó là dựng một hộp không ai
        // nhìn thấy — cùng lúc bộ ảnh vừa nạp xong và máy còn đang bận vẽ bàn.
        if (!on) {
            this._overCount = null;
            this._overZoneOff();
            if (this._over) this._over.setVisible(false);
            return;
        }
        if (!this._over) this._buildOverlay();
        this._over.setVisible(true);
        this._fillOverlay(isBest, earned);
    },

    /**
     * Bảng GAME OVER đúng mockup màn 4: phủ tối cả màn (bàn vẫn thấy mờ phía sau), khung navy viền vàng, biển đỏ
     * "GAME OVER", SCORE + điểm to, vương miện + BEST, xu thưởng, hai nút PLAY AGAIN (xanh lá) / HOME (xanh dương).
     * Số đo ở BB_PM (Defs, dy tính từ đỉnh khung). Dựng một lần rồi bật/tắt visible, chỉ đổi chữ giữa các ván.
     */
    _buildOverlay: function () {
        var W = this._W, H = this._H, P = BB_PM;
        var k = Math.min(1, (W - 16) / P.w, (H - 40) / P.h);
        var pw = P.w * k, ph = P.h * k, top = ph / 2;

        this._over = new cc.Node();
        this.addChild(this._over, 50);
        this._overScrim = new cc.LayerColor(BBCol.scrim, W, H);
        this._over.addChild(this._overScrim, 0);

        this._overBox = new cc.Node();
        // Tâm khung mockup ở 665 / 1369 từ đỉnh; màn thấp giữ tỉ lệ đó nhưng không cho khung chạm mép.
        var cy = H - Math.max(ph / 2 + 20, Math.min(H - ph / 2 - 20, H * P.cy / BB_MOCK_H));
        this._overBox.setPosition(W / 2, cy);
        this._over.addChild(this._overBox, 1);
        this._overBox.addChild(bbNine('panel', pw, ph), 0);
        this._overK = k;

        // Mỗi dòng của bảng là một khối con gốc (0, y dòng) để hiện so le (anh 05/11 "popup chưa wow"); con trong dòng
        // đặt theo x như cũ, y = 0 -> toạ độ cuối không đổi. Thứ tự: tiêu đề, SCORE, điểm, BEST, xu.
        var self = this;
        this._overRows = [];
        var row = function (dy) {
            var n = new cc.Node();
            n.setPosition(0, top - dy * k);
            self._overBox.addChild(n, 2);
            self._overRows.push(n);
            return n;
        };
        var rT = row(P.title.dy), rL = row(P.label.dy), rS = row(P.score.dy), rB = row(P.best.dy), rC = row(P.coin.dy);
        rT.addChild(bbNine('title', P.title.w * k, P.title.h * k), 0);
        this._overText('GAME OVER', P.title.txt * k, BBCol.cream, 0, 0, BBCol.outRed, 5, rT);
        this._overText('SCORE', P.label.txt * k, BBCol.cream, 0, 0, null, 0, rL);
        this._overScore = this._overText('0', P.score.txt * k, BBCol.cream, 0, 0, BBCol.ink, 5, rS);
        this._overScoreMax = pw - 60 * k;

        this._overCrown = BBAssets.makeCrown(P.best.crown * 1.2 * k);
        this._overCrownS = this._overCrown.getScale();
        rB.addChild(this._overCrown, 1);
        this._overBest = this._overText('', P.best.txt * k, BBCol.pGold, 0, 0, null, 0, rB);

        this._overCoinIco = BBAssets.makeCoin(P.coin.ico * k);
        this._overCoinS = this._overCoinIco.getScale();
        rC.addChild(this._overCoinIco, 1);
        this._overCoin = this._overText('+0', P.coin.txt * k, BBCol.cream, 0, 0, null, 0, rC);

        var bw = P.btn.w * k, bh = P.btn.h * k, by = top - P.btn.dy * k;
        var again = bbButton('btn_green', bw, bh, 'PLAY\nAGAIN', P.btn.txt2 * k);
        again.setPosition(P.btn.cx[0] * k, by);
        this._overBox.addChild(again, 1);
        var home = bbButton('btn_blue', bw, bh, 'HOME', P.btn.txt * k);
        home.setPosition(P.btn.cx[1] * k, by);
        this._overBox.addChild(home, 1);
        // vệt sáng quét PLAY AGAIN: dựng một lần cùng bảng (bảng dựng một lần rồi bật / tắt), chạy suốt
        bbShine(again, bw, bh, 1.0);
        this._overBtns = [
            { node: again, x: P.btn.cx[0] * k - bw / 2, y: by - bh / 2, w: bw, h: bh, act: 'again' },
            { node: home,  x: P.btn.cx[1] * k - bw / 2, y: by - bh / 2, w: bw, h: bh, act: 'home' }
        ];
    },

    /** Nhãn chữ trong bảng kết thúc (toạ độ của `parent` — mặc định _overBox, gốc ở tâm khung). */
    _overText: function (str, size, color, x, y, outCol, out, parent) {
        var t = bbTxt(str, size, color, out || Math.max(2, Math.round(size * 0.08)), outCol || BBCol.ink);
        t.setPosition(x, y);
        (parent || this._overBox).addChild(t, 2);
        return t;
    },

    /** Chạm ở bảng kết thúc: chỉ hai nút ăn (bản cũ chạm đâu cũng chơi lại; mockup có PLAY AGAIN / HOME). */
    _tapOverlay: function (loc) {
        if (!this._overBtns || !this._overBox) return;
        var ox = this._overBox.getPositionX(), oy = this._overBox.getPositionY();
        for (var i = 0; i < this._overBtns.length; i++) {
            var b = this._overBtns[i];
            if (loc.x >= ox + b.x && loc.x <= ox + b.x + b.w && loc.y >= oy + b.y && loc.y <= oy + b.y + b.h) {
                b.node.runAction(cc.sequence(cc.scaleTo(0.05, 0.95), cc.scaleTo(0.05, 1)));
                if (b.act === 'again') this._replayFromOverlay();
                else this._quitToLobby();
                return;
            }
        }
    },

    /**
     * Đổ số của ván vừa xong vào bảng: điểm, kỷ lục (hoặc NEW BEST!), xu thưởng; căn icon + chữ thành một cụm.
     *
     * Hoạt cảnh (BB_FX_UI, anh 05/11 "chưa wow"): phủ tối dần + khung bung; biển GAME OVER đóng dấu giật nấc; SCORE,
     * điểm, BEST, xu, hai nút bung lần lượt (item*). Điểm đếm từ 0 (_stepOverCount); đếm xong (_overDone) thì: kỷ lục
     * mới -> dòng NEW BEST! đóng dấu to (bestSteps) + chùm lấp lánh + lấp lánh quanh dòng suốt lúc bảng mở; rồi xu thưởng
     * đếm +0 -> +xu kèm chùm lấp lánh ở xu. PLAY AGAIN thở + vệt sáng. Toạ độ / cỡ cuối mọi món như cũ.
     */
    _fillOverlay: function (isBest, earned) {
        var F = BB_FX_UI, i;
        // Điểm ĐẾM từ 0 lên trong _stepOverCount (mỗi khung), bắt đầu sau F.countAt — lúc khung đã bung gần xong.
        bbSetFit(this._overScore, '0', this._overScoreMax);
        this._overCount = { t: -F.countAt, dur: Math.min(F.countMax, 0.3 + this._score * F.countStep),
                            to: this._score, shown: 0 };
        this._overInfo = { best: isBest, earned: earned };

        this._overBest.setString(isBest ? 'NEW BEST!' : ('BEST ' + this._best));
        var cw = this._overCrown.getContentSize().width * this._overCrown.getScale();
        var bw = this._overBest.getContentSize().width, gap = 10;
        var left = -(cw + gap + bw) / 2;
        this._overCrown.setPositionX(left + cw / 2);
        this._overBest.setPositionX(left + cw + gap + bw / 2);

        this._overCoin.stopAllActions();
        this._overCoin.setString('+' + earned);
        var iw = this._overCoinIco.getContentSize().width * this._overCoinIco.getScale();
        var tw = this._overCoin.getContentSize().width;
        left = -(iw + gap + tw) / 2;
        this._overCoinIco.setPositionX(left + iw / 2);
        this._overCoin.setPositionX(left + iw + gap + tw / 2);
        // cụm căn theo bề ngang số CUỐI; chữ đang đếm (ngắn hơn) đứng giữa đúng chỗ đó, đếm xong là khớp
        if (earned > 0) this._overCoin.setString('+0');

        // Phủ tối dần + khung bung (BB_FX_UI); kỷ lục mới thì vương miện thở; xu thưởng lật; PLAY AGAIN thở.
        this._overScrim.stopAllActions();
        this._overScrim.setOpacity(0);
        this._overScrim.runAction(cc.fadeTo(F.scrimT, BBCol.scrim.a));
        this._overBox.stopAllActions();
        this._overBox.setScale(F.popK0);
        this._overBox.runAction(cc.scaleTo(F.popT, 1).easing(cc.easeBackOut()));
        this._overZoneOff();

        var rows = this._overRows, again = this._overBtns[0].node, home = this._overBtns[1].node, at = F.itemAt;
        for (i = 0; i < rows.length; i++) {
            rows[i].stopAllActions();
            rows[i].setScale(1);
            rows[i].setVisible(true);
        }
        bbStampIn(rows[0], F.itemAt * 0.6, F.stampSteps, F.stampHold);
        for (i = 1; i < rows.length; i++) {
            // kỷ lục mới: dòng BEST giấu tới lúc điểm đếm xong rồi mới đóng dấu (_overDone)
            if (i === 3 && isBest) { rows[i].setVisible(false); continue; }
            bbPopIn(rows[i], at);
            at += F.itemGap;
        }
        this._overCrown.stopAllActions();
        this._overCrown.setScale(this._overCrownS);
        if (isBest) bbBreathe(this._overCrown);
        this._overCoinIco.stopAllActions();
        this._overCoinIco.setScale(this._overCoinS);
        bbCoinSpin(this._overCoinIco);
        again.stopAllActions();
        again.setScale(1);
        home.stopAllActions();
        home.setScale(1);
        var done = bbPopIn(again, at);
        bbPopIn(home, at + F.itemGap);
        bbBreatheLater(again, done, 1);
    },

    /**
     * Điểm vừa đếm xong: kỷ lục mới thì dòng NEW BEST! đóng dấu (bestSteps) + chùm lấp lánh vàng + vùng lấp lánh quanh
     * dòng; rồi xu thưởng đếm lên, xong thì một chùm lấp lánh ở xu. Bảng đã tắt (chơi lại / về sảnh) thì thôi.
     */
    _overDone: function () {
        var F = BB_FX_UI, info = this._overInfo, rows = this._overRows, k = this._overK || 1;
        if (!info || !this._over || !this._over.isVisible()) return;
        var box = this._overBox, at = 0.05;
        if (info.best) {
            var y = rows[3].getPositionY();
            at = bbStampIn(rows[3], 0.05, F.bestSteps, F.bestHold) + 0.05;
            bbSparkleBurst(box, 0, y, 170 * k, 60 * k, 10, 6, F.twkSize * 1.2 * k, BBCol.pGold);
            this._overZone = bbSparkleZone(box, [[-150 * k, y - 26 * k, 300 * k, 52 * k]], 6, at,
                                           F.twkGap * 0.8, F.twkSize * k, BBCol.pGold);
        }
        var got = info.earned, lbl = this._overCoin, self = this;
        if (got > 0) {
            var end = bbCountUp(lbl, 0, got, F.countT, at, function (v) { return '+' + v; });
            lbl.runAction(cc.sequence(cc.delayTime(end), cc.callFunc(function () {
                if (!self._over || !self._over.isVisible()) return;
                bbSparkleBurst(box, self._overCoinIco.getPositionX(), rows[4].getPositionY(), 70 * k, 40 * k, 6, 6,
                               F.twkSize * k);
            })));
        }
    },

    /** Gỡ vùng lấp lánh NEW BEST của ván trước (node con của _overBox, còn sống tới lúc gỡ ở đây). */
    _overZoneOff: function () {
        if (this._overZone) {
            this._overZone.removeFromParent();
            this._overZone = null;
        }
    },

    /** Một khung của cú đếm điểm trên bảng GAME OVER (easeOut bậc hai); đếm xong thì con số nảy một cái. */
    _stepOverCount: function (dt) {
        var c = this._overCount;
        c.t += dt;
        var k = c.t <= 0 ? 0 : Math.min(1, c.t / c.dur);
        var n = Math.round(c.to * (1 - (1 - k) * (1 - k)));
        if (n !== c.shown) {
            c.shown = n;
            bbSetFit(this._overScore, '' + n, this._overScoreMax);
        }
        if (k < 1) return;
        this._overCount = null;
        var s0 = this._overScore.getScale();
        this._overScore.stopAllActions();
        this._overScore.runAction(cc.sequence(
            cc.scaleTo(0.09, s0 * 1.25),
            cc.scaleTo(0.15, s0).easing(cc.easeBackOut())));
        this._overDone();
    },

    _quitToLobby: function () {
        if (this._leaving) return;
        this._leaving = true;
        // HUD trong ván đã khoe "BEST <điểm hiện tại>", nên bỏ ván giữa chừng mà
        // không ghi lại là nuốt mất kỷ lục ngay trước mắt người chơi. Chỉ ghi con
        // số, KHÔNG phát coin/tiếng NEW BEST — phần thưởng vẫn thuộc về _endGame.
        if (this._score > this._best) {
            this._best = this._score;
            this._saveInt(BB_BEST_KEY, this._best);
        }
        cc.director.runScene(new BlockBlastGameScene());
    },

    // ── HUD ─────────────────────────────────────────────────────────

    /** Kỷ lục (vương miện + số, căn thành một cụm giữa biển) + ví. */
    _refreshHUD: function () {
        var L = this._L, f = L.f;
        bbSetFit(this._bestLbl, '' + Math.max(this._best, this._score), L.best.w - 70 * f);
        var cw = this._bestCrown.getContentSize().width * this._bestCrown.getScale();
        var tw = this._bestLbl.getContentSize().width * this._bestLbl.getScale(), gap = 10 * f;
        var left = L.best.x - (cw + gap + tw) / 2;
        this._bestCrown.setPosition(left + cw / 2, L.best.y + 1);
        this._bestLbl.setPositionX(left + cw + gap + tw / 2);
        bbSetFit(this._coinLbl, '' + BBProfile.coins(), this._coinMaxW);
    },

    // ── khung hình ──────────────────────────────────────────────────

    /**
     * Lưới an toàn cho cả khung hình — bắt buộc, xem ghi chú đầu file.
     */
    update: function (dt) {
        try {
            this._updateFrame(dt);
        } catch (err) {
            this._onFrameError(err);
        }
    },

    _onFrameError: function (err) {
        this._errCount = (this._errCount || 0) + 1;
        // In MỘT LẦN. Lỗi giữa update gần như luôn lặp lại ở mọi khung sau; in
        // hết thì 60 dòng một giây đẩy trôi mất chính cái stack đầu tiên.
        if (this._errCount > 1) return;
        var msg = (err && err.message) ? err.message : String(err);
        cc.log('BB_FRAME_ERROR state=' + this._state +
               ' score=' + this._score + ' placed=' + this._runPlaced +
               ' fill=' + (this._grid ? bbFilled(this._grid) : -1) + ' :: ' + msg);
        if (err && err.stack) cc.log('BB_FRAME_ERROR stack :: ' + err.stack);
    },

    /**
     * Việc duy nhất chạy mỗi khung: cho con số điểm CHẠY ĐUỔI theo điểm thật.
     *
     * Game này theo lượt, mọi hiệu ứng khác đã giao cho cc.Action. Nhưng điểm
     * nhảy cóc từ 120 lên 480 thì mắt không đọc được là vừa được bao nhiêu —
     * chạy số làm cho phần thưởng KÉO DÀI ra đủ để nhìn thấy.
     *
     * JSB không có cc.ActionFloat nên phải tự nội suy. Tốc độ tỉ lệ với khoảng
     * cách còn lại (không phải hằng số) để cú nhảy lớn đuổi nhanh, cú nhỏ vẫn
     * mượt; cộng 1 để không bao giờ đứng lại cách đích 0,4 điểm.
     * Có cờ chặn: chỉ setString khi con số hiển thị THẬT SỰ đổi.
     */
    _updateFrame: function (dt) {
        if (!this._ready) return;
        if (dt > 0.05) dt = 0.05;
        if (this._overCount) this._stepOverCount(dt);

        if (this._shown !== this._score) {
            var diff = this._score - this._shown;
            var step = (Math.abs(diff) * 6 + 1) * dt;
            if (step >= Math.abs(diff)) this._shown = this._score;
            else this._shown += (diff > 0 ? step : -step);
            var v = Math.round(this._shown);
            if (v !== this._shownInt) {
                this._shownInt = v;
                this._setScore(v);
            }
        }
    }
});
