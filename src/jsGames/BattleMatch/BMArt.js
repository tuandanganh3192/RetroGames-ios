// FILE: src/jsGames/BattleMatch/BMArt.js
/**
 * BMArt — art gốc Battle Match 3 cho Battle Match (engine chép từ Monster Catch): nạp các atlas + ảnh lớn, dựng sprite
 * tk2d đúng neo/tỉ lệ, sprite 9-slice (tk2dSlicedSprite), sprite tô vòng (tk2dRadialSprite) và chữ kiểu TextMeshPro.
 *
 * Mọi kích thước tính bằng px GỐC (khung 1080 ngang của bản Unity); node "stage" của game scale K = winW/1080.
 * Khoá BMArtMeta.f là "<Bộ>/<sprite>" (vd "OfficialSpriteCollection/btn_yellow"); hiệu ứng "fx/<texture>", icon trong chữ
 * TMP "tsp/icon_gemText_<N>". BMArtMeta.f[khoá] = [neoX, neoY, px/điểm ảnh, w, h, atlas (-1 = ảnh riêng), px/texel
 * (, [kx, ky])]. Phần tử 8 chỉ có ở ảnh lớn đã thay bằng tranh khác cỡ (reskin bắt thú: nền trận dải 61x1280 -> tranh
 * đồng cỏ): w, h = cỡ ảnh mới, kx / ky = điểm ảnh gốc / texel mới theo từng trục, để cỡ hiển thị y như ảnh gốc.
 * Khung trong SpriteFrameCache mang tiền tố PREFIX "bm/" (tools/bm_art.py ghi plist như vậy): hai game cùng một phiên app
 * dùng chung SpriteFrameCache, addSpriteFrames bỏ qua tên khung đã có, mà bộ tk2d của Monster Catch trùng tên y hệt —
 * không có tiền tố thì game mở sau vẽ khung của game mở trước. Mọi chỗ tạo sprite / khung từ khoá phải qua PREFIX.
 *
 * Bài học JSB của repo (TonkUi, GalaxyWingUi, RoyalMatch):
 *  - addSpriteFrames truyền ĐỦ plist + png (đường đầy đủ), không thì trên máy tìm texture sai chỗ.
 *  - enableOutline/enableShadow không ổn định giữa các máy: viền = 8 bản chữ lệch, bóng = 1 bản chữ lệch.
 *  - setColor/setOpacity trên Scale9Sprite không tin được: khung 9-slice có màu thì nhuộm trước bằng
 *    sprite thường, ở đây chỉ nhuộm sprite thường; 9-slice giữ màu ảnh (đa số khung tk2d để trắng).
 */
