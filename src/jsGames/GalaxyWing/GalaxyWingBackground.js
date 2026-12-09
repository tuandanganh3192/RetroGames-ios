/**
 * GalaxyWingBackground - nền vũ trụ cuộn nhiều lớp, đổi cảnh theo màn.
 *
 * Tách khỏi lớp game vì nền không dính gì tới luật chơi: nó không đọc máu,
 * không đọc điểm, chỉ nhận số màn để đổi cảnh. Tách ra thì sửa nền không phải
 * mở file game, và khi đẩy bản vá qua CDN thì blob nền nhỏ, đi riêng được.
 *
 * ── Vì sao viết lại hẳn ──────────────────────────────────────────────
 * Bản cũ ghép nền từ mấy tấm rừng/biển (gw_bg_island, gw_bg_cloud, gw_bg_rock).
 * Đó đúng là art của Galaxiga thật, nhưng là art của CHẾ ĐỘ BAY TRÊN ĐẢO, không
 * phải màn bắn ngoài vũ trụ: đảo cây với sóng biển trôi qua sau lưng phi thuyền
 * đọc ra sai hẳn thể loại. Và vì chúng là VẬT THỂ RỜI thả trôi, giữa chúng là
 * khoảng trống, nên nền đọc ra "vài món đồ bay trên một mảng gradient".
 *
 * Bản gốc không làm thế. Trong gói background_in_game của nó, mỗi màn là mấy
 * TẤM TILE phủ kín bề ngang, xếp chồng lên nhau và cuộn khác tốc độ:
 *
 *   sky_*   tinh vân nền     - phủ kín, trôi chậm nhất, quyết định tông màu màn
 *   belt_*  vành đai đá      - nền trong suốt, đá rải rác, trôi tầm trung
 *   wall_*  vách hai bên mép - khe hẹp ở giữa, trôi nhanh nhất, tạo cảm giác
 *                              phi thuyền đang lách qua một hành lang
 *
 * Cả mười một tấm đều được vẽ để CUỘN VÔ HẠN: dòng pixel đầu và dòng cuối của
 * mỗi tấm gần trùng nhau (lệch trung bình 0.4-3.7 trên thang 255). Nên chỉ cần
 * hai bản xếp chồng dọc, bản nào trôi hết thì nhấc lên trên bản kia - liền mạch
 * tuyệt đối, không còn mối nối nào để nhìn ra.
 *
 * ── Vì sao mỗi màn một cảnh ──────────────────────────────────────────
 * Tám màn mà chung một nền thì người chơi không có mốc nào để cảm thấy mình đã
 * đi được xa. Đổi cảnh là cách rẻ nhất để nói "đây là vùng trời khác": không
 * tốn thêm luật chơi, không tốn thêm chữ, nhìn phát biết ngay.
 */

// Cảnh của từng màn. Chỉ số = số màn, phần tử 0 bỏ trống cho khớp GW_THEMES.
//
// Chọn cặp màu theo nebula của GW_THEMES để nền và màu địch/HUD của cùng một
// màn không cãi nhau. Màn 5 và 7 cố ý phá nhịp: 5 vào hành lang kim loại
// (sky_metal), 7 vào hẻm băng (wall_ice) - hai màn cuối chặng, cần một cú đổi
// cảnh mạnh chứ không chỉ đổi sắc độ.
var GW_BG_SCENES = [
    null,
    { sky: 'sky_blue',  belt: 'belt_grey',   wall: null },            // 1 lam
    { sky: 'sky_deep',  belt: 'belt_grey',   wall: 'wall_violet' },   // 2 lam sâu
    { sky: 'sky_blue',  belt: 'belt_green',  wall: null },            // 3 lục
    { sky: 'sky_amber', belt: 'belt_grey',   wall: null },            // 4 hổ phách
    { sky: 'sky_metal', belt: null,          wall: 'wall_violet' },   // 5 hành lang
    { sky: 'sky_deep',  belt: 'belt_violet', wall: 'wall_violet' },   // 6 tím
    { sky: 'sky_red',   belt: 'belt_green',  wall: 'wall_ice' },      // 7 hẻm băng
    { sky: 'sky_red',   belt: 'belt_violet', wall: 'wall_dark' }      // 8 đỏ
];

// Tốc độ trôi (px/giây theo hệ toạ độ thiết kế) và độ mờ của từng lớp.
// Chênh lệch tốc độ chính là thứ tạo chiều sâu; ba con số này đủ xa nhau để
// mắt tách được ba mặt phẳng, mà lớp gần nhất vẫn chậm hơn tốc độ địch bổ nhào
// - nền nhanh hơn địch thì địch trông như đang đứng yên.
var GW_BG_SKY  = { speed: 14, opacity: 255, z: -40 };
var GW_BG_BELT = { speed: 38, opacity: 210, z: -30 };
var GW_BG_WALL = { speed: 66, opacity: 190, z: -20 };

