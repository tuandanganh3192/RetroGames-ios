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
 * 2. KHỐI LÀ BA SPRITE VÂN BÁNH (bộ BÁNH NGỌT, Stack_dev 02/11). Mặt trên + hai mặt bên mỗi mặt một
 *    cc.Sprite kéo nghiêng bằng scale + skew lên đúng hình bình hành đẳng cự; vân lấy từ stk_cake.webp,
 *    vị theo skin (stkFlavorAt). Toàn bộ phép dựng nằm ở STKAssets.makeSlab / setSlab, sảnh dùng chung.
 *
 * 3. Bản DrawNode cũ (tô màu bảng gốc STK_PALETTES) đã bỏ; bảng màu còn trong StackDefs nhưng không còn
 *    nơi nào vẽ bằng nó.
 *
 * 4. KHÔNG DỰNG LẠI NODE MỖI KHUNG. Tháp tĩnh nằm trong _towerRoot, chỉ thêm một node lúc đặt khối; khối
 *    đang bay và từng mảnh đang rơi mỗi cái một node riêng, dựng đúng một lần rồi chỉ setPosition. Phép
 *    chiếu đẳng cự tuyến tính theo (cx, cz) nên đổi chỗ khối là TỊNH TIẾN thuần — xem _makeLive.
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
        // iOS dọc: vùng tai thỏ / Dynamic Island (đv thiết kế); mép trên dùng được của HUD / nút back / lớp kết ván = H - max(banner,
        // st) vì banner neo trên iOS báo chiều cao ĐÃ gồm vùng an toàn (AdsIOS measureBannerPx).
        // Android / portal cũ = 0 -> y như cũ. Nền + tháp (_topY) không đổi.
        this._st = stkSafeTop();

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

        // Nền tiệm bánh: MỘT ảnh tĩnh cho cả sảnh lẫn ván (bộ BÁNH NGỌT bỏ dải màu chạy + màn sao).
        this._bg = STKAssets.makeBg(this._W, this._H);
        this.addChild(this._bg, -30);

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
        //      _towerRoot (z 0)  <  _fxSeam (z 0, nạp sau)  <  _liveRoot (z 1)
        //
        // và trong _fxSeam, vẽ lại đúng viên gạch vừa đặt ĐÈ LÊN vòng sóng (xem
        // _wave: `cover`). Bản sao ấy trùng khít bản trong _towerRoot nên không
        // thấy gì khác, nhưng nó che nửa sau của vòng — giữ nguyên cảm giác
        // "sóng chui ra từ gầm gạch" của #275 mà không mất nửa trước.
        //
        // Cùng z 0 với _towerRoot nhưng nạp sau nên vẽ sau; vẫn dưới _liveRoot
        // (z 1) để khối đang bay không bị vệt sóng vắt ngang.
        this._fxUnder = new cc.Node();
        this._world.addChild(this._fxUnder, -1);
        this._towerRoot = new cc.Node();     // tháp đã đặt: mỗi tầng một node 3 sprite
        this._world.addChild(this._towerRoot, 0);
        this._slabs = [];
        this._fxSeam = new cc.Node();        // sóng khít + bản sao gạch che
        this._world.addChild(this._fxSeam, 0);
        this._liveRoot = new cc.Node();      // khối đang bay + mảnh đang rơi,
        this._world.addChild(this._liveRoot, 1);   // mỗi cái một node tầng bánh riêng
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

        this._towerRoot.removeAllChildren();
        this._slabs = [];
        this._liveRoot.removeAllChildren();
        this._curDn = null;
        this._fx.removeAllChildren();
        this._fxUnder.removeAllChildren();
        // _fxSeam KHÔNG quét sạch con: từ #247 nó chứa đúng cái pool sóng sáng
        // và tấm che, cả hai đều dựng một lần cho cả vòng đời lớp. Quét ở đây là
        // ván thứ hai không còn sóng nữa. Chỉ tắt chúng đi.
        this._waveReset();

        // Skin đang mặc quyết vòng vị bánh của từng tầng (stkFlavorAt). Bốc MỘT lần mỗi ván.
        var skin = STKProfile.selected();
        this._skin = skin;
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

        // Tầng 0 + hai tầng nền + đĩa đế: dựng bằng ĐÚNG hàm sảnh dùng (STKAssets.buildBase), nên chạm vào
        // chơi không một pixel nào xê dịch. Vân của mọi khối đo từ góc nhỏ nhất: ux = uz = 0 ở khối nền.
        this._tower = [{
            cx: 0, cz: 0, sx: STK_BASE, sz: STK_BASE, ux: 0, uz: 0, fl: stkFlavorAt(skin, 0)
        }];
        var base = STKAssets.buildBase(this._towerRoot, this._W, skin);
        for (var bi = 0; bi < base.length; bi++) this._slabs.push(base[bi]);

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

        this._sweep = stkSweep(axis === 'x' ? top.cx : top.cz);
        this._moveT = stkMoveTime(this._placed);
        this._t = 0;
        this._rev = false;

        this._cur = {
            cx: axis === 'x' ? this._sweep.from : top.cx,
            cz: axis === 'x' ? top.cz : this._sweep.from,
            sx: top.sx, sz: top.sz,
            // Tầng mới là lớp bánh MỚI: vân lấy tạm theo khối dưới (luôn hợp lệ vì cùng cỡ).
            ux: top.ux, uz: top.uz,
            fl: stkFlavorAt(this._skin, this._tower.length), axis: axis
        };
        this._curDn = this._makeLive(this._cur, this._tower.length);
        this._moveLive(this._curDn, this._cur.cx, this._cur.cz, 0, 0);
    },

    /**
     * Một khối "sống" (đang bay hoặc đang rơi) = MỘT node tầng bánh dựng ĐÚNG MỘT LẦN.
     *
     * Dựng ở tâm (0, 0) rồi tịnh tiến bằng setPosition: phép chiếu đẳng cự tuyến tính theo (cx, cz), dời
     * khối đi (dcx, dcz) là dời cả bốn đỉnh đúng một véc-tơ.
     */
    _makeLive: function (b, level) {
        var node = STKAssets.makeSlab();
        STKAssets.setSlab(node, { cx: 0, cz: 0, sx: b.sx, sz: b.sz, ux: b.ux, uz: b.uz, fl: b.fl },
                          level, STK_LEVEL_H, this._W);
        this._liveRoot.addChild(node);
        return node;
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

        // Vân đi theo khối: phần giữ lại mang đúng mảng vân nó đang mang lúc bay (xem STKAssets.setSlab).
        var cMin = c - ((axis === 'x') ? cur.sx : cur.sz) / 2;
        var cU = (axis === 'x') ? cur.ux : cur.uz;
        var keepU = this._texU(cU + (r.center - size / 2 - cMin), size);
        var blk = {
            cx: (axis === 'x') ? r.center : top.cx,
            cz: (axis === 'x') ? top.cz : r.center,
            sx: (axis === 'x') ? size : top.sx,
            sz: (axis === 'x') ? top.sz : size,
            ux: (axis === 'x') ? keepU : cur.ux,
            uz: (axis === 'x') ? cur.uz : keepU,
            fl: cur.fl
        };
        var level = this._tower.length;
        this._tower.push(blk);

        // Tắt bản sao gạch của cú khít TRƯỚC ngay khi có viên mới. Nó nằm trên
        // _towerRoot, mà viên mới thì vẽ VÀO _towerRoot — để nguyên là mặt trên
        // viên cũ vẽ đè lên mặt bên viên mới, hở ra một mảng màu sai suốt hơn
        // nửa giây. Vòng sóng cũ vẫn bay tiếp, chỉ mất tấm che.
        this._hideCover();
        this._addSlab(blk, level);

        // Khối bay thôi làm khối bay: gỡ node của nó TRƯỚC khi dựng mảnh thừa,
        // không thì trong đúng khung này màn hình có hai bản chồng nhau.
        this._dropCurDn();

        if (r.state === 'cut') {
            var offU = this._texU(cU + (r.offCenter - r.offSize / 2 - cMin), r.offSize);
            var off = {
                cx: (axis === 'x') ? r.offCenter : cur.cx,
                cz: (axis === 'x') ? cur.cz : r.offCenter,
                sx: (axis === 'x') ? r.offSize : cur.sx,
                sz: (axis === 'x') ? cur.sz : r.offSize,
                ux: (axis === 'x') ? offU : cur.ux,
                uz: (axis === 'x') ? cur.uz : offU,
                fl: cur.fl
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
            b: { cx: cur.cx, cz: cur.cz, sx: cur.sx, sz: cur.sz, ux: cur.ux, uz: cur.uz, fl: cur.fl },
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
        this._setOverlay(isBest ? 'rec' : 'over');
        // Dựng bảng TRƯỚC _updateHUD: bảng ghim con số ví hiển thị về `before`,
        // còn _updateHUD là chỗ đọc con số ấy ra nhãn.
        this._showOverBoard(before, total);
        this._updateHUD();
        this._overIn(isBest);
    },

    /**
     * HOẠT CẢNH VÀO của lớp kết ván (anh 05/11, STK_FX): chữ ảnh NEW RECORD / GAME OVER bung lên từ chân chữ + hiện
     * dần; kỷ lục thì thêm vòng loé + chùm hạt và hạt lấp lánh thỉnh thoảng nháy quanh chữ (thua thường thì không —
     * khoảnh khắc buồn, chỉ bung); điểm to bung + chạy từ 0. Chỉ đụng scale / độ mờ của node dựng sẵn (vị trí do
     * _layoutOverlay giữ: banner về muộn vẫn đúng chỗ). Không chặn chạm: chạm chơi lại được ngay.
     */
    _overIn: function (isBest) {
        var F = STK_FX;
        var title = isBest ? this._overRec : this._overOver, k = isBest ? this._overRecK : this._overOverK;
        title.stopAllActions();
        title.setScale(k * F.overFrom);
        title.setOpacity(0);
        title.runAction(cc.spawn(
            cc.fadeTo(0.12, 255),
            cc.sequence(cc.scaleTo(0.16, k * 1.1).easing(cc.easeOut(2)),
                        cc.scaleTo(0.12, k).easing(cc.easeBackOut()))));
        if (isBest) {
            // tâm chữ NEW RECORD cao ~66 trên chân chữ (t_rec 350 x 132)
            stkRingFlash(this._overFxB, 0, 66, 330, 0.12, 0);
            stkSparkBurst(this._overFx, 0, 66, 8, 200, 28, 0.14, 0);
            _stkTwinkles(this._overFx, [[-150, 98, 24, 0.7, 1.4], [158, 40, 20, 1.2, 1.6], [-122, 10, 16, 1.7, 1.8],
                                        [126, 118, 18, 2.2, 1.5]], 0);
        }
        var sc = this._overScore;
        sc.stopAllActions();
        sc.setScale(0.5);
        sc.runAction(cc.sequence(cc.delayTime(F.overScore),
                                 cc.scaleTo(0.14, 1.12).easing(cc.easeOut(2)),
                                 cc.scaleTo(0.12, 1.0).easing(cc.easeBackOut())));
        stkCount(this._overCounts, sc, this._score || 0, F.overScore, F.overCountT);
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
            this._stepCover(dt);
            if (this._state === 'playing' && this._cur) {
                this._stepBlock(dt);
                this._moveLive(this._curDn, this._cur.cx, this._cur.cz, 0, 0);
            }
            this._stepOffcuts(dt);
            this._tickPayout(dt);
            stkTickCounts(this._overCounts, dt);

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
     * Thêm một tầng đã đặt vào tháp. Node thêm sau vẽ sau, nên mặt bên tầng N đè lên mặt trên tầng N-1 —
     * đúng thứ tự cũ của DrawNode vẽ dồn.
     *
     * Tầng trôi hẳn xuống dưới đáy màn thì gỡ: một ván 200 tầng là 600 sprite nếu giữ hết. Mặt trên tầng L ở
     * tung độ màn topY + (L - cam) * LH, thân và góc trước thòi xuống thêm ~LH + 115 px, nên dưới mức
     * cam - (topY + 170) / LH là chắc chắn khuất (dư thêm 2 tầng cho cú camera đuổi).
     */
    _addSlab: function (b, level) {
        var node = STKAssets.makeSlab();
        STKAssets.setSlab(node, b, level, STK_LEVEL_H, this._W);
        this._towerRoot.addChild(node);
        this._slabs.push({ node: node, level: level });

        var minL = level - Math.ceil((this._topY + 170) / STK_LEVEL_H) - 2;
        while (this._slabs.length && this._slabs[0].level < minL) {
            var old = this._slabs.shift();
            if (old.node && old.node.getParent()) old.node.removeFromParent();
        }
    },

    /** Toạ độ vân (0..3) hợp lệ cho khối cỡ `size`: nở ra (combo >= 4) có thể đẩy nó tràn mép ô. */
    _texU: function (u, size) {
        if (u > STK_BASE - size) u = STK_BASE - size;
        if (u < 0) u = 0;
        return u;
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
         * TẤM CHE: MỘT node tầng bánh dựng sẵn cho cả vòng đời lớp, mỗi cú khít chỉ đặt lại hình (setSlab)
         * rồi bật lên — không cấp node nào giữa ván. Tắt là setVisible(false), hẹn giờ bằng bộ đếm _coverT.
         */
        this._cover = STKAssets.makeSlab();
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
                STKAssets.setSlab(this._cover, b, level, STK_LEVEL_H, this._W);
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

    /*
     * HUD + MÀN KẾT VÁN theo mockup BÁNH NGỌT (anh duyệt 02/11). Mọi toạ độ đo trên mockup 1024 px rộng
     * (x 0,48828 ra đơn vị thiết kế) và tính TỪ MÉP TRÊN dùng được (H trừ banner) — đặt ở _layoutTopHud /
     * _layoutOverlay để banner về muộn vẫn kéo cả cụm xuống đúng.
     *
     *   điểm         cỡ 92, trắng viền nâu 4, tâm cách mép trên 122
     *   BEST         vương miện + "BEST n" cỡ 22, canh PHẢI ở x 476, cách mép trên 77
     *   PERFECT xN   nơ hồng 150x39 dưới tâm điểm 61, chữ trắng cỡ 20
     *   kết ván      chữ ảnh NEW RECORD / GAME OVER rộng 350, chân chữ cách mép trên 149; điểm to vàng cỡ
     *                128 tâm 193; thẻ tổng kết 332 rộng, đỉnh 251; TAP TO RESTART ở 0,092 H tính từ ĐÁY
     */
    _initHUD: function () {
        var W = this._W, H = this._H;

        this._scoreLbl = STKAssets.txt('0', 92, [255, 255, 255], 4);
        this.addChild(this._scoreLbl, 50);

        // Kỷ lục: node neo MÉP PHẢI, con mang toạ độ âm lùi vào trong — kỷ lục dài ra thì cụm mọc về trái.
        this._bestHud = new cc.Node();
        this.addChild(this._bestHud, 50);
        try {
            this._hudCrown = STKAssets.makeIcon('crown', 22.5);
            this._hudCrown.setAnchorPoint(cc.p(1, 0.5));
            this._bestHud.addChild(this._hudCrown);
        } catch (ex) { this._hudCrown = null; }
        // mockup: chữ trắng trơn (không viền) + vương miện nét trắng
        this._bestLbl = STKAssets.txt('BEST 0', 22, [255, 255, 255]);
        this._bestLbl.setAnchorPoint(cc.p(1, 0.5));
        this._bestHud.addChild(this._bestLbl);

        // Thẻ ví DÙNG CHUNG với sảnh (_stkWalletChip bên StackLobby.js): cùng chỗ, cùng hiệu ứng loé/giật/
        // chạy số. z 71: trên lớp kết ván (70) vì là đích bay của mấy quả anh đào cuối ván.
        this._coinHud = null;
        try {
            if (typeof _stkWalletChip === 'function')
                this._coinHud = _stkWalletChip(this._W, this._H, STKProfile.coins());
        } catch (ex2) { this._coinHud = null; }
        if (this._coinHud) this.addChild(this._coinHud, 71);

        // Lớp kết ván. KHÔNG phủ tối (mockup để nguyên tháp vừa xây làm nền), chữ nào cũng có viền nâu.
        this._overlay = new cc.Node();
        this._overlay.setVisible(false);
        this.addChild(this._overlay, 70);
        this._overBoard = null;

        // Tầng riêng cho mấy quả anh đào bay về ví — xem _stopPayout.
        this._payFx = new cc.Node();
        this.addChild(this._payFx, 72);

        // Chữ ảnh tiêu đề: hai sprite dựng sẵn, _setOverlay bật cái đúng.
        this._overRec = STKAssets.spW('t_rec', 350);
        this._overRec.setAnchorPoint(cc.p(0.5, 0));
        this._overlay.addChild(this._overRec, 2);
        this._overOver = STKAssets.spW('t_over', 350);
        this._overOver.setAnchorPoint(cc.p(0.5, 0));
        this._overlay.addChild(this._overOver, 2);
        // Cỡ gốc của hai chữ ảnh: hoạt cảnh vào (_overIn) bung về ĐÚNG số này dù lần trước bị cắt ngang.
        this._overRecK = this._overRec.getScale();
        this._overOverK = this._overOver.getScale();
        // Hai tầng hiệu ứng neo ở CHÂN chữ tiêu đề (_layoutOverlay dời theo banner): vòng loé SAU chữ (z 1), hạt lấp
        // lánh TRƯỚC chữ (z 4, dưới thẻ tổng kết z 5). Tắt lớp phủ là dọn sạch.
        this._overFxB = new cc.Node();
        this._overlay.addChild(this._overFxB, 1);
        this._overFx = new cc.Node();
        this._overlay.addChild(this._overFx, 4);
        this._overCounts = [];     // số đang chạy trên lớp kết ván (điểm to + từng dòng thưởng), update tick

        this._overScore = STKAssets.txt('0', 128, [255, 204, 56], 6);
        this._overlay.addChild(this._overScore, 3);

        this._overTap = STKAssets.txt('TAP TO RESTART', 31, [255, 255, 255], 4);
        this._overlay.addChild(this._overTap, 3);
        stkBreathe(this._overTap);

        this._layoutOverlay();

        this._hintLbl = STKAssets.txt('TAP TO STOP', 30, [255, 255, 255], 3);
        this._hintLbl.setPosition(W / 2, Math.round(H * 0.18));
        this.addChild(this._hintLbl, 50);

        // Xếp lại lần cuối sau khi đã dựng đủ (ví dựng sau cụm kỷ lục) — xem #530 trong lịch sử file.
        this._layoutTopHud();
    },

    /** Toạ độ lớp kết ván theo chiều cao banner hiện có. Thẻ tổng kết đặt trong _showOverBoard. */
    _layoutOverlay: function () {
        if (!this._overTap) return;
        var W = this._W, top = this._H - Math.max(this._bannerH || 0, this._st);
        this._overRec.setPosition(W / 2, top - 149);
        this._overOver.setPosition(W / 2, top - 149);
        if (this._overFx) { this._overFxB.setPosition(W / 2, top - 149); this._overFx.setPosition(W / 2, top - 149); }
        this._overScore.setPosition(W / 2, top - 193);
        this._overTap.setPosition(W / 2, Math.round(this._H * 0.092));
        if (this._overBoard) this._overBoard.setPosition(W / 2, top - 251);
    },

    _updateHUD: function () {
        this._scoreLbl.setString('' + this._score);

        // Chữ neo PHẢI ở x = 0, vương miện lùi tiếp sang trái đúng bề rộng chữ
        // cộng 12 hở (mockup: 24 px / 2,048). Bề rộng đo qua _txtW vì trên JSB getContentSize có lúc
        // trả 0 ngay sau setString — cùng một hàm với cụm kỷ lục trên bảng tổng
        // kết, để hai chỗ không bao giờ lệch cách đo.
        var bstr = 'BEST ' + this._best;
        this._bestLbl.setString(bstr);
        if (this._hudCrown) {
            this._hudCrown.setPositionX(-(this._txtW(this._bestLbl, bstr, 22) + 12));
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
        this._overCounts = [];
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
     * PERFECT xN — nơ hồng (mockup) bật ra dưới ô điểm rồi trôi xuống tan đi (#308).
     *
     * Mỗi cú khít một nơ RIÊNG: mắt bắt chuyển động chứ không bắt một con số đổi trên dòng đứng yên. Bật
     * 0,35 -> 1,18 -> 1,00 kèm lắc nghiêng, nằm yên 0,30 s, rồi trôi xuống 40 px + co + mờ; cc.removeSelf
     * mới là thứ dọn node (fadeOut qua cascade không chắc chạy trên JSB nên không giao một mình nó).
     */
    _comboPop: function (combo) {
        if (combo < 2) return;
        try {
            var wrap = new cc.Node();
            wrap.setPosition(this._W / 2, this._comboY);
            wrap.setScale(0.35);
            this.addChild(wrap, 50);

            var rib = STKAssets.spW('ribbon', 150 + Math.min(4, combo - 2) * 6);
            wrap.addChild(rib, 0);
            var t = STKAssets.txt('PERFECT x' + combo, 20, [255, 255, 255], 2, [196, 40, 86]);
            t.setPosition(0, 3);
            wrap.addChild(t, 1);
            try { wrap.setCascadeOpacityEnabled(true); } catch (ex1) {}

            wrap.runAction(cc.sequence(
                cc.scaleTo(0.10, 1.18).easing(cc.easeOut(2)),
                cc.scaleTo(0.12, 1.00).easing(cc.easeBackOut()),
                cc.delayTime(0.30),
                cc.spawn(cc.moveBy(0.45, cc.p(0, -40)),
                         cc.scaleTo(0.45, 0.72),
                         cc.fadeOut(0.45)),
                cc.removeSelf()));
            wrap.runAction(cc.sequence(
                cc.rotateTo(0.05, -6),
                cc.rotateTo(0.06, 5),
                cc.rotateTo(0.06, -2),
                cc.rotateTo(0.05, 0)));
        } catch (ex) { /* thiếu ảnh/font thì bỏ nơ, không được làm hỏng ván */ }
    },

    /**
     * Bật/tắt lớp kết ván. `kind` rỗng là TẮT, 'rec' = phá kỷ lục, 'over' = thua thường.
     * Lúc bật thì ẩn ô điểm + cụm kỷ lục góc trên (mockup kết ván chỉ còn ví) — điểm in to ở giữa rồi.
     */
    _setOverlay: function (kind) {
        if (this._bestHud) this._bestHud.setVisible(!kind);
        if (this._scoreLbl) this._scoreLbl.setVisible(!kind);

        if (!kind) {
            if (this._overBoard) {
                this._overBoard.removeFromParent();
                this._overBoard = null;
            }
            if (this._overFx) { this._overFx.removeAllChildren(); this._overFxB.removeAllChildren(); }
            this._stopPayout();
            this._overlay.setVisible(false);
            return;
        }

        this._overRec.setVisible(kind === 'rec');
        this._overOver.setVisible(kind !== 'rec');
        this._overScore.setString('' + (this._score || 0));
        this._layoutOverlay();
        this._overlay.setVisible(true);
    },

    /**
     * Bề rộng thật của một khối chữ, có đường lui khi font chưa sẵn sàng.
     *
     * ccui.Text trên JSB đôi khi trả bề rộng 0 ngay sau setString (chưa dựng
     * xong ô chữ). Rơi vào đó thì ước lượng 0,62 * cỡ chữ cho mỗi ký tự — tỉ lệ
     * đo trên Fredoka đậm (STK_FONT): trung bình 0,60 * cỡ chữ. Lệch vài px còn hơn cụm chữ dồn cục.
     */
    _txtW: function (node, str, size) {
        var w = node ? node.getContentSize().width : 0;
        if (w > 0) return w;
        return Math.round(('' + str).length * size * 0.60);
    },

    /* ------------------------------------------------------------------- *
     * THẺ TỔNG KẾT CUỐI VÁN (#429, vẽ lại theo mockup bánh 02/11)
     *
     * Chỗ DUY NHẤT trong game nói một ván đáng bao nhiêu, và chỗ duy nhất tiền vào ví được nhìn thấy. Ba
     * dòng tiền đọc thẳng ba biến cộng dồn TẠI CHỖ PHÁT SINH (_coinFromPerfect / _coinFromBlocks /
     * _coinFromRecord), không lấy hiệu ví trước/sau.
     *
     * Toạ độ mockup (tính từ ĐỈNH thẻ, thẻ rộng 332 tâm giữa màn): dòng 61 / 96 / 130, kẻ 157, TOTAL 189,
     * đáy 227. Nhãn x 39 từ mép trái, trị số canh phải cách mép phải 35, quả anh đào giữa (tâm x 214 từ mép
     * trái; dòng TOTAL cỡ 35, anh đào 34 tâm x 195). Không có dòng NEW RECORD thì cả phần dưới kéo lên 34.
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
            var lift = (3 - rows.length) * 34;

            var W = this._W, top = this._H - Math.max(this._bannerH || 0, this._st);
            var CW = 332, CH = 227 - lift;
            // Gốc node = ĐỈNH GIỮA thẻ; con đặt theo toạ độ âm đi xuống, đúng cách đo trên mockup.
            var wrap = new cc.Node();
            wrap.setPosition(W / 2, top - 251);
            this._overBoard = wrap;
            this._overlay.addChild(wrap, 5);

            var card = STKAssets.slice3V('r_card', CW, CH);
            card.setPosition(0, -CH / 2);
            wrap.addChild(card, 0);

            var xL = -CW / 2 + 39, xR = CW / 2 - 35, xC = -CW / 2 + 214;
            var ink = STK_INK, F = STK_FX;
            this._overCounts = [];
            for (var i = 0; i < rows.length; i++) {
                var cy = -61 - i * 34.5;
                // Một dòng gom MỘT node (giữa thẻ, cao cy): các dòng nảy lên lần lượt, số mỗi dòng chạy từ 0 (anh 05/11).
                var rg = new cc.Node();
                rg.setPosition(0, cy);
                wrap.addChild(rg, 2);
                var lb = STKAssets.txt(rows[i].lbl, 24, ink);
                lb.setAnchorPoint(cc.p(0, 0.5));
                lb.setPosition(xL, 0);
                rg.addChild(lb, 0);
                var ch = STKAssets.makeIcon('cherry', 24);
                ch.setPosition(xC, 0);
                rg.addChild(ch, 0);
                var vl = STKAssets.txt('+' + rows[i].val, 24, ink);
                vl.setAnchorPoint(cc.p(1, 0.5));
                vl.setPosition(xR, 0);
                rg.addChild(vl, 0);
                var d = F.overRow0 + i * F.overRowStep;
                stkPopIn(rg, d, 0.5);
                stkCount(this._overCounts, vl, rows[i].val, d, F.overRowCount, '+');
            }

            var dv = STKAssets.spW('div', CW - 70);
            dv.setPosition(0, -157 + lift);
            wrap.addChild(dv, 1);

            var ty = -189 + lift;
            var tl = STKAssets.txt('TOTAL', 35, ink);
            tl.setAnchorPoint(cc.p(0, 0.5));
            tl.setPosition(xL, ty);
            wrap.addChild(tl, 2);
            var tc = STKAssets.makeIcon('cherry', 34);
            tc.setPosition(-CW / 2 + 195, ty);
            wrap.addChild(tc, 2);
            // Khởi hành từ '+0' rồi CHẠY lên: _tickPayout giữ tay nắm này và đổi chuỗi mỗi khung.
            var tv = STKAssets.txt('+0', 35, ink);
            tv.setAnchorPoint(cc.p(1, 0.5));
            tv.setPosition(xR, ty);
            wrap.addChild(tv, 2);

            wrap.setScale(0.72);
            wrap.runAction(cc.sequence(
                cc.scaleTo(0.10, 1.06).easing(cc.easeOut(2)),
                cc.scaleTo(0.12, 1.00).easing(cc.easeBackOut())));

            // MỞ CÚ RÓT TIỀN: `before` là ví TRƯỚC khi _toGameOver cộng (hồ sơ đã là con số đích).
            this._payFrom = before;
            this._payTo   = before + total;
            this._payT    = 0;
            this._payWait = 0.30;
            this._payDur  = 0.85;
            this._payRoll = (total > 0);
            this._walletShow = (total > 0) ? before : null;
            this._boardTotalLbl = tv;
            if (total > 0) this._flyCoins(top - 251 + ty, W / 2 - CW / 2 + 195);
        } catch (ex) {
            cc.log('StackGameLayer._showOverBoard: ' + ex);
        }
    },

    /**
     * MẤY QUẢ ANH ĐÀO BAY TỪ DÒNG TỔNG VỀ VÍ (makeIcon('diamond') nay ra quả anh đào).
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
    _flyCoins: function (fromY, fromX) {
        if (!this._payFx || !this._coinHud) return;
        var self = this;
        var sx = (fromX === undefined) ? this._W / 2 : fromX, sy = fromY;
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
     * NƠ CHỚP GIỮA MÀN — chỗ duy nhất gọi là REVIVED. Nơ hồng lớn (ribbon2) + chữ trắng viền, vòng loé
     * (vòng sáng vàng kem có sao + tim hồng, đường kính 200 nở ra 1,5 lần rồi tan) + bốn hạt lấp lánh;
     * bật vọt rồi trôi lên tan. Mỗi lớp là sprite riêng tự mờ, cc.removeSelf dọn node.
     */
    _banner: function (str) {
        try {
            var wrap = new cc.Node();
            wrap.setPosition(this._W / 2, this._H / 2);
            wrap.setScale(0.55);
            this.addChild(wrap, 60);

            var w = 330, h = 72;
            var ring = STKAssets.makeRing(200);
            ring.setOpacity(235);
            wrap.addChild(ring, 0);
            ring.runAction(cc.spawn(cc.scaleTo(0.6, ring.getScale() * 1.5).easing(cc.easeOut(2)),
                                    cc.fadeOut(0.6)));

            var rib = STKAssets.spW('ribbon2', w);
            wrap.addChild(rib, 1);
            var t = STKAssets.txt(str, 32, [255, 255, 255], 3, [196, 40, 86]);
            t.setPosition(0, 6);
            wrap.addChild(t, 2);

            var sx = [-w / 2 + 6, w / 2 - 6, -w / 2 + 40, w / 2 - 40];
            var sy = [h / 2 - 2, -h / 2 + 10, -h / 2, h / 2 + 4];
            for (var i = 0; i < 4; i++) {
                var sp = STKAssets.makeSparkle(26);
                sp.setPosition(sx[i], sy[i]);
                sp.setOpacity(0);
                wrap.addChild(sp, 3);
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
        } catch (ex) { /* thiếu font/ảnh thì bỏ nơ, không được làm hỏng ván */ }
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
                if (loc.x < 76 && loc.y > self._H - Math.max(self._bannerH || 0, self._st) - 76) return false;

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
        // Nút back tròn hồng (STK_BACK, anh 05/11 "to hơn và hợp theme hơn"): tâm (43, mép trên - 42,5), đường kính
        // 62,5; vùng chạm 76 x 76 quanh tâm. Cũ: nút "<" sẫm 41 tâm (40, -39).
        var B = STK_BACK, cx = B.x, baseY = H - this._st - B.y, cy = baseY, HR = B.hit / 2;
        var btn = STKAssets.spW('back', B.d);
        btn.setPosition(cx, cy);
        this.addChild(btn, 100);

        var touch = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (t) {
                var loc = t.getLocation();
                if (Math.abs(loc.x - cx) <= HR && Math.abs(loc.y - cy) <= HR) {
                    self._quitToLobby();
                    return true;
                }
                return false;
            }
        });
        cc.eventManager.addListener(touch, this);

        // Tay nắm để _layoutTopHud đẩy nút xuống dưới banner: dời CẢ hình lẫn tâm vùng chạm (`cy` trong
        // closure), không thì nút hiện một nơi mà bấm được một nẻo — chỗ bấm cũ giờ là banner.
        this._lobbyBtn = {
            setTopInset: function (dy) {
                cy = baseY - (dy || 0);
                btn.setPositionY(cy);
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
        var W = this._W, H = this._H, b = this._bannerH || 0, top = H - Math.max(b, this._st);
        var scoreY = top - 122;
        if (this._scoreLbl) this._scoreLbl.setPosition(W / 2, scoreY);
        // Ví ĐÚNG chỗ của sảnh (cùng một đại lượng thì đứng cùng một chỗ ở mọi màn), kỷ lục ngay dưới.
        // Ví phải đi qua stkHome chứ KHÔNG setPosition trần — xem _stkWalletChip bên StackLobby.js.
        if (this._bestHud) this._bestHud.setPosition(476, top - 77);
        if (this._coinHud && this._coinHud.stkHome)
            this._coinHud.stkHome(W - STK_WAL.mx, top - STK_WAL.my);
        // Nơ PERFECT bám dưới tâm ô điểm 61 (mockup), đi theo banner cùng ô điểm.
        this._comboY = scoreY - 61;
        if (this._lobbyBtn) this._lobbyBtn.setTopInset(Math.max(b, this._st) - this._st);   // baseY đã trừ _st
        this._layoutOverlay();
    },

    onEnter: function () {
        this._super();
        StackSoundEngine.music(0.5);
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
