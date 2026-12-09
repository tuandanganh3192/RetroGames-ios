/**
 * StackAssets.js — nơi DUY NHẤT biết vai trò nào ứng với file ảnh nào.
 *
 * Cùng lý do tồn tại như BBAssets/PSAssets: 44 file PNG + 1 TTF trong
 * res/Stack là hàng trích từ bundle Stack (Ketchapp). Từng file lấy từ đâu
 * ghi trong tools/extract_stack_art.py; `python tools/extract_stack_art.py
 * --verify` đối chiếu lại được. Nếu lớp game gọi thẳng
 * 'res/Stack/stk_diamond.png' thì hôm thay bộ art là phải đục lại cả game —
 * đúng như lần đổi đồng xu thành viên kim cương vừa rồi, sửa mỗi bảng ICONS.
 *
 * BA điều về game này đáng ghi lại, vì chúng quyết định file này ngắn hơn
 * hẳn BBAssets:
 *
 *  1. KHỐI KHÔNG CÓ ẢNH. Stack dựng khối bằng mesh hộp + material tô màu;
 *     lục hết 7.172 Sprite và 2.925 Texture2D trong bundle không ra một ảnh
 *     khối nào. Nên khối vẽ bằng DrawNode, còn MÀU thì lấy nguyên bảng gốc
 *     (STK_PALETTES trong StackDefs.js). Đây là sai khác lớn nhất so với bản
 *     gốc và nó được khai báo trong báo cáo, không giấu sau một hàm helper.
 *
 *  2. NỀN là ảnh gốc thật: 'GradientBG' của bản gốc là một ô gradient 64x64,
 *     bản gốc kéo nó full màn rồi tô màu bằng CSColorManager.SetBackgroundColor.
 *     Ở đây làm y hệt — setColor lên cc.Sprite chạy thật trên JSB.
 *
 *  3. Tuyệt đối không dùng ccui.Scale9Sprite cho khung. stk_panel.png là khối
 *     bo góc ĐẶC (kch_RoundButton), kéo giãn bằng setScaleX/Y thì góc bị méo
 *     nhẹ nhưng không rách; còn Scale9Sprite thì setOpacity không tin được
 *     trên JSB. Cùng bài học với PocketSort.
 *
 *     "Méo nhẹ" chỉ đúng với khung gần vuông. Bảng tổng kết cuối ván rộng gấp
 *     rưỡi chiều cao, ở đó cái méo thành nhìn thấy được (#429) — nên có
 *     makeFrame: tự ghép 9-slice bằng texture rect, cung bo giữ tròn ở mọi khổ
 *     mà vẫn không phải nhờ tới Scale9Sprite.
 */

