/**
 * GalaxyWingMap.js
 * BẢN ĐỒ HÀNH TRÌNH: 200 màn nối nhau bằng một đường uốn lượn CUỘN ĐƯỢC, mỗi màn
 * một nút tròn có số, màn đã qua mang sao chấm điểm, màn chưa mở mang ổ khoá.
 *
 * Vì sao phải có màn này. Trước đây bấm PLAY là vào thẳng màn 1, người chơi
 * không hề biết game có mấy màn, đang ở đâu, còn bao xa nữa. Bản gốc (Galaxiga)
 * mở đúng một bản đồ như thế này trước mỗi ván — nó biến "chơi tiếp" thành
 * "đi tiếp trên một con đường nhìn thấy được", và ba ngôi sao cho người ta lý
 * do quay lại màn đã qua.
 *
 * VÌ SAO PHẢI CUỘN. Bản đầu nhét cả bảng màn vào đúng một màn hình: chia đều
 * khoảng cách rồi xếp. Cách đó chỉ sống được khi có tám màn. Từ lúc lên 200 màn
 * thì bước nhảy giữa hai nút còn ~3 đơn vị thiết kế — 200 cái vòng tròn chồng
 * lên nhau thành một cục, không đọc ra nút nào. Nên bản đồ giờ là một DẢI DÀI
 * cuộn dọc bằng ngón tay, khoảng cách giữa hai nút cố định (GW_MAP_STEP), và có
 * thanh cuộn bên phải để biết mình đang ở đoạn nào của hành trình.
 *
 * CHỈ DỰNG NÚT ĐANG NHÌN THẤY. 200 nút × (nút + số + sao) cộng với các khúc
 * đường nối là vài nghìn sprite. Nên toạ độ thì tính sẵn cả 200 (chỉ là số, rẻ),
 * còn node thật chỉ dựng cho quãng đang lọt vào khung nhìn; cuộn tới đâu dựng
 * tới đó, đi qua rồi thì gỡ. Xem _refreshWindow().
 *
 * Là cc.Layer phủ lên Sảnh, không phải scene riêng — giống GalaxyWingEquip:
 * mở/đóng chỉ là addChild/removeFromParent, không đổi scene, không lo xoay màn.
 * Sảnh truyền vào hai hàm:
 *   onPick(stage)  người chơi chọn một màn -> sảnh gọi scene.startGame(stage)
 *   onClose()      bấm back -> sảnh vẽ lại chính nó
 *
 * HÌNH: vẽ lại theo mockup map_1 "hành trình qua 4 vùng" (03/11). Mọi mảnh gm_*
 * cắt từ bộ kit Codex (gw-reskin-art/map/cut.py), cỡ và chỗ đứng đo trên mockup
 * 1024x1536 (bảng GM, K = 500/1024 như sảnh). Nền: xem _buildBackground. Không còn
 * DrawNode nào.
 *
 * Chấm sao nằm ở GWProfile (starsOf/setStars/unlockedStage), file này chỉ ĐỌC.
 * Luật chấm nằm ở GameLayer._clearStage: qua màn 1 sao, không chết 2 sao, không
 * dính đòn nào 3 sao.
 */

// Độ lệch ngang của tám nút LIÊN TIẾP so với trục giữa, px mockup — chính là chỗ
// đứng của màn 9..16 trên mockup (màn 9 = (9-1)%8 = phần tử 0), nên mỗi vòng 8 màn
// đi đúng con đường zigzag từng cặp đã duyệt.
//
// Lặp trần thì vòng nào cũng y hệt vòng trước — cuộn mà không có cảm giác đang
// đi. Vì thế mỗi nút còn được xê dịch thêm một chút theo gwStageRand (xem
// _layoutNodes): vẫn tất định, vẫn giữ nhịp zigzag, nhưng không đoạn nào trùng.
var GW_MAP_X = [-212, 80, 162, -192, -176, 185, 90, -204];

// Khoảng cách dọc giữa hai nút, cố định. 8 màn = 750 = ĐÚNG một tấm nền gm_bg
// phủ bề ngang 500 (1536 x 500/1024), nên vùng nền luôn khớp cảnh trong trận: màn
// 1-2 nằm trên đại dương, 7-8 cạnh hố đen. Đổi số này là nền trôi lệch khỏi màn.
var GW_MAP_STEP = 93.75;
var GW_MAP_Y0   = 150;      // chỗ đứng của nút màn 1 trong hệ toạ độ DẢI

// Ngón tay xê dịch quá ngần này thì coi là CUỘN, không phải chạm chọn màn. Để
// thấp quá thì cuộn xong nhả tay là vào ván; để cao quá thì bấm nút mà máy im.
var GW_MAP_DRAG_SLOP = 11;

// Thanh cuộn: ray mảnh, nhưng VÙNG CHẠM rộng hơn nhiều — để vùng chạm bằng nét
// vẽ thì không ngón tay nào bắt trúng.
var GW_MAP_BAR_HIT = 40;    // bề ngang vùng chạm tính từ mép phải vào

var GM_K   = 500 / 1024;
var GM_DIR = 'res/GalaxyWing/';

