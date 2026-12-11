// FILE: src/jsGames/Meowdoku/MDLayout.js
/**
 * MDLayout — dựng cây scene Godot 4 (JSON của tools/md_layout.py, res/Meowdoku/layout/<scene>.json) thành node cocos.
 *
 * Mỗi node Godot = một MDLayout.Node (cc.Node) giữ thuộc tính Godot và tự quy đổi toạ độ:
 *   - Control: rect (x, y, w, h) trong cha theo px Godot (y xuống), tính từ anchor + offset (cha thường) hoặc do
 *     container xếp (HBox / VBox / Margin / Center / Panel / Scroll / Grid / AspectRatio). Cocos: contentSize (w, h),
 *     anchorPoint = pivot, position = (x + px, H - (y + py)) với H = cao của cha (cha không phải Control: 0).
 *   - Node2D (Sprite2D, CPUParticles2D, SpineSprite, Line2D...): position (x, y) quanh gốc cha -> (x, H - y).
 *   - CanvasLayer: phủ cả khung nhìn, không ăn transform / modulate / visible của cha (như Godot); node cocos gắn vào
 *     host lớp (MDLayout.setLayerHost), thứ tự vẽ theo globalZOrder = layer * 10000 + z.
 *   - z_index: z hiệu dụng (cộng dồn khi z_as_relative) -> globalZOrder của phần vẽ: cocos xếp lệnh vẽ theo globalZOrder
 *     rồi theo thứ tự cây, đúng cách Godot xếp item theo z rồi thứ tự cây.
 *   - modulate -> color / opacity của node (cascade xuống con); self_modulate -> chỉ phần vẽ của chính node.
 *   - clip_contents (ScrollContainer bật sẵn): scissor theo rect node lúc vẽ, mọi z của cây con, lồng nhau = giao (xem
 *     phần "clip_contents" bên dưới).
 * Phần vẽ (sprite / 9-slice / chữ / màu) là con cocos riêng (_dr) nằm dưới mọi con Godot.
 *
 * Thuộc tính đọc qua n.get('tên') (giá trị JSON gốc, tài nguyên giải bằng n.res(v)); đổi qua các setter (setText,
 * setVisibleG, setModulate, setPos, setSize...) để giữ đúng luật Godot (vd đặt position của Control = đổi offset).
 * Bố cục tính lười: thay đổi làm bẩn (MDLayout.dirty) và trang gọi MDLayout.flush(root) mỗi khung.
 */