var BMArt = (function () {
    var DIR = 'res/BattleMatch/';
    // lilita: Lilita One (OFL) — chữ tiêu đề tròn đậm của reskin (mockup bm_m_daily), không có trong game gốc
    var FONT = { noto: DIR + 'fonts/NotoSans-Bold.ttf', lalezar: DIR + 'fonts/Lalezar-Regular.ttf',
                 lilita: DIR + 'fonts/LilitaOne-Regular.ttf' };
    // (ascender, descender) / em theo hhea: hộp chữ cocos cao đúng (asc - desc) x cỡ chữ
    var METRIC = { noto: [1.069, 0.293], lalezar: [0.979, 0.588], lilita: [0.923, 0.22] };
    // PointSize của TMP_FontAsset gốc: m_lineSpacing (spec.ls) tính theo đơn vị font asset -> px = ls x cỡ / PointSize
    var POINT = { noto: 50, lalezar: 51, lilita: 50 };
    // bề rộng dấu cách (em, hmtx): nhãn cocos không tính dấu cách CUỐI vào contentSize ("200 " + icon gem dính sát)
    var SPACE = { noto: 0.26, lalezar: 0.15, lilita: 0.188 };
    // Trang atlas font cocos 512 x 512, FontAtlas chép glyph vào trang KHÔNG kiểm biên: cỡ mà chiều cao dòng
    // (asc + desc) vượt 512 là ghi tràn heap, SIGSEGV trên GLThread (Monster Catch: nút "Unlock prev area first" auto
    // [20, 720]). Nhãn lớn hơn CAP dựng ở CAP rồi phóng node. Đo chữ thì đo một lần ở cỡ REF rồi nhân tỉ lệ.
    var CAP = 300, REF = 40;
    var M = BMArtMeta.f;
    /** Tiền tố tên khung trong SpriteFrameCache (khoá BMArtMeta.f không có). */
    var PREFIX = 'bm/';
    var _ready = false, _missing = {};
    var _S9 = (typeof ccui !== 'undefined' && ccui.Scale9Sprite) ? ccui.Scale9Sprite
            : (typeof cc !== 'undefined' && cc.Scale9Sprite) ? cc.Scale9Sprite : null;

    function warn(name) {
        if (_missing[name]) return;
        _missing[name] = 1;
        cc.log('BMArt: thieu sprite ' + name);
    }
    /** Tên ngắn (không có bộ) -> tên đầy đủ: tra lần đầu rồi nhớ. */
    var _short = null;
    function full(name) {
        if (!name || M[name]) return name;
        if (!_short) {
            _short = {};
            for (var k in M) {
                var s = k.substring(k.indexOf('/') + 1);
                if (!_short[s]) _short[s] = k;
            }
        }
        return _short[name] || name;
    }
    function hex(c) {
        if (!c) return null;
        return [parseInt(c.substr(1, 2), 16), parseInt(c.substr(3, 2), 16), parseInt(c.substr(5, 2), 16),
                c.length >= 9 ? parseInt(c.substr(7, 2), 16) : 255];
    }
    function tint(node, c) {
        var v = typeof c === 'string' ? hex(c) : c;
        if (!v) return;
        node.setColor(cc.color(v[0], v[1], v[2]));
        if (v[3] < 255) node.setOpacity(v[3]);
    }

    /*
     * tk2d/BlendVertexTintColor (vật liệu BlendTintSpriteCollect / MonsterBlendTintMaterial của quái và ô ký hiệu; GLES2 giải
     * nén từ sharedassets0): col = tex x màu đỉnh x _MultColor; col.rgb += _TintColor.rgb (lowp: kẹp [0, 1]). _TintColor
     * đen = ảnh thường, TRẮNG = bóng trắng đặc giữ nguyên alpha (MonsterBehavior.SetDamageEffect, FlatHealthBlock.
     * SetRemoveEffect). Cocos: đổi program của chính sprite sang shader trắng; tắt thì trả program mặc định của sprite.
     */
    var WVSH = 'attribute vec4 a_position;\nattribute vec2 a_texCoord;\nattribute vec4 a_color;\n' +
               '#ifdef GL_ES\nvarying lowp vec4 v_fragmentColor;\nvarying mediump vec2 v_texCoord;\n' +
               '#else\nvarying vec4 v_fragmentColor;\nvarying vec2 v_texCoord;\n#endif\n' +
               'void main() {\n    gl_Position = CC_PMatrix * a_position;\n    v_fragmentColor = a_color;\n' +
               '    v_texCoord = a_texCoord;\n}\n';
    function whiteFsh(pma) {
        return '#ifdef GL_ES\nprecision mediump float;\n#endif\nvarying vec4 v_fragmentColor;\nvarying vec2 v_texCoord;\n' +
               'void main() {\n    float a = texture2D(CC_Texture0, v_texCoord).a * v_fragmentColor.a;\n' +
               (pma ? '    gl_FragColor = vec4(a, a, a, a);\n' : '    gl_FragColor = vec4(1.0, 1.0, 1.0, a);\n') + '}\n';
    }
    /** Bóng PHẲNG theo màu tô của sprite (giữ alpha): như whiteFsh nhưng rgb = màu đỉnh (setColor). */
    function flatFsh(pma) {
        return '#ifdef GL_ES\nprecision mediump float;\n#endif\nvarying vec4 v_fragmentColor;\nvarying vec2 v_texCoord;\n' +
               'void main() {\n    float a = texture2D(CC_Texture0, v_texCoord).a * v_fragmentColor.a;\n' +
               (pma ? '    gl_FragColor = vec4(v_fragmentColor.rgb * a, a);\n' : '    gl_FragColor = vec4(v_fragmentColor.rgb, a);\n') +
               '}\n';
    }
    var _wprog = {};
    /*
     * Mất context GL (Android dựng lại renderer): program cũ vô hiệu, lần sau dựng lại. Listener gắn MỘT lần mỗi
     * tiến trình và gọi QUA biến toàn cục BMArt = bản đang chạy: CdnUpdater nạp lại file này ngay trong phiên (bấm lại
     * ô game sau khi đẩy bản mới), listener đóng trên _wprog của bản nạp trước thì bản mới giữ program chết (12/10) —
     * số hiệu cũ trong context mới có thể là program / shader khác. Cờ mới (bản trước dùng _bmWhiteCtx) để phiên đã
     * chạy bản trước vẫn gắn được.
     */
    function lost() { _wprog = {}; }
    if (typeof cc !== 'undefined' && cc.eventManager && !cc._bmWhiteLost) {
        cc._bmWhiteLost = true;
        cc.eventManager.addCustomListener('event_renderer_recreated', function () { if (BMArt._lost) BMArt._lost(); });
    }
    function white(s, on, flat) {
        if (!s || !s.setGLProgramState || !!s._bmWhite === !!on) return;
        try {
            if (on) {
                var tex = s.getTexture && s.getTexture(), pma = !(tex && tex.hasPremultipliedAlpha && !tex.hasPremultipliedAlpha());
                var key = (flat ? 'f' : '') + (pma ? 'p' : 's');
                if (!_wprog[key]) {
                    _wprog[key] = cc.GLProgram.createWithByteArrays(WVSH, flat ? flatFsh(pma) : whiteFsh(pma));
                    _wprog[key].retain();
                }
                s.setGLProgramState(cc.GLProgramState.getOrCreateWithGLProgram(_wprog[key]));
            } else {
                s.setGLProgramState(cc.GLProgramState.getOrCreateWithGLProgram(cc.shaderCache.getProgram('ShaderPositionTextureColor_noMVP')));
            }
            s._bmWhite = !!on;
        } catch (e) { cc.log('BMArt.white: ' + e); }
    }
    /** Bóng phẳng màu tô (giữ alpha) — bóng quái bí ẩn ở trại khoá (mockup bm_m_rlock); tắt = white(s, false). */
    function flat(s, on) { white(s, on, true); }

    /**
     * Nạp các atlas (BMArtMeta.atlases) + ảnh lớn. Đồng bộ trên JSB (addImage đọc file ngay). Bỏ bản cũ trong cache
     * trước: CdnUpdater nạp lại JS của bản mới ngay trong phiên (file này chạy lại, _ready về false) nhưng texture và
     * sprite frame của lần mở trước vẫn nằm trong cache theo đường dẫn — addSpriteFrames bỏ qua tên frame đã có, frame
     * mới thì cắt nhầm vào texture cũ (Monster Catch 08/10: quầng CircleSoft thêm ở v25 không hiện tới khi tắt hẳn app).
     * Chỉ gỡ plist / ảnh của CHÍNH game này (khung "bm/..."), không đụng cache của game khác. Lần đầu trong phiên cache
     * rỗng: không có texture thì khỏi đọc plist thêm một lượt.
     */
    function preload() {
        if (_ready) return;
        var a = BMArtMeta.atlases, k;
        for (var i = 0; i < a.length; i++) {
            // atlas WebP từ reskin bắt thú (tools/bm_rs.py pack); bản cũ trong phiên có thể là .png cùng tên plist:
            // gỡ khung + texture của CẢ HAI đuôi, không thì addSpriteFrames bỏ qua khung "bm/..." đã có (trỏ texture cũ)
            var tex = a[i].replace(/\.plist$/, '.webp');
            var olds = [tex, a[i].replace(/\.plist$/, '.png')];
            for (var j = 0; j < olds.length; j++) {
                if (cc.textureCache.getTextureForKey(olds[j])) {
                    cc.spriteFrameCache.removeSpriteFramesFromFile(a[i]);
                    cc.textureCache.removeTextureForKey(olds[j]);
                }
            }
            cc.textureCache.addImage(tex);
            cc.spriteFrameCache.addSpriteFrames(a[i], tex);
        }
        for (k in BMArtMeta.big) cc.textureCache.removeTextureForKey(BMArtMeta.big[k]);
        _ready = true;
    }

    /** Tên khung trong SpriteFrameCache của khoá name (tên ngắn cũng được). */
    function frameName(name) { return PREFIX + full(name); }
    /** Tỉ lệ node -> px gốc theo từng trục của meta m: px/điểm ảnh x hệ số trục (m[7], ảnh lớn thay khác cỡ). */
    function axes(m) { var k = m[7]; return [m[2] * (k ? k[0] : 1), m[2] * (k ? k[1] : 1)]; }
    /** Sprite tk2d: neo đúng gốc toạ độ tk2d, scale ra px gốc. Thiếu thì trả node rỗng (không ném lỗi). */
    function sprite(name, ss) {
        name = full(name);
        var m = M[name];
        if (!m) { warn(name); return new cc.Node(); }
        var sp = m[5] < 0 ? new cc.Sprite(BMArtMeta.big[name]) : new cc.Sprite('#' + PREFIX + name);
        var a = axes(m);
        sp.setAnchorPoint(m[0], m[1]);
        sp.setScale(a[0] * (ss ? ss[0] : 1), a[1] * (ss ? ss[1] : 1));
        return sp;
    }
    function size(name) {
        var m = M[full(name)];
        if (!m) return { w: 0, h: 0 };
        var a = axes(m);
        return { w: m[3] * a[0], h: m[4] * a[1] };
    }
    /** Khung hình thật (alpha) của quái trong khung: [x0, y0, x1, y1] tỉ lệ 0..1, y lên (tools/bm_rs.py pack); thiếu = cả khung. */
    function vis(name) { return (BMArtMeta.vis && BMArtMeta.vis[full(name)]) || [0, 0, 1, 1]; }
    /**
     * Đặt sprite quái s (BMArt.sprite(name)) theo PHẦN HÌNH THẬT thay cho cả khung (anh 03/11: tab Team quái lệch ô, cỡ
     * không theo bậc; trận 5 con chân không thẳng hàng): neo = điểm (0,5, ay) của khung hình thật (0,5 = tâm, 0 = chân),
     * cạnh lớn nhất của hình thật = big, bề ngang <= maxW (đơn vị toạ độ cha của s, cha tỉ lệ 1). Trả [rộng, cao] hình
     * thật sau khi đặt (null nếu thiếu khung).
     */
    function monPlace(s, name, big, ay, maxW) {
        var m = M[full(name)];
        if (!s || !m) return null;
        var v = vis(name), a = axes(m), vw = (v[2] - v[0]) * m[3] * a[0], vh = (v[3] - v[1]) * m[4] * a[1];
        var f = big / (Math.max(vw, vh) || 1);
        if (maxW && vw * f > maxW) f = maxW / vw;
        s.setAnchorPoint((v[0] + v[2]) * 0.5, v[1] + (v[3] - v[1]) * ay);
        s.setScale(a[0] * f, a[1] * f);
        return [vw * f, vh * f];
    }

    /**
     * tk2dSlicedSprite: dim (texel) x px/texel = cỡ px; bd = [trái, phải, trên, dưới] (tỉ lệ cạnh ảnh); an = neo
     * tk2d 0 LowerLeft .. 8 UpperRight. Viền to hơn cỡ cần dựng thì co cả khung (viền giữ tỉ lệ, không rách).
     */
    function sliced(name, dim, bd, an, ss) {
        name = full(name);
        var m = M[name];
        if (!m) { warn(name); return new cc.Node(); }
        ss = ss || [1, 1]; bd = bd || [0, 0, 0, 0];
        var iw = m[3], ih = m[4], s = m[2], t = m[6] || s;
        var cw = dim[0] * t / s, ch = dim[1] * t / s;
        var l = bd[0] * iw, r = bd[1] * iw, tp = bd[2] * ih, bt = bd[3] * ih;
        var f = Math.min(1, (l + r) > 0 ? cw / (l + r) : 1, (tp + bt) > 0 ? ch / (tp + bt) : 1);
        var node;
        if (_S9) {
            node = m[5] < 0 ? new _S9(BMArtMeta.big[name]) : new _S9(PREFIX + name);
            if (node.setCapInsets) node.setCapInsets(cc.rect(l, tp, Math.max(1, iw - l - r), Math.max(1, ih - tp - bt)));
            node.setContentSize(cc.size(Math.max(1, cw / f), Math.max(1, ch / f)));
            node.setScale(s * f * ss[0], s * f * ss[1]);
        } else {
            node = m[5] < 0 ? new cc.Sprite(BMArtMeta.big[name]) : new cc.Sprite('#' + PREFIX + name);
            node.setScale(cw / iw * s * ss[0], ch / ih * s * ss[1]);
        }
        an = an === undefined ? 4 : an;
        node.setAnchorPoint((an % 3) * 0.5, Math.floor(an / 3) * 0.5);
        return node;
    }

    /**
     * tk2dRadialSprite: cc.ProgressTimer kiểu vòng; amount 0..1 phần hiện. dir = enum gốc (0 Clockwise,
     * 1 CounterClockwise) nhưng trên màn gốc vòng kẹo dir 1 lại chạy THUẬN chiều kim từ đỉnh sprite (đo ảnh ô đội:
     * cung 40°..160° với sprite quay 40°), nên ProgressTimer (mặc định thuận chiều kim) chỉ đảo khi dir 0.
     */
    function radial(name, amount, dir, ss) {
        name = full(name);
        var m = M[name];
        if (!m) { warn(name); return new cc.Node(); }
        var sp = m[5] < 0 ? new cc.Sprite(BMArtMeta.big[name]) : new cc.Sprite('#' + PREFIX + name);
        var pt = new cc.ProgressTimer(sp);
        pt.setType(cc.ProgressTimer.TYPE_RADIAL);
        if (!dir) pt.setReverseDirection(true);
        pt.setPercentage((amount === undefined ? 1 : amount) * 100);
        var a = axes(m);
        pt.setAnchorPoint(m[0], m[1]);
        pt.setScale(a[0] * (ss ? ss[0] : 1), a[1] * (ss ? ss[1] : 1));
        return pt;
    }
    /**
     * Thanh tiến độ mặt cắt thẳng (luật progress bar 3 lớp, anh 06/11): cc.ProgressTimer TYPE_BAR lộ ảnh từ mép TRÁI sang
     * phải theo amount 0..1 — ruột cùng cỡ cùng tâm rãnh, không co / kéo 9-slice nên mép ruột luôn khít trong rãnh.
     */
    function bar(name, amount, ss) {
        name = full(name);
        var m = M[name];
        if (!m) { warn(name); return new cc.Node(); }
        var sp = m[5] < 0 ? new cc.Sprite(BMArtMeta.big[name]) : new cc.Sprite('#' + PREFIX + name);
        var pt = new cc.ProgressTimer(sp);
        pt.setType(cc.ProgressTimer.TYPE_BAR);
        pt.setMidpoint(cc.p(0, 0.5));
        pt.setBarChangeRate(cc.p(1, 0));
        pt.setPercentage((amount === undefined ? 1 : amount) * 100);
        var a = axes(m);
        pt.setAnchorPoint(m[0], m[1]);
        pt.setScale(a[0] * (ss ? ss[0] : 1), a[1] * (ss ? ss[1] : 1));
        return pt;
    }

    // ------------------------------------------------------------------ chữ
    function fontKey(f) { return /alezar/i.test(f || '') ? 'lalezar' : /lilita/i.test(f || '') ? 'lilita' : 'noto'; }
    /**
     * Tách rich text TMP thành dòng -> đoạn: {t, k (tỉ lệ cỡ), c (màu)} hoặc {sp: số sprite}.
     * Hiểu <size=N%>, <size=Npx>, <color=#..>, <sprite=N>, <br>, <sup> (TMP: cỡ x SubSize 0,5, đường chân nâng
     * SuperscriptOffset = Ascender x cỡ đó — đoạn mang .up); thẻ khác bỏ qua. Như TMP, size/color là
     * NGĂN XẾP: </size> trả về cỡ của thẻ mở trước đó (vd "<size=70%>(req: <size=100%>1</size>/3)" -> "/3)" vẫn 70%).
     * Dòng kết thúc bằng ký tự xuống dòng mang .nl = cỡ lúc xuống dòng: TMP 1.x tính cả ký tự đó vào ascender/descender
     * của dòng ("<size=60%>LEVEL 4-1</size>\nREWARD": dòng đầu cao như chữ 100%).
     */
    function parse(str) {
        var lines = [[]], k = 1, col = null, re = /<([^>]+)>/g, last = 0, mm, i, ks = [], cs = [], up = 0, ups = [];
        function br() { lines[lines.length - 1].nl = k; lines.push([]); }
        function push(t) {
            var parts = t.split('\n');
            for (i = 0; i < parts.length; i++) {
                if (i > 0) br();
                if (parts[i]) lines[lines.length - 1].push({ t: parts[i], k: k, c: col, up: up });
            }
        }
        str = String(str === undefined || str === null ? '' : str);
        while ((mm = re.exec(str))) {
            push(str.substring(last, mm.index));
            last = re.lastIndex;
            var tag = mm[1].toLowerCase(), v;
            if ((v = /^size=(\d+(?:\.\d+)?)%$/.exec(tag))) { ks.push(k); k = parseFloat(v[1]) / 100; }
            else if ((v = /^size=(\d+(?:\.\d+)?)(?:px)?$/.exec(tag))) { ks.push(k); k = -parseFloat(v[1]); }
            else if (tag === '/size') k = ks.length ? ks.pop() : 1;
            else if ((v = /^color=(#[0-9a-f]{6,8})$/.exec(tag))) { cs.push(col); col = v[1]; }
            else if (tag === '/color') col = cs.length ? cs.pop() : null;
            else if ((v = /^sprite=(\d+)$/.exec(tag))) lines[lines.length - 1].push({ sp: +v[1], k: k });
            // đợt 3 (anh 06/11 "trên button ghi mỗi số, ko ghi icon"): <icon=N> = sprite N TO x1,5 cỡ chữ, canh giữa thân chữ,
            // không nới dòng (thẻ riêng của bản reskin, TMP không có)
            else if ((v = /^icon=(\d+)$/.exec(tag))) lines[lines.length - 1].push({ sp: +v[1], k: k, big: 1 });
            else if (tag === 'br') br();
            else if (tag === 'sup') { ks.push(k); ups.push(up); k *= 0.5; up = 1; }
            else if (tag === '/sup') { k = ks.length ? ks.pop() : 1; up = ups.length ? ups.pop() : 0; }
        }
        push(str.substring(last));
        return lines;
    }
    /**
     * Sprite trong chữ TMP: <sprite=N> là chỉ số N trong spriteInfoList của TMP_SpriteAsset icon_gemText gốc (gamedata
     * TMPro.TMP_SpriteAsset__icon_gemText.json, 32 mục) — KHÔNG theo số trong tên ảnh, cũng không theo trường id: mục 1 là
     * icon_gemText_27, mục 2 là icon_gemText_7... (chữ gốc dùng <sprite=0,2,3,5,7,9,16,19,22,23,25,26>).
     */
    var TEXT_SPRITE = [0, 27, 7, 8, 4, 5, 13, 12, 10, 11, 9, 17, 18, 14, 15, 16, 19, 21, 22, 23, 20, 24, 6, 28, 25, 26,
                       2, 3, 1, 31, 29, 30].map(function (k) { return 'tsp/icon_gemText_' + k; });
    /** Một nhãn chữ. Độ trong suốt KHÔNG đặt ở đây (setOpacity trên ccui.Text không tin được): render() đặt
     *  cho cả node gốc theo màu chính, cascade xuống các nhãn con. */
    function one(t, fk, fs, rgb) {
        // cỡ lẻ (TMP tự co theo bước 0,5 px, <size=N%>) dựng ở cỡ nguyên trên gần nhất rồi thu node
        var f = Math.max(4, fs), b = Math.min(Math.ceil(f - 0.001), CAP), lb = new ccui.Text(t, FONT[fk], b);
        if (Math.abs(f - b) > 0.001) lb.setScale(f / b);
        lb.setAnchorPoint(0, 0);
        lb.setColor(cc.color(rgb[0], rgb[1], rgb[2]));
        return lb;
    }
    /**
     * Dựng chữ TMP: spec = {t, f (tên font TMP), fs (px), c (#rrggbbaa), al (TextAlignmentOptions), wrap,
     * ol: [độ dày, màu], ul: [lệchX, lệchY, mềm, nở, màu], st}. box = [w, h, neo TextContainer] hoặc null.
     * Trả cc.Node: .setText(s) dựng lại, .setColor(c). Chữ/màu không đổi thì không dựng lại: refreshTop() ghi lại
     * chữ của cả 5 tab (lưới quái tab TEAM...), dựng hết thì mỗi lần mua khựng ~0,2 s, nuốt luôn nhịp 0,2 s kẹo đứng
     * trên nút Buy.
     */
    function text(spec, box) {
        var root = new cc.Node();
        root._spec = {};
        for (var k in spec) root._spec[k] = spec[k];
        root._box = box;
        root.setText = function (s) { s = String(s); if (s === this._spec.t) return; this._spec.t = s; render(this); };
        root.getText = function () { return this._spec.t; };
        root.setTextColor = function (c) { if (c === this._spec.c) return; this._spec.c = c; render(this); };
        render(root);
        return root;
    }
    /** Bề ngang thật của nhãn đã dựng (nhãn trên CAP bị phóng). */
    function measure(lb) { return lb.getContentSize().width * lb.getScaleX(); }
    /**
     * Bề ngang chữ t ở cỡ f2 px, CỘNG dấu cách cuối (nhãn cocos bỏ chúng khỏi contentSize): đo một lần ở cỡ REF
     * rồi nhân tỉ lệ. Dựng nhãn thử ở từng cỡ thì mỗi cỡ một atlas font, và auto-size thử cả chục cỡ.
     */
    var _wc = {}, _wn = 0;
    function width(t, fk, f2) {
        var key = fk + '|' + t, w = _wc[key];
        if (w === undefined) {
            if (++_wn > 4000) { _wc = {}; _wn = 1; }
            w = _wc[key] = new ccui.Text(t, FONT[fk], REF).getContentSize().width / REF;
        }
        var tail = /\s+$/.exec(t);
        return (w + (tail ? tail[0].length * SPACE[fk] : 0)) * f2;
    }
    /**
     * Bề ngang chữ theo CÁCH TMP ĐO: cộng xAdvance trong bảng TMP_FontAsset gốc (BMData.tmpFont, 1/64 điểm ở cỡ
     * PointSize). Mọi quyết định xuống dòng / tự co cỡ dùng hàm này: bảng đã làm tròn lúc tạo SDF nên lệch TTF vài
     * % ở vài chữ ("fight and catch them!" 430 px > khung 420 nên gốc xuống dòng, "But it's dangerous to" 417,5 px
     * thì không). Chữ ngoài bảng thì đo nhãn cocos. Vị trí vẽ vẫn theo bề ngang nhãn thật.
     */
    function tmpW(t, fk, f2) {
        var tb = typeof BMData !== 'undefined' && BMData.tmpFont ? BMData.tmpFont[fk] : null;
        if (!tb) return width(t, fk, f2);
        var s = 0;
        for (var i = 0; i < t.length; i++) {
            var a = tb.adv[t.charCodeAt(i)];
            if (a === undefined) return width(t, fk, f2);
            s += a;
        }
        return s / 64 * f2 / tb.pt;
    }
    function render(root) {
        // nhãn cũ gỡ SAU khi dựng xong nhãn mới: FontAtlasCache huỷ atlas khi nhãn cuối dùng nó bị huỷ, gỡ trước thì cỡ
        // chữ chỉ một nhãn dùng (đồng hồ, số lớn...) vẽ lại glyph + tạo / xoá texture mỗi lần đổi chữ
        var old = root.getChildren().slice();
        var sp = root._spec, box = root._box, fk = fontKey(sp.f), fs = sp.fs || 40;
        var rgb = hex(sp.c) || [255, 255, 255, 255];
        var str = sp.t === undefined ? '' : String(sp.t);
        if (sp.st & 16) str = str.toUpperCase();
        else if (sp.st & 8) str = str.toLowerCase();
        var met = METRIC[fk], i, j;
        var bw = box ? box[0] : 0, bh = box ? box[1] : 0, ap = box ? box[2] : 4;
        var ha = (sp.al || 0) % 4, va = Math.floor((sp.al || 0) / 4);
        /**
         * Xếp dòng ở cỡ fs, CHỈ TÍNH SỐ (chưa dựng node nào): {rows, totalH, maxW, lsPx}. maxW đo kiểu TMP (bảng
         * xAdvance, bỏ dấu cách cuối dòng: TMP chỉ soát mép ký tự hiện hình).
         */
        function layout(fs) {
            var lines = sp.wrap && bw > 0 ? wrap(parse(str), fk, fs, bw) : parse(str);
            var rows = [], totalH = 0, maxW = 0;
            for (i = 0; i < lines.length; i++) {
                // dòng TMP: cao = ascender + descender lớn nhất của mọi ký tự trên dòng (cả ký tự xuống dòng), mọi cỡ
                // chữ đứng chung một đường chân (row.d tính từ đáy dòng)
                var segs = lines[i], row = { items: [], w: 0, h: 0, d: 0 }, lk = 0, tailW = 0;
                for (j = 0; j < segs.length; j++) lk = Math.max(lk, sz(segs[j].k, fs) / fs);
                if (segs.nl !== undefined) lk = Math.max(lk, sz(segs.nl, fs) / fs);
                row.h = (met[0] + met[1]) * fs * (lk || 1);
                row.d = met[1] * fs * (lk || 1);
                for (j = 0; j < segs.length; j++) {
                    var sg = segs[j], f2 = sz(sg.k, fs), it;
                    if (sg.sp !== undefined) {
                        it = textSprite(sg.sp, f2, sg.big);
                        // đáy sprite so với đường chân dòng (<icon>: tâm hình ngang giữa chữ hoa ~0,35 cỡ trên chân)
                        if (sg.big) it.y = ICON_MID * f2 - it.h * 0.5;
                        else it.y = f2 * met[1] * 0.4 - it.h * 0.08 + ((met[0] + met[1]) * f2 - it.h) * 0.5 - met[1] * f2;
                        tailW = 0;
                    } else {
                        it = { t: sg.t, f2: f2, c: hex(sg.c) || rgb, w: tmpW(sg.t, fk, f2), gap: 0, h: (met[0] + met[1]) * f2,
                               bo: sg.up ? met[0] * f2 : 0 };
                        var tl = /\s+$/.exec(sg.t);
                        tailW = tl ? tmpW(tl[0], fk, f2) : 0;
                    }
                    row.items.push(it);
                    row.w += it.w + it.gap;
                }
                rows.push(row);
                totalH += row.h;
                maxW = Math.max(maxW, row.w - tailW);
            }
            // giãn dòng TMP 1.x: mỗi lần xuống dòng cộng (lineGap 0 + m_lineSpacing) x fontSize / PointSize
            var lsPx = (sp.ls || 0) * fs / POINT[fk];
            totalH += lsPx * Math.max(0, rows.length - 1);
            return { rows: rows, totalH: totalH, maxW: maxW, lsPx: lsPx };
        }
        var L;
        if (sp.auto && bw > 0 && bh > 0) {
            // TMP enableAutoSizing: cỡ LỚN NHẤT trong [min, max] mà chữ lọt khung (rộng; cao khi xuống dòng). TMP
            // chia đôi tới 0,05 đơn vị cỡ = 0,5 px ở đây, nên tìm trên lưới 0,5 px (đếm bằng số nguyên nửa px).
            var fits = function (r) { return r.maxW <= bw + 0.01 && r.totalH <= bh + 0.01; };
            var lo = Math.ceil(sp.auto[0] * 2), hi = Math.max(lo, Math.floor(sp.auto[1] * 2));
            L = layout(hi / 2);
            if (fits(L)) fs = hi / 2;
            else {
                while (hi - lo > 1) {
                    var mid = (lo + hi) >> 1;
                    if (fits(layout(mid / 2))) lo = mid; else hi = mid;
                }
                fs = lo / 2;
                L = layout(fs);
            }
        } else L = layout(fs);
        var rows = L.rows, totalH = L.totalH, lsPx = L.lsPx, maxW = 0;
        // dựng node thật; bề ngang đo lại trên nhãn thật (cỡ thật làm tròn khác cỡ chuẩn một chút)
        for (i = 0; i < rows.length; i++) {
            var rw = rows[i];
            rw.w = 0;
            for (j = 0; j < rw.items.length; j++) {
                var it = rw.items[j];
                if (it.t !== undefined) {
                    it.n = one(it.t, fk, it.f2, it.c);
                    var tail = /\s+$/.exec(it.t);
                    it.w = measure(it.n) + (tail ? tail[0].length * SPACE[fk] * it.f2 : 0);
                } else {
                    it.n = sprite(it.sp);
                    it.n.setScale(it.n.getScaleX() * it.sc, it.n.getScaleY() * it.sc);
                    it.n.setAnchorPoint(0, 0);
                }
                rw.w += it.w + it.gap;
            }
            maxW = Math.max(maxW, rw.w);
        }
        // khung chữ theo neo TextContainer (0 TopLeft .. 4 Middle .. 8 BottomRight)
        if (!box) { bw = maxW; bh = totalH; }
        var x0 = [0, -bw / 2, -bw][ap % 3], yTop = [0, bh / 2, bh][Math.floor(ap / 3)];
        var y = va === 0 ? yTop : (va === 2 ? yTop - bh + totalH : yTop - (bh - totalH) / 2);
        // oy (rieng ban reskin, fb0611d): doi doc ca khoi chu (px cuc bo, duong = len) - chu dat theo tam khung hinh
        // ruy bang / nut co duoi gap / go 3D thi tam MAT nen lech tam khung (tools/bm_layout.py RESKIN_TXT, do bang harness)
        if (sp.oy) y += sp.oy;
        var olW = sp.ol ? Math.max(1, Math.round(sp.ol[0] * fs * 0.25)) : 0;
        var olC = sp.ol ? (hex(sp.ol[1]) || [0, 0, 0, 255]) : null;
        var ul = sp.ul, ulC = ul ? (hex(ul[4]) || [0, 0, 0, 128]) : null;
        for (i = 0; i < rows.length; i++) {
            var rw2 = rows[i], x = x0 + (ha === 1 ? (bw - rw2.w) / 2 : (ha === 2 ? bw - rw2.w : 0));
            y -= rw2.h + (i > 0 ? lsPx : 0);
            for (j = 0; j < rw2.items.length; j++) {
                var it2 = rw2.items[j];
                if (it2.t !== undefined) {
                    var by = y + rw2.d - met[1] * it2.f2 + it2.bo;
                    if (ul) {
                        var sh = one(it2.t, fk, it2.f2, ulC);
                        if (ulC[3] < 255) sh.setOpacity(ulC[3]);
                        // shader TMP lấy mẫu underlay ở uv - offset: bóng dời THEO offset (Y -1 = xuống dưới, như máy gốc)
                        sh.setPosition(x + ul[0] * fs * 0.12, by + ul[1] * fs * 0.12);
                        root.addChild(sh, 0);
                    }
                    if (olW) {
                        var dirs = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]];
                        for (var d = 0; d < dirs.length; d++) {
                            var e = one(it2.t, fk, it2.f2, olC);
                            e.setPosition(x + dirs[d][0] * olW, by + dirs[d][1] * olW);
                            root.addChild(e, 1);
                        }
                    }
                    it2.n.setPosition(x, by);
                } else it2.n.setPosition(x, y + rw2.d + it2.y);
                root.addChild(it2.n, 2);
                x += it2.w;
            }
        }
        for (var oi = 0; oi < old.length; oi++) old[oi].removeFromParent(true);
        root._w = maxW; root._h = totalH;
        // trong nhóm globalZ của BMLayout (grp): nhãn dựng lại phải mang lại globalZOrder của khung chữ
        if (root._gz !== undefined) {
            var kids = root.getChildren();
            for (i = 0; i < kids.length; i++) kids[i].setGlobalZOrder(root._gz);
        }
        root.setCascadeOpacityEnabled(true);
        root.setOpacity(root._alpha === undefined ? rgb[3] : root._alpha);
    }
    function sz(k, fs) { return k < 0 ? -k : fs * (k || 1); }
    /** <icon=N>: cạnh = ICON_K x cỡ chữ, tâm ICON_MID x cỡ trên đường chân (giữa chữ hoa Lilita / Noto). */
    var ICON_K = 1.5, ICON_MID = 0.35;
    /** Sprite trong chữ ở cỡ f2: tên, tỉ lệ, bề ngang + khe (dùng chung cho xếp dòng và ngắt dòng). */
    function textSprite(n, f2, big) {
        var nm = TEXT_SPRITE[n] || TEXT_SPRITE[0], isz = size(nm), want = f2 * (big ? ICON_K : 1.1), sc = isz.h > 0 ? want / isz.h : 1;
        return { sp: nm, sc: sc, w: isz.w * sc, gap: f2 * (big ? 0.14 : 0.08), h: want };
    }
    /**
     * Ngắt một dòng NHIỀU ĐOẠN (thẻ size/color, sprite) như TMP: chỉ ngắt ở dấu cách, sprite và chữ liền nhau là một
     * khối ("18<sprite=0>"); dấu cách ở chỗ ngắt bỏ đi. Trả mảng dòng, mỗi dòng mảng đoạn như parse().
     */
    function wrapRich(segs, fk, fs, bw) {
        var units = [], u = null, i, j;
        for (i = 0; i < segs.length; i++) {
            var sg = segs[i], f2 = sz(sg.k, fs);
            if (sg.sp !== undefined) {
                var ts = textSprite(sg.sp, f2, sg.big);
                if (!u) { u = { toks: [], w: 0 }; units.push(u); }
                u.toks.push(sg);
                u.w += ts.w + ts.gap;
                continue;
            }
            var parts = sg.t.split(/( +)/);
            for (j = 0; j < parts.length; j++) {
                if (!parts[j]) continue;
                var tk = { t: parts[j], k: sg.k, c: sg.c, up: sg.up }, w = tmpW(parts[j], fk, f2);
                if (parts[j].charAt(0) === ' ') { units.push({ space: true, toks: [tk], w: w }); u = null; continue; }
                if (!u) { u = { toks: [], w: 0 }; units.push(u); }
                u.toks.push(tk);
                u.w += w;
            }
        }
        var out = [], cur = [], curW = 0, gap = null;
        for (i = 0; i < units.length; i++) {
            var un = units[i];
            if (un.space) { gap = un; continue; }
            var add = (gap && cur.length ? gap.w : 0) + un.w;
            if (cur.length && curW + add > bw + 0.0001) {
                out.push(cur);
                cur = un.toks.slice();
                curW = un.w;
            } else {
                if (gap && cur.length) cur = cur.concat(gap.toks);
                cur = cur.concat(un.toks);
                curW += add;
            }
            gap = null;
        }
        if (gap && cur.length) cur = cur.concat(gap.toks);   // dấu cách cuối câu giữ lại ("200 " + icon)
        out.push(cur);
        // gộp chữ liền nhau cùng cỡ + màu lại thành một đoạn
        return out.map(function (tl) {
            var segs2 = [];
            for (var q = 0; q < tl.length; q++) {
                var t = tl[q], last = segs2[segs2.length - 1];
                if (t.sp === undefined && last && last.sp === undefined && last.k === t.k && last.c === t.c &&
                    last.up === t.up) last.t += t.t;
                else segs2.push(t.sp !== undefined ? { sp: t.sp, k: t.k } : { t: t.t, k: t.k, c: t.c, up: t.up });
            }
            return segs2;
        });
    }
    /** Ngắt dòng theo bề ngang khung: dòng một đoạn chữ thường ngắt từng từ; dòng nhiều đoạn qua wrapRich. */
    function wrap(lines, fk, fs, bw) {
        var out = [], i, j;
        for (i = 0; i < lines.length; i++) {
            var segs = lines[i], plain = true;
            for (j = 0; j < segs.length; j++) if (segs[j].sp !== undefined) plain = false;
            if (!plain || segs.length !== 1) {
                var rich = segs.length ? wrapRich(segs, fk, fs, bw) : [segs];
                for (j = 0; j < rich.length; j++) out.push(rich[j]);
            } else {
                var sg = segs[0], f2 = sz(sg.k, fs), words = sg.t.split(' '), cur = '';
                for (j = 0; j < words.length; j++) {
                    var cand = cur ? cur + ' ' + words[j] : words[j];
                    if (cur && tmpW(cand.replace(/\s+$/, ''), fk, f2) > bw + 0.0001) {
                        out.push([{ t: cur, k: sg.k, c: sg.c, up: sg.up }]);
                        cur = words[j];
                    } else cur = cand;
                }
                out.push([{ t: cur, k: sg.k, c: sg.c, up: sg.up }]);
            }
            // ký tự xuống dòng nằm cuối dòng ngắt cuối cùng
            if (segs.nl !== undefined) out[out.length - 1].nl = segs.nl;
        }
        return out;
    }
    /** Chữ đơn giản dựng tay (không có trong bố cục gốc). */
    function label(t, fs, o) {
        o = o || {};
        return text({ t: t, f: o.font || 'NotoSans', fs: fs, c: o.c || '#ffffffff', al: o.al === undefined ? 5 : o.al,
                      ol: o.ol, ul: o.ul, st: o.st }, o.box || null);
    }

    return {
        DIR: DIR, FONT: FONT, PREFIX: PREFIX, TEXT_SPRITE: TEXT_SPRITE,
        preload: preload,
        ready: function () { return _ready; },
        has: function (name) { return !!M[full(name)]; },
        full: full,
        /** Tên khung SpriteFrameCache ("bm/" + khoá): cc.spriteFrameCache.getSpriteFrame(BMArt.frameName(k)). */
        frameName: frameName,
        meta: function (name) { return M[full(name)] || null; },
        /** [sx, sy] node -> px gốc của khoá (= px/điểm ảnh, nhân hệ số trục của ảnh lớn thay khác cỡ); null nếu thiếu. */
        axes: function (name) { var m = M[full(name)]; return m ? axes(m) : null; },
        size: size,
        vis: vis,
        monPlace: monPlace,
        hex: hex,
        tint: tint,
        /** _TintColor trắng của tk2d/BlendVertexTintColor: on = bóng trắng đặc (giữ alpha), off = ảnh thường. */
        white: white,
        flat: flat,
        _lost: lost,
        sprite: sprite,
        sliced: sliced,
        radial: radial,
        bar: bar,
        text: text,
        label: label,
        /** Bề ngang chữ t cỡ fs px theo cách TMP đo (bảng xAdvance gốc): dùng cho quyết định xuống dòng / co cỡ. */
        tmpWidth: function (t, f, fs) { return tmpW(String(t), fontKey(f), fs); },
        /** Ngắt dòng chữ thường (không thẻ) đúng như text() với khung rộng bw: trả mảng dòng (cho gõ chữ từng ký tự). */
        wrapLines: function (s, f, fs, bw) {
            return wrap(parse(s), fontKey(f), fs, bw).map(function (segs) {
                return segs.map(function (g) { return g.t || ''; }).join('');
            });
        },
        /** Sprite quái theo id (PokemonCollection/<id>). */
        monster: function (id) { return sprite('PokemonCollection/' + id); },
        fx: function (name) { return sprite('fx/' + name); },
        sound: function (name) { return DIR + 'sound/' + name + '.ogg'; }
    };
})();
