// FILE: src/jsGames/Meowdoku/MDHud.js
/**
 * MDHud — các widget HUD của trang chơi (game_page / daily_game_page / trang thua / popup thưởng công cụ), port từ
 * script view gốc gắn trên node (MDLayout.script):
 *   - thanh tiến độ mèo: cat_progress_bar.gd + cat_progress_slot.gd
 *   - thanh mạng cá: health_bar_base.gd, health_progress_bar.gd, health_mul_bar.gd, life_slot.gd
 *   - hàng công cụ dưới: bottom_tools.gd, tool_button.gd, game_ad_badge.gd (+ ui/extensions/width_only_container.gd
 *     — chỉ game_ad_badge.tscn dùng)
 *   - high_freq_indicator.gd (bản phát hành: tự ẩn) và hint_overlay.gd (lớp gợi ý).
 * Chỉ nhánh của nhóm đối chứng (A/B đóng băng): normal_top_ui 6 (thanh màu, không compact / không chấm xong),
 * dc_costume 0 (không trang phục), prop_position 0, hint_cat 0, no_network_remind 0, fail_ui 0, bản phát hành.
 * Singleton gốc (GameState) đi qua MDHud.setHost({...}). Phương thức giữ tên snake_case gốc (signal .tscn gọi tới).
 */