var MDLayout = (function () {
    var DIR = 'res/Meowdoku/layout/';
    var PI = Math.PI;

    // Mặc định theme Godot 4 (scene/theme/default_theme.cpp) — game không có theme riêng, chỉ đổi font mặc định Roboto.
    var TH = {
        fontSize: 16, labelColor: [1, 1, 1, 1], lineSpacing: 3, outlineColor: [0, 0, 0, 1], shadowColor: [0, 0, 0, 0],
        shadowX: 1, shadowY: 1, boxSep: 4, gridH: 4, gridV: 4, buttonColor: [0.875, 0.875, 0.875, 1],
        panelBg: [0.1, 0.1, 0.1, 0.6], panelRadius: 3, rtlColor: [1, 1, 1, 1], rtlLineSep: 0
    };

    var CONTAINERS = {
        BoxContainer: 1, HBoxContainer: 1, VBoxContainer: 1, MarginContainer: 1, CenterContainer: 1,
        PanelContainer: 1, ScrollContainer: 1, GridContainer: 1, AspectRatioContainer: 1, Container: 1,
        HFlowContainer: 1, VFlowContainer: 1, SubViewportContainer: 1
    };
    var CONTROLS = {
        Control: 1, Label: 1, RichTextLabel: 1, TextureRect: 1, NinePatchRect: 1, ColorRect: 1, Panel: 1, Button: 1,
        TextureButton: 1, TextureProgressBar: 1, ProgressBar: 1, ReferenceRect: 1, HSeparator: 1, VSeparator: 1,
        LinkButton: 1, CheckButton: 1, CheckBox: 1, OptionButton: 1, LineEdit: 1, TextEdit: 1, VideoStreamPlayer: 1
    };
    for (var _k in CONTAINERS) CONTROLS[_k] = 1;
    var NODE2D = {
        Node2D: 1, Sprite2D: 1, AnimatedSprite2D: 1, CPUParticles2D: 1, GPUParticles2D: 1, Line2D: 1, Polygon2D: 1,
        SpineSprite: 1, SpineMesh2D: 1, Marker2D: 1, Path2D: 1, PathFollow2D: 1, RemoteTransform2D: 1,
        BackBufferCopy: 1, PointLight2D: 1, Camera2D: 1, VisibleOnScreenNotifier2D: 1, CanvasGroup: 1
    };
    // mouse_filter mặc định theo kiểu (Godot 4): 0 STOP, 1 PASS, 2 IGNORE
    var MOUSE_DEF = { Label: 2, TextureRect: 1, NinePatchRect: 2 };
    for (var _c in CONTAINERS) MOUSE_DEF[_c] = 1;

    var _scenes = {};
    var _layerHost = null, _vw = 1080, _vh = 1920, _stageS = 1;
    var _dirty = true;
    var _drawQ = [];
    var _relayQ = [];          // PANDOKU lag: node đổi cỡ dưới cha không phải container -> xếp lại riêng cây con
    /**
     * PANDOKU lag: xếp node n cục bộ ở flush (thay cho xếp cả cây). anchor: Control tự tính rect theo anchor / offset + cỡ
     * tối thiểu (cha thường) rồi xếp cây con; không anchor: rect đã do container cha xếp (hoặc Node2D) -> chỉ xếp cây con.
     */
    function relay(n, anchor) {
        if (anchor) n._relayA = true;
        if (!n._inRelayQ) { n._inRelayQ = true; _relayQ.push(n); }
    }
    /**
     * PANDOKU lag: thay cho xếp cả cây khi cây con của container n đổi (không đặt _sortQ — như xếp cả cây): xếp từ gốc
     * chuỗi container chứa n (cha của gốc là node thường); có clip / layer / nhánh lười trên chuỗi thì cả cây.
     */
    function relayUp(n) {
        var top = n;
        while (true) {
            if (!top.isControl || top.isLayer || top._clip || !top.gParent || top.gParent.lazy) { _dirty = true; return; }
            if (!top.gParent.isContainer || top.P.top_level) break;
            top = top.gParent;
        }
        relay(top, true);
    }

    // ------------------------------------------------------------------ clip_contents (Control)
    /**
     * Godot: CanvasItem có clip (Control.clip_contents; ScrollContainer bật sẵn trong constructor) không vẽ gì ngoài rect
     * của nó — cả nét vẽ của chính nó lẫn mọi con cháu ở MỌI z_index (renderer_canvas_cull.cpp _cull_canvas_item:
     * final_clip_rect = rect toàn cục bao trục giao vùng cắt tổ tiên, gắn từng item qua final_clip_owner); lồng nhau = giao;
     * CanvasLayer con thoát (canvas riêng). Cocos xếp lệnh vẽ theo globalZOrder rồi thứ tự duyệt (stable sort), nét vẽ
     * _dr mang _gzv của node: với MỖI giá trị G có trong cây con, node clip có một cặp cc.GLNode mốc cùng G — "mở" là con
     * cocos đầu (localZ -CLIP_Z, duyệt trước cả _dr / show_behind_parent), "đóng" là con cuối (+CLIP_Z). Lệnh của chúng
     * đứng ngay trước / sau mọi lệnh cùng G của cây con; renderer flush lô trước CustomCommand rồi gọi draw() của GLNode:
     * mở = đẩy rect node đổi sang toạ độ thế giới NGAY LÚC VẼ (theo vị trí khung hiện tại, không cần cha di chuyển như
     * scissor ccui.Layout) giao đỉnh ngăn xếp, bật scissor; đóng = rút, rỗng thì tắt (hoặc trả scissor có sẵn từ ngoài).
     * Mỗi G các cặp lồng đúng thứ tự nên ngăn xếp luôn cân. Tập G tính lại ở flush khi cây con / z đổi.
     * Giới hạn: node clip nằm TRONG CanvasGroup có shader (MDShader chụp con vào RenderTexture) thì lượt chụp cũng gặp mốc
     * -> scissor toạ độ màn áp lên RT (lệch); hiện không layout nào có (CanvasGroup chỉ bọc Label). CanvasGroup nằm trong
     * node clip thì đúng (lệnh chụp thêm từ update, đứng trước mốc cùng G). ccui.Layout scissor nằm trong node clip đặt
     * rect riêng (không giao với vùng của ta) rồi trả lại khi xong.
     */
    var CLIP_Z = 1000000000;
    var _clipQ = [];            // node clip chờ tính lại tập G (flush)
    var _clipStack = [];        // vùng cắt đang mở lúc vẽ: [x0, y0, x1, y1] toạ độ thế giới cocos
    var _clipBase = null;       // scissor đã bật từ ngoài (vd ccui.Layout) lúc mở tầng ngoài cùng
    var _clipB = null;          // backend thay thế (test: MDLayout.setClipBackend)
    var _clipLog = {};
    function clipLogOnce(s) { if (_clipLog[s]) return; _clipLog[s] = 1; cc.log('MDLayout clip: ' + s); }
    /** Native của node còn sống (JSB: cha / pool đã nhả thì mọi lệnh ném "Invalid Native Object"). */
    function nativeOk(n) { return !!n && (!cc.sys || !cc.sys.isObjectValid || cc.sys.isObjectValid(n)); }
    var GLB = {
        isOn: function () { return typeof cc.view.isScissorEnabled === 'function' && !!cc.view.isScissorEnabled(); },
        get: function () { var r = cc.view.getScissorRect(); return [r.x, r.y, r.x + r.width, r.y + r.height]; },
        on: function () { gl.enable(gl.SCISSOR_TEST); },
        off: function () { gl.disable(gl.SCISSOR_TEST); },
        rect: function (x, y, w, h) { cc.view.setScissorInPoints(x, y, w, h); }
    };
    function clipBackend() {
        if (_clipB) return _clipB;
        if (typeof gl === 'undefined' || !gl || typeof gl.enable !== 'function' || !cc.view ||
            typeof cc.view.setScissorInPoints !== 'function') return null;
        return GLB;
    }
    /** Rect (0, 0, size) của node đổi sang thế giới cocos, bao trục (Transform2D::xform(Rect2)): [x0, y0, x1, y1]. */
    function clipRectOf(n) {
        if (!n || n._gdead) return [0, 0, 0, 0];
        var w = n.gw > 0 ? n.gw : 0, h = n.gh > 0 ? n.gh : 0;
        var a = n.convertToWorldSpace(cc.p(0, 0)), b = n.convertToWorldSpace(cc.p(w, 0)), c = n.convertToWorldSpace(cc.p(0, h));
        var dx = b.x + c.x - a.x, dy = b.y + c.y - a.y;
        return [Math.min(a.x, b.x, c.x, dx), Math.min(a.y, b.y, c.y, dy), Math.max(a.x, b.x, c.x, dx), Math.max(a.y, b.y, c.y, dy)];
    }
    function clipSet(B, r) { B.rect(r[0], r[1], Math.max(0, r[2] - r[0]), Math.max(0, r[3] - r[1])); }
    /** draw() của mốc mở (chạy trong lượt vẽ, đúng chỗ lệnh của nó trong hàng lệnh). */
    function clipOpen(owner) {
        var B = clipBackend(), r;
        try { r = clipRectOf(owner); } catch (e) { r = [0, 0, 0, 0]; clipLogOnce('rect ' + e); }
        if (!_clipStack.length) {
            _clipBase = null;
            if (B) { try { if (B.isOn()) _clipBase = B.get(); } catch (e2) { _clipBase = null; } }
        }
        var top = _clipStack.length ? _clipStack[_clipStack.length - 1] : _clipBase;
        if (top) r = [Math.max(r[0], top[0]), Math.max(r[1], top[1]), Math.min(r[2], top[2]), Math.min(r[3], top[3])];
        _clipStack.push(r);
        if (!B) return;
        if (_clipStack.length === 1 && !_clipBase) B.on();
        clipSet(B, r);
    }
    /** draw() của mốc đóng. */
    function clipClose() {
        if (!_clipStack.length) return;
        _clipStack.pop();
        var B = clipBackend();
        if (!B) return;
        if (_clipStack.length) clipSet(B, _clipStack[_clipStack.length - 1]);
        else if (_clipBase) { clipSet(B, _clipBase); _clipBase = null; }
        else B.off();
    }
    function clipMark(owner, open) {
        var gn = new cc.GLNode();
        gn._mdClipMark = open ? 1 : 2;
        gn.draw = open ? function () { clipOpen(owner); } : function () { clipClose(); };
        return gn;
    }
    /** Các node clip tổ tiên từ n (gồm n) lên tới CanvasLayer / gốc. */
    function clipChain(n) {
        var out = [];
        for (var p = n; p && !p.lazy; p = p.gParent) {
            if (p.isLayer) break;
            if (p._clip) out.push(p);
        }
        return out;
    }
    function clipDirty(n) {
        var c = n._clip;
        if (!c || c.dirty) return;
        c.dirty = true;
        _clipQ.push(n);
    }
    function clipDirtyUp(n) { var ch = clipChain(n); for (var i = 0; i < ch.length; i++) clipDirty(ch[i]); }
    /** Mọi globalZ của cây con đã dựng (CanvasLayer con không tính). */
    function clipCollect(n, want) {
        for (var i = 0; i < n.gChildren.length; i++) {
            var k = n.gChildren[i];
            if (k.lazy || k.isLayer) continue;
            if (k._gzv !== undefined) want[k._gzv] = 1;
            clipCollect(k, want);
        }
    }
    /** Tính lại tập G của các node clip đã báo (flush). */
    function clipFlush() {
        if (_clipStack.length) {                 // lượt vẽ trước lệch cặp (không xảy ra): bỏ, tắt scissor
            clipLogOnce('lech cap mo / dong ' + _clipStack.length);
            _clipStack = []; _clipBase = null;
            var B = clipBackend();
            if (B) { try { B.off(); } catch (e) { /* bỏ */ } }
        }
        if (!_clipQ.length) return;
        var q = _clipQ;
        _clipQ = [];
        for (var i = 0; i < q.length; i++) {
            if (q[i]._clip) q[i]._clip.dirty = false;
            if (q[i]._gdead || (cc.sys && cc.sys.isObjectValid && !cc.sys.isObjectValid(q[i]))) continue;   // JSB đã nhả
            q[i]._clipSync(true);
        }
    }

    // ------------------------------------------------------------------ clip_children (CanvasItem)
    /**
     * Godot (đo trên 4.6.1 opengl3, 19/10): clip_children ONLY (1) / AND_DRAW (2) — con cháu CÙNG z với node chỉ hiện trong
     * phần node tự vẽ (alpha nhân theo nét vẽ của node); ONLY không vẽ chính node. Node không tự vẽ gì (Control trơn, ảnh
     * thiếu) thì không cắt gì; con z_index khác thoát ra (top_level / CanvasLayer cũng vậy).
     * Cocos: stencil như cc.ClippingNode, chỉ ở G (_gzv) của node: mốc "mở" (xoá bit tầng; func NEVER + op REPLACE: không ghi
     * màu), bản sao nét vẽ (DRAW chạy lại trên proxy cùng thuộc tính) mọi Sprite dùng shader alpha test
     * ShaderPositionTextureColorAlphaTest_NoMV (ghi bit nơi alpha ảnh > 0,5), mốc "giữa" (EQUAL mọi bit tầng <= mình) rồi
     * các con, mốc "đóng" sau con cuối (trả tầng ngoài; tầng 0 thì tắt). ONLY: mốc trước cả _dr (ẩn); AND_DRAW: sau _dr (nét
     * vẽ của node giữ mép mềm). Bản sao + mốc dựng lại khi khoá vẽ đổi (_refreshDraw), G đổi thì đổi globalZ.
     * Khác gốc: mặt nạ cứng ở alpha 0,5 thay vì nhân alpha mềm (dải mờ cuối danh sách rank thành mép cắt).
     * Bit tầng từ 0x80 xuống: cc.ClippingNode (MDFx2) dùng từ bit 0 và tự lưu / trả trạng thái stencil. CC_alpha_value của
     * program dùng chung đặt lúc vẽ ở mốc mở (ClippingNode chỉ đặt khi alphaThreshold < 1 — Meowdoku không dùng).
     */
    var CC_PROG = 'ShaderPositionTextureColorAlphaTest_NoMV', CC_ALPHA = 0.5, CC_MAX = 8;
    var CC_Z_ONLY = -CLIP_Z + 1, CC_Z_DRAW = -99990;   // _dr ở -100000, show_behind_parent ở i - 200000
    var _ccDepth = 0, _ccWasOn = false, _ccB = null;
    function ccLe(d) { return 0xFF ^ ((0x80 >> d) - 1); }
    var CCGL = {
        open: function (d) {
            if (d === 0) { _ccWasOn = !!gl.isEnabled(gl.STENCIL_TEST); gl.enable(gl.STENCIL_TEST); }
            var bit = 0x80 >> d;
            gl.stencilMask(bit);
            gl.clearStencil(0);
            gl.clear(gl.STENCIL_BUFFER_BIT);
            gl.stencilFunc(gl.NEVER, bit, bit);
            gl.stencilOp(gl.REPLACE, gl.KEEP, gl.KEEP);
            var p = cc.shaderCache.getProgram(CC_PROG);
            if (p) { p.use(); p.setUniformLocationWith1f(p.getUniformLocationForName('CC_alpha_value'), CC_ALPHA); }
        },
        mid: function (d) {
            var le = ccLe(d);
            gl.stencilFunc(gl.EQUAL, le, le);
            gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP);
        },
        close: function (d) {
            if (d > 0) { CCGL.mid(d - 1); return; }
            gl.stencilMask(0xFF);
            gl.stencilFunc(gl.ALWAYS, 0, 0xFF);
            gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP);
            if (!_ccWasOn) gl.disable(gl.STENCIL_TEST);
        }
    };
    function ccBackend() {
        if (_ccB) return _ccB;
        if (typeof gl === 'undefined' || !gl || typeof gl.stencilFunc !== 'function' || !cc.shaderCache) return null;
        return CCGL;
    }
    function ccOpen(owner) {
        var d = _ccDepth++;
        owner._ccD = d;
        if (d >= CC_MAX) { clipLogOnce('clip_children long qua ' + CC_MAX + ' tang'); return; }
        var B = ccBackend();
        if (B) B.open(d);
    }
    function ccMid(owner) {
        var d = owner._ccD;
        if (d === undefined || d >= CC_MAX) return;
        var B = ccBackend();
        if (B) B.mid(d);
    }
    function ccClose() {
        if (_ccDepth <= 0) return;
        var d = --_ccDepth;
        if (d >= CC_MAX) return;
        var B = ccBackend();
        if (B) B.close(d);
    }
    function ccMark(kind, fn) {
        var gn = new cc.GLNode();
        gn._mdCcMark = kind;
        gn.draw = fn;
        return gn;
    }
    /** Mỗi khung (flush): lượt vẽ trước lệch cặp mở / đóng (không xảy ra) thì dọn, tắt stencil. */
    function ccFlush() {
        if (!_ccDepth) return;
        clipLogOnce('clip_children lech cap ' + _ccDepth);
        _ccDepth = 0;
        var B = ccBackend();
        if (B) { try { B.close(0); } catch (e) { /* bỏ */ } }
    }
    /** Đổi shader mọi Sprite của bản sao sang alpha test (nhãn / DrawNode giữ shader riêng). */
    function ccAlphaTest(n) {
        if (n instanceof cc.Sprite && !(cc.LabelTTF && n instanceof cc.LabelTTF) && typeof n.setGLProgramState === 'function' &&
            cc.GLProgramState && cc.shaderCache) {
            var p = cc.shaderCache.getProgram(CC_PROG);
            if (p) n.setGLProgramState(cc.GLProgramState.create(p));
        }
        var ch = n.getChildren();
        for (var i = 0; i < ch.length; i++) ccAlphaTest(ch[i]);
    }
    /** Bản sao nét vẽ của node: DRAW[kiểu] chạy trên proxy (cùng P / cỡ / tài nguyên, phần vẽ riêng). null: không tự vẽ. */
    function ccMaskCopy(n) {
        var f = DRAW[n.gType];
        if (!f || !n._dr) return null;
        var px = Object.create(n);
        px._dr = null;
        px._drKey = null;
        px._setDraw = function (d) { this._dr = d; };
        px._applySelfMod = function () { /* màu không đổi hình mặt nạ */ };
        try { f.call(px); } catch (e) { cc.log('MDLayout clip_children ' + n.gName + ': ' + e); return null; }
        var d = px._dr;
        if (!d) return null;
        d._mdCcMask = true;
        ccAlphaTest(d);
        return d;
    }

    function loadScene(name) {
        if (_scenes[name]) return _scenes[name];
        var s = jsb.fileUtils.getStringFromFile(DIR + name + '.json');
        if (!s) { cc.log('MDLayout: thieu layout ' + name); return null; }
        var d = JSON.parse(s);
        _scenes[name] = d;
        return d;
    }

    // ------------------------------------------------------------------ giá trị
    function isRes(v) { return v && typeof v === 'object' && v.$ !== undefined; }
    function colorOf(v, dv) {
        if (v && v.c) return v.c;
        return dv;
    }
    function num(v, dv) { return typeof v === 'number' ? v : dv; }
    function vec(v, dv) { return v && v.length === 2 ? v : dv; }
    var ZERO2 = [0, 0];          // PANDOKU lag: rect cha khi mọi neo = 0 (chỉ đọc)
    function cc4(c, mul) {
        c = c || [1, 1, 1, 1];
        function u(x) { x = Math.round(x * 255); return x < 0 ? 0 : x > 255 ? 255 : x; }
        return cc.color(u(c[0]), u(c[1]), u(c[2]), u(c[3] === undefined ? 1 : c[3]));
    }
    function op(c) {
        var a = c && c[3] !== undefined ? c[3] : 1;
        a = Math.round(a * 255);
        return a < 0 ? 0 : a > 255 ? 255 : a;
    }

    /** Đặt globalZOrder cho cả cây phần vẽ (không đụng con Godot). */
    function setGZ(node, z) {
        if (!node) return;
        node.setGlobalZOrder(z);
        var ch = node.getChildren();
        for (var i = 0; i < ch.length; i++) if (!ch[i]._gnode) setGZ(ch[i], z);
    }

    // ------------------------------------------------------------------ 9-slice thủ công (nhuộm được, ghép lô được)
    /**
     * Khung 9-slice: frame + insets (l, t, r, b theo px ảnh) kéo cho vừa (w, h). Mép nhỏ hơn tổng hai góc thì thu góc
     * theo tỉ lệ (StyleBox / NinePatchRect gốc kẹp bán kính như vậy). drawCenter false = bỏ ô giữa.
     * Mảnh (SpriteFrame + Sprite) dựng MỘT lần cho mỗi frame ảnh — vùng cắt trong ảnh không phụ thuộc cỡ; đổi cỡ chỉ đặt lại
     * scale / vị trí / ẩn mảnh rỗng. Dựng lại cả 9 mảnh mỗi lần đổi cỡ (animation size của NinePatchRect: CrossOutAppear
     * co giãn hai nét X mỗi khung) dồn hàng chục native mới mỗi khung -> SIGSEGV GLThread bất định (tutorial vuốt 3 ô, 19/10).
     */
    // PANDOKU lag (16/11): "tên:thành phần" của thuộc tính tách MỘT lần mỗi chuỗi (track animation đặt mỗi khung)
    var _propSplit = Object.create(null);
    function splitProp(prop) {
        var s = _propSplit[prop];
        if (s) return s;
        var parts = String(prop).split(':');
        s = [parts[0], parts[1]];
        _propSplit[prop] = s;
        return s;
    }

    var Slice9 = cc.Node.extend({
        ctor: function (frame, l, t, r, b, drawCenter) {
            this._super();
            this.setCascadeOpacityEnabled(true);
            this.setCascadeColorEnabled(true);
            this.setAnchorPoint(0, 0);
            this._f = frame; this._in = [l, t, r, b]; this._dc = drawCenter !== false;
            this._sp = [];
            this._spF = null;                 // frame đã dựng mảnh
            this._sz = [-1, -1];
        },
        setFrame: function (frame) { this._f = frame; this._sz = [-1, -1]; },
        /** Dựng mảnh cho frame hiện tại (bỏ ô rỗng trong ảnh / ô giữa khi drawCenter false); mỗi mảnh nhớ ô k + cỡ nguồn. */
        _build: function () {
            var f = this._f, i;
            for (i = 0; i < this._sp.length; i++) this._sp[i].removeFromParent();
            this._sp = [];
            this._spF = f;
            if (!f) return;
            var R = f.getRect(), tex = f.getTexture(), fw = R.width, fh = R.height;
            var l = this._in[0], t = this._in[1], r = this._in[2], b = this._in[3];
            var xs = [0, l, fw - r, fw], ys = [0, t, fh - b, fh];              // cột / hàng trong ảnh (y xuống)
            for (var j = 0; j < 3; j++) {
                for (var i2 = 0; i2 < 3; i2++) {
                    if (i2 === 1 && j === 1 && !this._dc) continue;
                    var sw = xs[i2 + 1] - xs[i2], sh = ys[j + 1] - ys[j];
                    if (sw <= 0 || sh <= 0) continue;
                    var s = new cc.Sprite(new cc.SpriteFrame(tex, cc.rect(R.x + xs[i2], R.y + ys[j], sw, sh)));
                    s.setAnchorPoint(0, 0);
                    s._s9 = [i2, j, sw, sh];
                    this.addChild(s);
                    this._sp.push(s);
                }
            }
            if (this._bf) this.setBlend(this._bf[0], this._bf[1]);
            if (this._gz !== undefined) setGZ(this, this._gz);
        },
        resize: function (w, h) {
            if (this._sz[0] === w && this._sz[1] === h) return;
            this._sz[0] = w; this._sz[1] = h;
            this.setContentSize(w, h);
            if (this._spF !== this._f) this._build();
            var f = this._f, n = this._sp.length, i, C;
            if (!f || w <= 0 || h <= 0) {
                for (i = 0; i < n; i++) {
                    C = this._sp[i]._c || (this._sp[i]._c = [null, NaN, NaN, NaN, NaN]);
                    if (C[0] !== false) { this._sp[i].setVisible(false); C[0] = false; }
                }
                return;
            }
            var l = this._in[0], t = this._in[1], r = this._in[2], b = this._in[3];
            var kx = (l + r) > w ? w / (l + r) : 1, ky = (t + b) > h ? h / (t + b) : 1;
            // StyleBoxFlat (uni): Godot co bán kính góc tròn theo cạnh ngắn (adapt_values) -> một tỉ lệ cho cả hai trục;
            // co riêng từng trục làm nút viên thuốc (bo 200, cao 160) thành elip
            if (this.uni) kx = ky = Math.min(kx, ky);
            var L = l * kx, Rr = r * kx, T = t * ky, B = b * ky;
            var dx = [0, L, w - Rr, w], dy = [0, T, h - B, h];                  // đích (y xuống từ mép trên)
            for (i = 0; i < n; i++) {
                var s = this._sp[i], k = s._s9, i2 = k[0], j = k[1];
                var tw = dx[i2 + 1] - dx[i2], th = dy[j + 1] - dy[j];
                // PANDOKU lag (16/11): [hiện, sx, sy, x, y] đã xuống native của mảnh này
                C = s._c || (s._c = [null, NaN, NaN, NaN, NaN]);
                if (tw <= 0 || th <= 0) { if (C[0] !== false) { s.setVisible(false); C[0] = false; } continue; }
                if (C[0] !== true) { s.setVisible(true); C[0] = true; }
                var ksx = tw / k[2], ksy = th / k[3], kx = dx[i2], ky = h - dy[j + 1];
                if (C[1] !== ksx) { s.setScaleX(ksx); C[1] = ksx; }
                if (C[2] !== ksy) { s.setScaleY(ksy); C[2] = ksy; }
                if (C[3] !== kx || C[4] !== ky) { s.setPosition(kx, ky); C[3] = kx; C[4] = ky; }
            }
        },
        setBlend: function (s, d) {
            this._bf = [s, d];
            for (var i = 0; i < this._sp.length; i++) this._sp[i].setBlendFunc(s, d);
        }
    });

    // ------------------------------------------------------------------ StyleBox
    /** Node vẽ StyleBox (sbf / sbt / sbe) cỡ (w, h); trả {node, update(w, h)}. */
    function styleNode(sb, owner) {
        if (!sb || sb.k === 'sbe') return null;
        var root = new cc.Node();
        root.setCascadeOpacityEnabled(true);
        root.setCascadeColorEnabled(true);
        root.setAnchorPoint(0, 0);
        if (sb.k === 'sbt') {
            var t = owner.res(sb.texture);
            var fr = t ? texFrame(t, owner) : null;
            var s9 = new Slice9(fr, num(sb.texture_margin_left, 0), num(sb.texture_margin_top, 0),
                num(sb.texture_margin_right, 0), num(sb.texture_margin_bottom, 0), sb.draw_center !== false);
            s9.setColor(cc4(colorOf(sb.modulate_color, [1, 1, 1, 1])));
            root.addChild(s9);
            root._parts = [{ n: s9, ex: [num(sb.expand_margin_left, 0), num(sb.expand_margin_top, 0),
                num(sb.expand_margin_right, 0), num(sb.expand_margin_bottom, 0)], off: [0, 0] }];
            return root;
        }
        // StyleBoxFlat
        var g = function (k) { return Math.round(num(sb[k], 0)); };
        var key = [g('corner_radius_top_left'), g('corner_radius_top_right'), g('corner_radius_bottom_right'),
            g('corner_radius_bottom_left')].join(',') + '|' + [g('border_width_left'), g('border_width_top'),
            g('border_width_right'), g('border_width_bottom')].join(',') + '|' + g('shadow_size');
        var D = typeof MDStyleData !== 'undefined' ? MDStyleData[key] : null;
        var ex = [num(sb.expand_margin_left, 0), num(sb.expand_margin_top, 0), num(sb.expand_margin_right, 0),
            num(sb.expand_margin_bottom, 0)];
        root._parts = [];
        if (!D) { cc.log('MDLayout: thieu stylebox ' + key); return root; }
        var shc = colorOf(sb.shadow_color, [0, 0, 0, 0.6]);
        if (D.s && shc[3] > 0) {
            var sp = new Slice9(MDArt.frame(D.s), D.sL, D.sT, D.sR, D.sB, true);
            sp.uni = true;
            sp.setColor(cc4(shc)); sp.setOpacity(op(shc));
            root.addChild(sp);
            var so = vec(sb.shadow_offset, [0, 0]);
            root._parts.push({ n: sp, ex: [ex[0] + D.S, ex[1] + D.S, ex[2] + D.S, ex[3] + D.S], off: so });
        }
        var bg = colorOf(sb.bg_color, [0.6, 0.6, 0.6, 1]);
        if (sb.draw_center !== false && bg[3] > 0) {
            var fp = new Slice9(MDArt.frame(D.f), D.L, D.T, D.R, D.B, true);
            fp.uni = true;
            fp.setColor(cc4(bg)); fp.setOpacity(op(bg));
            root.addChild(fp);
            root._parts.push({ n: fp, ex: ex, off: [0, 0], fill: true });
        }
        var bc = colorOf(sb.border_color, [0.8, 0.8, 0.8, 1]);
        if (D.b && bc[3] > 0) {
            var bp = new Slice9(MDArt.frame(D.b), D.L, D.T, D.R, D.B, true);
            bp.uni = true;
            bp.setColor(cc4(bc)); bp.setOpacity(op(bc));
            root.addChild(bp);
            root._parts.push({ n: bp, ex: ex, off: [0, 0] });
        }
        return root;
    }
    function styleResize(root, w, h) {
        if (!root || !root._parts) return;
        root._parts.forEach(function (p) {
            var W = w + p.ex[0] + p.ex[2], H = h + p.ex[1] + p.ex[3];
            p.n.resize(Math.max(0, W), Math.max(0, H));
            p.n.setPosition(-p.ex[0] + p.off[0], -p.ex[3] - p.off[1]);
        });
    }
    function styleMargins(sb, owner) {
        // content margins (min size + chỗ cho con của PanelContainer / Button)
        if (!sb) return [0, 0, 0, 0];
        var d = sb.k === 'sbt' ? [num(sb.texture_margin_left, 0), num(sb.texture_margin_top, 0),
            num(sb.texture_margin_right, 0), num(sb.texture_margin_bottom, 0)] : [0, 0, 0, 0];
        if (sb.k === 'sbf') {
            d = [Math.max(num(sb.border_width_left, 0), 0), num(sb.border_width_top, 0), num(sb.border_width_right, 0),
                num(sb.border_width_bottom, 0)];
        }
        var cm = [sb.content_margin_left, sb.content_margin_top, sb.content_margin_right, sb.content_margin_bottom];
        for (var i = 0; i < 4; i++) if (typeof cm[i] === 'number' && cm[i] >= 0) d[i] = cm[i];
        return d;
    }

    /** Khung sprite từ tài nguyên tex / atex. */
    /** GradientTexture1D / 2D nướng sẵn (tools/md_gradtex.py gắn "path"): dùng như ảnh thường. */
    function gradTex(t) { return (t.k === 'gtex1' || t.k === 'gtex2') && !!t.path; }
    function texFrame(t, owner) {
        if (!t) return null;
        if (t.k === 'tex' || gradTex(t)) return MDArt.frame(t.path);
        if (t.k === 'atex') {
            var r = t.region && t.region.r;
            if (!r) return MDArt.frame(t.path);
            return MDArt.region(t.path, r[0], r[1], r[2], r[3]);
        }
        return null;
    }
    function texSize(t) {
        if (!t) return [0, 0];
        if (t.k === 'atex' && t.region && t.region.r) {
            var m = t.margin && t.margin.r ? t.margin.r : [0, 0, 0, 0];
            return [t.region.r[2] + m[2], t.region.r[3] + m[3]];
        }
        if (t.k === 'tex' || gradTex(t)) return MDArt.size(t.path) || [0, 0];
        return [0, 0];
    }

    // ------------------------------------------------------------------ cây con lười
    /**
     * Nhánh không vẽ gì lúc nghỉ (visible = false; modulate alpha 0 khi cha không phải container; CPUParticles2D chưa
     * emitting) không dựng node cocos mà để chỗ giữ Lazy: def + bản P riêng + các con lười đã được tham chiếu (theo tên).
     * Animation / script đặt thuộc tính lên chỗ giữ thì ghi lại (P cho visible / modulate / emitting, ops cho mọi thứ để
     * phát lại); khi chỗ giữ thành "có vẽ" và cha đã dựng thật thì tự dựng (need()) cả nhánh, mang theo thuộc tính đã ghi
     * của nó và các con lười. Một ô bàn (cell.tscn) có ~65 node, phần lớn là hiệu ứng ẩn: bàn 12x12 dựng hết là ~20k node
     * JSB. Tham chiếu tới chỗ giữ (cache track MDAnim, biến của script) vẫn dùng được: sau khi dựng nó chuyển tiếp sang
     * node thật (.real).
     */
    var _lazyOn = true;
    // script gốc (đường dẫn .gd) -> hàm dựng đối tượng script; hook chạy cho mọi node vừa dựng; node có _process
    var _scripts = {}, _readyHooks = [], _procs = [];
    var _allLayers = [];        // mọi CanvasLayer đang sống (nằm ở host lớp, không ở cây cocos của cha)
    /** _ready() như Godot: con trước cha; mỗi node một lần (kể cả node dựng muộn từ chỗ giữ lười). */
    function runReady(root) {
        (function walk(n) {
            for (var i = 0; i < n.gChildren.length; i++) if (!n.gChildren[i].lazy) walk(n.gChildren[i]);
            if (n._readyDone) return;
            n._readyDone = true;
            for (var k = 0; k < _readyHooks.length; k++) {
                try { _readyHooks[k](n); } catch (e) { cc.log('MDLayout ready hook ' + n.gName + ': ' + e + '\n' + (e && e.stack)); }
            }
            var o = n.sobj;
            if (o && typeof o._ready === 'function') {
                try { o._ready(); } catch (e2) { cc.log('MDLayout script ' + n.script + ' (' + n.gName + '): ' + e2 + '\n' + (e2 && e2.stack)); }
            }
        })(root);
    }
    /**
     * Nối signal ghi trong .tscn (def.conn của gốc scene / gốc instance): from.<signal> -> to.<method>. Phương thức tìm
     * lúc phát trên đối tượng script của node đích (sobj), rồi trên chính node. binds nối sau tham số signal.
     */
    function wireConn(root, conns) {
        for (var i = 0; i < conns.length; i++) {
            var c = conns[i];
            var from = root.find(c.from), to = root.find(c.to);
            if (!from || !to) { cc.log('MDLayout conn: khong thay ' + c.from + ' -> ' + c.to + '.' + c.method); continue; }
            from.on(c.signal, connFn(to, c.method, c.binds || [], c.unbinds || 0));
        }
    }
    function connFn(to, m, binds, unbinds) {
        return function () {
            var tgt = to.lazy ? to.need() : to;
            if (!tgt || tgt._gdead) return;
            var args = Array.prototype.slice.call(arguments);
            if (unbinds) args = args.slice(0, Math.max(0, args.length - unbinds));
            args = args.concat(binds);
            var o = tgt.sobj;
            if (o && typeof o[m] === 'function') return o[m].apply(o, args);
            if (typeof tgt[m] === 'function') return tgt[m].apply(tgt, args);
            tgt.emit('method:' + m, args);
        };
    }
    function alphaOf(m) { return m && m.c ? (m.c[3] === undefined ? 1 : m.c[3]) : 1; }
    function isLazyDef(cd, p, parent) {
        if (!_lazyOn) return false;
        var t = cd.t || 'Node';
        if (p.visible === false) return true;
        // emitting mặc định true (cpu_particles_2d.cpp, gpu_particles_2d.cpp)
        if ((t === 'CPUParticles2D' || t === 'GPUParticles2D') && p.emitting === false) return true;
        if (alphaOf(p.modulate) <= 0 && !(parent && parent.isContainer)) return true;
        return false;
    }
    function Lazy(def, sc, owner, parent) {
        this.lazy = true;
        this.def = def; this.sc = sc; this.owner = owner; this.gParent = parent;
        this.gName = def.n; this.gType = def.t || 'Node';
        this.P = {};
        var p = def.p || {};
        for (var k in p) if (p.hasOwnProperty(k)) this.P[k] = p[k];
        this.kids = {};          // tên con -> Lazy (con đã được tham chiếu)
        this.ops = {};           // thuộc tính đã đặt chờ phát lại: khoá -> [thứ tự, giá trị]
        this.opN = 0;
        this.hs = [];            // handler on() chờ gắn
        this.real = null;
    }
    Lazy.prototype = {
        get: function (k, dv) { if (this.real) return this.real.get(k, dv); var v = this.P[k]; return v === undefined ? dv : v; },
        res: function (v) { return isRes(v) ? this.sc.R[v.$] : null; },
        isVisible: function () { return this.real ? this.real.isVisible() : this.P.visible !== false; },
        isVisibleInTree: function () { return this.real ? this.real.isVisibleInTree() : false; },
        _renders: function () {
            return this.P.visible !== false && alphaOf(this.P.modulate) > 0 &&
                !((this.gType === 'CPUParticles2D' || this.gType === 'GPUParticles2D') && this.P.emitting === false);
        },
        /** Con theo tên (tạo chỗ giữ con nếu chưa có). */
        _kid: function (name) {
            if (this.kids[name]) return this.kids[name];
            var ch = this.def.c || [];
            for (var i = 0; i < ch.length; i++) {
                if (ch[i].n === name) {
                    this.kids[name] = new Lazy(ch[i], this.sc, this.def.i ? this : this.owner, this);
                    return this.kids[name];
                }
            }
            return null;
        },
        /** %Tên trong scene mà chỗ giữ này làm gốc (instance lười). */
        findUnique: function (name) {
            if (this.real) return this.real.findUnique(name);
            var rel = defFindUnique(this.def, name);
            return rel ? this.find(rel) : null;
        },
        find: function (path) {
            if (this.real) return this.real.find(path);
            if (!path || path === '.') return this;
            var parts = String(path).split('/'), n = this;
            for (var i = 0; i < parts.length && n; i++) {
                var p = parts[i];
                if (p === '' || p === '.') continue;
                if (n.real) return n.real.find(parts.slice(i).join('/'));
                if (p === '..') { n = n.gParent; continue; }
                if (p.charAt(0) === '%') { n = uniqueFrom(n, p.substring(1)); continue; }
                if (!n.lazy) return n.find(parts.slice(i).join('/'));
                n = n._kid(p);
            }
            return n || null;
        },
        setProp: function (prop, v) {
            if (this.real) { this.real.setProp(prop, v); return; }
            var parts = splitProp(prop), p = parts[0], sub = parts[1];
            if (p === 'visible') this.P.visible = !!v;
            else if (p === 'emitting') this.P.emitting = !!v;
            else if (p === 'modulate') {
                var c = colorOf(this.P.modulate, [1, 1, 1, 1]).slice();
                if (sub) c['rgba'.indexOf(sub)] = v; else c = (v && v.c ? v.c : v).slice();
                this.P.modulate = { c: c };
            }
            this.ops[prop] = [this.opN++, v];
            if (this.gParent && !this.gParent.lazy && this._renders()) this.need();
        },
        /** Đọc thuộc tính: node thật nếu đã dựng; không thì giá trị đã ghi / mặc định của def. */
        getProp: function (prop) {
            if (this.real) return this.real.getProp(prop);
            var parts = splitProp(prop), p = parts[0], sub = parts[1], v;
            if (this.ops[p] !== undefined) v = this.ops[p][1];
            else if (p === 'modulate' || p === 'self_modulate') v = { c: colorOf(this.P[p], [1, 1, 1, 1]).slice() };
            else if (p === 'scale') v = vec(this.P.scale, [1, 1]).slice();
            else if (p === 'position') v = this.P.position ? this.P.position.slice() : [num(this.P.offset_left, 0), num(this.P.offset_top, 0)];
            else if (p === 'rotation') v = num(this.P.rotation, 0);
            else if (p === 'visible') v = this.P.visible !== false;
            else v = this.P[p];
            if (sub !== undefined && this.ops[prop] !== undefined) return this.ops[prop][1];
            if (sub !== undefined && v !== undefined && v !== null) {
                if (v.c) return v.c['rgba'.indexOf(sub)];
                if (v.length === 2) return v[sub === 'x' ? 0 : 1];
            }
            return v;
        },
        setVisibleG: function (v) { this.setProp('visible', !!v); },
        setModulate: function (c) { this.setProp('modulate', { c: c }); },
        setSelfModulate: function (c) { if (this.real) this.real.setSelfModulate(c); else this.setProp('self_modulate', { c: c }); },
        setText: function (s) { if (this.real) this.real.setText(s); else this.setProp('text', s); },
        on: function (sig, fn) { if (this.real) this.real.on(sig, fn); else this.hs.push([sig, fn]); return this; },
        off: function (sig, fn) {
            if (this.real) { this.real.off(sig, fn); return; }
            for (var i = this.hs.length - 1; i >= 0; i--) if (this.hs[i][0] === sig && this.hs[i][1] === fn) this.hs.splice(i, 1);
        },
        hasConn: function (sig) {
            if (this.real) return this.real.hasConn(sig);
            for (var i = 0; i < this.hs.length; i++) if (this.hs[i][0] === sig) return true;
            return false;
        },
        emit: function () { if (this.real) this.real.emit.apply(this.real, arguments); },
        anim: function () { return this.need().anim(); },
        get_animation_state: function () { var n = this.need(); return n && n.get_animation_state ? n.get_animation_state() : null; },
        get_skeleton: function () { var n = this.need(); return n && n.get_skeleton ? n.get_skeleton() : null; },
        get_skeleton_data_res: function () { var n = this.need(); return n && n.get_skeleton_data_res ? n.get_skeleton_data_res() : null; },
        update_skeleton: function (dt) { var n = this.need(); if (n && n.update_skeleton) n.update_skeleton(dt); },
        callG: function (m, args) { return this.need().callG(m, args); },
        /** Dựng thật (cả chuỗi cha lười), trả node thật. */
        need: function () {
            if (this.real) return this.real;
            var par = this.gParent;
            if (par && par.lazy) {
                par.need();
                if (this.real) return this.real;
                par = this.gParent;           // cha thật vừa dựng đã nhận lại chỗ giữ này làm con lười
            }
            if (!par || par.lazy) return null;
            var node = new Node(this.def, this.sc, this.owner, this);
            par._replaceLazy(this, node);
            return node;
        }
    };
    /** Phát lại thuộc tính đã ghi lên chỗ giữ (theo thứ tự đặt) + handler chờ. */
    function replayLazy(lz, node) {
        var keys = Object.keys(lz.ops).sort(function (a, b) { return lz.ops[a][0] - lz.ops[b][0]; });
        for (var i = 0; i < keys.length; i++) node.setProp(keys[i], lz.ops[keys[i]][1]);
        for (var j = 0; j < lz.hs.length; j++) node.on(lz.hs[j][0], lz.hs[j][1]);
        lz.ops = {}; lz.hs = [];
    }
    /**
     * Đường dẫn (tương đối) tới node có unique name thuộc scene của def, null nếu không có. Không đi vào scene con
     * (def.i): node trong đó thuộc owner khác (chính gốc instance thì thuộc scene ngoài, vẫn xét).
     */
    function defFindUnique(def, name) {
        var ch = def.c || [];
        for (var i = 0; i < ch.length; i++) {
            if (ch[i].n === name && ch[i].p && ch[i].p.unique_name_in_owner) return ch[i].n;
            if (ch[i].i) continue;
            var r = defFindUnique(ch[i], name);
            if (r) return ch[i].n + '/' + r;
        }
        return null;
    }
    /** Đường dẫn tương đối tới node đầu tiên tên `name` (duyệt sâu trước như Node::find_child), null nếu không có. */
    function defFindChild(def, name) {
        var ch = def.c || [];
        for (var i = 0; i < ch.length; i++) {
            if (ch[i].n === name) return ch[i].n;
            var r = defFindChild(ch[i], name);
            if (r) return ch[i].n + '/' + r;
        }
        return null;
    }
    /**
     * "%Tên" từ node n (Node::get_node): trước hết bảng của chính n nếu n là gốc một scene, rồi bảng của owner của n.
     */
    function uniqueFrom(n, name) {
        var r = null;
        if (n.owner === n || (n.def && n.def.i)) r = n.findUnique(name);
        if (!r && n.owner && n.owner !== n) r = n.owner.findUnique(name);
        return r;
    }

    // ------------------------------------------------------------------ Node
    var Node = cc.Node.extend({
        /** ov: chỗ giữ Lazy đang được dựng thật (lấy P + con lười của nó). */
        ctor: function (def, sc, owner, ov) {
            this._super();
            this._gnode = true;
            this.setCascadeOpacityEnabled(true);
            this.setCascadeColorEnabled(true);
            this.def = def;
            this.sc = sc;
            this.gName = def.n;
            this.gType = def.t || 'Node';
            this.P = {};
            var p = ov ? ov.P : (def.p || {});
            for (var k in p) if (p.hasOwnProperty(k)) this.P[k] = p[k];
            this.gChildren = [];
            this.gParent = null;
            this.owner = owner || this;
            this.script = def.s ? (sc.R[def.s.$] || {}).path : null;
            this.sobj = null;
            this.groups = def.g || [];
            this.isLayer = this.gType === 'CanvasLayer';
            this.isControl = !!CONTROLS[this.gType];
            this.is2D = !!NODE2D[this.gType];
            this.isContainer = !!CONTAINERS[this.gType];
            // transform Godot
            this.gx = 0; this.gy = 0; this.gw = 0; this.gh = 0;
            var sc2 = vec(this.P.scale, [1, 1]);
            this.gsx = sc2[0]; this.gsy = sc2[1];
            this.grot = num(this.P.rotation, 0);
            if (this.is2D) {
                var pos = vec(this.P.position, [0, 0]);
                this.gx = pos[0]; this.gy = pos[1];
            }
            this.gvis = this.P.visible !== false;
            this.gmod = colorOf(this.P.modulate, [1, 1, 1, 1]);
            this.gsmod = colorOf(this.P.self_modulate, [1, 1, 1, 1]);
            this.gz = num(this.P.z_index, 0);
            this.gzRel = this.P.z_as_relative !== false;
            this.mouse = num(this.P.mouse_filter, MOUSE_DEF[this.gType] !== undefined ? MOUSE_DEF[this.gType] : 0);
            if (!this.isControl) this.mouse = 2;
            this._dr = null;            // phần vẽ
            this._drKey = null;
            this._min = null;
            this._sortQ = true;         // container: chờ xếp con (queue_sort) — lần bố cục đầu xếp hết
            this._lastMin = null;       // cỡ tối thiểu lần tính trước (update_minimum_size chỉ báo khi đổi)
            this.handlers = {};
            this.setVisible(this.gvis);
            this._applyMod();
            if (this.isLayer) {
                this.isControl = true;  // phủ khung nhìn như một Control
                this.gw = _vw; this.gh = _vh;
                this.layer = num(this.P.layer, 1);
                this.mouse = 2;
            }
            // CanvasItemMaterial.blend_mode (ảnh cocos nhân sẵn alpha): 1 cộng, 3 nhân, 4 nhân sẵn
            var mres = this.P.material ? this.res(this.P.material) : null;
            if (mres && mres.k === 'cmat') {
                var bm = num(mres.blend_mode, 0);
                if (bm === 1) this._blend = [cc.ONE, cc.ONE];
                else if (bm === 3) this._blend = [cc.DST_COLOR, cc.ONE_MINUS_SRC_ALPHA];
                else if (bm === 4) this._blend = [cc.ONE, cc.ONE_MINUS_SRC_ALPHA];
            }
            if (this.gType === 'SpineSprite' && typeof MDSpine !== 'undefined') {
                var spr = this.res(this.P.skeleton_data_res);
                if (spr && spr.k === 'spine') MDSpine.bindNode(this, spr.key);
            }
            // clip_contents: ScrollContainer bật sẵn (scroll_container.cpp constructor set_clip_contents(true)) — .tscn chỉ
            // ghi khi tắt; đặt vào P để MDInput (cắt chạm theo P.clip_contents) cũng thấy
            if (this.gType === 'ScrollContainer' && this.P.clip_contents === undefined) this.P.clip_contents = true;
            this._clip = null;
            if (this.isControl && !this.isLayer && this.P.clip_contents) this._setClip(true);
            this._cc = null;
            if (num(this.P.clip_children, 0)) this._setClipChildren(this.P.clip_children);
            // đối tượng script (_init + biến @export đọc từ P): tạo trước khi có con như Godot; _ready() chạy sau
            var SC = this.script ? _scripts[this.script] : null;
            if (SC) {
                try { this.sobj = new SC(this); } catch (eS) { cc.log('MDLayout script ' + this.script + ' init: ' + eS + '\n' + (eS && eS.stack)); }
            }
            // con thuộc scene của node này nếu nó là gốc instance (def.i) — owner của Godot, phạm vi của "%Tên"
            var kidOwner = def.i ? this : this.owner;
            var ch = def.c || [], kov = ov ? ov.kids : null;
            this._building = true;      // PANDOKU lag: gAdd con lúc dựng không xếp cả cây (cây con chưa gắn)
            for (var i = 0; i < ch.length; i++) {
                var cd = ch[i], cov = kov ? kov[cd.n] : null;
                if (cov && cov.real) cov = null;
                if (isLazyDef(cd, cov ? cov.P : (cd.p || {}), this)) {
                    // con vẫn lười: dùng lại chỗ giữ đã có (giữ tham chiếu của animation / script) hoặc tạo mới
                    var lz = cov || new Lazy(cd, sc, kidOwner, this);
                    lz.gParent = this;
                    lz.owner = kidOwner;
                    this.gChildren.push(lz);
                } else {
                    this.gAdd(new Node(cd, sc, kidOwner, cov));
                }
            }
            this._building = false;
            if (ov) {
                ov.real = this;     // tham chiếu cũ tới chỗ giữ chuyển tiếp sang node này
                this._ov = ov;      // thuộc tính đã ghi: phát lại sau khi gắn + tính bố cục (_replaceLazy)
                this._lzSrc = ov;   // giữ lại: node này dựng từ chỗ giữ nào (cờ đặt trên chỗ giữ, vd MDUI)
            }
            if (def.conn && def.conn.length) wireConn(this, def.conn);
        },

        // ---------------- cây Godot
        /**
         * z cục bộ của con thứ i: show_behind_parent (CanvasItem) vẽ TRƯỚC nét vẽ của chính cha (_dr ở z -100000) —
         * vd. viên đỏ RedBg sau số đếm CountLabel của nút công cụ; không có thì vẽ đè mất chữ.
         */
        _lzOf: function (c, i) { return c.P && c.P.show_behind_parent ? i - 200000 : i; },
        gAdd: function (child, index) {
            child.gParent = this;
            var atEnd = index === undefined || index >= this.gChildren.length;
            if (atEnd) this.gChildren.push(child);
            else this.gChildren.splice(index, 0, child);
            if (child.isLayer) {
                if (_allLayers.indexOf(child) < 0) _allLayers.push(child);
                if (_layerHost) _layerHost.addChild(child);
            } else {
                this.addChild(child, this._lzOf(child, this.gChildren.length - 1));
            }
            if (child._mdOrphan) { child._mdOrphan = false; child.release(); }   // cha mới đã giữ
            if (!atEnd && !child.isLayer) this._reorder();
            if (this.isContainer) { this._sortQ = true; if (!this._building) this._updMin(); }
            if (!child.isLayer) clipDirtyUp(this);          // cây con của node clip tổ tiên đổi -> tính lại tập G
            // PANDOKU lag: cha đang dựng (Node ctor) = cây con chưa gắn; lúc gắn (_replaceLazy / instance) tự xếp.
            // Con Control dưới cha Control thường (không container): chỉ rect của con cần tính -> xếp cây con + z cục bộ
            if (this._building) return child;
            // PANDOKU lag: cha là CanvasLayer (rect = khung nhìn) xếp cục bộ như cha thường (ô tạm gợi ý, hiệu ứng)
            // PANDOKU lag: CanvasLayer (rect = khung nhìn, z riêng, ở host lớp) không đổi bố cục / z của ai -> xếp + z cục bộ
            if (child.isLayer && _layerHost) {
                child._setRect(0, 0, _vw, _vh);
                relay(child, false);
                child.applyZ();
                return child;
            }
            // PANDOKU lag (06/11, anh: "hiện bảng kết thúc vẫn giật"): gốc là Node trơn (không Control / container / clip) thì
            // anh em không xếp theo nhau — Control con mới chỉ cần rect theo khung nhìn + cây con + z (như root.layoutTree làm
            // cho nó). Mở trang (bảng thắng) trước đây xếp lại cả cây ~3000 node.
            if (!this.gParent && !this.isLayer && !this.isControl && !this.is2D && !this._clip && !this.lazy && !child.isLayer &&
                child.isControl && !_dirty && this._ez !== undefined) {
                relay(child, true);
                child.applyZ();
                return child;
            }
            if (child.isLayer || this._clip || this.lazy || (!this.gParent && !this.isLayer)) { _dirty = true; return child; }
            if (child.isControl && !child.P.top_level && this.isControl && !this.isContainer) relay(child, true);
            // PANDOKU lag: Node2D (FlyTarget, hạt của điểm bay) không đổi bố cục ai: xếp cây con của nó; con Control của
            // container: _updMin ở trên đã xếp từ container (sắp lại con)
            else if (!child.isControl) relay(child, false);
            else if (!(this.isContainer && !child.P.top_level)) { _dirty = true; return child; }
            child.applyZ();
            return child;
        },
        /** Thứ tự vẽ cocos theo thứ tự Godot: localZOrder = chỉ số trong gChildren (phần vẽ _dr ở -100000). */
        _reorder: function () {
            for (var i = 0; i < this.gChildren.length; i++) {
                var c = this.gChildren[i];
                if (!c.lazy && !c.isLayer) c.setLocalZOrder(this._lzOf(c, i));
            }
        },
        /** move_child(con, tới): đổi chỗ trong danh sách con (âm / quá cuối = cuối) — thứ tự vẽ cùng z + chọn chạm. */
        moveChild: function (child, to) {
            var i = this.gChildren.indexOf(child);
            if (i < 0) return;
            this.gChildren.splice(i, 1);
            if (to === undefined || to < 0 || to > this.gChildren.length) to = this.gChildren.length;
            this.gChildren.splice(to, 0, child);
            this._reorder();
            // PANDOKU lag: cha thường chỉ đổi thứ tự vẽ (z toàn cục không theo thứ tự con) -> không xếp; container sắp lại
            if (this.isContainer) { this._sortQ = true; relayUp(this); }
        },
        getIndex: function () { return this.gParent ? this.gParent.gChildren.indexOf(this) : 0; },
        /** Chỗ giữ lười lz (con trực tiếp) vừa dựng thật thành node. */
        _replaceLazy: function (lz, node) {
            var i = this.gChildren.indexOf(lz);
            if (i < 0) return;
            this.gChildren[i] = node;
            node.gParent = this;
            if (node.isLayer) {
                _allLayers.push(node);
                if (_layerHost) _layerHost.addChild(node);
            } else {
                this.addChild(node, this._lzOf(node, i));
            }
            // bố cục ngay (cha đã có rect) rồi mới phát lại thuộc tính đã ghi — setPos của Control cần rect cha
            if (node.isLayer) node._setRect(0, 0, _vw, _vh);
            else if (this.isContainer && this.gType !== 'Container' && !node.P.top_level) this._sortContainer();
            else if (node.isControl) node._anchorLayout();
            else node._applyXf();
            node.layoutTree();
            node.applyZ();
            (function replay(n) {
                if (n._ov) { var o = n._ov; n._ov = null; replayLazy(o, n); }
                for (var k = 0; k < n.gChildren.length; k++) if (!n.gChildren[k].lazy) replay(n.gChildren[k]);
            })(node);
            runReady(node);
            // PANDOKU lag: node vừa dựng (cả CanvasLayer) đã xếp + applyZ cục bộ ở trên; cha container báo cỡ tối thiểu
            // lên (_updMin tự chọn gốc xếp cục bộ)
            if (!node.isLayer && this.isContainer) relayUp(this);
        },
        /**
         * remove_child: node chỉ rời cây (Godot vẫn giữ, gắn lại được) -> removeFromParent(false); cleanup của JSB huỷ hẳn
         * lịch update / action của cả cây con (Spine gắn lại đứng hình). Chỉ free() truyền cleanup = true.
         */
        gRemove: function (child, cleanup) {
            var i = this.gChildren.indexOf(child);
            if (i >= 0) this.gChildren.splice(i, 1);
            child.gParent = null;
            if (!child.lazy) {
                // JSB: cha nhả là native bị huỷ ngay -> gọi gì tiếp cũng "Invalid Native Object" (rule bar game_page)
                if (!cleanup && !child._mdOrphan) { child.retain(); child._mdOrphan = true; }
                child.removeFromParent(!!cleanup);
            }
            if (this.isContainer) { this._sortQ = true; this._updMin(); }
            if (!child.isLayer) clipDirtyUp(this);
            // PANDOKU lag: bỏ con khỏi cha không phải container (kể cả lớp / con của lớp) không đổi bố cục node nào khác;
            // container: _updMin ở trên đã chọn gốc xếp (cục bộ / cả cây)
        },
        /** Đường dẫn Godot "A/B/C" (".." lên cha, "%Tên" theo unique name trong owner). Có thể trả chỗ giữ Lazy. */
        find: function (path) {
            if (!path || path === '.') return this;
            var parts = String(path).split('/'), n = this;
            for (var i = 0; i < parts.length && n; i++) {
                var p = parts[i];
                if (p === '' || p === '.') continue;
                if (n.lazy) return n.find(parts.slice(i).join('/'));
                if (p === '..') { n = n.gParent; continue; }
                if (p.charAt(0) === '%') { n = uniqueFrom(n, p.substring(1)); continue; }
                var hit = null;
                for (var j = 0; j < n.gChildren.length; j++) if (n.gChildren[j].gName === p) { hit = n.gChildren[j]; break; }
                n = hit;
            }
            return n || null;
        },
        /** Như find nhưng luôn trả node thật (dựng chỗ giữ nếu cần). */
        need: function (path) {
            var n = path === undefined ? this : this.find(path);
            return n && n.lazy ? n.need() : n;
        },
        /** Node có unique name `name` thuộc scene mà node này làm gốc (không đi vào scene con khác owner). */
        findUnique: function (name) {
            var out = null, me = this;
            (function walk(n) {
                if (out) return;
                if (n.lazy) {
                    if (n.real) { walk(n.real); return; }
                    if (n !== me && n.gName === name && n.P.unique_name_in_owner) { out = n; return; }
                    if (n.def.i && n !== me) return;
                    var rel = defFindUnique(n.def, name);
                    if (rel) out = n.find(rel);
                    return;
                }
                if (n !== me && n.gName === name && n.P.unique_name_in_owner) { out = n; return; }
                if (n !== me && (n.owner === n || (n.def && n.def.i))) return;
                for (var i = 0; i < n.gChildren.length; i++) walk(n.gChildren[i]);
            })(this);
            return out;
        },
        /** find_child(tên, true, false) của Godot: duyệt sâu trước, con theo thứ tự; kể cả nhánh lười (trả chỗ giữ). */
        findChild: function (name) {
            var out = null;
            (function walk(n) {
                if (n.lazy) {
                    if (n.real) { walk(n.real); return; }
                    var rel = defFindChild(n.def, name);
                    if (rel) out = n.find(rel);
                    return;
                }
                for (var i = 0; i < n.gChildren.length && !out; i++) {
                    var k = n.gChildren[i];
                    if (k.gName === name) { out = k; return; }
                    walk(k);
                }
            })(this);
            return out;
        },
        /** find_children(mẫu, kiểu, true, false) rút gọn: mọi node (đã dựng hoặc lười) theo kiểu, thứ tự duyệt sâu. */
        findAllByType: function (type) {
            var out = [];
            // PANDOKU lag: def con chưa có chỗ giữ (chưa ai đụng -> chưa dựng) mà cây def không có kiểu cần tìm thì bỏ qua
            // (ẩn trang home tìm AnimationPlayer: tạo chỗ giữ cho mọi def ~90 ms)
            function defHas(d) {
                var m = d._mdHas || (d._mdHas = {});
                if (m.hasOwnProperty(type)) return m[type];
                var r = false, c = d.c || [];
                for (var q = 0; q < c.length && !r; q++) r = (c[q].t || 'Node') === type || defHas(c[q]);
                m[type] = r;
                return r;
            }
            (function walk(n) {
                if (n.lazy && !n.real) {
                    (function wd(lz) {
                        var ch = lz.def.c || [];
                        for (var j = 0; j < ch.length; j++) {
                            if (!lz.kids[ch[j].n] && (ch[j].t || 'Node') !== type && !defHas(ch[j])) continue;
                            var k = lz._kid(ch[j].n);
                            if ((ch[j].t || 'Node') === type) out.push(k);
                            if (k.real) walk(k.real); else wd(k);
                        }
                    })(n);
                    return;
                }
                if (n.lazy) n = n.real;
                for (var i = 0; i < n.gChildren.length; i++) {
                    var c = n.gChildren[i];
                    if (c.gType === type) out.push(c);
                    walk(c);
                }
            })(this);
            return out;
        },
        /** Mọi con cháu ĐÃ DỰNG (gồm chính nó) thoả fn — chỗ giữ lười bị bỏ qua. */
        findAll: function (fn) {
            var out = [];
            (function walk(n) {
                if (n.lazy) return;
                if (fn(n)) out.push(n);
                for (var i = 0; i < n.gChildren.length; i++) walk(n.gChildren[i]);
            })(this);
            return out;
        },
        get: function (k, dv) { var v = this.P[k]; return v === undefined ? dv : v; },
        res: function (v) { return isRes(v) ? this.sc.R[v.$] : null; },
        on: function (sig, fn) { (this.handlers[sig] || (this.handlers[sig] = [])).push(fn); return this; },
        off: function (sig, fn) {
            var h = this.handlers[sig];
            if (!h) return;
            var i = h.indexOf(fn);
            if (i >= 0) h.splice(i, 1);
        },
        /** Có handler nối vào signal (signal.get_connections() khác rỗng). */
        hasConn: function (sig) { var h = this.handlers[sig]; return !!(h && h.length); },
        emit: function (sig) {
            var h = this.handlers[sig];
            if (!h) return;
            h = h.slice();
            var args = Array.prototype.slice.call(arguments, 1);
            for (var i = 0; i < h.length; i++) h[i].apply(this, args);
        },

        // ---------------- thuộc tính hiển thị
        setVisibleG: function (v) {
            v = !!v;
            if (this.gvis === v) return;
            this.gvis = v;
            this.setVisible(v);
            var par = this.gParent;
            if (par && par.isContainer) { par._sortQ = true; par._updMin(); }
            this.emit('visibility_changed');
        },
        isVisibleInTree: function () {
            var n = this;
            while (n) {
                if (!n.gvis) return false;
                if (n.isLayer) return true;
                n = n.gParent;
            }
            return true;
        },
        setModulate: function (c) {
            // PANDOKU lag: track animation áp lại y màu cũ mỗi khung -> bỏ 2 lệnh native (màu native chỉ ghi từ _applyMod)
            var g = this.gmod;
            if (g && c && g[0] === c[0] && g[1] === c[1] && g[2] === c[2] && g[3] === c[3]) return;
            this.gmod = c; this._applyMod();
        },
        setSelfModulate: function (c) { this.gsmod = c; this._applySelfMod(); },
        _applyMod: function () {
            var c = this.gmod;
            this.setColor(cc4(c));
            this.setOpacity(op(c));
        },
        _applySelfMod: function () {
            if (!this._dr) return;
            var c = this.gsmod;
            if (this._dr._selfTint) this._dr._selfTint(c);
            else { this._dr.setColor(cc4(c)); this._dr.setOpacity(op(c)); }
        },
        setZ: function (z) { this.gz = z; this.applyZ(); },
        /**
         * z hiệu dụng (cộng dồn) + lớp -> globalZOrder của phần vẽ; đệ quy xuống con. cl (nội bộ, gọi từ ngoài để trống):
         * các node clip_contents tổ tiên — G của node đổi thì chúng tính lại tập mốc ở flush.
         */
        applyZ: function (cl) {
            var base = 0, pz = 0, n = this.gParent;
            if (!this.isLayer && n) pz = n._ez || 0;
            var ez = this.isLayer ? 0 : (this.gzRel ? pz + this.gz : this.gz);
            this._ez = ez;
            var L = this._layerNo(), old = this._gzv;
            this._gzv = L * 10000 + ez;
            if (this._dr) setGZ(this._dr, this._gzv);
            if (this._cc && old !== this._gzv) this._ccZ();
            if (this.isLayer) cl = [];
            else if (cl === undefined) cl = clipChain(n);
            if (old !== this._gzv) for (var j = 0; j < cl.length; j++) clipDirty(cl[j]);
            var sub = this._clip ? cl.concat([this]) : cl;
            for (var i = 0; i < this.gChildren.length; i++) if (!this.gChildren[i].lazy) this.gChildren[i].applyZ(sub);
            if (this._clip) this._clipSync(false);
        },
        /** clip_contents bật / tắt (đặt từ .tscn, ScrollContainer mặc định, hoặc setProp lúc chạy). */
        _setClip: function (on) {
            if (on) {
                if (this._clip) return;
                this._clip = { m: {}, dirty: false };
                clipDirty(this);
                if (this._gzv !== undefined) this._clipSync(false);
                return;
            }
            var c = this._clip;
            if (!c) return;
            this._clip = null;
            for (var g in c.m) if (c.m.hasOwnProperty(g)) { c.m[g][0].removeFromParent(); c.m[g][1].removeFromParent(); }
        },
        /** Cặp mốc cho G của chính node (full: mọi G của cây con, bỏ cặp thừa). */
        _clipSync: function (full) {
            var c = this._clip;
            if (!c || this._gdead || typeof cc.GLNode !== 'function') return;
            var want = {}, g;
            want[this._gzv === undefined ? 0 : this._gzv] = 1;
            if (full) clipCollect(this, want);
            for (g in want) {
                if (!want.hasOwnProperty(g) || c.m[g]) continue;
                var open = clipMark(this, true), close = clipMark(this, false);
                open.setGlobalZOrder(+g);
                close.setGlobalZOrder(+g);
                this.addChild(open, -CLIP_Z);
                this.addChild(close, CLIP_Z);
                c.m[g] = [open, close];
            }
            if (!full) return;
            for (g in c.m) {
                if (!c.m.hasOwnProperty(g) || want[g]) continue;
                c.m[g][0].removeFromParent();
                c.m[g][1].removeFromParent();
                delete c.m[g];
            }
        },
        /** clip_children 0 / 1 (ONLY) / 2 (AND_DRAW): từ .tscn hoặc setProp lúc chạy. */
        _setClipChildren: function (mode) {
            mode = num(mode, 0);
            if (!mode) {
                if (!this._cc) return;
                this._ccClear();
                this._cc = null;
                if (this._dr) this._dr.setVisible(true);
                return;
            }
            if (this.isLayer) return;
            if (!this._cc) this._cc = { mode: mode, m: null };
            this._cc.mode = mode;
            this._ccSync();
        },
        _ccClear: function () {
            var c = this._cc;
            if (!c || !c.m) return;
            for (var i = 0; i < c.m.length; i++) c.m[i].removeFromParent();
            c.m = null;
        },
        /** Dựng lại bản sao mặt nạ + ba mốc theo nét vẽ hiện tại (không tự vẽ gì thì không cắt, như Godot). */
        _ccSync: function () {
            var c = this._cc;
            if (!c || this._gdead || typeof cc.GLNode !== 'function') return;
            this._ccClear();
            var mask = ccMaskCopy(this);
            if (this._dr) this._dr.setVisible(!(mask && c.mode === 1));
            if (!mask) return;
            var self = this, z0 = c.mode === 1 ? CC_Z_ONLY : CC_Z_DRAW;
            var open = ccMark('open', function () { ccOpen(self); });
            var mid = ccMark('mid', function () { ccMid(self); });
            var close = ccMark('close', function () { ccClose(); });
            this.addChild(open, z0);
            this.addChild(mask, z0 + 1);
            this.addChild(mid, z0 + 2);
            this.addChild(close, CLIP_Z - 1);
            c.m = [open, mask, mid, close];
            this._ccZ();
        },
        _ccZ: function () {
            var c = this._cc;
            if (!c || !c.m) return;
            var g = this._gzv === undefined ? 0 : this._gzv;
            for (var i = 0; i < c.m.length; i++) setGZ(c.m[i], g);
        },
        _layerNo: function () {
            var n = this;
            while (n) { if (n.isLayer) return n.layer; n = n.gParent; }
            return 0;
        },

        // ---------------- transform
        setPos: function (x, y) {
            if (this.isControl && !this.isLayer && !(this.gParent && this.gParent.isContainer)) {
                var pr = this._anyAnchor() ? this._parentRect() : ZERO2;
                var w = this.gw, h = this.gh;
                this.P.offset_left = x - num(this.P.anchor_left, 0) * pr[0];
                this.P.offset_top = y - num(this.P.anchor_top, 0) * pr[1];
                this.P.offset_right = x + w - num(this.P.anchor_right, 0) * pr[0];
                this.P.offset_bottom = y + h - num(this.P.anchor_bottom, 0) * pr[1];
            }
            this.gx = x; this.gy = y;
            this._applyXf();
        },
        setSize: function (w, h) {
            if (this.isControl && !this.isLayer && !(this.gParent && this.gParent.isContainer)) {
                var pr = this._anyAnchor() ? this._parentRect() : ZERO2;
                this.P.offset_right = this.gx + w - num(this.P.anchor_right, 0) * pr[0];
                this.P.offset_bottom = this.gy + h - num(this.P.anchor_bottom, 0) * pr[1];
            }
            this._setRect(this.gx, this.gy, w, h);
            // PANDOKU lag: cha thường (không container) không phụ thuộc cỡ con -> chỉ xếp lại cây con của node ở flush;
            // container / layer / clip / chưa gắn cây thì như cũ (cả cây)
            var par = this.gParent;
            if (!this.isControl || this.isLayer || !par || par.lazy || par.isContainer || this._clip) _dirty = true;
            else relay(this, true);
        },
        // PANDOKU lag: scale / xoay native chỉ ghi từ _applyXf -> không đổi thì thôi (như setVisibleG). Chỉ khi đã áp
        // transform một lần (_xfOk): Node2D lồng Node2D không được _applyXf lúc dựng, lần đặt đầu là lần xuống native.
        setScaleG: function (sx, sy) {
            if (sy === undefined) sy = sx;
            if (this._xfOk && sx === this.gsx && sy === this.gsy) return;
            this.gsx = sx; this.gsy = sy; this._applyXf();
        },
        setRotG: function (r) { if (this._xfOk && r === this.grot) return; this.grot = r; this._applyXf(); },
        pivot: function () {
            var p = vec(this.P.pivot_offset, [0, 0]), r = vec(this.P.pivot_offset_ratio, null);
            if (r) return [p[0] + r[0] * this.gw, p[1] + r[1] * this.gh];
            return p;
        },
        /** PANDOKU lag (16/11): có neo khác 0 (setPos / setSize mới cần rect cha). */
        _anyAnchor: function () {
            var P = this.P;
            return !!(num(P.anchor_left, 0) || num(P.anchor_top, 0) || num(P.anchor_right, 0) || num(P.anchor_bottom, 0));
        },
        _parentRect: function () {
            var p = this.gParent;
            if (this.isLayer) return [_vw, _vh];
            if (!p) return [_vw, _vh];
            if (p.isControl) return [p.gw, p.gh];
            // cha là Node2D: rect neo rỗng; cha là Node trơn (gốc instance kiểu Node) -> khung nhìn
            if (p.is2D) return [0, 0];
            return p.gParent ? p._parentRect() : [_vw, _vh];
        },
        _parentH: function () {
            var p = this.gParent;
            if (this.isLayer) return 0;
            if (!p) return this._hostH !== undefined ? this._hostH : _vh;     // gốc trang: cha là stage (cao khung nhìn)
            if (p.isControl) return p.gh;
            if (!p.is2D && !p.isControl) return p._parentH();   // Node trơn không có kích thước: đi tiếp lên
            return 0;
        },
        _setRect: function (x, y, w, h) {
            var resized = w !== this.gw || h !== this.gh;
            // PANDOKU lag: xếp cả cây gọi lại rect y cũ cho mọi Control -> rect + chiều cao cha như lần áp trước thì native đã
            // đúng (vị trí / cỡ native chỉ ghi ở đây và _applyXf; scale / xoay / pivot đổi tự gọi _applyXf)
            if (!resized && x === this.gx && y === this.gy && this._xfOk && !this.isLayer && this._xfH === this._parentH()) return;
            this.gx = x; this.gy = y; this.gw = w; this.gh = h;
            this.setContentSize(Math.max(0, w), Math.max(0, h));
            this._applyXf();
            if (resized) {
                this._sizeChanged();
                if (this.isContainer) this._sortQ = true;          // NOTIFICATION_RESIZED -> queue_sort
                for (var i = 0; i < this.gChildren.length; i++) {
                    var c = this.gChildren[i];
                    if (!c.lazy && !c.isControl) c._applyXf();     // con Node2D: cao cha đổi -> y cocos đổi
                }
                this.emit('resized');
            }
        },
        _applyXf: function () {
            this._xfOk = true;
            if (this.isLayer) {
                this.setAnchorPoint(0, 0);
                this.setPosition(0, 0);
                this.setContentSize(_vw, _vh);
                return;
            }
            var H = this._parentH();
            this._xfH = H;
            var ax, ay, px, py;
            if (this.isControl) {
                var pv = this.pivot();
                var w = this.gw, h = this.gh;
                ax = w > 0 ? pv[0] / w : 0; ay = h > 0 ? 1 - pv[1] / h : 1;
                px = this.gx + (w > 0 ? pv[0] : 0); py = H - (this.gy + (h > 0 ? pv[1] : 0));
            } else {
                ax = 0; ay = 0; px = this.gx; py = H - this.gy;
            }
            // PANDOKU lag (16/11): [ax, ay, x, y, sx, sy, xoay] đã xuống native — chỉ gọi setter có giá trị đổi
            var X = this._xc || (this._xc = [NaN, NaN, NaN, NaN, NaN, NaN, NaN]), rot = this.grot * 180 / PI;
            if (X[0] !== ax || X[1] !== ay) { this.setAnchorPoint(ax, ay); X[0] = ax; X[1] = ay; }
            if (X[2] !== px || X[3] !== py) { this.setPosition(px, py); X[2] = px; X[3] = py; }
            if (X[4] !== this.gsx) { this.setScaleX(this.gsx); X[4] = this.gsx; }
            if (X[5] !== this.gsy) { this.setScaleY(this.gsy); X[5] = this.gsy; }
            if (X[6] !== rot) { this.setRotation(rot); X[6] = rot; }
        },

        // ---------------- bố cục
        /** Cỡ tối thiểu kết hợp (custom_minimum_size, cỡ riêng của kiểu). */
        minSize: function () {
            var cm = vec(this.P.custom_minimum_size, [0, 0]);
            var m = this._ownMin();
            return [Math.max(cm[0], m[0]), Math.max(cm[1], m[1])];
        },
        _ownMin: function () {
            var t = this.gType, P = this.P, self = this;
            if (t === 'Label') return this._labelMin();
            if (t === 'RichTextLabel') return this._rtlMin();
            if (t === 'TextureRect') {
                var em = num(P.expand_mode, P.expand ? 1 : 0);
                if (em === 1) return [0, 0];
                var ts = texSize(this.res(P.texture));
                if (em === 2 || em === 3) return [ts[1] ? this.gh * ts[0] / ts[1] : 0, 0];
                if (em === 4 || em === 5) return [0, ts[0] ? this.gw * ts[1] / ts[0] : 0];
                return ts;
            }
            if (t === 'NinePatchRect') {
                return [num(P.patch_margin_left, 0) + num(P.patch_margin_right, 0),
                    num(P.patch_margin_top, 0) + num(P.patch_margin_bottom, 0)];
            }
            if (t === 'Panel') {
                var mp = styleMargins(this._style('panel'), this);
                return [mp[0] + mp[2], mp[1] + mp[3]];
            }
            if (t === 'Button' || t === 'TextureButton') return this._buttonMin();
            if (this.isContainer) return this._containerMin();
            return [0, 0];
        },
        _visibleKids: function () {
            var out = [];
            for (var i = 0; i < this.gChildren.length; i++) {
                var c = this.gChildren[i];
                if (!c.lazy && c.isControl && !c.isLayer && c.gvis && !c.P.top_level) out.push(c);
            }
            return out;
        },
        _containerMin: function () {
            var t = this.gType, kids = this._visibleKids(), i, m, w = 0, h = 0;
            if (t === 'HBoxContainer' || t === 'VBoxContainer' || t === 'BoxContainer') {
                var vert = t === 'VBoxContainer' || (t === 'BoxContainer' && this.P.vertical);
                var sep = num(this.P['theme_override_constants/separation'], TH.boxSep), n = 0;
                for (i = 0; i < kids.length; i++) {
                    m = kids[i].minSize();
                    if (vert) { h += m[1]; w = Math.max(w, m[0]); } else { w += m[0]; h = Math.max(h, m[1]); }
                    n++;
                }
                if (n > 1) { if (vert) h += sep * (n - 1); else w += sep * (n - 1); }
                return [w, h];
            }
            var mg = this._margins();
            if (t === 'GridContainer') {
                var cols = Math.max(1, num(this.P.columns, 1)), hs = num(this.P['theme_override_constants/h_separation'], TH.gridH),
                    vs = num(this.P['theme_override_constants/v_separation'], TH.gridV), cw = [], rh = [];
                for (i = 0; i < kids.length; i++) {
                    m = kids[i].minSize();
                    var c = i % cols, r = Math.floor(i / cols);
                    cw[c] = Math.max(cw[c] || 0, m[0]); rh[r] = Math.max(rh[r] || 0, m[1]);
                }
                cw.forEach(function (x) { w += x; }); rh.forEach(function (x) { h += x; });
                if (cw.length > 1) w += hs * (cw.length - 1);
                if (rh.length > 1) h += vs * (rh.length - 1);
                return [w, h];
            }
            if (t === 'ScrollContainer') {
                var sx = num(this.P.horizontal_scroll_mode, 1), sy = num(this.P.vertical_scroll_mode, 1);
                for (i = 0; i < kids.length; i++) {
                    m = kids[i].minSize();
                    if (sx === 0) w = Math.max(w, m[0]);
                    if (sy === 0) h = Math.max(h, m[1]);
                }
                return [w, h];
            }
            if (t === 'Container') return [0, 0];
            for (i = 0; i < kids.length; i++) { m = kids[i].minSize(); w = Math.max(w, m[0]); h = Math.max(h, m[1]); }
            return [w + mg[0] + mg[2], h + mg[1] + mg[3]];
        },
        _margins: function () {
            var t = this.gType, P = this.P;
            if (t === 'MarginContainer') {
                return [num(P['theme_override_constants/margin_left'], 0), num(P['theme_override_constants/margin_top'], 0),
                    num(P['theme_override_constants/margin_right'], 0), num(P['theme_override_constants/margin_bottom'], 0)];
            }
            if (t === 'PanelContainer') return styleMargins(this._style('panel'), this);
            return [0, 0, 0, 0];
        },
        /** Tính rect các con (đệ quy). Gọi trên gốc sau khi đặt rect gốc. */
        /**
         * Control::update_minimum_size: cỡ tối thiểu mới khác lần trước thì phát minimum_size_changed — container cha
         * xếp lại con + cỡ tối thiểu của nó đổi theo (đi tiếp lên); Control thường tính lại rect ở lần bố cục tới.
         * Godot chỉ xếp lại container khi có lý do (đổi cỡ, con thêm / bớt / ẩn hiện, min đổi): xếp lại đặt scale con
         * về 1 (fit_child_in_rect) nên không được xếp mỗi lần bố cục — tween scale của nút trong HBox sẽ mất.
         */
        _updMin: function () {
            // PANDOKU lag: Control thường dưới cha không phải container -> cỡ tối thiểu chỉ kẹp chính nó: xếp lại cây con
            var par = this.gParent;
            // PANDOKU lag: không phải container (không chờ xếp con) dưới cha container, cỡ tối thiểu y lần trước -> Godot không
            // phát minimum_size_changed, cha không xếp lại -> khỏi xếp cả cây (chữ số điểm đổi texture cùng cỡ)
            if (this.isControl && !this.isLayer && !this.isContainer && !this._clip && par && !par.lazy && par.isContainer &&
                this._lastMin) {
                var m0 = this.minSize();
                if (m0[0] === this._lastMin[0] && m0[1] === this._lastMin[1]) return;
            }
            // PANDOKU lag: con Control của container (không top_level) do cha xếp -> báo lên chuỗi container (dưới); gốc chuỗi
            // dưới cha thường -> xếp cục bộ theo anchor; còn lại (layer, clip, chưa gắn cây, Node2D) cả cây
            var inBox = this.isControl && !this.isLayer && par && !par.lazy && par.isContainer && !this.P.top_level;
            if (!inBox) {
                if (this.isControl && !this.isLayer && !this._clip && par && !par.lazy) relay(this, true);
                else if (this.isControl) _dirty = true;     // Node2D: không cỡ tối thiểu, không ai xếp theo -> chỉ vẽ lại
            }
            if (!this.isControl || this.isLayer) return;
            var m = this.minSize(), l = this._lastMin;
            if (l && l[0] === m[0] && l[1] === m[1]) {
                // cỡ tối thiểu y cũ: cha không xếp lại (Godot) -> rect giữ nguyên, chỉ cây con của node (container sắp lại con)
                if (inBox) { if (this._clip) _dirty = true; else relay(this, false); }
                return;
            }
            this._lastMin = m;
            if (inBox) { par._sortQ = true; par._updMin(); }
        },
        /**
         * Đổi chữ / phông / cỡ chữ: Godot chỉ xếp lại khi minimum_size_changed phát (cỡ tối thiểu khác lần trước); không
         * đổi thì chỉ vẽ lại node. Tính lại bố cục cả cây ở đây tốn ~60 ms trên máy yếu — đồng hồ đếm ngược ở sảnh đổi chữ
         * mỗi giây (rồi AutoFitLabel đặt lại cỡ chữ) làm khựng 2 lần / giây. Chưa có _lastMin thì đi đường đầy đủ.
         */
        _softMin: function () {
            var l = this._lastMin;
            if (this.isControl && !this.isLayer && l) {
                var m = this.minSize();
                if (l[0] === m[0] && l[1] === m[1]) { this.invalidateDraw(); return; }
            }
            // PANDOKU lag: _updMin chọn gốc xếp (cục bộ / cả cây)
            this._updMin();
        },
        layoutTree: function () {
            if (this.isContainer && this.gType !== 'Container' && this._sortQ) { this._sortQ = false; this._sortContainer(); }
            for (var i = 0; i < this.gChildren.length; i++) {
                var c = this.gChildren[i];
                if (c.lazy) continue;
                if (c.isLayer) { c._setRect(0, 0, _vw, _vh); c.layoutTree(); continue; }
                if (c.isControl && !(this.isContainer && this.gType !== 'Container' && !c.P.top_level)) c._anchorLayout();
                // PANDOKU: Node2D lồng trong Node2D không được áp transform (chỉ con trực tiếp của Control qua _setRect) ->
                // node đánh dấu apply_xf trong layout tự áp một lần (vd. PandaHead dưới CatIcon của cell.json)
                else if (!c.isControl && c.P.apply_xf && !c._xfOnce) { c._xfOnce = true; c._applyXf(); }
                c.layoutTree();
            }
            this._refreshDraw();
        },
        _anchorLayout: function () {
            var P = this.P, pr = this._parentRect();
            var l = num(P.anchor_left, 0) * pr[0] + num(P.offset_left, 0);
            var t = num(P.anchor_top, 0) * pr[1] + num(P.offset_top, 0);
            var r = num(P.anchor_right, 0) * pr[0] + num(P.offset_right, 0);
            var b = num(P.anchor_bottom, 0) * pr[1] + num(P.offset_bottom, 0);
            if (P.position && !('offset_left' in P) && !('offset_right' in P)) {
                // layout_mode position lưu position / size thay cho offset
                l = P.position[0]; t = P.position[1];
                var sz = vec(P.size, [r - l, b - t]);
                r = l + sz[0]; b = t + sz[1];
            }
            var m = this.minSize(), w = r - l, h = b - t;
            this._lastMin = m;
            if (w < m[0]) {
                var gh = num(P.grow_horizontal, 1);
                if (gh === 0) l = r - m[0]; else if (gh === 2) { l -= (m[0] - w) / 2; } w = m[0];
            }
            if (h < m[1]) {
                var gv = num(P.grow_vertical, 1);
                if (gv === 0) t = b - m[1]; else if (gv === 2) { t -= (m[1] - h) / 2; } h = m[1];
            }
            this._setRect(l, t, w, h);
        },
        /** fit_child_in_rect gốc: cờ cỡ FILL / SHRINK_* theo từng trục. */
        _fit: function (c, x, y, w, h) {
            var m = c.minSize(), fh = num(c.P.size_flags_horizontal, 1), fv = num(c.P.size_flags_vertical, 1);
            c._lastMin = m;
            var rx = x, ry = y, rw = w, rh = h;
            if (!(fh & 1)) {
                rw = m[0];
                if (fh & 4) rx += Math.floor((w - m[0]) / 2); else if (fh & 8) rx += w - m[0];
            }
            if (!(fv & 1)) {
                rh = m[1];
                if (fv & 4) ry += Math.floor((h - m[1]) / 2); else if (fv & 8) ry += h - m[1];
            }
            c.gsx = 1; c.gsy = 1; c.grot = 0;
            c._setRect(rx, ry, rw, rh);
        },
        _sortContainer: function () {
            var t = this.gType, kids = this._visibleKids(), W = this.gw, H = this.gh, i, self = this;
            if (t === 'HBoxContainer' || t === 'VBoxContainer' || t === 'BoxContainer') {
                var vert = t === 'VBoxContainer' || (t === 'BoxContainer' && this.P.vertical);
                var sep = num(this.P['theme_override_constants/separation'], TH.boxSep);
                var len = vert ? H : W, n = kids.length;
                if (!n) return;
                var info = kids.map(function (c) {
                    var m = c.minSize(), f = num(vert ? c.P.size_flags_vertical : c.P.size_flags_horizontal, 1);
                    return { c: c, min: vert ? m[1] : m[0], exp: !!(f & 2), ratio: num(c.P.size_flags_stretch_ratio, 1), size: 0 };
                });
                var avail = len - sep * (n - 1), minTot = 0, ratioTot = 0;
                info.forEach(function (o) { minTot += o.min; if (o.exp) ratioTot += o.ratio; o.size = o.min; });
                var stretchAvail = avail - minTot;
                if (stretchAvail > 0 && ratioTot > 0) {
                    // như BoxContainer::_resort: chia phần dư theo tỉ lệ; con nào nhận ít hơn min thì cố định ở min
                    var pool = avail;
                    info.forEach(function (o) { if (!o.exp) pool -= o.min; });
                    var ok = false;
                    while (!ok && ratioTot > 0) {
                        ok = true;
                        var err = 0;
                        for (i = 0; i < info.length; i++) {
                            var o = info[i];
                            if (!o.exp) continue;
                            var fp = pool * o.ratio / ratioTot;
                            err += fp - Math.floor(fp);
                            fp = Math.floor(fp);
                            if (err >= 1) { fp += 1; err -= 1; }
                            if (fp < o.min) {
                                o.exp = false; ratioTot -= o.ratio; pool -= o.min; o.size = o.min; ok = false; break;
                            }
                            o.size = fp;
                        }
                    }
                }
                var used = sep * (n - 1);
                info.forEach(function (o) { used += o.size; });
                var align = num(this.P.alignment, 0), pos = 0;
                var anyExp = info.some(function (o) { return o.exp; });
                if (!anyExp) {
                    if (align === 1) pos = Math.floor((len - used) / 2);
                    else if (align === 2) pos = len - used;
                }
                info.forEach(function (o) {
                    if (vert) self._fit(o.c, 0, pos, W, o.size); else self._fit(o.c, pos, 0, o.size, H);
                    pos += o.size + sep;
                });
                return;
            }
            if (t === 'CenterContainer') {
                kids.forEach(function (c) {
                    var m = c.minSize();
                    if (self.P.use_top_left) c._setRect(-Math.floor(m[0] / 2), -Math.floor(m[1] / 2), m[0], m[1]);
                    else c._setRect(Math.floor((W - m[0]) / 2), Math.floor((H - m[1]) / 2), m[0], m[1]);
                });
                return;
            }
            if (t === 'ScrollContainer') {
                var sx = num(this.P.horizontal_scroll_mode, 1), sy = num(this.P.vertical_scroll_mode, 1);
                kids.forEach(function (c) {
                    var m = c.minSize(), cw = W, ch = H;
                    if (sx !== 0) cw = Math.max(W, m[0]);
                    if (sy !== 0) ch = Math.max(H, m[1]);
                    var fh = num(c.P.size_flags_horizontal, 1), fv = num(c.P.size_flags_vertical, 1);
                    if (sx !== 0 && !(fh & 2)) cw = Math.max(m[0], cw === W ? m[0] : cw);
                    if (sy !== 0 && !(fv & 2)) ch = Math.max(m[1], ch === H ? m[1] : ch);
                    if (sx !== 0 && (fh & 1)) cw = Math.max(cw, W);
                    if (sy !== 0 && (fv & 1)) ch = Math.max(ch, H);
                    c._setRect(-(self._scroll ? self._scroll[0] : 0), -(self._scroll ? self._scroll[1] : 0), cw, ch);
                });
                return;
            }
            if (t === 'GridContainer') {
                var cols = Math.max(1, num(this.P.columns, 1)), hs = num(this.P['theme_override_constants/h_separation'], TH.gridH),
                    vs = num(this.P['theme_override_constants/v_separation'], TH.gridV), cw = [], rh = [];
                kids.forEach(function (c, k) {
                    var m = c.minSize(), cc2 = k % cols, r = Math.floor(k / cols);
                    cw[cc2] = Math.max(cw[cc2] || 0, m[0]); rh[r] = Math.max(rh[r] || 0, m[1]);
                });
                var x0 = [], y0 = [], x = 0, y = 0;
                for (i = 0; i < cw.length; i++) { x0.push(x); x += cw[i] + hs; }
                for (i = 0; i < rh.length; i++) { y0.push(y); y += rh[i] + vs; }
                kids.forEach(function (c, k) {
                    var cc2 = k % cols, r = Math.floor(k / cols);
                    self._fit(c, x0[cc2], y0[r], cw[cc2], rh[r]);
                });
                return;
            }
            if (t === 'AspectRatioContainer') {
                var ratio = num(this.P.ratio, 1), mode = num(this.P.stretch_mode, 2), ah = num(this.P.alignment_horizontal, 1),
                    av = num(this.P.alignment_vertical, 1);
                kids.forEach(function (c) {
                    var m = c.minSize(), cw = W, ch = H;
                    if (mode === 0) { cw = H * ratio; }                       // WIDTH_CONTROLS_HEIGHT -> theo cao
                    else if (mode === 1) { ch = W / ratio; }
                    else if (mode === 2) { if (W / H > ratio) cw = H * ratio; else ch = W / ratio; }   // FIT
                    else if (mode === 3) { if (W / H > ratio) ch = W / ratio; else cw = H * ratio; }   // COVER
                    cw = Math.max(cw, m[0]); ch = Math.max(ch, m[1]);
                    var ox = ah === 0 ? 0 : ah === 2 ? W - cw : (W - cw) / 2;
                    var oy = av === 0 ? 0 : av === 2 ? H - ch : (H - ch) / 2;
                    c._setRect(ox, oy, cw, ch);
                });
                return;
            }
            // MarginContainer / PanelContainer / SubViewportContainer: con phủ vùng trong lề
            var mg = this._margins();
            kids.forEach(function (c) { self._fit(c, mg[0], mg[1], W - mg[0] - mg[2], H - mg[1] - mg[3]); });
        },
        _sizeChanged: function () { this._drKey = null; },

        // ---------------- phần vẽ theo kiểu
        _style: function (name) {
            var loc = this._lst && this._lst['theme_override_styles/' + name];
            if (loc) return loc;
            var v = this.P['theme_override_styles/' + name];
            return v ? this.res(v) : null;
        },
        /** RichTextLabel / Label.get_content_height(): chiều cao nội dung theo bề ngang hiện tại. */
        get_content_height: function () {
            var rtl = this.gType === 'RichTextLabel', spec = rtl ? this._rtlSpec() : this._labelSpec();
            var h = MDText.layout(spec, Math.max(0, this.gw)).h;                      // bề ngang 0: xem _labelMin
            // RichTextLabel::get_content_height: line_separation >= 0 thì tính cả khoảng sau dòng cuối (âm thì không)
            if (rtl && spec.ls >= 0) h += spec.ls;
            return h;
        },
        _setDraw: function (n) {
            if (this._dr === n) return;
            if (this._dr) this._dr.removeFromParent();
            this._dr = n;
            if (n) {
                this.addChild(n, -100000);
                if (this._gzv !== undefined) setGZ(n, this._gzv);
                this._applySelfMod();
                // ShaderMaterial: MDShader gắn GLProgramState lên phần vẽ mới
                if (this.P.material && typeof MDShader !== 'undefined' && MDShader.applyTo) {
                    try { MDShader.applyTo(this); } catch (e) { cc.log('MDShader ' + this.gName + ': ' + e); }
                }
            }
        },
        /** Dựng / cập nhật phần vẽ theo cỡ hiện tại (lười: chỉ khi khoá đổi). */
        _refreshDraw: function () {
            var t = this.gType;
            var f = DRAW[t];
            if (!f) return;
            var k = this._drKey;
            f.call(this);
            if (this._cc && this._drKey !== k) this._ccSync();
        },
        /** Chỉ vẽ lại phần vẽ của node (khung sau), không tính lại bố cục cả cây. */
        invalidateDraw: function () {
            this._drKey = null;
            if (!this._inQ) { this._inQ = true; _drawQ.push(this); }
        },

        // ---------------- chữ
        _font: function (k) {
            var v = this.P[k || 'theme_override_fonts/font'];
            var r = v ? this.res(v) : null;
            return r && r.k === 'font' ? r : { w: 400 };
        },
        _labelSpec: function () {
            var P = this.P, ls = P.label_settings ? this.res(P.label_settings) : null;
            var f = ls && ls.font ? this.res(ls.font) || { w: 400 } : this._font();
            var fs = ls && ls.font_size !== undefined ? ls.font_size : num(P['theme_override_font_sizes/font_size'], TH.fontSize);
            var c = ls ? colorOf(ls.font_color, [1, 1, 1, 1]) : colorOf(P['theme_override_colors/font_color'], TH.labelColor);
            var olw = ls ? num(ls.outline_size, 0) : num(P['theme_override_constants/outline_size'], 0);
            var olc = ls ? colorOf(ls.outline_color, [1, 1, 1, 1]) : colorOf(P['theme_override_colors/font_outline_color'], TH.outlineColor);
            var shc = ls ? colorOf(ls.shadow_color, [0, 0, 0, 0]) : colorOf(P['theme_override_colors/font_shadow_color'], TH.shadowColor);
            var shx = ls ? vec(ls.shadow_offset, [1, 1])[0] : num(P['theme_override_constants/shadow_offset_x'], TH.shadowX);
            var shy = ls ? vec(ls.shadow_offset, [1, 1])[1] : num(P['theme_override_constants/shadow_offset_y'], TH.shadowY);
            var lsp = ls && ls.line_spacing !== undefined ? ls.line_spacing : num(P['theme_override_constants/line_spacing'], TH.lineSpacing);
            var text = this._txt();
            if (P.uppercase) text = String(text).toUpperCase();
            var seg = { t: String(text), w: f.w || 400, fs: fs, c: c, ol: olw > 0 ? olw / 2 : 0, olc: olc,
                sh: shc[3] > 0 ? { c: shc, x: shx, y: shy } : null, sg: f.sg || 0, ss: f.ss || 0 };
            var over = num(P.text_overrun_behavior, 0);
            return { segs: [seg], wrap: num(P.autowrap_mode, 0), ha: num(P.horizontal_alignment, 0),
                va: num(P.vertical_alignment, 0), ls: lsp, ell: over === 3 || over === 4, fsDefault: fs,
                maxLines: num(P.max_lines_visible, -1),
                ratio: P.visible_ratio !== undefined ? P.visible_ratio : undefined,
                visChars: num(P.visible_characters, -1) };
        },
        /**
         * Cỡ tối thiểu theo bề ngang hiện tại. Bề ngang 0 (node chưa qua lượt bố cục nào) thì không xuống dòng như
         * TextServer.shaped_text_get_line_breaks (chỉ ngắt mềm khi width > 0) — đo theo 1 px thì mỗi ký tự một dòng, nhãn
         * grow BOTH giãn cả nghìn px rồi setPos của animation ghi luôn cỡ đó vào offset (thanh khen trang đổi hạng).
         */
        _labelMin: function () {
            var spec = this._labelSpec();
            var L = MDText.layout(spec, spec.wrap ? Math.max(0, this.gw) : 0);
            var over = num(this.P.text_overrun_behavior, 0);
            var w = spec.wrap || this.P.clip_text || over ? 0 : Math.ceil(L.w);
            return [w, Math.ceil(L.h)];
        },
        setText: function (s) {
            s = s === null || s === undefined ? '' : String(s);
            if (this._text === s) return;
            this._text = s;
            this._drKey = null;
            this._softMin();
        },
        getText: function () { return this._text !== undefined ? this._text : (this.P.text || ''); },
        /** Chữ hiển thị: text qua tr() như Label / Button / RichTextLabel Godot (xl_text = atr(text)). */
        _txt: function () {
            var t = String(this.getText());
            return this._autoTr() && typeof MDData !== 'undefined' ? MDData.tr(t) : t;
        },
        /** auto_translate_mode: 0 thừa kế (gốc = luôn dịch), 1 luôn, 2 tắt. */
        _autoTr: function () {
            for (var n = this; n; n = n.gParent) {
                var m = n.P.auto_translate_mode;
                if (m === 2) return false;
                if (m === 1) return true;
            }
            return true;
        },
        _rtlSpec: function () {
            var P = this.P;
            var f = this._font('theme_override_fonts/normal_font'), fb = this.P['theme_override_fonts/bold_font'] ?
                this._font('theme_override_fonts/bold_font') : { w: 700 };
            var fs = num(P['theme_override_font_sizes/normal_font_size'], TH.fontSize);
            var fbs = num(P['theme_override_font_sizes/bold_font_size'], fs);
            var c = colorOf(P['theme_override_colors/default_color'], TH.rtlColor);
            var olw = num(P['theme_override_constants/outline_size'], 0);
            var olc = colorOf(P['theme_override_colors/font_outline_color'], TH.outlineColor);
            var shc = colorOf(P['theme_override_colors/font_shadow_color'], [0, 0, 0, 0]);
            var text = this._txt();
            var base = { w: f.w || 400, fs: fs, c: c, ol: olw > 0 ? olw / 2 : 0, olc: olc,
                sh: shc[3] > 0 ? { c: shc, x: num(P['theme_override_constants/shadow_offset_x'], 1),
                    y: num(P['theme_override_constants/shadow_offset_y'], 1) } : null };
            var res = P.bbcode_enabled ? parseBB(String(text), base, fb, fbs) : { segs: [clone(base, { t: String(text) })], center: false };
            var ha = num(P.horizontal_alignment, 0);
            if (res.center) ha = 1;
            if (res.right) ha = 2;
            return { segs: res.segs, wrap: num(P.autowrap_mode, 3), ha: ha, va: num(P.vertical_alignment, 0),
                ls: num(P['theme_override_constants/line_separation'], TH.rtlLineSep), fsDefault: fs,
                ratio: P.visible_ratio !== undefined ? P.visible_ratio : undefined,
                visChars: num(P.visible_characters, -1) };
        },
        _rtlMin: function () {
            if (!this.P.fit_content) return [0, 0];
            var spec = this._rtlSpec();
            var L = MDText.layout(spec, spec.wrap ? Math.max(0, this.gw) : 0);         // bề ngang 0: xem _labelMin
            return [spec.wrap ? 0 : Math.ceil(L.w), Math.ceil(L.h)];
        },
        _buttonMin: function () {
            var P = this.P;
            if (this.gType === 'TextureButton') {
                if (P.ignore_texture_size) return [0, 0];
                return texSize(this.res(P.texture_normal));
            }
            var sb = this._style('normal');
            var mg = P.flat ? [0, 0, 0, 0] : styleMargins(sb || { k: 'sbf', content_margin_left: 8, content_margin_top: 4,
                content_margin_right: 8, content_margin_bottom: 4 }, this);
            var w = mg[0] + mg[2], h = mg[1] + mg[3];
            var txt = this._txt();
            if (txt) {
                var f = this._font(), fs = num(P['theme_override_font_sizes/font_size'], TH.fontSize);
                w += MDText.width(String(txt), f.w, fs, f.sg, f.ss);
                h = Math.max(h, MDText.lineH(fs) + mg[1] + mg[3]);
            }
            var ic = this.res(P.icon);
            if (ic && !P.expand_icon) {
                var ts = texSize(ic);
                w += ts[0] + (txt ? num(P['theme_override_constants/h_separation'], 4) : 0);
                h = Math.max(h, ts[1] + mg[1] + mg[3]);
            }
            return [w, h];
        },

        // ---------------- thuộc tính theo tên (track animation / script port)
        /** AnimationPlayer của node này (dựng lười). */
        anim: function () {
            if (!this._player && typeof MDAnim !== 'undefined') this._player = new MDAnim.Player(this);
            return this._player;
        },
        /** Gọi "method" (track method / call_deferred của script gốc): hàm đăng ký ở node.methods hoặc trên node. */
        callG: function (m, args) {
            var o = this.sobj;
            if (o && typeof o[m] === 'function') return o[m].apply(o, args || []);
            var f = (this.methods && this.methods[m]) || (typeof this[m] === 'function' ? this[m] : null);
            if (f) return f.apply(this, args || []);
            this.emit('method:' + m, args);
            return undefined;
        },
        /**
         * Đặt thuộc tính kiểu Godot theo tên, kể cả thành phần ("modulate:a", "position:x"...). Giá trị theo dạng JSON
         * layout (Vector2 [x, y], Color {c}, tài nguyên {$}).
         */
        setProp: function (prop, v) {
            var parts = splitProp(prop), p = parts[0], sub = parts[1];
            var set = this.propSetters && this.propSetters[p];
            if (set) { set.call(this, v, sub); return; }
            var c;
            switch (p) {
                case 'position':
                    if (sub === 'x') this.setPos(v, this.gy); else if (sub === 'y') this.setPos(this.gx, v); else this.setPos(v[0], v[1]);
                    return;
                case 'scale':
                    if (sub === 'x') this.setScaleG(v, this.gsy); else if (sub === 'y') this.setScaleG(this.gsx, v); else this.setScaleG(v[0], v[1]);
                    return;
                case 'rotation': this.setRotG(v); return;
                case 'rotation_degrees': this.setRotG(v * PI / 180); return;
                case 'modulate':
                case 'self_modulate':
                    c = (p === 'modulate' ? this.gmod : this.gsmod).slice();
                    if (sub) c['rgba'.indexOf(sub)] = v; else c = v.c || v;
                    if (p === 'modulate') this.setModulate(c); else this.setSelfModulate(c);
                    return;
                case 'visible': this.setVisibleG(v); return;
                case 'size':
                    if (sub === 'x') this.setSize(v, this.gh); else if (sub === 'y') this.setSize(this.gw, v); else this.setSize(v[0], v[1]);
                    return;
                case 'pivot_offset': case 'pivot_offset_ratio':
                    if (sub) { var pv = (this.P[p] || [0, 0]).slice(); pv[sub === 'x' ? 0 : 1] = v; this.P[p] = pv; } else this.P[p] = v;
                    this._applyXf();
                    return;
                case 'mouse_filter':                       // hit-test đọc this.mouse (đặt lúc dựng :509-510)
                    this.P.mouse_filter = v;
                    this.mouse = this.isControl ? num(v, 0) : 2;
                    return;
                case 'z_index': this.setZ(v); return;
                case 'clip_contents':
                    this.P.clip_contents = !!v;
                    if (this.isControl && !this.isLayer) this._setClip(!!v);
                    return;
                case 'clip_children':
                    this.P.clip_children = num(v, 0);
                    this._setClipChildren(v);
                    return;
                case 'text': this.setText(v); return;
                case 'emitting': if (this.particles) this.particles.setEmitting(v); this.P.emitting = v; return;
            }
            if (sub && /^theme_override_styles\//.test(p) && (isRes(this.P[p]) || (this._lst && this._lst[p]))) {
                // StyleBox của node (resource_local_to_scene: mỗi instance một bản) — track "...:bg_color" chỉ đổi node này
                var lst = this._lst || (this._lst = {});
                var cp = {}, base = lst[p] || this.res(this.P[p]) || {};
                for (var bk in base) if (base.hasOwnProperty(bk)) cp[bk] = base[bk];
                cp[sub] = v;
                lst[p] = cp;
                this._updMin();
                this.invalidateDraw();
                return;
            }
            if (!sub && this._lst && this._lst[p]) delete this._lst[p];
            if (sub) {
                var cur = this.P[p];
                if (cur && cur.c) { cur = { c: cur.c.slice() }; cur.c['rgba'.indexOf(sub)] = v; }
                else if (cur && cur.length === 2) { cur = cur.slice(); cur[sub === 'x' ? 0 : 1] = v; }
                else if (!cur && p === 'custom_minimum_size') { cur = [0, 0]; cur[sub === 'x' ? 0 : 1] = v; }   // mặc định Vector2(0, 0)
                else return;
                v = cur;
            }
            // PANDOKU lag: offset / anchor đặt lại y giá trị cũ -> không xếp lại cả cây; Vector2 mảng mới cùng giá trị cũng vậy
            var cur0 = this.P[p];
            var unchanged = cur0 === v || (Array.isArray(cur0) && Array.isArray(v) && cur0.length === 2 && v.length === 2 &&
                cur0[0] === v[0] && cur0[1] === v[1]);
            this.P[p] = v;
            if (p === 'show_behind_parent' && this.gParent && !this.gParent.lazy) this.gParent._reorder();
            if (!unchanged && /^(offset_|anchor_)/.test(p)) {
                // PANDOKU lag: Control dưới cha Control thường (không container) -> chỉ rect của nó đổi: xếp lại cây con
                // (như setSize); còn lại cả cây
                // PANDOKU lag (06/11): node có clip cũng vậy (mở bảng thắng dời 4 tia sáng clip -> cả cây 2961 node, 'xep' 91 ms)
                var par = this.gParent;
                if (!this.isControl || this.isLayer || !par || par.lazy || !par.isControl || par.isContainer ||
                    this.P.top_level) _dirty = true;
                else relay(this, true);
            }
            // cỡ tối thiểu có thể đổi -> báo lên (container cha xếp lại); cờ cỡ / hằng theme -> xếp lại.
            // custom_minimum_size: _updMin tự chọn xếp cây con (cha thường) hay cả cây; không đổi thì thôi
            if (/^(theme_override_fonts|theme_override_font_sizes)/.test(p)) this._softMin();
            else if (p === 'custom_minimum_size' && unchanged) { /* PANDOKU lag: y giá trị cũ */ }
            else if (/^(custom_minimum_size|texture|expand_mode|icon|autowrap_mode|label_settings|theme_override_styles)/.test(p)) this._updMin();
            // PANDOKU lag: cờ cỡ chỉ container cha đọc (cha thường bỏ qua như Godot) -> cha sắp lại cục bộ; hằng theme (khoảng
            // cách container, line_spacing / outline nhãn) -> _updMin chọn gốc xếp
            if (!unchanged && /^size_flags/.test(p) && this.gParent && !this.gParent.lazy && this.gParent.isContainer) {
                this.gParent._sortQ = true;
                relayUp(this.gParent);
            }
            if (!unchanged && /^theme_override_constants/.test(p)) {
                if (this.isContainer) this._sortQ = true;
                this._updMin();
            }
            this.invalidateDraw();
            if (this.onProp) this.onProp(p, v);
        },

        /** Đọc thuộc tính kiểu Godot theo tên (dạng giá trị như setProp: Vector2 [x, y], Color {c}). */
        getProp: function (prop) {
            var parts = splitProp(prop), p = parts[0], sub = parts[1], v;
            switch (p) {
                case 'position': v = [this.gx, this.gy]; break;
                case 'scale': v = [this.gsx, this.gsy]; break;
                case 'rotation': v = this.grot; break;
                case 'rotation_degrees': v = this.grot * 180 / PI; break;
                case 'modulate': v = { c: this.gmod.slice() }; break;
                case 'self_modulate': v = { c: this.gsmod.slice() }; break;
                case 'size': v = [this.gw, this.gh]; break;
                case 'visible': v = this.gvis; break;
                case 'z_index': v = this.gz; break;
                case 'text': v = this.getText(); break;
                default: v = this.P[p];
            }
            // "theme_override_styles/panel:bg_color": trường của StyleBox (bản riêng của node nếu đã đổi)
            if (sub !== undefined && /^theme_override_styles\//.test(p)) {
                var sb = this._style(p.substring(22));
                return sb ? sb[sub] : undefined;
            }
            if (sub !== undefined && v !== undefined && v !== null) {
                if (v.c) return v.c['rgba'.indexOf(sub)];
                if (v.length === 2) return v[sub === 'x' ? 0 : 1];
            }
            return v;
        },
        /** set_process(on) + hàm _process(dt) riêng của node (MDLayout.process(dt) gọi mỗi khung). */
        setProcess: function (fn) {
            var i = _procs.indexOf(this);
            this._procFn = fn || null;
            if (fn && i < 0) _procs.push(this);
            else if (!fn && i >= 0) _procs.splice(i, 1);
        },
        /** Huỷ node (queue_free): gỡ khỏi cây Godot + cocos, đánh dấu chết cho tween / process. */
        free: function () {
            (function mark(n) {
                n._gdead = true;
                var k = _procs.indexOf(n);
                if (k >= 0) _procs.splice(k, 1);
                for (var i = 0; i < n.gChildren.length; i++) if (!n.gChildren[i].lazy) mark(n.gChildren[i]);
            })(this);
            if (this.gParent) this.gParent.gRemove(this, true);
            else if (this._mdOrphan) {                             // remove_child rồi mới queue_free
                this._mdOrphan = false;
                this._mdReleased = true;
                this.cleanup();
                this.release();
            } else if (this.getParent()) this.removeFromParent();
            // CanvasLayer trong cây: nằm ở host lớp, gỡ riêng. Chính node này là CanvasLayer (Toast) thì đã gỡ ở trên —
            // JSB: host nhả là native huỷ ngay, gọi lại removeFromParent ném "Invalid Native Object" (trước đây ném giữa
            // vòng: layer chết kẹt lại trong _allLayers, mọi free() sau cũng ném ở đó)
            for (var j = _allLayers.length - 1; j >= 0; j--) {
                var Lj = _allLayers[j];
                if (!Lj._gdead) continue;
                _allLayers.splice(j, 1);
                if (Lj !== this && !Lj._mdReleased && nativeOk(Lj) && Lj.getParent()) Lj.removeFromParent();
            }
        },

        // ---------------- chạm (gui input)
        /** Điểm (toạ độ thế giới cocos) có nằm trong rect của Control (tính cả xoay / scale)? */
        hit: function (wp) {
            if (!this.isControl || this.isLayer) return false;
            var lp = this.convertToNodeSpace(wp);
            return lp.x >= 0 && lp.y >= 0 && lp.x <= this.gw && lp.y <= this.gh;
        }
    });

    function clone(a, b) {
        var o = {}, k;
        for (k in a) if (a.hasOwnProperty(k)) o[k] = a[k];
        for (k in b) if (b.hasOwnProperty(k)) o[k] = b[k];
        return o;
    }

    /**
     * BBCode tối thiểu của RichTextLabel (thẻ gốc dùng trong game): [b] [i] [color=#rrggbb(aa) / tên] [font_size=N]
     * [outline_size=N] [outline_color=..] [center] [right] [u] [s] [wave] (bỏ hiệu ứng) [font=...] (bỏ),
     * [img=WxH]path[/img] / [img=W] / [img width=W height=H] -> đoạn ảnh {img, iw, ih} (MDText vẽ, căn giữa dòng).
     */
    var NAMED = { white: [1, 1, 1, 1], black: [0, 0, 0, 1], red: [1, 0, 0, 1], green: [0, 1, 0, 1], blue: [0, 0, 1, 1],
        yellow: [1, 1, 0, 1], gray: [0.75, 0.75, 0.75, 1], orange: [1, 0.65, 0, 1] };
    function parseColor(s) {
        s = String(s).replace(/^"|"$/g, '');
        if (NAMED[s]) return NAMED[s];
        if (s.charAt(0) === '#') s = s.substring(1);
        if (/^[0-9a-f]{6}([0-9a-f]{2})?$/i.test(s)) {
            return [parseInt(s.substr(0, 2), 16) / 255, parseInt(s.substr(2, 2), 16) / 255, parseInt(s.substr(4, 2), 16) / 255,
                s.length === 8 ? parseInt(s.substr(6, 2), 16) / 255 : 1];
        }
        return null;
    }
    function parseBB(text, base, fb, fbs) {
        var stack = [base], segs = [], center = false, right = false, re = /\[(\/?)([a-z_]+)(?:=([^\]]*))?[^\]]*\]/gi, last = 0, m;
        function top() { return stack[stack.length - 1]; }
        function emit(t) { if (t) segs.push(clone(top(), { t: t })); }
        while ((m = re.exec(text)) !== null) {
            emit(text.substring(last, m.index));
            last = re.lastIndex;
            var close = !!m[1], tag = m[2].toLowerCase(), arg = m[3];
            if (tag === 'img') {
                if (close) continue;                    // [/img]: thẻ ảnh không đẩy kiểu chữ nên không pop
                // rich_text_label.cpp _process_bbcode: đường dẫn = chữ tới '[' kế tiếp; add_image(width, height)
                var end = text.indexOf('[', last);
                if (end < 0) end = text.length;
                var im = bbImage(text.substring(last, end), arg, m[0]);
                if (im) segs.push(clone(top(), im));
                last = re.lastIndex = end;
                continue;
            }
            if (tag === 'center') { if (!close) center = true; continue; }
            if (tag === 'right') { if (!close) right = true; continue; }
            if (close) { if (stack.length > 1) stack.pop(); continue; }
            var s = clone(top(), {});
            if (tag === 'b') { s.w = fb.w || 700; if (fbs) s.fs = Math.max(s.fs, s.fs); }
            else if (tag === 'color') { var c = parseColor(arg); if (c) s.c = c; }
            else if (tag === 'font_size') { s.fs = parseFloat(arg) || s.fs; }
            else if (tag === 'outline_size') { var ow = parseFloat(arg) || 0; s.ol = ow > 0 ? ow / 2 : 0; }
            else if (tag === 'outline_color') { var oc = parseColor(arg); if (oc) s.olc = oc; }
            stack.push(s);
        }
        emit(text.substring(last));
        return { segs: segs, center: center, right: right };
    }
    /**
     * Đoạn ảnh của [img]: cỡ theo RichTextLabel.add_image — có rộng mà thiếu cao thì cao theo tỉ lệ ảnh (và ngược lại),
     * thiếu cả hai thì cỡ ảnh. t = U+FFFC (TextServer giữ chỗ object bằng ký tự này; visible_characters đếm 1).
     * Ảnh không có file: Godot bỏ cả thẻ (texture không hợp lệ) -> null.
     */
    function bbImage(src, arg, whole) {
        var path = String(src).replace(/^\s+|\s+$/g, '').replace(/^res:\/\//, '');
        var sz = typeof MDArt !== 'undefined' ? MDArt.size(path) : null;
        if (!path || !sz) return null;
        var w = 0, h = 0, mw = /\swidth=(\d+)/i.exec(whole), mh = /\sheight=(\d+)/i.exec(whole);
        if (mw) w = +mw[1];
        if (mh) h = +mh[1];
        if (arg && /^\d+(x\d+)?$/i.test(arg)) {                         // kiểu cũ [img=WxH] / [img=W]
            var p = arg.toLowerCase().split('x');
            w = +p[0];
            if (p.length > 1) h = +p[1];
        }
        if (w > 0 && !(h > 0)) h = sz[1] * w / (sz[0] || 1);
        else if (h > 0 && !(w > 0)) w = sz[0] * h / (sz[1] || 1);
        else if (!(w > 0) && !(h > 0)) { w = sz[0]; h = sz[1]; }
        return { t: '￼', img: path, iw: w, ih: h };
    }

    // ------------------------------------------------------------------ vẽ từng kiểu
    var DRAW = {
        ColorRect: function () {
            var key = this.gw + 'x' + this.gh;
            if (this._drKey === key) return;
            this._drKey = key;
            var c = colorOf(this.P.color, [1, 1, 1, 1]);
            var l = this._dr;
            if (!l) {
                l = new cc.LayerColor(cc.color(255, 255, 255, 255), this.gw, this.gh);
                l.setCascadeOpacityEnabled(true);
                l._selfTint = function (sm) {
                    var cc0 = l._base || [1, 1, 1, 1];
                    l.setColor(cc4([cc0[0] * sm[0], cc0[1] * sm[1], cc0[2] * sm[2], 1]));
                    l.setOpacity(op([0, 0, 0, cc0[3] * sm[3]]));
                };
                this._setDraw(l);
            }
            l._base = c;
            l.setContentSize(this.gw, this.gh);
            this._applySelfMod();
        },
        TextureRect: function () {
            var P = this.P, t = this.res(P.texture);
            var key = this.gw + 'x' + this.gh + ':' + (t ? (t.path + (t.region ? t.region.r.join(',') : '')) : '') + ':' +
                num(P.stretch_mode, 0) + (P.flip_h ? 'h' : '') + (P.flip_v ? 'v' : '');
            if (this._drKey === key) return;
            this._drKey = key;
            if (!t) { this._setDraw(null); return; }
            var fr = texFrame(t, this);
            if (!fr) { this._setDraw(null); return; }
            var s = this._dr instanceof cc.Sprite ? this._dr : null;
            if (!s) { s = new cc.Sprite(fr); this._setDraw(s); } else s.setSpriteFrame(fr);
            if (this._blend) s.setBlendFunc(this._blend[0], this._blend[1]);
            var ts = texSize(t), mode = num(P.stretch_mode, 0), W = this.gw, H = this.gh;
            var tw = ts[0] || 1, th = ts[1] || 1, sx = 1, sy = 1, x = 0, y = 0;     // x, y: góc trên trái (Godot)
            if (mode === 0 || mode === 1) { sx = W / tw; sy = H / th; }               // SCALE (TILE: kéo — hiếm)
            else if (mode === 2) { sx = 1; sy = 1; }                                  // KEEP
            else if (mode === 3) { x = (W - tw) / 2; y = (H - th) / 2; }             // KEEP_CENTERED
            else if (mode === 4 || mode === 5 || mode === 6) {                        // KEEP_ASPECT(_CENTERED / _COVERED)
                var k = mode === 6 ? Math.max(W / tw, H / th) : Math.min(W / tw, H / th);
                sx = sy = k;
                if (mode !== 4) { x = (W - tw * k) / 2; y = (H - th * k) / 2; }
                if (mode === 6) {
                    // COVERED: cắt phần tràn bằng vùng ảnh (giữ giữa)
                    var vw = W / k, vh = H / k;
                    var R = fr.getRect();
                    var sub = new cc.SpriteFrame(fr.getTexture(), cc.rect(R.x + (tw - vw) / 2, R.y + (th - vh) / 2, vw, vh));
                    s.setSpriteFrame(sub);
                    x = 0; y = 0; tw = vw; th = vh;
                }
            }
            s.setAnchorPoint(0.5, 0.5);
            s.setScaleX(sx * (P.flip_h ? -1 : 1));
            s.setScaleY(sy * (P.flip_v ? -1 : 1));
            s.setPosition(x + tw * sx / 2, H - (y + th * sy / 2));
            this._applySelfMod();
        },
        NinePatchRect: function () {
            var P = this.P, t = this.res(P.texture);
            var reg = P.region_rect && P.region_rect.r;
            var key = this.gw + 'x' + this.gh + ':' + (t ? t.path : '') + (reg ? reg.join(',') : '');
            if (this._drKey === key) return;
            this._drKey = key;
            if (!t) { this._setDraw(null); return; }
            // PANDOKU lag (16/11): cùng ảnh / vùng / blend như lần dựng trước, chỉ cỡ đổi (animation size: nét X co giãn mỗi
            // khung) -> mảnh có sẵn, chỉ đặt lại cỡ. Nhánh đầy đủ bên dưới lúc đó chỉ lặp lại y khung / blend / vị trí / màu cũ.
            var s0 = this._dr instanceof Slice9 ? this._dr : null, nk = this._npK;
            if (s0 && s0._f && nk && nk[0] === t && nk[1] === reg && nk[2] === this._blend) {
                s0._gz = this._gzv;
                s0.resize(this.gw, this.gh);
                return;
            }
            var fr = reg && (reg[2] > 0 && reg[3] > 0) ? (t.k === 'atex' && t.region ? MDArt.region(t.path,
                t.region.r[0] + reg[0], t.region.r[1] + reg[1], reg[2], reg[3]) : MDArt.region(t.path, reg[0], reg[1], reg[2], reg[3]))
                : texFrame(t, this);
            var s9 = this._dr instanceof Slice9 ? this._dr : null;
            if (!s9) {
                s9 = new Slice9(fr, num(P.patch_margin_left, 0), num(P.patch_margin_top, 0), num(P.patch_margin_right, 0),
                    num(P.patch_margin_bottom, 0), P.draw_center !== false);
                this._setDraw(s9);
            } else s9.setFrame(fr);
            if (this._blend) s9.setBlend(this._blend[0], this._blend[1]);
            s9._gz = this._gzv;
            s9.resize(this.gw, this.gh);
            s9.setPosition(0, 0);
            this._applySelfMod();
            this._npK = [t, reg, this._blend];
        },
        Panel: function () { drawStyle.call(this, 'panel'); },
        PanelContainer: function () { drawStyle.call(this, 'panel'); },
        Label: function () {
            var spec = this._labelSpec();
            var key = this.gw + 'x' + this.gh + ':' + JSON.stringify(spec);
            if (this._drKey === key) return;
            this._drKey = key;
            // PANDOKU lag: chỉ đổi chữ -> nhãn cũ setString (MDText.reblock); có ShaderMaterial thì dựng lại như cũ
            if (this._dr && !this.P.material && MDText.reblock(this._dr, spec, this.gw, this.gh)) return;
            var b = MDText.block(spec, this.gw, this.gh);
            this._setDraw(b);
        },
        RichTextLabel: function () {
            var spec = this._rtlSpec();
            var key = this.gw + 'x' + this.gh + ':' + JSON.stringify(spec);
            if (this._drKey === key) return;
            this._drKey = key;
            if (this._dr && !this.P.material && MDText.reblock(this._dr, spec, this.gw, this.gh)) return;
            var b = MDText.block(spec, this.gw, this.gh);
            this._setDraw(b);
        },
        Button: function () {
            var P = this.P;
            var st = this._pressed ? 'pressed' : (P.disabled ? 'disabled' : 'normal');
            var txt = this._txt();
            var key = this.gw + 'x' + this.gh + ':' + st + ':' + txt + (P.flat ? 'f' : '');
            if (this._drKey === key) return;
            this._drKey = key;
            var root = new cc.Node();
            root.setCascadeOpacityEnabled(true);
            root.setCascadeColorEnabled(true);
            if (!P.flat) {
                var sb = this._style(st) || this._style('normal');
                if (sb) {
                    var sn = styleNode(sb, this);
                    if (sn) { styleResize(sn, this.gw, this.gh); root.addChild(sn); }
                }
            }
            var ic = this.res(P.icon);
            if (ic) {
                var fr = texFrame(ic, this);
                if (fr) {
                    var s = new cc.Sprite(fr), ts = texSize(ic);
                    if (P.expand_icon) { s.setScaleX(this.gw / (ts[0] || 1)); s.setScaleY(this.gh / (ts[1] || 1)); }
                    s.setPosition(this.gw / 2, this.gh / 2);
                    root.addChild(s);
                }
            }
            if (txt) {
                var f = this._font(), fs = num(P['theme_override_font_sizes/font_size'], TH.fontSize);
                var c = colorOf(P['theme_override_colors/font_color'], TH.buttonColor);
                var spec = { segs: [{ t: String(txt), w: f.w || 400, fs: fs, c: c, sg: f.sg, ss: f.ss }], ha: num(P.alignment, 1),
                    va: 1, ls: 0, fsDefault: fs };
                root.addChild(MDText.block(spec, this.gw, this.gh));
            }
            this._setDraw(root);
        },
        TextureButton: function () {
            var P = this.P;
            var t = this.res(this._pressed && P.texture_pressed ? P.texture_pressed : (P.disabled && P.texture_disabled ?
                P.texture_disabled : P.texture_normal));
            var key = this.gw + 'x' + this.gh + ':' + (t ? t.path : '');
            if (this._drKey === key) return;
            this._drKey = key;
            if (!t) { this._setDraw(null); return; }
            var s = new cc.Sprite(texFrame(t, this)), ts = texSize(t);
            if (P.ignore_texture_size) { s.setScaleX(this.gw / (ts[0] || 1)); s.setScaleY(this.gh / (ts[1] || 1)); }
            s.setPosition(this.gw / 2, this.gh / 2);
            this._setDraw(s);
        },
        /** CPUParticles2D: bộ phát MDParticle (container của nó là phần vẽ); đổi thuộc tính thì đọc lại node.P. */
        CPUParticles2D: function () {
            if (typeof MDParticle === 'undefined') return;
            if (!this.particles) { MDParticle.attach(this); this._drKey = 'p'; return; }
            if (this._drKey !== 'p') { this._drKey = 'p'; this.particles.refresh(); }
        },
        /** GPUParticles2D: cùng emitter, thuộc tính đổi theo convert_from_particles (MDParticle.gpuProps). */
        GPUParticles2D: function () { DRAW.CPUParticles2D.call(this); },
        /** SpineSprite (spine-godot): View MDSpine làm phần vẽ; API gốc gắn lúc dựng node (MDSpine.bindNode). */
        SpineSprite: function () {
            if (this._drKey === 'sp') return;
            this._drKey = 'sp';
            var v = this.spineView ? this.spineView() : null;
            if (v && this._dr !== v) this._setDraw(v);
        },
        Sprite2D: function () {
            var P = this.P, t = this.res(P.texture);
            var hf = num(P.hframes, 1), vf = num(P.vframes, 1), fr0 = num(P.frame, 0);
            var reg = P.region_enabled && P.region_rect && P.region_rect.r;
            var key = (t ? t.path : '') + ':' + fr0 + ':' + (reg ? reg.join(',') : '') + (P.flip_h ? 'h' : '') + (P.flip_v ? 'v' : '') +
                JSON.stringify(P.offset || 0) + (P.centered === false ? 'nc' : '');
            if (this._drKey === key) return;
            this._drKey = key;
            if (!t) { this._setDraw(null); return; }
            var fr = texFrame(t, this), ts = texSize(t);
            var fw = ts[0], fh = ts[1];
            if (reg) { fr = MDArt.region(t.path, reg[0], reg[1], reg[2], reg[3]); fw = reg[2]; fh = reg[3]; }
            else if (hf > 1 || vf > 1) {
                fw = ts[0] / hf; fh = ts[1] / vf;
                var fx = (fr0 % hf) * fw, fy = Math.floor(fr0 / hf) * fh;
                fr = MDArt.region(t.path, fx, fy, fw, fh);
            }
            if (!fr) { this._setDraw(null); return; }
            var s = this._dr instanceof cc.Sprite ? this._dr : null;
            if (!s) { s = new cc.Sprite(fr); this._setDraw(s); } else s.setSpriteFrame(fr);
            if (this._blend) s.setBlendFunc(this._blend[0], this._blend[1]);
            var off = vec(P.offset, [0, 0]), cen = P.centered !== false;
            // tâm sprite (Godot y xuống): centered -> offset; không -> offset + nửa cỡ
            var cx = off[0] + (cen ? 0 : fw / 2), cy = off[1] + (cen ? 0 : fh / 2);
            s.setAnchorPoint(0.5, 0.5);
            s.setPosition(cx, -cy);
            s.setScaleX(P.flip_h ? -1 : 1);
            s.setScaleY(P.flip_v ? -1 : 1);
            this._applySelfMod();
        },
        Line2D: function () {
            var P = this.P, pts = P.points || [];
            var key = JSON.stringify(pts) + num(P.width, 10);
            if (this._drKey === key) return;
            this._drKey = key;
            if (pts.length < 2) { this._setDraw(null); return; }
            var d = new cc.DrawNode(), w = num(P.width, 10), c = colorOf(P.default_color, [1, 1, 1, 1]);
            for (var i = 1; i < pts.length; i++) {
                d.drawSegment(cc.p(pts[i - 1][0], -pts[i - 1][1]), cc.p(pts[i][0], -pts[i][1]), w / 2, cc4(c));
            }
            this._setDraw(d);
            this._applySelfMod();
        }
    };
    function drawStyle(name) {
        var sb = this._style(name);
        if (!sb && this.gType === 'Panel') sb = { k: 'sbf', bg_color: { c: TH.panelBg }, corner_radius_top_left: 3,
            corner_radius_top_right: 3, corner_radius_bottom_right: 3, corner_radius_bottom_left: 3 };
        var key = this.gw + 'x' + this.gh + ':' + (sb ? JSON.stringify(sb) : '');
        if (this._drKey === key) return;
        this._drKey = key;
        if (!sb) { this._setDraw(null); return; }
        var n = this._dr && this._dr._sb === sb ? this._dr : styleNode(sb, this);
        if (!n) { this._setDraw(null); return; }
        n._sb = sb;
        styleResize(n, this.gw, this.gh);
        this._setDraw(n);
        if (this._gzv !== undefined) setGZ(n, this._gzv);
    }

    // ------------------------------------------------------------------ API
    /**
     * Dựng scene theo tên file layout (không đuôi), vd 'game_page'. Trả node gốc (MDLayout.Node) đã tính bố cục theo
     * rect (0, 0, w, h) — mặc định cả khung nhìn.
     */
    function build(name, w, h) {
        var d = loadScene(name);
        if (!d) return null;
        var root = new Node(d.root, d, null);
        root.sceneName = name;
        if (root.isControl) root._setRect(0, 0, w === undefined ? _vw : w, h === undefined ? _vh : h);
        root.applyZ();
        root.layoutTree();
        root.applyZ();
        runReady(root);
        return root;
    }
    /** Instance một scene làm con của node cha (như instantiate + add_child). */
    function instance(name, parent) {
        var d = loadScene(name);
        if (!d) return null;
        var n = new Node(d.root, d, null);
        n.sceneName = name;
        if (parent) parent.gAdd(n);
        n.applyZ();
        if (parent) {
            if (parent.isContainer && parent.gType !== 'Container') parent._sortContainer();
            else if (n.isControl && !n.isLayer) n._anchorLayout();
            n.layoutTree();
        }
        runReady(n);
        // PANDOKU lag: gAdd ở trên đã chọn xếp cục bộ hay cả cây; cây con vừa xếp + applyZ ở đây
        if (!parent) _dirty = true;
        return n;
    }
    /** Mỗi khung: có thay đổi bố cục thì tính lại cả cây từ gốc; rồi tập mốc clip_contents của node đã báo. */
    function flush(root) {
        if (_drawQ.length) {
            var q = _drawQ;
            _drawQ = [];
            for (var i = 0; i < q.length; i++) {
                q[i]._inQ = false;
                // node đã free() sau khi xếp hàng (level_encourage tự huỷ ở animation_finished): JSB đã nhả phần vẽ
                if (q[i]._gdead || (cc.sys && cc.sys.isObjectValid && !cc.sys.isObjectValid(q[i]))) continue;
                try { q[i]._refreshDraw(); } catch (e) { cc.log('MDLayout.draw ' + q[i].gName + ': ' + e); }
            }
        }
        if (_relayQ.length) {
            var rq = _relayQ;
            _relayQ = [];
            for (var j = 0; j < rq.length; j++) {
                var rn = rq[j];
                rn._inRelayQ = false;
                var ra = rn._relayA;
                rn._relayA = false;
                if (_dirty || !rn.gParent || rn._gdead || (cc.sys && cc.sys.isObjectValid && !cc.sys.isObjectValid(rn))) continue;
                try {
                    if (ra && rn.isControl) rn._anchorLayout();
                    rn.layoutTree();
                } catch (e) { cc.log('MDLayout.relayout ' + rn.gName + ': ' + e); }
            }
        }
        if (_dirty && root) {
            _dirty = false;
            root.layoutTree();
            root.applyZ();
        }
        clipFlush();
        ccFlush();
    }

    return {
        Node: Node, Slice9: Slice9, TH: TH,
        build: build, instance: instance, flush: flush, loadScene: loadScene,
        /** Khung nhìn Godot (px canvas) + scale của stage (px màn / px Godot). */
        setView: function (w, h, s) { _vw = w; _vh = h; if (s) _stageS = s; _dirty = true; },
        stageScale: function () { return _stageS; },
        /** global_position: gốc toạ độ Godot của node (Control: góc trên trái; Node2D: gốc) trên canvas (y xuống). */
        globalPos: function (n) {
            if (n.lazy) n = n.need();
            var w = n.convertToWorldSpace(cc.p(0, n.isControl && !n.isLayer ? n.gh : 0));
            return [w.x / _stageS, _vh - w.y / _stageS];
        },
        /** Đặt global_position (đổi về toạ độ trong cha rồi position). */
        setGlobalPos: function (n, g) {
            if (n.lazy) n = n.need();
            var par = n.gParent, wp = cc.p(g[0] * _stageS, (_vh - g[1]) * _stageS);
            if (!par || par.isLayer) { n.setPos(g[0], g[1]); return; }
            var lp = par.convertToNodeSpace(wp);
            n.setPos(lp.x, n._parentH() - lp.y);
        },
        /**
         * material.set_shader_parameter(tên, giá trị) của ShaderMaterial trên node: ghi vào node._shp (mỗi node một bản —
         * script gốc duplicate() material khi cần riêng) rồi báo MDShader vẽ lại. get = giá trị đã đặt, không thì mặc định
         * của material trong .tscn.
         */
        setShaderParam: function (n, name, v) {
            if (n.lazy) n = n.need();
            (n._shp || (n._shp = {}))[name] = v;
            if (typeof MDShader !== 'undefined' && MDShader.setParam) MDShader.setParam(n, name, v);
        },
        getShaderParam: function (n, name) {
            if (n.lazy) n = n.need();
            if (n._shp && n._shp[name] !== undefined) return n._shp[name];
            var m = n.P.material ? n.res(n.P.material) : null;
            return m && m.params ? m.params[name] : undefined;
        },
        /** SpineSprite dựng bằng code (SpineSprite.new() + skeleton_data_res): node chưa gắn cha. */
        newSpine: function (key, name) {
            return new Node({ n: name || 'SpineSprite', t: 'SpineSprite', p: { skeleton_data_res: { $: 0 } } },
                { R: [{ k: 'spine', key: key }] }, null);
        },
        view: function () { return [_vw, _vh]; },
        setLayerHost: function (n) { _layerHost = n; },
        /**
         * Texture nạp ngoài .tscn (preload / load theo đường dẫn) -> tài nguyên {$} trong bảng R của scene node (thêm mục
         * nếu chưa có): node.setProp('texture', MDLayout.texRes(node, 'assets/...png')).
         */
        texRes: function (n, path) {
            path = String(path).replace(/^res:\/\//, '');
            var R = n.sc.R;
            for (var i = 0; i < R.length; i++) if (R[i] && R[i].k === 'tex' && R[i].path === path) return { $: i };
            R.push({ k: 'tex', path: path });
            return { $: R.length - 1 };
        },
        /**
         * Script gốc: MDLayout.script('scripts/.../x.gd', Ctor) — mỗi node mang script đó có node.sobj = new Ctor(node)
         * (lúc dựng, trước con: _init + @export đọc node.P), rồi sobj._ready() theo thứ tự Godot. Phương thức giữ tên gốc
         * để signal nối trong .tscn gọi tới.
         */
        script: function (path, beh) { _scripts[path] = beh; },
        /**
         * Node.propagate_notification: _notification(what) của script trên node rồi các con (chỗ giữ lazy chưa dựng thì
         * chưa có script, bỏ). SceneTree gửi thông báo app (FOCUS_IN 2016 / FOCUS_OUT 2017 / PAUSED 2015) kiểu này.
         */
        propagateNotification: function propagate(n, what) {
            if (!n || n._gdead || n.lazy) return;
            var so = n.sobj;
            if (so && typeof so._notification === 'function') {
                try { so._notification(what); } catch (e) { cc.log('MD _notification ' + what + ': ' + e + '\n' + (e && e.stack)); }
            }
            var kids = n.gChildren ? n.gChildren.slice() : [];
            for (var i = 0; i < kids.length; i++) propagate(kids[i], what);
        },
        /** Hook chạy cho mọi node vừa dựng (trước script ready của nó). */
        addReadyHook: function (fn) { if (_readyHooks.indexOf(fn) < 0) _readyHooks.push(fn); },
        runReady: runReady,
        /** Gọi _process(dt) của các node đã setProcess (trang gọi mỗi khung). */
        process: function (dt) {
            var list = _procs.slice();
            for (var i = 0; i < list.length; i++) {
                var n = list[i];
                if (n._gdead || !n._procFn) continue;
                try { n._procFn(dt); } catch (e) { cc.log('MDLayout._process ' + n.gName + ': ' + e + '\n' + (e && e.stack)); }
            }
        },
        /** Thoát game: bỏ danh sách node _process / CanvasLayer / hàng vẽ (node cocos đã chết theo scene). */
        reset: function () {
            _procs = []; _allLayers = []; _drawQ = []; _relayQ = []; _layerHost = null; _dirty = true;
            _clipQ = []; _clipStack = []; _clipBase = null;
        },
        /**
         * Test: thay đường GL của clip_contents bằng b = {isOn() -> bool, get() -> [x0, y0, x1, y1], on(), off(),
         * rect(x, y, w, h)} (toạ độ thế giới cocos); null = gl / cc.view thật.
         */
        setClipBackend: function (b) { _clipB = b || null; },
        /** Backend stencil của clip_children ({open, mid, close}(tầng)) thay cho GL (test). */
        setClipChildrenBackend: function (b) { _ccB = b || null; },
        _ccLe: ccLe,
        /** Rect thế giới cocos [x0, y0, x1, y1] mà node clip cắt (chưa giao tổ tiên). */
        clipRect: clipRectOf,
        /** Bật / tắt dựng lười cho các lần build / instance sau (mặc định bật). */
        setLazy: function (on) { _lazyOn = on !== false; },
        /** Mọi CanvasLayer đang sống (thứ tự tạo). */
        layers: function () { return _allLayers; },
        Lazy: Lazy,
        markDirty: function () { _dirty = true; },
        /** PANDOKU lag: queue_sort() — container sắp lại con ở flush, xếp cục bộ từ gốc chuỗi container chứa nó. */
        queueSort: function (n) {
            if (!n || n.lazy || n._gdead) return;
            n._sortQ = true;
            relayUp(n);
        },
        texFrame: texFrame, texSize: texSize, colorOf: colorOf, cc4: cc4, op: op, setGZ: setGZ,
        styleNode: styleNode, styleResize: styleResize, parseBB: parseBB
    };
})();