// Số đo trên mockup map_1, px, gốc trên-trái. [x, y, w, h] = hộp mảnh; [x, y, cap]
// = tâm chữ + cao chữ HOA. Nhóm nút: dy dương = xuống dưới tâm nút; [dy, cap] cho số.
// QUICK PLAY đo được cao 36 nhưng Russo hẹp hơn chữ mockup ~8%: lấy 38 cho khớp bề ngang
// (không ép giãn ngang chữ).
// 04/11 (anh: "mở rộng phần Topbar và bottom bar để trông đỡ bé"): hai thanh vẽ lại to + cao
// hơn (Codex sửa mockup map_1 -> gw-reskin-art/v8/map_v2.png, tách mk_gm_top / mk_gm_bot):
// thanh trên 118 -> 181 px, thanh dưới 222 -> 280 px, nút back / tiêu đề / ví / QUICK PLAY to ~30%.
var GM = {
    header: [0, 0, 1024, 181], headerBot: 172, back: [20, 15, 136, 136],
    wallet: [852, 78.5, 31], walletW: 196,   // ô số khoang ví nối liền ô tiêu đề (gm_header v15, v11/cut_hdr.py hdr5.png)
    footer: [0, 1256, 1024, 280], footerTop: 1266, quickBox: [75, 1370, 875, 135],
    quickPlate: [511.8, 1440.5, 872.5],     // gm_quick.webp: tâm + bề ngang (v11/cut_ft.py)
    hint: [513, 1315, 24], hintW: 640, quick: [518, 1440, 47], quickW: 760,
    trackX: 991, trackTop: 196, trackBot: 1190, trackIn: 17, thumb: [19.7, 53],
    nowAt: 0.583,                           // màn đang mở đứng ở 58% khung nhìn tính từ dưới
    node: 141.6, nodeD: 136, nodeNum: [-13.5, 37], lockNum: [-12.5, 36],
    star: 26, starDy: 27, starPitch: 27,
    now: 176, nowD: 120, nowNum: [-4.5, 40], nowTag: [97.4, 44],
    // số màn boss nằm GIỮA vòng như nút thường (anh 04/11), đè lên mặt boss nên có viền tối
    boss: 232, bossD: 223, bossNum: [0, 40], bossTag: [112.8, 75.5], bossFace: [0.76, -14],
    // màn 1 đứng cách mép trên thanh dưới firstPad px mockup khi kéo hết xuống (vòng NOW + nhãn + sao lọt hết)
    firstPad: 150,
    ship: [120, 112, 8, 50],                // bề ngang, lệch ngang, lệch xuống, nghiêng (độ)
    route: 33, routeSeg: 12                 // bề ngang nét nối (cả quầng), số khúc mỗi đoạn
};

// Viền sáng quanh mặt boss (anh 04/11: "Boss để đen như hiện tại nhưng các boss để ảnh tĩnh, và có viền sáng bọc bên
// ngoài (giờ nhìn đen khó nhìn quá)"). Dưới mặt boss: 8 bản BÓNG tô màu col lệch 8 hướng r điểm = nét viền liền, thêm
// 8 bản lệch r2 trộn cộng mờ op2 = quầng mềm. Bóng = shader (màu node, alpha ảnh cắt mềm 0,25..0,55 — cách
// MHArt.white), không thêm ảnh.
var GM_RIM = { r: 2.2, r2: 4.8, op2: 45, col: [140, 228, 255] };

// Vệt sáng lướt qua nút QUICK PLAY (cùng tấm gl_shine của nút PLAY ở sảnh): mờ op, cao h lần nút, lướt t giây, nghỉ wait.
var GM_SHINE = { op: 110, h: 1.3, t: 1.0, wait: 3.2 };