var MDHud = (function () {
    var P_SLOT = 'scripts/module/game/view/cat_progress_slot.gd';

    // ------------------------------------------------------------------ singleton gốc (tiêm từ trang)
    var _host = {
        /** GameState.get_tool_count(kind) (game_state.gd:1936): số công cụ đang có. */
        get_tool_count: function (kind) { return 0; },
        /** GameState.is_debug_mode() (game_state.gd:2901, dùng ở hint_overlay.gd:99): bản phát hành luôn false. */
        is_debug_mode: function () { return false; }
    };
    /** Ghi đè từng hàm của host (thiếu hàm nào thì giữ mặc định). */
    function setHost(h) {
        if (!h) return;
        for (var k in h) if (h.hasOwnProperty(k) && typeof h[k] === 'function') _host[k] = h[k];
    }

    // ------------------------------------------------------------------ tiện ích
    /** Node thật nếu chỗ giữ lười đã dựng (tham chiếu cũ chuyển tiếp). */
    function live(n) { return n && n.lazy && n.real ? n.real : n; }
    /** Node thật (dựng chỗ giữ nếu cần). */
    function real(n) { return !n ? null : (n.lazy ? n.need() : n); }
    /** Đối tượng script của node (dựng nếu cần). */
    function sob(n) { var r = real(n); return r ? r.sobj : null; }
    /** Nhận node hoặc đối tượng script, trả node (sống). */
    function nodeOf(x) { return live(x && x.gName === undefined && x.node ? x.node : x); }
    function vis(n) { return !!n && n.getProp('visible') !== false; }
    function rgba(c) {
        if (!c) return [1, 1, 1, 1];
        if (c.c) c = c.c;
        return [c[0], c[1], c[2], c[3] === undefined ? 1 : c[3]];
    }
    function v2(v) { return v && v.length === 2 ? [v[0], v[1]] : [v ? v.x : 0, v ? v.y : 0]; }
    function num(v, dv) { return typeof v === 'number' ? v : (dv === undefined ? 0 : dv); }
    /** clampi gốc: tham số int (cắt phần lẻ như GDScript truyền float vào int). */
    function clampi(v, lo, hi) { v = num(v, 0) | 0; return v < lo ? lo : (v > hi ? hi : v); }
    function falses(n) { var a = []; for (var i = 0; i < n; i++) a.push(false); return a; }
    /** Dictionary.has / Array.has. */
    function hasKey(d, k) {
        if (!d) return false;
        if (Array.isArray(d)) return d.indexOf(k) >= 0;
        return Object.prototype.hasOwnProperty.call(d, k);
    }
    /** Dictionary.get(k, mặc định). */
    function dget(d, k, dv) { return hasKey(d, k) ? d[k] : dv; }
    function tr(k) { return typeof MDData !== 'undefined' ? MDData.tr(k) : k; }
    function fmt(s, a) { return typeof MDData !== 'undefined' ? MDData.fmt(s, a) : String(s); }
    /** call_deferred: khung sau (MDUI.after(0)); node đã huỷ thì thôi. */
    function defer(n, fn) {
        if (typeof MDUI === 'undefined' || !MDUI.after) { fn(); return; }
        MDUI.after(0, function () { if (n && n._gdead) return; fn(); });
    }
    /** Đường dẫn .gd của script gắn trên node / chỗ giữ lười (không dựng). */
    function scriptOf(n) {
        if (!n) return null;
        if (n.lazy) {
            if (n.real) return n.real.script;
            var s = n.def.s;
            return s ? (n.sc.R[s.$] || {}).path : null;
        }
        return n.script;
    }
    /**
     * Texture preload() ngoài .tscn (vd fish_full_golden.png): tìm mục {k:'tex'} cùng đường dẫn trong bảng R của scene
     * node; thiếu thì thêm một mục (cách tạm — xem báo cáo: nên có hook MDLayout cho tài nguyên theo đường dẫn).
     */
    function texRes(n, path) {
        path = String(path).replace(/^res:\/\//, '');
        var R = n.sc.R;
        for (var i = 0; i < R.length; i++) if (R[i] && R[i].k === 'tex' && R[i].path === path) return { $: i };
        R.push({ k: 'tex', path: path });
        return { $: R.length - 1 };
    }
    /** Texture2D truyền vào: tài nguyên {$} giữ nguyên, chuỗi đường dẫn -> mục R của scene node. */
    function texOf(v, n) { return typeof v === 'string' ? texRes(n, v) : v; }
    /** Bề ngang Control theo neo + offset (rect có thể chưa tính lại vì bố cục chạy cuối khung). */
    function ctrlW(n) {
        var P = n.P, p = n.gParent, pw = p && p.isControl ? p.gw : MDLayout.view()[0];
        return (num(P.anchor_right) - num(P.anchor_left)) * pw + num(P.offset_right) - num(P.offset_left);
    }

    /**
     * StyleBoxFlat riêng một node (resource_local_to_scene của game_ad_badge.tscn: mỗi instance một bản) — đổi
     * bg_color chỉ node này. Track "X:theme_override_styles/panel:bg_color" (MDAnim) đi qua propSetters của node.
     * Cách tạm: thay _style của riêng node (xem báo cáo — nên có API style override trong MDLayout).
     */
    function baseStyle(n, name) { return MDLayout.Node.prototype._style.call(n, name); }
    function PanelStyle(n) {
        var self = this;
        this.n = n;
        this.base = baseStyle(n, 'panel');
        // StyleBoxFlat mặc định bg_color = Color(0.6, 0.6, 0.6)
        this.bg_color = rgba(this.base && this.base.bg_color ? this.base.bg_color : [0.6, 0.6, 0.6, 1]);
        n._mdPanel = null;
        n._style = function (name) { return name === 'panel' && this._mdPanel ? this._mdPanel : baseStyle(this, name); };
        var ps = n.propSetters || (n.propSetters = {});
        ps['theme_override_styles/panel'] = function (v, sub) {
            if (sub === 'bg_color') { self.set_bg_color(rgba(v)); return; }
            if (sub) return;
            this.P['theme_override_styles/panel'] = v;
            this._mdPanel = null;
            self.base = baseStyle(this, 'panel');
            self.bg_color = rgba(self.base && self.base.bg_color ? self.base.bg_color : [0.6, 0.6, 0.6, 1]);
            this._updMin();
            this.invalidateDraw();
        };
    }
    PanelStyle.prototype.set_bg_color = function (c) {
        var b = this.base, sb = {}, k, cur = this.bg_color;
        c = rgba(c);
        // cùng màu: không dựng lại phần vẽ (track bg_color của NetworkChange giữ nguyên màu phần lớn thời gian)
        if (cur && c[0] === cur[0] && c[1] === cur[1] && c[2] === cur[2] && c[3] === cur[3]) return;
        this.bg_color = c;
        if (!b) return;
        for (k in b) if (b.hasOwnProperty(k)) sb[k] = b[k];
        sb.bg_color = { c: this.bg_color.slice() };
        this.n._mdPanel = sb;          // object mới mỗi lần: drawStyle dựng lại phần vẽ
        this.n.invalidateDraw();
    };

    // ------------------------------------------------------------------ cat_progress_slot.gd
    var COSTUME_DEFAULT_ID = 1;                                            // costume_catalog.gd:26
    var COSTUME_TRIAL_IDS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15];   // costume_catalog.gd:32
    /** CostumeCatalog.is_valid (costume_catalog.gd:62-63). */
    function costumeValid(id) { return id === COSTUME_DEFAULT_ID || COSTUME_TRIAL_IDS.indexOf(id) >= 0; }

    var DESIGN_TINT = [0.9490196, 0.89411765, 0.84313726, 1.0];          // cat_progress_slot.gd:96
    var COLORED_SILHOUETTE_ALPHA = 1.0;   // PANDOKU D: ô màu đậm như mockup (gốc 0,5)                                    // :105
    var COLORED_BASE_DESIGN_SIZE = [76.0, 77.0];                          // :133
    var COLORED_BASE_DESIGN_SLOT = 66.0;                                   // :134
    var COLORED_BASE_SCALE = 0.755;                                        // :146
    var COLORED_BASE_WIDTH_RATIO = COLORED_BASE_DESIGN_SIZE[0] / COLORED_BASE_DESIGN_SLOT * COLORED_BASE_SCALE;   // :149
    var COLORED_BASE_HEIGHT_RATIO = COLORED_BASE_DESIGN_SIZE[1] / COLORED_BASE_DESIGN_SLOT * COLORED_BASE_SCALE;  // :153
    var FACE_POP_OVERSHOOT = 1.2, FACE_POP_UP_SEC = 0.13, FACE_POP_DOWN_SEC = 0.22;    // :327-329

    function CatProgressSlot(node) {
        this.node = node;
        this._was_revealed = false;
        this._face_pop_tween = null;
        this._done_dot_on = false;
        this._costume_id = COSTUME_DEFAULT_ID;
        this._costume_on = false;
        this._costume_last_colored = false;
    }
    CatProgressSlot.prototype = {
        // cat_progress_slot.gd:58-83 (@onready)
        _ready: function () {
            var n = this.node;
            this._color_base = n.find('ColorBase');
            this._silhouette = n.find('Silhouette');
            this._face = n.find('Face');
            this._color_face = n.find('ColorFace');
            this._costume_cat_icon = n.find('CostumeCat');
            this._dot_root = n.find('CatDotRoot');
            this._dot = n.find('CatDotRoot/CatDot');
        },
        /** cat_progress_slot.gd:163-209 */
        apply_state: function (revealed, tint, colored_mode) {
            revealed = !!revealed; colored_mode = !!colored_mode;
            if (this._silhouette) {
                this._silhouette.setVisibleG(!revealed && !colored_mode);
                this._silhouette.setProp('modulate', { c: rgba(tint) });
            }
            if (this._color_base) {
                this._color_base.setVisibleG(colored_mode);   // PANDOKU D: ô màu vẫn nằm dưới mặt gấu (gốc && !revealed)
                this._color_base.setProp('modulate', { c: rgba(tint) });
            }
            if (this._dot_root) {
                this._dot_root.setVisibleG(revealed && this._done_dot_on);
                if (this._dot && this._done_dot_on) this._dot.setProp('modulate', { c: rgba(tint) });
            }
            this._costume_last_colored = colored_mode;
            this._apply_cat_face_layers(revealed, colored_mode);
            if (colored_mode) this._layout_colored_layers();
            var newly_revealed = revealed && !this._was_revealed;
            if (newly_revealed) {
                // nhánh CostumeIcon / spine trang phục (:200-204) chỉ khi dc_costume bật — đối chứng không vào
                this._play_face_pop(colored_mode ? this._color_face : this._face);
            } else if (!revealed) {
                this._reset_face_scale();
            }
            this._was_revealed = revealed;
        },
        /** :216-219 */
        set_done_dot_mode: function (on) {
            this._done_dot_on = !!on;
            if (this._dot_root) this._dot_root.setVisibleG(this._done_dot_on && this._was_revealed);
        },
        /** :234-244 — lớp nền / mặt màu to hơn ô theo tỉ lệ thiết kế (76x77 trên ô 66, scale 0.755). */
        _layout_colored_layers: function () {
            var sz = this.node.getProp('size');
            var grow_x = (COLORED_BASE_WIDTH_RATIO - 1.0) * 0.5 * sz[0];
            var grow_y = (COLORED_BASE_HEIGHT_RATIO - 1.0) * 0.5 * sz[1];
            var layers = [this._color_base, this._color_face];
            for (var i = 0; i < layers.length; i++) {
                var l = layers[i];
                if (!l) continue;
                l.setProp('offset_left', -grow_x);
                l.setProp('offset_right', grow_x);
                l.setProp('offset_top', -grow_y);
                l.setProp('offset_bottom', grow_y);
            }
        },
        /** :250-263 — mặt mèo bật ra: scale 0 -> 1.2 (0.13 s) -> 1 (0.22 s), QUAD OUT. */
        _play_face_pop: function (target) {
            target = live(target);
            if (!target) return;
            if (this._face_pop_tween && this._face_pop_tween.isValid()) this._face_pop_tween.kill();
            target.setProp('scale', [0, 0]);
            var tw = MDTween.create(this.node);
            tw.tweenProperty(target, 'scale', [FACE_POP_OVERSHOOT, FACE_POP_OVERSHOOT], FACE_POP_UP_SEC)
                .setEase(MDTween.EASE.OUT).setTrans(MDTween.TRANS.QUAD);
            tw.tweenProperty(target, 'scale', [1, 1], FACE_POP_DOWN_SEC)
                .setEase(MDTween.EASE.OUT).setTrans(MDTween.TRANS.QUAD);
            this._face_pop_tween = tw;
        },
        /** :271-283 (spine trang phục không có ở đối chứng) */
        _reset_face_scale: function () {
            if (this._face_pop_tween && this._face_pop_tween.isValid()) this._face_pop_tween.kill();
            if (this._face) this._face.setProp('scale', [1, 1]);
            if (this._color_face) this._color_face.setProp('scale', [1, 1]);
            if (this._costume_cat_icon) this._costume_cat_icon.setProp('scale', [1, 1]);
        },
        /** :349-352 */
        set_cat_costume: function (costume_id, use_costume) {
            this._costume_id = costume_id;
            this._costume_on = !!use_costume;
            this._apply_cat_face_layers(this._was_revealed, this._costume_last_colored);
        },
        /**
         * :361-389. Trang phục chỉ thay mặt mèo khi dc_costume.has_costume() (base_game_page.gd:3786-3787) — đối chứng
         * luôn false; nhánh CostumeIcon.texture_for / SpineSprite CostumeSkin không port nên coi như không thay.
         */
        _apply_cat_face_layers: function (revealed, colored_mode) {
            var costume_takes_over = false;
            if (this._face) this._face.setVisibleG(revealed && !colored_mode && !costume_takes_over);
            if (this._color_face) this._color_face.setVisibleG(colored_mode && revealed && !costume_takes_over);
            if (this._costume_cat_icon) this._costume_cat_icon.setVisibleG(false);
        }
    };

    // ------------------------------------------------------------------ cat_progress_bar.gd
    var MAX_SLOTS = 12;                                                    // cat_progress_bar.gd:23
    // PANDOKU: viên đầu gấu mockup (đầu ~75 đv = 87 % ô 86, bước 94, lề 28); gốc 66 / 62 / 24 / 2
    // PANDOKU D: ô màu 73 (= ô 84 x ColorBase), bước 80, lề 24,5 -> dải 8 ô = 689 như mockup
    var DESIGN_SLOT = 84.0, DESIGN_SLOT_DENSE = 78.0, DESIGN_PADDING = 24.5, DESIGN_SLOT_GAP = -4.0;   // :43-53
    var DESIGN_PITCH = DESIGN_SLOT + DESIGN_SLOT_GAP;                     // :56
    var DESIGN_MAX_BAR_WIDTH_MAIN = 700.0;   // PANDOKU D: 1035 (cụm) - 333 (bánh bao) + lề; gốc 760    // :63

    function CatProgressBar(node) {
        this.node = node;
        this._slots = [];
        this._total = 0;
        this._tints = [];
        this._revealed = [];
        this._cat_costume_id = COSTUME_DEFAULT_ID;
        this._cat_costume_on = false;
        this._colored = false;
        // compact (normal_top_ui 10, setup_compact / update_compact / restore_compact :367-521) không port; cờ giữ lại
        // vì base_game_page.gd:7245 đọc
        this._compact = false;
    }
    /** :136-153 — cỡ ô / bước / lề theo số ô; max_bar_width <= 0 (trang daily) = không giới hạn. */
    CatProgressBar.solve_metrics = function (total, max_bar_width) {
        var count = clampi(total, 1, MAX_SLOTS);
        var ideal_width = DESIGN_SLOT + DESIGN_PITCH * (count - 1) + DESIGN_PADDING * 2.0;
        if (max_bar_width <= 0.0 || ideal_width <= max_bar_width) {
            return { slot: [DESIGN_SLOT, DESIGN_SLOT], pitch: DESIGN_PITCH, padding: DESIGN_PADDING };
        }
        var content_width = max_bar_width - DESIGN_PADDING * 2.0;
        var pitch = DESIGN_PITCH;
        if (count > 1) pitch = (content_width - DESIGN_SLOT_DENSE) / (count - 1);
        return { slot: [DESIGN_SLOT_DENSE, DESIGN_SLOT_DENSE], pitch: pitch, padding: DESIGN_PADDING };
    };
    /**
     * :168-181 — region_order: mảng id vùng theo thứ tự ô; regions_with_cat: Dictionary (object khoá id) hoặc mảng id;
     * region_color_getter(reg) -> Color [r, g, b, a]. Trả {total, tints: [[r,g,b,0.5]...], revealed: [bool]}.
     */
    CatProgressBar.build_snapshot = function (region_order, regions_with_cat, region_color_getter, with_tints) {
        var tints = [], revealed = [];
        for (var i = 0; i < region_order.length; i++) {
            var reg = region_order[i];
            revealed.push(hasKey(regions_with_cat, reg));
            if (!with_tints) continue;
            var tint = rgba(region_color_getter(reg)).slice();
            tint[3] = COLORED_SILHOUETTE_ALPHA;
            tints.push(tint);
        }
        return { total: region_order.length, tints: tints, revealed: revealed };
    };
    CatProgressBar.prototype = {
        _ready: function () { this._collect_slots(); },
        // use_soft_shadow (:242-255) chỉ trang thua khi fail_ui hiện thanh — đối chứng ẩn thanh, không port
        /** :257-263 — con mang script cat_progress_slot.gd (node hoặc chỗ giữ lười). */
        _collect_slots: function () {
            if (this._slots.length) return;
            var ch = this.node.gChildren;
            for (var i = 0; i < ch.length; i++) if (scriptOf(ch[i]) === P_SLOT) this._slots.push(ch[i]);
        },
        /** :275-297 — slot_px [w, h]; bề ngang thanh = nội dung + 2 lề, ô căn giữa dọc. */
        setup: function (total, slot_px, pitch, padding) {
            this._collect_slots();
            this._compact = false;
            this._total = clampi(total, 0, MAX_SLOTS);
            this._revealed = falses(this._total);
            var sp = v2(slot_px), n = this.node;
            var content_w = sp[0] + pitch * Math.max(this._total - 1, 0);
            var left = padding;
            n.setProp('size:x', content_w + padding * 2.0);
            var top = (n.getProp('size')[1] - sp[1]) * 0.5;
            for (var i = 0; i < this._slots.length; i++) {
                var slot = live(this._slots[i]), in_use = i < this._total;
                slot.setVisibleG(in_use);
                if (!in_use) continue;
                slot = live(slot);
                slot.setProp('size', [sp[0], sp[1]]);
                slot.setProp('position', [left + pitch * i, top]);
            }
            this._refresh();
        },
        /** :307-313 */
        set_cat_costume: function (costume_id, use_costume) {
            this._cat_costume_id = costumeValid(costume_id) ? costume_id : COSTUME_DEFAULT_ID;
            this._cat_costume_on = !!use_costume;
            this._collect_slots();
            for (var i = 0; i < this._slots.length; i++) {
                var s = sob(this._slots[i]);
                if (s) s.set_cat_costume(this._cat_costume_id, this._cat_costume_on);
            }
        },
        /** :318-320 */
        set_colored_mode: function (colored) { this._colored = !!colored; this._refresh(); },
        /** :325-328 */
        set_done_dot_mode: function (on) {
            this._collect_slots();
            for (var i = 0; i < this._slots.length; i++) {
                var s = sob(this._slots[i]);
                if (s) s.set_done_dot_mode(on);
            }
        },
        /** :332-334 — tints: mảng Color [r, g, b, a]. */
        set_tints: function (tints) { this._tints = tints || []; this._refresh(); },
        /** :337-342 */
        set_revealed: function (flags) {
            this._revealed = falses(this._total);
            var m = Math.min(flags.length, this._total);
            for (var i = 0; i < m; i++) this._revealed[i] = !!flags[i];
            this._refresh();
        },
        /** :345-351 */
        set_revealed_count: function (count) {
            this._revealed = falses(this._total);
            var lit = clampi(count, 0, this._total);
            for (var i = 0; i < lit; i++) this._revealed[i] = true;
            this._refresh();
        },
        /** :353-357 */
        _refresh: function () {
            for (var i = 0; i < this._total; i++) {
                if (i >= this._slots.length) break;
                var s = sob(this._slots[i]);
                if (s) s.apply_state(this._revealed[i], this._tint_for(i), this._colored);
            }
        },
        /** :359-362 */
        _tint_for: function (i) {
            if (this._colored && i < this._tints.length) return rgba(this._tints[i]);
            return DESIGN_TINT.slice();
        }
    };
    CatProgressBar.MAX_SLOTS = MAX_SLOTS;
    CatProgressBar.DESIGN_SLOT = DESIGN_SLOT;
    CatProgressBar.DESIGN_SLOT_DENSE = DESIGN_SLOT_DENSE;
    CatProgressBar.DESIGN_PADDING = DESIGN_PADDING;
    CatProgressBar.DESIGN_SLOT_GAP = DESIGN_SLOT_GAP;
    CatProgressBar.DESIGN_PITCH = DESIGN_PITCH;
    CatProgressBar.DESIGN_MAX_BAR_WIDTH_MAIN = DESIGN_MAX_BAR_WIDTH_MAIN;
    // thanh liền bảng (experiment) — trang đọc để vẽ tab trên viền bảng (base_game_page.gd:6984-6989)
    CatProgressBar.ADJACENT_SLOT = 68.0;                                   // :80
    CatProgressBar.ADJACENT_PITCH = 69.0;                                  // :97
    CatProgressBar.ADJACENT_PADDING = 56.0;                                // :104
    CatProgressBar.ADJACENT_BG_SIDE_INSET = 30.0;                          // :115
    CatProgressBar.ADJACENT_BG_TOP_CORNER_RADIUS = 40.0;                   // :118
    CatProgressBar.ADJACENT_BG_FILLET_RADIUS = 30.0;                       // :121
    CatProgressBar.ADJACENT_BG_FILLET_BASELINE_Y = 78.5;                   // :127
    CatProgressSlot.DESIGN_TINT = DESIGN_TINT;
    CatProgressSlot.COLORED_SILHOUETTE_ALPHA = COLORED_SILHOUETTE_ALPHA;
    CatProgressSlot.FACE_POP_OVERSHOOT = FACE_POP_OVERSHOOT;
    CatProgressSlot.FACE_POP_UP_SEC = FACE_POP_UP_SEC;
    CatProgressSlot.FACE_POP_DOWN_SEC = FACE_POP_DOWN_SEC;

    // ------------------------------------------------------------------ life_slot.gd
    var GOLDEN_FULL_TEX = 'assets/sprites/game/fish_full_golden.png';     // life_slot.gd:51

    function LifeSlot(node) {
        this.node = node;
        this._anim = null;
        this._is_lost = false;
        this._full_tex_before_golden = null;
    }
    LifeSlot.prototype = {
        _ready: function () { this._anim = this.node.find('AnimationPlayer'); },     // :14
        _player: function () { return this._anim ? real(this._anim).anim() : null; },
        /** :19-20 */
        mark_lost: function () { this._is_lost = true; },
        /** :23-27 — RESET rồi nhảy tới cuối (áp trạng thái đầy). */
        show_alive: function () {
            this._is_lost = false;
            var p = this._player();
            if (p) {
                p.play('RESET');
                p.seek(p.length(), true);
            }
        },
        /** :37-46 — silent + có "Disappear": mờ dần (cá bay đi); không thì "Appear" (cá vỡ). !animate: tới cuối luôn. */
        show_lost: function (animate, silent) {
            var p = this._player();
            if (!p) return;
            if (!animate && this._is_lost) return;
            this._is_lost = true;
            var anim_name = silent && p.has('Disappear') ? 'Disappear' : 'Appear';
            p.play(anim_name);
            if (!animate) p.seek(p.length(), true);
        },
        /** :73-92 — cá vàng: hiện GoldenFish, ẩn Star_3 / Star_4, đổi ảnh Full (nhớ ảnh cũ để trả lại). */
        set_golden: function (is_golden) {
            var n = this.node;
            is_golden = !!is_golden;
            var golden = n.find('Content/FishFull/GoldenFish');
            if (golden) golden.setVisibleG(is_golden);
            var normals = ['Content/FishFull/Star_3', 'Content/FishFull/Star_4'];
            for (var i = 0; i < normals.length; i++) {
                var nm = n.find(normals[i]);
                if (nm) nm.setVisibleG(!is_golden);
            }
            var full = n.find('Content/FishFull/Full');
            if (!full) return;
            if (is_golden) {
                if (this._full_tex_before_golden === null) this._full_tex_before_golden = full.getProp('texture');
                full.setProp('texture', texRes(full, GOLDEN_FULL_TEX));
            } else if (this._full_tex_before_golden !== null) {
                full.setProp('texture', this._full_tex_before_golden);
                this._full_tex_before_golden = null;
            }
        },
        /** :98-101 */
        play_revive: function () {
            var a = this.node.find('AnimLifePlus');
            var p = a ? real(a).anim() : null;
            if (p && p.has('Revive')) p.play('Revive');
        },
        /** :105-107 */
        play_collect: function () {
            var p = this._player();
            if (p && p.has('Collect')) p.play('Collect');
        },
        /** :121-123 */
        play_lost_bounce: function () {
            var p = this._player();
            if (p && p.has('Appear_2')) p.play('Appear_2');
        }
    };
    /** "slot is LifeSlot" -> đối tượng script (dựng nếu cần), không thì null. */
    function lifeSlotOf(x) {
        var n = nodeOf(x);
        if (!n || n._gdead) return null;
        var o = sob(n);
        return o instanceof LifeSlot ? o : null;
    }

    // ------------------------------------------------------------------ health_bar_base.gd
    function HealthBarBase(node) {
        this.node = node;
        this._flight_hidden_slots = [];        // health_bar_base.gd:28
    }
    HealthBarBase.prototype = {
        refresh: function (_lives) {},                                     // :33
        animate_lost: function (_index, _lives_after) {},                  // :39
        apply_kind: function (_is_golden) {},                              // :45
        /** :50 — mảng NODE ô cá (Control). */
        slots: function () { return []; },
        /** :55-59 */
        slot_at: function (index) {
            var all = this.slots();
            if (index < 0 || index >= all.length) return null;
            return all[index];
        },
        /** :64-68 */
        revive_all: function () {
            var all = this.slots();
            for (var i = 0; i < all.length; i++) {
                var ls = lifeSlotOf(all[i]);
                if (ls) ls.play_revive();
            }
        },
        /** :75-83 — ô cá bay đi: LifeSlot thì show_lost(không anim, silent), khác thì ẩn; nhớ để trả lại. */
        mark_slot_lost_for_flight: function (slot, silent) {
            slot = nodeOf(slot);
            if (!slot || slot._gdead) return;
            var ls = lifeSlotOf(slot);
            if (ls) ls.show_lost(false, !!silent);
            else slot.setVisibleG(false);
            if (this._flight_hidden_slots.indexOf(slot) < 0) this._flight_hidden_slots.push(slot);
        },
        /** :87-94 */
        restore_hidden_slots: function () {
            var list = this._flight_hidden_slots;
            for (var i = 0; i < list.length; i++) {
                var slot = live(list[i]);
                if (!slot || slot._gdead) continue;
                slot.setVisibleG(true);
                var ls = lifeSlotOf(slot);
                if (ls) ls.show_alive();
            }
            this._flight_hidden_slots = [];
        }
    };

    // ------------------------------------------------------------------ health_progress_bar.gd (3 ô cá)
    function HealthProgressBar(node) {
        HealthBarBase.call(this, node);
        this._life_slot_home_x = 0.0;              // health_progress_bar.gd:19-23
        this._life_slot_home_x_valid = false;
        this._life_slot_single_active = false;
    }
    HealthProgressBar.prototype = Object.create(HealthBarBase.prototype);
    HealthProgressBar.prototype.constructor = HealthProgressBar;
    HealthProgressBar.prototype._ready = function () {                     // :14-16
        this._slot1 = this.node.find('LifeSlot');
        this._slot2 = this.node.find('LifeSlot2');
        this._slot3 = this.node.find('LifeSlot3');
    };
    /** :26-27 */
    HealthProgressBar.prototype.slots = function () { return [live(this._slot1), live(this._slot2), live(this._slot3)]; };
    /** :30-39 — i < lives: đầy; còn lại: mất (không anim). */
    HealthProgressBar.prototype.refresh = function (lives) {
        var all = this.slots();
        for (var i = 0; i < all.length; i++) {
            var slot = lifeSlotOf(all[i]);
            if (!slot) continue;
            if (i < lives) slot.show_alive();
            else slot.show_lost(false);
        }
    };
    /** :42-45 */
    HealthProgressBar.prototype.animate_lost = function (index, _lives_after) {
        var slot = lifeSlotOf(this.slot_at(index));
        if (slot) slot.show_lost(true);
    };
    /** :48-53 */
    HealthProgressBar.prototype.apply_kind = function (is_golden) {
        var all = this.slots();
        for (var i = 0; i < all.length; i++) {
            var s = all[i] ? sob(all[i]) : null;
            if (s && typeof s.set_golden === 'function') s.set_golden(is_golden);
        }
        this._apply_single_center(!!is_golden);
    };
    /** :66-94 — cá vàng: một ô, dời ô 1 vào chỗ ô 2 (giữa); thôi thì trả về x cũ. */
    HealthProgressBar.prototype._apply_single_center = function (single) {
        var s1 = live(this._slot1), s2 = live(this._slot2), s3 = live(this._slot3);
        if (single && !this._life_slot_single_active && s1) {
            this._life_slot_home_x = s1.getProp('position')[0];
            this._life_slot_home_x_valid = true;
        }
        this._life_slot_single_active = single;
        if (s1) s1.setVisibleG(true);
        if (s2) s2.setVisibleG(!single);
        if (s3) s3.setVisibleG(!single);
        if (!s1) return;
        if (single) {
            if (s2) s1.setProp('position:x', s2.getProp('position')[0]);
        } else if (this._life_slot_home_x_valid) {
            s1.setProp('position:x', this._life_slot_home_x);
        }
    };

    // ------------------------------------------------------------------ health_mul_bar.gd (một ô + "xN")
    var INF_DISPLAY = 99;                                                  // health_mul_bar.gd:20
    function HealthMulBar(node) {
        HealthBarBase.call(this, node);
        this._last_shown = -1;                 // :30
    }
    HealthMulBar.prototype = Object.create(HealthBarBase.prototype);
    HealthMulBar.prototype.constructor = HealthMulBar;
    HealthMulBar.prototype._ready = function () {                          // :26-27
        this._slot = this.node.find('HeartBg/LifeSlot');
        this._count_label = this.node.find('HeartBg/Label');
    };
    HealthMulBar.prototype.slots = function () { return [live(this._slot)]; };          // :33-34
    /** :37-39 */
    HealthMulBar.prototype.refresh = function (lives) {
        this._count_label.setText(fmt('x%d', [lives]));
        this._last_shown = lives;
    };
    /** :44-48 */
    HealthMulBar.prototype.animate_lost = function (_index, lives_after) {
        if (lives_after === undefined || lives_after === null) lives_after = -1;
        if (lives_after >= 0) this.refresh(lives_after);
        var ls = lifeSlotOf(this._slot);
        if (ls) ls.play_lost_bounce();
    };
    HealthMulBar.prototype.apply_kind = function (_is_golden) {};          // :52-53
    HealthMulBar.INF_DISPLAY = INF_DISPLAY;
    HealthMulBar._PULSE_SCALE = 1.25;                                      // :23 (không dùng trong script)
    HealthMulBar._PULSE_SEC = 0.18;                                        // :24

    // ------------------------------------------------------------------ width_only_container.gd
    /**
     * Container chỉ tính bề ngang (ui/extensions/width_only_container.gd:25-44): min = [max min.x con hiện, 0]; xếp mỗi
     * con hiện phủ ngang, cao = max(cao mình, min.y con), căn giữa dọc. Engine coi "Container" là container không xếp
     * con — thay _containerMin / layoutTree của riêng node (cách tạm, xem báo cáo).
     */
    function WidthOnlyContainer(node) {
        this.node = node;
        var self = this;
        node._containerMin = function () { return self._get_minimum_size(); };
        node.layoutTree = function () { self._layout_tree(); };
    }
    WidthOnlyContainer.prototype = {
        _kids: function () {
            var out = [], ch = this.node.gChildren;
            for (var i = 0; i < ch.length; i++) {
                var c = ch[i];
                if (!c.lazy && c.isControl && !c.isLayer && c.gvis) out.push(c);
            }
            return out;
        },
        /** :25-30 */
        _get_minimum_size: function () {
            var width = 0.0, kids = this._kids();
            for (var i = 0; i < kids.length; i++) width = Math.max(width, kids[i].minSize()[0]);
            return [width, 0.0];
        },
        /** :36-44 — NOTIFICATION_SORT_CHILDREN (khi có lý do xếp lại: _sortQ của engine). */
        _sort_children: function () {
            var n = this.node, kids = this._kids();
            for (var i = 0; i < kids.length; i++) {
                var c = kids[i];
                var child_height = Math.max(n.gh, c.minSize()[1]);
                n._fit(c, 0.0, (n.gh - child_height) * 0.5, n.gw, child_height);
            }
        },
        _layout_tree: function () {
            var n = this.node;
            if (n._sortQ) { n._sortQ = false; this._sort_children(); }
            for (var i = 0; i < n.gChildren.length; i++) {
                var c = n.gChildren[i];
                if (c.lazy) continue;
                if (c.isControl && !c.isLayer && !c.gvis) c._anchorLayout();     // con ẩn: script gốc không xếp
                c.layoutTree();
            }
            n._refreshDraw();
        }
    };

    // ------------------------------------------------------------------ game_ad_badge.gd
    var AdState = { NONE: 0, AD: 1, ICON_WITH_AD: 2, FREE: 3, ON: 4, NO_NETWORK: 5 };   // game_ad_badge.gd:34
    var NO_NET_BG_COLOR = [0.4392157, 0.4392157, 0.4392157, 1];           // :18
    var ANIM_TO_NO_NET = 'NetworkChange1', ANIM_TO_AD = 'NetworkChange2';  // :23-24

    function GameAdBadge(node) {
        this.node = node;
        this._state = AdState.NONE;            // :35
        this._style = null;                    // :48
        this._bg_color_normal = [1, 1, 1, 1];  // :51
    }
    GameAdBadge.prototype = {
        /** :54-59 */
        _ready: function () {
            var n = this.node;
            this._ad_icon = n.find('GreenRoot/Wrap/HBoxContainer/ADIcon');
            this._ad_icon2 = n.find('GreenRoot/Wrap/HBoxContainer/ADIcon2');
            this._ad_icon3 = n.find('GreenRoot/Wrap/HBoxContainer/ADIcon3');
            this._no_net_icon = n.find('GreenRoot/Wrap/HBoxContainer/NoNetIcon');
            this._ad_tag = n.find('GreenRoot/Wrap/HBoxContainer/ADTag');
            this._root = n.find('GreenRoot');
            this._anim = n.find('AnimationPlayer');
            var root = real(this._root);
            var base = root ? baseStyle(root, 'panel') : null;
            if (base && base.k === 'sbf') {
                this._style = new PanelStyle(root);
                this._bg_color_normal = this._style.bg_color.slice();
            }
            // _assert_gray_matches_animation (:65-82): chỉ bản debug (OS.has_feature("rel") thì về ngay) — bỏ
            this.show_ad();
        },
        _player: function () { return this._anim ? real(this._anim).anim() : null; },
        /** :94-105 */
        _reset_all: function () {
            var p = this._player();
            if (p && p.isPlaying()) p.stop();
            this._ad_icon.setVisibleG(false);
            this._ad_icon2.setVisibleG(false);
            this._ad_icon3.setVisibleG(false);
            this._no_net_icon.setVisibleG(false);
            this._ad_tag.setVisibleG(false);
            this._root.setProp('scale', [1, 1]);
            this._root.setProp('modulate', { c: [1, 1, 1, 1] });
            if (this._style) this._style.set_bg_color(this._bg_color_normal);
        },
        /** :126-130 — ghim bề ngang viên thuốc = min hiện tại (chữ Free / ON / AD không co giãn khi đổi). */
        _pin_pill_width: function () {
            var r = live(this._root);
            if (!r) return;
            r.setProp('custom_minimum_size:x', 0.0);
            r.setProp('custom_minimum_size:x', real(r).minSize()[0]);
        },
        /** :134-137 */
        _release_pill_width: function () {
            var r = live(this._root);
            if (!r) return;
            r.setProp('custom_minimum_size:x', 0.0);
        },
        /** :146-157 — animated + đang mất mạng: chạy NetworkChange2 thay cho đặt thẳng. */
        show_ad: function (animated) {
            if (this._state === AdState.AD) return;
            var from_no_net = this._state === AdState.NO_NETWORK;
            this._state = AdState.AD;
            var self = this;
            defer(this.node, function () { self._release_pill_width(); });
            if (animated && from_no_net && this._play_switch(ANIM_TO_AD)) return;
            this._reset_all();
            this._ad_icon.setVisibleG(true);
        },
        /** :159-168 */
        show_icon_with_ad: function () {
            if (this._state === AdState.ICON_WITH_AD) return;
            this._state = AdState.ICON_WITH_AD;
            this._reset_all();
            this._ad_icon2.setVisibleG(true);
            this._ad_tag.setText('AD');
            this._ad_tag.setVisibleG(true);
            var self = this;
            defer(this.node, function () { self._pin_pill_width(); });
        },
        /** :171-178 */
        show_free: function () {
            if (this._state === AdState.FREE) return;
            this._state = AdState.FREE;
            this._reset_all();
            this._ad_tag.setVisibleG(true);
            this._ad_tag.setText('Free');
            var self = this;
            defer(this.node, function () { self._pin_pill_width(); });
        },
        /** :185-192 */
        show_on: function () {
            if (this._state === AdState.ON) return;
            this._state = AdState.ON;
            this._reset_all();
            this._ad_tag.setVisibleG(true);
            this._ad_tag.setText('ON');
            var self = this;
            defer(this.node, function () { self._pin_pill_width(); });
        },
        /**
         * :204-216 — nền xám + biểu tượng mất mạng. Chỉ tới được khi no_network_remind bật (base_game_page.gd:938-985);
         * đối chứng luôn _set_ad_badge(false). NoNetIcon là .svg (engine chưa vẽ được).
         */
        show_no_network: function (animated) {
            if (this._state === AdState.NO_NETWORK) return;
            var from_ad = this._state === AdState.AD;
            this._state = AdState.NO_NETWORK;
            var self = this;
            defer(this.node, function () { self._release_pill_width(); });
            if (animated && from_ad && this._play_switch(ANIM_TO_NO_NET)) return;
            this._reset_all();
            this._no_net_icon.setVisibleG(true);
            if (this._style) this._style.set_bg_color(NO_NET_BG_COLOR);
        },
        /** :229-233 */
        _play_switch: function (anim_name) {
            var p = this._player();
            if (!p || !p.has(anim_name)) return false;
            p.play(anim_name);
            return true;
        }
    };
    GameAdBadge.State = AdState;
    GameAdBadge._NO_NET_BG_COLOR = NO_NET_BG_COLOR;

    // ------------------------------------------------------------------ tool_button.gd
    var ToolState = { NO_TOOL: 0, HAS_TOOL: 1, FREE: 2 };                 // tool_button.gd:8

    function ToolButton(node) {
        this.node = node;
        var P = node.P;
        // @export (tool_button.gd:10-43): giá trị trong .tscn
        this._icon_tex = P.icon_tex !== undefined ? P.icon_tex : null;
        this._label_text = P.label_text !== undefined ? String(P.label_text) : '';
        this._state = typeof P.state === 'number' ? P.state : ToolState.NO_TOOL;
        this._badge_count = typeof P.badge_count === 'number' ? P.badge_count : 0;
        this._show_badge = P.show_badge !== false;
        this._ad_unavailable = false;          // :55
        this._animate_badge_switch = false;    // :64
        this._locked = false;                  // :69
        this._base_scale = [1, 1];             // :72
        this._selected = false;                // :192
        this._ready_done = false;              // is_node_ready()
    }
    ToolButton.prototype = {
        /** :74-84 */
        _ready: function () {
            var n = this.node, self = this;
            this._ready_done = true;
            if (this._icon_tex !== null && this._icon_tex !== undefined) this._apply_icon(this._icon_tex);
            n.find('ToolLabel').setText(this._label_text);
            n.find('ToolLabelObtain').setText(this._label_text);
            this._refresh();
            this._base_scale = [n.gsx, n.gsy];
            var hit = n.find('Hit');
            if (hit) {
                hit.on('button_down', function () { if (typeof MDUI !== 'undefined') MDUI.pressScale(self.node, self._base_scale); });
                hit.on('button_up', function () { if (typeof MDUI !== 'undefined') MDUI.releaseScale(self.node, self._base_scale); });
            }
        },
        /** setter icon_tex (:11-16): ba ToolIcon (thường / nhận / khoá). */
        _apply_icon: function (v) {
            var n = this.node, paths = ['Control/ToolIcon', 'ControlObtain/ToolIcon', 'Locked/ToolIcon'];
            for (var i = 0; i < paths.length; i++) {
                var ic = n.find(paths[i]);
                if (ic) ic.setProp('texture', v === null || v === undefined ? null : texOf(v, ic));
            }
        },
        /** :86-87 (Hit.pressed nối trong tool_button.tscn) */
        _on_hit_pressed: function () { this.node.emit('pressed'); },
        /** :90-96 — hiệu ứng nhận công cụ; xong phát obtain_finished. */
        play_obtain: function () {
            var n = this.node, self = this;
            var src = n.find('Control/ToolIcon'), dst = n.find('ControlObtain/ToolIcon');
            if (src && dst) dst.setProp('position', src.getProp('position'));
            var ap = real(n.find('AnimationPlayer'));
            if (!ap) return;
            ap.anim().play('Obtain');
            var once = function () {
                ap.off('animation_finished', once);
                self.node.emit('obtain_finished');
            };
            ap.on('animation_finished', once);
        },
        /** :98-147 */
        _refresh: function () {
            var n = this.node;
            var animate_switch = this._animate_badge_switch;
            this._animate_badge_switch = false;
            n.find('Locked').setVisibleG(this._locked);
            n.find('Control/ToolIcon').setVisibleG(!this._locked);
            var badge = n.find('Badge');
            if (this._locked || !this._show_badge) {
                badge.setVisibleG(false);
                return;
            }
            var is_no_tool = this._state === ToolState.NO_TOOL;
            var is_has_tool = this._state === ToolState.HAS_TOOL;
            var is_free = this._state === ToolState.FREE;
            badge.setVisibleG(true);
            var green_node = n.find('Badge/Badge'), red = n.find('Badge/RedRoot');
            if (this._selected) {
                green_node.setVisibleG(true);
                red.setVisibleG(false);
                var g0 = sob(green_node);
                if (g0) g0.show_on();
                return;
            }
            green_node.setVisibleG(is_no_tool || is_free);
            red.setVisibleG(is_has_tool);
            var green = sob(green_node);
            if (is_has_tool) {
                n.find('Badge/RedRoot/CountLabel').setText(this._badge_count > 99 ? '99+' : String(this._badge_count));
            } else if (!green) {
                return;
            } else if (is_free) {
                green.show_free();
            } else if (this._ad_unavailable) {
                green.show_no_network(animate_switch);
            } else {
                green.show_ad(animate_switch);
            }
        },
        /** :150-151 */
        set_badge_count: function (count) { this.badge_count = count; },
        /** :156-161 — khoá tới level: ẩn badge, hiện "Lv.N". */
        set_locked: function (locked, unlock_level) {
            this._locked = !!locked;
            if (this._locked) this.node.find('Locked/LockedLv').setText(fmt('Lv.%d', [unlock_level || 0]));
            if (this._ready_done) this._refresh();
        },
        /** :168-173 — đang chọn (bút nháp): badge "ON". */
        set_selected: function (on) {
            on = !!on;
            if (this._selected === on) return;
            this._selected = on;
            if (this._ready_done) this._refresh();
        },
        is_selected: function () { return this._selected; },                // :175
        /** :184-190 */
        set_ad_unavailable: function (unavailable) {
            unavailable = !!unavailable;
            if (this._ad_unavailable === unavailable) return;
            this._ad_unavailable = unavailable;
            if (this._ready_done) {
                this._animate_badge_switch = true;
                this._refresh();
            }
        },
        /** :201-208 — icon vuông cạnh side, lệch dọc y_bias (gợi ý mèo của hint_cat). */
        set_square_icon: function (tex, side, y_bias) {
            y_bias = y_bias || 0.0;
            this.icon_tex = tex;
            var half = side * 0.5, n = this.node, paths = ['Control/ToolIcon', 'ControlObtain/ToolIcon'];
            for (var i = 0; i < paths.length; i++) {
                var ic = n.find(paths[i]);
                if (!ic) continue;
                ic.setProp('offset_left', -half);
                ic.setProp('offset_right', half);
                ic.setProp('offset_top', -half + y_bias);
                ic.setProp('offset_bottom', half + y_bias);
            }
        }
    };
    // biến @export có setter (tool_button.gd:10-43): đặt sau khi node sẵn sàng thì cập nhật ngay
    Object.defineProperty(ToolButton.prototype, 'icon_tex', {
        get: function () { return this._icon_tex; },
        set: function (v) { this._icon_tex = v; if (this._ready_done) this._apply_icon(v); }
    });
    Object.defineProperty(ToolButton.prototype, 'label_text', {
        get: function () { return this._label_text; },
        set: function (v) {
            this._label_text = v === null || v === undefined ? '' : String(v);
            if (!this._ready_done) return;
            this.node.find('ToolLabel').setText(this._label_text);
            this.node.find('ToolLabelObtain').setText(this._label_text);
        }
    });
    Object.defineProperty(ToolButton.prototype, 'state', {
        get: function () { return this._state; },
        set: function (v) { this._state = v; if (this._ready_done) this._refresh(); }
    });
    Object.defineProperty(ToolButton.prototype, 'badge_count', {
        get: function () { return this._badge_count; },
        set: function (v) { this._badge_count = v; if (this._ready_done) this._refresh(); }
    });
    Object.defineProperty(ToolButton.prototype, 'show_badge', {
        get: function () { return this._show_badge; },
        set: function (v) { this._show_badge = !!v; if (this._ready_done) this._refresh(); }
    });
    ToolButton.State = ToolState;

    // ------------------------------------------------------------------ bottom_tools.gd
    var ToolKind = { LOCATE: 'locate', HINT: 'hint', MOUSE: 'mouse', DRAFT: 'draft' };   // tool_kind.gd:29-38
    ToolKind.ALL = [ToolKind.LOCATE, ToolKind.HINT, ToolKind.MOUSE, ToolKind.DRAFT];      // :42
    var ANIM_IDLE_LOOP = 'tool_loop', ANIM_RESET = 'RESET';                // bottom_tools.gd:33-34
    // PANDOKU D: 3 vòng gỗ cách nhau 291 như mockup (gốc 3: 72)
    var SEPARATION_BY_VISIBLE = { 2: 168, 3: 86, 4: 40 }, SEPARATION_FALLBACK = 168;   // :44-49
    var HINT_ICON_SIDE = 106.0, HINT_ICON_Y_BIAS = -7.0;                   // :53-54

    function BottomTools(node) {
        this.node = node;
        this._idle_hint_btn = null;            // :68
    }
    BottomTools.prototype = {
        /** :57-73 */
        _ready: function () {
            var n = this.node;
            this._locate_ctrl = n.find('RevealCtrl');
            this._hint_ctrl = n.find('HintCtrl');
            this._mouse_ctrl = n.find('MouseCtrl');
            this._draft_ctrl = n.find('DraftCtrl');
            this._locate_btn = n.find('RevealCtrl/RevealBtn');
            this._hint_btn = n.find('HintCtrl/HintBtn');
            this._mouse_btn = n.find('MouseCtrl/MouseBtn');
            this._draft_btn = n.find('DraftCtrl/DraftBtn');
            this._refresh_separation();
        },
        /** :85-91 — đối tượng ToolButton (dựng nhánh ẩn nếu cần: Godot luôn có node). */
        _get_btn: function (kind) {
            switch (kind) {
                case ToolKind.LOCATE: return sob(this._locate_btn);
                case ToolKind.HINT: return sob(this._hint_btn);
                case ToolKind.MOUSE: return sob(this._mouse_btn);
                case ToolKind.DRAFT: return sob(this._draft_btn);
            }
            return null;
        },
        /** :94-100 */
        _visible_slot_count: function () {
            var n = 0;
            for (var i = 0; i < ToolKind.ALL.length; i++) {
                var slot = this._get_slot(ToolKind.ALL[i]);
                if (slot && vis(slot)) n++;
            }
            return n;
        },
        /** :103-106 — khoảng cách theo số ô đang hiện. */
        _refresh_separation: function () {
            var n = this._visible_slot_count();
            var sep = hasKey(SEPARATION_BY_VISIBLE, n) ? SEPARATION_BY_VISIBLE[n] : SEPARATION_FALLBACK;
            this.node.setProp('theme_override_constants/separation', sep);
        },
        /** :109-115 — Control bọc nút (node hoặc chỗ giữ lười). */
        _get_slot: function (kind) {
            switch (kind) {
                case ToolKind.LOCATE: return live(this._locate_ctrl);
                case ToolKind.HINT: return live(this._hint_ctrl);
                case ToolKind.MOUSE: return live(this._mouse_ctrl);
                case ToolKind.DRAFT: return live(this._draft_ctrl);
            }
            return null;
        },
        /** :126-131 */
        set_kind_enabled: function (kind, enabled) {
            var slot = this._get_slot(kind);
            enabled = !!enabled;
            if (!slot || vis(slot) === enabled) return;
            slot.setVisibleG(enabled);
            this._refresh_separation();
        },
        /** :144-148 — prop_position: ô dẫn đầu (định vị / gợi ý) lên vị trí 0. */
        set_hint_first: function (hint_first) {
            var lead = live(hint_first ? this._hint_ctrl : this._locate_ctrl);
            if (!lead) return;
            this.node.moveChild(lead, 0);
        },
        /** :154-157 */
        set_kind_locked: function (kind, locked, unlock_level) {
            var tb = this._get_btn(kind);
            if (tb) tb.set_locked(locked, unlock_level || 0);
        },
        /** :163-166 */
        set_kind_selected: function (kind, selected) {
            var tb = this._get_btn(kind);
            if (tb) tb.set_selected(selected);
        },
        /** :183-187 */
        set_ad_unavailable: function (unavailable) {
            var kinds = [ToolKind.LOCATE, ToolKind.HINT, ToolKind.MOUSE, ToolKind.DRAFT];
            for (var i = 0; i < kinds.length; i++) {
                var tb = this._get_btn(kinds[i]);
                if (tb) tb.set_ad_unavailable(unavailable);
            }
        },
        /** :198-212 — số công cụ từ GameState (host); free_kinds: loại miễn phí (badge "Free"). */
        sync_from_state: function (free_kinds) {
            var i;
            for (i = 0; i < ToolKind.ALL.length; i++) {
                var kind = ToolKind.ALL[i], tb = this._get_btn(kind);
                if (!tb) continue;
                var count = _host.get_tool_count(kind);
                if (count > 0) {
                    tb.state = ToolState.HAS_TOOL;
                    tb.set_badge_count(count);
                } else {
                    tb.badge_count = 0;
                    tb.state = ToolState.NO_TOOL;
                }
            }
            free_kinds = free_kinds || [];
            for (i = 0; i < free_kinds.length; i++) this._set_state(free_kinds[i], ToolState.FREE);
        },
        /** :217-226 */
        refresh_kind: function (kind, count) {
            var tb = this._get_btn(kind);
            if (!tb || tb.state === ToolState.FREE) return;
            if (count > 0) {
                tb.set_badge_count(count);
                tb.state = ToolState.HAS_TOOL;
            } else {
                tb.badge_count = 0;
                tb.state = ToolState.NO_TOOL;
            }
        },
        /** :228-231 */
        _set_state: function (kind, state) {
            var tb = this._get_btn(kind);
            if (tb) tb.state = state;
        },
        /** :239-242 — tex: tài nguyên {$} hoặc đường dẫn ảnh (hint_cat; đối chứng không gọi). */
        apply_hint_icon: function (tex) {
            if (!tex || !this._hint_btn) return;
            var tb = sob(this._hint_btn);
            if (tb) tb.set_square_icon(tex, HINT_ICON_SIDE, HINT_ICON_Y_BIAS);
        },
        /** :251-260 — lắc nút gợi ý khi người chơi đứng yên lâu. */
        play_idle_hint: function (kind) {
            var tb = this._get_btn(kind);
            if (!tb) return false;
            var ap = tb.node.find('AnimationPlayer');
            var p = ap ? real(ap).anim() : null;
            if (!p || !p.has(ANIM_IDLE_LOOP)) return false;
            p.play(ANIM_IDLE_LOOP);
            this._idle_hint_btn = tb;
            return true;
        },
        /** :264-270 */
        stop_idle_hint: function () {
            if (!this._idle_hint_btn) return;
            var ap = this._idle_hint_btn.node.find('AnimationPlayer');
            var p = ap ? real(ap).anim() : null;
            if (p && p.has(ANIM_RESET)) p.play(ANIM_RESET);
            this._idle_hint_btn = null;
        },
        is_idle_hint_playing: function () { return this._idle_hint_btn !== null; },     // :272
        // :280-290 — nút trong bottom_tools.tscn nối pressed -> các hàm này; trang nối 4 signal của BottomTools
        _on_reveal_btn_pressed: function () { this.node.emit('locate_pressed'); },
        _on_hint_btn_pressed: function () { this.node.emit('hint_pressed'); },
        _on_mouse_btn_pressed: function () { this.node.emit('mouse_pressed'); },
        _on_draft_btn_pressed: function () { this.node.emit('draft_pressed'); }
    };
    BottomTools._SEPARATION_BY_VISIBLE = SEPARATION_BY_VISIBLE;
    BottomTools._SEPARATION_FALLBACK = SEPARATION_FALLBACK;
    BottomTools._HINT_ICON_SIDE = HINT_ICON_SIDE;
    BottomTools._HINT_ICON_Y_BIAS = HINT_ICON_Y_BIAS;

    // ------------------------------------------------------------------ high_freq_indicator.gd
    var HF_COLOR_FULL = [0.3, 0.85, 0.35, 1], HF_COLOR_EMPTY = [0.95, 0.8, 0.2, 1];   // high_freq_indicator.gd:13-14
    function HighFreqIndicator(node) {
        this.node = node;
        this._fill = null;
    }
    HighFreqIndicator.prototype = {
        _ready: function () {
            var self = this;
            this._fill = this.node.find('Track/Fill');           // :16
            this.node.setProcess(function (dt) { self._process(dt); });
        },
        /**
         * :18-37 — bản phát hành (OS.has_feature("rel")) ẩn + tắt _process ngay khung đầu; thanh hồi chiêu
         * doubletap_protect chỉ là công cụ debug.
         */
        _process: function (_delta) {
            this.node.setVisibleG(false);
            this.node.setProcess(null);
        }
    };
    HighFreqIndicator.COLOR_FULL = HF_COLOR_FULL;
    HighFreqIndicator.COLOR_EMPTY = HF_COLOR_EMPTY;

    // ------------------------------------------------------------------ hint_overlay.gd
    var SPACING_TO_BOARD = 15.0;                                           // hint_overlay.gd:4
    var DESC_BOX_H = 210.0;                                                // :107, :135 (PANDOKU: băng tre cao 210, gốc 190)
    // PANDOKU (anh 01/11, GUI gợi ý vẽ lại bằng Codex — tools/md_panda.py HINT_D): huy hiệu bóng đèn chiếm mép trái băng,
    // chữ từ 150; mép phải chữ 915 (băng 960)
    var PANDA_DESC_L = 150.0, PANDA_DESC_R = 915.0;
    var PANDA_GRP_MIN_K = 0.7;            // PANDOKU 16/11: cụm nút gợi ý thu nhỏ tối đa tới 0,7 khi thiếu chỗ trên dải quảng cáo
    // strategy -> [nhãn, khoá mô tả mặc định] (:35-67)
    var STRATEGY = {
        R1_mark: ['R1', 'HINT_R1_MARK'], R2: ['R2', 'HINT_REGION_CONSTRAINT'], R3: ['R3', 'HINT_SET_LOCKING'],
        R4: ['R4', 'HINT_LARGE_SET_LOCKING'], R3b: ['R3b', 'HINT_SET_LOCKING'], R4b: ['R4b', 'HINT_LARGE_SET_LOCKING'],
        R4_chain: ['R4', 'HINT_CONTRADICTION'], R5_chain: ['R5', 'HINT_CONTRADICTION']
    };

    function HintOverlay(node) {
        this.node = node;
        this._hint = {};                       // :19
        this._board_override = null;           // :20
    }
    HintOverlay.prototype = {
        /** :6-13, :22-23 */
        _ready: function () {
            var n = this.node;
            this._overlay = n.find('Overlay');
            this._banner = n.find('Banner');
            this._btn_group = n.find('BtnGroup');
            this._strategy_label = n.find('Banner/StrategyLabel');
            this._desc_label = n.find('Banner/DescLabel');
            this._detail_btn = n.find('Banner/DetailBtn');
            this._dismiss_btn = n.find('BtnGroup/DismissBtn');
            this._apply_btn = n.find('BtnGroup/ApplyBtn');
            if (typeof MDUI !== 'undefined' && this._detail_btn) MDUI.bindPressRelease(this._detail_btn);
        },
        /** :27-28 */
        set_board: function (board) { this._board_override = board; },
        /** clear() + append_text() của DescLabel. */
        _set_desc: function (text) { this._desc_label.setText(text === null || text === undefined ? '' : String(text)); },
        /**
         * :32-115 — hint: Dictionary của máy gợi ý (strategy, description, unit_type, unit_index, chain {steps}).
         */
        show_hint: function (hint) {
            var self = this;
            hint = hint || {};
            this._hint = hint;
            var strategy = String(dget(hint, 'strategy', ''));
            var st = STRATEGY.hasOwnProperty(strategy) ? STRATEGY[strategy] : null;
            if (st) {
                this._strategy_label.setText(st[0]);
                this._set_desc(dget(hint, 'description', tr(st[1])));
            } else {
                // :68-88 — R1 (một ô còn lại trong hàng / cột / vùng)
                this._strategy_label.setText('R1');
                var unit_type = String(dget(hint, 'unit_type', ''));
                var desc_override = String(dget(hint, 'description', ''));
                if (desc_override !== '') {
                    this._set_desc(desc_override);
                } else if (unit_type === 'full_line') {
                    this._set_desc(tr('HINT_INTERSECTION'));
                } else {
                    var unit_name;
                    switch (unit_type) {
                        case 'row': unit_name = fmt(tr('HINT_ROW'), [num(dget(hint, 'unit_index', 0)) + 1]); break;
                        case 'col': unit_name = fmt(tr('HINT_COL'), [num(dget(hint, 'unit_index', 0)) + 1]); break;
                        case 'region': unit_name = tr('HINT_COLOR_REGION'); break;
                        default: unit_name = tr('HINT_UNIT_ROW_COL_REGION');
                    }
                    this._set_desc(fmt(tr('HINT_ONLY_ONE_CELL'), [unit_name]));
                }
            }
            // :90-92 — nút "Detail" khi chuỗi suy luận có bước
            var chain = dget(hint, 'chain', {}) || {};
            var steps = dget(chain, 'steps', []) || [];
            var has_steps = (strategy === 'R4_chain' || strategy === 'R5_chain') && Object.keys(chain).length > 0 &&
                steps.length > 0;
            this._apply_btn.setVisibleG(true);
            this._detail_btn.setVisibleG(has_steps);
            this._dismiss_btn.setVisibleG(false);
            // :99-107 — nhãn chiến lược chỉ ở debug; mô tả chừa chỗ cho nhãn / nút Detail
            var debug = !!_host.is_debug_mode();
            this._strategy_label.setVisibleG(debug);
            var left = debug ? 210.0 : PANDA_DESC_L;
            var right = vis(this._detail_btn) ? (this._detail_btn.getProp('position')[0] - 20.0) : PANDA_DESC_R;
            var d = this._desc_label;
            d.setProp('offset_left', left);
            d.setProp('offset_right', right);
            d.setProp('offset_top', 0.0);
            d.setProp('offset_bottom', DESC_BOX_H);
            defer(this.node, function () { self._center_desc_label(); });
            // :110-115 — hiện lớp, nền tối 0 -> 0.75 trong 0.3 s, căn băng rôn / nút theo bảng ở khung sau
            this.node.setVisibleG(true);
            this._overlay.setProp('color:a', 0.0);
            var tw = MDTween.create(this.node);
            tw.tweenProperty(live(this._overlay), 'color:a', 0.75, 0.3);
            defer(this.node, function () { self._align_to_board(); });
        },
        /** :119-121 (ApplyBtn.tag_pressed) */
        _on_apply_btn_pressed: function () {
            this.node.setVisibleG(false);
            this.node.emit('hint_applied');
        },
        /** :123-125 (DismissBtn.tag_pressed) */
        _on_dismiss_btn_pressed: function () {
            this.node.setVisibleG(false);
            this.node.emit('hint_dismissed');
        },
        /** :127-130 (DetailBtn.pressed) */
        _on_detail_btn_pressed: function () {
            this._detail_btn.setVisibleG(false);
            this._desc_label.setProp('offset_right', PANDA_DESC_R);
            this.node.emit('hint_detail_requested');
        },
        /** :133-138 — căn giữa dọc mô tả trong hộp 190 px theo chiều cao nội dung (get_content_height). */
        _center_desc_label: function () {
            var d = real(this._desc_label);
            var content_h = MDText.layout(d._rtlSpec(), Math.max(1, ctrlW(d))).h;
            var top = Math.max(0.0, (DESC_BOX_H - content_h) / 2.0);
            d.setProp('offset_top', top);
            d.setProp('offset_bottom', top + content_h);
        },
        /** :141-143 */
        update_desc: function (text) { this._set_desc(text); },
        /** :146-147 */
        show_dismiss_btn: function () {
            this._dismiss_btn.setVisibleG(true);
            var self = this;
            defer(this.node, function () { self._align_to_board(); });     // PANDOKU 16/11: cụm cao gấp đôi -> căn lại
        },
        /**
         * :151-167 — băng rôn ngay trên bảng, cụm nút ngay dưới bảng (cách SPACING_TO_BOARD).
         * PANDOKU 16/11 (bàn to tới 1020): cụm nút không được lấn dải quảng cáo đáy (AdBanner) — thiếu chỗ thì thu nhỏ cụm
         * (>= PANDA_GRP_MIN_K, quanh mép trên giữa), vẫn thiếu thì đẩy lên cho đáy cụm chạm mép trên dải quảng cáo.
         */
        _align_to_board: function () {
            var board = this._find_board();
            if (!board) return;
            var b = real(board);
            var board_top = MDLayout.globalPos(b)[1];
            var board_bottom = board_top + b.gh * b.gsy;
            var viewport_h = MDLayout.view()[1];
            var banner = real(this._banner), banner_h = banner.gh;
            banner.setProp('offset_bottom', board_top - SPACING_TO_BOARD);
            banner.setProp('offset_top', banner.P.offset_bottom - banner_h);
            var grp = real(this._btn_group), btn_h = grp.gh, need_h = grp.minSize()[1] || btn_h;    // need_h: nút đang hiện
            var top = board_bottom + SPACING_TO_BOARD, limit = this._md_bottom_limit(viewport_h), k = 1.0;
            if (need_h > 0 && top + need_h > limit) k = Math.max(PANDA_GRP_MIN_K, Math.min(1.0, (limit - top) / need_h));
            if (top + need_h * k > limit) top = limit - need_h * k;
            grp.setProp('pivot_offset', [grp.gw / 2.0, 0.0]);
            grp.setScaleG(k, k);
            grp.setProp('offset_top', top - viewport_h);
            grp.setProp('offset_bottom', grp.P.offset_top + btn_h);
        },
        /** PANDOKU 16/11: mép trên dải quảng cáo đáy của trang chơi (không có thì đáy màn). */
        _md_bottom_limit: function (viewport_h) {
            var page_root = this.node.gParent;
            var ad = page_root ? page_root.find('VBoxContainer/AdBanner') : null;
            ad = ad ? real(ad) : null;
            if (!ad || ad.lazy || !ad.gvis) return viewport_h;
            var y = MDLayout.globalPos(ad)[1];
            return y > 0 && y < viewport_h ? y : viewport_h;
        },
        /** :171-177 */
        _find_board: function () {
            var o = live(this._board_override);
            if (o && !o._gdead) return o;
            var page_root = this.node.gParent;
            if (!page_root) return null;
            return page_root.find('VBoxContainer/BoardContainer/BoardView');
        }
    };
    HintOverlay.SPACING_TO_BOARD = SPACING_TO_BOARD;

    // ------------------------------------------------------------------ đăng ký script gốc
    MDLayout.script('scripts/module/game/view/cat_progress_bar.gd', CatProgressBar);
    MDLayout.script(P_SLOT, CatProgressSlot);
    MDLayout.script('scripts/module/game/view/health_progress_bar.gd', HealthProgressBar);
    MDLayout.script('scripts/module/game/view/health_mul_bar.gd', HealthMulBar);
    MDLayout.script('scripts/module/game/view/life_slot.gd', LifeSlot);
    MDLayout.script('scripts/module/game/view/bottom_tools.gd', BottomTools);
    MDLayout.script('scripts/module/game/view/tool_button.gd', ToolButton);
    MDLayout.script('scripts/module/game/view/game_ad_badge.gd', GameAdBadge);
    MDLayout.script('scripts/module/ui/extensions/width_only_container.gd', WidthOnlyContainer);
    MDLayout.script('scripts/module/game/view/high_freq_indicator.gd', HighFreqIndicator);
    MDLayout.script('scripts/module/game/view/hint_overlay.gd', HintOverlay);

    return {
        setHost: setHost,
        host: function () { return _host; },
        ToolKind: ToolKind,
        CatProgressBar: CatProgressBar,
        CatProgressSlot: CatProgressSlot,
        HealthBarBase: HealthBarBase,
        HealthProgressBar: HealthProgressBar,
        HealthMulBar: HealthMulBar,
        LifeSlot: LifeSlot,
        BottomTools: BottomTools,
        ToolButton: ToolButton,
        GameAdBadge: GameAdBadge,
        WidthOnlyContainer: WidthOnlyContainer,
        HighFreqIndicator: HighFreqIndicator,
        HintOverlay: HintOverlay
    };
})();
