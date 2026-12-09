/**
 * GalaxyWingBackground - nền vũ trụ cuộn nhiều lớp, đổi cảnh theo màn.
 *
 * RESKIN 03/11: ba lớp tile Galaxiga (sky_* / belt_* / wall_*) bên dưới đã bỏ,
 * thay bằng 4 cảnh vẽ mới theo mockup anh duyệt - mỗi cảnh một dải cuộn liền
 * (gw_scene_<tên>_0/_1.webp), xem GW_BG_SCENES. Phần chữ dưới đây giữ để biết
 * vì sao nền cuộn và đổi cảnh theo màn; chi tiết sky/belt/wall là lịch sử.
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

// Cảnh của từng màn (reskin 03/11, anh chọn 4 nền mockup 2-3-4-5). Chỉ số = số
// màn, phần tử 0 bỏ trống cho khớp GW_THEMES. Hai màn liền nhau chung một cảnh
// nên sang màn mới nền KHÔNG giật về đầu (setStage bỏ qua khi cảnh không đổi);
// đổi cảnh mỗi hai màn là đủ để thấy mình đã bay sang vùng trời khác.
//
// Mỗi cảnh là MỘT dải cuộn dọc vô hạn, cắt làm hai tấm WebP 720x967:
//   gw_scene_<tên>_0 = nửa DƯỚI = khung hình đầu tiên, y hệt mockup đã duyệt;
//   gw_scene_<tên>_1 = nửa TRÊN = đoạn bay tiếp, không lặp vật chính (hố đen,
//                      hành tinh) để trong một màn hình không thấy hai cái.
// Hai chỗ nối (0->1 và vòng 1->0) đã trộn mờ sẵn lúc ghép (gw-reskin-art/scene/
// build.py), nên xếp xen kẽ 0,1,0,1 là liền mạch.
var GW_BG_SCENES = [
    null,
    'ocean', 'ocean',      // 1-2 bay trên hành tinh biển phát sáng
    'ice', 'ice',          // 3-4 vành đai băng của hành tinh khí
    'trench', 'trench',    // 5-6 hẻm trạm vũ trụ
    'hole', 'hole'         // 7-8 hố đen
];

// Tốc độ trôi của dải cảnh (đơn vị thiết kế / giây). Chậm hơn hẳn địch bổ nhào
// để địch không trông như đứng yên, đủ nhanh để thấy đang bay.
var GW_BG_SPEED = 20;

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
     * Dựng dải cảnh: các tấm xen kẽ _0,_1,_0,_1 xếp chồng dọc, co theo bề ngang
     * màn. Luôn CHẴN tấm để lúc tấm dưới cùng trôi hết và nhấc lên đỉnh thì thứ
     * tự 0/1 vẫn đúng. Ảnh nạp lúc đổi cảnh (không nằm trong GW_ART) để không
     * phải giữ cả 8 tấm trong bộ nhớ.
     *
     * @return object lớp, hoặc null nếu ảnh không nạp được (mạng đứt / thiếu file)
     */
    _makeScene: function (name) {
        var paths = [GWAssets.dir() + 'gw_scene_' + name + '_0.webp',
                     GWAssets.dir() + 'gw_scene_' + name + '_1.webp'];
        var tex = [cc.textureCache.addImage(paths[0]), cc.textureCache.addImage(paths[1])];
        if (!tex[0] || !tex[1]) return null;
        var k = this._W / tex[0].getPixelsWide();
        var tileH = tex[0].getPixelsHigh() * k;
        var n = Math.ceil(this._H / tileH) + 1;
        if (n % 2) n++;
        var sps = [];
        for (var i = 0; i < n; i++) {
            var sp = new cc.Sprite(tex[i % 2]);
            sp.setScale(k);
            sp.setAnchorPoint(cc.p(0.5, 0));
            sp.setPosition(this._W * 0.5, i * tileH);
            this.addChild(sp, -40);
            sps.push(sp);
        }
        return { sps: sps, h: tileH, speed: GW_BG_SPEED };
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
     * Cảnh giống hệt cảnh đang chạy thì KHÔNG dựng lại: hai màn liền nhau dùng
     * chung cảnh, dựng lại chỉ để nó nhảy về vị trí cuộn ban đầu ngay giữa lúc
     * người chơi đang nhìn - một cú giật vô cớ.
     *
     * Dải gradient đáy vẫn lấy màu GW_THEMES: nó chỉ lộ ra khi ảnh cảnh không
     * nạp được, lúc đó ít ra màn vẫn có bầu trời đúng tông.
     */
    setStage: function (stage) {
        var i  = gwCycle(stage);
        var sc = GW_BG_SCENES[i];
        var t  = GW_THEMES[i];

        if (this._scene !== sc) {
            this._scene = sc;
            this._clearLayers();
            var L = this._makeScene(sc);
            if (L) this._layers.push(L);
        }

        var n = t.nebula;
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
