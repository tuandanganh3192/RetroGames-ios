/**
 * Stack Tower — StackGameLayer.js
 *
 * Một khối bay qua lại phía trên tháp. Chạm màn để thả. Phần chồng lên tháp ở
 * lại, phần thừa rơi xuống vực, và khối sau chỉ rộng bằng phần vừa giữ được.
 * Thả lệch quá bề rộng còn lại là hết ván.
 *
 * Toàn bộ con số luật (bề rộng 3.0, dày 0.5, biên độ bay 4.0, ngưỡng khít
 * 0.15, nhịp nhanh dần 0.05 mỗi 5 khối) đọc từ nhị phân bản gốc — xem
 * StackDefs.js, chỗ nào tự đặt đều có ghi.
 *
 * SÁU điều đáng ghi lại:
 *
 * 1. Màn chơi DỌC 500 x (667..1111), FIXED_WIDTH. Bề ngang ghim cứng 500,
 *    chiều cao đổi theo máy. Đừng ai viết số 800 vào file này. STK_ISO_X nay
 *    là 75, suy ra từ yêu cầu "tháp chiếm 90% bề ngang màn" chứ không phải từ
 *    yêu cầu cũ "khối đang bay không bao giờ ra khỏi khung" — hai điều đó
 *    không thể cùng đúng, xem phần dẫn giải ở StackDefs.js. Hệ quả: khối đang
 *    bay CÓ trượt ra ngoài mép màn ở hai đầu đường bay, đúng như bản gốc.
 *
 * 2. KHỐI VẼ BẰNG DrawNode, KHÔNG PHẢI ẢNH. Bản gốc là Unity 3D, khối là mesh
 *    hộp tô material; trong bundle không tồn tại một sprite khối nào (đã lục
 *    hết 7.172 Sprite / 2.925 Texture2D). Nên ở đây khối là ba đa giác đẳng cự
 *    — nhưng MÀU thì lấy nguyên bảng gốc (STK_PALETTES), tức phần "art" thật
 *    sự của game này vẫn là hàng gốc. Đây là sai khác được khai báo.
 *
 * 3. drawPoly chứ KHÔNG drawSolidPoly. drawSolidPoly ném lỗi im lặng trong bản
 *    release của JSB — đúng lỗi đã làm Two Cars mất xe. drawPoly có tham số
 *    fillColor và chạy được cả hai phía.
 *
 * 4. KHÔNG CÓ DrawNode NÀO BỊ VẼ LẠI MỖI KHUNG. Tháp tĩnh nằm trong _towerDn và
 *    chỉ vẽ thêm lúc đặt khối; khối đang bay và từng mảnh đang rơi mỗi cái một
 *    DrawNode riêng, vẽ đúng một lần rồi chỉ setPosition. Phép chiếu đẳng cự
 *    tuyến tính theo (cx, cz) nên đổi chỗ khối là TỊNH TIẾN thuần — xem
 *    _makeLive. Bản trước gom hết vào một _liveDn rồi clear/redraw mỗi khung, và
 *    đó chính là "viên gạch nhấp nháy bóng ảnh": mỗi lần clear là một lần JSB
 *    cấp lại buffer đỉnh, có khung bắt được buffer rỗng, có khung bắt được
 *    buffer của khung trước.
 *
 * 5. _world dịch chuyển chứ KHÔNG scale. cc.Node scale quanh gốc của chính nó,
 *    scale một node chứa toạ độ tuyệt đối là cả tháp trượt đi chỗ khác.
 *
 * 6. update() bọc try/catch. Một ngoại lệ trong vòng lặp vẽ của JSB không in
 *    ra đâu cả, nó chỉ làm màn hình đứng hình — và đứng hình thì không có cách
 *    nào chẩn đoán từ xa.
 */

/**
 * Tắt node vừa chạy xong một chuỗi action. DÙNG CHUNG cho cả pool sóng sáng.
 *
 * cc.callFunc truyền chính node đang chạy action vào tham số đầu, nên một hàm ở
 * tầng file là đủ cho mọi nét — không cần dựng closure mới cho từng nét, mà một
 * ván khít 50 lần là 600 nét.
 */
function _stkHideNode(sender) {
    if (sender) sender.setVisible(false);
}

