/**
 * GalaxyWingMap.js
 * BẢN ĐỒ HÀNH TRÌNH: 200 màn nối nhau bằng một đường zigzag CUỘN ĐƯỢC, mỗi màn
 * một nút tròn có số, có ba ngôi sao chấm điểm, màn chưa mở thì xám và mang ổ khoá.
 *
 * Vì sao phải có màn này. Trước đây bấm PLAY là vào thẳng màn 1, người chơi
 * không hề biết game có mấy màn, đang ở đâu, còn bao xa nữa. Bản gốc (Galaxiga)
 * mở đúng một bản đồ như thế này trước mỗi ván — nó biến "chơi tiếp" thành
 * "đi tiếp trên một con đường nhìn thấy được", và ba ngôi sao cho người ta lý
 * do quay lại màn đã qua.
 *
 * VÌ SAO PHẢI CUỘN. Bản đầu nhét cả bảng màn vào đúng một màn hình: chia đều
 * khoảng cách rồi xếp. Cách đó chỉ sống được khi có tám màn. Từ lúc lên 200 màn
 * thì bước nhảy giữa hai nút còn ~3 đơn vị thiết kế — 200 cái vòng tròn rộng 62
 * chồng lên nhau thành một cục, không đọc ra nút nào. Nên bản đồ giờ là một
 * DẢI DÀI cuộn dọc bằng ngón tay, khoảng cách giữa hai nút cố định (GW_MAP_STEP),
 * và có thanh cuộn bên phải để biết mình đang ở đoạn nào của hành trình — đúng
 * cái thanh cuộn ngắn tí ở mép phải ảnh bản gốc.
 *
 * CHỈ DỰNG NÚT ĐANG NHÌN THẤY. 200 nút × (ảnh nút + số + 3 sao) cộng với các đốt
 * nét nối là ngót 1600 sprite, mà mỗi ảnh ở đây là một texture riêng nên đó cũng
 * là ngót 1600 draw call — máy yếu tụt khung hình ngay ở màn CHỌN MÀN, chỗ khó
 * ăn nói nhất. Nên toạ độ thì tính sẵn cả 200 (chỉ là số, rẻ), còn node thật chỉ
 * dựng cho quãng đang lọt vào khung nhìn; cuộn tới đâu dựng tới đó, đi qua rồi
 * thì gỡ. Xem _refreshWindow().
 *
 * Là cc.Layer phủ lên Sảnh, không phải scene riêng — giống GalaxyWingEquip:
 * mở/đóng chỉ là addChild/removeFromParent, không đổi scene, không lo xoay màn.
 * Sảnh truyền vào hai hàm:
 *   onPick(stage)  người chơi chọn một màn -> sảnh gọi scene.startGame(stage)
 *   onClose()      bấm back -> sảnh vẽ lại chính nó
 *
 * TOÀN BỘ ẢNH LÀ ĐỒ GỐC (bundle datapack của Galaxiga: icon_level_*, level_star*,
 * "level line", level_ring_par), không có nét nào vẽ tay. DrawNode chỉ còn dùng
 * cho tấm nền mờ, hai dải che trên/dưới và thanh cuộn — đều là hình chữ nhật đặc,
 * không phải hình vẽ.
 *
 * Chấm sao nằm ở GWProfile (starsOf/setStars/unlockedStage), file này chỉ ĐỌC.
 * Luật chấm nằm ở GameLayer._clearStage: qua màn 1 sao, không chết 2 sao, không
 * dính đòn nào 3 sao.
 */

// Độ lệch ngang của tám nút LIÊN TIẾP so với trục giữa, tính theo GW_MAP_AMP.
// Viết TAY chứ không sin(i): sin cho ra một đường lượn đều tăm tắp, nhìn ra
// đồ hoạ sinh bằng công thức. Bộ số dưới đây nhấp nhô không đều nên đọc ra một
// con đường.
//
// Tám số cho 200 màn thì phải lặp, mà lặp trần là hỏng: một khung nhìn chứa
// khoảng bảy tám nút, nên chu kỳ 8 nghĩa là màn hình nào cuộn tới cũng y hệt
// màn hình trước — cuộn mà không có cảm giác đang đi. Vì thế mỗi nút còn được
// xê dịch thêm một chút theo gwStageRand (xem _layoutNodes): vẫn tất định, vẫn
// giữ nhịp zigzag, nhưng không đoạn nào trùng đoạn nào.
var GW_MAP_X = [-0.86, 0.18, 0.95, 0.06, -0.95, -0.12, 0.82, 0.30];
var GW_MAP_AMP = 104;

// Khoảng cách dọc giữa hai nút, cố định. 96 là mức mà hai nút rộng 62 còn hở
// nhau một khoảng rõ ràng để nhét được đốt nối, mà một khung nhìn vẫn thấy
// khoảng bảy tám màn — đủ để thấy con đường chứ không phải nhìn qua ống hút.
var GW_MAP_STEP = 96;
var GW_MAP_Y0   = 150;      // chỗ đứng của nút màn 1 trong hệ toạ độ DẢI

// Bề ngang nút trên màn. Ảnh gốc 89 (nút thường) và 111 (nút boss); màn thiết
// kế rộng 500 mà máy thật 900, tức mọi thứ đã bị nhân 1.8 — để 62/78 là ảnh
// phóng khoảng 1.25 lần, mức mà mấy vòng kim loại bo tròn này không lộ nhoè.
var GW_MAP_NODE_W = 62;
var GW_MAP_BOSS_W = 78;

