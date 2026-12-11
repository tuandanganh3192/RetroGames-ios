// FILE: src/jsGames/Meowdoku/MDTextFit.js
/**
 * MDTextFit — các extension chữ dùng chung của bản gốc (scripts/module/ui/extensions/*.gd), gắn vào node scene qua
 * MDLayout.script (đối tượng script giữ tên phương thức gốc):
 *   - AutoFitLabel (auto_fit_label.gd): thu cỡ chữ (tìm nhị phân) cho vừa hộp neo + offset.
 *   - AutoFitRichTextLabel (auto_fit_rich_text_label.gd): thu normal_font_size (+ [font_size=N] nội dòng) theo
 *     max_content_height.
 *   - BalancedRichTextLabel (balanced_rich_text_label.gd): custom_minimum_size.y = cao nội dung.
 *   - TabularDigitLabel (tabular_digit_label.gd): đồng hồ đếm ngược, chữ số ô đều, tự vẽ.
 *   - SingleLineGlyphLabel (+ GlyphPaintLayer) (single_line_glyph_label.gd, glyph_paint_layer.gd): tiêu đề trang
 *     thắng / thua — từng glyph đặt theo đường cong, nghiêng theo tiếp tuyến, 3 lớp bóng / viền / thân.
 *   - UnderlineLink (underline_link.gd): link gạch chân ở Settings.
 *   - RichTextBreath (rich_text_breath.gd): hiệu ứng [breath] của RichTextLabel (MsgRich trang hướng dẫn).
 *   - RollingNumber (rolling_number.gd): số chạy bằng tween_method.
 * Không port (không scene / script trong phạm vi nào dùng): auto_fit_label_group.gd, gradient_label.gd,
 * curve_label.gd, grid_flow_bg.gd.
 *
 * Quy ước chung:
 *   - _set("text") gốc = móc node.setText (cả setProp('text') / track animation / chỗ giữ lười phát lại).
 *   - Setter @export = node.setProp(tên, giá trị) -> node.onProp.
 *   - call_deferred = MDUI.after(0); việc fit đang chờ còn được chạy sớm ngay trước khi node vẽ (cuối khung, như
 *     MessageQueue::flush trước lúc vẽ) để không lộ một khung chữ chưa thu.
 *   - Đo chữ = MDText (cùng bảng advance mà phần vẽ dùng).
 */
