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
        this._L   = bbLayout(this._W, this._H);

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
            this._L = bbLayout(this._W, this._H - h);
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
        this._blocks = new cc.Node(); this.addChild(this._blocks, 1);
        this._prev   = new cc.Node(); this.addChild(this._prev, 2);
        this._ghost  = new cc.Node(); this.addChild(this._ghost, 3);
        this._fx     = new cc.Node(); this.addChild(this._fx, 4);
        this._tray   = new cc.Node(); this.addChild(this._tray, 5);
        this._dragL  = new cc.Node(); this.addChild(this._dragL, 6);

        this._ui = new cc.DrawNode();  this.addChild(this._ui, 7);
        this._uiTxt = new cc.Node();   this.addChild(this._uiTxt, 8);
        this._uiIco = new cc.Node();   this.addChild(this._uiIco, 9);

        this._buildGhostPool();
        this._buildPreviewPool();
        this._buildHUD();
        this._initInput();
    },

    /**
     * Nền trang + tấm bàn cờ.
     *
     * Tách khỏi _build vì phải dựng lại được: banner về muộn thì cả bố cục tụt
     * xuống, mà quầng tối sau lưng bàn cờ được vẽ theo plateY nên nó phải đi
     * theo — không thì bàn cờ nằm một nơi, cái quầng đánh dấu "đây là sân" nằm
     * một nẻo.
     */
    _layoutStatic: function () {
        var W = this._W, H = this._H, L = this._L;

        // Nền: dải màu bằng DrawNode. Ảnh nền của bản gốc là một tấm TRẮNG ĐẶC
        // (nó tô màu bằng shader lúc chạy) nên chép về cũng vô dụng — xem ghi
        // chú trong tools/extract_blockblast_art.py. Màu thì lấy được: đo pixel
        // ảnh chụp bản gốc ra RGB(49,81,148), xem BBTheme.
        // Tông lấy theo SKIN đang chọn (bbSkinTheme), không đóng cứng: skin ở
        // game này đổi cả căn phòng chứ không chỉ đổi viên đá trên mặt khối —
        // xem BB_SKINS trong BlockBlastProfile.js.
        var th = bbSkinTheme();
        bbApplyTheme(th);
        if (!this._bg) {
            this._bg = new cc.DrawNode();
            this.addChild(this._bg, -20);
        }
        this._bg.clear();
        // Chuyển màu xuống đáy bằng 14 dải ngang. JSB không có gradient trên
        // DrawNode và cũng không có cc.LayerGradient đáng tin ở đây; 14 dải là
        // vừa đủ để mắt không thấy đường phân cách trên màn 800-900 px cao.
        //
        // Vẽ theo chiều cao THẬT của màn chứ không theo chiều cao đã trừ banner:
        // dải màu phải phủ kín màn. Banner đè lên phần trên của nó là chuyện của
        // banner, còn để hở một khoảng đen ở đó thì hỏng cả trang.
        bbDrawPageBg(this._bg, W, H, th);
        // Quầng tối sau lưng bàn cờ: mắt cần một cái mốc để biết đâu là sân.
        // Bản gốc cũng có đúng quầng này, tối hơn nền một nấc — nên tính bằng
        // cách kéo nền về phía đáy 55%, hợp với MỌI skin chứ không chỉ tông
        // xanh gốc.
        this._bg.drawSolidRect(cc.p(0, L.plateY - 30), cc.p(W, L.plateY + L.plate + 30),
            cc.color(Math.round(th.bg.r + (th.deep.r - th.bg.r) * 0.55),
                     Math.round(th.bg.g + (th.deep.g - th.bg.g) * 0.55),
                     Math.round(th.bg.b + (th.deep.b - th.bg.b) * 0.55)));

        // Tấm bàn cờ dựng lại chứ không chỉ dời chỗ: cỡ ô có thể đổi theo banner,
        // mà makePlate co giãn ảnh gốc ngay lúc tạo.
        if (this._plate) this._plate.removeFromParent();
        this._plate = BBAssets.makePlate(L.plate);
        this._plate.setAnchorPoint(cc.p(0, 0));
        this._plate.setPosition(L.plateX, L.plateY);
        this._plate.setColor(th.plate);
        this.addChild(this._plate, -10);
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
        this._L = bbLayout(this._W, this._H - this._bannerH);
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
        this._scoreLbl.setString('' + (this._shownInt || 0));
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
            var sp = BBAssets.makeCell(this._L.cell);
            sp.setVisible(false);
            // 110/255: đủ để đọc ra hình mảnh, đủ mờ để không nhầm với khối
            // đã đặt thật. cc.Sprite nên setOpacity chạy thật (xem đầu file).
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
            var sp = BBAssets.makeCell(this._L.cell);
            sp.setVisible(false);
            sp.setOpacity(215);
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

    _buildHUD: function () {
        var W = this._W, L = this._L;
        var hy = L.hudY;

        this._ui.clear();
        this._uiTxt.removeAllChildren();
        this._uiIco.removeAllChildren();
        this._hit = [];

        // Nút thoát góc trên trái, cùng chỗ với Brick Quest/Galaxy Wing.
        this._btn(8, hy + 14, 82, 34, BBTheme.panel, 'BACK', 15, 'back');

        // Ví coin góc trên phải. Vẽ bằng drawDot giống hệt sảnh của ba game kia
        // — không thêm file ảnh coin nào cho phần CDN này chỉ để vẽ một chấm.
        this._panel(this._ui, W - 128, hy + 14, 120, 34, BBTheme.panel, BBTheme.edge);
        this._ui.drawDot(cc.p(W - 110, hy + 31), 8, BBTheme.gold);
        this._coinLbl = this._label('0', W - 96, hy + 31, 17, BBTheme.goldSoft, 0);

        // Điểm to giữa dải.
        this._scoreLbl = this._label('0', W / 2, hy + 40, 34, BBTheme.text);

        // Kỷ lục + vương miện gốc. stopAllActions() vì helper make() có thể tự
        // gắn repeatForever(animate) cho ảnh nhiều khung — icon HUD phải đứng im.
        var crown = BBAssets.makeCrown(22);
        crown.setPosition(W / 2 - 46, hy + 13);
        crown.stopAllActions();
        this._uiIco.addChild(crown);
        this._bestLbl = this._label('BEST 0', W / 2 - 30, hy + 13, 14,
                                    BBTheme.textDim, 0);

        // Chuỗi: chỉ hiện khi đang có chuỗi, nên dựng sẵn và đổi chuỗi ký tự.
        this._streakLbl = this._label('', W / 2, L.plateY + L.plate + 16, 16,
                                      BBTheme.gold);

        this._buildBoosterRow();
        this._buildTraySlots();
    },

    /**
     * Hộp NỔI: bóng đổ + thân + vệt sáng mép trên + viền.
     *
     * Bốn nét chứ không phải một hình chữ nhật, và đó là cả lý do tồn tại của
     * hàm này. Trên nền xanh sáng của bản gốc, một hình chữ nhật phẳng cùng tông
     * thì chìm nghỉm — đúng cái anh gọi là "item chìm, khó nhìn". Bóng đổ tách
     * hộp khỏi nền, vệt sáng mép trên giả nguồn sáng từ trên xuống (cùng hướng
     * với ánh sáng vát của khối gốc), viền chốt lại đường bao.
     */
    _panel: function (dn, x, y, w, h, fill, edge) {
        dn.drawSolidRect(cc.p(x + 2, y - 3), cc.p(x + w + 2, y + h - 3),
                         BBCol.shadow);                              // bóng đổ
        dn.drawSolidRect(cc.p(x, y), cc.p(x + w, y + h), fill);      // thân
        dn.drawSolidRect(cc.p(x + 2, y + h - 4), cc.p(x + w - 2, y + h - 1),
                         BBCol.shine);                               // vệt sáng
        dn.drawPoly([cc.p(x, y), cc.p(x + w, y), cc.p(x + w, y + h), cc.p(x, y + h)],
                    BBCol.hollow, 2, edge);                          // viền
    },

    /**
     * Hàng ba booster.
     *
     * Vẽ lại cả hàng mỗi khi số lượng/ví đổi (mua, dùng, vào ván mới) — vài lần
     * một ván, không phải mỗi khung hình, nên dựng lại là rẻ và tránh được cả
     * một lớp trạng thái trung gian.
     *
     * Bố cục: icon to ở NỬA TRÊN, TÊN nút ở nửa dưới, số lượng/giá dán góc phải
     * trên như huy hiệu. Bản trước xếp icon và số nằm ngang cạnh nhau, không có
     * tên — nhìn ra ba ô xám giống hệt nhau, không ai đoán được cái búa để làm
     * gì. Có chữ HAMMER dưới cái búa thì khỏi phải đoán.
     */
    _buildBoosterRow: function () {
        var L = this._L, W = this._W;
        var n = BB_BOOSTERS.length;
        var gap = 10;
        var bw = Math.floor((W - 2 * BB_SIDE_PAD - gap * (n - 1)) / n);
        var by = L.boostY, bh = L.boostH;

        if (this._boostNode) this._boostNode.removeFromParent();
        this._hitBoost = [];        // bảng riêng, dựng lại từ đầu mỗi lần vẽ
        this._boostNode = new cc.Node();
        this.addChild(this._boostNode, 10);
        var dn = new cc.DrawNode();
        this._boostNode.addChild(dn, 0);

        for (var i = 0; i < n; i++) {
            var b = BB_BOOSTERS[i];
            var x = BB_SIDE_PAD + i * (bw + gap);
            var have = BBProfile.propCount(b.id);
            var armed = (this._state === 'hammer' && b.id === 'hammer');
            var afford = have > 0 || BBProfile.coins() >= b.cost;

            // THÂN NÚT PHẢI TỐI HƠN NỀN, và đây chính là chỗ anh kêu "item chìm".
            // Bản trước tô panelLit — mà panelLit = nền trang pha 20% trắng, tức
            // là chỉ sáng hơn nền một nấc rất mỏng. Ba cái nút cùng tông với nền
            // thì bóng đổ và viền chẳng cứu được gì. Tô bằng panel (nền trang kéo
            // về phía đen) thì nút bật hẳn ra như một con chip đặt trên bàn, và
            // icon trắng nằm trên nền tối cũng đọc rõ hơn hẳn.
            var fill = armed ? BBCol.armed
                             : (afford ? BBTheme.panel : BBTheme.panelOff);
            this._panel(dn, x, by, bw, bh, fill,
                        armed ? BBTheme.edgeHot : BBTheme.edge);

            var ico = BBAssets.makeIcon(b.ico, 30);
            ico.setPosition(x + bw / 2, by + bh - 20);
            ico.stopAllActions();
            ico.setColor(afford ? BBTheme.text : BBTheme.textOff);
            this._boostNode.addChild(ico, 1);

            var nm = new ccui.Text(b.name, BB_FONT, 12);
            nm.setAnchorPoint(cc.p(0.5, 0.5));
            nm.setPosition(x + bw / 2, by + 11);
            nm.setColor(afford ? BBTheme.text : BBTheme.textOff);
            this._boostNode.addChild(nm, 1);

            // Huy hiệu góc phải trên: "x2" nếu đang có sẵn, còn không thì giá.
            //
            // Huy hiệu SỐ LƯỢNG to hơn huy hiệu GIÁ (15 so với 13, hộp cao 19 so
            // với 15) và có viền riêng: "còn mấy cái" là thứ người chơi liếc giữa
            // ván để quyết định, còn giá thì chỉ đọc một lần lúc chưa có món nào.
            var t;
            if (have > 0) {
                dn.drawSolidRect(cc.p(x + bw - 32, by + bh - 21),
                                 cc.p(x + bw - 3, by + bh - 2), BBCol.badge);
                dn.drawPoly([cc.p(x + bw - 32, by + bh - 21), cc.p(x + bw - 3, by + bh - 21),
                             cc.p(x + bw - 3, by + bh - 2), cc.p(x + bw - 32, by + bh - 2)],
                            BBCol.hollow, 1.5, BBTheme.green);
                t = new ccui.Text('x' + have, BB_FONT, 15);
                t.setColor(BBTheme.green);
                t.setAnchorPoint(cc.p(0.5, 0.5));
                t.setPosition(x + bw - 17, by + bh - 11);
            } else {
                dn.drawDot(cc.p(x + bw - 34, by + bh - 9), 6,
                           afford ? BBTheme.gold : BBCol.goldOff);
                t = new ccui.Text('' + b.cost, BB_FONT, 13);
                t.setColor(afford ? BBTheme.goldSoft : BBTheme.textOff);
                t.setAnchorPoint(cc.p(0, 0.5));
                t.setPosition(x + bw - 26, by + bh - 9);
            }
            this._boostNode.addChild(t, 1);

            this._hitBoost.push({ x: x, y: by, w: bw, h: bh, act: 'boost:' + b.id });
        }
    },

    /** Ba ô khay — chỉ là khung, mảnh được gắn vào sau. */
    _buildTraySlots: function () {
        var L = this._L;
        if (this._slotNode) this._slotNode.removeFromParent();
        this._slotNode = new cc.DrawNode();
        this.addChild(this._slotNode, 0);
        for (var i = 0; i < BB_WAVE; i++) {
            var x = BB_SIDE_PAD + i * L.slotW;
            // Ô khay lõm XUỐNG, ngược với booster nổi LÊN: vệt tối nằm ở mép
            // trên. Cùng một nguồn sáng, hai vai trò ngược nhau — mắt đọc ra
            // "chỗ này để đặt đồ vào" mà không cần một chữ nào.
            this._slotNode.drawSolidRect(cc.p(x + 4, L.trayY),
                                         cc.p(x + L.slotW - 4, L.trayY + L.trayH),
                                         BBTheme.slot);
            this._slotNode.drawSolidRect(cc.p(x + 4, L.trayY + L.trayH - 3),
                                         cc.p(x + L.slotW - 4, L.trayY + L.trayH),
                                         BBCol.slotLip);
        }
    },

    _label: function (str, x, y, size, color, anchorX) {
        var t = new ccui.Text(str, BB_FONT, size);
        t.setAnchorPoint(cc.p(anchorX === undefined ? 0.5 : anchorX, 0.5));
        t.setPosition(x, y);
        if (color) t.setColor(color);
        this._uiTxt.addChild(t);
        return t;
    },

    _btn: function (x, y, w, h, color, label, size, act) {
        this._panel(this._ui, x, y, w, h, color, BBTheme.edge);
        this._label(label, x + w / 2, y + h / 2, size, BBTheme.text);
        this._hit.push({ x: x, y: y, w: w, h: h, act: act });
    },

    // ── một ván ─────────────────────────────────────────────────────

    /** `resume` = bản lưu ván dở, hoặc bỏ trống để bắt đầu ván mới. */
    _reset: function (resume) {
        CasualAds.runStarted();      // trả lại suất hồi sinh: mỗi ván một lần

        this._grid   = bbNewGrid();
        this._cellSp = new Array(BB_CELLS);
        this._gemSp  = new Array(BB_CELLS);
        this._blocks.removeAllChildren();
        this._fx.removeAllChildren();
        this._dragL.removeAllChildren();
        this._tray.removeAllChildren();
        this._hideGhost();

        this._rnd = bbRng(Date.now() & 0x7fffffff);
        this._gem = BBProfile.selectedGem();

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
        this._scoreLbl.setString('0');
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

        this._scoreLbl.setString('' + this._shownInt);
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

    /** Dựng lại ba mảnh trong khay. Gọi khi có đợt mới hoặc sau khi đổi mảnh. */
    _layoutTray: function () {
        var L = this._L;
        this._tray.removeAllChildren();
        this._trayNode = [null, null, null];

        for (var i = 0; i < BB_WAVE; i++) {
            if (this._used[i]) continue;
            var node = this._makePieceNode(this._wave[i], this._waveColor[i], L.trayCell);
            node.setPosition(BB_SIDE_PAD + (i + 0.5) * L.slotW, L.trayY + L.trayH / 2);
            this._tray.addChild(node);
            this._trayNode[i] = node;
        }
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
            var gem = BBAssets.makeSkinGem(this._gem, color, cell * 0.46);
            if (gem) {
                gem.setPosition((c - ox) * cell, (oy - r) * cell);
                gem.stopAllActions();
                node.addChild(gem);
            }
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
        if (this._state === 'over') { this._replayFromOverlay(); return true; }
        if (this._state === 'waitad') return true;   // popup quảng cáo đang giữ màn

        var act = this._hitTest(loc);
        if (act) { this._onButton(act); return true; }

        // Búa đã lên nòng: cú chạm tiếp theo vào một ô CÓ khối là đập ô đó.
        if (this._state === 'hammer') { this._swingHammer(loc); return true; }

        // Nhấc mảnh khỏi khay.
        var L = this._L;
        if (loc.y <= L.trayY + L.trayH + 12) {
            var slot = Math.floor((loc.x - BB_SIDE_PAD) / L.slotW);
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

    _showGhost: function (p, row, col, color) {
        var i, L = this._L;
        for (i = 0; i < this._ghostSp.length; i++) this._ghostSp[i].setVisible(false);
        if (!p) { this._hidePreview(); return; }

        // Bóng mờ mang MÀU CỦA MẢNH chứ không trắng nữa. Trắng thì trên nền
        // xanh sáng mới nó gần như tàng hình, và người chơi không nối được
        // "cái bóng này" với "mảnh đang cầm" khi ba mảnh nằm cạnh nhau.
        var rgb = bbBlockRGB(color);

        // Dải sắp nổ phải tính TRƯỚC khi đặt bóng mờ, vì nó quyết định ô nào
        // được phép có bóng mờ.
        //
        // Hai tầng này chồng nhau ở đúng những ô của chính mảnh đang cầm: ô
        // preview đậm 215 nằm dưới (z=2), bóng mờ 110 nằm trên (z=3). Cùng một
        // màu chồng hai lớp thì ra một sắc đậm hơn hẳn phần còn lại của hàng —
        // nhìn thành "hàng sáng đều, riêng chỗ mảnh thì lồi lên một mảng khác
        // màu", trong khi bản gốc (IMG_0146) cả dải là MỘT khối màu liền. Nên ô
        // nào đã nằm trong dải thì nhường hẳn cho tầng preview, bóng mờ bỏ qua.
        var band = this._showClearPreview(p, row, col, color);

        for (i = 0; i < p.c.length && i < this._ghostSp.length; i++) {
            var gr = row + p.c[i][0], gc = col + p.c[i][1];
            if (band && band[gr * BB_COLS + gc]) continue;
            var sp = this._ghostSp[i];
            sp.setPosition(this._cellX(gc), this._cellY(gr));
            sp.setScale(L.cell / BBAssets.nativeBlock());
            sp.setColor(rgb);
            sp.setVisible(true);
        }
    },

    /**
     * Báo trước hàng/cột SẼ nổ nếu thả tay ở đây (ảnh gốc IMG_0146).
     *
     * Phép TÍNH đã dời hẳn sang bbPreviewClears trong BlockBlastDefs.js, ở đây
     * chỉ còn phần VẼ. Tách ra vì Defs chạy được dưới node nên phần toán kiểm
     * thử được bằng script (tools/bb_preview_test.js) — trạng thái "đang cầm
     * mảnh, chưa thả tay" là thứ không chụp lại được từ ngoài, để phép tính lẫn
     * trong code vẽ là vĩnh viễn chỉ nghiệm thu được bằng mắt.
     *
     * Chỉ tính lại khi mảnh nhảy sang ô khác (_moveDrag đã chặn), nên vòng lặp
     * này chạy vài chục lần một cú kéo chứ không phải mỗi khung hình.
     *
     * Trả về bảng tra {chỉ số ô: 1} của dải sắp nổ, hoặc null khi không nổ gì —
     * _showGhost dùng nó để biết ô nào phải nhường chỗ cho tầng preview.
     */
    _showClearPreview: function (p, row, col, color) {
        var L = this._L, i, used = 0;

        var pc = bbPreviewClears(this._grid, p, row, col);
        if (!pc || pc.cells.length === 0) { this._hidePreview(); return null; }

        var rgb = bbBlockRGB(color);
        var band = {};
        for (i = 0; i < pc.cells.length && used < this._prevSp.length; i++) {
            var idx = pc.cells[i];
            band[idx] = 1;
            var sp = this._prevSp[used++];
            sp.setPosition(this._cellX(idx % BB_COLS), this._cellY(Math.floor(idx / BB_COLS)));
            sp.setScale(L.cell / BBAssets.nativeBlock());
            sp.setColor(rgb);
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

    _spawnBlock: function (row, col, color) {
        var idx = row * BB_COLS + col, L = this._L;
        var sp = BBAssets.makeBlock(color);
        sp.setPosition(this._cellX(col), this._cellY(row));
        // Nhớ MÃ màu trên chính sprite: lúc nổ, ô trong lưới đã bị xoá về 0 rồi
        // (bbApplyClears chạy trước _burst) nên không hỏi lại lưới được, mà
        // getColor() thì trả về màu TINT (trắng) chứ không phải màu vẽ trong
        // texture. Mảnh vụn cần màu thật để văng ra đúng sắc của khối vừa vỡ.
        sp.__bbColor = color;
        this._blocks.addChild(sp);
        this._cellSp[idx] = sp;

        // Nảy vào chỗ. 0,14 giây tổng — đủ để mắt bắt được "nó vừa đáp xuống",
        // đủ ngắn để nước đi sau không phải chờ. KHÔNG dùng fade: đây là
        // cc.Sprite nên fade chạy được, nhưng khối mờ dần vào thì trông như
        // đang tải ảnh chứ không như đang đặt xuống.
        var base = sp.getScale();
        sp.setScale(base * 0.62);
        sp.runAction(cc.sequence(cc.scaleTo(0.08, base * 1.1), cc.scaleTo(0.06, base)));

        var gem = BBAssets.makeSkinGem(this._gem, color, L.cell * 0.46);
        if (gem) {
            gem.setPosition(sp.x, sp.y);
            gem.stopAllActions();
            this._blocks.addChild(gem);
            this._gemSp[idx] = gem;
            var gb = gem.getScale();
            gem.setScale(gb * 0.4);
            gem.runAction(cc.sequence(cc.delayTime(0.05), cc.scaleTo(0.1, gb)));
        }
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
     * Nổ một ô.
     *
     * Bản gốc dùng Spine + Lottie cho hiệu ứng này; cả hai KHÔNG chạy trong
     * JSB ở đây, và chép về cũng vô ích. Nên hiệu ứng dựng bằng chính sprite
     * khối vừa nổ: phóng to 1,5 lần đồng thời mờ đi rồi tự xoá, cộng một chớp
     * trắng ngắn hơn ở dưới. Không đẹp bằng bản gốc, nhưng nó DÙNG ĐÚNG art
     * gốc, chạy được, và không kéo theo một thư viện nào.
     *
     * cc.FadeOut chạy trên cc.Sprite thật (khác hẳn DrawNode/ccui.Text), nên
     * đây là chỗ duy nhất trong file được phép mờ dần.
     */
    _burst: function (idx) {
        var sp = this._cellSp[idx];
        this._cellSp[idx] = null;
        var gem = this._gemSp[idx];
        this._gemSp[idx] = null;
        if (gem) gem.removeFromParent();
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
        flash.setPosition(sp.x, sp.y);
        flash.setColor(BBCol.white);
        flash.setOpacity(200);
        this._fx.addChild(flash);
        flash.runAction(cc.sequence(
            cc.spawn(cc.scaleTo(0.14, flash.getScale() * 1.25), cc.fadeOut(0.14)),
            cc.removeSelf()
        ));

        this._shards(sp.x, sp.y, bbBlockRGB(sp.__bbColor || 1));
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
        var sp = BBAssets.makeCombo(Math.min(this._W * 0.62, 300));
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

    /**
     * Chữ điểm bay lên.
     *
     * KHÔNG mờ dần: đây là ccui.Text, mà setOpacity trên ccui.Text không chạy
     * trên JSB. Nó bay lên rồi biến mất gọn. Đổi màu dần thì được về lý thuyết
     * nhưng phải tween tay trong update (JSB không có cc.ActionFloat) — không
     * đáng cho một chi tiết 0,5 giây.
     */
    _floatText: function (str, x, y, color) {
        var t = new ccui.Text(str, BB_FONT, 22);
        t.setAnchorPoint(cc.p(0.5, 0.5));
        t.setPosition(x, y);
        t.setColor(color || BBCol.white);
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
        this._buildBoosterRow();
        this._floatText('TAP A BLOCK', this._W / 2,
                        this._L.plateY + this._L.plate * 0.5, BBCol.warm);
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

    /**
     * Vẽ lại toàn bộ khối trên bàn từ mảng _grid.
     *
     * Chỉ dùng cho undo và hồi sinh — hai chỗ mà trạng thái nhảy cóc chứ không
     * biến đổi từng bước. Đường chơi bình thường KHÔNG được gọi hàm này: nó xoá
     * và dựng lại tới 64 sprite.
     */
    _redrawBoard: function () {
        this._blocks.removeAllChildren();
        this._cellSp = new Array(BB_CELLS);
        this._gemSp = new Array(BB_CELLS);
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
     * Tự gọi _showRevivePopup thay vì đi qua CasualAds.gameOver, theo đúng khuôn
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
            _showRevivePopup(this,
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
            if (this._over) this._over.setVisible(false);
            return;
        }
        if (!this._over) this._buildOverlay();
        this._over.setVisible(true);
        this._fillOverlay(isBest, earned, reason || BB_OVER_REASON);
    },

    /**
     * Khung bảng kết thúc.
     *
     * Mọi thứ trong hộp nằm trong TOẠ ĐỘ RIÊNG của _overBox, gốc ở giữa hộp:
     * nhờ vậy cú phóng to lúc hộp hiện ra nở đều từ tâm, mà không phải đặt lại
     * một toạ độ nào. Nền mờ đen thì ở ngoài hộp, không bị phóng theo.
     *
     * Tất cả nét vẽ nằm trong MỘT DrawNode vẽ đúng một lần ở đây. Bảng này chỉ
     * đổi chữ giữa các ván, nên không có lý do gì phải clear+vẽ lại — mà vẽ lại
     * DrawNode nhiều lần chính là đường dẫn tới SIGSEGV đã dính trước đây.
     *
     * Bố cục, tính từ đỉnh hộp xuống (T = khoảng cách tới đỉnh):
     *   dải tiêu đề GAME OVER      T 0..52
     *   dòng lý do (màu riêng)     T 78
     *   Score: <điểm>              T 126     ← dòng to nhất, tâm của bảng
     *   vương miện + kỷ lục        T 166
     *   gạch ngang                 T 190
     *   hai thẻ LINES / BEST COMBO T 204..268
     *   ô thưởng coin + icon xu    T 290..334
     *   dải "TAP TO PLAY AGAIN"    đáy hộp
     *
     * Nút chơi lại CAO HƠN ô coin (56 so với 44, chủ dự án chốt 05/09/2026): nó là
     * thứ duy nhất trong bảng bấm được, nên phải là mảng to nhất ở nửa dưới. Vì
     * vậy bh cũng nới thêm 20 — nút neo theo ĐÁY hộp (-hh + …) còn ô coin neo theo
     * ĐỈNH (hh - …), nên nới hộp đúng bằng phần nút mọc thêm thì khe 10 giữa hai
     * mảng giữ nguyên. Sửa một trong hai số mà quên số kia là nút ăn vào ô coin.
     */
    _buildOverlay: function () {
        var W = this._W, H = this._H;

        this._over = new cc.Node();
        this.addChild(this._over, 50);

        var dim = new cc.DrawNode();
        dim.drawSolidRect(cc.p(0, 0), cc.p(W, H), BBCol.dim);
        this._over.addChild(dim, 0);

        var bw = Math.min(W - 44, 400), bh = 416;
        var hw = bw / 2, hh = bh / 2;
        this._overBox = new cc.Node();
        this._overBox.setPosition(W / 2, H / 2);
        this._over.addChild(this._overBox, 1);

        var bd = new cc.DrawNode();
        this._overBox.addChild(bd, 0);

        // Thân hộp + bóng đổ + viền, cùng ngôn ngữ với _panel của HUD.
        bd.drawSolidRect(cc.p(-hw + 4, -hh - 6), cc.p(hw + 4, hh - 6),
                         BBCol.overShadow);
        bd.drawSolidRect(cc.p(-hw, -hh), cc.p(hw, hh), BBCol.overBody);

        // Dải tiêu đề: một mảng đậm hơn thân, gạch vàng chốt mép dưới. Đây là
        // thứ nói cho mắt biết "bảng này bắt đầu từ đây".
        bd.drawSolidRect(cc.p(-hw, hh - 52), cc.p(hw, hh), BBCol.overHead);
        bd.drawSolidRect(cc.p(-hw, hh - 55), cc.p(hw, hh - 52), BBCol.goldLine);

        // Gạch ngang chia phần "kết quả ván" với phần "thống kê".
        bd.drawSolidRect(cc.p(-hw + 26, hh - 191), cc.p(hw - 26, hh - 189),
                         BBCol.shine);

        // Hai thẻ thống kê, chia đôi bề ngang còn lại, chừa 14 ở giữa.
        var cw = Math.floor((bw - 52 - 14) / 2);
        var cTop = hh - 204, cBot = hh - 268;
        var cx1 = -hw + 26, cx2 = hw - 26 - cw;
        var i, cx;
        for (i = 0; i < 2; i++) {
            cx = i ? cx2 : cx1;
            bd.drawSolidRect(cc.p(cx, cBot), cc.p(cx + cw, cTop), BBCol.overCard);
            bd.drawSolidRect(cc.p(cx, cTop - 3), cc.p(cx + cw, cTop),
                             BBCol.shineSoft);
        }

        // Ô thưởng: nền vàng tối + viền vàng, để số coin không lẫn vào thống kê.
        var rTop = hh - 290, rBot = hh - 334;
        bd.drawSolidRect(cc.p(-hw + 26, rBot), cc.p(hw - 26, rTop), BBCol.overCoin);
        bd.drawPoly([cc.p(-hw + 26, rBot), cc.p(hw - 26, rBot),
                     cc.p(hw - 26, rTop), cc.p(-hw + 26, rTop)],
                    BBCol.hollow, 2, BBCol.goldEdge);

        // Dải mời chơi lại, nằm sát đáy như một cái nút. Cao 56 > 44 của ô coin,
        // xem ghi chú bố cục ở đầu hàm trước khi đổi con số này.
        var tTop = -hh + 72, tBot = -hh + 16;
        bd.drawSolidRect(cc.p(-hw + 26, tBot), cc.p(hw - 26, tTop), BBCol.overPlay);
        bd.drawPoly([cc.p(-hw + 26, tBot), cc.p(hw - 26, tBot),
                     cc.p(hw - 26, tTop), cc.p(-hw + 26, tTop)],
                    BBCol.hollow, 2, BBCol.edgeSoft);

        // Viền ngoài vẽ SAU CÙNG để nó nằm trên mọi mảng nền bên trong.
        bd.drawPoly([cc.p(-hw, -hh), cc.p(hw, -hh), cc.p(hw, hh), cc.p(-hw, hh)],
                    BBCol.hollow, 2, BBCol.overEdge);

        this._overText('GAME OVER', 24, BBTheme.text, 0, hh - 26);

        // Dòng lý do để MÀU CAM ĐỎ — cả bảng còn lại là trắng/xanh/vàng, nên
        // đây là dòng duy nhất mang màu nóng và mắt bắt được nó ngay.
        this._overWhy = this._overText('', 15, BBCol.hot, 0, hh - 78);

        // Hàng điểm gồm HAI nhãn rời: chữ "Score:" nhỏ và con số to. Một nhãn
        // duy nhất thì chữ và số bằng cỡ nhau, mất hết phân cấp — mà con số mới
        // là thứ người chơi tìm. Toạ độ x tính lại lúc điền số (bề rộng đổi).
        // Chữ "Score:" hạ thấp hơn tâm con số 4 đơn vị: chữ thường có phần thân
        // nằm dưới đường giữa của khung chữ, canh đúng tâm hai bên thì mắt đọc
        // ra là chữ bị đội lên cao hơn số.
        this._overScoreCap = this._overText('Score:', 18, BBTheme.textDim, 0, hh - 130, 0);
        this._overScore    = this._overText('0', 42, BBTheme.text, 0, hh - 126, 0);

        this._overCrown = BBAssets.makeCrown(18);
        this._overCrown.setPosition(0, hh - 166);
        this._overCrown.stopAllActions();
        this._overBox.addChild(this._overCrown, 1);
        this._overBest = this._overText('', 15, BBTheme.textDim, 0, hh - 166, 0);

        var caps = ['LINES', 'BEST COMBO'];
        this._overStat = [];
        for (i = 0; i < 2; i++) {
            cx = (i ? cx2 : cx1) + cw / 2;
            this._overText(caps[i], 12, BBTheme.textDim, cx, cTop - 17);
            this._overStat.push(this._overText('0', 26, BBTheme.text, cx, cTop - 44));
        }

        // Xu: ẢNH GỐC (res/BlockBlast/bb_coin.png, xem BBAssets.makeCoin) đặt
        // SAU con số, đúng thứ tự đọc "được bao nhiêu — thứ gì".
        this._overCoin = this._overText('+0', 26, BBTheme.gold, 0, (rTop + rBot) / 2, 0);
        this._overCoinIco = BBAssets.makeCoin(24);
        this._overCoinIco.setPosition(0, (rTop + rBot) / 2);
        this._overCoinIco.stopAllActions();
        this._overBox.addChild(this._overCoinIco, 1);

        // Chữ lên 18: nút cao 56 mà chữ vẫn 16 thì mảng vàng trông rỗng ruột.
        this._overText('TAP TO PLAY AGAIN', 18, BBTheme.goldSoft, 0, (tTop + tBot) / 2);
    },

    /** Nhãn trong hộp kết thúc. anchorX bỏ trống = canh giữa. */
    _overText: function (str, size, color, x, y, anchorX) {
        var t = new ccui.Text(str, BB_FONT, size);
        t.setAnchorPoint(cc.p(anchorX === undefined ? 0.5 : anchorX, 0.5));
        t.setPosition(x, y);
        if (color) t.setColor(color);
        t.__bbSize = size;          // cho _overW, xem ghi chú ở đó
        t.__bbStr  = str;
        this._overBox.addChild(t, 1);
        return t;
    },

    /** setString + nhớ lại chuỗi, để _overW còn đường ước lượng dự phòng. */
    _overSet: function (t, str) {
        t.setString(str);
        t.__bbStr = str;
    },

    /**
     * Bề ngang một nhãn. getContentSize() trên ccui.Text đúng ngay sau
     * setString, nhưng nếu font chưa nạp xong nó trả 0 — lúc đó ước lượng thô
     * còn hơn để cả hàng dồn cục về giữa. Cỡ chữ đọc từ __bbSize chứ không gọi
     * getFontSize(): hàm đó có mặt tuỳ bản cocos, mà đây là nhánh chữa cháy nên
     * nó phải là nhánh KHÔNG BAO GIỜ ném lỗi.
     */
    _overW: function (t) {
        var w = t.getContentSize().width;
        if (w > 0) return w;
        return (t.__bbStr || '').length * (t.__bbSize || 16) * 0.55;
    },

    /**
     * Điền số cho bảng kết thúc và canh lại các hàng ghép (chữ + số, icon + chữ).
     *
     * Canh tay ở đây chứ không dựng sẵn vì bề rộng phụ thuộc con số: "Score: 90"
     * và "Score: 128640" lệch nhau gần trăm đơn vị. Chạy MỘT LẦN mỗi ván thua,
     * không phải mỗi khung hình.
     */
    _fillOverlay: function (isBest, earned, reason) {
        var gap = 10, total, left;

        this._overSet(this._overWhy, reason);

        this._overSet(this._overScore, '' + this._score);
        total = this._overW(this._overScoreCap) + gap + this._overW(this._overScore);
        left = -total / 2;
        this._overScoreCap.setPositionX(left);
        this._overScore.setPositionX(left + this._overW(this._overScoreCap) + gap);

        // Chỉ ĐỔI MÀU CHỮ để phân biệt phá kỷ lục hay không, KHÔNG tô màu vương
        // miện: bb_crown.png vốn đã vàng, setColor lên đó là nhân hai màu và ra
        // vàng bùn — cùng cái bẫy đã dính với ô preview.
        this._overSet(this._overBest, isBest ? 'NEW BEST!' : ('Best  ' + this._best));
        this._overBest.setColor(isBest ? BBTheme.gold : BBTheme.textDim);
        total = 18 + 7 + this._overW(this._overBest);
        left = -total / 2;
        this._overCrown.setPositionX(left + 9);
        this._overBest.setPositionX(left + 25);

        this._overSet(this._overStat[0], '' + this._runLines);
        this._overSet(this._overStat[1], 'x' + this._runBestMulti);

        this._overSet(this._overCoin, '+' + earned);
        total = this._overW(this._overCoin) + 8 + 24;
        left = -total / 2;
        this._overCoin.setPositionX(left);
        this._overCoinIco.setPositionX(left + this._overW(this._overCoin) + 8 + 12);

        // Nở ra từ tâm. stopAllActions trước vì ván sau còn hiện lại bảng này.
        this._overBox.stopAllActions();
        this._overBox.setScale(0.86);
        this._overBox.runAction(cc.sequence(cc.scaleTo(0.09, 1.04),
                                            cc.scaleTo(0.07, 1)));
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

    _refreshHUD: function () {
        this._bestLbl.setString('BEST ' + Math.max(this._best, this._score));
        this._coinLbl.setString('' + BBProfile.coins());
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

        if (this._shown !== this._score) {
            var diff = this._score - this._shown;
            var step = (Math.abs(diff) * 6 + 1) * dt;
            if (step >= Math.abs(diff)) this._shown = this._score;
            else this._shown += (diff > 0 ? step : -step);
            var v = Math.round(this._shown);
            if (v !== this._shownInt) {
                this._shownInt = v;
                this._scoreLbl.setString('' + v);
            }
        }
    }
});