var StackGameLayer = cc.Layer.extend({

    /**
     * `scene` là StackGameScene đang treo lớp này. Giữ lại để lúc thoát ván còn
     * đổi lớp con NGAY TRONG scene ấy (xem _quitToLobby) thay vì runScene một
     * scene mới — runScene là một cú chuyển cảnh thật, có chớp đen và có tải
     * lại, đúng thứ #248 bảo phải bỏ. Bỏ trống vẫn chạy được (nhánh dự phòng).
     */
    ctor: function (scene) {
        this._super();
        this._scene = scene || null;
        this.init();
        return true;
    },

    init: function () {
        this._super();
        var size = cc.winSize;
        this._W = size.width;
        this._H = size.height;
        this._uiFont = STK_FONT;   // back + popup hồi sinh dùng chung (Popups.js)

        // Chiều cao dải banner đang ăn ở MÉP TRÊN, đơn vị thiết kế. Đặt ở đây chứ
        // không đợi tin báo về: _initHUD chạy trước cú gọi đầu tiên của
        // CasualAds.attachBanner, mà nó đã cần con số này để đặt HUD.
        this._bannerH = 0;

        // Việc đang chờ chạy sau khi quảng cáo đóng, và số khung còn phải chờ.
        // Xem _afterAd và nhánh đầu của update.
        this._adPend = null;
        this._adWait = 0;

        // Tung độ màn của MẶT TRÊN khối trên cùng. Tháp mọc lên nhưng camera
        // giữ đỉnh đứng yên, nên con số này là mốc duy nhất của cả bố cục:
        // phía trên nó là khối đang bay + HUD, phía dưới là tháp chạy xuống
        // đáy màn.
        //
        // Lấy qua stkTopY chứ không gõ 0,44 tại chỗ: SẢNH vẽ khối nền ở đúng
        // tung độ này để chạm vào là vào ván mà khối không xê dịch một pixel.
        // Hai chỗ gõ tay hai lần là sớm muộn cũng lệch nhau.
        //
        // Sau khi phóng khối to lên (STK_LEVEL_H 22 -> 50, xem StackDefs), chỗ
        // này còn 293 px tháp trên máy 4:3 (H=667) tức 5,9 tầng nhìn thấy, và
        // 489 px tức 9,8 tầng trên máy 20:9 (H=1111) — không còn là "13 tầng"
        // như chú thích cũ ghi.
        this._topY = stkTopY(this._H);

        // Nền là DẢI DỌC hai màu, không phải một màu phẳng — xem
         // STKAssets.makeGradient và stkBGPair. Màu thật đặt trong _reset.
        this._bg = STKAssets.makeGradient(this._W, this._H,
                                          cc.color(59, 134, 134), cc.color(168, 219, 168));
        this.addChild(this._bg, -30);

        // MÀN SAO giữa nền và tháp (z -25: trên dải nền -30, dưới thế giới 0).
        // Gắn vào `this` chứ KHÔNG vào `this._world` — _world bị camera kéo
        // xuống theo chiều cao tháp, sao mà nằm trong đó thì xếp cao lên là
        // trôi tuột khỏi màn. Bầu trời phải đứng yên so với màn hình.
        // Số đốm để makeStarField tự quyết (#307), sảnh cũng gọi y hệt.
        this._stars = STKAssets.makeStarField(this._W, this._H);
        this.addChild(this._stars, -25);

        // Node cuộn theo camera. Mọi thứ thuộc "thế giới" nằm trong đây.
        this._world = new cc.Node();
        this.addChild(this._world, 0);

        // SÓNG SÁNG NẰM GIỮA THÁP VÀ KHỐI VỪA ĐẶT (#311).
        //
        // Bản #275 để sóng ở z -1, DƯỚI cả tháp, với lý do "sóng chui ra từ gầm
        // viên gạch". Lý do ấy đúng, nhưng đặt ở -1 thì cả tháp che, mà tháp
        // chạy xuống hết đáy màn — nên nửa TRƯỚC của vòng sóng không bao giờ
        // hiện ra, chỉ hai mẩu ở góc trái/phải lọt ra ngoài bóng tháp. Người
        // chơi thấy vài vệt trắng rời rạc trôi ở lưng chừng trời, không dính vào
        // viên gạch nào — đó chính là cái "lệch" của #311.
        //
        // Đúng hình học phải là: vòng sóng nằm trên MẶT PHẲNG ĐÁY viên gạch vừa
        // đặt (chỗ nó chạm viên dưới). Mặt phẳng ấy CAO HƠN toàn bộ thân tháp
        // bên dưới, nên nửa trước của vòng (phần có (x+z) nhỏ hơn, tức gần mắt
        // hơn) phải VẼ ĐÈ lên tháp; chỉ nửa sau (xa mắt hơn) mới bị chính viên
        // gạch vừa đặt che. Muốn dựng đúng thứ tự ấy mà tháp lại là MỘT DrawNode
        // duy nhất vẽ dồn, thì chèn một tầng riêng nằm trên tháp:
        //
        //      _towerDn (z 0)  <  _fxSeam (z 0, nạp sau)  <  _liveRoot (z 1)
        //
        // và trong _fxSeam, vẽ lại đúng viên gạch vừa đặt ĐÈ LÊN vòng sóng (xem
        // _wave: `cover`). Bản sao ấy trùng khít bản trong _towerDn nên không
        // thấy gì khác, nhưng nó che nửa sau của vòng — giữ nguyên cảm giác
        // "sóng chui ra từ gầm gạch" của #275 mà không mất nửa trước.
        //
        // Cùng z 0 với _towerDn nhưng nạp sau nên vẽ sau; vẫn dưới _liveRoot
        // (z 1) để khối đang bay không bị vệt sóng vắt ngang.
        this._fxUnder = new cc.Node();
        this._world.addChild(this._fxUnder, -1);
        this._towerDn = new cc.DrawNode();   // tháp đã đặt, vẽ thêm dần
        this._world.addChild(this._towerDn, 0);
        this._fxSeam = new cc.Node();        // sóng khít + bản sao gạch che
        this._world.addChild(this._fxSeam, 0);
        this._liveRoot = new cc.Node();      // khối đang bay + mảnh đang rơi,
        this._world.addChild(this._liveRoot, 1);   // mỗi cái một DrawNode riêng
        this._fx = new cc.Node();            // hiệu ứng nằm TRÊN tháp (nếu có)
        this._world.addChild(this._fx, 2);

        this._initWavePool();

        StackSoundEngine.init();

        this._best   = this._loadInt(STK_BEST_KEY, 0);
        this._career = this._loadCareer();

        this._initHUD();
        this._initInput();
        this._initBackToLobby();

        this._reset();
        this.scheduleUpdate();
        return true;
    },

    // ── vòng đời ván ────────────────────────────────────────────────

    _reset: function () {
        CasualAds.runStarted();   // trả lại suất hồi sinh: mỗi ván một lần

        // Ván mới thì mọi việc còn treo từ quảng cáo ván cũ đều vô nghĩa (#532).
        this._adPend = null;
        this._adWait = 0;

        this._towerDn.clear();
        this._liveRoot.removeAllChildren();
        this._curDn = null;
        this._fx.removeAllChildren();
        this._fxUnder.removeAllChildren();
        // _fxSeam KHÔNG quét sạch con: từ #247 nó chứa đúng cái pool sóng sáng
        // và tấm che, cả hai đều dựng một lần cho cả vòng đời lớp. Quét ở đây là
        // ván thứ hai không còn sóng nữa. Chỉ tắt chúng đi.
        this._waveReset();

        // VÁN MỚI = BẢNG MÀU KHÁC. `stkStartRow` trả về hàng mà SẢNH vừa vẽ sẵn
        // (nền + khối nền), nên khoảnh khắc chạm để vào chơi không đổi lấy một
        // sắc nào; rồi bốc ngay hàng khác cho ván sau, kể cả ván chơi lại tại
        // chỗ sau màn thua. Xem STK_START trong StackDefs.js.
        var skin = STKProfile.selected();
        // Hoa văn của skin đang mặc — null nếu skin đó tô trơn. Bốc MỘT lần ở
        // đây chứ không tra lại trong _drawBlock: một ván gọi _drawBlock cả trăm
        // lần mà skin thì không đổi giữa chừng.
        this._pat = stkSkinPattern(skin);
        var row = stkStartRow(skin);
        this._color = stkColorInit(skin, row);
        stkRollStartRow(skin);
        this._score = 0;
        this._perfects = 0;
        this._combo = 0;
        this._maxCombo = 0;
        this._offcuts = [];
        this._hinted = false;
        this._resetRunCoins();
        // Ván mới thì cắt hẳn cú rót tiền của ván trước: người chơi bấm chạm lại
        // ngay lúc số đang chạy thì bảng cũ mất đi mà con số trên ví vẫn còn kẹt
        // ở giá trị giữa đường. Xem _stopPayout.
        this._stopPayout();

        // `_placed` tách khỏi `_score` vì hồi sinh chỉ hạ ĐỘ KHÓ chứ không hạ
        // điểm — bản gốc cũng làm vậy (GameController.Revive chia đôi floor
        // rồi RewindStacks, điểm giữ nguyên).
        this._placed = 0;

        var first = stkColorOf(this._color);
        this._tower = [{
            cx: 0, cz: 0, sx: STK_BASE, sz: STK_BASE, col: first.block
        }];
        // Hai đầu dải nền, mỗi đầu chạy về đích riêng trong _stepBg.
        this._bgTop    = first.bgTop.slice();
        this._bgBot    = first.bgBot.slice();
        this._bgTopTgt = first.bgTop.slice();
        this._bgBotTgt = first.bgBot.slice();
        this._applyBg();

        // BỆ: KHÔNG CÒN LÀ MỘT TRỤ MỘT MÀU (#270).
        //
        // Bản cũ vẽ tầng 0 với chiều cao H + 400, tức một khối đặc dài suốt màn
        // tô ĐÚNG MỘT màu — cột khởi tạo trông như một thanh nhựa liền, trong
        // khi cả game sống bằng chuyện mỗi tầng một sắc. Nay bệ là một CHỒNG
        // GẠCH thật, mỗi tầng lấy một nấc kế tiếp của chính bảng màu ván này,
        // nên nhìn xuống là thấy dải chuyển sắc y như khi xếp lên.
        //
        // Màu bốc từ một trạng thái RIÊNG (`pre`) khởi tạo ở cùng hàng `row`:
        // đụng vào `this._color` là ván chơi thật bắt đầu ở giữa hàng, sảnh vẽ
        // một màu còn ván chơi ra màu khác, mất luôn cú chuyển liền mạch.
        //
        // Số tầng chỉ cần phủ hết phần màn NẰM DƯỚI mặt tầng 0 — camera kéo cả
        // thế giới xuống khi tháp cao lên nên phần dưới ấy trôi ra ngoài màn,
        // không bao giờ phải dài hơn. +2 tầng dự phòng, tầng cuối kéo thêm 400
        // px cho chắc chân.
        var deep = Math.ceil(this._topY / STK_LEVEL_H) + 2;
        var pre = stkColorInit(skin, row), preCols = [];
        for (var pi = 0; pi < deep; pi++) {
            stkColorStep(pre);
            preCols.push(stkColorOf(pre).block);
        }
        // Vẽ TỪ DƯỚI LÊN: mặt bên của tầng N đè lên mặt trên của tầng N-1, mà
        // DrawNode vẽ theo thứ tự nạp — nạp ngược là gạch dưới trùm gạch trên.
        for (var di = deep - 1; di >= 0; di--) {
            this._drawBlock(this._towerDn,
                            { cx: 0, cz: 0, sx: STK_BASE, sz: STK_BASE, col: preCols[di] },
                            -(di + 1),
                            (di === deep - 1) ? (STK_LEVEL_H + 400) : STK_LEVEL_H);
        }
        this._drawBlock(this._towerDn, this._tower[0], 0, STK_LEVEL_H);

        this._cam = 0;
        this._camTarget = 0;
        this._syncCam(true);

        this._state = 'playing';
        this._spawn();

        this._setOverlay('');
        this._updateHUD();
        StackSoundEngine.playStart();
    },

    /**
     * Sinh khối bay kế tiếp.
     *
     * Trục đổi luân phiên: bản gốc giữ một cờ `zDirection` (GameController
     * offset 0xC1) lật sau mỗi lần đặt. Nhờ vậy tháp xoắn theo hai chiều chứ
     * không trượt mãi về một phía — đó là cái làm nên hình dáng của game.
     */
    _spawn: function () {
        var top = this._tower[this._tower.length - 1];
        var axis = (this._tower.length % 2 === 1) ? 'x' : 'z';

        stkColorStep(this._color);
        var c = stkColorOf(this._color);
        this._bgTopTgt = c.bgTop.slice();
        this._bgBotTgt = c.bgBot.slice();

        this._sweep = stkSweep(axis === 'x' ? top.cx : top.cz);
        this._moveT = stkMoveTime(this._placed);
        this._t = 0;
        this._rev = false;

        this._cur = {
            cx: axis === 'x' ? this._sweep.from : top.cx,
            cz: axis === 'x' ? top.cz : this._sweep.from,
            sx: top.sx, sz: top.sz,
            col: c.block, axis: axis
        };
        this._curDn = this._makeLive(this._cur, this._tower.length);
        this._moveLive(this._curDn, this._cur.cx, this._cur.cz, 0, 0);
    },

    /**
     * Một khối "sống" (đang bay hoặc đang rơi) = MỘT DrawNode vẽ ĐÚNG MỘT LẦN.
     *
     * Vẽ ở tâm (0, 0) rồi tịnh tiến bằng setPosition. Làm được vì phép chiếu
     * đẳng cự tuyến tính theo (cx, cz): dời khối đi (dcx, dcz) là dời cả bốn
     * đỉnh đúng một véc-tơ, không đỉnh nào phải tính lại. Xem ghi chú 4 đầu file
     * về việc vì sao KHÔNG được clear/redraw mỗi khung.
     */
    _makeLive: function (b, level) {
        var dn = new cc.DrawNode();
        this._drawBlock(dn, { cx: 0, cz: 0, sx: b.sx, sz: b.sz, col: b.col },
                        level, STK_LEVEL_H);
        this._liveRoot.addChild(dn);
        return dn;
    },

    _moveLive: function (dn, cx, cz, dx, dy) {
        if (!dn) return;
        dn.setPosition((cx - cz) * STK_ISO_X + (dx || 0),
                       (cx + cz) * STK_ISO_Y + (dy || 0));
    },

    /** Gỡ node của khối đang bay. Gọi ngay khi nó thôi là "đang bay". */
    _dropCurDn: function () {
        if (this._curDn) {
            if (this._curDn.getParent()) this._curDn.removeFromParent();
            this._curDn = null;
        }
    },

    /** Người chơi chạm màn: chốt vị trí khối đang bay. */
    _place: function () {
        var top = this._tower[this._tower.length - 1];
        var cur = this._cur;
        var axis = cur.axis;
        var p = (axis === 'x') ? top.cx : top.cz;
        var s = (axis === 'x') ? top.sx : top.sz;
        var c = (axis === 'x') ? cur.cx : cur.cz;

        var r = stkCut(p, s, c);

        if (r.state === 'miss') { this._missed(); return; }

        var size = r.size;
        var perfect = (r.state === 'perfect');
        var grew = false;

        if (perfect) {
            this._combo++;
            if (this._combo > this._maxCombo) this._maxCombo = this._combo;
            this._perfects++;
            // CỘNG DỒN THÔI, KHÔNG TRẢ TIỀN Ở ĐÂY (#429).
            //
            // Bản trước gọi _payLiveCoins ngay tại đây: mỗi cú khít ví nhích 2
            // đơn vị, kèm chữ '+2' rơi ra góc màn. Chủ dự án bỏ hẳn đường ấy —
            // hai đơn vị một lần thì không ai đọc kịp mà vẫn phải kéo mắt khỏi
            // khối đang bay, tức trả giá chú ý mà không mua được thông tin gì.
            // Nay toàn bộ tiền của ván dồn vào MỘT cú rót ở bảng tổng kết, chỗ
            // người chơi đang rảnh mắt (xem _showOverBoard).
            //
            // Bộ đếm vẫn cộng ngay TẠI NGUỒN (#340), và giờ nó đếm cho CẢ VÁN
            // chứ không cho từng chặng giữa hai lần hồi sinh nữa. Bảng tổng kết
            // đọc thẳng biến này chứ không lấy hiệu của ví trước/sau — ví còn
            // nhận tiền từ điểm danh, nhiệm vụ và quảng cáo x2, lấy hiệu là sớm
            // muộn cũng in ra một con số sai mà không có cách nào biết nó sai.
            this._coinFromPerfect += STK_COIN_PER_PERFECT;
            // Nở lại từ combo thứ 4. Trần là khối nền — cho phép vượt STK_BASE
            // thì tháp phình ra ngoài biên bay và khối sau không với tới được.
            if (this._combo >= STK_GROW_FROM && size < STK_BASE) {
                size = Math.min(STK_BASE, size + STK_GROW_STEP * 2);
                grew = true;
            }
        } else {
            this._combo = 0;
        }

        // Tháp mỏng quá thì ngưỡng khít 0,15 lớn hơn cả nửa khối, mọi cú đặt
        // đều thành "khít" và ván không bao giờ kết thúc. Chốt chặn này KHÔNG
        // phải luật gốc — xem STK_MIN_SIZE trong StackDefs.js.
        if (size < STK_MIN_SIZE) { this._missed(); return; }

        var blk = {
            cx: (axis === 'x') ? r.center : top.cx,
            cz: (axis === 'x') ? top.cz : r.center,
            sx: (axis === 'x') ? size : top.sx,
            sz: (axis === 'x') ? top.sz : size,
            col: cur.col
        };
        var level = this._tower.length;
        this._tower.push(blk);

        // Tắt bản sao gạch của cú khít TRƯỚC ngay khi có viên mới. Nó nằm trên
        // _towerDn, mà viên mới thì vẽ VÀO _towerDn — để nguyên là mặt trên
        // viên cũ vẽ đè lên mặt bên viên mới, hở ra một mảng màu sai suốt hơn
        // nửa giây. Vòng sóng cũ vẫn bay tiếp, chỉ mất tấm che.
        this._hideCover();
        this._drawBlock(this._towerDn, blk, level, STK_LEVEL_H);

        // Khối bay thôi làm khối bay: gỡ node của nó TRƯỚC khi dựng mảnh thừa,
        // không thì trong đúng khung này màn hình có hai bản chồng nhau.
        this._dropCurDn();

        if (r.state === 'cut') {
            var off = {
                cx: (axis === 'x') ? r.offCenter : cur.cx,
                cz: (axis === 'x') ? cur.cz : r.offCenter,
                sx: (axis === 'x') ? r.offSize : cur.sx,
                sz: (axis === 'x') ? cur.sz : r.offSize,
                col: cur.col
            };
            var ocDn = this._makeLive(off, level);
            this._moveLive(ocDn, off.cx, off.cz, 0, 0);
            this._offcuts.push({
                b: off, dn: ocDn,
                level: level, t: 0, fall: 0, drift: 0,
                vx: (c > p) ? 26 : -26
            });
            StackSoundEngine.playCut();
            StackSoundEngine.playDrop();
        } else {
            StackSoundEngine.playPerfect(this._combo);
            if (grew) StackSoundEngine.playGrow();
            // CHỈ SÓNG, KHÔNG SAO (#275). Bản cũ nổ CẢ hai: bốn hạt sáng ở bốn
            // góc cộng vòng sóng. Ở cú khít đầu tiên vòng sóng chỉ phóng 1,10
            // lần nên gần như dính vào mép khối, thứ duy nhất mắt bắt được là
            // bốn ngôi sao — ra đúng cảm giác "lần đầu thì bốn sao, các lần sau
            // mới thành sóng". Spec #247 nói rõ LUÔN là sóng, chỉ khác số vòng.
            this._wave(blk, level);
            this._comboPop(this._combo);   // chữ PERFECT xN bật ra (#308)
        }

        this._score++;
        this._placed++;
        this._camTarget = level;
        this._hinted = true;
        this._updateHUD();
        this._spawn();
    },

    /** Trượt hẳn: cả khối rơi, hết ván (trừ khi hồi sinh). */
    _missed: function () {
        var cur = this._cur;
        // Dùng LẠI node của khối đang bay: cùng cỡ, cùng màu, cùng tầng — dựng
        // node mới chỉ để gỡ node cũ trong cùng một khung là thừa một lần cấp
        // buffer, và đó đúng là thứ gây nhấp nháy.
        this._offcuts.push({
            b: { cx: cur.cx, cz: cur.cz, sx: cur.sx, sz: cur.sz, col: cur.col },
            dn: this._curDn,
            level: this._tower.length, t: 0, fall: 0, drift: 0,
            // Vận tốc dạt ngang lúc rơi, px/giây. Buộc vào STK_ISO_X chứ không
            // để nguyên số 22 cũ: 22 là con số hợp lúc khối rộng 198 px, sang
            // khối rộng 450 px thì cùng vận tốc ấy trông như khối nặng gấp đôi
            // và rơi thẳng đơ. 0,3 * ISO_X = 22,5 ở cỡ cũ, tức giữ nguyên cảm
            // giác cũ mà tự co giãn theo mọi lần đổi cỡ về sau.
            vx: (cur.axis === 'x' ? (cur.cx > 0 ? 1 : -1) : (cur.cz > 0 ? -1 : 1))
                * STK_ISO_X * 0.3
        });
        this._curDn = null;
        this._cur = null;
        this._combo = 0;
        this._state = 'falling';
        this._fallT = 0;
        StackSoundEngine.playMiss();
    },

    /**
     * Hết hiệu ứng rơi. Trước khi lật sang bảng kết thúc, hỏi CasualAds xem có
     * mời xem quảng cáo hồi sinh không.
     *
     * Đổi _state NGAY dòng đầu: update vẫn chạy suốt lúc popup đứng trên màn
     * hình, mà nhánh 'falling' thì khung nào cũng gọi lại hàm này.
     */
    _askRevive: function () {
        var self = this;
        this._state = 'waiting';

        // KHÔNG CHỐT SỔ Ở ĐÂY NỮA (#429).
        //
        // Bản #342 chốt sổ ngay tại đây rồi trả tiền, vì lúc ấy mỗi lần hồi sinh
        // là một CHẶNG riêng có bảng tổng kết riêng — bấm WATCH thì _toGameOver
        // của chặng vừa rồi không bao giờ chạy, nên phải tính tiền trước khi mời.
        //
        // Chủ dự án bỏ hẳn cách chia chặng: một ván dù hồi sinh mấy lượt cũng
        // chỉ tổng kết ĐÚNG MỘT LẦN, ở lần kết thúc thật, và tính từ viên gạch
        // đầu tiên. Nên bộ đếm cứ chạy tiếp xuyên qua chỗ này, còn chốt sổ thì
        // dồn hết về _toGameOver. Kèm theo đó là hết cả nỗi lo cộng hai lần:
        // giờ chỉ còn MỘT chỗ trả tiền trong cả vòng đời ván.
        //
        // Cả hai nhánh đi qua _afterAd: chúng là callback ĐÓNG QUẢNG CÁO, mà ở
        // đó ngữ cảnh GL có thể chưa dựng lại xong (#532). _revive dựng khối
        // mới + chữ REVIVED, _toGameOver dựng cả bảng tổng kết.
        var onRevive = function () { self._afterAd(self._revive); };
        var onEnd    = function () { self._afterAd(self._toGameOver); };

        /*
         * KHÔNG gọi CasualAds.gameOver nữa (#309).
         *
         * gameOver() là cửa vào duy nhất cho các game casual, nhưng nó GHIM CỨNG
         * popup dùng chung _showRevivePopup trong src/UI/Popups.js — mà file ấy
         * nằm trong APK, không nằm trong phần CDN của Stack (xem cdn-parts.json).
         * Muốn hộp thoại to và đẹp hơn mà không phải dựng lại APK thì chỉ còn
         * đường tự dựng popup rồi gọi vào hai nhánh phía sau của CasualAds:
         *
         *   _playRevive(onRevive, onEnd)  chiếu quảng cáo thưởng, tiêu suất hồi
         *                                 sinh trước khi chiếu, tự lo cả trường
         *                                 hợp quảng cáo hỏng
         *   roundEnded(onEnd)             đếm ván + xét chiếu quảng cáo chèn
         *
         * Đúng hai nhánh mà gameOver() gọi. _playRevive có gạch dưới tức là hàm
         * nội bộ, nhưng CasualAds không mở cửa nào khác cho việc thay popup, và
         * chép lại phần đếm suất hồi sinh + canh giờ chờ quảng cáo sang đây thì
         * còn tệ hơn: hai bản logic tính tiền quảng cáo chạy song song.
         *
         * canRevive() phải hỏi TRƯỚC: hết suất hồi sinh (đã dùng trong ván này)
         * hoặc kho rewarded trống thì không được bày popup ra, bấm WATCH sẽ
         * không có gì chiếu.
         */
        /*
         * KHÔNG còn quảng cáo chèn ở đây (#439).
         *
         * Trước đây hai nhánh dưới gọi CasualAds.roundEnded(onEnd), tức quảng cáo
         * bật lên ngay giây người chơi vừa thua, TRƯỚC cả khi bảng tổng kết kịp hiện
         * — vì onEnd chỉ chạy sau khi quảng cáo đóng. Hai cái giá phải trả, giống
         * hệt Block Blast (#436) và Flappy Bird HD:
         *
         *   - cắt ngang đúng lúc người chơi đang nhìn xem mình xếp được bao nhiêu và
         *     được bao nhiêu xu; đó là chỗ chèn đắt nhất trong cả ván;
         *   - tiêu mất van 60 giây bên Java, nên cú tap CHƠI LẠI — chỗ người chơi
         *     chủ động rời một màn hình đứng yên, tức đang chờ sẵn một cú chuyển
         *     cảnh — thì không còn quảng cáo nào để chiếu.
         *
         * Giờ cả ván chỉ còn MỘT cú chiếu, và nó nằm ở _replayFromOverlay.
         *
         * Vẫn tự gọi stkRevivePopup thay vì đi qua CasualAds.gameOver, lý do ở khối
         * chú thích ngay trên. Nhánh "không xem" giờ đi thẳng vào onEnd.
         */
        if (CasualAds.canRevive()) {
            stkRevivePopup(this,
                function () { CasualAds._playRevive(onRevive, onEnd); },
                onEnd);
            return;
        }
        onEnd();
    },

    /**
     * Chạm "TAP TO RESTART" ở bảng tổng kết: xin một quảng cáo chèn TRƯỚC, dựng ván
     * mới sau. Bản sao đúng khuôn _replayFromOverlay của Block Blast (#436).
     *
     * Đi qua CasualAds.roundEnded chứ không phải showThen: roundEnded là chỗ giữ
     * nhịp chung cho cả bộ game casual (ROUNDS_PER_AD), gọi thẳng showThen là tự
     * tách game này ra khỏi nhịp đó.
     *
     * Đếm ĐÚNG MỘT LẦN mỗi ván: cả game giờ chỉ còn chỗ này gọi roundEnded, _askRevive
     * không gọi nữa. (Ngoại lệ duy nhất nằm trong CasualAds._playRevive: bấm WATCH mà
     * quảng cáo thưởng không trả thưởng thì nó tự gọi roundEnded — hiếm, và cú rewarded
     * vừa chiếu đã đóng dấu van 60 giây nên cũng không đẻ ra quảng cáo ở lúc thua.)
     *
     * Đổi _state NGAY dòng đầu sang 'waitad': quảng cáo chèn mất một nhịp mới bật
     * lên, mà trong nhịp đó bảng tổng kết vẫn đứng đó nhận chạm — không khoá là chạm
     * thêm mấy cái nữa thành mấy lần xin quảng cáo chồng nhau. 'waitad' không khớp
     * nhánh nào trong onTouchBegan nên nó nuốt chạm sẵn.
     *
     * roundEnded đi tiếp vào showThen, nơi giữ luật "gọi next đúng MỘT lần" kể cả khi
     * kho quảng cáo trống, chiếu hỏng, hay callback đóng không bao giờ tới (có đồng hồ
     * canh 15 giây) — nên không cần nhánh dự phòng ở đây, màn hình không thể treo vì
     * no-fill.
     */
    _replayFromOverlay: function () {
        if (this._state !== 'over') return;
        this._state = 'waitad';

        var self = this;
        // Quảng cáo chèn chạy vài chục giây; trong lúc đó người chơi có thể đã bấm
        // BACK về sảnh, và ngữ cảnh GL thì vừa dựng lại. _reset() dựng lại cả tháp
        // nên phải đợi vào giữa một khung vẽ thật mới chạy — _afterAd lo cả hai lá
        // chắn _leaving/isRunning lẫn việc đợi khung (#532).
        CasualAds.roundEnded(function () { self._afterAd(self._reset); });
    },

    /**
     * Sống lại: giữ nguyên điểm, chia đôi ĐỘ KHÓ.
     *
     * Bản gốc GameController.Revive() chia đôi số tầng dùng để tra tốc độ rồi
     * RewindStacks. Ở đây chỉ chia đôi `_placed` (biến duy nhất quyết định
     * tốc độ) — RewindStacks không cần vì tháp chưa hề bị hỏng, chỉ có khối
     * đang bay là rơi mất.
     */
    _revive: function () {
        this._clearOffcuts();
        this._placed = Math.floor(this._placed / 2);
        this._combo = 0;
        // KHÔNG ĐẶT LẠI BỘ ĐẾM TIỀN Ở ĐÂY (#429).
        //
        // Bản #342 gọi _newCheckpoint tại đây, nên bảng tổng kết sau đó chỉ nói
        // về phần chơi TỪ LÚC hồi sinh — người chơi xếp 40 viên, hồi sinh, xếp
        // thêm 6 viên rồi chết thì bảng ghi "BLOCKS 6". Chủ dự án gọi đúng ra đó
        // là bảng nói sai: một ván là một ván, hồi sinh chỉ là được chơi tiếp.
        // Nay _score/_perfects/_coinFrom* chạy liên tục suốt ván nên bảng cuối
        // cùng tự nói về cả ván, không cần biết đã hồi sinh mấy lượt.
        STKProfile.missionProgress('revive', 1, 'add');
        this._state = 'playing';
        this._spawn();
        this._setOverlay('');
        this._banner('REVIVED');
    },

    /**
     * Về vạch số 0 cho ba bộ đếm tiền. GỌI ĐÚNG MỘT LẦN MỖI VÁN, từ _reset.
     *
     * Trước #429 hàm này tên `_newCheckpoint` và còn được gọi lúc hồi sinh, vì
     * hồi ấy mỗi lần hồi sinh mở một "chặng" tính tiền riêng. Không còn chặng
     * nào nữa: một ván là một sổ. Kèm đó bỏ luôn `_blockMark`/`_segBlocks`/
     * `_segPerfects` — thưởng gạch tính thẳng trên `_score` và số cú khít đọc
     * thẳng `_perfects`, hai biến vốn đã đếm cho cả ván từ đầu.
     *
     * Tính thưởng gạch trên cả `_score` còn HỢP LÝ HƠN kiểu cũ: thang
     * STK_BLOCK_TIERS cộng dồn từ viên thứ nhất, chia ván ra hai chặng là hai
     * lần bắt đầu lại ở bậc rẻ nhất, tức hồi sinh xong thì gạch bỗng mất giá.
     */
    _resetRunCoins: function () {
        this._coinFromPerfect = 0;   // xu khít, cộng dồn trong _place
        this._coinFromBlocks  = 0;   // xu theo số gạch, tính trong _settleRun
        this._coinFromRecord  = 0;   // thưởng phá kỷ lục, chỉ có ở _toGameOver
        this._settled         = false;
    },

    /**
     * Chốt sổ CẢ VÁN: tính thưởng gạch rồi ghim con số lại cho bảng tổng kết.
     *
     * Không trả tiền ở đây — trả một lần duy nhất trong _toGameOver, xem
     * _showOverBoard. Cờ `_settled` giữ lại dù giờ chỉ còn một đường gọi tới:
     * nó rẻ, và nếu về sau có nhánh nào gọi lại thì thưởng gạch vẫn không nhân đôi.
     */
    _settleRun: function () {
        if (this._settled) return;
        this._settled = true;
        this._coinFromBlocks = STKProfile.blockCoins(this._score || 0);
    },

    _toGameOver: function () {
        // CHỐT CỬA: từ #429 đây là chỗ DUY NHẤT tiền vào ví, nên chạy hai lượt
        // là cộng đôi tiền thật. Đường gọi tới chỉ có một (callback onEnd của
        // _askRevive) nhưng nó đi xuyên qua CasualAds — bên ngoài file này —
        // nên không tự bảo đảm được là gọi đúng một lần.
        if (this._state === 'over') return;
        this._state = 'over';
        StackSoundEngine.playGameOver();

        this._settleRun();

        var isBest = this._score > this._best;
        if (isBest) {
            this._best = this._score;
            this._saveInt(STK_BEST_KEY, this._best);
            StackSoundEngine.playBest();
        }

        this._career.games++;
        this._career.blocks += this._score;
        if (this._maxCombo > this._career.combo) this._career.combo = this._maxCombo;
        this._saveCareer();

        // KỶ LỤC là thưởng của cả ván nên chỉ rơi đúng một lần, dù ván có hồi
        // sinh mấy lượt. Nó vào bảng tổng kết thành một dòng riêng.
        if (isBest) this._coinFromRecord = STK_COIN_BEST_BONUS;

        STKProfile.missionProgress('score', this._score, 'max');
        STKProfile.missionProgress('total', this._score, 'add');
        STKProfile.missionProgress('play', 1, 'add');
        STKProfile.missionProgress('perfect', this._maxCombo, 'max');

        Analytics.logEvent('stk_run_end', 'count');

        /*
         * CHỖ DUY NHẤT TRONG CẢ VÁN TIỀN VÀO VÍ (#429).
         *
         * Ghi vào hồ sơ NGAY, trước cả khi bảng hiện ra, còn cú chạy số và mấy
         * viên kim cương bay về ví chỉ là phần NHÌN. Làm ngược lại — cộng dần
         * theo từng viên bay tới — thì người chơi bấm back hoặc tắt app giữa
         * đường bay là mất phần chưa tới, mà đường bay dài gần một giây.
         *
         * `before` là ví TRƯỚC khi cộng: _showOverBoard cần nó làm điểm khởi
         * hành cho con số trên HUD, vì hồ sơ lúc này đã là con số ĐÍCH rồi.
         */
        var total  = this._coinFromPerfect + this._coinFromBlocks + this._coinFromRecord;
        var before = STKProfile.coins();
        if (total > 0) STKProfile.addCoins(total);

        // Câu chữ đúng bản gốc: thua thì chỉ có "TAP TO RESTART", phá kỷ lục thì
        // thêm dòng "NEW RECORD".
        //
        // KỶ LỤC KHÔNG CÒN LÀ MỘT DÒNG RIÊNG TRÊN LỚP PHỦ nữa, nó vào thẳng đầu
        // bảng tổng kết — xem _showOverBoard. Nên _setOverlay chỉ còn nhận title.
        this._setOverlay(isBest ? 'NEW RECORD' : 'GAME OVER');
        this._overTitle.setColor(isBest ? cc.color(255, 232, 150) : cc.color(255, 255, 255));
        // Dựng bảng TRƯỚC _updateHUD: bảng ghim con số ví hiển thị về `before`,
        // còn _updateHUD là chỗ đọc con số ấy ra nhãn.
        this._showOverBoard(before, total);
        this._updateHUD();
    },

    /* -------------------------------------------------------------------
     * HOÃN MỌI VIỆC DỰNG NODE RA KHỎI CALLBACK QUẢNG CÁO (#532)
     *
     * Ba triệu chứng anh gặp sau khi xem xong quảng cáo — văng khỏi game, khối
     * đang bay biến mất, chữ REVIVED mất chỉ còn cái slot đen — là BA MẶT CỦA
     * MỘT LỖI: code chạy ngay trong callback đóng quảng cáo, và ở đó ngữ cảnh
     * GL có thể chưa dựng lại xong.
     *
     * Đường đi của cú gọi: BaseAds.java bắt sự kiện đóng -> runOnGLThread(...)
     * -> Cocos2dxGLSurfaceView.queueEvent -> evalString sang JS. Runnable trong
     * hàng đợi ấy được luồng GL rút ra ngay đầu vòng vẽ, mà lúc app quay lại từ
     * activity quảng cáo thì EGL surface/context có thể mới đang được tạo lại.
     * Cấp texture / VBO trong khoảng đó thì:
     *
     *   _revive -> _spawn -> new cc.DrawNode          -> khối bay KHÔNG VẼ RA
     *   _revive -> _banner('REVIVED') -> ccui.Text    -> chữ mất, còn ba lớp
     *                                                   stk_panel.png cũ (đã có
     *                                                   texture, được
     *                                                   VolatileTextureMgr dựng
     *                                                   lại) = "slot đen"
     *   _replayFromOverlay -> _reset -> dựng lại cả tháp -> SIGSEGV
     *
     * Chỗ CHẮC CHẮN có ngữ cảnh GL sống là update(): nó chỉ chạy từ
     * Cocos2dxRenderer.onDrawFrame -> director.mainLoop(), tức đã vào giữa một
     * khung vẽ thật. Nên callback quảng cáo chỉ GHI việc lại, update mới làm.
     *
     * Chờ 3 khung chứ không 1: khung đầu tiên sau khi resume vẫn có thể là khung
     * dựng lại surface. 3 khung ~ 50 ms, không ai thấy.
     *
     * Kèm luôn hai lá chắn _leaving / isRunning cho CẢ BA đường (trước đây chỉ
     * _replayFromOverlay có): xem quảng cáo hồi sinh mất vài chục giây, thừa
     * thời gian để người chơi bấm BACK về sảnh.
     * ------------------------------------------------------------------- */
    _afterAd: function (fn) {
        this._adPend = fn;
        this._adWait = 3;
    },

    // ── vòng lặp ────────────────────────────────────────────────────

    update: function (dt) {
        try {
            // Kẹp dt: sau khi quảng cáo đóng, cocos trả về một dt khổng lồ và
            // khối đang bay nhảy cóc qua nửa màn trong một khung.
            if (dt > 0.1) dt = 0.1;

            // Việc hoãn lại từ callback quảng cáo (#532). Đặt TRƯỚC mọi bước
            // khác và return luôn: mấy khung này màn hình đang đứng im chờ
            // dựng lại, chạy _stepBlock trong đó chỉ tổ đẩy khối đi lung tung.
            if (this._adPend) {
                if (--this._adWait > 0) return;
                var fn = this._adPend;
                this._adPend = null;
                if (this._leaving) return;
                if (this.isRunning && !this.isRunning()) return;
                fn.call(this);
                return;
            }

            this._stepCam(dt);
            this._stepBg(dt);
            this._stepCover(dt);
            if (this._state === 'playing' && this._cur) {
                this._stepBlock(dt);
                this._moveLive(this._curDn, this._cur.cx, this._cur.cz, 0, 0);
            }
            this._stepOffcuts(dt);
            this._tickPayout(dt);

            if (this._state === 'falling') {
                this._fallT += dt;
                if (this._fallT > 0.85) this._askRevive();
            }
        } catch (ex) {
            cc.log('StackGameLayer.update: ' + ex);
        }
    },

    /**
     * Con thoi qua lại giữa hai đầu mút.
     *
     * Bản gốc StackMoveRepeater.Update: t = (currentTime + dt) / moveTime, kẹp
     * ở 1, và khi t >= 1 thì lật cờ đảo chiều rồi đặt lại currentTime = 0. Chép
     * đúng như vậy — kể cả việc mốc thời gian chỉ đặt lại về 0 chứ không trừ
     * phần dư, nên ở đầu mút có một khung đứng lại rất ngắn. Đó là hành vi của
     * bản gốc, không phải lỗi làm tròn.
     */
    _stepBlock: function (dt) {
        this._t += dt;
        var f = this._t / this._moveT;

        // LẬT CỜ SAU KHI TÍNH XONG VỊ TRÍ, không phải trước.
        //
        // Đây là "nháy một viên gạch ở phía đối diện" (#274). Bản cũ lật `_rev`
        // NGAY trong nhánh f >= 1 rồi mới đọc hai đầu mút theo cờ MỚI: ở đúng
        // khung chạm mút, f = 1 nhưng a/b đã đảo chỗ, nên v = a + (b-a)*1 = b =
        // đầu mút VỪA RỜI ĐI. Khối nhảy sang đầu kia đúng một khung rồi khung
        // sau quay lại — mắt bắt được thành một cái nháy ở phía đối diện.
        //
        // Vẫn giữ nguyên hành vi gốc (currentTime = 0 chứ không trừ phần dư, nên
        // ở mút có một khung đứng rất ngắn) — chỉ sửa THỨ TỰ đọc cờ.
        var flip = false;
        if (f >= 1) { f = 1; flip = true; }
        var a = this._rev ? this._sweep.to : this._sweep.from;
        var b = this._rev ? this._sweep.from : this._sweep.to;
        var v = a + (b - a) * f;
        if (flip) { this._t = 0; this._rev = !this._rev; }
        if (this._cur.axis === 'x') this._cur.cx = v;
        else                        this._cur.cz = v;
    },

    _stepCam: function (dt) {
        var k = dt * 9;
        if (k > 1) k = 1;
        this._cam += (this._camTarget - this._cam) * k;
        this._syncCam(false);
    },

    _syncCam: function (snap) {
        if (snap) this._cam = this._camTarget;
        this._world.setPositionY(this._topY - this._cam * STK_LEVEL_H);
    },

    /**
     * Nền chuyển màu MƯỢT chứ không nhảy.
     *
     * Bảng màu gốc đổi nền theo từng nấc; nhảy thẳng thì mỗi khối đặt xong màn
     * hình chớp một cái, chơi 30 tầng là mỏi mắt. Đuổi dần về màu đích giữ
     * được đúng dải màu gốc mà không chớp.
     *
     * VÌ SAO 1,2 CHỨ KHÔNG PHẢI 2,5: hệ số này là "bao nhiêu phần đường còn
     * lại đi hết trong một giây", nên hằng số thời gian là 1/k. Ở 2,5 (0,4 s)
     * nền bắt kịp màu đích xong rồi ĐỨNG IM chờ khối kế tiếp — mắt bắt được
     * từng nhịp đứng/chạy, ra đúng cái "đổi màu giật cục". Ở 1,2 (0,83 s) nền
     * còn đang đi thì nấc sau đã tới, nên nó không bao giờ dừng: một dòng chảy
     * liên tục thay vì một chuỗi bước nhảy.
     *
     * Chậm được tới mức này là nhờ StackDefs đã chia lại nấc màu: bước đổi nền
     * lớn nhất giữa hai khối đo được 15,6/255 ở đỉnh dải và 11,2 ở đáy (mô
     * phỏng 200 tầng, bảng mặc định). Bước đã nhỏ sẵn thì đuổi chậm không sinh
     * ra độ trễ nhìn thấy được; hồi bước còn nhảy 250 thì bắt buộc phải đuổi
     * nhanh cho kịp, và chính cái nhanh ấy làm lộ ra nhịp giật.
     */
    _stepBg: function (dt) {
        var k = dt * 1.2;
        if (k > 1) k = 1;
        var changed = this._chase(this._bgTop, this._bgTopTgt, k);
        if (this._chase(this._bgBot, this._bgBotTgt, k)) changed = true;
        if (changed) this._applyBg();
    },

    /** Kéo `cur` về `tgt` một nhịp. Trả về true nếu có đổi. */
    _chase: function (cur, tgt, k) {
        var changed = false;
        for (var i = 0; i < 3; i++) {
            var d = tgt[i] - cur[i];
            if (d > 0.5 || d < -0.5) { cur[i] += d * k; changed = true; }
            else cur[i] = tgt[i];
        }
        return changed;
    },

    /**
     * Đẩy màu vào cc.LayerGradient.
     *
     * setStartColor/setEndColor chứ KHÔNG setColor: setColor trên LayerGradient
     * là phép NHÂN lên cả dải, tô màu sáng lên nền tối là không lên được — đúng
     * cái bẫy setColor đã dính ở mấy game trước.
     */
    _applyBg: function () {
        var t = this._bgTop, b = this._bgBot;
        this._bg.setStartColor(cc.color(Math.round(t[0]), Math.round(t[1]), Math.round(t[2])));
        this._bg.setEndColor(cc.color(Math.round(b[0]), Math.round(b[1]), Math.round(b[2])));
    },

    /** Mảnh thừa rơi tự do rồi biến mất khi ra khỏi màn. */
    _stepOffcuts: function (dt) {
        for (var i = this._offcuts.length - 1; i >= 0; i--) {
            var o = this._offcuts[i];
            o.t += dt;
            o.fall = 1400 * o.t * o.t;          // gia tốc, px
            o.drift = o.vx * o.t;
            // Ngưỡng dọn: đã rơi quá chiều cao màn cộng lề — không thể còn
            // nhìn thấy, mà giữ lại thì danh sách phình vô hạn qua 200 tầng.
            if (o.fall > this._H + 400) {
                if (o.dn && o.dn.getParent()) o.dn.removeFromParent();
                this._offcuts.splice(i, 1);
            } else {
                this._moveLive(o.dn, o.b.cx, o.b.cz, o.drift, -o.fall);
            }
        }
    },

    /** Dọn sạch mảnh đang rơi (hồi sinh, chơi lại). Gỡ cả node lẫn bản ghi. */
    _clearOffcuts: function () {
        for (var i = 0; i < this._offcuts.length; i++) {
            var dn = this._offcuts[i].dn;
            if (dn && dn.getParent()) dn.removeFromParent();
        }
        this._offcuts = [];
    },

    // ── vẽ ──────────────────────────────────────────────────────────

    /**
     * Ba mặt của một khối hộp theo phép chiếu đẳng cự.
     *
     * `h` là chiều cao mặt bên tính bằng px — khối nền truyền vào một số rất lớn
     * để thành cái bệ chạy xuống hết màn. Không có tham số dịch chỗ: khối sống
     * dời bằng setPosition trên node của nó (xem _makeLive), khối đã đặt thì
     * không bao giờ dời.
     *
     * Thứ tự vẽ: hai mặt bên trước, mặt trên sau. Cùng một khối thì hai mặt
     * bên không đè lên mặt trên, nhưng mặt bên của tầng N ĐÈ lên mặt trên của
     * tầng N-1 — mà DrawNode vẽ theo thứ tự nạp, còn khối thì nạp theo thứ tự
     * đặt (tầng tăng dần), nên tự khắc đúng.
     */
    _drawBlock: function (dn, b, level, h) {
        var cxs = this._W / 2;
        var y0 = level * STK_LEVEL_H;
        var hx = b.sx / 2, hz = b.sz / 2;

        var P = function (x, z) {
            return cc.p(cxs + (x - z) * STK_ISO_X, y0 + (x + z) * STK_ISO_Y);
        };
        var A = P(b.cx - hx, b.cz - hz);   // đỉnh trước (thấp nhất)
        var B = P(b.cx + hx, b.cz - hz);   // đỉnh phải
        var C = P(b.cx + hx, b.cz + hz);   // đỉnh sau (cao nhất)
        var D = P(b.cx - hx, b.cz + hz);   // đỉnh trái

        var col = b.col;
        var top   = cc.color(col[0], col[1], col[2]);
        var right = cc.color(Math.round(col[0] * 0.72), Math.round(col[1] * 0.72),
                             Math.round(col[2] * 0.72));
        var left  = cc.color(Math.round(col[0] * 0.50), Math.round(col[1] * 0.50),
                             Math.round(col[2] * 0.50));
        var none  = cc.color(0, 0, 0, 0);

        // drawPoly, KHÔNG drawSolidPoly — xem ghi chú đầu file.
        dn.drawPoly([A, B, cc.p(B.x, B.y - h), cc.p(A.x, A.y - h)], right, 0, none);
        dn.drawPoly([D, A, cc.p(A.x, A.y - h), cc.p(D.x, D.y - h)], left, 0, none);
        dn.drawPoly([A, B, C, D], top, 0, none);

        // Hoa văn của skin (xấp đô la, thanh sô-cô-la, núm lego...) vẽ SAU cùng
        // để nằm trên cả ba mặt. Skin tô trơn thì _pat là null và đây là phép
        // không. Xem STK_SKIN_PATTERN trong StackDefs.js.
        STKAssets.drawSkinPattern(dn, A, B, C, D, h, col, this._pat);
    },

    /**
     * SÓNG SÁNG — viền hình thoi trắng bung ra từ MẶT ĐÁY khối vừa đặt khít.
     *
     * Số vòng do stkWaveRings quyết: 1..3 lần khít liên tiếp thì MỘT vòng, từ
     * lần thứ 4 thì nhiều vòng (2, rồi 3, rồi giữ trần). `this._combo` đã cộng
     * cho cú vừa đặt trước khi hàm này được gọi, và nó bị đặt về 0 ngay ở nhánh
     * `else` của _place khi cú đặt bị xén — nên chuỗi tự reset đúng lúc trượt,
     * không cần bộ đếm thứ hai.
     *
     * Viền vẽ bằng BỐN cc.Sprite nét thẳng chứ không phải một cc.DrawNode:
     * vòng sóng phải mờ dần, mà setOpacity trên DrawNode không tin được trên
     * JSB. Bốn nét là bốn cạnh của mặt trên; phép chiếu đẳng cự tuyến tính theo
     * (x, z) nên bốn đỉnh chỉ là bốn véc-tơ quanh tâm, phóng vòng ra = nhân cả
     * bốn véc-tơ ấy với cùng một hệ số.
     *
     * KHÔNG dùng stk_ring.png (vòng TRÒN): mặt khối là hình thoi, úp một vòng
     * tròn lên nó thì bốn góc thò ra ngoài và hai cạnh thụt vào trong.
     *
     * ── TÂM SÓNG Ở ĐÂU (#311) ────────────────────────────────────────
     *
     * Tâm sóng KHÔNG phải tâm node gạch, và cũng không phải mặt trên. Đọc thẳng
     * từ _drawBlock — đó là nguồn sự thật duy nhất về hình khối:
     *
     *     y0 = level * STK_LEVEL_H;
     *     A = P(...)                      // đỉnh mặt TRÊN, tung độ = y0 + ...
     *     drawPoly([A, B, (B.x, B.y - h), (A.x, A.y - h)], ...)   // mặt bên
     *
     * với h = STK_LEVEL_H khi vẽ khối thường. Nghĩa là một viên gạch ở tầng
     * `level` chiếm dải tung độ y0 - STK_LEVEL_H .. y0: mặt TRÊN ở y0, mặt ĐÁY
     * — chỗ nó chạm viên bên dưới — ở y0 - STK_LEVEL_H. Trừ đúng một
     * STK_LEVEL_H, không có hằng số bù nào khác, không đo bằng ảnh chụp.
     *
     * Bốn véc-tơ đỉnh V thì giữ nguyên: phép chiếu đẳng cự chỉ tịnh tiến theo
     * trục đứng khi đổi độ cao, nên mặt đáy là bản sao mặt trên dời xuống —
     * cùng bốn véc-tơ, khác mỗi tung độ tâm.
     *
     * Ở hệ số phóng 1,0 vòng sóng trùng KHÍT hai cạnh đáy trước của viên gạch —
     * hai cạnh này là nét có thật trong hình (ranh giới giữa mặt bên viên trên
     * và mặt trên viên dưới), nên mắt đọc ra "cái viền của viên gạch bật ra rồi
     * loang đi", chứ không phải một vệt sáng lạc chỗ.
     */
    /**
     * POOL SÓNG SÁNG — dựng MỘT LẦN cho cả vòng đời lớp chơi (#247).
     *
     * Vì sao phải là pool chứ không phải "dựng lúc cần rồi cc.removeSelf": một
     * ván trung bình có KHOẢNG 50 CÚ KHÍT (số chủ dự án đo trên máy thật, xem
     * STK_BLOCK_TIERS), mỗi cú tới ba vòng, mỗi vòng bốn nét — tức là ngót 600
     * lượt `new cc.Sprite` cộng 600 lượt huỷ native trong một ván, cộng thêm một
     * cc.DrawNode mới toanh cho tấm che mỗi lần. Đây đúng loại nhịp cấp/thu
     * buffer mà JSB không chịu được lâu: cùng cơ chế đã sinh ra "viên gạch nhấp
     * nháy bóng ảnh" hồi _liveDn còn clear/redraw, và cùng họ với vụ SIGSEGV vì
     * rác cc.p. Node dựng sẵn thì cả ván không cấp thêm một node nào.
     *
     * KÍCH CỠ POOL. Một cú khít cần nhiều nhất STK_WAVE_MAX vòng * 4 nét; nhân
     * HAI vì hai cú khít liên tiếp có thể chồng nhau (vòng ngoài sống 0,1 + 0,54
     * = 0,64 s, mà ở tốc độ kịch một lượt quét chỉ 0,6 s). Lấy đúng hai lượt là
     * đủ: cú thứ ba cách cú thứ nhất trên một giây, lúc ấy lượt đầu đã tắt.
     *
     * Cấp phát bằng makeBar(1, 1) rồi ghim lại tỉ lệ đơn vị (`stkUX`/`stkUY`):
     * makeBar đặt bề dài/dày bằng scale trên ảnh gốc, nên biết scale ứng với
     * 1 px là đặt được mọi bề dài về sau mà không phải hỏi lại getContentSize.
     *
     * Thiếu ảnh (stk_quad.png) thì pool rỗng và _wave thành phép không — ván vẫn
     * chạy, chỉ mất hiệu ứng. Cùng cách chống đỡ của bản trước.
     */
    _initWavePool: function () {
        this._waveBars = [];
        this._waveNext = 0;
        // Bốn đỉnh mặt đáy, dùng LẠI mảng này mỗi cú khít: _wave chỉ ghi số vào
        // tám ô có sẵn. Cấp mảng mới mỗi lần khít là đúng thứ rác cc.p/mảng đã
        // làm hỏng bộ nhớ SpiderMonkey ở Two Cars.
        this._waveV = [[0, 0], [0, 0], [0, 0], [0, 0]];

        try {
            var n = STK_WAVE_MAX * 4 * 2;
            for (var i = 0; i < n; i++) {
                var sp = STKAssets.makeBar(1, 1);
                sp.stkUX = sp.getScaleX();   // scale cho bề dài 1 px
                sp.stkUY = sp.getScaleY();   // scale cho bề dày 1 px
                sp.setColor(cc.color(255, 255, 255));
                sp.setVisible(false);
                // TRÊN tháp, DƯỚI bản sao viên gạch (z 10) — xem chú thích
                // _fxSeam ở init.
                this._fxSeam.addChild(sp, 0);
                this._waveBars.push(sp);
            }
        } catch (ex) {
            cc.log('StackGameLayer: khong dung duoc pool song sang: ' + ex);
        }

        /*
         * TẤM CHE cũng là MỘT node duy nhất, vẽ lại bằng clear + _drawBlock mỗi
         * cú khít (một lần một cú, KHÔNG phải mỗi khung hình — đó là điều làm
         * nên khác biệt giữa chỗ này và cái bẫy SIGSEGV).
         *
         * Bản trước dựng cc.DrawNode mới rồi hẹn `cc.sequence(delayTime,
         * callFunc(removeFromParent))`. Chú thích cũ ở đây ghi lại đúng một cái
         * bẫy JSB có thật: cc.removeSelf huỷ luôn đối tượng native trong khi
         * biến this._cover bên JS vẫn trỏ vào cái vỏ rỗng, cú đặt khối kế tiếp
         * gọi getParent() trên nó là ném "Invalid Native Object" ngay giữa
         * _place và ván đơ từ viên thứ hai. Node dựng sẵn không bao giờ bị huỷ
         * nên cả họ lỗi đó tuyệt chủng: tắt là setVisible(false), hết.
         *
         * Hẹn giờ tắt cũng không đi qua cc.action nữa mà là một BỘ ĐẾM
         * (_coverT), trừ dần trong update. Lý do: action gắn trên DrawNode dùng
         * lại thì mỗi lần khít phải stopAllActions rồi runAction một chuỗi mới,
         * tức vẫn cấp object mỗi cú; một phép trừ số thực thì không cấp gì cả.
         */
        this._cover = new cc.DrawNode();
        this._cover.setVisible(false);
        this._fxSeam.addChild(this._cover, 10);
        this._coverT = 0;
    },

    /** Tắt hết sóng + tấm che, GIỮ NGUYÊN node. Gọi ở đầu mỗi ván. */
    _waveReset: function () {
        var bars = this._waveBars || [];
        for (var i = 0; i < bars.length; i++) {
            bars[i].stopAllActions();
            bars[i].setVisible(false);
        }
        this._waveNext = 0;
        this._hideCover();
    },

    /** Tắt tấm che. An toàn khi gọi nhiều lần và khi pool chưa dựng. */
    _hideCover: function () {
        this._coverT = 0;
        if (!this._cover) return;
        this._cover.clear();
        this._cover.setVisible(false);
    },

    /** Nét kế tiếp trong pool, đã dọn action cũ. Vòng lại từ đầu khi hết. */
    _waveTake: function () {
        var bars = this._waveBars;
        if (!bars || !bars.length) return null;
        var sp = bars[this._waveNext % bars.length];
        this._waveNext = (this._waveNext + 1) % bars.length;
        sp.stopAllActions();
        return sp;
    },

    _wave: function (b, level) {
        var rings = stkWaveRings(this._combo);
        var y0 = level * STK_LEVEL_H;
        var hx = b.sx / 2, hz = b.sz / 2;
        var cx = this._W / 2 + (b.cx - b.cz) * STK_ISO_X;
        var cy = y0 - STK_LEVEL_H + (b.cx + b.cz) * STK_ISO_Y;   // MẶT ĐÁY

        // Bốn đỉnh mặt đáy, tính LỆCH so với tâm: trước, phải, sau, trái.
        // Ghi vào mảng dựng sẵn ở _initWavePool, không cấp mảng mới.
        var V = this._waveV;
        V[0][0] = (-hx + hz) * STK_ISO_X; V[0][1] = (-hx - hz) * STK_ISO_Y;
        V[1][0] = ( hx + hz) * STK_ISO_X; V[1][1] = ( hx - hz) * STK_ISO_Y;
        V[2][0] = ( hx - hz) * STK_ISO_X; V[2][1] = ( hx + hz) * STK_ISO_Y;
        V[3][0] = (-hx - hz) * STK_ISO_X; V[3][1] = (-hx + hz) * STK_ISO_Y;

        for (var r = 0; r < rings; r++) this._waveRing(cx, cy, V, r);

        // Bản sao viên gạch vừa đặt, vẽ ĐÈ lên vòng sóng để che nửa sau (xem
        // chú thích _fxSeam ở init). Sống đúng bằng vòng ngoài cùng: vòng r có
        // delay r*0,05 và thời lượng 0,34 + r*0,10, r lớn nhất là 2 -> 0,64 s;
        // lấy 0,8 s cho chắc. Cú đặt khối kế tiếp cũng tắt nó (xem _place).
        if (this._cover) {
            try {
                this._cover.clear();
                this._drawBlock(this._cover, b, level, STK_LEVEL_H);
                this._cover.setVisible(true);
                this._coverT = 0.8;
            } catch (ex) { this._hideCover(); }
        }
    },

    /**
     * Một vòng: bốn nét thẳng ghép thành hình thoi, cùng phóng to và mờ dần.
     *
     * Vòng càng ngoài (`r` càng lớn) thì đi xa hơn, nét mảnh hơn và nhạt hơn —
     * đúng như ảnh bản gốc: vòng trong cùng ôm sát mép khối và đậm nét, các
     * vòng ngoài loang rộng rồi tan.
     *
     * Bốn nét lấy từ pool (_waveTake) chứ không dựng mới, và kết thúc bằng
     * cc.callFunc(_stkHideNode) chứ KHÔNG cc.removeSelf — node phải còn đó cho
     * cú khít sau. Hàm tắt là một hàm dùng chung ở tầng file, không phải closure
     * dựng tại chỗ: closure mỗi nét là 600 closure một ván.
     */
    _waveRing: function (cx, cy, V, r) {
        var th = STK_WAVE_TH - r * 0.7;
        if (th < 1.6) th = 1.6;
        var op = 255 - r * 55;
        // Vòng trong cùng đi tới 1,34 lần bề rộng khối chứ không phải 1,10.
        //
        // 1,10 là ĐỨNG YÊN chứ không phải sóng: mặt khối rộng 450 px thì 10%
        // là 45 px chia đều bốn phía, mỗi cạnh nhích ra 22 px trong 0,34 giây —
        // dưới ngưỡng mắt đọc ra chuyển động, nên nó hiện thành một cái viền
        // trắng chớp một nhịp. Ở 1,34 cạnh đi được 76 px, thấy rõ là loang ra.
        var to = 1.34 + r * 0.46;      // hệ số phóng của vòng này
        var dur = 0.34 + r * 0.10;
        var delay = r * 0.05;

        for (var i = 0; i < 4; i++) {
            try {
                var a = V[i], c = V[(i + 1) % 4];
                var dx = c[0] - a[0], dy = c[1] - a[1];
                var len = Math.sqrt(dx * dx + dy * dy);
                if (len < 2) continue;
                var mx = (a[0] + c[0]) / 2, my = (a[1] + c[1]) / 2;

                var sp = this._waveTake();
                if (!sp) return;

                // + th để bốn góc khép kín: hai nét gặp nhau ở góc nhọn, cắt
                // đúng bằng chiều dài cạnh thì góc hở một khe bằng nửa bề dày.
                //
                // Đặt bề dài/dày bằng SCALE qua tỉ lệ đơn vị ghim lúc dựng pool,
                // y hệt việc makeBar(len + th, th) làm hồi còn dựng node mới.
                var sx0 = sp.stkUX * (len + th), sy0 = sp.stkUY * th;
                sp.setScaleX(sx0);
                sp.setScaleY(sy0);
                sp.setPosition(cx + mx, cy + my);
                sp.setRotation(-Math.atan2(dy, dx) * 180 / Math.PI);
                sp.setOpacity(op);
                sp.setVisible(true);

                // Phóng nét phải NHÂN vào tỉ lệ nền; truyền số tuyệt đối cho
                // cc.scaleTo là xoá luôn phép co và nét dài ra bằng cả ảnh gốc.
                sp.runAction(cc.sequence(
                    cc.delayTime(delay),
                    cc.spawn(cc.moveTo(dur, cc.p(cx + mx * to, cy + my * to)),
                             cc.scaleTo(dur, sx0 * to, sy0),
                             cc.fadeOut(dur)),
                    cc.callFunc(_stkHideNode)));
            } catch (ex) { /* thiếu ảnh thì bỏ vòng, không được làm hỏng ván */ }
        }
    },

    /**
     * Đếm ngược tấm che. Gọi từ update — chỉ có một phép trừ và một phép so
     * sánh, không cấp object nào.
     */
    _stepCover: function (dt) {
        if (this._coverT > 0) {
            this._coverT -= dt;
            if (this._coverT <= 0) this._hideCover();
        }
    },

    // ── HUD ─────────────────────────────────────────────────────────

    _initHUD: function () {
        var W = this._W, H = this._H;

        // Cỡ chữ cả HUD lên một bậc (#273). Màn thiết kế rộng 500 mà máy thật
        // 900 px, tức mọi thứ vẽ ra bị PHÓNG 1,8 lần — chữ cỡ 20 hiện ra 36 px
        // trên màn 6 inch là đọc được nhưng không "đọc lướt" được, mà cả ba
        // dòng này (điểm, mời chạm, kết thúc) đều là loại chữ liếc một cái phải
        // ra ngay. 84 / 44 / 34 / 30 là bộ đã đo cho vừa khung 500: dòng dài
        // nhất "TAP TO RESTART" 14 ký tự ở cỡ 34 rộng 14 * 34 * 0,62 = 295 px,
        // còn 205 px lề.
        this._scoreLbl = new ccui.Text('0', STK_FONT, 84);
        this._scoreLbl.setAnchorPoint(cc.p(0.5, 0.5));
        this._scoreLbl.setColor(cc.color(255, 255, 255));
        this.addChild(this._scoreLbl, 50);

        /*
         * KỶ LỤC GÓC PHẢI TRÊN — vương miện gốc + chữ, cùng một cụm với bảng
         * kết thúc ván (#272).
         *
         * Bản cũ là một dòng chữ trần cỡ 15, tức 27 px trên máy thật: nhỏ hơn
         * cả chữ trong thanh trạng thái Android, và không có gì cho biết con số
         * ấy nghĩa là gì ngoài bốn chữ cái BEST. Nay dùng ĐÚNG icon vương miện
         * (stk_crown, hàng gốc) mà bảng kết thúc ván đang dùng, cùng cỡ chữ 22 —
         * hai chỗ nói cùng một chuyện thì phải trông giống nhau.
         *
         * Neo PHẢI: cụm [vương miện][chữ] dựng trong một node đặt ở mép phải,
         * các con mang toạ độ ÂM lùi vào trong. Nhờ vậy kỷ lục lên từ 7 lên
         * 1234 thì cụm dài ra về bên TRÁI, mép phải không nhúc nhích.
         *
         * VƯƠNG MIỆN ĐỨNG TRƯỚC CHỮ, đúng thứ tự của sảnh và của bảng kết thúc
         * ván. Bản đầu đặt miện ở x = 0 (sát mép phải) và chữ lùi vào -34, ra
         * "BEST 1 ♛" trong khi hai chỗ kia là "♛ BEST 1" — cùng một thông tin
         * mà ba màn hình đọc theo hai chiều khác nhau. Vì chữ neo phải nên toạ
         * độ miện phụ thuộc bề rộng chữ, đặt trong _updateHUD sau mỗi setString.
         */
        this._bestHud = new cc.Node();
        this.addChild(this._bestHud, 50);
        this._layoutTopHud();

        try {
            this._hudCrown = STKAssets.makeIcon('crown', 26);
            this._hudCrown.setAnchorPoint(cc.p(1, 0.5));
            this._bestHud.addChild(this._hudCrown);
        } catch (ex) { this._hudCrown = null; }

        this._bestLbl = new ccui.Text('BEST 0', STK_FONT, 22);
        this._bestLbl.setAnchorPoint(cc.p(1, 0.5));
        this._bestLbl.setPosition(0, 0);
        this._bestLbl.setColor(cc.color(255, 255, 255));
        this._bestHud.addChild(this._bestLbl);

        /*
         * VÍ HIỆN NGAY TRONG VÁN (#216, dựng lại ở #531).
         *
         * Trước đây tiền chỉ hiện ở sảnh: người chơi khít liên tục cả ván mà
         * không hề thấy mình đang kiếm được gì, phải thua rồi ra sảnh mới biết.
         *
         * Từ #429 con số này ĐỨNG YÊN suốt ván rồi chạy một lượt duy nhất ở bảng
         * tổng kết: nhích 2 đơn vị mỗi cú khít vừa không ai kịp thấy (mắt còn
         * đang canh mép khối), vừa làm cú rót tiền cuối ván mất hết sức nặng.
         * Trong lúc chạy thì chuỗi lấy từ _walletShow chứ không từ hồ sơ — xem
         * _tickPayout.
         *
         * DÙNG THẲNG THẺ VÍ CỦA SẢNH (_stkWalletChip bên StackLobby.js) chứ
         * không ghép slot riêng nữa (#531). Bản #530 chồng hai stk_panel.png rồi
         * setScaleX kéo cho dài ra: ảnh gốc bo góc bán kính 36 trên khổ 128, kéo
         * ngang gấp ba gấp bốn là bốn góc tròn thành bốn hình elip dẹt — đúng
         * cái xấu anh chỉ ra. Thẻ của sảnh vẽ đa giác bo góc bằng DrawNode nên
         * dài bao nhiêu góc vẫn tròn đều, lại sẵn cả bộ stkSet / stkFlash /
         * stkShake / stkLand / stkTarget đã chỉnh tay ở sảnh.
         *
         * Gọi được hàm của file khác vì mọi file phần Stack khai hàm ở tầng
         * ngoài cùng nên nó thành biến toàn cục. StackGameLayer.js NẠP TRƯỚC
         * StackLobby.js, nhưng lúc _initHUD chạy thì cả bảy file đã nạp xong —
         * y như cú gọi stkRevivePopup ở _askRevive.
         *
         * Z LÊN 71 (#530): cụm này là ĐÍCH BAY của mấy viên kim cương cuối ván.
         * Z 50 nằm DƯỚI lớp phủ thua (z 70) nên đúng lúc rót tiền thì ví bị nền
         * mờ phủ tối, còn mấy viên đang bay ở z 72 thì sáng. 71 kẹp giữa hai số
         * đó: ví sáng nguyên trong khi lớp phủ vẫn dìm cái tháp.
         *
         * Thẻ dựng ở chỗ của SẢNH (mép phải, sát đỉnh màn) và từ #534 ván chơi
         * cũng để nó ĐÚNG chỗ ấy — cú dựng này đã ra toạ độ cuối cùng khi chưa có
         * banner. Vẫn phải có _layoutTopHud ở cuối _initHUD: banner về là cả cụm
         * phải tụt xuống, mà truyền `this._H` ở đây thì thẻ không biết gì về nó.
         */
        this._coinHud = null;
        try {
            if (typeof _stkWalletChip === 'function')
                this._coinHud = _stkWalletChip(this._W, this._H, STKProfile.coins());
        } catch (ex) { this._coinHud = null; }
        if (this._coinHud) this.addChild(this._coinHud, 71);

        // Chỗ chữ PERFECT xN bật ra do _layoutTopHud tính, không gán hằng ở đây
        // nữa — nó phải bám theo đáy ô điểm, mà ô điểm thì tụt xuống theo banner.
        // Xem _comboPop và _layoutTopHud.

        // Lớp phủ kết thúc ván. Nền mờ vẽ bằng ô vuông trắng GỐC của bản gốc
        // (white_8x8) kéo giãn — cc.Sprite thường nên setOpacity chạy thật,
        // khác hẳn DrawNode.
        this._overlay = new cc.Node();
        this._overlay.setVisible(false);
        this.addChild(this._overlay, 70);
        // Bảng tổng kết dựng lại mỗi lần thua, không dựng sẵn ở đây — số dòng
        // của nó đổi theo có thưởng kỷ lục hay không. Xem _showOverBoard.
        this._overBoard = null;

        // TẦNG RIÊNG CHO MẤY VIÊN KIM CƯƠNG BAY VỀ VÍ.
        //
        // Trên lớp phủ (z 70) để chúng không bị nền mờ nuốt, và là node RIÊNG
        // chứ không nhét vào _overlay: _overlay bị ẩn đi lúc chơi lại, mà node
        // ẩn thì action vẫn chạy tiếp — viên đang bay sẽ gọi callFunc làm ví nảy
        // giữa ván sau. Có node riêng thì _stopPayout quét sạch một nhát.
        this._payFx = new cc.Node();
        this.addChild(this._payFx, 72);

        // Nền mờ NHẠT thôi (70 chứ không 150). Bản gốc lúc thua không che gì cả:
        // cái tháp vừa xây vẫn đứng nguyên đó, chữ nằm đè lên nó — chính cái
        // tháp mới là phần thưởng cho ván vừa chơi. Che tối đi là lấy mất nó,
        // mà bỏ hẳn lớp mờ thì chữ trắng chìm vào mặt khối sáng màu.
        var dim = STKAssets.makeQuad(W, H);
        dim.setAnchorPoint(cc.p(0, 0));
        dim.setPosition(0, 0);
        dim.setColor(cc.color(0, 0, 0));
        dim.setOpacity(70);
        this._overlay.addChild(dim);

        /*
         * TRÊN DÒNG CHẠM LẠI CHỈ CÒN ĐÚNG MỘT DÒNG CHỮ (#429).
         *
         * Bản trước xếp BA khối chữ trong khoảng giữa ô điểm và dòng chạm lại:
         * title cỡ 44, dòng kỷ lục cỡ 22, rồi dòng chạm cỡ 34. Khoảng ấy không
         * đủ, và đây đúng là chỗ anh báo "text đè vào nhau". Làm phép trừ ra thì
         * thấy rõ, lấy màn 16:9 (H = 889) và banner cao ~69 đơn vị thiết kế:
         *
         *   đáy ô điểm  = H - 120 - 69 - 42 = 658
         *   dòng chạm   = 0,655 * H         = 582
         *   khoảng hở                       = 76 px
         *   cần chỗ     = title 52 + kỷ lục 26 = 78 px, chưa tính hở giữa hai dòng
         *
         * Mệnh đề co giãn cũ không cứu được vì nó có sàn `have < 44` — co tới
         * sàn rồi thì title vẫn chồm vào cả ô điểm lẫn dòng kỷ lục. Gốc rễ là
         * ĐẶT QUÁ NHIỀU THỨ VÀO CHỖ CHẬT NHẤT trên màn, trong khi nửa dưới dòng
         * chạm lại rộng mênh mông (582 px trống) mà chỉ có cái tháp.
         *
         * Nên dòng kỷ lục DỜI XUỐNG, vào thẳng đầu bảng tổng kết cùng với số
         * điểm — chỗ ấy vốn đã là bảng thống kê của ván, kỷ lục thuộc về đó hơn
         * là lơ lửng giữa hai dòng chữ. Xem _showOverBoard.
         *
         * Còn lại một title thì `ceilY` mới có nghĩa, và nó phải TRỪ CẢ BANNER:
         * ô điểm tụt xuống theo banner (xem _layoutTopHud) còn lớp phủ thì tính
         * một lần lúc dựng, hồi ấy banner chưa về nên b = 0. Vì thế _layoutTopHud
         * gọi lại _layoutOverlay mỗi lần chiều cao banner đổi.
         */
        this._overTitle = new ccui.Text('', STK_FONT, 44);
        this._overTitle.setAnchorPoint(cc.p(0.5, 0.5));
        this._overTitle.setColor(cc.color(255, 255, 255));
        this._overlay.addChild(this._overTitle);

        /*
         * DÒNG CHẠM LẠI, đặt ĐÚNG tung độ dòng "TAP TO START" của sảnh.
         *
         * stkTapY chứ không phải một con số gõ tay: sảnh (StackLobby, chỗ dựng
         * 'TAP TO START') đọc cùng hằng số ấy. Thua xong chữ hiện ra đúng chỗ
         * chữ mời chơi lúc vào — mắt không phải đi tìm, và cả vòng vào-ván /
         * thua / chơi lại khép kín ở một điểm duy nhất trên màn.
         *
         * Cỡ 34 cũng lấy của sảnh, cùng lý do.
         */
        this._overTap = new ccui.Text('TAP TO RESTART', STK_FONT, 34);
        this._overTap.setAnchorPoint(cc.p(0.5, 0.5));
        this._overTap.setPosition(W / 2, stkTapY(H));
        this._overTap.setColor(cc.color(255, 255, 255));
        this._overlay.addChild(this._overTap);
        // Nhịp thở y hệt "TAP TO START" ở sảnh — CÙNG một hàm, không phải hai
        // bản chép (#312). Xem stkBreathe trong StackDefs.js.
        stkBreathe(this._overTap);

        // Title đặt chỗ ở đây (b = 0); _layoutTopHud gọi lại khi banner về.
        this._layoutOverlay();

        this._hintLbl = new ccui.Text('TAP TO STOP', STK_FONT, 30);
        this._hintLbl.setAnchorPoint(cc.p(0.5, 0.5));
        this._hintLbl.setPosition(W / 2, Math.round(H * 0.18));
        this._hintLbl.setColor(cc.color(255, 255, 255));
        this.addChild(this._hintLbl, 50);

        /*
         * XẾP LẠI HUD LẦN CUỐI, SAU KHI ĐÃ DỰNG ĐỦ (#530).
         *
         * Đây là chỗ hỏng thật sự của lỗi "ví không thấy đâu, coin bay xuống
         * dưới rồi mất". Cú gọi _layoutTopHud ở trên nằm ngay sau _bestHud, tức
         * TRƯỚC lúc dựng _coinHud vài chục dòng — mà trong _layoutTopHud dòng
         * đặt ví có `if (this._coinHud)`, nên lượt ấy nó lặng lẽ bỏ qua.
         *
         * Đường cứu duy nhất là cú gọi lại từ CasualAds.attachBanner, và đường
         * ấy bịt: onEnter chốt `if (self._bannerH === h) return`, trong khi
         * _bannerH khởi tạo bằng 0 và lượt báo đầu tiên cũng là 0. Bằng nhau,
         * thoát sớm, không xếp lại. Quảng cáo về sau đó mới cứu được, mà máy tắt
         * banner hoặc no-fill thì không bao giờ về.
         *
         * Hệ quả hồi ấy: _coinHud nằm nguyên ở (0, 0) — GÓC DƯỚI TRÁI màn, và
         * _flyCoins đọc đúng toạ độ ấy làm đích, nên bảy viên kim cương cuối ván
         * bay XUỐNG đáy màn rồi tan — đúng như anh thấy.
         *
         * Từ #531 thẻ ví dựng sẵn ở chỗ của SẢNH, và từ #534 chỗ ấy CŨNG là chỗ
         * của bàn chơi, nên cú gọi này không còn cứu một cái ví lạc chỗ nữa. Vẫn
         * phải giữ, vì nó là đường DUY NHẤT dời được thẻ ví khi banner về: hàm
         * dựng thẻ nhận `this._H` chứ không nhận H trừ banner, mà lượt báo chiều
         * cao đầu tiên của attachBanner thì thoát sớm ở `if (self._bannerH === h)`.
         */
        this._layoutTopHud();
    },

    /**
     * Đặt lại tung độ dòng title của lớp phủ theo chiều cao banner hiện có.
     *
     * Chỉ có title phải tính: dòng chạm lại ghim ở stkTapY (bất biến dùng chung
     * với sảnh, xem StackLobby), còn bảng tổng kết thì mọc XUỐNG từ dòng chạm
     * nên nửa trên màn chật thế nào cũng không ảnh hưởng tới nó.
     *
     * `ceilY` là đáy ô điểm trừ 8 px hở, và ô điểm nằm ở H - 120 - b (cỡ 84 nên
     * nửa cao 42). Vượt trần thì title tụt xuống sát dòng chạm; sàn 34 = nửa cao
     * title (26) cộng 8 px hở, tức chạm sàn rồi thì hai dòng vẫn không lồng nhau.
     */
    _layoutOverlay: function () {
        if (!this._overTitle) return;
        var H = this._H, b = this._bannerH || 0;
        var tapY  = stkTapY(H);
        var ceilY = H - 120 - b - 42 - 8;
        var gap = 102;
        if (tapY + gap > ceilY) gap = Math.max(34, ceilY - tapY);
        this._overTitle.setPosition(this._W / 2, tapY + gap);
    },

    _updateHUD: function () {
        this._scoreLbl.setString('' + this._score);

        // Chữ neo PHẢI ở x = 0, vương miện lùi tiếp sang trái đúng bề rộng chữ
        // cộng 8 px hở. Bề rộng đo qua _txtW vì trên JSB getContentSize có lúc
        // trả 0 ngay sau setString — cùng một hàm với cụm kỷ lục trên bảng tổng
        // kết, để hai chỗ không bao giờ lệch cách đo.
        var bstr = 'BEST ' + this._best;
        this._bestLbl.setString(bstr);
        if (this._hudCrown) {
            this._hudCrown.setPositionX(-(this._txtW(this._bestLbl, bstr, 22) + 8));
        }

        /*
         * Ví: đọc thẳng từ hồ sơ chứ không giữ một bản đếm riêng trong ván. Giữ
         * bản riêng là dựng sẵn hai con số có thể lệch nhau, mà cái đúng thì
         * luôn là cái trong hồ sơ.
         *
         * NGOẠI LỆ DUY NHẤT là lúc bảng tổng kết đang rót tiền (#429): hồ sơ đã
         * nhận đủ tiền ngay từ _toGameOver, nhưng con số trên HUD phải CHẠY dần
         * lên cho khớp với mấy viên kim cương đang bay tới. `_walletShow` giữ
         * con số đang hiển thị trong quãng đó, và về null ngay khi rót xong —
         * nên ngoài quãng ấy thì vẫn chỉ có một nguồn sự thật. Xem _tickPayout.
         */
        if (this._coinHud) {
            this._coinHud.stkSet((this._walletShow === null || this._walletShow === undefined)
                                 ? STKProfile.coins() : this._walletShow);
        }

        this._hintLbl.setVisible(!this._hinted && this._state === 'playing');
    },

    /**
     * Ví nảy một cái. Gọi mỗi lần có một viên kim cương bay tới đích.
     *
     * Từ #531 việc này giao hẳn cho thẻ ví (stkLand: loé nền + giật thẻ + nhãn
     * nảy) — đúng bộ hiệu ứng đã chỉnh tay ở sảnh, khỏi nuôi hai bản khác nhau.
     */
    _bumpWallet: function () {
        if (this._coinHud && this._coinHud.stkLand) this._coinHud.stkLand();
    },

    /**
     * Dọn sạch cú rót tiền: tắt cờ chạy số, trả ví về đọc hồ sơ, gỡ mấy viên
     * đang bay giữa đường.
     *
     * Gọi từ _reset (ván mới) và từ _setOverlay lúc tắt lớp phủ. Phải có, vì
     * người chơi hoàn toàn có thể chạm chơi lại NGAY khi số còn đang chạy: bỏ
     * lửng thì `_walletShow` kẹt lại ở một con số giữa đường và cái ví nói sai
     * suốt ván sau.
     */
    _stopPayout: function () {
        this._payRoll   = false;
        this._payWait   = 0;
        this._payT      = 0;
        this._walletShow = null;
        this._boardTotalLbl = null;
        if (this._payFx) this._payFx.removeAllChildren();
    },

    /**
     * Một khung của cú rót tiền cuối ván. Gọi từ update.
     *
     * Chạy số bằng nội suy tay trong update chứ không bằng cc.ActionInterval:
     * đổi chữ phải qua setString, mà cocos không có action nào làm việc đó. Đây
     * đúng lối GalaxyWingLobby._tickCoinRoll (và BlockBlast, Onet chép lại) nên
     * bốn game casual chạy số cùng một nhịp, cùng một đường cong.
     *
     * `_payWait` là quãng đứng yên đầu tiên: bảng vừa bật ra còn đang phóng to,
     * cho nó xong đã rồi mới rót — hai chuyển động chồng nhau thì mắt không kịp
     * bắt cái nào.
     */
    _tickPayout: function (dt) {
        if (!this._payRoll) return;
        if (this._payWait > 0) {
            this._payWait -= dt;
            return;
        }
        this._payT += dt;
        var k = this._payT / this._payDur;
        if (k > 1) k = 1;
        // easeOut bậc hai: vọt nhanh lúc đầu rồi chậm lại về đích, cùng đường
        // cong mà ba game casual kia đang dùng.
        var e = 1 - (1 - k) * (1 - k);
        var got = Math.round((this._payTo - this._payFrom) * e);

        this._walletShow = this._payFrom + got;
        if (this._boardTotalLbl) this._boardTotalLbl.setString('+' + got);
        this._updateHUD();

        if (k >= 1) {
            // Về null để ví lại đọc thẳng hồ sơ — hồ sơ đã đúng từ đầu, quãng
            // vừa rồi chỉ là phần nhìn.
            this._payRoll = false;
            this._walletShow = null;
            this._updateHUD();
        }
    },

    /**
     * PERFECT xN — chữ BẬT RA rồi bay lên tan đi (#308).
     *
     * ── VÌ SAO KHÔNG CÒN LÀ NHÃN THƯỜNG TRÚ ──────────────────────────
     *
     * Bản cũ là một ccui.Text đứng yên ở H - 190, mỗi cú khít chỉ đổi chuỗi:
     * "PERFECT x2" thành "PERFECT x3". Con số nhích một đơn vị trên một dòng
     * chữ đứng im là thứ mắt KHÔNG bắt được khi đang nhìn khối bay — phần
     * thưởng cho chuỗi khít coi như không tồn tại. Nay mỗi cú khít sinh một
     * chữ RIÊNG, bật ra rồi biến, nên cái mắt bắt được là CHUYỂN ĐỘNG chứ
     * không phải con số. Đổi lại là giữa hai cú khít không còn dòng nào ghi
     * chuỗi hiện tại — đúng như bản gốc, ở đó cũng không có bộ đếm thường trú.
     *
     * ── CÀNG CAO CÀNG TO, CÀNG NÓNG ──────────────────────────────────
     *
     * Chuỗi khít đo bằng STK_COMBO_MAX (8) — cùng cái trần mà tiếng động và
     * số vòng sóng đang dùng, nên ba thứ cùng lên tới đỉnh một lúc.
     *
     *   cỡ chữ  26 -> 46  (26 + f * 20)
     *   màu     vàng ấm (255, 235, 150) -> cam lửa (255, 96, 40)
     *
     * f = (combo - 2) / (STK_COMBO_MAX - 2): x2 là đáy thang (cú khít thứ hai
     * mới có chữ), x8 trở lên là kịch trần — trên nữa thì chữ tràn ra ngoài
     * màn thiết kế rộng 500 ("PERFECT x12" 11 ký tự cỡ 46 đã là 313 px).
     *
     * ── BÓNG ĐỔ, VÌ NỀN Ở ĐÂY LÀ NỀN GÌ CŨNG CÓ THỂ ──────────────────
     *
     * Anh báo "đôi khi perfect bị chìm vào nền", và đó không phải chuyện thỉnh
     * thoảng: chữ này đi từ vàng ấm sang cam lửa, còn dải nền của Stack đổi màu
     * theo skin và theo độ cao — có bảng màu đáy là (168, 219, 168) xanh nhạt,
     * có bảng ngả vàng cát. Chữ cam trên nền cát thì gần như biến mất, mà nó
     * lại là thứ chỉ hiện 0,9 giây nên không có cơ hội nhìn lần hai.
     *
     * Nên mỗi chữ là HAI bản chồng lên nhau trong một node bọc: bản tối lệch
     * (2, -2) nằm dưới, bản màu nằm trên. Không dùng enableOutline: nó là hàm
     * của Label bên dưới ccui.Text, có bản JSB không nối ra, mà lỗi loại đó thì
     * im lặng trong bản release. Hai node chữ thì chắc chắn chạy ở mọi bản.
     *
     * ── ĐỘNG TÁC ─────────────────────────────────────────────────────
     *
     * Vọt quá đà rồi rơi về: 0,35 -> 1,22 trong 0,10 s -> 1,00 (easeBackOut)
     * trong 0,12 s. Kèm một cú lắc nghiêng 4 nhịp -8 -> +6 -> -3 -> 0 độ chạy
     * SONG SONG với phần phóng to, tổng 0,22 s — bằng đúng thời gian phóng nên
     * chữ đứng thẳng lại đúng lúc nó dừng nở.
     *
     * Rồi nằm yên 0,30 s cho đọc, sau đó trôi XUỐNG 44 px, co còn 0,72 và mờ
     * dần trong 0,45 s.
     *
     * Xuống chứ không lên như bản cũ. Bản cũ cho chữ bay lên 70 px, tức là bay
     * THẲNG VÀO ô điểm — chỗ duy nhất trên nửa màn trên có thứ khác để đâm vào.
     * Đẩy chỗ xuất phát xuống thấp (xem _layoutTopHud) mà vẫn để nó bay lên thì
     * chỉ là hoãn cú va lại 0,45 giây. Trôi xuống thì nó rời xa ô điểm và tiến
     * về phía cái khối vừa đặt khít — cũng đúng chỗ mắt đang nhìn.
     *
     * Mờ bằng cc.fadeOut vốn không chắc chạy trên JSB (xem ghi chú ở sảnh), lại
     * còn phải truyền xuống hai node con nên cần setCascadeOpacityEnabled — cả
     * hai đều bọc try. Nên KHÔNG giao một mình nó việc làm chữ biến đi: có trôi
     * và co nhỏ chạy cùng, hỏng cái nào vẫn còn hai cái kia, và cc.removeSelf
     * mới là thứ dọn node.
     */
    _comboPop: function (combo) {
        if (combo < 2) return;
        try {
            var top = STK_COMBO_MAX > 2 ? (STK_COMBO_MAX - 2) : 1;
            var f = (combo - 2) / top;
            if (f > 1) f = 1;

            var size = Math.round(26 + f * 20);
            var col  = stkLerpColor([255, 235, 150], [255, 96, 40], f);
            var str  = 'PERFECT x' + combo;

            var wrap = new cc.Node();
            wrap.setPosition(this._W / 2, this._comboY);
            wrap.setScale(0.35);
            this.addChild(wrap, 50);

            var sh = new ccui.Text(str, STK_FONT, size);
            sh.setAnchorPoint(cc.p(0.5, 0.5));
            sh.setPosition(2, -2);
            sh.setColor(cc.color(18, 22, 38));
            wrap.addChild(sh, 0);

            var t = new ccui.Text(str, STK_FONT, size);
            t.setAnchorPoint(cc.p(0.5, 0.5));
            t.setPosition(0, 0);
            t.setColor(cc.color(col[0], col[1], col[2]));
            wrap.addChild(t, 1);

            try { wrap.setCascadeOpacityEnabled(true); } catch (ex1) {}

            wrap.runAction(cc.sequence(
                cc.scaleTo(0.10, 1.22).easing(cc.easeOut(2)),
                cc.scaleTo(0.12, 1.00).easing(cc.easeBackOut()),
                cc.delayTime(0.30),
                cc.spawn(cc.moveBy(0.45, cc.p(0, -44)),
                         cc.scaleTo(0.45, 0.72),
                         cc.fadeOut(0.45)),
                cc.removeSelf()));

            wrap.runAction(cc.sequence(
                cc.rotateTo(0.05, -8),
                cc.rotateTo(0.06, 6),
                cc.rotateTo(0.06, -3),
                cc.rotateTo(0.05, 0)));
        } catch (ex) { /* thiếu font thì bỏ chữ, không được làm hỏng ván */ }
    },

    /**
     * Bật/tắt lớp phủ kết thúc ván. Chuỗi rỗng là TẮT.
     *
     * Từ #429 hàm này chỉ còn lo title và phần dọn dẹp — số điểm với kỷ lục đã
     * dời vào bảng tổng kết (xem _showOverBoard), nên không còn cụm [vương
     * miện][chữ] nào phải đo và căn giữa ở đây.
     */
    _setOverlay: function (title) {
        // Kỷ lục góc phải trên ẨN đúng lúc bảng kết thúc bật lên, hiện lại khi
        // bảng tắt (#272). Cùng một con số in hai chỗ cùng lúc là một chỗ thừa —
        // và giờ chỗ kia là hàng đầu của bảng tổng kết.
        if (this._bestHud) this._bestHud.setVisible(!title);

        if (!title) {
            // Bảng dựng lại từ đầu mỗi lần thua (số dòng đổi theo có kỷ lục hay
            // không), nên tắt lớp phủ là dọn luôn nó đi. Xem _showOverBoard.
            if (this._overBoard) {
                this._overBoard.removeFromParent();
                this._overBoard = null;
            }
            // Chạm chơi lại giữa lúc số đang chạy là chuyện thường: cắt cú rót
            // ngay, không thì ví kẹt ở con số giữa đường suốt ván sau.
            this._stopPayout();
            this._overlay.setVisible(false);
            return;
        }

        this._overTitle.setString(title);
        // Banner có thể đã về từ lúc dựng lớp phủ tới giờ; đặt lại chỗ title
        // theo chiều cao banner HIỆN TẠI, không tin con số tính lúc khởi tạo.
        this._layoutOverlay();
        this._overlay.setVisible(true);
    },

    /**
     * Bề rộng thật của một khối chữ, có đường lui khi font chưa sẵn sàng.
     *
     * ccui.Text trên JSB đôi khi trả bề rộng 0 ngay sau setString (chưa dựng
     * xong ô chữ). Rơi vào đó thì ước lượng 0,62 * cỡ chữ cho mỗi ký tự — tỉ lệ
     * đo trên chính STK_FONT: chuỗi "BEST 100" cỡ 22 rộng 109 px, 109 / (8 * 22)
     * = 0,62. Lệch vài px còn hơn cụm chữ dồn cục về một bên.
     */
    _txtW: function (node, str, size) {
        var w = node ? node.getContentSize().width : 0;
        if (w > 0) return w;
        return Math.round(('' + str).length * size * 0.62);
    },

    /* ------------------------------------------------------------------- *
     * BẢNG TỔNG KẾT CUỐI VÁN — dựng lại toàn bộ ở #429
     *
     * ── VÌ SAO PHẢI CÓ ───────────────────────────────────────────────
     *
     * Ví ở sảnh chỉ nói "có bao nhiêu" chứ không nói "ván này được bao nhiêu",
     * còn con số trong ví góc màn thì nhích từng nhịp nhỏ giữa lúc người chơi
     * đang canh khối bay. Bảng này là chỗ DUY NHẤT trong game nói ra một ván
     * vừa rồi đáng bao nhiêu, và từ #429 nó cũng là chỗ duy nhất tiền vào ví
     * được nhìn thấy.
     *
     * ── BA THỨ PHẢI SỬA, VÀ SỬA THẾ NÀO ──────────────────────────────
     *
     * 1. NỀN MÉO. Bản trước dùng STKAssets.makePanel, tức kéo ảnh vuông
     *    128x128 bo góc r = 36 thành khung 300x132 bằng hai hệ số 2,34 và 1,03:
     *    cung tròn ở góc thành cung elip dẹt hẳn sang ngang. Nay dùng
     *    STKAssets.makeFrame — tự ghép 9-slice từ CHÍNH ảnh ấy nên cung bo giữ
     *    tròn ở mọi khổ.
     *
     * 2. CHỮ ĐÈ NHAU. Hai nguồn: (a) khoảng giữa ô điểm và dòng chạm lại chứa
     *    tới ba khối chữ nên trên màn 16:9 có banner là chồng nhau — chữa bằng
     *    cách dời dòng kỷ lục XUỐNG đây, xem chú thích ở _initHUD; (b) bảng chỉ
     *    hở 30 px dưới dòng "TAP TO RESTART", mà dòng ấy có nhịp thở phóng tới
     *    1,06 nên đáy nó chạm mép trên khung, và khung thì ở z cao hơn nên trùm
     *    lên chữ. Nay hở 46 px, đo từ nửa chiều cao chữ LÚC PHÌNH TO NHẤT.
     *
     * 3. CHỮ CHẠM VIỀN. Lề trong 16 px trên khung rộng 300 là hơi sát, mà dòng
     *    tổng cỡ 26 nằm trong ô cao 32 thì hộp chữ tràn cả xuống dưới ô. Nay lề
     *    22 px, ô cao hơn cỡ chữ ít nhất 12 px, và bề rộng nhãn/trị số ĐO THẬT
     *    rồi mới đặt: chật thì hạ cỡ nhãn chứ không để hai bên đâm vào nhau.
     *
     * ── TÁCH NGUỒN, KHÔNG LẤY HIỆU ───────────────────────────────────
     *
     * Ba dòng tiền đọc thẳng ba biến đã cộng dồn TẠI CHỖ PHÁT SINH:
     * _coinFromPerfect (mỗi cú khít, trong _place), _coinFromBlocks (chốt sổ,
     * trong _settleRun), _coinFromRecord (phá kỷ lục, trong _toGameOver). KHÔNG
     * có chỗ nào lấy hiệu ví trước/sau: ví còn nhận tiền từ điểm danh, nhiệm vụ
     * và quảng cáo x2, mà mấy đường ấy chạy được cả trong lúc bảng này đang
     * dựng — lấy hiệu là in ra một con số sai mà không có cách nào biết nó sai.
     *
     * Cả ba biến giờ đếm cho CẢ VÁN, kể cả phần trước khi hồi sinh (#429). Nên
     * bảng cũng không còn dòng "SINCE REVIVE" nào phải cảnh báo.
     *
     * Dòng NEW RECORD chỉ hiện khi có thưởng kỷ lục, nên bảng cao 2 hoặc 3 dòng
     * tiền. Vì số dòng đổi, bảng DỰNG LẠI mỗi lần thua chứ không dựng sẵn rồi
     * đổi chuỗi — mỗi ván một lần thì rẻ, còn dựng sẵn cho 3 dòng rồi ẩn một
     * dòng là để lại một khoảng hở giữa bảng.
     *
     * ── CHỖ ĐẶT ──────────────────────────────────────────────────────
     *
     * Treo dưới dòng "TAP TO RESTART" và mọc xuống. Nửa dưới màn chỉ có cái
     * tháp, mà bảng có nền đặc nên không cần nền trống. Không đẩy dòng TAP đi
     * chỗ khác: nó phải đứng đúng tung độ "TAP TO START" của sảnh (stkTapY).
     * Khung cao nhất 232 px, màn thấp nhất là 4:3 (H = 667, tapY = 437) thì đáy
     * khung còn ở 159 — không màn nào tràn đáy.
     *
     * ── BẪY JSB ──────────────────────────────────────────────────────
     *
     * Khung và đường kẻ đều là cc.Sprite thường (setColor/setOpacity chạy thật)
     * — KHÔNG dùng DrawNode: DrawNode ở game này chỉ được vẽ một lần rồi
     * setPosition, mà bảng này thì dựng lại mỗi ván. Bọc cả hàm trong try:
     * thiếu font hay thiếu ảnh thì mất bảng, không được kéo theo cả màn thua.
     * ------------------------------------------------------------------- */
    _showOverBoard: function (before, total) {
        if (this._overBoard) { this._overBoard.removeFromParent(); this._overBoard = null; }
        try {
            var perf = this._coinFromPerfect || 0;
            var blk  = this._coinFromBlocks  || 0;
            var rec  = this._coinFromRecord  || 0;

            var rows = [
                { lbl: 'PERFECT x' + (this._perfects || 0), val: perf },
                { lbl: 'BLOCKS '   + (this._score    || 0), val: blk  }
            ];
            if (rec > 0) rows.push({ lbl: 'NEW RECORD', val: rec });

            var W = this._W, H = this._H;
            // 336 là khung rộng nhất còn chừa 82 px lề mỗi bên trên màn thiết
            // kế rộng 500; màn hẹp hơn thì co theo W - 60.
            var pw = Math.min(W - 60, 336);
            var PADX = 22;                       // lề trong hai bên
            var padT = 16, padB = 18;
            var headH = 34, sepA = 15;           // hàng điểm + kỷ lục, rồi kẻ
            var rowH = 30, sepB = 17, totH = 42; // dòng tiền, kẻ, dòng tổng
            var ph = padT + headH + sepA + rows.length * rowH + sepB + totH + padB;

            // 46 = nửa chiều cao dòng "TAP TO RESTART" lúc nhịp thở phóng tới
            // 1,06 (34 * 1,2 / 2 * 1,06 = 22) cộng 24 px hở thật. Bản trước để
            // 30 nên đúng lúc chữ phình ra là mép khung liếm vào chân chữ.
            var boardY = stkTapY(H) - 46 - ph / 2;
            var wrap = new cc.Node();
            wrap.setPosition(W / 2, boardY);
            this._overBoard = wrap;
            this._overlay.addChild(wrap, 5);

            // Viền vàng = khung to hơn 7 px nằm dưới khung tối. Bán kính cộng
            // thêm 3 để cung ngoài đồng tâm với cung trong, không thì viền dày
            // ở cạnh mà mỏng dính ở góc.
            var rim = STKAssets.makeFrame(pw + 7, ph + 7, 25,
                                          cc.color(255, 206, 92), 205);
            wrap.addChild(rim, 0);
            var plate = STKAssets.makeFrame(pw, ph, 22,
                                            cc.color(20, 24, 40), 240);
            wrap.addChild(plate, 1);

            var xL = -pw / 2 + PADX, xR = pw / 2 - PADX;
            var inner = xR - xL;
            var y = ph / 2 - padT;

            /* HÀNG ĐẦU: SỐ ĐIỂM bên trái, KỶ LỤC bên phải.
             *
             * Đây là dòng vừa dời xuống từ lớp phủ. Đặt hai đầu chứ không xếp
             * dọc: cùng một loại thông tin (thành tích của ván) nên đọc ngang
             * một lượt, và tiết kiệm được 30 px chiều cao khung.
             *
             * Cụm kỷ lục neo PHẢI nên toạ độ vương miện phụ thuộc bề rộng chữ,
             * y hệt cụm ở góc phải trên màn (xem _updateHUD) — cùng một icon
             * stk_crown, cùng thứ tự [miện][chữ], để hai chỗ đọc ra là một.
             */
            var hy = y - headH / 2;
            var sstr = 'SCORE ' + (this._score || 0);
            var sc = new ccui.Text(sstr, STK_FONT, 19);
            sc.setAnchorPoint(cc.p(0, 0.5));
            sc.setPosition(xL, hy);
            sc.setColor(cc.color(255, 255, 255));
            wrap.addChild(sc, 2);

            var bstr = 'BEST ' + this._best;
            var bl = new ccui.Text(bstr, STK_FONT, 19);
            bl.setAnchorPoint(cc.p(1, 0.5));
            bl.setPosition(xR, hy);
            // Phá kỷ lục thì cả dòng này chuyển vàng — con số vừa đổi thì phải
            // có gì đó nói là nó vừa đổi.
            bl.setColor(rec > 0 ? cc.color(255, 226, 120) : cc.color(214, 224, 238));
            wrap.addChild(bl, 2);
            try {
                var cr = STKAssets.makeIcon('crown', 22);
                cr.setAnchorPoint(cc.p(1, 0.5));
                cr.setPositionX(xR - this._txtW(bl, bstr, 19) - 8);
                cr.setPositionY(hy);
                wrap.addChild(cr, 2);
            } catch (exc) { /* thiếu icon thì còn chữ, không sao */ }

            var lnA = STKAssets.makeQuad(inner, 2);
            lnA.setPosition(0, y - headH - sepA / 2);
            lnA.setColor(cc.color(255, 206, 92));
            lnA.setOpacity(90);
            wrap.addChild(lnA, 2);
            y -= headH + sepA;

            /* DÒNG TIỀN. Nhãn bên trái, trị số bên phải, ĐO CẢ HAI rồi mới đặt.
             *
             * Nhãn dài nhất thực tế là 'PERFECT x' cộng ba chữ số (cỡ 18 -> 134
             * px) còn trị số dài nhất là '+9999' (cỡ 20 -> 62 px), cộng lại 196
             * px trong lòng khung 292 px nên còn thừa. Nhưng vẫn đo: hôm nào
             * đổi câu chữ hay đổi thang tiền thì chỗ này tự hạ cỡ nhãn xuống
             * chứ không âm thầm cho hai đầu đâm vào nhau.
             */
            for (var i = 0; i < rows.length; i++) {
                var cy = y - rowH / 2;

                var vl = new ccui.Text('+' + rows[i].val, STK_FONT, 20);
                vl.setAnchorPoint(cc.p(1, 0.5));
                vl.setPosition(xR, cy);
                vl.setColor(cc.color(255, 232, 150));
                wrap.addChild(vl, 2);

                var lsz = 18;
                var lb = new ccui.Text(rows[i].lbl, STK_FONT, lsz);
                var room = inner - this._txtW(vl, '+' + rows[i].val, 20) - 14;
                var lw = this._txtW(lb, rows[i].lbl, lsz);
                if (lw > room && room > 0) {
                    lsz = Math.max(12, Math.floor(lsz * room / lw));
                    lb.setFontSize(lsz);
                }
                lb.setAnchorPoint(cc.p(0, 0.5));
                lb.setPosition(xL, cy);
                lb.setColor(cc.color(214, 224, 238));
                wrap.addChild(lb, 2);

                y -= rowH;
            }

            var lnB = STKAssets.makeQuad(inner, 2);
            lnB.setPosition(0, y - sepB / 2);
            lnB.setColor(cc.color(255, 206, 92));
            lnB.setOpacity(130);
            wrap.addChild(lnB, 2);
            y -= sepB;

            /* DÒNG TỔNG. Ô cao 42 cho chữ cỡ 30, tức hộp chữ (~36 px) còn hở 3
             * px mỗi phía — bản trước là cỡ 26 trong ô 32 nên hộp chữ tràn ra
             * ngoài ô và liếm vào lề dưới khung.
             */
            var ty = y - totH / 2;
            var ico = null;
            try {
                ico = STKAssets.makeIcon('diamond', 26);
                ico.setAnchorPoint(cc.p(0, 0.5));
                ico.setPosition(xL, ty);
                wrap.addChild(ico, 2);
            } catch (exi) { ico = null; }

            var tl = new ccui.Text('TOTAL', STK_FONT, 21);
            tl.setAnchorPoint(cc.p(0, 0.5));
            tl.setPosition(xL + (ico ? 32 : 0), ty);
            tl.setColor(cc.color(255, 255, 255));
            wrap.addChild(tl, 2);

            // Khởi hành từ '+0' rồi CHẠY lên: _tickPayout giữ tay nắm này và
            // đổi chuỗi mỗi khung. Con số đích không in ở đây — in ra rồi cho
            // nó chạy là hai lần nói cùng một chuyện, lần đầu tố cáo lần sau.
            var tv = new ccui.Text('+0', STK_FONT, 30);
            tv.setAnchorPoint(cc.p(1, 0.5));
            tv.setPosition(xR, ty);
            tv.setColor(cc.color(255, 214, 92));
            wrap.addChild(tv, 2);

            // Bật ra hơi quá đà rồi về — cùng nhịp với slot REVIVED, để bảng
            // này đọc ra là cùng một bộ giao diện.
            wrap.setScale(0.72);
            wrap.runAction(cc.sequence(
                cc.scaleTo(0.10, 1.06).easing(cc.easeOut(2)),
                cc.scaleTo(0.12, 1.00).easing(cc.easeBackOut())));

            /* MỞ CÚ RÓT TIỀN.
             *
             * `before` là ví TRƯỚC khi _toGameOver cộng tiền — hồ sơ lúc này đã
             * là con số đích rồi, nên phải nhận điểm khởi hành từ ngoài truyền
             * vào chứ không đọc lại được.
             *
             * 0,30 s đứng yên cho cú bật của khung xong đã; 0,85 s chạy số, kết
             * thúc gần đúng lúc viên kim cương cuối cùng đáp xuống ví (viên thứ
             * bảy khởi hành ở 0,66 và bay 0,52 s).
             */
            this._payFrom = before;
            this._payTo   = before + total;
            this._payT    = 0;
            this._payWait = 0.30;
            this._payDur  = 0.85;
            this._payRoll = (total > 0);
            this._walletShow = (total > 0) ? before : null;
            this._boardTotalLbl = tv;
            if (total > 0) this._flyCoins(boardY + ty);
        } catch (ex) {
            cc.log('StackGameLayer._showOverBoard: ' + ex);
        }
    },

    /**
     * MẤY VIÊN KIM CƯƠNG BAY TỪ DÒNG TỔNG VỀ VÍ.
     *
     * Chép lối GalaxyWingLobby._flyCoins (BlockBlast, Onet, Brick Quest cũng
     * chép từ đó) để bốn game casual có cùng một ngôn ngữ hình ảnh cho việc
     * "tiền vào ví". Hai chỗ khác đi:
     *
     *  - Đường bay là HAI CHẶNG cc.moveTo qua một điểm đỉnh, KHÔNG phải
     *    cc.bezierTo. JSB nuốt bezier — PocketSort đã trả giá cho chuyện này ở
     *    cả _goalFly lẫn _gemShower và ghi hẳn vào chú thích ở đó.
     *  - Bay ngược từ DƯỚI LÊN (bảng ở nửa dưới màn, ví ở góc trên phải) nên
     *    điểm đỉnh lấy theo max của hai đầu rồi cộng thêm, không lấy trung bình.
     *
     * Mỗi viên một điểm đỉnh và một nhịp khởi hành riêng: bảy viên cùng đường
     * bay thì trông như một viên duy nhất, mất hẳn cảm giác "một xấp tiền".
     *
     * Đây CHỈ LÀ PHẦN NHÌN — tiền đã vào hồ sơ từ _toGameOver. Nên hỏng một
     * viên (thiếu ảnh) hay hỏng cả bảy cũng không ai mất xu nào.
     */
    _flyCoins: function (fromY) {
        if (!this._payFx || !this._coinHud) return;
        var self = this;
        var sx = this._W / 2, sy = fromY;
        // Đích là VIÊN KIM CƯƠNG trên thẻ ví chứ không phải con số, và hỏi
        // thẳng thẻ (stkTarget) thay vì tự cộng trừ: thẻ mới là chỗ biết nó
        // đang đứng ở đâu sau khi banner đẩy HUD tụt xuống.
        var t = this._coinHud.stkTarget
                ? this._coinHud.stkTarget()
                : this._coinHud.getPosition();
        var tx = t.x, ty = t.y;

        for (var i = 0; i < 7; i++) {
            try {
                var sp = STKAssets.makeIcon('diamond', 26);
                sp.setPosition(sx, sy);
                sp.setOpacity(0);
                this._payFx.addChild(sp);
                var base = sp.getScale();
                var apex = cc.p(sx + (tx - sx) * (0.30 + i * 0.05),
                                Math.max(sy, ty) + 60 + i * 9);
                sp.runAction(cc.sequence(
                    cc.delayTime(0.30 + i * 0.06),
                    cc.spawn(cc.fadeTo(0.14, 255),
                             cc.moveTo(0.20, apex).easing(cc.easeSineOut()),
                             cc.scaleTo(0.20, base * 1.25).easing(cc.easeBackOut())),
                    cc.spawn(cc.moveTo(0.32, cc.p(tx, ty)).easing(cc.easeSineIn()),
                             cc.scaleTo(0.32, base * 0.5),
                             cc.rotateBy(0.32, 210)),
                    cc.callFunc(function () { self._bumpWallet(); }),
                    cc.removeSelf()));
            } catch (ex) { /* bớt một viên, không được làm hỏng màn thua */ }
        }
    },

    /**
     * BẢNG CHỚP GIỮA MÀN — chỗ duy nhất gọi là REVIVED.
     *
     * Bản cũ là một dòng chữ trần nằm giữa nền: đúng lúc nó hiện thì phía sau
     * là cái tháp nhiều màu, chữ vàng nhạt 30 px chìm nghỉm vào đó, mà nó lại
     * là thứ báo cho người chơi biết ván VẪN CÒN. Nên nay có SLOT NỀN cắt hẳn
     * chữ ra khỏi tháp, và có chuyển động để mắt bắt được.
     *
     * SLOT dựng bằng ba lớp stk_panel.png chồng nhau chứ không phải một khung
     * 9-slice: panel gốc là khối bo góc ĐẶC, kéo bằng setScaleX/Y thì lành,
     * còn ccui.Scale9Sprite trên JSB nuốt setOpacity nên cả lớp quầng sáng lẫn
     * lớp mờ dần đều hỏng. Ba lớp = quầng vàng loe rộng, viền vàng, rồi mặt tối
     * ở trên cùng — trừ nhau ra thành đường viền dày 4 px mà không cần ảnh viền.
     *
     * Bề ngang đo theo chữ (getContentSize) và có đường lui khi font chưa nạp
     * xong, giống cách _setOverlay tính ô BEST — cùng một cái bẫy: trên JSB
     * ccui.Text mới dựng trả về bề ngang 0 nếu font chưa sẵn sàng.
     *
     * Chuyển động, và vì sao KHÔNG giao cho mỗi cc.fadeOut: giống hệt ghi chú ở
     * _comboPop, fadeOut phải qua setCascadeOpacityEnabled mới xuống được node
     * con, mà cả hai đều không chắc chắn trên JSB. Nên còn phóng to vọt quá đà
     * lúc vào, co nhỏ lúc ra, và cc.removeSelf mới là thứ thật sự dọn node.
     * Vòng sáng (stk_ring) nở bung và mấy hạt stk_sparkle nhấp nháy đều là
     * cc.Sprite riêng, tự mờ lấy — hỏng lớp nào vẫn còn lớp khác.
     */
    _banner: function (str) {
        try {
            var wrap = new cc.Node();
            wrap.setPosition(this._W / 2, this._H / 2);
            wrap.setScale(0.55);
            this.addChild(wrap, 60);

            var t = new ccui.Text(str, STK_FONT, 34);
            t.setAnchorPoint(cc.p(0.5, 0.5));
            var tw = t.getContentSize().width;
            if (!(tw > 0)) tw = Math.round(str.length * 34 * 0.62);

            var w = Math.round(tw + 64), h = 64;

            // Vòng sáng nở bung — vẽ SAU cả slot nên nằm dưới cùng.
            var ring = STKAssets.makeRing(w * 0.8);
            ring.setColor(cc.color(255, 206, 92));
            ring.setOpacity(200);
            wrap.addChild(ring, 0);
            ring.runAction(cc.spawn(cc.scaleTo(0.55, ring.getScale() * 2.6),
                                    cc.fadeOut(0.55)));

            var glow = STKAssets.makePanel(w + 30, h + 26);
            glow.setColor(cc.color(255, 196, 70));
            glow.setOpacity(70);
            wrap.addChild(glow, 1);

            var rim = STKAssets.makePanel(w + 8, h + 8);
            rim.setColor(cc.color(255, 206, 92));
            rim.setOpacity(235);
            wrap.addChild(rim, 2);

            var plate = STKAssets.makePanel(w, h);
            plate.setColor(cc.color(20, 24, 40));
            plate.setOpacity(242);
            wrap.addChild(plate, 3);

            // Vệt sáng mảnh sát mép trên mặt tối: một nét thôi cũng đủ để cái
            // slot đọc ra mặt kính lồi thay vì miếng dán phẳng.
            var gloss = STKAssets.makeQuad(w - 22, 3);
            gloss.setPosition(0, h / 2 - 9);
            gloss.setColor(cc.color(255, 236, 170));
            gloss.setOpacity(70);
            wrap.addChild(gloss, 4);

            var sh = new ccui.Text(str, STK_FONT, 34);
            sh.setAnchorPoint(cc.p(0.5, 0.5));
            sh.setPosition(2, -2);
            sh.setColor(cc.color(12, 14, 26));
            wrap.addChild(sh, 5);

            t.setPosition(0, 0);
            t.setColor(cc.color(255, 226, 120));
            wrap.addChild(t, 6);

            // Bốn hạt lấp lánh bám hai đầu slot, lệch pha nhau cho khỏi nháy
            // đồng loạt. Cỡ 22 px trên hạt gốc 32 px nên không phóng ảnh lên.
            var sx = [-w / 2 - 4, w / 2 + 4, -w / 2 + 12, w / 2 - 12];
            var sy = [h / 2 - 6, -h / 2 + 6, -h / 2 - 4, h / 2 + 4];
            for (var i = 0; i < 4; i++) {
                var sp = STKAssets.makeSparkle(22, false);
                sp.setPosition(sx[i], sy[i]);
                sp.setColor(cc.color(255, 244, 190));
                sp.setOpacity(0);
                wrap.addChild(sp, 7);
                var base = sp.getScale();
                sp.runAction(cc.sequence(
                    cc.delayTime(0.05 + i * 0.07),
                    cc.spawn(cc.fadeTo(0.12, 235),
                             cc.scaleTo(0.12, base * 1.35).easing(cc.easeOut(2))),
                    cc.spawn(cc.fadeOut(0.45), cc.scaleTo(0.45, base * 0.5))));
            }

            try { wrap.setCascadeOpacityEnabled(true); } catch (ex1) {}

            wrap.runAction(cc.sequence(
                cc.scaleTo(0.11, 1.14).easing(cc.easeOut(2)),
                cc.scaleTo(0.12, 1.00).easing(cc.easeBackOut()),
                cc.delayTime(0.62),
                cc.spawn(cc.moveBy(0.38, cc.p(0, 30)),
                         cc.scaleTo(0.38, 0.84),
                         cc.fadeOut(0.38)),
                cc.removeSelf()));
        } catch (ex) { /* thiếu font/ảnh thì bỏ bảng, không được làm hỏng ván */ }
    },

    // ── nhập ────────────────────────────────────────────────────────

    _initInput: function () {
        var self = this;
        this._listener = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: false,
            onTouchBegan: function (touch) {
                // Nút LOBBY nằm góc trên trái và có listener riêng đăng ký SAU
                // nên nó bắt trước; ở đây chỉ cần loại vùng đó ra cho chắc.
                var loc = touch.getLocation();
                if (loc.x < 110 && loc.y > self._H - 50) return false;

                if (self._state === 'playing') { self._place(); return true; }
                // 'over' -> KHÔNG _reset() thẳng nữa (#439): xin quảng cáo chèn
                // trước, ván mới dựng trong callback. Xem _replayFromOverlay.
                if (self._state === 'over')  { self._replayFromOverlay(); return true; }
                // 'waitad': đang chờ quảng cáo bật lên, bảng tổng kết vẫn đứng đó.
                // 'waiting': khối vừa rơi xong, đang hỏi/đang chiếu quảng cáo hồi
                // sinh, hoặc đang trong mấy khung _afterAd hoãn lại (#532).
                //
                // Nuốt chạm chứ không trả false — trả false là chạm rơi xuống
                // listener của menu bên dưới.
                if (self._state === 'waitad' || self._state === 'waiting') return true;
                return false;
            }
        });
        cc.eventManager.addListener(this._listener, this);
    },

    /**
     * Nút "< LOBBY" + phím back cứng đều đưa về SẢNH Stack.
     *
     * KHÔNG dùng _addBackButton chung: nó bật popup "EXIT GAME?" rồi rời hẳn khỏi
     * game về danh sách casual. Stack có sảnh riêng (ví coin, điểm danh, nhiệm vụ
     * ngày, mười ba skin), nên văng thẳng ra danh sách là mất một bậc điều hướng
     * — muốn đổi skin phải tải lại cả game, tốn thêm một quảng cáo xen kẽ. Brick
     * Quest và Galaxy Wing đã sửa đúng như vậy; đây là bản sao cùng cách làm.
     *
     * Phím back cứng phải NUỐT sự kiện: listener của menu (fixed priority 1) vẫn
     * còn sống và sẽ bật popup thoát app nếu để sự kiện chạy tiếp.
     */
    _initBackToLobby: function () {
        var self = this, H = this._H;
        var bw = 96, bh = 34, bx = 8, baseY = H - bh - 8, by = baseY;

        var dn = new cc.DrawNode();
        dn.drawSolidRect(cc.p(bx, by), cc.p(bx + bw, by + bh), cc.color(0, 0, 0, 90));
        dn.drawPoly([cc.p(bx, by), cc.p(bx + bw, by),
                     cc.p(bx + bw, by + bh), cc.p(bx, by + bh)],
                    cc.color(0, 0, 0, 0), 1.5, cc.color(255, 255, 255, 190));
        this.addChild(dn, 100);

        var lbl = new ccui.Text('< LOBBY', STK_FONT, 15);
        lbl.setAnchorPoint(cc.p(0.5, 0.5));
        lbl.setPosition(bx + bw / 2, by + bh / 2);
        lbl.setColor(cc.color(255, 255, 255));
        this.addChild(lbl, 101);

        var touch = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (t) {
                var loc = t.getLocation();
                if (loc.x >= bx && loc.x <= bx + bw && loc.y >= by && loc.y <= by + bh) {
                    self._quitToLobby();
                    return true;
                }
                return false;
            }
        });
        cc.eventManager.addListener(touch, this);

        // Tay nắm để _layoutTopHud đẩy nút xuống dưới banner. Bắt buộc phải đi
        // đường này chứ không setPosition từ ngoài: ô chạm ở trên đọc `by` từ
        // closure, dời riêng hình thì nút hiện một nơi mà bấm được một nẻo — và
        // chỗ bấm cũ giờ là banner, tức mỗi cú bấm nhầm là một click quảng cáo rác.
        // Dời hình bằng setPositionY của node (hình đã nằm sẵn trong buffer), còn
        // `by` thì gán lại cho ô chạm đi theo.
        this._lobbyBtn = {
            setTopInset: function (dy) {
                dy = dy || 0;
                dn.setPositionY(-dy);
                lbl.setPositionY(baseY + bh / 2 - dy);
                by = baseY - dy;
            }
        };

        var key = cc.EventListener.create({
            event: cc.EventListener.KEYBOARD,
            onKeyReleased: function (code, ev) {
                if (code === cc.KEY.back || code === cc.KEY.backspace || code === cc.KEY.escape) {
                    self._quitToLobby();
                    if (ev && ev.stopPropagation) ev.stopPropagation();
                }
            }
        });
        cc.eventManager.addListener(key, this);
    },

    /**
     * Ra sảnh: ĐỔI LỚP CON trong chính scene đang chạy.
     *
     * Bản trước chạy `cc.director.runScene(new StackGameScene())` — đổi cả cảnh
     * để về đúng cái sảnh vốn nằm sẵn trong cảnh này. Cái giá là một cú chuyển
     * cảnh nhìn thấy được (cocos huỷ cảnh cũ, dựng cảnh mới, khung hình giữa hai
     * cảnh là màn xoá trống) cộng một lượt dựng lại toàn bộ listener của
     * BaseUI/menu. Nay đi qua scene._swap, cùng đường với lúc vào ván.
     */
    _quitToLobby: function () {
        if (this._leaving) return;
        this._leaving = true;
        if (this._scene && this._scene.backToLobby) { this._scene.backToLobby(); return; }
        cc.director.runScene(new StackGameScene());
    },

    // ── lưu trữ ─────────────────────────────────────────────────────

    _loadInt: function (key, def) {
        try { var raw = cc.sys.localStorage.getItem(key); return raw ? (parseInt(raw, 10) || def) : def; }
        catch (ex) { return def; }
    },
    _saveInt: function (key, v) {
        try { cc.sys.localStorage.setItem(key, '' + v); } catch (ex) {}
    },
    _loadCareer: function () {
        var c = { games: 0, blocks: 0, combo: 0 };
        try {
            var raw = cc.sys.localStorage.getItem(STK_CAREER_KEY);
            if (raw) {
                var o = JSON.parse(raw);
                if (typeof o.games === 'number')  c.games = o.games;
                if (typeof o.blocks === 'number') c.blocks = o.blocks;
                if (typeof o.combo === 'number')  c.combo = o.combo;
            }
        } catch (ex) {}
        return c;
    },
    _saveCareer: function () {
        try { cc.sys.localStorage.setItem(STK_CAREER_KEY, JSON.stringify(this._career)); }
        catch (ex) {}
    },

    /* ------------------------------------------------------------------- *
     * BANNER Ở MÉP TRÊN
     *
     * Stack là game chạm-bất-kỳ-đâu: nghe TOUCH trên cả màn, không có nút nào để
     * bấm trượt. Nên chỗ đặt banner không quyết bởi vùng chạm mà bởi cái gì bị
     * CHE — và ở game này thứ không được che là mặt trên khối đang bay, vì canh
     * mép khối chính là toàn bộ luật chơi.
     *
     * Neo TRÊN (theo quy ước chung, xem chú thích ở CasualAds.attachBanner) là
     * an toàn cho Stack: khối bay ở quanh _topY = 0,44 chiều cao màn, tính từ
     * dưới lên, tức luôn nằm dưới nửa trên. Chỉ có hai nhãn HUD nằm trong vùng
     * banner ăn vào, và cả hai đều đẩy xuống được.
     *
     * Neo DƯỚI thì hỏng: đáy màn là nơi tháp chạy xuống, che vào đó là mất cảm
     * giác tháp cao lên — thứ duy nhất game này bán.
     * ------------------------------------------------------------------- */
    _layoutTopHud: function () {
        var W = this._W, H = this._H, b = this._bannerH || 0;
        var scoreY = H - 120 - b;
        if (this._scoreLbl) this._scoreLbl.setPosition(W / 2, scoreY);
        /*
         * VÍ TRÊN, KỶ LỤC DƯỚI — đảo chỗ so với #531 (#534).
         *
         * ══ VÌ SAO ĐẢO ═════════════════════════════════════════════════════════
         *
         * Ngoài sảnh thẻ ví nằm SÁT ĐỈNH màn góc phải, ở đúng công thức
         *
         *     x = W - STK_WAL.mx        y = _stkTop(H) - STK_WAL.my
         *
         * (xem _buildUI bên StackLobby.js, và _stkTop chính là H trừ dải banner).
         * Bản #531 lại nhét ví xuống hàng dưới để nhường hàng trên cho cụm kỷ lục,
         * nên đi từ sảnh vào ván là con số tiền nhảy chỗ — mắt phải đi tìm lại.
         *
         * Nay ván chơi dùng NGUYÊN công thức của sảnh: cùng một đại lượng thì đứng
         * cùng một chỗ ở mọi màn hình. Cụm kỷ lục xuống hàng dưới, nó là thứ chỉ
         * liếc một lần đầu ván chứ không phải thứ theo dõi liên tục.
         *
         * ══ TOẠ ĐỘ ═════════════════════════════════════════════════════════════
         *
         * Thẻ ví neo GÓC DƯỚI TRÁI, khổ cố định 152 x 36, nên nó chiếm dải
         * x = [W-162, W-10] và y = [H-46-b, H-10-b].
         *
         * Cụm kỷ lục thì neo MÉP PHẢI (các con mang toạ độ âm lùi vào trong) và
         * neo GIỮA theo chiều dọc. Nên:
         *
         *   x = W - 10       ->  thẳng cột với mép phải thẻ ví, KHÔNG phải W - 14
         *                        của bản cũ: lề phải của ví là 10, hai cụm lệch
         *                        nhau 4 px là nhìn ra ngay.
         *   y = H - 69 - b   ->  đáy thẻ ví ở H-46-b, trừ 10 px hở, trừ tiếp nửa
         *                        chiều cao vương miện (26/2 = 13).
         *
         * Ô điểm nằm ở H-120-b, cỡ 84 nên đỉnh nó ở quãng H-78-b — vẫn dưới đáy
         * cụm kỷ lục (H-82-b). Mà hai thứ này cũng không đè nhau được: điểm canh
         * giữa màn, kỷ lục nép mép phải.
         *
         * Ví phải đi qua stkHome chứ KHÔNG setPosition trần: thẻ giữ homeX/homeY
         * trong closure cho đích xu bay (stkTarget) và cho cú rung (stkShake)
         * về đúng chỗ. Xem chú thích ở _stkWalletChip bên StackLobby.js.
         */
        if (this._bestHud) this._bestHud.setPosition(W - 10, H - 69 - b);
        if (this._coinHud && this._coinHud.stkHome)
            this._coinHud.stkHome(W - STK_WAL.mx, H - STK_WAL.my - b);

        /*
         * CHỮ PERFECT xN BÁM THEO ĐÁY Ô ĐIỂM, không đứng ở một hằng số.
         *
         * Đây là lỗi anh báo ("perfect bị đè vào số điểm") và anh đoán đúng
         * nguyên nhân. Bản cũ ghim this._comboY = H - 190 ngay trong _initHUD,
         * trong khi ô điểm nằm ở H - 120 - b và tụt xuống theo banner. Làm phép
         * trừ ra thì thấy nó hỏng từ trước cả khi có banner:
         *
         *   b = 0  : đáy ô điểm (cỡ 84, nửa cao 42) ở H-162, đỉnh chữ PERFECT
         *            cỡ 46 ở H-167 — hở đúng 5 px, tức là đã suýt chạm;
         *   b = 90 : đáy ô điểm xuống H-252 còn chữ PERFECT vẫn ở H-190,
         *            hai khối lồng hẳn vào nhau.
         *
         * Nay nó là ĐÁY Ô ĐIỂM TRỪ 74. 74 = nửa chiều cao chữ lúc bung to nhất
         * (cỡ 46 x 1,22 -> 28) cộng 46 px hở thật, nên dù ván có lên tới chuỗi
         * x8 chữ cũng không chạm ô điểm.
         */
        this._comboY = scoreY - 42 - 74;
        // Nút "< LOBBY" nằm cùng dải với banner ở góc trên trái. Có `if` vì lượt
        // gọi đầu tiên đi từ _initHUD, chạy TRƯỚC _initBackToLobby — lúc đó chưa
        // có tay nắm, mà cũng chưa cần: b = 0.
        if (this._lobbyBtn) this._lobbyBtn.setTopInset(b);
        // Lớp phủ thua cũng ăn theo banner: dòng GAME OVER treo dưới đáy ô điểm,
        // mà ô điểm vừa tụt xuống ở trên. Bản trước tính chỗ dòng ấy ĐÚNG MỘT
        // LẦN trong _initHUD, lúc b còn là 0 — quảng cáo về sau vài giây là chữ
        // đè vào ô điểm, và đó là nửa sau của lỗi "text đè" ở #429.
        this._layoutOverlay();
    },

    onEnter: function () {
        this._super();
        var self = this;
        CasualAds.attachBanner(this, 'Stack', function (h) {
            // Gọi ngay một lần lúc gắn (h thường là 0), rồi gọi LẠI khi quảng cáo
            // về sau 1-3 giây. Chốt "đổi thì mới xếp lại" để cú gọi lặp cùng một
            // trị số không kéo theo một lượt đặt lại vị trí vô ích mỗi vòng làm mới.
            if (self._bannerH === h) return;
            self._bannerH = h;
            self._layoutTopHud();
        });
    },

    onExit: function () {
        CasualAds.detachBanner(this);
        if (this._listener) { cc.eventManager.removeListener(this._listener); this._listener = null; }
        StackSoundEngine.stopAll();
        this._super();
    }
});