var GWBackground = cc.Node.extend({

    /**
     * @param W,H  kích thước màn chơi
     * @param stage  số màn, quyết định cảnh nền
     */
    ctor: function (W, H, stage) {
        this._super();
        this._W = W;
        this._H = H;
        this._layers = [];   // { sps: [2 sprite], h: cao một tấm, speed }
        this._scene = null;

        this._initSky();
        this._initStars();
        this.setStage(stage);
        return true;
    },

    /**
     * Lớp đáy: một dải gradient THẬT, luôn có mặt dù ảnh nền có nạp được hay không.
     *
     * Đây là lưới an toàn. Tấm tinh vân là ảnh tải qua CDN; lần mở game đầu
     * tiên mà mạng đứt giữa chừng thì GWAssets.make trả về sprite rỗng, và nếu
     * không có lớp này thì người chơi nhìn ra màn hình ĐEN TRƠN - trông y hệt
     * game hỏng. Có gradient thì tệ nhất cũng vẫn là một bầu trời.
     *
     * Dùng cc.LayerGradient chứ không xếp mấy ô drawSolidRect: bản đời đầu vẽ
     * tám ô chồng lên nhau, trên máy cao 900 thì mỗi ô dày hơn trăm pixel và
     * nhảy màu hẳn một bậc ở mép, thành ra tám vạch ngang chạy suốt màn.
     * cc.LayerGradient nội suy tới từng dòng pixel nên không còn bậc nào.
     */
    _initSky: function () {
        this._sky = new cc.LayerGradient(cc.color(30, 40, 90), cc.color(8, 12, 32), cc.p(0, -1));
        this._sky.setContentSize(cc.size(this._W, this._H));
        this.addChild(this._sky, -50);
    },

    /**
     * Tấm sao rời, cuộn chậm hơn cả tinh vân.
     *
     * Tấm tinh vân đã có sao vẽ sẵn bên trong, nhưng sao đó trôi CÙNG tốc độ
     * với tinh vân nên không tách ra được thành một mặt phẳng riêng. Lớp chấm
     * này trôi chậm hơn hẳn, thành mặt phẳng xa nhất - nó là cái cho biết mình
     * đang bay chứ không phải đứng yên nhìn một tấm ảnh chạy.
     *
     * Vẽ MỘT LẦN vào DrawNode chứ không vẽ lại mỗi khung hình: mỗi khung chỉ
     * dời chỗ hai cái node.
     */
    _initStars: function () {
        this._stars = [];
        var pts = [];
        var n = 60;
        for (var i = 0; i < n; i++) {
            pts.push({
                x: Math.random() * this._W,
                y: Math.random() * this._H,
                r: 0.7 + Math.random() * 1.1,
                a: 50 + Math.random() * 110
            });
        }
        for (var k = 0; k < 2; k++) {
            var d = new cc.DrawNode();
            for (var j = 0; j < n; j++) {
                var p = pts[j];
                d.drawDot(cc.p(p.x, p.y), p.r, cc.color(255, 255, 255, p.a));
            }
            d.setPositionY(k * this._H);
            this.addChild(d, -45);
            this._stars.push(d);
        }
    },

    /**
     * Dựng một lớp tile: hai bản của cùng một ảnh, xếp chồng dọc.
     *
     * Ảnh gốc rộng 720, màn thiết kế rộng 500 -> co còn 0.694 lần. Trên máy
     * thật (nhân 1.8) thành 900 pixel, tức phóng ảnh gốc lên 1.25 lần. Vượt
     * trần "không phóng ảnh gốc" một chút, nhưng ba lớp này đều là mảng màu
     * mềm và đá mờ, không có nét mảnh nào để mà nhoè - khác hẳn sprite máy bay
     * hay chữ, phóng lên là thấy răng cưa ngay.
     *
     * @return object lớp, hoặc null nếu ảnh không nạp được (mạng đứt / thiếu file)
     */
    _makeTileLayer: function (role, cfg) {
        var probe = GWAssets.make(role);
        var sz = probe.getContentSize();
        // Ảnh hỏng thì getContentSize trả về 0: bỏ hẳn lớp, đừng chia cho 0
        // rồi để vòng cuộn quay tại chỗ vô tận.
        if (!sz || sz.width < 1 || sz.height < 1) return null;
        var k = this._W / sz.width;
        var tileH = sz.height * k;

        // BAO NHIÊU BẢN, chứ không phải luôn luôn hai.
        //
        // Ảnh gốc là 720x1024, co về bề ngang 500 thì cao 711 đơn vị - THẤP HƠN
        // màn chơi (khoảng 888). Với n bản xếp chồng, lúc bản dưới cùng vừa trôi
        // tới -tileH thì mép trên của cả chồng chỉ còn ở (n-1)*tileH. Với n=2 thì
        // đó là 711, hụt 177 đơn vị so với 888: một dải ngang ở đỉnh màn KHÔNG có
        // tile nào phủ, lòi lớp gradient lót ra. Trên máy thật là dải đặc màu cao
        // hơn 300 pixel, chiếm một phần năm màn hình. Lớp tinh vân trôi 14 đv/giây
        // nên khe này mất hơn 12 giây để mở rồi khép, chụp hai kiểu cách nhau vài
        // giây thì trông như một vệt đứng yên - dễ đọc nhầm thành mối nối lúc đổi
        // cảnh giữa hai màn, nhưng nó có mặt ở MỌI màn, chỉ là màn nào gradient
        // lót trùng tông với tinh vân thì không ai nhận ra.
        //
        // Cần (n-1)*tileH >= _H, nên n = ceil(_H / tileH) + 1. Ảnh 711 trên màn
        // 888 ra n=3. Ảnh nào cao hơn màn vẫn ra n=2 như cũ.
        var n = Math.ceil(this._H / tileH) + 1;

        var sps = [];
        for (var i = 0; i < n; i++) {
            var sp = (i === 0) ? probe : GWAssets.make(role);
            sp.setScale(k);
            sp.setAnchorPoint(cc.p(0.5, 0));
            sp.setOpacity(cfg.opacity);
            sp.setPosition(this._W * 0.5, i * tileH);
            this.addChild(sp, cfg.z);
            sps.push(sp);
        }
        return { sps: sps, h: tileH, speed: cfg.speed };
    },

    _clearLayers: function () {
        for (var i = 0; i < this._layers.length; i++) {
            var L = this._layers[i];
            for (var j = 0; j < L.sps.length; j++) this.removeChild(L.sps[j], true);
        }
        this._layers = [];
    },

    /**
     * Đổi cảnh theo màn. Gọi lại mỗi khi sang màn mới.
     *
     * Cảnh giống hệt cảnh đang chạy thì KHÔNG dựng lại: hai màn liền nhau hay
     * dùng chung tấm tinh vân, dựng lại chỉ để nó nhảy về vị trí cuộn ban đầu
     * ngay giữa lúc người chơi đang nhìn - một cú giật vô cớ.
     */
    setStage: function (stage) {
        // XOAY VÒNG chứ không kẹp. Có tám cảnh cho 200 màn: kẹp thì từ màn 8
        // trở đi ai cũng nhìn đúng một tấm nền suốt 193 màn còn lại, chơi một
        // lúc là không còn cảm giác đang đi tới đâu. gwCycle() cho màn 9 về
        // cảnh 1, màn 10 về cảnh 2... - dùng chung một hàm với địch/boss/màu
        // HUD nên cả màn hình luôn cùng một tông, không có cảnh băng giá mà
        // địch màu lửa.
        var i  = gwCycle(stage);
        var sc = GW_BG_SCENES[i];
        var t  = GW_THEMES[i];

        if (this._scene !== sc) {
            this._scene = sc;
            this._clearLayers();
            var mk = [
                [sc.sky,  GW_BG_SKY],
                [sc.belt, GW_BG_BELT],
                [sc.wall, GW_BG_WALL]
            ];
            for (var m = 0; m < mk.length; m++) {
                if (!mk[m][0]) continue;
                var L = this._makeTileLayer(mk[m][0], mk[m][1]);
                if (L) this._layers.push(L);
            }
        }

        // Nhuộm NHẸ tấm tinh vân về phía màu chủ đạo của màn. Nhuộm nhẹ vì
        // setColor là phép NHÂN: kéo mạnh về nebula (vốn là màu tối, ví dụ
        // [20,60,60]) sẽ dìm cả tấm ảnh xuống gần đen. Trộn 30% với trắng thì
        // sắc độ đổi đủ để nhận ra mà độ sáng gần như giữ nguyên.
        var n = t.nebula;
        var mix = function (c) { return Math.round(255 - (255 - Math.min(255, c * 2.6)) * 0.30); };
        var tint = cc.color(mix(n[0]), mix(n[1]), mix(n[2]));
        if (this._layers.length) {
            var sky = this._layers[0].sps;
            for (var s = 0; s < sky.length; s++) sky[s].setColor(tint);
        }

        // Gradient lót vẫn đổi theo màn: những lúc ảnh chưa nạp xong nó là thứ
        // duy nhất người chơi thấy.
        var g = function (m) {
            return cc.color(Math.min(255, Math.round(n[0] * m)),
                            Math.min(255, Math.round(n[1] * m)),
                            Math.min(255, Math.round(n[2] * m)));
        };
        this._sky.setStartColor(g(1.20));
        this._sky.setEndColor(g(0.45));
    },

    /** @param dt giây trôi qua từ khung hình trước */
    update: function (dt) {
        if (this._stars) {
            for (var s = 0; s < this._stars.length; s++) {
                var d = this._stars[s];
                var sy = d.getPositionY() - 6 * dt;
                if (sy <= -this._H) sy += this._H * 2;
                d.setPositionY(sy);
            }
        }

        for (var i = 0; i < this._layers.length; i++) {
            var L = this._layers[i];
            var span = L.h * L.sps.length;
            for (var j = 0; j < L.sps.length; j++) {
                var sp = L.sps[j];
                var y = sp.getPositionY() - L.speed * dt;
                // Nhấc bản đã trôi hết lên trên bản kia. Dùng while chứ không
                // if: khi máy khựng một nhịp dài, dt có thể lớn hơn cả chiều
                // cao một tấm, lúc đó một lần cộng vẫn chưa đủ đưa nó lên.
                while (y <= -L.h) y += span;
                sp.setPositionY(y);
            }
        }
    }
});