var MDTextFit = (function () {
    var PI = Math.PI;
    var TH = MDLayout.TH;
    var WHITE = [1, 1, 1, 1], BLACK = [0, 0, 0, 1], GREY55 = [0.55, 0.55, 0.55, 1];

    function num(v, dv) { return typeof v === 'number' ? v : dv; }
    function vec(v, dv) { return v && v.length === 2 ? [v[0], v[1]] : dv; }
    function col(v, dv) { return v && v.c ? v.c.slice() : dv.slice(); }
    function clampf(v, a, b) { return v < a ? a : (v > b ? b : v); }
    function isEqualApprox(a, b) {
        if (a === b) return true;
        var tol = 0.00001 * Math.abs(a);
        if (tol < 0.00001) tol = 0.00001;
        return Math.abs(a - b) < tol;
    }

    // ------------------------------------------------------------------ móc vào node
    /** call_deferred: chạy ở khung sau (MDUI.after(0)). */
    function deferCall(fn) { return MDUI.after(0, fn); }
    /** _set("text") của script gốc: fn(giá trị) chạy trước khi chữ thật sự đổi (Object::set gọi script trước). */
    function hookText(node, fn) {
        var base = node.setText;
        node.setText = function (s) {
            fn(s);
            return base.call(this, s);
        };
    }
    /** Bọc _refreshDraw: before() trước (việc hoãn còn chờ), draw thay phần vẽ của kiểu (không có thì vẽ như cũ). */
    function hookDraw(node, before, draw) {
        var base = node._refreshDraw;
        node._refreshDraw = function () {
            if (before) before();
            if (draw) draw.call(this); else base.call(this);
        };
        return base;
    }
    // "Container" trơn mà script tự xếp con (width_only_container.gd — MDHud đăng ký script này)
    var SORTING_SCRIPTS = { 'scripts/module/ui/extensions/width_only_container.gd': 1 };
    /** Cha là container tự xếp con (fit_child_in_rect cập nhật offset của con = rect đã xếp). */
    function isSorted(p) {
        return !!(p && !p.lazy && p.isContainer && (p.gType !== 'Container' || SORTING_SCRIPTS[p.script]));
    }
    /**
     * Hộp neo của Control như các script gốc tự tính (auto_fit_label.gd:184-193, auto_fit_rich_text_label.gd:180-185):
     * (anchor_right - anchor_left) * size cha (cha là Control, không thì 0) + (offset_right - offset_left). Không lấy
     * size thật vì size đã bị cỡ tối thiểu nới ra. Con của container: offset = rect container vừa xếp.
     */
    function ctlBox(n) {
        var P = n.P, p = n.gParent;
        if (isSorted(p) && !P.top_level) return [n.gw, n.gh];
        var pw = 0, ph = 0;
        if (p && !p.lazy && p.isControl && !p.isLayer) { pw = p.gw; ph = p.gh; }
        if (P.position && !('offset_left' in P) && !('offset_right' in P)) {
            var sz = vec(P.size, [n.gw, n.gh]);         // layout_mode position (như MDLayout._anchorLayout)
            return [sz[0], sz[1]];
        }
        return [(num(P.anchor_right, 0) - num(P.anchor_left, 0)) * pw + num(P.offset_right, 0) - num(P.offset_left, 0),
            (num(P.anchor_bottom, 0) - num(P.anchor_top, 0)) * ph + num(P.offset_bottom, 0) - num(P.offset_top, 0)];
    }
    /** Font.get_string_size(s, LEFT, -1, fs).x: một dòng (ký tự "\n" không có bề ngang, TextLine không ngắt dòng). */
    function strW(s, f, fs) {
        return MDText.width(String(s).replace(/\n/g, ''), f.w || 400, fs, f.sg || 0, f.ss || 0);
    }
    /**
     * NOTIFICATION_VISIBILITY_CHANGED / signal visibility_changed như Godot: chính node đổi visible, hoặc tổ tiên đổi
     * làm is_visible_in_tree() của node đổi (CanvasItem::_propagate_visibility_changed lan xuống con). MDLayout chỉ
     * phát trên node tự đổi nên nghe thêm các tổ tiên (dừng ở CanvasLayer như Godot).
     */
    function watchVisibility(node, fn) {
        var last = node.isVisibleInTree(), anc = [];
        function dead() {
            if (!node._gdead) return false;
            node.off('visibility_changed', own);
            for (var i = 0; i < anc.length; i++) anc[i].off('visibility_changed', up);
            return true;
        }
        function own() { if (dead()) return; last = node.isVisibleInTree(); fn(); }
        function up() {
            if (dead()) return;
            var v = node.isVisibleInTree();
            if (v !== last) { last = v; fn(); }
        }
        node.on('visibility_changed', own);
        for (var p = node.gParent; p && !p.lazy; p = p.gParent) {
            p.on('visibility_changed', up);
            anc.push(p);
            if (p.isLayer) break;
        }
    }

    // ------------------------------------------------------------------ Curve (scene/resources/curve.cpp)
    /** Curve.sample(x): Bézier bậc 3 giữa hai điểm, tay nắm = tiếp tuyến * khoảng / 3 (Curve::sample_local_nocheck). */
    function curveSample(cv, x) {
        var pts = cv && cv.pts ? cv.pts : [], n = cv && cv.n !== undefined ? cv.n : Math.floor(pts.length / 5);
        if (!n) return 0;
        function px(i) { return pts[i * 5][0]; }
        function py(i) { return pts[i * 5][1]; }
        if (n === 1) return py(0);
        var i = 0;
        while (i < n - 1 && px(i + 1) <= x) i++;               // get_index: điểm cuối có x <= offset
        if (i === n - 1) return py(i);
        var local = x - px(i);
        if (i === 0 && local <= 0) return py(0);
        var d = px(i + 1) - px(i);
        if (Math.abs(d) < 1e-5) return py(i + 1);
        var t = local / d;
        d /= 3.0;
        var y0 = py(i), y3 = py(i + 1);
        var y1 = y0 + d * pts[i * 5 + 2];                       // a.right_tangent
        var y2 = y3 - d * pts[(i + 1) * 5 + 1];                 // b.left_tangent
        var u = 1 - t;
        return y0 * u * u * u + 3 * y1 * u * u * t + 3 * y2 * u * t * t + y3 * t * t * t;
    }

    // ================================================================== AutoFitLabel (auto_fit_label.gd)
    function AutoFitLabel(node) {
        var P = node.P, self = this;
        this.node = node;
        this.max_font_size = num(P.max_font_size, 0);                           // :22
        this.min_font_size = Math.max(1, num(P.min_font_size, 12));             // :29-32
        this.fit_height_single_line = P.fit_height_single_line !== false;       // :41
        this.layout_box_override = vec(P.layout_box_override, [0, 0]);          // :50
        this._base_font_size = 0;                                               // :56
        this._fitting = false;
        this._refit_queued = false;
        this._auto_fit_enabled = true;
        hookText(node, function () { self._queue_refit(); });                   // _set("text") :76-79
        node.onProp = function (p, v) { self._on_prop(p, v); };
        hookDraw(node, function () { if (self._refit_queued) self._deferred_refit(); });
    }
    AutoFitLabel.prototype = {
        _ready: function () {                                                   // :63-65
            var self = this;
            this.node.on('resized', function () { self._queue_refit(); });
            this._queue_refit();
        },
        /** Setter @export (:22-53). */
        _on_prop: function (p, v) {
            if (p === 'max_font_size') { this.max_font_size = num(v, 0); this._base_font_size = 0; this._queue_refit(); }
            else if (p === 'min_font_size') { this.min_font_size = Math.max(1, num(v, 12)); this._queue_refit(); }
            else if (p === 'fit_height_single_line') { this.fit_height_single_line = !!v; this._queue_refit(); }
            else if (p === 'layout_box_override') { this.layout_box_override = vec(v, [0, 0]); this._queue_refit(); }
        },
        refit: function () { this._refit_queued = false; this._apply_fit(); },                       // :83-85
        /** :91-98: về cỡ gốc (max_font_size, không thì cỡ theme lúc fit lần đầu) rồi fit lại. */
        reset_font_size: function () {
            if (this._base_font_size <= 0) {
                this._base_font_size = this.max_font_size > 0 ? this.max_font_size :
                    num(this.node.P['theme_override_font_sizes/font_size'], TH.fontSize);
            }
            if (this._base_font_size > 0) {
                this._fitting = true;
                this.node.setProp('theme_override_font_sizes/font_size', this._base_font_size);
                this._fitting = false;
            }
            this._queue_refit();
        },
        set_auto_fit_enabled: function (on) {                                   // :103-108
            if (this._auto_fit_enabled === on) return;
            this._auto_fit_enabled = on;
            if (on) this._queue_refit();
        },
        _queue_refit: function () {                                             // :111-116
            if (this._refit_queued) return;
            this._refit_queued = true;
            var self = this;
            deferCall(function () { self._deferred_refit(); });
        },
        _deferred_refit: function () {                                          // :119-123
            if (!this._refit_queued) return;
            this._refit_queued = false;
            this._apply_fit();
        },
        /** :126-162: cỡ lớn nhất trong [min(min_font_size, gốc), gốc] mà chữ còn vừa hộp. */
        _apply_fit: function () {
            var n = this.node;
            if (!this._auto_fit_enabled || this._fitting || n._gdead) return;
            var box = this._layout_box();
            if (box[0] <= 0 || box[1] <= 0) return;
            var txt = this._resolve_display_text();
            if (!txt) return;
            var font = n._font();                       // get_theme_font("font"): font riêng / mặc định (không bao giờ null)
            if (this._base_font_size <= 0) {
                this._base_font_size = this.max_font_size > 0 ? this.max_font_size :
                    num(n.P['theme_override_font_sizes/font_size'], TH.fontSize);
            }
            if (this._base_font_size <= 0) return;
            var wrap = num(n.P.autowrap_mode, 0) !== 0;
            var lo = Math.min(this.min_font_size, this._base_font_size), hi = this._base_font_size, fs = lo;
            while (lo <= hi) {
                var mid = (lo + hi) >> 1;
                if (this._text_fits(font, txt, box, mid, wrap)) { fs = mid; lo = mid + 1; } else hi = mid - 1;
            }
            this._fitting = true;
            n.setProp('theme_override_font_sizes/font_size', fs);
            this._fitting = false;
        },
        _resolve_display_text: function () { return this.node._txt(); },      // atr(text) :169-170
        _layout_box: function () {                                              // :184-193
            var o = this.layout_box_override;
            if (o[0] > 0 && o[1] > 0) return o;
            return ctlBox(this.node);
        },
        /**
         * :196-232. Có autowrap: Label thăm dò (cùng font, cỡ fs, line_spacing, autowrap_mode) rộng box.x -> cao tối thiểu
         * phải <= box.y; AUTOWRAP_WORD thì thêm: từ nào cũng phải lọt bề ngang. Không autowrap: get_string_size một dòng.
         */
        _text_fits: function (font, txt, box, fs, wrap) {
            var n = this.node;
            if (wrap) {
                var mode = num(n.P.autowrap_mode, 0);
                var spec = { segs: [{ t: String(txt), w: font.w || 400, fs: fs, c: WHITE, ol: 0, sg: font.sg || 0, ss: font.ss || 0 }],
                    wrap: mode, ha: 0, va: 0, ls: num(n.P['theme_override_constants/line_spacing'], TH.lineSpacing),
                    ell: false, fsDefault: fs, maxLines: -1 };
                if (MDText.layout(spec, box[0]).h > box[1]) return false;
                if (mode === 2) {
                    var words = String(txt).replace(/\n/g, ' ').split(' ');
                    for (var i = 0; i < words.length; i++) {
                        if (words[i] && strW(words[i], font, fs) > box[0]) return false;
                    }
                }
                return true;
            }
            var w = strW(txt, font, fs);
            if (!this.fit_height_single_line) return w <= box[0];
            return w <= box[0] && MDText.lineH(fs) <= box[1];
        }
    };
    MDLayout.script('scripts/module/ui/extensions/auto_fit_label.gd', AutoFitLabel);

    // ================================================================== AutoFitRichTextLabel (auto_fit_rich_text_label.gd)
    var FONT_SIZE_RE = /\[font_size=(\d+)\]/g;                                    // :175
    function AutoFitRichTextLabel(node) {
        var P = node.P, self = this;
        this.node = node;
        this.max_font_size = num(P.max_font_size, 0);                           // :39-43
        this.min_font_size = Math.max(1, num(P.min_font_size, 12));             // :46-49
        this.max_content_height = Math.max(0, num(P.max_content_height, 0));    // :52-55
        this._base_font_size = 0;
        this._fitting = false;
        this._refit_queued = false;
        // _source_text (:62): setter text chạy cả lúc instantiate với chữ trong scene
        this._source_text = P.text ? String(P.text) : '';
        hookText(node, function (s) {                                           // _set("text") :82-89
            if (self._fitting) return;
            self._source_text = s === null || s === undefined ? '' : String(s);
            self._queue_refit();
        });
        node.onProp = function (p, v) { self._on_prop(p, v); };
        hookDraw(node, function () { if (self._refit_queued) self._deferred_refit(); });
    }
    AutoFitRichTextLabel.prototype = {
        _ready: function () {                                                   // :67-74
            var n = this.node, self = this;
            n.P.bbcode_enabled = true;
            n.P.fit_content = true;
            n.P.grow_vertical = 2;          // GROW_DIRECTION_BOTH
            n.P.scroll_active = false;
            n._updMin();                    // PANDOKU lag: _updMin chọn gốc xếp (cục bộ / cả cây)
            n.invalidateDraw();
            n.on('resized', function () { self._queue_refit(); });
            this._queue_refit();
        },
        _on_prop: function (p, v) {
            if (p === 'max_font_size') { this.max_font_size = num(v, 0); this._base_font_size = 0; this._queue_refit(); }
            else if (p === 'min_font_size') { this.min_font_size = Math.max(1, num(v, 12)); this._queue_refit(); }
            else if (p === 'max_content_height') { this.max_content_height = Math.max(0, num(v, 0)); this._queue_refit(); }
        },
        refit: function () { this._refit_queued = false; this._apply_fit(); },                       // :93-95
        _queue_refit: function () {                                             // :98-102
            if (this._refit_queued) return;
            this._refit_queued = true;
            var self = this;
            deferCall(function () { self._deferred_refit(); });
        },
        _deferred_refit: function () {                                          // :105-109
            if (!this._refit_queued) return;
            this._refit_queued = false;
            this._apply_fit();
        },
        _apply_fit: function () {                                               // :112-152
            var n = this.node;
            if (this._fitting || n._gdead) return;
            var src = this._source_text ? this._source_text : String(n.getText());
            if (!src) return;
            if (this._base_font_size <= 0) {
                this._base_font_size = this.max_font_size > 0 ? this.max_font_size :
                    num(n.P['theme_override_font_sizes/normal_font_size'], TH.fontSize);
            }
            if (this._base_font_size <= 0) return;
            var hasInline = src.indexOf('[font_size=') >= 0;
            if (this.max_content_height <= 0) {
                this._fitting = true;
                n.setProp('theme_override_font_sizes/normal_font_size', this._base_font_size);
                if (hasInline && String(n.getText()) !== src) n.setText(src);
                this._fitting = false;
                return;
            }
            var width = this._content_width();
            if (width <= 0) return;
            var lo = Math.min(this.min_font_size, this._base_font_size), hi = this._base_font_size, fs = lo;
            while (lo <= hi) {
                var mid = (lo + hi) >> 1;
                if (this._fits(width, this._scaled_text(src, mid), mid)) { fs = mid; lo = mid + 1; } else hi = mid - 1;
            }
            this._fitting = true;
            n.setProp('theme_override_font_sizes/normal_font_size', fs);
            if (hasInline) n.setText(this._scaled_text(src, fs));
            this._fitting = false;
        },
        /** :157-169: nhân mọi [font_size=N] nội dòng theo fs / cỡ gốc (round, tối thiểu 1). */
        _scaled_text: function (src, fs) {
            if (fs === this._base_font_size || this._base_font_size <= 0 || src.indexOf('[font_size=') < 0) return src;
            var r = fs / this._base_font_size;
            return src.replace(FONT_SIZE_RE, function (m, d) {
                return '[font_size=' + Math.max(1, Math.round(parseInt(d, 10) * r)) + ']';
            });
        },
        /**
         * :180-185. Con của container: offset = rect container đã xếp; MDLayout xếp RichTextLabel fit_content + autowrap
         * với bề ngang tối thiểu 0 (Godot: get_content_width) nên rect 0 thì lấy offset lưu trong scene (cỡ lúc lưu).
         */
        _content_width: function () {
            var n = this.node;
            if (isSorted(n.gParent) && !n.P.top_level) {
                if (n.gw > 0) return n.gw;
                return num(n.P.offset_right, 0) - num(n.P.offset_left, 0);
            }
            return ctlBox(n)[0];
        },
        /**
         * :190-199: RichTextLabel thăm dò (normal_font + cỡ fs + line_separation của nhãn, còn lại theme mặc định:
         * autowrap WORD_SMART, [b] = font đậm mặc định) rộng width: get_content_height() <= max_content_height.
         * get_content_height = tổng cao dòng + số dòng * line_separation (MDText.layout cộng giữa các dòng).
         */
        _fits: function (width, measureText, fs) {
            var n = this.node;
            var txt = n._autoTr() && typeof MDData !== 'undefined' ? MDData.tr(measureText) : measureText;
            var probe = {
                P: { 'theme_override_fonts/normal_font': n.P['theme_override_fonts/normal_font'],
                    'theme_override_font_sizes/normal_font_size': fs, bbcode_enabled: true,
                    'theme_override_constants/line_separation': num(n.P['theme_override_constants/line_separation'], TH.rtlLineSep) },
                sc: n.sc, res: n.res, _font: MDLayout.Node.prototype._font,
                _txt: function () { return txt; }
            };
            var spec = MDLayout.Node.prototype._rtlSpec.call(probe);
            var L = MDText.layout(spec, spec.wrap ? Math.max(1, width) : 0);
            var h = L.lines.length ? L.h + spec.ls : 0;
            return h <= this.max_content_height;
        }
    };
    MDLayout.script('scripts/module/ui/extensions/auto_fit_rich_text_label.gd', AutoFitRichTextLabel);

    // ================================================================== BalancedRichTextLabel (balanced_rich_text_label.gd)
    function BalancedRichTextLabel(node) {
        var self = this;
        this.node = node;
        this._last_width = -1.0;                                                // :29
        this._syncing = false;
        this._pending_recheck = false;                                          // :33
        hookText(node, function () { self._last_width = -1.0; self._defer_sync(); });            // _set :67-71
        node.onProp = function (p) {
            if (p === 'custom_minimum_size' && !self._syncing) { self._last_width = -1.0; self._defer_sync(); }
        };
    }
    BalancedRichTextLabel.prototype = {
        _ready: function () {                                                   // :36-45
            var n = this.node, self = this;
            n.P.fit_content = false;
            n.P.scroll_active = false;
            n.P.clip_contents = true;
            n.setProp('size_flags_vertical', 4);        // SIZE_SHRINK_CENTER
            n._updMin();
            n.on('resized', function () { self._on_resized(); });
            this._defer_sync();
        },
        _defer_sync: function () {
            var self = this;
            deferCall(function () { self._sync(); });                           // _sync.call_deferred()
        },
        _on_resized: function () {                                              // :75-77
            if (!isEqualApprox(this.node.gw, this._last_width)) this._defer_sync();
        },
        /** :80-96: cao tối thiểu = get_content_height() - line_separation (bỏ khoảng cách sau dòng cuối); kiểm lại một lần. */
        _sync: function () {
            var n = this.node;
            if (this._syncing || n._gdead || n.gw <= 0) return;
            this._syncing = true;
            this._last_width = n.gw;
            var sep = num(n.P['theme_override_constants/line_separation'], TH.rtlLineSep);
            var h = this._content_height() - sep;
            var cms = vec(n.P.custom_minimum_size, [0, 0]);
            n.setProp('custom_minimum_size', [cms[0], Math.max(h, 0)]);
            var doRecheck = !this._pending_recheck;
            this._pending_recheck = false;
            this._syncing = false;
            if (doRecheck) {
                this._pending_recheck = true;
                this._defer_sync();
            }
        },
        /** RichTextLabel.get_content_height() ở bề ngang hiện tại (chữ rỗng: 0). */
        _content_height: function () {
            var n = this.node, spec = n._rtlSpec(), any = false;
            for (var i = 0; i < spec.segs.length; i++) if (spec.segs[i].t) { any = true; break; }
            if (!any) return 0;
            var L = MDText.layout(spec, spec.wrap ? Math.max(1, n.gw) : 0);
            return L.h + spec.ls;
        }
    };
    MDLayout.script('scripts/module/ui/extensions/balanced_rich_text_label.gd', BalancedRichTextLabel);

    // ================================================================== TabularDigitLabel (tabular_digit_label.gd)
    var UNIFORM_EPS = 0.01;                                                       // :57
    function isDigit(ch) { return ch.length === 1 && ch >= '0' && ch <= '9'; }   // :244-245
    function snap(v) { return Math.floor(v + 0.5); }                             // :204-205
    function TabularDigitLabel(node) {
        var self = this;
        this.node = node;
        this.min_font_size = Math.max(1, num(node.P.min_font_size, 12));       // :60-63
        this._cache_key = '';
        this._fit_size = 0;
        this._slot_digit = 0.0;
        this._block_w = 0.0;
        this._uniform_digits = false;
        this._in_container = false;
        this._key = null;
        hookText(node, function () { node.invalidateDraw(); });                 // _set("text") -> queue_redraw :114-117
        node.onProp = function (p, v) {
            if (p === 'min_font_size') { self.min_font_size = Math.max(1, num(v, 12)); self._invalidate(); }
            else if (/^theme_override_/.test(p)) self._invalidate();             // NOTIFICATION_THEME_CHANGED :108-110
        };
        hookDraw(node, null, function () { self._draw(); });                   // _draw thay chữ Label (visible_characters 0)
    }
    TabularDigitLabel.prototype = {
        _ready: function () {                                                   // :82-105
            var n = this.node, self = this;
            n.P.visible_characters = 0;
            n.P.clip_text = true;
            n._updMin();
            this._in_container = !!(n.gParent && !n.gParent.lazy && n.gParent.isContainer);
            if (this._in_container) this._ensure_metrics();
            n.on('resized', function () { self._invalidate(); });               // NOTIFICATION_RESIZED :109
            n.invalidateDraw();
        },
        get_block_width: function () { return this._block_w; },                 // :122-123
        ensure_block_width: function () { return this._ensure_metrics() ? this._block_w : 0.0; },    // :133-136
        get_fit_font_size: function () { return this._fit_size; },              // :140-141
        is_using_grid: function () { return !this._uniform_digits; },           // :145-146
        _ensure_metrics: function () {                                          // :150-161
            var n = this.node, txt = String(n.getText());
            if (!txt) return false;
            var base = num(n.P['theme_override_font_sizes/font_size'], TH.fontSize);
            if (base <= 0) return false;
            this._refresh_metrics(n._font(), base, txt);
            return this._fit_size > 0;
        },
        /** :164-191 + :194-197: một lượt chữ (chữ số đều) hoặc từng ký tự vào ô (chữ số rộng = ô lớn nhất). */
        _draw: function () {
            var n = this.node;
            if (!this._ensure_metrics()) {
                if (n._dr) n._setDraw(null);
                this._key = null;
                return;
            }
            var txt = String(n.getText()), font = n._font();
            var c = col(n.P['theme_override_colors/font_color'], TH.labelColor);
            var olSize = num(n.P['theme_override_constants/outline_size'], 0);
            var olCol = col(n.P['theme_override_colors/font_outline_color'], TH.outlineColor);
            var x0 = this._block_origin_x(), y0 = this._baseline_y();
            var key = [n.gw, n.gh, txt, this._fit_size, this._block_w, this._uniform_digits, x0, y0, font.w, font.sg,
                font.ss, c.join(','), olSize, olCol.join(',')].join('|');
            if (key === this._key && n._dr) return;
            this._key = key;
            var root = new cc.Node();
            root.setCascadeOpacityEnabled(true);
            root.setCascadeColorEnabled(true);
            var self = this;
            function run(x, y, s) {
                var seg = { t: s, w: font.w || 400, fs: self._fit_size, c: c, sg: font.sg || 0, ss: font.ss || 0,
                    ol: olSize > 0 && olCol[3] > 0 ? olSize / 2 : 0, olc: olCol };
                var g = MDText.segNode(seg);
                // điểm vẽ = đầu đường chân chữ (y xuống) -> đáy-trái hộp dòng cocos
                g.setPosition(x, n.gh - y - (MDText.lineH(self._fit_size) - MDText.ascent(self._fit_size)));
                root.addChild(g);
            }
            if (this._uniform_digits) run(x0, y0, txt);
            else {
                var penX = snap(x0), penY = snap(y0);
                for (var i = 0; i < txt.length; i++) {
                    var ch = txt.charAt(i);
                    var cw = this._char_width(font, ch, this._fit_size);
                    var slot = isDigit(ch) ? this._slot_digit : cw;
                    if (ch !== ' ') run(snap(penX + (slot - cw) * 0.5), penY, ch);
                    penX += slot;
                }
            }
            n._setDraw(root);
        },
        _block_origin_x: function () {                                          // :209-216
            var ha = num(this.node.P.horizontal_alignment, 0), w = this.node.gw;
            if (ha === 1) return (w - this._block_w) * 0.5;
            if (ha === 2) return w - this._block_w;
            return 0.0;
        },
        _baseline_y: function () {                                              // :226-237
            var fs = this._fit_size, asc = MDText.ascent(fs), lineH = MDText.lineH(fs);
            var va = num(this.node.P.vertical_alignment, 0), h = this.node.gh;
            if (va === 1) return (h - lineH) * 0.5 + asc;
            if (va === 2) return h - lineH + asc;
            return asc;
        },
        _char_width: function (font, ch, fs) { return strW(ch, font, fs); },     // :240-241
        _digit_extent: function (font, fs) {                                    // :249-256
            var lo = 99999.0, hi = 0.0;
            for (var d = 0; d < 10; d++) {
                var a = this._char_width(font, String(d), fs);
                lo = Math.min(lo, a);
                hi = Math.max(hi, a);
            }
            return [lo, hi];
        },
        _measure_block: function (font, txt, fs) {                              // :264-272
            var ext = this._digit_extent(font, fs);
            if (ext[1] - ext[0] < UNIFORM_EPS) return this._char_width(font, this._shape(txt), fs);
            var total = 0.0;
            for (var i = 0; i < txt.length; i++) {
                var ch = txt.charAt(i);
                total += isDigit(ch) ? ext[1] : this._char_width(font, ch, fs);
            }
            return total;
        },
        /** :276-305: ngoài container thì cỡ lớn nhất vừa size.x; trong container giữ cỡ gốc, báo custom_minimum_size.x. */
        _refresh_metrics: function (font, base, txt) {
            var n = this.node;
            var key = this._shape(txt) + '|' + base + '|' + Math.floor(n.gw);
            if (key === this._cache_key && this._fit_size > 0) return;
            this._cache_key = key;
            var fs = base;
            if (!this._in_container) {
                var boxW = n.gw, lo = Math.min(this.min_font_size, base), hi = base;
                fs = lo;
                while (lo <= hi) {
                    var mid = (lo + hi) >> 1;
                    if (boxW <= 0 || this._measure_block(font, txt, mid) <= boxW) { fs = mid; lo = mid + 1; } else hi = mid - 1;
                }
            }
            var ext = this._digit_extent(font, fs);
            this._uniform_digits = ext[1] - ext[0] < UNIFORM_EPS;
            this._slot_digit = ext[1];
            this._fit_size = fs;
            this._block_w = this._measure_block(font, txt, fs);
            if (this._in_container) {
                var cms = vec(n.P.custom_minimum_size, [0, 0]);
                if (cms[0] !== this._block_w) n.setProp('custom_minimum_size', [this._block_w, cms[1]]);
            }
        },
        _shape: function (txt) {                                                // :309-313
            var out = '';
            for (var i = 0; i < txt.length; i++) out += isDigit(txt.charAt(i)) ? '0' : txt.charAt(i);
            return out;
        },
        _invalidate: function () {                                              // :332-336
            this._cache_key = '';
            this._fit_size = 0;
            this._slot_digit = 0.0;
            this.node.invalidateDraw();
        }
    };
    MDLayout.script('scripts/module/ui/extensions/tabular_digit_label.gd', TabularDigitLabel);

    // ================================================================== SingleLineGlyphLabel (single_line_glyph_label.gd)
    var LayerKind = { SHADOW: 0, OUTLINE: 1, BODY: 2 };                            // :58-65
    // _make_default_curve :752-757 — (0, 0.5) rt 2; (0.5, 1); (1, 0.5) lt -2
    var DEFAULT_CURVE = { k: 'curve', min: 0, max: 1, n: 3,
        pts: [[0, 0.5], 0.0, 2.0, 0, 0, [0.5, 1], 0.0, 0.0, 0, 0, [1, 0.5], -2.0, 0.0, 0, 0] };
    /**
     * Glyph "béo" thay font_draw_glyph_outline (FT_Stroker bán kính = thickness / 2, quy ước MDLayout / MDText): các bản
     * chữ lệch trên vòng bán kính r (16 bản như MDText khi r > 3) + vòng trong (8 bản) để lấp lòng chữ / lỗ chữ (o, e, a)
     * khi r lớn (viền tiêu đề 35..85 px).
     */
    var _rings = {};
    function ringOffsets(r) {
        if (!(r > 0)) return [];
        var key = r.toFixed(3);
        if (_rings[key]) return _rings[key];
        var radii = r > 24 ? [r, r * 2 / 3, r / 3] : (r > 8 ? [r, r / 2] : [r]), out = [];
        for (var k = 0; k < radii.length; k++) {
            var cnt = k === 0 ? (r > 3 ? 16 : 8) : 8, ph = k === 0 ? 0 : PI / cnt;
            for (var i = 0; i < cnt; i++) {
                var a = ph + i * 2 * PI / cnt;
                out.push([Math.cos(a) * radii[k], Math.sin(a) * radii[k]]);
            }
        }
        _rings[key] = out;
        return out;
    }
    /**
     * PANDOKU lag: lớp bóng / viền của glyph = MỘT nhãn có viền thật (Label::enableOutline, FT_Stroker bán kính r như
     * font_draw_glyph_outline của Godot) thay cho 25 bản chữ lệch. Viền + chữ cùng màu: viền / chữ trắng, màu lớp là màu
     * node. Nhãn có viền nới hộp mỗi phía -> đo lệch một lần mỗi (cỡ, viền) để lõi chữ trùng bản không viền.
     */
    var _olShift = {};
    function strokeLabel(base, r) {
        var b = Math.min(Math.ceil(Math.max(1, base.fs || 16) - 0.001), MDText.CAP), sc = Math.max(1, base.fs || 16) / b;
        var o = Math.max(1, Math.round(r / sc));
        var lab = MDText.segNode(base);
        if (!lab || typeof lab.enableOutline !== 'function') return null;
        var key = b + ':' + o + ':' + (base.w || 400);
        var sh = _olShift[key];
        if (!sh) {
            var a = MDText.segNode({ t: 'H', w: base.w, fs: base.fs, c: [1, 1, 1, 1] }), z = MDText.segNode({ t: 'H', w: base.w, fs: base.fs, c: [1, 1, 1, 1] });
            z.enableOutline(cc.color(255, 255, 255, 255), o);
            var s0 = a.getContentSize(), s1 = z.getContentSize();
            sh = _olShift[key] = [(s1.width - s0.width) / 2 * sc, (s1.height - s0.height) / 2 * sc];
        }
        lab.enableOutline(cc.color(255, 255, 255, 255), o);
        lab._mdOl = sh;
        return lab;
    }
    function mixC(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3] + (b[3] - a[3]) * t]; }
    /** Xoay điểm (x, y) theo góc a trong toạ độ Godot (y xuống) — Transform2D. */
    function rot(x, y, a) { var c = Math.cos(a), s = Math.sin(a); return [x * c - y * s, x * s + y * c]; }

    function SingleLineGlyphLabel(node) {
        var self = this;
        this.node = node;
        this._key = null;
        node.P.visible_characters = 0;          // _enter_tree :312-315: Label gốc không vẽ chữ, script tự vẽ
        node.onProp = function (p) { self._on_prop(p); };
        hookDraw(node, null, function () { self._draw(); });
    }
    SingleLineGlyphLabel.LayerKind = LayerKind;
    SingleLineGlyphLabel.prototype = {
        _ready: function () {                                                   // :318-326
            this.node.invalidateDraw();         // _rebuild_paint_layers -> _redraw_all_layers
            this._sync_fade();
        },
        /** Setter @export: fade chỉ đổi alpha (:123-126); thuộc tính kiểu khác vẽ lại (setProp đã invalidateDraw). */
        _on_prop: function (p) {
            if (p === 'fade') this._sync_fade();
        },
        /** Các @export (:77-300) đọc từ P với mặc định gốc; thickness kẹp >= 0 như setter. */
        _cfg: function () {
            var n = this.node, P = n.P;
            var cv = P.curve ? n.res(P.curve) : null;
            if (!cv && P.curve && P.curve.k === 'curve') cv = P.curve;
            return {
                curve_enabled: P.curve_enabled !== false, amplitude: num(P.amplitude, 80.0),
                align_to_tangent: !!P.align_to_tangent, curve: cv || DEFAULT_CURVE,
                letter_spacing: num(P.letter_spacing, 0.0), draw_body: P.draw_body !== false,
                body_color: col(P.body_color, WHITE), gradient_enabled: !!P.gradient_enabled,
                gradient_start_color: col(P.gradient_start_color, WHITE), gradient_end_color: col(P.gradient_end_color, GREY55),
                gradient_direction: vec(P.gradient_direction, [0, 1]),
                outline_thickness: Math.max(Math.round(num(P.outline_thickness, 0)), 0), outline_color: col(P.outline_color, BLACK),
                outline_gradient_enabled: !!P.outline_gradient_enabled,
                outline_gradient_start: col(P.outline_gradient_start, WHITE), outline_gradient_end: col(P.outline_gradient_end, GREY55),
                outline_gradient_direction: vec(P.outline_gradient_direction, [0, 1]),
                shadow_offset: vec(P.shadow_offset, [0, 0]), shadow_thickness: Math.max(Math.round(num(P.shadow_thickness, 0)), 0),
                shadow_color: col(P.shadow_color, [0, 0, 0, 0]), shadow_gradient_enabled: !!P.shadow_gradient_enabled,
                shadow_gradient_start: col(P.shadow_gradient_start, WHITE), shadow_gradient_end: col(P.shadow_gradient_end, GREY55),
                shadow_gradient_direction: vec(P.shadow_gradient_direction, [0, 1])
            };
        },
        _fade: function () { return num(this.node.P.fade, 1.0); },
        _is_split_into_layers: function (c) {                                   // :340-341
            return c.gradient_enabled || c.outline_gradient_enabled || c.shadow_gradient_enabled;
        },
        _shadow_visible: function (c) {                                         // :348-351
            if (c.shadow_gradient_enabled) return c.shadow_gradient_start[3] > 0 || c.shadow_gradient_end[3] > 0;
            return c.shadow_color[3] > 0;
        },
        _outline_visible: function (c) {                                        // :355-360
            if (c.outline_thickness <= 0) return false;
            if (c.outline_gradient_enabled) return c.outline_gradient_start[3] > 0 || c.outline_gradient_end[3] > 0;
            return c.outline_color[3] > 0;
        },
        /**
         * _sync_fade (:477-481): self_modulate.a = fade cho nhãn và cho gốc mỗi lớp (CanvasGroup / GlyphPaintLayer).
         * Phần vẽ nhận qua _dr._selfTint: tách lớp thì mỗi lớp chỉ ăn fade (self_modulate của nhãn không xuống con).
         */
        _sync_fade: function () {
            this.node.setProp('self_modulate:a', this._fade());
        },
        _resolve_font: function () {                                            // :740-743
            var n = this.node, ls = n.P.label_settings ? n.res(n.P.label_settings) : null;
            if (ls && ls.font) { var f = n.res(ls.font); if (f && f.k === 'font') return f; }
            return n._font();
        },
        _resolve_font_size: function () {                                       // :746-749
            var n = this.node, ls = n.P.label_settings ? n.res(n.P.label_settings) : null;
            if (ls && ls.font_size > 0) return ls.font_size;
            return num(n.P['theme_override_font_sizes/font_size'], TH.fontSize);
        },
        _measure_total_advance: function (adv, ls) {                            // :656-662
            var total = 0.0;
            for (var i = 0; i < adv.length; i++) total += adv[i];
            if (adv.length > 1) total += ls * (adv.length - 1);
            return total;
        },
        _tangent_angle: function (c, ratio, xScale) {                           // :730-737
            var DELTA = 0.01;
            var rb = clampf(ratio - DELTA, 0, 1), ra = clampf(ratio + DELTA, 0, 1);
            var hd = curveSample(c.curve, ra) - curveSample(c.curve, rb);
            return Math.atan2(-hd * c.amplitude * 2.0, xScale * (ra - rb));
        },
        /** Bố cục glyph của _paint_kinds (:555-646): mỗi ký tự một glyph (chữ Latin, không ghép). */
        _layout: function (c, text) {
            var n = this.node, font = this._resolve_font(), fs = this._resolve_font_size();
            var chars = text.split(''), ls = c.letter_spacing;
            function adv(size) {
                return chars.map(function (ch) { return MDText.width(ch, font.w || 400, size, font.sg || 0, font.ss || 0); });
            }
            var a = adv(fs), total = this._measure_total_advance(a, ls);
            if (total <= 0) return null;
            var eff = fs;
            if (n.gw > 0 && total > n.gw) {                                     // :579-586 thu cỡ cho vừa bề ngang
                eff = Math.max(1, Math.floor(fs * n.gw / total));
                a = adv(eff);
                total = this._measure_total_advance(a, ls);
                if (total <= 0) return null;
            }
            var asc = MDText.ascent(eff), desc = MDText.lineH(eff) - asc;
            var va = num(n.P.vertical_alignment, 0), vOff = 0.0;                // :591-595
            if (va === 1) vOff = (asc - desc) * 0.5;
            else if (va === 2) vOff = -desc;
            var xScale = n.gw > 0 ? n.gw : total;                              // :599
            var fill = 1.0, offX = 0.0, ha = num(n.P.horizontal_alignment, 0);
            if (eff < fs && n.gw > 0 && total > 0) fill = n.gw / total;        // :603-612
            else if (ha === 1) offX = (n.gw - total) * 0.5;
            else if (ha === 2) offX = n.gw - total;
            var tilt = c.align_to_tangent && c.curve_enabled, glyphs = [], cum = 0.0;
            for (var i = 0; i < chars.length; i++) {                            // :620-642
                var gw = a[i] * fill, gx = offX + cum * fill;
                var ratio = clampf((gx + gw * 0.5) / xScale, 0, 1);
                var co = c.curve_enabled ? (curveSample(c.curve, ratio) - 0.5) * c.amplitude * 2.0 : 0.0;
                glyphs.push({ ch: chars[i], x: gx, y: n.gh * 0.5 - co + vOff, w: gw,
                    a: tilt ? this._tangent_angle(c, ratio, xScale) : 0.0, tilt: tilt });
                cum += a[i] + ls;
            }
            return { glyphs: glyphs, font: font, fs: eff, asc: asc, desc: desc };
        },
        /** Điểm vẽ glyph trong khung glyph: nghiêng thì (-w/2, 0) quanh tâm đáy chữ (:632-636), không thì (0, 0). */
        _pen: function (g) { return g.tilt ? -g.w * 0.5 : 0.0; },
        /** Hộp bao một lớp (em box giãn bán kính nét, xoay theo glyph) — thay buffer của CanvasGroup (fit_margin 0). */
        _layer_rect: function (L, r, off) {
            var mn = [1e9, 1e9], mx = [-1e9, -1e9], self = this;
            L.glyphs.forEach(function (g) {
                if (!g.ch.replace(/\s/g, '')) return;
                var px = self._pen(g), ox = g.tilt ? g.x + g.w * 0.5 : g.x;
                var xs = [px - r + off[0], px + g.w + r + off[0]], ys = [-L.asc - r + off[1], L.desc + r + off[1]];
                for (var i = 0; i < 2; i++) {
                    for (var j = 0; j < 2; j++) {
                        var p = rot(xs[i], ys[j], g.a);
                        mn[0] = Math.min(mn[0], ox + p[0]); mn[1] = Math.min(mn[1], g.y + p[1]);
                        mx[0] = Math.max(mx[0], ox + p[0]); mx[1] = Math.max(mx[1], g.y + p[1]);
                    }
                }
            });
            return { x: mn[0], y: mn[1], w: Math.max(1e-3, mx[0] - mn[0]), h: Math.max(1e-3, mx[1] - mn[1]) };
        },
        /**
         * Màu lớp tại glyph: không gradient = màu gốc (_layer_paint_color :713-716); có gradient = màu shader
         * gradient_text_group.gdshader:44-52 (mix(start, end, clamp(dot(UV, dir) / (dir.x + dir.y)))) lấy ở tâm glyph,
         * UV = vị trí trong hộp bao lớp. Bản clone tô phẳng mỗi glyph (không có shader); xem báo cáo.
         */
        _glyph_color: function (L, g, rect, base, grad, start, end, dir, off) {
            if (!grad) return base;
            var px = this._pen(g), ox = g.tilt ? g.x + g.w * 0.5 : g.x;
            var p = rot(px + g.w * 0.5 + off[0], (L.desc - L.asc) * 0.5 + off[1], g.a);
            var u = ((ox + p[0]) - rect.x) / rect.w, v = ((g.y + p[1]) - rect.y) / rect.h;
            var sum = Math.max(dir[0] + dir[1], 0.001);
            return mixC(start, end, clampf((u * dir[0] + v * dir[1]) / sum, 0, 1));
        },
        /** Khung glyph (cocos) đặt ở điểm vẽ / tâm xoay, xoay theo tiếp tuyến. */
        _glyph_box: function (g) {
            var box = new cc.Node();
            box.setCascadeOpacityEnabled(true);
            box.setCascadeColorEnabled(true);
            if (g.tilt) {
                box.setPosition(g.x + g.w * 0.5, this.node.gh - g.y);
                box.setRotation(g.a * 180 / PI);
            } else box.setPosition(g.x, this.node.gh - g.y);
            return box;
        },
        /** Các bản chữ của một lớp vào khung glyph: tâm + vòng bán kính r, dời off (toạ độ Godot, y xuống). */
        _add_copies: function (box, L, g, color, r, off) {
            if (color[3] <= 0) return;
            var font = L.font, base = { t: g.ch, w: font.w || 400, fs: L.fs, c: color, sg: font.sg || 0, ss: font.ss || 0 };
            var px = this._pen(g) + off[0], by = -L.desc - off[1];
            var ol = r > 0 ? strokeLabel(base, r) : null;
            if (ol) {
                ol.setPosition(px - ol._mdOl[0], by - ol._mdOl[1]);
                box.addChild(ol);
                return;
            }
            var offs = [[0, 0]].concat(ringOffsets(r));
            for (var i = 0; i < offs.length; i++) {
                var lab = MDText.segNode(base);
                lab.setPosition(px + offs[i][0], by - offs[i][1]);
                box.addChild(lab);
            }
        },
        /** _draw (:329-337) + _rebuild_paint_layers (:380-398) + GlyphPaintLayer._draw (glyph_paint_layer.gd:24-26). */
        _draw: function () {
            var n = this.node, c = this._cfg(), text = String(n._txt());
            var fsz = this._resolve_font_size(), fnt = this._resolve_font();
            var key = [n.gw, n.gh, text, fsz, fnt.w, fnt.sg, fnt.ss, num(n.P.horizontal_alignment, 0),
                num(n.P.vertical_alignment, 0), JSON.stringify(c)].join('|');
            if (key === this._key) return;
            this._key = key;
            n._setDraw(this._paint(c, text));
        },
        _paint: function (c, text) {
            if (!text || (c.curve_enabled && !c.curve)) return null;           // :560-561
            var L = this._layout(c, text);
            if (!L) return null;
            var self = this, root = new cc.Node();
            root.setCascadeOpacityEnabled(true);
            root.setCascadeColorEnabled(true);
            var split = this._is_split_into_layers(c), layers = [];
            var zero = [0, 0], shR = c.shadow_thickness / 2, olR = c.outline_thickness / 2;
            var kinds = [];
            if (this._shadow_visible(c)) kinds.push(LayerKind.SHADOW);
            if (this._outline_visible(c)) kinds.push(LayerKind.OUTLINE);
            if (c.draw_body) kinds.push(LayerKind.BODY);
            function spec(kind) {
                if (kind === LayerKind.SHADOW) return { r: shR, off: c.shadow_offset, color: c.shadow_color, grad: c.shadow_gradient_enabled,
                    s: c.shadow_gradient_start, e: c.shadow_gradient_end, d: c.shadow_gradient_direction };
                if (kind === LayerKind.OUTLINE) return { r: olR, off: zero, color: c.outline_color, grad: c.outline_gradient_enabled,
                    s: c.outline_gradient_start, e: c.outline_gradient_end, d: c.outline_gradient_direction };
                return { r: 0, off: zero, color: c.body_color, grad: c.gradient_enabled, s: c.gradient_start_color,
                    e: c.gradient_end_color, d: c.gradient_direction };
            }
            function newLayer() {
                var l = new cc.Node();
                l.setCascadeOpacityEnabled(true);
                l.setCascadeColorEnabled(true);
                root.addChild(l);
                return l;
            }
            if (split) {
                // mỗi lớp một nút con (thứ tự SHADOW, OUTLINE, BODY: add_child INTERNAL_MODE_BACK :445), vẽ hết glyph của lớp
                kinds.forEach(function (kind) {
                    var sp = spec(kind), layer = newLayer();
                    var rect = sp.grad ? self._layer_rect(L, sp.r, sp.off) : null;
                    layers.push(layer);
                    L.glyphs.forEach(function (g) {
                        if (!g.ch.replace(/\s/g, '')) return;
                        var box = self._glyph_box(g);
                        self._add_copies(box, L, g, self._glyph_color(L, g, rect, sp.color, sp.grad, sp.s, sp.e, sp.d, sp.off),
                            sp.r, sp.off);
                        layer.addChild(box);
                    });
                });
            } else {
                // paint(self): từng glyph vẽ SHADOW, OUTLINE, BODY liền nhau (:529-531, _paint_glyph :677-701)
                var one = newLayer();
                L.glyphs.forEach(function (g) {
                    if (!g.ch.replace(/\s/g, '')) return;
                    var box = self._glyph_box(g);
                    kinds.forEach(function (kind) {
                        var sp = spec(kind);
                        self._add_copies(box, L, g, sp.color, sp.r, sp.off);
                    });
                    one.addChild(box);
                });
            }
            root._md = { split: split, layers: layers, glyphs: L.glyphs, fs: L.fs };
            root._selfTint = function (sm) {
                if (split) {
                    // nhãn không tự vẽ gì; mỗi lớp mang self_modulate.a = fade của chính nó
                    var a = Math.round(clampf(self._fade(), 0, 1) * 255);
                    root.setColor(cc.color(255, 255, 255));
                    root.setOpacity(255);
                    for (var i = 0; i < layers.length; i++) layers[i].setOpacity(a);
                } else {
                    root.setColor(MDLayout.cc4(sm));
                    root.setOpacity(MDLayout.op(sm));
                }
            };
            return root;
        },
        /** paint / paint_layer (:529-535) để code ngoài vẽ lại. */
        queue_redraw: function () { this._key = null; this.node.invalidateDraw(); }
    };
    MDLayout.script('scripts/module/ui/extensions/single_line_glyph_label.gd', SingleLineGlyphLabel);

    // ================================================================== UnderlineLink (underline_link.gd)
    var UL_BASE_FONT_SIZE = 48, UL_MIN_FONT_SIZE = 26;                            // :10-11
    // Roboto (res/Meowdoku/fonts/Roboto-*.ttf, bảng post): underlinePosition -150, underlineThickness 100, unitsPerEm 2048
    var UL_POS = 150 / 2048, UL_THICK = 100 / 2048;
    function UnderlineLink(node) {
        var self = this;
        this.node = node;
        this._font_size_cap = 0;                                                // :15
        this.text_key = node.P.text_key ? String(node.P.text_key) : '';        // :17-20
        node.onProp = function (p, v) {
            if (p === 'text_key') { self.text_key = v ? String(v) : ''; self._refresh(); }
        };
        var base = hookDraw(node, null, function () {
            var before = this._dr;
            base.call(this);                                                    // vẽ RichTextLabel như thường
            if (this._dr && this._dr !== before) self._add_underlines(this._dr);
        });
    }
    UnderlineLink.prototype = {
        _ready: function () {                                                   // :23-26
            var self = this;
            this.node.P.bbcode_enabled = true;
            this.node.P.scroll_active = false;
            this._refresh();
            this.node.on('resized', function () { self._refresh(); });          // NOTIFICATION_RESIZED :32-34
        },
        set_font_size_cap: function (cap) { this._font_size_cap = Math.max(0, cap); this._refresh(); },   // :38-40
        measure_fit_font_size: function () { return this._compute_fit(UL_BASE_FONT_SIZE); },              // :45-46
        _refresh: function () {                                                 // :49-57
            if (!this.text_key) return;
            var n = this.node;
            n.P.bbcode_enabled = true;
            var display = MDData.tr(this.text_key);
            var upper = this._font_size_cap > 0 ? Math.min(this._font_size_cap, UL_BASE_FONT_SIZE) : UL_BASE_FONT_SIZE;
            n.setProp('theme_override_font_sizes/normal_font_size', this._compute_fit(upper));
            n.setText('[center][u]' + display + '[/u][/center]');
        },
        _compute_fit: function (upper) {                                        // :61-73
            var n = this.node, display = MDData.tr(this.text_key), font = n._font('theme_override_fonts/normal_font');
            var availW = n.gw > 0 ? n.gw : num(n.P.offset_right, 0) - num(n.P.offset_left, 0);
            var fs = upper;
            if (availW > 0) {
                while (fs > UL_MIN_FONT_SIZE) {
                    if (strW(display, font, fs) <= availW - 20.0) break;
                    fs -= 2;
                }
            }
            return fs;
        },
        /**
         * [u] của RichTextLabel (MDLayout bỏ qua thẻ): RichTextLabel._draw_line kẻ draw_line ở chân chữ + underline_position,
         * dày underline_thickness (>= 1), màu chữ với alpha * 0.5. Cả chữ nằm trong [u] (:57) nên gạch mọi dòng.
         */
        _add_underlines: function (root) {
            var n = this.node, L = root._md;
            if (!L || !L.lines.length) return;
            var spec = n._rtlSpec(), va = spec.va || 0, ha = spec.ha || 0, boxW = n.gw, boxH = n.gh;
            var top = va === 1 ? boxH - (boxH - L.h) / 2 : (va === 2 ? L.h : boxH), y = top;
            for (var i = 0; i < L.lines.length; i++) {
                var li = L.info[i], line = L.lines[i];
                var x = ha === 1 ? (boxW - li.w) / 2 : (ha === 2 ? boxW - li.w : 0);
                var bottom = y - li.h;
                if (li.w > 0 && line.length) {
                    var fs = 0, c = line[0].c || WHITE;
                    for (var j = 0; j < line.length; j++) fs = Math.max(fs, line[j].fs || 16);
                    var base = bottom + (MDText.lineH(fs) - MDText.ascent(fs));
                    var th = Math.max(1, UL_THICK * fs);
                    var bar = new cc.LayerColor(cc.color(Math.round(c[0] * 255), Math.round(c[1] * 255), Math.round(c[2] * 255), 255), li.w, th);
                    bar.setOpacity(Math.round(clampf(c[3] * 0.5, 0, 1) * 255));
                    bar.setPosition(x, base - UL_POS * fs - th / 2);
                    bar._mdUnderline = true;
                    if (n._gzv !== undefined) MDLayout.setGZ(bar, n._gzv);
                    root.addChild(bar);
                }
                y = bottom - L.ls;
            }
        }
    };
    MDLayout.script('scripts/module/ui/extensions/underline_link.gd', UnderlineLink);

    // ================================================================== RichTextBreath (rich_text_breath.gd)
    var BREATH_PATH = 'scripts/module/ui/extensions/rich_text_breath.gd';
    /** _process_custom_fx (rich_text_breath.gd:20-37): tỉ lệ s và độ dời ngang của ký tự thứ idx trong nhóm. */
    function breathFx(env, elapsed, idx) {
        var amp = num(env.amp, 0.2), freq = num(env.freq, 2.0), base = num(env.base, 1.0);
        var group = !!env.group, charW = num(env.char_w, 32.0), count = Math.floor(num(env.count, 0));
        var s = base + Math.sin(elapsed * freq) * amp;
        var dx = 0;
        if (group) {
            var anchor = count > 0 ? (count - 1) * 0.5 : 0.0;
            dx = (idx - anchor) * charW * (s - 1.0);
        }
        return { s: s, dx: dx };
    }
    /** Tham số thẻ [breath k=v ...] (bbcode RichTextLabel: số -> số). */
    function breathEnv(tag) {
        var env = {}, re = /([a-z_]+)=("[^"]*"|[^\s\]]+)/gi, m;
        while ((m = re.exec(tag)) !== null) {
            var v = m[2].replace(/^"|"$/g, '');
            env[m[1]] = /^-?\d+(\.\d+)?$/.test(v) ? parseFloat(v) : v;
        }
        return env;
    }
    /** RichTextLabel có custom_effects chứa RichTextBreath: tự vẽ + chạy hiệu ứng (như Godot cài effect lên nhãn). */
    function hasBreath(n) {
        var fx = n.P.custom_effects;
        if (!fx || !fx.length) return false;
        for (var i = 0; i < fx.length; i++) {
            var r = n.res(fx[i]), s = r && r.script ? n.res(r.script) : null;
            if (s && s.path === BREATH_PATH) return true;
        }
        return false;
    }
    /**
     * Gắn hiệu ứng: dựng khối chữ như DRAW.RichTextLabel nhưng đánh dấu đoạn nằm trong [breath] (thẻ chia đoạn ở MDLayout
     * .parseBB), mỗi khung co giãn các đoạn đó quanh tâm dưới (chân chữ). Gốc co giãn từng ký tự quanh gốc glyph và dời
     * (idx - tâm) * char_w * (s - 1); nhóm chữ liền thì tương đương co giãn cả đoạn quanh tâm (lệch < 1 px với amp 0,03).
     */
    function installBreath(n) {
        if (n._mdBreath) return;
        var st = n._mdBreath = { runs: [], elapsed: 0, text: null };
        hookDraw(n, null, function () {
            var spec = this._rtlSpec(), raw = String(this._txt());
            markBreath(spec, raw);
            var key = this.gw + 'x' + this.gh + ':' + JSON.stringify(spec);
            if (this._drKey === key) return;
            this._drKey = key;
            if (raw !== st.text) { st.text = raw; st.elapsed = 0; }         // ItemCustomFX mới: elapsed_time từ 0
            var b = MDText.block(spec, this.gw, this.gh);
            this._setDraw(b);
            st.runs = mapRuns(b, spec);
            this.setProcess(st.runs.length ? function (dt) { tickBreath(n, st, dt); } : null);
        });
        n.invalidateDraw();         // lần vẽ đầu (trước hook) là RichTextLabel thường
    }
    /** Đánh dấu seg trong [breath ...]...[/breath]: thẻ BBCode tách đoạn nên seg nằm trọn trong / ngoài vùng. */
    function markBreath(spec, raw) {
        var re = /\[(\/?)([a-z_]+)((?:=[^\]]*)?[^\]]*)\]/gi, m, plain = 0, last = 0, ranges = [], open = [];
        while ((m = re.exec(raw)) !== null) {
            plain += m.index - last;
            last = re.lastIndex;
            if (m[2].toLowerCase() !== 'breath') continue;
            if (m[1]) { var o = open.pop(); if (o) ranges.push({ a: o.a, b: plain, env: o.env }); }
            else open.push({ a: plain, env: breathEnv(m[3]) });
        }
        if (!ranges.length) return;
        var pos = 0;
        spec.segs.forEach(function (g) {
            var len = g.t.length;
            for (var i = 0; i < ranges.length; i++) {
                if (pos >= ranges[i].a && pos + len <= ranges[i].b && len) { g._breath = ranges[i].env; break; }
            }
            pos += len;
        });
    }
    /** Đi lại vòng dựng của MDText.block để biết nút con nào là đoạn [breath] (cùng thứ tự addChild). */
    function mapRuns(b, spec) {
        var L = b._md, kids = b.getChildren(), k = 0, runs = [];
        if (!L) return runs;
        var budget = spec.visChars >= 0 ? spec.visChars : Infinity;
        if (spec.ratio !== undefined && spec.ratio < 1) {
            var total = 0;
            L.lines.forEach(function (l) { l.forEach(function (g) { total += g.t.length; }); });
            budget = Math.floor(total * Math.max(0, spec.ratio));
        }
        for (var i = 0; i < L.lines.length; i++) {
            var line = L.lines[i];
            for (var j = 0; j < line.length && budget > 0; j++) {
                var g = line[j], t = g.t;
                if (t.length > budget) t = t.substring(0, budget);
                budget -= t.length;
                if (!t.replace(/ /g, '').length) continue;
                var node = kids[k++];
                if (!node || !g._breath) continue;
                var p = node.getPosition(), w = MDText.width(t, g.w, g.fs, g.sg, g.ss);
                runs.push({ n: node, env: g._breath, x: p.x, y: p.y, w: w, s0: node.getScaleX(),
                    base: p.y + (MDText.lineH(g.fs) - MDText.ascent(g.fs)) });
            }
        }
        return runs;
    }
    function tickBreath(n, st, dt) {
        if (!n.isVisibleInTree()) return;                                       // RichTextLabel chỉ cập nhật FX khi hiện
        st.elapsed += dt;
        for (var i = 0; i < st.runs.length; i++) {
            var r = st.runs[i], fx = breathFx(r.env, st.elapsed, 0);
            var px = r.env.group ? r.x + r.w * 0.5 : r.x;                      // nhóm: quanh tâm đoạn; lẻ: quanh gốc
            r.n.setScale(r.s0 * fx.s);
            r.n.setPosition(px + (r.x - px) * fx.s, r.base + (r.y - r.base) * fx.s);
        }
    }
    MDLayout.addReadyHook(function (n) {
        if (n.gType === 'RichTextLabel' && hasBreath(n)) installBreath(n);
    });

    // ================================================================== RollingNumber (rolling_number.gd)
    /** roll(label, from, to, duration = 0.35, fmt = "%d", ease = OUT, trans = QUAD) -> Tween | null (:15-42). */
    function roll(label, from, to, duration, fmt, easeType, transType) {
        if (!label) return null;
        if (duration === undefined) duration = 0.35;
        if (fmt === undefined) fmt = '%d';
        if (easeType === undefined) easeType = MDTween.EASE.OUT;
        if (transType === undefined) transType = MDTween.TRANS.QUAD;
        if (from === to) { label.setText(MDData.fmt(fmt, [to])); return null; }
        killExisting(label);
        var value = { v: from };
        label.setText(MDData.fmt(fmt, [from]));
        var tw = MDTween.create(label);
        // func(v: int): tween_method truyền số thực, tham số int cắt phần lẻ
        tw.tweenMethod(function (v) {
            v = v < 0 ? Math.ceil(v) : Math.floor(v);
            value.v = v;
            label.setText(MDData.fmt(fmt, [v]));
        }, from, to, duration).setEase(easeType).setTrans(transType);
        label._rollingTween = tw;                                               // set_meta(_META_KEY) :37
        tw.on('finished', function () { if (label._rollingTween === tw) label._rollingTween = null; });
        return tw;
    }
    function killExisting(label) {                                              // :45-51
        var old = label && label._rollingTween;
        if (!old) return;
        if (old.isValid()) old.kill();
        label._rollingTween = null;
    }

    return {
        AutoFitLabel: AutoFitLabel, AutoFitRichTextLabel: AutoFitRichTextLabel,
        BalancedRichTextLabel: BalancedRichTextLabel, TabularDigitLabel: TabularDigitLabel,
        SingleLineGlyphLabel: SingleLineGlyphLabel, LayerKind: LayerKind, UnderlineLink: UnderlineLink,
        RichTextBreath: { fx: breathFx, install: installBreath },
        RollingNumber: { roll: roll, kill_existing: killExisting },
        // dùng chung với MDWidgets
        hookText: hookText, hookDraw: hookDraw, isSorted: isSorted, ctlBox: ctlBox, watchVisibility: watchVisibility,
        strW: strW, curveSample: curveSample, deferCall: deferCall, ringOffsets: ringOffsets
    };
})();
