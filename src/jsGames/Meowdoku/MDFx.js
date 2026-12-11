// FILE: src/jsGames/Meowdoku/MDFx.js
/**
 * MDFx — phản hồi / toast trong ván, port từ GDScript gốc (nhóm control):
 *   - ComboFeedbackView (Root/VBoxContainer/ComboFeedback của game_page + daily_game_page): chữ khích lệ combo
 *     (level_encourage), giọng đọc combo, bong bóng "+điểm" (LevelFlowScore), chữ Perfectly marked / Clear (FullMarkText)
 *     và chữ mèo (CatToastText) xếp chồng theo ô nguồn, điểm bay vệt sáng (effect_score_trail + effect_score_burst), ô
 *     LEVEL / SCORE + thẻ HARD trên header, điểm chạy (RollingNumber).
 *   - Toast đầu ván: BaseGameToast + GameNormalToast / GameHardToast / GoldenFishToast, GoldenFishTutorialCard, toast
 *     thắng GameWinToast (WinToast01..04).
 *   - Logic thuần: WinToastTier, WinToastMessages, StartToastTextPool (+ I18nFormat), CatToast (Config / Judge / TextPool /
 *     Tracker), GoldenFishBtnStyle.text().
 * A/B đóng băng (research/_CONTRACT.md:16-25): normal_top_ui = 6, cat_toast = 0, score_performance = 0, combo_text /
 * combo_voice chỉ dùng hằng, auto_x_fill_mode = 0 (auto_x_fill_mode_config.gd:24) -> banner auto-X không tới; nhóm chữ
 * toast đầu ván cố định 2 (game_page.gd:3095).
 * Script node: MDLayout.script(đường dẫn .gd, Ctor), phương thức giữ tên gốc. CanvasLayer ẩn trong .tscn (WinToast*,
 * GoldenFishTutorialCard) là chỗ giữ lười: gọi qua node.need().sobj.<hàm>().
 * Ngẫu nhiên: MDFx.setRandom(fn). GameState cho StartToastTextPool: MDFx.setHost(obj) (xem StartToastTextPool.resolve).
 */