var STKAssets = (function () {

    var DIR = 'res/Stack/';

    // Icon một tầng: tên file là 'stk_' + tên ở đây.
    //
    // 'diamond' thay chỗ 'coin' cũ: tiền của Stack bản gốc là VIÊN KIM CƯƠNG
    // (bộ icon gốc đặt tên `cs_gem*`), không phải đồng xu vàng. Đồng xu là art
    // của chế độ StackCity, mình lấy nhầm. Xem chú thích ở
    // tools/extract_stack_art.py chỗ 'stk_diamond.png'.
    var ICONS = ['diamond', 'crown', 'star', 'gem', 'heart', 'check', 'lock',
                 'equipped', 'new', 'close', 'back', 'ok', 'finger', 'arrow',
                 'floor', 'mission', 'skin', 'store', 'home', 'rank',
                 'settings', 'alert', 'xp',
                 // 'ad' (cuộn phim + tam giác PLAY) mượn từ Galaxy Wing chứ
                 // không có trong bundle Stack gốc: bản gốc không có chỗ nào
                 // đổi quảng cáo lấy thưởng nên không cần icon này, còn mình
                 // thì có. Mỗi phần CDN là hộp kín tự chứa blob nên chép hẳn
                 // một bản vào res/Stack chứ không trỏ sang res/GalaxyWing.
                 'ad'];

    // Ảnh nền / khung / hiệu ứng — tách khỏi ICONS vì chúng dùng qua helper
    // riêng chứ không qua makeIcon.
    var PLATES = ['gradient', 'panel', 'ring', 'quad', 'shadow', 'logo',
                  'sparkle', 'spark_s'];

    var _ready = false;

    /**
     * BẢN VẼ MÀN SAO — bốc MỘT LẦN cho cả phiên chơi (#248).
     *
     * Sảnh và bàn chơi là hai lớp khác nhau nhưng phải trông là MỘT màn hình:
     * chạm vào khối ở sảnh là vào ván ngay tại chỗ, không được thấy cú chuyển.
     * Nền (dải màu) và cột gạch đã khớp tuyệt đối từ trước; chỉ còn bầu trời là
     * lệch, vì mỗi lần gọi makeStarField lại bốc `Math.random()` mới — hai chục
     * đốm sáng nhảy sang chỗ khác đúng khung hình người chơi chạm xuống, và đó
     * là thứ DUY NHẤT còn tố cáo rằng vừa có một lớp bị thay.
     *
     * Nên toạ độ/cỡ/độ mờ/nhịp thở của từng ngôi bốc một lần rồi ghim vào đây;
     * mọi lượt gọi sau dựng lại ĐÚNG bầu trời ấy. Vẫn ngẫu nhiên (mỗi lần mở
     * game một bầu trời khác), chỉ là ngẫu nhiên một lần thay vì mỗi lần vẽ.
     *
     * Toạ độ lưu dạng PHÂN SỐ của bề ngang/cao: sảnh và bàn chơi cùng cc.winSize
     * nên thực tế luôn nhân với cùng một cặp số, nhưng lưu phân số thì đổi cỡ
     * màn (xoay, chia đôi màn) cũng không sinh ra một bầu trời thứ hai.
     */
    var _starPlan = null;

    function _starPlanFor(count) {
        if (_starPlan && _starPlan.length === count) return _starPlan;
        var plan = [];
        for (var i = 0; i < count; i++) {
            var t1 = 3 + Math.random() * 4;     // nhịp phồng xẹp
            var t2 = 2.2 + Math.random() * 2.8; // nhịp sáng tối
            var t3 = 9 + Math.random() * 6;     // nhịp trôi dọc
            plan.push({
                fx: Math.random(), fy: Math.random(),
                tw: 7 + Math.random() * 10,
                op: Math.round(95 + Math.random() * 120),
                t1: t1, p1: Math.random() * t1,
                t2: t2, p2: Math.random() * t2,
                t3: t3, p3: Math.random() * t3
            });
        }
        _starPlan = plan;
        return plan;
    }

    function _path(name) { return DIR + 'stk_' + name + '.png'; }

    function _skinPath(id) { return DIR + 'stk_skin_' + id + '.png'; }

    function _allPaths() {
        var out = [], i;
        for (i = 0; i < ICONS.length; i++) out.push(_path(ICONS[i]));
        for (i = 0; i < PLATES.length; i++) out.push(_path(PLATES[i]));
        for (i = 0; i < STK_SKINS.length; i++) out.push(_skinPath(STK_SKINS[i].id));
        return out;
    }

    /** Dựng sprite rồi co về bề ngang tw. tw <= 0 giữ nguyên cỡ gốc. */
    function _make(path, tw) {
        var sp = new cc.Sprite(path);
        var w = sp.getContentSize().width;
        if (tw > 0 && w > 0) sp.setScale(tw / w);
        sp.stopAllActions();   // helper dựng sprite có thể tự gắn action lặp
        return sp;
    }

    return {

        preload: function (cb) {
            if (_ready) { if (cb) cb(); return; }
            cc.loader.load(_allPaths(), function () {
                _ready = true;
                if (cb) cb();
            });
        },

        ready: function () { return _ready; },

        /**
         * DẢI NỀN DỌC hai màu — nền thật của cả game lẫn sảnh.
         *
         * Vì sao KHÔNG dùng stk_gradient.png: ảnh gốc ấy là dải NGANG (trong mờ
         * ở mép trái, đục ở giữa, mờ dần sang phải — đo bằng PIL: alpha 9 ở
         * x=0, 255 ở giữa, 56 ở x=63) chứ không phải dải dọc. Bản gốc dùng nó
         * làm quầng sáng rồi tô một màu phẳng lên; kéo full màn thì nó chỉ là
         * một vệt sáng dọc giữa màn. Cái người chơi thấy trong ảnh bản gốc là
         * chuyển sắc TRÊN xuống DƯỚI, thứ đó phải dựng bằng gradient thật.
         *
         * cc.LayerGradient nội suy tới từng dòng pixel nên không có vạch bậc,
         * và đổi màu bằng setStartColor/setEndColor mỗi khung là RẺ — không cấp
         * lại buffer đỉnh như clear/redraw một DrawNode. Đúng cách Galaxy Wing
         * dựng bầu trời, đã chạy thật trên JSB.
         *
         * Véc-tơ (0, -1): startColor ở TRÊN, endColor ở DƯỚI.
         */
        makeGradient: function (W, H, top, bot) {
            var lg = new cc.LayerGradient(top, bot, cc.p(0, -1));
            lg.setContentSize(cc.size(W, H));
            return lg;
        },

        /**
         * Một NÉT THẲNG trắng dài `len`, dày `th`, tâm ở giữa nét.
         *
         * Bốn nét ghép thành một vòng sóng hình thoi. Phải là cc.Sprite chứ
         * không phải cc.DrawNode: vòng sóng mờ dần bằng cc.fadeOut, mà
         * setOpacity trên DrawNode thì không tin được trên JSB. stk_quad.png là
         * ô trắng đặc 8x8 của chính bản gốc nên kéo giãn ra sao cũng không rách.
         *
         * Trả về sprite ĐÃ đặt scale; hàm gọi muốn phóng nét dài ra thì nhân
         * vào getScaleX() chứ đừng truyền số tuyệt đối cho cc.scaleTo — cùng
         * cái bẫy đã làm đàn xu của sảnh phình to bằng ảnh gốc.
         */
        makeBar: function (len, th) {
            var sp = new cc.Sprite(_path('quad'));
            var s = sp.getContentSize();
            if (s.width > 0 && s.height > 0) {
                sp.setScaleX(len / s.width);
                sp.setScaleY(th / s.height);
            }
            sp.setAnchorPoint(cc.p(0.5, 0.5));
            sp.stopAllActions();
            return sp;
        },

        /**
         * Khung bo góc đặc, kéo về đúng w x h.
         * Trả cc.Sprite thường nên setColor/setOpacity chạy thật trên JSB.
         *
         * CHỈ DÙNG CHO KHUNG GẦN VUÔNG. Hai hệ số scale khác nhau thì cung bo ở
         * góc biến thành cung elip — với khung dài như bảng tổng kết cuối ván thì
         * cái méo ấy nhìn ra ngay. Chỗ đó dùng makeFrame.
         */
        makePanel: function (w, h) {
            var sp = new cc.Sprite(_path('panel'));
            var s = sp.getContentSize();
            if (s.width > 0 && s.height > 0) { sp.setScaleX(w / s.width); sp.setScaleY(h / s.height); }
            return sp;
        },

        /**
         * KHUNG BO GÓC KHÔNG MÉO Ở MỌI KHỔ — bản thay makePanel cho khung dài.
         *
         * stk_panel.png (kch_RoundButton của bản gốc) là ô vuông 128 px bo góc
         * bán kính 36 px. Kéo nó thành 330x220 là hai hệ số 2,58 và 1,72, cung
         * tròn ở bốn góc thành cung ELIP dẹt — đúng cái "nền vừa méo" của #429.
         *
         * Ở đây CẮT LẤY BỐN GÓC của chính ảnh ấy (cc.Sprite nhận texture rect,
         * lối PocketSortAssets.makeWood và GalaxyWing đang dùng, nên chắc chắn
         * chạy trên JSB này) rồi phóng CÙNG MỘT hệ số cho cả bốn: cung bo giữ
         * nguyên hình tròn dù khung dài ngắn thế nào.
         *
         * Phần ruột KHÔNG lấy từ ảnh panel mà đắp bằng HAI ô stk_quad.png bắt
         * chéo nhau:
         *
         *      ô dọc   (w - 2r) x h          ô ngang   w x (h - 2r)
         *
         * hợp của hai ô đó cộng bốn lát góc ra đúng hình chữ nhật bo góc. Quad là
         * ô trắng ĐẶC 8x8 nên kéo bao nhiêu cũng không có gì méo được, còn cạnh
         * thẳng thì không cần khử răng cưa — chỉ góc mới cần, mà góc là ảnh thật.
         * Ba lớp cùng một màu nên chỗ chúng trùm nhau không thấy được.
         *
         * Hai ô đắp NỚI THÊM 1 px mỗi bên để mép của chúng chui xuống dưới lát
         * góc: khít đúng bằng 0 thì chỉ cần làm tròn toạ độ lệch nửa pixel là hở
         * ra một sợi tóc chạy dọc mép khung.
         *
         * Màu và độ mờ truyền vào chứ không để bên gọi setColor lên node cha:
         * cascade color/opacity trên JSB không đáng tin, mà đây là SÁU sprite rời.
         */
        makeFrame: function (w, h, r, col, op) {
            var S = 128;          // cạnh ảnh gốc
            var C = 46;           // lát góc cắt 46 px: ôm trọn cung bo 36 px và
                                  // còn 10 px mép thẳng để ghép vào ô đắp
            var node = new cc.Node();
            var rr = Math.round(r > 0 ? r : 18);
            // Góc không bao giờ được to hơn nửa cạnh ngắn, không thì hai lát góc
            // đối diện chồm qua nhau và ô đắp mang bề rộng âm.
            var lim = Math.floor(Math.min(w, h) / 2);
            if (rr > lim) rr = lim;
            var k = rr / C;

            // rect đo theo hệ toạ độ ẢNH (gốc ở góc TRÊN-TRÁI, y đi xuống), khác
            // hệ toạ độ node (gốc dưới-trái, y đi lên) — nên hàng rect đầu là
            // hai góc TRÊN của khung.
            var rects = [cc.rect(0, 0, C, C),         cc.rect(S - C, 0, C, C),
                         cc.rect(0, S - C, C, C),     cc.rect(S - C, S - C, C, C)];
            var xL = -w / 2 + rr / 2, xR = w / 2 - rr / 2;
            var yT =  h / 2 - rr / 2, yB = -h / 2 + rr / 2;
            var pos = [cc.p(xL, yT), cc.p(xR, yT), cc.p(xL, yB), cc.p(xR, yB)];

            var i, sp;
            for (i = 0; i < 4; i++) {
                sp = new cc.Sprite(_path('panel'), rects[i]);
                sp.setScale(k);
                sp.setPosition(pos[i]);
                if (col) sp.setColor(col);
                if (typeof op === 'number') sp.setOpacity(op);
                node.addChild(sp, 1);
            }

            var fills = [[w - rr * 2 + 2, h], [w, h - rr * 2 + 2]];
            for (i = 0; i < 2; i++) {
                if (!(fills[i][0] > 0) || !(fills[i][1] > 0)) continue;
                sp = this.makeQuad(fills[i][0], fills[i][1]);
                if (col) sp.setColor(col);
                if (typeof op === 'number') sp.setOpacity(op);
                node.addChild(sp, 0);
            }
            return node;
        },

        /** Vòng tròn viền — hiệu ứng lan ra lúc đặt khít. */
        makeRing: function (tw) { return _make(_path('ring'), tw); },

        /** Ô vuông trắng đặc 8x8 của bản gốc: chỗ nào cần mảng màu đổi được thì dùng nó. */
        makeQuad: function (w, h) {
            var sp = new cc.Sprite(_path('quad'));
            var s = sp.getContentSize();
            if (s.width > 0 && s.height > 0) { sp.setScaleX(w / s.width); sp.setScaleY(h / s.height); }
            return sp;
        },

        makeLogo: function (tw) { return _make(_path('logo'), tw); },
        makeShadow: function (tw) { return _make(_path('shadow'), tw); },

        /** Hạt lấp lánh gốc (Twingkle2 / twingkle) — hiệu ứng đặt khít. */
        makeSparkle: function (tw, small) {
            return _make(_path(small ? 'spark_s' : 'sparkle'), tw);
        },

        /**
         * MÀN SAO NỀN — mảng đốm sáng trôi rất chậm, đặt sau cả tháp.
         *
         * Dùng lại chính stk_spark_s.png (twingkle của bản gốc, 32x32) chứ
         * không vẽ chấm bằng DrawNode: một là không bịa thêm art, hai là
         * setOpacity trên DrawNode không tin được trên JSB còn trên cc.Sprite
         * thì chạy thật — mà cả hiệu ứng này sống bằng chuyện mỗi đốm một độ
         * mờ khác nhau.
         *
         * BA CON SỐ, VÀ VÌ SAO BỘ SỐ CŨ RA MÀN HÌNH TRỐNG (#271).
         *
         * Bộ cũ là 34 đốm, bề ngang 3..7 px, độ mờ 40..130. Ba con số ấy đều
         * chọn theo lý lẽ "sao phải chìm sau khối", và cộng lại thì chúng chìm
         * đến mức KHÔNG CÒN Ở ĐÓ: một đốm 4 px với alpha 60 nằm trên dải xanh
         * ngọc sáng chênh chưa tới 5/255 so với nền, mà màn thiết kế lại đang bị
         * phóng 1,8 lần nên đốm ấy vẽ ra 7 px mờ tịt trên một máy 6 inch. Chụp
         * màn hình so từng pixel cũng khó tìm ra, nói gì mắt thường.
         *
         *  - bề ngang 7..17 px: hạt gốc 32 px nên scale 0,22..0,53 — vẫn dưới 1
         *    nên không có chuyện phóng ảnh gốc lên cho nhoè. Ở cỡ này nhìn ra
         *    ĐỐM SÁNG có quầng, chưa tới mức đọc được bốn cánh của ảnh gốc.
         *  - độ mờ đỉnh 95..215 / 255: đủ nổi trên cả nền sáng lẫn nền tối, mà
         *    trần 215 vẫn dưới 255 của khối và của chữ điểm nên tầng lớp không
         *    đảo.
         *
         * ── THƯA ĐI VÀ THỞ THẬT (#307) ───────────────────────────────
         *
         * Số đốm mặc định hạ 46 -> 20. 46 đốm trên màn thiết kế 500 x 889 là
         * mỗi đốm gánh 9,7k px2 (ô 98x98), nghĩa là chỗ nào cũng có sao, mà chỗ
         * nào cũng có sao thì mắt đọc ra một lớp nhiễu chứ không ra bầu trời.
         * 20 đốm cho ô ~149x149, đủ thưa để từng ngôi tách ra thành một điểm
         * sáng riêng — và chỉ khi tách riêng thì cái nhấp nháy mới có nghĩa.
         *
         * Nhấp nháy nay là HAI thứ cùng lúc: co giãn scale VÀ đổi độ mờ. Bản cũ
         * chỉ co giãn với lý do "opacity đang gánh việc phân tầng xa/gần", và
         * đúng là thế — nên độ mờ không chạy tự do mà dao động quanh mức riêng
         * của từng ngôi (0,42..1,00 lần mức ấy). Ngôi mờ vẫn luôn mờ hơn ngôi
         * tỏ, chiều sâu còn nguyên, mà cả hai đều thở.
         *
         * LỆCH PHA THẬT, KHÔNG PHẢI "CHU KỲ KHÁC NHAU". Bản cũ chỉ bốc mỗi đốm
         * một chu kỳ khác nhau; ở giây thứ 0 thì cả màn cùng bắt đầu phồng lên
         * từ đáy, tức là đúng cái nháy đồng loạt cần tránh, chỉ tan dần sau vài
         * giây. Nay mỗi nhịp bắt đầu bằng một cc.delayTime dài ngẫu nhiên trong
         * cả một chu kỳ, nên ngay khung hình đầu đã mỗi ngôi một pha.
         *
         * BẪY JSB, VÀ ĐƯỜNG VÒNG: cc.repeatForever nhét TRONG cc.sequence bị
         * nuốt im — không lỗi, chỉ là chạy một lần rồi thôi. Nhưng cc.repeat thì
         * KHÁC: nó là ActionInterval (có thời lượng hữu hạn) nên lồng trong
         * sequence chạy bình thường. Nhờ vậy mới có chỗ nhét cc.delayTime lấy
         * pha. 999 vòng * 3..7 s = trên một giờ liên tục, dài hơn mọi phiên chơi.
         */
        makeStarField: function (W, H, n) {
            var node = new cc.Node();
            var count = (n > 0) ? n : 20;
            var plan = _starPlanFor(count);
            for (var i = 0; i < count; i++) {
                var st = plan[i];
                var sp = new cc.Sprite(_path('spark_s'));
                var s = sp.getContentSize();
                var tw = st.tw;
                if (s.width > 0) sp.setScale(tw / s.width);
                sp.setPosition(st.fx * W, st.fy * H);

                var op = st.op;                                  // mức sáng riêng
                var opLow = Math.round(op * 0.42);
                sp.setOpacity(op);

                // Nhịp 1 — phồng xẹp. easeSineInOut để không có cú giật ở hai đầu.
                var sc = sp.getScale();
                var t1 = st.t1;
                sp.runAction(cc.sequence(
                    cc.delayTime(st.p1),
                    cc.repeat(cc.sequence(
                        cc.scaleTo(t1 * 0.5, sc * 1.55).easing(cc.easeSineInOut()),
                        cc.scaleTo(t1 * 0.5, sc).easing(cc.easeSineInOut())
                    ), 999)
                ));

                // Nhịp 2 — sáng tối. Chu kỳ CỐ Ý lệch khỏi nhịp 1 (2,2..5,0 s so
                // với 3..7 s) để trong cùng một ngôi sao, lúc to nhất không
                // trùng lúc sáng nhất — trùng thì hai nhịp cộng lại thành một
                // cái chớp đèn, tách ra mới ra lấp lánh.
                var t2 = st.t2;
                sp.runAction(cc.sequence(
                    cc.delayTime(st.p2),
                    cc.repeat(cc.sequence(
                        cc.fadeTo(t2 * 0.5, opLow).easing(cc.easeSineInOut()),
                        cc.fadeTo(t2 * 0.5, op).easing(cc.easeSineInOut())
                    ), 999)
                ));

                // Nhịp 3 — trôi dọc +-9 px trong 9..15 s: đủ để bầu trời không
                // chết cứng, mà chậm tới mức không ai bắt được nó đang chuyển
                // động.
                var t3 = st.t3;
                var dy = 9;
                sp.runAction(cc.sequence(
                    cc.delayTime(st.p3),
                    cc.repeat(cc.sequence(
                        cc.moveBy(t3 * 0.5, cc.p(0, dy)).easing(cc.easeSineInOut()),
                        cc.moveBy(t3 * 0.5, cc.p(0, -dy)).easing(cc.easeSineInOut())
                    ), 999)
                ));

                node.addChild(sp);
            }
            return node;
        },

        makeIcon: function (name, tw) {
            for (var i = 0; i < ICONS.length; i++) {
                if (ICONS[i] === name) return _make(_path(name), tw);
            }
            cc.log('STKAssets: khong co icon ' + name);
            return _make(_path('alert'), tw);
        },

        /** Ảnh xem trước của một skin (đúng ảnh cửa hàng của bản gốc). */
        makeSkin: function (id, tw) { return _make(_skinPath(id), tw); },

        /**
         * HOA VĂN MẶT GẠCH — vẽ đè lên một viên vừa tô xong.
         *
         * Hàm này ở đây, không ở StackGameLayer, vì CẢ HAI nơi dựng gạch đều
         * cần: ván chơi (_drawBlock) và cột nền của sảnh (_cube). Chép đôi thì
         * hôm sửa hoa văn là sảnh và ván lệch nhau — đúng cái bẫy mà cột nền
         * của sảnh đã phải gánh một lần rồi (xem _baseCube).
         *
         * Bốn đỉnh MẶT TRÊN truyền vào theo đúng thứ tự _drawBlock dựng:
         *   A trước (thấp nhất) — B phải — C sau (cao nhất) — D trái
         * `h` là chiều cao mặt bên, `col` là màu mặt trên dạng [r,g,b],
         * `pat` là bản ghi lấy từ stkSkinPattern().
         *
         * VẼ ĐÚNG MỘT LẦN, đúng luật của cả file game: hàm chỉ nạp thêm đa giác
         * vào DrawNode mà bên gọi đang dựng, không giữ tham chiếu, không hẹn
         * vẽ lại. Và chỉ dùng drawPoly — JSB không có drawSolidPoly.
         */
        drawSkinPattern: function (dn, A, B, C, D, h, col, pat) {
            if (!pat) return;

            var none = cc.color(0, 0, 0, 0);
            // u chạy theo cạnh A→B (trục x), w chạy theo cạnh A→D (trục z).
            var ux = B.x - A.x, uy = B.y - A.y;
            var wx = D.x - A.x, wy = D.y - A.y;

            // Màu nét. Tuyệt đối nếu skin khai `col`, không thì suy từ mặt gạch:
            // sáng lên cho vật liệu trong (băng, đá quý), tối đi cho vật liệu đục.
            var ac;
            if (pat.col) {
                ac = [parseInt(pat.col.substr(0, 2), 16),
                      parseInt(pat.col.substr(2, 2), 16),
                      parseInt(pat.col.substr(4, 2), 16)];
            } else if (pat.lite) {
                ac = [col[0] + (255 - col[0]) * 0.55,
                      col[1] + (255 - col[1]) * 0.55,
                      col[2] + (255 - col[2]) * 0.55];
            } else {
                ac = [col[0] * 0.62, col[1] * 0.62, col[2] * 0.62];
            }
            // Ba mặt tối dần 1 / 0,72 / 0,50 — nét cũng phải theo, không thì nét
            // trên mặt bên trái sáng hơn chính cái mặt nó nằm lên.
            var shade = function (f) {
                return cc.color(Math.round(ac[0] * f),
                                Math.round(ac[1] * f),
                                Math.round(ac[2] * f));
            };
            var cTop = shade(1), cRight = shade(0.72), cLeft = shade(0.50);

            var i, k, d, th, e;

            // ── Dải ngang trên hai mặt bên ─────────────────────────────
            //
            // Đo từ MẶT TRÊN xuống và giới hạn trong một tầng gạch: viên nền của
            // cả sảnh lẫn ván cao hơn 400 px (cái bệ chạy hết màn), rải đều dải
            // trên đó thì ra một cái thang chứ không phải chồng vật liệu.
            if (pat.bands > 0) {
                var hb = Math.min(h, STK_LEVEL_H);
                var gap = hb / pat.bands;
                th = Math.max(1.5, gap * 0.22);
                for (k = 1; k < pat.bands; k++) {
                    d = k * gap;
                    dn.drawPoly([cc.p(A.x, A.y - d), cc.p(B.x, B.y - d),
                                 cc.p(B.x, B.y - d - th), cc.p(A.x, A.y - d - th)],
                                cRight, 0, none);
                    dn.drawPoly([cc.p(D.x, D.y - d), cc.p(A.x, A.y - d),
                                 cc.p(A.x, A.y - d - th), cc.p(D.x, D.y - d - th)],
                                cLeft, 0, none);
                }
            }

            // ── Kẻ ô trên mặt trên ─────────────────────────────────────
            //
            // Nét chạy song song cạnh, dày e phần của cạnh kia. Không kẻ ở mép
            // (k chạy từ 1) — mép đã là đường viền giữa mặt trên và mặt bên rồi.
            if (pat.grid > 1) {
                e = 0.045;
                for (k = 1; k < pat.grid; k++) {
                    var t = k / pat.grid;
                    // Nét dọc theo u, đặt tại độ sâu t trên trục w.
                    dn.drawPoly([
                        cc.p(A.x + wx * t,            A.y + wy * t),
                        cc.p(A.x + ux + wx * t,       A.y + uy + wy * t),
                        cc.p(A.x + ux + wx * (t + e), A.y + uy + wy * (t + e)),
                        cc.p(A.x + wx * (t + e),      A.y + wy * (t + e))
                    ], cTop, 0, none);
                    // Nét dọc theo w, đặt tại vị trí t trên trục u.
                    dn.drawPoly([
                        cc.p(A.x + ux * t,            A.y + uy * t),
                        cc.p(A.x + ux * (t + e),      A.y + uy * (t + e)),
                        cc.p(A.x + ux * (t + e) + wx, A.y + uy * (t + e) + wy),
                        cc.p(A.x + ux * t + wx,       A.y + uy * t + wy)
                    ], cTop, 0, none);
                }
            }

            // Một hình thoi con tâm (s, t) trên mặt trên, bán kính r theo cả hai
            // trục — vì mặt trên là hình bình hành nên hình con cũng là hình bình
            // hành đồng dạng, trông đúng như một khối nhỏ nằm trên.
            var quadAt = function (s, t, r, color) {
                var cx = A.x + ux * s + wx * t;
                var cy = A.y + uy * s + wy * t;
                dn.drawPoly([
                    cc.p(cx - ux * r - wx * r, cy - uy * r - wy * r),
                    cc.p(cx + ux * r - wx * r, cy + uy * r - wy * r),
                    cc.p(cx + ux * r + wx * r, cy + uy * r + wy * r),
                    cc.p(cx - ux * r + wx * r, cy - uy * r + wy * r)
                ], color, 0, none);
            };

            // ── Núm (lego) ─────────────────────────────────────────────
            if (pat.studs > 0) {
                var n = pat.studs, r = 0.5 / n * 0.52;
                for (i = 0; i < n; i++) {
                    for (k = 0; k < n; k++) {
                        quadAt((i + 0.5) / n, (k + 0.5) / n, r, cTop);
                    }
                }
            }

            // ── Gờ / mặt cắt giữa mặt trên ─────────────────────────────
            if (pat.inset) quadAt(0.5, 0.5, 0.30, cTop);
        }
    };
})();