// Tâm VÒNG TRÒN không trùng tâm ẢNH: cả hai ảnh đều có một cái "chân đế" hình
// cánh nhô xuống dưới, nên vòng để đặt số nằm cao hơn giữa ảnh. Hai số này đo
// trên ảnh gốc (vòng thường tâm ở 0.615 chiều cao tính từ đáy, vòng boss 0.554).
var GW_MAP_RING_OFF = 0.115;   // nhân với chiều cao nút
var GW_MAP_BOSS_OFF = 0.054;

// Dải che trên (tiêu đề + ví sao) và dải che dưới (nút chơi nhanh). Nút cuộn
// chui xuống dưới hai dải này chứ không biến mất đột ngột giữa màn.
var GW_MAP_TOP_BAR = 70;
var GW_MAP_BOT_BAR = 118;

// Ngón tay xê dịch quá ngần này thì coi là CUỘN, không phải chạm chọn màn. Để
// thấp quá thì cuộn xong nhả tay là vào ván; để cao quá thì bấm nút mà máy im.
var GW_MAP_DRAG_SLOP = 11;

// Thanh cuộn: đường ray mảnh, nhưng VÙNG CHẠM rộng hơn nhiều. Vẽ dày bằng vùng
// chạm thì cái thanh biến thành một cột chắn ngang bản đồ; để vùng chạm bằng nét
// vẽ (5 đơn vị) thì không ngón tay nào bắt trúng. Hai số tách nhau.
var GW_MAP_BAR_X   = 15;    // cách mép phải
var GW_MAP_BAR_HIT = 40;    // bề ngang vùng chạm tính từ mép phải vào