var MDFx = (function () {
    var _rand = Math.random;
    var _host = null;
    var _locale = 'en';

    // ------------------------------------------------------------------ tiện ích
    function rnd() { return _rand(); }
    /** randi_range(a, b): đủ hai đầu (RandomPCG::random(int, int)). */
    function randiRange(a, b) {
        if (a > b) { var t = a; a = b; b = t; }
        return Math.min(b, a + Math.floor(rnd() * (b - a + 1)));
    }
    function randfRange(a, b) { return rnd() * (b - a) + a; }
    /** Math::round (round() của C: nửa xa 0) — giá trị int của tween_method (animation.cpp:5761 cast_from_blendwise). */
    function gdRound(x) { return x < 0 ? -Math.floor(-x + 0.5) : Math.floor(x + 0.5); }
    function clampf(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
    function num(v, dv) { return typeof v === 'number' ? v : dv; }
    /** int(x) của GDScript: cắt phần lẻ về 0 (null / thiếu -> 0). */
    function toInt(v) { var x = Number(v === undefined || v === null ? 0 : v) || 0; return x < 0 ? Math.ceil(x) : Math.floor(x); }
    /** Math::is_equal_approx (math_funcs.h): sai số CMP_EPSILON tương đối, tối thiểu CMP_EPSILON. */
    function eqApprox(a, b) {
        if (a === b) return true;
        var tol = 0.00001 * Math.abs(a);
        if (tol < 0.00001) tol = 0.00001;
        return Math.abs(a - b) < tol;
    }
    function vecEq(a, b) { return eqApprox(a[0], b[0]) && eqApprox(a[1], b[1]); }
    /** Chỗ giữ lười đã dựng -> node thật; còn lại giữ nguyên. */
    function live(n) { return n && n.lazy && n.real ? n.real : n; }
    /** Ngược của is_instance_valid. */
    function dead(n) { n = live(n); return !n || !!n._gdead; }
    /** Node thật (dựng chỗ giữ nếu cần). */
    function real(n) { return n && n.lazy ? n.need() : n; }
    /** texture = load(path) (đường dẫn gốc, không "res://"). */
    function setTex(n, path) { n.setProp('texture', path ? MDLayout.texRes(n, path) : null); }
    /** mouse_filter lúc chạy: MDInput đọc node.mouse. */
    function setMouse(n, f) {
        n = live(n);
        if (!n) return;
        n.P.mouse_filter = f;
        if (!n.lazy) n.mouse = f;
    }
    /** get_theme_color(tên) của Label (override trong .tscn / đã đặt, không thì mặc định theme). */
    function themeColor(n, key, dv) {
        n = live(n);
        var v = n ? n.P['theme_override_colors/' + key] : null;
        return v && v.c ? v.c.slice() : dv.slice();
    }
    /** Đổi offset / anchor rồi tính lại rect ngay (Control::_size_changed đồng bộ như Godot). */
    function setOffsets(n, o) {
        n = live(n);
        if (!n) return;
        for (var k in o) if (o.hasOwnProperty(k)) n.setProp(k, o[k]);
        var p = n.gParent;
        if (!n.lazy && n.isControl && !n.isLayer && p && !p.lazy && !(p.isContainer && p.gType !== 'Container')) {
            n._anchorLayout();
            n.layoutTree();
        }
    }
    // PANDOKU D: cặp chữ "Level | số" / "Score | số" căn giữa lòng viên gỗ (PandaPill, tools/md_panda.py BOARD_D) theo bề
    // ngang thật của chữ; dài hơn lòng viên (bỏ 2 đầu gỗ PANDA_PAIR_CAP) thì thu cả cặp -> level / điểm hàng chục nghìn
    // không tràn. Chữ nén ngang 0,8 như mockup, khe giữa hai chữ 14 đv.
    var PANDA_PAIR_SX = 0.8, PANDA_PAIR_GAP = 14.0, PANDA_PAIR_CAP = 36.0, PANDA_PAIR_BOX = 420.0;
    function pandaFitPair(display, title, value) {
        display = live(display); title = live(title); value = live(value);
        if (!display || !title || !value || display.lazy) return;
        var pill = live(display.find('PandaPill'));
        if (!pill) return;
        var px0 = num(pill.P.offset_left, 0), px1 = num(pill.P.offset_right, 0);
        var cx = (px0 + px1) / 2.0, maxW = px1 - px0 - 2 * PANDA_PAIR_CAP;
        var wt = title.minSize()[0], wv = value.minSize()[0];
        var total = (wt + wv) * PANDA_PAIR_SX + PANDA_PAIR_GAP;
        var k = total > maxW ? maxW / total : 1.0;
        var xr = cx - total * k / 2.0 + wt * PANDA_PAIR_SX * k, xl = xr + PANDA_PAIR_GAP * k;
        title.setProp('horizontal_alignment', 2);
        title.setProp('pivot_offset', [0, 0]);             // pivot = pivot_offset + ratio * cỡ (MDLayout.pivot): bỏ px cũ
        title.setProp('pivot_offset_ratio', [1.0, 0.5]);
        title.setProp('scale', [PANDA_PAIR_SX * k, k]);
        title._mdBaseScale = value._mdBaseScale = [PANDA_PAIR_SX * k, k];   // nảy điểm / reset nhân theo tỉ lệ này
        setOffsets(title, { anchor_left: 0.0, anchor_right: 0.0, offset_left: xr - PANDA_PAIR_BOX, offset_right: xr });
        value.setProp('horizontal_alignment', 0);
        value.setProp('pivot_offset', [0, 0]);
        value.setProp('pivot_offset_ratio', [0.0, 0.5]);
        value.setProp('scale', [PANDA_PAIR_SX * k, k]);
        setOffsets(value, { anchor_left: 0.0, anchor_right: 0.0, offset_left: xl, offset_right: xl + PANDA_PAIR_BOX });
    }
    /** add_child cho node dựng bằng code: gắn, z, bố cục ngay, _ready. */
    function addNode(parent, node) {
        parent.gAdd(node);
        node.applyZ();
        if (node.isControl && !node.isLayer) {
            if (!(parent.isContainer && parent.gType !== 'Container')) node._anchorLayout();
        } else node._applyXf();
        node.layoutTree();
        MDLayout.runReady(node);
        return node;
    }
    /** Node dựng bằng code (Control.new() / TextureRect.new()...) trong bảng tài nguyên sc. */
    function newNode(name, type, props, sc, owner) {
        return new MDLayout.Node({ n: name, t: type, p: props || {} }, sc || { R: [] }, owner || null);
    }
    /** queue_free: gỡ player animation đang chạy của cây rồi huỷ. */
    function freeNode(n) {
        n = live(n);
        if (!n || n.lazy || n._gdead) return;
        if (typeof MDAnim !== 'undefined' && MDAnim.release) MDAnim.release(n);
        n.free();
    }
    /** connect(..., CONNECT_ONE_SHOT). */
    function once(node, sig, fn) {
        var h = function () { node.off(sig, h); return fn.apply(null, arguments); };
        node.on(sig, h);
        return h;
    }
    /** Toạ độ canvas (global_position) và cỡ của Control / Node2D. */
    function gpos(n) { return MDLayout.globalPos(real(n)); }
    /** is_visible_in_tree(): CanvasItem ẩn (visible) mới tính — chỗ giữ lười alpha 0 vẫn "hiện" như Godot. */
    function visInTree(n) {
        while (n) {
            if (n.lazy && !n.real) {
                if (n.P.visible === false) return false;
                n = n.gParent;
                continue;
            }
            return live(n).isVisibleInTree();
        }
        return true;
    }
    function kidsOfType(n, type) {
        n = live(n);
        var out = [];
        if (!n || n.lazy) return out;
        for (var i = 0; i < n.gChildren.length; i++) if (n.gChildren[i].gType === type) out.push(n.gChildren[i]);
        return out;
    }
    /** PANDOKU lag: mọi node CPUParticles2D đã dựng (bỏ chỗ giữ lười) trong cây con của n. */
    function collectParticles(n, out) {
        n = live(n);
        if (!n || n.lazy) return;
        if (n.gType === 'CPUParticles2D') out.push(n);
        for (var i = 0; i < n.gChildren.length; i++) collectParticles(n.gChildren[i], out);
    }
    /** Đoạn [từ, tới] của play_section theo tên marker / giây ('' / âm = đầu / cuối). */
    function secT(a, v, dv) {
        if (v === undefined || v === null || v === '') return dv;
        if (typeof v === 'string') { var m = a && a.marks ? a.marks[v] : undefined; return m === undefined ? dv : m; }
        return v < 0 ? dv : v;
    }
    /**
     * play_section_with_markers gốc: cùng animation mà vị trí đã >= cuối đoạn thì về đầu đoạn
     * (animation_player.cpp 4.6 play_section: is_greater_or_equal_approx). MDAnim chỉ so bằng -> bù ở đây (toast thắng
     * mở lần hai sau khi đã đóng ở 1,0 > "Mark" 0,3).
     */
    function playSection(p, name, from, to) {
        if (p.name === name) {
            var a = p.get(name), st = secT(a, from, 0), en = secT(a, to, a ? a.length : 0);
            if (p.t > en || eqApprox(p.t, en)) { if (Math.abs(p.t - en) >= 1e-5) p.seek(st, true); }
        }
        p.playSection(name, from, to);
    }
    /** Color.to_html(false): rrggbb chữ thường, mỗi kênh round(v * 255) kẹp 0..255 (color.cpp _to_hex). */
    function toHtml(c) {
        var s = '';
        for (var i = 0; i < 3; i++) {
            var v = gdRound(c[i] * 255);
            v = v < 0 ? 0 : (v > 255 ? 255 : v);
            s += (v < 16 ? '0' : '') + v.toString(16);
        }
        return s;
    }

    // ------------------------------------------------------------------ RollingNumber (scripts/module/ui/extensions/rolling_number.gd)
    var RollingNumber = {
        /** roll(label, from, to, duration = 0.35, fmt = "%d", ease = OUT, trans = QUAD) -> tween | null (:15-42). */
        roll: function (label, from, to, duration, fmt, easeType, transType) {
            label = live(label);
            if (!label) return null;
            if (duration === undefined) duration = 0.35;
            if (fmt === undefined) fmt = '%d';
            if (from === to) { label.setText(MDData.fmt(fmt, [to])); if (label._mdOnText) label._mdOnText(); return null; }
            RollingNumber.kill_existing(label);
            label.setText(MDData.fmt(fmt, [from]));
            if (label._mdOnText) label._mdOnText();
            var tw = MDTween.create(label);
            // tween_method với from / to kiểu int: giá trị nội suy làm tròn (animation.cpp:5761)
            tw.tweenMethod(function (v) {
                label.setText(MDData.fmt(fmt, [gdRound(v)]));
                if (label._mdOnText) label._mdOnText();                         // PANDOKU: căn lại cặp chữ
            }, from, to, duration)
                .setEase(easeType === undefined ? MDTween.EASE.OUT : easeType)
                .setTrans(transType === undefined ? MDTween.TRANS.QUAD : transType);
            label._mdRolling = tw;
            tw.on('finished', function () { if (label._mdRolling === tw) label._mdRolling = null; });
            return tw;
        },
        /** kill_existing(label) (:45-51). Gốc gọi cả khi label null (crash) — có kiểm. */
        kill_existing: function (label) {
            label = live(label);
            if (!label || !label._mdRolling) return;
            var old = label._mdRolling;
            if (old.isValid()) old.kill();
            label._mdRolling = null;
        }
    };

    // ------------------------------------------------------------------ LevelFlowScore (level_flow_score.gd)
    var SCORE_FONT = 'assets/sprites/game/score_font/ui_mao_sz_pic_';
    var DIGIT_TEXTURES = [];
    for (var _d = 0; _d < 10; _d++) DIGIT_TEXTURES.push(SCORE_FONT + '0' + _d + '.png');      // :4-15
    var PLUS_TEXTURE = SCORE_FONT + '10.png';                                                   // :16

    function LevelFlowScore(node) {
        this.node = node;
        this._current_gain = 0;
    }
    LevelFlowScore.prototype = {
        _ready: function () {
            var n = this.node;
            this._hbox = n.find('HBox');
            this._plus = n.find('HBox/Plus');
            this._digit1 = n.find('HBox/Digit1');
            this._digit2 = n.find('HBox/Digit2');
            this._digit3 = n.find('HBox/Digit3');
            this._digit4 = n.find('HBox/Digit4');
        },
        /** set_score(gain) (:27-43): dấu cộng + tối đa 4 chữ số ảnh. */
        set_score: function (gain) {
            this._current_gain = gain;
            var digits = String(gain);
            var slots = [this._digit1, this._digit2, this._digit3, this._digit4];
            this._plus.setVisibleG(true);
            setTex(this._plus, PLUS_TEXTURE);
            for (var i = 0; i < 4; i++) {
                if (i < digits.length) {
                    slots[i].setVisibleG(true);
                    var idx = digits.charCodeAt(i) - 48;
                    if (idx < 0) idx += DIGIT_TEXTURES.length;          // chỉ số âm của mảng GDScript đếm từ cuối
                    setTex(slots[i], DIGIT_TEXTURES[idx]);
                } else slots[i].setVisibleG(false);
            }
            this._update_pivot();
        },
        /** animate_to_multiplied(multiplier, delay) (:47-57): chạy số tới gain * hệ số (int(v) cắt phần lẻ). */
        animate_to_multiplied: function (multiplier, delay) {
            var self = this, n = this.node;
            MDUI.after(delay, function () {
                if (n._gdead) return;
                var from = self._current_gain, to = from * multiplier;
                var tw = MDTween.create(n);
                tw.tweenMethod(function (v) { self.set_score(v < 0 ? Math.ceil(v) : Math.floor(v)); }, from, to, 0.25);
            });
        },
        /** get_content_width() (:60-70): tổng bề rộng tối thiểu con hiện của HBox + separation. */
        get_content_width: function () {
            var hb = live(this._hbox), w = 0, first = true;
            var sep = num(hb.P['theme_override_constants/separation'], MDLayout.TH.boxSep);
            for (var i = 0; i < hb.gChildren.length; i++) {
                var c = hb.gChildren[i];
                if (c.lazy ? c.P.visible === false : !c.gvis) continue;
                if (!first) w += sep;
                w += live(c).lazy ? 0 : live(c).minSize()[0];
                first = false;
            }
            return w;
        },
        /** _update_pivot() (:72-75): khung sau đặt size = HBox.size, pivot giữa. */
        _update_pivot: function () {
            var n = this.node, hb = this._hbox;
            MDUI.after(0, function () {
                if (n._gdead) return;
                var h = live(hb);
                n.setSize(h.gw, h.gh);
                n.setProp('pivot_offset', [n.gw * 0.5, n.gh * 0.5]);
            });
        }
    };
    MDLayout.script('scripts/module/game/view/level_flow_score.gd', LevelFlowScore);

    // ------------------------------------------------------------------ FullMarkText (full_mark_text.gd)
    var INK_BOTTOM_PERFECT = 76.0, INK_BOTTOM_CLEAR = 66.5;          // :92-93
    function FullMarkText(node) { this.node = node; }
    FullMarkText.prototype = {
        _ready: function () {
            this._perfect = this.node.find('Perfect');
            this._clear = this.node.find('Clear');
            this._anim = this.node.find('AnimationPlayer');
        },
        /** play(is_perfect) (:42-62): hiện đúng chữ, chạy Appear, hết thì tự huỷ. */
        play: function (is_perfect) {
            this._perfect.setVisibleG(is_perfect);
            this._clear.setVisibleG(!is_perfect);
            var p = this._anim.anim(), self = this;
            if (p.has('Appear')) {
                p.play('Appear');                     // play + advance(0) (:49-60): MDAnim áp khung đầu ngay
                once(this._anim, 'animation_finished', function (nm) { self._on_appear_finished(nm); });
            } else cc.log('FullMarkText: thieu animation Appear');
        },
        _on_appear_finished: function () { freeNode(this.node); },
        get_content_width: function () {
            var p = live(this._perfect), c = live(this._clear);
            if (!p.lazy && p.gvis) return p.gw;
            if (!c.lazy && c.gvis) return c.gw;
            return this.node.gw;
        },
        /** get_content_bottom_offset() (:102-106): đáy nét chữ trong hệ toạ độ node. */
        get_content_bottom_offset: function () {
            var p = live(this._perfect), isP = p.lazy ? p.P.visible !== false : p.gvis;
            var t = isP ? p : live(this._clear);
            var ink = isP ? INK_BOTTOM_PERFECT : INK_BOTTOM_CLEAR;
            return this.node.gh * num(t.P.anchor_top, 0) + num(t.P.offset_top, 0) + ink;
        }
    };
    MDLayout.script('scripts/module/game/view/full_mark_text.gd', FullMarkText);

    // ------------------------------------------------------------------ CatToastText (cat_toast_text.gd)
    var CT_DISPLAY_SCALE = 1.0, CT_INK_TOP_INSET = 2.0;             // :26, :33
    function CatToastText(node) { this.node = node; }
    CatToastText.prototype = {
        _ready: function () {
            this._texture_rect = this.node.find('Text');
            this._anim = this.node.find('AnimationPlayer');
        },
        /** play(texture) (:41-68): texture = đường dẫn ảnh; node cỡ theo ảnh, chạy Appear rồi tự huỷ. */
        play: function (texture) {
            if (!texture) { freeNode(this.node); return; }
            setTex(this._texture_rect, texture);
            var ts = MDLayout.texSize({ k: 'tex', path: texture });
            var w = ts[0] * CT_DISPLAY_SCALE, h = ts[1] * CT_DISPLAY_SCALE, n = this.node;
            n.setProp('custom_minimum_size', [w, h]);
            n.setSize(w, h);
            n.setProp('pivot_offset', [w * 0.5, h * 0.5]);
            setOffsets(this._texture_rect, { offset_left: -w * 0.5, offset_top: -h * 0.5, offset_right: w * 0.5,
                offset_bottom: h * 0.5 });
            var p = this._anim.anim(), self = this;
            if (!p.has('Appear')) return;
            p.play('Appear');
            once(this._anim, 'animation_finished', function (nm) { self._on_appear_finished(nm); });
        },
        _on_appear_finished: function () { freeNode(this.node); },
        get_content_width: function () { return live(this._texture_rect).gw; },
        get_content_top_inset: function () { return CT_INK_TOP_INSET * CT_DISPLAY_SCALE; }
    };
    MDLayout.script('scripts/module/game/view/cat_toast_text.gd', CatToastText);

    // ------------------------------------------------------------------ CatToast: Config / Judge / TextPool / Tracker
    // cat_toast_config.gd: nhóm control = VALUE_OFF (0) -> mọi điều kiện false, Judge luôn SCENE_NONE (tracker vẫn đếm)
    var CatToastConfig = {
        VALUE_OFF: 0, VALUE_PHRASE: 1, VALUE_WORD: 2, VALUE_FIXED: 3,                 // :30-39
        MIN_BOARD_SIZE: 6, MAX_TABLE_SIZE: 12,                                       // :42-45
        FIXED_FIRST_CAT_SEC: 3.0, FIXED_FIRST_CAT_STEPS: 4, FIXED_SLOW_PLACE_SEC: 35.0, FIXED_MANY_STEPS: 8,   // :48-66
        // [first_cat_sec, first_cat_steps, slow_place_sec, many_steps] theo cỡ bàn (:93-101)
        THRESHOLDS_BY_SIZE: { 6: [3.0, 3, 25.0, 6], 7: [3.0, 4, 25.0, 6], 8: [6.0, 4, 25.0, 6], 9: [6.0, 4, 35.0, 8],
            10: [6.0, 5, 35.0, 8], 11: [8.0, 5, 45.0, 9], 12: [8.0, 5, 45.0, 9] },
        is_enabled_for: function (g) { return g === 1 || g === 2 || g === 3; },
        is_word_style_for: function (g) { return g === 2 || g === 3; },
        is_fixed_text_for: function (g) { return g === 3; },
        _is_size_eligible_for: function (g, size) { return CatToastConfig.is_enabled_for(g) && size >= 6; },
        _row_for: function (size) { return CatToastConfig.THRESHOLDS_BY_SIZE[Math.min(size, 12)]; },
        is_fast_first_cat_for: function (g, size, sec, steps) {                     // :131-137
            if (!CatToastConfig._is_size_eligible_for(g, size)) return false;
            if (CatToastConfig.is_fixed_text_for(g)) return sec <= 3.0 || steps <= 4;
            var row = CatToastConfig._row_for(size);
            return sec <= row[0] || steps <= row[1];
        },
        is_slow_place_for: function (g, size, sec) {                                 // :140-146
            if (!CatToastConfig._is_size_eligible_for(g, size)) return false;
            if (CatToastConfig.is_fixed_text_for(g)) return sec >= 35.0;
            return sec >= CatToastConfig._row_for(size)[2];
        },
        is_many_steps_for: function (g, size, steps) {                               // :149-155
            if (!CatToastConfig._is_size_eligible_for(g, size)) return false;
            if (CatToastConfig.is_fixed_text_for(g)) return steps >= 8;
            return steps >= CatToastConfig._row_for(size)[3];
        },
        is_streak_eligible_for: function (g, size) { return CatToastConfig._is_size_eligible_for(g, size); }
    };

    // cat_toast_judge.gd
    var CatToastJudge = {
        Scene: { FIRST_CAT: 0, SLOW_PLACE: 1, MANY_STEPS: 2, STREAK: 3 },           // :22-27
        SCENE_NONE: -1,
        PRIORITY: [0, 1, 2, 3],
        RANDOM_WITH_FIRST_CAT: [1, 2],
        /** collect_hits(group, board_size, sec, steps, is_first_player_cat, is_consecutive) (:48-59). */
        collect_hits: function (group, size, sec, steps, isFirst, isConsec) {
            var C = CatToastConfig, hits = [];
            if (isFirst && C.is_fast_first_cat_for(group, size, sec, steps)) hits.push(0);
            if (C.is_slow_place_for(group, size, sec)) hits.push(1);
            if (C.is_many_steps_for(group, size, steps)) hits.push(2);
            if (isConsec && C.is_streak_eligible_for(group, size)) hits.push(3);
            return hits;
        },
        /** decide(..., fired, rng = null) (:68-79): cảnh chưa bắn trong ván; ưu tiên / ngẫu nhiên khi trúng FIRST_CAT. */
        decide: function (group, size, sec, steps, isFirst, isConsec, fired, rng) {
            var hits = CatToastJudge.collect_hits(group, size, sec, steps, isFirst, isConsec), fresh = [];
            for (var i = 0; i < hits.length; i++) if (fired.indexOf(hits[i]) < 0) fresh.push(hits[i]);
            if (!fresh.length) return CatToastJudge.SCENE_NONE;
            return CatToastJudge._pick(fresh, rng);
        },
        /** _pick(fresh, rng) (:82-93). */
        _pick: function (fresh, rng) {
            var i;
            if (fresh.indexOf(0) >= 0) {
                var pool = [0];
                for (i = 0; i < CatToastJudge.RANDOM_WITH_FIRST_CAT.length; i++) {
                    if (fresh.indexOf(CatToastJudge.RANDOM_WITH_FIRST_CAT[i]) >= 0) pool.push(CatToastJudge.RANDOM_WITH_FIRST_CAT[i]);
                }
                if (pool.length > 1) return pool[CatToastJudge.roll(rng, pool.length)];
            }
            for (i = 0; i < CatToastJudge.PRIORITY.length; i++) if (fresh.indexOf(CatToastJudge.PRIORITY[i]) >= 0) return CatToastJudge.PRIORITY[i];
            return CatToastJudge.SCENE_NONE;
        },
        scene_name: function (s) {                                                  // :96-106
            return ['首猫快', '长耗时', '多step', '连续正确'][s] || '不出';
        },
        /**
         * roll(rng, count) (:112-119): rng.randi_range(0, count - 1); rng null -> RNG dùng chung (ở đây MDFx.setRandom).
         * rng truyền vào là đối tượng có randi_range(a, b).
         */
        roll: function (rng, count) { return rng && rng.randi_range ? rng.randi_range(0, count - 1) : randiRange(0, count - 1); }
    };

    // cat_toast_text_pool.gd + scripts/module/game/cfg/cat_toast_texts.tres: ảnh assets/sprites/game/txt_ct_<tên>.png
    function ct(names) {
        var out = [];
        for (var i = 0; i < names.length; i++) out.push('assets/sprites/game/txt_ct_' + names[i] + '.png');
        return out;
    }
    var CatToastTextPool = {
        phrase_first_cat: ct(['quick_paws', 'speedy_paws', 'clever_paws', 'purrfect_start', 'fast_finder']),
        phrase_slow_place: ct(['nice_patience', 'steady_paws', 'calm_paws', 'patient_paws']),
        phrase_many_steps: ct(['smart_moves', 'sharp_thinking', 'logic_master', 'clever_path']),
        phrase_streak: ct(['purrfect_streak', 'paw_chain', 'double_paws', 'pawsome_pair', 'clever_streak']),
        word_first_cat: ct(['w_fast', 'w_flash', 'w_cool', 'w_wow']),
        word_slow_place: ct(['w_bingo', 'w_bravo', 'w_super']),
        word_many_steps: ct(['w_logic', 'w_genius', 'w_master', 'w_expert']),
        word_streak: ct(['w_nonstop', 'w_combo']),
        fixed_by_scene: ct(['w_fast', 'w_bingo', 'w_master', 'w_combo']),
        /** pick(group, scene, rng = null) -> đường dẫn ảnh | null (cat_toast_text_pool.gd:48-56). */
        pick: function (group, scene, rng) {
            if (CatToastConfig.is_fixed_text_for(group)) {
                if (scene < 0 || scene >= this.fixed_by_scene.length) return null;
                return this.fixed_by_scene[scene];
            }
            var pool = this._pool_for(group, scene);
            if (!pool.length) return null;
            return pool[CatToastJudge.roll(rng, pool.length)];
        },
        /** _pool_for(group, scene) (:59-71). */
        _pool_for: function (group, scene) {
            var w = CatToastConfig.is_word_style_for(group);
            switch (scene) {
                case 0: return w ? this.word_first_cat : this.phrase_first_cat;
                case 1: return w ? this.word_slow_place : this.phrase_slow_place;
                case 2: return w ? this.word_many_steps : this.phrase_many_steps;
                case 3: return w ? this.word_streak : this.phrase_streak;
            }
            return [];
        }
    };

    /** CatToastTracker (cat_toast_tracker.gd): đếm mèo người chơi đặt + cảnh đã bắn trong ván; lưu / khôi phục. */
    function CatToastTracker() {
        this._fired = []; this._level_key = ''; this._last_cat_sec = 0; this._last_cat_step = 0;
        this._player_cat_count = 0; this._last_delta_sec = 0; this._last_delta_step = 0;
    }
    CatToastTracker.prototype = {
        begin_session: function () { this.restore_state({}); },
        /** export_state() -> {last_cat_sec, last_cat_step, player_cat_count, fired, level_key} (:52-59). */
        export_state: function () {
            return { last_cat_sec: this._last_cat_sec, last_cat_step: this._last_cat_step,
                player_cat_count: this._player_cat_count, fired: this._fired.slice(), level_key: this._level_key };
        },
        restore_state: function (d) {                                               // :70-79
            d = d || {};
            this._last_cat_sec = Number(d.last_cat_sec === undefined ? 0 : d.last_cat_sec) || 0;
            this._last_cat_step = toInt(d.last_cat_step);
            this._player_cat_count = toInt(d.player_cat_count);
            if (d.hasOwnProperty('fired')) {
                this._fired = [];
                for (var i = 0; i < d.fired.length; i++) this._fired.push(toInt(d.fired[i]));
            }
            if (d.hasOwnProperty('level_key')) this._level_key = String(d.level_key);
        },
        sync_level: function (key) { if (key !== this._level_key) { this._level_key = key; this._fired = []; } },   // :87-90
        /** on_player_cat_placed(group, board_size, operable_sec, step_used, rng = null) -> scene | -1 (:98-114). */
        on_player_cat_placed: function (group, size, sec, step, rng) {
            this._player_cat_count++;
            var isFirst = this._player_cat_count === 1;
            var dSec = Math.max(0, sec - this._last_cat_sec), dStep = Math.max(0, step - this._last_cat_step);
            this._last_delta_sec = dSec;
            this._last_delta_step = dStep;
            var isConsec = !isFirst && dStep === 1;
            var scene = CatToastJudge.decide(group, size, dSec, dStep, isFirst, isConsec, this._fired, rng);
            this._last_cat_sec = sec;
            this._last_cat_step = step;
            if (scene !== CatToastJudge.SCENE_NONE) this._fired.push(scene);
            return scene;
        },
        fired_scenes: function () { return this._fired.slice(); },
        player_cat_count: function () { return this._player_cat_count; },
        last_delta_sec: function () { return this._last_delta_sec; },
        last_delta_step: function () { return this._last_delta_step; },
        clear_fired: function () { this._fired = []; }
    };

    // ------------------------------------------------------------------ ComboFeedbackView (combo_feedback_view.gd)
    var BUBBLE_HEIGHT = 83.0, BUBBLE_GAP = 10.0, CAT_TOP_UNSCALED = 50.0;         // :15-17
    var ENCOURAGE_INK_CENTER_OFFSET = 3.0;                                          // :27
    var SE_FLY_DURATION = 0.57, SE_BOUNCE_SCALE = 1.2, SE_BOUNCE_UP = 0.1, SE_BOUNCE_DOWN = 0.2;   // :38-41
    var SE_TRAIL_Z = 41, SE_TRAIL_LINGER = 0.067, SE_FLY_DELAY = 0.8;              // :42-46
    // PANDOKU lag (05/11, anh: "mỗi lần ra effect ... vẫn bị giật"): mỗi lần đặt gấu dựng mới bong bóng điểm, vệt bay, nổ
    // điểm (~120 node JSB + 50 sprite hạt) rồi huỷ -> giữ lại tối đa SE_POOL_MAX bản ẩn mỗi loại, lần sau dùng lại.
    // Bề rộng bong bóng chỉ theo số điểm -> nhớ theo gain thay vì dựng bong bóng tạm để đo.
    var SE_POOL_MAX = 4, _seHalfW = {};
    var HARD_ICON_TEXTURE = 'assets/sprites/game/hard.png';                         // :13
    var CAT_TOAST_LINE_GAP = 4.0;                                                   // :714
    var HARD_TAG_LBL_OVERFLOW = 110.0, HARD_TAG_SUPER_FONT_DELTA = 10;              // :953, :959
    var ENCOURAGE_PLAYER = 'AnimationPlayer2', ENCOURAGE_LEVEL_MAX = 10;            // combo_text_config.gd:45, :48
    // combo_voice_config.gd:41-52, :63-64 (giá trị nhóm không đổi bảng): clampi(combo, 3, 12) -> Kind
    var COMBO_VOICE = { 3: 'VOICE_NICE_S6', 4: 'VOICE_GREAT_S6', 5: 'VOICE_PERFECT_S6', 6: 'VOICE_EXCELLENT_S6',
        7: 'VOICE_AMAZING_S6', 8: 'VOICE_UNBELIEVABLE_S6', 9: 'VOICE_UNREAL_S10', 10: 'VOICE_INSANE_S10',
        11: 'VOICE_EPIC_S10', 12: 'VOICE_BREATHTAKING_S10' };
    // score_performance (đóng băng 0): bảng màu theo bậc (:1119-1122) — chỉ dùng khi bật
    function hexColor(h) {
        return [parseInt(h.substr(1, 2), 16) / 255, parseInt(h.substr(3, 2), 16) / 255, parseInt(h.substr(5, 2), 16) / 255, 1];
    }
    var STAGE_COLORS = {
        3: [hexColor('#4B9DFA'), hexColor('#F17E11'), hexColor('#DC2DE5')],
        5: [hexColor('#5FB960'), hexColor('#4B9DFA'), hexColor('#F17E11'), hexColor('#ED595B'), hexColor('#DC2DE5')]
    };

    function comboVoice(combo) { return COMBO_VOICE[Math.max(3, Math.min(12, combo))]; }

    /** cubic-bezier CSS (x1, y1, x2, y2) tại t: Newton 8 vòng trên x (:1416-1430). */
    function cubicBezierEase(t, x1, y1, x2, y2) {
        var cx = 3.0 * x1, bx = 3.0 * (x2 - x1) - cx, ax = 1.0 - cx - bx;
        var cy = 3.0 * y1, by = 3.0 * (y2 - y1) - cy, ay = 1.0 - cy - by;
        var g = t;
        for (var i = 0; i < 8; i++) {
            var xv = ((ax * g + bx) * g + cx) * g, dx = (3.0 * ax * g + 2.0 * bx) * g + cx;
            if (Math.abs(dx) < 1e-07) break;
            g -= (xv - t) / dx;
        }
        return ((ay * g + by) * g + cy) * g;
    }

    function ComboFeedbackView(node) {
        this.node = node;
        this._encourage_instance = null;
        this._auto_x_banner_instance = null;      // auto-X (:308-569): không tới với auto_x_fill_mode 0
        this._displayed_score = 0;
        this._is_hard = false;
        this._is_super_hard = false;
        this._is_golden_fish = false;
        this._level_value_num = -1;
        this._reset_generation = 0;
        this._last_clamped_center_x = -1.0;
        this._last_clamped_source_pos = [-1.0, -1.0];
        this._share_center_with_text = false;
        // @export cat_toast_texts = cat_toast_texts.tres (game_page.tscn:1681)
        this.cat_toast_texts = CatToastTextPool;
        this._text_lines = [];
        this._score_fx_root = null;               // score_effect.tscn chỉ dựng khi score_performance bật
        this._score_fx_digits = -1;
        this._score_base_color = [1, 1, 1, 1];
        this._score_stage = 0; this._score_stage_count = 0;
        this._pending_stage = -1; this._pending_stage_count = 0;
        this._hard_tag = null; this._hard_tag_icon = null; this._hard_tag_lbl = null;
        this._level_fire = null;
    }
    ComboFeedbackView.prototype = {
        get_score_display: function () { return live(this._score_display); },
        get_encourage_instance: function () { return this._encourage_instance; },

        /** _ready (:97-166). */
        _ready: function () {
            var n = this.node;
            n.setZ(10);
            this._combo_label = n.find('ComboLabel');
            this._combo_label.setVisibleG(false);
            this._board_view = n.find('../BoardContainer/BoardView');
            this._score_display = n.find('../Header/ScoreDisplay');
            this._level_label = n.find('../Header/LevelLabel');
            this._level_display = n.find('../Header/LevelDisplay');
            if (this._score_display) {
                this._score_value_label = this._score_display.find('Value');
                this._score_title_label = this._score_display.find('Title');
                if (this._score_value_label) this._score_base_color = themeColor(this._score_value_label, 'font_color', MDLayout.TH.labelColor);
            }
            if (this._level_display) {
                this._level_value_label = this._level_display.find('Value');
                this._level_title_label = this._level_display.find('Title');
                // _level_fire (:115-122) chỉ hiện ở nhóm fire_prefix (normal_top_ui 4, :1046) — nhóm 6 không dựng
            }
            var header = n.find('../Header');
            if (header && !header.lazy) {
                // thẻ HARD dựng bằng code (:124-163)
                var tag = this._hard_tag = newNode('HardTag', 'Control', { layout_mode: 1, anchor_top: 0.5, anchor_bottom: 0.5,
                    offset_left: 685.0, offset_right: 835.0, offset_top: -72.0, offset_bottom: 46.0, visible: false,
                    mouse_filter: 2, z_index: 10 }, header.sc, header.owner);
                addNode(header, tag);
                var icon = this._hard_tag_icon = newNode('Icon', 'TextureRect', { expand_mode: 1, stretch_mode: 5, layout_mode: 1,
                    anchor_left: 0.5, anchor_right: 0.5, offset_left: -22.0, offset_right: 22.0, offset_top: 14.0,
                    offset_bottom: 62.0 }, header.sc, header.owner);
                setTex(icon, HARD_ICON_TEXTURE);
                addNode(tag, icon);
                var lp = { text: 'GAME_HARD_TAG', horizontal_alignment: 1, vertical_alignment: 1,
                    'theme_override_colors/font_color': { c: [0.576, 0.353, 0.353, 1.0] },
                    'theme_override_font_sizes/font_size': 58, layout_mode: 1,
                    anchor_left: 0, anchor_top: 1, anchor_right: 1, anchor_bottom: 1, offset_top: -60.0 };
                if (this._level_value_label && live(this._level_value_label).P['theme_override_fonts/font']) {
                    lp['theme_override_fonts/font'] = live(this._level_value_label).P['theme_override_fonts/font'];
                }
                this._hard_tag_lbl = newNode('Label', 'Label', lp, header.sc, header.owner);
                addNode(tag, this._hard_tag_lbl);
            }
            this._update_display_visibility();
            this._score_display = live(this._score_display);
            this._score_value_label = live(this._score_value_label);
            this._level_display = live(this._level_display);
            this._level_value_label = live(this._level_value_label);
            this._level_title_label = live(this._level_title_label);
            this._score_title_label = live(this._score_title_label);
            var selfFx = this;
            if (this._score_value_label) this._score_value_label._mdOnText = function () { selfFx._fit_score_pair(); };
            this._displayed_score = 0;
            this._set_score_text_immediate(this._displayed_score);
        },

        /** show_combo(combo, cell_global_pos, total_score, gain) (:168-173). */
        show_combo: function (combo, cellPos, total, gain) {
            this._show_encourage_fixed(combo);
            this._play_combo_feedback_voice(combo);
            this._update_score_label(total);
            this.show_score_bubble(cellPos, gain);
        },
        show_combo_text_only: function (combo) {
            this._show_encourage_fixed(combo);
            this._play_combo_feedback_voice(combo);
        },
        /** SoundManager.play_people_voice(ABTestManager.combo_voice.get_combo_voice(combo)) (:185-186). */
        _play_combo_feedback_voice: function (combo) { MDSound.playPeopleVoice(comboVoice(combo)); },

        /** show_score_only(cell_global_pos, gain, total_score, like_hand_hw = 0) (:192-204). */
        show_score_only: function (cellPos, gain, total, likeHandHw) {
            likeHandHw = likeHandHw || 0;
            this._update_score_label(total);
            var tmp = MDLayout.instance('level_flow_score', this.node);
            tmp.sobj.set_score(gain);
            var hws = [tmp.sobj.get_content_width() * 0.5];
            if (likeHandHw > 0.0) hws.push(likeHandHw);
            freeNode(tmp);
            var cx = this.compute_clamped_center_x(this._local(cellPos), hws, likeHandHw > 0.0);
            this.show_score_bubble(cellPos, gain, cx);
        },

        /** reset(score = 0) (:206-223). */
        reset: function (score) {
            this._reset_generation++;
            this._last_clamped_source_pos = [-1.0, -1.0];
            this._clear_pending_score_stage();
            this._last_clamped_center_x = -1.0;
            this._combo_label.setVisibleG(false);
            // bản đang chạy huỷ như gốc; bản dùng lại (_encourage_spare, ẩn — PANDOKU lag) giữ qua màn
            if (this._encourage_instance) { freeNode(this._encourage_instance); this._encourage_instance = null; }
            this._auto_x_banner_instance = null;
            this._cleanup_residual_effects();
            this._update_display_visibility();
            this._displayed_score = score || 0;
            this._set_score_text_immediate(this._displayed_score);
        },
        /** _cleanup_residual_effects() (:226-241): bong bóng điểm còn sót + vệt / nổ điểm trên host. */
        _cleanup_residual_effects: function () {
            var kids = this.node.gChildren.slice(), i;
            for (i = 0; i < kids.length; i++) if (!kids[i].lazy && kids[i].sobj instanceof LevelFlowScore) freeNode(kids[i]);
            var host = this._get_effect_host();
            if (host) {
                var hk = host.gChildren.slice();
                for (i = 0; i < hk.length; i++) {
                    var c = hk[i];
                    if (c.lazy) continue;
                    if (c.find('ScoreTrail') || c.find('GlowAlp')) freeNode(c);
                }
            }
            var svl = this._score_value_label ? live(this._score_value_label) : null;
            if (svl) { var bs = svl._mdBaseScale || [1, 1]; svl.setScaleG(bs[0], bs[1]); }   // PANDOKU: tỉ lệ căn cặp chữ
            if (this._score_fx_root) this._score_fx_root.setScaleG(1, 1);
        },

        show_encourage_for_combo: function (combo) {
            this._show_encourage_fixed(combo);
            this._play_combo_feedback_voice(combo);
        },
        /** _show_encourage_fixed(combo) (:252-257): level_encourage giữa ngang, trên bàn. */
        _show_encourage_fixed: function (combo) {
            var inst = this._take_encourage();
            inst.setProp('position', [this.node.gw * 0.5, this._encourage_center_y()]);
            this._play_encourage_anim(inst, combo);
        },
        /**
         * PANDOKU lag (05/11): chữ khích lệ combo dựng mới mỗi lần đặt gấu (~40 emitter, bậc combo nào phát thì dựng sprite
         * hạt bậc đó) -> giữ MỘT bản: đang chạy hoặc đã ẩn thì xoá sạch hạt, RESET (emitting / màu / ảnh về mặc định), dùng
         * lại; lần đầu / bản chết mới instance. Gốc: _kill_encourage (huỷ bản đang chạy) rồi instance.
         */
        _take_encourage: function () {
            var inst = this._encourage_instance || this._encourage_spare;
            this._encourage_instance = null;
            this._encourage_spare = null;
            if (inst && !dead(inst) && inst.gParent === this.node) {
                inst._mdEncTok = (inst._mdEncTok || 0) + 1;            // handler animation_finished của lượt cũ thôi tác dụng
                var ps = [], i;
                collectParticles(inst, ps);
                for (i = 0; i < ps.length; i++) if (ps[i].particles) ps[i].particles.clear();
                var p = inst.find(ENCOURAGE_PLAYER).anim();
                p.stop();
                if (p.has('RESET')) p.play('RESET');
                inst.setVisibleG(true);
                this.node.moveChild(inst, -1);
                return inst;
            }
            if (inst && !dead(inst)) freeNode(inst);
            return MDLayout.instance('level_encourage', this.node);
        },
        /** _encourage_center_y() (:279-286): giữa khoảng trống trên thanh tiến độ mèo / trên bàn. */
        _encourage_center_y: function () {
            var barTop = this._fused_progress_bar_top_y();
            if (barTop >= 0.0) return barTop * 0.5 + ENCOURAGE_INK_CENTER_OFFSET;
            var boardTop = 200.0;
            if (this._board_view) boardTop = gpos(this._board_view)[1] - gpos(this.node)[1];
            return boardTop * 0.5 + 11;
        },
        _fused_progress_bar_top_y: function () {
            var bar = this.node.find('../BoardContainer/CatProgressBar');
            if (!bar || !visInTree(bar)) return -1.0;
            return gpos(bar)[1] - gpos(this.node)[1];
        },
        /** _play_encourage_anim(instance, combo) (:571-585): Encourage01_<clampi(combo - 2, 1, 10)>. */
        _play_encourage_anim: function (inst, combo) {
            this._encourage_instance = inst;
            var level = Math.max(1, Math.min(ENCOURAGE_LEVEL_MAX, combo - 2));
            var ap = inst.find(ENCOURAGE_PLAYER), self = this, tok = inst._mdEncTok || 0;
            ap.anim().play('Encourage01_' + level);
            once(ap, 'animation_finished', function () {
                if (dead(inst) || (inst._mdEncTok || 0) !== tok) return;
                if (self._encourage_instance === inst) self._encourage_instance = null;
                // PANDOKU lag: ẩn, giữ làm bản dùng lại (_take_encourage) thay cho huỷ
                if (self._encourage_spare && self._encourage_spare !== inst && !dead(self._encourage_spare)) { freeNode(inst); return; }
                inst.setVisibleG(false);
                self._encourage_spare = inst;
            });
        },
        _kill_encourage: function () {
            if (this._encourage_instance) { freeNode(this._encourage_instance); this._encourage_instance = null; }
            if (this._encourage_spare) { if (!dead(this._encourage_spare)) freeNode(this._encourage_spare); this._encourage_spare = null; }
        },
        /**
         * PANDOKU lag (05/11): dựng sẵn bản khích lệ (ẩn, làm bản dùng lại cho _take_encourage) — trang gọi lúc launcher dựng
         * sẵn bàn rồi mở lười các con của nó; trả node (hoặc null nếu đã có bản).
         */
        prewarm_encourage: function () {
            if (this._encourage_instance || (this._encourage_spare && !dead(this._encourage_spare))) return null;
            var inst = MDLayout.instance('level_encourage', this.node);
            inst.setVisibleG(false);
            this._encourage_spare = inst;
            return inst;
        },
        /**
         * PANDOKU lag (06/11): một bong bóng điểm (level_flow_score) dựng sẵn vào pool + nạp ảnh dấu cộng / 10 chữ số (lần đặt
         * gấu đầu tiên 91 ms BlueStacks). Trả node để launcher mở nốt chỗ giữ lười; pool đã có thì null.
         */
        prewarm_se_bubble: function () {
            var pool = this._se_bubble_pool;
            if (pool && pool.length) return null;
            var b = MDLayout.instance('level_flow_score', this.node);
            if (!b) return null;
            if (b.sobj) { b.sobj.set_score(1234); b.sobj.set_score(5678); b.sobj.set_score(90); }
            this._pool_put('_se_bubble_pool', b);
            return b;
        },
        /** get_score_bubble_y_offset() (:592-594). */
        get_score_bubble_y_offset: function () {
            var s = this._board_view ? live(this._board_view).gsx : 1.0;
            if (s === undefined) s = num(live(this._board_view).getProp('scale:x'), 1);
            return BUBBLE_HEIGHT + BUBBLE_GAP + CAT_TOP_UNSCALED * s;
        },
        /** compute_clamped_center_x(cell_local_pos, half_widths, share_with_text = false) (:600-610). */
        compute_clamped_center_x: function (cellLocal, halfWidths, share) {
            var m = 0.0;
            for (var i = 0; i < halfWidths.length; i++) m = Math.max(m, halfWidths[i]);
            this._last_clamped_source_pos = [cellLocal[0], cellLocal[1]];
            this._last_clamped_center_x = clampf(cellLocal[0], m, this.node.gw - m);
            this._share_center_with_text = !!share;
            if (share) this._realign_text_lines_x(cellLocal);
            return this._last_clamped_center_x;
        },
        get_last_clamped_center_x: function () { return this._last_clamped_center_x; },
        clear_last_clamped_center_x: function () {
            this._last_clamped_center_x = -1.0;
            this._last_clamped_source_pos = [-1.0, -1.0];
            this._share_center_with_text = false;
        },
        /** _collect_se_half_widths(gain, like_hand_hw) (:636-646): đo bong bóng tạm. */
        _collect_se_half_widths: function (gain, likeHandHw) {
            var hws = [];
            if (likeHandHw > 0.0) hws.push(likeHandHw);
            var hw = _seHalfW[gain];
            if (hw === undefined) {
                // PANDOKU lag (06/11): đo bằng bản ẩn trong pool (bề rộng chỉ theo ảnh chữ số); chưa có thì dựng một bản rồi
                // cất vào pool — show_se_bubble lấy luôn (gốc: dựng bản tạm rồi huỷ — hai lần dựng trong một cú chạm)
                var b = this._take_pooled('_se_bubble_pool', this.node);
                if (!b) b = MDLayout.instance('level_flow_score', this.node);
                b.sobj.set_score(gain);
                hw = _seHalfW[gain] = b.sobj.get_content_width() * 0.5;
                this._pool_put('_se_bubble_pool', b);
            }
            hws.push(hw);
            return hws;
        },
        /** PANDOKU lag: lấy bản ẩn còn sống dưới đúng host trong pool (this[key]); không có -> null (gọi instance). */
        _take_pooled: function (key, host) {
            var pool = this[key];
            while (pool && pool.length) {
                var n = pool.pop();
                if (dead(n)) continue;
                if (n.gParent === host) { n.setVisibleG(true); host.moveChild(n, -1); return n; }
                freeNode(n);
            }
            return null;
        },
        /** PANDOKU lag: hiệu ứng chạy xong -> ẩn, cất vào pool (đầy thì huỷ như cũ). */
        _pool_put: function (key, n) {
            if (dead(n)) return;
            var pool = this[key] || (this[key] = []);
            if (pool.length >= SE_POOL_MAX) { freeNode(n); return; }
            n.setVisibleG(false);
            pool.push(n);
        },
        /** _clamp_bubble_x(bubble) (:649-652): giữ phần nội dung trong bề ngang view. */
        _clamp_bubble_x: function (b) {
            b = live(b);
            var cw = b.sobj && b.sobj.get_content_width ? b.sobj.get_content_width() : b.gw;
            var inset = (b.gw - cw) * 0.5;
            b.setProp('position:x', clampf(b.gx, -inset, this.node.gw - cw - inset));
        },
        /** show_score_bubble(global_pos, gain, clamped_x = -1) (:654-670). */
        show_score_bubble: function (globalPos, gain, clampedX) {
            if (clampedX === undefined) clampedX = -1.0;
            var b = MDLayout.instance('level_flow_score', this.node);
            b.find('HBox').setProp('modulate:a', 0.0);
            b.sobj.set_score(gain);
            var lp = this._local(globalPos);
            var cx = clampedX >= 0.0 ? clampedX : lp[0];
            b.setPos(cx - b.gw * 0.5, lp[1] - this.get_score_bubble_y_offset());
            this._clamp_bubble_x(b);
            var ap = b.find('AnimationPlayer');
            ap.anim().play('Appear');
            ap.on('animation_finished', function () { if (!dead(b)) freeNode(b); });
            return b;
        },
        /** show_full_mark_text(cell_global_pos, is_perfect) (:681-689). */
        show_full_mark_text: function (cellPos, isPerfect) {
            var t = MDLayout.instance('full_mark_text', this.node);
            var lp = this._local(cellPos);
            var baseY = lp[1] + this.get_full_mark_text_y_offset();
            t.setProp('position:y', baseY);
            t.sobj.play(isPerfect);
            this._register_text_line(t, baseY, lp);
            return t;
        },

        // ---------------- xếp dòng chữ theo ô nguồn (:722-808)
        _register_text_line: function (node, baseY, src) {
            this._text_lines = this._text_lines.filter(function (l) { return !dead(l); });
            node._mdFbSource = [src[0], src[1]];
            node._mdFbBaseY = baseY;
            var at = node.sobj instanceof FullMarkText ? this._first_cat_toast_line_index(src) : this._text_lines.length;
            this._text_lines.splice(at, 0, node);
            // tree_exited -> _on_text_line_gone (:732): dòng đã huỷ được lọc ở mỗi lần dùng danh sách
            this._relayout_text_lines(src);
            this._position_text_line_x(node, src);
        },
        _first_cat_toast_line_index: function (src) {
            for (var i = 0; i < this._text_lines.length; i++) {
                var l = this._text_lines[i];
                if (vecEq(l._mdFbSource || [-1, -1], src) && l.sobj instanceof CatToastText) return i;
            }
            return this._text_lines.length;
        },
        _relayout_text_lines: function (src) {
            this._text_lines = this._text_lines.filter(function (l) { return !dead(l); });
            var m = [], i;
            for (i = 0; i < this._text_lines.length; i++) if (vecEq(this._text_lines[i]._mdFbSource || [-1, -1], src)) m.push(this._text_lines[i]);
            if (!m.length) return;
            var nextY = +(m[0]._mdFbBaseY || 0.0);
            for (i = 0; i < m.length; i++) {
                var nd = m[i];
                nd.setProp('position:y', i === 0 ? nextY : nextY - this._content_top_inset_of(nd));
                nextY = nd.gy + this._content_bottom_of(nd) + CAT_TOAST_LINE_GAP;
            }
        },
        _realign_text_lines_x: function (src) {
            this._text_lines = this._text_lines.filter(function (l) { return !dead(l); });
            for (var i = 0; i < this._text_lines.length; i++) {
                if (vecEq(this._text_lines[i]._mdFbSource || [-1, -1], src)) this._position_text_line_x(this._text_lines[i], src);
            }
        },
        _position_text_line_x: function (node, src) {
            var cx = src[0];
            if (this._share_center_with_text && this._last_clamped_center_x >= 0.0 && vecEq(this._last_clamped_source_pos, src)) {
                cx = this._last_clamped_center_x;
            }
            node.setProp('position:x', cx - node.gw * 0.5);
            this._clamp_bubble_x(node);
        },
        _on_text_line_gone: function (node) {
            var i = this._text_lines.indexOf(node);
            if (i >= 0) this._text_lines.splice(i, 1);
        },
        _content_bottom_of: function (n) { return n.sobj && n.sobj.get_content_bottom_offset ? n.sobj.get_content_bottom_offset() : n.gh; },
        _content_top_inset_of: function (n) { return n.sobj && n.sobj.get_content_top_inset ? n.sobj.get_content_top_inset() : 0.0; },

        /** show_cat_toast_text(cell_global_pos, group, scene) (:818-833) — cat_toast 0: base_game_page không gọi tới. */
        show_cat_toast_text: function (cellPos, group, scene) {
            if (!this.cat_toast_texts) return null;
            var tex = this.cat_toast_texts.pick(group, scene);
            if (!tex) return null;
            var t = MDLayout.instance('cat_toast_text', this.node);
            t.sobj.play(tex);
            var lp = this._local(cellPos);
            var baseY = lp[1] + this.get_full_mark_text_y_offset();
            t.setProp('position:y', baseY);
            this._register_text_line(t, baseY, lp);
            return t;
        },
        /** get_full_mark_text_y_offset() (:843-845). */
        get_full_mark_text_y_offset: function () {
            var s = this._board_view ? live(this._board_view).gsx : 1.0;
            if (s === undefined) s = 1.0;
            return CAT_TOP_UNSCALED * s + BUBBLE_GAP;
        },
        set_golden_fish: function (on) { this._is_golden_fish = !!on; },
        set_level_value: function (lv) { this._level_value_num = lv; },
        set_super_hard: function (on) { this._is_super_hard = !!on; },
        set_hard: function (on) { this._is_hard = !!on; this._update_display_visibility(); },
        refresh_display_visibility: function () { this._update_display_visibility(); },

        /** _update_display_visibility() (:881-936) — normal_top_ui 6: shows_hard_tag (normal_top_ui_config.gd:77-82). */
        _update_display_visibility: function () {
            if (this._score_display) this._score_display.setVisibleG(true);
            if (this._level_label) this._level_label.setVisibleG(false);
            if (this._level_display) this._level_display.setVisibleG(!this._is_golden_fish);
            var hardStacked = this._is_hard && !this._is_golden_fish;
            var showHardTag = hardStacked;              // && top_ui.shows_hard_tag() == true (nhóm 6)
            // PANDOKU D: thẻ HARD không có chỗ trong đầu trang mockup (đè lên viên Score) -> ẩn; hộp Level / Score cố định
            if (this._hard_tag) this._hard_tag.setVisibleG(false);
            if (this._hard_tag_lbl) this._hard_tag_lbl.setText(this._is_super_hard ? 'GAME_SUPER_HARD_TAG' : 'GAME_HARD_TAG');
            var three = false;
            if (this._level_display) setOffsets(this._level_display, { offset_left: three ? 220.0 : 274.0, offset_right: three ? 420.0 : 530.0 });
            if (this._score_display) {
                if (this._is_golden_fish) setOffsets(this._score_display, { anchor_left: 0.5, anchor_right: 0.5, offset_left: -100.0, offset_right: 100.0 });
                else setOffsets(this._score_display, { anchor_left: 1.0, anchor_right: 1.0, offset_left: three ? -615.0 : -502.0,
                    offset_right: three ? -465.0 : -302.0 });
            }
            this._apply_hard_tag_layout(false);         // top_ui.is_swap_fire() false (nhóm 6, :85-86)
            this._apply_level_title(hardStacked);
            this._fit_score_pair();
        },
        _fit_level_pair: function () { pandaFitPair(this._level_display, this._level_title_label, this._level_value_label); },
        _fit_score_pair: function () { pandaFitPair(this._score_display, this._score_title_label, this._score_value_label); },
        /** _apply_hard_tag_layout(swap) (:961-998) — nhánh swap (normal_top_ui 1) không tới. */
        _apply_hard_tag_layout: function () {
            var icon = this._hard_tag_icon, lbl = this._hard_tag_lbl;
            if (!icon || !lbl) return;
            var vf = this._level_value_label ? live(this._level_value_label).P['theme_override_fonts/font'] : null;
            if (vf) lbl.setProp('theme_override_fonts/font', vf);
            lbl.setProp('theme_override_font_sizes/font_size', this._hard_tag_font_size(58));
            setOffsets(icon, { anchor_left: 0.5, anchor_top: 0, anchor_right: 0.5, anchor_bottom: 0, offset_left: -22.0,
                offset_right: 22.0, offset_top: 14.0, offset_bottom: 62.0 });
            setOffsets(lbl, { anchor_left: 0, anchor_top: 1, anchor_right: 1, anchor_bottom: 1, offset_top: -60.0,
                offset_bottom: 0.0, offset_left: -HARD_TAG_LBL_OVERFLOW, offset_right: HARD_TAG_LBL_OVERFLOW });
        },
        _hard_tag_font_size: function (base) { return this._is_super_hard ? base - HARD_TAG_SUPER_FONT_DELTA : base; },
        /** _apply_level_title(hard_stacked, top_ui) (:1019-1048) — nhóm 6: không merge_level, không fire_prefix. */
        _apply_level_title: function () {
            if (this._level_title_label) {
                this._level_title_label.setText('GAME_HEADER_LEVEL');
                setOffsets(this._level_title_label, { offset_left: 0.0 });
            }
            if (this._level_value_label) {
                if (this._level_value_num >= 0) this._level_value_label.setText(MDData.fmt('%d', [this._level_value_num]));
                setOffsets(this._level_value_label, { offset_left: 0.0 });
            }
            this._fit_level_pair();
        },
        set_level: function (lv) {
            if (this._level_value_label) this._level_value_label.setText(MDData.fmt('%d', [lv]));
            this._fit_level_pair();
        },
        _set_score_text_immediate: function (v) {
            RollingNumber.kill_existing(this._score_value_label);
            if (this._score_value_label) this._score_value_label.setText(MDData.fmt('%d', [v]));
            this._fit_score_pair();
            this._layout_score_fx_by_digits(v);
        },
        _update_score_label: function (total) {
            if (this._score_value_label) RollingNumber.roll(this._score_value_label, this._displayed_score, total, 0.35);
            this._displayed_score = total;
            this._layout_score_fx_by_digits(total);
        },
        update_se_score: function (total) {
            if (this._score_value_label) RollingNumber.roll(this._score_value_label, this._displayed_score, total, 0.35);
            this._displayed_score = total;
            this._layout_score_fx_by_digits(total);
        },

        // ---------------- bậc điểm (score_performance; nhóm 0 chỉ gọi apply_score_stage(0, 0) -> không đổi gì)
        /** apply_score_stage(stage, stage_count) (:1202-1227); hiệu ứng score_effect.tscn không port (nhóm 0). */
        apply_score_stage: function (stage, count) {
            if (!this._score_value_label) return;
            this._clear_pending_score_stage();
            if (this._score_stage === stage && this._score_stage_count === count) return;
            this._score_stage = stage;
            this._score_stage_count = count;
            if (stage <= 0) {
                this._score_value_label.setProp('theme_override_colors/font_color', { c: this._score_base_color.slice() });
                return;
            }
            var colors = STAGE_COLORS[count] || [];
            if (stage > colors.length) return;
            this._score_value_label.setProp('theme_override_colors/font_color', { c: colors[stage - 1].slice() });
        },
        get_applied_score_stage: function () { return this._score_stage; },
        latch_score_stage: function (stage, count) { this._pending_stage = stage; this._pending_stage_count = count; },
        _flush_pending_score_stage: function () {
            if (this._pending_stage < 0) return;
            var s = this._pending_stage, c = this._pending_stage_count;
            this._clear_pending_score_stage();
            this.apply_score_stage(s, c);
        },
        _clear_pending_score_stage: function () { this._pending_stage = -1; this._pending_stage_count = 0; },
        _layout_score_fx_by_digits: function () { /* _score_fx_root null (score_performance 0) — :1357-1359 */ },

        // ---------------- điểm bay (SE) (:1386-1561)
        /** show_se_bubble(cell_global_pos, {gain, like_hand_hw}) -> bong bóng (:1386-1408). */
        show_se_bubble: function (cellPos, params) {
            params = params || {};
            var gain = params.gain || 0, lp = this._local(cellPos);
            var lh = +(params.like_hand_hw || 0.0);
            var hws = this._collect_se_half_widths(gain, lh);
            var cx = this.compute_clamped_center_x(lp, hws, lh > 0.0);
            var self = this, b = this._take_pooled('_se_bubble_pool', this.node);
            if (!b) b = MDLayout.instance('level_flow_score', this.node);
            b.sobj.set_score(gain);
            b.setPos(cx - b.gw * 0.5, lp[1] - this.get_score_bubble_y_offset());
            this._clamp_bubble_x(b);
            var ap = b.find('AnimationPlayer');
            ap.anim().play('Appear');
            once(ap, 'animation_finished', function () { self._pool_put('_se_bubble_pool', b); });
            return b;
        },
        get_se_fly_delay: function () { return SE_FLY_DELAY; },
        /** Đường bay: x theo cubic-bezier(0.2, 0, 0.8, 1), y theo (0.5, -0.343, 1, 1) (:1433-1436). */
        _se_fly_pos: function (t, from, to) {
            var px = cubicBezierEase(t, 0.2, 0.0, 0.8, 1.0), py = cubicBezierEase(t, 0.5, -0.343, 1.0, 1.0);
            return [from[0] + (to[0] - from[0]) * px, from[1] + (to[1] - from[1]) * py];
        },
        /** get_parent().get_parent() (= Root của trang). */
        _get_effect_host: function () { return this.node.gParent ? this.node.gParent.gParent : null; },
        /** play_se_fly_effect(from_global_pos, final_gain, se_score) (:1442-1479): vệt sáng bay tới ô SCORE. */
        play_se_fly_effect: function (from, finalGain, seScore) {
            var lbl = live(this._score_value_label);
            if (!lbl) return;
            var lg = gpos(lbl), to = [lg[0] + lbl.gw * 0.5, lg[1] + lbl.gh * 0.5];
            var host = this._get_effect_host();
            var trail = this._take_pooled('_se_trail_pool', host), reused = !!trail;   // PANDOKU lag: bản cũ đã có FlyTarget
            if (!trail) trail = MDLayout.instance('effect_score_trail', host);
            trail.setZ(SE_TRAIL_Z);
            var sprite = trail.find('ScoreTrail');
            if (!sprite) { freeNode(trail); return; }
            MDLayout.setGlobalPos(sprite, from);
            // Node2D.new() đặt global_position trước add_child = position (trail ở gốc canvas) — gắn trước rồi đặt
            var fly = reused ? trail.findChild('FlyTarget') : null;
            if (!fly) {
                reused = false;
                fly = newNode('FlyTarget', 'Node2D');
                addNode(trail, fly);
            }
            MDLayout.setGlobalPos(fly, from);
            if (sprite.sobj) {
                sprite.sobj.target_path = '../FlyTarget'; sprite.sobj.use_self_when_no_target = false;
                if (reused && sprite.sobj.clear_trail) sprite.sobj.clear_trail();
            }
            var parts = kidsOfType(reused ? fly : sprite, 'CPUParticles2D'), i;
            for (i = 0; i < parts.length; i++) {
                var p = real(parts[i]);
                if (!reused) {
                    sprite.gRemove(p);
                    fly.gAdd(p);
                    p._applyXf();
                    p.applyZ();
                }
                p.setVisibleG(true);
                if (reused && p.particles) p.particles.restart(); else p.setProp('emitting', true);
            }
            var self = this, gen = this._reset_generation;
            var tw = MDTween.create(trail);
            tw.tweenMethod(function (t) {
                if (fly._gdead) return;
                MDLayout.setGlobalPos(fly, self._se_fly_pos(t, from, to));
                if (sprite.sobj) sprite.sobj.notify_target_moved();
            }, 0.0, 1.0, SE_FLY_DURATION);
            tw.tweenCallback(function () { self._on_se_trail_arrived(trail, to, seScore, gen); });
        },
        /** _on_se_trail_arrived(trail, pos, se_score, gen) (:1482-1527): tắt hạt, nổ điểm, chạy số + nảy ô SCORE. */
        _on_se_trail_arrived: function (trail, pos, seScore, gen) {
            if (gen !== this._reset_generation) { if (!dead(trail)) freeNode(trail); return; }
            var i, k;
            if (!dead(trail)) {
                var sprite = trail.find('ScoreTrail');
                if (sprite) {
                    k = kidsOfType(sprite, 'CPUParticles2D');
                    for (i = 0; i < k.length; i++) k[i].setProp('emitting', false);
                }
                var fly = trail.find('ScoreTrail/FlyTarget') || trail.findChild('FlyTarget');
                if (fly) {
                    k = kidsOfType(fly, 'CPUParticles2D');
                    for (i = 0; i < k.length; i++) { k[i].setProp('emitting', false); k[i].setVisibleG(false); }
                }
                var ttw = MDTween.create(trail), selfT = this;
                ttw.tweenInterval(SE_TRAIL_LINGER);
                ttw.tweenCallback(function () {
                    var sp = trail.find('ScoreTrail');
                    if (sp && sp.sobj && sp.sobj.clear_trail) sp.sobj.clear_trail();
                    selfT._pool_put('_se_trail_pool', trail);
                });
            }
            var bhost = this._get_effect_host(), self = this;
            var burst = this._take_pooled('_se_burst_pool', bhost), breused = !!burst;
            if (!burst) burst = MDLayout.instance('effect_score_burst', bhost);
            burst.setZ(SE_TRAIL_Z);
            MDLayout.setGlobalPos(burst, pos);
            var names = ['GlowAlp', 'StarAlp', 'StarAdd'];
            for (i = 0; i < names.length; i++) {
                var p = burst.find(names[i]);
                if (!p || p.gType !== 'CPUParticles2D') continue;
                p = real(p);
                if (breused && p.particles) p.particles.restart(); else p.setProp('emitting', true);
            }
            this._flush_pending_score_stage();
            var btw = MDTween.create(burst);
            btw.tweenInterval(1.5);
            btw.tweenCallback(function () { self._pool_put('_se_burst_pool', burst); });
            if (seScore > this._displayed_score) {
                this.update_se_score(seScore);
                this._play_se_score_bar_bounce();
            }
        },
        /** _play_se_score_bar_bounce() (:1541-1549): 1 -> 1,2 (0,1 s) -> 1 (0,2 s), IN_OUT QUAD. */
        _play_se_score_bar_bounce: function () {
            var lbl = live(this._score_value_label);
            if (!lbl) return;
            if (!lbl._mdBaseScale) lbl.setProp('pivot_offset', [lbl.gw * 0.5, lbl.gh * 0.5]);   // PANDOKU: giữ tâm cặp chữ
            var self = this, tw = MDTween.create(this.node);
            var f = function (v) { self._apply_se_bounce_scale(v); };
            tw.tweenMethod(f, 1.0, SE_BOUNCE_SCALE, SE_BOUNCE_UP).setEase(MDTween.EASE.IN_OUT).setTrans(MDTween.TRANS.QUAD);
            tw.tweenMethod(f, SE_BOUNCE_SCALE, 1.0, SE_BOUNCE_DOWN).setEase(MDTween.EASE.IN_OUT).setTrans(MDTween.TRANS.QUAD);
        },
        _apply_se_bounce_scale: function (factor) {
            var lbl = live(this._score_value_label);
            if (!lbl) return;
            var bs = lbl._mdBaseScale || [1, 1];
            lbl.setScaleG(bs[0] * factor, bs[1] * factor);
            if (this._score_fx_root && factor > 0.0) this._score_fx_root.setScaleG(1.0 / factor, 1.0 / factor);
        },
        get_current_effects_height: function () { return BUBBLE_HEIGHT; },
        /** cell_global_pos - global_position. */
        _local: function (g) { var p = gpos(this.node); return [g[0] - p[0], g[1] - p[1]]; }
    };
    ComboFeedbackView._cubic_bezier_ease = cubicBezierEase;
    MDLayout.script('scripts/module/game/view/combo_feedback_view.gd', ComboFeedbackView);

    // ------------------------------------------------------------------ toast đầu ván (base_game_toast.gd)
    var DISAPPEAR_MARKER = 'Disappear', DISAPPEAR_MARKER_FALLBACK = 'Mark';             // :15, :18
    var CARD_BASELINE = 'Card6', HOLD_DEFAULT = 1.4;            // normal_start_toast_config.gd:44, :47
    var CARD_NAMES = ['Card6', 'Card7', 'Card11'];                                        // :34

    function BaseGameToast(node) {
        this.node = node;
        this._current_hold_sec = HOLD_DEFAULT;
        this._default_card_y = 0.0;
        this._label = null;
        this.sibling_toast = null;          // @export, .tscn không gán
        this._seq_token = 0;
    }
    BaseGameToast.prototype = {
        /** _ready (:45-48) + _input (:197-203) qua MDInput. */
        _ready: function () {
            var n = this.node, self = this;
            this._root = n.find('Root');
            // Card lười (ẩn, alpha 0): dựng thật để đọc vị trí bố cục như _card.position.y của Godot
            this._card = real(n.find('Root/Card'));
            this._anim_player = n.find('AnimationPlayer');
            this._anim_player.on('animation_finished', function (nm) { self._on_anim_finished(nm); });
            this._default_card_y = this._card.gy;
            this._on_ready_extra();
            MDInput.addInput(n, function (ev) { return self._input(ev); });
        },
        _appear_anim: function () { return ''; },
        /** Thời điểm marker Disappear (dự phòng Mark) của animation xuất hiện, -1 nếu không có (:60-67). */
        _disappear_marker_time: function (name) {
            var p = this._anim_player.anim();
            if (!p.has(name)) return -1.0;
            var m = p.mark(name, DISAPPEAR_MARKER);
            if (m !== undefined) return m;
            m = p.mark(name, DISAPPEAR_MARKER_FALLBACK);
            return m !== undefined ? m : -1.0;
        },
        _label_subpaths: function () { return {}; },
        /** _apply_text(params) (:92-101): {text_key, pct_str}; "{0}" -> phần trăm tô vàng đậm, không thì "%s". */
        _apply_text: function (params) {
            var key = params.text_key !== undefined ? params.text_key : 'GAME_TOAST_FIRST_TRY';
            var pct = params.pct_str !== undefined ? String(params.pct_str) : '';
            var text = MDData.tr(key);
            if (!this._label) return;
            if (pct === '') this._label.setText(text);
            else if (text.indexOf('{0}') >= 0) this._label.setText(text.split('{0}').join('[color=#ffee00][b]' + pct + '[/b][/color]'));
            else this._label.setText(MDData.fmt(text, [pct]));
        },
        _on_ready_extra: function () {},
        set_card_position: function (topLeft) { if (this._card) this._card.setProp('position', [topLeft[0], topLeft[1]]); },
        set_card_center: function (c) {
            if (this._card) this._card.setProp('position', [c[0] - this._card.gw * 0.5, c[1] - this._card.gh * 0.5]);
        },
        /** show_toast(params = {}) (:128-145). */
        show_toast: function (params) {
            params = params || {};
            var sib = this.sibling_toast;
            if (sib && !dead(sib) && live(sib).gvis && live(sib).sobj && live(sib).sobj.hide_toast) live(sib).sobj.hide_toast();
            this.node.setVisibleG(true);
            this._select_variant_card();
            this._apply_text(params);
            this._apply_card_position();
            setMouse(this._root, 2);
            this._seq_token++;
            this._play_entry_anim(this._seq_token);
        },
        /** _select_variant_card() (:151-159): chỉ Card6 (CARD_BASELINE) hiện. */
        _select_variant_card: function () {
            var target = CARD_BASELINE;
            for (var i = 0; i < CARD_NAMES.length; i++) {
                var c = this._card.find(CARD_NAMES[i]);
                if (c) c.setVisibleG(CARD_NAMES[i] === target);
            }
            var sub = this._label_subpaths()[target] || '';
            this._label = this._card.find(target + '/' + sub);
        },
        _apply_card_position: function () { this._card.setProp('position:y', this._default_card_y); },
        /** hide_toast() (:172-178). */
        hide_toast: function () {
            if (!this.node.gvis) return;
            this.node.setVisibleG(false);
            setMouse(this._root, 2);
            this._seq_token++;
            this._anim_player.anim().stop();
        },
        _on_anim_finished: function (name) {
            if (name === this._appear_anim()) {
                setMouse(this._root, 2);
                if (this.node.gvis) this.node.setVisibleG(false);
            }
        },
        /** _input(event) (:197-203): chạm xuống lúc đang hiện -> tua tới đoạn biến mất. Không chặn sự kiện. */
        _input: function (ev) {
            var n = this.node;
            if (n._gdead) { MDInput.removeInput(n); return false; }
            if (!n.gvis) return false;
            if (ev.type === 'press') this._skip_to_disappear();
            return false;
        },
        /** _skip_to_disappear() (:206-225). */
        _skip_to_disappear: function () {
            var appear = this._appear_anim(), p = this._anim_player.anim();
            if (p.name !== appear || !p.has(appear)) return;
            var mt = this._disappear_marker_time(appear), cur = p.t;
            if (cur >= mt && p.isPlaying()) return;
            this._seq_token++;
            if (cur < mt) p.seek(mt, true);
            p.play(appear);
        },
        /** _play_entry_anim(token) (:229-247): chạy tới marker, dừng _current_hold_sec, chạy tiếp. */
        _play_entry_anim: function (token) {
            var appear = this._appear_anim(), p = this._anim_player.anim(), self = this, n = this.node;
            if (!p.has(appear)) return;
            var mt = this._disappear_marker_time(appear);
            playSection(p, appear, -1, -1);
            if (mt < 0.0) return;
            MDUI.after(mt, function () {
                if (token !== self._seq_token || n._gdead || !n.gvis) return;
                p.pause();
                MDUI.after(self._current_hold_sec, function () {
                    if (token !== self._seq_token || n._gdead || !n.gvis) return;
                    p.play(appear);
                });
            });
        },
        /** nominal_visible_sec() (:253-257). */
        nominal_visible_sec: function () {
            var p = this._anim_player.anim(), a = this._appear_anim();
            return p.has(a) ? this._current_hold_sec + p.length(a) : 0.0;
        }
    };
    function inherit(Ctor, proto) {
        Ctor.prototype = Object.create(BaseGameToast.prototype);
        Ctor.prototype.constructor = Ctor;
        for (var k in proto) if (proto.hasOwnProperty(k)) Ctor.prototype[k] = proto[k];
        return Ctor;
    }

    /** GameNormalToast (game_normal_toast.gd): Beginning2, nhãn PanelContainer/Label, iq_text_key ưu tiên. */
    var GameNormalToast = inherit(function GameNormalToast(node) { BaseGameToast.call(this, node); }, {
        _appear_anim: function () { return 'Beginning2'; },
        _label_subpaths: function () {
            return { Card6: 'PanelContainer/Label', Card7: 'PanelContainer/Label', Card11: 'PanelContainer/Label' };
        },
        _apply_text: function (params) {
            var iq = params.iq_text_key || '';
            if (iq !== '') { if (this._label) this._label.setText(MDData.tr(iq)); }
            else BaseGameToast.prototype._apply_text.call(this, params);
        }
    });

    var SUPER_HARD_FIRE_TEX = 'assets/sprites/pop/icon_fire_super.png';        // game_hard_toast.gd:37
    var SUPER_HARD_TAG_COLOR = [0.9529412, 0.30980393, 0.8862745, 1];          // :40
    var SKIN_SUBPATHS = {                                                       // :45-49
        Card6: ['PanelContainer/VBoxContainer/HBoxContainer/FireIcon', 'PanelContainer/VBoxContainer/HBoxContainer/HardLabel'],
        Card7: ['PanelContainer/VBoxContainer/HBoxContainer/FireIcon', 'PanelContainer/VBoxContainer/HBoxContainer/HardLabel'],
        Card11: ['', 'PanelContainer/VBoxContainer/HBoxContainer/HardLabel']
    };
    /** GameHardToast (game_hard_toast.gd): Beginning; params.super_hard đổi lửa + chữ "Super Hard" hồng. */
    var GameHardToast = inherit(function GameHardToast(node) { BaseGameToast.call(this, node); this._tag_base = {}; }, {
        _appear_anim: function () { return 'Beginning'; },
        _label_subpaths: function () {
            return { Card6: 'PanelContainer/VBoxContainer/Label', Card7: 'PanelContainer/VBoxContainer/Label',
                Card11: 'PanelContainer/VBoxContainer/PanelContainer/Label' };
        },
        _apply_text: function (params) {
            BaseGameToast.prototype._apply_text.call(this, params);
            this._apply_super_hard_skin(!!params.super_hard);
        },
        /** _apply_super_hard_skin(is_super_hard) (:67-92); thẻ theo _active_card_name() = CARD_BASELINE (:98-99). */
        _apply_super_hard_skin: function (isSuper) {
            var name = CARD_BASELINE, subs = SKIN_SUBPATHS[name];
            if (!subs) return;
            var card = this.node.find('Root/Card/' + name);
            if (!card) return;
            var fire = subs[0] ? card.find(subs[0]) : null, tag = card.find(subs[1]);
            if (!tag) return;
            if (!this._tag_base[name]) {
                this._tag_base[name] = { tex: fire ? live(fire).P.texture : null, text: live(tag).lazy ? tag.get('text') : live(tag).getText(),
                    color: themeColor(tag, 'font_color', MDLayout.TH.labelColor) };
            }
            var base = this._tag_base[name];
            if (fire) fire.setProp('texture', isSuper ? MDLayout.texRes(fire, SUPER_HARD_FIRE_TEX) : base.tex);
            tag.setText(isSuper ? 'GAME_SUPER_HARD_TAG' : String(base.text));
            tag.setProp('theme_override_colors/font_color', { c: (isSuper ? SUPER_HARD_TAG_COLOR : base.color).slice() });
        }
    });

    /** GoldenFishBtnStyle.text() (golden_fish_btn_style.gd:82-84). */
    var GoldenFishBtnStyle = {
        text: function () { var t = MDData.tr('GOLDEN_FISH'); return t === 'GOLDEN_FISH' ? 'Golden Fish' : t; }
    };
    /** GoldenFishToast (golden_fish_toast.gd): CardGolden, tiêu đề "Golden Fish" + phụ đề Challenge Mode. */
    var GoldenFishToast = inherit(function GoldenFishToast(node) { BaseGameToast.call(this, node); }, {
        _appear_anim: function () { return 'Beginning'; },
        _on_ready_extra: function () {
            // @onready _title_label (:50)
            this._title_label = this.node.find('Root/Card/CardGolden/PanelContainer/VBoxContainer/HBoxContainer/TitleLabel');
        },
        _select_variant_card: function () { this._label = this._card.find('CardGolden/PanelContainer/VBoxContainer/Label'); },
        _label_subpaths: function () { return {}; },
        _apply_text: function () {
            if (this._title_label) this._title_label.setText(GoldenFishBtnStyle.text());
            if (this._label) this._label.setText(GoldenFishToast.subtitle_text());
        }
    });
    GoldenFishToast.subtitle_text = function () {
        var t = MDData.tr('GOLDEN_FISH_CHALLENGE_MODE');
        return t === 'GOLDEN_FISH_CHALLENGE_MODE' ? 'Challenge Mode' : t;
    };
    MDLayout.script('scripts/module/game/view/base_game_toast.gd', BaseGameToast);
    MDLayout.script('scripts/module/game/view/game_normal_toast.gd', GameNormalToast);
    MDLayout.script('scripts/module/game/view/game_hard_toast.gd', GameHardToast);
    MDLayout.script('scripts/module/game/view/golden_fish_toast.gd', GoldenFishToast);

    // ------------------------------------------------------------------ GoldenFishTutorialCard (golden_fish_tutorial_card.gd)
    var GF_RATIO_KEY_FALLBACK = '{0} Golden Fish counts as {1} Fishes';            // :22
    var GF_HL_FONT_SIZE = 60, GF_FADE_IN = 0.2, GF_FADE_OUT = 0.15, GF_CLICK_DELAY = 0.5;   // :29-42
    var GOLDEN_FISH_COLLECT_RATIO = 5;                                   // rank_activity_config.gd:100
    function GoldenFishTutorialCard(node) {
        this.node = node;
        this._click_allowed = false;
        this._closing = false;
        this._tw = null;
    }
    GoldenFishTutorialCard.prototype = {
        _ready: function () {
            var self = this;
            this._root = this.node.find('Root');
            this._ratio_label = this.node.find('Root/Card/RatioLabel');
            // signal gui_input của Root (.tscn) -> _on_root_gui_input: MDInput gọi node.guiInput (trả true = accept_event)
            live(this._root).guiInput = function (e) { return self._on_root_gui_input(e); };
        },
        /** show_card() (:56-71): mờ vào 0,2 s; chạm được sau thêm 0,5 s. */
        show_card: function () {
            this._kill_tween();
            this._closing = false;
            this._click_allowed = false;
            this._ratio_label.setText(this.ratio_text());
            this.node.setVisibleG(true);
            setMouse(this._root, 0);
            this._root.setProp('modulate:a', 0.0);
            this._tw = MDTween.create(this.node);
            this._tw.tweenProperty(this._root, 'modulate:a', 1.0, GF_FADE_IN);
            var self = this, n = this.node;
            MDUI.after(GF_FADE_IN + GF_CLICK_DELAY, function () {
                if (!n._gdead && n.gvis && !self._closing) self._click_allowed = true;
            });
        },
        /** ratio_text() (:76-80): "{0} ... {1}" với số tô cam cỡ 60. */
        ratio_text: function () {
            var tpl = MDData.tr('GOLDEN_FISH_TUTORIAL_RATIO');
            if (tpl === 'GOLDEN_FISH_TUTORIAL_RATIO') tpl = GF_RATIO_KEY_FALLBACK;
            return MDData.format(tpl, [GoldenFishTutorialCard._hl(1), GoldenFishTutorialCard._hl(GOLDEN_FISH_COLLECT_RATIO)]);
        },
        /** _on_root_gui_input(event) (:87-95). */
        _on_root_gui_input: function (e) {
            if (!this._click_allowed || this._closing) return false;
            if (!e || e.type !== 'press') return false;
            this._close();
            return true;
        },
        /** _close() (:98-107): mờ ra 0,15 s rồi ẩn + dismissed. */
        _close: function () {
            this._closing = true;
            this._click_allowed = false;
            setMouse(this._root, 2);
            this._kill_tween();
            var n = this.node, tw = this._tw = MDTween.create(n);
            tw.tweenProperty(this._root, 'modulate:a', 0.0, GF_FADE_OUT);
            tw.on('finished', function () { n.setVisibleG(false); n.emit('dismissed'); });
        },
        /** reset_card() (:112-122). */
        reset_card: function () {
            var was = this.node.gvis;
            this._kill_tween();
            this._closing = false;
            this._click_allowed = false;
            this.node.setVisibleG(false);
            if (this._root) { setMouse(this._root, 2); this._root.setProp('modulate:a', 1.0); }
            if (was) this.node.emit('dismissed');
        },
        _kill_tween: function () {
            if (this._tw && this._tw.isValid()) this._tw.kill();
            this._tw = null;
        }
    };
    GoldenFishTutorialCard._hl = function (n) {
        return MDData.fmt('[b][color=#f19320][font_size=%d]%d[/font_size][/color][/b]', [GF_HL_FONT_SIZE, n]);
    };
    MDLayout.script('scripts/module/game/view/golden_fish_tutorial_card.gd', GoldenFishTutorialCard);

    // ------------------------------------------------------------------ GameWinToast (game_win_toast.gd)
    function GameWinToast(node) {
        this.node = node;
        this.sibling_toast = null;          // @export, .tscn không gán
        var hc = node.P.highlight_color;
        this.highlight_color = hc && hc.c ? hc.c.slice() : [1, 1, 1, 1];      // @export (:23)
    }
    GameWinToast.prototype = {
        _ready: function () {
            this._anim = this.node.findChild('AnimationPlayer');
            this._msg_txt = this.node.findChild('MessageTxt');
        },
        set_message: function (text) {
            if (!this._msg_txt) return;
            this._msg_txt.setText(this._wrap_numbers_with_color(text));
        },
        /** _wrap_numbers_with_color(text) (:45-58): số (kèm %) tô highlight_color, trừ khi màu trắng. */
        _wrap_numbers_with_color: function (text) {
            var c = this.highlight_color;
            if (c[0] === 1 && c[1] === 1 && c[2] === 1 && c[3] === 1) return text;
            var hex = '#' + toHtml(c);
            return String(text).replace(/\d+%?/g, function (m) { return '[color=' + hex + ']' + m + '[/color]'; });
        },
        /** show_toast() (:62-68): GenericPopup tới marker Mark rồi đứng. */
        show_toast: function () {
            var sib = this.sibling_toast;
            if (sib && !dead(sib) && live(sib).gvis && live(sib).sobj && live(sib).sobj.hide_toast) live(sib).sobj.hide_toast();
            this.node.setVisibleG(true);
            var p = this._anim ? this._anim.anim() : null;
            if (p && p.has('GenericPopup')) playSection(p, 'GenericPopup', '', 'Mark');
        },
        /** hide_toast() (:74-78): chạy nốt từ Mark (CanvasLayer vẫn visible như gốc). */
        hide_toast: function () {
            if (!this.node.gvis) return;
            var p = this._anim ? this._anim.anim() : null;
            if (p && p.has('GenericPopup')) playSection(p, 'GenericPopup', 'Mark', '');
        },
        is_showing: function () { return this.node.gvis; }
    };
    MDLayout.script('scripts/module/game/view/game_win_toast.gd', GameWinToast);

    // ------------------------------------------------------------------ WinToastTier / WinToastMessages
    var WinToastTier = {
        TIER_NONE: -1, TIER_PERFECT: 0, TIER_P5: 1, TIER_P10: 2, TIER_P20: 3,             // win_toast_tier.gd:16-20
        _THRESHOLDS: { 6: { p5: 16, p10: 20, p20: 30 }, 7: { p5: 30, p10: 32, p20: 36 }, 8: { p5: 25, p10: 32, p20: 40 },
            9: { p5: 28, p10: 35, p20: 45 }, 10: { p5: 30, p10: 38, p20: 50 }, 11: { p5: 60, p10: 65, p20: 71 },
            12: { p5: 70, p10: 75, p20: 80 } },                                              // :23-31
        get_thresholds: function (scale) { return WinToastTier._THRESHOLDS[scale] || {}; },
        tier_name: function (t) {
            switch (t) {
                case 0: return 'PERFECT';
                case 1: return 'P5';
                case 2: return 'P10';
                case 3: return 'P20';
                case -1: return 'NONE';
            }
            return 'UNKNOWN(' + t + ')';
        },
        /** determine_tier(scale, step_used) (:48-67). */
        determine_tier: function (scale, step) {
            if (scale <= 0 || step <= 0) return -1;
            var th = WinToastTier._THRESHOLDS[scale];
            if (!th) return -1;
            if (step < scale) return -1;
            if (step === scale) return 0;
            if (step <= th.p5) return 1;
            if (step <= th.p10) return 2;
            if (step <= th.p20) return 3;
            return -1;
        }
    };
    function keys(prefix, n) {
        var out = [];
        for (var i = 1; i <= n; i++) out.push(prefix + (i < 10 ? '0' : '') + i);
        return out;
    }
    var WinToastMessages = {
        _TIER_KEYS: { 0: keys('WIN_TOAST_PERFECT_', 9), 1: keys('WIN_TOAST_P5_', 7), 2: keys('WIN_TOAST_P10_', 7),
            3: keys('WIN_TOAST_P20_', 7) },                                                   // win_toast_messages.gd:13-52
        /** pick_random(tier, step_count, cat_count) -> chữ đã dịch, {N} / {CATS} thay số (:55-65). */
        pick_random: function (tier, steps, cats) {
            var k = WinToastMessages._TIER_KEYS[tier];
            if (!k || !k.length) return '';
            var t = MDData.tr(k[Math.floor(rnd() * k.length) % k.length]);
            return t.split('{N}').join(String(steps)).split('{CATS}').join(String(cats));
        }
    };

    // ------------------------------------------------------------------ StartToastTextPool + I18nFormat
    var I18nFormat = {
        COMMA_DECIMAL_LANGS: ['de', 'fr', 'es', 'pt', 'it', 'ru', 'uk', 'be', 'pl', 'cs', 'sk', 'sl', 'hr', 'sr', 'bs', 'mk',
            'ro', 'hu', 'el', 'fi', 'sv', 'da', 'no', 'is', 'nl', 'ca', 'tr', 'az', 'kk', 'uz', 'id', 'vi', 'af', 'lt'],   // i18n_format.gd:71-75
        _comma: function () {
            if (_locale === 'es_MX' || _locale === 'es_US') return false;
            return I18nFormat.COMMA_DECIMAL_LANGS.indexOf(String(_locale).split('_')[0]) >= 0;
        },
        /** percent(value, decimals = 1) (:17-24). */
        percent: function (v, dec) {
            var s = MDData.fmt('%.' + (dec === undefined ? 1 : dec) + 'f', [v]);
            if (I18nFormat._comma()) s = s.split('.').join(',');
            if (String(_locale).indexOf('tr') === 0) return '%' + s;          // _is_percent_prefix_locale (:65-67)
            return s + '%';
        },
        /** decimal(value, decimals = 1) (:55-60). */
        decimal: function (v, dec) {
            var s = MDData.fmt('%.' + (dec === undefined ? 1 : dec) + 'f', [v]);
            return I18nFormat._comma() ? s.split('.').join(',') : s;
        },
        /** fill(key, args) (:45-49). */
        fill: function (key, args) {
            var t = MDData.tr(key);
            if (t.split('%%').join('').indexOf('%') < 0) return t;
            return MDData.fmt(t, args);
        }
    };
    // nhóm 2 (VALUE_G2_SOCIAL_PROOF, game_page.gd:3095) — bảng nhóm 1/3/4 (:20-149) chỉ cho thí nghiệm khác, không port
    var G2 = {
        first: [                                                                            // start_toast_text_pool.gd:54-63
            { key: 'TOAST_TEXT_G2_FIRST_0', pct: { normal: [60, 80], hard: [40, 60], format: 'xx.x%' } },
            { key: 'TOAST_TEXT_G2_FIRST_1', pct: { normal: [55, 75], hard: [35, 55], format: 'xx.x%' } },
            { key: 'TOAST_TEXT_G2_FIRST_2', pct: { normal: [1.5, 2.8], hard: [1.5, 2.8], format: 'x.x' } },
            { key: 'TOAST_TEXT_G2_FIRST_3', pct: { normal: [20, 40], hard: [10, 25], format: 'xx.x%' } }
        ],
        retry: [                                                                            // :64-73
            { key: 'TOAST_TEXT_G2_RETRY_0', pct: { normal: [70, 90], hard: [50, 70], format: 'xx.x%' } },
            { key: 'TOAST_TEXT_G2_RETRY_1', pct: { normal: [30, 50], format: 'xx.x%' } },
            { key: 'TOAST_TEXT_G2_RETRY_2', pct: { normal: [75, 90], format: 'xx.x%' } },
            { key: 'TOAST_TEXT_G2_RETRY_3', pct: { normal: [1.8, 3.0], format: 'x.x' } }
        ],
        special: [                                                                          // :74-82
            { key: 'TOAST_TEXT_G2_SPECIAL_0', pct: { normal: [15, 35], format: 'xx.x%' } },
            { key: 'TOAST_TEXT_G2_SPECIAL_1', pct: { normal: [5, 20], format: 'xx.x%' } },
            { key: 'TOAST_TEXT_G2_SPECIAL_2', pct: { normal: [60, 80], format: 'xx.x%' } },
            { key: 'TOAST_TEXT_G2_SPECIAL_3', pct: { normal: [40, 65], format: 'xx.x%' } },
            { key: 'TOAST_TEXT_G2_SPECIAL_4', pct: { normal: [30, 50], format: 'xx.x%' } },
            { key: 'TOAST_TEXT_G2_SPECIAL_5', pct: { normal: [10, 25], format: 'xx.x%' } },
            { key: 'TOAST_TEXT_G2_SPECIAL_6', pct: { normal: [3, 15], format: 'xx.x%' } }
        ]
    };
    var StartToastTextPool = {
        _get_pool: function (group, kind) {
            if (group === 2 && G2[kind]) return G2[kind];
            return [];
        },
        _kind_h: function (kind, isHard, hasHard) { return kind === 'first' && isHard && hasHard ? 'first_h' : kind; },
        _has_hard_pool: function (g) { return g === 1 || g === 3 || g === 4; },
        /**
         * resolve(group, kind, is_hard, lv[, gs]) -> {text_key, pct_str} (:210-242). Biến thể + phần trăm nhớ theo màn qua
         * GameState: gs (hoặc MDFx.setHost) có get/set_start_toast_variant_idx(lv, group, kind_h[, idx]) và
         * get/set_start_toast_variant_pct(lv, group, kind_h, idx[, pct]); thiếu gs thì bốc mới mỗi lần như gốc.
         */
        resolve: function (group, kind, isHard, lv, gs) {
            var pool = StartToastTextPool._get_pool(group, kind);
            if (!pool.length) return { text_key: '', pct_str: '' };
            var kh = StartToastTextPool._kind_h(kind, isHard, StartToastTextPool._has_hard_pool(group));
            gs = gs || _host;
            var idx = gs ? gs.get_start_toast_variant_idx(lv, group, kh) : -1;
            if (idx < 0 || idx >= pool.length) {
                idx = randiRange(0, pool.length - 1);
                if (gs) gs.set_start_toast_variant_idx(lv, group, kh, idx);
            }
            var e = pool[idx];
            if (!e.pct) return { text_key: e.key, pct_str: '' };
            var range = isHard ? (e.pct.hard || e.pct.normal) : e.pct.normal;
            var pct = gs ? gs.get_start_toast_variant_pct(lv, group, kh, idx) : -1.0;
            if (pct < 0.0) {
                pct = randfRange(range[0], range[1]);
                if (gs) gs.set_start_toast_variant_pct(lv, group, kh, idx, pct);
            }
            return { text_key: e.key, pct_str: StartToastTextPool._format_pct(pct, e.pct.format) };
        },
        _format_pct: function (pct, f) { return f === 'xx.x%' ? I18nFormat.percent(pct, 1) : I18nFormat.decimal(pct, 1); }
    };

    return {
        setRandom: function (fn) { _rand = fn || Math.random; },
        setHost: function (h) { _host = h || null; },
        /** TranslationServer.get_locale() cho I18nFormat (bản clone chỉ tiếng Anh: 'en'). */
        setLocale: function (l) { _locale = l || 'en'; },
        RollingNumber: RollingNumber,
        LevelFlowScore: LevelFlowScore, FullMarkText: FullMarkText, CatToastText: CatToastText,
        ComboFeedbackView: ComboFeedbackView,
        BaseGameToast: BaseGameToast, GameNormalToast: GameNormalToast, GameHardToast: GameHardToast,
        GoldenFishToast: GoldenFishToast, GoldenFishTutorialCard: GoldenFishTutorialCard, GameWinToast: GameWinToast,
        GoldenFishBtnStyle: GoldenFishBtnStyle,
        WinToastTier: WinToastTier, WinToastMessages: WinToastMessages,
        StartToastTextPool: StartToastTextPool, I18nFormat: I18nFormat,
        CatToastConfig: CatToastConfig, CatToastJudge: CatToastJudge, CatToastTextPool: CatToastTextPool,
        CatToastTracker: CatToastTracker,
        comboVoice: comboVoice, cubicBezierEase: cubicBezierEase, toHtml: toHtml, playSection: playSection,
        gdRound: gdRound
    };
})();