var GMSil = (function () {
    var VSH = 'attribute vec4 a_position;\nattribute vec2 a_texCoord;\nattribute vec4 a_color;\n' +
              '#ifdef GL_ES\nvarying lowp vec4 v_fragmentColor;\nvarying mediump vec2 v_texCoord;\n' +
              '#else\nvarying vec4 v_fragmentColor;\nvarying vec2 v_texCoord;\n#endif\n' +
              'void main() {\n    gl_Position = CC_PMatrix * a_position;\n    v_fragmentColor = a_color;\n' +
              '    v_texCoord = a_texCoord;\n}\n';
    function fsh(pma) {
        return '#ifdef GL_ES\nprecision mediump float;\n#endif\nvarying vec4 v_fragmentColor;\nvarying vec2 v_texCoord;\n' +
               'void main() {\n    float a = smoothstep(0.25, 0.55, texture2D(CC_Texture0, v_texCoord).a);\n' +
               (pma ? '    gl_FragColor = v_fragmentColor * a;\n'
                    : '    gl_FragColor = vec4(v_fragmentColor.rgb, v_fragmentColor.a * a);\n') + '}\n';
    }
    var prog = {};
    return {
        ok: function () {
            return typeof cc !== 'undefined' && !!(cc.GLProgram && cc.GLProgram.createWithByteArrays && cc.GLProgramState);
        },
        /** Đổi sprite sang shader bóng tô màu (màu = setColor). Trả về pma để chọn blend cộng cho quầng. */
        apply: function (sp) {
            var tex = sp.getTexture && sp.getTexture();
            var pma = !(tex && tex.hasPremultipliedAlpha && !tex.hasPremultipliedAlpha());
            var key = pma ? 'p' : 's';
            if (!prog[key]) { prog[key] = cc.GLProgram.createWithByteArrays(VSH, fsh(pma)); prog[key].retain(); }
            sp.setGLProgramState(cc.GLProgramState.getOrCreateWithGLProgram(prog[key]));
            return pma;
        },
        /** Mất context GL (Android dựng lại renderer): program cũ chết, dựng lại khi apply lần sau. */
        reset: function () { prog = {}; }
    };
})();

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

        // Khung trên/dưới neo hai mép màn, co theo màn thấp hơn mockup (máy tính
        // bảng) giống sảnh. Nút cuộn chui xuống dưới hai khung này.
        this._su = Math.min(1, this._H / 750);
        // Tai thỏ / Dynamic Island (iOS dọc, điểm thiết kế; Android = 0): khung trên + ray cuộn hạ _st, khung nhìn của
        // dải (chạm, mốc cuộn) tính dưới khung trên đã hạ. Nền dải cuộn vẫn phủ kín màn.
        this._st = gwSafeTop();
        this._topBar = GM.headerBot * GM_K * this._su + this._st;
        this._botBar = (1536 - GM.footerTop) * GM_K * this._su;

        this._nodes = [];        // {stage, x, y, r, holder, locked} — y là toạ độ DẢI
        this._segs  = [];        // node chứa các khúc nối, một phần tử cho mỗi khoảng
        this._backRect  = null;
        this._quickRect = null;
        this._busy = false;      // đã chọn màn rồi thì nuốt mọi chạm sau đó

        // Mất context GL lúc bản đồ đang mở: viền boss (shader riêng) phải gán lại program mới. Listener gắn vào
        // CHÍNH lớp này nên tự gỡ khi đóng bản đồ (không đóng trên closure của bản JS nạp trước).
        if (GMSil.ok() && cc.EventListener.CUSTOM !== undefined) {
            var me = this;
            cc.eventManager.addListener(cc.EventListener.create({
                event: cc.EventListener.CUSTOM, eventName: 'event_renderer_recreated',
                callback: function () { GMSil.reset(); me._reRim(); }
            }), this);
        }

        // Trạng thái cuộn. _scrollY là chỗ đứng của cả dải: 0 = đang ở màn 1.
        this._scrollY = 0;
        this._minY = 0;
        this._maxY = 0;
        this._vel = 0;
        this._moved = 0;
        this._lastY = 0;
        this._lastT = 0;
        this._dragging = false;
        this._barDrag = false;   // ngón tay đang tóm con trượt thanh cuộn
        this._barThumb = null;
        this._track = null;
        this._winLo = 0;         // quãng nút đang dựng thật, [lo, hi] theo chỉ số
        this._winHi = -1;        // rỗng: hi < lo
        this._intro = true;      // lượt dựng đầu mới cho nút bung vào

        this._unlocked = GWProfile.unlockedStage();

        // Dải cuộn: nền + nét nối + nút nằm TRONG nó, cuộn = đổi y của một node
        // này thôi. Đặt lại toạ độ cho từng nút mỗi khung hình thì vừa tốn vừa dễ
        // để nút và khúc nối lệch nhau một khung.
        this._scrollNode = new cc.Node();
        this.addChild(this._scrollNode, 1);
        this._bgNode = new cc.Node();       // các tấm nền gm_bg
        this._scrollNode.addChild(this._bgNode, -1);
        this._pathNode = new cc.Node();     // các khúc đường nối
        this._scrollNode.addChild(this._pathNode, 0);
        this._nodeNode = new cc.Node();     // nút màn
        this._scrollNode.addChild(this._nodeNode, 2);

        this._uiChrome = new cc.Node();     // khung trên/dưới, thanh cuộn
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
        this._layoutNodes();
        this._buildBackground();
        this._buildHeader();

        // Mở ra là đứng ngay ở màn đang chơi dở, không bắt người ta cuộn đi tìm —
        // đúng chỗ mockup đặt nó (58% khung nhìn tính từ dưới): thấy bốn màn đã đi
        // bên dưới và đoạn đường phía trước bên trên.
        var vb = this._botBar, vt = this._H - this._topBar;
        this._scrollY = 1;                   // ép _setScroll thấy có thay đổi
        this._setScroll(vb + (vt - vb) * GM.nowAt - this._nodeY(this._unlocked));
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
            // Màn có boss (cứ 5 màn một) mang khung boss to có mặt con boss.
            var isBoss = gwIsBossStage(s);
            var d = (isBoss ? GM.bossD : GM.nodeD) * GM_K;

            var off = GW_MAP_X[(s - 1) % GW_MAP_X.length] * GM_K
                    + (gwStageRand(s, 91) - 0.5) * 24;
            // Kẹp vào trong màn, chừa thanh cuộn bên phải: nút dính mép thì ngón
            // tay bấm không tới, nút đè lên ray thì kéo ray là bấm nhầm màn.
            var x = Math.max(d * 0.5 + 8, Math.min(W - GW_MAP_BAR_HIT - d * 0.5,
                                                   W * 0.5 + off));

            this._nodes.push({
                stage:  s,
                x:      x,
                y:      this._nodeY(s),
                boss:   isBoss,
                locked: s > this._unlocked,
                // Bán kính vùng chạm nới hơn nửa bề ngang nút một chút: ngón tay
                // không bấm trúng tâm bao giờ.
                r:      d * 0.56,
                holder: null
            });
            this._segs.push(null);
        }

        // Cuộn hết cỡ thì nút cuối đứng dưới khung trên một quãng, chứ không
        // dính vào nó.
        // Kéo hết xuống: màn 1 đứng trên thanh dưới (thanh dưới cao lên ở v9 làm màn 1 bị che một phần, anh 04/11).
        this._maxY = Math.max(0, this._botBar + GM.firstPad * GM_K * this._su - GW_MAP_Y0);
        this._minY = (H - this._topBar - 62) - this._nodeY(n);
        if (this._minY > this._maxY) this._minY = this._maxY;   // dải ngắn hơn màn hình: khỏi cuộn
    },

    /**
     * Nền: SÁU tấm gm_bg_1..6 (Codex 03/11 — đại dương có vành, tinh vân tím + hố đen, hành
     * tinh khí cam + vành đá, cực quang xanh lục, sao lùn đỏ, sao chổi băng), mỗi tấm gánh
     * 8 màn, xếp nối nhau dọc dải. Mỗi tấm có 170 px đầu + cuối là trời tối trơn cùng một
     * màu nên tấm nào nối tấm nào cũng liền.
     *
     * Bản trước là MỘT tấm cảnh dày chi tiết (trạm, bờ băng, đại dương) lặp mỗi 8 màn —
     * chủ dự án: "nhìn dễ nhận thấy lặp". Giờ sáu cảnh đơn giản, hết sáu tấm (48 màn) thì
     * vòng sau LẬT NGANG cả sáu (hành tinh đổi bên) nên phải tới màn 97 mới gặp lại đúng
     * một cảnh đã thấy.
     *
     * ~27 sprite cho cả 200 màn; tấm nào ngoài khung nhìn thì cocos tự bỏ qua khi vẽ.
     */
    _buildBackground: function () {
        var W = this._W, tileH = 8 * GW_MAP_STEP, N = 6;
        for (var k = -1; 8 * k <= GW_LAST_STAGE; k++) {
            var t = ((k % N) + N) % N;
            var bg = new cc.Sprite(GM_DIR + 'gm_bg_' + (t + 1) + '.webp');
            var cs = bg.getContentSize();
            if (!(cs.width > 0)) return;
            var sx = Math.max(tileH / cs.height, W / cs.width);
            bg.setScaleY(tileH / cs.height);
            bg.setScaleX(Math.floor((k + N) / N) % 2 === 0 ? -sx : sx);   // vòng 1 (k 0..5) thẳng, vòng 2 lật...
            bg.setAnchorPoint(cc.p(0.5, 0));
            bg.setPosition(W * 0.5, this._nodeY(8 * k + 1) - GW_MAP_STEP);
            this._bgNode.addChild(bg);
        }
    },

    /** Đặt vị trí cuộn, tự kẹp trong biên. Trả về true nếu có đổi thật. */
    _setScroll: function (y) {
        if (y > this._maxY) y = this._maxY;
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

    /** Sprite gm_<name>, bề ngang = w px mockup (đã tính cả viền trong của tấm cắt). */
    _gmSprite: function (name, w) {
        var sp = new cc.Sprite(GM_DIR + 'gm_' + name + '.png');
        var cs = sp.getContentSize();
        if (cs.width > 0) sp.setScale(w * GM_K / cs.width);
        return sp;
    },

    /**
     * Đường nối nút i sang nút i+1: đường cong Bézier bậc ba như mockup — rời nút
     * dưới theo phương NGANG về phía nút trên, vào nút trên từ phía dưới — rải
     * thành GM.routeSeg khúc thẳng của một tấm nét sáng gm_route (thân đều theo
     * chiều dọc nên kéo dài bao nhiêu cũng không nhoè). Hai đầu chui dưới nút.
     */
    _buildSeg: function (i) {
        var a = this._nodes[i], b = this._nodes[i + 1];
        if (!a || !b) return;

        var holder = new cc.Node();
        this._pathNode.addChild(holder);
        this._segs[i] = holder;

        var dx = b.x - a.x, dy = b.y - a.y;
        var p1x = a.x + dx * 0.55, p1y = a.y;
        var p2x = b.x - dx * 0.15, p2y = b.y - dy * 0.45;
        var N = GM.routeSeg, wU = GM.route * GM_K;
        var px = a.x, py = a.y;
        for (var j = 1; j <= N; j++) {
            var t = j / N, u = 1 - t;
            var qx = u * u * u * a.x + 3 * u * u * t * p1x + 3 * u * t * t * p2x + t * t * t * b.x;
            var qy = u * u * u * a.y + 3 * u * u * t * p1y + 3 * u * t * t * p2y + t * t * t * b.y;
            var sx = qx - px, sy = qy - py;
            var len = Math.sqrt(sx * sx + sy * sy);
            if (len > 0.5) {
                var sp = new cc.Sprite(GM_DIR + 'gm_route.png');
                var cs = sp.getContentSize();
                if (cs.width > 0) {
                    sp.setScaleX(wU / cs.width);
                    // dôi 1 đơn vị cho hai khúc liền gối lên nhau, khỏi hở khe ở chỗ gãy
                    sp.setScaleY((len + 1) / cs.height);
                }
                sp.setAnchorPoint(cc.p(0.5, 0));
                sp.setPosition(px, py);
                sp.setRotation(Math.atan2(sx, sy) * 180 / Math.PI);
                holder.addChild(sp);
            }
            px = qx;
            py = qy;
        }
    },

    /**
     * Một nút màn. Mọi thứ nhét trong một cc.Node bọc ngoài (holder) chứ không
     * addChild thẳng: hiệu ứng bung vào và cú rung lúc bấm nút khoá đều là
     * scaleTo/moveBy, mà scaleTo đặt tỉ lệ TUYỆT ĐỐI — chạy thẳng lên sprite đã
     * co theo mockup là xoá mất tỉ lệ co ảnh, nút phình về cỡ tấm cắt.
     *
     * Bốn kiểu, đúng mockup: màn đã qua (số + sao vàng đã đạt), màn khoá (số + ổ
     * khoá vẽ sẵn trong tấm), màn đang mở (vòng sáng + NOW + con tàu đậu bên
     * cạnh), màn boss (khung to có mặt con boss + số + BOSS, khoá hay không cũng
     * cho thấy mặt boss — mockup để lộ boss phía trước làm mồi).
     *
     * @param {number} ord thứ tự trong lượt dựng, chỉ dùng để rải nhịp bung vào
     */
    _buildNode: function (nd, ord) {
        var holder = new cc.Node();
        holder.setPosition(nd.x, nd.y);
        this._nodeNode.addChild(holder, nd.boss ? 2 : 1);
        nd.holder = holder;

        var now = nd.stage === this._unlocked;
        var label = String(nd.stage);
        var tag;

        if (nd.boss) {
            var fr = this._gmSprite('boss', GM.boss);
            if (now) fr = this._pulse(fr);
            holder.addChild(fr, 1);
            this._bossFace(holder, nd.stage, nd.locked);
            this._nodeText(holder, label, GM.bossNum, GM.bossD * 0.5, true);
            tag = now ? this._gmSprite('tag_now', GM.nowTag[0]) : this._gmSprite('tag_boss', GM.bossTag[0]);
            tag.setPosition(0, -GM.bossTag[1] * GM_K);
            holder.addChild(tag, 4);
            // Boss đã hạ: sao xếp vắt ngang mép trên khung — trong lòng khung đã
            // kín mặt boss, số và nhãn BOSS.
            if (!nd.locked && !now) this._buildStars(holder, GWProfile.starsOf(nd.stage), -GM.bossD * 0.5);
        } else if (now) {
            holder.addChild(this._pulse(this._gmSprite('node_now', GM.now)), 1);
            this._nodeText(holder, label, GM.nowNum, GM.nowD * 0.72);
            tag = this._gmSprite('tag_now', GM.nowTag[0]);
            tag.setPosition(0, -GM.nowTag[1] * GM_K);
            holder.addChild(tag, 4);
        } else if (nd.locked) {
            holder.addChild(this._gmSprite('node_lock', GM.node), 1);
            this._nodeText(holder, label, GM.lockNum, GM.nodeD * 0.62);
        } else {
            holder.addChild(this._gmSprite('node', GM.node), 1);
            this._nodeText(holder, label, GM.nodeNum, GM.nodeD * 0.62);
            this._buildStars(holder, GWProfile.starsOf(nd.stage), GM.starDy);
        }

        if (now) this._buildShip(holder, nd);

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

    /** Bọc sprite vào node riêng cho nó đập nhẹ — chỗ duy nhất nói "đi tiếp ở đây". */
    _pulse: function (sp) {
        var ph = new cc.Node();
        ph.addChild(sp);
        ph.runAction(cc.repeatForever(cc.sequence(
            cc.scaleTo(0.75, 1.05).easing(cc.easeSineInOut()),
            cc.scaleTo(0.75, 1.0).easing(cc.easeSineInOut()))));
        return ph;
    },

    /** Số màn trong nút: Russo như sảnh, cỡ theo cao chữ hoa mockup, co lại nếu số dài tràn vòng. */
    _nodeText: function (holder, str, spec, maxW, outline) {
        var size = Math.round(spec[1] * GM_K / GL_CAP[GL_FONT_NUM] * 10) / 10;
        var t = new ccui.Text(str, GL_FONT_NUM, size);
        t.setAnchorPoint(cc.p(0.5, 0.5));
        t.setPosition(0, -spec[0] * GM_K);
        t.setColor(cc.color(238, 240, 246));
        if (outline && t.enableOutline) t.enableOutline(cc.color(10, 12, 22, 255), 2);
        if (t.enableShadow) t.enableShadow(cc.color(0, 0, 0, 200), cc.size(0, -1));
        holder.addChild(t, 3);
        var w = t.getContentSize().width, mw = maxW * GM_K;
        if (w > mw) t.setScale(mw / w);
        return t;
    },

    /**
     * Mặt con boss của chính màn đó trong lòng khung: cùng tấm ảnh trong trận
     * (GWAssets), co cho lọt GM.bossFace[0] bề ngang khung.
     *
     * Màn CHƯA MỞ: boss hiện thành BÓNG ĐEN (chủ dự án 03/11: "boss khi chưa mở stage
     * thì hiện đen gây tò mò") — thấy dáng mà chưa biết mặt, phải đánh tới mới lộ.
     * 04/11: ảnh TĨNH (khung đầu, không chạy chuỗi hoạt ảnh, không thở) + viền sáng
     * GM_RIM bọc ngoài — bóng đen trên khung tối trước đó gần như không nhìn ra dáng.
     */
    _bossFace: function (holder, stage, locked) {
        try {
            var box = GM.bossD * GM.bossFace[0] * GM_K;
            var role = gwBossOf(stage).role;
            var face = function () {
                var s = GWAssets.make(role, { tw: box });
                s.stopAllActions();
                var cs = s.getContentSize();
                if (cs.height * s.getScale() > box) s.setScale(box / cs.height);
                return s;
            };
            var hold = new cc.Node();
            hold.setPosition(0, -GM.bossFace[1] * GM_K);
            holder.addChild(hold, 2);
            if (GMSil.ok()) holder._rims = this._bossRim(hold, face);
            var sp = face();
            if (locked) {
                sp.setColor(cc.color(0, 0, 0));
                // bóng đen cũng qua shader (alpha cắt mềm như viền): quầng mờ của ảnh boss không còn là màn đen
                // trong suốt để viền xanh lọt qua thành mảng loang bên trong dáng
                if (holder._rims) { GMSil.apply(sp); holder._rims.push(sp); }
            }
            hold.addChild(sp, 2);
        } catch (ex) { /* thiếu ảnh boss: khung + số + BOSS vẫn nói đủ ý */ }
    },

    /** 16 bản bóng dưới mặt boss: 8 nét viền (z 1) + 8 quầng cộng (z 0). Trả về danh sách để gán lại shader. */
    _bossRim: function (hold, face) {
        var R = GM_RIM, col = cc.color(R.col[0], R.col[1], R.col[2]), out = [];
        for (var pass = 0; pass < 2; pass++) {
            var r = pass ? R.r2 : R.r;
            for (var i = 0; i < 8; i++) {
                var a = i * Math.PI / 4, s = face();
                s.setPosition(Math.cos(a) * r, Math.sin(a) * r);
                s.setColor(col);
                var pma = GMSil.apply(s);
                if (pass) {
                    s.setOpacity(R.op2);
                    s.setBlendFunc(pma ? cc.ONE : cc.SRC_ALPHA, cc.ONE);
                }
                hold.addChild(s, pass ? 0 : 1);
                out.push(s);
            }
        }
        return out;
    },

    /** Sau khi mất context GL: gán program mới cho viền của các nút boss đang dựng. */
    _reRim: function () {
        for (var i = 0; i < this._nodes.length; i++) {
            var h = this._nodes[i].holder;
            if (!h || !h._rims) continue;
            for (var j = 0; j < h._rims.length; j++) {
                try { GMSil.apply(h._rims[j]); } catch (e) { }
            }
        }
    },

    /** Sao vàng đã đạt, xếp một hàng canh giữa (mockup chỉ vẽ sao đã đạt). */
    _buildStars: function (holder, got, dy) {
        var pitch = GM.starPitch * GM_K;
        for (var i = 0; i < got; i++) {
            var sp = this._gmSprite('star', GM.star);
            sp.setPosition((i - (got - 1) / 2) * pitch, -dy * GM_K);
            holder.addChild(sp, 4);
        }
    },

    /**
     * Con tàu của người chơi đậu cạnh nút đang mở, nghiêng mũi về phía trước như
     * mockup. Đặt về phía GIỮA màn (nút bên trái thì tàu bên phải) cho khỏi chìa
     * ra mép. Dùng tấm hero của sảnh (gw_hero_<role>) — tấm trong trận nhỏ, phóng
     * tới cỡ này là nhoè.
     */
    _buildShip: function (holder, nd) {
        var tier = GWProfile.startTier();
        var tw = GM.ship[0] * GM_K, sp = null;
        try {
            sp = new cc.Sprite(GM_DIR + 'gw_hero_' + GWAssets.shipRole(tier) + '.webp');
            var cs = sp.getContentSize();
            if (!(cs.width > 0)) throw new Error('no hero');
            sp.setScale(tw / cs.width);
        } catch (ex) {
            try { sp = GWAssets.make(GWAssets.shipRole(tier), { tw: tw }); } catch (ex2) { return; }
        }
        var side = nd.x < this._W * 0.5 ? 1 : -1;
        var reach = nd.boss ? GM.bossD / GM.nowD : 1;    // khung boss to hơn: đẩy tàu ra theo
        var bob = new cc.Node();
        bob.setPosition(side * GM.ship[1] * GM_K * reach, -GM.ship[2] * GM_K);
        bob.setRotation(side * GM.ship[3]);
        bob.addChild(sp);
        holder.addChild(bob, 5);
        // Bồng bềnh: quãng nhỏ và chậm, đủ để mắt bắt được chuyển động mà không
        // tranh sự chú ý với vòng sáng đang đập ngay cạnh.
        bob.runAction(cc.repeatForever(cc.sequence(
            cc.moveBy(0.9, cc.p(0, 4)).easing(cc.easeSineInOut()),
            cc.moveBy(0.9, cc.p(0, -4)).easing(cc.easeSineInOut()))));
    },

    // ── khung trên / dưới (neo hai mép màn) ─────────────────────────────
    _mx:    function (xm) { return this._W * 0.5 + (xm - 512) * GM_K * this._su; },
    _myTop: function (ym) { return this._H - this._st - ym * GM_K * this._su; },
    _myBot: function (ym) { return (1536 - ym) * GM_K * this._su; },

    _chrome: function (name, box, bottom) {
        var sp = new cc.Sprite(GM_DIR + 'gm_' + name + (name.indexOf('.') < 0 ? '.png' : ''));
        var cs = sp.getContentSize();
        if (cs.width > 0) sp.setScale(box[2] * GM_K * this._su / cs.width);
        var cy = box[1] + box[3] / 2;
        sp.setPosition(this._mx(box[0] + box[2] / 2), bottom ? this._myBot(cy) : this._myTop(cy));
        this._uiChrome.addChild(sp);
        return sp;
    },

    _rectOf: function (box, bottom) {
        var w = box[2] * GM_K * this._su, h = box[3] * GM_K * this._su;
        var cy = box[1] + box[3] / 2;
        var x = this._mx(box[0] + box[2] / 2), y = bottom ? this._myBot(cy) : this._myTop(cy);
        return { x: x - w / 2, y: y - h / 2, w: w, h: h };
    },

    /**
     * Chữ trên khung: spec = [x, y, cao chữ hoa] px mockup; maxW px mockup (co cho vừa).
     * par: gắn vào node đó (toạ độ tính lại theo chỗ đứng của nó) thay vì lớp chữ chung.
     */
    _gmText: function (str, spec, bottom, font, color, maxW, par) {
        var size = Math.max(6, Math.round(spec[2] * GM_K * this._su / GL_CAP[font] * 10) / 10);
        var t = new ccui.Text(str, font, size);
        t.setAnchorPoint(cc.p(0.5, 0.5));
        var x = this._mx(spec[0]), y = bottom ? this._myBot(spec[1]) : this._myTop(spec[1]);
        if (par) { x -= par.getPositionX(); y -= par.getPositionY(); }
        t.setPosition(x, y);
        if (color) t.setColor(color);
        if (t.enableShadow) t.enableShadow(cc.color(0, 0, 0, 170), cc.size(0, -1));
        t.gmMaxW = maxW * GM_K * this._su;
        this._gmFit(t);
        (par || this._txtNode).addChild(t, par ? 2 : 0);
        return t;
    },

    /**
     * Nút QUICK PLAY tách khỏi tấm thanh dưới (Codex 04/11: gm_footer = ô trống, gm_quick = tấm nút đúng chỗ) để
     * nút thở nhẹ và thỉnh thoảng có vệt sáng lướt qua (anh: "Button play có action nhẹ, có ánh sáng thỉnh thoảng
     * lướt nhẹ qua"). Chữ là con của node giữ nên phồng cùng nút; vùng chạm vẫn là GM.quickBox.
     */
    _buildQuick: function () {
        var Q = GM.quickPlate, k = GM_K * this._su;
        var hold = new cc.Node();
        hold.setPosition(this._mx(Q[0]), this._myBot(Q[1]));
        this._uiChrome.addChild(hold, 1);
        var sp = new cc.Sprite(GM_DIR + 'gm_quick.webp');
        var cs = sp.getContentSize();
        if (cs.width > 0) sp.setScale(Q[2] * k / cs.width);
        hold.addChild(sp, 0);
        this._quickShine(hold, sp);
        this._gmText('QUICK PLAY   STAGE ' + this._unlocked, GM.quick, true, GL_FONT_NUM,
                     cc.color(255, 246, 240), GM.quickW, hold);
        hold.runAction(cc.repeatForever(cc.sequence(
            cc.scaleTo(0.95, 1.035).easing(cc.easeSineInOut()),
            cc.scaleTo(0.95, 1.0).easing(cc.easeSineInOut()))));
    },

    /** Vệt gl_shine trộn cộng, cắt theo đúng hình nút (ClippingNode lấy chính tấm nút làm khuôn), lướt trái -> phải. */
    _quickShine: function (hold, sp) {
        if (typeof cc.ClippingNode !== 'function') return;
        var k = sp.getScale(), cs = sp.getContentSize();
        var bw = cs.width * k, bh = cs.height * k;
        var stencil = new cc.Sprite(GM_DIR + 'gm_quick.webp');
        stencil.setScale(k);
        var clip = new cc.ClippingNode(stencil);
        clip.setAlphaThreshold(0.5);
        hold.addChild(clip, 1);
        var sh = new cc.Sprite(GM_DIR + 'gl_shine.webp');
        var ss = sh.getContentSize();
        if (!(ss.height > 0)) return;
        sh.setScale(bh * GM_SHINE.h / ss.height);
        sh.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
        sh.setOpacity(GM_SHINE.op);
        var x0 = bw * 0.5 + ss.width * sh.getScale() * 0.6;
        sh.setPosition(-x0, 0);
        clip.addChild(sh);
        sh.runAction(cc.repeatForever(cc.sequence(
            cc.delayTime(GM_SHINE.wait),
            cc.moveTo(GM_SHINE.t, cc.p(x0, 0)).easing(cc.easeSineInOut()),
            cc.place(cc.p(-x0, 0)))));
    },

    _gmFit: function (t) {
        t.setScale(1);
        var w = t.getContentSize().width;
        if (t.gmMaxW && w > t.gmMaxW) t.setScale(t.gmMaxW / w);
    },

    /**
     * Khung trên (back + SELECT STAGE + ví, vẽ sẵn trong tấm; chỉ số coin là chữ),
     * khung dưới (dòng gợi ý + nút QUICK PLAY), thanh cuộn mép phải.
     *
     * QUICK PLAY: với 200 màn, người quay lại sau một tuần không nhớ mình đang ở
     * đâu và phải vuốt mò — nút này là đường tắt vào đúng màn đang dở. Có nó nên
     * không cần thêm nút "về chỗ đang chơi" (mockup cũng không có).
     */
    _buildHeader: function () {
        this._chrome('header.webp', GM.header, false);
        this._backRect = this._rectOf(GM.back, false);
        this._gmText(gwFmtNum(GWProfile.coins()), GM.wallet, false, GL_FONT_NUM,
                     cc.color(236, 239, 245), GM.walletW);

        this._chrome('footer.webp', GM.footer, true);
        this._quickRect = this._rectOf(GM.quickBox, true);
        this._buildQuick();
        this._hint = this._gmText('DRAG MAP OR SIDE BAR  -  TAP A STAGE', GM.hint, true, GL_FONT_NUM,
                                  cc.color(222, 228, 238), GM.hintW);

        // Dựng trước _setScroll đầu tiên: _drawBar chỉ ĐẶT vị trí con trượt chứ
        // không tạo nó.
        this._buildTrack();
    },

    /**
     * Ray thanh cuộn = ba khúc (đầu trên / thân / đầu dưới): hai đầu giữ nguyên
     * cỡ, chỉ thân kéo dọc theo chiều cao màn — ray dài theo máy mà mũi nhọn hai
     * đầu không méo. Con trượt là viên sáng gm_thumb cỡ cố định như mockup.
     */
    _buildTrack: function () {
        var k = GM_K * this._su, x = this._mx(GM.trackX);
        var top = this._myTop(GM.trackTop), bot = this._myBot(GM.trackBot);
        var t = new cc.Sprite(GM_DIR + 'gm_track_top.png');
        var m = new cc.Sprite(GM_DIR + 'gm_track_mid.png');
        var b = new cc.Sprite(GM_DIR + 'gm_track_bot.png');
        var th = t.getContentSize().height * k, bh = b.getContentSize().height * k;
        var mh = m.getContentSize().height;
        t.setScale(k); t.setAnchorPoint(cc.p(0.5, 1)); t.setPosition(x, top);
        b.setScale(k); b.setAnchorPoint(cc.p(0.5, 0)); b.setPosition(x, bot);
        m.setScaleX(k);
        m.setScaleY(mh > 0 ? Math.max(0, top - th - bot - bh) / mh : 0);
        m.setAnchorPoint(cc.p(0.5, 0)); m.setPosition(x, bot + bh);
        this._uiChrome.addChild(m, 1);
        this._uiChrome.addChild(t, 1);
        this._uiChrome.addChild(b, 1);
        this._track = { top: top, bot: bot };

        var tb = new cc.Sprite(GM_DIR + 'gm_thumb.png');
        var cs = tb.getContentSize();
        if (cs.width > 0) tb.setScale(GM.thumb[0] * k / cs.width);
        this._uiChrome.addChild(tb, 2);
        this._barThumb = tb;
    },

    /**
     * Hình học thanh cuộn. Gom vào một chỗ vì ba nơi cần đúng bộ số này (đặt con
     * trượt, nhận chạm, kéo con trượt) — hai bản sao của cùng một phép tính lệch
     * nhau một pixel là con trượt nhảy khỏi ngón tay.
     *
     * @return null nếu dải ngắn hơn màn hình (không có gì để cuộn)
     */
    _barGeom: function () {
        if (!this._track) return null;
        var inset = GM.trackIn * GM_K * this._su;
        var top = this._track.top - inset, bot = this._track.bot + inset;
        var viewH = top - bot;
        var range = this._maxY - this._minY;
        if (range <= 1 || viewH <= 20) return null;
        var th = GM.thumb[1] * GM_K * this._su;
        return { top: top, bot: bot, viewH: viewH, range: range, th: th,
                 travel: viewH - th };
    },

    /**
     * Thanh cuộn mép phải, KÉO ĐƯỢC: từ màn 1 sang màn 180 bằng cách vuốt là ngót
     * ba chục cú vuốt, tóm con trượt kéo thì một cú.
     */
    _drawBar: function () {
        if (!this._barThumb) return;
        var g = this._barGeom();
        if (!g) { this._barThumb.setVisible(false); return; }
        var frac = (this._maxY - this._scrollY) / g.range;   // 0 = màn 1, 1 = màn cuối
        this._barThumb.setVisible(true);
        this._barThumb.setPosition(this._mx(GM.trackX), g.bot + frac * g.travel + g.th * 0.5);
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
        this._setScroll(this._maxY - frac * g.range);
        this._refreshWindow(false);
    },

    // ── quán tính ───────────────────────────────────────────────────────
    update: function (dt) {
        if (this._dragging || this._busy) return;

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
                                loc.y > self._botBar &&
                                loc.y < self._H - self._topBar &&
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
            GalaxyWingSoundEngine.playClick();
            this._close();
            return;
        }

        var qk = this._quickRect;
        if (qk && loc.x >= qk.x && loc.x <= qk.x + qk.w &&
            loc.y >= qk.y && loc.y <= qk.y + qk.h) {
            this._tapNode(this._nodes[this._unlocked - 1]);
            return;
        }

        // Chạm rơi vào một trong hai khung thì dừng ở đây: nút đang trôi phía
        // sau chúng vẫn còn trong danh sách, không chặn là bấm trúng một màn mà
        // mình không nhìn thấy.
        if (loc.y <= this._botBar || loc.y >= this._H - this._topBar) return;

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
                this._gmFit(this._hint);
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