var GalaxyWingMap = cc.Layer.extend({

    /**
     * @param {function(number)} onPick  gọi với số màn được chọn
     * @param {function} onClose         gọi khi bấm back
     */
    ctor: function (onPick, onClose) {
        this._super();
        var size = cc.winSize;
        this._W = size.width;
        this._H = size.height;
        this._onPick  = onPick  || function () {};
        this._onClose = onClose || function () {};
        // Popup/back dùng chung (Popups.js) đọc font này để khớp Galaxy Wing.
        this._uiFont = GW_FONT;

        this._nodes = [];        // {stage, x, y, r, holder, locked} — y là toạ độ DẢI
        this._segs  = [];        // node chứa các đốt nối, một phần tử cho mỗi khoảng
        this._backRect  = null;
        this._quickRect = null;
        this._busy = false;      // đã chọn màn rồi thì nuốt mọi chạm sau đó

        // Trạng thái cuộn. _scrollY là chỗ đứng của cả dải: 0 = đang ở màn 1.
        this._scrollY = 0;
        this._minY = 0;
        this._vel = 0;
        this._moved = 0;
        this._lastY = 0;
        this._lastT = 0;
        this._dragging = false;
        this._barDrag = false;   // ngón tay đang tóm con trượt thanh cuộn
        this._barThumb = null;
        this._winLo = 0;         // quãng nút đang dựng thật, [lo, hi] theo chỉ số
        this._winHi = -1;        // rỗng: hi < lo
        this._intro = true;      // lượt dựng đầu mới cho nút bung vào

        this._unlocked = GWProfile.unlockedStage();

        this._dim = new cc.DrawNode();
        this.addChild(this._dim, -40);

        // Dải cuộn: nét nối + nút nằm TRONG nó, cuộn = đổi y của một node này
        // thôi. Đặt lại toạ độ cho từng nút mỗi khung hình thì vừa tốn vừa dễ
        // để nút và đốt nối lệch nhau một khung.
        this._scrollNode = new cc.Node();
        this.addChild(this._scrollNode, 1);
        this._pathNode = new cc.Node();     // các đốt nét nối
        this._scrollNode.addChild(this._pathNode, 0);
        this._nodeNode = new cc.Node();     // nút màn
        this._scrollNode.addChild(this._nodeNode, 2);

        this._mask = new cc.DrawNode();     // hai dải che trên/dưới
        this.addChild(this._mask, 3);
        this._bar = new cc.DrawNode();      // thanh cuộn mép phải
        this.addChild(this._bar, 3);

        this._uiChrome = new cc.Node();     // back, pill, sao tổng, nút chơi nhanh
        this.addChild(this._uiChrome, 4);
        this._txtNode = new cc.Node();
        this.addChild(this._txtNode, 5);

        // Sảnh đã nạp cả hai bộ trước khi vẽ nút PLAY nên hai lời gọi này trả về
        // ngay. Vẫn gọi (cả hai đều idempotent) để bản đồ không phụ thuộc vào
        // việc ai mở nó — sau này có chỗ khác gọi tới thì vẫn chạy.
        var self = this;
        GWAssets.preload(function () {
            GWUi.preload(function () { self._build(); });
        });
        this._initTouch();
        this.scheduleUpdate();
        return true;
    },

    // ── dựng màn ────────────────────────────────────────────────────────
    _build: function () {
        var W = this._W, H = this._H;

        // Nền: dùng lại chính lớp nền cuộn của màn chơi, đặt đúng cảnh của màn
        // đang mở khoá. Người chơi thấy trước bầu trời sắp bay vào, và mình
        // không phải tải thêm tấm ảnh nào cho riêng bản đồ.
        //
        // Bọc try: bản đồ mà hỏng vì cái nền thì mất đường vào game, trong khi
        // thiếu nền chỉ là xấu — dưới đã có _dim màu đặc lót sẵn.
        try {
            this._bg = new GWBackground(W, H, this._unlocked);
            this.addChild(this._bg, -50);
        } catch (ex) { this._bg = null; }

        // Tấm mờ giữa nền và bản đồ: nền vũ trụ gốc khá sáng, để trần thì nút
        // xám và nét nối chìm vào tinh vân.
        this._dim.clear();
        this._dim.drawSolidRect(cc.p(0, 0), cc.p(W, H), cc.color(6, 10, 26, 150));

        // Hai dải che. Đặc hơn nền một bậc để tiêu đề và nút chơi nhanh không
        // phải tranh chỗ đọc với mấy cái nút đang trôi qua phía sau.
        this._mask.clear();
        this._mask.drawSolidRect(cc.p(0, 0), cc.p(W, GW_MAP_BOT_BAR), cc.color(6, 10, 26, 248));
        this._mask.drawSolidRect(cc.p(0, H - GW_MAP_TOP_BAR), cc.p(W, H), cc.color(6, 10, 26, 248));

        this._layoutNodes();
        this._buildHeader();

        // Mở ra là đứng ngay ở màn đang chơi dở, không bắt người ta cuộn đi tìm.
        // Đặt hơi thấp hơn giữa màn (0.42) để thấy được đoạn đường PHÍA TRƯỚC
        // nhiều hơn đoạn đã đi — cái đáng nhìn là chỗ sắp tới.
        this._scrollY = 1;                   // ép _setScroll thấy có thay đổi
        this._setScroll(H * 0.42 - this._nodeY(this._unlocked));
        this._refreshWindow(true);
        this._intro = false;
    },

    /** Toạ độ dọc của một màn trong hệ toạ độ DẢI (chưa cộng _scrollY). */
    _nodeY: function (stage) {
        return GW_MAP_Y0 + (stage - 1) * GW_MAP_STEP;
    },

    /**
     * Tính chỗ đứng của cả 200 nút. Màn 1 dưới cùng, màn cuối trên cùng — đi lên,
     * đúng chiều "leo" mà mọi bản đồ màn chơi đều dùng.
     *
     * Chỉ tính SỐ, không dựng node nào: đây là bảng để _refreshWindow tra xem
     * quãng nào đang lọt vào khung nhìn.
     */
    _layoutNodes: function () {
        var W = this._W, H = this._H;
        var n = GW_LAST_STAGE;

        this._nodes = [];
        this._segs  = [];
        for (var s = 1; s <= n; s++) {
            // Màn có boss KHỔNG LỒ mang nút đầu lâu, và bị kéo về gần trục giữa
            // (nhân 0.4): cột mốc thì đứng giữa đường, không nép vào lề.
            var isBoss = gwIsGiantStage(s);
            var w = isBoss ? GW_MAP_BOSS_W : GW_MAP_NODE_W;

            var off = GW_MAP_X[(s - 1) % GW_MAP_X.length] * 0.82
                    + (gwStageRand(s, 91) - 0.5) * 0.5;
            if (isBoss) off *= 0.4;

            // Kẹp vào trong màn: nút lệch nhất cộng thêm phần xê dịch có thể
            // chạm mép, mà nút dính mép thì ngón tay bấm không tới.
            var x = Math.max(58, Math.min(W - 58, W * 0.5 + off * GW_MAP_AMP));

            this._nodes.push({
                stage:  s,
                x:      x,
                y:      this._nodeY(s),
                w:      w,
                boss:   isBoss,
                locked: s > this._unlocked,
                // Bán kính vùng chạm nới hơn nửa bề ngang: ngón tay không bấm
                // trúng tâm bao giờ, và hai nút cạnh nhau đã cách nhau 96 đơn
                // vị nên nới cỡ này chưa chồng lấn.
                r:      w * 0.62,
                holder: null
            });
            this._segs.push(null);
        }

        // Cuộn hết cỡ thì nút cuối đứng dưới dải che trên một quãng, chứ không
        // dính vào nó.
        this._minY = (H - GW_MAP_TOP_BAR - 62) - this._nodeY(n);
        if (this._minY > 0) this._minY = 0;   // dải ngắn hơn màn hình: khỏi cuộn
    },

    /** Đặt vị trí cuộn, tự kẹp trong biên. Trả về true nếu có đổi thật. */
    _setScroll: function (y) {
        if (y > 0) y = 0;
        if (y < this._minY) y = this._minY;
        if (y === this._scrollY) return false;
        this._scrollY = y;
        this._scrollNode.setPositionY(y);
        this._drawBar();
        return true;
    },

    /**
     * Dựng/gỡ node theo khung nhìn.
     *
     * Nới hai đầu thêm một quãng đệm (PAD) chứ không cắt đúng mép màn hình: cắt
     * sát mép thì nút hiện ra ngay trước mắt người chơi như vừa được vẽ, còn có
     * đệm thì nó đã nằm sẵn ở đó từ trước lúc trôi vào.
     */
    _refreshWindow: function (force) {
        var PAD = 150;
        var lo = this._yToIndex(-this._scrollY - PAD);
        var hi = this._yToIndex(-this._scrollY + this._H + PAD);
        if (lo < 0) lo = 0;
        if (hi > this._nodes.length - 1) hi = this._nodes.length - 1;
        if (!force && lo === this._winLo && hi === this._winHi) return;

        // Gỡ những gì vừa rơi ra ngoài. Duyệt quãng CŨ chứ không duyệt cả 200:
        // cuộn là việc xảy ra mỗi khung hình, không được để nó tốn theo số màn.
        for (var i = this._winLo; i <= this._winHi; i++) {
            if (i >= lo && i <= hi) continue;
            this._dropNode(i);
            this._dropSeg(i);
        }
        for (var j = lo; j <= hi; j++) {
            if (!this._nodes[j].holder) this._buildNode(this._nodes[j], j - lo);
            if (!this._segs[j]) this._buildSeg(j);
        }
        this._winLo = lo;
        this._winHi = hi;
    },

    /** Chỉ số nút nằm ở toạ độ dải y (có thể ngoài biên, bên gọi tự kẹp). */
    _yToIndex: function (y) {
        return Math.floor((y - GW_MAP_Y0) / GW_MAP_STEP);
    },

    _dropNode: function (i) {
        var nd = this._nodes[i];
        if (!nd || !nd.holder) return;
        nd.holder.removeFromParent();
        nd.holder = null;
    },

    _dropSeg: function (i) {
        if (!this._segs[i]) return;
        this._segs[i].removeFromParent();
        this._segs[i] = null;
    },

    /**
     * Nét nối từ nút i sang nút i+1: RẢI NHIỀU ĐỐT ngắn chứ không kéo giãn một ảnh.
     *
     * Ảnh gốc "level line" chỉ là một đốt 30x30 — kéo dài nó ra 96 đơn vị là
     * bilinear bôi thành một vệt mờ. Rải đốt còn ra được đường chấm chấm đúng
     * kiểu bản đồ, và đoạn đã đi qua đổi sang đốt xanh lá ("level line 2").
     */
    _buildSeg: function (i) {
        var a = this._nodes[i], b = this._nodes[i + 1];
        if (!a || !b) return;

        var GAP = 17;        // khoảng cách tâm hai đốt
        var CLEAR = 34;      // chừa quanh mỗi nút, không để đốt chui vào vòng
        var dx = b.x - a.x, dy = b.y - a.y;
        var len = Math.sqrt(dx * dx + dy * dy);
        if (len < CLEAR * 2 + GAP) return;

        var holder = new cc.Node();
        this._pathNode.addChild(holder);
        this._segs[i] = holder;

        var ux = dx / len, uy = dy / len;
        // Đường đã đi qua = màn ĐẦU BÊN TRÊN đã mở khoá.
        var role = (b.stage <= this._unlocked) ? 'map_line_on' : 'map_line';
        var rot = Math.atan2(dx, dy) * 180 / Math.PI;
        for (var d = CLEAR; d <= len - CLEAR; d += GAP) {
            var sp;
            try { sp = GWAssets.make(role, { tw: 11 }); } catch (ex) { continue; }
            sp.setPosition(a.x + ux * d, a.y + uy * d);
            sp.setRotation(rot);
            sp.setOpacity(role === 'map_line_on' ? 235 : 150);
            holder.addChild(sp);
        }
    },

    /**
     * Một nút màn. Mọi thứ nhét trong một cc.Node bọc ngoài (holder) chứ không
     * addChild thẳng: hiệu ứng bung vào và cú rung lúc bấm nút khoá đều là
     * scaleTo/moveBy, mà scaleTo đặt tỉ lệ TUYỆT ĐỐI — chạy thẳng lên sprite do
     * GWAssets.make() dựng là xoá mất tỉ lệ co ảnh, nút phình về cỡ gốc.
     *
     * @param {number} ord thứ tự trong lượt dựng, chỉ dùng để rải nhịp bung vào
     */
    _buildNode: function (nd, ord) {
        var holder = new cc.Node();
        holder.setPosition(nd.x, nd.y);
        this._nodeNode.addChild(holder, nd.boss ? 2 : 1);
        nd.holder = holder;

        var role = nd.boss ? (nd.locked ? 'map_boss_lock' : 'map_boss')
                           : (nd.locked ? 'map_node_lock' : 'map_node');
        var sp;
        try { sp = GWAssets.make(role, { tw: nd.w }); } catch (ex) { sp = null; }
        if (!sp) return;
        holder.addChild(sp, 1);

        var sz = sp.getContentSize();
        var h = sz.height * sp.getScale();
        var ringY = h * (nd.boss ? GW_MAP_BOSS_OFF : GW_MAP_RING_OFF);

        if (nd.locked) {
            // Ổ khoá đặt vào giữa vòng thay cho con số. Nút xám không thôi vẫn
            // đọc được là khoá, nhưng có ổ khoá thì không phải đoán.
            try {
                var lk = GWAssets.make('map_lock', { tw: nd.w * 0.34 });
                lk.setPosition(0, ringY);
                holder.addChild(lk, 3);
            } catch (ex2) { /* thiếu ảnh thì thôi, nút xám vẫn nói đủ ý */ }
        } else {
            // Số màn nằm trong vòng. Nút boss KHÔNG đánh số: cái đầu lâu đã là
            // nhãn của nó, chèn thêm số vào giữa mặt là rối — số của nó vẫn suy
            // ra được từ hai nút liền kề.
            if (!nd.boss) {
                // Cỡ chữ co lại khi số dài ra: 0.42 lần bề ngang nút vừa vặn cho
                // "7", nhưng "148" ở cỡ đó thì tràn ra ngoài vòng.
                var digits = String(nd.stage).length;
                var fs = Math.round(nd.w * (digits >= 3 ? 0.30 : digits === 2 ? 0.37 : 0.42));
                var t = new ccui.Text(String(nd.stage), GW_FONT_TITLE, fs);
                t.setAnchorPoint(cc.p(0.5, 0.5));
                t.setPosition(0, ringY);
                t.setColor(cc.color(255, 240, 200));
                holder.addChild(t, 3);
            }
            this._buildStars(holder, nd, h);
        }

        // Vòng sáng nhấp nháy ở màn ĐANG mở dở — chỗ duy nhất trên bản đồ nói
        // "đi tiếp ở đây". Cho nó vòng riêng một holder để scaleTo không đụng
        // tỉ lệ ảnh (lý do như trên).
        if (nd.stage === this._unlocked) {
            try {
                var ringHolder = new cc.Node();
                ringHolder.setPosition(0, ringY);
                var ring = GWAssets.make('map_ring', { tw: nd.w * 1.32 });
                ringHolder.addChild(ring);
                holder.addChild(ringHolder, 0);
                ringHolder.runAction(cc.repeatForever(cc.sequence(
                    cc.scaleTo(0.75, 1.14), cc.scaleTo(0.75, 0.96))));
                ring.runAction(cc.repeatForever(cc.sequence(
                    cc.fadeTo(0.75, 120), cc.fadeTo(0.75, 255))));
            } catch (ex3) { /* thiếu ảnh vòng sáng: nút vẫn bấm được */ }

            // Và ĐẬU CON TÀU ngay trên nút đó. Vòng sáng một mình chưa đủ: nó
            // nằm SAU nút (z=0) nên chỉ ló ra một viền mảnh, mà cuộn nhanh qua
            // thì cái viền nhấp nháy đó lẫn với mấy vòng cam của nút thường.
            // Con tàu nổi lên trên, lù lù, và nói đúng một câu không cần chú
            // thích: mình đang đứng ở đây. Bản gốc cũng để tàu trên bản đồ.
            try {
                var me = GWAssets.make(GWAssets.shipRole(GWProfile.startTier()),
                                       { tw: nd.w * 0.62 });
                me.setPosition(0, h * 0.5 + nd.w * 0.52);
                holder.addChild(me, 5);
                // Bồng bềnh: quãng nhỏ (4 đơn vị) và chậm, đủ để mắt bắt được
                // chuyển động mà không thành cái nhún nhảy tranh sự chú ý với
                // vòng sáng đang đập ngay dưới.
                me.runAction(cc.repeatForever(cc.sequence(
                    cc.moveBy(0.9, cc.p(0, 4)).easing(cc.easeSineInOut()),
                    cc.moveBy(0.9, cc.p(0, -4)).easing(cc.easeSineInOut()))));
            } catch (ex4) { /* thiếu ảnh tàu: còn vòng sáng */ }
        }

        // Bung vào lần lượt từ dưới lên — mắt đi theo đúng chiều của con đường.
        // CHỈ ở lượt dựng đầu: nút dựng lúc đang cuộn mà cũng bung thì mỗi lần
        // vuốt là cả mép màn hình nảy lên, đọc ra như đồ hoạ lỗi.
        if (this._intro) {
            holder.setScale(0.01);
            holder.runAction(cc.sequence(
                cc.delayTime(0.03 * Math.max(0, ord || 0)),
                cc.scaleTo(0.16, 1.12),
                cc.scaleTo(0.08, 1.0)));
        }
    },

    /** Ba ngôi sao nằm vắt ngang mép trên nút. */
    _buildStars: function (holder, nd, nodeH) {
        var got = GWProfile.starsOf(nd.stage);
        var sw = Math.round(nd.w * 0.34);
        var gap = sw * 0.86;
        var y = nodeH * 0.5 + sw * 0.28;
        for (var i = 0; i < 3; i++) {
            var role = (i < got) ? 'map_star' : 'map_star_off';
            var sp;
            try { sp = GWAssets.make(role, { tw: sw }); } catch (ex) { continue; }
            // Ngôi sao giữa nhích lên một chút cho ra hình vòng cung, đúng kiểu
            // ba sao xếp trên đầu nút của thể loại này.
            sp.setPosition((i - 1) * gap, y + (i === 1 ? sw * 0.16 : 0));
            holder.addChild(sp, 4);
        }
    },

    /** Tiêu đề, nút back, ví sao tổng, nút chơi nhanh, dòng gợi ý. */
    _buildHeader: function () {
        var W = this._W, H = this._H;

        // Dựng trước _setScroll đầu tiên: _drawBar chỉ ĐẶT vị trí con trượt chứ
        // không tạo nó, nên thiếu dòng này là thanh cuộn có ray mà không có tàu.
        this._buildThumb();

        // Tiêu đề KHÔNG đặt giữa màn: hàng trên còn nút back bên trái và ví sao
        // bên phải, mà 'SELECT STAGE' cỡ 22 rộng ~200 đơn vị nên đặt ở W*0.5 là
        // đuôi chữ chui xuống dưới ngôi sao của ví (đã thấy trên máy). Căn giữa
        // KHOẢNG TRỐNG giữa hai thứ đó thay vì giữa màn.
        this._text('SELECT STAGE', W * 0.44, H - 44, 22,
                   cc.color(255, 220, 120), 0.5, GW_FONT_TITLE);

        // Ví SAO góc trên phải, cùng bố cục với ví coin ở sảnh/trang bị.
        var pill = GWUi.pill(124, 38);
        pill.setAnchorPoint(cc.p(0, 0));
        pill.setPosition(W - 134, H - 52);
        this._uiChrome.addChild(pill);
        try {
            var st = GWAssets.make('map_star', { tw: 24 });
            st.setPosition(W - 116, H - 33);
            this._uiChrome.addChild(st);
        } catch (ex) { /* thiếu ảnh sao: còn con số bên cạnh */ }
        this._text(GWProfile.totalStars() + '/' + (GW_LAST_STAGE * 3),
                   W - 100, H - 33, 17, cc.color(255, 230, 150), 0);

        // Nút back góc trên trái, khớp sảnh và màn trang bị.
        var bs = 44;
        var back = GWUi.back(bs);
        back.setPosition(30, H - 34);
        this._uiChrome.addChild(back);
        this._backRect = { x: 30 - bs / 2, y: H - 34 - bs / 2, w: bs, h: bs };

        // CHƠI NGAY. Với tám màn thì cuộn tới màn của mình là chuyện một cái
        // liếc; với 200 màn, người quay lại sau một tuần không nhớ mình đang ở
        // đâu và phải vuốt mò. Nút này là đường tắt vào đúng màn đang dở — bản
        // gốc cũng để đúng một nút như vậy ở đáy bản đồ.
        var qw = 244, qh = 46;
        var qx = W * 0.5, qy = 56;
        var qbtn = GWUi.btnGreen(qw, qh);
        qbtn.setPosition(qx, qy);
        this._uiChrome.addChild(qbtn);
        this._quickRect = { x: qx - qw / 2, y: qy - qh / 2, w: qw, h: qh };
        this._text('QUICK PLAY   STAGE ' + this._unlocked, qx, qy, 17,
                   cc.color(255, 255, 255), 0.5, GW_FONT_TITLE);

        // VỀ CHỖ ĐANG CHƠI. Thanh cuộn kéo được nghĩa là hai đầu dải giờ cách
        // nhau đúng một cú kéo — rất dễ vẩy tay quá đà sang màn 170 rồi không
        // biết đường mò về màn của mình. Nút này đưa dải về đúng chỗ _build đã
        // mở ra, nằm ngay chân thanh cuộn để mắt liên hệ được hai thứ với nhau.
        var lw = 40, lx = W - 30, ly = GW_MAP_BOT_BAR - 26;
        var lbtn = GWUi.btnBlue(lw, lw);
        lbtn.setPosition(lx, ly);
        this._uiChrome.addChild(lbtn);
        this._locateRect = { x: lx - lw / 2, y: ly - lw / 2, w: lw, h: lw };
        try {
            var lsp = GWAssets.make(GWAssets.shipRole(GWProfile.startTier()), { tw: 24 });
            lsp.setPosition(lx, ly);
            this._uiChrome.addChild(lsp, 2);
        } catch (exl) {
            this._text('NOW', lx, ly, 12, cc.color(255, 255, 255), 0.5, GW_FONT_TITLE);
        }

        this._hint = this._text('DRAG MAP OR SIDE BAR   TAP A STAGE', W * 0.5, 98, 12,
                                cc.color(150, 175, 215), 0.5);
    },

    /** Đưa dải về đúng chỗ đang chơi dở, có trượt chứ không nhảy cóc. */
    _locate: function () {
        var target = this._H * 0.42 - this._nodeY(this._unlocked);
        if (target > 0) target = 0;
        if (target < this._minY) target = this._minY;
        // Trượt bằng cách gán vận tốc rồi để update lo, chứ không cc.moveTo lên
        // _scrollNode: _setScroll còn phải kẹp biên, vẽ lại thanh cuộn và dựng
        // node theo khung nhìn — một action đi thẳng vào setPositionY sẽ bỏ qua
        // cả ba, và bản đồ trôi qua một vùng trống rỗng không có nút nào.
        this._scrollAnim = target;
        this._vel = 0;
        GalaxyWingSoundEngine.playHit();
    },

    /**
     * Hình học thanh cuộn. Gom vào một chỗ vì ba nơi cần đúng bộ số này (vẽ,
     * nhận chạm, kéo con trượt) và trước đây _drawBar tự tính lấy — thêm đường
     * kéo là lập tức có hai bản sao của cùng một phép tính, lệch nhau một pixel
     * là con trượt nhảy khỏi ngón tay.
     *
     * @return null nếu dải ngắn hơn màn hình (không có gì để cuộn)
     */
    _barGeom: function () {
        var H = this._H;
        var top = H - GW_MAP_TOP_BAR - 8, bot = GW_MAP_BOT_BAR + 8;
        var viewH = top - bot;
        var range = -this._minY;
        if (range <= 1 || viewH <= 20) return null;
        // Con trượt dài theo tỉ lệ khung nhìn trên tổng dải nên nó ngắn tí —
        // đúng như ảnh bản gốc, và chính cái ngắn đó mới nói được đường còn dài.
        // Sàn 44 vì dưới mức đó thì đầu ngón tay che kín con trượt.
        var th = Math.max(44, viewH * viewH / (viewH + range));
        return { top: top, bot: bot, viewH: viewH, range: range, th: th,
                 travel: viewH - th };
    },

    /**
     * Thanh cuộn mép phải, KÉO ĐƯỢC.
     *
     * Bản trước chỉ vẽ để nhìn. Với 200 màn thì "nhìn" là không đủ: từ màn 1 sang
     * màn 180 bằng cách vuốt là ngót ba chục cú vuốt. Bản gốc để hẳn một con
     * trượt hình phi thuyền chạy trên ray và cho tóm nó kéo, nên ở đây cũng vậy —
     * ray vẫn là DrawNode (hình chữ nhật đặc), còn con trượt là sprite phi thuyền
     * nằm ở _uiChrome vì DrawNode không đặt được ảnh vào.
     */
    _drawBar: function () {
        var W = this._W;
        this._bar.clear();
        var g = this._barGeom();
        if (!g) {
            if (this._barThumb) this._barThumb.setVisible(false);
            return;
        }

        var x = W - GW_MAP_BAR_X, hw = 3;
        this._bar.drawSolidRect(cc.p(x - hw, g.bot), cc.p(x + hw, g.top),
                                cc.color(255, 255, 255, 40));

        var frac = -this._scrollY / g.range;        // 0 = màn 1, 1 = màn cuối
        var y0 = g.bot + frac * g.travel;
        this._bar.drawSolidRect(cc.p(x - hw, y0), cc.p(x + hw, y0 + g.th),
                                cc.color(150, 210, 255, 190));

        if (this._barThumb) {
            this._barThumb.setVisible(true);
            this._barThumb.setPosition(x, y0 + g.th * 0.5);
        }
    },

    /** Sprite phi thuyền cưỡi trên thanh cuộn — chính là con trượt. */
    _buildThumb: function () {
        try {
            this._barThumb = GWAssets.make(GWAssets.shipRole(GWProfile.startTier()), { tw: 26 });
        } catch (ex) {
            // Thiếu ảnh tàu thì thôi: cái thanh xanh vẫn chạy, vẫn kéo được.
            this._barThumb = null;
            return;
        }
        this._uiChrome.addChild(this._barThumb, 2);
    },

    /**
     * Kéo con trượt: đưa TÂM con trượt tới ngón tay rồi suy ngược ra chỗ cuộn.
     * Bám tâm chứ không cộng dồn độ lệch: bám tâm thì chạm đâu nhảy đó (bấm giữa
     * ray là đi thẳng tới đoạn đó, khỏi phải tóm đúng con trượt bé tí).
     */
    _dragBarTo: function (screenY) {
        var g = this._barGeom();
        if (!g) return;
        var frac = g.travel <= 0 ? 0
                 : (screenY - (g.bot + g.th * 0.5)) / g.travel;
        frac = Math.max(0, Math.min(1, frac));
        this._setScroll(-frac * g.range);
        this._refreshWindow(false);
    },

    _text: function (str, x, y, size, color, anchorX, font) {
        var t = new ccui.Text(str, font || GW_FONT, size);
        t.setAnchorPoint(cc.p(anchorX === undefined ? 0.5 : anchorX, 0.5));
        t.setPosition(x, y);
        if (color) t.setColor(color);
        this._txtNode.addChild(t);
        return t;
    },

    // ── nền cuộn + quán tính ────────────────────────────────────────────
    update: function (dt) {
        if (this._bg) this._bg.update(dt);
        if (this._dragging || this._busy) return;

        // Đang bay về chỗ đang chơi (nút VỀ CHỖ): đuổi theo đích theo cấp số
        // nhân — nhanh lúc đầu, chậm dần lúc tới, không cần biết quãng đường
        // dài bao nhiêu nên đi từ màn 1 sang màn 200 hay sang màn 3 đều mượt.
        if (this._scrollAnim !== undefined && this._scrollAnim !== null) {
            var d = this._scrollAnim - this._scrollY;
            if (Math.abs(d) < 1.5) {
                this._setScroll(this._scrollAnim);
                this._scrollAnim = null;
            } else {
                this._setScroll(this._scrollY + d * (1 - Math.pow(0.0025, dt)));
            }
            this._refreshWindow(false);
            return;
        }

        // Trượt tiếp theo đà rồi tắt dần. Không có đoạn này thì nhả tay là dải
        // đứng khựng — với một danh sách dài 200 mục, vuốt mà không có đà nghĩa
        // là phải vuốt hai chục lần mới đi hết.
        if (Math.abs(this._vel) < 8) { this._vel = 0; return; }
        var before = this._scrollY;
        this._setScroll(this._scrollY + this._vel * dt);
        if (this._scrollY === before) this._vel = 0;    // chạm biên thì dừng hẳn
        else this._vel *= Math.pow(0.05, dt);
        this._refreshWindow(false);
    },

    // ── chạm ────────────────────────────────────────────────────────────
    _initTouch: function () {
        var self = this;
        this._listener = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (touch, event) {
                // Chặn cứng chứ không trông vào swallowTouches: _close() gỡ
                // chính listener này ngay giữa lúc nó đang chạy, mà cocos chỉ
                // nuốt chạm khi listener còn _isRegistered — không có dòng này
                // thì bấm back là đóng bản đồ VÀ bấm xuyên trúng nút back của
                // Sảnh nằm dưới, bật luôn popup EXIT GAME (đã dính ở màn trang bị).
                if (event && event.stopPropagation) event.stopPropagation();
                if (self._busy) return true;
                var loc = touch.getLocation();
                self._dragging = true;
                self._vel = 0;
                self._moved = 0;
                self._lastY = loc.y;
                self._lastT = Date.now();
                // Chạm vào dải mép phải là ĐANG KÉO THANH CUỘN, không phải kéo
                // bản đồ. Hai đường phải tách hẳn vì chúng đi NGƯỢC chiều nhau:
                // vuốt bản đồ lên là đi tới màn cao hơn, còn kéo con trượt lên
                // cũng là màn cao hơn — dùng chung một đường thì một trong hai
                // phải đảo dấu, và chỗ đảo dấu đó là chỗ sẽ sai.
                self._barDrag = loc.x >= self._W - GW_MAP_BAR_HIT &&
                                loc.y > GW_MAP_BOT_BAR &&
                                loc.y < self._H - GW_MAP_TOP_BAR &&
                                !!self._barGeom();
                if (self._barDrag) self._dragBarTo(loc.y);
                return true;
            },
            onTouchMoved: function (touch) {
                if (self._busy) return;
                var loc = touch.getLocation();
                if (self._barDrag) {
                    self._moved += Math.abs(loc.y - self._lastY);
                    self._lastY = loc.y;
                    self._dragBarTo(loc.y);
                    return;
                }
                var now = Date.now();
                var dy = loc.y - self._lastY;
                var dt = Math.max(0.008, (now - self._lastT) / 1000);
                self._lastY = loc.y;
                self._lastT = now;
                self._moved += Math.abs(dy);

                self._setScroll(self._scrollY + dy);
                // Làm mượt vận tốc: lấy thẳng dy/dt của khung cuối thì chỉ cần
                // ngón tay khựng đúng lúc nhả là đà biến mất, dù cả cú vuốt
                // trước đó rất nhanh.
                var inst = Math.max(-3000, Math.min(3000, dy / dt));
                self._vel = self._vel * 0.3 + inst * 0.7;
                self._refreshWindow(false);
            },
            onTouchEnded: function (touch) {
                self._dragging = false;
                if (self._busy) return;
                // Kéo thanh cuộn xong thì DỪNG HẲN, không trả đà: con trượt là
                // thứ bám ngón tay, nhả ra mà nó còn trôi tiếp thì đoạn mình vừa
                // canh cho đúng lại trượt mất.
                if (self._barDrag) { self._barDrag = false; self._vel = 0; return; }
                // Vuốt thì thôi, không tính là chọn màn. Ngưỡng đặt trên TỔNG
                // quãng đi chứ không phải khoảng cách đầu-cuối: vuốt lên rồi
                // xuống về đúng chỗ cũ vẫn là vuốt, không phải chạm.
                if (self._moved >= GW_MAP_DRAG_SLOP) return;
                self._vel = 0;
                self._tapAt(touch.getLocation());
            },
            onTouchCancelled: function () {
                self._dragging = false;
                self._barDrag = false;
            }
        });
        cc.eventManager.addListener(this._listener, this);

        this._keyListener = cc.EventListener.create({
            event: cc.EventListener.KEYBOARD,
            onKeyReleased: function (code, ev) {
                if (code === cc.KEY.back || code === cc.KEY.backspace || code === cc.KEY.escape) {
                    self._close();
                    if (ev && ev.stopPropagation) ev.stopPropagation();
                }
            }
        });
        cc.eventManager.addListener(this._keyListener, this);
    },

    /** Chạm gọn (không phải vuốt) tại một điểm trên MÀN HÌNH. */
    _tapAt: function (loc) {
        var bk = this._backRect;
        if (bk && loc.x >= bk.x && loc.x <= bk.x + bk.w &&
            loc.y >= bk.y && loc.y <= bk.y + bk.h) {
            this._close();
            return;
        }

        var qk = this._quickRect;
        if (qk && loc.x >= qk.x && loc.x <= qk.x + qk.w &&
            loc.y >= qk.y && loc.y <= qk.y + qk.h) {
            this._tapNode(this._nodes[this._unlocked - 1]);
            return;
        }

        var lc = this._locateRect;
        if (lc && loc.x >= lc.x && loc.x <= lc.x + lc.w &&
            loc.y >= lc.y && loc.y <= lc.y + lc.h) {
            this._locate();
            return;
        }

        // Chạm rơi vào một trong hai dải che thì dừng ở đây: nút đang trôi phía
        // sau chúng vẫn còn trong danh sách, không chặn là bấm trúng một màn mà
        // mình không nhìn thấy.
        if (loc.y <= GW_MAP_BOT_BAR || loc.y >= this._H - GW_MAP_TOP_BAR) return;

        // Chỉ dò trong quãng đang dựng: nút ngoài khung nhìn thì cũng ngoài tầm
        // ngón tay, mà dò cả 200 mỗi lần chạm là vô ích.
        for (var i = this._winLo; i <= this._winHi; i++) {
            var nd = this._nodes[i];
            if (!nd) continue;
            var dx = loc.x - nd.x, dy = loc.y - (nd.y + this._scrollY);
            if (dx * dx + dy * dy <= nd.r * nd.r) {
                this._tapNode(nd);
                return;
            }
        }
    },

    _tapNode: function (nd) {
        if (!nd) return;
        if (nd.locked) {
            // Rung ngang một nhịp + đổi dòng gợi ý thành lý do. Không bật popup:
            // chạm nhầm nút khoá là chuyện xảy ra liên tục, mỗi lần một hộp thoại
            // phải bấm OK thì phiền hơn cái lỗi.
            if (nd.holder) {
                nd.holder.stopAllActions();
                nd.holder.setPosition(nd.x, nd.y);
                nd.holder.runAction(cc.sequence(
                    cc.moveBy(0.05, cc.p(7, 0)),  cc.moveBy(0.05, cc.p(-14, 0)),
                    cc.moveBy(0.05, cc.p(12, 0)), cc.moveBy(0.05, cc.p(-5, 0))));
            }
            if (this._hint) {
                this._hint.setString('CLEAR STAGE ' + this._unlocked + ' TO UNLOCK');
                this._hint.setColor(cc.color(235, 130, 130));
            }
            GalaxyWingSoundEngine.playHit();
            return;
        }

        this._busy = true;
        GalaxyWingSoundEngine.playFormIn();
        Analytics.logEvent('gw_map_pick_' + nd.stage, 'count');

        // Nhấn nút xuống rồi bung ra, xong mới vào ván: nửa giây đó là cái phản
        // hồi duy nhất báo "đã nhận lệnh" — bỏ đi thì màn hình đổi đột ngột,
        // người chơi không chắc mình vừa bấm trúng nút nào.
        var self = this;
        var stage = nd.stage;
        var go = function () {
            if (self._listener) { cc.eventManager.removeListener(self._listener); self._listener = null; }
            if (self._keyListener) { cc.eventManager.removeListener(self._keyListener); self._keyListener = null; }
            self.unscheduleUpdate();
            self._onPick(stage);
        };
        // Nút có thể chưa dựng (bấm QUICK PLAY lúc màn đó đang ngoài khung
        // nhìn) — không có gì để nhấn thì đi thẳng.
        if (nd.holder) {
            nd.holder.runAction(cc.sequence(
                cc.scaleTo(0.07, 0.88), cc.scaleTo(0.10, 1.16),
                cc.callFunc(go)));
        } else {
            go();
        }
    },

    _close: function () {
        if (this._closing) return;
        this._closing = true;
        if (this._listener) { cc.eventManager.removeListener(this._listener); this._listener = null; }
        if (this._keyListener) { cc.eventManager.removeListener(this._keyListener); this._keyListener = null; }
        this.unscheduleUpdate();
        this.removeFromParent();
        this._onClose();
    }
});
