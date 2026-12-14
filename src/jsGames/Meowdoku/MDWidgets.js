// FILE: src/jsGames/Meowdoku/MDWidgets.js
/**
 * MDWidgets — widget / extension UI dùng chung của bản gốc, gắn vào node scene qua MDLayout.script (tên phương thức gốc):
 *   - BtnWithTag (scripts/module/ui/widget/btn_with_tag.gd): nút cam bo tròn + nhãn Hard / Super Hard + chữ phụ.
 *   - RoundIconBtn (ui/widget/round_icon_btn.gd), BackAndSettingHeader (ui/widget/back_and_setting_header.gd).
 *   - RedDot (ui/red_dot/red_dot.gd) — luật đếm ở MDRedDot (RedDotCenter).
 *   - Toast (ui/common/toast.gd) nằm riêng ở MDToast.js (MDToast.popup(msg, host)).
 *   - CommonLoadingPage (ui/common/common_loading_page.gd): trang "Loading..." (UiName subscription_loading).
 *   - HeaderAdaptHolder (game/view/compont/header_adapt_holder.gd), ScreenEdgeAlign (ui/extensions/screen_edge_align.gd),
 *     FollowHomeSettingBtnY (ui/extensions/follow_home_settingbtn_y.gd) + HomeSettingAnchor (autoload
 *     scripts/module/ui/home_setting_anchor.gd).
 * width_only_container.gd do MDHud đăng ký (không đăng ký lại ở đây).
 * Cần MDTextFit (nạp trước) cho hàm theo dõi visibility; MDRedDot cho chấm đỏ.
 */
var MDWidgets = (function () {
    function num(v, dv) { return typeof v === 'number' ? v : dv; }
    function vec(v, dv) { return v && v.length === 2 ? [v[0], v[1]] : dv.slice(); }
    function baseScale(n) { return n ? vec((n.lazy ? n.need() : n).P.scale, [1, 1]) : [1, 1]; }
    /** Color JSON {c:[r,g,b,a]} / mảng -> mảng mới; không có thì mặc định. */
    function colOr(v, dv) {
        if (v && v.c) return v.c.slice();
        if (v && v.length === 4) return v.slice();
        return dv.slice();
    }
    function clampf(v, a, b) { return v < a ? a : (v > b ? b : v); }
    function isEqualApprox(a, b) {
        if (a === b) return true;
        var tol = 0.00001 * Math.abs(a);
        if (tol < 0.00001) tol = 0.00001;
        return Math.abs(a - b) < tol;
    }
    /** Font.get_string_size(s, LEFT, -1, fs).x — một dòng. */
    function strW(s, f, fs) {
        return MDText.width(String(s).replace(/\n/g, ''), f.w || 400, fs, f.sg || 0, f.ss || 0);
    }
    /** offset_<a> += d (node thật hoặc chỗ giữ lười). */
    function addOffset(n, key, d) { n.setProp(key, num(n.getProp(key), 0) + d); }
    /** visibility_changed lan từ tổ tiên như Godot (MDTextFit.watchVisibility); thiếu MDTextFit thì chỉ node. */
    function watchVis(node, fn) {
        if (typeof MDTextFit !== 'undefined' && MDTextFit.watchVisibility) MDTextFit.watchVisibility(node, fn);
        else node.on('visibility_changed', fn);
    }
    /** Control.get_global_rect(): [x0, y0, x1, y1] trên canvas Godot (tính cả scale / xoay của cây). */
    function globalRect(n) {
        if (n.lazy) n = n.need();
        var s = MDLayout.stageScale(), vh = MDLayout.view()[1];
        var a = n.convertToWorldSpace(cc.p(0, n.gh)), b = n.convertToWorldSpace(cc.p(n.gw, 0));
        var x0 = a.x / s, y0 = vh - a.y / s, x1 = b.x / s, y1 = vh - b.y / s;
        return [Math.min(x0, x1), Math.min(y0, y1), Math.max(x0, x1), Math.max(y0, y1)];
    }
    /** mouse_filter: P + trường mouse mà MDInput đọc (setProp chỉ ghi P). Chỗ giữ lười: P được chép khi dựng. */
    function setMouseFilter(n, v) {
        if (!n) return;
        if (n.lazy && n.real) n = n.real;
        n.P.mouse_filter = v;
        if (!n.lazy) n.mouse = v;
    }

    // ================================================================== HomeSettingAnchor (scripts/module/ui/home_setting_anchor.gd)
    /** Autoload: y (canvas) tâm nút Settings ở trang chủ; phát anchor_changed(y) khi đổi. */
    var HomeSettingAnchor = (function () {
        var UNSET = -1.0;                                                       // :16
        var _y = UNSET, em = new MDUI.Emitter();
        return {
            UNSET: UNSET,
            set_settingbtn_y: function (y) {                                    // :21-25
                if (y < 0.0 || isEqualApprox(_y, y)) return;
                _y = y;
                em.emit('anchor_changed', _y);
            },
            get_settingbtn_y: function () { return _y; },                       // :27-28
            has_value: function () { return _y >= 0.0; },                       // :30-31
            on: function (sig, fn) { em.on(sig, fn); },
            off: function (sig, fn) { em.off(sig, fn); },
            /** Kiểm thử: về trạng thái chưa đặt. */
            _reset: function () { _y = UNSET; }
        };
    })();

    // ================================================================== BtnWithTag (btn_with_tag.gd)
    var BWT_STATES = ['normal', 'hover', 'pressed'];                            // :194, :203, :212
    var HARD_V34_SHADOW_RGB = [0.83, 0.3, 0.3];                                 // :221
    var BWT_BASE_FONT_SIZE = 80, BWT_MIN_FONT_SIZE = 40;                        // :232-233
    var TEXT_AREA_LEFT = 53.0, TEXT_AREA_RIGHT = 739.0;                         // :235-236
    var BODY_CENTER_X = 394.0, BODY_CENTER_Y = 148.0;                           // :238-239
    // :143 — ảnh chưa có trong res/Meowdoku (tools/md_art.py chỉ chép ảnh .tscn tham chiếu): xem báo cáo
    var SUPER_HARD_BOX_TEX = 'assets/sprites/home/difficulty_banner_super.png';
    var SUPER_HARD_TAG_KEY = 'GAME_SUPER_HARD_TAG';                             // :145
    var FS_KEY = 'theme_override_font_sizes/font_size';

    function BtnWithTag(node) {
        var P = node.P, self = this;
        this.node = node;
        this.bg_color = colOr(P.bg_color, [0.945, 0.576, 0.125, 1]);           // :6
        this.shadow_color = colOr(P.shadow_color, [0.945, 0.576, 0.125, 0.7]); // :11
        this.btn_text = P.btn_text !== undefined && P.btn_text !== null ? String(P.btn_text) : '';   // :16
        this.text_color = colOr(P.text_color, [1, 1, 1, 1]);                   // :21
        this.btn_icon = P.btn_icon || null;                                    // :28 (tài nguyên {$})
        this.icon_size = vec(P.icon_size, [80, 70]);                           // :34
        this.icon_gap = num(P.icon_gap, 20.0);                                 // :40
        this.icon_at_left = !!P.icon_at_left;                                  // :47
        this.sub_text = P.sub_text ? String(P.sub_text) : '';                  // :59
        this.sub_text_shift_up = num(P.sub_text_shift_up, 19.0);               // :66
        this.show_difficult = P.show_difficult !== false;                      // :71
        this.hard_effect_variant = num(P.hard_effect_variant, 0);              // :79
        this.super_hard = !!P.super_hard;                                      // :89
        this.hard_text_shift_up = num(P.hard_text_shift_up, 40.0);             // :95
        this.show_shadow = P.show_shadow !== false;                            // :100
        this.border_color = colOr(P.border_color, [0, 0, 0, 0]);               // :107
        this.border_width = num(P.border_width, 0);                            // :112
        this._ready_done = false;               // is_node_ready()
        this._style_states = [];                // trạng thái có StyleBoxFlat (get_theme_stylebox(state) as StyleBoxFlat)
        node.onProp = function (p, v) { self._on_prop(p, v); };
    }
    BtnWithTag.prototype = {
        /** Setter @export (:6-115): gán rồi _apply_* (các _apply_* tự bỏ qua khi chưa ready). */
        _on_prop: function (p, v) {
            switch (p) {
                case 'bg_color': this.bg_color = colOr(v, this.bg_color); this._apply_bg_color(); break;
                case 'shadow_color': this.shadow_color = colOr(v, this.shadow_color); this._apply_shadow_color(); break;
                case 'btn_text': this.btn_text = v === null || v === undefined ? '' : String(v); this._apply_text(); break;
                case 'text_color': this.text_color = colOr(v, this.text_color); this._apply_text_color(); break;
                case 'btn_icon': this.btn_icon = v || null; this._apply_text(); break;
                case 'icon_size': this.icon_size = vec(v, this.icon_size); this._apply_text(); break;
                case 'icon_gap': this.icon_gap = num(v, this.icon_gap); this._apply_text(); break;
                case 'icon_at_left': this.icon_at_left = !!v; this._apply_text(); break;
                case 'sub_text': this.sub_text = v ? String(v) : ''; this._apply_sub_text(); break;
                case 'sub_text_shift_up': this.sub_text_shift_up = num(v, this.sub_text_shift_up); this._apply_sub_text(); break;
                case 'show_difficult': this.show_difficult = !!v; this._apply_show_difficult(); break;
                case 'hard_effect_variant': this.hard_effect_variant = num(v, 0); this._apply_show_difficult(); break;
                case 'super_hard': this.super_hard = !!v; this._apply_show_difficult(); break;
                case 'hard_text_shift_up': this.hard_text_shift_up = num(v, this.hard_text_shift_up); this._apply_show_difficult(); break;
                case 'show_shadow': this.show_shadow = !!v; this._apply_show_shadow(); break;
                case 'border_color': this.border_color = colOr(v, this.border_color); this._apply_border(); break;
                case 'border_width': this.border_width = num(v, 0); this._apply_border(); break;
            }
        },
        _ready: function () {                                                   // :117-168
            var n = this.node, self = this;
            this._anim = n.find('AnimationPlayer').anim();
            this._hard_diffcult = n.find('Root/Diffcult');
            this._hard_effect_stars1 = n.find('Root/EffectStars1');
            this._hard_combined_fire_yellow = n.find('Root/CombinedFireYellow');
            this._hard_fire_point_yellow = n.find('Root/Bg/FlirePointYellow');
            this._hard_diffcult2 = n.find('Root/Diffcult2');
            this._hard_diffcult2_red1 = n.find('Root/Diffcult2/Red1');
            this._hard_diffcult2_red2 = n.find('Root/Diffcult2/Red2');
            this._hard_diffcult2_red2_fire_point = n.find('Root/Diffcult2/Red2/Bg/FirePointRed');
            this._hard_text_label = n.find('Root/Text');
            this._sub_text_label = n.find('Root/SubText');
            this._hard_text_base_offset_top = num(this._hard_text_label.getProp('offset_top'), 0);
            this._hard_text_base_offset_bottom = num(this._hard_text_label.getProp('offset_bottom'), 0);
            this._text_base_offset_left = num(this._hard_text_label.getProp('offset_left'), 0);
            this._text_base_offset_right = num(this._hard_text_label.getProp('offset_right'), 0);
            this._hard_box = n.find('Root/Diffcult/Box');
            this._hard_tag_label = n.find('Root/Diffcult/Label');
            this._hard_box_base_tex = this._hard_box.getProp('texture');
            this._hard_tag_base_text = String(this._hard_tag_label.getProp('text') || '');
            this._bg = n.need('Root/Bg');
            this._ready_done = true;
            this._duplicate_styles();
            this._apply_bg_color();
            this._apply_border();
            this._apply_shadow_color();
            this._apply_text();
            this._apply_text_color();
            this._apply_sub_text();
            this._apply_show_difficult();
            this._apply_show_shadow();
            this._bg.on('pressed', function () { self._on_bg_pressed(); });
            this._bg.on('button_down', function () { self._on_bg_button_down(); });
            this._bg.on('button_up', function () { self._on_bg_button_up(); });
            // NOTIFICATION_VISIBILITY_CHANGED (:176-178)
            watchVis(n, function () {
                if (!self._ready_done || n._gdead) return;
                self._anim.play('RESET');
            });
        },
        _on_bg_pressed: function () { this.node.emit('tag_pressed'); },        // :180-181
        _on_bg_button_down: function () {                                       // :183-187 (advance(0): play áp ngay)
            this._anim.play('RESET');
            this._anim.playSection('GenericButton', '', 'PressAndHold');
        },
        _on_bg_button_up: function () {                                         // :189-190
            this._anim.playSection('GenericButton', 'PressAndHold', '');
        },
        /**
         * :192-197: StyleBox riêng cho từng nút (bảng R của scene dùng chung giữa các nút cùng trang). MDLayout tạo bản
         * riêng của node ở lần đổi trường đầu tiên (setProp 'theme_override_styles/<state>:<field>'); ở đây chỉ ghi lại
         * trạng thái nào là StyleBoxFlat rồi chép ngay (đổi bg_color về chính nó) như duplicate() gốc.
         */
        _duplicate_styles: function () {
            var bg = this._bg;
            this._style_states = [];
            for (var i = 0; i < BWT_STATES.length; i++) {
                var sb = bg._style(BWT_STATES[i]);
                if (!sb || sb.k !== 'sbf') continue;
                this._style_states.push(BWT_STATES[i]);
                bg.setProp('theme_override_styles/' + BWT_STATES[i] + ':bg_color', sb.bg_color);
            }
        },
        /** Đổi một trường StyleBox ở mọi trạng thái StyleBoxFlat (bản riêng của nút). */
        _set_style_field: function (field, v) {
            for (var i = 0; i < this._style_states.length; i++) {
                this._bg.setProp('theme_override_styles/' + this._style_states[i] + ':' + field, v);
            }
        },
        _apply_bg_color: function () {                                          // :199-206
            if (!this._ready_done) return;
            this._set_style_field('bg_color', { c: this.bg_color.slice() });
        },
        _apply_border: function () {                                            // :208-216
            if (!this._ready_done) return;
            // set_border_width_all(border_width)
            this._set_style_field('border_width_left', this.border_width);
            this._set_style_field('border_width_top', this.border_width);
            this._set_style_field('border_width_right', this.border_width);
            this._set_style_field('border_width_bottom', this.border_width);
            this._set_style_field('border_color', { c: this.border_color.slice() });
        },
        _apply_shadow_color: function () {                                      // :223-230
            if (!this._ready_done) return;
            var shadow = this.node.find('Root/Shadow');
            if (!shadow) return;
            var v = this.hard_effect_variant;
            if (this.show_difficult && (v === 3 || v === 4)) {
                shadow.setProp('self_modulate', { c: [HARD_V34_SHADOW_RGB[0], HARD_V34_SHADOW_RGB[1], HARD_V34_SHADOW_RGB[2], this.shadow_color[3]] });
            } else shadow.setProp('self_modulate', { c: this.shadow_color.slice() });
        },
        /** Label.get_minimum_size().x của nhãn (không gồm custom_minimum_size). */
        _label_min_x: function (label) { return (label.lazy ? label.need() : label)._ownMin()[0]; },
        /** :241-289: chữ (thu từ 80 xuống 40, bước 4) / chữ + icon căn giữa quanh tâm thân nút. */
        _apply_text: function () {
            if (!this._ready_done) return;
            var label = this._hard_text_label;
            label.setText(this.btn_text);
            var icon = this.node.find('Root/Icon');
            if (!this.btn_icon) {
                if (icon) icon.setProp('visible', false);
                label.setProp('offset_left', this._text_base_offset_left);
                label.setProp('offset_right', this._text_base_offset_right);
                var fs = BWT_BASE_FONT_SIZE;
                label.setProp(FS_KEY, fs);
                // label.size.x: cỡ trước khi Godot cập nhật (min đổi -> _size_changed hoãn tới cuối khung)
                while (fs > BWT_MIN_FONT_SIZE && this._label_min_x(label) > label.gw) {
                    fs -= 4;
                    label.setProp(FS_KEY, fs);
                }
                return;
            }
            var isz = this.icon_size;
            if (icon) {
                icon.setProp('visible', true);
                icon.setProp('texture', this.btn_icon);
                icon.setProp('size', [isz[0], isz[1]]);
            }
            var disp = MDData.tr(this.btn_text);
            var avail = (TEXT_AREA_RIGHT - TEXT_AREA_LEFT) - isz[0] - this.icon_gap;
            var font = label._font();
            var afs = BWT_BASE_FONT_SIZE;
            label.setProp(FS_KEY, afs);
            while (afs > BWT_MIN_FONT_SIZE && strW(disp, font, afs) > avail) {
                afs -= 4;
                label.setProp(FS_KEY, afs);
            }
            var textW = Math.min(strW(disp, font, afs), avail);
            var groupW = textW + this.icon_gap + isz[0];
            var gx = BODY_CENTER_X - groupW * 0.5;
            var textX = this.icon_at_left ? gx + isz[0] + this.icon_gap : gx;
            var iconX = this.icon_at_left ? gx : gx + textW + this.icon_gap;
            label.setProp('offset_left', textX);
            label.setProp('offset_right', textX + textW);
            if (icon) icon.setProp('position', [iconX, BODY_CENTER_Y - isz[1] * 0.5]);
        },
        _apply_text_color: function () {                                       // :291-294
            if (!this._ready_done) return;
            this._hard_text_label.setProp('theme_override_colors/font_color', { c: this.text_color.slice() });
        },
        _apply_sub_text: function () {                                          // :299-304
            if (!this._ready_done) return;
            this._sub_text_label.setProp('visible', !!this.sub_text);
            this._sub_text_label.setText(this.sub_text);
            this._apply_text_vertical_offset();
        },
        _apply_show_difficult: function () {                                    // :306-315
            if (!this._ready_done) return;
            if (this.show_difficult) this._apply_hard_effect_variant();
            else this._clear_hard_effect();
            this._apply_diffi_skin();
        },
        _clear_hard_effect: function () {                                       // :318-329
            this._bg.setProp('self_modulate:a', 1.0);
            this._apply_shadow_color();
            this._hard_diffcult.setProp('visible', false);
            this._hard_effect_stars1.setProp('visible', false);
            this._hard_combined_fire_yellow.setProp('visible', false);
            this._hard_fire_point_yellow.setProp('visible', false);
            this._hard_diffcult2.setProp('visible', false);
            this._hard_diffcult2_red2_fire_point.setProp('visible', false);
            this._stop_hard_sweep_anim();
            this._reset_hard_text_offset();
        },
        _reset_hard_text_offset: function () { this._apply_text_vertical_offset(); },   // :331-332
        _resolved_hard_variant: function () {                                   // :346-348
            var v = this.hard_effect_variant;
            var variant = (v === 0 || v === 1 || v === 2 || v === 3 || v === 4) ? v : 0;
            return this.super_hard ? 0 : variant;
        },
        _apply_text_vertical_offset: function () {                              // :351-358
            var shift = 0.0;
            if (this.sub_text) shift = this.sub_text_shift_up;
            var rv = this._resolved_hard_variant();
            if (this.show_difficult && (rv === 3 || rv === 4)) shift = Math.max(shift, this.hard_text_shift_up);
            this._hard_text_label.setProp('offset_top', this._hard_text_base_offset_top - shift);
            this._hard_text_label.setProp('offset_bottom', this._hard_text_base_offset_bottom - shift);
        },
        _apply_diffi_skin: function () {                                        // :364-367
            var useSuper = this.show_difficult && this.super_hard;
            this._hard_box.setProp('texture', useSuper ? MDLayout.texRes(this.node, SUPER_HARD_BOX_TEX) : this._hard_box_base_tex);
            this._hard_tag_label.setText(useSuper ? SUPER_HARD_TAG_KEY : this._hard_tag_base_text);
        },
        _apply_hard_effect_variant: function () {                               // :373-401
            var variant = this._resolved_hard_variant();
            this._bg.setProp('self_modulate:a', variant === 3 || variant === 4 ? 0.0 : 1.0);
            this._apply_shadow_color();
            this._hard_diffcult.setProp('visible', variant === 0 || variant === 1 || variant === 2);
            this._hard_effect_stars1.setProp('visible', variant === 1);
            this._hard_combined_fire_yellow.setProp('visible', variant === 2);
            this._hard_fire_point_yellow.setProp('visible', variant === 2);
            this._hard_diffcult2.setProp('visible', variant === 3 || variant === 4);
            this._hard_diffcult2_red1.setProp('visible', variant === 3);
            this._hard_diffcult2_red2.setProp('visible', variant === 4);
            this._hard_diffcult2_red2_fire_point.setProp('visible', variant === 4);
            if (variant === 1) this._play_hard_sweep_anim('SweepLight1');
            else if (variant === 3) this._play_hard_sweep_anim('SweepLight2');
            else this._stop_hard_sweep_anim();
            this._apply_text_vertical_offset();
        },
        /** current_animation của Godot: tên đang chạy, "" khi dừng. */
        _current_animation: function () { return this._anim.isPlaying() ? this._anim.name : ''; },
        _play_hard_sweep_anim: function (animName) {                            // :408-412
            if (this._anim.isPlaying() && this._anim.name === 'GenericButton') return;
            if (this._current_animation() !== animName) this._anim.play(animName);
        },
        _stop_hard_sweep_anim: function () {                                    // :414-424
            if (this._anim.isPlaying() && this._anim.name === 'GenericButton') return;
            this._anim.stop();
            this._anim.play('RESET');
            this._anim.stop();
        },
        _apply_show_shadow: function () {                                       // :426-429
            if (!this._ready_done) return;
            this.node.find('Root/Shadow').setProp('visible', this.show_shadow);
        }
    };
    MDLayout.script('scripts/module/ui/widget/btn_with_tag.gd', BtnWithTag);

    // ================================================================== RoundIconBtn (round_icon_btn.gd)
    function RoundIconBtn(node) {
        var self = this;
        this.node = node;
        this.icon_texture = node.P.icon_texture || null;                        // :9
        this._icon = null;
        node.onProp = function (p, v) {                                         // setter :10-13
            if (p !== 'icon_texture') return;
            self.icon_texture = v || null;
            if (self._icon) self._icon.setProp('texture', self.icon_texture);
        };
    }
    RoundIconBtn.prototype = {
        _ready: function () {                                                   // :15-19
            this._icon = this.node.find('Icon');
            if (this.icon_texture && this._icon) this._icon.setProp('texture', this.icon_texture);
        }
    };
    MDLayout.script('scripts/module/ui/widget/round_icon_btn.gd', RoundIconBtn);

    // ================================================================== BackAndSettingHeader (back_and_setting_header.gd)
    function BackAndSettingHeader(node) {
        var self = this;
        this.node = node;
        this.show_back_btn = node.P.show_back_btn !== false;                    // :5
        this.show_settings_btn = node.P.show_settings_btn !== false;            // :11
        this._back_btn = null;
        this._settings_btn = null;
        node.onProp = function (p, v) {                                         // setter :6-15
            if (p === 'show_back_btn') {
                self.show_back_btn = !!v;
                if (self._back_btn) self._back_btn.setVisibleG(self.show_back_btn);
            } else if (p === 'show_settings_btn') {
                self.show_settings_btn = !!v;
                if (self._settings_btn) self._settings_btn.setVisibleG(self.show_settings_btn);
            }
        };
    }
    BackAndSettingHeader.prototype = {
        _ready: function () {                                                   // :17-29
            this._back_btn = this.node.find('BackBtn');
            this._settings_btn = this.node.find('SettingsBtn');
            this._back_btn.setVisibleG(this.show_back_btn);
            this._settings_btn.setVisibleG(this.show_settings_btn);
            this._adjust_to_screen_edges();
            // PANDOKU: nút phóng to trong layout -> nhấn/nhả co giãn quanh scale gốc, không về 1
            MDUI.bindPressRelease(this._back_btn, baseScale(this._back_btn));
            MDUI.bindPressRelease(this._settings_btn, baseScale(this._settings_btn));
        },
        /** :34-44: khung nhìn rộng hơn header thì đẩy Back sát mép trái, Settings sát mép phải (một khung sau). */
        _adjust_to_screen_edges: function () {
            var self = this;
            MDUI.after(0, function () {
                var n = self.node;
                if (n._gdead) return;
                var canvasWidth = MDLayout.view()[0];
                var gx = MDLayout.globalPos(n)[0];
                var leftMargin = gx, rightMargin = canvasWidth - (gx + n.gw);
                if (leftMargin > 0.5) {
                    addOffset(self._back_btn, 'offset_left', -leftMargin);
                    addOffset(self._back_btn, 'offset_right', -leftMargin);
                }
                if (rightMargin > 0.5) {
                    addOffset(self._settings_btn, 'offset_left', rightMargin);
                    addOffset(self._settings_btn, 'offset_right', rightMargin);
                }
            });
        },
        register_back_btn: function (fn) { this._back_btn.on('pressed', fn); },          // :46-47
        register_setting_btn: function (fn) { this._settings_btn.on('pressed', fn); },   // :49-50
        lock_buttons: function () {                                             // :52-54 MOUSE_FILTER_IGNORE
            setMouseFilter(this._back_btn, 2);
            setMouseFilter(this._settings_btn, 2);
        },
        unlock_buttons: function () {                                           // :56-58 MOUSE_FILTER_STOP
            setMouseFilter(this._back_btn, 0);
            setMouseFilter(this._settings_btn, 0);
        },
        /** PANDOKU (anh 08/12): phím Back cứng chỉ chạy khi nút Back đầu trang đang hiện + bấm được (không lock_buttons). */
        is_back_ready: function () {
            var b = this._back_btn;
            if (!b || !this.show_back_btn) return false;
            var r = b.lazy ? b.real : b;
            if (b.lazy && !r) return b.P.visible !== false && b.P.mouse_filter !== 2 && !b.P.disabled;
            if (!r || r._gdead || !r.gvis || r.getProp('disabled')) return false;
            return r.P.mouse_filter !== 2;
        },
        /** :60-64: điểm (canvas Godot, [x, y] hoặc {x, y}) nằm trên nút Back / Settings đang hiện, không disabled. */
        is_press_on_buttons: function (pos) {
            var x = pos && pos.x !== undefined ? pos.x : pos[0], y = pos && pos.y !== undefined ? pos.y : pos[1];
            var list = [this._back_btn, this._settings_btn];
            for (var i = 0; i < list.length; i++) {
                var b = list[i];
                if (!b) continue;
                var vis = b.lazy && !b.real ? b.P.visible !== false : (b.real || b).gvis;
                if (!vis || b.getProp('disabled')) continue;
                var r = globalRect(b);
                if (x >= r[0] && y >= r[1] && x < r[2] && y < r[3]) return true;
            }
            return false;
        }
    };
    MDLayout.script('scripts/module/ui/widget/back_and_setting_header.gd', BackAndSettingHeader);

    // ================================================================== RedDot (red_dot.gd)
    var RED_DOT_PATH = 'scripts/module/ui/red_dot/red_dot.gd';
    function RedDot(node) {
        this.node = node;
        this.dot_ids = (node.P.dot_ids || []).slice();                          // :7
        this._h = null;
    }
    RedDot.prototype = {
        _ready: function () {                                                   // :9-11
            var self = this;
            this._refresh();
            if (typeof MDRedDot === 'undefined') return;
            this._h = function (id, count) { self._on_count_changed(id, count); };
            MDRedDot.on('count_changed', this._h);
        },
        _on_count_changed: function (id, _count) {                              // :13-15
            if (this.node._gdead) { MDRedDot.off('count_changed', this._h); return; }
            if (this.dot_ids.indexOf(id) >= 0) this._refresh();
        },
        _refresh: function () {                                                 // :17-22
            if (typeof MDRedDot !== 'undefined') {
                for (var i = 0; i < this.dot_ids.length; i++) {
                    if (MDRedDot.get_count(this.dot_ids[i]) > 0) { this.node.setVisibleG(true); return; }
                }
            }
            this.node.setVisibleG(false);
        }
    };
    MDLayout.script(RED_DOT_PATH, RedDot);
    /**
     * Chấm đỏ đặt visible = false trong scene (setting_page FeedbackBtn/Node2D) là chỗ giữ lười: script chưa chạy nên
     * không tự hiện khi đếm > 0 như Godot (_ready gốc luôn chạy). Nghe count_changed thay nó: có id nào > 0 thì dựng
     * (đặt visible true -> dựng -> _ready -> _refresh).
     */
    function lazyScriptPath(lz) {
        var s = lz.def && lz.def.s;
        return s && lz.sc && lz.sc.R[s.$] ? lz.sc.R[s.$].path : null;
    }
    function watchLazyRedDot(lz) {
        if (lz._mdRedDotWatch || typeof MDRedDot === 'undefined') return;
        lz._mdRedDotWatch = true;
        var ids = (lz.P.dot_ids || []).slice();
        function anyOn() {
            for (var i = 0; i < ids.length; i++) if (MDRedDot.get_count(ids[i]) > 0) return true;
            return false;
        }
        function h(id) {
            var par = lz.gParent;
            if (lz.real || !par || par.lazy || par._gdead) { MDRedDot.off('count_changed', h); return; }
            if (ids.indexOf(id) >= 0 && anyOn()) {
                MDRedDot.off('count_changed', h);
                lz.setProp('visible', true);
            }
        }
        if (anyOn()) { lz.setProp('visible', true); return; }
        MDRedDot.on('count_changed', h);
    }
    MDLayout.addReadyHook(function (n) {
        for (var i = 0; i < n.gChildren.length; i++) {
            var c = n.gChildren[i];
            if (c.lazy && !c.real && lazyScriptPath(c) === RED_DOT_PATH) watchLazyRedDot(c);
        }
    });

    // ================================================================== CommonLoadingPage (common_loading_page.gd)
    var LOADING_DEFAULT_KEY = 'COMMON_LOADING';                                 // :57
    var LOADING_DOT = '.', LOADING_DOT_MAX = 3, LOADING_DOT_INTERVAL = 0.5;     // :60-62
    var LOADING_BUDGET_W = 840.0, LOADING_FS_MAX = 50, LOADING_FS_MIN = 30;     // :65-67
    var LOADING_LINE_H = 75.0;                                                  // :70
    function dots(n) { var s = ''; for (var i = 0; i < n; i++) s += LOADING_DOT; return s; }
    /** :146-150: bỏ khoảng trắng hai đầu và mọi "." / "…" cuối. */
    function stripTrailingDots(s) {
        var out = String(s).replace(/^\s+|\s+$/g, '');
        while (/[.…]$/.test(out)) out = out.substring(0, out.length - 1).replace(/^\s+|\s+$/g, '');
        return out;
    }
    var CommonLoadingPage = MDUI.page({
        _init: function () {
            this._text_key = LOADING_DEFAULT_KEY;                               // :75
            this._base_text = '';                                               // :76
            this._dots = 1;                                                     // :79
            this._tick = null;                                                  // :83
        },
        _ready: function () { this._tips_label = this.node.find('Tips/TipsLabel'); },     // :72
        on_show: function (params) {                                            // :86-98
            params = params || {};
            var key = params.text !== undefined && params.text !== null ? String(params.text) : LOADING_DEFAULT_KEY;
            if (!key) key = LOADING_DEFAULT_KEY;
            this._text_key = key;
            this._dots = 1;
            this._relayout();
            var self = this;
            if (!this._tick || this._tick.dead) this._tick = this.create_tick(LOADING_DOT_INTERVAL, function () { self._on_dot_tick(); });
            // Timer.start(): đếm lại từ đầu
            this._tick.left = LOADING_DOT_INTERVAL;
            this._tick.paused = false;
        },
        on_escape: function () { return true; },                                // :103-104 nuốt back
        _on_dot_tick: function () {                                             // :113-115
            this._dots = this._dots % LOADING_DOT_MAX + 1;
            this._apply_text();
        },
        /** :120-136: cỡ chữ 50, chữ + "..." dài quá 840 thì thu theo tỉ lệ (tối thiểu 30); ô chữ cố định bề ngang. */
        _relayout: function () {
            var label = this._tips_label;
            this._base_text = stripTrailingDots(MDData.tr(this._text_key));
            var font = (label.lazy ? label.need() : label)._font();
            var full = this._base_text + dots(LOADING_DOT_MAX);
            var fs = LOADING_FS_MAX;
            var w = strW(full, font, fs);
            if (w > LOADING_BUDGET_W) {
                fs = Math.max(LOADING_FS_MIN, Math.floor(fs * LOADING_BUDGET_W / w));
                w = strW(full, font, fs);
            }
            label.setProp('theme_override_font_sizes/font_size', fs);
            label.setProp('custom_minimum_size', [Math.ceil(w), LOADING_LINE_H]);
            label.setProp('horizontal_alignment', 0);   // is_layout_rtl() = false (ngôn ngữ của game đều trái -> phải)
            this._apply_text();
        },
        _apply_text: function () {                                              // :139-140
            this._tips_label.setText(this._base_text + dots(this._dots));
        }
    });
    CommonLoadingPage._strip_trailing_dots = stripTrailingDots;
    MDLayout.script('scripts/module/ui/common/common_loading_page.gd', CommonLoadingPage);

    // ================================================================== HeaderAdaptHolder (header_adapt_holder.gd)
    var HAH_MIN_HEIGHT = 1920.0, HAH_MAX_HEIGHT = 2400.0, HAH_MIN_Y = 0.0, HAH_MAX_Y = 65.0;    // :22-25
    function HeaderAdaptHolder(node) { this.node = node; }
    HeaderAdaptHolder.prototype = {
        /** :31-36. get_viewport().size_changed: khung nhìn clone cố định sau khi MDController đặt — chỉ tính lúc ready. */
        _ready: function () { this._apply_adaptive_height(); },
        debug_recompute: function () { this._apply_adaptive_height(); },        // :40-41
        _apply_adaptive_height: function () {                                   // :54-59
            var viewH = this._resolve_view_height();
            if (viewH <= 0.0) return;
            var t = clampf((viewH - HAH_MIN_HEIGHT) / (HAH_MAX_HEIGHT - HAH_MIN_HEIGHT), 0.0, 1.0);
            var cms = vec(this.node.P.custom_minimum_size, [0, 0]);
            this.node.setProp('custom_minimum_size', [cms[0], HAH_MIN_Y + (HAH_MAX_Y - HAH_MIN_Y) * t]);
        },
        _resolve_view_height: function () { return MDLayout.view()[1]; }        // :62-65
    };
    MDLayout.script('scripts/module/game/view/compont/header_adapt_holder.gd', HeaderAdaptHolder);

    // ================================================================== ScreenEdgeAlign (screen_edge_align.gd)
    var SIDE_LEFT = 0, SIDE_RIGHT = 1;                                          // :16-17
    function ScreenEdgeAlign(node) {
        this.node = node;
        this.side = num(node.P.side, SIDE_LEFT);                                // :20
        var c = node.P.container;                                               // :24 NodePath
        this.container = c && c.np !== undefined ? String(c.np) : (typeof c === 'string' ? c : '');
    }
    ScreenEdgeAlign.SIDE_LEFT = SIDE_LEFT;
    ScreenEdgeAlign.SIDE_RIGHT = SIDE_RIGHT;
    ScreenEdgeAlign.prototype = {
        /** :27-47: chờ hai khung (bố cục xong) rồi dời offset bằng khoảng hở giữa container tham chiếu và mép màn. */
        _ready: function () {
            var self = this;
            MDUI.after(0, function () { MDUI.after(0, function () { self._align(); }); });
        },
        _align: function () {
            var n = this.node;
            if (n._gdead) return;
            var ref = this.container ? n.find(this.container) : n.gParent;
            if (!ref || !ref.isControl) {
                cc.log('ScreenEdgeAlign: khong xac dinh duoc container tham chieu (' + n.gName + ')');
                return;
            }
            var canvasW = MDLayout.view()[0];
            var gx = MDLayout.globalPos(ref)[0], rw = ref.lazy ? ref.need().gw : ref.gw;
            var leftMargin = gx, rightMargin = canvasW - (gx + rw);
            if (this.side === SIDE_LEFT && leftMargin > 0.5) {
                addOffset(n, 'offset_left', -leftMargin);
                addOffset(n, 'offset_right', -leftMargin);
            } else if (this.side === SIDE_RIGHT && rightMargin > 0.5) {
                addOffset(n, 'offset_left', rightMargin);
                addOffset(n, 'offset_right', rightMargin);
            }
        }
    };
    MDLayout.script('scripts/module/ui/extensions/screen_edge_align.gd', ScreenEdgeAlign);

    // ================================================================== FollowHomeSettingBtnY (follow_home_settingbtn_y.gd)
    function FollowHomeSettingBtnY(node) { this.node = node; this._anchor_fn = null; }
    FollowHomeSettingBtnY.prototype = {
        _ready: function () {                                                   // :15-22
            var self = this, host = this.node.gParent;
            if (!host || host.lazy || !host.isControl) {
                cc.log('FollowHomeSettingBtnY: node cha khong phai Control (' + this.node.gName + ')');
                return;
            }
            watchVis(host, function () { self._on_sync_requested(); });
            this._anchor_fn = function (y) { self._on_anchor_changed(y); };
            HomeSettingAnchor.on('anchor_changed', this._anchor_fn);
            this._on_sync_requested();
        },
        _on_anchor_changed: function (_y) {                                     // :25-26
            if (this.node._gdead) { HomeSettingAnchor.off('anchor_changed', this._anchor_fn); return; }
            this._on_sync_requested();
        },
        /** :29-46: một khung sau, dời host (offset top / bottom) để tâm dọc trùng tâm nút Settings trang chủ. */
        _on_sync_requested: function () {
            var self = this, host = this.node.gParent;
            if (!host || host.lazy || !host.isVisibleInTree()) return;
            if (!HomeSettingAnchor.has_value()) return;
            MDUI.after(0, function () {
                if (self.node._gdead || host._gdead || !host.isVisibleInTree()) return;
                if (!HomeSettingAnchor.has_value()) return;
                var curCenterY = MDLayout.globalPos(host)[1] + host.gh * 0.5;
                var delta = HomeSettingAnchor.get_settingbtn_y() - curCenterY;
                if (Math.abs(delta) < 0.5) return;
                addOffset(host, 'offset_top', delta);
                addOffset(host, 'offset_bottom', delta);
                // Godot đổi offset là đặt lại rect ngay (global_position mới cho lần đồng bộ kế tiếp trong cùng khung)
                var par = host.gParent;
                if (!(par && par.isContainer)) host._anchorLayout();
            });
        }
    };
    MDLayout.script('scripts/module/ui/extensions/follow_home_settingbtn_y.gd', FollowHomeSettingBtnY);

    // ================================================================== PANDOKU: nhún ảnh gấu tĩnh
    // Ảnh gấu / bánh bao (md_panda match_chars) là con của SpineSprite mèo đã xoá trống, gốc node ở gót chân (offset
    // -h/2) -> co giãn quanh gót. [scale x, scale y, giây] mỗi nửa nhịp: duỗi lên rồi về, lặp mãi.
    var PANDA_BOUNCE = { PandaWin: [0.975, 1.035, 0.38], PandaGoldBun: [0.95, 1.06, 0.3], PandaFail: [0.99, 1.02, 1.0] };
    function pandaBounce(page, paths) {
        if (typeof MDTween === 'undefined') return;
        for (var i = 0; i < paths.length; i++) {
            var nd = page.find(paths[i]);
            var k = PANDA_BOUNCE[paths[i].split('/').pop()];
            if (!nd || !k) continue;
            var tw = MDTween.create(page).setLoops();
            tw.tweenProperty(nd, 'scale', [k[0], k[1]], k[2]).setTrans(MDTween.TRANS.SINE).setEase(MDTween.EASE.IN_OUT);
            tw.tweenProperty(nd, 'scale', [1, 1], k[2]).setTrans(MDTween.TRANS.SINE).setEase(MDTween.EASE.IN_OUT);
        }
    }

    return {
        BtnWithTag: BtnWithTag, RoundIconBtn: RoundIconBtn, BackAndSettingHeader: BackAndSettingHeader,
        RedDot: RedDot, CommonLoadingPage: CommonLoadingPage, HeaderAdaptHolder: HeaderAdaptHolder,
        ScreenEdgeAlign: ScreenEdgeAlign, FollowHomeSettingBtnY: FollowHomeSettingBtnY,
        HomeSettingAnchor: HomeSettingAnchor,
        globalRect: globalRect, setMouseFilter: setMouseFilter, pandaBounce: pandaBounce
    };
})();
